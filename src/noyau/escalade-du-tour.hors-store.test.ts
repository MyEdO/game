/**
 * Gravir une paroi ou une échelle d'un Tour à l'autre, par le geste d'arête du joueur, de l'IA et d'un invité : les mètres du
 * livre, la hauteur gardée, les mains, la chute. LDB 15 l.53-57, l.80-84 ; CRB 032 l.13-17 ; LDB 13 l.106 ; #4884
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { poserLEtat } from '../engine/poseDesEtats';
import { combattantDeTest, type SurchargeDeCombattant } from '../engine/combattantDeTest.testkit';
import type { Combatant, ItemInstance } from '../engine/types';
import { garanti } from '../lib/garanti';
import { catalogueDuBanc, catalogueDuJeu5e, ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { appliquerLIntentionDUnSiege } from './intentionsDeSiege';
import { draineCascade } from './cascade.testkit';
import { donnerUnTourNeuf, poser } from './combatDeTest.testkit';
import { gestesDuMobileDuTour } from './gestesDExploration';
import { type Scene } from './monde/scene';
import { type WallClimb } from './monde/escalade';
import { placeCombatant } from './monde/spawn';
import { jouerLeTourDeLIA, lancerLeRoundDu } from './ouvertureDuTour.testkit';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { idDuTest, testOuvert } from './testDeScene.testkit';
import { emptyScene } from './monde/sceneNeuve';

const PIED = { x: 2, y: 2 }, SOMMET = { x: 2, y: 1 };
let banc: Banc;
const g = () => banc.getState();
const cat = () => g().catalogue;
/** La case de `id`, sans sa couche ni sa hauteur. */
const ou = (id = 'h') => { const { x, y } = garanti(lu(id).pos, id, 'case'); return { x, y }; };
const lu = (id = 'h'): Combatant => garanti(g().battle?.combatants.find((c) => c.id === id), id, 'combattant');
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE), desFixes: true }); });
afterEach(() => { banc.abandonner(); });

/** Un plateau de `metres` m au nord de la rangée 2, et une seule arête grimpable, entre `PIED` et `SOMMET`. */
function falaise(climb: WallClimb, metres: number): Scene {
  const s = emptyScene('scene-test', 6, 6);
  s.layers[0].height = Array.from({ length: 36 }, (_, i) => (i < 12 ? metres : 0));
  s.walls = [{ ...PIED, side: 'N', climb }];
  return s;
}
/** `h` à `pos`, son tour, face à `x` ; Escalade 30, Mouvement 4. */
function monter({ climb = { kind: 'surface' }, metres = 6, pos = PIED, h = {}, x = {} }: { climb?: WallClimb; metres?: number; pos?: typeof PIED; h?: SurchargeDeCombattant; x?: SurchargeDeCombattant } = {}): void {
  poser(banc, [
    combattantDeTest({ id: 'h', label: 'Hilda', camp: 'groupe', pos: { ...pos }, ...h }),
    combattantDeTest({ id: 'x', label: 'X', camp: 'ennemis', pos: { x: 5, y: 5 }, ...x }),
  ], 'h');
  const scene = falaise(climb, metres);
  banc.setState({ scene });
  for (const c of g().battle!.combatants) placeCombatant(c, scene, c.pos!, cat());
}
const grimper = (vers = SOMMET) => g().franchirLArete(vers, 'escalade');
/** Le Test d'Escalade ouvert, son d100 à `de`, et ce qui le suit. */
function jeter(de: number): void {
  g().jetLancer('cascade', idDuTest(g()));
  g().jetImposerLeResultat('cascade', de, idDuTest(g()));
  g().jetValider('cascade');
}
const tourSuivant = () => donnerUnTourNeuf(banc, 'h', { movedPreAction: false, loadoutSwapped: false });
const enjeu = () => { const p = g().pendingCascade; return p?.participants[p.cursor]?.stake; };
const gestes = () => gestesDuMobileDuTour(g()).map((o) => o.libelle);
const epee: ItemInstance = { uid: 'epee', trappingId: 'epee', label: 'Épée', qty: 1, kind: 'melee', qualities: [], enc: 1, equipped: true };
/** L'épée en main, seul set de son porteur. */
const arme: SurchargeDeCombattant = { items: [epee], loadouts: [{ id: 'lo1', main: 'epee' }], activeLoadoutId: 'lo1', weapons: [{ label: 'Épée', uid: 'epee', hand: 'main', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [] }] };

