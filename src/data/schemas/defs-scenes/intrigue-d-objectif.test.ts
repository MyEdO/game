/** Ce que la porte refuse de l'intrigue d'un objectif, de l'Effet `intriguer` et de la Condition `intrigue`. HEPG 51 ; MyEdO/game#7489 */
import { describe, expect, it } from 'vitest';
import { catalogueAvec } from '../../catalogueAvec.testkit';
import { RUMEUR } from '../../../engine/methodeDIntrigueDeTest.testkit';
import { parserSousCatalogue } from '../catalogue/references';
import { effectSchema } from './effets';

const CAT = catalogueAvec({ 'methodes-d-intrigue.json': [RUMEUR] } as never);
function fautes(effet: object): string[] {
  const r = parserSousCatalogue(effectSchema, effet, CAT);
  return r.success ? [] : r.error.issues.map((i) => i.path.join('.'));
}
const pose = (intrigue: object, plus: object = {}) => ({
  type: 'setObjective', id: 'o', titre: 'o', desc: 'o', ...plus,
  intrigue: { methode: { id: RUMEUR.id }, cible: { presetId: 'dame' }, complexite: { id: 'rue' }, leviers: [{ id: 'curieuse', inverse: true }], cadres: [{ when: { kind: 'flag', expr: 'x' }, dr: -1, tactiques: ['murmure'], label: 'Cadre' }], ...intrigue },
});

describe('l’intrigue posée par un objectif', () => {
  it('se juge à la méthode qu’elle nomme', () => {
    expect(fautes(pose({}))).toEqual([]);
    expect(fautes(pose({ methode: { id: 'nulle' } }))).toContain('intrigue.methode.id');
    expect(fautes(pose({ complexite: { id: 'mineure' } })), 'd’une autre méthode').toEqual(['intrigue.complexite']);
    expect(fautes(pose({ leviers: [{ id: 'dettes' }] }))).toEqual(['intrigue.leviers.0.id']);
    expect(fautes(pose({ cadres: [{ when: { kind: 'flag', expr: 'x' }, dr: -1, tactiques: ['charme'], label: 'Cadre' }] }))).toEqual(['intrigue.cadres.0.tactiques.0']);
  });

  it('n’admet aucun champ de son état', () => {
    expect(fautes(pose({ adhesion: { id: 'vive' } }))).toEqual(['intrigue']);
  });
});

it('l’acte de l’Effet, l’acte, l’adhésion et la complexité de la Condition sont d’une méthode', () => {
  expect(fautes({ type: 'intriguer', acte: { id: 'repandre' } })).toEqual([]);
  expect(fautes({ type: 'intriguer', acte: { id: 'nul' } })).toEqual(['acte']);
  const quand = (c: object) => fautes({ type: 'setObjective', id: 'o', titre: 'o', desc: 'o', quand: { kind: 'intrigue', ...c } });
  expect(quand({ acte: { id: 'ecouter' }, adhesion: { id: 'vive' }, complexite: { id: 'majeure' } })).toEqual([]);
  expect(quand({ acte: { id: 'nul' }, adhesion: { id: 'nulle' }, complexite: { id: 'nulle' } })).toEqual(['quand.acte', 'quand.adhesion', 'quand.complexite']);
});
