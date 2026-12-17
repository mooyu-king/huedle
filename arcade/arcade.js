(()=>{
 const data=[{"title":"Color Matching","path":"/color-matching/","cover":"/arcade/color-matching/colormatching-cover.webp","source":"https://colormatching.games","hook":"From sorting gradients to mixing paint","drill":[["value","Your paint looks darker than a pale target of the same hue.","Add ink","Test white","1","White lightens the mix. Check whether the hue still matches."],["hue","An orange target sits between rose and yellow. Your swatch looks too pink.","Try yellow","Try blue","0","Move toward the warm yellow side before changing brightness."]]}],host=location.hostname,home=()=>location.pathname==='/',select=s=>document.querySelector(s)
 const el=(tag,c,html)=>{const x=document.createElement(tag);x.className=c;x.innerHTML=html;return x}
 const links=data.map(g=>'<a href="'+g.path+'">'+g.title+'</a>').join('')
 const cards=data.map(g=>'<a href="'+g.path+'"><img loading="lazy" width="160" height="90" alt="'+g.title+' game cover" src="'+g.cover+'"><span><b>'+g.title+'</b><small>'+g.hook+'</small></span><span aria-hidden="true">↗</span></a>').join('')
 function update(){
 const f=select('footer'),bar=select('header')
 if(!bar||!f||!select('main'))return
 let menu=select('.play-more-menu,.medical-more nav,.medical-more>div,.play-dropdown,.grain-menu,details[data-play] nav')
 if(!menu){let m=[...bar.querySelectorAll('details')].find(x=>/play more/i.test(x.querySelector('summary')?.textContent));menu=m?.querySelector('nav,div')||m}
 if(menu){
 for(const g of data)if(!menu.querySelector('a[href="'+g.path+'"]')){
 const l=el('a','arc-menu-link',g.title);l.href=g.path;const first=menu.querySelector('a');if(first)first.before(l);else menu.append(l)
 }
 }else if(!select('.arc-extra')){
 const more=el('details','arc-extra','<summary>Play More ▾</summary><nav>'+links+'</nav>');bar.after(more)
 }
 if(!select('.arc-cards')){
 const card=el('section','arc-cards','<h2>Play More</h2><div>'+cards+'</div>');select('main').append(card)
 }
 if(home()&&!select('.arc-news')){
 const old=select('.campus-ticker,.medical-updates,.latest-strip,.grain-ticker')
 const announcements=data.map(g=>'<a href="'+g.path+'" target="_blank" rel="noopener noreferrer">'+g.title+' · '+g.hook+' ↗</a>').join('')
 const existing=old?[...old.querySelectorAll('a')].filter(a=>!a.closest('[aria-hidden="true"]')).map(a=>a.cloneNode(true)):[]
 let group=el('div','arc-group',announcements)
 for(const link of existing)if(![...group.querySelectorAll('a')].some(a=>a.href===link.href)){const l=el('a','','');l.href=link.href;l.textContent=link.textContent.trim();l.target='_blank';l.rel='noopener noreferrer';group.append(l)}
 let news=el('div','arc-news','<b>NEW</b><div><div class="arc-track"></div></div><button type="button" aria-label="Pause updates">Ⅱ</button>')
 const twin=group.cloneNode(true);twin.inert=true;twin.setAttribute('aria-hidden','true')
 news.querySelector('.arc-track').append(group,twin)
 if(old){old.hidden=true;old.style.setProperty('display','none','important');old.before(news)}
 else (select('.arc-extra')||bar).after(news)
 const b=news.querySelector('button')
 b.onclick=()=>{let paused=news.classList.toggle('arc-pause');b.textContent=paused?'▶':'Ⅱ';b.setAttribute('aria-label',paused?'Resume updates':'Pause updates')}
 }
 if(!home())select('.arc-news')?.remove()
 }
 let pending=false
 function schedule(){if(!pending){pending=true;requestAnimationFrame(()=>{pending=false;update()})}}
 update()
 new MutationObserver(schedule).observe(document.body,{childList:true,subtree:true})
 document.addEventListener('keydown',e=>{if(e.key==='Escape')for(const d of document.querySelectorAll('.arc-extra[open],details[data-play][open]')){d.open=false;d.querySelector('summary').focus()}})
 const player=select('.arc-player')
 if(!player)return
 const current=data.find(g=>g.path===location.pathname||g.path===location.pathname+'/')
 const open=select('#arc-open'),back=select('#arc-back'),zoom=select('#arc-zoom'),msg=select('#arc-status'),box=select('.arc-window')
 let frame,timer,deadline
 function stop(){clearInterval(timer);clearTimeout(deadline)}
 function reset(){stop();frame?.remove();frame=null;box.classList.remove('arc-running');open.hidden=false;back.hidden=true;msg.textContent='';open.focus({preventScroll:true})}
 window.addEventListener('message',e=>{
 if(!frame||e.source!==frame.contentWindow||e.origin!==current.source||e.data!=='game-ready')return
 stop();msg.textContent='';player.dataset.ready='yes'
 })
 open.onclick=()=>{
 stop();frame?.remove();delete player.dataset.ready
 frame=document.createElement('iframe');frame.title=current.title;frame.allowFullscreen=true;frame.referrerPolicy='strict-origin-when-cross-origin'
 frame.src=current.source+'/play/';box.classList.add('arc-running');open.hidden=true;back.hidden=false;box.append(frame);msg.textContent='Opening game…';box.scrollIntoView({block:'center',behavior:'instant'})
 timer=setInterval(()=>frame?.contentWindow?.postMessage('check-game',current.source),350)
 deadline=setTimeout(()=>{reset();msg.textContent='The game did not respond. Try again or open the official site.';open.querySelector('span').textContent='Try again'},22000)
 }
 back.onclick=reset
 zoom.onclick=async()=>{if(document.fullscreenElement){await document.exitFullscreen();return}
 if(player.classList.contains('arc-full'))player.classList.remove('arc-full')
 else try{await player.requestFullscreen()}catch{player.classList.add('arc-full')}
 sync()}
 function sync(){zoom.querySelector('span').textContent=document.fullscreenElement||player.classList.contains('arc-full')?'Exit':'Full screen'}
 document.addEventListener('fullscreenchange',sync)
 document.addEventListener('keydown',e=>{if(e.key==='Escape'){player.classList.remove('arc-full');sync()}})
 const drill=select('.arc-drill'),buttons=[...drill.querySelectorAll('button[data-answer]')]
 let q=0,hits=0
 function question(){const step=current.drill[q];drill.querySelector('h3').textContent=step[1];drill.querySelector('small').textContent=step[0].toUpperCase()+' · '+(q+1)+' / 2';buttons.forEach((b,i)=>{b.disabled=false;b.querySelector('span').textContent=step[i+2]});drill.querySelector('output').textContent='';drill.querySelector('.arc-next').hidden=true}
 buttons.forEach((b,i)=>b.onclick=()=>{const step=current.drill[q],ok=i==step[4];if(ok)hits++;buttons.forEach(a=>a.disabled=true);const next=drill.querySelector('.arc-next');next.hidden=false;next.textContent=q?'↻ Practice again':'Next decision →';drill.querySelector('output').textContent=(ok?'Correct. ':'Try a different approach. ')+step[5]+'  Score '+hits+' / 2'})
 drill.querySelector('.arc-next').onclick=()=>{q=1-q;if(!q)hits=0;question();buttons[0].focus()}
 question()
})();