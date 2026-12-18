const LS='soys-wf-news-v1';
let posts=[],state=JSON.parse(localStorage.getItem(LS)||'{}'),cat='全部';
const $=s=>document.querySelector(s);
const esc=s=>(s||'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const stars=n=>'★'.repeat(n)+'☆'.repeat(5-n);
const fmt=d=>d?new Date(d).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'}):'';
function save(){localStorage.setItem(LS,JSON.stringify(state))}
function st(id){return state[id]||(state[id]={})}
function deadline(p){
  if(!p.deadlineAt)return'';
  const ms=new Date(p.deadlineAt)-Date.now();
  const left=ms<0?'已截止':ms<864e5?'剩 '+Math.ceil(ms/36e5)+' 小时':'剩 '+Math.ceil(ms/864e5)+' 天';
  return `<span class="deadline">⏰ ${fmt(p.deadlineAt)} 截止（${left}）</span>`;
}
function fig(p){return p.imageUrl?`<figure><a href="${esc(p.sourceUrl)}" target="_blank" rel="noopener"><img src="${esc(p.imageUrl)}" alt="${esc(p.imageCaption||p.titleZh)}" loading="lazy" onerror="this.closest('figure').remove()"></a>${p.imageCaption?`<figcaption>${esc(p.imageCaption)}</figcaption>`:''}</figure>`:''}
function actions(p){
  const s=st(p.id);
  return `<div class="actions">
    <button data-act="body" data-id="${p.id}">${p.depth==='full'?'看全文翻译':'看要点'}</button>
    <button data-act="fav" data-id="${p.id}" class="${s.fav?'on':''}">${s.fav?'★ 已收藏':'收藏'}</button>
    <button data-act="read" data-id="${p.id}" class="${s.read?'on':''}">${s.read?'已读':'标记已读'}</button>
    <button data-act="done" data-id="${p.id}" class="${s.done?'on':''}">${s.done?'已做视频':'标记已做视频'}</button>
    <a href="${esc(p.sourceUrl)}" target="_blank" rel="noopener"><button>原文 ↗</button></a>
  </div><div class="body hidden" id="body-${p.id}">${esc(p.bodyZh)}</div>`;
}
function meta(p){return `<div class="meta"><span class="kicker">${esc(p.category)}</span><span>${fmt(p.publishedAt)}</span><span>${esc(p.sourceName)}</span><span class="stars" title="视频价值">${stars(p.score)}</span>${deadline(p)}</div>`}
function angle(p){return p.angle?`<div class="angle"><b>视频角度</b> ${esc(p.angle)}</div>`:''}
function filtered(){
  const q=$('#search').value.trim().toLowerCase();
  let list=posts.filter(p=>{
    const s=st(p.id);
    if(cat!=='全部'&&p.category!==cat)return false;
    if($('#onlyUnread').checked&&s.read)return false;
    if($('#onlyFav').checked&&!s.fav)return false;
    if($('#hideDone').checked&&s.done)return false;
    if(q&&!(p.titleZh+p.titleEn+p.summaryZh+p.bodyZh+p.category).toLowerCase().includes(q))return false;
    return true;
  });
  const sort=$('#sort').value;
  if(sort==='score')list.sort((a,b)=>b.score-a.score||new Date(b.publishedAt)-new Date(a.publishedAt));
  else if(sort==='deadline')list.sort((a,b)=>(a.deadlineAt?new Date(a.deadlineAt):Infinity)-(b.deadlineAt?new Date(b.deadlineAt):Infinity));
  else list.sort((a,b)=>new Date(b.publishedAt)-new Date(a.publishedAt));
  return list;
}
function render(){
  const list=filtered();
  const unread=posts.filter(p=>!st(p.id).read).length;
  const soon=posts.filter(p=>p.deadlineAt&&new Date(p.deadlineAt)>Date.now()).sort((a,b)=>new Date(a.deadlineAt)-new Date(b.deadlineAt))[0];
  const top=[...posts].sort((a,b)=>b.score-a.score||new Date(b.publishedAt)-new Date(a.publishedAt))[0];
  $('#briefing').innerHTML=`<div><b>${posts.length} 条</b><span>本期动态 · 未读 ${unread} 条</span></div>
    <div><b>${soon?fmt(soon.deadlineAt):'—'}</b><span>最近截止${soon?'：'+esc(soon.titleZh):''}</span></div>
    <div><b>${top?stars(top.score):'—'}</b><span>最值得拍：${top?esc(top.titleZh):''}</span></div>`;
  if(!list.length){$('#front').innerHTML='<div class="empty">这一版没有符合条件的动态。</div>';$('#guides').innerHTML='';$('#list').innerHTML='';return}
  const head=list[0],rest=list.slice(1);
  $('#front').innerHTML=`<article class="headline">
    ${st(head.id).done?'<span class="stamp">已做视频</span>':st(head.id).read?'':'<span class="stamp">未读</span>'}
    <div class="kicker">头版头条 · ${esc(head.category)}</div>
    <h2><a href="${esc(head.sourceUrl)}" target="_blank" rel="noopener">${esc(head.titleZh)}</a></h2>
    ${meta(head)}${fig(head)}<p class="lede">${esc(head.summaryZh)}</p>${angle(head)}${actions(head)}
  </article>`;
  const guides=rest.filter(p=>p.category==='冷门机制'||p.score>=4).slice(0,3);
  $('#guides').innerHTML=guides.length?`<div class="guides"><h2>编 辑 小 攻 略</h2><div class="guide-grid">${guides.map(p=>`<div><h4><a href="${esc(p.sourceUrl)}" target="_blank" rel="noopener">${esc(p.titleZh)}</a></h4><p>${esc(p.angle||p.summaryZh)}</p><p class="stars">${stars(p.score)}</p></div>`).join('')}</div></div>`:'';
  const byDay={};
  rest.forEach(p=>{const d=new Date(p.publishedAt).toLocaleDateString('zh-CN',{timeZone:'Asia/Shanghai',month:'long',day:'numeric',weekday:'long'});(byDay[d]=byDay[d]||[]).push(p)});
  $('#list').innerHTML=Object.entries(byDay).map(([d,ps])=>`<h2 class="day">${d}</h2><div class="columns">${ps.map(p=>`<article class="story">
    ${st(p.id).done?'<span class="stamp">已做视频</span>':st(p.id).read?'':'<span class="stamp">未读</span>'}
    ${meta(p)}
    <h3><a href="${esc(p.sourceUrl)}" target="_blank" rel="noopener">${esc(p.titleZh)}</a></h3>
    ${fig(p)}<p>${esc(p.summaryZh)}</p>${angle(p)}${actions(p)}
  </article>`).join('')}</div>`).join('');
}
document.addEventListener('click',e=>{
  const b=e.target.closest('button[data-act]');if(!b)return;
  const id=b.dataset.id,s=st(id);
  if(b.dataset.act==='body'){document.getElementById('body-'+id).classList.toggle('hidden');s.read=true;save();return}
  if(b.dataset.act==='fav')s.fav=!s.fav;
  if(b.dataset.act==='read')s.read=!s.read;
  if(b.dataset.act==='done')s.done=!s.done;
  save();render();
});
['search','onlyUnread','onlyFav','hideDone','sort'].forEach(id=>document.getElementById(id).addEventListener('input',render));
$('#copyBrief').onclick=async()=>{
  const md='# Warframe 情报简报\n\n'+filtered().map(p=>`## ${p.titleZh}\n- 分类：${p.category}｜视频价值：${stars(p.score)}${p.deadlineAt?'｜截止：'+fmt(p.deadlineAt):''}\n- 摘要：${p.summaryZh}\n- 视频角度：${p.angle||''}\n- 原文：${p.sourceUrl}\n`).join('\n');
  try{await navigator.clipboard.writeText(md);$('#copyBrief').textContent='已复制 ✓'}catch(e){prompt('复制下面的简报：',md)}
  setTimeout(()=>$('#copyBrief').textContent='复制简报给 Orca',2000);
};
$('#dateline').textContent=new Date().toLocaleDateString('zh-CN',{timeZone:'Asia/Shanghai',year:'numeric',month:'long',day:'numeric',weekday:'long'});
fetch('data/posts.json').then(r=>r.json()).then(d=>{
  posts=d.posts;
  const cats=['全部',...new Set(posts.map(p=>p.category))];
  $('#cats').innerHTML=cats.map(c=>`<button data-cat="${esc(c)}" class="${c===cat?'on':''}">${esc(c)}</button>`).join('');
  document.querySelectorAll('#cats button').forEach(b=>b.onclick=()=>{cat=b.dataset.cat;document.querySelectorAll('#cats button').forEach(x=>x.classList.toggle('on',x===b));render()});
  render();
}).catch(()=>{$('#front').innerHTML='<div class="empty">动态数据加载失败，请刷新。</div>'});
