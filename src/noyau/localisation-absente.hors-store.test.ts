/**
 * La Localisation absente (op passive `localisationAbsente`) au coup d'arme : le coup dont la Localisation finale manque à
 * sa cible rate (`jugerLaLocalisation`), sans Avantage, effet à la touche ni Critique « malgré la défaite ».
 * EERC 030 l.39 ; EDOC 12 l.102 ; LDB 18 l.53, l.55 ; CRB 038 l.51-53
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { battleRng } from './battleRng';
import { draineCascade } from './cascade.testkit';
import { heroFaceAUnEnnemi } from './combatDeTest.testkit';
import { applyAttackResult, faitsAuJet, frapperLeMarin, openAttackCascade, resolveAttack } from './combatFlow';
import { avantagesAuJet } from './combat/advantagePool';
import { spawnEnemy, type SpawnExtras } from './monde/spawn';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { composerLeJeu } from '../hote/catalogue';
import { texteRedige } from '../hote/journal.testkit';
import { coupAuJet, finishMelee, localisationsAbsentes, rederivePassiveAttack, resolveMelee, type AttackResult } from '../engine/combat';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { COND, hasCondition, poserLEtat } from '../engine/conditions';
import { deDeLaLocalisation } from '../engine/critical.testkit';
import { deSelonLaPlage } from '../engine/dice.testkit';
import { elanDe } from '../engine/elan';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { choisirApparenceDObjet, itemFromTrappingById, recomputeLoadout, weaponFromItem } from '../engine/items';
import { findTrappingById } from '../data';
import { testScene } from '../scenes/test-fixture';
import type { Combatant, HitLocation, Weapon } from '../engine/types';

const COEURS = ['4e', '5e'] as const;
type Coeur = (typeof COEURS)[number];

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE) }); });

const vivant = (id: string): Combatant => banc.getState().battle!.combatants.find((c) => c.id === id)!;
const entrees = () => banc.getState().battle!.log.map((l) => l.entree);
const lignes = (): string => entrees().map((e) => texteRedige(e)).join('\n');

/** Une victime au contact du héros, telle que le jeu la fait naître, à 60 Blessures. */
function ouvrirSur(coeur: Coeur, quoi: string, { traits = [], regles = {}, ...extras }: { traits?: { id: string }[]; regles?: Record<string, string | boolean>; mutations?: readonly string[] } & SpawnExtras = {}) {
  const cat = composerLeJeu({ coeur, regles: { ...SANS_DEROUTE, 'combat-mort-subite': 'off', 'combat-deviation-critique': false, ...regles } });
  banc = ouvrirLeBanc({ catalogue: cat });
  const { H, E } = heroFaceAUnEnnemi(banc, testScene());
  const v = spawnEnemy({ presetCreature: entreeDe('creatures', quoi, cat)!, presetId: quoi }, E.id, { ...E.pos! }, extras, cat);
  v.traits = [...(v.traits ?? []), ...traits] as never;
  v.wounds = blessuresDeBase(60, 60, v);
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
  applyAttackResult(banc.getState, banc.setState, H, v, w, res);
  const etapes = draineCascade(banc.getState, 200, (e) => (e.kind === 'localisationDuCoup' ? deDeLaLocalisation(second) : 1));
  const apres = vivant(v.id);
  return {
    apres, etapes, perdues: 60 - apres.wounds.current, critiques: apres.criticalWounds ?? 0,
    gains: [elanDe(vivant(H.id)) - elans[0], elanDe(apres) - elans[1]],
  };
}
const RATE = (lieu: string) => new RegExp(`touche .+ \\(${lieu}\\), mais cette Localisation est absente : le coup rate\\.`);
const ECARTEE = 'la Blessure critique est écartée.';

