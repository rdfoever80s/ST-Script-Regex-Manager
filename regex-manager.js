/* 正则管理器 v1.3.0 — 复用脚本管理器 v2.66.19 界面与主题外壳，安全暂存 + 总保存 + 美化专属筛选 */
(() => {
  'use strict';

  // === ST Extension Compatibility Shim (native global regex + TavernHelper bridge) ===
  const getScriptId = () => 'st-script-regex-manager-rx';
  const appendInexistentScriptButtons = () => {};
  const eventOnButton = () => {};
  const eventOn = (ev, fn) => { try { window.SillyTavern?.getContext?.()?.eventSource?.on?.(ev, fn); } catch {} };
  const tavern_events = new Proxy({}, { get: (_, k) => window.SillyTavern?.getContext?.()?.event_types?.[k] || window.tavern_events?.[k] || k });
  const getCurrentCharacterName = () => { try { return window.TavernHelper?.getCurrentCharacterName?.() ?? window.SillyTavern?.getContext?.()?.name2 ?? ''; } catch { return ''; } };
  const getLoadedPresetName = () => { try { return window.TavernHelper?.getLoadedPresetName?.() ?? ''; } catch { return ''; } };
  const _rmQPosKey = () => (window.__stmgr_coord?.getBallMode?.() === 'single' ? 'stmgr_shared_qpos_v1' : K.qpos);

  const _ST_PLACE_TO_KEY = { 1: 'user_input', 2: 'ai_output', 3: 'slash_command', 5: 'world_info', 6: 'reasoning' };
  const _ST_KEY_TO_PLACE = { user_input: 1, ai_output: 2, slash_command: 3, world_info: 5, reasoning: 6 };
  function _stNativeToHelper(r) {
    if (!r || typeof r !== 'object') return r;
    const pl = Array.isArray(r.placement) ? r.placement : [];
    const src = { user_input: false, ai_output: false, slash_command: false, world_info: false, reasoning: false };
    for (const p of pl) { const k = _ST_PLACE_TO_KEY[p]; if (k) src[k] = true; }
    return {
      id: r.id || '',
      script_name: r.scriptName ?? r.script_name ?? '',
      enabled: r.disabled === undefined ? (r.enabled !== false) : !r.disabled,
      run_on_edit: !!(r.runOnEdit ?? r.run_on_edit),
      find_regex: r.findRegex ?? r.find_regex ?? '',
      trim_strings: Array.isArray(r.trimStrings) ? r.trimStrings.slice() : (Array.isArray(r.trim_strings) ? r.trim_strings.slice() : []),
      replace_string: r.replaceString ?? r.replace_string ?? '',
      source: r.source && typeof r.source === 'object' ? { ...src, ...r.source } : src,
      destination: r.destination && typeof r.destination === 'object' ? { ...r.destination } : { display: !!r.markdownOnly, prompt: !!r.promptOnly },
      min_depth: r.minDepth ?? r.min_depth ?? null,
      max_depth: r.maxDepth ?? r.max_depth ?? null,
      _substituteRegex: r.substituteRegex ?? 0,
      _rawNative: { ...r },
    };
  }
  function _stHelperToNative(r) {
    const base = (r && r._rawNative && typeof r._rawNative === 'object') ? { ...r._rawNative } : {};
    const placement = [];
    for (const [k, p] of Object.entries(_ST_KEY_TO_PLACE)) { if (r.source?.[k]) placement.push(p); }
    // 保留原对象中可能存在的其他未知 placement（例如 newer ST flags）
    if (Array.isArray(base.placement)) {
      for (const p of base.placement) {
        if (!_ST_PLACE_TO_KEY[p] && !placement.includes(p)) placement.push(p);
      }
    }
    return {
      ...base,
      id: r.id,
      scriptName: r.script_name ?? '',
      disabled: !r.enabled,
      runOnEdit: !!r.run_on_edit,
      findRegex: r.find_regex ?? '',
      trimStrings: Array.isArray(r.trim_strings) ? r.trim_strings.slice() : (typeof r.trim_strings === 'string' && r.trim_strings.length ? r.trim_strings.split('\n') : []),
      replaceString: r.replace_string ?? '',
      placement,
      substituteRegex: r._substituteRegex ?? base.substituteRegex ?? 0,
      minDepth: r.min_depth ?? null,
      maxDepth: r.max_depth ?? null,
      markdownOnly: !!r.destination?.display,
      promptOnly: !!r.destination?.prompt,
    };
  }
  function getTavernRegexes(opt) {
    if (!opt || opt.type === 'global') {
      const ctx = window.SillyTavern?.getContext?.();
      if (ctx?.extensionSettings && Array.isArray(ctx.extensionSettings.regex)) {
        return ctx.extensionSettings.regex.map(_stNativeToHelper);
      }
    }
    if (window.TavernHelper && typeof window.TavernHelper.getTavernRegexes === 'function') {
      return window.TavernHelper.getTavernRegexes(opt);
    }
    return [];
  }
  let _rxWriteChain = Promise.resolve();
  const _withRxWriteLock = fn => {
    const run = _rxWriteChain.then(fn, fn);
    _rxWriteChain = run.catch(() => {});
    return run;
  };
  async function replaceTavernRegexes(arr, opt, { flush = false } = {}) {
    const scopeLabel = opt?.type || 'global';
    if (!opt || opt.type === 'global') {
      const ctx = window.SillyTavern?.getContext?.();
      if (ctx?.extensionSettings && Array.isArray(arr)) {
        const nextNative = arr.map(_stHelperToNative);
        const cur = ctx.extensionSettings.regex;
        let flipped = 0;
        if (Array.isArray(cur)) {
          const prevDisabled = new Map(cur.map(x => [x?.id, !!x?.disabled]));
          for (const x of nextNative) {
            if (prevDisabled.has(x?.id) && prevDisabled.get(x?.id) !== !!x?.disabled) flipped++;
          }
          cur.splice(0, cur.length, ...nextNative);
        } else {
          ctx.extensionSettings.regex = nextNative;
        }
        try {
          if (flush && typeof ctx.saveSettingsDebounced?.flush === 'function') {
            ctx.saveSettingsDebounced();
            ctx.saveSettingsDebounced.flush();
          } else if (typeof ctx.saveSettingsDebounced === 'function') {
            ctx.saveSettingsDebounced();
          } else if (typeof ctx.saveSettings === 'function') {
            ctx.saveSettings();
          }
        } catch (se) {
          try { if (typeof rxLog === 'function') rxLog('ERR', `settings.json 保存触发失败 (global)`, String(se?.message || se)); } catch {}
          throw se;
        }
        try {
          if (typeof rxLog === 'function') {
            rxLog('INFO', `酒馆正则写入 (global): ${nextNative.length} 条`, { flipped, inPlace: Array.isArray(cur), flush });
          }
        } catch {}
        return;
      }
    }
    // 角色卡作用域优先直写 writeExtensionField，保留 _rawNative 与 substituteRegex（避开 TavernHelper from_tavern_regex 硬编码 substituteRegex: 0）
    if (opt?.type === 'character' && Array.isArray(arr)) {
      const ctx = window.SillyTavern?.getContext?.() || P?.SillyTavern?.getContext?.();
      const cid = ctx?.characterId;
      const ch = cid !== undefined && cid !== null ? ctx?.characters?.[Number(cid)] : null;
      if (ch?.data?.extensions && typeof ctx?.writeExtensionField === 'function') {
        const nextNative = arr.map(_stHelperToNative);
        await ctx.writeExtensionField(String(cid), 'regex_scripts', nextNative);
        if (flush && typeof ctx.saveCharacterDebounced?.flush === 'function') {
          try { ctx.saveCharacterDebounced.flush(); } catch {}
        }
        try {
          if (typeof rxLog === 'function') rxLog('INFO', `酒馆正则写入 (character): ${nextNative.length} 条`, { via: 'writeExtensionField', flush });
        } catch {}
        return { viaHelper: false };
      }
    }
    if (window.TavernHelper && typeof window.TavernHelper.replaceTavernRegexes === 'function') {
      await window.TavernHelper.replaceTavernRegexes(arr, opt);
      if (flush) {
        try {
          const ctx = window.SillyTavern?.getContext?.() || P?.SillyTavern?.getContext?.();
          if (opt?.type === 'preset' && typeof ctx?.saveSettingsDebounced?.flush === 'function') {
            ctx.saveSettingsDebounced();
            ctx.saveSettingsDebounced.flush();
          }
        } catch (pe) {
          try { if (typeof rxLog === 'function') rxLog('WARN', `作用域落盘校验失败 (${scopeLabel})`, String(pe?.message || pe)); } catch {}
        }
      }
      try {
        if (typeof rxLog === 'function') rxLog('INFO', `酒馆正则写入 (${scopeLabel}): ${arr?.length || 0} 条`, { via: 'TavernHelper', flush });
      } catch {}
      return { viaHelper: true };
    }
  }
  const P = window.parent, D = P.document, LS = P.localStorage;
  const ROOT = 'rxmgr-root', STY = 'rxmgr-style', WAND = 'rxmgr-wand', BTN = '正则管理', BALL = 'rxmgr-ball', QUICK = 'rxmgr-quick', BPREV = 'rxmgr-ball-preview';
  const K = {
    seq: 'rxmgr_seq_v1',
    st: 'rxmgr_state_v1',
    re: 'rxmgr_reopen_v1',
    ball: 'rxmgr_ball_v1',
    bimg: 'rxmgr_ball_img_v1',
    bpos: 'rxmgr_ball_pos_v1',
    font: 'rxmgr_font_size_v1',
    rv: 'rxmgr_reopen_view_v1',
    qpos: 'rxmgr_quick_pos_v1',
    folders: 'rxmgr_folders_v1',
  };
  try { if (typeof P.__rxmgr_cleanup === 'function') P.__rxmgr_cleanup(); } catch {}
  [ROOT, STY, WAND, BALL, QUICK, 'rxmgr-liquid-defs'].forEach(i => D.getElementById(i)?.remove());

  const jget = (k, d) => { try { const v = JSON.parse(LS.getItem(k)); return v ?? d; } catch { return d; } };
  const jset = (k, v) => { try { LS.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
  const uid = () => P.crypto?.randomUUID?.() || 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => { const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16); });
  const collator = new Intl.Collator('zh-Hans-CN', { numeric: true, sensitivity: 'base' });
  const okColor = c => !!c && !!P.CSS?.supports?.('color', c);

  // ---------- 状态与配置 ----------
  const S = Object.assign({
    scope: 'global',
    theme: 'follow',
    material: 'frosted',
    glassOpacity: 82,
    glassBlur: 14,
    ctl: 'native',
    open: {},
    tools: false,
    instantBeauty: true,
    confirmSave: true,
    sbStyle: 'pill',
    sbFloat: true,
    sbOverflowScroll: true,
    posterTheme: false,
    folderRowTheme: 'tint',
    folderArcVisible: true,
    folderRowOpacity: 76,
    glassEdge: true,
    glassEdgeStyle: 'corner',
    glassEdgeReflect: 'adjacent',
    diffuseReflect: 'default',
    diffusePanelLayer: 'under',
    diffusePanelTL: false,
    diffusePanelBR: false,
    diffuseBtnOpacity: 100,
    searchInName: true,
    searchInContent: false,
    sticky: true,
    stickyColor: true,
    stickyArc: 'follow',
    swColor: true,
    accordion: false,
    drag: true,
    btnDrag: true,
    expand: false,
    pin: {},
    presets: [],
    activePreset: '',
    vmSync: false,
    deferSwitchReload: true,
    qsearch: true,
    qDel: true,
    qarrows: false,
    qedit: false,
    qpinAll: false,
    qbarFill: true,
    quickArc: 'follow',
    quickSw: 'follow',
  }, jget(K.st, {}));
  if (!['follow', 'device', 'light', 'dark'].includes(S.theme)) S.theme = 'follow';
  if (!['inherit', 'classic', 'frosted', 'liquid'].includes(S.material)) S.material = 'frosted';
  if (!['native', 'capsule', 'inherit_capsule', 'inherit_capsule_accent'].includes(S.ctl)) S.ctl = 'native';
  if (!['dock', 'pill', 'wide'].includes(S.sbStyle)) S.sbStyle = 'pill';
  S.sbFloat = S.sbStyle !== 'dock';
  S.glassOpacity = Math.max(10, Math.min(96, Number.isFinite(Number(S.glassOpacity)) ? Number(S.glassOpacity) : 82));
  S.glassBlur = Math.max(0, Math.min(24, Number.isFinite(Number(S.glassBlur)) ? Number(S.glassBlur) : 14));
  S.folderRowOpacity = Math.max(0, Math.min(100, Number.isFinite(Number(S.folderRowOpacity)) ? Number(S.folderRowOpacity) : 76));
  const normBorders = (b) => (b && typeof b === 'object') ? { panel: b.panel !== false, folder: b.folder !== false, row: b.row !== false, btn: b.btn !== false } : { panel: true, folder: true, row: true, btn: true };
  S.borders = normBorders(S.borders);
  const anyBorder = b => !!(b && (b.panel || b.folder || b.row || b.btn));
  const HLD = { night: { color: '#ffe066', opacity: 62 }, day: { color: '#e6a800', opacity: 48 } };
  const hlNorm = x => { const o = Object.assign({ on: true, mode: 'default' }, x || {}); o.day = Object.assign({ ...HLD.day }, o.day); o.night = Object.assign({ ...HLD.night }, o.night); if (!['default', 'plugin', 'theme', 'custom'].includes(o.mode)) o.mode = 'default'; return o; };
  S.hl = hlNorm(S.hl);
  const VMD = () => ({ filter: 'all', order: 'native', dir: 'asc' });
  S.vm = { main: Object.assign(VMD(), S.vm?.main), quick: Object.assign(VMD(), S.vm?.quick) };
  if (!Array.isArray(S.qbar)) S.qbar = ['beauty', 'save', 'undo'];
  if (!Array.isArray(S.sbBar)) S.sbBar = ['new', 'import', 'selExpand', 'range'];
  else S.sbBar = S.sbBar.map(k => (k === 'create' ? 'new' : k)); // 旧默认值键名写错，导致底栏没有「新建正则」
  if (!Array.isArray(S.toolExternal)) S.toolExternal = ['beauty', 'filter', 'direction', 'viewSettings'];
  if (!S.qview || typeof S.qview !== 'object') S.qview = { filter: true, statusFilter: true, dir: true, gear: true };
  if (!Array.isArray(S.presets)) S.presets = [];
  if (typeof S.activePreset !== 'string') S.activePreset = '';
  const save = () => jset(K.st, S);

  // ---------- 主题检测 ----------
  const deviceScheme = (() => { try { const mm = P.matchMedia || window.matchMedia; return typeof mm === 'function' ? mm.call(P, '(prefers-color-scheme: dark)') : null; } catch { return null; } })();
  const lum = c => { const m = String(c).match(/[\d.]+/g); if (!m) return 1; return (0.299 * m[0] + 0.587 * m[1] + 0.114 * m[2]) / 255; };
  const deviceDark = () => deviceScheme ? !!deviceScheme.matches : (() => { try { return lum(P.getComputedStyle(D.body).color) > 0.5; } catch { return true; } })();
  let curDark = true, moveLock = false;
  let appearancePreviewRefresh = null, highlightPreviewRefresh = null, quickConfigPreviewRefresh = null;

  // ---------- DOM 与通用工具 ----------
  const el = {};
  const mainRowById = new Map(), quickRowById = new Map();
  const h = (tag, a = {}, kids = []) => {
    const e = D.createElement(tag);
    for (const [k, v] of Object.entries(a)) {
      if (v == null || v === false) continue;
      if (k === 'class') e.className = v;
      else if (k === 'style') e.style.cssText = v;
      else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else if (['value', 'checked', 'disabled', 'indeterminate'].includes(k)) e[k] = v;
      else e.setAttribute(k, v === true ? '' : v);
    }
    for (const c of [].concat(kids)) if (c != null && c !== false) e.append(c.nodeType ? c : D.createTextNode(String(c)));
    return e;
  };
  const quickOn = () => !!el.quick?.classList.contains('on');
  const host = () => quickOn() ? el.quick : el.root;
  const btn = (t, fn, c = '') => h('button', { class: 'rxmgr-b ' + c, onclick: fn }, t);
  const iconBtn = (t, ic, fn, c = '') => h('button', { class: 'rxmgr-b ' + c, onclick: fn }, [h('i', { class: 'fa-solid ' + ic }), h('span', {}, t)]);
  const lbl = t => h('div', { class: 'rxmgr-lb' }, t);
  const toast = (m, err, ms = 2600, top = false) => {
    if (!m || !el.root) return;
    const t = h('div', { class: 'rxmgr-toast' + (err ? ' err' : '') + (top ? ' top' : '') }, m);
    host().append(t);
    setTimeout(() => t.remove(), ms);
  };
  const trashI = () => h('i', { class: 'fa-solid fa-trash' });
  const penI = () => h('i', { class: 'fa-solid fa-pen' });
  const svgI = d => {
    const NS = 'http://www.w3.org/2000/svg', s = D.createElementNS(NS, 'svg'), p = D.createElementNS(NS, 'path');
    for (const [k, v] of Object.entries({ viewBox: '0 0 24 24', width: 17, height: 17, fill: 'none', stroke: 'currentColor', 'stroke-width': 2.2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' })) s.setAttribute(k, v);
    p.setAttribute('d', d); s.append(p); return s;
  };
  const folderChevron = open => {
    const node = svgI(open ? 'M6 9l6 6 6-6' : 'M9 6l6 6-6 6');
    node.setAttribute('width', '20'); node.setAttribute('height', '20');
    node.classList.add('rxmgr-chev-svg');
    return node;
  };
  const clampFontSize = v => Math.max(9, Math.min(22, Math.round(Number(v) || 11)));
  let fontSize = clampFontSize(jget(K.font, 11));

  // ---------- 正则分类与格式兼容 ----------
  const defaultSource = () => ({ user_input: false, ai_output: true, slash_command: false, world_info: false, reasoning: false });
  const defaultDest = () => ({ display: true, prompt: false });
  // 纯清空/隐藏（replace_string 为空或仅空白）归为「隐藏」，只有非空替换（如 A→B / HTML状态栏）才归为「美化」
  const hasReplaceContent = r => String(r?.replace_string ?? r?.replaceString ?? '').trim().length > 0;
  const regexKind = r => {
    const d = !!r?.destination?.display, p = !!r?.destination?.prompt;
    if (d && !p) return hasReplaceContent(r) ? 'beauty' : 'hide';
    if (!d && p) return 'prompt';
    if (d && p) return hasReplaceContent(r) ? 'both' : 'hide_both';
    return 'perm';
  };
  const isBeauty = r => regexKind(r) === 'beauty';
  const isDisplayOnly = r => { const k = regexKind(r); return k === 'beauty' || k === 'hide'; };
  const KIND_META = {
    beauty: { text: '美化', cls: 'beauty', tip: '仅影响显示 + 有替换内容（A→B / 状态栏，可实时开关）' },
    hide: { text: '隐藏', cls: 'hide', tip: '仅影响显示 + 替换为空（纯隐藏标签，可实时开关）' },
    hide_both: { text: '隐藏(双)', cls: 'hide', tip: '替换内容为空，仅清除显示与提示词中的匹配文本（需总保存）' },
    prompt: { text: '提示词', cls: 'prompt', tip: '仅影响后端提示词（需总保存）' },
    both: { text: '双影响', cls: 'both', tip: '同时影响显示与提示词 + 有替换内容（需总保存）' },
    perm: { text: '永久', cls: 'perm', tip: '未勾选表层替换，会永久改写消息（需总保存）' },
  };
  const regexName = r => String(r?.script_name ?? r?.scriptName ?? '(未命名)');
  const trimToStr = t => Array.isArray(t) ? t.join('\n') : String(t ?? '');
  const cloneRegex = r => ({
    ...r,
    _rawNative: r?._rawNative ? { ...r._rawNative } : undefined,
    source: { ...defaultSource(), ...(r?.source && typeof r.source === 'object' ? r.source : {}) },
    destination: { ...defaultDest(), ...(r?.destination && typeof r.destination === 'object' ? r.destination : {}) },
    trim_strings: Array.isArray(r?.trim_strings) ? r.trim_strings.join('\n') : String(r?.trim_strings ?? ''),
  });
  const PLACEMENT_MAP = { 1: 'user_input', 2: 'ai_output', 3: 'slash_command', 5: 'world_info', 6: 'reasoning' };
  const REVERSE_PLACEMENT = { user_input: 1, ai_output: 2, slash_command: 3, world_info: 5, reasoning: 6 };

  // 将 SillyTavern 原生正则 JSON 或 TavernHelper TavernRegex 统一规整为 TavernRegex
  function normalizeImportedRegex(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const isTavernNative = ('scriptName' in raw) || ('findRegex' in raw) || ('markdownOnly' in raw) || ('promptOnly' in raw);
    const out = { ...raw };
    out.id = String(raw.id || uid());
    out.script_name = String(raw.script_name ?? raw.scriptName ?? '未命名正则');
    out.find_regex = String(raw.find_regex ?? raw.findRegex ?? '');
    out.replace_string = String(raw.replace_string ?? raw.replaceString ?? '');
    out.trim_strings = trimToStr(raw.trim_strings ?? raw.trimStrings ?? '');
    out.run_on_edit = !!(raw.run_on_edit ?? raw.runOnEdit ?? false);
    if ('enabled' in raw) out.enabled = !!raw.enabled;
    else if ('disabled' in raw) out.enabled = !raw.disabled;
    else out.enabled = false;
    if (raw.source && typeof raw.source === 'object') {
      out.source = { ...defaultSource(), ...raw.source };
    } else if (Array.isArray(raw.placement)) {
      const src = { user_input: false, ai_output: false, slash_command: false, world_info: false, reasoning: false };
      for (const p of raw.placement) { const k = PLACEMENT_MAP[Number(p)]; if (k) src[k] = true; }
      out.source = src;
    } else out.source = defaultSource();
    if (raw.destination && typeof raw.destination === 'object') {
      out.destination = { display: !!raw.destination.display, prompt: !!raw.destination.prompt };
    } else if (isTavernNative) {
      out.destination = { display: !!raw.markdownOnly, prompt: !!raw.promptOnly };
    } else out.destination = defaultDest();
    const minD = raw.min_depth ?? raw.minDepth;
    const maxD = raw.max_depth ?? raw.maxDepth;
    out.min_depth = (minD === '' || minD == null || !Number.isFinite(Number(minD))) ? null : Number(minD);
    out.max_depth = (maxD === '' || maxD == null || !Number.isFinite(Number(maxD))) ? null : Number(maxD);
    // 清理原生重复别名键，保持 TavernRegex 对象干净
    for (const k of ['scriptName', 'findRegex', 'replaceString', 'trimStrings', 'runOnEdit', 'disabled', 'markdownOnly', 'promptOnly', 'placement', 'minDepth', 'maxDepth']) delete out[k];
    return out;
  }

  // 导出为 SillyTavern 原生正则 JSON 格式，方便直接拖回酒馆扩展面板导入
  function toNativeExport(r) {
    const placement = [];
    for (const [k, num] of Object.entries(REVERSE_PLACEMENT)) if (r.source?.[k]) placement.push(num);
    return {
      id: r.id,
      scriptName: regexName(r),
      findRegex: String(r.find_regex ?? ''),
      replaceString: String(r.replace_string ?? ''),
      trimStrings: trimToStr(r.trim_strings).split('\n').filter(Boolean),
      placement,
      disabled: !r.enabled,
      markdownOnly: !!r.destination?.display,
      promptOnly: !!r.destination?.prompt,
      runOnEdit: !!r.run_on_edit,
      substituteRegex: Number(r.substituteRegex ?? 0),
      minDepth: r.min_depth ?? null,
      maxDepth: r.max_depth ?? null,
    };
  }

  // ---------- 核心数据状态与暂存区（安全核心） ----------
  let trees = [], sel = new Set(), seq = jget(K.seq, {}), undo = [], q = '', qq2 = '';
  let seqMax = Object.values(seq).reduce((m, v) => { const n = Number(v); return Number.isFinite(n) && n > m ? n : m; }, 0);
  let treeIndex = new Map(), regexCount = 0, folderCount = 0, matchIds = [];
  let baseScope = 'global', baseOwner = '', loadFail = false;
  let baseMap = new Map(), baseOrder = [], baseFoldersSig = '', baseGroupOf = new Map();
  let loadedOnce = false, baseRawSig = '', baseBbSig = '', mainDomValid = false, quickDomValid = false;
  let lastAppliedThemeSig = '';
  const _lastMatchedBbKey = new Map();
  let _lastWrittenBbRef = null;
  function _scanBbDiagnostic() {
    const lsKeys = [];
    try {
      for (let i = 0; i < LS.length; i++) {
        const k = LS.key(i) || '';
        if (/baibai|bai.?bai|regex.?list|regex.?group/i.test(k)) lsKeys.push(k);
      }
    } catch {}
    return { lsKeys: lsKeys.slice(0, 8) };
  }
  const pendingDeleteFolderIds = new Map(); // folderStoreKey -> Set(folderId) 仅用于生成中/失败未确认写回柏宝箱时的防复活保护
  const pendingSwitchQueue = new Map(); // `${sc}|${ow}|${id}` -> { id, checked, scope, owner, name }
  let pendingBbWrite = null; // { sc, ow }
  let nativeRegexDirty = false;
  let _chatReloadTimer = 0;
  let _chatReloadPending = false;
  let _chatReloadRunning = false;
  let _chatReloadQueued = false;
  function scheduleChatReload(reason = '', immediate = false) {
    if (isGen()) {
      _chatReloadPending = true;
      watchForIdle();
      rxLog('WARN', `【聊天生成中】已延后刷新聊天 (${reason})`);
      return false;
    }
    if (_chatReloadRunning) {
      _chatReloadQueued = true;
      rxLog('INFO', `已有刷新任务进行中，已合并排队 (${reason})`);
      return true;
    }
    const run = async () => {
      _chatReloadTimer = 0;
      if (isGen()) { _chatReloadPending = true; watchForIdle(); return; }
      if (_chatReloadRunning) { _chatReloadQueued = true; return; }
      _chatReloadPending = false;
      _chatReloadRunning = true;
      _chatReloadQueued = false;
      try {
        const ctx = _getStCtx();
        const hasReload = typeof ctx?.reloadCurrentChat === 'function';
        const hasEmit = typeof ctx?.eventSource?.emit === 'function';
        const ev = ctx?.eventTypes?.SETTINGS_UPDATED || ctx?.event_types?.SETTINGS_UPDATED;
        const activeChatId = ctx?.getCurrentChatId?.() ?? ctx?.chatId ?? '';
        const prevChatLen = Array.isArray(ctx?.chat) ? ctx.chat.length : 0;
        if (hasEmit && ev) {
          try { await ctx.eventSource.emit(ev); } catch {}
        }
        // 等 SETTINGS_UPDATED 监听器落地，避免和酒馆/酒馆助手自身的 reloadCurrentChat 并发冲突导致清空聊天
        if (hasReload && activeChatId) {
          await new Promise(r => setTimeout(r, 120));
          if (isGen()) { _chatReloadPending = true; watchForIdle(); return; }
          await ctx.reloadCurrentChat();
          const afterChatLen = Array.isArray(ctx?.chat) ? ctx.chat.length : 0;
          if (prevChatLen > 0 && afterChatLen === 0) {
            rxLog('WARN', `检测到刷新后聊天消息暂时为空 (${reason})，正在重试一次`, { prevChatLen, afterChatLen });
            await new Promise(r => setTimeout(r, 420));
            if (!isGen() && typeof ctx?.reloadCurrentChat === 'function') {
              await ctx.reloadCurrentChat();
            }
            const retryLen = Array.isArray(ctx?.chat) ? ctx.chat.length : 0;
            if (retryLen === 0) {
              rxLog('WARN', `重试后聊天消息仍为空 (${reason})，已提示切勿发消息以免覆盖存档`);
              toast('⚠ 刷新聊天异常显示为空，请先切换聊天或刷新页面，切勿直接发消息', true, 6500);
            }
          } else {
            rxLog('INFO', `已触发酒馆刷新聊天 (${reason})`, { hasReload: true, len: afterChatLen });
          }
        } else if (!hasReload) {
          rxLog('WARN', `未找到 ctx.reloadCurrentChat (${reason})`, { hasReload: false });
        } else {
          rxLog('INFO', `当前无打开的聊天，已跳过 reloadCurrentChat (${reason})`);
        }
      } catch (e) {
        rxLog('WARN', `刷新聊天失败 (${reason})`, String(e?.message || e));
      } finally {
        _chatReloadRunning = false;
        if (_chatReloadQueued && !isGen()) {
          _chatReloadQueued = false;
          _chatReloadTimer = setTimeout(run, 300);
        }
      }
    };
    if (_chatReloadTimer) { clearTimeout(_chatReloadTimer); _chatReloadTimer = 0; }
    if (immediate) { run(); return true; }
    _chatReloadTimer = setTimeout(run, 240);
    return true;
  }
  function _triggerBaiBaiVueResync(reason = '') {
    const info = { reclaimed: false, pulsed: [] };
    try {
      const doc = P?.document || D || document;
      const rc = doc.getElementById('regex_container');
      const ids = ['saved_regex_scripts', 'saved_preset_scripts', 'saved_scoped_scripts'];
      // 对齐柏宝箱 regexVue.js 的 areRegexVueManagerTargetsOwned() + installRegexVueManager()：
      // 临时摘除一个容器的 bai-bai-regex-vue-list 类名，并向 #regex_container 发送 childList comment 脉冲；
      // 柏宝箱 MutationObserver 会立即走 reclaimRegexVueManagerTargets() → refreshRegexVueManagerIfDataChanged() → syncRegexVueManagerState()，
      // 零 SETTINGS_UPDATED、零 loadRegexScripts、零聊天重载。
      let toggledEl = null;
      for (const cid of ids) {
        const box = doc.getElementById(cid);
        if (!box) continue;
        const owned = box.querySelector(':scope > .bai-bai-regex-vue-list');
        if (owned && !toggledEl) {
          owned.classList.remove('bai-bai-regex-vue-list');
          toggledEl = owned;
          info.reclaimed = true;
          info.pulsed.push(cid);
          break;
        }
      }
      if (rc) {
        const marker = doc.createComment(`rxmgr-bb-sync:${reason || 'update'}`);
        rc.appendChild(marker);
        marker.remove();
        if (!info.pulsed.includes('regex_container')) info.pulsed.push('regex_container');
      }
      // 兜底：若节点仍在文档中且柏宝箱未在 600ms 内重挂（例如功能已关闭），恢复原类名保持无损
      if (toggledEl) {
        setTimeout(() => {
          try {
            if (toggledEl.isConnected && !toggledEl.classList.contains('bai-bai-regex-vue-list')) {
              toggledEl.classList.add('bai-bai-regex-vue-list');
            }
          } catch {}
        }, 600);
      }
    } catch {}
    return info;
  }
  function notifyNativeRegexPanel(reason = '') {
    if (!nativeRegexDirty) return false;
    if (isGen()) return false;
    try {
      const res = _triggerBaiBaiVueResync(reason);
      nativeRegexDirty = false;
      rxLog('INFO', `已安全触发柏宝箱 Vue 分组重绘 (${reason || 'bb_sync'})`, res);
      return true;
    } catch (e) {
      rxLog('WARN', '通知柏宝箱分组视觉同步失败', String(e?.message || e));
    }
    return false;
  }
  let genFlag = 0, idlePollTimer = 0, genFlushTimer = 0;
  const _genHooks = [];

  const _rxLogs = [];
  const _RX_LOG_MAX = 150;
  function rxLog(level, msg, detail) {
    try {
      const d = new Date();
      const pad = n => String(n).padStart(2, '0');
      const ts = `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
      let extra = '';
      if (detail !== undefined) {
        try { extra = ' ' + (typeof detail === 'string' ? detail : JSON.stringify(detail)); } catch { extra = ' ' + String(detail); }
      }
      _rxLogs.push({ ts, level: level || 'INFO', text: `[${ts}] [${level || 'INFO'}] ${msg}${extra}` });
      if (_rxLogs.length > _RX_LOG_MAX) _rxLogs.shift();
      if (level === 'ERR' || level === 'WARN') console.warn(`[正则管理器] ${msg}`, detail ?? '');
      else console.log(`[正则管理器] ${msg}`, detail ?? '');
    } catch {}
  }
  function _getStCtx() {
    return P.SillyTavern?.getContext?.() || window.SillyTavern?.getContext?.() || globalThis.SillyTavern?.getContext?.() || null;
  }
  function isGen() {
    try {
      const ctx = _getStCtx();
      // 优先相信酒馆事件状态与真实生成标记，避免主题把 #mes_stop 常显时误判为生成中。
      if (ctx?.streamingProcessor) return true;
      const sendBtn = D.getElementById('send_but') || document.getElementById('send_but');
      const stopBtn = D.getElementById('mes_stop') || document.getElementById('mes_stop');
      const isVis = el => {
        if (!el || el.classList?.contains('displayNone') || el.hidden) return false;
        const cs = P.getComputedStyle(el);
        return cs.display !== 'none' && cs.visibility !== 'hidden' && parseFloat(cs.opacity || '1') > 0.05 && el.getClientRects().length > 0;
      };
      if (sendBtn && isVis(sendBtn)) {
        // 发送按钮仍正常可见时（如 974631 主题把停止图标也常驻显示），仅当确有未结束的 GENERATION_STARTED 才视为生成中。
        return !!genFlag && Date.now() - genFlag < 180000;
      }
      if (stopBtn && isVis(stopBtn)) return true;
      if (stopBtn) { genFlag = 0; return false; }
    } catch {}
    return !!genFlag && Date.now() - genFlag < 180000;
  }
  function stopIdleWatch() {
    if (idlePollTimer) { clearInterval(idlePollTimer); idlePollTimer = 0; }
    if (genFlushTimer) { clearTimeout(genFlushTimer); genFlushTimer = 0; }
    if (_chatReloadTimer) { clearTimeout(_chatReloadTimer); _chatReloadTimer = 0; }
  }
  function watchForIdle() {
    if (idlePollTimer) return;
    idlePollTimer = setInterval(() => {
      if (!pendingSwitchQueue.size && !pendingBbWrite && !_chatReloadPending) { stopIdleWatch(); return; }
      if (!isGen()) { stopIdleWatch(); flushDeferredWrites(); }
    }, 700);
  }
  async function flushDeferredWrites() {
    if (isGen()) { watchForIdle(); return; }
    let appliedSw = 0, skippedSw = 0, bbSynced = false;
    if (pendingSwitchQueue.size) {
      const grouped = new Map();
      for (const [k, item] of pendingSwitchQueue.entries()) {
        const gk = `${item.scope}|${item.owner}`;
        if (!grouped.has(gk)) grouped.set(gk, { scope: item.scope, owner: item.owner, items: [] });
        grouped.get(gk).items.push({ k, ...item });
      }
      for (const g of grouped.values()) {
        if (ownerKey(g.scope) !== g.owner) {
          for (const it of g.items) pendingSwitchQueue.delete(it.k);
          skippedSw += g.items.length;
          continue;
        }
        try {
          const fresh = getTavernRegexes(scopeOpt(g.scope));
          const patchMap = new Map(g.items.map(it => [it.id, it.checked]));
          const nextFresh = fresh.map(x => patchMap.has(x.id) ? { ...x, enabled: patchMap.get(x.id) } : x);
          await _withRxWriteLock(() => replaceTavernRegexes(nextFresh, scopeOpt(g.scope), { flush: false }));
          for (const it of g.items) {
            pendingSwitchQueue.delete(it.k);
            if (g.scope === baseScope && g.owner === baseOwner) {
              const b = baseMap.get(it.id);
              if (b) b.enabled = it.checked;
              const loc = treeIndex.get(it.id);
              if (loc && !loc.isFolder) loc.node.enabled = it.checked;
            }
            appliedSw++;
          }
          if (g.scope === baseScope && g.owner === baseOwner) {
            baseRawSig = rawRegexFingerprint(nextFresh);
          }
        } catch (e) {
          console.warn('[正则管理器] 生成结束后批量应用开关失败：', e);
        }
      }
    }
    if (pendingBbWrite) {
      const { sc, ow } = pendingBbWrite;
      const res = writeBaiBaiGroups(trees, sc, ow, { forceImmediate: true });
      if (res.ok || res.reason === 'unchanged' || res.reason === 'no_baibai' || res.reason === 'sync_disabled') {
        pendingBbWrite = null;
        bbSynced = !!res.ok && res.reason === 'written';
      }
    }
    if (_chatReloadPending && !isGen()) scheduleChatReload('gen_end', true);
    if (!pendingSwitchQueue.size && !pendingBbWrite && !_chatReloadPending) stopIdleWatch();
    syncDirtyUI();
    if (appliedSw > 0) scheduleChatReload('gen_end_switch', true);
    if (appliedSw > 0 || bbSynced) {
      const parts = [];
      if (appliedSw > 0) parts.push(`已应用 ${appliedSw} 项正则开关`);
      if (bbSynced) { parts.push('已同步柏宝箱分组'); notifyNativeRegexPanel('gen_end'); }
      rxLog('INFO', `生成结束自动提交：${parts.join('，')}`);
      toast(`✓ 生成已结束，${parts.join('，')}`);
    } else if (skippedSw > 0) {
      rxLog('WARN', `预设/角色已切换，放弃 ${skippedSw} 项过期暂存开关`);
      toast(`预设/角色已切换，已放弃 ${skippedSw} 项过期暂存开关`, true, 3600);
    }
  }
  const _fpHash = s => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); } return (h >>> 0).toString(36); };
  const rawRegexFingerprint = arr => {
    if (!Array.isArray(arr)) return '';
    return arr.length + '|' + arr.map(r => {
      if (!r || typeof r !== 'object') return '';
      const en = r.disabled !== undefined ? (r.disabled ? 0 : 1) : (r.enabled ? 1 : 0);
      const name = r.script_name ?? r.scriptName ?? '';
      const find = r.find_regex ?? r.findRegex ?? '';
      const rep = r.replace_string ?? r.replaceString ?? '';
      const trim = Array.isArray(r.trim_strings) ? r.trim_strings.join('\n') : Array.isArray(r.trimStrings) ? r.trimStrings.join('\n') : '';
      const src = r.source ? `${+!!r.source.user_input}${+!!r.source.ai_output}${+!!r.source.slash_command}${+!!r.source.world_info}${+!!r.source.reasoning}` : (Array.isArray(r.placement) ? r.placement.slice().sort().join('.') : '');
      const dst = r.destination ? `${+!!r.destination.display}${+!!r.destination.prompt}` : `${+!!r.markdownOnly}${+!!r.promptOnly}`;
      const roe = +(r.run_on_edit ?? r.runOnEdit ?? 0);
      const dep = `${r.min_depth ?? r.minDepth ?? ''}/${r.max_depth ?? r.maxDepth ?? ''}/${r._substituteRegex ?? r.substituteRegex ?? 0}`;
      return `${r.id || ''}:${en}:${_fpHash(`${name}\x1f${find}\x1f${rep}\x1f${trim}\x1f${src}\x1f${dst}\x1f${roe}\x1f${dep}`)}`;
    }).join(',');
  };
  const fastRawRegexFingerprint = (sc = S.scope) => {
    try {
      if (!sc || sc === 'global') {
        const nativeArr = _getStCtx()?.extensionSettings?.regex;
        if (Array.isArray(nativeArr)) return rawRegexFingerprint(nativeArr);
      }
      return rawRegexFingerprint(getTavernRegexes(scopeOpt(sc)));
    } catch { return ''; }
  };
  let _lastBbRaw = undefined, _lastBbKey = '', _lastBbSig = '';
  const baiBaiBucketSig = (sc = S.scope, ow = ownerKey(sc)) => {
    try {
      if (S.syncBaiBai === false || !hasBaiBai()) return '';
      const raw = P.SillyTavern?.getContext?.()?.extensionSettings?.baiBaiToolkit?.regexListGroups;
      if (!raw) return '';
      const key = `${sc}:${ow}`;
      if (raw === _lastBbRaw && key === _lastBbKey) return _lastBbSig;
      const data = typeof raw === 'string' ? JSON.parse(raw) : raw;
      const bucket = findBaiBaiScopeBucket(data?.scopes, sc, ow);
      let sig = '';
      if (bucket && typeof bucket === 'object') {
        const gs = Array.isArray(bucket.groups) ? bucket.groups.map(g => [g.id, g.name, g.order, g.collapsed]) : [];
        sig = JSON.stringify([gs, bucket.scripts || {}]);
      }
      if (typeof raw === 'string') { _lastBbRaw = raw; _lastBbKey = key; _lastBbSig = sig; }
      return sig;
    } catch { return ''; }
  };
  let rangePick = 0, rangeHead = '', dragging = false;
  let filePickerActive = false, activeFilePickerInput = null, activeFilePickerCleanup = null;
  let menuId = '', sbMore = false;
  let dirtyInfo = { count: 0, added: [], modified: [], deleted: [], reordered: false, dirtyIds: new Set() };

  const scopeOpt = (sc = S.scope) => sc === 'preset' ? { type: 'preset', name: 'in_use' } : sc === 'character' ? { type: 'character', name: 'current' } : { type: 'global' };
  const ownerKey = (sc = S.scope) => {
    try {
      if (sc === 'preset') return String(getLoadedPresetName());
      if (sc === 'character') return String(SillyTavern.characterId) + '|' + String(getCurrentCharacterName());
    } catch {}
    return '';
  };
  const folderStoreKey = (sc = baseScope, ow = baseOwner) => `${sc}:${ow}`;
  const getFolderStore = () => jget(K.folders, {});
  const saveFolderLayout = (t = trees, sc = baseScope, ow = baseOwner, opts = {}) => {
    const fk = folderStoreKey(sc, ow);
    const store = getFolderStore();
    const prevLocal = Array.isArray(store[fk]) ? store[fk] : [];
    const folders = t.filter(n => n.type === 'folder').map(f => ({
      id: f.id,
      name: f.name,
      icon: f.icon || undefined,
      color: f.color || undefined,
      enabled: f.enabled !== false,
      regexIds: f.scripts.map(x => x.id),
    }));
    const nextIds = new Set(folders.map(f => f.id));
    const deletedIds = prevLocal.map(f => f?.id).filter(id => id && id !== DEFAULT_GROUP_ID && !nextIds.has(id));
    store[fk] = folders;
    jset(K.folders, store);
    if (deletedIds.length) {
      if (!pendingDeleteFolderIds.has(fk)) pendingDeleteFolderIds.set(fk, new Set());
      const ds = pendingDeleteFolderIds.get(fk);
      deletedIds.forEach(id => ds.add(id));
    }
    if (!opts.forceImmediate && isGen()) {
      pendingBbWrite = { sc, ow };
      rxLog('WARN', `生成中暂存柏宝箱写入 (${fk})`, { groups: folders.length, deletedIds });
      watchForIdle();
      return { ok: true, deferred: true, reason: 'generating', deletedIds };
    }
    const res = writeBaiBaiGroups(t, sc, ow, opts);
    if (res.ok || res.reason === 'unchanged') {
      const ds = pendingDeleteFolderIds.get(fk);
      if (ds && res.removedConfirmed !== false) {
        for (const id of Array.from(ds)) {
          if (!nextIds.has(id)) ds.delete(id);
        }
        if (!ds.size) pendingDeleteFolderIds.delete(fk);
      }
    }
    return { ...res, deletedIds };
  };
  const folderSig = t => JSON.stringify(t.filter(n => n.type === 'folder').map(f => [f.id, f.name, f.icon || '', f.color || '', f.enabled !== false, f.scripts.map(x => x.id)]));

  // 逐字段比较（字符串引用相同时是 O(1)），比 JSON.stringify 整条正则快一个数量级；几百条带大段 HTML 的美化正则也不卡。
  const rxEq = (a, b) => {
    if (a === b) return true;
    if (!a || !b) return false;
    const as = a.source || {}, bs = b.source || {}, ad = a.destination || {}, bd = b.destination || {};
    return a.id === b.id && !!a.enabled === !!b.enabled && !!a.run_on_edit === !!b.run_on_edit
      && regexName(a) === regexName(b)
      && String(a.find_regex ?? '') === String(b.find_regex ?? '')
      && String(a.replace_string ?? '') === String(b.replace_string ?? '')
      && trimToStr(a.trim_strings) === trimToStr(b.trim_strings)
      && !!as.user_input === !!bs.user_input && !!as.ai_output === !!bs.ai_output && !!as.slash_command === !!bs.slash_command
      && !!as.world_info === !!bs.world_info && !!as.reasoning === !!bs.reasoning
      && !!ad.display === !!bd.display && !!ad.prompt === !!bd.prompt
      && (a.min_depth ?? null) === (b.min_depth ?? null) && (a.max_depth ?? null) === (b.max_depth ?? null)
      && Number(a._substituteRegex ?? a._rawNative?.substituteRegex ?? 0) === Number(b._substituteRegex ?? b._rawNative?.substituteRegex ?? 0);
  };
  // 酒馆里的正则在本次读取后是否被外部改过（顺序、数量、任一字段）
  const sameAsBase = list => list.length === baseOrder.length && list.every((r, i) => r.id === baseOrder[i] && rxEq(r, baseMap.get(r.id)));
  const assignSeq = n => { if (n?.id && !(n.id in seq)) { seq[n.id] = ++seqMax; return true; } return false; };
  const sh = t => t.map(n => n.type === 'folder' ? { ...n, scripts: n.scripts.map(s => cloneRegex(s)) } : cloneRegex(n));
  const flat = t => {
    const r = [];
    t.forEach(n => n.type === 'folder' ? n.scripts.forEach(s => r.push({ s, f: n, list: n.scripts })) : r.push({ s: n, f: null, list: t }));
    return r;
  };
  const all = () => flat(trees);
  const flatNodes = (t = trees) => {
    const r = [];
    t.forEach(n => n.type === 'folder' ? r.push(...n.scripts) : r.push(n));
    return r;
  };

  function rebuildIndex() {
    const next = new Map(); let rc = 0, fc = 0, seqChanged = false;
    for (let i = 0; i < trees.length; i++) {
      const n = trees[i];
      if (assignSeq(n)) seqChanged = true;
      if (n.type === 'folder') {
        fc++;
        next.set(n.id, { node: n, folder: null, list: trees, idx: i, rootIndex: i, isFolder: true });
        for (let j = 0; j < n.scripts.length; j++) {
          const s = n.scripts[j];
          rc++;
          if (assignSeq(s)) seqChanged = true;
          next.set(s.id, { node: s, folder: n, list: n.scripts, idx: j, rootIndex: i, isFolder: false });
        }
      } else {
        rc++;
        next.set(n.id, { node: n, folder: null, list: trees, idx: i, rootIndex: i, isFolder: false });
      }
    }
    treeIndex = next; regexCount = rc; folderCount = fc;
    if (seqChanged) jset(K.seq, seq);
  }
  const locate = (t, id) => {
    if (t === trees) {
      const v = treeIndex.get(id);
      if (v) return { node: v.node, list: v.list, idx: v.idx, parent: v.folder };
    }
    for (let i = 0; i < t.length; i++) {
      if (t[i].id === id) return { node: t[i], list: t, idx: i, parent: null };
      if (t[i].type === 'folder') {
        const j = t[i].scripts.findIndex(s => s.id === id);
        if (j >= 0) return { node: t[i].scripts[j], list: t[i].scripts, idx: j, parent: t[i] };
      }
    }
    return null;
  };
  const isEmptyFolder = id => { const r = treeIndex.get(id); return !!r?.isFolder && !r.node.scripts.length; };
  function pruneSelection() {
    for (const id of [...sel]) {
      const ref = treeIndex.get(id);
      if (!ref || (ref.isFolder && !isEmptyFolder(id))) sel.delete(id);
    }
  }
  const selIds = () => {
    const out = [];
    for (const id of sel) { const r = treeIndex.get(id); if (r && !r.isFolder) out.push(r); }
    out.sort((a, b) => a.rootIndex - b.rootIndex || a.idx - b.idx);
    return out.map(r => r.node.id);
  };

  const snapGroupOf = () => {
    const m = new Map();
    for (const n of trees) if (n.type === 'folder') for (const x of n.scripts) m.set(x.id, n.id);
    return m;
  };
  // 推送给酒馆的正则顺序：以酒馆原顺序为骨架；仍在原分组里的条目按分组内的新顺序重新占位；
  // 换组的条目保持原位；新建条目放到界面上它前一条的后面。这样「分组」不会悄悄改变正则执行顺序。
  function buildSaveOrder() {
    const cur = flatNodes(trees), byId = new Map(cur.map(r => [r.id, r]));
    const out = baseOrder.filter(id => byId.has(id));
    for (const n of trees) {
      if (n.type !== 'folder') continue;
      const members = n.scripts.filter(x => baseGroupOf.get(x.id) === n.id && out.includes(x.id)).map(x => x.id);
      if (members.length < 2) continue;
      const mset = new Set(members);
      const slots = []; out.forEach((id, i) => { if (mset.has(id)) slots.push(i); });
      slots.forEach((pos, k) => { out[pos] = members[k]; });
    }
    const have = new Set(out);
    let prev = null;
    for (const r of cur) {
      if (!have.has(r.id)) {
        const at = prev ? out.indexOf(prev) + 1 : 0;
        out.splice(at, 0, r.id); have.add(r.id);
      }
      prev = r.id;
    }
    return out.map(id => byId.get(id));
  }

  function calcDirty() {
    const added = [], modified = [], deleted = [], dirtyIds = new Set();
    const curList = flatNodes(trees);
    const curIds = new Set();
    const baseIdx = new Map(baseOrder.map((id, i) => [id, i]));
    for (const r of curList) {
      curIds.add(r.id);
      const br = baseMap.get(r.id);
      if (!br) {
        added.push(r);
        dirtyIds.add(r.id);
      } else if (!rxEq(r, br)) {
        modified.push(r);
        dirtyIds.add(r.id);
      }
    }
    for (const id of baseOrder) {
      if (!curIds.has(id)) {
        const old = baseMap.get(id);
        if (old) deleted.push(old);
      }
    }
    // 分组只是显示层：条目换组 / 新建分组 / 柏宝箱分组展开后的顺序，都不算「执行顺序被改」。
    // 只有「仍在原分组里的条目」彼此之间的先后顺序变了，才算重排。
    let reordered = false;
    for (const n of trees) {
      if (n.type !== 'folder' || reordered) continue;
      let last = -1;
      for (const x of n.scripts) {
        if (baseGroupOf.get(x.id) !== n.id) continue;
        const bi = baseIdx.get(x.id);
        if (bi === undefined) continue;
        if (bi < last) { reordered = true; break; }
        last = bi;
      }
    }
    const folderChanged = folderSig(trees) !== baseFoldersSig;
    const count = added.length + modified.length + deleted.length + (reordered ? 1 : 0);
    dirtyInfo = { count, added, modified, deleted, reordered, folderChanged, dirtyIds };
    return dirtyInfo;
  }

  function syncDirtyUI() {
    const d = calcDirty();
    const dirty = d.count > 0;
    const label = dirty ? `● ${d.count} 项待保存` : (d.folderChanged ? '分组已改' : '✓ 已同步');
    [el.sync, el.qsync].forEach(n => {
      if (!n) return;
      n.textContent = label;
      n.classList.toggle('is-dirty', dirty);
    });
    if (el.saveBtn) {
      el.saveBtn.disabled = !dirty && !d.folderChanged;
      el.saveBtn.classList.toggle('dirty', dirty);
      el.saveBtn.textContent = dirty ? `总保存 (${d.count})` : '总保存';
    }
    if (el.qSaveBtn) {
      el.qSaveBtn.disabled = !dirty && !d.folderChanged;
      el.qSaveBtn.classList.toggle('dirty', dirty);
      el.qSaveBtn.textContent = dirty ? `保存(${d.count})` : '总保存';
    }
    const prevD = syncDirtyUI._lastDirty;
    const curD = dirty ? 1 : (d.folderChanged ? 2 : 0);
    if (prevD !== undefined && prevD !== curD) {
      try { updBar(); } catch {}
      try { paintQuickBar(); } catch {}
    }
    syncDirtyUI._lastDirty = curD;
  }

  // 只读读取柏宝箱（extensionSettings.baiBaiToolkit.regexListGroups）分组结构，绝不回写柏宝箱

  const DEFAULT_GROUP_ID = '__ungrouped';
  const DEFAULT_GROUP_NAME = '默认分组';
  function ensureDefaultGroup(list) {
    const folders = [], loose = [];
    let def = null;
    for (const n of list) {
      if (n.type === 'folder') {
        if (n.id === DEFAULT_GROUP_ID) def = n;
        else folders.push(n);
      } else loose.push(n);
    }
    if (!def) def = { type: 'folder', id: DEFAULT_GROUP_ID, name: DEFAULT_GROUP_NAME, enabled: true, scripts: [] };
    else def.name = def.name || DEFAULT_GROUP_NAME;
    // 未归组的游离正则保留在根部（与酒馆原生 / 柏宝箱分组完全一致），不再擅自塞进「默认分组」
    return [...loose, ...folders, def];
  }
  const hasBaiBai = () => {
    try {
      const bb = P.SillyTavern?.getContext?.()?.extensionSettings?.baiBaiToolkit;
      return !!(bb && typeof bb === 'object');
    } catch { return false; }
  };
  function resolveBaiBaiBucketKey(scopes, sc, ow, forWrite = false) {
    if (sc === 'global') return 'global';
    if (scopes && typeof scopes === 'object') {
      const keys = Object.keys(scopes);
      const exactCandidates = sc === 'preset'
        ? [`preset:${ow}`, `openai:${ow}`, `preset_${ow}`, ow, 'preset']
        : [`character:${ow}`, `scoped:${ow}`, `char:${ow}`, ow, 'character', 'scoped'];
      for (const ck of exactCandidates) {
        if (ck && scopes[ck] && Array.isArray(scopes[ck].groups)) return ck;
      }
      if (ow) {
        const lowOw = String(ow).toLowerCase();
        const namePart = lowOw.includes('|') ? lowOw.split('|').slice(1).join('|') : lowOw;
        for (const k of keys) {
          const lk = k.toLowerCase();
          if ((sc === 'preset' && /preset/.test(lk) || sc === 'character' && /char|scoped/.test(lk)) && (lk.includes(lowOw) || (namePart && lk.includes(namePart)))) {
            if (scopes[k] && Array.isArray(scopes[k].groups)) return k;
          }
        }
      }
    }
    return forWrite ? (sc === 'preset' ? `preset:${ow}` : `character:${ow}`) : null;
  }
  function findBaiBaiScopeBucket(scopes, sc, ow) {
    if (!scopes || typeof scopes !== 'object') return null;
    const key = resolveBaiBaiBucketKey(scopes, sc, ow, false);
    return key && scopes[key] ? scopes[key] : null;
  }
  function writeBaiBaiGroups(t = trees, sc = baseScope, ow = baseOwner, opts = {}) {
    try {
      if (S.syncBaiBai === false) return { ok: false, reason: 'sync_disabled' };
      const ctx = _getStCtx();
      const bb = ctx?.extensionSettings?.baiBaiToolkit;
      if (!bb || typeof bb !== 'object') return { ok: false, reason: 'no_baibai' };
      const raw = bb.regexListGroups;
      const wasString = typeof raw === 'string';
      let data = null;
      try { data = typeof raw === 'string' ? JSON.parse(raw) : (raw && typeof raw === 'object' ? JSON.parse(JSON.stringify(raw)) : null); } catch {}
      if (!data || typeof data !== 'object') data = { scopes: {} };
      if (!data.scopes || typeof data.scopes !== 'object') data.scopes = {};
      const fk = folderStoreKey(sc, ow);
      const rememberedKey = _lastMatchedBbKey.get(fk);
      const bucketKey = (rememberedKey && data.scopes[rememberedKey] && Array.isArray(data.scopes[rememberedKey].groups))
        ? rememberedKey
        : resolveBaiBaiBucketKey(data.scopes, sc, ow, true);
      const prevBucket = (data.scopes[bucketKey] && typeof data.scopes[bucketKey] === 'object') ? data.scopes[bucketKey] : {};
      const prevGroups = Array.isArray(prevBucket.groups) ? prevBucket.groups : [];
      const prevGroupsById = new Map(prevGroups.map(g => [g.id, g]));
      const prevScripts = (prevBucket.scripts && typeof prevBucket.scripts === 'object') ? prevBucket.scripts : {};
      const nextGroups = [], nextScripts = {};
      const liveGroupIds = new Set();
      let gOrder = 0;
      for (const n of t) {
        if (n.type === 'folder') {
          if (n.id === DEFAULT_GROUP_ID) {
            (n.scripts || []).forEach((s, idx) => { nextScripts[s.id] = { ...(prevScripts[s.id] || {}), groupId: DEFAULT_GROUP_ID, order: idx }; });
          } else {
            const old = prevGroupsById.get(n.id) || {};
            liveGroupIds.add(n.id);
            nextGroups.push({ ...old, id: n.id, name: n.name, order: gOrder++, collapsed: old.collapsed !== undefined ? old.collapsed : !S.open[n.id] });
            (n.scripts || []).forEach((s, idx) => { nextScripts[s.id] = { ...(prevScripts[s.id] || {}), groupId: n.id, order: idx }; });
          }
        } else if (prevScripts[n.id]) {
          // 保留原柏宝箱记录；未归组的游离正则不强制归入默认分组
          nextScripts[n.id] = { ...prevScripts[n.id] };
        }
      }
      // 防止已删分组的残留脚本引用继续指向不存在的 groupId
      for (const [sid, info] of Object.entries(prevScripts)) {
        if (!nextScripts[sid] && info && info.groupId && info.groupId !== DEFAULT_GROUP_ID && !liveGroupIds.has(info.groupId)) {
          nextScripts[sid] = { ...info, groupId: DEFAULT_GROUP_ID };
        }
      }
      const prevBucketSig = JSON.stringify([
        prevGroups.map(g => [g.id, g.name, g.order, g.collapsed]),
        prevScripts,
      ]);
      const nextBucketSig = JSON.stringify([
        nextGroups.map(g => [g.id, g.name, g.order, g.collapsed]),
        nextScripts,
      ]);
      if (!opts.forceWrite && prevBucketSig === nextBucketSig) {
        _lastMatchedBbKey.set(fk, bucketKey);
        rxLog('INFO', `柏宝箱无需写入 (${bucketKey}): 内容未变化`, { groups: nextGroups.length });
        return { ok: true, reason: 'unchanged', bucketKey, groupCount: nextGroups.length, removedConfirmed: true };
      }
      // 保留柏宝箱原有存储格式；当为对象时原地修改数组与 scripts 属性，避免断开柏宝箱内部持有的旧对象引用导致被回写覆盖
      let nextRaw;
      if (!wasString && raw && typeof raw === 'object') {
        if (!raw.scopes || typeof raw.scopes !== 'object') raw.scopes = {};
        if (!raw.scopes[bucketKey] || typeof raw.scopes[bucketKey] !== 'object') raw.scopes[bucketKey] = {};
        const liveBucket = raw.scopes[bucketKey];
        if (Array.isArray(liveBucket.groups)) {
          liveBucket.groups.splice(0, liveBucket.groups.length, ...nextGroups);
        } else {
          liveBucket.groups = nextGroups;
        }
        if (liveBucket.scripts && typeof liveBucket.scripts === 'object') {
          for (const k of Object.keys(liveBucket.scripts)) delete liveBucket.scripts[k];
          Object.assign(liveBucket.scripts, nextScripts);
        } else {
          liveBucket.scripts = nextScripts;
        }
        nextRaw = raw;
      } else {
        data.scopes[bucketKey] = { ...prevBucket, groups: nextGroups, scripts: nextScripts };
        nextRaw = JSON.stringify(data);
        bb.regexListGroups = nextRaw;
      }
      _lastWrittenBbRef = nextRaw;
      // 写后校验：确认内存中实际读取到的柏宝箱分组数量已更新
      let verified = false;
      try {
        const checkRaw = ctx?.extensionSettings?.baiBaiToolkit?.regexListGroups;
        const checkData = typeof checkRaw === 'string' ? JSON.parse(checkRaw) : checkRaw;
        const checkBucket = checkData?.scopes?.[bucketKey];
        verified = !!(checkBucket && Array.isArray(checkBucket.groups) && checkBucket.groups.length === nextGroups.length);
      } catch {}
      if (verified) {
        _lastMatchedBbKey.set(fk, bucketKey);
        baseBbSig = nextBucketSig;
        _lastBbRaw = typeof nextRaw === 'string' ? nextRaw : undefined;
        _lastBbKey = fk;
        _lastBbSig = nextBucketSig;
        nativeRegexDirty = true;
        // 柏宝箱 Vue isRegexVueListModelStale() 仅比对数组长度/对象身份/名称/开关，不比对 regexListGroups；
        // 对当前作用域首条正则做零字段变化的浅克隆（仅换对象引用），让柏宝箱下次校验必然重读分组并同步 Vue 列表。
        try {
          if (sc === 'global' && Array.isArray(ctx?.extensionSettings?.regex) && ctx.extensionSettings.regex.length) {
            ctx.extensionSettings.regex[0] = { ...ctx.extensionSettings.regex[0] };
          } else if (sc === 'character') {
            const cid = ctx?.characterId;
            const ch = cid !== undefined && cid !== null ? ctx?.characters?.[Number(cid)] : null;
            const extArr = ch?.data?.extensions?.regex_scripts;
            if (Array.isArray(extArr) && extArr.length) extArr[0] = { ...extArr[0] };
          } else if (sc === 'preset') {
            const pArr = ctx?.chatCompletionSettings?.extensions?.regex_scripts || P?.oai_settings?.extensions?.regex_scripts || window?.oai_settings?.extensions?.regex_scripts || ctx?.extensionSettings?.preset_regex_scripts;
            if (Array.isArray(pArr) && pArr.length) pArr[0] = { ...pArr[0] };
          }
        } catch {}
      }
      let saveMode = 'none';
      try {
        if (typeof ctx.saveSettingsDebounced?.flush === 'function') {
          ctx.saveSettingsDebounced();
          ctx.saveSettingsDebounced.flush();
          saveMode = 'flush';
        } else if (typeof ctx.saveSettings === 'function') {
          ctx.saveSettings();
          saveMode = 'saveSettings';
        } else if (typeof ctx.saveSettingsDebounced === 'function') {
          ctx.saveSettingsDebounced();
          saveMode = 'debounced';
        }
      } catch (se) { saveMode = 'err:' + (se?.message || se); }
      const bbKeys = Object.keys(bb).filter(k => /regex|group|folder|list/i.test(k));
      const diag = _scanBbDiagnostic();
      rxLog(verified ? 'INFO' : 'ERR', `柏宝箱写入 (${bucketKey}): ${prevGroups.length} → ${nextGroups.length} 组`, { verified, wasString, inPlace: !wasString && raw && typeof raw === 'object', saveMode, bbKeys, lsKeys: diag.lsKeys });
      return { ok: verified, reason: verified ? 'written' : 'verify_failed', bucketKey, groupCount: nextGroups.length, removedConfirmed: verified };
    } catch (e) {
      rxLog('ERR', '回写柏宝箱分组失败', String(e?.message || e));
      return { ok: false, reason: 'error', error: String(e?.message || e) };
    }
  }
  function readBaiBaiGroups(sc = S.scope, ow = ownerKey(sc), existingFolders = []) {
    try {
      const raw = P.SillyTavern?.getContext?.()?.extensionSettings?.baiBaiToolkit?.regexListGroups;
      const data = typeof raw === 'string' ? JSON.parse(raw) : raw;
      const matchedKey = resolveBaiBaiBucketKey(data?.scopes, sc, ow, false);
      const bucket = matchedKey && data?.scopes?.[matchedKey] ? data.scopes[matchedKey] : null;
      if (!bucket || !Array.isArray(bucket.groups)) return null;
      _lastMatchedBbKey.set(folderStoreKey(sc, ow), matchedKey);
      const refChanged = _lastWrittenBbRef !== null && raw !== _lastWrittenBbRef;
      rxLog(refChanged ? 'WARN' : 'INFO', `读取柏宝箱 (${matchedKey}): ${bucket.groups.length} 组`, refChanged ? { refReplaced: true, wasString: typeof raw === 'string' } : undefined);
      const scriptsMeta = bucket.scripts && typeof bucket.scripts === 'object' ? bucket.scripts : {};
      const oldById = new Map((existingFolders || []).map(f => [f.id, f]));
      const oldByName = new Map((existingFolders || []).map(f => [f.name, f]));
      const sortedGroups = [...bucket.groups].sort((a, b) => (Number(a?.order) || 0) - (Number(b?.order) || 0));
      const members = new Map(sortedGroups.map(g => [g.id, []]));
      const defaultMembers = [];
      for (const [rid, info] of Object.entries(scriptsMeta)) {
        const gid = info?.groupId;
        if (gid === DEFAULT_GROUP_ID) {
          defaultMembers.push({ rid, order: Number(info?.order) || 0 });
        } else if (gid && members.has(gid)) {
          members.get(gid).push({ rid, order: Number(info?.order) || 0 });
        }
      }
      const mapped = sortedGroups.map(g => {
        const prev = oldById.get(g.id) || oldByName.get(g.name);
        const list = (members.get(g.id) || []).sort((a, b) => a.order - b.order).map(x => x.rid);
        return {
          id: g.id || uid(),
          name: String(g.name || '分组'),
          icon: prev?.icon || undefined,
          color: prev?.color || undefined,
          enabled: true,
          regexIds: list,
        };
      });
      if (defaultMembers.length) {
        const prevDef = oldById.get(DEFAULT_GROUP_ID) || oldByName.get(DEFAULT_GROUP_NAME);
        mapped.push({
          id: DEFAULT_GROUP_ID,
          name: prevDef?.name || DEFAULT_GROUP_NAME,
          icon: prevDef?.icon || undefined,
          color: prevDef?.color || undefined,
          enabled: true,
          regexIds: defaultMembers.sort((a, b) => a.order - b.order).map(x => x.rid),
        });
      }
      return mapped;
    } catch (e) {
      rxLog('ERR', '读取柏宝箱分组失败', String(e?.message || e));
      return null;
    }
  }
  function syncBaiBaiGroups() {
    const fk = folderStoreKey(baseScope, baseOwner);
    if (pendingBbWrite && pendingBbWrite.sc === baseScope && pendingBbWrite.ow === baseOwner) {
      if (isGen()) {
        return toast('聊天正在生成，本地分组修改已暂存，生成结束后会自动写入柏宝箱', false, 3600);
      }
      const flushed = writeBaiBaiGroups(trees, baseScope, baseOwner, { forceImmediate: true });
      if (flushed.ok || flushed.reason === 'unchanged') pendingBbWrite = null;
    }
    const existing = trees.filter(n => n.type === 'folder');
    const bbRaw = readBaiBaiGroups(baseScope, baseOwner, existing);
    if (bbRaw === null) return toast('当前范围未在柏宝箱中找到对应分组（全局/预设/角色卡）', true, 3600);
    const pendingDel = pendingDeleteFolderIds.get(fk);
    const bb = pendingDel && pendingDel.size ? bbRaw.filter(f => !pendingDel.has(f.id)) : bbRaw;
    const allItems = flatNodes(trees);
    const byId = new Map(allItems.map(r => [r.id, r]));
    const used = new Set();
    const next = [];
    for (const f of bb) {
      const kids = [];
      for (const rid of f.regexIds) {
        const item = byId.get(rid);
        if (item && !used.has(rid)) { kids.push(item); used.add(rid); }
      }
      next.push({
        type: 'folder',
        id: f.id,
        name: f.name,
        icon: f.icon || undefined,
        color: f.color || undefined,
        enabled: true,
        scripts: kids,
      });
    }
    // 以柏宝箱当前分组为准：在柏宝箱里已删掉的分组不再复活；但本地尚未成功写入柏宝箱的删除操作也不会复活
    for (const r of allItems) if (!used.has(r.id)) next.push(r);
    trees = ensureDefaultGroup(next);
    const wr = saveFolderLayout(trees, baseScope, baseOwner);
    baseFoldersSig = folderSig(trees);
    baseBbSig = baiBaiBucketSig(baseScope, baseOwner);
    mainDomValid = false; quickDomValid = false;
    rebuildIndex();
    pruneSelection();
    syncDirtyUI();
    render();
    if (wr && wr.reason === 'verify_failed') {
      toast('柏宝箱写入校验失败，请刷新或检查扩展设置权限', true, 4000);
    } else if (wr && wr.deferred) {
      toast(`已同步视图（${bb.length} 组）；聊天生成中，回写已暂存`);
    } else {
      if (wr && wr.reason === 'written') notifyNativeRegexPanel('sync');
      toast(`✓ 同步完成：柏宝箱 ${bb.length} 组（含默认分组）`);
    }
  }

  function load() {
    const sc = S.scope, ow = ownerKey(sc);
    try {
      const raw = getTavernRegexes(scopeOpt(sc));
      if (!Array.isArray(raw)) throw new Error('酒馆未返回正则数组');
      const normalized = raw.map(r => {
        const c = cloneRegex(r);
        if (!c.id) c.id = uid();
        return c;
      });
      baseMap = new Map(normalized.map(r => [r.id, cloneRegex(r)]));
      baseOrder = normalized.map(r => r.id);
      baseScope = sc; baseOwner = ow; loadFail = false;

      // 自动接入柏宝箱：只要检测到柏宝箱且未关闭同步，每次加载自动以柏宝箱分组为实时主源并保留本地图标/配色与新建分组；没有柏宝箱时才退回本地虚拟分组
      const byId = new Map(normalized.map(r => [r.id, r]));
      const used = new Set();
      const localFolders = getFolderStore()[folderStoreKey(sc, ow)];
      let savedFolders = Array.isArray(localFolders) ? localFolders : [];
      if (S.syncBaiBai !== false && hasBaiBai()) {
        const bbFolders = readBaiBaiGroups(sc, ow, savedFolders);
        if (bbFolders !== null) {
          // 读取零写入：仅在内存中以柏宝箱当前分组为真源（继承本地图标/配色），绝不反向写盘！
          savedFolders = bbFolders;
        }
      }
      const next = [];
      if (Array.isArray(savedFolders)) {
        for (const f of savedFolders) {
          const kids = [];
          for (const rid of (Array.isArray(f.regexIds) ? f.regexIds : [])) {
            const item = byId.get(rid);
            if (item && !used.has(rid)) { kids.push(item); used.add(rid); }
          }
          next.push({
            type: 'folder',
            id: f.id || uid(),
            name: String(f.name || '分组'),
            icon: f.icon || undefined,
            color: f.color || undefined,
            enabled: f.enabled !== false,
            scripts: kids,
          });
        }
      }
      for (const r of normalized) if (!used.has(r.id)) next.push(r);
      trees = ensureDefaultGroup(next);
      baseFoldersSig = folderSig(trees);
      baseRawSig = rawRegexFingerprint(raw);
      baseBbSig = baiBaiBucketSig(sc, ow);
      loadedOnce = true;
      mainDomValid = false;
      quickDomValid = false;
      baseGroupOf = snapGroupOf();
      undo = [];
      sel.clear();
      rebuildIndex();
      pruneSelection();
    } catch (e) {
      loadFail = true;
      trees = [];
      rebuildIndex();
      toast('读取正则失败：' + (e?.message || e), true, 4500);
    }
    syncDirtyUI();
  }

  function pushUndo(prev) {
    undo.push(prev);
    if (undo.length > 30) undo.shift();
  }

  // 所有非实时修改一律走这里：仅修改内存草稿，绝不直接写入酒馆！
  function stage(fn, okMsg = '已加入草稿（点「总保存」生效）') {
    if (loadFail) { toast('读取失败中，请先重试读取', true); return false; }
    const next = sh(trees);
    const r = fn(next);
    if (r === false) return false;
    const prevFSig = folderSig(trees);
    pushUndo(trees);
    trees = ensureDefaultGroup(next);
    let bbSuffix = '';
    if (folderSig(trees) !== prevFSig) {
      const wr = saveFolderLayout(trees, baseScope, baseOwner);
      baseFoldersSig = folderSig(trees);
      if (wr?.deferred) bbSuffix = '（【聊天生成中】柏宝箱写入已暂存，结束后自动同步）';
      else if (wr?.reason === 'written') {
        notifyNativeRegexPanel('stage_folder');
        bbSuffix = '（已同步到柏宝箱）';
      }
      else if (wr?.reason === 'verify_failed' || wr?.reason === 'error') bbSuffix = '（柏宝箱写入失败，请查看内置日志）';
    }
    rebuildIndex();
    pruneSelection();
    syncDirtyUI();
    mainDomValid = false; quickDomValid = false;
    render();
    toast((typeof r === 'string' ? r : okMsg) + bbSuffix, bbSuffix.includes('失败'), bbSuffix.includes('失败') ? 4500 : undefined);
    return true;
  }

  function doUndo() {
    const prev = undo.pop();
    if (!prev) return toast('没有可撤销的操作');
    const prevFSig = folderSig(trees);
    trees = prev;
    if (folderSig(trees) !== prevFSig) { const wr = saveFolderLayout(trees, baseScope, baseOwner); baseFoldersSig = folderSig(trees); if (wr?.reason === 'written') notifyNativeRegexPanel('undo_folder'); }
    rebuildIndex();
    pruneSelection();
    syncDirtyUI();
    mainDomValid = false; quickDomValid = false;
    render();
    toast('已撤销上一步（仍在草稿中）');
  }

  // 仅针对「美化（仅影响显示）」的单条开关执行实时保存，且绝不夹带其他未保存草稿
  async function toggleRegexSwitch(id, checked) {
    const loc = treeIndex.get(id);
    if (!loc || loc.isFolder) return;
    const node = loc.node;
    const beauty = isDisplayOnly(node);
    const existsInBase = baseMap.has(id);

    const canLiveToggle = S.deferSwitchReload === false && S.instantBeauty !== false;
    if (beauty && canLiveToggle && existsInBase) {
      if (isGen()) {
        node.enabled = checked;
        pendingSwitchQueue.set(`${baseScope}|${baseOwner}|${id}`, { id, checked, scope: baseScope, owner: baseOwner, name: regexName(node) });
        rxLog('WARN', `生成中暂存开关「${regexName(node)}」→ ${checked ? '开' : '关'}`);
        watchForIdle();
        for (const rowEl of [mainRowById.get(id), quickRowById.get(id)]) {
          if (rowEl) {
            rowEl.classList.toggle('off', !checked);
            const sw = rowEl.querySelector('.rxmgr-sw');
            if (sw && sw.checked !== checked) sw.checked = checked;
          }
        }
        syncDirtyUI();
        toast(`【聊天生成中】已暂存「${regexName(node)}」开关，生成结束后自动写入`, false, 3200);
        return;
      }
      try {
        await _withRxWriteLock(async () => {
          if (ownerKey(baseScope) !== baseOwner) {
            toast('当前预设或角色卡已切换，已阻止串卡写入，请先刷新', true, 4200);
            render();
            return;
          }
          const fresh = getTavernRegexes(scopeOpt(baseScope));
          const idx = fresh.findIndex(x => x.id === id);
          if (idx < 0) {
            stage(t => { const l = locate(t, id); if (l) l.node.enabled = checked; }, '该美化在酒馆中已变动，已暂存（请总保存）');
            return;
          }
          const nextFresh = fresh.map((x, i) => i === idx ? { ...x, enabled: checked } : x);
          await replaceTavernRegexes(nextFresh, scopeOpt(baseScope), { flush: false });
          node.enabled = checked;
          const baseObj = baseMap.get(id);
          if (baseObj) baseObj.enabled = checked;
          baseRawSig = rawRegexFingerprint(nextFresh);
          // 只更新该行视觉状态，避免重建长列表
          for (const rowEl of [mainRowById.get(id), quickRowById.get(id)]) {
            if (rowEl) {
              rowEl.classList.toggle('off', !checked);
              const sw = rowEl.querySelector('.rxmgr-sw');
              if (sw && sw.checked !== checked) sw.checked = checked;
            }
          }
          syncDirtyUI();
          scheduleChatReload('toggle_regex');
          toast(`✓ 已实时${checked ? '启用' : '禁用'}${isBeauty(node) ? '美化' : '隐藏规则'}`);
        });
      } catch (e) {
        toast('实时切换失败：' + (e?.message || e), true, 4000);
        render();
      }
      return;
    }

    // 非美化、新建未保存条目、或关闭了美化实时切换：一律安全暂存！
    stage(t => {
      const l = locate(t, id);
      if (!l) return false;
      l.node.enabled = checked;
      return beauty && !existsInBase ? '新建美化需点「总保存」后生效' : `已暂存${checked ? '启用' : '禁用'}（点「总保存」生效）`;
    });
  }

  // 分组总开关：若组内全是已保存的「仅影响显示（美化/隐藏）」且开启了实时生效，则批量实时更新；否则全部安全暂存到草稿！
  async function toggleFolderSwitch(fid, checked) {
    const fLoc = treeIndex.get(fid);
    if (!fLoc || !fLoc.isFolder) return;
    const f = fLoc.node;
    if (!f.scripts.length) {
      stage(t => { const l = locate(t, fid); if (l) l.node.enabled = checked; return `已${checked ? '启用' : '禁用'}空分组`; });
      return;
    }
    const allDisplaySaved = S.deferSwitchReload === false && S.instantBeauty !== false && f.scripts.every(s => isDisplayOnly(s) && baseMap.has(s.id));
    if (allDisplaySaved) {
      if (isGen()) {
        f.enabled = checked;
        f.scripts.forEach(s => {
          s.enabled = checked;
          pendingSwitchQueue.set(`${baseScope}|${baseOwner}|${s.id}`, { id: s.id, checked, scope: baseScope, owner: baseOwner, name: regexName(s) });
        });
        rxLog('WARN', `生成中暂存分组开关「${f.name}」(${f.scripts.length} 条) → ${checked ? '开' : '关'}`);
        watchForIdle();
        syncDirtyUI();
        render();
        toast(`【聊天生成中】已暂存分组「${f.name}」${f.scripts.length} 条开关，生成结束后自动写入`, false, 3400);
        return;
      }
      try {
        const handled = await _withRxWriteLock(async () => {
          if (ownerKey(baseScope) !== baseOwner) {
            toast('当前预设或角色卡已切换，已阻止串卡写入，请先刷新', true, 4200);
            render();
            return true;
          }
          const ids = new Set(f.scripts.map(s => s.id));
          const fresh = getTavernRegexes(scopeOpt(baseScope));
          const nextFresh = fresh.map(x => ids.has(x.id) ? { ...x, enabled: checked } : x);
          await replaceTavernRegexes(nextFresh, scopeOpt(baseScope), { flush: false });
          f.enabled = checked;
          f.scripts.forEach(s => {
            s.enabled = checked;
            const b = baseMap.get(s.id);
            if (b) b.enabled = checked;
          });
          baseRawSig = rawRegexFingerprint(nextFresh);
          syncDirtyUI();
          render();
          scheduleChatReload('toggle_folder');
          toast(`✓ 已实时${checked ? '启用' : '禁用'}分组「${f.name}」（纯显示项）`);
          return true;
        });
        if (handled) return;
      } catch (e) {
        toast('分组实时切换失败，已改为暂存：' + (e?.message || e), true, 3800);
      }
    }
    stage(t => {
      const l = locate(t, fid); if (!l || !l.node.scripts) return false;
      l.node.enabled = checked;
      l.node.scripts.forEach(s => { s.enabled = checked; });
      return `已暂存${checked ? '启用' : '禁用'}分组「${l.node.name}」内 ${l.node.scripts.length} 条正则（点「总保存」生效）`;
    });
  }

    // 总保存：唯一允许批量推送正则修改到酒馆的入口
  async function saveAll(forceNoConfirm = false) {
    if (isGen()) {
      rxLog('WARN', '生成中已拦截「总保存」写入');
      watchForIdle();
      return toast('【聊天生成中】已拦截「总保存」以免中断对话，请等生成结束后再点', true, 4200);
    }
    const d = calcDirty();
    if (!d.count && !d.folderChanged) return toast('没有需要保存的改动');
    if (!d.count && d.folderChanged) {
      const wr = saveFolderLayout();
      baseFoldersSig = folderSig(trees);
      if (wr?.reason === 'written') notifyNativeRegexPanel('save_folder');
      syncDirtyUI();
      return toast(hasBaiBai() && S.syncBaiBai !== false ? '已保存分组排版并同步到柏宝箱' : '已保存本地分组排版');
    }
    if (!forceNoConfirm && S.confirmSave !== false) {
      const hasDanger = [...d.added, ...d.modified, ...d.deleted].some(r => !isDisplayOnly(r));
      const rows = [];
      d.added.forEach(r => rows.push(h('div', { class: 'rxmgr-diff-item add' }, [h('span', { class: 'rxmgr-bd ' + KIND_META[regexKind(r)].cls }, '新增 · ' + KIND_META[regexKind(r)].text), h('span', { style: 'flex:1;min-width:0;word-break:break-all' }, regexName(r))])));
      d.modified.forEach(r => rows.push(h('div', { class: 'rxmgr-diff-item mod' }, [h('span', { class: 'rxmgr-bd ' + KIND_META[regexKind(r)].cls }, '修改 · ' + KIND_META[regexKind(r)].text), h('span', { style: 'flex:1;min-width:0;word-break:break-all' }, regexName(r))])));
      d.deleted.forEach(r => rows.push(h('div', { class: 'rxmgr-diff-item del' }, [h('span', { class: 'rxmgr-bd ' + KIND_META[regexKind(r)].cls }, '删除 · ' + KIND_META[regexKind(r)].text), h('span', { style: 'flex:1;min-width:0;word-break:break-all' }, regexName(r))])));
      if (d.reordered) rows.push(h('div', { class: 'rxmgr-diff-item mod' }, [h('span', { class: 'rxmgr-bd' }, '顺序'), '已调整正则执行顺序']));
      const ok = await confirmBox([
        h('div', { class: 'rxmgr-meta', style: 'margin-bottom:8px;line-height:1.6' },
          `即将写入「${({ global: '全局', preset: '预设', character: '角色卡' })[baseScope]}」正则：新增 ${d.added.length}、修改 ${d.modified.length}、删除 ${d.deleted.length}${d.reordered ? '、含顺序调整' : ''}。` +
          (hasDanger ? ' 包含非美化项（提示词/双影响/永久），请确认无误后再保存。' : '')
        ),
        h('div', { class: 'rxmgr-diff-list' }, rows),
      ], '确认保存到酒馆', hasDanger, '总保存预览');
      if (!ok) return;
    }

    try {
      const fresh = getTavernRegexes(scopeOpt(baseScope));
      const curOwner = ownerKey(baseScope);
      if (curOwner !== baseOwner) {
        return toast('当前预设或角色卡已切换，已阻止覆盖，请先刷新', true, 5000);
      }
      if (baseOrder.length && !sameAsBase(fresh)) {
        const overwrite = await confirmBox([
          h('div', { class: 'rxmgr-meta', style: 'line-height:1.7' }, '检测到酒馆里的正则在本次打开后已被外部修改过。继续保存将用本管理器的草稿覆盖酒馆中的对应范围，建议先刷新核对。'),
        ], '仍要覆盖保存', true, '外部变更提醒');
        if (!overwrite) return;
      }
      const out = buildSaveOrder().map(r => cloneRegex(r));
      const _wrRes = await _withRxWriteLock(() => replaceTavernRegexes(out, scopeOpt(baseScope), { flush: true }));
      const wr = saveFolderLayout(trees, baseScope, baseOwner);
      if (wr?.reason === 'written') nativeRegexDirty = true;
      baseMap = new Map(out.map(r => [r.id, cloneRegex(r)]));
      baseOrder = out.map(r => r.id);
      baseRawSig = rawRegexFingerprint(out);
      baseFoldersSig = folderSig(trees);
      baseBbSig = baiBaiBucketSig(baseScope, baseOwner);
      baseGroupOf = snapGroupOf();
      mainDomValid = false; quickDomValid = false;
      undo = [];
      syncDirtyUI();
      render();
      if (!_wrRes?.viaHelper) scheduleChatReload('save_all', false);
      toast('✓ 总保存成功，已推送到酒馆并刷新聊天');
    } catch (e) {
      toast('总保存失败：' + (e?.message || e), true, 5000);
    }
  }

  async function discardAll() {
    const d = calcDirty();
    if (!d.count && !d.folderChanged) { load(); render(); return toast('已从酒馆重新读取'); }
    const ok = await confirmBox([
      h('div', { class: 'rxmgr-meta', style: 'line-height:1.7' }, `确定放弃当前 ${d.count} 项未保存的暂存改动，并重新从酒馆读取吗？`),
    ], '放弃改动', true, '确认放弃');
    if (!ok) return;
    load();
    render();
    toast('已放弃未保存改动并重新读取');
  }

  // ---------- 弹窗与基础控件 ----------
  const liveViews = new Set();
  const refreshLive = () => liveViews.forEach(f => { try { f(); } catch {} });
  function modal(title, body, actions = [], opt = {}) {
    const mask = h('div', { class: 'rxmgr-mask' });
    const close = () => { mask.remove(); if (opt.live) liveViews.delete(opt.live); if (opt.onClose) opt.onClose(); };
    const closeButton = h('button', { class: 'rxmgr-i', onclick: close }, '✕');
    const headActions = h('div', { style: 'display:flex;align-items:center;gap:6px;flex:none' }, [opt.headerAction, closeButton]);
    const box = h('div', { class: 'rxmgr-box' + (opt.wide ? ' wide' : '') + (opt.tall ? ' tall' : '') }, [
      h('div', { class: 'rxmgr-mh' }, [h('b', {}, title), headActions]),
      h('div', { class: 'rxmgr-mb' + (opt.bodyClass ? ' ' + opt.bodyClass : '') }, body),
      h('div', { class: 'rxmgr-mf' }, actions.map(a => h('button', { class: 'rxmgr-b ' + (a.cls || ''), onclick: async ev => {
          const bt = ev?.currentTarget; if (bt?.dataset.busy) return; if (bt) bt.dataset.busy = '1';
          try {
            if (a.closeFirst) { close(); await new Promise(r => P.requestAnimationFrame(() => setTimeout(r, 0))); if (a.fn) await a.fn(); return; }
            if (a.fn && (await a.fn()) === false) return;
          } catch (e) { console.error('[rxmgr] 弹窗按钮执行出错：', e); try { toast('操作出错：' + (e?.message || e), true, 4200); } catch {} }
          finally { if (bt) delete bt.dataset.busy; }
          close();
        } }, a.text))),
    ]);
    mask.append(box); host().append(mask); if (opt.live) liveViews.add(opt.live); return { close, box };
  }
  const confirmBox = (body, ok = '确定', danger = false, title = '请确认') => new Promise(res => modal(title, [].concat(body), [{ text: '取消', fn: () => { res(false); } }, { text: ok, cls: danger ? 'dng' : 'pri', fn: () => { res(true); } }], { wide: true }));
  const radio = (name, checked, onchange) => h('input', { type: 'radio', class: 'rxmgr-rd', name, checked, onchange });
  const swRow = (text, on, fn) => h('label', { class: 'rxmgr-pk' }, [h('span', { style: 'flex:1' }, text), h('input', { type: 'checkbox', class: 'rxmgr-sw', checked: on, onchange: e => fn(e.target.checked) })]);
  const seg = (items, cur, onPick) => h('div', { class: 'rxmgr-seg' }, items.map(([v, t]) => h('button', { class: 'rxmgr-b' + (cur === v ? ' on' : ''), onclick: () => onPick(v) }, t)));
  function searchBox(ph, onChange, style = '') {
    const xIcon = () => {
      const NS = 'http://www.w3.org/2000/svg', s = D.createElementNS(NS, 'svg'), p = D.createElementNS(NS, 'path');
      s.setAttribute('viewBox', '0 0 12 12'); s.setAttribute('width', '10'); s.setAttribute('height', '10');
      s.setAttribute('fill', 'none'); s.setAttribute('stroke', 'currentColor'); s.setAttribute('stroke-width', '2'); s.setAttribute('stroke-linecap', 'round');
      p.setAttribute('d', 'M2.5 2.5l7 7M9.5 2.5l-7 7'); s.append(p); return s;
    };
    const clear = (emit = true) => { inp.value = ''; x.style.display = 'none'; if (emit) onChange(''); };
    const x = h('button', { type: 'button', class: 'rxmgr-x', title: '清空搜索', 'aria-label': '清空搜索', style: 'display:none', onclick: e => { e.preventDefault(); e.stopPropagation(); clear(true); inp.focus?.(); } }, xIcon());
    const inp = h('input', { class: 'rxmgr-in', placeholder: ph, oninput: () => { x.style.display = inp.value ? 'inline-flex' : 'none'; onChange(inp.value); } });
    return { box: h('div', { class: 'rxmgr-sbox', style }, [inp, x]), inp, x, clear };
  }

  // ---------- 分组（本地虚拟文件夹）图标与颜色 ----------
  const COLORS = ['#e74c3c', '#e67e22', '#f1c40f', '#2ecc71', '#1abc9c', '#3498db', '#9b59b6', '#e84393', '#95a5a6', '#ffffff'];
  function fIcon(f) {
    const ic = f.icon || '', st = okColor(f.color) ? `color:${f.color}` : '';
    if (/fa-/.test(ic)) return h('i', { class: (/fa-(solid|regular|brands)/.test(ic) ? '' : 'fa-solid ') + ic, style: st + ';width:1.3em;text-align:center' });
    if (ic) return h('span', { style: st + ';display:inline-block;width:1.3em;text-align:center;font-style:normal;line-height:1' }, ic);
    return h('i', { class: 'fa-solid fa-folder', style: st + ';width:1.3em;text-align:center' });
  }
  const FALLBACK = ['folder','folder-open','star','heart','bolt','wand-magic-sparkles','palette','paintbrush','code','layer-group','tag','bookmark','sliders','gear','shield','eye','message','comments','robot','crown','gem','fire','leaf','moon','sun','wand-sparkles','flask','wrench','toolbox','bug','terminal','database','list','sitemap','box-archive','file-code','masks-theater'];
  const ICON_UTIL = /^(solid|regular|brands|light|thin|duotone|sharp|xs|sm|lg|xl|2xs|\d+x|fw|ul|li|border|pull-left|pull-right|beat.*|bounce|fade|flip.*|shake|spin.*|pulse|rotate.*|stack.*|inverse|sr-only.*|layers.*|swap-opacity|width-auto|width-fixed)$/;
  let ICON_CACHE = null;
  async function getIcons() {
    if (ICON_CACHE) return ICON_CACHE;
    const found = new Map();
    try {
      for (const sheet of D.styleSheets) {
        let rules; try { rules = sheet.cssRules; } catch { continue; }
        for (const r of rules) {
          if (!r.selectorText || !r.style) continue;
          const c = r.style.getPropertyValue('content') || r.style.getPropertyValue('--fa'); if (!c) continue;
          for (const m of r.selectorText.matchAll(/\.fa-([a-z0-9-]+)(?=[:\,\s]|$)/g)) if (!ICON_UTIL.test(m[1])) found.set(m[1], c);
        }
      }
    } catch {}
    let names = [...found.keys()];
    try {
      const probe = D.createElement('i'); probe.className = 'fa-solid fa-star'; probe.style.cssText = 'position:absolute;opacity:0;left:-99px'; D.body.append(probe);
      const cs = P.getComputedStyle(probe), font = `${cs.fontWeight} 20px ${cs.fontFamily}`; probe.remove();
      await D.fonts.load(font, '\uf005');
      const cv = D.createElement('canvas'); cv.width = cv.height = 28; const g = cv.getContext('2d', { willReadFrequently: true });
      g.font = font; g.textBaseline = 'middle'; g.fillStyle = '#000';
      const sig = ch => { g.clearRect(0, 0, 28, 28); g.fillText(ch, 2, 14); const d = g.getImageData(0, 0, 28, 28).data; let n = 0, v = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 20) { n++; v = (v * 31 + i) % 1000003; } return n + ':' + v; };
      const bad = new Set([sig(''), sig('\u{10FFFD}')]);
      names = names.filter(n => { const c = String(found.get(n)).trim().replace(/^["']|["']$/g, ''); const m = c.match(/^\\([0-9a-f]+)/i); const ch = m ? String.fromCodePoint(parseInt(m[1], 16)) : c; return ch && !bad.has(sig(ch)); });
    } catch { names = []; }
    ICON_CACHE = names.length >= 80 ? names.sort() : FALLBACK;
    return ICON_CACHE;
  }
  function iconPicker(getIcon, setIcon) {
    const hint = h('div', { class: 'rxmgr-meta', style: 'margin:4px 0' }, '正在加载图标…');
    const grid = h('div', { class: 'rxmgr-grid' });
    let list = [], filtered = [], shown = 0, kw = '';
    const subseq = (k, n) => { let i = 0; for (const c of n) if (c === k[i]) i++; return i === k.length; };
    const isCur = n => { const cur = getIcon() || ''; return cur === ('fa-solid fa-' + n) || cur === ('fa-' + n); };
    const more = () => {
      const end = Math.min(shown + 120, filtered.length);
      for (; shown < end; shown++) {
        const n = filtered[shown];
        grid.append(h('button', { type: 'button', class: 'rxmgr-ib' + (isCur(n) ? ' on' : ''), title: n, onclick: () => setIcon(n) }, h('i', { class: 'fa-solid fa-' + n })));
      }
      hint.textContent = `${filtered.length} 个图标` + (shown < filtered.length ? '，下滑加载更多' : '') + (kw ? `（搜索：${kw}）` : '');
    };
    const apply = () => {
      const k = kw.toLowerCase().replace(/\s+/g, '-');
      filtered = k ? [...list.filter(n => n.includes(k)), ...list.filter(n => !n.includes(k) && subseq(k.replace(/-/g, ''), n.replace(/-/g, '')))] : list;
      grid.textContent = ''; shown = 0; grid.scrollTop = 0; more();
    };
    grid.addEventListener('scroll', () => { if (shown < filtered.length && grid.scrollTop + grid.clientHeight > grid.scrollHeight - 100) more(); });
    const sb = searchBox('搜索图标，例如 rain / star / heart', v => { kw = v.trim(); apply(); });
    getIcons().then(l => { list = l; apply(); });
    return { nodes: [sb.box, hint, grid], mark: () => grid.querySelectorAll('.rxmgr-ib').forEach(b => b.classList.toggle('on', isCur(b.title))) };
  }
  function dlgFolder(fid) {
    const f = fid ? locate(trees, fid)?.node : null;
    let icon = f?.icon ?? null, color = f?.color ?? null, pk;
    const nm = h('input', { class: 'rxmgr-in', value: f?.name || '', placeholder: '分组名称（本地虚拟分组，不影响酒馆结构）' });
    const prev = h('div', { class: 'rxmgr-fprev' });
    const upd = () => { prev.textContent = ''; prev.append(fIcon({ icon, color }), ' ' + (nm.value || '预览')); pk && pk.mark(); };
    const customIcon = h('input', { class: 'rxmgr-in', value: icon || '', placeholder: '也可手动输入：fa-xxx 或文字标记', oninput: e => { icon = e.target.value.trim() || null; upd(); } });
    pk = iconPicker(() => icon, n => { icon = 'fa-solid fa-' + n; customIcon.value = icon; upd(); });
    const cin = h('input', { type: 'color', class: 'rxmgr-color', value: /^#[0-9a-f]{6}$/i.test(color || '') ? color : '#9b59b6', oninput: e => { color = e.target.value; upd(); } });
    const sw = h('div', { class: 'rxmgr-sws' }, [cin, ...COLORS.map(c => h('button', { class: 'rxmgr-swc', style: `background:${c}`, onclick: () => { color = c; cin.value = c; upd(); } }))]);
    nm.addEventListener('input', upd);
    modal(f ? '编辑分组' : '新建分组', [prev, lbl('分组名称'), nm, lbl('图标（可搜索，下滑加载更多）'), ...pk.nodes, customIcon, lbl('颜色'), sw], [
      f && fid !== DEFAULT_GROUP_ID && { text: '删除分组…', cls: 'dng', fn: () => { dlgDelFolder(fid); } },
      { text: '取消' },
      {
        text: f ? '保存' : '创建', cls: 'pri', fn: () => {
          const v = nm.value.trim(); if (!v) { toast('名称不能为空', true); return false; }
          stage(t => {
            const n = f ? locate(t, fid).node : { type: 'folder', id: uid(), name: v, enabled: true, scripts: [] };
            n.name = v;
            if (icon) n.icon = icon; else delete n.icon;
            if (color) n.color = color; else delete n.color;
            if (!f) t.unshift(n);
            return f ? '分组已更新（点「总保存」持久化）' : '分组已创建（本地虚拟分组）';
          });
        },
      },
    ].filter(Boolean));
    upd();
  }
  function dlgDelFolder(fid) {
    if (fid === DEFAULT_GROUP_ID) { toast('默认分组不可删除', true); return; }
    const f = locate(trees, fid)?.node; if (!f) return;
    let mode = 'keep';
    modal(`删除分组「${f.name}」`, [
      h('label', { class: 'rxmgr-pk' }, [radio('rxdf', true, () => { mode = 'keep'; }), '只删分组，里面的正则移到根目录（安全）']),
      h('label', { class: 'rxmgr-pk' }, [radio('rxdf', false, () => { mode = 'all'; }), `连同里面的 ${f.scripts.length} 条正则一起暂存删除`]),
    ], [{ text: '取消' }, {
      text: '确认', cls: 'dng', fn: () => {
        stage(t => {
          const l = locate(t, fid); if (!l) return false;
          const sc = l.node.scripts;
          l.list.splice(l.idx, 1);
          if (mode === 'keep') t.push(...sc);
          return mode === 'keep' ? '已删除分组（正则保留）' : `已暂存删除分组及 ${sc.length} 条正则`;
        });
      },
    }]);
  }

  // ---------- 排序 / 移动 / 批量操作 ----------
  function moveMany(t, ids, spec) {
    const set = new Set(ids); if (set.has(spec.id)) return false;
    const tg0 = locate(t, spec.id); if (!tg0) return false;
    const isIn = spec.pos === 'in' || spec.pos === 'infirst';
    const nodes = [];
    for (const id of ids) {
      const l = locate(t, id); if (!l) continue;
      if (l.node.type === 'folder' && (isIn || tg0.parent)) return false;
      l.list.splice(l.idx, 1); nodes.push(l.node);
    }
    if (!nodes.length) return false;
    const tg = locate(t, spec.id); if (!tg) return false;
    if (isIn) spec.pos === 'in' ? tg.node.scripts.push(...nodes) : tg.node.scripts.unshift(...nodes);
    else { const i = tg.list.indexOf(tg.node); tg.list.splice(spec.pos === 'before' ? i : i + 1, 0, ...nodes); }
  }
  function shift(id, d) {
    if (moveLock) return toast('筛选/倒序视图下不能调整顺序，请先切回「全部 · 原顺序 · 正序」', true, 3200);
    stage(t => {
      const l = locate(t, id); if (!l) return false;
      const j = l.idx + d;
      if (j >= 0 && j < l.list.length) { [l.list[l.idx], l.list[j]] = [l.list[j], l.list[l.idx]]; return '已调整顺序（点「总保存」生效）'; }
      if (l.parent && l.node.type !== 'folder') {
        l.list.splice(l.idx, 1);
        const r = t.indexOf(l.parent);
        t.splice(d < 0 ? r : r + 1, 0, l.node);
        return '已移出分组（点「总保存」生效）';
      }
      return false;
    });
  }
  function pin(top) {
    const ids = selIds(); if (!ids.length) return toast('先勾选正则');
    if (moveLock) return toast('筛选/倒序视图下不能置顶/置底，请先切回「全部 · 原顺序 · 正序」', true, 3200);
    stage(t => {
      const g = new Map();
      ids.forEach(id => { const l = locate(t, id); if (!l) return; l.list.splice(l.idx, 1); (g.get(l.list) || g.set(l.list, []).get(l.list)).push(l.node); });
      g.forEach((nodes, list) => top ? list.unshift(...nodes) : list.push(...nodes));
      return top ? '已暂存置顶（点「总保存」生效）' : '已暂存置底（点「总保存」生效）';
    });
  }
  function dlgMove() {
    const ids = selIds(); if (!ids.length) return toast('先勾选要移动的正则');
    let target = null;
    const nf = h('input', { class: 'rxmgr-in', placeholder: '或输入新分组名，创建并移入', style: 'margin-bottom:8px' });
    const opts = [['', '根目录（未分组）'], ...trees.filter(t => t.type === 'folder').map(f => [f.id, f])];
    const list = h('div', { class: 'rxmgr-move-folder-list' }, opts.map(([v, f]) => {
      const label = h('label', { class: 'rxmgr-pk' }, [radio('rxmdest', false, () => { target = v; nf.value = ''; })]);
      if (v === '') label.append(D.createTextNode(String(f)));
      else label.append(fIcon(f), D.createTextNode(' ' + f.name));
      return label;
    }));
    nf.addEventListener('input', () => { target = null; list.querySelectorAll('input').forEach(r => { r.checked = false; }); });
    modal(`移动 ${ids.length} 条正则到…`, [nf, list], [{ text: '取消' }, {
      text: '移动', cls: 'pri', fn: () => {
        const name = nf.value.trim(); if (target === null && !name) { toast('请选择目标分组', true); return false; }
        stage(t => {
          let dest = null;
          if (name) { dest = t.find(x => x.type === 'folder' && x.name === name); if (!dest) { dest = { type: 'folder', id: uid(), name, enabled: true, scripts: [] }; t.push(dest); } }
          else if (target) dest = t.find(x => x.id === target);
          const mv = []; ids.forEach(id => { const l = locate(t, id); if (!l) return; l.list.splice(l.idx, 1); mv.push(l.node); });
          (dest ? dest.scripts : t).push(...mv);
          mv.forEach(n => sel.delete(n.id));
          return `已暂存移动 ${mv.length} 条正则`;
        });
      },
    }]);
  }
  async function delIds(ids0) {
    const ids = ids0.filter(i => locate(trees, i));
    if (!ids.length) return toast('先勾选正则');
    const ok = await confirmBox([
      h('div', { class: 'rxmgr-meta', style: 'margin-bottom:6px' }, `将暂存删除 ${ids.length} 条正则。点顶部「总保存」前不会真正从酒馆删除。`),
      h('div', { style: 'max-height:42dvh;overflow:auto' }, [...ids.slice(0, 150).map(id => {
        const n = locate(trees, id).node;
        const km = KIND_META[regexKind(n)];
        return h('div', { class: 'rxmgr-gi' }, [h('span', { class: 'rxmgr-bd ' + km.cls }, km.text), h('span', { style: 'flex:1;min-width:0;word-break:break-all' }, regexName(n))]);
      }), ids.length > 150 ? h('div', { class: 'rxmgr-meta', style: 'padding:6px 2px' }, `…另有 ${ids.length - 150} 条未列出`) : null]),
    ], '暂存删除', true, '确认删除');
    if (!ok) return;
    stage(t => {
      for (const id of ids) { const l = locate(t, id); if (l && l.node.type !== 'folder') l.list.splice(l.idx, 1); sel.delete(id); }
      return `已暂存删除 ${ids.length} 条正则（点「总保存」生效）`;
    });
  }
  function setEn(v) {
    const ids = selIds(); if (!ids.length) return toast('先勾选正则');
    stage(t => {
      ids.forEach(id => { const l = locate(t, id); if (l && l.node.type !== 'folder') l.node.enabled = v; });
      return `已暂存${v ? '启用' : '禁用'} ${ids.length} 条（点「总保存」生效）`;
    });
  }
  function copySel() {
    const ids = selIds(); if (!ids.length) return toast('先勾选正则');
    stage(t => {
      ids.forEach(id => {
        const l = locate(t, id); if (!l || l.node.type === 'folder') return;
        const copy = cloneRegex(l.node);
        copy.id = uid();
        copy.script_name = regexName(copy) + ' 副本';
        copy.enabled = false;
        l.list.splice(l.idx + 1, 0, copy);
      });
      return `已暂存复制 ${ids.length} 条正则（默认禁用）`;
    });
  }
  function selectOpenFolderContents() {
    const qq = q.trim().toLowerCase();
    const ids = [];
    trees.forEach(f => {
      if (f.type !== 'folder') return;
      if (!(qq ? true : !!S.open[f.id])) return;
      f.scripts.forEach(s => { if (rowVisible(s, qq)) ids.push(s.id); });
    });
    if (!ids.length) return toast('当前没有展开分组内的正则可选');
    ids.forEach(id => sel.add(id));
    render();
    toast(`已选中 ${ids.length} 条分组内的正则`);
  }
  function toggleRangePick() {
    if (rangePick) { rangePick = 0; rangeHead = ''; if (el.rangeBtn) el.rangeBtn.textContent = '区间全选'; return toast('已取消区间选择'); }
    rangePick = 1; rangeHead = ''; if (el.rangeBtn) el.rangeBtn.textContent = '取消区间选择'; toast('请勾选区间头部正则');
  }
  function refreshSel() {
    const sync = (id, on) => { const r = mainRowById.get(id); const ck = r?.querySelector('.rxmgr-ck'); if (ck && ck.checked !== on) ck.checked = on; };
    for (const n of trees) {
      if (n.type === 'folder') {
        let c = 0; for (const x of n.scripts) { const on = sel.has(x.id); if (on) c++; sync(x.id, on); }
        const ck = mainRowById.get(n.id)?.querySelector('.rxmgr-ck');
        if (ck) { ck.checked = n.scripts.length ? c === n.scripts.length : sel.has(n.id); ck.indeterminate = c > 0 && c < n.scripts.length; }
      } else sync(n.id, sel.has(n.id));
    }
    // 只有「有选中 / 没选中」切换时才重建底栏；已在选择状态下只改计数，勾选更跟手。
    const cnt = el.sb && el.sb.querySelector('.rxmgr-selcnt');
    if (sel.size && cnt && updBar._mode === 1) cnt.textContent = `已选 ${sel.size}`; else updBar();
  }
  function handleCheck(id, checked) {
    if (!rangePick) { checked ? sel.add(id) : sel.delete(id); refreshSel(); return; }
    if (rangePick === 1) { rangeHead = id; rangePick = 2; sel.add(id); toast('头部已选，请再勾选区间尾部'); render(); return; }
    const ids = all().map(x => x.s.id), a = ids.indexOf(rangeHead), b = ids.indexOf(id);
    if (a < 0 || b < 0) { rangePick = 0; rangeHead = ''; if (el.rangeBtn) el.rangeBtn.textContent = '区间全选'; return toast('范围已变化，请重选', true); }
    const from = Math.min(a, b), to = Math.max(a, b);
    ids.slice(from, to + 1).forEach(x => sel.add(x));
    rangePick = 0; rangeHead = ''; if (el.rangeBtn) el.rangeBtn.textContent = '区间全选'; render();
    toast(`已选中 ${to - from + 1} 条连续正则`);
  }

  // ---------- 导出 / 导入 ----------
  const dlBlob = (name, blob) => { const a = h('a', { href: P.URL.createObjectURL(blob), download: name }); D.body.append(a); a.click(); setTimeout(() => a.remove(), 800); };
  const dl = (name, obj) => dlBlob(name, new P.Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' }));
  const safeFileName = n => String(n || '未命名').trim().replace(/[\s.\\/:*?"<>|]+/g, '_').replace(/^_+|_+$/g, '') || '未命名';
  function exportSel() {
    const ids = selIds(); if (!ids.length) return toast('先勾选要导出的正则');
    const items = ids.map(id => locate(trees, id)?.node).filter(Boolean).map(toNativeExport);
    if (items.length === 1) { dl(`正则-${safeFileName(items[0].scriptName)}.json`, items[0]); return toast('已导出单条正则（酒馆原生格式）'); }
    dl(`正则导出_${items.length}条.json`, items);
    toast(`已导出 ${items.length} 条正则`);
  }
  const exportAll = () => {
    const items = flatNodes(trees).map(toNativeExport);
    if (!items.length) return toast('没有可导出的正则');
    dl(`正则库备份_${baseScope}_${items.length}条.json`, items);
    toast(`已导出全部 ${items.length} 条正则（原生格式）`);
  };
  function pickImportFiles() {
    if (filePickerActive) return;
    const inp = h('input', { type: 'file', multiple: true, accept: '.json,application/json', style: 'display:none' });
    let focusTimer = 0;
    const finish = () => {
      filePickerActive = false; P.clearTimeout(focusTimer);
      P.removeEventListener('focus', onFocus); P.removeEventListener('pageshow', onFocus);
      if (activeFilePickerInput === inp) activeFilePickerInput = null;
      if (activeFilePickerCleanup === finish) activeFilePickerCleanup = null;
      inp.remove();
    };
    const onFocus = () => { P.clearTimeout(focusTimer); focusTimer = P.setTimeout(() => { if (activeFilePickerInput === inp) finish(); }, 700); };
    inp.addEventListener('cancel', e => { e.stopPropagation(); finish(); });
    inp.addEventListener('change', async () => {
      const files = Array.from(inp.files || []);
      finish();
      if (!files.length) return;
      const items = [], bad = [];
      for (const f of files) {
        try {
          const parsed = JSON.parse(await f.text());
          const arr = Array.isArray(parsed) ? parsed : [parsed];
          for (const raw of arr) {
            const n = normalizeImportedRegex(raw);
            if (n) items.push(n);
          }
        } catch { bad.push(f.name); }
      }
      if (!items.length) return toast('未识别到有效正则 JSON' + (bad.length ? '：' + bad.join('、') : ''), true);
      dlgImportPreview(items, bad);
    });
    activeFilePickerInput = inp; activeFilePickerCleanup = finish; filePickerActive = true;
    P.addEventListener('focus', onFocus); P.addEventListener('pageshow', onFocus);
    D.body.append(inp);
    try { inp.click(); } catch (e) { finish(); toast('无法打开文件选择器', true); }
  }
  function dlgImportPreview(items, bad) {
    const dest = h('select', { class: 'rxmgr-sel' }, [h('option', { value: '' }, '根目录（未分组）'), ...trees.filter(t => t.type === 'folder').map(f => h('option', { value: f.id }, '分组 ' + f.name))]);
    const enMode = h('select', { class: 'rxmgr-sel' }, [['off', '导入后全部禁用（推荐，安全）'], ['keep', '保留原启用状态'], ['all', '导入后全部启用']].map(([v, t]) => h('option', { value: v }, t)));
    const list = h('div', { class: 'rxmgr-vlist' }, items.slice(0, 80).map(r => {
      const km = KIND_META[regexKind(r)];
      return h('div', { class: 'rxmgr-gi' }, [h('span', { class: 'rxmgr-bd ' + km.cls }, km.text), h('span', { style: 'flex:1;min-width:0;word-break:break-all' }, regexName(r))]);
    }));
    modal(`导入 ${items.length} 条正则（先暂存）`, [
      list,
      bad.length > 0 && h('div', { class: 'rxmgr-meta' }, '无法解析的文件：' + bad.join('、')),
      lbl('导入到分组'), dest,
      lbl('启用策略'), enMode,
      h('div', { class: 'rxmgr-meta', style: 'margin-top:6px' }, '导入后仅加入本地草稿，不会立即推送到酒馆；确认后请点击顶部「总保存」。'),
    ], [{ text: '取消' }, {
      text: '导入到草稿', cls: 'pri', fn: () => {
        stage(t => {
          const target = dest.value ? t.find(x => x.type === 'folder' && x.id === dest.value) : null;
          const box = target ? target.scripts : t;
          const used = new Set(flatNodes(t).map(x => x.id));
          items.forEach(raw => {
            const node = cloneRegex(raw);
            if (!node.id || used.has(node.id)) node.id = uid();
            used.add(node.id);
            node.enabled = enMode.value === 'all' ? true : enMode.value === 'keep' ? !!node.enabled : false;
            box.push(node);
          });
          return `已暂存导入 ${items.length} 条正则（点「总保存」生效）`;
        });
      },
    }], { wide: true, tall: true });
  }

  // ---------- 新建 / 编辑正则弹窗 ----------
  function dlgEdit(id = null) {
    const isNew = !id;
    const orig = isNew ? {
      id: uid(),
      script_name: '新建美化正则',
      enabled: false,
      run_on_edit: false,
      find_regex: '',
      replace_string: '',
      trim_strings: '',
      source: defaultSource(),
      destination: defaultDest(),
      min_depth: null,
      max_depth: null,
    } : cloneRegex(locate(trees, id)?.node);
    if (!orig) return;

    const name = h('input', { class: 'rxmgr-in', value: regexName(orig), placeholder: '例如：状态栏-浅色玻璃' });
    const find = h('input', { class: 'rxmgr-in', value: String(orig.find_regex ?? ''), placeholder: '例如：/<status>([\\s\\S]*?)<\\/status>/gi', style: 'font:12.5px/1.4 ui-monospace,Menlo,monospace' });
    let repDraft = String(orig.replace_string ?? '');
    const lazyRep = repDraft.length > 14000;
    const rep = h('textarea', {
      class: 'rxmgr-ta code', spellcheck: 'false', readOnly: lazyRep,
      value: lazyRep ? '' : repDraft,
      placeholder: lazyRep ? `大型替换内容（${repDraft.length.toLocaleString()} 字符）已延迟加载，点击「展开编辑」。` : '替换为 HTML / 文本（支持 $1、{{match}}）…',
      style: 'height:120px;min-height:120px;max-height:220px;font:12px/1.45 ui-monospace,Menlo,monospace;white-space:pre',
    });
    rep.addEventListener('input', () => { repDraft = rep.value; if (typeof paintKind === 'function') paintKind(); });
    const expandRep = btn('⛶ 展开编辑', () => {
      const editor = h('textarea', { class: 'rxmgr-ta code rxmgr-code-full', spellcheck: 'false', value: repDraft, style: 'flex:1;width:100%;height:100%;min-height:55dvh;resize:none;font:12px/1.45 ui-monospace,Menlo,monospace;white-space:pre' });
      modal('替换为（完整内容）', [h('div', { class: 'rxmgr-code-expand-body' }, [h('div', { class: 'rxmgr-meta' }, `${repDraft.length.toLocaleString()} 字符`), editor])], [
        { text: '取消' },
        { text: '应用到编辑草稿', cls: 'pri', fn: () => { repDraft = editor.value; if (repDraft.length > 14000) { rep.value = `已载入（${repDraft.length.toLocaleString()} 字符），点「展开编辑」继续修改。`; rep.readOnly = true; } else { rep.value = repDraft; rep.readOnly = false; } } },
      ], { wide: true, tall: true });
    });
    const trim = h('textarea', { class: 'rxmgr-ta s', value: trimToStr(orig.trim_strings), placeholder: '每行一条修剪内容（可选）', style: 'min-height:54px;height:60px' });

    const srcKeys = [['user_input', '用户输入'], ['ai_output', 'AI 输出'], ['slash_command', '快捷命令'], ['world_info', '世界书'], ['reasoning', '推理']];
    const srcState = { ...defaultSource(), ...(orig.source || {}) };
    const srcChecks = h('div', { class: 'rxmgr-chk-grid' }, srcKeys.map(([k, t]) => {
      const ck = h('input', { type: 'checkbox', class: 'rxmgr-ck', checked: !!srcState[k], onchange: e => { srcState[k] = e.target.checked; } });
      return h('label', { class: 'rxmgr-chk-chip' }, [ck, t]);
    }));

    const dstDisplay = h('input', { type: 'checkbox', class: 'rxmgr-ck', checked: !!orig.destination?.display });
    const dstPrompt = h('input', { type: 'checkbox', class: 'rxmgr-ck', checked: !!orig.destination?.prompt });
    const kindBar = h('div', { class: 'rxmgr-kind-bar' });
    const paintKind = () => {
      const k = regexKind({ destination: { display: dstDisplay.checked, prompt: dstPrompt.checked }, replace_string: repDraft });
      const km = KIND_META[k];
      kindBar.textContent = '';
      kindBar.append(h('span', { class: 'rxmgr-bd ' + km.cls }, km.text), h('span', { class: 'rxmgr-meta' }, km.tip));
    };
    dstDisplay.addEventListener('change', paintKind);
    dstPrompt.addEventListener('change', paintKind);
    paintKind();

    const enSw = h('input', { type: 'checkbox', class: 'rxmgr-sw', checked: !!orig.enabled });
    const roeCk = h('input', { type: 'checkbox', class: 'rxmgr-ck', checked: !!orig.run_on_edit });
    const minIn = h('input', { class: 'rxmgr-in', type: 'number', placeholder: '无限', value: orig.min_depth ?? '' });
    const maxIn = h('input', { class: 'rxmgr-in', type: 'number', placeholder: '无限', value: orig.max_depth ?? '' });

    const body = h('div', { class: 'rxmgr-edit-body' }, [
      h('div', { class: 'rxmgr-meta' }, isNew ? '新建后先写入草稿，点击顶部「总保存」才会生效。' : '修改仅写入本地草稿，不会实时推送到酒馆；确认后请点击顶部「总保存」。'),
      lbl('正则名称'), name,
      lbl('查找正则表达式'), find,
      h('div', { class: 'rxmgr-edit-label-row' }, [lbl('替换为'), expandRep]), rep,
      lbl('修剪掉（每行一条）'), trim,
      lbl('作用范围'), srcChecks,
      lbl('表层替换（决定是否属于「美化」）'),
      h('div', { class: 'rxmgr-chk-grid' }, [
        h('label', { class: 'rxmgr-chk-chip' }, [dstDisplay, '仅影响显示']),
        h('label', { class: 'rxmgr-chk-chip' }, [dstPrompt, '仅影响后端提示词']),
      ]),
      kindBar,
      lbl('深度限制'),
      h('div', { class: 'rxmgr-depth-row' }, [h('div', {}, [h('div', { class: 'rxmgr-meta' }, '最小深度'), minIn]), h('div', {}, [h('div', { class: 'rxmgr-meta' }, '最大深度'), maxIn])]),
      h('div', { class: 'rxmgr-edit-inline' }, [h('span', {}, '启用此正则'), enSw]),
      h('label', { class: 'rxmgr-edit-inline' }, [h('span', {}, '在编辑时运行'), roeCk]),
    ]);

    modal(isNew ? '新建正则' : '编辑正则', [body], [
      !isNew && { text: '删除', cls: 'dng', fn: () => { delIds([id]); } },
      { text: '取消' },
      {
        text: '暂存修改', cls: 'pri', fn: () => {
          const nm = name.value.trim(); if (!nm) { toast('名称不能为空', true); return false; }
          const rawPat = String(find.value ?? '');
          if (rawPat.trim() && !rawPat.includes('{{')) {
            try {
              const lit = rawPat.match(/^\/([\s\S]*)\/([dgimsuvy]*)$/);
              if (lit) new RegExp(lit[1], lit[2]);
              else new RegExp(rawPat);
            } catch (reErr) {
              toast('正则语法有误：' + (reErr?.message || reErr), true, 4800);
              return false;
            }
          }
          const minV = minIn.value.trim() === '' ? null : Number(minIn.value);
          const maxV = maxIn.value.trim() === '' ? null : Number(maxIn.value);
          const updated = {
            ...orig,
            script_name: nm,
            find_regex: find.value,
            replace_string: repDraft,
            trim_strings: trim.value,
            source: { ...srcState },
            destination: { display: dstDisplay.checked, prompt: dstPrompt.checked },
            enabled: enSw.checked,
            run_on_edit: roeCk.checked,
            min_depth: Number.isFinite(minV) ? minV : null,
            max_depth: Number.isFinite(maxV) ? maxV : null,
          };
          stage(t => {
            if (isNew) { t.push(updated); return '已新建正则到草稿（点「总保存」生效）'; }
            const l = locate(t, id); if (!l) return false;
            l.list[l.idx] = updated;
            return '已暂存修改（点「总保存」生效）';
          });
        },
      },
    ].filter(Boolean), { wide: true, tall: true });
  }

  // ---------- 视图筛选（含「美化」专属筛选） ----------
  const VM_FILTER = [
    ['all', '全部'],
    ['beauty', '仅美化'],
    ['beauty_on', '美化(已开)'],
    ['beauty_off', '美化(已禁)'],
    ['hide', '仅隐藏'],
    ['display', '显示(全部)'],
    ['on', '已开启'],
    ['off', '已禁用'],
    ['prompt', '提示词'],
    ['danger', '双影响/永久'],
  ];
  const vmActive = c => c.filter !== 'all' || c.order !== 'native' || c.dir !== 'asc';
  const viewOrderMismatch = c => c.order !== 'native' || c.dir === 'desc';

  function matchFilter(r, filter) {
    const k = regexKind(r);
    if (filter === 'all') return true;
    if (filter === 'beauty') return k === 'beauty';
    if (filter === 'beauty_on') return k === 'beauty' && !!r.enabled;
    if (filter === 'beauty_off') return k === 'beauty' && !r.enabled;
    if (filter === 'hide') return k === 'hide';
    if (filter === 'display') return k === 'beauty' || k === 'hide';
    if (filter === 'on') return !!r.enabled;
    if (filter === 'off') return !r.enabled;
    if (filter === 'prompt') return k === 'prompt';
    if (filter === 'danger') return k === 'both' || k === 'perm';
    return true;
  }
  function rowVisible(r, qq, filter = S.vm.main.filter) {
    if (!matchFilter(r, filter)) return false;
    if (!qq) return true;
    const inName = S.searchInName !== false;
    const inContent = !!S.searchInContent;
    if (inName && regexName(r).toLowerCase().includes(qq)) return true;
    if (inContent && (String(r.find_regex ?? '').toLowerCase().includes(qq) || String(r.replace_string ?? '').toLowerCase().includes(qq))) return true;
    return false;
  }
  function viewTreesFor(c) {
    const sq = s => seq[s.id] || 0, k = c.dir === 'desc' ? -1 : 1;
    const orderS = arr => {
      const a = arr.slice();
      if (c.order === 'native') return c.dir === 'desc' ? a.reverse() : a;
      if (c.order === 'beauty') return a.filter(isBeauty).sort((x, y) => k * (sq(x) - sq(y))).concat(a.filter(x => !isBeauty(x)).sort((x, y) => k * (sq(x) - sq(y))));
      const first = c.order === 'enabled';
      return a.filter(s => !!s.enabled === first).sort((x, y) => k * (sq(x) - sq(y))).concat(a.filter(s => !!s.enabled !== first).sort((x, y) => k * (sq(x) - sq(y))));
    };
    const rootS = orderS(trees.filter(n => n.type !== 'folder' && matchFilter(n, c.filter)));
    let ri = 0; const out = [];
    for (const n of trees) {
      if (n.type !== 'folder') { const s = rootS[ri++]; if (s) out.push(s); continue; }
      const kids = orderS(n.scripts.filter(s => matchFilter(s, c.filter)));
      if (c.filter === 'all' || kids.length) out.push({ ...n, scripts: kids });
    }
    while (ri < rootS.length) out.push(rootS[ri++]);
    return out;
  }
  const isBeautyFilter = f => f === 'beauty' || f === 'beauty_on' || f === 'beauty_off';
  const toggleBeautyFilter = which => {
    const cur = S.vm[which].filter;
    vmSet(which, { filter: isBeautyFilter(cur) ? 'all' : 'beauty' });
  };
  const cycleStatusFilter = which => {
    const cur = S.vm[which].filter;
    const mode = S.beautyFilterMode === 'stay_beauty' ? 'stay_beauty' : 'exit_on_all';
    if (isBeautyFilter(cur)) {
      if (mode === 'stay_beauty') {
        vmSet(which, { filter: cur === 'beauty_on' ? 'beauty_off' : 'beauty_on' });
      } else {
        vmSet(which, { filter: cur === 'beauty' ? 'beauty_on' : cur === 'beauty_on' ? 'beauty_off' : 'all' });
      }
      return;
    }
    vmSet(which, { filter: cur === 'all' ? 'on' : cur === 'on' ? 'off' : 'all' });
  };
  function vmSet(which, patch) {
    Object.assign(S.vm[which], patch);
    if (S.vmSync && patch.filter) S.vm[which === 'main' ? 'quick' : 'main'].filter = patch.filter;
    save(); paintVm(); render(); renderQuick(); paintQuickBar();
  }
  function paintVm() {
    const c = S.vm.main;
    if (el.beautyBtn) {
      const on = isBeautyFilter(c.filter);
      el.beautyBtn.classList.toggle('on', on);
      el.beautyBtn.textContent = '';
      el.beautyBtn.append(h('i', { class: 'fa-solid fa-wand-magic-sparkles' }), h('span', {}, on ? '仅美化 ✓' : '仅美化'));
    }
    if (el.vmBtn) {
      const label = (c.filter === 'on' || c.filter === 'beauty_on') ? '已开启' : (c.filter === 'off' || c.filter === 'beauty_off') ? '已禁用' : (c.filter === 'all' || c.filter === 'beauty') ? '全部' : ((VM_FILTER.find(x => x[0] === c.filter) || VM_FILTER[0])[1]);
      const ic = (c.filter === 'on' || c.filter === 'beauty_on') ? 'fa-toggle-on' : (c.filter === 'off' || c.filter === 'beauty_off') ? 'fa-toggle-off' : 'fa-eye';
      el.vmBtn.textContent = '';
      el.vmBtn.append(h('i', { class: 'fa-solid ' + ic }), h('span', {}, label));
      el.vmBtn.classList.toggle('on', c.filter === 'on' || c.filter === 'off' || c.filter === 'beauty_on' || c.filter === 'beauty_off');
    }
    if (el.vmDir) {
      el.vmDir.textContent = '';
      el.vmDir.append(h('i', { class: 'fa-solid ' + (c.dir === 'desc' ? 'fa-arrow-up-9-1' : 'fa-arrow-down-1-9') }), h('span', {}, c.dir === 'desc' ? '倒序' : '正序'));
      el.vmDir.classList.toggle('on', c.dir === 'desc');
    }
    if (el.vmCfg) { el.vmCfg.textContent = ''; el.vmCfg.append(svgI(GEAR), h('span', {}, '视图')); }
  }
  function dlgVm(which) {
    const box = h('div');
    const draw = () => {
      const c = S.vm[which]; box.textContent = '';
      box.append(
        lbl('筛选模式'),
        h('div', { class: 'rxmgr-seg rxmgr-seg-auto' }, VM_FILTER.map(([v, t]) => h('button', { type: 'button', class: 'rxmgr-b' + (c.filter === v ? ' on' : ''), onclick: () => { vmSet(which, { filter: v }); draw(); } }, t))),
        lbl('排序'),
        seg([['native', '原顺序'], ['beauty', '美化在前'], ['enabled', '启用在前'], ['disabled', '禁用在前']], c.order, v => { vmSet(which, { order: v }); draw(); }),
        lbl('方向'),
        seg([['asc', '正序'], ['desc', '倒序']], c.dir, v => { vmSet(which, { dir: v }); draw(); }),
        h('div', { class: 'rxmgr-meta', style: 'margin-top:8px;line-height:1.6' }, '提示：在「仅美化」筛选下，可一键切换状态栏、思维链美化等仅影响显示的替换项目；开启「美化实时切换」后，开关会立即推送到酒馆，其他修改仍需点「总保存」。')
      );
    };
    draw();
    modal(which === 'main' ? '列表视图 · 主面板' : '列表视图 · 快捷面板', box, [
      { text: '恢复默认', fn: () => { vmSet(which, VMD()); draw(); return false; } },
      { text: '完成', cls: 'pri' },
    ], { wide: true });
  }

  // ---------- 拖拽 ----------
  function startDrag(ev, id, rowEl) {
    if (q.trim()) return toast('搜索时不能拖动，请先清空搜索');
    if (moveLock) return toast('筛选/倒序视图下不能拖动，请先切回「全部 · 原顺序 · 正序」', true);
    ev.preventDefault(); const hd = ev.currentTarget; try { hd.setPointerCapture(ev.pointerId); } catch {}
    dragging = true;
    const dn = locate(trees, id).node, multi = sel.size > 1 && sel.has(id) && dn.type !== 'folder';
    const ghost = rowEl.cloneNode(true);
    ghost.className = 'rxmgr-row rxmgr-ghost';
    ghost.style.width = rowEl.offsetWidth + 'px';
    ghost.style.left = el.list.getBoundingClientRect().left + 'px';
    ghost.style.top = (ev.clientY - 20) + 'px';
    if (multi) ghost.append(h('span', { class: 'rxmgr-bd a' }, `×${sel.size}`));
    el.root.append(ghost); rowEl.classList.add('dragging');
    let spec = null, mark = null, speed = 0;
    const iv = setInterval(() => { if (speed) el.list.scrollTop += speed; }, 16);
    const clearMark = () => { mark && mark.classList.remove('dbef', 'daft', 'din'); mark = null; spec = null; };
    const mv = e => {
      ghost.style.top = (e.clientY - 20) + 'px';
      const lr = el.list.getBoundingClientRect(); speed = e.clientY < lr.top + 50 ? -12 : e.clientY > lr.bottom - 50 ? 12 : 0;
      clearMark();
      const t = D.elementFromPoint(e.clientX, e.clientY)?.closest?.('.rxmgr-row[data-id]');
      if (!t || !el.list.contains(t)) return;
      const tid = t.dataset.id; if (tid === id || (multi && sel.has(tid))) return;
      const r = t.getBoundingClientRect(), rel = (e.clientY - r.top) / r.height, tn = locate(trees, tid); if (!tn) return;
      let s, m = t;
      if (dn.type === 'folder') { const base = tn.parent || tn.node; if (base.id === id) return; s = { id: base.id, pos: rel < .5 ? 'before' : 'after' }; m = el.list.querySelector(`[data-id="${base.id}"]`) || t; }
      else if (tn.node.type === 'folder') { const op = !!S.open[tid]; s = rel < .25 ? { id: tid, pos: 'before' } : rel > .75 ? { id: tid, pos: op ? 'infirst' : 'after' } : { id: tid, pos: 'in' }; }
      else s = { id: tid, pos: rel < .5 ? 'before' : 'after' };
      spec = s; mark = m; m.classList.add(s.pos === 'before' ? 'dbef' : s.pos === 'after' ? 'daft' : 'din');
    };
    const up = ev => {
      clearInterval(iv); hd.removeEventListener('pointermove', mv); hd.removeEventListener('pointerup', up); hd.removeEventListener('pointercancel', up); hd.removeEventListener('lostpointercapture', up);
      ghost.remove(); rowEl.classList.remove('dragging'); const sp = spec; clearMark(); dragging = false;
      if (sp && ev?.type !== 'pointercancel') stage(t => { const ids = multi ? selIds() : [id]; if (moveMany(t, ids, sp) === false) return false; if (multi) ids.forEach(i => sel.delete(i)); return '已调整位置（点「总保存」生效）'; });
    };
    hd.addEventListener('pointermove', mv); hd.addEventListener('pointerup', up); hd.addEventListener('pointercancel', up); hd.addEventListener('lostpointercapture', up);
  }

  // ---------- 渲染 ----------
  const handle = (id, getRow) => h('span', { class: 'rxmgr-hdl', onpointerdown: e => startDrag(e, id, getRow()) }, '☰');
  const hdl = (id, g) => moveLock || S.drag === false ? null : handle(id, g);
  const pinned = k => !!(S.expand || S.pin?.[k]);
  const trayItems = new Map();
  function makeTray(id) {
    return h('div', { class: 'rxmgr-tray on', 'data-tray': id }, h('div', { class: 'rxmgr-tray-in' }, h('div', { class: 'rxmgr-tray-bar' }, trayItems.get(id).map(([text, icon, fn, c, off]) => h('button', { class: 'rxmgr-b ' + (c || ''), disabled: off, onclick: fn }, [h('i', { class: 'fa-solid ' + icon }), text])))));
  }
  function closeTrays() {
    el.list?.querySelectorAll('.rxmgr-tray[data-tray]').forEach(t => t.remove());
    el.list?.querySelectorAll('.rxmgr-more.on').forEach(b => b.classList.remove('on'));
  }
  function toggleTray(id, button) {
    const was = menuId === id; menuId = was ? '' : id;
    closeTrays();
    if (was) return softIn(nextRows(button.closest('.rxmgr-row')));
    const t = makeTray(id);
    button.closest('.rxmgr-row')?.after(t);
    softIn([t]);
    button.classList.add('on');
  }
  function rowTools(id, first, last, edit, del, noDel = false) {
    const out = [], more = [];
    if (!moveLock) {
      if (pinned('arrows')) {
        out.push(h('button', { class: 'rxmgr-ar2', disabled: first, onclick: () => shift(id, -1) }, h('i', { class: 'fa-solid fa-arrow-up' })));
        out.push(h('button', { class: 'rxmgr-ar2', disabled: last, onclick: () => shift(id, 1) }, h('i', { class: 'fa-solid fa-arrow-down' })));
      } else more.push(['上移', 'fa-arrow-up', () => shift(id, -1), '', first], ['下移', 'fa-arrow-down', () => shift(id, 1), '', last]);
    }
    if (pinned('edit')) out.push(h('button', { class: 'rxmgr-ar2', title: '编辑', onclick: edit }, penI())); else more.push(['编辑', 'fa-pen', edit]);
    if (pinned('del')) out.push(h('button', { class: 'rxmgr-ar2 dng', title: '删除', disabled: noDel, onclick: del }, trashI())); else more.push(['删除', 'fa-trash', del, 'dng', noDel]);
    if (more.length) { trayItems.set(id, more); out.push(h('button', { class: 'rxmgr-ar2 rxmgr-more' + (menuId === id ? ' on' : ''), title: '更多', onclick: e => toggleTray(id, e.currentTarget) }, '⋯')); }
    else trayItems.delete(id);
    return out;
  }

  function row(s, sub, idx, len, isRoot) {
    const kind = regexKind(s), km = KIND_META[kind], isDirty = dirtyInfo.dirtyIds.has(s.id);
    let r;
    r = h('div', { class: 'rxmgr-row' + (sub ? ' sub' : '') + (s.enabled ? '' : ' off') + (isDirty ? ' is-dirty' : ''), 'data-id': s.id }, [
      hdl(s.id, () => r),
      h('input', { type: 'checkbox', class: 'rxmgr-ck', checked: sel.has(s.id), onchange: e => handleCheck(s.id, e.target.checked) }),
      h('div', { class: 'rxmgr-nm', onclick: e => { if (!e.target.closest('button,input,.rxmgr-bd')) dlgEdit(s.id); } }, [
        h('div', { class: 'n' }, hlNodes(regexName(s), q)),
        h('div', { class: 'rxmgr-meta' }, [
          h('span', { class: 'rxmgr-bd ' + km.cls, title: km.tip }, km.text),
          isDirty && h('span', { class: 'rxmgr-bd staged' }, '待保存'),
        ]),
      ]),
      ...rowTools(s.id, isRoot && idx === 0, isRoot && idx === len - 1, () => dlgEdit(s.id), () => delIds([s.id])),
      h('input', { type: 'checkbox', class: 'rxmgr-sw', checked: !!s.enabled, onchange: e => toggleRegexSwitch(s.id, e.target.checked) }),
    ]);
    mainRowById.set(s.id, r);
    return r;
  }

  function syncFolderRefraction(list) {
    if (!list || S.material === 'classic' || S.material === 'inherit' || S.glassEdge === false || S.glassEdgeStyle === 'full') return;
    const rows = Array.from(list.querySelectorAll('.rxmgr-row.fd'));
    const mode = S.glassEdgeReflect;
    const ownColors = rows.map(row => row.style.getPropertyValue('--rxmgr-row-accent').trim() || '#ffffff');
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i], own = ownColors[i];
      r.style.setProperty('--rxmgr-upper-accent', i > 0 ? ownColors[i - 1] : '#ffffff');
      r.style.setProperty('--rxmgr-lower-accent', i + 1 < rows.length ? ownColors[i + 1] : '#ffffff');
      if (mode === 'default') { r.style.removeProperty('--rxmgr-reflect-color'); r.style.removeProperty('--rxmgr-folder-reflect-accent'); continue; }
      const upper = mode === 'white' ? '#ffffff' : mode === 'self' ? own : (i > 0 ? ownColors[i - 1] : '#ffffff');
      const lower = mode === 'white' ? '#ffffff' : mode === 'self' ? own : (i + 1 < rows.length ? ownColors[i + 1] : '#ffffff');
      r.style.setProperty('--rxmgr-reflect-color', upper);
      r.style.setProperty('--rxmgr-folder-reflect-accent', lower);
    }
  }

  // 分帧铺列表：首屏同步画出，剩余的从下一帧起每帧补一批；期间再次渲染会取消上一次未完成的补画。
  // 几百条正则时不再「点一下卡一两秒」。jobs 是一串「生成一行 DOM」的函数。
  const listPaint = new WeakMap();
  function paintList(listEl, jobs, st, onFirst, onDone) {
    const token = {}; listPaint.set(listEl, token);
    listEl.textContent = '';
    listEl._painting = true;
    let i = 0;
    const flush = n => {
      const frag = D.createDocumentFragment();
      for (; i < jobs.length && n > 0; i++, n--) { const node = jobs[i](); if (node) frag.append(node); }
      listEl.append(frag);
    };
    flush(Math.max(36, Math.ceil(((st || 0) + (listEl.clientHeight || 700) * 1.5) / 30)));
    if (st) listEl.scrollTop = st;
    if (onFirst) onFirst();
    if (i >= jobs.length) { listEl._painting = false; if (onDone) onDone(); return; }
    const step = () => {
      if (listPaint.get(listEl) !== token) return;
      flush(90);
      if (i < jobs.length) P.requestAnimationFrame(step); else { listEl._painting = false; if (onDone) onDone(); }
    };
    P.requestAnimationFrame(step);
  }

  // 文件夹开合只增删它自己的子行，不重画整张列表
  // 原生 CSS 淡入；从 0.4 起步，玻璃背景上不会露出空白
  const softIn = nodes => nodes.slice(0, 16).forEach(n => { n.classList.remove('stm-in'); n.classList.add('stm-in'); n.addEventListener('animationend', () => n.classList.remove('stm-in'), { once: true }); });
  const nextRows = node => { const out = []; for (let n = node?.nextElementSibling; n && out.length < 16; n = n.nextElementSibling) out.push(n); return out; };
  function foldInPlace(id) {
    const head = mainRowById.get(id), vc = S.vm.main;
    if (!head?.isConnected || el.list._painting || q.trim()) return false;
    const node = (vmActive(vc) ? viewTreesFor(vc) : trees).find(x => x.id === id);
    if (!node) return false;
    const opening = !S.open[id], top = head.getBoundingClientRect().top;
    menuId = ''; closeTrays();
    const setOpen = (row, on) => {
      S.open[row.dataset.id] = on;
      const chev = row.querySelector('.rxmgr-chev');
      chev?.replaceChildren(folderChevron(on));
      chev?.setAttribute('aria-label', on ? '收起文件夹' : '展开文件夹');
    };
    const removeSubs = row => { while (row.nextElementSibling?.matches('.rxmgr-row.sub')) { const n = row.nextElementSibling; mainRowById.delete(n.dataset.id); n.remove(); } };
    if (S.accordion && opening) {
      el.list.querySelectorAll('.rxmgr-row.fd[data-id]').forEach(row => { if (row !== head && S.open[row.dataset.id]) { removeSubs(row); setOpen(row, false); } });
      S.open = {};
    }
    setOpen(head, opening);
    let added = [];
    if (opening) {
      added = node.scripts.map((item, k) => row(item, true, k, node.scripts.length, false));
      head.after(...added);
    } else removeSubs(head);
    el.list.scrollTop += head.getBoundingClientRect().top - top;
    softIn(opening ? added : nextRows(head));
    save(); syncFolderRefraction(el.list); syncExpandBtns(); if (el.stuck) updStuck();
    return true;
  }

  function render() {
    if (!el.list) return;
    if (quickOn()) return renderQuick();
    if (!el.root.classList.contains('on')) return; // 面板没打开时不白白重建列表（open() 会自己渲染）
    mainRowById.clear();
    const vc = S.vm.main;
    moveLock = viewOrderMismatch(vc) || vc.filter !== 'all';
    const vt = vmActive(vc) ? viewTreesFor(vc) : trees;
    const st = el.list.scrollTop, qq = q.trim().toLowerCase();
    const jobs = []; matchIds = [];
    let beautyCount = 0;
    for (const n of trees) { if (n.type === 'folder') { for (const x of n.scripts) if (isBeauty(x)) beautyCount++; } else if (isBeauty(n)) beautyCount++; }
    el.cnt.textContent = `${regexCount} 条正则 · ${beautyCount} 条美化`;

    for (let i = 0; i < vt.length; i++) {
      const n = vt[i];
      if (n.type === 'folder') {
        const f = n, fm = !qq || (f.name || '').toLowerCase().includes(qq);
        const open = qq ? true : !!S.open[f.id];
        const kids = []; let selectedCount = 0;
        for (let k = 0; k < f.scripts.length; k++) {
          const item = f.scripts[k];
          if (sel.has(item.id)) selectedCount++;
          if (fm || rowVisible(item, qq, 'all')) { matchIds.push(item.id); if (open) kids.push([item, k]); }
        }
        if (qq && !fm && !kids.length) continue;
        const tg = () => { if (foldInPlace(f.id)) return; const was = !!S.open[f.id]; if (S.accordion && !was) S.open = {}; S.open[f.id] = !was; save(); render(); };
        jobs.push(() => {
          let r;
          r = h('div', { class: 'rxmgr-row fd' + (f.enabled === false ? ' off' : ''), 'data-id': f.id, style: okColor(f.color) ? `--rxmgr-row-accent:${f.color}` : '' }, [
            hdl(f.id, () => r),
            h('input', { type: 'checkbox', class: 'rxmgr-ck', checked: f.scripts.length ? selectedCount === f.scripts.length : sel.has(f.id), indeterminate: selectedCount > 0 && selectedCount < f.scripts.length, onchange: e => { (f.scripts.length ? f.scripts.map(x => x.id) : [f.id]).forEach(id => e.target.checked ? sel.add(id) : sel.delete(id)); refreshSel(); } }),
            h('button', { class: 'rxmgr-chev', onclick: tg, 'aria-label': open ? '收起' : '展开' }, folderChevron(open)),
            h('div', { class: 'rxmgr-nm', onclick: tg }, [h('div', { class: 'n' }, [fIcon(f), ' ', ...hlNodes(f.name || '', q)]), h('div', { class: 'rxmgr-meta' }, `${f.scripts.length} 条正则`)]),
            ...rowTools(f.id, i === 0, i === vt.length - 1, () => dlgFolder(f.id), () => dlgDelFolder(f.id), f.id === DEFAULT_GROUP_ID),
            h('input', { type: 'checkbox', class: 'rxmgr-sw', title: '分组总开关（含非显示项时仅暂存）', checked: f.scripts.length ? f.scripts.some(x => !!x.enabled) : f.enabled !== false, onchange: e => toggleFolderSwitch(f.id, e.target.checked) }),
            h('span', { class: 'rxmgr-folder-arc-layer', 'aria-hidden': 'true' }),
          ]);
          mainRowById.set(f.id, r);
          return r;
        });
        for (const [item, k] of kids) jobs.push(() => row(item, true, k, f.scripts.length, false));
      } else if (rowVisible(n, qq, 'all')) {
        matchIds.push(n.id);
        jobs.push(() => row(n, false, i, vt.length, true));
      }
    }
    if (loadFail) jobs.push(() => h('div', { class: 'rxmgr-empty' }, btn('重试读取', () => { load(); render(); }, 'pri')));
    else if (!jobs.length) jobs.push(() => h('div', { class: 'rxmgr-empty' }, vc.filter === 'beauty' ? '当前范围没有美化正则（仅影响显示）' : qq ? '没有匹配的正则' : '这里还没有正则'));
    paintList(el.list, jobs, st, () => {
      mainDomValid = true;
      syncFolderRefraction(el.list);
      updBar();
      syncDirtyUI();
      syncExpandBtns();
      if (el.stuck) { el.stuck.dataset.id = ''; updStuck(); }
    }, () => {
      syncFolderRefraction(el.list);
      const openRow = menuId && trayItems.has(menuId) && mainRowById.get(menuId);
      if (openRow) { if (!el.list.querySelector('.rxmgr-tray[data-tray]')) openRow.after(makeTray(menuId)); } else menuId = '';
      updStuck();
    });
    // 首屏阶段若托盘所在行已经出现，立即补上，避免闪一下
    const early = menuId && trayItems.has(menuId) && mainRowById.get(menuId);
    if (early && !el.list.querySelector('.rxmgr-tray[data-tray]')) early.after(makeTray(menuId));
  }

  // ---------- 底部栏与标签栏 ----------
  const anyFolderOpen = () => trees.some(n => n.type === 'folder' && !!S.open[n.id]);
  const expandLabel = () => anyFolderOpen() ? '收起全部' : '展开全部';
  const expandIcon = () => anyFolderOpen() ? 'fa-angles-up' : 'fa-angles-down';
  function syncExpandBtns() {
    const label = expandLabel(), ic = expandIcon();
    for (const root of [el.root, el.quick]) {
      root?.querySelectorAll('[data-k="expand"]').forEach(b => {
        const sp = b.querySelector('span'), icon = b.querySelector('i');
        if (sp) sp.textContent = label; else b.textContent = label;
        if (icon) icon.className = 'fa-solid ' + ic;
      });
    }
  }
  function toggleAllFolders() {
    if (anyFolderOpen()) S.open = {};
    else trees.forEach(n => { if (n.type === 'folder') S.open[n.id] = true; });
    save(); syncExpandBtns(); render(); renderQuick(); paintQuickBar();
  }
  function rxFlatItems() {
    const out = [];
    trees.forEach(n => {
      if (n.type === 'folder') n.scripts.forEach(s => out.push({ item: s, folder: n }));
      else out.push({ item: n, folder: null });
    });
    return out;
  }
  function rxHashStr(s, hVal = 0x811c9dc5) {
    for (let i = 0; i < s.length; i++) {
      hVal ^= s.charCodeAt(i);
      hVal = Math.imul(hVal, 0x01000193);
    }
    return hVal >>> 0;
  }
  function dlgRxDup() {
    const all = rxFlatItems();
    const byName = new Map(), byLen = new Map();
    all.forEach(({ item, folder }) => {
      const nm = (regexName(item) || '').trim().toLowerCase();
      if (nm) {
        let arr = byName.get(nm);
        if (!arr) { arr = []; byName.set(nm, arr); }
        arr.push({ item, folder });
      }
      const f = String(item.find_regex ?? item.findRegex ?? '');
      const r = String(item.replace_string ?? item.replaceString ?? '');
      if (f.length || r.length) {
        const lk = `${f.length}:${r.length}`;
        let bucket = byLen.get(lk);
        if (!bucket) { bucket = []; byLen.set(lk, bucket); }
        bucket.push({ item, folder, f, r });
      }
    });
    const dupNames = [...byName.entries()].filter(([, arr]) => arr.length > 1);
    const dupBodies = [];
    for (const bucket of byLen.values()) {
      if (bucket.length < 2) continue;
      const byHash = new Map();
      for (const e of bucket) {
        const hk = rxHashStr(e.r, rxHashStr('|', rxHashStr(e.f)));
        let list = byHash.get(hk);
        if (!list) { list = []; byHash.set(hk, list); }
        list.push(e);
      }
      for (const list of byHash.values()) {
        if (list.length < 2) continue;
        const used = new Array(list.length).fill(false);
        for (let i = 0; i < list.length; i++) {
          if (used[i]) continue;
          const group = [list[i]];
          used[i] = true;
          for (let j = i + 1; j < list.length; j++) {
            if (!used[j] && list[j].f === list[i].f && list[j].r === list[i].r) {
              group.push(list[j]);
              used[j] = true;
            }
          }
          if (group.length > 1) dupBodies.push([null, group]);
        }
      }
    }
    const MAX_SHOW = 50;
    const body = h('div');
    if (!dupNames.length && !dupBodies.length) {
      body.append(h('div', { class: 'rxmgr-empty' }, '未发现重复名称或完全相同的正则条目。'));
    } else {
      const renderGroup = (title, groups) => {
        if (!groups.length) return;
        body.append(lbl(title));
        const wrap = h('div');
        const paintSlice = (from, to) => {
          for (let idx = from; idx < Math.min(to, groups.length); idx++) {
            const arr = groups[idx][1];
            const box = h('div', { style: 'padding:6px 8px;margin-bottom:6px;border-radius:10px;border:1px solid rgba(128,128,128,.22);background:rgba(128,128,128,.06)' });
            arr.forEach(({ item, folder }) => {
              const rowEl = h('div', { style: 'display:flex;align-items:center;gap:6px;padding:3px 0' }, [
                h('div', { style: 'flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:12.5px' }, `${regexName(item)}${folder ? `（${folder.name}）` : ''}`),
                h('button', { type: 'button', class: 'rxmgr-b', style: 'padding:3px 8px;font-size:11.5px', onclick: () => dlgEdit(item.id) }, '编辑'),
                h('button', { type: 'button', class: 'rxmgr-b dng', style: 'padding:3px 8px;font-size:11.5px', onclick: async () => { await delIds([item.id]); if (!locate(trees, item.id)) { rowEl.remove(); if (box.children.length < 2) box.remove(); } } }, '删除'),
              ]);
              box.append(rowEl);
            });
            wrap.append(box);
          }
        };
        paintSlice(0, MAX_SHOW);
        body.append(wrap);
        if (groups.length > MAX_SHOW) {
          let shown = MAX_SHOW;
          const more = h('button', {
            type: 'button', class: 'rxmgr-b', style: 'width:100%;margin:2px 0 8px',
            onclick: () => {
              const nextTo = Math.min(shown + MAX_SHOW, groups.length);
              paintSlice(shown, nextTo);
              shown = nextTo;
              if (shown >= groups.length) more.remove();
              else more.textContent = `展开其余 ${groups.length - shown} 组`;
            },
          }, `展开其余 ${groups.length - shown} 组`);
          body.append(more);
        }
      };
      renderGroup(`同名正则（${dupNames.length} 组）`, dupNames);
      renderGroup(`规则与替换完全相同（${dupBodies.length} 组）`, dupBodies);
    }
    modal('重复检测（正则）', body, [{ text: '关闭', cls: 'pri' }], { wide: true, tall: true });
  }
  function dlgRxSort() {
    let dir = 'asc', target = 'all';
    const box = h('div');
    const draw = () => {
      box.textContent = '';
      box.append(
        lbl('排序范围'),
        seg([['all', '全部（含分组内）'], ['folders', '仅分组名称'], ['items', '仅各分组内条目']], target, v => { target = v; draw(); }),
        lbl('排序方向'),
        seg([['asc', '名称 A → Z'], ['desc', '名称 Z → A']], dir, v => { dir = v; draw(); }),
        h('div', { class: 'rxmgr-meta', style: 'margin-top:8px;line-height:1.5' }, '排序结果会先暂存在草稿中，可随时点「撤销」回退，确认无误后再点「总保存」。'),
      );
    };
    draw();
    modal('按名称整理（正则）', box, [
      { text: '取消' },
      { text: '执行整理', cls: 'pri', fn: () => {
        const cmp = (a, b) => {
          const r = String(a).localeCompare(String(b), 'zh-Hans-CN', { numeric: true, sensitivity: 'base' });
          return dir === 'desc' ? -r : r;
        };
        stage(next => {
          if (target === 'all' || target === 'items') {
            next.forEach(n => { if (n.type === 'folder') n.scripts.sort((a, b) => cmp(regexName(a), regexName(b))); });
          }
          if (target === 'all' || target === 'folders') {
            const fds = next.filter(n => n.type === 'folder').sort((a, b) => cmp(a.name || '', b.name || ''));
            const loose = next.filter(n => n.type !== 'folder');
            if (target === 'all') loose.sort((a, b) => cmp(regexName(a), regexName(b)));
            next.length = 0; next.push(...fds, ...loose);
          }
        }, '已按名称整理（草稿中）');
      } },
    ], { wide: true });
  }
  function dlgRxSortView() {
    const all = rxFlatItems();
    const box = h('div');
    if (!all.length) {
      box.append(h('div', { class: 'rxmgr-empty' }, '当前范围暂无正则。'));
    } else {
      all.forEach(({ item, folder }, idx) => {
        const on = !item.disabled;
        box.append(h('div', { style: 'display:flex;align-items:center;gap:8px;padding:6px 4px;border-bottom:1px solid rgba(128,128,128,.16);font-size:12.5px' }, [
          h('span', { class: 'rxmgr-meta', style: 'min-width:26px;text-align:right' }, `${idx + 1}.`),
          h('span', { style: 'flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap' }, `${regexName(item)}${folder ? ` · ${folder.name}` : ''}`),
          h('span', { class: 'rxmgr-meta', style: on ? 'color:var(--rxmgr-acc)' : 'opacity:.55' }, on ? '启用' : '禁用'),
        ]));
      });
    }
    modal(`排序查看（只读 · 共 ${all.length} 条）`, box, [{ text: '关闭', cls: 'pri' }], { wide: true, tall: true });
  }
  function rxActionMeta(key, live) {
    const go = fn => live ? fn : null;
    const expandTxt = live ? (anyFolderOpen() ? '收起全部' : '展开全部') : '展开/收起全部';
    switch (key) {
      case 'new': return ['新建正则', 'fa-plus', go(() => dlgEdit(null)), 'pri'];
      case 'import': return ['导入', 'fa-file-import', go(pickImportFiles), 'pri'];
      case 'selExpand': return ['全选展开内容', 'fa-check-double', go(selectOpenFolderContents), ''];
      case 'range': return [live && rangePick ? '取消区间选择' : '区间全选', 'fa-arrows-left-right', go(toggleRangePick), ''];
      case 'select': return ['全选', 'fa-check-double', go(() => { matchIds.forEach(i => sel.add(i)); refreshSel(); }), ''];
      case 'folder': return ['新建分组', 'fa-folder-plus', go(() => dlgFolder(null)), ''];
      case 'duplicate': return ['重复检测', 'fa-clone', go(dlgRxDup), ''];
      case 'organize': return ['按名称整理', 'fa-arrow-down-a-z', go(dlgRxSort), ''];
      case 'sortView': return ['排序查看', 'fa-arrow-down-wide-short', go(dlgRxSortView), ''];
      case 'expand': return [expandTxt, 'fa-angles-down', go(toggleAllFolders), ''];
      case 'save': return ['总保存', 'fa-floppy-disk', go(() => saveAll(false)), dirtyInfo.count > 0 ? 'pri' : ''];
      case 'undo': return ['撤销', 'fa-rotate-left', go(doUndo), ''];
      case 'export': return ['导出全部', 'fa-file-export', go(exportAll), ''];
      case 'discard': return ['放弃改动', 'fa-arrows-rotate', go(discardAll), 'dng'];
      case 'syncBox': return ['同步柏宝箱', 'fa-rotate', go(syncBaiBaiGroups), ''];
      case 'detectBox': return ['检测分组', 'fa-magnifying-glass', go(dlgDetectGroups), ''];
      default: return null;
    }
  }
  function rxSbButton(key, live) {
    if (key === 'range' && live && el.rangeBtn) {
      el.rangeBtn.textContent = rangePick ? '取消区间选择' : '区间全选';
      el.rangeBtn.dataset.k = 'range';
      return el.rangeBtn;
    }
    const meta = rxActionMeta(key, live);
    if (!meta) return null;
    const b = btn(meta[0], meta[2], meta[3]);
    b.dataset.k = key;
    return b;
  }
  function updBar() {
    if (!el.sb) return;
    updBar._mode = sel.size ? 1 : 0;
    el.sb.textContent = ''; el.sb.style.display = 'flex';
    el.sb.classList.toggle('is-float', S.sbStyle !== 'dock');
    el.sb.classList.toggle('is-wide', S.sbStyle === 'wide');
    if (!sel.size) {
      const ks = orderedRxKeys(RX_SB_ITEMS.map(x => x[0]), S.sbOrder, !!S.sbSortOn).filter(k => rxSbBar().includes(k));
      const items = ks.filter(k => k !== 'discard' || dirtyInfo.count > 0).map(k => rxSbButton(k, true)).filter(Boolean);
      if (dirtyInfo.count > 0 && !ks.includes('discard')) items.push(rxSbButton('discard', true));
      const box = h('div', { class: 'rxmgr-sbbox' + (S.sbOverflowScroll !== false ? '' : ' wrap') }, items);
      el.sb.append(h('div', { class: 'rxmgr-sbr' + (S.sbOverflowScroll !== false ? ' nowrap' : '') }, [
        h('b', {}, '已选 0'),
        h('div', { class: 'rxmgr-sbscroll' }, box),
      ]));
      rxWatchFade(box); rxQueueFade(box);
    } else {
      el.sb.append(h('div', { class: 'rxmgr-sbr selected' }, [
        h('b', { class: 'rxmgr-selcnt' }, `已选 ${sel.size}`),
        btn('全选', () => { matchIds.forEach(i => sel.add(i)); refreshSel(); }),
        btn('反选', () => { matchIds.forEach(i => sel.has(i) ? sel.delete(i) : sel.add(i)); refreshSel(); }),
        btn('清除', () => { sel.clear(); refreshSel(); }),
      ]));
      el.sb.append(h('div', { class: 'rxmgr-sbr' }, [
        btn('移动到分组', dlgMove, 'pri'),
        btn('暂存启用', () => setEn(true)),
        btn('暂存禁用', () => setEn(false)),
        btn('删除', () => delIds(selIds()), 'dng'),
        btn('更多 ⋯', e => { sbMore = !sbMore; e.currentTarget.classList.toggle('on', sbMore); extra.classList.toggle('on', sbMore); }, sbMore ? 'on' : ''),
      ]));
      const extra = h('div', { class: 'rxmgr-tray' + (sbMore ? ' on' : '') }, h('div', { class: 'rxmgr-tray-in' }, h('div', { class: 'rxmgr-sbr' }, [
        btn('置顶', () => pin(true)),
        btn('置底', () => pin(false)),
        btn('复制', copySel),
        btn('导出', exportSel),
      ])));
      el.sb.append(extra);
    }
    if (S.sbStyle !== 'dock') P.requestAnimationFrame(() => { if (el.list && el.sb) el.list.style.paddingBottom = Math.max(58, el.sb.offsetHeight + 18) + 'px'; });
    else if (el.list) el.list.style.paddingBottom = '';
  }

  async function switchScope(v) {
    if (v === S.scope) return;
    const d = calcDirty();
    if (d.count > 0) {
      const act = await new Promise(res => modal('切换范围', [
        h('div', { class: 'rxmgr-meta', style: 'line-height:1.7' }, `当前范围有 ${d.count} 项未保存的暂存改动，切换范围前要怎么处理？`),
      ], [
        { text: '取消', fn: () => res('cancel') },
        { text: '放弃改动并切换', cls: 'dng', fn: () => res('discard') },
        { text: '先总保存再切换', cls: 'pri', fn: () => res('save') },
      ], { wide: true }));
      if (act === 'cancel') return;
      if (act === 'save') { await saveAll(true); if (calcDirty().count > 0) return; }
    }
    S.scope = v; save(); rangePick = 0; rangeHead = '';
    load(); renderTabs(); render();
  }
  function renderTabs() {
    el.tabs.textContent = '';
    const track = h('div', { class: 'rxmgr-tab-track' });
    [['global', '全局'], ['preset', '预设'], ['character', '角色卡']].forEach(([v, t]) => track.append(h('button', { class: 'rxmgr-tab' + (S.scope === v ? ' on' : ''), onclick: () => switchScope(v) }, t)));
    el.tabs.append(track, h('span', { class: 'rxmgr-meta', style: 'margin-left:auto;align-self:center' }, el.cnt = h('span', {})));
  }

  // ---------- 主题 / 高亮 / 外观设置 ----------
  const themeIsDark = source => source === 'dark' ? true : source === 'light' ? false : source === 'device' ? deviceDark() : lum(P.getComputedStyle(D.body).color) > 0.5;
  const rgbOf = c => { const t = D.createElement('i'); t.style.cssText = 'display:none;color:' + c; D.body.append(t); const v = P.getComputedStyle(t).color; t.remove(); return (v.match(/[\d.]+/g) || [128, 128, 128]).slice(0, 3).map(Number); };
  const lumA = c => (0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]) / 255, chroma = c => (Math.max(...c) - Math.min(...c)) / 255;
  const mixC = (a, b, p) => a.map((v, i) => Math.round(v * (1 - p) + b[i] * p)), hex = c => '#' + c.map(v => v.toString(16).padStart(2, '0')).join('');
  function pickAccent(dark) {
    let best = null;
    if (S.theme === 'follow') {
      const cs = P.getComputedStyle(D.documentElement);
      for (const n of ['--SmartThemeQuoteColor', '--SmartThemeUnderlineColor', '--SmartThemeEmColor']) { const v = cs.getPropertyValue(n).trim(); if (!v) continue; const c = rgbOf(v); if (!best || chroma(c) > chroma(best) + 0.04) best = c; }
    }
    if (!best) best = (S.theme === 'light' || (S.theme === 'device' && !dark)) ? [116, 72, 224] : [167, 139, 250];
    if (!dark && lumA(best) > 0.72) best = mixC(best, [0, 0, 0], 0.5);
    if (dark && lumA(best) < 0.3) best = mixC(best, [255, 255, 255], 0.45);
    return best;
  }
  function pickTavernAccent(dark) {
    let best = null;
    try {
      const cs = P.getComputedStyle(D.documentElement);
      for (const n of ['--SmartThemeQuoteColor', '--SmartThemeUnderlineColor', '--SmartThemeEmColor']) {
        const v = cs.getPropertyValue(n).trim(); if (!v) continue;
        const c = rgbOf(v); if (c && (!best || chroma(c) > chroma(best) + 0.04)) best = c;
      }
    } catch {}
    if (!best) best = dark ? [167, 139, 250] : [116, 72, 224];
    if (!dark && lumA(best) > 0.72) best = mixC(best, [0, 0, 0], 0.5);
    if (dark && lumA(best) < 0.3) best = mixC(best, [255, 255, 255], 0.45);
    return best;
  }
  const wl = c => { const f = x => { x /= 255; return x <= .03928 ? x / 12.92 : Math.pow((x + .055) / 1.055, 2.4); }; return .2126 * f(c[0]) + .7152 * f(c[1]) + .0722 * f(c[2]); };
  const cr = (a, b) => { const x = wl(a), y = wl(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
  const mixRgb = (fg, a, bg) => fg.map((v, i) => Math.round(v * a + bg[i] * (1 - a)));
  function hlResolve(cfg, dark) {
    const base = dark ? [18, 18, 21] : [246, 246, 248], ink = dark ? [232, 232, 236] : [34, 34, 34];
    let rgb = null, op = dark ? HLD.night.opacity : HLD.day.opacity;
    if (cfg.mode === 'plugin') { try { rgb = pickAccent(dark).map(Math.round); } catch {} }
    else if (cfg.mode === 'theme') { try { rgb = pickTavernAccent(dark).map(Math.round); } catch {} }
    else if (cfg.mode === 'custom') { const c = dark ? cfg.night : cfg.day; rgb = rgbOf(c.color); op = Number(c.opacity) || op; }
    if (!rgb || rgb.length < 3 || rgb.some(v => !Number.isFinite(v))) { const d = dark ? HLD.night : HLD.day; rgb = rgbOf(d.color); op = d.opacity; }
    op = Math.max(25, Math.min(100, op));
    while (op < 100 && cr(mixRgb(rgb, op / 100, base), base) < 1.4) op += 5;
    const bg = mixRgb(rgb, op / 100, base);
    const fg = cr(bg, ink) >= 4.5 ? 'inherit' : (cr(bg, [17, 17, 17]) >= cr(bg, [255, 255, 255]) ? '#111' : '#fff');
    return { bg: `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${op / 100})`, fg, deco: cr(bg, base) < 1.4 ? 'underline' : 'none' };
  }
  function applyHl() {
    const r = hlResolve(S.hl, curDark);
    [el.root, el.quick].forEach(n => { if (!n) return; n.style.setProperty('--rxmgr-hl', r.bg); n.style.setProperty('--rxmgr-hl-fg', r.fg); n.style.setProperty('--rxmgr-hl-deco', r.deco); });
    if (typeof highlightPreviewRefresh === 'function') highlightPreviewRefresh();
  }
  function dlgHighlight() {
    const d = JSON.parse(JSON.stringify(S.hl)); let slot = curDark ? 'night' : 'day';
    const demo = h('div', { class: 'rxmgr-hl-demo' }), ctrl = h('div', { class: 'rxmgr-hl-ctrl' });
    const paint = () => {
      const dk = d.mode === 'custom' ? slot === 'night' : curDark, r = hlResolve(d, dk);
      demo.style.cssText = `--pb:${dk ? '#121215' : '#f6f6f8'};--pi:${dk ? '#e8e8ec' : '#222'};--hl:${r.bg};--hlf:${r.fg};--hld:${r.deco}`;
      demo.textContent = '';
      const mk = t => d.on ? h('mark', { class: 'rxmgr-hl-m' }, t) : h('b', {}, t);
      const themeLabel = S.theme === 'device' ? '设备' : S.theme === 'follow' ? '酒馆' : '独立';
      demo.append(h('div', {}, ['我的', mk('示例'), '正则']), h('div', {}, ['美化', mk('示例'), '分组']), h('div', { class: 'rxmgr-hl-cap' }, d.on ? (d.mode === 'custom' ? (slot === 'night' ? '夜间配色预览' : '日间配色预览') : `当前${themeLabel}${curDark ? '夜间' : '日间'}配色预览`) : '已关闭：搜索时不高亮'));
    };
    const drawCtrl = () => {
      ctrl.textContent = '';
      ctrl.append(swRow('开启搜索高亮', d.on, v => { d.on = v; drawCtrl(); paint(); }));
      if (!d.on) return;
      ctrl.append(lbl('颜色来源'), seg([['default', '明黄'], ['plugin', '插件主题'], ['theme', '酒馆主题'], ['custom', '自定义']], d.mode, v => { d.mode = v; drawCtrl(); paint(); }));
      if (d.mode === 'custom') {
        const c = d[slot];
        const cin = h('input', { type: 'color', class: 'rxmgr-color', value: /^#[0-9a-f]{6}$/i.test(c.color) ? c.color : '#ffe066' });
        const rg = h('input', { type: 'range', min: 25, max: 100, value: c.opacity, style: 'flex:1;accent-color:var(--rxmgr-acc)' }), rv = h('span', { class: 'rxmgr-meta', style: 'width:42px;text-align:right' }, c.opacity + '%');
        const setC = e => { d[slot].color = e.target.value; paint(); };
        cin.addEventListener('input', setC); cin.addEventListener('change', setC);
        rg.addEventListener('input', () => { d[slot].opacity = Number(rg.value); rv.textContent = rg.value + '%'; paint(); });
        ctrl.append(lbl('配色时段'), seg([['day', '日间'], ['night', '夜间']], slot, v => { slot = v; drawCtrl(); paint(); }),
          h('div', { class: 'rxmgr-gr', style: 'flex-wrap:nowrap' }, [h('span', { class: 'rxmgr-meta' }, '颜色'), cin, h('span', { class: 'rxmgr-meta', style: 'margin-left:6px' }, '浓淡'), rg, rv]));
      }
    };
    drawCtrl(); paint();
    highlightPreviewRefresh = paint;
    modal('搜索高亮设置', [demo, ctrl], [
      { text: '恢复默认', fn: () => { Object.assign(d, hlNorm(null)); drawCtrl(); paint(); return false; } }, { text: '取消' },
      { text: '应用', cls: 'pri', fn: () => { S.hl = hlNorm(d); save(); applyHl(); render(); renderQuick(); toast('搜索高亮已更新'); } }], { wide: true, onClose: () => { if (highlightPreviewRefresh === paint) highlightPreviewRefresh = null; } });
  }
  function hlNodes(text, query) {
    const k = String(query || '').trim().toLowerCase(); text = String(text ?? '');
    if (!k || !S.hl.on) return [text];
    const lo = text.toLowerCase(), out = []; let i = 0;
    for (;;) { const j = lo.indexOf(k, i); if (j < 0) { out.push(text.slice(i)); break; } if (j > i) out.push(text.slice(i, j)); out.push(h('mark', { class: 'rxmgr-mark' }, text.slice(j, j + k.length))); i = j + k.length; }
    return out;
  }
  function applySharedTheme(snap) {
    const st = snap || (window.__stmgr_sm?.getAppearanceState?.());
    const dark = st ? !!st.dark : themeIsDark(S.theme);
    const accHex = st?.acc || hex(pickAccent(dark));
    const knobHex = st?.knob || (lumA(pickAccent(dark)) > 0.6 ? '#26262b' : '#ffffff');
    const themeVal = st?.theme || S.theme;
    const matVal = st?.material || S.material || 'frosted';
    const ctlVal = st?.ctl || S.ctl;
    const fTheme = st?.folderRowTheme || S.folderRowTheme || 'tint';
    const fArc = st ? st.folderArcVisible !== false : S.folderArcVisible !== false;
    const qArc = st?.quickArc || 'follow';
    const swC = st ? st.swColor !== false : S.swColor !== false;
    const qSw = st?.quickSw || 'follow';
    const fOp = st?.folderRowOpacity ?? S.folderRowOpacity ?? 76;
    const poster = st ? !!st.posterTheme : !!S.posterTheme;
    const bds = st?.borders || S.borders;
    const gOp = st?.glassOpacity ?? S.glassOpacity ?? 82;
    const gBl = st?.glassBlur ?? S.glassBlur ?? 14;
    const gEdge = st ? st.glassEdge !== false : S.glassEdge !== false;
    const gStyle = st?.glassEdgeStyle || S.glassEdgeStyle || 'corner';
    const gRefl = st?.glassEdgeReflect || S.glassEdgeReflect || 'adjacent';
    const dRefl = st?.diffuseReflect || S.diffuseReflect || 'default';
    const dpLayer = (st?.diffusePanelLayer || S.diffusePanelLayer) === 'over' ? 'over' : 'under';
    const dpTL = st && typeof st.diffusePanelTL === 'boolean' ? st.diffusePanelTL : (S.diffusePanelTL === true);
    const dpBR = st && typeof st.diffusePanelBR === 'boolean' ? st.diffusePanelBR : (S.diffusePanelBR === true);
    const dbOp = Math.max(0, Math.min(100, Number(st?.diffuseBtnOpacity ?? S.diffuseBtnOpacity ?? 100)));
    const tabAcc = st && typeof st.tabAccent === 'boolean' ? st.tabAccent : (S.tabAccent !== false);
    const liqRef = st ? st.liquidRefract !== false : S.liquidRefract !== false;
    const _themeSig = JSON.stringify([dark, accHex, knobHex, themeVal, matVal, liqRef, ctlVal, fTheme, fArc, qArc, swC, qSw, tabAcc, fOp, poster, bds, gOp, gBl, gEdge, gStyle, gRefl, dRefl, dpLayer, dpTL, dpBR, dbOp, st?.listFontSize || fontSize]);
    if (_themeSig === lastAppliedThemeSig) return;
    lastAppliedThemeSig = _themeSig;
    [el.root, el.quick].forEach(r => {
      if (!r) return;
      r.dataset.theme = themeVal === 'device' ? (dark ? 'dark' : 'light') : themeVal;
      r.dataset.mode = dark ? 'dark' : 'light';
      r.dataset.ctl = ctlVal;
      r.dataset.material = matVal;
      r.dataset.liquidRefract = liqRef ? 'on' : 'off';
      r.dataset.folderRowTheme = fTheme;
      const arcOn = r === el.quick ? (qArc === 'on' || (qArc === 'follow' && fArc)) : fArc;
      r.dataset.folderArc = arcOn ? 'on' : 'off';
      const swOn = r === el.quick ? (qSw === 'on' || (qSw === 'follow' && swC)) : swC;
      r.dataset.swColor = swOn ? 'on' : 'off';
      r.dataset.tabAccent = tabAcc ? 'on' : 'off';
      r.dataset.poster = poster ? 'on' : 'off';
      r.dataset.bdPanel = bds.panel ? 'on' : 'off';
      r.dataset.bdFolder = bds.folder ? 'on' : 'off';
      r.dataset.bdRow = bds.row ? 'on' : 'off';
      r.dataset.bdBtn = bds.btn ? 'on' : 'off';
      r.style.setProperty('--rxmgr-base', poster && dark ? '#0f1014' : dark ? '#121215' : '#f6f6f8');
      r.style.setProperty('--rxmgr-acc', accHex);
      r.style.setProperty('--rxmgr-knob', knobHex);
      r.style.setProperty('--rxmgr-dim', String((gOp * 0.0033).toFixed(3)));
      r.style.setProperty('--rxmgr-glass-opacity', `${gOp}%`);
      r.style.setProperty('--rxmgr-glass-blur', `${gBl}px`);
      r.style.setProperty('--rxmgr-glass-main-blur', `${Math.round(gBl * .28)}px`);
      r.style.setProperty('--rxmgr-folder-solid-opacity', `${fOp}%`);
      r.style.setProperty('--rxmgr-folder-solid-off-opacity', `${Math.round(fOp * .36)}%`);
      r.dataset.glassEdge = anyBorder(bds) && gEdge ? 'on' : 'off';
      r.dataset.glassEdgeStyle = gStyle;
      r.dataset.glassReflect = gRefl;
      r.dataset.diffuseReflect = dRefl;
      r.dataset.diffusePanelLayer = dpLayer;
      r.dataset.diffusePanelTl = dpTL ? 'on' : 'off';
      r.dataset.diffusePanelBr = dpBR ? 'on' : 'off';
      r.style.setProperty('--rxmgr-diffuse-btn-op', String((dbOp / 100).toFixed(2)));
      if (st?.listFontSize) r.style.setProperty('--rxmgr-list-font', clampFontSize(st.listFontSize) + 'px');
    });
    curDark = dark;
    applyHl();
  }
  function applyTheme() { applySharedTheme(); }
  const applyListFontSize = v => [el.root, el.quick].forEach(r => r?.style.setProperty('--rxmgr-list-font', clampFontSize(v) + 'px'));

  function dlgAppearance() {
    const theme = h('select', { class: 'rxmgr-sel' }, [['follow', '跟随酒馆主题'], ['device', '跟随设备日夜间模式'], ['light', '独立浅色'], ['dark', '独立深色']].map(([v, t]) => h('option', { value: v }, t))); theme.value = S.theme;
    const mat = h('select', { class: 'rxmgr-sel' }, [['inherit', '跟随酒馆（继承当前主题）'], ['classic', '经典平铺'], ['frosted', '磨砂玻璃'], ['liquid', '液态玻璃']].map(([v, t]) => h('option', { value: v }, t))); mat.value = S.material;
    const ctl = h('select', { class: 'rxmgr-sel' }, [['native', '原生控件'], ['capsule', '胶囊控件'], ['inherit_capsule', '继承胶囊（跟随主题色）'], ['inherit_capsule_accent', '继承胶囊（自带高对比色）']].map(([v, t]) => h('option', { value: v }, t))); ctl.value = S.ctl;
    const sbStyle = h('select', { class: 'rxmgr-sel' }, [['dock', '贴底'], ['pill', '悬浮胶囊'], ['wide', '宽版方角']].map(([v, t]) => h('option', { value: v }, t))); sbStyle.value = S.sbStyle;
    const opOut = h('output', { class: 'rxmgr-fl-out' }, S.glassOpacity + '%');
    const opIn = h('input', { type: 'range', min: 10, max: 96, step: 1, value: S.glassOpacity, oninput: () => { opOut.textContent = opIn.value + '%'; } });
    const blOut = h('output', { class: 'rxmgr-fl-out' }, S.glassBlur + 'px');
    const blIn = h('input', { type: 'range', min: 0, max: 24, step: 1, value: S.glassBlur, oninput: () => { blOut.textContent = blIn.value + 'px'; } });
    const posterCk = h('input', { type: 'checkbox', class: 'rxmgr-sw', checked: !!S.posterTheme });
    const bds = { ...S.borders };
    const lrToggle = h('input', { type: 'checkbox', class: 'rxmgr-sw', checked: S.liquidRefract !== false });
    const lrRow = h('label', { class: 'rxmgr-pk', style: mat.value === 'liquid' ? '' : 'display:none' }, [h('span', { style: 'flex:1' }, '玻璃折射扭曲（关更省电流畅）'), lrToggle]);
    const glassWrap = h('div', { class: 'rxmgr-appearance', style: (mat.value === 'classic' || mat.value === 'inherit') ? 'display:none' : '' }, [
      lrRow,
      lbl('玻璃不透明度'), h('div', { class: 'rxmgr-fl-rg' }, [opIn, opOut]),
      lbl('面板模糊程度'), h('div', { class: 'rxmgr-fl-rg' }, [blIn, blOut]),
    ]);
    const inheritHint = h('div', { class: 'rxmgr-meta', style: mat.value === 'inherit' ? 'padding:2px 0 4px;line-height:1.5' : 'display:none;padding:2px 0 4px;line-height:1.5' }, '当前直接继承酒馆主题配色、边框与字体，已自动隐藏玻璃专属选项。');
    const posterRow = h('label', { class: 'rxmgr-pk', style: mat.value === 'inherit' ? 'display:none' : '' }, [h('span', { style: 'flex:1' }, '柔雾暗墨主题'), posterCk]);
    mat.addEventListener('change', () => {
      const flat = mat.value === 'classic' || mat.value === 'inherit';
      lrRow.style.display = mat.value === 'liquid' ? '' : 'none';
      glassWrap.style.display = flat ? 'none' : '';
      posterRow.style.display = mat.value === 'inherit' ? 'none' : '';
      inheritHint.style.display = mat.value === 'inherit' ? '' : 'none';
    });
    const bdGrid = h('div', { class: 'rxmgr-bd-grid' }, [['panel', '面板'], ['folder', '分组'], ['row', '条目'], ['btn', '按钮']].map(([k, t]) => h('label', { class: 'rxmgr-bd-chip' }, [h('input', { type: 'checkbox', class: 'rxmgr-ck', checked: !!bds[k], onchange: e => { bds[k] = e.target.checked; } }), t])));
    const fontOut = h('output', { class: 'rxmgr-fl-out' }, fontSize + 'px');
    const fontIn = h('input', { type: 'range', min: 9, max: 22, step: 1, value: fontSize, oninput: () => { fontOut.textContent = fontIn.value + 'px'; applyListFontSize(fontIn.value); } });

    modal('外观与材质', h('div', { class: 'rxmgr-appearance' }, [
      lbl('主题来源'), theme,
      lbl('界面材质'), mat,
      inheritHint,
      glassWrap,
      lbl('描边显示（自选）'), bdGrid,
      posterRow,
      lbl('控件样式'), ctl,
      lbl('底栏样式'), sbStyle,
      lbl('列表字号'), h('div', { class: 'rxmgr-fl-rg' }, [fontIn, fontOut]),
    ]), [{ text: '取消', fn: () => applyListFontSize(fontSize) }, {
      text: '应用', cls: 'pri', closeFirst: true, fn: () => {
        Object.assign(S, {
          theme: theme.value, material: mat.value, liquidRefract: lrToggle.checked, glassOpacity: Number(opIn.value), glassBlur: Number(blIn.value),
          borders: { ...bds }, posterTheme: posterCk.checked, ctl: ctl.value, sbStyle: sbStyle.value, sbFloat: sbStyle.value !== 'dock',
        });
        fontSize = clampFontSize(fontIn.value); jset(K.font, fontSize);
        save(); applyTheme(); applyListFontSize(fontSize); render(); updBar();
        toast('外观设置已应用');
      },
    }], { wide: true });
  }

  // ---------- 一键检测柏宝箱 / 酒馆盒子正则分组（已脱敏，不含 API 密钥） ----------
  function dlgDetectGroups() {
    const out = { baiBaiToolkitRegexKeys: {}, smartResourceGroupKeys: [] };
    const keyRe = /regex|group|folder/i;
    try {
      const ctx = P.SillyTavern?.getContext?.() || {};
      const ext = ctx.extensionSettings || {};
      const bb = ext.baiBaiToolkit;
      if (bb && typeof bb === 'object') {
        for (const k of Object.keys(bb)) {
          if (!keyRe.test(k)) continue;
          const val = bb[k];
          if (val && typeof val === 'object') {
            const s = JSON.stringify(val);
            out.baiBaiToolkitRegexKeys[k] = s.length > 1800 ? s.slice(0, 1800) + ` ...（共${s.length}字符）` : val;
          } else {
            out.baiBaiToolkitRegexKeys[k] = val;
          }
        }
      } else {
        out.baiBaiToolkitNote = bb ? typeof bb : '未找到';
      }
      const srg = ext.smart_resource_groups;
      if (srg && typeof srg === 'object' && srg.resources) {
        out.smartResourceGroupKeys = Object.keys(srg.resources);
      }
    } catch (e) { out.error = String(e?.message || e); }
    const text = JSON.stringify(out, null, 2);
    const ta = h('textarea', { class: 'rxmgr-ta code', readonly: true, value: text, style: 'min-height:36dvh;max-height:52dvh;font:11.5px/1.4 ui-monospace,Menlo,monospace' });
    const copy = async () => {
      try {
        if (P.navigator?.clipboard?.writeText) { await P.navigator.clipboard.writeText(text); return toast('已复制分组结构，直接发给我即可'); }
      } catch {}
      try { ta.focus(); ta.select(); D.execCommand('copy'); toast('已复制，直接发给我即可'); }
      catch { toast('请长按文本框全选复制', true); }
    };
    modal('柏宝箱正则分组结构（已过滤密钥）', [
      h('div', { class: 'rxmgr-meta', style: 'margin-bottom:6px;line-height:1.6' }, '只读取 baiBaiToolkit 里与正则/分组相关的字段（不包含任何 API 密钥或无关设置）。点「一键复制」发给我即可接入分组。'),
      ta,
    ], [
      { text: '关闭' },
      { text: '一键复制', cls: 'pri', fn: () => { copy(); return false; } },
    ], { wide: true, tall: true });
  }

  function dlgLogs() {
    const box = h('div', { style: 'max-height:52vh;overflow:auto;padding:8px 10px;border-radius:10px;border:1px solid var(--rxmgr-bd,rgba(128,128,128,.28));background:rgba(0,0,0,.18);font:12px/1.55 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;white-space:pre-wrap;word-break:break-all;user-select:text;-webkit-user-select:text;' });
    const paint = () => {
      box.textContent = '';
      if (!_rxLogs.length) {
        box.append(h('div', { class: 'rxmgr-meta' }, '暂无运行日志（操作分组同步、开关保护或保存后会记录在这里）'));
        return;
      }
      for (let i = _rxLogs.length - 1; i >= 0; i--) {
        const it = _rxLogs[i];
        const color = it.level === 'ERR' ? '#f87171' : it.level === 'WARN' ? '#fbbf24' : 'inherit';
        box.append(h('div', { style: `color:${color};padding:2px 0;border-bottom:1px dashed rgba(128,128,128,.16)` }, it.text));
      }
    };
    const copyLogs = async () => {
      const txt = _rxLogs.map(x => x.text).join('\n');
      if (!txt) return toast('暂无日志可复制');
      try {
        await P.navigator.clipboard.writeText(txt);
        toast(`已复制 ${_rxLogs.length} 条日志`);
      } catch {
        try {
          const ta = h('textarea', { style: 'position:fixed;left:-9999px;top:0' });
          ta.value = txt; D.body.append(ta); ta.select(); D.execCommand('copy'); ta.remove();
          toast(`已复制 ${_rxLogs.length} 条日志`);
        } catch { toast('复制失败，请手动长按日志框选择复制', true); }
      }
    };
    paint();
    modal(`内置运行日志（${_rxLogs.length} 条）`, h('div', {}, [
      h('div', { class: 'rxmgr-meta', style: 'margin-bottom:8px;line-height:1.5' }, `当前状态：${isGen() ? '🟢 聊天生成中（写入已拦截保护）' : '⚪ 空闲（未在生成，可正常写入）'} · 待推开关 ${pendingSwitchQueue.size} 项 · 待写柏宝箱：${pendingBbWrite ? '是' : '否'}`),
      box,
    ]), [
      { text: '清空', fn: () => { _rxLogs.length = 0; paint(); toast('已清空日志'); return false; } },
      { text: '强制重刷聊天', fn: () => { scheduleChatReload('manual_log', true); toast('已请求酒馆重刷当前聊天'); return false; } },
      { text: '刷新', fn: () => { paint(); return false; } },
      { text: '复制全部', cls: 'pri', fn: () => { copyLogs(); return false; } },
      { text: '关闭' },
    ], { wide: true });
  }
  function dlgPrefs() {
    try { applySharedPrefs(window.__stmgr_coord?.getSharedPrefs?.()); } catch {}
    const syncPref = p => { try { window.__stmgr_coord?.setSharedPrefs?.(p, 'regex'); } catch {} };
    modal('偏好与安全', h('div', {}, [
      lbl('安全保存（核心）'),
      swRow('拦截正则开关，点「总保存」再统一刷新', S.deferSwitchReload !== false, v => { S.deferSwitchReload = v; save(); }),
      swRow('仅影响显示（美化/隐藏）开关实时生效', S.instantBeauty !== false, v => { S.instantBeauty = v; save(); }),
      swRow('点击「总保存」前弹出修改预览确认', S.confirmSave !== false, v => { S.confirmSave = v; save(); }),
      h('div', { class: 'rxmgr-meta', style: 'padding:4px 0 8px;line-height:1.6' }, '默认开启拦截：所有正则与分组开关改动都会先暂存在草稿里，不触发中间聊天刷新，点「总保存」后统一写入并只刷新一次（带单飞互斥与空聊天保护）。关闭拦截后，恢复已保存「美化/隐藏」开关实时生效。'),
      lbl('文件夹'),
      swRow('标题吸顶（点一下收起）', !!S.sticky, v => { S.sticky = v; save(); updStuck(); syncPref({ sticky: v }); }),
      swRow('吸顶跟随文件夹颜色', S.stickyColor !== false, v => { S.stickyColor = v; save(); updStuck(); syncPref({ stickyColor: v }); }),
      (() => { const arcSel = h('select', { class: 'rxmgr-sel', style: 'width:auto', onchange: e => { S.stickyArc = e.target.value; save(); updStuck(); syncPref({ stickyArc: e.target.value }); } }, [['follow', '跟随条目'], ['on', '开'], ['off', '关']].map(([v, t]) => h('option', { value: v }, t))); arcSel.value = S.stickyArc || 'follow'; return h('label', { class: 'rxmgr-pk' }, [h('span', { style: 'flex:1' }, '吸顶色弧'), arcSel]); })(),
      swRow('文件夹开关跟随选色', S.swColor !== false, v => { S.swColor = v; save(); applyTheme(); render(); syncPref({ swColor: v }); }),
      swRow('手风琴模式', !!S.accordion, v => { S.accordion = v; if (v) { const f = Object.keys(S.open).find(k => S.open[k]); S.open = f ? { [f]: true } : {}; } save(); render(); syncPref({ accordion: v }); }),
      lbl('拖动排序'),
      swRow('显示条目拖动条 ☰', S.drag !== false, v => { S.drag = v; save(); render(); }),
      swRow('显示按钮排序拖动条 ☰', S.btnDrag !== false, v => { S.btnDrag = v; save(); syncPref({ btnDrag: v }); }),
      lbl('常驻按键'),
      ...[['arrows', '上下箭头'], ['edit', '编辑（铅笔）'], ['del', '删除（垃圾桶）']].map(([k, t]) => swRow(t, !!S.pin?.[k], v => { S.pin = { ...S.pin, [k]: v }; save(); render(); })),
      lbl('工具栏'),
      h('button', { class: 'rxmgr-b', style: 'width:100%;min-height:40px;margin-bottom:6px', onclick: () => { dlgRxTopTools(); } }, '自定义工具按钮外显 ›'),
      h('button', { class: 'rxmgr-b', style: 'width:100%;min-height:40px;margin-bottom:6px', onclick: () => { dlgRxSbBar(); } }, '主面板底栏按钮 ›'),
      lbl('搜索与视图'),
      swRow('范围标签选中强调色（全局 / 预设 / 角色卡）', S.tabAccent !== false, v => { S.tabAccent = v; save(); applyTheme(); syncPref({ tabAccent: v }); }),
      swRow('搜索匹配：正则名称', S.searchInName !== false, v => { if (!v && !S.searchInContent) { S.searchInContent = true; toast('至少保留一项搜索范围，已自动勾选「正则内容」'); } S.searchInName = v; save(); render(); renderQuick(); }),
      swRow('搜索匹配：正则内容（匹配 / 替换式）', !!S.searchInContent, v => { if (!v && S.searchInName === false) { S.searchInName = true; toast('至少保留一项搜索范围，已自动勾选「正则名称」'); } S.searchInContent = v; save(); render(); renderQuick(); }),
      (() => { const bfSel = h('select', { class: 'rxmgr-sel', style: 'width:auto', onchange: e => { S.beautyFilterMode = e.target.value; save(); } }, [['exit_on_all', '切到全部时退出仅美化'], ['stay_beauty', '仅美化内仅切开 / 关']].map(([v, t]) => h('option', { value: v }, t))); bfSel.value = S.beautyFilterMode === 'stay_beauty' ? 'stay_beauty' : 'exit_on_all'; return h('label', { class: 'rxmgr-pk' }, [h('span', { style: 'flex:1' }, '仅美化与状态筛选联动'), bfSel]); })(),
      h('button', { class: 'rxmgr-b', style: 'width:100%;min-height:40px;margin-bottom:6px', onclick: () => { dlgHighlight(); } }, '搜索高亮设置 ›'),
      swRow('筛选状态：主面板与快捷面板互通', !!S.vmSync, v => { S.vmSync = v; if (v) S.vm.quick.filter = S.vm.main.filter; save(); paintVm(); render(); }),
      h('button', { class: 'rxmgr-b', style: 'width:100%;min-height:40px;margin-bottom:6px', onclick: () => { dlgVm('main'); } }, '列表视图 · 主面板 ›'),
      h('button', { class: 'rxmgr-b', style: 'width:100%;min-height:40px;margin-bottom:6px', onclick: () => { dlgRxQuickCfg(); } }, '快捷面板配置 ›'),
      lbl('分组与柏宝箱（双向同步）'),
      h('button', { class: 'rxmgr-b pri', style: 'width:100%;min-height:40px;margin-bottom:6px', onclick: () => { syncBaiBaiGroups(); } }, '双向同步柏宝箱分组（保留新建并写回）'),
      h('button', { class: 'rxmgr-b', style: 'width:100%;min-height:40px;margin-bottom:6px', onclick: () => { dlgDetectGroups(); } }, '检测柏宝箱/盒子分组（一键复制） ›'),
      lbl('悬浮球与入口'),
      swRow('双球独立模式（隐藏分栏）', window.__stmgr_coord?.getBallMode?.() === 'dual', v => { window.__stmgr_coord?.setBallMode?.(v ? 'dual' : 'single'); }),
      h('button', { class: 'rxmgr-b', style: 'width:100%;min-height:40px;margin-bottom:6px', onclick: () => { window.__stmgr_sm?.openBallSettings ? window.__stmgr_sm.openBallSettings(true) : dlgBall(); } }, '悬浮球外观与手势设置 ›'),
      lbl('运行日志（调试排查）'),
      h('button', { class: 'rxmgr-b', style: 'width:100%;min-height:40px;margin-bottom:6px', onclick: () => { dlgLogs(); } }, `查看内置日志（${_rxLogs.length} 条） ›`),
      h('button', { class: 'rxmgr-b', style: 'width:100%;min-height:40px', onclick: () => { scheduleChatReload('manual_pref', true); toast('已请求酒馆重刷当前聊天'); } }, '强制重刷当前聊天'),
    ]), [{ text: '完成', cls: 'pri' }]);
  }

  function updStuck() {
    if (!el.stuck) return;
    let hit = null;
    if (S.sticky && !q.trim() && el.list.offsetParent) {
      const top = el.list.getBoundingClientRect().top;
      for (const r of el.list.querySelectorAll('.rxmgr-row.fd')) {
        if (!S.open[r.dataset.id] || r.getBoundingClientRect().top >= top) continue;
        let last = r; while (last.nextElementSibling && last.nextElementSibling.matches('.sub,.rxmgr-tray')) last = last.nextElementSibling;
        if (last.getBoundingClientRect().bottom > top + 40) { hit = r; break; }
      }
    }
    if (!hit) { el.stuck.hidden = true; el.stuck.dataset.id = ''; return; }
    el.stuck.hidden = false;
    el.stuck.style.top = (el.list.offsetTop + 4) + 'px';
    const own = S.stickyColor !== false && hit.style.getPropertyValue('--rxmgr-row-accent').trim();
    el.stuck.style.setProperty('--stk', own || 'var(--rxmgr-acc)');
    const _arc = S.stickyArc || 'follow';
    const _arcOn = (_arc === 'follow' ? S.folderArcVisible !== false : _arc === 'on') ? 'on' : 'off';
    if (el.stuck.dataset.arc !== _arcOn) el.stuck.dataset.arc = _arcOn;
    if (el.stuck.dataset.id !== hit.dataset.id) {
      el.stuck.dataset.id = hit.dataset.id;
      el.stuck.textContent = '';
      el.stuck.append(h('span', { class: 'rxmgr-stuck-nm' }, hit.querySelector('.rxmgr-nm .n').textContent.trim()), h('span', { class: 'rxmgr-meta' }, '收起 ▴'));
    }
  }
  function collapseStuck() {
    const id = el.stuck.dataset.id; if (!id) return;
    S.open[id] = false; save(); menuId = ''; render();
    const r = mainRowById.get(id); if (r) el.list.scrollTop += r.getBoundingClientRect().top - el.list.getBoundingClientRect().top - 4;
    updStuck();
  }

  // ---------- 顶层弹窗控制 ----------
  function liftRoot(root = el.root) {
    try {
      let topOpen = false;
      try { topOpen = root.matches?.(':popover-open'); } catch {}
      if (!topOpen) {
        try { if (root.open && typeof root.close === 'function') root.close(); else if (root.hasAttribute('open')) root.removeAttribute('open'); } catch {}
        // 仅在未挂载时 append，避免切换面板时反复把含毛玻璃图层的节点拔出重插导致手机端掉帧
        if (!root.isConnected) D.body.append(root);
        if (typeof root.showPopover === 'function') root.showPopover();
      }
    } catch (e) {
      // Top Layer 不可用或被其他脚本弹窗干扰时，退回普通高优先级 fixed 显示
      try { root.style.setProperty('z-index', '2147483647', 'important'); } catch {}
      console.warn('[正则管理器] Popover 提升降级为普通显示：', e);
    }
  }
  const _isAndroidWebView = () => {
    try {
      const ua = String(P?.navigator?.userAgent || navigator.userAgent || '');
      return /Android/i.test(ua) && (/\bwv\b/i.test(ua) || (/Version\/\d+/i.test(ua) && /Chrome\/\d+/i.test(ua)));
    } catch { return false; }
  };
  function reliftBall() {
    if (!ballEl?.isConnected || _isAndroidWebView()) return;
    try {
      if (el.root?.classList.contains('on') || el.quick?.classList.contains('on')) return;
      if (ballEl.matches?.(':popover-open') && typeof ballEl.hidePopover === 'function') ballEl.hidePopover();
      D.body.append(ballEl);
      if (typeof ballEl.showPopover === 'function') ballEl.showPopover();
    } catch {}
  }
  const open = () => {
    if (window.__stmgr_coord && !window.__stmgr_coord.isEnabled()) return;
    try { applyTopToolsVisibility(); window.__stmgr_sm?.close?.(); window.__stmgr_sm?.closeQuick?.(); window.__stmgr_coord?.setActivePane?.('regex'); } catch {}
    keepStyle();
    try { applySharedPrefs(window.__stmgr_coord?.getSharedPrefs?.()); } catch {}
    if (quickOn()) hideQuick();
    el.root.classList.add('on');
    liftRoot(el.root);
    applyTheme();
    menuId = ''; sbMore = false;
    // 零阻塞热切换：同范围命中缓存时立即复用内存与 DOM，外部变化检查放到首帧后异步执行
    const _ow = ownerKey(S.scope);
    const _sameScope = loadedOnce && !loadFail && baseScope === S.scope && baseOwner === _ow;
    if (!_sameScope) {
      load();
      renderTabs();
      render();
    } else if (!mainDomValid || !el.list?.childNodes?.length) {
      renderTabs();
      render();
    } else {
      syncDirtyUI();
      updBar();
    }
    if (el.toolScroll) rxUpdateFade(el.toolScroll);
    el.sb?.querySelectorAll('.rxmgr-sbbox').forEach(rxUpdateFade);
    if (_sameScope) {
      const _scSnap = S.scope, _owSnap = _ow;
      const _checkNativeSync = () => {
        if (!el.root.classList.contains('on') || dragging) return;
        if (S.scope !== _scSnap || ownerKey(S.scope) !== _owSnap) return;
        const _rawSig = fastRawRegexFingerprint(_scSnap);
        const _bbSig = baiBaiBucketSig(_scSnap, _owSnap);
        if (!dirtyInfo.count && !dirtyInfo.folderChanged) {
          if (_rawSig !== baseRawSig || _bbSig !== baseBbSig) {
            load();
            renderTabs();
            render();
          }
          return;
        }
        // 即使当前有待保存项，若酒馆原生中对应条目已与草稿完全一致（如原生新建/修改过），自动同步基准避免误报「待保存」
        if (_rawSig !== baseRawSig) {
          try {
            const fresh = getTavernRegexes(scopeOpt(_scSnap));
            if (Array.isArray(fresh)) {
              const freshMap = new Map(fresh.map(x => [x.id, cloneRegex(x)]));
              let reconciled = false;
              for (const id of Array.from(dirtyInfo.dirtyIds)) {
                const fr = freshMap.get(id);
                const loc = treeIndex.get(id);
                if (fr && loc && !loc.isFolder && rxEq(loc.node, fr)) {
                  baseMap.set(id, cloneRegex(fr));
                  if (!baseOrder.includes(id)) baseOrder.push(id);
                  reconciled = true;
                }
              }
              if (reconciled) {
                baseRawSig = _rawSig;
                syncDirtyUI();
                mainDomValid = false; quickDomValid = false;
                render();
              }
            }
          } catch {}
        }
      };
      P.requestAnimationFrame(() => setTimeout(_checkNativeSync, 80));
    }
  };
  const close = () => {
    try { el.root.hidePopover?.(); } catch {}
    try { if (el.root.open) el.root.close(); else el.root.removeAttribute('open'); } catch {}
    el.root.classList.remove('on');
    ballWake(); reliftBall();
    if (nativeRegexDirty && !isGen()) notifyNativeRegexPanel('close');
    if (dirtyInfo.count > 0) toast(`有 ${dirtyInfo.count} 项正则改动暂存在管理器内，点「总保存」才会生效`, false, 3500);
  };

  // ---------- 快捷开关小面板（特别适合快速切换美化状态栏！） ----------
  function placeQuick() {
    const w = el.qwin; if (!w || !quickOn()) return;
    const vw = P.innerWidth, vh = P.innerHeight, ww = w.offsetWidth, wh = w.offsetHeight, p = jget(_rmQPosKey(), null) || jget(K.qpos, null);
    w.style.left = Math.max(4, Math.min(vw - ww - 4, p ? p.x : vw - ww - 12)) + 'px';
    w.style.top = Math.max(4, Math.min(vh - wh - 4, p ? p.y : Math.max(60, (vh - wh) / 2))) + 'px';
  }
  function dragQuick(ev) {
    if (ev.target.closest('button') || (ev.pointerType === 'mouse' && ev.button !== 0)) return;
    const hd = ev.currentTarget, w = el.qwin, r = w.getBoundingClientRect(), dx = ev.clientX - r.left, dy = ev.clientY - r.top;
    const move = e => { if (e.pointerId !== ev.pointerId) return; w.style.left = Math.max(4, Math.min(P.innerWidth - r.width - 4, e.clientX - dx)) + 'px'; w.style.top = Math.max(4, Math.min(P.innerHeight - r.height - 4, e.clientY - dy)) + 'px'; };
    const end = e => { if (e.pointerId !== ev.pointerId) return; hd.removeEventListener('pointermove', move); hd.removeEventListener('pointerup', end); hd.removeEventListener('pointercancel', end); const n = w.getBoundingClientRect(); jset(K.qpos, { x: n.left, y: n.top }); if (window.__stmgr_coord?.getBallMode?.() === 'single') jset('stmgr_shared_qpos_v1', { x: n.left, y: n.top }); };
    try { hd.setPointerCapture(ev.pointerId); } catch {}
    hd.addEventListener('pointermove', move); hd.addEventListener('pointerup', end); hd.addEventListener('pointercancel', end);
  }
  const qPinned = k => !!S.qpinAll || (k === 'del' ? !!S.qDel : k === 'arrows' ? !!S.qarrows : k === 'edit' ? !!S.qedit : false);
  function qRowActs(id, first, last, editFn, delFn, lockMove = false, noDel = false) {
    const btns = [];
    if (qPinned('arrows') && !lockMove) {
      btns.push(h('button', { type: 'button', class: 'rxmgr-ar2', title: '上移', disabled: first, onclick: e => { e.stopPropagation(); shift(id, -1); } }, h('i', { class: 'fa-solid fa-arrow-up' })));
      btns.push(h('button', { type: 'button', class: 'rxmgr-ar2', title: '下移', disabled: last, onclick: e => { e.stopPropagation(); shift(id, 1); } }, h('i', { class: 'fa-solid fa-arrow-down' })));
    }
    if (qPinned('edit')) btns.push(h('button', { type: 'button', class: 'rxmgr-ar2', title: '编辑', onclick: e => { e.stopPropagation(); editFn(); } }, penI()));
    if (qPinned('del')) btns.push(h('button', { type: 'button', class: 'rxmgr-ar2 dng', title: '删除', disabled: noDel, onclick: e => { e.stopPropagation(); delFn(); } }, trashI()));
    return btns.length ? h('span', { class: 'rxmgr-qacts' }, btns) : null;
  }
  function qRow(s, sub, first = false, last = false, lockMove = false) {
    const km = KIND_META[regexKind(s)];
    const r = h('div', { class: 'rxmgr-row' + (sub ? ' sub' : '') + (s.enabled ? '' : ' off') + (dirtyInfo.dirtyIds.has(s.id) ? ' is-dirty' : ''), 'data-id': s.id }, [
      h('div', { class: 'rxmgr-nm' }, [h('div', { class: 'n', title: regexName(s) }, hlNodes(regexName(s), qq2))]),
      h('span', { class: 'rxmgr-bd ' + km.cls, style: 'font-size:9.5px;padding:1px 4px;margin-right:2px;flex:none' }, km.text),
      qRowActs(s.id, first, last, () => dlgEdit(s.id), () => delIds([s.id]), lockMove),
      h('input', { type: 'checkbox', class: 'rxmgr-sw', checked: !!s.enabled, onchange: e => toggleRegexSwitch(s.id, e.target.checked) }),
    ]);
    quickRowById.set(s.id, r);
    return r;
  }

  function orderedRxKeys(defaultKeys, customOrder, sortOn) {
    if (!sortOn || !Array.isArray(customOrder) || !customOrder.length) return defaultKeys.slice();
    const allow = new Set(defaultKeys), seen = new Set(), out = [];
    for (const k of customOrder) if (allow.has(k) && !seen.has(k)) { seen.add(k); out.push(k); }
    for (const k of defaultKeys) if (!seen.has(k)) out.push(k);
    return out;
  }
  function buildRxSortSection(items, getSortOn, setSortOn, getOrder, setOrder, onChanged) {
    const wrap = h('div', { class: 'rxmgr-sort-wrap' });
    const defaultKeys = items.map(x => x.key);
    const labelMap = new Map(items.map(x => [x.key, x.label]));
    const activeMap = new Map(items.map(x => [x.key, !!x.active]));
    const draw = () => {
      wrap.textContent = '';
      const on = !!getSortOn();
      wrap.append(swRow('自定义按钮排序', on, v => {
        setSortOn(v);
        if (v && (!Array.isArray(getOrder()) || !getOrder().length)) setOrder(defaultKeys.slice());
        save(); draw(); onChanged();
      }));
      if (!on) return;
      const cur = orderedRxKeys(defaultKeys, getOrder(), true);
      const box = h('div', { class: 'rxmgr-sort-list' });
      const commitOrder = next => { setOrder(next); save(); draw(); onChanged(); };
      cur.forEach((k, i) => {
        const move = d => {
          const j = i + d; if (j < 0 || j >= cur.length) return;
          const next = cur.slice(); [next[i], next[j]] = [next[j], next[i]];
          commitOrder(next);
        };
        const rowEl = h('div', { class: 'rxmgr-sort-row' + (activeMap.get(k) ? '' : ' off'), 'data-i': String(i) });
        if (S.btnDrag !== false) {
          const hdlBtn = h('span', { class: 'rxmgr-hdl rxmgr-sort-hdl', title: '拖动排序' }, '☰');
          hdlBtn.addEventListener('pointerdown', ev => {
            if (ev.pointerType === 'mouse' && ev.button !== 0) return;
            ev.preventDefault();
            try { hdlBtn.setPointerCapture(ev.pointerId); } catch {}
            rowEl.classList.add('dragging');
            let targetIdx = i, targetAfter = false, marked = null;
            const clearMark = () => { if (marked) { marked.classList.remove('dbef', 'daft'); marked = null; } };
            const onMove = e => {
              if (e.pointerId !== ev.pointerId) return;
              clearMark();
              const hit = D.elementFromPoint(e.clientX, e.clientY)?.closest?.('.rxmgr-sort-row[data-i]');
              if (!hit || !box.contains(hit)) return;
              const ti = Number(hit.dataset.i);
              if (!Number.isFinite(ti) || ti === i) { targetIdx = i; return; }
              const r = hit.getBoundingClientRect();
              targetAfter = (e.clientY - r.top) > r.height / 2;
              targetIdx = ti; marked = hit;
              hit.classList.add(targetAfter ? 'daft' : 'dbef');
            };
            const onUp = e => {
              if (e.pointerId !== ev.pointerId) return;
              hdlBtn.removeEventListener('pointermove', onMove);
              hdlBtn.removeEventListener('pointerup', onUp);
              hdlBtn.removeEventListener('pointercancel', onUp);
              rowEl.classList.remove('dragging');
              clearMark();
              if (targetIdx === i || e.type === 'pointercancel') return;
              const next = cur.slice();
              const [item] = next.splice(i, 1);
              let insertAt = targetAfter ? targetIdx + 1 : targetIdx;
              if (i < insertAt) insertAt--;
              next.splice(Math.max(0, Math.min(next.length, insertAt)), 0, item);
              commitOrder(next);
            };
            hdlBtn.addEventListener('pointermove', onMove);
            hdlBtn.addEventListener('pointerup', onUp);
            hdlBtn.addEventListener('pointercancel', onUp);
          });
          rowEl.append(hdlBtn);
        }
        rowEl.append(
          h('span', { class: 'rxmgr-sort-nm' }, labelMap.get(k) || k),
          ...(activeMap.get(k) ? [] : [h('span', { class: 'rxmgr-meta' }, '未显示')]),
          h('button', { class: 'rxmgr-ar2', disabled: i === 0, title: '上移', onclick: () => move(-1) }, h('i', { class: 'fa-solid fa-arrow-up' })),
          h('button', { class: 'rxmgr-ar2', disabled: i === cur.length - 1, title: '下移', onclick: () => move(1) }, h('i', { class: 'fa-solid fa-arrow-down' })),
        );
        box.append(rowEl);
      });
      wrap.append(box, h('div', { class: 'rxmgr-gr', style: 'margin-top:6px' }, [
        btn('恢复默认排序', () => { commitOrder(defaultKeys.slice()); toast('已恢复默认排序'); }),
      ]));
    };
    draw();
    return wrap;
  }

  // ---- Config definitions for Regex Manager (isolated from Script Manager!) ----
  const RX_TOP_ITEMS = [
    ['beauty', '仅美化筛选'],
    ['vm', '视图筛选'],
    ['dir', '正倒序'],
    ['cfg', '视图设置齿轮'],
    ['tool', '工具菜单'],
    ['new', '新建正则'],
    ['folder', '新建分组'],
    ['import', '导入'],
    ['select', '全选'],
    ['duplicate', '重复检测'],
    ['organize', '按名称整理'],
    ['sortView', '排序查看'],
    ['undo', '撤销'],
    ['expand', '展开/收起全部'],
    ['export', '导出全部'],
    ['save', '总保存'],
    ['discard', '放弃改动'],
    ['syncBox', '同步柏宝箱分组'],
    ['detectBox', '检测分组'],
  ];
  const RX_SB_ITEMS = [
    ['new', '新建正则'],
    ['import', '导入'],
    ['selExpand', '全选展开内容'],
    ['range', '区间全选'],
    ['select', '全选'],
    ['folder', '新建分组'],
    ['duplicate', '重复检测'],
    ['organize', '按名称整理'],
    ['sortView', '排序查看'],
    ['expand', '展开/收起全部'],
    ['save', '总保存'],
    ['undo', '撤销'],
    ['export', '导出全部'],
    ['discard', '放弃改动'],
    ['syncBox', '同步柏宝箱'],
    ['detectBox', '检测分组'],
  ];
  const RX_QB_ITEMS = [
    ['beauty', '仅美化'],
    ['save', '总保存'],
    ['undo', '撤销'],
    ['expand', '展开/收起全部'],
    ['pinAll', '按键常驻'],
    ['folder', '新建分组'],
    ['new', '新建正则'],
    ['import', '导入'],
    ['export', '导出全部'],
    ['duplicate', '重复检测'],
    ['organize', '按名称整理'],
    ['sortView', '排序查看'],
    ['discard', '放弃改动'],
    ['syncBox', '同步柏宝箱'],
    ['detectBox', '检测分组'],
  ];
  const rxQBar = () => (Array.isArray(S.qbar) ? S.qbar : ['beauty', 'save', 'undo']);
  const rxSbBar = () => (Array.isArray(S.sbBar) ? S.sbBar : ['new', 'import', 'selExpand', 'range']);
  const rxTopTools = () => ({ beauty: true, vm: true, dir: true, cfg: true, tool: true, ...(S.topTools || {}) });
  const rxQView = () => ({ filter: true, statusFilter: true, dir: true, gear: true, ...(S.qview && typeof S.qview === 'object' ? S.qview : {}) });

  function rxUpdateFade(box) {
    if (!box || box.clientWidth < 10) return;
    const over = box.scrollWidth - box.clientWidth > 2;
    box.classList.toggle('is-overflow', over);
  }
  function rxWatchFade(box) {
    if (!box || box._fade) return;
    const queue = () => { if (!box._fadeRaf) box._fadeRaf = P.requestAnimationFrame(() => { box._fadeRaf = 0; rxUpdateFade(box); }); };
    if (typeof P.ResizeObserver === 'function') {
      box._fade = new P.ResizeObserver(queue);
      box._fade.observe(box);
    }
    queue();
  }
  const rxQueueFade = box => { if (box) P.requestAnimationFrame(() => rxUpdateFade(box)); };
  function syncQuickSearchVis() {
    if (!el.qsearchBox) return;
    const showSearch = S.qsearch !== false;
    el.qsearchBox.style.display = showSearch ? '' : 'none';
    if (!showSearch && (qq2 || el.qsearchInput?.value)) {
      qq2 = '';
      if (el.qsearchClear) el.qsearchClear(false);
      else if (el.qsearchInput) el.qsearchInput.value = '';
    }
  }
  function applyTopToolsVisibility() {
    const t = rxTopTools();
    const map = { beauty: el.beautyBtn, vm: el.vmBtn, dir: el.vmDir, cfg: el.vmCfg, tool: el.toolBtn };
    const topRow = el.root?.querySelector('.rxmgr-tool-top');
    const scrollBox = el.toolScroll || el.root?.querySelector('.rxmgr-tool-scroll');
    if (topRow) {
      topRow.classList.toggle('nowrap', !!S.toolScroll);
      topRow.classList.toggle('fix', !!S.toolScroll && S.toolFix !== false);
    }
    if (scrollBox) {
      scrollBox.querySelectorAll('[data-rx-dyn-top]').forEach(n => n.remove());
    }
    const ordered = orderedRxKeys(RX_TOP_ITEMS.map(x => x[0]), S.toolOrder, !!S.toolSortOn);
    ordered.forEach(k => {
      if (map[k]) {
        const node = map[k];
        node.style.display = t[k] ? '' : 'none';
        if (scrollBox && node.parentElement === scrollBox) scrollBox.append(node);
        else if (topRow && node.parentElement === topRow) topRow.append(node);
      } else if (t[k] && scrollBox) {
        const meta = rxActionMeta(k, true);
        if (!meta) return;
        const b = btn(meta[0], meta[2], meta[3]);
        b.dataset.rxDynTop = k;
        b.dataset.k = k;
        scrollBox.append(b);
      }
    });
    if (scrollBox) { rxWatchFade(scrollBox); rxQueueFade(scrollBox); }
  }
  function paintQuickBar() {
    if (!el.qft) return;
    el.qft.textContent = '';
    const bar = orderedRxKeys(RX_QB_ITEMS.map(x => x[0]), S.qbarOrder, !!S.qbarSortOn).filter(k => rxQBar().includes(k));
    const openAndRun = fn => () => { hideQuick(); open(); fn(); };
    bar.forEach(k => {
      if (k === 'beauty') {
        const isOn = S.vm.quick.filter === 'beauty';
        const b = btn('仅美化', () => { vmSet('quick', { filter: isOn ? 'all' : 'beauty' }); paintQuickBar(); }, isOn ? 'on' : '');
        b.dataset.k = 'beauty';
        el.qft.append(b);
      } else if (k === 'save') {
        el.qSaveBtn.dataset.k = 'save';
        el.qft.append(el.qSaveBtn);
      } else if (k === 'discard') {
        if (dirtyInfo.count > 0 || dirtyInfo.folderChanged) {
          const b = btn('放弃改动', discardAll, 'dng');
          b.dataset.k = 'discard';
          el.qft.append(b);
        }
      } else if (k === 'expand') {
        const b = btn(expandLabel(), toggleAllFolders);
        b.dataset.k = 'expand';
        el.qft.append(b);
      } else if (k === 'pinAll') {
        const b = btn('按键常驻', () => { S.qpinAll = !S.qpinAll; save(); quickDomValid = false; paintQuickBar(); if (quickOn()) renderQuick(); }, S.qpinAll ? 'on' : '');
        b.dataset.k = 'pinAll';
        el.qft.append(b);
      } else if (k === 'folder') {
        const b = btn('新建分组', openAndRun(() => dlgFolder(null))); b.dataset.k = 'folder'; el.qft.append(b);
      } else if (k === 'new') {
        const b = btn('新建正则', openAndRun(() => dlgEdit(null))); b.dataset.k = 'new'; el.qft.append(b);
      } else if (k === 'import') {
        const b = btn('导入', openAndRun(pickImportFiles)); b.dataset.k = 'import'; el.qft.append(b);
      } else if (k === 'duplicate') {
        const b = btn('重复检测', openAndRun(dlgRxDup)); b.dataset.k = 'duplicate'; el.qft.append(b);
      } else if (k === 'organize') {
        const b = btn('按名称整理', openAndRun(dlgRxSort)); b.dataset.k = 'organize'; el.qft.append(b);
      } else if (k === 'sortView') {
        const b = btn('排序查看', openAndRun(dlgRxSortView)); b.dataset.k = 'sortView'; el.qft.append(b);
      } else if (k === 'syncBox') {
        const b = btn('同步柏宝箱', syncBaiBaiGroups); b.dataset.k = 'syncBox'; el.qft.append(b);
      } else if (k === 'detectBox') {
        const b = btn('检测分组', openAndRun(dlgDetectGroups)); b.dataset.k = 'detectBox'; el.qft.append(b);
      } else {
        const meta = rxActionMeta(k, true);
        if (!meta) return;
        const b = btn(meta[0], meta[2], meta[3]);
        b.dataset.k = k;
        el.qft.append(b);
      }
    });
    el.qft.classList.toggle('compact', S.qbarFill === false);
    el.qft.hidden = !el.qft.children.length;
    if (!el.qft.hidden) { rxWatchFade(el.qft); rxQueueFade(el.qft); }
  }


  // === Flicker-free in-place preview diff & real-width proportional scaling (ported verbatim from Script Manager v2.66.19) ===
  function rxMorph(a, b) {
    if (a.nodeType === 3) { if (a.data !== b.data) a.data = b.data; return; }
    for (const { name } of [...a.attributes]) if (!b.hasAttribute(name) && !(name === 'style' && a.dataset?.keepstyle)) a.removeAttribute(name);
    for (const { name, value } of [...b.attributes]) if (a.getAttribute(name) !== value && !(name === 'style' && a.dataset?.keepstyle)) a.setAttribute(name, value);
    if (a.nodeName === 'INPUT') a.checked = b.checked;
    if (!a.dataset?.keep) rxMorphKids(a, [...b.childNodes]);
  }
  function rxMorphKids(parent, next) {
    const key = n => n.nodeName + '|' + (n.classList?.[0] || '');
    const pool = [...parent.childNodes];
    next.forEach((n, i) => {
      const at = pool.findIndex(o => key(o) === key(n));
      const node = at < 0 ? n : pool.splice(at, 1)[0];
      if (node !== n) rxMorph(node, n);
      if (parent.childNodes[i] !== node) parent.insertBefore(node, parent.childNodes[i] || null);
    });
    pool.forEach(n => n.remove());
  }
  const rxRealWidth = node => node?.clientWidth || el.win?.clientWidth || Math.min(P.innerWidth, 420);
  function rxMountScaled(pv, next, W) {
    if (!pv.firstElementChild) pv.append(next); else rxMorph(pv.firstElementChild, next);
    if (pv._scaleRaf) P.cancelAnimationFrame(pv._scaleRaf);
    pv._scaleRaf = P.requestAnimationFrame(() => {
      pv._scaleRaf = 0;
      const card = pv.querySelector('.rxmgr-pv-main'), wrap = pv.querySelector('.rxmgr-pvscale'); if (!card || !wrap) return;
      const wStr = W + 'px'; if (wrap.style.width !== wStr) wrap.style.width = wStr;
      const k = Math.min(1, (card.clientWidth || pv.clientWidth - 20) / W || 1);
      const tStr = `scale(${k})`; if (wrap.style.transform !== tStr) { wrap.style.transform = tStr; wrap.style.transformOrigin = '0 0'; }
      const h0 = Math.ceil(wrap.offsetHeight * k) + 'px';
      if (card.style.height !== h0) { card.style.setProperty('height', h0, 'important'); card.style.setProperty('max-height', 'none', 'important'); }
      const pvh = (parseFloat(h0) + 20) + 'px';
      if (pv.style.height !== pvh) { pv.style.height = pvh; pv.style.minHeight = '0'; }
    });
  }
  function skinRxPreview(pv) {
    const st = window.__stmgr_sm?.getAppearanceState?.();
    const dark = st ? !!st.dark : themeIsDark(S.theme);
    const accHex = st?.acc || hex(pickAccent(dark));
    const knobHex = st?.knob || (lumA(pickAccent(dark)) > 0.6 ? '#26262b' : '#ffffff');
    const bds = st?.borders || S.borders;
    const gOp = st?.glassOpacity ?? S.glassOpacity ?? 82;
    const gBl = st?.glassBlur ?? S.glassBlur ?? 14;
    const fOp = st?.folderRowOpacity ?? S.folderRowOpacity ?? 76;
    pv.dataset.theme = st?.theme || S.theme;
    pv.dataset.mode = dark ? 'dark' : 'light';
    pv.dataset.ctl = st?.ctl || S.ctl;
    pv.dataset.material = st?.material || S.material || 'frosted';
    pv.dataset.folderRowTheme = st?.folderRowTheme || S.folderRowTheme || 'tint';
    pv.dataset.folderArc = (st ? st.folderArcVisible !== false : S.folderArcVisible !== false) ? 'on' : 'off';
    pv.dataset.swColor = (st ? st.swColor !== false : S.swColor !== false) ? 'on' : 'off';
    pv.dataset.poster = (st ? !!st.posterTheme : !!S.posterTheme) ? 'on' : 'off';
    pv.dataset.bdPanel = bds.panel ? 'on' : 'off';
    pv.dataset.bdFolder = bds.folder ? 'on' : 'off';
    pv.dataset.bdRow = bds.row ? 'on' : 'off';
    pv.dataset.bdBtn = bds.btn ? 'on' : 'off';
    pv.dataset.glassEdge = anyBorder(bds) && (st ? st.glassEdge !== false : S.glassEdge !== false) ? 'on' : 'off';
    pv.dataset.glassEdgeStyle = st?.glassEdgeStyle || S.glassEdgeStyle || 'corner';
    pv.dataset.glassReflect = st?.glassEdgeReflect || S.glassEdgeReflect || 'adjacent';
    pv.dataset.diffuseReflect = st?.diffuseReflect || S.diffuseReflect || 'default';
    pv.style.setProperty('--rxmgr-base', (st?.posterTheme && dark) ? '#0f1014' : dark ? '#121215' : '#f6f6f8');
    pv.style.setProperty('--rxmgr-acc', accHex);
    pv.style.setProperty('--rxmgr-knob', knobHex);
    pv.style.setProperty('--rxmgr-dim', String((gOp * 0.0033).toFixed(3)));
    pv.style.setProperty('--rxmgr-glass-opacity', `${gOp}%`);
    pv.style.setProperty('--rxmgr-glass-blur', `${gBl}px`);
    pv.style.setProperty('--rxmgr-glass-main-blur', `${Math.round(gBl * .28)}px`);
    pv.style.setProperty('--rxmgr-folder-solid-opacity', `${fOp}%`);
    pv.style.setProperty('--rxmgr-folder-solid-off-opacity', `${Math.round(fOp * .36)}%`);
    let bg = '';
    try { bg = window.__stmgr_sm?.getBackgroundImage?.() || ''; } catch {}
    if (bg && bg !== 'none') {
      pv.style.backgroundImage = bg.startsWith('url(') ? bg : `url("${bg}")`;
      pv.style.backgroundSize = 'cover';
      pv.style.backgroundPosition = 'center';
    } else {
      pv.style.backgroundImage = dark
        ? 'radial-gradient(circle at 20% 25%, rgba(232,62,140,.28), transparent 45%), radial-gradient(circle at 80% 75%, rgba(21,158,146,.28), transparent 45%), linear-gradient(135deg, #1a1b26, #0f111a)'
        : 'radial-gradient(circle at 20% 25%, rgba(232,62,140,.18), transparent 45%), radial-gradient(circle at 80% 75%, rgba(21,158,146,.18), transparent 45%), linear-gradient(135deg, #e8edf5, #f6f7fb)';
    }
  }
  function pvSampleRow(name, on, sub, folder = false, own = '', upper = '#ffffff', lower = '#E83E8C', showDel = false, countTxt = '', acts = null) {
    const style = folder && own ? `--rxmgr-row-accent:${own};--rxmgr-reflect-color:${upper};--rxmgr-folder-reflect-accent:${lower};--p-row-accent:${own};--p-upper-accent:${upper};--p-lower-accent:${lower}` : '';
    const sw = h('input', { type: 'checkbox', class: 'rxmgr-sw', checked: !!on });
    sw.tabIndex = -1;
    const a = acts || { arrows: false, edit: false, del: !!showDel };
    const actsBox = h('span', { class: 'rxmgr-qacts' }, [
      h('button', { type: 'button', class: 'rxmgr-ar2', disabled: true, style: a.arrows ? '' : 'display:none' }, h('i', { class: 'fa-solid fa-arrow-up' })),
      h('button', { type: 'button', class: 'rxmgr-ar2', disabled: true, style: a.arrows ? '' : 'display:none' }, h('i', { class: 'fa-solid fa-arrow-down' })),
      h('button', { type: 'button', class: 'rxmgr-ar2', disabled: true, style: a.edit ? '' : 'display:none' }, penI()),
      h('button', { type: 'button', class: 'rxmgr-ar2 dng', disabled: true, style: a.del ? '' : 'display:none' }, trashI()),
    ]);
    return h('div', { class: 'rxmgr-row rxmgr-pv-row' + (folder ? ' fd' : '') + (sub ? ' sub' : '') + (on ? '' : ' off'), style }, [
      folder ? h('span', { class: 'rxmgr-chev' }, folderChevron(true)) : null,
      folder ? h('i', { class: 'fa-solid fa-folder rxmgr-pv-folder-icon' }) : null,
      h('div', { class: 'rxmgr-nm' }, h('div', { class: 'n' }, name + countTxt)),
      actsBox,
      sw,
      folder ? h('span', { class: 'rxmgr-folder-arc-layer', 'aria-hidden': 'true' }) : null,
    ]);
  }
  function dlgRxTopTools() {
    const pv = h('div', { class: 'rxmgr-qprev stmgr-real-pv' });
    const list = h('div');
    const paint = () => {
      skinRxPreview(pv);
      const t = rxTopTools();
      const ordered = orderedRxKeys(RX_TOP_ITEMS.map(x => x[0]), S.toolOrder, !!S.toolSortOn);
      const btnMap = {
        beauty: '✦ 仅美化',
        vm: '◉ 全部',
        dir: '⇅ 正序',
        cfg: '⚙ 视图',
        tool: '▾ 工具',
        ...Object.fromEntries(RX_TOP_ITEMS),
      };
      const pvScroll = h('div', { class: 'rxmgr-tool-scroll' }, ordered.filter(k => t[k]).map(k => h('button', { type: 'button', class: 'rxmgr-b', style: 'white-space:nowrap;' }, btnMap[k])));
      const topRow = h('div', { class: 'rxmgr-tool rxmgr-tool-top' + (S.toolScroll ? ' nowrap' : '') + (S.toolScroll && S.toolFix !== false ? ' fix' : ''), style: 'pointer-events:none;padding:6px 8px 4px;' }, [
        h('div', { class: 'rxmgr-sbox', style: S.toolScroll && S.toolFix !== false ? '' : 'flex:1;min-width:90px;' }, h('input', { class: 'rxmgr-in', placeholder: '搜索名称或正则…', disabled: true })),
        pvScroll,
      ]);
      const inner = h('div', { class: 'rxmgr-pvscale', 'data-keepstyle': '1' }, [
        topRow,
        h('div', { class: 'rxmgr-pvrows' }, [
          pvSampleRow('默认分组', true, false, true, '', '#ffffff', '#E83E8C', false, '（12）'),
          pvSampleRow('示例分组（玫红）', true, false, true, '#E83E8C', '#ffffff', '#159E92', false, '（5）'),
          pvSampleRow('已启用的正则', true, true, false),
        ]),
      ]);
      const next = h('div', { class: 'rxmgr-win rxmgr-qwin-pv rxmgr-pv-main', 'data-keepstyle': '1', style: 'pointer-events:none;' }, inner);
      rxMountScaled(pv, next, rxRealWidth(el.win));
      rxQueueFade(pv.querySelector('.rxmgr-tool-scroll'));
    };
    const draw = () => {
      list.textContent = '';
      list.append(
        lbl('工具栏排版'),
        swRow('单行横向滑动', !!S.toolScroll, v => { S.toolScroll = v; save(); applyTopToolsVisibility(); draw(); paint(); }),
        ...(S.toolScroll ? [swRow('固定搜索栏', S.toolFix !== false, v => { S.toolFix = v; save(); applyTopToolsVisibility(); paint(); })] : []),
        buildRxSortSection(
          RX_TOP_ITEMS.map(([k, label]) => ({ key: k, label, active: !!rxTopTools()[k] })),
          () => S.toolSortOn, v => { S.toolSortOn = v; },
          () => S.toolOrder, v => { S.toolOrder = v; },
          () => { applyTopToolsVisibility(); paint(); }
        ),
        lbl('按钮显隐'),
        ...RX_TOP_ITEMS.map(([k, label]) => swRow(label, !!rxTopTools()[k], v => {
          S.topTools = { ...rxTopTools(), [k]: v };
          save(); applyTopToolsVisibility(); draw(); paint();
        })),
      );
    };
    draw(); paint();
    modal('自定义工具按钮外显（正则）', [pv, list], [
      { text: '恢复默认', fn: () => { S.topTools = { beauty: true, vm: true, dir: true, cfg: true, tool: true }; S.toolSortOn = false; S.toolOrder = []; S.toolScroll = false; save(); applyTopToolsVisibility(); draw(); paint(); return false; } },
      { text: '完成', cls: 'pri' },
    ], { wide: true, tall: true, bodyClass: 'rxmgr-tool-external-scroll' });
  }
  function dlgRxSbBar() {
    const pv = h('div', { class: 'rxmgr-qprev stmgr-real-pv' });
    const list = h('div');
    const lblMap = Object.fromEntries(RX_SB_ITEMS);
    const paint = () => {
      skinRxPreview(pv);
      const ks = orderedRxKeys(RX_SB_ITEMS.map(x => x[0]), S.sbOrder, !!S.sbSortOn).filter(k => rxSbBar().includes(k));
      const scrolling = S.sbOverflowScroll !== false;
      const box = h('div', { class: 'rxmgr-sbbox' + (scrolling ? '' : ' wrap') }, ks.map(k => h('button', { type: 'button', class: 'rxmgr-b' + (k === 'new' || k === 'import' ? ' pri' : '') }, lblMap[k] || k)));
      const row = h('div', { class: 'rxmgr-sbr' + (scrolling ? ' nowrap' : '') }, [h('b', {}, '已选 0'), h('div', { class: 'rxmgr-sbscroll' }, box)]);
      const sb = h('div', { class: 'rxmgr-sb' + (S.sbStyle !== 'dock' ? ' is-float pv-float' : '') + (S.sbStyle === 'wide' ? ' is-wide' : '') }, row);
      const inner = h('div', { class: 'rxmgr-pvscale', 'data-keepstyle': '1' }, sb);
      const next = h('div', { class: 'rxmgr-win rxmgr-qwin-pv rxmgr-pv-main', 'data-keepstyle': '1', style: 'pointer-events:none;' }, inner);
      rxMountScaled(pv, next, rxRealWidth(el.sb || el.win));
      rxQueueFade(pv.querySelector('.rxmgr-sbbox'));
    };
    const draw = () => {
      list.textContent = '';
      list.append(
        lbl('底栏样式'),
        seg([['dock', '贴底'], ['pill', '悬浮胶囊'], ['wide', '宽版方角']], S.sbStyle || 'pill', v => { S.sbStyle = v; S.sbFloat = v !== 'dock'; save(); draw(); paint(); updBar(); }),
        swRow('超出时横向滑动', S.sbOverflowScroll !== false, v => { S.sbOverflowScroll = v; save(); paint(); updBar(); }),
        buildRxSortSection(
          RX_SB_ITEMS.map(([k, label]) => ({ key: k, label, active: rxSbBar().includes(k) })),
          () => S.sbSortOn, v => { S.sbSortOn = v; },
          () => S.sbOrder, v => { S.sbOrder = v; },
          () => { paint(); updBar(); }
        ),
        lbl('待机时显示的按钮'),
        ...RX_SB_ITEMS.map(([k, label]) => swRow(label, rxSbBar().includes(k), v => {
          const cur = new Set(rxSbBar());
          if (v) cur.add(k); else cur.delete(k);
          S.sbBar = RX_SB_ITEMS.map(x => x[0]).filter(x => cur.has(x));
          save(); draw(); paint(); updBar();
        })),
      );
    };
    draw(); paint();
    modal('主面板底栏按钮（正则）', [pv, list], [
      { text: '恢复默认', fn: () => { S.sbBar = ['new', 'import', 'selExpand', 'range']; S.sbSortOn = false; S.sbOrder = []; S.sbOverflowScroll = true; S.sbStyle = 'pill'; S.sbFloat = true; save(); draw(); paint(); updBar(); return false; } },
      { text: '完成', cls: 'pri' },
    ], { wide: true, tall: true, bodyClass: 'rxmgr-tool-external-scroll' });
  }
  function dlgRxQuickCfg() {
    const pv = h('div', { class: 'rxmgr-qprev stmgr-real-pv' });
    const list = h('div');
    const lblMap = Object.fromEntries(RX_QB_ITEMS);
    const paint = () => {
      skinRxPreview(pv);
      const qv = rxQView();
      const bar = orderedRxKeys(RX_QB_ITEMS.map(x => x[0]), S.qbarOrder, !!S.qbarSortOn).filter(k => rxQBar().includes(k));
      const viewBtns = [];
      if (qv.filter) viewBtns.push(h('button', { type: 'button', class: 'rxmgr-qic' }, h('i', { class: 'fa-solid fa-wand-magic-sparkles' })));
      if (qv.statusFilter) viewBtns.push(h('button', { type: 'button', class: 'rxmgr-qic' }, h('i', { class: 'fa-solid fa-eye' })));
      if (qv.dir) viewBtns.push(h('button', { type: 'button', class: 'rxmgr-qic' }, h('i', { class: 'fa-solid fa-arrow-down-1-9' })));
      if (qv.gear) viewBtns.push(h('button', { type: 'button', class: 'rxmgr-qic' }, svgI(GEAR)));
      const tabs = h('div', { class: 'rxmgr-tabs' }, [
        h('button', { type: 'button', class: 'rxmgr-tab on' }, '全局'),
        h('button', { type: 'button', class: 'rxmgr-tab' }, '预设'),
        h('button', { type: 'button', class: 'rxmgr-tab' }, '角色卡'),
        viewBtns.length ? h('span', { class: 'rxmgr-qvw' }, viewBtns) : null,
      ]);
      const searchPv = h('div', { class: 'rxmgr-sbox', style: 'margin:0 6px 4px;' + (S.qsearch !== false ? '' : 'display:none;') }, h('input', { class: 'rxmgr-in', placeholder: '搜索名称…', disabled: true }));
      const ft = h('div', { class: 'rxmgr-qft' + (S.qbarFill === false ? ' compact' : ''), style: bar.length ? '' : 'display:none;' }, bar.map(k => h('button', { type: 'button', class: 'rxmgr-b' + (k === 'pinAll' && S.qpinAll ? ' on' : '') }, lblMap[k] || k)));
      const next = h('div', { class: 'rxmgr-win rxmgr-qwin rxmgr-qwin-pv stmgr-real-pv-win', style: 'pointer-events:none;' }, [
        h('div', { class: 'rxmgr-qhd' }, [
          h('b', {}, [h('i', { class: 'fa-solid fa-wand-magic-sparkles', style: 'margin-right:5px;opacity:.85' }), '正则快捷']),
          h('span', { class: 'rxmgr-sync', style: 'flex:1' }, '✓ 已同步'),
          h('span', { class: 'rxmgr-qic' }, svgI('M3 11l9-8 9 8M5 9.5V21h14V9.5M10 21v-6h4v6')),
          h('span', { class: 'rxmgr-qic' }, svgI('M6 6l12 12M18 6L6 18')),
        ]),
        tabs,
        searchPv,
        h('div', { class: 'rxmgr-list', style: 'padding:4px 8px;' }, [
          pvSampleRow('默认分组', true, false, true, '', '#ffffff', '#E83E8C', false, S.qCount !== false ? '（12）' : '', { arrows: qPinned('arrows'), edit: qPinned('edit'), del: qPinned('del') }),
          pvSampleRow('已启用的正则', true, true, false, '', '#ffffff', '#E83E8C', false, '', { arrows: qPinned('arrows'), edit: qPinned('edit'), del: qPinned('del') }),
          pvSampleRow('已关闭的正则', false, true, false, '', '#ffffff', '#E83E8C', false, '', { arrows: qPinned('arrows'), edit: qPinned('edit'), del: qPinned('del') }),
          pvSampleRow('示例分组（玫红）', true, false, true, '#E83E8C', '#ffffff', '#159E92', false, S.qCount !== false ? '（5）' : '', { arrows: qPinned('arrows'), edit: qPinned('edit'), del: qPinned('del') }),
          pvSampleRow('已启用的正则', true, true, false, '', '#ffffff', '#E83E8C', false, '', { arrows: qPinned('arrows'), edit: qPinned('edit'), del: qPinned('del') }),
        ]),
        ft,
      ]);
      if (!pv.firstElementChild) pv.append(next); else rxMorph(pv.firstElementChild, next);
      rxQueueFade(pv.querySelector('.rxmgr-qft'));
    };
    const draw = () => {
      list.textContent = '';
      list.append(
        swRow('按钮少时自动铺满', S.qbarFill !== false, v => { S.qbarFill = v; save(); paintQuickBar(); paint(); }),
        buildRxSortSection(
          RX_QB_ITEMS.map(([k, label]) => ({ key: k, label, active: rxQBar().includes(k) })),
          () => S.qbarSortOn, v => { S.qbarSortOn = v; },
          () => S.qbarOrder, v => { S.qbarOrder = v; },
          () => { paintQuickBar(); paint(); }
        ),
        lbl('底部按钮'),
        ...RX_QB_ITEMS.map(([k, label]) => swRow(label, rxQBar().includes(k), v => {
          const cur = new Set(rxQBar());
          if (v) cur.add(k); else cur.delete(k);
          S.qbar = RX_QB_ITEMS.map(x => x[0]).filter(x => cur.has(x));
          save(); draw(); paintQuickBar(); paint();
        })),
        lbl('条目'),
        swRow('显示分组数量', S.qCount !== false, v => { S.qCount = v; save(); quickDomValid = false; if (quickOn()) renderQuick(); paint(); }),
        swRow('显示上下移动按钮（↑↓）', !!S.qarrows, v => { S.qarrows = v; save(); quickDomValid = false; if (quickOn()) renderQuick(); paint(); }),
        swRow('显示编辑按钮（小铅笔）', !!S.qedit, v => { S.qedit = v; save(); quickDomValid = false; if (quickOn()) renderQuick(); paint(); }),
        swRow('显示删除按钮（垃圾桶）', !!S.qDel, v => { S.qDel = v; save(); quickDomValid = false; if (quickOn()) renderQuick(); paint(); }),
        lbl('顶部组件 · 可单独显示'),
        swRow('显示搜索栏', S.qsearch !== false, v => { const hadQ = !!qq2; S.qsearch = v; save(); syncQuickSearchVis(); if (hadQ && !v && quickOn()) renderQuick(); paint(); }),
        lbl('标签栏 · 可单独显示'),
        swRow('显示仅美化筛选按钮', !!rxQView().filter, v => { S.qview = { ...rxQView(), filter: v }; save(); syncQuickTabs(); paint(); }),
        swRow('显示状态筛选按钮（全部 / 已开启 / 已禁用）', !!rxQView().statusFilter, v => { S.qview = { ...rxQView(), statusFilter: v }; save(); syncQuickTabs(); paint(); }),
        swRow('显示排序方向按钮', !!rxQView().dir, v => { S.qview = { ...rxQView(), dir: v }; save(); syncQuickTabs(); paint(); }),
        swRow('显示列表视图按钮（齿轮）', !!rxQView().gear, v => { S.qview = { ...rxQView(), gear: v }; save(); syncQuickTabs(); paint(); }),
        h('button', { class: 'rxmgr-b', style: 'width:100%;min-height:40px;margin-top:6px', onclick: () => dlgVm('quick') }, '快捷面板的列表视图 ›'),
      );
    };
    draw(); paint();
    modal('快捷面板配置（正则）', [pv, list], [
      { text: '恢复默认', fn: () => { S.qbar = ['beauty', 'save', 'undo']; S.qbarSortOn = false; S.qbarOrder = []; S.qbarFill = true; S.qCount = true; S.qDel = true; S.qarrows = false; S.qedit = false; S.qpinAll = false; S.qsearch = true; S.qview = { filter: true, statusFilter: true, dir: true, gear: true }; save(); quickDomValid = false; syncQuickSearchVis(); syncQuickTabs(); draw(); paintQuickBar(); if (quickOn()) renderQuick(); paint(); return false; } },
      { text: '完成', cls: 'pri' },
    ], { wide: true, tall: true, bodyClass: 'rxmgr-tool-external-scroll' });
  }
  function syncQuickTabs() {
    if (!el.qtabs) return;
    const vc = S.vm.quick;
    el.qtabs.textContent = '';
    [['global', '全局'], ['preset', '预设'], ['character', '角色卡']].forEach(([v, t]) => el.qtabs.append(h('button', { class: 'rxmgr-tab' + (S.scope === v ? ' on' : ''), onclick: () => switchScope(v) }, t)));
    const qvCfg = rxQView();
    const vwBtns = [
      qvCfg.filter ? h('button', { class: 'rxmgr-qic' + (isBeautyFilter(vc.filter) ? ' on' : ''), title: '仅看美化', onclick: () => toggleBeautyFilter('quick') }, h('i', { class: 'fa-solid fa-wand-magic-sparkles' })) : null,
      qvCfg.statusFilter ? h('button', { class: 'rxmgr-qic' + ((vc.filter === 'on' || vc.filter === 'off' || vc.filter === 'beauty_on' || vc.filter === 'beauty_off') ? ' on' : ''), title: '显示：' + ({ all: '全部', on: '已开启', off: '已禁用', beauty: '美化(全部)', beauty_on: '美化(已开)', beauty_off: '美化(已禁)' }[vc.filter] || '全部'), onclick: () => cycleStatusFilter('quick') }, h('i', { class: 'fa-solid ' + ((vc.filter === 'on' || vc.filter === 'beauty_on') ? 'fa-toggle-on' : (vc.filter === 'off' || vc.filter === 'beauty_off') ? 'fa-toggle-off' : 'fa-eye') })) : null,
      qvCfg.dir ? h('button', { class: 'rxmgr-qic' + (vc.dir === 'desc' ? ' on' : ''), title: '正/倒序', onclick: () => vmSet('quick', { dir: vc.dir === 'desc' ? 'asc' : 'desc' }) }, h('i', { class: 'fa-solid ' + (vc.dir === 'desc' ? 'fa-arrow-up-9-1' : 'fa-arrow-down-1-9') })) : null,
      qvCfg.gear ? h('button', { class: 'rxmgr-qic' + (vmActive(vc) ? ' on' : ''), title: '筛选与视图', onclick: () => dlgVm('quick') }, svgI(GEAR)) : null,
    ].filter(Boolean);
    if (vwBtns.length) el.qtabs.append(h('span', { class: 'rxmgr-qvw' }, vwBtns));
  }
  function renderQuick() {
    if (!el.qlist || !quickOn()) return; // 快捷面板没打开时不重建（openQuick() 会自己渲染）
    quickRowById.clear();
    const vc = S.vm.quick;
    const vt = vmActive(vc) ? viewTreesFor(vc) : trees;
    const st = el.qlist.scrollTop, k = qq2.trim().toLowerCase();
    const jobs = [];
    syncQuickTabs();
    syncQuickSearchVis();
    if (el.qft) { const kb = el.qft.querySelector('[data-k="beauty"]'); if (kb) kb.classList.toggle('on', isBeautyFilter(vc.filter)); }
    const lockMove = !!k || vmActive(vc);
    for (let ni = 0; ni < vt.length; ni++) {
      const n = vt[ni], nFirst = ni === 0, nLast = ni === vt.length - 1;
      if (n.type !== 'folder') { if (rowVisible(n, k, 'all')) jobs.push(() => qRow(n, false, nFirst, nLast, lockMove)); continue; }
      const fm = !k || (n.name || '').toLowerCase().includes(k), isOpen = k ? true : !!S.open[n.id];
      const kids = n.scripts.filter(s => fm || rowVisible(s, k, 'all'));
      if (!fm && !kids.length) continue;
      const tg = () => { if (S.accordion && !isOpen) S.open = {}; S.open[n.id] = !isOpen; save(); renderQuick(); };
      jobs.push(() => { const fr = h('div', { class: 'rxmgr-row fd', 'data-id': n.id, style: okColor(n.color) ? `--rxmgr-row-accent:${n.color}` : '' }, [
        h('button', { class: 'rxmgr-chev', onclick: tg }, folderChevron(isOpen)),
        h('div', { class: 'rxmgr-nm', onclick: tg }, h('div', { class: 'n' }, [fIcon(n), ' ', ...hlNodes(n.name || '', qq2), `（${n.scripts.length}）`])),
        qRowActs(n.id, nFirst, nLast, () => dlgFolder(n.id), () => dlgDelFolder(n.id), lockMove, n.id === DEFAULT_GROUP_ID),
        h('input', { type: 'checkbox', class: 'rxmgr-sw', title: '分组总开关（含非显示项时仅暂存）', checked: n.scripts.length ? n.scripts.some(x => !!x.enabled) : n.enabled !== false, onchange: e => toggleFolderSwitch(n.id, e.target.checked) }),
        h('span', { class: 'rxmgr-folder-arc-layer', 'aria-hidden': 'true' }),
      ]);
      quickRowById.set(n.id, fr); return fr; });
      if (isOpen) {
        for (let si = 0; si < kids.length; si++) {
          const s = kids[si];
          jobs.push(() => qRow(s, true, si === 0, si === kids.length - 1, lockMove));
        }
      }
    }
    if (!jobs.length) jobs.push(() => h('div', { class: 'rxmgr-empty' }, vc.filter === 'beauty' ? '没有美化正则' : '没有匹配的正则'));
    paintList(el.qlist, jobs, st, () => {
      quickDomValid = true;
      syncFolderRefraction(el.qlist);
      paintQuickBar();
      syncDirtyUI();
    }, () => syncFolderRefraction(el.qlist));
  }
  function openQuick() {
    if (window.__stmgr_coord && !window.__stmgr_coord.isEnabled()) return;
    try { window.__stmgr_sm?.close?.(); window.__stmgr_sm?.closeQuick?.(); window.__stmgr_coord?.setActivePane?.('regex'); } catch {}
    if (el.root.classList.contains('on')) close();
    el.quick.classList.add('on'); liftRoot(el.quick); applyTheme(); syncQuickSearchVis(); syncQuickTabs(); paintQuickBar();
    const _ow = ownerKey(S.scope);
    const _sameScope = loadedOnce && !loadFail && baseScope === S.scope && baseOwner === _ow;
    if (!_sameScope) {
      load();
      renderQuick();
    } else if (!quickDomValid || !el.qlist?.childNodes?.length) {
      renderQuick();
    } else {
      paintQuickBar();
      syncDirtyUI();
    }
    placeQuick();
    if (_sameScope && !dirtyInfo.count && !dirtyInfo.folderChanged) {
      const _scSnap = S.scope, _owSnap = _ow;
      P.requestAnimationFrame(() => setTimeout(() => {
        if (!quickOn() || dragging || dirtyInfo.count || dirtyInfo.folderChanged) return;
        if (S.scope !== _scSnap || ownerKey(S.scope) !== _owSnap) return;
        const _rawSig = fastRawRegexFingerprint(_scSnap);
        const _bbSig = baiBaiBucketSig(_scSnap, _owSnap);
        if (_rawSig !== baseRawSig || _bbSig !== baseBbSig) {
          load();
          renderQuick();
        }
      }, 80));
    }
  }
  function hideQuick() {
    try { el.quick.hidePopover?.(); } catch {}
    try { if (el.quick.open) el.quick.close(); else el.quick.removeAttribute('open'); } catch {}
    el.quick.querySelectorAll('.rxmgr-mask,.rxmgr-toast').forEach(n => n.remove());
    el.quick.classList.remove('on');
  }
  const closeQuick = () => { hideQuick(); ballWake(); reliftBall(); };
  const ballOpen = () => {
    const quickVis = quickOn() && (() => { try { return !el.quick.showPopover || el.quick.matches(':popover-open'); } catch { return true; } })();
    const mainVis = el.root.classList.contains('on') && (() => { try { return !el.root.showPopover || el.root.matches(':popover-open'); } catch { return true; } })();
    if (ballCfg().action !== 'quick') {
      if (mainVis) close(); else open();
    } else {
      if (quickVis) closeQuick(); else openQuick();
    }
  };

  // ---------- 悬浮球（完整复用） ----------
  const BD = { action: 'main', entries: { quick: true, menu: true, float: true }, kind: 'emoji', emoji: '🧩', baseMode: 'transparent', color: '#8b5cf6', baseColor: '#8b5cf6', opacity: 100, edgeHide: true, edgeOpacity: 38, size: 48, remember: true };
  let BC = null, ballEl = null, bResize = null, bDragCleanup = null, bSleepAfterClose = null;
  const ballCfg = () => BC || (BC = Object.assign({}, BD, jget(K.ball, {})));
  const setBall = patch => { BC = Object.assign({}, ballCfg(), patch); jset(K.ball, BC); return BC; };
  const ballWake = () => { try { bSleepAfterClose && bSleepAfterClose(); } catch {} };
  function applyBallLook(button) {
    if (!button) return;
    const c = ballCfg(), isPrev = button.id === BPREV, transparent = c.baseMode === 'transparent';
    button.replaceChildren();
    const imp = (k, v) => button.style.setProperty(k, v, 'important');
    imp('width', c.size + 'px'); imp('height', c.size + 'px'); imp('min-width', c.size + 'px'); imp('min-height', c.size + 'px');
    imp('padding', '0'); imp('margin', '0'); imp('border', transparent ? 'none' : '1px solid rgba(255,255,255,.42)');
    imp('border-radius', transparent ? '0' : '50%'); imp('background', transparent ? 'transparent' : c.baseColor);
    imp('box-shadow', transparent ? 'none' : '0 5px 18px rgba(0,0,0,.24)');
    imp('position', isPrev ? 'relative' : 'fixed'); imp('z-index', '2147483646'); imp('pointer-events', 'auto');
    imp('display', 'flex'); imp('align-items', 'center'); imp('justify-content', 'center');
    imp('touch-action', 'none'); imp('cursor', isPrev ? 'default' : 'grab');
    button.style.fontSize = Math.round(c.size * .48) + 'px';
    button.style.opacity = String(c.opacity / 100);
    button.textContent = c.emoji || BD.emoji;
    button.title = c.action === 'quick' ? '打开正则快捷开关' : '打开正则管理器';
  }
  function clampBallPos(button, margin = 3) {
    if (!button?.isConnected) return;
    const r = button.getBoundingClientRect(), w = r.width || 48, hh = r.height || w;
    const vw = P.innerWidth || 360, vh = P.innerHeight || 640;
    button.style.left = Math.max(margin, Math.min(vw - w - margin, r.left)) + 'px';
    button.style.top = Math.max(margin, Math.min(vh - hh - margin, r.top)) + 'px';
    button.style.right = 'auto'; button.style.bottom = 'auto';
  }
  function applyBallDock(button) {
    if (!button?.isConnected) return;
    const c = ballCfg();
    button.dataset.rxDock = ''; button.style.transform = 'none'; button.style.opacity = String(c.opacity / 100);
    if (!c.edgeHide) return;
    clampBallPos(button, 3);
    const r = button.getBoundingClientRect(), vw = P.innerWidth || 360, th = Math.max(28, Math.round((r.width || c.size) * .7));
    if (r.left <= th) { button.dataset.rxDock = 'left'; button.style.transform = 'translate3d(-50%,0,0)'; button.style.opacity = String(c.edgeOpacity / 100); }
    else if (vw - r.right <= th) { button.dataset.rxDock = 'right'; button.style.transform = 'translate3d(50%,0,0)'; button.style.opacity = String(c.edgeOpacity / 100); }
  }
  function attachBallDrag(button) {
    let pid = null, sx = 0, sy = 0, il = 0, it = 0, dx = 0, dy = 0, moved = false, active = false, undock = false, revealTimer = null;
    const beginReveal = () => { clearTimeout(revealTimer); revealTimer = setTimeout(() => { if (button.isConnected && !active) applyBallDock(button); }, 2200); };
    bSleepAfterClose = () => { if (button.isConnected) { clearTimeout(revealTimer); beginReveal(); } };
    const release = () => { D.removeEventListener('pointermove', onMove, { capture: true }); D.removeEventListener('pointerup', onUp, { capture: true }); D.removeEventListener('pointercancel', onUp, { capture: true }); active = false; pid = null; };
    bDragCleanup = release;
    const onMove = e => {
      if (!active || e.pointerId !== pid) return;
      dx = e.clientX - sx; dy = e.clientY - sy;
      if (!moved && Math.hypot(dx, dy) > 5) { moved = true; undock = false; }
      if (!moved) return;
      if (e.cancelable) e.preventDefault();
      button.style.transform = `translate3d(${dx}px,${dy}px,0)`;
    };
    const onUp = e => {
      if (e.pointerId !== pid) return;
      release();
      if (moved) {
        button.style.left = (il + dx) + 'px'; button.style.top = (it + dy) + 'px'; button.style.transform = 'none';
        clampBallPos(button, 3);
        if (ballCfg().remember) { const r = button.getBoundingClientRect(); jset(K.bpos, { left: r.left, top: r.top }); }
        setTimeout(() => applyBallDock(button), 450);
      } else if (undock) { undock = false; button.style.transform = 'none'; button.style.opacity = String(ballCfg().opacity / 100); beginReveal(); }
      else { ballOpen(); }
    };
    button.addEventListener('pointerdown', e => {
      if (!e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0)) return;
      clearTimeout(revealTimer); pid = e.pointerId; sx = e.clientX; sy = e.clientY;
      const r = button.getBoundingClientRect(), side = button.dataset.rxDock || '';
      undock = !!side; il = r.left + (side === 'left' ? r.width / 2 : side === 'right' ? -r.width / 2 : 0); it = r.top;
      button.style.left = il + 'px'; button.style.top = it + 'px'; button.style.right = 'auto'; button.style.bottom = 'auto'; button.style.transform = 'none';
      dx = dy = 0; moved = false; active = true;
      D.addEventListener('pointermove', onMove, { capture: true, passive: false });
      D.addEventListener('pointerup', onUp, { capture: true });
      D.addEventListener('pointercancel', onUp, { capture: true });
    }, { passive: true });
  }
  function updateEntryVisibility(sharedEntries) {
    const src = sharedEntries || window.__stmgr_sm?.getBallCfg?.()?.entries || ballCfg().entries || { quick: true, menu: true, float: true };
    const extOn = !window.__stmgr_coord || window.__stmgr_coord.isEnabled();
    const wand = D.getElementById(WAND), b = D.getElementById(BALL);
    if (wand) wand.style.display = (extOn && src.menu !== false) ? '' : 'none';
    if (b) b.style.display = (extOn && src.float !== false) ? 'flex' : 'none';
    try {
      const cur = typeof getScriptButtons === 'function' ? (getScriptButtons() || []) : null;
      if (cur && typeof replaceScriptButtons === 'function') {
        const next = cur.map(x => x?.name === BTN ? { ...x, visible: extOn && src.quick !== false } : x);
        if (!cur.some(x => x?.name === BTN)) next.push({ name: BTN, visible: extOn && src.quick !== false });
        replaceScriptButtons(next);
      }
    } catch {}
  }
  function injectBall() {
    D.getElementById(BALL)?.remove();
    const b = D.createElement('button'); b.id = BALL; b.type = 'button';
    Object.assign(b.style, { position: 'fixed', zIndex: '2147483646', pointerEvents: 'auto', left: 'auto', top: 'auto', right: '4px', bottom: '124px', display: 'flex', touchAction: 'none', userSelect: 'none' });
    const pos = jget(K.bpos, null);
    if (pos && ballCfg().remember && Number.isFinite(pos.left) && Number.isFinite(pos.top)) { b.style.left = pos.left + 'px'; b.style.top = pos.top + 'px'; b.style.right = 'auto'; b.style.bottom = 'auto'; }
    D.body.append(b);
    // Android WebView 下悬浮球自动退回普通高优先级 fixed 显示，避免触发输入法/粘贴时 Top Layer SIGSEGV 闪退。
    try { if (!_isAndroidWebView() && typeof b.showPopover === 'function') { b.setAttribute('popover', 'manual'); b.showPopover(); } } catch {}
    attachBallDrag(b); ballEl = b; applyBallLook(b);
    P.requestAnimationFrame(() => applyBallDock(b));
    updateEntryVisibility();
    bResize = () => { if (ballEl?.style.left && ballEl.style.left !== 'auto') { clampBallPos(ballEl); applyBallDock(ballEl); } };
    P.addEventListener('resize', bResize, { passive: true });
  }
  function dlgBall() {
    const c = ballCfg();
    const prev = h('button', { type: 'button', id: BPREV });
    const entries = { quick: c.entries?.quick !== false, menu: c.entries?.menu !== false, float: c.entries?.float !== false };
    const refresh = () => { applyBallLook(prev); const live = D.getElementById(BALL); if (live) { applyBallLook(live); applyBallDock(live); } updateEntryVisibility(); };
    const body = h('div', { class: 'rxmgr-fl' }, [
      h('div', { class: 'rxmgr-fl-stage' }, [prev]),
      lbl('点击悬浮球打开'),
      h('label', { class: 'rxmgr-pk' }, [radio('rxact', c.action !== 'quick', () => { setBall({ action: 'main' }); refresh(); }), '正则管理器主页']),
      h('label', { class: 'rxmgr-pk' }, [radio('rxact', c.action === 'quick', () => { setBall({ action: 'quick' }); refresh(); }), '快捷开关小面板（快速切美化）']),
      lbl('入口显示'),
      swRow('快速回复区按钮', entries.quick, v => { entries.quick = v; if (!entries.quick && !entries.menu && !entries.float) entries.quick = true; setBall({ entries }); refresh(); }),
      swRow('魔法棒菜单入口', entries.menu, v => { entries.menu = v; if (!entries.quick && !entries.menu && !entries.float) entries.quick = true; setBall({ entries }); refresh(); }),
      swRow('悬浮球入口', entries.float, v => { entries.float = v; if (!entries.quick && !entries.menu && !entries.float) entries.quick = true; setBall({ entries }); refresh(); }),
      lbl('悬浮球文字/Emoji'),
      h('input', { class: 'rxmgr-in', maxlength: 8, value: c.emoji, oninput: e => { setBall({ emoji: e.target.value.trim() || BD.emoji }); refresh(); } }),
      lbl('底色模式'),
      h('label', { class: 'rxmgr-pk' }, [radio('rxbase', c.baseMode === 'transparent', () => { setBall({ baseMode: 'transparent' }); refresh(); }), '透明 / 无底色']),
      h('label', { class: 'rxmgr-pk' }, [radio('rxbase', c.baseMode !== 'transparent', () => { setBall({ baseMode: 'color' }); refresh(); }), '有色圆形底图']),
      swRow('贴边自动收起一半', c.edgeHide !== false, v => { setBall({ edgeHide: v }); refresh(); }),
      btn('重置悬浮球位置', () => { try { LS.removeItem(K.bpos); } catch {} const b = D.getElementById(BALL); if (b) { Object.assign(b.style, { left: 'auto', top: 'auto', right: '4px', bottom: '124px' }); applyBallDock(b); } toast('位置已重置'); }),
    ]);
    modal('悬浮球设置', body, [{ text: '完成', cls: 'pri' }]);
    refresh();
  }

  // ---------- 构建主界面与快捷面板 ----------
  const GEAR = 'M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z';
  const CSS = `
:is(#rxmgr-root,#rxmgr-quick){--rxmgr-fg:var(--SmartThemeBodyColor,#ddd);--rxmgr-bg:var(--SmartThemeBlurTintColor,transparent);--rxmgr-bd:var(--SmartThemeBorderColor,#555);--rxmgr-acc:var(--SmartThemeQuoteColor,#6aa9ff);--rxmgr-base:#121215;--rxmgr-tint:color-mix(in srgb,var(--rxmgr-acc) 16%,transparent);--rxmgr-line:color-mix(in srgb,var(--rxmgr-fg) 45%,transparent);--rxmgr-knob:#fff;--rxmgr-list-font:11px;position:fixed;inset:0;width:100vw;height:100dvh;max-width:none;max-height:none;margin:0;padding:0;border:0;overflow:visible;z-index:2147483647;display:none;align-items:center;justify-content:center;background:rgba(0,0,0,.55);color:var(--rxmgr-fg)}
:is(#rxmgr-root,#rxmgr-quick)[popover]{width:100vw;height:100dvh;max-width:none;max-height:none;margin:0;padding:0;border:0;overflow:visible;color:var(--rxmgr-fg)}
:is(#rxmgr-root,#rxmgr-quick)[data-theme=light]{--rxmgr-fg:#222;--rxmgr-bg:transparent;--rxmgr-bd:#c4c4cc;--rxmgr-line:#8a8a96;--rxmgr-acc:#2f6fd6}
:is(#rxmgr-root,#rxmgr-quick)[data-theme=dark]{--rxmgr-fg:#e8e8ec;--rxmgr-bg:transparent;--rxmgr-bd:#42424c;--rxmgr-line:#42424c;--rxmgr-acc:#6aa9ff}
:is(#rxmgr-root,#rxmgr-quick)[data-mode=dark]{color-scheme:dark}:is(#rxmgr-root,#rxmgr-quick)[data-mode=light]{color-scheme:light}
:is(#rxmgr-root,#rxmgr-quick).on{display:flex}:is(#rxmgr-root,#rxmgr-quick) *{box-sizing:border-box}
.rxmgr-win,.rxmgr-box{background-color:var(--rxmgr-base);background-image:linear-gradient(var(--rxmgr-bg),var(--rxmgr-bg));color:var(--rxmgr-fg);border:1px solid var(--rxmgr-line)}
:is(#rxmgr-root,#rxmgr-quick)[data-material=classic]{--rxmgr-panel-bg:var(--rxmgr-base);--rxmgr-panel-border:var(--rxmgr-line)}
:is(#rxmgr-root,#rxmgr-quick)[data-material=inherit]{--rxmgr-base:var(--SmartThemeBlurTintColor,#1c1d22);--rxmgr-fg:var(--SmartThemeBodyColor,#ececf0);--rxmgr-line:var(--SmartThemeBorderColor,rgba(128,128,128,.3));--rxmgr-acc:var(--SmartThemeQuoteColor,var(--SmartThemeUnderlineColor,#8b5cf6));--rxmgr-panel-bg:var(--SmartThemeBlurTintColor,var(--rxmgr-base));--rxmgr-panel-border:var(--SmartThemeBorderColor,var(--rxmgr-line));font-family:var(--mainFontFamily,inherit)}
:is(#rxmgr-root,#rxmgr-quick)[data-material=inherit] :is(.rxmgr-win,.rxmgr-box,.rxmgr-qwin){background:var(--rxmgr-panel-bg)!important;color:var(--rxmgr-fg)!important;border-color:var(--rxmgr-panel-border)!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important;box-shadow:0 8px 28px rgba(0,0,0,.28)!important}
:is(#rxmgr-root,#rxmgr-quick)[data-material=inherit] :is(.rxmgr-sel,.rxmgr-in){background-color:color-mix(in srgb,var(--rxmgr-fg) 8%,transparent)!important;color:var(--rxmgr-fg)!important;border-color:var(--rxmgr-panel-border)!important;box-shadow:none!important}
:is(#rxmgr-root,#rxmgr-quick)[data-material=inherit] .rxmgr-sb.is-float{background:var(--rxmgr-panel-bg)!important;border-color:var(--rxmgr-panel-border)!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important;box-shadow:0 4px 12px rgba(0,0,0,.18)!important}
#rxmgr-root[data-material=inherit] .rxmgr-stuck{background:var(--rxmgr-panel-bg)!important;border-color:var(--rxmgr-panel-border)!important;-webkit-backdrop-filter:none!important;backdrop-filter:none!important;box-shadow:0 3px 8px rgba(0,0,0,.2)!important}
.rxmgr-pv.inherit .rxmgr-pv-win,.rxmgr-qprev.rxmgr-pv[data-material=inherit] .rxmgr-qwin-pv{background:var(--pchat,var(--SmartThemeBlurTintColor,var(--pbase)))!important;color:var(--pink,var(--SmartThemeBodyColor,var(--pfg)))!important;border-color:var(--SmartThemeBorderColor,rgba(128,128,128,.35))!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important;box-shadow:0 4px 12px rgba(0,0,0,.2)!important}
:is(#rxmgr-root,#rxmgr-quick)[data-material=frosted],:is(#rxmgr-root,#rxmgr-quick)[data-material=liquid]{--rxmgr-panel-bg:color-mix(in srgb,var(--rxmgr-base) var(--rxmgr-glass-opacity,82%),transparent);--rxmgr-panel-border:color-mix(in srgb,var(--rxmgr-fg) 24%,transparent)}
:is(#rxmgr-root,#rxmgr-quick)[data-material=frosted]{background:transparent}
:is(#rxmgr-root,#rxmgr-quick)[data-material=liquid]{background:transparent}
:is(#rxmgr-root,#rxmgr-quick)[data-material=frosted] .rxmgr-win{background:var(--rxmgr-panel-bg);border-color:var(--rxmgr-panel-border);backdrop-filter:blur(var(--rxmgr-glass-main-blur,4px)) saturate(118%);-webkit-backdrop-filter:blur(var(--rxmgr-glass-main-blur,4px)) saturate(118%);box-shadow:0 16px 52px rgba(0,0,0,.20)}
:is(#rxmgr-root,#rxmgr-quick)[data-material=liquid] .rxmgr-win{background:radial-gradient(ellipse 95% 42% at 18% 0%,rgba(255,255,255,.22) 0%,rgba(255,255,255,.05) 38%,transparent 72%),radial-gradient(ellipse 75% 36% at 88% 100%,rgba(120,210,255,.12) 0%,rgba(255,150,210,.07) 42%,transparent 78%),var(--rxmgr-panel-bg);border-color:rgba(255,255,255,.22);-webkit-backdrop-filter:blur(var(--rxmgr-glass-main-blur,6px)) saturate(168%) brightness(1.06);backdrop-filter:url(#rxmgr-liquid-refract) blur(var(--rxmgr-glass-main-blur,6px)) saturate(168%) brightness(1.06)!important;box-shadow:inset 0 1.5px 0 rgba(255,255,255,.42),inset 1.5px 0 0 rgba(255,255,255,.18),inset 0 -1.5px 0 rgba(120,210,255,.22),inset -1.5px 0 0 rgba(255,150,210,.16),inset 0 14px 26px -12px rgba(255,255,255,.16),inset 0 -18px 30px -14px rgba(0,0,0,.3),0 22px 60px rgba(0,0,0,.34)}
:is(#rxmgr-root,#rxmgr-quick)[data-material=liquid][data-liquid-refract=off] .rxmgr-win{backdrop-filter:blur(var(--rxmgr-glass-main-blur,6px)) saturate(168%) brightness(1.06)!important}
:is(#rxmgr-root,#rxmgr-quick)[data-material=liquid][data-liquid-refract=off] .rxmgr-sb.is-float{backdrop-filter:blur(calc(var(--rxmgr-glass-main-blur,6px) + 10px)) saturate(185%) brightness(1.06)!important}
:is(#rxmgr-root,#rxmgr-quick)[data-liquid-refract=off] .rxmgr-pv.liquid .rxmgr-pv-win{backdrop-filter:blur(var(--pblur)) saturate(168%) brightness(1.06)!important}
:is(#rxmgr-root,#rxmgr-quick)[data-liquid-refract=off] .rxmgr-qprev.rxmgr-pv[data-material=liquid] .rxmgr-qwin-pv{backdrop-filter:blur(var(--pblur)) saturate(168%) brightness(1.05)!important}
:is(#rxmgr-root,#rxmgr-quick)[data-material=liquid] .rxmgr-sb.is-float{overflow:hidden;background:color-mix(in srgb,var(--rxmgr-base) 22%,transparent);border:1px solid rgba(255,255,255,.12)!important;-webkit-backdrop-filter:blur(calc(var(--rxmgr-glass-main-blur,6px) + 10px)) saturate(185%) brightness(1.06);backdrop-filter:url(#rxmgr-liquid-refract) blur(calc(var(--rxmgr-glass-main-blur,6px) + 10px)) saturate(185%) brightness(1.06)!important;box-shadow:inset 0 1px 0 rgba(255,255,255,.22),inset 0 -1px 0 rgba(120,210,255,.16),0 8px 24px rgba(0,0,0,.22)}
:is(#rxmgr-root,#rxmgr-quick)[data-material=frosted] .rxmgr-box,:is(#rxmgr-root,#rxmgr-quick)[data-material=liquid] .rxmgr-box{background:color-mix(in srgb,var(--rxmgr-base) var(--rxmgr-glass-opacity,82%),transparent);border-color:var(--rxmgr-panel-border);backdrop-filter:blur(var(--rxmgr-glass-blur,14px)) saturate(132%);-webkit-backdrop-filter:blur(var(--rxmgr-glass-blur,14px)) saturate(132%);box-shadow:0 12px 42px rgba(0,0,0,.28)}
:is(#rxmgr-root,#rxmgr-quick)[data-material=liquid] .rxmgr-box{background:radial-gradient(ellipse 90% 42% at 16% 0%,rgba(255,255,255,.2) 0%,rgba(255,255,255,.04) 40%,transparent 75%),radial-gradient(ellipse 75% 36% at 88% 100%,rgba(120,210,255,.11) 0%,rgba(255,150,210,.06) 45%,transparent 80%),color-mix(in srgb,var(--rxmgr-base) var(--rxmgr-glass-opacity,82%),transparent);border-color:rgba(255,255,255,.24);-webkit-backdrop-filter:blur(var(--rxmgr-glass-blur,14px)) saturate(165%) brightness(1.06);backdrop-filter:blur(var(--rxmgr-glass-blur,14px)) saturate(165%) brightness(1.06)!important;box-shadow:inset 0 1.5px 0 rgba(255,255,255,.4),inset 1px 0 0 rgba(255,255,255,.16),inset 0 -1.5px 0 rgba(120,210,255,.2),inset -1px 0 0 rgba(255,150,210,.14),inset 0 10px 22px -12px rgba(255,255,255,.15),0 16px 48px rgba(0,0,0,.32)}
.rxmgr-appearance{display:flex;flex-direction:column;gap:6px}.rxmgr-appearance .rxmgr-lb{margin:7px 0 0}.rxmgr-appearance .rxmgr-fl-rg{display:flex;align-items:center;gap:10px}.rxmgr-appearance input[type=range]{flex:1;min-width:0;accent-color:var(--rxmgr-acc)}
.rxmgr-index-status{display:flex;flex-direction:column;gap:9px}.rxmgr-index-line{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;padding-bottom:7px;border-bottom:1px solid var(--rxmgr-line)}.rxmgr-index-value{font-size:12px;text-align:right;max-width:65%;word-break:break-all}
.rxmgr-win{width:min(800px,100vw);height:min(94dvh,940px);display:flex;flex-direction:column;overflow:hidden;position:relative;border-radius:14px;font-size:14px}
@media(max-width:600px){.rxmgr-win{height:100dvh;width:100vw;border-radius:0;border:0}}
.rxmgr-hd{display:flex;flex-wrap:wrap;align-items:center;gap:6px 8px;padding:9px 13px}.rxmgr-hd b{flex:1;font-size:16px;font-weight:700;letter-spacing:.015em}.rxmgr-sync{font-size:11px;opacity:.7}
.rxmgr-tabs{display:flex;gap:6px;padding:0 12px 6px}
.rxmgr-tab{padding:5px 13px;border-radius:11px;border:1px solid var(--rxmgr-line);background:color-mix(in srgb,var(--rxmgr-fg) 4%,transparent);color:var(--rxmgr-fg);font-size:13px}
.rxmgr-tab.on{border-color:color-mix(in srgb,var(--rxmgr-acc) 72%,transparent);background:var(--rxmgr-tint);font-weight:650;box-shadow:inset 0 1px 0 rgba(255,255,255,.12)}
.rxmgr-tools{display:none}.rxmgr-tools.on{display:block}.rxmgr-tools .rxmgr-tool{padding-top:2px}
.rxmgr-tool{display:flex;flex-wrap:wrap;gap:6px;padding:0 12px 6px;align-items:center}.rxmgr-tool-external{display:contents}
.rxmgr-b{padding:6px 10px;border-radius:10px;border:1px solid var(--rxmgr-line);background:color-mix(in srgb,var(--rxmgr-fg) 7%,transparent);color:var(--rxmgr-fg);font-size:12.5px;line-height:1.2;white-space:nowrap;box-shadow:inset 0 1px 0 rgba(255,255,255,.08)}.rxmgr-b .fa-solid{margin-right:6px;font-size:.92em;opacity:.82}
.rxmgr-b.pri,.rxmgr-b.on{border-color:var(--rxmgr-acc);background:var(--rxmgr-tint)}
.rxmgr-b.dng{border-color:#d9534f;color:#e5645f;background:rgba(217,83,79,.12)}
.rxmgr-i{background:none;border:0;color:var(--rxmgr-fg);font-size:16px;padding:6px 8px;opacity:.85}
.rxmgr-in,.rxmgr-ta,.rxmgr-sel{width:100%;padding:8px;border-radius:8px;border:1px solid var(--rxmgr-line);background:rgba(128,128,128,.12);color:var(--rxmgr-fg);font-size:16px;font-family:inherit}
.rxmgr-sel option{background:var(--rxmgr-base);color:var(--rxmgr-fg)}
:is(#rxmgr-root,#rxmgr-quick) :is(.rxmgr-sel,.rxmgr-in){transition:none!important;outline:none!important}
:is(#rxmgr-root,#rxmgr-quick)[data-material] :is(.rxmgr-sel,.rxmgr-in){background-color:color-mix(in srgb,var(--rxmgr-fg) 9%,transparent)!important;box-shadow:none!important}
:is(#rxmgr-root,#rxmgr-quick)[data-material=classic] :is(.rxmgr-sel,.rxmgr-in){background-color:rgba(128,128,128,.12)!important;box-shadow:none!important}
:is(#rxmgr-root,#rxmgr-quick)[data-glass-edge=on]:is([data-glass-edge-style=corner],[data-glass-edge-style=diffuse]):not([data-material=classic]):not([data-material=inherit]) :is(.rxmgr-in,.rxmgr-sel){border:1px solid color-mix(in srgb,var(--rxmgr-fg) 16%,transparent)!important;isolation:auto!important}
.rxmgr-list{contain:layout style}
.rxmgr-ta{min-height:90px;resize:vertical}.rxmgr-ta.s{min-height:56px}.rxmgr-ta.code{min-height:44dvh;font:12px/1.45 ui-monospace,Menlo,monospace;white-space:pre}
.rxmgr-list{flex:1;overflow:auto;border-top:1px solid var(--rxmgr-line);border-bottom:1px solid var(--rxmgr-line)}
.rxmgr-row{display:flex;align-items:center;gap:6px;padding:7px 8px;border-bottom:1px solid rgba(128,128,128,.18);color:var(--rxmgr-fg)}
.rxmgr-row.sub{padding-left:26px}.rxmgr-row.fd{background:rgba(128,128,128,.13)}.rxmgr-row.dragging{opacity:.3}
.rxmgr-row.dbef{box-shadow:inset 0 3px 0 var(--rxmgr-acc)}.rxmgr-row.daft{box-shadow:inset 0 -3px 0 var(--rxmgr-acc)}.rxmgr-row.din{outline:2px solid var(--rxmgr-acc);outline-offset:-2px;background:var(--rxmgr-tint)}
.rxmgr-ghost{position:fixed;z-index:20;pointer-events:none;background:var(--rxmgr-base);border:1px solid var(--rxmgr-acc);border-radius:8px;box-shadow:0 6px 18px rgba(0,0,0,.45);opacity:.92}
/* 影子条目必须脱离布局：高光样式给 .rxmgr-row 设了 position:relative，这里用更高优先级压回。 */
#rxmgr-root#rxmgr-root .rxmgr-row.rxmgr-ghost{position:fixed!important;margin:0!important;border-width:1px!important;border-color:var(--rxmgr-acc)!important}
.rxmgr-hdl{width:24px;text-align:center;font-size:18px;opacity:.55;flex:none;touch-action:none;user-select:none;-webkit-user-select:none;cursor:grab}
.rxmgr-nm{flex:1;min-width:0;font-size:var(--rxmgr-list-font)}.rxmgr-nm .n{font-size:var(--rxmgr-list-font);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.rxmgr-row .rxmgr-nm .rxmgr-meta{font-size:calc(var(--rxmgr-list-font) * .82)}
.rxmgr-meta{font-size:11px;opacity:.72}
.rxmgr-ar2{width:27px;height:30px;border:1px solid var(--rxmgr-line);border-radius:8px;background:transparent;color:var(--rxmgr-fg);flex:none;font-size:11px;padding:0}.rxmgr-ar2:disabled{opacity:.22}
.rxmgr-bd{display:inline-block;font-size:10.5px;padding:1px 6px;border-radius:8px;background:rgba(128,128,128,.28);margin-right:5px}
.rxmgr-bd.w{background:rgba(229,160,50,.35)}.rxmgr-bd.a{background:var(--rxmgr-tint);border:1px solid var(--rxmgr-acc)}
.rxmgr-sb{display:flex;flex-direction:column;gap:5px;padding:7px 10px}
.rxmgr-empty{padding:30px;text-align:center;opacity:.6}
.rxmgr-mask{position:absolute;inset:0;background:rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center;padding:8px;z-index:20}
.rxmgr-box{width:min(560px,100%);max-height:94%;display:flex;flex-direction:column;border-radius:12px}.rxmgr-box.wide{width:min(760px,100%)}
.rxmgr-mh{display:flex;justify-content:space-between;align-items:center;padding:8px 12px;border-bottom:1px solid var(--rxmgr-line)}
.rxmgr-mb{padding:10px 12px;overflow:auto;flex:1}
.rxmgr-mf{display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap;padding:10px 12px;border-top:1px solid var(--rxmgr-line)}
.rxmgr-lb{font-size:12px;opacity:.75;margin:10px 0 4px}
.rxmgr-pk{display:flex;gap:10px;align-items:center;padding:9px 4px;border-bottom:1px solid rgba(128,128,128,.18)}
.rxmgr-pk:has(+ .rxmgr-b){border-bottom:0}
.rxmgr-pk + .rxmgr-b{margin-top:8px}
.rxmgr-move-folder-list{width:100%;max-width:100%;min-width:0;max-height:48dvh;overflow:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch}
.rxmgr-grp{border:1px solid var(--rxmgr-line);border-radius:10px;padding:8px;margin-bottom:10px}
.rxmgr-gh{margin-bottom:6px}.rxmgr-gi{display:flex;gap:6px;align-items:center;padding:4px 0;flex-wrap:wrap}
.rxmgr-gr{display:flex;gap:6px;align-items:center;margin-top:6px;flex-wrap:wrap}.rxmgr-gr .rxmgr-sel{flex:1;min-width:110px;font-size:13px;padding:6px}
.rxmgr-dup-tools{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);align-items:stretch;gap:8px;width:100%;min-width:0}.rxmgr-dup-tools .rxmgr-in,.rxmgr-dup-tools .rxmgr-sel{appearance:none;-webkit-appearance:none;display:block!important;float:none!important;position:relative;top:0;width:100%!important;min-width:0!important;max-width:none!important;height:40px!important;min-height:40px!important;max-height:40px!important;margin:0!important;padding:0 10px!important;border:1px solid var(--rxmgr-line);border-radius:8px;line-height:38px!important;box-sizing:border-box!important;font-size:13px!important;font-family:inherit!important;align-self:stretch!important;vertical-align:top!important}.rxmgr-dup-tools .rxmgr-sel{padding-right:26px!important;background-image:linear-gradient(45deg,transparent 50%,currentColor 50%),linear-gradient(135deg,currentColor 50%,transparent 50%);background-position:calc(100% - 14px) 17px,calc(100% - 9px) 17px;background-size:5px 5px;background-repeat:no-repeat}.rxmgr-edit-body{display:flex;flex:1 1 auto;flex-direction:column;gap:7px;min-width:0;min-height:0;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;padding-right:2px}.rxmgr-edit-body .rxmgr-ta.code{height:108px!important;min-height:108px!important;max-height:108px!important;flex:none!important}.rxmgr-code-expand-body{display:flex;flex:1;flex-direction:column;gap:7px;min-width:0;min-height:0;overflow:hidden}.rxmgr-code-expand-body .rxmgr-code-full{flex:1;min-height:55dvh;height:100%;max-height:none;resize:none}.rxmgr-edit-label-row{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:5px}.rxmgr-edit-label-row .rxmgr-lb{margin:0}.rxmgr-edit-section{border:1px solid var(--rxmgr-line);border-radius:9px;padding:8px;margin-top:5px;min-width:0}.rxmgr-edit-section>summary{cursor:pointer;font-weight:650;padding:3px 1px}.rxmgr-edit-section .rxmgr-ta{margin-top:7px}.rxmgr-edit-section .rxmgr-json{min-height:150px;font:12px/1.5 ui-monospace,Menlo,monospace;white-space:pre}.rxmgr-edit-tools{display:flex;gap:6px;flex-wrap:wrap;margin-top:7px}.rxmgr-edit-inline{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:5px 0}.rxmgr-edit-button-list{display:flex;flex-direction:column;gap:6px;margin-top:8px}.rxmgr-edit-button-row{display:flex;align-items:center;gap:5px;min-width:0}.rxmgr-edit-button-row .rxmgr-b{padding:6px 8px;min-width:30px}.rxmgr-edit-visible{display:flex;align-items:center;gap:4px;white-space:nowrap;font-size:12px}.rxmgr-edit-visible .rxmgr-ck{width:17px;height:17px}.rxmgr-edit-button-row .rxmgr-in{flex:1;min-width:0}.rxmgr-fprev{padding:8px;border:1px dashed var(--rxmgr-bd);border-radius:8px;margin-bottom:4px;font-size:15px}
.rxmgr-grid{display:grid;grid-template-columns:repeat(7,1fr);gap:6px;max-height:34dvh;overflow:auto;margin-bottom:8px}
.rxmgr-ib{height:34px;border:1px solid var(--rxmgr-line);border-radius:8px;background:transparent;color:var(--rxmgr-fg)}.rxmgr-ib.on{border-color:var(--rxmgr-acc);background:var(--rxmgr-tint)}
.rxmgr-color{width:38px;height:32px;padding:0;border:1px solid var(--rxmgr-line);border-radius:8px;background:transparent}
.rxmgr-df{font:12px/1.45 ui-monospace,Menlo,monospace;white-space:pre-wrap;word-break:break-all}
.rxmgr-df div.add{background:rgba(60,180,90,.25)}.rxmgr-df div.del{background:rgba(229,83,75,.27)}.rxmgr-df div.gap{opacity:.55;text-align:center;font-size:11px;padding:2px 0}
.rxmgr-toast{position:absolute;left:50%;bottom:76px;transform:translateX(-50%);background:#2a2a2e;color:#fff;padding:8px 14px;border-radius:20px;z-index:30;font-size:13px;max-width:90%;text-align:center}
.rxmgr-sws{display:flex;flex-wrap:wrap;gap:8px;align-items:center}.rxmgr-swc{width:28px;height:28px;border-radius:50%;border:2px solid var(--rxmgr-bd)}
.rxmgr-ar2.dng{color:#e5645f;border-color:rgba(217,83,79,.6)}
.rxmgr-sbox{position:relative;min-width:0;display:flex;align-items:center}
.rxmgr-sbox .rxmgr-in{width:100%;min-width:0;box-sizing:border-box;padding:6px 30px 6px 8px}
.rxmgr-x{position:absolute!important;right:6px!important;top:50%!important;transform:translateY(-50%)!important;width:20px!important;height:20px!important;min-width:0!important;min-height:0!important;max-width:20px!important;max-height:20px!important;border-radius:50%!important;border:0!important;background:rgba(128,128,128,.48)!important;color:var(--rxmgr-fg)!important;padding:0!important;margin:0!important;display:inline-flex;align-items:center;justify-content:center;line-height:1!important;cursor:pointer;flex:none!important;box-sizing:border-box!important;overflow:hidden!important}
.rxmgr-x svg{display:block;width:10px;height:10px;pointer-events:none;flex:none}
.rxmgr-x:active{background:rgba(128,128,128,.72)!important}
.rxmgr-chev{width:28px;height:30px;border:0;background:none;color:var(--rxmgr-fg);flex:none;font-size:15px;padding:0;display:grid;place-items:center}.rxmgr-chev-svg{width:20px;height:20px;display:block}
.rxmgr-sbr{display:flex;flex-wrap:wrap;gap:5px;align-items:center}
.rxmgr-vlist{flex:1;min-height:120px;overflow:auto;border-top:1px solid var(--rxmgr-line);border-bottom:1px solid var(--rxmgr-line);margin:6px 0}
.rxmgr-vlist-in{max-height:38dvh;overflow:auto;border:1px solid var(--rxmgr-line);border-radius:8px;margin:6px 0}
.rxmgr-vrow{display:grid;grid-template-columns:auto minmax(0,1fr);gap:1px 10px;align-items:center;padding:8px 2px;border-bottom:1px solid rgba(128,128,128,.18)}
.rxmgr-vrow .rxmgr-ck{grid-row:1 / 3;margin:0}
.rxmgr-vname{grid-column:2}
.rxmgr-vsub .rxmgr-bd{margin-right:0;flex:none}
.rxmgr-bd.en{background:rgba(76,175,80,.26);color:#a6f2b0;border:0;font-weight:600}
.rxmgr-bd.en::before{content:'';display:inline-block;width:6px;height:6px;margin-right:4px;border-radius:50%;background:#6fdc7e;vertical-align:1px}
.rxmgr-vmeta{flex:1;min-width:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.rxmgr-vname{flex:1 1 0;min-width:0;word-break:break-all;line-height:1.4}
.rxmgr-vsub{grid-column:2;display:flex;align-items:center;gap:6px;padding-left:0;min-height:0}
.rxmgr-chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px;max-height:22dvh;overflow:auto}
.rxmgr-box.tall{height:94%}.rxmgr-box.tall .rxmgr-mb{display:flex;flex-direction:column;min-height:0;overflow:hidden}
/* 仅工具外显长列表启用独立纵向滚动；不改变其他弹窗的布局或滚动策略。 */
.rxmgr-box.tall .rxmgr-mb.rxmgr-tool-external-scroll{display:block;flex:1 1 0%;min-height:0;height:0;overflow-x:hidden;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;touch-action:pan-y;scrollbar-width:thin;scrollbar-color:color-mix(in srgb,var(--rxmgr-fg) 38%,transparent) transparent;padding-bottom:12px}
.rxmgr-box.tall .rxmgr-mb.rxmgr-tool-external-scroll>*{min-width:0}
.rxmgr-pk.sub{padding-left:26px}
:is(#rxmgr-root,#rxmgr-quick) input.rxmgr-ck,:is(#rxmgr-root,#rxmgr-quick) input.rxmgr-sw,:is(#rxmgr-root,#rxmgr-quick) input.rxmgr-rd{flex:none;margin:0;accent-color:var(--rxmgr-acc)}
:is(#rxmgr-root,#rxmgr-quick):is([data-ctl=capsule],[data-ctl=inherit_capsule],[data-ctl=inherit_capsule_accent]) input.rxmgr-ck,:is(#rxmgr-root,#rxmgr-quick):is([data-ctl=capsule],[data-ctl=inherit_capsule],[data-ctl=inherit_capsule_accent]) input.rxmgr-rd{-webkit-appearance:none!important;appearance:none!important;width:22px!important;height:22px!important;min-width:22px!important;border:2px solid var(--rxmgr-line)!important;background:transparent!important;position:relative!important;padding:0!important;box-shadow:none!important;outline:0}
:is(#rxmgr-root,#rxmgr-quick):is([data-ctl=capsule],[data-ctl=inherit_capsule],[data-ctl=inherit_capsule_accent]) input.rxmgr-ck{border-radius:7px!important}:is(#rxmgr-root,#rxmgr-quick):is([data-ctl=capsule],[data-ctl=inherit_capsule],[data-ctl=inherit_capsule_accent]) input.rxmgr-rd{border-radius:50%!important}
:is(#rxmgr-root,#rxmgr-quick):is([data-ctl=capsule],[data-ctl=inherit_capsule],[data-ctl=inherit_capsule_accent]) input.rxmgr-ck::before,:is(#rxmgr-root,#rxmgr-quick):is([data-ctl=capsule],[data-ctl=inherit_capsule],[data-ctl=inherit_capsule_accent]) input.rxmgr-rd::before,:is(#rxmgr-root,#rxmgr-quick):is([data-ctl=capsule],[data-ctl=inherit_capsule],[data-ctl=inherit_capsule_accent]) input.rxmgr-rd::after,:is(#rxmgr-root,#rxmgr-quick)[data-ctl=capsule] input.rxmgr-sw::before{content:none!important;display:none!important}
:is(#rxmgr-root,#rxmgr-quick):is([data-ctl=capsule],[data-ctl=inherit_capsule],[data-ctl=inherit_capsule_accent]) input.rxmgr-ck::after{content:''!important;position:absolute!important;inset:0!important;left:0!important;top:0!important;right:0!important;bottom:0!important;display:flex!important;align-items:center;justify-content:center;width:auto!important;height:auto!important;font-size:15px;font-weight:800;color:var(--rxmgr-knob);background:none!important;border:0!important;border-radius:0!important;transform:none!important;box-shadow:none!important;opacity:1!important}
:is(#rxmgr-root,#rxmgr-quick):is([data-ctl=capsule],[data-ctl=inherit_capsule],[data-ctl=inherit_capsule_accent]) input.rxmgr-ck:checked,:is(#rxmgr-root,#rxmgr-quick):is([data-ctl=capsule],[data-ctl=inherit_capsule],[data-ctl=inherit_capsule_accent]) input.rxmgr-ck:indeterminate{border-color:var(--rxmgr-acc)!important;background:var(--rxmgr-acc)!important}
:is(#rxmgr-root,#rxmgr-quick):is([data-ctl=capsule],[data-ctl=inherit_capsule],[data-ctl=inherit_capsule_accent]) input.rxmgr-ck:checked::after{content:'✓'!important}:is(#rxmgr-root,#rxmgr-quick):is([data-ctl=capsule],[data-ctl=inherit_capsule],[data-ctl=inherit_capsule_accent]) input.rxmgr-ck:indeterminate::after{content:'–'!important}
:is(#rxmgr-root,#rxmgr-quick):is([data-ctl=capsule],[data-ctl=inherit_capsule],[data-ctl=inherit_capsule_accent]) input.rxmgr-rd:checked{border-color:var(--rxmgr-acc)!important;background:radial-gradient(var(--rxmgr-acc) 0 40%,transparent 44%)!important}
:is(#rxmgr-root,#rxmgr-quick)[data-ctl=capsule] input.rxmgr-sw{-webkit-appearance:none!important;appearance:none!important;width:46px!important;height:26px!important;min-width:46px!important;border-radius:13px!important;border:2px solid var(--rxmgr-line)!important;background:color-mix(in srgb,var(--rxmgr-fg) 14%,transparent)!important;position:relative!important;padding:0!important;box-shadow:none!important;outline:0;transition:background-color .14s ease,border-color .14s ease}
:is(#rxmgr-root,#rxmgr-quick)[data-ctl=capsule] input.rxmgr-sw::after{content:''!important;position:absolute!important;top:1px!important;left:1px!important;right:auto!important;bottom:auto!important;width:20px!important;height:20px!important;border-radius:50%!important;background:var(--rxmgr-fg)!important;opacity:.55!important;border:0!important;box-shadow:none!important;transform:none!important;display:block!important;transition:.15s}
:is(#rxmgr-root,#rxmgr-quick)[data-ctl=capsule] input.rxmgr-sw:checked{background:var(--rxmgr-acc)!important;border-color:var(--rxmgr-acc)!important}
:is(#rxmgr-root,#rxmgr-quick)[data-ctl=capsule] input.rxmgr-sw:checked::after{left:21px!important;background:var(--rxmgr-knob)!important;opacity:1!important;box-shadow:0 1px 3px rgba(0,0,0,.35)!important}
:is(#rxmgr-root,#rxmgr-quick)[data-ctl=capsule] input.rxmgr-sw:disabled{opacity:.45!important}
:is(#rxmgr-root,#rxmgr-quick)[data-ctl=inherit_capsule] input.rxmgr-sw{-webkit-appearance:none!important;appearance:none!important;box-sizing:border-box!important;width:46px!important;height:26px!important;min-width:46px!important;max-height:26px!important;margin:0!important;border-radius:var(--rxmgr-ctl-radius,2px);border:1px solid var(--SmartThemeBorderColor,var(--rxmgr-line));background:color-mix(in srgb,var(--SmartThemeBodyColor,var(--rxmgr-fg)) 18%,transparent);position:relative!important;padding:0!important;box-shadow:none!important;outline:0;transition:background-color .14s ease,border-color .14s ease}
:is(#rxmgr-root,#rxmgr-quick)[data-ctl=inherit_capsule] input.rxmgr-sw::before{content:none!important;display:none!important}
:is(#rxmgr-root,#rxmgr-quick)[data-ctl=inherit_capsule] input.rxmgr-sw::after{content:''!important;position:absolute!important;top:50%!important;left:3px!important;right:auto!important;bottom:auto!important;margin:0!important;width:18px!important;height:18px!important;border-radius:50%!important;background:var(--SmartThemeBodyColor,var(--rxmgr-fg));opacity:.75;border:0!important;box-shadow:none!important;transform:translateY(-50%)!important;display:block!important;transition:.15s}
:is(#rxmgr-root,#rxmgr-quick)[data-ctl=inherit_capsule] input.rxmgr-sw:checked{background:var(--SmartThemeQuoteColor,var(--rxmgr-acc));border-color:var(--SmartThemeQuoteColor,var(--rxmgr-acc))}
:is(#rxmgr-root,#rxmgr-quick)[data-ctl=inherit_capsule] input.rxmgr-sw:checked::after{top:50%!important;left:23px!important;right:auto!important;bottom:auto!important;transform:translateY(-50%)!important;background:var(--rxmgr-knob,#121215);opacity:1}
:is(#rxmgr-root,#rxmgr-quick)[data-ctl=inherit_capsule] input.rxmgr-sw:disabled{opacity:.45!important}
#rxmgr-quick[data-ctl=inherit_capsule] .rxmgr-qwin input.rxmgr-sw{width:34px!important;height:19px!important;min-width:34px!important;max-height:19px!important;min-height:0!important}
#rxmgr-quick[data-ctl=inherit_capsule] .rxmgr-qwin input.rxmgr-sw::after{top:50%!important;left:2px!important;width:13px!important;height:13px!important;transform:translateY(-50%)!important}
#rxmgr-quick[data-ctl=inherit_capsule] .rxmgr-qwin input.rxmgr-sw:checked::after{top:50%!important;left:17px!important;transform:translateY(-50%)!important}
:is(#rxmgr-root,#rxmgr-quick)[data-ctl=inherit_capsule_accent] input.rxmgr-sw{-webkit-appearance:none!important;appearance:none!important;box-sizing:border-box!important;width:46px!important;height:26px!important;min-width:46px!important;max-height:26px!important;margin:0!important;border-radius:var(--rxmgr-ctl-radius,2px);border:1px solid var(--rxmgr-line);background:color-mix(in srgb,var(--rxmgr-fg) 22%,transparent);position:relative!important;padding:0!important;box-shadow:none!important;outline:0;transition:background-color .14s ease,border-color .14s ease}
:is(#rxmgr-root,#rxmgr-quick)[data-ctl=inherit_capsule_accent] input.rxmgr-sw::before{content:none!important;display:none!important}
:is(#rxmgr-root,#rxmgr-quick)[data-ctl=inherit_capsule_accent] input.rxmgr-sw::after{content:''!important;position:absolute!important;top:50%!important;left:3px!important;right:auto!important;bottom:auto!important;margin:0!important;width:18px!important;height:18px!important;border-radius:50%!important;background:var(--rxmgr-fg);opacity:.9;border:0!important;box-shadow:0 1px 3px rgba(0,0,0,.3)!important;transform:translateY(-50%)!important;display:block!important;transition:.15s}
:is(#rxmgr-root,#rxmgr-quick)[data-ctl=inherit_capsule_accent] input.rxmgr-sw:checked{background:var(--rxmgr-acc)!important;border-color:var(--rxmgr-acc)!important}
:is(#rxmgr-root,#rxmgr-quick)[data-ctl=inherit_capsule_accent] input.rxmgr-sw:checked::after{top:50%!important;left:23px!important;right:auto!important;bottom:auto!important;transform:translateY(-50%)!important;background:var(--rxmgr-knob)!important;opacity:1!important}
:is(#rxmgr-root,#rxmgr-quick)[data-ctl=inherit_capsule_accent] input.rxmgr-sw:disabled{opacity:.45!important}
#rxmgr-quick[data-ctl=inherit_capsule_accent] .rxmgr-qwin input.rxmgr-sw{width:34px!important;height:19px!important;min-width:34px!important;max-height:19px!important;min-height:0!important}
#rxmgr-quick[data-ctl=inherit_capsule_accent] .rxmgr-qwin input.rxmgr-sw::after{top:50%!important;left:2px!important;width:13px!important;height:13px!important;transform:translateY(-50%)!important}
#rxmgr-quick[data-ctl=inherit_capsule_accent] .rxmgr-qwin input.rxmgr-sw:checked::after{top:50%!important;left:17px!important;transform:translateY(-50%)!important}
.rxmgr-pv,.rxmgr-pv *,.rxmgr-pv *::before,.rxmgr-pv *::after{transition:none!important;animation:none!important}
:is(#rxmgr-root,#rxmgr-quick) .rxmgr-ar2 i,:is(#rxmgr-root,#rxmgr-quick) .rxmgr-i i,:is(#rxmgr-root,#rxmgr-quick) .rxmgr-chev i{color:var(--rxmgr-fg)!important}
:is(#rxmgr-root,#rxmgr-quick) .rxmgr-ar2.dng i{color:#e5645f!important}
.rxmgr-row.off .rxmgr-nm .n{opacity:.45}
.rxmgr-toast.err{background:#b8332c}
.rxmgr-toast.top{bottom:auto;top:calc(56px + env(safe-area-inset-top,0px))}
.rxmgr-fl [hidden]{display:none!important}
.rxmgr-fl-stage{display:flex;justify-content:center;align-items:center;padding:16px;border:1px dashed var(--rxmgr-bd);border-radius:10px;margin-bottom:6px;min-height:92px}
.rxmgr-fl-g{display:flex;flex-direction:column;gap:6px;margin-bottom:6px}
.rxmgr-fl-rg{display:flex;align-items:center;gap:10px}.rxmgr-fl-rg input[type=range]{flex:1;min-width:0;accent-color:var(--rxmgr-acc)}.rxmgr-fl-out{min-width:46px;text-align:right;font-size:13px}
.rxmgr-fl-row{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.rxmgr-fl-name{font-size:12px;opacity:.75;word-break:break-all;flex:1;min-width:0}
.rxmgr-fl input[type=file]{font-size:13px;max-width:100%}
.rxmgr-fl-sep{height:1px;background:rgba(128,128,128,.25);margin:10px 0}
.rxmgr-font-config{display:flex;flex-direction:column;gap:10px;min-width:0;padding:4px 2px}
.rxmgr-font-controls{display:flex;align-items:center;gap:9px}.rxmgr-font-slider{flex:1;min-width:0;accent-color:var(--rxmgr-acc)}
.rxmgr-font-number{width:64px;min-width:64px;padding:5px 6px;border:1px solid var(--rxmgr-line);border-radius:7px;background:rgba(128,128,128,.12);color:var(--rxmgr-fg);font-size:15px;text-align:center}
.rxmgr-font-preview{padding:10px 12px;border:0;border-radius:12px;background:color-mix(in srgb,var(--rxmgr-fg) 7%,transparent);font-size:var(--rxmgr-preview-font,11px)}.rxmgr-font-preview-title{font-size:inherit;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rxmgr-font-preview .rxmgr-meta{font-size:calc(var(--rxmgr-preview-font,11px) * .82)}
.rxmgr-vlist{border-color:color-mix(in srgb,var(--rxmgr-fg) 10%,transparent)}
.rxmgr-vrow{border-bottom-color:color-mix(in srgb,var(--rxmgr-fg) 9%,transparent)}
:is(#rxmgr-root,#rxmgr-quick) .rxmgr-qic{border-color:transparent;background:color-mix(in srgb,var(--rxmgr-fg) 9%,transparent)}
:is(#rxmgr-root,#rxmgr-quick) .rxmgr-qic:active{scale:.93}
.rxmgr-mark{background:var(--rxmgr-hl,rgba(255,224,102,.62));color:var(--rxmgr-hl-fg,inherit);text-decoration:var(--rxmgr-hl-deco,none);text-underline-offset:2px;border-radius:3px;padding:0 .08em}
.rxmgr-hl-demo{padding:12px 14px;border-radius:14px;background:var(--pb);color:var(--pi);font-size:14px;line-height:1.8;margin-bottom:8px}
.rxmgr-hl-m{background:var(--hl);color:var(--hlf);text-decoration:var(--hld);text-underline-offset:2px;border-radius:3px;padding:0 .1em}
.rxmgr-hl-cap{font-size:10.5px;opacity:.6;margin-top:2px}
.rxmgr-hl-demo{padding:12px 14px;border-radius:14px;background:var(--pb);color:var(--pi);font-size:14px;line-height:1.8;margin-bottom:8px}
.rxmgr-hl-m{background:var(--hl);color:var(--hlf);text-decoration:var(--hld);text-underline-offset:2px;border-radius:3px;padding:0 .1em}
.rxmgr-hl-cap{font-size:10.5px;opacity:.6;margin-top:2px}
.rxmgr-seg{display:flex;gap:6px;flex-wrap:wrap;margin:4px 0}
.rxmgr-seg .rxmgr-b{flex:1 1 0;min-width:64px;display:inline-flex;align-items:center;justify-content:center;text-align:center;white-space:nowrap;padding:6px 6px;font-size:12.5px;overflow:hidden;text-overflow:ellipsis}
.rxmgr-seg.rxmgr-seg-auto{display:flex;flex-wrap:wrap;gap:6px;overflow-x:hidden}
.rxmgr-seg.rxmgr-seg-auto .rxmgr-b{flex:0 0 auto;min-width:0;padding:6px 12px;white-space:nowrap}
.rxmgr-vm-btn{display:inline-flex;align-items:center;justify-content:center;gap:5px;padding:6px 10px;line-height:1.2}.rxmgr-vm-btn .fa-solid{margin:0}.rxmgr-vm-btn svg{width:14px;height:14px;flex:none}
.rxmgr-qvw{margin-left:auto;display:flex;gap:4px;align-items:center}
:is(#rxmgr-root,#rxmgr-quick) .rxmgr-qic.on{background:color-mix(in srgb,var(--rxmgr-acc) 26%,transparent)}

.rxmgr-qprev{margin-bottom:10px;min-height:168px;padding:12px 8px;border-radius:16px;background-color:var(--rxmgr-base);background-repeat:no-repeat;background-size:cover;background-position:center;display:flex;align-items:center;justify-content:center;overflow:hidden;border:1px solid color-mix(in srgb,var(--rxmgr-fg) 20%,transparent)}
.rxmgr-qwin-pv{position:relative!important;width:100%!important;max-width:260px;height:auto!important;margin:0 auto;left:auto!important;top:auto!important}
.rxmgr-qwin-pv .rxmgr-list{flex:none;max-height:none}
.rxmgr-fold{display:grid;grid-template-rows:0fr;transition:grid-template-rows .18s cubic-bezier(.22,1,.36,1)}
.rxmgr-fold.on{grid-template-rows:1fr}
.rxmgr-fold-in{overflow:hidden;min-height:0}
.rxmgr-fold.on .rxmgr-fold-in{overflow-y:auto;max-height:28dvh}
.rxmgr-vtools{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px;margin-bottom:6px}
.rxmgr-vtools .rxmgr-scope{grid-column:1 / -1;display:flex;align-items:center;justify-content:space-between;gap:8px;text-align:left}
.rxmgr-scope-t{flex:1;min-width:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.rxmgr-chev2{transition:transform .25s;font-size:11px}.rxmgr-chev2.up{transform:rotate(180deg)}
.rxmgr-mb.vbody{overflow-y:auto}
.rxmgr-mb.vbody>*{flex-shrink:0}
.rxmgr-mb.vbody .rxmgr-vlist{flex:none;height:min(44dvh,440px);min-height:190px}
.rxmgr-mb .rxmgr-vlist{border-color:color-mix(in srgb,var(--rxmgr-fg) 10%,transparent)}
#rxmgr-quick{background:transparent;pointer-events:none}
#rxmgr-quick[popover]{background:transparent}
#rxmgr-quick.on{display:block}
#rxmgr-quick>*{pointer-events:auto}
.rxmgr-qwin{position:absolute;display:flex;flex-direction:column;overflow:hidden;box-shadow:0 10px 32px rgba(0,0,0,.45)}
.rxmgr-qhd{display:flex;align-items:center;gap:4px;touch-action:none;cursor:move;user-select:none;-webkit-user-select:none}.rxmgr-qhd .rxmgr-sync{flex:1;margin-left:4px}
.rxmgr-qic{width:32px;height:32px;display:flex;align-items:center;justify-content:center;flex:none;padding:0;border:1px solid var(--rxmgr-line);border-radius:9px;background:transparent;color:var(--rxmgr-fg)}
.rxmgr-qwin .rxmgr-tab{padding:3px 11px;font-size:12px}

.rxmgr-qwin .rxmgr-list{min-height:0;overscroll-behavior:contain}

.rxmgr-qft{display:flex;flex-wrap:nowrap;align-items:center;width:100%;max-width:100%;min-width:0;overflow-x:auto;overflow-y:hidden;overscroll-behavior-x:contain;-webkit-overflow-scrolling:touch;touch-action:pan-x;scrollbar-width:none}
.rxmgr-qft .rxmgr-b{flex:1 0 auto;min-width:max-content;white-space:nowrap;touch-action:pan-x}
.rxmgr-qft.compact .rxmgr-b{flex-grow:0}
.rxmgr-qft::-webkit-scrollbar{display:none}
.rxmgr-qwin{width:min(248px,calc(100vw - 16px));height:min(360px,52dvh);border-radius:12px;font-size:12px}
.rxmgr-qhd{padding:4px 4px 3px 9px}.rxmgr-qhd b{font-size:12.5px;white-space:nowrap}.rxmgr-qhd .rxmgr-sync{font-size:9.5px;white-space:nowrap;overflow:hidden}
#rxmgr-quick .rxmgr-qic{width:26px!important;height:26px!important;min-width:26px!important;min-height:0!important;padding:0!important;border-radius:7px}#rxmgr-quick .rxmgr-qic svg{width:14px;height:14px}
.rxmgr-qwin .rxmgr-tabs{gap:4px;padding:0 6px 4px}#rxmgr-quick .rxmgr-tab{padding:2px 8px;font-size:11px;min-height:0;line-height:1.5}
.rxmgr-qwin .rxmgr-sbox{flex:none!important;min-height:28px!important;margin:0 6px 4px!important}#rxmgr-quick .rxmgr-sbox .rxmgr-in,.rxmgr-qwin-pv .rxmgr-sbox .rxmgr-in{height:28px!important;min-height:0!important;padding:2px 26px 2px 8px!important;margin:0!important;font-size:12px!important;box-sizing:border-box!important}#rxmgr-quick .rxmgr-x,.rxmgr-qwin-pv .rxmgr-x{right:5px!important;width:18px!important;height:18px!important;max-width:18px!important;max-height:18px!important}#rxmgr-quick .rxmgr-x svg{width:9px;height:9px}
.rxmgr-qwin .rxmgr-row{gap:4px;padding:3px 6px 3px 4px}.rxmgr-qwin .rxmgr-row.sub{padding-left:18px}.rxmgr-qwin .rxmgr-row .rxmgr-hdl{width:16px}
#rxmgr-quick .rxmgr-chev{width:20px;height:24px;min-width:20px;min-height:0;padding:0}
#rxmgr-quick .rxmgr-chev-svg{width:18px;height:18px}
.rxmgr-qacts{display:inline-flex;align-items:center;gap:2px;flex:none}
#rxmgr-quick .rxmgr-ar2,.rxmgr-qwin-pv .rxmgr-ar2{width:20px!important;height:20px!important;min-width:20px!important;min-height:0!important;padding:0!important;border-radius:6px;font-size:9.5px;display:inline-flex;align-items:center;justify-content:center;flex:none}
#rxmgr-quick[data-ctl=capsule] .rxmgr-qwin input.rxmgr-sw{width:34px!important;height:19px!important;min-width:34px!important;min-height:0!important;border-width:1px!important}
#rxmgr-quick[data-ctl=capsule] .rxmgr-qwin input.rxmgr-sw::after{width:15px!important;height:15px!important}
#rxmgr-quick[data-ctl=capsule] .rxmgr-qwin input.rxmgr-sw:checked::after{left:16px!important}
.rxmgr-qft{gap:5px;padding:4px 6px}#rxmgr-quick .rxmgr-qft .rxmgr-b{padding:4px 6px;font-size:11.5px;min-height:0}
#rxmgr-root .rxmgr-b,#rxmgr-root .rxmgr-tab,#rxmgr-root .rxmgr-ar2,#rxmgr-root .rxmgr-in,#rxmgr-root .rxmgr-sel{border-radius:10px}
#rxmgr-root .rxmgr-win,#rxmgr-root .rxmgr-box{border-radius:16px}
#rxmgr-root .rxmgr-b,#rxmgr-root .rxmgr-tab{font-size:12px}
@keyframes stm-in{from{opacity:.4}}
.stm-in{animation:stm-in .16s ease-out}
.rxmgr-tray{display:grid;grid-template-rows:0fr;flex:none;opacity:0;transition:grid-template-rows .28s cubic-bezier(.22,1,.36,1),opacity .2s ease}
.rxmgr-tray.on{grid-template-rows:1fr;opacity:1}
.rxmgr-tray-in{overflow:hidden;min-height:0}
.rxmgr-tray-bar{display:flex;gap:6px;padding:6px 8px 8px}
.rxmgr-tray-bar .rxmgr-b{flex:1;min-width:0;min-height:36px;transform:translateY(-8px);transition:transform .3s cubic-bezier(.22,1,.36,1)}
.rxmgr-tray.on .rxmgr-tray-bar .rxmgr-b{transform:none}
.rxmgr-tray-bar .rxmgr-b:disabled{opacity:.3}
#rxmgr-root .rxmgr-ar2.rxmgr-more{transition:background .2s,border-color .2s}
#rxmgr-root .rxmgr-ar2.rxmgr-more.on{border-color:var(--rxmgr-acc);background:var(--rxmgr-tint)}
:is(#rxmgr-root,#rxmgr-quick):not([data-material=classic]):not([data-material=inherit]) .rxmgr-list{border-color:color-mix(in srgb,var(--rxmgr-fg) 10%,transparent);padding:4px 6px}
:is(#rxmgr-root,#rxmgr-quick):not([data-material=classic]):not([data-material=inherit]) .rxmgr-row{margin:4px 0;border:1px solid color-mix(in srgb,var(--rxmgr-fg) 10%,transparent);border-radius:12px;background:color-mix(in srgb,var(--rxmgr-fg) 4%,transparent)}
:is(#rxmgr-root,#rxmgr-quick):not([data-material=classic]):not([data-material=inherit]) .rxmgr-row.fd{background:color-mix(in srgb,var(--rxmgr-acc) 12%,transparent)}
:is(#rxmgr-root,#rxmgr-quick):not([data-material=classic]):not([data-material=inherit]) .rxmgr-row.din{background:var(--rxmgr-tint)}
:is(#rxmgr-root,#rxmgr-quick):not([data-material=classic]):not([data-material=inherit]) :is(.rxmgr-ar2,.rxmgr-tab,.rxmgr-b:not(.pri):not(.on):not(.dng)){border-color:color-mix(in srgb,var(--rxmgr-fg) 18%,transparent)}

:is(#rxmgr-root,#rxmgr-quick) .rxmgr-row.dbef{box-shadow:inset 0 3px 0 var(--rxmgr-acc)}:is(#rxmgr-root,#rxmgr-quick) .rxmgr-row.daft{box-shadow:inset 0 -3px 0 var(--rxmgr-acc)}
:is(#rxmgr-root,#rxmgr-quick)[data-material] :is(.rxmgr-mh,.rxmgr-mf,.rxmgr-list,.rxmgr-index-line){border-color:transparent}
:is(#rxmgr-root,#rxmgr-quick)[data-material] :is(.rxmgr-win,.rxmgr-box){border-color:color-mix(in srgb,var(--rxmgr-fg) 7%,transparent)}
:is(#rxmgr-root,#rxmgr-quick)[data-material] .rxmgr-box{border-radius:20px;background:color-mix(in srgb,var(--rxmgr-base) max(var(--rxmgr-glass-opacity,82%),72%),transparent)}
:is(#rxmgr-root,#rxmgr-quick)[data-material][data-material=classic] .rxmgr-box{background:var(--rxmgr-base)}
:is(#rxmgr-root,#rxmgr-quick)[data-material] :is(.rxmgr-ar2,.rxmgr-tab,.rxmgr-in,.rxmgr-sel,.rxmgr-b:not(.dng):not(.pri):not(.on)){border-color:transparent;background-color:color-mix(in srgb,var(--rxmgr-fg) 9%,transparent);box-shadow:none}
:is(#rxmgr-root,#rxmgr-quick)[data-material] :is(.rxmgr-b.pri,.rxmgr-b.on,.rxmgr-tab.on,.rxmgr-ar2.on){border-color:transparent;background-color:color-mix(in srgb,var(--rxmgr-acc) 26%,transparent)}
:is(#rxmgr-root,#rxmgr-quick)[data-material] .rxmgr-b.dng{border-color:transparent;background-color:rgba(217,83,79,.18)}
:is(#rxmgr-root,#rxmgr-quick)[data-material] .rxmgr-row{border-color:transparent}
:is(#rxmgr-root,#rxmgr-quick)[data-material] .rxmgr-row.fd{border-left-width:3px;border-left-style:solid}
:is(#rxmgr-root,#rxmgr-quick)[data-material] .rxmgr-mf .rxmgr-b{flex:1;min-height:40px}
:is(#rxmgr-root,#rxmgr-quick):not([data-material=classic]):not([data-material=inherit]){background:transparent}
.rxmgr-list .rxmgr-tray{transition:none;position:relative;z-index:1}
.rxmgr-list .rxmgr-tray-bar .rxmgr-b{transform:none;transition:scale .12s}
/* 玻璃高光双风格：局部角光 / 全包围厚度光。仅静态 CSS，不增加监听器、动画或逐行计算。 */
/* 局部角光：左上是唯一主光源；右下是第二层柔和反射；底边回光最弱。 */
/* ===== 玻璃高光 · 共用：角光与扩散由伪元素充当边框，宿主边框归零 ===== */
:is(#rxmgr-root,#rxmgr-quick)[data-glass-edge=on]:is([data-glass-edge-style=corner],[data-glass-edge-style=diffuse]):not([data-material=classic]):not([data-material=inherit]) :is(.rxmgr-win,.rxmgr-box,.rxmgr-row,.rxmgr-b,.rxmgr-tab,.rxmgr-qic,.rxmgr-ar2){position:relative;isolation:isolate;border-width:0!important}
:is(#rxmgr-root,#rxmgr-quick)[data-glass-edge=on]:is([data-glass-edge-style=corner],[data-glass-edge-style=diffuse]):not([data-material=classic]):not([data-material=inherit]) .rxmgr-row{--rxmgr-glass-tint:var(--rxmgr-row-accent,var(--rxmgr-acc))}
:is(#rxmgr-root,#rxmgr-quick)[data-glass-edge=on]:is([data-glass-edge-style=corner],[data-glass-edge-style=diffuse]):not([data-material=classic]):not([data-material=inherit])[data-folder-arc=on] .rxmgr-row.fd{padding-left:11px}
#rxmgr-quick[data-glass-edge=on][data-folder-arc=on]:is([data-glass-edge-style=corner],[data-glass-edge-style=diffuse]):not([data-material=classic]):not([data-material=inherit]) .rxmgr-qwin .rxmgr-row.fd{padding-left:7px}
.rxmgr-pv.edge-on:is(.corner,.diffuse) :is(.rxmgr-pv-win,.rxmgr-pv-row,.rxmgr-pv-b){position:relative;isolation:isolate}

/* ===== 角光 ===== */
:is(#rxmgr-root,#rxmgr-quick)[data-glass-edge=on][data-glass-edge-style=corner]:not([data-material=classic]):not([data-material=inherit]){--rxmgr-reflect-color:var(--rxmgr-acc)}
:is(#rxmgr-root,#rxmgr-quick)[data-glass-edge=on][data-glass-edge-style=corner][data-glass-reflect=white]:not([data-material=classic]):not([data-material=inherit]){--rxmgr-reflect-color:#fff}
:is(#rxmgr-root,#rxmgr-quick)[data-glass-edge=on][data-glass-edge-style=corner][data-glass-reflect=self]:not([data-material=classic]):not([data-material=inherit]) .rxmgr-row.fd{--rxmgr-reflect-color:var(--rxmgr-row-accent,var(--rxmgr-acc))}
:is(#rxmgr-root,#rxmgr-quick)[data-glass-edge=on][data-glass-edge-style=corner][data-glass-reflect=adjacent]:not([data-material=classic]):not([data-material=inherit]) .rxmgr-row.fd{--rxmgr-reflect-color:var(--rxmgr-folder-reflect-accent,var(--rxmgr-acc))}
:is(#rxmgr-root,#rxmgr-quick)[data-glass-edge=on][data-glass-edge-style=corner]:not([data-material=classic]):not([data-material=inherit]) :is(.rxmgr-win,.rxmgr-box,.rxmgr-row,.rxmgr-b,.rxmgr-tab,.rxmgr-qic,.rxmgr-ar2)::after,:is(#rxmgr-root,#rxmgr-quick)[data-glass-edge=on][data-glass-edge-style=corner]:not([data-material=classic]):not([data-material=inherit]) :is(.rxmgr-win,.rxmgr-box,.rxmgr-row,.rxmgr-b,.rxmgr-tab,.rxmgr-qic,.rxmgr-ar2)::before,.rxmgr-pv.edge-on.corner :is(.rxmgr-pv-win,.rxmgr-pv-row,.rxmgr-pv-b)::after,.rxmgr-pv.edge-on.corner :is(.rxmgr-pv-win,.rxmgr-pv-row,.rxmgr-pv-b)::before{content:"";position:absolute;inset:0;z-index:2;pointer-events:none;border-radius:inherit;box-sizing:border-box;border:1.35px solid transparent;-webkit-mask:linear-gradient(#000 0 0) padding-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask-composite:exclude}
:is(#rxmgr-root,#rxmgr-quick)[data-glass-edge=on][data-glass-edge-style=corner]:not([data-material=classic]):not([data-material=inherit]) :is(.rxmgr-win,.rxmgr-box)::after,:is(#rxmgr-root,#rxmgr-quick)[data-glass-edge=on][data-glass-edge-style=corner]:not([data-material=classic]):not([data-material=inherit]) :is(.rxmgr-win,.rxmgr-box)::before{border-width:1.8px}
/* 默认上沿光 / 下沿反光 */
:is(#rxmgr-root,#rxmgr-quick)[data-glass-edge=on][data-glass-edge-style=corner]:not([data-material=classic]):not([data-material=inherit]) :is(.rxmgr-win,.rxmgr-box,.rxmgr-row,.rxmgr-b,.rxmgr-tab,.rxmgr-qic,.rxmgr-ar2)::after{background:radial-gradient(ellipse 76% 112% at 0% 0%,rgba(255,255,255,.94) 0%,rgba(255,255,255,.56) 11%,rgba(255,255,255,.18) 27%,transparent 60%) border-box,radial-gradient(ellipse 17% 33% at 100% 0%,color-mix(in srgb,color-mix(in srgb,#fff 18%,var(--rxmgr-reflect-color) 82%) 16%,transparent) 0%,color-mix(in srgb,var(--rxmgr-reflect-color) 7%,transparent) 38%,transparent 80%) border-box;opacity:.98}
:is(#rxmgr-root,#rxmgr-quick)[data-glass-edge=on][data-glass-edge-style=corner]:not([data-material=classic]):not([data-material=inherit]) :is(.rxmgr-win,.rxmgr-box,.rxmgr-row,.rxmgr-b,.rxmgr-tab,.rxmgr-qic,.rxmgr-ar2)::before{background:radial-gradient(ellipse 56% 98% at 100% 100%,color-mix(in srgb,color-mix(in srgb,#fff 24%,var(--rxmgr-reflect-color) 76%) 52%,transparent) 0%,color-mix(in srgb,var(--rxmgr-reflect-color) 17%,transparent) 24%,transparent 70%) border-box,radial-gradient(ellipse 13% 31% at 0% 100%,color-mix(in srgb,color-mix(in srgb,#fff 6%,var(--rxmgr-reflect-color) 94%) 7%,transparent) 0%,color-mix(in srgb,var(--rxmgr-reflect-color) 3%,transparent) 34%,transparent 80%) border-box,radial-gradient(ellipse 76% 22% at 78% 100%,color-mix(in srgb,color-mix(in srgb,#fff 4%,var(--rxmgr-reflect-color) 96%) 4%,transparent) 0%,color-mix(in srgb,var(--rxmgr-reflect-color) 2%,transparent) 40%,transparent 84%) border-box;opacity:.5}
/* 主按钮与选中项 */
:is(#rxmgr-root,#rxmgr-quick)[data-glass-edge=on][data-glass-edge-style=corner]:not([data-material=classic]):not([data-material=inherit]) :is(.rxmgr-b.pri,.rxmgr-b.on,.rxmgr-tab.on,.rxmgr-qic.on,.rxmgr-ar2.on)::after{background:radial-gradient(ellipse 76% 112% at 0% 0%,color-mix(in srgb,#fff 90%,var(--rxmgr-acc) 10%) 0%,rgba(255,255,255,.54) 11%,rgba(255,255,255,.18) 27%,transparent 60%) border-box;opacity:.98}
:is(#rxmgr-root,#rxmgr-quick)[data-glass-edge=on][data-glass-edge-style=corner]:not([data-material=classic]):not([data-material=inherit]) :is(.rxmgr-b.pri,.rxmgr-b.on,.rxmgr-tab.on,.rxmgr-qic.on,.rxmgr-ar2.on)::before{background:radial-gradient(ellipse 52% 92% at 100% 100%,color-mix(in srgb,#fff 13%,var(--rxmgr-acc) 87%) 0%,color-mix(in srgb,var(--rxmgr-acc) 12%,transparent) 25%,transparent 70%) border-box,radial-gradient(ellipse 17% 33% at 0% 100%,color-mix(in srgb,#fff 9%,var(--rxmgr-acc) 91%) 0%,color-mix(in srgb,var(--rxmgr-acc) 4%,transparent) 40%,transparent 80%) border-box,radial-gradient(ellipse 88% 28% at 78% 100%,color-mix(in srgb,#fff 7%,var(--rxmgr-acc) 93%) 0%,color-mix(in srgb,var(--rxmgr-acc) 4%,transparent) 38%,transparent 84%) border-box;opacity:.27}
/* 危险按钮 */
:is(#rxmgr-root,#rxmgr-quick)[data-glass-edge=on][data-glass-edge-style=corner]:not([data-material=classic]):not([data-material=inherit]) .rxmgr-b.dng::after{background:radial-gradient(ellipse 76% 112% at 0% 0%,rgba(255,255,255,.88) 0%,rgba(255,255,255,.48) 12%,rgba(217,83,79,.1) 30%,transparent 62%) border-box;opacity:.95}
:is(#rxmgr-root,#rxmgr-quick)[data-glass-edge=on][data-glass-edge-style=corner]:not([data-material=classic]):not([data-material=inherit]) .rxmgr-b.dng::before{background:radial-gradient(ellipse 58% 102% at 100% 100%,rgba(255,255,255,.16) 0%,rgba(217,83,79,.12) 25%,transparent 72%),radial-gradient(ellipse 88% 30% at 78% 100%,rgba(217,83,79,.06) 0%,transparent 84%) border-box;opacity:.28}
/* 关闭的条目 */
:is(#rxmgr-root,#rxmgr-quick)[data-glass-edge=on][data-glass-edge-style=corner]:not([data-material=classic]):not([data-material=inherit]) .rxmgr-row.off::after{opacity:.38;filter:saturate(.45)}
:is(#rxmgr-root,#rxmgr-quick)[data-glass-edge=on][data-glass-edge-style=corner]:not([data-material=classic]):not([data-material=inherit]) .rxmgr-row.off::before{background:radial-gradient(ellipse 58% 102% at 100% 100%,rgba(205,211,222,.13) 0%,rgba(180,188,202,.06) 25%,transparent 72%),radial-gradient(ellipse 88% 30% at 78% 100%,rgba(205,211,222,.07) 0%,rgba(180,188,202,.03) 38%,transparent 84%) border-box;opacity:.22;filter:saturate(.38)}
/* 文件夹：开启 */
:is(#rxmgr-root,#rxmgr-quick)[data-glass-edge=on][data-glass-edge-style=corner]:not([data-material=classic]):not([data-material=inherit]) .rxmgr-row.fd:not(.off)::after{background:radial-gradient(ellipse 76% 112% at 0% 0%,rgba(255,255,255,.94) 0%,rgba(255,255,255,.56) 11%,rgba(255,255,255,.18) 27%,transparent 60%) border-box,radial-gradient(ellipse 17% 33% at 100% 0%,color-mix(in srgb,color-mix(in srgb,#fff 18%,var(--rxmgr-reflect-color) 78%) 34%,transparent) 0%,color-mix(in srgb,var(--rxmgr-reflect-color) 16%,transparent) 38%,transparent 80%) border-box;opacity:.98}
:is(#rxmgr-root,#rxmgr-quick)[data-glass-edge=on][data-glass-edge-style=corner]:not([data-material=classic]):not([data-material=inherit]) .rxmgr-row.fd:not(.off)::before{--c:var(--rxmgr-folder-reflect-accent,var(--rxmgr-glass-tint,var(--rxmgr-acc)));background:radial-gradient(ellipse 56% 98% at 100% 100%,color-mix(in srgb,color-mix(in srgb,#fff 24%,var(--c) 76%) 74%,transparent) 0%,color-mix(in srgb,var(--c) 27%,transparent) 24%,transparent 70%) border-box,radial-gradient(ellipse 13% 31% at 0% 100%,color-mix(in srgb,color-mix(in srgb,#fff 6%,var(--c) 94%) 24%,transparent) 0%,color-mix(in srgb,var(--c) 10%,transparent) 34%,transparent 80%) border-box,radial-gradient(ellipse 76% 22% at 78% 100%,color-mix(in srgb,color-mix(in srgb,#fff 4%,var(--c) 96%) 9%,transparent) 0%,color-mix(in srgb,var(--c) 5%,transparent) 40%,transparent 84%) border-box;opacity:.5}
/* 文件夹：关闭 */
:is(#rxmgr-root,#rxmgr-quick)[data-glass-edge=on][data-glass-edge-style=corner]:not([data-material=classic]):not([data-material=inherit]) .rxmgr-row.fd.off::after{background:radial-gradient(ellipse 80% 116% at 0% 0%,color-mix(in srgb,#fff 88%,var(--rxmgr-row-accent,var(--rxmgr-acc)) 12%) 0%,rgba(255,255,255,.52) 11%,color-mix(in srgb,var(--rxmgr-row-accent,var(--rxmgr-acc)) 10%,transparent) 29%,transparent 62%) border-box,radial-gradient(ellipse 17% 33% at 100% 0%,color-mix(in srgb,#fff 34%,var(--rxmgr-reflect-color,#fff) 66%) 0%,color-mix(in srgb,var(--rxmgr-reflect-color,#fff) 7%,transparent) 40%,transparent 80%) border-box}
:is(#rxmgr-root,#rxmgr-quick)[data-glass-edge=on][data-glass-edge-style=corner]:not([data-material=classic]):not([data-material=inherit]) .rxmgr-row.fd.off::before{background:radial-gradient(ellipse 50% 88% at 100% 100%,color-mix(in srgb,#fff 9%,var(--rxmgr-folder-reflect-accent,var(--rxmgr-acc)) 91%) 0%,color-mix(in srgb,var(--rxmgr-folder-reflect-accent,var(--rxmgr-acc)) 6%,transparent) 25%,transparent 70%) border-box,radial-gradient(ellipse 12% 39% at 0% 100%,color-mix(in srgb,var(--rxmgr-folder-reflect-accent,#fff) 5.5%,transparent) 0%,color-mix(in srgb,var(--rxmgr-folder-reflect-accent,#fff) 2.5%,transparent) 34%,transparent 82%) border-box,radial-gradient(ellipse 82% 26% at 80% 100%,rgba(190,197,208,.045) 0%,rgba(190,197,208,.02) 42%,transparent 86%) border-box;opacity:.19;filter:saturate(.45)}
#rxmgr-quick[data-glass-edge=on][data-glass-edge-style=corner]:not([data-material=classic]):not([data-material=inherit]) .rxmgr-row.fd.off::before{opacity:.17}

/* 角光 · 预览 */
.rxmgr-pv.edge-on.corner :is(.rxmgr-pv-win,.rxmgr-pv-row,.rxmgr-pv-b)::after{background:radial-gradient(ellipse 76% 112% at 0% 0%,rgba(255,255,255,.94) 0%,rgba(255,255,255,.56) 11%,rgba(255,255,255,.18) 27%,transparent 60%) border-box,radial-gradient(ellipse 17% 33% at 100% 0%,color-mix(in srgb,color-mix(in srgb,#fff 18%,var(--pacc) 82%) 16%,transparent) 0%,color-mix(in srgb,var(--pacc) 7%,transparent) 38%,transparent 80%) border-box;opacity:.98}
.rxmgr-pv.edge-on.corner :is(.rxmgr-pv-win,.rxmgr-pv-row,.rxmgr-pv-b)::before{background:radial-gradient(ellipse 56% 98% at 100% 100%,color-mix(in srgb,color-mix(in srgb,#fff 24%,var(--pacc) 76%) 52%,transparent) 0%,color-mix(in srgb,var(--pacc) 17%,transparent) 24%,transparent 70%) border-box,radial-gradient(ellipse 13% 31% at 0% 100%,color-mix(in srgb,color-mix(in srgb,#fff 6%,var(--pacc) 94%) 7%,transparent) 0%,color-mix(in srgb,var(--pacc) 3%,transparent) 34%,transparent 80%) border-box,radial-gradient(ellipse 76% 22% at 78% 100%,color-mix(in srgb,color-mix(in srgb,#fff 4%,var(--pacc) 96%) 4%,transparent) 0%,color-mix(in srgb,var(--pacc) 2%,transparent) 40%,transparent 84%) border-box;opacity:.5}
.rxmgr-pv.edge-on.corner .rxmgr-pv-row.off::after{opacity:.38;filter:saturate(.45)}
.rxmgr-pv.edge-on.corner .rxmgr-pv-row.off::before{opacity:.22;filter:saturate(.38)}
.rxmgr-pv.edge-on.corner .rxmgr-pv-row.fd{--p-reflect-upper:var(--pacc);--p-reflect-lower:var(--pacc);--p-k:4%}
.rxmgr-pv.edge-on.corner.reflect-white .rxmgr-pv-row.fd{--p-reflect-upper:#fff;--p-reflect-lower:#fff}
.rxmgr-pv.edge-on.corner.reflect-self .rxmgr-pv-row.fd{--p-reflect-upper:var(--p-row-accent,var(--pacc));--p-reflect-lower:var(--p-row-accent,var(--pacc))}
.rxmgr-pv.edge-on.corner.reflect-adjacent .rxmgr-pv-row.fd{--p-reflect-upper:var(--p-upper-accent,#fff);--p-reflect-lower:var(--p-lower-accent,#fff)}
.rxmgr-qprev.rxmgr-pv.edge-on.corner .rxmgr-pv-row.fd{--p-k:5%}
.rxmgr-pv.edge-on.corner .rxmgr-pv-row.fd:not(.off)::after{background:radial-gradient(ellipse 76% 112% at 0% 0%,rgba(255,255,255,.94) 0%,rgba(255,255,255,.56) 11%,rgba(255,255,255,.18) 27%,transparent 60%) border-box,radial-gradient(ellipse 17% 33% at 100% 0%,color-mix(in srgb,color-mix(in srgb,#fff 18%,var(--p-reflect-upper) 78%) 34%,transparent) 0%,color-mix(in srgb,var(--p-reflect-upper) 16%,transparent) 38%,transparent 80%) border-box;opacity:.98}
.rxmgr-pv.edge-on.corner .rxmgr-pv-row.fd:not(.off)::before{background:radial-gradient(ellipse 56% 98% at 100% 100%,color-mix(in srgb,color-mix(in srgb,#fff 24%,var(--p-reflect-lower) 76%) 74%,transparent) 0%,color-mix(in srgb,var(--p-reflect-lower) 27%,transparent) 24%,transparent 70%) border-box,radial-gradient(ellipse 13% 31% at 0% 100%,color-mix(in srgb,color-mix(in srgb,#fff 6%,var(--p-reflect-lower) 94%) 24%,transparent) 0%,color-mix(in srgb,var(--p-reflect-lower) 10%,transparent) 34%,transparent 80%) border-box,radial-gradient(ellipse 76% 22% at 78% 100%,color-mix(in srgb,color-mix(in srgb,#fff 4%,var(--p-reflect-lower) 96%) 9%,transparent) 0%,color-mix(in srgb,var(--p-reflect-lower) var(--p-k),transparent) 40%,transparent 84%) border-box;opacity:.5}
.rxmgr-pv.edge-on.corner .rxmgr-pv-row.fd.off::after{background:radial-gradient(ellipse 80% 116% at 0% 0%,color-mix(in srgb,#fff 88%,var(--pacc) 12%) 0%,rgba(255,255,255,.52) 11%,color-mix(in srgb,var(--pacc) 10%,transparent) 29%,transparent 62%) border-box}
.rxmgr-pv.edge-on.corner .rxmgr-pv-row.fd.off::before{background:radial-gradient(ellipse 58% 102% at 100% 100%,color-mix(in srgb,#fff 20%,var(--pacc) 80%) 0%,color-mix(in srgb,var(--pacc) 16%,transparent) 24%,transparent 70%),radial-gradient(ellipse 88% 30% at 78% 100%,color-mix(in srgb,#fff 10%,var(--pacc) 90%) 0%,color-mix(in srgb,var(--pacc) 7%,transparent) 38%,transparent 84%) border-box}

/* ===== 扩散渐变 ===== */
:is(#rxmgr-root,#rxmgr-quick)[data-glass-edge=on][data-glass-edge-style=diffuse]:not([data-material=classic]):not([data-material=inherit]) :is(.rxmgr-win,.rxmgr-box,.rxmgr-row,.rxmgr-b,.rxmgr-tab,.rxmgr-qic,.rxmgr-ar2)::after,:is(#rxmgr-root,#rxmgr-quick)[data-glass-edge=on][data-glass-edge-style=diffuse]:not([data-material=classic]):not([data-material=inherit]) :is(.rxmgr-win,.rxmgr-box,.rxmgr-row,.rxmgr-b,.rxmgr-tab,.rxmgr-qic,.rxmgr-ar2)::before,.rxmgr-pv.edge-on.diffuse :is(.rxmgr-pv-win,.rxmgr-pv-row,.rxmgr-pv-b)::after,.rxmgr-pv.edge-on.diffuse :is(.rxmgr-pv-win,.rxmgr-pv-row,.rxmgr-pv-b)::before{content:"";position:absolute;inset:0;z-index:2;pointer-events:none;border-radius:inherit;box-sizing:border-box;border:0;-webkit-mask:none;mask:none}
:is(#rxmgr-root,#rxmgr-quick)[data-glass-edge=on][data-glass-edge-style=diffuse]:not([data-material=classic]):not([data-material=inherit]) :is(.rxmgr-win,.rxmgr-box,.rxmgr-row,.rxmgr-b,.rxmgr-tab,.rxmgr-qic,.rxmgr-ar2)::after{background:radial-gradient(ellipse 76% 112% at 0% 0%,color-mix(in srgb,#fff 90%,var(--rxmgr-glass-tint,var(--rxmgr-fg)) 10%) 0%,rgba(255,255,255,.54) 11%,rgba(255,255,255,.18) 27%,transparent 60%);opacity:.98}
:is(#rxmgr-root,#rxmgr-quick)[data-glass-edge=on][data-glass-edge-style=diffuse]:not([data-material=classic]):not([data-material=inherit]) :is(.rxmgr-win,.rxmgr-box,.rxmgr-row,.rxmgr-b,.rxmgr-tab,.rxmgr-qic,.rxmgr-ar2)::before{background:radial-gradient(ellipse 58% 102% at 100% 100%,color-mix(in srgb,#fff 22%,var(--rxmgr-glass-tint,var(--rxmgr-acc)) 78%) 0%,color-mix(in srgb,var(--rxmgr-glass-tint,var(--rxmgr-acc)) 17%,transparent) 24%,transparent 70%),radial-gradient(ellipse 88% 30% at 78% 100%,color-mix(in srgb,#fff 12%,var(--rxmgr-glass-tint,var(--rxmgr-acc)) 88%) 0%,color-mix(in srgb,var(--rxmgr-glass-tint,var(--rxmgr-acc)) 7%,transparent) 38%,transparent 84%);opacity:.42}
:is(#rxmgr-root,#rxmgr-quick)[data-glass-edge=on][data-glass-edge-style=diffuse]:not([data-material=classic]):not([data-material=inherit]) :is(.rxmgr-win,.rxmgr-box)::after{background:radial-gradient(ellipse 82% 118% at 0% 0%,rgba(255,255,255,.92) 0%,rgba(255,255,255,.56) 11%,rgba(255,255,255,.18) 28%,transparent 62%);opacity:1}
:is(#rxmgr-root,#rxmgr-quick)[data-glass-edge=on][data-glass-edge-style=diffuse]:not([data-material=classic]):not([data-material=inherit]) :is(.rxmgr-win,.rxmgr-box)::before{background:radial-gradient(ellipse 56% 100% at 100% 100%,color-mix(in srgb,#fff 20%,var(--rxmgr-acc) 80%) 0%,color-mix(in srgb,var(--rxmgr-acc) 16%,transparent) 25%,transparent 72%),radial-gradient(ellipse 88% 28% at 80% 100%,color-mix(in srgb,#fff 10%,var(--rxmgr-acc) 90%) 0%,color-mix(in srgb,var(--rxmgr-acc) 6%,transparent) 40%,transparent 86%);opacity:.4}
:is(#rxmgr-root,#rxmgr-quick)[data-glass-edge=on][data-glass-edge-style=diffuse]:not([data-material=classic]):not([data-material=inherit]) .rxmgr-row.fd::after{background:radial-gradient(ellipse 80% 116% at 0% 0%,color-mix(in srgb,#fff 88%,var(--rxmgr-row-accent,var(--rxmgr-acc)) 12%) 0%,rgba(255,255,255,.52) 11%,color-mix(in srgb,var(--rxmgr-row-accent,var(--rxmgr-acc)) 10%,transparent) 29%,transparent 62%);opacity:.98}
:is(#rxmgr-root,#rxmgr-quick)[data-glass-edge=on][data-glass-edge-style=diffuse]:not([data-material=classic]):not([data-material=inherit]) .rxmgr-row.fd::before{background:radial-gradient(ellipse 58% 102% at 100% 100%,color-mix(in srgb,#fff 20%,var(--rxmgr-row-accent,var(--rxmgr-acc)) 80%) 0%,color-mix(in srgb,var(--rxmgr-row-accent,var(--rxmgr-acc)) 17%,transparent) 24%,transparent 70%),radial-gradient(ellipse 88% 30% at 78% 100%,color-mix(in srgb,#fff 10%,var(--rxmgr-row-accent,var(--rxmgr-acc)) 90%) 0%,color-mix(in srgb,var(--rxmgr-row-accent,var(--rxmgr-acc)) 7%,transparent) 38%,transparent 84%);opacity:.4}
:is(#rxmgr-root,#rxmgr-quick)[data-glass-edge=on][data-glass-edge-style=diffuse]:not([data-material=classic]):not([data-material=inherit]) .rxmgr-row.off::after{opacity:.34;filter:saturate(.42)}
:is(#rxmgr-root,#rxmgr-quick)[data-glass-edge=on][data-glass-edge-style=diffuse]:not([data-material=classic]):not([data-material=inherit]) .rxmgr-row.off::before{background:radial-gradient(ellipse 58% 102% at 100% 100%,rgba(205,211,222,.13) 0%,rgba(180,188,202,.06) 25%,transparent 72%),radial-gradient(ellipse 88% 30% at 78% 100%,rgba(205,211,222,.07) 0%,rgba(180,188,202,.03) 38%,transparent 84%);opacity:.18;filter:saturate(.3)}
.rxmgr-pv.edge-on.diffuse :is(.rxmgr-pv-win,.rxmgr-pv-row,.rxmgr-pv-b)::after{background:radial-gradient(ellipse 76% 112% at 0% 0%,rgba(255,255,255,.94) 0%,rgba(255,255,255,.55) 11%,rgba(255,255,255,.18) 27%,transparent 60%);opacity:.98}
.rxmgr-pv.edge-on.diffuse :is(.rxmgr-pv-win,.rxmgr-pv-row,.rxmgr-pv-b)::before{background:radial-gradient(ellipse 58% 102% at 100% 100%,color-mix(in srgb,#fff 20%,var(--pacc) 80%) 0%,color-mix(in srgb,var(--pacc) 16%,transparent) 24%,transparent 70%),radial-gradient(ellipse 88% 30% at 78% 100%,color-mix(in srgb,#fff 10%,var(--pacc) 90%) 0%,color-mix(in srgb,var(--pacc) 7%,transparent) 38%,transparent 84%);opacity:.4}
.rxmgr-pv.edge-on.diffuse .rxmgr-pv-row.off::after{opacity:.34;filter:saturate(.42)}
.rxmgr-pv.edge-on.diffuse .rxmgr-pv-row.off::before{opacity:.18;filter:saturate(.3)}
/* 扩散高光 · 面板光层级 / 上下角独立开关 / 按钮条目透明度 */
:is(#rxmgr-root,#rxmgr-quick)[data-glass-edge=on][data-glass-edge-style=diffuse]:not([data-material=classic]):not([data-material=inherit])[data-diffuse-panel-layer=under] :is(.rxmgr-win,.rxmgr-box,.rxmgr-qwin)::after,
:is(#rxmgr-root,#rxmgr-quick)[data-glass-edge=on][data-glass-edge-style=diffuse]:not([data-material=classic]):not([data-material=inherit])[data-diffuse-panel-layer=under] :is(.rxmgr-win,.rxmgr-box,.rxmgr-qwin)::before{z-index:-1!important}
:is(#rxmgr-root,#rxmgr-quick)[data-glass-edge=on][data-glass-edge-style=diffuse]:not([data-material=classic]):not([data-material=inherit])[data-diffuse-panel-tl=off] :is(.rxmgr-win,.rxmgr-box,.rxmgr-qwin)::after{display:none!important}
:is(#rxmgr-root,#rxmgr-quick)[data-glass-edge=on][data-glass-edge-style=diffuse]:not([data-material=classic]):not([data-material=inherit])[data-diffuse-panel-br=off] :is(.rxmgr-win,.rxmgr-box,.rxmgr-qwin)::before{display:none!important}
:is(#rxmgr-root,#rxmgr-quick)[data-glass-edge=on][data-glass-edge-style=diffuse]:not([data-material=classic]):not([data-material=inherit]) :is(.rxmgr-row,.rxmgr-b,.rxmgr-tab,.rxmgr-qic,.rxmgr-ar2)::after{opacity:calc(.98 * var(--rxmgr-diffuse-btn-op,1))!important}
:is(#rxmgr-root,#rxmgr-quick)[data-glass-edge=on][data-glass-edge-style=diffuse]:not([data-material=classic]):not([data-material=inherit]) :is(.rxmgr-row,.rxmgr-b,.rxmgr-tab,.rxmgr-qic,.rxmgr-ar2)::before{opacity:calc(.42 * var(--rxmgr-diffuse-btn-op,1))!important}
:is(#rxmgr-root,#rxmgr-quick)[data-glass-edge=on][data-glass-edge-style=diffuse]:not([data-material=classic]):not([data-material=inherit]) .rxmgr-row.off::after{opacity:calc(.34 * var(--rxmgr-diffuse-btn-op,1))!important}
:is(#rxmgr-root,#rxmgr-quick)[data-glass-edge=on][data-glass-edge-style=diffuse]:not([data-material=classic]):not([data-material=inherit]) .rxmgr-row.off::before{opacity:calc(.18 * var(--rxmgr-diffuse-btn-op,1))!important}

/* ===== 全包围厚度光 ===== */
:is(#rxmgr-root,#rxmgr-quick)[data-glass-edge=on][data-glass-edge-style=full]:not([data-material=classic]):not([data-material=inherit]){--rxmgr-edge-panel:var(--rxmgr-panel-bg);--rxmgr-edge-line:color-mix(in srgb,var(--rxmgr-fg) 28%,transparent)}
:is(#rxmgr-root,#rxmgr-quick)[data-glass-edge=on][data-glass-edge-style=full]:not([data-material=classic]):not([data-material=inherit]) :is(.rxmgr-win,.rxmgr-box){border-color:var(--rxmgr-edge-line)!important;box-shadow:inset 0 1px 0 color-mix(in srgb,#fff 24%,var(--rxmgr-edge-panel)),inset 0 -1px 0 color-mix(in srgb,#000 26%,var(--rxmgr-edge-panel)),0 10px 28px rgba(0,0,0,.18)}
:is(#rxmgr-root,#rxmgr-quick)[data-glass-edge=on][data-glass-edge-style=full]:not([data-material=classic]):not([data-material=inherit]) .rxmgr-row{--rxmgr-edge-surface:color-mix(in srgb,var(--rxmgr-fg) 5%,var(--rxmgr-panel-bg));border-color:color-mix(in srgb,var(--rxmgr-fg) 22%,transparent)!important;box-shadow:inset 0 1px 0 color-mix(in srgb,#fff 30%,var(--rxmgr-edge-surface)),inset 0 -1px 0 color-mix(in srgb,#000 24%,var(--rxmgr-edge-surface))}
:is(#rxmgr-root,#rxmgr-quick)[data-glass-edge=on][data-glass-edge-style=full]:not([data-material=classic]):not([data-material=inherit]) .rxmgr-row.fd{--rxmgr-edge-surface:color-mix(in srgb,var(--rxmgr-row-accent,var(--rxmgr-acc)) 13%,var(--rxmgr-panel-bg))}
:is(#rxmgr-root,#rxmgr-quick)[data-glass-edge=on][data-glass-edge-style=full]:not([data-material=classic]):not([data-material=inherit]) .rxmgr-row.off{--rxmgr-edge-surface:color-mix(in srgb,var(--rxmgr-fg) 2%,var(--rxmgr-panel-bg))}
:is(#rxmgr-root,#rxmgr-quick)[data-glass-edge=on][data-glass-edge-style=full]:not([data-material=classic]):not([data-material=inherit]) :is(.rxmgr-b,.rxmgr-tab,.rxmgr-qic,.rxmgr-ar2){--rxmgr-edge-surface:color-mix(in srgb,var(--rxmgr-fg) 9%,var(--rxmgr-panel-bg));border-color:color-mix(in srgb,var(--rxmgr-fg) 26%,transparent)!important;box-shadow:inset 0 1px 0 color-mix(in srgb,#fff 28%,var(--rxmgr-edge-surface)),inset 0 -1px 0 color-mix(in srgb,#000 24%,var(--rxmgr-edge-surface))}
:is(#rxmgr-root,#rxmgr-quick)[data-glass-edge=on][data-glass-edge-style=full]:not([data-material=classic]):not([data-material=inherit]) :is(.rxmgr-b.pri,.rxmgr-b.on,.rxmgr-tab.on,.rxmgr-qic.on,.rxmgr-ar2.on){--rxmgr-edge-surface:color-mix(in srgb,var(--rxmgr-acc) 26%,var(--rxmgr-panel-bg));box-shadow:inset 0 1px 0 color-mix(in srgb,#fff 30%,var(--rxmgr-edge-surface)),inset 0 -1px 0 color-mix(in srgb,#000 24%,var(--rxmgr-edge-surface))}
:is(#rxmgr-root,#rxmgr-quick)[data-glass-edge=on][data-glass-edge-style=full]:not([data-material=classic]):not([data-material=inherit]) .rxmgr-b.dng{--rxmgr-edge-surface:color-mix(in srgb,#d9534f 18%,var(--rxmgr-panel-bg));box-shadow:inset 0 1px 0 color-mix(in srgb,#fff 26%,var(--rxmgr-edge-surface)),inset 0 -1px 0 color-mix(in srgb,#000 24%,var(--rxmgr-edge-surface))}
:is(#rxmgr-root,#rxmgr-quick)[data-glass-edge=on][data-glass-edge-style=full]:not([data-material=classic]):not([data-material=inherit]) .rxmgr-row.dbef{box-shadow:inset 0 3px 0 var(--rxmgr-acc),inset 0 1px 0 color-mix(in srgb,#fff 26%,var(--rxmgr-edge-surface)),0 2px 8px rgba(0,0,0,.1)}
:is(#rxmgr-root,#rxmgr-quick)[data-glass-edge=on][data-glass-edge-style=full]:not([data-material=classic]):not([data-material=inherit]) .rxmgr-row.daft{box-shadow:inset 0 -3px 0 var(--rxmgr-acc),inset 0 1px 0 color-mix(in srgb,#fff 26%,var(--rxmgr-edge-surface)),0 2px 8px rgba(0,0,0,.1)}
/* 两种风格的预览与实际控件分别对应，左上主光强度始终高于右下辅光。 */
.rxmgr-pv.edge-on.full .rxmgr-pv-win{border:1px solid color-mix(in srgb,var(--pfg) 26%,transparent);box-shadow:inset 0 1px 0 color-mix(in srgb,#fff 28%,var(--pbase)),inset 0 -1px 0 color-mix(in srgb,#000 24%,var(--pbase)),0 8px 20px rgba(0,0,0,.14)}
.rxmgr-pv.edge-on.full .rxmgr-pv-row,.rxmgr-pv.edge-on.full .rxmgr-pv-b{border:1px solid color-mix(in srgb,var(--pfg) 18%,transparent);box-shadow:inset 0 1px 0 color-mix(in srgb,#fff 30%,var(--pbase)),inset 0 -1px 0 color-mix(in srgb,#000 20%,var(--pbase))}
.rxmgr-pv.edge-on.full .rxmgr-pv-row.fd{border-left:3px solid var(--p-row-accent,var(--pacc));box-shadow:inset 0 1px 0 color-mix(in srgb,#fff 30%,var(--pbase)),inset 0 -1px 0 color-mix(in srgb,#000 20%,var(--pbase))}
.rxmgr-pv.edge-on.full .rxmgr-pv-row.off{filter:saturate(.35);opacity:.62}
/* ===== 预览布局与吸顶标题 ===== */
.rxmgr-b:active,.rxmgr-ar2:active{scale:.95}
.rxmgr-pv{position:sticky;top:-10px;z-index:2;flex:none;overflow:hidden;border-radius:16px;padding:12px;background:linear-gradient(135deg,#5b7db8,#b8799c 55%,#d6a96a)}
.rxmgr-pv-back{position:absolute;inset:6px;color:#fff;font-size:15px;line-height:1.6;overflow:hidden;font-weight:700}
.rxmgr-pv-win{position:relative;display:flex;flex-direction:column;gap:5px;padding:8px;border-radius:14px;color:var(--pfg);background:color-mix(in srgb,var(--pbase) var(--pop),transparent);backdrop-filter:blur(var(--pblur));-webkit-backdrop-filter:blur(var(--pblur))}
.rxmgr-pv-row{display:flex;align-items:center;gap:6px;padding:7px 8px;border-radius:10px;background:color-mix(in srgb,var(--pfg) 5%,transparent);font-size:12px}
.rxmgr-pv-row.fd{background:color-mix(in srgb,var(--pfg) 5%,transparent);border-left:3px solid var(--p-row-accent,var(--pacc));box-shadow:none}
.rxmgr-pv.classic .rxmgr-pv-row{border-radius:0;border-bottom:1px solid rgba(128,128,128,.25)}
.rxmgr-pv.liquid .rxmgr-pv-win{background:radial-gradient(ellipse 95% 42% at 18% 0%,rgba(255,255,255,.24) 0%,rgba(255,255,255,.05) 38%,transparent 72%),radial-gradient(ellipse 75% 36% at 88% 100%,rgba(120,210,255,.14) 0%,rgba(255,150,210,.08) 42%,transparent 78%),color-mix(in srgb,var(--pbase) var(--pop),transparent);border:1px solid rgba(255,255,255,.24);-webkit-backdrop-filter:blur(var(--pblur)) saturate(168%) brightness(1.06);backdrop-filter:url(#rxmgr-liquid-refract) blur(var(--pblur)) saturate(168%) brightness(1.06)!important;box-shadow:inset 0 1.5px 0 rgba(255,255,255,.44),inset 1.5px 0 0 rgba(255,255,255,.18),inset 0 -1.5px 0 rgba(120,210,255,.24),inset -1.5px 0 0 rgba(255,150,210,.16),inset 0 12px 22px -12px rgba(255,255,255,.16)}
.rxmgr-pv.edge-on.full.liquid .rxmgr-pv-win{box-shadow:inset 0 1px 0 color-mix(in srgb,#fff 28%,var(--pbase)),inset 0 -1px 0 color-mix(in srgb,#000 24%,var(--pbase)),0 8px 20px rgba(0,0,0,.14)}
.rxmgr-pv-nm{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rxmgr-pv-b{width:20px;height:22px;display:grid;place-items:center;border-radius:6px;background:color-mix(in srgb,var(--pfg) 10%,transparent);font-size:10px;flex:none}
.rxmgr-pv-sw{width:32px;height:18px;border-radius:9px;flex:none;position:relative;background:color-mix(in srgb,var(--pfg) 22%,transparent)}
.rxmgr-pv-sw::after{content:'';position:absolute;top:2px;left:2px;width:14px;height:14px;border-radius:50%;background:var(--pfg)}
.rxmgr-pv-sw.on{background:var(--pacc)}.rxmgr-pv-sw.on::after{left:16px;background:var(--pknob)}
.rxmgr-pvwrap{position:sticky;top:-10px;z-index:2;flex:none;margin:-10px -12px 0;padding:10px 12px;background:var(--rxmgr-base)}
.rxmgr-pvwrap .rxmgr-pv{position:relative;top:0;border:1px solid color-mix(in srgb,var(--rxmgr-fg) 28%,transparent);background-color:var(--pchat);background-size:cover;background-position:center}
.rxmgr-pvwrap .rxmgr-pv-back{color:var(--pink);font-family:var(--pfont);font-weight:400}
.rxmgr-pvwrap .rxmgr-pv-win{font-family:var(--pfont)}
.rxmgr-stuck{position:absolute;left:8px;right:8px;z-index:4;display:flex;align-items:center;gap:8px;min-height:38px;padding:6px 12px 6px 14px;border:1px solid color-mix(in srgb,var(--rxmgr-fg) 12%,transparent);border-left:3px solid var(--stk,var(--rxmgr-acc));border-radius:12px;background:color-mix(in srgb,var(--stk,var(--rxmgr-acc)) 20%,color-mix(in srgb,var(--rxmgr-base) 86%,transparent));-webkit-backdrop-filter:blur(14px) saturate(1.25);backdrop-filter:blur(14px) saturate(1.25);color:var(--rxmgr-fg);box-shadow:0 4px 14px rgba(0,0,0,.16);font-size:12.5px;text-align:left}
#rxmgr-root[data-material=classic] .rxmgr-stuck{background:color-mix(in srgb,var(--stk,var(--rxmgr-acc)) 14%,var(--rxmgr-base));-webkit-backdrop-filter:none;backdrop-filter:none;border-radius:0 0 10px 10px;box-shadow:0 3px 8px rgba(0,0,0,.2)}
.rxmgr-stuck-nm{font-weight:600}
.rxmgr-stuck .rxmgr-meta{opacity:.7;white-space:nowrap}
.rxmgr-stuck[data-arc=off]{border-left:1px solid color-mix(in srgb,var(--rxmgr-fg) 12%,transparent)}
.rxmgr-stuck:active{scale:.985}
.rxmgr-stuck[hidden]{display:none}.rxmgr-stuck-nm{flex:1;min-width:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.rxmgr-pv-folder-icon{flex:none;color:var(--p-row-accent,var(--pacc));font-size:13px}
.rxmgr-qprev.rxmgr-pv{position:relative;top:auto;z-index:auto;flex:none;overflow:hidden;border-radius:16px;padding:12px;background-repeat:no-repeat;background-size:cover;background-position:center;}
.rxmgr-qprev.rxmgr-pv .rxmgr-qwin-pv{color:var(--pfg);border:1px solid color-mix(in srgb,var(--pfg) 22%,transparent)}
.rxmgr-qprev.rxmgr-pv .rxmgr-qic{color:var(--pfg);border-color:color-mix(in srgb,var(--pfg) 22%,transparent)}
.rxmgr-qprev.rxmgr-pv[data-material=frosted] .rxmgr-qwin-pv{background:color-mix(in srgb,var(--pbase) var(--pop),transparent);backdrop-filter:blur(var(--pblur)) saturate(118%);-webkit-backdrop-filter:blur(var(--pblur)) saturate(118%)}
.rxmgr-qprev.rxmgr-pv[data-material=liquid] .rxmgr-qwin-pv{background:linear-gradient(145deg,rgba(255,255,255,.15),rgba(255,255,255,.035) 34%,color-mix(in srgb,var(--pacc) 7%,transparent) 100%),color-mix(in srgb,var(--pbase) var(--pop),transparent);backdrop-filter:url(#rxmgr-liquid-refract) blur(var(--pblur)) saturate(168%) brightness(1.05)!important;-webkit-backdrop-filter:blur(var(--pblur)) saturate(155%)}
.rxmgr-qprev.rxmgr-pv[data-material=classic] .rxmgr-qwin-pv{background:var(--pbase);backdrop-filter:none;-webkit-backdrop-filter:none;border-radius:8px}
.rxmgr-qprev.rxmgr-pv:not(.edge-on) .rxmgr-pv-row::before,
.rxmgr-qprev.rxmgr-pv:not(.edge-on) .rxmgr-pv-row::after{content:none!important}
.rxmgr-qprev.rxmgr-pv .rxmgr-row{color:var(--pfg)}
.rxmgr-qprev.rxmgr-pv:is(.folder-tint,.folder-solid) .rxmgr-pv-row.fd{box-shadow:none}
/* ===== 文件夹整行染色 ===== */
:is(#rxmgr-root,#rxmgr-quick)[data-material]:not([data-material=classic]):not([data-material=inherit]):is([data-folder-row-theme=tint],[data-folder-row-theme=solid]) .rxmgr-row.fd:not(.din){border-left:0!important;background-clip:border-box!important}
:is(#rxmgr-root,#rxmgr-quick)[data-material]:not([data-material=classic]):not([data-material=inherit])[data-folder-row-theme=tint] .rxmgr-row.fd:not(.off):not(.din){background:color-mix(in srgb,var(--rxmgr-row-accent,var(--rxmgr-acc)) 28%,transparent)!important}
:is(#rxmgr-root,#rxmgr-quick)[data-material]:not([data-material=classic]):not([data-material=inherit])[data-folder-row-theme=tint] .rxmgr-row.fd.off:not(.din){background:color-mix(in srgb,var(--rxmgr-row-accent,var(--rxmgr-acc)) 8%,transparent)!important}
:is(#rxmgr-root,#rxmgr-quick)[data-material]:not([data-material=classic]):not([data-material=inherit])[data-folder-row-theme=solid] .rxmgr-row.fd:not(.off):not(.din){background:color-mix(in srgb,var(--rxmgr-row-accent,var(--rxmgr-acc)) var(--rxmgr-folder-solid-opacity,76%),transparent)!important}
:is(#rxmgr-root,#rxmgr-quick)[data-material]:not([data-material=classic]):not([data-material=inherit])[data-folder-row-theme=solid] .rxmgr-row.fd.off:not(.din){background:color-mix(in srgb,var(--rxmgr-row-accent,var(--rxmgr-acc)) var(--rxmgr-folder-solid-off-opacity,27%),transparent)!important}
.rxmgr-pv:is(.folder-tint,.folder-solid) .rxmgr-pv-row.fd{box-shadow:none;background-clip:border-box!important}
.rxmgr-pv.folder-tint .rxmgr-pv-row.fd{background:color-mix(in srgb,var(--p-row-accent,var(--pacc)) 28%,transparent)!important}
.rxmgr-pv.folder-tint .rxmgr-pv-row.fd.off{background:color-mix(in srgb,var(--p-row-accent,var(--pacc)) 8%,transparent)!important}
.rxmgr-pv.folder-solid .rxmgr-pv-row.fd{background:color-mix(in srgb,var(--p-row-accent,var(--pacc)) var(--pfolder-solid-opacity,76%),transparent)!important}
.rxmgr-pv.folder-solid .rxmgr-pv-row.fd.off{background:color-mix(in srgb,var(--p-row-accent,var(--pacc)) var(--pfolder-solid-off-opacity,27%),transparent)!important}

/* ===== 文件夹色弧 ===== */
:is(#rxmgr-root,#rxmgr-quick)[data-folder-arc=on] .rxmgr-row.fd{position:relative!important;border-left:3px solid transparent!important}
:is(#rxmgr-root,#rxmgr-quick)[data-folder-arc=off] .rxmgr-row.fd{border-left:0!important}
.rxmgr-pv.folder-arc-on .rxmgr-pv-row.fd{position:relative!important;border-left:3px solid transparent!important}
.rxmgr-qprev.rxmgr-pv.folder-arc-on .rxmgr-pv-row.fd{border-left:3px solid var(--p-row-accent,var(--pacc))!important}
.rxmgr-pv.folder-arc-off .rxmgr-pv-row.fd{border-left:0!important}
.rxmgr-folder-arc-layer{position:absolute!important;inset:0;z-index:3!important;display:block;box-sizing:border-box!important;border:0!important;border-left:3px solid var(--rxmgr-row-accent,var(--p-row-accent,var(--rxmgr-acc)))!important;border-radius:inherit!important;pointer-events:none!important}
:is(#rxmgr-root,#rxmgr-quick):not([data-material=classic]):not([data-material=inherit]) .rxmgr-row.fd>.rxmgr-folder-arc-layer,.rxmgr-pv.edge-on.full .rxmgr-pv-row.fd>.rxmgr-folder-arc-layer{inset:-1px!important}
:is(#rxmgr-root,#rxmgr-quick)[data-glass-edge=on]:is([data-glass-edge-style=corner],[data-glass-edge-style=diffuse]):not([data-material=classic]):not([data-material=inherit]) .rxmgr-row.fd>.rxmgr-folder-arc-layer{inset:0!important}
:is(#rxmgr-root,#rxmgr-quick)[data-folder-arc=off] .rxmgr-folder-arc-layer,.rxmgr-pv.folder-arc-off .rxmgr-folder-arc-layer{display:none!important}


/* 字体调节浮层 */
.rxmgr-font-panel{position:absolute;z-index:40;top:8px;left:10px;right:10px;padding:14px;border:1px solid color-mix(in srgb,var(--rxmgr-fg) 7%,transparent);border-radius:20px;background:color-mix(in srgb,var(--rxmgr-base) max(var(--rxmgr-glass-opacity,82%),72%),transparent);-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);color:var(--rxmgr-fg);box-shadow:0 10px 32px rgba(0,0,0,.32);display:flex;flex-direction:column;gap:10px;max-height:38dvh;overflow:auto}
.rxmgr-font-head{display:flex;align-items:center;justify-content:space-between;font-size:14px}
.rxmgr-font-actions{display:flex;justify-content:flex-end;gap:8px}
/* 预览条目的色弧贴齐左缘 */
:is(#rxmgr-root,#rxmgr-quick) .rxmgr-pv .rxmgr-pv-row.fd{position:relative;border-left-width:0!important;padding-left:11px}
:is(#rxmgr-root,#rxmgr-quick) .rxmgr-pv .rxmgr-pv-row.fd>.rxmgr-folder-arc-layer{left:0!important}
:is(#rxmgr-root,#rxmgr-quick) .rxmgr-pv.folder-arc-on .rxmgr-pv-row.fd>.rxmgr-folder-arc-layer{display:block!important}
/* 文件夹开关跟随选色 */
:is(#rxmgr-root,#rxmgr-quick)[data-sw-color=on][data-ctl] .rxmgr-row.fd input.rxmgr-sw:checked{accent-color:var(--rxmgr-row-accent,var(--p-row-accent,var(--rxmgr-acc)));background:var(--rxmgr-row-accent,var(--p-row-accent,var(--rxmgr-acc)))!important;border-color:var(--rxmgr-row-accent,var(--p-row-accent,var(--rxmgr-acc)))!important}
:is(#rxmgr-root,#rxmgr-quick)[data-sw-color=on][data-ctl=native] .rxmgr-row.fd input.rxmgr-sw:checked{background:transparent!important}
:is(#rxmgr-root,#rxmgr-quick) .rxmgr-pv.sw-color .rxmgr-pv-row.fd .rxmgr-pv-sw.on{background:var(--p-row-accent,var(--pacc))}
/* 扩散高光 · 反射来源（默认 = 不加任何覆盖） */
:is(#rxmgr-root,#rxmgr-quick)[data-glass-edge=on][data-glass-edge-style=diffuse]:not([data-material=classic]):not([data-material=inherit])[data-diffuse-reflect=white] :is(.rxmgr-win,.rxmgr-box,.rxmgr-row,.rxmgr-b,.rxmgr-tab,.rxmgr-qic,.rxmgr-ar2)::after,:is(#rxmgr-root,#rxmgr-quick)[data-glass-edge=on][data-glass-edge-style=diffuse]:not([data-material=classic]):not([data-material=inherit])[data-diffuse-reflect=white] :is(.rxmgr-win,.rxmgr-box,.rxmgr-row,.rxmgr-b,.rxmgr-tab,.rxmgr-qic,.rxmgr-ar2)::before{--rxmgr-acc:#fff;--rxmgr-fg:#fff;--rxmgr-glass-tint:#fff;--rxmgr-row-accent:#fff}
:is(#rxmgr-root,#rxmgr-quick)[data-glass-edge=on][data-glass-edge-style=diffuse]:not([data-material=classic]):not([data-material=inherit]):is([data-diffuse-reflect=self],[data-diffuse-reflect=adjacent]) .rxmgr-row.fd::after{background:radial-gradient(ellipse 80% 116% at 0% 0%,color-mix(in srgb,#fff 68%,var(--rxmgr-row-accent,var(--rxmgr-acc)) 32%) 0%,rgba(255,255,255,.46) 11%,color-mix(in srgb,var(--rxmgr-row-accent,var(--rxmgr-acc)) 38%,transparent) 32%,transparent 66%)}
:is(#rxmgr-root,#rxmgr-quick)[data-glass-edge=on][data-glass-edge-style=diffuse]:not([data-material=classic]):not([data-material=inherit])[data-diffuse-reflect=adjacent] .rxmgr-row.fd::after{--rxmgr-row-accent:var(--rxmgr-upper-accent,#fff)}
:is(#rxmgr-root,#rxmgr-quick)[data-glass-edge=on][data-glass-edge-style=diffuse]:not([data-material=classic]):not([data-material=inherit])[data-diffuse-reflect=adjacent] .rxmgr-row.fd::before{--rxmgr-row-accent:var(--rxmgr-lower-accent,#fff)}
.rxmgr-pv.edge-on.diffuse.reflect-white :is(.rxmgr-pv-win,.rxmgr-pv-row,.rxmgr-pv-b)::after,.rxmgr-pv.edge-on.diffuse.reflect-white :is(.rxmgr-pv-win,.rxmgr-pv-row,.rxmgr-pv-b)::before{--pacc:#fff}
.rxmgr-pv.edge-on.diffuse:is(.reflect-default,.reflect-self) .rxmgr-pv-row.fd::before,.rxmgr-pv.edge-on.diffuse:is(.reflect-default,.reflect-self) .rxmgr-pv-row.fd::after{--pacc:var(--p-row-accent)}
.rxmgr-pv.edge-on.diffuse:is(.reflect-self,.reflect-adjacent) .rxmgr-pv-row.fd::after{background:radial-gradient(ellipse 80% 116% at 0% 0%,color-mix(in srgb,#fff 68%,var(--pacc) 32%) 0%,rgba(255,255,255,.46) 11%,color-mix(in srgb,var(--pacc) 38%,transparent) 32%,transparent 66%)}
.rxmgr-pv.edge-on.diffuse.reflect-adjacent .rxmgr-pv-row.fd::after{--pacc:var(--p-upper-accent,#fff)}
.rxmgr-pv.edge-on.diffuse.reflect-adjacent .rxmgr-pv-row.fd::before{--pacc:var(--p-lower-accent,#fff)}
.rxmgr-pv.edge-on.corner.reflect-default .rxmgr-pv-row.fd{--p-reflect-lower:var(--p-row-accent,var(--pacc))}
/* 主面板底栏：待机态沿用 2.60 横向滑动；选中态恢复 2.54 自然换行叠放 */
.rxmgr-sbr.nowrap{flex-wrap:nowrap}
.rxmgr-sbscroll{flex:1;min-width:0;display:flex;flex-direction:column}
.rxmgr-sbbox{display:flex;gap:5px;align-items:center;overflow-x:auto;scrollbar-width:none;touch-action:pan-x;overscroll-behavior-x:contain}
.rxmgr-sbbox.wrap{flex-wrap:wrap;overflow:visible;touch-action:pan-y}
.rxmgr-sbbox::-webkit-scrollbar{display:none}
.rxmgr-sbbox>.rxmgr-b{flex:none;white-space:nowrap}
.rxmgr-sbr.selected{flex-wrap:wrap}
.rxmgr-sbr.selected>.rxmgr-b{flex:none;white-space:nowrap}
.rxmgr-tool.nowrap{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;touch-action:pan-x;overscroll-behavior-x:contain}
.rxmgr-tool.nowrap::-webkit-scrollbar{display:none}
.rxmgr-tool.nowrap .rxmgr-b{flex:none;white-space:nowrap}
.rxmgr-tool.nowrap .rxmgr-sbox{flex:1 0 140px}
/* 预览：按真机宽度排版后等比缩放 */
:is(#rxmgr-root,#rxmgr-quick) .rxmgr-pv-main{width:calc(100% - 16px)!important;max-width:none!important;flex:none!important;margin:10px auto!important;padding:0!important;overflow:hidden;position:relative;display:block!important;height:auto}
.rxmgr-pvscale{position:absolute;left:0;top:0}
.rxmgr-pvrows{display:flex;flex-direction:column;gap:6px;padding:0 8px 8px}
/* 预览里关闭「开关染色」时，条目开关恢复主题色 */
:is(#rxmgr-root,#rxmgr-quick)[data-ctl=capsule] .rxmgr-pv:not(.sw-color) .rxmgr-row.fd input.rxmgr-sw:checked{background:var(--rxmgr-acc)!important;border-color:var(--rxmgr-acc)!important}
:is(#rxmgr-root,#rxmgr-quick) .rxmgr-pv:not(.sw-color) .rxmgr-row.fd input.rxmgr-sw:checked{accent-color:var(--rxmgr-acc)}
/* 工具栏：按钮区自成滚动容器；固定搜索栏时只让它滑动 */
.rxmgr-tool-scroll{display:contents}
.rxmgr-tool.nowrap.fix{overflow:hidden}
.rxmgr-tool.nowrap.fix .rxmgr-sbox{flex:0 0 38%;min-width:110px}
.rxmgr-tool.nowrap.fix .rxmgr-tool-scroll{display:flex;align-items:center;gap:6px;flex:1 1 0;min-width:0;overflow-x:auto;scrollbar-width:none;touch-action:pan-x;overscroll-behavior-x:contain}
.rxmgr-tool.nowrap.fix .rxmgr-tool-scroll::-webkit-scrollbar{display:none}
/* 溢出时使用静态柔和羽化遮罩（不在滚动时重算），手机端零卡顿 */
.rxmgr-sbbox.is-overflow,.rxmgr-qft.is-overflow,.rxmgr-tool.nowrap.fix .rxmgr-tool-scroll.is-overflow{-webkit-mask-image:linear-gradient(90deg,transparent 0,rgba(0,0,0,.45) 8px,#000 20px,#000 calc(100% - 20px),rgba(0,0,0,.45) calc(100% - 8px),transparent 100%);mask-image:linear-gradient(90deg,transparent 0,rgba(0,0,0,.45) 8px,#000 20px,#000 calc(100% - 20px),rgba(0,0,0,.45) calc(100% - 8px),transparent 100%)}
/* 悬浮胶囊底栏（自动跟随当前面板材质、透明度与前景色） */
.rxmgr-sb.is-float{position:absolute;left:10px;right:10px;bottom:10px;z-index:8;border-radius:18px;padding:7px 10px;background:color-mix(in srgb,var(--rxmgr-base) 26%,transparent);border:1px solid color-mix(in srgb,var(--rxmgr-fg) 10%,transparent);box-shadow:0 4px 16px rgba(0,0,0,.14);backdrop-filter:blur(calc(var(--rxmgr-glass-main-blur,8px) + 6px)) saturate(118%);-webkit-backdrop-filter:blur(calc(var(--rxmgr-glass-main-blur,8px) + 6px)) saturate(118%)}
:is(#rxmgr-root,#rxmgr-quick)[data-material=classic] .rxmgr-sb.is-float{background:var(--rxmgr-base);border-color:var(--rxmgr-line);box-shadow:0 4px 12px rgba(0,0,0,.16);backdrop-filter:none;-webkit-backdrop-filter:none}
.rxmgr-tab-track{display:inline-flex;align-items:center;gap:2px;padding:3px;border-radius:999px;background:color-mix(in srgb,var(--rxmgr-fg) 7%,transparent);border:1px solid color-mix(in srgb,var(--rxmgr-fg) 10%,transparent)}
.rxmgr-tab-track .rxmgr-tab{border:0!important;background:transparent!important;border-radius:999px!important;padding:4px 12px!important;box-shadow:none!important}
.rxmgr-tab-track .rxmgr-tab.on{background:color-mix(in srgb,var(--rxmgr-fg) 15%,transparent)!important;color:var(--rxmgr-fg)!important}
/* 预设列表样式 */
.rxmgr-preset-list{display:flex;flex-direction:column;gap:6px;margin:4px 0 6px}
.rxmgr-preset-row{display:flex;align-items:center;gap:6px;padding:6px 8px;border-radius:12px;border:1px solid color-mix(in srgb,var(--rxmgr-fg) 14%,transparent);background:color-mix(in srgb,var(--rxmgr-fg) 4%,transparent)}
.rxmgr-preset-row.on{border-color:var(--rxmgr-acc);background:var(--rxmgr-tint)}
.rxmgr-preset-nm{flex:1;min-width:0;font-size:13px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;cursor:pointer}
/* 预览卡片同步海报柔雾样式（实时跟随 --pop 与 --pblur 滑块） */
.rxmgr-pv.poster .rxmgr-pv-win{border-radius:18px;border:1px solid rgba(255,255,255,.12);background:linear-gradient(160deg,rgba(255,255,255,.045),rgba(255,255,255,.01) 42%,rgba(0,0,0,.22)),color-mix(in srgb,#0f1014 var(--pop),transparent);backdrop-filter:blur(var(--pblur)) saturate(128%);-webkit-backdrop-filter:blur(var(--pblur)) saturate(128%)}
.rxmgr-pv.poster.classic .rxmgr-pv-win{background:#0f1014;backdrop-filter:none;-webkit-backdrop-filter:none}
.rxmgr-pv.poster .rxmgr-pv-row{border-radius:12px;border:1px solid rgba(255,255,255,.08)}
.rxmgr-pv.poster .rxmgr-pv-row.fd:not(.off){background:color-mix(in srgb,var(--p-row-accent,var(--pacc)) 22%,rgba(30,32,38,.72))!important;border-color:color-mix(in srgb,var(--p-row-accent,var(--pacc)) 24%,rgba(255,255,255,.09))!important}
.rxmgr-pv.poster .rxmgr-pv-b{width:22px;height:22px;border-radius:999px;border:1px solid rgba(255,255,255,.1);background:rgba(255,255,255,.06)}
.rxmgr-pv.poster :is(.rxmgr-qic,.rxmgr-ar2,.rxmgr-b){border-radius:999px!important;border:1px solid rgba(255,255,255,.1)!important;background:rgba(255,255,255,.06)!important}
.rxmgr-pv.poster .rxmgr-qwin-pv{border-radius:18px!important;border:1px solid rgba(255,255,255,.12)!important;background:linear-gradient(160deg,rgba(255,255,255,.045),rgba(255,255,255,.01) 42%,rgba(0,0,0,.22)),color-mix(in srgb,#0f1014 var(--pop),transparent)!important}
.rxmgr-sb.is-float.is-wide{left:8px;right:8px;bottom:8px;border-radius:13px;padding:10px 14px}
.rxmgr-sb.is-float.is-wide .rxmgr-b{padding:5px 12px}
.rxmgr-sb.is-float.pv-float{position:relative;left:auto;right:auto;bottom:auto;margin:6px 8px}
.rxmgr-sb.is-float .rxmgr-b{border-radius:999px!important;padding:5px 11px;background:color-mix(in srgb,var(--rxmgr-fg) 8%,transparent)}
.rxmgr-sb.is-float .rxmgr-b.pri{background:color-mix(in srgb,var(--rxmgr-acc) 26%,transparent)}
.rxmgr-sb.is-float .rxmgr-b.dng{background:rgba(217,83,79,.22)}
/* 海报同款 · 柔雾暗墨主题（data-poster="on"） */
:is(#rxmgr-root,#rxmgr-quick)[data-poster=on]{background:transparent!important}
:is(#rxmgr-root,#rxmgr-quick)[data-poster=on] .rxmgr-win{background:linear-gradient(160deg,rgba(255,255,255,.045),rgba(255,255,255,.01) 42%,rgba(0,0,0,.22)),color-mix(in srgb,var(--rxmgr-base) var(--rxmgr-glass-opacity,74%),transparent)!important;border:1px solid rgba(255,255,255,.11)!important;border-radius:24px!important;box-shadow:0 24px 64px rgba(0,0,0,.62),inset 0 1px 0 rgba(255,255,255,.12)!important;backdrop-filter:blur(var(--rxmgr-glass-blur,16px)) saturate(128%)!important;-webkit-backdrop-filter:blur(var(--rxmgr-glass-blur,16px)) saturate(128%)!important}
:is(#rxmgr-root,#rxmgr-quick)[data-poster=on] :is(.rxmgr-win,.rxmgr-qwin){border-radius:22px!important}
:is(#rxmgr-root,#rxmgr-quick)[data-poster=on] .rxmgr-tabs{gap:4px}
:is(#rxmgr-root,#rxmgr-quick)[data-poster=on] .rxmgr-tab-track .rxmgr-tab{border-radius:999px!important;border:0!important;background:transparent!important;box-shadow:none!important}
:is(#rxmgr-root,#rxmgr-quick)[data-poster=on] .rxmgr-tab-track .rxmgr-tab.on{border:0!important;background:rgba(255,255,255,.16)!important;box-shadow:none!important}
:is(#rxmgr-root,#rxmgr-quick)[data-poster=on] :is(.rxmgr-b,.rxmgr-ar2,.rxmgr-qic){border-radius:999px!important;border:1px solid rgba(255,255,255,.1)!important;background:rgba(255,255,255,.06)!important}
:is(#rxmgr-root,#rxmgr-quick)[data-poster=on] :is(.rxmgr-b,.rxmgr-ar2,.rxmgr-qic):is(.on,.pri){background:color-mix(in srgb,var(--rxmgr-acc) 26%,rgba(255,255,255,.10))!important;border-color:color-mix(in srgb,var(--rxmgr-acc) 68%,rgba(255,255,255,.28))!important;color:var(--rxmgr-fg,#fff)!important;box-shadow:0 0 0 1px color-mix(in srgb,var(--rxmgr-acc) 22%,transparent),0 2px 10px color-mix(in srgb,var(--rxmgr-acc) 18%,transparent)!important}
:is(#rxmgr-root,#rxmgr-quick)[data-poster=on] .rxmgr-tab.on:not(.rxmgr-tab-track .rxmgr-tab){background:color-mix(in srgb,var(--rxmgr-acc) 26%,rgba(255,255,255,.10))!important;border-color:color-mix(in srgb,var(--rxmgr-acc) 68%,rgba(255,255,255,.28))!important;color:var(--rxmgr-fg,#fff)!important}
/* 范围标签选中强调色（全局 / 预设 / 角色卡，随当前主题 --rxmgr-acc 自适应；关闭时保留 v2.66.19 原样） */
:is(#rxmgr-root,#rxmgr-quick)[data-tab-accent=on] .rxmgr-tab.on,
:is(#rxmgr-root,#rxmgr-quick)[data-tab-accent=on][data-poster=on] .rxmgr-tab-track .rxmgr-tab.on{background:color-mix(in srgb,var(--rxmgr-acc) 28%,transparent)!important;border:1px solid color-mix(in srgb,var(--rxmgr-acc) 68%,transparent)!important;color:var(--rxmgr-fg)!important;font-weight:700!important;box-shadow:inset 0 1px 0 rgba(255,255,255,.16),0 1px 6px color-mix(in srgb,var(--rxmgr-acc) 24%,transparent)!important}
:is(#rxmgr-root,#rxmgr-quick)[data-tab-accent=on][data-mode=light] .rxmgr-tab.on,
:is(#rxmgr-root,#rxmgr-quick)[data-tab-accent=on][data-mode=light] .rxmgr-tab-track .rxmgr-tab.on{background:color-mix(in srgb,var(--rxmgr-acc) 22%,rgba(255,255,255,.55))!important;border:1px solid color-mix(in srgb,var(--rxmgr-acc) 72%,transparent)!important}
:is(#rxmgr-root,#rxmgr-quick)[data-tab-accent=on][data-poster=on] .rxmgr-tab.on{background:color-mix(in srgb,var(--rxmgr-acc) 26%,rgba(255,255,255,.10))!important;border:1px solid color-mix(in srgb,var(--rxmgr-acc) 68%,rgba(255,255,255,.28))!important;color:var(--rxmgr-fg,#fff)!important}
:is(#rxmgr-root,#rxmgr-quick)[data-poster=on] .rxmgr-b.dng{background:rgba(217,83,79,.22)!important;border-color:rgba(217,83,79,.55)!important;color:#ffb4b2!important}
:is(#rxmgr-root,#rxmgr-quick)[data-poster=on] .rxmgr-b.dirty{background:color-mix(in srgb,var(--rxmgr-acc) 36%,rgba(255,255,255,.12))!important;border-color:var(--rxmgr-acc)!important}
:is(#rxmgr-root,#rxmgr-quick)[data-poster=on] .rxmgr-row{border-radius:14px!important;background:rgba(255,255,255,.045)!important;border:1px solid rgba(255,255,255,.07)!important}
:is(#rxmgr-root,#rxmgr-quick)[data-poster=on] .rxmgr-row.fd:not(.off):not(.din){background:color-mix(in srgb,var(--rxmgr-row-accent,var(--rxmgr-acc)) 22%,rgba(30,32,38,.72))!important;border-color:color-mix(in srgb,var(--rxmgr-row-accent,var(--rxmgr-acc)) 24%,rgba(255,255,255,.09))!important}
:is(#rxmgr-root,#rxmgr-quick)[data-poster=on] .rxmgr-row.fd.off:not(.din){background:color-mix(in srgb,var(--rxmgr-row-accent,var(--rxmgr-acc)) 9%,rgba(26,28,34,.62))!important}
:is(#rxmgr-root,#rxmgr-quick)[data-poster=on] .rxmgr-in{border-radius:12px!important;border:1px solid rgba(255,255,255,.1)!important;background:rgba(255,255,255,.055)!important}
/* 按钮自定义排序列表 */
.rxmgr-sort-wrap{margin:4px 0}
.rxmgr-sort-list{display:flex;flex-direction:column;gap:4px;margin-top:4px;padding:6px;border:1px solid color-mix(in srgb,var(--rxmgr-fg) 14%,transparent);border-radius:10px}
.rxmgr-sort-row{display:flex;align-items:center;gap:6px;padding:4px 6px;border-radius:8px;background:color-mix(in srgb,var(--rxmgr-fg) 5%,transparent)}
.rxmgr-sort-row.off{opacity:.55}
.rxmgr-sort-row.dragging{opacity:.38}
.rxmgr-sort-row.dbef{box-shadow:inset 0 2px 0 var(--rxmgr-acc)}
.rxmgr-sort-row.daft{box-shadow:inset 0 -2px 0 var(--rxmgr-acc)}
.rxmgr-sort-hdl{width:20px;font-size:15px}
.rxmgr-sort-nm{flex:1;min-width:0;font-size:12.5px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
/* 四项独立描边开关（面板 / 文件夹 / 条目 / 按钮，全主题通用，精简高效匹配） */
.rxmgr-bd-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;margin:2px 0 4px}
.rxmgr-bd-chip{display:flex;align-items:center;justify-content:center;gap:5px;padding:7px 4px;border-radius:10px;border:1px solid color-mix(in srgb,var(--rxmgr-fg) 14%,transparent);background:color-mix(in srgb,var(--rxmgr-fg) 5%,transparent);font-size:12.5px;cursor:pointer;white-space:nowrap}
:is(#rxmgr-root,#rxmgr-quick)[data-bd-panel=off] :is(.rxmgr-win,.rxmgr-qwin,.rxmgr-dlg,.rxmgr-box,.rxmgr-sb,.rxmgr-sb.is-float,.rxmgr-qft,.rxmgr-stuck){border-color:transparent!important;border-width:0!important;outline:none!important}
:is(#rxmgr-root,#rxmgr-quick)[data-bd-panel=off] :is(.rxmgr-win,.rxmgr-qwin,.rxmgr-dlg,.rxmgr-box)::before,
:is(#rxmgr-root,#rxmgr-quick)[data-bd-panel=off] :is(.rxmgr-win,.rxmgr-qwin,.rxmgr-dlg,.rxmgr-box)::after{content:none!important;display:none!important}
:is(#rxmgr-root,#rxmgr-quick)[data-bd-panel=off] .rxmgr-win{box-shadow:0 20px 56px rgba(0,0,0,.48)!important}
:is(#rxmgr-root,#rxmgr-quick)[data-bd-panel=off] .rxmgr-sb.is-float{box-shadow:none!important}
:is(#rxmgr-root,#rxmgr-quick)[data-bd-panel=off] .rxmgr-stuck:not([data-arc=off]){border-left:3px solid var(--stk,var(--rxmgr-acc))!important}
:is(#rxmgr-root,#rxmgr-quick)[data-bd-folder=off] .rxmgr-row.fd{border-color:transparent!important;border-width:0!important;box-shadow:none!important;outline:none!important}
:is(#rxmgr-root,#rxmgr-quick)[data-bd-folder=off] .rxmgr-row.fd::before,
:is(#rxmgr-root,#rxmgr-quick)[data-bd-folder=off] .rxmgr-row.fd::after{content:none!important;display:none!important}
:is(#rxmgr-root,#rxmgr-quick)[data-bd-row=off] .rxmgr-row:not(.fd){border-color:transparent!important;border-width:0!important;box-shadow:none!important;outline:none!important}
:is(#rxmgr-root,#rxmgr-quick)[data-bd-row=off] .rxmgr-row:not(.fd)::before,
:is(#rxmgr-root,#rxmgr-quick)[data-bd-row=off] .rxmgr-row:not(.fd)::after{content:none!important;display:none!important}
:is(#rxmgr-root,#rxmgr-quick)[data-bd-btn=off] :is(.rxmgr-b,.rxmgr-ar2,.rxmgr-qic,.rxmgr-tab-track,.rxmgr-tab,.rxmgr-in,.rxmgr-sel,.rxmgr-sort-list,.rxmgr-preset-row,.rxmgr-card,.rxmgr-bd){border-color:transparent!important;border-width:0!important;box-shadow:none!important;outline:none!important}
:is(#rxmgr-root,#rxmgr-quick)[data-bd-btn=off] :is(.rxmgr-b,.rxmgr-ar2,.rxmgr-qic,.rxmgr-tab-track,.rxmgr-tab,.rxmgr-in,.rxmgr-sel)::before,
:is(#rxmgr-root,#rxmgr-quick)[data-bd-btn=off] :is(.rxmgr-b,.rxmgr-ar2,.rxmgr-qic,.rxmgr-tab-track,.rxmgr-tab,.rxmgr-in,.rxmgr-sel)::after{content:none!important;display:none!important}
/* 预览窗同步四项独立描边 */
.rxmgr-pv[data-bd-panel=off] :is(.rxmgr-pv-win,.rxmgr-qwin-pv,.rxmgr-win,.rxmgr-qwin,.rxmgr-sb,.rxmgr-sb.is-float,.rxmgr-qft){border-color:transparent!important;border-width:0!important;box-shadow:none!important;outline:none!important}
.rxmgr-pv[data-bd-panel=off] :is(.rxmgr-pv-win,.rxmgr-qwin-pv,.rxmgr-win,.rxmgr-qwin)::before,
.rxmgr-pv[data-bd-panel=off] :is(.rxmgr-pv-win,.rxmgr-qwin-pv,.rxmgr-win,.rxmgr-qwin)::after{content:none!important;display:none!important}
.rxmgr-pv[data-bd-folder=off] :is(.rxmgr-pv-row.fd,.rxmgr-row.fd){border-color:transparent!important;border-width:0!important;box-shadow:none!important;outline:none!important}
.rxmgr-pv[data-bd-folder=off] :is(.rxmgr-pv-row.fd,.rxmgr-row.fd)::before,
.rxmgr-pv[data-bd-folder=off] :is(.rxmgr-pv-row.fd,.rxmgr-row.fd)::after{content:none!important;display:none!important}
.rxmgr-pv[data-bd-row=off] :is(.rxmgr-pv-row:not(.fd),.rxmgr-row:not(.fd)){border-color:transparent!important;border-width:0!important;box-shadow:none!important;outline:none!important}
.rxmgr-pv[data-bd-row=off] :is(.rxmgr-pv-row:not(.fd),.rxmgr-row:not(.fd))::before,
.rxmgr-pv[data-bd-row=off] :is(.rxmgr-pv-row:not(.fd),.rxmgr-row:not(.fd))::after{content:none!important;display:none!important}
.rxmgr-pv[data-bd-btn=off] :is(.rxmgr-pv-b,.rxmgr-b,.rxmgr-qic,.rxmgr-tab-track,.rxmgr-tab,.rxmgr-in){border-color:transparent!important;border-width:0!important;box-shadow:none!important;outline:none!important}
.rxmgr-pv[data-bd-btn=off] :is(.rxmgr-pv-b,.rxmgr-b,.rxmgr-qic,.rxmgr-tab,.rxmgr-in)::before,
.rxmgr-pv[data-bd-btn=off] :is(.rxmgr-pv-b,.rxmgr-b,.rxmgr-qic,.rxmgr-tab,.rxmgr-in)::after{content:none!important;display:none!important}
  

/* ===== 正则管理器专属扩展样式 ===== */
.rxmgr-save-btn{font-weight:650;padding:5px 11px;min-height:30px;display:inline-flex;align-items:center;gap:5px;transition:all .18s}
.rxmgr-save-btn.dirty{background:var(--rxmgr-acc)!important;color:var(--rxmgr-knob)!important;border-color:var(--rxmgr-acc)!important;box-shadow:0 0 0 2px color-mix(in srgb,var(--rxmgr-acc) 28%,transparent)}
.rxmgr-save-btn:disabled{opacity:.42;cursor:default}
.rxmgr-bd.beauty{background:rgba(155,114,255,.22);color:#c7b0ff;border:1px solid rgba(155,114,255,.32)}
.rxmgr-bd.prompt{background:rgba(245,166,35,.22);color:#ffd082;border:1px solid rgba(245,166,35,.32)}
.rxmgr-bd.both{background:rgba(235,87,87,.22);color:#ff9e9e;border:1px solid rgba(235,87,87,.32)}
.rxmgr-bd.hide{background:rgba(56,189,248,.16);color:#93d5ff;border:1px solid rgba(56,189,248,.28)}
:is(#rxmgr-root,#rxmgr-quick)[data-mode=light] .rxmgr-bd.hide{color:#0369a1}
.rxmgr-bd.perm{background:rgba(148,163,184,.24);color:#cbd5e1;border:1px solid rgba(148,163,184,.3)}
.rxmgr-bd.staged{background:rgba(255,193,7,.22);color:#ffe082;border:1px solid rgba(255,193,7,.4);font-weight:650}
:is(#rxmgr-root,#rxmgr-quick)[data-mode=light] .rxmgr-bd.beauty{color:#5e35b1}
:is(#rxmgr-root,#rxmgr-quick)[data-mode=light] .rxmgr-bd.prompt{color:#b45309}
:is(#rxmgr-root,#rxmgr-quick)[data-mode=light] .rxmgr-bd.both{color:#b91c1c}
:is(#rxmgr-root,#rxmgr-quick)[data-mode=light] .rxmgr-bd.perm{color:#475569}
:is(#rxmgr-root,#rxmgr-quick)[data-mode=light] .rxmgr-bd.staged{color:#92400e}
.rxmgr-row.is-dirty{box-shadow:inset 2px 0 0 #fbbf24}
.rxmgr-sync.is-dirty{color:#fbbf24;opacity:1;font-weight:650}
:is(#rxmgr-root,#rxmgr-quick)[data-mode=light] .rxmgr-sync.is-dirty{color:#b45309}
.rxmgr-chk-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:6px;margin:4px 0}
.rxmgr-chk-chip{display:flex;align-items:center;gap:6px;padding:6px 8px;border-radius:10px;border:1px solid color-mix(in srgb,var(--rxmgr-fg) 14%,transparent);background:color-mix(in srgb,var(--rxmgr-fg) 4%,transparent);font-size:12.5px;cursor:pointer}
.rxmgr-depth-row{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:4px}
.rxmgr-kind-bar{display:flex;gap:6px;align-items:center;flex-wrap:wrap;padding:6px 8px;border-radius:10px;background:color-mix(in srgb,var(--rxmgr-fg) 5%,transparent);font-size:12px;margin:4px 0}
.rxmgr-diff-list{display:flex;flex-direction:column;gap:5px;max-height:46dvh;overflow:auto}
.rxmgr-diff-item{display:flex;align-items:center;gap:6px;padding:6px 8px;border-radius:8px;background:color-mix(in srgb,var(--rxmgr-fg) 5%,transparent);font-size:12.5px}
.rxmgr-diff-item.add{border-left:3px solid #2ecc71}
.rxmgr-diff-item.del{border-left:3px solid #e74c3c}
.rxmgr-diff-item.mod{border-left:3px solid #f1c40f}
`;
  const LIQUID_SVG = 'rxmgr-liquid-defs';
  try {
    const svgNS = 'http://www.w3.org/2000/svg', svgDefs = D.createElementNS(svgNS, 'svg');
    svgDefs.setAttribute('id', LIQUID_SVG); svgDefs.setAttribute('aria-hidden', 'true');
    svgDefs.style.cssText = 'position:fixed;width:0;height:0;overflow:hidden;pointer-events:none;opacity:0';
    svgDefs.innerHTML = '<defs><filter id="rxmgr-liquid-refract" x="-10%" y="-10%" width="120%" height="120%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="0.011 0.015" numOctaves="2" seed="7" result="noise"/><feGaussianBlur in="noise" stdDeviation="2.6" result="soft"/><feDisplacementMap in="SourceGraphic" in2="soft" scale="16" xChannelSelector="R" yChannelSelector="G"/></filter></defs>';
    D.body.append(svgDefs);
  } catch {}
  const styleEl = h('style', { id: STY }, CSS);
  D.head.append(styleEl);
  // 单份 <style> 注入：确保 Chromium 中 backdrop-filter: url(#...-liquid-refract) 正常解析文档内 SVG 滤镜
  const keepStyle = () => {
    try {
      if (!styleEl.isConnected) D.head.append(styleEl);
    } catch {}
  };
  const styleWatch = new P.MutationObserver(keepStyle); styleWatch.observe(D.head, { childList: true });

  let sbxTimer = 0;
  const sbx = searchBox('搜索名称或正则…', v => { q = v; clearTimeout(sbxTimer); sbxTimer = setTimeout(render, v ? 200 : 0); }, 'flex:1;min-width:120px');
  el.rangeBtn = btn('区间全选', toggleRangePick);
  el.sync = h('span', { class: 'rxmgr-sync' }, '✓ 已同步');
  el.saveBtn = btn('总保存', () => saveAll(false), 'rxmgr-save-btn');
  el.tabs = h('div', { class: 'rxmgr-tabs' });
  el.list = h('div', { class: 'rxmgr-list' });
  el.sb = h('div', { class: 'rxmgr-sb' });
  el.beautyBtn = h('button', {
    class: 'rxmgr-b rxmgr-vm-btn', title: '一键筛选「美化（仅影响显示）」',
    onclick: () => toggleBeautyFilter('main'),
  });
  el.vmBtn = h('button', {
    class: 'rxmgr-b rxmgr-vm-btn', title: '切换筛选：全部 / 已开启 / 已禁用（仅美化联动按偏好）',
    onclick: () => cycleStatusFilter('main'),
  });
  el.vmDir = h('button', { class: 'rxmgr-b rxmgr-vm-btn', onclick: () => vmSet('main', { dir: S.vm.main.dir === 'desc' ? 'asc' : 'desc' }) });
  el.vmCfg = h('button', { class: 'rxmgr-b rxmgr-vm-btn', title: '列表视图', onclick: () => dlgVm('main') });
  el.tools = h('div', { class: 'rxmgr-tools' + (S.tools ? ' on' : '') }, [
    h('div', { class: 'rxmgr-tool' }, [
      iconBtn('新建正则', 'fa-plus', () => dlgEdit(null), 'pri'),
      iconBtn('新建分组', 'fa-folder-plus', () => dlgFolder(null)),
      iconBtn('导入', 'fa-file-import', pickImportFiles),
      iconBtn('导出全部', 'fa-file-export', exportAll),
      iconBtn('撤销', 'fa-rotate-left', doUndo),
      iconBtn('展开/收起', 'fa-angles-down', toggleAllFolders),
      iconBtn('放弃/刷新', 'fa-arrows-rotate', discardAll),
      iconBtn('重复检测', 'fa-clone', dlgRxDup),
      iconBtn('按名称整理', 'fa-arrow-down-a-z', dlgRxSort),
      iconBtn('排序查看', 'fa-arrow-down-wide-short', dlgRxSortView),
      iconBtn('同步柏宝箱分组', 'fa-rotate', syncBaiBaiGroups),
      iconBtn('检测分组', 'fa-magnifying-glass', dlgDetectGroups),
    ]),
  ]);
  el.toolBtn = btn(S.tools ? '▴ 工具' : '▾ 工具', () => { S.tools = !S.tools; save(); el.tools.classList.toggle('on', S.tools); el.toolBtn.textContent = S.tools ? '▴ 工具' : '▾ 工具'; el.toolBtn.classList.toggle('on', S.tools); }, S.tools ? 'on' : '');
  paintVm();

  el.win = h('div', { class: 'rxmgr-win' }, [
    h('div', { class: 'rxmgr-hd' }, [
      h('b', {}, [h('i', { class: 'fa-solid fa-wand-magic-sparkles', style: 'margin-right:7px;opacity:.85' }), '正则管理器']),
      el.sync,
      btn('偏好', dlgPrefs),
      btn('外观', () => (window.__stmgr_sm?.openAppearance ? window.__stmgr_sm.openAppearance(true) : dlgAppearance())),
      h('button', { class: 'rxmgr-i', onclick: close, title: '关闭' }, '×'),
    ]),
    el.tabs,
    (el.toolScroll = h('div', { class: 'rxmgr-tool-scroll' }, [el.beautyBtn, el.vmBtn, el.vmDir, el.vmCfg, el.toolBtn]), h('div', { class: 'rxmgr-tool rxmgr-tool-top' }, [sbx.box, el.toolScroll])),
    el.tools,
    el.list,
    el.sb,
  ]);
  el.root = h('dialog', { id: ROOT, popover: 'manual', onmousedown: e => { if (e.target === el.root) close(); }, oncancel: e => { e.preventDefault(); if (filePickerActive) { e.stopPropagation(); return; } close(); } }, [el.win]);

  let qsbTimer = 0;
  const qsb = searchBox('搜索名称…', v => { qq2 = v; clearTimeout(qsbTimer); qsbTimer = setTimeout(renderQuick, v ? 110 : 0); });
  el.qsearchBox = qsb.box; el.qsearchInput = qsb.inp; el.qsearchClear = qsb.clear;
  el.qsync = h('span', { class: 'rxmgr-sync' }, '✓ 已同步');
  el.qSaveBtn = btn('总保存', () => saveAll(false), 'rxmgr-save-btn');
  el.qtabs = h('div', { class: 'rxmgr-tabs' });
  el.qlist = h('div', { class: 'rxmgr-list' });
  el.qwin = h('div', { class: 'rxmgr-win rxmgr-qwin' }, [
    h('div', { class: 'rxmgr-qhd', onpointerdown: dragQuick }, [
      h('b', {}, [h('i', { class: 'fa-solid fa-wand-magic-sparkles', style: 'margin-right:5px;opacity:.85' }), '正则快捷']),
      el.qsync,
      h('button', { class: 'rxmgr-qic', title: '打开主页', onclick: () => { hideQuick(); open(); } }, svgI('M3 11l9-8 9 8M5 9.5V21h14V9.5M10 21v-6h4v6')),
      h('button', { class: 'rxmgr-qic', title: '关闭', onclick: closeQuick }, svgI('M6 6l12 12M18 6L6 18')),
    ]),
    el.qtabs, qsb.box, el.qlist,
    (el.qft = h('div', { class: 'rxmgr-qft' })),
  ]);
  el.quick = h('dialog', { id: QUICK, popover: 'manual', oncancel: e => { e.preventDefault(); if (filePickerActive) { e.stopPropagation(); return; } closeQuick(); } }, [el.qwin]);

  syncQuickSearchVis();
  applyListFontSize(fontSize);
  el.stuck = h('button', { class: 'rxmgr-stuck', onclick: collapseStuck }); el.stuck.hidden = true; el.win.append(el.stuck);
  let stuckRaf = 0; el.list.addEventListener('scroll', () => { if (!stuckRaf) stuckRaf = P.requestAnimationFrame(() => { stuckRaf = 0; updStuck(); }); }, { passive: true });
  D.body.append(el.root, el.quick);
  const onQuickResize = () => placeQuick();
  P.addEventListener('resize', onQuickResize, { passive: true });

  // 注册魔法棒菜单、快速回复按钮与悬浮球
  try {
    const menu = D.getElementById('extensionsMenu');
    if (menu) menu.append(h('div', { id: WAND, class: 'list-group-item flex-container flexGap5 interactable', tabindex: '0', title: '安全批量管理酒馆正则', onclick: () => { try { menu.style.display = 'none'; } catch {} open(); } }, [h('div', { class: 'fa-solid fa-wand-magic-sparkles extensionsMenuExtensionButton' }), h('span', {}, '正则管理器')]));
    updateEntryVisibility();
  } catch {}
  try { appendInexistentScriptButtons([{ name: BTN, visible: ballCfg().entries?.quick !== false }]); } catch {}
  try { eventOnButton(BTN, open); } catch {}
  // Floating ball is unified under Script Manager v2.66.19 controller

  const onSwitched = () => setTimeout(() => {
    if ((el.root.classList.contains('on') || quickOn()) && !dirtyInfo.count) { load(); renderTabs(); render(); }
  }, 300);
  ['CHAT_CHANGED', 'OAI_PRESET_CHANGED_AFTER'].forEach(n => { try { eventOn(tavern_events[n], onSwitched); } catch {} });
  try {
    const _ctx = _getStCtx();
    const _es = _ctx?.eventSource;
    const _et = _ctx?.eventTypes || _ctx?.event_types || tavern_events;
    const _bindGen = (name, fn) => {
      const ev = _et?.[name];
      if (_es?.on && ev) { _es.on(ev, fn); _genHooks.push([ev, fn]); }
    };
    _bindGen('GENERATION_STARTED', () => { genFlag = Date.now(); });
    const _onGenEnd = () => {
      genFlag = 0;
      if (genFlushTimer) clearTimeout(genFlushTimer);
      genFlushTimer = setTimeout(() => { genFlushTimer = 0; flushDeferredWrites(); }, 800);
    };
    _bindGen('GENERATION_ENDED', _onGenEnd);
    _bindGen('GENERATION_STOPPED', _onGenEnd);
    _bindGen('CHAT_CHANGED', () => { genFlag = 0; });
  } catch {}

  const cleanup = () => {
    stopIdleWatch();
    try {
      const _es = _getStCtx()?.eventSource;
      for (const [ev, fn] of _genHooks) _es?.removeListener?.(ev, fn);
      _genHooks.length = 0;
    } catch {}
    try { bDragCleanup && bDragCleanup(); bResize && P.removeEventListener('resize', bResize); } catch {}
    P.removeEventListener('resize', onQuickResize);
    try { styleWatch.disconnect(); } catch {}
    activeFilePickerCleanup?.(); activeFilePickerCleanup = null; filePickerActive = false; activeFilePickerInput = null;
    [ROOT, STY, WAND, BALL, QUICK, LIQUID_SVG].forEach(i => D.getElementById(i)?.remove());
    ballEl = null;
  };
  // === Bridge for merged ST extension ===
  function applySharedPrefs(prefs) {
    if (!prefs || typeof prefs !== 'object') return;
    let changed = false, needTheme = false, needStuck = false, needRender = false;
    if (typeof prefs.sticky === 'boolean' && !!S.sticky !== prefs.sticky) { S.sticky = prefs.sticky; needStuck = true; changed = true; }
    if (typeof prefs.stickyColor === 'boolean' && (S.stickyColor !== false) !== prefs.stickyColor) { S.stickyColor = prefs.stickyColor; needStuck = true; changed = true; }
    if (['follow', 'on', 'off'].includes(prefs.stickyArc) && (S.stickyArc || 'follow') !== prefs.stickyArc) { S.stickyArc = prefs.stickyArc; needStuck = true; changed = true; }
    if (typeof prefs.swColor === 'boolean' && (S.swColor !== false) !== prefs.swColor) { S.swColor = prefs.swColor; needTheme = true; needRender = true; changed = true; }
    if (typeof prefs.tabAccent === 'boolean' && (S.tabAccent !== false) !== prefs.tabAccent) { S.tabAccent = prefs.tabAccent; needTheme = true; changed = true; }

    if (typeof prefs.accordion === 'boolean' && !!S.accordion !== prefs.accordion) {
      S.accordion = prefs.accordion;
      if (prefs.accordion) { const f = Object.keys(S.open).find(k => S.open[k]); S.open = f ? { [f]: true } : {}; }
      needRender = true; changed = true;
    }
    if (typeof prefs.btnDrag === 'boolean' && (S.btnDrag !== false) !== prefs.btnDrag) { S.btnDrag = prefs.btnDrag; changed = true; }
    if (!changed) return;
    save();
    if (needTheme) applyTheme();
    if (needStuck) updStuck();
    if (needRender) render();
  }
  window.__stmgr_rx = {
    applySharedPrefs,
    applySharedEntries: updateEntryVisibility,
    open,
    close,
    openQuick,
    closeQuick,
    placeQuick,
    isOpen: () => el.root.classList.contains('on'),
    isQuickOpen: () => quickOn(),
    syncBaiBaiGroups,
    applySharedTheme,
    applySharedFontSize: v => applyListFontSize(v),
    getSaveBtn: () => el.saveBtn,
    getRoot: () => el.root,
    getQuick: () => el.quick,
  };
  P.__rxmgr_cleanup = cleanup;
  rxLog('INFO', '正则管理器 v3.5.6 已加载');
})();
