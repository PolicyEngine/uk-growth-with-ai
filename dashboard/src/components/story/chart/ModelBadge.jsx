import D from '@/data/aiStudy2425.json';
import { NavLink } from '@/lib/nav.jsx';

// Which model a figure comes from, top-left of its frame: the model's name
// as plain meta text (round 1: no icon, no pill).
//   <ModelBadge model="oguk" />
// uk-ai-study's label comes from its data file: the model year
// (model_year_label) and, only while the study is provisional, that word.
export const studyLabel = (d = D) => ['Household study', d.model_year_label, d.provisional ? 'provisional' : null].filter(Boolean).join(' · ');
export const MODELS = {
  official: { label: 'Official statistics', icon: 'record' },
  oguk: { label: 'Macro model', icon: 'model' },
  aistudy: { label: studyLabel(), icon: D.provisional ? 'provisional' : 'households' },
};

const LINK = { oguk: { anchor: 'm-model' }, aistudy: { sub: 'households' } };

export default function ModelBadge({ model, className = '' }) {
  const m = MODELS[model];
  if (!m) return null;
  // the name links to the model's method (Vahid, 14 Dec)
  const to = LINK[model];
  return (
    <span className={`ch-badge ${className}`.trim()} data-model={model}>
      {to ? (
        <NavLink tab="method" sub={to.sub} anchor={to.anchor} className="nav-link scope-link">
          {m.label}
        </NavLink>
      ) : (
        m.label
      )}
    </span>
  );
}
