/**
 * La valeur du Momentum au Test sous le cœur `5e` (#6163) : une source d'Advantage au seul Test de Corps à corps, comptée
 * à la porte des jets (`avantageDuTest`), sans bonus chiffré ; le Momentum d'un camp sans fiche est une source que porte
 * la cible du Test. Au cœur `4e`, l'Avantage vaut +10 par point. Au Contact donne et retire l'élan de l'Opposé de Corps
 * à corps. CRB 037 l.11-17 ; CRB 024 l.50-54 ; LDB 14 l.206, l.213, l.217 ; LDB 62 l.174
 */
import { describe, it, expect, afterEach, vi } from 'vitest';
import { ouvrirLeBanc, catalogueDuBanc, catalogueDuJeu5e, JEU_DE_TEST_5E, type Banc } from './banc.testkit';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { avecSource, cibleDuTest, jeterLeDe, type JetDeTest } from '../engine/tests';
import { getTestPolicy } from '../engine/testPolicy';
import { advantageModLine, attackTestOf, defenseTestOf } from '../engine/combat';
import { elanDe, poserLElan } from '../engine/elan';
import { elanFixe } from '../engine/elan.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { imposerLesD100 } from './battleRng.testkit';
import { draineCascade } from './cascade.testkit';
import { openSequenceRound, setSequenceChargeUtile } from './sequenceCore';
import { donnerUnTourNeuf, heroDuDuel, MELEE, ouvrirLeCombat } from './combatDeTest.testkit';
import { designeGaranti } from './ligneDeJet';
import { HABITUE } from './taverne/partie';
import { TAVERN_ROUND_KIND } from './taverne/genres';
import { testScene } from '../scenes/test-fixture';
import { setRule } from '../engine/policy';
import { campGain, reconcileAdvantageToPool } from './combat/advantagePool';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { CeQueTeste } from '../engine/tests';
import type { Combatant, LigneDeSource, Weapon } from '../engine/types';

const CAT_5E = catalogueDuJeu5e();
const CAT_4E = catalogueDuBanc();
const ARC: Weapon = { label: 'Arc', type: 'distance', damage: { plusBF: false, flat: 4 }, qualities: [] };

afterEach(() => { vi.restoreAllMocks(); });

/** Le dé 61 du Test `teste` de `porteur`, contre 40 à la Difficulté Challenging (+0), jeté par la porte des jets du banc
 *  sous `cat`, le héros `h` au groupe : 16 quand une source d'Advantage l'inverse (CRB 024 l.50-54). */
function deDuTest(cat: Catalogue, h: Combatant, teste: CeQueTeste, porteur: string | null = h.id, sources: readonly LigneDeSource[] = []): number {
  const banc = ouvrirLeBanc({ catalogue: cat });
  banc.setState({ battle: null, party: [h] });
  const policy = getTestPolicy(cat);
  const cible = sources.reduce(avecSource, cibleDuTest(40, 'intermediaire', 0, policy));
  const jet: JetDeTest = { porteur, teste };
  return jeterLeDe(jet, 61, cible, undefined, policy, cat).roll;
}

/** Le Momentum d'un camp sans fiche, que porte la cible. CRB 037 l.13 */
const MOMENTUM_DU_CAMP: LigneDeSource = { label: 'Momentum du camp', famille: 'jet', sens: 'avantage', cause: 'regles/avantage' };

const heros = (elan: number): Combatant => combattantDeTest({ id: 'h', label: 'h', kind: 'heros', advantage: elanFixe(elan), weapons: [MELEE, ARC] });

