/**
 * LE GESTE QU'UN SORT OFFRE SUR CE QU'IL A POSÉ : sa zone, qui change de place à la portée du Sort, et ses cibles, que le geste reprend.
 * Sorts de fixture. LDB 48 l.100 ; LRCC 23 l.269 ; VDM 45 l.167 ; LDB 49 l.43
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { catalogueAvec, sourceDuCoeur } from '../data/catalogueAvec.testkit';
import { findSpellById, type SpellData } from '../data';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import type { Flow } from '../engine/flowCore';
import type { CastResult } from '../engine/magic';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { drFixe } from '../engine/tests.testkit';
import type { Combatant } from '../engine/types';
import { garanti } from '../lib/garanti';
import { offresDeLActif } from './verbesDeLaBarre';
import { ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { donnerUnTourNeuf, poser } from './combatDeTest.testkit';
import { applyCast } from './combat/resolutionDuSort';
import { commitPlacedZone } from './combat/lancement';
import { buildAiInput } from './combat/vueIA';
import type { Jeu } from './etat';
import { chooseEnemyAction } from './monde/ai';
import { discTiles } from './monde/zones';
import { intentAllowedFor } from './netOwnership';
import { jouerLeTourDeLIA } from './ouvertureDuTour.testkit';
import { PASSE } from './laissezPasser.testkit';

const modele = garanti(findSpellById('alerte'), 'alerte', 'sort modèle');
const ops = (on: 'caster' | 'target' | 'ciblesDuSort', ...liste: GameOp[]): Flow => ({ kind: 'effet', effet: { type: 'ops', on, ops: liste } });
const BLESSE: Flow = ops('target', { op: 'wounds', amount: 3, ignoreTB: true, ignoreAP: true });
const sort = (id: string, champs: object, ...liste: GameOp[]): SpellData => ({
  ...modele, id, label: id, duration: { kind: 'rounds', value: 5 }, range: { kind: 'distance', value: 12, unite: 'm' }, source: sourceDuCoeur('4e'),
  effects: ops('caster', ...liste), ...champs,
}) as never;
const NUEE = sort('nuee-du-banc', { target: { kind: 'area', span: 'radius', metres: 2 } },
  { op: 'zone', shape: 'disc', perRound: BLESSE } as never, { op: 'gesteOffert', cout: 'gratuit', flow: ops('caster', { op: 'deplacerLaZone' }) });
const MALEDICTION = sort('malediction-du-banc', { target: { kind: 'count', n: 1 } },
  { op: 'gesteOffert', flow: ops('ciblesDuSort', { op: 'wounds', amount: 4, ignoreTB: true, ignoreAP: true }) });
const CAT = catalogueAvec({ 'spells.json': [NUEE, MALEDICTION] } as never, { regles: SANS_DEROUTE, coeur: '4e' });
const geste = (s: SpellData) => `spells/${s.id}`;

let banc: Banc;
const g = () => banc.getState();
const lu = (id: string): Combatant => garanti(g().battle!.combatants.find((c) => c.id === id), id, 'combattant');
const pion = (id: string, camp: 'groupe' | 'ennemis', x: number, y: number): Combatant =>
  combattantDeTest({ id, label: id, camp, pos: { x, y }, movement: 4, wounds: blessuresDeBase(20) });
const lancer = (qui: string, s: SpellData, cibles: string[], centre?: { x: number; y: number }): void => {
  const res: CastResult = { cast: true, roll: 44, target: 60, sl: drFixe(0), isCritical: false, isFumble: false };
  applyCast(g, banc.setState, PASSE, lu(qui), cibles.map(lu), s, res, false, undefined, centre ? { pose: { centre, cases: discTiles(centre, 1), forme: { kind: 'disque', rayon: 1 } } } : {});
  donnerUnTourNeuf(banc, qui);
};
const offres = (qui = 'mage') => offresDeLActif({ active: lu(qui), battle: g().battle!, scene: g().scene, gameTime: g().gameTime, state: g() }).filter((o) => o.args.gesteOffertId?.startsWith('spells/'));
const couverte = (x: number, y: number): boolean => g().battle!.zones![0].tiles.some((t) => t.x === x && t.y === y);

beforeEach(() => {
  banc = ouvrirLeBanc({ catalogue: CAT, cadence: 'manuel', desFixes: true });
  poser(banc, [pion('mage', 'groupe', 1, 1), pion('pres', 'ennemis', 5, 1), pion('loin', 'ennemis', 6, 5)], 'mage');
});

describe('la zone que son lanceur déplace (LDB 48 l.100)', () => {
  const demander = (): void => { lancer('mage', NUEE, [], { x: 5, y: 1 }); banc.actions.jouerLeGesteOffert('mage', geste(NUEE)); };

  it('prend la case choisie, garde sa durée et ce qu’elle fait ; le journal dit son cap', () => {
    demander();
    expect(g().pendingZoneADeplacer).toEqual({ casterId: 'mage', spellId: NUEE.id });
    const { duration, perRound } = g().battle!.zones![0];
    commitPlacedZone(g, banc.setState, { x: 6, y: 5 });
    expect([g().pendingZoneADeplacer, couverte(5, 1), couverte(6, 5)]).toEqual([null, false, true]);
    expect(g().battle!.zones).toHaveLength(1);
    expect(g().battle!.zones![0]).toMatchObject({ duration, perRound });
    expect(g().battle!.log.flatMap((l) => (l.entree?.sorte === 'zone' && l.entree.issue === 'deplacee' ? [l.entree.deplacement?.cap] : []))).toEqual(['S']);
  });

  it('refuse une case hors de la portée du Sort, mesurée de son lanceur', () => {
    demander();
    commitPlacedZone(g, banc.setState, { x: 15, y: 12 });
    expect([!!g().pendingZoneADeplacer, couverte(5, 1)]).toEqual([true, true]);
  });

  it('attend au siège de son lanceur seul', () => {
    demander();
    const s = { ...g(), net: { ...g().net, mode: 'hote', seats: [0, 1], ownership: { mage: 1 } } } as Jeu;
    expect([0, 1].map((siege) => intentAllowedFor(s, siege, 'cliquerLaCase', [{ x: 6, y: 5 }]))).toEqual([false, true]);
  });

  it('la zone d’un autre lanceur du même Sort ne bouge pas', () => {
    lancer('pres', NUEE, [], { x: 1, y: 6 });
    demander();
    commitPlacedZone(g, banc.setState, { x: 6, y: 5 });
    expect(couverte(1, 6)).toBe(true);
  });

  it('l’IA mène la sienne sur ses adversaires, et la laisse où elle vaut autant', () => {
    poser(banc, [pion('heros', 'groupe', 1, 1), pion('ami', 'groupe', 2, 2), pion('sorcier', 'ennemis', 5, 1)], 'sorcier');
    lancer('sorcier', NUEE, [], { x: 6, y: 5 });
    const decision = () => chooseEnemyAction(buildAiInput(lu('sorcier'), g));
    expect(decision()).toEqual({ kind: 'gesteOffert', gesteId: geste(NUEE) });
    jouerLeTourDeLIA(banc, 'heros', 'sorcier');
    expect([couverte(1, 1), couverte(2, 2), g().pendingZoneADeplacer]).toEqual([true, true, null]);
    donnerUnTourNeuf(banc, 'sorcier');
    for (const e of lu('sorcier').activeEffects!) if (e.gesteOffert) delete e.gesteOffert.joueAuRound;
    expect(decision()).not.toMatchObject({ kind: 'gesteOffert' });
  });
});

describe('le geste sur les cibles du Sort (LDB 49 l.43)', () => {
  it('s’offre et agit sur la cible du lancement, elle seule', () => {
    lancer('mage', MALEDICTION, ['loin']);
    expect(offres().map((o) => [o.gate.ok, o.args.targetId])).toEqual([[true, 'loin']]);
    const avant = lu('loin').wounds.current;
    banc.actions.jouerLeGesteOffert('mage', geste(MALEDICTION), 'loin');
    expect([avant - lu('loin').wounds.current, lu('pres').wounds.current, g().battle!.acted]).toEqual([4, lu('pres').wounds.max, true]);
  });

  it('se refuse sur une autre cible, et quand la sienne est morte', () => {
    lancer('mage', MALEDICTION, ['loin']);
    banc.actions.jouerLeGesteOffert('mage', geste(MALEDICTION), 'pres');
    expect(lu('pres').wounds.current).toBe(lu('pres').wounds.max);
    lu('loin').dead = true;
    banc.actions.jouerLeGesteOffert('mage', geste(MALEDICTION), 'loin');
    expect(g().battle!.acted).toBe(false);
    expect(offres().filter((o) => o.gate.ok)).toEqual([]);
  });
});
