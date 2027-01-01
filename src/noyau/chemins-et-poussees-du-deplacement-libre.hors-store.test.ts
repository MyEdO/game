/**
 * Au déplacement libre (#7456), l'atteinte, les chemins, les poussées et les places suivent l'espace de la ville, sur la
 * rue du n° 48. LDB 15 l.12, l.35-41, l.63-68, l.82 ; LDB 14 l.74 ; LDB 47 l.477 ; LDB 85 l.373-374
 */
import { describe, expect, it } from 'vitest';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { poserLElan } from '../engine/elan';
import { engage } from '../engine/engagement';
import { distanceEntre } from '../engine/grid';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import type { Combatant } from '../engine/types';
import { echelleDe } from '../geometry/grid';
import { en, villeDe } from '../scenes/fixtures/villeDEssai.testkit';
import { scenario as rueDu48 } from '../scenes/test-scenarios/rue-du-48';
import { ouvrirLeBanc } from './banc.testkit';
import { deAuDR } from './cascade.testkit';
import { heroDuDuel, poser } from './combatDeTest.testkit';
import { completeFlee } from './combat/finDeCombat';
import { computeMoveReach } from './combat/deplacement';
import { displaceSmaller, reculPerturbant } from './combatPlacement';
import type { BattleState } from './etatDeBataille';
import { marcherLeChemin } from './marcheDuGroupe';
import { formationDeCombat, moveEnv } from './monde/combatGeometry';
import { espaceDeLaScene, memeNiveau } from './monde/espaceDeLaScene';
import { cheminsDuGroupe, exploreMovePlan } from './monde/exploreNav';
import { auContact, distanceDeContact } from './monde/footprint';
import { enCourant, estUnEspaceClos, marcheLibre, porteeFiltree, reachable, tileKey, type Pt } from './monde/path';
import { pullToward, pushAway, sensDepuis } from './monde/projection';
import { ouvrirLesPortesBaties } from './monde/gestesDePorte';
import { type Scene } from './monde/scene';
import { positionPosee } from './monde/poseDuCorps';
import { dismount } from './mount';
import { pushReachable } from './siegePush';
import { freeTilesNear } from './summonFlow';
import { prendreLaVoie } from './rompreLeContact.testkit';
import { attaqueEnCours } from './combat/attaqueEnCours';

const cat = catalogueDuProcessus();
const M = 2;
let n = 0;
const fermee: Scene = rueDu48.construire(() => `e${n++}`, cat).scene;
const portesDuGreffe = espaceDeLaScene(fermee, cat).bati.portes.filter((p) => p.emprise === 'greffe-sud');
const porte = portesDuGreffe.find((p) => p.id.startsWith('emprise|'))!;
/** La rue, la porte du greffe et celles de ses pièces grandes ouvertes. */
const rue = ouvrirLesPortesBaties(fermee, portesDuGreffe);
const espace = espaceDeLaScene(rue, cat), HOMME = espace.pour(0.36);

const RUE = { x: 29.7, y: 41 };
/** La chambre du deuxième étage du greffe, et le bord de la trémie de sa volée. */
const CHAMBRE = { x: 30.313, y: 38.733, z: 2 }, PRES_DE_LA_TREMIE = { x: 29.75, y: 38, z: 2 };
/** Un point à `long` mètres le long du mur du greffe et à `vers` mètres devant lui, depuis le seuil de sa porte. */
const auMur = (long: number, vers: number) => ({ x: 29.9324 + (vers * porte.nx + long * porte.nz) / M, y: 39.1172 + (vers * porte.nz - long * porte.nx) / M });
const ecart = (a: Pt, b: Pt) => distanceEntre(echelleDe(rue), a, b);
const corps = (id: string, p: Pt, over: Partial<Combatant> = {}): Combatant => combattantDeTest({ id, ...over, pos: positionPosee(rue, p, cat) } as Partial<Combatant>);
const bataille = (...combatants: Combatant[]) => ({ combatants, zones: [] }) as unknown as BattleState;
const longueur = (chemin: readonly Pt[]) => chemin.slice(1).reduce((s, p, i) => s + Math.hypot(p.x - chemin[i].x, p.y - chemin[i].y), 0);

