const {app,BrowserWindow,dialog,ipcMain,clipboard,shell}=require('electron')
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url')
const media=require('./media'),online=require('./online')
const test=process.argv.includes('--smoke-test')
if(test){app.disableHardwareAcceleration();app.setPath('userData',fs.mkdtempSync(path.join(app.getPath('temp'),'JogicTest-')))}
const dir=app.getPath('userData'),file=n=>path.join(dir,n),stage=file('frames')
const bin=n=>path.join(__dirname,'vendor',n+'.exe')
let win,state={},covers=[],job,proof,searchJob
const send=(type,payload={})=>win.webContents.send('event',type,payload)
function persist(){
 fs.writeFileSync(file('project.tmp'),JSON.stringify(state))
 fs.renameSync(file('project.tmp'),file('project.json'))
}
function snapshot(){
 const out={...state}
 for(const key of ['audio','font','cover','video','gif']){
  if(state[key+'Path'])out[key+'URL']=pathToFileURL(state[key+'Path']).href+'?v='+state[key+'Version']
 }
 return out
}
function setPath(key,name){
 state[key+'Path']=name?file(name):null
 state[key+'Version']=Date.now()
}
function update(type,extra={}){
 persist();send(type,{...snapshot(),...extra})
}
ipcMain.on('read',(e,action,arg)=>{
 e.returnValue=''
 if(action==='state')e.returnValue=snapshot()
 if(action==='save'){state.draft=arg;persist()}
 if(action==='paste')e.returnValue=clipboard.readText()
 if(action==='copy'){clipboard.writeText(arg);send('copied',{message:'가사 복사 완료'})}
 if(action==='voice')e.returnValue={available:fs.existsSync(bin('whisper-cli')),installed:[...online.hashes.keys()].filter(id=>fs.existsSync(file('ggml-'+id+'.bin')))}
})
async function save(name,ext,source,text){
 const res=await dialog.showSaveDialog(win,{defaultPath:path.basename(name).replace(/[<>:"/\\|?*]/g,'_')+'.'+ext,filters:[{name:ext,extensions:[ext]}]})
 if(res.canceled)return
 if(source)await fs.promises.copyFile(source,res.filePath)
 else await fs.promises.writeFile(res.filePath,'\ufeff'+text)
 send('saved',{message:'저장 완료 · '+res.filePath})
}
const types={Audio:'mp3 wav flac m4a ogg aac mp4 opus webm wma',Cover:'jpg jpeg png gif webp bmp',Video:'mp4 mov mkv webm avi m4v',Font:'ttf otf',Subs:'srt lrc txt'}
async function pick(type,ff){
 const r=await dialog.showOpenDialog(win,{properties:['openFile'],filters:[{name:type,extensions:types[type].split(' ')}]})
 if(r.canceled)return
 const src=r.filePaths[0],name=path.basename(src)
 if(type==='Subs'){
  if(fs.statSync(src).size>8000000)throw Error('자막 파일이 너무 커요')
  return send('subfile',{text:fs.readFileSync(src,'utf8')})
 }
 if(type==='Font'){
  fs.copyFileSync(src,file('font.dat'));setPath('font','font.dat');state.fontName=name
  return update('font',{name})
 }
 if(type==='Audio'){
  searchJob?.abort()
  const log=await ff('-i',src,'-map','0:a:0','-ar','48000','-ac','2','-c:a','pcm_s16le','-map_metadata','-1','new.wav')
  const duration=Math.round((fs.statSync(file('new.wav')).size-78)/192)
  if(duration<=0)throw Error('음원을 읽지 못했어요')
  fs.renameSync(file('new.wav'),file('audio.wav'))
  state={name,duration,artist:log.match(/^\s*artist\s*:\s*(.+)$/im)?.[1]?.trim(),title:log.match(/^\s*title\s*:\s*(.+)$/im)?.[1]?.trim(),
   audioReady:true,backdrop:'cover',fontName:state.fontName,fontPath:state.fontPath,fontVersion:state.fontVersion,
   draft:JSON.stringify({...JSON.parse(state.draft||'{}'),cues:[],artist:'',title:'',autoNote:''})}
  setPath('audio','audio.wav')
  if(/attached pic/.test(log)){
   try{await cover(src,ff)}catch{}
  }
  return update('audio')
 }
 if(type==='Cover'&&!/\.gif$/i.test(name))await cover(src,ff)
 else{
  const k=type==='Video'?'video':'gif'
  await ff('-i',src,'-an','-vf','scale=min(1920\\,iw):min(1920\\,ih):force_original_aspect_ratio=decrease:force_divisible_by=2,setsar=1,fps=30','-pix_fmt','yuv420p','-c:v','libx264','-preset','veryfast','-crf','16','new.mp4')
  const log=await ff('-i','new.mp4','-map','0:v','-c','copy','-f','null','-')
  const frames=Number([...log.matchAll(/frame=\s*(\d+)/g)].at(-1)?.[1])
  if(!frames)throw Error('영상 길이 확인 실패')
  fs.renameSync(file('new.mp4'),file(k+'.mp4'))
  setPath(k,k+'.mp4');state[k]=true;state[k+'Name']=name;state[k+'Frames']=frames
  state[k+'Duration']=Math.round(frames*1000/30);state.backdrop=k
 }
 update('backdrop')
}
async function cover(src,ff){
 await ff('-i',src,'-frames:v','1','-vf','scale=min(3840\\,iw):min(3840\\,ih):force_original_aspect_ratio=decrease','new.png')
 fs.renameSync(file('new.png'),file('cover.png'))
 state.backdrop='cover';state.cover=true;setPath('cover','cover.png')
}
async function exportMovie(action,arg,signal){
 const spec=JSON.parse(arg)
 if(![15,24,30].includes(spec.fps)||![720,1080].includes(spec.height)||spec.width!==spec.height*16/9)throw Error('출력 설정 오류')
 const tl=media.timeline(spec,state.duration)
 fs.mkdirSync(stage,{recursive:true})
 fs.writeFileSync(path.join(stage,'overlay.txt'),tl.text)
 try{
  for(const [i,index] of tl.indices.entries()){
   signal.throwIfAborted()
   const result=await win.webContents.executeJavaScript('captionPNG('+index+')')
   fs.writeFileSync(path.join(stage,index+'.png'),Buffer.from(result,'base64'))
   send('progress',{value:Math.floor(10*(i+1)/tl.indices.length)})
  }
  await media.ff(stage,bin('ffmpeg'),signal,t=>send('progress',{value:Math.min(100,10+Math.floor(90000*t/state.duration))}))(...media.encode(spec,state))
  const out=file('review-'+Date.now()+'.mp4')
  fs.renameSync(path.join(stage,'output.mp4'),out)
  proof={out,title:spec.title||'Jogic'}
  if(action==='proof')send('review',{url:pathToFileURL(out).href})
  else await save(proof.title,'mp4',out)
 }finally{fs.rmSync(stage,{recursive:true,force:true})}
}
const labels={search:'검색',findLyrics:'여러 곳에서 가사 검색',autoPrepare:'가사 자동 싱크',voiceSync:'음원 가사 인식',voiceInstall:'음성 모델 다운로드',subtitleSearch:'OpenSubtitles 검색',subtitleDownload:'SRT 가져오기',render:'영상 출력',proof:'영상 출력',translate:'번역'}
ipcMain.handle('run',async(_,action,...args)=>{
 const [a,b,c,d]=args
 if(action==='cancel'){job?.abort();return}
 if(action==='close'){win.close();return}
 if(action==='webSearch'||action==='subtitleSite'){
  return shell.openExternal(action==='subtitleSite'?'https://www.opensubtitles.com/':(['https://www.google.com/search?q=','https://www.bing.com/search?q=','https://duckduckgo.com/?q='][b]+encodeURIComponent(a)))
 }
 if(action==='search'){
  searchJob?.abort()
  searchJob=new AbortController()
  const signal=searchJob.signal
  if(test)return
  await Promise.all([
   online.lookup(a,b,signal,false).then(found=>{
    if(!signal.aborted)send('search',{...found,token:c})
   }),
   online.artwork(a,b,signal).catch(()=>[]).then(art=>{
    if(signal.aborted)return
    covers=art
    send('covers',{token:c,covers:art.map(({title,year},id)=>({id,title,year}))})
   })
  ])
  return
 }
 if(job)return
 job=new AbortController()
 const signal=job.signal,ff=media.ff(dir,bin('ffmpeg'),signal)
 send('working',{message:labels[action]||'파일 처리 중'})
 try{
  if(action.startsWith('pick')&&Object.hasOwn(types,action.slice(4)))return await pick(action.slice(4),ff)
  switch(action){
   case 'render':case 'proof':return await exportMovie(action,a,signal)
   case 'saveReview':return await save(proof.title,'mp4',proof.out)
   case 'saveSubs':return await save(b.replace(/\.srt$/i,''),'srt',null,a)
   case 'defaultFont':setPath('font',null);state.fontName='';return update('font',{name:''})
   case 'backdrop':if(['cover','gif','video'].includes(a)&&state[a])state.backdrop=a;return update('backdrop')
   case 'cover':{
    const r=await online.request(covers[a].url,signal)
    fs.writeFileSync(file('art.img'),Buffer.from(await r.arrayBuffer()))
    await cover('art.img',ff);return update('backdrop')
   }
   case 'findLyrics':case 'autoPrepare':{
    const result=await online.lookup(a,b,signal,true)
    signal.throwIfAborted()
    if(action==='autoPrepare')result.levels=media.levels(file('audio.wav'))
    return send(action==='autoPrepare'?'autoReady':'lyricResults',result)
   }
   case 'voiceInstall':case 'voiceSync':return await online.whisper({id:a,install:action==='voiceInstall',dir,bin:bin('whisper-cli'),ff,signal,send})
   case 'subtitleSearch':case 'subtitleDownload':return send(action==='subtitleSearch'?'subtitleResults':'subtitleReady',await online.subtitles(a,b,signal,action==='subtitleDownload'))
   case 'translate':return send('translation',await online.translate(a,d,signal))
   case 'prepareAudio':return update('audioReady')
  }
 }catch(e){send('error',{message:signal.aborted?'작업을 취소했어요.':e.message})}
 finally{job=null;send('idle')}
})
if(!app.requestSingleInstanceLock())app.quit()
else app.whenReady().then(async()=>{
 for(const n of fs.readdirSync(dir))if(/^review-\d+\.mp4$/.test(n))fs.rmSync(file(n),{force:true})
 try{state=JSON.parse(fs.readFileSync(file('project.json'),'utf8'))}catch{}
 win=new BrowserWindow({width:1500,height:940,minWidth:960,minHeight:650,backgroundColor:'#101217',show:!test,webPreferences:{preload:path.join(__dirname,'preload.js'),sandbox:true,contextIsolation:true,nodeIntegration:false,backgroundThrottling:false}})
 win.removeMenu()
 win.webContents.setWindowOpenHandler(()=>({action:'deny'}))
 win.webContents.on('will-navigate',e=>e.preventDefault())
 win.webContents.session.setPermissionRequestHandler((_,__,cb)=>cb(false))
 win.on('closed',()=>{job?.abort();app.quit()})
 await win.loadFile(path.join(__dirname,'assets','lyrics.html'))
 if(test)await require('./smoke')({win,dir,bin,media,dialog,app})
}).catch(e=>{console.error(e);app.exit(1)})
