'use client';

import Icon from '@/components/ab/Icon.jsx';

// The step from one part to the next (Vahid, 14 Dec: "have a transition
// section"; "between things and sections we are not straight jump"): one
// sentence on what the next part asks and with which model, then a link
// down to its opener. Replaces the bare "Next: part 4" line.
export default function PartBridge({ n, title, to, children }) {
  return (
    <nav className="part-bridge" aria-label={`Next: part ${n}, ${title}`}>
      <p className="part-bridge-kicker">Next · Part {n}</p>
      <p className="part-bridge-title">{title}</p>
      {children ? <p className="part-bridge-lead">{children}</p> : null}
      <a className="part-bridge-go" href={`#${to}`}>
        Continue <Icon name="arrowDown" size={16} />
      </a>
    </nav>
  );
}
