/**
 * L'incantation sous ses trois livres : le même jet, joué au Livre de base, sous l'option `magie-vdm-incantation` et au
 * cœur 5e. LDB 46-47 ; VDM 10-13 ; CRB 070.
 */
import { issueDeMarge } from './issueDeTest';
import { describe, expect, it } from 'vitest';
import { elanFixe } from './elan.testkit';
import {
  applyFullPower,
  castLandProbability,
  castOvercastBudget,
  counterspellOutcomeFrom,
  critiqueEtMaladresseDeFocalisation,
  degatsDuProjectile,
  evaluateCasting,
  incantationCritique,
  rederiveCastSL,
} from './testDeMagie';
import {
  critiqueDeFocalisation,
  dispelOwnSpellDR,
  focalisationCritiqueImparfaite,
  focusCriticalDR,
  incantationFocaliseeEchouee,
  lancerVideLaReserve,
  type CastResult,
} from './magic';
import { prendUnComposant } from './canauxDeMagie';
import { suitesDuDe } from './contrecoup';
import { cransDOption, overcastAxesFor } from './overcast';
import { domainWindDR } from './domainAttributes';
import { politiqueDIncantation } from './politiqueDIncantation';
import { slBonus } from './formule';
import { applyOps } from './ops';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { fabriqueLocale } from './fabriqueDId';
import type { Combatant } from './types';
import type { TestResult } from './tests';
import { blessuresDeBase, blessuresSurLeProfil } from './combattantDeTest.testkit';
import { catalogueDeTest, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { LIVRE_D_INCANTATION } from './catalogueIncantation.testkit';
import { drFixe, verdictFixe } from './tests.testkit';

const SOURCE = { book: 'livre-de-base', page: 1 } as const;
const LIVRE = {
  ...LIVRE_D_INCANTATION,
  'domains.json': [{ id: 'domaine-du-temoin', type: 'domains', label: 'Domaine du témoin', ventDeMagie: 'Vent du témoin', desc: '', source: SOURCE,
    windModifiers: [{ tests: ['incantation', 'focalisation'], dr: -1, source: SOURCE, desc: 'Vent de fixture.' }],
    variants: [{ when: { coeur: '5e' }, windModifiers: [] }] }],
  'spells.json': [{
    id: 'sort-du-temoin', type: 'spells', label: 'Sort du témoin', ecole: 'Magie des Arcanes', famille: 'arcane', subType: null, cn: 4, commun: true,
    range: { kind: 'distance', value: 6, unite: 'm' }, target: { kind: 'count', n: 1 }, duration: { kind: 'rounds', value: 3 }, desc: '', source: SOURCE,
  }],
} satisfies LivreDeTest;
const LDB = catalogueDeTest(LIVRE);
const VDM = catalogueDeTest({ ...LIVRE, regles: { 'magie-vdm-incantation': true } });
const CRB = catalogueDeTest({ ...LIVRE, coeur: '5e' });
/** Le même appel sous les trois livres. */
const sous = <T>(f: (cat: typeof LDB) => T): [T, T, T] => [f(LDB), f(VDM), f(CRB)];

/** BI 4, BFM 3 ; Langue (Magick) et Focalisation maîtrisées. */
function mage(p: Partial<Combatant> = {}): Combatant {
  return blessuresSurLeProfil({
    id: 'w', label: 'Mage', camp: 'groupe',
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 42, 'force-mentale': 35, sociabilite: 30 },
    wounds: blessuresDeBase(12), advantage: elanFixe(0), conditions: [], movement: 4,
    weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    skills: [{ id: 'langue', spec: 'magick', advances: 10 }, { id: 'focalisation', spec: 'feu', advances: 10 }] as never,
    talents: [], spells: [], xp: 0, ...p,
  }) as Combatant;
}

const sort = (champs: object = {}) => ({ ...LIVRE['spells.json'][0], ...champs }) as never;
const ARCANE = sort();
const MINEUR = sort({ id: 'mineur-du-temoin', famille: 'mineure', cn: 0 });
const PROJECTILE = sort({ id: 'projectile-du-temoin', missile: true, damage: 4 });

const lance = (roll: number, sl: number, ni = 0): CastResult => ({ cast: sl >= ni, roll, target: 60, sl: drFixe(sl), isCritical: roll % 11 === 0, isFumble: false, niRequired: ni });
const jet = (roll: number, sl: number, success = true): TestResult => ({ roll, target: 50, success: verdictFixe(success), sl: drFixe(sl), isDouble: roll % 11 === 0 });

