import {readFileSync,writeFileSync,readdirSync,mkdirSync} from 'node:fs';
import {decodePng,encodePng} from './ui-atlas-png.mjs';
import postcss from 'postcss';
import {createHash} from 'node:crypto';
const output='public/assets/atlases';mkdirSync(output,{recursive:true});
const style=JSON.parse(readFileSync('public/assets/style/manifest.json')).assets;
const entries=[];
// The death interlude is UI artwork even though its animation sheet exceeds icon size.
for(const [id,a] of Object.entries(style)){
 if(/^(forest-|biome-|combat-assassin-body$|combat-(?:assassin|ensnaring|venomous)-body-|combat-snare-trap|dungeon-|ambient-|lake-|desert-|caravan-|journey-|blacksmith-|hero-|square-door-|env-|sand-|crate-\d+$|barrel-\d+$|water-|moss-|vine-|flower-|glowing-|torch-animation|torch-hardware|terrain|tower-[123]-|tower-floor)/.test(id)||(id!=="death-infinity"&&(a.width>96||a.height>96)))continue;
 entries.push({path:`assets/style/${a.file}`,width:a.width,height:a.height});
}
for(const folder of ['', 'legacy/'])for(const name of readdirSync(`public/assets/ui/frames/${folder}`).filter(n=>n.endsWith('.png'))){const path=`assets/ui/frames/${folder}${name}`,b=readFileSync(`public/${path}`);entries.push({path,width:b.readUInt32BE(16),height:b.readUInt32BE(20)});}
// Append the large interlude after ordinary sprites, preserving their existing texel positions.
// Append the new Catacombs subjects without moving existing atlas texels.
entries.sort((a,b)=>Number(a.path.includes("/catacomb-"))-Number(b.path.includes("/catacomb-"))||Number(a.path==="assets/style/death-infinity.png")-Number(b.path==="assets/style/death-infinity.png")||b.height-a.height||b.width-a.width||a.path.localeCompare(b.path));
const width=1024,padding=2;let x=padding,y=padding,rowHeight=0;
const catacombEntries=entries.filter(e=>e.path.includes("/catacomb-"));
// Keep the new stairs after the previously packed Catacombs sprites.
catacombEntries.sort((a,b)=>Number(a.path.endsWith("/catacomb-stairs-down.png"))-Number(b.path.endsWith("/catacomb-stairs-down.png")));
const existing=entries.filter(e=>!e.path.includes("/catacomb-"));
const place=e=>{if(x+e.width+padding>width){x=padding;y+=rowHeight+padding*2;rowHeight=0;}e.x=x;e.y=y;x+=e.width+padding*2;rowHeight=Math.max(rowHeight,e.height);};
for(const e of existing)place(e);
// Reuse the empty strip beside the final animation sheet. Existing pixels,
// source rectangles and texture dimensions stay unchanged for this batch.
const tail=existing.find(e=>e.path==="assets/style/death-infinity.png");
const start=tail.x+tail.width+padding*2;
let gx=start,gy=tail.y,gh=0,overflow=false;
for(const e of catacombEntries){
 if(gx+e.width+padding>width){gx=start;gy+=gh+padding*2;gh=0;}
 if(!overflow && gy+e.height<=tail.y+tail.height){e.x=gx;e.y=gy;gx+=e.width+padding*2;gh=Math.max(gh,e.height);}
 else {if(!overflow){overflow=true;x=padding;y=tail.y+tail.height+padding*2;rowHeight=0;}place(e);}
}
const height=2**Math.ceil(Math.log2(Math.max(...entries.map(e=>e.y+e.height))+padding));
const pixels=Buffer.alloc(width*height*4);
for(const e of entries){const input=decodePng(readFileSync(`public/${e.path}`));
 if(input.width!==e.width||input.height!==e.height)throw Error(`Manifest dimensions differ: ${e.path}`);
 for(let row=0;row<e.height;row++)input.pixels.copy(pixels,((e.y+row)*width+e.x)*4,row*e.width*4,(row+1)*e.width*4);
}
const png=encodePng(width,height,pixels);
writeFileSync(output+'/ui.png',png);
const revision=createHash('sha256').update(png).digest('hex').slice(0,16);
const regions=Object.fromEntries([...entries].sort((a,b)=>a.path.localeCompare(b.path)).map(({path,...r})=>[path,r]));
const vars={};const overrides=postcss.root();
const prefix=s=>s.replace(/^html(?=[\s.#:[>]|$)/,'html.experimental-atlas').replace(/^:root/,'html.experimental-atlas');
for(const name of readdirSync('src/styles').filter(n=>n.endsWith('.css'))){const root=postcss.parse(readFileSync(`src/styles/${name}`,'utf8'));
 root.walkRules(rule=>{
  const declarations=[];
  for(const d of rule.nodes??[]){if(d.type!=='decl')continue;let changed=false;
   const value=d.value.replace(/url\(["']?([^"')]+)["']?\)/g,(whole,url)=>{const path=url.replace(/^(\.\.\/)+public\//,'');if(!regions[path])return whole;changed=true;vars[path]??=`--atlas-${Object.keys(vars).length}`;return `var(${vars[path]}, none)`});
   if(changed)declarations.push(d.clone({value}));
  }
  if(!declarations.length)return;
  const r=postcss.rule({selector:rule.selectors.map(s=>/^html(?=[\s.#:[>]|$)|^:root/.test(s.trim())?prefix(s.trim()):`html.experimental-atlas ${s.trim()}`).join(',\n')});r.append(declarations);
  let wrapped=r,parent=rule.parent;while(parent&&parent.type!=='root'){if(parent.type==='atrule'){const a=parent.clone({nodes:[]});a.append(wrapped);wrapped=a;}parent=parent.parent;}overrides.append(wrapped);
 });
}
const manifest={image:'assets/atlases/ui.png',revision,width,height,padding,regions,cssVariables:vars};
writeFileSync(output+'/ui.json',JSON.stringify(manifest,null,2)+'\n');
writeFileSync('src/sprites/ui-atlas-data.ts','// Generated by tools/build-ui-atlas.mjs.\nexport const UI_ATLAS = '+JSON.stringify(manifest,null,2)+' as const;\n');
writeFileSync('src/sprites/ui-atlas.css','/* Generated atlas-only CSS image sources; original files stay intact. */\n'+overrides.toString()+'\n');
console.log(`Packed ${entries.length} UI images into ${width} × ${height}; ${Object.keys(vars).length} CSS image slices.`);
