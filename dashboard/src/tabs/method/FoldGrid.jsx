// A grid of Method cards. Each card keeps its own "More info" (Vahid,
// 11 Dec 2026: More info sticks to its box); the one fold under the whole
// grid, which belonged to no card, is gone.
export default function FoldGrid({ className = '', children }) {
  return <div className={className}>{children}</div>;
}
