/**
 * La Taille d'un lieu du Codex se pose avec sa provenance : le livre et la page, ou la raison maison. MSRC 13 l.44-50 ;
 * MyEdO/game#5628
 */
import { describe, expect, it } from 'vitest';
import { schema } from './locations';
import { parserSousCatalogue } from '../catalogue/references';
import { catalogueDuProcessus } from '../../catalogueDuProcessus';

const LIEU = { id: 'lieu-jouet', type: 'locations', label: 'Lieu jouet', parent: null, prefix: null, suffix: null, source: { book: 'livre-de-base', page: 118 } };
const fautes = (lieu: object) => {
  const r = parserSousCatalogue(schema, [lieu], catalogueDuProcessus());
  return r.success ? [] : r.error.issues.map((i) => ({ path: i.path.slice(1), message: i.message }));
};

describe('la Taille d’un lieu du Codex', () => {
  it('se pose avec sa provenance, livre ou maison', () => {
    expect(fautes({ ...LIEU, taille: 2, provenanceDeLaTaille: { source: { book: 'livre-de-base', page: 118 } } })).toEqual([]);
    expect(fautes({ ...LIEU, taille: 3, provenanceDeLaTaille: { maison: 'symbole de ville de la carte' } })).toEqual([]);
    expect(fautes(LIEU)).toEqual([]);
  });

  it('est refusée sans provenance, au chemin de sa provenance', () => {
    expect(fautes({ ...LIEU, taille: 2 })).toEqual([
      { path: ['provenanceDeLaTaille'], message: 'provenance manquante : cite le livre et la page, ou dis la raison maison de la taille.' },
    ]);
  });
});
