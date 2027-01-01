const fs=require('node:fs'), path=require('node:path'), {spawn}=require('node:child_process')
const C=require('./assets/lyrics-core')
function execute(bin,args,cwd,signal,progress=()=>{}){
 return new Promise((resolve,reject)=>{
  const child=spawn(bin,args,{cwd,signal,windowsHide:true,stdio:['ignore','pipe','pipe']})
  let log='',buf=''
  child.stdout.on('data',chunk=>{
   buf+=chunk
   const lines=buf.split(/\r?\n/);buf=lines.pop()
   for(const line of lines)if(line.startsWith('out_time_us='))progress(Number(line.slice(12))/1000000)
  })
  child.stderr.on('data',s=>{log=(log+s).slice(-16384)})
  child.on('error',reject)
  child.on('close',code=>code?reject(Error('미디어 처리 실패 ('+code+') '+log.slice(-500))):resolve(log))
 })
}
function ff(dir,bin,signal,progress){
 return (...args)=>execute(bin,['-hide_banner','-nostdin','-y','-progress','pipe:1',...args],dir,signal,progress)
}
// A single image per caption change. Align PTS to the exact grid used by the editor.
function timeline(spec,duration){
 const {fps,cues,offset}=spec, length=Math.ceil(duration*fps)
 const points=new Set([0,length])
 for(const cue of cues)for(const t of [cue.start,cue.end]){
  const f=Math.ceil((t+offset-1e-9)*fps)
  if(f>0&&f<length)points.add(f)
 }
 const frames=[...points].sort((a,b)=>a-b)
 let list='ffconcat version 1.0\n',last
 const indices=new Set()
 for(let i=0;i<frames.length-1;i++){
  const index=C.at(cues,frames[i]/fps,offset)
  indices.add(index)
  last="file '"+index+".png'\noption framerate "+fps+"\n"
  list+=last+'duration '+((frames[i+1]-frames[i])/fps).toFixed(9)+'\n'
 }
 return {text:list+last,indices:[...indices]}
}
function encode(spec,state){
 const {width:w,height:h,fps}=spec,kind=state.backdrop,still=kind==='cover'
 const mode=kind==='video'?spec.videoMode:spec.mode
 const scale=type=>'scale='+w+':'+h+':force_original_aspect_ratio='+type+':force_divisible_by=2,'
 const fit=scale('decrease')+'setsar=1',crop=scale('increase')+'crop='+w+':'+h+',setsar=1'
 let filter='[0:v]fps='+fps+','
 if(mode==='soft')filter+='split[one][two];[one]'+crop+',gblur=sigma=28,eq=brightness=-0.16[blur];[two]'+fit+'[center];[blur][center]overlay=(W-w)/2:(H-h)/2'
 else filter+=mode==='fit'?fit+' ,pad='+w+':'+h+':(ow-iw)/2:(oh-ih)/2':crop
 filter+='[bg];[1:v]fps='+fps+',format=rgba[sub];[bg][sub]overlay=0:0:format=auto,format=yuv420p[out]'
 return [...(still?['-loop','1','-framerate',String(fps)]:['-stream_loop','-1']),'-i',state[kind+'Path'],
  '-f','concat','-safe','0','-i','overlay.txt','-i',state.audioPath,'-filter_complex',filter,'-map','[out]','-map','2:a:0','-t',String(state.duration/1000),
  '-c:v','libx264','-preset','veryfast','-crf','17','-pix_fmt','yuv420p','-c:a','aac','-b:a','256k','-movflags','+faststart','output.mp4']
}
function levels(file){
 const fd=fs.openSync(file,'r'), buf=Buffer.alloc(19200),out=[]
 try{
  let n
  while((n=fs.readSync(fd,buf,0,buf.length,null))){
   let sum=0
   for(let i=0;i<n-1;i+=2)sum+=buf.readInt16LE(i)**2
   out.push(Math.sqrt(sum*2/n))
  }
 }finally{fs.closeSync(fd)}
 return out
}
module.exports={ff,execute,encode,timeline,levels}
