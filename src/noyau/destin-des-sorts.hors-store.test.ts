/**
 * « How Did That Miss? » contre tout sort hostile et toute attaque de manœuvre (CRB 025 l.25 « the spell fizzles » ;
 * CRB 071 l.153 ; CRB 067 l.13 ; lecture #6166 du 2026-12-14) : au cœur 5e, un sort offensif non Projectile ouvre la fenêtre
 * de Destin de chaque cible qu'il atteint, dans l'ordre des cibles, avant ses effets ; nié, il n'a aucun effet sur elle.
 * Même fenêtre après une opposition perdue, et sur chaque cible touchée d'une manœuvre de zone. Une cible que le sort
 * n'atteint pas (immunité de Domaine) n'a pas de fenêtre ; le rider de Domaine (LDB 48) ne frappe ni une cible niée, ni une
 * cible sauvée (LDB 85 l.98). Au cœur 4e, rien avant les effets. #6166
 */
import { issueDeTest } from '../engine/issueDeTest';
import { ECHEC_SANS_JET } from '../engine/tests';
import { describe, expect, it } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { catalogueDuDestin } from './destin.testkit';
import type { BattleState } from './etatDeBataille';
import { applyCast } from './combat/resolutionDuSort';
import { resolveManeuver } from './combatManeuvers';
import { draineCascade } from './cascade.testkit';
import { sortDeTest } from './sortDeTest.testkit';
import { evaluateMissile } from '../engine/testDeMagie';
import { type CastResult } from '../engine/magic';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { drFixe } from '../engine/tests.testkit';
import { resetCadence, setCadence } from '../engine/cadence';
import { poserLeDataset } from '../data/datasetDeTest.testkit';
import { idDeFixture } from '../data/idDeFixture.testkit';
import type { Coeur } from '../engine/modeleDeProgression';
import type { Combatant } from '../engine/types';
import type { SpellData } from '../data';
import { PASSE } from './laissezPasser.testkit';
import { emptyScene } from './monde/sceneNeuve';

/** Domaine de fixture dont le rider aveugle toute victime d'un de ses Sorts. LDB 48 */
const DOMAINE = idDeFixture('domain', 'domaine-du-destin');
poserLeDataset('domains', (livre) => [...livre, {
  id: DOMAINE, type: 'domains', label: 'Domaine du destin',
  effects: [{ trigger: 'onHit', on: 'victime', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id: 'aveugle' } }] } } }],
}] as never);

/** Trait de fixture immunisé aux Sorts du Domaine du destin. VDM 80 l.16 */
const IMMUNISE = idDeFixture('trait', 'immunise-au-destin');
/** Trait de sauvegarde de fixture « 1d10 ≥ Indice » ; un Indice de 1 sauve toujours. LDB 85 l.98 */
const SAUVEGARDE = idDeFixture('trait', 'sauvegarde-des-sorts');
poserLeDataset('traits', (livre) => [...livre,
  { id: IMMUNISE, type: 'traits', label: 'Immunisé de fixture', desc: '', source: { book: 'livre-de-base', page: 1 }, capabilities: { spellDomainImmunity: { id: DOMAINE } } },
  { id: SAUVEGARDE, type: 'traits', label: 'Sauvegarde de fixture', desc: '', indice: { label: 'Indice' }, source: { book: 'livre-de-base', page: 1 }, capabilities: { wardSave: true } },
] as never);

const BLESSE_ET_AVEUGLE = { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'wounds', amount: 4 }, { op: 'condition', id: { id: 'aveugle' } }] } };

/** Sort offensif non Projectile de fixture : 4 Blessures et Aveuglé. */
const SORT = sortDeTest('sort-du-destin', { label: 'Sort du destin', effects: BLESSE_ET_AVEUGLE } as Partial<SpellData>) as SpellData;
/** Le même, à Test opposé (Force Mentale). LDB 46 l.106 */
const SORT_OPPOSE = sortDeTest('sort-oppose-du-destin', { label: 'Sort opposé du destin', effects: BLESSE_ET_AVEUGLE, opposed: { characteristic: 'force-mentale' } } as Partial<SpellData>) as SpellData;
/** Sort offensif du Domaine du destin, sans autre effet que 4 Blessures. */
const SORT_DU_DOMAINE = sortDeTest('sort-du-domaine-du-destin', {
  label: 'Sort du domaine', domain: { id: DOMAINE }, effects: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'wounds', amount: 4 }] } },
} as Partial<SpellData>) as SpellData;
/** Projectile de fixture du Domaine du destin : Dégâts 8 + DR. */
const PROJECTILE_DU_DOMAINE = sortDeTest('projectile-du-domaine-du-destin', { label: 'Projectile du domaine', missile: true, damage: 8, domain: { id: DOMAINE } } as Partial<SpellData>) as SpellData;

