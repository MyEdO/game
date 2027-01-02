/**
 * La pièce qui joue une manœuvre au lieu d'un tir : un seul jet du servant contre une Esquive par corps, sur la cible, autour
 * d'elle et entre elle et l'engin, au prix de la pièce. Et le tir indirect, qui paie comme le tir direct. Joué par les gestes du
 * noyau, sur deux engins et leurs pièces de fixture. EW 19 l.5-19, l.66 ; AA 78 l.33-35 ; #7491
 */
import { collectionDuCatalogue } from '../data/schemas/catalogue/catalogue';
import { emplacementsDuGroupe, personnagesDeScene } from './monde/acteurDeScene';
import { beforeEach, describe, expect, it } from 'vitest';
import { poserLeDataset } from '../data/datasetDeTest.testkit';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { schema as manoeuvresSchema } from '../data/schemas/defs/creatures/maneuvers';
import { schema as enginsSchema } from '../data/schemas/defs/combat/siege-engines';
import type { EntreeVivante } from '../data/schemas/datasets';
import { poserLEtat } from '../engine/poseDesEtats';
import { poserLElan, elanDe } from '../engine/elan';
import { etatDeLaJauge, jaugesTenues } from '../engine/jauges';
import type { Combatant, ShipPoste } from '../engine/types';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { lesDesA } from './battleRng.testkit';
import { avanceEtapeCascade, draineCascade } from './cascade.testkit';
import { donnerUnTourNeuf, heroDuDuel } from './combatDeTest.testkit';
import { buildAiInput } from './combat/vueIA';
import { availableAttacks } from './effetsDeManoeuvre';
import { cliquerSurLeCombattant } from './combatOrParty.testkit';
import { hoverTargeting } from './targeting';
import { appliquerLIntentionDUnSiege } from './intentionsDeSiege';
import { buildScene } from './mapSpec';
import type { SceneEntity } from './monde/scene';
import { serveAtPoste } from './monde/shipPostes';
import { jouerLeTourDeLIA, lancerLeRoundDu } from './ouvertureDuTour.testkit';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { PASSE } from './laissezPasser.testkit';
import { lancerLAttaque } from './attaque.testkit';

const SOURCE = { book: 'livre-de-base', page: 1 };
const VAPEUR = 'points-de-vapeur';
const RESSORT: string = 'ressort-de-test';
type Station = NonNullable<SceneEntity['station']>['id'];
const station = (id: string) => id as Station;
const manoeuvre = (id: string) => ({ id: id as Manoeuvre['id'] });
const BANC = station('banc-de-test'), TOIT = station('toit-de-test');
type Manoeuvre = ReturnType<typeof collectionDuCatalogue<'maneuvers'>>[number];
type Engin = ReturnType<typeof collectionDuCatalogue<'siegeEngines'>>[number];

const souffleDe = (id: string, plus: Pick<Manoeuvre, 'stat' | 'range' | 'blast' | 'trajet' | 'sansElan'>, ops: { ignoreTB: boolean; ignoreAP: boolean }): EntreeVivante<Manoeuvre> => ({
  id, type: 'maneuvers', label: id, kind: 'souffle', activation: 'action', coutEnAvantage: 0, defense: 'esquive', ciblage: 'zone', rendu: { id: 'souffle' }, source: SOURCE, ...plus,
  effects: [{ trigger: 'onHit', on: 'victime', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'wounds', amount: { indiceOf: true }, parDR: { every: 1, amount: 1 }, ...ops }] } } }],
});
const VAPEUR_DE_TEST = souffleDe('vapeur-de-test', { stat: { id: 'projectiles', spec: 'ingenierie' }, range: { plus: 20 }, blast: { plus: 5 }, trajet: true, sansElan: true }, { ignoreTB: false, ignoreAP: true });
/** Le souffle du second engin : une Caractéristique, un rayon, aucun couloir, et l'Endurance ignorée. */
const GERBE = souffleDe('gerbe-de-test', { stat: 'capacite-de-tir', range: { plus: 40 }, blast: { plus: 2 } }, { ignoreTB: true, ignoreAP: true });
poserLeDataset('jauges', (l) => [...l.map((j) => (j.id === VAPEUR ? { ...j, effects: [] } : j)),
  { id: RESSORT, type: 'jauges', label: 'Ressort', porteur: 'vehicule', base: 3, surete: { min: 0, max: 6 }, facteurs: [], source: SOURCE }]);
