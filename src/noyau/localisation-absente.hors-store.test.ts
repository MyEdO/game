/**
 * La Localisation absente (op passive `localisationAbsente`), au coup d'arme, au Projectile magique, au Critique sans touche
 * et à la fenêtre d'attaque : la touche dont la Localisation finale manque à sa cible rate (`jugerLaLocalisation`), sans
 * Avantage, effet à la touche ni Critique « malgré la défaite », et cette Localisation ne se choisit pas.
 * EERC 030 l.39 ; EDOC 084 l.51 ; LDB 18 l.53, l.55 ; CRB 038 l.51-53
 */
import { encaisserLaToucheSansJet } from './combat/toucheSansJet';
import { PASSE } from './laissezPasser.testkit';
import { sourceDeLaGraine } from './rollSeam';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { battleRng } from './battleRng';
import { jeterLeD100 } from './battleRng.testkit';
import { draineCascade } from './cascade.testkit';
import { heroFaceAUnEnnemi } from './combatDeTest.testkit';
import { applyAttackResult } from './combat/toucheDuCoup';
import { applyCast } from './combat/resolutionDuSort';
import { frapperLeMarin } from './combat/toucheSansJet';
import { faitsAuJet } from './combat/deroulementDesCritiques';
import { openAttackCascade } from './combat/attaque';
import { resolveAttack, tirAuHasard } from './combat/resolution';
import { avantagesAuJet } from './combat/advantagePool';
import { bus, EVT, type ChargeDAttaque } from './bus';
import { effetsDeLAppel } from './effetsDeLAppel';
import { fenetreDAttaque } from './fenetreDAttaque';
import { spawnEnemy } from './monde/spawn';
import { type SpawnExtras } from './monde/variantesDuProfil';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { composerLeJeu } from '../hote/catalogue';
import { texteRedige } from '../hote/journal.testkit';
import { coupAuJet, resolveMelee } from '../engine/toucheResolue';
import { finishMelee, localisationsAbsentes } from '../engine/combat';
import { type AttackResult } from '../engine/modeDeCombat';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { hasCondition } from '../engine/conditions';
import { poserLEtat } from '../engine/poseDesEtats';
import { deDeLaLocalisation } from '../engine/critical.testkit';
import { elanDe } from '../engine/elan';
import { evaluateMissile } from '../engine/testDeMagie';
import { drFixe } from '../engine/tests.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { choisirApparenceDObjet } from '../engine/items/apparence';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { weaponFromItem } from '../engine/items/lots';
import { findTrappingById } from '../data';
import { testScene } from '../scenes/scene.testkit';
import type { Combatant, HitLocation, Weapon } from '../engine/types';
import { attaqueEnCours } from './combat/attaqueEnCours';
import { idDeLAttaque, lancerLAttaque } from './attaque.testkit';
import { fixtureText } from '../i18n/fixtureText';
import { poserLesBlessures } from '../engine/characteristics';
import { poserLInventaire } from '../engine/items/pose';
import { COND } from '../engine/etatsNommes';
import { rederivePassiveAttack } from '../engine/attaqueSansOpposition';

const COEURS = ['4e', '5e'] as const;
type Coeur = (typeof COEURS)[number];

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE) }); });

const vivant = (id: string): Combatant => banc.getState().battle!.combatants.find((c) => c.id === id)!;
const entrees = () => banc.getState().battle!.log.map((l) => l.entree);
const lignes = (): string => entrees().map((e) => texteRedige(e)).join('\n');

/** Une victime au contact du héros, telle que le jeu la fait naître, à 60 Blessures. */
function ouvrirSur(coeur: Coeur, quoi: string, { traits = [], sansTraits = [], regles = {}, ...extras }: { traits?: { id: string }[]; sansTraits?: readonly string[]; regles?: Record<string, string | boolean>; mutations?: readonly string[] } & SpawnExtras = {}) {
  const cat = composerLeJeu({ coeur, regles: { ...SANS_DEROUTE, 'combat-mort-subite': 'off', 'combat-deviation-critique': false, ...regles } });
  banc = ouvrirLeBanc({ catalogue: cat });
  const { H, E } = heroFaceAUnEnnemi(banc, testScene());
  const v = spawnEnemy({ presetCreature: entreeDe('creatures', quoi, cat)!, presetId: quoi }, E.id, { ...E.pos! }, sourceDeLaGraine, extras, cat);
  v.traits = [...(v.traits ?? []).filter((x) => !sansTraits.includes(x.id)), ...traits] as never;
  poserLesBlessures(v, blessuresDeBase(60, 60, v));
  const b = banc.getState().battle!;
  banc.setState({ battle: { ...b, combatants: b.combatants.map((c) => (c.id === E.id ? v : c)) } });
  const objet = (id: string, forme?: string) => {
    const o = itemFromTrappingById(id, idsDeTest, undefined, undefined, cat)!;
    if (forme) expect(choisirApparenceDObjet(o, forme, findTrappingById, cat)).toBe(true);
    return o;
  };
  const arme = (id: string, forme?: string): Weapon => weaponFromItem(objet(id, forme), 'main', undefined, undefined, cat);
  return { cat, H, v, objet, arme, epee: arme('arme-simple', 'epee') };
}
type Duel = ReturnType<typeof ouvrirSur>;
const SANS_TETE = { mutations: ['sans-tete'] } as const;
const COUPEE = { traits: [{ id: 'coupee-en-deux' }] };

