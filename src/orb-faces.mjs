// The console and all four loaders consume the same flattened strokes and motion tracks.
const ellipse=(x,y,rx,ry,group='eyes',color='ink',opacity=1)=>({type:'ellipse',x,y,rx,ry,group,color,opacity,anchor:[x,y]});
const stroke=(points,width,group='mouth',color='ink',opacity=1)=>({type:'line',points,width,group,color,opacity,anchor:points[Math.floor(points.length/2)]});
function curve(x,y,cx,cy,endX,endY,width=3.2,group='mouth'){
 return stroke(Array.from({length:7},(_,i)=>{
  const t=i/6,s=1-t;
  return [s*s*x+2*t*s*cx+t*t*endX,s*s*y+2*t*s*cy+t*t*endY].map(n=>+n.toFixed(2));
 }),width,group);
}
const defaults={left:1,right:1,size:1,gazeX:0,gazeY:0,arch:0,tilt:0,leanEye:0,mark:0,
  blush:0,width:12,smile:4,slant:0,gap:0,roll:0,pitch:0,turn:0,lean:0,tears:0};
const moods={
  calm:{},
  happy:{left:0,right:0,arch:6.5,width:14,smile:5.2,gap:4,blush:.34,lean:.018},
  curious:{left:.84,right:1.1,gazeX:2.5,gazeY:-1.4,width:4.7,gap:4.4,smile:0,roll:-9},
  worried:{left:.81,right:.81,leanEye:.26,mark:.86,width:10,smile:-4,pitch:3},
  thinking:{left:.77,right:.77,size:.87,gazeX:4.8,gazeY:-4.1,slant:-.9,width:7.6,smile:-.3,roll:5,pitch:-5},
  responding:{left:1.01,right:1.01,width:9,gap:5.9,smile:1.5,lean:.024},
  shy:{left:.77,right:.77,gazeX:-4.1,gazeY:3.2,width:8,slant:-1.2,smile:3,blush:.8,roll:5,pitch:6},
  surprised:{left:1.15,right:1.15,size:1.39,width:6.3,smile:0,gap:8.8,pitch:-2},
  sleepy:{left:0,right:0,arch:-4.8,gazeY:3,width:5,smile:.1,gap:1.5,roll:-8,pitch:7},
  proud:{left:0,right:0,arch:2.1,tilt:-3.3,width:14,smile:5,slant:-2.9,pitch:-8,roll:3},
  sad:{left:.62,right:.62,size:.9,leanEye:.38,gazeY:4,width:9,smile:-4.6,tears:1,pitch:7},
  wink:{left:0,right:1,arch:4.6,gazeX:-.7,width:13,smile:5.1,slant:2,blush:.19,roll:-5},
  confused:{left:1.03,right:.59,size:.91,gazeX:2,width:8,smile:-1.5,slant:-2.8,roll:11},
  relieved:{left:0,right:0,arch:-4,width:13,smile:4,blush:.18,pitch:2},
  speechless:{left:0,right:0,width:8,smile:0,pitch:1},
  hurt:{left:.87,right:.87,leanEye:.48,gazeY:-1,width:7.5,smile:-3.7,blush:.2,pitch:5},
  smirk:{left:0,right:0,arch:4,width:10,smile:3.9,slant:-3,roll:-7,blush:.28},
  sideEye:{left:0,right:0,tilt:3.6,arch:-.32,gazeX:3.8,gazeY:1.3,width:8,smile:-2,slant:1.9,roll:-5,turn:-.16},
  hopeful:{left:1.1,right:1.1,size:1.13,gazeY:-2,blush:.29,smile:3.4,gap:2.9,width:9,pitch:-4,lean:.053},
  daze:{left:.71,right:.71,size:.74,gazeX:-2.1,gazeY:-.6,smile:0,gap:2.9,width:5,roll:4}
};


