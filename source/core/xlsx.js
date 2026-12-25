/**
 * core/xlsx.js —— 极简多工作表 XLSX 生成器（零依赖）
 *
 * xlsx 本质是一个 zip，复用 core/zip.js 的 createZip，不引入 SheetJS。
 * 支持：单表 / 多工作表（Multi-Sheet）、表头加粗浅底样式、字符串/数字单元格、UTF-8 中文、自动列宽。
 */
import { createZip, blobToBytes } from './zip.js';
import { callBackground } from './util.js';

const enc = new TextEncoder();

/** XML 转义 */
function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/** 列号 → 字母（0 → A） */
function colName(n) {
  let s = '';
  n += 1;
  while (n > 0) {
    const m = (n - 1) % 26;
    s = String.fromCharCode(65 + m) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

/** 判断能否作为数字写入（超长纯数字 ID 保持文本，防止 Excel 变成科学计数法） */
function isNum(v) {
  if (typeof v === 'number') return Number.isFinite(v) && Math.abs(v) < 1e12;
  if (typeof v !== 'string') return false;
  const t = v.trim();
  if (!/^-?\d+(?:\.\d+)?$/.test(t)) return false;
  if (/^0\d/.test(t)) return false; // 保留前导零
  if (t.replace(/[^\d]/g, '').length > 11) return false; // 防止商品ID/订单号精度丢失
  return true;
}

/** 清洗 Excel Sheet 名称（<=31 字符，去掉非法字符并保证唯一） */
function safeSheetName(raw, used, idx) {
  let base = String(raw || `Sheet${idx + 1}`)
    .replace(/[\\/?*\[\]:]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 28) || `Sheet${idx + 1}`;
  let name = base;
  let n = 2;
  while (used.has(name.toLowerCase())) {
    const suffix = `_${n++}`;
    name = base.slice(0, 31 - suffix.length) + suffix;
  }
  used.add(name.toLowerCase());
  return name;
}

/** 构建单个 worksheet XML */
function buildSheetXml(headers, rows) {
  const all = headers && headers.length ? [headers, ...rows] : rows;
  const colCount = Math.max(1, ...all.map((r) => (Array.isArray(r) ? r.length : 0)));

  const widths = [];
  for (let c = 0; c < colCount; c++) {
    let max = 8;
    for (let r = 0; r < Math.min(all.length, 400); r++) {
      const row = all[r] || [];
      const v = String(row[c] == null ? '' : row[c]);
      const w = [...v].reduce((n, ch) => n + (/[\u2e80-\uffff]/.test(ch) ? 2 : 1), 0);
      if (w > max) max = w;
    }
    widths.push(Math.min(headers?.[c] === '规格组合' ? 110 : 48, max + 3));
  }

  const hasHeader = Boolean(headers && headers.length);
  const sheetRows = all.map((row, ri) => {
    const cells = [];
    const styleAttr = hasHeader && ri === 0 ? ' s="1"' : '';
    for (let c = 0; c < colCount; c++) {
      const v = row ? row[c] : '';
      const ref = colName(c) + (ri + 1);
      if (ri > 0 && isNum(v)) {
        cells.push(`<c r="${ref}"><v>${typeof v === 'number' ? v : String(v).trim()}</v></c>`);
      } else {
        cells.push(`<c r="${ref}"${styleAttr} t="inlineStr"><is><t xml:space="preserve">${esc(v)}</t></is></c>`);
      }
    }
    return `<row r="${ri + 1}">${cells.join('')}</row>`;
  }).join('');

  const cols = widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('');
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><cols>${cols}</cols><sheetData>${sheetRows}</sheetData></worksheet>`;
}

/** 极简 styles.xml：样式 0 默认，样式 1 表头加粗 + 浅灰蓝底 */
const STYLES_XML = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <fonts count="2">
    <font><sz val="11"/><name val="Microsoft YaHei"/></font>
    <font><b/><sz val="11"/><color rgb="FF0F172A"/><name val="Microsoft YaHei"/></font>
  </fonts>
  <fills count="3">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFF1F5F9"/><bgColor indexed="64"/></patternFill></fill>
  </fills>
  <borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>
  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
  <cellXfs count="2">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/>
  </cellXfs>
  <cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;

/**
 * 构建多工作表 xlsx 二进制（Uint8Array），便于测试和下载复用
 * @param {Array<{name?:string, headers?:string[], rows:Array<Array<string|number>>}>} sheets
 */
export async function buildMultiSheetXlsxBytes(sheets) {
  const list = (sheets || []).filter((s) => s && ((s.headers && s.headers.length) || (s.rows && s.rows.length)));
  if (!list.length) throw new Error('没有可导出的工作表');

  const used = new Set();
  const normalized = list.map((s, idx) => ({
    name: safeSheetName(s.name, used, idx),
    headers: s.headers || [],
    rows: s.rows || []
  }));

  const sheetOverrides = normalized
    .map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`)
    .join('');

  const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
${sheetOverrides}
</Types>`;

  const rels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;

  const sheetTags = normalized
    .map((s, i) => `<sheet name="${esc(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`)
    .join('');

  const workbook = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<sheets>${sheetTags}</sheets></workbook>`;

  const wbRelsList = normalized
    .map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`)
    .join('');

  const stylesRelId = `rId${normalized.length + 1}`;
  const workbookRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
${wbRelsList}
<Relationship Id="${stylesRelId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;

  const entries = [
    { name: '[Content_Types].xml', data: enc.encode(contentTypes) },
    { name: '_rels/.rels', data: enc.encode(rels) },
    { name: 'xl/workbook.xml', data: enc.encode(workbook) },
    { name: 'xl/_rels/workbook.xml.rels', data: enc.encode(workbookRels) },
    { name: 'xl/styles.xml', data: enc.encode(STYLES_XML) }
  ];

  normalized.forEach((s, i) => {
    entries.push({
      name: `xl/worksheets/sheet${i + 1}.xml`,
      data: enc.encode(buildSheetXml(s.headers, s.rows))
    });
  });

  const zipBlob = await createZip(entries);
  return blobToBytes(zipBlob);
}

async function saveXlsxBytes(bytes, filename) {
  let bin = '';
  const CH = 0x8000;
  for (let i = 0; i < bytes.length; i += CH) {
    bin += String.fromCharCode.apply(null, bytes.subarray(i, i + CH));
  }
  const base64 = btoa(bin);
  return callBackground('DownloadFile', {
    base64,
    contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    filename
  });
}

/**
 * 生成多工作表 xlsx 并下载
 * @param {Array<{name?:string, headers?:string[], rows:Array<Array<string|number>>}>} sheets
 * @param {string} filename 文件名（含 .xlsx）
 */
export async function downloadMultiSheetXlsx(sheets, filename) {
  const bytes = await buildMultiSheetXlsxBytes(sheets);
  return saveXlsxBytes(bytes, filename);
}

/**
 * 生成单工作表 xlsx 并下载（保持向后兼容）
 * @param {string[]} headers 表头
 * @param {Array<Array<string|number>>} rows 数据行
 * @param {string} filename 文件名（含 .xlsx）
 */
export async function downloadXlsx(headers, rows, filename) {
  return downloadMultiSheetXlsx([{ name: 'Sheet1', headers, rows }], filename);
}