const jet = (roll: number, success = true) => ({ roll, target: 90, success, sl: success ? 6 : -6, isDouble: roll % 11 === 0 }) as never;
/** Une défense ratée de loin : aucun ajustement de DR ne la fait gagner. */
const JET_PERDU = { roll: 93, target: 20, success: false, sl: -7, isDouble: false } as never;
const frapper = ({ cat, H, v, epee }: Duel, roll: number, w: Weapon = epee): AttackResult =>
  rederivePassiveAttack(H, v, w, jet(roll), w.type === 'distance' ? 'distance' : 'melee', { catalogue: cat, deFace: false });
/** Applique `res` par la couture du jeu ; `second` : la Localisation que rend le second tirage. */
function appliquer({ H, v, epee }: Duel, res: AttackResult, second: HitLocation = 'corps', w: Weapon = epee) {
  const elans = [elanDe(H), elanDe(v)];
  applyAttackResult(banc.getState, banc.setState, H, v, w, res, { suite: { passe: PASSE } });
  const etapes = draineCascade(banc.getState, 200, (e) => (e.kind === 'localisationDuCoup' ? deDeLaLocalisation(second) : 1));
  const apres = vivant(v.id);
  return {
    apres, etapes, perdues: 60 - apres.wounds.current, critiques: apres.criticalWounds ?? 0,
    gains: [elanDe(vivant(H.id)) - elans[0], elanDe(apres) - elans[1]],
  };
}
/** L'effet du seul coup que `jouer` annonce au rendu. */
function effetDuCoup(jouer: () => void) {
  const recus: ChargeDAttaque[] = [];
  const desabonner = bus.on(EVT.ANIM_ATTACK, (e) => { recus.push(e); });
  try { jouer(); } finally { desabonner(); }
  expect(recus).toHaveLength(1);
  return effetsDeLAppel(banc.getState(), [{ type: 'emis', evt: EVT.ANIM_ATTACK, payload: recus[0] }])[0];
}
/** Un Projectile magique qui Sonne ce qu'il touche. */
const DARD = {
  id: 'flechette', label: 'Fléchette', ecole: 'sort', subType: null, famille: 'arcane', cn: 0, range: null, target: 1, duration: null, desc: '',
  source: { book: 'LDB', page: 0 }, missile: true, damage: 8,
  effects: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id: 'sonne' } }] } },
} as never;
const incantation = (roll: number, critique = false) => ({ cast: true, roll, target: 90, sl: drFixe(4), isCritical: critique, isFumble: false });
/** Lance `DARD` sur la cible par la couture du jeu ; `second` : la Localisation que rend le second tirage d'une Incantation Critique. */
function lancer({ cat, H, v }: Duel, roll: number, second?: HitLocation) {
  applyCast(banc.getState, banc.setState, PASSE, H, [v], DARD, evaluateMissile(H, v, DARD, incantation(roll, !!second), undefined, undefined, cat), true, second ? 'critique' : undefined);
  const tirages = draineCascade(banc.getState, 200, (e) => (e.kind === 'localisationDuCoup' ? deDeLaLocalisation(second!) : 1)).filter((k) => k === 'localisationDuCoup').length;
  const apres = vivant(v.id);
  return { tirages, perdues: 60 - apres.wounds.current, critiques: apres.criticalWounds ?? 0, sonne: hasCondition(apres, COND.sonne, cat) };
}
/** Le prêtre dont le Martyr garde `d.v`, à 60 Blessures. LDB 43 l.107 */
function garderParMartyr(d: Duel): void {
  const pretre = combattantDeTest({ id: 'pretre', camp: 'ennemis', pos: { x: 14, y: 10 } });
  poserLesBlessures(pretre, blessuresDeBase(60, 60, pretre));
  const b = banc.getState().battle!;
  banc.setState({ battle: { ...b, combatants: [...b.combatants, pretre] } });
  d.v.activeEffects = [{ label: 'Martyr', bonus: 0, duration: { scale: 'rounds', left: 4 }, martyrGuard: { pretre: 'pretre', ajoutAuBE: { bonusOf: 'endurance' } } }] as never;
}
/** La fenêtre d'attaque du héros à l'épée sur la cible. */
function ouvrirLaFenetre(d: Duel): void {
  const simple = d.objet('arme-simple', 'epee');
  poserLInventaire(d.H, [simple]);
  d.H.loadouts = [{ id: 'l', main: simple.uid }] as never;
  d.H.activeLoadoutId = 'l';
  recomputeLoadout(d.H, d.cat);
  openAttackCascade(banc.getState, banc.setState, { attackerId: d.H.id, targetId: d.v.id, location: null, result: null }, fixtureText('Attaque'), 'action/attaquer');
}
const RATE = (lieu: string) => new RegExp(`touche .+ \\(${lieu}\\), mais cette Localisation est absente : le coup rate\\.`);
const ECARTEE = 'la Blessure critique est écartée.';

