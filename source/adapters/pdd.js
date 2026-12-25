/**
 * 拼多多商品详情。H5 读当前商品的内嵌数据，批发站读详情与规格接口。
 * 主图、详情图按画廊字段和页面区域区分，不能把整页大图或剩余图片当成某一类。
 */
import { makeAdapter, deepFind, uniq } from './_generic.js';
import { callBackground, callPage, sleep } from '../core/util.js';

function pddPic(raw) {
  let t = String(raw || '').trim();
  if (!/^(https?:)?\/\//i.test(t)) return '';
  if (t.startsWith('//')) t = 'https:' + t;
  /* 拼多多图床缩略参数 */
  return t.replace(/\?(imageView2|imageMogr2)[^#]*$/i, '')
    .replace(/(\.(?:jpe?g|png|webp))_\d+x\d+(q\d+)?\.(jpg|png|webp)$/i, '$1');
}

const PDD_IMG = /pddpic\.com|yangkeduo\.com|pinduoduo\.com/i;

// 同一原图可能使用不同的缩略参数和图床子域名。去重时不改变下载地址。
function imageKey(url) {
  return url.split(/[?#]/)[0].replace(/^https?:\/\/[^/]+\.pddpic\.com\//i, 'pddpic.com/');
}

const DETAIL_BOX = [
  '.detailContent', '.DCImg', 'img.goodsIntroImg', '.desc', '.description',
  '[class*="detail-content" i]', '[class*="detail-gallery" i]', '[class*="detailGallery" i]', '[class*="goods-desc" i]'
].join(',');
const NON_PRODUCT = [
  '#dts_item', '.sp-modal-mask', '[aria-label*="推荐商品"]', '[class*="recommend" i]', '[class*="related" i]',
  '[class*="review" i]', '[class*="comment" i]', '[class*="sku" i]', '[class*="spec" i]'
].join(',');
const MAIN_BOX = 'img.goods-img, [class*="goods-gallery" i], [class*="top-gallery" i], [class*="topGallery" i]';

function domPic(img) {
  return pddPic(img.getAttribute('data-src') || img.getAttribute('data-original') ||
    img.getAttribute('data-lazy-src') || img.currentSrc || img.src);
}

function uniquePics(urls) {
  const seen = new Set();
  return urls.filter((u) => {
    const key = u && imageKey(u);
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function carouselUrls(images) {
  const urls = images.map(domPic).filter(Boolean);
  // H5 无限轮播把末图复制到最前、首图复制到最后。先去掉克隆帧，避免末图排在第一位。
  const n = urls.length;
  if (n >= 4 && imageKey(urls[0]) === imageKey(urls[n - 2]) &&
      imageKey(urls[1]) === imageKey(urls[n - 1])) {
    return urls.slice(1, -1);
  }
  return urls;
}

function detailUrls(root, images, embedded) {
  const labels = [...root.querySelectorAll('h2,h3,h4,div,span,p')].filter((e) =>
    !e.childElementCount && !e.closest('header,nav,[role="tab"]'));
  const start = labels.find((e) => /^(商品详情|商品介绍|图文详情)$/.test(e.textContent.trim()));
  const after = (a, b) => Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
  if (start) {
    const end = labels.find((e) => after(start, e) &&
      /点击查看商品价格及其他说明|消费提醒|猜你喜欢|为你推荐|看了又看|更多推荐|相似商品/.test(e.textContent));
    const section = images.filter((i) => after(start, i) && (!end || after(i, end)));
    // 两种 H5 模板分别把标记放在图片本身和外层按钮上。详情图也可能是窄图。
    const labeled = section.filter((i) => i.matches('[aria-label="查看图片"]') ||
      i.parentElement?.matches('[aria-label="点击查看大图"]')).map(domPic).filter(Boolean);
    if (labeled.length) return labeled;
    if (!embedded.length) {
      const wide = section.filter((img) => {
        const width = Math.max(img.getBoundingClientRect().width, Number(img.getAttribute('width')) || 0);
        return !img.closest(MAIN_BOX + ', a') && width >= Math.min(innerWidth * 0.75, 320);
      }).map(domPic).filter(Boolean);
      if (wide.length) return wide;
    }
  }
  return [...embedded, ...images.filter((img) => img.closest(DETAIL_BOX)).map(domPic)];
}

/** 仅按商品画廊或明确的页面区域分类。商家可以同时在轮播和详情区放同一张图。 */
function applyGalleries(r, gallery) {
  const root = document.querySelector('.goods-container-v2') || document.body;
  const images = [...root.querySelectorAll('img')].filter((i) => !i.closest(NON_PRODUCT));
  const slides = images.filter((i) => i.matches('[aria-label="商品大图"]'));
  const carousel = carouselUrls(slides);
  const knownMain = gallery?.images || [];
  if (carousel.length) {
    const label = root.querySelector('[aria-label*="张商品图"]')?.getAttribute('aria-label');
    const total = Number(label?.match(/共\s*(\d+)\s*张商品图/)?.[1]);
    r.images = uniquePics(total && carousel.length >= total ? carousel : [...knownMain, ...carousel]);
  } else {
    const slider = [...root.querySelectorAll('[class*="swiper" i], [class*="carousel" i], .gallery, [class*="Car_slide"]')]
      .find((el) => !el.closest(NON_PRODUCT + ', ' + DETAIL_BOX) && el.querySelector('img') &&
        el.getBoundingClientRect().top + window.scrollY < 240);
    const main = images.filter((img) => !img.closest(DETAIL_BOX) && (img.closest(MAIN_BOX) || slider?.contains(img)));
    r.images = uniquePics([...knownMain, ...carouselUrls(main)]);
  }
  r.descImages = uniquePics(detailUrls(root, images, gallery?.descImages || []));

  const skuImgs = (r.extra.skuDetails || []).map((s) => ({ name: s.specs, url: s.imageUrl }));
  const byImage = new Map();
  for (const sku of (skuImgs.some((s) => s.url) ? skuImgs : r.skus)) {
    if (sku.url && !byImage.has(imageKey(sku.url))) byImage.set(imageKey(sku.url), sku);
  }
  r.skus = [...byImage.values()];
  return r;
}

/** 深搜第一个满足条件的对象 */
const findObj = (data, pred) => {
  try { return deepFind(data, pred); } catch (e) { return null; }
};

async function postJson(url, body, referer) {
  const res = await callBackground('FetchRequest', {
    url,
    responseType: 'text',
    timeout: 20000,
    referer,
    options: {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    }
  }, 26000);
  if (!res || !res.success) throw new Error((res && res.error) || 'fetch-fail');
  try { return JSON.parse(res.data); } catch (e) { return null; }
}

/* ---------------- 批发详情 ---------------- */

async function pifaDetail(goodsId) {
  const referer = location.href;
  const d = await postJson('https://pifa.pinduoduo.com/pifa/goods/queryGoodsDetail', { goodsId }, referer);
  if (!d) return null;
  let prop = null;
  try {
    prop = await postJson('https://pifa.pinduoduo.com/pifa/goods/queryGoodsPropertyInfo', { goodsId }, referer);
  } catch (e) { /* 规格接口失败不影响主流程 */ }
  return { detail: d, prop };
}

function galleryUrls(arr) {
  if (!Array.isArray(arr)) return [];
  return arr.map((x) => typeof x === 'string' ? x : x?.url || x?.imgUrl || x?.imageUrl).filter(Boolean);
}

function pddSkuDetails(skus, divisor) {
  if (!Array.isArray(skus)) return [];
  return skus.filter(Boolean).map((s) => {
    const dimensions = [];
    const parts = s.specs ?? s.specList ?? s.spec_list;
    const specs = Array.isArray(parts) ? parts.map((sp) => {
      if (typeof sp === 'string') return sp;
      const key = sp?.spec_key || sp?.specKey;
      const value = sp?.spec_value ?? sp?.specValue;
      if (key && value != null) dimensions.push([String(key), String(value)]);
      return key && value != null ? `${key}:${value}` : value;
    }).filter(Boolean).join(' / ') : '';
    // H5 的 goods 已按元展示，批发接口按分。按来源换算，不能用金额大小猜单位。
    const amount = s.groupPrice ?? s.group_price ?? s.normalPrice ?? s.normal_price;
    const skuId = String(s.skuID || s.skuId || s.sku_id || '');
    return {
      skuId, dimensions,
      specs: specs || s.specName || s.spec_name || (typeof s.specs === 'string' && s.specs) || skuId,
      price: amount != null && amount !== '' && Number.isFinite(+amount) ? (+amount / divisor).toFixed(2) : '',
      promoPrice: '',
      stock: String(s.quantity ?? s.stock ?? ''),
      imageUrl: pddPic(s.thumbUrl || s.thumb_url || s.imageUrl || s.imgUrl)
    };
  }).filter((s) => s.skuId || s.specs);
}

async function readSkuPages(path, goodsId, fallback) {
  const rows = [];
  let limit = 80;
  while (true) {
    const page = await callPage('probe', { path, skuOffset: rows.length, limit }, 1500);
    if (page?.error?.startsWith('too-large:') && limit > 1) {
      limit = Math.floor(limit / 2);
      continue;
    }
    const data = page?.data;
    if (!page?.ok || !data?.rows?.length || (data.id && data.id !== goodsId)) return fallback;
    rows.push(...data.rows);
    if (rows.length >= data.total) return rows;
  }
}

/* 只读取当前商品，避免无关页面数据占满 probe 的消息体积上限。 */
async function h5Embedded(goodsId) {
  const path = 'rawData.store.initDataObj.goods';
  const r = await callPage('probe', { path }, 1500);
  let g = r?.ok && r.data;
  if (!g && r?.error?.startsWith('too-large:')) {
    // 大商品对象可能超过页面桥的限制，按所需字段分别读取。
    const keys = ['goodsID', 'goodsId', 'goods_id', 'goodsName', 'goods_name', 'topGallery', 'detailGallery', 'videoGallery', 'minOnSaleGroupPrice', 'minGroupPrice'];
    g = Object.fromEntries(await Promise.all(keys.map(async (key) => {
      const part = await callPage('probe', { path: path + '.' + key }, 1500);
      return [key, part?.ok ? part.data : undefined];
    })));
  }
  if (!g) return null;
  const itemId = String(g.goodsID || g.goodsId || g.goods_id || '');
  if ((itemId && itemId !== goodsId) || !(g.goodsName || g.goods_name || itemId)) return null;
  const fallback = g.skus?.length ? g.skus : g.skuList || g.sku_list;
  const skuDetails = pddSkuDetails(await readSkuPages(path, goodsId, fallback), 1);
  const images = uniq(galleryUrls(g.topGallery || g.top_gallery).map(pddPic));
  if (!images.length) {
    const cover = pddPic(g.hdThumbUrl || g.thumbUrl || g.thumb_url);
    if (cover) images.push(cover);
  }

  return {
    title: g.goodsName || g.goods_name || '',
    itemId,
    images,
    descImages: uniq(galleryUrls(g.detailGallery || g.detail_gallery).map(pddPic)),
    videos: uniq(galleryUrls(g.videoGallery)),
    skuCount: skuDetails.length,
    skuDetails,
    price: (() => {
      const n = Number(g.minOnSaleGroupPrice || g.minGroupPrice || 0);
      return n > 0 ? String(n) : '';
    })()
  };
}

/* H5 的 rawData 是异步挂到 window 上的，面板首次采集（~2s）时往往还没有，
   所以做成「先返回 DOM + 后台轮询，拿到后 dispatch 刷新」。 */
const h5Cache = { id: '', data: null, task: null };

function saveH5(d) {
  const prev = h5Cache.data;
  // 同一商品切换选项时可能只剩当前 SKU，避免覆盖已读取的完整列表。
  if (prev && prev.skuCount > d.skuCount) {
    d.skuDetails = prev.skuDetails;
    d.skuCount = prev.skuCount;
  }
  h5Cache.data = d;
}

function kickH5(goodsId) {
  if (h5Cache.id !== goodsId) Object.assign(h5Cache, { id: goodsId, data: null, task: null });
  if (h5Cache.task) return h5Cache.task;
  h5Cache.task = (async () => {
    const deadline = Date.now() + 10000;
    while (h5Cache.id === goodsId && Date.now() < deadline) {
      try {
        const d = await h5Embedded(goodsId);
        if (h5Cache.id !== goodsId) return null;
        if (d) {
          const prev = h5Cache.data;
          if (!prev || d.title !== prev.title || d.skuCount !== prev.skuCount ||
              d.descImages.length !== prev.descImages.length || d.images.length !== prev.images.length) {
            saveH5(d);
            window.dispatchEvent(new CustomEvent('dts-desc-ready'));
          }
          if (d.title && d.skuCount && d.images.length && d.descImages.length) return d;
        }
      } catch (e) { /* 继续等 */ }
      await sleep(800);
    }
    return h5Cache.id === goodsId ? h5Cache.data : null;
  })();
  return h5Cache.task;
}

const base = makeAdapter({
  key: 'pdd',
  label: '拼多多',
  hosts: ['pifa.pinduoduo.com', 'mobile.pinduoduo.com', 'm.pinduoduo.com', 'mobile.yangkeduo.com'],
  platformName: () => '拼多多',
  picFn: pddPic,
  picHost: PDD_IMG,

  title: ['.goods-container-v2 .enable-select', '[class*="goods-name"]', '[class*="goodsName"]', '[class*="title"] h1', '[class*="detail-title"]'],
  /* 批发站店铺名在 a.goods-link / .store-name 里 */
  shopName: ['a.goods-link', '.store-name', '.mallLeft a', '.brief a', '[class*="mall-name"]', '[class*="shop-name"]', '[class*="mallName"]'],
  price: ['[class*="price"] [class*="num"]', '[class*="priceText"]', '[class*="group-price"]', '[class*="price"]'],
  sales: ['[class*="sales"]', '[class*="sold"]'],
  category: ['[class*="breadcrumb"]', '[class*="crumbs"]'],

  // 主图和详情图由 applyGalleries 统一处理。
  skuImgs: ['[class*="sku"] img', '[class*="spec"] img'],

  idFromUrl() {
    const u = new URL(location.href);
    return u.searchParams.get('goods_id') || u.searchParams.get('goodsId')
      /* 批发站是 /goods/detail/?gid=123 */
      || u.searchParams.get('gid') || u.searchParams.get('goodsID')
      || (location.pathname.match(/\/(\d{6,})/) || [, ''])[1]
      || (location.href.match(/[?&]gid=(\d+)/) || [, ''])[1]
      || '';
  }
});

/* 接口结果缓存：extract 先返回 DOM，接口回来了再触发面板刷新，
   避免面板卡在「正在解析当前页面…」等网络。 */
const cache = {};
let apiTask = null;
let apiGoodsId = '';

function kickApi(goodsId) {
  if (apiTask && apiGoodsId === goodsId) return apiTask;
  apiGoodsId = goodsId;
  Object.assign(cache, { images: [], descImages: [], skus: [], fields: null });
  apiTask = (async () => {
    let pack;
    try { pack = await pifaDetail(goodsId); } catch (e) { return false; }
    if (!pack || apiGoodsId !== goodsId) return false;
    const detail = pack.detail;
    const gallery = findObj(detail, (o) => o.topGallery?.length || o.goodsGallery?.length || o.gallery?.length);
    const desc = findObj(detail, (o) => o.detailGallery?.length || o.detail_gallery?.length);
    cache.images = galleryUrls(gallery?.topGallery || gallery?.goodsGallery || gallery?.gallery).map(pddPic);
    cache.descImages = galleryUrls(desc?.detailGallery || desc?.detail_gallery).map(pddPic);

    const g = findObj(detail, (o) => (o.goodsName || o.goods_name) && (o.goodsId || o.goods_id)) || {};
    const mall = findObj(detail, (o) => o.mallName || o.mall_name || o.shopName) || {};
    const pv = findObj(detail, (o) => o.minGroupPrice || o.minOnSaleGroupPrice || o.price);
    cache.fields = {
      title: g.goodsName || g.goods_name || '',
      shopName: mall.mallName || mall.mall_name || mall.shopName || '',
      price: pv && typeof (pv.minGroupPrice || pv.minOnSaleGroupPrice || pv.price) === 'number'
        ? String((pv.minGroupPrice || pv.minOnSaleGroupPrice || pv.price) / 100) : ''
    };

    const prop = pack.prop && (pack.prop.result || pack.prop);
    const skuData = findObj([prop, detail], (o) => o.skus?.length || o.skuList?.length);
    if (skuData) cache.fields.skuDetails = pddSkuDetails(skuData.skus || skuData.skuList, 100);
    const skus = [];
    const walkSku = (v, d = 0) => {
      if (!v || d > 6) return;
      if (Array.isArray(v)) { v.forEach((x) => walkSku(x, d + 1)); return; }
      if (typeof v === 'object') {
        const u = v.imageUrl || v.imgUrl || v.thumbUrl || v.image || '';
        const n = v.specName || v.name || v.value || '';
        if (typeof u === 'string' && PDD_IMG.test(u) && n) skus.push({ name: String(n).slice(0, 40), url: pddPic(u) });
        Object.values(v).forEach((x) => walkSku(x, d + 1));
      }
    };
    walkSku(prop);
    if (skus.length) cache.skus = skus.slice(0, 60);

    try { window.dispatchEvent(new CustomEvent('dts-desc-ready')); } catch (e) {}
    return true;
  })();
  return apiTask;
}

const origExtract = base.extract.bind(base);

base.extract = async function () {
  const r = await origExtract();

  /* 页面上的销量文案是「已售83.3万+件」「已售 1万+」，去掉前后缀只留数字，
     否则面板会显示成「已售 已售83.3万+件件」 */
  if (r.sales) {
    r.sales = String(r.sales).replace(/^已售\s*/, '').replace(/\s*(件|人|笔|单)?\s*$/, '').trim();
  }

  const goodsId = r.itemId || base.idFromUrl();
  if (!goodsId) return applyGalleries(r);

  /* H5 站：优先用内嵌数据（DOM 的 class 全是哈希，选择器靠不住） */
  if (!/^pifa\./.test(location.hostname)) {
    const em = (h5Cache.id === goodsId && h5Cache.data) || null;
    if (em) {
      if (em.title) r.title = em.title;
      if (em.itemId) r.itemId = em.itemId;
      if (em.price && !r.price) r.price = em.price;
      if (em.videos.length) {
        /* 内嵌和 DOM 会给同一个视频的不同地址（带不带参数），按去参后去重 */
        const key = (u) => String(u).split('?')[0];
        const m = new Map();
        [...r.videos, ...em.videos].forEach((u) => { if (u && !m.has(key(u))) m.set(key(u), u); });
        r.videos = [...m.values()];
      }
      r.extra = Object.assign({}, r.extra || {}, { dataFrom: 'h5-embed' });
      if (em.skuCount) r.extra.skuCount = em.skuCount;
      if (em.skuDetails && em.skuDetails.length) r.extra.skuDetails = em.skuDetails;
    } else {
      kickH5(goodsId); /* 后台等 rawData，拿到后会触发刷新 */
    }

    return applyGalleries(r, em);
  }

  kickApi(goodsId);

  if (cache.skus && cache.skus.length > r.skus.length) r.skus = cache.skus;
  if (cache.fields) {
    if (cache.fields.title) r.title = cache.fields.title;
    if (cache.fields.skuDetails?.length) {
      r.extra.skuDetails = cache.fields.skuDetails;
      r.extra.skuCount = cache.fields.skuDetails.length;
    }
    if (!r.shopName && cache.fields.shopName) r.shopName = cache.fields.shopName;
    if (!r.price && cache.fields.price) r.price = cache.fields.price;
  }
  return applyGalleries(r, cache);
};

base.refreshSkus = async () => {
  const id = base.idFromUrl();
  if (!id) return;
  if (/^pifa\./.test(location.hostname)) return kickApi(id);
  if (h5Cache.id !== id) kickH5(id);
  const latest = await h5Embedded(id);
  if (latest && h5Cache.id === id) saveH5(latest);
  if (!h5Cache.data?.skuCount) await kickH5(id);
};

/** 面板点「下载详情图」时会先等这个；平时靠 dts-desc-ready 事件自动刷新 */
base.waitDesc = async () => {
  const id = base.idFromUrl();
  if (!id) return;
  if (/^pifa\./.test(location.hostname)) await kickApi(id);
  else {
    await kickH5(id);
    // 规格和画廊可能在首次渲染后更新，打包前重新读取当前商品。
    const latest = await h5Embedded(id);
    if (latest && h5Cache.id === id) saveH5(latest);
  }
};

export default base;
