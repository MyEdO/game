/**
 * L'ÉTAPE D'UN JOUR ET SES ACTIVITÉS, HORS DES ROUTES (MyEdO/game#8014), jouées par le groupe en chemin : la durée du trajet, les
 * bandes de la navigation, la hâte, l'événement dû, l'eau et la carte. DSLF 108 l.5 ; DSLF 118 l.11-69
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { avanceEtapeCascade, poseSansEffet, type PoseDe } from './cascade.testkit';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { campaignStart } from '../engine/clock';
import { stacks } from '../engine/conditions';
import { setCadence } from '../engine/cadence';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { eauAssureeParmi } from '../engine/provisions';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { garanti } from '../lib/garanti';
import { emptyScene } from './monde/scene';
import { lireSave, snapshotSave } from './persistance/save';
import { testOuvert } from './testDeScene.testkit';
import { activitesSurLaRoute } from './travelPostes';
import { carteEcrite, type MapRoute } from './worldMap';

let banc: Banc;
const get = () => banc.getState();
const plan = () => garanti(get().travelPlan, 'travelPlan', 'voyage en cours');
beforeEach(() => { setCadence('manuel'); });

/** Les postes de Hilda et de Karl ; d'office sans eux. */
type Postes = Partial<Record<'h' | 'k', string>>;
/** Hilda et Karl, chacun `objet` au sac, partent sur 120 km de collines, à cinq jours de marche, sous la pleine nature ou non (`actif`). */
function partir(postes: Postes = {}, { actif = true, objet, ...route }: Partial<MapRoute> & { actif?: boolean; objet?: { trappingId: string; spec?: string } } = {}): void {
  banc = ouvrirLeBanc({ catalogue: catalogueAvec({}, { regles: { 'voyage-en-pleine-nature': actif, 'voyage-etapes': true } }), desFixes: true });
  banc.setState({ party: ['h', 'k'].map((id) => combattantDeTest({ id, kind: 'heros', label: id.toUpperCase(), items: objet ? [{ ...itemFromTrappingById(objet.trappingId, idsDeTest)!, ...objet, uid: `objet-${id}` }] : [] })), gameTime: campaignStart() });
  get().chargerLeProjet({
    scenes: ['scene-pa', 'scene-pb'].map((id) => ({ ...emptyScene(id, 24, 16), id, label: id })), entryId: 'scene-pa', projet: null,
    worldMap: carteEcrite({
      id: 'c', label: 'c', places: ['pa', 'pb'].map((id, i) => ({ id, label: id, pos: { x: 100 * i, y: 20 }, scene: { id: `scene-${id}` } })),
      routes: [{ id: 'r1', a: { id: 'pa' }, b: { id: 'pb' }, km: 120, modes: ['pied'], horsPiste: true, ...route }],
      decor: { poses: [], traces: [], zones: [], milieu: { id: 'colline' }, provenanceDuMilieu: { maison: 'Banc de la pleine nature.' } },
    } as never),
  });
  banc.setState({ gameTime: campaignStart() });
  for (const [id, activityId] of Object.entries(postes)) get().affecterAuRoleDeMarche(id as never, { activityId: activityId as never });
  get().partirEnVoyage('r1', 'pied', { cadence: 'jourParJour' });
}

/** Ce qu'un jour a joué : chaque étape, son id, sa table. */
type Jouee = { id: string; table?: string };
/** Joue le jour courant : le d100 de chacun au poste (`postes`), tout autre Test à `d100`, le beau temps, le dé du terrain à `duJour`. */
function jouerLeJour(postes: Partial<Record<'h' | 'k', number>>, { d100 = 1, duJour = 1 }: { d100?: number; duJour?: number } = {}): Jouee[] {
  const jouees: Jouee[] = [];
  const poser: PoseDe = (etape, rangee) => {
    const table = etape.table?.tableId;
    if (etape.kind === 'etapePosteEnBande') return postes[rangee!.id as 'h' | 'k'] ?? 10;
    if (rangee || etape.target != null) return d100;
    if (etape.kind === 'etape-meteo') return 15;
    if (table?.startsWith('rencontre-en-pleine-nature')) return duJour;
    return table === 'rencontres-en-pays-decouvert' ? 8 : poseSansEffet(etape);
  };
  const index = (plan().stage?.index ?? -1) + 1;
  for (let i = 0; i < 80 && (get().pendingCascade || plan().stage?.index !== index); i++) {
    const p = get().pendingCascade;
    const e = p?.participants[p.cursor];
    if (e) jouees.push({ id: e.id, table: e.table?.tableId });
    if (p) avanceEtapeCascade(get, poser);
    else if (get().pendingRest) get().fenetreValider('repos');
    else banc.reprendreTout();
  }
  expect(plan().stage?.index, 'prémisse : l’Étape jouée').toBe(index);
  return jouees;
}
/** Qui est égaré, de Hilda et de Karl. */
const egares = () => get().party.map((h) => JSON.stringify(h.activeEffects ?? []).includes('egare-hors-des-routes'));
const resultat = (heros: string) => garanti(plan().stage?.results.find((r) => r.actorId === heros), heros, 'résultat du poste');

