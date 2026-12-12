import { cloneElement, isValidElement } from 'react';
import IconLine from '@/components/ui/IconLine.jsx';

// One finding in one box (item-18-fable.md): an optional plain icon and a
// bold lead (title-level, so no full stop: Vahid, 18 Nov; a trailing one in
// the caller's words is dropped here), then two or three plain lines (full
// sentences; a line may be { icon, text } to lead with its icon), an optional note, and optional children (a chart or a table)
// under them. A white box with a hairline border, like a card: no tint,
// no bar, no pills. `actions` (optional) sits at the end of the lead row:
// a card's sources and download buttons. The text follows the pickers, so
// it is a polite live region.
//   <Finding icon="age" lead="…" lines={['…', '…']} note={…} layout="stack | side">{children}</Finding>
// layout="side": at 900px and wider the text is the left column and the
// children the right; below that everything stacks in slot order.
// the lead without a final full stop: a string, or an element whose one
// child is a string (<span data-claim="lead">…</span>)
export function noStop(x) {
  if (typeof x === 'string') return x.replace(/\.$/, '');
  if (isValidElement(x) && typeof x.props.children === 'string') return cloneElement(x, {}, x.props.children.replace(/\.$/, ''));
  return x;
}

export default function Finding({ id, icon, lead, lines = [], note, actions, children, layout = 'stack', className = '' }) {
  const shown = lines.filter(Boolean);
  return (
    <section className={`finding${layout === 'side' ? ' is-side' : ''} ${className}`.trim()} id={id}>
      <div className="finding-head">
        {icon ? (
          // the shared IconLine, body tier (16px bold lead, 18px icon)
          <IconLine concept={icon} tier="body" className="finding-lead" iconClassName="finding-icon" aria-live="polite">
            {noStop(lead)}
          </IconLine>
        ) : (
          <p className="finding-lead" aria-live="polite">
            <span>{noStop(lead)}</span>
          </p>
        )}
        {actions ? <div className="finding-actions">{actions}</div> : null}
      </div>
      {shown.length ? (
        <ul className="finding-lines" aria-live="polite">
          {shown.map((l, i) =>
            l.icon ? (
              <IconLine as="li" key={i} concept={l.icon}>
                {l.text}
              </IconLine>
            ) : (
              <li key={i}>{l}</li>
            ),
          )}
        </ul>
      ) : null}
      {note ? <p className="finding-note">{note}</p> : null}
      {children ? <div className="finding-body">{children}</div> : null}
    </section>
  );
}
