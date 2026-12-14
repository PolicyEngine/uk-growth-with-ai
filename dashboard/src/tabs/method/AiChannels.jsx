'use client';

import IconLine from '@/components/ui/IconLine.jsx';
import { NavLink } from '@/lib/nav.jsx';
import { MathText } from '@/components/ui/MathSym.jsx';

// Which channels of AI the macro model carries and which it leaves out, in
// one place near the top of Method (Vahid, 14 Dec: "make sure we clearly say
// what channels of AI we model and which we don't"). Each line restates a
// fact this page already holds: the two production inputs (How it works),
// foreign capital (Closures), and the limits (What the model leaves out).
const IN = [
  ['labour', 'Automation', 'AI raises capital’s share of output (γ), so labour’s share falls.'],
  ['productivity', 'Productivity', 'AI raises output from the same capital and labour (Z).'],
  ['capital', 'Investment', 'Firms add capital as its return rises; part comes from abroad (ζK).'],
  ['finances', 'Public finances', 'Taxes, transfers and debt respond to the new incomes.'],
  ['age', 'Ages and earnings', 'Each age and earnings group saves, works and spends differently.'],
];
const OUT = [
  ['excluded', 'Job loss and unemployment', 'Displacement shows in pay, not jobs (Part 3’s household study covers job loss).'],
  ['excluded', 'New tasks and new jobs', 'AI creating new kinds of work.'],
  ['excluded', 'Shifts in demand', 'One sector: no move towards goods and services that stay scarce.'],
  ['excluded', 'Market power', 'No markups or AI-firm profits beyond the return on capital.'],
  ['excluded', 'Regions, prices and trade', 'One national economy; no money, inflation, exchange rate or trade in goods.'],
];

function Col({ title, concept, rows, className }) {
  return (
    <div className={`ai-ch-col ${className}`}>
      <IconLine as="h3" concept={concept} tier="body" className="ai-ch-h">
        {title}
      </IconLine>
      <ul>
        {rows.map(([c, name, text]) => (
          <IconLine as="li" key={name} concept={c} tier="ui">
            <b>{name}</b> <MathText>{text}</MathText>
          </IconLine>
        ))}
      </ul>
    </div>
  );
}

export default function AiChannels() {
  return (
    <section className="ai-ch" id="m-channels" aria-label="Channels of AI in the macro model">
      <Col title="AI channels the macro model includes" concept="check" rows={IN} className="is-in" />
      <Col title="AI channels it leaves out" concept="excluded" rows={OUT} className="is-out" />
      <p className="ai-ch-more">
        <NavLink tab="method" anchor="m-limits">Every simplification, in What the model leaves out</NavLink>
      </p>
    </section>
  );
}
