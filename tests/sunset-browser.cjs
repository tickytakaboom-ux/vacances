const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const assert = require('node:assert/strict');
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');

(async () => {
  const base = path.resolve(__dirname, '..');
  const types = {'.html':'text/html; charset=utf-8', '.js':'text/javascript', '.css':'text/css', '.json':'application/json', '.svg':'image/svg+xml', '.woff2':'font/woff2', '.png':'image/png'};
  const server = http.createServer((req, res) => {
    const file = path.resolve(base, '.' + new URL(req.url, 'http://localhost').pathname.replace(/^\/$/, '/index.html'));
    if (!file.startsWith(base + path.sep)) { res.writeHead(403); return res.end(); }
    try { res.setHeader('Content-Type', types[path.extname(file)] || 'application/octet-stream'); res.end(fs.readFileSync(file)); }
    catch { res.writeHead(404); res.end(); }
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = 'http://127.0.0.1:' + server.address().port;
  let browser;
  try {
    browser=await chromium.launch({headless:true,channel:'msedge'});

    fs.mkdirSync(path.join(base,'.preview'),{recursive:true});
    for(const [name,width,reducedMotion] of [['desktop',1280,'no-preference'],['mobile',390,'no-preference'],['reduced',1280,'reduce']]){
      const context=await browser.newContext({viewport:{width,height:900},reducedMotion});
      await context.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());
      await context.addInitScript(()=>localStorage.setItem('zigotos-first-name-v1','Test coucher de soleil'));
      const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(origin);await page.waitForFunction(()=>!!window.getTripData);
      await page.evaluate(()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close()));
      const data=await page.evaluate(()=>JSON.stringify(window.getTripData()));
      const state=()=>page.evaluate(()=>({p:Number(document.querySelector('#accueil').style.getPropertyValue('--sunset-progress')),theme:document.documentElement.dataset.theme,body:getComputedStyle(document.body).backgroundColor,sun:getComputedStyle(document.querySelector('.sunset-sun')).transform}));
      const start=await state();await page.screenshot({path:path.join(base,'.preview/sunset-'+name+'-start.png')});
      await page.evaluate(()=>window.scrollTo({top:document.querySelector('#accueil').offsetHeight*.56,behavior:'instant'}));await page.waitForTimeout(100);
      const end=await state();assert.equal(end.theme,start.theme);assert.equal(end.body,start.body);
      if(name==='desktop'){assert.equal(start.p,0);assert.equal(end.p,1);assert.notEqual(start.sun,end.sun);}else{assert.equal(start.p,.55);assert.equal(end.p,.55);assert.equal(start.sun,end.sun);}
      await page.screenshot({path:path.join(base,'.preview/sunset-'+name+'-end.png')});
      await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));await page.waitForTimeout(100);assert.equal((await state()).p,start.p);
      for(const [selector,hash] of [['.button-primary','#programme'],['.button-ghost','#carte']]){
        await page.locator('#accueil '+selector).click();await page.waitForFunction(h=>location.hash===h,hash);assert.equal(await page.locator('#accueil '+selector).getAttribute('href'),hash);
        await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));await page.waitForTimeout(700);
      }
      assert.equal(await page.locator('#countdown').isVisible(),true);assert.equal(await page.locator('#accueil h1').isVisible(),true);
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
      assert.equal(await page.evaluate(()=>JSON.stringify(window.getTripData())),data);assert.deepEqual(errors,[]);
      await context.close();
    }
    console.log('PASS Sunset : début/fin et retour, mobile et mouvement réduit fixes, boutons programme/carte, thème et données intacts.');
  } finally {server.closeAllConnections();if(browser)await browser.close();await new Promise(r=>server.close(r));}
})().catch(error=>{console.error(error);process.exitCode=1;});
