/* Real mixer plugin editor interactions; serve the preview and set CHROME_PATH. */
const assert=require('node:assert/strict'),puppeteer=require('puppeteer-core');
const wait=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH,headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--autoplay-policy=no-user-gesture-required','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']});try{
 const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.setViewport({width:1600,height:1000});
 await page.goto(process.env.VANTA_URL||'http://127.0.0.1:8011/vanta/next-update/',{waitUntil:'networkidle2'});await page.waitForFunction(()=>window.__startupCheckDone&&window.__vwinBooted);
 await page.evaluate(()=>{__vwin.open('mixer');__vwin.open('trackeq')});await wait(350);
 await page.click('#mixStrips .mixStrip:nth-child(2) h4');await wait(250);
 const select='#insertSlots .insertSlot:first-child select',open='#insertSlots .insertSlot:first-child .pluginOpen';
 await page.select(select,'VANTA FUSE');await page.waitForSelector('#insertSlots .colorFx');await page.waitForFunction(()=>!document.querySelector('.pluginOpen').disabled);
 await page.$eval(open,e=>e.scrollIntoView({block:'center'}));await page.click(open);await page.waitForSelector('.pluginFloating .colorFx');
 assert.equal(await page.$eval('.pluginFloating__title strong',e=>e.textContent),'VANTA FUSE');
 const oldBg=await page.$eval('.pluginFloating',e=>getComputedStyle(e).backgroundColor),oldCurve=await page.$eval('.pluginFloating canvas',c=>c.toDataURL());await page.evaluate(()=>applyTheme('aqua'));await wait(150);assert.notEqual(await page.$eval('.pluginFloating',e=>getComputedStyle(e).backgroundColor),oldBg,'editor follows theme');assert.notEqual(await page.$eval('.pluginFloating canvas',c=>c.toDataURL()),oldCurve,'curve redraws in the active theme');await page.evaluate(()=>applyTheme('vanta'));await wait(100);
 const dial=await page.$('.pluginFloating input[data-effect-param="drive"]');const knob=await dial.evaluateHandle(e=>e.__vantaKnob.dial);const r=await knob.boundingBox();
 await page.mouse.move(r.x+r.width/2,r.y+r.height/2);await page.mouse.down();await page.mouse.move(r.x+r.width/2,r.y-45,{steps:8});await page.mouse.up();
 assert((await page.evaluate(()=>__mixTracks[1].slots[0].params.drive))>.28,'floating rotary changes real slot parameter');
 const before=await page.$eval('.pluginFloating',e=>({x:e.getBoundingClientRect().x,y:e.getBoundingClientRect().y}));const bar=await page.$('.pluginFloating__bar'),b=await bar.boundingBox();
 await page.mouse.move(b.x+150,b.y+10);await page.mouse.down();await page.mouse.move(b.x+200,b.y+40,{steps:4});await page.mouse.up();const after=await page.$eval('.pluginFloating',e=>({x:e.getBoundingClientRect().x,y:e.getBoundingClientRect().y}));assert(after.x>before.x+30&&after.y>before.y+15,'editor can be dragged');
 if(process.env.PLUGIN_SCREENSHOT)await page.screenshot({path:process.env.PLUGIN_SCREENSHOT});
 const themes=await page.evaluate(async()=>{const output=[];for(const t of THEMES){applyTheme(t.id);await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));const panel=document.querySelector('.pluginFloating');output.push({theme:document.body.dataset.theme,exists:!!panel,color:panel&&getComputedStyle(panel).backgroundColor})}applyTheme('vanta');return output});assert.equal(themes.length,10);assert(themes.every(t=>t.exists&&t.color),'editor stays visible through all themes');
 await page.click('.pluginFloating__close');assert(!(await page.$('.pluginFloating')));assert(await page.$('#insertSlots .colorFx input[data-effect-param="drive"]'),'close restores real control to rack');
 // Every listed effect can open its own editor; existing parameters are retained.
 const names=await page.$$eval(select+' option',els=>els.map(e=>e.value).filter(Boolean));
 for(const name of names){await page.select(select,name);await wait(50);await page.click(open);await page.waitForSelector('.pluginFloating');assert.equal(await page.$eval('.pluginFloating__title strong',e=>e.textContent),name);await page.keyboard.press('Escape');assert(!(await page.$('.pluginFloating')))}
 // Closing the floating camera editor must stop its private stream.
 await page.evaluate(()=>{window.__pluginStreams=[];const original=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);navigator.mediaDevices.getUserMedia=c=>original(c).then(stream=>(__pluginStreams.push(stream),stream))});
 await page.select(select,'VANTA FACE CAM');await page.click(open);await page.waitForSelector('.pluginFloating .faceCam__toggle');await page.click('.pluginFloating .faceCam__toggle');await page.waitForFunction(()=>document.querySelector('.pluginFloating .faceCam__status')?.textContent.includes('CAMERA LIVE'));await page.click('.pluginFloating__close');await page.waitForFunction(()=>window.__pluginStreams[0].getTracks().every(t=>t.readyState==='ended'));
 // Replacing a slot while its editor is open cannot leave a stale editor.
 await page.select(select,'DELAY');await page.click(open);await page.waitForSelector('.pluginFloating');await page.select(select,'REVERB');await wait(100);assert(!(await page.$('.pluginFloating')),'slot replacement closes stale editor');
 assert.deepEqual(errors,[]);console.log('Floating editors: all effects, real knob, drag, Escape, close and slot replacement passed');
 }finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)});
