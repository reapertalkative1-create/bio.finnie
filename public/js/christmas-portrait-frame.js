/* Christmas only: one continuous portrait clip and one composited SVG foreground. */
(function(){'use strict';
 const URL='/assets/template/noel-portrait-frame.svg', SW=1105, SH=1424;
 const X=4,Y=208,W=408,K=W/SW,KY=(700-Y-8)/1343,COLUMN=410;
 // Alpha-channel contour, overlapping the artwork by a few source pixels.
 const OPEN='M 165 267 L 144 289 L 128 317 L 120 342 L 116 371 L 115 897 L 117 914 L 125 914 L 155 901 L 183 896 L 206 897 L 229 901 L 268 915 L 319 945 L 356 963 L 371 975 L 423 999 L 441 1014 L 455 1038 L 458 1051 L 458 1068 L 454 1084 L 441 1108 L 441 1113 L 455 1126 L 463 1142 L 474 1143 L 610 1122 L 623 1125 L 628 1132 L 627 1143 L 585 1257 L 587 1263 L 637 1264 L 653 1256 L 678 1255 L 688 1250 L 705 1236 L 728 1229 L 746 1230 L 760 1234 L 778 1245 L 784 1251 L 804 1254 L 819 1263 L 879 1263 L 916 1253 L 930 1246 L 946 1234 L 961 1218 L 975 1193 L 980 1179 L 984 1154 L 983 347 L 981 300 L 978 281 L 972 263 L 955 234 L 926 208 L 890 193 L 868 189 L 370 188 L 355 189 L 338 195 L 335 231 L 328 259 L 303 221 L 290 210 L 248 236 L 220 245 L 194 250 L 179 257 Z';
 const vertices=Array.from(OPEN.matchAll(/[ML]\s+(\d+)\s+(\d+)/g),m=>[+m[1],+m[2]]);
 let frame=null,pending=null,layerCache=null;
 function prepare(){
   if(frame)return Promise.resolve(true);
   if(!pending){pending=new Promise(resolve=>{
     const img=new Image();img.onload=()=>{if(img.naturalWidth===SW&&img.naturalHeight===SH)frame=img;resolve(!!frame);};
     img.onerror=()=>resolve(false);img.src=URL;
   }).then(ok=>{if(!ok)pending=null;return ok;});}
   return pending;
 }
 function mapY(y,extra){return y*KY+extra*Math.max(0,Math.min(1,(y-400)/450));}
 function portraitPath(extra){
   const points=[];
   function add(x,y){points.push((points.length?'L ':'M ')+(X+x*K)+' '+(Y+mapY(y,extra)));}
   add(...vertices[0]);
   for(let i=0;i<vertices.length;i++){
     const [ax,ay]=vertices[i],[bx,by]=vertices[(i+1)%vertices.length];
     const cuts=[400,850].filter(y=>y>Math.min(ay,by)&&y<Math.max(ay,by));
     if(by<ay)cuts.reverse();
     for(const y of cuts)add(ax+(bx-ax)*(y-ay)/(by-ay),y);
     add(bx,by);
   }
   return new Path2D(points.join(' ')+' Z');
 }
 function foreground(extra,scale){
   const h=mapY(SH,extra),wpx=Math.ceil(W*scale),hpx=Math.ceil(h*scale);
   if(layerCache?.extra===extra&&layerCache.w===wpx&&layerCache.h===hpx)return layerCache.canvas;
   const layer=document.createElement('canvas');layer.width=wpx;layer.height=hpx;
   const p=layer.getContext('2d');p.imageSmoothingQuality='high';
   // Integer destination rows: there are no subpixel gaps or overlaps at the joins.
   const cuts=[0,400,850,SH],rows=cuts.map(y=>Math.round(mapY(y,extra)*hpx/h));
   for(let i=0;i<3;i++)p.drawImage(frame,0,cuts[i],SW,cuts[i+1]-cuts[i],0,rows[i],wpx,rows[i+1]-rows[i]);
   layerCache={extra,w:wpx,h:hpx,canvas:layer};return layer;
 }
 function paintBackground(c,height){
   // Match the four existing template edges instead of laying a hard-edged blue rectangle over them.
   if(c.canvas&&c.getTransform){
     const t=c.getTransform(),sx=Math.abs(t.a),sy=Math.abs(t.d);
     if(sx&&sy&&!t.b&&!t.c){try{
       const patch=document.createElement('canvas');patch.width=COLUMN;patch.height=Math.ceil(height);
       const p=patch.getContext('2d',{willReadFrequently:true}),w=patch.width,h=patch.height;
       p.drawImage(c.canvas,t.e,t.f+Y*sy,w*sx,height*sy,0,0,w,h);
       const original=p.getImageData(0,0,w,h),out=p.createImageData(w,h),a=original.data,b=out.data;
       for(let y=0;y<h;y++)for(let x=0;x<w;x++){
         const u=x/(w-1),v=y/(h-1),i=(y*w+x)*4;
         for(let j=0;j<3;j++){
           const lr=a[(y*w)*4+j]*(1-u)+a[(y*w+w-1)*4+j]*u;
           const tb=a[x*4+j]*(1-v)+a[((h-1)*w+x)*4+j]*v;
           const corner=(a[j]*(1-u)+a[(w-1)*4+j]*u)*(1-v)+(a[((h-1)*w)*4+j]*(1-u)+a[(h*w-1)*4+j]*u)*v;
           b[i+j]=lr+tb-corner;
         }
         b[i+3]=255;
       }
       p.putImageData(out,0,0);c.drawImage(patch,0,Y,COLUMN,height);return;
     }catch(_){/* Safe fallback if the template cannot be sampled. */}}
   }
   const bg=c.createLinearGradient(0,Y,COLUMN,Y+height);bg.addColorStop(0,'#1465a7');bg.addColorStop(1,'#d2ecff');c.fillStyle=bg;c.fillRect(0,Y,COLUMN,height);
 }
 function draw(c,photo,extra=0){
   if(!frame)return false;
   extra=Math.max(0,Number(extra)||0);
   const height=700+extra-Y,t=c.getTransform(),scale=Math.max(1,Math.abs(t.a)||1,Math.abs(t.d)||1);
   const layer=foreground(extra,scale);
   c.save();c.beginPath();c.rect(0,Y,COLUMN,height);c.clip();
   paintBackground(c,height);
   if(photo?.naturalWidth&&photo.naturalHeight){
     const px=X+115*K,py=Y+mapY(188,extra),pw=870*K,ph=mapY(1265,extra)-mapY(188,extra);
     const r=Math.max(pw/photo.naturalWidth,ph/photo.naturalHeight),iw=photo.naturalWidth*r,ih=photo.naturalHeight*r;
     c.save();c.clip(portraitPath(extra));
     c.drawImage(photo,px+(pw-iw)/2,py+(ph-ih)/2,iw,ih);c.restore();
   }
   c.drawImage(layer,X,Y,W,mapY(SH,extra));
   c.restore();return true;
 }
 window.FinnieChristmasPortraitFrame={prepare,draw};
})();
