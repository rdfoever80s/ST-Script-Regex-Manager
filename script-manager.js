/* 脚本管理器 v2.66.19 — 描边升级为四项自选（面板/文件夹/条目/按钮）+ 滚动/折射/CSS精简性能优化（完整保留 v2.66.18 文件选择器修复） */
(() => {
  'use strict';

  // === ST Extension Compatibility Shim (TavernHelper lazy bridge) ===
  const getScriptTrees = (...a) => (window.TavernHelper && typeof window.TavernHelper.getScriptTrees === 'function') ? window.TavernHelper.getScriptTrees(...a) : [];
  const replaceScriptTrees = (...a) => (window.TavernHelper && typeof window.TavernHelper.replaceScriptTrees === 'function') ? window.TavernHelper.replaceScriptTrees(...a) : Promise.resolve();
  const getScriptId = () => 'st-script-regex-manager';
  const eventOn = (ev, fn) => { try { window.SillyTavern?.getContext?.()?.eventSource?.on?.(ev, fn); } catch {} };
  const tavern_events = new Proxy({}, { get: (_, k) => window.SillyTavern?.getContext?.()?.event_types?.[k] || window.tavern_events?.[k] || k });
  const getCurrentCharacterName = () => { try { return window.TavernHelper?.getCurrentCharacterName?.() ?? window.SillyTavern?.getContext?.()?.name2 ?? ''; } catch { return ''; } };
  const getLoadedPresetName = () => { try { return window.TavernHelper?.getLoadedPresetName?.() ?? ''; } catch { return ''; } };
  const _smQPosKey = () => (window.__stmgr_coord?.getBallMode?.() === 'single' ? 'stmgr_shared_qpos_v1' : K.qpos);
  const P = window.parent, D = P.document, LS = P.localStorage;
  const ROOT = 'scrmgr-root', STY = 'scrmgr-style', WAND = 'scrmgr-wand', BTN = '脚本管理', BALL = 'scrmgr-ball', QUICK = 'scrmgr-quick', BPREV = 'scrmgr-ball-preview';
  const K = { seq: 'scrmgr_seq_v1', st: 'scrmgr_state_v2', re: 'scrmgr_reopen_v1', ball: 'scrmgr_ball_v1', bimg: 'scrmgr_ball_img_v1', bpos: 'scrmgr_ball_pos_v1', font: 'scrmgr_font_size_v1', rv: 'scrmgr_reopen_view_v1', qpos: 'scrmgr_quick_pos_v1', indexUrl: 'scrmgr_script_index_url_v1' };
  try { // 从旧版（tm_ 前缀）迁移设置，只复制一次
    for (const [nw, old] of [['seq', 'tm_seq_v1'], ['st', 'tm_state_v2'], ['ball', 'tm_ball_v1'], ['bimg', 'tm_ball_img_v1'], ['bpos', 'tm_ball_pos_v1'], ['font', 'tm_font_size_v1'], ['qpos', 'tm_quick_pos_v1'], ['indexUrl', 'tm_script_index_url_v1']])
      if (LS.getItem(K[nw]) === null && LS.getItem(old) !== null) LS.setItem(K[nw], LS.getItem(old));
    for (const f of [P.__scrmgr_cleanup, P.__tm_cleanup]) if (typeof f === 'function' && /bDragCleanup/.test(String(f))) f();
  } catch {}
  const INDEX_FILE = 'tm-script-manager-index-v1.json', INDEX_FILE_GZ = 'tm-script-manager-index-v2.json.gz', INDEX_SCHEMA = 2;
  const INDEX_IDB_NAME = 'stmgr_index_db_v1', INDEX_IDB_STORE = 'index', INDEX_IDB_KEY = 'main';
  const jget = (k, d) => { try { const v = JSON.parse(LS.getItem(k)); return v ?? d; } catch { return d; } };
  const jset = (k, v) => { try { LS.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
  const jdel = k => { try { LS.removeItem(k); } catch {} };
  const uid = () => P.crypto?.randomUUID?.() || 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => { const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16); });
  let SELF = ''; try { SELF = getScriptId(); } catch {}
  try { P.__tm_cleanup && P.__tm_cleanup(); } catch {}
  [ROOT, STY, WAND, BALL, QUICK].forEach(i => D.getElementById(i)?.remove());

  const S = Object.assign({ scope: 'global', theme: 'follow', material: 'frosted', glassOpacity: 82, glassBlur: 14, ctl: 'native', open: {}, tools: false }, jget(K.st, {}));
  if (!['follow', 'device', 'light', 'dark'].includes(S.theme)) S.theme = 'follow';
  if (!['inherit', 'classic', 'frosted', 'liquid'].includes(S.material)) S.material = 'frosted';
  if (!['native', 'capsule', 'inherit_capsule', 'inherit_capsule_accent'].includes(S.ctl)) S.ctl = 'native';
  if (!['idb', 'server'].includes(S.indexStore)) S.indexStore = 'idb';
  const storedOpacity = Number(S.glassOpacity), storedBlur = Number(S.glassBlur);
  S.glassOpacity = Math.max(10, Math.min(96, Number.isFinite(storedOpacity) ? storedOpacity : 82));
  S.glassBlur = Math.max(0, Math.min(24, Number.isFinite(storedBlur) ? storedBlur : 14));
  const save = () => jset(K.st, S);
  let curDark = true, moveLock = false;
  let appearancePreviewRefresh = null, highlightPreviewRefresh = null, quickConfigPreviewRefresh = null;
  // 读取宿主窗口的系统配色偏好；不轮询、不扫描页面。
  const deviceScheme = (() => {
    try { const mm = P.matchMedia || window.matchMedia; return typeof mm === 'function' ? mm.call(P, '(prefers-color-scheme: dark)') : null; } catch { return null; }
  })();
  const deviceDark = () => {
    if (deviceScheme) return !!deviceScheme.matches;
    try { return lum(P.getComputedStyle(D.body).color) > 0.5; } catch { return true; }
  };
  const HLD = { night: { color: '#ffe066', opacity: 62 }, day: { color: '#e6a800', opacity: 48 } };
  function hlNorm(x) { const o = Object.assign({ on: true, mode: 'default' }, x || {}); o.day = Object.assign({ ...HLD.day }, o.day); o.night = Object.assign({ ...HLD.night }, o.night); if (!['default', 'plugin', 'theme', 'custom'].includes(o.mode)) o.mode = 'default'; return o; }
  S.hl = hlNorm(S.hl);
  const VMD = () => ({ filter: 'all', order: 'native', dir: 'asc' });
  S.vm = { main: Object.assign(VMD(), S.vm?.main), quick: Object.assign(VMD(), S.vm?.quick) };
  const migrateExpandKey = arr => {
    if (!Array.isArray(arr)) return arr;
    return [...new Set(arr.map(k => k === 'collapse' ? 'expand' : k))];
  };
  if (!Array.isArray(S.qbar)) S.qbar = ['import', 'undo'];
  S.qbar = migrateExpandKey(S.qbar);
  if (S.btnDrag === undefined) S.btnDrag = true;
  if (S.sbFloat === undefined || S.sbFloatUnifiedV2 !== true) { S.sbFloat = true; S.sbFloatUnifiedV2 = true; jset(K.st, S); }
  if (!['dock', 'pill', 'wide'].includes(S.sbStyle)) S.sbStyle = S.posterTheme ? 'wide' : (S.sbFloat ? 'pill' : 'dock');
  S.sbFloat = S.sbStyle !== 'dock';
  if (S.posterTheme === undefined) S.posterTheme = false;
  const normBorders = (b, legacyMode, legacyNone) => {
    if (b && typeof b === 'object') return { panel: b.panel !== false, folder: b.folder !== false, row: b.row !== false, btn: b.btn !== false };
    const m = ['all', 'panel', 'folder', 'none'].includes(legacyMode) ? legacyMode : (legacyNone ? 'none' : 'all');
    return m === 'none' ? { panel: false, folder: false, row: false, btn: false }
      : m === 'panel' ? { panel: true, folder: false, row: false, btn: false }
      : m === 'folder' ? { panel: false, folder: true, row: false, btn: false }
      : { panel: true, folder: true, row: true, btn: true };
  };
  S.borders = normBorders(S.borders, S.borderMode, S.noBorder);
  const anyBorder = b => !!(b && (b.panel || b.folder || b.row || b.btn));
  if (!Array.isArray(S.presets)) S.presets = [];
  if (typeof S.activePreset !== 'string') S.activePreset = S.posterTheme ? 'builtin_poster' : '';
  if (S.toolSortOn === undefined) S.toolSortOn = false;
  if (S.sbSortOn === undefined) S.sbSortOn = false;
  if (S.qbarSortOn === undefined) S.qbarSortOn = false;
  S.toolOrder = migrateExpandKey(Array.isArray(S.toolOrder) ? S.toolOrder : []);
  S.sbOrder = migrateExpandKey(Array.isArray(S.sbOrder) ? S.sbOrder : []);
  S.qbarOrder = migrateExpandKey(Array.isArray(S.qbarOrder) ? S.qbarOrder : []);
  if (S.qsearch === undefined) S.qsearch = true;
  if (S.qarrows === undefined) S.qarrows = false;
  if (S.qedit === undefined) S.qedit = false;
  if (S.qpinAll === undefined) S.qpinAll = false;
  if (S.dupBackToImport === undefined) S.dupBackToImport = false;
  if (S.glassEdge === undefined) S.glassEdge = true;
  if (!['corner', 'full', 'diffuse'].includes(S.glassEdgeStyle)) S.glassEdgeStyle = 'corner';
  if (!Array.isArray(S.sbBar)) S.sbBar = ['import', 'selExpand', 'range'];
  S.sbBar = migrateExpandKey(S.sbBar);
  if (!['default', 'white', 'self', 'adjacent'].includes(S.glassEdgeReflect)) S.glassEdgeReflect = 'adjacent';
  if (!['default', 'white', 'self', 'adjacent'].includes(S.diffuseReflect)) S.diffuseReflect = 'default';
  if (!['under', 'over'].includes(S.diffusePanelLayer)) S.diffusePanelLayer = 'under';
  if (S.diffusePanelTL === undefined) S.diffusePanelTL = false;
  if (S.diffusePanelBR === undefined) S.diffusePanelBR = false;
  { const _do = Number(S.diffuseBtnOpacity); S.diffuseBtnOpacity = Math.max(0, Math.min(100, Number.isFinite(_do) ? Math.round(_do) : 100)); }

  // v2.42：将色弧显示独立于文件夹条目主题；兼容旧版四种组合并保留原视觉状态。
  // 旧 arc -> normal + 色弧开；旧 none -> normal + 色弧关；tint/solid 保留主题并默认色弧关。
  const legacyFolderRowTheme = S.folderRowTheme;
  if (S.folderArcVisible === undefined) S.folderArcVisible = legacyFolderRowTheme === 'arc';
  S.folderArcVisible = S.folderArcVisible !== false;
  if (legacyFolderRowTheme === 'arc' || legacyFolderRowTheme === 'none') S.folderRowTheme = 'normal';
  if (!['normal', 'tint', 'solid'].includes(S.folderRowTheme)) S.folderRowTheme = 'tint';
  const storedFolderRowOpacity = Number(S.folderRowOpacity);
  S.folderRowOpacity = Math.max(0, Math.min(100, Number.isFinite(storedFolderRowOpacity) ? storedFolderRowOpacity : 76));
  if (!Array.isArray(S.toolExternal)) S.toolExternal = [];
  S.toolExternal = migrateExpandKey(S.toolExternal);
  // v2.27：将原本固定显示的四个核心控件纳入外显自定义；首次升级默认维持原位置，后续完全尊重用户选择。
  if (S.toolControlsExternalV1 !== true) {
    S.toolExternal = [...new Set([...S.toolExternal, 'sticky', 'filter', 'direction', 'viewSettings'])];
    S.toolControlsExternalV1 = true;
    jset(K.st, S);
  }
  {
    const oldQView = S.qview;
    S.qview = oldQView && typeof oldQView === 'object'
      ? { filter: oldQView.filter !== false, dir: oldQView.dir !== false, gear: oldQView.gear !== false }
      : { filter: oldQView !== false, dir: oldQView !== false, gear: oldQView !== false };
  }
  let trees = [], sel = new Set(), seq = jget(K.seq, {}), undo = [], q = '', dups = new Map(), groups = [], matchIds = [];
  let treeIndex = new Map(), dupSignature = '', importNameIndexEpoch = 0, treeIndexFingerprint = '';
  let indexDiskData = { schema: INDEX_SCHEMA, scopes: {} }, indexDiskReady = false, indexDiskPromise = null, indexDiskStatus = '等待索引库', indexWriteTimer = null, indexWritePromise = Promise.resolve(), indexLastSaved = 0;
  let indexLoadGeneration = 0, indexRefreshTimer = null, indexRefreshGeneration = 0;
  let indexDiskUrl = jget(K.indexUrl, '');
  // 导入名称索引按结构/名称版本失效；单纯启停状态变化不会重建索引。
  let importNameIndexCache = null;
  const importContentSigCache = new WeakMap();
  const importCodeSketchCache = new WeakMap();
  const clampFontSize = v => Math.max(9, Math.min(22, Math.round(Number(v) || 11)));
  let fontSize = clampFontSize(jget(K.font, 11));
  // 历史序号只在启动时扫描一次；后续仅递增，避免每次提交都遍历整个历史对象。
  let seqMax = Object.values(seq).reduce((m, v) => { const n = Number(v); return Number.isFinite(n) && n > m ? n : m; }, 0);
  let scriptCount = 0, folderCount = 0;
  let dupTimer = null, dupToken = 0, dupBusy = false, dupDirty = true, dupPromise = Promise.resolve(), dupSignaturePending = false;
  let ver = 0, timer = null, flushing = false, again = false, pending = false, dragging = false;
  let rangePick = 0, rangeHead = '';
  // 系统文件选择器处于打开状态时，忽略宿主 dialog 可能收到的取消事件。
  let filePickerActive = false, activeFilePickerInput = null, activeFilePickerCleanup = null;
  const el = {};
  const mainRowById = new Map(), quickRowById = new Map();

  // ---------- 工具 ----------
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
  const btn = (t, fn, c = '') => h('button', { class: 'scrmgr-b ' + c, onclick: fn }, t);
  const iconBtn = (t, ic, fn, c = '') => h('button', { class: 'scrmgr-b ' + c, onclick: fn }, [h('i', { class: 'fa-solid ' + ic }), h('span', {}, t)]);
  const lbl = t => h('div', { class: 'scrmgr-lb' }, t);
  const toast = (m, err, ms = 2600, top = false) => { if (!m || !el.root) return; const t = h('div', { class: 'scrmgr-toast' + (err ? ' err' : '') + (top ? ' top' : '') }, m); host().append(t); setTimeout(() => t.remove(), ms); };
  // 浅拷贝：只复制节点外壳，脚本代码字符串共享，几百个大脚本也很快
  const sh = t => t.map(n => n.type === 'folder' ? { ...n, scripts: n.scripts.map(s => ({ ...s })) } : { ...n });
  const flat = t => { const r = []; t.forEach(n => n.type === 'folder' ? n.scripts.forEach(s => r.push({ s, f: n, list: n.scripts })) : r.push({ s: n, f: null, list: t })); return r; };
  const all = () => flat(trees);
  // 名称索引构建器：与树定位表共用同一次遍历，不再为了首次建立索引重复扫描脚本树。
  function createNameIndexBuilder() { return { exactIndex: new Map(), coreIndex: new Map(), byId: new Map() }; }
  function addNameIndexEntry(builder, script, folder, list) {
    const rn = rawName(script); if (!rn) return;
    const ref = { id: script.id, s: script, f: folder, list, rn, nn: normName(script.name) };
    builder.byId.set(script.id, ref);
    let exact = builder.exactIndex.get(rn); if (!exact) builder.exactIndex.set(rn, exact = []); exact.push(ref);
    if (!ref.nn || ref.nn.length < 2) return;
    let meta = builder.coreIndex.get(ref.nn);
    if (!meta) builder.coreIndex.set(ref.nn, meta = { s: ref.nn, g: bigrams(ref.nn), entries: [] });
    meta.entries.push(ref);
  }
  function finishNameIndexBuilder(builder) {
    const gramIndex = new Map();
    for (const meta of builder.coreIndex.values()) for (const gram of meta.g.keys()) {
      let arr = gramIndex.get(gram); if (!arr) gramIndex.set(gram, arr = []);
      arr.push(meta);
    }
    return { epoch: importNameIndexEpoch, exactIndex: builder.exactIndex, coreIndex: builder.coreIndex, gramIndex, byId: builder.byId, fromDisk: false };
  }
  // 共用 FNV-1a 轻量哈希器与 5 点代码采样，避免多处重复闭包。
  const fnvFeed = (h0, value) => {
    const v = String(value ?? '');
    for (let i = 0; i < v.length; i++) { h0 ^= v.charCodeAt(i); h0 = Math.imul(h0, 16777619) >>> 0; }
    return Math.imul(h0 ^ 31, 16777619) >>> 0;
  };
  const feedCodeSample = (feed, code) => {
    feed(code.length);
    if (!code.length) return;
    const len = code.length;
    for (const at of [0, Math.max(0, (len * .25 | 0) - 8), Math.max(0, (len * .5 | 0) - 8), Math.max(0, (len * .75 | 0) - 8), Math.max(0, len - 16)]) feed(code.slice(at, at + 16));
  };
  // 单次遍历同时建立 ID 定位表、名称索引、计数及轻量重复检测签名；内容只取多个短采样点，不扫描整段大代码。
  function rebuildTreeIndex(t, assignSequences = false, buildSignature = true) {
    const next = new Map(); let scripts = 0, folders = 0, seqChanged = false;
    const nameBuilder = createNameIndexBuilder();
    let hash = 2166136261 >>> 0, ihash = 2166136261 >>> 0;
    const ifeed = value => { ihash = fnvFeed(ihash, value); };
    const feed = buildSignature ? (value => { hash = fnvFeed(hash, value); }) : (() => {});
    const addScript = (node, folder, list, idx, rootIndex) => {
      scripts++;
      if (assignSequences && assignSeq(node)) seqChanged = true;
      next.set(node.id, { node, folder, list, idx, rootIndex, isFolder: false });
      addNameIndexEntry(nameBuilder, node, folder, list);
      ifeed('script'); ifeed(node.id); ifeed(rawName(node)); ifeed(folder?.id || ''); ifeed(rootIndex); ifeed(idx);
      feed(node.id); feed(rawName(node));
      if (buildSignature) feedCodeSample(feed, String(node.content || ''));
    };
    for (let i = 0; i < t.length; i++) {
      const n = t[i];
      if (assignSequences && assignSeq(n)) seqChanged = true;
      if (n.type === 'folder') {
        folders++; next.set(n.id, { node: n, folder: null, list: t, idx: i, rootIndex: i, isFolder: true });
        ifeed('folder'); ifeed(n.id); ifeed(rawName(n)); ifeed(i);
        feed('folder'); feed(n.id); feed(rawName(n));
        for (let j = 0; j < n.scripts.length; j++) addScript(n.scripts[j], n, n.scripts, j, i);
      } else addScript(n, null, t, i, i);
    }
    treeIndex = next;
    treeIndexFingerprint = `${S.scope}:${scripts}:${folders}:${ihash.toString(36)}`;
    importNameIndexCache = finishNameIndexBuilder(nameBuilder);
    if (seqChanged) jset(K.seq, seq);
    return { scripts, folders, indexFingerprint: treeIndexFingerprint, signature: buildSignature ? `${S.scope}:${scripts}:${folders}:${hash.toString(36)}` : '' };
  }
  // 首次载入时边复制节点、边建立定位索引/计数/轻量签名，避免 sh() 后再重复遍历。
  function cloneTreeAndIndex(source) {
    const out = [], next = new Map(), nameBuilder = createNameIndexBuilder(); let scripts = 0, folders = 0, seqChanged = false;
    let hash = 2166136261 >>> 0, ihash = 2166136261 >>> 0;
    const ifeed = value => { ihash = fnvFeed(ihash, value); };
    const feed = value => { hash = fnvFeed(hash, value); };
    const addMeta = node => {
      scripts++; if (assignSeq(node)) seqChanged = true;
      feed(node.id); feed(rawName(node)); feedCodeSample(feed, String(node.content || ''));
    };
    for (let i = 0; i < source.length; i++) {
      const n = source[i];
      if (n.type === 'folder') {
        const copy = { ...n, scripts: [] };
        out.push(copy); folders++; if (assignSeq(copy)) seqChanged = true;
        next.set(copy.id, { node: copy, folder: null, list: out, idx: i, rootIndex: i, isFolder: true });
        ifeed('folder'); ifeed(copy.id); ifeed(rawName(copy)); ifeed(i);
        feed('folder'); feed(copy.id); feed(rawName(copy));
        const sourceScripts = Array.isArray(n.scripts) ? n.scripts : [];
        for (let j = 0; j < sourceScripts.length; j++) {
          const script = { ...sourceScripts[j] }; copy.scripts.push(script); addMeta(script);
          addNameIndexEntry(nameBuilder, script, copy, copy.scripts);
          ifeed('script'); ifeed(script.id); ifeed(rawName(script)); ifeed(copy.id); ifeed(i); ifeed(j);
          next.set(script.id, { node: script, folder: copy, list: copy.scripts, idx: j, rootIndex: i, isFolder: false });
        }
      } else {
        const copy = { ...n }; out.push(copy); addMeta(copy);
        addNameIndexEntry(nameBuilder, copy, null, out);
        ifeed('script'); ifeed(copy.id); ifeed(rawName(copy)); ifeed(''); ifeed(i); ifeed(i);
        next.set(copy.id, { node: copy, folder: null, list: out, idx: i, rootIndex: i, isFolder: false });
      }
    }
    treeIndex = next; if (seqChanged) jset(K.seq, seq);
    treeIndexFingerprint = `${S.scope}:${scripts}:${folders}:${ihash.toString(36)}`;
    importNameIndexCache = finishNameIndexBuilder(nameBuilder);
    return { tree: out, scripts, folders, indexFingerprint: treeIndexFingerprint, signature: `${S.scope}:${scripts}:${folders}:${hash.toString(36)}` };
  }
  const locate = (t, id) => {
    if (t === trees) {
      const v = treeIndex.get(id);
      if (v) return { node: v.node, list: v.list, idx: v.idx, parent: v.folder };
    }
    for (let i = 0; i < t.length; i++) {
      if (t[i].id === id) return { node: t[i], list: t, idx: i, parent: null };
      if (t[i].type === 'folder') { const j = t[i].scripts.findIndex(s => s.id === id); if (j >= 0) return { node: t[i].scripts[j], list: t[i].scripts, idx: j, parent: t[i] }; }
    }
    return null;
  };
  const rawName = s => String(s?.name || '').normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase();
  // 空文件夹没有可代为勾选的脚本，直接勾选文件夹自身。
  const isEmptyFolder = id => { const r = treeIndex.get(id); return !!r?.isFolder && !locate(trees, id)?.node.scripts.length; };
  function pruneSelection(t) {
    if (!sel.size) return;
    // 当前树已建立 ID 索引时，只遍历已选集合；不再为少量选择项重建全库有效 ID 集合。
    if (t === trees && treeIndex.size) {
      for (const id of [...sel]) { const ref = treeIndex.get(id); if (!ref || (ref.isFolder && !isEmptyFolder(id))) sel.delete(id); }
      return;
    }
    const valid = new Set();
    t.forEach(n => { if (n.id != null) valid.add(n.id); if (n.type === 'folder') n.scripts.forEach(s => { if (s.id != null) valid.add(s.id); }); });
    sel = new Set([...sel].filter(id => valid.has(id)));
  }
  const selIds = () => {
    const selected = [];
    for (const id of sel) { const ref = treeIndex.get(id); if (ref && !ref.isFolder) selected.push(ref); }
    selected.sort((a, b) => a.rootIndex - b.rootIndex || a.idx - b.idx);
    return selected.map(ref => ref.node.id);
  };
  function selectOpenFolderContents() {
    const qq = q.trim().toLowerCase(), has = s => !qq || (s.name || '').toLowerCase().includes(qq);
    const ids = [];
    trees.forEach(f => {
      if (f.type !== 'folder') return;
      const fm = !qq || (f.name || '').toLowerCase().includes(qq);
      const kids = f.scripts.filter(s => fm || has(s));
      if (qq && !fm && !kids.length) return;
      const open = qq ? true : !!S.open[f.id];
      if (open) kids.forEach(s => ids.push(s.id));
    });
    if (!ids.length) return toast('当前没有展开的文件夹内容可选');
    ids.forEach(id => sel.add(id));
    render();
    toast(`已选中 ${ids.length} 个展开文件夹内的脚本`);
  }
  function toggleRangePick() {
    if (rangePick) {
      rangePick = 0; rangeHead = '';
      if (el.rangeBtn) el.rangeBtn.textContent = '区间全选';
      toast('已取消区间选择');
      return;
    }
    rangePick = 1; rangeHead = '';
    if (el.rangeBtn) el.rangeBtn.textContent = '取消区间选择';
    toast('请勾选区间头部脚本');
  }
  // 只刷新勾选框与底栏，不重建整个列表（250+ 行时每次勾选都重绘会明显卡顿）
  function refreshSel() {
    const sync = (id, on) => { const r = mainRowById.get(id); const ck = r && r.querySelector('.scrmgr-ck'); if (ck && ck.checked !== on) ck.checked = on; };
    for (const n of trees) {
      if (n.type === 'folder') {
        let c = 0; for (const x of n.scripts) { const on = sel.has(x.id); if (on) c++; sync(x.id, on); }
        const r = mainRowById.get(n.id), ck = r && r.querySelector('.scrmgr-ck');
        if (ck) { ck.checked = n.scripts.length ? c === n.scripts.length : sel.has(n.id); ck.indeterminate = c > 0 && c < n.scripts.length; }
      } else sync(n.id, sel.has(n.id));
    }
    updBar();
  }
  function handleScriptCheck(id, checked) {
    if (!rangePick) {
      checked ? sel.add(id) : sel.delete(id);
      refreshSel();
      return;
    }
    if (rangePick === 1) {
      rangeHead = id; rangePick = 2; sel.add(id);
      toast('头部已选，请再勾选区间尾部脚本');
      render();
      return;
    }
    const ids = all().map(x => x.s.id), a = ids.indexOf(rangeHead), b = ids.indexOf(id);
    if (a < 0 || b < 0) {
      rangePick = 0; rangeHead = '';
      if (el.rangeBtn) el.rangeBtn.textContent = '区间全选';
      toast('区间脚本已变化，请重新选择', true);
      render();
      return;
    }
    const from = Math.min(a, b), to = Math.max(a, b);
    ids.slice(from, to + 1).forEach(x => sel.add(x));
    const count = to - from + 1;
    rangePick = 0; rangeHead = '';
    if (el.rangeBtn) el.rangeBtn.textContent = '区间全选';
    render();
    toast(`已选中 ${count} 个连续脚本（包含头部和尾部）`);
  }
  const collator = new Intl.Collator('zh-Hans-CN', { numeric: true, sensitivity: 'base' });
  const okColor = c => !!c && !!P.CSS?.supports?.('color', c);

  // ---------- 载入 / 同步 ----------
  let loadFail = false, baseSig = null, baseScope = '', baseOwner = '', inflight = Promise.resolve();
  const ownerKey = scope => { try { if (scope === 'preset') return String(getLoadedPresetName()); if (scope === 'character') return String(SillyTavern.characterId) + '|' + String(getCurrentCharacterName()); } catch {} return ''; };
  // 指纹忽略 data：脚本运行时会自己改变量，不算冲突
  const treeSig = t => { const one = n => [n.id, n.name, n.enabled, n.content?.length, n.info?.length, n.button]; return JSON.stringify(t.map(n => n.type === 'folder' ? [n.id, n.name, n.enabled, n.icon, n.color, n.scripts.map(one)] : one(n))); };
  function keepData(next, fresh) {
    const m = new Map(); flat(fresh).forEach(x => { const n = x.s || x; m.set(n.id, n.data); });
    const one = n => m.get(n.id) === undefined ? n : { ...n, data: m.get(n.id) };
    return next.map(n => n.type === 'folder' ? { ...n, scripts: n.scripts.map(one) } : one(n));
  }
  function assignSeq(n) { if (!(n.id in seq)) { seq[n.id] = ++seqMax; return true; } return false; }
  function load() {
    const owner = ownerKey(S.scope), same = baseScope === S.scope && baseOwner === owner;
    if (same && (pending || flushing)) return; // 还没写完时保留本地改动
    if (!same) { clearTimeout(timer); pending = false; undo = []; sel.clear(); }
    const loadScope = S.scope, loadGeneration = ++indexLoadGeneration;
    importNameIndexEpoch++; importNameIndexCache = null;
    let meta;
    try { const raw = getScriptTrees({ type: S.scope }); if (baseSig !== null && treeSig(raw) !== baseSig) undo = []; meta = cloneTreeAndIndex(raw); trees = meta.tree; baseSig = treeSig(raw); baseScope = S.scope; baseOwner = owner; loadFail = false; _smMainDomValid = false; _smQuickDomValid = false; }
    catch (e) { loadFail = true; baseSig = null; trees = []; treeIndex = new Map(); treeIndexFingerprint = ''; importNameIndexCache = null; meta = { scripts: 0, folders: 0, signature: '' }; toast('读取失败：' + (e?.message || e), true); }
    scriptCount = meta.scripts; folderCount = meta.folders;
    pruneSelection(trees);
    const loadedEpoch = importNameIndexEpoch;
    // 磁盘读取与首次树扫描并行；若旧索引有效则复用，否则直接持久化本次扫描同时生成的 Map，不再二次遍历脚本树。
    ensureIndexDiskLoaded().then(() => {
      if (loadGeneration !== indexLoadGeneration || loadScope !== S.scope || loadedEpoch !== importNameIndexEpoch) return;
      if (!restorePersistentNameIndex()) {
        if (importNameIndexCache?.epoch === loadedEpoch) persistCurrentNameIndex(importNameIndexCache);
      } else indexDiskStatus = '已复用当前范围的持久化 Map 索引';
    }).catch(e => { if (loadGeneration === indexLoadGeneration && loadScope === S.scope) { indexDiskStatus = '持久化不可用，当前使用内存索引'; console.warn('[脚本管理器] 索引库读取失败', e); } });
    // 相同脚本集合再次打开时复用上次检测结果；有脏标记且没有扫描任务时才重试。
    if (meta.signature !== dupSignature) { dupDirty = true; dupSignaturePending = true; }
    else refreshDupRefs();
  }
  function schedule(ms) { pending = true; clearTimeout(timer); [el.sync, el.qsync].forEach(e => e && (e.textContent = '待同步')); timer = setTimeout(flush, ms); }
  function flush() {
    clearTimeout(timer); if (!pending) return inflight;
    if (flushing) { again = true; return inflight; }
    if (dragging) { schedule(400); return inflight; }
    return inflight = doFlush();
  }
  async function persistScopeAfterWrite(type) {
    try {
      const ctx = window.SillyTavern?.getContext?.() || P?.SillyTavern?.getContext?.();
      if (!ctx) return;
      if (type === 'character') {
        if (typeof ctx.saveCharacterDebounced?.flush === 'function') {
          try { ctx.saveCharacterDebounced.flush(); } catch {}
        }
        const cid = ctx.characterId;
        const ch = cid !== undefined && cid !== null ? ctx.characters?.[Number(cid)] : null;
        const ext = ch?.data?.extensions;
        if (ext && typeof ext === 'object' && typeof ctx.writeExtensionField === 'function') {
          const thKey = Object.keys(ext).find(k => /^tavern[_-]?helper$/i.test(k));
          if (thKey) await ctx.writeExtensionField(Number(cid), thKey, ext[thKey]);
        }
      } else if (type === 'preset' || type === 'global') {
        if (typeof ctx.saveSettingsDebounced?.flush === 'function') {
          try { ctx.saveSettingsDebounced(); ctx.saveSettingsDebounced.flush(); } catch {}
        }
      }
    } catch (e) {
      console.warn('[脚本管理器] 作用域落盘校验失败：', type, e);
    }
  }
  async function doFlush() {
    const type = baseScope, v = ver;
    const stop = msg => { flushing = false; pending = false; jdel(K.re); undo = []; baseSig = null; toast(msg, true, 5000); load(); render(); [el.sync, el.qsync].forEach(e => e && (e.textContent = '未同步')); };
    if (loadFail || baseSig === null) return stop('读取未成功，已阻止写入');
    flushing = true; pending = false;
    try {
      const fresh = getScriptTrees({ type });
      if (ownerKey(type) !== baseOwner || treeSig(fresh) !== baseSig) return stop('酒馆里的脚本库刚变过，已重新读取，请再操作一次');
      jset(K.re, Date.now()); jset(K.rv, quickOn() ? 'quick' : el.root.classList.contains('on') ? 'main' : '');
      await replaceScriptTrees(keepData(sh(trees), fresh), { type });
      await persistScopeAfterWrite(type);
      if (baseScope === type) baseSig = treeSig(getScriptTrees({ type }));
    } catch (e) { return stop('同步失败：' + (e?.message || e)); }
    finally { flushing = false; }
    jdel(K.re);
    if (again || v !== ver) { again = false; schedule(200); return; }
    [el.sync, el.qsync].forEach(e => e && (e.textContent = '✓ 已同步'));
  }
  function rememberUndo(previous, meta = {}) {
    undo.push({ tree: previous, dup: meta.dup !== false, count: meta.count !== false, prune: meta.prune !== false, index: !!meta.index, ids: meta.ids || null });
    if (undo.length > 12) undo.shift();
  }
  // 乐观更新：结构性操作沿用原子提交；提交后只建立一次定位索引，避免多个独立全树遍历。
  function commit(fn, okMsg = '已完成', now = false, dupDirtyOnChange = true, maintenance = {}) {
    if (loadFail) { toast('读取失败中，先重试读取', true); return false; }
    const next = sh(trees); const r = fn(next); if (r === false) return false;
    rememberUndo(trees, { dup: dupDirtyOnChange, count: maintenance.count !== false, prune: maintenance.prune !== false, index: true });
    trees = next; ver++; importNameIndexEpoch++; importNameIndexCache = null;
    const meta = rebuildTreeIndex(trees, maintenance.seq !== false);
    if (maintenance.count !== false) { scriptCount = meta.scripts; folderCount = meta.folders; }
    if (maintenance.prune !== false) pruneSelection(trees);
    schedulePersistentIndexRefresh(1200);
    if (dupDirtyOnChange) { dupDirty = true; dupSignaturePending = true; } else refreshDupRefs();
    if (maintenance.render !== false) render();
    if (maintenance.live !== false) refreshLive();
    toast(typeof r === 'string' ? r : okMsg); schedule(now ? 0 : 700); return true;
  }
  function refreshImportNameRef(id) {
    const cache = importNameIndexCache; if (!cache || cache.epoch !== importNameIndexEpoch || !cache.byId) return;
    const ref = cache.byId.get(id), live = treeIndex.get(id);
    if (ref && live && !live.isFolder) { ref.s = live.node; ref.f = live.folder; ref.list = live.list; }
  }
  function refreshDupRefsForIds(ids) {
    if (!groups.length || !dups.size) return;
    for (const id of ids) {
      const mark = dups.get(id); if (!mark) continue;
      const item = groups[mark.gi]?.items?.[mark.ii];
      const live = treeIndex.get(id);
      if (item && live && !live.isFolder) { item.s = live.node; item.f = live.folder; item.list = live.list; }
    }
  }
  // 删除后先从已显示的重复组缓存里摘除，避免等待后台检测结束才消失。
  function pruneDeletedDupCache(ids) {
    if (!groups.length || !ids.length) return;
    const gone = new Set(ids), affected = new Set();
    for (const id of ids) { const mark = dups.get(id); if (mark) affected.add(mark.gi); }
    if (!affected.size) return;
    for (const gi of affected) {
      const g = groups[gi]; if (!g) continue;
      const items = g.items.filter(x => !gone.has(x.s.id));
      if (items.length > 1) {
        const raw = new Set(items.map(x => rawName(x.s)));
        g.items = items;
        g.kind = raw.size === 1 ? (items.every(x => x.sameC) ? '同名 · 内容完全相同' : '同名') : (items.some(x => x.sameC) && !items.some(x => x.sim) ? '内容相同' : '名称相似');
      } else g.items = items;
    }
    groups = groups.filter(g => g.items.length > 1);
    dups = new Map();
    groups.forEach((g, gi) => g.items.forEach((x, ii) => dups.set(x.s.id, { gi, ii, kind: g.kind, rank: ii === 0 ? '同组最早导入' : ii === g.items.length - 1 ? '同组最新导入' : '同组中间' })));
  }
  // 高频状态/单项编辑：原地替换一个脚本节点，或仅更新文件夹自身字段；列表数组与其他脚本对象保持不变。
  // 撤销记录只保存受影响的旧节点与字段，不再为开关操作保存整棵脚本树快照。
  function commitLocalPatch(ids0, patch, okMsg = '已更新', options = {}) {
    const ids = [...new Set(ids0)].filter(id => id != null && !(id === SELF && patch.enabled === false));
    if (!ids.length) return false;
    const changes = [], changedIds = [];
    for (const id of ids) {
      const loc = treeIndex.get(id); if (!loc) continue;
      if (loc.isFolder) {
        const before = {};
        for (const key of Object.keys(patch)) before[key] = { exists: Object.prototype.hasOwnProperty.call(loc.node, key), value: loc.node[key] };
        Object.assign(loc.node, patch);
        changes.push({ kind: 'mutate', id, node: loc.node, before });
      } else {
        const oldNode = loc.node, nextNode = { ...oldNode, ...patch };
        loc.list[loc.idx] = nextNode;
        const nextRef = { ...loc, node: nextNode };
        treeIndex.set(id, nextRef);
        changes.push({ kind: 'replace', id, list: loc.list, idx: loc.idx, oldNode, nextNode, oldRef: loc });
      }
      changedIds.push(id);
    }
    if (!changes.length) return false;
    undo.push({ type: 'patch', changes, dup: options.dup === true, count: false, prune: false, index: !!options.index });
    if (undo.length > 20) undo.shift();
    ver++;
    if (options.index || Object.prototype.hasOwnProperty.call(patch, 'name') || Object.prototype.hasOwnProperty.call(patch, 'content')) {
      for (const id of changedIds) { refreshImportNameRef(id); }
    }
    refreshDupRefsForIds(changedIds);
    if (options.index) { importNameIndexEpoch++; importNameIndexCache = null; rebuildTreeIndex(trees, false, false); schedulePersistentIndexRefresh(350); }
    if (options.dup) scheduleDupScan(90, null);
    // 只修补可见行的开关和禁用外观，不重建列表 DOM。
    for (const id of changedIds) {
      const ref = treeIndex.get(id); if (!ref) continue;
      for (const rowEl of [mainRowById.get(id), quickRowById.get(id)]) {
        if (rowEl) { rowEl.classList.toggle('off', ref.node.enabled === false); const sw = rowEl.querySelector('.scrmgr-sw'); if (sw) sw.checked = !!ref.node.enabled; }
      }
    }
    if (options.render) render();
    if (options.live) refreshLive();
    if (options.toast !== false) toast(okMsg);
    schedule(options.now ? 0 : 700); return true;
  }
  function doUndo() {
    const entry = undo.pop(); if (!entry) return toast('没有可撤销的操作');
    if (entry.type === 'delete') {
      const byList = new Map();
      for (const item of entry.changes) { let a = byList.get(item.list); if (!a) byList.set(item.list, a = []); a.push(item); }
      for (const [list, items] of byList) {
        items.sort((a, b) => a.idx - b.idx);
        for (const item of items) list.splice(Math.min(item.idx, list.length), 0, item.node);
      }
      scriptCount += entry.changes.length;
      // 撤销相对少见；定位表、名称 Map 与新指纹在同一次遍历中恢复。
      importNameIndexEpoch++; importNameIndexCache = null;
      rebuildTreeIndex(trees, false, false); schedulePersistentIndexRefresh(350);
      scheduleDupScan(30, null, true);
      ver++; render(); refreshLive(); toast('已撤销上一步'); schedule(300); return;
    }
    if (entry.type === 'patch') {
      for (const change of entry.changes) {
        if (change.kind === 'replace') {
          if (change.list[change.idx] === change.nextNode) change.list[change.idx] = change.oldNode;
          treeIndex.set(change.id, change.oldRef);
        } else if (change.kind === 'mutate') {
          for (const [key, old] of Object.entries(change.before)) {
            if (old.exists) change.node[key] = old.value; else delete change.node[key];
          }
          const ref = treeIndex.get(change.id); if (ref) ref.node = change.node;
        }
      }
      ver++;
      const ids = entry.changes.map(c => c.id);
      if (entry.index) { importNameIndexEpoch++; importNameIndexCache = null; rebuildTreeIndex(trees, false, false); schedulePersistentIndexRefresh(350); }
      else { ids.forEach(refreshImportNameRef); refreshDupRefsForIds(ids); }
      if (entry.dup) scheduleDupScan(30, null);
      render(); refreshLive(); toast('已撤销上一步'); schedule(300); return;
    }
    const previous = Array.isArray(entry) ? entry : entry.tree;
    trees = previous; ver++;
    const refreshIndex = Array.isArray(entry) || entry.index;
    if (refreshIndex) { importNameIndexEpoch++; importNameIndexCache = null; }
    const meta = rebuildTreeIndex(trees, false);
    if (refreshIndex) schedulePersistentIndexRefresh(350);
    if (Array.isArray(entry) || entry.count) { scriptCount = meta.scripts; folderCount = meta.folders; }
    if (Array.isArray(entry) || entry.prune) pruneSelection(trees);
    if (Array.isArray(entry) || entry.dup) scheduleDupScan(30, meta.signature); else refreshDupRefs();
    render(); refreshLive(); toast('已撤销上一步'); schedule(300);
  }

  // ---------- 同名 / 相似检测 ----------
  // 名称核心归一化：兼容前缀/后缀、常见括号、版本号和装饰分隔符。
  // 只把归一化结果作为候选分组依据，不单凭它自动删除普通相似项。
  function normName(n) {
    const original = String(n || '').normalize('NFKC').toLowerCase().trim();
    if (!original) return '';
    let s = original;
    // [作者] 名称、名称 [版本]、【标签】名称、名称（新版）等边界标记。
    s = s.replace(/\[[^\]]{1,80}\]|【[^】]{1,80}】|\([^)]{1,80}\)|\{[^}]{1,80}\}/g, ' ');
    // 版本号可出现在开头、中间、粘连前后缀或结尾；同时支持 v5.5 / ver5.5 / 5.5 / 5_5。
    s = s.replace(/(?:^|[\s._\-—–:：|｜])(?:v|ver(?:sion)?|版本)?\s*\d{1,4}(?:[._-]\d{1,4}){1,3}(?=$|[\s._\-—–:：|｜])/gi, ' ');
    // 也兼容直接粘连的尾缀 / 前缀，例如 ToolName5.5、v5.5ToolName。
    s = s.replace(/^(?:v|ver(?:sion)?|版本)\s*\d{1,4}(?:[._-]\d{1,4}){0,3}/i, ' ')
      .replace(/^\d{1,4}(?:[._-]\d{1,4}){1,3}/, ' ')
      .replace(/(?:v|ver(?:sion)?|版本)\s*\d{1,4}(?:[._-]\d{1,4}){0,3}$/i, ' ')
      .replace(/\d{1,4}(?:[._-]\d{1,4}){1,3}$/i, ' ')
      .replace(/^(?:v|ver(?:sion)?|版本)?\s*\d{1,4}(?=$|[\s._\-—–:：|｜])/i, ' ')
      .replace(/(?:^|[\s._\-—–:：|｜])(?:v|ver(?:sion)?|版本)?\s*\d{1,4}$/i, ' ');
    // 常见版本/状态说明只在独立词位上剔除，保留 Pro、Plus 等可能有实际含义的名称部分。
    s = s.replace(/(?:^|[\s._\-—–])(?:latest|new|copy|final|beta|alpha|release|stable|ver|version)(?=$|[\s._\-—–])/gi, ' ')
      .replace(/(?:^|[\s._\-—–])(?:副本|最新版|新版本|新版|修复版|修改版|增强版|测试版|正式版|汉化版|中文版|英文版)(?=$|[\s._\-—–])/g, ' ');
    let core = s.replace(/[^\p{L}\p{N}]+/gu, '');
    // 名称整体被 [] / 【】 / () 包住时，前面的括号剥离会清空内容；此时只去外壳。
    if (!core) {
      const wrapped = original.match(/^\s*[\[【({（](.*)[\]】)}）]\s*$/);
      const fallback = (wrapped ? wrapped[1] : original).replace(/[^\p{L}\p{N}]+/gu, '');
      core = fallback;
    }
    return core;
  }
  // 明确的版本/状态装饰可以安全自动匹配；未知括号内容（如作者名、用途标签）只列候选并要求用户确认。
  function safeFormatName(name) {
    const src = String(name || '').normalize('NFKC').trim();
    if (!src) return false;
    const wrapped = src.match(/^\s*[\[【({（]([\s\S]*)[\]】)}）]\s*$/);
    if (wrapped) return true; // 整个名称只是被括号包裹。
    const groups = [...src.matchAll(/\[([^\]]{1,80})\]|【([^】]{1,80})】|\(([^)]{1,80})\)|\{([^}]{1,80})\}/g)];
    if (!groups.length) return true;
    const known = /^(?:(?:v|ver(?:sion)?|版本)?\s*\d+(?:[._-]\d+){0,3}|latest|new|copy|final|beta|alpha|release|stable|最新版|新版本|新版|修复版|修改版|增强版|测试版|正式版|汉化版|中文版|英文版|副本|更新|更新版)$/i;
    return groups.every(m => known.test(String(m[1] ?? m[2] ?? m[3] ?? m[4] ?? '').trim()));
  }
  const bigrams = s => { const m = new Map(); for (let i = 0; i < s.length - 1; i++) { const k = s.slice(i, i + 2); m.set(k, (m.get(k) || 0) + 1); } return m; };
  // 仅对名称已命中的少量候选计算内容指纹；哈希命中后仍做原文比较，避免碰撞误判。
  function importContentFingerprint(script) {
    if (!script || typeof script !== 'object') return '';
    const cached = importContentSigCache.get(script); if (cached) return cached;
    const content = String(script.content ?? ''); if (content.length <= 30) return '';
    let hash = 2166136261;
    for (let i = 0; i < content.length; i++) hash = Math.imul(hash ^ content.charCodeAt(i), 16777619);
    const sig = content.length + ':' + (hash >>> 0).toString(36);
    importContentSigCache.set(script, sig); return sig;
  }
  function importContentSame(a, b) {
    const ac = String(a?.content ?? ''), bc = String(b?.content ?? '');
    if (ac.length <= 30 || ac.length !== bc.length || ac.length > 1024 * 1024) return false;
    return ac === bc;
  }
  // 代码相似度只对名称命中的小候选集按需计算；每份代码限长并缓存 token 三元组指纹。
  // 它只用于候选排序/提示，不触发自动覆盖或批量合并。
  function importCodeSketch(script) {
    if (!script || typeof script !== 'object') return null;
    const cached = importCodeSketchCache.get(script); if (cached !== undefined) return cached || null;
    const content = String(script.content ?? '');
    if (content.length < 80 || content.length > 64 * 1024) { importCodeSketchCache.set(script, false); return null; }
    let tokens = content.match(/[\p{L}_$][\p{L}\p{N}_$]*|\d+(?:\.\d+)?|===|!==|=>|==|!=|<=|>=|&&|\|\||\?\?|[^\s]/gu) || [];
    if (tokens.length < 9) { importCodeSketchCache.set(script, false); return null; }
    if (tokens.length > 6000) tokens = tokens.slice(0, 3000).concat(tokens.slice(-3000));
    const set = new Set();
    for (let i = 0; i < tokens.length - 2; i++) set.add(tokens[i] + '\u001f' + tokens[i + 1] + '\u001f' + tokens[i + 2]);
    importCodeSketchCache.set(script, set); return set;
  }
  function importCodeSimilarity(a, b) {
    const A = importCodeSketch(a), B = importCodeSketch(b);
    if (!A || !B) return null;
    const small = A.size <= B.size ? A : B, large = small === A ? B : A;
    let shared = 0; for (const token of small) if (large.has(token)) shared++;
    const union = A.size + B.size - shared;
    return union ? shared / union : null;
  }
  const dice = (a, b) => { if (a.s === b.s) return 1; if (a.s.length < 2 || b.s.length < 2) return 0; let it = 0; const [small, large] = a.g.size <= b.g.size ? [a.g, b.g] : [b.g, a.g]; small.forEach((v, k) => { const w = large.get(k); if (w) it += Math.min(v, w); }); return 2 * it / (a.s.length + b.s.length - 2); };
  const dupYield = () => new Promise(resolve => P.setTimeout(resolve, 0));
  // 轻量签名用于判断重新打开面板时脚本集合是否真的变化；名称和代码采样变化才会触发昂贵的重复扫描。
  function duplicateTreeSignature(t) {
    let hash = 2166136261 >>> 0, scripts = 0, folders = 0;
    const feed = value => { hash = fnvFeed(hash, value); };
    const add = n => { scripts++; feed(n.id); feed(rawName(n)); feedCodeSample(feed, String(n.content || '')); };
    for (const n of t) {
      if (n.type === 'folder') { folders++; feed('folder'); feed(n.id); feed(rawName(n)); n.scripts.forEach(add); }
      else add(n);
    }
    return `${S.scope}:${scripts}:${folders}:${hash.toString(36)}`;
  }
  function scheduleDupScan(delay = 80, signature = null, skipSignature = false) {
    dupDirty = true; const token = ++dupToken;
    if (dupTimer) P.clearTimeout(dupTimer);
    if (skipSignature) dupSignaturePending = true;
    else { dupSignature = signature || duplicateTreeSignature(trees); dupSignaturePending = false; }
    // 不再同步遍历全库生成精确分组；窗口先用上次缓存展示，完整扫描在后台分批更新。
    dupTimer = P.setTimeout(() => { dupTimer = null; if (token === dupToken) runDupScan(token); }, delay);
  }
  function refreshDupRefs() {
    if (!groups.length || !treeIndex.size) return;
    for (const g of groups) for (const x of g.items) {
      const live = treeIndex.get(x.s.id);
      if (live && !live.isFolder) { x.s = live.node; x.f = live.folder; x.list = live.list; }
    }
  }
  async function computeDupsAsync(token) {
    const L = []; let buildWork = 0;
    for (const n of trees) {
      if (n.type === 'folder') {
        for (const script of n.scripts) {
          L.push({ s: script, f: n, list: n.scripts });
          if (++buildWork >= 1800) { buildWork = 0; await dupYield(); if (token !== dupToken) return false; }
        }
      } else {
        L.push({ s: n, f: null, list: trees });
        if (++buildWork >= 1800) { buildWork = 0; await dupYield(); if (token !== dupToken) return false; }
      }
    }
    const N = L.length;
    if (token !== dupToken) return false;
    if (N < 2) { if (token === dupToken) { dups = new Map(); groups = []; } return true; }

    const parent = new Int32Array(N), same = new Uint8Array(N), sim = new Uint8Array(N), sameC = new Uint8Array(N);
    for (let i = 0; i < N; i++) parent[i] = i;
    const find = x => { while (parent[x] !== x) { parent[x] = parent[parent[x]]; x = parent[x]; } return x; };
    const unite = (a, b) => { const ra = find(a), rb = find(b); if (ra !== rb) parent[ra] = rb; };
    const yieldEvery = 1800; let work = 0;
    const step = () => ++work >= yieldEvery;
    const checkpoint = async () => { work = 0; await dupYield(); return token === dupToken; };

    // 1) 内容完全相同：Map 按字符串键匹配，不再参与名称两两比较。
    const contentFirst = new Map();
    for (let i = 0; i < N; i++) {
      const content = L[i].s.content || '';
      if (content.length > 30) {
        const first = contentFirst.get(content);
        if (first !== undefined) { unite(i, first); sameC[i] = 1; sameC[first] = 1; }
        else contentFirst.set(content, i);
      }
      if (step() && !(await checkpoint())) return false;
    }

    // 2) 按原始名称、规范化名称分组。大量同名项只处理一次代表项。
    const rawFirst = new Map(), normGroups = new Map();
    for (let i = 0; i < N; i++) {
      const rn = rawName(L[i].s), nn = normName(L[i].s.name);
      L[i].rn = rn; L[i].nn = nn;
      if (rn) {
        const first = rawFirst.get(rn);
        if (first !== undefined) { unite(i, first); same[i] = 1; same[first] = 1; }
        else rawFirst.set(rn, i);
      }
      let group = normGroups.get(nn);
      if (!group) { group = { s: nn, g: bigrams(nn), indices: [], rawNames: new Set() }; normGroups.set(nn, group); }
      group.indices.push(i); group.rawNames.add(rn);
      if (step() && !(await checkpoint())) return false;
    }
    const uniqueNames = [...normGroups.values()].filter(g => g.s.length >= 2);
    for (const g of uniqueNames) {
      const first = g.indices[0];
      for (let k = 1; k < g.indices.length; k++) { unite(first, g.indices[k]); if (step() && !(await checkpoint())) return false; }
      if (g.rawNames.size > 1) for (const i of g.indices) { sim[i] = 1; if (step() && !(await checkpoint())) return false; }
    }

    // 3) 倒排 bigram 索引，只比较至少共享一个二元片段的不同名称。
    //    Dice >= 0.72 或包含关系都必然共享二元片段，因此不会漏掉原算法可命中的名称对。
    const postings = new Map();
    for (let i = 0; i < uniqueNames.length; i++) {
      const a = uniqueNames[i];
      if (a.s.length >= 2) {
        const candidates = new Set();
        for (const gram of a.g.keys()) {
          const prior = postings.get(gram);
          if (prior) for (const j of prior) { candidates.add(j); if (step() && !(await checkpoint())) return false; }
        }
        for (const j of candidates) {
          const b = uniqueNames[j];
          if (dice(a, b) >= 0.72 || (Math.min(a.s.length, b.s.length) >= 4 && (a.s.includes(b.s) || b.s.includes(a.s)))) {
            const ai = a.indices[0], bi = b.indices[0]; unite(ai, bi);
            for (const x of a.indices) { sim[x] = 1; if (step() && !(await checkpoint())) return false; }
            for (const x of b.indices) { sim[x] = 1; if (step() && !(await checkpoint())) return false; }
          }
          if (step() && !(await checkpoint())) return false;
        }
        for (const gram of a.g.keys()) {
          let arr = postings.get(gram); if (!arr) postings.set(gram, arr = []); arr.push(i);
          if (step() && !(await checkpoint())) return false;
        }
      }
      if (step() && !(await checkpoint())) return false;
    }

    // 4) 还原并集组，保留 v2.8.1 的分类与导入先后规则。
    const byRoot = new Map();
    for (let i = 0; i < N; i++) {
      const root = find(i); let g = byRoot.get(root);
      if (!g) byRoot.set(root, g = []);
      g.push({ ...L[i], same: !!same[i], sim: !!sim[i], sameC: !!sameC[i] });
      if (step() && !(await checkpoint())) return false;
    }
    const nextGroups = [...byRoot.values()].filter(g => g.length > 1).map(g => {
      g.sort((a, b) => (seq[a.s.id] || 0) - (seq[b.s.id] || 0));
      const isSame = new Set(g.map(x => x.rn)).size === 1, sc = g.every(x => x.sameC);
      return { kind: isSame ? (sc ? '同名 · 内容完全相同' : '同名') : (g.some(x => x.sameC) && !g.some(x => x.sim) ? '内容相同' : '名称相似'), items: g };
    });
    if (token !== dupToken) return false;
    const nextDups = new Map();
    nextGroups.forEach((g, gi) => g.items.forEach((x, ii) => nextDups.set(x.s.id, { gi, ii, kind: g.kind, rank: ii === 0 ? '同组最早导入' : ii === g.items.length - 1 ? '同组最新导入' : '同组中间' })));
    dups = nextDups; groups = nextGroups;
    return true;
  }
  function runDupScan(token) {
    dupBusy = true;
    const task = computeDupsAsync(token).then(ok => {
      if (ok && token === dupToken) {
        dupDirty = false; dupBusy = false;
        if (dupSignaturePending) { dupSignature = duplicateTreeSignature(trees); dupSignaturePending = false; }
        refreshDupRefs(); refreshLive();
        // 有模态窗口覆盖时不重建背后的主列表；重复窗口关闭时会自行刷新主列表。
        if (el.root?.classList.contains('on') && !quickOn() && !el.root.querySelector('.scrmgr-mask')) render();
      }
      return ok;
    }).catch(err => {
      if (token === dupToken) { dupBusy = false; console.warn('[脚本管理器] 重复检测失败：', err); }
      return false;
    });
    dupPromise = task;
    return task;
  }
  function ensureDups() {
    if (!dupDirty && !dupTimer && !dupBusy) return Promise.resolve(true);
    if (dupTimer) { P.clearTimeout(dupTimer); dupTimer = null; return runDupScan(dupToken); }
    return dupPromise;
  }
  function lineDiff(a, b) {
    const A = a.split('\n'), B = b.split('\n'); let s = 0;
    while (s < A.length && s < B.length && A[s] === B[s]) s++;
    let ea = A.length, eb = B.length;
    while (ea > s && eb > s && A[ea - 1] === B[eb - 1]) { ea--; eb--; }
    const a2 = A.slice(s, ea), b2 = B.slice(s, eb), n = a2.length, m = b2.length;
    if (n * m > 6e6) return { tooBig: true };
    const w = m + 1, L = new Uint32Array((n + 1) * w);
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i * w + j] = a2[i] === b2[j] ? L[(i + 1) * w + j + 1] + 1 : Math.max(L[(i + 1) * w + j], L[i * w + j + 1]);
    const ops = []; for (let k = 0; k < s; k++) ops.push([' ', A[k]]);
    let i = 0, j = 0;
    while (i < n && j < m) { if (a2[i] === b2[j]) { ops.push([' ', a2[i]]); i++; j++; } else if (L[(i + 1) * w + j] >= L[i * w + j + 1]) ops.push(['-', a2[i++]]); else ops.push(['+', b2[j++]]); }
    while (i < n) ops.push(['-', a2[i++]]); while (j < m) ops.push(['+', b2[j++]]);
    for (let k = ea; k < A.length; k++) ops.push([' ', A[k]]);
    return { ops };
  }

  // ---------- 弹窗 ----------
  const liveViews = new Set();
  const refreshLive = () => liveViews.forEach(f => { try { f(); } catch {} });
  const trashI = () => h('i', { class: 'fa-solid fa-trash' }), penI = () => h('i', { class: 'fa-solid fa-pen' });
  function modal(title, body, actions = [], opt = {}) {
    const mask = h('div', { class: 'scrmgr-mask' });
    const close = () => { mask.remove(); if (opt.live) liveViews.delete(opt.live); if (opt.onClose) opt.onClose(); };
    const closeButton = h('button', { class: 'scrmgr-i', onclick: close }, '✕');
    const headActions = h('div', { style: 'display:flex;align-items:center;gap:6px;flex:none' }, [opt.headerAction, closeButton]);
    const box = h('div', { class: 'scrmgr-box' + (opt.wide ? ' wide' : '') + (opt.tall ? ' tall' : '') }, [
      h('div', { class: 'scrmgr-mh' }, [h('b', {}, title), headActions]),
      h('div', { class: 'scrmgr-mb' + (opt.bodyClass ? ' ' + opt.bodyClass : '') }, body),
      h('div', { class: 'scrmgr-mf' }, actions.map(a => h('button', { class: 'scrmgr-b ' + (a.cls || ''), onclick: async ev => {
          const bt = ev?.currentTarget; if (bt?.dataset.busy) return; if (bt) bt.dataset.busy = '1';
          try {
            if (a.closeFirst) { close(); await new Promise(r => P.requestAnimationFrame(() => setTimeout(r, 0))); if (a.fn) await a.fn(); return; }
            if (a.fn && (await a.fn()) === false) return;
          } catch (e) { console.error('[scrmgr] 弹窗按钮执行出错：', e); try { toast('操作出错：' + (e?.message || e), true, 4200); } catch {} }
          finally { if (bt) delete bt.dataset.busy; }
          close();
        } }, a.text))),
    ]);
    mask.append(box); host().append(mask); if (opt.live) liveViews.add(opt.live); return { close, box };
  }
  // 带居中清除按钮的搜索框
  function searchBox(ph, onChange, style = '') {
    const xIcon = () => {
      const NS = 'http://www.w3.org/2000/svg', s = D.createElementNS(NS, 'svg'), p = D.createElementNS(NS, 'path');
      s.setAttribute('viewBox', '0 0 12 12'); s.setAttribute('width', '10'); s.setAttribute('height', '10');
      s.setAttribute('fill', 'none'); s.setAttribute('stroke', 'currentColor'); s.setAttribute('stroke-width', '2'); s.setAttribute('stroke-linecap', 'round');
      p.setAttribute('d', 'M2.5 2.5l7 7M9.5 2.5l-7 7'); s.append(p); return s;
    };
    const clear = (emit = true) => { inp.value = ''; x.style.display = 'none'; if (emit) onChange(''); };
    const x = h('button', { type: 'button', class: 'scrmgr-x', title: '清空搜索', 'aria-label': '清空搜索', style: 'display:none', onclick: e => { e.preventDefault(); e.stopPropagation(); clear(true); inp.focus?.(); } }, xIcon());
    const inp = h('input', { class: 'scrmgr-in', placeholder: ph, oninput: () => { x.style.display = inp.value ? 'inline-flex' : 'none'; onChange(inp.value); } });
    return { box: h('div', { class: 'scrmgr-sbox', style }, [inp, x]), inp, x, clear };
  }
  const confirmBox = (body, ok = '确定', danger = false, title = '请确认') => new Promise(res => modal(title, [].concat(body), [{ text: '取消', fn: () => { res(false); } }, { text: ok, cls: danger ? 'dng' : 'pri', fn: () => { res(true); } }], { wide: true }));
  const radio = (name, checked, onchange) => h('input', { type: 'radio', class: 'scrmgr-rd', name, checked, onchange });

  // ---------- 文件夹图标 / 颜色 ----------
  const COLORS = ['#e74c3c', '#e67e22', '#f1c40f', '#2ecc71', '#1abc9c', '#3498db', '#9b59b6', '#e84393', '#95a5a6', '#ffffff'];
  // 沿用你现有文件夹的图标写法（fa-solid fa-xx 或 fa-xx），保证和原生一致
  const iconPrefix = () => { const s = trees.find(t => t.type === 'folder' && /fa-/.test(t.icon || ''))?.icon || ''; const m = s.match(/^(fa-(?:solid|regular|brands))\s/); return m ? m[1] + ' ' : ''; };
  const fmtIcon = n => iconPrefix() + 'fa-' + n;
  function fIcon(f) {
    const ic = f.icon || '', st = okColor(f.color) ? `color:${f.color}` : '';
    if (/fa-/.test(ic)) return h('i', { class: (/fa-(solid|regular|brands)/.test(ic) ? '' : 'fa-solid ') + ic, style: st + ';width:1.3em;text-align:center' });
    if (ic) return h('span', { style: st + ';display:inline-block;width:1.3em;text-align:center;font-style:normal;line-height:1' }, ic);
    return h('i', { class: 'fa-solid fa-folder', style: st + ';width:1.3em;text-align:center' });
  }
  const FALLBACK = ['folder','folder-open','star','heart','bolt','music','book','gamepad','paintbrush','wrench','code','ghost','moon','sun','cat','dog','pizza-slice','at','gem','fire','leaf','comments','user','cube','palette','skull','crown','flask','rocket','wand-magic-sparkles','camera','bell','cloud','cloud-rain','umbrella','gift','key','lock','map','mask','robot','shield','snowflake','house','tree','paw','dragon','hat-wizard','feather','pen','image','film','video','headphones','microphone','guitar','drum','trophy','flag','bookmark','tag','bug','terminal','database','server','gear','sliders','toolbox','hammer','magnet','plug','wifi','globe','compass','car','plane','ship','bicycle','utensils','mug-hot','burger','ice-cream','cake-candles','fish','bone','spider','frog','horse','crow','dove','seedling','mountain','water','wind','droplet','atom','dna','microscope','pills','book-open','graduation-cap','chess','dice','puzzle-piece','face-smile','face-laugh','thumbs-up','eye','brain','shirt','glasses','ring','cart-shopping','coins','scale-balanced','handshake','user-secret','user-ninja','user-astronaut','skull-crossbones','radiation','lightbulb','clock','hourglass','calendar','envelope','phone','message','paper-plane','link','list','layer-group','sitemap','chart-line','chart-pie','table','clipboard','file','box-archive','trash','recycle','broom','eraser','scissors','spray-can','fill-drip','swatchbook'];
  const UTIL = /^(solid|regular|brands|light|thin|duotone|sharp|xs|sm|lg|xl|2xs|\d+x|fw|ul|li|border|pull-left|pull-right|beat.*|bounce|fade|flip.*|shake|spin.*|pulse|rotate.*|stack.*|inverse|sr-only.*|layers.*|swap-opacity|width-auto|width-fixed)$/;
  let ICON_CACHE = null;
  // 直接读取酒馆页面里已加载的 FontAwesome 样式，得到完整图标表，并用画布剔除当前字体里没有的图标
  async function getIcons() {
    if (ICON_CACHE) return ICON_CACHE;
    const found = new Map();
    try {
      for (const sheet of D.styleSheets) {
        let rules; try { rules = sheet.cssRules; } catch { continue; }
        for (const r of rules) {
          if (!r.selectorText || !r.style) continue;
          const c = r.style.getPropertyValue('content') || r.style.getPropertyValue('--fa'); if (!c) continue;
          for (const m of r.selectorText.matchAll(/\.fa-([a-z0-9-]+)(?=[:,\s]|$)/g)) if (!UTIL.test(m[1])) found.set(m[1], c);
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
    const hint = h('div', { class: 'scrmgr-meta', style: 'margin:4px 0' }, '正在加载图标…'), grid = h('div', { class: 'scrmgr-grid' });
    let list = [], filtered = [], shown = 0, kw = '';
    const subseq = (k, n) => { let i = 0; for (const c of n) if (c === k[i]) i++; return i === k.length; };
    const more = () => {
      const end = Math.min(shown + 120, filtered.length);
      for (; shown < end; shown++) { const n = filtered[shown]; grid.append(h('button', { class: 'scrmgr-ib' + (fmtIcon(n) === getIcon() ? ' on' : ''), title: n, onclick: () => setIcon(n) }, h('i', { class: 'fa-solid fa-' + n }))); }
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
    return { nodes: [sb.box, hint, grid], mark: () => grid.querySelectorAll('.scrmgr-ib').forEach(b => b.classList.toggle('on', fmtIcon(b.title) === getIcon())) };
  }
  function dlgFolder(fid) {
    const f = fid ? locate(trees, fid).node : null; let icon = f?.icon ?? null, color = f?.color ?? null, pk;
    const nm = h('input', { class: 'scrmgr-in', value: f?.name || '', placeholder: '文件夹名称' });
    const prev = h('div', { class: 'scrmgr-fprev' });
    const upd = () => { prev.textContent = ''; prev.append(fIcon({ icon, color }), ' ' + (nm.value || '预览')); pk && pk.mark(); };
    const custom = h('input', { class: 'scrmgr-in', value: icon || '', placeholder: '也可手动输入：fa-xxx 或文字标记', oninput: e => { icon = e.target.value.trim() || null; upd(); } });
    pk = iconPicker(() => icon, n => { icon = fmtIcon(n); custom.value = icon; upd(); });
    const cin = h('input', { type: 'color', class: 'scrmgr-color', value: /^#[0-9a-f]{6}$/i.test(color || '') ? color : '#3498db', oninput: e => { color = e.target.value; upd(); }, onchange: e => { color = e.target.value; upd(); } });
    const sw = h('div', { class: 'scrmgr-sws' }, [cin, ...COLORS.map(c => h('button', { class: 'scrmgr-swc', style: `background:${c}`, onclick: () => { color = c; cin.value = c; upd(); } }))]);
    nm.addEventListener('input', upd);
    modal(f ? '编辑文件夹' : '新建文件夹', [prev, lbl('名称'), nm, lbl('图标（可搜索，下滑加载更多）'), ...pk.nodes, custom, lbl('颜色'), sw, h('div', { class: 'scrmgr-gr' }, [btn('恢复默认图标和颜色', () => { icon = null; color = null; custom.value = ''; upd(); })])], [
      f && { text: '删除…', cls: 'dng', fn: () => { dlgDelFolder(fid); } }, { text: '取消' },
      {
        text: f ? '保存' : '创建', cls: 'pri', fn: () => {
          const v = nm.value.trim(); if (!v) { toast('名称不能为空', true); return false; }
          commit(t => {
            const n = f ? locate(t, fid).node : { type: 'folder', id: uid(), name: v, enabled: true, scripts: [] };
            n.name = v; if (icon) n.icon = icon; else delete n.icon; if (color) n.color = color; else delete n.color;
            if (!f) t.push(n);
          }, f ? '文件夹已保存' : '文件夹已创建', true, false);
        },
      }].filter(Boolean));
    upd();
  }
  function dlgDelFolder(fid) {
    const f = locate(trees, fid).node; let mode = 'keep';
    modal(`删除文件夹「${f.name}」`, [h('label', { class: 'scrmgr-pk' }, [radio('tmdf', true, () => { mode = 'keep'; }), '只删文件夹，里面的脚本移到根目录']), h('label', { class: 'scrmgr-pk' }, [radio('tmdf', false, () => { mode = 'all'; }), `连同里面的 ${f.scripts.length} 个脚本一起删除`])], [{ text: '取消' }, {
      text: '删除', cls: 'dng', fn: () => { commit(t => { const l = locate(t, fid); const sc = l.node.scripts; l.list.splice(l.idx, 1); t.push(...(mode === 'keep' ? sc : sc.filter(s => s.id === SELF))); }, '文件夹已删除', true, mode === 'all'); },
    }]);
  }

  // ---------- 排序 / 移动 ----------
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
    if (isIn) { spec.pos === 'in' ? tg.node.scripts.push(...nodes) : tg.node.scripts.unshift(...nodes); }
    else { const i = tg.list.indexOf(tg.node); tg.list.splice(spec.pos === 'before' ? i : i + 1, 0, ...nodes); }
  }
  function shift(id, d) {
    if (viewOrderMismatch(S.vm.main)) return toast('倒序/排序视图下不能调整位置，请先切回「原生顺序 · 正序」', true, 3200);
    commit(t => {
      const l = locate(t, id); if (!l) return false; const j = l.idx + d;
      if (j >= 0 && j < l.list.length) { [l.list[l.idx], l.list[j]] = [l.list[j], l.list[l.idx]]; return ''; }
      if (l.parent && l.node.type === 'script') { // 到文件夹边界再点：移出文件夹
        l.list.splice(l.idx, 1); const r = t.indexOf(l.parent); t.splice(d < 0 ? r : r + 1, 0, l.node); return '已移出文件夹';
      }
      return false;
    }, '', false, false);
  }
  function pin(top) {
    const ids = selIds(); if (!ids.length) return toast('先勾选脚本');
    if (viewOrderMismatch(S.vm.main)) return toast('当前是倒序/排序视图，显示顺序与真实顺序不同，请先切回「原生顺序 · 正序」再置顶/置底', true, 3600);
    commit(t => {
      const g = new Map();
      ids.forEach(id => { const l = locate(t, id); if (!l) return; l.list.splice(l.idx, 1); (g.get(l.list) || g.set(l.list, []).get(l.list)).push(l.node); });
      g.forEach((nodes, list) => top ? list.unshift(...nodes) : list.push(...nodes));
      return top ? '已置顶' : '已置底';
    }, '已完成', false, false);
  }
  function dlgMove() {
    const ids = selIds(); if (!ids.length) return toast('先勾选要移动的脚本');
    let target = null; const nf = h('input', { class: 'scrmgr-in', placeholder: '或输入新文件夹名，创建并移入', style: 'margin-bottom:8px' });
    const opts = [['', '根目录（不放入文件夹）'], ...trees.filter(t => t.type === 'folder').map(f => [f.id, f])];
    // 根目录行之外保留 6 个文件夹行的可视空间，更多目标在列表内部滚动。
    const list = h('div', { class: 'scrmgr-move-folder-list' }, opts.map(([v, f]) => {
      const rowStyle = v !== '' && okColor(f.color) ? `border-left:3px solid ${f.color};padding-left:8px` : '';
      const label = h('label', { class: 'scrmgr-pk', style: rowStyle }, [radio('tmdest', false, () => { target = v; nf.value = ''; })]);
      if (v === '') label.append(D.createTextNode(String(f)));
      else label.append(fIcon(f), D.createTextNode(' ' + f.name));
      return label;
    }));
    nf.addEventListener('input', () => { target = null; list.querySelectorAll('input').forEach(r => { r.checked = false; }); });
    modal(`移动 ${ids.length} 个脚本到…`, [nf, list], [{ text: '取消' }, {
      text: '移动', cls: 'pri', fn: () => {
        const name = nf.value.trim(); if (target === null && !name) { toast('请选择目标位置', true); return false; }
        commit(t => {
          let dest = null;
          if (name) { dest = t.find(x => x.type === 'folder' && x.name === name); if (!dest) { dest = { type: 'folder', id: uid(), name, enabled: true, scripts: [] }; t.push(dest); } }
          else if (target) dest = t.find(x => x.id === target);
          const mv = []; ids.forEach(id => { const l = locate(t, id); if (!l) return; l.list.splice(l.idx, 1); mv.push(l.node); });
          (dest ? dest.scripts : t).push(...mv);
          mv.forEach(n => sel.delete(n.id)); // 移完的自动取消勾选，其余保持
          return `已移动 ${mv.length} 个脚本`;
        }, '已完成', false, false);
      },
    }]);
    // 按实际行高计算 7 行可视高度（根目录 + 6 个文件夹），适配字体大小和移动端显示。
    const firstRow = list.querySelector('.scrmgr-pk');
    const rowHeight = firstRow?.getBoundingClientRect().height || 0;
    if (rowHeight > 0) list.style.maxHeight = `${Math.ceil(rowHeight * 7)}px`;
  }
  function dlgMoveTo() {
    const ids = selIds(); if (!ids.length) return toast('先勾选要移动的脚本');
    const set = new Set(ids); let target = null, pos = 'before', kw = '';
    const box = h('div', { class: 'scrmgr-vlist-in' }), posBox = h('div', {});
    const drawPos = () => {
      posBox.textContent = ''; const tn = target && locate(trees, target);
      [['before', '放在它前面'], ['after', '放在它后面'], ...(tn && tn.node.type === 'folder' ? [['in', '放进该文件夹（末尾）'], ['infirst', '放进该文件夹（开头）']] : [])]
        .forEach(([v, t]) => posBox.append(h('label', { class: 'scrmgr-pk' }, [radio('tmpos', pos === v, () => { pos = v; }), t])));
    };
    const draw = () => {
      box.textContent = '';
      trees.forEach(n => {
        (n.type === 'folder' ? [[n, false], ...n.scripts.map(x => [x, true])] : [[n, false]]).forEach(([x, sub]) => {
          if (set.has(x.id) || (kw && !(x.name || '').toLowerCase().includes(kw))) return;
          box.append(h('label', { class: 'scrmgr-pk' + (sub ? ' sub' : '') }, [radio('tmtg', target === x.id, () => { target = x.id; if (locate(trees, x.id).node.type !== 'folder' && (pos === 'in' || pos === 'infirst')) pos = 'before'; drawPos(); }), x.type === 'folder' ? [fIcon(x), ' ' + x.name] : (x.name || '(未命名)')]));
        });
      });
      if (!box.children.length) box.append(h('div', { class: 'scrmgr-empty' }, '没有可选的目标'));
    };
    const sb = searchBox('搜索目标名称…', v => { kw = v.trim().toLowerCase(); draw(); });
    draw(); drawPos();
    modal(`把 ${ids.length} 个脚本移到指定位置`, [sb.box, box, lbl('位置'), posBox], [{ text: '取消' }, {
      text: '移动', cls: 'pri', fn: () => {
        if (!target) { toast('请先选一个目标', true); return false; }
        commit(t => { if (moveMany(t, ids, { id: target, pos }) === false) return false; ids.forEach(i => sel.delete(i)); return `已移动 ${ids.length} 个脚本`; }, '已完成', false, false);
      },
    }]);
  }
  function dlgSort() {
    let dir = 1, fs = true, scope = 'all';
    const rd = (n, t, c, f) => h('label', { class: 'scrmgr-pk' }, [radio(n, c, f), t]);
    modal('按名称整理（会直接改变酒馆助手里的顺序）', [
      rd('tms1', '名称 A → Z（数字按大小）', true, () => { dir = 1; }), rd('tms1', '名称 Z → A', false, () => { dir = -1; }),
      lbl('范围'), rd('tms2', '根目录 + 每个文件夹内部', true, () => { scope = 'all'; }), rd('tms2', '只整理根目录', false, () => { scope = 'root'; }), rd('tms2', '只整理文件夹内部', false, () => { scope = 'in'; }),
      h('label', { class: 'scrmgr-pk' }, [h('input', { type: 'checkbox', class: 'scrmgr-ck', checked: true, onchange: e => { fs = e.target.checked; } }), '根目录里文件夹排在脚本前面']),
      h('div', { class: 'scrmgr-meta' }, '可点击「撤销」恢复。'),
    ], [{ text: '取消' }, {
      text: '整理', cls: 'pri', fn: () => {
        const so = a => [...a].sort((x, y) => dir * collator.compare(x.name || '', y.name || ''));
        commit(t => {
          if (scope !== 'root') t.forEach(n => { if (n.type === 'folder') n.scripts = so(n.scripts); });
          if (scope !== 'in') { const sorted = fs ? [...so(t.filter(n => n.type === 'folder')), ...so(t.filter(n => n.type === 'script'))] : so(t); t.splice(0, t.length, ...sorted); }
          return '已按名称整理';
        }, '', true, false);
      },
    }]);
  }

  // ---------- 选中项操作 ----------
  async function delIds(ids0, o = {}) {
    const ids = ids0.filter(i => i !== SELF && locate(trees, i));
    if (!ids.length) return toast(ids0.includes(SELF) ? '管理器自身不能删除' : '先勾选脚本');
    if (o.confirm !== false) {
      const gone = new Set(ids);
      const rows = ids.map(id => {
        const n = locate(trees, id).node, d = dups.get(id); let tag = '';
        if (d) { tag = `${d.kind.split(' ')[0]} · ${d.rank}`; if (!groups[d.gi].items.some(x => !gone.has(x.s.id))) tag += ' · 同组将全部被删'; }
        return h('div', { class: 'scrmgr-gi' }, [h('span', { class: 'scrmgr-bd' }, '#' + seq[id]), h('span', { style: 'flex:1;min-width:0;word-break:break-all' }, n.name), tag && h('span', { class: 'scrmgr-meta' }, tag)]);
      });
      if (!await confirmBox([h('div', { class: 'scrmgr-meta', style: 'margin-bottom:6px' }, `共 ${ids.length} 个。# 是导入序号（越大越新）。删除后可用「撤销」恢复。`), h('div', { style: 'max-height:46dvh;overflow:auto' }, rows)], '删除', true, '确认删除')) return;
    }
    deleteIdsFast(ids, o);
  }
  function deleteIdsFast(ids, options = {}) {
    const grouped = new Map();
    for (const id of ids) {
      const loc = treeIndex.get(id);
      if (!loc || loc.isFolder || id === SELF) continue;
      let group = grouped.get(loc.list);
      if (!group) grouped.set(loc.list, group = { list: loc.list, folder: loc.folder, root: loc.list === trees, changes: [] });
      group.changes.push({ id, idx: loc.idx, node: loc.node });
    }
    const changes = [];
    for (const group of grouped.values()) {
      group.changes.sort((a, b) => b.idx - a.idx);
      for (const item of group.changes) {
        if (group.list[item.idx]?.id !== item.id) continue;
        group.list.splice(item.idx, 1);
        changes.push({ ...item, list: group.list, folder: group.folder, root: group.root });
        treeIndex.delete(item.id); sel.delete(item.id); mainRowById.delete(item.id); quickRowById.delete(item.id);
      }
    }
    if (!changes.length) return toast('没有可删除的脚本');
    undo.push({ type: 'delete', changes, dupWasDirty: dupDirty || dupBusy || !!dupTimer });
    if (undo.length > 30) undo.shift();
    // 只重排受影响数组后面的定位索引，不重新计算名称、内容指纹或全库统计。
    for (const group of grouped.values()) {
      const start = Math.min(...group.changes.map(x => x.idx));
      if (group.root) {
        for (let i = start; i < trees.length; i++) {
          const node = trees[i], ref = treeIndex.get(node.id);
          if (ref) { ref.node = node; ref.list = trees; ref.idx = i; ref.rootIndex = i; ref.folder = null; }
          if (node.type === 'folder') for (let j = 0; j < node.scripts.length; j++) {
            const child = node.scripts[j], cr = treeIndex.get(child.id);
            if (cr) { cr.node = child; cr.list = node.scripts; cr.idx = j; cr.rootIndex = i; cr.folder = node; }
          }
        }
      } else {
        const folderRef = treeIndex.get(group.folder?.id), rootIndex = folderRef?.idx ?? 0;
        for (let i = start; i < group.list.length; i++) {
          const node = group.list[i], ref = treeIndex.get(node.id);
          if (ref) { ref.node = node; ref.list = group.list; ref.idx = i; ref.rootIndex = rootIndex; ref.folder = group.folder; }
        }
      }
    }
    scriptCount = Math.max(0, scriptCount - changes.length);
    treeIndexFingerprint = ''; // 先使旧磁盘指纹失效；后台合并一次树扫描重建名称 Map 与新指纹。
    importNameIndexEpoch++; importNameIndexCache = null;
    schedulePersistentIndexRefresh(650);
    pruneDeletedDupCache(changes.map(x => x.id));
    // 若此前已有扫描任务，取消旧快照并后台重扫；若缓存干净，删除只需从现有组中摘除。
    const wasPending = changes.length && (dupDirty || dupBusy || !!dupTimer);
    if (wasPending) scheduleDupScan(90, null, true);
    else dupSignature = '';
    ver++;
    if (options.lightView !== true) render();
    refreshLive();
    toast(`已删除 ${changes.length} 个脚本`);
    schedule(700);
  }
  async function delSel() {
    const ids = selIds(), empty = [...sel].filter(isEmptyFolder);
    if (!empty.length) return delIds(ids);
    if (ids.length) { await delIds(ids); if (ids.some(id => id !== SELF && treeIndex.has(id))) return; }
    else if (!await confirmBox([h('div', { class: 'scrmgr-meta' }, `删除 ${empty.length} 个空文件夹？可用「撤销」恢复。`)], '删除', true, '确认删除')) return;
    commit(t => { for (let i = t.length - 1; i >= 0; i--) if (empty.includes(t[i].id) && !t[i].scripts.length) { sel.delete(t[i].id); t.splice(i, 1); } return `已删除 ${empty.length} 个空文件夹`; }, '已删除', true, false);
  }
  function setEn(v) {
    const ids = selIds(); if (!ids.length) return toast('先勾选脚本');
    commitLocalPatch(ids, { enabled: v }, `已${v ? '启用' : '禁用'}`);
  }
  function copySel() {
    const ids = selIds(); if (!ids.length) return toast('先勾选脚本');
    commit(t => { ids.forEach(id => { const l = locate(t, id); if (l) l.list.splice(l.idx + 1, 0, { ...l.node, id: uid(), name: (l.node.name || '') + ' 副本', enabled: false }); }); return `已复制 ${ids.length} 个脚本（默认关闭）`; });
  }
  function dlBlob(name, blob) {
    const a = h('a', { href: P.URL.createObjectURL(blob), download: name });
    D.body.append(a); a.click(); setTimeout(() => { a.remove(); }, 800);
  }
  const dl = (name, obj) => dlBlob(name, new P.Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' }));
  // 与酒馆助手原生导出一致：单个脚本 → 「酒馆助手脚本-脚本名.json」；单个文件夹 → 「酒馆助手脚本文件夹-文件夹名.json」。
  const nativeFileName = (name, prefix = '酒馆助手脚本-') => prefix + (String(name || '').trim().replace(/[\s.\\/:*?"<>|]+/g, '_').replace(/^_+|_+$/g, '') || '未命名') + '.json';
  const itemFileName = n => n.type === 'folder' ? nativeFileName(n.name, '酒馆助手脚本文件夹-') : nativeFileName(n.name);
  // 规范成酒馆助手原生导出的字段与顺序（文件夹：type/enabled/name/id/icon/color/scripts；脚本：type/enabled/name/id/content/info/button/data/export_with）
  const nativeScript = x => {
    const o = { type: 'script', enabled: !!x.enabled, name: x.name || '', id: x.id, content: x.content ?? '', info: x.info ?? '', button: x.button ?? { enabled: true, buttons: [] }, data: x.data ?? {}, export_with: x.export_with ?? { data: true, button: true } };
    Object.keys(x).forEach(k => { if (!(k in o)) o[k] = x[k]; });
    return o;
  };
  const nativeFolder = f => {
    const o = { type: 'folder', enabled: f.enabled !== false, name: f.name || '', id: f.id, icon: f.icon || 'fa-folder', color: f.color || '#888888', scripts: f.scripts.map(nativeScript) };
    Object.keys(f).forEach(k => { if (!(k in o)) o[k] = f[k]; });
    return o;
  };
  const nativeItem = n => n.type === 'folder' ? nativeFolder(n) : nativeScript(n);
  // 极简 ZIP（仅存储，不压缩），文件名按 UTF-8 写入。
  const crcT = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc32 = u => { let c = 0xFFFFFFFF; for (let i = 0; i < u.length; i++) c = crcT[(c ^ u[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  function makeZip(files) {
    const enc = new TextEncoder(), parts = [], cd = [], now = new Date();
    const dt = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1), dd = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
    let off = 0;
    files.forEach(f => {
      const nm = enc.encode(f.name), data = enc.encode(f.text), crc = crc32(data), sz = data.length;
      const lh = new DataView(new ArrayBuffer(30));
      lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true); lh.setUint16(10, dt, true); lh.setUint16(12, dd, true);
      lh.setUint32(14, crc, true); lh.setUint32(18, sz, true); lh.setUint32(22, sz, true); lh.setUint16(26, nm.length, true);
      parts.push(new Uint8Array(lh.buffer), nm, data);
      const ch = new DataView(new ArrayBuffer(46));
      ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true); ch.setUint16(12, dt, true); ch.setUint16(14, dd, true);
      ch.setUint32(16, crc, true); ch.setUint32(20, sz, true); ch.setUint32(24, sz, true); ch.setUint16(28, nm.length, true); ch.setUint32(42, off, true);
      cd.push(new Uint8Array(ch.buffer), nm);
      off += 30 + nm.length + sz;
    });
    const cdSize = cd.reduce((a, b) => a + b.length, 0), end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true); end.setUint32(12, cdSize, true); end.setUint32(16, off, true);
    return new P.Blob([...parts, ...cd, new Uint8Array(end.buffer)], { type: 'application/zip' });
  }
  // 导出一组项目（文件夹 / 脚本）：只有 1 项 → 原生单文件；多项 → 选择 ZIP（每项一个原生文件）或合并备份。
  function exportNodes(items, backupName) {
    if (!items.length) return toast('没有可导出的内容');
    if (items.length === 1) { dl(itemFileName(items[0]), items[0]); return toast(items[0].type === 'folder' ? `已导出文件夹「${items[0].name}」（酒馆助手原生格式）` : '已导出脚本（酒馆助手原生格式）'); }
    const nF = items.filter(n => n.type === 'folder').length, nS = items.length - nF;
    const doZip = () => {
      const used = new Set(), files = items.map(n => {
        let nm = itemFileName(n), k = 2; const base = nm.replace(/\.json$/, '');
        while (used.has(nm)) nm = `${base}_${k++}.json`;
        used.add(nm); return { name: nm, text: JSON.stringify(n, null, 2) };
      });
      dlBlob(`${backupName}.zip`, makeZip(files)); toast(`已打包 ${files.length} 个原生文件`);
    };
    modal('导出', [
      h('div', { class: 'scrmgr-meta', style: 'line-height:1.7' }, `共 ${items.length} 项（${nF} 个文件夹、${nS} 个脚本）。`),
      lbl('打包为 ZIP（推荐）'), h('div', { class: 'scrmgr-meta' }, '每项一个原生 .json，可直接导入酒馆助手。'),
      lbl('合并为一个文件'), h('div', { class: 'scrmgr-meta' }, '合并备份用，可通过本管理器导入。'),
    ], [{ text: '取消' }, { text: '合并为一个文件', fn: () => { dl(`${backupName}.json`, items); toast('已导出合并文件'); } }, { text: '打包 ZIP', cls: 'pri', fn: doZip }], { wide: true });
  }
  // 选中项导出：某文件夹内的脚本被全部勾选 → 当作整个文件夹（原生文件夹格式）；其余按单个脚本。
  const exportSel = () => {
    const ids = selIds(); if (!ids.length) return toast('先勾选脚本');
    const set = new Set(ids), items = [];
    trees.forEach(n => {
      if (n.type === 'folder') { if (n.scripts.length && n.scripts.every(x => set.has(x.id))) items.push(nativeFolder(n)); else n.scripts.forEach(x => set.has(x.id) && items.push(nativeScript(x))); }
      else if (set.has(n.id)) items.push(nativeScript(n));
    });
    exportNodes(items, `脚本导出_${items.length}项`);
  };
  const exportAll = () => exportNodes(trees.map(nativeItem), `脚本库备份_${S.scope}`);

  // ---------- 编辑 / 对比 / 重复 / 导入顺序 ----------
  function dlgEdit(id) {
    const loc = locate(trees, id); if (!loc) return;
    const s = loc.node, content0 = String(s.content || ''), lazyCode = content0.length > 12000;
    const name = h('input', { class: 'scrmgr-in', value: s.name || '' });
    const info = h('textarea', { class: 'scrmgr-ta s', value: s.info || '', style: 'min-height:64px;height:64px;max-height:120px' });
    let codeDraft = content0, codeDirty = false;
    const code = h('textarea', {
      class: 'scrmgr-ta code', spellcheck: 'false', readOnly: lazyCode,
      value: lazyCode ? '' : content0,
      placeholder: lazyCode ? `大型代码（${content0.length.toLocaleString()} 字符）已延迟加载。点击「展开代码」后再编辑。` : '脚本代码…',
      style: 'height:108px;min-height:108px;max-height:108px;resize:vertical;font:12px/1.45 ui-monospace,Menlo,monospace;white-space:pre;'
    });
    code.addEventListener('input', () => { codeDraft = code.value; codeDirty = true; });
    const en = h('input', { type: 'checkbox', class: 'scrmgr-sw', checked: !!s.enabled, disabled: id === SELF });
    const expandCode = btn('⛶ 展开代码', () => {
      // 不在主编辑窗口装载大型源码；只有明确点击展开时才创建独立代码编辑器。
      const editor = h('textarea', { class: 'scrmgr-ta code scrmgr-code-full', spellcheck: 'false', value: codeDirty ? codeDraft : content0, style: 'flex:1;width:100%;height:100%;min-height:55dvh;max-height:none;resize:none;font:12px/1.45 ui-monospace,Menlo,monospace;white-space:pre' });
      const fullBody = h('div', { class: 'scrmgr-code-expand-body' }, [h('div', { class: 'scrmgr-meta' }, `${content0.length.toLocaleString()} 字符`), editor]);
      modal('脚本内容', [fullBody], [
        { text: '取消' },
        { text: '应用到编辑草稿', cls: 'pri', fn: () => {
          codeDraft = editor.value; codeDirty = true;
          if (codeDraft.length > 12000) { code.value = `已载入代码草稿（${codeDraft.length.toLocaleString()} 字符）。点击「展开代码」继续编辑。`; code.readOnly = true; }
          else { code.value = codeDraft; code.readOnly = false; }
        } },
      ], { wide: true, tall: true });
    });

    // data JSON 延迟到用户展开变量区域时再序列化；不编辑就原样保留原对象。
    const dataInitial = s.data == null ? {} : s.data;
    let dataLoaded = false, dataDirty = false;
    const dataText = h('textarea', { class: 'scrmgr-ta scrmgr-json', spellcheck: 'false', placeholder: '展开变量列表后按需加载 JSON…' });
    dataText.addEventListener('input', () => { dataDirty = true; });
    const formatData = btn('格式化 JSON', () => {
      try { dataText.value = JSON.stringify(JSON.parse(dataText.value || '{}'), null, 2); dataDirty = true; toast('变量 JSON 已格式化'); }
      catch (e) { toast('变量 JSON 格式错误：' + (e?.message || e), true); }
    });
    const dataSection = h('details', { class: 'scrmgr-edit-section' }, [h('summary', {}, '变量列表 · data'), dataText, h('div', { class: 'scrmgr-edit-tools' }, [formatData])]);
    dataSection.addEventListener('toggle', () => {
      if (dataSection.open && !dataLoaded) {
        try { dataText.value = JSON.stringify(dataInitial, null, 2); dataLoaded = true; }
        catch (e) { dataText.value = '{}'; dataLoaded = true; toast('变量数据无法序列化：' + (e?.message || e), true); }
      }
    });

    // 按钮设置也按需创建列表；未知按钮属性通过对象展开完整保留。
    const buttonOriginal = s.button && typeof s.button === 'object' && !Array.isArray(s.button) ? s.button : { enabled: true, buttons: [] };
    const buttonEnabled = h('input', { type: 'checkbox', class: 'scrmgr-sw', checked: buttonOriginal.enabled !== false });
    let buttonDrafts = null, buttonDirty = false;
    const buttonRows = h('div', { class: 'scrmgr-edit-button-list' });
    const ensureButtonDrafts = () => {
      if (buttonDrafts) return;
      buttonDrafts = Array.isArray(buttonOriginal.buttons) ? buttonOriginal.buttons.map(b => ({ ...(b && typeof b === 'object' ? b : {}), name: String(b?.name || ''), visible: b?.visible !== false })) : [];
      renderButtonRows();
    };
    const renderButtonRows = () => {
      buttonRows.textContent = '';
      if (!buttonDrafts?.length) buttonRows.append(h('div', { class: 'scrmgr-empty' }, '还没有脚本按钮。点击「添加按钮」创建；按钮事件由脚本代码通过 getButtonEvent(按钮名称) 监听。'));
      (buttonDrafts || []).forEach((item, index) => {
        const title = h('input', { class: 'scrmgr-in', value: item.name, placeholder: '按钮名称', style: 'flex:1;min-width:0;height:34px;font-size:13px' });
        title.addEventListener('input', () => { buttonDrafts[index].name = title.value; buttonDirty = true; });
        const visible = h('input', { type: 'checkbox', class: 'scrmgr-ck', checked: item.visible, onchange: e => { buttonDrafts[index].visible = e.target.checked; buttonDirty = true; } });
        buttonRows.append(h('div', { class: 'scrmgr-edit-button-row' }, [title, h('label', { class: 'scrmgr-edit-visible' }, [visible, '显示']), btn('↑', () => { if (index < 1) return; [buttonDrafts[index - 1], buttonDrafts[index]] = [buttonDrafts[index], buttonDrafts[index - 1]]; buttonDirty = true; renderButtonRows(); }), btn('↓', () => { if (index >= buttonDrafts.length - 1) return; [buttonDrafts[index + 1], buttonDrafts[index]] = [buttonDrafts[index], buttonDrafts[index + 1]]; buttonDirty = true; renderButtonRows(); }), btn('删除', () => { buttonDrafts.splice(index, 1); buttonDirty = true; renderButtonRows(); }, 'dng')]));
      });
    };
    const addButton = btn('＋ 添加按钮', () => { ensureButtonDrafts(); buttonDrafts.push({ name: '新按钮', visible: true }); buttonDirty = true; renderButtonRows(); });
    const buttonSection = h('details', { class: 'scrmgr-edit-section' }, [h('summary', {}, '脚本按钮 · button'), h('div', { class: 'scrmgr-edit-inline' }, [h('span', {}, '启用脚本按钮'), buttonEnabled]), buttonRows, h('div', { class: 'scrmgr-edit-tools' }, [addButton])]);
    buttonSection.addEventListener('toggle', () => { if (buttonSection.open) ensureButtonDrafts(); });

    const exportOriginal = s.export_with && typeof s.export_with === 'object' && !Array.isArray(s.export_with) ? s.export_with : { data: true, button: true };
    const exportData = h('input', { type: 'checkbox', class: 'scrmgr-ck', checked: exportOriginal.data !== false });
    const exportButton = h('input', { type: 'checkbox', class: 'scrmgr-ck', checked: exportOriginal.button !== false });
    const exportSection = h('details', { class: 'scrmgr-edit-section' }, [h('summary', {}, '导出选项 · export_with'), h('label', { class: 'scrmgr-edit-inline' }, [exportData, '导出时包含变量 data']), h('label', { class: 'scrmgr-edit-inline' }, [exportButton, '导出时包含按钮设置'])]);

    const body = h('div', { class: 'scrmgr-edit-body' }, [
      h('div', { class: 'scrmgr-meta' }, `导入序号 #${seq[id] || '—'} · ${content0.length.toLocaleString()} 字符`),
      id === SELF && h('div', { class: 'scrmgr-meta', style: 'margin-top:4px' }, '这是管理器自身：保存后脚本会重新加载。'),
      lbl('脚本名称'), name,
      lbl('作者备注'), info,
      h('div', { class: 'scrmgr-edit-label-row' }, [lbl('脚本内容'), expandCode]), code,
      h('div', { class: 'scrmgr-edit-inline' }, [h('span', {}, '脚本启用'), en]),
      dataSection, buttonSection, exportSection,
    ]);
    modal('编辑脚本', [body], [
      { text: '删除', cls: 'dng', fn: () => { delIds([id]); } },
      { text: '取消' },
      { text: '保存', cls: 'pri', fn: () => {
        if (!name.value.trim()) { toast('名称不能为空', true); return false; }
        const nextName = name.value.trim(), nextInfo = info.value;
        const nameChanged = nextName !== (s.name || ''), infoChanged = nextInfo !== (s.info || '');
        const nextCode = codeDirty ? codeDraft : content0, codeChanged = nextCode !== content0;
        const patch = {};
        if (nameChanged) patch.name = nextName;
        if (infoChanged) patch.info = nextInfo;
        if (codeChanged) patch.content = nextCode;
        if (id !== SELF && en.checked !== !!s.enabled) patch.enabled = en.checked;
        if (dataDirty) {
          let parsedData;
          try { parsedData = JSON.parse(dataText.value || '{}'); }
          catch (e) { toast('变量 JSON 格式错误：' + (e?.message || e), true, 4500); dataSection.open = true; return false; }
          if (!parsedData || typeof parsedData !== 'object' || Array.isArray(parsedData)) { toast('变量 data 必须是 JSON 对象', true); dataSection.open = true; return false; }
          patch.data = parsedData;
        }
        if (buttonDirty || buttonEnabled.checked !== (buttonOriginal.enabled !== false)) {
          patch.button = { ...buttonOriginal, enabled: buttonEnabled.checked, buttons: buttonDrafts ? buttonDrafts.map(b => ({ ...b })) : (Array.isArray(buttonOriginal.buttons) ? buttonOriginal.buttons : []) };
        }
        if (exportData.checked !== (exportOriginal.data !== false) || exportButton.checked !== (exportOriginal.button !== false)) patch.export_with = { ...exportOriginal, data: exportData.checked, button: exportButton.checked };
        if (!Object.keys(patch).length) { toast('没有需要保存的修改'); return false; }
        const dupChanged = nameChanged || codeChanged;
        return commitLocalPatch([id], patch, '已保存', { dup: dupChanged, index: nameChanged, render: nameChanged, now: true });
      } },
    ], { wide: true, tall: true });
  }
  function dlgDiff(a, b) {
    const ca = a.content || '', cb = b.content || '';
    const head = h('div', { class: 'scrmgr-meta', style: 'margin-bottom:8px;line-height:1.7' }, [`A：#${seq[a.id]} ${a.name}（${ca.split('\n').length} 行）`, h('br'), `B：#${seq[b.id]} ${b.name}（${cb.split('\n').length} 行）`, h('br'), `${seq[a.id] < seq[b.id] ? 'A 导入更早，B 更新' : 'B 导入更早，A 更新'} · 红色=只有 A 有，绿色=只有 B 有`]);
    let body;
    if (ca === cb) body = h('div', { class: 'scrmgr-empty' }, '两个脚本的代码完全一致');
    else {
      const r = lineDiff(ca, cb);
      if (r.tooBig) body = h('div', { class: 'scrmgr-empty' }, '差异太大，无法逐行对比。');
      else {
        const ops = r.ops, keep = new Array(ops.length).fill(false);
        ops.forEach((o, i) => { if (o[0] !== ' ') for (let k = Math.max(0, i - 3); k <= Math.min(ops.length - 1, i + 3); k++) keep[k] = true; });
        const out = []; let gap = 0, shown = 0, add = 0, del = 0;
        ops.forEach((o, i) => {
          if (o[0] === '+') add++; if (o[0] === '-') del++;
          if (!keep[i]) { gap++; return; }
          if (gap) { out.push(h('div', { class: 'gap' }, `… ${gap} 行相同 …`)); gap = 0; }
          if (shown++ > 2000) return;
          out.push(h('div', { class: o[0] === '+' ? 'add' : o[0] === '-' ? 'del' : '' }, (o[0] === ' ' ? '  ' : o[0] + ' ') + o[1]));
        });
        if (gap) out.push(h('div', { class: 'gap' }, `… ${gap} 行相同 …`));
        body = h('div', {}, [h('div', { class: 'scrmgr-meta', style: 'margin-bottom:6px' }, `共 ${del} 行删除 / ${add} 行新增`), h('div', { class: 'scrmgr-df' }, out)]);
      }
    }
    modal('脚本对比', [head, body], [{ text: '关闭' }], { wide: true });
  }
  // 同名/相似、排序查看、导入先后共用同一种列表行
  function vrowEl(x, o = {}) {
    const id = x.s.id, tag = id === o.oldestId ? ' 最早' : id === o.newestId ? ' 最新' : '';
    return h('label', { class: 'scrmgr-vrow' }, [
      h('input', { type: 'checkbox', class: 'scrmgr-ck', checked: !!o.checked, onchange: e => o.onCheck?.(e.target.checked) }),
      h('div', { class: 'scrmgr-vname' }, hlNodes(x.s.name || '(未命名)', o.query)),
      h('div', { class: 'scrmgr-vsub' }, [
        h('span', { class: 'scrmgr-bd' + (id === o.oldestId ? ' a' : '') }, `#${seq[id]}${tag}`),
        x.s.enabled && h('span', { class: 'scrmgr-bd en' }, '启用中'),
        h('span', { class: 'scrmgr-meta scrmgr-vmeta' }, [x.f ? fIcon(x.f) : null, x.f ? ' ' + x.f.name : '根目录', ` · ${(x.s.content || '').length}字`]),
        h('button', { class: 'scrmgr-ar2 dng', disabled: id === SELF, onclick: ev => { ev.preventDefault(); o.onDel?.(); } }, trashI()),
      ]),
    ]);
  }
  function dlgDup(focus) {
    // 已有的精确同名快照可立即显示；相似名称 / 内容重复检测在窗口打开后继续后台分批执行。
    const scanPending = dupDirty || dupBusy || !!dupTimer;
    if (!groups.length && !scanPending) { render(); return toast('没有发现同名或相似的脚本'); }
    const focusId = focus != null ? groups[focus]?.items?.[0]?.s?.id : null;

    const list = h('div', { class: 'scrmgr-vlist' }), bar = h('div', { class: 'scrmgr-gr' }), info = h('span', { class: 'scrmgr-meta' });
    const note = h('div', { class: 'scrmgr-meta', style: 'margin-bottom:2px' }, '点删除立即执行（可撤销）。# 为导入序号。');

    // 搜索只筛选重复组，不拆散组内成员，避免筛选状态下的批量删除误伤隐藏项目。
    // 默认折叠，手机端先给列表留出空间；排序和搜索只影响视图副本，不改变真实脚本树。
    let filterText = '', sortMode = 'importD', toolsOpen = false, searchTimer = 0, displayedGroups = [];
    const search = h('input', {
      class: 'scrmgr-in', type: 'search', placeholder: '搜索脚本名称…',
      style: 'width:100%;min-width:0;height:40px;min-height:40px;max-height:40px;margin:0;padding:0 9px;font-size:13px;line-height:normal;box-sizing:border-box',
      oninput: () => { filterText = search.value.trim().toLocaleLowerCase(); clearTimeout(searchTimer); searchTimer = setTimeout(draw, 75); },
    });
    const dupSorts = [['native', '原生顺序'], ['name', '名称 A→Z'], ['nameD', '名称 Z→A'], ['import', '导入：旧→新'], ['importD', '导入：新→旧'], ['size', '体积：大→小'], ['sizeD', '体积：小→大'], ['en', '已启用在前'], ['dis', '已禁用在前']];
    const sorter = h('select', {
      class: 'scrmgr-sel',
      style: 'width:100%;min-width:0;height:40px;min-height:40px;max-height:40px;margin:0;padding:0 9px;font-size:13px;line-height:normal;box-sizing:border-box',
      onchange: e => { sortMode = e.target.value; draw(); },
    }, dupSorts.map(([v, t]) => h('option', { value: v }, '排序：' + t)));
    sorter.value = sortMode;
    const tools = h('div', {
      class: 'scrmgr-dup-tools',
      style: 'display:none;grid-template-columns:minmax(0,1fr) minmax(0,1fr);align-items:stretch;gap:8px;margin:7px 0 4px;min-width:0;width:100%',
    }, [search, sorter]);
    const toolToggle = h('button', {
      class: 'scrmgr-b',
      style: 'flex:none;white-space:nowrap;font-size:11px;padding:5px 8px;line-height:18px',
      'aria-expanded': 'false',
      onclick: () => {
        toolsOpen = !toolsOpen;
        tools.style.display = toolsOpen ? 'grid' : 'none';
        toolToggle.textContent = toolsOpen ? '▴ 收起' : '▾ 筛选 / 排序';
        toolToggle.classList.toggle('on', toolsOpen);
        toolToggle.setAttribute('aria-expanded', String(toolsOpen));
      },
    }, '▾ 筛选 / 排序');

    const seqOf = x => {
      const n = Number(seq[x.s.id]);
      return Number.isFinite(n) ? n : 0;
    };
    const nameOf = x => String(x.s.name || '(未命名)').trim();
    const sizeOf = x => (x.s.content || '').length;
    const enabledOf = x => x.s.enabled ? 1 : 0;
    const cmpName = (a, b) => collator.compare(nameOf(a), nameOf(b)) || seqOf(a) - seqOf(b);
    const viewGroups = () => {
      const qv = filterText;
      // 先过滤原分组，再复制命中的成员数组；排序不会触碰 groups、trees 或酒馆真实顺序。
      let out = groups.filter(g => !qv || g.items.some(x => nameOf(x).toLocaleLowerCase().includes(qv)))
        .map(g => ({ g, items: [...g.items] }));

      const cmpItem = {
        native: () => 0,
        name: cmpName,
        nameD: (a, b) => -cmpName(a, b),
        import: (a, b) => seqOf(a) - seqOf(b),
        importD: (a, b) => seqOf(b) - seqOf(a),
        size: (a, b) => sizeOf(b) - sizeOf(a),
        sizeD: (a, b) => sizeOf(a) - sizeOf(b),
        en: (a, b) => enabledOf(b) - enabledOf(a),
        dis: (a, b) => enabledOf(a) - enabledOf(b),
      }[sortMode] || (() => 0);
      if (sortMode !== 'native') out.forEach(v => v.items.sort((a, b) => cmpItem(a, b) || seqOf(a) - seqOf(b)));

      const groupMetric = v => {
        if (sortMode === 'import') return v.items.reduce((n, x) => Math.min(n, seqOf(x)), Infinity);
        if (sortMode === 'importD') return v.items.reduce((n, x) => Math.max(n, seqOf(x)), -Infinity);
        if (sortMode === 'size') return v.items.reduce((n, x) => Math.max(n, sizeOf(x)), 0);
        if (sortMode === 'sizeD') return v.items.reduce((n, x) => Math.min(n, sizeOf(x)), Infinity);
        if (sortMode === 'en') return v.items.reduce((n, x) => n + enabledOf(x), 0);
        if (sortMode === 'dis') return v.items.reduce((n, x) => n + (1 - enabledOf(x)), 0);
        return 0;
      };
      if (sortMode === 'name' || sortMode === 'nameD') {
        // 每组只计算一次名称键，避免 sort 比较器反复 map + sort。
        out.forEach(v => {
          let key = '';
          for (const x of v.items) { const n = nameOf(x); if (!key || collator.compare(n, key) < 0) key = n; }
          v.sortKey = key;
        });
        const dir = sortMode === 'name' ? 1 : -1;
        out.sort((a, b) => dir * collator.compare(a.sortKey, b.sortKey));
      } else if (sortMode === 'import' || sortMode === 'importD' || sortMode === 'size' || sortMode === 'sizeD' || sortMode === 'en' || sortMode === 'dis') {
        const dir = sortMode === 'import' || sortMode === 'sizeD' ? 1 : -1;
        // 分组排序指标与最新序号预先缓存，避免比较器在每次比较时重复遍历组成员。
        out.forEach(v => {
          v.sortMetric = groupMetric(v);
          v.latestSeq = v.items.reduce((n, x) => Math.max(n, seqOf(x)), -Infinity);
        });
        out.sort((a, b) => dir * (a.sortMetric - b.sortMetric) || b.latestSeq - a.latestSeq);
      }
      return out;
    };

    const mem = (x, oldestId, newestId) => vrowEl(x, { oldestId, newestId, checked: sel.has(x.s.id), onCheck: v => { v ? sel.add(x.s.id) : sel.delete(x.s.id); drawBar(); }, onDel: () => delIds([x.s.id], { confirm: false, lightView: true }) });

    const visibleIds = () => displayedGroups.flatMap(v => v.items.map(x => x.s.id));
    const drawBar = () => {
      bar.textContent = '';
      info.textContent = `已选 ${sel.size}`;
      const ids = visibleIds;
      bar.append(
        info,
        btn('全选', () => { ids().forEach(i => sel.add(i)); draw(); }),
        btn('反选', () => { ids().forEach(i => sel.has(i) ? sel.delete(i) : sel.add(i)); draw(); }),
        btn('清除选择', () => { sel.clear(); draw(); }),
        btn('删除选中', () => delIds(selIds(), { confirm: false, lightView: true }), 'dng'),
        btn('撤销', doUndo),
      );
    };

    const draw = () => {
      const st = list.scrollTop;
      list.textContent = '';
      const shown = displayedGroups = viewGroups();
      if (!shown.length) {
        const pending = dupDirty || dupBusy || !!dupTimer;
        list.append(h('div', { class: 'scrmgr-empty' }, pending ? '正在后台检查相似名称与内容重复项，完成后自动显示…' : filterText ? '没有符合搜索条件的重复脚本组。' : '没有同名或相似的脚本了'));
      }
      shown.forEach((v, gi) => {
        const g = v.g, its = v.items;
        let oldest = null, newest = null;
        for (const item of g.items) {
          if (!oldest || seqOf(item) < seqOf(oldest)) oldest = item;
          if (!newest || seqOf(item) >= seqOf(newest)) newest = item;
        }
        const A = h('select', { class: 'scrmgr-sel' });
        const B = h('select', { class: 'scrmgr-sel' });
        its.forEach((x, i) => {
          const t = `#${seq[x.s.id]} ${x.s.name}`;
          A.append(h('option', { value: i }, t));
          B.append(h('option', { value: i }, t));
        });
        A.value = String(Math.max(0, its.findIndex(x => x.s.id === oldest?.s.id)));
        B.value = String(Math.max(0, its.findIndex(x => x.s.id === newest?.s.id)));
        list.append(h('div', { class: 'scrmgr-grp', id: 'tmg' + gi }, [
          h('div', { class: 'scrmgr-gh' }, [h('b', {}, `第 ${gi + 1} 组 · ${g.kind}`), h('span', { class: 'scrmgr-meta' }, ` ${its.length} 个`)]),
          ...its.map(x => mem(x, oldest?.s.id, newest?.s.id)),
          h('div', { class: 'scrmgr-gr' }, [A, h('span', {}, '对比'), B, btn('对比', () => { const a = its[Number(A.value)]?.s, b = its[Number(B.value)]?.s; if (!a || !b || a === b) return toast('请选两个不同的脚本', true); dlgDiff(a, b); })]),
          h('div', { class: 'scrmgr-gr' }, [
            btn('删较旧 · 留最新', () => delIds(g.items.filter(x => x.s.id !== newest?.s.id).map(x => x.s.id), { confirm: false, lightView: true }), 'dng'),
            btn('删较新 · 留最早', () => delIds(g.items.filter(x => x.s.id !== oldest?.s.id).map(x => x.s.id), { confirm: false, lightView: true }), 'dng'),
          ]),
        ]));
      });
      list.scrollTop = st;
      drawBar();
    };
    const scrollFocus = () => {
      if (focusId == null) return;
      const shown = displayedGroups;
      const targetIndex = shown.findIndex(v => v.items.some(x => x.s.id === focusId));
      if (targetIndex >= 0) list.querySelector('#tmg' + targetIndex)?.scrollIntoView({ block: 'nearest' });
    };

    // 先放一个轻量占位并立即打开窗口；完整分组 DOM 延后到下一轮任务创建，避免打开动作等待大量节点生成。
    list.append(h('div', { class: 'scrmgr-empty' }, scanPending ? '正在准备重复检测结果…' : '正在加载重复组…'));
    modal('同名 / 相似脚本', [note, tools, list, bar], [{ text: '关闭' }], {
      wide: true, tall: true, headerAction: toolToggle, live: draw,
      onClose: () => { clearTimeout(searchTimer); render(); },
    });

    // 不再等全库扫描完成才显示窗口；先渲染可用快照，再启动/接续后台扫描。
    P.setTimeout(() => {
      if (!liveViews.has(draw)) return;
      draw();
      if (focusId != null) scrollFocus();
      if (scanPending) ensureDups().then(() => { scrollFocus(); });
    }, 0);
  }
    const SORT_FIELDS = [['native', '原生顺序'], ['name', '名称'], ['import', '导入编号'], ['size', '体积'], ['en', '启用在前（按编号）'], ['dis', '禁用在前（按编号）']];
  const SORT_MAP = { native: ['native', 'asc'], name: ['name', 'asc'], nameD: ['name', 'desc'], import: ['import', 'asc'], importD: ['import', 'desc'], size: ['size', 'desc'], sizeD: ['size', 'asc'], en: ['en', 'asc'], dis: ['dis', 'asc'] };
  function dlgView(title, defSort) { // 只读查看：不能拖动、不会改变真实顺序
    const d0 = SORT_MAP[defSort] || ['native', 'asc'];
    let field = d0[0], sdir = d0[1], cur = [], filterText = '', searchTimer = 0, searchOpen = false, chipsOpen = false, moreOpen = false;
    const scope = new Set();
    const list = h('div', { class: 'scrmgr-vlist' }), bar = h('div', { class: 'scrmgr-vbar' }), chips = h('div', { class: 'scrmgr-chips' }), info = h('span', { class: 'scrmgr-meta' });
    const note = h('div', { class: 'scrmgr-meta', style: 'margin-bottom:6px' }, '只读查看。# 为导入序号。');
    const search = h('input', {
      class: 'scrmgr-in', type: 'search', placeholder: '搜索脚本名称…',
      style: 'display:block;width:100%;min-width:0;height:40px;min-height:40px;max-height:40px;margin:0;padding:0 9px;font-size:13px;line-height:normal;box-sizing:border-box',
      oninput: () => {
        filterText = search.value.trim().toLocaleLowerCase();
        P.clearTimeout(searchTimer);
        searchTimer = P.setTimeout(draw, 85);
        searchToggle.classList.toggle('on', searchOpen || !!filterText);
      },
    });
    const searchRow = h('div', { style: 'display:none;width:100%;min-width:0;margin:7px 0 4px;box-sizing:border-box' }, search);
    const searchToggle = h('button', {
      class: 'scrmgr-b', style: 'flex:none;white-space:nowrap;font-size:11px;padding:5px 8px;line-height:18px', 'aria-expanded': 'false', title: '展开或收起关键词搜索',
      onclick: () => {
        searchOpen = !searchOpen;
        searchRow.style.display = searchOpen ? 'block' : 'none';
        searchToggle.textContent = searchOpen ? '▴ 收起' : '▾ 搜索';
        searchToggle.classList.toggle('on', searchOpen || !!filterText);
        searchToggle.setAttribute('aria-expanded', String(searchOpen));
      },
    }, '▾ 搜索');
    // 排序 = 字段 + 一个正序/倒序按钮
    const sortSel = h('select', { class: 'scrmgr-sel', style: 'margin:0', onchange: e => { field = e.target.value; draw(); } }, SORT_FIELDS.map(([v, t]) => h('option', { value: v, selected: v === field }, '排序：' + t)));
    const dirBtn = h('button', { class: 'scrmgr-b', title: '正序 / 倒序', onclick: () => { sdir = sdir === 'asc' ? 'desc' : 'asc'; paintDir(); draw(); } });
    const paintDir = () => { dirBtn.textContent = ''; dirBtn.append(h('i', { class: 'fa-solid ' + (sdir === 'asc' ? 'fa-arrow-down-1-9' : 'fa-arrow-up-9-1') }), h('span', {}, sdir === 'asc' ? ' 正序' : ' 倒序')); };
    paintDir();
    // 范围：收成一个按钮，点开才显示文件夹列表（文件夹再多也不会挤占列表视窗）
    const scopeLabel = () => !scope.size ? '整体' : [...scope].map(id => id === '' ? '根目录' : (trees.find(n => n.id === id)?.name || '')).join('、');
    const scopeBtn = h('button', { class: 'scrmgr-b scrmgr-scope', onclick: () => { chipsOpen = !chipsOpen; foldChips.classList.toggle('on', chipsOpen); paintScope(); } });
    const paintScope = () => { scopeBtn.textContent = ''; scopeBtn.append(h('span', { class: 'scrmgr-scope-t' }, '范围：' + scopeLabel()), h('i', { class: 'fa-solid fa-chevron-down scrmgr-chev2' + (chipsOpen ? ' up' : '') })); scopeBtn.classList.toggle('on', !!scope.size); };
    const foldChips = h('div', { class: 'scrmgr-fold' }, h('div', { class: 'scrmgr-fold-in' }, chips));
    const tools = h('div', { class: 'scrmgr-vtools' }, [sortSel, dirBtn, scopeBtn]);
    const items = () => {
      let L = all().map((x, i) => ({ ...x, i }));
      if (scope.size) L = L.filter(x => scope.has(x.f ? x.f.id : ''));
      if (filterText) L = L.filter(x => String(x.s.name || '').toLocaleLowerCase().includes(filterText));
      const sz = x => (x.s.content || '').length, sq = x => seq[x.s.id] || 0, nm = (a, b) => collator.compare(a.s.name || '', b.s.name || ''), en = x => x.s.enabled ? 1 : 0, k = sdir === 'desc' ? -1 : 1;
      const cmp = {
        native: (a, b) => k * (a.i - b.i), name: (a, b) => k * nm(a, b), import: (a, b) => k * (sq(a) - sq(b)), size: (a, b) => k * (sz(a) - sz(b)),
        en: (a, b) => (en(b) - en(a)) || k * (sq(a) - sq(b)), dis: (a, b) => (en(a) - en(b)) || k * (sq(a) - sq(b)),
      }[field];
      return L.sort((a, b) => cmp(a, b) || a.i - b.i);
    };
    const tog = id => { scope.has(id) ? scope.delete(id) : scope.add(id); draw(); };
    const drawChips = () => {
      chips.textContent = '';
      chips.append(h('button', { class: 'scrmgr-b' + (scope.size ? '' : ' on'), onclick: () => { scope.clear(); draw(); } }, '整体'), h('button', { class: 'scrmgr-b' + (scope.has('') ? ' on' : ''), onclick: () => tog('') }, '根目录'));
      trees.filter(n => n.type === 'folder').forEach(f => chips.append(h('button', { class: 'scrmgr-b' + (scope.has(f.id) ? ' on' : ''), onclick: () => tog(f.id) }, [fIcon(f), ` ${f.name} (${f.scripts.length})`])));
      paintScope();
    };
    const drawBar = () => {
      bar.textContent = ''; info.textContent = `${cur.length} 条 · 已选 ${sel.size}`;
      const moreBtn = btn('更多 ▾', () => { moreOpen = !moreOpen; extra.classList.toggle('on', moreOpen); moreBtn.classList.toggle('on', moreOpen); }, moreOpen ? 'on' : '');
      const main = h('div', { class: 'scrmgr-gr' }, [info, btn('全选', () => { cur.forEach(x => sel.add(x.s.id)); draw(); }), btn('删除', () => delIds(selIds()), 'dng'), moreBtn]);
      const extra = h('div', { class: 'scrmgr-fold' + (moreOpen ? ' on' : '') }, h('div', { class: 'scrmgr-fold-in' }, h('div', { class: 'scrmgr-gr' }, [
        btn('反选', () => { cur.forEach(x => sel.has(x.s.id) ? sel.delete(x.s.id) : sel.add(x.s.id)); draw(); }), btn('清除选择', () => { sel.clear(); draw(); }), btn('移动', dlgMove), btn('导出', exportSel), btn('撤销', doUndo)])));
      bar.append(main, extra);
    };
    const draw = () => {
      const st = list.scrollTop; list.textContent = ''; cur = items();
      if (!cur.length) list.append(h('div', { class: 'scrmgr-empty' }, filterText ? '没有找到匹配的脚本' : '当前范围没有脚本'));
      cur.forEach(x => list.append(vrowEl(x, { query: filterText, checked: sel.has(x.s.id), onCheck: v => { v ? sel.add(x.s.id) : sel.delete(x.s.id); drawBar(); }, onDel: () => delIds([x.s.id]) })));
      list.scrollTop = st; drawChips(); drawBar();
    };
    draw();
    modal(title, [note, searchRow, tools, foldChips, list, bar], [{ text: '关闭' }], {
      wide: true, tall: true, live: draw, headerAction: searchToggle, bodyClass: 'vbody',
      onClose: () => { P.clearTimeout(searchTimer); render(); },
    });
  }

  // ---------- 导入 ----------
  function parseImport(text, fname) {
    const out = [], isS = o => o && typeof o === 'object' && typeof o.content === 'string', isF = o => o && typeof o === 'object' && Array.isArray(o.scripts);
    const add = o => { if (isF(o)) out.push({ kind: 'folder', data: o }); else if (isS(o)) out.push({ kind: 'script', data: o }); };
    try { const j = JSON.parse(text); Array.isArray(j) ? j.forEach(add) : add(j); } catch { if (/\.js$/i.test(fname)) out.push({ kind: 'script', data: { name: fname.replace(/\.js$/i, ''), content: text } }); }
    return out;
  }
  function pickFiles() {
    // 防止系统文件选择器尚未返回时重复创建隐藏 input。
    if (filePickerActive) return;
    const inp = h('input', { type: 'file', multiple: true, accept: '.json,.js,application/json,text/javascript', style: 'display:none' });
    let focusTimer = 0;
    const finishPicker = () => {
      filePickerActive = false;
      P.clearTimeout(focusTimer);
      P.removeEventListener('focus', onPickerFocus);
      P.removeEventListener('pageshow', onPickerFocus);
      if (activeFilePickerInput === inp) activeFilePickerInput = null;
      if (activeFilePickerCleanup === finishPicker) activeFilePickerCleanup = null;
      inp.remove();
    };
    // 部分移动端取消文件选择时没有 change；回到页面焦点后作兜底清理。
    const onPickerFocus = () => {
      P.clearTimeout(focusTimer);
      focusTimer = P.setTimeout(() => {
        if (activeFilePickerInput === inp) finishPicker();
      }, 700);
    };
    inp.addEventListener('cancel', e => {
      // 不让文件选择器自己的 cancel 影响外层主 / 快捷 dialog。
      e.stopPropagation();
      finishPicker();
    });
    inp.addEventListener('change', async () => {
      const files = Array.from(inp.files || []);
      finishPicker();
      // 取消选择或没有选中文件：保持当前面板原样，不进入空导入流程。
      if (!files.length) return;
      const parsedByFile = new Array(files.length), bad = [];
      // 最多 4 路并发读取：避免串行等待，也避免一次性并发打开过多大文件。
      let cursor = 0;
      const workers = Array.from({ length: Math.min(4, files.length) }, async () => {
        while (true) {
          const index = cursor++; if (index >= files.length) break;
          const f = files[index];
          try { parsedByFile[index] = parseImport(await f.text(), f.name); }
          catch (e) { parsedByFile[index] = []; bad.push(f.name); }
        }
      });
      await Promise.all(workers);
      const items = [];
      files.forEach((f, index) => {
        const parsed = parsedByFile[index] || [];
        if (parsed.length) {
          // 逐项加入，避免超大数组展开时触发参数数量限制。
          for (const item of parsed) items.push({ ...item, file: f.name });
        } else if (!bad.includes(f.name)) bad.push(f.name);
      });
      if (!items.length) return toast('没有识别到可导入的脚本：' + bad.join('、'), true);
      dlgImport(items, bad);
    });
    activeFilePickerInput = inp;
    activeFilePickerCleanup = finishPicker;
    filePickerActive = true;
    P.addEventListener('focus', onPickerFocus);
    P.addEventListener('pageshow', onPickerFocus);
    // 关键：把隐藏 input 放在面板 dialog 外，避免文件选择器取消事件冒泡到外层 oncancel。
    D.body.append(inp);
    try { inp.click(); }
    catch (e) {
      finishPicker();
      toast('无法打开文件选择器：' + (e?.message || e), true);
    }
  }
  // ---------- 持久化名称索引库（只保存元数据，不保存脚本正文） ----------
  const indexFetcher = () => P.fetch ? P.fetch.bind(P) : fetch;
  // 酒馆的 CSRF 令牌：优先用酒馆上下文的请求头；取不到（或被拒）就向 /csrf-token 现取。
  let csrfToken = '';
  async function fetchCsrf() {
    try { const r = await indexFetcher()('/csrf-token', { credentials: 'same-origin', cache: 'no-store' }); if (r.ok) return (await r.json()).token || ''; } catch {}
    return '';
  }
  async function requestHeaders(extra = {}, forceFresh = false) {
    let h = {};
    if (!forceFresh) {
      try { const ctx = P.SillyTavern?.getContext?.(); if (typeof ctx?.getRequestHeaders === 'function') h = ctx.getRequestHeaders() || {}; } catch {}
      if (!h['X-CSRF-Token']) try { if (typeof P.getRequestHeaders === 'function') h = P.getRequestHeaders() || {}; } catch {}
    }
    if (!h['X-CSRF-Token']) {
      if (forceFresh || !csrfToken) csrfToken = await fetchCsrf();
      if (csrfToken) h = Object.assign({}, h, { 'X-CSRF-Token': csrfToken });
    }
    return Object.assign({}, h, extra);
  }
  async function apiPost(url, payload) {
    const send = async fresh => indexFetcher()(url, { method: 'POST', credentials: 'same-origin', headers: await requestHeaders({ 'Content-Type': 'application/json' }, fresh), body: JSON.stringify(payload) });
    let res = await send(false);
    if (res.status === 403) res = await send(true); // 令牌过期或缺失：现取一次再试
    return res;
  }
  function indexFetchUrl(url) {
    if (/^https?:\/\//i.test(url)) return url;
    const path = String(url || ('user/files/' + INDEX_FILE)).replace(/^\/+/, '');
    return '/' + path;
  }
  function _idbOpen() {
    return new Promise((resolve, reject) => {
      try {
        if (!P.indexedDB) return reject(new Error('IndexedDB 不可用'));
        const req = P.indexedDB.open(INDEX_IDB_NAME, 1);
        req.onupgradeneeded = () => { const db = req.result; if (!db.objectStoreNames.contains(INDEX_IDB_STORE)) db.createObjectStore(INDEX_IDB_STORE); };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error || new Error('IndexedDB 打开失败'));
      } catch (e) { reject(e); }
    });
  }
  async function _idbGet(key = INDEX_IDB_KEY) {
    const db = await _idbOpen();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(INDEX_IDB_STORE, 'readonly');
      const req = tx.objectStore(INDEX_IDB_STORE).get(key);
      req.onsuccess = () => resolve(req.result ?? null);
      req.onerror = () => reject(req.error);
      tx.oncomplete = () => { try { db.close(); } catch {} };
    });
  }
  async function _idbSet(val, key = INDEX_IDB_KEY) {
    const db = await _idbOpen();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(INDEX_IDB_STORE, 'readwrite');
      tx.objectStore(INDEX_IDB_STORE).put(val, key);
      tx.oncomplete = () => { try { db.close(); } catch {} resolve(true); };
      tx.onerror = () => reject(tx.error);
    });
  }
  async function _idbDel(key = INDEX_IDB_KEY) {
    const db = await _idbOpen();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(INDEX_IDB_STORE, 'readwrite');
      tx.objectStore(INDEX_IDB_STORE).delete(key);
      tx.oncomplete = () => { try { db.close(); } catch {} resolve(true); };
      tx.onerror = () => reject(tx.error);
    });
  }
  function encodeBase64Bytes(bytes) {
    let binary = '';
    for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    return P.btoa(binary);
  }
  function encodeBase64Utf8(value) { return encodeBase64Bytes(new P.TextEncoder().encode(value)); }
  async function _packIndexJson(str) {
    const raw = new P.TextEncoder().encode(str);
    if (typeof P.CompressionStream === 'function') {
      try {
        const cs = new P.CompressionStream('gzip');
        const w = cs.writable.getWriter();
        w.write(raw); w.close();
        const buf = await new P.Response(cs.readable).arrayBuffer();
        return { bytes: new Uint8Array(buf), gz: true };
      } catch {}
    }
    return { bytes: raw, gz: false };
  }
  async function _unpackIndexResponse(res) {
    const buf = new Uint8Array(await res.arrayBuffer());
    if (buf.length >= 2 && buf[0] === 0x1f && buf[1] === 0x8b && typeof P.DecompressionStream === 'function') {
      const ds = new P.DecompressionStream('gzip');
      const w = ds.writable.getWriter();
      w.write(buf); w.close();
      const text = await new P.Response(ds.readable).text();
      return JSON.parse(text);
    }
    return JSON.parse(new P.TextDecoder().decode(buf));
  }
  function _normalizeDiskData(data) {
    if (!data || typeof data !== 'object' || !data.scopes || typeof data.scopes !== 'object') return null;
    if (data.schema !== INDEX_SCHEMA && data.schema !== 1) return null;
    return { schema: INDEX_SCHEMA, scopes: data.scopes };
  }
  function _indexByteSize() {
    try { return new P.TextEncoder().encode(JSON.stringify(indexDiskData)).length; } catch { return 0; }
  }
  async function _readIndexFromServer() {
    const candidates = [...new Set([indexDiskUrl, '/user/files/' + INDEX_FILE_GZ, '/user/files/' + INDEX_FILE].filter(Boolean))];
    for (const url of candidates) {
      try {
        const res = await indexFetcher()(indexFetchUrl(url), { method: 'GET', credentials: 'same-origin', cache: 'no-store' });
        if (!res.ok) continue;
        const raw = await _unpackIndexResponse(res);
        const norm = _normalizeDiskData(raw);
        if (norm) { indexDiskUrl = url; jset(K.indexUrl, url); return norm; }
      } catch {}
    }
    return null;
  }
  async function ensureIndexDiskLoaded() {
    if (indexDiskReady) return indexDiskData;
    if (indexDiskPromise) return indexDiskPromise;
    indexDiskPromise = (async () => {
      try {
        if (S.indexStore === 'idb') {
          const idbRaw = await _idbGet().catch(() => null);
          const idbData = _normalizeDiskData(idbRaw);
          if (idbData) {
            indexDiskData = idbData; indexDiskStatus = '已读取浏览器 IndexedDB 索引';
            indexDiskReady = true; return indexDiskData;
          }
          // 首次切到 IndexedDB：若后端已有旧索引则顺手读一次，之后只写本地
          const srv = await _readIndexFromServer();
          if (srv) {
            indexDiskData = srv; indexDiskStatus = '已从用户文件读取并就绪（待写入 IndexedDB）';
            indexDiskReady = true; return indexDiskData;
          }
        } else {
          const srv = await _readIndexFromServer();
          if (srv) {
            indexDiskData = srv; indexDiskStatus = '已读取用户文件索引';
            indexDiskReady = true; return indexDiskData;
          }
          const idbRaw = await _idbGet().catch(() => null);
          const idbData = _normalizeDiskData(idbRaw);
          if (idbData) {
            indexDiskData = idbData; indexDiskStatus = '已从 IndexedDB 读取并就绪（待写入用户文件）';
            indexDiskReady = true; return indexDiskData;
          }
        }
      } catch {}
      indexDiskData = { schema: INDEX_SCHEMA, scopes: {} }; indexDiskReady = true;
      indexDiskStatus = S.indexStore === 'idb' ? '尚无本地索引，将在首次载入完成后创建' : '尚无磁盘索引，将在首次载入完成后创建';
      return indexDiskData;
    })().finally(() => { indexDiskPromise = null; });
    return indexDiskPromise;
  }
  let _lastPackedBytes = 0;
  async function writeIndexDisk() {
    await ensureIndexDiskLoaded();
    indexDiskData.schema = INDEX_SCHEMA;
    // 剔除旧 schema v1 中冗余的 cores 字段，确保落盘始终为精简 v2
    for (const k of Object.keys(indexDiskData.scopes || {})) {
      const sc = indexDiskData.scopes[k];
      if (sc && sc.cores) delete sc.cores;
    }
    const body = JSON.stringify(indexDiskData);
    if (S.indexStore === 'idb') {
      await _idbSet(indexDiskData);
      _lastPackedBytes = new P.TextEncoder().encode(body).length;
      indexDiskStatus = `已保存到浏览器 IndexedDB（${(_lastPackedBytes / 1024).toFixed(1)} KB）`;
      indexLastSaved = Date.now();
      return true;
    }
    const packed = await _packIndexJson(body);
    _lastPackedBytes = packed.bytes.length;
    const fname = packed.gz ? INDEX_FILE_GZ : INDEX_FILE;
    const res = await apiPost('/api/files/upload', { name: fname, data: encodeBase64Bytes(packed.bytes) });
    if (!res.ok) throw new Error(`索引文件写入失败（HTTP ${res.status}）`);
    const result = await res.json();
    if (result?.path) { indexDiskUrl = result.path; jset(K.indexUrl, result.path); }
    indexDiskStatus = `已保存到用户文件（${packed.gz ? 'gzip ' : ''}${(_lastPackedBytes / 1024).toFixed(1)} KB）`;
    indexLastSaved = Date.now();
    return true;
  }
  function scheduleIndexDiskWrite() {
    clearTimeout(indexWriteTimer);
    indexWriteTimer = P.setTimeout(() => {
      indexWritePromise = indexWritePromise.then(writeIndexDisk).catch(e => { indexDiskStatus = '持久化不可用，已回退内存索引'; console.warn('[脚本管理器] 索引库写入失败', e); });
    }, 900);
  }
  function serializePersistentIndex(index) {
    // v2 紧凑数组格式：[id, rn, nn, folderId, rootIndex, itemIndex]；不再落盘可现场重算的 cores / 2-gram
    const records = [];
    for (const ref of index.byId.values()) {
      const live = treeIndex.get(ref.id); if (!live || live.isFolder) continue;
      records.push([ref.id, ref.rn, ref.nn, live.folder?.id || '', live.rootIndex, live.idx]);
    }
    return { schema: INDEX_SCHEMA, scope: S.scope, fingerprint: treeIndexFingerprint, savedAt: Date.now(), count: records.length, records };
  }
  function restorePersistentNameIndex() {
    const record = indexDiskData?.scopes?.[S.scope];
    if (!record || (record.schema !== INDEX_SCHEMA && record.schema !== 1) || record.scope !== S.scope || record.fingerprint !== treeIndexFingerprint || !Array.isArray(record.records) || !Number.isInteger(record.count) || record.count !== record.records.length) return null;
    const exactIndex = new Map(), coreIndex = new Map(), gramIndex = new Map(), byId = new Map();
    for (const rec of record.records) {
      const isArr = Array.isArray(rec);
      const id = isArr ? rec[0] : rec?.id;
      const rn = isArr ? rec[1] : rec?.rn;
      const nn = isArr ? rec[2] : rec?.nn;
      const folderId = isArr ? (rec[3] || '') : (rec?.folderId || '');
      const rootIndex = isArr ? rec[4] : rec?.rootIndex;
      const itemIndex = isArr ? rec[5] : rec?.itemIndex;
      const loc = treeIndex.get(id);
      if (!rec || !loc || loc.isFolder || rawName(loc.node) !== rn || normName(loc.node.name) !== nn || (loc.folder?.id || '') !== folderId || loc.rootIndex !== rootIndex || loc.idx !== itemIndex) return null;
      const ref = { id, s: loc.node, f: loc.folder, list: loc.list, rn, nn };
      byId.set(id, ref);
      let arr = exactIndex.get(rn); if (!arr) exactIndex.set(rn, arr = []); arr.push(ref);
      if (nn && nn.length >= 2) {
        let meta = coreIndex.get(nn);
        if (!meta) coreIndex.set(nn, meta = { s: nn, g: bigrams(nn), entries: [] });
        meta.entries.push(ref);
      }
    }
    // 不只依赖树指纹：反向确认当前树里的每个有名称脚本都在持久化索引中，避免旧缓存漏收新节点。
    let liveNamedCount = 0;
    for (const [id, loc] of treeIndex) {
      if (loc.isFolder || !rawName(loc.node)) continue;
      liveNamedCount++;
      if (!byId.has(id)) return null;
    }
    if (byId.size !== record.count || liveNamedCount !== record.count) return null;
    for (const meta of coreIndex.values()) for (const gram of meta.g.keys()) {
      let arr = gramIndex.get(gram); if (!arr) gramIndex.set(gram, arr = []); arr.push(meta);
    }
    importNameIndexCache = { epoch: importNameIndexEpoch, exactIndex, coreIndex, gramIndex, byId, fromDisk: true };
    indexDiskStatus = S.indexStore === 'idb' ? '已复用 IndexedDB 索引' : '已复用用户文件索引';
    return importNameIndexCache;
  }
  function persistCurrentNameIndex(index) {
    try {
      const record = serializePersistentIndex(index);
      if (!record.fingerprint) return;
      indexDiskData.scopes[S.scope] = record;
      indexDiskStatus = '索引已更新，等待写入'; scheduleIndexDiskWrite();
    } catch (e) { indexDiskStatus = '持久化不可用，使用内存索引'; console.warn('[脚本管理器] 索引序列化失败', e); }
  }
  // 脚本新增、删除、移动、重命名后统一延迟刷新；不阻塞操作。删除快路径只在这里补算一次指纹/Map。
  function schedulePersistentIndexRefresh(delay = 650) {
    clearTimeout(indexRefreshTimer);
    const generation = ++indexRefreshGeneration, scope = S.scope, epoch = importNameIndexEpoch;
    indexRefreshTimer = P.setTimeout(async () => {
      try {
        await ensureIndexDiskLoaded();
        if (generation !== indexRefreshGeneration || scope !== S.scope || epoch !== importNameIndexEpoch) return;
        if (!treeIndexFingerprint) rebuildTreeIndex(trees, false, false);
        if (generation !== indexRefreshGeneration || scope !== S.scope || epoch !== importNameIndexEpoch) return;
        const index = importNameIndexCache?.epoch === importNameIndexEpoch ? importNameIndexCache : getImportNameIndex();
        if (index?.byId) persistCurrentNameIndex(index);
      } catch (e) { indexDiskStatus = '索引更新失败，当前使用内存索引'; console.warn('[脚本管理器] 索引更新失败', e); }
    }, delay);
  }
  async function rebuildPersistentIndex(onProgress = () => {}) {
    await ensureIndexDiskLoaded();
    delete indexDiskData.scopes[S.scope];
    importNameIndexEpoch++; importNameIndexCache = null;
    const index = await getImportNameIndexAsync(() => false, onProgress);
    if (!index) throw new Error('索引建立未完成');
    clearTimeout(indexWriteTimer); indexWriteTimer = null;
    indexDiskData.scopes[S.scope] = serializePersistentIndex(index);
    await indexWritePromise;
    await writeIndexDisk();
    return index;
  }
  async function clearPersistentIndex() {
    await ensureIndexDiskLoaded();
    clearTimeout(indexWriteTimer); indexWriteTimer = null;
    await indexWritePromise;
    delete indexDiskData.scopes[S.scope];
    try {
      const remaining = Object.keys(indexDiskData.scopes || {}).length;
      if (remaining) {
        await writeIndexDisk();
      } else if (S.indexStore === 'idb') {
        await _idbDel().catch(() => {});
      } else if (indexDiskUrl) {
        const path = String(indexDiskUrl).replace(/^\//, '');
        const res = await apiPost('/api/files/delete', { path });
        if (!res.ok && res.status !== 404) throw new Error(`删除索引文件失败（HTTP ${res.status}）`);
        jdel(K.indexUrl); indexDiskUrl = '';
      }
      indexDiskStatus = '已清除当前范围索引';
      importNameIndexCache = null; return true;
    } catch (e) { indexDiskStatus = '索引清理失败'; throw e; }
  }

  // 当前脚本树快照只建立一次名称索引；重复打开导入预览时直接复用。
  // 树通过 commit/load 换引用后缓存自然失效，不在普通渲染/操作中做额外扫描。
  function getImportNameIndex() {
    if (importNameIndexCache && importNameIndexCache.epoch === importNameIndexEpoch) return importNameIndexCache;
    if (indexDiskReady) { const restored = restorePersistentNameIndex(); if (restored) return restored; }
    const exactIndex = new Map(), coreIndex = new Map(), gramIndex = new Map(), byId = new Map();
    const addExisting = (script, folder, list) => {
      const rn = rawName(script); if (!rn) return;
      const ref = { id: script.id, s: script, f: folder, list, rn, nn: normName(script.name) };
      byId.set(script.id, ref);
      let exact = exactIndex.get(rn); if (!exact) exactIndex.set(rn, exact = []); exact.push(ref);
      if (!ref.nn || ref.nn.length < 2) return;
      let meta = coreIndex.get(ref.nn);
      if (!meta) coreIndex.set(ref.nn, meta = { s: ref.nn, g: bigrams(ref.nn), entries: [] });
      meta.entries.push(ref);
    };
    for (const node of trees) {
      if (node.type === 'folder') node.scripts.forEach(script => addExisting(script, node, node.scripts));
      else addExisting(node, null, trees);
    }
    for (const meta of coreIndex.values()) for (const gram of meta.g.keys()) {
      let arr = gramIndex.get(gram); if (!arr) gramIndex.set(gram, arr = []);
      arr.push(meta);
    }
    importNameIndexCache = { epoch: importNameIndexEpoch, exactIndex, coreIndex, gramIndex, byId, fromDisk: false };
    const built = importNameIndexCache;
    if (indexDiskReady) persistCurrentNameIndex(built);
    else ensureIndexDiskLoaded().then(() => { if (importNameIndexCache === built && built.epoch === importNameIndexEpoch) { if (!restorePersistentNameIndex()) persistCurrentNameIndex(built); } }).catch(() => {});
    return built;
  }

  async function getImportNameIndexAsync(shouldCancel = () => false, onProgress = () => {}) {
    if (importNameIndexCache && importNameIndexCache.epoch === importNameIndexEpoch) return importNameIndexCache;
    if (!indexDiskReady) {
      // 酒馆后端响应慢时不等远程索引文件超过 350ms；内存直接按名称建索引只需数毫秒
      const waitMs = S.indexStore === 'idb' ? 800 : 350;
      await Promise.race([ensureIndexDiskLoaded().catch(() => {}), new Promise(r => setTimeout(r, waitMs))]);
    }
    if (indexDiskReady) { const restored = restorePersistentNameIndex(); if (restored) return restored; }
    const exactIndex = new Map(), coreIndex = new Map(), gramIndex = new Map(), byId = new Map();
    const addExisting = (script, folder, list) => {
      const rn = rawName(script); if (!rn) return;
      const ref = { id: script.id, s: script, f: folder, list, rn, nn: normName(script.name) };
      byId.set(script.id, ref);
      let exact = exactIndex.get(rn); if (!exact) exactIndex.set(rn, exact = []); exact.push(ref);
      if (!ref.nn || ref.nn.length < 2) return;
      let meta = coreIndex.get(ref.nn);
      if (!meta) coreIndex.set(ref.nn, meta = { s: ref.nn, g: bigrams(ref.nn), entries: [] });
      meta.entries.push(ref);
    };
    let work = 0, total = 0;
    for (const node of trees) {
      if (node.type === 'folder') {
        for (const script of node.scripts) {
          addExisting(script, node, node.scripts); total++;
          if (++work >= 2500) { work = 0; onProgress(`正在建立名称索引… ${total} 个`); await dupYield(); if (shouldCancel()) return null; }
        }
      } else { addExisting(node, null, trees); total++; if (++work >= 2500) { work = 0; onProgress(`正在建立名称索引… ${total} 个`); await dupYield(); if (shouldCancel()) return null; } }
    }
    work = 0;
    for (const meta of coreIndex.values()) for (const gram of meta.g.keys()) {
      let arr = gramIndex.get(gram); if (!arr) gramIndex.set(gram, arr = []);
      arr.push(meta);
      if (++work >= 6000) { work = 0; await dupYield(); if (shouldCancel()) return null; }
    }
    if (shouldCancel()) return null;
    importNameIndexCache = { epoch: importNameIndexEpoch, exactIndex, coreIndex, gramIndex, byId, fromDisk: false };
    persistCurrentNameIndex(importNameIndexCache);
    return importNameIndexCache;
  }

  // 同时收集：完全同名、去除格式/版本标记后同族、普通相似名称。
  // 同族识别覆盖前缀/后缀、[] / 【】 / ()、v5.5 / 5.5 等常见个人命名习惯。
  function analyzeImportConflicts(items, providedIndex = null) {
    const index = providedIndex || getImportNameIndex(), incoming = new Map();
    const addIncoming = script => {
      if (!script || typeof script !== 'object') return;
      const key = rawName(script); if (!key || incoming.has(key)) return;
      const nn = normName(script.name), exact = (index.exactIndex.get(key) || []).filter(e => e.id !== SELF);
      const exactIds = new Set(exact.map(e => e.id));
      const familyMap = new Map(), nearMap = new Map();
      if (nn.length >= 2) {
        // 核心名称相同：视为格式/版本同族，而不是普通模糊相似。
        for (const e of (index.coreIndex.get(nn)?.entries || [])) {
          if (e.rn === key || exactIds.has(e.id) || e.id === SELF) continue;
          const codeSame = importContentSame(script, e.s);
          familyMap.set(e.id, { ...e, score: 1, matchKind: 'family', codeSame, autoSafe: (safeFormatName(script.name) && safeFormatName(e.s.name)) || codeSame });
        }
        // 倒排 bigram 只比较共享片段的唯一核心名称，避免全量两两比较。
        if (nn.length >= 2) {
          const q = { s: nn, g: bigrams(nn) }, candidates = new Set();
          for (const gram of q.g.keys()) for (const meta of (index.gramIndex.get(gram) || [])) candidates.add(meta);
          for (const meta of candidates) {
            if (meta.s === nn) continue;
            const score = dice(q, meta);
            const contains = Math.min(nn.length, meta.s.length) >= 4 && (nn.includes(meta.s) || meta.s.includes(nn));
            if (score < 0.72 && !contains) continue;
            const actualScore = Math.max(score, contains ? 0.72 : 0);
            for (const e of meta.entries) {
              if (e.rn === key || exactIds.has(e.id) || familyMap.has(e.id) || e.id === SELF) continue;
              nearMap.set(e.id, { ...e, score: actualScore, matchKind: 'near', codeSame: importContentSame(script, e.s) });
            }
          }
        }
      }
      const exactCandidates = exact.map(e => ({ ...e, matchKind: 'exact', codeSame: importContentSame(script, e.s) }));
      const familyCandidates = [...familyMap.values()], nearCandidates = [...nearMap.values()];
      // 小候选集才做代码 token 相似度；脚本库很大或候选过多时自动跳过，避免拖慢导入。
      if (exactCandidates.length + familyCandidates.length + nearCandidates.length <= 6) {
        for (const c of [...exactCandidates, ...familyCandidates, ...nearCandidates]) {
          if (!c.codeSame) c.codeScore = importCodeSimilarity(script, c.s);
        }
      }
      const sortCandidates = arr => arr.sort((a, b) => Number(!!b.codeSame) - Number(!!a.codeSame) || ((b.codeScore || 0) - (a.codeScore || 0)) || ((b.score || 0) - (a.score || 0)) || ((seq[b.id] || 0) - (seq[a.id] || 0)));
      incoming.set(key, {
        key, name: String(script.name || '未命名脚本'), identity: nn || key,
        exact: sortCandidates(exactCandidates), family: sortCandidates(familyCandidates), near: sortCandidates(nearCandidates), nearTotal: nearMap.size
      });
    };
    for (const item of items) {
      if (item.kind === 'script') addIncoming(item.data);
      else if (item.kind === 'folder') for (const script of (item.data.scripts || [])) addIncoming(script);
    }
    return incoming;
  }
  async function analyzeImportConflictsAsync(items, shouldCancel = () => false, onProgress = () => {}) {
    const index = await getImportNameIndexAsync(shouldCancel, onProgress); if (!index) return null;
    const incoming = new Map(), seen = new Set(), batch = [];
    let done = 0, total = items.reduce((n, item) => n + (item.kind === 'script' ? 1 : (item.data.scripts || []).length), 0);
    const flushBatch = () => {
      if (!batch.length) return;
      const part = analyzeImportConflicts(batch.splice(0), index);
      for (const [key, value] of part) incoming.set(key, value);
    };
    for (const item of items) {
      const scripts = item.kind === 'script' ? [item.data] : item.kind === 'folder' ? (item.data.scripts || []) : [];
      for (const script of scripts) {
        const key = rawName(script || {});
        if (key && !seen.has(key)) { seen.add(key); batch.push({ kind: 'script', data: script }); }
        done++;
        if (batch.length >= 8) {
          flushBatch(); onProgress(`正在分析导入名称… ${done}/${total}`); await dupYield(); if (shouldCancel()) return null;
        }
      }
    }
    flushBatch();
    return incoming;
  }
  const importCandidateLabel = c => {
    const kind = c.matchKind === 'family' ? '格式 / 版本匹配' : c.matchKind === 'near' ? '名称相似' : '完全同名';
    return `#${seq[c.id] || '?'} · ${c.s.name || '(未命名)'} · ${c.f ? '文件夹 ' + c.f.name : '根目录'} · ${kind}${Number.isFinite(c.score) && c.matchKind === 'near' ? ` ${Math.round(c.score * 100)}%` : ''}${c.codeSame ? ' · 代码完全一致' : Number.isFinite(c.codeScore) ? ` · 代码相似 ${Math.round(c.codeScore * 100)}%` : ''}`;
  };

  function dlgImport(items, bad, restore = null) {
    const dest = h('select', { class: 'scrmgr-sel' }, [h('option', { value: '' }, '根目录'), ...trees.filter(t => t.type === 'folder').map(f => h('option', { value: f.id }, '文件夹 ' + f.name))]);
    const pol = h('select', { class: 'scrmgr-sel' }, [['both', '保留两者（允许重复导入）'], ['skip', '跳过完全同名'], ['replaceAll', '覆盖匹配项（自动替换全部同名/同族）'], ['replace', '逐项处理重复（可选替换 / 跳过 / 保留）']].map(([v, t]) => h('option', { value: v }, t)));
    const placement = h('select', { class: 'scrmgr-sel' }, [['inPlace', '原位替换（保留原文件夹和位置）'], ['toDest', '删除旧项后导入到根目录下方']].map(([v, t]) => h('option', { value: v }, t)));
    const placementWrap = h('div', { style: 'display:none' }, [lbl('覆盖后的放置方式'), placement]);
    pol.addEventListener('change', () => { placementWrap.style.display = (pol.value === 'replace' || pol.value === 'replaceAll') ? '' : 'none'; });
    const enableMode = h('select', { class: 'scrmgr-sel' }, [['off', '全部关闭（默认）'], ['all', '全部启用'], ['pick', '自选启用（勾选要启用的项）']].map(([v, t]) => h('option', { value: v }, t)));
    if (restore) {
      if (restore.dest != null) dest.value = restore.dest;
      if (restore.pol) pol.value = restore.pol;
      if (restore.placement) placement.value = restore.placement;
      if (restore.enableMode) enableMode.value = restore.enableMode;
      placementWrap.style.display = (pol.value === 'replace' || pol.value === 'replaceAll') ? '' : 'none';
    }
    const pickedEnable = new Set(), pickChecks = [];
    const pickBar = h('div', { class: 'scrmgr-gr', style: 'display:none;margin:4px 0' }, [
      btn('全选启用', () => { items.forEach(it => (it.kind === 'script' ? [it.data] : (it.data.scripts || [])).forEach(s => pickedEnable.add(s))); pickChecks.forEach(x => { x.ck.checked = true; x.ck.indeterminate = false; }); updPickCount(); }),
      btn('全部关闭', () => { pickedEnable.clear(); pickChecks.forEach(x => { x.ck.checked = false; x.ck.indeterminate = false; }); updPickCount(); }),
      btn('反选', () => { pickChecks.forEach(x => { const allOn = x.scripts.length && x.scripts.every(s => pickedEnable.has(s)); x.scripts.forEach(s => allOn ? pickedEnable.delete(s) : pickedEnable.add(s)); x.ck.checked = !allOn; x.ck.indeterminate = false; }); updPickCount(); }),
    ]);
    const pickCount = h('span', { class: 'scrmgr-meta' }, '');
    pickBar.append(pickCount);
    const updPickCount = () => { pickCount.textContent = `已选启用 ${pickedEnable.size} 个`; };
    const syncPickUI = () => {
      const show = enableMode.value === 'pick';
      pickBar.style.display = show ? 'flex' : 'none';
      pickChecks.forEach(x => { x.ck.style.display = show ? '' : 'none'; });
      if (show) updPickCount();
    };
    enableMode.addEventListener('change', syncPickUI);
    const enabledOption = h('div', {}, [lbl('导入后启用'), enableMode, pickBar]);
    const previewLimit = 80, list = h('div', { class: 'scrmgr-vlist' });
    const rows = [];
    const makeRow = (kind, name, detail, sourceNames = null, scripts = []) => {
      const tag = h('span', { class: 'scrmgr-bd w', style: 'display:none' }, '');
      const ck = h('input', { type: 'checkbox', class: 'scrmgr-ck', checked: false, style: 'display:none', title: '导入后启用', onchange: e => {
        scripts.forEach(s => e.target.checked ? pickedEnable.add(s) : pickedEnable.delete(s));
        updPickCount();
      } });
      if (scripts.length) pickChecks.push({ ck, scripts });
      rows.push({ kind, name, sourceNames: sourceNames || [name], badge: tag });
      return h('div', { class: 'scrmgr-gi' }, [ck, h('span', { class: 'scrmgr-bd' }, kind), h('span', { style: 'flex:1;min-width:0;word-break:break-all' }, detail || name), tag]);
    };
    items.slice(0, previewLimit).forEach(it => {
      const nm = it.data.name || it.file;
      if (it.kind === 'script') list.append(makeRow('脚本', nm, nm, null, [it.data]));
      else list.append(makeRow('文件夹', nm, `${nm}（${(it.data.scripts || []).length} 个）`, (it.data.scripts || []).map(v => v?.name || ''), it.data.scripts || []));
    });
    if (items.length > previewLimit) list.append(h('div', { class: 'scrmgr-meta' }, `预览仅显示前 ${previewLimit} 项，其余 ${items.length - previewLimit} 项仍会正常导入`));
    const summary = h('div', { class: 'scrmgr-meta', style: 'line-height:1.7;margin:4px 0 8px' }, '正在准备名称索引…');
    const status = h('div', { class: 'scrmgr-meta', style: 'margin:4px 0' }, '正在建立索引…');
    const getEnableArg = () => enableMode.value === 'all' ? 'all' : enableMode.value === 'pick' ? pickedEnable : 'off';
    let analysis = null, ready = false, cancelled = false;
    const dialog = modal(`导入 ${items.length} 项`, [list, summary, status, bad.length > 0 && h('div', { class: 'scrmgr-meta' }, '未识别：' + bad.join('、')), lbl('导入位置'), dest, lbl('遇到同名 / 格式版本匹配'), pol, placementWrap, enabledOption], [
      { text: '取消' },
      { text: '导入', cls: 'pri', fn: () => {
        if (!ready || !analysis) { toast('名称分析尚未完成，请稍等片刻', true); return false; }
        const enArg = getEnableArg();
        if (pol.value === 'replaceAll') {
          // 旧版自动覆盖逻辑：唯一完全同名 / 安全同族项直接替换，仅多目标、相似项或未知括号标签时弹窗确认。
          const needsReview = [...analysis.values()].some(g => {
            const primary = g.exact.filter(c => c.id !== SELF).length + g.family.filter(c => c.id !== SELF).length;
            const similar = g.near.filter(c => c.id !== SELF).length;
            return primary > 1 || similar > 0 || g.family.some(c => !c.autoSafe);
          });
          if (needsReview) { const snap = { dest: dest.value, pol: pol.value, placement: placement.value, enableMode: enableMode.value, pickedEnable: new Set(pickedEnable) }; dialog.close(); dlgResolveImport(items, dest.value, analysis, placement.value, enArg, () => dlgImport(items, bad, snap)); return; }
          const auto = new Map();
          for (const g of analysis.values()) {
            const exact = g.exact.filter(c => c.id !== SELF), family = g.family.filter(c => c.id !== SELF);
            if (exact.length === 1 && !family.length && !g.near.length) auto.set(g.key, { action: 'replace', targetId: exact[0].id, mode: 'one' });
            else if (!exact.length && family.length === 1 && family[0].autoSafe && !g.near.length) auto.set(g.key, { action: 'replace', targetId: family[0].id, mode: 'one' });
          }
          doImport(items, dest.value, 'replace', auto, placement.value, enArg); return;
        }
        if (pol.value === 'replace') {
          const hasAnyConflict = [...analysis.values()].some(g =>
            g.exact.some(c => c.id !== SELF) || g.family.some(c => c.id !== SELF) || g.near.some(c => c.id !== SELF)
          );
          if (hasAnyConflict) { const snap = { dest: dest.value, pol: pol.value, placement: placement.value, enableMode: enableMode.value, pickedEnable: new Set(pickedEnable) }; dialog.close(); dlgResolveImport(items, dest.value, analysis, placement.value, enArg, () => dlgImport(items, bad, snap)); return; }
          doImport(items, dest.value, pol.value, new Map(), placement.value, enArg); return;
        }
        doImport(items, dest.value, pol.value, new Map(), placement.value, enArg);
      } },
    ], { wide: true, tall: true, onClose: () => { cancelled = true; } });

    analyzeImportConflictsAsync(items, () => cancelled || !dialog.box.isConnected, text => { if (!cancelled) status.textContent = text; })
      .then(result => {
        if (!result || cancelled || !dialog.box.isConnected) return;
        analysis = result; ready = true;
        rows.forEach(row => {
          const counts = { exact: 0, family: 0, near: 0 };
          for (const name of row.sourceNames) {
            const g = analysis.get(rawName({ name })); if (!g) continue;
            if (g.exact.length) counts.exact++;
            if (g.family.length) counts.family++;
            if (g.near.length) counts.near++;
          }
          const bits = [];
          if (counts.exact) bits.push(`同名 ${counts.exact}`);
          if (counts.family) bits.push(`格式/版本 ${counts.family}`);
          if (counts.near) bits.push(`相似 ${counts.near}`);
          if (bits.length) { row.badge.textContent = bits.join(' · '); row.badge.style.display = ''; }
        });
        let exactN = 0, sameCodeN = 0, diffCodeN = 0, familyN = 0, nearN = 0, multiN = 0;
        for (const g of analysis.values()) {
          const ex = g.exact.filter(c => c.id !== SELF);
          if (ex.length) {
            exactN++;
            if (ex.some(c => c.codeSame)) sameCodeN++; else diffCodeN++;
          }
          if (g.family.length) familyN++;
          if (g.near.length) nearN++;
          if (g.exact.length + g.family.length > 1) multiN++;
        }
        summary.textContent = `即时检查：${exactN} 个同名${exactN ? `（${sameCodeN} 个代码相同，${diffCodeN} 个内容不同）` : ''}，${familyN} 个格式/版本同族${multiN ? `，其中 ${multiN} 个有多个目标` : ''}${nearN ? `；另有 ${nearN} 个普通相似候选` : ''}。`;
        status.textContent = `名称分析完成：${analysis.size} 个不同名称。现在可以继续导入。`;
      })
      .catch(error => { if (!cancelled && dialog.box.isConnected) { status.textContent = '名称分析失败：' + (error?.message || error); toast('导入预览分析失败', true); } });
  }
  // 多个完全同名 / 格式/版本同族脚本时，用户明确选择保留位置；“全部合并”最终只留下一个。
  // 普通相似名称也可选作覆盖目标，但不会被自动覆盖，也不会被默认纳入批量清理。
  function dlgResolveImport(items, destId, analysis, replacePlacement = 'inPlace', importEnabled = false, reopenImport = null) {
    const body = h('div', { class: 'scrmgr-vlist' });
    const countBar = h('div', { class: 'scrmgr-meta', style: 'margin-top:6px' }, '');
    const resolutions = new Map(), controllers = []; let section = 0;
    const updCount = () => {
      let rep = 0, repTargets = 0, skip = 0, keep = 0;
      for (const s of resolutions.values()) {
        if (s.action === 'skip') skip++;
        else if (s.action === 'keep' || s.noReplace || !s.targetIds?.length) keep++;
        else { rep++; repTargets += s.targetIds.length; }
      }
      const extra = repTargets > rep ? `（共覆盖 ${repTargets} 个目标）` : '';
      countBar.textContent = `当前方案：替换 ${rep} 项${extra} · 跳过 ${skip} 项 · 新增保留 ${keep} 项`;
    };
    for (const g of analysis.values()) {
      const exact = g.exact.filter(c => c.id !== SELF);
      const family = g.family.filter(c => c.id !== SELF);
      const similar = g.near.filter(c => c.id !== SELF);
      const primary = [...exact, ...family];
      if (!primary.length && !similar.length) continue;
      const primaryIdSet = new Set(primary.map(c => c.id));
      const isCodeSame = primary.some(c => c.codeSame);
      const defaultAction = exact.length ? (isCodeSame ? 'skip' : 'replace') : (family.length ? (isCodeSame ? 'skip' : 'replace') : 'skip');
      const initTargets = defaultAction === 'replace' && primary[0]?.id != null ? [primary[0].id] : [];
      const candidateLabelMap = new Map();
      const state = {
        action: defaultAction,
        targetIds: initTargets,
        targetId: initTargets[0] ?? null,
        keepId: initTargets[0] ?? null,
        targetKind: defaultAction === 'replace' && primary.length ? 'primary' : 'none',
        noReplace: defaultAction !== 'replace',
        mode: 'one',
        mergeIds: primary.map(c => c.id).filter(id => id != null),
        isCodeSame,
        hasPrimary: primary.length > 0,
      };
      const groupId = 'tmimp' + section++;
      let modeOneInput = null, modeAllInput = null, skipRadio = null, keepRadio = null;
      const targetChecks = new Map();
      const keepPosSel = h('select', { class: 'scrmgr-sel', onchange: e => {
        const picked = e.target.value;
        if (picked && state.targetIds.includes(picked)) {
          state.keepId = picked;
          state.targetId = picked;
        }
      } });
      const keepPosWrap = h('div', { style: 'display:none;margin-top:6px' }, [
        h('div', { class: 'scrmgr-meta', style: 'margin-bottom:4px' }, replacePlacement === 'toDest' ? '已选「导入到根目录下方」，所有勾选目标删除后新脚本统一放到根目录。' : '保留位置（多选覆盖时，新脚本放在哪个旧脚本的位置）：'),
        replacePlacement === 'toDest' ? null : keepPosSel,
      ]);
      const syncKeepPosUI = () => {
        const multi = state.action === 'replace' && state.targetIds.length > 1;
        keepPosWrap.style.display = multi ? '' : 'none';
        if (!multi || replacePlacement === 'toDest') return;
        keepPosSel.textContent = '';
        for (const tid of state.targetIds) {
          keepPosSel.append(h('option', { value: tid }, candidateLabelMap.get(tid) || ('#' + (seq[tid] || '?'))));
        }
        keepPosSel.value = state.keepId && state.targetIds.includes(state.keepId) ? state.keepId : state.targetIds[0];
      };
      const syncTargetUI = () => {
        if (skipRadio) skipRadio.checked = state.action === 'skip';
        if (keepRadio) keepRadio.checked = state.action === 'keep';
        const picked = new Set(state.targetIds);
        for (const [tid, ck] of targetChecks) ck.checked = state.action === 'replace' && picked.has(tid);
        syncKeepPosUI();
      };
      const syncModeUI = () => {
        if (!modeOneInput || !modeAllInput) return;
        if (state.action !== 'replace') {
          modeOneInput.checked = false;
          modeAllInput.checked = false;
        } else {
          modeOneInput.checked = state.mode !== 'all';
          modeAllInput.checked = state.mode === 'all';
        }
      };
      const syncTargetMeta = () => {
        const picked = new Set(state.targetIds);
        if (!state.keepId || !picked.has(state.keepId)) state.keepId = state.targetIds[0] ?? null;
        state.targetId = state.keepId;
        const hasNear = state.targetIds.some(tid => !primaryIdSet.has(tid));
        const allPrimaryPicked = primary.length > 0 && primary.every(c => picked.has(c.id));
        state.targetKind = !state.targetIds.length ? 'none' : (hasNear ? 'near' : 'primary');
        if (hasNear || !allPrimaryPicked) state.mode = 'one';
        syncModeUI();
      };
      const forceOneMode = () => { state.mode = 'one'; syncModeUI(); };
      const applySkip = () => { state.action = 'skip'; state.targetIds = []; state.targetId = null; state.keepId = null; state.targetKind = 'none'; state.noReplace = true; forceOneMode(); syncTargetUI(); updCount(); };
      const applyKeep = () => { state.action = 'keep'; state.targetIds = []; state.targetId = null; state.keepId = null; state.targetKind = 'none'; state.noReplace = true; forceOneMode(); syncTargetUI(); updCount(); };
      const applyReplacePrimary = () => {
        if (!primary.length) return applySkip();
        state.action = 'replace'; state.targetIds = [primary[0].id]; state.noReplace = false; state.mode = 'one';
        syncTargetMeta(); syncTargetUI(); updCount();
      };
      const applyReplaceAllPrimary = () => {
        if (!primary.length) return applySkip();
        state.action = 'replace';
        state.targetIds = primary.map(c => c.id).filter(id => id != null);
        state.noReplace = false;
        state.mode = 'all';
        syncTargetMeta(); syncTargetUI(); updCount();
      };
      const toggleTarget = (id, checked) => {
        if (checked) {
          state.action = 'replace';
          state.noReplace = false;
          if (!state.targetIds.includes(id)) state.targetIds.push(id);
        } else {
          state.targetIds = state.targetIds.filter(x => x !== id);
          if (!state.targetIds.length) {
            state.action = 'skip';
            state.noReplace = true;
            forceOneMode();
          }
        }
        syncTargetMeta(); syncTargetUI(); updCount();
      };
      skipRadio = radio(groupId + 'excl', state.action === 'skip', applySkip);
      keepRadio = radio(groupId + 'excl', state.action === 'keep', applyKeep);
      const rows = [
        h('label', { class: 'scrmgr-pk' }, [skipRadio, '跳过此脚本（不导入）']),
        h('label', { class: 'scrmgr-pk' }, [keepRadio, '作为新脚本导入（保留两者）']),
      ];
      const addTargetRow = (c, matchKind, score) => {
        const lblText = importCandidateLabel({ ...c, matchKind, ...(score !== undefined ? { score } : {}) });
        candidateLabelMap.set(c.id, lblText);
        const ck = h('input', { type: 'checkbox', class: 'scrmgr-ck', checked: state.action === 'replace' && state.targetIds.includes(c.id), onchange: e => toggleTarget(c.id, e.target.checked) });
        targetChecks.set(c.id, ck);
        rows.push(h('label', { class: 'scrmgr-pk' }, [ck, '替换为：' + lblText]));
      };
      exact.forEach(c => addTargetRow(c, 'exact'));
      family.forEach(c => addTargetRow(c, 'family', 1));
      similar.slice(0, 24).forEach(c => addTargetRow(c, 'near'));
      if (similar.length > 24) rows.push(h('div', { class: 'scrmgr-meta' }, `普通相似候选仅显示最相关的 24 个，共 ${similar.length} 个。`));
      if (primary.length > 1) {
        modeOneInput = radio(groupId + 'mode', state.action === 'replace' && state.mode !== 'all', () => {
          if (state.action !== 'replace' || !state.targetIds.length) {
            if (!primary.length) return applySkip();
            state.action = 'replace'; state.targetIds = [primary[0].id]; state.noReplace = false;
          }
          state.mode = 'one'; syncTargetMeta(); syncTargetUI(); updCount();
        });
        modeAllInput = radio(groupId + 'mode', state.action === 'replace' && state.mode === 'all', () => applyReplaceAllPrimary());
      }
      const modeRows = primary.length > 1 ? [
        h('label', { class: 'scrmgr-pk' }, [modeOneInput, '只替换勾选的位置（支持多选，可自选保留位置）']),
        h('label', { class: 'scrmgr-pk' }, [modeAllInput, '替换全部完全同名 / 格式版本同族项，最后合并为一个（可自选保留位置）']),
      ] : [];
      const tagText = [
        isCodeSame ? '代码完全相同' : (exact.length ? '同名 · 内容不同' : ''),
        family.length ? `格式/版本 ${family.length}` : '',
        similar.length ? `普通相似 ${similar.length}` : '',
      ].filter(Boolean).join(' · ');
      const heading = h('div', { class: 'scrmgr-gh' }, [h('b', {}, g.name), h('span', { class: 'scrmgr-bd ' + (isCodeSame ? 'en' : 'w') }, tagText || '有重复')]);
      syncKeepPosUI();
      body.append(h('div', { class: 'scrmgr-grp' }, [heading, ...rows, keepPosWrap, ...(modeRows.length ? [h('div', { class: 'scrmgr-meta', style: 'margin-top:8px' }, '合并方式（仅作用于完全同名 / 格式版本同族项）：'), ...modeRows] : [])]));
      resolutions.set(g.key, state);
      controllers.push({ state, applySkip, applyKeep, applyReplacePrimary, applyReplaceAllPrimary });
    }
    const batchBar = h('div', { class: 'scrmgr-gr', style: 'margin-bottom:6px' }, [
      btn('跳过相同 · 替换不同', () => controllers.forEach(c => c.state.isCodeSame ? c.applySkip() : (c.state.hasPrimary ? c.applyReplacePrimary() : c.applySkip()))),
      btn('全部替换首项', () => controllers.forEach(c => c.state.hasPrimary && c.applyReplacePrimary())),
      btn('全部覆盖同名同族', () => controllers.forEach(c => c.state.hasPrimary && c.applyReplaceAllPrimary())),
      btn('全部跳过', () => controllers.forEach(c => c.applySkip())),
      btn('全部保留新增', () => controllers.forEach(c => c.applyKeep())),
    ]);
    updCount();
    modal('处理重复脚本', [h('div', { class: 'scrmgr-meta', style: 'margin-bottom:6px' }, '跳过与保留为单选；「替换为」支持多选覆盖（保留首个勾选位置，管理器自身不可替换）。'), batchBar, body, countBar], [{ text: '返回', fn: () => { if (S.dupBackToImport && typeof reopenImport === 'function') setTimeout(reopenImport, 0); } }, { text: '确认导入', cls: 'pri', fn: () => { doImport(items, destId, 'replace', resolutions, replacePlacement, importEnabled); } }], { wide: true, tall: true });
  }

  function doImport(items, destId, policy, resolutions = new Map(), replacePlacement = 'inPlace', importEnabled = false) {
    commit(t => {
      // 建立完整多值名称索引，并保留 ID 索引以便精准替换名称格式同族 / 相似候选。
      const used = new Set(), nameIndex = new Map(), folderIndex = new Map(), idIndex = new Map();
      let seqChanged = false, folderAdded = 0;
      const rememberSeq = node => { if (assignSeq(node)) seqChanged = true; };
      // 导入文件携带的 id 可能属于已删除的旧条目；只检查当前 used 会复活历史 # 序号。
      // 每个真正新建/覆盖的导入节点都分配一个未在当前树或历史 seq 中出现过的新 ID。
      const freshImportId = () => {
        let id;
        do { id = uid(); } while (used.has(id) || Object.prototype.hasOwnProperty.call(seq, id));
        used.add(id);
        return id;
      };
      const addNameRef = ref => {
        if (!ref.rn) return;
        let arr = nameIndex.get(ref.rn); if (!arr) nameIndex.set(ref.rn, arr = []);
        arr.push(ref);
      };
      const removeNameRef = ref => {
        const arr = nameIndex.get(ref.rn); if (!arr) return;
        const at = arr.indexOf(ref); if (at >= 0) arr.splice(at, 1);
        if (!arr.length) nameIndex.delete(ref.rn);
      };
      const rememberScript = (script, folder, list) => {
        const ref = { id: script.id, s: script, f: folder, list, rn: rawName(script), nn: normName(script.name) };
        if (script.id != null) idIndex.set(script.id, ref);
        addNameRef(ref);
      };
      t.forEach(n => {
        if (n.id != null) used.add(n.id);
        if (n.type === 'folder') {
          if (!folderIndex.has(n.name)) folderIndex.set(n.name, n);
          n.scripts.forEach(script => { if (script.id != null) used.add(script.id); rememberScript(script, n, n.scripts); });
        } else rememberScript(n, null, t);
      });

      const shouldEnable = d => importEnabled === true || importEnabled === 'all' ? true : importEnabled instanceof Set ? importEnabled.has(d) : false;
      const st = { add: 0, skip: 0, rep: 0, removed: 0 };
      const batchAnchor = new Map();
      const place = (d, targetFolder) => {
        const nm = rawName(d), identity = normName(d.name) || nm, matches = nm ? (nameIndex.get(nm) || []) : [];
        const resolution = resolutions.get(nm);
        if (policy === 'replace' && resolution?.action === 'skip') { st.skip++; return; }
        const batchKey = resolution?.targetId != null && !resolution?.noReplace ? 'target:' + String(resolution.targetId) : (!resolution?.noReplace && safeFormatName(d.name) ? 'name:' + identity : 'raw:' + nm);
        if (policy === 'skip' && matches.length) { st.skip++; return; }

        let target = null, mergeIds = [];
        if (policy === 'replace') {
          const pickedIds = Array.isArray(resolution?.targetIds) && resolution.targetIds.length
            ? resolution.targetIds.filter(id => id != null && id !== SELF)
            : (resolution?.targetId != null && resolution.targetId !== SELF ? [resolution.targetId] : []);
          const allMergeIds = () => {
            const ids = new Set(pickedIds);
            if (resolution?.mode === 'all' && Array.isArray(resolution.mergeIds)) {
              for (const id of resolution.mergeIds) if (id != null && id !== SELF) ids.add(id);
            }
            return [...ids];
          };
          // 同一导入批次归一化核心名称相同的项目复用同一锚点，防止不同命名格式导入出多个相同项。
          const batch = batchAnchor.get(batchKey);
          if (batch && batch.list.includes(batch.s)) {
            target = batch;
            mergeIds = allMergeIds().filter(id => !batch.mergedIds?.has(id));
          }
          else if (!resolution?.noReplace && pickedIds.length) {
            const orderedIds = resolution?.keepId && pickedIds.includes(resolution.keepId)
              ? [resolution.keepId, ...pickedIds.filter(id => id !== resolution.keepId)]
              : pickedIds;
            const candidate = orderedIds.map(id => idIndex.get(id)).find(ref => ref && ref.id !== SELF && ref.list.includes(ref.s));
            if (candidate) {
              target = candidate;
              mergeIds = allMergeIds();
            }
          } else if (!resolution?.noReplace && matches.length) {
            const eligible = matches.filter(x => x.id !== SELF);
            if (!eligible.length) { st.skip++; return; }
            target = eligible[0];
          }
        }

        if (policy === 'replace' && target) {
          const node = { ...d, type: 'script', name: d.name || '未命名脚本', id: freshImportId(), enabled: shouldEnable(d), content: d.content ?? '' };
          rememberSeq(node);
          if (mergeIds.length) {
            // 清理被显式纳入“全部合并”的完全同名 / 格式版本候选；保留选定锚点。
            for (const id of mergeIds) {
              if (id === target.id || id === SELF) continue;
              const other = idIndex.get(id);
              if (!other || !other.list.includes(other.s)) continue;
              const ix = other.list.indexOf(other.s);
              if (ix >= 0) { other.list.splice(ix, 1); st.removed++; }
              removeNameRef(other); idIndex.delete(other.id);
            }
          }
          const at = target.list.indexOf(target.s);
          let finalList = target.list, finalFolder = target.f;
          if (at < 0) { // 极端情况下候选已经失效，安全退回新增；重导入仍固定追加到根目录末尾。
            finalFolder = replacePlacement === 'toDest' ? null : (targetFolder || null);
            finalList = finalFolder ? finalFolder.scripts : t;
            finalList.push(node); st.add++;
          } else if (replacePlacement === 'toDest') {
            // 重新导入：旧条目（以及明确选择合并的同族项）先删除，新版本统一追加到根目录末尾。
            target.list.splice(at, 1); st.removed++; st.add++; st.reimport = (st.reimport || 0) + 1;
            finalFolder = null;
            finalList = t;
            finalList.push(node);
          } else {
            target.list[at] = node; st.rep++;
          }
          removeNameRef(target); idIndex.delete(target.id);
          const newRef = { id: node.id, s: node, f: finalFolder, list: finalList, rn: rawName(node), nn: normName(node.name) };
          idIndex.set(node.id, newRef); addNameRef(newRef); batchAnchor.set(batchKey, { ...newRef, mergedIds: new Set([target.id, ...mergeIds]) });
          return;
        }

        const node = { ...d, type: 'script', name: d.name || '未命名脚本', id: freshImportId(), enabled: shouldEnable(d), content: d.content ?? '' };
        rememberSeq(node);
        const dest = targetFolder ? targetFolder.scripts : t;
        dest.push(node); st.add++;
        const ref = { id: node.id, s: node, f: targetFolder || null, list: dest, rn: rawName(node), nn: normName(node.name) };
        idIndex.set(node.id, ref);
        // 同名键已存在时也要追加新节点；否则本批后续项目会漏看刚导入的条目。
        if (nm) addNameRef(ref);
        if (policy === 'replace' && batchKey) batchAnchor.set(batchKey, { ...ref, mergedIds: new Set() });
      };

      const dest = destId ? t.find(x => x.id === destId && x.type === 'folder') : null;
      items.forEach(it => {
        if (it.kind === 'script') return place(it.data, dest);
        const folderName = it.data.name;
        let f = folderIndex.get(folderName);
        if (!f) {
          f = { type: 'folder', id: freshImportId(), name: folderName || '新文件夹', enabled: it.data.enabled ?? true, scripts: [] };
          if (it.data.icon) f.icon = it.data.icon;
          if (it.data.color) f.color = it.data.color;
          rememberSeq(f); folderAdded++;
          t.push(f);
          if (f.name === folderName && !folderIndex.has(folderName)) folderIndex.set(folderName, f);
        }
        it.data.scripts.forEach(script => place(script, f));
      });
      if (seqChanged) jset(K.seq, seq);
      scriptCount += st.add - st.removed; folderCount += folderAdded;
      return `导入完成：新增 ${st.add - (st.reimport || 0)}，原位覆盖 ${st.rep}，删除旧项后重导入 ${st.reimport || 0}，合并清理 ${st.removed - (st.reimport || 0)}，跳过 ${st.skip}`;
    }, '', true, true, { seq: false, count: false, prune: policy === 'replace' });
  }

  // ---------- 拖拽 ----------
  function startDrag(ev, id, rowEl) {
    if (q.trim()) return toast('搜索时不能拖动，请先清空搜索');
    ev.preventDefault(); const hd = ev.currentTarget; try { hd.setPointerCapture(ev.pointerId); } catch {}
    dragging = true;
    const dn = locate(trees, id).node, multi = sel.size > 1 && sel.has(id) && dn.type === 'script';
    const ghost = rowEl.cloneNode(true); ghost.className = 'scrmgr-row scrmgr-ghost'; ghost.style.width = rowEl.offsetWidth + 'px'; ghost.style.left = el.list.getBoundingClientRect().left + 'px'; ghost.style.top = (ev.clientY - 20) + 'px';
    if (multi) ghost.append(h('span', { class: 'scrmgr-bd a' }, `×${sel.size}`));
    el.root.append(ghost); rowEl.classList.add('dragging');
    let spec = null, mark = null, speed = 0;
    let rafId = 0, alive = true;
    const stepScroll = () => {
      if (!alive) return;
      if (speed) el.list.scrollTop += speed;
      rafId = requestAnimationFrame(stepScroll);
    };
    rafId = requestAnimationFrame(stepScroll);
    const clearMark = () => { mark && mark.classList.remove('dbef', 'daft', 'din'); mark = null; spec = null; };
    const mv = e => {
      ghost.style.top = (e.clientY - 20) + 'px';
      const lr = el.list.getBoundingClientRect(); speed = e.clientY < lr.top + 50 ? -12 : e.clientY > lr.bottom - 50 ? 12 : 0;
      clearMark();
      const t = D.elementFromPoint(e.clientX, e.clientY)?.closest?.('.scrmgr-row[data-id]');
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
      alive = false; cancelAnimationFrame(rafId); hd.removeEventListener('pointermove', mv); hd.removeEventListener('pointerup', up); hd.removeEventListener('pointercancel', up); hd.removeEventListener('lostpointercapture', up);
      ghost.remove(); rowEl.classList.remove('dragging'); const sp = spec; clearMark(); dragging = false;
      if (sp && ev?.type !== 'pointercancel') commit(t => { const ids = multi ? selIds() : [id]; if (moveMany(t, ids, sp) === false) return false; if (multi) ids.forEach(i => sel.delete(i)); return '已调整位置'; }, '已完成', false, false);
    };
    hd.addEventListener('pointermove', mv); hd.addEventListener('pointerup', up); hd.addEventListener('pointercancel', up); hd.addEventListener('lostpointercapture', up);
  }

  // ---------- 渲染 ----------
  const arrows = (id, first, last) => [
    h('button', { class: 'scrmgr-ar2', disabled: first, onclick: () => shift(id, -1) }, h('i', { class: 'fa-solid fa-arrow-up' })),
    h('button', { class: 'scrmgr-ar2', disabled: last, onclick: () => shift(id, 1) }, h('i', { class: 'fa-solid fa-arrow-down' }))];
  const handle = (id, getRow) => h('span', { class: 'scrmgr-hdl', onpointerdown: e => startDrag(e, id, getRow()) }, '☰');
  const pinned = k => !!(S.expand || S.pin?.[k]);
  let menuId = '', sbMore = false;
  const trayItems = new Map();
  function makeTray(id) {
    const t = h('div', { class: 'scrmgr-tray', 'data-tray': id }, h('div', { class: 'scrmgr-tray-in' }, h('div', { class: 'scrmgr-tray-bar' }, trayItems.get(id).map(([text, icon, fn, c, off]) => h('button', { class: 'scrmgr-b ' + (c || ''), disabled: off, onclick: fn }, [h('i', { class: 'fa-solid ' + icon }), text])))));
    return t;
  }
  const ANIM = { duration: 180, easing: 'cubic-bezier(.22,1,.36,1)' };
  function closeTrays() {
    el.list.querySelectorAll('.scrmgr-tray[data-tray]').forEach(t => t.remove());
    el.list.querySelectorAll('.scrmgr-more.on').forEach(b => b.classList.remove('on'));
  }
  function toggleTray(id, button) {
    const was = menuId === id; menuId = was ? '' : id;
    if (was) { const rest = nextRows(button.closest('.scrmgr-row')?.nextElementSibling); closeTrays(); return softIn(rest); }
    const t = makeTray(id); t.classList.add('on');
    closeTrays(); button.closest('.scrmgr-row').after(t); button.classList.add('on');
    softIn([t]);
    t.scrollIntoView({ block: 'nearest' });
  }
  // 点名称区域：这一行按键开着就只收按键；否则文件夹展开 / 收起
  function onRowTap(e) {
    if (e.target.closest('button,input,.scrmgr-hdl,.scrmgr-bd,.scrmgr-tray')) return;
    const r = e.target.closest('.scrmgr-row[data-id]'); if (!r) return;
    if (menuId) { menuId = ''; closeTrays(); return; } // 菜单开着：这一下只负责收起
    if (r.classList.contains('fd')) r.querySelector('.scrmgr-chev')?.click();
  }
  function rowTools(id, name, first, last, edit, del, noDel) {
    const out = [], more = [];
    if (moveLock) { /* 查看模式：不能移动 */ }
    else if (pinned('arrows')) out.push(...arrows(id, first, last));
    else more.push(['上移', 'fa-arrow-up', () => shift(id, -1), '', first], ['下移', 'fa-arrow-down', () => shift(id, 1), '', last]);
    if (pinned('edit')) out.push(h('button', { class: 'scrmgr-ar2', title: '编辑', onclick: edit }, penI())); else more.push(['编辑', 'fa-pen', edit]);
    if (pinned('del')) out.push(h('button', { class: 'scrmgr-ar2 dng', title: '删除', disabled: noDel, onclick: del }, trashI())); else more.push(['删除', 'fa-trash', del, 'dng', noDel]);
    if (more.length) { trayItems.set(id, more); out.push(h('button', { class: 'scrmgr-ar2 scrmgr-more' + (menuId === id ? ' on' : ''), title: '更多', onclick: e => toggleTray(id, e.currentTarget) }, '⋯')); }
    else trayItems.delete(id);
    return out;
  }
  function row(s, sub, idx, len, isRoot) {
    const me = s.id === SELF, d = dups.get(s.id); let r;
    r = h('div', { class: 'scrmgr-row' + (sub ? ' sub' : '') + (s.enabled ? '' : ' off'), 'data-id': s.id }, [
      hdl(s.id, () => r),
      h('input', { type: 'checkbox', class: 'scrmgr-ck', checked: sel.has(s.id), onchange: e => handleScriptCheck(s.id, e.target.checked) }),
      h('div', { class: 'scrmgr-nm' }, [
        h('div', { class: 'n' }, hlNodes(s.name || '(未命名)', q)),
        (me || d) && h('div', { class: 'scrmgr-meta' }, [me && h('span', { class: 'scrmgr-bd a' }, '本管理器'), d && h('span', { class: 'scrmgr-bd w', onclick: ev => { ev.stopPropagation(); dlgDup(d.gi); } }, '' + d.kind.split(' ')[0])]),
      ]),
      ...rowTools(s.id, s.name || '(未命名)', isRoot && idx === 0, isRoot && idx === len - 1, () => dlgEdit(s.id), () => delIds([s.id]), me),
      h('input', { type: 'checkbox', class: 'scrmgr-sw', checked: !!s.enabled, disabled: me, onchange: e => { const v = e.target.checked; commitLocalPatch([s.id], { enabled: v }, v ? '已启用' : '已禁用'); } }),
    ]);
    mainRowById.set(s.id, r);
    return r;
  }
  // 反射颜色只读取文件夹图标选色对应的左侧弧形色条（--scrmgr-row-accent）。
  // 可选的整行染色只改变文件夹行背景，不参与反射取色；文件夹内脚本行完全不受影响。
  // 左上主光保持原样；右上取上方文件夹色弧，右下/左下取下方文件夹色弧。
  // 无自定义文件夹颜色或无相邻文件夹时回退白色；不改渐变范围、透明度或显示条件。
  function syncFolderRefraction(list) {
    if (!list || S.material === 'classic' || S.material === 'inherit' || S.glassEdge === false || S.glassEdgeStyle === 'full') return;
    const rows = Array.from(list.querySelectorAll('.scrmgr-row.fd'));
    const mode = S.glassEdgeReflect;
    const ownColors = rows.map(row => {
      const color = row.style.getPropertyValue('--scrmgr-row-accent').trim();
      return color || '#ffffff';
    });
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const own = ownColors[i];
      // 扩散高光的「反射相邻」单独取上下邻居，和角光设置互不影响。
      row.style.setProperty('--scrmgr-upper-accent', i > 0 ? ownColors[i - 1] : '#ffffff');
      row.style.setProperty('--scrmgr-lower-accent', i + 1 < rows.length ? ownColors[i + 1] : '#ffffff');
      if (mode === 'default') { row.style.removeProperty('--scrmgr-reflect-color'); row.style.removeProperty('--scrmgr-folder-reflect-accent'); continue; }
      const upper = mode === 'white' ? '#ffffff'
        : mode === 'self' ? own
        : (i > 0 ? ownColors[i - 1] : '#ffffff');
      const lower = mode === 'white' ? '#ffffff'
        : mode === 'self' ? own
        : (i + 1 < rows.length ? ownColors[i + 1] : '#ffffff');
      // ::after 的右上角读取 upper；::before 的左右下角继续读取原变量 lower。
      row.style.setProperty('--scrmgr-reflect-color', upper);
      row.style.setProperty('--scrmgr-folder-reflect-accent', lower);
      // 保留旧变量供既有样式/调试兼容，不改变其原有透明度和显示规则。
      row.style.setProperty('--scrmgr-next-row-accent', lower);
    }
  }

  let _smMainDomValid = false, _smQuickDomValid = false;
  function smPaintList(listEl, jobs, st, onFirst, onDone) {
    const token = (listEl._smPaintToken = (listEl._smPaintToken || 0) + 1);
    const FIRST = 28, CHUNK = 24;
    let idx = 0;
    listEl.textContent = '';
    listEl._painting = jobs.length > FIRST;
    const flushChunk = (limit) => {
      if (listEl._smPaintToken !== token) return;
      const frag = D.createDocumentFragment();
      const end = Math.min(jobs.length, idx + limit);
      for (; idx < end; idx++) frag.append(jobs[idx]());
      listEl.append(frag);
    };
    flushChunk(FIRST);
    listEl.scrollTop = st;
    if (onFirst) onFirst();
    if (idx >= jobs.length) { if (onDone) onDone(); return; }
    const step = () => {
      if (listEl._smPaintToken !== token) return;
      flushChunk(CHUNK);
      if (idx < jobs.length) P.requestAnimationFrame(step);
      else { listEl._painting = false; if (onDone) onDone(); }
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
      const chev = row.querySelector('.scrmgr-chev');
      chev?.replaceChildren(folderChevron(on));
      chev?.setAttribute('aria-label', on ? '收起文件夹' : '展开文件夹');
    };
    const removeSubs = row => { while (row.nextElementSibling?.matches('.scrmgr-row.sub')) { const n = row.nextElementSibling; mainRowById.delete(n.dataset.id); n.remove(); } };
    if (S.accordion && opening) {
      el.list.querySelectorAll('.scrmgr-row.fd[data-id]').forEach(row => { if (row !== head && S.open[row.dataset.id]) { removeSubs(row); setOpen(row, false); } });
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
    // 面板没打开 / 仅作为「外观·悬浮球」弹窗的承载层时，主列表不可见：跳过整表重建（open() 打开时会自行 renderTabs + render）。
    if (!el.cnt || !el.root.classList.contains('on') || el.root.classList.contains('stmgr-overlay-only')) return;
    mainRowById.clear();
    const vc = S.vm.main;
    // 位置调整（上移/下移/拖动）改的是真实顺序；筛选、倒序、按序号/启用状态排序时，
    // 屏幕上的顺序与真实顺序不一致，会出现「点的是这一条，动的却是旁边那条」，因此这些视图下一律锁定。
    moveLock = viewOrderMismatch(vc) || vc.filter !== 'all';
    const vt = vmActive(vc) ? viewTreesFor(vc) : trees;
    const st = el.list.scrollTop, qq = q.trim().toLowerCase(), has = s => !qq || (s.name || '').toLowerCase().includes(qq);
    const jobs = []; matchIds = [];
    el.cnt.textContent = `${scriptCount} 个脚本 · ${folderCount} 个文件夹`;
    for (let i = 0; i < vt.length; i++) {
      const n = vt[i];
      if (n.type === 'folder') {
        const f = n, fm = !qq || (f.name || '').toLowerCase().includes(qq), open = qq ? true : !!S.open[f.id];
        const kids = open || qq ? [] : null; let selectedCount = 0, matched = 0;
        for (let k = 0; k < f.scripts.length; k++) {
          const script = f.scripts[k]; if (sel.has(script.id)) selectedCount++;
          if (fm || has(script)) { matchIds.push(script.id); matched++; if (kids) kids.push([script, k]); }
        }
        if (qq && !fm && !matched) continue;
        const tg = () => { if (foldInPlace(f.id)) return; const was = !!S.open[f.id]; if (S.accordion && !was) S.open = {}; S.open[f.id] = !was; save(); render(); };
        jobs.push(() => {
          let r;
          r = h('div', { class: 'scrmgr-row fd' + (f.enabled === false ? ' off' : ''), 'data-id': f.id, style: okColor(f.color) ? `--scrmgr-row-accent:${f.color}` : '' }, [
            hdl(f.id, () => r),
            h('input', { type: 'checkbox', class: 'scrmgr-ck', checked: f.scripts.length ? selectedCount === f.scripts.length : sel.has(f.id), indeterminate: selectedCount > 0 && selectedCount < f.scripts.length, onchange: e => { (f.scripts.length ? f.scripts.map(x => x.id) : [f.id]).forEach(id => e.target.checked ? sel.add(id) : sel.delete(id)); refreshSel(); } }),
            h('button', { class: 'scrmgr-chev', onclick: tg, 'aria-label': open ? '收起文件夹' : '展开文件夹' }, folderChevron(open)),
            h('div', { class: 'scrmgr-nm' }, [h('div', { class: 'n' }, [fIcon(f), ' ', ...hlNodes(f.name || '', q)]), h('div', { class: 'scrmgr-meta' }, `${f.scripts.length} 个脚本`)]),
            ...rowTools(f.id, f.name || '文件夹', i === 0, i === vt.length - 1, () => dlgFolder(f.id), () => dlgDelFolder(f.id)),
            h('input', { type: 'checkbox', class: 'scrmgr-sw', checked: f.enabled !== false, onchange: e => { const v = e.target.checked; commitLocalPatch([f.id], { enabled: v }, '已切换'); } }),
            h('span', { class: 'scrmgr-folder-arc-layer', 'aria-hidden': 'true' }),
          ]);
          mainRowById.set(f.id, r);
          return r;
        });
        if (kids) for (const [script, k] of kids) jobs.push(() => row(script, true, k, f.scripts.length, false));
      } else if (has(n)) { matchIds.push(n.id); jobs.push(() => row(n, false, i, vt.length, true)); }
    }
    if (loadFail) jobs.push(() => h('div', { class: 'scrmgr-empty' }, btn('重试读取', () => { load(); render(); }, 'pri')));
    else if (!jobs.length) jobs.push(() => h('div', { class: 'scrmgr-empty' }, qq ? '没有匹配的脚本' : '这里还没有脚本'));
    smPaintList(el.list, jobs, st, () => {
      _smMainDomValid = true;
      syncFolderRefraction(el.list);
      updBar(); syncExpandBtns();
      if (el.stuck) { el.stuck.dataset.id = ''; updStuck(); }
    }, () => {
      syncFolderRefraction(el.list);
      const openRow = menuId && trayItems.has(menuId) && mainRowById.get(menuId);
      if (openRow) { const t = makeTray(menuId); t.classList.add('on'); openRow.after(t); } else menuId = '';
      if (el.stuck) updStuck();
    });
  }
  // —— 通用按钮排序 helper（上工具栏 / 下底栏 / 小面板共用） ——
  function orderedKeys(defaultKeys, customOrder, sortOn) {
    if (!sortOn || !Array.isArray(customOrder) || !customOrder.length) return defaultKeys.slice();
    const allow = new Set(defaultKeys), seen = new Set(), out = [];
    for (const k of customOrder) if (allow.has(k) && !seen.has(k)) { seen.add(k); out.push(k); }
    for (const k of defaultKeys) if (!seen.has(k)) out.push(k);
    return out;
  }
  function reconcileKeyedBar(box, keys, createBtn, updateBtn) {
    const have = new Map([...box.children].map(n => [n.dataset.k, n]));
    have.forEach((n, k) => { if (!keys.includes(k)) n.remove(); });
    keys.forEach((k, i) => {
      let n = have.get(k);
      if (!n) n = createBtn(k);
      else if (updateBtn) updateBtn(n, k);
      if (box.children[i] !== n) box.insertBefore(n, box.children[i] || null);
    });
  }
  function buildSortSection(items, getSortOn, setSortOn, getOrder, setOrder, onChanged) {
    const wrap = h('div', { class: 'scrmgr-sort-wrap' });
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
      const showDrag = S.btnDrag !== false;
      const cur = orderedKeys(defaultKeys, getOrder(), true);
      const box = h('div', { class: 'scrmgr-sort-list' });
      const commitOrder = next => { setOrder(next); save(); draw(); onChanged(); };
      cur.forEach((k, i) => {
        const move = d => {
          const j = i + d; if (j < 0 || j >= cur.length) return;
          const next = cur.slice(); [next[i], next[j]] = [next[j], next[i]];
          commitOrder(next);
        };
        const rowEl = h('div', { class: 'scrmgr-sort-row' + (activeMap.get(k) ? '' : ' off'), 'data-i': String(i) });
        if (showDrag) {
          const hdlBtn = h('span', { class: 'scrmgr-hdl scrmgr-sort-hdl', title: '拖动排序' }, '☰');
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
              const hit = D.elementFromPoint(e.clientX, e.clientY)?.closest?.('.scrmgr-sort-row[data-i]');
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
          h('span', { class: 'scrmgr-sort-nm' }, labelMap.get(k) || k),
          ...(activeMap.get(k) ? [] : [h('span', { class: 'scrmgr-meta' }, '未显示')]),
          h('button', { class: 'scrmgr-ar2', disabled: i === 0, title: '上移', onclick: () => move(-1) }, h('i', { class: 'fa-solid fa-arrow-up' })),
          h('button', { class: 'scrmgr-ar2', disabled: i === cur.length - 1, title: '下移', onclick: () => move(1) }, h('i', { class: 'fa-solid fa-arrow-down' })),
        );
        box.append(rowEl);
      });
      wrap.append(box, h('div', { class: 'scrmgr-gr', style: 'margin-top:6px' }, [
        btn('恢复默认排序', () => { commitOrder(defaultKeys.slice()); toast('已恢复默认排序'); }),
      ]));
    };
    draw();
    return wrap;
  }
  const anyFolderOpen = () => trees.some(n => n.type === 'folder' && !!S.open[n.id]);
  const expandLabel = () => anyFolderOpen() ? '收起全部' : '展开全部';
  const expandIcon = () => anyFolderOpen() ? 'fa-angles-up' : 'fa-angles-down';
  function syncExpandBtns() {
    const label = expandLabel(), ic = expandIcon();
    for (const root of [el.root, el.quick]) {
      if (!root) continue;
      root.querySelectorAll('[data-k="expand"]').forEach(b => {
        if (b.closest('.scrmgr-qprev')) return;
        const sp = b.querySelector('span'), icon = b.querySelector('i');
        if (sp) { if (sp.textContent !== label) sp.textContent = label; }
        else if (b.textContent !== label) b.textContent = label;
        const nextCls = 'fa-solid ' + ic;
        if (icon && icon.className !== nextCls) icon.className = nextCls;
      });
    }
  }
  function toggleAllFolders() {
    if (anyFolderOpen()) S.open = {};
    else trees.forEach(n => { if (n.type === 'folder') S.open[n.id] = true; });
    save(); syncExpandBtns(); render();
  }

  // —— 主面板底栏：待机按钮可自选 ——
  const SB_EXTRA = [['selExpand', '全选展开文件夹内容'], ['range', '区间全选']];
  const SB_CORE = new Set(['sticky', 'filter', 'direction', 'viewSettings']);
  const sbOptions = () => [['import', '导入'], ...SB_EXTRA, ...TOOL_ACTIONS.filter(x => !SB_CORE.has(x[0]) && x[0] !== 'import').map(x => [x[0], x[1]])];
  const sbKeys = () => {
    const opts = sbOptions().map(o => o[0]);
    const ordered = orderedKeys(opts, S.sbOrder, !!S.sbSortOn);
    return ordered.filter(k => S.sbBar.includes(k));
  };
  function sbButton(key, live) {
    const opt = sbOptions().find(o => o[0] === key), label = key === 'expand' && live ? expandLabel() : opt[1], go = fn => live ? fn : null;
    let b;
    if (key === 'import') b = btn('导入', go(pickFiles), 'pri');
    else if (key === 'selExpand') b = btn(label, go(selectOpenFolderContents));
    else if (key === 'range') b = live ? el.rangeBtn : btn('区间全选');
    else { const t = toolActionMap.get(key); b = btn(label, go(t[3]), t[4] || ''); }
    b.dataset.k = key;
    return b;
  }
  // 选中态沿用 2.54 的自然换行布局；显示项目完全由「主面板底栏按钮」独立配置控制。
  function buildSbRow(live, selectedMode = false) {
    if (selectedMode) {
      // 选中态：恢复 2.54 的自然换行/叠放布局；按钮只读取底栏自己的 S.sbBar 配置，与主工具栏外显完全独立。
      const items = [h('b', {}, `已选 ${live ? sel.size : 0}`)];
      if (live && sel.size) items.push(
        btn('全选', () => { matchIds.forEach(i => sel.add(i)); refreshSel(); }),
        btn('反选', () => { matchIds.forEach(i => sel.has(i) ? sel.delete(i) : sel.add(i)); refreshSel(); }),
        btn('清除', () => { sel.clear(); refreshSel(); }));
      // 全选/反选/清除是选中态固定控件；其余按钮严格按底栏配置显示，避免重复全选。
      sbKeys().filter(key => key !== 'select').forEach(key => items.push(sbButton(key, live)));
      return h('div', { class: 'scrmgr-sbr selected' }, items);
    }

    // 待机态由偏好控制：开启时沿用 2.60 单行横向滑动；关闭时回到 2.61 自然换行。
    if (live) el.rangeBtn.textContent = rangePick ? '取消区间选择' : '区间全选';
    const items = [];
    sbKeys().forEach(k => items.push(sbButton(k, live)));
    const scrolling = S.sbOverflowScroll !== false;
    const box = h('div', { class: 'scrmgr-sbbox' + (scrolling ? '' : ' wrap') }, items);
    if (scrolling) watchFade(box);
    return h('div', { class: 'scrmgr-sbr' + (scrolling ? ' nowrap' : '') }, [
      h('b', {}, `已选 ${live ? sel.size : 0}`),
      h('div', { class: 'scrmgr-sbscroll' }, box),
    ]);
  }
  function syncFloatPad() {
    if (!el.list || !el.sb) return;
    if (S.sbStyle === 'dock') { el.list.style.paddingBottom = ''; return; }
    P.requestAnimationFrame(() => {
      if (S.sbStyle === 'dock' || !el.sb) return;
      const h0 = Math.max(58, el.sb.offsetHeight + (S.sbStyle === 'wide' ? 16 : 18));
      el.list.style.paddingBottom = h0 + 'px';
    });
  }
  function updBar() {
    el.sb.textContent = ''; el.sb.style.display = 'flex';
    S.sbFloat = S.sbStyle !== 'dock';
    el.sb.classList.toggle('is-float', S.sbFloat);
    el.sb.classList.toggle('is-wide', S.sbStyle === 'wide');
    el.sb.append(buildSbRow(true, sel.size > 0));
    if (!sel.size) { syncFloatPad(); return; }
    el.sb.append(h('div', { class: 'scrmgr-sbr' }, [btn('移动到文件夹', dlgMove, 'pri'), btn('启用', () => setEn(true)), btn('禁用', () => setEn(false)), btn('删除', delSel, 'dng'),
      btn('更多 ⋯', e => { sbMore = !sbMore; e.currentTarget.classList.toggle('on', sbMore); extra.classList.toggle('on', sbMore); syncFloatPad(); }, sbMore ? 'on' : '')]));
    const extra = h('div', { class: 'scrmgr-tray' + (sbMore ? ' on' : '') }, h('div', { class: 'scrmgr-tray-in' }, h('div', { class: 'scrmgr-sbr' }, [btn('定位移动', dlgMoveTo), btn('置顶', () => pin(true)), btn('置底', () => pin(false)), btn('复制', copySel), btn('导出', exportSel)])));
    el.sb.append(extra);
    syncFloatPad();
  }
  function dlgSbBar() {
    const pv = h('div', { class: 'scrmgr-qprev' }), list = h('div');
    skinPreview(pv, null, 'follow');
    const pvRow = h('div', { class: 'scrmgr-sbr' }, [h('b', {}, '已选 0'), h('div', { class: 'scrmgr-sbscroll' }, h('div', { class: 'scrmgr-sbbox', 'data-keep': '1' }))]);
    const pvSb = h('div', { class: 'scrmgr-sb' + (S.sbStyle !== 'dock' ? ' is-float pv-float' : '') + (S.sbStyle === 'wide' ? ' is-wide' : '') }, pvRow);
    const pvCard = h('div', { class: 'scrmgr-win scrmgr-qwin-pv scrmgr-pv-main', 'data-keepstyle': '1' }, h('div', { class: 'scrmgr-pvscale', 'data-keepstyle': '1' }, pvSb));
    pv.append(pvCard);
    const pvBox = pvRow.querySelector('.scrmgr-sbbox');
    const syncScale = () => {
      if (pv._scaleRaf) P.cancelAnimationFrame(pv._scaleRaf);
      pv._scaleRaf = P.requestAnimationFrame(() => {
        pv._scaleRaf = 0;
        const W = realWidth(el.sb), wrap = pvCard.querySelector('.scrmgr-pvscale'); if (!wrap) return;
        const wStr = W + 'px'; if (wrap.style.width !== wStr) wrap.style.width = wStr;
        const k = Math.min(1, pvCard.clientWidth / W || 1);
        const tStr = `scale(${k})`; if (wrap.style.transform !== tStr) { wrap.style.transform = tStr; wrap.style.transformOrigin = '0 0'; }
        const h0 = Math.ceil(wrap.offsetHeight * k) + 'px';
        if (pvCard.style.height !== h0) { pvCard.style.setProperty('height', h0, 'important'); pvCard.style.setProperty('max-height', 'none', 'important'); }
        const pvh = (parseFloat(h0) + 20) + 'px';
        if (pv.style.height !== pvh) { pv.style.height = pvh; pv.style.minHeight = '0'; }
        updateFade(pvBox);
      });
    };
    const paint = () => {
      const scrolling = S.sbOverflowScroll !== false;
      pvSb.className = 'scrmgr-sb' + (S.sbStyle !== 'dock' ? ' is-float pv-float' : '') + (S.sbStyle === 'wide' ? ' is-wide' : '');
      pvRow.className = 'scrmgr-sbr' + (scrolling ? ' nowrap' : '');
      pvBox.className = 'scrmgr-sbbox' + (scrolling ? '' : ' wrap');
      const ks = sbKeys();
      reconcileKeyedBar(pvBox, ks, k => sbButton(k, false));
      if (scrolling) watchFade(pvBox);
      syncScale();
    };
    const draw = () => {
      list.textContent = '';
      list.append(lbl('底栏按钮与排版'));
      list.append(lbl('底栏样式'));
      list.append(seg([['dock', '贴底'], ['pill', '悬浮胶囊'], ['wide', '宽版方角']], S.sbStyle, v => { S.sbStyle = v; S.sbFloat = v !== 'dock'; save(); draw(); paint(); updBar(); }));
      list.append(swRow('超出时横向滑动', S.sbOverflowScroll !== false, v => { S.sbOverflowScroll = v; save(); paint(); updBar(); }));
      list.append(buildSortSection(
        sbOptions().map(([k, t]) => ({ key: k, label: t, active: S.sbBar.includes(k) })),
        () => S.sbSortOn, v => { S.sbSortOn = v; },
        () => S.sbOrder, v => { S.sbOrder = v; },
        () => { paint(); updBar(); }
      ));
      list.append(lbl('待机时显示的按钮'));
      sbOptions().forEach(([k, t]) => list.append(swRow(t, S.sbBar.includes(k), v => { S.sbBar = sbOptions().map(o => o[0]).filter(x => x === k ? v : S.sbBar.includes(x)); save(); draw(); paint(); updBar(); })));
    };
    draw(); paint();
    modal('主面板底栏按钮', [pv, list], [{ text: '恢复默认', fn: () => { S.sbBar = ['import', 'selExpand', 'range']; S.sbStyle = S.posterTheme ? 'wide' : 'pill'; S.sbFloat = S.sbStyle !== 'dock'; S.sbSortOn = false; S.sbOrder = []; save(); draw(); paint(); updBar(); return false; } }, { text: '完成', cls: 'pri' }], { wide: true, tall: true, bodyClass: 'scrmgr-tool-external-scroll' });
  }
  async function switchScope(v) { do await flush(); while (pending || flushing); rangePick = 0; rangeHead = ''; if (el.rangeBtn) el.rangeBtn.textContent = '区间全选'; S.scope = v; save(); sel.clear(); undo = []; load(); renderTabs(); render(); }
  function renderTabs() {
    el.tabs.textContent = '';
    const track = h('div', { class: 'scrmgr-tab-track' });
    [['global', '全局'], ['preset', '预设'], ['character', '角色卡']].forEach(([v, t]) => track.append(h('button', { class: 'scrmgr-tab' + (S.scope === v ? ' on' : ''), onclick: () => switchScope(v) }, t)));
    el.tabs.append(track, h('span', { class: 'scrmgr-meta', style: 'margin-left:auto;align-self:center' }, el.cnt = h('span', {})));
  }
  function dlgIndexCache() {
    let status = indexDiskStatus, busy = false;
    const locLabel = () => S.indexStore === 'idb' ? '浏览器 IndexedDB（本地 · 零后端上传）' : 'SillyTavern 用户文件 / ' + INDEX_FILE_GZ + '（gzip 精简）';
    const sizeText = () => { const b = _lastPackedBytes || _indexByteSize(); return b ? (b / 1024).toFixed(1) + ' KB' : '—'; };
    const locEl = h('span', { class: 'scrmgr-index-value' }, locLabel());
    const sizeEl = h('b', {}, sizeText());
    const modeSel = h('select', { class: 'scrmgr-sel', style: 'width:auto', onchange: async e => {
      const next = e.target.value === 'server' ? 'server' : 'idb';
      if (next === S.indexStore || busy) { modeSel.value = S.indexStore; return; }
      busy = true;
      S.indexStore = next; save();
      locEl.textContent = locLabel();
      update(next === 'idb' ? '正在迁移到浏览器 IndexedDB…' : '正在压缩并写入用户文件…');
      try {
        await ensureIndexDiskLoaded();
        await writeIndexDisk();
        sizeEl.textContent = sizeText();
        update(indexDiskStatus);
        toast(next === 'idb' ? '已切换至浏览器 IndexedDB' : '已切换至用户文件（gzip 精简）');
      } catch (err) {
        update(err.message || '迁移失败');
        toast('切换存储失败：' + (err.message || err), true);
      } finally { busy = false; }
    } }, [
      h('option', { value: 'idb' }, '浏览器 IndexedDB（推荐）'),
      h('option', { value: 'server' }, '用户文件（后端 gzip）'),
    ]);
    modeSel.value = S.indexStore;
    const state = h('div', { class: 'scrmgr-index-status' }, [
      h('label', { class: 'scrmgr-pk', style: 'margin-bottom:6px' }, [h('span', { style: 'flex:1' }, '存储位置'), modeSel]),
      h('div', { class: 'scrmgr-index-line' }, [h('span', { class: 'scrmgr-meta' }, '当前范围'), h('b', {}, ({ global: '全局', preset: '预设', character: '角色卡' })[S.scope])]),
      h('div', { class: 'scrmgr-index-line' }, [h('span', { class: 'scrmgr-meta' }, '持久化位置'), locEl]),
      h('div', { class: 'scrmgr-index-line' }, [h('span', { class: 'scrmgr-meta' }, '状态'), h('span', { class: 'scrmgr-index-state' }, status)]),
      h('div', { class: 'scrmgr-index-line' }, [h('span', { class: 'scrmgr-meta' }, '当前脚本数 / 索引体积'), h('span', {}, [h('b', {}, String(scriptCount)), ' / ', sizeEl])]),
      h('div', { class: 'scrmgr-meta', style: 'margin-top:6px' }, '仅保存精简名称元数据（不含代码与冗余 2-gram）；丢缓存也不会丢脚本，可随时自动重建。'),
    ]);
    const update = v => { status = v; const n = state.querySelector('.scrmgr-index-state'); if (n) n.textContent = v; sizeEl.textContent = sizeText(); };
    const ref = modal('持久化索引库', state, [
      { text: '关闭' },
      { text: '清除当前范围缓存', cls: 'dng', fn: async () => { if (busy) return false; busy = true; update('正在清除…'); try { await clearPersistentIndex(); update(indexDiskStatus); toast('当前范围索引缓存已清除'); } catch (e) { update(e.message || '清除失败'); toast('索引缓存清除失败', true); } finally { busy = false; } return false; } },
      { text: '重建并保存', cls: 'pri', fn: async () => { if (busy) return false; busy = true; update('正在建立精简名称索引…'); try { await rebuildPersistentIndex(v => update(v)); update(indexDiskStatus); toast('索引库已重建并保存'); } catch (e) { update(e.message || '重建失败'); toast('索引库重建失败：' + (e.message || e), true); } finally { busy = false; } return false; } },
    ], { wide: true });
    ensureIndexDiskLoaded().then(() => { update(indexDiskData?.scopes?.[S.scope]?.fingerprint === treeIndexFingerprint ? '已找到可复用索引' : indexDiskStatus); }).catch(() => {});
    return ref;
  }

  const lum = c => { const m = String(c).match(/[\d.]+/g); if (!m) return 1; return (0.299 * m[0] + 0.587 * m[1] + 0.114 * m[2]) / 255; };
  const themeIsDark = source => source === 'dark' ? true : source === 'light' ? false : source === 'device' ? deviceDark() : lum(P.getComputedStyle(D.body).color) > 0.5;
  const rgbOf = c => { const t = D.createElement('i'); t.style.cssText = 'display:none;color:' + c; D.body.append(t); const v = P.getComputedStyle(t).color; t.remove(); return (v.match(/[\d.]+/g) || [128, 128, 128]).slice(0, 3).map(Number); };
  const lumA = c => (0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]) / 255, chroma = c => (Math.max(...c) - Math.min(...c)) / 255;
  const mixC = (a, b, p) => a.map((v, i) => Math.round(v * (1 - p) + b[i] * p)), hex = c => '#' + c.map(v => v.toString(16).padStart(2, '0')).join('');
  // 开关/选中色：跟随酒馆时，从酒馆主题变量里挑最有颜色的那个；再保证和底色拉开对比
  function pickTavernAccent(dark) {
    let best = null;
    try {
      const cs = P.getComputedStyle(D.documentElement);
      for (const n of ['--SmartThemeQuoteColor', '--SmartThemeUnderlineColor', '--SmartThemeEmColor']) {
        const v = cs.getPropertyValue(n).trim(); if (!v) continue;
        const c = rgbOf(v); if (c && (!best || chroma(c) > chroma(best) + 0.04)) best = c;
      }
    } catch {}
    if (!best) best = dark ? [106, 169, 255] : [47, 111, 214];
    if (!dark && lumA(best) > 0.72) best = mixC(best, [0, 0, 0], 0.5);
    if (dark && lumA(best) < 0.3) best = mixC(best, [255, 255, 255], 0.45);
    return best;
  }
  function pickAccent(dark) {
    let best = null;
    if (S.theme === 'follow') {
      const cs = P.getComputedStyle(D.documentElement);
      for (const n of ['--SmartThemeQuoteColor', '--SmartThemeUnderlineColor', '--SmartThemeEmColor']) { const v = cs.getPropertyValue(n).trim(); if (!v) continue; const c = rgbOf(v); if (!best || chroma(c) > chroma(best) + 0.04) best = c; }
    }
    if (!best) best = (S.theme === 'light' || (S.theme === 'device' && !dark)) ? [47, 111, 214] : [106, 169, 255];
    if (!dark && lumA(best) > 0.72) best = mixC(best, [0, 0, 0], 0.5);
    if (dark && lumA(best) < 0.3) best = mixC(best, [255, 255, 255], 0.45);
    return best;
  }
  function currentBackgroundImage() {
    try {
      const nodes = ['bg1', 'bg_custom'].map(id => D.getElementById(id)).concat(D.body);
      for (const node of nodes) {
        if (!node) continue;
        const image = P.getComputedStyle(node).backgroundImage;
        if (image && image !== 'none') return image;
      }
    } catch {}
    return 'none';
  }

  // 预览原地更新：只改变化的节点，毛玻璃层不重建，避免闪烁。
  function morph(a, b) {
    if (a.nodeType === 3) { if (a.data !== b.data) a.data = b.data; return; }
    for (const { name } of [...a.attributes]) if (!b.hasAttribute(name) && !(name === 'style' && a.dataset?.keepstyle)) a.removeAttribute(name);
    for (const { name, value } of [...b.attributes]) if (a.getAttribute(name) !== value && !(name === 'style' && a.dataset?.keepstyle)) a.setAttribute(name, value);
    if (a.nodeName === 'INPUT') a.checked = b.checked;
    if (!a.dataset?.keep) morphKids(a, [...b.childNodes]);
  }
  function morphKids(parent, next) {
    const key = n => n.nodeName + '|' + (n.classList?.[0] || '');
    const pool = [...parent.childNodes];
    next.forEach((n, i) => {
      const at = pool.findIndex(o => key(o) === key(n));
      const node = at < 0 ? n : pool.splice(at, 1)[0];
      if (node !== n) morph(node, n);
      if (parent.childNodes[i] !== node) parent.insertBefore(node, parent.childNodes[i] || null);
    });
    pool.forEach(n => n.remove());
  }
  // 按真实主面板宽度排版，再等比缩放进预览，换行位置与真机一致。
  function mountScaled(pv, next, W) {
    if (!pv.firstElementChild) pv.append(next); else morph(pv.firstElementChild, next);
    if (pv._scaleRaf) P.cancelAnimationFrame(pv._scaleRaf);
    pv._scaleRaf = P.requestAnimationFrame(() => {
      pv._scaleRaf = 0;
      const card = pv.querySelector('.scrmgr-pv-main'), wrap = pv.querySelector('.scrmgr-pvscale'); if (!card || !wrap) return;
      const wStr = W + 'px'; if (wrap.style.width !== wStr) wrap.style.width = wStr;
      const k = Math.min(1, card.clientWidth / W || 1);
      const tStr = `scale(${k})`; if (wrap.style.transform !== tStr) { wrap.style.transform = tStr; wrap.style.transformOrigin = '0 0'; }
      const h0 = Math.ceil(wrap.offsetHeight * k) + 'px';
      if (card.style.height !== h0) { card.style.setProperty('height', h0, 'important'); card.style.setProperty('max-height', 'none', 'important'); }
      const pvh = (parseFloat(h0) + 20) + 'px';
      if (pv.style.height !== pvh) { pv.style.height = pvh; pv.style.minHeight = '0'; }
    });
  }
  const realWidth = node => node?.clientWidth || el.win?.clientWidth || Math.min(P.innerWidth, 420);
  function dlgAppearance() {
    const theme = h('select', { class: 'scrmgr-sel' }, [
      h('option', { value: 'follow' }, '跟随酒馆主题'), h('option', { value: 'device' }, '跟随设备日夜间模式'), h('option', { value: 'light' }, '独立浅色'), h('option', { value: 'dark' }, '独立深色'),
    ]); theme.value = S.theme;
    const material = h('select', { class: 'scrmgr-sel' }, [
      h('option', { value: 'inherit' }, '跟随酒馆（继承当前主题）'), h('option', { value: 'classic' }, '经典平铺'), h('option', { value: 'frosted' }, '磨砂玻璃'), h('option', { value: 'liquid' }, '液态玻璃'),
    ]); material.value = S.material || 'frosted';
    let opacity = Number.isFinite(Number(S.glassOpacity)) ? Number(S.glassOpacity) : 82, blur = Number.isFinite(Number(S.glassBlur)) ? Number(S.glassBlur) : 14;
    const opacityOut = h('output', { class: 'scrmgr-fl-out' }, opacity + '%'), blurOut = h('output', { class: 'scrmgr-fl-out' }, blur + 'px');
    const opacityIn = h('input', { type: 'range', min: 10, max: 96, step: 1, value: opacity, oninput: () => { opacity = Number(opacityIn.value); opacityOut.textContent = opacity + '%'; } });
    const blurIn = h('input', { type: 'range', min: 0, max: 24, step: 1, value: blur, oninput: () => { blur = Number(blurIn.value); blurOut.textContent = blur + 'px'; } });
    const ctl = h('select', { class: 'scrmgr-sel' }, [h('option', { value: 'native' }, '原生控件'), h('option', { value: 'capsule' }, '胶囊控件'), h('option', { value: 'inherit_capsule' }, '继承胶囊（跟随主题色）'), h('option', { value: 'inherit_capsule_accent' }, '继承胶囊（自带高对比色）')]); ctl.value = S.ctl;
    const pins = { arrows: !!S.pin?.arrows, edit: !!S.pin?.edit, del: !!S.pin?.del };
    let borders = { ...S.borders };
    const borderChecks = {};
    const borderGrid = h('div', { class: 'scrmgr-bd-grid' }, [
      ['panel', '面板'], ['folder', '文件夹'], ['row', '条目'], ['btn', '按钮']
    ].map(([k, t]) => {
      const ck = h('input', { type: 'checkbox', class: 'scrmgr-ck', checked: !!borders[k], onchange: () => { borders[k] = ck.checked; preview(); } });
      borderChecks[k] = ck;
      return h('label', { class: 'scrmgr-bd-chip' }, [ck, t]);
    }));
    const syncBorderChecks = () => Object.keys(borderChecks).forEach(k => { borderChecks[k].checked = !!borders[k]; });
    const borderModeRow = h('div', { class: 'scrmgr-appearance' }, [lbl('描边显示（自选）'), borderGrid]);
    let edgeLight = S.glassEdge !== false;
    const edgeToggle = h('input', { type: 'checkbox', class: 'scrmgr-sw', checked: edgeLight, onchange: () => { edgeLight = edgeToggle.checked; preview(); } });
    const edgeRow = h('label', { class: 'scrmgr-pk' }, [h('span', { style: 'flex:1' }, '启用玻璃厚度光'), edgeToggle]);
    const edgeStyle = h('select', { class: 'scrmgr-sel' }, [
      h('option', { value: 'corner' }, '局部角光（左上主光 / 右下辅光）'),
      h('option', { value: 'full' }, '全包围厚度光'),
      h('option', { value: 'diffuse' }, '扩散渐变高光'),
    ]);
    edgeStyle.value = S.glassEdgeStyle || 'corner';
    const edgeStyleRow = h('div', { class: 'scrmgr-edge-style' }, [lbl('高光风格'), edgeStyle]);
    let folderArcVisible = S.folderArcVisible !== false;
    const folderArcToggle = h('input', { type: 'checkbox', class: 'scrmgr-sw', checked: folderArcVisible, onchange: () => { folderArcVisible = folderArcToggle.checked; preview(); } });
    const folderArcRow = h('label', { class: 'scrmgr-pk scrmgr-folder-arc-toggle' }, [h('span', { style: 'flex:1' }, '显示文件夹色弧'), folderArcToggle]);
    const folderArcHint = h('div', { class: 'scrmgr-meta', style: 'display:none' });
    const folderTheme = h('select', { class: 'scrmgr-sel' }, [
      h('option', { value: 'normal' }, '普通文件夹样式'),
      h('option', { value: 'tint' }, '柔和整行染色'),
      h('option', { value: 'solid' }, '全色条目'),
    ]);
    folderTheme.value = S.folderRowTheme || 'tint';
    const folderThemeRow = h('div', { class: 'scrmgr-folder-theme' }, [lbl('文件夹条目主题'), folderTheme, null]);
    let folderRowOpacity = Number.isFinite(Number(S.folderRowOpacity)) ? Number(S.folderRowOpacity) : 76;
    const folderRowOpacityOut = h('output', { class: 'scrmgr-fl-out' }, folderRowOpacity + '%');
    const folderRowOpacityIn = h('input', { type: 'range', min: 0, max: 100, step: 1, value: folderRowOpacity, oninput: () => { folderRowOpacity = Number(folderRowOpacityIn.value); folderRowOpacityOut.textContent = folderRowOpacity + '%'; } });
    const folderRowOpacityRow = h('div', { class: 'scrmgr-folder-solid-opacity' }, [lbl('全色条目染色透明度'), h('div', { class: 'scrmgr-fl-rg' }, [folderRowOpacityIn, folderRowOpacityOut])]);
    const edgeReflect = h('select', { class: 'scrmgr-sel' }, [
      h('option', { value: 'default' }, '默认（不做额外取色）'),
      h('option', { value: 'white' }, '强制白光（不反射颜色）'),
      h('option', { value: 'self' }, '反射自身（读取本文件夹色弧）'),
      h('option', { value: 'adjacent' }, '反射相邻（右上取上方，右下/左下取下方色弧）'),
    ]);
    edgeReflect.value = S.glassEdgeReflect || 'adjacent';
    const edgeReflectRow = h('div', { class: 'scrmgr-edge-reflect' }, [lbl('局部光反射来源'), edgeReflect]);
    const diffuseReflect = h('select', { class: 'scrmgr-sel' }, [['default', '默认'], ['white', '纯白光'], ['self', '反射自身（加强本文件夹颜色）'], ['adjacent', '反射相邻（上沿取上方，下沿取下方）']].map(([v, t]) => h('option', { value: v }, t)));
    diffuseReflect.value = S.diffuseReflect;
    const diffuseReflectRow = h('div', { class: 'scrmgr-edge-reflect' }, [lbl('扩散光反射来源'), diffuseReflect]);
    let diffusePanelLayer = S.diffusePanelLayer === 'over' ? 'over' : 'under';
    let diffusePanelTL = S.diffusePanelTL === true;
    let diffusePanelBR = S.diffusePanelBR === true;
    let diffuseBtnOpacity = Math.max(0, Math.min(100, Number(S.diffuseBtnOpacity ?? 100)));
    const syncDiffusePv = () => {
      pv.dataset.diffusePanelLayer = diffusePanelLayer;
      pv.dataset.diffusePanelTl = diffusePanelTL ? 'on' : 'off';
      pv.dataset.diffusePanelBr = diffusePanelBR ? 'on' : 'off';
      pv.style.setProperty('--p-diffuse-btn-op', (diffuseBtnOpacity / 100).toFixed(2));
    };
    const dpLayerSel = h('select', { class: 'scrmgr-sel', onchange: e => { e.stopPropagation(); diffusePanelLayer = dpLayerSel.value; syncDiffusePv(); } }, [['under', '垫在面板之下（不挡内容，默认）'], ['over', '盖在面板之上（旧效果）']].map(([v, t]) => h('option', { value: v }, t)));
    dpLayerSel.value = diffusePanelLayer;
    const dpTLCheck = h('input', { type: 'checkbox', class: 'scrmgr-sw', checked: diffusePanelTL, onchange: e => { e.stopPropagation(); diffusePanelTL = dpTLCheck.checked; syncDiffusePv(); } });
    const dpBRCheck = h('input', { type: 'checkbox', class: 'scrmgr-sw', checked: diffusePanelBR, onchange: e => { e.stopPropagation(); diffusePanelBR = dpBRCheck.checked; syncDiffusePv(); } });
    const dbOpOut = h('output', { class: 'scrmgr-fl-out' }, diffuseBtnOpacity + '%');
    const dbOpIn = h('input', { type: 'range', min: 0, max: 100, step: 1, value: diffuseBtnOpacity, oninput: e => { e.stopPropagation(); diffuseBtnOpacity = Number(dbOpIn.value); dbOpOut.textContent = diffuseBtnOpacity + '%'; syncDiffusePv(); } });
    const diffuseExtraRow = h('div', { class: 'scrmgr-appearance' }, [
      lbl('面板扩散光层级（大/小/弹窗面板）'), dpLayerSel,
      h('label', { class: 'scrmgr-pk' }, [h('span', { style: 'flex:1' }, '面板光 · 左上角'), dpTLCheck]),
      h('label', { class: 'scrmgr-pk' }, [h('span', { style: 'flex:1' }, '面板光 · 右下角'), dpBRCheck]),
      lbl('按钮与条目扩散光透明度'), h('div', { class: 'scrmgr-fl-rg' }, [dbOpIn, dbOpOut]),
    ]);
    let liquidRefract = S.liquidRefract !== false;
    const liquidRefractToggle = h('input', { type: 'checkbox', class: 'scrmgr-sw', checked: liquidRefract, onchange: e => { liquidRefract = e.target.checked; pv.dataset.liquidRefract = liquidRefract ? 'on' : 'off'; } });
    const liquidRefractRow = h('label', { class: 'scrmgr-pk' }, [h('span', { style: 'flex:1' }, '玻璃折射扭曲（关更省电流畅）'), liquidRefractToggle]);
    const glass = h('div', { class: 'scrmgr-appearance' }, [liquidRefractRow, lbl('玻璃不透明度'), h('div', { class: 'scrmgr-fl-rg' }, [opacityIn, opacityOut]), lbl('面板模糊程度'), h('div', { class: 'scrmgr-fl-rg' }, [blurIn, blurOut]), folderThemeRow, folderRowOpacityRow, edgeRow, edgeStyleRow, edgeReflectRow, diffuseReflectRow, diffuseExtraRow]);
    const themeHint = h('div', { class: 'scrmgr-meta', style: 'margin-top:-5px;margin-bottom:3px;line-height:1.6' });
    const POSTER_DEFAULT = { theme: 'dark', material: 'frosted', glassOpacity: 74, glassBlur: 16, folderRowTheme: 'tint', folderArcVisible: false, glassEdge: true, glassEdgeStyle: 'full', ctl: 'capsule', sbFloat: true, sbStyle: 'wide' };
    let posterTheme = !!S.posterTheme, activePreset = S.activePreset || (posterTheme ? 'builtin_poster' : '');
    const snapshotCfg = () => ({ posterTheme, borders: { ...borders }, theme: theme.value, material: material.value, liquidRefract, glassOpacity: opacity, glassBlur: blur, glassEdge: edgeLight, glassEdgeStyle: edgeStyle.value, glassEdgeReflect: edgeReflect.value, diffuseReflect: diffuseReflect.value, diffusePanelLayer, diffusePanelTL, diffusePanelBR, diffuseBtnOpacity, folderRowTheme: folderTheme.value, folderArcVisible, folderRowOpacity, ctl: ctl.value, sbFloat: posterTheme ? true : S.sbFloat, sbStyle: posterTheme ? 'wide' : S.sbStyle });
    const applyCfgToDraft = (cfg, isPoster = false) => {
      posterTheme = isPoster || !!cfg.posterTheme;
      borders = normBorders(cfg.borders, cfg.borderMode, cfg.noBorder); syncBorderChecks();
      theme.value = cfg.theme || 'dark';
      material.value = cfg.material || 'frosted';
      liquidRefract = cfg.liquidRefract !== false; liquidRefractToggle.checked = liquidRefract;
      opacity = Math.max(10, Math.min(96, Number(cfg.glassOpacity ?? 74)));
      blur = Math.max(0, Math.min(24, Number(cfg.glassBlur ?? 16)));
      opacityIn.value = opacity; opacityOut.textContent = opacity + '%';
      blurIn.value = blur; blurOut.textContent = blur + 'px';
      folderTheme.value = cfg.folderRowTheme || 'tint';
      folderArcVisible = cfg.folderArcVisible !== false; folderArcToggle.checked = folderArcVisible;
      folderRowOpacity = Number(cfg.folderRowOpacity ?? folderRowOpacity);
      folderRowOpacityIn.value = folderRowOpacity; folderRowOpacityOut.textContent = folderRowOpacity + '%';
      edgeLight = cfg.glassEdge !== false; edgeToggle.checked = edgeLight;
      edgeStyle.value = cfg.glassEdgeStyle || 'full';
      edgeReflect.value = cfg.glassEdgeReflect || 'adjacent';
      diffuseReflect.value = cfg.diffuseReflect || 'default';
      diffusePanelLayer = cfg.diffusePanelLayer === 'over' ? 'over' : 'under'; dpLayerSel.value = diffusePanelLayer;
      diffusePanelTL = cfg.diffusePanelTL === true; dpTLCheck.checked = diffusePanelTL;
      diffusePanelBR = cfg.diffusePanelBR === true; dpBRCheck.checked = diffusePanelBR;
      diffuseBtnOpacity = Math.max(0, Math.min(100, Number(cfg.diffuseBtnOpacity ?? 100))); dbOpIn.value = diffuseBtnOpacity; dbOpOut.textContent = diffuseBtnOpacity + '%';
      ctl.value = cfg.ctl || 'capsule';
      drawPresets(); preview();
    };
    const presetBox = h('div', { class: 'scrmgr-preset-list' });
    const drawPresets = () => {
      presetBox.textContent = '';
      presetBox.append(h('div', { class: 'scrmgr-preset-row' + (activePreset === 'builtin_poster' && posterTheme ? ' on' : '') }, [
        h('span', { class: 'scrmgr-preset-nm', onclick: () => { activePreset = 'builtin_poster'; applyCfgToDraft(POSTER_DEFAULT, true); toast('已切换到柔雾暗墨主题'); } }, '柔雾暗墨'),
        h('span', { class: 'scrmgr-bd' }, '内置'),
        btn('恢复默认', () => { activePreset = 'builtin_poster'; applyCfgToDraft(POSTER_DEFAULT, true); toast('已恢复柔雾暗墨默认参数'); }),
      ]));
      (S.presets || []).forEach((p, idx) => {
        presetBox.append(h('div', { class: 'scrmgr-preset-row' + (activePreset === p.id ? ' on' : '') }, [
          h('span', { class: 'scrmgr-preset-nm', onclick: () => { activePreset = p.id; applyCfgToDraft(p.cfg, !!p.cfg?.posterTheme); toast(`已套用「${p.name}」`); } }, p.name),
          btn('覆盖', () => { p.cfg = snapshotCfg(); save(); toast(`已覆盖「${p.name}」`); }),
          btn('重命名', () => { const nm = P.prompt('输入新预设名称', p.name); if (nm && nm.trim()) { p.name = nm.trim(); save(); drawPresets(); } }),
          btn('删', () => { S.presets.splice(idx, 1); if (activePreset === p.id) activePreset = ''; save(); drawPresets(); }, 'dng'),
        ]));
      });
      presetBox.append(h('div', { class: 'scrmgr-gr', style: 'margin-top:2px' }, [
        btn('＋ 保存当前为新预设', () => {
          const nm = P.prompt('给这个外观预设起个名字', posterTheme ? '我的柔雾主题' : '我的外观');
          if (!nm || !nm.trim()) return;
          const id = uid();
          S.presets.push({ id, name: nm.trim(), cfg: snapshotCfg() });
          activePreset = id; save(); drawPresets(); toast(`已保存预设「${nm.trim()}」`);
        }),
        posterTheme ? btn('退出柔雾暗墨', () => { posterTheme = false; activePreset = ''; preview(); drawPresets(); }) : null,
      ]));
    };
    const themeWrap = h('div', { class: 'scrmgr-appearance' }, [lbl('主题来源'), theme, themeHint]);
    const ctlWrap = h('div', { class: 'scrmgr-appearance' }, [lbl('控件样式'), ctl]);
    const controls = h('div', { class: 'scrmgr-appearance' }, [lbl('快捷预设'), presetBox, themeWrap, lbl('界面材质'), material, borderModeRow, folderArcRow, folderArcHint, glass, ctlWrap, lbl('列表字体'), h('button', { class: 'scrmgr-b', style: 'min-height:40px', onclick: () => { dlgFont(); } }, '调整字体大小 ›')]);
    const pv = h('div', { class: 'scrmgr-pv' });
    const preview = () => {
      const mat = material.value;
      const flatMat = mat === 'classic' || mat === 'inherit';
      themeWrap.style.display = posterTheme ? 'none' : '';
      ctlWrap.style.display = posterTheme ? 'none' : '';
      glass.style.display = flatMat ? 'none' : '';
      liquidRefractRow.style.display = mat === 'liquid' ? '' : 'none';
      pv.dataset.liquidRefract = liquidRefract ? 'on' : 'off';
      const noBorder = !anyBorder(borders);
      edgeRow.style.display = noBorder || posterTheme || flatMat ? 'none' : '';
      folderThemeRow.style.display = posterTheme || flatMat ? 'none' : '';
      folderArcHint.textContent = mat === 'inherit' ? '当前直接继承酒馆主题配色、边框与字体，已自动隐藏玻璃专属选项。' : '';
      folderRowOpacityRow.style.display = posterTheme || flatMat || folderTheme.value !== 'solid' ? 'none' : '';
      edgeStyleRow.style.display = noBorder || posterTheme || flatMat || !edgeLight ? 'none' : '';
      edgeReflectRow.style.display = noBorder || posterTheme || flatMat || !edgeLight || edgeStyle.value !== 'corner' ? 'none' : '';
      diffuseReflectRow.style.display = noBorder || posterTheme || flatMat || !edgeLight || edgeStyle.value !== 'diffuse' ? 'none' : '';
      diffuseExtraRow.style.display = noBorder || posterTheme || flatMat || !edgeLight || edgeStyle.value !== 'diffuse' ? 'none' : '';
      const dark = themeIsDark(posterTheme ? 'dark' : theme.value);
      const keep = S.theme; S.theme = posterTheme ? 'dark' : theme.value; const acc = pickAccent(dark); S.theme = keep;
      pv.className = `scrmgr-pv ${mat}` + (posterTheme && mat !== 'inherit' ? ' poster' : '') + (!flatMat ? ` folder-${posterTheme ? 'tint' : folderTheme.value}` : '') + ` folder-arc-${folderArcVisible ? 'on' : 'off'}` + (S.swColor !== false ? ' sw-color' : '') + (!noBorder && !posterTheme && !flatMat && edgeLight ? ` edge-on ${edgeStyle.value}` : '') + (!noBorder && !posterTheme && !flatMat && edgeLight && edgeStyle.value !== 'full' ? ` reflect-${edgeStyle.value === 'diffuse' ? diffuseReflect.value : edgeReflect.value}` : '');
      pv.dataset.ctl = ctl.value;
      pv.dataset.mode = dark ? 'dark' : 'light';
      pv.dataset.bdPanel = borders.panel ? 'on' : 'off';
      pv.dataset.bdFolder = borders.folder ? 'on' : 'off';
      pv.dataset.bdRow = borders.row ? 'on' : 'off';
      pv.dataset.bdBtn = borders.btn ? 'on' : 'off';
      pv.dataset.diffusePanelLayer = diffusePanelLayer;
      pv.dataset.diffusePanelTl = diffusePanelTL ? 'on' : 'off';
      pv.dataset.diffusePanelBr = diffusePanelBR ? 'on' : 'off';
      const vars = { '--p-diffuse-btn-op': String((diffuseBtnOpacity / 100).toFixed(2)), '--pbase': dark ? '#121215' : '#f6f6f8', '--pfg': dark ? '#ececf0' : '#222228', '--pacc': hex(acc), '--pknob': lumA(acc) > 0.6 ? '#26262b' : '#fff', '--pop': flatMat ? '100%' : opacity + '%', '--pblur': flatMat ? '0px' : Math.round(blur * .28) + 'px', '--pfolder-solid-opacity': folderRowOpacity + '%', '--pfolder-solid-off-opacity': Math.round(folderRowOpacity * .36) + '%' };
      themeHint.textContent = theme.value === 'device' ? `当前：${dark ? '夜间' : '日间'}` : ''; themeHint.style.display = themeHint.textContent ? '' : 'none';
      Object.entries(vars).forEach(([k, v]) => pv.style.setProperty(k, v));
      const item = (name, on, folder, ownAccent, upperAccent, lowerAccent) => h('div', { class: 'scrmgr-pv-row' + (folder ? ' fd' : '') + (on ? '' : ' off'), style: folder ? `--p-row-accent:${ownAccent || 'var(--pacc)'};--p-upper-accent:${upperAccent || '#ffffff'};--p-lower-accent:${lowerAccent || '#ffffff'}` : '' }, [
        S.drag === false ? null : h('span', {}, '☰'),
        ...(folder ? [h('i', { class: 'fa-solid fa-folder scrmgr-pv-folder-icon' })] : []),
        h('span', { class: 'scrmgr-pv-nm' }, name),
        ...[[pins.arrows, 'fa-arrow-up'], [pins.arrows, 'fa-arrow-down'], [pins.edit, 'fa-pen'], [pins.del, 'fa-trash'], [!(pins.arrows && pins.edit && pins.del), '⋯']].filter(x => x[0]).map(x => h('span', { class: 'scrmgr-pv-b' }, x[1].startsWith('fa-') ? h('i', { class: 'fa-solid ' + x[1] }) : x[1])),
        ctl.value === 'capsule' ? h('span', { class: 'scrmgr-pv-sw is-round' + (on ? ' on' : ''), style: 'border-radius:9px!important' }) : (ctl.value === 'inherit_capsule' || ctl.value === 'inherit_capsule_accent') ? h('input', { type: 'checkbox', class: 'scrmgr-sw scrmgr-pv-real-sw', checked: on, disabled: true }) : h('input', { type: 'checkbox', checked: on, disabled: true, style: 'appearance:auto;-webkit-appearance:checkbox;width:18px;height:18px' }),
        ...(folder ? [h('span', { class: 'scrmgr-folder-arc-layer', 'aria-hidden': 'true' })] : []),
      ]);
      const root = P.getComputedStyle(D.documentElement), body = P.getComputedStyle(D.body);
      const bg = currentBackgroundImage();
      const ink = root.getPropertyValue('--SmartThemeBodyColor').trim() || body.color;
      const bgVal = bg || 'none';
      if (pv.dataset._bg !== bgVal) { pv.dataset._bg = bgVal; pv.style.backgroundImage = bgVal; pv.style.backgroundSize = 'cover'; pv.style.backgroundPosition = 'center'; }
      pv.style.setProperty('--pink', ink); pv.style.setProperty('--pfont', body.fontFamily);
      pv.style.setProperty('--pchat', root.getPropertyValue('--SmartThemeBlurTintColor').trim() || 'var(--pbase)');
      if (theme.value === 'follow') pv.style.setProperty('--pfg', ink);
      morphKids(pv, [h('div', { class: 'scrmgr-pv-back' }, '这是一段聊天正文，用来看面板透明和模糊的效果。'.repeat(8)), h('div', { class: 'scrmgr-pv-win' }, el.root.classList.contains('stmgr-for-regex') ? [item('默认分组', true, true, '', '', '#E83E8C'), item('示例分组（玫红）', true, true, '#E83E8C', '#ffffff', ''), item('已启用的正则', true), item('已关闭的正则', false)] : [item('示例文件夹（玫红）', true, true, '#E83E8C', '#ffffff', '#159E92'), item('下方示例文件夹（水鸭绿）', true, true, '#159E92', '#E83E8C', '#ffffff'), item('已启用的脚本', true), item('已关闭的脚本', false)])]);
      try { quickConfigPreviewRefresh?.({ posterTheme, borders: { ...borders }, theme: theme.value, material: mat, edgeLight, edgeStyle: edgeStyle.value, edgeReflect: edgeReflect.value, diffuseReflect: diffuseReflect.value, folderRowTheme: folderTheme.value, folderArcVisible, folderRowOpacity, glassOpacity: opacity, glassBlur: blur, ctl: ctl.value }); } catch {}
    };
    let pvFrame = 0;
    const queuePreview = () => { if (!pvFrame) pvFrame = P.requestAnimationFrame(() => { pvFrame = 0; preview(); }); };
    controls.addEventListener('input', queuePreview); controls.addEventListener('change', queuePreview);
    controls.prepend(h('div', { class: 'scrmgr-pvwrap' }, pv)); drawPresets(); preview();
    appearancePreviewRefresh = preview;
    modal('外观与材质', controls, [{ text: '取消' }, { text: '应用', cls: 'pri', closeFirst: true, fn: () => { Object.assign(S, { posterTheme, borders: { ...borders }, activePreset, sbStyle: posterTheme ? 'wide' : S.sbStyle, sbFloat: posterTheme ? true : S.sbStyle !== 'dock', theme: theme.value, material: material.value, liquidRefract, glassOpacity: opacity, glassBlur: blur, glassEdge: edgeLight, glassEdgeStyle: edgeStyle.value, glassEdgeReflect: edgeReflect.value, diffuseReflect: diffuseReflect.value, diffusePanelLayer, diffusePanelTL, diffusePanelBR, diffuseBtnOpacity, folderRowTheme: folderTheme.value, folderArcVisible, folderRowOpacity, ctl: ctl.value }); save(); applyTheme(); render(); updBar(); toast('外观设置已应用'); } }], { wide: true, onClose: () => { if (appearancePreviewRefresh === preview) appearancePreviewRefresh = null; } });
  }

  if (S.sticky === undefined) S.sticky = true;
  let prefTimer = 0;
  // 等开关动画走完再重建长列表，连点时只重建一次。
  const laterRender = () => { clearTimeout(prefTimer); prefTimer = setTimeout(() => { render(); updStuck(); }, 220); };
  function dlgPrefs() {
    try { applySharedPrefs(window.__stmgr_coord?.getSharedPrefs?.()); } catch {}
    const syncPref = p => { try { window.__stmgr_coord?.setSharedPrefs?.(p, 'script'); } catch {} };
    const arcSel = h('select', { class: 'scrmgr-sel', style: 'width:auto', onchange: e => { S.stickyArc = e.target.value; save(); updStuck(); syncPref({ stickyArc: S.stickyArc }); } }, [['follow', '跟随条目'], ['on', '开'], ['off', '关']].map(([v, t]) => h('option', { value: v }, t)));
    arcSel.value = S.stickyArc || 'follow';
    const sw = (text, on, fn) => h('label', { class: 'scrmgr-pk' }, [h('span', { style: 'flex:1' }, text), h('input', { type: 'checkbox', class: 'scrmgr-sw', checked: on, onchange: e => { fn(e.target.checked); save(); laterRender(); updStuck(); } })]);
    modal('偏好', h('div', {}, [
      lbl('文件夹'),
      sw('标题吸顶（点一下收起）', !!S.sticky, v => { S.sticky = v; syncPref({ sticky: v }); }),
      sw('吸顶跟随文件夹颜色', S.stickyColor !== false, v => { S.stickyColor = v; syncPref({ stickyColor: v }); }),
      h('label', { class: 'scrmgr-pk' }, [h('span', { style: 'flex:1' }, '吸顶色弧'), arcSel]),
      sw('文件夹开关跟随选色', S.swColor !== false, v => { S.swColor = v; applyTheme(); syncPref({ swColor: v }); }),
      sw('手风琴模式', !!S.accordion, v => { S.accordion = v; if (v) { const first = Object.keys(S.open).find(k => S.open[k]); S.open = first ? { [first]: true } : {}; } syncPref({ accordion: v }); }),
      lbl('拖动排序'),
      sw('显示条目拖动条 ☰', S.drag !== false, v => { S.drag = v; }),
      sw('显示按钮排序拖动条 ☰', S.btnDrag !== false, v => { S.btnDrag = v; syncPref({ btnDrag: v }); }),
      lbl('常驻按键'),
      ...[['arrows', '上下箭头'], ['edit', '编辑（铅笔）'], ['del', '删除（垃圾桶）']].map(([k, t]) => sw(t, !!S.pin?.[k], v => { S.pin = { ...S.pin, [k]: v }; })),
      lbl('工具栏'),
      h('button', { class: 'scrmgr-b', style: 'width:100%;min-height:40px;margin-bottom:6px', onclick: () => { dlgToolExternal(); } }, '自定义工具按钮外显 ›'),
      h('button', { class: 'scrmgr-b', style: 'width:100%;min-height:40px;margin-bottom:6px', onclick: () => { dlgSbBar(); } }, '主面板底栏按钮 ›'),
      lbl('搜索与视图'),
      sw('范围标签选中强调色（全局 / 预设 / 角色卡）', S.tabAccent !== false, v => { S.tabAccent = v; applyTheme(); syncPref({ tabAccent: v }); }),
      sw('筛选状态：主面板与快捷面板互通', !!S.vmSync, v => { S.vmSync = v; if (v) S.vm.quick.filter = S.vm.main.filter; paintVm(); }),
      sw('处理重复点「返回」时回到导入面板', !!S.dupBackToImport, v => { S.dupBackToImport = v; }),
      h('button', { class: 'scrmgr-b', style: 'width:100%;min-height:40px;margin-bottom:6px', onclick: () => { dlgHighlight(); } }, '搜索高亮设置 ›'),
      h('button', { class: 'scrmgr-b', style: 'width:100%;min-height:40px;margin-bottom:6px', onclick: () => { dlgVm('main'); } }, '列表视图 · 主面板 ›'),
      h('button', { class: 'scrmgr-b', style: 'width:100%;min-height:40px', onclick: () => { dlgQuickCfg(); } }, '快捷面板配置 ›'),
      lbl('悬浮球与入口'),
      h('button', { class: 'scrmgr-b', style: 'width:100%;min-height:40px', onclick: () => { dlgBall(); } }, '悬浮球设置 ›'),
      lbl('索引缓存'),
      h('button', { class: 'scrmgr-b', style: 'width:100%;min-height:40px', onclick: () => { dlgIndexCache(); } }, '持久化索引存储设置 ›'),
    ]), [{ text: '完成', cls: 'pri' }]);
  }
  function updStuck() {
    if (!el.stuck) return;
    let hit = null;
    if (S.sticky && !q.trim() && el.list.offsetParent) {
      const top = el.list.getBoundingClientRect().top;
      for (const r of el.list.querySelectorAll('.scrmgr-row.fd')) {
        if (!S.open[r.dataset.id] || r.getBoundingClientRect().top >= top) continue;
        let last = r; while (last.nextElementSibling && last.nextElementSibling.matches('.sub,.scrmgr-tray')) last = last.nextElementSibling;
        if (last.getBoundingClientRect().bottom > top + 40) { hit = r; break; }
      }
    }
    if (!hit) { el.stuck._want = false; if (!el.stuck.hidden && !el.stuck._h) {
      el.stuck._h = 1;
      const a = el.stuck.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-6px)' }], { duration: 160, easing: 'ease-in', fill: 'forwards' });
      a.onfinish = () => { a.cancel(); el.stuck._h = 0; if (!el.stuck._want) el.stuck.hidden = true; };
    } return; }
    el.stuck._want = true; const wasHidden = el.stuck.hidden || el.stuck._h; el.stuck.getAnimations().forEach(a => a.cancel()); el.stuck._h = 0; el.stuck.hidden = false;
    if (wasHidden) el.stuck.animate([{ opacity: 0, transform: 'translateY(-6px)' }, { opacity: 1, transform: 'none' }], { duration: 180, easing: 'ease-out' });
    const stTop = el.list.offsetTop + 4 + 'px';
    if (el.stuck.style.top !== stTop) el.stuck.style.top = stTop;
    // 颜色与色弧每次都刷新，改偏好或换文件夹颜色后立即生效。
    const own = S.stickyColor !== false && hit.style.getPropertyValue('--scrmgr-row-accent').trim();
    const stk = own || 'var(--scrmgr-acc)';
    if (el.stuck._stk !== stk) { el.stuck._stk = stk; el.stuck.style.setProperty('--stk', stk); }
    const arc = S.stickyArc || 'follow';
    const arcOn = (arc === 'follow' ? S.folderArcVisible !== false : arc === 'on') ? 'on' : 'off';
    if (el.stuck.dataset.arc !== arcOn) el.stuck.dataset.arc = arcOn;
    if (el.stuck.dataset.id !== hit.dataset.id) {
      if (el.stuck.dataset.id) el.stuck.animate([{ opacity: .55 }, { opacity: 1 }], { duration: 140 }); el.stuck.dataset.id = hit.dataset.id; 
      el.stuck.textContent = ''; el.stuck.append(h('span', { class: 'scrmgr-stuck-nm' }, hit.querySelector('.scrmgr-nm .n').textContent.trim()), h('span', { class: 'scrmgr-meta' }, '收起 ▴'));
    }
  }
  function collapseStuck() {
    const id = el.stuck.dataset.id; S.open[id] = false; save(); menuId = ''; render();
    const r = mainRowById.get(id); if (r) el.list.scrollTop += r.getBoundingClientRect().top - el.list.getBoundingClientRect().top - 4;
    updStuck();
  }

  function applyTheme() {
    const dark = themeIsDark(S.theme);
    const acc = pickAccent(dark);
    [el.root, el.quick].forEach(r => {
      if (!r) return;
      r.dataset.theme = S.theme === 'device' ? (dark ? 'dark' : 'light') : S.theme; r.dataset.mode = dark ? 'dark' : 'light'; r.dataset.ctl = S.ctl; r.dataset.material = S.material || 'frosted'; r.dataset.liquidRefract = S.liquidRefract !== false ? 'on' : 'off';
      r.dataset.folderRowTheme = ['normal', 'tint', 'solid'].includes(S.folderRowTheme) ? S.folderRowTheme : 'tint';
      const arc = r === el.quick ? S.quickArc || 'follow' : 'follow';
      r.dataset.folderArc = arc === 'on' || (arc === 'follow' && S.folderArcVisible !== false) ? 'on' : 'off';
      const sw = r === el.quick ? S.quickSw || 'follow' : 'follow';
      r.dataset.swColor = sw === 'on' || (sw === 'follow' && S.swColor !== false) ? 'on' : 'off';
      r.dataset.tabAccent = S.tabAccent !== false ? 'on' : 'off';
      r.style.setProperty('--scrmgr-folder-solid-opacity', `${S.folderRowOpacity ?? 76}%`);
      r.style.setProperty('--scrmgr-folder-solid-off-opacity', `${Math.round((S.folderRowOpacity ?? 76) * .36)}%`);
      r.dataset.poster = S.posterTheme ? 'on' : 'off';
      r.dataset.bdPanel = S.borders.panel ? 'on' : 'off';
      r.dataset.bdFolder = S.borders.folder ? 'on' : 'off';
      r.dataset.bdRow = S.borders.row ? 'on' : 'off';
      r.dataset.bdBtn = S.borders.btn ? 'on' : 'off';
      r.style.setProperty('--scrmgr-base', S.posterTheme && dark ? '#0f1014' : dark ? '#121215' : '#f6f6f8');
      r.style.setProperty('--scrmgr-acc', hex(acc)); r.style.setProperty('--scrmgr-knob', lumA(acc) > 0.6 ? '#26262b' : '#ffffff');
      r.style.setProperty('--scrmgr-dim', String(((S.glassOpacity ?? 82) * 0.0033).toFixed(3)));
      r.style.setProperty('--scrmgr-glass-opacity', `${S.glassOpacity ?? 82}%`);
      r.style.setProperty('--scrmgr-glass-blur', `${S.glassBlur ?? 14}px`);
      r.style.setProperty('--scrmgr-glass-main-blur', `${Math.round((S.glassBlur ?? 14) * .28)}px`);
      r.dataset.glassEdge = anyBorder(S.borders) && S.glassEdge !== false ? 'on' : 'off';
      r.dataset.glassEdgeStyle = ['corner', 'full', 'diffuse'].includes(S.glassEdgeStyle) ? S.glassEdgeStyle : 'corner';
      r.dataset.glassReflect = S.glassEdgeReflect;
      r.dataset.diffuseReflect = S.diffuseReflect;
      r.dataset.diffusePanelLayer = S.diffusePanelLayer === 'over' ? 'over' : 'under';
      r.dataset.diffusePanelTl = S.diffusePanelTL === true ? 'on' : 'off';
      r.dataset.diffusePanelBr = S.diffusePanelBR === true ? 'on' : 'off';
      r.style.setProperty('--scrmgr-diffuse-btn-op', String((Math.max(0, Math.min(100, Number(S.diffuseBtnOpacity ?? 100))) / 100).toFixed(2)));
    });
    curDark = dark; try { applyHl(); } catch {}
    try { quickConfigPreviewRefresh?.(); } catch {}
    if (el.theme) el.theme.textContent = '外观';
    if (el.ctl) el.ctl.textContent = ({ native: '原生控件', capsule: '胶囊控件', inherit_capsule: '继承胶囊', inherit_capsule_accent: '继承胶囊·自带' })[S.ctl] || '原生控件';
    try {
      const _snap = getAppearanceSnapshot();
      const _sig = JSON.stringify(_snap);
      if (_sig !== lastThemeSnapSig) {
        lastThemeSnapSig = _sig;
        window.__stmgr_rx?.applySharedTheme?.(_snap);
      }
    } catch {}
  }
  let lastThemeSnapSig = '';
  function getAppearanceSnapshot() {
    const dark = themeIsDark(S.theme);
    const acc = pickAccent(dark);
    return {
      theme: S.theme,
      dark,
      acc: hex(acc),
      knob: lumA(acc) > 0.6 ? '#26262b' : '#ffffff',
      material: S.material || 'frosted',
      liquidRefract: S.liquidRefract !== false,
      ctl: S.ctl,
      folderRowTheme: ['normal', 'tint', 'solid'].includes(S.folderRowTheme) ? S.folderRowTheme : 'tint',
      folderArcVisible: S.folderArcVisible !== false,
      quickArc: S.quickArc || 'follow',
      swColor: S.swColor !== false,
      tabAccent: S.tabAccent !== false,
      quickSw: S.quickSw || 'follow',
      folderRowOpacity: S.folderRowOpacity ?? 76,
      posterTheme: !!S.posterTheme,
      borders: { ...S.borders },
      glassOpacity: S.glassOpacity ?? 82,
      glassBlur: S.glassBlur ?? 14,
      glassEdge: S.glassEdge !== false,
      glassEdgeStyle: ['corner', 'full', 'diffuse'].includes(S.glassEdgeStyle) ? S.glassEdgeStyle : 'corner',
      glassEdgeReflect: S.glassEdgeReflect,
      diffuseReflect: S.diffuseReflect,
      diffusePanelLayer: S.diffusePanelLayer === 'over' ? 'over' : 'under',
      diffusePanelTL: S.diffusePanelTL === true,
      diffusePanelBR: S.diffusePanelBR === true,
      diffuseBtnOpacity: Math.max(0, Math.min(100, Number(S.diffuseBtnOpacity ?? 100))),
      listFontSize: fontSize,
    };
  }
  function openModalOverlay(openFn, forRegex = false) {
    const wasOpen = el.root.classList.contains('on') && !el.root.classList.contains('stmgr-overlay-only');
    if (wasOpen) {
      el.root.classList.toggle('stmgr-for-regex', !!forRegex);
      openFn();
      return;
    }
    el.root.classList.add('on', 'stmgr-overlay-only');
    el.root.classList.toggle('stmgr-for-regex', !!forRegex);
    applyTheme();
    try { liftRoot(el.root); } catch {}
    openFn();
    const watch = new MutationObserver(() => {
      if (!el.root.querySelector('.scrmgr-mask')) {
        watch.disconnect();
        if (el.root.classList.contains('stmgr-overlay-only')) {
          el.root.classList.remove('stmgr-overlay-only', 'stmgr-for-regex', 'on');
          try { el.root.hidePopover?.(); } catch {}
          try { if (el.root.open) el.root.close(); else el.root.removeAttribute('open'); } catch {}
        }
      }
    });
    watch.observe(el.root, { childList: true });
  }
  // 设备日夜间变化：刷新已打开界面及弹窗预览。主题应用会同步更新主/快捷面板、控件配色和搜索高亮。
  const onDeviceSchemeChange = () => {
    if (S.theme === 'device') applyTheme();
    try { appearancePreviewRefresh?.(); } catch {}
    try { highlightPreviewRefresh?.(); } catch {}
  };
  try { deviceScheme?.addEventListener ? deviceScheme.addEventListener('change', onDeviceSchemeChange) : deviceScheme?.addListener?.(onDeviceSchemeChange); } catch {}
  function applyListFontSize(value) {
    const v = clampFontSize(value);
    [el.root, el.quick].forEach(r => r?.style.setProperty('--scrmgr-list-font', v + 'px'));
    try { window.__stmgr_rx?.applySharedFontSize?.(v); } catch {}
  }
  function dlgFont() {
    if (el.fontPanel?.isConnected) return;
    let draft = fontSize;
    const panel = h('div', { class: 'scrmgr-font-panel' });
    // 调字号时先藏起外观弹窗，露出主面板列表；收起后原样回到外观。
    const under = [...el.root.children].filter(n => n.classList.contains('scrmgr-mask'));
    const number = h('input', { class: 'scrmgr-font-number', type: 'number', min: 9, max: 22, step: 1, value: draft });
    const slider = h('input', { class: 'scrmgr-font-slider', type: 'range', min: 9, max: 22, step: 1, value: draft });
    const preview = h('div', { class: 'scrmgr-font-preview' }, [
      h('div', { class: 'scrmgr-font-preview-title' }, '示例脚本名称'),
      h('div', { class: 'scrmgr-meta' }, '18 个脚本 · 预览会同步应用到下方脚本列表')
    ]);
    const paintDraft = () => {
      slider.value = String(draft);
      preview.style.setProperty('--scrmgr-preview-font', draft + 'px');
      applyListFontSize(draft);
    };
    const update = value => {
      draft = clampFontSize(value);
      number.value = String(draft);
      paintDraft();
    };
    slider.addEventListener('input', () => update(slider.value));
    number.addEventListener('input', () => {
      // 不在每次按键后回写 number.value，否则输入 14 会在输入 1 时被强制改回 9。
      const raw = number.value.trim(), n = Number(raw);
      if (raw !== '' && Number.isFinite(n) && n >= 9 && n <= 22) { draft = Math.round(n); paintDraft(); }
    });
    number.addEventListener('change', () => update(number.value));
    const dismiss = keepIt => {
      if (keepIt) { fontSize = draft; jset(K.font, fontSize); toast('字体大小已保存：' + fontSize + 'px'); }
      applyListFontSize(fontSize); panel.remove(); el.fontPanel = null;
      under.forEach(n => { n.style.display = ''; });
    };
    panel.append(
      h('div', { class: 'scrmgr-font-head' }, [h('b', {}, 'Aa 字体大小'), h('button', { class: 'scrmgr-i', title: '关闭', onclick: () => dismiss(false) }, '✕')]),
      h('div', { class: 'scrmgr-font-controls' }, [slider, number, h('span', { class: 'scrmgr-meta' }, 'px')]),
      preview,
      h('div', { class: 'scrmgr-font-actions' }, [btn('取消', () => dismiss(false)), btn('保存', () => dismiss(true), 'pri')])
    );
    under.forEach(n => { n.style.display = 'none'; });
    el.win.append(panel); el.fontPanel = panel; el.fontDismiss = dismiss; update(draft);
  }

  // 顶层承载：使用非模态 dialog + manual Popover。
  // 保留 dialog 外壳，供第三方下拉框通过 select.closest('dialog') 识别容器。
  // 顶层显示只认 :popover-open；dialog.show() / open 属性不作为顶层回退，避免把普通打开状态误判为顶层。
  // Popover 不可用或提升失败时，保留现有 fixed + z-index 普通显示回退。
  // 打开后仍检测下半屏遮挡情况，保留原有诊断提示。
  function liftRoot(root = el.root) {
    try {
      let topOpen = false;
      try { topOpen = root.matches(':popover-open'); } catch {}
      if (!topOpen) {
        // 清理可能残留的普通 dialog 打开状态，确保后续能正常调用 showPopover()。
        try {
          if (root.open && typeof root.close === 'function') root.close();
          else if (root.hasAttribute('open')) root.removeAttribute('open');
        } catch {}
        // 仅在未挂载时 append：Popover Top Layer 不依赖 DOM 末尾顺序，避免切换时重建毛玻璃合成层
        if (!root.isConnected) D.body.append(root);
        if (typeof root.showPopover === 'function') {
          root.showPopover();
          try { topOpen = root.matches(':popover-open'); } catch {}
          if (!topOpen) console.warn('[脚本管理器] Popover 未确认进入浏览器顶层，当前使用普通 z-index 显示');
        } else {
          console.warn('[脚本管理器] 当前环境不支持 Popover API，面板使用普通 z-index 显示');
        }
      }
    } catch (e) { console.warn('[脚本管理器] Popover 顶层提升失败，已退回普通 z-index：', e); }
    if (root !== el.root) return;
    setTimeout(() => {
      try {
        if (!el.root.classList.contains('on')) return;
        const hit = D.elementFromPoint(P.innerWidth / 2, Math.round(P.innerHeight * 0.85));
        if (hit && hit !== el.root && !el.root.contains(hit)) {
          const cs = P.getComputedStyle(hit);
          const label = `${hit.tagName.toLowerCase()}${hit.id ? '#' + hit.id : ''}${hit.classList.length ? '.' + [...hit.classList].slice(0, 3).join('.') : ''}`;
          console.warn('[脚本管理器] 面板被遮挡：', label, 'z-index=' + cs.zIndex, hit);
          toast(`面板被「${label}」遮挡（z-index ${cs.zIndex}），请把这行文字发给作者`, true, 12000, true);
        }
      } catch {}
    }, 450);
  }
  const open = () => {
    if (window.__stmgr_coord && !window.__stmgr_coord.isEnabled()) return;
    el.root.classList.remove('stmgr-overlay-only', 'stmgr-for-regex');
    try { window.__stmgr_rx?.close?.(); window.__stmgr_rx?.closeQuick?.(); window.__stmgr_coord?.setActivePane?.('script'); } catch {}
    keepStyle();
    try { applySharedPrefs(window.__stmgr_coord?.getSharedPrefs?.()); } catch {}
    if (quickOn()) hideQuick(); el.root.classList.add('on'); liftRoot(); applyTheme(); menuId = ''; sbMore = false;
    const cached = baseSig !== null && !loadFail && baseScope === S.scope && baseOwner === ownerKey(S.scope);
    if (!cached) { load(); renderTabs(); render(); }
    else if (!_smMainDomValid || !el.list || !el.list.childNodes.length) { renderTabs(); render(); }
    if (el.toolScroll) updateFade(el.toolScroll);
    el.sb?.querySelectorAll('.scrmgr-sbbox').forEach(updateFade);
    if (cached) P.requestAnimationFrame(() => setTimeout(() => {
      if (!el.root.classList.contains('on') || pending || flushing || dragging) return;
      let changed = true; try { changed = treeSig(getScriptTrees({ type: S.scope })) !== baseSig; } catch {}
      if (changed) { load(); render(); }
    }, 60));
  };
  const close = async () => {
    if (el.fontPanel) el.fontDismiss(false);
    // 两种状态分别收起：Popover 用 hidePopover，残留的普通 dialog 状态用 close。
    try { if (typeof el.root.hidePopover === 'function') el.root.hidePopover(); } catch {}
    try {
      if (el.root.open && typeof el.root.close === 'function') el.root.close();
      else if (el.root.hasAttribute('open')) el.root.removeAttribute('open');
    } catch {}
    el.root.classList.remove('on');
    ballWake(); await flush();
  };

  // ---------- 快捷开关小面板 ----------
  let qq2 = '';
  const svgI = d => {
    const NS = 'http://www.w3.org/2000/svg', s = D.createElementNS(NS, 'svg'), p = D.createElementNS(NS, 'path');
    for (const [k, v] of Object.entries({ viewBox: '0 0 24 24', width: 17, height: 17, fill: 'none', stroke: 'currentColor', 'stroke-width': 2.2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' })) s.setAttribute(k, v);
    p.setAttribute('d', d); s.append(p); return s;
  };
  function folderChevron(open) {
    const node = svgI(open ? 'M6 9l6 6 6-6' : 'M9 6l6 6-6 6');
    node.setAttribute('width', '20'); node.setAttribute('height', '20');
    node.classList.add('scrmgr-chev-svg');
    return node;
  }
  function placeQuick() {
    const w = el.qwin; if (!w || !quickOn()) return;
    const vw = P.innerWidth, vh = P.innerHeight, ww = w.offsetWidth, wh = w.offsetHeight, p = jget(_smQPosKey(), null) || jget(K.qpos, null);
    const x = p ? p.x : vw - ww - 12, y = p ? p.y : Math.max(60, (vh - wh) / 2);
    w.style.left = Math.max(4, Math.min(vw - ww - 4, x)) + 'px';
    w.style.top = Math.max(4, Math.min(vh - wh - 4, y)) + 'px';
  }
  function dragQuick(ev) {
    if (ev.target.closest('button') || (ev.pointerType === 'mouse' && ev.button !== 0)) return;
    const hd = ev.currentTarget, w = el.qwin, r = w.getBoundingClientRect(), dx = ev.clientX - r.left, dy = ev.clientY - r.top;
    const move = e => {
      if (e.pointerId !== ev.pointerId) return;
      w.style.left = Math.max(4, Math.min(P.innerWidth - r.width - 4, e.clientX - dx)) + 'px';
      w.style.top = Math.max(4, Math.min(P.innerHeight - r.height - 4, e.clientY - dy)) + 'px';
    };
    const end = e => {
      if (e.pointerId !== ev.pointerId) return;
      hd.removeEventListener('pointermove', move); hd.removeEventListener('pointerup', end); hd.removeEventListener('pointercancel', end);
      const n = w.getBoundingClientRect(); jset(K.qpos, { x: n.left, y: n.top }); if (window.__stmgr_coord?.getBallMode?.() === 'single') jset('stmgr_shared_qpos_v1', { x: n.left, y: n.top });
    };
    try { hd.setPointerCapture(ev.pointerId); } catch {}
    hd.addEventListener('pointermove', move); hd.addEventListener('pointerup', end); hd.addEventListener('pointercancel', end);
  }
  const qSwitch = (checked, disabled, onchange) => h('input', { type: 'checkbox', class: 'scrmgr-sw', checked, disabled, onchange });
  const qPinned = k => !!S.qpinAll || (k === 'del' ? S.qtrash !== false : k === 'arrows' ? !!S.qarrows : k === 'edit' ? !!S.qedit : false);
  function qRowActs(id, first, last, editFn, delFn, disabled = false, lockMove = false) {
    const btns = [];
    if (qPinned('arrows') && !lockMove) {
      btns.push(h('button', { type: 'button', class: 'scrmgr-ar2', title: '上移', disabled: disabled || first, onclick: e => { e.stopPropagation(); shift(id, -1); } }, h('i', { class: 'fa-solid fa-arrow-up' })));
      btns.push(h('button', { type: 'button', class: 'scrmgr-ar2', title: '下移', disabled: disabled || last, onclick: e => { e.stopPropagation(); shift(id, 1); } }, h('i', { class: 'fa-solid fa-arrow-down' })));
    }
    if (qPinned('edit')) btns.push(h('button', { type: 'button', class: 'scrmgr-ar2', title: '编辑', disabled, onclick: e => { e.stopPropagation(); editFn(); } }, penI()));
    if (qPinned('del')) btns.push(h('button', { type: 'button', class: 'scrmgr-ar2 dng', title: '删除', disabled, onclick: e => { e.stopPropagation(); delFn(); } }, trashI()));
    return btns.length ? h('span', { class: 'scrmgr-qacts' }, btns) : null;
  }
  function qRow(s, sub, first = false, last = false, lockMove = false) {
    const me = s.id === SELF;
    const r = h('div', { class: 'scrmgr-row' + (sub ? ' sub' : '') + (s.enabled ? '' : ' off'), 'data-id': s.id }, [
      h('div', { class: 'scrmgr-nm' }, h('div', { class: 'n', title: s.name || '' }, hlNodes(s.name || '(未命名)', qq2))),
      qRowActs(s.id, first, last, () => dlgEdit(s.id), () => delIds([s.id]), me, lockMove),
      qSwitch(!!s.enabled, me, e => { const v = e.target.checked; commitLocalPatch([s.id], { enabled: v }, v ? '已启用' : '已禁用'); }),
    ]);
    quickRowById.set(s.id, r); return r;
  }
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
  function syncQuickTabs() {
    if (!el.qtabs) return;
    const vc = S.vm.quick;
    el.qtabs.textContent = '';
    [['global', '全局'], ['preset', '预设'], ['character', '角色卡']].forEach(([v, t]) => el.qtabs.append(h('button', { class: 'scrmgr-tab' + (S.scope === v ? ' on' : ''), onclick: () => switchScope(v) }, t)));
    const on = vmActive(vc), viewButtons = [];
    if (S.qview.filter) viewButtons.push(h('button', { class: 'scrmgr-qic' + (vc.filter !== 'all' ? ' on' : ''), title: '显示：' + VM_FILTER.find(x => x[0] === vc.filter)[1], onclick: () => vmSet('quick', { filter: { all: 'on', on: 'off', off: 'all' }[vc.filter] }) }, h('i', { class: 'fa-solid ' + ({ all: 'fa-eye', on: 'fa-toggle-on', off: 'fa-toggle-off' })[vc.filter] })));
    if (S.qview.dir) viewButtons.push(h('button', { class: 'scrmgr-qic' + (vc.dir === 'desc' ? ' on' : ''), title: vc.dir === 'desc' ? '倒序' : '正序', onclick: () => vmSet('quick', { dir: vc.dir === 'desc' ? 'asc' : 'desc' }) }, h('i', { class: 'fa-solid ' + (vc.dir === 'desc' ? 'fa-arrow-up-9-1' : 'fa-arrow-down-1-9') })));
    if (S.qview.gear) viewButtons.push(h('button', { class: 'scrmgr-qic' + (on ? ' on' : ''), title: '列表视图', onclick: () => dlgVm('quick') }, svgI(GEAR)));
    if (viewButtons.length) el.qtabs.append(h('span', { class: 'scrmgr-qvw' }, viewButtons));
  }
  function renderQuick() {
    if (!el.qlist) return;
    quickRowById.clear();
    const vc = S.vm.quick; moveLock = false; const vt = vmActive(vc) ? viewTreesFor(vc) : trees;
    const st = el.qlist.scrollTop;
    syncQuickSearchVis();
    syncQuickTabs();
    const k = qq2.trim().toLowerCase(), has = s => !k || (s.name || '').toLowerCase().includes(k), lockMove = !!k || vmActive(vc);
    const jobs = [];
    for (let ni = 0; ni < vt.length; ni++) {
      const n = vt[ni], nFirst = ni === 0, nLast = ni === vt.length - 1;
      if (n.type !== 'folder') { if (has(n)) jobs.push(() => qRow(n, false, nFirst, nLast, lockMove)); continue; }
      const fm = !k || (n.name || '').toLowerCase().includes(k), isOpen = k ? true : !!S.open[n.id];
      let hasMatch = fm; if (!fm) for (const script of n.scripts) if (has(script)) { hasMatch = true; break; }
      if (!hasMatch) continue;
      const tg = () => { if (S.accordion && !isOpen) S.open = {}; S.open[n.id] = !isOpen; save(); renderQuick(); };
      jobs.push(() => {
        const folderRow = h('div', { class: 'scrmgr-row fd' + (n.enabled === false ? ' off' : ''), 'data-id': n.id, style: okColor(n.color) ? `--scrmgr-row-accent:${n.color}` : '' }, [
          h('button', { class: 'scrmgr-chev', onclick: tg, 'aria-label': isOpen ? '收起文件夹' : '展开文件夹' }, folderChevron(isOpen)),
          h('div', { class: 'scrmgr-nm', onclick: tg }, h('div', { class: 'n' }, [fIcon(n), ' ', ...hlNodes(n.name || '', qq2), `（${n.scripts.length}）`])),
          qRowActs(n.id, nFirst, nLast, () => dlgFolder(n.id), () => dlgDelFolder(n.id), false, lockMove),
          qSwitch(n.enabled !== false, false, e => { const v = e.target.checked; commitLocalPatch([n.id], { enabled: v }, '已切换'); }),
          h('span', { class: 'scrmgr-folder-arc-layer', 'aria-hidden': 'true' }),
        ]);
        quickRowById.set(n.id, folderRow); return folderRow;
      });
      if (isOpen) {
        const kids = n.scripts;
        for (let si = 0; si < kids.length; si++) {
          const script = kids[si];
          if (fm || has(script)) jobs.push(() => qRow(script, true, si === 0, si === kids.length - 1, lockMove));
        }
      }
    }

    fillQBar(el.qft, S.qbar, true);
    if (!jobs.length) jobs.push(() => h('div', { class: 'scrmgr-empty' }, k ? '没有匹配的脚本' : '这里还没有脚本'));
    smPaintList(el.qlist, jobs, st, () => { _smQuickDomValid = true; syncFolderRefraction(el.qlist); }, () => syncFolderRefraction(el.qlist));
  }
  function openQuick() {
    if (window.__stmgr_coord && !window.__stmgr_coord.isEnabled()) return;
    try { window.__stmgr_rx?.close?.(); window.__stmgr_rx?.closeQuick?.(); window.__stmgr_coord?.setActivePane?.('script'); } catch {}
    if (el.root.classList.contains('on')) close();
    el.quick.classList.add('on'); liftRoot(el.quick); applyTheme(); syncQuickSearchVis(); syncQuickTabs(); if (el.qft) fillQBar(el.qft, S.qbar, true);
    const cached = baseSig !== null && !loadFail && baseScope === S.scope && baseOwner === ownerKey(S.scope);
    if (!cached) { load(); renderQuick(); }
    else if (!_smQuickDomValid || !el.qlist || !el.qlist.childNodes.length) { renderQuick(); }
    placeQuick();
  }
  function hideQuick() {
    try { el.quick.hidePopover?.(); } catch {}
    try { if (el.quick.open) el.quick.close(); else el.quick.removeAttribute('open'); } catch {}
    el.quick.querySelectorAll('.scrmgr-mask,.scrmgr-toast').forEach(n => n.remove());
    el.quick.classList.remove('on');
  }
  const closeQuick = async () => { hideQuick(); ballWake(); await flush(); };
  const ballOpen = () => {
    try {
      if (window.__stmgr_coord && !window.__stmgr_coord.isEnabled()) return;
      if (window.__stmgr_coord && window.__stmgr_coord.getBallMode() === 'single') {
        const last = window.__stmgr_coord.getActivePane();
        if (last === 'regex' && window.__stmgr_rx) {
          if (ballCfg().action !== 'quick') {
            if (window.__stmgr_rx.isOpen()) window.__stmgr_rx.close();
            else window.__stmgr_rx.open();
          } else {
            if (window.__stmgr_rx.isQuickOpen()) window.__stmgr_rx.closeQuick();
            else window.__stmgr_rx.openQuick();
          }
          return;
        }
      }
    } catch {}
    if (ballCfg().action !== 'quick') {
      if (el.root.classList.contains('on') && !el.root.classList.contains('stmgr-overlay-only')) close(); else open();
    } else {
      if (quickOn()) closeQuick(); else openQuick();
    }
  };

  const CSS = `
:is(#scrmgr-root,#scrmgr-quick){--scrmgr-fg:var(--SmartThemeBodyColor,#ddd);--scrmgr-bg:var(--SmartThemeBlurTintColor,transparent);--scrmgr-bd:var(--SmartThemeBorderColor,#555);--scrmgr-acc:var(--SmartThemeQuoteColor,#6aa9ff);--scrmgr-base:#121215;--scrmgr-tint:color-mix(in srgb,var(--scrmgr-acc) 16%,transparent);--scrmgr-line:color-mix(in srgb,var(--scrmgr-fg) 45%,transparent);--scrmgr-knob:#fff;--scrmgr-list-font:11px;position:fixed;inset:0;width:100vw;height:100dvh;max-width:none;max-height:none;margin:0;padding:0;border:0;overflow:visible;z-index:2147483647;display:none;align-items:center;justify-content:center;background:rgba(0,0,0,.55);color:var(--scrmgr-fg)}
:is(#scrmgr-root,#scrmgr-quick)[popover]{width:100vw;height:100dvh;max-width:none;max-height:none;margin:0;padding:0;border:0;overflow:visible;color:var(--scrmgr-fg)}
:is(#scrmgr-root,#scrmgr-quick)[data-theme=light]{--scrmgr-fg:#222;--scrmgr-bg:transparent;--scrmgr-bd:#c4c4cc;--scrmgr-line:#8a8a96;--scrmgr-acc:#2f6fd6}
:is(#scrmgr-root,#scrmgr-quick)[data-theme=dark]{--scrmgr-fg:#e8e8ec;--scrmgr-bg:transparent;--scrmgr-bd:#42424c;--scrmgr-line:#42424c;--scrmgr-acc:#6aa9ff}
:is(#scrmgr-root,#scrmgr-quick)[data-mode=dark]{color-scheme:dark}:is(#scrmgr-root,#scrmgr-quick)[data-mode=light]{color-scheme:light}
:is(#scrmgr-root,#scrmgr-quick).on{display:flex}:is(#scrmgr-root,#scrmgr-quick) *{box-sizing:border-box}
.scrmgr-win,.scrmgr-box{background-color:var(--scrmgr-base);background-image:linear-gradient(var(--scrmgr-bg),var(--scrmgr-bg));color:var(--scrmgr-fg);border:1px solid var(--scrmgr-line)}
:is(#scrmgr-root,#scrmgr-quick)[data-material=classic]{--scrmgr-panel-bg:var(--scrmgr-base);--scrmgr-panel-border:var(--scrmgr-line)}
:is(#scrmgr-root,#scrmgr-quick)[data-material=inherit]{--scrmgr-base:var(--SmartThemeBlurTintColor,#1c1d22);--scrmgr-fg:var(--SmartThemeBodyColor,#ececf0);--scrmgr-line:var(--SmartThemeBorderColor,rgba(128,128,128,.3));--scrmgr-acc:var(--SmartThemeQuoteColor,var(--SmartThemeUnderlineColor,#8b5cf6));--scrmgr-panel-bg:var(--SmartThemeBlurTintColor,var(--scrmgr-base));--scrmgr-panel-border:var(--SmartThemeBorderColor,var(--scrmgr-line));font-family:var(--mainFontFamily,inherit)}
:is(#scrmgr-root,#scrmgr-quick)[data-material=inherit] :is(.scrmgr-win,.scrmgr-box,.scrmgr-qwin){background:var(--scrmgr-panel-bg)!important;color:var(--scrmgr-fg)!important;border-color:var(--scrmgr-panel-border)!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important;box-shadow:0 8px 28px rgba(0,0,0,.28)!important}
:is(#scrmgr-root,#scrmgr-quick)[data-material=inherit] :is(.scrmgr-sel,.scrmgr-in){background-color:color-mix(in srgb,var(--scrmgr-fg) 8%,transparent)!important;color:var(--scrmgr-fg)!important;border-color:var(--scrmgr-panel-border)!important;box-shadow:none!important}
:is(#scrmgr-root,#scrmgr-quick)[data-material=inherit] .scrmgr-sb.is-float{background:var(--scrmgr-panel-bg)!important;border-color:var(--scrmgr-panel-border)!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important;box-shadow:0 4px 12px rgba(0,0,0,.18)!important}
#scrmgr-root[data-material=inherit] .scrmgr-stuck{background:var(--scrmgr-panel-bg)!important;border-color:var(--scrmgr-panel-border)!important;-webkit-backdrop-filter:none!important;backdrop-filter:none!important;box-shadow:0 3px 8px rgba(0,0,0,.2)!important}
.scrmgr-pv.inherit .scrmgr-pv-win,.scrmgr-qprev.scrmgr-pv[data-material=inherit] .scrmgr-qwin-pv{background:var(--pchat,var(--SmartThemeBlurTintColor,var(--pbase)))!important;color:var(--pink,var(--SmartThemeBodyColor,var(--pfg)))!important;border-color:var(--SmartThemeBorderColor,rgba(128,128,128,.35))!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important;box-shadow:0 4px 12px rgba(0,0,0,.2)!important}
:is(#scrmgr-root,#scrmgr-quick)[data-material=frosted],:is(#scrmgr-root,#scrmgr-quick)[data-material=liquid]{--scrmgr-panel-bg:color-mix(in srgb,var(--scrmgr-base) var(--scrmgr-glass-opacity,82%),transparent);--scrmgr-panel-border:color-mix(in srgb,var(--scrmgr-fg) 24%,transparent)}
:is(#scrmgr-root,#scrmgr-quick)[data-material=frosted]{background:transparent}
:is(#scrmgr-root,#scrmgr-quick)[data-material=liquid]{background:transparent}
:is(#scrmgr-root,#scrmgr-quick)[data-material=frosted] .scrmgr-win{background:var(--scrmgr-panel-bg);border-color:var(--scrmgr-panel-border);backdrop-filter:blur(var(--scrmgr-glass-main-blur,4px)) saturate(118%);-webkit-backdrop-filter:blur(var(--scrmgr-glass-main-blur,4px)) saturate(118%);box-shadow:0 16px 52px rgba(0,0,0,.20)}
:is(#scrmgr-root,#scrmgr-quick)[data-material=liquid] .scrmgr-win{background:radial-gradient(ellipse 95% 42% at 18% 0%,rgba(255,255,255,.22) 0%,rgba(255,255,255,.05) 38%,transparent 72%),radial-gradient(ellipse 75% 36% at 88% 100%,rgba(120,210,255,.12) 0%,rgba(255,150,210,.07) 42%,transparent 78%),var(--scrmgr-panel-bg);border-color:rgba(255,255,255,.22);-webkit-backdrop-filter:blur(var(--scrmgr-glass-main-blur,6px)) saturate(168%) brightness(1.06);backdrop-filter:url(#scrmgr-liquid-refract) blur(var(--scrmgr-glass-main-blur,6px)) saturate(168%) brightness(1.06)!important;box-shadow:inset 0 1.5px 0 rgba(255,255,255,.42),inset 1.5px 0 0 rgba(255,255,255,.18),inset 0 -1.5px 0 rgba(120,210,255,.22),inset -1.5px 0 0 rgba(255,150,210,.16),inset 0 14px 26px -12px rgba(255,255,255,.16),inset 0 -18px 30px -14px rgba(0,0,0,.3),0 22px 60px rgba(0,0,0,.34)}
:is(#scrmgr-root,#scrmgr-quick)[data-material=liquid][data-liquid-refract=off] .scrmgr-win{backdrop-filter:blur(var(--scrmgr-glass-main-blur,6px)) saturate(168%) brightness(1.06)!important}
:is(#scrmgr-root,#scrmgr-quick)[data-material=liquid][data-liquid-refract=off] .scrmgr-sb.is-float{backdrop-filter:blur(calc(var(--scrmgr-glass-main-blur,6px) + 10px)) saturate(185%) brightness(1.06)!important}
:is(#scrmgr-root,#scrmgr-quick)[data-liquid-refract=off] .scrmgr-pv.liquid .scrmgr-pv-win,.scrmgr-pv[data-liquid-refract=off].liquid .scrmgr-pv-win{backdrop-filter:blur(var(--pblur)) saturate(168%) brightness(1.06)!important}
:is(#scrmgr-root,#scrmgr-quick)[data-liquid-refract=off] .scrmgr-qprev.scrmgr-pv[data-material=liquid] .scrmgr-qwin-pv{backdrop-filter:blur(var(--pblur)) saturate(168%) brightness(1.05)!important}
:is(#scrmgr-root,#scrmgr-quick)[data-material=liquid] .scrmgr-sb.is-float{overflow:hidden;background:color-mix(in srgb,var(--scrmgr-base) 22%,transparent);border:1px solid rgba(255,255,255,.12)!important;-webkit-backdrop-filter:blur(calc(var(--scrmgr-glass-main-blur,6px) + 10px)) saturate(185%) brightness(1.06);backdrop-filter:url(#scrmgr-liquid-refract) blur(calc(var(--scrmgr-glass-main-blur,6px) + 10px)) saturate(185%) brightness(1.06)!important;box-shadow:inset 0 1px 0 rgba(255,255,255,.22),inset 0 -1px 0 rgba(120,210,255,.16),0 8px 24px rgba(0,0,0,.22)}
:is(#scrmgr-root,#scrmgr-quick)[data-material=frosted] .scrmgr-box,:is(#scrmgr-root,#scrmgr-quick)[data-material=liquid] .scrmgr-box{background:color-mix(in srgb,var(--scrmgr-base) var(--scrmgr-glass-opacity,82%),transparent);border-color:var(--scrmgr-panel-border);backdrop-filter:blur(var(--scrmgr-glass-blur,14px)) saturate(132%);-webkit-backdrop-filter:blur(var(--scrmgr-glass-blur,14px)) saturate(132%);box-shadow:0 12px 42px rgba(0,0,0,.28)}
:is(#scrmgr-root,#scrmgr-quick)[data-material=liquid] .scrmgr-box{background:radial-gradient(ellipse 90% 42% at 16% 0%,rgba(255,255,255,.2) 0%,rgba(255,255,255,.04) 40%,transparent 75%),radial-gradient(ellipse 75% 36% at 88% 100%,rgba(120,210,255,.11) 0%,rgba(255,150,210,.06) 45%,transparent 80%),color-mix(in srgb,var(--scrmgr-base) var(--scrmgr-glass-opacity,82%),transparent);border-color:rgba(255,255,255,.24);-webkit-backdrop-filter:blur(var(--scrmgr-glass-blur,14px)) saturate(165%) brightness(1.06);backdrop-filter:blur(var(--scrmgr-glass-blur,14px)) saturate(165%) brightness(1.06)!important;box-shadow:inset 0 1.5px 0 rgba(255,255,255,.4),inset 1px 0 0 rgba(255,255,255,.16),inset 0 -1.5px 0 rgba(120,210,255,.2),inset -1px 0 0 rgba(255,150,210,.14),inset 0 10px 22px -12px rgba(255,255,255,.15),0 16px 48px rgba(0,0,0,.32)}
.scrmgr-appearance{display:flex;flex-direction:column;gap:6px}.scrmgr-appearance .scrmgr-lb{margin:7px 0 0}.scrmgr-appearance .scrmgr-fl-rg{display:flex;align-items:center;gap:10px}.scrmgr-appearance input[type=range]{flex:1;min-width:0;accent-color:var(--scrmgr-acc)}
.scrmgr-index-status{display:flex;flex-direction:column;gap:9px}.scrmgr-index-line{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;padding-bottom:7px;border-bottom:1px solid var(--scrmgr-line)}.scrmgr-index-value{font-size:12px;text-align:right;max-width:65%;word-break:break-all}
.scrmgr-win{width:min(800px,100vw);height:min(94dvh,940px);display:flex;flex-direction:column;overflow:hidden;position:relative;border-radius:14px;font-size:14px}
@media(max-width:600px){.scrmgr-win{height:100dvh;width:100vw;border-radius:0;border:0}}
.scrmgr-hd{display:flex;flex-wrap:wrap;align-items:center;gap:6px 8px;padding:9px 13px}.scrmgr-hd b{flex:1;font-size:16px;font-weight:700;letter-spacing:.015em}.scrmgr-sync{font-size:11px;opacity:.7}
.scrmgr-tabs{display:flex;gap:6px;padding:0 12px 6px}
.scrmgr-tab{padding:5px 13px;border-radius:11px;border:1px solid var(--scrmgr-line);background:color-mix(in srgb,var(--scrmgr-fg) 4%,transparent);color:var(--scrmgr-fg);font-size:13px}
.scrmgr-tab.on{border-color:color-mix(in srgb,var(--scrmgr-acc) 72%,transparent);background:var(--scrmgr-tint);font-weight:650;box-shadow:inset 0 1px 0 rgba(255,255,255,.12)}
.scrmgr-tools{display:none}.scrmgr-tools.on{display:block}.scrmgr-tools .scrmgr-tool{padding-top:2px}
.scrmgr-tool{display:flex;flex-wrap:wrap;gap:6px;padding:0 12px 6px;align-items:center}.scrmgr-tool-external{display:contents}
.scrmgr-b{padding:6px 10px;border-radius:10px;border:1px solid var(--scrmgr-line);background:color-mix(in srgb,var(--scrmgr-fg) 7%,transparent);color:var(--scrmgr-fg);font-size:12.5px;line-height:1.2;white-space:nowrap;box-shadow:inset 0 1px 0 rgba(255,255,255,.08)}.scrmgr-b .fa-solid{margin-right:6px;font-size:.92em;opacity:.82}
.scrmgr-b.pri,.scrmgr-b.on{border-color:var(--scrmgr-acc);background:var(--scrmgr-tint)}
.scrmgr-b.dng{border-color:#d9534f;color:#e5645f;background:rgba(217,83,79,.12)}
.scrmgr-i{background:none;border:0;color:var(--scrmgr-fg);font-size:16px;padding:6px 8px;opacity:.85}
.scrmgr-in,.scrmgr-ta,.scrmgr-sel{width:100%;padding:8px;border-radius:8px;border:1px solid var(--scrmgr-line);background:rgba(128,128,128,.12);color:var(--scrmgr-fg);font-size:16px;font-family:inherit}
.scrmgr-sel option{background:var(--scrmgr-base);color:var(--scrmgr-fg)}
:is(#scrmgr-root,#scrmgr-quick) :is(.scrmgr-sel,.scrmgr-in){transition:none!important;outline:none!important}
:is(#scrmgr-root,#scrmgr-quick)[data-material] :is(.scrmgr-sel,.scrmgr-in){background-color:color-mix(in srgb,var(--scrmgr-fg) 9%,transparent)!important;box-shadow:none!important}
:is(#scrmgr-root,#scrmgr-quick)[data-material=classic] :is(.scrmgr-sel,.scrmgr-in){background-color:rgba(128,128,128,.12)!important;box-shadow:none!important}
:is(#scrmgr-root,#scrmgr-quick)[data-glass-edge=on]:is([data-glass-edge-style=corner],[data-glass-edge-style=diffuse]):not([data-material=classic]):not([data-material=inherit]) :is(.scrmgr-in,.scrmgr-sel){border:1px solid color-mix(in srgb,var(--scrmgr-fg) 16%,transparent)!important;isolation:auto!important}
.scrmgr-list{contain:layout style}
.scrmgr-ta{min-height:90px;resize:vertical}.scrmgr-ta.s{min-height:56px}.scrmgr-ta.code{min-height:44dvh;font:12px/1.45 ui-monospace,Menlo,monospace;white-space:pre}
.scrmgr-list{flex:1;overflow:auto;border-top:1px solid var(--scrmgr-line);border-bottom:1px solid var(--scrmgr-line)}
.scrmgr-row{display:flex;align-items:center;gap:6px;padding:7px 8px;border-bottom:1px solid rgba(128,128,128,.18);color:var(--scrmgr-fg)}
.scrmgr-row.sub{padding-left:26px}.scrmgr-row.fd{background:rgba(128,128,128,.13)}.scrmgr-row.dragging{opacity:.3}
.scrmgr-row.dbef{box-shadow:inset 0 3px 0 var(--scrmgr-acc)}.scrmgr-row.daft{box-shadow:inset 0 -3px 0 var(--scrmgr-acc)}.scrmgr-row.din{outline:2px solid var(--scrmgr-acc);outline-offset:-2px;background:var(--scrmgr-tint)}
.scrmgr-ghost{position:fixed;z-index:20;pointer-events:none;background:var(--scrmgr-base);border:1px solid var(--scrmgr-acc);border-radius:8px;box-shadow:0 6px 18px rgba(0,0,0,.45);opacity:.92}
/* 影子条目必须脱离布局：高光样式给 .scrmgr-row 设了 position:relative，这里用更高优先级压回。 */
#scrmgr-root#scrmgr-root .scrmgr-row.scrmgr-ghost{position:fixed!important;margin:0!important;border-width:1px!important;border-color:var(--scrmgr-acc)!important}
.scrmgr-hdl{width:24px;text-align:center;font-size:18px;opacity:.55;flex:none;touch-action:none;user-select:none;-webkit-user-select:none;cursor:grab}
.scrmgr-nm{flex:1;min-width:0;font-size:var(--scrmgr-list-font)}.scrmgr-nm .n{font-size:var(--scrmgr-list-font);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.scrmgr-row .scrmgr-nm .scrmgr-meta{font-size:calc(var(--scrmgr-list-font) * .82)}
.scrmgr-meta{font-size:11px;opacity:.72}
.scrmgr-ar2{width:27px;height:30px;border:1px solid var(--scrmgr-line);border-radius:8px;background:transparent;color:var(--scrmgr-fg);flex:none;font-size:11px;padding:0}.scrmgr-ar2:disabled{opacity:.22}
.scrmgr-bd{display:inline-block;font-size:10.5px;padding:1px 6px;border-radius:8px;background:rgba(128,128,128,.28);margin-right:5px}
.scrmgr-bd.w{background:rgba(229,160,50,.35)}.scrmgr-bd.a{background:var(--scrmgr-tint);border:1px solid var(--scrmgr-acc)}
.scrmgr-sb{display:flex;flex-direction:column;gap:5px;padding:7px 10px}
.scrmgr-empty{padding:30px;text-align:center;opacity:.6}
.scrmgr-mask{position:absolute;inset:0;background:rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center;padding:8px;z-index:5}
.scrmgr-box{width:min(560px,100%);max-height:94%;display:flex;flex-direction:column;border-radius:12px}.scrmgr-box.wide{width:min(760px,100%)}
.scrmgr-mh{display:flex;justify-content:space-between;align-items:center;padding:8px 12px;border-bottom:1px solid var(--scrmgr-line)}
.scrmgr-mb{padding:10px 12px;overflow:auto;flex:1}
.scrmgr-mf{display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap;padding:10px 12px;border-top:1px solid var(--scrmgr-line)}
.scrmgr-lb{font-size:12px;opacity:.75;margin:10px 0 4px}
.scrmgr-pk{display:flex;gap:10px;align-items:center;padding:9px 4px;border-bottom:1px solid rgba(128,128,128,.18)}
.scrmgr-pk:has(+ .scrmgr-b){border-bottom:0}
.scrmgr-pk + .scrmgr-b{margin-top:8px}
.scrmgr-move-folder-list{width:100%;max-width:100%;min-width:0;max-height:48dvh;overflow:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch}
.scrmgr-grp{border:1px solid var(--scrmgr-line);border-radius:10px;padding:8px;margin-bottom:10px}
.scrmgr-gh{margin-bottom:6px}.scrmgr-gi{display:flex;gap:6px;align-items:center;padding:4px 0;flex-wrap:wrap}
.scrmgr-gr{display:flex;gap:6px;align-items:center;margin-top:6px;flex-wrap:wrap}.scrmgr-gr .scrmgr-sel{flex:1;min-width:110px;font-size:13px;padding:6px}
.scrmgr-dup-tools{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);align-items:stretch;gap:8px;width:100%;min-width:0}.scrmgr-dup-tools .scrmgr-in,.scrmgr-dup-tools .scrmgr-sel{appearance:none;-webkit-appearance:none;display:block!important;float:none!important;position:relative;top:0;width:100%!important;min-width:0!important;max-width:none!important;height:40px!important;min-height:40px!important;max-height:40px!important;margin:0!important;padding:0 10px!important;border:1px solid var(--scrmgr-line);border-radius:8px;line-height:38px!important;box-sizing:border-box!important;font-size:13px!important;font-family:inherit!important;align-self:stretch!important;vertical-align:top!important}.scrmgr-dup-tools .scrmgr-sel{padding-right:26px!important;background-image:linear-gradient(45deg,transparent 50%,currentColor 50%),linear-gradient(135deg,currentColor 50%,transparent 50%);background-position:calc(100% - 14px) 17px,calc(100% - 9px) 17px;background-size:5px 5px;background-repeat:no-repeat}.scrmgr-edit-body{display:flex;flex:1 1 auto;flex-direction:column;gap:7px;min-width:0;min-height:0;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;padding-right:2px}.scrmgr-edit-body .scrmgr-ta.code{height:108px!important;min-height:108px!important;max-height:108px!important;flex:none!important}.scrmgr-code-expand-body{display:flex;flex:1;flex-direction:column;gap:7px;min-width:0;min-height:0;overflow:hidden}.scrmgr-code-expand-body .scrmgr-code-full{flex:1;min-height:55dvh;height:100%;max-height:none;resize:none}.scrmgr-edit-label-row{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:5px}.scrmgr-edit-label-row .scrmgr-lb{margin:0}.scrmgr-edit-section{border:1px solid var(--scrmgr-line);border-radius:9px;padding:8px;margin-top:5px;min-width:0}.scrmgr-edit-section>summary{cursor:pointer;font-weight:650;padding:3px 1px}.scrmgr-edit-section .scrmgr-ta{margin-top:7px}.scrmgr-edit-section .scrmgr-json{min-height:150px;font:12px/1.5 ui-monospace,Menlo,monospace;white-space:pre}.scrmgr-edit-tools{display:flex;gap:6px;flex-wrap:wrap;margin-top:7px}.scrmgr-edit-inline{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:5px 0}.scrmgr-edit-button-list{display:flex;flex-direction:column;gap:6px;margin-top:8px}.scrmgr-edit-button-row{display:flex;align-items:center;gap:5px;min-width:0}.scrmgr-edit-button-row .scrmgr-b{padding:6px 8px;min-width:30px}.scrmgr-edit-visible{display:flex;align-items:center;gap:4px;white-space:nowrap;font-size:12px}.scrmgr-edit-visible .scrmgr-ck{width:17px;height:17px}.scrmgr-edit-button-row .scrmgr-in{flex:1;min-width:0}.scrmgr-fprev{padding:8px;border:1px dashed var(--scrmgr-bd);border-radius:8px;margin-bottom:4px;font-size:15px}
.scrmgr-grid{display:grid;grid-template-columns:repeat(7,1fr);gap:6px;max-height:34dvh;overflow:auto;margin-bottom:8px}
.scrmgr-ib{height:34px;border:1px solid var(--scrmgr-line);border-radius:8px;background:transparent;color:var(--scrmgr-fg)}.scrmgr-ib.on{border-color:var(--scrmgr-acc);background:var(--scrmgr-tint)}
.scrmgr-color{width:38px;height:32px;padding:0;border:1px solid var(--scrmgr-line);border-radius:8px;background:transparent}
.scrmgr-df{font:12px/1.45 ui-monospace,Menlo,monospace;white-space:pre-wrap;word-break:break-all}
.scrmgr-df div.add{background:rgba(60,180,90,.25)}.scrmgr-df div.del{background:rgba(229,83,75,.27)}.scrmgr-df div.gap{opacity:.55;text-align:center;font-size:11px;padding:2px 0}
.scrmgr-toast{position:absolute;left:50%;bottom:76px;transform:translateX(-50%);background:#2a2a2e;color:#fff;padding:8px 14px;border-radius:20px;z-index:30;font-size:13px;max-width:90%;text-align:center}
.scrmgr-sws{display:flex;flex-wrap:wrap;gap:8px;align-items:center}.scrmgr-swc{width:28px;height:28px;border-radius:50%;border:2px solid var(--scrmgr-bd)}
.scrmgr-ar2.dng{color:#e5645f;border-color:rgba(217,83,79,.6)}
.scrmgr-sbox{position:relative;min-width:0;display:flex;align-items:center}
.scrmgr-sbox .scrmgr-in{width:100%;min-width:0;box-sizing:border-box;padding:6px 30px 6px 8px}
.scrmgr-x{position:absolute!important;right:6px!important;top:50%!important;transform:translateY(-50%)!important;width:20px!important;height:20px!important;min-width:0!important;min-height:0!important;max-width:20px!important;max-height:20px!important;border-radius:50%!important;border:0!important;background:rgba(128,128,128,.48)!important;color:var(--scrmgr-fg)!important;padding:0!important;margin:0!important;display:inline-flex;align-items:center;justify-content:center;line-height:1!important;cursor:pointer;flex:none!important;box-sizing:border-box!important;overflow:hidden!important}
.scrmgr-x svg{display:block;width:10px;height:10px;pointer-events:none;flex:none}
.scrmgr-x:active{background:rgba(128,128,128,.72)!important}
.scrmgr-chev{width:28px;height:30px;border:0;background:none;color:var(--scrmgr-fg);flex:none;font-size:15px;padding:0;display:grid;place-items:center}.scrmgr-chev-svg{width:20px;height:20px;display:block}
.scrmgr-sbr{display:flex;flex-wrap:wrap;gap:5px;align-items:center}
.scrmgr-vlist{flex:1;min-height:120px;overflow:auto;border-top:1px solid var(--scrmgr-line);border-bottom:1px solid var(--scrmgr-line);margin:6px 0}
.scrmgr-vlist-in{max-height:38dvh;overflow:auto;border:1px solid var(--scrmgr-line);border-radius:8px;margin:6px 0}
.scrmgr-vrow{display:grid;grid-template-columns:auto minmax(0,1fr);gap:1px 10px;align-items:center;padding:8px 2px;border-bottom:1px solid rgba(128,128,128,.18)}
.scrmgr-vrow .scrmgr-ck{grid-row:1 / 3;margin:0}
.scrmgr-vname{grid-column:2}
.scrmgr-vsub .scrmgr-bd{margin-right:0;flex:none}
.scrmgr-bd.en{background:rgba(76,175,80,.26);color:#a6f2b0;border:0;font-weight:600}
.scrmgr-bd.en::before{content:'';display:inline-block;width:6px;height:6px;margin-right:4px;border-radius:50%;background:#6fdc7e;vertical-align:1px}
.scrmgr-vmeta{flex:1;min-width:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.scrmgr-vname{flex:1 1 0;min-width:0;word-break:break-all;line-height:1.4}
.scrmgr-vsub{grid-column:2;display:flex;align-items:center;gap:6px;padding-left:0;min-height:0}
.scrmgr-chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px;max-height:22dvh;overflow:auto}
.scrmgr-box.tall{height:94%}.scrmgr-box.tall .scrmgr-mb{display:flex;flex-direction:column;min-height:0;overflow:hidden}
/* 仅工具外显长列表启用独立纵向滚动；不改变其他弹窗的布局或滚动策略。 */
.scrmgr-box.tall .scrmgr-mb.scrmgr-tool-external-scroll{display:block;flex:1 1 0%;min-height:0;height:0;overflow-x:hidden;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;touch-action:pan-y;scrollbar-width:thin;scrollbar-color:color-mix(in srgb,var(--scrmgr-fg) 38%,transparent) transparent;padding-bottom:12px}
.scrmgr-box.tall .scrmgr-mb.scrmgr-tool-external-scroll>*{min-width:0}
.scrmgr-pk.sub{padding-left:26px}
:is(#scrmgr-root,#scrmgr-quick) input.scrmgr-ck,:is(#scrmgr-root,#scrmgr-quick) input.scrmgr-sw,:is(#scrmgr-root,#scrmgr-quick) input.scrmgr-rd{flex:none;margin:0;accent-color:var(--scrmgr-acc)}
:is(#scrmgr-root,#scrmgr-quick):is([data-ctl=capsule],[data-ctl=inherit_capsule],[data-ctl=inherit_capsule_accent]) input.scrmgr-ck,:is(#scrmgr-root,#scrmgr-quick):is([data-ctl=capsule],[data-ctl=inherit_capsule],[data-ctl=inherit_capsule_accent]) input.scrmgr-rd{-webkit-appearance:none!important;appearance:none!important;width:22px!important;height:22px!important;min-width:22px!important;border:2px solid var(--scrmgr-line)!important;background:transparent!important;position:relative!important;padding:0!important;box-shadow:none!important;outline:0}
:is(#scrmgr-root,#scrmgr-quick):is([data-ctl=capsule],[data-ctl=inherit_capsule],[data-ctl=inherit_capsule_accent]) input.scrmgr-ck{border-radius:7px!important}:is(#scrmgr-root,#scrmgr-quick):is([data-ctl=capsule],[data-ctl=inherit_capsule],[data-ctl=inherit_capsule_accent]) input.scrmgr-rd{border-radius:50%!important}
:is(#scrmgr-root,#scrmgr-quick):is([data-ctl=capsule],[data-ctl=inherit_capsule],[data-ctl=inherit_capsule_accent]) input.scrmgr-ck::before,:is(#scrmgr-root,#scrmgr-quick):is([data-ctl=capsule],[data-ctl=inherit_capsule],[data-ctl=inherit_capsule_accent]) input.scrmgr-rd::before,:is(#scrmgr-root,#scrmgr-quick):is([data-ctl=capsule],[data-ctl=inherit_capsule],[data-ctl=inherit_capsule_accent]) input.scrmgr-rd::after,:is(#scrmgr-root,#scrmgr-quick)[data-ctl=capsule] input.scrmgr-sw::before{content:none!important;display:none!important}
:is(#scrmgr-root,#scrmgr-quick):is([data-ctl=capsule],[data-ctl=inherit_capsule],[data-ctl=inherit_capsule_accent]) input.scrmgr-ck::after{content:''!important;position:absolute!important;inset:0!important;left:0!important;top:0!important;right:0!important;bottom:0!important;display:flex!important;align-items:center;justify-content:center;width:auto!important;height:auto!important;font-size:15px;font-weight:800;color:var(--scrmgr-knob);background:none!important;border:0!important;border-radius:0!important;transform:none!important;box-shadow:none!important;opacity:1!important}
:is(#scrmgr-root,#scrmgr-quick):is([data-ctl=capsule],[data-ctl=inherit_capsule],[data-ctl=inherit_capsule_accent]) input.scrmgr-ck:checked,:is(#scrmgr-root,#scrmgr-quick):is([data-ctl=capsule],[data-ctl=inherit_capsule],[data-ctl=inherit_capsule_accent]) input.scrmgr-ck:indeterminate{border-color:var(--scrmgr-acc)!important;background:var(--scrmgr-acc)!important}
:is(#scrmgr-root,#scrmgr-quick):is([data-ctl=capsule],[data-ctl=inherit_capsule],[data-ctl=inherit_capsule_accent]) input.scrmgr-ck:checked::after{content:'✓'!important}:is(#scrmgr-root,#scrmgr-quick):is([data-ctl=capsule],[data-ctl=inherit_capsule],[data-ctl=inherit_capsule_accent]) input.scrmgr-ck:indeterminate::after{content:'–'!important}
:is(#scrmgr-root,#scrmgr-quick):is([data-ctl=capsule],[data-ctl=inherit_capsule],[data-ctl=inherit_capsule_accent]) input.scrmgr-rd:checked{border-color:var(--scrmgr-acc)!important;background:radial-gradient(var(--scrmgr-acc) 0 40%,transparent 44%)!important}
:is(#scrmgr-root,#scrmgr-quick)[data-ctl=capsule] input.scrmgr-sw{-webkit-appearance:none!important;appearance:none!important;width:46px!important;height:26px!important;min-width:46px!important;border-radius:13px!important;border:2px solid var(--scrmgr-line)!important;background:color-mix(in srgb,var(--scrmgr-fg) 14%,transparent)!important;position:relative!important;padding:0!important;box-shadow:none!important;outline:0;transition:background-color .14s ease,border-color .14s ease}
:is(#scrmgr-root,#scrmgr-quick)[data-ctl=capsule] input.scrmgr-sw::after{content:''!important;position:absolute!important;top:1px!important;left:1px!important;right:auto!important;bottom:auto!important;width:20px!important;height:20px!important;border-radius:50%!important;background:var(--scrmgr-fg)!important;opacity:.55!important;border:0!important;box-shadow:none!important;transform:none!important;display:block!important;transition:.15s}
:is(#scrmgr-root,#scrmgr-quick)[data-ctl=capsule] input.scrmgr-sw:checked{background:var(--scrmgr-acc)!important;border-color:var(--scrmgr-acc)!important}
:is(#scrmgr-root,#scrmgr-quick)[data-ctl=capsule] input.scrmgr-sw:checked::after{left:21px!important;background:var(--scrmgr-knob)!important;opacity:1!important;box-shadow:0 1px 3px rgba(0,0,0,.35)!important}
:is(#scrmgr-root,#scrmgr-quick)[data-ctl=capsule] input.scrmgr-sw:disabled{opacity:.45!important}
:is(#scrmgr-root,#scrmgr-quick)[data-ctl=inherit_capsule] input.scrmgr-sw{-webkit-appearance:none!important;appearance:none!important;box-sizing:border-box!important;width:46px!important;height:26px!important;min-width:46px!important;max-height:26px!important;margin:0!important;border-radius:var(--scrmgr-ctl-radius,2px);border:1px solid var(--SmartThemeBorderColor,var(--scrmgr-line));background:color-mix(in srgb,var(--SmartThemeBodyColor,var(--scrmgr-fg)) 18%,transparent);position:relative!important;padding:0!important;box-shadow:none!important;outline:0;transition:background-color .14s ease,border-color .14s ease}
:is(#scrmgr-root,#scrmgr-quick)[data-ctl=inherit_capsule] input.scrmgr-sw::before{content:none!important;display:none!important}
:is(#scrmgr-root,#scrmgr-quick)[data-ctl=inherit_capsule] input.scrmgr-sw::after{content:''!important;position:absolute!important;top:50%!important;left:3px!important;right:auto!important;bottom:auto!important;margin:0!important;width:18px!important;height:18px!important;border-radius:50%!important;background:var(--SmartThemeBodyColor,var(--scrmgr-fg));opacity:.75;border:0!important;box-shadow:none!important;transform:translateY(-50%)!important;display:block!important;transition:.15s}
:is(#scrmgr-root,#scrmgr-quick)[data-ctl=inherit_capsule] input.scrmgr-sw:checked{background:var(--SmartThemeQuoteColor,var(--scrmgr-acc));border-color:var(--SmartThemeQuoteColor,var(--scrmgr-acc))}
:is(#scrmgr-root,#scrmgr-quick)[data-ctl=inherit_capsule] input.scrmgr-sw:checked::after{top:50%!important;left:23px!important;right:auto!important;bottom:auto!important;transform:translateY(-50%)!important;background:var(--scrmgr-knob,#121215);opacity:1}
:is(#scrmgr-root,#scrmgr-quick)[data-ctl=inherit_capsule] input.scrmgr-sw:disabled{opacity:.45!important}
#scrmgr-quick[data-ctl=inherit_capsule] .scrmgr-qwin input.scrmgr-sw{width:34px!important;height:19px!important;min-width:34px!important;max-height:19px!important;min-height:0!important}
#scrmgr-quick[data-ctl=inherit_capsule] .scrmgr-qwin input.scrmgr-sw::after{top:50%!important;left:2px!important;width:13px!important;height:13px!important;transform:translateY(-50%)!important}
#scrmgr-quick[data-ctl=inherit_capsule] .scrmgr-qwin input.scrmgr-sw:checked::after{top:50%!important;left:17px!important;transform:translateY(-50%)!important}
:is(#scrmgr-root,#scrmgr-quick)[data-ctl=inherit_capsule][data-mode=dark] input.scrmgr-sw::after,:is(#scrmgr-root,#scrmgr-quick)[data-ctl=inherit_capsule][data-mode=dark] input.scrmgr-sw:checked::after{background:#f5f6fa!important;opacity:1!important;box-shadow:0 0 0 1px rgba(0,0,0,.48),0 1px 3px rgba(0,0,0,.55)!important}
:is(#scrmgr-root,#scrmgr-quick)[data-ctl=inherit_capsule][data-mode=light] input.scrmgr-sw::after,:is(#scrmgr-root,#scrmgr-quick)[data-ctl=inherit_capsule][data-mode=light] input.scrmgr-sw:checked::after{background:#1c1d22!important;opacity:1!important;box-shadow:0 0 0 1px rgba(255,255,255,.55),0 1px 3px rgba(0,0,0,.22)!important}
:is(#scrmgr-root,#scrmgr-quick)[data-ctl=inherit_capsule_accent] input.scrmgr-sw{-webkit-appearance:none!important;appearance:none!important;box-sizing:border-box!important;width:46px!important;height:26px!important;min-width:46px!important;max-height:26px!important;margin:0!important;border-radius:var(--scrmgr-ctl-radius,2px);border:1px solid var(--scrmgr-line);background:color-mix(in srgb,var(--scrmgr-fg) 22%,transparent);position:relative!important;padding:0!important;box-shadow:none!important;outline:0;transition:background-color .14s ease,border-color .14s ease}
:is(#scrmgr-root,#scrmgr-quick)[data-ctl=inherit_capsule_accent] input.scrmgr-sw::before{content:none!important;display:none!important}
:is(#scrmgr-root,#scrmgr-quick)[data-ctl=inherit_capsule_accent] input.scrmgr-sw::after{content:''!important;position:absolute!important;top:50%!important;left:3px!important;right:auto!important;bottom:auto!important;margin:0!important;width:18px!important;height:18px!important;border-radius:50%!important;background:var(--scrmgr-fg);opacity:.9;border:0!important;box-shadow:0 1px 3px rgba(0,0,0,.3)!important;transform:translateY(-50%)!important;display:block!important;transition:.15s}
:is(#scrmgr-root,#scrmgr-quick)[data-ctl=inherit_capsule_accent] input.scrmgr-sw:checked{background:var(--scrmgr-acc)!important;border-color:var(--scrmgr-acc)!important}
:is(#scrmgr-root,#scrmgr-quick)[data-ctl=inherit_capsule_accent] input.scrmgr-sw:checked::after{top:50%!important;left:23px!important;right:auto!important;bottom:auto!important;transform:translateY(-50%)!important;background:var(--scrmgr-knob)!important;opacity:1!important}
:is(#scrmgr-root,#scrmgr-quick)[data-ctl=inherit_capsule_accent] input.scrmgr-sw:disabled{opacity:.45!important}
#scrmgr-quick[data-ctl=inherit_capsule_accent] .scrmgr-qwin input.scrmgr-sw{width:34px!important;height:19px!important;min-width:34px!important;max-height:19px!important;min-height:0!important}
#scrmgr-quick[data-ctl=inherit_capsule_accent] .scrmgr-qwin input.scrmgr-sw::after{top:50%!important;left:2px!important;width:13px!important;height:13px!important;transform:translateY(-50%)!important}
#scrmgr-quick[data-ctl=inherit_capsule_accent] .scrmgr-qwin input.scrmgr-sw:checked::after{top:50%!important;left:17px!important;transform:translateY(-50%)!important}
.scrmgr-pv,.scrmgr-pv *,.scrmgr-pv *::before,.scrmgr-pv *::after{transition:none!important;animation:none!important}
.scrmgr-pv input.scrmgr-pv-real-sw:disabled{opacity:1!important;pointer-events:none!important}
.scrmgr-pv[data-ctl=inherit_capsule_accent] input.scrmgr-pv-real-sw{width:32px!important;height:18px!important;min-width:32px!important;max-height:18px!important}
.scrmgr-pv[data-ctl=inherit_capsule_accent] input.scrmgr-pv-real-sw::after{width:13px!important;height:13px!important;left:2px!important}
.scrmgr-pv[data-ctl=inherit_capsule_accent] input.scrmgr-pv-real-sw:checked::after{left:15px!important}
.scrmgr-pv[data-ctl=inherit_capsule] input.scrmgr-pv-real-sw{width:32px!important;height:18px!important;min-width:32px!important;max-height:18px!important}
.scrmgr-pv[data-ctl=inherit_capsule] input.scrmgr-pv-real-sw::after{width:13px!important;height:13px!important;left:2px!important}
.scrmgr-pv[data-ctl=inherit_capsule] input.scrmgr-pv-real-sw:checked::after{left:15px!important}
:is(#scrmgr-root,#scrmgr-quick) .scrmgr-ar2 i,:is(#scrmgr-root,#scrmgr-quick) .scrmgr-i i,:is(#scrmgr-root,#scrmgr-quick) .scrmgr-chev i{color:var(--scrmgr-fg)!important}
:is(#scrmgr-root,#scrmgr-quick) .scrmgr-ar2.dng i{color:#e5645f!important}
.scrmgr-row.off .scrmgr-nm .n{opacity:.45}
.scrmgr-toast.err{background:#b8332c}
.scrmgr-toast.top{bottom:auto;top:calc(56px + env(safe-area-inset-top,0px))}
.scrmgr-fl [hidden]{display:none!important}
.scrmgr-fl-stage{display:flex;justify-content:center;align-items:center;padding:16px;border:1px dashed var(--scrmgr-bd);border-radius:10px;margin-bottom:6px;min-height:92px}
.scrmgr-fl-g{display:flex;flex-direction:column;gap:6px;margin-bottom:6px}
.scrmgr-fl-rg{display:flex;align-items:center;gap:10px}.scrmgr-fl-rg input[type=range]{flex:1;min-width:0;accent-color:var(--scrmgr-acc)}.scrmgr-fl-out{min-width:46px;text-align:right;font-size:13px}
.scrmgr-fl-row{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.scrmgr-fl-name{font-size:12px;opacity:.75;word-break:break-all;flex:1;min-width:0}
.scrmgr-fl input[type=file]{font-size:13px;max-width:100%}
.scrmgr-fl-sep{height:1px;background:rgba(128,128,128,.25);margin:10px 0}
.scrmgr-font-config{display:flex;flex-direction:column;gap:10px;min-width:0;padding:4px 2px}
.scrmgr-font-controls{display:flex;align-items:center;gap:9px}.scrmgr-font-slider{flex:1;min-width:0;accent-color:var(--scrmgr-acc)}
.scrmgr-font-number{width:64px;min-width:64px;padding:5px 6px;border:1px solid var(--scrmgr-line);border-radius:7px;background:rgba(128,128,128,.12);color:var(--scrmgr-fg);font-size:15px;text-align:center}
.scrmgr-font-preview{padding:10px 12px;border:0;border-radius:12px;background:color-mix(in srgb,var(--scrmgr-fg) 7%,transparent);font-size:var(--scrmgr-preview-font,11px)}.scrmgr-font-preview-title{font-size:inherit;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.scrmgr-font-preview .scrmgr-meta{font-size:calc(var(--scrmgr-preview-font,11px) * .82)}
.scrmgr-vlist{border-color:color-mix(in srgb,var(--scrmgr-fg) 10%,transparent)}
.scrmgr-vrow{border-bottom-color:color-mix(in srgb,var(--scrmgr-fg) 9%,transparent)}
:is(#scrmgr-root,#scrmgr-quick) .scrmgr-qic{border-color:transparent;background:color-mix(in srgb,var(--scrmgr-fg) 9%,transparent)}
:is(#scrmgr-root,#scrmgr-quick) .scrmgr-qic:active{scale:.93}
.scrmgr-mark{background:var(--scrmgr-hl,rgba(255,224,102,.62));color:var(--scrmgr-hl-fg,inherit);text-decoration:var(--scrmgr-hl-deco,none);text-underline-offset:2px;border-radius:3px;padding:0 .08em}
.scrmgr-hl-demo{padding:12px 14px;border-radius:14px;background:var(--pb);color:var(--pi);font-size:14px;line-height:1.8;margin-bottom:8px}
.scrmgr-hl-m{background:var(--hl);color:var(--hlf);text-decoration:var(--hld);text-underline-offset:2px;border-radius:3px;padding:0 .1em}
.scrmgr-hl-cap{font-size:10.5px;opacity:.6;margin-top:2px}
.scrmgr-seg{display:flex;gap:6px;flex-wrap:wrap;margin:4px 0}
.scrmgr-seg .scrmgr-b{flex:1 1 0;min-width:64px;display:inline-flex;align-items:center;justify-content:center;text-align:center;white-space:nowrap;padding:6px 6px;font-size:12.5px;overflow:hidden;text-overflow:ellipsis}
.scrmgr-vm-btn{display:inline-flex;align-items:center;justify-content:center;gap:5px;padding:6px 10px;line-height:1.2}.scrmgr-vm-btn .fa-solid{margin:0}.scrmgr-vm-btn svg{width:14px;height:14px;flex:none}
.scrmgr-qvw{margin-left:auto;display:flex;gap:4px;align-items:center}
:is(#scrmgr-root,#scrmgr-quick) .scrmgr-qic.on{background:color-mix(in srgb,var(--scrmgr-acc) 26%,transparent)}

.scrmgr-qprev{margin-bottom:10px;min-height:168px;padding:12px 8px;border-radius:16px;background-color:var(--scrmgr-base);background-repeat:no-repeat;background-size:cover;background-position:center;display:flex;align-items:center;justify-content:center;overflow:hidden;border:1px solid color-mix(in srgb,var(--scrmgr-fg) 20%,transparent)}
.scrmgr-qwin-pv{position:relative!important;width:100%!important;max-width:260px;height:auto!important;margin:0 auto;left:auto!important;top:auto!important}
.scrmgr-qwin-pv .scrmgr-list{flex:none;max-height:none}
.scrmgr-fold{display:grid;grid-template-rows:0fr;transition:grid-template-rows .18s cubic-bezier(.22,1,.36,1)}
.scrmgr-fold.on{grid-template-rows:1fr}
.scrmgr-fold-in{overflow:hidden;min-height:0}
.scrmgr-fold.on .scrmgr-fold-in{overflow-y:auto;max-height:28dvh}
.scrmgr-vtools{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px;margin-bottom:6px}
.scrmgr-vtools .scrmgr-scope{grid-column:1 / -1;display:flex;align-items:center;justify-content:space-between;gap:8px;text-align:left}
.scrmgr-scope-t{flex:1;min-width:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.scrmgr-chev2{transition:transform .25s;font-size:11px}.scrmgr-chev2.up{transform:rotate(180deg)}
.scrmgr-mb.vbody{overflow-y:auto}
.scrmgr-mb.vbody>*{flex-shrink:0}
.scrmgr-mb.vbody .scrmgr-vlist{flex:none;height:min(44dvh,440px);min-height:190px}
.scrmgr-mb .scrmgr-vlist{border-color:color-mix(in srgb,var(--scrmgr-fg) 10%,transparent)}
#scrmgr-quick{background:transparent;pointer-events:none}
#scrmgr-quick[popover]{background:transparent}
#scrmgr-quick.on{display:block}
#scrmgr-quick>*{pointer-events:auto}
.scrmgr-qwin{position:absolute;display:flex;flex-direction:column;overflow:hidden;box-shadow:0 10px 32px rgba(0,0,0,.45)}
.scrmgr-qhd{display:flex;align-items:center;gap:4px;touch-action:none;cursor:move;user-select:none;-webkit-user-select:none}.scrmgr-qhd .scrmgr-sync{flex:1;margin-left:4px}
.scrmgr-qic{width:32px;height:32px;display:flex;align-items:center;justify-content:center;flex:none;padding:0;border:1px solid var(--scrmgr-line);border-radius:9px;background:transparent;color:var(--scrmgr-fg)}
.scrmgr-qwin .scrmgr-tab{padding:3px 11px;font-size:12px}

.scrmgr-qwin .scrmgr-list{min-height:0;overscroll-behavior:contain}

.scrmgr-qft{display:flex;flex-wrap:nowrap;align-items:center;width:100%;max-width:100%;min-width:0;overflow-x:auto;overflow-y:hidden;overscroll-behavior-x:contain;-webkit-overflow-scrolling:touch;touch-action:pan-x;scrollbar-width:none}
.scrmgr-qft .scrmgr-b{flex:1 0 auto;min-width:max-content;white-space:nowrap;touch-action:pan-x}
.scrmgr-qft.compact .scrmgr-b{flex-grow:0}
.scrmgr-qft::-webkit-scrollbar{display:none}
.scrmgr-qwin{width:min(248px,calc(100vw - 16px));height:min(360px,52dvh);border-radius:12px;font-size:12px}
.scrmgr-qhd{padding:4px 4px 3px 9px}.scrmgr-qhd b{font-size:12.5px;white-space:nowrap}.scrmgr-qhd .scrmgr-sync{font-size:9.5px;white-space:nowrap;overflow:hidden}
#scrmgr-quick .scrmgr-qic{width:26px!important;height:26px!important;min-width:26px!important;min-height:0!important;padding:0!important;border-radius:7px}#scrmgr-quick .scrmgr-qic svg{width:14px;height:14px}
.scrmgr-qwin .scrmgr-tabs{gap:4px;padding:0 6px 4px}#scrmgr-quick .scrmgr-tab{padding:2px 8px;font-size:11px;min-height:0;line-height:1.5}
.scrmgr-qwin .scrmgr-sbox{flex:none!important;min-height:28px!important;margin:0 6px 4px!important}#scrmgr-quick .scrmgr-sbox .scrmgr-in,.scrmgr-qwin-pv .scrmgr-sbox .scrmgr-in{height:28px!important;min-height:0!important;padding:2px 26px 2px 8px!important;margin:0!important;font-size:12px!important;box-sizing:border-box!important}#scrmgr-quick .scrmgr-x,.scrmgr-qwin-pv .scrmgr-x{right:5px!important;width:18px!important;height:18px!important;max-width:18px!important;max-height:18px!important}#scrmgr-quick .scrmgr-x svg{width:9px;height:9px}
.scrmgr-qwin .scrmgr-row{gap:4px;padding:3px 6px 3px 4px}.scrmgr-qwin .scrmgr-row.sub{padding-left:18px}.scrmgr-qwin .scrmgr-row .scrmgr-hdl{width:16px}
#scrmgr-quick .scrmgr-chev{width:20px;height:24px;min-width:20px;min-height:0;padding:0}
#scrmgr-quick .scrmgr-chev-svg{width:18px;height:18px}
.scrmgr-qacts{display:inline-flex;align-items:center;gap:2px;flex:none}
#scrmgr-quick .scrmgr-ar2,.scrmgr-qwin-pv .scrmgr-ar2{width:20px!important;height:20px!important;min-width:20px!important;min-height:0!important;padding:0!important;border-radius:6px;font-size:9.5px;display:inline-flex;align-items:center;justify-content:center;flex:none}
#scrmgr-quick[data-ctl=capsule] .scrmgr-qwin input.scrmgr-sw{width:34px!important;height:19px!important;min-width:34px!important;min-height:0!important;border-width:1px!important}
#scrmgr-quick[data-ctl=capsule] .scrmgr-qwin input.scrmgr-sw::after{width:15px!important;height:15px!important}
#scrmgr-quick[data-ctl=capsule] .scrmgr-qwin input.scrmgr-sw:checked::after{left:16px!important}
.scrmgr-qft{gap:5px;padding:4px 6px}#scrmgr-quick .scrmgr-qft .scrmgr-b{padding:4px 6px;font-size:11.5px;min-height:0}
#scrmgr-root .scrmgr-b,#scrmgr-root .scrmgr-tab,#scrmgr-root .scrmgr-ar2,#scrmgr-root .scrmgr-in,#scrmgr-root .scrmgr-sel{border-radius:10px}
#scrmgr-root .scrmgr-win,#scrmgr-root .scrmgr-box{border-radius:16px}
#scrmgr-root .scrmgr-b,#scrmgr-root .scrmgr-tab{font-size:12px}
.scrmgr-tray{display:grid;grid-template-rows:0fr;flex:none;opacity:0;transition:grid-template-rows .28s cubic-bezier(.22,1,.36,1),opacity .2s ease}
.scrmgr-tray.on{grid-template-rows:1fr;opacity:1}
.scrmgr-tray-in{overflow:hidden;min-height:0}
@keyframes stm-in{from{opacity:.4}}
.stm-in{animation:stm-in .16s ease-out}
.scrmgr-tray-bar{display:flex;gap:6px;padding:6px 8px 8px}
.scrmgr-tray-bar .scrmgr-b{flex:1;min-width:0;min-height:36px;transform:translateY(-8px);transition:transform .3s cubic-bezier(.22,1,.36,1)}
.scrmgr-tray.on .scrmgr-tray-bar .scrmgr-b{transform:none}
.scrmgr-tray-bar .scrmgr-b:disabled{opacity:.3}
#scrmgr-root .scrmgr-ar2.scrmgr-more{transition:background .2s,border-color .2s}
#scrmgr-root .scrmgr-ar2.scrmgr-more.on{border-color:var(--scrmgr-acc);background:var(--scrmgr-tint)}
:is(#scrmgr-root,#scrmgr-quick):not([data-material=classic]):not([data-material=inherit]) .scrmgr-list{border-color:color-mix(in srgb,var(--scrmgr-fg) 10%,transparent);padding:4px 6px}
:is(#scrmgr-root,#scrmgr-quick):not([data-material=classic]):not([data-material=inherit]) .scrmgr-row{margin:4px 0;border:1px solid color-mix(in srgb,var(--scrmgr-fg) 10%,transparent);border-radius:12px;background:color-mix(in srgb,var(--scrmgr-fg) 4%,transparent)}
:is(#scrmgr-root,#scrmgr-quick):not([data-material=classic]):not([data-material=inherit]) .scrmgr-row.fd{background:color-mix(in srgb,var(--scrmgr-acc) 12%,transparent)}
:is(#scrmgr-root,#scrmgr-quick):not([data-material=classic]):not([data-material=inherit]) .scrmgr-row.din{background:var(--scrmgr-tint)}
:is(#scrmgr-root,#scrmgr-quick):not([data-material=classic]):not([data-material=inherit]) :is(.scrmgr-ar2,.scrmgr-tab,.scrmgr-b:not(.pri):not(.on):not(.dng)){border-color:color-mix(in srgb,var(--scrmgr-fg) 18%,transparent)}

:is(#scrmgr-root,#scrmgr-quick) .scrmgr-row.dbef{box-shadow:inset 0 3px 0 var(--scrmgr-acc)}:is(#scrmgr-root,#scrmgr-quick) .scrmgr-row.daft{box-shadow:inset 0 -3px 0 var(--scrmgr-acc)}
:is(#scrmgr-root,#scrmgr-quick)[data-material] :is(.scrmgr-mh,.scrmgr-mf,.scrmgr-list,.scrmgr-index-line){border-color:transparent}
:is(#scrmgr-root,#scrmgr-quick)[data-material] :is(.scrmgr-win,.scrmgr-box){border-color:color-mix(in srgb,var(--scrmgr-fg) 7%,transparent)}
:is(#scrmgr-root,#scrmgr-quick)[data-material] .scrmgr-box{border-radius:20px;background:color-mix(in srgb,var(--scrmgr-base) max(var(--scrmgr-glass-opacity,82%),72%),transparent)}
:is(#scrmgr-root,#scrmgr-quick)[data-material][data-material=classic] .scrmgr-box{background:var(--scrmgr-base)}
:is(#scrmgr-root,#scrmgr-quick)[data-material] :is(.scrmgr-ar2,.scrmgr-tab,.scrmgr-in,.scrmgr-sel,.scrmgr-b:not(.dng):not(.pri):not(.on)){border-color:transparent;background-color:color-mix(in srgb,var(--scrmgr-fg) 9%,transparent);box-shadow:none}
:is(#scrmgr-root,#scrmgr-quick)[data-material] :is(.scrmgr-b.pri,.scrmgr-b.on,.scrmgr-tab.on,.scrmgr-ar2.on){border-color:transparent;background-color:color-mix(in srgb,var(--scrmgr-acc) 26%,transparent)}
:is(#scrmgr-root,#scrmgr-quick)[data-material] .scrmgr-b.dng{border-color:transparent;background-color:rgba(217,83,79,.18)}
:is(#scrmgr-root,#scrmgr-quick)[data-material] .scrmgr-row{border-color:transparent}
:is(#scrmgr-root,#scrmgr-quick)[data-material] .scrmgr-row.fd{border-left-width:3px;border-left-style:solid}
:is(#scrmgr-root,#scrmgr-quick)[data-material] .scrmgr-mf .scrmgr-b{flex:1;min-height:40px}
:is(#scrmgr-root,#scrmgr-quick):not([data-material=classic]):not([data-material=inherit]){background:transparent}
.scrmgr-list .scrmgr-tray{transition:none;position:relative;z-index:1}
.scrmgr-list .scrmgr-tray-bar .scrmgr-b{transform:none;transition:scale .12s}
/* 玻璃高光双风格：局部角光 / 全包围厚度光。仅静态 CSS，不增加监听器、动画或逐行计算。 */
/* 局部角光：左上是唯一主光源；右下是第二层柔和反射；底边回光最弱。 */
/* ===== 玻璃高光 · 共用：角光与扩散由伪元素充当边框，宿主边框归零 ===== */
:is(#scrmgr-root,#scrmgr-quick)[data-glass-edge=on]:is([data-glass-edge-style=corner],[data-glass-edge-style=diffuse]):not([data-material=classic]):not([data-material=inherit]) :is(.scrmgr-win,.scrmgr-box,.scrmgr-row,.scrmgr-b,.scrmgr-tab,.scrmgr-qic,.scrmgr-ar2){position:relative;isolation:isolate;border-width:0!important}
:is(#scrmgr-root,#scrmgr-quick)[data-glass-edge=on]:is([data-glass-edge-style=corner],[data-glass-edge-style=diffuse]):not([data-material=classic]):not([data-material=inherit]) .scrmgr-row{--scrmgr-glass-tint:var(--scrmgr-row-accent,var(--scrmgr-acc))}
:is(#scrmgr-root,#scrmgr-quick)[data-glass-edge=on]:is([data-glass-edge-style=corner],[data-glass-edge-style=diffuse]):not([data-material=classic]):not([data-material=inherit])[data-folder-arc=on] .scrmgr-row.fd{padding-left:11px}
#scrmgr-quick[data-glass-edge=on][data-folder-arc=on]:is([data-glass-edge-style=corner],[data-glass-edge-style=diffuse]):not([data-material=classic]):not([data-material=inherit]) .scrmgr-qwin .scrmgr-row.fd{padding-left:7px}
.scrmgr-pv.edge-on:is(.corner,.diffuse) :is(.scrmgr-pv-win,.scrmgr-pv-row,.scrmgr-pv-b){position:relative;isolation:isolate}

/* ===== 角光 ===== */
:is(#scrmgr-root,#scrmgr-quick)[data-glass-edge=on][data-glass-edge-style=corner]:not([data-material=classic]):not([data-material=inherit]){--scrmgr-reflect-color:var(--scrmgr-acc)}
:is(#scrmgr-root,#scrmgr-quick)[data-glass-edge=on][data-glass-edge-style=corner][data-glass-reflect=white]:not([data-material=classic]):not([data-material=inherit]){--scrmgr-reflect-color:#fff}
:is(#scrmgr-root,#scrmgr-quick)[data-glass-edge=on][data-glass-edge-style=corner][data-glass-reflect=self]:not([data-material=classic]):not([data-material=inherit]) .scrmgr-row.fd{--scrmgr-reflect-color:var(--scrmgr-row-accent,var(--scrmgr-acc))}
:is(#scrmgr-root,#scrmgr-quick)[data-glass-edge=on][data-glass-edge-style=corner][data-glass-reflect=adjacent]:not([data-material=classic]):not([data-material=inherit]) .scrmgr-row.fd{--scrmgr-reflect-color:var(--scrmgr-folder-reflect-accent,var(--scrmgr-acc))}
:is(#scrmgr-root,#scrmgr-quick)[data-glass-edge=on][data-glass-edge-style=corner]:not([data-material=classic]):not([data-material=inherit]) :is(.scrmgr-win,.scrmgr-box,.scrmgr-row,.scrmgr-b,.scrmgr-tab,.scrmgr-qic,.scrmgr-ar2)::after,:is(#scrmgr-root,#scrmgr-quick)[data-glass-edge=on][data-glass-edge-style=corner]:not([data-material=classic]):not([data-material=inherit]) :is(.scrmgr-win,.scrmgr-box,.scrmgr-row,.scrmgr-b,.scrmgr-tab,.scrmgr-qic,.scrmgr-ar2)::before,.scrmgr-pv.edge-on.corner :is(.scrmgr-pv-win,.scrmgr-pv-row,.scrmgr-pv-b)::after,.scrmgr-pv.edge-on.corner :is(.scrmgr-pv-win,.scrmgr-pv-row,.scrmgr-pv-b)::before{content:"";position:absolute;inset:0;z-index:2;pointer-events:none;border-radius:inherit;box-sizing:border-box;border:1.35px solid transparent;-webkit-mask:linear-gradient(#000 0 0) padding-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask-composite:exclude}
:is(#scrmgr-root,#scrmgr-quick)[data-glass-edge=on][data-glass-edge-style=corner]:not([data-material=classic]):not([data-material=inherit]) :is(.scrmgr-win,.scrmgr-box)::after,:is(#scrmgr-root,#scrmgr-quick)[data-glass-edge=on][data-glass-edge-style=corner]:not([data-material=classic]):not([data-material=inherit]) :is(.scrmgr-win,.scrmgr-box)::before{border-width:1.8px}
/* 默认上沿光 / 下沿反光 */
:is(#scrmgr-root,#scrmgr-quick)[data-glass-edge=on][data-glass-edge-style=corner]:not([data-material=classic]):not([data-material=inherit]) :is(.scrmgr-win,.scrmgr-box,.scrmgr-row,.scrmgr-b,.scrmgr-tab,.scrmgr-qic,.scrmgr-ar2)::after{background:radial-gradient(ellipse 76% 112% at 0% 0%,rgba(255,255,255,.94) 0%,rgba(255,255,255,.56) 11%,rgba(255,255,255,.18) 27%,transparent 60%) border-box,radial-gradient(ellipse 17% 33% at 100% 0%,color-mix(in srgb,color-mix(in srgb,#fff 18%,var(--scrmgr-reflect-color) 82%) 16%,transparent) 0%,color-mix(in srgb,var(--scrmgr-reflect-color) 7%,transparent) 38%,transparent 80%) border-box;opacity:.98}
:is(#scrmgr-root,#scrmgr-quick)[data-glass-edge=on][data-glass-edge-style=corner]:not([data-material=classic]):not([data-material=inherit]) :is(.scrmgr-win,.scrmgr-box,.scrmgr-row,.scrmgr-b,.scrmgr-tab,.scrmgr-qic,.scrmgr-ar2)::before{background:radial-gradient(ellipse 56% 98% at 100% 100%,color-mix(in srgb,color-mix(in srgb,#fff 24%,var(--scrmgr-reflect-color) 76%) 52%,transparent) 0%,color-mix(in srgb,var(--scrmgr-reflect-color) 17%,transparent) 24%,transparent 70%) border-box,radial-gradient(ellipse 13% 31% at 0% 100%,color-mix(in srgb,color-mix(in srgb,#fff 6%,var(--scrmgr-reflect-color) 94%) 7%,transparent) 0%,color-mix(in srgb,var(--scrmgr-reflect-color) 3%,transparent) 34%,transparent 80%) border-box,radial-gradient(ellipse 76% 22% at 78% 100%,color-mix(in srgb,color-mix(in srgb,#fff 4%,var(--scrmgr-reflect-color) 96%) 4%,transparent) 0%,color-mix(in srgb,var(--scrmgr-reflect-color) 2%,transparent) 40%,transparent 84%) border-box;opacity:.5}
/* 主按钮与选中项 */
:is(#scrmgr-root,#scrmgr-quick)[data-glass-edge=on][data-glass-edge-style=corner]:not([data-material=classic]):not([data-material=inherit]) :is(.scrmgr-b.pri,.scrmgr-b.on,.scrmgr-tab.on,.scrmgr-qic.on,.scrmgr-ar2.on)::after{background:radial-gradient(ellipse 76% 112% at 0% 0%,color-mix(in srgb,#fff 90%,var(--scrmgr-acc) 10%) 0%,rgba(255,255,255,.54) 11%,rgba(255,255,255,.18) 27%,transparent 60%) border-box;opacity:.98}
:is(#scrmgr-root,#scrmgr-quick)[data-glass-edge=on][data-glass-edge-style=corner]:not([data-material=classic]):not([data-material=inherit]) :is(.scrmgr-b.pri,.scrmgr-b.on,.scrmgr-tab.on,.scrmgr-qic.on,.scrmgr-ar2.on)::before{background:radial-gradient(ellipse 52% 92% at 100% 100%,color-mix(in srgb,#fff 13%,var(--scrmgr-acc) 87%) 0%,color-mix(in srgb,var(--scrmgr-acc) 12%,transparent) 25%,transparent 70%) border-box,radial-gradient(ellipse 17% 33% at 0% 100%,color-mix(in srgb,#fff 9%,var(--scrmgr-acc) 91%) 0%,color-mix(in srgb,var(--scrmgr-acc) 4%,transparent) 40%,transparent 80%) border-box,radial-gradient(ellipse 88% 28% at 78% 100%,color-mix(in srgb,#fff 7%,var(--scrmgr-acc) 93%) 0%,color-mix(in srgb,var(--scrmgr-acc) 4%,transparent) 38%,transparent 84%) border-box;opacity:.27}
/* 危险按钮 */
:is(#scrmgr-root,#scrmgr-quick)[data-glass-edge=on][data-glass-edge-style=corner]:not([data-material=classic]):not([data-material=inherit]) .scrmgr-b.dng::after{background:radial-gradient(ellipse 76% 112% at 0% 0%,rgba(255,255,255,.88) 0%,rgba(255,255,255,.48) 12%,rgba(217,83,79,.1) 30%,transparent 62%) border-box;opacity:.95}
:is(#scrmgr-root,#scrmgr-quick)[data-glass-edge=on][data-glass-edge-style=corner]:not([data-material=classic]):not([data-material=inherit]) .scrmgr-b.dng::before{background:radial-gradient(ellipse 58% 102% at 100% 100%,rgba(255,255,255,.16) 0%,rgba(217,83,79,.12) 25%,transparent 72%),radial-gradient(ellipse 88% 30% at 78% 100%,rgba(217,83,79,.06) 0%,transparent 84%) border-box;opacity:.28}
/* 关闭的条目 */
:is(#scrmgr-root,#scrmgr-quick)[data-glass-edge=on][data-glass-edge-style=corner]:not([data-material=classic]):not([data-material=inherit]) .scrmgr-row.off::after{opacity:.38;filter:saturate(.45)}
:is(#scrmgr-root,#scrmgr-quick)[data-glass-edge=on][data-glass-edge-style=corner]:not([data-material=classic]):not([data-material=inherit]) .scrmgr-row.off::before{background:radial-gradient(ellipse 58% 102% at 100% 100%,rgba(205,211,222,.13) 0%,rgba(180,188,202,.06) 25%,transparent 72%),radial-gradient(ellipse 88% 30% at 78% 100%,rgba(205,211,222,.07) 0%,rgba(180,188,202,.03) 38%,transparent 84%) border-box;opacity:.22;filter:saturate(.38)}
/* 文件夹：开启 */
:is(#scrmgr-root,#scrmgr-quick)[data-glass-edge=on][data-glass-edge-style=corner]:not([data-material=classic]):not([data-material=inherit]) .scrmgr-row.fd:not(.off)::after{background:radial-gradient(ellipse 76% 112% at 0% 0%,rgba(255,255,255,.94) 0%,rgba(255,255,255,.56) 11%,rgba(255,255,255,.18) 27%,transparent 60%) border-box,radial-gradient(ellipse 17% 33% at 100% 0%,color-mix(in srgb,color-mix(in srgb,#fff 18%,var(--scrmgr-reflect-color) 78%) 34%,transparent) 0%,color-mix(in srgb,var(--scrmgr-reflect-color) 16%,transparent) 38%,transparent 80%) border-box;opacity:.98}
:is(#scrmgr-root,#scrmgr-quick)[data-glass-edge=on][data-glass-edge-style=corner]:not([data-material=classic]):not([data-material=inherit]) .scrmgr-row.fd:not(.off)::before{--c:var(--scrmgr-folder-reflect-accent,var(--scrmgr-glass-tint,var(--scrmgr-acc)));background:radial-gradient(ellipse 56% 98% at 100% 100%,color-mix(in srgb,color-mix(in srgb,#fff 24%,var(--c) 76%) 74%,transparent) 0%,color-mix(in srgb,var(--c) 27%,transparent) 24%,transparent 70%) border-box,radial-gradient(ellipse 13% 31% at 0% 100%,color-mix(in srgb,color-mix(in srgb,#fff 6%,var(--c) 94%) 24%,transparent) 0%,color-mix(in srgb,var(--c) 10%,transparent) 34%,transparent 80%) border-box,radial-gradient(ellipse 76% 22% at 78% 100%,color-mix(in srgb,color-mix(in srgb,#fff 4%,var(--c) 96%) 9%,transparent) 0%,color-mix(in srgb,var(--c) 5%,transparent) 40%,transparent 84%) border-box;opacity:.5}
/* 文件夹：关闭 */
:is(#scrmgr-root,#scrmgr-quick)[data-glass-edge=on][data-glass-edge-style=corner]:not([data-material=classic]):not([data-material=inherit]) .scrmgr-row.fd.off::after{background:radial-gradient(ellipse 80% 116% at 0% 0%,color-mix(in srgb,#fff 88%,var(--scrmgr-row-accent,var(--scrmgr-acc)) 12%) 0%,rgba(255,255,255,.52) 11%,color-mix(in srgb,var(--scrmgr-row-accent,var(--scrmgr-acc)) 10%,transparent) 29%,transparent 62%) border-box,radial-gradient(ellipse 17% 33% at 100% 0%,color-mix(in srgb,#fff 34%,var(--scrmgr-reflect-color,#fff) 66%) 0%,color-mix(in srgb,var(--scrmgr-reflect-color,#fff) 7%,transparent) 40%,transparent 80%) border-box}
:is(#scrmgr-root,#scrmgr-quick)[data-glass-edge=on][data-glass-edge-style=corner]:not([data-material=classic]):not([data-material=inherit]) .scrmgr-row.fd.off::before{background:radial-gradient(ellipse 50% 88% at 100% 100%,color-mix(in srgb,#fff 9%,var(--scrmgr-folder-reflect-accent,var(--scrmgr-acc)) 91%) 0%,color-mix(in srgb,var(--scrmgr-folder-reflect-accent,var(--scrmgr-acc)) 6%,transparent) 25%,transparent 70%) border-box,radial-gradient(ellipse 12% 39% at 0% 100%,color-mix(in srgb,var(--scrmgr-folder-reflect-accent,#fff) 5.5%,transparent) 0%,color-mix(in srgb,var(--scrmgr-folder-reflect-accent,#fff) 2.5%,transparent) 34%,transparent 82%) border-box,radial-gradient(ellipse 82% 26% at 80% 100%,rgba(190,197,208,.045) 0%,rgba(190,197,208,.02) 42%,transparent 86%) border-box;opacity:.19;filter:saturate(.45)}
#scrmgr-quick[data-glass-edge=on][data-glass-edge-style=corner]:not([data-material=classic]):not([data-material=inherit]) .scrmgr-row.fd.off::before{opacity:.17}

/* 角光 · 预览 */
.scrmgr-pv.edge-on.corner :is(.scrmgr-pv-win,.scrmgr-pv-row,.scrmgr-pv-b)::after{background:radial-gradient(ellipse 76% 112% at 0% 0%,rgba(255,255,255,.94) 0%,rgba(255,255,255,.56) 11%,rgba(255,255,255,.18) 27%,transparent 60%) border-box,radial-gradient(ellipse 17% 33% at 100% 0%,color-mix(in srgb,color-mix(in srgb,#fff 18%,var(--pacc) 82%) 16%,transparent) 0%,color-mix(in srgb,var(--pacc) 7%,transparent) 38%,transparent 80%) border-box;opacity:.98}
.scrmgr-pv.edge-on.corner :is(.scrmgr-pv-win,.scrmgr-pv-row,.scrmgr-pv-b)::before{background:radial-gradient(ellipse 56% 98% at 100% 100%,color-mix(in srgb,color-mix(in srgb,#fff 24%,var(--pacc) 76%) 52%,transparent) 0%,color-mix(in srgb,var(--pacc) 17%,transparent) 24%,transparent 70%) border-box,radial-gradient(ellipse 13% 31% at 0% 100%,color-mix(in srgb,color-mix(in srgb,#fff 6%,var(--pacc) 94%) 7%,transparent) 0%,color-mix(in srgb,var(--pacc) 3%,transparent) 34%,transparent 80%) border-box,radial-gradient(ellipse 76% 22% at 78% 100%,color-mix(in srgb,color-mix(in srgb,#fff 4%,var(--pacc) 96%) 4%,transparent) 0%,color-mix(in srgb,var(--pacc) 2%,transparent) 40%,transparent 84%) border-box;opacity:.5}
.scrmgr-pv.edge-on.corner .scrmgr-pv-row.off::after{opacity:.38;filter:saturate(.45)}
.scrmgr-pv.edge-on.corner .scrmgr-pv-row.off::before{opacity:.22;filter:saturate(.38)}
.scrmgr-pv.edge-on.corner .scrmgr-pv-row.fd{--p-reflect-upper:var(--pacc);--p-reflect-lower:var(--pacc);--p-k:4%}
.scrmgr-pv.edge-on.corner.reflect-white .scrmgr-pv-row.fd{--p-reflect-upper:#fff;--p-reflect-lower:#fff}
.scrmgr-pv.edge-on.corner.reflect-self .scrmgr-pv-row.fd{--p-reflect-upper:var(--p-row-accent,var(--pacc));--p-reflect-lower:var(--p-row-accent,var(--pacc))}
.scrmgr-pv.edge-on.corner.reflect-adjacent .scrmgr-pv-row.fd{--p-reflect-upper:var(--p-upper-accent,#fff);--p-reflect-lower:var(--p-lower-accent,#fff)}
.scrmgr-qprev.scrmgr-pv.edge-on.corner .scrmgr-pv-row.fd{--p-k:5%}
.scrmgr-pv.edge-on.corner .scrmgr-pv-row.fd:not(.off)::after{background:radial-gradient(ellipse 76% 112% at 0% 0%,rgba(255,255,255,.94) 0%,rgba(255,255,255,.56) 11%,rgba(255,255,255,.18) 27%,transparent 60%) border-box,radial-gradient(ellipse 17% 33% at 100% 0%,color-mix(in srgb,color-mix(in srgb,#fff 18%,var(--p-reflect-upper) 78%) 34%,transparent) 0%,color-mix(in srgb,var(--p-reflect-upper) 16%,transparent) 38%,transparent 80%) border-box;opacity:.98}
.scrmgr-pv.edge-on.corner .scrmgr-pv-row.fd:not(.off)::before{background:radial-gradient(ellipse 56% 98% at 100% 100%,color-mix(in srgb,color-mix(in srgb,#fff 24%,var(--p-reflect-lower) 76%) 74%,transparent) 0%,color-mix(in srgb,var(--p-reflect-lower) 27%,transparent) 24%,transparent 70%) border-box,radial-gradient(ellipse 13% 31% at 0% 100%,color-mix(in srgb,color-mix(in srgb,#fff 6%,var(--p-reflect-lower) 94%) 24%,transparent) 0%,color-mix(in srgb,var(--p-reflect-lower) 10%,transparent) 34%,transparent 80%) border-box,radial-gradient(ellipse 76% 22% at 78% 100%,color-mix(in srgb,color-mix(in srgb,#fff 4%,var(--p-reflect-lower) 96%) 9%,transparent) 0%,color-mix(in srgb,var(--p-reflect-lower) var(--p-k),transparent) 40%,transparent 84%) border-box;opacity:.5}
.scrmgr-pv.edge-on.corner .scrmgr-pv-row.fd.off::after{background:radial-gradient(ellipse 80% 116% at 0% 0%,color-mix(in srgb,#fff 88%,var(--pacc) 12%) 0%,rgba(255,255,255,.52) 11%,color-mix(in srgb,var(--pacc) 10%,transparent) 29%,transparent 62%) border-box}
.scrmgr-pv.edge-on.corner .scrmgr-pv-row.fd.off::before{background:radial-gradient(ellipse 58% 102% at 100% 100%,color-mix(in srgb,#fff 20%,var(--pacc) 80%) 0%,color-mix(in srgb,var(--pacc) 16%,transparent) 24%,transparent 70%),radial-gradient(ellipse 88% 30% at 78% 100%,color-mix(in srgb,#fff 10%,var(--pacc) 90%) 0%,color-mix(in srgb,var(--pacc) 7%,transparent) 38%,transparent 84%) border-box}

/* ===== 扩散渐变 ===== */
:is(#scrmgr-root,#scrmgr-quick)[data-glass-edge=on][data-glass-edge-style=diffuse]:not([data-material=classic]):not([data-material=inherit]) :is(.scrmgr-win,.scrmgr-box,.scrmgr-row,.scrmgr-b,.scrmgr-tab,.scrmgr-qic,.scrmgr-ar2)::after,:is(#scrmgr-root,#scrmgr-quick)[data-glass-edge=on][data-glass-edge-style=diffuse]:not([data-material=classic]):not([data-material=inherit]) :is(.scrmgr-win,.scrmgr-box,.scrmgr-row,.scrmgr-b,.scrmgr-tab,.scrmgr-qic,.scrmgr-ar2)::before,.scrmgr-pv.edge-on.diffuse :is(.scrmgr-pv-win,.scrmgr-pv-row,.scrmgr-pv-b)::after,.scrmgr-pv.edge-on.diffuse :is(.scrmgr-pv-win,.scrmgr-pv-row,.scrmgr-pv-b)::before{content:"";position:absolute;inset:0;z-index:2;pointer-events:none;border-radius:inherit;box-sizing:border-box;border:0;-webkit-mask:none;mask:none}
:is(#scrmgr-root,#scrmgr-quick)[data-glass-edge=on][data-glass-edge-style=diffuse]:not([data-material=classic]):not([data-material=inherit]) :is(.scrmgr-win,.scrmgr-box,.scrmgr-row,.scrmgr-b,.scrmgr-tab,.scrmgr-qic,.scrmgr-ar2)::after{background:radial-gradient(ellipse 76% 112% at 0% 0%,color-mix(in srgb,#fff 90%,var(--scrmgr-glass-tint,var(--scrmgr-fg)) 10%) 0%,rgba(255,255,255,.54) 11%,rgba(255,255,255,.18) 27%,transparent 60%);opacity:.98}
:is(#scrmgr-root,#scrmgr-quick)[data-glass-edge=on][data-glass-edge-style=diffuse]:not([data-material=classic]):not([data-material=inherit]) :is(.scrmgr-win,.scrmgr-box,.scrmgr-row,.scrmgr-b,.scrmgr-tab,.scrmgr-qic,.scrmgr-ar2)::before{background:radial-gradient(ellipse 58% 102% at 100% 100%,color-mix(in srgb,#fff 22%,var(--scrmgr-glass-tint,var(--scrmgr-acc)) 78%) 0%,color-mix(in srgb,var(--scrmgr-glass-tint,var(--scrmgr-acc)) 17%,transparent) 24%,transparent 70%),radial-gradient(ellipse 88% 30% at 78% 100%,color-mix(in srgb,#fff 12%,var(--scrmgr-glass-tint,var(--scrmgr-acc)) 88%) 0%,color-mix(in srgb,var(--scrmgr-glass-tint,var(--scrmgr-acc)) 7%,transparent) 38%,transparent 84%);opacity:.42}
:is(#scrmgr-root,#scrmgr-quick)[data-glass-edge=on][data-glass-edge-style=diffuse]:not([data-material=classic]):not([data-material=inherit]) :is(.scrmgr-win,.scrmgr-box)::after{background:radial-gradient(ellipse 82% 118% at 0% 0%,rgba(255,255,255,.92) 0%,rgba(255,255,255,.56) 11%,rgba(255,255,255,.18) 28%,transparent 62%);opacity:1}
:is(#scrmgr-root,#scrmgr-quick)[data-glass-edge=on][data-glass-edge-style=diffuse]:not([data-material=classic]):not([data-material=inherit]) :is(.scrmgr-win,.scrmgr-box)::before{background:radial-gradient(ellipse 56% 100% at 100% 100%,color-mix(in srgb,#fff 20%,var(--scrmgr-acc) 80%) 0%,color-mix(in srgb,var(--scrmgr-acc) 16%,transparent) 25%,transparent 72%),radial-gradient(ellipse 88% 28% at 80% 100%,color-mix(in srgb,#fff 10%,var(--scrmgr-acc) 90%) 0%,color-mix(in srgb,var(--scrmgr-acc) 6%,transparent) 40%,transparent 86%);opacity:.4}
:is(#scrmgr-root,#scrmgr-quick)[data-glass-edge=on][data-glass-edge-style=diffuse]:not([data-material=classic]):not([data-material=inherit]) .scrmgr-row.fd::after{background:radial-gradient(ellipse 80% 116% at 0% 0%,color-mix(in srgb,#fff 88%,var(--scrmgr-row-accent,var(--scrmgr-acc)) 12%) 0%,rgba(255,255,255,.52) 11%,color-mix(in srgb,var(--scrmgr-row-accent,var(--scrmgr-acc)) 10%,transparent) 29%,transparent 62%);opacity:.98}
:is(#scrmgr-root,#scrmgr-quick)[data-glass-edge=on][data-glass-edge-style=diffuse]:not([data-material=classic]):not([data-material=inherit]) .scrmgr-row.fd::before{background:radial-gradient(ellipse 58% 102% at 100% 100%,color-mix(in srgb,#fff 20%,var(--scrmgr-row-accent,var(--scrmgr-acc)) 80%) 0%,color-mix(in srgb,var(--scrmgr-row-accent,var(--scrmgr-acc)) 17%,transparent) 24%,transparent 70%),radial-gradient(ellipse 88% 30% at 78% 100%,color-mix(in srgb,#fff 10%,var(--scrmgr-row-accent,var(--scrmgr-acc)) 90%) 0%,color-mix(in srgb,var(--scrmgr-row-accent,var(--scrmgr-acc)) 7%,transparent) 38%,transparent 84%);opacity:.4}
:is(#scrmgr-root,#scrmgr-quick)[data-glass-edge=on][data-glass-edge-style=diffuse]:not([data-material=classic]):not([data-material=inherit]) .scrmgr-row.off::after{opacity:.34;filter:saturate(.42)}
:is(#scrmgr-root,#scrmgr-quick)[data-glass-edge=on][data-glass-edge-style=diffuse]:not([data-material=classic]):not([data-material=inherit]) .scrmgr-row.off::before{background:radial-gradient(ellipse 58% 102% at 100% 100%,rgba(205,211,222,.13) 0%,rgba(180,188,202,.06) 25%,transparent 72%),radial-gradient(ellipse 88% 30% at 78% 100%,rgba(205,211,222,.07) 0%,rgba(180,188,202,.03) 38%,transparent 84%);opacity:.18;filter:saturate(.3)}
.scrmgr-pv.edge-on.diffuse :is(.scrmgr-pv-win,.scrmgr-pv-row,.scrmgr-pv-b)::after{background:radial-gradient(ellipse 76% 112% at 0% 0%,rgba(255,255,255,.94) 0%,rgba(255,255,255,.55) 11%,rgba(255,255,255,.18) 27%,transparent 60%);opacity:.98}
.scrmgr-pv.edge-on.diffuse :is(.scrmgr-pv-win,.scrmgr-pv-row,.scrmgr-pv-b)::before{background:radial-gradient(ellipse 58% 102% at 100% 100%,color-mix(in srgb,#fff 20%,var(--pacc) 80%) 0%,color-mix(in srgb,var(--pacc) 16%,transparent) 24%,transparent 70%),radial-gradient(ellipse 88% 30% at 78% 100%,color-mix(in srgb,#fff 10%,var(--pacc) 90%) 0%,color-mix(in srgb,var(--pacc) 7%,transparent) 38%,transparent 84%);opacity:.4}
.scrmgr-pv.edge-on.diffuse .scrmgr-pv-row.off::after{opacity:.34;filter:saturate(.42)}
.scrmgr-pv.edge-on.diffuse .scrmgr-pv-row.off::before{opacity:.18;filter:saturate(.3)}
/* 扩散高光 · 面板光层级 / 上下角独立开关 / 按钮条目透明度 */
:is(#scrmgr-root,#scrmgr-quick)[data-glass-edge=on][data-glass-edge-style=diffuse]:not([data-material=classic]):not([data-material=inherit])[data-diffuse-panel-layer=under] :is(.scrmgr-win,.scrmgr-box,.scrmgr-qwin)::after,
:is(#scrmgr-root,#scrmgr-quick)[data-glass-edge=on][data-glass-edge-style=diffuse]:not([data-material=classic]):not([data-material=inherit])[data-diffuse-panel-layer=under] :is(.scrmgr-win,.scrmgr-box,.scrmgr-qwin)::before{z-index:-1!important}
:is(#scrmgr-root,#scrmgr-quick)[data-glass-edge=on][data-glass-edge-style=diffuse]:not([data-material=classic]):not([data-material=inherit])[data-diffuse-panel-tl=off] :is(.scrmgr-win,.scrmgr-box,.scrmgr-qwin)::after{display:none!important}
:is(#scrmgr-root,#scrmgr-quick)[data-glass-edge=on][data-glass-edge-style=diffuse]:not([data-material=classic]):not([data-material=inherit])[data-diffuse-panel-br=off] :is(.scrmgr-win,.scrmgr-box,.scrmgr-qwin)::before{display:none!important}
:is(#scrmgr-root,#scrmgr-quick)[data-glass-edge=on][data-glass-edge-style=diffuse]:not([data-material=classic]):not([data-material=inherit]) :is(.scrmgr-row,.scrmgr-b,.scrmgr-tab,.scrmgr-qic,.scrmgr-ar2)::after{opacity:calc(.98 * var(--scrmgr-diffuse-btn-op,1))!important}
:is(#scrmgr-root,#scrmgr-quick)[data-glass-edge=on][data-glass-edge-style=diffuse]:not([data-material=classic]):not([data-material=inherit]) :is(.scrmgr-row,.scrmgr-b,.scrmgr-tab,.scrmgr-qic,.scrmgr-ar2)::before{opacity:calc(.42 * var(--scrmgr-diffuse-btn-op,1))!important}
:is(#scrmgr-root,#scrmgr-quick)[data-glass-edge=on][data-glass-edge-style=diffuse]:not([data-material=classic]):not([data-material=inherit]) .scrmgr-row.off::after{opacity:calc(.34 * var(--scrmgr-diffuse-btn-op,1))!important}
:is(#scrmgr-root,#scrmgr-quick)[data-glass-edge=on][data-glass-edge-style=diffuse]:not([data-material=classic]):not([data-material=inherit]) .scrmgr-row.off::before{opacity:calc(.18 * var(--scrmgr-diffuse-btn-op,1))!important}
.scrmgr-pv.edge-on.diffuse[data-diffuse-panel-layer=under] .scrmgr-pv-win::after,
.scrmgr-pv.edge-on.diffuse[data-diffuse-panel-layer=under] .scrmgr-pv-win::before{z-index:-1!important}
.scrmgr-pv.edge-on.diffuse[data-diffuse-panel-tl=off] .scrmgr-pv-win::after{display:none!important}
.scrmgr-pv.edge-on.diffuse[data-diffuse-panel-br=off] .scrmgr-pv-win::before{display:none!important}
.scrmgr-pv.edge-on.diffuse :is(.scrmgr-pv-row,.scrmgr-pv-b)::after{opacity:calc(.98 * var(--p-diffuse-btn-op,1))!important}
.scrmgr-pv.edge-on.diffuse :is(.scrmgr-pv-row,.scrmgr-pv-b)::before{opacity:calc(.4 * var(--p-diffuse-btn-op,1))!important}

/* ===== 全包围厚度光 ===== */
:is(#scrmgr-root,#scrmgr-quick)[data-glass-edge=on][data-glass-edge-style=full]:not([data-material=classic]):not([data-material=inherit]){--scrmgr-edge-panel:var(--scrmgr-panel-bg);--scrmgr-edge-line:color-mix(in srgb,var(--scrmgr-fg) 28%,transparent)}
:is(#scrmgr-root,#scrmgr-quick)[data-glass-edge=on][data-glass-edge-style=full]:not([data-material=classic]):not([data-material=inherit]) :is(.scrmgr-win,.scrmgr-box){border-color:var(--scrmgr-edge-line)!important;box-shadow:inset 0 1px 0 color-mix(in srgb,#fff 24%,var(--scrmgr-edge-panel)),inset 0 -1px 0 color-mix(in srgb,#000 26%,var(--scrmgr-edge-panel)),0 10px 28px rgba(0,0,0,.18)}
:is(#scrmgr-root,#scrmgr-quick)[data-glass-edge=on][data-glass-edge-style=full]:not([data-material=classic]):not([data-material=inherit]) .scrmgr-row{--scrmgr-edge-surface:color-mix(in srgb,var(--scrmgr-fg) 5%,var(--scrmgr-panel-bg));border-color:color-mix(in srgb,var(--scrmgr-fg) 22%,transparent)!important;box-shadow:inset 0 1px 0 color-mix(in srgb,#fff 30%,var(--scrmgr-edge-surface)),inset 0 -1px 0 color-mix(in srgb,#000 24%,var(--scrmgr-edge-surface))}
:is(#scrmgr-root,#scrmgr-quick)[data-glass-edge=on][data-glass-edge-style=full]:not([data-material=classic]):not([data-material=inherit]) .scrmgr-row.fd{--scrmgr-edge-surface:color-mix(in srgb,var(--scrmgr-row-accent,var(--scrmgr-acc)) 13%,var(--scrmgr-panel-bg))}
:is(#scrmgr-root,#scrmgr-quick)[data-glass-edge=on][data-glass-edge-style=full]:not([data-material=classic]):not([data-material=inherit]) .scrmgr-row.off{--scrmgr-edge-surface:color-mix(in srgb,var(--scrmgr-fg) 2%,var(--scrmgr-panel-bg))}
:is(#scrmgr-root,#scrmgr-quick)[data-glass-edge=on][data-glass-edge-style=full]:not([data-material=classic]):not([data-material=inherit]) :is(.scrmgr-b,.scrmgr-tab,.scrmgr-qic,.scrmgr-ar2){--scrmgr-edge-surface:color-mix(in srgb,var(--scrmgr-fg) 9%,var(--scrmgr-panel-bg));border-color:color-mix(in srgb,var(--scrmgr-fg) 26%,transparent)!important;box-shadow:inset 0 1px 0 color-mix(in srgb,#fff 28%,var(--scrmgr-edge-surface)),inset 0 -1px 0 color-mix(in srgb,#000 24%,var(--scrmgr-edge-surface))}
:is(#scrmgr-root,#scrmgr-quick)[data-glass-edge=on][data-glass-edge-style=full]:not([data-material=classic]):not([data-material=inherit]) :is(.scrmgr-b.pri,.scrmgr-b.on,.scrmgr-tab.on,.scrmgr-qic.on,.scrmgr-ar2.on){--scrmgr-edge-surface:color-mix(in srgb,var(--scrmgr-acc) 26%,var(--scrmgr-panel-bg));box-shadow:inset 0 1px 0 color-mix(in srgb,#fff 30%,var(--scrmgr-edge-surface)),inset 0 -1px 0 color-mix(in srgb,#000 24%,var(--scrmgr-edge-surface))}
:is(#scrmgr-root,#scrmgr-quick)[data-glass-edge=on][data-glass-edge-style=full]:not([data-material=classic]):not([data-material=inherit]) .scrmgr-b.dng{--scrmgr-edge-surface:color-mix(in srgb,#d9534f 18%,var(--scrmgr-panel-bg));box-shadow:inset 0 1px 0 color-mix(in srgb,#fff 26%,var(--scrmgr-edge-surface)),inset 0 -1px 0 color-mix(in srgb,#000 24%,var(--scrmgr-edge-surface))}
:is(#scrmgr-root,#scrmgr-quick)[data-glass-edge=on][data-glass-edge-style=full]:not([data-material=classic]):not([data-material=inherit]) .scrmgr-row.dbef{box-shadow:inset 0 3px 0 var(--scrmgr-acc),inset 0 1px 0 color-mix(in srgb,#fff 26%,var(--scrmgr-edge-surface)),0 2px 8px rgba(0,0,0,.1)}
:is(#scrmgr-root,#scrmgr-quick)[data-glass-edge=on][data-glass-edge-style=full]:not([data-material=classic]):not([data-material=inherit]) .scrmgr-row.daft{box-shadow:inset 0 -3px 0 var(--scrmgr-acc),inset 0 1px 0 color-mix(in srgb,#fff 26%,var(--scrmgr-edge-surface)),0 2px 8px rgba(0,0,0,.1)}
/* 两种风格的预览与实际控件分别对应，左上主光强度始终高于右下辅光。 */
.scrmgr-pv.edge-on.full .scrmgr-pv-win{border:1px solid color-mix(in srgb,var(--pfg) 26%,transparent);box-shadow:inset 0 1px 0 color-mix(in srgb,#fff 28%,var(--pbase)),inset 0 -1px 0 color-mix(in srgb,#000 24%,var(--pbase)),0 8px 20px rgba(0,0,0,.14)}
.scrmgr-pv.edge-on.full .scrmgr-pv-row,.scrmgr-pv.edge-on.full .scrmgr-pv-b{border:1px solid color-mix(in srgb,var(--pfg) 18%,transparent);box-shadow:inset 0 1px 0 color-mix(in srgb,#fff 30%,var(--pbase)),inset 0 -1px 0 color-mix(in srgb,#000 20%,var(--pbase))}
.scrmgr-pv.edge-on.full .scrmgr-pv-row.fd{border-left:3px solid var(--p-row-accent,var(--pacc));box-shadow:inset 0 1px 0 color-mix(in srgb,#fff 30%,var(--pbase)),inset 0 -1px 0 color-mix(in srgb,#000 20%,var(--pbase))}
.scrmgr-pv.edge-on.full .scrmgr-pv-row.off{filter:saturate(.35);opacity:.62}
/* ===== 预览布局与吸顶标题 ===== */
.scrmgr-b:active,.scrmgr-ar2:active{scale:.95}
.scrmgr-pv{position:sticky;top:-10px;z-index:2;flex:none;overflow:hidden;border-radius:16px;padding:12px;background:linear-gradient(135deg,#5b7db8,#b8799c 55%,#d6a96a)}
.scrmgr-pv-back{position:absolute;inset:6px;color:#fff;font-size:15px;line-height:1.6;overflow:hidden;font-weight:700}
.scrmgr-pv-win{position:relative;display:flex;flex-direction:column;gap:5px;padding:8px;border-radius:14px;color:var(--pfg);background:color-mix(in srgb,var(--pbase) var(--pop),transparent);backdrop-filter:blur(var(--pblur));-webkit-backdrop-filter:blur(var(--pblur))}
.scrmgr-pv-row{display:flex;align-items:center;gap:6px;padding:7px 8px;border-radius:10px;background:color-mix(in srgb,var(--pfg) 5%,transparent);font-size:12px}
.scrmgr-pv-row.fd{background:color-mix(in srgb,var(--pfg) 5%,transparent);border-left:3px solid var(--p-row-accent,var(--pacc));box-shadow:none}
.scrmgr-pv.classic .scrmgr-pv-row{border-radius:0;border-bottom:1px solid rgba(128,128,128,.25)}
.scrmgr-pv.liquid .scrmgr-pv-win{background:radial-gradient(ellipse 95% 42% at 18% 0%,rgba(255,255,255,.24) 0%,rgba(255,255,255,.05) 38%,transparent 72%),radial-gradient(ellipse 75% 36% at 88% 100%,rgba(120,210,255,.14) 0%,rgba(255,150,210,.08) 42%,transparent 78%),color-mix(in srgb,var(--pbase) var(--pop),transparent);border:1px solid rgba(255,255,255,.24);-webkit-backdrop-filter:blur(var(--pblur)) saturate(168%) brightness(1.06);backdrop-filter:url(#scrmgr-liquid-refract) blur(var(--pblur)) saturate(168%) brightness(1.06)!important;box-shadow:inset 0 1.5px 0 rgba(255,255,255,.44),inset 1.5px 0 0 rgba(255,255,255,.18),inset 0 -1.5px 0 rgba(120,210,255,.24),inset -1.5px 0 0 rgba(255,150,210,.16),inset 0 12px 22px -12px rgba(255,255,255,.16)}
.scrmgr-pv.edge-on.full.liquid .scrmgr-pv-win{box-shadow:inset 0 1px 0 color-mix(in srgb,#fff 28%,var(--pbase)),inset 0 -1px 0 color-mix(in srgb,#000 24%,var(--pbase)),0 8px 20px rgba(0,0,0,.14)}
.scrmgr-pv-nm{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.scrmgr-pv-b{width:20px;height:22px;display:grid;place-items:center;border-radius:6px;background:color-mix(in srgb,var(--pfg) 10%,transparent);font-size:10px;flex:none}
.scrmgr-pv-sw{width:32px;height:18px;border-radius:9px;flex:none;position:relative;background:color-mix(in srgb,var(--pfg) 22%,transparent)}
.scrmgr-pv-sw::after{content:'';position:absolute;top:2px;left:2px;width:14px;height:14px;border-radius:50%;background:var(--pfg)}
.scrmgr-pv-sw.on{background:var(--pacc)}.scrmgr-pv-sw.on::after{left:16px;background:var(--pknob)}
.scrmgr-pvwrap{position:sticky;top:-10px;z-index:2;flex:none;margin:-10px -12px 0;padding:10px 12px;background:var(--scrmgr-base)}
.scrmgr-pvwrap .scrmgr-pv{position:relative;top:0;border:1px solid color-mix(in srgb,var(--scrmgr-fg) 28%,transparent);background-color:var(--pchat);background-size:cover;background-position:center}
.scrmgr-pvwrap .scrmgr-pv-back{color:var(--pink);font-family:var(--pfont);font-weight:400}
.scrmgr-pvwrap .scrmgr-pv-win{font-family:var(--pfont)}
.scrmgr-stuck{position:absolute;left:8px;right:8px;z-index:4;display:flex;align-items:center;gap:8px;min-height:38px;padding:6px 12px 6px 14px;border:1px solid color-mix(in srgb,var(--scrmgr-fg) 12%,transparent);border-left:3px solid var(--stk,var(--scrmgr-acc));border-radius:12px;background:color-mix(in srgb,var(--stk,var(--scrmgr-acc)) 20%,color-mix(in srgb,var(--scrmgr-base) 86%,transparent));-webkit-backdrop-filter:blur(14px) saturate(1.25);backdrop-filter:blur(14px) saturate(1.25);color:var(--scrmgr-fg);box-shadow:0 4px 14px rgba(0,0,0,.16);font-size:12.5px;text-align:left}
#scrmgr-root[data-material=classic] .scrmgr-stuck{background:color-mix(in srgb,var(--stk,var(--scrmgr-acc)) 14%,var(--scrmgr-base));-webkit-backdrop-filter:none;backdrop-filter:none;border-radius:0 0 10px 10px;box-shadow:0 3px 8px rgba(0,0,0,.2)}
.scrmgr-stuck-nm{font-weight:600}
.scrmgr-stuck .scrmgr-meta{opacity:.7;white-space:nowrap}
.scrmgr-stuck[data-arc=off]{border-left:1px solid color-mix(in srgb,var(--scrmgr-fg) 12%,transparent)}
.scrmgr-stuck:active{scale:.985}
.scrmgr-stuck[hidden]{display:none}.scrmgr-stuck-nm{flex:1;min-width:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.scrmgr-pv-folder-icon{flex:none;color:var(--p-row-accent,var(--pacc));font-size:13px}
.scrmgr-qprev.scrmgr-pv{position:relative;top:auto;z-index:auto;flex:none;overflow:hidden;border-radius:16px;padding:12px;background-repeat:no-repeat;background-size:cover;background-position:center;}
.scrmgr-qprev.scrmgr-pv .scrmgr-qwin-pv{color:var(--pfg);border:1px solid color-mix(in srgb,var(--pfg) 22%,transparent)}
.scrmgr-qprev.scrmgr-pv .scrmgr-qic{color:var(--pfg);border-color:color-mix(in srgb,var(--pfg) 22%,transparent)}
.scrmgr-qprev.scrmgr-pv[data-material=frosted] .scrmgr-qwin-pv{background:color-mix(in srgb,var(--pbase) var(--pop),transparent);backdrop-filter:blur(var(--pblur)) saturate(118%);-webkit-backdrop-filter:blur(var(--pblur)) saturate(118%)}
.scrmgr-qprev.scrmgr-pv[data-material=liquid] .scrmgr-qwin-pv{background:linear-gradient(145deg,rgba(255,255,255,.15),rgba(255,255,255,.035) 34%,color-mix(in srgb,var(--pacc) 7%,transparent) 100%),color-mix(in srgb,var(--pbase) var(--pop),transparent);backdrop-filter:url(#scrmgr-liquid-refract) blur(var(--pblur)) saturate(168%) brightness(1.05)!important;-webkit-backdrop-filter:blur(var(--pblur)) saturate(155%)}
.scrmgr-qprev.scrmgr-pv[data-material=classic] .scrmgr-qwin-pv{background:var(--pbase);backdrop-filter:none;-webkit-backdrop-filter:none;border-radius:8px}
.scrmgr-qprev.scrmgr-pv:not(.edge-on) .scrmgr-pv-row::before,
.scrmgr-qprev.scrmgr-pv:not(.edge-on) .scrmgr-pv-row::after{content:none!important}
.scrmgr-qprev.scrmgr-pv .scrmgr-row{color:var(--pfg)}
.scrmgr-qprev.scrmgr-pv:is(.folder-tint,.folder-solid) .scrmgr-pv-row.fd{box-shadow:none}
/* ===== 文件夹整行染色 ===== */
:is(#scrmgr-root,#scrmgr-quick)[data-material]:not([data-material=classic]):not([data-material=inherit]):is([data-folder-row-theme=tint],[data-folder-row-theme=solid]) .scrmgr-row.fd:not(.din){border-left:0!important;background-clip:border-box!important}
:is(#scrmgr-root,#scrmgr-quick)[data-material]:not([data-material=classic]):not([data-material=inherit])[data-folder-row-theme=tint] .scrmgr-row.fd:not(.off):not(.din){background:color-mix(in srgb,var(--scrmgr-row-accent,var(--scrmgr-acc)) 28%,transparent)!important}
:is(#scrmgr-root,#scrmgr-quick)[data-material]:not([data-material=classic]):not([data-material=inherit])[data-folder-row-theme=tint] .scrmgr-row.fd.off:not(.din){background:color-mix(in srgb,var(--scrmgr-row-accent,var(--scrmgr-acc)) 8%,transparent)!important}
:is(#scrmgr-root,#scrmgr-quick)[data-material]:not([data-material=classic]):not([data-material=inherit])[data-folder-row-theme=solid] .scrmgr-row.fd:not(.off):not(.din){background:color-mix(in srgb,var(--scrmgr-row-accent,var(--scrmgr-acc)) var(--scrmgr-folder-solid-opacity,76%),transparent)!important}
:is(#scrmgr-root,#scrmgr-quick)[data-material]:not([data-material=classic]):not([data-material=inherit])[data-folder-row-theme=solid] .scrmgr-row.fd.off:not(.din){background:color-mix(in srgb,var(--scrmgr-row-accent,var(--scrmgr-acc)) var(--scrmgr-folder-solid-off-opacity,27%),transparent)!important}
.scrmgr-pv:is(.folder-tint,.folder-solid) .scrmgr-pv-row.fd{box-shadow:none;background-clip:border-box!important}
.scrmgr-pv.folder-tint .scrmgr-pv-row.fd{background:color-mix(in srgb,var(--p-row-accent,var(--pacc)) 28%,transparent)!important}
.scrmgr-pv.folder-tint .scrmgr-pv-row.fd.off{background:color-mix(in srgb,var(--p-row-accent,var(--pacc)) 8%,transparent)!important}
.scrmgr-pv.folder-solid .scrmgr-pv-row.fd{background:color-mix(in srgb,var(--p-row-accent,var(--pacc)) var(--pfolder-solid-opacity,76%),transparent)!important}
.scrmgr-pv.folder-solid .scrmgr-pv-row.fd.off{background:color-mix(in srgb,var(--p-row-accent,var(--pacc)) var(--pfolder-solid-off-opacity,27%),transparent)!important}

/* ===== 文件夹色弧 ===== */
:is(#scrmgr-root,#scrmgr-quick)[data-folder-arc=on] .scrmgr-row.fd{position:relative!important;border-left:3px solid transparent!important}
:is(#scrmgr-root,#scrmgr-quick)[data-folder-arc=off] .scrmgr-row.fd{border-left:0!important}
.scrmgr-pv.folder-arc-on .scrmgr-pv-row.fd{position:relative!important;border-left:3px solid transparent!important}
.scrmgr-qprev.scrmgr-pv.folder-arc-on .scrmgr-pv-row.fd{border-left:3px solid var(--p-row-accent,var(--pacc))!important}
.scrmgr-pv.folder-arc-off .scrmgr-pv-row.fd{border-left:0!important}
.scrmgr-folder-arc-layer{position:absolute!important;inset:0;z-index:3!important;display:block;box-sizing:border-box!important;border:0!important;border-left:3px solid var(--scrmgr-row-accent,var(--p-row-accent,var(--scrmgr-acc)))!important;border-radius:inherit!important;pointer-events:none!important}
:is(#scrmgr-root,#scrmgr-quick):not([data-material=classic]):not([data-material=inherit]) .scrmgr-row.fd>.scrmgr-folder-arc-layer,.scrmgr-pv.edge-on.full .scrmgr-pv-row.fd>.scrmgr-folder-arc-layer{inset:-1px!important}
:is(#scrmgr-root,#scrmgr-quick)[data-glass-edge=on]:is([data-glass-edge-style=corner],[data-glass-edge-style=diffuse]):not([data-material=classic]):not([data-material=inherit]) .scrmgr-row.fd>.scrmgr-folder-arc-layer{inset:0!important}
:is(#scrmgr-root,#scrmgr-quick)[data-folder-arc=off] .scrmgr-folder-arc-layer,.scrmgr-pv.folder-arc-off .scrmgr-folder-arc-layer{display:none!important}


/* 字体调节浮层 */
.scrmgr-font-panel{position:absolute;z-index:40;top:8px;left:10px;right:10px;padding:14px;border:1px solid color-mix(in srgb,var(--scrmgr-fg) 7%,transparent);border-radius:20px;background:color-mix(in srgb,var(--scrmgr-base) max(var(--scrmgr-glass-opacity,82%),72%),transparent);-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);color:var(--scrmgr-fg);box-shadow:0 10px 32px rgba(0,0,0,.32);display:flex;flex-direction:column;gap:10px;max-height:38dvh;overflow:auto}
.scrmgr-font-head{display:flex;align-items:center;justify-content:space-between;font-size:14px}
.scrmgr-font-actions{display:flex;justify-content:flex-end;gap:8px}
/* 预览条目的色弧贴齐左缘 */
:is(#scrmgr-root,#scrmgr-quick) .scrmgr-pv .scrmgr-pv-row.fd{position:relative;border-left-width:0!important;padding-left:11px}
:is(#scrmgr-root,#scrmgr-quick) .scrmgr-pv .scrmgr-pv-row.fd>.scrmgr-folder-arc-layer{left:0!important}
:is(#scrmgr-root,#scrmgr-quick) .scrmgr-pv.folder-arc-on .scrmgr-pv-row.fd>.scrmgr-folder-arc-layer{display:block!important}
/* 文件夹开关跟随选色 */
:is(#scrmgr-root,#scrmgr-quick)[data-sw-color=on][data-ctl] .scrmgr-row.fd input.scrmgr-sw:checked{accent-color:var(--scrmgr-row-accent,var(--p-row-accent,var(--scrmgr-acc)));background:var(--scrmgr-row-accent,var(--p-row-accent,var(--scrmgr-acc)))!important;border-color:var(--scrmgr-row-accent,var(--p-row-accent,var(--scrmgr-acc)))!important}
:is(#scrmgr-root,#scrmgr-quick)[data-sw-color=on][data-ctl=native] .scrmgr-row.fd input.scrmgr-sw:checked{background:transparent!important}
:is(#scrmgr-root,#scrmgr-quick) .scrmgr-pv.sw-color .scrmgr-pv-row.fd .scrmgr-pv-sw.on{background:var(--p-row-accent,var(--pacc))}
/* 扩散高光 · 反射来源（默认 = 不加任何覆盖） */
:is(#scrmgr-root,#scrmgr-quick)[data-glass-edge=on][data-glass-edge-style=diffuse]:not([data-material=classic]):not([data-material=inherit])[data-diffuse-reflect=white] :is(.scrmgr-win,.scrmgr-box,.scrmgr-row,.scrmgr-b,.scrmgr-tab,.scrmgr-qic,.scrmgr-ar2)::after,:is(#scrmgr-root,#scrmgr-quick)[data-glass-edge=on][data-glass-edge-style=diffuse]:not([data-material=classic]):not([data-material=inherit])[data-diffuse-reflect=white] :is(.scrmgr-win,.scrmgr-box,.scrmgr-row,.scrmgr-b,.scrmgr-tab,.scrmgr-qic,.scrmgr-ar2)::before{--scrmgr-acc:#fff;--scrmgr-fg:#fff;--scrmgr-glass-tint:#fff;--scrmgr-row-accent:#fff}
:is(#scrmgr-root,#scrmgr-quick)[data-glass-edge=on][data-glass-edge-style=diffuse]:not([data-material=classic]):not([data-material=inherit]):is([data-diffuse-reflect=self],[data-diffuse-reflect=adjacent]) .scrmgr-row.fd::after{background:radial-gradient(ellipse 80% 116% at 0% 0%,color-mix(in srgb,#fff 68%,var(--scrmgr-row-accent,var(--scrmgr-acc)) 32%) 0%,rgba(255,255,255,.46) 11%,color-mix(in srgb,var(--scrmgr-row-accent,var(--scrmgr-acc)) 38%,transparent) 32%,transparent 66%)}
:is(#scrmgr-root,#scrmgr-quick)[data-glass-edge=on][data-glass-edge-style=diffuse]:not([data-material=classic]):not([data-material=inherit])[data-diffuse-reflect=adjacent] .scrmgr-row.fd::after{--scrmgr-row-accent:var(--scrmgr-upper-accent,#fff)}
:is(#scrmgr-root,#scrmgr-quick)[data-glass-edge=on][data-glass-edge-style=diffuse]:not([data-material=classic]):not([data-material=inherit])[data-diffuse-reflect=adjacent] .scrmgr-row.fd::before{--scrmgr-row-accent:var(--scrmgr-lower-accent,#fff)}
.scrmgr-pv.edge-on.diffuse.reflect-white :is(.scrmgr-pv-win,.scrmgr-pv-row,.scrmgr-pv-b)::after,.scrmgr-pv.edge-on.diffuse.reflect-white :is(.scrmgr-pv-win,.scrmgr-pv-row,.scrmgr-pv-b)::before{--pacc:#fff}
.scrmgr-pv.edge-on.diffuse:is(.reflect-default,.reflect-self) .scrmgr-pv-row.fd::before,.scrmgr-pv.edge-on.diffuse:is(.reflect-default,.reflect-self) .scrmgr-pv-row.fd::after{--pacc:var(--p-row-accent)}
.scrmgr-pv.edge-on.diffuse:is(.reflect-self,.reflect-adjacent) .scrmgr-pv-row.fd::after{background:radial-gradient(ellipse 80% 116% at 0% 0%,color-mix(in srgb,#fff 68%,var(--pacc) 32%) 0%,rgba(255,255,255,.46) 11%,color-mix(in srgb,var(--pacc) 38%,transparent) 32%,transparent 66%)}
.scrmgr-pv.edge-on.diffuse.reflect-adjacent .scrmgr-pv-row.fd::after{--pacc:var(--p-upper-accent,#fff)}
.scrmgr-pv.edge-on.diffuse.reflect-adjacent .scrmgr-pv-row.fd::before{--pacc:var(--p-lower-accent,#fff)}
.scrmgr-pv.edge-on.corner.reflect-default .scrmgr-pv-row.fd{--p-reflect-lower:var(--p-row-accent,var(--pacc))}
/* 主面板底栏：待机态沿用 2.60 横向滑动；选中态恢复 2.54 自然换行叠放 */
.scrmgr-sbr.nowrap{flex-wrap:nowrap}
.scrmgr-sbscroll{flex:1;min-width:0;display:flex;flex-direction:column}
.scrmgr-sbbox{display:flex;gap:5px;align-items:center;overflow-x:auto;scrollbar-width:none;touch-action:pan-x;overscroll-behavior-x:contain}
.scrmgr-sbbox.wrap{flex-wrap:wrap;overflow:visible;touch-action:pan-y}
.scrmgr-sbbox::-webkit-scrollbar{display:none}
.scrmgr-sbbox>.scrmgr-b{flex:none;white-space:nowrap}
.scrmgr-sbr.selected{flex-wrap:wrap}
.scrmgr-sbr.selected>.scrmgr-b{flex:none;white-space:nowrap}
.scrmgr-tool.nowrap{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;touch-action:pan-x;overscroll-behavior-x:contain}
.scrmgr-tool.nowrap::-webkit-scrollbar{display:none}
.scrmgr-tool.nowrap .scrmgr-b{flex:none;white-space:nowrap}
.scrmgr-tool.nowrap .scrmgr-sbox{flex:1 0 140px}
/* 预览：按真机宽度排版后等比缩放 */
:is(#scrmgr-root,#scrmgr-quick) .scrmgr-pv-main{width:calc(100% - 16px)!important;max-width:none!important;flex:none!important;margin:10px auto!important;padding:0!important;overflow:hidden;position:relative;display:block!important;height:auto}
.scrmgr-pvscale{position:absolute;left:0;top:0}
.scrmgr-pvrows{display:flex;flex-direction:column;gap:6px;padding:0 8px 8px}
/* 预览里关闭「开关染色」时，条目开关恢复主题色 */
:is(#scrmgr-root,#scrmgr-quick)[data-ctl=capsule] .scrmgr-pv:not(.sw-color) .scrmgr-row.fd input.scrmgr-sw:checked{background:var(--scrmgr-acc)!important;border-color:var(--scrmgr-acc)!important}
:is(#scrmgr-root,#scrmgr-quick) .scrmgr-pv:not(.sw-color) .scrmgr-row.fd input.scrmgr-sw:checked{accent-color:var(--scrmgr-acc)}
/* 工具栏：按钮区自成滚动容器；固定搜索栏时只让它滑动 */
.scrmgr-tool-scroll{display:contents}
.scrmgr-tool.nowrap.fix{overflow:hidden}
.scrmgr-tool.nowrap.fix .scrmgr-sbox{flex:0 0 38%;min-width:110px}
.scrmgr-tool.nowrap.fix .scrmgr-tool-scroll{display:flex;align-items:center;gap:6px;flex:1 1 0;min-width:0;overflow-x:auto;scrollbar-width:none;touch-action:pan-x;overscroll-behavior-x:contain}
.scrmgr-tool.nowrap.fix .scrmgr-tool-scroll::-webkit-scrollbar{display:none}
/* 溢出时使用静态柔和羽化遮罩（不在滚动时重算），手机端零卡顿 */
.scrmgr-sbbox.is-overflow,.scrmgr-qft.is-overflow,.scrmgr-tool.nowrap.fix .scrmgr-tool-scroll.is-overflow{-webkit-mask-image:linear-gradient(90deg,transparent 0,rgba(0,0,0,.45) 8px,#000 20px,#000 calc(100% - 20px),rgba(0,0,0,.45) calc(100% - 8px),transparent 100%);mask-image:linear-gradient(90deg,transparent 0,rgba(0,0,0,.45) 8px,#000 20px,#000 calc(100% - 20px),rgba(0,0,0,.45) calc(100% - 8px),transparent 100%)}
/* 悬浮胶囊底栏（自动跟随当前面板材质、透明度与前景色） */
.scrmgr-sb.is-float{position:absolute;left:10px;right:10px;bottom:10px;z-index:8;border-radius:18px;padding:7px 10px;background:color-mix(in srgb,var(--scrmgr-base) 26%,transparent);border:1px solid color-mix(in srgb,var(--scrmgr-fg) 10%,transparent);box-shadow:0 4px 16px rgba(0,0,0,.14);backdrop-filter:blur(calc(var(--scrmgr-glass-main-blur,8px) + 6px)) saturate(118%);-webkit-backdrop-filter:blur(calc(var(--scrmgr-glass-main-blur,8px) + 6px)) saturate(118%)}
:is(#scrmgr-root,#scrmgr-quick)[data-material=classic] .scrmgr-sb.is-float{background:var(--scrmgr-base);border-color:var(--scrmgr-line);box-shadow:0 4px 12px rgba(0,0,0,.16);backdrop-filter:none;-webkit-backdrop-filter:none}
.scrmgr-tab-track{display:inline-flex;align-items:center;gap:2px;padding:3px;border-radius:999px;background:color-mix(in srgb,var(--scrmgr-fg) 7%,transparent);border:1px solid color-mix(in srgb,var(--scrmgr-fg) 10%,transparent)}
.scrmgr-tab-track .scrmgr-tab{border:0!important;background:transparent!important;border-radius:999px!important;padding:4px 12px!important;box-shadow:none!important}
.scrmgr-tab-track .scrmgr-tab.on{background:color-mix(in srgb,var(--scrmgr-fg) 15%,transparent)!important;color:var(--scrmgr-fg)!important}
/* 预设列表样式 */
.scrmgr-preset-list{display:flex;flex-direction:column;gap:6px;margin:4px 0 6px}
.scrmgr-preset-row{display:flex;align-items:center;gap:6px;padding:6px 8px;border-radius:12px;border:1px solid color-mix(in srgb,var(--scrmgr-fg) 14%,transparent);background:color-mix(in srgb,var(--scrmgr-fg) 4%,transparent)}
.scrmgr-preset-row.on{border-color:var(--scrmgr-acc);background:var(--scrmgr-tint)}
.scrmgr-preset-nm{flex:1;min-width:0;font-size:13px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;cursor:pointer}
/* 预览卡片同步海报柔雾样式（实时跟随 --pop 与 --pblur 滑块） */
.scrmgr-pv.poster .scrmgr-pv-win{border-radius:18px;border:1px solid rgba(255,255,255,.12);background:linear-gradient(160deg,rgba(255,255,255,.045),rgba(255,255,255,.01) 42%,rgba(0,0,0,.22)),color-mix(in srgb,#0f1014 var(--pop),transparent);backdrop-filter:blur(var(--pblur)) saturate(128%);-webkit-backdrop-filter:blur(var(--pblur)) saturate(128%)}
.scrmgr-pv.poster.classic .scrmgr-pv-win{background:#0f1014;backdrop-filter:none;-webkit-backdrop-filter:none}
.scrmgr-pv.poster .scrmgr-pv-row{border-radius:12px;border:1px solid rgba(255,255,255,.08)}
.scrmgr-pv.poster .scrmgr-pv-row.fd:not(.off){background:color-mix(in srgb,var(--p-row-accent,var(--pacc)) 22%,rgba(30,32,38,.72))!important;border-color:color-mix(in srgb,var(--p-row-accent,var(--pacc)) 24%,rgba(255,255,255,.09))!important}
.scrmgr-pv.poster .scrmgr-pv-b{width:22px;height:22px;border-radius:999px;border:1px solid rgba(255,255,255,.1);background:rgba(255,255,255,.06)}
.scrmgr-pv.poster :is(.scrmgr-qic,.scrmgr-ar2,.scrmgr-b){border-radius:999px!important;border:1px solid rgba(255,255,255,.1)!important;background:rgba(255,255,255,.06)!important}
.scrmgr-pv.poster .scrmgr-qwin-pv{border-radius:18px!important;border:1px solid rgba(255,255,255,.12)!important;background:linear-gradient(160deg,rgba(255,255,255,.045),rgba(255,255,255,.01) 42%,rgba(0,0,0,.22)),color-mix(in srgb,#0f1014 var(--pop),transparent)!important}
.scrmgr-sb.is-float.is-wide{left:8px;right:8px;bottom:8px;border-radius:13px;padding:10px 14px}
.scrmgr-sb.is-float.is-wide .scrmgr-b{padding:5px 12px}
.scrmgr-sb.is-float.pv-float{position:relative;left:auto;right:auto;bottom:auto;margin:6px 8px}
.scrmgr-sb.is-float .scrmgr-b{border-radius:999px!important;padding:5px 11px;background:color-mix(in srgb,var(--scrmgr-fg) 8%,transparent)}
.scrmgr-sb.is-float .scrmgr-b.pri{background:color-mix(in srgb,var(--scrmgr-acc) 26%,transparent)}
.scrmgr-sb.is-float .scrmgr-b.dng{background:rgba(217,83,79,.22)}
/* 海报同款 · 柔雾暗墨主题（data-poster="on"） */
:is(#scrmgr-root,#scrmgr-quick)[data-poster=on]{background:transparent!important}
:is(#scrmgr-root,#scrmgr-quick)[data-poster=on] .scrmgr-win{background:linear-gradient(160deg,rgba(255,255,255,.045),rgba(255,255,255,.01) 42%,rgba(0,0,0,.22)),color-mix(in srgb,var(--scrmgr-base) var(--scrmgr-glass-opacity,74%),transparent)!important;border:1px solid rgba(255,255,255,.11)!important;border-radius:24px!important;box-shadow:0 24px 64px rgba(0,0,0,.62),inset 0 1px 0 rgba(255,255,255,.12)!important;backdrop-filter:blur(var(--scrmgr-glass-blur,16px)) saturate(128%)!important;-webkit-backdrop-filter:blur(var(--scrmgr-glass-blur,16px)) saturate(128%)!important}
:is(#scrmgr-root,#scrmgr-quick)[data-poster=on] :is(.scrmgr-win,.scrmgr-qwin){border-radius:22px!important}
:is(#scrmgr-root,#scrmgr-quick)[data-poster=on] .scrmgr-tabs{gap:4px}
:is(#scrmgr-root,#scrmgr-quick)[data-poster=on] .scrmgr-tab-track .scrmgr-tab{border-radius:999px!important;border:0!important;background:transparent!important;box-shadow:none!important}
:is(#scrmgr-root,#scrmgr-quick)[data-poster=on] .scrmgr-tab-track .scrmgr-tab.on{border:0!important;background:rgba(255,255,255,.16)!important;box-shadow:none!important}
/* 范围标签选中强调色（全局 / 预设 / 角色卡，随当前主题 --scrmgr-acc 自适应；关闭时保留 v2.66.19 原样） */
:is(#scrmgr-root,#scrmgr-quick)[data-tab-accent=on] .scrmgr-tab.on,
:is(#scrmgr-root,#scrmgr-quick)[data-tab-accent=on][data-poster=on] .scrmgr-tab-track .scrmgr-tab.on{background:color-mix(in srgb,var(--scrmgr-acc) 28%,transparent)!important;border:1px solid color-mix(in srgb,var(--scrmgr-acc) 68%,transparent)!important;color:var(--scrmgr-fg)!important;font-weight:700!important;box-shadow:inset 0 1px 0 rgba(255,255,255,.16),0 1px 6px color-mix(in srgb,var(--scrmgr-acc) 24%,transparent)!important}
:is(#scrmgr-root,#scrmgr-quick)[data-tab-accent=on][data-mode=light] .scrmgr-tab.on,
:is(#scrmgr-root,#scrmgr-quick)[data-tab-accent=on][data-mode=light] .scrmgr-tab-track .scrmgr-tab.on{background:color-mix(in srgb,var(--scrmgr-acc) 22%,rgba(255,255,255,.55))!important;border:1px solid color-mix(in srgb,var(--scrmgr-acc) 72%,transparent)!important}
:is(#scrmgr-root,#scrmgr-quick)[data-tab-accent=on][data-poster=on] .scrmgr-tab.on{background:color-mix(in srgb,var(--scrmgr-acc) 26%,rgba(255,255,255,.10))!important;border:1px solid color-mix(in srgb,var(--scrmgr-acc) 68%,rgba(255,255,255,.28))!important;color:var(--scrmgr-fg,#fff)!important}
:is(#scrmgr-root,#scrmgr-quick)[data-poster=on] :is(.scrmgr-b,.scrmgr-ar2,.scrmgr-qic){border-radius:999px!important;border:1px solid rgba(255,255,255,.1)!important;background:rgba(255,255,255,.06)!important}
:is(#scrmgr-root,#scrmgr-quick)[data-poster=on] :is(.scrmgr-b,.scrmgr-ar2,.scrmgr-qic):is(.on,.pri){background:color-mix(in srgb,var(--scrmgr-acc) 26%,rgba(255,255,255,.10))!important;border-color:color-mix(in srgb,var(--scrmgr-acc) 68%,rgba(255,255,255,.28))!important;color:var(--scrmgr-fg,#fff)!important;box-shadow:0 0 0 1px color-mix(in srgb,var(--scrmgr-acc) 22%,transparent),0 2px 10px color-mix(in srgb,var(--scrmgr-acc) 18%,transparent)!important}
:is(#scrmgr-root,#scrmgr-quick)[data-poster=on] .scrmgr-b.dng{background:rgba(217,83,79,.22)!important;border-color:rgba(217,83,79,.55)!important;color:#ffb4b2!important}
:is(#scrmgr-root,#scrmgr-quick)[data-poster=on] .scrmgr-b.dirty{background:color-mix(in srgb,var(--scrmgr-acc) 36%,rgba(255,255,255,.12))!important;border-color:var(--scrmgr-acc)!important}
:is(#scrmgr-root,#scrmgr-quick)[data-poster=on] .scrmgr-row{border-radius:14px!important;background:rgba(255,255,255,.045)!important;border:1px solid rgba(255,255,255,.07)!important}
:is(#scrmgr-root,#scrmgr-quick)[data-poster=on] .scrmgr-row.fd:not(.off):not(.din){background:color-mix(in srgb,var(--scrmgr-row-accent,var(--scrmgr-acc)) 22%,rgba(30,32,38,.72))!important;border-color:color-mix(in srgb,var(--scrmgr-row-accent,var(--scrmgr-acc)) 24%,rgba(255,255,255,.09))!important}
:is(#scrmgr-root,#scrmgr-quick)[data-poster=on] .scrmgr-row.fd.off:not(.din){background:color-mix(in srgb,var(--scrmgr-row-accent,var(--scrmgr-acc)) 9%,rgba(26,28,34,.62))!important}
:is(#scrmgr-root,#scrmgr-quick)[data-poster=on] .scrmgr-in{border-radius:12px!important;border:1px solid rgba(255,255,255,.1)!important;background:rgba(255,255,255,.055)!important}
/* 按钮自定义排序列表 */
.scrmgr-sort-wrap{margin:4px 0}
.scrmgr-sort-list{display:flex;flex-direction:column;gap:4px;margin-top:4px;padding:6px;border:1px solid color-mix(in srgb,var(--scrmgr-fg) 14%,transparent);border-radius:10px}
.scrmgr-sort-row{display:flex;align-items:center;gap:6px;padding:4px 6px;border-radius:8px;background:color-mix(in srgb,var(--scrmgr-fg) 5%,transparent)}
.scrmgr-sort-row.off{opacity:.55}
.scrmgr-sort-row.dragging{opacity:.38}
.scrmgr-sort-row.dbef{box-shadow:inset 0 2px 0 var(--scrmgr-acc)}
.scrmgr-sort-row.daft{box-shadow:inset 0 -2px 0 var(--scrmgr-acc)}
.scrmgr-sort-hdl{width:20px;font-size:15px}
.scrmgr-sort-nm{flex:1;min-width:0;font-size:12.5px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
/* 四项独立描边开关（面板 / 文件夹 / 条目 / 按钮，全主题通用，精简高效匹配） */
.scrmgr-bd-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;margin:2px 0 4px}
.scrmgr-bd-chip{display:flex;align-items:center;justify-content:center;gap:5px;padding:7px 4px;border-radius:10px;border:1px solid color-mix(in srgb,var(--scrmgr-fg) 14%,transparent);background:color-mix(in srgb,var(--scrmgr-fg) 5%,transparent);font-size:12.5px;cursor:pointer;white-space:nowrap}
:is(#scrmgr-root,#scrmgr-quick)[data-bd-panel=off] :is(.scrmgr-win,.scrmgr-qwin,.scrmgr-dlg,.scrmgr-box,.scrmgr-sb,.scrmgr-sb.is-float,.scrmgr-qft,.scrmgr-stuck){border-color:transparent!important;border-width:0!important;outline:none!important}
:is(#scrmgr-root,#scrmgr-quick)[data-bd-panel=off] :is(.scrmgr-win,.scrmgr-qwin,.scrmgr-dlg,.scrmgr-box)::before,
:is(#scrmgr-root,#scrmgr-quick)[data-bd-panel=off] :is(.scrmgr-win,.scrmgr-qwin,.scrmgr-dlg,.scrmgr-box)::after{content:none!important;display:none!important}
:is(#scrmgr-root,#scrmgr-quick)[data-bd-panel=off] .scrmgr-win{box-shadow:0 20px 56px rgba(0,0,0,.48)!important}
:is(#scrmgr-root,#scrmgr-quick)[data-bd-panel=off] .scrmgr-sb.is-float{box-shadow:none!important}
:is(#scrmgr-root,#scrmgr-quick)[data-bd-panel=off] .scrmgr-stuck:not([data-arc=off]){border-left:3px solid var(--stk,var(--scrmgr-acc))!important}
:is(#scrmgr-root,#scrmgr-quick)[data-bd-folder=off] .scrmgr-row.fd{border-color:transparent!important;border-width:0!important;box-shadow:none!important;outline:none!important}
:is(#scrmgr-root,#scrmgr-quick)[data-bd-folder=off] .scrmgr-row.fd::before,
:is(#scrmgr-root,#scrmgr-quick)[data-bd-folder=off] .scrmgr-row.fd::after{content:none!important;display:none!important}
:is(#scrmgr-root,#scrmgr-quick)[data-bd-row=off] .scrmgr-row:not(.fd){border-color:transparent!important;border-width:0!important;box-shadow:none!important;outline:none!important}
:is(#scrmgr-root,#scrmgr-quick)[data-bd-row=off] .scrmgr-row:not(.fd)::before,
:is(#scrmgr-root,#scrmgr-quick)[data-bd-row=off] .scrmgr-row:not(.fd)::after{content:none!important;display:none!important}
:is(#scrmgr-root,#scrmgr-quick)[data-bd-btn=off] :is(.scrmgr-b,.scrmgr-ar2,.scrmgr-qic,.scrmgr-tab-track,.scrmgr-tab,.scrmgr-in,.scrmgr-sel,.scrmgr-sort-list,.scrmgr-preset-row,.scrmgr-card,.scrmgr-bd){border-color:transparent!important;border-width:0!important;box-shadow:none!important;outline:none!important}
:is(#scrmgr-root,#scrmgr-quick)[data-bd-btn=off] :is(.scrmgr-b,.scrmgr-ar2,.scrmgr-qic,.scrmgr-tab-track,.scrmgr-tab,.scrmgr-in,.scrmgr-sel)::before,
:is(#scrmgr-root,#scrmgr-quick)[data-bd-btn=off] :is(.scrmgr-b,.scrmgr-ar2,.scrmgr-qic,.scrmgr-tab-track,.scrmgr-tab,.scrmgr-in,.scrmgr-sel)::after{content:none!important;display:none!important}
/* 预览窗同步四项独立描边 */
.scrmgr-pv[data-bd-panel=off] :is(.scrmgr-pv-win,.scrmgr-qwin-pv,.scrmgr-win,.scrmgr-qwin,.scrmgr-sb,.scrmgr-sb.is-float,.scrmgr-qft){border-color:transparent!important;border-width:0!important;box-shadow:none!important;outline:none!important}
.scrmgr-pv[data-bd-panel=off] :is(.scrmgr-pv-win,.scrmgr-qwin-pv,.scrmgr-win,.scrmgr-qwin)::before,
.scrmgr-pv[data-bd-panel=off] :is(.scrmgr-pv-win,.scrmgr-qwin-pv,.scrmgr-win,.scrmgr-qwin)::after{content:none!important;display:none!important}
.scrmgr-pv[data-bd-folder=off] :is(.scrmgr-pv-row.fd,.scrmgr-row.fd){border-color:transparent!important;border-width:0!important;box-shadow:none!important;outline:none!important}
.scrmgr-pv[data-bd-folder=off] :is(.scrmgr-pv-row.fd,.scrmgr-row.fd)::before,
.scrmgr-pv[data-bd-folder=off] :is(.scrmgr-pv-row.fd,.scrmgr-row.fd)::after{content:none!important;display:none!important}
.scrmgr-pv[data-bd-row=off] :is(.scrmgr-pv-row:not(.fd),.scrmgr-row:not(.fd)){border-color:transparent!important;border-width:0!important;box-shadow:none!important;outline:none!important}
.scrmgr-pv[data-bd-row=off] :is(.scrmgr-pv-row:not(.fd),.scrmgr-row:not(.fd))::before,
.scrmgr-pv[data-bd-row=off] :is(.scrmgr-pv-row:not(.fd),.scrmgr-row:not(.fd))::after{content:none!important;display:none!important}
.scrmgr-pv[data-bd-btn=off] :is(.scrmgr-pv-b,.scrmgr-b,.scrmgr-qic,.scrmgr-tab-track,.scrmgr-tab,.scrmgr-in){border-color:transparent!important;border-width:0!important;box-shadow:none!important;outline:none!important}
.scrmgr-pv[data-bd-btn=off] :is(.scrmgr-pv-b,.scrmgr-b,.scrmgr-qic,.scrmgr-tab,.scrmgr-in)::before,
.scrmgr-pv[data-bd-btn=off] :is(.scrmgr-pv-b,.scrmgr-b,.scrmgr-qic,.scrmgr-tab,.scrmgr-in)::after{content:none!important;display:none!important}
  `;

  // ---------- 悬浮球（移植自 Avatar Studio：外观 / 拖动 / 贴边收起 / 记住位置原样保留）----------
  // 与原版的区别：图片不进素材库，直接压缩后存成一小段本地数据；上传默认压缩为 WebP；点击 / 长按打开脚本管理器。
  const BD = { action: 'main', mode: 'both', entries: { quick: true, menu: true, float: true }, kind: 'emoji', emoji: '📂', emojiStyle: 'native', baseMode: 'transparent', colorMode: 'none', color: '#7186b5', baseColor: '#7186b5', opacity: 100, edgeHide: true, edgeOpacity: 38, imageFilter: 'original', imageName: '', size: 48, remember: true, webp: true, webpQ: 92 };
  const num = (v, lo, hi, d) => { v = Number(v); return Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d; };
  const hexOk = (v, d) => /^#[0-9a-f]{6}$/i.test(String(v || '')) ? String(v).toLowerCase() : d;
  const ballNorm = o => {
    const c = Object.assign({}, BD, o || {});
    c.size = num(c.size, 32, 76, 48); c.opacity = num(c.opacity, 20, 100, 100); c.edgeOpacity = num(c.edgeOpacity, 10, 70, 38); c.webpQ = Math.round(num(c.webpQ, 50, 100, 92));
    c.color = hexOk(c.color, BD.color); c.baseColor = hexOk(c.baseColor, BD.baseColor);
    if (c.emojiStyle === 'solid') c.emojiStyle = 'tint';
    if (!['both', 'menu', 'float'].includes(c.mode)) c.mode = 'both';
    const hasEntryConfig = !!(o && o.entries && typeof o.entries === 'object');
    c.entries = hasEntryConfig ? { quick: o.entries.quick !== false, menu: o.entries.menu !== false, float: o.entries.float !== false } : { quick: true, menu: c.mode !== 'float', float: c.mode !== 'menu' };
    if (!c.entries.quick && !c.entries.menu && !c.entries.float) c.entries.quick = true;
    if (!['emoji', 'image'].includes(c.kind)) c.kind = 'emoji';
    if (c.action !== 'quick') c.action = 'main';
    c.edgeHide = c.edgeHide !== false; c.remember = c.remember !== false; c.webp = c.webp !== false;
    return c;
  };
  let BC = null, BIMG = null, ballEl = null, bResize = null, bWasDragged = false, bDragCleanup = null, bCancelSleep = null, bSleepAfterClose = null;
  const ballCfg = () => BC || (BC = ballNorm(jget(K.ball, {})));
  const setBall = patch => { BC = ballNorm(Object.assign({}, ballCfg(), patch)); jset(K.ball, BC); return BC; };
  const ballImage = () => BIMG ?? (BIMG = (() => { try { return LS.getItem(K.bimg) || ''; } catch { return ''; } })());
  const setBallImage = v => { try { if (v) LS.setItem(K.bimg, v); else LS.removeItem(K.bimg); BIMG = v || ''; return true; } catch { return false; } };
  const ballWake = () => { try { bSleepAfterClose && bSleepAfterClose(); } catch {} };

  function hexToHue(hex) {
    const v = String(hex || '#7186b5').replace('#', '');
    if (!/^[0-9a-f]{6}$/i.test(v)) return 220;
    const r = parseInt(v.slice(0, 2), 16) / 255, g = parseInt(v.slice(2, 4), 16) / 255, b = parseInt(v.slice(4, 6), 16) / 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
    if (!d) return 0;
    let hh; if (max === r) hh = ((g - b) / d) % 6; else if (max === g) hh = (b - r) / d + 2; else hh = (r - g) / d + 4;
    return Math.round((hh * 60 + 360) % 360);
  }
  const tintFilterForColor = color => `grayscale(.72) sepia(.88) saturate(3.8) hue-rotate(${hexToHue(color) - 35}deg) brightness(1.02) contrast(1.04)`;

  function applyBallLook(button) {
    if (!button) return;
    const c = ballCfg(), isPrev = button.id === BPREV, transparent = c.baseMode === 'transparent', underlay = c.colorMode === 'underlay';
    const src = c.kind === 'image' ? ballImage() : '';
    const imp = (k, v) => button.style.setProperty(k, v, 'important');
    button.replaceChildren();
    imp('width', c.size + 'px'); imp('height', c.size + 'px'); imp('min-width', c.size + 'px'); imp('min-height', c.size + 'px'); imp('max-width', c.size + 'px'); imp('max-height', c.size + 'px');
    imp('padding', '0'); imp('margin', '0'); imp('appearance', 'none'); imp('-webkit-appearance', 'none'); imp('outline', 'none');
    imp('border', transparent ? 'none' : '1px solid rgba(255,255,255,.42)'); imp('border-radius', transparent ? '0' : '50%');
    imp('background', transparent ? 'transparent' : c.baseColor); imp('box-shadow', transparent ? 'none' : '0 5px 18px rgba(0,0,0,.24)');
    imp('backdrop-filter', transparent ? 'none' : 'blur(12px)'); imp('-webkit-backdrop-filter', transparent ? 'none' : 'blur(12px)');
    imp('position', isPrev ? 'relative' : 'fixed'); imp('z-index', '2147482000'); imp('touch-action', 'none'); imp('overflow', 'visible');
    imp('color', c.color); imp('box-sizing', 'border-box'); imp('line-height', '1'); imp('align-items', 'center'); imp('justify-content', 'center');
    if (isPrev) button.style.display = 'flex';
    button.style.fontSize = Math.round(c.size * .48) + 'px';
    button.style.cursor = isPrev ? 'default' : 'grab';
    button.style.opacity = String(c.opacity / 100);
    button.style.transition = 'transform .22s ease, opacity .22s ease';
    const g = D.createElement('span');
    Object.assign(g.style, { display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', height: '100%', lineHeight: '1', overflow: 'visible' });
    if (c.kind === 'image' && src) {
      const im = D.createElement('img'); im.src = src; im.alt = ''; im.draggable = false;
      Object.assign(im.style, { objectFit: 'contain', width: transparent ? '100%' : '82%', height: transparent ? '100%' : '82%', maxWidth: '100%', maxHeight: '100%', webkitUserDrag: 'none', webkitTouchCallout: 'none' });
      ['border', 'box-shadow', 'background'].forEach(k => im.style.setProperty(k, k === 'background' ? 'transparent' : k === 'border' ? '0' : 'none', 'important'));
      im.style.setProperty('border-radius', '0', 'important');
      if (c.colorMode === 'overlay' && c.imageFilter === 'soft') im.style.filter = tintFilterForColor(c.color);
      else if (c.colorMode === 'overlay' && c.imageFilter === 'original') im.style.filter = `drop-shadow(0 0 1px ${c.color})`;
      else if (underlay && transparent) im.style.filter = `drop-shadow(0 1px 1px ${c.color}) drop-shadow(0 0 5px ${c.color})`;
      g.append(im);
    } else {
      g.textContent = c.kind === 'image' ? '＋' : c.emoji;
      g.style.fontSize = Math.round(c.size * .48) + 'px'; g.style.color = '#fff';
      if (c.colorMode === 'overlay') g.style.filter = c.emojiStyle === 'tint' ? tintFilterForColor(c.color) : `saturate(1.12) sepia(.18) hue-rotate(${hexToHue(c.color) - 22}deg)`;
      else if (underlay && transparent) g.style.filter = `drop-shadow(0 1px 1px ${c.color}) drop-shadow(0 0 5px ${c.color})`;
    }
    button.append(g);
    button.title = c.action === 'quick' ? '打开快捷开关面板' : '打开脚本管理器';
    if (isPrev) { button.setAttribute('aria-label', '悬浮球外观预览'); button.style.pointerEvents = 'none'; }
  }
  function clearBallDock(button, normalOpacity = null) {
    if (!button || button.id === BPREV) return;
    button.dataset.tmDock = ''; button.style.transform = 'none';
    button.style.opacity = String((normalOpacity != null ? normalOpacity : ballCfg().opacity / 100));
  }
  function clampBallPos(button, margin = 3) {
    if (!button || !button.isConnected) return;
    const r = button.getBoundingClientRect(), w = r.width || button.offsetWidth || 48, hh = r.height || button.offsetHeight || w;
    const vw = P.innerWidth || D.documentElement.clientWidth || 360, vh = P.innerHeight || D.documentElement.clientHeight || 640;
    const maxL = Math.max(margin, vw - w - margin), maxT = Math.max(margin, vh - hh - margin), near = 18;
    let left = Math.max(margin, Math.min(maxL, r.left)), top = Math.max(margin, Math.min(maxT, r.top));
    if (r.left <= near) left = margin; else if (vw - (r.left + w) <= near) left = maxL;
    if (r.top <= near) top = margin; else if (vh - (r.top + hh) <= near) top = maxT;
    button.style.left = left + 'px'; button.style.top = top + 'px'; button.style.right = 'auto'; button.style.bottom = 'auto';
  }
  function applyBallDock(button) {
    if (!button || button.id === BPREV || !button.isConnected) return;
    const c = ballCfg();
    clearBallDock(button, c.opacity / 100);
    if (!c.edgeHide) return;
    clampBallPos(button, 3);
    const r = button.getBoundingClientRect(), vw = P.innerWidth || D.documentElement.clientWidth || 360, size = r.width || c.size;
    const th = Math.max(28, Math.round(size * .7));
    if (r.left <= th) { button.dataset.tmDock = 'left'; button.style.transform = 'translate3d(-50%,0,0)'; button.style.opacity = String(c.edgeOpacity / 100); }
    else if (vw - r.right <= th) { button.dataset.tmDock = 'right'; button.style.transform = 'translate3d(50%,0,0)'; button.style.opacity = String(c.edgeOpacity / 100); }
  }
  function attachBallDrag(button) {
    let pointerId = null, startX = 0, startY = 0, initL = 0, initT = 0, dX = 0, dY = 0;
    let moved = false, active = false, raf = 0, ptype = '', longTimer = null, clickTimer = null, dockTimer = null, revealTimer = null, longFired = false, undockTap = false;
    const THRESH = 5, MARGIN = 3, LONG = 560, REVEAL = 1200;
    const clearReveal = () => { if (revealTimer) { clearTimeout(revealTimer); revealTimer = null; } };
    const beginReveal = () => { clearReveal(); revealTimer = setTimeout(() => { revealTimer = null; if (button.isConnected && !active) applyBallDock(button); }, REVEAL); };
    const cancelSleep = () => { clearReveal(); if (dockTimer) { clearTimeout(dockTimer); dockTimer = null; } };
    bCancelSleep = cancelSleep;
    bSleepAfterClose = () => { if (!button.isConnected) return; cancelSleep(); clearBallDock(button, ballCfg().opacity / 100); beginReveal(); };
    const clearPress = () => { if (dockTimer) { clearTimeout(dockTimer); dockTimer = null; } if (longTimer) { clearTimeout(longTimer); longTimer = null; } if (clickTimer) { clearTimeout(clickTimer); clickTimer = null; } clearReveal(); };
    const release = () => {
      D.removeEventListener('pointermove', onMove, { capture: true }); D.removeEventListener('pointerup', onUp, { capture: true }); D.removeEventListener('pointercancel', onCancel, { capture: true });
      P.removeEventListener('blur', onCancel);
      if (raf) { P.cancelAnimationFrame(raf); raf = 0; }
      active = false; pointerId = null; button.classList.remove('dragging'); button.style.willChange = 'auto'; button.style.cursor = 'grab';
      if (bDragCleanup === release) bDragCleanup = null;
    };
    const onDown = ev => {
      if (!ev.isPrimary || (ev.pointerType === 'mouse' && ev.button !== 0)) return;
      clearPress(); pointerId = ev.pointerId; ptype = ev.pointerType || 'mouse'; startX = ev.clientX; startY = ev.clientY;
      const r = button.getBoundingClientRect(), side = button.dataset.tmDock || '';
      undockTap = !!side; initL = r.left + (side === 'left' ? r.width / 2 : side === 'right' ? -r.width / 2 : 0); initT = r.top;
      clearBallDock(button, ballCfg().opacity / 100);
      dX = 0; dY = 0; moved = false; active = true; longFired = false; bWasDragged = false;
      button.style.left = initL + 'px'; button.style.top = initT + 'px'; button.style.right = 'auto'; button.style.bottom = 'auto'; button.style.transform = 'none'; button.style.willChange = 'transform';
      D.addEventListener('pointermove', onMove, { capture: true, passive: false }); D.addEventListener('pointerup', onUp, { capture: true }); D.addEventListener('pointercancel', onCancel, { capture: true });
      P.addEventListener('blur', onCancel); bDragCleanup = release;
      if (ptype === 'touch') {
        longTimer = setTimeout(() => {
          longTimer = null; if (!active || moved || !button.isConnected) return;
          longFired = true; if (el.root.classList.contains('on')) close(); else ballOpen();
          clickTimer = setTimeout(() => { longFired = false; clickTimer = null; }, 900);
        }, LONG);
      }
    };
    const onMove = ev => {
      if (!active || ev.pointerId !== pointerId) return;
      const dx = ev.clientX - startX, dy = ev.clientY - startY;
      if (!moved && Math.hypot(dx, dy) > THRESH) { if (longTimer) { clearTimeout(longTimer); longTimer = null; } moved = true; undockTap = false; button.classList.add('dragging'); button.style.cursor = 'grabbing'; }
      if (!moved) return;
      if (ev.cancelable) ev.preventDefault();
      dX = dx; dY = dy;
      if (raf) return;
      raf = P.requestAnimationFrame(() => { raf = 0; button.style.transform = `translate3d(${dX}px, ${dY}px, 0)`; });
    };
    const finish = () => {
      if (!active) return;
      if (longTimer) { clearTimeout(longTimer); longTimer = null; }
      if (raf) { P.cancelAnimationFrame(raf); raf = 0; }
      const did = moved, fl = initL + dX, ft = initT + dY;
      release();
      if (did) {
        button.style.left = fl + 'px'; button.style.top = ft + 'px'; button.style.transform = 'none'; clampBallPos(button, MARGIN);
        if (ballCfg().remember) { const r = button.getBoundingClientRect(); jset(K.bpos, { left: r.left, top: r.top }); }
        if (dockTimer) clearTimeout(dockTimer);
        dockTimer = setTimeout(() => { dockTimer = null; if (button.isConnected && !active) applyBallDock(button); }, 550);
        bWasDragged = true; clickTimer = setTimeout(() => { bWasDragged = false; clickTimer = null; }, 450);
      } else clearBallDock(button, ballCfg().opacity / 100);
      if (longFired) clickTimer = setTimeout(() => { longFired = false; clickTimer = null; }, 900);
    };
    const onUp = ev => { if (ev.pointerId !== pointerId) return; finish(); };
    const onCancel = ev => { if (pointerId !== null && ev?.pointerId != null && ev.pointerId !== pointerId) return; undockTap = false; finish(); };
    button.addEventListener('pointerdown', onDown, { passive: true });
    button.addEventListener('contextmenu', e => { e.preventDefault(); e.stopPropagation(); }, true);
    button.addEventListener('dragstart', e => e.preventDefault(), true);
    button.addEventListener('click', e => {
      if (longFired) { e.preventDefault(); e.stopPropagation(); longFired = false; undockTap = false; if (clickTimer) clearTimeout(clickTimer); clickTimer = null; return; }
      if (undockTap) { undockTap = false; e.preventDefault(); e.stopPropagation(); beginReveal(); return; }  // 贴边时第一下只是露出来，第二下才打开
      if (bWasDragged) { e.preventDefault(); e.stopPropagation(); bWasDragged = false; if (clickTimer) clearTimeout(clickTimer); clickTimer = null; return; }
      if (!el.root.classList.contains('on')) ballOpen();
    });
  }
  const QR_BTN_ID = 'stmgr-qr-btn', QR_GRP_ID = 'stmgr-qr-group';
  let _qrWatch = null, _qrBarObs = null, _qrBarNode = null, _qrHealTimer = 0, _qrBusy = false;
  function _stopQrWatch() {
    if (_qrWatch) { try { _qrWatch.disconnect(); } catch {} _qrWatch = null; }
  }
  function _stopQrBarObs() {
    if (_qrBarObs) { try { _qrBarObs.disconnect(); } catch {} _qrBarObs = null; }
    _qrBarNode = null;
    if (_qrHealTimer) { clearTimeout(_qrHealTimer); _qrHealTimer = 0; }
  }
  function _stopQrAll() {
    _stopQrWatch();
    _stopQrBarObs();
  }
  function _syncQrAssistantApi(on) {
    try {
      if (!Array.isArray(P.qrAssistantExtensionApi)) {
        if (!on) return;
        P.qrAssistantExtensionApi = [];
      }
      const arr = P.qrAssistantExtensionApi;
      const idx = arr.findIndex(x => x && x.dom_id === QR_BTN_ID);
      if (on && idx < 0) {
        arr.push({ dom_id: QR_BTN_ID, group_name: '脚本 & 正则管理器', button_name: '脚本 & 正则' });
      } else if (!on && idx >= 0) {
        arr.splice(idx, 1);
      }
    } catch {}
  }
  let _qrWatchTimer = 0;
  function _watchQrBarOnce() {
    if (_qrWatch || _qrWatchTimer || !D.body) return;
    let tries = 0;
    const tick = () => {
      _qrWatchTimer = 0;
      if (!ballCfg().entries.quick) return;
      if (D.getElementById('qr--bar')) { updateQuickReplyButton(true); return; }
      if (++tries < 55) _qrWatchTimer = setTimeout(tick, 800);
    };
    _qrWatchTimer = setTimeout(tick, 800);
  }
  function _bindQrBarObs(qrBar) {
    if (_qrBarNode === qrBar && _qrBarObs) return;
    _stopQrBarObs();
    _qrBarNode = qrBar;
    try {
      _qrBarObs = new P.MutationObserver(() => {
        if (_qrBusy || !ballCfg().entries.quick) return;
        const grp = D.getElementById(QR_GRP_ID);
        const btn = D.getElementById(QR_BTN_ID);
        if (!grp || !btn || !qrBar.contains(grp) || btn.parentElement !== grp) {
          if (_qrHealTimer) clearTimeout(_qrHealTimer);
          _qrHealTimer = setTimeout(() => {
            _qrHealTimer = 0;
            if (ballCfg().entries.quick) updateQuickReplyButton(true);
          }, 120);
        }
      });
      // 仅监听 #qr--bar 直接子节点变动（零子树开销），被酒馆或其他扩展重绘时自动补回
      _qrBarObs.observe(qrBar, { childList: true });
    } catch {}
  }
  function updateQuickReplyButton(visible) {
    if (_qrBusy) return;
    _qrBusy = true;
    try {
      // 兼容酒馆原生快速回复栏（独立分组 #stmgr-qr-group.qr--buttons）及 QR助手（uhhhh15/QR）
      const qrBar = D.getElementById('qr--bar') || document.getElementById('qr--bar');
      const existing = D.getElementById(QR_BTN_ID);
      if (!visible) {
        _stopQrAll();
        _syncQrAssistantApi(false);
        if (existing) existing.remove();
        D.getElementById(QR_GRP_ID)?.remove();
        return;
      }
      _syncQrAssistantApi(true);
      if (!qrBar) {
        _stopQrBarObs();
        _watchQrBarOnce();
        return;
      }
      _stopQrWatch();
      let changed = false;
      let hostBox = D.getElementById(QR_GRP_ID);
      if (!hostBox) {
        hostBox = D.createElement('div');
        hostBox.id = QR_GRP_ID;
        hostBox.className = 'qr--buttons';
        changed = true;
      }
      if (hostBox.parentElement !== qrBar) {
        qrBar.append(hostBox);
        changed = true;
      }
      if (!existing) {
        const qb = D.createElement('div');
        qb.id = QR_BTN_ID;
        qb.className = 'qr--button menu_button interactable';
        qb.setAttribute('role', 'button');
        qb.tabIndex = 0;
        qb.title = '打开脚本 & 正则管理器';
        const lblEl = D.createElement('div');
        lblEl.className = 'qr--button-label';
        lblEl.textContent = '脚本 & 正则';
        qb.append(lblEl);
        const onTap = e => {
          e.preventDefault(); e.stopPropagation();
          if (window.__stmgr_coord && !window.__stmgr_coord.isEnabled()) return;
          ballOpen();
        };
        qb.addEventListener('click', onTap);
        qb.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') onTap(e); });
        hostBox.append(qb);
        changed = true;
      } else if (existing.parentElement !== hostBox) {
        hostBox.append(existing);
        changed = true;
      }
      _bindQrBarObs(qrBar);
      if (changed) {
        try { (P.quickReplyMenu || window.quickReplyMenu)?.applyWhitelistDOMChanges?.(); } catch {}
      }
    } catch (e) { console.warn('[脚本管理器] 更新快速回复入口失败：', e); }
    finally { _qrBusy = false; }
  }
  function updateEntryVisibility() {
    const entries = ballCfg().entries, wand = D.getElementById(WAND), rxWand = D.getElementById('rxmgr-wand'), b = D.getElementById(BALL);
    const extOn = !window.__stmgr_coord || window.__stmgr_coord.isEnabled();
    if (wand) wand.style.display = (extOn && entries.menu) ? '' : 'none';
    if (rxWand) rxWand.style.display = (extOn && entries.menu) ? '' : 'none';
    if (b) b.style.display = (extOn && entries.float) ? 'flex' : 'none';
    updateQuickReplyButton(extOn && entries.quick);
    try { window.__stmgr_rx?.applySharedEntries?.({ quick: extOn && entries.quick, menu: extOn && entries.menu, float: extOn && entries.float }); } catch {}
    try { window.__stmgr_coord?.syncEntries?.(); } catch {}
  }
  function injectBall() {
    if (!D.body) return;
    D.getElementById(BALL)?.remove();
    const b = D.createElement('button'); b.id = BALL; b.type = 'button';
    // left/top 显式写 auto：进入浏览器顶层后默认样式会带 inset:0，不写会把球吸到左上角。
    Object.assign(b.style, { position: 'fixed', zIndex: '2147482000', left: 'auto', top: 'auto', right: '4px', bottom: '180px', visibility: 'hidden', display: 'flex', touchAction: 'none', cursor: 'grab', userSelect: 'none', WebkitUserSelect: 'none', WebkitTouchCallout: 'none', boxSizing: 'border-box' });
    const pos = jget(K.bpos, null);
    if (pos && ballCfg().remember && Number.isFinite(pos.left) && Number.isFinite(pos.top) && !(pos.left <= 6 && pos.top <= 6)) {
      b.style.left = pos.left + 'px'; b.style.top = pos.top + 'px'; b.style.right = 'auto'; b.style.bottom = 'auto';
    }
    D.body.append(b);
    try { if (typeof b.showPopover === 'function') { b.setAttribute('popover', 'manual'); b.showPopover(); } } catch {}
    attachBallDrag(b); ballEl = b;
    applyBallLook(b);
    if (b.style.left !== 'auto') P.requestAnimationFrame(() => { clampBallPos(b); applyBallDock(b); });
    applyBallDock(b);
    b.style.visibility = 'visible';
    updateEntryVisibility();
    if (bResize) P.removeEventListener('resize', bResize);
    bResize = () => { if (!ballEl) return; if (ballEl.style.left !== '' && ballEl.style.left !== 'auto') { clearBallDock(ballEl); clampBallPos(ballEl); applyBallDock(ballEl); } };
    P.addEventListener('resize', bResize, { passive: true });
  }
  // 图片处理：缩到最长边 256px；默认转 WebP（画质可调），失败则退回 PNG。图片只存这一份小数据，不进素材库。
  const fmtKB = n => n >= 1048576 ? (n / 1048576).toFixed(2) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB';
  const readDataURL = blob => new Promise((res, rej) => { const fr = new P.FileReader(); fr.onload = () => res(String(fr.result)); fr.onerror = () => rej(new Error('读取图片失败')); fr.readAsDataURL(blob); });
  async function ballLoadImage(file, c) {
    const LIMIT = 1.2 * 1048576;
    const isGif = /^image\/gif$/i.test(file.type || '') || /\.gif$/i.test(file.name || '');
    const over = file.size > LIMIT;
    // ≤ 1.2 MB 的 GIF 自动保留动画；关闭压缩且未超限时保留原图；超过 1.2 MB 一律自动压缩。
    if (!over && (isGif || !c.webp)) {
      return { url: await readDataURL(file), msg: isGif ? `已保留 GIF 动画（${fmtKB(file.size)}）` : `已保留原图（${fmtKB(file.size)}）` };
    }
    const objUrl = P.URL.createObjectURL(file);
    try {
      const img = await new Promise((res, rej) => { const i = new P.Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('这张图片无法读取')); i.src = objUrl; });
      const nw = img.naturalWidth || 256, nh = img.naturalHeight || 256, r = Math.min(1, 256 / Math.max(nw, nh));
      const cv = D.createElement('canvas'); cv.width = Math.max(1, Math.round(nw * r)); cv.height = Math.max(1, Math.round(nh * r));
      cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
      const blob = await new Promise(res => cv.toBlob(res, 'image/webp', c.webpQ / 100));
      const tip = over && isGif ? 'GIF 超过 1.2 MB，已转为静态 ' : over ? '原图超过 1.2 MB，已自动压缩为 ' : '已压缩为 ';
      if (blob && blob.type === 'image/webp') return { url: await readDataURL(blob), msg: `${tip}WebP：${fmtKB(file.size)} → ${fmtKB(blob.size)}` };
      const png = cv.toDataURL('image/png');
      return { url: png, msg: `${tip}PNG（浏览器不支持导出 WebP）` };
    } finally { P.URL.revokeObjectURL(objUrl); }
  }
  function dlgBall() {
    const c0 = ballCfg();
    const prev = h('button', { type: 'button', id: BPREV, 'aria-label': '悬浮球外观预览' });
    let rowEmoji, rowImage, rowBaseColor, rowColor, rowEdgeOp, rowQ, nameEl, entryChecks = {};
    const refresh = () => {
      const c = ballCfg();
      rowEmoji.hidden = c.kind === 'image'; rowImage.hidden = c.kind !== 'image';
      rowBaseColor.hidden = c.baseMode === 'transparent'; rowColor.hidden = c.colorMode === 'none';
      rowEdgeOp.hidden = !c.edgeHide; rowQ.hidden = !c.webp;
      Object.keys(entryChecks).forEach(k => { entryChecks[k].checked = !!c.entries[k]; });
      applyBallLook(prev);
      const live = D.getElementById(BALL); if (live) { applyBallLook(live); applyBallDock(live); }
      updateEntryVisibility();
    };
    const set = patch => { setBall(patch); refresh(); };
    const grp = (label, kids, extra) => { const g = h('div', { class: 'scrmgr-fl-g' }, [label ? lbl(label) : null, ...[].concat(kids)]); if (extra) g.hidden = false; return g; };
    const radios = (name, cur, items, key) => items.map(([v, t]) => h('label', { class: 'scrmgr-pk' }, [radio(name, cur === v, () => set({ [key]: v })), t]));
    const select = (key, opts) => { const s = h('select', { class: 'scrmgr-sel', onchange: () => set({ [key]: s.value }) }, opts.map(([v, t]) => h('option', { value: v }, t))); s.value = c0[key]; return s; };
    const range = (label, key, min, max, step, unit) => {
      const out = h('output', { class: 'scrmgr-fl-out' }, c0[key] + unit);
      const inp = h('input', { type: 'range', min, max, step, value: c0[key], oninput: () => { out.textContent = inp.value + unit; set({ [key]: Number(inp.value) }); } });
      return h('div', { class: 'scrmgr-fl-g' }, [lbl(label), h('div', { class: 'scrmgr-fl-rg' }, [inp, out])]);
    };
    const colorIn = (key, label) => h('div', { class: 'scrmgr-fl-row' }, [h('span', {}, label), h('input', { type: 'color', class: 'scrmgr-color', value: c0[key], oninput: e => set({ [key]: e.target.value }) })]);
    const check = (key, text) => h('label', { class: 'scrmgr-pk' }, [h('input', { type: 'checkbox', class: 'scrmgr-ck', checked: !!c0[key], onchange: e => set({ [key]: e.target.checked }) }), text]);
    const modeCur = () => (window.__stmgr_coord?.getBallMode?.() === 'dual' ? 'dual' : 'single');
    const modeRow = h('div', { class: 'scrmgr-fl-g' }, [
      lbl('脚本 / 正则 悬浮球模式'),
      h('label', { class: 'scrmgr-pk' }, [radio('stmgr_bmode', modeCur() === 'single', () => { window.__stmgr_coord?.setBallMode?.('single'); }), '单球合并（面板内切脚本/正则）']),
      h('label', { class: 'scrmgr-pk' }, [radio('stmgr_bmode', modeCur() === 'dual', () => { window.__stmgr_coord?.setBallMode?.('dual'); }), '双球独立（隐藏分栏）']),
    ]);
    const entryControls = h('div', { class: 'scrmgr-fl-g' }, [modeRow, lbl('入口显示方式')]);
    [['quick', '快速回复区按钮'], ['menu', '魔法棒菜单入口'], ['float', '悬浮球入口']].forEach(([key, text]) => {
      const ck = h('input', { type: 'checkbox', class: 'scrmgr-ck', checked: !!c0.entries[key], onchange: e => {
        const entries = { ...ballCfg().entries, [key]: e.target.checked };
        if (!entries.quick && !entries.menu && !entries.float) { entries.quick = true; toast('至少保留一个入口，已自动恢复快速回复区按钮'); }
        set({ entries });
      } });
      entryChecks[key] = ck;
      entryControls.append(h('label', { class: 'scrmgr-pk' }, [ck, text]));
    });

    nameEl = h('span', { class: 'scrmgr-fl-name' }, ballImage() ? (c0.imageName || '已载入图片') : '尚未选择图片');
    const fileIn = h('input', {
      type: 'file', accept: 'image/*', class: 'scrmgr-in',
      onchange: async () => {
        const f = fileIn.files && fileIn.files[0]; fileIn.value = ''; if (!f) return;
        try {
          const r = await ballLoadImage(f, ballCfg());
          if (!setBallImage(r.url)) throw new Error('浏览器存储空间不足，图片没有保存');
          nameEl.textContent = f.name; kindSel.value = 'image'; set({ kind: 'image', imageName: f.name }); toast(r.msg);
        } catch (e) { toast('图片处理失败：' + (e && e.message || e), true); }
      },
    });
    const kindSel = select('kind', [['emoji', '文字标记'], ['image', '本地图片']]);
    rowBaseColor = colorIn('baseColor', '圆形底图颜色');
    rowEmoji = h('div', { class: 'scrmgr-fl-g' }, [
      lbl('文字标记'),
      h('input', { class: 'scrmgr-in', maxlength: 8, value: c0.emoji, placeholder: '输入短文字标记', oninput: e => set({ emoji: e.target.value.trim() || BD.emoji }) }),
      lbl('标记样式'), select('emojiStyle', [['native', '原始颜色'], ['tint', '柔和染色效果']]),
    ]);
    rowQ = range('WebP 画质', 'webpQ', 50, 100, 1, '%');
    rowImage = h('div', { class: 'scrmgr-fl-g' }, [
      lbl('本地图片'), fileIn,
      h('div', { class: 'scrmgr-fl-row' }, [nameEl, btn('移除图片', () => { setBallImage(''); nameEl.textContent = '尚未选择图片'; set({ kind: 'emoji', imageName: '' }); kindSel.value = 'emoji'; })]),
      check('webp', '上传时压缩为 WebP'), rowQ,
      lbl('图片处理'), select('imageFilter', [['original', '保留原图颜色'], ['soft', '柔和颜色滤镜（保留透明通道）']]),
    ]);
    rowColor = colorIn('color', '自定义颜色');
    rowEdgeOp = range('贴边时透明度', 'edgeOpacity', 10, 70, 5, '%');

    const body = h('div', { class: 'scrmgr-fl' }, [
      h('div', { class: 'scrmgr-fl-stage' }, [prev]),
      grp('绑定模式（点击悬浮球时）', radios('tmfl-act', c0.action, [['main', '直接打开脚本管理器主页'], ['quick', '打开快捷开关小面板']], 'action')),
      entryControls,
      h('div', { class: 'scrmgr-meta' }, '至少保留一个入口。'),
      h('div', { class: 'scrmgr-fl-sep' }),
      grp('显示内容', kindSel),
      grp('底图类型', [...radios('tmfl-base', c0.baseMode, [['color', '有色圆形底图'], ['transparent', '透明 / 无底色']], 'baseMode'), rowBaseColor]),
      rowEmoji, rowImage,
      grp('颜色处理方式', [select('colorMode', [['none', '禁用'], ['overlay', '显示在上层 · 图形染色'], ['underlay', '显示在下层 · 图形背后']]), rowColor]),
      range('悬浮球大小', 'size', 32, 76, 2, 'px'),
      range('悬浮球常规透明度', 'opacity', 20, 100, 5, '%'),
      check('edgeHide', '靠近屏幕左右边缘时自动收起一半'), rowEdgeOp,
      check('remember', '记住悬浮球拖动后的位置'),
      h('div', { class: 'scrmgr-fl-row', style: 'margin-top:8px' }, [
        btn('重置悬浮球位置', () => {
          jdel(K.bpos); const b = D.getElementById(BALL);
          if (b) { Object.assign(b.style, { left: 'auto', top: 'auto', right: '4px', bottom: '180px', transform: 'none' }); applyBallDock(b); }
          toast('悬浮球位置已重置');
        }),
        btn('恢复默认外观', () => { BC = null; jdel(K.ball); setBallImage(''); ref.close(); dlgBall(); refresh(); toast('已恢复默认外观'); }),
      ]),
    ]);
    const ref = modal('悬浮球设置', body, [{ text: '完成', cls: 'pri' }]);
    refresh();
  }


  // ---------- v2.20：搜索高亮 / 列表视图 / 快捷栏配置 ----------
  const GEAR = 'M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z';
  const swRow = (text, on, fn) => h('label', { class: 'scrmgr-pk' }, [h('span', { style: 'flex:1' }, text), h('input', { type: 'checkbox', class: 'scrmgr-sw', checked: on, onchange: e => fn(e.target.checked) })]);
  const seg = (items, cur, onPick) => h('div', { class: 'scrmgr-seg' }, items.map(([v, t]) => h('button', { class: 'scrmgr-b' + (cur === v ? ' on' : ''), onclick: () => onPick(v) }, t)));

  // —— 搜索高亮：颜色换算 + 保证文字看得清 ——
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
    while (op < 100 && cr(mixRgb(rgb, op / 100, base), base) < 1.4) op += 5; // 颜色太接近背景时自动加浓
    const bg = mixRgb(rgb, op / 100, base);
    const fg = cr(bg, ink) >= 4.5 ? 'inherit' : (cr(bg, [17, 17, 17]) >= cr(bg, [255, 255, 255]) ? '#111' : '#fff');
    return { bg: `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${op / 100})`, fg, deco: cr(bg, base) < 1.4 ? 'underline' : 'none' };
  }
  function applyHl() {
    const r = hlResolve(S.hl, curDark);
    [el.root, el.quick].forEach(n => { if (!n) return; n.style.setProperty('--scrmgr-hl', r.bg); n.style.setProperty('--scrmgr-hl-fg', r.fg); n.style.setProperty('--scrmgr-hl-deco', r.deco); });
  }
  function hlNodes(text, query) {
    const k = String(query || '').trim().toLowerCase(); text = String(text ?? '');
    if (!k || !S.hl.on) return [text];
    const lo = text.toLowerCase(), out = []; let i = 0;
    for (;;) { const j = lo.indexOf(k, i); if (j < 0) { out.push(text.slice(i)); break; } if (j > i) out.push(text.slice(i, j)); out.push(h('mark', { class: 'scrmgr-mark' }, text.slice(j, j + k.length))); i = j + k.length; }
    return out;
  }
  function dlgHighlight() {
    const d = JSON.parse(JSON.stringify(S.hl)); let slot = curDark ? 'night' : 'day';
    const demo = h('div', { class: 'scrmgr-hl-demo' }), ctrl = h('div', { class: 'scrmgr-hl-ctrl' });
    const paint = () => {
      const dk = d.mode === 'custom' ? slot === 'night' : curDark, r = hlResolve(d, dk);
      demo.style.cssText = `--pb:${dk ? '#121215' : '#f6f6f8'};--pi:${dk ? '#e8e8ec' : '#222'};--hl:${r.bg};--hlf:${r.fg};--hld:${r.deco}`;
      demo.textContent = '';
      const mk = t => d.on ? h('mark', { class: 'scrmgr-hl-m' }, t) : h('b', {}, t);
      const themeLabel = S.theme === 'device' ? '设备' : S.theme === 'follow' ? '酒馆' : '独立';
      demo.append(h('div', {}, ['我的', mk('示例'), '脚本']), h('div', {}, ['角色卡', mk('示例'), '导出']), h('div', { class: 'scrmgr-hl-cap' }, d.on ? (d.mode === 'custom' ? (slot === 'night' ? '夜间配色预览' : '日间配色预览') : `当前${themeLabel}${curDark ? '夜间' : '日间'}配色预览`) : '已关闭：搜索时不高亮'));
    };
    const drawCtrl = () => {
      ctrl.textContent = '';
      ctrl.append(swRow('开启搜索高亮', d.on, v => { d.on = v; drawCtrl(); paint(); }));
      if (!d.on) return;
      ctrl.append(lbl('颜色来源'), seg([['default', '明黄'], ['plugin', '插件主题'], ['theme', '酒馆主题'], ['custom', '自定义']], d.mode, v => { d.mode = v; drawCtrl(); paint(); }));
      if (d.mode === 'custom') {
        const c = d[slot];
        const cin = h('input', { type: 'color', class: 'scrmgr-color', value: /^#[0-9a-f]{6}$/i.test(c.color) ? c.color : '#ffe066' });
        const rg = h('input', { type: 'range', min: 25, max: 100, value: c.opacity, style: 'flex:1;accent-color:var(--scrmgr-acc)' }), rv = h('span', { class: 'scrmgr-meta', style: 'width:42px;text-align:right' }, c.opacity + '%');
        const setC = e => { d[slot].color = e.target.value; paint(); };
        cin.addEventListener('input', setC); cin.addEventListener('change', setC);
        rg.addEventListener('input', () => { d[slot].opacity = Number(rg.value); rv.textContent = rg.value + '%'; paint(); });
        ctrl.append(lbl('配色时段'), seg([['day', '日间'], ['night', '夜间']], slot, v => { slot = v; drawCtrl(); paint(); }),
          h('div', { class: 'scrmgr-gr', style: 'flex-wrap:nowrap' }, [h('span', { class: 'scrmgr-meta' }, '颜色'), cin, h('span', { class: 'scrmgr-meta', style: 'margin-left:6px' }, '浓淡'), rg, rv]));
      }
      
    };
    drawCtrl(); paint();
    highlightPreviewRefresh = paint;
    modal('搜索高亮设置', [demo, ctrl], [
      { text: '恢复默认', fn: () => { Object.assign(d, hlNorm(null)); drawCtrl(); paint(); return false; } }, { text: '取消' },
      { text: '应用', cls: 'pri', fn: () => { S.hl = hlNorm(d); save(); applyHl(); render(); toast('搜索高亮已更新'); } }], { wide: true, onClose: () => { if (highlightPreviewRefresh === paint) highlightPreviewRefresh = null; } });
  }

  // —— 列表视图：筛选 + 排序，查看模式下不能移动 ——
  const vmActive = c => c.filter !== 'all' || c.order !== 'native' || c.dir !== 'asc';
  const viewOrderMismatch = c => c.order !== 'native' || c.dir === 'desc';
  const VM_FILTER = [['all', '全部'], ['on', '已开启'], ['off', '已禁用']];
  function viewTreesFor(c) {
    const sq = s => seq[s.id] || 0, k = c.dir === 'desc' ? -1 : 1;
    const effOn = (s, fe) => !!s.enabled && fe;
    const keep = (s, fe) => c.filter === 'all' ? true : c.filter === 'on' ? effOn(s, fe) : !effOn(s, fe);
    const orderS = arr => {
      const a = arr.slice();
      if (c.order === 'native') return c.dir === 'desc' ? a.reverse() : a;
      const first = c.order === 'enabled';
      const byNo = (x, y) => k * (sq(x) - sq(y));
      return a.filter(s => !!s.enabled === first).sort(byNo).concat(a.filter(s => !!s.enabled !== first).sort(byNo));
    };
    const rootS = orderS(trees.filter(n => n.type !== 'folder' && keep(n, true))); let ri = 0;
    const out = [];
    for (const n of trees) {
      if (n.type !== 'folder') { const s = rootS[ri++]; if (s) out.push(s); continue; } // 文件夹位置不动，根目录脚本只在自己的位置里重排
      const fe = n.enabled !== false, own = c.filter === 'all' ? true : c.filter === 'on' ? fe : !fe;
      const kids = orderS(n.scripts.filter(s => keep(s, fe)));
      if (c.filter === 'all' || kids.length || (own && !n.scripts.length)) out.push({ ...n, scripts: kids });
    }
    while (ri < rootS.length) out.push(rootS[ri++]);
    return out;
  }
  const hdl = (id, g) => moveLock || S.drag === false ? null : handle(id, g);
  function vmSet(which, patch) {
    Object.assign(S.vm[which], patch);
    if (S.vmSync && patch.filter) S.vm[which === 'main' ? 'quick' : 'main'].filter = patch.filter;
    save(); paintVm(); render(); renderQuick();
  }
  function paintVm() {
    const c = S.vm.main;
    if (el.vmBtn) { el.vmBtn.textContent = ''; el.vmBtn.append(h('i', { class: 'fa-solid ' + ({ all: 'fa-eye', on: 'fa-toggle-on', off: 'fa-toggle-off' })[c.filter] }), h('span', {}, VM_FILTER.find(x => x[0] === c.filter)[1])); el.vmBtn.classList.toggle('on', c.filter !== 'all'); }
    if (el.vmDir) { el.vmDir.textContent = ''; el.vmDir.append(h('i', { class: 'fa-solid ' + (c.dir === 'desc' ? 'fa-arrow-up-9-1' : 'fa-arrow-down-1-9') }), h('span', {}, c.dir === 'desc' ? '倒序' : '正序')); el.vmDir.title = c.dir === 'desc' ? '倒序（新→旧）' : '正序（旧→新）'; el.vmDir.classList.toggle('on', c.dir === 'desc'); }
    if (el.vmCfg) { el.vmCfg.textContent = ''; el.vmCfg.append(svgI(GEAR), h('span', {}, '视图')); }
  }
  function dlgVm(which) {
    const box = h('div');
    const draw = () => {
      const c = S.vm[which]; box.textContent = '';
      box.append(lbl('显示'), seg(VM_FILTER, c.filter, v => { vmSet(which, { filter: v }); draw(); }),
        lbl('排序'), seg([['native', '原顺序'], ['enabled', '启用在前'], ['disabled', '禁用在前']], c.order, v => { vmSet(which, { order: v }); draw(); }),
        lbl('方向'), seg([['asc', '正序 旧→新'], ['desc', '倒序 新→旧']], c.dir, v => { vmSet(which, { dir: v }); draw(); }),
        h('div', { class: 'scrmgr-meta', style: 'margin-top:8px' }, '筛选「已开启 / 已禁用」时锁定排序。'));
    };
    draw();
    modal(which === 'main' ? '列表视图 · 主面板' : '列表视图 · 快捷面板', box, [{ text: '恢复默认', fn: () => { vmSet(which, VMD()); draw(); return false; } }, { text: '完成', cls: 'pri' }]);
  }

  // —— 快捷面板底部按钮：可自选 ——
  const QB = {
    import: ['导入', () => pickFiles(), 'pri'], undo: ['撤销', () => doUndo()],
    expand: ['展开 / 收起全部', () => toggleAllFolders()],
    pinAll: ['按键常驻', () => { S.qpinAll = !S.qpinAll; save(); _smQuickDomValid = false; if (el.qft) fillQBar(el.qft, S.qbar, true); if (quickOn()) renderQuick(); if (quickConfigPreviewRefresh) quickConfigPreviewRefresh(); }],
    folder: ['新建文件夹', () => dlgFolder(null)], dup: ['重复检测', () => dlgDup()],
    config: ['配置', () => dlgQuickCfg()],
    order: ['导入先后', () => dlgView('导入先后（只读）', 'importD')], sortv: ['排序查看', () => dlgView('排序查看（只读）', 'native')], export: ['导出全部', () => exportAll()],
  };
  function fillQBar(box, keys, live) {
    const ordered = orderedKeys(Object.keys(QB), S.qbarOrder, !!S.qbarSortOn);
    const ks = ordered.filter(k => keys.includes(k) && QB[k]);
    box.style.display = ks.length ? '' : 'none';
    box.classList.toggle('compact', S.qbarFill === false);
    watchFade(box);
    reconcileKeyedBar(
      box, ks,
      k => { const b = h('button', { class: 'scrmgr-b ' + (QB[k][2] || '') + (k === 'pinAll' && S.qpinAll ? ' on' : ''), onclick: live ? () => QB[k][1]() : null }, k === 'expand' && live ? expandLabel() : QB[k][0]); b.dataset.k = k; return b; },
      (n, k) => { if (k === 'expand' && live) { const label = expandLabel(); if (n.textContent !== label) n.textContent = label; } if (k === 'pinAll') n.classList.toggle('on', !!S.qpinAll); }
    );
  }
  function skinPreview(pv, draft, arcMode, swMode = 'follow') {
      const bg = currentBackgroundImage();
      const cfg = draft || {};
      const themeValue = cfg.theme ?? S.theme;
      const mat = cfg.material ?? S.material ?? 'frosted';
      const edgeLight = cfg.edgeLight ?? (S.glassEdge !== false);
      const edgeStyle = cfg.edgeStyle ?? S.glassEdgeStyle ?? 'corner';
      const edgeReflect = edgeStyle === 'diffuse' ? cfg.diffuseReflect ?? S.diffuseReflect : cfg.edgeReflect ?? S.glassEdgeReflect;
      const folderTheme = ['normal', 'tint', 'solid'].includes(cfg.folderRowTheme ?? S.folderRowTheme) ? (cfg.folderRowTheme ?? S.folderRowTheme) : 'tint';
      const folderArcVisible = arcMode === 'on' || (arcMode !== 'off' && (cfg.folderArcVisible ?? (S.folderArcVisible !== false)));
      const folderOpacity = Math.max(0, Math.min(100, Number(cfg.folderRowOpacity ?? S.folderRowOpacity ?? 76)));
      const isPoster = cfg.posterTheme ?? !!S.posterTheme;
      const borders = normBorders(cfg.borders ?? S.borders, cfg.borderMode, cfg.noBorder);
      const noBorder = !anyBorder(borders);
      const effTheme = isPoster ? 'dark' : themeValue;
      const dark = themeIsDark(effTheme);
      const keepTheme = S.theme; S.theme = effTheme; const acc = pickAccent(dark); S.theme = keepTheme;
      pv.className = 'scrmgr-qprev scrmgr-pv' + (mat === 'classic' ? ' classic' : ` ${mat}`) + (isPoster ? ' poster' : '') + (mat !== 'classic' ? ` folder-${isPoster ? 'tint' : folderTheme}` : '') + ` folder-arc-${folderArcVisible ? 'on' : 'off'}` + (swMode === 'on' || (swMode !== 'off' && S.swColor !== false) ? ' sw-color' : '') + (!noBorder && !isPoster && mat !== 'classic' && edgeLight ? ` edge-on ${edgeStyle}` : '') + (!noBorder && !isPoster && mat !== 'classic' && edgeLight && edgeStyle !== 'full' ? ` reflect-${edgeReflect}` : '');
      pv.dataset.material = mat;
      pv.dataset.poster = isPoster ? 'on' : 'off';
      pv.dataset.bdPanel = borders.panel ? 'on' : 'off';
      pv.dataset.bdFolder = borders.folder ? 'on' : 'off';
      pv.dataset.bdRow = borders.row ? 'on' : 'off';
      pv.dataset.bdBtn = borders.btn ? 'on' : 'off';
      pv.dataset.glassEdge = !noBorder && !isPoster && mat !== 'classic' && edgeLight ? 'on' : 'off';
      pv.dataset.glassEdgeStyle = edgeStyle;
      pv.dataset.glassReflect = edgeReflect;
      pv.dataset.folderRowTheme = isPoster ? 'tint' : folderTheme;
      pv.dataset.folderArc = folderArcVisible ? 'on' : 'off';
      pv.style.setProperty('--pbase', isPoster && dark ? '#0f1014' : dark ? '#121215' : '#f6f6f8');
      pv.style.setProperty('--pfg', dark ? '#ececf0' : '#222228');
      pv.style.setProperty('--pacc', hex(acc));
      pv.style.setProperty('--pop', mat === 'classic' ? '100%' : (cfg.glassOpacity ?? S.glassOpacity ?? 82) + '%');
      pv.style.setProperty('--pblur', mat === 'classic' ? '0px' : Math.round((cfg.glassBlur ?? S.glassBlur ?? 14) * .28) + 'px');
      pv.style.setProperty('--pfolder-solid-opacity', folderOpacity + '%');
      pv.style.setProperty('--pfolder-solid-off-opacity', Math.round(folderOpacity * .36) + '%');
      pv.style.backgroundImage = bg || 'none';
  }
  function dlgQuickCfg(from) {
    const pv = h('div', { class: 'scrmgr-qprev' }), list = h('div');
    pv.style.backgroundSize = 'cover'; pv.style.backgroundPosition = 'center';
    const paint = (draft = null) => {
      skinPreview(pv, draft, S.quickArc || 'follow', S.quickSw || 'follow');
      const tabs = h('div', { class: 'scrmgr-tabs' }, [['全局', 1], ['预设', 0], ['角色卡', 0]].map(([t, on]) => h('button', { class: 'scrmgr-tab' + (on ? ' on' : '') }, t)));
      {
        const previewButtons = [];
        if (S.qview.filter) previewButtons.push(h('button', { class: 'scrmgr-qic' }, h('i', { class: 'fa-solid fa-eye' })));
        if (S.qview.dir) previewButtons.push(h('button', { class: 'scrmgr-qic' }, h('i', { class: 'fa-solid fa-arrow-down-1-9' })));
        if (S.qview.gear) previewButtons.push(h('button', { class: 'scrmgr-qic' }, svgI(GEAR)));
        if (previewButtons.length) tabs.append(h('span', { class: 'scrmgr-qvw' }, previewButtons));
      }
      const pvActs = () => h('span', { class: 'scrmgr-qacts' }, [
        h('button', { type: 'button', class: 'scrmgr-ar2', disabled: true, style: qPinned('arrows') ? '' : 'display:none' }, h('i', { class: 'fa-solid fa-arrow-up' })),
        h('button', { type: 'button', class: 'scrmgr-ar2', disabled: true, style: qPinned('arrows') ? '' : 'display:none' }, h('i', { class: 'fa-solid fa-arrow-down' })),
        h('button', { type: 'button', class: 'scrmgr-ar2', disabled: true, style: qPinned('edit') ? '' : 'display:none' }, penI()),
        h('button', { type: 'button', class: 'scrmgr-ar2 dng', disabled: true, style: qPinned('del') ? '' : 'display:none' }, trashI()),
      ]);
      const row = (name, on, sub, folder = false, own = '#E83E8C', upper = '#ffffff', lower = '#159E92') => h('div', { class: 'scrmgr-row scrmgr-pv-row' + (folder ? ' fd' : '') + (sub ? ' sub' : '') + (on ? '' : ' off'), style: folder ? `--scrmgr-row-accent:${own};--scrmgr-reflect-color:${upper};--scrmgr-folder-reflect-accent:${lower};--p-row-accent:${own};--p-upper-accent:${upper};--p-lower-accent:${lower}` : '' }, [folder ? h('span', { class: 'scrmgr-chev' }, folderChevron(true)) : null, folder ? h('i', { class: 'fa-solid fa-folder scrmgr-pv-folder-icon' }) : null, h('div', { class: 'scrmgr-nm' }, h('div', { class: 'n' }, name)), pvActs(), qSwitch(on, true), folder ? h('span', { class: 'scrmgr-folder-arc-layer', 'aria-hidden': 'true' }) : null]);
        const searchPreview = h('div', { class: 'scrmgr-sbox', style: S.qsearch !== false ? '' : 'display:none' }, h('input', { class: 'scrmgr-in', placeholder: '搜索名称…', disabled: true }));
      const next = (h('div', { class: 'scrmgr-win scrmgr-qwin scrmgr-qwin-pv' }, [
        h('div', { class: 'scrmgr-qhd' }, [h('b', {}, [h('i', { class: 'fa-solid fa-bolt', style: 'margin-right:6px;opacity:.8' }), '快捷开关']), h('span', { class: 'scrmgr-sync', style: 'flex:1' }, '✓ 已同步'), h('span', { class: 'scrmgr-qic' }, svgI('M3 11l9-8 9 8M5 9.5V21h14V9.5M10 21v-6h4v6')), h('span', { class: 'scrmgr-qic' }, svgI('M6 6l12 12M18 6L6 18'))]),
          tabs, searchPreview, h('div', { class: 'scrmgr-list' }, [row('示例文件夹（玫红）', true, false, true, '#E83E8C', '#ffffff', '#159E92'), row('示例脚本 A', true, true), row('示例脚本 B', false, true), row('示例文件夹（水鸭绿）', true, false, true, '#159E92', '#E83E8C', '#ffffff'), row('示例脚本 C', true, true)]), h('div', { class: 'scrmgr-qft', 'data-keep': '1' })]));
      if (!pv.firstElementChild) pv.append(next); else morph(pv.firstElementChild, next);
      fillQBar(pv.querySelector('.scrmgr-qft'), S.qbar, false);
    };
    quickConfigPreviewRefresh = paint;
    const draw = () => {
      list.textContent = '';
      list.append(swRow('按钮少时自动铺满', S.qbarFill !== false, v => { S.qbarFill = v; save(); paint(); }));
      list.append(buildSortSection(
        Object.keys(QB).map(k => ({ key: k, label: QB[k][0], active: S.qbar.includes(k) })),
        () => S.qbarSortOn, v => { S.qbarSortOn = v; },
        () => S.qbarOrder, v => { S.qbarOrder = v; },
        () => { if (el.qft) fillQBar(el.qft, S.qbar, true); paint(); }
      ));
      list.append(lbl('底部按钮'));
      Object.keys(QB).forEach(k => list.append(swRow(QB[k][0], S.qbar.includes(k), v => { S.qbar = Object.keys(QB).filter(x => x === k ? v : S.qbar.includes(x)); save(); if (el.qft) fillQBar(el.qft, S.qbar, true); draw(); paint(); })));
      const arcSel = h('select', { class: 'scrmgr-sel', style: 'width:auto', onchange: e => { S.quickArc = e.target.value; save(); applyTheme(); } }, [['follow', '跟随条目'], ['on', '开'], ['off', '关']].map(([v, t]) => h('option', { value: v }, t)));
      arcSel.value = S.quickArc || 'follow';
      const swSel = h('select', { class: 'scrmgr-sel', style: 'width:auto', onchange: e => { S.quickSw = e.target.value; save(); applyTheme(); } }, [['follow', '跟随条目'], ['on', '开'], ['off', '关']].map(([v, t]) => h('option', { value: v }, t)));
      swSel.value = S.quickSw || 'follow';
      list.append(lbl('条目'), h('label', { class: 'scrmgr-pk' }, [h('span', { style: 'flex:1' }, '文件夹色弧'), arcSel]),
        h('label', { class: 'scrmgr-pk' }, [h('span', { style: 'flex:1' }, '开关跟随文件夹颜色'), swSel]),
        swRow('显示上下移动按钮（↑↓）', !!S.qarrows, v => { S.qarrows = v; save(); _smQuickDomValid = false; paint(); if (quickOn()) renderQuick(); }),
        swRow('显示编辑按钮（小铅笔）', !!S.qedit, v => { S.qedit = v; save(); _smQuickDomValid = false; paint(); if (quickOn()) renderQuick(); }),
        swRow('显示删除按钮（垃圾桶）', S.qtrash !== false, v => { S.qtrash = v; save(); _smQuickDomValid = false; paint(); if (quickOn()) renderQuick(); }));
      list.append(lbl('顶部组件 · 可单独显示'),
        swRow('显示搜索栏', S.qsearch !== false, v => { const hadQ = !!qq2; S.qsearch = v; save(); syncQuickSearchVis(); paint(); if (hadQ && !v && quickOn()) renderQuick(); }),
        lbl('标签栏 · 可单独显示'),
        swRow('显示筛选按钮', S.qview.filter, v => { S.qview.filter = v; save(); syncQuickTabs(); paint(); }),
        swRow('显示排序方向按钮', S.qview.dir, v => { S.qview.dir = v; save(); syncQuickTabs(); paint(); }),
        swRow('显示列表视图按钮', S.qview.gear, v => { S.qview.gear = v; save(); syncQuickTabs(); paint(); }),
        h('button', { class: 'scrmgr-b', style: 'width:100%;min-height:40px;margin-top:6px', onclick: () => dlgVm('quick') }, '快捷面板的列表视图 ›'));
    };
    draw(); paint();
    modal('快捷面板配置', [pv, list], [{ text: '恢复默认', fn: () => { S.qbar = ['import', 'undo']; S.qbarSortOn = false; S.qbarOrder = []; S.qbarFill = true; S.quickArc = 'follow'; S.quickSw = 'follow'; S.qtrash = true; S.qarrows = false; S.qedit = false; S.qpinAll = false; S.qsearch = true; S.qview = { filter: true, dir: true, gear: true }; save(); _smQuickDomValid = false; syncQuickSearchVis(); syncQuickTabs(); if (el.qft) fillQBar(el.qft, S.qbar, true); applyTheme(); draw(); paint(); if (quickOn()) renderQuick(); return false; } }, { text: '完成', cls: 'pri' }], { wide: true, onClose: () => { if (quickConfigPreviewRefresh === paint) quickConfigPreviewRefresh = null; syncQuickSearchVis(); syncQuickTabs(); if (el.qft) fillQBar(el.qft, S.qbar, true); if (quickOn() && !_smQuickDomValid) renderQuick(); } });
  }

  // ---------- 构建界面 ----------
  const LIQUID_SVG = 'scrmgr-liquid-defs';
  D.getElementById(LIQUID_SVG)?.remove();
  try {
    const svgNS = 'http://www.w3.org/2000/svg';
    const svgDefs = D.createElementNS(svgNS, 'svg');
    svgDefs.setAttribute('id', LIQUID_SVG);
    svgDefs.setAttribute('aria-hidden', 'true');
    svgDefs.style.cssText = 'position:fixed;width:0;height:0;overflow:hidden;pointer-events:none;opacity:0';
    svgDefs.innerHTML = '<defs><filter id="scrmgr-liquid-refract" x="-10%" y="-10%" width="120%" height="120%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="0.011 0.015" numOctaves="2" seed="7" result="noise"/><feGaussianBlur in="noise" stdDeviation="2.6" result="soft"/><feDisplacementMap in="SourceGraphic" in2="soft" scale="16" xChannelSelector="R" yChannelSelector="G"/></filter></defs>';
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
  const styleTimer = 0;
  let sbxTimer = 0;
  const sbx = searchBox('搜索名称…', v => { q = v; clearTimeout(sbxTimer); sbxTimer = setTimeout(render, v ? 180 : 0); }, 'flex:1;min-width:120px');
  el.rangeBtn = btn('区间全选', toggleRangePick);
  el.theme = btn('外观', dlgAppearance);
  el.ctl = btn('', () => { S.ctl = ({ native: 'capsule', capsule: 'inherit_capsule', inherit_capsule: 'inherit_capsule_accent', inherit_capsule_accent: 'native' })[S.ctl] || 'native'; save(); applyTheme(); });
  el.sync = h('span', { class: 'scrmgr-sync' }, '');
  el.tabs = h('div', { class: 'scrmgr-tabs' }); el.list = h('div', { class: 'scrmgr-list' }); el.sb = h('div', { class: 'scrmgr-sb' });
  const TOOL_ACTIONS = [
    // 核心视图控件复用原 DOM 节点，移动位置不会丢失状态或重复绑定事件。
    ['sticky', '按键常驻', 'fa-thumbtack', null, ''],
    ['filter', '筛选状态（全部 / 已开启 / 已禁用）', 'fa-eye', null, ''],
    ['direction', '排序方向（正序 / 倒序）', 'fa-arrow-down-1-9', null, ''],
    ['viewSettings', '列表视图（齿轮）', 'fa-gear', null, ''],
    ['import', '导入', 'fa-file-import', () => pickFiles(), 'pri'],
    ['select', '全选', 'fa-check-double', () => { matchIds.forEach(i => sel.add(i)); refreshSel(); }],
    ['folder', '新建文件夹', 'fa-folder-plus', () => dlgFolder(null)],
    ['duplicate', '重复检测', 'fa-clone', () => dlgDup()],
    ['organize', '按名称整理', 'fa-arrow-down-a-z', () => dlgSort()],
    ['importOrder', '导入先后', 'fa-clock-rotate-left', () => dlgView('导入先后（只读）', 'importD')],
    ['sortView', '排序查看', 'fa-arrow-down-wide-short', () => dlgView('排序查看（只读）', 'native')],
    ['index', '索引库', 'fa-database', () => dlgIndexCache()],
    ['undo', '撤销', 'fa-rotate-left', () => doUndo()],
    ['expand', '展开 / 收起全部', 'fa-angles-down', () => toggleAllFolders()],
    ['export', '导出全部', 'fa-file-export', () => exportAll()],
  ];
  const toolActionMap = new Map(TOOL_ACTIONS.map(x => [x[0], x]));
  const toolKeys = new Set(toolActionMap.keys());
  S.toolExternal = [...new Set(S.toolExternal.filter(k => toolKeys.has(k)))];
  // 零卡顿静态柔和渐隐：只在尺寸变化时检测是否溢出，不在 scroll 中逐帧改 mask-image。
  function updateFade(box) {
    if (!box || box.clientWidth < 10) return;
    const over = box.scrollWidth - box.clientWidth > 2;
    box.classList.toggle('is-overflow', over);
  }
  function watchFade(box) {
    if (!box || box._fade) return;
    const queue = () => { if (!box._fadeRaf) box._fadeRaf = P.requestAnimationFrame(() => { box._fadeRaf = 0; updateFade(box); }); };
    if (typeof P.ResizeObserver === 'function') { box._fade = new P.ResizeObserver(queue); box._fade.observe(box); }
    queue();
  }
  function applyToolScroll() {
    if (!el.toolRow) return;
    el.toolRow.classList.toggle('nowrap', !!S.toolScroll);
    el.toolRow.classList.toggle('fix', !!S.toolScroll && !!S.toolFix);
    watchFade(el.toolScroll);
  }
  function dlgToolExternal() {
    const list = h('div'), pv = h('div', { class: 'scrmgr-qprev' });
    const paint = () => {
      skinPreview(pv, null, 'follow');
      const clone = el.toolRow.cloneNode(true);
      clone.style.pointerEvents = 'none';
      const row = (name, color, sub) => h('div', { class: 'scrmgr-row scrmgr-pv-row' + (color ? ' fd' : '') + (sub ? ' sub' : ''), style: color ? `--p-row-accent:${color};--scrmgr-row-accent:${color}` : '' }, [
        S.drag === false ? null : h('span', {}, '☰'), color ? h('i', { class: 'fa-solid fa-folder scrmgr-pv-folder-icon' }) : null,
        h('div', { class: 'scrmgr-nm' }, h('div', { class: 'n' }, name)),
        ...[[S.pin?.arrows, '↑'], [S.pin?.arrows, '↓'], [S.pin?.edit, '✎'], [S.pin?.del, '🗑'], [!(S.pin?.arrows && S.pin?.edit && S.pin?.del), '⋯']].filter(x => x[0]).map(x => h('button', { class: 'scrmgr-qic' }, x[1])),
        h('input', { type: 'checkbox', class: 'scrmgr-sw', checked: true, disabled: true }),
        color ? h('span', { class: 'scrmgr-folder-arc-layer', 'aria-hidden': 'true' }) : null,
      ]);
      const next = h('div', { class: 'scrmgr-win scrmgr-qwin-pv scrmgr-pv-main', 'data-keepstyle': '1' }, h('div', { class: 'scrmgr-pvscale', 'data-keepstyle': '1' }, [clone, h('div', { class: 'scrmgr-pvrows' }, [row('示例文件夹（玫红）', '#E83E8C'), row('示例脚本', '', true), row('示例文件夹（水鸭绿）', '#159E92')])]));
      mountScaled(pv, next, realWidth(el.toolRow));
      P.requestAnimationFrame(() => pv.querySelectorAll('.scrmgr-tool-scroll,.scrmgr-qft').forEach(updateFade));
    };
    const draw = () => {
      list.textContent = '';
      list.append(lbl('工具栏排版'));
      list.append(swRow('单行横向滑动', !!S.toolScroll, v => { S.toolScroll = v; save(); applyToolScroll(); paint(); draw(); }));
      if (S.toolScroll) list.append(swRow('固定搜索栏', !!S.toolFix, v => { S.toolFix = v; save(); applyToolScroll(); paint(); }));
      list.append(buildSortSection(
        TOOL_ACTIONS.map(([k, t]) => ({ key: k, label: t, active: S.toolExternal.includes(k) })),
        () => S.toolSortOn, v => { S.toolSortOn = v; },
        () => S.toolOrder, v => { S.toolOrder = v; },
        () => { paintToolButtons(); paint(); updBar(); }
      ));
      list.append(lbl('按钮显隐'));
      TOOL_ACTIONS.forEach(([key, label]) => {
        const outside = S.toolExternal.includes(key);
        list.append(swRow(label, outside, value => {
          const next = new Set(S.toolExternal); value ? next.add(key) : next.delete(key);
          S.toolExternal = [...next]; save(); paintToolButtons(); draw(); paint(); updBar();
        }));
      });
    };
    draw(); paint();
    modal('自定义工具按钮外显', [pv, list], [
      { text: '全部收回', fn: () => { S.toolExternal = []; save(); paintToolButtons(); draw(); paint(); updBar(); return false; } },
      { text: '完成', cls: 'pri' },
    ], { wide: true, tall: true, bodyClass: 'scrmgr-tool-external-scroll' });
  }
  const toolInner = h('div', { class: 'scrmgr-tool' });
  el.toolExternal = h('div', { class: 'scrmgr-tool-external' });
  el.tools = h('div', { class: 'scrmgr-tools' + (S.tools ? ' on' : '') }, [toolInner]);
  el.toolBtn = btn('', () => { S.tools = !S.tools; save(); updTools(); });
  el.toolScroll = h('div', { class: 'scrmgr-tool-scroll' }, [el.toolExternal, el.toolBtn]);
  function updTools() {
    const hasHiddenTools = !!toolInner.childNodes.length;
    el.tools.classList.toggle('on', !!S.tools && hasHiddenTools);
    el.toolBtn.style.display = hasHiddenTools ? '' : 'none';
    el.toolBtn.textContent = S.tools ? '▴ 工具' : '▾ 工具';
    el.toolBtn.classList.toggle('on', !!S.tools && hasHiddenTools);
  }
  function paintToolButtons() {
    toolInner.textContent = ''; el.toolExternal.textContent = '';
    const coreNodes = { sticky: el.expandBtn, filter: el.vmBtn, direction: el.vmDir, viewSettings: el.vmCfg };
    const ordered = orderedKeys(TOOL_ACTIONS.map(x => x[0]), S.toolOrder, !!S.toolSortOn);
    ordered.forEach(key => {
      const entry = toolActionMap.get(key);
      if (!entry) return;
      const [, label, icon, action, cls] = entry;
      const target = S.toolExternal.includes(key) ? el.toolExternal : toolInner;
      const coreNode = coreNodes[key];
      if (coreNode) { coreNode.dataset.k = key; target.append(coreNode); }
      else {
        const b = iconBtn(key === 'expand' ? expandLabel() : label, key === 'expand' ? expandIcon() : icon, action, cls || '');
        b.dataset.k = key;
        target.append(b);
      }
    });
    updTools();
  }
  // 核心控件在下方创建后再统一分配到外显区或折叠工具区。
  el.expandBtn = btn('按键常驻', () => { S.expand = !S.expand; save(); el.expandBtn.classList.toggle('on', S.expand); render(); }, S.expand ? 'on' : '');
  el.vmBtn = h('button', { class: 'scrmgr-b scrmgr-vm-btn', title: '显示：全部 / 已开启 / 已禁用', onclick: () => vmSet('main', { filter: { all: 'on', on: 'off', off: 'all' }[S.vm.main.filter] }) });
  el.vmDir = h('button', { class: 'scrmgr-b scrmgr-vm-btn', onclick: () => vmSet('main', { dir: S.vm.main.dir === 'desc' ? 'asc' : 'desc' }) });
  el.vmCfg = h('button', { class: 'scrmgr-b scrmgr-vm-btn', title: '列表视图', onclick: () => dlgVm('main') });
  paintVm();
  paintToolButtons();
  el.win = h('div', { class: 'scrmgr-win' }, [
    h('div', { class: 'scrmgr-hd' }, [h('b', {}, [h('i', { class: 'fa-solid fa-folder-tree', style: 'margin-right:7px;opacity:.8' }), '脚本管理器']), el.sync, btn('偏好', dlgPrefs), el.theme, h('button', { class: 'scrmgr-i', onclick: close, title: '关闭' }, '×')]),
    el.tabs,
    el.toolRow = h('div', { class: 'scrmgr-tool scrmgr-tool-top' }, [sbx.box, el.toolScroll]),
    el.tools,
    el.list, el.sb,
  ]);
  el.root = h('dialog', { id: ROOT, popover: 'manual', onmousedown: e => { if (e.target === el.root) close(); }, oncancel: e => { e.preventDefault(); if (filePickerActive) { e.stopPropagation(); return; } close(); } }, [el.win]);
  const qsb = searchBox('搜索名称…', v => { qq2 = v; renderQuick(); });
  el.qsearchBox = qsb.box; el.qsearchInput = qsb.inp; el.qsearchClear = qsb.clear;
  el.qsync = h('span', { class: 'scrmgr-sync' }, '');
  el.qtabs = h('div', { class: 'scrmgr-tabs' }); el.qlist = h('div', { class: 'scrmgr-list' });
  el.qwin = h('div', { class: 'scrmgr-win scrmgr-qwin' }, [
    h('div', { class: 'scrmgr-qhd', onpointerdown: dragQuick }, [
      h('b', {}, [h('i', { class: 'fa-solid fa-bolt', style: 'margin-right:6px;opacity:.8' }), '快捷开关']), el.qsync,
      h('button', { class: 'scrmgr-qic', title: '打开脚本管理器主页', onclick: () => { hideQuick(); open(); } }, svgI('M3 11l9-8 9 8M5 9.5V21h14V9.5M10 21v-6h4v6')),
      h('button', { class: 'scrmgr-qic', title: '关闭', onclick: closeQuick }, svgI('M6 6l12 12M18 6L6 18')),
    ]),
    el.qtabs, qsb.box, el.qlist,
    el.qft = h('div', { class: 'scrmgr-qft' }),
  ]);
  // 同主面板：非模态 dialog + manual Popover；外层铺满屏幕但不拦截点击
  el.quick = h('dialog', { id: QUICK, popover: 'manual', oncancel: e => { e.preventDefault(); if (filePickerActive) { e.stopPropagation(); return; } closeQuick(); } }, [el.qwin]);
  syncQuickSearchVis();
  applyListFontSize(fontSize);
  el.list.addEventListener('click', onRowTap);
  el.list.addEventListener('click', e => {
    if (!menuId || !e.target.closest('.scrmgr-row.fd .scrmgr-chev')) return;
    e.stopPropagation(); e.preventDefault(); menuId = ''; closeTrays();
  }, true);
  applyToolScroll();
  el.stuck = h('button', { class: 'scrmgr-stuck', onclick: collapseStuck }); el.stuck.hidden = true; el.win.append(el.stuck);
  let stuckRaf = 0; el.list.addEventListener('scroll', () => { if (!stuckRaf) stuckRaf = P.requestAnimationFrame(() => { stuckRaf = 0; updStuck(); }); }, { passive: true });
  D.body.append(el.root, el.quick);
  const onQuickResize = () => placeQuick();
  P.addEventListener('resize', onQuickResize, { passive: true });

  try {
    const menu = D.getElementById('extensionsMenu');
    if (menu) menu.append(h('div', { id: WAND, class: 'list-group-item flex-container flexGap5 interactable', tabindex: '0', title: '批量管理酒馆助手脚本', onclick: () => { try { menu.style.display = 'none'; } catch {} open(); } }, [h('div', { class: 'fa-solid fa-folder-tree extensionsMenuExtensionButton' }), h('span', {}, '脚本管理器')]));
  } catch {}
  injectBall();
  const onSwitched = () => setTimeout(() => { updateQuickReplyButton(ballCfg().entries.quick); if (el.root.classList.contains('on') || quickOn()) { load(); renderTabs(); render(); } }, 300);
  ['CHAT_CHANGED', 'OAI_PRESET_CHANGED_AFTER'].forEach(n => { try { eventOn(tavern_events[n], onSwitched); } catch {} });
  const tmCleanup = () => {
    try { bDragCleanup && bDragCleanup(); bCancelSleep && bCancelSleep(); bResize && P.removeEventListener('resize', bResize); } catch {}
    P.removeEventListener('resize', onQuickResize);
    try { deviceScheme?.removeEventListener ? deviceScheme.removeEventListener('change', onDeviceSchemeChange) : deviceScheme?.removeListener?.(onDeviceSchemeChange); } catch {}
    _stopQrAll();
    _syncQrAssistantApi(false);
    try { D.getElementById(QR_GRP_ID)?.remove(); } catch {}
    try { styleWatch.disconnect(); clearTimeout(sbxTimer); } catch {}
    appearancePreviewRefresh = null; highlightPreviewRefresh = null;
    activeFilePickerCleanup?.(); activeFilePickerCleanup = null; filePickerActive = false; activeFilePickerInput = null;
    [ROOT, STY, WAND, BALL, QUICK, 'scrmgr-liquid-defs', QR_BTN_ID].forEach(i => D.getElementById(i)?.remove()); ballEl = null;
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
      if (prefs.accordion) { const first = Object.keys(S.open).find(k => S.open[k]); S.open = first ? { [first]: true } : {}; }
      needRender = true; changed = true;
    }
    if (typeof prefs.btnDrag === 'boolean' && (S.btnDrag !== false) !== prefs.btnDrag) { S.btnDrag = prefs.btnDrag; changed = true; }
    if (!changed) return;
    save();
    if (needTheme) applyTheme();
    if (needStuck) updStuck();
    if (needRender) laterRender();
  }
  window.__stmgr_sm = {
    applySharedPrefs,
    open,
    close,
    openQuick,
    closeQuick,
    placeQuick,
    isOpen: () => el.root.classList.contains('on') && !el.root.classList.contains('stmgr-overlay-only'),
    isQuickOpen: () => quickOn(),
    getBallEl: () => ballEl,
    getBallCfg: () => ballCfg(),
    setBallCfg: p => { setBall(p); if (ballEl) applyBallLook(ballEl); },
    openBallSettings: (forRegex = false) => { try { openModalOverlay(dlgBall, forRegex); } catch {} },
    openAppearance: (forRegex = false) => { try { openModalOverlay(dlgAppearance, forRegex); } catch {} },
    getAppearanceState: () => getAppearanceSnapshot(),
    getBackgroundImage: () => { try { return currentBackgroundImage(); } catch { return ''; } },
    injectBall,
    applyBallLook,
    syncQuickEntry: (forceOn) => { try { const extOn = !window.__stmgr_coord || window.__stmgr_coord.isEnabled(); updateQuickReplyButton(typeof forceOn === 'boolean' ? forceOn : (extOn && ballCfg().entries.quick)); } catch {} },
    wakeBall: () => ballWake(),
    reliftBall: () => reliftBall(),
    getRoot: () => el.root,
    getQuick: () => el.quick,
  };
  P.__scrmgr_cleanup = tmCleanup;
  // pagehide 可能来自系统文件选择器、边缘返回或页面进入缓存；这里只提交待保存数据，不主动销毁面板。
  // 真正重新执行脚本时，顶部旧实例清理逻辑会回收旧 DOM / 监听器。
  window.addEventListener('pagehide', () => { flush(); });
  window.addEventListener('pageshow', () => { try { keepStyle(); } catch {} });
  if (Date.now() - jget(K.re, 0) < 20000) { jdel(K.re); const v = jget(K.rv, 'main'); if (v === 'quick') openQuick(); else if (v === 'main') open(); }
  console.log('[脚本管理器] v2.66.19（整合版 v3.5.44）已加载');
})();
