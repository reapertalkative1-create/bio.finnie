 'use strict';(()=>{
 const $=id=>document.getElementById(id),d=$('securityDialog'),f=$('secChange'),api=FinnieAPI.request;
 let busy=false,ready=false;const error=$('secError'),save=$('secSave');
 function lock(v){busy=v;save.disabled=v||!ready;$('secClose').disabled=v;}
 function clear(){f.reset();$('secOtpRow').hidden=true;$('secCode').required=false;error.textContent='';ready=false;save.disabled=true;}
 $('securityNav').onclick=async()=>{if(busy||d.open)return;clear();$('secEmail').textContent='Đang tải…';d.showModal();lock(true);try{const a=await api('/api/security');$('secUsername').value=a.username;$('secEmail').textContent=a.email||'Chưa cấu hình';$('secOtpRow').hidden=!a.twoFactor;$('secCode').required=!!a.twoFactor;ready=true;}catch(e){error.textContent=e.message;}finally{lock(false);}};
 $('secClose').onclick=()=>{if(!busy)d.close();};d.addEventListener('cancel',e=>{if(busy)e.preventDefault();});d.addEventListener('close',clear);
 f.onsubmit=async e=>{e.preventDefault();if(busy||!ready)return;error.textContent='';if($('secNew').value!==$('secConfirm').value){error.textContent='Xác nhận mật khẩu chưa khớp.';return;}lock(true);try{await api('/api/security/change',{method:'POST',body:JSON.stringify({username:$('secUsername').value.trim(),currentPassword:$('secCurrent').value,newPassword:$('secNew').value,code:$('secCode').value})});location.assign('/login.html');}catch(e){error.textContent=e.message;}finally{lock(false);}};
})();