describe.each(COEURS)('la carcasse de porc, %s (EERC 030 l.39)', (coeur) => {
  /** Le jet d'épée posé à `roll`, de la fenêtre d'attaque au journal. */
  function jouer(roll: number) {
    const d = ouvrirSur(coeur, 'carcasse-de-porc');
    const simple = d.objet('arme-simple', 'epee');
    d.H.items = [simple];
    d.H.loadouts = [{ id: 'l', main: simple.uid }] as never;
    d.H.activeLoadoutId = 'l';
    recomputeLoadout(d.H, d.cat);
    d.H.characteristics['capacite-de-combat'] = 95;
    const elans = [elanDe(d.H), elanDe(d.v)];
    openAttackCascade(banc.getState, banc.setState, { attackerId: d.H.id, targetId: d.v.id, location: null, result: null }, 'Attaque', 'action/attaquer');
    banc.getState().jetLancer('attaque');
    // La défense du porc se rejette à chaque pose : le jet qui la perd reste.
    for (let i = 0; i < 40 && (i === 0 || banc.getState().pendingAttack!.result!.issue.id === 'manque'); i++) banc.getState().jetImposerLeResultat('attaque', roll);
    const res = banc.getState().pendingAttack!.result!;
    banc.getState().jetValider('attaque');
    const etapes = draineCascade(banc.getState);
    return { res, etapes, perdues: 60 - vivant(d.v.id).wounds.current, gains: [elanDe(vivant(d.H.id)) - elans[0], elanDe(vivant(d.v.id)) - elans[1]] };
  }

  it('un jet réussi de 50 touche la Tête et rate, de la fenêtre au journal, sans rien ni pour personne', () => {
    const { res, etapes, perdues, gains } = jouer(50);
    expect(res.attackerDetail).toMatchObject({ roll: 50, success: true });
    expect(res).toMatchObject({ hit: false, advantageTo: null, woundsLost: 0, critical: false, issue: { id: 'localisationAbsente', lieu: 'tete' } });
    expect([perdues, gains]).toEqual([0, [0, 0]]);
    expect(etapes).not.toContain('jetDeMaladresse');
    expect(lignes()).toMatch(RATE('Tête'));
  });

  it('un jet réussi de 05 touche le Corps et blesse à l’épée', () => {
    const { res, perdues } = jouer(5);
    expect(res).toMatchObject({ hit: true, location: 'corps', issue: { id: 'touche' } });
    expect(perdues).toBeGreaterThan(0);
    expect(lignes()).not.toContain('absente');
  });

  it('seuls la Tête, le Bras gauche et la Jambe gauche manquent', () => {
    const touches = ([[50, 'tete'], [1, 'brasG'], [52, 'brasD'], [5, 'corps'], [8, 'jambeG'], [9, 'jambeD']] as const).map(([roll, lieu]) => {
      const res = frapper(ouvrirSur(coeur, 'carcasse-de-porc'), roll);
      expect(res.issue.id === 'localisationAbsente' ? res.issue.lieu : res.location).toBe(lieu);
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
    expect(res).toMatchObject({ hit: false, advantageTo: null, issue: { id: 'localisationAbsente' }, defenderDetail: { success: false } });
    expect(faitsAuJet(banc.getState(), res, d.epee, d.H, d.v, false, false)).toEqual([]);
    expect(appliquer(d, res)).toMatchObject({ perdues: 0, critiques: 0, gains: [0, 0] });
  });

  it('le tir réussi à la Tête du porc engagé avec un allié ne touche jamais l’allié (LDB 14 l.116 ; CRB 036 l.203)', () => {
    const d = ouvrirSur(coeur, 'carcasse-de-porc');
    const allie = combattantDeTest({ id: 'allie', kind: 'heros', pos: { x: 12, y: 10 }, engagedWith: [d.v.id] });
    d.v.engagedWith = ['allie'];
    d.H.pos = { x: 6, y: 10 };
    d.H.characteristics['capacite-de-tir'] = 95;
    const b = banc.getState().battle!;
    banc.setState({ battle: { ...b, combatants: [d.H, d.v, allie], order: [d.H.id, d.v.id, 'allie'], turn: 0 } });
    vi.spyOn(battleRng(), 'int').mockImplementation((min, max) => (max === 100 ? 50 : min));
    const tir = resolveAttack(banc.getState, d.H, d.v, d.arme('arc'))!;
    expect(tir.victim).toBeUndefined();
    expect(tir.res).toMatchObject({ hit: false, attackerDetail: { success: true }, issue: { id: 'localisationAbsente', lieu: 'tete' } });
  });

  it('le tir dans le tas qui vise le porc frappe la victime tirée, à sa propre Localisation (LDB 14 l.106)', () => {
    const d = ouvrirSur(coeur, 'carcasse-de-porc');
    const orc = spawnEnemy({ presetCreature: entreeDe('creatures', 'orc', d.cat)!, presetId: 'orc' }, 'orc', { x: 12, y: 10 }, undefined, d.cat);
    d.H.pos = { x: 6, y: 10 };
    d.H.characteristics['capacite-de-tir'] = 95;
    const b = banc.getState().battle!;
    banc.setState({ battle: { ...b, combatants: [d.H, d.v, orc], order: [d.H.id, d.v.id, 'orc'], turn: 0 } });
    vi.spyOn(battleRng(), 'int').mockImplementation((_min, max) => (max === 100 ? 50 : max));
    const tir = resolveAttack(banc.getState, d.H, d.v, d.arme('arc'), undefined, false, true)!;
    expect(tir.victim?.id).toBe('orc');
    expect(tir.res).toMatchObject({ hit: true, location: 'tete' });
  });

  it('le marin que frappe le Critique d’Équipage suit la même règle, et le journal le dit (MDG 13 l.584)', () => {
    const d = ouvrirSur(coeur, 'orc', COUPEE);
    const porte = rederivePassiveAttack(d.H, combattantDeTest({ id: 'coque' }), d.epee, jet(50), 'melee', { catalogue: d.cat });
    const dites = frapperLeMarin(banc.getState, banc.setState, { attackerId: d.H.id, coup: { mode: 'melee', weapon: d.epee, res: porte } }, d.v);
    expect(dites.map((e) => texteRedige(e)).join()).toMatch(RATE('Tête'));
    expect(vivant(d.v.id).wounds.current).toBe(60);
  });
});

describe('le mutant Sans tête au cœur 4e : le second tirage décide du coup (LDB 18 l.53, l.55 ; EDOC 12 l.102)', () => {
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
      const pretre = combattantDeTest({ id: 'pretre', kind: 'ennemi', pos: { x: 14, y: 10 } });
      pretre.wounds = blessuresDeBase(60, 60, pretre);
      const b = banc.getState().battle!;
      banc.setState({ battle: { ...b, combatants: [...b.combatants, pretre] } });
      d.v.activeEffects = [{ label: 'Martyr', bonus: 0, duration: { scale: 'rounds', left: 4 }, martyrGuard: 'pretre' }] as never;
      appliquer(d, frapper(d, 44), second);
      return 60 - vivant('pretre').wounds.current > 0;
    });
    expect(perdues).toEqual([false, true]);
  });

  it('Inconscient sous « mort-auto », il ne meurt que si le tirage trouve une Localisation (LDB 16 l.113)', () => {
    const morts = (['tete', 'corps'] as const).map((second) => {
      const d = ouvrirSur('4e', 'orc', { ...SANS_TETE, regles: { 'combat-cible-inconsciente': 'mort-auto' } });
      poserLEtat(d.v, COND.inconscient, 1, d.cat, { auteur: null });
      const res = resolveMelee(d.H, d.v, d.epee, deSelonLaPlage((min, max) => (max === 100 ? 5 : min)), {}, d.cat);
      expect(res).toMatchObject({ autoKill: true, critLocation: 'aTirer' });
      return !!appliquer(d, res, second).apres.dead;
    });
    expect(morts).toEqual([false, true]);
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
    expect(res).toMatchObject({ hit: false, issue: { id: 'localisationAbsente', lieu: 'brasG' } });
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
