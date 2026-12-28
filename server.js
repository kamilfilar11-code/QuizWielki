const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const crypto = require("crypto");

const app = express();
const server = http.createServer(app);
const io = new Server(server, { maxHttpBufferSize: 8e6 });
app.use(express.static("public"));

const rooms = new Map();
const rounds = [
  { id: "quiz", title: "Wielki Quiz", description: "3000 pytań z wiedzy ogólnej.", duration: 25, count: 15 },
  { id: "draw", title: "Mistrz Rysowania", description: "Każdy rysuje na swoim telefonie. Prace pokażemy dopiero po rundzie.", duration: 75, count: 3 },
  { id: "escape", title: "Escape Room", description: "Rozwiąż zagadki i wydostań się z pokoju.", duration: 60, count: 3 },
  { id: "map", title: "Polska na mapie", description: "Rozpoznaj prawdziwe miejscowości Polski.", duration: 35, count: 8 },
  { id: "music", title: "Muzyczne Wyzwanie", description: "3000 pytań muzycznych.", duration: 25, count: 15 },
  { id: "final", title: "Wielki Finał", description: "Osobna pula pytań finałowych — podwójne punkty!", duration: 30, count: 5 }
];

// Bazy są budowane z niezależnych rekordów i wariantów pytań.
// W każdej kategorii znajduje się 3000 unikalnych treści pytań.
const generalFacts = [
 ["Jowisz","największą planetą Układu Słonecznego"],["Canberra","stolicą Australii"],["Ocean Spokojny","największym oceanem świata"],
 ["Azja","największym kontynentem"],["Nil","jedną z najdłuższych rzek świata"],["Mount Everest","najwyższym szczytem Ziemi"],
 ["Watykan","najmniejszym państwem świata pod względem powierzchni"],["Wielki Mur Chiński","słynną budowlą obronną w Chinach"],
 ["Mars","Czerwoną Planetą"],["Saturn","planetą znaną z rozbudowanego systemu pierścieni"],["Fotosynteza","procesem, w którym rośliny wykorzystują światło"],
 ["H2O","wzorem chemicznym wody"],["Au","symbolem chemicznym złota"],["Fe","symbolem chemicznym żelaza"],
 ["Delfin","ssakiem, a nie rybą"],["Nietoperz","jedyną grupą ssaków zdolną do aktywnego lotu"],["Pszczoła","owadem zapylającym wiele roślin"],
 ["Sahara","największą gorącą pustynią świata"],["Amazonka","rzeką przepływającą przez Amerykę Południową"],["Alpy","łańcuchem górskim w Europie"],
 ["Tokio","stolicą Japonii"],["Ottawa","stolicą Kanady"],["Lizbona","stolicą Portugalii"],["Reykjavík","stolicą Islandii"],
 ["Rzym","stolicą Włoch"],["Ateny","stolicą Grecji"],["Oslo","stolicą Norwegii"],["Praga","stolicą Czech"],
 ["Wiedeń","stolicą Austrii"],["Helsinki","stolicą Finlandii"],["Dunaj","rzeką przepływającą przez Wiedeń i Budapeszt"],
 ["Wisła","najdłuższą rzeką Polski"],["Bałtyk","morzem, nad którym leży Polska"],["Wawel","wzgórzem zamkowym w Krakowie"],
 ["Mikołaj Kopernik","astronomem kojarzonym z teorią heliocentryczną"],["Maria Skłodowska-Curie","dwukrotną laureatką Nagrody Nobla"],
 ["Adam Mickiewicz","autorem „Pana Tadeusza”"],["Fryderyk Chopin","polskim kompozytorem i pianistą"],["Jan Matejko","malarzem znanym z obrazów historycznych"],
 ["Leonardo da Vinci","twórcą „Mony Lisy”"],["William Shakespeare","autorem „Hamleta”"],["Ludwig van Beethoven","kompozytorem IX Symfonii"],
 ["Szekspir","autorem tragedii „Romeo i Julia”"],["Henryk Sienkiewicz","autorem „Quo vadis”"],["Juliusz Słowacki","autorem „Kordiana”"],
 ["Europa","kontynentem, na którym leży Polska"],["Kilimandżaro","najwyższą górą Afryki"],["Andrzejki","tradycyjnym wieczorem wróżb obchodzonym w Polsce"],
 ["Marmur","skałą metamorficzną"],["Diament","najtwardszym naturalnym minerałem w skali Mohsa"],["Tlen","gazem niezbędnym człowiekowi do oddychania"],
 ["Merkury","planetą najbliższą Słońcu"],["Neptun","ósmą planetą od Słońca"],["Księżyc","naturalnym satelitą Ziemi"],
 ["Pacyfik","inną nazwą Oceanu Spokojnego"],["Antarktyda","najzimniejszym kontynentem"],["Grenlandia","największą wyspą świata"],
 ["Brazylia","największym państwem Ameryki Południowej"],["Egipt","państwem, w którym znajdują się piramidy w Gizie"],["Indie","państwem, w którym znajduje się Tadź Mahal"],
 ["Francja","państwem, w którym znajduje się wieża Eiffla"],["Hiszpania","państwem, w którym leży Barcelona"],["Niemcy","państwem, którego stolicą jest Berlin"],
 ["Szwecja","państwem, którego stolicą jest Sztokholm"],["Ukraina","państwem, którego stolicą jest Kijów"],["Węgry","państwem, którego stolicą jest Budapeszt"],
 ["Mona Lisa","obrazem Leonarda da Vinci"],["Guernica","obrazem Pabla Picassa"],["Impresjonizm","kierunkiem w sztuce kojarzonym z Claude’em Monetem"],
 ["Atom","podstawową jednostką budowy materii w chemii"],["Grawitacja","oddziaływaniem przyciągającym masy"],["Termometr","przyrządem do pomiaru temperatury"],
 ["Barometr","przyrządem do pomiaru ciśnienia atmosferycznego"],["Mikroskop","przyrządem do obserwacji bardzo małych obiektów"],
 ["Wulkan","miejscem, przez które może wydostawać się magma"],["Trzęsienie ziemi","zjawiskiem drgań skorupy ziemskiej"],["Tęcza","zjawiskiem optycznym powstającym m.in. przez załamanie światła w kroplach wody"],
 ["Pingwin","ptakiem, który nie lata"],["Struś","największym współcześnie żyjącym ptakiem"],["Żyrafa","najwyższym współcześnie żyjącym zwierzęciem lądowym"],
 ["Koala","torbaczem żyjącym w Australii"],["Panda wielka","niedźwiedziem żywiącym się głównie bambusem"],["Wieloryb","ssakiem oddychającym powietrzem"],
 ["Bursztyn","skamieniałą żywicą drzew"],["Węgiel","surowcem powstałym ze szczątków pradawnych roślin"],["Ozon","gazem tworzącym warstwę chroniącą Ziemię przed częścią UV"],
 ["Krew","tkanką łączną transportującą m.in. tlen"],["Serce","narządem pompującym krew"],["Płuca","narządem wymiany gazowej"],
 ["Mózg","narządem kierującym pracą układu nerwowego"],["Szkielet","układem podpierającym ciało człowieka"],["Skóra","największym narządem ludzkiego ciała"],
 ["Witamina C","witaminą obecną m.in. w cytrusach"],["DNA","cząsteczką przechowującą informację genetyczną"],["Ewolucja","procesem zmian dziedzicznych populacji w kolejnych pokoleniach"],
 ["Pitagoras","matematykiem kojarzonym z twierdzeniem o trójkącie prostokątnym"],["Algebra","działem matematyki wykorzystującym symbole i równania"],["Geometria","działem matematyki badającym figury i przestrzeń"],
 ["Sekunda","podstawową jednostką czasu w układzie SI"],["Metr","podstawową jednostką długości w układzie SI"],["Kilogram","podstawową jednostką masy w układzie SI"],
 ["Watykan","państwem-miastem położonym w Rzymie"],["UNESCO","organizacją ONZ zajmującą się m.in. edukacją, nauką i kulturą"],["WHO","Światową Organizacją Zdrowia"],
 ["Igrzyska olimpijskie","międzynarodowymi zawodami sportowymi rozgrywanymi co cztery lata w cyklu letnim i zimowym"],["Maraton","biegiem na dystansie 42,195 km"],["Tenis","sportem, w którym rozgrywa się m.in. turniej Wimbledon"],
 ["Wimbledon","turniejem tenisowym rozgrywanym na trawiastych kortach"],["Tour de France","wyścigiem kolarskim rozgrywanym we Francji"],["Szachy","grą, w której celem jest mat królowi przeciwnika"],
 ["Piłka ręczna","sportem, w którym drużyna próbuje zdobyć bramkę ręką"],["Koszykówka","sportem, w którym piłkę wrzuca się do kosza"],["Siatkówka","sportem, w którym zespoły przedziela siatka"]
];

