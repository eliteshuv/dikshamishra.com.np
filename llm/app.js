const $=id=>document.getElementById(id);
const API="https://drivevault-llm.cinemawatch.workers.dev/s/";
const icons={
 side:'M3 4h18v16H3zM9 4v16',edit:'M13 5H5v15h15v-8M11 14l3-1 8-8-3-3-8 8z',
 close:'M6 6l12 12M18 6 6 18',down:'M6 9l6 6 6-6',plus:'M5 12h14M12 5v14',
 sun:'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0',
 tune:'M4 7h8m4 0h4M4 17h4m4 0h8M12 5h4v4h-4zM8 15h4v4H8z',
 up:'M12 19V5M5 12l7-7 7 7',stop:'M6 6h12v12H6z',code:'M7 6l-6 6 6 6m10-12 6 6-6 6M14 4l-4 16',
 plan:'M4 6l2 2 3-4M12 6h8M4 16l2 2 3-4M12 16h8'
};
document.querySelectorAll("[data-icon]").forEach(el=>{
 el.insertAdjacentHTML("afterbegin",'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+icons[el.dataset.icon]+'"/></svg>');
 if(el.title)el.setAttribute("aria-label",el.title);
});
const modes={Chat:"Answer directly and accurately.",Code:"Work as a software engineer. Include complete runnable code in fenced code blocks with a language, and explain how to test it. Never claim to have run tools.",Plan:"Organize the task into practical steps. Identify assumptions, risks and checks.",Write:"Write clear, vivid prose tailored to the audience."};
let token="",role="",expiry=0,cards=[],threads=[],chat,selected="",mode="Chat",busy=false,controller,attachment,toastTimer,extension;
const guest=()=>role==="guest";
const escapeHTML=s=>s.replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;");
function node(tag,text,cls){
 const el=document.createElement(tag);if(text!=null)el.textContent=text;if(cls)el.className=cls;return el;
}
function button(title,fn,cls){
 const el=node("button",title,cls);el.type="button";el.onclick=fn;return el;
}
function notify(msg){
 const el=$("notice");el.textContent=msg;el.hidden=false;clearTimeout(toastTimer);
 toastTimer=setTimeout(()=>el.hidden=true,5500);
}
function logout(){controller?.abort();location.reload()}
async function api(path,data={},stream=false){
 const r=await fetch(API+path,{method:"POST",headers:{"Content-Type":"application/json","X-Access-Token":token},body:JSON.stringify(data),signal:stream?controller.signal:AbortSignal.timeout(18000)});
 if(r.status===401&&token){logout();throw Error("Session expired")}
 if(stream&&r.ok)return r;
 const result=await r.json().catch(()=>({error:"Service unavailable. Please retry."}));
 if(!r.ok||result.error)throw Error(result.error||"Request failed");
 return result;
}
function device(){
 const read=()=>document.cookie.split("; ").find(x=>x.startsWith("sx_trial="))?.slice(9);
 if(!read())document.cookie="sx_trial="+crypto.randomUUID()+"; Path=/; Max-Age=34560000; SameSite=Strict; Secure";
 return read();
}
$("profile").onchange=()=>{
 const trial=$("profile").value==="guest";
 $("passwordBlock").hidden=trial;$("password").required=!trial;$("trialNote").hidden=!trial;
 $("loginError").textContent="";$("enter").textContent=trial?"Start 5 minutes":"Continue";
};
$("login").onsubmit=async e=>{
 e.preventDefault();$("enter").disabled=true;$("loginError").textContent="";
 const who=$("profile").value;
 try{
   const login=await api("login",{role:who,password:who==="guest"?"":$("password").value,device:who==="guest"?device():undefined});
   token=login.token;role=login.role;expiry=Date.now()+login.ttl;$("password").value="";
   $("gate").hidden=true;$("app").hidden=false;
   $("identity").textContent=role==="admin"?"Admin":guest()?"Guest":"Profile "+role.at(-1);
   $("avatar").textContent=role==="admin"?"A":guest()?"G":"P"+role.at(-1);
   $("nocaBtn").hidden=role!=="admin";
   $("privacy").textContent=(guest()?"Temporary chat. ":"History saves to this profile. ")+"AI Horde volunteers receive the active conversation and any attached text. Model availability varies.";
   $("timer").hidden=!guest();
   function tick(){
     const sec=Math.max(0,Math.ceil((expiry-Date.now())/1000));
     if(!sec)return logout();
     if(guest())$("timer").textContent=Math.floor(sec/60)+":"+String(sec%60).padStart(2,"0");
   }
   tick();setInterval(tick,1000);newChat();refresh();
   setInterval(()=>{if(!document.hidden&&!busy)refresh()},45000);
   if(!guest())try{threads=(await api("list")).threads;historyUI()}catch(err){notify(err.message)}
 }catch(err){$("loginError").textContent=err.message}
 finally{$("enter").disabled=false}
};
function side(open){
 $("sidebar").hidden=!open;$("shade").hidden=!open;
 $("toggleSide").setAttribute("aria-expanded",String(open));
}
$("toggleSide").onclick=()=>side($("sidebar").hidden);
$("shade").onclick=$("closeSide").onclick=()=>side(false);
$("logout").onclick=$("avatar").onclick=$("switch").onclick=()=>{
 if(confirm(guest()?"Leave this guest session? The timer will keep running.":"Sign out of this profile?"))logout();
};
$("theme").onclick=()=>document.documentElement.classList.toggle("light");
$("settings").onclick=()=>$("prefs").showModal();
document.querySelectorAll("[data-close]").forEach(b=>b.onclick=()=>b.closest("dialog").close());
function choice(parent,title,desc,on,fn,disabled=false){
 const el=button("",fn,"choice"+(on?" selected":""));
 const label=node("span",title);label.append(node("small",desc));el.append(label);el.disabled=disabled;parent.append(el);
}
function modelUI(){
 $("modelName").textContent=cards.find(m=>m.id===selected)?.name||"Choose model";
 $("choices").replaceChildren();
 for(const m of cards)choice($("choices"),m.name,m.detail+(m.workers?"":" · Offline"),selected===m.id,()=>{
   selected=m.id;modelUI();$("models").close();
 },!m.workers||busy);
 if(!cards.length)$("choices").append(node("p","No workers available. Check again shortly."));
}
async function refresh(){
 try{
   cards=(await api("models")).models;
   if(!selected)selected=cards.find(m=>m.workers)?.id||"";
   modelUI();
 }catch(err){notify(err.message)}
}
$("modelBtn").onclick=()=>{modelUI();$("models").showModal();refresh()};
function setMode(m){mode=m;$("mode").textContent=m;$("modes").close()}
$("mode").onclick=()=>{
 $("modeList").replaceChildren();
 for(const [m,d] of Object.entries(modes))choice($("modeList"),m,d,mode===m,()=>setMode(m));
 $("modes").showModal();
};
function historyUI(){
 const parent=$("threads");parent.replaceChildren();
 if(guest()){parent.append(node("small","Guest chats are temporary."));return}
 for(const t of threads.filter(t=>t.title.toLowerCase().includes($("search").value.toLowerCase()))){
   const row=node("div",null,"thread"+(chat?.id===t.id?" on":""));
   row.append(button(t.title,async()=>{
     if(busy)return notify("Stop the current reply first.");
     try{
       const {thread}=await api("load",{id:t.id});
       if(!thread)return notify("Chat no longer available.");
       chat=thread;selected=thread.model;modelUI();render();historyUI();clearInput();
       if(matchMedia("(max-width:760px)").matches)side(false);
     }catch(err){notify(err.message)}
   }));
   const del=button("×",async()=>{
     if(busy||!confirm("Delete this chat from your cloud history?"))return;
     try{threads=(await api("delete",{id:t.id})).threads;if(chat.id===t.id)newChat();historyUI()}catch(err){notify(err.message)}
   });del.title="Delete chat";row.append(del);parent.append(row);
 }
 if(!parent.children.length)parent.append(node("small","No conversations here yet."));
}
$("search").oninput=historyUI;
async function save(){
 if(guest())return;
 try{threads=(await api("save",{id:chat.id,messages:chat.messages,model:selected})).threads;historyUI()}
 catch(err){notify("Could not save. "+err.message)}
}
function clearInput(){
 $("prompt").value="";$("prompt").style.height="";attachment=null;$("files").replaceChildren();
}
function newChat(){
 if(busy)return notify("Stop the current reply first.");
 chat={id:crypto.randomUUID(),messages:[]};clearInput();render();historyUI();
 if(matchMedia("(max-width:760px)").matches)side(false);
}
$("new").onclick=newChat;
function download(name,text){
 const a=node("a");a.href=URL.createObjectURL(new Blob([text],{type:"text/plain"}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);
}
$("download").onclick=()=>download("Sentrinyx.md",chat.messages.map(m=>"## "+m.role+"\n\n"+m.content).join("\n\n"));
function attach(name,text){
 if(text.length>30000)return notify("Choose a text file under 30,000 characters.");
 attachment={name,text};
 $("files").replaceChildren(button(name+"  ×",()=>{attachment=null;$("files").replaceChildren()}));
}
$("attach").onclick=()=>$("file").click();
$("file").onchange=async()=>{
 const f=$("file").files[0];$("file").value="";
 if(!f)return;
 if(f.size>90000)return notify("Choose a smaller source file.");
 const text=await f.text();
 if(text.includes("\0"))return notify("Text files only.");
 attach(f.name,text);
};
function editor(code,lang){
 extension=({javascript:"js",typescript:"ts",python:"py"})[lang]||lang||"txt";
 $("source").value=code;$("preview").hidden=true;$("source").hidden=false;
 $("previewBtn").textContent="Preview HTML";$("previewBtn").hidden=extension!=="html";
 $("editor").showModal();
}
$("previewBtn").onclick=()=>{
 const show=$("preview").hidden;
 $("preview").hidden=!show;$("source").hidden=show;$("previewBtn").textContent=show?"Edit":"Preview HTML";
 $("preview").srcdoc=show?'<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; img-src data:">'+$("source").value:"";
};
$("saveCode").onclick=()=>download("Sentrinyx."+extension,$("source").value);
$("useCode").onclick=()=>{attach("edited."+extension,$("source").value);$("editor").close();setMode("Code")};
async function copy(text){
 try{await navigator.clipboard.writeText(text);notify("Copied")}catch{notify("Unable to copy. Select the text manually.")}
}

function renderText(parent,raw){
 const pieces=raw.split(/\x60\x60\x60/);
 pieces.forEach((piece,i)=>{
   if(!piece)return;
   if(i%2){
     const match=piece.match(/^([\w+-]{0,24})\r?\n/);
     const lang=match?.[1]||"",code=piece.slice(match?.[0].length||0).replace(/\n$/,"");
     const box=node("div",null,"block"),head=node("div",null,"bar");
     head.append(node("span",lang||"Code"),node("span",null,"space"),button("Edit",()=>editor(code,lang)),button("Copy",()=>copy(code)));
     box.append(head,node("pre",code));parent.append(box);return;
   }
   for(const block of piece.trim().split(/\n{2,}/)){
     if(!block)continue;
     const tag=/^#{1,4} /.test(block)?"h3":"p";
     const el=node(tag);
     el.innerHTML=escapeHTML(block.replace(/^#{1,4} /,"")).replace(/\x60([^\x60\n]+)\x60/g,"<code>$1</code>").replace(/\*\*([^*\n]+)\*\*/g,"<strong>$1</strong>").replace(/^- /gm,"• ").replace(/\n/g,"<br>");
     parent.append(el);
   }
 });
}
function bottom(){$("scroll").scrollTop=$("scroll").scrollHeight}
function render(){
 document.querySelector("main").classList.toggle("started",!!chat.messages.length);
 $("messages").replaceChildren();
 for(const m of chat.messages){
   const item=node("article",null,m.role);
   if(m.role==="user")item.textContent=m.content;
   else{
     renderText(item,m.content);
     const foot=node("footer",m.name||"Sentrinyx");
     foot.append(button("Copy",()=>copy(m.content)));item.append(foot);
   }
   $("messages").append(item);
 }
 bottom();
}
$("prompt").oninput=()=>{const p=$("prompt");p.style.height="auto";p.style.height=p.scrollHeight+"px"};
$("prompt").onkeydown=e=>{if(e.key==="Enter"&&!e.shiftKey&&!e.isComposing){e.preventDefault();if(!busy)$("composer").requestSubmit()}};
document.querySelectorAll("[data-start]").forEach(b=>b.onclick=()=>{
 setMode(b.textContent.includes("code")?"Code":b.textContent.includes("Plan")?"Plan":"Write");
 $("prompt").value=b.dataset.start;$("prompt").focus();
});
$("stop").onclick=()=>controller?.abort();
async function answer(card){
 busy=true;controller=new AbortController();$("stop").hidden=false;$("send").hidden=true;$("modelBtn").disabled=true;
 const pending=node("article","Waiting for "+card.name+"…","waiting");$("messages").append(pending);bottom();
 let content="",ended=false;
 try{
   const messages=[{role:"system",content:modes[mode]+"\n"+$("instruction").value},...chat.messages.map(({role,content})=>({role,content}))];
   const r=await api("chat",{messages,model:card.id,max_tokens:+$("tokens").value},true);
   const reader=r.body.pipeThrough(new TextDecoderStream()).getReader();
   let buf="";
   while(true){
     const {value,done}=await reader.read();
     buf+=value||"";
     const lines=buf.split("\n");buf=done?"":lines.pop();
     for(const line of lines){
       const queue=line.match(/^: horde queue_position=(\d+)/);
       if(queue&&!content)pending.textContent="Waiting for "+card.name+" · Queue position "+queue[1];
       if(!line.startsWith("data:"))continue;
       const data=line.slice(5).trim();if(!data)continue;
       if(data==="[DONE]"){ended=true;continue}
       const event=JSON.parse(data);
       if(event.error)throw Error(event.error.message||"Generation failed");
       const choice=event.choices?.[0];
       if(choice?.finish_reason)ended=true;
       if(choice?.finish_reason==="length")notify("Reply reached the model’s free token limit.");
       content+=choice?.delta?.content||"";
     }
     if(content){
       const sc=$("scroll"),near=sc.scrollHeight-sc.clientHeight-sc.scrollTop<120;
       pending.textContent=content;pending.style.whiteSpace="pre-wrap";if(near)bottom();
     }
     if(done)break;
   }
   if(!content.trim())throw Error("No reply received. Retry or choose another model.");
   if(!ended)notify("Connection interrupted. This reply may be incomplete.");
 }catch(err){
   notify(err.name==="AbortError"?"Stopped":err.message);
 }finally{
   if(content.trim())chat.messages.push({role:"assistant",content,name:card.name});
   render();
   if(!content.trim()){
     const retry=button("Retry",()=>{if(!busy)submit(true)},"outline");$("messages").append(retry);bottom();
   }
   $("stop").hidden=true;$("send").hidden=false;
   await save();busy=false;controller=null;$("modelBtn").disabled=false;
 }
}
async function submit(retry=false){
 if(busy)return;
 const card=cards.find(m=>m.id===selected&&m.workers);
 if(!card){$("modelBtn").click();return}
 if(!retry){
   let text=$("prompt").value.trim();
   if(attachment)text+="\n\nFile: "+attachment.name+"\n"+attachment.text;
   if(!text)return;
   if(JSON.stringify(chat.messages).length+text.length>44500)return notify("Start a new chat or shorten your message.");
   chat.messages.push({role:"user",content:text});clearInput();render();
 }
 await answer(card);
}
$("composer").onsubmit=e=>{e.preventDefault();submit()};
async function agentStatus(){
 $("runTask").disabled=true;
 try{
   const {online,job}=await api("noca/status");
   $("agentStatus").textContent=online?"Isolated cloud desktop connected":"Offline. Requires a cloud NOCA sandbox and a separate desktop target.";
   $("runTask").disabled=!online||["queued","running"].includes(job?.status);
   $("result").textContent=job?[job.status,job.query,job.output].filter(Boolean).join("\n\n"):"";
 }catch(err){$("agentStatus").textContent=err.message}
}
$("nocaBtn").onclick=()=>{$("prefs").close();$("noca").showModal();agentStatus()};
$("refreshAgent").onclick=agentStatus;
$("runTask").onclick=async()=>{
 const query=$("task").value.trim();if(!query||!confirm("Run this task on the isolated cloud desktop?\n\n"+query))return;
 $("runTask").disabled=true;
 try{await api("noca/start",{query});$("task").value="";agentStatus()}
 catch(err){$("agentStatus").textContent=err.message}
};