describe('une paroi (LDB 15 l.57 ; CRB 032 l.15)', () => {
  it('six mètres en deux Tours : la moitié du Mouvement et le DR, la hauteur gardée, le Mouvement intact', () => {
    monter();
    expect(gestes()).toContain('Escalader : Intermédiaire (+0), 0 m faits, 6 m restants');
    grimper();
    expect(enjeu()).toMatchObject({ key: { kind: 'escalade-du-tour-sans-chute' }, values: { gain: 2, reste: 6 } });
    jeter(18);
    expect([ou(), lu().escalade, g().battle!.acted, g().battle!.movementUsed]).toEqual([PIED, { arrivee: SOMMET, gravis: 4 }, true, 0]);
    expect(g().battle!.log.map((e) => e.entree)).toContainEqual({ sorte: 'geste', acteur: { id: 'h', nom: 'Hilda' }, geste: { verbe: 'grimper', metres: 4, reste: 2 }, deFixe: true });
    tourSuivant();
    expect(gestes()).toEqual(['Escalader : Intermédiaire (+0), 4 m faits, 2 m restants', 'Revenir à son point de départ : Intermédiaire (+0), 4 m faits, 4 m restants']);
    grimper();
    expect(enjeu()).toMatchObject({ key: { kind: 'escalade-du-tour' }, values: { gain: 2, reste: 2, metres: 4 } });
    jeter(18);
    expect([ou(), lu().escalade]).toEqual([SOMMET, undefined]);
  });

  it('sur la paroi, on ne marche ni ne court ; l’échec simple laisse à la même hauteur', () => {
    monter();
    grimper();
    jeter(18);
    tourSuivant();
    g().cliquerLaCase({ x: 3, y: 2 }, undefined, { confirm: true });
    expect([ou(), g().refus?.raison]).toEqual([PIED, { motif: 'surLaParoi', qui: 'Hilda' }]);
    grimper();
    jeter(45);
    expect(lu().escalade?.gravis).toBe(4);
  });

  it('on en redescend au même rythme, par le même Test', () => {
    monter();
    grimper();
    jeter(18);
    tourSuivant();
    grimper(PIED);
    expect(enjeu()).toMatchObject({ values: { gain: 2, reste: 4 } });
    jeter(28);
    expect(lu().escalade?.gravis).toBe(1);
    tourSuivant();
    grimper(PIED);
    jeter(28);
    expect([ou(), lu().escalade]).toEqual([PIED, undefined]);
  });

  it('du sommet, la descente se compte de même, et la chute vaut la hauteur qui reste', () => {
    monter({ pos: SOMMET });
    grimper(PIED);
    expect(enjeu()).toMatchObject({ values: { gain: 2, reste: 6, metres: 6 } });
    jeter(18);
    tourSuivant();
    grimper(PIED);
    expect(enjeu()).toMatchObject({ values: { gain: 2, reste: 2, metres: 2 } });
    jeter(78);
    expect([ou(), lu().escalade]).toEqual([PIED, undefined]);
    expect(g().pendingCascade?.participants.filter((e) => e.kind === 'chuteDe')).toMatchObject([{ actorId: 'h', meta: { chuteMetres: 2 } }]);
  });

  it('à mi-hauteur, l’échec à −4 DR fait tomber de la hauteur gravie, au pied', () => {
    monter();
    grimper();
    jeter(18);
    tourSuivant();
    grimper();
    jeter(78);
    expect(g().pendingCascade?.participants.filter((e) => e.kind === 'chuteDe')).toMatchObject([{ actorId: 'h', meta: { chuteMetres: 4 } }]);
    const avant = lu().wounds.current;
    draineCascade(g);
    expect([ou(), lu().escalade, lu().wounds.current < avant]).toEqual([PIED, undefined, true]);
  });

  it.each([['a-terre', true], ['inconscient', true], ['assourdi', false]])('subir %s fait lâcher prise ? %s', (etat, tombe) => {
    monter();
    grimper();
    jeter(18);
    poserLEtat(lu(), etat, 1, cat(), { auteur: null });
    expect(!lu().escalade).toBe(tombe);
    expect((g().pendingCascade?.participants ?? []).filter((e) => e.label === 'Dégâts de chute')).toHaveLength(tombe ? 1 : 0);
  });

  it('les deux mains libres : l’arme se range par le set du Tour, et le set déjà changé refuse', () => {
    monter({ h: arme });
    banc.setState({ battle: { ...g().battle!, loadoutSwapped: true } });
    grimper();
    expect([g().refus?.raison, g().battle!.acted, testOuvert(g())]).toEqual([{ motif: 'mainsPrises', qui: 'Hilda' }, false, null]);
    tourSuivant();
    grimper();
    expect([lu().weapons.some((w) => w.uid === 'epee'), g().battle!.loadoutSwapped, g().battle!.acted]).toEqual([false, true, true]);
    jeter(28);
    expect(lu().escalade?.gravis).toBe(3);
  });

  it('sans le Talent Grimpeur exigé : refusée ; l’Action déjà prise : refusée', () => {
    monter({ climb: { kind: 'surface', requiresGrimpeur: true } });
    grimper();
    expect(g().refus?.raison).toEqual({ motif: 'paroiTropDifficile', qui: 'Hilda' });
    monter();
    banc.setState({ battle: { ...g().battle!, acted: true } });
    grimper();
    expect(g().refus?.raison).toEqual({ motif: 'testSansAction', qui: 'Hilda', test: 'escalade' });
  });

  it('la partie relue sur la paroi, son Test ouvert, reprend à la même hauteur', () => {
    monter();
    grimper();
    jeter(18);
    tourSuivant();
    grimper();
    chargerSurLeBanc(banc, sauverLeBanc(banc));
    expect(lu().escalade).toEqual({ arrivee: SOMMET, gravis: 4 });
    jeter(28);
    expect(ou()).toEqual(SOMMET);
  });

  it('en coop, l’invité grimpe avec son héros et sa hauteur se garde chez l’hôte', () => {
    monter();
    banc.setState((s) => ({ net: { ...s.net, mode: 'hote', mySeat: 0, roomCode: 'ABCDEF', seatNames: { 0: 'Hôte', 1: 'Invité' }, ownership: { h: 1 }, slots: [1, 1, 0, 0] } }));
    expect(appliquerLIntentionDUnSiege(g, 1, 'franchirLArete', [SOMMET, 'escalade'])).toBe('appliquee');
    expect(appliquerLIntentionDUnSiege(g, 1, 'jetLancer', ['cascade', idDuTest(g())])).toBe('appliquee');
    g().jetImposerLeResultat('cascade', 28, idDuTest(g()));
    expect(appliquerLIntentionDUnSiege(g, 1, 'jetValider', ['cascade'])).toBe('appliquee');
    expect(lu().escalade?.gravis).toBe(3);
  });

  it('l’IA grimpe jusqu’à sa cible, Tour après Tour, l’arme rangée', () => {
    monter({ pos: { x: 2, y: 0 }, x: { pos: { ...PIED }, characteristics: { force: 95 }, ...arme } });
    const hauteurs: (number | undefined)[] = [];
    for (let i = 0; i < 4 && ou('x').y === PIED.y; i++) {
      tourSuivant();
      jouerLeTourDeLIA(banc, 'h', 'x');
      draineCascade(g);
      lancerLeRoundDu(banc);
      hauteurs.push(lu('x').escalade?.gravis);
    }
    expect(hauteurs[0]).toBeGreaterThan(0);
    expect(ou('x').y).toBe(SOMMET.y);
  });
});