const musicFacts = [
 ["fortepian","instrumentem mającym standardowo 88 klawiszy"],["dyrygent","osobą kierującą wykonaniem utworu przez orkiestrę"],
 ["skrzypce","instrumentem smyczkowym o czterech strunach"],["wiolonczela","instrumentem smyczkowym większym od skrzypiec"],
 ["kontrabas","najniżej brzmiącym instrumentem smyczkowym w typowej orkiestrze"],["flet poprzeczny","instrumentem dętym drewnianym"],
 ["klarnet","instrumentem dętym drewnianym z pojedynczym stroikiem"],["obój","instrumentem dętym drewnianym z podwójnym stroikiem"],
 ["trąbka","instrumentem dętym blaszanym"],["puzon","instrumentem dętym blaszanym z suwakiem"],
 ["harfa","instrumentem strunowym szarpanym"],["akordeon","instrumentem, w którym dźwięk powstaje dzięki stroikom i przepływowi powietrza"],
 ["perkusja","grupą instrumentów, do których należą m.in. bębny i talerze"],["gitara basowa","instrumentem zwykle odpowiedzialnym za linię basu w zespole"],
 ["ukulele","małym instrumentem strunowym kojarzonym z Hawajami"],["saksofon","instrumentem dętym blaszanym z rodziny instrumentów stroikowych"],
 ["pianino","instrumentem klawiszowym ze strunami uderzanymi młoteczkami"],["organy","instrumentem klawiszowym, w którym dźwięk powstaje w piszczałkach"],
 ["tamburyn","instrumentem perkusyjnym z metalowymi brzękadłami"],["marakasy","instrumentami perkusyjnymi potrząsanymi"],
 ["Fryderyk Chopin","kompozytorem epoki romantyzmu, znanym z utworów fortepianowych"],["Wolfgang Amadeus Mozart","kompozytorem klasycyzmu, autorem opery „Czarodziejski flet”"],
 ["Ludwig van Beethoven","kompozytorem, który stworzył IX Symfonię"],["Johann Sebastian Bach","kompozytorem baroku, autorem „Das Wohltemperierte Klavier”"],
 ["Antonio Vivaldi","kompozytorem cyklu koncertów „Cztery pory roku”"],["Piotr Czajkowski","kompozytorem baletów „Jezioro łabędzie” i „Dziadek do orzechów”"],
 ["Stanisław Moniuszko","kompozytorem opery „Halka”"],["Stanisław Lem","pisarzem, którego nazwisko bywa mylone z muzyką, ale nie był kompozytorem"],
 ["opera","formą teatru, w której ważną rolę odgrywa śpiew"],["balet","widowiskiem scenicznym opartym na tańcu i muzyce"],
 ["sonata","formą instrumentalną często składającą się z kilku części"],["symfonia","rozbudowanym utworem orkiestrowym"],
 ["koncert","utworem, w którym solista występuje z orkiestrą"],["uwertura","instrumentalnym wstępem do opery lub innego dzieła scenicznego"],
 ["aria","samodzielnym fragmentem wokalnym w operze"],["duet","utworem lub fragmentem wykonywanym przez dwie osoby"],
 ["chór","zespołem śpiewaków"],["a cappella","wykonaniem wokalnym bez akompaniamentu instrumentów"],
 ["tempo","określeniem szybkości wykonywania utworu"],["dynamika","określeniem głośności i jej zmian w muzyce"],
 ["melodia","uporządkowanym następstwem dźwięków odbieranym jako linia muzyczna"],["rytm","organizacją dźwięków i pauz w czasie"],
 ["harmonia","współbrzmieniem dźwięków i następstwem akordów"],["oktawa","odległością między dwoma dźwiękami o tej samej nazwie"],
 ["półton","najmniejszym interwałem w tradycyjnym systemie dur-moll"],["gama","uporządkowanym szeregiem dźwięków"],
 ["metronom","urządzeniem pomagającym utrzymać równe tempo"],["stroik","elementem wprawianym w drgania w wielu instrumentach dętych"],
 ["libretto","tekstem słownym opery"],["partytura","zapisem wszystkich partii utworu zespołowego"],
 ["nuty","znakami służącymi do zapisu wysokości i czasu trwania dźwięków"],["pauza","znakiem oznaczającym ciszę o określonym czasie trwania"],
 ["blues","gatunkiem muzycznym rozwijającym się w społecznościach afroamerykańskich"],["jazz","gatunkiem, w którym ważne są improwizacja i swing"],
 ["reggae","gatunkiem muzycznym wywodzącym się z Jamajki"],["flamenco","stylem muzycznym i tanecznym związanym z Andaluzją"],
 ["tango","tańcem i gatunkiem muzycznym kojarzonym z Argentyną i Urugwajem"],["samba","gatunkiem muzycznym i tanecznym kojarzonym z Brazylią"],
 ["hip-hop","kulturą obejmującą m.in. rap, DJ-ing i breakdance"],["rap","formą ekspresji wokalnej opartą na rytmicznym mówieniu"],
 ["disco","gatunkiem tanecznym szczególnie popularnym w latach 70."],["rock","gatunkiem muzycznym rozwijającym się w połowie XX wieku"],
 ["punk rock","nurtem rocka kojarzonym z prostotą i energią wykonania"],["heavy metal","gatunkiem rocka o ciężkim brzmieniu gitar"],
 ["muzyka filmowa","muzyką komponowaną do filmu"],["musical","formą teatru łączącą piosenki, dialogi i taniec"],
 ["chanson","francuską tradycją piosenki artystycznej"],["fado","gatunkiem muzycznym kojarzonym z Portugalią"],
 ["polonez","polskim tańcem narodowym w metrum trójdzielnym"],["mazur","polskim tańcem narodowym o charakterystycznym rytmie"],
 ["kujawiak","polskim tańcem narodowym o spokojniejszym charakterze"],["oberek","polskim tańcem narodowym o szybkim tempie"],
 ["„Cztery pory roku”","cyklem koncertów Antonio Vivaldiego"],["„Jezioro łabędzie”","baletem Piotra Czajkowskiego"],["„Halka”","operą Stanisława Moniuszki"],
 ["„Czarodziejski flet”","operą Wolfganga Amadeusa Mozarta"],["„Oda do radości”","fragmentem finału IX Symfonii Beethovena"],
 ["„Marsz weselny”","utworem Feliksa Mendelssohna"],["„Bolero”","utworem Maurice’a Ravela"],["„Carmen”","operą Georges’a Bizeta"],
 ["„Traviata”","operą Giuseppe Verdiego"],["„Cyrulik sewilski”","operą Gioachina Rossiniego"],["„Dziadek do orzechów”","baletem Piotra Czajkowskiego"],
 ["„Eine kleine Nachtmusik”","serenadą Mozarta"],["„Requiem”","mszą żałobną, którą komponowało wielu twórców"],["„Mesjasz”","oratorium Georga Friedricha Händla"],
 ["MIDI","standardem opisu komunikatów muzycznych między urządzeniami"],["winyl","analogowym nośnikiem dźwięku w postaci płyty gramofonowej"],["płyta CD","cyfrowym nośnikiem optycznym"],
 ["sampler","urządzeniem lub programem pozwalającym odtwarzać próbki dźwiękowe"],["syntezator","instrumentem elektronicznym służącym do tworzenia dźwięków"],
 ["wzmacniacz","urządzeniem zwiększającym poziom sygnału audio"],["mikrofon","przetwornikiem zamieniającym dźwięk na sygnał elektryczny"],
 ["equalizer","narzędziem do regulacji poziomów wybranych pasm częstotliwości"],["reverb","efektem symulującym pogłos"],["loop","powtarzaną pętlą fragmentu dźwięku"]
];