/** Le tour d'un héros de Mouvement 4 posé en `p`, face à un ennemi en `face`. */
function duel(p: Pt, face: Pt) {
  const banc = ouvrirLeBanc({ catalogue: cat, cadence: 'manuel' }), H = heroDuDuel();
  H.pos = positionPosee(rue, p, cat);
  poser(banc, [H, corps('garde', face, { camp: 'ennemis' } as Partial<Combatant>)], H.id);
  banc.setState({ scene: rue, party: [H] });
  const relu = (id: string) => banc.getState().battle!.combatants.find((c) => c.id === id)!;
  return { banc, g: banc.getState, heros: () => relu(H.id), garde: () => relu('garde') };
}
const LOIN = { x: 45, y: 42 };

describe('la marche et la Course', () => {
  it('va au point désigné, au prix du chemin : 6 m dans la rue, le détour de la porte, rien au-delà du budget', () => {
    const { g, heros } = duel(RUE, LOIN), but = { x: RUE.x + 2.4, y: RUE.y + 1.8 };
    const portee = computeMoveReach(g);
    expect(portee.get(tileKey(but.x, but.y, 0))).toBeCloseTo(3, 6);
    expect(portee.has(tileKey(RUE.x + 4.01, RUE.y, 0))).toBe(false);
    const dedans = auMur(-1.6, -0.7);
    expect(portee.get(tileKey(dedans.x, dedans.y, 0))!).toBeGreaterThan(ecart(RUE, dedans) + 0.1);
    g().cliquerLaCaseDuCombat(but, { confirm: true });
    expect(heros().pos).toMatchObject(but);
    expect(g().battle!.movementUsed).toBeCloseTo(3, 6);
    expect(computeMoveReach(g).has(tileKey(but.x + 1.01, but.y, 0))).toBe(false);
  });

  it('se filtre sans perdre les points hors de l’énumération', () => {
    const portee = porteeFiltree(reachable(rue, RUE, 4, moveEnv(rue, bataille(), corps('h', RUE), cat), cat), (k) => Number(k.split(',')[0]) > RUE.x);
    expect([30.123, 29.5].map((x) => portee.has(tileKey(x, 41.456, 0)))).toEqual([true, false]);
    expect([...portee.keys()].every((k) => Number(k.split(',')[0]) > RUE.x)).toBe(true);
  });

  /** Court de `de` vers `vers`, au Test de DR −2 : 22 m, soit 11 unités. */
  function courir(de: Pt, vers: Pt) {
    const { banc, g, heros } = duel(de, LOIN);
    g().ouvrirLaCourse(vers, HOMME.cheminsDepuis(de).vers(vers)!);
    const etape = g().pendingCascade!.participants.find((e) => e.kind === 'course')!;
    g().jetLancer('cascade', etape.id);
    g().jetImposerLeResultat('cascade', deAuDR(etape, -2), etape.id);
    g().jetValider('cascade');
    banc.abandonner();
    return { pos: heros().pos!, cout: g().battle!.movementUsed! };
  }

  it('la Course s’arrête au milieu d’un segment, à la limite de son budget', () => {
    const vers = { x: RUE.x + 15, y: RUE.y + 0.5 }, { pos, cout } = courir(RUE, vers);
    expect(cout).toBeCloseTo(11, 6);
    const chemin = HOMME.cheminsDepuis(RUE).vers(vers)!;
    expect(chemin.some((p) => ecart(p, pos) < 0.5)).toBe(false);
    expect(longueur(HOMME.cheminsDepuis(RUE).vers(pos)!)).toBeCloseTo(11, 4);
  });

  it('la Course monte de la rue vers la chambre et s’arrête à l’étage', () => {
    const { pos, cout } = courir(RUE, CHAMBRE);
    expect(cout).toBeCloseTo(11, 6);
    expect(pos.z).toBeGreaterThanOrEqual(1);
    expect(pos.z).toBeLessThan(2);
    expect(HOMME.cheminsDepuis(RUE).cout(pos)! / M).toBeCloseTo(11, 2);
  });
});

