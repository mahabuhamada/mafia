'use strict';
// A single unlocked AudioContext also plays calls triggered by the night timer.
const tableAudio = (() => {
 const clips=new Map();
 const active=new Set();
 let engine=null, revision=0, effectsRevision=0;
 function unlock(){
   try{
     if(!engine)engine=new (window.AudioContext||window.webkitAudioContext)();
     if(engine.state!=='running')return engine.resume().then(()=>engine.state==='running',()=>false);
     return Promise.resolve(true);
   }catch{return Promise.resolve(false)}
 }
 function buffer(key){
   if(!clips.has(key)){
     const pending=fetch('assets/audio/'+key+'.mp3?v=hala-ratabat').then(r=>{
       if(!r.ok)throw Error('Missing audio clip');
       return r.arrayBuffer();
     }).then(bytes=>engine.decodeAudioData(bytes));
     clips.set(key,pending);
     pending.catch(()=>clips.delete(key));
   }
   return clips.get(key);
 }
 function stop(){
   revision++;effectsRevision++;
   for(const node of active){try{node.stop()}catch{}}
   active.clear();
 }
 function playBuffer(clip,when,gain){
   const node=engine.createBufferSource(),level=engine.createGain();
   node.buffer=clip;level.gain.value=gain;
   node.connect(level);level.connect(engine.destination);active.add(node);
   node.onended=()=>{active.delete(node);node.disconnect();level.disconnect()};
   node.start(when);
 }
 async function announce(keys){
   stop();
   if(!keys.length||!engine||document.hidden)return;
   const current=revision;
   try{
     const loadClip=clip=>{
       const {key,fallback}=typeof clip==='string'?{key:clip}:clip;
       return buffer(key).catch(()=>fallback?buffer(fallback).catch(()=>null):null);
     };
     const [buffers,ready]=await Promise.all([Promise.all(keys.map(loadClip)),unlock()]);
     if(!ready)return;
     if(current!==revision||document.hidden||engine.state!=='running')return;
     let at=engine.currentTime+.025;
     for(const clip of buffers.filter(Boolean)){playBuffer(clip,at,1);at+=clip.duration+.025}
   }catch{/* Every announcement also has an on-screen instruction. */}
 }
 async function effect(key){
   if(!engine||document.hidden)return;
   const current=effectsRevision;
   try{const clip=await buffer('sfx/'+key);if(current===effectsRevision&&engine.state==='running'&&!document.hidden)playBuffer(clip,engine.currentTime,.65)}catch{}
 }
 return {unlock,announce,effect,stop,get context(){return engine}};
})();
const playerRecordings=new Map([
 ['عبدالله','abdallah'],['يوسف','yousef'],['محمود','mahmoud'],['محمد','mohammad'],
 ['براء','baraa'],['صهيب','sohaib'],['زياد','ziad'],['عزالدين','ezzeldin'],['منير','mounir'],['سينا','sina']
]);
function seatCall(game,prefix,id){
 const spelling=(game.names[id]||'').replace(/[\s\u0640\u064B-\u065F]/g,'');
 const recording=playerRecordings.get(spelling);
 return recording?['voice/'+prefix,'names/'+recording]:[];
}
function screenAudio(game,previous){
 const voice=(...keys)=>keys.map(key=>'voice/'+key);
 const call=(prefix,id)=>{
   const named=seatCall(game,prefix,id);
   if(named.length)return named;
   if(prefix==='pass-to')return voice('pass-generic');
   if(prefix==='discuss')return voice('discuss-generic');
   return [];
 };
 const result=(prefix,id,winner)=>{
   const named=call(prefix,id);
   const base=['sfx/reveal',...(named.length?named:voice('reveal'))];
   const medicOut=Number.isInteger(game.medic)&&id===game.medic&&!game.alive.includes(id);
   if(medicOut)base.push('voice/medic-out');
   if(winner)return [...base,...voice(winner),'sfx/claps',...(winner==='mafia-win'?['banter/mafia']:[])];
   return medicOut||mafiaTeam(game).includes(id)?base:[...base,'banter/'+(prefix==='night-out'?'wink':'innocent')];
 };
 switch(game.page){
   case 'home':return voice('welcome');
   case 'setup':return game.autoDeal?voice('setup'):voice('setup','deal');
   case 'passHand':return [...(game.passIndex===0?voice('register'):[]),...call('pass-to',game.passIndex)];
   case 'passPick':return ['sfx/flip',...voice('flip')];
   case 'roleHand':return [...(game.passIndex===0?[...(game.autoDeal?['sfx/shuffle']:[]),...voice('keep-secret')]:[]),...call('pass-to',game.passIndex)];
   case 'roleReveal':return ['sfx/flip',...voice('keep-secret')];
   case 'passRetry':return voice('duplicate');
   case 'passDiscussion':return ['sfx/phase',...call('discuss',game.starter)];
   case 'passFinal':case 'direct':
     if(game.manualTie?.length===2)return ['sfx/gavel',...voice('vote')];
     return game.page==='passFinal'?['sfx/gavel','banter/closing',...voice('vote')]:voice('vote');
   case 'manualTie':return ['banter/draw',...voice('tie')];
   case 'voteMode':return ['sfx/gavel','banter/closing',...voice('vote')];
   case 'passResult':return result('voted-out',game.accused,gameWinner(game));
   case 'nightStage':return ['sfx/phase',...(game.nightPhase==='attack'?['voice/night',game.sharedNight?{key:'voice/attack-silence',fallback:'voice/attack'}:'voice/attack']:game.nightPhase==='heal'?voice('heal'):[{key:'voice/silence'}])];
   case 'sniperTarget':case 'boyTarget':return ['sfx/phase',...voice('pick')];
   case 'powerResult':{
     const winner=gameWinner(game);
     if(winner)return ['sfx/reveal',...voice(winner),'sfx/claps'];
     return ['sfx/reveal',...voice('reveal')];
   }
   case 'nightHand':return call('pass-to',game.alive[game.passIndex]);
   case 'nightPick':return voice('pick');
   case 'nightReveal':return voice('reveal');
   case 'passMorning':return game.hit===game.save?['sfx/reveal',...voice('safe'),'banter/saved']:result('night-out',game.hit,gameWinner(game));
   case 'ready':case 'resume':return voice('night');
   case 'pause':return voice('sleep');
   case 'absent':return ['sfx/phase'];
   case 'secret':return voice(game.turn==='mafia'?'mafia-wake':'medic-wake');
   case 'talk':return [...(game.lap===2 && game.cursor===0?voice('defense'):[]),...call('discuss',game.alive[game.cursor])];
   case 'vote':return [...(game.cursor===0?voice('vote'):[]),...call('pass-to',game.alive[game.cursor])];
   case 'tie':return ['banter/draw',...voice('tie')];
   case 'tableTie':return ['banter/draw',...voice('tie-again')];
   case 'end':return [...(previous==='pause'?voice('wake'):[]),...result(previous==='pause'?'night-out':'voted-out',game.eliminated,gameWinner(game))];
   case 'news':
     if(game.newsTitle==='استمرّ التعادل')return voice('tie-again');
     if(game.newsTitle==='نعيد التعارف')return voice('wake','duplicate');
     if(game.next==='ready')return Number.isInteger(game.resultSeat)?result('voted-out',game.resultSeat):voice('night');
     if(game.newsTitle==='صحصحوا يا جماعة')return voice('wake');
     return game.hit===game.save?[...voice('wake','safe'),'banter/saved']:[...voice('wake'),...result('night-out',game.hit)];
   default:return [];
 }
}
