/* FINNIE Christmas: original 2048×2559 PNG embedded in the supplied SVG. */
export const CHRISTMAS_URL='/assets/template/christmas-original-527c35e5.png';
export const CHRISTMAS_SHA256='527c35e5c148ad17c1f6cfb373863eb95a709b4e9f3fdc98cccafc02d8d7cacc';
const SIZE=5276554,etag='"'+CHRISTMAS_SHA256+'"';
export async function christmasAsset(req,env){
 const headers={'Content-Type':'image/png','Cache-Control':'public, max-age=31536000, immutable','ETag':etag,'X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin'};
 if(req.headers.get('If-None-Match')===etag)return new Response(null,{status:304,headers});
 if(req.method==='HEAD')return new Response(null,{headers:{...headers,'Content-Length':String(SIZE)}});
 const chunks=await Promise.all(Array.from({length:15},async(_,i)=>{
  const url=new URL('/assets/template/christmas/part-'+String(i).padStart(2,'0')+'.bin',req.url);
  const r=await env.ASSETS.fetch(new Request(url));
  if(!r.ok)throw Error('Missing Christmas asset part '+i);
  const bytes=await r.arrayBuffer();if(bytes.byteLength!==(i===14?236554:360000))throw Error('Invalid Christmas asset part '+i);
  return bytes;
 }));
 const png=new Uint8Array(SIZE);let offset=0;for(const part of chunks){png.set(new Uint8Array(part),offset);offset+=part.byteLength;}
 const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',png)),b=>b.toString(16).padStart(2,'0')).join('');
 if(digest!==CHRISTMAS_SHA256)throw Error('Christmas asset checksum mismatch');
 return new Response(png,{headers:{...headers,'Content-Length':String(SIZE)}});
}
