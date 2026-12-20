// Only allow fields used by the CV renderer. No arbitrary client properties.
export const MAX_ORIGINAL=5*1024*1024;
export const MAX_MODEL=2*1024*1024+Math.ceil(MAX_ORIGINAL/3)*4+1024;
// Validate only inert raster image data. Preserve the uploaded bytes, not a canvas re-encode.
function originalPhoto(raw,bad){
 if(raw==null)return null;
 if(typeof raw!=='object'||typeof raw.data!=='string'||typeof raw.name!=='string'||!raw.name.trim()||raw.name.length>180)bad('Ảnh gốc không hợp lệ.');
 const m=/^data:image\/(jpeg|png|webp|gif|bmp);base64,/.exec(raw.data);if(!m)bad('Định dạng ảnh gốc không hợp lệ.');
 const b=raw.data.slice(m[0].length);if(!b.length||b.length%4||b.length>Math.ceil(MAX_ORIGINAL/3)*4||/[^A-Za-z0-9+/=]/.test(b)||/=/.test(b.replace(/={1,2}$/,""))||!/[A-Za-z0-9+/](?:={0,2})$/.test(b))bad('Ảnh gốc không hợp lệ hoặc vượt 5 MB.');
 const size=b.length/4*3-(b.endsWith('==')?2:b.endsWith('=')?1:0);if(size>MAX_ORIGINAL)bad('Ảnh gốc vượt 5 MB.');
 let h;try{h=atob(b.slice(0,16));}catch{bad('Ảnh gốc không hợp lệ.');}
 const kind=m[1],ok=kind==='jpeg'?h.startsWith('\xff\xd8\xff'):kind==='png'?h.startsWith('\x89PNG\r\n\x1a\n'):kind==='gif'?/^GIF8[79]a/.test(h):kind==='bmp'?h.startsWith('BM'):h.startsWith('RIFF')&&h.slice(8,12)==='WEBP';if(!ok)bad('Nội dung ảnh gốc không đúng định dạng.');
 const ext=kind==='jpeg'?'jpg':kind,name=raw.name.replace(/[^\p{L}\p{N} ._()-]/gu,'_').replace(/\.[^.]+$/,'').trim().slice(0,150)||'anh-chan-dung';
 return {data:raw.data,name:name+'.'+ext};
}
export const descriptionLength = value => Array.from(String(value??'').normalize('NFC').replace(/^[ \t]*[-•–—][ \t]*/gm,'').replace(/\s+/gu,' ').trim()).length;
export function validateModel(input,fail,validBirthdate,{allowHR=false}={}){
 const bad=message=>{throw fail(400,message);};
 let raw=input;if(typeof raw==='string'){if(new TextEncoder().encode(raw).length>MAX_MODEL)bad('Dữ liệu CV quá lớn.');try{raw=JSON.parse(raw);}catch{bad('Dữ liệu CV không hợp lệ.');}}
 if(!raw||typeof raw!=='object'||!raw.values||!Array.isArray(raw.experiences)||!Array.isArray(raw.languages))bad('Dữ liệu CV không hợp lệ.');
 const field=(obj,k,max,required=false)=>{const v=obj?.[k]??'';if(typeof v!=='string'||v.length>max||(required&&!v.trim()))bad('Vui lòng kiểm tra '+k+'.');return v.trim();};
 const values={};for(const [k,max,req] of [['fullname',200,1],['position',200,1],['birthdate',10,1],['gender',20,1],['country',100,1],['folk',100,1],['phone',40,1],['email',320,1],['address',500,1],['degree',30,1],['school',300,1],['additionalSkills',700,0]])values[k]=field(raw.values,k,max,req);
 if(raw.values.city!==undefined){for(const k of ['city','district','ward'])values[k]=field(raw.values,k,200,k==='city');const address=[values.ward,values.district,values.city].filter(Boolean).join(', ');if(address!==values.address)bad('Địa chỉ CV không đồng nhất.');}
 values.fullname=values.fullname.toLocaleUpperCase('vi-VN');values.position=values.position.toLocaleUpperCase('vi-VN');values.introducer=allowHR?field(raw.values,'introducer',40,true).toLocaleUpperCase('vi-VN'):'FINNIE';
 if(!validBirthdate(values.birthdate)||!['Nam','Nữ','Khác'].includes(values.gender)||!/^\+?\d{7,15}$/.test(values.phone.replace(/[ .()-]/g,''))||!(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email)||/^@[A-Za-z0-9_]{1,32}$/.test(values.email)))bad('Ngày sinh, giới tính, số điện thoại hoặc Email/Telegram không hợp lệ.');
 const advanced=['Đại học','Cao đẳng'].includes(values.degree);if(!advanced&&!/^([1-9]|1[0-2])\/12$/.test(values.degree))bad('Chọn trình độ học vấn hợp lệ.');
 for(const [k,max] of [['fromYear',4],['toYear',4],['major',300],['classification',100]])values[k]=advanced?field(raw.values,k,max,true):'';
 for(const k of ['school','major']){values[k]=values[k].toLocaleUpperCase('vi-VN');if(values[k].length>300)bad('Vui lòng kiểm tra '+k+'.');}
 const year=v=>/^\d{4}$/.test(v)&&+v>=1900&&+v<=2100;
 if(advanced&&(!year(values.fromYear)||!year(values.toYear)||+values.toYear<+values.fromYear))bad('Năm học không hợp lệ.');
 if(raw.experiences.length<2)bad('Cần điền đầy đủ ít nhất 2 kinh nghiệm làm việc.');
 if(raw.experiences.length>30||raw.languages.length>30)bad('Số lượng kinh nghiệm hoặc ngoại ngữ không hợp lệ.');
 const month=v=>{const n=Number(String(v).match(/\d+/)?.[0]);return Number.isInteger(n)&&n>=1&&n<=12?n:0;};
 const experiences=raw.experiences.map((x,i)=>{const e={};const ongoing=i>=1&&x?.toYear==='Hiện tại';for(const [k,max] of [['fromMonth',20],['fromYear',4],['toMonth',20],['toYear',ongoing?20:4],['companyName',300],['positionAgo',300],['desPositionAgo',4000]])e[k]=field(x,k,max,!(ongoing&&k==='toMonth'));if(ongoing)e.toMonth='';for(const k of ['companyName','positionAgo']){e[k]=e[k].toLocaleUpperCase('vi-VN');if(e[k].length>300)bad('Vui lòng kiểm tra '+k+'.');}if(descriptionLength(e.desPositionAgo)<100)bad('Kinh nghiệm '+(i+1)+': mô tả công việc cần ít nhất 100 ký tự.');const today=new Date(Date.now()+7*3600000),end=ongoing?today.getUTCFullYear()*12+today.getUTCMonth()+1:+e.toYear*12+month(e.toMonth);if(!month(e.fromMonth)||!year(e.fromYear)||(!ongoing&&(!month(e.toMonth)||!year(e.toYear)))||+e.fromYear*12+month(e.fromMonth)>end)bad('Thời gian kinh nghiệm không hợp lệ.');return e;});
 const languages=raw.languages.map(v=>field({v},'v',100,true));
 const avatar=field(raw,'avatar',1600000,true);if(!/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(avatar)||!avatar.startsWith('data:image/jpeg;base64,/9j/'))bad('Ảnh chân dung JPG không hợp lệ.');
 const result={values,experiences,languages,avatar};const original=originalPhoto(raw.originalPortrait,bad);if(original)result.originalPortrait=original;if(new TextEncoder().encode(JSON.stringify(result)).length>MAX_MODEL)bad('Dữ liệu CV quá lớn.');return result;
}
