import { elanFixe } from '../engine/elan.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { type EntreeDuJournal } from '../engine/journal';
import { describe, it, expect, beforeEach } from 'vitest';
import type { Combatant, Weapon } from '../engine/types';
import { evaluateMissile } from '../engine/testDeMagie';
import { type CastResult } from '../engine/magic';
import { toucheAuJetPose } from '../engine/toucheResolue';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { spawnEnemy } from './monde/spawn';
import { seedBattleRng } from './battleRng';
import { subirLesCritiques } from './critiqueDeNavire.testkit';
import type { CoupDeTouche } from './pendings/critique';
import { createHero } from '../engine/character';
import { findSpellById } from '../data';
import { hasCondition } from '../engine/conditions';
import { avanceEtapeCascade, draineCascade, poseSurDeNonTombe, tirerLesLocalisations } from './cascade.testkit';
import { deDeLaLocalisation } from '../engine/critical.testkit';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { faitsDe } from '../engine/faits';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { sourceDeLaGraine } from './rollSeam';
import { poserLesBlessures } from '../engine/characteristics';
import { COND } from '../engine/etatsNommes';
import { emptyScene } from './monde/sceneNeuve';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/**
 * Critique de coque à l'Équipage : le marin encaisse LE coup qui porte le Critique, calculé contre LUI
 * (MDG 68 l.20 ; LDB 85 l.360-361 ; LDB 14 l.181 ; #1595 c.6228605059 (b), C12).
 */
const CARAC = { 'capacite-de-combat': 31, 'capacite-de-tir': 31, force: 51, endurance: 31, initiative: 31, agilite: 36, dexterite: 36, intelligence: 31, 'force-mentale': 31, sociabilite: 36 };
const perso = (id: string, over: Partial<Combatant> = {}): Combatant => combattantDeTest({
  id, label: id, camp: 'neutre', characteristics: { ...CARAC }, pos: { x: 5, y: 5 },
  skills: [], talents: [], traits: [], conditions: [], activeEffects: [], liveTraits: [], weapons: [], items: [],
  armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 }, wounds: blessuresDeBase(13), advantage: elanFixe(0), ...over,
});
const hache: Weapon = { label: 'Hache', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [] } as unknown as Weapon;
/** CC réussi, DR 2 ; 43 sans double, 44 en double (Coup Critique, LDB 13). */
const jet = (roll: number) => ({ label: 'CC', base: 60, modifier: 0, target: 60, roll, success: verdictFixe(true), sl: drFixe(2), difficulty: 'intermediaire' as const });

const navire = (marin: Combatant): Combatant => {
  const c = spawnEnemy({ vehicule: 'cogue' }, 'nav', { x: 9, y: 5 }, sourceDeLaGraine);
  c.crewIds = [marin.id];
  return c;
};
/** Le combat de `combatants` sous les yeux d'un héros témoin et d'un ennemi debout, comme tout combat du jeu (`lancerLeCombat`) : le journal nomme ce que le groupe voit (#4017), la bataille reste en cours. */
const poser = (combatants: Combatant[]): void => {
  const temoin = perso('temoin', { camp: 'groupe', pos: { x: 6, y: 6 } });
  const adversaire = perso('adversaire', { camp: 'ennemis', pos: { x: 15, y: 15 } });
  banc.setState({
    battle: { combatants: [...combatants, temoin, adversaire], order: combatants.map((c) => c.id), turn: 0, round: 1, acted: false, log: [] } as never,
    party: [...combatants.filter((c) => c.camp === 'groupe'), temoin], scene: emptyScene('scene-test', 20, 20), travelPlan: null, facing: {}, vessel: null,
    journal: [], pendingCascade: null, suspendedCascades: [], pendingFateSave: null,
  } as never);
};
const enJeu = (id: string): Combatant => banc.getState().battle!.combatants.find((c) => c.id === id)!;

/** Le Critique de coque à l'Équipage (d100 de Localisation posé à 5, MDG 68 l.13), porté par `coup` ; rend le journal du combat. */
const critiqueDEquipage = (seed: number, attaquant: Combatant, nav: Combatant, marin: Combatant, coup: CoupDeTouche): EntreeDuJournal[] => {
  poser([attaquant, nav, marin]);
  seedBattleRng(seed);
  const ctx = { attackerId: attaquant.id, attackerKind: attaquant.camp, weapon: 'Hache', coup };
  subirLesCritiques(banc, { coqueId: nav.id, auteurId: attaquant.id, file: ['aTirer'], coup: { ctx, lieu: 'corps', origine: 'coup-critique' } }, { localisation: 5 });
  return banc.getState().battle!.log.map((l) => l.entree);
};
const enMelee = (attaquant: Combatant, nav: Combatant, roll: number, dmgProxy?: { sb: number; size: Combatant['size'] }): CoupDeTouche =>
  ({ mode: 'melee', weapon: hache, res: toucheAuJetPose(attaquant, nav, hache, jet(roll), 2, { deFace: false }, false, dmgProxy) });