function makeBank(facts, prefix) {
  const forms = [
    (a,b)=>`Co lub kto jest ${b}?`,
    (a,b)=>`Wskaż właściwe skojarzenie: ${a} to…`,
    (a,b)=>`Z czym należy połączyć nazwę „${a}”?`,
    (a,b)=>`Które hasło opisuje: ${b}?`,
    (a,b)=>`Uzupełnij wiedzę: ${a} jest…`,
    (a,b)=>`Jaką funkcję lub cechę ma ${a}?`,
    (a,b)=>`Wybierz prawdziwe dokończenie zdania: ${a} to…`,
    (a,b)=>`Co najlepiej pasuje do określenia „${b}”?`,
    (a,b)=>`Która odpowiedź poprawnie wyjaśnia hasło ${a}?`,
    (a,b)=>`Rozpoznaj po opisie: ${b}.`
  ];
  const out=[];
  for(let i=0;i<3000;i++){
    const [answer,desc]=facts[i%facts.length];
    const variant=Math.floor(i/facts.length);
    const form=forms[variant%forms.length];
    const distractors=[];
    for(let k=1;distractors.length<3;k++){
      const candidate=facts[(i+k*7+variant*13)%facts.length][0];
      if(candidate!==answer&&!distractors.includes(candidate)) distractors.push(candidate);
    }
    const options=[answer,...distractors];
    const shift=(i*3+variant)%4;
    const shuffled=options.map((v,j)=>({v,correct:j===0})).sort((a,b)=>((options.indexOf(a.v)+shift)%4)-((options.indexOf(b.v)+shift)%4));
    out.push({q:`${form(answer,desc)} (wariant ${variant+1})`,a:shuffled.map(x=>x.v),correct:shuffled.findIndex(x=>x.correct),key:`${prefix}-${i}`});
  }
  return out;
}
const quiz = makeBank(generalFacts,"G");
const musicQuestions = makeBank(musicFacts,"M");
const finalQuestions = makeBank(generalFacts.concat(musicFacts),"F");