poserLeDataset('maneuvers', (l) => [...l, VAPEUR_DE_TEST, GERBE]);
const piece = (l: readonly Engin[], id: string, flat: number, plus: Partial<Engin>): EntreeVivante<Engin> => {
  const { vues: _vues, descRef: _desc, ...canon } = l.find((e) => e.id === 'canon-a-repetition')!;
  return { ...canon, id, label: id, damage: { plusBF: false, flat }, qualities: [], munitions: [], ...plus };
};
const pieces = (l: readonly Engin[]) => [
  piece(l, 'lance-de-test', 6, { range: 20, qualities: [{ id: 'dangereuse' }], manoeuvre: manoeuvre('vapeur-de-test') }),
  piece(l, 'cracheur-de-test', 4, { range: 40, manoeuvre: manoeuvre('gerbe-de-test') }),
  piece(l, 'mortier-de-test', 12, { range: 60, indirect: true, qualities: [{ id: 'recharge', value: 4 }, { id: 'a-explosion', value: 5 }] }),
];
poserLeDataset('siegeEngines', (l) => [...l, ...pieces(l as readonly Engin[])]);
poserLeDataset('stations', (l) => [...l, ...[BANC, TOIT].map((id) => ({ id, type: 'stations' as const, label: id, desc: 'Fixture.', source: SOURCE }))]);
poserLeDataset('vehicles', (l) => {
  const { vues: _vues, sommetDesVues: _sommet, traction: _traction, manoeuvre: _manoeuvre, propulsions: _propulsions, ...charrette } = l.find((v) => v.id === 'charrette')!;
  const place = (id: Station, nombre: number, bord: string) => ({ station: { id }, count: nombre, bord: { id: bord } });
  const engin = (id: string, reserve: string) => ({ ...charrette, id, label: id, reserve: { id: reserve as typeof VAPEUR }, tableDeCoque: { id: 'engin-a-vapeur' as const }, hull: { char: { endurance: 25, B: 90 }, bodyShape: 'vehicule' as const },
    bords: [{ id: 'dedans', places: 5, closed: true as const, ouvertPar: { id: 'acces-detruit' as const } }, { id: 'dessus', places: 2 }], stations: [place('tir', 2, 'dedans'), place(BANC, 3, 'dedans'), place(TOIT, 2, 'dessus')] });
  return [...l, engin('blinde-de-test', VAPEUR), engin('manege-de-test', RESSORT)];
});

let banc: Banc;
const g = () => banc.getState();
const cat = () => g().catalogue;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE) }); });

const lu = (id: string, b: Banc = banc): Combatant => b.getState().battle!.combatants.find((c) => c.id === id)!;
const pertes = (id: string, b: Banc = banc): number => lu(id, b).wounds.max - lu(id, b).wounds.current;
const poste = (b: Banc = banc): ShipPoste => lu('char', b).postes![0];
const uid = (): string => poste().item.uid;
const jauge = () => jaugesTenues(lu('char'), cat())[0];
const score = (b: Banc = banc): number => etatDeLaJauge(lu('char', b).jauges, jauge()).score;
const auTour = (id: string): void => donnerUnTourNeuf(banc, id, { movedPreAction: false });

