/**
 * Les deux tanks à vapeur du catalogue, leurs pièces et leurs munitions, joués par les gestes du noyau : quatre postes, la
 * réserve qui borne le Round, les incidents, la Salve, le jet de vapeur, l'équipage ennemi. Les pièces qu'aucun ne porte
 * tirent d'un tank de fixture, qui est celui du catalogue à d'autres `postes`.
 * EW 16 l.11-31 ; EW 17 ; EW 18 l.17-41 ; EW 19 l.3-50, l.91-110, l.112-131 ; #7491
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { poserLeDataset } from '../data/datasetDeTest.testkit';
import { composer, entreeDe } from '../data/schemas/catalogue/catalogue';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { schema as vehiculesSchema } from '../data/schemas/defs/voyage/vehicles';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import vehiculesJson from '../data/vehicles.json';
import { stacks } from '../engine/pionsDEtat';
import { applyOps } from '../engine/ops';
import { blessuresPosees, poserLesBlessures } from '../engine/characteristics';
import { loadedAmmo, weaponWithAmmo } from '../engine/items/munitions';
import { etatDeLaJauge, jaugesTenues } from '../engine/jauges';
import { critiquesDeNavireDe } from '../engine/journal.testkit';
import type { Combatant, ShipPoste } from '../engine/types';
import { catalogueDuBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { lesDesA } from './battleRng.testkit';
import { avanceEtapeCascade, draineCascade, type PoseDe } from './cascade.testkit';
import { codexLookupById } from './codex/registry';
import type { CodexRow } from './codex/fiche';
import { atteintsDuCoup } from './combat/critique';
import { refusDeLaManoeuvre, refusDeLaPiece } from './effetsDeManoeuvre';
import { cliquerSurLeCombattant } from './combatOrParty.testkit';
import { apaiser, avancer, corpsDuBanc, homme, lancerLEngin, MENER, tourDe, type Mise, type Station } from './enginQuiEperonne.testkit';
import type { SceneEntity } from './monde/scene';
import { bordQuiSepare, serveAtPoste } from './monde/shipPostes';
import { franchirLeRound, jouerLeTourDeLIA, lancerLeRoundDu } from './ouvertureDuTour.testkit';
import { PASSE } from './laissezPasser.testkit';
import { attaqueEnCours } from './combat/attaqueEnCours';
import { lancerLAttaque } from './attaque.testkit';

const AU_TRIPLE_CANON = 'tank-a-vapeur-au-triple-canon';
const AU_CANON = 'tank-a-vapeur-au-canon-a-vapeur';
const TANKS = [AU_TRIPLE_CANON, AU_CANON];
const VAPEUR = { en: { id: 'points-de-vapeur' as const } };
const BOULET = 'boulet-de-tank-et-poudre';

poserLeDataset('vehicles', (l) => {
  const tank = l.find((v) => v.id === AU_CANON)!;
  const piece = (engin: 'mortier-a-vapeur' | 'pierrier-de-tank' | 'triple-canon-feu-d-enfer', ammo: Record<string, number>, plus: object = {}) => ({ engin: { id: engin }, count: 1, station: { id: 'tir' as const }, munitions: ammo, ...plus });
  return [...l,
    { ...tank, id: 'tank-au-mortier-de-test', label: 'Tank au mortier', postes: [piece('mortier-a-vapeur', { 'bombe-de-mortier': 2, 'bombe-incendiaire-mortier': 2 }, { cout: { ...VAPEUR, points: 4 }, unParRound: true }), piece('pierrier-de-tank', { 'balles-et-poudre-pierrier': 5, 'petites-munitions-et-poudre-pierrier': 5 })] },
    // La même pièce sans son tir unique : sa Salve s'enchaîne au même Tour. EW 19 l.104
    { ...tank, id: 'tank-a-la-salve-de-test', label: 'Tank à la salve', postes: [piece('triple-canon-feu-d-enfer', { [BOULET]: 12 })] },
  ];
});

const COMPETENCES: Combatant['skills'] = [
  { id: 'metier', spec: 'ingenieur', characteristic: 'intelligence', advances: 40 },
  { id: 'projectiles', spec: 'ingenierie', characteristic: 'capacite-de-tir', advances: 10 },
];
const QUATRE: Station[] = ['locomotion', 'chaudiere', 'tir', 'tir'];
let banc: Banc;
const g = () => banc.getState();
const cat = () => g().catalogue;
const lu = (id: string): Combatant => corpsDuBanc(banc, id);
const piece = (i = 0): ShipPoste => lu('char').postes![i];
const score = (): number => { const c = lu('char'); return etatDeLaJauge(c.jauges, jaugesTenues(c, cat())[0]).score; };
const pions = (etat: string, id = 'char'): number => stacks(lu(id), etat, cat());
const pertes = (id: string): number => lu(id).wounds.max - lu(id).wounds.current;
const refus = (i: number) => refusDeLaPiece(g().battle!.combatants, piece(i).item.uid, cat());
const mecanicien = (id: string, station: Station): SceneEntity => ({ id, kind: 'personnage', creature: { id: 'mecanicien-de-tank-a-vapeur' }, label: id, pos: { x: 5, y: 10 }, station: { id: station } });
const lancer = (mise: Mise): void => { banc = lancerLEngin({ competences: COMPETENCES, ...mise }); draineCascade(banc.getState); apaiser(banc); };
/** `id` prend la pièce `i` à son Tour, son Tour rendu neuf. */
function servir(id: string, i: number): void {
  tourDe(banc, id);
  if (piece(i).crewIds?.includes(id)) return;
  g().servirLePoste(piece(i).item.uid);
  tourDe(banc, id);
}
/** `id` tire sa pièce sur `cible` au dé `de`, tout autre d100 à `autre` ; ses suites jouées. Rend la cible du Test. */
function tirer(cible: string, de = 35, autre = 95): number | undefined {
  let seuil: number | undefined;
  lesDesA(5, de, () => {
    if (g().battle!.selectedAttack !== 'poste') g().armerLAttaque('poste');
    for (let n = 0; n < 2 && !attaqueEnCours(g()) && !g().pendingCascade; n++) cliquerSurLeCombattant(banc.getState, cible);
    if (attaqueEnCours(g())) {
      lancerLAttaque(g());
      seuil = attaqueEnCours(g())?.result?.attackerDetail?.target;
      g().jetValider('cascade');
    } else if (g().pendingCascade) g().jetLancer('cascade');
  });
  lesDesA(5, autre, () => { draineCascade(banc.getState, 200); });
  return seuil;
}
/** Le chauffeur `id` monte la pression de `n` points, son Test réussi à 0 DR. EW 18 l.17-21 */
function chauffer(id: string, n: number): void {
  tourDe(banc, id);
  g().manoeuvrerSurSoi('chauffer');
  const etape = () => g().pendingCascade!.participants[g().pendingCascade!.cursor];
  g().jetRegler('cascade', 'quantite', n, etape().id);
  g().jetValider('cascade');
  const cible = etape().target!;
  avanceEtapeCascade(banc.getState, () => Math.floor(cible / 10) * 10);
}

