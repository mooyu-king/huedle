(() => {
  const route = '/api/leaderboard';
  const inFlight = new Map();
  const saved = new Map();

  async function read(path, options) {
    const response = await fetch(path,{
      cache:'no-store',credentials:'same-origin',
      signal:AbortSignal.timeout(8000),...options
    });
    if (!response.ok) {
      const data = await response.json().catch(()=>({}));
      throw new Error(data.error || 'leaderboard_unavailable');
    }
    return response.json();
  }

  function sync(day, record) {
    if (record?.stage!==2 || !Number.isInteger(record.score)) return Promise.resolve({state:'unfinished'});
    if (!Array.isArray(record.stage1Moves)) return Promise.resolve({state:'legacy'});
    if (day!==new Date().toISOString().slice(0,10)) return Promise.resolve({state:'closed'});
    if (saved.has(day)) return Promise.resolve(saved.get(day));
    if (inFlight.has(day)) return inFlight.get(day);

    const post = async () => {
      try {
        await read(route+'/session',{method:'POST'});
        const {me} = await read(route+'/submit',{
          method:'POST',headers:{'Content-Type':'application/json'},
          body:JSON.stringify({day,stage1Moves:record.stage1Moves,stage2Moves:record.moves})
        });
        const result = {state:'ranked',me};
        saved.set(day,result);
        return result;
      } catch (error) {
        if (error.message==='day_closed') return {state:'closed'};
        if (error.message==='invalid_result') return {state:'invalid'};
        return {state:'retry'};
      }
    };
    const pending = (navigator.locks ? navigator.locks.request('huedle-ranking-submit',post) : post())
      .catch(()=>({state:'retry'})).finally(()=>inFlight.delete(day));
    inFlight.set(day,pending);
    return pending;
  }

  const statusText = {
    unfinished:'',
    legacy:'Earlier local scores stay in your browser.',
    closed:'This board’s ranking window has closed.',
    retry:'Saved in this browser. Reconnect or refresh today to sync.',
    invalid:'This result could not be verified for the leaderboard.'
  };
  window.HuedleRanking = {
    sync,
    describe(result) {
      if (result.state==='ranked') {
        const {rank,total,today} = result.me;
        return 'Rank #'+rank+' · '+total+' total pts · '+today+'/110 today';
      }
      return statusText[result.state];
    }
  };

  const list = document.getElementById('leaderboard-rows');
  if (!list) return;
  const status = document.getElementById('leaderboard-status');
  const personal = document.getElementById('leaderboard-personal');
  const refresh = document.getElementById('leaderboard-refresh');
  function paint({day,leaders,me}) {
    window.dispatchEvent(new CustomEvent('huedle-rank',{detail:me?.rank}));
    const rows = leaders.map(player => {
      const row = document.createElement('tr');
      if (player.you) row.dataset.you = 'true';
      for (const value of ['#'+player.rank,player.label+(player.you?' (you)':''),player.total]) {
        const cell = document.createElement('td');
        cell.textContent = value;
        row.append(cell);
      }
      return row;
    });
    list.replaceChildren(...rows);
    document.getElementById('leaderboard-table').hidden = rows.length===0;
    status.textContent = rows.length ? 'Top '+rows.length+' · Updated '+day+' UTC' : 'No ranked scores yet. Finish a daily challenge to join.';
    personal.textContent = me?.rank
      ? me.label+' · Rank #'+me.rank+' · '+me.total+' total pts · '+(me.today===null?'No score today':me.today+'/110 today')+' · '+me.days+' scored '+(me.days===1?'day':'days')
      : 'Finish both stages and lock your daily score to get a rank.';
  }

  async function load() {
    if (refresh.disabled) return;
    refresh.disabled = true;
    status.textContent = 'Loading scores…';
    try {
      const day = new Date().toISOString().slice(0,10);
      let record;
      try { record = JSON.parse(localStorage.getItem('huedle-daily-v1/'+day)); } catch {}
      const result = await sync(day,record);
      paint(await read(route));
      document.getElementById('leaderboard-sync').textContent = result.state==='ranked'?'':window.HuedleRanking.describe(result);
    } catch {
      if (!list.children.length) personal.textContent = 'Your online rank is unavailable.';
      status.textContent = 'The leaderboard is unavailable. Try refreshing when you’re online.';
    } finally {
      refresh.disabled = false;
    }
  }
  refresh.onclick = load;
  window.addEventListener('online',load);
  void load();
})();
