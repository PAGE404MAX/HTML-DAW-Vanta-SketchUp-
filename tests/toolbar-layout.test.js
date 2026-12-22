/* Optional Chromium integration test. Serve the app, set NODE_PATH/CHROME_PATH. */
const assert = require('node:assert/strict');
const puppeteer = require('puppeteer-core');
const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const browser = await puppeteer.launch({executablePath:process.env.CHROME_PATH,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
  async function setup(width) {
    const context=await browser.createBrowserContext(), page=await context.newPage(), errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.setViewport({width,height:800});
    await page.goto(process.env.VANTA_URL||'http://127.0.0.1:8000/',{waitUntil:'networkidle2'});await page.waitForFunction(()=>window.__startupCheckDone,{timeout:10000});
    await page.waitForFunction(()=>window.__vwinBooted && document.querySelector('#flToolbarDeck') && document.querySelector('#coreBar[data-mods="1"][data-extras-ready="1"]'));
    return {context,page,errors};
  }
  async function click(page,selector) {
    const e=await page.$(selector);assert(e,'missing '+selector);
    if(await page.evaluate(e=>document.querySelector('#vantaOverflowContents').contains(e) && document.querySelector('#vantaOverflowPanel').hidden,e)) {
      await click(page,'#vantaOverflowButton');
    }
    await e.scrollIntoView();
    const r=await e.boundingBox();assert(r,'hidden '+selector);const x=r.x+r.width/2,y=r.y+r.height/2;
    assert(await page.evaluate((e,x,y)=>{const hit=document.elementFromPoint(x,y);return hit===e||e.contains(hit)},e,x,y),'covered '+selector);
    await page.mouse.click(x,y);await wait(100);
  }
  async function menu(page,name) {
    const h=await page.evaluateHandle(name=>[...document.querySelectorAll('#menuBar button')].find(e=>e.textContent===name),name);
    const r=await h.boundingBox();assert(r);await page.mouse.click(r.x+r.width/2,r.y+r.height/2);await wait(100);
  }
  try {
    for (const width of [1024,1280,1440,1920]) {
      const {context,page,errors}=await setup(width);
      assert.deepEqual(await page.$$eval('#menuBar button',bs=>bs.map(b=>b.textContent)),['FILE','EDIT','ADD','PATTERNS','VIEW','OPTIONS','TOOLS','HELP']);
      assert.deepEqual(await page.$$eval('#viewToggles button',bs=>bs.map(b=>b.dataset.view)),['playlist','channel','piano','mixer']);
      const layout=await page.evaluate(()=>{
        const ids=['#menuBar','#flTransportRow','#flShortcutRow'];
        return ids.map(id=>{const e=document.querySelector(id);return {id,client:e.clientWidth,scroll:e.scrollWidth}});
      });
      for(const l of layout) assert(l.scroll<=l.client+1,`${l.id} overflows at ${width}`);
      const important=['#menuBar button:last-child','#trModeSeg [data-tmode="pattern"]','#trModeSeg [data-tmode="song"]','#btnPlay','#btnStop','#btnRec','#bpm','#timeReadout','#scrubBar','#btnMetro','#patternPanel','#btnBrowser','#viewToggles [data-view="playlist"]','#viewToggles [data-view="channel"]','#viewToggles [data-view="piano"]','#viewToggles [data-view="mixer"]','#btnUndo','#btnRedo','#layerBox','#btnSynth','#btnDrum','#btnKeys','#btnFx','#btnNew','#bars','#visMode'];
      assert(await page.$eval('#coreBar',e=>getComputedStyle(e).display==='none'),'no secondary row');
      const toolbarHeight=await page.$eval('#toolbar',e=>e.getBoundingClientRect().height);
      assert(toolbarHeight<=80,'toolbar must stay within the two rows');
      for(const sel of important){
        const inOverflow=await page.$eval(sel,e=>document.querySelector('#vantaOverflowContents').contains(e));
        const panelHidden=await page.$eval('#vantaOverflowPanel',e=>e.hidden);
        if(inOverflow && panelHidden) await click(page,'#vantaOverflowButton');
        if(!inOverflow && !panelHidden) await click(page,'#vantaOverflowButton');
        const result=await page.$eval(sel,e=>{const r=e.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2,h=document.elementFromPoint(x,y);return {visible:r.width>0&&r.height>0&&r.left>=0&&r.right<=innerWidth,hit:h===e||e.contains(h)}});
        assert(result.visible&&result.hit,`${sel} is clipped or covered at ${width}`);
      }
      assert.deepEqual(errors,[]);await context.close();
    }
    {
      // At narrower desktop widths the shortcuts can be scrolled, not lost.
      const {context,page,errors}=await setup(800);
      const rack=await (await page.$('#flShortcutRow')).boundingBox();
      assert(await page.$eval('#flShortcutRow',e=>e.scrollWidth>e.clientWidth));
      await page.mouse.move(rack.x+rack.width-30,rack.y+rack.height/2);
      await page.mouse.wheel({deltaX:700});await wait(180);
      assert(await page.$eval('#flShortcutRow',e=>e.scrollLeft>0));
      await click(page,'#btnRedo');
      await click(page,'#vantaOverflowButton');
      assert.equal(await page.$eval('#vantaOverflowButton',e=>e.getAttribute('aria-expanded')),'true');
      assert.equal(await page.evaluate(()=>document.activeElement.id),'layerPrev');
      const oldLayer=await page.evaluate(()=>state.active);
      await click(page,'#layerNext');assert.notEqual(await page.evaluate(()=>state.active),oldLayer);
      assert(!(await page.$eval('#vantaOverflowPanel',e=>e.hidden)),'layer navigation keeps panel open');
      await click(page,'#bars');await page.keyboard.press('ArrowUp');await page.keyboard.press('Enter');
      assert(!(await page.$eval('#vantaOverflowPanel',e=>e.hidden)),'bar selector keeps panel open');
      await page.keyboard.press('Escape');
      assert(await page.$eval('#vantaOverflowPanel',e=>e.hidden));
      assert.equal(await page.evaluate(()=>document.activeElement.id),'vantaOverflowButton');
      await click(page,'#btnDrum');assert(await page.evaluate(()=>__vwin.isOpen('drum')));
      assert(await page.$eval('#vantaOverflowPanel',e=>e.hidden),'action closes panel');
      await click(page,'#vantaOverflowButton');
      await page.setViewport({width:1920,height:800});await wait(200);
      assert(await page.$eval('#vantaOverflowButton',e=>e.hidden));
      assert.equal(await page.$eval('#vantaOverflowContents',e=>e.children.length),0);
      await click(page,'#btnSynth');assert(await page.evaluate(()=>__vwin.isOpen('synth')));
      await page.setViewport({width:800,height:800});await wait(200);
      assert(!(await page.$eval('#vantaOverflowButton',e=>e.hidden)));
      assert.deepEqual(errors,[]);await context.close();
    }
    {
      const {context,page,errors}=await setup(1024);
      await menu(page,'OPTIONS');
      const debug=await page.evaluateHandle(()=>[...document.querySelectorAll('#menuPanel .mi')].find(e=>e.textContent==='Open Vanta Debug Fix'));
      const d=await debug.boundingBox();assert(d);await page.mouse.click(d.x+d.width/2,d.y+d.height/2);
      await page.waitForFunction(()=>document.querySelectorAll('#debugOptions .debugOption').length>=24,{timeout:15000});
      await click(page,'#debugBack');assert.equal(await page.$('#debugLab'),null);
      await menu(page,'TOOLS');assert(await page.$eval('#mainMenu',e=>!e.classList.contains('hidden')));
      assert(await page.$eval('#master',e=>e.getBoundingClientRect().width>0),'master remains accessible');
      await menu(page,'TOOLS');
      await click(page,'#trModeSeg [data-tmode="song"]');assert.equal(await page.evaluate(()=>state.transportMode),'song');
      await click(page,'#trModeSeg [data-tmode="pattern"]');assert.equal(await page.evaluate(()=>state.transportMode),'pattern');
      await click(page,'#btnRec');assert(await page.$eval('#btnRec',e=>e.classList.contains('on')));
      await click(page,'#btnRec');assert(!(await page.$eval('#btnRec',e=>e.classList.contains('on'))));
      await click(page,'#btnMetro');assert.equal(await page.evaluate(()=>state.metro),true);
      await click(page,'#btnMetro');assert.equal(await page.evaluate(()=>state.metro),false);
      await click(page,'#bpm');await page.keyboard.down('Control');await page.keyboard.press('KeyA');await page.keyboard.up('Control');await page.keyboard.type('140');await page.keyboard.press('Enter');
      assert.equal(await page.evaluate(()=>state.bpm),140);
      const bpm=await (await page.$('#bpm')).boundingBox();
      await page.mouse.move(bpm.x+bpm.width/2,bpm.y+bpm.height/2);await page.mouse.down();
      await page.mouse.move(bpm.x+bpm.width/2,bpm.y+bpm.height/2-10,{steps:5});await page.mouse.up();
      assert.equal(await page.evaluate(()=>state.bpm),150,'tempo drag still works');
      const scrub=await (await page.$('#scrubBar')).boundingBox();
      await page.mouse.click(scrub.x+scrub.width*.5,scrub.y+scrub.height/2);
      assert(await page.evaluate(()=>state.playhead>0),'scrubber still seeks');
      await click(page,'#btnStop');
      await click(page,'#btnPlay');assert(await page.evaluate(()=>state.playing));await wait(300);
      assert(await page.evaluate(()=>currentPlayhead()>0));await click(page,'#btnStop');assert(!(await page.evaluate(()=>state.playing)));
      await click(page,'#btnBrowser');assert(await page.$eval('#flBrowser',e=>!e.classList.contains('hidden')));
      await click(page,'#btnBrowser');assert(await page.$eval('#flBrowser',e=>e.classList.contains('hidden')));
      await click(page,'#viewToggles [data-view="piano"]');assert(await page.evaluate(()=>__vwin.isOpen('piano')));
      await click(page,'#btnSynth');assert(await page.evaluate(()=>__vwin.isOpen('synth')));
      await click(page,'#btnFx');assert(await page.evaluate(()=>__vwin.isOpen('fx')));
      await click(page,'#btnKeys');assert(await page.evaluate(()=>state.typingKeys));await click(page,'#btnKeys');assert(!(await page.evaluate(()=>state.typingKeys)));
      await click(page,'#btnDrum');assert(await page.evaluate(()=>__vwin.isOpen('drum')));
      const count=await page.evaluate(()=>state.drumSong.patterns.length);
      await click(page,'#patternPanel [data-clone]');assert.equal(await page.evaluate(()=>state.drumSong.patterns.length),count+1);
      await click(page,'#stepGrid .step[data-pad="0"][data-step="0"]');assert.equal(await page.evaluate(()=>drumLayer().notes.length),1);
      await click(page,'#btnUndo');assert.equal(await page.evaluate(()=>drumLayer().notes.length),0);
      await click(page,'#btnRedo');assert.equal(await page.evaluate(()=>drumLayer().notes.length),1);
      const mode=await page.evaluate(()=>window.__visMode());await click(page,'#visMode');assert.notEqual(await page.evaluate(()=>window.__visMode()),mode);
      await click(page,'#btnNew');assert(await page.$eval('#newSeq',e=>e.classList.contains('show')));await click(page,'#nsCancel');
      const original=await page.evaluate(()=>JSON.stringify(projectData()));
      await menu(page,'OPTIONS');const theme=await page.evaluateHandle(()=>[...document.querySelectorAll('#menuPanel .mi')].find(e=>e.textContent.startsWith('PAPER')));const tr=await theme.boundingBox();await page.mouse.click(tr.x+tr.width/2,tr.y+tr.height/2);await wait(100);
      assert.equal(await page.evaluate(()=>state.theme),'paper');
      await click(page,'#vantaOverflowButton');
      assert(!(await page.$eval('#vantaOverflowPanel',e=>e.hidden)),'overflow opens in paper theme');
      const paperLayer=await page.evaluate(()=>state.active);
      await click(page,'#layerNext');assert.notEqual(await page.evaluate(()=>state.active),paperLayer);
      await click(page,'#layerPrev');
      await click(page,'#vantaOverflowButton');
      assert.equal(await page.evaluate(()=>JSON.stringify(projectData().layers)),JSON.stringify(JSON.parse(original).layers),'theme/layout must not alter song layers');
      assert.deepEqual(errors,[]);await context.close();
    }
    console.log('Toolbar layout at desktop widths, transport, menus, debug, views and Vanta controls with real mouse: passed');
  } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
