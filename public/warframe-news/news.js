const LS = 'soys-wf-news-v1';
const BASE = (() => {
  try { const cs = document.currentScript; if (cs && cs.src) return new URL('./', cs.src).href; } catch (e) {}
  return new URL('./', location.href).href;
})();
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const stars = (n) => { const k = Math.max(0, Math.min(5, Math.round(Number(n) || 0))); return '★'.repeat(k) + '☆'.repeat(5 - k); };
const fmt = (d) => {
  if (!d) return '';
  const t = new Date(d);
  if (Number.isNaN(t.getTime())) return '';
  return t.toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });
};
const dayLabel = (d) => {
  const t = new Date(d);
  if (Number.isNaN(t.getTime())) return '日期未知';
  return t.toLocaleDateString('zh-CN', { timeZone: 'Asia/Shanghai', month: 'long', day: 'numeric', weekday: 'long' });
};
const timeOf = (d) => { const t = new Date(d).getTime(); return Number.isNaN(t) ? 0 : t; };
const soonest = (p) => {
  if (!p.deadlineAt) return Infinity;
  const t = timeOf(p.deadlineAt);
  return t > Date.now() ? t : Infinity;
};
const isUrgent = (p) => { const t = soonest(p); return t !== Infinity && t - Date.now() <= 48 * 36e5; };

function loadState() {
  try {
    const raw = localStorage.getItem(LS);
    if (!raw) return Object.create(null);
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return Object.create(null);
    return Object.assign(Object.create(null), parsed);
  } catch (e) { return Object.create(null); }
}

let posts = [];
let state = loadState();
let cat = '全部';
const openIds = new Set();

