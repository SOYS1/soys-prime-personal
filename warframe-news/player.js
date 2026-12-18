/* Warframe 情报站专用音乐播放器（只在本栏目内）。
   歌单：music/playlist.json（专辑 -> 曲目），音频文件由 Soy 上传到仓库
   warframe-news/music/<专辑文件夹>/ 下。
   续播：上次曲目、进度、播放模式、音量、队列存 localStorage；
   重新进入情报站时恢复，浏览器禁止自动播放时在首次点击后继续。 */
(function(){
  const LS='soys-wf-music-v1';
  let saved=JSON.parse(localStorage.getItem(LS)||'{}');
  let albums=[],queue=saved.queue||[],idx=(typeof saved.idx==='number'?saved.idx:-1);
  let mode=saved.mode||'seq'; // seq | shuffle | repeat-all | repeat-one
  let local=saved.local||{added:[],hidden:[]};
  let wantResume=!!saved.wasPlaying&&idx>=0;
  const audio=new Audio(); audio.preload='metadata';
  audio.volume=(typeof saved.volume==='number'?saved.volume:.8);
  const esc=s=>(s||'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const fmt=s=>isFinite(s)?Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0'):'0:00';

  const bar=document.createElement('div'); bar.id='wf-player';
  bar.innerHTML=`<div class="row">
    <div id="wf-now">🎵 未播放<small>点「歌单」选歌，边看报纸边听</small></div>
    <button id="wf-prev" title="上一首">⏮</button>
    <button id="wf-play" title="播放/暂停">▶</button>
    <button id="wf-next" title="下一首">⏭</button>
    <input id="wf-seek" type="range" min="0" max="100" value="0">
    <span id="wf-time">0:00 / 0:00</span>
    <button id="wf-mode" title="播放模式">顺序</button>
    <input id="wf-vol" type="range" min="0" max="100" value="${Math.round(audio.volume*100)}" title="音量">
    <button id="wf-list">歌单</button>
  </div>`;
  document.body.appendChild(bar);
  const panel=document.createElement('div'); panel.id='wf-panel'; panel.className='hidden';
  document.body.appendChild(panel);
  const $=id=>document.getElementById(id);
  const modes=[['seq','顺序'],['shuffle','随机'],['repeat-all','循环'],['repeat-one','单曲']];
  function modeLabel(){$('wf-mode').textContent=modes.find(m=>m[0]===mode)[1];$('wf-mode').classList.toggle('on',mode!=='seq')}
  modeLabel();

  function persist(){
    saved={queue,idx,mode,volume:audio.volume,local,
      position:audio.currentTime||saved.position||0,
      wasPlaying:!audio.paused&&!!audio.src};
    localStorage.setItem(LS,JSON.stringify(saved));
  }
  function allTracks(){
    const list=[];
    albums.forEach(a=>(a.tracks||[]).forEach(t=>{
      if(!local.hidden.includes(a.name+'/'+t.title))
        list.push({title:t.title,artist:t.artist||a.artist||'',album:a.name,src:'music/'+t.file.replace(/^\.?\//,'')});
    }));
    local.added.forEach(t=>list.push({title:t.title,artist:t.artist||'',album:'本地添加',src:t.src,local:true}));
    return list;
  }
  function showNow(prefix){
    const t=queue[idx]; if(!t)return;
    $('wf-now').innerHTML='🎵 '+(prefix||'')+esc(t.title)+'<small>'+esc((t.artist?t.artist+' · ':'')+t.album)+'</small>';
  }
  function playAt(i,position){
    if(!queue.length)return;
    idx=(i+queue.length)%queue.length;
    const t=queue[idx];
    audio.src=t.src;
    if(position)audio.addEventListener('loadedmetadata',function h(){audio.currentTime=position;audio.removeEventListener('loadedmetadata',h)});
    audio.play().then(()=>{$('wf-play').textContent='⏸'}).catch(()=>{$('wf-play').textContent='▶';showNow('点播放继续：')});
    showNow(); persist(); renderPanel();
  }
  function next(auto){
    if(!queue.length)return;
    if(auto&&mode==='repeat-one'){playAt(idx);return}
    if(mode==='shuffle'){playAt(Math.floor(Math.random()*queue.length));return}
    if(auto&&mode==='seq'&&idx>=queue.length-1){$('wf-play').textContent='▶';persist();return}
    playAt(idx+1);
  }
  $('wf-play').onclick=()=>{
    if(!audio.src){if(!queue.length)queue=allTracks();playAt(idx>=0?idx:0,saved.position||0);return}
    if(audio.paused){audio.play();$('wf-play').textContent='⏸';showNow()}
    else{audio.pause();$('wf-play').textContent='▶'}
    persist();
  };
  $('wf-next').onclick=()=>next(false);
  $('wf-prev').onclick=()=>playAt(idx-1);
  $('wf-mode').onclick=()=>{
    mode=modes[(modes.findIndex(m=>m[0]===mode)+1)%modes.length][0];
    modeLabel(); persist();
  };
  $('wf-vol').oninput=e=>{audio.volume=e.target.value/100;persist()};
  $('wf-seek').oninput=e=>{if(audio.duration)audio.currentTime=e.target.value/100*audio.duration};
  let lastSave=0;
  audio.ontimeupdate=()=>{
    if(audio.duration)$('wf-seek').value=audio.currentTime/audio.duration*100;
    $('wf-time').textContent=fmt(audio.currentTime)+' / '+fmt(audio.duration);
    if(Date.now()-lastSave>3000){lastSave=Date.now();persist()}
  };
  audio.onended=()=>next(true);
  audio.onpause=persist;
  window.addEventListener('beforeunload',persist);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)persist()});

  // 续播：恢复上次曲目与进度；自动播放被拦时，首次任意点击后继续
  function restore(){
    if(idx<0||!queue[idx])return;
    const t=queue[idx];
    audio.src=t.src;
    audio.addEventListener('loadedmetadata',function h(){
      if(saved.position)audio.currentTime=saved.position;
      $('wf-time').textContent=fmt(audio.currentTime)+' / '+fmt(audio.duration);
      audio.removeEventListener('loadedmetadata',h);
    });
    showNow(wantResume?'上次听到：':'');
    if(wantResume){
      audio.play().then(()=>{$('wf-play').textContent='⏸';showNow()}).catch(()=>{
        showNow('点任意处继续：');
        const resume=()=>{audio.play().then(()=>{$('wf-play').textContent='⏸';showNow()}).catch(()=>{});document.removeEventListener('pointerdown',resume)};
        document.addEventListener('pointerdown',resume);
      });
    }
  }

  function renderPanel(){
    const total=albums.reduce((n,a)=>n+(a.tracks||[]).length,0)+local.added.length;
    let html='<h2>🎵 情报站歌单</h2><p class="sub">边看报纸边听；记住上次进度，下次进来接着听。</p>'
      +'<div class="toolbar"><button id="wf-all">▶ 播放全部</button><button id="wf-shuffle">🔀 随机播放全部</button></div>';
    if(!total){
      html+='<p><b>还没有歌。</b>把音频上传到仓库 <code>warframe-news/music/</code> 下按专辑建文件夹，再编辑 <code>warframe-news/music/playlist.json</code> 登记：</p>'
        +'<pre>{"albums":[{"name":"Tau 原声带","artist":"Warframe","tracks":[\n {"title":"Lifeline","file":"tau-ost/lifeline.mp3"}\n]}]}</pre>';
    }
    albums.forEach(a=>{
      const tracks=(a.tracks||[]).filter(t=>!local.hidden.includes(a.name+'/'+t.title));
      if(!tracks.length)return;
      html+='<div class="album"><h3>'+esc(a.name)+'</h3>'+(a.artist?'<div class="artist">'+esc(a.artist)+'</div>':'')
        +'<p><button data-album="'+esc(a.name)+'">▶ 播放这张专辑</button></p>'
        +tracks.map((t,i)=>{
          const playing=queue[idx]&&queue[idx].title===t.title&&queue[idx].album===a.name;
          return '<div class="track'+(playing?' playing':'')+'" data-title="'+esc(t.title)+'" data-album-name="'+esc(a.name)+'"><span>'+(i+1)+'</span><span class="t">'+esc(t.title)+(t.artist?' <small>'+esc(t.artist)+'</small>':'')+'</span><button class="del" data-hide="'+esc(a.name+'/'+t.title)+'">隐藏</button></div>';
        }).join('')+'</div>';
    });
    if(local.added.length){
      html+='<div class="album"><h3>本地添加</h3><div class="artist">只存在这台浏览器</div>'
        +local.added.map((t,i)=>'<div class="track" data-title="'+esc(t.title)+'" data-album-name="本地添加"><span>'+(i+1)+'</span><span class="t">'+esc(t.title)+'</span><button class="del" data-del-local="'+i+'">删除</button></div>').join('')+'</div>';
    }
    html+='<div class="album"><h3>临时加歌（只存本机）</h3><p class="sub">静态站不能写回仓库；长期保留请按上面方式上传到仓库。</p>'
      +'<input id="wf-add-title" placeholder="歌名"><input id="wf-add-src" placeholder="音频直链，或 music/tau-ost/lifeline.mp3">'
      +'<button id="wf-add">添加</button> <button id="wf-unhide">恢复隐藏曲目</button></div>';
    panel.innerHTML=html;
    panel.querySelector('#wf-all').onclick=()=>{queue=allTracks();playAt(0)};
    panel.querySelector('#wf-shuffle').onclick=()=>{queue=allTracks();mode='shuffle';modeLabel();playAt(Math.floor(Math.random()*queue.length))};
    panel.querySelectorAll('[data-album]').forEach(b=>b.onclick=()=>{queue=allTracks().filter(t=>t.album===b.dataset.album);playAt(0)});
    panel.querySelectorAll('.track').forEach(el=>el.onclick=e=>{
      if(e.target.closest('button'))return;
      queue=allTracks();
      playAt(Math.max(queue.findIndex(t=>t.title===el.dataset.title&&t.album===el.dataset.albumName),0));
    });
    panel.querySelectorAll('[data-hide]').forEach(b=>b.onclick=()=>{local.hidden.push(b.dataset.hide);persist();renderPanel()});
    panel.querySelectorAll('[data-del-local]').forEach(b=>b.onclick=()=>{local.added.splice(+b.dataset.delLocal,1);persist();renderPanel()});
    panel.querySelector('#wf-add').onclick=()=>{
      const title=panel.querySelector('#wf-add-title').value.trim();
      let src=panel.querySelector('#wf-add-src').value.trim();
      if(!title||!src)return;
      if(!/^https?:\/\//.test(src))src=src.replace(/^\.?\//,'');
      local.added.push({title,src});persist();renderPanel();
    };
    panel.querySelector('#wf-unhide').onclick=()=>{local.hidden=[];persist();renderPanel()};
  }
  $('wf-list').onclick=()=>{panel.classList.toggle('hidden');renderPanel()};

  fetch('music/playlist.json').then(r=>r.json()).then(d=>{
    albums=d.albums||[];
    if(!queue.length)queue=allTracks();
    restore(); renderPanel();
  }).catch(()=>{restore();renderPanel()});
})();
