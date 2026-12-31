import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import type { Combatant } from '../engine/types';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { draineCascade } from './cascade.testkit';
import { createHero } from '../engine/character';
import { testScene } from '../scenes/scene.testkit';
import { fleeReachable } from './monde/path';
import { stacks } from '../engine/pionsDEtat';
import { hasCondition } from '../engine/conditions';
import { garanti } from '../lib/garanti';
import { intentAllowedFor } from './netOwnership';
import { modalOwnerOf } from './modalArbiter';
import { jetsEnVue } from './jetsEnVue';
import { blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { nomDe } from '../engine/nom';
import { etapeTenue, fuirSousLeCoup } from './rompreLeContact.testkit';
import { startDisengage } from './rompreLeContact';
import { defenseEnCours } from './combat/oppositionDuCoup';
import { poserLesBlessures } from '../engine/characteristics';
import { poserLInventaire } from '../engine/items/pose';
import { COND } from '../engine/etatsNommes';
import { emptyScene } from './monde/sceneNeuve';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE) }); });

describe('fleeReachable — Fuite dans la direction OPPOSÉE à l’adversaire (LDB 15 l.68)', () => {
  const scene = emptyScene('scene-test', 14, 14);
  const has = (m: Map<string, number>, x: number, y: number) => m.has(`${x},${y}`);
  it('exclut les cases qui RAPPROCHENT de l’adversaire, garde celles qui s’en éloignent', () => {
    const m = fleeReachable(scene, { x: 6, y: 6 }, { x: 6, y: 4 }, 4, { blocked: new Set() }); // adversaire au NORD (Tchebychev 2)
    expect(has(m, 6, 9)).toBe(true); // plein SUD : s'éloigne → permise
    expect(has(m, 6, 5)).toBe(false); // vers le NORD : rapproche → exclue
    expect(has(m, 6, 4)).toBe(false); // la case du foe : exclue
    expect(has(m, 8, 6)).toBe(true); // latérale à distance égale (Tchebychev 2) : ne rapproche pas → permise
  });
  it('bornée au range de Course passé', () => {
    const m = fleeReachable(scene, { x: 6, y: 6 }, { x: 6, y: 4 }, 4, { blocked: new Set() });
    expect(has(m, 6, 6)).toBe(true); // origine
    expect(has(m, 6, 12)).toBe(false); // 6 cases au sud > range 4 → hors de portée
  });
});

