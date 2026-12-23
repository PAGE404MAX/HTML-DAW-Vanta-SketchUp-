/* Independent real mixer plugin windows, bound to their original slots. */
const assert=require('node:assert/strict'),puppeteer=require('puppeteer-core'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const wait=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH,headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--autoplay-policy=no-user-gesture-required']});try{
 const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.setViewport({width:1600,height:1000});
 await page.goto(process.env.VANTA_URL||'http://127.0.0.1:8011/vanta/next-update/',{waitUntil:'networkidle2'});await page.waitForFunction(()=>window.__startupCheckDone&&window.__vwinBooted);
 await page.evaluate(()=>{__vwin.open('mixer');__vwin.open('trackeq');__selectMixerTrack(1)});await wait(250);
 async function choose(i,name){await page.evaluate(({i,name})=>{const s=document.querySelectorAll('#insertSlots .insertSlot')[i].querySelector('select');s.value=name;s.dispatchEvent(new Event('change',{bubbles:true}))},{i,name});await wait(80)}
 async function open(i){const buttons=await page.$$('#insertSlots .insertSlot .pluginOpen');await buttons[i].scrollIntoView();await buttons[i].click();await wait(100)}
 async function drag(selector,x,y){const bar=await page.$(selector+' .pluginFloating__bar'),r=await bar.boundingBox();await page.mouse.move(r.x+100,r.y+12);await page.mouse.down();await page.mouse.move(x+100,y+12,{steps:6});await page.mouse.up()}
 const fuse='.pluginFloating[aria-label^="VANTA FUSE plugin"]',delay='.pluginFloating[aria-label^="DELAY plugin"]',eq='.pluginFloating[aria-label^="PARAMETRIC EQ plugin"]';
 await choose(0,'VANTA FUSE');await open(0);await drag(fuse,30,100);
 await choose(1,'DELAY');await open(1);await drag(delay,620,100);
 assert.equal(await page.$$eval('.pluginFloating',a=>a.length),2,'opening a second slot keeps the first window');
 assert((await page.$eval(fuse+' .pluginFloating__foot',e=>e.textContent)).includes('INSERT 1 · SLOT 1'));
 assert((await page.$eval(delay+' .pluginFloating__foot',e=>e.textContent)).includes('INSERT 1 · SLOT 2'));
 await open(0);assert.equal(await page.$$eval('.pluginFloating',a=>a.length),2,'reopening focuses rather than duplicating');
 assert(await page.evaluate((a,b)=>+getComputedStyle(document.querySelector(a)).zIndex>+getComputedStyle(document.querySelector(b)).zIndex,fuse,delay),'focused window is above the others');
 await page.evaluate(()=>__selectMixerTrack(2));await wait(150);assert.equal(await page.$$eval('.pluginFloating',a=>a.length),2,'editors remain open when selecting another track');
 await choose(0,'PARAMETRIC EQ');await open(0);assert.equal(await page.$$eval('.pluginFloating',a=>a.length),3);
 // Change each underlying slot while another track is selected.
 await page.$eval(fuse+' input[data-effect-param="drive"]',e=>{e.value=81;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}))});
 await page.$eval(delay+' input[data-effect-param="mix"]',e=>{e.value=53;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}))});
 const p=await page.evaluate(()=>({a:__mixTracks[1].slots[0].params.drive,b:__mixTracks[1].slots[1].params.mix,other:__mixTracks[2].slots[0].fx}));assert(Math.abs(p.a-.81)<.01&&Math.abs(p.b-.53)<.01&&p.other==='PARAMETRIC EQ','controls target original slots '+JSON.stringify(p));
 await page.evaluate(()=>__selectMixerTrack(1));await wait(180);await open(0);assert.equal(await page.$$eval('.pluginFloating',a=>a.length),3,'returning to track keeps original window');
 // Replace one effect; other windows must not be affected.
 await choose(1,'REVERB');await wait(100);assert(!(await page.$(delay)),'replacing a slot closes only its editor');assert(await page.$(fuse));assert(await page.$(eq));
 await page.$eval(eq+' .pluginFloating__close',e=>e.click());assert(await page.$(fuse),'closing another editor does not close the first');
 await page.focus(fuse);await page.keyboard.press('Escape');assert.equal(await page.$$eval('.pluginFloating',a=>a.length),0,'Escape closes focused editor');
 // Reordering and project reload invalidate old slot bindings instead of editing stale state.
 await open(0);await page.evaluate(()=>document.querySelectorAll('#insertSlots .insertSlot')[0].querySelectorAll('button')[2].click());await wait(150);assert(!(await page.$(fuse)),'reordering invalidates the old slot editor');
 await open(1);assert(await page.$(fuse));const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vanta-plugin-windows-'));try{const file=path.join(dir,'project.json');fs.writeFileSync(file,await page.evaluate(()=>JSON.stringify(projectData())));await (await page.$('#fileInput')).uploadFile(file);await wait(500);assert(!(await page.$(fuse)),'loading a project closes editors with stale bindings')}finally{fs.rmSync(dir,{recursive:true,force:true})}
 assert.deepEqual(errors,[]);console.log('Independent plugin windows: stacking, multiple slots, cross-track control, replacement, reorder and project reload passed');
 }finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)});
