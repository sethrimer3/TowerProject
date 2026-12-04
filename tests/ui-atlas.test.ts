import assert from 'node:assert/strict';
import {existsSync,readFileSync,readdirSync} from 'node:fs';
import { archivedSpriteUrl } from "./sprite-file.ts";
import test from 'node:test';
import {decodePng} from '../tools/ui-atlas-png.mjs';
import {UI_ATLAS} from '../src/sprites/ui-atlas-data.ts';
import {defaults,decode} from '../src/save/save.ts';
import {WORLD_ATLAS} from '../src/sprites/world-atlas-data.ts';
import {SPRITE_ASSETS} from '../src/sprites/assets.ts';
for(const atlasData of [UI_ATLAS,WORLD_ATLAS])test(atlasData.image+' preserves every original RGBA texel with non-overlapping padded regions',()=>{
 const atlas=decodePng(readFileSync(new URL('../public/'+atlasData.image,import.meta.url))),occupied=new Uint8Array(atlas.width*atlas.height);
 assert.equal(atlas.width,atlasData.width);assert.equal(atlas.height,atlasData.height);
 assert.ok(Object.keys(atlasData.regions).length>100);
 for(const [path,r]of Object.entries(atlasData.regions)){
  const original=decodePng(readFileSync(archivedSpriteUrl(path)));
  assert.deepEqual([original.width,original.height],[r.width,r.height],path);
  for(let y=0;y<r.height;y++){
   assert.deepEqual(atlas.pixels.subarray(((r.y+y)*atlas.width+r.x)*4,((r.y+y)*atlas.width+r.x+r.width)*4),original.pixels.subarray(y*r.width*4,(y+1)*r.width*4),path);
   for(let x=0;x<r.width;x++){const at=(r.y+y)*atlas.width+r.x+x;assert.equal(occupied[at],0,path);occupied[at]=1;}
  }
  for(let y=r.y-1;y<=r.y+r.height;y++)for(let x=r.x-1;x<=r.x+r.width;x++)if(x<r.x||x>=r.x+r.width||y<r.y||y>=r.y+r.height)assert.equal(atlas.pixels[(y*atlas.width+x)*4+3],0,`${path}: transparent gutter`);
 }
});
test('the retired Atlas setting is gone from new saves and dropped from old ones',()=>{
 const save=defaults();assert.equal('experimentalAtlas' in save.settings,false);
 const older=JSON.parse(JSON.stringify(save));older.settings.experimentalAtlas=false;
 assert.equal('experimentalAtlas' in decode(JSON.stringify(older)).settings,false);
});

test('both atlases carry every archived sprite exactly once',()=>{
 const paths=[...Object.keys(UI_ATLAS.regions),...Object.keys(WORLD_ATLAS.regions)];assert.equal(new Set(paths).size,paths.length);
 const archived:string[]=[];
 const scan=(dir:string)=>{for(const e of readdirSync(new URL(`../assets/legacy-sprites/${dir}`,import.meta.url),{withFileTypes:true}))if(e.isDirectory())scan(`${dir}/${e.name}`);else if(/\.png$/.test(e.name))archived.push(`assets/${dir}/${e.name}`);};
 for(const dir of ['style','ui/frames','themes'])scan(dir);
 assert.deepEqual(paths.sort(),archived.sort(),'run npm run sprites:atlas after adding or removing art');
 for(const path of SPRITE_ASSETS)assert.ok(paths.includes(path)||existsSync(new URL(`../public/${path}`,import.meta.url)),`${path} is neither packed nor shipped`);
});

test('stylesheets reach packed sprites only through their atlas variables',()=>{
 const named=new Set(Object.values(UI_ATLAS.cssVariables) as string[]);
 for(const name of readdirSync(new URL('../src/styles/',import.meta.url)).filter(n=>n.endsWith('.css'))){
  const css=readFileSync(new URL(`../src/styles/${name}`,import.meta.url),'utf8');
  for(const [,variable] of css.matchAll(/var\((--sprite-[a-z0-9-]+)/gi))assert.ok(named.has(variable),`${name}: ${variable} is not set at startup (npm run sprites:atlas)`);
  for(const [,path] of css.matchAll(/url\(["']?(?:\.\.\/)+public\/([^"')]+)/g))assert.ok(existsSync(new URL(`../public/${path}`,import.meta.url)),`${name}: ${path} is archived; use its atlas variable`);
 }
});
