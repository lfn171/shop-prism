/**
 * page/probe.js —— 通用「读页面内嵌数据」桥（MAIN world）
 *
 * 很多平台的商品数据挂在 window 上的全局对象里（拼多多 rawData、小红书 __INITIAL_STATE__…），
 * 但隔离世界的 content script 看不到。这里提供一个按路径取值的通用桥：
 *
 *   content script --postMessage({type:'probe', path:'rawData.store.initDataObj'})-->
 *   主世界 读 window.rawData.store.initDataObj → JSON 化（带体积上限）
 *   content script <--postMessage({ok, data})--
 *
 * 只做「读 + 序列化」，不执行任意代码，也不改页面。
 */
(function () {
  if (window.__SP_PROBE_BRIDGE__) return;
  window.__SP_PROBE_BRIDGE__ = true;

  const reply = (id, ok, data, error) => {
    try {
      window.postMessage({ from: 'dts_pro_page', id, ok, data, error }, '*');
    } catch (e) { /* ignore */ }
  };

  const MAX = 400 * 1024; /* 超过 400KB 就不再搬，避免卡死消息通道 */

  /** 按 'a.b.c' 取值 */
  const pick = (path) => {
    let cur = window;
    for (const seg of String(path || '').split('.')) {
      if (!seg) continue;
      if (cur == null) return undefined;
      cur = cur[seg];
    }
    return cur;
  };

  /**
   * 把页面对象转成纯数据。
   * 不能直接用 JSON.stringify：拼多多的 mobx store 里有「长得像 Date 但不是 Date」的对象，
   * stringify 内部会调它的 toJSON → toISOString，然后抛 "toISOString is not a function"。
   * 所以先手工深拷贝：只留 string/number/boolean/数组/纯对象，Date 转字符串，函数和 DOM 丢掉。
   */
  const sanitize = (v, depth, seen) => {
    if (v === null || v === undefined) return v;
    const t = typeof v;
    if (t === 'string' || t === 'number' || t === 'boolean') return v;
    if (t === 'function' || t === 'symbol' || t === 'bigint') return undefined;
    if (t !== 'object') return undefined;
    if (depth > 8) return undefined;
    if (seen.has(v)) return undefined;
    if (Object.prototype.toString.call(v) === '[object Date]') {
      try { return Date.prototype.toISOString.call(v); } catch (e) { return String(v); }
    }
    if (v.nodeType) return undefined;
    seen.add(v);
    if (Array.isArray(v)) {
      const arr = [];
      for (let i = 0; i < v.length && i < 500; i++) arr.push(sanitize(v[i], depth + 1, seen));
      return arr;
    }
    const out = {};
    let n = 0;
    let keys = [];
    try { keys = Object.keys(v); } catch (e) { return undefined; }
    for (const k of keys) {
      if (n++ > 300) break;
      let sv;
      try { sv = sanitize(v[k], depth + 1, seen); } catch (e) { continue; }
      if (sv !== undefined) out[k] = sv;
    }
    return out;
  };

  window.addEventListener('message', function (ev) {
    const m = ev.data;
    if (!m || m.from !== 'dts_pro_cs' || !m.id) return;

    if (m.type === 'probePing') {
      return reply(m.id, true, { href: location.href });
    }

    if (m.type === 'probe') {
      try {
        /* callPage 把参数放在 payload 里；直接 postMessage 的调用方可能放在顶层 */
        const path = (m.payload && m.payload.path) || m.path;
        if (!path) return reply(m.id, false, null, 'no-path');
        const raw = pick(path);
        if (raw === undefined || raw === null) return reply(m.id, false, null, 'not-found');
        // 同一款式对象可被多个 SKU 引用。每行独立防循环，避免后续行丢失款式。
        const offset = m.payload?.skuOffset;
        let clean;
        if (path === 'rawData.store.initDataObj.goods' && Number.isSafeInteger(offset) && offset >= 0) {
          const list = [raw.skus, raw.skuList, raw.sku_list].filter(Array.isArray)
            .sort((a, b) => b.length - a.length)[0] || [];
          const limit = Math.max(1, Math.min(80, Number(m.payload.limit) || 80));
          const rows = list.slice(offset, offset + limit).map(row => sanitize(row, 0, new WeakSet()));
          clean = { id: String(raw.goodsID || raw.goodsId || raw.goods_id || ''), total: list.length, rows };
        } else {
          clean = sanitize(raw, 0, new WeakSet());
        }
        if (clean === undefined) return reply(m.id, false, null, 'unserializable');
        const text = JSON.stringify(clean);
        if (!text) return reply(m.id, false, null, 'empty');
        if (text.length > MAX) return reply(m.id, false, null, 'too-large:' + text.length);
        return reply(m.id, true, JSON.parse(text));
      } catch (e) {
        return reply(m.id, false, null, String((e && e.message) || e));
      }
    }
  });
})();