describe('Dégâts d’un Projectile magique (LDB 46 l.104 ; VDM 10 l.68, l.198 ; CRB 070 l.31, l.77-91)', () => {
  const degats = (dr: number, verses: number) => sous((cat) => degatsDuProjectile(mage(), 4, dr, verses, 'arcane', cat));

  it('DR 5 : Dégâts + BFM + 5 au Livre de base, Dégâts + BFM sous une table', () => {
    expect(degats(5, 0)).toEqual([4 + 3 + 5, 4 + 3, 4 + 3]);
  });

  it('1, 3 et 18 DR versés aux Dégâts : +1, +3, +7 au CRB ; le palier 21 reste à la seule table de VDM', () => {
    expect([1, 3, 18].map((v) => degats(5, v)[2] - 7)).toEqual([1, 3, 7]);
    expect(degats(5, 18)[1] - 7).toBe(6);
  });

  it('sans DR versé, le DR du jet ne pèse sur les Dégâts qu’au Livre de base', () => {
    const [ldb, vdm, crb] = [0, 1, 2].map((i) => [1, 5].map((dr) => degats(dr, 0)[i]));
    expect(ldb).toEqual([8, 12]);
    expect(vdm).toEqual([7, 7]);
    expect(crb).toEqual([7, 7]);
  });
});

describe('Incantation Critique (LDB 46 l.26-32 ; VDM 10 l.52-56 ; CRB 070 l.16-19)', () => {
  it('un Sort de Magie Mineure n’est jamais critique au CRB, un Sort d’Arcane l’est partout', () => {
    expect(sous((cat) => incantationCritique({ isCritical: true }, MINEUR, cat))).toEqual([true, true, false]);
    expect(sous((cat) => incantationCritique({ isCritical: true }, ARCANE, cat))).toEqual([true, true, true]);
  });

  it('« Puissance totale », dé 44, DR 1, NI 4 : lancé, le DR du Sort inchangé, budget 1 sous les dizaines', () => {
    const res = lance(44, 1, 4);
    expect(applyFullPower(res)).toMatchObject({ cast: true, sl: 1 });
    expect(sous((cat) => castOvercastBudget(ARCANE, res, 'puissance', mage(), cat))).toEqual([0, 1, 1]);
  });
});

describe('Surincantation (LDB 47 l.13-21 ; VDM 10 l.194-215 ; CRB 070 l.73-91)', () => {
  it('le budget du CRB s’arrête à BI + BFM, celui de VDM n’a pas de plafond', () => {
    expect(sous((cat) => castOvercastBudget(ARCANE, lance(1, 14, 4), undefined, mage(), cat))).toEqual([5, 10, 4 + 3]);
    expect(sous((cat) => castOvercastBudget(ARCANE, lance(1, 14, 4), undefined, mage({ characteristics: { ...mage().characteristics, 'force-mentale': 55 } }), cat))[2]).toBe(4 + 5);
  });

  it('Miracles et Bénédictions : +2 DR par pas, sans plafond, sous les trois livres', () => {
    for (const family of ['beni', 'invocation']) expect(sous((cat) => castOvercastBudget(sort({ famille: family }), { ...lance(1, 20), niRequired: undefined }, undefined, mage(), cat)), family).toEqual([10, 10, 10]);
  });

  it('un Sort de Magie Mineure n’a aucun axe au CRB ; l’axe Dégâts d’un Projectile vient de la table', () => {
    expect(sous((cat) => overcastAxesFor(MINEUR, false, cat))).toEqual([['range', 'duration', 'targets'], ['range', 'duration', 'targets'], []]);
    expect(sous((cat) => overcastAxesFor(PROJECTILE, true, cat).includes('damage'))).toEqual([false, true, true]);
  });
});

