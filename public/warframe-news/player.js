/* Warframe 情报站专用音乐播放器（只在本栏目内）。
   歌单：public/warframe-news/music/playlist.json（专辑 -> 曲目），音频文件由 Soy 上传到仓库
   public/warframe-news/music/<专辑文件夹>/ 下。
   续播：上次曲目、进度、播放模式、音量、队列存 localStorage；
   重新进入情报站时恢复，浏览器禁止自动播放时在首次点击后继续。 */
(function () {
  const LS = 'soys-wf-music-v1';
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
    return isHttp(v) ? v : new URL(v.replace(/^\.?\//, ''), BASE).href;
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
    ? savedRaw.queue.filter(t => t && typeof t.title === 'string' && typeof t.src === 'string' && t.src).map(t => ({
        title: t.title,
        artist: typeof t.artist === 'string' ? t.artist : '',
        album: typeof t.album === 'string' ? t.album : '',
        src: resolveSrc(t.src),
        local: !!t.local,
      }))
    : [];
  let idx = Number.isInteger(savedRaw.idx) ? savedRaw.idx : -1;
  if (idx >= queue.length) idx = -1;
  let mode = modeIds.includes(savedRaw.mode) ? savedRaw.mode : 'seq';
  const local = {
    added: Array.isArray(savedRaw.local?.added)
      ? savedRaw.local.added.filter(t => t && typeof t.title === 'string' && t.title.trim() && typeof t.src === 'string' && t.src.trim()).map(t => ({ title: t.title.trim(), src: t.src.trim() }))
      : [],
    hidden: Array.isArray(savedRaw.local?.hidden) ? savedRaw.local.hidden.filter(x => typeof x === 'string') : [],
  };
  let desiredPosition = Number.isFinite(savedRaw.position) && savedRaw.position > 0 ? savedRaw.position : 0;
  let wantResume = !!savedRaw.wasPlaying && idx >= 0;
  let saved = {};

  const audio = new Audio();
  audio.preload = 'metadata';
  const savedVolume = Number(savedRaw.volume);
  audio.volume = Number.isFinite(savedVolume) ? Math.min(1, Math.max(0, savedVolume)) : .8;

  const bar = document.createElement('div');
  bar.id = 'wf-player';
  bar.innerHTML = `<div class="row">
    <div id="wf-now">🎵 未播放<small>点「歌单」选歌，边看报纸边听</small></div>
    <button id="wf-prev" type="button" title="上一首" aria-label="上一首">⏮</button>
    <button id="wf-play" type="button" title="播放/暂停" aria-label="播放">▶</button>
    <button id="wf-next" type="button" title="下一首" aria-label="下一首">⏭</button>
    <input id="wf-seek" type="range" min="0" max="100" value="0" aria-label="播放进度">
    <span id="wf-time">0:00 / 0:00</span>
    <button id="wf-mode" type="button" title="播放模式" aria-label="播放模式">顺序</button>
    <input id="wf-vol" type="range" min="0" max="100" value="${Math.round(audio.volume * 100)}" title="音量" aria-label="音量">
    <button id="wf-list" type="button" title="歌单" aria-label="打开歌单">歌单</button>
  </div>`;
  document.body.appendChild(bar);
  const panel = document.createElement('div');
  panel.id = 'wf-panel';
  panel.className = 'hidden';
  document.body.appendChild(panel);
  const $ = id => document.getElementById(id);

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
    local.added.forEach(t => list.push({ title: t.title, artist: t.artist || '', album: '本地添加', src: resolveSrc(t.src), local: true }));
    return list;
  }
  function showNow(prefix) {
    const t = queue[idx];
    if (!t) {
      $('wf-now').innerHTML = '🎵 未播放<small>点「歌单」选歌，边看报纸边听</small>';
      return;
    }
    $('wf-now').innerHTML = '🎵 ' + (prefix || '') + esc(t.title) + '<small>' + esc((t.artist ? t.artist + ' · ' : '') + t.album) + '</small>';
  }
  function showPlaybackError(prefix) {
    const t = queue[idx];
    if (!t) { $('wf-now').innerHTML = '⚠️ 音频加载失败'; return; }
    $('wf-now').innerHTML = '⚠️ ' + (prefix || '无法播放：') + esc(t.title) + '<small>' + esc((t.artist ? t.artist + ' · ' : '') + t.album) + '</small>';
  }

  let playToken = 0;
  let seekHandler = null;
  let pendingResume = null;
  function clearSeekHandler() {
    if (seekHandler) { audio.removeEventListener('loadedmetadata', seekHandler); seekHandler = null; }
  }
  function cancelPendingResume() {
    if (pendingResume) { document.removeEventListener('pointerdown', pendingResume); pendingResume = null; }
  }
  function handlePlayError(err, token) {
    if (token !== undefined && token !== playToken) return;
    setPlayButton(false);
    if (err && err.name === 'NotAllowedError') { showNow('点播放继续：'); }
    else { showPlaybackError('无法播放：'); }
  }
  function startPlayback() {
    const token = ++playToken;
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
    const len = queue.length;
    idx = ((Math.trunc(i) % len) + len) % len;
    const t = queue[idx];
    const token = ++playToken;
    clearSeekHandler();
    cancelPendingResume();
    desiredPosition = Number.isFinite(position) && position > 0 ? position : 0;
    audio.src = t.src;
    if (desiredPosition > 0) {
      seekHandler = function h() {
        if (token !== playToken) return;
        clearSeekHandler();
        const dur = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 0;
        const pos = dur ? Math.min(desiredPosition, Math.max(0, dur - 0.25)) : desiredPosition;
        try { audio.currentTime = pos; } catch (e) {}
        desiredPosition = pos;
        $('wf-time').textContent = fmt(audio.currentTime) + ' / ' + fmt(audio.duration);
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
      if (!queue.length) return;
      playAt(idx >= 0 ? idx : 0, desiredPosition);
      return;
    }
    if (audio.paused) {
      startPlayback();
    } else {
      ++playToken;
      audio.pause();
      setPlayButton(false);
      persist();
    }
  };
  $('wf-next').onclick = () => next(false);
  $('wf-prev').onclick = () => {
    if (!queue.length) return;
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
  audio.onpause = persist;
  audio.addEventListener('error', () => {
    if (!audio.src) return;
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
    const t = queue[idx];
    const restorePos = Number.isFinite(savedRaw.position) && savedRaw.position > 0 ? savedRaw.position : 0;
    const token = ++playToken;
    clearSeekHandler();
    desiredPosition = restorePos;
    audio.src = t.src;
    seekHandler = function h() {
      if (token !== playToken) return;
      clearSeekHandler();
      const dur = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 0;
      const pos = dur ? Math.min(restorePos, Math.max(0, dur - 0.25)) : restorePos;
      if (pos > 0) { try { audio.currentTime = pos; } catch (e) {} }
      desiredPosition = pos;
      $('wf-time').textContent = fmt(audio.currentTime) + ' / ' + fmt(audio.duration);
    };
    audio.addEventListener('loadedmetadata', seekHandler);
    showNow(wantResume ? '上次听到：' : '');
    if (wantResume) {
      const p = audio.play();
      if (p && typeof p.then === 'function') {
        p.then(() => {
          if (token !== playToken) return;
          setPlayButton(true);
          showNow();
        }).catch(() => {
          if (token !== playToken) return;
          setPlayButton(false);
          showNow('点任意处继续：');
          pendingResume = (e) => {
            if (e && e.target && e.target.closest && e.target.closest('#wf-play')) { cancelPendingResume(); return; }
            cancelPendingResume();
            startPlayback();
          };
          document.addEventListener('pointerdown', pendingResume);
        });
      }
    }
  }

  function stopPlaybackForLibraryChange() {
    ++playToken;
    clearSeekHandler();
    cancelPendingResume();
    audio.pause();
    try { audio.removeAttribute('src'); audio.load(); } catch (e) {}
    setPlayButton(false);
    $('wf-time').textContent = '0:00 / 0:00';
    $('wf-seek').value = 0;
    desiredPosition = 0;
    showNow();
  }

  function syncQueueAfterLibraryChange() {
    const visible = allTracks();
    if (!visible.length) {
      queue = [];
      idx = -1;
      stopPlaybackForLibraryChange();
      persist();
      renderPanel();
      return;
    }
    const current = idx >= 0 ? queue[idx] : null;
    if (current) {
      const ni = visible.findIndex(t => t.src === current.src && t.title === current.title && t.album === current.album);
      if (ni >= 0) {
        queue = visible;
        idx = ni;
        persist();
        renderPanel();
        return;
      }
      queue = visible;
      idx = -1;
      stopPlaybackForLibraryChange();
      persist();
      renderPanel();
      return;
    }
    queue = visible;
    idx = -1;
    persist();
    renderPanel();
  }

  function renderPanel() {
    try {
      const visible = allTracks();
      const total = visible.length;
      let html = '<h2>🎵 情报站歌单</h2><p class="sub">边看报纸边听；记住上次进度，下次进来接着听。</p>'
        + '<div class="toolbar"><button id="wf-all" type="button">▶ 播放全部</button><button id="wf-shuffle" type="button">🔀 随机播放全部</button></div>';
      if (!total) {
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
            return '<div class="track' + (playing ? ' playing' : '') + '" role="button" tabindex="0" data-title="' + esc(t.title) + '" data-album-name="' + esc(a.name) + '"><span>' + (i + 1) + '</span><span class="t">' + esc(t.title) + (t.artist ? ' <small>' + esc(t.artist) + '</small>' : '') + '</span><button type="button" class="del" data-hide="' + esc(a.name + '/' + t.title) + '">隐藏</button></div>';
          }).join('') + '</div>';
      });
      if (local.added.length) {
        html += '<div class="album"><h3>本地添加</h3><div class="artist">只存在这台浏览器</div>'
          + local.added.map((t, i) => '<div class="track" role="button" tabindex="0" data-title="' + esc(t.title) + '" data-album-name="本地添加"><span>' + (i + 1) + '</span><span class="t">' + esc(t.title) + '</span><button type="button" class="del" data-del-local="' + i + '">删除</button></div>').join('') + '</div>';
      }
      html += '<div class="album"><h3>临时加歌（只存本机）</h3><p class="sub">静态站不能写回仓库；长期保留请按上面方式上传到仓库。</p>'
        + '<label class="sr-only" for="wf-add-title">歌名</label><input id="wf-add-title" placeholder="歌名" aria-label="歌名"><label class="sr-only" for="wf-add-src">音频地址</label><input id="wf-add-src" placeholder="音频直链，或 music/tau-ost/lifeline.mp3" aria-label="音频地址">'
        + '<button id="wf-add" type="button">添加</button> <button id="wf-unhide" type="button">恢复隐藏曲目</button></div>';
      panel.innerHTML = html;
      panel.querySelector('#wf-all').onclick = () => { queue = allTracks(); if (!queue.length) return; playAt(0); };
      panel.querySelector('#wf-shuffle').onclick = () => {
        queue = allTracks();
        if (!queue.length) return;
        mode = 'shuffle';
        modeLabel();
        playAt(Math.floor(Math.random() * queue.length));
      };
      panel.querySelectorAll('[data-album]').forEach(b => b.onclick = () => {
        queue = allTracks().filter(t => t.album === b.dataset.album);
        if (!queue.length) return;
        playAt(0);
      });
      panel.querySelectorAll('.track').forEach(el => {
        const activate = () => {
          queue = allTracks();
          const i = queue.findIndex(t => t.title === el.dataset.title && t.album === el.dataset.albumName);
          if (i < 0) return;
          playAt(i);
        };
        el.onclick = e => { if (e.target.closest('button')) return; activate(); };
        el.onkeydown = e => {
          if (e.target.closest('button')) return;
          if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); activate(); }
        };
      });
      panel.querySelectorAll('[data-hide]').forEach(b => b.onclick = () => {
        const key = b.dataset.hide;
        if (!local.hidden.includes(key)) local.hidden.push(key);
        syncQueueAfterLibraryChange();
      });
      panel.querySelectorAll('[data-del-local]').forEach(b => b.onclick = () => {
        local.added.splice(+b.dataset.delLocal, 1);
        syncQueueAfterLibraryChange();
      });
      panel.querySelector('#wf-add').onclick = () => {
        const title = panel.querySelector('#wf-add-title').value.trim();
        const srcInput = panel.querySelector('#wf-add-src').value.trim();
        if (!title || !srcInput) return;
        const src = resolveSrc(srcInput);
        if (!src) return;
        local.added.push({ title, src });
        persist();
        renderPanel();
      };
      panel.querySelector('#wf-unhide').onclick = () => {
        local.hidden = [];
        if (!queue.length) { queue = allTracks(); idx = -1; }
        persist();
        renderPanel();
      };
    } catch (err) {
      panel.innerHTML = '<h2>🎵 情报站歌单</h2><p>歌单渲染失败，请刷新页面重试。</p>';
    }
  }
  $('wf-list').onclick = () => { panel.classList.toggle('hidden'); if (!panel.classList.contains('hidden')) renderPanel(); };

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

  fetch(new URL('music/playlist.json', BASE)).then(r => {
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return r.json();
  }).then(d => {
    albums = normalizeAlbums(d);
    reconcileQueue();
    restore();
    renderPanel();
  }).catch(() => {
    albums = [];
    reconcileQueue();
    restore();
    renderPanel();
  });
})();
