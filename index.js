/* ST-Script-Regex-Manager v3.5.6 */
import './script-manager.js';
import './regex-manager.js';

(() => {
  'use strict';
  const ENABLE_KEY = 'stmgr_enabled_v2'; // '1' | '0'
  const MODE_KEY = 'stmgr_ball_mode_v2'; // 'single' | 'dual'
  const PANE_KEY = 'stmgr_active_pane_v2'; // 'script' | 'regex'
  const SHARED_QPOS = 'stmgr_shared_qpos_v1';
  const RX_BALL_ID = 'stmgr-ball-rx';
  const RX_BALL_POS_KEY = 'stmgr_rx_ball_pos_v2';

  const isEnabled = () => {
    try { return localStorage.getItem(ENABLE_KEY) !== '0'; } catch { return true; }
  };
  const getUnifiedEntries = () => {
    const e = window.__stmgr_sm?.getBallCfg?.()?.entries;
    return e && typeof e === 'object' ? { quick: e.quick !== false, menu: e.menu !== false, float: e.float !== false } : { quick: true, menu: true, float: true };
  };
  function syncEntries() {
    const on = isEnabled();
    const entries = getUnifiedEntries();
    const showMenu = on && entries.menu;
    const showFloat = on && entries.float;
    const showQuick = on && entries.quick;
    const smWand = document.getElementById('scrmgr-wand');
    const rxWand = document.getElementById('rxmgr-wand');
    if (smWand) smWand.style.display = showMenu ? '' : 'none';
    if (rxWand) rxWand.style.display = showMenu ? '' : 'none';
    const sb = document.getElementById('scrmgr-ball');
    if (sb) sb.style.display = showFloat ? 'flex' : 'none';
    if (showFloat && getBallMode() === 'dual') mountDualBall(); else removeDualBall();
    try { window.__stmgr_rx?.applySharedEntries?.({ quick: showQuick, menu: showMenu, float: showFloat }); } catch {}
    try { window.__stmgr_sm?.syncQuickEntry?.(showQuick); } catch {}
  }
  const setEnabled = on => {
    try { localStorage.setItem(ENABLE_KEY, on ? '1' : '0'); } catch {}
    if (!on) {
      window.__stmgr_sm?.close?.();
      window.__stmgr_sm?.closeQuick?.();
      window.__stmgr_rx?.close?.();
      window.__stmgr_rx?.closeQuick?.();
    }
    syncEntries();
    updateSettingsUI();
  };
  const getBallMode = () => {
    try { return localStorage.getItem(MODE_KEY) === 'dual' ? 'dual' : 'single'; } catch { return 'single'; }
  };
  const setBallMode = mode => {
    const m = mode === 'dual' ? 'dual' : 'single';
    try { localStorage.setItem(MODE_KEY, m); } catch {}
    syncDualBall();
    syncBars();
    updateSettingsUI();
  };
  const getActivePane = () => {
    try { return localStorage.getItem(PANE_KEY) === 'regex' ? 'regex' : 'script'; } catch { return 'script'; }
  };
  const setActivePane = pane => {
    try { localStorage.setItem(PANE_KEY, pane === 'regex' ? 'regex' : 'script'); } catch {}
    syncBars();
  };

  function captureQuickPos(fromPane) {
    try {
      const root = fromPane === 'regex' ? window.__stmgr_rx?.getQuick?.() : window.__stmgr_sm?.getQuick?.();
      const win = root?.querySelector?.(fromPane === 'regex' ? '.rxmgr-qwin' : '.scrmgr-qwin');
      if (!win) return;
      const r = win.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        localStorage.setItem(SHARED_QPOS, JSON.stringify({ x: r.left, y: r.top }));
      }
    } catch {}
  }

  const SHARED_PREFS_KEY = 'stmgr_shared_prefs_v1';
  const SHARED_PREF_BOOL_KEYS = ['sticky', 'stickyColor', 'swColor', 'accordion', 'btnDrag', 'tabAccent'];
  const normSharedPrefs = raw => {
    const out = {};
    if (!raw || typeof raw !== 'object') return out;
    SHARED_PREF_BOOL_KEYS.forEach(k => { if (typeof raw[k] === 'boolean') out[k] = raw[k]; });
    if (['follow', 'on', 'off'].includes(raw.stickyArc)) out.stickyArc = raw.stickyArc;
    return out;
  };
  const getSharedPrefs = () => {
    try { return normSharedPrefs(JSON.parse(localStorage.getItem(SHARED_PREFS_KEY) || '{}')); } catch { return {}; }
  };
  const setSharedPrefs = (patch, fromPane) => {
    const next = Object.assign(getSharedPrefs(), normSharedPrefs(patch));
    try { localStorage.setItem(SHARED_PREFS_KEY, JSON.stringify(next)); } catch {}
    if (fromPane !== 'script') { try { window.__stmgr_sm?.applySharedPrefs?.(next); } catch {} }
    if (fromPane !== 'regex') { try { window.__stmgr_rx?.applySharedPrefs?.(next); } catch {} }
    return next;
  };

  window.__stmgr_coord = {
    getSharedPrefs,
    setSharedPrefs,
    syncEntries,
    isEnabled,
    setEnabled,
    getBallMode,
    setBallMode,
    getActivePane,
    setActivePane,
    switchTo(pane, isQuick = false) {
      if (!isEnabled()) return;
      const single = getBallMode() === 'single';
      if (isQuick && single) captureQuickPos(pane === 'regex' ? 'script' : 'regex');
      if (pane === 'regex') {
        setActivePane('regex');
        if (isQuick) {
          window.__stmgr_rx?.openQuick?.();
          if (single) window.__stmgr_rx?.placeQuick?.();
        } else {
          window.__stmgr_rx?.open?.();
        }
      } else {
        setActivePane('script');
        if (isQuick) {
          window.__stmgr_sm?.openQuick?.();
          if (single) window.__stmgr_sm?.placeQuick?.();
        } else {
          window.__stmgr_sm?.open?.();
        }
      }
      syncBars();
    },
  };

  function makeSwitchBar(current, isQuick, trailingEl) {
    const bar = document.createElement('div');
    bar.className = 'stmgr-switch-bar' + (isQuick ? ' is-quick' : '');
    bar.dataset.stmgrBar = current + (isQuick ? '-q' : '-m');
    const pill = document.createElement('div');
    pill.className = 'stmgr-switch-pill';
    const b1 = document.createElement('button');
    b1.type = 'button';
    b1.className = 'stmgr-switch-btn' + (current === 'script' ? ' is-active' : '');
    b1.textContent = '📁 脚本';
    b1.onclick = e => { e.stopPropagation(); window.__stmgr_coord.switchTo('script', isQuick); };
    const b2 = document.createElement('button');
    b2.type = 'button';
    b2.className = 'stmgr-switch-btn' + (current === 'regex' ? ' is-active' : '');
    b2.textContent = '🧩 正则';
    b2.onclick = e => { e.stopPropagation(); window.__stmgr_coord.switchTo('regex', isQuick); };
    pill.append(b1, b2);
    bar.append(pill);
    if (trailingEl) bar.append(trailingEl);
    return bar;
  }

  function injectSwitchBar(root, headerSel, pane, isQuick, trailingEl) {
    if (!root) return;
    const hdr = root.querySelector(headerSel);
    if (!hdr || !hdr.parentElement) return;
    let bar = hdr.parentElement.querySelector('.stmgr-switch-bar');
    if (!bar) {
      bar = makeSwitchBar(pane, isQuick, trailingEl);
      hdr.insertAdjacentElement('afterend', bar);
    } else if (trailingEl && !trailingEl.isConnected) {
      bar.append(trailingEl);
    }
    const isDual = getBallMode() === 'dual';
    bar.classList.toggle('is-hidden-pill', isDual);
    bar.classList.toggle('is-empty', isDual && !trailingEl);
  }

  function syncBars() {
    injectSwitchBar(window.__stmgr_sm?.getRoot?.(), '.scrmgr-hd', 'script', false, null);
    injectSwitchBar(window.__stmgr_sm?.getQuick?.(), '.scrmgr-qhd', 'script', true, null);
    injectSwitchBar(window.__stmgr_rx?.getRoot?.(), '.rxmgr-hd', 'regex', false, window.__stmgr_rx?.getSaveBtn?.() || null);
    injectSwitchBar(window.__stmgr_rx?.getQuick?.(), '.rxmgr-qhd', 'regex', true, null);
  }

  function mountDualBall() {
    if (!isEnabled() || document.getElementById(RX_BALL_ID)) return;
    const btn = document.createElement('button');
    btn.id = RX_BALL_ID;
    btn.type = 'button';
    btn.title = '正则管理器（点击打开，长按快捷面板，拖动可移动）';
    btn.textContent = '🧩';
    const smCfg = window.__stmgr_sm?.getBallCfg?.() || {};
    const sz = Math.max(32, Math.min(72, Number(smCfg.size) || 48));
    btn.style.width = sz + 'px';
    btn.style.height = sz + 'px';
    btn.style.fontSize = Math.round(sz * 0.48) + 'px';
    try {
      const saved = JSON.parse(localStorage.getItem(RX_BALL_POS_KEY) || 'null');
      const maxX = Math.max(8, window.innerWidth - sz - 8);
      const maxY = Math.max(8, window.innerHeight - sz - 8);
      const x = saved && Number.isFinite(saved.x) ? Math.min(maxX, Math.max(8, saved.x)) : maxX;
      const y = saved && Number.isFinite(saved.y) ? Math.min(maxY, Math.max(8, saved.y)) : Math.max(60, Math.round(window.innerHeight * 0.56));
      btn.style.left = x + 'px';
      btn.style.top = y + 'px';
    } catch {
      btn.style.right = '12px';
      btn.style.top = '56%';
    }
    const openRx = () => {
      if (!isEnabled()) return;
      const cfg = window.__stmgr_sm?.getBallCfg?.() || {};
      if (cfg.action === 'quick') {
        if (window.__stmgr_rx?.isQuickOpen?.()) window.__stmgr_rx.closeQuick();
        else window.__stmgr_rx?.openQuick?.();
      } else {
        if (window.__stmgr_rx?.isOpen?.()) window.__stmgr_rx.close();
        else window.__stmgr_rx?.open?.();
      }
    };
    let sx = 0, sy = 0, bx = 0, by = 0, dragging = false, moved = false, longTimer = 0, longFired = false, dockTimer = 0, docked = false, undockTap = false;
    const THRESH = 5, MARGIN = 3, LONG = 560, REVEAL = 1200;
    const savePos = () => {
      try {
        const r = btn.getBoundingClientRect();
        localStorage.setItem(RX_BALL_POS_KEY, JSON.stringify({ x: Math.round(r.left), y: Math.round(r.top) }));
      } catch {}
    };
    const clearDock = () => {
      if (dockTimer) { clearTimeout(dockTimer); dockTimer = 0; }
      docked = false;
      btn.classList.remove('docked', 'asleep');
      btn.style.transform = '';
    };
    const scheduleDock = () => {
      if (dockTimer) clearTimeout(dockTimer);
      dockTimer = setTimeout(() => {
        const r = btn.getBoundingClientRect();
        const mid = r.left + r.width / 2;
        const onRight = mid >= window.innerWidth / 2;
        btn.style.left = (onRight ? window.innerWidth - r.width - MARGIN : MARGIN) + 'px';
        btn.classList.add('docked', 'asleep');
        btn.style.transform = onRight ? `translateX(${Math.round(r.width * 0.48)}px)` : `translateX(-${Math.round(r.width * 0.48)}px)`;
        docked = true;
        savePos();
      }, 550);
    };
    btn.addEventListener('pointerdown', e => {
      if (e.button && e.button !== 0) return;
      dragging = true; moved = false; longFired = false; undockTap = false;
      const r = btn.getBoundingClientRect();
      sx = e.clientX; sy = e.clientY; bx = r.left; by = r.top;
      if (docked) { clearDock(); undockTap = true; setTimeout(() => { undockTap = false; }, REVEAL); }
      try { btn.setPointerCapture(e.pointerId); } catch {}
      longTimer = setTimeout(() => {
        longFired = true;
        if (isEnabled()) window.__stmgr_rx?.openQuick?.();
      }, LONG);
    });
    btn.addEventListener('pointermove', e => {
      if (!dragging) return;
      const dx = e.clientX - sx, dy = e.clientY - sy;
      if (!moved && Math.hypot(dx, dy) > THRESH) {
        moved = true;
        if (longTimer) { clearTimeout(longTimer); longTimer = 0; }
        clearDock();
      }
      if (moved) {
        const w = btn.offsetWidth || sz, h = btn.offsetHeight || sz;
        const nx = Math.max(MARGIN, Math.min(window.innerWidth - w - MARGIN, bx + dx));
        const ny = Math.max(MARGIN, Math.min(window.innerHeight - h - MARGIN, by + dy));
        btn.style.left = nx + 'px';
        btn.style.top = ny + 'px';
      }
    });
    const endDrag = () => {
      if (!dragging) return;
      dragging = false;
      if (longTimer) { clearTimeout(longTimer); longTimer = 0; }
      if (moved) { savePos(); scheduleDock(); }
    };
    btn.addEventListener('pointerup', endDrag);
    btn.addEventListener('pointercancel', endDrag);
    btn.addEventListener('click', e => {
      e.preventDefault(); e.stopPropagation();
      if (moved || longFired) { moved = false; return; }
      if (undockTap) { undockTap = false; return; }
      openRx();
    });
    document.body.append(btn);
    scheduleDock();
  }

  function removeDualBall() { document.getElementById(RX_BALL_ID)?.remove(); }
  function syncDualBall() { syncEntries(); }

  let settingsSelect = null, enableToggle = null;
  function updateSettingsUI() {
    if (settingsSelect) settingsSelect.value = getBallMode();
    if (enableToggle) enableToggle.checked = isEnabled();
  }
  function mountExtensionSettings() {
    const host = document.getElementById('extensions_settings') || document.getElementById('extensions_settings2');
    if (!host || document.getElementById('stmgr-ext-drawer')) return;
    const wrap = document.createElement('div');
    wrap.id = 'stmgr-ext-drawer';
    wrap.className = 'inline-drawer';
    wrap.innerHTML = `
      <div class="inline-drawer-toggle inline-drawer-header">
        <b>脚本 &amp; 正则管理器 v3.5.44</b>
        <div class="inline-drawer-icon fa-solid fa-circle-chevron-down down"></div>
      </div>
      <div class="inline-drawer-content stmgr-ext-box">
        <div class="stmgr-ext-row">
          <span>启用扩展（总开关）</span>
          <input type="checkbox" id="stmgr-enable-toggle" />
        </div>
        <div class="stmgr-ext-row">
          <span>悬浮球模式</span>
          <select id="stmgr-ball-mode-select" class="text_pole" style="width:auto;min-width:155px;">
            <option value="single">单球合并（面板内切换）</option>
            <option value="dual">双球独立（隐藏分栏）</option>
          </select>
        </div>
        <div class="stmgr-ext-btns">
          <button type="button" class="menu_button" id="stmgr-open-sm">打开脚本管理</button>
          <button type="button" class="menu_button" id="stmgr-open-rx">打开正则管理</button>
          <button type="button" class="menu_button" id="stmgr-open-ball">悬浮球设置</button>
          <button type="button" class="menu_button" id="stmgr-sync-bb">同步柏宝箱分组</button>
        </div>
      </div>
    `;
    host.append(wrap);
    enableToggle = wrap.querySelector('#stmgr-enable-toggle');
    enableToggle.checked = isEnabled();
    enableToggle.addEventListener('change', () => setEnabled(enableToggle.checked));
    settingsSelect = wrap.querySelector('#stmgr-ball-mode-select');
    settingsSelect.value = getBallMode();
    settingsSelect.addEventListener('change', () => setBallMode(settingsSelect.value));
    wrap.querySelector('#stmgr-open-sm').addEventListener('click', () => window.__stmgr_coord.switchTo('script', false));
    wrap.querySelector('#stmgr-open-rx').addEventListener('click', () => window.__stmgr_coord.switchTo('regex', false));
    wrap.querySelector('#stmgr-open-ball').addEventListener('click', () => window.__stmgr_sm?.openBallSettings?.());
    wrap.querySelector('#stmgr-sync-bb').addEventListener('click', () => window.__stmgr_rx?.syncBaiBaiGroups?.());
  }

  function boot() {
    syncBars();
    mountExtensionSettings();
    syncEntries();
  }
  setTimeout(boot, 250);
  let _mountTries = 0;
  let _mountTimer = setInterval(() => {
    mountExtensionSettings();
    syncBars();
    syncEntries();
    if (document.getElementById('stmgr-ext-drawer') || ++_mountTries >= 12) {
      clearInterval(_mountTimer);
      _mountTimer = 0;
    }
  }, 1500);
  console.log('[脚本&正则管理器] v3.5.44 已加载');
})();
