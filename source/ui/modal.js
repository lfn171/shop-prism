/**
 * ui/modal.js —— 下载任务弹窗（逐文件状态 + 水位波浪球总进度 + 失败重试）
 * 水位进度球：圆形容器内双层水波纹随进度平滑上升，居中显示百分比与阶段标签，完成时切换语义实色。
 */

const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtSize = (n) => {
  if (!n) return '';
  if (n < 1024) return n + ' B';
  if (n < 1024 * 1024) return (n / 1024).toFixed(1) + ' KB';
  return (n / 1024 / 1024).toFixed(2) + ' MB';
};

const MODE_LABEL = {
  download: '下载中',
  zip: '打包中',
  save: '保存中',
  done: '已完成',
  warn: '部分失败',
  fail: '下载失败',
};

/* 自包含水位球样式：避免宿主页面重置 SVG 或未重载扩展时旧 CSS 缓存导致异常 */
const RING_STYLE_ID = 'dts_modal_wave_style';
const RING_CSS = `
@keyframes dts-wave-flow {
  from { transform: translate3d(0, 0, 0); }
  to { transform: translate3d(-50%, 0, 0); }
}
@keyframes dts-wave-flow-rev {
  from { transform: translate3d(-50%, 0, 0); }
  to { transform: translate3d(0, 0, 0); }
}
#dts_dialog_mask .dts-progress {
  display: flex !important;
  align-items: center !important;
  gap: 18px !important;
  padding: 14px 16px !important;
  margin: 0 0 14px !important;
  border-radius: 12px !important;
  background: #f8fafc !important;
  border: 1px solid rgba(15, 23, 42, 0.06) !important;
  box-sizing: border-box !important;
}
#dts_dialog_mask .dts-wave-ball {
  --wave-ring: #2563eb;
  --wave-front: #3b82f6;
  --wave-back: rgba(59, 130, 246, 0.28);
  --wave-glow: rgba(37, 99, 235, 0.14);
  position: relative !important;
  width: 86px !important;
  height: 86px !important;
  min-width: 86px !important;
  max-width: 86px !important;
  flex: 0 0 86px !important;
  border-radius: 50% !important;
  padding: 3.5px !important;
  background: #ffffff !important;
  border: 2.5px solid var(--wave-ring) !important;
  box-shadow: 0 4px 12px var(--wave-glow) !important;
  box-sizing: border-box !important;
  transition: border-color 240ms ease, box-shadow 240ms ease !important;
}
#dts_dialog_mask .dts-progress.is-zip .dts-wave-ball {
  --wave-ring: #4f46e5;
  --wave-front: #6366f1;
  --wave-back: rgba(99, 102, 241, 0.28);
  --wave-glow: rgba(79, 70, 229, 0.15);
}
#dts_dialog_mask .dts-progress.is-done .dts-wave-ball {
  --wave-ring: #10b981;
  --wave-front: #10b981;
  --wave-back: rgba(16, 185, 129, 0.30);
  --wave-glow: rgba(16, 185, 129, 0.16);
}
#dts_dialog_mask .dts-progress.is-warn .dts-wave-ball {
  --wave-ring: #f59e0b;
  --wave-front: #f59e0b;
  --wave-back: rgba(245, 158, 11, 0.28);
  --wave-glow: rgba(245, 158, 11, 0.16);
}
#dts_dialog_mask .dts-progress.is-fail .dts-wave-ball {
  --wave-ring: #ef4444;
  --wave-front: #ef4444;
  --wave-back: rgba(239, 68, 68, 0.28);
  --wave-glow: rgba(239, 68, 68, 0.16);
}
#dts_dialog_mask .dts-wave-clip {
  position: relative !important;
  width: 100% !important;
  height: 100% !important;
  border-radius: 50% !important;
  overflow: hidden !important;
  background: linear-gradient(180deg, #ffffff 0%, #f1f5f9 100%) !important;
  transform: translateZ(0) !important;
  isolation: isolate !important;
}
#dts_dialog_mask .dts-wave-level {
  position: absolute !important;
  left: 0 !important;
  right: 0 !important;
  top: 0 !important;
  height: 100% !important;
  transform: translateY(115%);
  transition: transform 460ms cubic-bezier(0.22, 1, 0.36, 1) !important;
  will-change: transform !important;
}
#dts_dialog_mask .dts-wave-svg {
  position: absolute !important;
  left: 0 !important;
  top: -10px !important;
  width: 200% !important;
  max-width: none !important;
  height: 145% !important;
  display: block !important;
  pointer-events: none !important;
}
#dts_dialog_mask .dts-wave-svg.back {
  top: -12px !important;
  animation: dts-wave-flow-rev 3.6s linear infinite !important;
}
#dts_dialog_mask .dts-wave-svg.front {
  animation: dts-wave-flow 2.3s linear infinite !important;
}
#dts_dialog_mask .dts-wave-svg.back path {
  fill: var(--wave-back) !important;
  transition: fill 240ms ease !important;
}
#dts_dialog_mask .dts-wave-svg.front path {
  fill: var(--wave-front) !important;
  transition: fill 240ms ease !important;
}
#dts_dialog_mask .dts-progress.is-done .dts-wave-svg,
#dts_dialog_mask .dts-progress.is-warn .dts-wave-svg,
#dts_dialog_mask .dts-progress.is-fail .dts-wave-svg {
  animation-play-state: paused !important;
}
#dts_dialog_mask .dts-ring-center {
  position: absolute !important;
  inset: 0 !important;
  z-index: 2 !important;
  display: flex !important;
  flex-direction: column !important;
  align-items: center !important;
  justify-content: center !important;
  gap: 2px !important;
  pointer-events: none !important;
}
#dts_dialog_mask .dts-ring-center .dts-pct {
  display: inline-flex !important;
  align-items: baseline !important;
  gap: 1px !important;
  line-height: 1 !important;
  font-variant-numeric: tabular-nums !important;
  color: #0f172a !important;
  text-shadow: 0 1px 0 rgba(255, 255, 255, 0.85), 0 0 8px rgba(255, 255, 255, 0.9) !important;
  transition: color 220ms ease, text-shadow 220ms ease !important;
}
#dts_dialog_mask .dts-ring-center .dts-pct b {
  font: 700 18px/1 var(--sp-mono, ui-monospace, SFMono-Regular, Menlo, monospace) !important;
  letter-spacing: -0.03em !important;
  color: inherit !important;
}
#dts_dialog_mask .dts-ring-center .dts-pct em {
  font: 500 10px/1 var(--sp-font, system-ui, sans-serif) !important;
  font-style: normal !important;
  color: #475569 !important;
  transition: color 220ms ease !important;
}
#dts_dialog_mask .dts-ring-sub {
  font-size: 10px !important;
  line-height: 1 !important;
  font-weight: 600 !important;
  color: #2563eb !important;
  text-shadow: 0 1px 0 rgba(255, 255, 255, 0.85), 0 0 6px rgba(255, 255, 255, 0.9) !important;
  transition: color 220ms ease, text-shadow 220ms ease !important;
}
#dts_dialog_mask .dts-progress.is-zip .dts-ring-sub { color: #4f46e5 !important; }
#dts_dialog_mask .dts-progress.is-done .dts-ring-sub { color: #059669 !important; }
#dts_dialog_mask .dts-progress.is-warn .dts-ring-sub { color: #d97706 !important; }
#dts_dialog_mask .dts-progress.is-fail .dts-ring-sub { color: #dc2626 !important; }
#dts_dialog_mask .dts-wave-ball.is-submerged .dts-pct {
  color: #ffffff !important;
  text-shadow: 0 1px 3px rgba(15, 23, 42, 0.24) !important;
}
#dts_dialog_mask .dts-wave-ball.is-submerged .dts-pct em {
  color: rgba(255, 255, 255, 0.88) !important;
}
#dts_dialog_mask .dts-wave-ball.is-sub-under .dts-ring-sub,
#dts_dialog_mask .dts-wave-ball.is-submerged .dts-ring-sub {
  color: rgba(255, 255, 255, 0.96) !important;
  text-shadow: 0 1px 2px rgba(15, 23, 42, 0.24) !important;
}
#dts_dialog_mask .dts-ring-info {
  flex: 1 !important;
  min-width: 0 !important;
  display: flex !important;
  flex-direction: column !important;
  gap: 10px !important;
}
#dts_dialog_mask .dts-ring-info .dts-stage {
  flex: none !important;
  font-size: 13.5px !important;
  font-weight: 600 !important;
  line-height: 1.35 !important;
  color: #0f172a !important;
}
#dts_dialog_mask .dts-progress.is-done .dts-stage { color: #059669 !important; }
#dts_dialog_mask .dts-progress.is-warn .dts-stage { color: #d97706 !important; }
#dts_dialog_mask .dts-progress.is-fail .dts-stage { color: #dc2626 !important; }
#dts_dialog_mask .dts-dialog .dts-ring-info .dts-task-summary {
  display: grid !important;
  grid-template-columns: repeat(3, minmax(0, 1fr)) !important;
  gap: 8px !important;
  padding: 0 !important;
  margin: 0 !important;
  border: 0 !important;
  background: none !important;
}
#dts_dialog_mask .dts-dialog .dts-ring-info .dts-task-summary .cell {
  display: flex !important;
  flex-direction: column !important;
  align-items: flex-start !important;
  gap: 4px !important;
  padding: 7px 10px !important;
  border-radius: 8px !important;
  background: #ffffff !important;
  border: 1px solid rgba(15, 23, 42, 0.06) !important;
}
#dts_dialog_mask .dts-dialog .dts-ring-info .dts-task-summary .k {
  font-size: 11px !important;
  line-height: 1 !important;
  color: #64748b !important;
}
#dts_dialog_mask .dts-dialog .dts-ring-info .dts-task-summary .v {
  font: 600 15px/1 var(--sp-mono, ui-monospace, SFMono-Regular, Menlo, monospace) !important;
  font-variant-numeric: tabular-nums !important;
  color: #0f172a !important;
}
#dts_dialog_mask .dts-dialog .dts-ring-info .dts-task-summary .v.ok { color: #059669 !important; }
#dts_dialog_mask .dts-dialog .dts-ring-info .dts-task-summary .v.fail { color: #dc2626 !important; }
#dts_dialog_mask .dts-dialog .dts-ring-info .dts-task-summary .v.fail.is-zero { color: #94a3b8 !important; }
`;

