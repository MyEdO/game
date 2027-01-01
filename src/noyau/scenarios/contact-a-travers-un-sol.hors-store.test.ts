import { describe, it, expect, beforeEach } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc } from '../banc.testkit';
import { MELEE, ouvrirLeDuel } from '../combatDeTest.testkit';
import { testScenarios } from '../../scenes/test-scenarios';
import { idsDeTest } from '../../engine/idsDeTest.testkit';
import { distanceDeContact, footprintChebyshev } from '../monde/footprint';
import { distanceDeCombat } from '../monde/lineOfSight';
import { positionPosee } from '../monde/poseDuCorps';
import { STEP_MAX_M } from '../monde/relief';
import { heightAt, plafondDe, setTileCollapsed, tileAt, type Scene } from '../monde/scene';
import { addLayer, paintTiles } from '../sceneEdit/terrain';
import { paintHeight } from '../sceneEdit/murs';
import { advanceTurn } from '../combat/passageDuTour';
import { aiAvailableFreeAttack } from '../combat/attaque';
import { attackEnv } from '../combat/environnement';
import { attackPlan } from '../combat/resolution';
import { buildAiInput } from '../combat/vueIA';
import { collapseStructure } from '../combat/critiqueDeStructure';
import { cliquerSurLeCombattant } from '../combatOrParty.testkit';
import { hoverTargeting } from '../targeting';
import { effectifAuContactParmi } from '../combat/surnombre';
import { ligneDeRegle, refDeRegle } from '../../engine/reglesChiffrees';
import { ligneDe } from '../../engine/modLine.testkit';
import { isVehicle } from '../../engine/coque';
import { engage } from '../../engine/engagement';
import type { Combatant } from '../../engine/types';
import { defenseEnCours } from '../combat/oppositionDuCoup';
import { attaqueEnCours } from '../combat/attaqueEnCours';
import { lancerLAttaque } from '../attaque.testkit';
import { poserLesBlessures } from '../../engine/characteristics';
import { emptyScene } from '../monde/sceneNeuve';

/**
 * #4090 : deux combattants que sépare un sol plein ne sont pas au contact. LDB 13 l.114 ; LDB 15 l.12 ; LDB 14 l.67.
 * Scènes réelles chargées par le jeu (`lancerLaScene`, ponts des navires posés), combattants posés par `placeCombatant`.
 */
let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE) }); });

const duel = (scenarioId: string, encId: string, tiers?: 'groupe' | 'ennemis') =>
  ouvrirLeDuel(banc, testScenarios.find((s) => s.id === scenarioId)!.construire(idsDeTest, banc.getState().catalogue), encId, tiers);

/** Une mêlée offerte à `A` contre `B` qui se joue à travers un sol : l'attaque directe, ou une arrivée (Charge,
 *  déplacement puis attaque) d'où `A`, posé là, n'est pas au contact de `B`. */
const melee = (A: Combatant, B: Combatant): { offerte: boolean; aTraversLeSol: boolean } => {
  const plan = attackPlan(banc.getState, A, B);
  if (plan.kind === 'bloque') return { offerte: false, aTraversLeSol: false };
  if (plan.kind === 'attaque') return { offerte: true, aTraversLeSol: distanceDeContact(banc.getState().scene, A, B) > 1 };
  const arrivee = { ...A, pos: positionPosee(banc.getState().scene, plan.dest) };
  return { offerte: true, aTraversLeSol: distanceDeContact(banc.getState().scene, arrivee, B) !== 1 };
};
const offert = (A: Combatant, B: Combatant) => melee(A, B).offerte;
/** Le tour de `A`, son Action prise : celui où sa gratuite d'Arme de Frénésie part (LDB 21 l.33). */
const sonTourActionPrise = (A: Combatant): void => {
  const b = banc.getState().battle!;
  banc.setState({ battle: { ...b, turn: b.order.indexOf(A.id), acted: true } });
};