function save() {
  try { localStorage.setItem(LS, JSON.stringify(state)); } catch (e) {}
}
function st(id) {
  const key = String(id);
  const cur = Object.prototype.hasOwnProperty.call(state, key) ? state[key] : undefined;
  if (cur && typeof cur === 'object' && !Array.isArray(cur)) return cur;
  state[key] = {};
  return state[key];
}
function safeHttpUrl(value) {
  if (typeof value !== 'string' || !value.trim()) return '';
  try {
    const u = new URL(value.trim(), location.href);
    return u.protocol === 'http:' || u.protocol === 'https:' ? u.href : '';
  } catch (e) { return ''; }
}
function deadline(p) {
  if (!p.deadlineAt || !isUrgent(p)) return '';
  const ms = timeOf(p.deadlineAt) - Date.now();
  const left = ms < 36e5 ? '剩 ' + Math.max(1, Math.ceil(ms / 6e4)) + ' 分钟' : '剩 ' + Math.ceil(ms / 36e5) + ' 小时';
  return `<span class="deadline">⏰ ${fmt(p.deadlineAt)} 截止（${left}）</span>`;
}
function stamp(p) {
  const s = st(p.id);
  if (s.done) return '<span class="stamp">已做视频</span>';
  if (isUrgent(p)) return '<span class="stamp">48 小时内截止</span>';
  return '';
}
function fig(p) {
  if (!p.imageUrl) return '';
  return `<figure><a href="${esc(p.sourceUrl)}" target="_blank" rel="noopener"><img src="${esc(p.imageUrl)}" alt="${esc(p.imageCaption || p.titleZh)}" width="1600" height="900" loading="lazy" decoding="async" onerror="this.closest('figure').remove()"></a>${p.imageCaption ? `<figcaption>${esc(p.imageCaption)}</figcaption>` : ''}</figure>`;
}
function actions(p) {
  const s = st(p.id);
  const open = openIds.has(String(p.id));
  const bodyLabel = open ? '收起正文' : (p.depth === 'full' ? '看全文翻译' : '看要点');
  return `<div class="actions">
    <button type="button" data-act="body" data-id="${esc(p.id)}" aria-expanded="${open}" aria-controls="body-${esc(p.id)}">${bodyLabel}</button>
    <button type="button" data-act="fav" data-id="${esc(p.id)}" class="${s.fav ? 'on' : ''}">${s.fav ? '★ 已收藏' : '收藏'}</button>
    <button type="button" data-act="read" data-id="${esc(p.id)}" class="${s.read ? 'on' : ''}">${s.read ? '已读' : '标记已读'}</button>
    <button type="button" data-act="done" data-id="${esc(p.id)}" class="${s.done ? 'on' : ''}">${s.done ? '已做视频' : '标记已做视频'}</button>
    <a class="btn-link" href="${esc(p.sourceUrl)}" target="_blank" rel="noopener">原文 ↗</a>
  </div><div class="body${open ? '' : ' hidden'}" id="body-${esc(p.id)}">${esc(p.bodyZh)}</div>`;
}
function meta(p, opts = {}) {
  const parts = [
    `<span class="kicker">${esc(p.category)}</span>`,
    `<span>${fmt(p.publishedAt)}</span>`,
    `<span>${esc(p.sourceName)}</span>`,
    `<span class="stars" title="视频价值">${stars(p.score)}</span>`,
  ];
  if (opts.fullDeadline) parts.push(deadline(p));
  else if (p.deadlineAt && timeOf(p.deadlineAt) > Date.now()) parts.push(`<span class="deadline-date">⏰ ${fmt(p.deadlineAt)} 截止</span>`);
  return `<div class="meta">${parts.join('')}</div>`;
}
function angle(p) {
  return p.angle ? `<div class="angle"><b>视频角度</b> ${esc(p.angle)}</div>` : '';
}
function headlineOf(p) {
  return `<h2><a href="${esc(p.sourceUrl)}" target="_blank" rel="noopener">${esc(p.titleZh)}</a></h2>`;
}
function filtered() {
  const q = ($('#search')?.value || '').trim().toLowerCase();
  let list = posts.filter(p => {
    const s = st(p.id);
    if (cat !== '全部' && p.category !== cat) return false;
    if ($('#onlyUnread')?.checked && s.read) return false;
    if ($('#onlyFav')?.checked && !s.fav) return false;
    if ($('#hideDone')?.checked && s.done) return false;
    if (q && !`${p.titleZh || ''}${p.titleEn || ''}${p.summaryZh || ''}${p.bodyZh || ''}${p.category || ''}`.toLowerCase().includes(q)) return false;
    return true;
  });
  const sort = $('#sort')?.value || 'new';
  if (sort === 'score') list.sort((a, b) => (Number(b.score) || 0) - (Number(a.score) || 0) || timeOf(b.publishedAt) - timeOf(a.publishedAt));
  else if (sort === 'deadline') list.sort((a, b) => soonest(a) - soonest(b) || timeOf(b.publishedAt) - timeOf(a.publishedAt));
  else list.sort((a, b) => timeOf(b.publishedAt) - timeOf(a.publishedAt));
  return list;
}
function pickFront(list) {
  return [...list].sort((a, b) => {
    const ua = isUrgent(a) ? 0 : 1, ub = isUrgent(b) ? 0 : 1;
    if (ua !== ub) return ua - ub;
    if (ua === 0) return soonest(a) - soonest(b);
    const sa = Number(a.score) || 0, sb = Number(b.score) || 0;
    if (sa !== sb) return sb - sa;
    return timeOf(b.publishedAt) - timeOf(a.publishedAt);
  })[0];
}
function render() {
  const list = filtered();
  const count = $('#resultCount');
  if (count) count.textContent = `当前 ${list.length} 条`;
  const unread = posts.filter(p => !st(p.id).read).length;
  const soon = [...posts].filter(p => timeOf(p.deadlineAt) > Date.now()).sort((a, b) => timeOf(a.deadlineAt) - timeOf(b.deadlineAt))[0];
  const urgent = posts.filter(isUrgent).length;
  const top = [...posts].sort((a, b) => (Number(b.score) || 0) - (Number(a.score) || 0) || timeOf(b.publishedAt) - timeOf(a.publishedAt))[0];
  $('#briefing .briefing').innerHTML = `<div><b>${posts.length} 条</b><span>本期动态 · 未读 ${unread} 条</span></div>
    <div><b>${soon ? fmt(soon.deadlineAt) : '—'}</b><span>最近截止${soon ? '：' + esc(soon.titleZh) : ''}</span></div>
    <div><b>${top ? stars(top.score) : '—'}</b><span>最值得拍：${top ? esc(top.titleZh) : ''}</span></div>
    <div><b>${urgent} 条</b><span>48 小时内截止${soon ? ' · 倒计时见头版' : ''}</span></div>`;
  if (!list.length) {
    $('#front').innerHTML = '<div class="empty">这一版没有符合条件的动态。</div>';
    $('#sections').innerHTML = '';
    $('#list').innerHTML = '';
    $('#guides').innerHTML = '';
    return;
  }
  const head = pickFront(list);
  const used = new Set([String(head.id)]);
  const rest = list.filter(p => !used.has(String(p.id)));

  $('#front').innerHTML = `<section class="front-section" aria-label="头版头条">
    <div class="section-bar"><span class="section-name">头版头条</span><span class="section-note">固定一条 · 临近截止 / 高价值 / 最新</span></div>
    <article class="headline">
      ${stamp(head)}
      <div class="kicker">${esc(head.category)} · 头版</div>
      ${headlineOf(head)}
      ${meta(head, { fullDeadline: true })}
      <p class="lede">${esc(head.summaryZh)}</p>
      ${angle(head)}${actions(head)}
    </article>
  </section>`;

  // 分类版面：从当前筛选结果里挑 2–3 个重点分类，每版 2–3 条，按 score 降序。
  const rank = (a, b) => (Number(b.score) || 0) - (Number(a.score) || 0) || timeOf(b.publishedAt) - timeOf(a.publishedAt);
  const counts = {};
  rest.forEach(p => { counts[p.category] = (counts[p.category] || 0) + 1; });
  const priority = ['更新', '活动奖励', '社区'];
  const chosen = [...new Set(rest.map(p => p.category))]
    .sort((a, b) => {
      const pa = priority.indexOf(a), pb = priority.indexOf(b);
      if (pa !== -1 || pb !== -1) return (pa === -1 ? 99 : pa) - (pb === -1 ? 99 : pb) || counts[b] - counts[a];
      return counts[b] - counts[a];
    })
    .filter(c => counts[c] >= 2)
    .slice(0, 3);
  const sectionNotes = { '更新': '先看版本要点', '活动奖励': '先看截止', '社区': '先看排期', '直播掉落': '留意掉落窗口' };
  const sectionCards = [];
  chosen.forEach((c) => {
    const items = rest.filter(p => p.category === c && !used.has(String(p.id))).sort(rank).slice(0, 3);
    items.forEach(p => used.add(String(p.id)));
    sectionCards.push(`<section class="category-page" aria-label="${esc(c)}版面">
      <div class="section-bar"><span class="section-name">${esc(c)}</span><span class="section-note">${items.length} 条 · ${sectionNotes[c] || '按视频价值排序'}</span></div>
      <div class="category-items">${items.map(p => `<article class="section-story">
        <h3><a href="${esc(p.sourceUrl)}" target="_blank" rel="noopener">${esc(p.titleZh)}</a></h3>
        ${meta(p)}<p>${esc(p.summaryZh)}</p>
      </article>`).join('')}</div>
    </section>`);
  });
  $('#sections').innerHTML = sectionCards.length
    ? `<div class="section-bar section-bar-major"><span class="section-name">分类版面</span><span class="section-note">${chosen.length} 个重点分类</span></div><div class="section-grid">${sectionCards.join('')}</div>`
    : '';

  // 动态列表：剩余全部条目，按日期分组，单列卡片。
  const listItems = rest.filter(p => !used.has(String(p.id)));
  const byDay = {};
  listItems.forEach(p => {
    const d = dayLabel(p.publishedAt);
    (byDay[d] = byDay[d] || []).push(p);
  });
  $('#list').innerHTML = `<div class="section-bar section-bar-major"><span class="section-name">动态列表</span><span class="section-note">${listItems.length} 条 · 按日期分组</span></div>` +
    Object.entries(byDay).map(([d, ps]) => {
      ps.sort((a, b) => timeOf(b.publishedAt) - timeOf(a.publishedAt));
      return `<section class="day-group"><h2 class="day">${d}</h2><div class="day-items">${ps.map(p => `<article class="story${st(p.id).read ? ' is-read' : ''}">
        ${stamp(p)}
        ${meta(p)}
        <h3><a href="${esc(p.sourceUrl)}" target="_blank" rel="noopener">${esc(p.titleZh)}</a></h3>
        <p>${esc(p.summaryZh)}</p>
        ${actions(p)}
      </article>`).join('')}</div></section>`;
    }).join('');

  // 编辑小攻略：2–3 条高价值或冷门机制，标题 + 一句选题角度，不重复正文与倒计时。
  const guides = [...list].filter(p => Number(p.score) >= 4 || p.category === '冷门机制').sort(rank).slice(0, 3);
  $('#guides').innerHTML = guides.length
    ? `<div class="guides"><div class="section-bar"><span class="section-name">编辑小攻略</span><span class="section-note">读完动态看怎么做视频</span></div><div class="guide-grid">${guides.map(p => `<div class="guide-item">
        <div class="guide-kicker">编辑推荐 · ${stars(p.score)}</div>
        <h3><a href="${esc(p.sourceUrl)}" target="_blank" rel="noopener">${esc(p.titleZh)}</a></h3>
        <p>${esc(p.angle || p.summaryZh)}</p>
      </div>`).join('')}</div></div>`
    : '';
}
function restoreFocus(act, id) {
  if (!act || id == null) return;
  const target = [...document.querySelectorAll('button[data-act]')].find(b => b.dataset.act === act && b.dataset.id === String(id));
  if (target) target.focus({ preventScroll: true });
  else { const fallback = $('#search'); if (fallback) fallback.focus({ preventScroll: true }); }
}
document.addEventListener('click', e => {
  const b = e.target.closest('button[data-act]');
  if (!b) return;
  const id = b.dataset.id;
  const act = b.dataset.act;
  const s = st(id);
  if (act === 'body') {
    const key = String(id);
    if (openIds.has(key)) openIds.delete(key); else openIds.add(key);
    s.read = true;
    save();
    render();
    restoreFocus(act, id);
    return;
  }
  if (act === 'fav') s.fav = !s.fav;
  if (act === 'read') s.read = !s.read;
  if (act === 'done') s.done = !s.done;
  save();
  render();
  restoreFocus(act, id);
});
['search', 'onlyUnread', 'onlyFav', 'hideDone', 'sort'].forEach(id => document.getElementById(id)?.addEventListener('input', render));
$('#clearFilters').onclick = () => {
  $('#search').value = '';
  $('#onlyUnread').checked = false;
  $('#onlyFav').checked = false;
  $('#hideDone').checked = false;
  $('#sort').value = 'new';
  cat = '全部';
  document.querySelectorAll('#cats button').forEach(x => {
    const on = x.dataset.cat === '全部';
    x.classList.toggle('on', on);
    x.setAttribute('aria-pressed', String(on));
  });
  render();
};
$('#copyBrief').onclick = async () => {
  const md = '# Warframe 情报简报\n\n' + filtered().map(p => `## ${p.titleZh}\n- 分类：${p.category}｜视频价值：${stars(p.score)}${p.deadlineAt ? '｜截止：' + fmt(p.deadlineAt) : ''}\n- 摘要：${p.summaryZh}\n- 视频角度：${p.angle || ''}\n- 原文：${p.sourceUrl}\n`).join('\n');
  try { await navigator.clipboard.writeText(md); $('#copyBrief').textContent = '已复制 ✓'; } catch (e) { prompt('复制下面的简报：', md); }
  setTimeout(() => $('#copyBrief').textContent = '复制简报给 Orca', 2000);
};
const fetchController = new AbortController();
const fetchTimer = setTimeout(() => fetchController.abort(), 15000);
fetch(new URL('data/posts.json', BASE), { signal: fetchController.signal }).then(r => {
  clearTimeout(fetchTimer);
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r.json();
}).then(d => {
  const raw = d && Array.isArray(d.posts) ? d.posts : null;
  if (!raw) throw new Error('invalid posts.json');
  const usedIds = new Set();
  posts = raw
    .filter(p => p && p.id != null && typeof p.titleZh === 'string' && typeof p.category === 'string' && safeHttpUrl(p.sourceUrl))
    .map(p => {
      const id = String(p.id).trim().replace(/\s+/g, '-');
      const imageUrl = safeHttpUrl(p.imageUrl);
      return {
        ...p,
        id,
        category: p.category.trim(),
        sourceUrl: safeHttpUrl(p.sourceUrl),
        imageUrl: imageUrl || null,
        imageCaption: imageUrl && typeof p.imageCaption === 'string' ? p.imageCaption : '',
      };
    })
    .filter(p => p.id)
    .map(p => {
      let id = p.id;
      let n = 2;
      while (usedIds.has(id)) id = p.id + '-' + (n++);
      usedIds.add(id);
      return id === p.id ? p : { ...p, id };
    });
  const cats = ['全部', ...new Set(posts.map(p => p.category).filter(c => c && c !== '全部'))];
  $('#cats').innerHTML = cats.map(c => `<button type="button" data-cat="${esc(c)}" class="${c === cat ? 'on' : ''}" aria-pressed="${c === cat}">${esc(c)}</button>`).join('');
  document.querySelectorAll('#cats button').forEach(b => b.onclick = () => {
    cat = b.dataset.cat;
    document.querySelectorAll('#cats button').forEach(x => {
      const on = x === b;
      x.classList.toggle('on', on);
      x.setAttribute('aria-pressed', String(on));
    });
    render();
  });
  render();
  document.body.classList.add('wf-ready');
}).catch(() => {
  clearTimeout(fetchTimer);
  $('#front').innerHTML = '<div class="empty">动态数据加载失败，请刷新。</div>';
  document.body.classList.add('wf-ready');
});
