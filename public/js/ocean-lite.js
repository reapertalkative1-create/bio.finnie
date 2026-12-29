// Keep this file ES5 and separate from the full renderer. It must still run
// if the previous deferred script failed to parse or an image failed to load.
(function (win, doc) {
  'use strict';
  var running = false, hero = doc.querySelector('.hero');
  var motion = win.matchMedia && win.matchMedia('(prefers-reduced-motion: reduce)');
  // Cell width, height, top, poses per cycle, length, beats/s, turn s, speed.
  // Eight columns, one transparent pixel of padding around every 3D pose.
  var tiles = {
    shark: [116,44,0,16,163.3,0.77,1.35,68.2],
    whale: [208,76,184,16,314.6,0.32,2.95,28],
    dolphin: [132,55,496,16,189.6,0.86,1.45,98],
    manta: [144,144,724,16,229.7,0.42,2.48,47.1],
    tuna: [76,31,1308,8,105.5,1.7,1.15,98.8],
    clownfish: [44,29,1374,8,47.8,1.74,0.65,29.5],
    bluetang: [56,33,1436,8,70.8,1.36,0.84,44.3],
    yellowtang: [52,34,1506,8,63,1.31,0.83,35.6],
    butterfly: [48,34,1578,8,58.6,1.2,0.94,30.6],
    idol: [56,40,1650,8,72.4,1.05,1.02,34],
    regal: [56,34,1734,8,72.8,1.27,0.91,36.1],
    anthias: [36,23,1806,8,36.7,2.04,0.55,43.2],
    gramma: [36,23,1856,8,36.7,1.81,0.62,28.1]
  };
  var bottom = [[.64,.11,1],[.78,.89,-1],[.55,.79,1],[.93,.25,-1],[.86,.70,-1],[.63,.94,1]];
  var support = doc.querySelector('#chinh-sach');
  var groups = [], timer = 0, previous = 0, elapsed = 0;
  function clamp(n, lo, hi) { return Math.max(lo, Math.min(hi, n)); }
  function coord(text, key, fallback) {
    var m = text.match(new RegExp('--' + key + '\\s*:\\s*(-?[.0-9]+)'));
    return m ? Number(m[1]) : fallback;
  }
  function collect(layer) {
    var el = doc.querySelector('.' + layer);
    if (!el) return;
    var nodes = el.querySelectorAll('canvas[data-fish]'), fish = [];
    for (var i=0; i<nodes.length; i++) {
      var node=nodes[i], a=tiles[node.getAttribute('data-fish')];
      if (!a) continue;
      var style=node.getAttribute('style') || '', bed=bottom[i] || [.5,.5,1];
      var x=coord(style,'x',bed[0]), y=coord(style,'y',bed[1]);
      // Clear any last pixels from the full renderer without needing a context.
      node.width=a[0];
      node.height=a[1];
      node.className='swimmer lite-swimmer';
      node.style.cssText='width:'+a[0]+'px;height:'+a[1]+'px;display:none';
      fish.push({node:node,a:a,x:x,y:y,mx:coord(style,'mx',x),my:coord(style,'my',y),
        dir:-coord(style,'face',-bed[2]), shade:coord(style,'shade',1), frame:-1});
    }
    groups.push({el:el,layer:layer,fish:fish});
  }
  function layout() {
    for (var j=0;j<groups.length;j++) {
      var g=groups[j], w=g.el.clientWidth, h=g.el.clientHeight, small=w<=650;
      var banner=g.layer==='hero-sea', cv=g.layer==='cv-sea', jobs=g.layer==='sea-water';
      g.hidden=!w || !h || (cv && w<990);
      var top=jobs ? (small?22:60) : 0;
      var range=jobs ? (small?154:195) : banner && small ? clamp(w*.76,288,398)*.8 : h;
      var zoom=clamp(w/1360,.53,1.26);
      for (var i=0;i<g.fish.length;i++) {
        var f=g.fish[i], a=f.a, lane=small?f.my:f.y, start=small?f.mx:f.x;
        f.node.style.display='none';
        if(g.hidden) continue;
        var length=a[4]*zoom, pad=length*.48, lo=pad, hi=w-pad;
        if (banner && !small) {
          hi=w*(lane < .16 ? .70 : .57)-pad;
          if(lane>.16 && lane<.72) lo=w*.276+pad;
        } else if (banner && lane>.18 && lane<.73) {
          if(start<.5) hi=w*.32-pad;
          else lo=w*.68+pad;
        }
        if(jobs && !small) lo=w*.28+pad;
        if(cv) {
          var space=Math.max((w-934)/2, length*1.5);
          if(start<.5) hi=space-pad;
          else lo=w-space+pad;
        }
        if(hi-lo<length*.5) {
          var middle=clamp((lo+hi)/2,pad+length*.25,w-pad-length*.25);
          lo=middle-length*.25;
          hi=middle+length*.25;
        }
        f.zoom=length/a[0];
        f.y0=top+clamp(lane*range,length*.18,range-length*.18);
        f.wave=Math.min(length*.14,range*.028);
        f.opacity=(small?1:f.shade)*(a[4] > 300 ? .74 : .95);
        f.lo=lo;
        f.hi=hi;
        // Align turns to a complete tail beat, then follow a semicircle.
        f.travel=Math.max(1,Math.round((hi-lo)/(a[7]*zoom)*a[5]))/a[5];
        f.offset=clamp((start-lo/w)*w/(hi-lo),0,1)*f.travel;
        if(f.dir<0) f.offset=2*f.travel+a[6]-f.offset;
      }
    }
    refresh();
  }
  function place(f, t, index, bedTop) {
    var a=f.a, half=f.travel+a[6], clock=(t+f.offset)%(half*2);
    var dir=clock<half?1:-1, leg=clock%half, turn=leg>f.travel;
    var p=turn?(leg-f.travel)/a[6]:leg/f.travel;
    var frame=turn?a[3]+Math.round(p*(a[3]-1)):Math.floor((leg*a[5]%1)*a[3]);
    var distance=f.hi-f.lo, fraction=turn?1:p;
    var x=dir===1?f.lo+fraction*distance:f.hi-fraction*distance;
    if(turn) x+=dir*Math.min(distance*a[6]/(Math.PI*f.travel),a[4]*.11)*Math.sin(Math.PI*p);
    var y=f.y0+f.wave*Math.sin(t*(.57+index*.07)+index*1.7);
    var s=f.node.style;
    if (y<bedTop) { s.display='none'; return; }
    if(f.frame!==frame) {
      s.backgroundPosition=(-1-(frame%8)*(a[0]+2))+'px '+(-a[2]-1-Math.floor(frame/8)*(a[1]+2))+'px';
      f.frame=frame;
    }
    if(s.display!=='block') {
      s.display='block';
      s.opacity=f.opacity;
    }
    var transform='translate('+(x-a[0]/2).toFixed(2)+'px,'+(y-a[1]/2).toFixed(2)+'px) scale('+(-dir*f.zoom)+','+f.zoom+')';
    s.transform=transform;
    s.webkitTransform=transform;
  }
  function refresh() {
    win.clearTimeout(timer);
    timer=0;
    if(doc.hidden || doc.querySelector('dialog[open]')) { previous=0; return; }
    var now=Date.now(), still=motion && motion.matches, visible=false;
    if(previous && !still) elapsed+=Math.min(.12,(now-previous)/1000);
    previous=now;
    for (var j=0;j<groups.length;j++) {
      var g=groups[j];
      if(g.hidden) continue;
      var rect=g.el.getBoundingClientRect();
      var bedTop=g.layer==='deep-sea' && support?support.getBoundingClientRect().top:-1;
      if(rect.bottom<0 || rect.top>win.innerHeight) continue;
      if(bedTop>win.innerHeight) {
        if(g.active) for(var k=0;k<g.fish.length;k++) g.fish[k].node.style.display='none';
        g.active=false;
        continue;
      }
      visible=g.active=true;
      for(var i=0;i<g.fish.length;i++) place(g.fish[i],elapsed,i,bedTop);
    }
    if(visible && !still) timer=win.setTimeout(refresh,40);
    else previous=0;
  }
  function start() {
    if(running || win.finnieOceanReady) return;
    running=true;
    doc.documentElement.setAttribute('data-swim','lite');
    collect('hero-sea'); collect('sea-water'); collect('deep-sea'); collect('cv-sea');
    win.addEventListener('resize',layout);
    win.addEventListener('pageshow',layout);
    win.addEventListener('scroll',function () { if(!timer) refresh(); });
    doc.addEventListener('visibilitychange',refresh);
    doc.addEventListener('toggle',refresh,true);
    doc.addEventListener('close',refresh,true);
    if(motion && motion.addEventListener) motion.addEventListener('change',refresh);
    else if(motion && motion.addListener) motion.addListener(refresh);
    layout();
  }
  win.startFinnieLite=start;
  if(!win.finnieOceanReady) start();
  // An unsupported WebP decoder also affects the background and the still
  // poses used for reduced motion. Reuse the header image as a format check.
  var logo=doc.querySelector('.fn-brand img');
  function alternateArt() {
    if(win.finnieOceanReady && win.finnieRetireOcean) win.finnieRetireOcean();
    doc.documentElement.setAttribute('data-ocean-art','legacy');
    var images=doc.querySelectorAll('img[src="/assets/finnie-logo.webp"],img[src="/assets/finnie-shield.webp"],img[src="/assets/swim-school.webp"]');
    for(var i=0;i<images.length;i++) images[i].src=images[i].getAttribute('src').replace('.webp','-lite.png');
  }
  if(logo && logo.complete && !logo.naturalWidth) alternateArt();
  else if(logo && !logo.complete) logo.addEventListener('error',function onError() {
    logo.removeEventListener('error',onError);
    alternateArt();
  });
  // The greeting is a separate module. Keep its original cutout when modules,
  // the WebP decoder, or the graphics context are unavailable.
  if(hero) win.addEventListener('load',function () {
    win.setTimeout(function () {
      if(!/(^| )finnie-(ready|still)( |$)/.test(hero.className)) hero.className+=' finnie-still';
    },1200);
  });
})(window, document);
