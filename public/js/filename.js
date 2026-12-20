/* Shared safe filename rule for browser exports and Worker/Quick Local downloads. */
(function(root){
  'use strict';
  const encoder=new TextEncoder();
  function clean(value,fallback){
    const text=String(value??'').normalize('NFC').toLocaleUpperCase('vi')
      .replace(/[<>:"/\\|?*\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069.]/g,' ')
      .replace(/\s+/g,' ').trim();
    let result='',bytes=0;
    for(const ch of text){const n=encoder.encode(ch).length;if(bytes+n>100)break;result+=ch;bytes+=n;}
    return result.trim()||fallback;
  }
  function birthdate(value){
    const m=/^(\d{2})\/(\d{2})\/(\d{4})$/.exec(String(value??'').trim());
    if(!m)return '';
    const d=new Date(Date.UTC(+m[3],+m[2]-1,+m[1]));
    return +m[3]>=1900&&d.getUTCFullYear()===+m[3]&&d.getUTCMonth()===+m[2]-1&&d.getUTCDate()===+m[1]&&d.getTime()<=Date.now()?m.slice(1).join('/') : '';
  }
  function filename(values,ext){
    const date=birthdate(values.birthdate);
    return [clean(values.fullname,'ỨNG VIÊN'),clean(values.introducer,'FINNIE'),date?date.replace(/\//g,'-'):'CHƯA CÓ NGÀY SINH'].join(' - ')+'.'+(ext==='jpg'?'jpg':'png');
  }
  root.FinnieFilename=Object.freeze({filename,birthdate});
})(globalThis);
