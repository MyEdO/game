/**
 * La Taille d'un lieu du Codex se pose avec sa provenance : le livre et la page, ou la raison maison. MSRC 40 l.41-47 ;
 * MyEdO/game#5628
 */
import { describe, expect, it } from 'vitest';
import { schema } from './locations';
import { parserSousCatalogue } from '../../catalogue/references';
import { catalogueDuProcessus } from '../../../catalogueDuProcessus';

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

describe('la provenance d’un lieu du Codex', () => {
  const { source: _livre, ...sansSource } = LIEU;
  const MAISON = 'nom, position et nature relevés sur une carte';

  it('est le livre ou la raison maison du lieu relevé sur une carte. MyEdO/game#5702', () => {
    expect(fautes(LIEU)).toEqual([]);
    expect(fautes({ ...sansSource, maison: MAISON })).toEqual([]);
  });

  it('est refusée absente ou double', () => {
    expect(fautes(sansSource)).toEqual([
      { path: ['source'], message: 'provenance manquante : cite le livre et la page, ou dis la raison maison de l’entrée.' },
    ]);
    expect(fautes({ ...LIEU, maison: MAISON })).toEqual([
      { path: ['maison'], message: 'provenance double : choisis la référence au livre ou la raison maison.' },
    ]);
  });
});
