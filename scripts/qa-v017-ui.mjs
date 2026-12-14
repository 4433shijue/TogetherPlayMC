import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {createApp} from '../src/server.mjs';
const {chromium}=await import(pathToFileURL(process.env.TOGETHER_PLAYWRIGHT).href);
const directory=path.resolve('work/v017-ui-'+Date.now()),screenshots=path.resolve('docs/screenshots/v017');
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
  await q('[data-page=roles]').click();
  await q('[data-form=puppy]').waitFor();
  await q('[data-expression=hopeful]').waitFor();
 };
 await open();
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
 assert.deepEqual(errors,[]);
 console.log('13 colors, reload, palette, motion and reduced motion passed at both viewport sizes.');
}finally{await browser?.close();await app.close();}