describe('quatre héros aux quatre postes (EW 16 l.17-31 ; EW 18 l.17-35 ; EW 19 l.5-9)', () => {
  it.each(TANKS)('%s : un Round entier, de 4 points à 1', (type) => {
    lancer({ type, heros: QUATRE, reserve: 4, gens: [homme('proche', 12, 10)] });
    chauffer('h1', 5);
    expect(score()).toBe(9);
    tourDe(banc, 'h0');
    const { x } = lu('char').pos!;
    avancer(banc, 2);
    expect([lu('char').pos!.x - x, score()]).toEqual([3, 7]);
    servir('h2', 0);
    tirer('proche');
    expect([score(), refus(0)?.motif]).toEqual([3, 'pieceDejaTiree']);
    servir('h3', 1);
    tirer('proche');
    expect([score(), refus(1)?.motif, g().battle!.round]).toEqual([1, 'pieceDejaTiree', 1]);
  });
  it.each(TANKS)('%s : la réserve borne la suite, chaque refus dit sa raison', (type) => {
    lancer({ type, heros: QUATRE, reserve: 3 });
    expect([refus(0)?.motif, refus(1)]).toEqual(['reserveDuVehicule', null]);
    lancer({ type, heros: QUATRE, reserve: 1 });
    expect([refus(0)?.motif, refus(1)?.motif]).toEqual(['reserveDuVehicule', 'reserveDuVehicule']);
    const def = entreeDe('maneuvers', MENER, cat())!;
    expect(refusDeLaManoeuvre(g().scene, g().battle!, lu('h0'), def, cat(), 'avant:0')).toBeNull();
    expect(refusDeLaManoeuvre(g().scene, g().battle!, lu('h0'), def, cat(), 'avant:0,avant:0')).not.toBeNull();
  });
  it('l’arme principale droit devant, la tourelle de tous côtés', () => {
    for (const [x, y, principale] of [[14, 10, true], [5, 16, false]] as const) {
      lancer({ type: AU_TRIPLE_CANON, heros: QUATRE, reserve: 9, gens: [homme('proche', x, y)] });
      servir('h2', 0);
      tirer('proche');
      expect(score()).toBe(principale ? 5 : 9);
      servir('h3', 1);
      tirer('proche');
      expect(score()).toBe(principale ? 3 : 7);
    }
  });
});