describe.each(COEURS)('la carcasse de porc, %s (EERC 030 l.39)', (coeur) => {
  /** Le jet d'épée posé à `roll`, de la fenêtre d'attaque au journal. */
  function jouer(roll: number) {
    const d = ouvrirSur(coeur, 'carcasse-de-porc');
    d.H.characteristics['capacite-de-combat'] = 95;
    const elans = [elanDe(d.H), elanDe(d.v)];
    ouvrirLaFenetre(d);
    lancerLAttaque(banc.getState());
    // La défense du porc se rejette à chaque pose : le jet qui la perd reste.
    for (let i = 0; i < 40 && (i === 0 || attaqueEnCours(banc.getState())!.result!.issue.genre === 'manque'); i++) banc.getState().jetImposerLeResultat('cascade', roll, idDeLAttaque(banc.getState()));
    const res = attaqueEnCours(banc.getState())!.result!;
    banc.getState().jetValider('cascade');
    const etapes = draineCascade(banc.getState);
    return { res, etapes, perdues: 60 - vivant(d.v.id).wounds.current, gains: [elanDe(vivant(d.H.id)) - elans[0], elanDe(vivant(d.v.id)) - elans[1]] };
  }

  it('un jet réussi de 50 touche la Tête et rate, de la fenêtre au journal, sans rien ni pour personne', () => {
    const { res, etapes, perdues, gains } = jouer(50);
    expect(res.attackerDetail).toMatchObject({ roll: 50, success: true });
    expect(res).toMatchObject({ hit: false, advantageTo: null, woundsLost: 0, critical: false, issue: { genre: 'localisationAbsente', lieu: 'tete' } });
    expect([perdues, gains]).toEqual([0, [0, 0]]);
    expect(etapes).not.toContain('jetDeMaladresse');
    expect(lignes()).toMatch(RATE('Tête'));
  });

  it('un jet réussi de 05 touche le Corps et blesse à l’épée', () => {
    const { res, perdues } = jouer(5);
    expect(res).toMatchObject({ hit: true, location: 'corps', issue: { genre: 'touche' } });
    expect(perdues).toBeGreaterThan(0);
    expect(lignes()).not.toContain('absente');
  });

  it('seuls la Tête, le Bras gauche et la Jambe gauche manquent', () => {
    const touches = ([[50, 'tete'], [6, 'brasG'], [7, 'brasD'], [5, 'corps'], [8, 'jambeG'], [9, 'jambeD']] as const).map(([roll, lieu]) => {
      const res = frapper(ouvrirSur(coeur, 'carcasse-de-porc'), roll);
      expect(res.issue.genre === 'localisationAbsente' ? res.issue.lieu : res.location).toBe(lieu);
      return [lieu, res.hit];
    });
    expect(touches).toEqual([['tete', false], ['brasG', false], ['brasD', true], ['corps', true], ['jambeG', false], ['jambeD', true]]);
  });

  it('l’effet à la touche ne joue qu’au Corps', () => {
    const effets = [50, 5].map((roll) => {
      const d = ouvrirSur(coeur, 'carcasse-de-porc');
      const w: Weapon = { ...d.epee, onHitEffects: [{ trigger: 'onHit', on: 'victime', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id: 'sonne' } }] } } }] as never };
      return hasCondition(appliquer(d, frapper(d, roll, w), 'corps', w).apres, COND.sonne, d.cat);
    });
    expect(effets).toEqual([false, true]);
  });

  it('Test opposé gagné à la Tête : aucun camp ne gagne ni ne perd l’Avantage (LDB 13 l.123)', () => {
    const d = ouvrirSur(coeur, 'carcasse-de-porc');
    const res = finishMelee(d.H, d.v, d.epee, jet(50), JET_PERDU, 'parade', { catalogue: d.cat }, undefined, [], undefined, undefined, d.epee, false, undefined, undefined, undefined, d.cat);
    expect(res).toMatchObject({ hit: false, advantageTo: null, issue: { genre: 'localisationAbsente' }, defenderDetail: { success: false } });
    expect(faitsAuJet(banc.getState(), res, d.epee, d.H, d.v, false, false)).toEqual([]);
    expect(appliquer(d, res)).toMatchObject({ perdues: 0, critiques: 0, gains: [0, 0] });
  });

  it('le tir réussi à la Tête du porc engagé avec un allié ne touche jamais l’allié (LDB 14 l.114 ; CRB 036 l.203)', () => {
    const d = ouvrirSur(coeur, 'carcasse-de-porc');
    const allie = combattantDeTest({ id: 'allie', camp: 'groupe', pos: { x: 12, y: 10 }, engagedWith: [d.v.id] });
    d.v.engagedWith = ['allie'];
    d.H.pos = { x: 6, y: 10 };
    d.H.characteristics['capacite-de-tir'] = 95;
    const b = banc.getState().battle!;
    banc.setState({ battle: { ...b, combatants: [d.H, d.v, allie], order: [d.H.id, d.v.id, 'allie'], turn: 0 } });
    vi.spyOn(battleRng(), 'int').mockImplementation((min, max) => (max === 100 ? 50 : min));
    const arc = d.arme('arc');
    const tir = resolveAttack(banc.getState, d.H, d.v, arc, jeterLeD100)!;
    expect(tirAuHasard(banc.getState(), d.H, d.v, arc, tir.res, {})).toBeNull();
    expect(tir.res).toMatchObject({ hit: false, attackerDetail: { success: true }, issue: { genre: 'localisationAbsente', lieu: 'tete' } });
  });

  it('le tir dans le tas qui vise le porc frappe la victime tirée, à sa propre Localisation (LDB 14 l.104)', () => {
    const d = ouvrirSur(coeur, 'carcasse-de-porc');
    const orc = spawnEnemy({ presetCreature: entreeDe('creatures', 'orc', d.cat)!, presetId: 'orc' }, 'orc', { x: 12, y: 10 }, sourceDeLaGraine, undefined, d.cat);
    d.H.pos = { x: 6, y: 10 };
    d.H.characteristics['capacite-de-tir'] = 95;
    const b = banc.getState().battle!;
    banc.setState({ battle: { ...b, combatants: [d.H, d.v, orc], order: [d.H.id, d.v.id, 'orc'], turn: 0 } });
    vi.spyOn(battleRng(), 'int').mockImplementation((_min, max) => (max === 100 ? 50 : max));
    const arc = d.arme('arc');
    const tir = resolveAttack(banc.getState, d.H, d.v, arc, jeterLeD100, undefined, false, true)!;
    expect(tir.res.issue).toMatchObject({ genre: 'localisationAbsente', lieu: 'tete' });
    const { eligibles, touche } = tirAuHasard(banc.getState(), d.H, d.v, arc, tir.res, { dansLeTas: true })!;
    expect(eligibles.map((c) => c.id)).toContain('orc');
    expect(touche(vivant('orc'))).toMatchObject({ hit: true, location: 'tete' });
  });

  it('le marin que frappe le Critique d’Équipage suit la même règle, et le journal le dit (MDG 68 l.20)', () => {
    const d = ouvrirSur(coeur, 'orc', COUPEE);
    const porte = rederivePassiveAttack(d.H, combattantDeTest({ id: 'coque' }), d.epee, jet(50), 'melee', { catalogue: d.cat });
    const dites = frapperLeMarin(banc.getState, banc.setState, { attackerId: d.H.id, coup: { mode: 'melee', weapon: d.epee, res: porte } }, d.v);
    expect(dites.map((e) => texteRedige(e)).join()).toMatch(RATE('Tête'));
    expect(vivant(d.v.id).wounds.current).toBe(60);
  });
});