interface Place { id: string; x: number; y: number; station?: Station; endurance?: number; allie?: true }
const homme = ({ id, x, y, station, endurance = 60 }: Place): SceneEntity => ({
  id, kind: 'personnage', label: id, pos: { x, y }, ...(station ? { station: { id: station } } : {}),
  statblock: { type: 'statblock', label: 'Homme', char: { M: 4, B: 60, initiative: 30, endurance, force: 30, agilite: 30, 'capacite-de-tir': 40, 'capacite-de-combat': 30 }, skills: [{ id: 'projectiles', spec: 'ingenierie', value: 60 }] },
});
/** Un corps à chaque place du jet, de l'engin en (5, 10) à la cible en (13, 10), à deux mètres la case. */
const RANGS: Place[] = [
  { id: 'cible', x: 13, y: 10 }, { id: 'couloir', x: 10, y: 10 }, { id: 'alentour', x: 13, y: 12 },
  { id: 'dehors', x: 8, y: 14 }, { id: 'loin', x: 13, y: 15 },
];
interface Mise { engin?: string; type?: string; en?: string; prix?: number; side?: 'proue' | 'poupe'; gens?: Place[]; heros?: [number, number][]; camp?: 'groupe' | 'ennemis'; autres?: SceneEntity[]; libre?: true }
/** Le combat : `h0` sert la pièce de l'engin (celui d'en face : `servant`), les autres héros dehors aux cases `heros`. */
function lancer({ engin = 'lance-de-test', type = 'blinde-de-test', en = VAPEUR, prix = 2, side, gens = RANGS, heros = [], camp = 'groupe', autres = [], libre }: Mise = {}): void {
  const party: Combatant[] = Array.from({ length: 1 + heros.length }, (_, i) => ({ ...heroDuDuel(), id: `h${i}`, label: `H${i}`, skills: [...heroDuDuel().skills, { id: 'projectiles', spec: 'ingenierie', characteristic: 'capacite-de-tir', advances: 20 }], ...(i === 0 && camp === 'groupe' ? { station: 'tir' as const } : {}) }));
  // Du côté de l'engin, le meneur tient les corps que nul ne joue : leurs Esquives s'ouvrent.
  banc.setState((s) => ({ party, ...(camp === 'groupe' ? { net: { ...s.net, gmSeat: 0 } } : {}) }));
  const servants: Place[] = camp === 'ennemis' ? [{ id: 'servant', x: 5, y: 10, station: 'tir', allie: true }] : [];
  const corps = [...gens, ...servants], cote = (allie?: boolean) => (allie === (camp === 'groupe') ? { camp: 'groupe' as const } : {});
  const char: SceneEntity = { id: 'char', kind: 'personnage', vehicule: { id: type }, pos: { x: 5, y: 10 }, facing: 'E', equipage: [...(camp === 'groupe' ? emplacementsDuGroupe(1) : personnagesDeScene('servant')), ...personnagesDeScene(...gens.filter((x) => x.station && x.x === 5).map((x) => x.id))],
    postes: [{ engin: { id: engin }, loaded: true, unParRound: true, cout: { en: { id: en }, points: prix }, station: { id: 'tir' }, ...(side ? { side } : {}) }] };
  g().lancerLaScene(buildScene({
    id: 's', label: 'S', size: [40, 24], terrain: 'herbe', ...(libre ? { deplacement: 'libre' as const } : {}), heroStart: { x: 2, y: 20 }, entities: [char, ...corps.map(homme), ...autres],
    encounters: [{ id: 'e', members: [{ entityId: { id: 'char' }, ...(camp === 'groupe' ? { camp: 'groupe' } : {}) }, ...corps.map((x) => ({ entityId: { id: x.id }, ...cote(!!x.allie) })), ...autres.map((x) => ({ entityId: { id: x.id } }))] }],
  }, cat()));
  g().lancerLeCombat('e', undefined, { noSurprise: true });
  lancerLeRoundDu(banc);
  banc.abandonner();
  lu('char').jauges = { [jauge().id]: { score: 6 } };
  heros.forEach(([x, y], i) => { lu(`h${i + 1}`).pos = { x, y }; });
  serveAtPoste(PASSE, lu(camp === 'groupe' ? 'h0' : 'servant'), poste(), g().battle!.combatants, cat());
  if (camp === 'groupe') auTour('h0'); else lu('h0').pos = { x: 13, y: 10 };
}
const maladresses = (): number => g().battle!.log.filter(({ entree: e }) => e.sorte === 'donnee' && e.detail?.nature === 'maladresse').length;
const offre = () => availableAttacks(g().scene, lu('h0'), g().battle!, cat()).find((a) => a.id === 'poste');
const etape = (b: Banc = banc) => { const p = b.getState().pendingCascade; return p?.participants[p.cursor]; };
/** `h0` déclare le jet sur `cible`. */
function declarer(cible = 'cible'): void {
  g().armerLAttaque('poste');
  for (let i = 0; i < 2 && !g().pendingCascade; i++) cliquerSurLeCombattant(banc.getState, cible);
}
/** Le jet du servant tombe à `de`, ceux des corps que nul ne tient à `esquive`. */
function jeter(de: number, esquive: number, b: Banc = banc): void {
  lesDesA(5, de, () => { b.getState().jetLancer('cascade'); });
  lesDesA(5, esquive, () => { b.getState().jetValider('cascade'); });
}
const finir = (d100 = 95, b: Banc = banc): void => { lesDesA(5, d100, () => { draineCascade(b.getState); }); };
const souffler = (de = 12, esquive = 95): number => { declarer(); const { target } = etape()!; jeter(de, esquive); finir(esquive); return target!; };
/** Les Blessures d'un corps d'Endurance `be` et d'Agilité 30 au dé 95, sous un Test réussi à 12 sur `seuil`. */
const attendues = (seuil: number, be: number, degats = 6): number => degats + (Math.floor(seuil / 10) - 1) + 6 - be;

