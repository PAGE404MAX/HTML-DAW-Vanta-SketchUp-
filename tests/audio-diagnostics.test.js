/* Optional real-browser integration: serve the app and set NODE_PATH/CHROME_PATH. */
const assert=require('node:assert/strict'),puppeteer=require('puppeteer-core');
const wait=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH,headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--autoplay-policy=no-user-gesture-required']});
 const page=await browser.newPage(),errors=[],requests=[];page.on('pageerror',e=>errors.push(e.message));
 async function click(sel){const el=await page.$(sel);assert(el,'missing '+sel);await el.scrollIntoView();const r=await el.boundingBox();assert(r,'hidden '+sel);const x=r.x+r.width/2,y=r.y+r.height/2;assert(await page.evaluate((e,x,y)=>{const hit=document.elementFromPoint(x,y);return hit===e||e.contains(hit)},el,x,y),'covered '+sel);await page.mouse.click(x,y);await wait(120)}
 async function open(){await click('#menuBar button[title="OPTIONS menu"]');const entries=await page.$$('#menuPanel .mi');let hit;for(const e of entries)if((await e.evaluate(x=>x.textContent)).includes('Audio diagnostic'))hit=e;assert(hit,'diagnostic missing from Options');const r=await hit.boundingBox();await page.mouse.click(r.x+r.width/2,r.y+r.height/2);await wait(120);assert(await page.$eval('#audioDiagnostics',e=>!e.hidden),'diagnostic not open')}
 try{
  await page.setViewport({width:1600,height:1000});await page.goto(process.env.VANTA_URL||'http://127.0.0.1:8000/',{waitUntil:'networkidle2'});await page.waitForFunction(()=>window.__vwinBooted);
  assert.equal(await page.evaluate(()=>actx),null);await page.evaluate(()=>{__audioDiagnostics.open();document.querySelector('#audioDiagStart').click()});assert.equal(await page.evaluate(()=>actx),null,'diagnostic must not create an AudioContext');await page.evaluate(()=>{document.querySelector('#audioDiagClear').click();document.querySelector('#audioDiagClose').click()});page.on('request',r=>requests.push(r.url()));
  await open();await click('#audioDiagStart');
  await page.keyboard.press('Space');assert.equal(await page.evaluate(()=>state.playing),false,'Space on diagnostic button must not start transport');
  await click('#audioDiagClose');assert(await page.$eval('#audioDiagnostics',e=>e.hidden));await click('#btnPlay');await page.waitForFunction(()=>state.playing&&actx&&actx.state==='running');
  await wait(4500);await page.evaluate(()=>{__lagFinder.note('frame drop 450ms');window.__lowCpuSynthDrive=true;const t=performance.now()+2000;__uiPerformance.frame(t);for(let n=t+40;n<t+6000;n+=40)__uiPerformance.frame(n)});await wait(2000);await open();
  assert(await page.evaluate(()=>state.playing),'opening diagnostic must not stop transport');
  if(process.env.DIAG_SCREENSHOT)await page.screenshot({path:process.env.DIAG_SCREENSHOT});
  await page.evaluate(()=>{Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>{window.__diagCopied=text}}})});await click('#audioDiagCopy');
  const text=await page.evaluate(()=>window.__diagCopied);assert(text.includes('frame drop 450ms'),'lag event not retained while panel closed');assert(text.includes('| running |'),'audio context state missing');assert(text.includes('| yes | yes |'),'playing/visibility state missing');assert(text.includes('output clock')&&text.includes('output age ms'));assert(text.includes('UI profile')&&text.includes('| light+ | on'),'visual profile or low-CPU drive setting missing from report: '+text);assert(text.includes('Audio is not recorded'));assert(!text.includes('http://')&&!text.includes('https://'),'report must not include a URL');
  await click('#btnStop');await page.evaluate(()=>actx.suspend());await wait(1200);await click('#audioDiagCopy');assert((await page.evaluate(()=>window.__diagCopied)).includes('| suspended |'),'suspended state missing');assert.equal(await page.evaluate(()=>actx.state),'suspended','sampling must not resume audio');
  await click('#audioDiagStop');let before=await page.$eval('#audioDiagReport',e=>e.value);await wait(1200);await click('#audioDiagCopy');let after=await page.evaluate(()=>window.__diagCopied);assert.equal(before,after,'stopped report must not keep sampling');
  await page.evaluate(()=>{Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:()=>Promise.reject(new Error('denied'))}})});await click('#audioDiagCopy');assert(await page.evaluate(()=>document.activeElement.id==='audioDiagReport'&&document.activeElement.selectionEnd>0),'clipboard fallback should select report');
  await click('#audioDiagClear');assert((await page.$eval('#audioDiagReport',e=>e.value)).includes('none recorded'),'clear must remove recorded lag events');await page.keyboard.press('Escape');assert(await page.$eval('#audioDiagnostics',e=>e.hidden),'Escape should close panel');
  await click('#btnStop');assert.deepEqual(requests,[],'diagnostic should not make network requests');assert.deepEqual(errors,[]);console.log('Audio diagnostic: real-mouse Options, local sampling, background collection, lag, copy/fallback, clear and keyboard passed');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