function ensureRingStyle() {
  document.getElementById('dts_modal_ring_style')?.remove();
  if (document.getElementById(RING_STYLE_ID)) return;
  const st = document.createElement('style');
  st.id = RING_STYLE_ID;
  st.textContent = RING_CSS;
  (document.head || document.documentElement).appendChild(st);
}

/**
 * @param {{title?:string, files:Array<{name:string}>, onRetry?:Function, onClose?:Function}} cfg
 */
export function openTaskModal(cfg) {
  ensureRingStyle();
  document.getElementById('dts_dialog_mask')?.remove();

  const files = cfg.files || [];
  const mask = document.createElement('div');
  mask.id = 'dts_dialog_mask';
  mask.innerHTML = `
    <div class="dts-dialog" role="dialog" aria-label="下载任务">
      <header class="dts-dialog-hd">
        <span class="dts-dialog-title">${esc(cfg.title || '下载任务')}</span>
        <span class="dts-dialog-close" title="关闭">
          <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4.4 4.4l7.2 7.2M11.6 4.4l-7.2 7.2" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>
        </span>
      </header>
      <div class="dts-dialog-bd">
        <div class="dts-progress">
          <div class="dts-wave-ball" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">
            <div class="dts-wave-clip">
              <div class="dts-wave-level">
                <svg class="dts-wave-svg back" width="160" height="96" viewBox="0 0 200 120" preserveAspectRatio="none" aria-hidden="true">
                  <path d="M0 12 Q25 22 50 12 T100 12 Q125 22 150 12 T200 12 L200 120 L0 120 Z" fill="rgba(59, 130, 246, 0.28)"/>
                </svg>
                <svg class="dts-wave-svg front" width="160" height="96" viewBox="0 0 200 120" preserveAspectRatio="none" aria-hidden="true">
                  <path d="M0 12 Q25 1 50 12 T100 12 Q125 1 150 12 T200 12 L200 120 L0 120 Z" fill="#3b82f6"/>
                </svg>
              </div>
              <div class="dts-ring-center">
                <span class="dts-pct"><b>0</b><em>%</em></span>
                <span class="dts-ring-sub">准备中</span>
              </div>
            </div>
          </div>
          <div class="dts-ring-info">
            <div class="dts-stage">准备中…</div>
            <div class="dts-task-summary">
              <div class="cell"><span class="k">成功</span><b class="v ok">0</b></div>
              <div class="cell"><span class="k">失败</span><b class="v fail is-zero">0</b></div>
              <div class="cell"><span class="k">总计</span><b class="v total">${files.length}</b></div>
            </div>
          </div>
        </div>
        <ul class="dts-task-list">
          ${files.map((f, i) => `
            <li data-i="${i}" class="pending">
              <span class="idx">${String(i + 1).padStart(2, '0')}</span>
              <span class="ico"></span>
              <span class="nm" title="${esc(f.name)}">${esc(f.name)}</span>
              <span class="st">等待</span>
            </li>`).join('')}
        </ul>
      </div>
      <footer class="dts-dialog-ft">
        <span class="dts-dialog-note"></span>
        <button class="dts-btn" data-act="retry" disabled>重试失败项</button>
        <button class="dts-btn primary" data-act="close">关闭</button>
      </footer>
    </div>`;
  document.documentElement.appendChild(mask);

  const $ = (s) => mask.querySelector(s);
  const listEl = $('.dts-task-list');
  const barWrap = $('.dts-progress');
  const waveBall = $('.dts-wave-ball');
  const waveLevel = $('.dts-wave-level');
  const pctEl = $('.dts-pct b');
  const subEl = $('.dts-ring-sub');
  const stageEl = $('.dts-stage');
  const dialogEl = $('.dts-dialog');
  const summary = { ok: $('.v.ok'), fail: $('.v.fail'), total: $('.v.total') };
  const retryBtn = mask.querySelector('[data-act="retry"]');
  const noteEl = $('.dts-dialog-note');

  const rows = Array.from(listEl.querySelectorAll('li'));
  const counts = { ok: 0, fail: 0, total: files.length };
  let lastRow = null;
  let pct = 0;

  /* 进度：水位平滑上升（0% 空瓶 -> 100% 蓄满）+ 阶段语义色 */
  function setPct(v, mode, opts = {}) {
    const clamped = Math.max(0, Math.min(100, Math.round(v)));
    pct = opts.reset ? clamped : Math.max(pct, clamped);
    const y = pct <= 0 ? 115 : pct >= 100 ? -12 : +(100 - pct).toFixed(1);
    waveLevel.style.transform = `translateY(${y}%)`;
    waveBall.setAttribute('aria-valuenow', String(pct));
    waveBall.classList.toggle('is-sub-under', pct >= 38);
    waveBall.classList.toggle('is-submerged', pct >= 60);
    if (pctEl) pctEl.textContent = pct;
    if (subEl && MODE_LABEL[mode]) subEl.textContent = MODE_LABEL[mode];
    const ended = mode === 'done' || mode === 'warn' || mode === 'fail';
    barWrap.classList.toggle('is-running', !ended);
    barWrap.classList.toggle('is-zip', mode === 'zip');
    barWrap.classList.toggle('is-done', mode === 'done');
    barWrap.classList.toggle('is-warn', mode === 'warn');
    barWrap.classList.toggle('is-fail', mode === 'fail');
  }

  function render() {
    summary.ok.textContent = counts.ok;
    summary.fail.textContent = counts.fail;
    summary.fail.classList.toggle('is-zero', counts.fail === 0);
    summary.total.textContent = counts.total;
    retryBtn.disabled = counts.fail === 0;
  }

  function updateFile(i, patch) {
    const row = rows[i];
    if (!row) return;
    const st = row.querySelector('.st');
    if (patch.state) {
      row.className = patch.state;
      if (patch.state === 'pending') st.textContent = '等待';
      if (patch.state === 'downloading') {
        st.textContent = '下载中';
        if (lastRow && lastRow !== row) lastRow.classList.remove('focus');
        row.classList.add('focus');
        lastRow = row;
        row.scrollIntoView({ block: 'nearest' });
      }
      if (patch.state === 'done') {
        st.textContent = patch.size ? fmtSize(patch.size) : '已完成';
        counts.ok++;
        render();
      }
      if (patch.state === 'failed') {
        st.textContent = '失败';
        st.title = patch.error || '';
        counts.fail++;
        render();
      }
      if (patch.state === 'skipped') st.textContent = '跳过';
      if (patch.state === 'retrying') {
        st.textContent = '重试中';
        counts.fail = Math.max(0, counts.fail - 1);
        render();
      }
    }
  }

  function stage(name, info = {}) {
    if (name === 'start') {
      stageEl.textContent = `共 ${info.total} 个文件，开始下载…`;
      setPct(2, 'download');
    }
    if (name === 'download') {
      stageEl.textContent = `正在下载 ${info.done}/${info.total}`;
      setPct(info.total ? 2 + (info.done / info.total) * 78 : 2, 'download');
    }
    if (name === 'zip') {
      const px = info.percent != null ? Math.floor(info.percent) : 0;
      stageEl.textContent = info.percent != null ? `正在打包 ${px}%` : '正在打包文件…';
      setPct(82 + (px / 100) * 15, 'zip');
    }
    if (name === 'save') {
      stageEl.textContent = info.total > 1 ? `正在保存 ${info.done}/${info.total}` : '正在保存…';
      setPct(98, 'save');
    }
    if (name === 'done') {
      const mode = info.fail ? (info.ok ? 'warn' : 'fail') : (info.warning ? 'warn' : 'done');
      setPct(100, mode);
      dialogEl.classList.remove('is-done', 'is-warn', 'is-fail');
      dialogEl.classList.add(`is-${mode}`);
      stageEl.textContent = info.fail ? `完成：成功 ${info.ok} 个，失败 ${info.fail} 个`
        : info.warning ? `已打包 ${info.ok} 个文件，请查看提示` : `全部完成，共 ${info.ok} 个文件`;
      noteEl.textContent = [info.notice, info.warning, info.fail && info.ok ? '失败项已写成「(请自行下载).txt」放进压缩包' : ''].filter(Boolean).join(' ');
      render();
    }
  }

  function close() {
    mask.remove();
    if (cfg.onClose) cfg.onClose();
  }

  mask.addEventListener('click', (e) => {
    if (e.target === mask) return close();
    if (e.target.closest('.dts-dialog-close')) return close();
    const btn = e.target.closest('[data-act]');
    if (!btn) return;
    const act = btn.getAttribute('data-act');
    if (act === 'close') close();
    if (act === 'retry' && cfg.onRetry) {
      const failed = rows.map((r, i) => ({ r, i })).filter(({ r }) => r.classList.contains('failed'));
      if (!failed.length) return;
      failed.forEach(({ i }) => {
        rows[i].className = 'pending';
        rows[i].querySelector('.st').textContent = '等待';
      });
      counts.fail = 0;
      counts.ok = counts.total - failed.length;
      dialogEl.classList.remove('is-done', 'is-warn', 'is-fail');
      stageEl.textContent = `正在重试 ${failed.length} 个失败项…`;
      noteEl.textContent = '';
      setPct(counts.total ? Math.round((counts.ok / counts.total) * 78) : 0, 'download', { reset: true });
      render();
      cfg.onRetry(failed.map(({ i }) => i));
    }
  });

  render();
  return { updateFile, stage, close, el: mask };
}
