import { idsDeTest } from '../../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from '../banc.testkit';
import { seedBattleRng } from '../../noyau/battleRng';
import { lesDesA } from '../battleRng.testkit';
import { cleDeTour, type BattleState } from '../etatDeBataille';
import { scenario } from '../../scenes/test-scenarios/duel-naval';
import { targetArc, headingToBear } from '../../noyau/monde/fireArc';
import { corpsDe, directionDesCorps } from '../../noyau/monde/footprint';
import { bearingPostes, mostArmedSide, postesPretsAFaireFeu } from '../../noyau/monde/shipBattery';
import { manoeuvrerParLeBarreur, shipManeuverParams } from '../../noyau/shipManeuver';
import { refusPersonneNePeutTenter } from '../../engine/skills';
import { entreeDeRefus } from '../../engine/journal';
import { secteurDe, DIR8_ORDER } from '../../geometry/dir8';
import { isMerScene } from '../../noyau/monde/scene';
import { nomDe } from '../../engine/nom';
import { sceneMetresPerTile } from '../../geometry/grid';
import { casesDansLaPortee, chebyshev } from '../../engine/grid';
import { armerLaSuite, runEnemyAI } from '../combat/tourDeLIA';
import { checkBattleOver } from '../combat/finDeCombat';
import type { Combatant, ShipPoste } from '../../engine/types';
import { avanceEtapeCascade, draineCascade, poseSurDeNonTombe } from '../../noyau/cascade.testkit';
import { collectionDuCatalogue, entreeDe } from '../../data/schemas/catalogue/catalogue';
import { emplacementDuJet } from '../../engine/shipBuild';
import { deDeLaLocalisation } from '../../engine/critical.testkit';
import { faitsDuJournal } from '../combatLog.testkit';
import { texteRedige } from '../../hote/journal.testkit';
import { draineEtapes } from '../cascade.testkit';
import { bordeeDeLIA } from '../equipageEnCombat.testkit';
import { poserLesBlessures } from '../../engine/characteristics';
import { combattantDeTest } from '../../engine/combattantDeTest.testkit';
import { hoverTargeting } from '../targeting';
import { capEnCombat } from '../planDeNavire';
import { batteryBlock } from '../apercusDuCiblage';

const CAT = catalogueDuBanc();

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });
const scenarioConstruit = scenario.construire(idsDeTest, CAT);

/** Lance le scénario duel dans le store (comme `__wfrp.scenario`), Round 1 acquitté ; `seed` se sème une
 *  fois l'Initiative départagée. */
function launch(seed: number) {
  const g = banc.getState();
  g.ensemencerLeTirage(7);
  g.fixerLeGroupe(scenario.construire(idsDeTest, CAT).party);
  g.lancerLaScene(scenarioConstruit.scene);
  g.lancerLeCombat('duel');
  draineEtapes(banc.getState);
  seedBattleRng(seed);
  if (banc.getState().pendingRoundStart) banc.getState().fenetreValider('debutDuRound');
}

const rangeM = (p: ShipPoste) => (typeof p.item.range === 'number' ? p.item.range : 0);
/** Les boulets de `coque` sans l’Explosion qui prend de l’équipage exposé (MDG 68 l.20) : seul le coup sur la coque compte. */
const sansExplosion = (coque: Combatant): void => coque.postes!.forEach((p) => p.ammo?.forEach((m) => { m.qualities = m.qualities?.filter((q) => q.id !== 'a-explosion'); }));
const ship = (id: string): Combatant => banc.getState().battle!.combatants.find((c) => c.id === id)!;

/** Draine TOUTE cascade en attente par le kit (`draineCascade`), quel que soit son `purpose` (Critique de navire en
 *  plein combat, fin de combat — maladie/Corruption d'un héros À BORD, #421) : un Critique de navire mi-combat
 *  bloquerait sinon `checkBattleOver`. Borné (anti-boucle). */
function settleCascade(): void {
  draineCascade(banc.getState);
}

