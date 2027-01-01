/**
 * La table des modificateurs d'attaque sous le cœur `5e` (#6163), jouée par la couture de production (`attackEnv` →
 * `attackModifiers` → `composeAttack` → jet) : chaque rangée de la table du CRB que posent les règles chiffrées compte
 * au DR du Test d'attaque, jamais à sa valeur ni à la défense. CRB 036 l.151, l.157-171, l.179 ; CRB 086 l.126 ;
 * CRB 115 l.206-216 ; CRB 116 l.3-19 ; CRB 021 l.63.
 */
import { describe, it, expect } from 'vitest';
import { attackEnv } from './combat/environnement';
import { engagesDuTirDansLaMelee } from './combat/arme';
import { intoCrowdStanceBlock } from './combat/defense';
import { previewDefense } from './combat/apercu';
import { resolveAttack, tirAuHasard } from './combat/resolution';
import { battleRng, poserBattleRng } from './battleRng';
import { initialNet } from './etat';
import { type BattleState } from './etatDeBataille';
import type { JeuDuNoyau } from './machinerieDuNoyau';
import type { Get } from './flowTypes';
import type { Scene } from './monde/scene';
import { catalogueDuBanc, catalogueDuJeu5e, ouvrirLeBanc, type Banc } from './banc.testkit';
import { MELEE, combatReduit, heroDuDuel, ouvrirLeDuel, reluDans } from './combatDeTest.testkit';
import { COUR, courDeFerme } from '../scenes/fixtures/plans.testkit';
import { offresDeLActif } from './verbesDeLaBarre';
import { codexLookupById } from './codex/registry';
import { testScene } from '../scenes/scene.testkit';
import {
  attackModifiers,
  composeAttack,
  crowdMod,
  defenseModifiers,
  defenseTargetMods,
  frozenDifficulty,
  hydrateAttackTR,
} from '../engine/modificateursDAttaque';
import { resolveRanged } from '../engine/toucheResolue';
import { lectureDeLAttaqueFigee } from './jetsEnVue';
import { ligneDeRegle, rangeesEnVigueur, refDeRegle } from '../engine/reglesChiffrees';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { setEngaged } from '../engine/engagement';
import { desEnSuite } from '../engine/dice.testkit';
import { elanFixe } from '../engine/elan.testkit';
import { blessuresSurLeProfil, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { coeurDeLaPartie, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import { t } from '../i18n';
import type { SizeCategory } from '../engine/size';
import type { Combatant, HitLocation, LigneDeModificateur, ModificateursDuTest, Weapon } from '../engine/types';
import { estLigneDeDR } from '../engine/types';
import type { RegleChiffree } from '../engine/ruleRefs';
import { buildActorView } from '../engine/actorView';
import { tailleDuHeros } from '../engine/character';
import { evalCondition, type ActorView } from '../engine/conditionsDuFlux';
import { type Condition, type TriggeredEffect } from '../engine/flowCore';
import { d100 } from '../engine/dice';
import { jeterLeD100 } from './battleRng.testkit';
import type { CascadeRoll } from './pendings/cascade';
import { etapeTenue, prendreLaVoie } from './rompreLeContact.testkit';
import { COND } from '../engine/etatsNommes';

const CAT_5E = catalogueDuJeu5e();
const CAT_4E = catalogueDuBanc();
const objet = (cat: Catalogue) => (id: string | null | undefined) => entreeDe('trappings', id, cat);

/** La Taille d'un Halfling, celle de son Talent sous `cat`. LDB 10 l.935-939 ; CRB 115 l.212 */
const tailleDuHalfling = (cat: Catalogue): SizeCategory => tailleDuHeros([{ talentId: 'petit' }], undefined, cat);

const ARC: Weapon = { label: 'Arc', type: 'distance', damage: { plusBF: false, flat: 8 }, range: 100, qualities: [], uid: 'arc' } as Weapon;
const EPEE: Weapon = { label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [], uid: 'epee', hand: 'main', hands: 1 } as Weapon;

const mk = (id: string, x: number, over: Partial<Combatant> = {}): Combatant =>
  (blessuresSurLeProfil({ id, name: id, label: id, camp: 'ennemis', size: 'moyenne', pos: { x, y: 5 }, conditions: [], talents: [], liveTraits: [], skills: [], weapons: [], movement: 4, loaded: true, advantage: elanFixe(0),
     characteristics: { 'capacite-de-combat': 40, 'capacite-de-tir': 40, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
     wounds: blessuresDeBase(12), armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 }, ...over })) as unknown as Combatant;
const scene = (over: Partial<Scene> = {}): Scene =>
  ({ id: 's', name: 's', dimensions: { w: 60, h: 20 }, ambiance: 'exterieur', metresPerTile: 2,
     layers: [{ z: 0, tiles: new Array(60 * 20).fill('herbe') }], entities: [], dialogues: [], triggers: [], encounters: [], ...over }) as unknown as Scene;

/** L'attaque de `a` sur `c` à l'arme `w`, de l'environnement de la scène au Test : ses modificateurs rangés par colonne. */
function attaque(a: Combatant, c: Combatant, w: Weapon, o: { cat?: Catalogue; scene?: Scene; location?: HitLocation; autres?: Combatant[] } = {}): ModificateursDuTest {
  const cat = o.cat ?? CAT_5E;
  const get = (() => ({ suspendedCascades: [], scene: o.scene ?? scene(), battle: { combatants: [a, c, ...(o.autres ?? [])], movementUsed: 0 }, facing: {}, gameTime: 12 * 60, catalogue: cat })) as unknown as Get;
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
    const enMarche = mk('h', 5, { camp: 'groupe' });
    const get = (() => ({ suspendedCascades: [], scene: scene(), battle: { combatants: [enMarche, mk('c', 25)], order: ['h', 'c'], turn: 0, movementUsed: 2, movedPreAction: true }, facing: {}, gameTime: 12 * 60, catalogue: CAT_5E })) as unknown as Get;
    expect(attackEnv(get, enMarche, mk('c', 25), ARC).env.find((l) => l.ref?.id === 'tir-en-mouvement')).toMatchObject({ dr: -1 });
  });

  it('la Taille de la cible : plus grande +1, Monstrueuse +2, plus petite −1, au cran du CRB (CRB 036 l.157 ; CRB 115 l.206-216)', () => {
    const taille = (cible: SizeCategory, tireur: SizeCategory = 'moyenne') =>
      drDe(attaque(mk('t', 5, { size: tireur }), mk('c', 25, { size: cible }), ARC), 'taille-cible-au-tir');
    expect(taille('grande')).toBe(1);
    expect(taille('monstrueuse')).toBe(2);
    expect(taille('monstrueuse', 'enorme'), 'Monstrueuse, absolue').toBe(2);
    expect(taille('tresPetite')).toBe(-1);
    expect([taille('petite'), taille('moyenne', 'petite')], 'Small contre Average (CRB 105 l.73)').toEqual([-1, 1]);
    expect(taille('tresPetite', 'petite'), 'Très petite et Petite : Small toutes deux').toBeUndefined();
    const halfling = tailleDuHalfling(CAT_5E);
    expect([taille('moyenne', halfling), taille(halfling)], 'Halfling et Humain : même cran').toEqual([undefined, undefined]);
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

  it('la butte qui ne laisse voir que la tête de la cible : à couvert, −1 au 5e, −30 au 4e (CRB 036 l.159 ; LDB 14 l.86 ; #5844)', () => {
    const butte = (hauteur: number) => scene({ layers: [{ z: 0, tiles: new Array(60 * 20).fill('herbe'), height: new Array(60 * 20).fill(0).map((_, i) => (i === 5 * 60 + 24 ? hauteur : 0)) }] } as Partial<Scene>);
    const couvert = (catalogue: typeof CAT_5E, hauteur: number) => {
      const get = (() => ({ suspendedCascades: [], scene: butte(hauteur), battle: { combatants: [mk('t', 5), mk('c', 25)], movementUsed: 0 }, facing: {}, gameTime: 12 * 60, catalogue })) as unknown as Get;
      return attackEnv(get, mk('t', 5), mk('c', 25), ARC, { tirImmobile: true }).env.filter((l) => l.ref?.id === 'cible-sous-couverture');
    };
    expect(couvert(CAT_5E, 1.2)).toEqual([expect.objectContaining({ dr: -1 })]);
    expect(couvert(CAT_4E, 1.2)).toEqual([expect.objectContaining({ value: -30 })]);
    expect([couvert(CAT_5E, 0.5), couvert(CAT_4E, 0.5)]).toEqual([[], []]);
  });

  it('le plancher d’un balcon qui ne laisse voir que la tête du corps posé dessus : à couvert, −1 au 5e, −30 au 4e ; au bord, rien (CRB 036 l.159 ; LDB 14 l.86 ; #5844)', () => {
    /** Un balcon à 6 m, en couche 1, de la colonne 10 à la dernière ; le tireur est au sol, colonne 5. */
    const balcon = scene({ layers: [
      { z: 0, tiles: new Array(60 * 20).fill('herbe') },
      { z: 1, tiles: new Array(60 * 20).fill(0).map((_, i) => (i % 60 >= 10 ? 'plancher' : 'vide')), height: new Array(60 * 20).fill(6) },
    ] } as Partial<Scene>);
    const couvert = (catalogue: Catalogue, x: number) => {
      const tireur = mk('t', 5), cible = mk('c', x, { pos: { x, y: 5, z: 1 } });
      const get = (() => ({ suspendedCascades: [], scene: balcon, battle: { combatants: [tireur, cible], movementUsed: 0 }, facing: {}, gameTime: 12 * 60, catalogue })) as unknown as Get;
      return attackEnv(get, tireur, cible, ARC, { tirImmobile: true }).env.filter((l) => l.ref?.id === 'cible-sous-couverture');
    };
    expect(couvert(CAT_5E, 11)).toEqual([expect.objectContaining({ dr: -1 })]);
    expect(couvert(CAT_4E, 11)).toEqual([expect.objectContaining({ value: -30 })]);
    expect([couvert(CAT_5E, 10), couvert(CAT_4E, 10)]).toEqual([[], []]);
  });

  it('la pluie et le vent −2 ; le blizzard refuse le tir et n’ôte rien à la mêlée (CRB 036 l.160 ; EDOC 052 l.80)', () => {
    expect(drDe(attaque(mk('t', 5), mk('c', 16), ARC, { scene: scene({ meteo: { temps: { id: 'pluie' } } }) }), 'tir-sous-la-pluie')).toBe(-2);
    expect(drDe(attaque(mk('t', 5), mk('c', 7), ARC, { scene: scene({ meteo: { temps: { id: 'pluie-diluvienne' } } }) }), 'tir-sous-la-pluie-diluvienne')).toBe(-2);
    expect(attaque(mk('t', 5), mk('c', 6), EPEE, { scene: scene({ meteo: { temps: { id: 'blizzard' } } }) }).modsDR, 'mêlée sous le blizzard').toEqual([]);
    const blizzard = (() => ({ suspendedCascades: [], scene: scene({ meteo: { temps: { id: 'blizzard' } } }), battle: { combatants: [mk('t', 5), mk('c', 25)], movementUsed: 0 }, facing: {}, gameTime: 12 * 60, catalogue: CAT_5E })) as unknown as Get;
    expect(attackEnv(blizzard, mk('t', 5), mk('c', 25), ARC).blocked, 'tir sous le blizzard').toBe('temps');
  });

  it('témoin 4e, à portée de vue sous la pluie : « Météo : Pluie » précède le couvert et l’obscurité (LDB 14 l.75 ; EDOC 052 l.31, l.35)', () => {
    const sousBois = scene({ meteo: { temps: { id: 'pluie' } }, layers: [{ z: 0, tiles: new Array(60 * 20).fill('herbe').map((t, i) => (i === 5 * 60 + 15 ? 'bois' : t)) }] } as Partial<Scene>);
    const nuit = (sc: Scene, x: number) => (() => ({ suspendedCascades: [], scene: sc, battle: { combatants: [mk('t', 5), mk('c', x)], movementUsed: 0 }, facing: {}, gameTime: 23 * 60, catalogue: CAT_4E })) as unknown as Get;
    expect(attackEnv(nuit(sousBois, 16), mk('t', 5), mk('c', 16), ARC, { tirImmobile: true }).env.map((l) => [l.ref?.id, l.label])).toEqual([
      ['tir-sous-la-pluie', 'Météo : Pluie'],
      ['cible-sous-couverture', expect.any(String)],
      ['cible-dissimulee', expect.any(String)],
    ]);
    expect(attackEnv(nuit(scene({ meteo: { temps: { id: 'pluie-diluvienne' } } }), 7), mk('t', 5), mk('c', 7), ARC, { tirImmobile: true }).env[0]?.label).toBe('Météo : Pluie diluvienne');
  });

  it('les lignes de DR font le jet : la cible du d100 ne bouge pas, son DR en reçoit la somme (CRB 024 l.58-75)', () => {
    const jet = (cases: number) => resolveRanged(objet(CAT_5E), mk('t', 5), mk('c', 5 + cases), ARC, { attaque: 24, defense: d100(desEnSuite([24, 50], { boucle: true })) }, cases, undefined, undefined, undefined, 2, false, undefined, { deFace: false }, CAT_5E).attackerDetail!;
    const [courte, moyenne] = [jet(10), jet(40)];
    expect(courte.modsDR, 'le jet porte la composition de l’attaque').toEqual(composeAttack(attaque(mk('t', 5), mk('c', 15), ARC), CAT_5E).modsDR);
    expect(courte.modsDR?.map((l) => l.dr)).toEqual([1]);
    expect(courte.roll === moyenne.roll && courte.base === moyenne.base && courte.modifier === moyenne.modifier).toBe(true);
    expect(courte.sl - moyenne.sl).toBe(1);
  });

  it('le DR fait la réussite : au tir passif, « échec −1 DR » manque et « réussite +2 DR » touche ; l’attaque figée se lit pareil (CRB 024 l.58-75 ; CRB 036 l.158, l.160)', () => {
    const tir = (tireur: Combatant, cases: number, d: number) =>
      resolveRanged(objet(CAT_5E), tireur, mk('c', 5 + cases), ARC, { attaque: d, defense: d100(desEnSuite([d, 50], { boucle: true })) }, cases, undefined, undefined, undefined, 2, false, undefined, { deFace: false }, CAT_5E);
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
    const cible = mk('c', 6, { camp: 'groupe' });
    const [a, b] = [mk('a', 5, { engagedWith: ['c'] }), mk('b', 7, { engagedWith: ['c'] })];
    cible.engagedWith = ['a', 'b'];
    expect(drDe(attaque(a, cible, EPEE, { autres: [b] }), 'superiorite-numerique')).toBe(1);
  });

  it('la défense ne reçoit aucune ligne de la table hors la main secondaire (CRB 036 l.151 ; CRB 086 l.246 ; Q3)', () => {
    const secondaire = { ...EPEE, hand: 'secondaire' } as Weapon;
    const defenseur = mk('c', 6, { weapons: [EPEE, secondaire] });
    const lignes = (w: Weapon) => { const m = defenseModifiers(defenseur, 'parade', undefined, w, CAT_5E); return [...m.mods, ...m.modsDR].filter(deLaTable); };
    expect(lignes(EPEE), 'parade de la main principale').toEqual([]);
    const main = lignes(secondaire);
    expect(main.map((l) => [l.label, estLigneDeDR(l) ? l.dr : undefined]), 'parade de la main secondaire').toEqual([['Main secondaire', -2]]);
    expect(main.map((l) => l.ref?.id)).toEqual(['main-secondaire']);
    expect(defenseModifiers(defenseur, 'parade', undefined, secondaire, CAT_4E).mods.filter(deLaTable).map((l) => l.ref?.id), 'témoin 4e').toEqual(['main-secondaire']);
  });

  it('l’aperçu de la Défense montre les lignes de DR que sa résolution compte (CRB 024 l.58-75)', () => {
    const defenseur = mk('c', 6, { weapons: [EPEE], activeEffects: [{ label: 'Effet du témoin', testModChar: 'capacite-de-combat', testModDR: -1 }] as never });
    const apercu = previewDefense(defenseur, { mode: 'parade', parryWeapon: EPEE, vsWeapon: EPEE }, CAT_5E);
    expect(apercu.modsDR?.map((l) => [l.label, l.dr])).toEqual([['Effet du témoin', -1]]);
    expect(apercu.modsDR).toEqual(defenseTargetMods(defenseur, 'parade', undefined, EPEE, EPEE, CAT_5E).modsDR);
  });

  it('Beat Blade : un Halfling bat la lame d’un Humain, même cran de Taille (CRB 021 l.63 ; CRB 115 l.206-216)', () => {
    const banc: Banc = ouvrirLeBanc({ catalogue: CAT_5E });
    const { H: [H], E: [E] } = combatReduit(banc, testScene(), [heroDuDuel()], 1);
    setEngaged(reluDans(banc.getState, H), reluDans(banc.getState, E));
    const h = reluDans(banc.getState, H);
    h.talents = [...(h.talents ?? []), { talentId: 'battement', times: 1 }];
    h.size = tailleDuHalfling(CAT_5E);
    reluDans(banc.getState, E).size = 'moyenne';
    const s = banc.getState();
    const offre = offresDeLActif({ scene: s.scene, active: h, battle: s.battle!, netMode: s.net.mode, gameTime: s.gameTime, state: s }).find((o) => o.actionId === 'battement-de-lame');
    expect(offre?.gate.ok).toBe(true);
  });
});

describe('les rangées en vigueur au cœur 5e (CRB 116 l.3-19)', () => {
  const enVigueur = (id: RegleChiffree) => rangeesEnVigueur(entreeDe('regles', id, CAT_5E)!, CAT_5E);

  it('une fiche du LDB sans variante n’a aucune rangée, au moteur comme au Codex', () => {
    expect(entreeDe('regles', 'attaque-de-flanc-ou-de-dos', CAT_5E)?.variants).toBeUndefined();
    expect(enVigueur('attaque-de-flanc-ou-de-dos')).toEqual([]);
    const fiche = codexLookupById('regles', 'attaque-de-flanc-ou-de-dos', BIBLIOTHEQUE, CAT_5E);
    expect(fiche?.id).toBe('attaque-de-flanc-ou-de-dos');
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
    const sansRangee = (cat: Catalogue) => codexLookupById('regles', 'avantage', BIBLIOTHEQUE, cat)?.sections?.length ?? 0;
    expect([sansRangee(CAT_4E), sansRangee(CAT_5E)], 'la variante du CRB retire la rangée de l’Avantage').toEqual([1, 0]);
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
  const halfelin = (cat: Catalogue) => mk('halfelin', 6, { size: tailleDuHalfling(cat) });

  it('Tueur : un humain qui charge un halfelin n’est pas plus grand sous 5e, il l’est à l’échelle du 4e', () => {
    const tueur = conditionDe(entreeDe('talents', 'tueur', CAT_5E));
    const plusGrand = (cat: Catalogue) => evalCondition(tueur, { flags: {}, gameTime: 0, target: vue(humain, cat), caster: vue(halfelin(cat), cat) });
    expect([plusGrand(CAT_5E), plusGrand(CAT_4E)]).toEqual([false, true]);
  });

  it('Attaque caudale qui blesse : un halfelin n’est pas plus petit qu’un humain sous 5e, il l’est sous 4e', () => {
    const plusPetite = (cat: Catalogue) =>
      evalCondition(conditionDe(entreeDe('maneuvers', 'caudale', cat)), { flags: {}, gameTime: 0, woundsDealt: 1, target: vue(halfelin(cat), cat), caster: vue(humain, cat) });
    expect([plusPetite(CAT_5E), plusPetite(CAT_4E)]).toEqual([false, true]);
  });
});

describe('les circonstances à source, au cœur 5e (CRB 024 l.31 ; CRB 035 l.49 ; CRB 036 l.199-205)', () => {
  const NUIT = 23 * 60;
  /** L'état d'un combat forgé sous `cat` : la scène, ses combattants, l'heure. */
  const etat = (cat: Catalogue, combattants: Combatant[], gameTime = 12 * 60, sc: Scene = scene()) =>
    (() => ({ suspendedCascades: [], scene: sc, battle: { combatants: combattants, movementUsed: 0 }, facing: {}, gameTime, catalogue: cat, net: initialNet(), ecrireAuJournal: () => {} })) as unknown as Get & (() => JeuDuNoyau);
  const deLaRegle = (env: readonly LigneDeModificateur[], id: RegleChiffree) => env.filter((l) => l.ref?.id === id);
  /** Le tir de `a` sur `c` résolu par la production, le d100 imposé `d`, celui de sa défense `defense`. */
  function tirer(get: Get, a: Combatant, c: Combatant, d: number, dansLeTas = false, defense = 1) {
    const rng = battleRng();
    poserBattleRng({ ...desEnSuite([d, defense], { borne: true, ensuite: defense }), graine: () => 0 });
    try { return resolveAttack(get, a, c, ARC, jeterLeD100, undefined, undefined, dansLeTas, true)!; } finally { poserBattleRng(rng); }
  }
  /** Ce que le tir de `a` sur `c` au d100 `d` frappe au hasard : les éligibles et la touche du premier. */
  function hasard(get: Get, a: Combatant, c: Combatant, d: number, dansLeTas = false, defense?: number) {
    const tir = tirAuHasard(get(), a, c, ARC, tirer(get, a, c, d, dansLeTas, defense).res, { dansLeTas });
    return { eligibles: tir?.eligibles.map((x) => x.id) ?? [], touche: tir?.touche(tir.eligibles[0]) };
  }

  it('l’option du LDB ne règle que la rangée du LDB ; le CRB pose la source (LDB 14 l.110-114 ; CRB 036 l.203)', () => {
    const sansOption = catalogueDeTest({ ...livreDe(CAT_4E), regles: { 'combat-tir-dans-la-melee': false } });
    const lue = (cat: Catalogue) => ligneDeRegle('tir-dans-un-combat-au-corps-a-corps', 'tir-dans-la-melee', { canal: 'distance' }, cat);
    expect(lue(CAT_4E)).toMatchObject({ value: -20 });
    expect(lue(sansOption)).toBeNull();
    expect(lue(CAT_5E)).toMatchObject({ sens: 'desavantage', cause: 'regles/tir-dans-un-combat-au-corps-a-corps/tir-dans-la-melee' });
  });

  it('le noir (ténèbres sans lumière) : au 5e, −3 DR au tir et une source de Désavantage au tir comme en mêlée ; au 4e, Très Difficile au tir, Difficile au combat rapproché (CRB 024 l.31 ; CRB 036 l.160 ; LDB 14 l.79, l.85)', () => {
    const [t, cTir, cMelee] = [mk('t', 5), mk('c', 25), mk('m', 6)];
    const tenebres = scene({ ambientLight: 'tenebres' } as Partial<Scene>);
    const env = (cat: Catalogue, c: Combatant, w: Weapon) => attackEnv(etat(cat, [t, c], 12 * 60, tenebres), t, c, w, { tirImmobile: true }).env;
    const obscurite = { label: 'Obscurité', famille: 'circonstance', ref: refDeRegle('cible-dissimulee'), sens: 'desavantage', cause: 'regles/cible-dissimulee/obscurite' };
    const noir5e = { label: 'Noir complet', famille: 'circonstance', ref: refDeRegle('cible-dissimulee'), dr: -3 };
    expect(deLaRegle(env(CAT_5E, cTir, ARC), 'cible-dissimulee')).toEqual([noir5e, obscurite]);
    expect(deLaRegle(env(CAT_5E, cMelee, EPEE), 'cible-dissimulee')).toEqual([obscurite]);
    expect(deLaRegle(env(CAT_4E, cTir, ARC), 'cible-dissimulee').map((l) => [l.label, 'value' in l && l.value])).toEqual([['Tirer dans l’obscurité', -30]]);
    expect(deLaRegle(env(CAT_4E, cMelee, EPEE), 'cible-dissimulee').map((l) => [l.label, 'value' in l && l.value])).toEqual([['Combat rapproché dans le noir', -20]]);
    expect(deLaRegle(attackEnv(etat(CAT_4E, [t, cMelee]), t, cMelee, EPEE).env, 'cible-dissimulee'), 'de jour').toEqual([]);
  });

  it('la nuit sans lumière est une pénombre : au 5e, −1 DR au tir sans Désavantage ; au 4e, Difficile au tir et rien en mêlée (CRB 036 l.160 ; LDB 14 l.75)', () => {
    const [t, cTir, cMelee] = [mk('t', 5), mk('c', 25), mk('m', 6)];
    const env = (cat: Catalogue, c: Combatant, w: Weapon) => attackEnv(etat(cat, [t, c], NUIT), t, c, w, { tirImmobile: true }).env;
    expect(deLaRegle(env(CAT_5E, cTir, ARC), 'cible-dissimulee')).toEqual([{ label: 'Faible lumière', famille: 'circonstance', ref: refDeRegle('cible-dissimulee'), dr: -1 }]);
    expect(deLaRegle(env(CAT_5E, cMelee, EPEE), 'cible-dissimulee')).toEqual([]);
    expect(deLaRegle(env(CAT_4E, cTir, ARC), 'cible-dissimulee').map((l) => [l.label, 'value' in l && l.value])).toEqual([['Cible dissimulée par l’obscurité', -20]]);
    expect(deLaRegle(env(CAT_4E, cMelee, EPEE), 'cible-dissimulee')).toEqual([]);
  });

  it('la source de l’obscurité fait le jet : 19 devient 91, et l’Advantage du groupe l’annule (CRB 024 l.50-63 ; CRB 036 l.199)', () => {
    const banc = ouvrirLeBanc({ catalogue: CAT_5E });
    const t = mk('t', 5, { camp: 'groupe', weapons: [ARC] });
    const c = mk('c', 15);
    const autour = [[14, 5], [16, 5], [15, 4], [15, 6], [14, 4]].map(([x, y], i) => mk(`g${i}`, x, { pos: { x, y } }));
    const tenebres = scene({ ambientLight: 'tenebres' } as Partial<Scene>);
    const sombre = tirer(etat(CAT_5E, [t, c], NUIT, tenebres), t, c, 19).res.attackerDetail!;
    expect([sombre.deNaturel, sombre.roll, sombre.success, sombre.sources?.map((s) => s.cause)]).toEqual([19, 91, false, ['regles/cible-dissimulee/obscurite']]);
    const groupe = hasard(etat(CAT_5E, [t, c, ...autour], NUIT, tenebres), t, c, 19, true);
    expect([groupe.touche?.hit, groupe.touche?.attackerRoll, groupe.eligibles.length], 'une source pour une : 19 touche, au hasard dans le groupe').toEqual([true, 19, 6]);
    expect(groupe.touche?.attackerDetail?.sources?.map((s) => s.cause).sort(), 'le détail de la touche déviée garde ses sources')
      .toEqual(['regles/cible-dissimulee/obscurite', 'regles/tirer-dans-le-tas/groupe']);
    const inspire = { ...t, activeEffects: [{ label: 'DR', bonus: 0, duration: { scale: 'rounds', left: 9 }, drBonus: [{ skill: { id: 'projectiles' }, bonus: 1 }] }] } as Combatant;
    banc.setState({ battle: null, party: [inspire] });
    expect(hasard(etat(CAT_5E, [inspire, c, ...autour], NUIT, tenebres), inspire, c, 19, true).touche!.attackerDetail!.sl, 'la touche déviée garde le DR du tireur')
      .toBe(groupe.touche!.attackerDetail!.sl + 1);
  });

  it('le tir dans la mêlée : toute cible Engagée au 5e, une cible Engagée avec un allié du tireur au 4e (CRB 036 l.203 ; LDB 14 l.114)', () => {
    const t = mk('t', 5, { camp: 'groupe', weapons: [ARC] });
    const c = mk('c', 9, { engagedWith: ['tiers'] });
    const tiers = mk('tiers', 10, { camp: 'neutre', engagedWith: ['c'] });
    const lu = (cat: Catalogue) => attackEnv(etat(cat, [t, c, tiers]), t, c, ARC, { tirImmobile: true });
    const engages = (cat: Catalogue) => engagesDuTirDansLaMelee({ combatants: [t, c, tiers] } as unknown as BattleState, t, c, cat).map((x) => x.id);
    expect(engages(CAT_5E)).toEqual(['tiers']);
    expect(deLaRegle(lu(CAT_5E).env, 'tir-dans-un-combat-au-corps-a-corps').map((l) => 'sens' in l && l.sens)).toEqual(['desavantage']);
    expect(engages(CAT_4E), '4e : le tiers n’est pas un allié du tireur').toEqual([]);
    expect(attackEnv(etat(CAT_5E, [t, c, tiers]), t, c, ARC, { tirImmobile: true, dansLeTas: true }).env.filter((l) => l.ref?.id === 'tir-dans-un-combat-au-corps-a-corps'), 'traitée en groupe (CRB 036 l.205)').toEqual([]);
  });

  it('le tir manqué par le seul Désavantage frappe un combattant engagé dans la mêlée (CRB 036 l.203)', () => {
    ouvrirLeBanc({ catalogue: CAT_5E });
    const t = mk('t', 5, { camp: 'groupe', weapons: [ARC] });
    const c = mk('c', 9, { engagedWith: ['tiers'] });
    const tiers = mk('tiers', 10, { camp: 'neutre', engagedWith: ['c'] });
    const { eligibles, touche } = hasard(etat(CAT_5E, [t, c, tiers]), t, c, 19);
    expect(eligibles).toEqual(['tiers']);
    expect([touche?.incidents, touche?.echangeVise?.cibleId]).toEqual([[{ genre: 'tirDevieDansLaMelee' }], 'c']);
    expect([touche?.attackerDetail?.roll, touche?.attackerDetail?.success, touche?.attackerDetail?.sources], 'le jet sans la source').toEqual([19, true, undefined]);
    expect(hasard(etat(CAT_5E, [t, c, tiers]), t, c, 60).eligibles, 'raté sans le Désavantage aussi : aucun dévié').toEqual([]);
  });

  it('le tir dévié ne garde pas sur sa ligne la Peur du visé (LDB 21 l.27 ; LDB 14 l.114)', () => {
    ouvrirLeBanc({ catalogue: CAT_4E });
    const t = mk('t', 5, { camp: 'groupe', weapons: [ARC], psychState: [{ type: 'peur', sourceId: 'c', indice: 2, calmeDR: 0 }] });
    t.characteristics = { ...t.characteristics, 'capacite-de-tir': 50 };
    const get = etat(CAT_4E, [t, mk('c', 9, { engagedWith: ['allie'] }), mk('allie', 10, { camp: 'groupe', engagedWith: ['c'] })]);
    const c = get().battle!.combatants[1];
    const peurs = (d: { modsDR?: { label: string }[] } | undefined) => d?.modsDR?.filter((l) => l.label === 'Peur').length ?? 0;
    const franc = tirer(get, t, c, 100).res;
    const [de, perdue] = [franc.attackerDetail!.target + 1, franc.defenderDetail && franc.defenderDetail.target - 10];
    const { eligibles, touche } = hasard(get, t, c, de, false, perdue);
    expect([eligibles, peurs(tirer(get, t, c, de, false, perdue).res.attackerDetail), peurs(touche?.attackerDetail)]).toEqual([['allie'], 1, 0]);
  });

  it('au 4e, seul le Test que le −20 fait échouer dévie : ni la touche, ni le Test réussi qu’une défense écarte, ni l’échec de toute façon (LDB 14 l.114 ; LDB 12 l.25-28)', () => {
    ouvrirLeBanc({ catalogue: CAT_4E });
    const melee = (ct: number) => {
      const t = mk('t', 5, { camp: 'groupe', weapons: [ARC] });
      t.characteristics = { ...t.characteristics, 'capacite-de-tir': ct };
      return [t, mk('c', 9, { engagedWith: ['allie'] }), mk('allie', 10, { camp: 'groupe', engagedWith: ['c'] })] as const;
    };
    const [t, c, allie] = melee(50);
    const get = etat(CAT_4E, [t, c, allie]);
    const franc = tirer(get, t, c, 100).res;
    const [cible, perdue] = [franc.attackerDetail!.target, franc.defenderDetail && franc.defenderDetail.target - 10];
    expect(hasard(get, t, c, cible + 1, false, perdue).eligibles, 'le −20 seul en cause').toEqual(['allie']);
    expect(hasard(get, t, c, cible + 21, false, perdue).eligibles, 'raté sans lui aussi').toEqual([]);
    const touche = tirer(get, t, c, cible, false, 99).res;
    expect([touche.hit, tirAuHasard(get(), t, c, ARC, touche, {})]).toEqual([true, null]);
    const paree = tirer(get, t, c, cible, false, 1).res;
    expect([paree.attackerDetail!.success, paree.hit], 'prémisse').toEqual([true, false]);
    expect(tirAuHasard(get(), t, c, ARC, paree, {}), 'Test réussi, tir paré').toBeNull();
    const [as, visee, voisin] = melee(100);
    expect(hasard(etat(CAT_4E, [as, visee, voisin]), as, visee, 97).eligibles, 'bande 96-00').toEqual([]);
  });

  it('le tir défendu, manqué par le seul Désavantage : la défense figée retient ou laisse la déviation (CRB 036 l.187, l.203)', () => {
    ouvrirLeBanc({ catalogue: CAT_5E });
    const t = mk('t', 5, { camp: 'groupe', weapons: [ARC] });
    const c = mk('c', 7, { engagedWith: ['tiers'], skills: [{ id: 'esquive', characteristic: 'agilite', advances: 60 }] });
    const tiers = mk('tiers', 8, { camp: 'neutre', engagedWith: ['c'] });
    const get = etat(CAT_5E, [t, c, tiers]);
    const devies = (defense: number) => {
      const { res } = tirer(get, t, c, 19, false, defense);
      expect([res.hit, res.attackerDetail!.success, res.defenderDetail!.success], 'prémisse').toEqual([false, false, true]);
      return tirAuHasard(get(), t, c, ARC, res, {})?.eligibles.map((x) => x.id) ?? [];
    };
    expect(devies(1), 'paré même sans le Désavantage').toEqual([]);
    expect(devies(89)).toEqual(['tiers']);
  });

  it('le groupe : une source d’Advantage à six, rien à cinq ; la posture s’arme à six et non à cinq (CRB 036 l.199)', () => {
    expect(crowdMod(6, CAT_5E)).toMatchObject({ sens: 'avantage', cause: 'regles/tirer-dans-le-tas/groupe' });
    expect(crowdMod(5, CAT_5E)).toBeNull();
    expect(crowdMod(5, CAT_4E), 'témoin 4e').toMatchObject({ value: 20 });
    const tireur = mk('t', 5, { camp: 'groupe', weapons: [ARC] });
    const c = mk('c', 15);
    const autour = [[14, 5], [16, 5], [15, 4], [15, 6], [14, 4]].map(([x, y], i) => mk(`g${i}`, x, { pos: { x, y } }));
    const posture = (n: number) => intoCrowdStanceBlock(scene(), { combatants: [tireur, c, ...autour.slice(0, n)] } as unknown as BattleState, tireur, ARC, c, CAT_5E);
    expect(posture(5), 'six').toBeNull();
    expect(posture(4), 'cinq').toEqual({ motif: 'stanceNoCrowd' });
  });

  it('le Désengagement en Surnombre se jette avec Désavantage (CRB 035 l.49)', () => {
    const jete = (cat: Catalogue, n: number) => {
      const banc = ouvrirLeBanc({ catalogue: cat });
      const { H: [H], E } = combatReduit(banc, testScene(), [heroDuDuel()], n);
      const h = reluDans(banc.getState, H);
      h.engagedWith = E.map((e) => e.id);
      for (const e of E) reluDans(banc.getState, e).engagedWith = [H.id];
      banc.getState().rompreLEngagement();
      prendreLaVoie(banc.getState, 'esquive');
      banc.getState().jetLancer('cascade', etapeTenue(banc.getState(), 'esquiveDuDesengagement')!.id);
      return etapeTenue(banc.getState(), 'esquiveDuDesengagement')!.result as CascadeRoll;
    };
    expect(jete(CAT_5E, 2).sources?.map((s) => [s.cause, s.sens])).toEqual([['regles/desengagement/en-surnombre', 'desavantage']]);
    expect(jete(CAT_5E, 1).sources, 'un contre un').toBeUndefined();
    expect(jete(CAT_4E, 2).sources, 'témoin 4e').toBeUndefined();
  });

  it('la mêlée traitée en groupe : la posture s’arme sur une cible Engagée, sans la ligne du tir dans la mêlée (CRB 036 l.205 ; LDB 14 l.114)', () => {
    const tireur = mk('t', 5, { camp: 'groupe', weapons: [ARC] });
    const c = mk('c', 9, { engagedWith: ['allie'] });
    const allie = mk('allie', 10, { camp: 'groupe', engagedWith: ['c'] });
    const melee = [tireur, c, allie];
    for (const cat of [CAT_4E, CAT_5E]) {
      expect(intoCrowdStanceBlock(scene(), { combatants: melee } as unknown as BattleState, tireur, ARC, c, cat), `posture ${coeurDeLaPartie(cat)}`).toBeNull();
      const { env } = attackEnv(etat(cat, melee), tireur, c, ARC, { tirImmobile: true, dansLeTas: true });
      expect(deLaRegle(env, 'tir-dans-un-combat-au-corps-a-corps'), `ni −20 ni Désavantage ${coeurDeLaPartie(cat)}`).toEqual([]);
      expect(deLaRegle(env, 'tirer-dans-le-tas'), `deux combattants, aucun bonus de groupe ${coeurDeLaPartie(cat)}`).toEqual([]);
    }
    expect(intoCrowdStanceBlock(scene(), { combatants: [tireur, mk('seule', 9)] } as unknown as BattleState, tireur, ARC, mk('seule', 9), CAT_4E), 'cible seule').toEqual({ motif: 'stanceNoCrowd' });
  });

  it('au 4e, la mêlée de deux tirée en groupe touche l’un des deux au hasard (LDB 14 l.104, l.114)', () => {
    ouvrirLeBanc({ catalogue: CAT_4E });
    const tireur = mk('t', 5, { camp: 'groupe', weapons: [ARC] });
    const c = mk('c', 9, { engagedWith: ['allie'] });
    const allie = mk('allie', 10, { camp: 'groupe', engagedWith: ['c'] });
    expect(hasard(etat(CAT_4E, [tireur, c, allie]), tireur, c, 5, true).eligibles.sort()).toEqual(['allie', 'c']);
  });

  /** Les victimes éligibles du tir de `a` sur `c` manqué par la seule ligne du tir dans la mêlée (au 5e, 19 que le
   *  Désavantage fait 91 ; au 4e, le d100 juste au-dessus de la cible qu'elle abaisse), la défense à 1 DR. */
  function victimesDuTirDevie(cat: Catalogue, a: Combatant, c: Combatant, combattants: Combatant[]): string[] {
    ouvrirLeBanc({ catalogue: cat });
    const get = etat(cat, combattants);
    const franc = tirer(get, a, c, 100).res;
    return hasard(get, a, c, coeurDeLaPartie(cat) === '5e' ? 19 : franc.attackerDetail!.target + 1, false, franc.defenderDetail && franc.defenderDetail.target - 10).eligibles;
  }

  it('le tireur Engagé avec la cible fait la mêlée au 5e, jamais sa propre victime, sous les deux cœurs (CRB 036 l.203 ; LDB 14 l.114)', () => {
    const tireur = mk('t', 8, { camp: 'groupe', weapons: [ARC], engagedWith: ['c'] });
    const c = mk('c', 9, { engagedWith: ['t', 'allie'] });
    const allie = mk('allie', 10, { camp: 'groupe', engagedWith: ['c'] });
    const battle = { combatants: [tireur, c, allie] } as unknown as BattleState;
    expect(engagesDuTirDansLaMelee(battle, tireur, c, CAT_4E).map((x) => x.id)).toEqual(['t', 'allie']);
    expect(engagesDuTirDansLaMelee(battle, tireur, c, CAT_5E).map((x) => x.id)).toEqual(['t', 'allie']);
    for (const cat of [CAT_4E, CAT_5E]) expect(victimesDuTirDevie(cat, tireur, c, [tireur, c, allie]), coeurDeLaPartie(cat)).toEqual(['allie']);
  });

  it('le duel au pistolet : Désavantage au 5e, et aucun tir dévié ; au 4e, pas de tir dans la mêlée (CRB 036 l.117, l.203 ; LDB 14 l.112)', () => {
    const tireur = mk('t', 8, { camp: 'groupe', weapons: [ARC], engagedWith: ['c'] });
    const c = mk('c', 9, { engagedWith: ['t'] });
    const lu = (cat: Catalogue) => attackEnv(etat(cat, [tireur, c]), tireur, c, ARC, { tirImmobile: true });
    expect(deLaRegle(lu(CAT_5E).env, 'tir-dans-un-combat-au-corps-a-corps').map((l) => 'sens' in l && l.sens)).toEqual(['desavantage']);
    expect(victimesDuTirDevie(CAT_5E, tireur, c, [tireur, c]), 'nul autre engagé').toEqual([]);
    expect(engagesDuTirDansLaMelee({ combatants: [tireur, c] } as unknown as BattleState, tireur, c, CAT_4E)).toEqual([]);
    expect(deLaRegle(lu(CAT_4E).env, 'tir-dans-un-combat-au-corps-a-corps')).toEqual([]);
  });

  it('au 4e, le tir dévié frappe l’un des adversaires de la cible, un tiers non allié compris (LDB 14 l.112-114)', () => {
    const tireur = mk('t', 5, { camp: 'groupe', weapons: [ARC] });
    const c = mk('c', 9, { engagedWith: ['allie', 'tiers'] });
    const allie = mk('allie', 10, { camp: 'groupe', engagedWith: ['c'] });
    const tiers = mk('tiers', 8, { camp: 'neutre', engagedWith: ['c'] });
    expect(victimesDuTirDevie(CAT_4E, tireur, c, [tireur, c, allie, tiers])).toEqual(['allie', 'tiers']);
  });
});
