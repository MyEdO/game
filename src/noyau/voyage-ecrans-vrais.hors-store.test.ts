import { restCost } from './chambresDuRepos';
import { elanFixe } from '../engine/elan.testkit';
import { regle } from '../data/schemas/catalogue/catalogue';
/**
 * #2533 — les écrans du voyage terrestre disent vrai : la halte nomme son lieu et joue l'Exposition sous
 * la météo du JOUR, la durée du récapitulatif est l'heure écoulée, le jour clos n'a qu'une carte, et le
 * d10 des péripéties passe par la porte des jets.
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { seedBattleRng } from './battleRng';
import { type Scene } from './monde/scene';
import { avecRencontres } from './monde/encounterAuthoring';
import type { MapRouteTrace, WorldMap } from './worldMap';
import { campaignStart, dayIndex, MINUTES_PER_DAY } from '../engine/clock';
import { allumerLesEtapes, reglerLaPartie, retablirLaPartie } from './reglesDeLaPartie.testkit';
import { setDesFixes, resetDesFixes } from '../engine/fixedDie';
import { resetCadence } from '../engine/cadence';
import { weatherVisibiliteM } from '../engine/travelStages';
import { currentSeason } from '../engine/saisons';
import { t } from '../i18n';
import { expositionDeLaNuit } from './combat/meteo';
import { modificateursDeVisibiliteDuTir } from './combat/environnement';
import { activeDayWeather, meteoDuLieu } from './meteoDuLieu';
import { lignesDeVisibilite } from '../engine/ciel';
import { tableSpec, tableStepDef } from './tableDEtape';
import { draineCascade, draineEtapes, type PoseDe } from './cascade.testkit';
import { verserEnBourse } from './bourse.testkit';
import { sceneLieu } from './lieuDuRepos';
import { partyMoneyTotal } from './bourseFlow';
import { toBrass } from '../engine/money';
import { positionDuGroupe } from './compagnies';
import { reposEnVue } from './reposEnVue';
import { deDeLaTableTiree } from '../engine/tables';
import { MODELES_DE_PROGRESSION } from '../engine/modeleDeProgression';
import type { Combatant } from '../engine/types';
import { blessuresSurLeProfil, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import type { Ecrit } from './proprietaireDuJeu';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { donneeDe } from '../engine/journal.testkit';
import { texteRedige } from '../hote/journal.testkit';
import { entreeDeDonnee } from '../engine/journal';
import { redigerLEntree } from '../hote/journal';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { PERIPETIE_ATTAQUE, avecLesTablesDuJour, rangeeDeFixture, type RangeeDEtape } from '../engine/profilsDeVoyageDeTest.testkit';
import { emptyScene } from './monde/sceneNeuve';

let banc: Banc;
beforeEach(() => {
  banc = ouvrirLeBanc();
});

const get = () => banc.getState();
const set = (e: Ecrit) => banc.setState(e);

const hero = (p: Partial<Combatant> = {}): Combatant => (blessuresSurLeProfil({
  id: 'h', label: 'Hilda', camp: 'groupe',
  characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 40, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 35, sociabilite: 30 },
  wounds: blessuresDeBase(12), advantage: elanFixe(0), conditions: [], skills: [], talents: [],
  weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
  items: [], movement: 4, ...p,
}) as Combatant);

/** Les SCÈNES portent un autre nom que les LIEUX de la carte : la halte ne doit nommer aucune scène. */
function scene(id: string, label: string, meteo?: Scene['meteo']): Scene {
  const s = emptyScene('scene-test', 10, 10);
  s.id = id;
  s.label = label;
  if (meteo) s.meteo = meteo;
  return avecRencontres(s, [{
    id: 'enc-brigands',
    enemies: [{ statblock: { type: 'statblock', label: 'Brigand', char: { 'capacite-de-combat': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, B: 8 } }, pos: { x: 5, y: 5 } }],
  }]);
}
function map(route: Partial<MapRouteTrace> = {}): WorldMap {
  return {
    id: 'carte', label: 'Carte',
    places: [
      { id: lieuDeTest('pa'), label: 'Weiler', pos: { x: 20, y: 50 }, scene: { id: 'scene-depart' } },
      { id: lieuDeTest('pb'), label: 'Federholz', pos: { x: 70, y: 40 }, scene: { id: 'scene-arrivee' } },
    ],
    routes: [{ id: 'r1', a: { id: lieuDeTest('pa') }, b: { id: lieuDeTest('pb') }, km: 30, modes: ['pied'], perilDie: 0, ...route }],
  };
}
function setup(worldMap: WorldMap, departMeteo?: Scene['meteo'], party: Combatant[] = [hero()]): void {
  set({ party, travelPlan: null, pendingRest: null, pendingCascade: null, travelRecap: null, journal: [], battle: null });
  get().chargerLeProjet({ scenes: [scene('scene-depart', 'Cour du relais de départ', departMeteo), scene('scene-arrivee', 'Place de Federholz')], entryId: 'scene-depart', worldMap, projet: null });
  set({ gameTime: campaignStart() });
  poserLaPeripetie(PERIPETIE_ATTAQUE);
}
/** Pose au banc la table des péripéties (table du jour du modèle 4e) en fixture, à la seule rangée `rangee`. */
function poserLaPeripetie(rangee: RangeeDEtape): void {
  banc.recomposer(avecLesTablesDuJour(get().catalogue, [{ id: 'peripeties', rangee }], '4e'));
}