/** L'Activité de qui ne navigue pas. */
const A_L_EAU = 'chercher-de-l-eau-en-pleine-nature';

describe('une Étape est une marche, DSLF 108 l.5', () => {
  it('le trajet compte ses jours de marche, sans plafond, à la vitesse de son sol', () => {
    partir({ h: 'naviguer' });
    expect([plan().etapes, plan().etapesDeMarche, plan().kmDone]).toEqual([5, 5, 24]);
    partir({ h: 'naviguer' }, { km: 480 });
    expect([plan().etapes, plan().kmDone]).toEqual([20, 24]);
  });

  it('une route tracée garde ses Étapes et ses Activités', () => {
    partir({}, { horsPiste: undefined });
    const releve = () => [plan().etapes, plan().kmDone, plan().postes, plan().etapesDeMarche, activitesSurLaRoute(get(), plan(), undefined, get().catalogue).map((a) => a.id)];
    const avec = releve();
    partir({}, { horsPiste: undefined, actif: false });
    expect(releve()).toEqual(avec);
    expect(avec[3]).toBeUndefined();
    expect(avec[4]).not.toContain('naviguer');
  });

  it('un dé de péril éteint coupe la rencontre, pas les Activités', () => {
    partir({}, { perilDie: 0 });
    const jouees = jouerLeJour({ h: 1, k: 1 }, { duJour: 8 });
    expect(jouees.filter((j) => j.table?.includes('pleine-nature') || j.table?.startsWith('rencontres-en'))).toEqual([]);
    expect(plan().stage?.results.map((r) => r.activityId)).toContain('naviguer');
    expect(plan().etapes).toBe(4);
  });

  it('le Test au départ du profil ne se joue pas en plus', () => {
    partir({}, { actif: false });
    expect(testOuvert(get())).not.toBeNull();
    partir();
    expect(testOuvert(get())).toBeNull();
  });
});

describe('Naviguer, DSLF 118 l.23, l.42-50', () => {
  const [AUCUN, UN_CHACUN] = [[false, false], [true, true]];
  it.each([
    ['+3', 1, 4, 30, undefined, AUCUN], ['+2', 10, 5, 24, undefined, AUCUN], ['+0', 30, 5, 24, undefined, AUCUN],
    ['−0', 35, 6, 20, true, AUCUN], ['−2', 55, 6, 20, true, AUCUN], ['−3', 65, 6, 20, true, UN_CHACUN],
  ] as const)('%s DR', (_, de, etapes, km, evenement, egare) => {
    partir({ h: 'naviguer', k: A_L_EAU });
    jouerLeJour({ h: de });
    expect([plan().etapes, Math.round(plan().kmDone), plan().evenementDu, egares()]).toEqual([etapes, km, evenement, egare]);
  });

  it('de deux navigateurs, la meilleure issue vaut seule', () => {
    partir({ h: 'naviguer', k: 'naviguer' });
    jouerLeJour({ h: 65, k: 1 });
    expect([plan().etapes, plan().evenementDu, egares()]).toEqual([4, undefined, AUCUN]);
    partir({ h: 'naviguer', k: 'naviguer' });
    jouerLeJour({ h: 1, k: 1 });
    expect(plan().etapes).toBe(4);
  });

  it('nul à la boussole vaut le pire', () => {
    partir({ h: A_L_EAU, k: A_L_EAU });
    jouerLeJour({});
    expect([plan().etapes, plan().evenementDu, egares()]).toEqual([6, true, UN_CHACUN]);
  });

  it('d’office, un marcheur navigue', () => {
    partir();
    expect(Object.values(plan().postes!).filter((p) => p.activityId === 'naviguer')).toHaveLength(1);
  });

  it('égaré, −3 DR pèsent sur la navigation jusqu’à la réussite', () => {
    partir({ h: 'naviguer', k: A_L_EAU });
    jouerLeJour({ h: 65 });
    jouerLeJour({ h: 1 });
    expect([resultat('h').sl, egares()]).toEqual([0, AUCUN]);
    expect(plan().etapes).toBe(6);
  });

  it.each([
    ['les outils de navigateur', { trappingId: 'outils-professionnels-navigateur' }, 2], ['la carte du trajet', { trappingId: 'carte', spec: 'r1' }, 1], ['la carte d’ailleurs', { trappingId: 'carte', spec: 'ailleurs' }, 0],
  ] as const)('%s', (_, objet, dr) => {
    partir({ h: 'naviguer', k: A_L_EAU }, { objet });
    jouerLeJour({ h: 30 });
    expect(resultat('h').sl).toBe(dr);
  });
});

