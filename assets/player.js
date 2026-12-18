/* SOYS Prime Personal persistent music player.
   Playlist data: music/playlist.json (albums -> tracks).
   Local edits (added tracks / hidden tracks) live in localStorage only;
   permanent changes are made by editing files in the GitHub repo. */
(function(){
  if(window.top!==window) return; // inside shell iframe: shell owns the player
  const base=document.currentScript.dataset.base||'';
  const LS='soys-music-v1';
  let local=JSON.parse(localStorage.getItem(LS)||'{"added":[],"hidden":[]}');
  let albums=[],queue=[],idx=-1,mode='seq'; // seq | shuffle | repeat-one | repeat-all
  const audio=new Audio(); audio.preload='metadata';
  const bar=document.createElement('div'); bar.id='spp-player';
  bar.innerHTML=`<div class="row">
    <div id="spp-now">🎵 未播放<small>打开音乐栏目选歌</small></div>
    <button id="spp-prev" title="上一首">⏮</button>
    <button id="spp-play" title="播放/暂停">▶</button>
    <button id="spp-next" title="下一首">⏭</button>
    <input id="spp-seek" type="range" min="0" max="100" value="0">
    <span id="spp-time">0:00 / 0:00</span>
    <button id="spp-mode" title="播放模式">顺序</button>
    <input id="spp-vol" type="range" min="0" max="100" value="80" title="音量">
  </div>`;
  document.body.appendChild(bar);
  const $=id=>document.getElementById(id);
  const fmt=s=>isFinite(s)?Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0'):'0:00';
  function saveLocal(){localStorage.setItem(LS,JSON.stringify(local))}
  function allTracks(){
    const list=[];
    albums.forEach(a=>(a.tracks||[]).forEach(t=>{
      const key=a.name+'/'+t.title;
      if(!local.hidden.includes(key))list.push({title:t.title,artist:t.artist||a.artist||'',album:a.name,src:base+'music/'+t.file.replace(/^\.?\//,'')});
    }));
    local.added.forEach(t=>list.push({title:t.title,artist:t.artist||'',album:t.album||'本地添加',src:t.src,local:true}));
    return list;
  }
  function playAt(i){
    if(!queue.length)return;
    idx=(i+queue.length)%queue.length;
    const t=queue[idx];
    audio.src=t.src; audio.play().catch(()=>{});
    $('spp-now').innerHTML='🎵 '+t.title+'<small>'+(t.artist?t.artist+' · ':'')+t.album+'</small>';
    $('spp-play').textContent='⏸';
    window.dispatchEvent(new CustomEvent('spp-now',{detail:t}));
  }
  function next(auto){
    if(!queue.length)return;
    if(auto&&mode==='repeat-one'){playAt(idx);return}
    if(mode==='shuffle'){playAt(Math.floor(Math.random()*queue.length));return}
    if(auto&&mode==='seq'&&idx>=queue.length-1){$('spp-play').textContent='▶';return}
    playAt(idx+1);
  }
  $('spp-play').onclick=()=>{
    if(!audio.src){queue=allTracks();if(queue.length)playAt(0);return}
    if(audio.paused){audio.play();$('spp-play').textContent='⏸'}else{audio.pause();$('spp-play').textContent='▶'}
  };
  $('spp-next').onclick=()=>next(false);
  $('spp-prev').onclick=()=>playAt(idx-1);
  const modes=[['seq','顺序'],['shuffle','随机'],['repeat-all','循环'],['repeat-one','单曲']];
  $('spp-mode').onclick=()=>{
    const i=(modes.findIndex(m=>m[0]===mode)+1)%modes.length;
    mode=modes[i][0];$('spp-mode').textContent=modes[i][1];
    $('spp-mode').classList.toggle('on',mode!=='seq');
  };
  $('spp-vol').oninput=e=>audio.volume=e.target.value/100;
  audio.volume=.8;
  audio.ontimeupdate=()=>{
    if(audio.duration)$('spp-seek').value=audio.currentTime/audio.duration*100;
    $('spp-time').textContent=fmt(audio.currentTime)+' / '+fmt(audio.duration);
  };
  $('spp-seek').oninput=e=>{if(audio.duration)audio.currentTime=e.target.value/100*audio.duration};
  audio.onended=()=>next(true);
  function handle(cmd){
    if(cmd.type==='play-track'){queue=cmd.queue||allTracks();playAt(cmd.index||0)}
    if(cmd.type==='play-album'){queue=allTracks().filter(t=>t.album===cmd.album);playAt(0)}
    if(cmd.type==='play-all'){queue=allTracks();playAt(cmd.shuffle?Math.floor(Math.random()*queue.length):0);if(cmd.shuffle){mode='shuffle';$('spp-mode').textContent='随机';$('spp-mode').classList.add('on')}}
    if(cmd.type==='reload')load();
  }
  window.addEventListener('message',e=>{if(e.data&&e.data.spp)handle(e.data.spp)});
  window.SPP={handle,allTracks:()=>allTracks(),albums:()=>albums,local:()=>local,
    addLocal(t){local.added.push(t);saveLocal();load()},
    removeLocal(i){local.added.splice(i,1);saveLocal();load()},
    hideTrack(key){local.hidden.push(key);saveLocal();load()},
    unhideAll(){local.hidden=[];saveLocal();load()}};
  function load(){
    fetch(base+'music/playlist.json').then(r=>r.json()).then(d=>{
      albums=d.albums||[];
      window.dispatchEvent(new CustomEvent('spp-loaded',{detail:{albums,local}}));
    }).catch(()=>{albums=[];window.dispatchEvent(new CustomEvent('spp-loaded',{detail:{albums,local}}))});
  }
  load();
})();
