const {contextBridge,ipcRenderer:ipc}=require('electron')
contextBridge.exposeInMainWorld('host',{
 read:(action,arg)=>ipc.sendSync('read',action,arg),
 run:(action,...args)=>ipc.invoke('run',action,...args),
 listen:fn=>ipc.on('event',(_,type,payload)=>fn(type,payload))
})