describe('ce que traverse la marche d’un corps', () => {
  /** Les unités de `de` à `vers` à la Marche et à une allure plus vive, `null` hors d'atteinte. */
  const allures = (scene: Scene, c: Combatant, de: Pt, vers: Pt) => {
    const env = moveEnv(scene, { combatants: [c], zones: [] } as unknown as BattleState, c, cat);
    return [env, enCourant(env)].map((e) => { const cout = reachable(scene, de, 8, e, cat).get(tileKey(vers.x, vers.y, vers.z ?? 0)); return cout === undefined ? null : +cout.toFixed(3); });
  };

  it('la rune de Passage mène droit au travers du mur et de la porte close, à la Marche seule, sans s’y arrêter ; elle ne franchit pas l’air (DPG 34 l.255)', () => {
    const relique = { ...itemFromTrappingById('relique', idsDeTest)!, equipped: true, qualities: [{ id: 'rune-maitresse-de-passage' }] };
    const nain = corps('nain', RUE, { items: [relique] }), homme = corps('homme', RUE);
    const dedans = auMur(-1.6, -0.7), dansLeMur = auMur(1.6, 0.1);
    recomputeLoadout(nain, cat);
    expect([homme, nain].map((c) => allures(fermee, c, RUE, dedans))).toEqual([[null, null], [+ecart(RUE, dedans).toFixed(3), null]]);
    expect(allures(fermee, nain, RUE, dansLeMur)).toEqual([null, null]);
    const marche = marcheLibre(fermee, moveEnv(fermee, bataille(nain), nain, cat), cat);
    expect([dedans, dansLeMur].map((p) => marche.trajet(RUE, p) !== null)).toEqual([true, false]);
    expect(allures(fermee, nain, RUE, CHAMBRE)[0] ?? Infinity).toBeGreaterThan(ecart(RUE, CHAMBRE) + 1);
  });

  it('Grimpant passe le mur d’une terrasse à sa pleine vitesse, à toute allure, sans s’y tenir ni y être poussé (LDB 85 l.160-162)', () => {
    const terrasse: Scene = { ...villeDe([]), deplacement: 'libre', terrasses: [{ id: 't', altitudeM: 3, contour: [en(20, 10), en(40, 10), en(40, 30), en(20, 30)].map(({ x, y }) => ({ x, y })) }] };
    const de = en(16, 12), vers = en(24, 12), pose = (traits: Combatant['traits']) => combattantDeTest({ id: 'g', traits, pos: positionPosee(terrasse, de, cat) } as Partial<Combatant>);
    const grimpant = pose([{ id: 'grimpant' }]);
    expect([pose([]), grimpant].map((c) => allures(terrasse, c, de, vers))).toEqual([[null, null], [4, 4]]);
    expect(allures(terrasse, grimpant, de, en(20, 12))).toEqual([null, null]);
    const env = moveEnv(terrasse, { combatants: [grimpant], zones: [] } as unknown as BattleState, grimpant, cat);
    expect(pushAway(terrasse, { gx: 1, gy: 0 }, de, 4, env, cat).dest.x).toBeLessThan(en(20, 12).x);
  });
});

