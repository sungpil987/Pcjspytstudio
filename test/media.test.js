const {timeline}=require('../media'),assert=require('node:assert/strict'),C=require('../assets/lyrics-core')
for(const fps of [15,24,30])for(const offset of [-.2,0,.15]){
 const cues=[{start:0,end:.32},{start:.32,end:.72},{start:1,end:1.2}]
 const {text}=timeline({fps,cues,offset},2)
 let f=0
 for(const [,num,time] of text.matchAll(/file '(-?\d+).png'\noption framerate \d+\nduration ([\d.]+)/g)){
  for(let i=0;i<Math.round(+time*fps);i++)assert.equal(+num,C.at(cues,f++/fps,offset))
 }
 assert.equal(f,2*fps)
}