/** POSE le dé de Météo d'Étape (« Dés fixés ») sur la rangée `id` de la table de la saison courante. */
function poseMeteo(id: string): void {
  const meteo = get().pendingCascade!.participants.find((s) => s.kind === 'etape-meteo')!;
  const saison = currentSeason(get().gameTime);
  const rangee = tableStepDef(`ciel-temps-${saison}`)!.rows.find((r) => r.id === id)!;
  get().jetImposerLeResultat('cascadeTirage', rangee.min, meteo.id);
}

/** La route tend son embuscade (`ambush`) dans la scène de départ, sur la rangée de péripétie qui la tend. LDB 51 l.221 */
const embuscadeDeRoute: Partial<MapRouteTrace> = { perilDie: 8, ambush: { scene: { id: 'scene-depart' }, encounter: 'enc-brigands' } };
/** POSE le seuil atteint puis la rangée qui tend l'embuscade (`PERIPETIE_ATTAQUE`, seule rangée de la table) ; tout autre
 *  dé tombe de lui-même. */
const poseEmbuscade: PoseDe = (etape) => (etape.kind === 'rencontreDeVoyageDuJour' ? 8 : etape.kind === 'rencontreDeVoyage' ? 1 : undefined);
/** Le dé de seuil de la route ne tombe plus : la reprise ne rejoue pas l'embuscade. */
function neutraliseLaRoute(): void {
  const wm = get().worldMap!;
  set({ worldMap: { ...wm, routes: wm.routes.map((r) => ({ ...r, perilDie: 0 })) } });
}

/** Les `kind` des étapes de la NUIT de halte, couchage dehors et sans repas. */
function etapesDeLaNuit(): (string | undefined)[][] {
  get().fenetreChoisir('repos', 'couchage', 'dehors', 'h'); get().fenetreChoisir('repos', 'pitance', 'rien', 'h');
  get().fenetreValider('repos');
  return get().pendingCascade?.participants.map((s) => [s.kind, (s.participants?.[0] ?? s).difficulty]) ?? [];
}

beforeEach(() => { seedBattleRng(1); resetDesFixes(); resetCadence(); });
afterEach(() => { resetDesFixes(); resetCadence(); retablirLaPartie('voyage-etapes'); retablirLaPartie('voyage-attraper-froid'); });

