/**
 * Tout coup reçu passe par les défenses de sa victime : la manœuvre, la touche sans jet propre, l'aire d'un tir, le coup
 * qui atteint l'équipage d'une coque. LDB 85 l.98, l.170, l.278, l.318-320 ; LDB 47 l.28, l.408, l.505 ; LDB 62 l.252 ;
 * LDB 48 l.300 ; LDB 14 l.157 ; LDB 62 l.76 ; AA 49 l.17 ; ADE II 21 l.477 ; CRB 025 l.25 ; CRB 070 l.71 ;
 * CRB 086 l.212 ; MDG 68 l.20 ; #3263
 */
import { issueDeMarge } from '../engine/issueDeTest';
import { describe, expect, it } from 'vitest';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import type { SpellData } from '../data';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { attaqueDeCle } from '../engine/creatureAttacks';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { toucheAuJetPose } from '../engine/toucheResolue';
import { type AttackResult } from '../engine/modeDeCombat';
import { poserLElan } from '../engine/elan';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { unarmedWeapon } from '../engine/items/mainsNues';
import type { EntreeDuJournal } from '../engine/journal';
import { TOUCHE_DE_TEST, coupDeTest } from '../engine/journal.testkit';
import { evaluateMissile } from '../engine/testDeMagie';
import { type CastResult } from '../engine/magic';
import { applyOps } from '../engine/ops';
import { areGrappling } from '../engine/grapple';
import type { OupsResolved } from '../engine/oups';
import { nomDe } from '../engine/nom';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import type { Combatant, Weapon } from '../engine/types';
import { ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { lesDesA } from './battleRng.testkit';
import { avanceEtapeCascade, draineEtapes, type PoseDe } from './cascade.testkit';
import { resolveWeaponArea } from './combatArea';
import { applyAttackResult } from './combat/toucheDuCoup';
import { applyCast } from './combat/resolutionDuSort';
import { jouerLesTirsDeBordee } from './combat/suiteDuCoup';
import { applyOups } from './combat/oups';
import { journaliser } from './combatLog';
import { resolveManeuver } from './combatManeuvers';
import { subirLesCritiques } from './critiqueDeNavire.testkit';
import { catalogueDuDestin } from './destin.testkit';
import { PASSE } from './laissezPasser.testkit';
import { spawnEnemy } from './monde/spawn';
import type { CoupDeTouche } from './pendings/critique';
import { sourceDeLaGraine } from './rollSeam';
import { sortDeTest } from './sortDeTest.testkit';
import { poserLesBlessures } from '../engine/characteristics';
import { emptyScene } from './monde/sceneNeuve';

type Fiche = Parameters<typeof combattantDeTest>[0];
const source = { book: 'livre-de-base', page: 257 };
const ops = (...liste: object[]) => ({ kind: 'effet', effet: { type: 'ops', on: 'target', ops: liste } });
const assourdi = { trigger: 'onHit', on: 'victime', flow: ops({ op: 'condition', id: { id: 'assourdi' }, value: 1 }) };
const souffleDeSort = sortDeTest('souffle-de-fixture', {
  famille: 'arcane', commun: true, missile: true, effects: { kind: 'sequence', etapes: [] },
  range: { kind: 'special', texte: 'Spécial' }, target: { kind: 'special', texte: 'Spécial' },
  breathAttack: { indice: { bonusOf: 'endurance' }, range: { sum: [20, { bonusOf: 'endurance' }] } },
} as Partial<SpellData>) as SpellData;
const TRAIT_MAGIQUE = sortDeTest('trait-de-fixture', { missile: true, damage: 8 }) as SpellData;
const AJOUTS: Parameters<typeof catalogueAvec>[0] = {
  'spells.json': [souffleDeSort, TRAIT_MAGIQUE] as never,
  'trappings.json': [{
    id: 'obsidienne-de-test', type: 'trappings', label: 'Obsidienne', accord: 'feminin', categorie: 'trapping', subType: null, availability: null,
    qualities: [], price: null, source, passive: [{ op: 'echecDuSortHostile', chance: 30 }],
  }],
};
const CAT: Catalogue = catalogueAvec(AJOUTS, { coeur: '4e', regles: SANS_DEROUTE });
const CAT_5E: Catalogue = catalogueAvec(AJOUTS, { coeur: '5e', regles: SANS_DEROUTE });
const DESTIN_5E = catalogueDuDestin('5e');

const ARC = { label: 'Arc', type: 'distance', range: 60, damage: { flat: 6, plusBF: false }, qualities: [], uid: 'arc', organicProjectile: true } as unknown as Weapon;
const HACHE = { label: 'Hache', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [], uid: 'hache' } as unknown as Weapon;
const EXPLOSIF = { ...ARC, qualities: [{ id: 'a-explosion', value: 4 }], onHitEffects: [assourdi] } as unknown as Weapon;

const corps = (id: string, x: number, over: Fiche = {}): Combatant => combattantDeTest({
  id, camp: 'groupe', label: id, pos: { x, y: 5 }, wounds: blessuresDeBase(40), fate: 0, items: [], important: true,
  characteristics: { endurance: 30, force: 30, agilite: 1, 'capacite-de-tir': 60, initiative: 60 }, ...over,
});
const DEMON = { id: 'demoniaque', value: 8 };
const PROTECTION = { id: 'protection', value: 8 };

function monter(combatants: Combatant[], catalogue: Catalogue = CAT): Banc {
  const banc = ouvrirLeBanc({ catalogue, cadence: 'manuel', desFixes: true });
  const order = combatants.map((c) => c.id);
  banc.setState({
    mode: 'battle', scene: emptyScene('s', 30, 12), party: combatants.filter((c) => c.camp === 'groupe'), facing: {}, pendingCascade: null, suspendedCascades: [], pendingLogQueue: [],
    battle: { combatants, order, baseOrder: order, turn: 0, round: 1, acted: false, action: null, movementUsed: 0, movedPreAction: false, reachable: new Map(), selectedSpellId: null, log: [], zones: [], over: null } as never,
  });
  return banc;
}
const relu = (b: Banc, id: string): Combatant => b.getState().battle!.combatants.find((c) => c.id === id)!;
const perdues = (b: Banc, id: string): number => relu(b, id).wounds.max - relu(b, id).wounds.current;
const etats = (b: Banc, id: string): string[] => relu(b, id).conditions.map((c) => c.id);
const journal = (b: Banc): EntreeDuJournal[] => b.getState().battle!.log.map((l) => l.entree);
/** Joue les étapes jusqu'au bout, chaque dé de sauvegarde posé à `sauvegardes[source]`, les autres à `defaut` ; rend les
 *  sources des sauvegardes jetées, dans l'ordre, leur porteur en tête. */
function drainer(b: Banc, sauvegardes: Record<string, number> = {}, defaut = 99): string[] {
  const poser: PoseDe = (e) => (e.kind === 'sauvegarde' ? sauvegardes[e.de!.seuil!.source.id] : Math.min(defaut, e.de ? e.de.spec.n * e.de.spec.sides : 100));
  const jetees = draineEtapes(b.getState, 60, poser, (e) => (e.options?.some((o) => o.key === 'subir') ? 'subir' : undefined));
  return jetees.filter((e) => e.kind === 'sauvegarde').map((e) => `${e.actorId}:${e.de!.seuil!.source.id}`);
}

const JET = { roll: 10, target: 90, base: 90, success: true, sl: drFixe(5), isDouble: false, isCritical: false, isFumble: false } as never;
/** Le Souffle électrique d'Indice 12 : des Dégâts et un État. */
const cracheur = (): Combatant => corps('l', 5, { camp: 'ennemis', traits: [{ id: 'souffle', value: 12, arg: 'electrique' }] });
function souffler(victime: Fiche, catalogue: Catalogue = CAT): Banc {
  const b = monter([cracheur(), corps('v', 8, victime)], catalogue);
  const a = attaqueDeCle(relu(b, 'l').traits!, 'souffle', catalogue)!;
  resolveManeuver(b.getState, b.setState, PASSE, relu(b, 'l'), a.def, a.indice, JET, 0, relu(b, 'v'));
  return b;
}

describe('la manœuvre : la victime sauve avant tout effet (LDB 85 l.98, l.278, l.318-320)', () => {
  it.each([
    ['Démoniaque sauvé : ni Dégât ni État', [DEMON], { demoniaque: 8 }, ['v:demoniaque'], false],
    ['Démoniaque raté : Dégâts et État', [DEMON], { demoniaque: 7 }, ['v:demoniaque'], true],
    ['deux Traits, le premier sauve : un seul dé', [DEMON, PROTECTION], { demoniaque: 8, protection: 8 }, ['v:demoniaque'], false],
    ['deux Traits, le premier rate, le second sauve', [DEMON, PROTECTION], { demoniaque: 7, protection: 8 }, ['v:demoniaque', 'v:protection'], false],
    ['deux Traits, les deux ratent', [DEMON, PROTECTION], { demoniaque: 7, protection: 7 }, ['v:demoniaque', 'v:protection'], true],
    ['sans sauvegarde : aucun dé', [], {}, [], true],
  ] as const)('Souffle — %s', (_nom, traits, des, jetees, touche) => {
    const b = souffler({ traits: [...traits] });
    expect(drainer(b, des)).toEqual(jetees);
    expect([perdues(b, 'v') > 0, etats(b, 'v').includes('sonne')]).toEqual([touche, touche]);
  });

  it('le coup sauvé se dit ignoré au journal', () => {
    const b = souffler({ traits: [DEMON] });
    drainer(b, { demoniaque: 10 });
    expect([...journal(b), ...b.getState().journal].filter((e) => e.sorte === 'coup' && 'sansPrise' in e && e.sansPrise === 'sauvegarde')).toHaveLength(1);
  });

  it('un Souffle qui dépasse les Blessures restantes inflige une Blessure critique (LDB 18 l.17)', () => {
    const b = souffler({ wounds: blessuresDeBase(40, 3) });
    drainer(b, {}, 1);
    expect([relu(b, 'v').wounds.current, relu(b, 'v').criticalWounds]).toEqual([0, 1]);
  });

  /** Un Sort Souffle du Domaine de la Lumière sur `v`, son voisin `w` dans la zone. */
  const souffleLumineux = (v: Combatant, catalogue: Catalogue = CAT): Banc => {
    const mage = corps('l', 5, { camp: 'ennemis', characteristics: { endurance: 60, force: 60, 'capacite-de-tir': 60 }, talents: [{ talentId: 'magie-des-arcanes', spec: 'lumiere', times: 1 }] });
    const b = monter([mage, v, corps('w', 9, { characteristics: { endurance: 30, agilite: 99 } })], catalogue);
    const lance: CastResult = { cast: true, roll: 30, target: 70, sl: drFixe(3), isCritical: false, isFumble: false };
    applyCast(b.getState, b.setState, PASSE, relu(b, 'l'), [relu(b, 'v')], entreeDe('spells', souffleDeSort.id, catalogue)!, lance, false, undefined, { overcastDamageSteps: 0, drDOption: 0 });
    return b;
  };
  /** Le souffleur touche au dé `tir` ; `v` rate son esquive, `w` la joue à `esquive` ; l'obsidienne tombe à `sauvegarde`. */
  const soufflerJusquAuBout = (b: Banc, esquive: number, sauvegarde = 99): void => {
    draineEtapes(b.getState, 60, (e) => (e.kind === 'souffleDeSort' ? 50 : e.kind === 'sauvegarde' ? sauvegarde : e.actorId === 'w' ? esquive : 99));
  };
  const aveugles = (b: Banc): boolean[] => ['v', 'w'].map((id) => etats(b, id).includes('aveugle'));
  const lePorteur = (): Combatant => {
    const v = corps('v', 8, { items: [{ ...itemFromTrappingById('obsidienne-de-test', idsDeTest, undefined, undefined, CAT)!, uid: 'pierre', equipped: true }] });
    recomputeLoadout(v, CAT);
    return v;
  };

  it('l’attribut de Domaine d’un Sort Souffle atteint chaque cible touchée, jamais celle qui esquive (LDB 48 l.300 ; CRB 070 l.71)', () => {
    const b = souffleLumineux(corps('v', 8));
    expect(aveugles(b), 'rien à l’Incantation').toEqual([false, false]);
    soufflerJusquAuBout(b, 99);
    expect(aveugles(b)).toEqual([true, true]);
    const esquive = souffleLumineux(corps('v', 8));
    soufflerJusquAuBout(esquive, 1);
    expect([aveugles(esquive), perdues(esquive, 'w')]).toEqual([[true, false], 0]);
  });

  it.each([['déjoué par l’obsidienne', 30, false], ['l’obsidienne rate', 31, true]] as const)('l’attribut de Domaine, le Souffle %s (ADE II 21 l.477)', (_nom, de, atteint) => {
    const b = souffleLumineux(lePorteur());
    soufflerJusquAuBout(b, 99, de);
    expect([aveugles(b), perdues(b, 'v') > 0]).toEqual([[atteint, true], atteint]);
  });

  it.each([['eviter', false], ['accepter', true]] as const)('l’attribut de Domaine, au Destin « %s » : une seule fenêtre (CRB 025 l.25)', (issue, atteint) => {
    const b = souffleLumineux(corps('v', 8, { fate: 1 }), CAT_5E);
    expect(b.getState().pendingFateSave, 'aucune fenêtre à l’Incantation').toBeNull();
    soufflerJusquAuBout(b, 99);
    expect(b.getState().pendingFateSave).toMatchObject({ heroId: 'v', touche: { mode: 'manoeuvre' } });
    b.getState().fenetreChoisir('destin', 'issue', issue);
    expect(b.getState().pendingFateSave).toBeNull();
    expect(aveugles(b)[0]).toBe(atteint);
  });

  it.each([['sauve', 30, 0], ['rate', 31, 1]] as const)('Souffle d’un Sort contre la pierre d’obsidienne : %s au dé %i (LDB 47 l.505 ; ADE II 21 l.477)', (_nom, de, blesse) => {
    const v = corps('v', 8, { items: [{ ...itemFromTrappingById('obsidienne-de-test', idsDeTest, undefined, undefined, CAT)!, uid: 'pierre', equipped: true }] });
    recomputeLoadout(v, CAT);
    const b = monter([corps('l', 5, { camp: 'ennemis', characteristics: { endurance: 60, 'capacite-de-tir': 100 } }), v]);
    const lance: CastResult = { cast: true, roll: 30, target: 70, sl: drFixe(3), isCritical: false, isFumble: false };
    applyCast(b.getState, b.setState, PASSE, relu(b, 'l'), [relu(b, 'v')], entreeDe('spells', souffleDeSort.id, CAT)!, lance, false, undefined, { overcastDamageSteps: 0, drDOption: 0 });
    const etapes = draineEtapes(b.getState, 60, (e) => (e.kind === 'sauvegarde' ? de : e.kind === 'souffleDeSort' ? 10 : 99));
    expect(etapes.filter((e) => e.kind === 'sauvegarde')).toHaveLength(1);
    expect(perdues(b, 'v') > 0).toBe(!!blesse);
  });

  it.each([['ni Test ni magie : aucun dé', {}, []], ['magique : la sauvegarde se jette', { magic: true }, ['v:demoniaque']]] as const)('Hurlement — %s (LDB 85 l.170)', (_nom, champs, jetees) => {
    const b = monter([corps('l', 5, { camp: 'ennemis' }), corps('v', 7, { traits: [DEMON] })]);
    const def = { ...entreeDe('maneuvers', 'hurlement-fantomatique', CAT)!, ...champs };
    resolveManeuver(b.getState, b.setState, PASSE, relu(b, 'l'), def, 0, null, 0, relu(b, 'v'));
    expect(drainer(b, { demoniaque: 10 })).toEqual(jetees);
    expect(etats(b, 'v').includes('assourdi')).toBe(!jetees.length);
  });

  it.each([['magique', true, ['v:protection']], ['d’acier', false, []]] as const)('le Dôme contre une mêlée %s, venue du dehors (LDB 47 l.408)', (_nom, magic, jetees) => {
    const dome = [{ label: 'Dôme', bonus: 0, duration: { scale: 'permanent' }, domeWard: { radiusM: 2, ward: { id: 'protection', value: 6 } } }] as unknown as Combatant['activeEffects'];
    const b = monter([corps('l', 7, { camp: 'ennemis' }), corps('v', 8), corps('mage', 9, { activeEffects: dome })]);
    const { magic: _, ...def } = entreeDe('maneuvers', 'etreinte-glaciale', CAT)!;
    resolveManeuver(b.getState, b.setState, PASSE, relu(b, 'l'), magic ? { ...def, magic } : def, 0, JET, 0, relu(b, 'v'));
    expect(drainer(b, { protection: 6 })).toEqual(jetees);
    expect(perdues(b, 'v') > 0).toBe(!magic);
  });
});

const INCANTATION: CastResult = { cast: true, roll: 21, target: 90, sl: drFixe(4), isCritical: false, isFumble: false };
const amortir = (c: Combatant): Combatant => {
  applyOps(c, [{ op: 'premierCoupAmorti', durationHours: 2 }], { idNeuf: idsDeTest, auteurId: c.id, catalogue: CAT, now: 0 });
  return c;
};
/** Joue tout jusqu'au bout, chaque Destin offert accepté ; rend les sauvegardes jetées et les porteurs des fenêtres avant les Dégâts. */
function toutAccepter(b: Banc, sauvegardes: Record<string, number> = {}, defaut = 5): { jets: string[]; fenetres: string[] } {
  const jets = drainer(b, sauvegardes, defaut);
  const fenetres: string[] = [];
  for (let p = b.getState().pendingFateSave; p; p = b.getState().pendingFateSave) {
    fenetres.push(`${p.heroId}:${p.source}`);
    b.getState().fenetreChoisir('destin', 'issue', 'accepter');
    jets.push(...drainer(b, sauvegardes, defaut));
  }
  return { jets, fenetres };
}

/** L'Explosion d'un tir dont `v` est la cible secondaire. */
function exploser(victime: Fiche, auteur: Fiche = {}, catalogue: Catalogue = CAT): Banc {
  const b = monter([corps('auteur', 1, { camp: 'ennemis', ...auteur }), corps('cible', 10), corps('v', 11, victime)], catalogue);
  journaliser(b.getState, b.setState, resolveWeaponArea(b.getState, b.setState, { passe: PASSE, issue: issueDeMarge(0),
    attacker: relu(b, 'auteur'), primaryTarget: relu(b, 'cible'), weapon: EXPLOSIF, damage: 12, jet: { roll: 31, critical: false }, location: 'corps', distanceTiles: 9,
  }, () => () => [relu(b, 'v')]).lines);
  return b;
}

describe('la touche sans jet propre passe par les modificateurs de touche (LDB 62 l.252 ; CRB 086 l.212)', () => {
  it.each([['sauvée : ni Dégât ni effet de touche', 8, false], ['ratée : les deux', 7, true]] as const)('cible secondaire d’une Explosion, %s', (_nom, de, touche) => {
    const b = exploser({ traits: [DEMON] });
    expect(perdues(b, 'v'), 'rien avant le dé').toBe(0);
    expect(drainer(b, { demoniaque: de })).toEqual(['v:demoniaque']);
    expect([perdues(b, 'v') > 0, etats(b, 'v').includes('assourdi')]).toEqual([touche, touche]);
  });

  it('l’allié touché : ses Blessures tombent, le mode de touche armé de l’auteur reste armé (LDB 14 l.30)', () => {
    const b = monter([corps('auteur', 7, { modeDeTouche: 'battement' }), corps('v', 8), corps('e', 15, { camp: 'ennemis' })]);
    applyOups(b.getState, b.setState, relu(b, 'auteur'), HACHE, { id: 'allie', roll: 38, kind: 'hitAlly', label: 'Oups' });
    drainer(b);
    expect([perdues(b, 'v') > 0, relu(b, 'auteur').modeDeTouche]).toEqual([true, 'battement']);
  });

  it('au cœur 5e, le Destin s’offre avant les Dégâts et les nie (CRB 025 l.25)', () => {
    const b = exploser({ fate: 1 }, {}, DESTIN_5E);
    expect(b.getState().pendingFateSave).toMatchObject({ heroId: 'v', source: 'avantLesDegats', touche: { mode: 'sansJet' } });
    b.getState().fenetreChoisir('destin', 'issue', 'eviter');
    expect([perdues(b, 'v'), etats(b, 'v'), relu(b, 'v').fate, b.getState().pendingFateSave]).toEqual([0, [], 0, null]);
  });
});

describe('un Point de Destin, deux fenêtres : la seconde ne s’ouvre pas (CRB 025 l.25)', () => {
  it.each([['eviter', 1, 0], ['accepter', 2, 1]] as const)('%s', (issue, touches, fate) => {
    const seule = exploser({ fate: 1 }, {}, DESTIN_5E);
    seule.getState().fenetreChoisir('destin', 'issue', 'accepter');
    const perte = perdues(seule, 'v');
    expect(perte).toBeGreaterThan(0);

    const b = exploser({ fate: 1 }, {}, DESTIN_5E);
    resolveWeaponArea(b.getState, b.setState, { passe: PASSE, issue: issueDeMarge(0),
      attacker: relu(b, 'auteur'), primaryTarget: relu(b, 'cible'), weapon: EXPLOSIF, damage: 12, jet: { roll: 31, critical: false }, location: 'corps', distanceTiles: 9,
    }, () => () => [relu(b, 'v')]);
    expect(b.getState().fateSaveQueue).toHaveLength(1);
    b.getState().fenetreChoisir('destin', 'issue', issue);
    if (issue === 'accepter') {
      expect(b.getState().pendingFateSave?.heroId, 'le Point demeure : la seconde s’ouvre').toBe('v');
      b.getState().fenetreChoisir('destin', 'issue', issue);
    }
    expect([b.getState().pendingFateSave, b.getState().fateSaveQueue, relu(b, 'v').fate, perdues(b, 'v')]).toEqual([null, [], fate, touches * perte]);
  });
});

describe('un coup mortel dans la file du Destin, son porteur sans Point (LDB 17 l.29-32 ; CRB 025 l.25)', () => {
  const deuxExplosions = (): Banc => {
    const b = exploser({ fate: 1, wounds: blessuresDeBase(40, 1) }, {}, DESTIN_5E);
    resolveWeaponArea(b.getState, b.setState, { passe: PASSE, issue: issueDeMarge(0), attacker: relu(b, 'auteur'), primaryTarget: relu(b, 'cible'), weapon: EXPLOSIF, damage: 12, jet: { roll: 31, critical: false }, location: 'corps', distanceTiles: 9 }, () => () => [relu(b, 'v')]);
    b.getState().fenetreChoisir('destin', 'issue', 'accepter');
    drainer(b, {}, 100);
    return b;
  };
  const file = (b: Banc): (string | undefined)[] => [b.getState().pendingFateSave, ...b.getState().fateSaveQueue].map((p) => p?.source);

  it('le Point parti au second coup : la mort du premier se constate sans s’offrir', () => {
    const b = deuxExplosions();
    expect(file(b)).toEqual(['avantLesDegats', 'hit']);
    b.getState().fenetreChoisir('destin', 'issue', 'eviter');
    expect([file(b), relu(b, 'v').dead, relu(b, 'v').fate]).toEqual([[undefined], true, 0]);
  });

  it('qui a survécu au premier ne meurt pas du second', () => {
    const b = deuxExplosions();
    b.getState().fenetreChoisir('destin', 'issue', 'accepter');
    drainer(b, {}, 100);
    expect(file(b)).toEqual(['hit', 'hit']);
    b.getState().fenetreChoisir('destin', 'issue', 'survivre');
    expect([file(b), !!relu(b, 'v').dead, relu(b, 'v').wounds.current, relu(b, 'v').exitReason]).toEqual([[undefined], false, 1, 'destin']);
  });
});

describe('le Martyr d’une touche sans jet propre (LDB 43 l.107)', () => {
  it('le journal dit le coup et qui en a souffert', () => {
    const b = exploser({ activeEffects: [{ label: 'Martyr', bonus: 0, duration: { scale: 'permanent' }, martyrGuard: { pretre: 'cible', ajoutAuBE: { bonusOf: 'endurance' } } }] as unknown as Combatant['activeEffects'] });
    drainer(b);
    expect([perdues(b, 'v'), perdues(b, 'cible') > 0]).toEqual([0, true]);
    const coups = [...journal(b), ...b.getState().journal].filter((e) => e.sorte === 'coup');
    expect(coups).toHaveLength(1);
    expect(coups[0]).toMatchObject({ issue: { cible: 'v' }, incidents: [{ genre: 'martyr', pretre: 'cible' }] });
  });
});

describe('la bombe d’acide : ses Dégâts tirés sont ceux du coup déjà jugé (LDB 85 l.98 ; CRB 025 l.25)', () => {
  const jeter = (cat: Catalogue, victime: Fiche, voie: 'directe' | 'secondaire'): Banc => {
    const l = corps('l', 5, { camp: 'ennemis', items: [{ ...itemFromTrappingById('bombe-d-acide', idsDeTest, undefined, undefined, cat)!, uid: 'bombe', equipped: true }] });
    recomputeLoadout(l, cat);
    const bombe = l.weapons.find((w) => w.uid === 'bombe')!;
    const b = monter([l, corps('c', 8, voie === 'directe' ? victime : {}), ...(voie === 'secondaire' ? [corps('v', 9, victime)] : [])], cat);
    const jet = { label: 'CT', base: 60, modifier: 0, target: 60, roll: 31, success: verdictFixe(true), sl: drFixe(2), difficulty: 'intermediaire' as const };
    applyAttackResult(b.getState, b.setState, relu(b, 'l'), relu(b, 'c'), bombe, toucheAuJetPose(relu(b, 'l'), relu(b, 'c'), bombe, jet, 2, { deFace: false }, false), { suite: { passe: PASSE } });
    return b;
  };
  it.each([['directe', 'c'], ['secondaire', 'v']] as const)('touche %s : un seul dé de sauvegarde', (voie, qui) => {
    const ratee = jeter(CAT, { traits: [DEMON] }, voie);
    expect(toutAccepter(ratee, { demoniaque: 1 }, 6).jets).toEqual([`${qui}:demoniaque`]);
    expect(perdues(ratee, qui)).toBeGreaterThan(0);
    const sauvee = jeter(CAT, { traits: [DEMON] }, voie);
    expect(toutAccepter(sauvee, { demoniaque: 10 }, 6).jets).toEqual([`${qui}:demoniaque`]);
    expect(perdues(sauvee, qui)).toBe(0);
  });
  it('au cœur 5e, une seule fenêtre de Destin', () => {
    const b = jeter(DESTIN_5E, { fate: 1 }, 'directe');
    expect(toutAccepter(b, {}, 6).fenetres).toEqual(['c:avantLesDegats']);
    expect(perdues(b, 'c')).toBeGreaterThan(0);
  });
});

describe('le rebond d’« Attaques en chaîne » est un autre coup (LDB 47 l.338 ; LDB 85 l.98 ; CRB 025 l.25)', () => {
  const CHAINE = sortDeTest('chaine-de-fixture', { missile: true, damage: 8, effects: { kind: 'sequence', etapes: [{ kind: 'effet', effet: { type: 'ops', on: 'caster', ops: [
    { op: 'chain', when: { kind: 'compare', subject: { who: 'target', field: 'woundsCurrent' }, op: '<=', value: 0 }, dansLaPortee: true, maxBounces: 3, hopM: 6 },
  ] } }] } } as Partial<SpellData>) as SpellData;
  const enchainer = (premier: Combatant, second: Fiche, catalogue: Catalogue = CAT) => {
    const b = monter([corps('l', 1, { camp: 'ennemis', characteristics: { 'force-mentale': 90, endurance: 30 } }), premier, corps('t1', 7, second)], catalogue);
    applyCast(b.getState, b.setState, PASSE, relu(b, 'l'), [relu(b, 't0')], CHAINE, evaluateMissile(relu(b, 'l'), relu(b, 't0'), CHAINE, INCANTATION, undefined, 0, catalogue), true, undefined, undefined);
    return { b, ...toutAccepter(b, { demoniaque: 1 }) };
  };
  const premier = (over: Fiche = {}): Combatant => corps('t0', 5, { wounds: blessuresDeBase(40, 1), ...over });

  it.each([['sans défense', {}, []], ['à la sauvegarde ratée', { traits: [DEMON] }, ['t0:demoniaque']]] as const)('la cible suivante jette sa sauvegarde après une première %s', (_nom, over, jets) => {
    expect(enchainer(premier({ ...over } as Fiche), { traits: [DEMON] }).jets).toEqual([...jets, 't1:demoniaque']);
  });
  it('l’amorti de la première ne protège pas la suivante (LSS 42 l.65)', () => {
    const [nu, amorti] = [premier(), amortir(premier())].map((c) => perdues(enchainer(c, {}).b, 't1'));
    expect(nu).toBeGreaterThan(0);
    expect(amorti).toBe(nu);
  });
  it.each([['sans Destin', 0, []], ['au Destin gardé', 1, ['t0:avantLesDegats']]] as const)('le Destin s’offre à la suivante après une première %s', (_nom, fate, fenetres) => {
    expect(enchainer(premier({ fate }), { fate: 1 }, DESTIN_5E).fenetres).toEqual([...fenetres, 't1:avantLesDegats']);
  });
});

describe('le Critique d’un échange perdu est un coup reçu (LDB 14 l.3 ; LDB 13 l.183 ; LDB 85 l.98 ; CRB 025 l.25)', () => {
  const PIEGE = { ...HACHE, uid: 'piege', qualities: [{ id: 'piege-lame' }] } as unknown as Weapon;
  const LAME = { ...HACHE, bladed: true } as unknown as Weapon;
  type Sens = 'attaque' | 'parade' | 'piège';
  /** `l` attaque `v`, qui pare et gagne ; le double est à l'attaque, à la parade, ou à celle d'une arme Piège-lame qui
   *  renonce au piège. */
  const croiser = (sens: Sens, victime: Fiche, catalogue: Catalogue): Banc => {
    const aLaParade = sens !== 'attaque';
    const b = monter([corps('l', 7, aLaParade ? victime : { camp: 'ennemis' }), corps('v', 8, aLaParade ? { camp: sens === 'piège' ? 'groupe' : 'ennemis', weapons: [PIEGE] } : victime)], catalogue);
    const jet = (roll: number, sl: number) => ({ label: 'CC', base: 60, modifier: 0, target: 60, roll, success: verdictFixe(true), sl: drFixe(sl), difficulty: 'intermediaire' as const });
    const res: AttackResult = {
      hit: false, attackerRoll: aLaParade ? 31 : 33, attackerDetail: jet(aLaParade ? 31 : 33, 1), defenderDetail: { ...jet(aLaParade ? 22 : 21, 3), mode: 'parade' }, parryWeapon: sens === 'piège' ? PIEGE : HACHE,
      netSL: -2, critical: false, advantageTo: 'defenseur', defenderDefeated: false, issue: { genre: 'manque', attaquant: nomDe(relu(b, 'l')), cible: nomDe(relu(b, 'v')) },
    };
    applyAttackResult(b.getState, b.setState, relu(b, 'l'), relu(b, 'v'), sens === 'piège' ? LAME : HACHE, res, { suite: { passe: PASSE } });
    const piege = b.getState().pendingCascade?.participants.find((e) => e.kind === 'piegeALame');
    expect(!!piege, 'chemin : le Piège-lame offert').toBe(sens === 'piège');
    if (piege) avanceEtapeCascade(b.getState, undefined, () => 'critique');
    return b;
  };
  const cas = [['attaque', 'v'], ['parade', 'l'], ['piège', 'l']] as const;

  it.each(cas.flatMap(([sens, qui]) => [[sens, 'sauvé', qui, 8, 0], [sens, 'subi', qui, 7, 1]] as const))('double (%s), %s', (sens, _issue, qui, de, critiques) => {
    const b = croiser(sens, { traits: [DEMON] }, CAT);
    expect([relu(b, qui).criticalWounds ?? 0, perdues(b, qui)], 'rien avant le dé').toEqual([0, 0]);
    expect(drainer(b, { demoniaque: de }, 5)).toEqual([`${qui}:demoniaque`]);
    expect([relu(b, qui).criticalWounds ?? 0, perdues(b, qui) > 0]).toEqual([critiques, !!critiques]);
  });
  it.each(cas.flatMap(([sens, qui]) => [[sens, 'eviter', qui, 0, 0], [sens, 'accepter', qui, 1, 1]] as const))('double (%s), au Destin « %s »', (sens, issue, qui, critiques, fate) => {
    const b = croiser(sens, { fate: 1 }, DESTIN_5E);
    expect(b.getState().pendingFateSave).toMatchObject({ heroId: qui, source: 'avantLesDegats' });
    b.getState().fenetreChoisir('destin', 'issue', issue);
    drainer(b, {}, 5);
    expect([relu(b, qui).criticalWounds ?? 0, relu(b, qui).fate]).toEqual([critiques, fate]);
  });
  it.each(['attaque', 'parade', 'piège'] as const)('sans défense, au double (%s) : la seule Localisation se tire', (sens) => {
    const b = croiser(sens, {}, CAT);
    expect(b.getState().pendingCascade?.participants.filter((e) => e.kind !== 'piegeALame').map((e) => e.kind)).toEqual(['localisationDuCritiqueSansTouche']);
  });
  it('mortel après une sauvegarde ratée, évité par le Destin : la cible revient à son état d’avant l’échange (LDB 17 l.32)', () => {
    const { advantage } = ((c) => { poserLElan(c, 3); return c; })(corps('x', 1));
    const b = croiser('attaque', { traits: [DEMON], fate: 1, advantage }, CAT);
    expect(relu(b, 'v').advantage, 'chemin : l’échange gagné').toBe(4);
    lesDesA(1, 100, () => draineEtapes(b.getState, 60, (e) => (e.kind === 'sauvegarde' ? 7 : e.kind === 'deviation' ? 100 : 1)));
    expect(b.getState().pendingFateSave).toMatchObject({ heroId: 'v', source: 'hit' });
    b.getState().fenetreChoisir('destin', 'issue', 'eviter');
    expect([relu(b, 'v').advantage, relu(b, 'v').criticalWounds ?? 0, perdues(b, 'v'), b.getState().critiquesSuspendus]).toEqual([3, 0, 0, []]);
  });
  it('il n’inflige aucune Blessure de base, à sa nouvelle Localisation comprise', () => {
    const b = croiser('attaque', {}, CAT);
    drainer(b, {}, 5);
    const crit = relu(b, 'v').criticalWounds;
    const faits = [...journal(b), ...b.getState().journal].filter((e) => e.sorte === 'fait' && e.fait.genre === 'blessures');
    expect([crit, faits.length]).toEqual([1, 1]);
  });
});

describe('le mode de touche renonce aux Dégâts, le Coup Critique demeure (LDB 62 l.270 ; LDB 14 l.3)', () => {
  it('l’arme Perturbante au double : les seules Blessures sont celles de la Blessure critique', () => {
    const arme = { ...HACHE, qualities: [{ id: 'perturbante' }] } as unknown as Weapon;
    const b = monter([corps('l', 7, { camp: 'ennemis', modeDeTouche: 'repousse' }), corps('v', 8)]);
    const jet = { label: 'CC', base: 60, modifier: 0, target: 60, roll: 33, success: verdictFixe(true), sl: drFixe(2), difficulty: 'intermediaire' as const };
    applyAttackResult(b.getState, b.setState, relu(b, 'l'), relu(b, 'v'), arme, toucheAuJetPose(relu(b, 'l'), relu(b, 'v'), arme, jet, 2, { deFace: false }, false), { suite: { passe: PASSE } });
    drainer(b, {}, 5);
    expect(relu(b, 'l').modeDeTouche, 'chemin : le mode consommé').toBeUndefined();
    const pertes = [...journal(b), ...b.getState().journal].flatMap((e) => (e.sorte === 'fait' && e.fait.genre === 'blessures' ? [e.fait.valeur] : []));
    expect([relu(b, 'v').criticalWounds, pertes.length, perdues(b, 'v')]).toEqual([1, 1, -pertes[0]!]);
  });
});

describe('l’aire d’un tir (LDB 62 l.252 ; AA 49 l.17 ; LDB 47 l.28)', () => {
  const tir = (over: Partial<AttackResult> = {}): AttackResult => coupDeTest(true, {
    attackerRoll: 31, netSL: 3, location: 'corps', damage: 12, woundsLost: 9, critical: false, advantageTo: null, defenderDefeated: false, issue: TOUCHE_DE_TEST, ...over,
  });
  const tirer = (cible: Fiche, res = tir(), catalogue: Catalogue = CAT): Banc => {
    const b = monter([corps('auteur', 1), corps('cible', 10, { camp: 'ennemis', ...cible }), corps('v', 12, { camp: 'ennemis' })], catalogue);
    applyAttackResult(b.getState, b.setState, relu(b, 'auteur'), relu(b, 'cible'), EXPLOSIF, res, { suite: { passe: PASSE } });
    return b;
  };
  const pleine = (): number => { const b = tirer({}); drainer(b); return perdues(b, 'v'); };

  it('la cible sauve : son voisin prend les Dégâts pleins', () => {
    const b = tirer({ traits: [DEMON] });
    drainer(b, { demoniaque: 10 });
    expect(pleine()).toBeGreaterThan(1);
    expect([perdues(b, 'cible'), perdues(b, 'v')]).toEqual([0, pleine()]);
  });

  it('la cible nie par son Destin : son voisin prend les Dégâts pleins (CRB 025 l.25)', () => {
    const issues = (['accepter', 'eviter'] as const).map((issue) => {
      const b = monter([corps('auteur', 1, { camp: 'ennemis' }), corps('cible', 10, { fate: 1 }), corps('v', 11)], DESTIN_5E);
      applyAttackResult(b.getState, b.setState, relu(b, 'auteur'), relu(b, 'cible'), EXPLOSIF, tir(), { suite: { passe: PASSE } });
      b.getState().fenetreChoisir('destin', 'issue', issue);
      drainer(b);
      return [perdues(b, 'cible') > 0, perdues(b, 'v')];
    });
    expect(issues[1]![1]).toBeGreaterThan(1);
    expect(issues).toEqual([[true, issues[1]![1]], [false, issues[1]![1]]]);
  });

  it.each([['le coup', {}], ['la mise hors de combat', { autoKill: true }]] as const)('un projectile détruit en vol n’a pas d’aire : %s', (_nom, over) => {
    const garde = [{ label: 'Bouclier', bonus: 0, duration: { scale: 'permanent' }, arrowWard: { radiusM: 0 } }] as unknown as Combatant['activeEffects'];
    const b = tirer({ activeEffects: garde }, tir(over));
    drainer(b);
    expect([perdues(b, 'cible'), perdues(b, 'v')]).toEqual([0, 0]);
  });
});

describe('la bordée sur une cible déjà à terre (MDG 73 l.73 ; LDB 47 l.28)', () => {
  it.each([['sous le Bouclier anti-flèches : pas d’aire', true], ['sans lui : le voisin souffre l’Explosion', false]] as const)('%s', (_nom, garde) => {
    const activeEffects = garde ? [{ label: 'Bouclier', bonus: 0, duration: { scale: 'permanent' }, arrowWard: { radiusM: 0 } }] as unknown as Combatant['activeEffects'] : [];
    const b = monter([corps('auteur', 1), corps('cible', 10, { camp: 'ennemis', dead: true }), corps('mage', 9, { camp: 'ennemis', activeEffects }), corps('v', 12, { camp: 'ennemis' })]);
    poserLesBlessures(relu(b, 'cible'), { ...relu(b, 'cible').wounds, current: 0 });
    jouerLesTirsDeBordee(b.getState, b.setState, { passe: PASSE, targetId: 'cible', actedAvant: false, tirs: [{ tireurId: 'auteur', weapon: EXPLOSIF, issue: { success: verdictFixe(true), sl: drFixe(3) }, de: 31, depense: {} }] });
    drainer(b);
    expect(perdues(b, 'v') > 0).toBe(!garde);
  });
});

describe('une touche sans Dégâts est un coup reçu (LDB 85 l.98 ; LDB 62 l.76 ; CRB 025 l.25)', () => {
  const FILET = { ...HACHE, label: 'Filet', damage: { aucun: true }, onHitEffects: [assourdi] } as unknown as Weapon;
  const jet = { label: 'CC', base: 60, modifier: 0, target: 60, roll: 31, success: verdictFixe(true), sl: drFixe(2), difficulty: 'intermediaire' as const };
  const lancer = (victime: Fiche, catalogue: Catalogue = CAT, over: Partial<AttackResult> = {}): Banc => {
    const b = monter([corps('l', 7, { camp: 'ennemis' }), corps('v', 8, victime)], catalogue);
    const res = toucheAuJetPose(relu(b, 'l'), relu(b, 'v'), FILET, jet, 2, { deFace: false }, false);
    expect(res.sansPrise).toBe('sans-degats');
    applyAttackResult(b.getState, b.setState, relu(b, 'l'), relu(b, 'v'), FILET, coupDeTest(true, { ...res, ...over }), { suite: { passe: PASSE } });
    return b;
  };

  it.each([['sauvée : aucun État', 8, false, {}], ['ratée : l’État tombe', 7, true, {}], ['sauvée par un éthéré (LDB 85 l.75)', 8, false, { sansPrise: 'ethere' }]] as const)('%s', (_nom, de, atteint, over) => {
    const b = lancer({ traits: [DEMON] }, CAT, over);
    expect(drainer(b, { demoniaque: de })).toEqual(['v:demoniaque']);
    expect(etats(b, 'v').includes('assourdi')).toBe(atteint);
  });

  it.each([['eviter', false], ['accepter', true]] as const)('le Destin s’offre : « %s »', (issue, atteint) => {
    const b = lancer({ fate: 1 }, DESTIN_5E);
    expect(b.getState().pendingFateSave).toMatchObject({ heroId: 'v', source: 'avantLesDegats' });
    b.getState().fenetreChoisir('destin', 'issue', issue);
    expect([b.getState().pendingFateSave, etats(b, 'v').includes('assourdi')]).toEqual([null, atteint]);
  });

  it.each(['coque-bloquee', 'structure-immune'] as const)('%s : ni dé ni Destin', (sansPrise) => {
    expect(drainer(lancer({ traits: [DEMON] }, CAT, { sansPrise }), { demoniaque: 10 })).toEqual([]);
    expect(lancer({ fate: 1 }, DESTIN_5E, { sansPrise }).getState().pendingFateSave).toBeNull();
  });

  it.each([['sauvé', 8, false], ['non sauvé', 7, true]] as const)('l’Empoignade d’un coup %s (LDB 14 l.157)', (_nom, de, tenue) => {
    const b = monter([corps('l', 7, { camp: 'ennemis' }), corps('v', 8, { traits: [DEMON] })]);
    const poings = unarmedWeapon(undefined, CAT);
    applyAttackResult(b.getState, b.setState, relu(b, 'l'), relu(b, 'v'), poings, toucheAuJetPose(relu(b, 'l'), relu(b, 'v'), poings, jet, 2, { deFace: false }, false), { suite: { passe: PASSE, grapple: true } });
    expect(drainer(b, { demoniaque: de })).toEqual(['v:demoniaque']);
    expect([areGrappling(relu(b, 'l'), relu(b, 'v')), etats(b, 'v').includes('empetre')]).toEqual([tenue, tenue]);
  });
});

describe('le premier coup amorti vaut contre un Projectile magique (LSS 42 l.65 ; LDB 46 l.104)', () => {
  const BE = 3;
  it('le premier Projectile est amorti, le second non', () => {
    const b = monter([corps('l', 1, { camp: 'ennemis' }), amortir(corps('v', 8))]);
    const pertes = [0, 1].map(() => {
      const avant = relu(b, 'v').wounds.current;
      applyCast(b.getState, b.setState, PASSE, relu(b, 'l'), [relu(b, 'v')], TRAIT_MAGIQUE, evaluateMissile(relu(b, 'l'), relu(b, 'v'), TRAIT_MAGIQUE, INCANTATION, undefined, 0, CAT), true, undefined, undefined);
      drainer(b);
      return avant - relu(b, 'v').wounds.current;
    });
    expect(pertes[1]).toBeGreaterThan(BE);
    expect(pertes[0]).toBe(pertes[1]! - BE);
  });

  it('le marin que le Projectile atteint à travers la coque', () => {
    const pertes = [false, true].map((amorti) => {
      const att = corps('att', 4, { camp: 'ennemis' });
      const marin = corps('marin', 5);
      const nav = spawnEnemy({ vehicule: 'cogue' }, 'nav', { x: 9, y: 5 }, sourceDeLaGraine);
      nav.crewIds = ['marin'];
      const b = monter([att, nav, amorti ? amortir(marin) : marin]);
      const coup: CoupDeTouche = { mode: 'projectile', touche: { casterId: 'att', de: 'att', targetId: 'nav', spell: TRAIT_MAGIQUE, mres: evaluateMissile(att, nav, TRAIT_MAGIQUE, INCANTATION, undefined, 0, CAT), margeSurLeNi: 0, zoneTalentMod: 0, critWound: false, overcastDamageSteps: 0, overcastDurationSteps: 0, drDOption: 0 } };
      subirLesCritiques(b, { coqueId: 'nav', auteurId: 'att', file: ['aTirer'], coup: { ctx: { attackerId: 'att', attackerKind: 'ennemis', weapon: 'Trait', coup }, lieu: 'corps', origine: 'coup-critique' } }, { localisation: 5 });
      drainer(b);
      return perdues(b, 'marin');
    });
    expect(pertes[0]).toBeGreaterThan(BE);
    expect(pertes[1]).toBe(pertes[0]! - BE);
  });
});

describe('l’arme retournée contre son porteur (LDB 14 l.29-34)', () => {
  const explosion: OupsResolved = { id: 'incident-de-tir-l-arme-explose-dans-votre-main-degats-au-bras-principal-arme-detruite', roll: 44, kind: 'misfire', label: 'Incident', explosion: { dr: 4 } };
  it.each([['sauvée', 8, false], ['ratée', 7, true]] as const)('%s : le journal ne promet aucune Blessure avant le dé', (_nom, de, touche) => {
    const b = monter([corps('h', 1, { traits: [DEMON] }), corps('e', 12, { camp: 'ennemis' })]);
    applyOups(b.getState, b.setState, relu(b, 'h'), ARC, explosion);
    expect(drainer(b, { demoniaque: de }, 1)).toEqual(['h:demoniaque']);
    expect(perdues(b, 'h') > 0).toBe(touche);
    const annonces = journal(b).flatMap((e) => (e.sorte === 'coup' && 'chiffres' in e && !e.sansPrise ? [e.chiffres.blessures] : []));
    expect(annonces.length).toBeGreaterThan(0);
    expect(annonces.every((x) => x === undefined)).toBe(true);
  });
});

describe('le marin atteint à travers la coque a sa propre sauvegarde (MDG 68 l.20 ; LDB 85 l.98)', () => {
  const jet = { label: 'CC', base: 60, modifier: 0, target: 60, roll: 43, success: verdictFixe(true), sl: drFixe(2), difficulty: 'intermediaire' as const };
  const DEJA = { sauvegarde: { sauve: true } } as unknown as Pick<AttackResult, 'sauvegarde'>;
  const coups: Record<string, (att: Combatant, nav: Combatant) => CoupDeTouche> = {
    mêlée: (att, nav) => ({ mode: 'melee', weapon: HACHE, res: toucheAuJetPose(att, nav, HACHE, jet, 2, { deFace: false }, false) }),
    projectile: (att, nav) => {
      const mres = evaluateMissile(att, nav, TRAIT_MAGIQUE, INCANTATION, undefined, 0, CAT);
      return { mode: 'projectile', touche: { casterId: att.id, de: att.id, targetId: nav.id, spell: TRAIT_MAGIQUE, mres, margeSurLeNi: 0, zoneTalentMod: 0, critWound: false, overcastDamageSteps: 0, overcastDurationSteps: 0, drDOption: 0, ...DEJA } };
    },
  };
  it.each(Object.keys(coups).flatMap((nom) => [[nom, 'sauve', 8, false], [nom, 'rate', 7, true]] as const))('%s, le marin %s', (nom, _issue, de, touche) => {
    const att = corps('att', 4, { camp: 'ennemis' });
    const marin = corps('marin', 5, { traits: [DEMON] });
    const nav = spawnEnemy({ vehicule: 'cogue' }, 'nav', { x: 9, y: 5 }, sourceDeLaGraine);
    nav.crewIds = ['marin'];
    const b = monter([att, nav, marin]);
    const coup = coups[nom]!(att, nav);
    subirLesCritiques(b, { coqueId: 'nav', auteurId: 'att', file: ['aTirer'], coup: { ctx: { attackerId: 'att', attackerKind: 'ennemis', weapon: 'Hache', coup }, lieu: 'corps', origine: 'coup-critique' } }, { localisation: 5 });
    expect(perdues(b, 'marin'), 'rien avant le dé').toBe(0);
    expect(drainer(b, { demoniaque: de })).toEqual(['marin:demoniaque']);
    expect(perdues(b, 'marin') > 0).toBe(touche);
  });
});
