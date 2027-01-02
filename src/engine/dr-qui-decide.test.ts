/**
 * La ligne de chaque camp d'un coup porte le DR qui décide : son écart est le DR net, et tout ce qui l'éloigne du dé est une
 * ligne de `modsDR`. LDB 12 l.160 ; LDB 21 l.27, l.41 ; LDB 62 l.221, l.238, l.286, l.321, l.329 ; LDB 85 l.370 ; #1092, #1152
 */
import { sansLesDR } from './drDeLEchange';
import { cibleBrute, forcedTR } from './tests';
import { describe, expect, it } from 'vitest';
import { catalogueAvec, sourceDuCoeur } from '../data/catalogueAvec.testkit';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import type { LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import {
  finishMelee,
} from './combat';
import { combattantDeTest } from './combattantDeTest.testkit';
import { ciblePsy } from './psych/ciblage';
import { ligneDeRegle } from './reglesChiffrees';
import { sommeDesModificateursDR, type Combatant, type Weapon } from './types';
import { frozenDifficulty, hydrateAttackTR } from './modificateursDAttaque';
import { resolveMelee } from './toucheResolue';
import type { AttackResult, DefenseMode, LignesDeDefense } from './modeDeCombat';

type Qualite = NonNullable<LivreDeTest['qualities.json']>[number];
const qualite = (id: string, mecanique: Partial<Qualite>): Qualite =>
  ({ id, type: 'qualities', label: id, polarite: 'atout', subType: 'arme', desc: 'Qualité de fixture.', source: sourceDuCoeur('4e'), ...mecanique }) as Qualite;
const phase = (id: string, p: 'attaque' | 'attaqueReussie' | 'defenseAdverse' | 'paradeDuDefenseur' | 'paradeAdverse' | 'testRate', drMod: number): Qualite =>
  qualite(id, { passive: [{ op: 'weaponRollMod', phase: p, drMod }] });

const QUALITES = [
  phase('imprecise-fx', 'attaque', -1), phase('pointue-fx', 'attaqueReussie', 1), phase('lente-fx', 'defenseAdverse', 1),
  phase('desequilibree-fx', 'paradeDuDefenseur', -1), phase('enroulement-fx', 'paradeAdverse', -1), phase('peu-fiable-fx', 'testRate', -1),
  qualite('defensive-fx', { capabilities: { bonusDOpposition: 1 } }), phase('pratique-fx', 'testRate', 1),
];
const auCoeur = (coeur: '4e' | '5e') => catalogueAvec({ 'qualities.json': QUALITES }, { regles: {}, coeur });
const CAT = auCoeur('4e');

const arme = (...qualites: string[]): Weapon =>
  ({ uid: qualites.join('+') || 'nue', label: 'Arme de fixture', type: 'melee', damage: { plusBF: true, flat: 2 }, qualities: qualites.map((id) => ({ id })), hand: 'main', hands: 1 });

interface Duel { frappe?: string[]; pare?: string[]; mode?: DefenseMode | 'aucune'; defenseEnv?: LignesDeDefense; de?: [number, number]; attaquant?: Partial<Combatant>; defenseur?: Partial<Combatant> }
/** Capacité de Combat et Agilité de même valeur nue aux deux camps. */
const camps = ({ frappe = [], pare = [], attaquant, defenseur }: Duel) => {
  const carac = combattantDeTest({}).characteristics;
  const characteristics = { ...carac, 'capacite-de-combat': 50, agilite: 50 };
  return {
    a: combattantDeTest({ id: 'a', characteristics, weapons: [arme(...frappe)], ...attaquant }),
    d: combattantDeTest({ id: 'd', camp: 'ennemis', characteristics, groups: ['skaven'], weapons: [arme(...pare)], ...defenseur }),
  };
};
const duel = (cas: Duel): AttackResult => {
  const { a, d } = camps(cas);
  const [attaque, defense] = cas.de ?? [31, 42];
  return resolveMelee(a, d, a.weapons[0], { attaque, defense }, { defense: cas.mode ?? 'parade', defenseEnv: cas.defenseEnv }, CAT);
};
const lignes = (r: AttackResult) => ({
  attaque: (r.attackerDetail?.modsDR ?? []).map(({ dr, ref }) => [ref && 'id' in ref ? ref.id : undefined, dr]),
  defense: (r.defenderDetail?.modsDR ?? []).map(({ dr, ref }) => [ref && 'id' in ref ? ref.id : undefined, dr]),
});
/** Le net signé vers l'attaquant que donnent les deux lignes. */
const ecart = (r: AttackResult): number => r.attackerDetail!.sl - r.defenderDetail!.sl;

const psyDe = (id: 'peur' | 'haine'): number => entreeDe('psychologies', id, CAT)!.attackDR!.amount;
const PEUR: Combatant['psychState'] = [{ type: 'peur', sourceId: 'd', indice: 2, calmeDR: 0 }];
const HAINE: Combatant['psychState'] = [{ type: 'haine', cible: ciblePsy.groupe('skaven'), active: true }];

/** 31 et 42 contre 50 : +2 et +1 DR au dé. */
const CAS: [string, Duel, ReturnType<typeof lignes>][] = [
  ['Imprécise', { frappe: ['imprecise-fx'] }, { attaque: [['imprecise-fx', -1]], defense: [] }],
  ['Pointue, Test réussi', { frappe: ['pointue-fx'] }, { attaque: [['pointue-fx', 1]], defense: [] }],
  ['Pointue, Test raté', { frappe: ['pointue-fx'], de: [71, 42] }, { attaque: [], defense: [] }],
  ['Peu fiable, attaque ratée', { frappe: ['peu-fiable-fx'], de: [71, 42] }, { attaque: [['peu-fiable-fx', -1]], defense: [] }],
  ['Peu fiable, parade ratée', { pare: ['peu-fiable-fx'], de: [31, 72] }, { attaque: [], defense: [['peu-fiable-fx', -1]] }],
  ['Lente, contre une Parade', { frappe: ['lente-fx'] }, { attaque: [], defense: [['lente-fx', 1]] }],
  ['Lente, contre une Esquive', { frappe: ['lente-fx'], mode: 'esquive' }, { attaque: [], defense: [['lente-fx', 1]] }],
  ['Déséquilibrée, à la Parade', { pare: ['desequilibree-fx'] }, { attaque: [], defense: [['desequilibree-fx', -1]] }],
  ['À Enroulement, contre une Parade', { frappe: ['enroulement-fx'] }, { attaque: [], defense: [['enroulement-fx', -1]] }],
  ['À Enroulement, contre une Esquive', { frappe: ['enroulement-fx'], mode: 'esquive' }, { attaque: [], defense: [] }],
  ['Défensive', { pare: ['defensive-fx'] }, { attaque: [], defense: [['defensive-fx', 1]] }],
  ['Peur', { attaquant: { psychState: PEUR } }, { attaque: [['peur', psyDe('peur')]], defense: [] }],
  ['Haine', { attaquant: { psychState: HAINE } }, { attaque: [['haine', psyDe('haine')]], defense: [] }],
];

describe('la ligne d’un Test opposé porte le DR qui décide', () => {
  it.each(CAS)('%s : une ligne nommée, comptée au DR de son camp', (_nom, cas, attendues) => {
    const [nu, r] = [duel({ mode: cas.mode, de: cas.de }), duel(cas)];
    const total = (l: [unknown, number][]) => l.reduce((n, [, dr]) => n + dr, 0);
    expect(lignes(r)).toEqual(attendues);
    expect([r.attackerDetail!.sl, r.defenderDetail!.sl]).toEqual([
      nu.attackerDetail!.sl + total(attendues.attaque as [unknown, number][]), nu.defenderDetail!.sl + total(attendues.defense as [unknown, number][]),
    ]);
    expect(Math.abs(ecart(r))).toBe(r.netSL);
  });

  it('Taille en parade : −2 DR par catégorie, sur la ligne du défenseur (LDB 85 l.370)', () => {
    const deTaille = ligneDeRegle('defense-contre-les-grosses-creatures', 'ecart-2', undefined, CAT)!;
    const [nu, r] = [duel({}), duel({ defenseEnv: { parade: [deTaille], esquive: [] } })];
    expect(sommeDesModificateursDR(r.defenderDetail!.modsDR)).toBe(-4);
    expect([r.defenderDetail!.sl - nu.defenderDetail!.sl, ecart(r)]).toEqual([-4, r.netSL]);
  });

  it('sur les cent dés de chaque camp, l’écart des lignes est le DR net du vainqueur', () => {
    const faux: unknown[] = [];
    for (let de = 1; de <= 100; de++) {
      for (const autre of [3, 42, 58, 97]) {
        const r = duel({ frappe: ['imprecise-fx', 'pointue-fx', 'lente-fx', 'peu-fiable-fx'], pare: ['defensive-fx', 'peu-fiable-fx'], attaquant: { psychState: HAINE }, de: [de, autre] });
        if (ecart(r) !== (r.advantageTo === 'defenseur' ? -r.netSL : r.netSL)) faux.push([de, autre, ecart(r), r.netSL]);
      }
    }
    expect(faux).toEqual([]);
  });
});

describe('le départage se dit à l’égalité que lit le moteur (LDB 12 l.160)', () => {
  const FORT = { characteristics: { ...combattantDeTest({}).characteristics, 'capacite-de-combat': 59, agilite: 50 } };
  it('DR des dés égaux, DR ajustés différents : aucun départage dit', () => {
    const r = duel({ frappe: ['imprecise-fx'], de: [31, 32], attaquant: FORT });
    expect([r.attackerDetail!.sl, r.defenderDetail!.sl, r.netSL]).toEqual([1, 2, 1]);
    expect([r.attackerDetail!.decided, r.defenderDetail!.decided]).toEqual([undefined, undefined]);
  });
  it('DR des dés différents, DR ajustés égaux : la valeur départage, et la ligne du vainqueur le dit', () => {
    const r = duel({ frappe: ['imprecise-fx'], de: [21, 32], attaquant: FORT });
    expect([r.attackerDetail!.sl, r.defenderDetail!.sl, r.netSL]).toEqual([2, 2, 0]);
    expect([r.attackerDetail!.decided, r.defenderDetail!.decided]).toEqual([{ by: 'valeur', own: 59, other: 50 }, undefined]);
  });
});

describe('hors d’un Test opposé et à la re-dérivation', () => {
  it('une attaque sans défense : le DR de la ligne est celui des Dégâts', () => {
    const r = duel({ frappe: ['imprecise-fx', 'pointue-fx'], attaquant: { psychState: HAINE }, mode: 'aucune' });
    expect([lignes(r).attaque.length, r.attackerDetail!.sl]).toEqual([3, r.netSL]);
  });
  it('`sansLesDR` rend le jet d’avant l’échange : redérivé, le coup retrouve ses lignes, comptées une fois', () => {
    const cas: Duel = { frappe: ['imprecise-fx', 'pointue-fx'], attaquant: { psychState: HAINE } };
    const { a, d } = camps(cas);
    const r = duel(cas);
    const ad = r.attackerDetail!;
    const avant = sansLesDR(ad, CAT);
    expect([avant.modsDR, avant.sl]).toEqual([undefined, duel({}).attackerDetail!.sl]);
    const re = finishMelee(a, d, a.weapons[0], hydrateAttackTR(ad, CAT), hydrateAttackTR(r.defenderDetail!, CAT), 'parade', { catalogue: CAT }, undefined, [], undefined, undefined, d.weapons[0], false, undefined, frozenDifficulty(avant), undefined, CAT);
    expect(re).toEqual(r);
  });
});

describe('« Je ne faillirai pas ! » : le camp qui a choisi son résultat l’emporte d’au moins DR +1 (LDB 17 l.68)', () => {
  /** Le coup où `force` a choisi son résultat, au DR de son dé, face au jet de l'autre camp. */
  const force = (cas: Duel, camp: 'attaque' | 'defense' | 'les deux'): AttackResult => {
    const { a, d } = camps(cas);
    const nu = duel(cas);
    const jet = (ligne: NonNullable<AttackResult['attackerDetail']>, choisi: boolean) =>
      (choisi ? forcedTR({ categorie: 'attaque' } as never, 49, cibleBrute(ligne), { plancher: 0 }, 50, undefined, CAT) : hydrateAttackTR(ligne, CAT));
    return finishMelee(a, d, a.weapons[0], jet(nu.attackerDetail!, camp !== 'defense'), jet(nu.defenderDetail!, camp !== 'attaque'), 'parade', { catalogue: CAT }, undefined, [], undefined, undefined, d.weapons[0], false, undefined, undefined, undefined, CAT);
  };
  it.each([[['imprecise-fx']], [['pratique-fx']], [['peu-fiable-fx']], [['lente-fx']], [[]]])('l’attaquant à l’arme %j', (frappe) => {
    const r = force({ frappe, de: [90, 12] }, 'attaque');
    expect([r.hit, r.netSL, ecart(r)]).toEqual([true, 1, 1]);
  });
  it('le défenseur, contre une arme À Enroulement', () => {
    const r = force({ frappe: ['enroulement-fx'], de: [12, 90] }, 'defense');
    expect([r.hit, r.netSL, ecart(r)]).toEqual([false, 1, -1]);
  });
  it('les deux camps : les garanties s’annulent (#1000)', () => {
    expect(force({ frappe: ['imprecise-fx'], de: [90, 90] }, 'les deux').netSL).toBe(1);
    expect(force({ frappe: ['imprecise-fx'], de: [90, 90] }, 'les deux').hit).toBe(false);
  });
});

describe('au cœur 5e, le DR compté fait le verdict de la ligne (CRB 024 l.58-63)', () => {
  const CAT5 = auCoeur('5e');
  const attaque = (de: number, mode: 'parade' | 'aucune', ...frappe: string[]) => {
    const { a, d } = camps({ frappe });
    return resolveMelee(a, d, a.weapons[0], { attaque: de, defense: 42 }, { defense: mode }, CAT5);
  };
  it.each(['parade', 'aucune'] as const)('défense %s : une ligne ne dit jamais réussi sous un DR négatif, ni raté sous un DR positif', (mode) => {
    const faux: unknown[] = [];
    for (let de = 6; de <= 95; de++) for (const q of ['imprecise-fx', 'pointue-fx']) {
      const { sl, success } = attaque(de, mode, q).attackerDetail!;
      if (sl < 0 === success && sl !== 0) faux.push([de, q, sl, success]);
    }
    expect(faux).toEqual([]);
  });
  it('un Test réussi de justesse que l’Imprécise fait échouer ne touche pas, et son double n’est plus un Critique', () => {
    const [nu, r] = [attaque(44, 'aucune'), attaque(44, 'aucune', 'imprecise-fx', 'imprecise-fx')];
    expect([nu.hit, nu.critical]).toEqual([true, true]);
    expect([r.attackerDetail!.success, r.hit, r.critical]).toEqual([r.attackerDetail!.sl >= 0, r.attackerDetail!.sl >= 0, r.attackerDetail!.sl >= 0]);
  });
});
