/**
 * LES SECRETS D'UN PRÉTIRÉ (MyEdO/game#3884) : offerts un à un à son engagement, chacun donne sa somme et joue ses effets ; le grand secret va avec
 * la fiche. EDOC 145 l.508-518 ; ZI 52 l.148-160
 */
import { SOURCE_DE_TEST } from './bourse.testkit';
import { describe, expect, it } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { draineEtapes } from './cascade.testkit';
import { PRETIRE_DE_TEST, poserLesPretires } from './creation/pretireDeTest.testkit';
import { adresseDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { idDuPretire } from '../lib/idDeHerosDuRoster';
import { placeDuHeros } from './compagnies';
import { creditBourse } from './bourseFlow';
import { bourseOf } from '../engine/bourse';
import { fromBrass, toBrass } from '../engine/money';
import { garanti } from '../lib/garanti';
import type { EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import type { EntreeVivante } from '../data/schemas/datasets';

const descRef = adresseDeTest('livre-de-test');
const AVEC_SECRETS: EntreeVivante<EntreeDuDataset<'pregens'>> = {
  ...PRETIRE_DE_TEST,
  richesse: { monnaie: 'brass', count: { fixed: 0 } },
  secrets: {
    grand: { id: 'grand', label: 'Grand', descRef, ops: [{ op: 'effetDurable', effet: 'endolori', sansEcheance: true }] },
    auChoix: [
      { id: 'dit', label: 'Dit', descRef },
      { id: 'vole', label: 'Volé', descRef, ops: [{ op: 'effetDurable', effet: 'distrait', sansEcheance: true }] },
    ],
    somme: { monnaie: 'brass', count: { fixed: 6 } },
    volee: 'vole',
  },
};
const ID = idDuPretire(PRETIRE_DE_TEST.id);

/** Recrute le prétiré et répond `choix` aux secrets offerts ; rend les étapes de secret. */
function recruter(banc: Banc, choix: string[]) {
  const reste = [...choix];
  banc.getState().recruterLeHeros({ pretire: PRETIRE_DE_TEST.id });
  return draineEtapes(banc.getState, 50, undefined, (e) => (e.kind === 'secretDuHeros' ? reste.shift() ?? 'aucun' : undefined)).filter((e) => e.kind === 'secretDuHeros');
}
const heros = (banc: Banc, id = ID) => garanti(placeDuHeros(banc.getState(), id), id, 'héros').heros;
const effets = (banc: Banc) => (heros(banc).activeEffects ?? []).map((e) => e.effectId);

describe('les secrets d’un prétiré', () => {
  it('le grand secret va avec la fiche ; sans autre secret, ni somme ni effet', () => {
    poserLesPretires([AVEC_SECRETS]);
    const banc = ouvrirLeBanc();
    const etapes = recruter(banc, []);
    expect(etapes.map((e) => e.options?.map((o) => o.key))).toEqual([['dit', 'vole', 'aucun']]);
    expect(effets(banc)).toEqual(['endolori']);
    expect(toBrass(bourseOf(heros(banc)))).toBe(0);
  });

  it('chaque secret pris donne sa somme et ses effets, et ne s’offre plus', () => {
    poserLesPretires([AVEC_SECRETS]);
    const banc = ouvrirLeBanc();
    const etapes = recruter(banc, ['dit', 'vole']);
    expect(etapes.map((e) => e.options?.map((o) => o.key))).toEqual([['dit', 'vole', 'aucun'], ['vole', 'aucun']]);
    expect(effets(banc)).toEqual(['endolori', 'distrait']);
    expect(toBrass(bourseOf(heros(banc)))).toBe(12);
    expect(banc.getState().journal.filter((e) => e.sorte === 'secret')).toHaveLength(2);
  });

  it('la somme volée manque au plus riche compagnon', () => {
    poserLesPretires([{ ...AVEC_SECRETS, id: 'compagnon', secrets: undefined }, AVEC_SECRETS]);
    const banc = ouvrirLeBanc();
    banc.getState().recruterLeHeros({ pretire: 'compagnon' });
    draineEtapes(banc.getState);
    const compagnon = idDuPretire('compagnon');
    creditBourse(banc.getState, banc.setState, compagnon, fromBrass(20), SOURCE_DE_TEST);
    recruter(banc, ['vole']);
    expect([toBrass(bourseOf(heros(banc))), toBrass(bourseOf(heros(banc, compagnon)))]).toEqual([6, 14]);
  });

  it('un secret envers une personne fait désigner un compagnon', () => {
    const secrets = { ...garanti(AVEC_SECRETS.secrets, AVEC_SECRETS.id, 'secrets'), auChoix: [{ id: 'ami', label: 'Ami', descRef, ops: [{ op: 'grantPsychTrait' as const, psychType: { id: 'camaraderie' }, envers: 'personneChoisie' as const }] }] };
    poserLesPretires([{ ...AVEC_SECRETS, id: 'compagnon', secrets: undefined }, { ...AVEC_SECRETS, secrets }]);
    const banc = ouvrirLeBanc();
    banc.getState().recruterLeHeros({ pretire: 'compagnon' });
    draineEtapes(banc.getState);
    recruter(banc, ['ami']);
    draineEtapes(banc.getState);
    expect(JSON.stringify(heros(banc).psychTraits)).toContain(idDuPretire('compagnon'));
  });

  it('un prétiré sans secret n’en offre aucun', () => {
    poserLesPretires();
    expect(recruter(ouvrirLeBanc(), [])).toEqual([]);
  });
});
