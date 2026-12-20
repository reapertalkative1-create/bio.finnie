/* Original PNG extracted losslessly from the supplied Tet SVG. */
export const TET_URL='/assets/template/tet-original-24f6d085.png';
export const TET_SHA256='24f6d0853cccc3f4d95bbe1b7e6c0e776c1a3abd1fb03de1a17c8fe67829e576';
const SIZE=5433255,etag='"'+TET_SHA256+'"';
export async function tetAsset(req,env){
 const headers={'Content-Type':'image/png','Cache-Control':'public, max-age=31536000, immutable','ETag':etag,'X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin'};
 if(req.headers.get('If-None-Match')===etag)return new Response(null,{status:304,headers});
 if(req.method==='HEAD')return new Response(null,{headers:{...headers,'Content-Length':String(SIZE)}});
 const chunks=await Promise.all(Array.from({length:16},async(_,i)=>{
  const url=new URL('/assets/template/tet/part-'+String(i).padStart(2,'0')+'.bin',req.url);
  const r=await env.ASSETS.fetch(new Request(url));
  if(!r.ok)throw Error('Missing Tet asset part '+i);
  const bytes=await r.arrayBuffer();if(bytes.byteLength!==(i===15?33255:360000))throw Error('Invalid Tet asset part '+i);
  return bytes;
 }));
 const png=new Uint8Array(SIZE);let offset=0;for(const part of chunks){png.set(new Uint8Array(part),offset);offset+=part.byteLength;}
 const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',png)),b=>b.toString(16).padStart(2,'0')).join('');
 if(digest!==TET_SHA256)throw Error('Tet asset checksum mismatch');
 return new Response(png,{headers:{...headers,'Content-Length':String(SIZE)}});
}
