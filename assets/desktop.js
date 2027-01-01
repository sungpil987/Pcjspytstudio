'use strict'
const Song=(()=>{
 const el=id=>document.getElementById(id)
 const audio=new Audio(),image=new Image(),video=document.createElement('video')
 video.muted=true;video.loop=true
 let current={},serial=0,face,loaded=Promise.resolve(),output
 const run=(action,...args)=>host.run(action,...args).catch(e=>notify(e.message))
 function refresh(){preview(true)}
 image.onload=refresh
 video.onloadeddata=refresh
 video.onseeked=()=>{if(!playing)refresh()}
 function sync(s){
  if(current.audioURL!==s.audioURL){audio.pause();audio.src=s.audioURL||''}
  if(current.coverURL!==s.coverURL)image.src=s.coverURL||''
  const movie=s.backdrop==='cover'?null:s[s.backdrop+'URL']
  if(movie!==current.movie){video.pause();video.removeAttribute('src');if(movie)video.src=movie;video.load()}
  if(current.fontURL!==s.fontURL){
   if(face)document.fonts.delete(face)
   face=null
   if(s.fontURL){
    const next=new FontFace('JogicCustom','url("'+s.fontURL+'")')
    loaded=next.load().then(f=>{if(current.fontURL===s.fontURL){face=f;document.fonts.add(f);refresh()}}).catch(()=>notify('폰트를 열지 못해 기본 글꼴로 표시해요.'))
   }
  }
  current={...s,movie}
 }
 host.listen((type,o)=>{
  if(['audio','backdrop','font'].includes(type))sync(o)
  if(type==='review'){
   el('reviewPlayer').src=o.url;el('review').showModal();return
  }
  songEvent(type,JSON.stringify(o))
 })
 el('review').onclose=()=>el('reviewPlayer').pause()
 el('dismiss').onclick=()=>el('review').close()
 el('keep').onclick=()=>{el('review').close();run('saveReview')}
 const sections=[...document.querySelectorAll('section.card')]
 const tabs=['음원','배경','가사','스타일','저장'].map((name,i)=>{
  const button=document.createElement('button')
  button.textContent=name
  button.onclick=()=>{
   sections.forEach((s,n)=>{s.hidden=n!==i;tabs[n].classList.toggle('chosen',n===i)})
   document.querySelector('article').scrollTop=0
  }
  document.querySelector('nav').append(button);return button
 })
 tabs[0].click()
 window.addEventListener('keydown',e=>{
  if(busy||document.querySelector('dialog[open]')||/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)||e.altKey||e.ctrlKey||e.metaKey)return
  if(e.code==='Space'){e.preventDefault();if(!e.repeat)toggleSong()}
  if(['ArrowLeft','ArrowRight'].includes(e.code)){e.preventDefault();seekSong(at+(e.code==='ArrowLeft'?-1:1)*(e.shiftKey?1/+data.fps:1))}
 })
 window.addEventListener('beforeunload',()=>{syncFields();host.read('save',JSON.stringify(data))})
 function captions(ctx,s,index){
  const cue=s.cues[index];if(!cue)return
  const w=s.width,h=s.height
  let size=h*s.size,lines=[],widest=0
  const font=en=>ctx.font=(en&&s.italic?'italic ':'')+(face?'':'bold ')+size+'px JogicCustom, "Malgun Gothic", sans-serif'
  for(let attempt=0;attempt<30;attempt++){
   lines=[];widest=0
   for(const [en,raw] of [[true,s.english&&cue.en],[false,s.korean&&cue.ko]]){
    if(!raw)continue
    font(en)
    function add(str){if(str.trim()){lines.push([en,str.trim()]);widest=Math.max(widest,ctx.measureText(str.trim()).width)}}
    for(const para of raw.split('\n')){
     let line=''
     for(const word of para.split(/(\s+)/)){
      if(ctx.measureText(line+word).width>w*.89){add(line);line=''}
      for(const ch of word){
       if(ctx.measureText(line+ch).width>w*.89){add(line);line=''}
       line+=ch
      }
     }
     add(line)
    }
   }
   if(lines.length*size*1.27<=h*.37&&lines.length<=8||size<=h*.012)break
   size*=.93
  }
  if(!lines.length)return
  const step=size*1.22,pad=size*.24,bottom=h*(1-s.margin),top=bottom-lines.length*step-pad*2
  ctx.fillStyle='rgba(0,0,0,'+s.opacity+')';ctx.fillRect((w-widest)/2-pad,top,widest+2*pad,bottom-top)
  ctx.textAlign='center';ctx.lineJoin='round';ctx.lineWidth=Math.max(1,size*.09);ctx.strokeStyle='#000b';ctx.fillStyle=s.color
  lines.forEach(([en,line],i)=>{font(en);const y=top+pad+size+i*step;ctx.strokeText(line,w/2,y);ctx.fillText(line,w/2,y)})
 }
 window.captionPNG=index=>{
  const c=document.createElement('canvas');c.width=output.width;c.height=output.height
  captions(c.getContext('2d'),output,index)
  return c.toDataURL().split(',')[1]
 }
 function draw(raw,t,index){
  const s=JSON.parse(raw),w=s.width,h=s.height,c=el('preview')
  el('format').textContent=w+' × '+h+'   /   '+s.fps+' fps'
  c.width=w;c.height=h
  const ctx=c.getContext('2d'),movie=current.movie
  const src=movie?video:image,x=movie?video.videoWidth:image.naturalWidth,y=movie?video.videoHeight:image.naturalHeight
  ctx.fillStyle='#080a0e';ctx.fillRect(0,0,w,h)
  if(movie&&Number.isFinite(video.duration)&&video.duration>0){
   const target=t%video.duration
   if(!video.seeking&&Math.abs(video.currentTime-target)>(playing?.09:.001))video.currentTime=target
   if(playing&&video.paused)video.play().catch(()=>{})
   if(!playing)video.pause()
  }
  if(x&&y&&(!movie||video.readyState>=2)){
   const mode=current.backdrop==='video'?s.videoMode:s.mode
   function paint(scale){ctx.drawImage(src,(w-x*scale)/2,(h-y*scale)/2,x*scale,y*scale)}
   if(mode==='soft'){ctx.filter='blur(28px) brightness(.72)';paint(Math.max(w/x,h/y)*1.1);ctx.filter='none'}
   paint((mode==='crop'?Math.max:Math.min)(w/x,h/y))
  }else if(!movie){
   ctx.textAlign='center';ctx.fillStyle='#68748a';ctx.font='bold '+h*.05+'px Arial';ctx.fillText('JOGIC',w/2,h*.47)
   ctx.font=h*.026+'px sans-serif';ctx.fillText('배경 탭에서 커버나 영상을 선택하세요',w/2,h*.54)
  }
  captions(ctx,s,index)
  for(const k of ['manual','timing'])if(el(k+'Box').open){
   const copy=el(k+'Preview');copy.width=w;copy.height=h;copy.getContext('2d').drawImage(c,0,0)
  }
 }
 sync(host.read('state'))
 const api={
  state:()=>JSON.stringify(current),voiceState:()=>JSON.stringify(host.read('voice')),pasteText:()=>host.read('paste'),
  save:v=>host.read('save',v),copy:v=>host.read('copy',v),preview:draw,
  play(ms){const id=++serial;audio.currentTime=ms/1000;audio.play().catch(e=>{if(serial===id)notify(e.message)});return id},
  pause(){audio.pause();video.pause()},
  clock:()=>[audio.currentTime*1000,audio.paused?0:1,serial].join(',')
 }
 for(const key of ['proof','render'])api[key]=async raw=>{output=JSON.parse(raw);await loaded;run(key,raw)}
 for(const key of 'autoPrepare backdrop cancel close cover defaultFont findLyrics pickAudio pickCover pickFont pickSubs pickVideo prepareAudio saveSubs search subtitleDownload subtitleSearch subtitleSite translate voiceInstall voiceSync webSearch'.split(' '))api[key]=(...args)=>run(key,...args)
 return api
})()
