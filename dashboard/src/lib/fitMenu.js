// Where a menu opened by a button goes: below it if it fits there, else on
// the side with more room, and never taller than that room. BAR is the sticky
// tab bar and part rail at the top of the page.
const BAR = 92;
const EDGE = 8;

export function fitMenu(btn, height, viewport, gap = 4) {
  const under = viewport - btn.bottom - gap - EDGE;
  const over = btn.top - gap - BAR;
  const above = height > under && over > under;
  const room = above ? over : under;
  // a button at the very edge: a short list to scroll, not a sliver
  return { above, max: height > room ? Math.max(160, Math.floor(room)) : null };
}