describe('#2533 (6, 7) — sous ordres, un voyage sans incident se joue en un geste', () => {
  const dormeur = () => verserEnBourse(get, set, 'h', { gold: 5, silver: 0, brass: 0 });
  it('la première nuit réglée vaut pour les suivantes : le voyage va à son arrivée, chaque nuit payée', () => {
    setup(map({ km: 120, inns: true }));
    dormeur();
    get().partirEnVoyage('r1', 'pied', { cadence: 'commande' });
    const avant = toBrass(partyMoneyTotal(get));
    const nuit = toBrass(restCost(get().pendingRest!, get().party, get().catalogue));
    get().fenetreValider('repos');
    expect([get().pendingRest, get().pendingCascade, positionDuGroupe(get())?.lieu]).toEqual([null, null, 'pb']);
    expect(avant - toBrass(partyMoneyTotal(get)), 'cinq jours à pied : quatre nuits au même réglage').toBe(4 * nuit);
  });

  it('la cadence choisie en route vaut pour le départ suivant, qui la prend dès son premier jour (MyEdO/game#4173)', () => {
    setup(map({ km: 120, inns: true }));
    dormeur();
    get().partirEnVoyage('r1', 'pied');
    expect(get().travelPlan!.orders, 'la cadence d’une partie neuve').toEqual({ cadence: 'jourParJour' });
    get().fixerLaCadence('commande');
    get().fenetreValider('repos');
    expect(positionDuGroupe(get())?.lieu, 'chemin : le groupe arrivé').toBe('pb');
    get().fenetreFermer('recitDeVoyage');
    set({ gameTime: (dayIndex(get().gameTime) + 1) * MINUTES_PER_DAY + 8 * 60 });
    get().partirEnVoyage('r1', 'pied');
    expect(get().travelPlan!.orders).toEqual({ cadence: 'commande' });
  });

  it('sous ordres, une nuit où quelqu’un jeûne attend le joueur, au même réglage', () => {
    setup(map({ km: 120, inns: true }));
    dormeur();
    get().partirEnVoyage('r1', 'pied', { cadence: 'commande' });
    get().fenetreChoisir('repos', 'pitance', 'rien', 'h');
    const { lodging } = get().pendingRest!.perHero.h;
    get().fenetreValider('repos');
    expect(get().pendingRest!.perHero.h).toEqual({ lodging, food: 'rien' });
  });

  it('jour par jour, la halte garde le couchage et la pitance de la nuit d’avant, et attend le joueur', () => {
    setup(map({ km: 120, inns: true }));
    dormeur();
    get().partirEnVoyage('r1', 'pied', { cadence: 'jourParJour' });
    draineCascade(get);
    expect(get().pendingRest!.perHero.h, 'chemin : la nuit propose autre chose').not.toEqual({ lodging: 'dehors', food: 'repas' });
    get().fenetreChoisir('repos', 'couchage', 'dehors', 'h');
    get().fenetreChoisir('repos', 'pitance', 'repas', 'h');
    get().fenetreValider('repos');
    draineCascade(get);
    expect(get().pendingRest!.perHero.h).toEqual({ lodging: 'dehors', food: 'repas' });
  });

  it('une bourse que la nuit retenue dépasse la propose neuve ; sans de quoi dormir sous un toit, elle se passe dehors', () => {
    setup(map({ km: 120, inns: true }));
    get().partirEnVoyage('r1', 'pied', { cadence: 'jourParJour' });
    draineCascade(get);
    const { nuit: _nuit, ...plan } = get().travelPlan!;
    set({ travelPlan: { ...plan, nuit: { h: { lodging: 'commune', food: 'repas' } } } });
    get().fenetreValider('repos');
    draineCascade(get);
    expect(get().pendingRest!.perHero.h.lodging).toBe('dehors');
  });
});

