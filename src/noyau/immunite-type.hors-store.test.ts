/**
 * Immunité (Type) : « Tous les Dégâts de ce *Type*, y compris les Dégâts Critiques, sont ignorés. » —
 * LDB 85 l.174. Le Type se lit à la source : Type de Souffle (porte `has … what:'immunity'`), `typeDeDegats` d'un
 * État (`degatsDeLEtatIgnores`). Immunité (Magie flamboyante) : Domaine du Feu, `immuneToSpellDomain`, lu
 * aussi par les zones persistantes (`zoneSansEffetSur`). ZI 08 l.28 ; VDM 10 l.153 ; VDM 13 l.24.
 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { poserLElan } from '../engine/elan';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { nomDe } from '../engine/nom';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { runCombatHooks, type CombatHookCtx } from './combatHooks';
import { applyCast } from './combatFlow';
import { applyZoneCrossings } from './combatPlacement';
import { type BattleZone } from './monde/zones';
import type { Pt } from './monde/path';
import { draineCascade, avanceEtapeCascade, draineEtLit } from './cascade.testkit';
import { ev, prolonger } from './combatLog';
import { createHero } from '../engine/character';
import { hasCondition, COND, poserLEtat } from '../engine/conditions';
import { catalogueDuBanc } from './banc.testkit';
import { LIVRE_DU_SOUFFLE, SOUFFLE_DE_FIXTURE, TRAIT_DU_SOUFFLE, TYPES_DE_SOUFFLE } from './betesDeFixture.testkit';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { immunityTypes } from '../engine/traits/dispatch';
import { entreeDe, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { testScene } from '../scenes/test-fixture';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { evaluateMissile, type CastResult } from '../engine/magic';
import { EMPTY_FLOW, spellOps, type FlowTest } from '../engine/flowCore';
import { makeRNG } from '../engine/dice';
import type { Combatant } from '../engine/types';
import { cliquerSurLeCombattant } from './combatOrParty';
import { drFixe } from '../engine/tests.testkit';
import { texteRedige } from '../hote/journal.testkit';
import { PASSE } from './laissezPasser.testkit';
import {
  surLOccupant,
  passerUnRoundDansLesZones,
  traverserLesZones,
} from './monde/zones.testkit';

type Sort = EntreeDuDataset<'spells'>;
const SOURCE = { book: 'livre-de-test', page: 1 };
/** Immunité de test : la capacité de l'Immunité (Type), le Type en argument. */
const IMMUNITE = { id: 'immunite-de-test', type: 'traits', label: 'Immunité de test', desc: 'Texte.', source: SOURCE, specsSource: 'damageTypes', capabilities: { damageImmunityByArg: true } };
/** Un Type de test rattaché au Domaine du Feu, comme la Magie flamboyante. ZI 08 l.28 */
const FLAMBOYANCE = { id: 'flamboyance-de-test', type: 'damage-types', label: 'Flamboyance de test', source: SOURCE, domaine: { id: 'feu' } };
const SORT = { type: 'spells', ecole: 'Magie des Arcanes', subType: 'Feu', cn: 6, range: { kind: 'distance', value: { charOf: 'force-mentale' }, unit: 'm' }, target: { kind: 'special', text: 'Spécial' }, desc: 'Texte.', source: SOURCE, domainId: { id: 'feu' }, family: 'arcane' } as const;
/** Projectile magique du Domaine du Feu : Dégâts +4, En flammes. */
const PROJECTILE_DU_FEU = { ...SORT, id: 'projectile-du-feu-de-test', label: 'Projectile du Feu de test', duration: { kind: 'instant' }, missile: true, damage: 4, effects: { kind: 'sequence', etapes: [{ kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id: 'en-flammes' } }] } }] } } as unknown as Sort;
/** Mur du Domaine du Feu : sa traversée blesse et enflamme. */
const MUR_DU_FEU = { ...SORT, id: 'mur-du-feu-de-test', label: 'Mur du Feu de test', duration: { kind: 'rounds', value: 3 }, effects: { kind: 'sequence', etapes: [{ kind: 'effet', effet: { type: 'ops', on: 'caster', ops: [{ op: 'zone', shape: 'wall', lengthMeters: 2, onCross: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'wounds', amount: { bonusOf: 'force-mentale' }, ignoreTB: false, ignoreAP: false }, { op: 'condition', id: { id: 'en-flammes' } }] } } }] } }] } } as unknown as Sort;
/** Brasier du Domaine du Feu : ses occupants brûlent au Round. */
const BRASIER_DU_FEU = { ...SORT, id: 'brasier-du-feu-de-test', label: 'Brasier du Feu de test', duration: { kind: 'rounds', value: 3 }, effects: { kind: 'sequence', etapes: [{ kind: 'effet', effet: { type: 'ops', on: 'caster', ops: [{ op: 'zone', shape: 'disc', perRound: surLOccupant({ op: 'wounds', amount: { dice: { n: 1, sides: 10, plus: 6 } }, ignoreTB: false, ignoreAP: true }, { op: 'condition', id: { id: 'en-flammes' } }) }] } }] } } as unknown as Sort;
const LIVRE = livreDe(catalogueDuBanc());
const CAT = catalogueDeTest({
  ...LIVRE,
  'traits.json': [...(LIVRE['traits.json'] ?? []), ...LIVRE_DU_SOUFFLE['traits.json']!, IMMUNITE] as never,
  'maneuvers.json': [...(LIVRE['maneuvers.json'] ?? []), ...LIVRE_DU_SOUFFLE['maneuvers.json']!],
  'damage-types.json': [...(LIVRE['damage-types.json'] ?? []), FLAMBOYANCE] as never,
  'breath-types.json': [...(LIVRE['breath-types.json'] ?? []), ...LIVRE_DU_SOUFFLE['breath-types.json']!],
  'spells.json': [...(LIVRE['spells.json'] ?? []), PROJECTILE_DU_FEU, MUR_DU_FEU, BRASIER_DU_FEU] as never,
});