/** Reproduit l'ARBRE de décision de `runShipAI` (harness synchrone, sans timers) : bordée si un bord armé porte à
 *  portée, sinon manœuvre pour aligner le bord le plus armé (à portée) ou fermer la distance (hors portée). Comme
 *  `endShipTurn` → `advanceTurn` dans le vrai flux, la fin du tour ÉVALUE l'issue du combat (`checkBattleOver`) :
 *  une coque peut couler entre deux bordées (Voie d'eau par Round). */
function shipAct(shipId: string, targetId: string): 'fire' | 'maneuver' {
  const s = banc.getState();
  const sh = ship(shipId), tg = ship(targetId);
  const mpt = sceneMetresPerTile(s.scene);
  const heading = s.facing[shipId] ?? 'N';
  const dist = chebyshev(sh.pos!, tg.pos!) * mpt;
  const vers = directionDesCorps(s.scene, corpsDe(sh)!, corpsDe(tg)!, s.catalogue);
  const side = targetArc(heading, vers);
  const bp = bearingPostes(sh, side);
  const bpRange = Math.max(0, ...bp.map(rangeM));
  if (bpRange > 0 && dist <= bpRange && bordeeDeLIA(banc, sh, targetId)) {
    settleCascade();
    return 'fire';
  }
  const maxRange = Math.max(0, ...(sh.postes ?? []).filter((p) => p.loaded !== false).map(rangeM));
  const primary = mostArmedSide(postesPretsAFaireFeu(sh));
  const desired = maxRange > 0 && dist <= maxRange && primary
    ? headingToBear(primary, secteurDe(vers))
    : secteurDe(vers);
  const d = (DIR8_ORDER.indexOf(desired) - DIR8_ORDER.indexOf(heading) + 8) % 8;
  manoeuvrerParLeBarreur(banc.getState, banc.setState, shipId, Math.max(-2, Math.min(2, d <= 4 ? d : d - 8)));
  settleCascade();
  checkBattleOver(banc.getState, banc.setState); // fin de tour : le vrai flux passe par advanceTurn
  return 'maneuver';
}

