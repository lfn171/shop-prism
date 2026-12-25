/**
 * core/downloader.js —— 下载 / 打包
 * 并发 4 路（阿里/京东 CDN 对高并发会限流，实测 10 路会整批失败）、单项 20s 超时、
 * 失败自动重试 1 次、仍失败降级成「(请自行下载).txt」，逐文件状态回调给下载任务弹窗。
 */
import { callBackground, suffix, safeName, sleep } from './util.js';
import { createZip, blobToBytes } from './zip.js';

const CONCURRENCY = 4;
const ITEM_TIMEOUT = 20000;
const RETRY = 1;

/** 通过 background 抓取为 Blob（绕 CORS / 防盗链），失败自动重试 */
export async function fetchBlob(url, referer) {
  const target = url.startsWith('//') ? 'https:' + url : url;
  let lastErr = null;
  for (let attempt = 0; attempt <= RETRY; attempt++) {
    try {
      if (attempt) await sleep(400 + attempt * 400);
      const res = await callBackground('FetchRequest', {
        url: target,
        responseType: 'base64',
        timeout: ITEM_TIMEOUT,
        referer: referer || location.href
      }, ITEM_TIMEOUT + 5000);

      if (!res || !res.success) throw new Error((res && res.error) || '抓取失败');
      if (!res.base64) throw new Error('内容为空');

      const contentType = res.contentType || 'image/jpeg';
      const bin = atob(res.base64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      if (!bytes.length) throw new Error('空文件');
      return new Blob([bytes], { type: contentType.split(';')[0] });
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr || new Error('抓取失败');
}

/** 确保文件名带正确扩展名 */
function withExt(name, blob, fallbackUrl) {
  if (/\.[a-z0-9]{2,5}$/i.test(name)) return name;
  const type = (blob && blob.type) || '';
  let ext = '';
  if (type.includes('png')) ext = 'png';
  else if (type.includes('webp')) ext = 'webp';
  else if (type.includes('gif')) ext = 'gif';
  else if (type.includes('mp4')) ext = 'mp4';
  else if (type.includes('jpeg') || type.includes('jpg')) ext = 'jpg';
  if (!ext) ext = suffix(fallbackUrl || '') || 'jpg';
  return `${name}.${ext}`;
}

/** 允许 `目录/文件名` 形式的路径：逐段 safeName，保留分隔符 */
export function safePath(p) {
  return String(p || '')
    .split('/')
    .filter(Boolean)
    .map((s) => safeName(s))
    .join('/');
}

/** 并发池 */
async function runPool(items, worker, concurrency = CONCURRENCY) {
  const results = new Array(items.length);
  let cursor = 0;
  const lanes = new Array(Math.min(concurrency, items.length)).fill(0).map(async () => {
    while (cursor < items.length) {
      const idx = cursor++;
      try {
        results[idx] = await worker(items[idx], idx);
      } catch (e) {
        results[idx] = { ok: false, error: e };
      }
    }
  });
  await Promise.all(lanes);
  return results;
}

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => resolve(String(fr.result).split(',')[1] || '');
    fr.onerror = reject;
    fr.readAsDataURL(blob);
  });
}

// 商品包直接在页面保存，避免 data URL 在部分 Chrome 环境中丢失文件名。
function saveZipBlob(blob, filename) {
  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);
  try {
    link.href = url;
    link.download = filename;
    link.click();
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }
}

/**
 * 下载一组文件
 * @param {Array<{name:string, path?:string, url?:string, blob?:Blob}>} files 本地文件传 blob，远程文件传 url
 * @param {object} opts
 *   zip:boolean            多文件是否打成 zip
 *   zipName:string         zip 文件名（不含扩展名）
 *   useBlobDownload:boolean 在当前页面通过 download 属性保存 ZIP
 *   inspectEntries(list)   打包前检查已读取的文件字节，避免重复读取 Blob
 *   onFile(i, patch)       单个文件状态：{state:'pending'|'downloading'|'done'|'failed', error?, size?}
 *   onStage(stage, info)   stage: 'start'|'download'|'zip'|'save'|'done'
 */