describe('la Charge, la Fuite et le Désengagement', () => {
  it('la Charge s’arrête juste en deçà de 2 m de sa cible', () => {
    const { banc, g, heros, garde } = duel(RUE, { x: RUE.x + 5.5, y: RUE.y + 0.3 });
    g().cliquerLeCombattant('garde', { confirm: true, intentionId: 'charge' });
    banc.jusquA((e) => !!attaqueEnCours(e));
    expect(attaqueEnCours(g())).toMatchObject({ fromCharge: true, targetId: 'garde' });
    expect(auContact(rue, heros(), garde(), cat)).toBe(true);
    expect(distanceDeContact(rue, heros(), garde(), cat) * M).toBeCloseTo(1.99, 3);
  });

  it('la Fuite n’offre que ce qui n’approche pas de l’adversaire, à la Course', () => {
    const { banc, g, heros, garde } = duel(RUE, { x: RUE.x - 0.9, y: RUE.y });
    engage(heros(), garde());
    completeFlee(g, banc.setState, heros().id, 'garde', 0);
    const portee = g().battle!.reachable;
    expect([[5.123, 0.4], [-0.3, 0]].map(([dx, dy]) => portee.has(tileKey(RUE.x + dx, RUE.y + dy, 0)))).toEqual([true, false]);
    expect(Math.min(...[...portee.keys()].map((k) => ecart({ x: Number(k.split(',')[0]), y: Number(k.split(',')[1]) }, garde().pos!)))).toBeGreaterThanOrEqual(0.9 - 1e-9);
  });

  it('l’Engagé se dégage d’abord ; son Avantage sacrifié, il part où il veut', () => {
    const { g, heros, garde } = duel(RUE, { x: RUE.x + 0.9, y: RUE.y }), but = { x: RUE.x - 2.345, y: RUE.y + 0.5 };
    engage(heros(), garde());
    poserLElan(heros(), 2);
    poserLElan(garde(), 0);
    expect(computeMoveReach(g).size).toBe(0);
    g().cliquerLaCaseDuCombat(but, { confirm: true });
    prendreLaVoie(g, 'sacrifier');
    expect(g().pendingCascade).toBeNull();
    g().cliquerLaCaseDuCombat(but, { confirm: true });
    expect(heros().pos).toMatchObject(but);
  });
});

describe('les poussées', () => {
  const pousse = (de: Pt, cible: Pt, unites: number, ...autres: Combatant[]) => {
    const mobile = corps('cible', cible);
    return pushAway(rue, sensDepuis(de, cible, echelleDe(rue)), cible, unites, moveEnv(rue, bataille(mobile, ...autres), mobile, cat), cat);
  };

  it('suit le vecteur réel, à 2° d’un axe', () => {
    const a = 2 * Math.PI / 180, cible = { x: RUE.x + Math.cos(a), y: RUE.y + Math.sin(a) };
    const attaquant = corps('a', RUE), pousseur = reculPerturbant({ scene: rue, battle: bataille(attaquant, corps('cible', cible)) }, attaquant, corps('cible', cible), 2 * M, cat)!;
    expect(pousseur.pushed).toBeCloseTo(2, 6);
    expect(pousseur.dest.x).toBeCloseTo(RUE.x + 3 * Math.cos(a), 6);
    expect(pousseur.dest.y).toBeCloseTo(RUE.y + 3 * Math.sin(a), 6);
  });

  it('s’arrête au mur, à son rayon', () => {
    const { dest, pushed, heurte } = pousse(auMur(3, 2.5), auMur(3, 1.5), 2);
    expect(heurte).toBe('obstacle');
    expect(pushed * M).toBeGreaterThan(0.5);
    expect(pushed * M).toBeLessThan(1.5 - 0.35);
    expect(HOMME.tient(dest)).toBe(true);
  });

  it('s’arrête au corps, à deux rayons ; la traction aussi, et à son ancre', () => {
    const mur = corps('mur', { x: RUE.x + 2, y: RUE.y }), { dest, heurte } = pousse({ x: RUE.x - 1, y: RUE.y }, RUE, 3, mur);
    expect(heurte).toBe('occupant');
    expect(ecart(dest, mur.pos!) * M).toBeCloseTo(0.72, 2);
    const tire = pullToward(rue, mur.pos!, RUE, 5, moveEnv(rue, bataille(mur, corps('cible', RUE)), corps('cible', RUE), cat), cat);
    expect(ecart(tire.dest, mur.pos!) * M).toBeCloseTo(0.72, 2);
  });

  it('au bord d’une trémie, tombe au premier point de sa course où il se reçoit (LDB 15 l.80)', () => {
    const r = pousse({ ...PRES_DE_LA_TREMIE, y: 37 }, PRES_DE_LA_TREMIE, 1);
    const [depart, bord, pied] = r.chemin;
    expect([depart, bord.z, pied, r.heurte]).toEqual([PRES_DE_LA_TREMIE, 2, r.dest, null]);
    expect(bord.y).toBeGreaterThan(depart.y);
    expect((pied.y - bord.y) * M, 'le premier appui sous sa ligne').toBeLessThanOrEqual(0.25);
    expect(r.chute, 'jusqu’à la volée').toBeCloseTo(espace.coteDe(bord)! - espace.coteDe(pied)!, 2);
    expect(HOMME.tient(r.dest)).toBe(true);
    // À plus de deux rayons du bord, à moins du premier appui.
    const auPied = { x: pied.x + 0.3 * Math.sin(25 * Math.PI / 180), y: pied.y + 0.3 * Math.cos(25 * Math.PI / 180) }, sol = HOMME.sol(auPied, espace.coteDe(pied)!)!;
    const occupe = pousse({ ...PRES_DE_LA_TREMIE, y: 37 }, PRES_DE_LA_TREMIE, 1, corps('au-pied', espace.pointA(auPied, sol)));
    expect([occupe.dest, occupe.heurte, occupe.chute], 'un corps au pied le retient au bord, sans heurt').toEqual([bord, null, undefined]);
  });
});