describe('un coup de 20 Blessures (EW 17 ; EW 19 l.112-131)', () => {
  const EQUIPAGE = [['cocher', 'locomotion'], ['chauffeur', 'chaudiere'], ['canonnier', 'tir'], ['tourelleur', 'tir'], ['guetteur', 'toit']] as const;
  const DEDANS = EQUIPAGE.slice(0, 4).map(([id]) => id);
  const poser = (incident: number, autre: number): PoseDe => (e) => (e.kind === 'critiqueDeNavire' ? incident : !e.de || e.de.result ? undefined : autre);
  /** `h0`, au contact, frappe le tank d'exactement `blessures`, l'incident à `de` s'il s'en ouvre un. */
  function frapper(type: string, blessures: number, de = 1, avant: () => void = () => {}): void {
    let flat = 60;
    for (const essai of [0, 1]) {
      lancer({ type, camp: 'ennemis', heros: [undefined], reserve: 5, gens: EQUIPAGE.map(([id, station]) => mecanicien(id, station)) });
      serveAtPoste(PASSE, lu('canonnier'), piece(0), g().battle!.combatants, cat());
      serveAtPoste(PASSE, lu('tourelleur'), piece(1), g().battle!.combatants, cat());
      lu('h0').pos = { x: 4, y: 10 };
      avant();
      tourDe(banc, 'h0');
      lu('h0').weapons = [{ label: 'Masse', uid: 'masse', type: 'melee', damage: { plusBF: false, flat }, qualities: [{ id: 'inoffensive' }] }];
      const deja = pertes('char');
      for (let i = 0; i < 2 && !attaqueEnCours(g()); i++) cliquerSurLeCombattant(banc.getState, 'char');
      if (g().pendingMountTarget) g().fenetreChoisir('cibleDeMonture', 'cible', 'char');
      lesDesA(5, 12, () => { lancerLAttaque(g()); });
      lesDesA(5, de, () => { g().jetValider('cascade'); });
      if (essai) expect(pertes('char') - deja).toBe(blessures);
      flat -= pertes('char') - deja - blessures;
    }
    draineCascade(banc.getState, 200, poser(de, 4));
  }
  const tombes = (): string[] => critiquesDeNavireDe(g().battle!.log.map((l) => l.entree)).flatMap((c) => c.rangee?.id ?? []);
  it.each(TANKS)('%s : 19 n’ouvre rien', (type) => {
    frapper(type, 19);
    expect(tombes()).toEqual([]);
  });
  it.each(TANKS.flatMap((type) => ([[24, 'engin-emballement'], [49, 'engin-fuite'], [74, 'engin-surchauffe'], [94, 'engin-piece-hors-service'], [99, 'engin-immobilise'], [100, 'engin-fusion']] as const).map(([de, rangee]) => [type, de, rangee] as const)))('%s, un dé de %i : %s', (type, de, rangee) => {
    frapper(type, 20, de);
    expect(tombes()).toEqual([rangee]);
    expect([pions('emballement'), pions('fuite-de-vapeur'), pions('surchauffe'), lu('char').postes!.filter((p) => p.horsService).length, pions('vehicule-hors-d-usage'), pions('epave')])
      .toEqual(['engin-emballement', 'engin-fuite', 'engin-surchauffe', 'engin-piece-hors-service', 'engin-immobilise', 'engin-fusion'].map((r) => (r === rangee ? 1 : 0)));
  });
  it.each(TANKS)('%s : à 0 Blessure, une épave qui ne tire plus', (type) => {
    frapper(type, 20, 1, () => { poserLesBlessures(lu('char'), { ...lu('char').wounds, current: 20 }); });
    expect([pions('epave'), refus(0)?.motif, refus(1)?.motif]).toEqual([1, 'vehiculeEpave', 'vehiculeEpave']);
  });
  it.each(TANKS)('%s : fermé jusqu’à l’accès détruit, son toit découvert', (type) => {
    frapper(type, 1);
    const separe = () => [...DEDANS, 'guetteur'].map((id) => !!bordQuiSepare(g().battle!.combatants, lu('h0'), lu(id), cat()));
    expect(separe()).toEqual([true, true, true, true, false]);
    applyOps(lu('char'), [{ op: 'condition', id: { id: 'acces-detruit' }, value: 1 }], { catalogue: cat(), idNeuf: g().forgerUnId, auteurId: null });
    expect(separe()).toEqual([false, false, false, false, false]);
  });
});