describe('Option d’un Sort payée en Surincantation (`PerSL.de: \'option\'`, CRB 070 l.77)', () => {
  const FORTUNE: GameOp[] = [{ op: 'gainResource', resource: 'fortune', amount: 1, parDR: { every: 2, amount: 1, de: 'option' } }];
  const flux = { kind: 'effet', effet: { type: 'ops', on: 'target', ops: FORTUNE } } as const;
  const chance = ({ sl, ...drs }: { sl: number; drDOption?: number }) => {
    const c = mage({ fortune: 0, fate: 3 } as Partial<Combatant>);
    applyOps(c, FORTUNE, { idNeuf: fabriqueLocale('option'), caster: c, auteurId: c.id, source: undefined, catalogue: CRB, issue: issueDeMarge(sl), ...drs });
    return c.fortune;
  };

  it('l’échelle ouvre l’axe « option » et donne ses crans', () => {
    expect(cransDOption(sort({ effects: flux }), 5, CRB)).toEqual([2, 4]);
    expect(cransDOption(sort({ effects: { kind: 'sequence', etapes: [] } }), 5, CRB)).toEqual([]);
    expect(overcastAxesFor(sort({ effects: flux }), false, CRB)).toContain('option');
  });

  it('DR 3 sans surplus : aucune Chance de plus ; DR 5, 2 versés : une', () => {
    expect(castOvercastBudget(ARCANE, lance(1, 3, 3), undefined, mage(), CRB)).toBe(0);
    expect(chance({ sl: 3, drDOption: 0 })).toBe(1);
    expect(castOvercastBudget(ARCANE, lance(1, 5, 3), undefined, mage(), CRB)).toBe(2);
    expect(chance({ sl: 5, drDOption: 2 })).toBe(2);
  });

  it('lue hors d’un lancer, l’échelle lève', () => {
    expect(() => chance({ sl: 5 })).toThrow(/#5363/);
    expect(() => slBonus({ issue: issueDeMarge(5), drDIncantation: 5 }, { every: 2, amount: 1, de: 'option' })).toThrow(/#5363/);
  });
});

describe('Réserve de Focalisation (LDB 46 l.131-139 ; VDM 10 l.131-145 ; CRB 070 l.57-63)', () => {
  const focalise = (dr: number, p: Partial<Combatant> = {}) => mage({ focus: { spell: 'sort-du-temoin', dr }, ...p } as Partial<Combatant>);

  it('une réserve de 6 : NI 0 au Livre de base, NI moins 6 à VDM, DR plus 6 au CRB', () => {
    const lu = sous((cat) => { const r = evaluateCasting(focalise(6), sort({ cn: 8 }), jet(21, 3), false, {}, [], cat); return [r.niRequired, r.sl, r.cast]; });
    expect(lu).toEqual([[8, 3, false], [2, 3, true], [8, 9, true]]);
    expect(evaluateCasting(focalise(8), sort({ cn: 8 }), jet(21, 3), false, {}, [], LDB).niRequired).toBe(0);
  });

  it('la réserve rattrape un Test manqué au CRB, jamais une Maladresse ; le jet nu juge la Critique', () => {
    expect(evaluateCasting(focalise(6), ARCANE, jet(62, -1, false), false, {}, [], CRB)).toMatchObject({ sl: 5, cast: true, drDeReserve: 6 });
    const maladresse = evaluateCasting(focalise(6), ARCANE, jet(66, -1, false), false, {}, [], CRB);
    expect(maladresse).toMatchObject({ sl: -1, cast: false, isFumble: true });
    expect(maladresse.drDeReserve).toBeUndefined();
  });

  it('re-dériver le lancer ne compte la réserve qu’une fois', () => {
    const c = focalise(6);
    const res = evaluateCasting(c, ARCANE, jet(21, 3), false, {}, [], CRB);
    expect(rederiveCastSL(c, mage(), ARCANE, res, false, 1, {}, {}, CRB)).toMatchObject({ sl: 3 + 6 + 1, drDeReserve: 6 });
  });

  it('l’espérance de lancement suit la réserve : la porte `castLandProbability` égale les cent jets', () => {
    for (const cat of [LDB, VDM, CRB]) {
      expect(castLandProbability(focalise(6), sort({ cn: 8 }), { env: {} }, cat)).toBeGreaterThanOrEqual(castLandProbability(mage(), sort({ cn: 8 }), { env: {} }, cat));
    }
    expect(castLandProbability(focalise(6), sort({ cn: 8 }), { env: {} }, CRB)).toBeGreaterThan(castLandProbability(mage(), sort({ cn: 8 }), { env: {} }, CRB));
  });

  it('tout lancer d’un Sort vide la réserve au CRB, une Prière jamais ; ailleurs, le seul Sort servi', () => {
    const autre = sort({ id: 'autre-sort', famille: 'arcane', domain: { id: 'domaine-du-temoin' } });
    expect(sous((cat) => lancerVideLaReserve(focalise(6), autre, {}, cat))).toEqual([false, false, true]);
    expect(sous((cat) => lancerVideLaReserve(focalise(6), sort({ id: 'priere', famille: 'beni', cn: null }), {}, cat))).toEqual([false, false, false]);
  });

  it('un lancer raté ne vaut pas d’Imparfaite au CRB ; il en vaut une ailleurs', () => {
    const rate = { ...lance(72, -2), cast: false, target: 50, base: 50 };
    expect(sous((cat) => incantationFocaliseeEchouee({ ...rate }, cat))).toEqual([true, true, false]);
  });

  it('Focalisation critique, dé 11 : le NI au Livre de base, + BFM ailleurs, sans Imparfaite au CRB', () => {
    expect(sous((cat) => critiqueDeFocalisation(cat))).toEqual(['lancable', 'bonus', 'bonus']);
    expect(sous((cat) => focusCriticalDR(mage(), 2, 8, cat))).toEqual([8, 5, 5]);
    expect(sous((cat) => focalisationCritiqueImparfaite(cat))).toEqual([true, true, false]);
    expect(critiqueEtMaladresseDeFocalisation(jet(11, 4), ARCANE, false, CRB)).toEqual({ isCritical: true, isFumble: false });
  });
});

describe('Dissipation, Influences, composants (LDB 46 l.92, l.116, l.159 ; VDM 10 l.157-186 ; CRB 070 l.45, l.127, l.149, l.155)', () => {
  it('Contre-sort perdu : le DR net du Test opposé, ou au CRB celui du Test d’Incantation', () => {
    const contre = jet(90, -5, false);
    expect(sous((cat) => counterspellOutcomeFrom(mage(), contre, { ...jet(40, 1), base: 50 }, cat).drDuSort)).toEqual([6, 6, 1]);
  });

  it('dissiper son propre Sort : +1 DR sous VDM et au CRB', () => {
    expect(sous((cat) => dispelOwnSpellDR(true, cat))).toEqual([0, 1, 1]);
    expect(sous((cat) => dispelOwnSpellDR(false, cat))).toEqual([0, 0, 0]);
  });

  it('un composant se lie à un Sort de Magie Mineure au seul CRB', () => {
    expect(sous((cat) => prendUnComposant(MINEUR, cat))).toEqual([false, false, true]);
    expect(sous((cat) => prendUnComposant(ARCANE, cat))).toEqual([true, true, true]);
  });

  it('Influence malfaisante : les unités à 8, sous VDM le Test raté ; au CRB elle relève la table et n’en déclenche aucune', () => {
    const tirages = (propre: 'mineure' | null) => sous((cat) => {
      const { chiffres } = politiqueDIncantation('influenceCorruptrice', cat);
      return suitesDuDe({ propre, roll: 38, reussi: true, composant: false }, [], chiffres ? [{ chiffres, source: { kind: 'regle', id: 'incantation' } }] : []).tirages.map((x) => x.severite);
    });
    expect(tirages(null)).toEqual([['mineure'], [], []]);
    expect(tirages('mineure')).toEqual([['majeure'], ['mineure'], ['mineure']]);
    expect(sous((cat) => politiqueDIncantation('influenceCorruptrice', cat).tableRelevee)).toEqual([undefined, undefined, true]);
  });

  it('le Vent du Domaine pèse sur l’incantation et la Focalisation, sauf où la variante le retire (VDM 23 l.25-33 ; CRB 071)', () => {
    const domaine = { domain: { id: 'domaine-du-temoin' } } as never;
    for (const test of ['incantation', 'focalisation'] as const) expect(sous((cat) => domainWindDR(domaine, test, {}, cat)), test).toEqual([-1, -1, 0]);
  });

  it('chaque réglage d’incantation se lit sous les trois livres', () => {
    const reglages = (cat: typeof LDB) => (['puissanceTotale', 'forceIneluctableExigeLeNi', 'magieMineureSimple', 'malepierreEpuisable', 'drApresContreSort', 'grimoireSurincante', 'reserve'] as const).map((c) => politiqueDIncantation(c, cat));
    expect(sous(reglages)).toEqual([
      ['lance', true, false, false, 'net', true, 'parSort'],
      ['lanceEtDizaines', false, false, true, 'net', true, 'parVentAuNi'],
      ['lanceEtDizaines', false, true, true, 'incantation', false, 'parVentAuDr'],
    ]);
  });
});