describe('Duel naval (échelle Mer) — modèle DEUX-ÉCHELLES jouable (MDG 59-77)', () => {
  beforeEach(() => launch(1767624623));

  it('scène MER : les COQUES ont un tour, l’équipage + les héros sont PASSAGERS (hors ordre)', () => {
    const b = banc.getState().battle!;
    expect(isMerScene(banc.getState().scene)).toBe(true);
    // Seules les 2 coques sont dans l'ordre d'Initiative (navire-unité, MDG 72 l.34).
    expect([...b.order].sort()).toEqual(['cogue-duel', 'grimm-duel']);
    // Les marins d'équipage sont hors ordre (passagers).
    for (const id of ['grimm-helm', 'grimm-gun', 'cogue-helm', 'cogue-gun']) expect(b.order).not.toContain(id);
    // Les HÉROS du groupe sont EMBARQUÉS sur le Grimm (rattachés à ses crewIds) → passagers eux aussi.
    const grimm = ship('grimm-duel');
    const heroesAboard = banc.getState().party.filter((h) => grimm.crewIds!.includes(h.id));
    expect(heroesAboard.length).toBeGreaterThan(0);
    for (const h of heroesAboard) expect(b.order).not.toContain(h.id);
  });

  it('la bordée vise le navire : un marin embarqué se refuse, au survol comme à l’ouverture (MDG 73 l.73)', () => {
    const [grimm, cogue, marin] = ['grimm-duel', 'cogue-duel', 'cogue-gun'].map(ship);
    const raison = { motif: 'bordeeSurPassager', qui: nomDe(marin), navire: nomDe(cogue) };
    expect(batteryBlock(banc.getState, grimm, marin)).toMatchObject({ refus: raison });
    banc.setState({ battle: { ...banc.getState().battle!, action: 'bordee' } });
    expect(hoverTargeting(banc.getState, grimm, marin)).toEqual({ kind: 'invalid', reason: 'cibleInattaquable' });
    banc.getState().ouvrirLaBordee(grimm.id, marin.id);
    expect(banc.getState().refus?.raison).toEqual(raison);
    expect(batteryBlock(banc.getState, grimm, cogue)).not.toMatchObject({ refus: { motif: 'bordeeSurPassager' } });
  });

  it('un bord dont nulle pièce n’est chargée le dit ; sans pièce, nulle ne porte (MDG 73 l.73)', () => {
    const [grimm, cogue] = ['grimm-duel', 'cogue-duel'].map(ship);
    const cote = targetArc(capEnCombat(banc.getState(), grimm.id)!, directionDesCorps(banc.getState().scene, corpsDe(grimm)!, corpsDe(cogue)!, CAT));
    const [piece] = grimm.postes!;
    const refus = (postes: ShipPoste[]) => { grimm.postes = postes; return batteryBlock(banc.getState, grimm, cogue); };
    expect([refus([{ ...piece, side: cote, loaded: false }]), refus([])]).toMatchObject([
      { refus: { motif: 'bordeeDechargee', navire: nomDe(grimm), cote } }, { refus: { motif: 'bordeeNoArc', navire: nomDe(grimm), cote } },
    ]);
    expect(refus([{ ...piece, side: cote, loaded: true, minuterie: { rounds: 2 } }]), 'DPG 30 l.165-167').toMatchObject({ refus: { motif: 'pieceCoincee', rounds: 2 } });
    expect(refus([{ ...piece, side: cote, loaded: true }]), 'témoin : chargée, le refus est autre').not.toMatchObject({ refus: { motif: 'bordeeDechargee' } });
  });

  it('APPROCHE : les coques s’ouvrent à ~150 m (portée LONGUE, MDG 57 l.40) — plusieurs Rounds avant contact', () => {
    const mpt = sceneMetresPerTile(banc.getState().scene);
    const dist0 = chebyshev(ship('grimm-duel').pos!, ship('cogue-duel').pos!) * mpt;
    expect(dist0).toBeGreaterThanOrEqual(140); // ~150 m
    // Le canon moyen porte à 75 m (ch.12) → il faut fermer la distance avant la 1re bordée : au moins 1 manœuvre.
    const canonRange = Math.max(0, ...ship('grimm-duel').postes!.map(rangeM));
    expect(dist0).toBeGreaterThan(canonRange);
  });

  it('DUEL JOUÉ de bout en bout : manœuvres d’approche, bordées ÉCHANGÉES, reddition à mi-coque', () => {
    const grimm0 = ship('grimm-duel').wounds.current;
    const cogue0 = ship('cogue-duel').wounds.current;
    const acts: string[] = [];
    for (let round = 0; round < 24 && !banc.getState().battle!.over; round++) {
      const leGrimm = () => { acts.push('G:' + shipAct('grimm-duel', 'cogue-duel')); };
      if (acts.includes('C:fire')) lesDesA(5, 12, leGrimm); else leGrimm();
      if (banc.getState().battle!.over) break;
      acts.push('C:' + shipAct('cogue-duel', 'grimm-duel'));
    }
    // L'approche s'est JOUÉE (au moins une manœuvre) PUIS le feu a été échangé (au moins une bordée de chaque bord).
    expect(acts.some((a) => a.endsWith('maneuver'))).toBe(true);
    expect(acts).toContain('G:fire');
    expect(acts).toContain('C:fire'); // l'ennemi a RIPOSTÉ (bordées échangées)
    // Dégâts RÉELS des deux côtés (la coque joueur encaisse la riposte ennemie).
    expect(ship('cogue-duel').wounds.current).toBeLessThan(cogue0);
    expect(ship('grimm-duel').wounds.current).toBeLessThan(grimm0);
    // Issue du duel : reddition (woundsThreshold < 50 %) OU naufrage — le combat se CONCLUT.
    expect(banc.getState().battle!.over).toBeTruthy();
  });

  it('la coque ennemie à mi-Blessures amène son pavillon : un retrait `reddition`, au kind detail (MDG 79 l.58, l.66 ; #215)', () => {
    const cogue = ship('cogue-duel');
    poserLesBlessures(cogue, { ...cogue.wounds, current: Math.floor(cogue.wounds.max / 2) });
    checkBattleOver(banc.getState, banc.setState);
    expect(faitsDuJournal(banc.getState().battle!.log, 'presence')).toEqual([{ kind: 'detail', fait: { genre: 'presence', cible: 'cogue-duel', camp: 'ennemis', raison: 'reddition', valeur: -1 } }]);
  });

  it('IA DE COQUE (runShipAI) : cogue alignée & à portée → BORDÉE décidée et résolue ; la coque joueur perd des Blessures ssi le Test d’équipage réussit', () => {
    // Rapproche et aligne manuellement la cogue en batterie tribord sur le Grimm, puis fais tourner l'IA de coque.
    const b = banc.getState().battle!;
    const grimm = ship('grimm-duel'), cogue = ship('cogue-duel');
    grimm.pos = { x: 8, y: 7 };
    cogue.pos = { x: 8, y: 3 }; // 4 cases au nord (40 m < 75 m) → dans l'arc + à portée
    banc.setState({ facing: { ...banc.getState().facing, 'cogue-duel': 'E' }, battle: { ...b, turn: b.order.indexOf('cogue-duel') } }); // au tour de la cogue ; cap E → le Grimm plein SUD tombe en TRIBORD
    const before = grimm.wounds.current;
    runEnemyAI(banc.getState, banc.setState, 'cogue-duel');
    const deLaCogue = banc.getState().battle!.log.filter((l) => l.actorId === cogue.id).map((l) => l.entree);
    const [test, ...autres] = deLaCogue.filter((e) => e.sorte === 'testDEquipage');
    expect([test, autres.length], 'le Test d’équipage qu’aucune fenêtre n’a montré se dit').toEqual([{ sorte: 'testDEquipage', libelle: 'Tir de batterie', dr: expect.any(Number), reussi: expect.any(Boolean) }, 0]);
    expect(deLaCogue.filter((e) => e.sorte === 'geste'), 'une et une seule bordée décidée et résolue').toEqual([
      { sorte: 'geste', acteur: { id: cogue.id, nom: nomDe(cogue) }, geste: { verbe: 'lacherLaBordee', bord: 'tribord', cible: { id: grimm.id, nom: nomDe(grimm) }, pieces: expect.any(Number) } },
    ]);
    expect(ship('grimm-duel').wounds.current < before).toBe(test.sorte === 'testDEquipage' && test.reussi);
  });

  it('IA DE COQUE sans barreur apte : échec sans jet, refus nommé au journal, la coque avance de 2·M mètres à l’échelle de la scène sans virer, Man ignoré (LDB 09 l.30 ; MDG 54 l.51 ; MDG 61 l.13, l.32-39, MDG 62 l.9)', () => {
    const b = banc.getState().battle!;
    const cogue = ship('cogue-duel');
    const ko = new Set(cogue.crewIds ?? []);
    // Coque d'esquif (Man +1), sans pièce qui la déséquilibre : une barre sans jet modifiée par Man avancerait de M+1.
    const combatants = b.combatants.map((c) => (ko.has(c.id) ? { ...c, conditions: [...c.conditions, { id: 'inconscient', value: 1 }] }
      : c.id === 'cogue-duel' ? { ...c, creatureId: 'esquif', postes: [] } : c));
    banc.setState({ battle: { ...b, combatants, turn: b.order.indexOf('cogue-duel') } } as never);
    const cap = banc.getState().facing['cogue-duel'];
    const avant = { ...ship('cogue-duel').pos! };
    runEnemyAI(banc.getState, banc.setState, 'cogue-duel');
    expect(banc.getState().battle!.log.map((l) => l.entree)).toContainEqual(entreeDeRefus(refusPersonneNePeutTenter({ skill: shipManeuverParams(ship('cogue-duel'), 'maritime').competence })));
    expect(banc.getState().facing['cogue-duel'], 'échec : le cap tient').toBe(cap);
    const { baseM, manoeuvre } = shipManeuverParams(ship('cogue-duel'), 'maritime');
    expect(manoeuvre).toBeGreaterThan(0);
    expect(chebyshev(avant, ship('cogue-duel').pos!), 'la coque avance de 2·M mètres, ni plus ni moins').toBe(casesDansLaPortee(2 * baseM, sceneMetresPerTile(banc.getState().scene)));
  });
});