let banc: Banc;
const ouvrir = () => { banc = ouvrirLeBanc({ catalogue: CAT }); };

/** Les Immunités de test aux Types `types`. */
const immunites = (...types: string[]) => types.map((arg) => ({ id: IMMUNITE.id, arg }));

function setup() {
  const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 });
  banc.setState({ party: [hero] });
  banc.getState().lancerLaScene(testScene());
  banc.getState().lancerLeCombat('enc-mutants');
  banc.getState().fenetreValider('debutDuRound');
  banc.abandonner();
  const b = banc.getState().battle!;
  const H = b.combatants.find((c) => c.kind === 'heros')!;
  const enemies = b.combatants.filter((c) => c.kind === 'ennemi');
  enemies.slice(1).forEach((e) => (e.dead = true));
  const E = enemies[0];
  H.pos = { x: 10, y: 10 };
  E.pos = { x: 11, y: 10 };
  E.wounds = blessuresDeBase(40, 40, E);
  E.armour = { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 };
  E.characteristics.agilite = 1;
  E.skills = E.skills.filter((s) => s.id !== 'esquive');
  const turn = b.order.indexOf(H.id);
  banc.setState({ battle: { ...b, turn, movementUsed: 0, acted: false } });
  return { H, E };
}

const vivant = (id: string): Combatant => banc.getState().battle!.combatants.find((c) => c.id === id)!;

/** Le héros souffle sur `E` comme à la hotbar : arme l'attaque, clique, l'étape `manoeuvre` jouée par le kit. */
function souffler(H: Combatant, E: Combatant) {
  H.traits = [{ id: TRAIT_DU_SOUFFLE, value: 10, arg: TYPES_DE_SOUFFLE.poison }];
  H.characteristics['capacite-de-tir'] = 90;
  poserLElan(H, 3);
  banc.getState().armerLAttaque(SOUFFLE_DE_FIXTURE);
  cliquerSurLeCombattant(banc.getState, E.id);
  avanceEtapeCascade(banc.getState);
}