describe('le mutant Sans tête au cœur 4e : le second tirage décide du coup (LDB 18 l.53, l.55 ; EDOC 084 l.51)', () => {
  it('second tirage à la Tête : le coup rate, sans Blessure, Critique ni Avantage', () => {
    const d = ouvrirSur('4e', 'orc', SANS_TETE);
    const res = frapper(d, 44);
    expect(res).toMatchObject({ hit: true, critical: true, critLocation: 'aTirer' });
    expect(faitsAuJet(banc.getState(), res, d.epee, d.H, d.v, false, false), 'rien n’est promis avant le tirage').toEqual([]);
    const { etapes, perdues, critiques, gains } = appliquer(d, res, 'tete');
    expect(etapes).toEqual(['localisationDuCoup']);
    expect([perdues, critiques, gains]).toEqual([0, 0, [0, 0]]);
    expect(lignes()).toMatch(RATE('Tête'));
  });

  it('second tirage au Corps : le coup porte et son Critique aussi, le dé inversé disant la Tête', () => {
    const d = ouvrirSur('4e', 'orc', SANS_TETE);
    const lance = d.arme('lance');
    const res = frapper(d, 50, lance);
    expect(res).toMatchObject({ hit: true, critical: true, location: 'tete', critLocation: 'aTirer' });
    const { perdues, critiques, gains } = appliquer(d, res, 'corps', lance);
    expect(perdues).toBeGreaterThan(0);
    expect([critiques, gains[0]]).toEqual([1, 1]);
    expect(lignes()).not.toContain('absente');
  });

  it('il pare, double, second tirage à la Tête : aucun Critique « malgré la défaite » (LDB 14 l.3)', () => {
    const d = ouvrirSur('4e', 'orc', SANS_TETE);
    const res = finishMelee(d.H, d.v, d.epee, jet(44), JET_PERDU, 'parade', { catalogue: d.cat }, undefined, [], undefined, undefined, d.epee, false, undefined, undefined, undefined, d.cat);
    expect(res).toMatchObject({ hit: true, critical: true });
    const { etapes, critiques, perdues } = appliquer(d, res, 'tete');
    expect(etapes).toEqual(['localisationDuCoup']);
    expect([critiques, perdues]).toEqual([0, 0]);
    expect(entrees().filter((e) => e.sorte === 'geste' && e.geste.verbe === 'placerUnCritique')).toEqual([]);
  });

  it('son garde Martyr n’encaisse rien d’un coup que le tirage fait rater (LDB 43 l.107)', () => {
    const perdues = (['tete', 'corps'] as const).map((second) => {
      const d = ouvrirSur('4e', 'orc', SANS_TETE);
      garderParMartyr(d);
      appliquer(d, frapper(d, 44), second);
      return 60 - vivant('pretre').wounds.current > 0;
    });
    expect(perdues).toEqual([false, true]);
  });

  it('Inconscient sous « mort-auto », il ne meurt que si le tirage trouve une Localisation (LDB 16 l.113)', () => {
    const morts = (['tete', 'corps'] as const).map((second) => {
      const d = ouvrirSur('4e', 'orc', { ...SANS_TETE, regles: { 'combat-cible-inconsciente': 'mort-auto' } });
      poserLEtat(d.v, COND.inconscient, 1, d.cat, { auteur: null });
      const res = resolveMelee(d.H, d.v, d.epee, { attaque: 5 }, {}, d.cat);
      expect(res).toMatchObject({ autoKill: true, critLocation: 'aTirer' });
      return !!appliquer(d, res, second).apres.dead;
    });
    expect(morts).toEqual([false, true]);
  });
});

