import nodeCrypto from 'node:crypto';

// Some Workers runtimes enforce the same iteration limit in both native APIs.
// Preserve the exact UTF-8 bytes, binary salt, work factor and 32-byte result.
export async function fallbackPbkdf2(password,salt,iterations){
 try{
  return await new Promise((resolve,reject)=>{
   nodeCrypto.pbkdf2(password,salt,iterations,32,'sha256',(err,key)=>err?reject(err):resolve(key));
  });
 }catch(ex){
  if(ex.name!=='NotSupportedError'&&!/iteration counts above \d+ are not supported/i.test(ex.message))throw ex;
 }
 const {pbkdf2Async}=await import('@noble/hashes/pbkdf2.js');
 const {sha256}=await import('@noble/hashes/sha2.js');
 return pbkdf2Async(sha256,password,salt,{c:iterations,dkLen:32});
}
