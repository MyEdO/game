/**
 * La table des modificateurs d'attaque sous le cœur `5e` (#6163), jouée par la couture de production (`attackEnv` →
 * `attackModifiers` → `composeAttack` → jet) : chaque rangée de la table du CRB que posent les règles chiffrées compte
 * au DR du Test d'attaque, jamais à sa valeur ni à la défense. CRB 036 l.151, l.157-171, l.179 ; CRB 086 l.126 ;
 * CRB 115 l.206-216 ; CRB 116 l.3-19 ; CRB 021 l.63.
 */
import { describe, it, expect } from 'vitest';
import { attackEnv, maybeOpenDefense, openAttackCascade, previewDefense } from './combatFlow';
import { seedBattleRng } from './battleRng';
import type { BattleState } from './etat';
import type { Get } from './flowTypes';
import type { Scene } from './monde/scene';
import { catalogueDuBanc, catalogueDuJeu5e, ouvrirLeBanc, type Banc } from './banc.testkit';
import { MELEE, combatReduit, heroDuDuel, ouvrirLeDuel, reluDans } from './combatDeTest.testkit';
import { COUR, courDeFerme } from '../scenes/fixtures/plans.testkit';
import { offresDeLActif } from './actionRegistry';
import { codexLookupById } from './codex/registry';
import { testScene } from '../scenes/test-fixture';
import { attackModifiers, composeAttack, defenseModifiers, defenseTargetMods, frozenDifficulty, hydrateAttackTR, resolveRanged } from '../engine/combat';
import { lectureDeLAttaqueFigee } from './jetsEnVue';
import { rangeesEnVigueur, refDeRegle } from '../engine/reglesChiffrees';
import { setEngaged } from '../engine/engagement';
import { COND } from '../engine/conditions';
import { desEnSuite } from '../engine/dice.testkit';
import { elanFixe } from '../engine/elan.testkit';
import { blessuresSurLeProfil, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import { t } from '../i18n';
import type { SizeCategory } from '../engine/size';
import type { Combatant, HitLocation, LigneDeModificateur, ModificateursDuTest, Weapon } from '../engine/types';
import type { RegleChiffree } from '../engine/ruleRefs';
import { buildActorView } from '../engine/actorView';
import { evalCondition, type ActorView, type Condition, type TriggeredEffect } from '../engine/flowCore';

const CAT_5E = catalogueDuJeu5e();
const CAT_4E = catalogueDuBanc();
const objet = (cat: Catalogue) => (id: string | null | undefined) => entreeDe('trappings', id, cat);

const ARC: Weapon = { label: 'Arc', type: 'distance', damage: { plusBF: false, flat: 8 }, range: 100, qualities: [], uid: 'arc' } as Weapon;
const EPEE: Weapon = { label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [], uid: 'epee', hand: 'main', hands: 1 } as Weapon;

const mk = (id: string, x: number, over: Partial<Combatant> = {}): Combatant =>
  (blessuresSurLeProfil({ id, name: id, label: id, kind: 'ennemi', size: 'moyenne', pos: { x, y: 5 }, conditions: [], talents: [], liveTraits: [], skills: [], weapons: [], movement: 4, loaded: true, advantage: elanFixe(0),
     characteristics: { 'capacite-de-combat': 40, 'capacite-de-tir': 40, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
     wounds: blessuresDeBase(12), armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 }, ...over })) as unknown as Combatant;
const scene = (over: Partial<Scene> = {}): Scene =>
  ({ id: 's', name: 's', dimensions: { w: 60, h: 20 }, ambiance: 'exterieur', metresPerTile: 2,
     layers: [{ z: 0, tiles: new Array(60 * 20).fill('herbe') }], entities: [], dialogues: [], triggers: [], encounters: [], ...over }) as unknown as Scene;

/** L'attaque de `a` sur `c` à l'arme `w`, de l'environnement de la scène au Test : ses modificateurs rangés par colonne. */
function attaque(a: Combatant, c: Combatant, w: Weapon, o: { cat?: Catalogue; scene?: Scene; location?: HitLocation; autres?: Combatant[] } = {}): ModificateursDuTest {
  const cat = o.cat ?? CAT_5E;
  const get = (() => ({ scene: o.scene ?? scene(), battle: { combatants: [a, c, ...(o.autres ?? [])], movementUsed: 0 }, facing: {}, gameTime: 12 * 60, catalogue: cat })) as unknown as Get;
  const { env } = attackEnv(get, a, c, w, { tirImmobile: true });
  const distanceTiles = Math.abs(c.pos!.x - a.pos!.x);
  return w.type === 'distance'
    ? attackModifiers(a, c, w, { kind: 'distance', location: o.location, distanceTiles, env, metresPerTile: 2, resolveTrapping: objet(cat) }, cat)
    : attackModifiers(a, c, w, { kind: 'melee', location: o.location, env }, cat);
}
/** Le DR de la ligne de la règle `id` au Test, `undefined` sans elle. */
const drDe = (m: ModificateursDuTest, id: RegleChiffree): number | undefined => m.modsDR.find((l) => l.ref?.id === id)?.dr;
const deLaTable = (l: LigneDeModificateur): boolean => l.ref?.category === 'regles';

describe('la table des modificateurs d’attaque au tir, au cœur 5e (CRB 036 l.157-161)', () => {
  it('la portée compte au DR, et la valeur du Test ne porte aucune ligne de la table (CRB 036 l.158 ; CRB 024 l.58-75)', () => {
    const tireur = mk('t', 5);
    const aDistance = (cases: number) => attaque(tireur, mk('c', 5 + cases), ARC);
    expect(drDe(aDistance(10), 'portee-d-une-arme'), 'Courte').toBe(1);
    expect(drDe(aDistance(40), 'portee-d-une-arme'), 'Moyenne : aucune ligne').toBeUndefined();
    expect(drDe(aDistance(80), 'portee-d-une-arme'), 'Longue').toBe(-1);
    expect(drDe(aDistance(140), 'portee-d-une-arme'), 'Extrême').toBe(-2);
    expect(aDistance(80).mods.filter(deLaTable)).toEqual([]);
  });

  it('Point Blank : 4 m absolus, quelle que soit la Portée de l’arme (CRB 036 l.158 ; CRB 086 l.126)', () => {
    const tireur = mk('t', 5);
    expect(drDe(attaque(tireur, mk('c', 7), ARC), 'portee-d-une-arme'), '4 m').toBe(2);
    expect(drDe(attaque(tireur, mk('c', 8), ARC), 'portee-d-une-arme'), '6 m : Courte').toBe(1);
    expect(drDe(attaque(tireur, mk('c', 8), ARC, { cat: CAT_4E }), 'portee-d-une-arme'), 'témoin 4e : le dixième de la Portée').toBeUndefined();
  });

  it('viser, la localisation visée et le tir en mouvement (CRB 036 l.160, l.161, l.179)', () => {
    const tireur = mk('t', 5, { aiming: true });
    const m = attaque(tireur, mk('c', 25), ARC, { location: 'tete' });
    expect([drDe(m, 'viser'), drDe(m, 'viser-une-localisation')]).toEqual([1, -2]);
    const enMarche = mk('h', 5, { kind: 'heros' });
    const get = (() => ({ scene: scene(), battle: { combatants: [enMarche, mk('c', 25)], movementUsed: 2 }, facing: {}, gameTime: 12 * 60, catalogue: CAT_5E })) as unknown as Get;
    expect(attackEnv(get, enMarche, mk('c', 25), ARC).env.find((l) => l.ref?.id === 'tir-en-mouvement')).toMatchObject({ dr: -1 });
  });

  it('la Taille de la cible : plus grande +1, Monstrueuse +2, plus petite −1, au cran du CRB (CRB 036 l.157 ; CRB 115 l.206-216)', () => {
    const taille = (cible: SizeCategory, tireur: SizeCategory = 'moyenne') =>
      drDe(attaque(mk('t', 5, { size: tireur }), mk('c', 25, { size: cible }), ARC), 'taille-cible-au-tir');
    expect(taille('grande')).toBe(1);
    expect(taille('monstrueuse')).toBe(2);
    expect(taille('monstrueuse', 'enorme'), 'Monstrueuse, absolue').toBe(2);
    expect(taille('tresPetite')).toBe(-1);
    expect(taille('moyenne', 'petite'), 'un Halfling tire sur un Humain : même cran').toBeUndefined();
    expect(taille('petite'), 'un Humain tire sur un Halfling : même cran').toBeUndefined();
  });

  it('le couvert de la scène : une seule ligne, −1, au tir seulement ; À terre n’est pas un couvert (CRB 036 l.159)', () => {
    const sousBois = scene({ layers: [{ z: 0, tiles: new Array(60 * 20).fill('herbe').map((t, i) => (i === 5 * 60 + 15 ? 'bois' : t)) }] } as Partial<Scene>);
    expect(attaque(mk('t', 5), mk('c', 25), ARC, { scene: sousBois }).modsDR.filter((l) => l.ref?.id === 'cible-sous-couverture')).toEqual([
      expect.objectContaining({ dr: -1, ref: refDeRegle('cible-sous-couverture') }),
    ]);
    const aTerre = mk('c', 25, { conditions: [{ id: COND.aTerre, value: 1 }] });
    expect(drDe(attaque(mk('t', 5), aTerre, ARC), 'cible-sous-couverture'), 'À terre sans couvert').toBeUndefined();
    const banc: Banc = ouvrirLeBanc({ catalogue: CAT_5E });
    const { H, E, poser } = ouvrirLeDuel(banc, { scene: courDeFerme(banc.getState().catalogue), party: [heroDuDuel()] }, COUR.rencontre);
    poser(H, COUR.dedans);
    poser(E, COUR.dehors);
    expect(attackEnv(banc.getState, E, H, MELEE).env.filter((l) => l.ref?.id === 'cible-sous-couverture'), 'le muret en mêlée').toEqual([]);
  });

  it('la pluie et le vent −2 ; le blizzard refuse le tir et n’ôte rien à la mêlée ; l’obscurité du LDB n’y joue pas (CRB 036 l.160 ; CRB 024 l.31 ; EDOC 08 l.127)', () => {
    expect(drDe(attaque(mk('t', 5), mk('c', 25), ARC, { scene: scene({ weather: { id: 'pluie' } }) }), 'tir-sous-la-pluie')).toBe(-2);
    expect(drDe(attaque(mk('t', 5), mk('c', 25), ARC, { scene: scene({ weather: { id: 'pluie-diluvienne' } }) }), 'tir-sous-la-pluie-diluvienne')).toBe(-2);
    expect(attaque(mk('t', 5), mk('c', 6), EPEE, { scene: scene({ weather: { id: 'blizzard' } }) }).modsDR, 'mêlée sous le blizzard').toEqual([]);
    const blizzard = (() => ({ scene: scene({ weather: { id: 'blizzard' } }), battle: { combatants: [mk('t', 5), mk('c', 25)], movementUsed: 0 }, facing: {}, gameTime: 12 * 60, catalogue: CAT_5E })) as unknown as Get;
    expect(attackEnv(blizzard, mk('t', 5), mk('c', 25), ARC).blocked, 'tir sous le blizzard').toBe(true);
    const nuit = (() => ({ scene: scene(), battle: { combatants: [mk('t', 5), mk('c', 25)], movementUsed: 0 }, facing: {}, gameTime: 23 * 60, catalogue: CAT_5E })) as unknown as Get;
    expect(attackEnv(nuit, mk('t', 5), mk('c', 25), ARC).env).toEqual([]);
  });

  it('témoin 4e : « Météo : Pluie » précède le couvert et l’obscurité (LDB 14 l.75 ; EDOC 08 l.76, l.82)', () => {
    const sousBois = scene({ weather: { id: 'pluie' }, layers: [{ z: 0, tiles: new Array(60 * 20).fill('herbe').map((t, i) => (i === 5 * 60 + 15 ? 'bois' : t)) }] } as Partial<Scene>);
    const nuit = (sc: Scene) => (() => ({ scene: sc, battle: { combatants: [mk('t', 5), mk('c', 25)], movementUsed: 0 }, facing: {}, gameTime: 23 * 60, catalogue: CAT_4E })) as unknown as Get;
    expect(attackEnv(nuit(sousBois), mk('t', 5), mk('c', 25), ARC, { tirImmobile: true }).env.map((l) => [l.ref?.id, l.label])).toEqual([
      ['tir-sous-la-pluie', 'Météo : Pluie'],
      ['cible-sous-couverture', expect.any(String)],
      ['cible-dissimulee', expect.any(String)],
    ]);
    expect(attackEnv(nuit(scene({ weather: { id: 'pluie-diluvienne' } })), mk('t', 5), mk('c', 25), ARC, { tirImmobile: true }).env[0]?.label).toBe('Météo : Pluie diluvienne');
  });

  it('les lignes de DR font le jet : la cible du d100 ne bouge pas, son DR en reçoit la somme (CRB 024 l.58-75)', () => {
    const jet = (cases: number) => resolveRanged(objet(CAT_5E), mk('t', 5), mk('c', 5 + cases), ARC, desEnSuite([24, 50], { boucle: true }), cases, undefined, undefined, undefined, 2, false, undefined, 24, CAT_5E).attackerDetail!;
    const [courte, moyenne] = [jet(10), jet(40)];
    expect(courte.modsDR, 'le jet porte la composition de l’attaque').toEqual(composeAttack(attaque(mk('t', 5), mk('c', 15), ARC), CAT_5E).modsDR);
    expect(courte.modsDR?.map((l) => l.dr)).toEqual([1]);
    expect(courte.roll === moyenne.roll && courte.base === moyenne.base && courte.modifier === moyenne.modifier).toBe(true);
    expect(courte.sl - moyenne.sl).toBe(1);
  });

  it('le DR fait la réussite : au tir passif, « échec −1 DR » manque et « réussite +2 DR » touche ; l’attaque figée se lit pareil (CRB 024 l.58-75 ; CRB 036 l.158, l.160)', () => {
    const tir = (tireur: Combatant, cases: number, d: number) =>
      resolveRanged(objet(CAT_5E), tireur, mk('c', 5 + cases), ARC, desEnSuite([d, 50], { boucle: true }), cases, undefined, undefined, undefined, 2, false, undefined, d, CAT_5E);
    const longue = tir(mk('t', 5), 80, 40);
    expect([longue.attackerDetail?.success, longue.attackerDetail?.sl, longue.hit], 'Longue, 40 sur 40').toEqual([false, -1, false]);
    const viseeCourte = tir(mk('t', 5, { aiming: true }), 10, 45);
    expect([viseeCourte.attackerDetail?.success, viseeCourte.attackerDetail?.sl, viseeCourte.hit], 'visée à Courte, 45 sur 40').toEqual([true, 2, true]);
    const ad = viseeCourte.attackerDetail!;
    const { jet } = lectureDeLAttaqueFigee({ atk: hydrateAttackTR(ad, CAT_5E), atkCompo: frozenDifficulty(ad) }, CAT_5E);
    expect([jet.success, jet.sl], 'attaque figée').toEqual([true, 2]);
  });
});

describe('la table des modificateurs d’attaque en mêlée, au cœur 5e (CRB 036 l.167-171)', () => {
  it('main secondaire −2, en hauteur +1, défenseur en hauteur −1', () => {
    expect(drDe(attaque(mk('a', 5), mk('c', 6), { ...EPEE, hand: 'secondaire' }), 'main-secondaire')).toBe(-2);
    const enHaut = { pos: { x: 5, y: 5, h: 3 } };
    expect(drDe(attaque(mk('a', 5, enHaut), mk('c', 6), EPEE), 'cible-en-contrebas'), 'en hauteur').toBe(1);
    expect(drDe(attaque(mk('a', 5), mk('c', 6, { pos: { x: 6, y: 5, h: 3 } }), EPEE), 'cible-en-contrebas'), 'défenseur en hauteur').toBe(-1);
  });

  it('le surnombre +1 (CRB 036 l.167)', () => {
    const cible = mk('c', 6, { kind: 'heros' });
    const [a, b] = [mk('a', 5, { engagedWith: ['c'] }), mk('b', 7, { engagedWith: ['c'] })];
    cible.engagedWith = ['a', 'b'];
    expect(drDe(attaque(a, cible, EPEE, { autres: [b] }), 'superiorite-numerique')).toBe(1);
  });

  it('la défense ne reçoit aucune ligne de la table (CRB 036 l.151)', () => {
    const defenseur = mk('c', 6, { weapons: [{ ...EPEE, hand: 'secondaire' }] });
    const parade = defenseModifiers(defenseur, 'parade', [], { ...EPEE, hand: 'secondaire' }, CAT_5E);
    expect([...parade.mods, ...parade.modsDR].filter(deLaTable)).toEqual([]);
    expect(defenseModifiers(defenseur, 'parade', [], { ...EPEE, hand: 'secondaire' }, CAT_4E).mods.filter(deLaTable).map((l) => l.ref?.id), 'témoin 4e').toEqual(['main-secondaire']);
  });

  it('l’aperçu de la Défense montre les lignes de DR que sa résolution compte (CRB 024 l.58-75)', () => {
    const defenseur = mk('c', 6, { weapons: [EPEE], activeEffects: [{ label: 'Effet du témoin', testModChar: 'capacite-de-combat', testModDR: -1 }] as never });
    const apercu = previewDefense(defenseur, { mode: 'parade', parryWeapon: EPEE, vsWeapon: EPEE }, CAT_5E);
    expect(apercu.modsDR?.map((l) => [l.label, l.dr])).toEqual([['Effet du témoin', -1]]);
    expect(apercu.modsDR).toEqual(defenseTargetMods(defenseur, 'parade', [], EPEE, EPEE, CAT_5E).modsDR);
  });

  it('Beat Blade : un Halfling bat la lame d’un Humain, même cran de Taille (CRB 021 l.63 ; CRB 115 l.206-216)', () => {
    const banc: Banc = ouvrirLeBanc({ catalogue: CAT_5E });
    const { H: [H], E: [E] } = combatReduit(banc, testScene(), [heroDuDuel()], 1);
    setEngaged(reluDans(banc.getState, H), reluDans(banc.getState, E));
    const h = reluDans(banc.getState, H);
    h.talents = [...(h.talents ?? []), { talentId: 'battement', times: 1 }];
    h.size = 'petite';
    reluDans(banc.getState, E).size = 'moyenne';
    const s = banc.getState();
    const offre = offresDeLActif({ scene: s.scene, active: h, battle: s.battle!, netMode: s.net.mode, gameTime: s.gameTime, state: s }).find((o) => o.actionId === 'battement-de-lame');
    expect(offre?.gate.ok).toBe(true);
  });
});

describe('les rangées en vigueur au cœur 5e (CRB 116 l.3-19)', () => {
  const enVigueur = (id: RegleChiffree) => rangeesEnVigueur(entreeDe('regles', id, CAT_5E)!, CAT_5E);

  it('une fiche du LDB sans variante n’a aucune rangée, au moteur comme au Codex', () => {
    expect(enVigueur('tir-dans-un-combat-au-corps-a-corps')).toEqual([]);
    const fiche = codexLookupById('regles', 'tir-dans-un-combat-au-corps-a-corps', BIBLIOTHEQUE, CAT_5E);
    expect(fiche?.id).toBe('tir-dans-un-combat-au-corps-a-corps');
    expect(fiche!.sections ?? []).toEqual([]);
  });

  it('une fiche de supplément se lit au DR par l’Appendice I (CRB 116 l.17-19)', () => {
    expect(enVigueur('equipe-incomplete-machine-de-guerre').map((r) => [r.id, r.echelle, r.mod])).toEqual([['equipe-incomplete', 'dr', -2]]);
    const m = attaque(mk('t', 5), mk('c', 25), { ...ARC, crewTeamIncomplete: true });
    expect(drDe(m, 'equipe-incomplete-machine-de-guerre')).toBe(-2);
  });

  it('le Codex montre les rangées en vigueur', () => {
    const rangees = (cat: Catalogue) => codexLookupById('regles', 'viser', BIBLIOTHEQUE, cat)?.sections?.[0]?.rows;
    expect(rangees(CAT_5E)).toEqual([{ t: 'kv', k: enVigueur('viser')[0].rangee.label, v: t('difficulty.montantDR', { mod: '+1' }) }]);
    expect(rangees(CAT_4E)?.[0]).not.toEqual(rangees(CAT_5E)?.[0]);
    const sansRangee = (cat: Catalogue) => codexLookupById('regles', 'cible-dissimulee', BIBLIOTHEQUE, cat)?.sections?.length ?? 0;
    expect([sansRangee(CAT_4E), sansRangee(CAT_5E)], 'la variante du CRB retire la rangée de l’obscurité').toEqual([1, 0]);
  });
});

describe('la Taille de deux acteurs se compare au cran du cœur (CRB 115 l.206-216 ; LDB 85 l.342-354)', () => {
  /** La Condition du `si` du premier effet de l'entrée, telle que le catalogue `cat` la résout. */
  const conditionDe = (entree: { effects?: TriggeredEffect[] } | undefined): Condition => {
    const flow = entree?.effects?.[0]?.flow;
    if (flow?.kind !== 'si') throw new Error('effet sans « si »');
    return flow.condition;
  };
  const vue = (c: Combatant, cat: Catalogue): ActorView => buildActorView(c, cat)!;
  const humain = mk('humain', 5);
  const halfelin = mk('halfelin', 6, { size: 'petite' });

  it('Tueur : un humain qui charge un halfelin n’est pas plus grand sous 5e, il l’est à l’échelle du 4e', () => {
    const tueur = conditionDe(entreeDe('talents', 'tueur', CAT_5E));
    const plusGrand = (cat: Catalogue) => evalCondition(tueur, { flags: {}, gameTime: 0, target: vue(humain, cat), caster: vue(halfelin, cat) });
    expect([plusGrand(CAT_5E), plusGrand(CAT_4E)]).toEqual([false, true]);
  });

  it('Attaque caudale qui blesse : un halfelin n’est pas plus petit qu’un humain sous 5e, il l’est sous 4e', () => {
    const plusPetite = (cat: Catalogue) =>
      evalCondition(conditionDe(entreeDe('maneuvers', 'caudale', cat)), { flags: {}, gameTime: 0, woundsDealt: 1, target: vue(halfelin, cat), caster: vue(humain, cat) });
    expect([plusPetite(CAT_5E), plusPetite(CAT_4E)]).toEqual([false, true]);
  });
});

describe('un jet de combat repris par la Chance compte son DR une fois (CRB 024 l.58-75 ; LDB 17 l.24)', () => {
  const EFFET_DR = (dr: number) => [{ label: 'Effet du témoin', testModChar: 'capacite-de-combat', testModDR: dr }] as never;
  /** Deux combattants engagés au contact sous le cœur 5e, sans jet joué. */
  function contact(seed: number, a: Combatant, d: Combatant): Banc {
    const banc = ouvrirLeBanc({ catalogue: CAT_5E });
    seedBattleRng(seed);
    a.engagedWith = [d.id];
    d.engagedWith = [a.id];
    const battle = {
      combatants: [a, d], order: [a.id, d.id], baseOrder: [a.id, d.id], turn: 0, round: 1, action: null, selectedSpellId: null,
      reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
    } as unknown as BattleState;
    banc.setState({ battle, mode: 'battle', scene: testScene(), pendingDefense: null, pendingAttack: null, pendingCascade: null });
    return banc;
  }
  const combattant = (id: string, kind: 'heros' | 'ennemi', x: number, over: Partial<Combatant> = {}) =>
    mk(id, x, { kind, pos: { x, y: 10 }, weapons: [EPEE], fortune: 3, ...over });

  it('la défense qui dépense +1 DR : son DR de parade n’est pas recompté', () => {
    const banc = contact(4, combattant('e', 'ennemi', 7, { characteristics: { ...mk('x', 0).characteristics, 'capacite-de-combat': 95 } }), combattant('h', 'heros', 6, { activeEffects: EFFET_DR(-1) }));
    const [e, h] = banc.getState().battle!.combatants;
    expect(maybeOpenDefense(banc.getState, banc.setState, e, h, EPEE)).toBeTruthy();
    banc.getState().jetLancer('defense');
    const avant = banc.getState().pendingDefense!.result!.defenderDetail!;
    expect(avant.modsDR?.map((l) => l.dr)).toEqual([-1]);
    banc.getState().jetAjouterUnDR('defense');
    expect(banc.getState().pendingDefense!.result!.defenderDetail!.sl - avant.sl).toBe(1);
  });

  it('l’attaque qui dépense +1 DR : le DR de parade adverse n’est pas recompté', () => {
    const banc = contact(4, combattant('h', 'heros', 6), combattant('e', 'ennemi', 7, { activeEffects: EFFET_DR(-1) }));
    openAttackCascade(banc.getState, banc.setState, { attackerId: 'h', targetId: 'e', location: null, result: null, weaponUid: EPEE.uid }, 'Attaque', 'action/attaquer');
    banc.getState().jetLancer('attaque');
    const avant = banc.getState().pendingAttack!.result!.defenderDetail!;
    expect(avant.modsDR?.map((l) => l.dr)).toEqual([-1]);
    banc.getState().jetAjouterUnDR('attaque');
    expect(banc.getState().pendingAttack!.result!.defenderDetail!.sl).toBe(avant.sl);
  });
});