describe.each(COEURS)('le squelette sans tête, %s (PDTC 78 l.222)', (coeur) => {
  const SQUELETTE = { traits: [{ id: 'sans-tete' }] };
  const aLaTete = (d: Duel, sl: number) => rederivePassiveAttack(d.H, d.v, d.epee, { roll: 50, target: 50 + sl * 10, success: true, sl, isDouble: false } as never, 'melee', { catalogue: d.cat, deFace: false });

  it('à la tête, deux DR portent le coup au corps, un seul le fait rater', () => {
    const [deux, un] = [2, 1].map((sl) => aLaTete(ouvrirSur(coeur, 'orc', SQUELETTE), sl));
    expect(deux).toMatchObject({ hit: true, location: 'corps', issue: { genre: 'touche' } });
    expect(un).toMatchObject({ hit: false, woundsLost: 0, issue: { genre: 'localisationAbsente', lieu: 'tete' } });
  });

  it('un Projectile magique suit la même règle, Critique tiré à la tête compris (LDB 46 l.30)', () => {
    const d = ouvrirSur(coeur, 'orc', SQUELETTE);
    expect(lancer(d, 50)).toMatchObject({ sonne: true });
    expect(lignes()).not.toContain('absente');
    const critique = lancer(ouvrirSur(coeur, 'orc', SQUELETTE), 5, 'tete');
    expect(critique).toMatchObject({ sonne: true, critiques: 1 });
    expect(critique.perdues).toBeGreaterThan(0);
    expect(lignes()).not.toContain('absente');
  });

  it('la touche d’un Projectile reportée sur lui aussi (`encaisserLaToucheSansJet`)', () => {
    const d = ouvrirSur(coeur, 'orc', SQUELETTE);
    const mres = evaluateMissile(d.H, d.v, DARD, incantation(5, true), undefined, undefined, d.cat);
    const touche = { casterId: d.H.id, de: d.H.id, targetId: d.v.id, spell: DARD, mres, margeSurLeNi: 0, zoneTalentMod: 0, critWound: true, critLocation: 'tete' as const, overcastDamageSteps: 0, overcastDurationSteps: 0, drDOption: 0 };
    encaisserLaToucheSansJet(banc.getState, banc.setState, { mode: 'projectile', attackerId: d.H.id, targetId: d.v.id, touche }, undefined, d.v);
    draineCascade(banc.getState);
    expect(vivant(d.v.id).criticalWounds ?? 0).toBe(1);
    expect(lignes()).not.toContain('absente');
  });

  it('le Critique tiré à la tête se joue au corps (LDB 18 l.53, l.55 ; CRB 038 l.51-53)', () => {
    const d = ouvrirSur(coeur, 'orc', SQUELETTE);
    const { perdues, critiques } = appliquer(d, frapper(d, 44), 'tete');
    expect(perdues).toBeGreaterThan(0);
    expect(critiques).toBe(1);
    expect(lignes()).not.toContain('absente');
  });
});