describe('les pièces et leurs munitions (EW 19 l.25-50)', () => {
  /** La munition de rang `rang` choisie sur la pièce `i` que sert `id`, et l'arme qui la tire. */
  function charger(id: string, i: number, munition: string) {
    servir(id, i);
    const p = piece(i);
    p.loadedAmmoUid = p.ammoUid = p.ammo!.find((a) => a.trappingId === munition)!.uid;
    const arme = lu(id).weapons.find((w) => w.uid === p.item.uid)!;
    return weaponWithAmmo(arme, loadedAmmo((x) => entreeDe('trappings', x, cat()), lu(id), arme, cat())!, cat());
  }
  const TIR = { heros: ['tir'] as Station[], reserve: 9 };
  const PROFILS = [
    [AU_TRIPLE_CANON, 0, BOULET, 130, 9, ['a-explosion 2', 'dangereuse', 'devastatrice', 'recharge 4', 'salve 3']],
    [AU_CANON, 0, BOULET, 120, 12, ['a-explosion 2', 'arme-d-equipe 2', 'dangereuse', 'devastatrice', 'recharge 6']],
    [AU_CANON, 0, 'mitraille-et-poudre', 120, 7, ['arme-d-equipe 2', 'dangereuse', 'recharge 6', 'tir-de-zone 5']],
    ['tank-au-mortier-de-test', 0, 'bombe-de-mortier', 160, 12, ['a-explosion 5', 'arme-d-equipe 2', 'dangereuse', 'percutante', 'recharge 4']],
    ['tank-au-mortier-de-test', 1, 'balles-et-poudre-pierrier', 60, 15, ['dangereuse', 'empaleuse', 'perforante', 'recharge 4', 'tir-de-zone 3']],
    ['tank-au-mortier-de-test', 1, 'petites-munitions-et-poudre-pierrier', 60, 14, ['dangereuse', 'recharge 4', 'tir-de-zone 6']],
  ] as const;
  it.each(PROFILS)('%s, pièce %i, %s', (type, i, munition, portee, degats, qualites) => {
    lancer({ ...TIR, type });
    const arme = charger('h0', i, munition);
    expect([arme.range, arme.damage, arme.qualities.map((q) => [q.id, q.value].filter((x) => x !== undefined).join(' ')).sort()]).toEqual([portee, { plusBF: false, flat: degats }, qualites]);
  });
  it('le boulet de tank ne charge que les pièces de tank', () => {
    const prennent = Object.values(cat()['siege-engines.json']!).flatMap((e) => (Array.isArray(e.munitions) && e.munitions.some((m: string) => m === BOULET) ? [e.id] : []));
    expect(prennent.sort()).toEqual(['canon-a-vapeur', 'triple-canon-feu-d-enfer']);
  });
  it('le boulet qui traverse, une option : sans elle il s’arrête à sa cible ; avec elle chacun de la file prend ce qui reste des Dégâts (EW 19 l.58)', () => {
    const file = (traverse: boolean, munition: string = BOULET) => {
      lancer({ ...TIR, type: AU_CANON, catalogue: catalogueDuBanc({ ...SANS_DEROUTE, 'boulet-traverse-une-file': traverse }), gens: [homme('troisieme', 22, 10), homme('proche', 14, 10), homme('second', 18, 10), homme('ecart', 18, 14), homme('devant', 9, 14)] });
      charger('h0', 0, munition);
      tirer('proche', 12);
      return ['proche', 'second', 'troisieme', 'ecart', 'devant'].map(pertes);
    };
    const [seul, ...derriere] = file(false);
    expect([seul > 6, derriere]).toEqual([true, [0, 0, 0, 0]]);
    expect(file(true), 'chaque corps encaisse son Bonus d’Endurance, 3').toEqual([seul, seul - 3, seul - 6, 0, 0]);
    const [, second, troisieme] = file(true, 'mitraille-et-poudre');
    expect([second, troisieme], 'la mitraille ne traverse pas').toEqual([0, 0]);
  });
  it('viser la tête d’une file est viser qui le boulet traverse (EW 19 l.58 ; LDB 40 l.25-31)', () => {
    lancer({ ...TIR, type: AU_CANON, catalogue: catalogueDuBanc({ ...SANS_DEROUTE, 'boulet-traverse-une-file': true }), gens: [homme('troisieme', 22, 10), homme('proche', 14, 10), homme('second', 18, 10), homme('ecart', 18, 14), homme('devant', 9, 14)] });
    const arme = charger('h0', 0, BOULET);
    expect(atteintsDuCoup(banc.getState, lu('h0'), lu('proche'), arme).map(({ id }) => id)).toEqual(['proche', 'second', 'troisieme']);
  });
  it('la bombe incendiaire : 1 État En flammes, un de plus par DR, à chaque cible (EW 19 l.50)', () => {
    lancer({ ...TIR, type: 'tank-au-mortier-de-test', gens: [homme('proche', 25, 10), homme('voisin', 26, 11)] });
    charger('h0', 0, 'bombe-incendiaire-mortier');
    const seuil = tirer('proche', 12)!;
    expect(pions('en-flammes', 'proche')).toBe(1 + Math.floor(seuil / 10) - 1);
    expect(pions('en-flammes', 'voisin')).toBe(pions('en-flammes', 'proche'));
    expect(score()).toBe(5);
  });
  it('le pierrier tire de tous côtés sans dépenser de vapeur (EW 20 l.15)', () => {
    lancer({ ...TIR, type: 'tank-au-mortier-de-test', gens: [homme('proche', 5, 16)] });
    charger('h0', 1, 'balles-et-poudre-pierrier');
    tirer('proche', 12);
    expect([score(), pertes('proche') > 0]).toEqual([9, true]);
  });
  it('le lance-vapeur ignore l’armure ; il frappe la cible, le couloir et l’alentour, jamais les siens (EW 19 l.66)', () => {
    lancer({ ...TIR, type: AU_CANON, heros: ['tir', 'locomotion'], gens: [homme('proche', 12, 10), homme('couloir', 9, 10), homme('voisin', 12, 11), homme('ecart', 6, 16)] });
    servir('h0', 1);
    lu('proche').armour = { tete: 5, corps: 5, brasG: 5, brasD: 5, jambeG: 5, jambeD: 5 };
    tirer('proche', 12);
    expect(['proche', 'couloir', 'voisin'].map((id) => pertes(id) > 0)).toEqual([true, true, true]);
    expect([pertes('proche') - pertes('voisin'), pertes('ecart'), pertes('h1'), pertes('char'), score()]).toEqual([0, 0, 0, 0, 7]);
  });
});

