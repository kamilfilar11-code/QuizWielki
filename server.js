const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const crypto = require("crypto");

const app = express();
const server = http.createServer(app);
const io = new Server(server);
app.use(express.static("public"));

const rooms = new Map();
const rounds = [
  { id: "quiz", title: "Wielki Quiz", description: "Odpowiedz na pytania wiedzy ogólnej.", duration: 20 },
  { id: "draw", title: "Mistrz Rysowania", description: "Narysuj hasło na telefonie, a pozostali zgadują.", duration: 60 },
  { id: "escape", title: "Escape Room", description: "Rozwiąż zagadkę i otwórz tajemnicze drzwi.", duration: 60 },
  { id: "map", title: "Pokaż na mapie", description: "Wskaż właściwe miejsce na mapie.", duration: 25 },
  { id: "music", title: "Muzyczne Wyzwanie", description: "Rozpoznaj kategorię i odpowiedz na pytanie muzyczne.", duration: 20 },
  { id: "final", title: "Wielki Finał", description: "Ostatnia runda o podwójne punkty!", duration: 20 }
];
const quiz = [
  { q: "Która planeta jest największa w Układzie Słonecznym?", a: ["Mars", "Jowisz", "Wenus", "Merkury"], correct: 1 },
  { q: "Jaka jest stolica Australii?", a: ["Sydney", "Melbourne", "Canberra", "Perth"], correct: 2 },
  { q: "Ile boków ma sześciokąt?", a: ["5", "6", "7", "8"], correct: 1 },
  { q: "Który ocean jest największy?", a: ["Atlantycki", "Indyjski", "Arktyczny", "Spokojny"], correct: 3 },
  { q: "W którym kraju leży Barcelona?", a: ["Włochy", "Hiszpania", "Portugalia", "Francja"], correct: 1 }
];
const maps = [
  { q: "Wskaż przybliżone położenie Japonii.", x: 83, y: 38 },
  { q: "Wskaż przybliżone położenie Polski.", x: 54, y: 25 },
  { q: "Wskaż przybliżone położenie Brazylii.", x: 32, y: 67 },
  { q: "Wskaż przybliżone położenie Egiptu.", x: 57, y: 45 }
];
const escapeQuestions = [
  { q: "Mam klawisze, ale nie otwieram zamków. Mam spację, ale nie jestem kosmosem. Czym jestem?", answer: "klawiatura" },
  { q: "Im więcej ze mnie zabierasz, tym większy się staję. Czym jestem?", answer: "dziura" },
  { q: "Co ma wskazówki, ale nie pokazuje drogi?", answer: "zegar" }
];
const drawWords = ["statek kosmiczny", "wulkan", "rower", "zamek", "żyrafa", "tęcza"];
const musicQuestions = [
  { q: "Który instrument ma zwykle 88 klawiszy?", a: ["Gitara", "Fortepian", "Skrzypce", "Flet"], correct: 1 },
  { q: "Jak nazywa się osoba dyrygująca orkiestrą?", a: ["Solista", "Kompozytor", "Dyrygent", "Realizator"], correct: 2 }
];

