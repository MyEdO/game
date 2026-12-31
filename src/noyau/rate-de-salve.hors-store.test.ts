/**
 * Le raté d'une pièce à Salve : après l'effet du raté, sa seconde table, les Dégâts à toute l'équipe ou les tirs perdus, et la
 * pièce détruite. Joué par les gestes du noyau, sur des pièces de fixture. AA 79 l.38-51 ; EW 19 l.97-106 ; #7491
 */
import { emplacementsDuGroupe } from './monde/acteurDeScene';
import { beforeEach, describe, expect, it } from 'vitest';
import { poserLeDataset } from '../data/datasetDeTest.testkit';
import type { Combatant, ShipPoste } from '../engine/types';
import { blessuresPosees } from '../engine/characteristics';
import { catalogueDuBanc, catalogueDuJeu5e, ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { lesDesA } from './battleRng.testkit';
import { avanceEtapeCascade, avanceJusquAuGenre, draineCascade, type PoseDe } from './cascade.testkit';
import { donnerUnTourNeuf, heroDuDuel } from './combatDeTest.testkit';
import { availableAttacks } from './effetsDeManoeuvre';
import { cliquerSurLeCombattant } from './combatOrParty.testkit';
import { appliquerLInstantane, instantaneDeLaCoop } from './coop';
import { appliquerLIntentionDUnSiege } from './intentionsDeSiege';
import { buildScene } from './mapSpec';
import type { SceneEntity } from './monde/scene';
import { serveAtPoste } from './monde/shipPostes';
import { lancerLeRoundDu } from './ouvertureDuTour.testkit';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { PASSE } from './laissezPasser.testkit';
import { attaqueEnCours } from './combat/attaqueEnCours';
import { lancerLAttaque } from './attaque.testkit';

const SOURCE = { book: 'livre-de-base', page: 1 };
type Qualite = { id: 'arme-d-equipe' | 'salve'; value: number };
const MUNITION = 'balles-et-poudre-pierrier';
poserLeDataset('siegeEngines', (l) => {
  const { vues: _vues, descRef: _desc, famille: _famille, ...pierrier } = l.find((e) => e.id === 'pierrier')!;
  const piece = (id: string, flat: number, qualities: Qualite[]) => ({ ...pierrier, id, label: id, range: 60, damage: { plusBF: false, flat }, qualities: [{ id: 'recharge' as const, value: 4 }, ...qualities] });
  return [...l, piece('orgue-de-test', 9, [{ id: 'arme-d-equipe', value: 3 }, { id: 'salve', value: 4 }]), piece('bouquet-de-test', 7, [{ id: 'arme-d-equipe', value: 3 }, { id: 'salve', value: 2 }]),
    piece('canon-de-test', 9, [{ id: 'arme-d-equipe', value: 3 }])];
});
poserLeDataset('vehicles', (l) => {
  const { vues: _vues, sommetDesVues: _sommet, traction: _traction, manoeuvre: _manoeuvre, propulsions: _propulsions, reserve: _reserve, ...charrette } = l.find((v) => v.id === 'charrette')!;
  return [...l, { ...charrette, id: 'affut-de-test', label: 'affût', hull: { char: { endurance: 25, B: 90 }, bodyShape: 'vehicule' as const }, stations: [{ station: { id: 'tir' as const } }], source: SOURCE }];
});

let banc: Banc;
const g = () => banc.getState();
const cat = () => g().catalogue;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE) }); });