describe('#2533 (1) — halte de voyage : le lieu de la ROUTE, la météo du JOUR', () => {
  it('la halte est sur la route du voyage, par ses deux extrémités, jamais la scène de départ — relais ou bivouac', () => {
    for (const inns of [true, false]) {
      setup(map({ inns }));
      get().partirEnVoyage('r1', 'pied'); // 30 km à 4 km/h : 6 h, puis la nuit
      const halte = get().pendingRest!;
      expect(halte.travelHalt).toBe(true);
      expect(halte.lieu).toEqual({ route: { de: 'pa', vers: 'pb' } });
    }
  });

  it('le repos en vue nomme les deux extrémités de la route par la carte : les libellés gardent leur article et leur majuscule', () => {
    const carte = map();
    carte.places[0] = { ...carte.places[0], label: 'Auberge La Diligence' };
    carte.places[1] = { ...carte.places[1], label: 'La route principale' };
    setup(carte);
    get().partirEnVoyage('r1', 'pied');
    expect(reposEnVue(get())!.lieu).toEqual({ route: { de: 'pa', vers: 'pb', deNom: 'Auberge La Diligence', versNom: 'La route principale' } });
  });

  it('Étapes allumées : la nuit joue l’Exposition sous la météo POSÉE du jour, pas sous celle de la scène de départ', () => {
    allumerLesEtapes();
    setDesFixes(true);
    setup(map());
    get().partirEnVoyage('r1', 'pied', { cadence: 'jourParJour' });
    poseMeteo('pluie-diluvienne');
    draineCascade(get);
    expect(get().pendingRest?.travelHalt).toBe(true);
    expect(expositionDeLaNuit(get).severite).toBe('extreme');
    expect(etapesDeLaNuit(), 'le camp sous l’averse du jour (LDB 09 l.552)').toContainEqual(['campement', 'difficile']);
  });

  it('test opposé, Étapes allumées : beau temps posé sur la route, blizzard sur la scène de départ — aucune Exposition', () => {
    allumerLesEtapes();
    setDesFixes(true);
    setup(map(), { temps: { id: 'blizzard' } });
    get().partirEnVoyage('r1', 'pied', { cadence: 'jourParJour' });
    poseMeteo('beau');
    draineCascade(get);
    expect(expositionDeLaNuit(get).severite).toBe('clement');
    expect(etapesDeLaNuit()).toContainEqual(['campement', 'accessible']);
  });

  it('Étapes éteintes (défaut) : la route n’a pas de météo, la nuit lit la scène de départ (#2533 c.6071899887)', () => {
    setup(map(), { temps: { id: 'blizzard' } });
    get().partirEnVoyage('r1', 'pied');
    expect(regle('voyage-etapes', get().catalogue)).toBe(false);
    expect(get().pendingRest?.travelHalt).toBe(true);
    expect(get().travelPlan?.log?.[0]?.weather).toBeUndefined();
    expect(expositionDeLaNuit(get).severite).toBe('extreme');
  });
});

describe('#2533 — interruption puis reprise à budget nul : le jour interrompu est FINI, la halte suit', () => {
  it('l’embuscade se joue sous la météo du jour ; la reprise clôt ce jour au log, puis la halte du soir', () => {
    allumerLesEtapes();
    setDesFixes(true);
    setup(map({ km: 60, ...embuscadeDeRoute }));
    get().partirEnVoyage('r1', 'pied', { cadence: 'jourParJour' });
    poseMeteo('pluie-diluvienne');
    draineCascade(get, 200, poseEmbuscade);
    expect(get().travelPlan?.interrupted).toBe(true);
    expect(activeDayWeather(get()), 'le jour interrompu garde sa météo').toBe('pluie-diluvienne');
    get().fenetreFermer('recitDeVoyage'); // « Faire face » : le combat s'ouvre
    draineCascade(get);
    expect(get().battle!.combatants.every((c) => c.ciel?.temps === 'pluie-diluvienne'), 'l’embuscade lit la météo du jour').toBe(true);

    // Victoire simulée, puis reprise le MÊME jour : les 6 h sont marchées (LDB 51 l.195).
    set({ battle: null, mode: 'exploration', pendingRoundStart: null });
    neutraliseLaRoute();
    get().reprendreLeVoyage();
    expect(get().pendingCascade, 'aucun jour de 0 h : ni météo ni péripétie').toBeNull();
    expect(get().pendingRest?.travelHalt).toBe(true);
    const log = get().travelPlan!.log!;
    expect(log, 'la reprise a clos le jour interrompu au log').toHaveLength(1);
    expect(log[0].weather?.id).toBe('pluie-diluvienne');
    expect(log[0].hours).toBeCloseTo(6, 1);
    expect(expositionDeLaNuit(get).severite, 'la nuit passe sous l’averse du jour, pas sous le ciel clair du départ').toBe('extreme');
  });
});

