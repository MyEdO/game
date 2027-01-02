/**
 * LES CHARS QUI VOLENT ET QUI COURENT SUR L'EAU, tirés par leur bête : le voyage, la bête perdue, la chute, la conduite en
 * bataille, le naufrage. Joués sur ceux du catalogue et sur un second char volant de fixture. SWC 05 l.143-149 ;
 * EER 014 l.7-45, l.109 ; MDG 70 l.23 ; #7491
 */
import { emplacementsDuGroupe, personnagesDeScene } from './monde/acteurDeScene';
import { beforeEach, describe, expect, it } from 'vitest';
import { idDeFixture } from '../data/idDeFixture.testkit';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { entreeDe, livreAugmente } from '../data/schemas/catalogue/catalogue';
import { MINUTES_PER_DAY } from '../engine/clock';
import { poserLEtat } from '../engine/poseDesEtats';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import type { Possession } from '../engine/possession';
import type { Combatant } from '../engine/types';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { lesDesA } from './battleRng.testkit';
import { avanceEtapeCascade, draineCascade, draineEtapes, type PoseDe } from './cascade.testkit';
import { checkBattleOver, constaterLesMisesHorsDeCombat } from './combat/finDeCombat';
import { donnerUnTourNeuf, heroDuDuel } from './combatDeTest.testkit';
import { positionDuGroupe } from './compagnies';
import { buildScene } from './mapSpec';
import type { SceneEntity } from './monde/scene';
import type { CascadeStep } from './pendings/cascade';
import { capEnCombat } from './planDeNavire';
import { franchirLeRound, lancerLeRoundDu } from './ouvertureDuTour.testkit';
import { aCoule } from './voyageEnMer/coque';
import { refusDeDepart } from './travelFlow';
import type { MapRoute, WorldMap } from './worldMap';

const [CIEL, MAREE] = ['char-fend-ciel', 'char-fend-maree'];
const BIGE = idDeFixture('vehicle', 'bige-volant-de-test');
/** Chaque char volant : ses bêtes, leur nombre, son Mouvement. */
const VOLANTS = [[CIEL, 'roc-vifplume', 1, 20], [BIGE, 'pegase', 2, 12]] as const;
const A = lieuDeTest('A');
const B = lieuDeTest('B');

let banc: Banc;
const g = () => banc.getState();
beforeEach(() => {
  banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE) });
  const fond = g().catalogue;
  const { postes: _, ...char } = entreeDe('vehicles', CIEL, fond)!;
  banc.recomposer(catalogueDeTest({ ...livreDe(fond), regles: fond.composition.regles, ...livreAugmente(fond, {
    'vehicles.json': [{ ...char, id: BIGE, label: 'Bige volant', plafond: 300, propulsions: [{ propulsion: { id: 'attelage' as const }, betes: { min: 2, max: 2 }, m: 12, crew: 1 }] }],
  }) }));
});

const cocher = (): Combatant => ({ ...heroDuDuel(), id: 'cocher', label: 'Cocher', items: [], fate: 0, skills: [{ id: 'conduite-d-attelage', characteristic: 'agilite', advances: 60 }, { id: 'perception', characteristic: 'initiative', advances: 60 }] });
const carte = (voie: 'aerien' | 'maritime', mode: string): WorldMap => ({
  id: 'm', label: 'Carte',
  places: [{ id: A, label: 'Amont', pos: { x: 0, y: 0 }, scene: { id: 'aire-a' } }, { id: B, label: 'Aval', pos: { x: 90, y: 0 }, scene: { id: 'aire-b' } }],
  routes: [{ id: 'r', a: { id: A }, b: { id: B }, km: 60, modes: voie === 'maritime' ? ['mer'] : [mode], seaHeading: 'est', voie: { id: voie }, perilDie: 0 } as MapRoute],
});
/** Fin de chaque verbe du jeu (`partie.ts`, `appeler`). */
const finDuGeste = () => constaterLesMisesHorsDeCombat(g, banc.setState);
const uids = (n: number) => Array.from({ length: n }, (_, i) => `b${i + 1}`);

