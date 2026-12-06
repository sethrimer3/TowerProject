// The Forge tab in a real browser: its icons and tabs, the four rows, +1,
// a held +1, Max, the queue's slots and the progress bar, the Forge level's
// Upgrade, its workers in columns and the Ingots held, at phone widths, and
// the Forge Upgrades: revealed one after another, Hide Completed Upgrades,
// and an Ore Auto-Queue opening its row's Auto.
import assert from "node:assert/strict";
import { chromium, expect } from "@playwright/test";
import { startPreview, bounded } from "./snapshot-preview.mjs";
import { mkdirSync } from "node:fs";
import { preparePage, FIXED_TIME } from "./fixed-clock.mjs";
const server = await startPreview(4193);
const browser = await chromium.launch({headless:true,...(process.env.PLAYWRIGHT_EXECUTABLE_PATH
  ? {executablePath:process.env.PLAYWRIGHT_EXECUTABLE_PATH}:{channel:process.env.PLAYWRIGHT_CHANNEL||"msedge"})});
mkdirSync("test-results/forge",{recursive:true});
try {
  const page = await browser.newPage({viewport:{width:390,height:844}}), errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("response",r=>{if(r.url().includes("/assets/")&&r.status()>=400) errors.push(`${r.status()} ${r.url()}`);});
  await preparePage(page);
  await page.addInitScript(()=>{
    globalThis.__handStartsPaused=true;globalThis.__handHeld=true;
    const s=sessionStorage.getItem("forgeFixture");
    if(s){localStorage.setItem("towerdelve.v1",s);sessionStorage.removeItem("forgeFixture");}
  });
  const booted=async()=>{await page.locator("#boot-loading").waitFor({state:"hidden",timeout:120000});await page.locator("#hp").waitFor({state:"attached",timeout:60000});};
  await page.goto(server.url,{waitUntil:"domcontentloaded",timeout:60000});await booted();
  await page.evaluate(async()=>{
    const {defaults}=await import("/snapshot/save.js"),{Game}=await import("/snapshot/state.js");
    const s=defaults();s.equipment.unlocked=true;s.equipment.seen=true;s.gold=10000;s.upgrades.elixirProvision=1;
    Object.keys(s.tutorials).forEach(k=>s.tutorials[k]=true);
    Object.assign(s.settings,{transition:"instant",weatherSound:false});
    Object.assign(s.equipment.materials,{fire:1234,water:25,air:5,earth:0});
    s.catacombs.ingots.brass=5;
    const g=new Game(s);g.newRun({outside:true,seed:7});
    sessionStorage.setItem("forgeFixture",JSON.stringify(g.save));
  });
  await page.reload({waitUntil:"domcontentloaded",timeout:60000});await booted();
  await page.addStyleTag({content:".research-toast{display:none!important}"});
  await page.locator('[data-tab="gear"]').click();
  // Every tab wears its icon; the Forge sits between Provisions and Equipment.
  const tabs=await page.locator("[data-geartab]").evaluateAll(es=>es.map(e=>[e.dataset.geartab,!!e.querySelector(".sprite-icon, img, .ui-sprite")]));
  assert.deepEqual(tabs.map(t=>t[0]).slice(0,3),["provisions","forge","equipment"]);
  assert.ok(tabs.every(t=>t[1]),`every tab has an icon: ${JSON.stringify(tabs)}`);
  await page.locator('[data-geartab="forge"]').click();
  await expect(page.locator(".forge-row")).toHaveCount(4);
  await expect(page.locator(".forge-slot")).toHaveCount(20);
  await expect(page.locator(".forge-timer")).toHaveText("Idle - No active jobs");
  await expect(page.locator('[data-forge-add="earth"]')).toHaveClass(/dim/);
  await expect(page.locator('[data-forge-add="fire"]')).not.toHaveClass(/dim/);
  await page.locator('[data-forge-add="fire"]').click();
  await expect(page.locator('[data-forge-count="fire"]')).toHaveText("1/20");
  await expect(page.locator('[data-forge-ore="fire"]')).toHaveText("1.22K");
  await expect(page.locator(".forge-slot.working.ore-fire")).toHaveCount(1);
  await expect(page.locator(".forge-timer")).toHaveText(/^(600\.0|599\.\d)s$/);
  // Max takes what the ore pays for: Water's 25 ore make two orders.
  await page.locator('[data-forge-max="water"]').click();
  await expect(page.locator('[data-forge-count="water"]')).toHaveText("2/20");
  await expect(page.locator('[data-forge-add="water"]')).toHaveClass(/dim/);
  // Held, +1 keeps queuing, three a second.
  const add=page.locator('[data-forge-add="fire"]'), box=await add.boundingBox();
  await page.mouse.move(box.x+box.width/2,box.y+box.height/2);await page.mouse.down();
  await page.waitForTimeout(1100);await page.mouse.up();
  const held=Number((await page.locator('[data-forge-count="fire"]').textContent()).split("/")[0]);
  assert.ok(held>=4&&held<=6,`a held +1 queued ${held - 1} more`);
  await page.waitForTimeout(500);
  assert.equal(Number((await page.locator('[data-forge-count="fire"]').textContent()).split("/")[0]),held,"letting go stops it");
  // Before Tower IV floor 20's Goal, the only upgrade shown is the Mana
  // Forge as "???", saying where it unlocks; no Ingots before the Catacombs.
  await expect(page.locator(".forge-upgrades h3")).toHaveText("Forge Upgrades");
  await expect(page.locator(".furnace-up")).toHaveCount(1);
  await expect(page.locator(".furnace-up.unrevealed")).toHaveText(/\?\?\?\s*Unlock in Tower IV/);
  await expect(page.locator("[data-forge-ingot]")).toHaveCount(0);
  // The Forge's level: Upgrade costs 1 Brass Ingot, then 2; each level adds a
  // worker, which takes the next order at once; the number flashes and sparks.
  await expect(page.locator(".forge-level-head h3")).toHaveText("Forge Level 1");
  await expect(page.locator("[data-forge-level-up]")).toHaveText("Upgrade1");
  await page.locator("[data-forge-level-up]").click();
  await expect(page.locator(".forge-level-head h3")).toHaveText("Forge Level 2");
  await expect(page.locator("[data-forge-level].flash")).toHaveCount(1);
  await expect(page.locator(".forge-level-sparks i")).toHaveCount(18);
  await expect(page.locator(".forge-progress")).toHaveCount(2);
  await expect(page.locator(".forge-slot.working")).toHaveCount(2);
  await expect(page.locator("[data-forge-level-up]")).toHaveText("Upgrade2");
  await page.locator("[data-forge-level-up]").click();
  await expect(page.locator(".forge-level-head h3")).toHaveText("Forge Level 3");
  await expect(page.locator("[data-forge-level-up]")).toHaveText("Upgrade4");
  await expect(page.locator("[data-forge-level-up]")).toBeDisabled();
  await expect(page.locator(".forge-level-sparks")).toHaveCount(0,{timeout:3000});
  for(const width of [320,390,1024]){
    await page.setViewportSize({width,height:844});
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`no sideways scroll at ${width}`);
    await page.locator("#gear").screenshot({path:`test-results/forge/forge-${width}.png`});
  }
  const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem("towerdelve.v1")).equipment.forge);
  assert.equal(saved.queue.length,held+2,"every order is saved");
  assert.equal(saved.level,3,"the level is saved");
  // 600 seconds on, the three workers' bars are banked, sparkling, and the next orders start.
  await page.clock.setFixedTime(new Date(FIXED_TIME.getTime()+600_000));
  await expect(page.locator('[data-forge-bar="fire"]')).toHaveText("1");
  await expect(page.locator(".forge-sparkle")).toHaveCount(2); // Fire and Water, smelting side by side
  await expect(page.locator('[data-forge-count="fire"]')).toHaveText(`${held-1}/20`);
  await expect(page.locator('[data-forge-work="0"] .forge-timer')).toHaveText("600.0s");
  // Reopened as if the order in the furnace began an hour ago: what smelted
  // meanwhile shows on its own (no Offline Gold owed), by element.
  await page.evaluate(()=>{
    const s=JSON.parse(localStorage.getItem("towerdelve.v1"));s.equipment.forge.queue[0].startedAt-=3_600_000;
    sessionStorage.setItem("forgeFixture",JSON.stringify(s));
  });
  await page.reload({waitUntil:"domcontentloaded",timeout:60000});await booted();
  await expect(page.locator("#modal .offline-gold h2")).toHaveText("While You Were Away");
  await expect(page.locator("#modal .offline-bars .bar-icon").first()).toBeVisible();
  await page.locator("#modal").screenshot({path:"test-results/forge/offline.png"});
  await page.locator("#offline-claim").click();
  await expect(page.locator("#modal")).not.toBeVisible();
  // With the Catacombs open the Ingots show beside Furnace Upgrades; at
  // level 11 the workers fill three columns of four or fewer, at 40 eight of
  // five, and the Upgrade reads MAX in gold.
  for(const [level,columns,rows] of [[11,3,4],[40,8,5]]){
    await page.evaluate(level=>{
      const s=JSON.parse(localStorage.getItem("towerdelve.v1"));s.equipment.forge.level=level;s.upgrades.catacombs=1;s.goals.claimed[4]=[20];
      Object.assign(s.catacombs.ingots,{brass:12,iron:3456,steel:0,nickel:7});
      sessionStorage.setItem("forgeFixture",JSON.stringify(s));
    },level);
    await page.reload({waitUntil:"domcontentloaded",timeout:60000});await booted();
    await page.locator('[data-tab="gear"]').click();await page.locator('[data-geartab="forge"]').click();
    await expect(page.locator(".forge-progress")).toHaveCount(level);
    const grid=await page.locator(".forge-workers").evaluate(w=>({columns:getComputedStyle(w).gridTemplateColumns.split(" ").length,rows:getComputedStyle(w).gridTemplateRows.split(" ").length}));
    assert.deepEqual(grid,{columns,rows},`level ${level}'s workers`);
    await expect(page.locator("[data-forge-ingot]")).toHaveText(["12","3.45K","0","7"]);
    for(const width of [320,390]){
      await page.setViewportSize({width,height:844});
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`no sideways scroll at ${width}, level ${level}`);
      await page.locator("#gear").screenshot({path:`test-results/forge/forge-level-${level}-${width}.png`});
    }
  }
  await expect(page.locator("[data-forge-level-up]")).toHaveText("MAX");
  await expect(page.locator("[data-forge-level-up]")).toHaveClass(/maxed/);
  // The Goal claimed, the Mana Forge shows, and Forge Work Queue Capacity
  // after it as "???" until the Mana Forge is bought. The Catacombs being
  // open, Equipment Rarity Cap shows too, at the end.
  await expect(page.locator(".furnace-up")).toHaveCount(3);
  await expect(page.locator(".furnace-up").last()).toHaveAttribute("data-furnace","rarityCap");
  await expect(page.locator("[data-furnace=forgeCapacity]")).toHaveText(/\?\?\?\s*Unlock by purchasing the Mana Forge/);
  await expect(page.locator(".forge-mana")).toBeHidden();
  await page.evaluate(()=>{
    const s=JSON.parse(localStorage.getItem("towerdelve.v1"));s.gold=20000;s.equipment.forge.mana=100;Object.assign(s.equipment.bars,{fire:100,water:100,air:100,earth:100});
    s.equipment.forge.queue=[];sessionStorage.setItem("forgeFixture",JSON.stringify(s));
  });
  await page.reload({waitUntil:"domcontentloaded",timeout:60000});await booted();
  await page.locator('[data-tab="gear"]').click();await page.locator('[data-geartab="forge"]').click();
  // The Mana Forge's price: the four bars two a row, then the Gold centred on its own row.
  await expect(page.locator("[data-furnace-buy=manaForge] .furnace-price")).toHaveCount(5);
  const [buyBox,goldBox,barBox]=await Promise.all([page.locator("[data-furnace-buy=manaForge]").boundingBox(),
    page.locator("[data-furnace-buy=manaForge] .furnace-price").nth(4).boundingBox(),page.locator("[data-furnace-buy=manaForge] .furnace-price").nth(3).boundingBox()]);
  assert.ok(goldBox.y>barBox.y,"the Gold sits below the bars");
  assert.ok(Math.abs(goldBox.x+goldBox.width/2-(buyBox.x+buyBox.width/2))<3,"the Gold is centred");
  await expect(page.locator(".forge-hide-done")).toHaveCount(0);
  await page.locator("[data-furnace-buy=manaForge]").click();
  await expect(page.locator("[data-furnace-buy=manaForge]")).toHaveText("MAX");
  await expect(page.locator("[data-furnace-buy=manaForge]")).toHaveClass(/maxed/);
  // Bought, it reveals Forge Work Queue Capacity and Mana Production, with
  // Forge Mana Capacity next as "???"; Hide Completed Upgrades appears.
  await expect(page.locator(".furnace-up")).toHaveCount(5);
  await expect(page.locator("[data-furnace=manaCapacity]")).toHaveText(/\?\?\?\s*Unlock by upgrading Forge Work Queue Capacity to level 10/);
  await expect(page.locator("[data-furnace-buy=manaProduction]")).toHaveClass(/dim/);
  await expect(page.locator(".forge-hide-done")).toHaveCount(1);
  await page.locator("[data-furnace-buy=forgeCapacity]").click();
  await expect(page.locator(".forge-slot")).toHaveCount(21);
  // The queue lays its cells 25 a row, so 100 slots make four rows.
  assert.equal(await page.locator(".forge-queue").evaluate((q)=>getComputedStyle(q).gridTemplateColumns.split(" ").length),25);
  await expect(page.locator(".forge-mana")).toBeVisible();
  await expect(page.locator("[data-forge-mana]")).toHaveText("0 / 40K");
  await expect(page.locator(".forge-progress.mana")).toHaveCount(40);
  // Smelting folds away, leaving the upgrades higher on the screen.
  const before=await page.locator(".furnace-list").boundingBox();
  await page.locator(".forge-smelting > summary").click();
  await expect(page.locator(".forge-rows")).toBeHidden();
  assert.ok((await page.locator(".furnace-list").boundingBox()).y<before.y,"the upgrades move up as Smelting folds");
  await page.locator("#gear").screenshot({path:"test-results/forge/furnace.png"});
  // Hide Completed Upgrades takes the Mana Forge out of the list, and stays checked.
  await page.locator("[data-forge-hide-done]").check();
  await expect(page.locator("[data-furnace=manaForge]")).toHaveCount(0);
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem("towerdelve.v1")).equipment.forge.hideDone),true);
  // Forge Work Queue Capacity at 30: 50 slots in two rows, and the four Ore
  // Auto-Queues, each a currency a row. Buying Fire's opens Fire's Auto.
  await page.evaluate(()=>{
    const s=JSON.parse(localStorage.getItem("towerdelve.v1"));Object.assign(s.equipment.forge.upgrades,{forgeCapacity:30});
    s.equipment.forge.mana=5000;s.equipment.bars.fire=300;sessionStorage.setItem("forgeFixture",JSON.stringify(s));
  });
  await page.reload({waitUntil:"domcontentloaded",timeout:60000});await booted();
  await page.locator('[data-tab="gear"]').click();await page.locator('[data-geartab="forge"]').click();
  await expect(page.locator(".forge-slot")).toHaveCount(50);
  const slotRows=await page.locator(".forge-slot").evaluateAll(es=>new Set(es.map(e=>Math.round(e.getBoundingClientRect().y))).size);
  assert.equal(slotRows,2,"50 slots make two rows");
  await expect(page.locator("[data-furnace=forgeCapacity]")).toHaveCount(0);
  for(const ore of ["fire","water","earth","air"]) await expect(page.locator(`[data-furnace-buy=${ore}AutoQueue]`)).toHaveCount(1);
  const prices=page.locator("[data-furnace-buy=fireAutoQueue] .furnace-price");
  assert.ok((await prices.nth(1).boundingBox()).y>(await prices.nth(0).boundingBox()).y,"a currency a row");
  await expect(page.locator("[data-forge-auto]")).toHaveCount(0);
  await page.locator("[data-furnace-buy=fireAutoQueue]").click();
  await expect(page.locator("[data-furnace=fireAutoQueue]")).toHaveCount(0);
  await expect(page.locator("[data-forge-auto=fire]")).toHaveCount(1);
  await expect(page.locator("[data-forge-auto]")).toHaveCount(1);
  await page.locator("#gear").screenshot({path:"test-results/forge/auto-queue.png"});
  // The Catacombs open, Equipment Rarity Cap shows last, priced in Mana,
  // Gold, Gems and Ingots, a currency a row past two.
  await expect(page.locator("[data-furnace-buy=rarityCap] .furnace-price")).toHaveCount(4);
  // On the Reforge screen, three Epics kept toward a Legendary with the cap
  // at 0: a red message, and Reforge stays off.
  await page.evaluate(()=>{
    const s=JSON.parse(localStorage.getItem("towerdelve.v1"));s.equipment.forge.mana=1e6;
    for(const id of ["e901","e902","e903"]) s.equipment.items.push({id,def:"raptorBlade",rarity:"epic",level:0});
    sessionStorage.setItem("forgeFixture",JSON.stringify(s));
  });
  await page.reload({waitUntil:"domcontentloaded",timeout:60000});await booted();
  await page.locator('[data-tab="gear"]').click();await page.locator('[data-geartab="equipment"]').click();
  await page.locator('[data-eq-view="assemble"]').click();await page.locator('[data-eq-target="e901"]').click();
  await expect(page.locator(".eq-capped")).toHaveText("Upgrade the Forge's Equipment Rarity Cap to reforge equipment to this rarity tier.");
  assert.equal(await page.locator(".eq-capped").evaluate(e=>getComputedStyle(e).color),"rgb(255, 122, 106)");
  await expect(page.locator("#eq-asm-go")).toBeDisabled();
  await page.locator("#gear").screenshot({path:"test-results/forge/reforge-capped.png"});
  assert.deepEqual(errors,[]);
  console.log("Forge browser checks passed.");
} finally {
  await bounded(browser.close());
  await bounded(server.close());
}
