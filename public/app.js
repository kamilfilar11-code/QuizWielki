const socket = io();
const $ = id => document.getElementById(id);
let role = null, roomState = null, answered = false, drawing = false, last = null, currentKey = "";
let canvas = null, ctx = null;
const speak = text => { try { if ("speechSynthesis" in window) { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.lang="pl-PL"; u.rate=1; speechSynthesis.speak(u); } } catch(e){} };

$("hostBtn").onclick = () => socket.emit("createRoom", {}, res => {
  if (res.ok) { role="host"; $("home").classList.add("hidden"); $("game").classList.remove("hidden"); }
});
$("joinBtn").onclick = () => {
  const code=$("code").value.trim().toUpperCase(), name=$("name").value.trim();
  if (!code || !name) return alert("Wpisz kod pokoju i pseudonim.");
  socket.emit("joinRoom",{code,name},res=>{
    if(!res.ok) alert(res.error);
    else { role="player"; $("home").classList.add("hidden"); $("game").classList.remove("hidden"); }
  });
};
$("code").addEventListener("input", e => e.target.value=e.target.value.toUpperCase().replace(/[^A-Z0-9]/g,""));
socket.on("connect",()=>{$("status").innerHTML="<i></i> Połączono";});
socket.on("disconnect",()=>{$("status").innerHTML="<i class='offline'></i> Ponowne łączenie…";});
socket.on("state",s=>{
  const previous=roomState; roomState=s;
  const key=`${s.phase}-${s.roundIndex}-${s.questionIndex}-${role}`;
  if (key!==currentKey) { currentKey=key; answered=!!s.answered; renderContent(s); }
  else if (role==="player" && s.answered) answered=true;
  updateChrome(s);
  if ((!previous || previous.phase!==s.phase) && s.phase==="score") speak("Koniec konkurencji. Czas na wyniki.");
  if ((!previous || previous.phase!=="finished") && s.phase==="finished") speak("Mamy zwycięzcę Wielkiego Teleturnieju!");
});
socket.on("answerResult",r=>{
  answered=true;
  const mapInfo = Number.isFinite(r.distanceKm) ? ` Odległość od celu: ${r.distanceKm.toFixed(1)} km.` : "";
  showNotice(r.message || (r.correct?`Dobrze! +${r.points} pkt`:`Tym razem nie. +${r.points} pkt`) + mapInfo,r.correct);
  if (canvas) canvas.classList.add("locked");
});
function updateChrome(s){
  const roundTitle=s.round?.title||"Lobby";
  const progress=s.phase==="question" && s.round?.count ? ` · ${s.questionIndex+1}/${s.round.count}` : "";
  $("roundName").textContent=roundTitle+progress;
  $("timer").textContent=s.phase==="question"?`00:${String(s.timeLeft).padStart(2,"0")}`:"";
  $("message").textContent=s.phase==="lobby"?"Czekamy na uczestników":s.phase==="score"?"WYNIKI KONKURENCJI":s.phase==="finished"?"🏆 WIELKI ZWYCIĘZCA":s.message||"";
  $("roomCode").textContent=role==="host"?`KOD DOŁĄCZENIA  ${s.code}`:"";
  $("playerCount").textContent=`${s.players.length}`;
  $("players").innerHTML=s.players.map(p=>`<div class="player-chip"><span class="player-dot"></span><b>${escapeHtml(p.name)}</b><strong>${p.score}</strong><small>pkt</small></div>`).join("");
}
function renderContent(s){
  const c=$("content"),h=$("hostControls"); c.innerHTML=""; h.innerHTML="";
  if(s.phase==="lobby"){
    c.innerHTML=`<div class="lobby-state"><div class="big-icon">✦</div><h2>Pokój gotowy!</h2><p>Wejdź na tej stronie na telefonie i wpisz kod widoczny na telewizorze.</p><div class="join-code">${s.code}</div><div class="subtle">${s.players.length} uczestników czeka na start</div></div>`;
    if(role==="host"){const b=button("ROZPOCZNIJ TELETURNIEJ","btn-primary");b.disabled=!s.players.length;b.onclick=()=>socket.emit("startGame");h.append(b);}
  } else if(s.phase==="question" && s.question){
    const q=s.question;
    if(role==="host" && q.type!=="draw"){
      c.innerHTML=`<div class="tv-prompt"><div class="eyebrow compact">PYTANIE DLA GRACZY</div><h2>${escapeHtml(q.text)}</h2><p>Odpowiedzi wpisują uczestnicy na swoich telefonach.</p><div class="waiting-pulse">OCZEKIWANIE NA ODPOWIEDZI <span>● ● ●</span></div></div>`;
    } else if(q.type==="choice"){
      c.innerHTML=`<div class="question-label">TWOJE ZADANIE</div><h2>${escapeHtml(q.text)}</h2><div class="answers">${q.answers.map((a,i)=>`<button class="answer-btn" data-i="${i}"><span>${"ABCD"[i]}</span>${escapeHtml(a)}</button>`).join("")}</div><div class="subtle">Wybierz jedną odpowiedź. Na wysłanie masz ograniczony czas.</div>`;
      c.querySelectorAll(".answer-btn").forEach(b=>b.onclick=()=>submit(Number(b.dataset.i)));
      if(s.answered) showNotice("Odpowiedź wysłana. Czekaj na kolejne pytanie.",true);
    } else if(q.type==="text"){
      c.innerHTML=`<div class="question-label">ZAGADKA DO ROZWIĄZANIA</div><h2>${escapeHtml(q.text)}</h2><div class="text-answer"><input id="freeAnswer" type="text" maxlength="80" placeholder="Wpisz swoją odpowiedź…" autocomplete="off"><button id="sendText" class="btn btn-primary">ZATWIERDŹ ODPOWIEDŹ</button></div><div class="subtle">Twoja odpowiedź jest prywatna — nie wyświetlamy jej na telewizorze.</div>`;
      const input=$("freeAnswer"), send=$("sendText");
      send.onclick=()=>{const v=input.value.trim();if(!v)return showNotice("Najpierw wpisz odpowiedź.",false);submit(v);};
      input.addEventListener("keydown",e=>{if(e.key==="Enter")send.click();});
      if(s.answered){input.disabled=true;send.disabled=true;showNotice("Odpowiedź wysłana. Czekaj na wynik.",true);}
      else input.focus({preventScroll:true});
    } else if(q.type==="map"){
      c.innerHTML=`<div class="question-label">ZNAJDŹ MIEJSCE NA MAPIE POLSKI</div><h2>${escapeHtml(q.text)}</h2><div id="realMap" class="real-map"></div><div class="subtle">Dotknij mapy, aby wskazać punkt. Odległość zostanie policzona na podstawie współrzędnych geograficznych.</div>`;
      if(window.L){
        const map=L.map("realMap").setView([52.1,19.4],6);
        L.tileLayer("https://{s}.basemaps.cartocdn.com/light_nolabels/{z}/{x}/{y}{r}.png",{maxZoom:18,attribution:"© OpenStreetMap © CARTO"}).addTo(map);
        let marker=null;
        map.on("click",e=>{
          if(answered)return;
          if(marker)map.removeLayer(marker);
          marker=L.marker(e.latlng).addTo(map);
          const btn=$("confirmMap"); if(btn)btn.disabled=false;
          window.pendingMapPoint={lat:e.latlng.lat,lon:e.latlng.lng};
        });
        const controls=document.createElement("button");
        controls.id="confirmMap";controls.className="btn btn-primary map-confirm";controls.textContent="ZATWIERDŹ PUNKT";controls.disabled=true;
        controls.onclick=()=>{if(window.pendingMapPoint)submit(window.pendingMapPoint);};
        c.append(controls);
        setTimeout(()=>map.invalidateSize(),120);
      } else {
        c.innerHTML+=`<p class="feedback bad">Nie udało się załadować mapy. Sprawdź połączenie z internetem.</p>`;
      }
      if(s.answered)showNotice("Miejsce wysłane. Czekaj na wynik.",true);
    } else if(q.type==="draw"){
      if(role==="host"){
        c.innerHTML=`<div class="drawing-tv"><div class="big-icon">✎</div><h2>Wszyscy rysują!</h2><p>Uczestnicy tworzą swoje prace na telefonach.</p><div class="privacy-lock">🔒 RYSUNKI UKRYTE DO KOŃCA RUNDY</div><div class="waiting-pulse">TRWA KONKURENCJA <span>● ● ●</span></div></div>`;
      } else {
        c.innerHTML=`<div class="question-label">TWOJE HASŁO DO NARYSOWANIA</div><h2>${escapeHtml(q.text)}</h2><div class="canvas-wrap"><canvas id="pad" width="900" height="520"></canvas></div><div class="draw-tools"><button id="clearPad" class="btn btn-ghost">WYCZYŚĆ</button><button id="saveDrawing" class="btn btn-primary">ZAPISZ RYSUNEK</button></div><div class="subtle">Rysunek zapisze się prywatnie. Wszyscy zobaczą prace dopiero po zakończeniu konkurencji.</div>`;
        setupPad();
        if(q.submitted){answered=true;showNotice("Rysunek zapisany! Poczekaj na koniec rundy.",true);lockPad();}
      }
    }
  } else if(s.phase==="score"){
    const sorted=[...s.players].sort((a,b)=>b.score-a.score);
    c.innerHTML=`<div class="results-head"><div class="eyebrow compact">PODSUMOWANIE</div><h2>Świetna robota!</h2><p>Aktualna klasyfikacja uczestników</p></div><div class="scoreboard">${sorted.map((p,i)=>`<div class="score-row"><span class="rank">${i+1}</span><b>${escapeHtml(p.name)}</b><strong>${p.score} <small>pkt</small></strong></div>`).join("")}</div>${s.drawings?.length?`<div class="gallery-title">GALERIA RYSUNKÓW <span>ODKRYTE PO RUNDZIE</span></div><div class="drawing-gallery">${s.drawings.map(d=>`<figure><img src="${d.data}" alt="Rysunek uczestnika ${escapeHtml(d.name)}"><figcaption>${escapeHtml(d.name)} <small>• zadanie ${d.questionIndex+1}</small></figcaption></figure>`).join("")}</div>`:""}<div class="subtle next-hint">Następna konkurencja rozpocznie się automatycznie za chwilę.</div>`;
  } else if(s.phase==="finished"){
    const sorted=[...s.players].sort((a,b)=>b.score-a.score), winner=sorted[0];
    c.innerHTML=`<div class="winner-panel"><div class="trophy">🏆</div><div class="eyebrow compact">MISTRZ WIELKIEGO TELETURNIEJU</div><h2>${escapeHtml(winner?.name||"Zwycięzca")}!</h2><p>Gratulacje! To był finał pełen emocji.</p></div><div class="scoreboard">${sorted.map((p,i)=>`<div class="score-row"><span class="rank">${i+1}</span><b>${escapeHtml(p.name)}</b><strong>${p.score} <small>pkt</small></strong></div>`).join("")}</div>`;
  }
}
function submit(value){if(answered)return;answered=true;socket.emit("answer",{value});}
function button(label,cls){const b=document.createElement("button");b.className=`btn ${cls}`;b.textContent=label;return b;}
function showNotice(text,good){const c=$("content");let n=c.querySelector(".feedback");if(!n){n=document.createElement("div");n.className="feedback";c.append(n);}n.className=`feedback ${good?"good":"bad"}`;n.textContent=text;}
function setupPad(){
  canvas=$("pad");if(!canvas)return;ctx=canvas.getContext("2d");ctx.lineWidth=9;ctx.lineCap="round";ctx.lineJoin="round";ctx.strokeStyle="#15203d";ctx.fillStyle="#fff";ctx.fillRect(0,0,canvas.width,canvas.height);
  canvas.onpointerdown=e=>{if(answered)return;drawing=true;const r=canvas.getBoundingClientRect();last=[(e.clientX-r.left)*canvas.width/r.width,(e.clientY-r.top)*canvas.height/r.height];canvas.setPointerCapture(e.pointerId);};
  canvas.onpointermove=e=>{if(!drawing||answered)return;const r=canvas.getBoundingClientRect(),p=[(e.clientX-r.left)*canvas.width/r.width,(e.clientY-r.top)*canvas.height/r.height];ctx.beginPath();ctx.moveTo(...last);ctx.lineTo(...p);ctx.stroke();last=p;};
  canvas.onpointerup=()=>drawing=false;canvas.onpointercancel=()=>drawing=false;
  $("clearPad").onclick=()=>{if(answered)return;ctx.clearRect(0,0,canvas.width,canvas.height);ctx.fillStyle="#fff";ctx.fillRect(0,0,canvas.width,canvas.height);};
  $("saveDrawing").onclick=()=>{
    if(answered)return;
    const data=canvas.toDataURL("image/png");
    $("saveDrawing").disabled=true;
    socket.emit("submitDrawing",{data},res=>{
      if(!res?.ok){$("saveDrawing").disabled=false;showNotice(res?.error||"Nie udało się zapisać rysunku.",false);}
    });
  };
}
function lockPad(){if(canvas)canvas.classList.add("locked");const b=$("saveDrawing");if(b)b.disabled=true;const clear=$("clearPad");if(clear)clear.disabled=true;}
function escapeHtml(v){return String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