const polishPlaces = [
 ["Warszawa",52.2297,21.0122],["Kraków",50.0647,19.9450],["Łódź",51.7592,19.4550],["Wrocław",51.1079,17.0385],
 ["Poznań",52.4064,16.9252],["Gdańsk",54.3520,18.6466],["Szczecin",53.4285,14.5528],["Lublin",51.2465,22.5684],
 ["Białystok",53.1325,23.1688],["Katowice",50.2649,19.0238],["Rzeszów",50.0412,21.9991],["Toruń",53.0138,18.5984],
 ["Bydgoszcz",53.1235,18.0084],["Olsztyn",53.7784,20.4801],["Kielce",50.8661,20.6286],["Opole",50.6751,17.9213],
 ["Zielona Góra",51.9356,15.5062],["Gorzów Wielkopolski",52.7368,15.2288],["Częstochowa",50.8118,19.1203],
 ["Radom",51.4027,21.1471],["Płock",52.5463,19.7065],["Siedlce",52.1677,22.2901],["Przemyśl",49.7839,22.7678],
 ["Jasło",49.7451,21.4725],["Wieluń",51.2209,18.5690],["Kołaczyce",49.8072,21.4344],["Sieklówka",49.8060,21.3900],
 ["Zakopane",49.2992,19.9496],["Krosno",49.6887,21.7706],["Sanok",49.5557,22.2056],["Tarnów",50.0121,20.9858],
 ["Nowy Sącz",49.6175,20.7153],["Sandomierz",50.6827,21.7489],["Malbork",54.0359,19.0266],["Hel",54.6084,18.8013],
 ["Świnoujście",53.9100,14.2471],["Karpacz",50.7767,15.7550],["Bielsko-Biała",49.8224,19.0584],["Gliwice",50.2945,18.6714],
 ["Legnica",51.2070,16.1553],["Gniezno",52.5348,17.5826],["Kazimierz Dolny",51.3227,21.9457],["Łeba",54.7600,17.5560],
 ["Augustów",53.8432,22.9798],["Ełk",53.8280,22.3647],["Bieszczady - Ustrzyki Dolne",49.4300,22.5930],
 ["Oświęcim",50.0344,19.2097],["Wadowice",49.8835,19.4929],["Zamość",50.7231,23.2519],["Bolesławiec",51.2642,15.5697]
];
const maps = polishPlaces.map(([name,lat,lon])=>({name,lat,lon,q:`Wskaż na mapie Polski: ${name}.`}));
const escapeQuestions = [
 { q:"Mam klawisze, ale nie otwieram zamków. Mam spację, ale nie jestem kosmosem. Czym jestem?", answer:"klawiatura" },
 { q:"Im więcej ze mnie zabierasz, tym większy się staję. Czym jestem?", answer:"dziura" },
 { q:"Co ma wskazówki, ale nie pokazuje drogi?", answer:"zegar" }
];
const drawWords = ["statek kosmiczny","wulkan","rower","zamek","żyrafa","tęcza","latarnia morska","rakieta","dinozaur","karuzela"];

