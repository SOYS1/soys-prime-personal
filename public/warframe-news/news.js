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
  if (!p.deadlineAt) return '';
  const t = new Date(p.deadlineAt);
  if (Number.isNaN(t.getTime())) return '';
  const ms = t.getTime() - Date.now();
  const left = ms < 0 ? '已截止' : ms < 864e5 ? '剩 ' + Math.ceil(ms / 36e5) + ' 小时' : '剩 ' + Math.ceil(ms / 864e5) + ' 天';
  return `<span class="deadline">⏰ ${fmt(p.deadlineAt)} 截止（${left}）</span>`;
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
function meta(p) {
  return `<div class="meta"><span class="kicker">${esc(p.category)}</span><span>${fmt(p.publishedAt)}</span><span>${esc(p.sourceName)}</span><span class="stars" title="视频价值">${stars(p.score)}</span>${deadline(p)}</div>`;
}
function angle(p) {
  return p.angle ? `<div class="angle"><b>视频角度</b> ${esc(p.angle)}</div>` : '';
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
  const time = (d) => { const t = new Date(d).getTime(); return Number.isNaN(t) ? 0 : t; };
  if (sort === 'score') list.sort((a, b) => (Number(b.score) || 0) - (Number(a.score) || 0) || time(b.publishedAt) - time(a.publishedAt));
  else if (sort === 'deadline') list.sort((a, b) => (a.deadlineAt ? time(a.deadlineAt) : Infinity) - (b.deadlineAt ? time(b.deadlineAt) : Infinity));
  else list.sort((a, b) => time(b.publishedAt) - time(a.publishedAt));
  return list;
}
function render() {
  const list = filtered();
  const unread = posts.filter(p => !st(p.id).read).length;
  const soon = posts.filter(p => p.deadlineAt && new Date(p.deadlineAt) > Date.now()).sort((a, b) => new Date(a.deadlineAt) - new Date(b.deadlineAt))[0];
  const top = [...posts].sort((a, b) => (Number(b.score) || 0) - (Number(a.score) || 0) || new Date(b.publishedAt) - new Date(a.publishedAt))[0];
  $('#briefing').innerHTML = `<div><b>${posts.length} 条</b><span>本期动态 · 未读 ${unread} 条</span></div>
    <div><b>${soon ? fmt(soon.deadlineAt) : '—'}</b><span>最近截止${soon ? '：' + esc(soon.titleZh) : ''}</span></div>
    <div><b>${top ? stars(top.score) : '—'}</b><span>最值得拍：${top ? esc(top.titleZh) : ''}</span></div>`;
  if (!list.length) {
    $('#front').innerHTML = '<div class="empty">这一版没有符合条件的动态。</div>';
    $('#guides').innerHTML = '';
    $('#list').innerHTML = '';
    return;
  }
  const head = list[0], rest = list.slice(1);
  const stamp = (p) => st(p.id).done ? '<span class="stamp">已做视频</span>' : st(p.id).read ? '' : '<span class="stamp">未读</span>';
  $('#front').innerHTML = `<article class="headline">
    ${stamp(head)}
    <div class="kicker">头版头条 · ${esc(head.category)}</div>
    <h2><a href="${esc(head.sourceUrl)}" target="_blank" rel="noopener">${esc(head.titleZh)}</a></h2>
    ${meta(head)}${fig(head)}<p class="lede">${esc(head.summaryZh)}</p>${angle(head)}${actions(head)}
  </article>`;
  const guides = rest.filter(p => p.category === '冷门机制' || Number(p.score) >= 4).slice(0, 3);
  $('#guides').innerHTML = guides.length
    ? `<div class="guides"><h2>编 辑 小 攻 略</h2><div class="guide-grid">${guides.map(p => `<div><h3><a href="${esc(p.sourceUrl)}" target="_blank" rel="noopener">${esc(p.titleZh)}</a></h3><p>${esc(p.angle || p.summaryZh)}</p><p class="stars">${stars(p.score)}</p></div>`).join('')}</div></div>`
    : '';
  const byDay = {};
  rest.forEach(p => {
    const t = new Date(p.publishedAt);
    const d = Number.isNaN(t.getTime()) ? '日期未知' : t.toLocaleDateString('zh-CN', { timeZone: 'Asia/Shanghai', month: 'long', day: 'numeric', weekday: 'long' });
    (byDay[d] = byDay[d] || []).push(p);
  });
  $('#list').innerHTML = Object.entries(byDay).map(([d, ps]) => `<h2 class="day">${d}</h2><div class="columns">${ps.map(p => `<article class="story">
    ${stamp(p)}
    ${meta(p)}
    <h3><a href="${esc(p.sourceUrl)}" target="_blank" rel="noopener">${esc(p.titleZh)}</a></h3>
    ${fig(p)}<p>${esc(p.summaryZh)}</p>${angle(p)}${actions(p)}
  </article>`).join('')}</div>`).join('');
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
