/**
 * ui/skutable.js —— SKU 完整明细表弹窗（规格组合 / 价格 / 库存 / SKU ID / 规格图）
 * 支持搜索筛选、复制 TSV、导出 XLSX 与 CSV。
 */
import { safeName } from '../core/util.js';
import { downloadText } from '../core/downloader.js';
import { downloadMultiSheetXlsx } from '../core/xlsx.js';
import { getSkuDetails, skuSheet } from '../core/product-export.js';

const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function toNum(v) {
  const m = String(v || '').replace(/,/g, '').match(/[\d.]+/);
  return m ? parseFloat(m[0]) : NaN;
}

export function openSkuTableModal({ data, toast, onClose }) {
  const old = document.getElementById('dts_skutable_mask');
  if (old) old.remove();

  const d = data || {};
  const raw = getSkuDetails(d);

  const prices = raw.map((x) => toNum(x.promoPrice || x.price)).filter(Number.isFinite);
  const stocks = raw.map((x) => toNum(x.stock)).filter(Number.isFinite);
  const minP = prices.length ? Math.min(...prices) : null;
  const maxP = prices.length ? Math.max(...prices) : null;
  const totalStock = stocks.length ? stocks.reduce((a, b) => a + b, 0) : null;

  const mask = document.createElement('div');
  mask.id = 'dts_skutable_mask';
  mask.className = 'sp-modal-mask';
  mask.innerHTML = `
    <div class="sp-modal sp-modal--lg" role="dialog" aria-label="SKU 明细表">
      <header class="sp-modal-hd">
        <div class="sp-modal-title">
          <b>SKU 明细表</b>
          <span>${esc((d.title || '').slice(0, 36))}</span>
        </div>
        <button class="sp-modal-x" data-act="close" title="关闭">✕</button>
      </header>
      <div class="sp-modal-bar">
        <div class="sp-kpi-strip">
          <div class="sp-kpi"><span>SKU 数</span><b>${raw.length}</b></div>
          <div class="sp-kpi"><span>价格区间</span><b>${minP != null ? (minP === maxP ? `¥${minP}` : `¥${minP} ~ ¥${maxP}`) : (d.price ? `¥${esc(d.price)}` : '—')}</b></div>
          ${totalStock != null ? `<div class="sp-kpi"><span>总库存</span><b>${totalStock}</b></div>` : ''}
        </div>
        <input class="sp-input sp-modal-search" id="sp-sku-q" placeholder="搜索规格或 SKU ID…" />
      </div>
      <div class="sp-modal-bd">
        ${raw.length && !d.extra?.skuDetails?.length ? '<div class="sp-modal-note">仅获取到规格图，无法确认完整组合。请展开商品规格后重试。</div>' : ''}
        <div id="sp-sku-box"></div>
      </div>
      <footer class="sp-modal-ft">
        <span class="sp-modal-note" id="sp-sku-note">共 ${raw.length} 条 SKU</span>
        <button class="sp-btn sp-btn--secondary sp-btn--sm" data-act="copy" ${raw.length ? '' : 'disabled'}>复制表格</button>
        <button class="sp-btn sp-btn--secondary sp-btn--sm" data-act="csv" ${raw.length ? '' : 'disabled'}>导出 CSV</button>
        <button class="sp-btn sp-btn--primary sp-btn--sm" data-act="xlsx" ${raw.length ? '' : 'disabled'}>导出 XLSX</button>
      </footer>
    </div>`;

  document.documentElement.appendChild(mask);
  const box = mask.querySelector('#sp-sku-box');
  const note = mask.querySelector('#sp-sku-note');
  const qInput = mask.querySelector('#sp-sku-q');
  let filtered = raw.slice();

  function render() {
    if (!filtered.length) {
      box.innerHTML = `<div class="sp-modal-empty">${raw.length ? '没有匹配的 SKU 规格' : '当前页面未获取到 SKU 明细（可尝试刷新或切换规格后重试）'}</div>`;
      note.textContent = `显示 0 / ${raw.length} 条`;
      return;
    }
    note.textContent = filtered.length === raw.length ? `共 ${raw.length} 条 SKU` : `匹配 ${filtered.length} / ${raw.length} 条`;
    box.innerHTML = `
      <table class="sp-tbl">
        <thead>
          <tr>
            <th style="width:44px">#</th>
            <th style="width:50px">规格图</th>
            <th>规格组合</th>
            <th style="width:130px">SKU ID</th>
            <th style="width:92px;text-align:right">价格</th>
            <th style="width:76px;text-align:right">库存</th>
          </tr>
        </thead>
        <tbody>
          ${filtered.map((s, i) => `
            <tr>
              <td class="muted">${i + 1}</td>
              <td>${s.imageUrl ? `<a href="${esc(s.imageUrl)}" target="_blank" rel="noreferrer"><img class="sp-tbl-img" src="${esc(s.imageUrl)}" referrerpolicy="no-referrer" alt="" /></a>` : '<span class="sp-tbl-noimg">—</span>'}</td>
              <td class="sp-tbl-spec">${s.dimensions?.length && s.dimensions.map(pair => pair.join(':')).join(' / ') === s.specs
                ? s.dimensions.map(pair => esc(pair.join(':'))).join('<br>') : esc(s.specs || '—')}</td>
              <td class="mono muted">${esc(s.skuId || '—')}</td>
              <td class="num" style="text-align:right">${s.promoPrice ? `¥${esc(s.promoPrice)}` : (s.price ? `¥${esc(s.price)}` : '—')}</td>
              <td class="num muted" style="text-align:right">${s.stock !== '' && s.stock != null ? esc(s.stock) : '—'}</td>
            </tr>`).join('')}
        </tbody>
      </table>`;
  }

  qInput.addEventListener('input', () => {
    const q = qInput.value.trim().toLowerCase();
    filtered = q
      ? raw.filter((s) => `${s.specs} ${s.skuId} ${s.price}`.toLowerCase().includes(q))
      : raw.slice();
    render();
  });

  const close = () => {
    mask.remove();
    document.removeEventListener('keydown', onKey, true);
    if (typeof onClose === 'function') onClose();
  };
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', onKey, true);

  const baseFile = `${safeName(d.title || 'SKU明细', 32)}_SKU明细`;

  mask.addEventListener('click', async (e) => {
    if (e.target === mask || e.target.closest('[data-act="close"]')) return close();
    const act = e.target.closest('[data-act]')?.getAttribute('data-act');
    if (!act || !filtered.length) return;
    const sheet = skuSheet(filtered);

    if (act === 'copy') {
      const tsv = [sheet.headers, ...sheet.rows].map((r) => r.join('\t')).join('\n');
      navigator.clipboard.writeText(tsv).then(
        () => toast && toast(`已复制 ${filtered.length} 条 SKU（可直接粘贴到 Excel）`, 'success'),
        () => toast && toast('复制失败', 'error')
      );
      return;
    }
    if (act === 'csv') {
      const csv = [sheet.headers, ...sheet.rows]
        .map((r) => r.map((c) => `"${String(c == null ? '' : c).replace(/"/g, '""')}"`).join(','))
        .join('\r\n');
      await downloadText(csv, `${baseFile}.csv`, 'text/csv;charset=utf-8');
      if (toast) toast(`已导出 ${filtered.length} 条 SKU（CSV）`, 'success');
      return;
    }
    if (act === 'xlsx') {
      await downloadMultiSheetXlsx([sheet], `${baseFile}.xlsx`);
      if (toast) toast(`已导出 ${filtered.length} 条 SKU（XLSX）`, 'success');
    }
  });

  render();
  return { close };
}
