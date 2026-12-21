// Read/reply to existing dialogs only. No session, access hash or contact book is returned.
const fail=(status,message)=>Object.assign(Error(message),{status});
const keyOf=d=>String(d.id??'');
const validKey=k=>typeof k==='string'&&/^-?\d{1,24}$/.test(k);
const text=(s,n)=>typeof s==='string'?s.slice(0,n):'';
const stamp=v=>{const n=v instanceof Date?v.getTime():Number(v)*1000;return Number.isFinite(n)&&n>0?new Date(n).toISOString():null;};
function message(m){return {id:String(m.id),text:text(m.message??m.text,4096),out:!!m.out,date:stamp(m.date),media:!!m.media,sender:text(m.sender?.firstName||m.sender?.title,100)};}
function dialog(d){
 const kind=d.isUser?'user':d.isGroup?'group':'channel';
 return {id:keyOf(d),title:text(d.title||d.name,180)||'Cuộc trò chuyện',kind,canReply:kind!=='channel',unread:Math.max(0,Number(d.unreadCount)||0),last:d.message?message(d.message):null};
}
export function createTelegramChat(client){
 const list=async()=>Array.from(await client.getDialogs({limit:50,ignoreMigrated:true})).filter(d=>validKey(keyOf(d))&&d.entity);
 const find=async id=>{if(!validKey(id))throw fail(400,'Cuộc trò chuyện không hợp lệ.');const d=(await list()).find(d=>keyOf(d)===id);if(!d)throw fail(404,'Không tìm thấy cuộc trò chuyện trong 50 mục gần nhất.');return d;};
 return {
  async dialogs(){return {dialogs:(await list()).map(dialog)};},
  async messages(id){const d=await find(id),items=await client.getMessages(d.inputEntity||d.entity,{limit:40});return {dialog:dialog(d),messages:Array.from(items).filter(m=>m.id!=null).map(message).reverse()};},
  async reply(id,value){if(typeof value!=='string'||!value.trim()||value.length>4096)throw fail(400,'Tin nhắn phải từ 1 đến 4096 ký tự.');const d=await find(id);if(!dialog(d).canReply)throw fail(403,'Kênh chỉ được xem trong FINNIE.');const m=await client.sendMessage(d.inputEntity||d.entity,{message:value.trim(),parseMode:null,linkPreview:false});if(!m?.id)throw fail(503,'Chưa xác định đã gửi. Kiểm tra lịch sử trước khi gửi lại.');return {message:message(m)};}
 };
}
