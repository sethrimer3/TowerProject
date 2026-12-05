import assert from 'node:assert/strict';
import {readFileSync,mkdirSync} from 'node:fs';
import {createServer} from 'vite';
import {chromium} from '@playwright/test';
import {openMenu} from './run-menu.mjs';
const manifest=JSON.parse(readFileSync('public/assets/atlases/ui.json'));
const world=JSON.parse(readFileSync("public/assets/atlases/world.json"));
const packed=new Set([...Object.keys(manifest.regions),...Object.keys(world.regions)]);
const server=await createServer({server:{host:'127.0.0.1',port:5193},logLevel:'error'});await server.listen();
const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_EXECUTABLE_PATH||'/usr/bin/chromium',headless:true});
mkdirSync('test-results/ui-atlas',{recursive:true});
try{
 const page=await browser.newPage({viewport:{width:390,height:844}}),requests=[],errors=[];
 page.on('request',r=>requests.push(new URL(r.url()).pathname.replace(/^\/(?:public\/)?/,'')));
 page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>{globalThis.__handHeld=true;globalThis.__handStartsPaused=true;const raw=sessionStorage.getItem('__atlasFixture');if(raw){localStorage.setItem('towerdelve.v1',raw);sessionStorage.removeItem('__atlasFixture')}});
 await page.goto(server.resolvedUrls.local[0]);await page.locator('#hp').waitFor({timeout:30000});
 assert.equal(requests.filter(p=>p===manifest.image).length,1,'fresh profile defaults to UI atlas');
 assert.equal(requests.filter(p=>p===world.image).length,1,'fresh profile defaults to world atlas');
 assert.deepEqual(requests.filter(p=>packed.has(p)),[]);
 requests.length=0;
 await page.evaluate(async()=>{
  const {defaults}=await import('/src/save/save.ts'),{Game}=await import('/src/state.ts');
  const s=defaults();Object.keys(s.tutorials).forEach(k=>s.tutorials[k]=true);
  Object.assign(s.upgrades,{combatStance:1,buildout:1});Object.assign(s.settings,{reduceMotion:true,weatherSound:false,transition:'instant',experimentalAtlas:false});
  const g=new Game(s);g.newRun({outside:true,seed:7});sessionStorage.setItem('__atlasFixture',JSON.stringify(g.save));
 });
 await page.reload();await page.locator('#hp').waitFor({timeout:30000});
 assert.equal(requests.filter(p=>p===manifest.image).length,1,'an old save that turned the atlas off still gets one UI atlas request');
 assert.equal(requests.filter(p=>p===world.image).length,1,'one world atlas request');
 assert.deepEqual(requests.filter(p=>packed.has(p)),[],'no original packed requests at startup');
 // The packed sprites against their archived originals, both decoded by the browser.
 const mismatched=await page.evaluate(async()=>{
  const {kitImage}=await import('/src/sprites/kit.ts');
  const {SPRITE_ASSETS}=await import('/src/sprites/assets.ts');
  const pixels=async img=>{const canvas=document.createElement('canvas');canvas.width=img.naturalWidth;canvas.height=img.naturalHeight;
   const ctx=canvas.getContext('2d');ctx.drawImage(img,0,0);
   return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',ctx.getImageData(0,0,canvas.width,canvas.height).data))).join(',');};
  const paths=SPRITE_ASSETS.filter(p=>/blacksmith-|ambient-|dungeon-|hero-|gem/.test(p));
  const out=[];
  for(const path of paths){
   const img=kitImage(path.slice('assets/style/'.length,-4));if(!img)throw Error(path);
   const original=new Image();original.src=`/assets/legacy-sprites/${path.slice('assets/'.length)}`;await original.decode();
   if(await pixels(img)!==await pixels(original))out.push(path);
  }
  return out;
 });
 assert.deepEqual(mismatched,[],'native terrain, animation-sheet and icon pixels match the archived originals in the browser');
 requests.length=0;
 assert.ok(await page.locator('.atlas-region').count()>10);
 const themes=await page.evaluate(async()=> (await import('/src/save/settings.ts')).SETTINGS.uiTheme.choices.map(([id])=>id));
 for(const uiTheme of themes){
  await page.evaluate(async uiTheme=>{
   const {defaults}=await import('/src/save/save.ts'),{applyUiTheme}=await import('/src/ui/medieval.ts'),{THEME_IDS}=await import('/src/theme-collection.ts');
   const s=defaults();s.settings.uiTheme=uiTheme;s.themes=[...THEME_IDS];applyUiTheme(s);
  },uiTheme);
  await page.evaluate(()=>new Promise(requestAnimationFrame));
 }
 await page.evaluate(async()=>{const {defaults}=await import('/src/save/save.ts'),{applyUiTheme}=await import('/src/ui/medieval.ts');applyUiTheme(defaults())});
 assert.deepEqual(requests.filter(p=>packed.has(p)),[],'all UI themes retain atlas-only image sources');
 await page.locator('[data-tab="deck"]').click();
 await page.screenshot({path:'test-results/ui-atlas/deck-390.png'});
 await page.setViewportSize({width:1280,height:900});
 await page.locator('[data-tab="upgrades"]').click();
 await page.screenshot({path:'test-results/ui-atlas/tree-1280.png'});
 await page.locator('[data-tab="board"]').click();
 await openMenu(page);await page.locator('#auto-settings').click();
 assert.equal(await page.locator('#experimental-atlas').count(),0,'the Atlas setting is gone');
 await page.locator('#visuals-open').click();await page.locator('#ui-themes').click();
 const preview=page.locator('.theme-preview').first();
 const box=await preview.boundingBox();assert.ok(box&&Math.abs(box.width/box.height-4/3)<0.01,'atlas preview keeps its aspect ratio');
 await page.locator('#themes-back').click();
 assert.deepEqual(requests.filter(p=>packed.has(p)),[],'navigation also stays atlas-only');
 assert.deepEqual(errors,[]);
 const recovery=await browser.newPage(),recoveryRequests=[];
 await recovery.addInitScript(()=>sessionStorage.setItem('towerdelve.bootRetries','2'));
 recovery.on('request',r=>recoveryRequests.push(new URL(r.url()).pathname.replace(/^\/(?:public\/)?/,'')));
 await recovery.route('**/assets/atlases/world.png*',r=>r.abort());
 await recovery.goto(server.resolvedUrls.local[0],{waitUntil:'domcontentloaded'});
 await recovery.locator('#boot-retry').waitFor({state:'visible'});
 assert.deepEqual(recoveryRequests.filter(p=>packed.has(p)||p.includes('legacy-sprites')),[],'a failed atlas never loads originals');
 await recovery.close();
 console.log(`Atlases passed: ${packed.size} original images replaced by two atlases, including after navigation and an old save that had them off.`);
}finally{await browser.close();await server.close()}
