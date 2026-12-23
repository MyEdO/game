/**
 * Les DR du porteur, flux par flux : ceux de toute issue (`testMod` en DR, passif ou effet actif) et ceux d'une réussite
 * (`skillDRBonus`, `charDRBonus`) comptent une fois au dé jeté comme au dé relu (Résilience, dé choisi, inversion).
 * LDB 17 l.68 ; LDB 23 l.209 ; LDB 10 l.19 ; CRB 024 l.58-63
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { catalogueAvec, sourceDuCoeur } from '../data/catalogueAvec.testkit';
import { flowStakeRef } from '../data/index';
import { coeurDeLaPartie, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { deFixe } from '../engine/dice.testkit';
import { elanFixe } from '../engine/elan.testkit';
import { EMPTY_FLOW } from '../engine/flowCore';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { TOUCHE_DE_TEST } from '../engine/journal.testkit';
import type { Coeur } from '../engine/modeleDeProgression';
import { applyOps, type GameOp } from '../engine/ops';
import { testDeRegle } from '../engine/reglesChiffrees';
import { ISSUE_AVANT_LE_JET } from '../engine/tests';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import type { CharKey, Combatant } from '../engine/types';
import { garanti } from '../lib/garanti';
import { testScene } from '../scenes/test-fixture';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { imposerLesD100 } from './battleRng.testkit';
import { cascadeDeTest } from './cascade.testkit';
import { runFlow } from './combatEffects';
import { fluxAccepte, type FlowKey } from './flowVerbs';
import { rollLine } from './ligneDeJet';
import { testFlow } from './monde/flow';
import { cleDeFixture } from './noyau.testkit';
import { jetsEnVue } from './jetsEnVue';
import { FLOWS } from './rollFlowSpecs';
import type { CascadeStep } from './pendings';
import { bandRowOfStep, monoStep } from './rollSeam';

const [DE, MIROIR] = [12, 21];
const SORT = 'sort-de-l-epreuve';
const ROLE = 'role-de-l-epreuve';
const MALUS = 'malus-de-l-epreuve';

const catalogue = (coeur: Coeur): Catalogue => {
  const source = sourceDuCoeur(coeur);
  return catalogueAvec({
    'talents.json': [{ id: MALUS, label: MALUS, type: 'talents', max: 1, desc: '', source, passive: [{ op: 'testMod', amount: -2, unite: 'dr' }] }],
    'spells.json': [{ id: SORT, label: SORT, type: 'spells', ecole: 'Magie des Arcanes', family: 'arcane', subType: null, cn: 0, desc: '', source,
      range: { kind: 'distance', value: 30, unit: 'm' }, target: { kind: 'count', n: 1 }, duration: { kind: 'instant' } }],
    'crew-roles.json': [{ id: ROLE, type: 'crew-roles', label: ROLE, desc: '', skills: [{ id: 'voile' }], profil: { id: 'marin' }, maison: 'fixture' }],
  } as never, { regles: {}, coeur });
};

const CARACS: readonly CharKey[] = ['capacite-de-combat', 'capacite-de-tir', 'force', 'endurance', 'initiative', 'agilite', 'dexterite', 'intelligence', 'force-mentale', 'sociabilite'];
const COMPETENCES = [
  ['corps-a-corps', 'base', 'capacite-de-combat'], ['esquive', undefined, 'agilite'], ['guerison', undefined, 'intelligence'],
  ['langue', 'magick', 'intelligence'], ['focalisation', 'feu', 'force-mentale'], ['divertissement', 'chant', 'sociabilite'], ['voile', undefined, 'agilite'],
] as const;

/** Ce que porte le héros : le DR attendu sur son jet réussi. */
const PORTS = {
  passif: { dr: -2, talents: [MALUS], ops: () => [] },
  effet: { dr: -2, talents: [], ops: () => [{ op: 'testMod', amount: -2, unite: 'dr' }] },
  caracteristique: { dr: 1, talents: [], ops: () => CARACS.map((characteristic) => ({ op: 'charDRBonus', characteristic, bonus: 1 })) },
  competence: { dr: 1, talents: [], ops: () => COMPETENCES.map(([id, spec]) => ({ op: 'skillDRBonus', skill: { id, ...(spec ? { spec } : {}) }, bonus: 1 })) },
} satisfies Record<string, { dr: number; talents: string[]; ops: () => object[] }>;
type Port = keyof typeof PORTS;