/** Souffle de fixture, à la forme d'une manœuvre de zone : 4 Blessures à chaque victime, sans défense. LDB 85 l.320 */
const SOUFFLE = {
  id: 'souffle-du-destin', type: 'maneuvers', label: 'Souffle du destin', kind: 'souffle', activation: 'free', coutEnAvantage: 0, stat: 'capacite-de-tir',
  ciblage: 'zone', range: { plus: 20 }, blast: { plus: 2 }, source: { book: 'livre-de-base', page: 1 },
  effects: [{ trigger: 'onHit', on: 'victime', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'wounds', amount: 4 }] } } }],
} as never;

const INCANTATION: CastResult = { cast: true, roll: 44, target: 60, sl: drFixe(4), isCritical: false, isFumble: false };

const heros = (id: string, x: number, over: Partial<Combatant> = {}): Combatant =>
  combattantDeTest({ id, label: id, camp: 'groupe', pos: { x, y: 0 }, fate: 1, wounds: { max: 12, current: 12 } as Combatant['wounds'], ...over });

/** Le banc au cœur `coeur`, le lanceur ennemi en (0,0) et `cibles` en jeu. */
function combat(coeur: Coeur, cibles: Combatant[]): { banc: Banc; mage: Combatant } {
  const banc = ouvrirLeBanc({ catalogue: catalogueDuDestin(coeur) });
  const mage = combattantDeTest({ id: 'mage', label: 'mage', camp: 'ennemis', pos: { x: 0, y: 0 }, fate: 0 });
  const combatants = [...cibles, mage];
  const order = combatants.map((c) => c.id);
  const battle = {
    combatants, order, baseOrder: order, turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(),
    movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
  } as unknown as BattleState;
  banc.setState({ battle, mode: 'battle', scene: emptyScene('scene-test'), gameTime: 720, party: [], journal: [], pendingCascade: null });
  return { banc, mage };
}

const vivant = (banc: Banc, id: string): Combatant => banc.getState().battle!.combatants.find((c) => c.id === id)!;
const aveugle = (c: Combatant): boolean => (c.conditions ?? []).some((e) => e.id === 'aveugle');
const etat = (banc: Banc, id: string) => {
  const c = vivant(banc, id);
  return { blessures: c.wounds.current, destin: c.fate, aveugle: aveugle(c) };
};

describe('cœur 5e : sort non Projectile, une fenêtre par cible, dans l’ordre des cibles : CRB 025 l.25 ; CRB 071 l.153', () => {
  it('H1 nie : ni Dégâts ni État ; H2 garde : Dégâts et État', () => {
    const { banc, mage } = combat('5e', [heros('h1', 3), heros('h2', 5)]);
    const g = banc.getState;
    applyCast(g, banc.setState, PASSE, mage, [vivant(banc, 'h1'), vivant(banc, 'h2')], SORT, INCANTATION, false);
    expect(g().pendingFateSave, 'la fenêtre de H1 tient la main').toMatchObject({ heroId: 'h1', source: 'avantLesDegats', touche: { mode: 'sort' } });
    expect(g().fateSaveQueue.map((p) => p.heroId), 'celle de H2 attend son rang').toEqual(['h2']);
    expect([etat(banc, 'h1'), etat(banc, 'h2')].map((e) => e.blessures), 'rien d’écrit avant les choix').toEqual([12, 12]);
    g().fenetreChoisir('destin', 'issue', 'eviter');
    expect(g().pendingFateSave).toMatchObject({ heroId: 'h2' });
    g().fenetreChoisir('destin', 'issue', 'accepter');
    expect(g().pendingFateSave).toBeNull();
    expect(etat(banc, 'h1')).toEqual({ blessures: 12, destin: 0, aveugle: false });
    expect(etat(banc, 'h2')).toEqual({ blessures: 8, destin: 1, aveugle: true });
    const coups = g().battle!.log.map((e) => e.entree).filter((e) => e.sorte === 'coup');
    expect(coups, 'la négation se dit au journal').toMatchObject([{ issue: { genre: 'manque', cible: 'h1', sort: { id: SORT.id } } }]);
  });

  it('Test opposé perdu par H1, puis nié ; la cible qui a résisté n’a pas de fenêtre : LDB 46 l.104', () => {
    const { banc, mage } = combat('5e', [heros('h1', 3), heros('h2', 5)]);
    const g = banc.getState;
    applyCast(g, banc.setState, PASSE, mage, [vivant(banc, 'h1'), vivant(banc, 'h2')], SORT_OPPOSE, INCANTATION, false, undefined,
      { opposedOutcome: { h1: issueDeTest(ECHEC_SANS_JET, { gagne: false, net: 2 }, g().catalogue), h2: issueDeTest(ECHEC_SANS_JET, { gagne: true, net: 0 }, g().catalogue) } });
    expect([g().pendingFateSave?.heroId, g().fateSaveQueue]).toEqual(['h1', []]);
    g().fenetreChoisir('destin', 'issue', 'eviter');
    expect([g().pendingFateSave, etat(banc, 'h1'), etat(banc, 'h2')]).toEqual([null, { blessures: 12, destin: 0, aveugle: false }, { blessures: 12, destin: 1, aveugle: false }]);
  });

  it('une cible immunisée au Domaine du sort n’a pas de fenêtre : VDM 80 l.16', () => {
    const { banc, mage } = combat('5e', [heros('h1', 3, { traits: [{ id: IMMUNISE }] as Combatant['traits'] })]);
    applyCast(banc.getState, banc.setState, PASSE, mage, [vivant(banc, 'h1')], SORT_DU_DOMAINE, INCANTATION, false);
    expect(banc.getState().pendingFateSave).toBeNull();
    expect(etat(banc, 'h1')).toEqual({ blessures: 12, destin: 1, aveugle: false });
  });

  it('le rider de Domaine ne frappe pas la cible niée, il frappe celle qui garde : LDB 48', () => {
    const { banc, mage } = combat('5e', [heros('h1', 3), heros('h2', 5)]);
    const g = banc.getState;
    applyCast(g, banc.setState, PASSE, mage, [vivant(banc, 'h1'), vivant(banc, 'h2')], SORT_DU_DOMAINE, INCANTATION, false);
    g().fenetreChoisir('destin', 'issue', 'eviter');
    g().fenetreChoisir('destin', 'issue', 'accepter');
    expect([etat(banc, 'h1'), etat(banc, 'h2')]).toEqual([{ blessures: 12, destin: 0, aveugle: false }, { blessures: 8, destin: 1, aveugle: true }]);
  });

  it('l’IA nie un sort qui met le porteur à 0 Blessure', () => {
    const { banc, mage } = combat('5e', [heros('h1', 3, { wounds: { max: 12, current: 3 } as Combatant['wounds'] })]);
    setCadence('auto');
    try {
      applyCast(banc.getState, banc.setState, PASSE, mage, [vivant(banc, 'h1')], SORT, INCANTATION, false);
      expect(banc.getState().pendingFateSave, 'chemin : la fenêtre ouverte').toMatchObject({ heroId: 'h1', touche: { mode: 'sort' } });
      banc.getState().reprendreLaCadence();
      banc.jusquA((s) => !s.pendingFateSave);
      expect(etat(banc, 'h1')).toEqual({ blessures: 3, destin: 0, aveugle: false });
    } finally { resetCadence(); }
  });
});