describe('Momentum au Test, cœur 5e (CRB 037 l.13)', () => {
  const h = heros(1);
  it.each<[string, CeQueTeste]>([
    ['attaque de Corps à corps', attackTestOf(h, MELEE, 'melee', { cat: CAT_5E })],
    ['Parade', designeGaranti(defenseTestOf(h, 'parade', MELEE, undefined, CAT_5E), 'Parade')],
  ])('donne l’Advantage au Test de Corps à corps : %s', (_, teste) => {
    expect(deDuTest(CAT_5E, h, teste)).toBe(16);
  });

  it.each<[string, CeQueTeste]>([
    ['tir', attackTestOf(h, ARC, 'distance', { cat: CAT_5E })],
    ['Esquive', designeGaranti(defenseTestOf(h, 'esquive', undefined, undefined, CAT_5E), 'Esquive')],
    ['Incantation', { skill: { id: 'langue', spec: 'magick' } }],
  ])('ne donne rien à un autre Test : %s', (_, teste) => {
    expect(deDuTest(CAT_5E, h, teste)).toBe(61);
  });

  it('sans Momentum, le Test de Corps à corps n’a pas d’Advantage', () => {
    expect(deDuTest(CAT_5E, heros(0), attackTestOf(h, MELEE, 'melee', { cat: CAT_5E }))).toBe(61);
  });

  it('ne donne aucun bonus chiffré ; au cœur 4e, l’Avantage vaut +10 par point et n’est pas une source (LDB 14 l.213)', () => {
    expect(advantageModLine({ advantage: elanFixe(1) }, CAT_5E)).toBeNull();
    expect(advantageModLine({ advantage: elanFixe(2) }, CAT_4E)?.value).toBe(20);
    expect(deDuTest(CAT_4E, heros(2), attackTestOf(h, MELEE, 'melee', { cat: CAT_4E }))).toBe(61);
  });

  it('la source que porte la cible compte sans porteur, nul ou introuvable (CRB 037 l.13)', () => {
    const teste = attackTestOf(h, MELEE, 'melee', { cat: CAT_5E });
    expect(deDuTest(CAT_5E, heros(0), teste, null, [MOMENTUM_DU_CAMP]), 'porteur nul').toBe(16);
    expect(deDuTest(CAT_5E, heros(0), teste, 'fiche-hors-de-l-etat', [MOMENTUM_DU_CAMP]), 'porteur introuvable').toBe(16);
    expect(deDuTest(CAT_5E, heros(0), teste, 'fiche-hors-de-l-etat'), 'sans source').toBe(61);
  });
});

describe('Bagarre d’un camp sans fiche, cœur 5e (CRB 037 l.13)', () => {
  const SOURCE = { book: 'core-rulebook-5e', page: 1 } as const;
  const BAGARRE = 'bagarre-6163';
  const CAT = catalogueAvec({ 'tavernGames.json': [{
    id: BAGARRE, type: 'tavernGames', label: 'Bagarre', skill: { id: 'corps-a-corps', spec: 'bagarre' }, mode: 'oppose',
    avantage: true, desc: 'Jeu de test.', source: SOURCE,
  }] as never }, JEU_DE_TEST_5E.composition);

  /** Le dé de l'habitué à la manche ouverte quand son camp porte `elan` : son jet tombe le premier, à 61. */
  function deDeLHabitue(elan: number): number {
    const banc: Banc = ouvrirLeBanc({ catalogue: CAT });
    const h = combattantDeTest({ id: 'h', label: 'h', kind: 'heros' });
    banc.setState({ battle: null, party: [h], pendingCascade: null, sequence: null });
    banc.getState().jouerALaTaverne(h.id, { gameId: BAGARRE, opponent: { kind: 'profil', id: 'humain' } });
    const charge = banc.getState().sequence!.chargeUtile as object;
    setSequenceChargeUtile(banc.getState, banc.setState, { ...charge, advantage: { joueur: elanFixe(0), adversaire: elanFixe(elan) } });
    banc.setState({ pendingCascade: null });
    imposerLesD100(61);
    openSequenceRound(banc.getState, banc.setState);
    const manche = banc.getState().pendingCascade!.participants.find((s) => s.kind === TAVERN_ROUND_KIND)!;
    return manche.participants!.find((r) => r.id === HABITUE)!.result!.roll!;
  }

  it('le Momentum du camp de l’habitué est une source d’Advantage de sa cible', () => {
    expect(deDeLHabitue(1)).toBe(16);
    expect(deDeLHabitue(0)).toBe(61);
  });
});