describe('le jet de vapeur (EW 19 l.66)', () => {
  it('la cible, le couloir et le rayon de 5 mètres, tout camp ; ni l’engin, ni ceux qu’il porte, ni le reste', () => {
    for (const libre of [undefined, true] as const) {
      lancer({ libre, gens: [...RANGS, { id: 'ami', x: 9, y: 10, allie: true }, { id: 'toit', x: 5, y: 10, station: TOIT, allie: true }] });
      const seuil = souffler();
      const touche = attendues(seuil, 6);
      expect(touche).toBeGreaterThan(0);
      expect(['cible', 'couloir', 'alentour', 'ami', 'dehors', 'loin', 'toit', 'h0', 'char'].map((id) => pertes(id))).toEqual([touche, touche, touche, touche, 0, 0, 0, 0, 0]);
    }
  });
  it('une cible à moins de 5 mètres de l’engin : le toit est pris, ni l’engin ni le dedans', () => {
    lancer({ gens: [{ id: 'cible', x: 7, y: 10 }, { id: 'toit', x: 5, y: 10, station: TOIT, allie: true }, { id: 'dedans', x: 5, y: 10, station: BANC, allie: true }] });
    souffler();
    expect(['cible', 'toit', 'dedans', 'h0', 'char'].map((id) => pertes(id) > 0)).toEqual([true, true, false, false, false]);
  });
  it('un seul jet, à Projectiles (Ingénierie) ; une Esquive par corps ; ni Avantage gagné ni perdu', () => {
    lancer();
    poserLElan(lu('h0'), 1);
    declarer();
    expect(etape()).toMatchObject({ kind: 'manoeuvre', actorId: 'h0', teste: { skill: { id: 'projectiles', spec: 'ingenierie' } } });
    lesDesA(5, 12, () => { g().jetLancer('cascade'); });
    const esquives: unknown[] = [];
    lesDesA(5, 95, () => { for (let e = etape(); e && esquives.length < 9; e = etape()) { if (!e.result) esquives.push([e.kind, e.actorId]); avanceEtapeCascade(banc.getState); } });
    expect(esquives).toEqual(['cible', 'alentour', 'couloir'].map((id) => ['defenseDeManoeuvre', id]));
    expect([elanDe(lu('h0')), elanDe(lu('cible'))]).toEqual([1, 0]);
  });
  it('qui esquive n’a rien ; les PA ne comptent pas, le Bonus d’Endurance si', () => {
    lancer({ gens: [...RANGS.filter((x) => x.id !== 'alentour'), { id: 'alentour', x: 13, y: 12, endurance: 30 }] });
    lu('couloir').armour = { tete: 5, corps: 5, brasG: 5, brasD: 5, jambeG: 5, jambeD: 5 };
    const seuil = souffler();
    expect(['cible', 'couloir', 'alentour'].map((id) => pertes(id))).toEqual([attendues(seuil, 6), attendues(seuil, 6), attendues(seuil, 3)]);
    lancer();
    souffler(74, 2);
    expect(['cible', 'couloir', 'alentour'].map((id) => pertes(id))).toEqual([0, 0, 0]);
  });
  it('le prix une fois, l’Action prise, un second jet refusé ce Round', () => {
    lancer();
    souffler();
    expect([score(), g().battle!.acted, lu('char').servisCeRound]).toEqual([4, true, [uid()]]);
    auTour('h0');
    expect(offre()?.refus).toMatchObject({ motif: 'pieceDejaTiree' });
    declarer();
    expect([g().pendingCascade ?? null, score()]).toEqual([null, 4]);
  });
  it.each([
    ['la réserve sous son prix', () => { lu('char').jauges = { [jauge().id]: { score: 1 } }; }, 'reserveDuVehicule'],
    ['hors service', () => { poste().horsService = true; }, 'pieceHorsService'],
    ['détruite', () => { poste().item.destroyed = true; }, 'pieceHorsService'],
    ['la chaudière à l’arrêt', () => { poserLEtat(lu('char'), 'epave', 1, cat()); }, 'vehiculeEpave'],
  ])('%s : refusé', (_cas, preparer, motif) => {
    lancer();
    preparer();
    expect(offre()?.refus).toMatchObject({ motif });
    declarer();
    expect(g().pendingCascade ?? null).toBeNull();
  });
  it('hors de sa portée ou de son arc : refusé, au survol comme au clic', () => {
    lancer({ gens: [{ id: 'cible', x: 17, y: 10 }] });
    g().armerLAttaque('poste');
    expect(hoverTargeting(banc.getState, lu('h0'), lu('cible'))).toMatchObject({ kind: 'invalid', reason: 'range' });
    lancer({ side: 'poupe' });
    g().armerLAttaque('poste');
    expect(hoverTargeting(banc.getState, lu('h0'), lu('cible'))).toMatchObject({ kind: 'invalid', reason: 'tirHorsArc' });
    declarer();
    expect(g().pendingCascade ?? null).toBeNull();
    lancer({ side: 'proue' });
    g().armerLAttaque('poste');
    expect(hoverTargeting(banc.getState, lu('h0'), lu('cible'))).toMatchObject({ kind: 'ok', skill: expect.stringContaining('Projectiles') });
  });
  it('un bord fermé garde ceux du dedans, l’engin lui est frappé', () => {
    lancer({ gens: [{ id: 'cible', x: 13, y: 10 }, { id: 'passager', x: 11, y: 12, station: BANC }],
      autres: [{ id: 'autre', kind: 'personnage', vehicule: { id: 'blinde-de-test' }, pos: { x: 11, y: 12 }, facing: 'E', equipage: personnagesDeScene('passager') }] });
    souffler();
    expect([pertes('cible') > 0, pertes('autre') > 0, pertes('passager')]).toEqual([true, true, 0]);
  });
  it('Dangereuse : un raté qui porte un 9 est une Maladresse, une fois ; 74 n’en est pas une', () => {
    for (const [de, attendu] of [[79, 1], [74, 0]] as const) {
      lancer();
      souffler(de, 2);
      expect(maladresses()).toBe(attendu);
    }
  });
});