/** La cale de la barge d'embuscade-fluviale : ses cases (4..5,9..11,0) et (6..7,10,0), à -0,6 m, sous le pont à 0,8 m de la
 *  couche 1, hors la trappe (4,10). */
describe('#4090 — la barge d’embuscade-fluviale : sa cale sous son pont', () => {
  it('cale (5,11,0) et pont (5,11,1) : ni mêlée offerte, ni Surnombre, ni attaque gratuite', () => {
    const { H, E, poser } = duel('embuscade-fluviale', 'enc-fluvial');
    poser(E, { x: 5, y: 11, z: 0 });
    poser(H, { x: 5, y: 11, z: 1 });
    expect(distanceDeContact(banc.getState().scene, E, H), 'la cale est sous le pont').toBe(Infinity);
    expect(melee(H, E).aTraversLeSol).toBe(false);
    expect(attackPlan(banc.getState, E, H).kind, 'ni attaque ni charge de la cale vers le pont').toBe('bloque');
    expect(effectifAuContactParmi(banc.getState().scene, banc.getState().battle!.combatants, E, 'groupe')).toBe(0);
    E.aiControlled = true;
    (E.psychState ??= []).push({ type: 'frenesie' });
    sonTourActionPrise(E);
    expect(aiAvailableFreeAttack(banc.getState, E)).toBe(false);
    expect(defenseEnCours(banc.getState())).toBeFalsy();
  });

  it('colonne voisine : la cale (5,9,0) et le pont (5,10,1) séparés', () => {
    const { H, E, poser } = duel('embuscade-fluviale', 'enc-fluvial');
    poser(E, { x: 5, y: 9, z: 0 });
    poser(H, { x: 5, y: 10, z: 1 });
    expect(footprintChebyshev(E.pos!, 1, H.pos!, 1)).toBe(1);
    expect(attackPlan(banc.getState, H, E).kind).not.toBe('attaque');
    expect(melee(H, E).aTraversLeSol).toBe(false);
    expect(melee(E, H).aTraversLeSol).toBe(false);
    expect(effectifAuContactParmi(banc.getState().scene, banc.getState().battle!.combatants, E, 'groupe')).toBe(0);
  });

  it('sous la trappe, la case (4,10) de la cale garde le contact avec le pont voisin (4,11,1)', () => {
    const { H, E, poser } = duel('embuscade-fluviale', 'enc-fluvial');
    poser(E, { x: 4, y: 10, z: 0 });
    poser(H, { x: 4, y: 11, z: 1 });
    expect(offert(H, E)).toBe(true);
    expect(effectifAuContactParmi(banc.getState().scene, banc.getState().battle!.combatants, E, 'groupe')).toBe(1);
    E.aiControlled = true;
    (E.psychState ??= []).push({ type: 'frenesie' });
    sonTourActionPrise(E);
    expect(aiAvailableFreeAttack(banc.getState, E)).toBe(true);
  });

  it('l’attaque gratuite de la Frénésie va au héros légitime, pas à celui que le sol sépare et que la liste nomme d’abord', () => {
    const { H, E, T, poser } = duel('embuscade-fluviale', 'enc-fluvial', 'groupe');
    const H2 = T!;
    const b = banc.getState().battle!;
    b.combatants = [H, ...b.combatants.filter((c) => c !== H)];
    poser(E, { x: 5, y: 11, z: 0 });
    poser(H, { x: 5, y: 11, z: 1 });
    poser(H2, { x: 5, y: 10, z: 0 });
    expect(distanceDeContact(banc.getState().scene, E, H)).toBe(Infinity);
    expect(distanceDeContact(banc.getState().scene, E, H2)).toBe(1);
    E.aiControlled = true;
    (E.psychState ??= []).push({ type: 'frenesie' });
    sonTourActionPrise(E);
    expect(aiAvailableFreeAttack(banc.getState, E)).toBe(true);
    expect(defenseEnCours(banc.getState())?.defenderId).toBe(H2.id);
  });

  it('la Charge réelle du joueur vers la cale pose sa position d’arrivée : sous le pont, hors de contact du pont, et aucun Engagement à travers lui', () => {
    const { H, E, T, poser } = duel('embuscade-fluviale', 'enc-fluvial', 'ennemis');
    const D = T!;
    poser(E, { x: 4, y: 9, z: 0 });
    poser(D, { x: 5, y: 9, z: 1 });
    poser(H, { x: 7, y: 10, z: 0 });
    cliquerSurLeCombattant(banc.getState, E.id, { confirm: true, intentionId: 'charge' });
    banc.reprendreLesEnAttente();
    expect(attaqueEnCours(banc.getState())?.fromCharge).toBe(true);
    expect(H.pos).toEqual(positionPosee(banc.getState().scene, H.pos!));
    expect(plafondDe(banc.getState().scene!, H.pos!), 'arrivé sous le pont').toBe(heightAt(banc.getState().scene!, H.pos!.x, H.pos!.y, 1));
    expect(distanceDeContact(banc.getState().scene, H, D)).toBe(Infinity);
    expect(attackPlan(banc.getState, D, H).kind).toBe('bloque');
    lancerLAttaque(banc.getState());
    banc.reprendreLesEnAttente();
    expect(D.engagedWith ?? []).not.toContain(H.id);
    expect(H.engagedWith ?? []).not.toContain(D.id);
  });

  it('la cale (5,11,0) sous le pont (5,11,1) : la Charge du joueur ne s’offre pas, aucune attaque ni Engagement', () => {
    const { H, E, poser } = duel('embuscade-fluviale', 'enc-fluvial');
    poser(E, { x: 5, y: 11, z: 1 });
    poser(H, { x: 5, y: 11, z: 0 });
    cliquerSurLeCombattant(banc.getState, E.id, { confirm: true, intentionId: 'charge' });
    banc.reprendreLesEnAttente();
    expect(attaqueEnCours(banc.getState())).toBeFalsy();
    expect(H.engagedWith ?? []).not.toContain(E.id);
    expect(E.engagedWith ?? []).not.toContain(H.id);
  });

  it('le soin de combat ne s’offre pas à l’allié blessé en cale sous le soigneur du pont, il s’offre à l’allié du même pont', () => {
    const { H, T, poser } = duel('embuscade-fluviale', 'enc-fluvial', 'groupe');
    const H2 = T!;
    poserLesBlessures(H2, { ...H2.wounds, current: 1 });
    banc.setState({ battle: { ...banc.getState().battle!, action: 'soins' } });
    poser(H, { x: 5, y: 11, z: 1 });
    poser(H2, { x: 5, y: 11, z: 0 });
    expect(distanceDeContact(banc.getState().scene, H, H2)).toBe(Infinity);
    expect(hoverTargeting(banc.getState, H, H2).kind, 'à travers le pont').toBe('none');
    poser(H2, { x: 4, y: 11, z: 1 });
    expect(distanceDeContact(banc.getState().scene, H, H2)).toBe(1);
    expect(hoverTargeting(banc.getState, H, H2).kind, 'au contact sur le pont').not.toBe('none');
  });

  it('la portée ne change pas : distanceDeCombat entre la cale (5,9,0) et le pont (5,10,1) reste la distance d’empreinte et de relief', () => {
    const { H, E, poser } = duel('embuscade-fluviale', 'enc-fluvial');
    poser(E, { x: 5, y: 9, z: 0 });
    poser(H, { x: 5, y: 10, z: 1 });
    expect(distanceDeCombat(banc.getState().scene, H, E)).toBe(Math.max(1, Math.abs((H.pos!.h ?? 0) - (E.pos!.h ?? 0)) / 2));
  });

  it('le plafond se lit à la scène où le combattant se tient : sous la trappe, sous le pont, puis sorti', () => {
    const { H, E, poser } = duel('embuscade-fluviale', 'enc-fluvial');
    const contact = () => distanceDeContact(banc.getState().scene, E, H);
    poser(H, { x: 4, y: 11, z: 1 });
    poser(E, { x: 4, y: 10, z: 0 });
    expect(contact(), 'sous la trappe, hors du pont').toBe(distanceDeCombat(banc.getState().scene, E, H));
    poser(E, { x: 5, y: 11, z: 0 });
    expect(contact(), 'sous le pont').toBe(Infinity);
    poser(E, { x: 4, y: 10, z: 0 });
    expect(contact(), 'sorti de sous le pont').toBe(distanceDeCombat(banc.getState().scene, E, H));
  });
});