// LDB 63 l.30 ; MDG 68 l.20 ; #1595
describe('Bordée IA : le marin tenu dévie, la bordée et le tour du navire ne se rejouent pas', () => {
  /** Le dé d'une pièce : un double, donc un Coup Critique. LDB 13 l.183 */
  const DOUBLE = 11;
  const bordeesLachees = () => banc.getState().battle!.log.filter(({ entree }) => entree.sorte === 'geste' && entree.geste.verbe === 'lacherLaBordee').length;
  /** Le tour de la cogue, la dernière de l'ordre. */
  const laCogueFermeLeRound = (b: BattleState) => ({ order: [...b.order.filter((id) => id !== 'cogue-duel'), 'cogue-duel'], turn: b.order.length - 1 });

  it('Dévier : PA −1 par Déviation, deux tirs joués une fois, la main passe', () => {
    launch(1767625308);
    const b = banc.getState().battle!;
    const grimm = ship('grimm-duel'), cogue = ship('cogue-duel');
    grimm.pos = { x: 8, y: 7 };
    cogue.pos = { x: 8, y: 3 };
    const marin = 'soldat-de-test';
    grimm.crewIds = [marin, ...grimm.crewIds!.filter((id) => id !== marin)];
    // Un double ne se lit à l'Équipage que sur une coque de rivière. MDG 68 l.7-18 ; MSRC 29 l.7-17
    const cat = banc.getState().catalogue;
    grimm.creatureId = collectionDuCatalogue('vehicles', cat).find((v) => entreeDe('localisationsDeCoque', emplacementDuJet({ ...grimm, creatureId: v.id }, DOUBLE, undefined, cat), cat)?.frappeEquipage)!.id;
    sansExplosion(cogue);
    const tribord = cogue.postes!.find((p) => p.side === 'tribord')!;
    cogue.postes = [...cogue.postes!, structuredClone({ ...tribord, item: { ...tribord.item, uid: `${tribord.item.uid}-2` } })];
    banc.setState({ facing: { ...banc.getState().facing, 'cogue-duel': 'E' }, battle: { ...b, ...laCogueFermeLeRound(b) } });
    const tirs = () => banc.getState().battle!.log.filter((l) => /Tir de batterie \(Canon .* : dé \d/.test(texteRedige(l.entree))).length;
    const paAvant = ship(marin).armour.corps;

    runEnemyAI(banc.getState, banc.setState, 'cogue-duel');
    const enAttente = () => banc.getState().pendingCascade?.participants.map((s) => [s.kind, s.actorId]) ?? [];
    expect(enAttente(), 'le dé de la 1re pièce attend').toContainEqual(['deDePiece', 'cogue-gun']);
    avanceEtapeCascade(banc.getState, () => DOUBLE);
    expect(enAttente(), 'le dé désigne le marin parmi les exposés').toContainEqual(['victimeDuTir', undefined]);
    avanceEtapeCascade(banc.getState, () => 1);
    expect(enAttente(), 'la Localisation du Critique attend le marin').toContainEqual(['localisationDuCoup', marin]);
    expect(tirs(), 'le tir 2 attend la Localisation du Critique du tir 1').toBe(1);
    const cap = banc.getState().facing['cogue-duel'];
    const pos = { ...ship('cogue-duel').pos! };
    banc.avancer(5000);

    const devies = draineCascade(banc.getState, 200, (e) => ({ localisationDuCoup: deDeLaLocalisation('corps'), deDePiece: 99 })[String(e.kind)], () => 'devier').filter((k) => k === 'deviation').length;
    banc.avancer(20000);
    expect(devies).toBeGreaterThan(0);
    expect(ship(marin).armour.corps, 'PA −1 par Déviation').toBe(paAvant - devies);
    expect(ship(marin).criticalWounds ?? 0).toBe(0);
    expect(tirs(), 'chaque tir part une fois').toBe(2);
    expect(bordeesLachees(), 'une seule bordée').toBe(1);
    expect(banc.getState().facing['cogue-duel'], 'le tour du navire ne se rejoue pas').toBe(cap);
    expect(ship('cogue-duel').pos, 'le tour du navire ne se rejoue pas').toEqual(pos);
    const apres = banc.getState().battle!;
    expect(apres.over, 'le combat continue').toBeNull();
    expect(banc.getState().pendingRoundStart, 'la main a quitté la cogue : pause de début de Round').not.toBeNull();
  });

  // MDG 72 l.32 ; #1852 ; #1595
  it('un coup INTERMÉDIAIRE de la volée suspend : à la reprise, la cogue ne rejoue pas son tour', () => {
    launch(1767624618);
    const b = banc.getState().battle!;
    const cogue = ship('cogue-duel');
    cogue.pos = { x: 8, y: 3 };
    ship('grimm-duel').pos = { x: 8, y: 9 };
    sansExplosion(cogue);
    const tribord = cogue.postes!.find((p) => p.side === 'tribord')!;
    cogue.postes = [...cogue.postes!, structuredClone({ ...tribord, item: { ...tribord.item, uid: `${tribord.item.uid}-2` } })];
    const pirate = combattantDeTest({ ...structuredClone(ship('soldat-de-test')), id: 'pirate', label: 'Pirate', pos: { x: 8, y: 5 }, traits: [{ id: 'demoniaque', value: 9 }] });
    banc.setState({ facing: { ...banc.getState().facing, 'cogue-duel': 'E' }, battle: { ...b, combatants: [...b.combatants, pirate], ...laCogueFermeLeRound(b) } });
    const enJeu = banc.getState().battle!;
    enJeu.tourEnCours = { cle: cleDeTour(enJeu, 'cogue-duel'), decide: true, armements: 0 }; // comme `runEnemyAI`
    const pv = ship('pirate').wounds.current;
    const cap = banc.getState().facing['cogue-duel'];
    const pos = { ...ship('cogue-duel').pos! };

    expect(bordeeDeLIA(banc, ship('cogue-duel'), 'pirate')).toBe(true);
    armerLaSuite(banc.getState, banc.setState, ship('cogue-duel'), { kind: 'poursuivre' }, 1); // comme `runShipAI`, bordée lâchée
    const enCours = () => { const p = banc.getState().pendingCascade; return p?.participants[p.cursor].kind; };
    expect(enCours(), 'le dé de la 1re pièce attend').toBe('deDePiece');
    avanceEtapeCascade(banc.getState, () => 1);
    expect(enCours(), 'le 1er coup suspend sur la sauvegarde').toBe('sauvegarde');
    expect(ship('pirate').wounds.current, 'le 2e coup attend dans la suite').toBe(pv);
    banc.avancer(5000);
    draineCascade(banc.getState, 200, poseSurDeNonTombe(1));
    banc.avancer(20000);
    // Fin du Round : le Test de l'État Brisé que l'Atout À Poudre noire a posé au pirate. LDB 62 l.99
    draineCascade(banc.getState, 200, poseSurDeNonTombe(1));
    banc.avancer(20000);

    expect(bordeesLachees(), 'une seule bordée').toBe(1);
    expect(banc.getState().facing['cogue-duel'], 'le tour du navire ne se rejoue pas').toBe(cap);
    expect(ship('cogue-duel').pos, 'le tour du navire ne se rejoue pas').toEqual(pos);
    expect(banc.getState().battle!.over, 'le combat continue').toBeNull();
    expect(banc.getState().pendingRoundStart, 'la main a quitté la cogue : pause de début de Round').not.toBeNull();
  });
});

describe('duel-naval — un assaillant non repéré entre au combat le bord en batterie', () => {
  it('la cogue ne reprend ni son cap écrit ni sa case : son bord le plus armé porte sur le Grimm', () => {
    const { scene } = scenarioConstruit;
    banc.getState().fixerLeGroupe(scenario.construire(idsDeTest, CAT).party);
    banc.getState().lancerLaScene({ ...scene, encounters: scene.encounters.map((e) => ({ ...e, surprise: 'groupe' as const })) });
    banc.getState().lancerLeCombat('duel');
    draineEtapes(banc.getState);
    const cogue = ship('cogue-duel'), grimm = ship('grimm-duel');
    const cap = banc.getState().facing[cogue.id];
    expect(cap).not.toBe(scene.entities.find((e) => e.id === cogue.id)!.facing);
    expect(targetArc(cap, directionDesCorps(scene, corpsDe(cogue)!, corpsDe(grimm)!, CAT))).toBe(mostArmedSide(postesPretsAFaireFeu(cogue)));
  });
});