describe('le mutant Sans tête au cœur 5e : le coup garde sa Localisation (CRB 038 l.51-53)', () => {
  it.each([['tete', 0, true], ['corps', 1, false]] as const)('second tirage %s : ses Blessures restent, %i Blessure critique', (second, attendues, ecartee) => {
    const d = ouvrirSur('5e', 'orc', SANS_TETE);
    const res = frapper(d, 44);
    expect(res).toMatchObject({ hit: true, critical: true, location: 'brasD' });
    const { perdues, critiques } = appliquer(d, res, second);
    expect(perdues).toBeGreaterThanOrEqual(res.woundsLost!);
    expect(res.woundsLost!).toBeGreaterThan(0);
    expect(critiques).toBe(attendues);
    expect(lignes().includes(`(Tête) : ${ECARTEE}`)).toBe(ecartee);
    expect(lignes()).not.toContain('le coup rate');
  });

  it('un double réussi sur une Localisation absente n’est pas une défaite : aucun Critique sec (CRB 036 l.72-74)', () => {
    const d = ouvrirSur('5e', 'orc', COUPEE);
    const res = finishMelee(d.H, d.v, d.epee, jet(11), JET_PERDU, 'parade', { catalogue: d.cat }, undefined, [], undefined, undefined, d.epee, false, undefined, undefined, undefined, d.cat);
    expect(res).toMatchObject({ hit: false, issue: { genre: 'localisationAbsente', lieu: 'brasG' } });
    const { compte } = coupAuJet(d.v, res, d.epee, d.H, d.cat);
    expect(avantagesAuJet(banc.getState().battle, res, d.epee, d.H, d.v, compte, false, d.cat)).toEqual([]);
    expect(appliquer(d, res)).toMatchObject({ perdues: 0, critiques: 0, etapes: [] });
  });
});

it('l’op se lit d’une mutation comme d’un Trait ; une créature entière n’en porte aucune', () => {
  const lues = ([['orc', SANS_TETE], ['carcasse-de-porc', {}], ['orc', {}]] as const).map(([quoi, extras]) => {
    const d = ouvrirSur('4e', quoi, extras as never);
    return [...localisationsAbsentes(d.v, d.cat)];
  });
  expect(lues).toEqual([['tete'], ['tete', 'brasG', 'jambeG'], []]);
});

describe.each(COEURS)('le Projectile magique, %s (EERC 030 l.39 ; LDB 46 l.30)', (coeur) => {
  it('au dé inversé, il rate la Tête du porc sans effet et porte au Corps', () => {
    const [tete, corps] = [50, 5].map((roll) => {
      const d = ouvrirSur(coeur, 'carcasse-de-porc');
      const r = lancer(d, roll);
      return { ...r, dit: RATE('Tête').test(lignes()) };
    });
    expect(tete).toEqual({ tirages: 0, perdues: 0, critiques: 0, sonne: false, dit: true });
    expect(corps).toMatchObject({ sonne: true, dit: false });
    expect(corps.perdues).toBeGreaterThan(0);
  });

  it('raté sur la Tête, il ne se montre pas comme une touche', () => {
    const d = ouvrirSur(coeur, 'carcasse-de-porc');
    expect(effetDuCoup(() => { lancer(d, 50); })).toMatchObject({ quoi: 'coup', issue: 'manque', flottants: [{ genre: 'rate' }] });
  });

  it('le marin que frappe le Critique d’Équipage du Projectile suit la même règle (MDG 68 l.20)', () => {
    const perdues = [50, 5].map((roll) => {
      const d = ouvrirSur(coeur, 'orc', COUPEE);
      const touche = {
        casterId: d.H.id, de: d.H.id, targetId: 'coque', spell: DARD, mres: evaluateMissile(d.H, combattantDeTest({ id: 'coque' }), DARD, incantation(roll), undefined, undefined, d.cat),
        zoneTalentMod: 0, critWound: false, margeSurLeNi: 0, overcastDamageSteps: 0, overcastDurationSteps: 0, drDOption: 0,
      };
      const dites = frapperLeMarin(banc.getState, banc.setState, { attackerId: d.H.id, coup: { mode: 'projectile', touche } }, d.v);
      return [60 - vivant(d.v.id).wounds.current > 0, RATE('Tête').test(dites.map((e) => texteRedige(e)).join())];
    });
    expect(perdues).toEqual([[false, true], [true, false]]);
  });
});