describe('la poussée d’un engin', () => {
  it('suit l’atteinte du chef, là où l’engin et lui tiennent', () => {
    const [chef, engin] = [corps('chef', auMur(3, 3.5), { mannedPoste: { crewIds: ['chef'] } } as unknown as Partial<Combatant>), corps('engin', auMur(3, 2), { size: 'grande' })];
    const portee = pushReachable(bataille(chef, engin), rue, chef, engin, cat), a = (long: number, vers: number) => { const p = auMur(long, vers); return portee.has(tileKey(p.x, p.y, 0)); };
    // L'engin de 0,8 m de rayon garde 1,5 m d'avance sur le chef : il touche le mur quand le chef en est à 2,3 m.
    expect([a(3, 2.6), a(3, 2), a(4.3, 3.4), a(3, 3.5)]).toEqual([true, false, true, false]);
  });
});

describe('la chute volontaire', () => {
  it('se saute du bord de la trémie sur la volée, et pas dans la rue plate', () => {
    const { g, heros } = duel(PRES_DE_LA_TREMIE, LOIN), vers = { ...PRES_DE_LA_TREMIE, y: PRES_DE_LA_TREMIE.y + 0.5 };
    g().franchirLArete({ ...PRES_DE_LA_TREMIE, x: PRES_DE_LA_TREMIE.x + 0.5 }, 'chute');
    expect([g().refus?.raison.motif, g().pendingCascade]).toEqual(['simplePas', null]);
    g().franchirLArete(vers, 'chute');
    const saut = g().pendingCascade!.participants[0]!.meta!.chute as { to: Pt; metres: number };
    expect(saut.to).toMatchObject({ x: vers.x, y: vers.y });
    expect(saut.to.z).toBeGreaterThan(1);
    expect(saut.to.z).toBeLessThan(2);
    expect(saut.metres).toBeCloseTo(espace.coteDe(PRES_DE_LA_TREMIE)! - espace.coteDe(saut.to)!, 2);
    expect(heros().pos).toMatchObject(PRES_DE_LA_TREMIE);
  });
});

