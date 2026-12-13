import {spawn} from 'node:child_process';
import {access} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {createConnection} from 'node:net';
import './generate-stages.mjs';
const root=fileURLToPath(new URL('../',import.meta.url));
const port=Number(process.env.AYA_WAM_PORT??5190);
if(!Number.isInteger(port)||port<1||port>65535)throw new Error('Port invalide.');
await access(path.join(root,'node_modules/@aya/stage-kit/package.json'));
await access(path.join(root,'node_modules/wam3dgenerator/dist/index.js')).catch(()=>{throw new Error('La dépendance wam3dgenerator doit être compilée. Voir AYA_INTEGRATION.md.');});
const children=[];
const start=(args,cwd=root)=>{const child=spawn(process.execPath,args,{cwd,stdio:'inherit',windowsHide:true});children.push(child);return child;};
// Reuse an occupied API port even when the machine is too busy for a fast HTTP response.
const apiReady=await new Promise(resolve=>{
 const socket=createConnection({host:'127.0.0.1',port:3000});
 const done=value=>{socket.destroy();resolve(value);};
 socket.once('connect',()=>done(true));
 socket.once('error',error=>done(error.code!=='ECONNREFUSED'));
 socket.setTimeout(5000,()=>done(true));
});
if(!apiReady)start(['server.js'],path.join(root,'server-config'));
console.log('WAM JAM Party : http://127.0.0.1:'+port+'/');
console.log('Continue as Guest → Temporary Session → A → Open/Close shop menu → Stages');
const client=start(['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port',String(port),'--strictPort','--configLoader','runner']);
const stop=()=>children.forEach(child=>{if(child.exitCode===null)child.kill();});
process.on('SIGINT',()=>{stop();process.exit(0);});process.on('SIGTERM',()=>{stop();process.exit(0);});
client.on('exit',code=>{stop();process.exitCode=code??1;});
