import IconLine from '@/components/ui/IconLine.jsx';

// Short bullets, each led by its icon (Vahid, 11 Dec 2026: "a lot of
// bullets and icons"): a page's opening (`boxed`) or a card's body.
//   <Points items={[['model', 'One short line'], ...]} boxed />
export default function Points({ items, boxed = false, className = '', ...rest }) {
  return (
    <ul className={`points${boxed ? ' is-boxed' : ''} ${className}`.trim()} {...rest}>
      {items.filter(Boolean).map(([concept, text], i) => (
        <IconLine as="li" key={i} concept={concept}>
          {text}
        </IconLine>
      ))}
    </ul>
  );
}