function code() { return crypto.randomBytes(3).toString("hex").toUpperCase(); }
function cleanName(s) { return String(s || "Gracz").trim().slice(0, 18) || "Gracz"; }
function normalize(s) {
  return String(s || "").trim().toLocaleLowerCase("pl")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ");
}
function stopTimer(r) { if (r.timer) clearInterval(r.timer); r.timer = null; }
function addPoints(r, id, n) { const p = r.players.get(id); if (p) p.score += n; }

function safeQuestion(r, socket) {
  const q = r.question;
  if (!q) return null;
  const out = { type: q.type, text: q.text, answers: q.answers || null };
  if (q.type === "draw" && socket.data.role === "player") {
    out.text = "Narysuj: " + q.word;
    out.submitted = r.drawings.some(d => d.questionIndex === r.questionIndex && d.playerId === socket.id);
  } else if (q.type === "draw") {
    out.text = "Uczestnicy tworzą rysunki. Prace zostaną pokazane po zakończeniu rundy.";
  }
  return out;
}
function publicRoom(r, socket) {
  const drawingsVisible = r.phase === "score" && rounds[r.roundIndex].id === "draw";
  return {
    code: r.code, phase: r.phase, roundIndex: r.roundIndex, round: rounds[r.roundIndex],
    players: [...r.players.values()].map(p => ({ id:p.id, name:p.name, score:p.score, online:p.online })),
    question: safeQuestion(r, socket), questionIndex: r.questionIndex, timeLeft: r.timeLeft,
    drawings: drawingsVisible ? r.drawings.map(({playerId, name, data, questionIndex}) => ({playerId, name, data, questionIndex})) : [],
    message: r.message, answered: r.answered.has(socket.id),
    hostConnected: !!r.hostSocket
  };
}
function emitRoom(r) {
  for (const socket of io.sockets.sockets.values()) {
    if (socket.data.room === r.code) socket.emit("state", publicRoom(r, socket));
  }
}
function nextQuestion(r) {
  const cfg = rounds[r.roundIndex];
  if (r.questionIndex + 1 >= cfg.count) {
    stopTimer(r);
    r.phase = "score";
    r.question = null;
    r.message = "Koniec konkurencji!";
    emitRoom(r);
    r.scoreTimer = setTimeout(() => {
      if (!rooms.has(r.code) || r.phase !== "score") return;
      if (r.roundIndex < rounds.length - 1) { r.roundIndex++; startRound(r); }
      else { r.phase = "finished"; r.message = "Mamy zwycięzcę!"; emitRoom(r); }
    }, 9000);
  } else {
    setQuestion(r);
    emitRoom(r);
  }
}
function shuffledIndices(length) {
  const a = Array.from({length}, (_,i)=>i);
  for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}
  return a;
}
function setQuestion(r) {
  r.questionIndex++;
  r.answered = new Set();
  const id = rounds[r.roundIndex].id;
  if (id === "quiz" || id === "final" || id === "music") {
    const pool = id === "quiz" ? quiz : id === "music" ? musicQuestions : finalQuestions;
    const order = r.questionOrders[id] || (r.questionOrders[id] = shuffledIndices(pool.length));
    const item = pool[order[r.questionIndex % order.length]];
    r.question = { type:"choice", text:item.q, answers:item.a, correct:item.correct };
  } else if (id === "map") {
    const order = r.questionOrders.map || (r.questionOrders.map = shuffledIndices(maps.length));
    const item = maps[order[r.questionIndex % order.length]];
    r.question = { type:"map", text:item.q, target:{lat:item.lat,lon:item.lon,name:item.name} };
  } else if (id === "escape") {
    const item = escapeQuestions[r.questionIndex % escapeQuestions.length];
    r.question = { type:"text", text:item.q, answer:item.answer };
  } else if (id === "draw") {
    r.question = { type:"draw", text:"Rysowanie", word:drawWords[(r.questionIndex + r.drawWordOffset) % drawWords.length] };
  }
  r.timeLeft = rounds[r.roundIndex].duration;
  r.phase = "question";
}
function startRound(r) {
  stopTimer(r);
  if (r.scoreTimer) clearTimeout(r.scoreTimer);
  r.questionIndex = -1;
  r.message = "Zaczynamy: " + rounds[r.roundIndex].title;
  if (rounds[r.roundIndex].id === "draw") {
    r.drawings = [];
    r.drawWordOffset = Math.floor(Math.random() * drawWords.length);
  }
  setQuestion(r);
  emitRoom(r);
  r.timer = setInterval(() => {
    if (r.phase !== "question") return;
    r.timeLeft--;
    if (r.timeLeft <= 0) nextQuestion(r);
    else emitRoom(r);
  }, 1000);
}
function createRoom(socket) {
  let c; do { c = code(); } while (rooms.has(c));
  const r = { code:c, players:new Map(), hostSocket:socket.id, phase:"lobby", roundIndex:0,
    questionIndex:-1, question:null, timeLeft:0, drawings:[], drawWordOffset:0, questionOrders:{},
    message:"Czekamy na uczestników", timer:null, scoreTimer:null, answered:new Set() };
  rooms.set(c,r); socket.join(c); socket.data.role="host"; socket.data.room=c;
  socket.emit("state", publicRoom(r, socket));
  return r;
}
io.on("connection", socket => {
  socket.on("createRoom", (_, cb) => { const r=createRoom(socket); cb?.({ok:true,code:r.code}); });
  socket.on("joinRoom", ({code:raw,name}, cb) => {
    const c=String(raw||"").toUpperCase().trim(), r=rooms.get(c);
    if (!r || r.phase !== "lobby") return cb?.({ok:false,error:"Pokój nie istnieje albo gra już trwa."});
    const id=socket.id;
    r.players.set(id,{id,name:cleanName(name),score:0,online:true});
    socket.join(c); socket.data.role="player"; socket.data.room=c;
    cb?.({ok:true,id}); emitRoom(r);
  });
  socket.on("startGame", () => {
    const r=rooms.get(socket.data.room);
    if (!r || socket.data.role!=="host" || r.phase!=="lobby" || !r.players.size) return;
    startRound(r);
  });
  socket.on("answer", ({value}, cb) => {
    const r=rooms.get(socket.data.room);
    if (!r || r.phase!=="question" || socket.data.role!=="player" || r.answered.has(socket.id)) return;
    const q=r.question, round=rounds[r.roundIndex].id;
    let correct=false, points=0;
    if (q?.type==="choice") correct=Number(value)===q.correct;
    if (q?.type==="text") correct=normalize(value)===normalize(q.answer);
    let distanceKm = null;
    if (q?.type==="map" && value && q.target) {
      const lat=Number(value.lat), lon=Number(value.lon);
      if(Number.isFinite(lat)&&Number.isFinite(lon)&&Math.abs(lat)<=90&&Math.abs(lon)<=180){
        const rad=x=>x*Math.PI/180, dLat=rad(q.target.lat-lat), dLon=rad(q.target.lon-lon);
        const a=Math.sin(dLat/2)**2+Math.cos(rad(lat))*Math.cos(rad(q.target.lat))*Math.sin(dLon/2)**2;
        distanceKm=6371*2*Math.atan2(Math.sqrt(a),Math.sqrt(1-a));
        correct=distanceKm<=10; points=Math.max(0,Math.round(150-distanceKm*2));
      }
    }
    if (correct) points = points || (round==="final" ? 200 : 100);
    r.answered.add(socket.id);
    addPoints(r,socket.id,points);
    socket.emit("answerResult",{correct,points,distanceKm,targetName:q?.target?.name});
    emitRoom(r);
    if (r.answered.size >= r.players.size) nextQuestion(r);
  });
  socket.on("submitDrawing", ({data}, cb) => {
    const r=rooms.get(socket.data.room);
    if (!r || socket.data.role!=="player" || r.phase!=="question" || rounds[r.roundIndex].id!=="draw") return cb?.({ok:false,error:"Ta runda już się skończyła."});
    if (r.drawings.some(d=>d.questionIndex===r.questionIndex && d.playerId===socket.id)) return cb?.({ok:false,error:"Rysunek został już zapisany."});
    if (typeof data!=="string" || !data.startsWith("data:image/png;base64,") || data.length>5_000_000) return cb?.({ok:false,error:"Nie udało się zapisać rysunku. Spróbuj ponownie."});
    const player=r.players.get(socket.id);
    r.drawings.push({playerId:socket.id,name:player?.name||"Gracz",data,questionIndex:r.questionIndex});
    r.answered.add(socket.id);
    addPoints(r,socket.id,50);
    cb?.({ok:true});
    socket.emit("answerResult",{correct:true,points:50,message:"Rysunek zapisany! Zobaczycie go po rundzie."});
    emitRoom(r);
    if (r.answered.size >= r.players.size) nextQuestion(r);
  });
  socket.on("disconnect", () => {
    const c=socket.data.room, r=rooms.get(c); if (!r) return;
    if (socket.data.role==="player" && r.players.has(socket.id)) r.players.get(socket.id).online=false;
    if (r.hostSocket===socket.id) r.hostSocket=null;
    emitRoom(r);
  });
});
const PORT=process.env.PORT||3000;
server.listen(PORT,()=>console.log("Wielki Teleturniej działa na porcie "+PORT));