describe('la Salve du triple canon (EW 19 l.34, l.91-110)', () => {
  const recharger = (): void => { lesDesA(5, 1, () => { g().rechargerLArme(piece().item.uid); draineCascade(banc.getState); }); };
  it('au tank, un tir par Round : trois Rounds la vident, chaque Recharge atteinte lui rend un tir', () => {
    lancer({ type: AU_TRIPLE_CANON, heros: ['tir'], reserve: 10, gens: [homme('proche', 14, 10)] });
    servir('h0', 0);
    const restes: unknown[] = [];
    for (let n = 0; n < 3; n++) {
      lu('char').jauges = { 'points-de-vapeur': { score: 10 } };
      tirer('proche', 95);
      restes.push([piece().chambered, piece().loaded, score(), refus(0)?.motif]);
      franchirLeRound(banc, ['h0']);
      lancerLeRoundDu(banc);
      tourDe(banc, 'h0');
    }
    expect(restes).toEqual([[2, true, 6, 'pieceDejaTiree'], [1, true, 6, 'pieceDejaTiree'], [undefined, false, 6, 'pieceDejaTiree']]);
    const charges = [0];
    for (let i = 0; i < 12 && piece().chambered !== 3; i++) {
      tourDe(banc, 'h0');
      recharger();
      const n = piece().chambered ?? 0;
      if (n !== charges[charges.length - 1]) charges.push(n);
    }
    expect([charges, piece().loaded]).toEqual([[0, 1, 2, 3], true]);
  });
  it('sans cette limite, trois tirs au même Tour, −10 de plus à chacun', () => {
    lancer({ type: 'tank-a-la-salve-de-test', heros: ['tir'], gens: [homme('proche', 14, 10)] });
    servir('h0', 0);
    const seuils = [0, 1, 2].map(() => tirer('proche', 95)!);
    expect(seuils.map((s) => s - seuils[0])).toEqual([0, -10, -20]);
    expect([piece().loaded, piece().ammo![0].qty]).toEqual([false, 9]);
  });
  it('un raté tire sa table : la pièce est détruite et ne tire plus (l.97-106)', () => {
    lancer({ type: AU_TRIPLE_CANON, heros: ['tir'], reserve: 10, gens: [homme('proche', 14, 10)] });
    servir('h0', 0);
    lesDesA(5, 88, () => {
      g().armerLAttaque('poste');
      for (let n = 0; n < 2 && !attaqueEnCours(g()); n++) cliquerSurLeCombattant(banc.getState, 'proche');
      lancerLAttaque(g());
      g().jetValider('cascade');
    });
    const file = [4];
    draineCascade(banc.getState, 200, (e) => (('de' in e && e.de && !e.de.result) || (e.table && !e.table.result) ? file.shift() : undefined));
    expect(g().battle!.log.flatMap(({ entree: e }) => (e.sorte === 'donnee' && e.cible.category === 'artilleryMisfire' ? [e.cible.id] : []))).toEqual(['bras-principal']);
    expect([piece().item.destroyed, refus(0)?.motif]).toEqual([true, 'pieceHorsService']);
  });
});