function finDeRound() {
  const battle = banc.getState().battle!;
  const sink: CombatHookCtx['sink'] = (entree, c) => { const vivante = banc.getState().battle!; vivante.log = prolonger(banc.getState(), vivante.log, [ev('information', entree, c?.id)]); };
  const ctx: CombatHookCtx = { get: banc.getState, set: banc.setState, battle, sink };
  runCombatHooks('onRoundEnd', ctx);
}

const lance: CastResult = { cast: true, roll: 21, target: 70, sl: drFixe(2), isCritical: false, isFumble: false };

/** Le Projectile `spell` par le chemin du jeu (`applyCast` en Projectile), ses étapes de dé jouées. */
function projeter(H: Combatant, E: Combatant, spell: Sort): string[] {
  applyCast(banc.getState, banc.setState, PASSE, H, [E], spell, evaluateMissile(H, E, spell, lance), true);
  return draineEtLit(banc.getState, texteRedige);
}

describe('Immunité (Type) — Dégâts typés ignorés (LDB 85 l.174)', () => {
  beforeEach(ouvrir);

  it('Souffle (Poison) sur une Immunité (Poison) : ni Dégâts ni Empoisonné', () => {
    banc.getState().ensemencerLeTirage(2);
    const { H, E } = setup();
    E.traits = immunites('poison');
    const avant = E.wounds.current;
    souffler(H, E);
    expect(vivant(E.id).wounds.current).toBe(avant);
    expect(hasCondition(vivant(E.id), COND.empoisonne)).toBe(false);
  });

  it('Souffle (Poison) sur une Immunité (Feu) : Dégâts et Empoisonné', () => {
    banc.getState().ensemencerLeTirage(2);
    const { H, E } = setup();
    E.traits = immunites('feu');
    const avant = E.wounds.current;
    souffler(H, E);
    expect(vivant(E.id).wounds.current).toBeLessThan(avant);
    expect(hasCondition(vivant(E.id), COND.empoisonne)).toBe(true);
  });

  it('En flammes sur une Immunité (Feu) : aucune Blessure en fin de Round (VDM 10 l.153)', () => {
    banc.getState().ensemencerLeTirage(2);
    const { E } = setup();
    E.traits = immunites('feu');
    poserLEtat(E, 'en-flammes', 2, catalogueDuProcessus(), { auteur: null });
    const avant = E.wounds.current;
    finDeRound();
    expect(vivant(E.id).wounds.current).toBe(avant);
  });

  it('En flammes sans Immunité (Feu) : les Blessures de fin de Round tombent', () => {
    banc.getState().ensemencerLeTirage(2);
    const { E } = setup();
    E.traits = immunites('poison');
    poserLEtat(E, 'en-flammes', 2, catalogueDuProcessus(), { auteur: null });
    const avant = E.wounds.current;
    finDeRound();
    draineCascade(banc.getState);
    expect(vivant(E.id).wounds.current).toBeLessThan(avant);
  });
});

