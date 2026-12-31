import { expect, it } from 'vitest';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { sansEtalement, signalementsDesInterieurs } from './interieurs';
import ubersreik from './ubersreik.json';
import { autourDuSecteur, lireVille, scenarioDeVille } from './ville';

const cat = catalogueDuProcessus();

it('un secteur bien bâti n’a rien à redire ; ses passages ôtés, ses pièces ne s’atteignent plus', () => {
  const ville = lireVille(ubersreik, cat), id = 'auberge-de-la-chope';
  let n = 0;
  const { scene } = scenarioDeVille(ville, id).construire(() => `e${n++}`, cat), autour = autourDuSecteur(ville, id, cat);
  expect(signalementsDesInterieurs({ scene, autour }, cat)).toEqual([]);
  const mures = { ...scene, batiments: scene.batiments!.map((b) => ({ ...b, passages: b.passages?.filter((p) => p.type !== 'baie') })) };
  expect(signalementsDesInterieurs({ scene: mures, autour }, cat)).not.toEqual([]);
});

it('étaler une grande collection dans un seul push échoue, et `push` revient tel', () => {
  const { push } = Array.prototype;
  expect(() => sansEtalement(() => [].push(...new Array<never>(5_001)))).toThrow(RangeError);
  expect(sansEtalement(() => { const l = [1]; l.push(2, 3); return l; })).toEqual([1, 2, 3]);
  expect(Array.prototype.push).toBe(push);
});