const heros = (port: Port | null, cat: Catalogue): Combatant => {
  const c = combattantDeTest({
    id: 'A', kind: 'heros', wounds: blessuresDeBase(30), advantage: elanFixe(0), pos: { x: 0, y: 0 },
    skills: COMPETENCES.map(([id, spec, characteristic]) => ({ id, ...(spec ? { spec } : {}), characteristic, advances: 10 })),
    talents: [{ talentId: 'magie-des-arcanes', spec: 'feu', times: 1 }, ...(port ? PORTS[port].talents : []).map((talentId) => ({ talentId, times: 1 }))],
    weapons: [{ name: 'Épée', type: 'melee', subType: 'base', damage: { plusBF: false, flat: 4 }, qualities: [] }],
  } as never);
  for (const k of CARACS) c.characteristics[k] = 60;
  c.resilience = 3; c.fate = 3; c.fortune = 3;
  const ops = port ? PORTS[port].ops() : [];
  if (ops.length) applyOps(c, ops.map((op) => ({ ...op, durationRounds: 9 })) as GameOp[], { auteurId: null, idNeuf: idsDeTest, rng: deFixe(1), label: 'Voile', catalogue: cat });
  c.activeEffects = [...(c.activeEffects ?? []), { label: 'Jeton', bonus: 0, duration: { scale: 'rounds', left: 9 }, reverseToken: { any: true } }] as never;
  return c;
};

