'use client';

import { Fragment } from 'react';
import { NavLink } from '@/lib/nav.jsx';
import { SCENARIOS } from '@/tabs/ai/surprise.js';

// A figure's scope ("UK central · Some foreign capital · 2031") with each
// part a link to where Method explains it (Vahid, 14 Dec: "at least
// hyperlink them"). Back returns to the same place on the page (nav.jsx).
const NAMES = new Set(SCENARIOS.flatMap((s) => [s.label, s.short].filter(Boolean)));
export function scopeAnchor(part) {
  if (/^\d{4}$/.test(part)) return 'm-timing';
  if (/foreign capital/i.test(part)) return 'm-closures';
  if (NAMES.has(part)) return 'm-scenarios';
  return null;
}

export default function ScopeLinks({ text }) {
  const parts = String(text).split(' · ');
  return parts.map((p, i) => {
    const at = scopeAnchor(p);
    return (
      <Fragment key={i}>
        {i ? ' · ' : null}
        {at ? (
          <NavLink tab="method" anchor={at} className="nav-link scope-link">
            {p}
          </NavLink>
        ) : (
          p
        )}
      </Fragment>
    );
  });
}
