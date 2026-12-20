'use strict';(()=>{
 const $=id=>document.getElementById(id),val=id=>$(id).value;
 const login=$('loginForm'),recover=$('recoverForm'),address=$('recoverMailAddress'),details=$('recoverDetails'),status=$('recoverMailStatus');
 let sentTo='',pending=false;
 const post=(path,body)=>FinnieAPI.request(path,{method:'POST',body:JSON.stringify(body)});
 function clearDetails(){sentTo='';details.hidden=true;details.querySelectorAll('input').forEach(x=>{x.disabled=true;x.value='';});$('recoverError').textContent='';}
 function showDetails(){details.hidden=false;details.querySelectorAll('input').forEach(x=>x.disabled=false);$('recoverMailCode').focus();}
 function busy(value){pending=value;address.disabled=value;$('recoverSendMail').disabled=value;$('recoverSubmit').disabled=value;$('recoverBack').disabled=value;}
 clearDetails();
 address.addEventListener('input',()=>{clearDetails();status.textContent='';});
 $('recoverSendMail').onclick=async()=>{if(pending||!address.reportValidity())return;const email=address.value.trim().toLowerCase();busy(true);clearDetails();status.textContent='Đang gửi yêu cầu…';try{const r=await post('/api/security/email/request',{email});sentTo=email;status.textContent=r.message;showDetails();}catch(e){status.textContent=e.message;}finally{busy(false);}};
 login.addEventListener('submit',async e=>{e.preventDefault();const b=$('loginBtn'),out=$('error');b.disabled=true;out.textContent='';try{const data=await post('/api/login',{user:val('user').trim(),password:val('password'),code:val('loginOtp')});if(data.requires2FA){$('loginOtpRow').hidden=false;$('loginOtp').required=true;$('loginOtp').focus();return;}location.assign(data.role==='admin'?'/admin':'/cv');}catch(e){out.textContent=location.protocol==='file:'||e instanceof TypeError?'Không kết nối được máy chủ. Kiểm tra kết nối hoặc liên hệ quản trị viên.':e.message;}finally{b.disabled=false;}});
 $('recoverOpen').onclick=()=>{login.hidden=true;$('recoverOpen').hidden=true;recover.hidden=false;recover.reset();clearDetails();status.textContent='';$('password').value='';address.focus();};
 $('recoverBack').onclick=()=>{if(pending)return;recover.reset();clearDetails();status.textContent='';recover.hidden=true;login.hidden=false;$('recoverOpen').hidden=false;};
 recover.onsubmit=async e=>{e.preventDefault();if(pending)return;if(!sentTo||sentTo!==address.value.trim().toLowerCase()){await $('recoverSendMail').onclick();return;}const out=$('recoverError');out.textContent='';if(val('recoverPassword')!==val('recoverConfirm')){out.textContent='Mật khẩu xác nhận không khớp.';return;}busy(true);try{const r=await post('/api/security/email/reset',{email:sentTo,emailCode:val('recoverMailCode'),newPassword:val('recoverPassword')});busy(false);$('user').value=r.username||$('user').value;$('recoverBack').click();$('loginOtpRow').hidden=true;$('loginOtp').required=false;$('loginOtp').value='';$('error').textContent='Đã đặt lại mật khẩu. Vui lòng đăng nhập.';$('password').focus();}catch(e){out.textContent=e.message;}finally{busy(false);}};
})();