// Fuite (LDB 15 l.63-68) : le coup dans le dos, puis le Test que doit le fuyard touché, deux étapes de la cascade.
describe('La Fuite, jouée par la cascade (LDB 15 l.63-68)', () => {
  const live = (id: string) => garanti(banc.getState().battle?.combatants.find((c) => c.id === id), id, 'combattant');
  const tenue = (kind: 'coupDansLeDos' | 'toucheEnFuyant') => garanti(etapeTenue(banc.getState(), kind), kind, 'étape tenue');
  /** Combien de fois le journal dit que `fuyard` rompt l'Engagement avec `frappeur`. */
  const gestesDeFuite = (frappeur: Combatant, fuyard: Combatant) => banc.getState().battle!.log.filter((l) => l.entree.sorte === 'geste'
    && l.entree.acteur?.id === fuyard.id && l.entree.geste.verbe === 'seDesengager' && l.entree.geste.voie === 'fuite' && l.entree.geste.cible.id === frappeur.id).length;

  /** Le combat ouvert de `n` héros, au tour de celui qu'`auTour` désigne. */
  function ouvrir(n: 1 | 2, seed: number) {
    const party = ['A', 'B'].slice(0, n).map((label, i) => createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label, seed: i + 1 }));
    banc.setState({ party });
    banc.getState().ensemencerLeTirage(seed);
    banc.getState().lancerLaScene(testScene());
    banc.getState().lancerLeCombat('enc-mutants');
    banc.getState().fenetreValider('debutDuRound');
    banc.abandonner();
    const { combatants } = banc.getState().battle!;
    return { heros: combatants.filter((c) => c.camp === 'groupe'), ennemis: combatants.filter((c) => c.camp === 'ennemis') };
  }

  /** `fuyard` et `frappeur` au contact l'un de l'autre, seuls Engagés, au tour du fuyard dont l'Action est `acted`. */
  function auContact(fuyard: Combatant, frappeur: Combatant, { acted = false } = {}) {
    frappeur.pos = { x: 6, y: 10 };
    fuyard.pos = { x: 7, y: 10 };
    frappeur.engagedWith = [fuyard.id];
    fuyard.engagedWith = [frappeur.id];
    const b = banc.getState().battle!;
    banc.setState({ battle: { ...b, turn: b.order.indexOf(fuyard.id), acted, movementUsed: 0, action: null } });
  }

  /** `fuyard` choisit la Fuite ; un frappeur joué choisit de frapper. */
  function fuir(fuyard: Combatant) {
    startDisengage(banc.getState, banc.setState, fuyard);
    if (etapeTenue(banc.getState(), 'desengagement')) fuirSousLeCoup(banc.getState);
  }

  /** Un héros qui fuit devant un ennemi qui le touche à coup sûr. */
  function devantLEnnemi(seed = 2) {
    const { heros: [fuyard], ennemis: [frappeur] } = ouvrir(1, seed);
    frappeur.characteristics['capacite-de-combat'] = 90;
    poserLesBlessures(fuyard, blessuresDeBase(40, 40, fuyard));
    auContact(fuyard, frappeur);
    return { fuyard, frappeur };
  }

  /** Deux héros Engagés l'un contre l'autre (allié sous Frénésie, charme), l'un fuyant l'autre, sans armure. */
  function duelHeros(seed: number) {
    const { heros: [frappeur, fuyard] } = ouvrir(2, seed);
    poserLInventaire(fuyard, (fuyard.items ?? []).filter((i) => i.kind !== 'armor'));
    fuyard.armour = { tete: 0, corps: 0, brasG: 0, brasD: 0, jambeG: 0, jambeD: 0 };
    poserLesBlessures(fuyard, blessuresDeBase(60, 60, fuyard));
    auContact(fuyard, frappeur);
    return { frappeur, fuyard };
  }

  /** Jette le coup dans le dos au dé `de`, puis le porte. */
  function porterLeCoup(de: number) {
    const { id } = tenue('coupDansLeDos');
    banc.getState().jetLancer('cascade', id);
    banc.getState().jetImposerLeResultat('cascade', de, id);
    banc.getState().jetValider('cascade');
  }

  /** Jette le Test du fuyard touché au dé `de`, sans le valider. */
  function jeterLaTouche(de: number) {
    const { id } = tenue('toucheEnFuyant');
    banc.getState().jetLancer('cascade', id);
    banc.getState().jetImposerLeResultat('cascade', de, id);
    return id;
  }

  it('le coup de l’ennemi se porte sans fenêtre, le fuyard touché jette son Test en face, puis il part', () => {
    const { fuyard, frappeur } = devantLEnnemi();
    fuir(fuyard);

    expect(live(fuyard.id).wounds.current, 'le coup est porté').toBeLessThan(40);
    expect(live(fuyard.id).engagedWith, 'la Fuite attend le Test').toEqual([frappeur.id]);
    const { id, actorId } = tenue('toucheEnFuyant');
    expect(actorId).toBe(fuyard.id);
    const [vue] = jetsEnVue(banc.getState());
    expect(vue.lignes.map((l) => l.genre === 'test' && [l.qui, l.jet !== null])).toEqual([[fuyard.id, false], [frappeur.id, true]]);

    banc.getState().jetLancer('cascade', id);
    banc.getState().jetValider('cascade');
    expect(banc.getState().pendingCascade).toBeNull();
    expect(live(fuyard.id).engagedWith).toEqual([]);
    expect(banc.getState().battle!.reachable.size).toBeGreaterThan(0);
    expect(gestesDeFuite(frappeur, fuyard)).toBe(1);
  });

  it('un DR ajouté par Chance ôte un État Brisé sans changer l’échec (LDB 17 l.24 ; LDB 12 l.11 ; LDB 15 l.66)', () => {
    const { fuyard } = devantLEnnemi();
    fuyard.fortune = 2;
    fuir(fuyard);
    const id = jeterLaTouche(95);
    const rate = tenue('toucheEnFuyant').result;
    banc.getState().jetAjouterUnDR('cascade', id);
    expect(tenue('toucheEnFuyant').result).toMatchObject({ success: false, sl: rate!.sl! + 1 });
    expect(live(fuyard.id).fortune).toBe(1);
    banc.getState().jetValider('cascade');
    const brises = 1 - (rate!.sl! + 1);
    expect(stacks(live(fuyard.id), COND.brise)).toBe(brises);
    const dits = banc.getState().battle!.log.filter((e) => e.entree.sorte === 'fait' && e.entree.fait.genre === 'etat' && e.entree.fait.id === COND.brise);
    expect(dits.map((e) => [e.kind, e.entree]), 'dits UNE fois par leur fait').toMatchObject([
      ['peur', { sorte: 'fait', nom: nomDe(fuyard), fait: { genre: 'etat', cible: fuyard.id, camp: 'groupe', id: COND.brise, valeur: brises } }],
    ]);
  });

  it('un coup manqué ne doit aucun Test : le fuyard part aussitôt', () => {
    const { fuyard } = duelHeros(3);
    fuir(fuyard);
    porterLeCoup(98);
    expect(banc.getState().pendingCascade).toBeNull();
    expect(live(fuyard.id).wounds.current).toBe(60);
    expect(live(fuyard.id).engagedWith).toEqual([]);
    expect(banc.getState().battle!.reachable.size).toBeGreaterThan(0);
  });

  it('un double réussi dans le dos est un Coup Critique (LDB 13 l.183)', () => {
    const { frappeur, fuyard } = duelHeros(3);
    frappeur.characteristics['capacite-de-combat'] = 60;
    fuir(fuyard);
    porterLeCoup(11);
    draineCascade(banc.getState);
    expect(live(fuyard.id).criticalWounds ?? 0).toBeGreaterThan(0);
    expect(banc.getState().pendingCascade).toBeNull();
  });

  it('des Blessures au-delà de celles qui restent : Blessure critique et À Terre (LDB 13 l.161)', () => {
    const { frappeur, fuyard } = duelHeros(4);
    frappeur.characteristics['capacite-de-combat'] = 60;
    poserLesBlessures(fuyard, blessuresDeBase(30, 1, fuyard));
    fuir(fuyard);
    porterLeCoup(12);
    draineCascade(banc.getState);
    const f = live(fuyard.id);
    expect(gestesDeFuite(frappeur, fuyard)).toBe(1);
    expect(f.wounds.current).toBeLessThanOrEqual(0);
    expect(f.criticalWounds ?? 0).toBeGreaterThan(0);
    expect(hasCondition(f, COND.aTerre)).toBe(true);
  });

  it('un ennemi qui fuit un ennemi : tout se joue d’office, l’applicateur d’attaque compris', () => {
    const { ennemis: [fuyard, frappeur] } = ouvrir(1, 6);
    frappeur.characteristics['capacite-de-combat'] = 90;
    const avant = fuyard.wounds.current;
    auContact(fuyard, frappeur, { acted: true });
    fuir(fuyard);
    expect(banc.getState().pendingCascade).toBeNull();
    expect(live(fuyard.id).wounds.current).toBeLessThan(avant);
    expect(banc.getState().battle!.log.some((e) => e.kind === 'attaque' && e.actorId === frappeur.id)).toBe(true);
    expect(live(fuyard.id).engagedWith).toEqual([]);
    expect(banc.getState().battle!.log.map((e) => e.entree), 'le Test du fuyard').toContainEqual(expect.objectContaining({ sorte: 'jet', camp: expect.objectContaining({ nom: fuyard.label }) }));
  });

  // LDB 14 l.9 ; LDB 85 l.362
  it('coup dans le dos d’un héros plus grand : le balayage suit, l’Action rendue à sa fermeture', () => {
    const { heros: [H], ennemis: [E1, E2, ...reste] } = ouvrir(1, 2);
    for (const e of reste) e.dead = true;
    H.size = 'grande';
    H.characteristics['capacite-de-combat'] = 90;
    for (const e of [E1, E2]) poserLesBlessures(e, blessuresDeBase(60, 60, e));
    auContact(E1, H, { acted: true });
    E2.pos = { x: 5, y: 10 };
    E2.engagedWith = [H.id];
    H.engagedWith = [E1.id, E2.id];
    fuir(E1);
    if (etapeTenue(banc.getState(), 'frapperLesFuyards')) draineCascade(banc.getState, 1);
    porterLeCoup(12);
    const pc = banc.getState().pendingCleave;
    expect(pc?.attackerId, 'le balayage est offert').toBe(H.id);
    expect(pc?.hitIds).toEqual([E1.id]);
    expect(pc?.count, 'aucun enchaînement consommé').toBe(0);
    banc.getState().fenetreFermer('frappeMortelle');
    draineCascade(banc.getState);
    expect(live(E1.id).engagedWith).toEqual([]);
    expect(banc.getState().battle!.acted, 'attaque GRATUITE : l’Action du fuyard retrouve sa valeur').toBe(true);
  });

  // LDB 15 l.63 ; LDB 85 l.362
  it('IA plus grande qui frappe dans le dos un héros en fuite : le balayage suit', () => {
    const { heros: [fuyard, voisin], ennemis: [E, ...reste] } = ouvrir(2, 2);
    for (const e of reste) e.dead = true;
    E.size = 'enorme';
    E.characteristics['capacite-de-combat'] = 90;
    for (const h of [fuyard, voisin]) poserLesBlessures(h, blessuresDeBase(60, 60, h));
    auContact(fuyard, E);
    voisin.pos = { x: 5, y: 10 };
    voisin.engagedWith = [E.id];
    E.engagedWith = [fuyard.id, voisin.id];
    fuir(fuyard);
    for (let i = 0; i < 10 && !defenseEnCours(banc.getState()); i++) draineCascade(banc.getState, 1);
    expect(defenseEnCours(banc.getState())?.attackerId, 'le frappeur enchaîne').toBe(E.id);
    expect(defenseEnCours(banc.getState())?.defenderId).toBe(voisin.id);
  });

  // LDB 63 l.30 ; LDB 15 l.68
  it('fuyard armuré : son choix de dévier vient d’abord, son Test ensuite, puis il part', () => {
    const { frappeur, fuyard } = duelHeros(7);
    frappeur.characteristics['capacite-de-combat'] = 60;
    fuyard.armour = { tete: 2, corps: 2, brasG: 2, brasD: 2, jambeG: 2, jambeD: 2 };
    fuir(fuyard);
    porterLeCoup(33);
    draineCascade(banc.getState, 1);
    const deviation = garanti(etapeTenue(banc.getState(), 'deviation'), 'deviation', 'étape tenue');
    expect(live(fuyard.id).engagedWith).toEqual([frappeur.id]);
    expect(stacks(live(fuyard.id), COND.brise)).toBe(0);
    banc.getState().jetLancer('cascadeTirage', deviation.id);
    banc.getState().jetRegler('cascade', 'choix', 'subir', deviation.id);
    banc.getState().jetValider('cascade');
    for (let i = 0; i < 6 && !etapeTenue(banc.getState(), 'toucheEnFuyant'); i++) draineCascade(banc.getState, 1);
    expect(live(fuyard.id).criticalWounds ?? 0).toBeGreaterThan(0);
    jeterLaTouche(96);
    const sl = tenue('toucheEnFuyant').result!.sl!;
    draineCascade(banc.getState);
    expect(gestesDeFuite(frappeur, fuyard)).toBe(1);
    expect(stacks(live(fuyard.id), COND.brise)).toBe(1 - sl);
    expect(live(fuyard.id).engagedWith).toEqual([]);
    expect(banc.getState().battle!.reachable.size).toBeGreaterThan(0);
  });

  // LDB 15 l.63
  it('frappeur avec un arc en main : le coup dans le dos reste un Test de Corps à corps', () => {
    const { frappeur, fuyard } = duelHeros(10);
    frappeur.weapons = [{ name: 'Arc', label: 'Arc', type: 'distance', damage: { plusBF: false, flat: 4 }, qualities: [], range: 60 }] as never;
    fuir(fuyard);
    expect(tenue('coupDansLeDos').teste?.skill?.id).toBe('corps-a-corps');
    porterLeCoup(12);
    const { log } = banc.getState().battle!;
    expect(log.some((e) => e.kind === 'attaque' && e.actorId === frappeur.id)).toBe(true);
    expect(log.some((e) => e.kind === 'tir')).toBe(false);
  });

  it('coop : le coup est au siège du frappeur, le Test à celui du fuyard', () => {
    const { frappeur, fuyard } = duelHeros(8);
    frappeur.characteristics['capacite-de-combat'] = 60;
    banc.setState({ net: { ...banc.getState().net, mode: 'hote', mySeat: 0, ownership: { [frappeur.id]: 1 } } });
    fuir(fuyard);
    const coup = tenue('coupDansLeDos').id;
    expect(modalOwnerOf(banc.getState())).toBe(frappeur.id);
    expect([0, 1].map((siege) => intentAllowedFor(banc.getState(), siege, 'jetLancer', ['cascade', coup]))).toEqual([false, true]);
    porterLeCoup(12);
    const touche = tenue('toucheEnFuyant').id;
    expect(modalOwnerOf(banc.getState())).toBe(fuyard.id);
    expect([0, 1].map((siege) => intentAllowedFor(banc.getState(), siege, 'jetLancer', ['cascade', touche]))).toEqual([true, false]);
  });

  it('au siège du MJ, le frappeur ennemi rend la main au fuyard', () => {
    const { fuyard, frappeur } = devantLEnnemi(9);
    banc.setState({ net: { ...banc.getState().net, mode: 'hote', mySeat: 0, gmSeat: 0 } });
    fuir(fuyard);
    draineCascade(banc.getState);
    expect(banc.getState().pendingCascade).toBeNull();
    expect(gestesDeFuite(frappeur, fuyard)).toBe(1);
  });
});
