import {skin} from './finnie-skin.js';
import {greetingText,designGroups,effectGroups,initial,validStyle,designs,effects,colorsFor,decorate,animateBubble,resetEffect} from './bubble-styles.js?rev=chibi-1';
(() => {
  'use strict';
  const dialog=document.getElementById('greetings');
  const find=id=>dialog.querySelector('#greet'+id);
  const editor=dialog.querySelector('fieldset');
  const input=find('Text'), selection=find('Pick'), auto=find('Auto'), preview=find('Preview');
  const shuffle=find('Shuffle'),save=find('Save'),status=find('Status');
  const endpoint='/api/admin/greetings';
  let original,phrases=[],selected=0,saving=false,epoch=0;

  const mobile=matchMedia('(max-width:850px)');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let style,activePanel='Shapes',sampleDesign,sampleEffect;
  let mascot;
  function loadMascot(){
    if(mascot)return;
    mascot=new Image();
    mascot.onload=()=>{
      const canvas=find('Mascot');
      canvas.getContext('2d').drawImage(skin(mascot),0,0,canvas.width,canvas.height);
    };
    mascot.src='/assets/finnie-reference.webp';
  }
  const palettes=[
    ['ffffff','12334a','008eb4'],['e0faff','00406c','0096cc'],['9bf1db','063f43','008263'],
    ['fff3cc','62391b','ea890c'],['ffdfeb','6d1446','cf3377'],['f1e5ff','522a87','9860ea'],
    ['081d49','e2fcff','57e3fc'],['332257','fff4fc','efa6ff'],['153b36','e5ffe3','6ae7ba'],
    ['9f2451','fff6e6','ffc06e'],['224bad','ffffff','9ddcff'],['152634','ffffff','ffc561']
  ];
  const paletteNames=['Sứ trắng','Biển sáng','Bạc hà','Mật ong','Đào hồng','Tử đinh hương','Biển đêm','Thạch anh','Rừng sâu','Mâm xôi','Cô ban','Than chì'];
  const keys=['fill','ink','accent'],labels=['Màu nền','Màu chữ','Màu nhấn'];
  const custom=[];
  const badColor=()=>custom.some(({hex})=>!/^#[0-9a-f]{6}$/i.test(hex.value));
  function panel(name){
    activePanel=name;
    for(const btn of dialog.querySelectorAll('[data-panel]')){
      const key=btn.dataset.panel;
      btn.setAttribute('aria-pressed',String(key===name));
      const section=find(key);
      section.hidden=key!==name && (key!=='Words'||mobile.matches);
      section.scrollTop=0;
    }
    dialog.querySelector('.greet-layout').scrollTop=0;
  }
  mobile.onchange=()=>panel(activePanel==='Words'?'Shapes':activePanel);
  for(const btn of dialog.querySelectorAll('[data-panel]'))btn.onclick=()=>panel(btn.dataset.panel);
  function button(parent,name,action){
    const b=document.createElement('button');
    b.type='button';
    b.setAttribute('aria-label',name);
    b.onclick=action;
    parent.append(b);
    return b;
  }
  // Each tab keeps its own page and filters. A new visit starts with the
  // saved item, then a varied selection so different styles are easy to see.
  const featured={
    design:['kitten','bunny','pow','beluga','princess','panda','bonbon','sprout','rocket','stringbear','angel','alien','rainbow','shark','berry','carnival'],
    effect:['mochiHop','brightPop','paperPlane','softLand','loop8','silkPetal','doorL','cotton','solarOrbit','iris','bubbles','sonar','leaves','sugarPop','jellyWiggle']
  };
  const simplify=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/đ/g,'d').trim();
  function picker(key,values,groups){
    const shapes=key==='design';
    const prefix=shapes?'Design':'Effect',noun=shapes?'mẫu':'hiệu ứng';
    const grid=find(prefix+'s'),search=find(prefix+'Search'),group=find(prefix+'Group');
    const prev=find(prefix+'Prev'),next=find(prefix+'Next'),pageLabel=find(prefix+'Page');
    const number=find(shapes?'Total':'EffectTotal'),empty=find(prefix+'Empty');
    const family=new Map(),names=Object.keys(groups);
    for(const [name,ids] of Object.entries(groups)){
      group.add(new Option(name+' ('+ids.length+')',name));
      for(const id of ids)family.set(id,name);
    }
    const all=Object.keys(values);
    const newItems=all.filter(id=>family.get(id)!==names[0]);
    group.add(new Option('Bộ mới ('+newItems.length+')','new'));
    const label=id=>shapes?values[id][0]:values[id];
    const compact=matchMedia('(max-width:560px)');
    let page=0,order=all,perPage,results=[];
    function draw(){
      const pages=Math.max(1,Math.ceil(results.length/perPage));
      page=Math.max(0,Math.min(page,pages-1));
      const ids=results.slice(page*perPage,(page+1)*perPage);
      number.textContent=results.length+' '+(shapes?'mẫu bong bóng':noun);
      pageLabel.textContent=(page+1)+' / '+pages;
      prev.disabled=page===0;
      next.disabled=page===pages-1;
      empty.hidden=ids.length>0;
      grid.replaceChildren();
      for(const id of ids){
        const name=label(id);
        const btn=button(grid,name,()=>{
          style[key]=id;
          if(shapes){style.randomDesign=false;sampleDesign=id;}
          else {style.randomEffect=false;sampleEffect=id;}
          updateStyle(true);
        });
        btn.dataset[key]=id;
        btn.title=family.get(id)+' · '+name;
        btn.setAttribute('aria-pressed',String(id===(shapes?sampleDesign:sampleEffect)));
        const chip=document.createElement('span');
        chip.textContent=name;
        if(shapes){
          chip.className='finnie-hello';
          chip.dataset.side='above';
          decorate(chip,{...initial,design:id});
        }else{
          const mark=document.createElement('span');
          mark.className='motion-mark';
          mark.setAttribute('aria-hidden','true');
          const index=names.indexOf(family.get(id));
          mark.dataset.kind=['basic','bounce','flight','swim','fold','open','light','firework','orbit','outline','wind'][index];
          mark.style.setProperty('--hue',String((index*43+193)%360));
          mark.append(document.createElement('b'));
          btn.append(mark);
          // Hovering only moves the sample dot. The big preview stays on
          // the actual selection and does not play all effects at once.
          const play=()=>animateBubble(mark.firstChild,id);
          const stop=()=>resetEffect(mark.firstChild);
          btn.onpointerenter=play;
          btn.onpointerleave=stop;
          btn.onfocus=play;
          btn.onblur=stop;
        }
        btn.append(chip);
      }
    }
    function filter(){
      const query=simplify(search.value);
      const matches=id=>group.value==='new'?family.get(id)!==names[0]:!group.value||family.get(id)===group.value;
      results=order.filter(id=>matches(id) &&
        simplify(label(id)+' '+family.get(id)).includes(query));
      page=0;
      draw();
    }
    function resize(){
      const first=page*(perPage||0);
      perPage=compact.matches?8:mobile.matches?(shapes?12:10):(shapes?16:15);
      page=Math.floor(first/perPage);
      draw();
    }
    compact.addEventListener('change',resize);
    mobile.addEventListener('change',resize);
    search.oninput=group.onchange=filter;
    prev.onclick=()=>{page--;draw();};
    next.onclick=()=>{page++;draw();};
    function start(id){
      order=[...new Set([id,...featured[key],...all])];
      search.value=group.value='';
      filter();
    }
    empty.querySelector('button').onclick=()=>start(shapes?sampleDesign:sampleEffect);
    resize();
    return start;
  }
  const showDesigns=picker('design',designs,designGroups);
  const showEffects=picker('effect',effects,effectGroups);
  function pickAnother(keys,previous){
    const options=keys.filter(k=>k!==previous && k!=='none');
    return options[Math.floor(Math.random()*options.length)];
  }
  function replay(){
    if(style.randomDesign)sampleDesign=pickAnother(Object.keys(designs),sampleDesign);
    if(style.randomEffect)sampleEffect=pickAnother(Object.keys(effects),sampleEffect);
    updateStyle(true);
  }
  find('Replay').onclick=replay;
  for(const [name,key] of [['RandomDesign','design'],['RandomEffect','effect']]){
    find(name).onchange=()=>{
      style['random'+(key==='design'?'Design':'Effect')]=find(name).checked;
      if(!find(name).checked)style[key]=key==='design'?sampleDesign:sampleEffect;
      replay();
    };
  }
  for(const [i,palette] of palettes.entries()){
    const swatch=button(find('Palettes'),paletteNames[i],()=>{
      style.colors=Object.fromEntries(keys.map((key,index)=>[key,'#'+palette[index]]));
      updateStyle(false);
    });
    swatch.title=paletteNames[i];
    for(const color of palette){
      const part=document.createElement('span');
      part.style.backgroundColor='#'+color;
      swatch.append(part);
    }
  }
  find('Reset').onclick=()=>{style.colors={};updateStyle(false);};
  for(const [i,key] of keys.entries()){
    const name=labels[i];
    const group=document.createElement('div');
    const label=document.createElement('label'),color=document.createElement('input'),hex=document.createElement('input');
    color.type='color';
    color.id='greetColor'+key;
    label.htmlFor=color.id;
    label.textContent=name;
    hex.type='text';
    hex.spellcheck=false;
    hex.setAttribute('aria-label','Mã HEX '+name.toLowerCase());
    color.oninput=()=>{style.colors[key]=color.value;updateStyle(false);};
    hex.oninput=()=>{
      const value=hex.value.trim().replace(/^#/,'');
      if(/^[0-9a-f]{6}$/i.test(value)){
        style.colors[key]='#'+value.toLowerCase();
        hex.value=style.colors[key];
        color.value=hex.value;
      }
      hex.setAttribute('aria-invalid',String(!/^#[0-9a-f]{6}$/i.test(hex.value)));
      updateStyle(false,true);
    };
    group.append(label,color,hex);
    find('Custom').append(group);
    custom.push({key,hex,color});
  }
  function lightness(hex){
    const v=hex.slice(1).match(/../g).map(n=>parseInt(n,16)/255)
      .map(n=>n<=.04045?n/12.92:((n+.055)/1.055)**2.4);
    return .2126*v[0]+.7152*v[1]+.0722*v[2];
  }
  function updateStyle(play,editing=false){
    const colors=colorsFor({...style,design:sampleDesign});
    if(!editing)for(const {key,hex,color} of custom){
      color.value=hex.value=colors[key];hex.removeAttribute('aria-invalid');
    }
    const low=lightness(colors.fill),high=lightness(colors.ink);
    const ratio=(Math.max(low,high)+.05)/(Math.min(low,high)+.05);
    find('Contrast').textContent=ratio<4.5?'Chữ có thể khó đọc. Hãy tăng độ tương phản giữa chữ và nền.':'';
    Array.from(find('Palettes').children).forEach((btn,i)=>{
      btn.setAttribute('aria-pressed',String(keys.every((k,j)=>colors[k]==='#'+palettes[i][j])));
    });
    find('RandomDesign').checked=style.randomDesign;
    find('RandomEffect').checked=style.randomEffect;
    for(const btn of find('Designs').children)btn.setAttribute('aria-pressed',String(btn.dataset.design===sampleDesign));
    for(const btn of find('Effects').children)btn.setAttribute('aria-pressed',String(btn.dataset.effect===sampleEffect));
    refresh();
    if(play)animateBubble(preview,sampleEffect);
  }

  function dirty(){
    return original && (badColor() || JSON.stringify(original.style)!==JSON.stringify(style) || original.random!==auto.checked || selected!==original.selected ||
      original.phrases.join('\n')!==phrases.join('\n'));
  }
  function refresh(){
    const invalid=phrases.findIndex(line=>[...line].length>60);
    const error=badColor()?'Hãy nhập mã màu gồm 6 ký tự HEX.':!phrases.length?'Hãy nhập ít nhất một câu.':
      phrases.length>50?'Chỉ lưu được tối đa 50 câu.':
      invalid!==-1?'Câu thứ '+(invalid+1)+' dài quá 60 ký tự.':
      new Set(phrases).size!==phrases.length?'Hãy bỏ các câu trùng nhau.':'';
    status.textContent=error;
    find('Summary').textContent=designs[sampleDesign][0]+' · '+effects[sampleEffect];
    find('Summary').hidden=!!error;
    find('Count').textContent=phrases.length+' / 50 câu';
    find('Mode').textContent=auto.checked?'Tắt tùy chọn này để giữ cố định câu đang xem.':'Trang chủ sẽ luôn hiện câu đang xem.';
    resetEffect(preview);
    const raw=phrases[selected]||'';
    preview.textContent=raw ? greetingText([...raw].slice(0,60).join(''))||'Xin chào!' : '…';
    find('Hint').textContent=raw && !greetingText(raw)?'Câu chỉ có emoji sẽ hiện “Xin chào!”.':'Tối đa 60 ký tự mỗi dòng. Bong bóng chỉ hiện chữ, ẩn emoji.';
    preview.classList.toggle("long",preview.textContent.length>27);
    decorate(preview,{...style,design:sampleDesign});
    selection.selectedIndex=selected;
    shuffle.disabled=phrases.length<2;
    selection.disabled=!phrases.length;
    save.disabled=!!error || !dirty() || saving;
  }
  function parse(){
    const old=phrases[selected];
    phrases=input.value.split('\n').map(s=>s.trim().normalize('NFC')).filter(Boolean);
    const index=phrases.indexOf(old);
    selected=index>=0?index:Math.max(0,Math.min(selected,phrases.length-1));
    selection.replaceChildren(...phrases.slice(0,50).map((text,i)=>new Option(text,String(i))));
    refresh();
  }
  input.oninput=parse;
  selection.onchange=()=>{selected=selection.selectedIndex;auto.checked=false;refresh();};
  auto.onchange=refresh;
  shuffle.onclick=()=>{
    auto.checked=false;
    selected=(selected+1+Math.floor(Math.random()*(phrases.length-1)))%phrases.length;
    refresh();
  };
  async function open(){
    if(dialog.open)return;
    const id=++epoch;
    original=null;
    find('Summary').hidden=true;
    loadMascot();
    find('MotionHint').textContent=reduced.matches?'Thiết bị đang bật giảm chuyển động. Hiệu ứng sẽ được lưu và hiển thị trên thiết bị cho phép chuyển động.':'Chọn hiệu ứng để xem thử khi cá heo chào.';
    editor.disabled=save.disabled=true;
    editor.hidden=true;
    status.textContent='Đang tải lời chào…';
    dialog.showModal();
    try{
      const data=await window.FinnieAPI.request(endpoint);
      if(id!==epoch)return;
      style=structuredClone(validStyle(data.style)?data.style:initial);
      original={...data,style:structuredClone(style)};
      sampleDesign=style.design;
      sampleEffect=style.effect;
      showDesigns(sampleDesign);
      showEffects(sampleEffect);
      selected=data.selected;
      phrases=data.phrases;
      input.value=phrases.join('\n');
      auto.checked=data.random;
      editor.disabled=editor.hidden=false;
      parse();
      panel('Shapes');
      updateStyle(true);
      dialog.scrollTop=0;
    }catch(err){if(id===epoch)status.textContent=err.message;}
  }
  async function close(){
    if(saving)return;
    if(dirty() && !await window.FinnieDialog.confirm({title:'Bỏ thay đổi lời chào?',message:'Các chỉnh sửa chưa lưu sẽ bị mất.',acceptText:'Bỏ thay đổi'}))return;
    ++epoch;
    resetEffect(preview);
    dialog.close();
    if(location.hash==='#loi-chao')history.replaceState(null,'',location.pathname+location.search);
  }
  save.onclick=async()=>{
    if(save.disabled||saving)return;
    const body={phrases,selected,random:auto.checked,style:structuredClone(style),version:original.version};
    saving=editor.disabled=save.disabled=true;
    find('Summary').hidden=true;
    status.textContent='Đang lưu…';
    try{
      const result=await window.FinnieAPI.request(endpoint,{method:'PUT',body:JSON.stringify(body)});
      original={...body,version:result.version};
      try {localStorage.setItem('finnie.greetings.version',String(result.version));} catch {}
      status.textContent='Đã lưu lời chào trên trang chủ.';
    }catch(err){status.textContent=err.message;save.disabled=false;}
    finally{saving=editor.disabled=false;}
  };
  find('Close').onclick=close;
  dialog.oncancel=e=>{e.preventDefault();void close();};
  document.getElementById('greetingsNav').onclick=e=>{
    if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
    e.preventDefault();
    void open();
  };
  function fromHash(){if(location.hash==='#loi-chao')void open();}
  window.addEventListener('hashchange',fromHash);
  fromHash();
})();
