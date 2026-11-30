const $ = id => document.getElementById(id);
const modes = {
  field:['Color field','Swap two tiles to blend the colors across and down. Diamonds stay fixed.'],
  strip:['Spectrum','Swap two swatches to make a smooth transition between the fixed ends.'],
  mosaic:['Mosaic','Restore a 6×6 gradient. Check changes in hue, lightness and intensity along both axes.'],
  saturation:['Saturation','Arrange shades of one hue from the most muted to the most vivid.'],
  hex:['Hex lab','Match the sample in six guesses. Each RGB channel uses a repeated digit, like #33AA77.']
};
const params=new URLSearchParams(location.search);
for(const [name,value] of new URLSearchParams(location.hash.slice(1))) params.set(name,value);
const embedded=params.get('embed')==='1';
const linkedParent=embedded&&window.parent!==window&&location.origin!=='null';
if(embedded) document.documentElement.dataset.embed='true';
let mode=Object.hasOwn(modes,params.get('mode'))?params.get('mode'):'field';
let freeMode=mode;
const challengeMode=mode;
const validSeed=value=>typeof value==='string' && /^[a-zA-Z0-9-]{1,40}$/.test(value);
const challenge=params.get('seed');
const hasChallenge=validSeed(challenge);
let session=hasChallenge?'challenge':params.get('session')==='practice'?'practice':'daily';
const sessionButtons=document.querySelectorAll('[data-session]');
const utcDate = (offset = 0) => new Date(Date.now() + offset * 86400000).toISOString().slice(0,10);
let archiveDate = utcDate(-1);
let seed, puzzle, state, selected, hinted, hintSource, key, message;
let tutorialReturn;
let storageLimited=false;
let dailyRaw, dailyRecord, dailyTotal=0, dailyUnavailable=false, dailyBusy=false;
const tabStorage=new Map();
let compact=false;

function notifyParent(){
  if(linkedParent) window.parent.postMessage({
    type:'chroma-session',session,
    daily:session==='daily'&&!dailyUnavailable?{today:dailyPoints(dailyRecord),total:dailyTotal}:null
  },location.origin);
}

if(embedded){
  const narrow=matchMedia('(max-width: 760px)');
  const workspace=document.querySelector('.workspace');
  const game=document.querySelector('.game');
  const sidebar=document.querySelector('.sidebar');
  const stage=document.querySelector('.board-stage');
  const actions=document.querySelector('.actions');
  const bar=document.querySelector('.bar');
  const updateLayout=()=>{
    compact=narrow.matches;
    document.documentElement.toggleAttribute('data-compact',compact);
    const focused=document.activeElement;
    if(compact){
      workspace.prepend(game);
      game.prepend(stage,$('form'),$('status'),actions,bar,$('archive-date'),$('history'));
    }else{
      workspace.prepend(sidebar);
      game.prepend(bar,$('archive-date'),stage,$('form'),$('history'),$('status'),actions);
    }
    if(focused&&focused!==document.body) focused.focus({preventScroll:true});
    if(state) renderStatus();
  };
  narrow.addEventListener('change',updateLayout);
  updateLayout();
}

