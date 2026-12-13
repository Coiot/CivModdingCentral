import {spawn} from 'node:child_process';
import {createServer} from 'node:http';
import {mkdtemp,mkdir,readFile,readdir,stat} from 'node:fs/promises';
import {join,dirname,extname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {tmpdir,homedir} from 'node:os';
import assert from 'node:assert/strict';
import {PNG} from 'pngjs';
const root=dirname(dirname(fileURLToPath(import.meta.url))),dist=process.env.CIV_ICON_DIST || join(root,'dist');
const work=await mkdtemp(join(tmpdir(),'cmc-civ-render-'));await mkdir(join(work,'downloads'));
const server=createServer(async(req,res)=>{try{let path=resolve(dist,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(!path.startsWith(dist+'/'))path=join(dist,'index.html');try{if(!(await stat(path)).isFile())path=join(dist,'index.html');}catch{path=join(dist,'index.html');}res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.json':'application/json'})[extname(path)]||'application/octet-stream');res.end(await readFile(path));}catch{res.writeHead(500);res.end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const base=`http://127.0.0.1:${server.address().port}`;
let browser=process.env.CIV_ICON_BROWSER;
if(!browser){const cache=join(homedir(),'Library/Caches/ms-playwright');const versions=(await readdir(cache)).filter(n=>/^chromium-\d+$/.test(n)).sort((a,b)=>Number(b.split('-')[1])-Number(a.split('-')[1]));browser=join(cache,versions[0],'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing');}
const proc=spawn(browser,['--headless','--no-sandbox','--disable-gpu','--no-first-run','--no-default-browser-check',`--user-data-dir=${join(work,'profile')}`,'--remote-debugging-port=0','about:blank'],{stdio:['ignore','ignore','pipe']});
let socket;
try{
 const address=await new Promise((resolve,reject)=>{let stderr='';const timer=setTimeout(()=>reject(new Error('Browser startup timeout')),20000);proc.stderr.on('data',chunk=>{stderr+=chunk;const m=stderr.match(/DevTools listening on (ws:\/\/[^\s]+)/);if(m){clearTimeout(timer);resolve(m[1]);}});proc.on('error',reject);proc.on('exit',code=>reject(new Error('Browser exit '+code)));});
 socket=new WebSocket(address);await new Promise((r,j)=>{socket.addEventListener('open',r,{once:true});socket.addEventListener('error',j,{once:true});});
 let next=0;const pending=new Map(),errors=[];
 socket.addEventListener('message',({data})=>{const m=JSON.parse(data);if(m.id){const job=pending.get(m.id);if(job){pending.delete(m.id);clearTimeout(job.timer);m.error?job.reject(new Error(JSON.stringify(m.error))):job.resolve(m.result);}}else if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails);});
 function send(method,params={},sessionId){return new Promise((resolve,reject)=>{const id=++next,timer=setTimeout(()=>{pending.delete(id);reject(new Error('Timeout: '+method));},90000);pending.set(id,{resolve,reject,timer});socket.send(JSON.stringify({id,method,params,...(sessionId?{sessionId}:{})}));});}
 const{targetId}=await send('Target.createTarget',{url:'about:blank'});const{sessionId}=await send('Target.attachToTarget',{targetId,flatten:true});const page=(m,p={})=>send(m,p,sessionId);
 async function evaluate(expression){const r=await page('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw new Error(JSON.stringify(r.exceptionDetails));return r.result.value;}
 async function wait(expression){for(let i=0;i<200;i++){if(await evaluate(expression))return;await new Promise(r=>setTimeout(r,150));}throw new Error('Wait failed: '+expression+'\n'+JSON.stringify({errors, state:await evaluate(`({url:location.href,text:document.body.innerText,storage:Object.keys(localStorage)})`)}));}
 await page('Page.enable');await page('Runtime.enable');await page('Network.enable');await page('Network.setBlockedURLs',{urls:['https://*']});await page('Emulation.setDeviceMetricsOverride',{width:1400,height:1100,deviceScaleFactor:1,mobile:false});await send('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:join(work,'downloads')});
 await page('Page.addScriptToEvaluateOnNewDocument',{source:`if(!localStorage.getItem('cmc:civ-icon-maker:source:v2')){const c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d');x.fillStyle='white';x.fillRect(64,64,128,128);localStorage.setItem('cmc:civ-icon-maker:source:v2',JSON.stringify({version:2,sourceName:'Regression.png',sourceDataUrl:c.toDataURL()}));localStorage.setItem('cmc:civ-icon-maker:settings:v2',JSON.stringify({version:2,primaryColor:'#000000',iconColor:'#ffffff',iconScale:1,iconOffsetX:0,iconOffsetY:0,swiatloEnabled:false,rendererProfile:'cmc-legacy-v1',exportSize:32,outputKind:'alpha'}));}`});
 await page('Page.navigate',{url:base+'/civ-icon-maker'});
 await wait(`!!document.querySelector('.civ-icon-history-step')`);
 assert.equal(await evaluate(`!!document.querySelector('[aria-label="Output kind"],[aria-label="Rendering finish"],[aria-label="Export size"]')`),false);
 const click = text => evaluate(`[...document.querySelectorAll('button')].find(b=>b.textContent.trim()===${JSON.stringify(text)}).click()`);
 const download = async kind => {
  await click('Download PNG');
  const dir=join(work,'downloads');
  for(let i=0;i<200;i++){const files=await readdir(dir);const name=files.find(n=>n.endsWith('_'+kind+'_256.png'));if(name)return PNG.sync.read(await readFile(join(dir,name)));await new Promise(r=>setTimeout(r,150));}
  throw Error('Missing 256px '+kind+' download');
 };
 const icon=await download('icon');assert.equal(icon.width,256);assert.equal(icon.height,256);assert.equal(icon.data[3],0);
 // Coverage samples from the approved 256px disk. RGB is artwork dependent;
 // the silhouette is not. Allow a single level for browser rounding.
 for (const [x,y,alpha] of [[78,57,84],[84,53,53],[99,46,43],[104,45,183],[113,43,193]]) {
  assert.ok(Math.abs(icon.data[(y*256+x)*4+3]-alpha)<=1, `disk coverage at ${x},${y}`);
 }
 assert.equal(icon.data[(48*256+128)*4+3],255,'old alpha sessions must export a painted disk');
 await evaluate(`const bg=document.querySelector('.color-hex-input');bg.value='#017f20';bg.dispatchEvent(new Event('input',{bubbles:true}))`);
 await wait(`document.querySelectorAll('.civ-icon-history-step').length===2`);
 const current=await evaluate(`document.querySelector('.civ-icon-history-step[aria-current]').textContent`);
 assert.match(current,/Background #017F20/);assert.doesNotMatch(current,/Symbol|Scale|X |Y /);
 await click('Undo');await wait(`document.querySelector('.color-hex-input').value.toLowerCase()==='#000000'`);
 await click('Redo');await wait(`document.querySelector('.color-hex-input').value.toLowerCase()==='#017f20'`);
 assert.deepEqual(errors,[]);
 console.log('Verified 256px PNG export, old-session migration, colored disk and change-only history.');
 await send('Browser.close');
}finally{socket?.close();proc.kill();await new Promise(r=>server.close(r));}