describe('#4090 — embuscade-fluviale : le Surnombre ne compte que des Personnages (LDB 14 l.108)', () => {
  /** Les coques rendues à la bataille (la barge des pirates, camp ennemi, et celle des héros), réunies par leurs
   *  grappins, un héros H au contact de la barge des pirates et d’un Pirate E, déjà sous la Peur de E, qui n'a donc rien à
   *  gagner à l'intimider, et, sur demande, un second Pirate D au contact de H ; c'est au tour de E, piloté par l'IA. La morale est celle du banc (`SANS_DEROUTE`), pas celle de la
   *  rencontre, que les pirates écartés du duel feraient tester. */
  function abordage(second?: 'ennemis') {
    const { H, E, T: D, poser } = duel('embuscade-fluviale', 'enc-fluvial', second);
    const coques = banc.getState().battle!.combatants.filter((c) => isVehicle(c));
    for (const c of coques) delete c.dead;
    for (const a of banc.getState().battle!.amarrages ?? []) a.reunies = true;
    const B = coques.find((c) => c.camp === 'ennemis')!;
    poser(H, { x: 4, y: 1, z: 0 });
    poser(E, { x: 3, y: 1, z: 0 });
    if (D) poser(D, { x: 5, y: 1, z: 0 });
    E.aiControlled = true;
    H.psychState = [{ type: 'peur', sourceId: E.id }];
    H.characteristics = { ...H.characteristics, 'force-mentale': 95 }; // nul ordre ne vaut la frappe. LDB 09 l.287
    banc.setState({ battle: { ...banc.getState().battle!, order: [H.id, E.id], turn: 0, deroute: undefined } });
    return { H, E, B, D };
  }
  /** La mêlée réelle de E sur H : la fin du tour de H rend la main à l'IA, dont l'attaque ouvre la défense de H. */
  const attaqueDeE = (H: Combatant, E: Combatant) => {
    advanceTurn(banc.getState, banc.setState);
    banc.avancer(2000);
    const def = defenseEnCours(banc.getState());
    expect(def?.attackerId).toBe(E.id);
    expect(def?.defenderId).toBe(H.id);
    return ligneDe(def!.env, refDeRegle('superiorite-numerique'));
  };

  it('la barge des pirates reste exclue du Surnombre même si une partie contient un lien avec elle', () => {
    const { H, E, B } = abordage();
    engage(B, H);
    expect(distanceDeContact(banc.getState().scene, B, H), 'la barge des pirates touche le héros').toBe(1);
    expect(distanceDeContact(banc.getState().scene, E, H)).toBe(1);
    expect(effectifAuContactParmi(banc.getState().scene, banc.getState().battle!.combatants, H, 'ennemis')).toBe(1);
    expect(attaqueDeE(H, E)).toBeUndefined();
  });

  it.each([
    { lie: false, ligne: undefined },
    { lie: true, ligne: ligneDeRegle('superiorite-numerique', 'deux-contre-un') },
  ])('la mêlée réelle du Pirate lit le lien du second Pirate : Engagé = $lie', ({ lie, ligne }) => {
    const { H, E, D } = abordage('ennemis');
    expect(effectifAuContactParmi(banc.getState().scene, banc.getState().battle!.combatants, H, 'ennemis')).toBe(2);
    if (lie) engage(D!, H);
    expect(attaqueDeE(H, E)).toEqual(ligne);
  });

  it('l’escouade que l’IA reçoit du jeu porte la barge des pirates', () => {
    const { E, B } = abordage();
    expect(buildAiInput(E, banc.getState).squad).toContain(B);
  });
});

