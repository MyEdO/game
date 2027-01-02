/**
 * Sur une scène au déplacement libre (`Scene.deplacement`), une distance de règle vaut ses mètres au livre, sans arrondi en
 * cases, et le flanc se juge à l'angle réel. LDB 15 l.12 ; CRB 035 l.7 ; LDB 14 l.62
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { createHero } from '../engine/character';
import { rangeBandId } from '../engine/modificateursDAttaque';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { chargeAdvantage, reachTiles, setEngaged } from '../engine/engagement';
import { distanceEntre, porteeEnCases } from '../engine/grid';
import { formeDeLaZdE, spellRangeTiles } from '../engine/magic';
import { chargeReach, climbMovementCost, distanceDeCourse, porteesDuSaut } from '../engine/movement';
import { demiDistance, scatter } from '../engine/scatter';
import type { SpellTarget } from '../engine/spellRange';
import type { Combatant, Weapon } from '../engine/types';
import { facingToward } from '../geometry/dir8';
import { echelleDe } from '../geometry/grid';
import { testScene } from '../scenes/scene.testkit';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { deAuDR } from './cascade.testkit';
import { casesDeLaPoussee } from './combat/porteBouclier';
import { attackEnv } from './combat/environnement';
import { heldGroundStanceBlock } from './combat/defense';
import { surUneIssue } from './combat/sortieDuCombat';
import { auContact } from './monde/footprint';
import { RAYON_DE_L_OEIL_M } from './monde/relief';
import { rectJouable, type Scene } from './monde/scene';
import { mountMovement } from './mount';
import { mettreAuContactDeLaProie } from './poursuiteDuCombat';
import type { BattleState } from './etatDeBataille';

const M_PAR_UNITE = 2;
const LIBRE = echelleDe({ metresPerTile: M_PAR_UNITE, deplacement: 'libre' });
const enMetres = (unites: number | null, mParUnite = M_PAR_UNITE): number => unites! * mParUnite;
/** Une échelle que ni la Marche ni l'Allonge ne remplissent d'unités entières. */
const M_ATYPIQUE = 2.5;
const ATYPIQUE = echelleDe({ metresPerTile: M_ATYPIQUE, deplacement: 'libre' });

const marcheur = (movement: number) => combattantDeTest({ movement });
const enCombat = (c: Combatant) => ({ combatants: [c] }) as unknown as BattleState;
const melee = (reach: string) => ({ type: 'melee', reach }) as unknown as Weapon;
const CIBLE = (target: SpellTarget) => formeDeLaZdE({ target, range: { kind: 'distance', value: 13, unite: 'm' }, famille: 'arcane' }, marcheur(3), { zone: 0, range: 0 }, LIBRE);
const rayon = (target: SpellTarget) => { const f = CIBLE(target); return f?.kind === 'disque' ? f.rayon : null; };
const LIGNE = CIBLE({ kind: 'area', span: 'ligne-longueur', metres: 9, largeurM: 3 });

/** Une seule direction, la diagonale : `LDB 14 l.142-149`. */
const DIAGONALE = catalogueDeTest({ 'dispersion.json': { id: 'dispersion', type: 'dispersion', label: 'Dispersion du témoin', die: { n: 1, sides: 1 }, distance: { n: 2, sides: 10 },
  entries: [{ id: 'nord-ouest', min: 1, max: 1, depuis: 'cible', dx: -1, dy: -1 }] } });

