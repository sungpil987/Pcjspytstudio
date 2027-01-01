const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
module.exports=async({win,dir,bin,media,stage,app,load})=>{
 const js=s=>win.webContents.executeJavaScript(s)
 assert.equal(await js('typeof Song.preview'), 'function')
 assert.equal(await js('document.querySelectorAll("nav button").length'),5)
 const ff=media.ff(dir,bin('ffmpeg'))
 await ff('-f','lavfi','-i','anullsrc=r=48000:cl=stereo','-t','2','audio.wav')
 await ff('-f','lavfi','-i','color=blue:s=320x320','-frames:v','1','cover.png')
 await ff('-f','lavfi','-i','testsrc2=size=320x180:rate=30','-t','1','video.mp4')
 await media.execute(bin('whisper-cli'),['-h'],dir)
 const spec=await js(`(()=>{
  duration=2;audioReady=true;hasCover=true;
  data.cues=C.parse("1\\n00:00:00,200 --> 00:00:01,500\\nSample\\n테스트",2)
  if(data.cues.length!==1)throw Error("parse")
  setFields();status();preview(true);return spec()
 })()`)
 for(const backdrop of ['cover','video']){
  const state={backdrop,duration:2000,audioPath:path.join(dir,'audio.wav'),coverPath:path.join(dir,'cover.png'),videoPath:path.join(dir,'video.mp4')}
  fs.writeFileSync(path.join(dir,'project.json'),JSON.stringify({...state,cover:true,video:true,audioReady:true,draft:JSON.stringify(spec)}))
  load(JSON.parse(fs.readFileSync(path.join(dir,'project.json'))))
  await js('location.reload();true').catch(()=>{})
  await new Promise(resolve=>setTimeout(resolve,1400))
  await js('Song.proof(JSON.stringify(spec()));true')
  for(let n=0;n<100;n++){
   await new Promise(resolve=>setTimeout(resolve,300))
   if(await js('$("review").open && $("reviewPlayer").readyState>=2'))break
   if(n===99)throw Error('export or playback failed '+await js('$("notice").textContent'))
  }
  const duration=await js('$("reviewPlayer").duration')
  assert(Math.abs(duration-2)<.1)
  console.log('Playback passed:',backdrop,duration)
 }
 fs.writeFileSync(path.join(__dirname,'smoke.ok'),'ok')
 app.exit(0)
}
