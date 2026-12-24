'use client';

import { Tex } from '@/lib/katex.jsx';
import IconLine from '@/components/ui/IconLine.jsx';
import { MathText } from '@/components/ui/MathSym.jsx';

// The model in equations (Vahid, 12 Dec: "I want more math here"). Each
// line is checked against its source: production and the two foreign
// shares are OG-Core's documented equations (docs/book/content/theory,
// firms.md and market_clearing.md) at OG-UK's ε = 1; the ramp is
// uk_growth_with_ai/solve.py (p.gamma, p.Z) with surprise.py ramp_weights;
// the debt-neutral transfer is surprise.py debt_neutral_tr; the gap is
// surprise.py gap_pct.
const ROWS = [
  {
    id: 'production',
    icon: 'model',
    head: 'Production',
    tex: String.raw`Y_t = Z_t\,K_t^{\gamma_t}\,\big(e^{g_y t} L_t\big)^{1-\gamma_t}`,
    say: 'Output is made from capital and effective labour. With ε = 1 this is Cobb-Douglas, so the labour share is exactly 1 − γ.',
  },
  {
    id: 'ramp',
    icon: 'timing',
    head: 'Where AI enters',
    tex: String.raw`\gamma_t = \gamma_0 + \omega_t(\gamma_1-\gamma_0),\quad Z_t = 1 + \omega_t(Z_1 - 1),\quad \omega_t = \min\!\Big(1,\ \tfrac{t-t_0}{4}\Big)`,
    narrow: String.raw`\begin{aligned}\gamma_t &= \gamma_0 + \omega_t(\gamma_1-\gamma_0)\\ Z_t &= 1 + \omega_t(Z_1 - 1)\\ \omega_t &= \min\!\Big(1,\ \tfrac{t-t_0}{4}\Big)\end{aligned}`,
    say: 'Automation raises γ. Productivity Z is set to give the scenario’s gain, ending below 1, as γ alone lifts output. Both ramp over four years.',
  },
  {
    id: 'labour-share',
    icon: 'pay',
    head: 'Labour share',
    tex: String.raw`\frac{w_t L_t}{Y_t} = 1-\gamma_t`,
    say: 'So a rise in γ is a fall in the share of output paid as wages, one for one.',
  },
  {
    id: 'foreign-capital',
    icon: 'foreign',
    head: 'Foreign capital',
    tex: String.raw`K_t = K^d_t + K^f_t,\qquad K^f_t = \zeta_K\big(K^{r^*}_t - K^d_t\big)`,
    narrow: String.raw`\begin{aligned}K_t &= K^d_t + K^f_t\\ K^f_t &= \zeta_K\big(K^{r^*}_t - K^d_t\big)\end{aligned}`,
    say: 'Foreigners supply a share ζK of the extra capital firms would want at the world interest rate r*. ζK = 0: a closed capital account.',
  },
  {
    id: 'foreign-debt',
    icon: 'debt',
    head: 'Foreign holders of debt',
    tex: String.raw`D^f_{t+1} - D^f_t = \zeta_D\,(D_{t+1} - D_t)`,
    say: 'Foreigners buy a share ζD of new government debt.',
  },
  {
    id: 'budget',
    icon: 'rule',
    head: 'The budget, debt-neutral',
    tex: String.raw`D_{t+1} = (1+r_{gov,t})D_t + G_t + TR_t + P_t - R_t,\qquad \frac{D_{t+1}}{Y_{t+1}} = \Big(\frac{D}{Y}\Big)^{\text{path}}_{t+1}`,
    narrow: String.raw`\begin{aligned}D_{t+1} &= (1+r_{gov,t})D_t + G_t\\ &\quad + TR_t + P_t - R_t\\ \frac{D_{t+1}}{Y_{t+1}} &= \Big(\frac{D}{Y}\Big)^{\text{path}}_{t+1}\end{aligned}`,
    say: 'Debt grows with interest, spending G, transfers TR and pensions P, less revenue R (main items). Transfers adjust to keep debt/GDP on the path.',
  },
  {
    id: 'gap',
    icon: 'compare',
    head: 'Every result is a gap',
    tex: String.raw`\text{gap}_t(X) = 100\left(\frac{X^{\text{AI}}_t}{X^{\text{path}}_t} - 1\right)`,
    say: 'Each figure compares a run with extra AI against the model’s own forecast path, year by year.',
  },
];

export default function ModelMath() {
  return (
    <div className="info-card mx-card mx-math" id="m-math">
      <h3 className="info-card-title">
        <span>The model in equations</span>
      </h3>
      <ol className="mx-math-list">
        {ROWS.map((r) => (
          <li key={r.id} className="mx-math-row" id={`m-eq-${r.id}`}>
            <IconLine as="p" concept={r.icon} className="mx-math-head">
              {r.head}
            </IconLine>
            {/* a long one is stacked on a phone; it still scrolls if narrower */}
            <div className={`mx-math-eq${r.narrow ? ' has-narrow' : ''}`} {...(r.narrow ? { tabIndex: 0, role: 'group', 'aria-label': `Equation: ${r.head}` } : {})}>
              {r.narrow ? (
                <>
                  <span className="is-wide">
                    <Tex tex={r.tex} display />
                  </span>
                  <span className="is-narrow">
                    <Tex tex={r.narrow} display />
                  </span>
                </>
              ) : (
                <Tex tex={r.tex} display />
              )}
            </div>
            <p className="mx-math-say">
              <MathText>{r.say}</MathText>
            </p>
          </li>
        ))}
      </ol>
    </div>
  );
}