describe('Immunité (Froid) — le bestiaire et les Sorts livrés (EERC 077 l.17 ; LDB 85 l.174, l.324)', () => {
  beforeEach(ouvrir);
  const livre = <E>(e: E | undefined): E => { if (!e) throw new Error('entrée absente'); return e; };

  it.each(['engelure', 'mistral-de-la-stratosphere'])('%s n’ôte rien au mourngul, et blesse qui n’a que l’Immunité (Feu)', (id) => {
    const perdues = (traits: Combatant['traits']): number => {
      banc.getState().ensemencerLeTirage(2);
      const { H, E } = setup();
      E.traits = traits;
      const avant = E.wounds.current;
      applyCast(banc.getState, banc.setState, PASSE, H, [E], livre(entreeDe('spells', id, catalogueDuBanc())), lance, false);
      draineCascade(banc.getState);
      return avant - vivant(E.id).wounds.current;
    };
    expect(perdues([...livre(entreeDe('creatures', 'mourngul', catalogueDuBanc())).traits].filter((x) => x.id === 'immunite') as Combatant['traits'])).toBe(0);
    ouvrir();
    expect(perdues([{ id: 'immunite', arg: 'feu' }])).toBeGreaterThan(0);
  });

  it('Force du givre accorde l’Immunité (Froid) (PDTC 35 l.41)', () => {
    const { H } = setup();
    applyCast(banc.getState, banc.setState, PASSE, H, [H], livre(entreeDe('spells', 'force-du-givre', catalogueDuBanc())), lance, false);
    draineCascade(banc.getState);
    expect(immunityTypes(vivant(H.id).traits, catalogueDuBanc())).toEqual(['froid']);
  });

  it('le Souffle (Froid) porte le Type que cette Immunité ignore', () => {
    expect(entreeDe('breathTypes', 'froid', catalogueDuBanc())?.typeDeDegats).toEqual({ id: 'froid' });
  });
});

describe('Immunité (Magie flamboyante) — Domaine du Feu (ZI 08 l.28)', () => {
  beforeEach(ouvrir);

  const projectileDuFeu = PROJECTILE_DU_FEU;

  it('le Projectile du Domaine du Feu n’inflige rien à l’Immunité au Type du Domaine', () => {
    const { H, E } = setup();
    E.traits = immunites('feu', FLAMBOYANCE.id);
    const avant = E.wounds.current;
    projeter(H, E, projectileDuFeu);
    expect(vivant(E.id).wounds.current).toBe(avant);
    expect(hasCondition(vivant(E.id), COND.enFlammes)).toBe(false);
  });

  it('Immunité (Feu) seule ne couvre pas le Domaine du Feu : le Projectile blesse', () => {
    const { H, E } = setup();
    E.traits = immunites('feu');
    const avant = E.wounds.current;
    projeter(H, E, projectileDuFeu);
    expect(vivant(E.id).wounds.current).toBeLessThan(avant);
  });
});

/** La zone que pose le Sort `s` (son op `zone`, lanceur, copiée comme `placeZoneFromOp`), sur `tiles`,
 *  sourcée comme `placeSpellZone` la source, au Domaine du Sort. */
function zoneDuSort(s: Sort, tiles: Pt[]): BattleZone {
  const op = structuredClone(spellOps(s.effects, 'caster').find((o) => o.op === 'zone')); // #2097
  if (op?.op !== 'zone') throw new Error(`${s.id} : pas d'op zone`);
  return { label: s.label, tiles, duration: { scale: 'rounds', left: 3 }, onCross: op.onCross, perRound: op.perRound, source: { kind: 'sort', id: s.id }, domainId: structuredClone(s.domainId), casterId: 'lanceur' };
}

/** La zone `z` dont le Test `test` garde la traversée. */
const gardee = (test: FlowTest, z: BattleZone): BattleZone => ({ ...z, onCross: { kind: 'test', test, reussite: EMPTY_FLOW, echec: z.onCross ?? EMPTY_FLOW } });

/** Le combattant `id` sur `pos`, porteur de `traits`. */
const creature = (id: string, pos: Pt, traits: Combatant['traits']): Combatant => combattantDeTest({ id, kind: 'ennemi', pos, traits, wounds: blessuresDeBase(20) });
const immuniseAuDomaine = (pos: Pt) => creature('immunise', pos, immunites('feu', FLAMBOYANCE.id));
const exposeAuDomaine = (pos: Pt) => creature('expose', pos, immunites('poison'));

