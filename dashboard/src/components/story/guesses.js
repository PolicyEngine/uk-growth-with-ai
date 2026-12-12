'use client';

import { useSyncExternalStore } from 'react';

// The reader's locked-in guesses (Vahid, 12 Dec: "refer to it next and
// compare"). One small store for the page visit: a guess card writes its
// value when the reader locks it in; the scene after it reads it and
// compares. Nothing is saved beyond the page.
const values = new Map();
const subs = new Set();
const emit = () => subs.forEach((f) => f());
export function setGuess(key, v) {
  values.set(key, v);
  emit();
}
export function clearGuess(key) {
  values.delete(key);
  emit();
}
export function getGuess(key) {
  return values.has(key) ? values.get(key) : null;
}
const subscribe = (f) => {
  subs.add(f);
  return () => subs.delete(f);
};
export function useGuess(key) {
  return useSyncExternalStore(subscribe, () => getGuess(key), () => null);
}
