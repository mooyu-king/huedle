function makePuzzle(mode, seed) {
  let state = 2166136261;
  for (const c of mode + seed) state = Math.imul(state ^ c.charCodeAt(0), 16777619);
  function random(n) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return Math.floor(state / 4294967296 * n);
  }
  const side = mode === 'mosaic' ? 6 : mode === 'field' ? 4 : 0;
  const size = side ? side * side : 8;
  const anchors = side ? [0,side-1,size-side,size-1] : [0,7];
  const hue = random(360), span = 65 + random(95);
  const colors = Array.from({length:size}, (_, i) => {
    const x = side ? i % side / (side - 1) : i / 7;
    const y = side ? Math.floor(i / side) / (side - 1) : x;
    if (mode === 'mosaic') {
      const direction = hue % 2 ? 1 : -1;
      return 'hsl(' + (hue + direction*(span*x + 52*y + 40*x*y)) + ' ' +
        (45 + 37*x + 7*y) + '% ' + (34 + 36*y + 7*x) + '%)';
    }
    if (mode === 'saturation') return 'hsl(' + hue + ' ' + (8 + i*12) + '% 53%)';
    return 'hsl(' + (hue + span*x + 18*y) + ' 66% ' + (36 + 40*y) + '%)';
  });
  const order = colors.map((_, i) => i);
  const slots = order.filter(i => !anchors.includes(i));
  for (let j = slots.length-1; j>0; j--) {
    const a = slots[j], b = slots[random(j+1)];
    [order[a], order[b]] = [order[b], order[a]];
  }
  if (order.every((v,i)=>v===i)) {
    const [a,b]=slots;
    [order[a],order[b]]=[b,a];
  }
  // A learnable first guess: each channel is a repeated hex digit.
  const rgb = Array.from({length:3},()=>random(16)*17);
  return {colors, order, anchors, rgb};
}
if (typeof module !== 'undefined') module.exports = makePuzzle;