describe('#5493 — l’embuscade de voyage s’ouvre sous LA météo du lieu, repliée axe par axe', () => {
  it('scène de pluie sous un jour de pluie diluvienne : un seul temps, celui du jour ; la visibilité authorée tient', () => {
    allumerLesEtapes();
    setDesFixes(true);
    setup(map({ km: 60, ...embuscadeDeRoute }), { temps: { id: 'pluie' }, visibilite: { id: 'brouillard' } });
    get().partirEnVoyage('r1', 'pied', { cadence: 'jourParJour' });
    poseMeteo('pluie-diluvienne');
    draineCascade(get, 200, poseEmbuscade);
    get().fenetreFermer('recitDeVoyage');
    draineCascade(get);
    expect(get().battle!.combatants.map((c) => c.ciel?.temps)).toEqual(get().battle!.combatants.map(() => 'pluie-diluvienne'));
    expect(meteoDuLieu(get())).toEqual({ temps: 'pluie-diluvienne', subi: { temps: 'pluie-diluvienne' }, visibiliteM: weatherVisibiliteM('pluie-diluvienne', get().catalogue), visibilite: 'brouillard' });
    expect(modificateursDeVisibiliteDuTir(get, get().battle!.combatants[0], 100).map((m) => m.dr)).toEqual([(lignesDeVisibilite('brouillard', 100, get().catalogue)[0]?.dr ?? 0)]);
  });

  it('Étapes éteintes : le jour n’a pas de temps, l’embuscade se joue sous celui de la scène', () => {
    setup(map({ km: 60, ...embuscadeDeRoute }), { temps: { id: 'pluie' } });
    setDesFixes(true);
    get().partirEnVoyage('r1', 'pied', { cadence: 'jourParJour' });
    draineCascade(get, 200, poseEmbuscade);
    get().fenetreFermer('recitDeVoyage');
    draineCascade(get);
    expect(get().battle!.combatants.map((c) => c.ciel?.temps)).toEqual(get().battle!.combatants.map(() => 'pluie'));
  });
});

describe('#2533 — la reprise clôt le jour interrompu au log, avant toute halte (2026-10-09 01:51)', () => {
  /** Interruption à pied sous l'averse (6 h marchées), victoire simulée : rend le jour interrompu. */
  function jourInterrompu(): unknown {
    allumerLesEtapes();
    setDesFixes(true);
    setup(map({ km: 60, ...embuscadeDeRoute }));
    get().partirEnVoyage('r1', 'pied', { cadence: 'jourParJour' });
    poseMeteo('pluie-diluvienne');
    draineCascade(get, 200, poseEmbuscade);
    const jours = get().travelPlan!.recap!.days;
    const jour = structuredClone(jours[jours.length - 1]);
    get().fenetreFermer('recitDeVoyage');
    draineCascade(get);
    set({ battle: null, mode: 'exploration', pendingRoundStart: null });
    neutraliseLaRoute();
    return jour;
  }

  it('un repos ouvert fait attendre la reprise : le jour interrompu reste au récit, puis entre au log, une fois', () => {
    const jour = jourInterrompu();
    get().offrirLeRepos({ lieu: sceneLieu(get), places: { camp: true } });
    get().reprendreLeVoyage();
    expect(get().refus?.raison).toEqual({ motif: 'mainTenue' });
    expect(get().travelPlan!.log).toBeUndefined();
    expect(get().travelPlan!.recap!.days.slice(-1)).toEqual([jour]);
    get().fenetreFermer('repos');
    get().reprendreLeVoyage();
    expect(get().travelPlan!.log).toEqual([jour]);
    expect(get().travelPlan!.recap).toBeUndefined();
  });
});

