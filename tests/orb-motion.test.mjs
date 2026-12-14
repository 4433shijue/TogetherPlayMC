import assert from 'node:assert/strict';
import test from 'node:test';
import {orbFaces} from '../src/orb-faces.mjs';
import {sampleTrack,featureInk,edgeInk} from '../src/orb-render.mjs';
import {orbCatalogue} from '../src/orb-forms.mjs';
import {readFileSync} from 'node:fs';
const meshes=JSON.parse(readFileSync(new URL('../web/orb-meshes.json',import.meta.url))).meshes;

test('all 20 tracks interpolate without overshoot, stop in reduced motion and keep the three face families',()=>{
 assert.equal(new Set(orbFaces.map(f=>f.id)).size,20);
 for(const f of orbFaces){
  for(const face of [f,f.variants.puppy,f.variants.kitten]){
   assert.ok(face.parts.some(p=>p.group==='eyes'));
   assert.ok(face.parts.some(p=>p.group==='mouth'));
  }
  assert.ok(f.track.length>=2);
  for(const [i,row] of f.track.entries()){
   assert.equal(row.length,8);
   if(!i)continue;
   const a=f.track[i-1];
   assert.ok(row[0]>a[0]);
   const mid=sampleTrack(f,(a[0]+row[0])/2);
   assert.ok(mid.every((n,k)=>Math.abs(n-(a[k]+row[k])/2)<1e-6));
   assert.deepEqual(sampleTrack(f,row[0],true),[0,0,0,1,1,1,0,0]);
  }
 }
});
test('extreme palettes add a contrast edge without replacing custom ink',()=>{
 for(const color of ['#000000','#FFFFFF','#AA6688']){
  const a={form:'orb',color,eyeColor:color,autoEyeColor:false};
  assert.equal(featureInk(orbCatalogue,meshes,a),color);
  assert.ok(edgeInk(orbCatalogue,meshes,a,36,13));
 }
});