function readLocal(name){
  if(tabStorage.has(name)) return tabStorage.get(name);
  try{return localStorage.getItem(name)}
  catch{storageLimited=true;return null}
}
function writeLocal(name,value){
  try{localStorage.setItem(name,value);tabStorage.delete(name)}
  catch{storageLimited=true;tabStorage.set(name,value)}
}
function solved(){return mode==='hex'?state.guesses.includes(target()):state.order.every((v,i)=>v===i)}
function target(){return puzzle.rgb.map(x=>x.toString(16).padStart(2,'0')).join('').toUpperCase()}
function tutorialPuzzle(){
  const colors = Array.from({length:9}, (_, i) =>
    'hsl(' + (25 + i % 3 * 47) + ' 65% ' + (39 + Math.floor(i / 3) * 18) + '%)');
  return {colors, order:[0,4,2,3,1,5,6,7,8], anchors:[0,2,6,8]};
}
function ready(newSeed=false){
  if(session==='daily'){
    seed=utcDate();
    loadDaily();
  }
  if(session==='archive') seed=archiveDate;
  if(session==='challenge') seed=challenge;
  if(session==='practice'){
    const practiceKey='chroma-practice-v1/'+mode;
    const previous=readLocal(practiceKey);
    seed=previous;
    if(newSeed||!validSeed(seed)){
      seed=crypto.getRandomValues(new Uint32Array(1))[0].toString(36);
      writeLocal(practiceKey,seed);
    }
  }
  const tutorial = session==='tutorial';
  puzzle=session==='daily'?dailyPuzzle(seed,dailyRecord.stage):tutorial?tutorialPuzzle():makePuzzle(mode,seed);
  key=['chroma-v1',mode,seed].join('/');
  state={order:[...puzzle.order],moves:[],guesses:[]};
  try{
    const data=session==='daily'?{moves:dailyRecord.moves,guesses:[]}:tutorial?null:JSON.parse(readLocal(key));
    if(data && Array.isArray(data.moves) && data.moves.every(pair=>Array.isArray(pair)&&pair.length===2&&pair[0]!==pair[1]&&pair.every(i=>Number.isInteger(i)&&i>=0&&i<puzzle.order.length&&!puzzle.anchors.includes(i))) && Array.isArray(data.guesses)&&data.guesses.length<=6&&data.guesses.every(v=>/^[A-F0-9]{6}$/.test(v))){
      for(const [a,b] of data.moves)swap(a,b);
      state.moves=data.moves;state.guesses=data.guesses;
    }else if(session==='daily') dailyUnavailable=true;
  }catch{}
  selected=null;hinted=null;hintSource=null;message='';
  $('guess').value='';
  $('share-panel').hidden=true;
  $('share-feedback').textContent='';
  if($('submit-daily').open) $('submit-daily').close('cancel');
  render();
  notifyParent();
  if(session==='daily') syncDailyRank();
}
async function syncDailyRank(){
  if(dailyUnavailable||dailyRecord.score===null||!window.HuedleRanking) return;
  const day=seed, raw=dailyRaw;
  $('rank-result').textContent='Checking your leaderboard rank…';
  const result=await window.HuedleRanking.sync(day,dailyRecord);
  if(session==='daily'&&seed===day&&dailyRaw===raw){
    $('rank-result').textContent=window.HuedleRanking.describe(result);
    if(linkedParent&&result.state==='ranked') window.parent.postMessage({type:'chroma-rank',rank:result.me.rank},location.origin);
  }
}
function loadDaily(){
  dailyUnavailable=false;
  try{
    dailyRaw=localStorage.getItem(dailyPrefix+seed);
    dailyRecord=parseDaily(dailyRaw);
    dailyTotal=cumulativePoints(localStorage);
  }catch{dailyRecord=null}
  if(!dailyRecord){
    dailyUnavailable=true;
    dailyRecord={stage:1,moves:[],score:null};
  }
  mode=dailyRecord.stage===1?'strip':'mosaic';
}
async function changeDaily(change){
  if(dailyBusy||dailyUnavailable||dailyRecord.score!==null) return;
  const date=seed;
  const raw=dailyRaw;
  dailyBusy=true;
  const commit=()=>{
    if(session!=='daily'||seed!==date) return;
    if(date!==utcDate()){
      ready();
      message='A new UTC day has started.';
      render();
      return;
    }
    const recordKey=dailyPrefix+date;
    if(localStorage.getItem(recordKey)!==raw){
      ready();
      message='Synced with your other tab.';
      render();
      return;
    }
    const record=change();
    localStorage.setItem(recordKey,JSON.stringify(record));
    ready();
  };
  try{
    if(navigator.locks) await navigator.locks.request(dailyPrefix+date,commit);
    else commit();
  }catch{
    dailyUnavailable=true;
    render();
  }finally{dailyBusy=false}
}
function dailySwap(first,second){
  return changeDaily(()=>{
    const order=[...state.order];
    [order[first],order[second]]=[order[second],order[first]];
    const perfect=completion(puzzle,order)===100;
    return {...dailyRecord,moves:[...state.moves,[first,second]],
      earned:dailyRecord.stage===1&&perfect,
      score:dailyRecord.stage===2&&perfect?100:null};
  });
}
function swap(a,b){[state.order[a],state.order[b]]=[state.order[b],state.order[a]]}
function save(){
  if(session!=='tutorial') writeLocal(key,JSON.stringify({moves:state.moves,guesses:state.guesses}));
}
async function pick(i){
  if(selected===null){selected=i;message='Tap another tile to swap.'}
  else if(selected===i){selected=null;message='Selection cleared.'}
  else if(session==='daily'){
    await dailySwap(selected,i);
    if(session==='daily'&&solved()) $('next').focus({preventScroll:compact});
    else $('board').children[i]?.focus({preventScroll:true});
    return;
  }
  else{swap(selected,i);state.moves.push([selected,i]);selected=null;hinted=null;hintSource=null;message='';save()}
  render();
  if(solved()) (session==='tutorial'?$('tutorial'):$('next')).focus({preventScroll:compact&&session!=='tutorial'});
  else $('board').children[i]?.focus({preventScroll:true});
}
function render(){
  const hex=mode==='hex', won=solved(), lost=hex&&!won&&state.guesses.length===6;
  const tutorial=session==='tutorial';
  const daily=session==='daily';
  const locked=daily&&(dailyUnavailable||dailyRecord.score!==null);
  const finished=daily&&!dailyUnavailable&&dailyRecord.score!==null;
  const strip=mode==='strip'||mode==='saturation';
  if(embedded) $('puzzle-heading').textContent=modes[mode][0];
  $('instructions').textContent=modes[mode][1];
  for(const button of sessionButtons){
    button.setAttribute('aria-pressed',button.dataset.session===session);
    if(button.dataset.session==='challenge') button.hidden=!hasChallenge;
  }
  document.querySelector('.sessions').classList.toggle('has-challenge',hasChallenge);
  $('archive-date').hidden=session!=='archive';
  $('date').max=utcDate(-1);
  $('date').value=archiveDate;
  $('tutorial-label').textContent=tutorial?'Back to your puzzle':'Try a one-move tutorial';
  $('share').disabled=tutorial||daily;
  $('share').hidden=finished;
  $('rank-link').hidden=!finished;
  $('rank-result').hidden=!finished;
  for(const btn of document.querySelectorAll('[data-mode]'))btn.setAttribute('aria-pressed',btn.dataset.mode===mode);
  const turns=hex?state.guesses.length:state.moves.length;
  const turnLabel=turns+(hex?(turns===1?' guess':' guesses'):(turns===1?' move':' moves'));
  const movable=puzzle.order.length-puzzle.anchors.length;
  const aligned=state.order.filter((value,index)=>value===index&&!puzzle.anchors.includes(index)).length;
  $('count').textContent=hex?turns+' / 6 guesses':aligned+'/'+movable+' aligned · '+turnLabel;
  $('save-note').hidden=!storageLimited||tutorial;
  $('strip-order').hidden=!strip;
  $('form').hidden=!hex||won||lost;
  const board=$('board');board.replaceChildren();board.className=(strip?'strip':mode)+(tutorial?' tutorial':'');$('history').replaceChildren();
  if(hex){
    let swatch=document.createElement('div');swatch.className='sample';swatch.style.background='#'+target();board.append(swatch);
    for(const g of state.guesses){
      const li=document.createElement('li');li.textContent='#'+g+' · '+puzzle.rgb.map((v,i)=>{
        const diff=v-parseInt(g.slice(2*i,2*i+2),16);
        return 'RGB'[i]+(diff===0?' ✓':diff>0?' ↑ '+diff:' ↓ '+(-diff));
      }).join('  ');
      const chip=document.createElement('span');
      chip.className='guess-color';chip.style.background='#'+g;chip.setAttribute('aria-hidden','true');
      li.prepend(chip);$('history').append(li);
    }
  }else state.order.forEach((v,i)=>{
    const b=document.createElement('button'),fixed=puzzle.anchors.includes(i);
    const marked=hinted===i||(tutorial&&!won&&(i===1||i===4));
    const partner=hintSource===i;
    b.className='tile'+(fixed?' fixed':'')+(selected===i?' selected':'')+(marked?' hinted':'')+(partner?' hint-partner':'');
    b.style.background=puzzle.colors[v];b.disabled=fixed||won||locked;
    b.setAttribute('aria-label',(fixed?'Fixed tile ':'Tile ')+(i+1)+(marked?', suggested position':'')+(partner?', suggested swap partner':''));
    b.setAttribute('aria-pressed',i===selected);
    if(strip){
      const position=document.createElement('span');
      position.className='tile-position';
      position.textContent=i+1;
      position.setAttribute('aria-hidden','true');
      b.append(position);
    }
    b.onclick=()=>pick(i);board.append(b);
  });
  $('undo').disabled=hex||!state.moves.length||locked||(daily&&won);
  $('hint').disabled=won||lost||daily;
  const nextLabel=!daily?'New puzzle':locked?'Practice':dailyRecord.stage===1?'Stage 2':'Submit';
  $('next-label').textContent=nextLabel;
  $('next').title=nextLabel;
  $('next').setAttribute('aria-label',nextLabel);
  $('next').disabled=daily&&!locked&&dailyRecord.stage===1&&!won;
  $('daily-info').hidden=!daily;
  if(daily) $('daily-info').textContent=seed+' UTC · Today '+dailyPoints(dailyRecord)+'/110 · Total '+dailyTotal+' pts';
  const hintLabel=!hex&&!tutorial&&hinted!==null?'Show swap':'Hint';
  $('hint-label').textContent=hintLabel;
  $('hint').title=hintLabel;
  $('hint').setAttribute('aria-label',hintLabel);
  renderStatus();
}
function renderStatus(){
  if(session==='daily'){
    const result=dailyRecord.score;
    $('status').dataset.result=result===null?'':'won';
    $('status').textContent=dailyUnavailable?'Scoring needs browser storage.':result!==null
      ? 'Final '+(10+result)+'/110 · Mosaic '+result+'/100'
      : message||(dailyRecord.stage===1?(solved()?'Stage 1 cleared · +10 pts':'Stage 1 · Solve for 10 pts')
        :'Stage 2 · '+completion(puzzle,state.order)+'/100');
    return;
  }
  const won=solved(), hex=mode==='hex', tutorial=session==='tutorial';
  const lost=hex&&!won&&state.guesses.length===6;
  const turns=hex?state.guesses.length:state.moves.length;
  const turnLabel=turns+(hex?(turns===1?' guess':' guesses'):(turns===1?' move':' moves'));
  const sessionLabels={daily:'Daily puzzle · '+seed+' UTC',archive:'Archive · '+seed+' UTC',challenge:'Shared challenge',practice:'Practice puzzle',tutorial:'Select the two tiles marked with an exclamation point.'};
  const compactPrompt=!hex&&turns===0?'Tap two tiles to swap.':$('count').textContent;
  $('status').dataset.result=won?'won':lost?'lost':'';
  $('status').textContent=won
    ? (tutorial?'Tutorial complete.':'Solved in '+turnLabel+'.')
    : lost
      ? 'Target: #'+target()+'.'
      : message || (compact&&!tutorial ? compactPrompt : sessionLabels[session]);
}
function leaveTutorial(){
  if(session==='tutorial') ({mode,session}=tutorialReturn);
}
for(const b of document.querySelectorAll('[data-mode]')) b.onclick=()=>{
  if(session!=='daily'&&session!=='tutorial'&&mode===b.dataset.mode) return;
  leaveTutorial();
  if(session==='daily') session='practice';
  mode=b.dataset.mode;
  freeMode=mode;
  ready();
  if(compact) window.scrollTo(0,0);
};
function enterSession(value){
  leaveTutorial();
  session=value;
  if(value!=='daily') mode=value==='challenge'?challengeMode:freeMode;
  ready();
}
if(linkedParent){
  window.addEventListener('message',event=>{
    if(event.origin!==location.origin||event.source!==window.parent) return;
    if(event.data?.type==='chroma-request-session'){
      notifyParent();
      return;
    }
    if(event.data?.type!=='chroma-select-session') return;
    const value=event.data.session;
    if((value!=='practice'&&value!=='daily')||(value===session&&(value!=='daily'||seed===utcDate()))) return;
    enterSession(value);
    if(compact) window.scrollTo(0,0);
  });
}
window.addEventListener('storage',event=>{
  if(session==='daily'&&event.key===dailyPrefix+seed&&event.newValue!==dailyRaw) ready();
});
for(const button of sessionButtons) button.onclick=()=>{
  const value=button.dataset.session;
  if(value===session && (value!=='daily'||seed===utcDate())) return;
  enterSession(value);
  if(compact&&value!=='archive') window.scrollTo(0,0);
};
$('tutorial').onclick=()=>{
  if(session==='tutorial'){
    leaveTutorial();
    ready();
    if(compact) window.scrollTo(0,0);
    return;
  }
  tutorialReturn={mode,session};
  mode='field';
  session='tutorial';
  ready();
  $('board').children[1]?.focus();
};
$('date').onchange=e=>{
  if(!e.target.value||!e.target.validity.valid){
    e.target.value=archiveDate;
    message='Choose a past calendar date.';
    render();
    return;
  }
  archiveDate=e.target.value;
  ready();
  if(compact) window.scrollTo(0,0);
};
$('next').onclick=async()=>{
  if(session==='daily'&&!dailyUnavailable&&dailyRecord.score===null){
    if(dailyRecord.stage===1){
      if(!solved()) return;
      await changeDaily(()=>({stage:2,stage1Moves:[...state.moves],moves:[],score:null}));
      $('board').querySelector('button:not(:disabled)')?.focus();
    }else{
      const dialog=$('submit-daily');
      $('submit-points').textContent='Mosaic '+completion(puzzle,state.order)+'/100 · Today '+(10+completion(puzzle,state.order))+'/110. You can submit once.';
      dialog.returnValue='cancel';
      if(!dialog.open) dialog.showModal();
    }
    return;
  }
  leaveTutorial();
  if(session==='daily') mode=freeMode;
  session='practice';
  ready(true);
  if(compact) window.scrollTo(0,0);
};
$('submit-daily').onclose=async()=>{
  if($('submit-daily').returnValue!=='submit'||session!=='daily'||dailyRecord.stage!==2) return;
  await changeDaily(()=>({...dailyRecord,score:completion(puzzle,state.order)}));
  if(compact) window.scrollTo(0,0);
};
$('undo').onclick=()=>{
  if(session==='daily'){
    if(state.moves.length&&!solved()) void changeDaily(()=>({...dailyRecord,moves:state.moves.slice(0,-1)}));
    return;
  }
  const [first,second]=state.moves.pop();
  swap(first,second);
  selected=null;hinted=null;hintSource=null;message='Move undone.';
  save();render();
  if($('undo').disabled) $('board').children[first]?.focus();
};
$('board').onkeydown=event=>{
  if(event.key!=='Escape'||selected===null) return;
  event.preventDefault();
  pick(selected);
};
$('hint').onclick=()=>{
  if(mode==='hex') message='The red channel starts with '+target()[0]+'.';
  else if(session==='tutorial') message='Select the two tiles marked with an exclamation point.';
  else if(hinted===null){
    hinted=state.order.findIndex((value,index)=>value!==index);
    message='Compare the ! tile, or tap Show swap.';
  }else{
    hintSource=state.order.indexOf(hinted);
    selected=null;
    message='Swap the tiles marked ! and +.';
  }
  render();
  if(compact) window.scrollTo(0,0);
};
$('form').onsubmit=e=>{
  e.preventDefault();
  const guess=$('guess').value.trim().replace(/^#/,'').toUpperCase();
  if(!/^[A-F0-9]{6}$/.test(guess)){
    message='Enter six hexadecimal digits from 0–9 or A–F.';
  }else{
    state.guesses.push(guess);
    message=solved()||state.guesses.length===6?'':'Arrows show how far to raise or lower each channel.';
    $('guess').value='';
    save();
  }
  render();
  ($('form').hidden?$('next'):$('guess')).focus();
};
$('share').onclick=()=>{
  const url=new URL(location.href);
  url.search='';
  url.hash=new URLSearchParams({mode,seed});
  $('share-panel').hidden=false;
  $('link').value=url.href;
  $('share-feedback').textContent=location.protocol==='file:'?'This local link opens the same puzzle on this device.':'Friends can use this link to play the same starting board.';
  $('link').focus();
  $('link').select();
};
$('copy').onclick=async()=>{
  const url=$('link').value;
  try{
    await navigator.clipboard.writeText(url);
    if(!$('share-panel').hidden&&$('link').value===url) $('share-feedback').textContent='Link copied.';
  }catch{
    if($('share-panel').hidden||$('link').value!==url) return;
    $('link').focus();
    $('link').select();
    $('share-feedback').textContent='Copy the selected link using your browser’s copy command.';
  }
};
window.addEventListener('online',()=>{
  if(session==='daily') void syncDailyRank();
});
ready();