const lu = (id: string, b: Banc = banc): Combatant => b.getState().battle!.combatants.find((c) => c.id === id)!;
const pertes = (id: string, b: Banc = banc): number => lu(id, b).wounds.max - lu(id, b).wounds.current;
const poste = (b: Banc = banc): ShipPoste => lu('char', b).postes![0];
const etape = (b: Banc = banc) => { const p = b.getState().pendingCascade; return p?.participants[p.cursor]; };
const EQUIPE = ['h0', 'h1', 'h2'];
const homme = (id: string, x: number, y: number): SceneEntity => ({
  id, kind: 'personnage', label: id, pos: { x, y },
  statblock: { type: 'statblock', label: 'Homme', char: { M: 4, B: 60, initiative: 30, endurance: 30, force: 30, agilite: 60, 'capacite-de-tir': 40, 'capacite-de-combat': 30 } },
});
/** Trois héros servent la pièce de l'affût en (10, 10), `restants` coups en chambre avant le tir ; `h3` et les gens dehors. */
function lancer({ engin = 'orgue-de-test', restants = 4, gens = [], dehors }: { engin?: string; restants?: number; gens?: [string, number, number][]; dehors?: [number, number] } = {}): void {
  const party: Combatant[] = [...EQUIPE, ...(dehors ? ['h3'] : [])].map((id) => ({ ...heroDuDuel(), id, label: id.toUpperCase(), wounds: blessuresPosees(heroDuDuel(), 200, 200), skills: [...heroDuDuel().skills, { id: 'projectiles', spec: 'poudre-noire', characteristic: 'capacite-de-tir', advances: 10 }], ...(id === 'h3' ? {} : { station: 'tir' as const }) }));
  banc.setState({ party });
  const char: SceneEntity = { id: 'char', kind: 'personnage', vehicule: { id: 'affut-de-test' }, pos: { x: 10, y: 10 }, facing: 'E', equipage: emplacementsDuGroupe(...EQUIPE.map((_, i) => i + 1)),
    postes: [{ engin: { id: engin }, loaded: true, munitions: { [MUNITION]: 20 }, station: { id: 'tir' } }] };
  const corps: [string, number, number][] = [['cible', 10, 3], ...gens];
  g().lancerLaScene(buildScene({
    id: 's', label: 'S', size: [60, 24], terrain: 'herbe', heroStart: { x: 3, y: 20 }, entities: [char, ...corps.map((x) => homme(...x))],
    encounters: [{ id: 'e', members: [{ entityId: { id: 'char' }, camp: 'groupe' }, ...corps.map(([id]) => ({ entityId: { id } }))] }],
  }, cat()));
  g().lancerLeCombat('e', undefined, { noSurprise: true });
  lancerLeRoundDu(banc);
  banc.abandonner();
  for (const id of EQUIPE) serveAtPoste(PASSE, lu(id), poste(), g().battle!.combatants, cat());
  if (dehors) lu('h3').pos = { x: dehors[0], y: dehors[1] };
  if (hasSalve(engin)) poste().chambered = restants;
  donnerUnTourNeuf(banc, 'h0', { movedPreAction: false });
}
const hasSalve = (engin: string): boolean => engin !== 'canon-de-test';
/** `h0` tire la pièce au dé `de`, l'attaque validée ; ses suites restent ouvertes. */
function tirer(de = 88): void {
  lesDesA(5, de, () => {
    g().armerLAttaque('poste');
    for (let i = 0; i < 2 && !attaqueEnCours(g()); i++) cliquerSurLeCombattant(banc.getState, 'cible');
    lancerLAttaque(g());
    g().jetValider('cascade');
  });
}
/** Les dés posés dans l'ordre où la porte les ouvre, tout Test à `d100`. */
const jouer = (des: number[], d100 = 95, b: Banc = banc): void => {
  const file = [...des];
  const pose: PoseDe = (e) => (('de' in e && e.de && !e.de.result) || (e.table && !e.table.result) ? file.shift() : undefined);
  lesDesA(5, d100, () => { draineCascade(b.getState, 200, pose); });
  expect(file, 'chaque dé attendu est tombé').toEqual([]);
};
const rangees = (b: Banc = banc): string[] => b.getState().battle!.log.flatMap(({ entree: e }) => (e.sorte === 'donnee' && e.cible.category === 'artilleryMisfire' ? [e.cible.id] : []));
const touches = (id: string): { lieu: unknown; degats: unknown }[] => g().battle!.log.flatMap(({ entree: e }) => (e.sorte === 'coup' && 'chiffres' in e && e.issue.cible === lu(id).label ? [{ lieu: e.chiffres.lieu, degats: e.chiffres.degats }] : []));
const EST = 5, NORD_OUEST = 1;