/** `competence: false` : son Test ne nomme aucune Compétence de la fixture ; `deRate` : sa Résilience garde le dé raté. */
type Ouverture = { flux: FlowKey; pid?: string; competence?: false; deRate?: true; ouvrir: (b: Banc, h: Combatant, cat: Catalogue) => void };
const FIGE = { roll: 90, target: 40, success: verdictFixe(false), sl: drFixe(-5), isDouble: false, base: 40 };
const VOILE = { skill: { id: 'voile' as const } };
const poser = (b: Banc, etat: object): void => b.setState(etat as never);
const etapeDeTest = (actor: Combatant, cat: Catalogue): CascadeStep => garanti(monoStep({
  id: 'e', kind: 'fouilleDuSite', actor, label: 'e', rollLabel: 'e', difficulty: 'intermediaire', stake: flowStakeRef('site-decouverte'), ligne: { test: VOILE },
} as never, cat), 'e', 'étape');
const OUVERTURES: Record<string, Ouverture> = {
  test: { flux: 'test', ouvrir: (b) => { poser(b, { battle: null }); runFlow(b.getState, b.setState, testFlow({ ...VOILE, difficulty: 'intermediaire', noSupport: true }, EMPTY_FLOW, EMPTY_FLOW)); } },
  cascade: { flux: 'cascade', pid: 'e', ouvrir: (b, actor, cat) => poser(b, { pendingCascade: cascadeDeTest([etapeDeTest(actor, cat)]) }) },
  bande: { flux: 'cascadeEnBande', pid: 'A', ouvrir: (b, actor, cat) => poser(b, { pendingCascade: cascadeDeTest([{ id: 'e', kind: cleDeFixture('bande'), aggregate: 'none', participants: [bandRowOfStep(etapeDeTest(actor, cat))] } as never]) }) },
  soins: { flux: 'soins', ouvrir: (b) => poser(b, { pendingHeal: { healerId: 'A', targetId: 'A', mode: 'first-aid', test: 'guerison', fourniture: null, skillValue: 60, difficulty: 'intermediaire', roll: null, target: 60, ...ISSUE_AVANT_LE_JET } }) },
  chirurgie: { flux: 'chirurgie', ouvrir: (b, actor, cat) => { const ligne = rollLine({ actor, test: { skill: { id: 'guerison' } }, difficulty: 'intermediaire' }, cat);
    poser(b, { pendingSurgery: { healerId: 'A', targetId: 'A', ligne, roll: null, target: ligne.target, intBonus: 3, drCible: 3, cumDR: 0, ...ISSUE_AVANT_LE_JET } }); } },
  activite: { flux: 'activite', ouvrir: (b, actor, cat) => poser(b, { pendingActivity: { heroId: 'A', kind: 'catalog', label: 'A', skillLabel: 'A', skillValue: 60, difficulty: 'intermediaire',
    ligne: rollLine({ actor, test: VOILE, difficulty: 'intermediaire' }, cat), roll: null, target: 0, ...ISSUE_AVANT_LE_JET, teste: VOILE } }) },
  testEtendu: { flux: 'testEtendu', pid: 'round-1', ouvrir: (b) => b.getState().ouvrirLeTestEtendu({ actorId: 'A', label: 'x', skillLabel: 'x', ...VOILE, target: 60, drCible: 40 } as never) },
  corruption: { flux: 'corruption', competence: false, ouvrir: (b) => poser(b, { pendingCorruption: { heroId: 'A', nature: 'spirituelle', test: testDeRegle('influences-corruptrices', 'spirituelle') } }) },
  chanson: { flux: 'chansonDeMarin', ouvrir: (b) => poser(b, { pendingShanty: { singerId: 'A', shantyId: 'x', shipId: 'n', result: null } }) },
  porte: { flux: 'enfoncerLaPorte', pid: 'A', competence: false, ouvrir: (b) => poser(b, { pendingForceDoor: { label: 'Porte', doorBE: 2, doorB: 6, participants: [{ id: 'A', interactive: true, result: null }] } }) },
  equipage: { flux: 'manoeuvreDuNavire', pid: 'A', ouvrir: (b) => poser(b, { pendingShipManeuver: { shipId: 'navire', turnSteps: 0, moraleScore: 0, participants: [{ id: 'A', roleId: ROLE, essential: true, navigation: { id: 'voile' }, interactive: true, result: null }] } }) },
  opposition: { flux: 'opposition', pid: 'A', competence: false, deRate: true, ouvrir: (b) => poser(b, {
    pendingCast: { casterId: 'B', targetId: 'A', spellId: SORT, missile: false, result: { cast: true, roll: 90, target: 45, base: 45, sl: drFixe(-5), isCritical: false, isFumble: false } },
    pendingCastOpposition: { test: { characteristic: 'force-mentale' }, participants: [{ id: 'A', interactive: true, result: null }] },
  }) },
  desengagement: { flux: 'desengagement', deRate: true, ouvrir: (b) => poser(b, { pendingDisengage: { moverId: 'A', foeId: 'B', phase: 'choix', atk: FIGE, def: null, result: null } }) },
  fuite: { flux: 'fuite', pid: 'A', competence: false, deRate: true, ouvrir: (b) => poser(b, { pendingDisengage: { moverId: 'A', foeId: 'B', phase: 'fuir', fuir: { participants: [
    { id: 'B', kind: 'backstab', interactive: false, result: { hit: true, attackerRoll: 30, netSL: 1, location: 'corps', damage: 4, woundsLost: 4, critical: false, advantageTo: 'attaquant', defenderDefeated: false, issue: TOUCHE_DE_TEST } },
    { id: 'A', kind: 'touche', interactive: true, test: testDeRegle('fuite', 'touche-en-fuyant'), jet: null },
  ] } } }) },
  parade: { flux: 'defense', ouvrir: (b, h) => poser(b, { pendingDefense: { attackerId: 'B', defenderId: 'A', weapon: h.weapons[0], location: null, defenseEnv: { parade: [], esquive: [] }, atk: FIGE, mode: 'parade', def: null, result: null, suite: { mode: 'machine', coup: {} } } }) },
  esquive: { flux: 'defense', ouvrir: (b, h) => poser(b, { pendingDefense: { attackerId: 'B', defenderId: 'A', weapon: h.weapons[0], location: null, defenseEnv: { parade: [], esquive: [] }, atk: FIGE, mode: 'esquive', def: null, result: null, suite: { mode: 'machine', coup: {} } } }) },
  attaque: { flux: 'attaque', ouvrir: (b) => poser(b, { pendingAttack: { attackerId: 'A', targetId: 'B', location: null, result: null } }) },
  incantation: { flux: 'incantation', ouvrir: (b) => poser(b, { pendingCast: { casterId: 'A', targetId: 'A', spellId: SORT, missile: false, result: null } }) },
  focalisation: { flux: 'cascade', pid: 'focalisation', ouvrir: (b) => { poser(b, { battle: null }); b.getState().focaliserLeSort('A', SORT); } },
};