export async function downloadFiles(files, opts = {}) {
  const {
    zip = true, zipName = '商品资料',
    onFile = () => {}, onStage = () => {}
  } = opts;

  const list = (files || []).filter((f) => f && (f.url || f.blob instanceof Blob));
  if (!list.length) return { success: false, error: '暂无数据' };

  list.forEach((f, i) => onFile(i, { state: 'pending' }));
  onStage('start', { total: list.length });

  /* ---------- 单文件直下 ---------- */
  if (list.length === 1 && !zip) {
    onFile(0, { state: 'downloading' });
    onStage('download', { done: 0, total: 1 });
    try {
      const blob = list[0].blob || await fetchBlob(list[0].url);
      const name = withExt(safeName(list[0].name), blob, list[0].url);
      const base64 = await blobToBase64(blob);
      const r = await callBackground('DownloadFile', { base64, contentType: blob.type, filename: name });
      if (r && r.success === false) throw new Error(r.error || '保存失败');
      onFile(0, { state: 'done', size: blob.size });
      onStage('done', { ok: 1, fail: 0 });
      return { success: true, count: 1, results: [{ index: 0, ok: true, url: list[0].url, name }] };
    } catch (e) {
      onFile(0, { state: 'failed', error: e.message || String(e) });
      onStage('done', { ok: 0, fail: 1 });
      return { success: false, error: e.message || String(e), results: [{ index: 0, ok: false, url: list[0].url, error: e.message }] };
    }
  }

  /* ---------- 并发抓取 ---------- */
  let done = 0;
  const results = await runPool(list, async (f, idx) => {
    onFile(idx, { state: 'downloading' });
    try {
      const blob = f.blob || await fetchBlob(f.url);
      const name = withExt(safeName(f.name), blob, f.url);
      const path = f.path ? withExt(safePath(f.path), blob, f.url) : name;
      done++;
      onFile(idx, { state: 'done', size: blob.size, finalName: path });
      onStage('download', { done, total: list.length });
      return { index: idx, ok: true, url: f.url, name, path, blob };
    } catch (e) {
      done++;
      onFile(idx, { state: 'failed', error: e.message || String(e) });
      onStage('download', { done, total: list.length });
      return { index: idx, ok: false, url: f.url, name: f.name, path: f.path, error: e.message || String(e) };
    }
  });

  const okList = results.filter((r) => r && r.ok);
  const failList = results.filter((r) => r && !r.ok);

  if (!okList.length) {
    onStage('done', { ok: 0, fail: failList.length });
    return { success: false, error: '全部文件抓取失败（可能是防盗链或需要登录）', results };
  }

  /* ---------- 逐张下载（不打包） ---------- */
  if (!zip) {
    onStage('save', { done: 0, total: okList.length });
    let saved = 0;
    for (const r of okList) {
      try {
        const base64 = await blobToBase64(r.blob);
        await callBackground('DownloadFile', {
          base64, contentType: r.blob.type,
          filename: `${safeName(zipName)}/${r.path || r.name}`
        });
      } catch (e) { /* 单张失败不中断 */ }
      saved++;
      onStage('save', { done: saved, total: okList.length });
    }
    onStage('done', { ok: saved, fail: failList.length });
    return { success: true, count: saved, failed: failList, results };
  }

  /* ---------- 打包 ---------- */
  const entries = okList.map((r) => ({ name: r.path || r.name, blob: r.blob }));
  /* 失败项写成 txt 说明，和原版一致 */
  failList.forEach((r) => {
    entries.push({
      name: withExt(r.path ? safePath(r.path) : safeName(r.name || 'image'), null, r.url) + '(请自行下载).txt',
      blob: new Blob([r.url], { type: 'text/plain' })
    });
  });

  onStage('zip', { done: 0, total: entries.length });
  const { zipBlob, fileCount, notice } = await buildZip(entries, (p) => onStage('zip', {
    done: Math.round((p / 100) * entries.length), total: entries.length, percent: p
  }), opts.inspectEntries);

  onStage('save', { done: entries.length, total: entries.length });
  const filename = `${safeName(zipName)}.zip`;
  if (opts.useBlobDownload) {
    saveZipBlob(zipBlob, filename);
  } else {
    const base64 = await blobToBase64(zipBlob);
    const r = await callBackground('DownloadFile', {
      base64, contentType: 'application/zip', filename
    });
    if (r && r.success === false) {
      return { success: false, error: r.error || '打包保存失败', failed: failList, results };
    }
  }

  const count = fileCount - failList.length;
  onStage('done', { ok: count, fail: failList.length, notice });

  return { success: true, count, notice, failed: failList, results, zipSize: zipBlob.size };
}

/** 打包（本地极简 ZIP，STORE 模式，零依赖） */
async function buildZip(entries, onZipProgress, inspectEntries) {
  const used = new Set();
  const list = [];
  for (const e of entries) {
    let name = e.name;
    let i = 2;
    while (used.has(name)) {
      const dot = e.name.lastIndexOf('.');
      name = dot > 0 ? `${e.name.slice(0, dot)}(${i})${e.name.slice(dot)}` : `${e.name}(${i})`;
      i++;
    }
    used.add(name);
    list.push({ name, data: await blobToBytes(e.blob) });
  }
  const notice = inspectEntries?.(list);
  return { zipBlob: await createZip(list, onZipProgress), fileCount: list.length, notice };
}

/** 下载文本（txt/csv/json） */
export async function downloadText(text, filename, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob(['\ufeff' + text], { type: mime });
  const base64 = await blobToBase64(blob);
  return callBackground('DownloadFile', { base64, contentType: mime, filename });
}

/**
 * 逐张下载（不打包）
 * 买家秀这类「单张几 MB、总量上百张」的场景，打包后 base64 会超过
 * chrome.runtime 单条消息上限，所以改成一张一张走，内存恒定。
 */
export async function downloadEach(files, opts = {}) {
  const { folder = '', onFile = null, concurrency = 3 } = opts;
  const results = new Array(files.length);
  let cursor = 0;

  async function worker() {
    while (cursor < files.length) {
      const i = cursor;
      cursor += 1;
      const f = files[i];
      if (onFile) onFile(i, { state: 'downloading' });
      try {
        const blob = await fetchBlob(f.url);
        const name = withExt(safeName(f.name || `file_${i + 1}`), blob, f.url);
        const base64 = await blobToBase64(blob);
        const full = f.path
          ? safePath(f.path)
          : folder
            ? `${safeName(folder)}/${name}`
            : name;
        const r = await callBackground(
          'DownloadFile',
          { base64, contentType: blob.type || 'application/octet-stream', filename: full },
          60000
        );
        if (r && r.success === false) throw new Error(r.error || '保存失败');
        if (onFile) onFile(i, { state: 'done', size: blob.size, finalName: name });
        results[i] = { ok: true, name, url: f.url };
      } catch (e) {
        const msg = String((e && e.message) || e);
        if (onFile) onFile(i, { state: 'failed', error: msg });
        results[i] = { ok: false, name: f.name, url: f.url, error: msg };
      }
    }
  }

  const n = Math.max(1, Math.min(concurrency, files.length));
  await Promise.all(Array.from({ length: n }, () => worker()));
  const okCount = results.filter((r) => r && r.ok).length;
  return { success: true, count: okCount, failed: results.filter((r) => r && !r.ok), results };
}
