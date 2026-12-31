/**
 * Immunité (Type) : « Tous les Dégâts de ce *Type*, y compris les Dégâts Critiques, sont ignorés. » —
 * LDB 85 l.174. Le Type se lit à la source : Type de Souffle (porte `has … what:'immunity'`), `typeDeDegats` d'un
 * État (`degatsDeLEtatIgnores`). Immunité (Magie flamboyante) : Domaine du Feu, `immuneToSpellDomain`, lu
 * aussi par les zones persistantes (`zoneSansEffetSur`). ZI 35 l.27 ; VDM 61 l.25 ; VDM 80 l.16.
 * Classe de coups (`coups`) : `immuniteAuCoup` ; Blessures critiques (`critiques`) : `immuniseAuxCritiques`. EERC 030 l.17.
 */
import { desDe } from '../engine/dice.testkit';
import { sourceDeLaGraine } from './rollSeam';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { poserLElan } from '../engine/elan';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { nomDe } from '../engine/nom';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { runCombatHooks, type CombatHookCtx } from './combatHooks';
import { applyAttackResult } from './combat/toucheDuCoup';
import { applyCast } from './combat/resolutionDuSort';
import { applyCoupCritiqueSec } from './combat/critiquesDuCoup';
import { applyOups } from './combat/oups';
import { checkBattleOver } from './combat/finDeCombat';
import { instantaneAvantLeCoup } from './combat/critique';
import { openAttackCascade } from './combat/attaque';
import { crochetsDeBlessure } from './combat/perteHorsCoup';
import { applyOps } from '../engine/ops';
import { immuniseAuxCritiques } from '../engine/immunites';
import type { EntreeDuJournal } from '../engine/journal';
import { effectiveArmourAt, poserLesBlessures } from '../engine/characteristics';
import { fenetreDAttaque } from './fenetreDAttaque';
import { heroFaceAUnEnnemi } from './combatDeTest.testkit';
import { spawnEnemy } from './monde/spawn';
import { type SpawnExtras } from './monde/variantesDuProfil';
import { composerLeJeu } from '../hote/catalogue';
import { zonesDeLEcran } from '../hote/ecran/ensemble';
import { fenetreADessiner } from '../hote/gestes';
import { projeter as projection } from '../hote/projection';
import { coupSansJet, resolveMelee } from '../engine/toucheResolue';
import { type AttackResult } from '../engine/modeDeCombat';
import { appliquerAtoutOptionnel } from '../engine/atoutsOptionnels';
import { choisirApparenceDObjet } from '../engine/items/apparence';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { weaponFromItem } from '../engine/items/lots';
import { weaponWithAmmo } from '../engine/items/munitions';
import { deSelonLaPlage } from '../engine/dice.testkit';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { schema as schemaTypesDeDegats } from '../data/schemas/defs/combat/damage-types';
import { findTrappingById } from '../data';
import { applyZoneCrossings } from './combatPlacement';
import { type BattleZone } from './monde/zones';
import type { Pt } from './monde/path';
import { draineCascade, avanceEtapeCascade, draineEtLit } from './cascade.testkit';
import { ev, prolonger } from './combatLog';
import { createHero } from '../engine/character';
import { hasCondition } from '../engine/conditions';
import { isOutOfAction, poserLEtat } from '../engine/poseDesEtats';
import { catalogueDuBanc, SANS_DEROUTE } from './banc.testkit';
import { LIVRE_DU_SOUFFLE, SOUFFLE_DE_FIXTURE, TRAIT_DU_SOUFFLE, TYPES_DE_SOUFFLE } from './betesDeFixture.testkit';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { immunityTypes } from '../engine/traits/dispatch';
import { entreeDe, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { testScene } from '../scenes/scene.testkit';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { evaluateMissile } from '../engine/testDeMagie';
import { type CastResult } from '../engine/magic';
import { EMPTY_FLOW, spellOps, type FlowTest } from '../engine/flowCore';
import { makeRNG } from '../engine/dice';
import { LOCALISATIONS_DE_COUP, type Combatant, type Weapon } from '../engine/types';
import { cliquerSurLeCombattant } from './combatOrParty.testkit';
import { drFixe } from '../engine/tests.testkit';
import { texteRedige } from '../hote/journal.testkit';
import { PASSE } from './laissezPasser.testkit';
import {
  surLOccupant,
  passerUnRoundDansLesZones,
  traverserLesZones,
} from './monde/zones.testkit';
import { attaqueEnCours } from './combat/attaqueEnCours';
import { idDeLAttaque, lancerLAttaque } from './attaque.testkit';
import { poserLInventaire } from '../engine/items/pose';
import { fixtureText } from '../i18n/fixtureText';
import { COND } from '../engine/etatsNommes';
import { rederivePassiveAttack, resolveMeleePassive } from '../engine/attaqueSansOpposition';

type Sort = EntreeDuDataset<'spells'>;
const SOURCE = { book: 'livre-de-test', page: 1 };
/** Immunité de test : la capacité de l'Immunité (Type), le Type en argument. */
const IMMUNITE = { id: 'immunite-de-test', type: 'traits', label: 'Immunité de test', desc: 'Texte.', source: SOURCE, specsSource: 'damageTypes', capabilities: { damageImmunityByArg: true } };
/** Un Type de test rattaché au Domaine du Feu, comme la Magie flamboyante. ZI 35 l.27 */
const FLAMBOYANCE = { id: 'flamboyance-de-test', type: 'damage-types', label: 'Flamboyance de test', source: SOURCE, domain: { id: 'feu' } };
const SORT = { type: 'spells', ecole: 'Magie des Arcanes', subType: 'Feu', cn: 6, range: { kind: 'distance', value: { charOf: 'force-mentale' }, unite: 'm' }, target: { kind: 'special', texte: 'Spécial' }, desc: 'Texte.', source: SOURCE, domain: { id: 'feu' }, famille: 'arcane' } as const;
/** Projectile magique du Domaine du Feu : Dégâts +4, En flammes. */
const PROJECTILE_DU_FEU = { ...SORT, id: 'projectile-du-feu-de-test', label: 'Projectile du Feu de test', duration: { kind: 'instant' }, missile: true, damage: 4, effects: { kind: 'sequence', etapes: [{ kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id: 'en-flammes' } }] } }] } } as unknown as Sort;
/** Mur du Domaine du Feu : sa traversée blesse et enflamme. */
const MUR_DU_FEU = { ...SORT, id: 'mur-du-feu-de-test', label: 'Mur du Feu de test', duration: { kind: 'rounds', value: 3 }, effects: { kind: 'sequence', etapes: [{ kind: 'effet', effet: { type: 'ops', on: 'caster', ops: [{ op: 'zone', shape: 'wall', longueurM: 2, onCross: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'wounds', amount: { bonusOf: 'force-mentale' }, ignoreTB: false, ignoreAP: false }, { op: 'condition', id: { id: 'en-flammes' } }] } } }] } }] } } as unknown as Sort;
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
  const H = b.combatants.find((c) => c.camp === 'groupe')!;
  const enemies = b.combatants.filter((c) => c.camp === 'ennemis');
  enemies.slice(1).forEach((e) => (e.dead = true));
  const E = enemies[0];
  H.pos = { x: 10, y: 10 };
  E.pos = { x: 11, y: 10 };
  poserLesBlessures(E, blessuresDeBase(40, 40, E));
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

  it('En flammes sur une Immunité (Feu) : aucune Blessure en fin de Round (VDM 61 l.25)', () => {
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

describe('Immunité (Magie flamboyante) — Domaine du Feu (ZI 35 l.27)', () => {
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
  return { label: s.label, tiles, duration: { scale: 'rounds', left: 3 }, onCross: op.onCross, perRound: op.perRound, source: { kind: 'sort', id: s.id }, domain: structuredClone(s.domain), casterId: 'lanceur' };
}

/** La zone `z` dont le Test `test` garde la traversée. */
const gardee = (test: FlowTest, z: BattleZone): BattleZone => ({ ...z, onCross: { kind: 'test', test, reussite: EMPTY_FLOW, echec: z.onCross ?? EMPTY_FLOW } });

/** Le combattant `id` sur `pos`, porteur de `traits`. */
const creature = (id: string, pos: Pt, traits: Combatant['traits']): Combatant => combattantDeTest({ id, camp: 'ennemis', pos, traits, wounds: blessuresDeBase(20) });
const immuniseAuDomaine = (pos: Pt) => creature('immunise', pos, immunites('feu', FLAMBOYANCE.id));
const exposeAuDomaine = (pos: Pt) => creature('expose', pos, immunites('poison'));

/** Les zones lisent le catalogue qu'on leur passe, hors de toute partie branchée. */
describe('Immunité (Magie flamboyante) — zones persistantes du Domaine du Feu (ZI 35 l.27)', () => {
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

const COEURS = ['4e', '5e'] as const;
type Coeur = (typeof COEURS)[number];
const jeu = (coeur: Coeur, regles: Record<string, string | number | boolean> = {}) => composerLeJeu({ coeur, regles });
type CatalogueDeCoup = ReturnType<typeof jeu>;

const carcasse = (cat: CatalogueDeCoup, id = 'c', quoi = 'carcasse-de-vache'): Combatant =>
  spawnEnemy({ presetCreature: entreeDe('creatures', quoi, cat)!, presetId: quoi }, id, { x: 11, y: 10 }, sourceDeLaGraine, undefined, cat);
const attaquant = () => combattantDeTest({ id: 'a', label: 'A', camp: 'groupe', pos: { x: 10, y: 10 } });
const objet = (id: string, cat: CatalogueDeCoup, forme?: string) => {
  const o = itemFromTrappingById(id, idsDeTest, undefined, undefined, cat)!;
  if (forme) expect(choisirApparenceDObjet(o, forme, findTrappingById, cat)).toBe(true);
  return o;
};
const arme = (id: string, cat: CatalogueDeCoup, forme?: string): Weapon => weaponFromItem(objet(id, cat, forme), 'main', undefined, undefined, cat);
const chargee = (tireur: string, munition: string, cat: CatalogueDeCoup): Weapon => weaponWithAmmo(arme(tireur, cat), objet(munition, cat), cat);
/** Le corps de la fenêtre dessinée. */
const corpsDeLaFenetre = (): string => {
  const etat = banc.getState();
  const p = projection(etat, 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 });
  return JSON.stringify(zonesDeLEcran(etat, p, fenetreADessiner(etat), null, null, [])['fenetre.corps']);
};
const JET = { roll: 21, target: 90, success: true, sl: 6, isDouble: false } as never;
/** Le coup de `w` sur `cible`, jet réussi de 21, par la couture du jeu. */
const coup = (w: Weapon, cible: Combatant, cat: CatalogueDeCoup): AttackResult =>
  rederivePassiveAttack(attaquant(), cible, w, JET, w.type === 'distance' ? 'distance' : 'melee', { catalogue: cat, deFace: false }, 'corps');

describe.each(COEURS)('Immunité à une classe de coups, %s (EERC 030 l.17 ; LDB 85 l.174 ; CRB 115 l.142)', (coeur) => {
  /** L'Arme simple de forme `forme`, de la fenêtre d'attaque au journal. */
  function jouer(forme: string) {
    const cat = jeu(coeur);
    banc = ouvrirLeBanc({ catalogue: cat });
    const { H, E } = heroFaceAUnEnnemi(banc, testScene());
    const vache = { ...carcasse(cat, E.id), pos: { ...E.pos! } };
    const b = banc.getState().battle!;
    banc.setState({ battle: { ...b, combatants: b.combatants.map((c) => (c.id === E.id ? vache : c)) } });
    const simple = objet('arme-simple', cat, forme);
    poserLInventaire(H, [simple]);
    H.loadouts = [{ id: 'l', main: simple.uid }] as never;
    H.activeLoadoutId = 'l';
    recomputeLoadout(H, cat);
    H.characteristics['capacite-de-combat'] = 95;
    openAttackCascade(banc.getState, banc.setState, { attackerId: H.id, targetId: E.id, location: null, result: null }, fixtureText('Attaque'), 'action/attaquer');
    const avant = { alerte: fenetreDAttaque(banc.getState())!.sansEffet, ecran: corpsDeLaFenetre(), pb: vache.wounds.current };
    lancerLAttaque(banc.getState());
    for (let i = 0; i < 40 && !attaqueEnCours(banc.getState())!.result!.hit; i++) banc.getState().jetImposerLeResultat('cascade', 21, idDeLAttaque(banc.getState()));
    const res = attaqueEnCours(banc.getState())!.result!;
    const apresLeJet = fenetreDAttaque(banc.getState())!.sansEffet;
    banc.getState().jetValider('cascade');
    const lignes = draineEtLit(banc.getState, texteRedige);
    return { avant, res, apresLeJet, perdus: avant.pb - vivant(E.id).wounds.current, lignes };
  }

  it('en forme de masse, l’Arme simple n’ôte rien à la carcasse de vache ; la fenêtre et le journal nomment le Type, l’Avantage va à l’attaquant', () => {
    const { avant, res, apresLeJet, perdus, lignes } = jouer('masse');
    expect(avant.alerte).toBe('Sans effet : Immunité (Armes contondantes).');
    expect(avant.ecran).toContain('Sans effet : Immunité (Armes contondantes).');
    expect(apresLeJet).toBeNull();
    expect(res).toMatchObject({ hit: true, advantageTo: 'attaquant', woundsLost: 0, sansPrise: 'immunite', issue: { genre: 'touche', immunite: 'armes-contondantes' } });
    expect(perdus).toBe(0);
    expect(lignes.filter((l) => l.includes('mais le coup est sans effet : Immunité (Armes contondantes).'))).not.toEqual([]);
  });

  it('en forme d’épée, la même Arme simple la blesse, sans alerte', () => {
    const { avant, res, perdus, lignes } = jouer('epee');
    expect(avant.alerte).toBeNull();
    expect(avant.ecran).not.toContain('Sans effet');
    expect(res.sansPrise).toBeUndefined();
    expect(perdus).toBeGreaterThan(0);
    expect(lignes.join()).not.toContain('sans effet');
  });

  it('la hache d’armes : rien avec Assommante choisie, des Blessures avec Taille, choisie ou par défaut (AA 48 l.59-67)', () => {
    const cat = jeu(coeur);
    const hache = arme('hache-d-armes', cat);
    const type = (w: Weapon) => { const r = coup(w, carcasse(cat), cat); return [r.issue.genre === 'touche' ? r.issue.immunite : r.issue.genre, r.woundsLost! > 0]; };
    expect(type(appliquerAtoutOptionnel(hache, 'assommante', cat))).toEqual(['armes-contondantes', false]);
    expect(type(appliquerAtoutOptionnel(hache, 'taille', cat))).toEqual([undefined, true]);
    expect(type(hache)).toEqual([undefined, true]);
  });

  it('la lance, la flèche, le bâton pointu et la balle n’ôtent rien (LDB 62 l.246, l.248)', () => {
    const cat = jeu(coeur, coeur === '4e' ? { 'combat-aa-armement': true } : {});
    const types = [arme('lance', cat), chargee('arc', 'fleche', cat), chargee('arc', 'baton-pointu', cat), chargee('pistolet', 'balle-et-poudre', cat)]
      .map((w) => coup(w, carcasse(cat), cat)).map((r) => [r.issue.genre === 'touche' ? r.issue.immunite : r.issue.genre, r.woundsLost]);
    expect(types[0]).toEqual(['empaleuse', 0]);
    expect(types[1][1]).toBe(0);
    expect(types[2]).toEqual(['fleches-carreaux', 0]);
    expect(types[3]).toEqual(['empaleuse', 0]);
  });

  it('la même lance blesse une créature sans cette Immunité', () => {
    const cat = jeu(coeur);
    expect(coup(arme('lance', cat), combattantDeTest({ id: 'b', camp: 'ennemis' }), cat)).toMatchObject({ hit: true, issue: { genre: 'touche' } });
    expect(coup(arme('lance', cat), combattantDeTest({ id: 'b', camp: 'ennemis' }), cat).woundsLost).toBeGreaterThan(0);
  });

  it('une aire Empaleuse épargne les carcasses, le dit, et blesse leur voisin (LDB 62 l.252 ; CRB 086 l.212)', () => {
    const cat = jeu(coeur);
    banc = ouvrirLeBanc({ catalogue: cat });
    const { H, E } = heroFaceAUnEnnemi(banc, testScene());
    const [visee, prise] = [carcasse(cat, 'visee'), carcasse(cat, 'prise', 'carcasse-de-porc')];
    visee.pos = { x: 14, y: 10 };
    prise.pos = { x: 14, y: 11 };
    E.pos = { x: 15, y: 10 };
    poserLesBlessures(E, blessuresDeBase(60, 60, E));
    H.engagedWith = [];
    const b = banc.getState().battle!;
    banc.setState({ battle: { ...b, combatants: [H, E, visee, prise], order: [H.id, E.id, 'visee', 'prise'], turn: 0 } });
    const canon = arme('canon-ratling', cat);
    const ratling: Weapon = { ...canon, qualities: [...canon.qualities.filter((q) => q.id !== 'a-explosion'), { id: 'a-explosion', value: 8 }] };
    const res = rederivePassiveAttack(H, visee, ratling, JET, 'distance', { catalogue: cat, deFace: false }, 'corps');
    const avant = [visee, prise, E].map((c) => c.wounds.current);
    applyAttackResult(banc.getState, banc.setState, H, visee, ratling, res, { suite: { passe: PASSE } });
    const lignes = draineEtLit(banc.getState, texteRedige);
    const perdus = ['visee', 'prise', E.id].map((id, i) => avant[i] - vivant(id).wounds.current);
    expect(perdus.slice(0, 2)).toEqual([0, 0]);
    expect(perdus[2]).toBeGreaterThan(0);
    for (const c of [visee, prise]) expect(lignes.filter((l) => l.includes(`touche ${nomDe(c)}`) && l.includes('Immunité (Empaleuse)'))).toHaveLength(1);
  });

  it('une touche sans jet n’ôte rien et nomme le Type (LDB 14 l.30, l.34)', () => {
    const cat = jeu(coeur);
    const { entree, blessures } = coupSansJet(arme('arme-simple', cat, 'masse'), attaquant(), carcasse(cat), 'corps', 12, { roll: 31, critical: false }, cat);
    expect(blessures).toBe(0);
    expect(entree).toMatchObject({ sansPrise: 'immunite', issue: { immunite: 'armes-contondantes' } });
  });

  it('les trois carcasses portent les trois Immunités', () => {
    for (const quoi of ['carcasse-de-vache', 'carcasse-de-mouton', 'carcasse-de-porc'])
      expect(immunityTypes(carcasse(jeu(coeur), 'c', quoi).traits, jeu(coeur)), quoi).toEqual(expect.arrayContaining(['armes-contondantes', 'empaleuse', 'fleches-carreaux']));
  });
});

describe('Immunité à une classe de coups : retenue et mise à mort d’office', () => {
  it.each([['crb', '5e', {}], ['aa', '4e', { 'combat-aa-blessures': 'aa' }]] as const)('la lance retenue, régime %s, n’ôte rien à la carcasse (CRB 038 l.57-59 ; AA 45 l.37, l.39)', (_regime, coeur, regles) => {
    const cat = jeu(coeur, regles);
    const res = resolveMeleePassive(attaquant(), carcasse(cat), arme('lance', cat), JET, { catalogue: cat }, 'corps', [], undefined, true);
    expect(res).toMatchObject({ retenu: true, woundsLost: 0, sansPrise: 'immunite', issue: { immunite: 'empaleuse' } });
  });

  it('sur une carcasse Inconsciente, la masse ne tue pas d’office, l’épée si (LDB 16 l.113)', () => {
    const cat = jeu('4e', { 'combat-cible-inconsciente': 'mort-auto' });
    const tue = (forme: string) => {
      const cible = carcasse(cat);
      poserLEtat(cible, COND.inconscient, 1, cat, { auteur: null });
      const res = resolveMelee(attaquant(), cible, arme('arme-simple', cat, forme), desDe(deSelonLaPlage((min, max) => (max === 100 ? 21 : min))), {}, cat);
      return [res.hit, !!res.autoKill];
    };
    expect(tue('masse')).toEqual([true, false]);
    expect(tue('epee')).toEqual([true, true]);
  });

  it('une classe de coups sans critère est refusée au chargement', () => {
    const type = { id: 'vide', type: 'damage-types', label: 'Vide', source: SOURCE, coups: {} };
    const r = parserSousCatalogue(schemaTypesDeDegats, [type], catalogueDuProcessus());
    expect(r.success ? [] : r.error.issues.map((i) => i.path.join('.'))).toContain('0.coups');
  });
});

/** Une victime au contact du héros, telle que le jeu la fait naître, à `pb` Blessures sur 60. */
const ouvrirSur = (coeur: Coeur, quoi: string, { pb = 60, regles = {}, gabarits, traits = [] }: { pb?: number; regles?: Record<string, string | boolean>; gabarits?: SpawnExtras['gabarits']; traits?: { id: string; arg?: string; value?: number; matiere?: string }[] } = {}) => {
  const cat = jeu(coeur, { ...SANS_DEROUTE, 'combat-mort-subite': 'off', 'combat-deviation-critique': false, ...regles });
  banc = ouvrirLeBanc({ catalogue: cat });
  const { H, E } = heroFaceAUnEnnemi(banc, testScene());
  const v = spawnEnemy({ presetCreature: entreeDe('creatures', quoi, cat)!, presetId: quoi, gabarits }, E.id, { ...E.pos! }, sourceDeLaGraine, undefined, cat);
  v.traits = [...(v.traits ?? []), ...traits] as never;
  poserLesBlessures(v, blessuresDeBase(60, pb, v));
  const b = banc.getState().battle!;
  banc.setState({ battle: { ...b, combatants: b.combatants.map((c) => (c.id === E.id ? v : c)) } });
  return { cat, H, v };
};
const CRITIQUES = { id: 'immunite', arg: 'critiques' };
const DOUBLE = { roll: 44, target: 90, success: true, sl: 6, isDouble: true } as never;
/** L'Arme simple en épée : ni Empaleuse, ni Assommante. */
const epeeSimple = (cat: CatalogueDeCoup) => arme('arme-simple', cat, 'epee');
/** Le double réussi à l'épée, par la couture du jeu, la cascade jouée. */
function doubleALEpee({ cat, H, v }: ReturnType<typeof ouvrirSur>, jet = DOUBLE) {
  const res = rederivePassiveAttack(H, v, epeeSimple(cat), jet, 'melee', { catalogue: cat });
  const lieu = res.location;
  applyAttackResult(banc.getState, banc.setState, H, v, epeeSimple(cat), res, { suite: { passe: PASSE } });
  draineCascade(banc.getState);
  return { res, lieu, apres: vivant(v.id) };
}
const ecartees = (entrees: readonly EntreeDuJournal[]) => entrees.filter((e) => e.sorte === 'sansObjet' && 'motif' in e.raison && e.raison.motif === 'critiqueEcartee' && e.raison.cause === 'immunite');
const auJournal = () => banc.getState().battle!.log.map((l) => l.entree);
const DARD = { id: 'dard-test', label: 'Dard', ecole: 'sort', subType: null, famille: 'arcane', cn: 0, range: null, target: 1, duration: null, desc: '', source: SOURCE, missile: true, damage: 8 } as never;
/** Le Projectile magique `DARD` sur la cible, en Incantation Critique ou non. */
function dard({ cat, H, v }: ReturnType<typeof ouvrirSur>, critique: boolean) {
  const jet: CastResult = { cast: true, roll: 44, target: 60, sl: drFixe(2), isCritical: critique, isFumble: false };
  applyCast(banc.getState, banc.setState, PASSE, H, [v], DARD, evaluateMissile(H, v, DARD, jet, undefined, undefined, cat), true, critique ? 'critique' : undefined);
  draineCascade(banc.getState);
  return vivant(v.id);
}

describe.each(COEURS)('Immunité aux Critiques, %s (EERC 030 l.17 ; LDB 85 l.174 ; CRB 115 l.142)', (coeur) => {
  it('le double à l’épée ôte ses Blessures à la carcasse au dé inversé, sans Blessure critique, et le journal le dit', () => {
    const { res, lieu, apres } = doubleALEpee(ouvrirSur(coeur, 'carcasse-de-vache'));
    expect(res.critical).toBe(true);
    expect(res.critLocation).toBeUndefined();
    expect(res.location).toBe(lieu);
    expect(apres.wounds.current).toBe(60 - res.woundsLost!);
    expect(apres.wounds.current).toBeLessThan(60);
    expect(apres.criticalWounds ?? 0).toBe(0);
    expect(apres.traumas ?? []).toEqual([]);
    expect(ecartees(auJournal())).toHaveLength(1);
    expect(auJournal().map((e) => texteRedige(e)).join()).toContain('est immunisé aux Critiques : la Blessure critique est écartée.');
  });

  it('le même coup donne à un orc sa Blessure critique', () => {
    const { apres } = doubleALEpee(ouvrirSur(coeur, 'orc'));
    expect(apres.criticalWounds).toBe(1);
    expect(ecartees(auJournal())).toEqual([]);
  });

  it('le dépassement ne tire aucun tableau, et une ligne le dit (LDB 13 l.161 ; CRB 038 l.9)', () => {
    const { res, apres } = doubleALEpee(ouvrirSur(coeur, 'orc', { pb: 1, traits: [CRITIQUES] }), JET);
    expect(res.woundsLost!).toBeGreaterThan(1);
    expect(apres.criticalWounds ?? 0).toBe(0);
    expect(apres.critEntriesSuffered ?? []).toEqual([]);
    expect(ecartees(auJournal())).toHaveLength(1);
    expect([apres.wounds.current, !!apres.dead, hasCondition(apres, COND.aTerre)]).toEqual([0, false, coeur === '4e']);
  });

  it('sous la Mort subite, le dépassement met hors de combat le figurant immunisé (LDB 18 l.44, l.46 ; CRB 038 l.96-98)', () => {
    const { apres } = doubleALEpee(ouvrirSur(coeur, 'orc', { pb: 1, traits: [CRITIQUES], regles: { 'combat-mort-subite': 'tous' } }), JET);
    expect(hasCondition(apres, COND.inconscient)).toBe(true);
  });

  it.each([[[CRITIQUES], 0, 1], [[], 1, 0]])('op « Blessure critique » (%j) : %i subie, %i écartée au journal (CRB 037 l.45)', (traits, subies, lignes) => {
    const { cat, v } = ouvrirSur(coeur, 'orc', { traits });
    applyOps(v, [{ op: 'blessureCritique', lieu: 'jambe' }], { idNeuf: idsDeTest, auteurId: null, catalogue: cat, ...crochetsDeBlessure(banc.getState, banc.setState) });
    draineCascade(banc.getState);
    expect(vivant(v.id).criticalWounds ?? 0).toBe(subies);
    expect(ecartees(auJournal())).toHaveLength(lignes);
  });

  it.each([[[CRITIQUES], 0, 1], [[], 1, 0]])('Incantation Critique d’un Projectile (%j) : %i subie, %i écartée (LDB 46 l.28)', (traits, subies, lignes) => {
    const apres = dard(ouvrirSur(coeur, 'orc', { traits }), true);
    expect(apres.wounds.current).toBeLessThan(60);
    expect(apres.criticalWounds ?? 0).toBe(subies);
    expect(ecartees(auJournal())).toHaveLength(lignes);
  });

  it.each([[[CRITIQUES], 0, 0, 1], [[], 1, 1, 0]])('Maladresse qui blesse son porteur (%j) : %i Blessure critique, %i séquelle, %i écartée (LDB 14 l.29)', (traits, subies, sequelles, lignes) => {
    const { cat, v } = ouvrirSur(coeur, 'orc', { traits });
    applyOups(banc.getState, banc.setState, v, epeeSimple(cat), { id: 'vous-vous-tordez-la-cheville-dechirure-musculaire-mineure-compte-comme-blessure-critique', roll: 65, kind: 'trauma', label: 'x' } as never);
    draineCascade(banc.getState);
    expect([vivant(v.id).criticalWounds ?? 0, vivant(v.id).traumas?.length ?? 0]).toEqual([subies, sequelles]);
    expect(ecartees(auJournal())).toHaveLength(lignes);
  });

  it('Amorphe et les trois carcasses y sont immunisés (EDO 82 l.57)', () => {
    const cat = jeu(coeur);
    expect(immuniseAuxCritiques({ traits: [{ id: 'amorphe' }] }, cat)).toBe(true);
    expect(immuniseAuxCritiques({ traits: [{ id: 'immunite', arg: 'poison' }] }, cat)).toBe(false);
    for (const quoi of ['carcasse-de-vache', 'carcasse-de-mouton', 'carcasse-de-porc']) expect(immuniseAuxCritiques(carcasse(cat, 'c', quoi), cat), quoi).toBe(true);
  });

  /** Ce que devient la statue à 1 Blessure sous une perte de chaque source. */
  const SOURCES = {
    arme: (o: ReturnType<typeof ouvrirSur>) => { doubleALEpee(o, JET); },
    sort: (o: ReturnType<typeof ouvrirSur>) => { dard(o, false); },
    op: (o: ReturnType<typeof ouvrirSur>) => {
      applyOps(o.v, [{ op: 'wounds', amount: 5, ignoreTB: true, ignoreAP: true }], { idNeuf: idsDeTest, auteurId: null, catalogue: o.cat, ...crochetsDeBlessure(banc.getState, banc.setState) });
      checkBattleOver(banc.getState, banc.setState);
    },
  } as const;
  it.each(Object.keys(SOURCES) as (keyof typeof SOURCES)[])('une statue à 0 Blessure par %s : détruite en 5e, À Terre en 4e (CRB 115 l.362 ; LDB 18 l.15)', (source) => {
    const o = ouvrirSur(coeur, 'orc', { pb: 1, gabarits: [{ id: 'statue-animee-en-metal' }] });
    SOURCES[source](o);
    const apres = vivant(o.v.id);
    expect(apres.wounds.current).toBe(0);
    expect([!!apres.dead, apres.deces?.genre, isOutOfAction(apres, o.cat)]).toEqual(coeur === '5e' ? [true, 'dissolution', true] : [false, undefined, false]);
    if (coeur === '4e') expect(hasCondition(apres, COND.aTerre)).toBe(true);
    expect(auJournal().filter((e) => e.sorte === 'fait' && e.fait.genre === 'mort')).toHaveLength(coeur === '5e' ? 1 : 0);
  });

  it.each(Object.keys(SOURCES) as (keyof typeof SOURCES)[])('un démon à 0 Blessure par %s quitte le jeu aussitôt (LDB 85 l.98 ; CRB 115 l.88)', (source) => {
    const o = ouvrirSur(coeur, 'orc', { pb: 1, traits: [{ id: 'demoniaque', value: 11 }, CRITIQUES] });
    SOURCES[source](o);
    const apres = vivant(o.v.id);
    expect([apres.wounds.current, !!apres.dead, apres.deces?.genre, isOutOfAction(apres, o.cat)]).toEqual([0, true, 'bannissement', true]);
  });
});

describe('Immunité aux Critiques : Déviation Critique, règle du cœur 4e (LDB 63 l.30)', () => {
  it.each([[true, 0], [false, 1]])('Coup Critique « sec » en armure 3 de métal, statue immunisée %s : %i PA sacrifié (LDB 63 l.30)', (immunisee, perdus) => {
    const o = ouvrirSur('4e', 'orc', { ...(immunisee ? { gabarits: [{ id: 'statue-animee-en-metal' }] } : { traits: [{ id: 'armure', value: 3, matiere: 'metal' }] }), regles: { 'combat-deviation-critique': true } });
    const pa = () => LOCALISATIONS_DE_COUP.reduce((n, l) => n + effectiveArmourAt(vivant(o.v.id), l, o.cat), 0);
    const avant = pa();
    const log: EntreeDuJournal[] = [];
    applyCoupCritiqueSec(banc.getState, banc.setState, o.v, 44, 'double', { attackerId: o.H.id }, log, o.H, instantaneAvantLeCoup(o.v));
    draineCascade(banc.getState);
    expect(avant - pa()).toBe(perdus);
    expect(vivant(o.v.id).criticalWounds ?? 0).toBe(0);
    expect(ecartees(log)).toHaveLength(immunisee ? 1 : 0);
  });
});
