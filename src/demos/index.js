/* All demo pieces, in display order, keyed by id. Computed once (it takes a few milliseconds). */
import { nocturnes } from './nocturnes.js';
import { chords } from './chords.js';
import { runs } from './runs.js';
import { studies } from './studies.js';

let cache = null;
export function demos() {
  if (!cache) cache = Object.fromEntries([...nocturnes(), ...chords(), ...runs(), ...studies()].map(d => [d.id, d]));
  return cache;
}
