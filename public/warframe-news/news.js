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
const dayKey = (d) => {
  const t = new Date(d);
  return Number.isNaN(t.getTime()) ? '' : new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit' }).format(t);
};
const timeOf = (d) => { const t = new Date(d).getTime(); return Number.isNaN(t) ? 0 : t; };
const liveDeadline = (p) => { const t = timeOf(p.deadlineAt); return p.deadlineAt && t > Date.now() ? t : Infinity; };
const isUrgent = (p) => { const t = liveDeadline(p); return t !== Infinity && t - Date.now() <= 48 * 36e5; };
const REWARD_CATS = new Set(['活动奖励', '直播掉落']);
const REWARD_KW = /警报|奖励|掉落|徽章|兑换码|Drops|Gift of the Lotus/i;
const isReward = (p) => REWARD_CATS.has(p.category) || liveDeadline(p) !== Infinity || REWARD_KW.test(`${p.titleZh || ''}${p.summaryZh || ''}`);
const RIGHT_SECTIONS = [
  { key: '更新', title: '更新公告 / 热修复', match: (p) => p.category === '更新' },
  { key: '玩法', title: '玩家玩法', match: (p) => p.category === '玩家玩法' },
  { key: '细节', title: '细节 / 冷门', match: (p) => p.category === '细节' || p.category === '冷门机制' },
  { key: '社区', title: '社区', match: (p) => p.category === '社区' },
  { key: '外观', title: '商店外观', match: (p) => p.category === '商店外观' },
];
const GUIDE_MATCH = (p) => p.category === '冷门机制' || p.category === '玩家玩法' || Number(p.score) >= 4;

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
function countdown(p) {
  const t = liveDeadline(p);
  if (t === Infinity) return '';
  const ms = t - Date.now();
  const left = ms < 36e5 ? `剩 ${Math.max(1, Math.ceil(ms / 6e4))} 分钟` : ms < 864e5 ? `剩 ${Math.ceil(ms / 36e5)} 小时` : `剩 ${Math.ceil(ms / 864e5)} 天`;
  return `<span class="countdown">⏰ ${fmt(p.deadlineAt)} 截止（${left}）</span>`;
}
function stamp(p) {
  const s = st(p.id);
  if (s.done) return '<span class="stamp">已做视频</span>';
  if (isUrgent(p)) return '<span class="stamp">48 小时内截止</span>';
  return '';
}
let priorityImgLoaded = false;
function paperFig(p, variant = '') {
  if (!p.imageUrl) return '';
  const eager = variant === 'headline-fig' && !priorityImgLoaded;
  if (eager) priorityImgLoaded = true;
  const attr = eager
    ? `src="${esc(p.imageUrl)}" fetchpriority="high" decoding="async"`
    : `src="${esc(p.imageUrl)}" loading="lazy" decoding="async"`;
  return `<figure class="paper-fig ${variant}"><a href="${esc(p.sourceUrl)}" target="_blank" rel="noopener"><img ${attr} alt="${esc(p.imageCaption || p.titleZh)}" onerror="this.closest('figure').remove()"></a><figcaption>▲ 配图：${esc(p.imageCaption || p.titleZh)}${p.imageCaption ? '' : '（官方图）'} · 点击进原文</figcaption></figure>`;
}
function observeImages() {
  // 使用浏览器原生 loading="lazy"：兼容横屏双栏独立滚动容器，不额外并发拉外链图。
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
    `<span class="stars" title="视频价值评分">${stars(p.score)}</span>`,
  ];
  if (opts.countdown) parts.push(countdown(p));
  return `<div class="meta">${parts.join('')}</div>`;
}
function angle(p) {
  return p.angle ? `<div class="angle"><b>视频角度</b> ${esc(p.angle)}</div>` : '';
}
function dropCap(text) {
  const s = String(text || '');
  if (!s) return '';
  const first = s.slice(0, 1), rest = s.slice(1);
  return `<p class="dropcap"><span class="cap" aria-hidden="true">${esc(first)}</span><span class="sr-only">${esc(first)}</span>${esc(rest)}</p>`;
}
function heat(p) {
  // 原帖热度优先：heatScore / heatNote；缺失时用视频价值分与发布时间近似。
  if (p.heatScore != null && p.heatScore !== '') return { value: Number(p.heatScore) || 0, note: p.heatNote || '原帖热度' };
  return { value: (Number(p.score) || 0) * 1000 + timeOf(p.publishedAt) / 864e5, note: `视频价值 ${stars(p.score)} · 近似热度` };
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
  else if (sort === 'deadline') list.sort((a, b) => liveDeadline(a) - liveDeadline(b) || timeOf(b.publishedAt) - timeOf(a.publishedAt));
  else list.sort((a, b) => timeOf(b.publishedAt) - timeOf(a.publishedAt));
  return list;
}
function pickHeadline(list) {
  const today = dayKey(new Date().toISOString());
  let pool = list.filter(p => dayKey(p.publishedAt) === today);
  let isRecent = false;
  if (!pool.length) {
    const latestDay = [...list].map(p => dayKey(p.publishedAt)).filter(Boolean).sort().pop();
    pool = list.filter(p => dayKey(p.publishedAt) === latestDay);
    isRecent = true;
  }
  const best = [...pool].sort((a, b) => heat(b).value - heat(a).value)[0];
  return { post: best, isRecent };
}
function render() {
  const list = filtered();
  const count = $('#resultCount');
  if (count) count.textContent = `当前 ${list.length} 条`;
  const unread = posts.filter(p => !st(p.id).read).length;
  const soon = [...posts].filter(p => liveDeadline(p) !== Infinity).sort((a, b) => liveDeadline(a) - liveDeadline(b))[0];
  const urgent = posts.filter(isUrgent).length;
  const topAll = [...posts].sort((a, b) => heat(b).value - heat(a).value)[0];
  $('#briefing').innerHTML = `<div><b>${posts.length} 条</b><span>本期动态 · 未读 ${unread} 条</span></div>
    <div><b>${soon ? fmt(soon.deadlineAt) : '—'}</b><span>最近截止${soon ? '：' + esc(soon.titleZh) : ''}</span></div>
    <div><b>${topAll ? stars(topAll.score) : '—'}</b><span>最值得拍：${topAll ? esc(topAll.titleZh) : ''}</span></div>
    <div><b>${urgent} 条</b><span>48 小时内截止 · 限时栏见配图</span></div>`;
  if (!list.length) {
    $('#front').innerHTML = '<div class="empty">这一版没有符合条件的动态。</div>';
    $('#left-rewards').innerHTML = '';
    $('#right-page').innerHTML = '';
    $('#gutter').innerHTML = '';
    return;
  }

  const { post: head, isRecent } = pickHeadline(list);
  const rest = list.filter(p => String(p.id) !== String(head?.id));
  priorityImgLoaded = false;

  // 左页顶部：今日头条
  $('#front').innerHTML = head ? `<article class="headline${head.imageUrl ? '' : ' no-fig'}">
    <div class="headline-flag">${isRecent ? '最近最热 · 头版头条' : '今日最热 · 头版头条'}</div>
    <div class="headline-heat">${esc(heat(head).note)}</div>
    ${stamp(head)}
    <h2><a href="${esc(head.sourceUrl)}" target="_blank" rel="noopener">${esc(head.titleZh)}</a></h2>
    ${meta(head)}${paperFig(head, 'headline-fig')}
    ${dropCap(head.summaryZh)}
    ${angle(head)}${actions(head)}
  </article>` : '';

  // 左页下半：有奖励；新活动（最新一天发布）排首个，其余按截止剩余时间越长越靠前。
  const rewards = rest.filter(isReward);
  const newestDay = [...list].map(p => dayKey(p.publishedAt)).filter(Boolean).sort().pop();
  const isNew = (p) => dayKey(p.publishedAt) === newestDay;
  rewards.sort((a, b) => {
    const na = isNew(a) ? 0 : 1, nb = isNew(b) ? 0 : 1;
    if (na !== nb) return na - nb;
    return liveDeadline(b) - liveDeadline(a) || timeOf(b.publishedAt) - timeOf(a.publishedAt);
  });
  $('#left-rewards').innerHTML = `<div class="page-bar"><h2>有奖励</h2><span>${rewards.length} 条 · 新活动优先 · 截止越远越靠前</span></div>` +
    (rewards.length ? `<div class="reward-grid">${rewards.map((p, i) => `<article class="reward-card${isUrgent(p) ? ' urgent' : ''}${isNew(p) ? ' new' : ''}">
      <div class="reward-index">${isNew(p) ? '新活动' : '限时'} ${String(i + 1).padStart(2, '0')}</div>
      ${stamp(p)}
      <h3><a href="${esc(p.sourceUrl)}" target="_blank" rel="noopener">${esc(p.titleZh)}</a></h3>
      ${meta(p, { countdown: true })}
      ${paperFig(p, 'thumb-fig')}
      ${dropCap(p.summaryZh)}
      ${angle(p)}${actions(p)}
    </article>`).join('')}</div>` : '<div class="empty">这一版没有符合条件的奖励动态。</div>');

  // 右页：按帖子类型分块
  const used = new Set();
  const blocks = RIGHT_SECTIONS.map((sec) => {
    const items = rest.filter(p => sec.match(p) && !isReward(p) && !used.has(String(p.id)))
      .sort((a, b) => timeOf(b.publishedAt) - timeOf(a.publishedAt));
    items.forEach(p => used.add(String(p.id)));
    return { ...sec, items };
  }).filter(b => b.items.length);
  $('#right-page').innerHTML = blocks.length
    ? blocks.map((b, i) => `<section class="type-block${i === 0 ? ' first' : ''}">
        <div class="type-bar"><h2>${b.title}</h2><span>${b.items.length} 条</span></div>
        <div class="type-columns">${b.items.map(p => `<article class="story${st(p.id).read ? ' is-read' : ''}">
          ${stamp(p)}${meta(p)}
          <h3><a href="${esc(p.sourceUrl)}" target="_blank" rel="noopener">${esc(p.titleZh)}</a></h3>
          ${paperFig(p, 'story-fig')}
          ${dropCap(p.summaryZh)}
          ${angle(p)}${actions(p)}
        </article>`).join('')}</div>
      </section>`).join('')
    : '<div class="empty">这一版没有符合条件的动态。</div>';

  // 中缝：小攻略 / 冷门玩法
  const guides = [...list].filter(GUIDE_MATCH).sort((a, b) => (Number(b.score) || 0) - (Number(a.score) || 0) || timeOf(b.publishedAt) - timeOf(a.publishedAt)).slice(0, 4);
  $('#gutter').innerHTML = `<div class="gutter-rule" aria-hidden="true">◆</div>
    <h2 class="gutter-title">小攻略 · 冷门玩法</h2>
    <p class="gutter-lead">编辑选摘：读完动态看怎么做视频。</p>` +
    (guides.length ? guides.map((p, i) => `<article class="gutter-guide">
      <div class="gutter-num">${String(i + 1).padStart(2, '0')} · ${esc(p.category)}</div>
      <h3><a href="${esc(p.sourceUrl)}" target="_blank" rel="noopener">${esc(p.titleZh)}</a></h3>
      <p>${esc(p.angle || p.summaryZh)}</p>
      <div class="gutter-stars">${stars(p.score)}</div>
    </article>`).join('') : '<p class="empty">暂无推荐条目。</p>');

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
  const now = new Date();
  $('#dateline').textContent = now.toLocaleDateString('zh-CN', { timeZone: 'Asia/Shanghai', year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' });
  const firstDay = [...posts].map(p => timeOf(p.publishedAt)).filter(Boolean).sort((a, b) => a - b)[0];
  const issue = firstDay ? Math.max(1, Math.floor((Date.now() - firstDay) / 864e5) + 1) : 1;
  $('#issueNo').textContent = `第 ${String(issue).padStart(3, '0')} 期`;
  render();
  document.body.classList.add('wf-ready');
}).catch(() => {
  clearTimeout(fetchTimer);
  $('#front').innerHTML = '<div class="empty">动态数据加载失败，请刷新。</div>';
  document.body.classList.add('wf-ready');
});