describe('cœur 5e : manœuvre de zone, une fenêtre par cible touchée : CRB 025 l.25', () => {
  it('Souffle sur deux héros : H1 nie, H2 garde', () => {
    const { banc, mage } = combat('5e', [heros('h1', 3), heros('h2', 4)]);
    const g = banc.getState;
    resolveManeuver(g, banc.setState, PASSE, mage, SOUFFLE, 4, null, 0, vivant(banc, 'h1'));
    expect([g().pendingFateSave?.heroId, g().pendingFateSave?.source, g().fateSaveQueue.map((p) => p.heroId)]).toEqual(['h1', 'avantLesDegats', ['h2']]);
    g().fenetreChoisir('destin', 'issue', 'eviter');
    g().fenetreChoisir('destin', 'issue', 'accepter');
    expect([g().pendingFateSave, etat(banc, 'h1').blessures, etat(banc, 'h1').destin, etat(banc, 'h2').blessures, etat(banc, 'h2').destin]).toEqual([null, 12, 0, 8, 1]);
  });
});

describe('cœur 4e : LDB 17 l.29-32', () => {
  it('aucune fenêtre avant les effets d’un sort ni d’une manœuvre', () => {
    const { banc, mage } = combat('4e', [heros('h1', 3), heros('h2', 8)]);
    applyCast(banc.getState, banc.setState, PASSE, mage, [vivant(banc, 'h1')], SORT, INCANTATION, false);
    resolveManeuver(banc.getState, banc.setState, PASSE, mage, SOUFFLE, 4, null, 0, vivant(banc, 'h2'));
    expect(banc.getState().pendingFateSave).toBeNull();
    expect([etat(banc, 'h1'), etat(banc, 'h2').blessures]).toEqual([{ blessures: 8, destin: 1, aveugle: true }, 8]);
  });

  it('le rider de Domaine ne frappe pas la cible d’un Projectile sauvée : LDB 85 l.98', () => {
    const { banc, mage } = combat('4e', [heros('h1', 3, { traits: [{ id: SAUVEGARDE, value: 1 }] as Combatant['traits'] })]);
    const cible = vivant(banc, 'h1');
    const mres = evaluateMissile(mage, cible, PROJECTILE_DU_DOMAINE, INCANTATION, undefined, 0, banc.getState().catalogue);
    applyCast(banc.getState, banc.setState, PASSE, mage, [cible], PROJECTILE_DU_DOMAINE, mres, true);
    expect(draineCascade(banc.getState), 'chemin : le dé de sauvegarde tombe').toEqual(['sauvegarde']);
    expect(etat(banc, 'h1')).toEqual({ blessures: 12, destin: 1, aveugle: false });
  });
});