describe('une échelle (LDB 15 l.55 ; CRB 032 l.13)', () => {
  const echelle = { kind: 'ladder' } as const;
  it('le Mouvement qui y suffit la gravit sans Test, comme avant', () => {
    monter({ climb: echelle, metres: 4 });
    grimper();
    expect([ou(), g().battle!.acted, g().battle!.movementUsed]).toEqual([SOMMET, false, 4]);
  });

  it('plus haute, elle se gravit de tout le Mouvement, puis, par l’Action, du Mouvement et du DR en plus', () => {
    monter({ climb: echelle, metres: 12 });
    grimper();
    expect([lu().escalade?.gravis, g().battle!.acted, testOuvert(g())]).toEqual([4, false, null]);
    grimper();
    expect(testOuvert(g())).toMatchObject({ target: 50 });
    expect(enjeu()).toMatchObject({ values: { gain: 4, reste: 8 } });
    jeter(28);
    expect([lu().escalade?.gravis, g().battle!.acted]).toEqual([11, true]);
    tourSuivant();
    grimper();
    expect([ou(), g().battle!.movementUsed]).toEqual([SOMMET, 1]);
  });

  it('le Test raté à −3 DR monte encore : du Mouvement, moins ses DR', () => {
    monter({ climb: echelle, metres: 12 });
    grimper();
    grimper();
    jeter(88);
    expect([lu().escalade?.gravis, g().battle!.acted, g().pendingCascade?.participants.some((e) => e.kind === 'chuteDe') ?? false]).toEqual([5, true, false]);
  });

  it('une arme en main n’y gêne pas', () => {
    monter({ climb: echelle, metres: 4, h: arme });
    banc.setState({ battle: { ...g().battle!, loadoutSwapped: true } });
    grimper();
    expect(ou()).toEqual(SOMMET);
  });
});

it('au cœur 5e, la même paroi et la même échelle se jouent de même (CRB 032 l.13-15)', () => {
  banc = ouvrirLeBanc({ catalogue: catalogueDuJeu5e(), desFixes: true });
  monter();
  grimper();
  jeter(5);
  expect(lu().escalade?.gravis).toBeGreaterThanOrEqual(2);
});