describe('#2533 — reprise d’un jour interrompu : le jour interrompu est FINI, une journée NEUVE part', () => {
  afterEach(() => { retablirLaPartie('voyage-allures'); });

  /** Les premières étapes de la journée ouverte, jusqu'à sa première Météo d'Étape comprise. EDOC 048 l.9, EDOC 052 l.5, l.41 */
  const ouvertureDEtape = (): string[] => {
    const genres = (get().pendingCascade?.participants ?? []).map((st) => st.kind);
    return genres.slice(0, genres.indexOf('etape-meteo') + 1);
  };

  /** Embuscade du jour, « Faire face », victoire simulée et route neutralisée. */
  function interromptPuisVainc(): void {
    setDesFixes(true); // « Dés fixés » : le banc pose le dé de l'embuscade
    draineCascade(get, 200, poseEmbuscade);
    expect(get().travelPlan?.interrupted).toBe(true);
    get().fenetreFermer('recitDeVoyage');
    draineCascade(get);
    set({ battle: null, mode: 'exploration', pendingRoundStart: null });
    neutraliseLaRoute();
  }

  /** La nuit passée en scène, puis la route reprise. */
  function dormirPuisReprendre(): void {
    get().offrirLeRepos({ lieu: sceneLieu(get), places: { camp: true } });
    get().fenetreValider('repos');
    draineCascade(get);
    get().reprendreLeVoyage();
  }

  it('transport (diligence), reprise le même jour : ses 6 heures sont faites, la halte clôt le jour : LDB 51 l.195 ; #4827', () => {
    allumerLesEtapes();
    setup(map({ km: 200, modes: ['diligence', 'pied'], ...embuscadeDeRoute }));
    verserEnBourse(get, set, 'h', { gold: 5, silver: 0, brass: 0 });
    get().partirEnVoyage('r1', 'diligence', { classeId: 'exterieur', cadence: 'jourParJour' });
    interromptPuisVainc();
    expect(get().travelDayHours.roule).toBeCloseTo(6, 1);
    const { kmDone } = get().travelPlan!;
    get().reprendreLeVoyage();
    expect(get().pendingRest?.travelHalt).toBe(true);
    expect(get().travelPlan!.kmDone).toBe(kmDone);
  });

  it('transport (diligence), nuit passée en scène puis reprise : le jour interrompu entre au log, la journée neuve a sa météo', () => {
    allumerLesEtapes();
    setup(map({ km: 200, modes: ['diligence', 'pied'], ...embuscadeDeRoute }));
    verserEnBourse(get, set, 'h', { gold: 5, silver: 0, brass: 0 });
    get().partirEnVoyage('r1', 'diligence', { classeId: 'exterieur', cadence: 'jourParJour' });
    interromptPuisVainc();
    const jours = get().travelPlan!.recap!.days;
    const jourInterrompu = jours[jours.length - 1];
    dormirPuisReprendre();
    const log = get().travelPlan!.log!;
    expect(log, 'le jour interrompu est clos, tel quel').toEqual([jourInterrompu]);
    expect(ouvertureDEtape(), 'la journée neuve joue son trajet et passe le seuil de l’Étape suivante : la fin de la précédente, puis sa Météo').toEqual(['suiteDuTrajet', 'etapeFinDEtape', 'etape-meteo']);
  });

  it('à pied, nuit passée en scène puis reprise : une carte = un jour, la journée neuve a sa météo', () => {
    allumerLesEtapes();
    setup(map({ km: 60, ...embuscadeDeRoute }));
    get().partirEnVoyage('r1', 'pied', { cadence: 'jourParJour' });
    interromptPuisVainc();
    dormirPuisReprendre();
    const log = get().travelPlan!.log!;
    expect(log).toHaveLength(1);
    expect(log[0].hours).toBeLessThanOrEqual(6.01);
    expect(ouvertureDEtape(), 'la journée neuve joue son trajet et passe le seuil de l’Étape suivante : la fin de la précédente, puis sa Météo').toEqual(['suiteDuTrajet', 'etapeFinDEtape', 'etape-meteo']);
  });

  it('allure forcée, conducteur joueur : la journée neuve ouvre la Conduite d’attelage à la porte, aucun Test roulé hors porte', () => {
    reglerLaPartie('voyage-allures', true);
    setup(map({ km: 300, modes: ['diligence', 'pied'], ...embuscadeDeRoute }), undefined,
      [hero({ skills: [{ id: 'conduite-d-attelage', advances: 60 }] } as Partial<Combatant>)]);
    verserEnBourse(get, set, 'h', { gold: 500, silver: 0, brass: 0 });
    get().partirEnVoyage('r1', 'diligence', { allure: 'galop', cadence: 'jourParJour' });
    const premierPas = get().pendingCascade!.participants[0].kind;
    interromptPuisVainc();
    const nJournal = get().journal.length;
    dormirPuisReprendre();
    const roulesHorsPorte = get().journal.slice(nJournal).filter((l) => /attelage/i.test(texteRedige(l)));
    expect(roulesHorsPorte.map((e) => texteRedige(e))).toEqual([]);
    expect(get().pendingCascade?.participants[0].kind, 'la journée neuve rouvre le jet du conducteur').toBe(premierPas);
    expect(get().travelPlan!.log).toHaveLength(1);
  });
});