describe('l’événement dû, DSLF 118 l.48-49', () => {
  const evenements = (jouees: Jouee[]) => jouees.filter((j) => j.table === 'rencontres-en-pays-decouvert').map((j) => j.id);
  it.each([[1, 1], [8, 2]])('le lendemain, le dé du jour à %i, le terrain se tire %i fois', (duJour, fois) => {
    partir({ h: 'naviguer', k: A_L_EAU });
    expect(evenements(jouerLeJour({ h: 35 }))).toEqual([]);
    const lendemain = evenements(jouerLeJour({ h: 10 }, { duJour }));
    expect([lendemain.length, lendemain.filter((id) => id.startsWith('etape-evenement-du')).length]).toEqual([fois, 1]);
    expect(plan().evenementDu).toBeUndefined();
    expect(evenements(jouerLeJour({ h: 10 }))).toEqual([]);
  });

  it('il se sauve et se relit', () => {
    partir({ h: 'naviguer', k: A_L_EAU });
    jouerLeJour({ h: 35 });
    const lue = lireSave(JSON.stringify(snapshotSave(get(), '2026-12-30T00:00:00.000Z')), null, get().catalogue);
    expect(typeof lue === 'object' && lue && [lue.data.travelPlan?.evenementDu, lue.data.travelPlan?.etapesDeMarche]).toEqual([true, 5]);
  });
});

describe('Se hâter, DSLF 118 l.11', () => {
  it('tous ensemble gagnent une Étape, sans payer l’absence de navigateur ; qui manque son Test est Exténué', () => {
    partir({ h: 'hate', k: 'hate' });
    jouerLeJour({ h: 1, k: 90 });
    expect([plan().etapes, plan().evenementDu, get().party.map((h) => stacks(h, 'extenue'))]).toEqual([4, undefined, [0, 1]]);
  });

  it('un seul ne gagne rien, et risque de s’épuiser', () => {
    partir({ h: 'hate', k: 'naviguer' });
    jouerLeJour({ h: 90, k: 10 });
    expect([plan().etapes, get().party.map((h) => stacks(h, 'extenue'))]).toEqual([5, [1, 0]]);
  });
});

describe('Chercher de l’eau, DSLF 118 l.69', () => {
  it('la réussite abreuve tout le groupe un jour, l’échec personne', () => {
    partir({ h: 'naviguer', k: A_L_EAU });
    jouerLeJour({ h: 10, k: 1 });
    expect(eauAssureeParmi(get().party)).toBe(true);
    partir({ h: 'naviguer', k: A_L_EAU });
    jouerLeJour({ h: 10, k: 65 });
    expect(eauAssureeParmi(get().party)).toBe(false);
  });

  it.each([['manquée', 90, true], ['réussie', 1, false]] as const)('à la Maladresse, la Perception %s', (_, d100, malade) => {
    partir({ h: 'naviguer', k: A_L_EAU });
    jouerLeJour({ h: 10, k: 100 }, { d100 });
    expect(get().party.some((h) => h.diseases?.some((d) => d.id === 'flux-sanglant'))).toBe(malade);
  });
});

describe('Cartographier, DSLF 118 l.42, l.55', () => {
  it('l’Étape cartographiée donne +1 DR à la navigation du lendemain', () => {
    partir({ h: 'naviguer', k: 'cartographier-en-pleine-nature' });
    jouerLeJour({ h: 10, k: 1 });
    jouerLeJour({ h: 10, k: 65 });
    expect([resultat('h').sl, plan().etapes]).toEqual([3, 4]);
    jouerLeJour({ h: 10, k: 65 });
    expect(resultat('h').sl).toBe(2);
  });
});