describe('l’équipage ennemi sert son tank', () => {
  it.each(TANKS)('%s : quatre mécaniciens chauffent, marchent et tirent, sans dépasser la réserve', (type) => {
    lancer({ type, camp: 'ennemis', heros: [undefined], reserve: 0, gens: QUATRE.map((station, i) => mecanicien(`m${i}`, station)) });
    lu('h0').pos = { x: 13, y: 10 };
    poserLesBlessures(lu('h0'), blessuresPosees(lu('h0'), 400));
    const tour = (id: string): number => {
      const avant = score();
      lesDesA(5, 12, () => { jouerLeTourDeLIA(banc, 'h0', id); draineCascade(banc.getState); });
      return score() - avant;
    };
    const { x } = lu('char').pos!;
    expect(tour('m1')).toBeGreaterThanOrEqual(6);
    expect(score()).toBeLessThanOrEqual(10);
    expect(tour('m2')).toBe(-4);
    expect(tour('m3')).toBe(-2);
    tour('m0');
    expect(score()).toBeGreaterThanOrEqual(0);
    expect(lu('char').servisCeRound).toEqual(expect.arrayContaining(['chaudiere', piece(0).item.uid, piece(1).item.uid]));
    expect(lu('char').pos!.x).toBeGreaterThanOrEqual(x);
    expect(pertes('h0')).toBeGreaterThan(0);
  });
});