describe('le souffle du second engin, sans code', () => {
  it('une Caractéristique, un rayon sans couloir, l’Endurance ignorée, sa réserve à lui', () => {
    lancer({ engin: 'cracheur-de-test', type: 'manege-de-test', en: RESSORT, prix: 3 });
    declarer();
    const { teste, target } = etape()!;
    expect(teste).toEqual({ skill: { id: 'projectiles' } });
    jeter(12, 95);
    finir();
    expect(['cible', 'couloir', 'alentour'].map((id) => pertes(id))).toEqual([attendues(target!, 0, 4), 0, 0]);
    expect(score()).toBe(3);
  });
});

describe('la machine', () => {
  const machine = (): void => { lesDesA(5, 12, () => { jouerLeTourDeLIA(banc, 'h0', 'servant'); }); finir(); };
  it('elle souffle sur l’adversaire, au prix de la pièce', () => {
    lancer({ camp: 'ennemis', gens: [] });
    machine();
    expect([score(), pertes('h0') > 0, poste().item.uid === lu('char').servisCeRound?.[0]]).toEqual([4, true, true]);
  });
  it('elle s’en garde quand le couloir est plein des siens', () => {
    lancer({ camp: 'ennemis', gens: [9, 10, 11, 12].map((x) => ({ id: `sien${x}`, x, y: 10, allie: true as const })) });
    auTour('servant');
    const w = lu('servant').weapons.find((x) => x.uid === uid())!;
    expect(buildAiInput(lu('servant'), g).attaqueRefusee!(w, lu('h0'))).toBe(true);
    lancer({ camp: 'ennemis', gens: [] });
    auTour('servant');
    expect(buildAiInput(lu('servant'), g).attaqueRefusee!(lu('servant').weapons.find((x) => x.uid === uid())!, lu('h0'))).toBe(false);
  });
});

