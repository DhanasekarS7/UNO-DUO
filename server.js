const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const crypto = require("crypto");

const app = express();
const server = http.createServer(app);
const io = new Server(server);
app.use(express.static("public"));

const COLORS = ["red", "yellow", "green", "blue"];
const rooms = new Map();
const rand = a => a[Math.floor(Math.random() * a.length)];
const shuffle = a => { for (let i=a.length-1;i>0;i--) { const j=Math.floor(Math.random()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; } return a; };
const makeDeck = mode => {
  const d=[];
  for (const color of COLORS) {
    d.push({color,value:"0"});
    for(let n=1;n<=9;n++) { d.push({color,value:String(n)},{color,value:String(n)}); }
    for(const value of ["skip","reverse","draw2"]) d.push({color,value},{color,value});
  }
  for(let i=0;i<4;i++) d.push({color:"wild",value:"wild"},{color:"wild",value:"wild4"});
  if(mode==="mercy") {
    for(let i=0;i<4;i++) d.push({color:"wild",value:"wild6"},{color:"wild",value:"wild10"});
    for(const color of COLORS) d.push({color,value:"skipall"},{color,value:"discard"});
  }
  return shuffle(d);
};
function freshRoom(mode, host) {
  const deck=makeDeck(mode), hands=[deck.splice(0,7),deck.splice(0,7)];
  let first=deck.shift();
  while(first.color==="wild") { deck.push(first); first=deck.shift(); }
  return {mode, players:[host,null], hands, deck, discard:[first], turn:0, direction:1,
    currentColor:first.color, drawStack:0, status:"waiting", winner:null, message:"Waiting for player 2."};
}
function pub(room, viewer) {
  return {mode:room.mode, players:room.players.map((id,i)=>({name:room.names?.[i]||`Player ${i+1}`, connected:!!id})),
    hand:room.hands[viewer], opponentCount:room.hands[1-viewer].length,
    top:room.discard[room.discard.length-1], currentColor:room.currentColor, turn:room.turn,
    you:viewer, status:room.status, winner:room.winner, message:room.message,
    drawStack:room.drawStack, deckCount:room.deck.length};
}
function emitRoom(code) {
  const r=rooms.get(code); if(!r) return;
  r.players.forEach((id,i)=>{ if(id) io.to(id).emit("state",pub(r,i)); });
}
function drawCards(r, player, count) {
  for(let i=0;i<count;i++) {
    if(!r.deck.length) {
      if(r.discard.length<=1) break;
      const top=r.discard.pop(); r.deck=shuffle(r.discard.splice(0)); r.discard=[top];
    }
    if(r.deck.length) r.hands[player].push(r.deck.pop());
  }
}
function nextTurn(r) { r.turn=(r.turn+r.direction+2)%2; }
function finishIfNeeded(r, p) {
  if(r.hands[p].length===0) { r.winner=p; r.status="finished"; r.message=`${r.names[p]} wins!`; return true; }
  return false;
}
function playCard(r,p,index,color) {
  if(r.status!=="playing" || r.turn!==p) return "Not your turn.";
  const hand=r.hands[p], card=hand[index], top=r.discard[r.discard.length-1];
  if(!card) return "That card is not in your hand.";
  const pending=r.drawStack>0;
  const canStack = pending && ((r.mode==="mercy" && ["draw2","wild4","wild6","wild10"].includes(card.value)) ||
      (r.mode==="normal" && ["draw2","wild4"].includes(card.value)));
  if(pending && !canStack) return "You must stack a draw card or take the penalty.";
  if(!pending && !(card.color==="wild" || card.color===r.currentColor || card.value===top.value))
    return "That card does not match the current color or symbol.";
  if(card.color==="wild" && !COLORS.includes(color)) return "Choose a color for your wild card.";
  hand.splice(index,1); r.discard.push(card);
  if(card.color==="wild") r.currentColor=color;
  else r.currentColor=card.color;
  let skip=false;
  if(card.value==="draw2") r.drawStack+=2;
  if(card.value==="wild4") r.drawStack+=4;
  if(card.value==="wild6") r.drawStack+=6;
  if(card.value==="wild10") r.drawStack+=10;
  if(card.value==="reverse") r.direction*=-1;
  if(card.value==="skip" || card.value==="skipall") skip=true;
  if(card.value==="discard") {
    const same=hand.filter(c=>c.color===card.color);
    r.hands[p]=hand.filter(c=>c.color!==card.color);
  }
  if(finishIfNeeded(r,p)) return null;
  if(skip) nextTurn(r);
  nextTurn(r);
  r.message=`${r.names[p]} played ${card.value}.`;
  return null;
}
io.on("connection", socket=>{
  socket.on("create", ({name,mode}, cb)=>{
    const code=crypto.randomBytes(3).toString("hex").toUpperCase();
    const r=freshRoom(mode==="mercy"?"mercy":"normal",socket.id);
    r.names=[String(name||"Player 1").slice(0,18),null]; r.status="waiting";
    rooms.set(code,r); socket.join(code); socket.data.room=code; socket.data.player=0;
    cb({ok:true,code}); emitRoom(code);
  });
  socket.on("join", ({code,name}, cb)=>{
    code=String(code||"").toUpperCase(); const r=rooms.get(code);
    if(!r || r.players[1] || r.status!=="waiting") return cb({ok:false,error:"Room not found or already full."});
    r.players[1]=socket.id; r.names[1]=String(name||"Player 2").slice(0,18);
    r.status="playing"; r.message="Game started. Player 1 goes first.";
    socket.join(code); socket.data.room=code; socket.data.player=1;
    const first=r.players[0]; if(first) io.to(first).emit("joined");
    cb({ok:true,code}); emitRoom(code);
  });
  socket.on("play", ({index,color})=>{
    const code=socket.data.room, r=rooms.get(code); if(!r) return;
    const err=playCard(r,socket.data.player,index,color);
    if(err) socket.emit("errorMessage",err); else emitRoom(code);
  });
  socket.on("draw",()=>{
    const r=rooms.get(socket.data.room); if(!r || r.status!=="playing" || r.turn!==socket.data.player) return;
    const p=socket.data.player;
    if(r.drawStack) { drawCards(r,p,r.drawStack); r.message=`${r.names[p]} drew ${r.drawStack} cards.`; r.drawStack=0; nextTurn(r); }
    else { drawCards(r,p,1); r.message=`${r.names[p]} drew a card.`; }
    emitRoom(socket.data.room);
  });
  socket.on("pass",()=>{
    const r=rooms.get(socket.data.room); if(!r || r.status!=="playing" || r.turn!==socket.data.player || r.drawStack) return;
    nextTurn(r); r.message=`${r.names[socket.data.player]} passed.`; emitRoom(socket.data.room);
  });
  socket.on("disconnect",()=>{
    const code=socket.data.room, r=rooms.get(code); if(!r) return;
    const p=socket.data.player; if(r.players[p]===socket.id) r.players[p]=null;
    r.message="A player disconnected. Refresh and rejoin is not supported in this starter version.";
    emitRoom(code);
    setTimeout(()=>{ if(rooms.get(code)===r && r.players.every(x=>!x)) rooms.delete(code); },60000);
  });
});
const PORT=process.env.PORT||3000;
server.listen(PORT,()=>console.log(`UNO Duo running on port ${PORT}`));