describe('l’Incantation Critique contre le porc : la Localisation finale décide (LDB 18 l.53, l.55 ; LDB 46 l.30)', () => {
  it('4e, dé inversé à la Tête, second tirage au Corps : le sort porte, son Critique aussi', () => {
    const r = lancer(ouvrirSur('4e', 'carcasse-de-porc', { sansTraits: ['immunite'] }), 50, 'corps');
    expect(r).toMatchObject({ tirages: 1, critiques: 1, sonne: true });
    expect(r.perdues).toBeGreaterThan(0);
    expect(lignes()).not.toContain('absente');
  });

  it('4e, dé inversé au Corps, second tirage à la Tête : il rate et le journal la nomme', () => {
    const r = lancer(ouvrirSur('4e', 'carcasse-de-porc', { sansTraits: ['immunite'] }), 5, 'tete');
    expect(r).toEqual({ tirages: 1, perdues: 0, critiques: 0, sonne: false });
    expect(lignes()).toMatch(RATE('Tête'));
  });

  it('4e, le garde Martyr n’encaisse que le sort que le tirage fait porter (LDB 43 l.107)', () => {
    const perdues = (['tete', 'corps'] as const).map((second) => {
      const d = ouvrirSur('4e', 'orc', SANS_TETE);
      garderParMartyr(d);
      lancer(d, 5, second);
      return 60 - vivant('pretre').wounds.current > 0;
    });
    expect(perdues).toEqual([false, true]);
  });

  it('5e, aucun second tirage : le dé inversé décide (CRB 070 l.15, l.31)', () => {
    const [tete, corps] = [50, 5].map((roll) => lancer(ouvrirSur('5e', 'carcasse-de-porc'), roll, 'corps'));
    expect(tete).toEqual({ tirages: 0, perdues: 0, critiques: 0, sonne: false });
    expect(corps.tirages).toBe(0);
    expect(corps.perdues).toBeGreaterThan(0);
  });
});

describe.each(COEURS)('le Critique sans touche, %s (LDB 14 l.3 ; CRB 036 l.72-74)', (coeur) => {
  it.each([['tete', 0, true], ['corps', 1, false]] as const)('« malgré la défaite », tiré %s : %i Blessure critique', (lieu, attendues, ecartee) => {
    const d = ouvrirSur(coeur, 'orc', SANS_TETE);
    const perdue = { roll: 88, target: 90, success: true, sl: 1, isDouble: true } as never;
    const gagnee = { roll: 5, target: 90, success: true, sl: 9, isDouble: false } as never;
    const res = finishMelee(d.H, d.v, d.epee, perdue, gagnee, 'parade', { catalogue: d.cat }, undefined, [], undefined, undefined, d.epee, false, undefined, undefined, undefined, d.cat);
    expect(res).toMatchObject({ hit: false, advantageTo: 'defenseur' });
    applyAttackResult(banc.getState, banc.setState, d.H, d.v, d.epee, res, { suite: { passe: PASSE } });
    const etapes = draineCascade(banc.getState, 200, (e) => (e.kind === 'localisationDuCritiqueSansTouche' ? deDeLaLocalisation(lieu) : 1));
    expect(etapes).toContain('localisationDuCritiqueSansTouche');
    expect(vivant(d.v.id).criticalWounds ?? 0).toBe(attendues);
    expect(lignes().includes(`(Tête) : ${ECARTEE}`)).toBe(ecartee);
  });
});

describe.each(COEURS)('la fenêtre d’attaque, %s', (coeur) => {
  it('contre le porc, elle n’offre que ce qu’il a, et le réglage refuse le reste', () => {
    const d = ouvrirSur(coeur, 'carcasse-de-porc');
    ouvrirLaFenetre(d);
    expect(fenetreDAttaque(banc.getState())!.localisation!.options.map((o) => o.valeur)).toEqual([null, 'corps', 'brasD', 'jambeD']);
    banc.getState().jetRegler('cascade', 'localisation', 'tete', idDeLAttaque(banc.getState()));
    expect(attaqueEnCours(banc.getState())!.location).toBeNull();
    banc.getState().jetRegler('cascade', 'localisation', 'jambeD', idDeLAttaque(banc.getState()));
    expect(attaqueEnCours(banc.getState())!.location).toBe('jambeD');
  });
});