const states=[
 ['calm','平静','安静陪在你身边',{priority:0}],
 ['happy','开心','手动留下合照时',{blink:false,bob:.022}],
 ['curious','好奇','主动让他看一张图时',{tilt:-4}],
 ['worried','担心','看到你受伤时',{duration:5000,priority:5}],
 ['thinking','思考','等待模型回答时',{priority:1,bob:.008}],
 ['responding','回应','认真回答你时',{duration:3000}],
 ['shy','害羞','听到你的夸奖和亲近话时',{blink:false,tilt:-5,duration:4200,priority:3}],
 ['surprised','惊讶','第一次看到新维度时',{duration:3200,priority:3,bob:.016}],
 ['sleepy','困困','夜深久坐，或你躺下休息时',{blink:false,tilt:3,duration:5500,priority:1,bob:.006}],
 ['proud','小得意','你获得一个新进度时',{blink:false,tilt:3,duration:4200,priority:3}],
 ['sad','难过','你在冒险中倒下时',{duration:6000,priority:6,bob:.005}],
 ['wink','眨眼','被你叫到名字或打招呼时',{blink:false,tilt:-3,priority:3,duration:2400}],
 ['confused','疑惑','图片看不清或请求出错时',{tilt:5,duration:4000,priority:3}],
 ['relieved','安心','受伤后恢复过来时',{blink:false,duration:4000,priority:3,bob:.009}],
 ['speechless','无语','听见故意逗它的冷笑话时',{duration:3900}],
 ['hurt','委屈','被你开玩笑说不带它时',{duration:4700}],
 ['smirk','偷笑','和你分享笑话时',{duration:3600}],
 ['sideEye','嫌弃','你请它尝尝腐肉时',{duration:3800}],
 ['hopeful','期待','收到一起出发的邀请时',{duration:4200}],
 ['daze','发呆','安全地停下休息一会儿时',{duration:5000,priority:0}]
];
function sketch(id,species){
 const cat=species==='kitten',a={...defaults,...moods[id]},parts=[];
 if(cat&&id==='wink'){a.left=a.right=1;a.roll=-1.3}
 for(const side of [-1,1]){
  const x=side*36+a.gazeX,y=13-a.gazeY,open=side<0?a.left:a.right;
  if(open){
   const rx=7.55*a.size,ry=9.55*open;
   parts.push({...ellipse(x,y,rx,ry),angle:side*a.leanEye});
   if(id!=='daze')parts.push({...ellipse(x-rx*.31,y+ry*.38,1.85,1.85,'eyes','#FFF5DD'),anchor:[x,y]});
  }else{
   const d=side*a.tilt;
   parts.push(curve(x-9,y-a.arch*.5+d,x,y+a.arch*1.5,x+9,y-a.arch*.5-d,4,'eyes'));
  }
  if(a.mark)parts.push(stroke([[x-side*4,y+17],[x+side*5,y+13]],2.8,'brows'));
  if(a.blush)parts.push(ellipse(side*46,-1,10,4.3,'blush','#F78280',a.blush));
  if(cat)for(const dy of [-7,-16])parts.push(stroke([[side*55,dy],[side*70,dy+(dy+11)*.49]],2,'whiskers'));
 }
 if(a.tears)parts.push(ellipse(41,-2,3.6,5,'accent','#79C5E0'));
 if(species)parts.push(ellipse(0,-7,cat?5.7:7.2,cat?3.6:4.6,'nose','nose'));
 const w=a.width,m=a.smile,d=a.slant,y=species?-17:-11;
 if(a.gap){
  parts.push(ellipse(0,y-3,w,a.gap+1,'mouth'));
  if(id==='responding'||id==='happy')parts.push(ellipse(0,y-3-a.gap*.54,w*.61,a.gap*.34,'mouth','#F49E95'));
 }else if(species&&['calm','wink','shy','smirk','relieved'].includes(id)){
  parts.push(curve(-w,y+d+1,-w*.47,y-m*1.63+d*.5,0,y+1.6),curve(0,y+1.6,w*.47,y-m*1.63-d*.5,w,y-d+1));
 }else parts.push(curve(-w,y+m*.58+d,0,y-m*1.62,w,y+m*.58-d));
 const outlines=parts.filter(p=>p.color==='ink').map(p=>({...p,color:'outline',...(p.type==='ellipse'?{rx:p.rx+1.35,ry:p.ry+1.35}:{width:p.width+2.4})}));
 return {parts:[...outlines,...parts],tilt:cat?a.roll*.73:a.roll,slowBlink:cat&&id==='wink'};
}

