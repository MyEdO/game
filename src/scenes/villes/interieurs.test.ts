import { expect, it } from 'vitest';
import { maison, type Maison, rectangle, sceneDe } from '../../bati.testkit';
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

it('un logis d’office a un lit et un atelier un poste ; sans place où dormir ni travailler, il le signale', () => {
  const porte = { type: 'porteDeFacade' as const, modele: 'cintree' as const, cote: 2, x: 0, largeurM: 1, hauteurM: 2.1, z: 0.1, couleur: '#999183', teinte: '#70472f' };
  const e = maison('forge', rectangle(0, 0, 9, 8), [porte]), scene = sceneDe(40, [{ ...e, batisseur: { ...(e.batisseur as Maison), metier: 'forgeron' } }, maison('logis', rectangle(12, 0, 21, 8), [porte])]);
  const sans = (usage: string) => ({ ...cat, 'props.json': cat['props.json'].map((p) => (p.places ? { ...p, places: p.places.filter((q) => q.usage !== usage) } : p)) });
  expect(signalementsDesInterieurs({ scene, autour: [] }, cat)).toEqual([]);
  expect(signalementsDesInterieurs({ scene, autour: [] }, sans('dormir'))).toEqual(['Dans la maison « logis », on n’atteint pas tous les lits.']);
  expect(signalementsDesInterieurs({ scene, autour: [] }, sans('travailler'))).toEqual([expect.stringContaining('L’atelier de « forge »')]);
});

it('étaler une grande collection dans un seul push échoue, et `push` revient tel', () => {
  const { push } = Array.prototype;
  expect(() => sansEtalement(() => [].push(...new Array<never>(5_001)))).toThrow(RangeError);
  expect(sansEtalement(() => { const l = [1]; l.push(2, 3); return l; })).toEqual([1, 2, 3]);
  expect(Array.prototype.push).toBe(push);
});