describe('la seconde table (AA 79 l.44-51 ; EW 19 l.97-102)', () => {
  it('1-4 : le bras principal de chacun, au dé des unités du tir ; la pièce est détruite', () => {
    lancer();
    tirer(88);
    jouer([4]);
    expect(rangees()).toEqual(['bras-principal']);
    // Le raté lui-même, puis la rangée : 9 de Dégâts, 1 de la munition et 8 des unités. LDB 14 l.34 ; MDG 58 l.29
    for (const id of EQUIPE) expect(touches(id)).toEqual([{ lieu: 'brasD', degats: 18 }, { lieu: 'brasD', degats: 18 }]);
    expect(poste().item.destroyed).toBe(true);
  });
  it('5-7 : une Localisation tirée par servant', () => {
    lancer();
    tirer(88);
    jouer([5, 5, 95, 50]);
    expect(rangees()).toEqual(['localisation-aleatoire']);
    expect(EQUIPE.map((id) => touches(id)[1])).toEqual([{ lieu: 'tete', degats: 18 }, { lieu: 'jambeD', degats: 18 }, { lieu: 'corps', degats: 18 }]);
    expect(poste().item.destroyed).toBe(true);
  });
  it.each([[4, 3], [1, 0]])('8-9, %i coups en chambre : %i touches par servant après le tir', (restants, coups) => {
    lancer({ restants });
    tirer(88);
    jouer([9, ...Array.from({ length: coups * 3 }, () => 50)]);
    expect(rangees()).toEqual(['rafale-par-indice']);
    expect(EQUIPE.map((id) => touches(id).length)).toEqual([1 + coups, 1 + coups, 1 + coups]);
    expect(poste().item.destroyed).toBe(true);
  });
  it('une autre pièce, sa Salve et ses Dégâts, sans code', () => {
    lancer({ engin: 'bouquet-de-test', restants: 2 });
    tirer(88);
    jouer([8, 50, 50, 50]);
    expect(EQUIPE.map((id) => touches(id).map((x) => x.degats))).toEqual([[16, 16], [16, 16], [16, 16]]);
  });
  it('sans Salve, aucune seconde table ; un raté sur un double impair n’en tire pas non plus', () => {
    lancer({ engin: 'canon-de-test' });
    tirer(88);
    jouer([]);
    expect([rangees(), poste().item.destroyed]).toEqual([[], true]);
    lancer();
    tirer(99);
    lesDesA(5, 95, () => { draineCascade(banc.getState); });
    expect([rangees(), !!poste().item.destroyed]).toEqual([[], false]);
  });
  it('la pièce détruite ne tire plus', () => {
    lancer();
    tirer(88);
    jouer([4]);
    donnerUnTourNeuf(banc, 'h0', { movedPreAction: false });
    const offre = availableAttacks(g().scene, lu('h0'), g().battle!, cat()).find((a) => a.id === 'poste');
    expect(offre === undefined || !!offre.refus).toBe(true);
  });
});