describe('les places autour d’un point', () => {
  /** Chacune tient debout au niveau de `centre`, à deux rayons des autres et des `corps`. */
  function verifier(places: readonly Pt[], centre: Pt, autres: readonly Pt[]) {
    for (const [i, p] of places.entries()) {
      expect([memeNiveau(rue, p, centre, cat), HOMME.tient(p)]).toEqual([true, true]);
      for (const q of [...autres, ...places.slice(0, i)]) expect(ecart(p, q) * M).toBeGreaterThanOrEqual(0.72);
      expect(HOMME.cheminsDepuis(centre).cout(p)).not.toBeNull();
    }
  }

  it('les invoqués se posent autour du lanceur, à son niveau', () => {
    const places = freeTilesNear(rue, bataille(corps('lanceur', CHAMBRE)), CHAMBRE, 4, {}, cat);
    expect(places).toHaveLength(4);
    verifier(places, CHAMBRE, [CHAMBRE]);
    expect(Math.max(...places.map((p) => ecart(p, CHAMBRE))) * M).toBeLessThan(3);
  });

  it('la formation se serre autour du groupe, hors des places prises', () => {
    const prise = { x: RUE.x + 0.5, y: RUE.y }, places = formationDeCombat(rue, RUE, 4, new Set([tileKey(prise.x, prise.y, 0)]), 'S', cat).filter((p) => p !== null);
    expect(places).toHaveLength(4);
    expect(places[0]).toMatchObject(RUE);
    verifier(places, RUE, [prise]);
  });

  it('le cavalier à terre se relève à côté de sa monture', () => {
    const monture = corps('cheval', RUE, { size: 'grande', riderId: 'cavalier' }), cavalier = corps('cavalier', RUE, { mountId: 'cheval' });
    dismount(bataille(monture, cavalier), rue, cavalier, []);
    expect([cavalier.mountId, monture.riderId]).toEqual([undefined, undefined]);
    expect(ecart(cavalier.pos!, RUE) * M).toBeGreaterThanOrEqual(0.8 + 0.36);
    expect(ecart(cavalier.pos!, RUE) * M).toBeLessThan(2);
  });

  it('un Grand qui arrive écarte le petit de dessous son corps, et lui seul', () => {
    const { banc, g } = duel(LOIN, { x: 47, y: 42 }), grand = corps('grand', RUE, { size: 'grande' });
    const [petit, voisin] = [corps('petit', { x: RUE.x - 0.3, y: RUE.y }, { size: 'petite' }), corps('voisin', { x: RUE.x + 0.7, y: RUE.y }, { size: 'petite' })];
    banc.setState({ battle: { ...g().battle!, combatants: [grand, petit, voisin] } });
    displaceSmaller(g, banc.setState, grand);
    expect(ecart(petit.pos!, RUE) * M).toBeGreaterThanOrEqual(0.8 + 0.3);
    expect(voisin.pos).toMatchObject({ x: RUE.x + 0.7, y: RUE.y });
  });
});

describe('l’espace clos et la marche du groupe', () => {
  it('une ruelle est un espace clos, pas la rue', () => {
    const ruelle = { x: 31, y: 33.5 };
    expect(espace.pieceA(ruelle)).toBeUndefined();
    expect([ruelle, RUE].map((p) => estUnEspaceClos(rue, p, cat))).toEqual([true, false]);
  });

  it('le groupe marche d’un clic de la rue à la chambre, porte ouverte, et s’arrête porte close', () => {
    const banc = ouvrirLeBanc({ catalogue: cat }), g = banc.getState, H = heroDuDuel();
    banc.setState({ scene: rue, mode: 'exploration', party: [H], partyPos: RUE, battle: null });
    const chemin = exploreMovePlan(rue, CHAMBRE, cheminsDuGroupe(rue, RUE, [H], cat), () => true, cat)!.path;
    expect(chemin.length).toBeGreaterThan(4);
    marcherLeChemin(g, chemin);
    expect(g().partyPos).toMatchObject(CHAMBRE);
    banc.setState({ scene: fermee, partyPos: RUE });
    marcherLeChemin(g, chemin);
    expect(g().partyPos.z ?? 0).toBe(0);
    expect(espace.pieceA(g().partyPos)).toBeUndefined();
  });
});