describe('#4090 — siege-enceinte : deux hauteurs que rien ne sépare', () => {
  it('le sol effondré ne coupe plus le contact : la passerelle tombée sur la herse abattue, le combattant du dessous et celui d’au-dessus, sans bouger, sont à leur distance de combat', () => {
    const { H, E, poser } = duel('siege-enceinte', 'assaut');
    const herse = banc.getState().battle!.combatants.find((c) => c.structureEdge?.x === 14 && c.structureEdge.y === 37 && c.structureEdge.side === 'N')!;
    poser(E, { x: 14, y: 37, z: 0 });
    poser(H, { x: 13, y: 37, z: 1 });
    expect(distanceDeContact(banc.getState().scene, E, H), 'sous la passerelle').toBe(Infinity);
    const [posE, posH] = [{ ...E.pos }, { ...H.pos }];
    collapseStructure(banc.getState, banc.setState, herse);
    const [E1, H1] = [E, H].map((c) => banc.getState().battle!.combatants.find((x) => x.id === c.id)!);
    expect([E1.pos, H1.pos], 'personne n’a bougé').toEqual([posE, posH]);
    expect(distanceDeContact(banc.getState().scene, E1, H1)).toBe(distanceDeCombat(banc.getState().scene, E1, H1));
  });

  it('pied de rampe (2,41,0) à 0 m et rampe (3,41,0) à 2 m : mêlée offerte, avec « En contrebas »', () => {
    const { H, E, poser } = duel('siege-enceinte', 'assaut');
    poser(H, { x: 2, y: 41, z: 0 });
    poser(E, { x: 3, y: 41, z: 0 });
    expect((E.pos!.h ?? 0) - (H.pos!.h ?? 0)).toBeGreaterThan(STEP_MAX_M);
    expect(offert(H, E)).toBe(true);
    expect(attackEnv(banc.getState, H, E, MELEE).env).toContainEqual(ligneDeRegle('cible-en-contrebas', 'en-contrebas'));
  });

  it('haut de rampe (3,39,0) et chemin de ronde (3,38,1), même hauteur : mêlée offerte', () => {
    const { H, E, poser } = duel('siege-enceinte', 'assaut');
    poser(H, { x: 3, y: 39, z: 0 });
    poser(E, { x: 3, y: 38, z: 1 });
    expect(offert(H, E)).toBe(true);
  });
});

describe('#4105 — plafondDe : une tuile effondrée n’est plus un sol', () => {
  /** Une case au rez couverte d'un plancher à 2 m (couche 1) puis d'un autre à 4 m (couche 2). */
  function colonne(): Scene {
    const rez = emptyScene('colonne', 1, 1);
    const sol = tileAt(rez, 0, 0, 0);
    const o = { x: 0, y: 0 };
    const un = paintHeight(paintTiles(addLayer(rez, 1), o, sol, 1, 1), o, 2, 1, 1);
    return paintHeight(paintTiles(addLayer(un, 2), o, sol, 1, 2), o, 4, 1, 2);
  }
  const rez = { x: 0, y: 0, z: 0 };

  it('le plancher effondré cède au plafond suivant, puis au ciel ouvert', () => {
    const s = colonne();
    expect(plafondDe(s, rez)).toBe(2);
    const sansLePremier = setTileCollapsed(s, 0, 0, 1);
    expect(plafondDe(sansLePremier, rez)).toBe(4);
    expect(plafondDe(setTileCollapsed(sansLePremier, 0, 0, 2), rez)).toBe(Infinity);
  });
});