const mesurer = (nom: string, port: Port | null, coeur: Coeur, voie: (b: Banc, flux: FlowKey, pid?: string) => void): { roll: number; sl: number } => {
  const { flux, pid, ouvrir } = OUVERTURES[nom];
  const cat = catalogue(coeur);
  const b = ouvrirLeBanc({ catalogue: cat });
  const h = heros(port, cat);
  if (nom === 'focalisation') h.spells = [SORT] as never;
  const E = combattantDeTest({ id: 'B', kind: 'ennemi', pos: { x: 1, y: 0 }, wounds: blessuresDeBase(30), weapons: h.weapons });
  poser(b, { party: [h], scene: testScene(), battle: { combatants: [h, E], log: [], order: ['A', 'B'], turn: 0, round: 1 } });
  ouvrir(b, garanti(b.getState().party[0], 'A', 'héros'), cat);
  const rangee = nom === 'focalisation' ? garanti(b.getState().pendingCascade?.participants.find((e) => e.kind === 'focalisation'), 'A', 'étape').id : pid;
  voie(b, flux, rangee);
  if (flux === 'attaque' || flux === 'defense') {
    const r = flux === 'attaque' ? b.getState().pendingAttack?.result?.attackerDetail : b.getState().pendingDefense?.result?.defenderDetail;
    return { roll: r?.roll ?? 0, sl: r?.sl ?? NaN };
  }
  const o = FLOWS[flux].outcomeOf(b.getState, rangee);
  return { roll: o?.roll ?? 0, sl: o?.sl ?? NaN };
};
const verbe = (b: Banc, nom: string, ...args: unknown[]): void => (b.getState() as unknown as Record<string, (...a: unknown[]) => void>)[nom](...args);
const lancer = (de: number) => (b: Banc, flux: FlowKey, pid?: string): void => { imposerLesD100(de, de, de); verbe(b, 'jetLancer', flux, pid); vi.restoreAllMocks(); };
const VOIES: Record<string, { verbe?: 'inverser'; jouer: (b: Banc, flux: FlowKey, pid?: string) => void }> = {
  naturel: { jouer: lancer(DE) },
  resilience: { jouer: (b, f, pid) => { if (coeurDeLaPartie(b.getState().catalogue) === '4e') lancer(95)(b, f, pid); verbe(b, 'jetForcerLaReussite', f, pid); } },
  'dé choisi': { jouer: (b, f, pid) => { VOIES.resilience.jouer(b, f, pid); verbe(b, 'jetImposerLeResultat', f, DE, pid); } },
  'dé rechoisi': { jouer: (b, f, pid) => { VOIES['dé choisi'].jouer(b, f, pid); verbe(b, 'jetImposerLeResultat', f, 34, pid); verbe(b, 'jetImposerLeResultat', f, DE, pid); } },
  inversion: { verbe: 'inverser', jouer: (b, f, pid) => { lancer(MIROIR)(b, f, pid); verbe(b, 'jetInverser', f, pid); } },
};