function code() { return crypto.randomBytes(3).toString("hex").toUpperCase(); }
function cleanName(s) { return String(s || "Gracz").trim().slice(0, 18) || "Gracz"; }
function publicRoom(r) {
  return {
    code: r.code, phase: r.phase, roundIndex: r.roundIndex, round: rounds[r.roundIndex],
    players: [...r.players.values()].map(p => ({ id:p.id, name:p.name, score:p.score, online:p.online })),
    question: r.question, questionIndex: r.questionIndex, timeLeft: r.timeLeft,
    drawing: r.drawing, reveal: r.reveal, message: r.message,
    hostConnected: !!r.hostSocket
  };
}
function emitRoom(r) { io.to(r.code).emit("state", publicRoom(r)); }
function stopTimer(r) { if (r.timer) clearInterval(r.timer); r.timer = null; }
function addPoints(r, id, n) { const p = r.players.get(id); if (p) p.score += n; }
function setQuestion(r) {
  r.questionIndex++;
  r.answered = new Set();
  const id = rounds[r.roundIndex].id;
  if (id === "quiz" || id === "final") {
    const pool = id === "final" ? musicQuestions : quiz;
    const item = pool[r.questionIndex % pool.length];
    r.question = { type:"choice", text:item.q, answers:item.a, index:r.questionIndex, correct:item.correct };
  } else if (id === "map") {
    const item = maps[r.questionIndex % maps.length];
    r.question = { type:"map", text:item.q, target:{x:item.x,y:item.y} };
  } else if (id === "escape") {
    const item = escapeQuestions[r.questionIndex % escapeQuestions.length];
    r.question = { type:"text", text:item.q, answer:item.answer };
  } else if (id === "music") {
    const item = musicQuestions[r.questionIndex % musicQuestions.length];
    r.question = { type:"choice", text:item.q, answers:item.a, index:r.questionIndex, correct:item.correct };
  } else if (id === "draw") {
    r.question = { type:"draw", text:"Narysuj hasło: " + drawWords[r.questionIndex % drawWords.length], drawer: [...r.players.keys()][r.questionIndex % Math.max(1,r.players.size)] };
  }
  r.timeLeft = rounds[r.roundIndex].duration;
  r.phase = "question";
}
function startRound(r) {
  stopTimer(r); r.questionIndex = -1; r.message = "Zaczynamy: " + rounds[r.roundIndex].title;
  setQuestion(r); emitRoom(r);
  r.timer = setInterval(() => {
    if (r.phase !== "question") return;
    r.timeLeft--;
    if (r.timeLeft <= 0) nextQuestion(r);
    else emitRoom(r);
  }, 1000);
}
function nextQuestion(r) {
  const count = rounds[r.roundIndex].id === "quiz" ? 5 : rounds[r.roundIndex].id === "map" ? 4 : rounds[r.roundIndex].id === "escape" ? 3 : rounds[r.roundIndex].id === "music" ? 2 : rounds[r.roundIndex].id === "final" ? 2 : 3;
  if (r.questionIndex + 1 >= count) {
    stopTimer(r); r.phase = "score"; r.question = null; r.message = "Koniec konkurencji!"; emitRoom(r);
    setTimeout(() => { if (!rooms.has(r.code) || r.phase !== "score") return; if (r.roundIndex < rounds.length - 1) { r.roundIndex++; startRound(r); } else { r.phase = "finished"; r.message = "Mamy zwycięzcę!"; emitRoom(r); } }, 5000);
  } else { setQuestion(r); emitRoom(r); }
}
function createRoom(socket) {
  let c; do { c = code(); } while (rooms.has(c));
  const r = { code:c, players:new Map(), hostSocket:socket.id, phase:"lobby", roundIndex:0, questionIndex:-1, question:null, timeLeft:0, drawing:null, reveal:false, message:"Czekamy na uczestników", timer:null, answered:new Set() };
  rooms.set(c,r); socket.join(c); socket.data.role="host"; socket.data.room=c; emitRoom(r); return r;
}
io.on("connection", socket => {
  socket.on("createRoom", (_, cb) => { const r=createRoom(socket); cb?.({ok:true,code:r.code}); });
  socket.on("joinRoom", ({code:raw,name}, cb) => {
    const c=String(raw||"").toUpperCase().trim(), r=rooms.get(c);
    if (!r || r.phase !== "lobby") return cb?.({ok:false,error:"Pokój nie istnieje albo gra już trwa."});
    const id=socket.id; r.players.set(id,{id,name:cleanName(name),score:0,online:true});
    socket.join(c); socket.data.role="player"; socket.data.room=c; cb?.({ok:true,id}); emitRoom(r);
  });
  socket.on("startGame", () => { const r=rooms.get(socket.data.room); if (!r || socket.data.role!=="host" || r.phase!=="lobby" || !r.players.size) return; startRound(r); });
  socket.on("answer", ({value}) => {
    const r=rooms.get(socket.data.room); if (!r || r.phase!=="question" || socket.data.role!=="player" || r.answered.has(socket.id)) return;
    r.answered.add(socket.id);
    const q=r.question, round=rounds[r.roundIndex].id;
    let correct=false, points=0;
    if (q?.type==="choice") correct=Number(value)===q.correct;
    if (q?.type==="text") correct=String(value||"").trim().toLowerCase()===q.answer;
    if (q?.type==="map" && value && q.target) {
      const d=Math.hypot(Number(value.x)-q.target.x,Number(value.y)-q.target.y);
      correct=d<8; points=Math.max(0,Math.round(100-d*4));
    }
    if (correct) points = points || (round==="final" ? 200 : 100);
    addPoints(r,socket.id,points); socket.emit("answerResult",{correct,points}); emitRoom(r);
    if (r.answered.size >= r.players.size) nextQuestion(r);
  });
  socket.on("drawing", data => { const r=rooms.get(socket.data.room); if (!r || r.phase!=="question" || rounds[r.roundIndex].id!=="draw") return; r.drawing=data; io.to(r.code).emit("drawingUpdate",data); });
  socket.on("guess", ({text}) => {
    const r=rooms.get(socket.data.room); if (!r || r.phase!=="question" || rounds[r.roundIndex].id!=="draw") return;
    const word=drawWords[r.questionIndex % drawWords.length];
    if (String(text||"").trim().toLowerCase()===word) { addPoints(r,socket.id,100); socket.emit("answerResult",{correct:true,points:100}); emitRoom(r); }
  });
  socket.on("nextRound", () => { const r=rooms.get(socket.data.room); if (!r || socket.data.role!=="host" || r.phase!=="score") return; if (r.roundIndex < rounds.length-1) { r.roundIndex++; startRound(r); } else { r.phase="finished"; emitRoom(r); } });
  socket.on("disconnect", () => {
    const c=socket.data.room, r=rooms.get(c); if (!r) return;
    if (socket.data.role==="player" && r.players.has(socket.id)) r.players.get(socket.id).online=false;
    if (r.hostSocket===socket.id) r.hostSocket=null;
    emitRoom(r);
  });
});
const PORT=process.env.PORT||3000;
server.listen(PORT,()=>console.log("Wielki Teleturniej działa na porcie "+PORT));
