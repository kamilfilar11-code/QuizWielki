const socket=io();
const $=id=>document.getElementById(id);
let role=null, roomState=null, answered=false, drawing=false, ctx=null, last=null;
const speak=(text)=>{try{if("speechSynthesis" in window){speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(text);u.lang="pl-PL";u.rate=1; speechSynthesis.speak(u);}}catch(e){}};
$("hostBtn").onclick=()=>socket.emit("createRoom",{},res=>{if(res.ok){role="host";$("home").classList.add("hidden");$("game").classList.remove("hidden");}});
$("joinBtn").onclick=()=>socket.emit("joinRoom",{code:$("code").value,name:$("name").value},res=>{if(!res.ok)alert(res.error);else{role="player";$("home").classList.add("hidden");$("game").classList.remove("hidden");}});
socket.on("state",s=>{roomState=s;render(s);});
socket.on("answerResult",r=>{answered=true;showNotice(r.correct?`Dobrze! +${r.points} pkt`:`Tym razem nie. +${r.points} pkt`);});
socket.on("drawingUpdate",d=>{if(role==="host"||!d)return;drawRemote(d);});
function showNotice(t){$("content").innerHTML=`<div class="notice">${t}</div>`;}
function render(s){
 $("roundName").textContent=s.round?.title||"Lobby";$("timer").textContent=s.phase==="question"?`⏱ ${s.timeLeft}s`:"";$("message").textContent=s.phase==="lobby"?"Czekamy na uczestników":s.phase==="score"?"Wyniki konkurencji":s.phase==="finished"?"🏆 WIELKI ZWYCIĘZCA":s.message||"";
 $("roomCode").textContent=role==="host"?`KOD: ${s.code}`:"";
 $("players").innerHTML=s.players.map((p,i)=>`<div class="player">${p.name} · ${p.score} pkt ${p.online?"":"(offline)"}</div>`).join("");
 const c=$("content"),h=$("hostControls"); c.innerHTML="";h.innerHTML="";
 if(s.phase==="lobby"){
   c.innerHTML=`<p class="notice">Dołącz telefonami, wpisując kod <b>${s.code}</b>. Udostępnij adres tej strony graczom.</p><p>${s.players.length} uczestników</p>`;
   if(role==="host"){const b=document.createElement("button");b.textContent="ROZPOCZNIJ TELETURNIEJ";b.disabled=!s.players.length;b.onclick=()=>socket.emit("startGame");h.append(b);}
 } else if(s.phase==="question"&&s.question){
   const q=s.question;
   if(q.type==="choice"){c.innerHTML=`<h2>${q.text}</h2><div class="answers">${q.answers.map((a,i)=>`<button data-i="${i}">${"ABCD"[i]}. ${a}</button>`).join("")}</div>`;c.querySelectorAll("button").forEach(b=>b.onclick=()=>submit(Number(b.dataset.i)));}
   else if(q.type==="text"){c.innerHTML=`<h2>${q.text}</h2><input id="freeAnswer" placeholder="Wpisz odpowiedź"><button id="sendText">ZATWIERDŹ</button>`;$("sendText").onclick=()=>submit($("freeAnswer").value);}
   else if(q.type==="map"){c.innerHTML=`<h2>${q.text}</h2><div class="mapbox" id="mapbox"><button style="left:45%;top:40%" aria-label="Wskaż miejsce"></button></div><p class="small">Wersja demonstracyjna mapy – wybierz przybliżone miejsce.</p>`;$("mapbox").onclick=e=>{const r=e.currentTarget.getBoundingClientRect();submit({x:(e.clientX-r.left)/r.width*100,y:(e.clientY-r.top)/r.height*100});};}
   else if(q.type==="draw"){c.innerHTML=`<h2>${q.text}</h2><canvas class="drawpad" id="pad" width="650" height="300"></canvas><p class="small">Rysunek jest widoczny na telewizorze. Wersja demonstracyjna.</p>`;setupPad();}
 } else if(s.phase==="score"){c.innerHTML=`<div class="scoreboard">${[...s.players].sort((a,b)=>b.score-a.score).map((p,i)=>`<div><b>${i+1}. ${p.name}</b><span>${p.score} pkt</span></div>`).join("")}</div>`;if(role==="host"){const b=document.createElement("button");b.textContent="DALEJ";b.onclick=()=>socket.emit("nextRound");h.append(b);}}
 else if(s.phase==="finished"){c.innerHTML=`<h1>🏆 ${[...s.players].sort((a,b)=>b.score-a.score)[0]?.name||"Zwycięzca"}!</h1><div class="scoreboard">${[...s.players].sort((a,b)=>b.score-a.score).map((p,i)=>`<div><b>${i+1}. ${p.name}</b><span>${p.score} pkt</span></div>`).join("")}</div>`;}
}
function submit(value){if(answered)return;answered=true;socket.emit("answer",{value});}
function setupPad(){const can=$("pad");if(!can)return;const x=can.getContext("2d");x.lineWidth=5;x.lineCap="round";x.strokeStyle="#202040";can.onpointerdown=e=>{drawing=true;const r=can.getBoundingClientRect();last=[(e.clientX-r.left)*can.width/r.width,(e.clientY-r.top)*can.height/r.height];can.setPointerCapture(e.pointerId);};can.onpointermove=e=>{if(!drawing)return;const r=can.getBoundingClientRect(),p=[(e.clientX-r.left)*can.width/r.width,(e.clientY-r.top)*can.height/r.height];x.beginPath();x.moveTo(...last);x.lineTo(...p);x.stroke();last=p;};can.onpointerup=()=>drawing=false;}
function drawRemote(data){}
socket.on("state",s=>{if(s.phase==="question"&&s.questionIndex===0&&s.question?.text)speak(s.round.title+". "+s.question.text);if(s.phase==="score")speak("Koniec konkurencji. Sprawdźcie wyniki.");if(s.phase==="finished")speak("Mamy zwycięzcę Wielkiego Teleturnieju!");answered=false;});
