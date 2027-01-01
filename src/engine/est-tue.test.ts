/** Tué, ou seulement hors de combat. LDB 14 l.9 ; LDB 18 l.30, l.46 ; AA 45 l.43 ; CRB 038 l.96 ; MyEdO/game#2919 */
import { describe, expect, it } from 'vitest';
import { composer, type Composition } from '../data/schemas/catalogue/catalogue';
import { AUX_ARMES_DE_TEST, REGLES_DES_FLUX, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { blesseDeTest, FICHE_DE_TEST, type SurchargeDeCombattant } from './combattantDeTest.testkit';
import { loseWounds} from './conditions';
import { COND } from './etatsNommes';
import { estTue, isOutOfAction, poserLEtat } from './poseDesEtats';

const source = { book: 'livre-de-base', page: 1 };
const livre = {
  'reglesOptionnelles.json': REGLES_DES_FLUX,
  'etats.json': ['a-terre', 'inconscient', 'hemorragique'].map((id) => ({
    id, type: 'etats' as const, label: id, nonCumulable: id !== 'hemorragique', marqueCouleur: '#6a6a90', source,
  })),
  'talents.json': [{ id: 'protection', type: 'talents', label: 'Protection de test', max: 1, source, combat: { exclutMortSubite: true } }],
  'traits.json': [{ id: 'renvoye', type: 'traits', label: 'Renvoyé de test', source, capabilities: { horsDeCombatAZero: true } }],
} satisfies LivreDeTest;
const composition = (coeur: '4e' | '5e', aa: boolean, regles: Composition['regles'] = {}) =>
  composer(aa ? { ...livre, ...AUX_ARMES_DE_TEST } : livre, { coeur, regles: aa ? { ...regles, 'combat-aa-blessures': 'aa' } : regles });
const LDB = composition('4e', false), AA = composition('4e', true), CRB = composition('5e', false);

const figurant = (pb: number, profil: SurchargeDeCombattant = {}) => blesseDeTest(pb, { id: 'e', camp: 'ennemis', porteurDeFiche: FICHE_DE_TEST, ...profil });
const heros = (pb: number) => blesseDeTest(pb, { id: 'h', camp: 'groupe' });

describe.each([['ldb', LDB, true], ['aa', AA, true], ['crb', CRB, false]] as const)('sous le régime %s', (_regime, cat, mortSubiteTue) => {
  it('un mort est tué, un héros Inconscient à 0 Blessure ne l’est pas', () => {
    const mort = heros(0), h = heros(0);
    mort.dead = true;
    poserLEtat(h, COND.inconscient, 1, cat, { auteur: null });
    expect([estTue(mort, cat), isOutOfAction(h, cat), estTue(h, cat)]).toEqual([true, true, false]);
  });

  it('le figurant que la Mort subite sort par un dépassement est tué hors du CRB seul, et un coup retenu ne tue pas', () => {
    const e = figurant(3);
    loseWounds(e, 5, 'h', [], null, cat);
    if (!isOutOfAction(e, cat)) poserLEtat(e, COND.inconscient, 1, cat, { auteur: 'h' });
    expect([estTue(e, cat), estTue(e, cat, { retenu: true })]).toEqual([mortSubiteTue, false]);
  });

  it('le figurant endormi à Blessures positives, et l’adversaire important Inconscient à 0, ne sont pas tués', () => {
    const endormi = figurant(3), important = figurant(0, { important: true, talents: [{ talentId: 'protection', times: 1 }] });
    for (const c of [endormi, important]) poserLEtat(c, COND.inconscient, 1, cat, { auteur: null });
    expect([estTue(endormi, cat), isOutOfAction(important, cat), estTue(important, cat)]).toEqual([false, true, false]);
  });

  it('la créature que 0 Blessure met hors de combat est tuée, quel que soit le régime ; endormie, non (LDB 85, « Démoniaque »)', () => {
    const demon = (pb: number) => blesseDeTest(pb, { id: 'd', camp: 'ennemis', important: true, porteurDeFiche: FICHE_DE_TEST, traits: [{ id: 'renvoye' }] });
    const renvoye = demon(0), endormi = demon(3);
    poserLEtat(endormi, COND.inconscient, 1, cat, { auteur: null });
    expect([estTue(renvoye, cat), estTue(endormi, cat)]).toEqual([true, false]);
  });

  it('l’engin de siège à 0 Blessure est détruit, celui qui tient encore ne l’est pas', () => {
    expect([0, 4].map((pb) => estTue(blesseDeTest(pb, { id: 'm', camp: 'ennemis', bodyShape: 'engin' as never, inert: true, porteurDeFiche: FICHE_DE_TEST }), cat))).toEqual([true, false]);
  });
});