// Each row: elapsed ms, horizontal eye offset, vertical offset, openness, blush, mouth scale, ear lift, bounce.
const tracks={
 calm:[[0,0,0,1,1,1,0,0],[3500,0,0,1,1,1,0,0],[4100,3,1,1,1,1,0,0],[4900,3,1,1,1,1,0,0],[5500,0,0,1,1,1,0,0],[9200,0,0,1,1,1,0,0]],
 curious:[[0,0,0,1,1,1,0,0],[560,2,2,1,1,1,8,.016],[2600,2,2,1,1,1,4,0],[3400,0,0,1,1,1,0,0]],
 worried:[[0,0,0,1,1,1,0,0],[680,0,-2,.86,1,1,-6,-.024],[3900,0,-2,1,1,1,-4,-.012],[5000,0,0,1,1,1,0,0]],
 responding:[[0,0,0,1,1,1,0,0],[320,0,1,1,1,1,4,.015],[850,0,0,1,1,1,0,0]],
 sleepy:[[0,0,2,1,1,1,0,0],[1400,0,-1,.4,1,1,0,-.025],[2900,0,-2,1,1,1,0,-.036],[4800,0,0,1,1,1,0,0]],
 proud:[[0,0,0,1,1,1,0,0],[540,0,3,1,1,1,5,.047],[2800,0,3,1,1,1,2,.015],[4000,0,0,1,1,1,0,0]],
 sad:[[0,0,0,1,1,1,0,0],[1200,0,-2,.84,1,1,-4,-.03],[5600,0,0,1,1,1,0,0]],
 wink:[[0,0,0,1,1,1,0,0],[400,1,1,1,1,1,0,.02],[1050,0,0,1,1,1,0,0]],
 confused:[[0,0,0,1,1,1,0,0],[720,-4,0,.86,1,1,6,0],[1830,3,2,1,1,1,1,0],[3400,0,0,1,1,1,0,0]],
 speechless:[[0,0,1,1,1,1,0,0],[360,0,-1,1,1,1,0,-.022],[3200,0,-1,1,1,1,0,-.022],[3900,0,0,1,1,1,0,0]],
 hurt:[[0,0,0,1,1,1,0,0],[480,0,-1,.83,1,1,-9,-.018],[3400,0,-1,.86,1,1,-6,-.01],[4600,0,0,1,1,1,0,0]],
 daze:[[0,0,0,1,1,1,0,0],[1800,-2,1,1,1,1,0,0],[2410,-2,0,.1,1,1,0,-.01],[3130,-2,0,1,1,1,0,0],[5000,0,0,1,1,1,0,0]],
 shy:[[0,4,-3,1,0,.6,0,0],[160,4,-3,1,0,.6,0,0],[330,3,-2,.09,0,.6,3,0],[880,0,0,1,.45,.7,8,-.015],[1600,0,0,1,1,1,0,0],[2820,0,0,1,1,1,0,0],[3480,4,-3,1,.7,1,3,0],[4200,4,-3,1,.3,1,0,0]],
 thinking:[[0,-5,-3,1,1,1,0,0],[480,0,0,1,1,1,7,0],[1600,0,0,1,1,1,2,0],[2240,-9,0,1,1,1,0,0],[3100,-9,0,1,1,1,0,0],[3600,-5,-3,1,1,1,0,0]],
 happy:[[0,0,0,1,1,1,0,0],[290,0,0,1,1,1,9,.08],[570,0,0,1,1,1,1,-.012],[840,0,0,1,1,1,0,0]],
 surprised:[[0,0,0,.6,1,.6,0,0],[200,0,0,1,1,1,10,.11],[480,0,0,1,1,1,0,-.02],[760,0,0,1,1,1,0,0]],
 smirk:[[0,0,0,1,1,1,0,0],[280,0,0,1,1,1,5,.034],[460,0,0,1,1,1,0,0],[660,0,0,1,1,1,5,.03],[900,0,0,1,1,1,0,0]],
 hopeful:[[0,0,0,1,1,1,0,0],[380,0,2,1,1,1,10,.025],[1800,0,2,1,1,1,6,.015],[3600,0,0,1,1,1,0,0]],
 sideEye:[[0,-4,0,1,1,1,0,0],[500,0,0,1,1,1,-6,0],[3200,0,0,1,1,1,0,0]],
 relieved:[[0,0,0,1,0,1,0,0],[800,0,0,1,1,1,0,.025],[2100,0,0,1,1,1,0,0]]
};
export const orbFaces=states.map(([id,label,cue,settings])=>({
 id,label,cue,pitch:moods[id].pitch||0,turn:moods[id].turn||0,blink:moods[id].left!==0,duration:3600,priority:2,bob:.012,...settings,
 ...sketch(id),track:tracks[id]||[],variants:{puppy:sketch(id,'puppy'),kitten:sketch(id,'kitten')}
}));
