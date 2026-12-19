(function(){
"use strict";
var API_URL="https://gigachat-proxy-urh9.onrender.com";
var KEY="gigachat_web_chats_v1",chats=[],currentId=null,busy=false,answerMode="brief";
var msg=document.getElementById("messages"),input=document.getElementById("messageInput"),form=document.getElementById("messageForm"),sendBtn=document.getElementById("sendButton"),status=document.getElementById("status"),panel=document.getElementById("historyPanel"),list=document.getElementById("chatList");
function id(){return String(new Date().getTime())+String(Math.floor(Math.random()*9999))}
function save(){try{localStorage.setItem(KEY,JSON.stringify(chats))}catch(e){setStatus("Не удалось сохранить историю")}}
function current(){for(var i=0;i<chats.length;i++)if(chats[i].id===currentId)return chats[i];return null}
function setStatus(s){status.textContent=s||""}
function esc(s){return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;")}
function cleanText(value){
 var s=String(value==null?"":value);
 s=s.replace(/\\\[|\\\]|\\\(|\\\)|\$\$?/g,"");
 s=s.replace(/\\times\b/g,"×").replace(/\\cdot\b/g,"·").replace(/\\div\b/g,"÷").replace(/\\pm\b/g,"±").replace(/\\leq?\b/g,"≤").replace(/\\geq?\b/g,"≥").replace(/\\neq\b/g,"≠").replace(/\\approx\b/g,"≈").replace(/\\infty\b/g,"∞").replace(/\\pi\b/g,"π").replace(/\\degree\b/g,"°");
 s=s.replace(/\\sqrt\s*\{([^{}]*)\}/g,"√($1)").replace(/\\frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g,"($1)/($2)");
 s=s.replace(/\\(?:left|right|displaystyle|textstyle|quad|qquad)\b/g," ").replace(/\\(?:mathrm|mathbf|mathit|text|operatorname)\s*\{([^{}]*)\}/g,"$1").replace(/\\(?:begin|end)\s*\{[^{}]*\}/g,"").replace(/\\[a-zA-Z]+/g,"");
 s=s.replace(/\*\*\*([\s\S]*?)\*\*\*/g,"$1").replace(/\*\*([\s\S]*?)\*\*/g,"$1").replace(/__([\s\S]*?)__/g,"$1").replace(/`{1,3}/g,"");
 s=s.replace(/^\s{0,3}#{1,6}\s+/gm,"").replace(/^\s*[-*_]{3,}\s*$/gm,"").replace(/\n{3,}/g,"\n\n");
 return s.trim();
}
function create(){var c={id:id(),title:"Новый диалог",messages:[]};chats.unshift(c);currentId=c.id;save();render();panel.className=""}
function render(){
 var c=current(),h="",i;
 if(!c||!c.messages.length){msg.innerHTML='<section class="welcome"><i>G</i><h1>Привет!</h1><p>Я GigaChat. Чем могу помочь?</p></section>'}
 else{for(i=0;i<c.messages.length;i++)h+='<div class="message '+(c.messages[i].role==="user"?"user":"assistant")+'">'+esc(cleanText(c.messages[i].content)).replace(/\n/g,"<br>")+'</div>';msg.innerHTML=h;window.setTimeout(function(){window.scrollTo(0,document.body.scrollHeight)},0)}
 h="";for(i=0;i<chats.length;i++)h+='<button class="chat-item" data-id="'+chats[i].id+'">'+esc(chats[i].title)+'</button>';list.innerHTML=h;
}
function busySet(v){busy=v;sendBtn.disabled=v;input.disabled=v}
function send(text){
 var c=current();if(!c||busy||!text.replace(/\s/g,""))return;
 c.messages.push({role:"user",content:text});if(c.title==="Новый диалог")c.title=text.substring(0,30);
 save();render();input.value="";busySet(true);setStatus("GigaChat печатает…");
 var xhr=new XMLHttpRequest();xhr.open("POST",API_URL+"/",true);xhr.setRequestHeader("Content-Type","application/json");xhr.timeout=70000;
 xhr.onreadystatechange=function(){if(xhr.readyState!==4)return;busySet(false);if(xhr.status>=200&&xhr.status<300){try{var d=JSON.parse(xhr.responseText);if(!d.reply)throw new Error();c.messages.push({role:"assistant",content:cleanText(d.reply)});save();render();setStatus("")}catch(e){setStatus("Ошибка чтения ответа")}}else{var m="Ошибка соединения: "+xhr.status;try{m=JSON.parse(xhr.responseText).error||m}catch(e){}setStatus(m)}};
 xhr.ontimeout=function(){busySet(false);setStatus("Истекло время ожидания")};xhr.onerror=function(){busySet(false);setStatus("Не удалось подключиться к GigaChat")};
 var requestMessages=c.messages.slice(-20);
 requestMessages.unshift({role:"system",content:"Отвечай обычным читаемым текстом без LaTeX и Markdown. Не используй звёздочки для выделения, знаки $ как разделители, обратные слеши и команды вроде \\times, \\frac, \\sqrt. В математике используй Unicode: ×, ÷, √, ², ½ и обычные дроби. "+(answerMode==="brief"?"Отвечай кратко, ясно и по существу.":"Перескажи тему понятными словами, последовательно и доступно. Не показывай скрытые внутренние рассуждения.")});
 xhr.send(JSON.stringify({messages:requestMessages}));
}
form.onsubmit=function(e){e.preventDefault();send(input.value);return false};
document.getElementById("newChatButton").onclick=create;
document.getElementById("briefMode").onclick=function(){answerMode="brief";document.getElementById("briefMode").className="mode active";document.getElementById("reasonMode").className="mode"};
document.getElementById("reasonMode").onclick=function(){answerMode="retell";document.getElementById("reasonMode").className="mode active";document.getElementById("briefMode").className="mode"};
document.getElementById("menuButton").onclick=function(){panel.className=panel.className.indexOf("open")>=0?"":"open"};
document.getElementById("clearHistoryButton").onclick=function(){if(confirm("Удалить всю историю на этом устройстве?")){chats=[];create()}};
list.onclick=function(e){var n=e.target||e.srcElement,chatId=n.getAttribute("data-id");if(chatId){currentId=chatId;render();panel.className=""}};
input.onkeydown=function(e){e=e||window.event;if(e.keyCode===13&&!e.shiftKey){e.preventDefault();send(input.value);return false}};
try{chats=JSON.parse(localStorage.getItem(KEY)||"[]")}catch(e){chats=[]}if(!chats.length)create();else{currentId=chats[0].id;render()}
}());