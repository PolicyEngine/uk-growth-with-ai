import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import GuessPound, { guessSide } from './GuessPound.jsx';
import { D } from './shared.jsx';

describe('the lost pound: take a guess first', () => {
  const share = D.sankey.tax_benefit_share_pct;
  it('says which way the study lies from the guess', () => {
    expect(guessSide(share + 20)).toBe('less');
    expect(guessSide(share - 20)).toBe('more');
    expect(guessSide(share + 4)).toBe('close');
    expect(guessSide(50, null)).toBeNull();
  });
  it('prints no pence before the slider moves, and never the study’s figure', () => {
    const { container } = render(<GuessPound />);
    expect(container.textContent).not.toMatch(/\d+p\b/);
    fireEvent.change(screen.getByRole('slider'), { target: { value: '80' } });
    fireEvent.click(screen.getByRole('button', { name: 'Lock in my guess' }));
    expect(screen.getByRole('status').textContent).toBe('You said 80p. The study finds less; the next scene shows how much.');
    expect(container.textContent).not.toContain(String(Math.round(share)));
  });
});
