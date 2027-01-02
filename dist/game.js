'use strict';
const main=document.querySelector('#main'), book=document.querySelector('#book');
const key='laylat-mafia-table-1';
const minPlayers=5,maxPlayers=12;
const suggestedNames=['عبدالله','يوسف','محمود','محمد','براء','صهيب','زياد','عزالدين','منير','سينا'];
let suggestedSeat=null;
const fresh=()=>({count:8,deckVersion:2,twoMafia:false,photoDeck:false,secondMafia:'silencer',secondMafiaEnabled:true,thirdMafiaEnabled:false,medicEnabled:true,extraRoles:[],sheikh:null,mode:'classic',autoDeal:false,narration:true,baraaJoke:true,page:'home',names:[],alive:[],round:1,mafia:null,medic:null,selfUsed:false});
let g=fresh();
try{const data=JSON.parse(sessionStorage.getItem(key));if(data?.page==='setup' && Array.isArray(data.names) && Number.isInteger(data.count) && data.count>=minPlayers && data.count<=maxPlayers)g={...fresh(),...data};else if(data?.names?.length>=minPlayers && data.names.length<=maxPlayers && Array.isArray(data.alive))g={...fresh(),deckVersion:data.deckVersion??1,count:data.names.length,...data}}catch{}
let selected=null, timer=null, lock=null, nightActive=false;
const privatePages=['pause','secret','absent'];
const passingPhases=[
 ['تسجيل',['passHand','passPick','passRetry','roleHand','roleReveal']],
 ['نقاش',['passDiscussion','sniperTarget']],
 ['تصويت',['passFinal','passResult','manualTie','tableTie']],
 ['ليل',['nightStage','nightHand','nightPick','nightReveal']],
 ['نتيجة',['passMorning','boyTarget','powerResult']]
];
const classicPhases=[
 ['ليل',['ready','resume','pause','secret','absent']],
 ['نقاش',['talk']],
 ['تصويت',['voteMode','vote','tie','direct','manualTie','tableTie']],
 ['نتيجة',['news','end']]
];
function phaseHeader(){
 const phases=g.mode==='pass'?passingPhases:classicPhases;
 const active=g.page==='passResult'&&gameWinner(g)?phases.length-1:phases.findIndex(([,pages])=>pages.includes(g.page));
 if(active<0)return '';
 const concealed=['passHand','passPick','roleHand','roleReveal','nightHand','nightPick','pause','secret','absent'].includes(g.page);
 if(concealed){
   const total=g.page.startsWith('night')?g.alive.length:g.count;
   const position=g.page.startsWith('night')||g.mode==='pass'?g.passIndex+1:null;
   const progress=position?'<progress value="'+position+'" max="'+total+'" aria-label="تمريرة '+position+' من '+total+'"></progress>':'';
   return '<div class="phaseBar privatePhase"><span>شاشة خاصة</span>'+progress+'</div>';
 }
 return '<div class="phaseBar"><ol aria-label="مراحل الجولة">'+phases.map(([label],i)=>
   '<li '+(i===active?'aria-current="step"':'')+'>'+label+'</li>'
 ).join('')+'</ol><span class="roundTag">جولة '+g.round+'</span></div>';
}
// A reload or a return from the lock screen needs a fresh audio gesture.
if(privatePages.includes(g.page)){g.page='resume'}
// Older pass-mode sessions recorded roles, not individual cards.
if(g.mode==='pass' && !g.cardDeckVersion && !['home','setup','end'].includes(g.page)){
 g.cardDeckVersion=1;
 if(Number.isInteger(g.mafia)){delete g.claims;g.page='passFinal'}
 else{g.alive=g.names.map((_,i)=>i);g.claims=[];g.passIndex=0;g.page='passHand'}
}
if(g.page==='passPick')g.page='passHand';
if(g.page==='roleReveal')g.page='roleHand';
if(g.page==='nightPick')g.page='nightHand';
if(g.page==='passFinal' && g.starter===undefined && g.alive.length>2){
 g.starter=randomItem(g.alive.filter(id=>id!==g.silenced));g.page='passDiscussion';store();
}
// Earlier verdict screens saved the accused before removing their seat.
if(g.page==='passResult' && g.alive.includes(g.accused)){
 g.alive=g.alive.filter(id=>id!==g.accused);
 store();
}
// A saved night from an older game may still point at the retired healing phase.
if(!g.alive.includes(g.medic)){
 if(g.nightPhase==='heal' && ['nightStage','nightHand','nightPick','nightReveal'].includes(g.page)){
   g.nightPhase='attack';g.save=null;g.page='nightReveal';delete g.nightNames;store();
 }
 if(g.page==='resume' && !g.intro && g.turn==='medic'){g.turn='dawn';g.save=null;store()}
}
const escapeHTML=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const name=id=>escapeHTML(g.names[id]);
const action=(id,label,cls='primary')=>'<button class="'+cls+'" data-act="'+id+'">'+label+'</button>';
const panel=(tag,title,desc,body,extraClass='')=>'<section class="panel '+extraClass+'"><div class="meta">'+tag+'</div><h1>'+title+'</h1><p>'+desc+'</p>'+body+'</section>';
const guide='<div class="guide"><div>نغمة واحدة · المافيا تفتح عيونها</div><div>نغمتان · بنت الإسعاف تفتح عيونها</div><div>ثلاث نغمات · الكل يصحى</div></div>';
function store(){try{sessionStorage.setItem(key,JSON.stringify(g))}catch{}}
const baraaLine='براء، رَطَبَتْ القعدة!';
const baraaRounds=[
 'براء، رَطَبَتْ القعدة قبل ما يبدأ التحقيق!',
 'براء، مين جاب الرُّطَب على طاولة المافيا؟',
 'براء، رَطَبَتْ القعدة، بس التهمة لسه ناشفة!',
 'يا براء، الرُّطَب اختفى. في شاهد؟',
 'براء، رَطَبَتْ القعدة. خلّوا شوية لآخر الجولة!',
 'براء، الرُّطَب عالطاولة. مين عليه الدور يحكي؟',
 'براء، حتى الحكم رطّب من كثر هالقعدة!',
 'براء، رَطَبَتْ القعدة. هسّا مين معه الدليل؟'
];
function isBaraa(seat){
 return (g.names[seat]||'').trim().split(/\s+/)[0].replace(/[\u0640\u064B-\u065F]/g,'')==='براء';
}
function hasBaraaRound(){
 return g.mode==='pass' && g.baraaJoke && g.names.some((_,seat)=>isBaraa(seat));
}
function baraaRoundIndex(){return (Math.max(1,g.round)-1)%baraaRounds.length;}
function roundBanter(){
 return hasBaraaRound()?'<p class="baraaLine">'+baraaRounds[baraaRoundIndex()]+'</p>':'';
}
function isBaraaCardTurn(game){
 return game.baraaJoke && (game.page==='passHand'||(game.autoDeal&&game.page==='roleHand')) &&
   isBaraa(game.passIndex);
}
function go(page){
 const previous=g.page;
 clearTimeout(timer);selected=null;g.page=page;
 const newBaraaRound=page==='passDiscussion'&&hasBaraaRound()&&g.baraaLastRound!==g.round;
 if(newBaraaRound)g.baraaLastRound=g.round;
 store();render();window.scrollTo(0,0);
 const sequence=g.narration?screenAudio(g,previous):[];
 if(g.narration && ['nightPick','passPick','secret','vote','direct','passFinal'].includes(previous) && !document.hidden)sequence.unshift('sfx/confirm');
 if(g.narration && isBaraaCardTurn(g))sequence.push('banter/baraa-card-joke');
 if(g.narration && newBaraaRound)sequence.push({key:'banter/baraa-round-'+String(baraaRoundIndex()+1).padStart(2,'0')});
 tableAudio.announce(sequence);
}
function choices(ids,label=name){return '<div class="choices">'+ids.map(id=>'<button class="choice" aria-pressed="false" data-id="'+id+'">'+label(id)+'</button>').join('')+'</div><button class="primary" data-act="confirm" disabled>تأكيد الاختيار</button><div id="err" role="status"></div>'}
function manualVotePage(){return g.mode==='pass'?'passFinal':'direct'}
function manualTieSeats(){return (g.manualTie||[]).filter(id=>g.alive.includes(id))}
function manualVoting(){
 const runoff=manualTieSeats();
 const active=runoff.length===2;
 const tool=active?action('tableTie','استمرّ التعادل','secondary'):action('openManualTie','إعادة التصويت عند التعادل','secondary');
 const otherActions=g.mode==='classic'?'<div class="actions directTools">'+action('voteMode','تغيير طريقة التصويت','secondary')+'</div>':'';
 return panel(
   g.mode==='pass'?'قرار الفريق · الباقيين '+g.alive.length:'تصويت الطاولة',
   active?'إعادة التصويت':'مين اخترتوا يطلع؟',
   active?'صوّتوا بين الاسمين المتعادلين، وبعدين أكّدوا اسم اللي اخترتوه.':'صوّتوا بينكم، وبعدين اختاروا اسم اللاعب اللي رح يطلع وأكّدوه.',
   '<div class="voteTopActions">'+tool+'</div>'+(g.mode==='pass'?dayNotices():'')+choices(active?runoff:g.alive)+otherActions
 );
}
function manualTiePicker(){
 const seats=manualTieSeats();
 const options=g.alive.map(id=>{
   const pressed=seats.includes(id);
   return '<button type="button" class="choice'+(pressed?' on':'')+'" aria-pressed="'+pressed+'" data-tied-id="'+id+'">'+name(id)+'</button>';
 }).join('');
 return '<div class="choices" role="group" aria-label="الأسماء المتعادلة">'+options+'</div>'+
   '<p role="status">حدّدتوا '+seats.length+' من ٢</p><div class="actions">'+
   '<button class="primary" type="button" data-act="beginManualRunoff" '+(seats.length===2?'':'disabled')+'>ابدؤوا إعادة التصويت</button>'+
   action('cancelManualTie','رجوع للتصويت','secondary')+'</div>';
}
const jack=11,queen=12,mafiaAce=13,king=14,silencer=15,citizen=16,mayor=17,sniper=18,goodBoy=19,referee=20;
const roleCards={
 [king]:['شيخ المافيا','02-mafia-chief','يقود المافيا ويختار ضحيّة الليل.'],
 [silencer]:['مافيا التسكيت','04-mafia-silencer','تختار لاعب يسكت في النهار التالي.'],
 [citizen]:['عضو صالح','09-citizen','المقاعد المتبقية كلها مواطنين.'],
 [mafiaAce]:['المافيا','03-mafia','يستلم قيادة المافيا إذا طلع الشيخ.'],
 [queen]:['إسعاف الصالحين','07-citizen-medic','يحمي لاعب بالليل، ويقدر يحمي حاله مرّة واحدة.'],
 [mayor]:['عمدة الصالحين','05-citizen-mayor','إذا كشف كرته، صوته بيصير بثلاثة.'],
 [sniper]:['قناص الصالحين','06-citizen-sniper','طلقة واحدة. إذا اختار صالح، بيطلعوا الاثنين.'],
 [goodBoy]:['الولد الصالح','08-good-boy','لما يطلع، بيختار لاعب يطلع معه.'],
 [referee]:['الحكم','01-judge','كرت للحكم اللي بيدير الطاولة خارج توزيع اللاعبين.']
};
const optionalRoles=[mayor,sniper,goodBoy];
const minThreeMafia=7;
function secondMafiaRole(){return g.secondMafia==='regular'?mafiaAce:silencer;}
function thirdMafiaRole(){return secondMafiaRole()===silencer?mafiaAce:silencer;}
function hasThirdMafia(){return g.secondMafiaEnabled&&g.thirdMafiaEnabled&&g.count>=minThreeMafia;}
function baseRoles(){
 return [king,...(g.secondMafiaEnabled?[secondMafiaRole()]:[]),...(hasThirdMafia()?[thirdMafiaRole()]:[]),...(g.medicEnabled?[queen]:[])];
}
function roleCapacity(){return g.count-baseRoles().length;}
function extraRoleCapacity(){return roleCapacity()-(g.secondMafiaEnabled?0:1);}
function configuredRoles(){
 return g.extraRoles.filter(rank=>optionalRoles.includes(rank)).slice(0,extraRoleCapacity());
}
function deckSettings(open){
 const extras=configuredRoles(), citizens=roleCapacity()-extras.length;
 const citizensReserved=extraRoleCapacity()===extras.length;
 const third=hasThirdMafia();
 const thirdUnavailable=!g.secondMafiaEnabled||g.count<minThreeMafia||(!third&&citizens===0);
 const thirdNote=!g.secondMafiaEnabled?'فعّل مقعد المافيا الثاني أولًا':g.count<minThreeMafia?'من ٧ لاعبين':thirdUnavailable?'المقاعد ممتلئة':cardName(thirdMafiaRole());
 const tiles=(ranks,editable)=>ranks.map(rank=>{
   const [label,,description]=roleCards[rank];
   const active=extras.includes(rank);
   const blocked=!active&&citizensReserved;
   const qty=rank===citizen?citizens:1;
   const content=cardImage(rank)+'<span class="deckRoleCopy"><strong>'+label+'</strong>'+(editable?'<small>'+description+'</small>':'')+'</span>';
   if(rank===secondMafiaRole()){
     return '<button type="button" class="deckRole fixedRole baseToggle" data-second-toggle aria-label="مقعد المافيا الثاني" aria-pressed="'+g.secondMafiaEnabled+'">'+content+
       '<span class="roleCount">'+(g.secondMafiaEnabled?'مفعّل':'للمواطنين')+'</span></button>';
   }
   if(rank===queen){
     const enabled=g.medicEnabled;
     const full=!enabled&&citizensReserved;
     return '<button type="button" class="deckRole fixedRole baseToggle" data-base-role="'+rank+'" aria-label="'+label+'" aria-pressed="'+enabled+'" '+(full?'disabled':'')+'>'+content+
       '<span class="roleCount">'+(enabled?'مفعّل':full?'لا يوجد مقعد':'متوقّف')+'</span></button>';
   }
   if(!editable)return '<div class="deckRole fixedRole" title="'+description+'">'+content+'<span class="roleCount">'+qty+'</span></div>';
   const hint=blocked?'المقاعد ممتلئة':active?'مُضاف':'أضف';
   return '<button type="button" class="deckRole optionalRole" data-role-toggle="'+rank+'" aria-pressed="'+active+'" '+(blocked?'disabled':'')+'>'+content+'<span class="roleCount">'+hint+'</span></button>';
 }).join('');
 return '<section class="setupSection roleSetup" aria-labelledby="deckTitle"><h2 id="deckTitle">توزيعة الكروت</h2>'+
 '<div class="deckRoleGrid baseDeck">'+tiles([king,secondMafiaRole(),queen,citizen],false)+'</div>'+
 '<fieldset class="setupMode secondMafia" '+(g.secondMafiaEnabled?'':'disabled')+'><legend>المقعد الثاني للمافيا</legend><div class="segments">'+
 [['silencer','مافيا التسكيت'],['regular','المافيا']].map(([value,label])=>
   '<label><input type="radio" name="secondMafia" id="second-'+value+'" value="'+value+'" '+(value===g.secondMafia?'checked':'')+'><span>'+label+'</span></label>'
 ).join('')+'</div></fieldset>'+
 '<label class="settingToggle thirdMafia"><input id="thirdMafia" type="checkbox" '+(third?'checked':'')+' '+(thirdUnavailable?'disabled':'')+'><span>مافيا ثالثة<small>'+thirdNote+'</small></span></label>'+
 '<details id="optionalDeck" class="setupDetails" '+(open.includes('optionalDeck')?'open':'')+'><summary>أدوار اختيارية<span class="detailCount">'+(extras.length?extras.length+' مضافة':'')+'</span></summary>'+
 '<div class="detailBody"><p>كل دور إضافي بياخد مقعد مواطن.</p><div class="deckRoleGrid extraDeck">'+tiles(optionalRoles,true)+'</div></div></details>'+
 '<details id="judgeCard" class="setupDetails refereeCard" '+(open.includes('judgeCard')?'open':'')+'><summary>كرت الحكم</summary><div class="detailBody"><div class="deckRole">'+cardImage(referee)+'<span>'+roleCards[referee][2]+'</span></div></div></details></section>';
}
function usesLegacyDeck(){return g.deckVersion===1 && g.count===12 && !g.twoMafia}
function mafiaTeam(game){return [game.mafia,game.sheikh,game.silencer].filter(id=>Number.isInteger(id)&&id>=0)}
function gameWinner(game){
 if(game.pendingBoy)return null;
 const members=mafiaTeam(game).filter(id=>game.alive.includes(id)).length;
 if(members===0)return 'citizens-win';
 return members*2>=game.alive.length?'mafia-win':null;
}
function nightLeader(){return [g.sheikh,g.mafia,g.silencer].find(id=>g.alive.includes(id))}
function deckRanks(count){
 if(g.photoDeck){
   // A game already in progress keeps the roles distributed by its original version.
   if(g.page!=='setup' && [1,2].includes(g.cardDeckVersion)){
     const legacy=[king];
     if(g.cardDeckVersion===1||g.silencerEnabled!==false)legacy.push(silencer);
     if(g.cardDeckVersion===2&&g.medicEnabled)legacy.push(queen);
     legacy.push(...g.extraRoles.filter(rank=>rank===mafiaAce||(rank===queen&&g.cardDeckVersion===1)||optionalRoles.includes(rank)));
     return legacy.length<count?[...legacy,citizen]:legacy;
   }
   const base=baseRoles(),extras=configuredRoles();
   return [...base,...extras,...(base.length+extras.length<count?[citizen]:[])];
 }
 const numbers=Array.from({length:count-(g.twoMafia?3:2)},(_,i)=>i===9&&usesLegacyDeck()?1:i+2);
 return [...numbers,queen,mafiaAce,...(g.twoMafia?[king]:[])];
}
function cardName(card){
 if(g.photoDeck && roleCards[card])return roleCards[card][0];
 if(card===queen)return 'بنت الكوبي';
 if(card===mafiaAce)return usesLegacyDeck()?'الجوكر':'قص الكوبي';
 if(card===jack)return 'ولد الكوبي';
 if(card===king)return 'الشايب · شيخ المافيا';
 return (card===1?'آس':card)+' الكوبي';
}
function cardImage(card){
 if(g.photoDeck && roleCards[card])return '<img class="deckFace photoFace" src="assets/role-cards/'+roleCards[card][1]+'.webp" alt="'+cardName(card)+'" draggable="false">';
 const filename=card===queen?'Q':card===mafiaAce?(usesLegacyDeck()?'joker':'1'):card===king?'K':card===jack?'J':card;
 return '<img class="deckFace" src="assets/deck/'+filename+'.svg" alt="'+cardName(card)+'" draggable="false">';
}
function shownCard(id){
 if(g.photoDeck)return g.claims?.[id];
 if(id===g.mafia)return mafiaAce;
 if(id===g.sheikh)return king;
 if(id===g.medic)return queen;
 return g.claims?.[id]??g.revealedRanks?.[id];
}
function exitCard(id){
 if(!Number.isInteger(id)||g.alive.includes(id))return '';
 const rank=shownCard(id);
 if(rank!==undefined){
   const note=id===g.medic && !gameWinner(g) ? '<p class="resultNote">من الليلة ما في لفة شفاء.</p>' : '';
   return '<figure class="exitProfile">'+cardImage(rank)+'<figcaption><strong>'+name(id)+'</strong><span>'+cardName(rank)+'</span></figcaption></figure>'+note;
 }
 // The eyes-closed game registers the special roles but never sees citizens’ physical cards.
 const ranks=deckRanks(g.count).filter(r=>r<queen);
 return '<p>يا '+name(id)+'، اختار صورة كرتك عشان تكشفه للطاولة.</p><div class="deckGrid">'+ranks.map(r=>'<button class="choice faceChoice" data-show-rank="'+r+'" data-seat="'+id+'">'+cardImage(r)+'</button>').join('')+'</div>';
}
function randomItem(items){return items[Math.floor(Math.random()*items.length)]}
function shuffled(items){
 const copy=[...items];
 for(let i=copy.length-1;i>0;i--){
   const j=Math.floor(Math.random()*(i+1));
   [copy[i],copy[j]]=[copy[j],copy[i]];
 }
 return copy;
}
function tableCards(){
 const roles=deckRanks(g.count);
 if(!g.photoDeck)return roles;
 const special=roles.filter(rank=>rank!==citizen);
 return [...special,...Array(g.count-special.length).fill(citizen)];
}
function openCardSelection(){
 const cards=tableCards(),previous=g.cardOrder;
 let order=shuffled(cards);
 if(previous?.length===cards.length){
   // Identical citizens may repeat in a slot. Every distinct role must move.
   const reused=arr=>arr.some((rank,i)=>rank!==citizen&&rank===previous[i]);
   for(let attempt=0;attempt<20&&reused(order);attempt++)order=shuffled(cards);
   if(reused(order))order=[...previous.slice(1),previous[0]];
 }
 g.cardOrder=order;go('passPick');
}
const cardBack='<img src="assets/role-cards/mafia-card-back.webp" alt="" draggable="false">';
function pressToSee(content){
 return '<button type="button" class="holdReveal" data-hold-reveal aria-label="اضغط مطوّلًا للكشف">'+
 '<span class="concealedFace" aria-hidden="true">'+cardBack+'<span>اضغط مطوّلًا للكشف</span></span>'+
 '<span class="peekContent" hidden>'+content+'</span></button>';
}
function privateCardPicker(){
 const accents=shuffled(g.cardOrder.map((_,i)=>i%2===0?'ember':'jade'));
 const cards=g.cardOrder.map((rank,i)=>'<button type="button" class="registerCard '+accents[i]+'" data-register-card="'+i+'" aria-label="'+cardName(rank)+'"><span class="registerArt">'+cardImage(rank)+'</span><span class="registerTitle" aria-hidden="true">'+cardName(rank)+'</span></button>').join('');
 return '<div class="registerGrid" role="group" aria-label="كروت التسجيل">'+cards+'</div>';
}
function cardPicker(){
 if(g.photoDeck)return privateCardPicker();
 const buttons=g.cardOrder.map(card=>'<button class="choice faceChoice" data-id="'+card+'" aria-pressed="false">'+cardImage(card)+'</button>').join('');
 return '<div class="deckGrid">'+buttons+'</div><button class="primary" data-act="confirm" disabled>تأكيد كرتي</button>';
}
function handoff(tag,seat,description,act,button,extra=''){
 return panel(tag,'مرّر الجوال إلى '+name(seat),description,
   '<div class="handoffArt" aria-hidden="true">'+cardBack+'</div>'+extra+action(act,button),'handoffPanel');
}
function nameSuggestions(){
 const buttons=suggestedNames.map(n=>'<button type="button" class="nameChip" data-suggestion="'+n+'">'+n+'</button>').join('');
 return '<section class="nameSuggestions" aria-label="أسماء مقترحة"><div class="suggestHead"><button type="button" class="secondary" data-act="fillNames">تعبئة المقاعد الفاضية</button></div><div class="nameChips">'+buttons+'</div><small id="seatHint"></small></section>';
}
function updateSuggestions(){
 const fields=[...main.querySelectorAll('.inputs input')];
 const used=new Set(fields.map(field=>field.value.trim()).filter(Boolean));
 const target=fields.find(field=>field.name===suggestedSeat)||fields.find(field=>!field.value.trim());
 main.querySelectorAll('[data-suggestion]').forEach(button=>{button.disabled=!target||used.has(button.dataset.suggestion)});
 main.querySelector('[data-act="fillNames"]').disabled=!fields.some(field=>!field.value.trim())||suggestedNames.every(n=>used.has(n));
 const position=fields.indexOf(target);
 main.querySelector('#seatHint').textContent=target?'الاسم اللي بتضغطه بيروح للمقعد '+(position+1)+'، وبتقدر تحدّد مقعد ثاني.':'لتعديل اسم، اختار مقعده.';
 return {fields,used,target};
}
function setupReaction(){
 if(!g.narration)return;
 const filled=g.names.slice(0,g.count).filter(n=>n?.trim()).length;
 if(filled===g.count && new Set(g.names.slice(0,g.count).map(n=>n.trim())).size===g.count)tableAudio.announce(['sfx/shuffle','banter/full-table']);
 else if(filled===g.count-1)tableAudio.announce(['banter/empty-seat']);
}
function applySuggestion(value){
 const {fields,used,target}=updateSuggestions();
 if(value){
   if(!target||used.has(value))return;
   target.value=value;
 }else{
   const remaining=suggestedNames.filter(n=>!used.has(n));
   for(const field of fields){if(!field.value.trim()&&remaining.length)field.value=remaining.shift()}
 }
 fields.forEach((field,i)=>{g.names[i]=field.value});
 suggestedSeat=null;store();updateSuggestions();setupReaction();
}
const discussionRemarks={
 'eyebrows':'كل واحد عرف كرته؟ اللي عم يطلّع بوجوه الناس من هسّا… ريّح حواجبك شوي.',
 'first-accusation':'طاولة كاملة، ولا حدا عنده كلمة؟ طيّب، مين عنده أول اتّهام؟',
 'proof':'«حاسس إنّه هو»… ماشي يا حضرة المحقّق. في دليل غير الإحساس؟'
};
function judgeComment(){
 if(!['talk','passDiscussion'].includes(g.page))return;
 const options=Object.keys(discussionRemarks);
 let remaining=(g.remarksLeft||[]).filter(key=>options.includes(key));
 if(!remaining.length){
   remaining=shuffled(options);
   if(remaining[0]===g.lastRemark)remaining.push(remaining.shift());
 }
 const key=remaining.shift();
 g.remarksLeft=remaining;g.lastRemark=key;store();
 document.querySelector('#judgeLine').textContent=discussionRemarks[key];
 if(g.narration)tableAudio.announce(['sfx/pencil','banter/'+key]);
}
function render(){
 document.querySelector('#legacyRules').hidden=g.mode!=='classic'||['home','setup'].includes(g.page);
 document.querySelector('#rules').hidden=privatePages.includes(g.page)||g.page==='resume'||g.page==='passPick'||g.page==='nightPick'||g.page==='roleReveal';
 let html='';
 switch(g.page){
 case 'home':html='<section class="hero"><div><div class="meta"><span>5–12 لاعب</span><span>تلفون واحد</span></div><h1>ليلة مافيا</h1><p>العبوا بكروتكم أو خلّوا اللعبة توزّع الأدوار عليكم.</p><div class="actions">'+action('setupAuto','التوزيع التلقائي')+action('setupPass','مع كروت فعلية','secondary')+'</div></div><div class="cards photoHero" aria-hidden="true"><img src="assets/role-cards/04-mafia-silencer.webp" alt=""><img src="assets/role-cards/mafia-card-back.webp" alt=""><img src="assets/role-cards/02-mafia-chief.webp" alt=""></div></section>';break;
 case 'setup':{
 const countOptions=Array.from({length:maxPlayers-minPlayers+1},(_,i)=>i+minPlayers).map(n=>'<option value="'+n+'" '+(n===g.count?'selected':'')+'>'+n+'</option>').join('');
 const fields=Array.from({length:g.count},(_,i)=>'<label>'+(i+1)+'<input name="p'+i+'" aria-label="اسم اللاعب '+(i+1)+'" maxlength="28" autocomplete="off" placeholder="اللاعب '+(i+1)+'" value="'+escapeHTML(g.names[i]||'')+'"></label>').join('');
 if(g.mode==='classic'){g.mode='pass';g.autoDeal=true}
 g.photoDeck=true;
 const method=g.autoDeal?'auto':'pass';
 const open=['optionalDeck','judgeCard','tablePreferences','suggestedPlayerNames'].filter(id=>main.querySelector('#'+id)?.open);
 const modeControl='<fieldset class="setupMode"><legend>طريقة اللعب</legend><div class="segments">'+
 [['auto','توزيع تلقائي'],['pass','كروت فعلية']].map(([value,label])=>
   '<label><input type="radio" name="tableMode" id="mode-'+value+'" value="'+value+'" '+(value===method?'checked':'')+'><span>'+label+'</span></label>'
 ).join('')+'</div></fieldset>';
 const deck=deckSettings(open);
 const setting='<label class="settingToggle"><input id="baraaJoke" type="checkbox" '+(g.baraaJoke?'checked':'')+'><span>نهفة براء<small>رَطَبَتْ القعدة</small></span></label>';
 const methodHint=g.autoDeal?'اللعبة بتوزّع الأدوار عشوائيًا، وكل لاعب بيشوف دوره على الجوال.':'وزّعوا كروتكم، وكل لاعب بيسجّل كرته على الجوال.';
 html=panel('تجهيز الطاولة','مين معنا الليلة؟','اختاروا طريقة اللعب ورتّبوا الأسماء حسب القعدة.',
 '<form id="names"><div class="setupLayout"><div class="setupOptions">'+
 '<section class="setupSection tableOptions">'+modeControl+'<p class="methodHint">'+methodHint+'</p><label class="tableCount" for="playerCount"><span>عدد اللاعبين</span><span class="selectWrap"><select id="playerCount">'+countOptions+'</select></span></label></section>'+
 deck+'<details id="tablePreferences" class="setupDetails preferences" '+(open.includes('tablePreferences')?'open':'')+'><summary>إعدادات إضافية</summary><div class="detailBody">'+setting+'</div></details></div>'+
 '<section class="setupSection playerSetup" aria-labelledby="playersTitle"><h2 id="playersTitle">أسماء اللاعبين</h2><div class="inputs">'+fields+'</div>'+
 '<p>الاسم الفاضي بياخد رقم مقعده.</p><details id="suggestedPlayerNames" class="setupDetails" '+(open.includes('suggestedPlayerNames')?'open':'')+'><summary>أسماء مقترحة</summary><div class="detailBody">'+nameSuggestions()+'</div></details></section></div>'+
 '<div class="setupFooter"><div id="err" role="alert"></div><button class="primary" type="submit">'+(g.autoDeal?'وزّعوا الأدوار':'تثبيت اللاعبين')+'</button></div></form>','setupPanel');break}
 case 'passHand':html=handoff('تسجيل الكروت · '+(g.passIndex+1)+' من '+g.count,g.passIndex,'خلّي الشاشة باتجاهك لما يصير الجوال بإيدك.','openPass','الجوال معي',isBaraaCardTurn(g)?'<p class="baraaLine">'+baraaLine+'</p>':'');break;
 case 'passPick':html=panel('اختيار خاص','أيّ كرت معك؟',g.photoDeck?'المس كرتك لتسجّله فورًا.':'اضغط على صورة كرتك وأكّد اختيارك.',cardPicker(),'registrationPanel');break;
 case 'roleHand':html=handoff((g.autoDeal?'كشف الأدوار · ':'تعارف سرّي · ')+(g.passIndex+1)+' من '+g.count,g.passIndex,'خلّي الشاشة باتجاهك عشان تشوف دورك لحالك.','showRole','الجوال معي',isBaraaCardTurn(g)?'<p class="baraaLine">'+baraaLine+'</p>':'');break;
 case 'roleReveal':{
 const player=g.passIndex;
 const partners=mafiaTeam(g).includes(player)?mafiaTeam(g).filter(id=>id!==player):[];
 const rank=shownCard(player);
 const role=g.photoDeck?cardName(rank):player===g.mafia?'المافيا':player===g.sheikh?'شيخ المافيا':player===g.medic?'بنت الإسعاف':'مواطن';
 const details=partners.length?'<span>فريقك بالمافيا: '+partners.map(name).join('، ')+'</span>':'';
 const face=g.autoDeal?cardImage(rank):'';
 const content='<strong>'+role+'</strong>'+details+face;
 html=panel('تعارف سرّي','شوف دورك بالسرّ','وجّه الشاشة ناحيتك، واضغط مطوّلًا. لما ترفع إصبعك، الدور بيختفي.',pressToSee(content)+action('hideRole',g.passIndex+1===g.count?'إخفاء وبدء النقاش':'إخفاء وتمرير'),g.autoDeal?'roleDealPanel':'');break}
 case 'passRetry':html=panel('تسجيل الكروت','توزيعة الكروت ما تطابقت','راجعوا عدد كل دور في التوزيعة وسجّلوا الكروت من جديد.',action('passRegister','إعادة تسجيل الكروت'));break;
 case 'passDiscussion':html=panel('النهار '+g.round+' · مرحلة الحديث','ابدأوا الحديث من عند '+name(g.starter),'احكوا وصوّتوا بينكم. لما تخلصوا، سجّلوا اسم اللاعب اللي اخترتوه.',roundBanter()+dayPowers()+action('passVote','خلصنا الحديث والتصويت'));break;
 case 'sniperTarget':
   html=panel('قناص الصالحين','اختار هدف الطلقة','القناص معه طلقة واحدة. إذا اختار لاعب من الصالحين، بيطلعوا الاثنين.',choices(g.alive.filter(id=>id!==roleSeat(sniper)))+action('backToTalk','رجوع','secondary'));break;
 case 'boyTarget':
   html=panel('الولد الصالح','اختار لاعب يطلع معك',name(roleSeat(goodBoy))+' خرج من اللعبة وبيختار مين يطلع معه.',choices(g.alive));break;
 case 'powerResult':{
   const winner=gameWinner(g), result=g.powerResult;
   const next=winner?action('again','العبوا من جديد'):g.pendingBoy?action('useBoy','اختيار الولد الصالح'):action('afterPower','كمّلوا اللعب');
   html=panel('نتيجة الدور',winnerLabel(winner)||result.title,result.out.map(name).join(' و')+' خارج اللعبة.','<div class="exitList">'+result.out.map(exitCard).join('')+'</div>'+next,'resultPanel');break}
 case 'nightStage':
   html=panel('الليل '+g.round,nightTitle(),'مرّروا الجوال على كل الباقيين. كل لاعب بيفتح دوره وبأكّد اختيار بالسرّ.'+(g.nightPhase==='heal'?' الإسعاف بيقدر يحمي حاله مرة واحدة.':''),action('beginNightPass','ابدؤوا تمرير الجوال'));break;
 case 'nightHand':html=handoff(nightTitle()+' · '+(g.passIndex+1)+' من '+g.alive.length,g.alive[g.passIndex],'خلّي الشاشة باتجاهك قبل ما تفتح الاختيار.','openNightChoice','الجوال معي');break;
 case 'nightPick':html=panel(nightTitle(),'اختار اسم بالسرّ',g.nightPhase==='heal'?'اختار لاعب وأكّد اختيارك.':'اختار لاعب غيرك وأكّد اختيارك.',choices(g.nightNames));break;
 case 'nightReveal':html=panel('خلص الليل','رجّعوا الجوال للطاولة','لما يشوف الكل الشاشة، افتحوا نتيجة الليل.',action('showMorning','اعرضوا النتيجة'));break;
 case 'passMorning':{
 const winner=gameWinner(g);
 const headline=winnerLabel(winner)||(g.hit===g.save?'الكل بخير':'خرج '+name(g.hit));
 const detail=g.hit===g.save?'الإسعاف نجحت، والكل بيكمّل.':'خرج '+name(g.hit)+' بالليل.';
 html=panel('نتيجة الليل',headline,detail,(g.hit===g.save?'':exitCard(g.hit))+(winner?action('again','العبوا من جديد'):g.pendingBoy?action('useBoy','اختيار الولد الصالح'):action('nextDiscussion','ابدؤوا نهار جديد')),'resultPanel');break}
 case 'passFinal':case 'direct':html=manualVoting();break;
 case 'manualTie':html=panel('إعادة التصويت','مين تعادلوا؟','حدّدوا الاسمين المتعادلين عشان تعيدوا التصويت بينهم.',manualTiePicker());break;
 case 'passResult':{
 const winner=gameWinner(g);
 const caught=winner==='citizens-win';
 const mafiaWins=winner==='mafia-win';
 const finished=caught||mafiaWins;
 const title=caught?'كشفتوا المافيا!':mafiaWins?'فازت المافيا':'خرج '+name(g.accused);
 const card=shownCard(g.accused);
 const face=exitCard(g.accused);
 const reveal=card===undefined?(caught?'معه '+cardName(mafiaAce):'مش المافيا'):'معه '+cardName(card);
 const detail=g.pendingBoy?' الولد الصالح بيختار لاعب يطلع معه.':mafiaWins?' عدد المافيا صار قدّ عدد المواطنين.':caught?' فاز المواطنون.':mafiaTeam(g).includes(g.accused)?' لسه في مافيا بينكم.':' ضلّ '+g.alive.length+' لاعبين. هلأ بيبدأ الليل.';
 html=panel(finished?'انتهت اللعبة':'نتيجة التصويت',title,name(g.accused)+' '+reveal+'.'+detail,face+(finished?action('again','العبوا من جديد'):g.pendingBoy?action('useBoy','اختيار الولد الصالح'):action('passNext','ابدؤوا الليل')),'resultPanel');break}
 case 'ready':case 'resume':html=panel('الهاتف وسط الطاولة',g.page==='resume'?'نكمل الليل؟':g.mafia===null?'ليلة التعارف':'الليل '+g.round,'ارفعوا الصوت وجرّبوا الإشارة. بعد البدء عندكم أربع ثواني تغمّضوا. استنّوا النغمات تخلص قبل ما تفتحوا عيونكم. كل لاعب بيرجّع التلفون محلّه بعد تأكيد اختياره.',guide+'<div class="actions">'+action('begin','غمّضوا وابدؤوا')+action('test','جرّب الصوت','secondary')+'</div><div id="err" role="status"></div>');break;
 case 'pause':html=panel('الليل','الكل يغمّض','انتظروا إشارتكم.','<div class="counter" id="count">4</div>');break;
 case 'absent':html=panel('الليل','الكل يغمّض','انتظروا إشارة الصباح.','');break;
 case 'secret':{
 const mafia=g.turn==='mafia',intro=g.intro;
 const ids=g.alive.filter(id=>intro?(mafia?id!==g.sheikh:!mafiaTeam(g).includes(id)):(mafia?!mafiaTeam(g).includes(id):id!==g.medic||!g.selfUsed));
 const registeringSheikh=intro&&mafia&&g.twoMafia&&g.sheikh===null;
 const introPrompt=mafia?(registeringSheikh?'المافيتان تفتحوا عيونكم وتتعرفوا على بعض. اختاروا اسم صاحب الشايب.':'اختاروا اسم صاحب '+cardName(mafiaAce)+'.'):'اختاري اسم صاحبة كرت الإسعاف.';
 html=panel('اختيار سرّي', mafia?'دور المافيا':'دور بنت الإسعاف',intro?introPrompt:mafia?(g.twoMafia?'صاحب الشايب بيختار الضحية. إذا طلع، صاحب كرت المافيا بيختار.':'مين بدّك تخرجه الليلة؟'):g.selfUsed?'اختاري مين بدّك تحمي. استخدمتِ حماية نفسك.':'اختاري مين بدّك تحمي. بتقدري تحمي نفسك مرّة واحدة.',choices(ids));break}
 case 'talk':html=panel('النهار '+g.round+' · اللفة '+g.lap+' من 2',g.lap===1?'لفة الشكّ':'لفة الدفاع',g.lap===1?'كل واحد يحكي مين شاكك فيه وليش.':'كل واحد يردّ على الاتهامات ويحكي رأيه الأخير.','<div class="speaker">الدور على '+name(g.alive[g.cursor])+'</div><p>المتحدث '+(g.cursor+1)+' من '+g.alive.length+'</p>'+action('talkNext',g.cursor<g.alive.length-1?'المتحدث التالي':g.lap===1?'ابدأ اللفة الثانية':'افتح التصويت'));break;
 case 'voteMode':html=panel('النهار '+g.round+' · التصويت','كيف بدكم تصوّتوا؟','اختاروا طريقة التصويت لهالجولة.','<div class="modeList">'+action('individual','<b>صوت كل لاعب</b><small>مرّروا التلفون والحَكَم بيعدّ الأصوات.</small>','mode')+action('direct','<b>أعطِ الحَكَم الاسم مباشرة</b><small>صوّتوا حول الطاولة وسجّلوا اسم اللي طلع.</small>','mode')+'</div>');break;
 case 'tableTie':html=panel('تصويت الطاولة','تمرّ الجولة بلا إقصاء؟','إذا تعادل التصويت مرتين، الكل بيكمل لليل.','<div class="actions">'+action('skipVote','تأكيد التعادل')+action('returnManualVote','رجوع للأسماء','secondary')+'</div>');break;
 case 'vote':html=panel('النهار '+g.round+' · '+(g.runoff?'إعادة التصويت':'التصويت'),'صوت '+name(g.alive[g.cursor]),g.runoff?'اختاروا من الأسماء المتعادلة.':'اختاروا اللاعب اللي بدكم يطلع من الطاولة.',choices(g.candidates.filter(i=>i!==g.alive[g.cursor])));break;
 case 'tie':html=panel('صندوق التصويت','تعادلت الأصوات',g.candidates.map(name).join('، '),action('revote','صوّتوا بين المتعادلين'));break;
 case 'news':html=panel(g.next==='talk'?'طلع الصبح':'نتيجة التصويت',g.newsTitle,g.newsBody,exitCard(g.resultSeat)+action('continue',g.next==='talk'?'ابدأ لفة الحكي':'دخول الليل'),'resultPanel');break;
 case 'end':html=panel('انتهت اللعبة',gameWinner(g)==='mafia-win'?'فازت المافيا':'فاز المواطنون',g.newsBody,exitCard(g.eliminated)+'<div class="guide"><div>'+cardName(mafiaAce)+' · '+name(g.mafia)+'</div>'+(g.twoMafia?'<div>الشايب · '+name(g.sheikh)+'</div>':'')+(g.medic!==null?'<div>بنت الإسعاف · '+name(g.medic)+'</div>':'')+'</div>'+action('again','العبوا من جديد'),'resultPanel');break;
 }
 main.innerHTML=html.replace(/(<section class="panel [^"]*">)/,'$1'+phaseHeader());
 if(g.page==='passPick'&&g.photoDeck){
   const heading=main.querySelector('.registrationPanel h1');
   if(heading){
     heading.tabIndex=-1;
     heading.focus({preventScroll:true});
   }
 }
 if(['passDiscussion','talk'].includes(g.page)){
   main.querySelector('.panel').insertAdjacentHTML('beforeend','<div class="judgeControls">'+action('judgeRemark','علّق يا حَكَم','secondary')+'<p id="judgeLine" role="status"></p></div>');
 }
 updateSoundButton();
 if(g.page==='setup'){suggestedSeat=null;updateSuggestions()}
}
function updateSoundButton(){
 const button=document.querySelector('#sound');
 button.setAttribute('aria-pressed',String(g.narration));
 button.textContent=g.narration?'صوت الحكم مفعّل':'صوت الحكم مكتوم';
}
function signal(n){
 const context=tableAudio.context;
 if(!context||context.state!=='running')return;
 for(let i=0;i<n;i++){const t=context.currentTime+.05+i*.46,osc=context.createOscillator(),amp=context.createGain();osc.frequency.value=[0,440,740,990][n];osc.connect(amp);amp.connect(context.destination);amp.gain.setValueAtTime(.001,t);amp.gain.exponentialRampToValueAtTime(.28,t+.04);amp.gain.exponentialRampToValueAtTime(.001,t+.29);osc.start(t);osc.stop(t+.31)}}
async function startNight(){
 const session=g;
 const enabled=await tableAudio.unlock();
 if(g!==session || restartDialog.open || !['ready','resume'].includes(g.page))return;
 if(!enabled){document.querySelector('#err').textContent='فعّل صوت المتصفح واضغط البدء من جديد.';return}
 if(g.page==='ready'){g.intro=g.mafia===null;g.turn='mafia';g.hit=null;g.save=null}
 nightActive=true;holdScreen();pause();
}
async function holdScreen(){
 const session=g;
 try{
   const acquired=await navigator.wakeLock.request('screen');
   if(g===session && nightActive)lock=acquired;else await acquired.release();
 }catch{}
}
function pause(){go('pause');let n=4;function tick(){n--;if(n){document.querySelector('#count').textContent=n;timer=setTimeout(tick,1000);return}
 if(g.turn==='dawn'){signal(3);dawn();return}
 signal(g.turn==='mafia'?1:2);
 go('secret');
 }timer=setTimeout(tick,1000)}
function startTalk(){g.cursor=0;g.lap=1;go('talk')}
function startVote(runoff){g.cursor=0;g.runoff=runoff;if(!runoff)g.candidates=[...g.alive];g.votes={};go('vote')}
function news(title,body,next,seat=null){g.resultSeat=seat;g.newsTitle=title;g.newsBody=body;g.next=next;go('news')}
function removePlayer(id,night){g.eliminated=id;g.alive=g.alive.filter(i=>i!==id);const body=name(id)+(night?' خرج من اللعبة الليلة.':' خرج بتصويت الطاولة.');
 if(gameWinner(g)){g.newsBody=body;go('end');return}
 news(night?'نتيجة الليل':'خرج '+name(id),night?body:'المافيا لسه بينكم.',night?'talk':'ready',id)}
function dawn(){nightActive=false;lock?.release().catch(()=>{});lock=null;
 if(g.intro){g.intro=false;news('صحصحوا يا جماعة','الحَكَم عرف الأدوار. بلّشوا أول نهار.','talk');return}
 g.round++;if(g.hit===g.save){news('الكل بخير','ما طلع حدا من اللعبة الليلة.','talk')}else{removePlayer(g.hit,true)}}
function completeVote(){const max=Math.max(...Object.values(g.votes));const top=g.candidates.filter(id=>g.votes[id]===max);
 if(top.length===1){removePlayer(top[0],false);return}
 if(g.runoff){news('استمرّ التعادل','ما حدا بيطلع من التصويت هالجولة.','ready');return}
 g.candidates=top;go('tie')}
function startPass(){
 g.cardDeckVersion??=3;g.passIndex=0;delete g.cardOrder;
 if(g.autoDeal){
   g.claims=shuffled(tableCards());
   applyAssignedRoles();
   go('roleHand');
 }else{
   g.claims=[];go('passHand');
 }
}
function finishPassPick(card){
 if(!deckRanks(g.count).includes(card))return;
 g.claims.push(card);
 if(++g.passIndex<g.count){go('passHand');return}
 const valid=g.photoDeck
   ? deckRanks(g.count).filter(rank=>rank!==citizen).every(rank=>g.claims.filter(value=>value===rank).length===1)
   : new Set(g.claims).size===g.count;
 if(!valid){go('passRetry');return}
 applyAssignedRoles();
 if(mafiaTeam(g).length>1){g.passIndex=0;go('roleHand')}
 else startDiscussion();
}
function applyAssignedRoles(){
 const seatFor=rank=>{const seat=g.claims.indexOf(rank);return seat<0?null:seat};
 g.mafia=seatFor(mafiaAce);g.sheikh=seatFor(king);g.medic=seatFor(queen);
 g.silencer=g.photoDeck?seatFor(silencer):null;
}
function startDiscussion(){
 g.starter=randomItem(g.alive);
 go('passDiscussion');
}
function nightTitle(){
 return {attack:g.sharedNight?'لفة الاغتيال والتسكيت':'مرحلة الاغتيال',silence:'مرحلة التسكيت',heal:'مرحلة الشفاء'}[g.nightPhase];
}
function nightStage(phase){
 g.nightPhase=phase;g.passIndex=0;
 if(phase==='attack'){
   g.hit=null;g.save=null;g.silenced=null;
   g.sharedNight=g.alive.includes(g.silencer)&&nightLeader()!==g.silencer;
 }
 go('nightStage');
}
function openNightChoice(){
 const actor=g.alive[g.passIndex];
 const canChooseSelf=g.nightPhase==='heal' && (actor!==g.medic || !g.selfUsed);
 const ids=canChooseSelf?g.alive:g.alive.filter(id=>id!==actor);
 g.nightNames=shuffled(ids);go('nightPick');
}
function recordNightChoice(id){
 if(!g.nightNames.includes(id))return;
 const actor=g.alive[g.passIndex];
 if(g.nightPhase==='attack' && actor===nightLeader()){
   if(mafiaTeam(g).includes(id)){
     document.querySelector('#err').textContent='اختار لاعب من الفريق الثاني.';
     return;
   }
   g.hit=id;
 }
 if(actor===g.silencer&&(g.nightPhase==='silence'||(g.nightPhase==='attack'&&g.sharedNight)))g.silenced=id;
 if(g.nightPhase==='heal' && actor===g.medic){
   if(id===actor && g.selfUsed)return;
   g.save=id;
   if(id===actor)g.selfUsed=true;
 }
 delete g.nightNames;
 if(++g.passIndex<g.alive.length){go('nightHand');return}
 if(g.nightPhase==='attack' && !g.sharedNight && g.alive.includes(g.silencer))nightStage('silence');
 else if(g.nightPhase!=='heal' && g.alive.includes(g.medic))nightStage('heal');
 else go('nightReveal');
}
function roleSeat(rank){
 const id=g.photoDeck?g.claims?.indexOf(rank):null;
 return id>=0&&Number.isInteger(id)?id:null;
}
function winnerLabel(winner){
 return winner==='mafia-win'?'فازت المافيا':winner==='citizens-win'?'فاز المواطنون':'';
}
function dayNotices(){
 const muted=g.alive.includes(g.silenced)?'<p><strong>'+name(g.silenced)+'</strong> ساكت هالنهار، وبيقدر يصوّت.</p>':'';
 const mayorSeat=roleSeat(mayor);
 const votes=g.mayorRevealed&&g.alive.includes(mayorSeat)?'<p>صوت <strong>'+name(mayorSeat)+'</strong> بينحسب بثلاثة.</p>':'';
 return muted||votes?'<div class="dayNotices">'+muted+votes+'</div>':'';
}
function dayPowers(){
 let buttons='';
 if(!g.mayorRevealed&&g.alive.includes(roleSeat(mayor)))buttons+=action('showMayor','كشف كرت العمدة','secondary');
 if(!g.sniperUsed&&g.alive.includes(roleSeat(sniper)))buttons+=action('useSniper','استخدم طلقة القناص','secondary');
 return dayNotices()+(buttons?'<div class="dayPowers">'+buttons+'</div>':'');
}
function eliminatePass(ids,next){
 g.alive=g.alive.filter(id=>!ids.includes(id));
 const boy=roleSeat(goodBoy);
 if(ids.includes(boy)&&g.alive.length)g.pendingBoy={next};
}
function resolveSniper(target){
 const actor=roleSeat(sniper);
 if(g.sniperUsed||!g.alive.includes(actor)||!g.alive.includes(target)||actor===target)return;
 g.sniperUsed=true;
 const out=mafiaTeam(g).includes(target)?[target]:[target,actor];
 eliminatePass(out,'talk');
 g.powerResult={out,next:'talk',title:'استخدم القناص طلقته'};
 go('powerResult');
}
function resolveBoy(target){
 if(!g.pendingBoy||!g.alive.includes(target))return;
 const {next}=g.pendingBoy;
 g.pendingBoy=null;
 eliminatePass([target],next);
 g.powerResult={out:[target],next,title:'اختيار الولد الصالح'};
 go('powerResult');
}
function finishPassNight(){
 if(g.hit!==g.save)eliminatePass([g.hit],'morning');
 g.round++;go('passMorning');
}
function confirmChoice(){if(selected===null)return;const id=selected;
 if(g.page==='sniperTarget'){resolveSniper(id);return}
 if(g.page==='boyTarget'){resolveBoy(id);return}
 if(g.page==='passPick'){finishPassPick(id);return}
 if(g.page==='nightPick'){recordNightChoice(id);return}
 if(g.page==='passFinal'||g.page==='direct'){
   const runoff=manualTieSeats();
   if(!g.alive.includes(id)||(runoff.length===2&&!runoff.includes(id)))return;
   delete g.manualTie;
   if(g.page==='passFinal'){
     g.accused=id;eliminatePass([id],'vote');go('passResult');
   }else removePlayer(id,false);
   return;
 }
 if(g.page==='vote'){g.votes[id]=(g.votes[id]||0)+1;if(++g.cursor===g.alive.length){completeVote()}else{go('vote')}return}
 if(g.turn==='mafia'){
   if(g.intro && g.twoMafia && g.sheikh===null){
     g.sheikh=id;
     selected=null;store();render();return;
   }
   if(g.intro)g.mafia=id;
   else g.hit=id;
   g.turn=(g.intro||g.alive.includes(g.medic))?'medic':'dawn';
 }else{
   if(g.intro)g.medic=id;
   else{g.save=id;if(id===g.medic)g.selfUsed=true}
   g.turn='dawn';
 }
 pause();
}
main.addEventListener('focusin',e=>{
 if(e.target.matches('.inputs input')){suggestedSeat=e.target.name;updateSuggestions()}
});
main.addEventListener('input',e=>{
 if(e.target.matches('.inputs input')){
   g.names[Number(e.target.name.slice(1))]=e.target.value;store();updateSuggestions();
 }
});
main.addEventListener('change',e=>{
 if(e.target.id==='baraaJoke'){g.baraaJoke=e.target.checked;store();return}
 if(e.target.matches('.inputs input'))setupReaction();
 if(['tableMode','secondMafia'].includes(e.target.name)||['playerCount','thirdMafia'].includes(e.target.id)){
   main.querySelectorAll('.inputs input').forEach((el,i)=>{g.names[i]=el.value});
   if(e.target.id==='playerCount'){
     g.count=Number(e.target.value);
     if(g.count<minThreeMafia)g.thirdMafiaEnabled=false;
     g.extraRoles=configuredRoles();
   }
   if(e.target.name==='tableMode')g.autoDeal=e.target.value==='auto';
   if(e.target.name==='secondMafia')g.secondMafia=e.target.value;
   if(e.target.id==='thirdMafia'){
     if(!g.secondMafiaEnabled||g.count<minThreeMafia||(e.target.checked&&configuredRoles().length>=roleCapacity()))return;
     g.thirdMafiaEnabled=e.target.checked;
   }
   store();render();document.getElementById(e.target.id)?.focus();
 }
});
main.addEventListener('submit',e=>{if(e.target.id!=='names')return;e.preventDefault();const values=[...e.target.querySelectorAll('.inputs input')].map((el,i)=>el.value.trim()||'اللاعب '+(i+1));if(new Set(values).size!==values.length){document.querySelector('#err').textContent='اختاروا اسم مختلف لكل لاعب.';if(g.narration)tableAudio.announce(['banter/duplicate-name']);return}g={...fresh(),count:values.length,narration:g.narration,mode:g.mode,autoDeal:g.autoDeal,twoMafia:g.photoDeck||g.twoMafia,photoDeck:g.photoDeck,extraRoles:configuredRoles(),secondMafia:g.secondMafia,secondMafiaEnabled:g.secondMafiaEnabled,thirdMafiaEnabled:hasThirdMafia(),medicEnabled:g.medicEnabled,baraaJoke:g.baraaJoke};g.names=values;g.alive=values.map((_,i)=>i);if(g.mode==='pass')startPass();else go('ready')});
main.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b)return;
 if(b.dataset.showRank!==undefined){
   const id=Number(b.dataset.seat),rank=Number(b.dataset.showRank);
   if(g.alive.includes(id)||!deckRanks(g.count).includes(rank)||rank>=queen)return;
   g.revealedRanks={...g.revealedRanks,[id]:rank};store();render();return;
 }
 if(b.dataset.secondToggle!==undefined){
   if(g.page!=='setup'||!g.photoDeck)return;
   g.secondMafiaEnabled=!g.secondMafiaEnabled;
   if(!g.secondMafiaEnabled)g.thirdMafiaEnabled=false;
   store();render();main.querySelector('[data-second-toggle]')?.focus();return;
 }
 if(b.dataset.baseRole!==undefined){
   const rank=Number(b.dataset.baseRole);
   if(g.page!=='setup'||!g.photoDeck||rank!==queen)return;
   if(!g.medicEnabled&&configuredRoles().length>=extraRoleCapacity())return;
   g.medicEnabled=!g.medicEnabled;
   store();render();main.querySelector('[data-base-role="'+rank+'"]')?.focus();return;
 }
 if(b.dataset.registerCard!==undefined){
   if(g.page==='passPick'&&g.photoDeck)finishPassPick(g.cardOrder[Number(b.dataset.registerCard)]);
   return;
 }
 if(b.dataset.roleToggle!==undefined){
   const rank=Number(b.dataset.roleToggle),extras=configuredRoles();
   if(g.page!=='setup'||!optionalRoles.includes(rank))return;
   if(!extras.includes(rank)&&extras.length>=extraRoleCapacity())return;
   g.extraRoles=extras.includes(rank)?extras.filter(value=>value!==rank):[...extras,rank];
   store();render();main.querySelector('[data-role-toggle="'+rank+'"]')?.focus();return;
 }
 if(b.dataset.suggestion){applySuggestion(b.dataset.suggestion);return}
 if(b.dataset.act==='fillNames'){applySuggestion();return}
 if(b.dataset.tiedId!==undefined){
   if(g.page!=='manualTie')return;
   const id=Number(b.dataset.tiedId),seats=manualTieSeats();
   if(!g.alive.includes(id))return;
   if(seats.includes(id))g.manualTie=seats.filter(seat=>seat!==id);
   else if(seats.length<2)g.manualTie=[...seats,id];
   else return;
   if(g.narration)tableAudio.effect('tap');
   store();render();main.querySelector('[data-tied-id="'+id+'"]')?.focus();return;
 }
 if(b.dataset.id!==undefined){if(g.narration)tableAudio.effect('tap');selected=Number(b.dataset.id);main.querySelectorAll('.choice').forEach(x=>{x.classList.toggle('on',x===b);x.setAttribute('aria-pressed',String(x===b))});main.querySelector('[data-act="confirm"]').disabled=false;return}
 switch(b.dataset.act){
 case 'judgeRemark':judgeComment();break;
 case 'showRole':if(g.page==='roleHand')go('roleReveal');break;
 case 'hideRole':
   if(g.page!=='roleReveal')break;
   if(++g.passIndex<g.count)go('roleHand');
   else startDiscussion();
   break;
 case 'showMayor':if(g.page==='passDiscussion'&&g.alive.includes(roleSeat(mayor))){g.mayorRevealed=true;store();render();if(g.narration)tableAudio.announce(['sfx/reveal'])}break;
 case 'useSniper':if(g.page==='passDiscussion'&&g.alive.includes(roleSeat(sniper))&&!g.sniperUsed)go('sniperTarget');break;
 case 'backToTalk':if(g.page==='sniperTarget')go('passDiscussion');break;
 case 'useBoy':if(g.pendingBoy)go('boyTarget');break;
 case 'afterPower':
   if(gameWinner(g)||g.pendingBoy)break;
   if(g.powerResult.next==='vote')nightStage('attack');
   else if(g.powerResult.next==='morning')startDiscussion();
   else if(g.alive.includes(g.starter))go('passDiscussion');
   else startDiscussion();
   break;
 case 'passNext':if(g.page==='passResult' && !gameWinner(g))nightStage('attack');break;
 case 'passVote':delete g.manualTie;go('passFinal');break;
 case 'beginNightPass':go('nightHand');break;
 case 'openNightChoice':openNightChoice();break;
 case 'showMorning':if(g.page==='nightReveal')finishPassNight();break;
 case 'nextDiscussion':startDiscussion();break;
 case 'setupPass':case 'setupAuto':
   g.mode='pass';g.photoDeck=true;g.autoDeal=b.dataset.act==='setupAuto';go('setup');break;case 'again':restartTable();break;
 case 'test':{
 const ok=await tableAudio.unlock();
 if(g.narration && ok)tableAudio.announce(['voice/test']);
 if(await tableAudio.unlock())signal(1);
 document.querySelector('#err').textContent=g.narration&&ok?'اسمعوا نداء الحكم وإشارة الليل.':'جرّبوا الإشارة وارفعوا صوت الجوال.';
 break}
 case 'begin':b.disabled=true;await startNight();b.disabled=false;break;
 case 'openPass':openCardSelection();break;case 'passRegister':startPass();break;
 case 'confirm':confirmChoice();break;
 case 'talkNext':if(++g.cursor<g.alive.length)go('talk');else if(g.lap===1){g.lap=2;g.cursor=0;go('talk')}else go('voteMode');break;
 case 'voteMode':case 'direct':
   delete g.manualTie;go(b.dataset.act);break;
 case 'openManualTie':
   if(g.page===manualVotePage()&&g.alive.length>=2){g.manualTie=[];go('manualTie')}
   break;
 case 'beginManualRunoff':
   if(g.page==='manualTie'&&manualTieSeats().length===2)go(manualVotePage());
   break;
 case 'cancelManualTie':
   if(g.page==='manualTie'){delete g.manualTie;go(manualVotePage())}
   break;
 case 'tableTie':
   if(g.page===manualVotePage()&&manualTieSeats().length===2)go('tableTie');
   break;
 case 'returnManualVote':if(g.page==='tableTie')go(manualVotePage());break;
 case 'individual':startVote(false);break;case 'skipVote':
   if(g.page!=='tableTie')break;
   delete g.manualTie;
   if(g.mode==='pass')nightStage('attack');
   else news('استمرّ التعادل','ما حدا بيطلع من التصويت هالجولة.','ready');
   break;
 case 'revote':startVote(true);break;case 'continue':if(g.next==='talk')startTalk();else go('ready');break}
});
function suspendNight(){if(privatePages.includes(g.page)){nightActive=false;lock?.release().catch(()=>{});lock=null;go('resume')}}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)return;tableAudio.stop();if(g.page==='passPick')go('passHand');else if(g.page==='nightPick')go('nightHand');else if(g.page==='roleReveal')go('roleHand');else if(nightActive)suspendNight()});
document.addEventListener('click',()=>{tableAudio.unlock()},true);
function showPeek(button,visible){
 const content=button?.querySelector('.peekContent');
 if(!content||content.hidden===!visible)return;
 content.hidden=!visible;
 button.classList.toggle('revealing',visible);
}
main.addEventListener('pointerdown',e=>{
 const button=e.target.closest('[data-hold-reveal]');
 if(!button||e.button!==0||!e.isPrimary)return;
 button.setPointerCapture(e.pointerId);
 showPeek(button,true);
});
for(const event of ['pointerup','pointercancel','lostpointercapture','focusout']){
 main.addEventListener(event,e=>showPeek(e.target.closest('[data-hold-reveal]'),false));
}
main.addEventListener('contextmenu',e=>{
 if(e.target.closest('[data-hold-reveal]'))e.preventDefault();
});
for(const event of ['keydown','keyup']){
 main.addEventListener(event,e=>{
   const button=e.target.closest('[data-hold-reveal]');
   if(!button||![' ','Enter'].includes(e.key))return;
   e.preventDefault();
   showPeek(button,event==='keydown');
 });
}
window.addEventListener?.('blur',()=>showPeek(main.querySelector('.holdReveal.revealing'),false));

