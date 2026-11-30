const dailyPrefix = 'huedle-daily-v1/';

function dailyPuzzle(date, stage) {
  const generate = typeof module==='undefined'?makePuzzle:require('./engine.js');
  const puzzle = generate(stage===1?'strip':'mosaic','huedle-'+date);
  if (stage===1) {
    const [a,b,c,d]=puzzle.order.filter(index=>!puzzle.anchors.includes(index)).slice(0,4);
    puzzle.order=puzzle.colors.map((_,index)=>index);
    [puzzle.order[a],puzzle.order[b]]=[b,a];
    [puzzle.order[c],puzzle.order[d]]=[d,c];
  }
  return puzzle;
}

function completion(puzzle, order) {
  const aligned=order.filter((value,index)=>value===index&&!puzzle.anchors.includes(index)).length;
  return Math.round(100*aligned/(order.length-puzzle.anchors.length));
}

function parseDaily(raw) {
  if (!raw) return {stage:1,moves:[],score:null};
  try {
    const record=JSON.parse(raw);
    if ((record.stage!==1&&record.stage!==2)||!Array.isArray(record.moves)) return null;
    if (record.score!==null&&(!Number.isInteger(record.score)||record.score<0||record.score>100||record.stage!==2)) return null;
    return record;
  } catch {
    return null;
  }
}

function dailyPoints(record) {
  if (!record) return 0;
  if (record.stage===2) return 10+(record.score??0);
  return record.earned===true?10:0;
}

function cumulativePoints(storage) {
  let total=0;
  for (let index=0;index<storage.length;index++) {
    const key=storage.key(index);
    if (key?.startsWith(dailyPrefix)) total+=dailyPoints(parseDaily(storage.getItem(key)));
  }
  return total;
}
if (typeof module!=='undefined') module.exports={dailyPuzzle,completion};
