import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { elanFixe } from '../engine/elan.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { degatsSubis } from '../engine/repair';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import type { BattleState } from './etatDeBataille';
import { seedBattleRng } from './battleRng';
import { jouerLesTirsDeBordee } from './combat/suiteDuCoup';
import { subirLesCritiques } from './critiqueDeNavire.testkit';
import { draineCascade, draineEtapes, tirerLesLocalisations } from './cascade.testkit';
import { deDeLaLocalisation } from '../engine/critical.testkit';
import { spawnEnemy } from './monde/spawn';
import { toucheAuJetPose } from '../engine/toucheResolue';
import { type AttackResult, type JetDePiece } from '../engine/modeDeCombat';
import { damageArmour } from '../engine/items/usure';
import { hasCondition } from '../engine/conditions';
import { poserLEtat } from '../engine/poseDesEtats';
import type { Combatant, Weapon, ItemInstance, HitLocation } from '../engine/types';
import type { CoupDeTouche } from './pendings/critique';
import { evaluateMissile } from '../engine/testDeMagie';
import { findSpellById } from '../data';
import { LOCALISATIONS_DE_COUP } from '../engine/types';
import { blessuresSurLeProfil, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { faitsDe } from '../engine/faits';
import { campOf } from '../engine/relations';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { PASSE } from './laissezPasser.testkit';
import { sourceDeLaGraine } from './rollSeam';
import { COND } from '../engine/etatsNommes';
import { emptyScene } from './monde/sceneNeuve';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/**
 * Un porteur TENU est consulté quand le Critique naît d'une sous-attaque (LDB 63 l.30) ; LDB 16 l.139.
 * Producteur témoin : la bordée (MDG 73 l.73). Le marin d'un Critique de
 * coque à l'Équipage (MDG 68 l.20) suspend et reprend son seul coup.
 */
const CHARS = { 'capacite-de-combat': 45, 'capacite-de-tir': 45, force: 40, endurance: 40, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 };
const SANS_PA = { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 };
const PA3 = { tete: 3, brasG: 3, brasD: 3, corps: 3, jambeG: 3, jambeD: 3 };
const mk = (camp: Combatant['camp'], id: string, p: Partial<Combatant> = {}): Combatant =>
  (blessuresSurLeProfil({
    id, name: id, label: id, camp, important: true, characteristics: { ...CHARS },
    wounds: blessuresDeBase(20), advantage: elanFixe(0), conditions: [], movement: 4, skills: [], talents: [], traits: [],
    engagedWith: [], pos: { x: 0, y: 0 }, size: 'moyenne', weapons: [], items: [], fate: 0, activeEffects: [], liveTraits: [],
    armour: { ...SANS_PA }, ...p,
  }) as unknown as Combatant);
/** Une pièce PORTÉE sur toutes les Localisations — la Déviation d'un héros la sacrifie (LDB 63 l.30). */
const piece = (): ItemInstance =>
  ({ uid: 'arm1', name: 'Maille', kind: 'armor', equipped: true, pa: 3, locs: [...LOCALISATIONS_DE_COUP], qualities: [] } as unknown as ItemInstance);

function poser(combatants: Combatant[], gmSeat?: number): void {
  const battle = {
    combatants, order: combatants.map((c) => c.id), baseOrder: combatants.map((c) => c.id),
    turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(),
    movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
  } as unknown as BattleState;
  banc.setState({
    battle, mode: 'battle', scene: emptyScene('scene-test', 20, 20), party: combatants.filter((c) => c.camp === 'groupe'), facing: {}, vessel: null,
    journal: [], pendingCascade: null, suspendedCascades: [], pendingFateSave: null,
    net: { ...banc.getState().net, mode: 'local', mySeat: 0, gmSeat },
  } as never);
}
const enJeu = (id: string): Combatant => banc.getState().battle!.combatants.find((c) => c.id === id)!;
const etapes = () => (banc.getState().pendingCascade?.participants ?? []).filter((s) => s.kind === 'deviation');
const choix = (cle: 'devier' | 'subir') => () => cle;

// ── Bordée (MDG 73 l.73) ────────────────────────────────────────────────────────────────────────
const canon: Weapon = { uid: 'canon', label: 'Canon', type: 'distance', damage: { plusBF: false, flat: 8 }, qualities: [] } as unknown as Weapon;
const jetDeBordee = (roll: number, sl: number): JetDePiece => ({ piece: true, label: 'Tir de batterie', base: 0, modifier: 0, target: 0, roll, success: verdictFixe(true), sl: drFixe(sl) });
/** Double réussi : Coup Critique (LDB 13 l.183). */
const coupCritique = (): JetDePiece => jetDeBordee(55, 4);
const coupSimple = (): JetDePiece => jetDeBordee(74, 2);
const totalPA = (c: Combatant): number => Object.values(c.armour).reduce((n, pa) => n + (pa ?? 0), 0);
/** Une bordée sur `cible` : un tir par jet. */
const bordee = (cible: Combatant, tirs: JetDePiece[], gmSeat?: number): boolean => {
  seedBattleRng(424242);
  poser([mk('groupe', 'tireur', { pos: { x: 5, y: 0 } }), cible], gmSeat);
  return jouerLesTirsDeBordee(banc.getState, banc.setState, { passe: PASSE, targetId: cible.id, actedAvant: false, tirs: tirs.map((jet) => ({ tireurId: 'tireur', weapon: canon, issue: { success: jet.success, sl: jet.sl }, de: jet.roll })) });
};
const brute = (p: Partial<Combatant> = {}): Combatant => mk('ennemis', 'brute', { armour: { ...PA3 }, ...p });
const LIEU: HitLocation = 'brasD';
/** PB de la brute après une bordée drainée par `cle`, chaque nouvelle Localisation tirée sur `LIEU`. */
const pbApres = (tirs: JetDePiece[], cle: 'devier' | 'subir'): number => {
  bordee(brute(), tirs, 0);
  draineCascade(banc.getState, 200, (e) => (e.kind === 'localisationDuCoup' ? deDeLaLocalisation(LIEU) : undefined), choix(cle));
  return enJeu('brute').wounds.current;
};

describe('Bordée sur un porteur tenu : la fenêtre de Déviation s’ouvre (LDB 63 l.30)', () => {
  it('ennemi sous siège MJ, PA déviable : étape ouverte, rien d’appliqué, le tir 2 attend la décision', () => {
    expect(bordee(brute(), [coupCritique(), coupSimple()], 0), 'la bordée tient la main').toBe(true);
    tirerLesLocalisations(banc.getState);
    expect(etapes()).toHaveLength(1);
    const b = enJeu('brute');
    expect(b.wounds.current, 'ni le tir 1 ni le tir 2 n’ont porté avant la décision').toBe(20);
    expect(b.criticalWounds ?? 0).toBe(0);
  });

  it('Dévier : PA −1, aucun Critique, Blessures recomptées, et le tir 2 part une fois', () => {
    const tir2 = 20 - pbApres([coupSimple()], 'subir');
    expect(tir2).toBeGreaterThan(0);
    const coup = toucheAuJetPose(mk('groupe', 'tireur'), brute(), canon, coupCritique(), 4, { deFace: false });
    expect(coup.woundsLost, '8 + DR 4 − BE 4 − PA 3').toBe(5);
    const recompte = coup.woundsLost! + 1;
    const devie = pbApres([coupCritique(), coupSimple()], 'devier');
    const b = enJeu('brute');
    expect(b.armour, 'PA −1 à la Localisation du Critique').toEqual({ ...PA3, [LIEU]: 2 });
    expect(b.criticalWounds ?? 0, 'Critique ignoré').toBe(0);
    expect(devie, 'Blessures recomptées à PA −1, puis le tir 2 une seule fois').toBe(20 - recompte - tir2);
  });

  it('Subir : Critique appliqué, PA intacts, et le tir 2 part une fois', () => {
    const tir2 = 20 - pbApres([coupSimple()], 'subir');
    const seul = pbApres([coupCritique()], 'subir');
    const deux = pbApres([coupCritique(), coupSimple()], 'subir');
    const b = enJeu('brute');
    expect(b.criticalWounds ?? 0).toBe(1);
    expect(totalPA(b)).toBe(totalPA(brute()));
    expect(deux).toBe(seul - tir2);
  });

  it('Surpris tombe au premier tir de la bordée, après Dévier comme après Subir (LDB 16 l.139)', () => {
    for (const cle of ['devier', 'subir'] as const) {
      const b = brute();
      poserLEtat(b, COND.surpris, 1, catalogueDuProcessus());
      bordee(b, [coupCritique()], 0);
      draineCascade(banc.getState, 200, undefined, choix(cle));
      expect(hasCondition(enJeu('brute'), COND.surpris), cle).toBe(false);
      const retraits = faitsDe(banc.getState().battle!.log.map((e) => e.entree)).filter((f) => f.genre === 'etat' && f.id === COND.surpris);
      expect(retraits, `${cle} : le retrait dit une fois, après la reprise`).toEqual([{ genre: 'etat', cible: 'brute', camp: campOf(enJeu('brute')), id: COND.surpris, valeur: -1 }]);
    }
  });

  it('contrôle : PNJ non tenu, non déviable → ses dés tombent sans lui, aucune voie offerte, Critique subi', () => {
    bordee(brute({ armour: { ...SANS_PA } }), [coupCritique()]);
    const jouees = draineEtapes(banc.getState, 200, () => null);
    expect(jouees.every((e) => !e.options)).toBe(true);
    expect(enJeu('brute').criticalWounds ?? 0).toBe(1);
  });

  it('héros tenu NON déviable : étape de sévérité sans voies, puis la suite joue une fois', () => {
    const cible = (): Combatant => mk('groupe', 'h1', { pos: { x: 1, y: 0 } });
    expect(bordee(cible(), [coupSimple()])).toBe(false);
    const tir2 = 20 - enJeu('h1').wounds.current;
    expect(bordee(cible(), [coupCritique()])).toBe(true);
    draineCascade(banc.getState);
    const seul = enJeu('h1').wounds.current;
    expect(bordee(cible(), [coupCritique(), coupSimple()])).toBe(true);
    tirerLesLocalisations(banc.getState);
    const [etape] = etapes();
    expect(etape.table, 'le d100 de sévérité se tire dans l’étape').toBeTruthy();
    expect(etape.options, 'rien à sacrifier → aucune voie').toBeUndefined();
    draineCascade(banc.getState);
    expect(enJeu('h1').criticalWounds).toBe(1);
    expect(enJeu('h1').wounds.current).toBe(seul - tir2);
  });
});

// ── Marin d'un Critique de coque à l'Équipage (MDG 68 l.20) ────────────────────────────────────
const hache: Weapon = { label: 'Hache', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [] } as unknown as Weapon;
/** CC réussi, DR 2, 44 en double : Coup Critique (LDB 13). */
const jet = { label: 'CC', base: 60, modifier: 0, target: 60, roll: 44, success: verdictFixe(true), sl: drFixe(2), difficulty: 'intermediaire' as const };
const marinHeros = (pb = 20): Combatant => mk('groupe', 'marin', { pos: { x: 6, y: 5 }, armour: { ...PA3 }, items: [piece()], wounds: blessuresDeBase(20, pb) });
const contre = (att: Combatant, marin: Combatant): AttackResult => toucheAuJetPose(att, structuredClone(marin), hache, jet, 2, { deFace: false }, false);

/** La Localisation du Critique de `nav` tombe sur l'Équipage (d100 5, MDG 68 l.13), sous le coup `coup` de `auteur`. */
const critiqueALEquipage = (auteur: Combatant, nav: Combatant, weapon: string, coup: CoupDeTouche): void =>
  subirLesCritiques(banc, { coqueId: nav.id, auteurId: auteur.id, file: ['aTirer'], coup: { ctx: { attackerId: auteur.id, attackerKind: auteur.camp, weapon, coup }, lieu: 'corps', origine: 'coup-critique' } }, { localisation: 5 });
/** Le Critique de coque à l'Équipage, porté par un coup de hache sur le navire du marin. */
function critiqueDEquipage(marin: Combatant): { att: Combatant; nav: Combatant } {
  const att = mk('ennemis', 'att', { pos: { x: 8, y: 5 } });
  const nav = spawnEnemy({ vehicule: 'cogue' }, 'nav', { x: 9, y: 5 }, sourceDeLaGraine);
  nav.crewIds = [marin.id];
  poser([att, nav, marin]);
  seedBattleRng(1);
  const coup: CoupDeTouche = { mode: 'melee', weapon: hache, res: toucheAuJetPose(att, nav, hache, jet, 2, { deFace: false }, false) };
  critiqueALEquipage(att, nav, hache.label, coup);
  return { att, nav };
}

describe('Marin tenu d’un Critique d’Équipage : sa fenêtre suspend son seul coup (LDB 63 l.30 ; MDG 68 l.20)', () => {
  it('Dévier : PA −1, aucun Critique, Blessures recomptées ; la coque ne prend rien de plus', () => {
    const marin = marinHeros();
    const { att } = critiqueDEquipage(marin);
    tirerLesLocalisations(banc.getState);
    const critsCoque = enJeu('nav').criticalWounds ?? 0;
    expect(etapes(), 'la fenêtre du marin est ouverte').toHaveLength(1);
    expect(enJeu('marin').wounds.current, 'rien d’appliqué avant la décision').toBe(20);
    const touche = contre(att, marin);
    const lieu = touche.location as HitLocation;
    const abime = structuredClone(marin);
    damageArmour(abime, lieu);
    const recompte = toucheAuJetPose(att, abime, hache, jet, 2, { deFace: false }, false).woundsLost ?? 0;
    expect(recompte).toBe((touche.woundsLost ?? 0) + 1);
    expect(draineCascade(banc.getState, 200, undefined, choix('devier'))).toEqual(['deviation']);
    const m = enJeu('marin');
    expect(Object.values(m.items![0].usure ?? {}), 'la Déviation entame un seul Emplacement (LDB 63 l.19)').toEqual([1]);
    expect(Object.values(m.armour).sort()).toEqual([2, 3, 3, 3, 3, 3]);
    expect(m.criticalWounds ?? 0).toBe(0);
    expect(m.wounds.current).toBe(20 - recompte);
    expect(enJeu('nav').criticalWounds ?? 0).toBe(critsCoque);
  });

  it('Subir : Critique appliqué au marin, PA intacts ; la coque ne prend rien de plus', () => {
    const marin = marinHeros();
    const { att } = critiqueDEquipage(marin);
    const critsCoque = enJeu('nav').criticalWounds ?? 0;
    draineCascade(banc.getState, 200, undefined, choix('subir'));
    const m = enJeu('marin');
    expect(m.criticalWounds ?? 0).toBe(1);
    expect(m.critEntriesSuffered).toHaveLength(1);
    expect(faitsDe(banc.getState().battle!.log.map((l) => l.entree))).toContainEqual({ genre: 'blessures', cible: 'marin', camp: 'groupe', valeur: -contre(att, marin).woundsLost! });
    expect(degatsSubis(m.items![0])).toBe(0);
    expect(enJeu('nav').criticalWounds ?? 0).toBe(critsCoque);
  });

  it('LDB 18 l.17 : double et dépassement → deux étapes successives, deux Déviations', () => {
    const marin = marinHeros(2);
    critiqueDEquipage(marin);
    const critsCoque = enJeu('nav').criticalWounds ?? 0;
    expect(draineCascade(banc.getState, 200, undefined, choix('devier'))).toEqual(['localisationDuCoup', 'deviation', 'deviation']);
    const m = enJeu('marin');
    expect(m.criticalWounds ?? 0).toBe(0);
    expect(degatsSubis(m.items![0])).toBe(2);
    expect(faitsDe(banc.getState().battle!.log.map((l) => l.entree)).filter((f) => f.genre === 'blessures' && f.cible === 'marin').map((f) => f.valeur), 'la perte effective, bornée aux PB (#2915)').toEqual([-2]);
    expect(enJeu('nav').criticalWounds ?? 0).toBe(critsCoque);
  });
});

// ── Projectile Coup Critique sur la coque : la Localisation du marin (LDB 18 l.53, l.55 ; MDG 68 l.20) ──
const LIEUX: readonly HitLocation[] = LOCALISATIONS_DE_COUP;
/** Une pièce par Localisation : la Déviation n'entame que celle du lieu du Critique (LDB 63 l.30). */
const piecesParLieu = (): ItemInstance[] =>
  LIEUX.map((l) => ({ uid: `pa-${l}`, name: 'Maille', kind: 'armor', equipped: true, pa: 3, locs: [l], qualities: [] } as unknown as ItemInstance));
/** Le Critique de coque à l'Équipage, porté par un Projectile magique Coup Critique (LDB 46 l.30) sur la coque. */
function critiqueDEquipageAuProjectile(marin: Combatant): { lieuDeTouche: HitLocation | undefined } {
  const mage = mk('ennemis', 'mage', { pos: { x: 8, y: 5 } });
  const nav = spawnEnemy({ vehicule: 'cogue' }, 'nav', { x: 9, y: 5 }, sourceDeLaGraine);
  nav.crewIds = [marin.id];
  poser([mage, nav, marin]);
  const sort = findSpellById('carreau')!;
  const mres = evaluateMissile(mage, nav, sort, { cast: true, roll: 21, target: 90, sl: drFixe(4), isCritical: true, isFumble: false });
  const coup: CoupDeTouche = { mode: 'projectile', touche: { casterId: mage.id, de: mage.id, targetId: nav.id, spell: sort, mres, margeSurLeNi: 0, zoneTalentMod: 0, critWound: true, overcastDamageSteps: 0, overcastDurationSteps: 0, drDOption: 0 } };
  critiqueALEquipage(mage, nav, sort.label, coup);
  return { lieuDeTouche: mres.location };
}

describe('Projectile Coup Critique redirigé sur le marin : sa nouvelle Localisation, tirée une fois, relue au recompte (LDB 18 l.53, l.55 ; MDG 68 l.20)', () => {
  it('la nouvelle Localisation se tire contre le marin, et Dévier entame la pièce de CE lieu', () => {
    const { lieuDeTouche } = critiqueDEquipageAuProjectile(mk('groupe', 'marin', { pos: { x: 6, y: 5 }, items: piecesParLieu(), armour: { ...PA3 } }));
    expect(lieuDeTouche, 'la touche sur la coque porte un autre lieu que le tirage').toBe('brasG');
    tirerLesLocalisations(banc.getState, deDeLaLocalisation('jambeD'));
    expect(etapes().map((s) => s.label), 'la fenêtre du marin nomme le lieu tiré').toEqual(['Blessure critique (Jambe droite)']);
    expect(draineCascade(banc.getState, 200, undefined, choix('devier'))).toEqual(['deviation']);
    const m = enJeu('marin');
    expect(m.criticalWounds ?? 0, 'Critique ignoré').toBe(0);
    expect(Object.fromEntries(m.items!.map((i) => [i.uid, degatsSubis(i)])), 'le recompte relit le lieu tiré')
      .toEqual({ 'pa-tete': 0, 'pa-brasG': 0, 'pa-brasD': 0, 'pa-corps': 0, 'pa-jambeG': 0, 'pa-jambeD': 1 });
  });
});
