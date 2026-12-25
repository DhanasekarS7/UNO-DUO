const socket=io();
const $=id=>document.getElementById(id);
let mode="normal", room="", state=null, pendingIndex=null;
document.querySelectorAll(".mode").forEach(b=>b.onclick=()=>{mode=b.dataset.mode;document.querySelectorAll(".mode").forEach(x=>x.classList.toggle("selected",x===b));});
function toast(t){$("toast").textContent=t;$("toast").classList.add("show");setTimeout(()=>$("toast").classList.remove("show"),2200);}
function enter(code){room=code;$("codeLabel").textContent=code;$("lobby").classList.add("hidden");$("game").classList.remove("hidden");}
$("create").onclick=()=>socket.emit("create",{name:$("name").value||"Player 1",mode},r=>{if(!r.ok)return $("lobbyMsg").textContent=r.error;enter(r.code);});
$("join").onclick=()=>socket.emit("join",{code:$("roomCode").value,name:$("name").value||"Player 2"},r=>{if(!r.ok)return $("lobbyMsg").textContent=r.error;enter(r.code);});
$("copy").onclick=()=>navigator.clipboard?.writeText(room).then(()=>toast("Room code copied!"));
$("draw").onclick=()=>socket.emit("draw");
$("pass").onclick=()=>socket.emit("pass");
$("newGame").onclick=()=>location.reload();
socket.on("joined",()=>toast("Player 2 joined!"));
socket.on("errorMessage",toast);
socket.on("state",s=>{state=s;render();});
function label(c){return ({skip:"SKIP",reverse:"REV",draw2:"+2",wild:"WILD",wild4:"+4",wild6:"+6",wild10:"+10",skipall:"SKIP ALL",discard:"DISCARD ALL"})[c.value]||c.value;}
function cardNode(c,idx,big=false){const el=document.createElement("button");el.className=`card ${c.color}`;el.innerHTML=`<span>${label(c)}</span>`;el.title=`${c.color} ${c.value}`;if(!big)el.onclick=()=>{if(!state||state.turn!==state.you)return toast("Wait for your turn.");if(c.color==="wild"){pendingIndex=idx;$("colorModal").classList.remove("hidden");}else socket.emit("play",{index:idx});};return el;}
function render(){if(!state)return;
$("modeLabel").textContent=state.mode==="mercy"?"NO MERCY":"NORMAL";
$("oppName").textContent=state.players[1-state.you].name;
$("oppCount").textContent=`${state.opponentCount} cards`;
$("yourName").textContent=`${state.players[state.you].name.toUpperCase()} · YOUR HAND`;
$("turnLabel").textContent=state.status==="finished"?"GAME OVER":state.turn===state.you?"YOUR TURN":"OPPONENT'S TURN";
$("status").textContent=state.message+(state.drawStack?` · Draw penalty: ${state.drawStack}`:"");
$("topCard").replaceWith(cardNode(state.top,-1,true));$("topCard").id="topCard";
$("currentColor").textContent=`CURRENT COLOR: ${state.currentColor.toUpperCase()}`;
$("hand").innerHTML="";state.hand.forEach((c,i)=>$("hand").appendChild(cardNode(c,i)));
$("draw").disabled=state.status!=="playing"||state.turn!==state.you;
$("pass").disabled=state.status!=="playing"||state.turn!==state.you||state.drawStack>0;
if(state.status==="finished")toast(state.winner===state.you?"You win!":"Your opponent wins!");
if(state.status==="waiting")$("status").textContent="Share the room code with your friend. Waiting for player 2…";
}
document.querySelectorAll(".colorChoices button").forEach(b=>b.onclick=()=>{if(pendingIndex!==null)socket.emit("play",{index:pendingIndex,color:b.dataset.color});pendingIndex=null;$("colorModal").classList.add("hidden");});