describe('#2533 — Plein air réussi dispense la nuit de son Exposition (EDOC 053 l.15)', () => {
  /** Deux Étapes sur 40 km : le premier jour (24 km) passe le seuil de la seconde, et clôt la première avant la halte, chaque
   *  Météo d'Étape posée sur la pluie diluvienne. EDOC 048 l.9, EDOC 052 l.41 */
  function journeeSousLAverse(issue: number): string[] {
    reglerLaPartie('voyage-attraper-froid', true);
    allumerLesEtapes();
    setDesFixes(true);
    setup(map({ km: 40, etapes: 2, provenances: { etapes: { maison: 'Banc du Plein air.' } } }), undefined, [hero({ travelRole: { activityId: 'plein-air' } })]);
    get().partirEnVoyage('r1', 'pied', { cadence: 'jourParJour' });
    const averse = tableStepDef(`ciel-temps-${currentSeason(get().gameTime)}`)!.rows.find((r) => r.id === 'pluie-diluvienne')!.min;
    const jour: string[] = [];
    draineCascade(get, 200, (step) => { jour.push(step.kind); return step.kind === 'etape-meteo' ? averse : step.table || step.de ? undefined : issue; });
    expect(jour.filter((k) => k === 'etape-meteo'), 'prémisse : le jour ouvre les deux Étapes').toHaveLength(2);
    expect(get().pendingRest?.travelHalt).toBe(true);
    return jour;
  }

  it('réussite : ni Exposition de fin d’Étape, ni Exposition de nuit', () => {
    const jour = journeeSousLAverse(1);
    expect(jour).not.toContain('etapeExposition');
    expect(get().travelPlan!.log![0].pleinAir).toBe(true);
    expect(expositionDeLaNuit(get).severite).toBe('clement');
    expect(reposEnVue(get())!.temps, 'le repos en vue dit le Plein air qui dispense la nuit').toEqual({ severite: 'clement', pleinAir: true, abrite: false });
    expect(etapesDeLaNuit(), 'le camp garde la Difficulté de l’averse (LDB 09 l.552)').toContainEqual(['campement', 'difficile']);
    expect(draineEtapes(get, 60, () => 100).map((e) => e.kind)).not.toContain('exposition-nocturne');
  });

  it('test opposé, échec : les deux Expositions se jouent (LDB 18 l.326, EDOC 052 l.41)', () => {
    const jour = journeeSousLAverse(100);
    expect(jour).toContain('etapeExposition');
    expect(get().travelPlan!.log![0].pleinAir).toBeUndefined();
    expect(expositionDeLaNuit(get).severite).toBe('extreme');
    expect(reposEnVue(get())!.temps, 'le repos en vue dit le temps de chien').toEqual({ severite: 'extreme', pleinAir: false, abrite: false });
    expect(etapesDeLaNuit()).toContainEqual(['campement', 'difficile']);
    expect(draineEtapes(get, 60, () => 100).map((e) => e.kind)).toContain('exposition-nocturne');
  });
});