describe('chaque distance de règle mesurée sur une scène libre vaut ses mètres au livre', () => {
  it.each<[string, number, number]>([
    ['Marche à M 3 (LDB 15 l.18-31)', enMetres(mountMovement(enCombat(marcheur(3)), marcheur(3), ATYPIQUE), M_ATYPIQUE), 6],
    ['Course à M 3 et DR 1 (LDB 15 l.41)', enMetres(distanceDeCourse(2 * 3, 3, 1, 1, LIBRE, catalogueDuProcessus())), 19],
    ['Charge à M 3, Foulée 1,25 (LDB 15 l.35-37)', enMetres(chargeReach(3, 1.25, LIBRE, catalogueDuProcessus())), 15],
    ['saut tenté à M 3 (LDB 15 l.76)', enMetres(porteesDuSaut(3, LIBRE, catalogueDuProcessus()).max), 3],
    ['escalade de 1,3 m à M 3 (LDB 15 l.55)', enMetres(climbMovementCost(1.3, LIBRE)), 2.6],
    ['Allonge ordinaire (LDB 62 l.161-162)', enMetres(reachTiles(melee('Moyenne'), ATYPIQUE), M_ATYPIQUE), 2],
    ['Allonge très longue (LDB 62 l.161-162)', enMetres(reachTiles(melee('Très longue'), ATYPIQUE), M_ATYPIQUE), 4],
    ['Allonge considérable (LDB 62 l.161-162)', enMetres(reachTiles(melee('Considérable'), ATYPIQUE), M_ATYPIQUE), 6],
    ['portée d’un sort de 13 m (LDB 47 l.28)', enMetres(spellRangeTiles({ range: { kind: 'distance', value: 13, unite: 'm' } }, marcheur(3), LIBRE)), 13],
    ['rayon d’une zone de 3 m', enMetres(rayon({ kind: 'area', span: 'radius', metres: 3 })), 3],
    ['diamètre d’une zone de 3 m', enMetres(rayon({ kind: 'area', span: 'diameter', metres: 3 })), 1.5],
    ['largeur d’une ligne de 3 m (LRCC 23 l.191)', enMetres(LIGNE?.kind === 'ligne' ? LIGNE.largeur : null), 3],
    ['longueur d’une ligne de 9 m (LRCC 23 l.191)', enMetres(LIGNE?.kind === 'ligne' ? LIGNE.longueur : null), 9],
    ['aura de 5 m', enMetres(porteeEnCases(5, LIBRE)), 5],
    ['poussée au bouclier (AA 86 l.79)', enMetres(casesDeLaPoussee(2, { ...testScene(), metresPerTile: M_ATYPIQUE, deplacement: 'libre' }), M_ATYPIQUE), 2],
  ])('%s', (_nom, mesure, metres) => { expect(mesure).toBeCloseTo(metres, 9); });

  it('0 m reste 0 m, et la portée d’une arme s’arrête à sa Portée (LDB 14 l.50-86)', () => {
    expect([porteeEnCases(0, LIBRE), reachTiles(null, LIBRE)]).toEqual([0, 1]);
    const a21m = distanceEntre(LIBRE, { x: 0, y: 0 }, { x: 6.3, y: 8.4 });
    expect(enMetres(a21m)).toBeCloseTo(21, 9);
    const extreme = (portee: number) => rangeBandId(a21m, portee / 3, M_PAR_UNITE, {}, {});
    expect([extreme(21.1) !== null, extreme(20.9)]).toEqual([true, null]);
  });

  it('l’Avantage d’une Charge se gagne dès M mètres (LDB 15 l.37)', () => {
    expect([2.4, 2.5].map((d) => chargeAdvantage(5, d, 10, LIBRE))).toEqual([0, 1]);
  });

  it('la dispersion part de ses mètres exacts dans la direction normée, hors de la carte comprise (LDB 14 l.140-149)', () => {
    const vers = { x: 1, y: 1 };
    const arrivee = scatter({ x: 9, y: 9 }, vers, 1, 7, LIBRE, undefined, DIAGONALE);
    expect(enMetres(Math.hypot(arrivee.x - vers.x, arrivee.y - vers.y))).toBeCloseTo(7, 9);
    expect(arrivee.x).toBeCloseTo(arrivee.y, 9);
    expect(arrivee.x).toBeLessThan(0);
    expect(scatter({ x: 9, y: 9 }, vers, 1, 7, LIBRE, { x: -1, y: -2, w: 20, h: 20 }, DIAGONALE)).toEqual({ x: -1, y: arrivee.y });
    expect(demiDistance({ x: 0, y: 0 }, { x: 3, y: 4 }, LIBRE), 'la moitié de 10 m').toBeCloseTo(5, 9);
  });
});

describe('sur une scène libre, le cap est le secteur de l’angle réel', () => {
  it('à 10° du nord on regarde au nord, où la grille regarde au nord-est', () => {
    const [de, vers] = [{ x: 0, y: 0 }, { x: Math.sin(Math.PI / 18), y: -Math.cos(Math.PI / 18) }];
    expect([facingToward(de, vers, LIBRE), facingToward(de, vers, M_PAR_UNITE), facingToward(de, de, LIBRE)]).toEqual(['N', 'NE', 'S']);
  });
});

