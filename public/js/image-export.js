/* FINNIE CV — a single local Canvas renderer for preview and PNG/JPG export. */
(function () {
  'use strict';
  const W = 1024, INK = '#102e59', BLUE = '#0751c6';
  const family = '"Nunito Sans", Arial, sans-serif';
  const s = v => String(v == null ? '' : v).trim();
  const upper = v => s(v).toLocaleUpperCase('vi');
  const textReady = document.fonts ? Promise.all([400,700,900].map(w => document.fonts.load(`${w} 24px ${family}`, 'Ứng tuyển Nguyễn Trường Đặng Việt Nam'))) .then(()=>document.fonts.ready) : Promise.resolve();
  const artData=window.FinnieArtData || {};

  // Older mobile browsers may not implement Image.decode(). Listen for load/error as a fallback.
  async function readyImage(img) {
    if (typeof img.decode === 'function') {
      try { await img.decode(); if (img.naturalWidth) return; } catch (_) { /* Some WebViews reject decode for otherwise valid images. */ }
    }
    if (img.complete) { if (img.naturalWidth) return; throw new Error('Ảnh không hợp lệ.'); }
    await new Promise((resolve,reject)=>{
      const finish=ok=>{img.removeEventListener('load',loaded);img.removeEventListener('error',failed);ok?resolve():reject(new Error('Ảnh không hợp lệ.'));};
      const loaded=()=>finish(true),failed=()=>finish(false);
      img.addEventListener('load',loaded,{once:true});img.addEventListener('error',failed,{once:true});
      if(img.complete) finish(!!img.naturalWidth);
    });
  }
  const art={};
  const artReady=Promise.all(Object.entries(artData).map(([name,url])=>{const i=new Image();art[name]=i;i.src=url;return readyImage(i).catch(()=>null);}));
  const fontsReady=Promise.all([textReady.catch(()=>null),artReady,window.FinnieCVTheme?.ready]);
  function schoolLabel(degree){
    if (['Đại học','Cao đẳng'].includes(degree)) return 'Trường học';
    const match=/^([1-9]|1[0-2])\/12$/.exec(degree);
    if(!match) return '';
    const grade=Number(match[1]);
    return grade<=5?'Trường tiểu học':grade<=9?'Trường THCS':'Trường THPT';
  }
  function render(canvas, model, avatar, scale=1, measureOnly=false, theme=window.FinnieCVTheme) {
    if(theme?.fixed&&theme.fixed!=='default'&&!theme.image)throw new Error('Không tải được hình mẫu CV. Vui lòng tải lại trang.');
    if(theme?.active==='christmas'&&theme.image)return window.FinnieChristmasOriginal.render(canvas,model,avatar,scale,measureOnly,theme.image);
    if(theme?.active==='tet'&&theme.image)return window.FinnieTetOriginal.render(canvas,model,avatar,scale,measureOnly,theme.image);
    const seasonal=false,custom=theme?.image;
    const c = canvas.getContext('2d');
    if (!c) throw new Error('Trình duyệt không hỗ trợ vẽ CV hoặc thiếu bộ nhớ.');
    const font = (size, weight=700) => {c.font = `${weight} ${size}px ${family}`;};
    function wrap(value, max, size=23, weight=700) {
      font(size,weight); const out=[];
      for(const para of s(value).split(/\r?\n/)) {
        let line='';
        for(const word of para.split(/\s+/).filter(Boolean)) {
          if(c.measureText(line ? line+' '+word : word).width<=max){line=line?line+' '+word:word;continue;}
          if(line){out.push(line);line='';}
          for(const ch of Array.from(word)) {if(line && c.measureText(line+ch).width>max){out.push(line);line='';}line+=ch;}
        }
        if(line)out.push(line);
      }
      return out;
    }
    const v=model.values;
    const rows = (arr, valueWidth) => arr.filter(r=>s(r[1])).map(([k,val])=>{
      const labelLines=wrap(k+':',190,18,900), valueLines=wrap(val,valueWidth,20,800);
      return {k,labelLines,lines:valueLines,h:Math.max(34,labelLines.length*21+8,valueLines.length*24+8)};
    });
    const personal=rows([['HỌ VÀ TÊN',upper(v.fullname)||'HỌ VÀ TÊN'],['NGÀY SINH',v.birthdate||'—'],['GIỚI TÍNH',v.gender],['QUỐC TỊCH',v.country||'—'],['DÂN TỘC',v.folk],['SỐ ĐIỆN THOẠI',s(v.phone)||'—'],[s(v.email).startsWith('@')?'TELEGRAM':'EMAIL',s(v.email)],['ĐỊA CHỈ',v.address||'—']], 304);
    const eduData=[['TRÌNH ĐỘ HỌC VẤN',v.degree||'—']];
    const schoolType=schoolLabel(v.degree);
    if(schoolType) eduData.push([upper(schoolType),upper(v.school)]);
    if (['Đại học','Cao đẳng'].includes(v.degree)) eduData.push(['THỜI GIAN',[v.fromYear,v.toYear].filter(Boolean).join(' – ')],['CHUYÊN NGÀNH',upper(v.major)],['XẾP LOẠI TỐT NGHIỆP',v.classification]);
    const edu=eduData.filter(r=>s(r[1])).map(([label,value])=>({label,lines:wrap(value,428,21,800)}));
    const eduRows=[];for(let i=0;i<edu.length;i+=2){const pair=edu.slice(i,i+2);eduRows.push({pair,h:Math.max(65,...pair.map(x=>34+x.lines.length*25))});}
    const heightRows = a => 43+a.reduce((n,r)=>n+r.h+3,0)+12;
    let roleSize=51; const role=upper(v.position)||'VỊ TRÍ ỨNG TUYỂN'; font(roleSize,900); while(roleSize>29 && c.measureText(role).width>432){roleSize--;font(roleSize,900);} const roleLines=wrap(role,432,roleSize,900);
    const roleExtra=Math.max(0,roleLines.length-1)*(roleSize+8);
    const headerH=180+roleExtra, top=headerH+6;
    const photoH=420;
    const personalH=Math.max(photoH,heightRows(personal));
    const eduH=60+eduRows.reduce((n,r)=>n+r.h+8,0)+12;
    const eduY=top+personalH+18;
    const topH=personalH+18+eduH;
    const exp=model.experiences.filter(e=>Object.values(e).some(x=>typeof x==='string'&&s(x))).map(e=>{
      const monthYear=(m,y)=>{const n=s(m).match(/\d+/);return [n?String(Number(n[0])).padStart(2,'0'):'',s(y)].filter(Boolean).join('/');};
      const date=[monthYear(e.fromMonth,e.fromYear),e.toYear==='Hiện tại'?'Hiện tại':monthYear(e.toMonth,e.toYear)].filter(Boolean).join(' - ');
      const fields=[['CÔNG TY',s(e.companyName)||'—'],['THỜI GIAN',date||'—'],['VỊ TRÍ',s(e.positionAgo)||'—']].map(([k,val])=>{
        const max=k==='CÔNG TY'?292:187, size=k==='THỜI GIAN'?17:20;
        const ls=wrap(val,max-14,size,900); return {k,lines:ls,size,h:Math.max(28,ls.length*(size+4)+8)};
      });
      const desc=s(e.desPositionAgo).split(/\r?\n/).map(x=>x.replace(/^\s*[-•–—]\s*/,'').trim()).filter(Boolean);
      const lines=(desc.length?desc:['Chưa cập nhật.']).map(x=>wrap(x,470,20,700));
      const leftH=14+20+fields[0].h+6+fields[1].h+6+fields[2].h+12;
      const rightH=53+lines.reduce((n,r)=>n+r.length*25+3,0)+12;
      return {fields,lines,h:Math.max(151,leftH,rightH)};
    });
    const extra=[['KỸ NĂNG & NGOẠI NGỮ',[...s(v.additionalSkills).slice(0,700).split(/\r?\n/).map(x=>x.replace(/^\s*[-•–—]\s*/,'')),...(model.languages||[])]]].map(([title,items])=>({title,lines:items.map(s).filter(Boolean).map(x=>wrap(x,880,22,700))})).filter(x=>x.lines.length);
    const extraH=extra.reduce((n,e)=>n+88+e.lines.reduce((a,l)=>a+l.length*29+6,0),0);
    const footerH=224;
    const expY=top+topH+21;
    const expH=exp.length?56+exp.reduce((n,e)=>n+e.h+12,0)+10:Math.max(205,1280-expY-footerH-extraH-12);
    const H=Math.max(1280,expY+expH+12+extraH+footerH);
    if(measureOnly) return {width:W,height:H};
    if(![1,2,4].includes(scale)) throw new Error('Độ phân giải không hợp lệ.');
    if(H*scale>16384 || W*H*scale*scale>32e6) throw new Error('CV quá dài. Hãy rút gọn nội dung hoặc chọn độ phân giải thấp hơn.');
    canvas.width=W*scale;canvas.height=H*scale;c.scale(scale,scale);c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';c.textBaseline='middle';c.lineJoin='round';c.lineCap='round';
    function gradient(x,y,w,h,stops){const g=c.createLinearGradient(x,y,x+w,y+h);stops.forEach(([n,col])=>g.addColorStop(n,col));return g;}
    function roundedPath(x,y,w,h,r){
      r=Math.max(0,Math.min(r,w/2,h/2));
      if(typeof c.roundRect==='function'){c.roundRect(x,y,w,h,r);return;}
      c.moveTo(x+r,y);c.lineTo(x+w-r,y);c.quadraticCurveTo(x+w,y,x+w,y+r);
      c.lineTo(x+w,y+h-r);c.quadraticCurveTo(x+w,y+h,x+w-r,y+h);
      c.lineTo(x+r,y+h);c.quadraticCurveTo(x,y+h,x,y+h-r);
      c.lineTo(x,y+r);c.quadraticCurveTo(x,y,x+r,y);c.closePath();
    }
    function rr(x,y,w,h,r,fill,stroke,line=1,shadow=0){c.save();c.beginPath();roundedPath(x,y,w,h,r);if(shadow){c.shadowColor='#064b9a55';c.shadowBlur=shadow;c.shadowOffsetY=5;}if(fill){c.fillStyle=fill;c.fill();}c.shadowBlur=0;c.shadowOffsetY=0;if(stroke){c.strokeStyle=stroke;c.lineWidth=line;c.stroke();}c.restore();}
    function ellipse(x,y,rx,ry,fill,stroke,line=1){c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fillStyle=fill;c.fill();if(stroke){c.strokeStyle=stroke;c.lineWidth=line;c.stroke();}}
    function text(t,x,y,size=22,weight=700,color=INK,align='left',stroke){font(size,weight);c.textAlign=align;if(stroke){c.strokeStyle=stroke;c.lineWidth=8;c.strokeText(t,x,y);}c.fillStyle=color;c.fillText(t,x,y);}
    function lines(arr,x,y,step,size=22,weight=700,color=INK,align='left'){arr.forEach((t,i)=>text(t,x,y+i*step,size,weight,color,align));}
    const blueGrad=(x,y,w,h)=>gradient(x,y,0,h,[[0,'#61caff'],[.38,'#197bf0'],[.6,'#0955d2'],[1,'#04368f']]);
    const lightGrad=(x,y,w,h)=>gradient(x,y,0,h,[[0,'#fbfeff'],[1,'#d9f1ff']]);
    function panel(x,y,w,h){rr(x,y,w,h,35,gradient(x,y,0,h,[[0,'#e7fbff'],[.45,'#8bd8ff'],[1,'#48b8f4']]),'#f1fdff',4,15);rr(x+5,y+5,w-10,h-10,30,null,'#5abdf6',2);rr(x+10,y+10,w-20,h-20,26,lightGrad(x,y,w,h),'#e9fbff',3);rr(x+14,y+14,w-28,h-28,23,null,'#a6d9f5',1);}
    function pill(label,x,y,w,h=54){rr(x,y,w,h,h/2,blueGrad(x,y,w,h),'#f2fdff',3,8);text(label,x+w/2,y+h/2+1,27,900,'#fff','center');}
    function cloud(x,y,k){c.save();c.translate(x,y);c.scale(k,k);let g=gradient(0,-40,0,100,[[0,'#ffffff'],[1,'#82d3ff']]);[[0,25,65,40],[58,0,58,49],[120,24,57,40],[-50,42,55,33],[170,44,50,30]].forEach(a=>ellipse(...a,g));c.restore();}
    function star(x,y,k){c.save();c.translate(x,y);c.beginPath();c.moveTo(0,-k);c.quadraticCurveTo(2,-2,k,0);c.quadraticCurveTo(2,2,0,k);c.quadraticCurveTo(-2,2,-k,0);c.quadraticCurveTo(-2,-2,0,-k);c.fillStyle='#fff7ba';c.fill();c.restore();}
    // Original vector mascot: blue dolphin-like character with pink mushroom cap and laptop.
    function mascot(x,y,k){c.save();c.translate(x,y);c.scale(k,k);
      ellipse(65,111,51,16,'#1764b940');ellipse(54,78,41,35,gradient(0,40,0,75,[[0,'#baf8ff'],[1,'#249be9']]),'#fff',3);
      ellipse(78,92,24,17,'#e7fcff');ellipse(40,75,6,8,'#133968');ellipse(66,75,6,8,'#133968');ellipse(30,85,8,5,'#f58eb7');ellipse(75,85,8,5,'#f58eb7');c.beginPath();c.arc(53,84,9,0,Math.PI);c.strokeStyle='#174a83';c.lineWidth=3;c.stroke();
      c.beginPath();c.moveTo(4,48);c.bezierCurveTo(6,3,49,-11,77,2);c.bezierCurveTo(111,15,124,37,109,54);c.quadraticCurveTo(52,37,4,48);c.fillStyle=gradient(0,0,0,55,[[0,'#ffb9df'],[.55,'#fb57a7'],[1,'#d91572']]);c.fill();c.strokeStyle='#fff';c.lineWidth=4;c.stroke();ellipse(32,19,11,8,'#fff5fa');ellipse(70,14,13,9,'#fff5fa');ellipse(92,35,10,7,'#fff5fa');
      rr(53,87,65,34,8,gradient(53,87,0,34,[[0,'#65cbff'],[1,'#1667d8']]),'#fff',3);c.beginPath();c.moveTo(76,101);c.lineTo(100,94);c.lineTo(89,113);c.lineTo(86,104);c.closePath();c.fillStyle='white';c.fill();c.restore();}
    function megaphone(x,y){c.save();c.translate(x,y);c.rotate(-.22);rr(-5,25,24,52,9,'#0755c5','#fff',3);c.beginPath();c.moveTo(-28,-15);c.lineTo(45,-41);c.lineTo(45,36);c.lineTo(-28,14);c.closePath();c.fillStyle=gradient(0,-40,0,80,[[0,'#fff'],[1,'#6ab5f7']]);c.fill();c.strokeStyle='#fff';c.lineWidth=4;c.stroke();ellipse(45,-3,21,39,'#ffcf42','#fff',4);ellipse(45,-3,11,24,'#f49b00');c.restore();}
    function drawArt(key,x,y,w,h){const i=art[key];if(i && i.complete && i.naturalWidth){c.drawImage(i,x,y,w,h);return true;}return false;}
    c.fillStyle=gradient(0,0,0,H,[[0,'#10a2ec'],[.24,'#41b5f5'],[.52,'#65c6f9'],[.8,'#43b4f2'],[1,'#149ce9']]);c.fillRect(0,0,W,H);
    if(custom){const k=W/custom.naturalWidth,h=custom.naturalHeight*k;for(let y=0;y<H;y+=h)c.drawImage(custom,0,y,W,h);}
    if(seasonal){for(let i=0;i<170;i++){const x=(i*137+29)%W,y=(i*293+17)%H;ellipse(x,y,2+i%4,2+i%4,'#ffffffc0');}}
    if(!drawArt('header',0,0,1024,180)){mascot(28,8,1.3);megaphone(892,72);text('CV ỨNG TUYỂN',512,44,52,900,'white','center','#063a9d');text('Vị trí ứng tuyển',512,87,25,800,'white','center');}
    // Keep the original glossy outer frame for short positions; expand only when necessary.
    rr(286,108,452,67+roleExtra,32,gradient(0,108,0,67+roleExtra,seasonal?[[0,'#ff6262'],[.32,'#d51728'],[1,'#810c20']]:[[0,'#146fd6'],[.32,'#0958d2'],[1,'#063387']]),'#a8edff',2,5);
    roleLines.forEach((t,i)=>{const yy=141+i*(roleSize+8);c.save();c.shadowColor='#001b68';c.shadowBlur=4;c.shadowOffsetY=3;font(roleSize,900);c.textAlign='center';c.lineWidth=2.4;c.strokeStyle='#c77800';c.strokeText(t,512,yy);c.fillStyle=gradient(0,yy-roleSize/2,0,roleSize,[[0,'#fff7a8'],[.45,'#ffe35c'],[1,'#ffb71a']]);c.fillText(t,512,yy);c.restore();});
    // Portrait: dedicated glossy frame, rounded independently of data panels.
    const px=38, py=top+(personalH-photoH)/2, pw=320;
    const ix=px+12, iy=py+12, iw=pw-24, ih=photoH-24, ir=55;
    // Outer blue halo and luminous white rim, following the reference silhouette.
    c.save();c.shadowColor='#d7faff';c.shadowBlur=12;
    rr(px-3,py-3,pw+6,photoH+6,69,'#bdefff');c.restore();
    rr(px,py,pw,photoH,66,gradient(px,py,pw,photoH,[[0,'#f5ffff'],[.22,'#8be3ff'],[.52,'#ffffff'],[.78,'#36a8ed'],[1,'#d6f8ff']]),'#f3ffff',3,9);
    rr(px+5,py+5,pw-10,photoH-10,61,gradient(px,py,0,photoH,[[0,'#39a6e6'],[.35,'#b7efff'],[.74,'#178ae4'],[1,'#65d5ff']]),'#5ccfff',2);
    rr(px+9,py+9,pw-18,photoH-18,57,'#e6f8ff','#fff',2);
    c.save();c.beginPath();roundedPath(ix,iy,iw,ih,ir);c.clip();
    c.fillStyle=gradient(ix,iy,0,ih,[[0,'#eaf8ff'],[1,'#c9e9fa']]);c.fillRect(ix,iy,iw,ih);
    if(avatar && avatar.complete && avatar.naturalWidth){
      const r=Math.max(iw/avatar.naturalWidth,ih/avatar.naturalHeight), aw=avatar.naturalWidth*r,ah=avatar.naturalHeight*r;
      c.drawImage(avatar,ix+(iw-aw)/2,iy+(ih-ah)/2,aw,ah);
    }else{ellipse(px+pw/2,iy+ih*.32,49,49,'#a6d7f5');ellipse(px+pw/2,iy+ih*.77,105,105,'#a6d7f5');}
    c.restore();
    rr(ix,iy,iw,ih,ir,null,'#d5f9ff',1.5);
    // Crown slightly enlarged to better match the portrait frame proportion while keeping the same overlap.
    drawArt('crown',px-4,py-31,80,70);
    if(!drawArt('mascot',3,py+photoH-137,220,146))mascot(29,py+photoH-82,.73);
    const icons={'HỌ VÀ TÊN':'person','NGÀY SINH':'calendar','GIỚI TÍNH':'person','QUỐC TỊCH':'globe','DÂN TỘC':'globe','SỐ ĐIỆN THOẠI':'phone','ĐỊA CHỈ':'pin','TRÌNH ĐỘ HỌC VẤN':'book','TRƯỜNG HỌC':'school','TRƯỜNG TIỂU HỌC':'school','TRƯỜNG THCS':'school','TRƯỜNG THPT':'school','CHUYÊN NGÀNH':'book','XẾP LOẠI TỐT NGHIỆP':'book','THỜI GIAN':'calendar','EMAIL':'person','TELEGRAM':'person'};
    function infoBlock(a,y,h){const x=374,w=623;panel(x,y,w,h);if(!drawArt('personal',x+4,y-14,360,56))pill('THÔNG TIN ỨNG VIÊN',x+12,y+2,360,42);let yy=y+43;
      const pad=a.length?Math.max(0,(h-heightRows(a))/a.length):0;
      for(const row of a){const rh=row.h+pad;rr(x+19,yy,w-38,rh,16,gradient(x,yy,0,rh,[[0,'#fbfeff'],[1,'#d6edff']]),'#a5d4f4',1,3);drawArt(icons[row.k]||'person',x+28,yy+(rh-28)/2,28,28);lines(row.labelLines,x+63,yy+rh/2-(row.labelLines.length-1)*10.5,21,18,900,'#0d2350');lines(row.lines,x+269,yy+rh/2-(row.lines.length-1)*12,24,20,800,'#101c45');yy+=rh+3;}
    }
    infoBlock(personal,top,personalH);
    panel(12,eduY,1000,eduH);
    if(!drawArt('education',25,eduY-11,378,56))pill('TRÌNH ĐỘ HỌC VẤN',25,eduY+3,378,43);
    drawArt('books',914,eduY+5,65,57);
    let ey=eduY+54;
    for(const row of eduRows){for(const [i,item] of row.pair.entries()){const x=32+i*482,w=row.pair.length===1?960:470;rr(x,ey,w,row.h,16,gradient(x,ey,0,row.h,[[0,'#fbfeff'],[1,'#d6edff']]),'#a5d4f4',1,3);drawArt(icons[item.label]||'book',x+12,ey+8,25,25);text(item.label+':',x+45,ey+20,18,900,'#0d2350');lines(item.lines,x+18,ey+44,25,21,800,'#101c45');}ey+=row.h+8;}
    let y=expY;
    panel(12,y,1000,expH);if(!drawArt('work',244,y-27,536,82))pill('KINH NGHIỆM LÀM VIỆC',212,y+9,600,48);
    let yy=y+56;
    if(!exp.length){rr(72,yy,917,expH-74,23,lightGrad(72,yy,917,expH-74),'#7ac8f7',2);text('Chưa cập nhật kinh nghiệm làm việc',530,yy+(expH-74)/2,23,700,'#52759b','center');}
    if(exp.length){c.strokeStyle='#087bdc';c.lineWidth=4;c.beginPath();c.moveTo(52,yy+30);c.lineTo(52,yy+exp.reduce((n,e)=>n+e.h+12,0)-24);c.stroke();}
    for(const e of exp){
      rr(72,yy,366,e.h,23,lightGrad(72,yy,366,e.h),'#7ac8f7',2);rr(452,yy,537,e.h,23,'#f9fdff','#7ac8f7',2,4);ellipse(52,yy+30,10,10,'#fff','#0069c6',4);
      const [co,dt,po]=e.fields;let ly=yy+14;
      function iconLabel(f,icon,y){drawArt(icon,86,y-12,27,27);text(f.k+':',121,y,18,900,'#0d2350');}
      function gold(f,x,y,max){font(f.size,900);const w=Math.min(max,Math.max(65,...f.lines.map(t=>c.measureText(t).width+22)));rr(x,y,w,f.h,Math.min(16,f.h/2),gradient(0,y,0,f.h,[[0,'#fff5aa'],[.55,'#ffdf4f'],[1,'#ffbe21']]),'#fff',1.5,3);lines(f.lines,x+w/2,y+f.h/2-(f.lines.length-1)*(f.size+4)/2,f.size+4,f.size,900,'#111d45','center');}
      iconLabel(co,'company',ly+8);ly+=22;gold(co,121,ly,303);ly+=co.h+6;
      iconLabel(dt,'date',ly+dt.h/2);lines(dt.lines,238,ly+dt.h/2-(dt.lines.length-1)*(dt.size+4)/2,dt.size+4,dt.size,900,'#111d45');ly+=dt.h+6;
      iconLabel(po,'job',ly+po.h/2);gold(po,238,ly,187);
      c.strokeStyle='#1798ee';c.lineWidth=3;c.beginPath();c.moveTo(456,yy+24);c.lineTo(456,yy+e.h-16);c.stroke();
      rr(474,yy+9,269,35,17,blueGrad(474,yy+9,269,35),'#b8ecff',2,4);text('MÔ TẢ CÔNG VIỆC:',608,yy+27,21,900,'white','center');let ry=yy+58;
      for(const l of e.lines){ellipse(480,ry,6,6,gradient(0,ry-6,0,12,[[0,'#62c9ff'],[1,'#0255c4']]));lines(l,493,ry,25,20,700,'#101b39');ry+=l.length*25+3;}yy+=e.h+12;
    }
    y+=expH+12;
    for(const e of extra){const h=76+e.lines.reduce((n,l)=>n+l.length*29+6,0);panel(20,y,984,h);pill(e.title,32,y+8,Math.min(650,960),50);let yy=y+77;for(const l of e.lines){ellipse(47,yy,5,5,'#0875d8');lines(l,65,yy,29,22,700);yy+=l.length*29+6;}y+=h+12;}
    // Always retain the same glossy artwork, regardless of HR name.
    const hr='HR HỖ TRỢ '+(upper(v.introducer)||'FINNIE');
    const footerArt=!seasonal&&drawArt('footer',0,H-224,1024,224);
    if(!footerArt){
      cloud(20,H-32,1.3);cloud(750,H-24,1.5);
      const py=H-190;rr(230,py,564,105,51,gradient(0,py,0,105,seasonal?[[0,'#ff8b79'],[.45,'#df2336'],[1,'#8b091c']]:[[0,'#ff89d2'],[.45,'#ef2497'],[1,'#c50965']]),'#fff3fa',5,14);
    }
    // Raised lettering follows a shallow convex arc across the pink banner.
    // Grapheme clusters keep Vietnamese accents attached during rotation.
    const hrBox=footerArt?{x:356,y:H-185,w:396,h:72}:{x:250,y:H-190,w:524,h:105};
    const hrX=hrBox.x+hrBox.w/2, hrY=hrBox.y+hrBox.h/2;
    const half=hrBox.w/2, arcDepth=footerArt?10:0;
    const segmenter=typeof Intl.Segmenter==='function'?new Intl.Segmenter('vi',{granularity:'grapheme'}):null;
    const glyphs=t=>segmenter?Array.from(segmenter.segment(t.normalize('NFC')),v=>v.segment):Array.from(t.normalize('NFC'));
    c.save();c.textAlign='left';c.textBaseline='alphabetic';c.lineJoin='round';c.lineCap='round';
    function hrLine(t,size,rowY){
      font(size,900);
      const gap=size*.018, gs=glyphs(t).map(ch=>{const m=c.measureText(ch);return {ch,w:m.width,l:-m.actualBoundingBoxLeft,r:m.actualBoundingBoxRight,t:-m.actualBoundingBoxAscent,b:m.actualBoundingBoxDescent};});
      const width=gs.reduce((n,g)=>n+g.w,0)+gap*Math.max(0,gs.length-1);
      let cursor=-width/2;
      const chars=gs.map(g=>{
        const x=cursor+g.w/2;cursor+=g.w+gap;
        const y=rowY+arcDepth*(x/half)**2;
        const angle=Math.atan(2*arcDepth*x/(half*half));
        return {...g,x,y,angle};
      });
      return chars;
    }
    function hrLayout(ls,size){
      const depth=Math.max(2,size*.16), rim=size*.06;
      const chars=ls.flatMap((t,i)=>hrLine(t,size,i*size*1.12));
      let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity;
      for(const g of chars){
        if(!g.ch.trim())continue;
        const cos=Math.cos(g.angle),sin=Math.sin(g.angle);
        for(const x of [g.l-g.w/2,g.r-g.w/2])for(const y of [g.t,g.b]){
          const px=g.x+x*cos-y*sin,py=g.y+x*sin+y*cos;
          left=Math.min(left,px);right=Math.max(right,px);top=Math.min(top,py);bottom=Math.max(bottom,py);
        }
      }
      left-=rim+3;right+=rim+3;top-=rim;bottom+=depth+rim+3;
      return {chars,depth,left,right,top,bottom,width:right-left,height:bottom-top};
    }
    const fitsHR=l=>l.width<=hrBox.w-8&&l.height<=hrBox.h-6;
    let fs=46,layout;
    for(;fs>=27;fs--){layout=hrLayout([hr],fs);if(fitsHR(layout))break;}
    if(fs<27){
      for(fs=34;fs>=8;fs--){
        const ls=wrap(hr,hrBox.w-24,fs,900);layout=hrLayout(ls,fs);
        if(fitsHR(layout))break;
      }
      fs=Math.max(8,fs);
    }
    font(fs,900);
    const xOffset=hrX-(layout.left+layout.right)/2, yOffset=hrY-(layout.top+layout.bottom)/2;
    // Paint each depth layer across the complete line before the cream faces.
    function paintLayer(offset,face,shadow=false){
      for(const g of layout.chars){
        if(!g.ch.trim())continue;
        c.save();c.translate(xOffset+g.x,yOffset+g.y+offset);c.rotate(g.angle);
        if(shadow){c.shadowColor='#660529a8';c.shadowBlur=4;c.shadowOffsetY=3;}
        c.lineWidth=fs*(face?.085:shadow?.12:.10);
        c.strokeStyle=face?'#fff8eb':shadow?'#850833':offset/layout.depth>.55?'#94113f':'#c94258';
        c.fillStyle=face?gradient(0,g.t,0,Math.max(1,g.b-g.t),[[0,'#ffffff'],[.48,'#fffdf5'],[1,'#ffd9c4']]):c.strokeStyle;
        c.strokeText(g.ch,-g.w/2,0);c.fillText(g.ch,-g.w/2,0);c.restore();
      }
    }
    paintLayer(layout.depth,false,true);
    for(let d=layout.depth;d>0;d-=.65)paintLayer(d,false);
    paintLayer(0,true);
    c.restore();
    if(seasonal){function gift(x,y,w){rr(x,y,w,w*.8,6,'#c8162b','#fff0b2',2);rr(x+w*.42,y,w*.16,w*.8,2,'#ffd568');rr(x,y+w*.3,w,w*.13,2,'#ffd568');ellipse(x+w*.35,y-4,w*.2,8,'#ffcf51');ellipse(x+w*.65,y-4,w*.2,8,'#ffcf51');}gift(38,H-105,80);gift(122,H-76,57);c.save();c.translate(W-96,H-32);for(let j=0;j<3;j++){const y=-45-j*34,w=65-j*14;c.beginPath();c.moveTo(0,y-75);c.lineTo(-w,y);c.lineTo(w,y);c.closePath();c.fillStyle=['#087749','#0a9259','#13a565'][j];c.fill();c.strokeStyle='#ddfaff';c.lineWidth=5;c.stroke();}star(0,-190,17);c.restore();for(const [x,y] of [[25,top-5],[W-25,top-5],[28,eduY-7],[W-28,expY-7]]){for(let j=0;j<5;j++)ellipse(x+j*7-14,y+(j%2)*3,9,6,'#f7fdff');}}
    return {width:canvas.width,height:canvas.height};
  }
  function filename(model,ext){return window.FinnieFilename.filename(model.values,ext);}
  function measure(model,theme=window.FinnieCVTheme){const canvas=document.createElement('canvas');return render(canvas,model,null,1,true,theme);}
  function fits(height,scale){return [1,2,4].includes(scale)&&height*scale<=16384&&W*height*scale*scale<=32e6;}
  function maskedModel(model, mode='public'){
    const v={...model.values,introducer:mode==='admin'?(upper(model.values.introducer)||'FINNIE'):'FINNIE'};
    delete v.identify; delete v.martialStatus;
    if(v.email)v.email=(v.email.startsWith('@')?'@':'')+'••••••••';
    if(v.phone)v.phone='••••••••';
    return {...model,values:v};
  }
  async function createBlob(model,avatar,type='png',scale=1,quality=.94,theme=window.FinnieCVTheme){
    await fontsReady;
    if(!avatar || !avatar.getAttribute('src')) throw new Error('Thiếu ảnh chân dung.');
    try{await readyImage(avatar);}catch(_){throw new Error('Ảnh chân dung không hợp lệ.');}
    if(!avatar.naturalWidth || !avatar.naturalHeight) throw new Error('Ảnh chân dung không hợp lệ.');
    const out=document.createElement('canvas'),ext=type==='jpg'?'jpg':'png';let blob;
    try {render(out,model,avatar,scale,false,theme);blob=await new Promise((resolve,reject)=>out.toBlob(b=>b?resolve(b):reject(new Error('Không tạo được ảnh.')),ext==='jpg'?'image/jpeg':'image/png',quality));}
    finally {out.width=1;out.height=1;}
    return blob;
  }
  window.FinnieImageCV={schoolLabel,render,createBlob,maskedModel,filename,measure,fits,fontsReady,readyImage};
})();