describe('la donnée', () => {
  it('une pièce se sert d’une station du véhicule et se paie sur sa réserve', () => {
    const relu = (change: (poste: { station: { id: string }; cout: { en: { id: string } } }) => void) => {
      const tank = structuredClone(vehiculesJson.find((v) => v.id === AU_CANON)!) as unknown as { postes: Parameters<typeof change>[0][] };
      change(tank.postes[0]);
      return parserSousCatalogue(vehiculesSchema, [tank], cat()).error?.issues.filter((i) => i.path.includes('postes')).map((i) => i.message) ?? [];
    };
    expect(relu(() => {})).toEqual([]);
    expect(relu((p) => { p.station.id = 'plate-forme'; }).join()).toMatch(/station qu’il n’a pas/);
    expect(relu((p) => { p.cout.en.id = 'ressort'; }).join()).toMatch(/réserve qu’il n’a pas/);
  });
  const fiche = (categorie: string, id: string) => codexLookupById(categorie, id, BIBLIOTHEQUE, composer(BIBLIOTHEQUE, { regles: {}, coeur: '4e' }))!;
  const dit = (r: CodexRow): string => (r.t === 'kv' ? `${r.k} : ${r.v}` : r.t === 'ref' ? [r.show, r.badge].filter(Boolean).join(' · ') : 'label' in r ? r.label : r.t);
  it('le Codex dit le tank en mots du joueur', () => {
    const f = fiche('vehicles', AU_TRIPLE_CANON);
    expect(Object.fromEntries(f.meta!.map((m) => [m.label, m.value]))).toMatchObject({ Endurance: '80', Blessures: '80', Choc: '10', Taille: 'Énorme', Réserve: 'Points de Vapeur', 'Marche par point de réserve': '3 m en avant ou 2 m en arrière, puis un virage de 45° au plus' });
    const s = Object.fromEntries(f.sections!.map((x) => [x.title, x.rows.map(dit)]));
    expect(s).toMatchObject({ 'Places à bord': ['À l’intérieur : 5, et 2 Enc de charge', 'À l’extérieur : 5, et 50 Enc de charge'], Traits: ['Terreur 1'] });
    expect(s['Artillerie de série']).toEqual(["Triple canon feu d'enfer (EW) · Proue · 4 Points de Vapeur par tir · 12 Boulet de tank à vapeur et poudre", 'Lance-vapeur (EW) · 2 Points de Vapeur par tir']);
    const machine = fiche('propulsions', 'machine-a-vapeur-imperiale'), lignes = Object.fromEntries(machine.sections!.map((x) => [x.title, x.rows.map(dit)]));
    expect(machine.meta!.find((m) => m.label === 'Test du machiniste')?.value).toBe('Métier (Ingénieur) Intermédiaire (+0)');
    expect(lignes['Forcer le rythme, seul aux commandes et à la machine']).toEqual(['+1 M : Complexe (−10)', '+2 M : Difficile (−20)', '+3 M : Très Difficile (−30)']);
    expect(lignes['Traverse sans ralentir']).toContain('Ruines');
    expect(JSON.stringify(fiche('trappings', BOULET))).toContain('Traverse une file');
    for (const id of ['triple-canon-feu-d-enfer', 'canon-a-vapeur', 'mortier-a-vapeur', 'pierrier-de-tank']) expect(JSON.stringify(fiche('siegeEngines', id))).not.toMatch(/undefined|\[object/);
  });
});

beforeEach(() => { lancer({ type: AU_CANON }); });