describe('le combat lit l’échelle de sa scène', () => {
  let banc: Banc;
  const g = () => banc.getState();
  beforeEach(() => { banc = ouvrirLeBanc(); });

  /** Le héros en (10,10) à son tour, l'ennemi à portée, sur la scène de test jouée sans cases ou à cases. */
  function auTour(deplacement: 'libre' | undefined): { H: Combatant; E: Combatant } {
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 });
    hero.characteristics.agilite = 70;
    banc.setState({ party: [hero] });
    g().lancerLaScene({ ...testScene(), metresPerTile: M_PAR_UNITE, deplacement });
    g().lancerLeCombat('enc-mutants');
    g().fenetreValider('debutDuRound');
    banc.abandonner();
    const b = g().battle!;
    const H = b.combatants.find((c) => c.camp === 'groupe')!;
    H.pos = { x: 10, y: 10 };
    H.engagedWith = [];
    const ennemis = b.combatants.filter((c) => c.camp === 'ennemis');
    for (const e of ennemis) e.pos = { x: 28, y: 1 };
    banc.setState({ battle: { ...b, turn: b.order.indexOf(H.id), acted: false, movementUsed: 0, action: null, preview: null }, pendingCascade: null });
    return { H, E: ennemis[0] };
  }

  it.each([['libre', 12.5], [undefined, 12]] as const)('Course jouée à DR 1 (déplacement %s) : 8 + 16 + 1 = 25 m', (deplacement, budget) => {
    const { H } = auTour(deplacement);
    expect(heldGroundStanceBlock(g().battle!, H, echelleDe(g().scene)), 'précondition : le héros peut se déplacer').not.toMatchObject({ motif: 'stanceNoMovementToYield' });
    g().ouvrirLaCourse({ x: 12, y: 10 });
    const st = g().pendingCascade!.participants.find((e) => e.kind === 'course')!;
    g().jetLancer('cascade', st.id);
    g().jetImposerLeResultat('cascade', deAuDR(st, 1), st.id);
    g().jetValider('cascade');
    expect(g().battle!.runBudget).toBe(budget);
  });

  it('une issue du plateau se gagne à 2 m de son bord ou d’un accès, une case touchée sur la grille (#7448)', () => {
    const scene = { ...testScene(), metresPerTile: M_PAR_UNITE, deplacement: 'libre' as const, entryPoints: { acces: { x: 9, y: 4 } } };
    const issue = (s: Scene, x: number, y: number) => surUneIssue(s, combattantDeTest({ pos: { x, y } }), g().catalogue);
    const { w } = rectJouable(scene);
    // Le bord ouest est à x = −0,5, le bord est à x = w − 0,5 ; 2 m valent une unité.
    expect([0.5, 0.6, w - 1.6, w - 1.5, -3].map((x) => issue(scene, x, 8))).toEqual([true, false, false, true, true]);
    expect([[9.9, 4], [10.1, 4], [9.8, 4.8]].map(([x, y]) => issue(scene, x, y))).toEqual([true, false, false]);
    const grille = { ...scene, deplacement: undefined };
    expect([issue(grille, 0, 8), issue(grille, 1, 8), issue(grille, 9, 4), issue(grille, 10, 4)]).toEqual([true, false, true, false]);
  });

  it('un poursuivant lancé seul rejoint sa proie au contact, sans la chevaucher (CRB 032 l.126)', () => {
    const { H, E } = auTour('libre'), { battle, scene, catalogue } = g();
    H.pos = { x: 10.3, y: 10.7 };
    mettreAuContactDeLaProie(scene!, { ...battle!, occasion: { proie: H.id, chasseurs: [E.id] } }, catalogue);
    expect(auContact(scene, E, H, catalogue)).toBe(true);
    expect(enMetres(Math.hypot(E.pos!.x - H.pos.x, E.pos!.y - H.pos.y))).toBeGreaterThan(2 * RAYON_DE_L_OEIL_M);
  });

  it.each([['libre', 67, false], ['libre', 67.5, false], ['libre', 68, true], ['libre', 293, false], ['libre', 292, true], ['libre', 180, true], [undefined, 68, false], [undefined, 90, true]] as const)(
    'déplacement %s, un assaillant à %d° du cap de sa cible : flanc ou dos %s (LDB 14 l.62)', (deplacement, degres, flanc) => {
      const { H, E } = auTour(deplacement);
      const angle = (degres * Math.PI) / 180;
      E.pos = { x: 10, y: 9 };
      const [x, y] = [Math.sin(angle), -Math.cos(angle)].map((v) => (Math.abs(v) < 1e-9 ? 0 : v));
      H.pos = { x: E.pos.x + x, y: E.pos.y + y };
      setEngaged(H, E);
      banc.setState({ facing: { ...g().facing, [E.id]: 'N' } });
      expect(attackEnv(banc.getState, H, E, H.weapons.find((w) => w.type === 'melee')!).flankRear).toBe(flanc);
    });
});
