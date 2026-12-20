/* Original Christmas raster template; coordinates normalized to reference 1101 x 1376. */
(function(){'use strict';
 const bannerCache=new WeakMap();
 let emptyPortrait=null, portraitMask=null, pending=null, maskCache=null;
 function loadImage(url){return new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=()=>reject(Error('Không tải được '+url));img.src=url;});}
 function preparePortrait(){
   if(!pending)pending=Promise.all([
     loadImage('/assets/template/avatar-noel.webp').catch(()=>null),
     loadImage('/assets/template/noel-original-photo-mask.png')
   ]).then(([photo,mask])=>{if(mask.naturalWidth!==2048||mask.naturalHeight!==2559)throw Error('Mặt nạ ảnh Noel không đúng kích thước.');emptyPortrait=photo;portraitMask=mask;}).catch(e=>{pending=null;throw e;});
   return pending;
 }
 // Raster alpha, extracted from original artwork. No Path2D or polygon clipping.
 function getMask(extra,k){
   const w=Math.ceil(410*k),h=Math.ceil((700+extra)*k);
   if(maskCache?.extra===extra&&maskCache.k===k)return maskCache.canvas;
   const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
   const p=canvas.getContext('2d');p.imageSmoothingQuality='high';
   const sx=portraitMask.naturalWidth/1101,sy=portraitMask.naturalHeight/1376;
   // Use the same three raster strips as the portrait artwork. The mascot stays at its original scale.
   const a=475,b=515;
   p.drawImage(portraitMask,0,0,410*sx,a*sy,0,0,410*k,a*k);
   p.drawImage(portraitMask,0,a*sy,410*sx,(b-a)*sy,0,a*k,410*k,(b-a+extra)*k);
   p.drawImage(portraitMask,0,b*sy,410*sx,(700-b)*sy,0,(b+extra)*k,410*k,(700-b)*k);
   maskCache={extra,k,canvas};return canvas;
 }
 function drawPortrait(c,photo,extra,k){
   if(!photo?.naturalWidth||!photo.naturalHeight||!portraitMask)return;
   const mask=getMask(extra,k),layer=document.createElement('canvas');layer.width=mask.width;layer.height=mask.height;
   const p=layer.getContext('2d');p.imageSmoothingQuality='high';
   const x=34,y=258,w=342,h=414+extra;
   const r=Math.max(w/photo.naturalWidth,h/photo.naturalHeight),iw=photo.naturalWidth*r,ih=photo.naturalHeight*r;
   p.drawImage(photo,(x+(w-iw)/2)*k,(y+(h-ih)/2)*k,iw*k,ih*k);
   p.globalCompositeOperation='destination-in';p.drawImage(mask,0,0);
   c.save();c.setTransform(1,0,0,1,0,0);c.drawImage(layer,0,0);c.restore();
   layer.width=1;layer.height=1;
 }
 function cleanBanner(image){
   if(bannerCache.has(image))return bannerCache.get(image);
   const x=320,y=136,w=470,h=75,q=2;
   const patch=document.createElement('canvas');patch.width=w*q;patch.height=h*q;
   const pc=patch.getContext('2d');pc.drawImage(image,x*image.naturalWidth/1101,y*image.naturalHeight/1376,w*image.naturalWidth/1101,h*image.naturalHeight/1376,0,0,w*q,h*q);
   const mask=document.createElement('canvas');mask.width=w*q;mask.height=h*q;const mc=mask.getContext('2d');
   const outline=[[323,149],[350,147],[389,144],[450,141],[472,138],[510,138],[540,139],[650,139],[710,138],[738,137],[753,145],[779,150],[781,205],[747,207],[730,199],[704,194],[678,198],[650,202],[470,202],[447,198],[420,195],[396,200],[382,209],[346,209],[325,206]];
   mc.filter='blur(3px)';mc.beginPath();outline.forEach(([px,py],i)=>i?mc.lineTo((px-x)*q,(py-y)*q):mc.moveTo((px-x)*q,(py-y)*q));mc.closePath();mc.fill();
   const pixels=pc.getImageData(0,0,w*q,h*q),a=pixels.data,m=mc.getImageData(0,0,w*q,h*q).data;
   const stops=[[136,140,22,43],[140,180,34,50],[145,226,46,55],[150,228,45,55],[155,222,39,53],[160,218,31,49],[165,215,24,46],[170,210,18,44],[175,205,12,42],[180,201,6,40],[185,197,2,37],[190,192,1,35],[195,190,1,32],[200,186,1,31],[205,194,2,34],[211,210,7,37]];
   for(let j=0;j<h*q;j++){
     const py=y+j/q;let k=0;while(k<stops.length-2&&py>stops[k+1][0])k++;const lo=stops[k],hi=stops[k+1],t=(py-lo[0])/(hi[0]-lo[0]);const rgb=lo.slice(1).map((v,i)=>v+(hi[i+1]-v)*t);
     for(let i=0;i<w*q;i++){
       const p=(j*w*q+i)*4;let alpha=m[p+3]/255;if(!alpha)continue;
       const r=a[p],g=a[p+1],b=a[p+2];if((py<141||py>199)&&(b>r*1.03||(g>200&&b>g*.94&&r<g*1.04)))continue;
       const falloff=((x+i/q-550)/235)**2;for(let c=0;c<3;c++)a[p+c]=Math.round(a[p+c]*(1-alpha)+(rgb[c]-[22,3,8][c]*falloff)*alpha);
     }
   }
   pc.putImageData(pixels,0,0);bannerCache.set(image,patch);return patch;
 }
 function drawBannerTitle(c,image,role){
   if(!role||role==='VỊ TRÍ ỨNG TUYỂN')return;
   c.save();c.drawImage(cleanBanner(image),320,136,470,75);
   let n=49;const font=()=>{c.font='900 '+n+'px "Nunito Sans", Arial, sans-serif';};font();while(n>12&&c.measureText(role).width>424){n--;font();}
   c.textAlign='center';c.textBaseline='middle';c.lineJoin='round';c.lineCap='round';
   const x=552,y=174;
   c.strokeStyle='#650b0d';c.fillStyle='#650b0d';c.lineWidth=6;c.strokeText(role,x,y+3.5);c.fillText(role,x,y+3.5);
   c.strokeStyle='#a33c16';c.lineWidth=3.6;c.strokeText(role,x,y);
   const gold=c.createLinearGradient(0,y-n*.46,0,y+n*.46);gold.addColorStop(0,'#fffce0');gold.addColorStop(.36,'#fff0b0');gold.addColorStop(1,'#ffbf48');c.fillStyle=gold;c.fillText(role,x,y);
   c.strokeStyle='#ffdf83';c.lineWidth=.8;c.strokeText(role,x,y);c.restore();
 }
 function render(canvas,model,avatar,scale=1,measureOnly=false,image){
   const c=canvas.getContext('2d'),v=model.values||{},W=1024,k=W/1101;
   if(!c)throw Error('Trình duyệt không hỗ trợ vẽ CV.');
   const s=x=>String(x??'').trim().normalize('NFC'),upper=x=>s(x).toLocaleUpperCase('vi');
   const font=(n,b=700)=>{c.font=b+' '+n+'px "Nunito Sans", Arial, sans-serif';};
   function wrap(value,max,n=22,b=700){
     font(n,b);const out=[];
     for(const para of s(value).split(/\r?\n/)){
       let line='';for(const word of para.split(/\s+/).filter(Boolean)){
         const next=line?line+' '+word:word;if(c.measureText(next).width<=max){line=next;continue;}
         if(line){out.push(line);line='';}
         if(c.measureText(word).width<=max){line=word;continue;}
         for(const ch of Array.from(word)){if(line&&c.measureText(line+ch).width>max){out.push(line);line='';}line+=ch;}
       }if(line)out.push(line);
     }return out;
   }
   function schoolLabel(degree){if(['Đại học','Cao đẳng'].includes(degree))return 'TRƯỜNG HỌC';const m=/^([1-9]|1[0-2])\/12$/.exec(degree);return m?(+m[1]<=5?'TRƯỜNG TIỂU HỌC':+m[1]<=9?'TRƯỜNG THCS':'TRƯỜNG THPT'):'';}
   // Reserve all eight fields up front. A selection updates text, not geometry.
   const personal=[['HỌ VÀ TÊN',upper(v.fullname)||'HỌ VÀ TÊN'],['NGÀY SINH',v.birthdate],['GIỚI TÍNH',v.gender],['QUỐC TỊCH',v.country],['DÂN TỘC',v.folk],['SỐ ĐIỆN THOẠI',v.phone],[s(v.email).startsWith('@')?'TELEGRAM':'EMAIL',v.email],['ĐỊA CHỈ',v.address]].map(([label,val])=>{
     const labels=wrap(label+':',205,19,900),lines=wrap(s(val)||'—',351,20,800);
     const reserved=label==='HỌ VÀ TÊN'||label==='ĐỊA CHỈ'?2:1;
     return {label,labels,lines,h:Math.max(36,labels.length*23+8,Math.max(reserved,lines.length)*23+3)};
   });
   const personalNeed=personal.reduce((sum,r)=>sum+r.h+4,0),personalExtra=Math.max(0,personalNeed-346);
   const eduData=[['TRÌNH ĐỘ HỌC VẤN',v.degree||'—']];const school=schoolLabel(v.degree);
   if(school)eduData.push([school,upper(v.school)]);
   if(['Đại học','Cao đẳng'].includes(v.degree))eduData.push(['THỜI GIAN',[v.fromYear,v.toYear].filter(Boolean).join(' – ')],['CHUYÊN NGÀNH',upper(v.major)],['XẾP LOẠI TỐT NGHIỆP',v.classification]);
   const edu=eduData.filter(r=>s(r[1])).map(([label,val])=>({label,lines:wrap(val,454,23,800)})),eduRows=[];
   for(let i=0;i<edu.length;i+=2){const pair=edu.slice(i,i+2);eduRows.push({pair,h:Math.max(76,...pair.map(x=>39+x.lines.length*28))});}
   const eduNeed=eduRows.reduce((n,r)=>n+r.h+8,0),eduExtra=Math.max(0,eduNeed-27);
   const monthYear=(m,y)=>{const n=s(m).match(/\d+/);return [n?String(Number(n[0])).padStart(2,'0'):'',s(y)].filter(Boolean).join('/');};
   const exp=(model.experiences||[]).filter(e=>Object.values(e).some(x=>typeof x==='string'&&s(x))).map(e=>{
     const date=[monthYear(e.fromMonth,e.fromYear),e.toYear==='Hiện tại'?'Hiện tại':monthYear(e.toMonth,e.toYear)].filter(Boolean).join(' - ');
     const fields=[['CÔNG TY',s(e.companyName)||'—'],['THỜI GIAN',date||'—'],['VỊ TRÍ',s(e.positionAgo)||'—']].map(([label,val])=>{const size=label==='THỜI GIAN'?18:22,max=label==='CÔNG TY'?290:182,lines=wrap(val,max-16,size,900);return {label,size,lines,h:Math.max(32,lines.length*(size+5)+10)};});
     const desc=s(e.desPositionAgo).split(/\r?\n/).map(x=>x.replace(/^\s*[-•–—]\s*/,'').trim()).filter(Boolean);
     const lines=(desc.length?desc:['Chưa cập nhật.']).map(x=>wrap(x,474,22,700));
     const leftH=49+fields.reduce((n,f)=>n+f.h,0)+20,rightH=72+lines.reduce((n,l)=>n+l.length*27+5,0)+12;
     return {fields,lines,h:Math.max(162,leftH,rightH)};
   });
   const skills=[...s(v.additionalSkills).slice(0,700).split(/\r?\n/).map(x=>x.replace(/^\s*[-•–—]\s*/,'')),...(model.languages||[])].map(s).filter(Boolean).map(x=>wrap(x,870,23,700));
   const skillsH=skills.length?76+skills.reduce((n,l)=>n+l.length*29+6,0)+16:0;
   const jobNeed=exp.length?exp.reduce((n,e)=>n+e.h+12,0)+10:120;
   const jobExtra=Math.max(0,jobNeed+skillsH-157),H=Math.ceil((1376+personalExtra+eduExtra+jobExtra)*k);
   if(measureOnly)return {width:W,height:H};
   if(![1,2,4].includes(scale)||H*scale>16384||W*H*scale*scale>32e6)throw Error('CV quá dài. Hãy chọn độ phân giải thấp hơn.');
   if(canvas.width!==W*scale)canvas.width=W*scale;if(canvas.height!==H*scale)canvas.height=H*scale;c.setTransform(k*scale,0,0,k*scale,0,0);c.clearRect(0,0,1101,H/k);c.textBaseline='middle';c.imageSmoothingQuality='high';c.lineJoin='round';c.lineCap='round';
   const sx=image.naturalWidth/1101,sy=image.naturalHeight/1376;
   function crop(x,y,w,h,dx=x,dy=y,dw=w,dh=h){c.drawImage(image,x*sx,y*sy,w*sx,h*sy,dx,dy,dw,dh);}
   function slice(start,cut,end,extra,offset){ // preserve the header and bottom decoration; stretch only a neutral horizontal strip
     const [a,b]=cut;crop(0,start,1101,a-start,0,start+offset);crop(0,a,1101,b-a,0,a+offset,1101,b-a+extra);crop(0,b,1101,end-b,0,b+offset+extra);
   }
   function grad(y,h,colors){const g=c.createLinearGradient(0,y,0,y+h);colors.forEach(([n,col])=>g.addColorStop(n,col));return g;}
   function rr(x,y,w,h,r,fill,stroke='#83bce7',line=1.5){c.beginPath();c.roundRect(x,y,w,h,Math.min(r,w/2,h/2));c.fillStyle=fill;c.fill();if(stroke){c.strokeStyle=stroke;c.lineWidth=line;c.stroke();}}
   function text(t,x,y,n=22,b=700,color='#102e59',align='left'){font(n,b);c.fillStyle=color;c.textAlign=align;c.fillText(t,x,y);}
   function lines(a,x,y,step,n,b=700,color='#102e59',align='left'){a.forEach((l,i)=>text(l,x,y+i*step,n,b,color,align));}
   const light=(y,h)=>grad(y,h,[[0,'#f9fdff'],[1,'#d8edfb']]);
   const blue=(y,h)=>grad(y,h,[[0,'#62bfff'],[.4,'#1975df'],[1,'#073894']]);
   function bullet(x,y){c.beginPath();c.arc(x,y,5.5,0,Math.PI*2);c.fillStyle=blue(y-6,12);c.fill();}
   function iconFor(label,x,y){const i={'HỌ VÀ TÊN':0,'NGÀY SINH':1,'QUỐC TỊCH':2,'SỐ ĐIỆN THOẠI':3,'ĐỊA CHỈ':4,'GIỚI TÍNH':0,'DÂN TỘC':2,'EMAIL':0,'TELEGRAM':0}[label];const sy=[318,389,459,528,598][i];if(sy!==undefined)crop(429,sy,35,34,x,y,26,26);}
   // Keep the two original frames separate at the dark ocean gutter (x=389),
   // not through the glowing left edge of the information frame.
   const gutter=389,join=690;
   crop(0,0,1101,300);
   // Insert water between the original mascot and the education heading. Keep
   // the native pixels on both sides of the curved seam, without stretching them.
   const seamTop=680,seamBottom=700;
   if(!personalExtra)crop(0,300,gutter,join-300);
   else {
     crop(0,300,gutter,seamTop-300);
     const path=[[0,696],[20,696],[35,697],[50,695],[60,692],[70,690],[80,690],[90,691],[100,693],[120,697],[130,697],[150,695],[160,695],[180,692],[190,691],[210,691],[230,693],[250,693],[330,692],[360,691],[389,690]];
     const patch=document.createElement('canvas'), pw=Math.round(gutter*sx), ph=Math.round((seamBottom-seamTop)*sy), eh=Math.max(1,Math.round(personalExtra*sy));
     patch.width=pw;patch.height=ph;
     const pc=patch.getContext('2d',{willReadFrequently:true});
     pc.drawImage(image,0,seamTop*sy,gutter*sx,(seamBottom-seamTop)*sy,0,0,pw,ph);
     const original=pc.getImageData(0,0,pw,ph).data;
     // Sample a clear area of water from the supplied artwork, never snow or the mascot.
     const th=16;
     pc.drawImage(image,225*sx,688*sy,125*sx,9*sy,0,0,pw,th);
     const water=pc.getImageData(0,0,pw,th).data;
     patch.height=ph+eh;
     const out=pc.createImageData(pw,ph+eh),dst=out.data,cuts=new Int32Array(pw),colors=new Float32Array(pw*3);
     let seg=0;
     for(let x=0;x<pw;x++){
       const lx=(x+.5)*gutter/pw;
       while(seg<path.length-2&&lx>path[seg+1][0])seg++;
       const [ax,ay]=path[seg],[bx,by]=path[seg+1];
       const cut=cuts[x]=Math.max(1,Math.min(ph-1,Math.round((ay+(by-ay)*(lx-ax)/(bx-ax)-seamTop)*ph/(seamBottom-seamTop))));
       let best=Infinity,at=-1;
       for(let yy=Math.max(0,cut-5);yy<Math.min(ph,cut+5);yy++){
         const i=(yy*pw+x)*4,r=original[i],g=original[i+1],b=original[i+2];
         if(b<100||r>100||b<r*1.4)continue;
         const score=Math.abs(yy-cut)*4+r*.3;
         if(score<best){best=score;at=i;}
       }
       for(let ch=0;ch<3;ch++)colors[x*3+ch]=at<0?water[(Math.floor(th/2)*pw+x)*4+ch]:original[at+ch];
     }
     const sums=new Float64Array((pw+1)*3);
     for(let x=0;x<pw;x++)for(let ch=0;ch<3;ch++)sums[(x+1)*3+ch]=sums[x*3+ch]+colors[x*3+ch];
     const radius=Math.max(1,Math.round(18*sx));
     const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
     for(let x=0;x<pw;x++){
       const cut=cuts[x],lo=Math.max(0,x-radius),hi=Math.min(pw,x+radius+1),top=((cut-1)*pw+x)*4,bottom=(cut*pw+x)*4;
       const edgeFade=i=>{let delta=0;for(let ch=0;ch<3;ch++)delta=Math.max(delta,Math.abs(original[i+ch]-(sums[hi*3+ch]-sums[lo*3+ch])/(hi-lo)));return Math.max(1,Math.min(eh/2,(delta>25?1.5:5)*sy));};
       const fadeTop=edgeFade(top),fadeBottom=edgeFade(bottom);
       for(let y=0;y<ph+eh;y++){
         const di=(y*pw+x)*4;
         if(y<cut||y>=cut+eh){const si=((y<cut?y:y-eh)*pw+x)*4;dst[di]=original[si];dst[di+1]=original[si+1];dst[di+2]=original[si+2];dst[di+3]=original[si+3];continue;}
         const dy=y-cut, wi=(Math.min(th-1,Math.floor(dy*th/eh))*pw+x)*4;
         const wt=1-smooth((dy+1)/fadeTop),wb=1-smooth((eh-dy)/fadeBottom);
         for(let ch=0;ch<3;ch++){
           const local=(sums[hi*3+ch]-sums[lo*3+ch])/(hi-lo);
           const texture=.75*local+.25*water[wi+ch];
           dst[di+ch]=texture*(1-wt-wb)+original[top+ch]*wt+original[bottom+ch]*wb;
         }
         dst[di+3]=255;
       }
     }
     pc.putImageData(out,0,0);c.drawImage(patch,0,seamTop,gutter,seamBottom-seamTop+personalExtra);
     patch.width=patch.height=1;
   }
   crop(gutter,300,1101-gutter,175);
   crop(gutter,475,1101-gutter,40,gutter,475,1101-gutter,40+personalExtra);
   crop(gutter,515,1101-gutter,join-515,gutter,515+personalExtra);
   // The lower strip retains its original size and alignment on both sides.
   if(!personalExtra)crop(0,join,1101,700-join,0,join);
   else crop(gutter,join,1101-gutter,700-join,gutter,join+personalExtra);
   drawBannerTitle(c,image,upper(v.position));
   drawPortrait(c,avatar?.naturalWidth&&avatar.naturalHeight?avatar:emptyPortrait,0,k*scale);
   // Fully cover the labels baked into the raster, even in gaps between new cards.
   c.fillStyle=light(300,356+personalExtra);c.fillRect(417,300,643,356+personalExtra);
   rr(417,300,643,356+personalExtra,22,light(300,356+personalExtra),'#b3dbf4',1.5);
   let y=302;const pad=Math.max(0,(346+personalExtra-personalNeed)/Math.max(1,personal.length));
   for(const row of personal){
     const h=row.h+pad;rr(421,y,635,h,17,light(y,h));
     iconFor(row.label,433,y+(h-27)/2);
     c.save();c.beginPath();c.rect(465,y+3,205,h-6);c.clip();
     lines(row.labels,465,y+h/2-(row.labels.length-1)*11.5,23,19,900);c.restore();
     c.save();c.beginPath();c.rect(696,y+3,351,h-6);c.clip();
     lines(row.lines,696,y+h/2-(row.lines.length-1)*11.5,23,20,800);c.restore();
     y+=h+4;
   }
   // Preserve the original header, books, snow and lower rim. Only extend the neutral interior.
   const ey=personalExtra;
   slice(700,[800,804],874,eduExtra,ey);
   c.fillStyle=light(774+ey,26);c.fillRect(49,774+ey,860,26);
   c.fillStyle=light(800+ey,32+eduExtra);c.fillRect(40,800+ey,1020,32+eduExtra);
   let yy=805+ey;
   for(const row of eduRows){
     for(const [i,item] of row.pair.entries()){
       const x=43+i*510,w=row.pair.length===1?1012:502;
       rr(x,yy,w,row.h,15,light(yy,row.h));
       c.save();c.beginPath();c.rect(x+12,yy+4,w-24,row.h-8);c.clip();
       text(item.label+':',x+15,yy+20,20,900);lines(item.lines,x+15,yy+48,28,23,800);c.restore();
     }
     yy+=row.h+8;
   }
   // Work: never scale the original heading or stretch the lower Christmas tree/coral.
   const jy=personalExtra+eduExtra;slice(874,[970,1020],1146,jobExtra,jy);
   yy=951+jy;
   const jobArea=157+jobExtra;
   rr(59,yy-1,984,jobArea,27,light(yy,jobArea),'#71b8e6',1.7);
   if(!exp.length){text('Chưa cập nhật kinh nghiệm làm việc',550,yy+53,23,700,'#52759b','center');yy+=120;}
   if(exp.length){c.beginPath();c.moveTo(81,yy+32);c.lineTo(81,yy+exp.reduce((n,e)=>n+e.h+12,0)-24);c.strokeStyle='#087bdc';c.lineWidth=3;c.stroke();}
   for(const e of exp){
     rr(96,yy+5,374,e.h,22,light(yy,e.h));rr(482,yy+5,545,e.h,22,'#f9fdff');bullet(81,yy+35);
     const [co,dt,po]=e.fields;let ly=yy+24;
     function gold(f,x,y,max){font(f.size,900);const w=Math.min(max,Math.max(65,...f.lines.map(t=>c.measureText(t).width+22)));rr(x,y,w,f.h,14,grad(y,f.h,[[0,'#fff5aa'],[.55,'#ffdf4f'],[1,'#ffbe21']]),'#fff',1.5);lines(f.lines,x+w/2,y+f.h/2-(f.lines.length-1)*(f.size+5)/2,f.size+5,f.size,900,'#111d45','center');}
     text(co.label+':',112,ly,19,900);ly+=19;gold(co,112,ly,342);ly+=co.h+7;
     text(dt.label+':',112,ly+dt.h/2,19,900);lines(dt.lines,264,ly+dt.h/2-(dt.lines.length-1)*(dt.size+5)/2,dt.size+5,dt.size,900);ly+=dt.h+7;
     text(po.label+':',112,ly+po.h/2,19,900);gold(po,264,ly,189);
     rr(499,yy+14,284,38,19,blue(yy+14,38),'#b8ecff',1.5);text('MÔ TẢ CÔNG VIỆC:',641,yy+33,22,900,'#fff','center');let ry=yy+72;
     for(const l of e.lines){bullet(505,ry);lines(l,520,ry,27,22,700);ry+=l.length*27+5;}yy+=e.h+12;
   }
   if(skills.length){const sh=skillsH-8;rr(96,yy+5,931,sh,20,light(yy,sh));rr(110,yy+14,446,40,20,blue(yy+14,40),'#d9f4ff');text('KỸ NĂNG & NGOẠI NGỮ',333,yy+34,23,900,'#fff','center');let ry=yy+76;for(const l of skills){bullet(124,ry);lines(l,140,ry,29,23,700);ry+=l.length*29+6;}}
   crop(0,1146,1101,230,0,1146+jy+jobExtra);
   const hr=upper(v.introducer);if(hr&&hr!=='FINNIE'){
     const by=jy+jobExtra+1185;rr(394,by,426,68,25,grad(by,68,[[0,'#d93436'],[.5,'#c51424'],[1,'#930c19']]),null);let n=34;const title='HR HỖ TRỢ '+hr;font(n,900);while(n>10&&c.measureText(title).width>408)font(--n,900);text(title,607,by+34,n,900,'#fff0b1','center');
   }
   return {width:canvas.width,height:canvas.height};
 }
 window.FinnieChristmasOriginal={render,preparePortrait};
})();