it('4e, Critique d’un jet forcé dont le dé inversé dit le Bras gauche absent : le choix reste ouvert, sans les absentes (LDB 17 l.68)', () => {
  const d = ouvrirSur('4e', 'orc', COUPEE);
  d.H.resilience = 1;
  d.H.characteristics['capacite-de-combat'] = 60;
  ouvrirLaFenetre(d);
  vi.spyOn(battleRng(), 'int').mockImplementation((_min, max) => max);
  lancerLAttaque(banc.getState());
  banc.getState().jetForcerLaReussite('cascade', idDeLAttaque(banc.getState()));
  banc.getState().jetImposerLeResultat('cascade', 11, idDeLAttaque(banc.getState()));
  const choix = () => fenetreDAttaque(banc.getState())!.critiqueALocaliser;
  expect(choix()!.options.map((o) => o.valeur)).toEqual(['corps', 'brasD', 'jambeD']);
  banc.getState().jetRegler('cascade', 'localisationDuCritique', 'tete', idDeLAttaque(banc.getState()));
  expect(attaqueEnCours(banc.getState())!.result!.critLocation).toBe('aTirer');
  banc.getState().jetRegler('cascade', 'localisationDuCritique', 'corps', idDeLAttaque(banc.getState()));
  expect(choix()!.choisie).toBe('corps');
  vi.restoreAllMocks();
  banc.getState().jetValider('cascade');
  draineCascade(banc.getState);
  expect(60 - vivant(d.v.id).wounds.current).toBeGreaterThan(0);
});

describe('le dé choisi contre une cible sans défense, 5e (CRB 036 l.183)', () => {
  const choisi = (cc: number, coupee: boolean, location?: HitLocation) => {
    const d = ouvrirSur('5e', 'orc', coupee ? COUPEE : {});
    d.H.characteristics['capacite-de-combat'] = cc;
    poserLEtat(d.v, COND.inconscient, 1, d.cat, { auteur: null });
    return resolveMelee(d.H, d.v, d.epee, { attaque: 1 }, location ? { location } : {}, d.cat);
  };
  const CC = [15, 25, 35, 45, 55, 65, 75, 85, 95];

  it('il évite une Localisation absente, à toute valeur', () => {
    const lieux = CC.map((cc) => { const r = choisi(cc, true); return [cc, r.hit, r.location]; });
    expect(lieux.filter(([, hit]) => !hit)).toEqual([]);
    expect(lieux.every(([, , lieu]) => ['corps', 'brasD', 'jambeD'].includes(lieu as string))).toBe(true);
  });

  it('une Localisation visée décide du lieu : le dé reste le meilleur', () => {
    for (const cc of CC) expect(choisi(cc, true, 'corps').attackerRoll, `CC ${cc}`).toBe(choisi(cc, false, 'corps').attackerRoll);
  });
});

describe('ce que le rendu montre d’un coup qui ne touche pas', () => {
  const opposer = (d: Duel, attaque: never, defense: never) => finishMelee(d.H, d.v, d.epee, attaque, defense, 'parade', { catalogue: d.cat }, undefined, [], undefined, undefined, d.epee, false, undefined, undefined, undefined, d.cat);
  /** L'égalité ne laisse aucun vainqueur qu'au cœur 4e : au cœur 5e, l'initiateur l'emporte (CRB 024 l.83). */
  const egal = { roll: 45, target: 60, success: true, sl: 2, isDouble: false, base: 60 } as never;
  it.each([
    ['la Localisation absente', '4e', COUPEE, jet(50), JET_PERDU, 'localisationAbsente', 'manque', 'rate'],
    ['la Localisation absente', '5e', COUPEE, jet(50), JET_PERDU, 'localisationAbsente', 'manque', 'rate'],
    ['le statu quo (LDB 12 l.160)', '4e', {}, egal, egal, 'echangeNeutre', 'manque', 'rate'],
    ['la Parade gagnée', '4e', {}, JET_PERDU, jet(12), 'manque', 'pare', 'defense'],
    ['la Parade gagnée', '5e', {}, JET_PERDU, jet(12), 'manque', 'pare', 'defense'],
  ] as const)('%s, %s', (_nom, coeur, extras, attaque, defense, id, issue, flottant) => {
    const d = ouvrirSur(coeur, 'orc', extras as never);
    const res = opposer(d, attaque, defense);
    expect(res.issue.genre).toBe(id);
    expect(effetDuCoup(() => { appliquer(d, res); })).toMatchObject({ quoi: 'coup', issue, flottants: [{ genre: flottant }] });
  });
});
