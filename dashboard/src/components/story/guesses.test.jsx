// Guess cards feed the scene after them: nothing until a guess is locked
// in, then the guess beside the result, and moving the slider clears it.
import { afterEach, describe, expect, it } from 'vitest';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import GuessCompare from './GuessCompare.jsx';
import GuessGdp from '@/tabs/story/part2/GuessGdp.jsx';
import { clearGuess, getGuess } from './guesses.js';

afterEach(() => {
  cleanup();
  act(() => clearGuess('gdp'));
});

describe('guess cards', () => {
  it('compare only once a guess is locked in, and say which way the result lies', () => {
    const { container } = render(
      <>
        <GuessGdp />
        <GuessCompare k="gdp" actual={0.9} fmt={(x) => `+${x.toFixed(1)}%`} close={0.2} what="The model" />
      </>,
    );
    expect(container.querySelector('.guess-compare')).toBeNull();
    const range = container.querySelector('input[type=range]');
    fireEvent.change(range, { target: { value: '2.5' } });
    fireEvent.click(container.querySelector('.p3-guess-btn'));
    expect(getGuess('gdp')).toBe(2.5);
    const line = container.querySelector('.guess-compare').textContent;
    expect(line).toContain('You guessed +2.5%');
    expect(line).toContain('The model: +0.9%, less than you guessed');
    fireEvent.change(range, { target: { value: '1.0' } });
    expect(container.querySelector('.guess-compare')).toBeNull();
  });
});