describe('#2533 (2) — durée RÉELLE du récapitulatif : arrivée moins départ', () => {
  it('2 h 40 de route : 160 minutes, pas « 1 jour »', () => {
    setup(map({ km: 8, speed: { pied: 3 } })); // 8 km à 3 km/h
    get().partirEnVoyage('r1', 'pied');
    expect(get().travelRecap?.status).toBe('arrived');
    expect(get().travelRecap?.dureeMin).toBe(160);
  });

  it('deux jours de route : la durée écoulée, nuit et attente de l’aube comprises', () => {
    setup(map());
    const t0 = get().gameTime;
    get().partirEnVoyage('r1', 'pied');
    get().fenetreValider('repos');
    draineCascade(get);
    expect(get().travelRecap?.status).toBe('arrived');
    expect(get().travelRecap?.dureeMin).toBe(get().gameTime - t0);
    expect(get().travelRecap!.dureeMin!).toBeGreaterThan(24 * 60 - 6 * 60);
  });
});

describe('#2533 (5) — péripéties : le dé de seuil passe par la porte des jets (LDB 51 l.208)', () => {
  /** MUTATION : `survenue: tiree.roll >= seuil` dans l'applier du dé du jour (`noyau/rencontresDeVoyage.ts`) — rouge au dé 9. */
  it.each([3, 9])('jour sans événement (dé %i, seuil 8) : la rangée montre le dé POSÉ et « aucune péripétie », le récap désigne l’enjeu du jour', (de) => {
    setDesFixes(true);
    setup(map({ perilDie: 8 }));
    get().partirEnVoyage('r1', 'pied', { cadence: 'jourParJour' });
    const seuil = get().pendingCascade!.participants.find((s) => s.kind === 'rencontreDeVoyageDuJour')!;
    expect(seuil.worldOwner).toBe(true);
    expect(tableSpec(seuil.table!), 'le dé de seuil est la cadence du modèle du groupe (`ModeleDeProgression.voyage`)').toEqual(deDeLaTableTiree(MODELES_DE_PROGRESSION['4e'].voyage.cadence));
    expect(seuil.table!.result, 'le socle ne tire pas à la place du siège qui possède le monde').toBeUndefined();
    get().jetImposerLeResultat('cascadeTirage', de, seuil.id);
    const tire = get().pendingCascade!.participants.find((s) => s.id === seuil.id)!.table!.result!;
    expect(tire.roll).toBe(de);
    expect(tire.lines).toEqual([t('tf.sansRencontre')]);
    draineCascade(get);
    expect(get().pendingRest?.travelHalt).toBe(true);
    const duJour = get().travelPlan!.log![0].lines.map((l) => l.entree).filter((e) => e.sorte === 'donnee' && e.cible.category === 'stakes');
    expect(duJour).toEqual([entreeDeDonnee({ category: 'stakes', id: 'route-peripetie' }, { nature: 'rencontreDuJour', survenue: false })]);
    expect(redigerLEntree(duJour[0]!)).toBe(t('tf.sansRencontre'));
  });

  it('dé posé sur le seuil : la table des péripéties s’insère, son dé passe aussi par la porte', () => {
    setDesFixes(true);
    setup(map({ perilDie: 8 }));
    poserLaPeripetie(rangeeDeFixture('peripetie-narrative'));
    get().partirEnVoyage('r1', 'pied', { cadence: 'jourParJour' });
    const seuil = get().pendingCascade!.participants.find((s) => s.kind === 'rencontreDeVoyageDuJour')!;
    get().jetImposerLeResultat('cascadeTirage', 8, seuil.id);
    get().jetValider('cascade');
    const table = get().pendingCascade!.participants.find((s) => s.kind === 'rencontreDeVoyage')!;
    expect(table, 'le seuil atteint insère la table des péripéties').toBeTruthy();
    expect(table.worldOwner, 'aucun acteur ne la porte : le sentinel la route au siège').toBe(true);
    expect(table.table!.result).toBeUndefined();
    get().jetImposerLeResultat('cascadeTirage', 1, table.id);
    expect(get().pendingCascade!.participants.find((s) => s.id === table.id)!.table!.result!.id).toBe('peripetie-narrative');
    draineCascade(get);
    expect(get().journal.map(donneeDe), 'la rangée tirée, désignée au journal').toContainEqual({ category: 'effectTableRows', id: 'peripetie-narrative' });
  });
});
