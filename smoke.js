const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
module.exports=async({win,dir,bin,media,dialog,app})=>{
 const js=s=>win.webContents.executeJavaScript(s)
 async function wait(condition){
  for(let i=0;i<80;i++){
   await new Promise(resolve=>setTimeout(resolve,250))
   if(await js(condition))return
  }
  throw Error(condition+' failed '+await js('$("notice").textContent+" "+$("jobText").textContent'))
 }
 const local=n=>path.join(dir,n)
 assert.equal(await js('typeof Song.preview'), 'function')
 assert.equal(await js('document.querySelectorAll("nav button").length'),5)
 const ff=media.ff(dir,bin('ffmpeg'))
 await ff('-f','lavfi','-i','anullsrc=r=48000:cl=stereo','-t','2','테스트 sample.wav')
 await ff('-f','lavfi','-i','color=blue:s=320x320','-frames:v','1','test.png')
 await ff('-f','lavfi','-i','testsrc2=size=320x180:rate=30','-t','1','test.mp4')
 await media.execute(bin('whisper-cli'),['-h'],dir)
 fs.writeFileSync(local('test.srt'),'1\n00:00:00,200 --> 00:00:01,500\nSample\n테스트\n')
 async function pick(action,n,condition){
  dialog.showOpenDialog=async()=>({filePaths:[local(n)]})
  await js('Song.pick'+action+'();true')
  await wait('!busy && ('+condition+')')
 }
 await pick('Audio','테스트 sample.wav','duration===2')
 await pick('Subs','test.srt','data.cues.length===1')
 dialog.showSaveDialog=async()=>({filePath:local('result.srt')})
 await js('$("saveSrt").click();true')
 await wait('!busy && $("notice").textContent.includes("result.srt")')
 assert(fs.readFileSync(local('result.srt'),'utf8').includes('테스트'))
 for(const backdrop of ['cover','video']){
  if(backdrop==='cover')await pick('Cover','test.png','hasCover')
  else await pick('Video','test.mp4','hasVideo')
  await js('seekSong(.5,false);true')
  await wait('document.getElementById("preview").width===1280')
  await js('$("proof").click();true')
  await wait('$("review").open && $("reviewPlayer").readyState>=2')
  const duration=await js('$("reviewPlayer").duration')
  assert(Math.abs(duration-2)<.1)
  dialog.showSaveDialog=async()=>({filePath:local(backdrop+'-result.mp4')})
  await js('$("keep").click();true')
  await wait('!busy && $("notice").textContent.includes("'+backdrop+'-result.mp4")')
  assert(fs.statSync(local(backdrop+'-result.mp4')).size>1000)
  console.log('Playback and save passed:',backdrop,duration)
 }
 fs.writeFileSync(path.join(__dirname,'smoke.ok'),'ok')
 app.exit(0)
}