/** Le cocher et son char à quai en A au matin, `creature` à l'attelage. */
function aQuai(vehicleId: string, creature: string, n = 1): void {
  const voie = vehicleId === MAREE ? 'maritime' : 'aerien';
  const aire = (id: string) => buildScene({ id, label: id, desc: '.', size: [8, 6], terrain: 'planches', heroStart: [2, 3] });
  banc.setState({ party: [cocher()] });
  g().chargerLeProjet({ scenes: [aire('aire-a'), aire('aire-b')], entryId: 'aire-a', worldMap: carte(voie, vehicleId), projet: null });
  banc.setState({
    gameTime: MINUTES_PER_DAY + 480, vessel: { uid: 'char', vehicleId, jauges: {}, escale: A },
    possessions: uids(n).map((uid): Possession => ({ uid, nature: 'bete', ownerId: 'cocher', location: { kind: 'avec-son-proprietaire' }, items: [], ref: { id: creature } })),
  });
  finDuGeste();
}
function atteler(n = 1): void {
  for (const uid of uids(n)) g().affecterALaStation(uid, 'attelage');
  finDuGeste();
}
const refus = () => refusDeDepart(g(), 'r', g().worldMap!.routes[0].modes[0])?.motif ?? null;
const etats = () => (g().vessel?.conditions ?? []).map((e) => e.id);
const partir = () => g().partirEnVoyage('r', g().worldMap!.routes[0].modes[0]);
const perdre = (uid: string): void => {
  const engagee = g().battle?.combatants.find((c) => c.id === uid);
  if (engagee) engagee.dead = true;
  else banc.setState({ possessions: g().possessions.map((p) => (p.uid === uid && p.nature === 'bete' ? { ...p, destroyed: true, corps: { ...p.corps, dead: true } } : p)) });
  finDuGeste();
};
/** Chaque Test réussi, nul vent ne change. */
const DE = (e: CascadeStep) => (e.target !== undefined ? 3 : e.de ? 5 : undefined);
/** Chaque Test manqué, chaque dé nu à 5. */
const TOUT_MANQUE: PoseDe = (e, rangee) => (rangee || e.target !== undefined ? 99 : e.de ? 5 : undefined);

describe('en voyage, dans les airs', () => {
  it.each(VOLANTS)('%s : sans sa bête il reste au sol, attelé il vole à son Mouvement jusqu’au but', (vehicule, creature, n, m) => {
    aQuai(vehicule, creature, n);
    expect([etats(), refus() === null]).toEqual([['betes-perdues'], false]);
    atteler(n);
    expect([etats(), refus()]).toEqual([[], null]);
    lesDesA(1, 3, partir);
    lesDesA(5, 3, () => { draineCascade(g, 200, DE); });
    const tranches = g().travelRecap!.days.flatMap((j) => j.air?.tranches ?? []);
    expect(positionDuGroupe(g())?.lieu).toBe(B);
    const vol = tranches.find((x) => x.km > 0)!;
    expect([vol.propulsion, vol.km / (vol.minutes / 60)]).toEqual(['attelage', expect.closeTo(m, 0)]);
  });

  it.each(VOLANTS)('%s : sa bête perdue en vol, il s’écrase et ses gens tombent', (vehicule, creature, n) => {
    aQuai(vehicule, creature, n);
    atteler(n);
    lesDesA(1, 3, partir);
    for (let i = 0; i < 40 && !g().travelPlan?.air?.altitude; i++) avanceEtapeCascade(g, DE);
    expect(g().travelPlan?.air?.altitude).toBeGreaterThan(0);
    const avant = g().party[0].wounds.current;
    perdre('b1');
    draineCascade(g, 200, TOUT_MANQUE);
    expect(g().vessel, 'il est perdu').toBeNull();
    expect(g().party[0].wounds.current).toBeLessThan(avant);
  });
});

/** La bataille : le char `type` en (5, 10), cap à l'est, le héros aux rênes, `n` bêtes attelées, à `altitude`. */
function combattre(type: string, creature: string, n = 1, { altitude, terrain = 'herbe', navire = {} }: { altitude?: number; terrain?: string; navire?: { navireDeCampagne?: true } } = {}): void {
  const h: Combatant = { ...cocher(), station: 'conduite' };
  banc.setState({ party: [h] });
  const a = altitude === undefined ? {} : { altitude };
  const siens: SceneEntity[] = [
    { id: 'char', kind: 'personnage', vehicule: { id: type }, pos: { x: 5, y: 10 }, facing: 'E', equipage: [...emplacementsDuGroupe(1), ...personnagesDeScene(...uids(n))], ...a },
    ...uids(n).map((id): SceneEntity => ({ id, kind: 'personnage', creature: { id: creature }, label: id, pos: { x: 5, y: 10 }, station: { id: 'attelage' }, ...a })),
  ];
  const adversaire: SceneEntity = { id: 'adversaire', kind: 'personnage', label: 'adversaire', pos: { x: 38, y: 22 }, statblock: { type: 'statblock', label: 'Homme', char: { M: 4, B: 40, initiative: 30, endurance: 30, force: 30, agilite: 30 } } };
  g().lancerLaScene(buildScene({
    id: 's', label: 'S', size: [60, 24], terrain, heroStart: { x: 3, y: 20 }, entities: [...siens, adversaire],
    encounters: [{ id: 'e', members: [...siens.map((e) => ({ entityId: { id: e.id }, camp: 'groupe' as const, ...(e.id === 'char' ? navire : {}) })), { entityId: { id: 'adversaire' } }] }],
  } as Parameters<typeof buildScene>[0], g().catalogue));
  if (navire.navireDeCampagne) banc.setState({ vessel: { uid: 'char', vehicleId: type, jauges: {} } });
  g().lancerLeCombat('e', undefined, { noSurprise: true });
  lancerLeRoundDu(banc);
  banc.abandonner();
}
const lu = (id: string): Combatant => g().battle!.combatants.find((c) => c.id === id)!;
const altitudes = (...ids: string[]) => ids.map((id) => lu(id).altitude);
const aLui = () => donnerUnTourNeuf(banc, 'cocher', { movedPreAction: false });
/** La manœuvre simple, l'option `cle` choisie ; les options offertes. */
function manoeuvrer(cle: string): string[] {
  aLui();
  g().manoeuvrerSurSoi('manoeuvre-simple');
  const etape = g().pendingCascade!.participants[g().pendingCascade!.cursor];
  g().jetRegler('cascade', 'choix', cle, etape.id);
  g().jetValider('cascade');
  banc.abandonner();
  return etape.options!.map((o) => o.key);
}
function roundSuivant(): void {
  franchirLeRound(banc, ['cocher']);
  draineCascade(g);
  lancerLeRoundDu(banc);
  banc.abandonner();
}

