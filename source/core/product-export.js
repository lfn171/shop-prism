/** 商品面板、SKU 弹窗和整包下载共用同一份规格数据。 */
import { buildMultiSheetXlsxBytes } from './xlsx.js';

export function getSkuDetails(data) {
  const details = data.extra?.skuDetails;
  if (Array.isArray(details) && details.length) return details;
  return (data.skus || []).map((s, i) => ({
    specs: s.name || `规格 ${i + 1}`,
    price: data.price ?? '',
    imageUrl: s.url || ''
  }));
}

export function skuSheet(skus) {
  return {
    name: 'SKU明细',
    headers: ['序号', 'SKU ID', '规格组合', '价格', '优惠价', '库存', '规格图链接'],
    rows: skus.map((s, i) => [
      i + 1, s.skuId ?? '', s.specs ?? '', s.price ?? '', s.promoPrice ?? '', s.stock ?? '', s.imageUrl ?? ''
    ])
  };
}

function textFile(name, text) {
  return { name, blob: new Blob(['\ufeff', text], { type: 'text/plain;charset=utf-8' }) };
}

/** 不同地址有时返回同一文件。保留各位置，仅在整组内容一致时提醒。 */
export function repeatedImageWarning(entries) {
  const repeated = ['主图', '详情图'].filter((group) => {
    const photos = entries.filter((e) => e.name.startsWith(group + '/') && !e.name.endsWith('.txt'));
    if (photos.length < 2) return false;
    const first = photos[0].data;
    return photos.slice(1).every(({ data }) => data.length === first.length &&
      data.every((byte, i) => byte === first[i]));
  });
  return repeated.length ? repeated.join('、') + '组内的图片内容相同，已按原顺序保留。' : '';
}

/** 仅生成本地文件，交给下载器与图片一起写入同一个 ZIP。 */
export async function buildProductDocuments(data) {
  const files = [];
  const missing = [];
  const skus = getSkuDetails(data);
  const title = String(data.title || '').trim();
  if (title) files.push(textFile('商品标题.txt', title));
  else missing.push('商品标题');

  if (skus.length) {
    const bytes = await buildMultiSheetXlsxBytes([skuSheet(skus)]);
    files.push({
      name: 'SKU明细.xlsx',
      blob: new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
    });
  } else missing.push('SKU明细');

  if (!data.images?.some(Boolean)) missing.push('主图');
  if (!data.descImages?.some(Boolean)) missing.push('详情图');
  const notes = [];
  if (missing.length) notes.push(`未采集到${missing.join('、')}。`);
  if (skus.length && !data.extra?.skuDetails?.length) {
    notes.push('未获取到完整 SKU 组合，表格按规格图整理，价格取自商品页。');
  }
  const warning = notes.join('');
  if (warning) {
    files.push(textFile('打包说明.txt', warning + '\r\n请在商品页展开详情或规格，待内容加载后重新打包。'));
  }
  return { files, warning };
}