describe('au milieu des Esquives', () => {
  /** Du plus près de la cible au plus loin : elle, `h2` à deux mètres, `h1` dans le couloir. */
  const MISE: Mise = { gens: [RANGS[0]], heros: [[9, 10], [13, 11]] };
  const etat = (b: Banc) => ['h1', 'h2', 'cible'].map((id) => pertes(id, b)).concat(score(b));
  it('relue entre le jet et la première Esquive, puis entre deux Esquives, la partie continue à l’identique', () => {
    lancer(MISE);
    declarer();
    const relire = (): Banc => { const b = ouvrirLeBanc({ catalogue: cat() }); chargerSurLeBanc(b, sauverLeBanc(banc)); return b; };
    lesDesA(5, 12, () => { g().jetLancer('cascade'); });
    expect(etape()).toMatchObject({ kind: 'defenseDeManoeuvre', actorId: 'cible' });
    const avant = relire();
    lesDesA(5, 95, () => { avanceEtapeCascade(banc.getState); });
    expect(etape()).toMatchObject({ kind: 'defenseDeManoeuvre', actorId: 'h2' });
    const entre = relire();
    for (const b of [banc, avant, entre]) finir(95, b);
    expect(etat(banc).every((n) => n > 0)).toBe(true);
    expect([etat(avant), etat(entre)]).toEqual([etat(banc), etat(banc)]);
  });
  it('chaque siège esquive pour son héros, et pour lui seul', () => {
    lancer(MISE);
    banc.setState((s) => ({ net: { ...s.net, mode: 'hote', slots: [0, 1, 2], ownership: { h0: 0, h1: 1, h2: 2 } } }));
    declarer();
    lesDesA(5, 12, () => { g().jetLancer('cascade'); });
    lesDesA(5, 95, () => { avanceEtapeCascade(banc.getState); });
    lesDesA(5, 2, () => { appliquerLIntentionDUnSiege(g, 1, 'jetLancer', ['cascade']); });
    expect([etape()!.actorId, etape()!.result ?? null]).toEqual(['h2', null]);
    lesDesA(5, 95, () => { for (const verbe of ['jetLancer', 'jetValider']) appliquerLIntentionDUnSiege(g, 2, verbe, ['cascade']); });
    expect([etape()!.actorId, pertes('h2') > 0, pertes('h1')]).toEqual(['h1', true, 0]);
  });
});

describe('le tir indirect paie comme le tir direct (AA 78 l.33-35 ; EW 19 l.5-9)', () => {
  const bombarder = (de: number): void => {
    lancer({ engin: 'mortier-de-test', prix: 4 });
    g().armerLAttaque('poste');
    g().poserLePointDImpact({ x: 13, y: 10 });
    lesDesA(5, de, () => { lancerLAttaque(g()); g().jetValider('cascade'); });
    finir(de);
  };
  it('un raté sur un double est une Maladresse (LDB 14 l.19)', () => {
    bombarder(99);
    expect(maladresses()).toBe(1);
  });
  it.each([[12, true], [95, false]])('au dé %i : le prix, le tir du Round et la décharge', (de, touche) => {
    bombarder(de);
    expect(maladresses()).toBe(0);
    expect([score(), poste().loaded, lu('char').servisCeRound, g().battle!.acted, pertes('cible') > 0, pertes('alentour') > 0]).toEqual([2, false, [uid()], true, touche, touche]);
    auTour('h0');
    expect(offre()?.refus).toMatchObject({ motif: 'pieceDejaTiree' });
  });
});

it('le Test d’une manœuvre est une Caractéristique ou une Compétence du catalogue ; une pièce nomme une manœuvre qui existe', () => {
  const admise = (stat: unknown): boolean => parserSousCatalogue(manoeuvresSchema, [{ ...VAPEUR_DE_TEST, stat }], cat()).success;
  expect([admise({ id: 'projectiles', spec: 'ingenierie' }), admise('capacite-de-tir'), admise({ id: 'inconnue' }), admise('force')]).toEqual([true, true, false, false]);
  const { desc: _d, vues: _v, sommetDesVues: _s, ...canon } = entreeDe('siegeEngines', 'canon-a-repetition', cat())!;
  const engin = (id: string): boolean => parserSousCatalogue(enginsSchema, [{ ...canon, manoeuvre: { id } }], cat()).success;
  expect([engin('vapeur-de-test'), engin('inconnue')]).toEqual([true, false]);
});
