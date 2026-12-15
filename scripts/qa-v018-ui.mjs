import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {createApp} from '../src/server.mjs';
const {chromium}=await import(pathToFileURL(process.env.TOGETHER_PLAYWRIGHT).href);
const directory=path.resolve('work/v018-ui-'+Date.now()),screenshots=path.resolve('docs/screenshots/v018');
await fs.mkdir(screenshots,{recursive:true});
const app=await createApp({directory,port:0,companionProfiles:[]});
let browser;
try{
 browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
 const page=await browser.newPage({viewport:{width:1440,height:960}}),errors=[];
 page.on('pageerror',e=>{errors.push(e.message);console.log(e.message);});
 const q=selector=>page.locator(selector);
 const open=async()=>{
  await page.goto(app.url);
  await q('[data-section=roles]').click();
  await q('[data-form=puppy]').waitFor();
  await q('[data-expression=hopeful]').waitFor();
 };
 await open();
 await q('[data-section=play]').click();
 assert.equal(await q('.setup-note button').innerText(),'游戏管理');
 await q('.setup-note button').click();
 await q('#add-game').waitFor();
 for(const [width,height] of [[1240,800],[390,844]]){
  await page.setViewportSize({width,height});
  await q('[data-section=play]').click();
  await q('#chat-input').fill('临时草稿');
  for(const group of ['roles','memory','goals','connect']){
   await q('[data-section='+group+']').click();
   for(const tab of await q('#tabs button:visible').all()){
    await tab.click();
    assert.equal(await q('main>.page.active').getAttribute('id'),'page-'+await tab.getAttribute('data-page'));
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   }
  }
  await q('[data-section=play]').click();
  assert.equal(await q('#chat-input').inputValue(),'临时草稿');
 }
 await page.setViewportSize({width:1440,height:960});
 await q('[data-section=roles]').click();
 await q('[data-page=roles]').click();
 await q('[data-form=puppy]').click();
 await q('#orb-palette').click();
 const ids=['color','color2','coreColor','accentColor','accessoryColor','eyeColor','muzzleColor','innerEarColor','noseColor','markingColor','markingColor2','chatNameColor','chatColor'];
 const values=['#EBC884','#C78B56','#F3C261','#996131','#67C8A4','#423133','#FFE5BB','#DF9B89','#543C41','#E9AE65','#F7D290','#AA6633','#113344'];
 const input=id=>q('#'+({chatColor:'chat-text',chatNameColor:'chat-name'}[id]||'orb-'+id)+'-hex');
 await q('#orb-autoEyeColor').uncheck();
 await q('#orb-mode').selectOption('gradient');
 for(const [i,id] of ids.entries()){
  await input(id).evaluate(e=>{const d=e.closest('details');if(d)d.open=true;});
  await input(id).fill(values[i]);
 }
 const exact=async()=>{for(const [i,id] of ids.entries())assert.equal((await input(id).inputValue()).toUpperCase(),values[i],id);};
 await q('[data-form=kitten]').click();
 await q('#orb-coatPattern').selectOption('cow');
 await q('#orb-ears').selectOption('round');
 await q('#orb-accessory').selectOption('scarf');
 await q('#orb-mode').selectOption('solid');
 await q('[data-form=puppy]').click();
 await q('#orb-dogBreed').selectOption('shiba');
 await q('#orb-ears').selectOption('preset');
 await q('#orb-mode').selectOption('gradient');
 await exact();
 const saved=page.waitForResponse(r=>r.url().endsWith('/api/roles')&&r.request().method()==='POST');
 await q('#role-form button.primary').click();
 assert.ok((await saved).ok());
 await open();
 await exact();
 for(const [width,height,label] of [[1440,960,'desktop'],[390,844,'mobile']]){
  await page.setViewportSize({width,height});
  await q('#expression-choice').selectOption('responding');
  const canvas=q('#orb-expression-preview canvas');
  await canvas.scrollIntoViewIfNeeded();
  const frame=()=>canvas.evaluate(el=>{
    const p=el.getContext('2d').getImageData(0,0,el.width,el.height).data;
    if(!p[(Math.floor(el.height/2)*el.width+Math.floor(el.width/2))*4+3])throw Error('empty surface');
    return el.toDataURL();
  });
  const before=await frame();await page.waitForTimeout(380);assert.notEqual(await frame(),before);
  await q('#expression-cycle').check();
  await page.waitForFunction(()=>document.querySelector('#expression-choice').value==='shy');
  await q('#expression-cycle').uncheck();
  await canvas.evaluate(e=>e.scrollIntoView({block:'center'}));
  await page.waitForTimeout(1050);
  await page.screenshot({path:path.join(screenshots,label+'.png')});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await q('#orb-reduced-motion').check();
  await page.waitForTimeout(250);const still=await frame();await page.waitForTimeout(460);
  assert.equal(still===await frame(),true,'stable reduced motion');
  await q('#orb-reduced-motion').uncheck();
 }
 await q('#orb-palette').click();
 for(const id of ['accessoryColor','eyeColor','chatNameColor','chatColor'])assert.equal((await input(id).inputValue()).toUpperCase(),values[ids.indexOf(id)]);
 await q('[data-section=play]').click();
 for(const [width,height,label] of [[1240,800,'home'],[390,844,'small']]){
  await page.setViewportSize({width,height});
  await page.waitForTimeout(600);
  const pixels=()=>q('#hero-orb canvas').evaluate(el=>{
   const p=el.getContext('2d').getImageData(el.width/2,el.height/2,1,1).data;
   if(!p[3])throw Error('Empty model');
   return el.toDataURL();
  });
  const before=await pixels();await page.waitForTimeout(680);assert.ok(before!==await pixels());
  await page.screenshot({path:path.join(screenshots,label+'.png')});
 }
 assert.deepEqual(errors,[]);
 console.log('13 colors, reload, palette, motion and reduced motion passed at both viewport sizes.');
}finally{await browser?.close();await app.close();}