document.querySelector('#sound').onclick=async ()=>{
 g.narration=!g.narration;store();updateSoundButton();
 tableAudio.stop();
 if(g.narration && await tableAudio.unlock() && g.narration)tableAudio.announce(screenAudio(g));
};
const restartDialog=document.querySelector('#restartDialog');
function restartTable(){
 const {names,count,narration,mode,autoDeal,baraaJoke,extraRoles,secondMafia,secondMafiaEnabled,thirdMafiaEnabled,medicEnabled}=g;
 tableAudio.stop();
 clearTimeout(timer);
 nightActive=false;
 lock?.release().catch(()=>{});lock=null;
 g={...fresh(),names:[...names],count,narration,mode,autoDeal,baraaJoke,extraRoles,secondMafia,secondMafiaEnabled,thirdMafiaEnabled,medicEnabled};
 go('setup');
}
function askRestart(){
 if(book.open)book.close();
 if(g.page==='roleReveal')go('roleHand');
 if(g.page==='passPick')go('passHand');
 if(g.page==='nightPick')go('nightHand');
 if(nightActive)suspendNight();
 tableAudio.stop();
 restartDialog.showModal();
 if(g.narration)tableAudio.announce(['banter/rematch']);
}
document.querySelector('#restart').onclick=askRestart;
document.querySelector('#restartFromRules').onclick=askRestart;
restartDialog.addEventListener('cancel',()=>tableAudio.stop());
document.querySelector('#cancelRestart').onclick=()=>{tableAudio.stop();restartDialog.close()};
document.querySelector('#confirmRestart').onclick=()=>{restartDialog.close();restartTable()};

// Keep a single finger free to scroll, including inside dialogs and name fields.
for(const eventName of ['gesturestart','gesturechange','gestureend']){
 document.addEventListener(eventName,event=>event.preventDefault(),{passive:false});
}
document.addEventListener('touchmove',event=>{
 if(event.touches.length>1)event.preventDefault();
},{passive:false});
document.addEventListener('dblclick',event=>event.preventDefault());
document.addEventListener('wheel',event=>{
 if(event.ctrlKey||event.metaKey)event.preventDefault();
},{passive:false});
document.addEventListener('keydown',event=>{
 if((event.ctrlKey||event.metaKey)&&['+','=','-','0'].includes(event.key))event.preventDefault();
});
document.querySelector('#rules').onclick=()=>{if(g.narration)tableAudio.effect('tap');book.showModal()};document.querySelector('#close').onclick=()=>book.close();
render();