/** Ce que le même jet inflige au marin, calculé contre lui hors flux. */
const contreLeMarin = (attaquant: Combatant, marin: Combatant, roll: number, dmgProxy?: { sb: number; size: Combatant['size'] }): number =>
  toucheAuJetPose(attaquant, structuredClone(marin), hache, jet(roll), 2, { deFace: false }, false, dmgProxy).woundsLost ?? 0;

describe("Critique de coque à l'Équipage : le marin encaisse le coup, calculé contre lui", () => {

  it('mêlée sur une coque : les Blessures du marin ne dépendent ni de la Robustesse ni de la Taille de la coque', () => {
    const att = perso('att');
    const marin = perso('marin', { important: true });
    const nav = navire(marin);
    const coup = enMelee(att, nav, 43);
    const surLaCoque = coup.mode === 'melee' ? coup.res.woundsLost ?? 0 : -1;
    const attendu = contreLeMarin(att, marin, 43);
    expect(attendu).toBe(8);
    expect(surLaCoque).not.toBe(attendu);
    const avantCoque = nav.criticalWounds ?? 0;
    const log = critiqueDEquipage(1, att, nav, marin, coup);
    expect(enJeu('marin').wounds.current).toBe(13 - attendu);
    expect(enJeu('marin').criticalWounds ?? 0).toBe(0);
    expect(enJeu('nav').criticalWounds ?? 0, "la coque ne prend pas le Critique d'Équipage").toBe(avantCoque);
    expect(faitsDe(log).filter((f) => f.genre === 'blessures').map((f) => [f.cible, f.valeur]), 'un fait des Blessures que perd le marin').toEqual([['marin', -attendu]]);
    expect(log.filter((l) => l.sorte === 'fait' && l.fait.genre === 'blessures' && l.fait.valeur === 0), 'aucun fait de 0 Blessure').toEqual([]);
  });

  it('attaquant plus grand que le marin : le multiplicateur de Taille joue contre le marin (LDB 85 l.360-361)', () => {
    const ogre = perso('ogre', { size: 'enorme' as Combatant['size'] });
    const marin = perso('marin', { important: true, wounds: blessuresDeBase(40) });
    const nav = navire(marin);
    const attendu = contreLeMarin(ogre, marin, 43);
    expect(attendu).toBeGreaterThan(contreLeMarin(perso('humain'), marin, 43));
    critiqueDEquipage(1, ogre, nav, marin, enMelee(ogre, nav, 43));
    expect(enJeu('marin').wounds.current).toBe(40 - attendu);
  });

  it('Charge montée : la Force et la Taille de la monture portent jusqu’au marin (LDB 14 l.181)', () => {
    const att = perso('att');
    const marin = perso('marin', { important: true, wounds: blessuresDeBase(40) });
    const nav = navire(marin);
    const monture = { sb: 8, size: 'grande' as Combatant['size'] };
    const attendu = contreLeMarin(att, marin, 43, monture);
    expect(attendu).toBeGreaterThan(contreLeMarin(att, marin, 43));
    critiqueDEquipage(1, att, nav, marin, enMelee(att, nav, 43, monture));
    expect(enJeu('marin').wounds.current).toBe(40 - attendu);
  });

  it('Projectile magique : les Dégâts se recalculent contre le marin', () => {
    const mage = perso('mage');
    const marin = perso('marin', { important: true, wounds: blessuresDeBase(40), armour: { tete: 2, brasG: 2, brasD: 2, corps: 2, jambeG: 2, jambeD: 2 } });
    const nav = navire(marin);
    const sort = findSpellById('carreau')!;
    const incantation: CastResult = { cast: true, roll: 21, target: 90, sl: drFixe(4), isCritical: false, isFumble: false };
    const mres = evaluateMissile(mage, nav, sort, incantation);
    const attendu = evaluateMissile(mage, structuredClone(marin), sort, mres).woundsLost ?? 0;
    expect(attendu).toBeGreaterThan(0);
    expect(mres.woundsLost ?? 0).not.toBe(attendu);
    const coup: CoupDeTouche = { mode: 'projectile', touche: { casterId: mage.id, de: mage.id, targetId: nav.id, spell: sort, mres, margeSurLeNi: 0, zoneTalentMod: 0, critWound: false, overcastDamageSteps: 0, overcastDurationSteps: 0, drDOption: 0 } };
    critiqueDEquipage(1, mage, nav, marin, coup);
    expect(enJeu('marin').wounds.current).toBe(40 - attendu);
  });

  it('marin mis à 0, Critique non létal : À Terre, et ses compteurs de Blessure critique (LDB 18 l.15, l.17)', () => {
    const ogre = perso('ogre', { size: 'enorme' as Combatant['size'] });
    const marin = perso('marin', { important: true });
    const nav = navire(marin);
    const avantCoque = nav.criticalWounds ?? 0;
    critiqueDEquipage(1, ogre, nav, marin, enMelee(ogre, nav, 43));
    draineCascade(banc.getState, 200, () => 1);
    const m = enJeu('marin');
    expect(m.wounds.current).toBe(0);
    expect(m.dead ?? false).toBe(false);
    expect(hasCondition(m, COND.aTerre)).toBe(true);
    expect(m.criticalWounds ?? 0).toBeGreaterThan(0);
    expect(m.critEntriesSuffered?.length ?? 0).toBeGreaterThan(0);
    expect(m.tookCriticalThisFight).toBe(true);
    expect(enJeu('nav').criticalWounds ?? 0).toBe(avantCoque);
  });

  it('héros marin tué par le Critique : le Destin est proposé (LDB 17 l.29)', () => {
    const ogre = perso('ogre', { size: 'enorme' as Combatant['size'] });
    const marin = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'Marin', seed: 1 });
    marin.id = 'marin';
    marin.pos = { x: 6, y: 5 };
    marin.fate = 2;
    const nav = navire(marin);
    critiqueDEquipage(1, ogre, nav, marin, enMelee(ogre, nav, 44));
    expect(draineCascade(banc.getState, 200, (e) => (e.kind === 'localisationDuCoup' ? deDeLaLocalisation('tete') : 100), () => 'subir'), 'héros tenu, tête nue : ses dés, puis la Blessure montrée (LDB 18 l.53)').toEqual(['localisationDuCoup', 'deviation', 'critique']);
    expect(banc.getState().pendingFateSave?.heroId).toBe('marin');
    expect(enJeu('marin').criticalWounds ?? 0).toBeGreaterThan(0);
  });

  it('héros marin qui évite le coup à deux Critiques : le Test du premier tombe avec lui (LDB 17 l.32)', () => {
    const ogre = perso('ogre', { size: 'enorme' as Combatant['size'] });
    const marin = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'Marin', seed: 1 });
    Object.assign(marin, { id: 'marin', pos: { x: 6, y: 5 }, fate: 2 });
    poserLesBlessures(marin, { ...marin.wounds, current: 1 });
    const etat = () => { const m = enJeu('marin'); return [m.wounds.current, m.conditions, m.criticalWounds ?? 0, m.traumas ?? []]; };
    critiqueDEquipage(1, ogre, navire(marin), marin, enMelee(ogre, navire(marin), 44));
    tirerLesLocalisations(banc.getState, deDeLaLocalisation('corps'));
    for (const de of [64, 100]) expect(avanceEtapeCascade(banc.getState, poseSurDeNonTombe(de), () => 'subir')).toBe('deviation');
    expect(banc.getState().pendingFateSave, 'chemin : la mort suspendue au Destin').toMatchObject({ heroId: 'marin', source: 'hit' });
    expect(banc.getState().pendingCascade!.participants.filter((x) => x.kind === 'testDeclenche'), 'chemin : le Test du premier Critique en attente').toHaveLength(1);
    banc.getState().fenetreChoisir('destin', 'issue', 'eviter');
    draineCascade(banc.getState, 50, poseSurDeNonTombe(100));
    expect(etat()).toEqual([1, [], 0, []]);
  });

  // MDG 68 l.20 ; LDB 63 l.30
  it.each(['subir', 'devier'])('héros marin dont la fenêtre suspend le coup (%s) : le Critique d’Équipage et chaque Blessure se disent une fois', (choix) => {
    const marin = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'Marin', seed: 1 });
    Object.assign(marin, { id: 'marin', pos: { x: 6, y: 5 }, armour: { ...marin.armour, corps: 2 } });
    const avant = marin.wounds.current;
    const att = perso('att'), nav = navire(marin);
    critiqueDEquipage(1, att, nav, marin, enMelee(att, nav, 44));
    const joues = draineCascade(banc.getState, 200, (e) => (e.kind === 'localisationDuCoup' ? deDeLaLocalisation('corps') : 1), () => choix);
    expect(joues, 'chemin : la fenêtre de Déviation').toContain('deviation');
    const journal = [...banc.getState().battle!.log.map((l) => l.entree), ...banc.getState().journal];
    expect(journal.filter((e) => e.sorte === 'critiqueDeNavire')).toHaveLength(1);
    const perdues = faitsDe(journal).flatMap((f) => (f.genre === 'blessures' && f.cible === 'marin' ? [-f.valeur] : []));
    expect(perdues.length).toBeGreaterThan(0);
    expect(perdues.reduce((n, v) => n + v, 0), 'les Blessures dites sont les Blessures perdues').toBe(avant - enJeu('marin').wounds.current);
  });
});