describe('10 : les tirs perdus (AA 79 l.51 ; EW 19 l.102)', () => {
  const LIGNE: [string, number, number][] = [['premier', 14, 10], ['second', 20, 10], ['apres', 45, 10], ['a-cote', 14, 13]];
  it('trois points : trois directions, trois distances ; qui est entre deux esquive ou l’encaisse, l’équipe jamais', () => {
    lancer({ gens: LIGNE });
    const munitions = poste().ammo![0].qty;
    tirer(88);
    // À l'est de 60 m (trente cases), de 10 m (cinq cases), puis au nord-ouest.
    jouer([10, EST, 60, EST, 10, NORD_OUEST, 10]);
    expect(rangees()).toEqual(['tir-perdu']);
    // Une touche : 9 de Dégâts, 1 de la munition, 8 des unités du tir, moins 3 du Bonus d'Endurance.
    expect(['premier', 'second', 'apres', 'a-cote'].map((id) => pertes(id))).toEqual([30, 15, 0, 0]);
    expect(EQUIPE.map((id) => touches(id).length)).toEqual([1, 1, 1]);
    expect([poste().loaded, munitions! - poste().ammo![0].qty!]).toEqual([false, 4]);
  });
  it('sans point restant : aucun tir ne part', () => {
    lancer({ restants: 1, gens: LIGNE });
    tirer(88);
    jouer([10]);
    expect([rangees(), pertes('premier')]).toEqual([['tir-perdu'], 0]);
  });
  it('l’Esquive est Très difficile, et qui la réussit n’a rien', () => {
    for (const [d100, touche] of [[2, false], [95, true]] as const) {
      lancer({ restants: 2, dehors: [14, 10] });
      tirer(88);
      const file = [10, EST, 60];
      const epreuve = lesDesDeLaPorte(file);
      expect(epreuve?.participants?.map(({ id, base, target }) => [id, target! - base!])).toEqual([['h3', -30]]);
      lesDesA(5, d100, () => { draineCascade(banc.getState); });
      expect(pertes('h3') > 0).toBe(touche);
    }
  });
  /** Pose `file` et rend l'épreuve que la porte ouvre ensuite. */
  function lesDesDeLaPorte(file: number[], b: Banc = banc) {
    for (let i = 0; i < 40 && file.length; i++) avanceEtapeCascade(b.getState, (e) => (('de' in e && e.de && !e.de.result) || (e.table && !e.table.result) ? file.shift() : undefined));
    for (let i = 0; i < 10 && !etape(b)?.teste && !etape(b)?.participants; i++) avanceEtapeCascade(b.getState);
    return etape(b);
  }
  it('relue entre deux dés, puis à l’Esquive, la partie continue à l’identique ; un autre siège n’y touche pas', () => {
    const relire = (): Banc => { const b = ouvrirLeBanc({ catalogue: cat() }); chargerSurLeBanc(b, sauverLeBanc(banc)); return b; };
    const etat = (b: Banc) => { const { loaded, ammo } = poste(b); return [rangees(b), pertes('h3', b), loaded, ammo![0].qty]; };
    lancer({ restants: 2, dehors: [14, 10] });
    tirer(88);
    avanceJusquAuGenre(banc.getState, 'toucheDeMaladresse', (e) => (e.table ? 10 : undefined));
    const entreDeuxDes = relire();
    for (const b of [banc, entreDeuxDes]) lesDesDeLaPorte([EST, 60], b);
    const aLEsquive = relire();
    for (const b of [banc, entreDeuxDes, aLEsquive]) lesDesA(5, 95, () => { draineCascade(b.getState); });
    expect(pertes('h3')).toBeGreaterThan(0);
    expect([etat(entreDeuxDes), etat(aLEsquive)]).toEqual([etat(banc), etat(banc)]);

    lancer({ restants: 2, dehors: [14, 10] });
    banc.setState((s) => ({ net: { ...s.net, mode: 'hote', slots: [0, 0, 0, 1], ownership: { h0: 0, h1: 0, h2: 0, h3: 1 } } }));
    tirer(88);
    lesDesDeLaPorte([10, EST, 60]);
    lesDesA(5, 95, () => { for (const siege of [2, 1]) { appliquerLIntentionDUnSiege(g, siege, 'jetLancer', ['cascade']); if (siege === 2) expect(pertes('h3')).toBe(0); } draineCascade(banc.getState); });
    expect(pertes('h3')).toBeGreaterThan(0);
  });
});

describe('une bataille relue (EW 19 l.5-9)', () => {
  it.each<[string, () => Banc]>([
    ['d’une sauvegarde', () => { const b = ouvrirLeBanc({ catalogue: cat() }); chargerSurLeBanc(b, sauverLeBanc(banc)); return b; }],
    ['de l’état reçu en coop', () => { const b = ouvrirLeBanc({ catalogue: cat() }); b.setState({ ...appliquerLInstantane(JSON.parse(JSON.stringify(instantaneDeLaCoop(g()))), b.getState()).etat, net: g().net }); return b; }],
  ])('%s : la pièce servie est celle du véhicule, sa décharge et son coffre se lisent des deux côtés', (_dOu, relire) => {
    lancer({ engin: 'canon-de-test' });
    const avant = poste().ammo![0].qty!;
    banc = relire();
    for (const id of EQUIPE) expect(lu(id).mannedPoste).toBe(poste());
    tirer(12);
    lesDesA(5, 95, () => { draineCascade(banc.getState); });
    expect([poste(), lu('h0').mannedPoste!].map(({ loaded, ammo }) => [loaded, ammo![0].qty])).toEqual([[false, avant - 1], [false, avant - 1]]);
  });
});

describe('en 5e, l’Incident de Tir d’abord, la Salve ensuite (CRB 036 l.102-113 ; EW 19 l.106)', () => {
  it('une rangée de la Salve détruit la pièce, même quand l’Incident ne la détruit pas ; le tir perdu la laisse', () => {
    for (const [salve, suite, detruite] of [[4, [], true], [10, [EST, 10, EST, 10, EST, 10], false]] as const) {
      banc = ouvrirLeBanc({ catalogue: catalogueDuJeu5e() });
      lancer();
      tirer(99);
      jouer([1, salve, ...suite]);
      expect([rangees().length, !!poste().item.destroyed, poste().loaded]).toEqual([1, detruite, false]);
    }
  });
});