afterEach(() => { vi.restoreAllMocks(); });

/** Les voies que le cœur offre au flux, celle de la Résilience nue exceptée quand elle garde le dé raté (`deRate`). */
const voiesDe = (nom: string, coeur: Coeur): string[] => Object.entries(VOIES)
  .filter(([v, voie]) => (!voie.verbe || (coeur === '4e' && fluxAccepte(OUVERTURES[nom].flux, voie.verbe))) && !(v === 'resilience' && OUVERTURES[nom].deRate))
  .map(([v]) => v);

describe.each(['4e', '5e'] as const)('les DR du porteur comptent une fois à chaque dé de chaque flux (%s)', (coeur) => {
  it.each(Object.keys(OUVERTURES))('%s', (nom) => {
    const mesures: Record<string, number> = {};
    const attendus: Record<string, number> = {};
    for (const voie of voiesDe(nom, coeur)) {
      const nu = mesurer(nom, null, coeur, VOIES[voie].jouer);
      for (const port of Object.keys(PORTS) as Port[]) {
        mesures[`${voie}, ${port}`] = mesurer(nom, port, coeur, VOIES[voie].jouer).sl - nu.sl;
        attendus[`${voie}, ${port}`] = port === 'competence' && OUVERTURES[nom].competence === false ? 0 : PORTS[port].dr;
      }
    }
    expect(mesures).toEqual(attendus);
  });
});

describe('les DR du porteur, ouverture et relance', () => {
  const poserLeMalus = (b: Banc): void => b.setState((s) => {
    const h = structuredClone(s.party[0]);
    applyOps(h, [{ op: 'testMod', amount: -2, unite: 'dr', durationRounds: 9 }] as never, { auteurId: null, idNeuf: idsDeTest, rng: deFixe(1), label: 'Voile', catalogue: s.catalogue });
    return { party: [h], battle: s.battle && { ...s.battle, combatants: [h, ...s.battle.combatants.slice(1)] } };
  });
  const FIGES = ['cascade', 'bande', 'chirurgie', 'activite'];

  it.each(FIGES)('%s : un effet posé après l’ouverture n’y compte pas, dé relu compris', (nom) => {
    for (const voie of ['naturel', 'dé choisi']) {
      const nu = mesurer(nom, null, '4e', VOIES[voie].jouer);
      expect(mesurer(nom, null, '4e', (b, f, pid) => { poserLeMalus(b); VOIES[voie].jouer(b, f, pid); }), voie).toEqual(nu);
    }
  });

  it.each(FIGES)('%s : une relance garde les DR de l’ouverture, une fois', (nom) => {
    const relance = (b: Banc, f: FlowKey, pid?: string): void => { lancer(95)(b, f, pid); imposerLesD100(DE, DE); verbe(b, 'jetRelancer', f, pid); };
    const nu = mesurer(nom, null, '4e', relance);
    expect(nu.roll, 'prémisse : le dé relancé').toBe(DE);
    for (const port of ['passif', 'effet', 'caracteristique'] as const) expect(mesurer(nom, port, '4e', relance).sl - nu.sl, port).toBe(PORTS[port].dr);
  });
});

describe('la ligne du jet nomme les DR de son porteur', () => {
  it.each(['cascade', 'soins', 'corruption', 'activite'])('%s', (nom) => {
    const nommes = (port: Port): unknown[] => {
      const lignes: unknown[] = [];
      mesurer(nom, port, '4e', (b, f, pid) => {
        VOIES.naturel.jouer(b, f, pid);
        for (const v of jetsEnVue(b.getState())) for (const l of v.lignes) if (l.genre === 'test' && l.qui === 'A') lignes.push(...(l.modsDR ?? []).map((m) => [m.label, m.dr]));
      });
      return lignes;
    };
    expect(nommes('passif')).toEqual([[MALUS, -2]]);
    expect(nommes('effet')).toEqual([['Voile', -2]]);
    expect(nommes('caracteristique')).toEqual([['Voile', 1]]);
  });
});