describe('en bataille, il se conduit comme un char', () => {
  it.each([...VOLANTS.map(([v, c, n, m]) => [v, c, n, m, 90] as const), [MAREE, 'poisson-volant-geant', 1, 8, undefined] as const])('%s : il démarre, avance, vire et s’arrête, tous avec lui', (type, creature, n, m, altitude) => {
    combattre(type, creature, n, { altitude, terrain: type === MAREE ? 'eau' : 'herbe' });
    const offertes = manoeuvrer('allure:4');
    expect(Math.max(...offertes.flatMap((o) => (o.startsWith('allure:') ? [Number(o.slice(7))] : [])))).toBe(2 * m);
    const depart = { ...lu('char').pos! };
    roundSuivant();
    manoeuvrer('virage:2');
    expect([lu('char').pos!.x > depart.x, lu('char').pos!.y, capEnCombat(g(), 'char')]).toEqual([true, depart.y, 'S']);
    expect(lu('cocher').pos).toMatchObject({ x: lu('char').pos!.x, y: lu('char').pos!.y });
    expect(altitudes('char', 'cocher', 'b1')).toEqual([altitude, altitude, altitude]);
    roundSuivant();
    expect(manoeuvrer('allure:0')).toContain('allure:0');
    expect(lu('char').conduite!.allure).toBe(0);
  });

  it('le fend-ciel sert sa petite baliste, le bige n’en a pas', () => {
    combattre(CIEL, 'roc-vifplume');
    expect(lu('char').postes?.length).toBe(1);
    combattre(BIGE, 'pegase', 2);
    expect(lu('char').postes ?? []).toEqual([]);
  });
});

describe('en bataille, sa bête perdue', () => {
  it.each(VOLANTS)('%s tombe de son altitude et s’écrase', (type, creature, n) => {
    combattre(type, creature, n, { altitude: 90 });
    const avant = lu('cocher').wounds.current;
    perdre('b1');
    draineCascade(g, 200, TOUT_MANQUE);
    expect([lu('char').altitude, lu('cocher').altitude, lu('char').conditions.map((c) => c.id)]).toEqual([undefined, undefined, expect.arrayContaining(['betes-perdues', 'ecrase'])]);
    expect(lu('cocher').wounds.current).toBeLessThan(avant);
  });

  it('au sol, il s’arrête sans dommage', () => {
    combattre(CIEL, 'roc-vifplume');
    const avant = lu('cocher').wounds.current;
    perdre('b1');
    expect([lu('char').conditions.map((c) => c.id), lu('cocher').wounds.current]).toEqual([['betes-perdues'], avant]);
  });
});

describe('le fend-marée en mer', () => {
  it('il prend la mer attelé, et s’arrête sa bête perdue', () => {
    aQuai(MAREE, 'poisson-volant-geant');
    expect([etats(), refus()]).toEqual([['betes-perdues'], 'immobile']);
    atteler();
    expect([etats(), refus()]).toEqual([[], null]);
    partir();
    expect(g().travelPlan?.sea).toBeDefined();
    perdre('b1');
    expect([etats(), aCoule(g())]).toEqual([['betes-perdues'], false]);
  });

  it('coulé en bataille, il est perdu et ses gens nagent', () => {
    combattre(MAREE, 'poisson-volant-geant', 1, { terrain: 'eau', navire: { navireDeCampagne: true } });
    poserLEtat(lu('char'), 'naufrage', 1, g().catalogue, { auteur: null });
    checkBattleOver(g, banc.setState);
    expect([g().battle, g().vessel]).toEqual([null, null]);
    expect(draineEtapes(g).filter((e) => e.kind === 'naufrageNatation').map((e) => e.actorId)).toEqual(['cocher']);
  });
});
