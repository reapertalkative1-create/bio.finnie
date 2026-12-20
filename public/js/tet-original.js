/* FINNIE Tet — render the original supplied 2K artwork with live CV fields.
   Coordinates are normalized to the 660 x 825 reference; no change to Noel. */
(function(){
 'use strict';
 const W=1024,RW=660,RH=825,k=W/RW;
 let portraitMask=null,portraitPending=null;
 function preparePortrait(){
  if(!portraitPending)portraitPending=new Promise((resolve,reject)=>{
   const mask=new Image();mask.onload=()=>{if(mask.naturalWidth!==740||mask.naturalHeight!==780){reject(Error('Mặt nạ ảnh Tết không đúng kích thước.'));return;}portraitMask=mask;resolve();};mask.onerror=()=>reject(Error('Không tải được mặt nạ ảnh Tết.'));mask.src='/assets/template/tet-portrait-alpha.png';
  }).catch(e=>{portraitPending=null;throw e;});
  return portraitPending;
 }
 function drawPortrait(c,avatar,scale){
  if(!portraitMask)throw Error('Mặt nạ ảnh Tết chưa tải xong.');
  // Raster alpha extracted from the supplied 2048 x 2559 image, crop (0,380,740,780).
  const w=740*RW/2048,h=780*RH/2559,y=380*RH/2559;
  const layer=document.createElement('canvas');layer.width=Math.ceil(w*k*scale);layer.height=Math.ceil(h*k*scale);
  const p=layer.getContext('2d');p.setTransform(layer.width/740,0,0,layer.height/780,0,0);p.imageSmoothingQuality='high';
  const x0=80,y0=65,w0=580,h0=692,r=Math.max(w0/avatar.naturalWidth,h0/avatar.naturalHeight),iw=avatar.naturalWidth*r,ih=avatar.naturalHeight*r;
  p.drawImage(avatar,x0+(w0-iw)/2,y0+(h0-ih)/2,iw,ih);
  p.globalCompositeOperation='destination-in';p.drawImage(portraitMask,0,0,740,780);
  c.drawImage(layer,0,y,w,h);layer.width=layer.height=1;
 }
 function extendTetWater(c,image,sx,sy,extra){
  const left=230,top=360,bottom=395;
  const seam=[[0,383],[20,383],[27,380],[36,376],[45,374],[60,374],[72,375],[85,376],[110,376],[120,378],[130,378],[142,378],[150,376],[160,376],[170,376],[180,375],[205,374],[230,374]];
  const w=Math.round(left*sx),h=Math.round((bottom-top)*sy),e=Math.max(1,Math.round(extra*sy));
  const patch=document.createElement('canvas');patch.width=w;patch.height=h;
  const p=patch.getContext('2d',{willReadFrequently:true});
  p.drawImage(image,0,top*sy,left*sx,(bottom-top)*sy,0,0,w,h);
  const original=p.getImageData(0,0,w,h).data;
  // Sample only clear ocean at the far left, away from frame, stars and flowers.
  const tw=24,th=48;
  p.drawImage(image,0,260*sy,8*sx,24*sy,0,0,tw,th);
  const water=p.getImageData(0,0,tw,th).data;
  patch.height=h+e;
  const out=p.createImageData(w,h+e),dst=out.data;
  let segment=0;
  const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
  const isWater=(i)=>original[i]<65&&original[i+2]>105&&original[i+2]>original[i]*1.6&&original[i+1]>original[i]*1.15;
  for(let x=0;x<w;x++){
   const lx=(x+.5)*left/w;
   while(segment<seam.length-2&&lx>seam[segment+1][0])segment++;
   const [ax,ay]=seam[segment],[bx,by]=seam[segment+1];
   const cut=Math.max(1,Math.min(h-1,Math.round((ay+(by-ay)*(lx-ax)/(bx-ax)-top)*h/(bottom-top))));
   const upper=((cut-1)*w+x)*4,lower=(cut*w+x)*4;
   const fadeA=isWater(upper)?Math.min(e/2,3*sy):0;
   const fadeB=isWater(lower)?Math.min(e/2,3*sy):0;
   for(let y=0;y<h+e;y++){
    const di=(y*w+x)*4;
    if(y<cut||y>=cut+e){const si=((y<cut?y:y-e)*w+x)*4;for(let ch=0;ch<4;ch++)dst[di+ch]=original[si+ch];continue;}
    const dy=y-cut,phase=dy%(2*th-2),wy=phase<th?phase:2*th-2-phase;
    const wi=(wy*tw+Math.min(tw-1,Math.floor(x*tw/w)))*4;
    const a=1-smooth((dy+1)/Math.max(1,fadeA)),b=1-smooth((e-dy)/Math.max(1,fadeB));
    for(let ch=0;ch<3;ch++)dst[di+ch]=water[wi+ch]*(1-a-b)+original[upper+ch]*a+original[lower+ch]*b;
    dst[di+3]=255;
   }
  }
  p.putImageData(out,0,0);c.drawImage(patch,0,top,left,bottom-top+extra);patch.width=patch.height=1;
 }
 function addTetAmbientGlow(c,extra){
  // All columns share this interior of the inserted water. Leave original art untouched.
  const top=389,bottom=368+extra,left=7,right=223;
  if(bottom-top<12)return;
  c.save();c.beginPath();c.rect(left,top,right-left,bottom-top);c.clip();
  c.globalCompositeOperation='screen';
  const rand=n=>{const v=Math.sin(n*127.1+311.7)*43758.5453;return v-Math.floor(v);};
  function light(x,y,r,a,warm,star){
   const rgb=warm?'255,222,139':'183,235,255';
   const g=c.createRadialGradient(x,y,0,x,y,r);
   g.addColorStop(0,`rgba(255,255,248,${a})`);g.addColorStop(.24,`rgba(${rgb},${a*.65})`);g.addColorStop(.6,`rgba(${rgb},${a*.18})`);g.addColorStop(1,`rgba(${rgb},0)`);
   c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);
   if(star){
    c.fillStyle=`rgba(255,249,218,${a*.85})`;c.beginPath();
    c.moveTo(x,y-r*.9);c.lineTo(x+r*.12,y-r*.12);c.lineTo(x+r*.64,y);c.lineTo(x+r*.12,y+r*.12);c.lineTo(x,y+r*.9);c.lineTo(x-r*.12,y+r*.12);c.lineTo(x-r*.64,y);c.lineTo(x-r*.12,y-r*.12);c.closePath();c.fill();
   }
  }
  for(let row=0;top+row*29+8<bottom-5;row++){
   for(let col=0;col<4;col++){
    const n=row*4+col+1,x=13+col*51+rand(n)*38,y=top+row*29+5+rand(n+71)*17;
    const star=n%5===1||n%7===0,r=star?4.2+rand(n+19)*2.8:1.8+rand(n+19)*2.4;
    if(y+r<bottom)light(x,y,r,star?.85:.22+rand(n+43)*.35,n%3!==0,star);
   }
  }
  c.restore();
 }
 function render(canvas,model,avatar,scale=1,measureOnly=false,image){
  const c=canvas.getContext('2d'),v=model.values||{},s=x=>String(x??'').trim().normalize('NFC');
  const font=(n,b=800)=>{c.font=b+' '+n+'px "Nunito Sans",Arial,sans-serif';};
  const wrap=(value,width,n,b=700)=>{font(n,b);const lines=[];for(const p of s(value).split(/\n/)){let line='';for(const word of p.split(/\s+/)){if(line&&c.measureText(line+' '+word).width>width){lines.push(line);line='';}if(c.measureText(word).width>width){for(const ch of Array.from(word)){if(line&&c.measureText(line+ch).width>width){lines.push(line);line='';}line+=ch;}}else line+=(line?' ':'')+word;}if(line)lines.push(line);}return lines.length?lines:['—'];};
  // Allocate all eight rows; changing a selection must not resize the CV.
  const rows=[['HỌ VÀ TÊN',s(v.fullname)||'HỌ VÀ TÊN'],['NGÀY SINH',v.birthdate],['GIỚI TÍNH',v.gender],['QUỐC TỊCH',v.country],['DÂN TỘC',v.folk],['SỐ ĐIỆN THOẠI',v.phone],[s(v.email).startsWith('@')?'TELEGRAM':'EMAIL',v.email],['ĐỊA CHỈ',v.address]];
  const rowLines=rows.map(r=>wrap(r[1],214,13.5)),rowHeights=rowLines.map((l,i)=>Math.max(38,Math.max(i===0||i===7?2:1,l.length)*17+14));
  const personalExtra=rowHeights.reduce((a,b)=>a+b,0)-190;
  const eduData=[['TRÌNH ĐỘ HỌC VẤN',s(v.degree)||'—']];
  const grade=/^([1-9]|1[0-2])\/12$/.exec(s(v.degree)),advanced=['Đại học','Cao đẳng'].includes(v.degree);
  if(advanced||grade)eduData.push([advanced?'TRƯỜNG HỌC':+grade[1]<=5?'TRƯỜNG TIỂU HỌC':+grade[1]<=9?'TRƯỜNG THCS':'TRƯỜNG THPT',s(v.school).toLocaleUpperCase('vi')||'—']);
  if(advanced)eduData.push(['THỜI GIAN',[v.fromYear,v.toYear].filter(Boolean).join(' – ')||'—'],['CHUYÊN NGÀNH',s(v.major).toLocaleUpperCase('vi')||'—'],['XẾP LOẠI TỐT NGHIỆP',s(v.classification)||'—']);
  const edu=eduData.map(([label,val])=>({label,lines:wrap(val,265,13.5,800)})),eduRows=[];
  for(let i=0;i<edu.length;i+=2){const pair=edu.slice(i,i+2);eduRows.push({pair,h:Math.max(40,...pair.map(x=>24+x.lines.length*17))});}
  const eduNeed=eduRows.reduce((n,row)=>n+row.h+5,0),eduExtra=Math.max(0,eduNeed-2);
  const jobs=[];
  for(const [i,e] of (model.experiences||[]).filter(e=>Object.values(e).some(s)).entries()){
    jobs.push({text:'KINH NGHIỆM '+(i+1)+' · '+s(e.companyName)+' · '+s(e.positionAgo),bold:true});
    const end=e.toYear==='Hiện tại'?'Hiện tại':[e.toMonth,e.toYear].filter(Boolean).join('/');
    jobs.push({text:[e.fromMonth,e.fromYear].filter(Boolean).join('/')+' – '+end,bold:false});
    jobs.push({text:s(e.desPositionAgo),bold:false});
  }
  const skills=[s(v.additionalSkills),...(model.languages||[])].filter(Boolean);if(skills.length)jobs.push({text:'KỸ NĂNG & NGOẠI NGỮ: '+skills.join(' · '),bold:true});
  const jobLines=jobs.flatMap(j=>wrap(j.text,565,14,j.bold?800:600).map(text=>({text,bold:j.bold})));
  const jobExtra=Math.max(0,jobLines.length*19+20-86);
  const H=Math.ceil((RH+personalExtra+eduExtra+jobExtra)*k);
  if(measureOnly)return {width:W,height:H};
  if(![1,2,4].includes(scale)||H*scale>16384||W*H*scale*scale>32e6)throw Error('CV quá dài. Hãy chọn độ phân giải thấp hơn.');
  if(canvas.width!==W*scale)canvas.width=W*scale;if(canvas.height!==H*scale)canvas.height=H*scale;c.setTransform(k*scale,0,0,k*scale,0,0);c.clearRect(0,0,RW,H/k);c.textBaseline='middle';c.imageSmoothingQuality='high';
  const sx=image.naturalWidth/RW,sy=image.naturalHeight/RH;
  function crop(x,y,w,h,dx=x,dy=y,dw=w,dh=h){c.drawImage(image,x*sx,y*sy,w*sx,h*sy,dx,dy,dw,dh);}
  function text(value,x,y,n=14,b=800,color='#102e59',align='left'){font(n,b);c.textAlign=align;c.fillStyle=color;c.fillText(value,x,y);}
  function panel(x,y,w,h,top='#e2f3ff',bottom='#bfdff5',radius=8){const g=c.createLinearGradient(0,y,0,y+h);g.addColorStop(0,top);g.addColorStop(1,bottom);c.beginPath();c.roundRect(x,y,w,h,radius);c.fillStyle=g;c.fill();c.strokeStyle='#82c6ed';c.lineWidth=.7;c.stroke();}
  function redTitle(value,x,y,w,h,max=27){
    c.save();c.beginPath();c.roundRect(x,y,w,h,8);c.clip();
    const red=c.createLinearGradient(0,y,0,y+h);red.addColorStop(0,'#a9150e');red.addColorStop(.5,'#dc2f14');red.addColorStop(1,'#a40c0b');c.fillStyle=red;c.fillRect(x,y,w,h);
    let n=max;font(n,900);while(n>10&&c.measureText(value).width>w-8)font(--n,900);
    c.textAlign='center';c.lineJoin='round';c.lineWidth=2.5;c.strokeStyle='#8f2109';c.strokeText(value,x+w/2,y+h/2+1);c.fillStyle='#fff0a1';c.fillText(value,x+w/2,y+h/2);c.restore();
  }
  // Keep the original left portrait, sign, mascot and blossoms at a fixed size.
  // Extend neutral ocean below the portrait; the right information column grows independently.
  crop(0,0,RW,150);
  if(personalExtra){
   crop(0,150,230,210);
   extendTetWater(c,image,sx,sy,personalExtra);
   addTetAmbientGlow(c,personalExtra);
   crop(0,395,230,20,0,395+personalExtra);
  }else crop(0,150,230,265);
  crop(230,150,430,55);
  crop(230,205,430,10,230,205,430,10+personalExtra);
  crop(230,215,430,200,230,215+personalExtra);
  // Keep the original title, lucky envelopes, flowers and lower border at native scale.
  crop(0,415,RW,34,0,415+personalExtra);
  crop(0,449,RW,1,0,449+personalExtra,RW,1+eduExtra);
  crop(0,450,RW,65,0,450+personalExtra+eduExtra);
  crop(0,515,RW,86,0,515+personalExtra+eduExtra,RW,86+jobExtra);crop(0,601,RW,224,0,601+personalExtra+eduExtra+jobExtra);
  const role=s(v.position).toLocaleUpperCase('vi');if(role&&role!=='VỊ TRÍ ỨNG TUYỂN')redTitle(role,190,74,265,40);
  // Draw only within the actual portrait opening; the hanging Tet sign, mascot and blossoms remain in front.
  c.save();
  if(avatar?.naturalWidth&&avatar.naturalHeight){
    drawPortrait(c,avatar,scale);
  }else{
    // Seasonal headwear on the existing blue silhouette (a red Vietnamese khan dong).
    c.save();c.translate(121,186);const g=c.createLinearGradient(0,-22,0,12);g.addColorStop(0,'#f54632');g.addColorStop(1,'#970e21');c.fillStyle=g;
    c.beginPath();c.ellipse(0,-4,34,16,0,0,Math.PI*2);c.fill();c.strokeStyle='#ffdc83';c.lineWidth=1.6;c.stroke();
    for(let i=0;i<3;i++){c.beginPath();c.ellipse(0,-8+i*6,33,10,0,0,Math.PI);c.stroke();}
    c.fillStyle='#ffe9a0';c.beginPath();c.moveTo(0,-12);c.lineTo(6,-5);c.lineTo(0,2);c.lineTo(-6,-5);c.closePath();c.fill();c.restore();
  }
  c.restore();
  // Erase old raster labels before drawing the new cards, including the gaps.
  const infoFill=c.createLinearGradient(0,160,0,353+personalExtra);infoFill.addColorStop(0,'#e4f3ff');infoFill.addColorStop(1,'#b9dcf3');c.fillStyle=infoFill;c.fillRect(240,160,386,193+personalExtra);
  panel(240,160,386,193+personalExtra,'#e4f3ff','#b9dcf3',12);
  let y=161;
  for(const [i,row] of rows.entries()){
    const h=rowHeights[i];panel(241,y,384,h-3,'#e6f5ff','#c0dff4',11);
    const iconIndex={'HỌ VÀ TÊN':0,'NGÀY SINH':1,'GIỚI TÍNH':0,'QUỐC TỊCH':2,'DÂN TỘC':2,'SỐ ĐIỆN THOẠI':3,'EMAIL':0,'TELEGRAM':0,'ĐỊA CHỈ':4}[row[0]];
    if(iconIndex!==undefined)crop(247,170+iconIndex*38,17,19,248,y+(h-19)/2,17,19);
    text(row[0]+':',270,y+h/2,12,900);
    c.save();c.beginPath();c.rect(403,y+2,214,h-4);c.clip();
    rowLines[i].forEach((l,j)=>text(l,403,y+(h-3)/2+(j-(rowLines[i].length-1)/2)*17,13.5,800));c.restore();y+=h;
  }
  const ey=personalExtra;
  const clear=c.createLinearGradient(0,417+ey,0,452+ey+eduExtra);clear.addColorStop(0,'#e4f3ff');clear.addColorStop(1,'#c9e5f7');c.fillStyle=clear;
  c.fillRect(32,417+ey,484,32);c.fillRect(32,449+ey,596,3+eduExtra);
  let yy=450+ey;
  for(const row of eduRows){
   for(const [i,item] of row.pair.entries()){
    const x=35+i*298,w=row.pair.length===1?590:292;
    panel(x,yy,w,row.h,'#edf8ff','#d1e9fa',8);
    c.save();c.beginPath();c.rect(x+8,yy+3,w-16,row.h-6);c.clip();
    text(item.label+':',x+10,yy+11,11.5,900);
    item.lines.forEach((l,j)=>text(l,x+10,yy+27+j*17,13.5,800));c.restore();
   }
   yy+=row.h+5;
  }
  const jy=personalExtra+eduExtra;
  if(jobLines.length){panel(35,515+jy,590,84+jobExtra,'#e4f4ff','#c2e1f7',15);jobLines.forEach((l,i)=>text(l.text,47,528+jy+i*19,14,l.bold?800:600));}
  const hr=s(v.introducer).toLocaleUpperCase('vi');if(hr&&hr!=='FINNIE')redTitle('HR HỖ TRỢ '+hr,235,641+jy+jobExtra,252,37,24);
  return {width:canvas.width,height:canvas.height};
 }
 window.FinnieTetOriginal={render,preparePortrait};
})();
