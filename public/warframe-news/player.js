/* Warframe 情报站专用音乐播放器（只在本栏目内）。
   歌单：public/warframe-news/music/playlist.json（专辑 -> 曲目），音频文件由 Soy 上传到仓库
   public/warframe-news/music/<专辑文件夹>/ 下。
   续播：上次曲目、进度、播放模式、音量、队列存 localStorage；
   重新进入情报站时恢复，浏览器禁止自动播放时在首次点击后继续。 */
(function () {
  const LS = 'soys-wf-music-v1';
  const POS_LS = 'soys-wf-music-pos-v1';
  const POS_SCOPE = location.origin + location.pathname + '|' + (localStorage.getItem('soys-wf-music-device-v1') || '');
  const BASE = (() => {
    try { const cs = document.currentScript; if (cs && cs.src) return new URL('./', cs.src).href; } catch (e) {}
    return new URL('./', location.href).href;
  })();
  const modes = [['seq', '顺序'], ['shuffle', '随机'], ['repeat-all', '循环'], ['repeat-one', '单曲']];
  const modeIds = modes.map(m => m[0]);
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const fmt = s => isFinite(s) ? Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0') : '0:00';
  const isHttp = s => /^https?:\/\//i.test(s);
  const resolveSrc = s => {
    const v = String(s || '').trim();
    if (!v) return '';
    if (isHttp(v)) return v;
    if (v.startsWith('/')) return new URL(v, location.origin).href;
    return new URL(v.replace(/^\.?\//, ''), BASE).href;
  };

  function loadSaved() {
    try {
      const raw = localStorage.getItem(LS);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
    } catch (e) { return {}; }
  }
  const savedRaw = loadSaved();
  let albums = [];
  let queue = Array.isArray(savedRaw.queue)
    ? savedRaw.queue.filter(t => t && !t.local && typeof t.title === 'string' && typeof t.src === 'string' && t.src).map(t => ({
        title: t.title,
        artist: typeof t.artist === 'string' ? t.artist : '',
        album: typeof t.album === 'string' ? t.album : '',
        src: resolveSrc(t.src),
      }))
    : [];
  let idx = Number.isInteger(savedRaw.idx) && savedRaw.idx >= 0 && savedRaw.idx < queue.length ? savedRaw.idx : -1;
  let mode = modeIds.includes(savedRaw.mode) ? savedRaw.mode : 'seq';
  const local = {
    hidden: Array.isArray(savedRaw.local?.hidden) ? savedRaw.local.hidden.filter(x => typeof x === 'string') : [],
  };
  let desiredPosition = Number.isFinite(savedRaw.position) && savedRaw.position > 0 ? savedRaw.position : 0;
  let wantResume = !!savedRaw.wasPlaying && idx >= 0;
  let saved = {};
  let userInteracted = false;
  let playlistFailed = false;
  let playlistLoaded = false;
  let pendingPlay = null;

  const audio = new Audio();
  audio.preload = 'metadata';
  const rawVol = savedRaw.volume;
  const parsedVol = (typeof rawVol === 'number' || (typeof rawVol === 'string' && rawVol.trim() !== '')) ? Number(rawVol) : NaN;
  audio.volume = Number.isFinite(parsedVol) ? Math.min(1, Math.max(0, parsedVol)) : .8;

  const bar = document.createElement('div');
  bar.id = 'wf-player';
  bar.innerHTML = `<div class="wf-pl-grip" id="wf-grip" title="拖动小组件" aria-label="拖动播放器"><span class="wf-pl-grip-dots" aria-hidden="true">⋮⋮</span></div>
  <div class="wf-pl-head">
    <div class="wf-pl-cover" id="wf-cover" aria-hidden="true">♪</div>
    <div id="wf-now" class="wf-pl-now">♪ 未播放<small>点「歌单」选歌，边看报纸边听</small></div>
    <button id="wf-collapse" class="wf-pl-icon" type="button" title="收起小组件" aria-label="收起播放器" aria-expanded="true" aria-controls="wf-pl-body">⌄</button>
  </div>
  <div class="wf-pl-body" id="wf-pl-body">
    <div class="wf-pl-progress"><input id="wf-seek" type="range" min="0" max="100" value="0" aria-label="播放进度"><span id="wf-time">0:00 / 0:00</span></div>
    <div class="wf-pl-controls">
      <button id="wf-mode" type="button" title="播放模式" aria-label="播放模式">顺序</button>
      <button id="wf-prev" type="button" title="上一首" aria-label="上一首">⏮</button>
      <button id="wf-play" class="wf-pl-play" type="button" title="播放/暂停" aria-label="播放">▶</button>
      <button id="wf-next" type="button" title="下一首" aria-label="下一首">⏭</button>
      <button id="wf-list" type="button" title="歌单" aria-label="打开歌单" aria-expanded="false" aria-controls="wf-panel">歌单</button>
    </div>
    <div class="wf-pl-extra">
      <label class="wf-pl-vol" title="音量"><span aria-hidden="true">♪</span><input id="wf-vol" type="range" min="0" max="100" value="${Math.round(audio.volume * 100)}" title="音量" aria-label="音量"></label>
      <button id="wf-reset" class="wf-pl-reset" type="button" title="复位位置" aria-label="复位播放器位置">复位位置</button>
      <button id="wf-retry" type="button" title="重试歌单" aria-label="重试歌单" class="hidden">重试</button>
    </div>
  </div>`;
  document.body.appendChild(bar);
  const panel = document.createElement('div');
  panel.id = 'wf-panel';
  panel.className = 'hidden';
  panel.setAttribute('role', 'region');
  panel.setAttribute('aria-label', '歌单');
  panel.setAttribute('aria-hidden', 'true');
  document.body.appendChild(panel);
  const $ = id => document.getElementById(id);
  const MARGIN = 12;
  const TOP_LIMIT = 180; // 不遮挡顶部导航与头条区
  let savedPos = (() => {
    try {
      const raw = localStorage.getItem(POS_LS);
      if (!raw) return null;
      const p = JSON.parse(raw);
      if (!p || p.scope !== POS_SCOPE || !Number.isFinite(p.x) || !Number.isFinite(p.y)) return null;
      return { x: p.x, y: p.y };
    } catch (e) { return null; }
  })();
  function clampPos(x, y) {
    const w = bar.offsetWidth || 300, h = bar.offsetHeight || 120;
    const maxX = Math.max(MARGIN, window.innerWidth - w - MARGIN);
    const maxY = Math.max(TOP_LIMIT, window.innerHeight - h - MARGIN);
    return { x: Math.min(maxX, Math.max(MARGIN, x)), y: Math.min(maxY, Math.max(TOP_LIMIT, y)) };
  }
  function defaultPos() {
    const w = bar.offsetWidth || 300, h = bar.offsetHeight || 120;
    return clampPos(window.innerWidth - w - MARGIN, window.innerHeight - h - MARGIN);
  }
  function placeWidget(pos) {
    const p = clampPos(pos.x, pos.y);
    bar.style.left = p.x + 'px';
    bar.style.top = p.y + 'px';
    bar.style.bottom = 'auto';
    bar.style.right = 'auto';
    return p;
  }
  function positionPanel() {
    const r = bar.getBoundingClientRect();
    const w = Math.min(304, window.innerWidth - 24);
    const h = Math.max(panel.offsetHeight || 0, Math.min(window.innerHeight * 0.58, 360));
    const left = clampPos(r.left, Math.min(r.top, window.innerHeight - 40)).x;
    const top = r.top - 8 - h;
    const above = top >= MARGIN;
    panel.style.left = (above ? left : clampPos(window.innerWidth - w - MARGIN, r.bottom + 8).x) + 'px';
    panel.style.top = (above ? Math.max(TOP_LIMIT, top) : Math.min(window.innerHeight - h - MARGIN, r.bottom + 8)) + 'px';
    panel.style.bottom = 'auto';
    panel.style.right = 'auto';
  }
  placeWidget(savedPos || defaultPos());
  positionPanel();
  window.addEventListener('resize', () => { placeWidget(savedPos || defaultPos()); positionPanel(); });

  // 拖动：只把位置写入当前浏览器 localStorage，并带同源 + 本机标记校验。
  let drag = null;
  const grip = $('wf-grip');
  grip.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    const r = bar.getBoundingClientRect();
    drag = { id: e.pointerId, dx: e.clientX - r.left, dy: e.clientY - r.top };
    grip.setPointerCapture(e.pointerId);
    bar.classList.add('dragging');
    e.preventDefault();
  });
  grip.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    placeWidget({ x: e.clientX - drag.dx, y: e.clientY - drag.dy });
  });
  function endDrag(e) {
    if (!drag || e.pointerId !== drag.id) return;
    const p = placeWidget({ x: e.clientX - drag.dx, y: e.clientY - drag.dy });
    drag = null;
    bar.classList.remove('dragging');
    savedPos = p;
    try { localStorage.setItem(POS_LS, JSON.stringify({ x: p.x, y: p.y, scope: POS_SCOPE })); } catch (err) {}
  }
  grip.addEventListener('pointerup', endDrag);
  grip.addEventListener('pointercancel', endDrag);
  $('wf-reset').onclick = () => {
    savedPos = null;
    try { localStorage.removeItem(POS_LS); } catch (err) {}
    placeWidget(defaultPos());
  };
  $('wf-collapse').onclick = () => {
    const collapsed = bar.classList.toggle('collapsed');
    $('wf-collapse').setAttribute('aria-expanded', String(!collapsed));
    $('wf-collapse').setAttribute('aria-label', collapsed ? '展开播放器' : '收起播放器');
    $('wf-collapse').textContent = collapsed ? '⌃' : '⌄';
    placeWidget(savedPos || defaultPos());
    positionPanel();
  };

  function setPlayButton(playing) {
    const btn = $('wf-play');
    if (!btn) return;
    btn.textContent = playing ? '⏸' : '▶';
    btn.setAttribute('aria-label', playing ? '暂停' : '播放');
  }
  function modeLabel() {
    const item = modes.find(m => m[0] === mode) || modes[0];
    $('wf-mode').textContent = item[1];
    $('wf-mode').classList.toggle('on', mode !== 'seq');
  }
  modeLabel();

  function resetProgressUi() {
    $('wf-seek').value = 0;
    $('wf-time').textContent = '0:00 / 0:00';
  }
  function persist() {
    const pos = Number.isFinite(audio.currentTime) && audio.currentTime > 0 ? audio.currentTime : desiredPosition;
    saved = { queue, idx, mode, volume: audio.volume, local, position: pos, wasPlaying: !audio.paused && !!audio.src };
    try { localStorage.setItem(LS, JSON.stringify(saved)); } catch (e) {}
  }
  function allTracks() {
    const list = [];
    albums.forEach(a => (a.tracks || []).forEach(t => {
      const key = a.name + '/' + t.title;
      if (!local.hidden.includes(key)) {
        const file = String(t.file || '').replace(/^\.?\//, '');
        list.push({ title: t.title, artist: t.artist || a.artist || '', album: a.name, src: resolveSrc('music/' + file) });
      }
    }));
    return list;
  }
  function mergeTracks(...groups) {
    const out = [];
    const seen = new Set();
    for (const group of groups) {
      for (const t of group || []) {
        const key = [t.src, t.title, t.album].join('|');
        if (seen.has(key)) continue;
        seen.add(key);
        out.push(t);
      }
    }
    return out;
  }
  function showNow(prefix) {
    const t = queue[idx];
    if (!t) {
      $('wf-now').innerHTML = '♪ 未播放<small>点「歌单」选歌，边看报纸边听</small>';
      return;
    }
    $('wf-now').innerHTML = '♪ ' + (prefix || '') + esc(t.title) + '<small>' + esc((t.artist ? t.artist + ' · ' : '') + t.album) + '</small>';
  }
  function showPlaybackError(prefix) {
    const t = queue[idx];
    if (!t) { $('wf-now').innerHTML = '⚠️ 音频加载失败'; return; }
    $('wf-now').innerHTML = '⚠️ ' + (prefix || '无法播放：') + esc(t.title) + '<small>' + esc((t.artist ? t.artist + ' · ' : '') + t.album) + '</small>';
  }
  function showPlaylistFailureNote() {
    const now = $('wf-now');
    if (!now) return;
    const t = queue[idx];
    if (t) {
      now.innerHTML = '♪ ' + esc(t.title) + '<small>歌单加载失败，已保留上次队列</small>';
    } else {
      now.innerHTML = '⚠️ 歌单加载失败，请刷新重试<small>点「歌单」查看说明或点「重试」</small>';
    }
  }

  let playToken = 0;
  let trackToken = 0;
  let seekHandler = null;
  let pendingResume = null;
  let restorePending = false;
  function clearSeekHandler() {
    if (seekHandler) { audio.removeEventListener('loadedmetadata', seekHandler); seekHandler = null; }
  }
  function cancelPendingResume() {
    if (pendingResume) { document.removeEventListener('pointerdown', pendingResume); pendingResume = null; }
  }
  function handlePlayError(err, token) {
    if (token !== undefined && token !== playToken) return;
    restorePending = false;
    cancelPendingResume();
    if (err && err.name === 'NotAllowedError') {
      setPlayButton(false);
      showNow('点播放继续：');
    } else {
      desiredPosition = 0;
      resetProgressUi();
      try { audio.pause(); } catch (e) {}
      setPlayButton(false);
      showPlaybackError('无法播放：');
    }
  }
  function startPlayback() {
    userInteracted = true;
    restorePending = false;
    const token = ++playToken;
    if (audio.error) {
      try { audio.load(); } catch (e) {}
    }
    const p = audio.play();
    if (p && typeof p.then === 'function') {
      p.then(() => {
        if (token !== playToken) return;
        setPlayButton(true);
        showNow();
      }).catch(err => {
        if (token !== playToken) return;
        handlePlayError(err, token);
      });
    }
    return token;
  }
  function playAt(i, position) {
    if (!queue.length) return;
    userInteracted = true;
    const len = queue.length;
    idx = ((Math.trunc(i) % len) + len) % len;
    const t = queue[idx];
    const token = ++playToken;
    const tToken = ++trackToken;
    restorePending = false;
    clearSeekHandler();
    cancelPendingResume();
    desiredPosition = Number.isFinite(position) && position > 0 ? position : 0;
    resetProgressUi();
    audio.src = t.src;
    if (desiredPosition > 0) {
      seekHandler = function h() {
        if (tToken !== trackToken) return;
        clearSeekHandler();
        const dur = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 0;
        const pos = dur ? Math.min(desiredPosition, Math.max(0, dur - 0.25)) : desiredPosition;
        try { audio.currentTime = pos; } catch (e) {}
        desiredPosition = pos;
        $('wf-time').textContent = fmt(audio.currentTime) + ' / ' + fmt(audio.duration);
        if (audio.duration && Number.isFinite(audio.duration)) $('wf-seek').value = audio.currentTime / audio.duration * 100;
      };
      audio.addEventListener('loadedmetadata', seekHandler);
    }
    showNow();
    persist();
    renderPanel();
    const p = audio.play();
    if (p && typeof p.then === 'function') {
      p.then(() => {
        if (token !== playToken) return;
        setPlayButton(true);
        showNow();
      }).catch(err => {
        if (token !== playToken) return;
        handlePlayError(err, token);
      });
    }
  }
  function next(auto) {
    if (!queue.length) return;
    if (auto && mode === 'repeat-one') { playAt(idx); return; }
    if (mode === 'shuffle') { playAt(Math.floor(Math.random() * queue.length)); return; }
    if (auto && mode === 'seq' && idx >= queue.length - 1) {
      setPlayButton(false);
      persist();
      return;
    }
    playAt(idx + 1);
  }
  $('wf-play').onclick = () => {
    cancelPendingResume();
    if (!audio.src || idx < 0) {
      if (!queue.length) queue = allTracks();
      if (!queue.length) {
        if (!playlistLoaded) pendingPlay = 'play';
        return;
      }
      playAt(idx >= 0 ? idx : 0, desiredPosition);
      return;
    }
    if (audio.paused || restorePending || audio.error) {
      startPlayback();
    } else {
      userInteracted = true;
      ++playToken;
      restorePending = false;
      audio.pause();
      setPlayButton(false);
      persist();
    }
  };
  $('wf-next').onclick = () => {
    if (!queue.length) {
      if (!playlistLoaded) pendingPlay = 'next';
      return;
    }
    next(false);
  };
  $('wf-prev').onclick = () => {
    if (!queue.length) {
      if (!playlistLoaded) pendingPlay = 'prev';
      return;
    }
    playAt(idx < 0 ? queue.length - 1 : idx - 1);
  };
  $('wf-mode').onclick = () => {
    mode = modes[(modes.findIndex(m => m[0] === mode) + 1) % modes.length][0];
    modeLabel();
    persist();
  };
  $('wf-vol').oninput = e => { audio.volume = Math.min(1, Math.max(0, Number(e.target.value) / 100)); persist(); };
  $('wf-seek').oninput = e => {
    if (!audio.duration || !Number.isFinite(audio.duration)) return;
    const pos = Number(e.target.value) / 100 * audio.duration;
    try { audio.currentTime = pos; } catch (err) {}
    desiredPosition = pos;
  };
  let lastSave = 0;
  audio.ontimeupdate = () => {
    if (audio.duration && Number.isFinite(audio.duration)) $('wf-seek').value = audio.currentTime / audio.duration * 100;
    $('wf-time').textContent = fmt(audio.currentTime) + ' / ' + fmt(audio.duration);
    if (Number.isFinite(audio.currentTime) && audio.currentTime > 0) desiredPosition = audio.currentTime;
    if (Date.now() - lastSave > 3000) { lastSave = Date.now(); persist(); }
  };
  audio.onended = () => next(true);
  audio.onpause = () => { setPlayButton(false); persist(); };
  audio.onplay = () => setPlayButton(true);
  audio.addEventListener('error', () => {
    if (!audio.src) return;
    restorePending = false;
    clearSeekHandler();
    cancelPendingResume();
    desiredPosition = 0;
    resetProgressUi();
    try { audio.pause(); } catch (e) {}
    setPlayButton(false);
    showPlaybackError('无法播放：');
  });
  window.addEventListener('beforeunload', persist);
  document.addEventListener('visibilitychange', () => { if (document.hidden) persist(); });

  function reconcileQueue() {
    const visible = allTracks();
    const oldCurrent = idx >= 0 ? queue[idx] : null;
    if (!visible.length) { queue = []; idx = -1; return; }
    const filtered = queue.filter(t => visible.some(v => v.src === t.src && v.title === t.title && v.album === t.album));
    if (!filtered.length) { queue = visible; idx = -1; return; }
    queue = filtered;
    if (oldCurrent) {
      const ni = queue.findIndex(t => t.src === oldCurrent.src && t.title === oldCurrent.title && t.album === oldCurrent.album);
      idx = ni >= 0 ? ni : -1;
    }
    if (idx >= queue.length) idx = -1;
  }

  function restore() {
    if (idx < 0 || !queue[idx]) return;
    setPlayButton(false);
    const t = queue[idx];
    const restorePos = Number.isFinite(savedRaw.position) && savedRaw.position > 0 ? savedRaw.position : 0;
    const tToken = ++trackToken;
    const token = ++playToken;
    clearSeekHandler();
    cancelPendingResume();
    desiredPosition = restorePos;
    audio.src = t.src;
    let metaApplied = false;
    seekHandler = function h() {
      if (metaApplied || tToken !== trackToken) return;
      metaApplied = true;
      clearSeekHandler();
      const dur = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 0;
      const pos = dur ? Math.min(restorePos, Math.max(0, dur - 0.25)) : restorePos;
      if (pos > 0) { try { audio.currentTime = pos; } catch (e) {} }
      desiredPosition = pos;
      $('wf-time').textContent = fmt(audio.currentTime) + ' / ' + fmt(audio.duration);
      if (audio.duration && Number.isFinite(audio.duration)) $('wf-seek').value = audio.currentTime / audio.duration * 100;
      if (wantResume && !userInteracted && token === playToken) {
        restorePending = true;
        const p = audio.play();
        if (p && typeof p.then === 'function') {
          p.then(() => {
            if (token !== playToken) return;
            restorePending = false;
            setPlayButton(true);
            showNow();
          }).catch(err => {
            if (token !== playToken) return;
            restorePending = false;
            setPlayButton(false);
            if (err && err.name === 'NotAllowedError') {
              showNow('点任意处继续：');
              pendingResume = (e) => {
                if (e && e.target && e.target.closest && e.target.closest('#wf-play')) { cancelPendingResume(); return; }
                cancelPendingResume();
                startPlayback();
              };
              document.addEventListener('pointerdown', pendingResume);
            } else {
              desiredPosition = 0;
              resetProgressUi();
              try { audio.pause(); } catch (e) {}
              showPlaybackError('无法播放：');
            }
          });
        }
      }
    };
    audio.addEventListener('loadedmetadata', seekHandler);
    showNow(wantResume ? '上次听到：' : '');
    if (audio.readyState >= 1) seekHandler();
  }

  function stopPlaybackForLibraryChange() {
    ++playToken;
    ++trackToken;
    restorePending = false;
    clearSeekHandler();
    cancelPendingResume();
    audio.pause();
    try { audio.removeAttribute('src'); audio.load(); } catch (e) {}
    setPlayButton(false);
    desiredPosition = 0;
    resetProgressUi();
    showNow();
  }

  function syncQueueAfterLibraryChange() {
    userInteracted = true;
    const visible = allTracks();
    if (!visible.length) {
      queue = [];
      idx = -1;
      stopPlaybackForLibraryChange();
      persist();
      renderPanel();
      return;
    }
    const sameTrack = (a, b) => a && b && a.src === b.src && a.title === b.title && a.album === b.album;
    const current = idx >= 0 ? queue[idx] : null;
    const filtered = queue.filter(t => visible.some(v => sameTrack(t, v)));
    if (current) {
      const ni = filtered.findIndex(t => sameTrack(t, current));
      if (ni >= 0) {
        queue = filtered;
        idx = ni;
        persist();
        renderPanel();
        return;
      }
      queue = filtered.length ? filtered : visible;
      idx = -1;
      stopPlaybackForLibraryChange();
      persist();
      renderPanel();
      return;
    }
    queue = filtered.length ? filtered : visible;
    idx = -1;
    persist();
    renderPanel();
  }

  function renderPanel() {
    try {
      const active = document.activeElement;
      let focusKey = null;
      if (active && panel.contains(active)) {
        if (active.classList && active.classList.contains('track-play')) {
          focusKey = active.dataset && active.dataset.queueIndex !== undefined
            ? { type: 'queue', index: active.dataset.queueIndex }
            : { type: 'track', title: active.dataset.title, album: active.dataset.albumName };
        } else if (active.dataset && active.dataset.hide) {
          focusKey = { type: 'hide', key: active.dataset.hide };
        } else if (active.dataset && active.dataset.album !== undefined) {
          focusKey = { type: 'album', album: active.dataset.album };
        } else if (active.id) {
          focusKey = { type: 'id', id: active.id };
        }
      }
      const visible = allTracks();
      const fallbackTracks = (playlistFailed || userInteracted)
        ? queue.map((t, i) => ({ t, i })).filter(({ t }) => !visible.some(v => v.src === t.src && v.title === t.title && v.album === t.album))
        : [];
      const total = visible.length + fallbackTracks.length;
      let html = '<h2>♪ 情报站歌单</h2><p class="sub">边看报纸边听；记住上次进度，下次进来接着听。</p>'
        + '<div class="toolbar"><button id="wf-all" type="button">▶ 播放全部</button><button id="wf-shuffle" type="button">🔀 随机播放全部</button><button id="wf-retry-panel" type="button">重试歌单</button>'
        + (local.hidden.length ? '<button id="wf-unhide" type="button">恢复隐藏曲目</button>' : '') + '</div>';
      if (playlistFailed) {
        html += '<p><b>歌单加载失败。</b>可点「重试歌单」获取最新歌单。' + (queue.length ? '当前显示上次保存队列。' : '') + '</p>';
      }
      if (!total && !playlistFailed) {
        html += '<p><b>还没有歌。</b>把音频上传到仓库 <code>public/warframe-news/music/</code> 下按专辑建文件夹，再编辑 <code>public/warframe-news/music/playlist.json</code> 登记：</p>'
          + '<pre>{"albums":[{"name":"Tau 原声带","artist":"Warframe","tracks":[\n {"title":"Lifeline","file":"tau-ost/lifeline.mp3"}\n]}]}</pre>';
      }
      albums.forEach(a => {
        const tracks = (a.tracks || []).filter(t => !local.hidden.includes(a.name + '/' + t.title));
        if (!tracks.length) return;
        html += '<div class="album"><h3>' + esc(a.name) + '</h3>' + (a.artist ? '<div class="artist">' + esc(a.artist) + '</div>' : '')
          + '<p><button type="button" data-album="' + esc(a.name) + '">▶ 播放这张专辑</button></p>'
          + tracks.map((t, i) => {
            const playing = idx >= 0 && queue[idx] && queue[idx].title === t.title && queue[idx].album === a.name;
            return '<div class="track' + (playing ? ' playing' : '') + '"><button type="button" class="track-play" data-title="' + esc(t.title) + '" data-album-name="' + esc(a.name) + '"><span>' + (i + 1) + '</span><span class="t">' + esc(t.title) + (t.artist ? ' <small>' + esc(t.artist) + '</small>' : '') + '</span></button><button type="button" class="del" data-hide="' + esc(a.name + '/' + t.title) + '">隐藏</button></div>';
          }).join('') + '</div>';
      });
      if (fallbackTracks.length) {
        const fallbackTitle = playlistFailed ? '上次播放队列' : '当前播放队列';
        const fallbackNote = playlistFailed ? '歌单加载失败，以下为上次保存的队列' : '当前队列与最新歌单不一致，保留正在播放的曲目';
        html += '<div class="album"><h3>' + fallbackTitle + '</h3><div class="artist">' + fallbackNote + '</div>'
          + fallbackTracks.map(({ t, i }) => {
              const playing = !audio.paused && idx >= 0 && i === idx;
              return '<div class="track' + (playing ? ' playing' : '') + '"><button type="button" class="track-play" data-queue-index="' + i + '"><span>' + (i + 1) + '</span><span class="t">' + esc(t.title) + (t.artist ? ' <small>' + esc(t.artist) + '</small>' : '') + '</span></button></div>';
            }).join('') + '</div>';
      }
      panel.innerHTML = html;
      panel.querySelector('#wf-all').onclick = () => {
        const tracks = mergeTracks(playlistFailed ? queue : [], allTracks());
        if (tracks.length) queue = tracks;
        if (!queue.length) return;
        mode = 'seq';
        modeLabel();
        playAt(0);
      };
      panel.querySelector('#wf-shuffle').onclick = () => {
        const tracks = mergeTracks(playlistFailed ? queue : [], allTracks());
        if (tracks.length) queue = tracks;
        if (!queue.length) return;
        mode = 'shuffle';
        modeLabel();
        playAt(Math.floor(Math.random() * queue.length));
      };
      const retryPlaylist = () => {
        panel.querySelector('#wf-retry-panel')?.setAttribute('disabled', 'disabled');
        $('wf-retry')?.classList.add('hidden');
        loadPlaylist();
      };
      panel.querySelector('#wf-retry-panel').onclick = retryPlaylist;
      panel.querySelector('#wf-retry-panel').disabled = !playlistFailed;
      panel.querySelector('#wf-retry-panel').style.display = playlistFailed ? '' : 'none';
      panel.querySelectorAll('[data-album]').forEach(b => b.onclick = () => {
        queue = allTracks().filter(t => t.album === b.dataset.album);
        if (!queue.length) return;
        mode = 'seq';
        modeLabel();
        playAt(0);
      });
      panel.querySelectorAll('.track-play').forEach(btn => {
        btn.onclick = () => {
          if (btn.dataset.queueIndex !== undefined) {
            const qi = Number(btn.dataset.queueIndex);
            if (Number.isInteger(qi) && qi >= 0 && qi < queue.length) playAt(qi);
            return;
          }
          queue = allTracks();
          const i = queue.findIndex(t => t.title === btn.dataset.title && t.album === btn.dataset.albumName);
          if (i < 0) return;
          playAt(i);
        };
      });
      panel.querySelectorAll('[data-hide]').forEach(b => b.onclick = () => {
        const key = b.dataset.hide;
        if (!local.hidden.includes(key)) local.hidden.push(key);
        syncQueueAfterLibraryChange();
      });
      panel.querySelector('#wf-unhide')?.addEventListener('click', () => {
        local.hidden = [];
        if (!queue.length) { queue = allTracks(); idx = -1; }
        persist();
        renderPanel();
      });
      if (focusKey) {
        let target = null;
        if (focusKey.type === 'track') {
          target = [...panel.querySelectorAll('.track-play')].find(b => b.dataset.title === focusKey.title && b.dataset.albumName === focusKey.album) || null;
        } else if (focusKey.type === 'queue') {
          target = panel.querySelector('[data-queue-index="' + focusKey.index + '"]');
        } else if (focusKey.type === 'hide') {
          target = [...panel.querySelectorAll('[data-hide]')].find(b => b.dataset.hide === focusKey.key) || null;
        } else if (focusKey.type === 'album') {
          target = [...panel.querySelectorAll('[data-album]')].find(b => b.dataset.album === focusKey.album) || null;
        } else if (focusKey.type === 'id') {
          target = panel.querySelector('#' + focusKey.id);
        }
        if (!target) target = panel.querySelector('#wf-unhide') || $('wf-list');
        if (target) target.focus({ preventScroll: true });
      }
    } catch (err) {
      panel.innerHTML = '<h2>♪ 情报站歌单</h2><p>歌单渲染失败，请刷新页面重试。</p>';
    }
  }
  function setPanelOpen(open) {
    panel.classList.toggle('hidden', !open);
    panel.setAttribute('aria-hidden', String(!open));
    $('wf-list').setAttribute('aria-expanded', String(open));
    $('wf-list').setAttribute('aria-label', open ? '关闭歌单' : '打开歌单');
    if (open) {
      renderPanel();
      positionPanel();
    }
  }
  $('wf-list').onclick = () => setPanelOpen(panel.classList.contains('hidden'));
  $('wf-retry').onclick = () => loadPlaylist();
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !panel.classList.contains('hidden')) {
      setPanelOpen(false);
      $('wf-list').focus();
    }
  });

  function normalizeAlbums(data) {
    const rawAlbums = data && Array.isArray(data.albums) ? data.albums : [];
    return rawAlbums.map(a => {
      if (!a || typeof a !== 'object') return null;
      const name = typeof a.name === 'string' && a.name.trim() ? a.name.trim() : '未命名专辑';
      const artist = typeof a.artist === 'string' ? a.artist : '';
      const tracks = Array.isArray(a.tracks)
        ? a.tracks.filter(t => t && typeof t.title === 'string' && t.title.trim() && typeof t.file === 'string' && t.file.trim()).map(t => ({
            title: t.title.trim(), artist: typeof t.artist === 'string' ? t.artist : '', file: t.file.trim(),
          }))
        : [];
      return { name, artist, tracks };
    }).filter(Boolean);
  }

  function loadPlaylist() {
    fetch(new URL('music/playlist.json', BASE)).then(r => {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }).then(d => {
      playlistFailed = false;
      playlistLoaded = true;
      albums = normalizeAlbums(d);
      $('wf-retry')?.classList.add('hidden');
      if (pendingPlay) {
        const action = pendingPlay;
        pendingPlay = null;
        userInteracted = true;
        queue = allTracks();
        if (queue.length) {
          if (action === 'prev') playAt(queue.length - 1);
          else playAt(0);
        } else {
          renderPanel();
        }
        return;
      }
      if (!userInteracted) {
        reconcileQueue();
        restore();
      }
      renderPanel();
    }).catch(() => {
      playlistFailed = true;
      playlistLoaded = true;
      pendingPlay = null;
      albums = [];
      showPlaylistFailureNote();
      renderPanel();
    });
  }
  loadPlaylist();
})();
