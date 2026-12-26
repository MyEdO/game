// @vitest-environment jsdom
/** Le sol d'une scène en image (`solEnImage.ts`, MyEdO/game#7827) : ses morceaux, peints l'un sur l'autre, redonnent le dessin. */
import { expect, it } from 'vitest';
import { props } from '../../src/data';
import { morceauxDuSol } from './solEnImage';

const LONG = 'M0,0L1,1'.repeat(12_000);
const SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 9 9" width="9" height="9"><defs><symbol id="plateau-tuile"><path d="M0,0"/></symbol>`
  + `<pattern id="plateau-pavage"><use href="#plateau-tuile"/></pattern><filter id="plateau-voile"/><g id="plateau-oublie"/></defs>`
  + `<rect class="fond" fill="url(#plateau-pavage)"/><path class="un" d="${LONG}"/><g class="deux" filter="url(#plateau-voile)"><radialGradient id="plateau-lueur"/><path d="${LONG}"/></g><path class="trois" fill="url(#plateau-lueur)" d="${LONG}"/></svg>`;

it('chaque morceau garde l’ordre du dessin et n’emporte que les définitions qu’il emploie, celles qu’elles nomment comprises', () => {
  const lus = [...morceauxDuSol(SVG)].map((m) => new DOMParser().parseFromString(m, 'image/svg+xml').documentElement);
  expect(lus.map((r) => [
    [...r.children].flatMap((el) => (el.localName === 'defs' ? [] : [el.getAttribute('class')])),
    [...r.querySelectorAll('defs > [id]')].map((el) => el.id).sort(),
    r.getAttribute('viewBox'),
  ])).toEqual([
    [['fond', 'un'], ['plateau-pavage', 'plateau-tuile'], '0 0 9 9'],
    [['deux'], ['plateau-voile'], '0 0 9 9'],
    [['trois'], ['plateau-lueur'], '0 0 9 9'],
  ]);
});

it('le dessin de chaque décor se lit en XML : un seul qui ne s’y lit pas, et la scène où il se dresse n’a plus de sol (MyEdO/game#7875)', () => {
  const dessines = props.filter((p) => p.svg);
  expect(dessines.length, 'témoin').toBeGreaterThan(100);
  expect(dessines.filter((p) => new DOMParser().parseFromString(p.svg!, 'image/svg+xml').querySelector('parsererror')).map((p) => p.id)).toEqual([]);
});