describe('Au Contact donne et retire l’élan de l’Opposé de Corps à corps (LDB 62 l.174)', () => {
  /** L'Au contact du héros actif contre `foeId`, joué jusqu'au bout : le jet figé de l'adversaire et celui du héros posés
   *  pour l'`issue` du héros. */
  function jouerLAuContact(banc: Banc, foeId: string, issue: 'reussite' | 'echec'): void {
    const [adverse, meneur] = issue === 'reussite' ? [99, 1] : [1, 99];
    imposerLesD100(adverse);
    banc.getState().ouvrirLAuContact(foeId);
    draineCascade(banc.getState, 10, (etape) => (etape.kind === 'auContact' ? meneur : undefined));
  }
  /** L'élan du héros et de l'ennemi, tous deux à `avant`, après l'Au Contact dont `issue` est l'issue du héros. */
  function apresAuContact(cat: Catalogue, issue: 'reussite' | 'echec', avant: [number, number]): [number, number] {
    const banc = ouvrirLeBanc({ catalogue: cat });
    ouvrirLeCombat(banc, testScene(), [heroDuDuel()], 'enc-mutants');
    const b = banc.getState().battle!;
    const H = b.combatants.find((c) => c.kind === 'heros')!;
    const [E, ...autres] = b.combatants.filter((c) => c.kind === 'ennemi');
    for (const m of autres) m.dead = true;
    H.weapons = [{ ...MELEE, reach: 'Longue' }];
    H.engagedWith = [E.id];
    E.engagedWith = [H.id];
    poserLElan(H, avant[0]);
    poserLElan(E, avant[1]);
    donnerUnTourNeuf(banc, H.id);
    jouerLAuContact(banc, E.id, issue);
    const lu = (id: string) => elanDe(banc.getState().battle!.combatants.find((c) => c.id === id)!);
    return [lu(H.id), lu(E.id)];
  }
  const regles = { 'combat-longueur-arme': true };

  it('cœur 4e : le vainqueur gagne +1 Avantage, le perdant perd tous les siens (LDB 14 l.206, l.217)', () => {
    const cat = catalogueAvec({}, { regles });
    expect(apresAuContact(cat, 'reussite', [0, 2]), 'le héros l’emporte').toEqual([1, 0]);
    expect(apresAuContact(cat, 'echec', [2, 0]), 'l’ennemi l’emporte').toEqual([0, 1]);
  });

  it('cœur 4e en Avantage de groupe : le perdant ne vide pas la réserve de son camp (AA 84 l.41-43)', () => {
    setRule('combat-aa-avantage-groupe', true);
    try {
      const banc = ouvrirLeBanc({ catalogue: catalogueAvec({}, { regles: { ...regles, 'combat-aa-avantage-groupe': true } }) });
      ouvrirLeCombat(banc, testScene(), [heroDuDuel()], 'enc-mutants');
      const b = banc.getState().battle!;
      const H = b.combatants.find((c) => c.kind === 'heros')!;
      const [E, ...autres] = b.combatants.filter((c) => c.kind === 'ennemi');
      for (const m of autres) m.dead = true;
      H.weapons = [{ ...MELEE, reach: 'Longue' }];
      H.engagedWith = [E.id];
      E.engagedWith = [H.id];
      donnerUnTourNeuf(banc, H.id);
      campGain(banc.getState, H, 2, 'contenu');
      jouerLAuContact(banc, E.id, 'echec');
      reconcileAdvantageToPool(banc.getState, banc.getState().battle!.combatants.find((c) => c.id === H.id)!);
      expect(banc.getState().battle!.advantagePools?.allies).toBe(2);
    } finally {
      setRule('combat-aa-avantage-groupe', false);
    }
  });

  it('cœur 5e : le vainqueur gagne le Momentum, le perdant le perd (CRB 037 l.11, l.17)', () => {
    const cat = catalogueAvec({}, { regles, coeur: '5e' });
    expect(apresAuContact(cat, 'reussite', [0, 1]), 'le héros l’emporte').toEqual([1, 0]);
    expect(apresAuContact(cat, 'echec', [1, 0]), 'l’ennemi l’emporte').toEqual([0, 1]);
  });
});