/** Les zones lisent le catalogue qu'on leur passe, hors de toute partie branchée. */
describe('Immunité (Magie flamboyante) — zones persistantes du Domaine du Feu (ZI 08 l.28)', () => {
  const lanceur = () => { const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'L', seed: 1 }); h.characteristics['force-mentale'] = 90; return h; };

  it('Mur du Feu traversé : l’Immunité au Type du Domaine ne subit rien, l’autre brûle', () => {
    const mur = [zoneDuSort(MUR_DU_FEU, [{ x: 1, y: 0 }])];
    const immunise = immuniseAuDomaine({ x: 0, y: 0 });
    const expose = exposeAuDomaine({ x: 0, y: 0 });
    const avant = { immunise: immunise.wounds.current, expose: expose.wounds.current };
    expect(traverserLesZones(mur, immunise, [{ x: 1, y: 0 }], lanceur, makeRNG(1), CAT))
      .toEqual([{ sorte: 'sansObjet', nom: nomDe(immunise), raison: { motif: 'immuniteAuxSorts', sort: MUR_DU_FEU.id } }]);
    traverserLesZones(mur, expose, [{ x: 1, y: 0 }], lanceur, makeRNG(1), CAT);
    expect(immunise.wounds.current).toBe(avant.immunise);
    expect(hasCondition(immunise, COND.enFlammes)).toBe(false);
    expect(expose.wounds.current).toBeLessThan(avant.expose);
    expect(hasCondition(expose, COND.enFlammes)).toBe(true);
  });

  it('Brasier du Feu, occupants au Round : l’Immunité au Type du Domaine ne subit rien, l’autre brûle', () => {
    const feux = [zoneDuSort(BRASIER_DU_FEU, [{ x: 1, y: 0 }, { x: 2, y: 0 }])];
    const immunise = immuniseAuDomaine({ x: 1, y: 0 });
    const expose = exposeAuDomaine({ x: 2, y: 0 });
    const avant = { immunise: immunise.wounds.current, expose: expose.wounds.current };
    const lignes = passerUnRoundDansLesZones(feux, [immunise, expose], makeRNG(1), CAT);
    expect(lignes.filter((l) => l.combatant === immunise)).toEqual([]);
    expect(immunise.wounds.current).toBe(avant.immunise);
    expect(hasCondition(immunise, COND.enFlammes)).toBe(false);
    expect(expose.wounds.current).toBeLessThan(avant.expose);
    expect(hasCondition(expose, COND.enFlammes)).toBe(true);
  });

  it('zone à Test de traversée posée par un Sort du Feu : l’Immunité au Type du Domaine ne la teste pas et ne subit rien', () => {
    ouvrir();
    const { E } = setup();
    E.traits = immunites('feu', FLAMBOYANCE.id);
    const case_ = { x: 12, y: 10 };
    banc.getState().battle!.zones = [gardee({ characteristic: 'agilite', difficulty: 'difficile', label: MUR_DU_FEU.label }, zoneDuSort(MUR_DU_FEU, [case_]))];
    const avant = E.wounds.current;
    applyZoneCrossings(banc.getState, banc.setState, vivant(E.id), vivant(E.id).pos!, [case_]);
    draineCascade(banc.getState);
    expect(vivant(E.id).wounds.current).toBe(avant);
    expect(hasCondition(vivant(E.id), COND.enFlammes)).toBe(false);
  });

  it('témoin du Test de traversée : sans l’Immunité, l’échec au Test applique la traversée', () => {
    ouvrir();
    const { E } = setup();
    E.traits = immunites('poison');
    const case_ = { x: 12, y: 10 };
    banc.getState().battle!.zones = [gardee({ characteristic: 'agilite', difficulty: 'difficile', label: MUR_DU_FEU.label }, zoneDuSort(MUR_DU_FEU, [case_]))];
    applyZoneCrossings(banc.getState, banc.setState, vivant(E.id), vivant(E.id).pos!, [case_]);
    draineCascade(banc.getState);
    expect(hasCondition(vivant(E.id), COND.enFlammes)).toBe(true);
  });
});
