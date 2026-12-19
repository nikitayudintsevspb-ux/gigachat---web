(function(){
var API_URL = "https://purple-art-f14c.nikita-yudintsev-spb.workers.dev";
var KEY="gigachat_web_chats_v1",chats=[],currentId=null,busy=false;
var msg=document.getElementById("messages"),input=document.getElementById("messageInput"),form=document.getElementById("messageForm"),sendBtn=document.getElementById("sendButton"),status=document.getElementById("status"),panel=document.getElementById("historyPanel"),list=document.getElementById("chatList");
function id(){return String(new Date().getTime())+String(Math.floor(Math.random()*9999))}
function save(){try{localStorage.setItem(KEY,JSON.stringify(chats))}catch(e){setStatus("Не удалось сохранить историю")}}
function current(){for(var i=0;i<chats.length;i++)if(chats[i].id===currentId)return chats[i];return null}
function setStatus(s){status.textContent=s||""}
function esc(s){return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;")}
function create(){var c={id:id(),title:"Новый диалог",messages:[]};chats.unshift(c);currentId=c.id;save();render();panel.className="";}
function render(){var c=current(),h="",i;if(!c||!c.messages.length){msg.innerHTML='<section class="welcome"><i>G</i><h1>Привет!</h1><p>Я GigaChat. Чем могу помочь?</p></section>'}else{for(i=0;i<c.messages.length;i++)h+='<div class="message '+(c.messages[i].role==="user"?"user":"assistant")+'">'+esc(c.messages[i].content).replace(/\n/g,"<br>")+'</div>';msg.innerHTML=h;window.setTimeout(function(){window.scrollTo(0,document.body.scrollHeight)},0)}h="";for(i=0;i<chats.length;i++)h+='<button class="chat-item" data-id="'+chats[i].id+'">'+esc(chats[i].title)+'</button>';list.innerHTML=h}
function busySet(v){busy=v;sendBtn.disabled=v;input.disabled=v}
function send(text){var c=current();if(!c||busy||!text.replace(/\s/g,""))return;c.messages.push({role:"user",content:text});if(c.title==="Новый диалог")c.title=text.substring(0,30);save();render();input.value="";busySet(true);setStatus("GigaChat печатает…");var xhr=new XMLHttpRequest();xhr.open("POST",API_URL+"/chat",true);xhr.setRequestHeader("Content-Type","application/json");xhr.timeout=70000;xhr.onreadystatechange=function(){if(xhr.readyState!==4)return;busySet(false);if(xhr.status>=200&&xhr.status<300){try{var d=JSON.parse(xhr.responseText);if(!d.reply)throw new Error();c.messages.push({role:"assistant",content:d.reply});save();render();setStatus("")}catch(e){setStatus("Ошибка чтения ответа")}}else{var m="Ошибка соединения: "+xhr.status;try{m=JSON.parse(xhr.responseText).error||m}catch(e){}setStatus(m)}};xhr.ontimeout=function(){busySet(false);setStatus("Истекло время ожидания")};xhr.onerror=function(){busySet(false);setStatus("Не удалось подключиться к Worker")};xhr.send(JSON.stringify({messages:c.messages.slice(-20)}))}
form.onsubmit=function(e){e.preventDefault();send(input.value);return false};
document.getElementById("newChatButton").onclick=create;
document.getElementById("menuButton").onclick=function(){panel.className=panel.className.indexOf("open")>=0?"":"open"};
document.getElementById("clearHistoryButton").onclick=function(){if(confirm("Удалить всю историю на этом устройстве?")){chats=[];create()}};
list.onclick=function(e){var n=e.target||e.srcElement,chatId=n.getAttribute("data-id");if(chatId){currentId=chatId;render();panel.className=""}};
input.onkeydown=function(e){e=e||window.event;if(e.keyCode===13&&!e.shiftKey){e.preventDefault();send(input.value);return false}};
try{chats=JSON.parse(localStorage.getItem(KEY)||"[]")}catch(e){chats=[]}if(!chats.length)create();else{currentId=chats[0].id;render()}
}());