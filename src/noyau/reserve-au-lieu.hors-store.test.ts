/**
 * Le logement de la réserve (MyEdO/game#5302, MyEdO/game#5474) : un membre de la réserve logé à un établissement de la
 * carte de l'état y vit le temps qui passe comme le groupe engagé à sa scène : il mange la pitance de l'établissement,
 * il y est veillé par les veilleurs de la scène de l'établissement (`PlaceService.scene`) et par qui y loge depuis le
 * début du jour, et il dort sous son toit ; le repos et sa qualité se lisent sur l'établissement, dans la carte de l'état
 * sauvée avec la partie ; le verbe refuse un logement qu'il ne saurait servir, et la sauvegarde garde le logement.
 */
import { fixtureText } from '../i18n/fixtureText';
import { elanFixe } from '../engine/elan.testkit';
import { describe, expect, it } from 'vitest';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { opPoseeDe } from '../engine/journal.testkit';
import { attacherLaMutation } from '../engine/items/usure';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { isRation } from '../engine/items/inventaire';
import { contractDisease } from '../engine/disease';
import { enJours } from '../engine/maladie.testkit';
import { aubeApresNuits, dawnMinute, dayIndex, MINUTES_PER_DAY } from '../engine/clock';
import { deDeLaPartie, deSelonLaPlage, desEnSuite } from '../engine/dice.testkit';
import { blessuresDeBase, blessuresSurLeProfil } from '../engine/combattantDeTest.testkit';
import type { Combatant } from '../engine/types';
import { ENTREES_DU_BANC, capterLesEntrees, catalogueDuBanc, catalogueDuJeu5e, ouvrirLeBanc, type Banc, rationsRecues } from './banc.testkit';
import { entreeDeFait, faitDePossession, objetPossede } from '../engine/faits';
import { draineCascade, draineEtapes, exposesAuRisque, risquesDeContagion, jeteursDe } from './cascade.testkit';
import { arena } from './mapSpec';
import { registerScene, resetSceneRegistry } from './monde/registreDesScenes';
import type { Scene, SceneEntity } from './monde/scene';
import { avecLaCompagnie, avecLaPosition, membreParId, placeDuHeros, reserveDuGroupe, reserveDuHeros } from './compagnies';
import { bourseOf, withBourseMoney } from '../engine/bourse';
import { toBrass } from '../engine/money';
import { premierTour } from './tourDeCampagne/reglage';
import type { ProfilDeCompagnie } from './profilsDeCompagnie';
import type { IdDeCompagnie } from './designations';
import { hasCondition } from '../engine/conditions';
import { applyOps } from '../engine/ops';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { chargerLaSave, lireSave, snapshotSave } from './persistance/save';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { installerLeReserviste, noteDuJour, refusDesSejoursDus, serviceDuLieu } from './lieuDeLaReserve';
import { niveauDe } from './developpement';
import { refusDOuvrirLeFlow, runFlow } from './effets/effets';
import { surfaceTientLaMain } from './modalArbiter';
import { creerPartie } from './partie';
import type { Jeu } from './etat';
import { DESIGNATIONS } from './designations';
import type { MapPlace, CouchageDAuberge, PlaceService, ReposDAuberge, WorldMap } from './worldMap';
import { makeRNG } from '../engine/dice';
import { poserBattleRng, seedBattleRng } from './battleRng';
import { findMutationById } from '../data';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { idDeFixtureSousCatalogue, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { cleDuNoeud, type RefDeLieu } from '../data/schemas/grammaire/lieu';
import { etablissementDeTest, lieuDeTest } from '../engine/lieuDeTest.testkit';
import { faitsDe } from '../engine/faits';
import { runDailyUpkeep } from './upkeep';
import { coutDUnJour, effetsApresLaSemaine, pointsPerdus } from '../engine/trainDeVie';
import { carriereAuStatut } from './carriereAuStatut.testkit';
import type { ContagionSpec } from './contagion';
import type { RaisonDuRefus } from '../engine/journal';
import { ciblesAuxDes } from '../engine/mutationsDeTest.testkit';

const SOURCE = { book: 'livre-de-base', page: 302 };
const GUERISON = [{ id: 'guerison', advances: 10, characteristic: 'intelligence' as const }];

/** Les sortes d'établissement de la suite : un hébergement, et une échoppe qui ne loge personne. */
const HEBERGEMENT = 'hebergement-de-test';
const ECHOPPE = 'echoppe-de-test';
const CASERNE = 'caserne-de-test';
/** Un hébergement dont le niveau 1 sert une grande chambre. */
const HEBERGEMENT_A_NIVEAUX = 'hebergement-a-niveaux-de-test';
/** Une maladie de fixture sans incubation dont le Test quotidien de Résistance, à la Difficulté `difficulty`, est sans
 *  conséquence. */
function maladieATestQuotidien(id: string, difficulty: 'difficile' | 'tresDifficile'): NonNullable<LivreDeTest['maladies.json']>[number] {
  return {
    id, type: 'maladies', label: id, contractDifficulty: 'intermediaire',
    incubation: { dice: { n: 0, sides: 0 }, unite: 'hours' }, duration: { dice: { n: 1, sides: 10 }, unite: 'days' },
    symptoms: [{ symptom: 'fievre' }],
    dailyTest: {
      symptom: 'fievre',
      test: { kind: 'test', test: { skill: { id: 'resistance' }, difficulty }, reussite: { kind: 'sequence', etapes: [] }, echec: { kind: 'sequence', etapes: [] } },
    },
    source: SOURCE,
  };
}
const catalogueDuLieu = (composition?: Parameters<typeof catalogueAvec>[1]) => catalogueAvec({
  'lieux-services.json': [
    { id: HEBERGEMENT, type: 'lieux-services', label: 'Hébergement de test', hebergement: true },
    {
      id: HEBERGEMENT_A_NIVEAUX, type: 'lieux-services', label: 'Hébergement à niveaux de test', hebergement: true,
      niveaux: [{ price: { montant: { brass: 0 }, payeur: 'groupe' }, apporte: { rest: { qualiteDuRepos: 'grande' } }, source: SOURCE }],
    },
    { id: ECHOPPE, type: 'lieux-services', label: 'Échoppe de test' },
    { id: CASERNE, type: 'lieux-services', label: 'Caserne de test', nourritLesSiens: true },
  ],
  'maladies.json': [maladieATestQuotidien('maladie-difficile-de-test', 'difficile'), maladieATestQuotidien('maladie-tres-difficile-de-test', 'tresDifficile')],
}, composition);
const CATALOGUE = catalogueDuLieu();
const ENTREES = { ...ENTREES_DU_BANC, catalogue: CATALOGUE };
const sorte = (id: string) => ({ id: idDeFixtureSousCatalogue('serviceDeLieu', id, undefined, CATALOGUE) });

/** Un héros à 40 d'Endurance (Bonus 4) et trois rations au sac. */
const hero = (id: string, p: Partial<Combatant> = {}): Combatant =>
  (blessuresSurLeProfil({
    id, label: id, camp: 'groupe',
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 40, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 35, sociabilite: 30 },
    wounds: blessuresDeBase(12), advantage: elanFixe(0), conditions: [], skills: [], talents: [],
    weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    items: ['r1', 'r2', 'r3'].map((uid) => ({ ...itemFromTrappingById('ration', idsDeTest)!, uid, enc: 0 })),
    ...p,
  }) as Combatant);

const malade = (id: string, p: Partial<Combatant> = {}) => hero(id, { diseases: [contractDisease('infection-mineure', { incubation: 'instant', duration: enJours(6) })!], ...p });
/** Un blessé dont le Test de récupération réussit : la nuit au logis ne lui rend rien d'autre. LDB 18 l.294 */
const blesse = (id: string) => hero(id, { wounds: blessuresDeBase(12, 3), skills: [{ id: 'resistance', advances: 60, characteristic: 'endurance' }] });
const rations = (h: Combatant) => (h.items ?? []).filter((i) => isRation(i)).length;

/** Une sœur de la scène à Guérison, qui veille les malades. */
const SOEUR: SceneEntity = {
  kind: 'personnage', id: 'soeur', pos: { x: 8, y: 5 }, veilleLesMalades: true,
  statblock: { type: 'statblock', label: 'Sœur', char: { intelligence: 40 }, skills: [{ id: 'guerison', value: 55 }] },
};

/** Une scène construite par la suite, enregistrée au registre, où se tiennent les entités `entites`. */
function sceneDeTest(id: string, entites: SceneEntity[] = []): Scene {
  const base = arena({ id, label: id });
  return registerScene({ ...base, entities: [...base.entities, ...entites] });
}

const couchage = (id: 'commune' | 'chambre' | 'repas', brass = 0, risque?: CouchageDAuberge['risque']) =>
  ({ id, price: { brass }, ...(risque ? { risque } : {}), source: SOURCE });

/** Le lieu de la carte de la suite, et la place où il mène. */
const LIEU = lieuDeTest('lieu-de-test');
const AUTRE_LIEU = lieuDeTest('autre-lieu');
/** Le logement à l'établissement `id` du lieu de la suite. */
const a = (id: string, lieu = LIEU): Required<RefDeLieu> => ({ lieu, etablissement: etablissementDeTest(id) });

/** Un établissement `id`, nommé par son id, de sorte `kind`, au repos `rest`, dont la scène est `scene`. */
function etablissement(id: string, rest?: ReposDAuberge, scene?: string, kind = HEBERGEMENT): PlaceService {
  return { id: etablissementDeTest(id), kind: sorte(kind), label: id, ...(rest ? { rest } : {}), ...(scene ? { scene: { id: scene } } : {}) };
}

const placeDeTest = (id: MapPlace['id'], services: PlaceService[]): MapPlace =>
  ({ id, label: id, pos: { x: 50, y: 50 }, scene: { id: `place-${id}` }, services });

/** Les établissements de la suite : le relais (chambre et repas offerts, la sœur veille à sa scène), la chambre, le
 *  village (repas sans couchage), le logis (salle commune), l'auberge payante, l'asile (salle commune à risque), l'échoppe. */
const RELAIS = etablissement('relais', { qualiteDuRepos: 'normale', couchages: [couchage('chambre'), couchage('repas')] }, 'scene-du-relais');
const ETABLISSEMENTS: PlaceService[] = [
  RELAIS,
  etablissement('chambre', { couchages: [couchage('chambre')] }),
  etablissement('village', { couchages: [couchage('repas')] }),
  etablissement('logis', { couchages: [couchage('commune')] }, 'scene-du-logis'),
  etablissement('annexe', { couchages: [couchage('commune')] }),
  etablissement('auberge-payante', { couchages: [couchage('repas', 2)] }),
  etablissement('echoppe', undefined, undefined, ECHOPPE),
];

/** La carte de la suite : son lieu et ses établissements, et un autre lieu sans établissement. */
const carteDeTest = (services: PlaceService[] = ETABLISSEMENTS): WorldMap => ({
  id: 'carte-de-test', label: 'Carte de test', routes: [], places: [placeDeTest(LIEU, services), placeDeTest(AUTRE_LIEU, [])],
});

/** La scène du relais, où veille la sœur. */
const sceneDuRelais = () => sceneDeTest('scene-du-relais', [SOEUR]);

/** Un banc d'un jeu qui tient une réserve, sur la carte `carte`, dont le groupe engagé est `party`, la compagnie du
 *  groupe tenant en réserve `reserve`, à la minute 0. */
function bancALaReserve(party: Combatant[], reserve: Combatant[], carte = carteDeTest()): Banc {
  const banc = ouvrirLeBanc({ catalogue: CATALOGUE });
  const [c] = banc.getState().compagnies;
  banc.setState({
    party, gameTime: 0, lastUpkeepDay: 0, derniereAubeDeLaReserve: -1, pendingCascade: null, worldMap: carte,
    compagnies: [{ ...c, reserve: reserve.map((heros) => ({ heros, lieu: null })) }],
  });
  return banc;
}

/** Recharge la sauvegarde du banc sur le banc, sous le catalogue de la suite. */
function recharger(banc: Banc): void {
  chargerSurLeBanc(banc, sauverLeBanc(banc));
  banc.recomposer(CATALOGUE);
}

function partieAvecUnCandidat(reserve: Combatant[], candidat: Combatant) {
  const banc = bancALaReserve([hero('temoin')], reserve);
  banc.getState().creerLaCompagnie('Candidats');
  const [groupe, candidats] = banc.getState().compagnies;
  banc.setState({ compagnies: [groupe, { ...candidats, reserve: [{ heros: candidat, lieu: null }] }] });
  return creerPartie(banc.getState(), { ...ENTREES, cadence: 'manuel' });
}

const membre = (banc: Banc, id: string) => reserveDuGroupe(banc.getState()).find((m) => m.heros.id === id)!;
const dureeDe = (h: Combatant) => h.diseases![0].minutesLeft;
const extenue = (h: Combatant) => (h.conditions ?? []).find((c) => c.id === 'extenue')?.value ?? 0;
/** Le refus du dernier geste, dit à l’écran (`refuserGeste`). */
const dernier = (banc: Banc) => banc.getState().refus?.raison;
const qualiteServie = (s: Jeu, id: string) => {
  const m = reserveDuHeros(s, id)!.membre;
  return serviceDuLieu(m.heros, m.lieu!.noeud, { ...s, catalogue: CATALOGUE }).nuit.quality;
};

describe('le logement de la réserve', () => {
  it('trois membres au relais : le premier mange le repas offert, le malade est veillé par la sœur de la scène du relais, le blessé récupère la nuit ; le témoin engagé suit le même entretien qu’en l’absence de réserve', () => {
    sceneDuRelais();
    const banc = bancALaReserve([hero('temoin')], [hero('mangeur'), malade('malade'), blesse('blesse')]);
    for (const id of ['mangeur', 'malade', 'blesse']) banc.getState().installerLeMembre(id, a('relais'));

    banc.getState().avancerLeTemps(MINUTES_PER_DAY);
    const recuperation = banc.getState().pendingCascade?.participants.find((s) => s.kind === 'recuperation');
    expect(recuperation?.actorId, 'le Test du membre est une étape de la cascade, pas un jet d’office').toBe('blesse');
    draineCascade(banc.getState);

    const mangeur = membre(banc, 'mangeur').heros;
    expect(rations(mangeur)).toBe(3);
    expect(mangeur.hunger?.days ?? 0).toBe(0);
    expect(dureeDe(membre(banc, 'malade').heros)).toBe(4 * MINUTES_PER_DAY);
    expect(membre(banc, 'blesse').heros.wounds.current).toBeGreaterThanOrEqual(3 + 4);
    banc.getState().avancerLeTemps(MINUTES_PER_DAY);
    draineCascade(banc.getState);
    expect(rations(membre(banc, 'mangeur').heros)).toBe(3);
    expect(dureeDe(membre(banc, 'malade').heros)).toBe(2 * MINUTES_PER_DAY);

    const temoin = structuredClone(banc.getState().party[0]);
    const controle = bancALaReserve([hero('temoin')], []);
    for (let jour = 0; jour < 2; jour++) {
      controle.getState().avancerLeTemps(MINUTES_PER_DAY);
      draineCascade(controle.getState);
    }
    expect(rations(temoin)).toBe(1);
    expect(temoin).toEqual(controle.getState().party[0]);
  });

  it('le registre des scènes vidé, le membre mange et dort encore : le repos se lit sur l’établissement de la carte de l’état', () => {
    const banc = bancALaReserve([hero('temoin')], [hero('mangeur'), blesse('blesse')]);
    for (const id of ['mangeur', 'blesse']) banc.getState().installerLeMembre(id, a('relais'));
    resetSceneRegistry();
    banc.getState().avancerLeTemps(MINUTES_PER_DAY);
    expect(banc.getState().pendingCascade?.participants.find((s) => s.kind === 'recuperation')?.actorId).toBe('blesse');
    draineCascade(banc.getState);
    expect(rations(membre(banc, 'mangeur').heros)).toBe(3);
    expect(membre(banc, 'blesse').heros.wounds.current).toBeGreaterThan(3);
  });

  it('rechargé, le malade logé au relais est de nouveau veillé par la sœur de la scène de l’établissement', () => {
    sceneDuRelais();
    const banc = bancALaReserve([hero('temoin')], [malade('malade')]);
    banc.getState().installerLeMembre('malade', a('relais'));
    recharger(banc);
    expect(membre(banc, 'malade').lieu?.noeud).toEqual(a('relais'));
    banc.getState().avancerLeTemps(MINUTES_PER_DAY);
    draineCascade(banc.getState);
    expect(dureeDe(membre(banc, 'malade').heros)).toBe(4 * MINUTES_PER_DAY);
  });

  it('la qualité servie est celle de l’établissement de la carte de l’état', () => {
    const carte = carteDeTest([
      etablissement('masure', { qualiteDuRepos: 'pietre', couchages: [couchage('commune'), couchage('repas')] }),
      etablissement('palais', { qualiteDuRepos: 'grande', couchages: [couchage('commune'), couchage('repas')] }),
    ]);
    const banc = bancALaReserve([hero('temoin')], [hero('pauvre'), hero('riche')], carte);
    banc.getState().installerLeMembre('pauvre', a('masure'));
    banc.getState().installerLeMembre('riche', a('palais'));
    expect(qualiteServie(banc.getState(), 'pauvre')).toBe('pietre');
    expect(qualiteServie(banc.getState(), 'riche')).toBe('grande');
  });

  it('une installation avant minuit ouvre le Test à l’aube, même après sauvegarde et reprise', () => {
    const banc = bancALaReserve([hero('temoin')], [blesse('blesse')]);
    const arrivee = MINUTES_PER_DAY - 1;
    banc.getState().avancerLeTemps(arrivee);
    banc.getState().installerLeMembre('blesse', a('relais'));

    banc.getState().avancerLeTemps(1);
    expect(banc.getState().pendingCascade?.participants.some((s) => s.kind === 'recuperation') ?? false).toBe(false);
    expect(membre(banc, 'blesse').heros.wounds.current).toBe(3);
    draineCascade(banc.getState);
    recharger(banc);

    const aube = aubeApresNuits(arrivee, 1);
    banc.getState().avancerLeTemps(aube - MINUTES_PER_DAY);
    expect(banc.getState().pendingCascade?.participants.find((s) => s.kind === 'recuperation')?.actorId).toBe('blesse');
    draineCascade(banc.getState);
    recharger(banc);
    banc.getState().avancerLeTemps(1);
    expect(banc.getState().pendingCascade?.participants.some((s) => s.kind === 'recuperation') ?? false).toBe(false);
  });

  it('rattrape les aubes d’une avance différée puis reprend sans rejouer la nuit', () => {
    const banc = bancALaReserve([hero('temoin')], [blesse('blesse')]);
    const arrivee = MINUTES_PER_DAY - 1;
    banc.getState().avancerLeTemps(arrivee);
    banc.getState().installerLeMembre('blesse', a('relais'));
    banc.getState().avancerLeTemps(1);
    draineCascade(banc.getState);

    const secondeAube = aubeApresNuits(arrivee, 2);
    banc.getState().avancerLHorloge(secondeAube - MINUTES_PER_DAY);
    banc.getState().avancerLeTemps(1);
    const nuits = banc.getState().pendingCascade?.participants.filter((s) => s.kind === 'recuperation') ?? [];
    expect(nuits.map((nuit) => nuit.meta?.day)).toEqual([dayIndex(secondeAube) - 1, dayIndex(secondeAube)]);
    draineCascade(banc.getState);

    banc.getState().avancerLeTemps(1);
    expect(banc.getState().pendingCascade?.participants.some((s) => s.kind === 'recuperation') ?? false).toBe(false);
  });

  it('le logement dû survit à une réaffectation publique à l’aube et à la sauvegarde : le séjour garde son établissement', () => {
    const banc = bancALaReserve([hero('temoin')], [blesse('blesse')]);
    banc.getState().avancerLeTemps(dawnMinute());
    banc.getState().installerLeMembre('blesse', a('chambre'));
    banc.getState().avancerLHorloge(MINUTES_PER_DAY);

    const partie = creerPartie(banc.getState(), ENTREES);
    const minute = partie.etat().gameTime;
    let sauvegarde: string;
    try {
      expect(partie.envoyer({ type: 'installerLeMembre', args: ['blesse', a('village')] }).issue).toBe('appliquee');
      const [membreArrive] = reserveDuGroupe(partie.etat());
      expect(membreArrive.lieu?.noeud).toEqual(a('village'));
      expect(membreArrive.sejoursPasses?.map((s) => [cleDuNoeud(s.noeud), s.jusqua])).toEqual([[cleDuNoeud(a('chambre')), minute]]);
      expect(partie.etat().gameTime).toBe(minute);
      expect(partie.etat().lastUpkeepDay).toBe(dayIndex(minute) - 1);
      expect(rations(partie.etat().party[0])).toBe(3);
      sauvegarde = JSON.stringify(snapshotSave(partie.etat(), '2026-11-30T00:00:00Z'));
    } finally {
      partie.fermer();
    }

    const lue = lireSave(sauvegarde, null, CATALOGUE);
    if (typeof lue === 'string') throw new Error(lue);
    const { etat, graine } = chargerLaSave(lue, CATALOGUE);
    const reprise = creerPartie(etat, { ...ENTREES, graine });
    try {
      reprise.envoyer({ type: 'laisserPasserLeTemps', args: [1] });
      const soigner = reprise.etat().pendingCascade?.participants.find((step) => step.kind === 'recuperation');
      expect(soigner?.actorId).toBe('blesse');
      draineCascade(reprise.etat, 200, () => 1);

      const [membreArrive] = reserveDuGroupe(reprise.etat());
      expect(membreArrive.lieu?.noeud).toEqual(a('village'));
      expect(membreArrive.sejoursPasses).toBeUndefined();
      expect(rations(membreArrive.heros)).toBe(2);
      expect(membreArrive.heros.wounds.current).toBeGreaterThan(3);
      expect(rations(reprise.etat().party[0])).toBe(2);

      reprise.envoyer({ type: 'laisserPasserLeTemps', args: [1] });
      expect(reprise.etat().gameTime).toBe(minute + 2);
      expect(reprise.etat().pendingCascade?.participants.some((step) => step.kind === 'recuperation') ?? false).toBe(false);
      expect(rations(reserveDuGroupe(reprise.etat())[0].heros)).toBe(2);
      expect(rations(reprise.etat().party[0])).toBe(2);
    } finally {
      reprise.fermer();
    }
  });

  it('au village, le repas offert sans couchage : le membre mange, mais ne dort pas et ne récupère pas', () => {
    const banc = bancALaReserve([hero('temoin')], [blesse('blesse')]);
    banc.getState().installerLeMembre('blesse', a('village'));
    expect(membre(banc, 'blesse').lieu?.noeud).toEqual(a('village'));

    banc.getState().avancerLeTemps(MINUTES_PER_DAY);
    draineCascade(banc.getState);

    const h = membre(banc, 'blesse').heros;
    expect(rations(h)).toBe(3);
    expect(h.wounds.current).toBe(3);
  });

  it('sans logement, le membre d’une compagnie hors carte vit le jour de son sac : il mange une ration, n’est veillé par personne et ne dort pas', () => {
    sceneDuRelais();
    const banc = bancALaReserve([hero('temoin')], [malade('malade', { wounds: blessuresDeBase(12, 3) })]);
    banc.getState().installerLeMembre('malade', a('relais'));
    banc.getState().installerLeMembre('malade');
    expect(membre(banc, 'malade').lieu).toBeNull();

    banc.getState().avancerLeTemps(MINUTES_PER_DAY);
    draineCascade(banc.getState);

    const h = membre(banc, 'malade').heros;
    expect(rations(h)).toBe(2);
    expect(dureeDe(h)).toBe(5 * MINUTES_PER_DAY);
    expect(h.wounds.current).toBe(3);
  });

  it('le membre de la réserve qui vit le jour de son sac dit la ration qu’il y prend, sous la Faim et la Soif', () => {
    const banc = bancALaReserve([hero('temoin')], [hero('mangeur')]);
    const vivre = objetPossede(membre(banc, 'mangeur').heros.items![0]);
    const journal = capterLesEntrees(banc);
    banc.getState().avancerLeTemps(MINUTES_PER_DAY);
    draineCascade(banc.getState);
    const mangeur = membre(banc, 'mangeur').heros;
    expect(journal.filter((e) => e.sorte === 'fait' && e.fait.genre === 'possession' && e.fait.cible === 'mangeur')).toEqual([
      entreeDeFait(mangeur, faitDePossession(mangeur, vivre, -1), { entite: { kind: 'regle', id: 'faim-et-soif' } }),
    ]);
  });

  it('un membre à Guérison logé au même établissement depuis le début du jour veille le malade ; installé en cours de jour, ou à un autre établissement du même lieu, il ne compte pas (LDB 09 l.265)', () => {
    const banc = bancALaReserve([hero('temoin')], [malade('malade'), hero('soignant', { skills: GUERISON })]);
    banc.getState().installerLeMembre('malade', a('logis'));
    banc.getState().installerLeMembre('soignant', a('logis'));
    banc.getState().avancerLeTemps(MINUTES_PER_DAY);
    draineCascade(banc.getState);
    expect(dureeDe(membre(banc, 'malade').heros)).toBe(4 * MINUTES_PER_DAY);

    const tard = bancALaReserve([hero('temoin')], [malade('malade'), hero('soignant', { skills: GUERISON })]);
    tard.getState().installerLeMembre('malade', a('logis'));
    tard.getState().avancerLHorloge(60);
    tard.getState().installerLeMembre('soignant', a('logis'));
    tard.getState().avancerLeTemps(MINUTES_PER_DAY - 60);
    draineCascade(tard.getState);
    expect(dureeDe(membre(tard, 'malade').heros)).toBe(5 * MINUTES_PER_DAY);

    const ailleurs = bancALaReserve([hero('temoin')], [malade('malade'), hero('soignant', { skills: GUERISON })]);
    ailleurs.getState().installerLeMembre('malade', a('logis'));
    ailleurs.getState().installerLeMembre('soignant', a('annexe'));
    ailleurs.getState().avancerLeTemps(MINUTES_PER_DAY);
    draineCascade(ailleurs.getState);
    expect(dureeDe(membre(ailleurs, 'malade').heros)).toBe(5 * MINUTES_PER_DAY);
  });

  it('le candidat à Guérison ne veille pas le malade d’une autre compagnie au même établissement (LDB 09 l.265)', () => {
    const partie = partieAvecUnCandidat([malade('patient')], hero('candidat', { skills: GUERISON }));
    try {
      expect(partie.installerLeReserviste('patient', a('logis')).refus).toBeUndefined();
      expect(partie.installerLeReserviste('candidat', a('logis')).refus).toBeUndefined();
      partie.envoyer({ type: 'laisserPasserLeTemps', args: [MINUTES_PER_DAY] });
      draineCascade(partie.etat);
      expect(dureeDe(reserveDuHeros(partie.etat(), 'patient')!.membre.heros)).toBe(5 * MINUTES_PER_DAY);
    } finally { partie.fermer(); }
  });

  it('à l’aube, le candidat hors du groupe roule sa récupération d’office à son instant, et le membre joue sa bande seul (LDB 18 l.294)', () => {
    const partie = partieAvecUnCandidat([blesse('membre')], blesse('candidat'));
    try {
      expect(partie.installerLeReserviste('membre', a('logis')).refus).toBeUndefined();
      expect(partie.installerLeReserviste('candidat', a('logis')).refus).toBeUndefined();
      const rng = makeRNG(snapshotSave(partie.etat(), 'test').tirage);
      rng.int(1, 100);
      partie.envoyer({ type: 'laisserPasserLeTemps', args: [aubeApresNuits(0, 1)] });

      const active = () => {
        const cascade = partie.etat().pendingCascade;
        return cascade?.participants[cascade.cursor];
      };
      expect(snapshotSave(partie.etat(), 'test').tirage, 'le seul dé tiré est celui du candidat').toBe(rng.graine());
      expect(reserveDuHeros(partie.etat(), 'candidat')!.membre.heros.wounds.current, 'récupéré avant la bande du membre').toBeGreaterThan(3);
      expect(active()?.kind).toBe('recuperation');
      expect(active()?.participants?.map(({ id, interactive, result }) => [id, interactive, result])).toEqual([['membre', true, null]]);

      partie.envoyer({ type: 'jetLancer', args: ['cascadeEnBande', 'membre'] });
      partie.envoyer({ type: 'jetValider', args: ['cascade'] });

      expect(active()?.kind).not.toBe('recuperation');
      expect(reserveDuHeros(partie.etat(), 'membre')!.membre.heros.wounds.current).toBeGreaterThan(3);
    } finally { partie.fermer(); }
  });

  it('un membre à Guérison logé à l’établissement dont le groupe tient la scène depuis le début du jour veille le malade engagé (LDB 09 l.265)', () => {
    const scene = sceneDeTest('scene-du-logis');
    const banc = bancALaReserve([malade('malade')], [hero('soignant', { skills: GUERISON })]);
    banc.setState({ scene, enSceneDepuis: 0 });
    banc.getState().installerLeMembre('soignant', a('logis'));
    banc.getState().avancerLeTemps(MINUTES_PER_DAY);
    draineCascade(banc.getState);
    expect(dureeDe(banc.getState().party[0])).toBe(4 * MINUTES_PER_DAY);
  });

  it('une réaffectation à minuit conserve la veille due par le séjour de la journée close', () => {
    const scene = sceneDeTest('scene-du-logis');
    const banc = bancALaReserve([malade('temoin')], [malade('patient'), hero('soignant', { skills: GUERISON })]);
    banc.setState({ scene, enSceneDepuis: 0 });
    banc.getState().installerLeMembre('patient', a('logis'));
    banc.getState().installerLeMembre('soignant', a('logis'));
    banc.getState().avancerLHorloge(MINUTES_PER_DAY);
    banc.getState().installerLeMembre('patient');
    banc.getState().installerLeMembre('soignant');

    banc.getState().avancerLeTemps(1);
    draineCascade(banc.getState);
    expect(dureeDe(membre(banc, 'patient').heros)).toBe(4 * MINUTES_PER_DAY - 1);
    expect(dureeDe(banc.getState().party[0])).toBe(4 * MINUTES_PER_DAY - 1);
  });

  it('le verbe refuse un héros hors de la réserve et un nœud que la carte de l’état ne porte pas', () => {
    const banc = bancALaReserve([hero('temoin')], [hero('membre')]);
    const refus: [string, RefDeLieu, RaisonDuRefus][] = [
      ['temoin', a('auberge-payante'), { motif: 'horsDeLaReserve' }],
      ['membre', a('nulle-part'), { motif: 'lieuInconnu', id: 'nulle-part' }],
      ['membre', { lieu: lieuDeTest('ailleurs') }, { motif: 'lieuInconnu', id: 'ailleurs' }],
    ];
    for (const [id, logement, raison] of refus) {
      const avant = banc.getState().compagnies;
      banc.getState().installerLeMembre(id, logement);
      expect(dernier(banc)).toEqual(raison);
      expect(banc.getState().compagnies).toBe(avant);
    }
  });

  it('logé à un établissement qui ne loge personne, ou à un lieu sans établissement, le membre s’y tient et vit le jour de son sac', () => {
    const banc = bancALaReserve([hero('temoin')], [blesse('client'), blesse('passant')]);
    banc.getState().installerLeMembre('client', a('echoppe'));
    banc.getState().installerLeMembre('passant', { lieu: AUTRE_LIEU });
    expect(membre(banc, 'client').lieu?.noeud).toEqual(a('echoppe'));
    expect(membre(banc, 'passant').lieu?.noeud).toEqual({ lieu: AUTRE_LIEU });
    banc.getState().avancerLeTemps(MINUTES_PER_DAY);
    draineCascade(banc.getState);
    for (const id of ['client', 'passant']) {
      expect(rations(membre(banc, id).heros)).toBe(2);
      expect(membre(banc, id).heros.wounds.current).toBe(3);
    }
  });

  it('la sauvegarde garde le logement du membre : rechargé, il y mange et y dort encore', () => {
    const banc = bancALaReserve([hero('temoin')], [hero('mangeur')]);
    banc.getState().installerLeMembre('mangeur', a('relais'));
    const lue = lireSave(JSON.stringify(snapshotSave(banc.getState(), '2026-11-29T00:00:00Z')), null, CATALOGUE);
    if (typeof lue === 'string') throw new Error(lue);
    const { etat } = chargerLaSave(lue, CATALOGUE);
    expect(placeDuHeros(etat, 'mangeur')?.ou).toBe('reserve');
    const m = reserveDuGroupe(etat).find((r) => r.heros.id === 'mangeur')!;
    expect(m.lieu).toEqual(membre(banc, 'mangeur').lieu);
    const service = serviceDuLieu(m.heros, m.lieu!.noeud, { ...etat, catalogue: CATALOGUE });
    expect(service.pitance).toBe('repas');
    expect(service.couchage).not.toBeNull();
  });

  it('la save refuse un logement qu’aucun nœud de sa carte ne porte, une arrivée qui n’est pas un nombre, et un repos d’établissement invalide', () => {
    const banc = bancALaReserve([hero('temoin')], [hero('mangeur')]);
    banc.getState().installerLeMembre('mangeur', a('relais'));
    const snap = snapshotSave(banc.getState(), '2026-11-29T00:00:00Z');
    const lire = (ecrire: (s: typeof snap) => void) => {
      const s = structuredClone(snap);
      ecrire(s);
      return lireSave(JSON.stringify(s), null, CATALOGUE);
    };
    const avecLieu = (lieu: unknown) => lire((s) => { (s.data.compagnies![0].reserve[0] as { lieu: unknown }).lieu = lieu; });
    const { noeud, depuis } = membre(banc, 'mangeur').lieu!;
    expect(typeof avecLieu({ noeud, depuis })).toBe('object');
    expect(avecLieu({ depuis })).toBe('sceneInvalide');
    expect(avecLieu({ noeud, depuis: 'hier' })).toBe('sceneInvalide');
    expect(avecLieu({ noeud: a('nulle-part'), depuis })).toBe('sceneInvalide');
    expect(avecLieu({ noeud: { lieu: 'ailleurs' }, depuis })).toBe('sceneInvalide');
    expect(lire((s) => { (s.data.worldMap!.places[0].services![0] as { rest: unknown }).rest = { qualiteDuRepos: 'BOGUS', couchages: 42 }; })).toBe('sceneInvalide');
  });

  it('la sauvegarde refuse un séjour passé inversé, superposé, hors de l’horloge ou qu’aucun nœud de sa carte ne porte', () => {
    const banc = bancALaReserve([hero('temoin')], [hero('mangeur')]);
    banc.getState().installerLeMembre('mangeur', a('relais'));
    banc.getState().avancerLHorloge(MINUTES_PER_DAY);
    banc.getState().installerLeMembre('mangeur');
    const snap = snapshotSave(banc.getState(), '2026-11-30T00:00:00Z');
    const [sejour] = snap.data.compagnies[0].reserve[0].sejoursPasses!;
    const avecSejours = (sejours: unknown) => {
      const s = structuredClone(snap);
      (s.data.compagnies[0].reserve[0] as { sejoursPasses?: unknown }).sejoursPasses = sejours;
      return lireSave(JSON.stringify(s), null, CATALOGUE);
    };
    expect(typeof avecSejours([sejour])).toBe('object');
    expect(avecSejours([{ ...sejour, jusqua: sejour.depuis }])).toBe('sceneInvalide');
    expect(avecSejours([sejour, sejour])).toBe('sceneInvalide');
    expect(avecSejours([{ ...sejour, jusqua: snap.gameTime + 1 }])).toBe('sceneInvalide');
    expect(avecSejours([{ ...sejour, noeud: a('nulle-part') }])).toBe('sceneInvalide');
  });

  it('réinstallé au même établissement, le membre garde son arrivée sans archiver de séjour', () => {
    const banc = bancALaReserve([hero('temoin')], [hero('membre')]);
    banc.getState().installerLeMembre('membre', a('relais'));
    banc.getState().avancerLHorloge(aubeApresNuits(0, 1) - 1);
    banc.getState().installerLeMembre('membre', a('relais'));
    const apres = membre(banc, 'membre');
    expect(apres.lieu).toEqual({ noeud: a('relais'), depuis: 0 });
    expect(apres.sejoursPasses).toBeUndefined();
    banc.getState().installerLeMembre('membre');
    expect(membre(banc, 'membre').sejoursPasses).toBeUndefined();
  });

  it('passé à une autre compagnie, le membre quitte son logement et n’en retrouve aucun à son retour', () => {
    const banc = bancALaReserve([hero('temoin')], [hero('membre')]);
    banc.getState().installerLeMembre('membre', a('relais'));
    banc.getState().creerLaCompagnie('Candidats');
    const [bande, candidats] = banc.getState().compagnies.map((c) => c.id);
    banc.getState().changerDeCompagnie('membre', candidats);
    expect(banc.getState().compagnies.find((c) => c.id === candidats)?.reserve).toEqual([{ heros: expect.objectContaining({ id: 'membre' }), lieu: null }]);
    banc.getState().changerDeCompagnie('membre', bande);
    expect(membre(banc, 'membre').lieu).toBeNull();
  });

  it('la salle commune expose aux risques de son offre le membre qui y dort, même sans repas, et la bande de Contagion le résout (ACE 23 l.56)', () => {
    const asile = etablissement('asile', { couchages: [couchage('commune', 0, { disease: { id: 'courante-galopante' }, pct: 100 })] });
    const banc = bancALaReserve([hero('temoin')], [hero('dormeur')], carteDeTest([asile]));
    banc.getState().installerLeMembre('dormeur', a('asile'));
    banc.getState().avancerLeTemps(MINUTES_PER_DAY);
    expect(exposesAuRisque(banc.getState, 'courante-galopante', 100)).toEqual(['dormeur']);
  });

  it('le risque du repas est tiré à minuit et celui du couchage à l’aube, chacun une fois', () => {
    const risque = { disease: { id: 'courante-galopante' }, pct: 100 } as const;
    const asile = etablissement('asile', { couchages: [couchage('commune', 0, risque), couchage('repas', 0, risque)] });
    const banc = bancALaReserve([hero('temoin')], [hero('dormeur')], carteDeTest([asile]));
    const risques = () => risquesDeContagion(banc.getState);
    const arrivee = MINUTES_PER_DAY - 1;
    banc.getState().avancerLeTemps(arrivee);
    banc.getState().installerLeMembre('dormeur', a('asile'));

    banc.getState().avancerLeTemps(1);
    expect(risques()).toEqual([['dormeur', 'courante-galopante']]);
    draineCascade(banc.getState, 200, () => 1);

    const aube = aubeApresNuits(arrivee, 1);
    banc.getState().avancerLeTemps(aube - MINUTES_PER_DAY);
    expect(risques()).toEqual([['dormeur', 'courante-galopante']]);
    draineCascade(banc.getState, 200, () => 1);

    banc.getState().avancerLeTemps(1);
    expect(risques()).toEqual([]);
  });

  it('le temps émet pour le membre le début du jour, et le réveil à celui qui a dormi sous un toit seulement', () => {
    const desespere = (id: string) => hero(id, { traits: [{ id: 'desespoir' }] });
    const sporadique = hero('sporadique');
    attacherLaMutation(sporadique, { ...findMutationById('haine-sporadique')!, roll: 1 }, ciblesAuxDes({ ...findMutationById('haine-sporadique')!, roll: 1 }, makeRNG(7)), []);
    const banc = bancALaReserve([hero('temoin')], [desespere('aLAbri'), hero('temoinAbri'), desespere('auVillage'), hero('temoinVillage'), sporadique]);
    for (const id of ['aLAbri', 'temoinAbri']) banc.getState().installerLeMembre(id, a('relais'));
    for (const id of ['auVillage', 'temoinVillage']) banc.getState().installerLeMembre(id, a('village'));
    banc.getState().avancerLeTemps(MINUTES_PER_DAY);
    draineCascade(banc.getState);
    expect(extenue(membre(banc, 'aLAbri').heros) - extenue(membre(banc, 'temoinAbri').heros)).toBe(1);
    expect(extenue(membre(banc, 'auVillage').heros) - extenue(membre(banc, 'temoinVillage').heros)).toBe(0);
    expect(banc.getState().journal.some((e) => opPoseeDe(e)?.op === 'grantTrait')).toBe(true);
  });

  it('ce que le réveil pose court depuis l’aube, que l’horloge s’y arrête ou la franchisse d’un bond', () => {
    const aube = aubeApresNuits(0, 1);
    const etats = (apresLAube: number, arretALAube: boolean) => {
      const reveur = hero('reveur');
      attacherLaMutation(reveur, { ...findMutationById('reves-chaotiques')!, roll: 1 }, [], []);
      const banc = bancALaReserve([hero('temoin')], [reveur]);
      banc.getState().installerLeMembre('reveur', a('relais'));
      const arrivee = aube + apresLAube;
      const pas = arretALAube ? [aube, arrivee] : [arrivee];
      for (const minute of pas) {
        banc.getState().avancerLeTemps(minute - banc.getState().gameTime);
        draineCascade(banc.getState);
      }
      return membre(banc, 'reveur').heros.conditions;
    };
    for (const [apresLAube, value] of [[60, 1], [180, 0]] as const) {
      expect(etats(apresLAube, false), `${apresLAube} minutes après l’aube`).toEqual(etats(apresLAube, true));
      expect(etats(apresLAube, false).reduce((n, c) => n + (c.id === 'extenue' ? c.value : 0), 0)).toBe(value);
    }
  });
});

describe('les candidats du logement désignés par la carte de l’état', () => {
  it('le verbe désigne ses lieux et ses établissements, nommés', () => {
    const s = bancALaReserve([hero('temoin')], []).getState();
    expect(DESIGNATIONS.IdDeLieu.lire(s)).toEqual([LIEU, AUTRE_LIEU]);
    expect(DESIGNATIONS.IdDEtablissement.lire(s)).toEqual(ETABLISSEMENTS.map((e) => e.id));
    expect(DESIGNATIONS.IdDEtablissement.nom(s)('relais')).toBe('relais');
  });
});

describe('le niveau qui change le repos d’un établissement de la carte de l’état', () => {
  const GRAND_RELAIS = etablissement('grand-relais', { qualiteDuRepos: 'normale', couchages: [couchage('chambre'), couchage('repas')] }, undefined, HEBERGEMENT_A_NIVEAUX);
  const carte = () => carteDeTest([...ETABLISSEMENTS, GRAND_RELAIS]);
  const developper = { kind: 'effet', effet: { type: 'developper', target: { lieu: { id: LIEU }, etablissement: { id: GRAND_RELAIS.id } } } } as const;

  it('sert la qualité du niveau atteint au membre qui y loge, et la carte rechargée la garde', () => {
    const banc = bancALaReserve([hero('temoin')], [hero('membre')], carte());
    banc.getState().installerLeMembre('membre', a('grand-relais'));
    expect(qualiteServie(banc.getState(), 'membre')).toBe('normale');
    runFlow(banc.getState, banc.setState, developper);
    expect(qualiteServie(banc.getState(), 'membre')).toBe('grande');
    recharger(banc);
    expect(qualiteServie(banc.getState(), 'membre')).toBe('grande');
  });

  it('refuse la montée tant que la borne d’un séjour passé au même établissement reste due', () => {
    const banc = bancALaReserve([hero('temoin')], [blesse('blesse')], carte());
    banc.getState().installerLeMembre('blesse', a('grand-relais'));
    banc.getState().avancerLHorloge(aubeApresNuits(0, 1));
    banc.getState().installerLeMembre('blesse', a('village'));
    expect(membre(banc, 'blesse').sejoursPasses?.map((s) => s.noeud)).toEqual([a('grand-relais')]);
    const etapesDues = { motif: 'jetFerme', fermeture: 'etapesDues' };
    expect(refusDOuvrirLeFlow(banc.getState(), developper)).toEqual(etapesDues);
    expect([refusDesSejoursDus(banc.getState(), a('grand-relais')), refusDesSejoursDus(banc.getState(), a('village'))]).toEqual([etapesDues, null]);
    runFlow(banc.getState, banc.setState, developper);
    expect(niveauDe(banc.getState(), a('grand-relais'))).toBe(0);
  });
});

/** Un profil de pilotage dont la période passe la suite : la compagnie de l'IA ne recrute ni ne bouge. */
const PILOTE: ProfilDeCompagnie = { effectif: 1, recrues: [], periode: 10_000_000, recompense: { bareme: 'seance/bonne' } };

/** Le banc de `bancALaReserve` sous le catalogue `catalogue`, la compagnie du groupe posée au lieu de la suite
 *  (`avecLaPosition`), qui tient en réserve `reserve`. */
function bancAuLieu(party: Combatant[], reserve: Combatant[], catalogue: Catalogue = CATALOGUE): Banc {
  const banc = ouvrirLeBanc({ catalogue, etat: { profilsDeCompagnie: { pilote: PILOTE } } });
  const [c] = banc.getState().compagnies;
  banc.setState({
    party, gameTime: 0, lastUpkeepDay: 0, derniereAubeDeLaReserve: -1, pendingCascade: null, worldMap: carteDeTest(),
    compagnies: [{ ...c, reserve: reserve.map((heros) => ({ heros, lieu: null })) }],
  });
  banc.setState(avecLaPosition(banc.getState(), { lieu: LIEU }));
  return banc;
}

/** Crée au lieu du groupe une compagnie tenue par l'IA (`creerLaCompagnie` sous le profil `pilote`), qui tient en réserve
 *  `membres`, sans logement ; rend son id. */
function compagnieDeLIA(banc: Banc, membres: Combatant[]): IdDeCompagnie {
  banc.getState().creerLaCompagnie('Bande de l’IA', 'pilote');
  const { id } = banc.getState().compagnies[banc.getState().compagnies.length - 1];
  banc.setState((s) => ({ compagnies: avecLaCompagnie(s.compagnies, id, (c) => ({ ...c, reserve: membres.map((heros) => ({ heros, lieu: null })) })) }));
  return id;
}

const herosDe = (banc: Banc, id: string) => reserveDuHeros(banc.getState(), id)!.membre.heros;
const recuperationsDe = (banc: Banc, id: string) =>
  banc.getState().pendingCascade?.participants.filter((s) => s.kind === 'recuperation' && s.actorId === id).length ?? 0;
const saigne = (id: string) => hero(id, { wounds: blessuresDeBase(12, 0), fate: 0, conditions: [{ id: 'hemorragique', value: 1 }, { id: 'inconscient', value: 1 }] });
const ration = (uid: string) => ({ ...itemFromTrappingById('ration', idsDeTest)!, uid, enc: 0 });
/** Un campeur sans ration, à Survie en extérieur (Intelligence 30, 40 Augmentations). */
const campeur = (id: string, p: Partial<Combatant> = {}) => hero(id, { items: [], skills: [{ id: 'survie-en-exterieur', advances: 40, characteristic: 'intelligence' }], ...p });
/** Les Tests de Survie en extérieur du journal du banc (le Test du camp) : leur réussite. */
const campsDe = (banc: Banc) => banc.getState().journal.flatMap((e) =>
  (e.sorte === 'jet' && 'teste' in e.camp.sujet && e.camp.sujet.teste.skill?.id === 'survie-en-exterieur' ? [e.reussi] : []));
describe('le temps passe sur les compagnies au monde (plan 2026-12-03-tour-de-campagne § 3.15)', () => {
  it('le membre sans logement d’une compagnie de l’IA posée dort où elle se tient : son Test de récupération se joue d’office, sans fenêtre, et il regagne des Blessures', () => {
    const banc = bancAuLieu([hero('temoin')], []);
    compagnieDeLIA(banc, [blesse('blesse')]);
    banc.getState().avancerLeTemps(2 * MINUTES_PER_DAY);
    expect(recuperationsDe(banc, 'blesse'), 'aucune fenêtre ouverte pour le membre de l’IA').toBe(0);
    expect(herosDe(banc, 'blesse').wounds.current).toBeGreaterThanOrEqual(3 + 4);
  });

  it('le membre sans logement de la compagnie du groupe posée, mis en réserve, dort aussi : son Test de récupération est une étape, et il regagne des Blessures', () => {
    const banc = bancAuLieu([hero('temoin'), blesse('blesse')], []);
    banc.getState().mettreEnReserve('blesse');
    expect(reserveDuGroupe(banc.getState()).map((m) => [m.heros.id, m.lieu])).toEqual([['blesse', null]]);
    banc.getState().avancerLeTemps(2 * MINUTES_PER_DAY);
    expect(recuperationsDe(banc, 'blesse')).toBeGreaterThan(0);
    draineCascade(banc.getState);
    expect(herosDe(banc, 'blesse').wounds.current).toBeGreaterThanOrEqual(3 + 4);
  });

  it('le membre d’une compagnie de l’IA en route (un trajet du tour, sans position) dort et saigne aussi', () => {
    const banc = bancAuLieu([hero('temoin')], []);
    const id = compagnieDeLIA(banc, [blesse('blesse'), saigne('saigne')]);
    banc.setState((s) => ({
      compagnies: avecLaCompagnie(s.compagnies, id, (c) => ({ ...c, position: null })),
      tourDeCampagne: { ...premierTour(0, 1), trajets: { [id]: { route: 'route', mode: 'pied', depuis: { lieu: LIEU }, vers: { lieu: AUTRE_LIEU }, depart: 0, heures: 8, H: 8, arrivee: 10 * MINUTES_PER_DAY, aConfronterDepuis: 0, tranchesJugees: 0, diseasesAtStart: [], faitDuDepart: 0 } } },
    }));
    banc.getState().avancerLeTemps(2 * MINUTES_PER_DAY);
    expect(herosDe(banc, 'blesse').wounds.current).toBeGreaterThanOrEqual(3 + 4);
    const h = herosDe(banc, 'saigne');
    expect(!!h.dead || !hasCondition(h, 'hemorragique'), 'le saignement s’est joué : coagulé ou mort').toBe(true);
  });

  it('le membre Hémorragique et Inconscient d’une compagnie de l’IA joue les Rounds écoulés hors combat : il coagule ou meurt selon les dés', () => {
    const banc = bancAuLieu([hero('temoin')], []);
    compagnieDeLIA(banc, [saigne('saigne')]);
    banc.getState().avancerLeTemps(60);
    const h = herosDe(banc, 'saigne');
    expect(!!h.dead || !hasCondition(h, 'hemorragique')).toBe(true);
  });

  it('le membre sans logement de la compagnie du groupe posée mange au minuit la ration de son sac, et celle de son camp lui reste (plan § 3.17, MyEdO/game#5859)', () => {
    const banc = bancAuLieu([hero('temoin')], [hero('du-groupe', { items: [ration('g1')] })]);
    banc.getState().laisserPasserLeTemps(MINUTES_PER_DAY);
    draineCascade(banc.getState, 60, () => 1);
    const membre = herosDe(banc, 'du-groupe');
    expect([rations(membre), membre.hunger?.days ?? 0], 'rations, jours de Faim').toEqual([1, 0]);
    expect(rationsRecues(banc.getState().journal)).toEqual([['du-groupe', 1]]);
  });
  it('le membre logé d’une compagnie posée garde la nuit de son logement : une seule nuit par aube sous un toit, aucune sans toit', () => {
    const banc = bancAuLieu([hero('temoin')], [blesse('blesse'), blesse('au-village')]);
    banc.getState().installerLeMembre('blesse', a('chambre'));
    banc.getState().installerLeMembre('au-village', a('village'));
    banc.getState().avancerLeTemps(MINUTES_PER_DAY);
    expect([recuperationsDe(banc, 'blesse'), recuperationsDe(banc, 'au-village')]).toEqual([1, 0]);
  });

  it.each([
    ['sans logement', undefined],
    ['logé à la chambre', a('chambre')],
  ] as const)('le membre %s d’une compagnie de l’IA posée déclare les symptômes de sa maladie : la ligne va au journal, aucune fenêtre ne tient la main (MyEdO/game#5585)', (_cas, logement) => {
    const banc = bancAuLieu([], []);
    compagnieDeLIA(banc, [hero('malade', { diseases: [contractDisease('infection-mineure', { incubation: enJours(1), duration: enJours(6) })!] })]);
    if (logement) {
      installerLeReserviste(banc.getState, banc.setState, ['malade'], logement, 'toutes');
      expect(reserveDuHeros(banc.getState(), 'malade')!.membre.lieu?.noeud).toEqual(logement);
    }
    banc.getState().avancerLeTemps(MINUTES_PER_DAY);
    expect(herosDe(banc, 'malade').diseases![0].phase, 'les symptômes se sont déclarés').toBe('active');
    expect(faitsDe(banc.getState().journal)).toContainEqual({ genre: 'maladie', cible: 'malade', camp: 'neutre', id: 'infection-mineure', issue: 'declaree', valeur: 1 });
    expect(surfaceTientLaMain(banc.getState())).toBe(false);
  });
});

/** Un campeur sans ration ni Augmentation, d'Intelligence `intelligence` : sa valeur de Survie en extérieur. */
const campeurA = (id: string, intelligence: number, p: Partial<Combatant> = {}) =>
  hero(id, { items: [], characteristics: { ...hero('x').characteristics, intelligence }, ...p });
/** Les Tests de Survie en extérieur (`camp`) et de Résistance Intermédiaire (`resistance`) du journal du banc, dans leur
 *  ordre : le genre, le testeur et la cible. */
const testsDuCamp = (banc: Banc) => banc.getState().journal.flatMap((e): [genre: 'camp' | 'resistance', nom: string | null, cible: number][] => {
  if (e.sorte !== 'jet' || !('teste' in e.camp.sujet)) return [];
  const { teste, difficulte } = e.camp.sujet;
  if (teste.skill?.id === 'survie-en-exterieur') return [['camp', e.camp.nom, e.camp.cible]];
  return teste.skill?.id === 'resistance' && difficulte === 'intermediaire' ? [['resistance', e.camp.nom, e.camp.cible]] : [];
});
/** `testsDuCamp`, sans la cible. */
const testeursDuCamp = (banc: Banc) => testsDuCamp(banc).map(([genre, nom]) => [genre, nom]);
/** Le dé de la partie, posé le temps de `corps` : chaque d100 rend la face suivante de `d100`, et lève au-delà ; tout
 *  autre dé rend sa borne basse. */
function sousLesDes<T>(d100: readonly number[], corps: () => T): T {
  const suite = desEnSuite(d100);
  poserBattleRng(deDeLaPartie(deSelonLaPlage((min, max) => (max === 100 ? suite.int(min, max) : min))));
  try { return corps(); } finally { seedBattleRng(1); }
}
/** Joue et draine la première aube et le minuit suivant de la compagnie de l'IA aux membres `membres`, sous les d100 `d100` et le
 *  catalogue `catalogue`. */
function campe(membres: Combatant[], d100: readonly number[], catalogue?: Catalogue): Banc {
  const banc = bancAuLieu([hero('temoin')], [], catalogue);
  compagnieDeLIA(banc, membres);
  sousLesDes(d100, () => {
    banc.getState().laisserPasserLeTemps(MINUTES_PER_DAY);
    draineCascade(banc.getState);
  });
  return banc;
}

describe('le camp d’une compagnie au monde (plan 2026-12-03-tour-de-campagne § 3.17, LDB 09 l.552, MyEdO/game#6112, MyEdO/game#5859)', () => {
  it('chaque campeur debout non pourvu fait son Test, du meilleur au moins bon ; un succès à DR d pourvoit son testeur et d campeurs, qui ne testent pas', () => {
    const banc = campe([campeurA('c30', 30), campeurA('c40', 40), campeurA('c25', 25), campeurA('c35', 35)], [60, 35]);
    expect(testeursDuCamp(banc), 'c40 réussit à DR 0, c35 à DR 2').toEqual([['camp', 'c40'], ['camp', 'c35']]);
    expect(rationsRecues(banc.getState().journal), 'une ration par pourvu').toEqual([['c40', 1], ['c35', 1], ['c25', 1], ['c30', 1]]);
    expect(['c30', 'c40', 'c25', 'c35'].map((id) => herosDe(banc, id).hunger?.days ?? 0), 'jours de Faim au minuit suivant').toEqual([0, 0, 0, 0]);
    expect(surfaceTientLaMain(banc.getState()), 'le Test se joue d’office').toBe(false);
  });

  it('un campeur hors de combat ne teste pas, et le DR d’un testeur le pourvoit avant un campeur debout', () => {
    const banc = campe([campeurA('fort', 40), campeurA('inconscient', 40, { wounds: blessuresDeBase(12, 0), hunger: { days: 1, tests: 0, failures: 0 }, conditions: [{ id: 'inconscient', value: 1 }] }), campeurA('faible', 25)], [50, 45]);
    expect(testeursDuCamp(banc)).toEqual([['camp', 'fort'], ['camp', 'faible']]);
    expect(rationsRecues(banc.getState().journal)).toEqual([['fort', 1], ['inconscient', 1], ['faible', 1]]);
  });

  it('l’échec n’expose que son testeur au Test de Résistance, et le campeur suivant non pourvu teste à son tour', () => {
    const banc = campe([campeurA('a', 40), campeurA('b', 30)], [99, 10, 50]);
    expect(testeursDuCamp(banc)).toEqual([['camp', 'a'], ['resistance', 'a'], ['camp', 'b']]);
    expect(rationsRecues(banc.getState().journal)).toEqual([['b', 1]]);
  });

  it('un DR de 1 pourvoit le plus faible des campeurs debout non pourvus', () => {
    const banc = campe([campeurA('c40', 40), campeurA('c35', 35), campeurA('c25', 25)], [50, 55]);
    expect(testeursDuCamp(banc)).toEqual([['camp', 'c40'], ['camp', 'c35']]);
    expect(rationsRecues(banc.getState().journal)).toEqual([['c40', 1], ['c25', 1], ['c35', 1]]);
  });

  it('au cœur 5e, le premier DR ne pourvoit que son testeur, le deuxième un campeur de plus (CRB 030 l.25)', () => {
    const banc = campe([campeurA('c40', 40), campeurA('c35', 35), campeurA('c25', 25)], [50, 35], catalogueDuJeu5e());
    expect(testeursDuCamp(banc), 'c40 réussit à DR 1, c35 à DR 2').toEqual([['camp', 'c40'], ['camp', 'c35']]);
    expect(rationsRecues(banc.getState().journal)).toEqual([['c40', 1], ['c35', 1], ['c25', 1]]);
  });

  it('le réserviste non logé de la compagnie du groupe posée campe à chaque aube d’une attente, son Test ouvert à son siège avant le minuit qu’il nourrit ; logé, il ne campe pas (MyEdO/game#5859)', () => {
    const banc = bancAuLieu([hero('temoin')], [campeurA('dehors', 40), campeurA('loge', 50)]);
    banc.getState().installerLeMembre('loge', a('logis'));
    banc.getState().avancerLeTemps(3 * MINUTES_PER_DAY);
    expect(dayIndex(banc.getState().gameTime), 'l’attente s’arrête à la première aube').toBe(0);
    const camps = draineEtapes(banc.getState, 60, () => 1).filter((e) => e.kind === 'campement');
    expect(camps.map((e) => [e.meta?.day, jeteursDe(e)])).toEqual([[0, ['dehors']], [1, ['dehors']], [2, ['dehors']]]);
    expect(rationsRecues(banc.getState().journal)).toEqual([['dehors', 1], ['dehors', 1], ['dehors', 1]]);
    expect([dayIndex(banc.getState().gameTime), herosDe(banc, 'dehors').hunger?.days ?? 0], 'trois jours, aucun de Faim').toEqual([3, 0]);
  });

  it('le testeur mort avant son Test n’en tire ni ration ni Exténué, et le campeur suivant teste (LDB 09 l.552)', () => {
    const banc = bancAuLieu([hero('temoin')], [campeurA('mort', 40), campeurA('suivant', 30)]);
    banc.getState().avancerLeTemps(MINUTES_PER_DAY);
    herosDe(banc, 'mort').dead = true;
    const etapes = draineEtapes(banc.getState, 60, (e, rangee) => ((rangee?.id ?? e.actorId) === 'mort' ? 100 : 1));
    expect(etapes.filter((e) => e.kind.startsWith('campement')).map((e) => [e.kind, jeteursDe(e)[0]])).toEqual([['campement', 'mort'], ['campement', 'suivant']]);
    expect(rationsRecues(banc.getState().journal)).toEqual([['suivant', 1]]);
  });

  it('la nuit réglée du groupe au camp réunit le groupe et ses réservistes non logés en un seul camp (MyEdO/game#5859)', () => {
    const banc = bancAuLieu([campeurA('temoin', 40)], [campeurA('dehors', 30)]);
    const nuit = (couchage: { camp: true } | { maison: true }) => {
      banc.getState().offrirLeRepos({ lieu: { nom: fixtureText('Ici') }, places: couchage });
      banc.getState().fenetreChoisir('repos', 'pitance', 'rien', 'temoin');
      banc.getState().fenetreValider('repos');
      return draineEtapes(banc.getState, 60, () => 50).filter((e) => e.kind === 'campement').map((e) => jeteursDe(e)[0]);
    };
    expect(nuit({ camp: true }), 'le groupe dehors : DR 1 du témoin, le réserviste est pourvu').toEqual(['temoin']);
    expect(rationsRecues(banc.getState().journal)).toEqual([['temoin', 1], ['dehors', 1]]);
    expect(nuit({ maison: true }), 'le groupe sous un toit : le réserviste campe seul').toEqual(['dehors']);
  });

  it('la halte d’un voyage au camp, sous la pluie : le réserviste en route campe et dort avec le groupe, qui joue seul l’Exposition (plan § 3.17, MyEdO/game#5859)', () => {
    const banc = bancAuLieu([campeurA('temoin', 40)], [campeurA('dehors', 30, { wounds: blessuresDeBase(12, 3) })]);
    const s0 = banc.getState();
    banc.setState({
      ...avecLaPosition(s0, null), scene: { ...arena({ id: 'scene-de-halte', label: 'scene-de-halte' }), meteo: { temps: { id: 'pluie' } } },
      travelPlan: { routeId: 'route', fromPlaceId: LIEU, toPlaceId: AUTRE_LIEU, mode: 'pied', hoursPerDay: 8, km: 100, kmDone: 10, diseasesAtStart: [], interrupted: false },
    });
    banc.getState().offrirLeRepos({ lieu: { nom: fixtureText('Ici') }, places: { camp: true } });
    banc.getState().fenetreValider('repos');
    const etapes = draineEtapes(banc.getState, 60, (e) => (e.kind === 'campement' ? 100 : 1));
    const de = (genre: string) => etapes.filter((e) => e.kind === genre).map(jeteursDe);
    expect(de('campement')).toEqual([['temoin'], ['dehors']]);
    expect(de('exposition-nocturne'), 'les deux Tests du groupe').toEqual([['temoin'], ['temoin']]);
    expect(de('recuperation')).toEqual([['dehors']]);
  });

  it('des campeurs à Augmentation en Survie en extérieur ne se soutiennent pas : le premier Test porte sa seule valeur, et chaque non pourvu fait le sien (LDB 12 l.189)', () => {
    const survie = (advances: number) => ({ skills: [{ id: 'survie-en-exterieur', advances, characteristic: 'intelligence' as const }] });
    const banc = campe([campeurA('c50', 30, survie(20)), campeurA('c45', 30, survie(15)), campeurA('c40', 30, survie(10))], [70, 60, 60]);
    expect(testsDuCamp(banc), 'cible = valeur + 20 (Accessible)').toEqual([['camp', 'c50', 70], ['camp', 'c45', 65], ['camp', 'c40', 60]]);
    expect(rationsRecues(banc.getState().journal)).toEqual([['c50', 1], ['c45', 1], ['c40', 1]]);
  });

  it('sous une tente, qui a ses vivres ne fait pas le Test du camp ; sans tente ou sans vivres, si (MyEdO/game#7616)', () => {
    const vivres = (id: string) => [ration(`${id}-1`), ration(`${id}-2`)];
    const tente = { ...itemFromTrappingById('tente', idsDeTest)!, uid: 'tente' };
    const testeurs = (a: Combatant['items'], b: Combatant['items']) => testeursDuCamp(campe([campeurA('a', 40, { items: a }), campeurA('b', 30, { items: b })], [30]));
    expect(testeurs([...vivres('a'), tente], vivres('b')), 'la tente de l’un, les vivres de chacun').toEqual([]);
    expect(testeurs([...vivres('a'), tente], []), 'les vivres que l’un a de trop').toEqual([]);
    expect(testeurs([ration('a-1'), tente], []), 'à qui manquent les vivres').toEqual([['camp', 'b']]);
    expect(testeurs(vivres('a'), vivres('b')), 'sans tente').toEqual([['camp', 'a']]);
  });

  it('le surplus de DR se perd', () => {
    const banc = campe([campeurA('a', 40), campeurA('b', 30)], [30]);
    expect(testeursDuCamp(banc), 'un seul Test, à DR 3').toEqual([['camp', 'a']]);
    expect(rationsRecues(banc.getState().journal)).toEqual([['a', 1], ['b', 1]]);
  });

  it('le camp manqué impose au testeur le Test de Résistance Intermédiaire, et son échec l’État Exténué', () => {
    const banc = bancAuLieu([hero('temoin')], [], catalogueDuBanc({ 'campement-difficulte': 'tresDifficile' }));
    seedBattleRng(2);
    const fragile = { intelligence: 5, endurance: 1 };
    compagnieDeLIA(banc, [hero('seul', { items: [], characteristics: { ...hero('x').characteristics, ...fragile } })]);
    banc.getState().laisserPasserLeTemps(MINUTES_PER_DAY);
    draineCascade(banc.getState);
    expect(campsDe(banc)).toEqual([false]);
    expect(rationsRecues(banc.getState().journal)).toEqual([]);
    expect(hasCondition(herosDe(banc, 'seul'), 'extenue')).toBe(true);
  });

  it('le testeur blessé et nourri garde l’Exténué de son camp manqué : la récupération de sa nuit se joue avant le camp (LDB 16 l.92 ; LDB 09 l.552)', () => {
    const banc = bancAuLieu([hero('temoin')], [], catalogueDuBanc({ 'campement-difficulte': 'tresDifficile' }));
    seedBattleRng(2);
    const fragile = { intelligence: 5, endurance: 1 };
    compagnieDeLIA(banc, [hero('seul', { wounds: blessuresDeBase(12, 3), characteristics: { ...hero('x').characteristics, ...fragile } })]);
    banc.getState().laisserPasserLeTemps(MINUTES_PER_DAY);
    draineCascade(banc.getState);
    expect(campsDe(banc)).toEqual([false]);
    expect(hasCondition(herosDe(banc, 'seul'), 'extenue')).toBe(true);
  });

  it('sur un appel de trois jours, la récupération de chaque nuit d’un réserviste hors du groupe se joue à son aube, avant le camp de cette aube et la nuit suivante', () => {
    const banc = bancAuLieu([hero('temoin')], []);
    seedBattleRng(3);
    compagnieDeLIA(banc, [campeur('blesse', { wounds: blessuresDeBase(40, 1) })]);
    banc.getState().laisserPasserLeTemps(3 * MINUTES_PER_DAY);
    draineCascade(banc.getState);
    const ordre = banc.getState().journal.flatMap((e) => {
      if (e.sorte !== 'jet' || !('teste' in e.camp.sujet)) return [];
      const { teste, difficulte } = e.camp.sujet;
      if (teste.skill?.id === 'survie-en-exterieur') return ['camp'];
      return teste.skill?.id === 'resistance' && difficulte === 'accessible' ? ['recuperation'] : [];
    });
    expect(ordre, 'chaque aube : la récupération de la nuit, puis le camp').toEqual(['recuperation', 'camp', 'recuperation', 'camp', 'recuperation', 'camp']);
  });

  it('le membre logé ne campe pas : il a sa pitance, et seul le membre sans logement reçoit les rations du camp', () => {
    const banc = bancAuLieu([hero('temoin')], []);
    seedBattleRng(3);
    compagnieDeLIA(banc, [campeur('loge'), campeur('dehors')]);
    installerLeReserviste(banc.getState, banc.setState, ['loge'], a('relais'), 'toutes');
    expect(reserveDuHeros(banc.getState(), 'loge')!.membre.lieu?.noeud).toEqual(a('relais'));
    banc.getState().laisserPasserLeTemps(MINUTES_PER_DAY);
    draineCascade(banc.getState);
    expect(campsDe(banc)).toEqual([true]);
    expect(rationsRecues(banc.getState().journal).map(([id]) => id)).toEqual(['dehors']);
    expect(rations(herosDe(banc, 'loge'))).toBe(0);
    expect(herosDe(banc, 'dehors').hunger?.days ?? 0, 'nourri par le camp').toBe(0);
  });

  it('les lignes de journal du Test de camp manqué d’un membre hors du groupe et de sa Résistance portent son nom (MyEdO/game#5803)', () => {
    const banc = bancAuLieu([hero('temoin')], [], catalogueDuBanc({ 'campement-difficulte': 'tresDifficile' }));
    seedBattleRng(2);
    compagnieDeLIA(banc, [hero('seul', { items: [], characteristics: { ...hero('x').characteristics, intelligence: 5, endurance: 1 } })]);
    banc.getState().laisserPasserLeTemps(MINUTES_PER_DAY);
    draineCascade(banc.getState);
    const noms = banc.getState().journal.flatMap((e) => {
      if (e.sorte !== 'jet' || !('teste' in e.camp.sujet)) return [];
      const { teste, difficulte } = e.camp.sujet;
      if (teste.skill?.id === 'survie-en-exterieur') return [['camp', e.camp.nom]];
      return teste.skill?.id === 'resistance' && difficulte === 'intermediaire' ? [['resistance', e.camp.nom]] : [];
    });
    expect(noms).toEqual([['camp', 'seul'], ['resistance', 'seul']]);
  });

  it('la Contraction d’un membre hors du groupe logé à une salle commune à risque se résout dans l’appel d’entretien : l’appelant n’en reçoit aucune (MyEdO/game#5803)', () => {
    const asile = etablissement('asile', { couchages: [couchage('commune', 0, { disease: { id: 'courante-galopante' }, pct: 100 })] });
    const banc = bancAuLieu([hero('temoin')], []);
    banc.setState({ worldMap: carteDeTest([asile]) });
    seedBattleRng(10);
    compagnieDeLIA(banc, [hero('dormeur', { characteristics: { ...hero('x').characteristics, endurance: 1 } })]);
    installerLeReserviste(banc.getState, banc.setState, ['dormeur'], a('asile'), 'toutes');
    expect(reserveDuHeros(banc.getState(), 'dormeur')!.membre.lieu?.noeud).toEqual(a('asile'));
    banc.setState({ gameTime: MINUTES_PER_DAY + aubeApresNuits(0, 1) });
    const recues: ContagionSpec[] = [];
    runDailyUpkeep(banc.getState, banc.setState, { onDeferTest: () => {}, onContagion: (c) => recues.push(c), onCamp: () => {} });
    expect(recues, 'aucune Contraction remise à l’appelant').toEqual([]);
    expect(herosDe(banc, 'dormeur').diseases?.map((m) => m.id), 'contractée dans l’appel').toEqual(['courante-galopante']);
  });

  it('un héros du groupe détaché dont le couchage et le repas exposent à la même maladie le même jour a deux risques, joués chacun (MyEdO/game#7219)', () => {
    const risque = { disease: { id: 'courante-galopante' }, pct: 100 } as const;
    const asile = etablissement('asile', { couchages: [couchage('commune', 0, risque), couchage('repas', 0, risque)] });
    const banc = bancAuLieu([hero('temoin')], []);
    banc.setState({ worldMap: carteDeTest([asile]) });
    const gages = { payeeJusqua: 10 * MINUTES_PER_DAY, detacheDe: banc.getState().compagnieDuGroupe };
    compagnieDeLIA(banc, [hero('dormeur', { gages })]);
    installerLeReserviste(banc.getState, banc.setState, ['dormeur'], a('asile'), 'toutes');
    banc.getState().laisserPasserLeTemps(MINUTES_PER_DAY + aubeApresNuits(0, 1));
    const ids = banc.getState().pendingCascade?.participants.flatMap((e) => (e.kind === 'risque-de-contagion' ? [e.id] : [])) ?? [];
    expect(ids.length).toBeGreaterThan(1);
    expect(new Set(ids).size).toBe(ids.length);
    expect(draineCascade(banc.getState, 200, () => 100).filter((k) => k === 'risque-de-contagion')).toHaveLength(ids.length);
  });

  it('les deux Tests quotidiens du même jour d’un héros du groupe détaché à deux maladies sont deux étapes, jouées chacune (MyEdO/game#7218)', () => {
    const banc = bancAuLieu([hero('temoin')], []);
    seedBattleRng(3);
    const maladie = (id: string) => contractDisease(id, { incubation: 'instant', duration: enJours(6) }, CATALOGUE)!;
    const gages = { payeeJusqua: 10 * MINUTES_PER_DAY, detacheDe: banc.getState().compagnieDuGroupe };
    compagnieDeLIA(banc, [hero('malade', { gages, diseases: [maladie('maladie-difficile-de-test'), maladie('maladie-tres-difficile-de-test')] })]);
    banc.getState().laisserPasserLeTemps(MINUTES_PER_DAY);
    const tests = banc.getState().pendingCascade?.participants.flatMap((st) =>
      (st.kind === 'maladie-test-quotidien' ? st.participants?.map((r) => [r.id, r.difficulty]) ?? [] : [])) ?? [];
    expect(tests).toEqual([['malade', 'difficile'], ['malade', 'tresDifficile']]);
    expect(draineCascade(banc.getState).filter((k) => k === 'maladie-test-quotidien')).toHaveLength(2);
  });
});

const cuivre = (brass: number) => ({ gold: 0, silver: 0, brass });
/** Un héros `id` à `brass` sous de cuivre en bourse. */
const aLaBourse = (id: string, brass: number, p: Partial<Combatant> = {}) => withBourseMoney(hero(id, p), cuivre(brass), idsDeTest, CATALOGUE);
const bourseDe = (banc: Banc, id: string) => toBrass(bourseOf(membreParId(banc.getState(), id)!));
/** Les notes de logement du journal du banc : qui, ce que la note paie, le montant signé, et le départ impayé. */
const notesDe = (banc: Banc) => faitsDe(banc.getState().journal).flatMap((f) =>
  (f.genre === 'logement' ? [[f.cible, f.prise, f.valeur, !!f.depart] as const] : []));
/** L'auberge payante : la chambre, la salle commune moins chère, et le repas. */
const AUBERGE = etablissement('auberge', { couchages: [couchage('chambre', 20), couchage('commune', 8), couchage('repas', 3)] });

describe('la note d’un établissement payant (LDB 66 l.12-16, MyEdO/game#5906)', () => {
  it('le membre loge à son couchage sous toit le moins cher et prend le repas offert', () => {
    const carte = carteDeTest([AUBERGE, etablissement('chambre-bon-marche', { couchages: [couchage('chambre', 2), couchage('commune', 8)] })]);
    const etat = { ...bancALaReserve([], [hero('m')], carte).getState(), catalogue: CATALOGUE };
    expect(serviceDuLieu(hero('m'), a('auberge'), etat)).toMatchObject({ couchage: 'commune', pitance: 'repas' });
    expect(serviceDuLieu(hero('m'), a('chambre-bon-marche'), etat).couchage).toBe('chambre-1');
  });

  it('une caserne loge et nourrit sans rien prendre les hommes de qui la tient, et eux seuls (MyEdO/game#7616)', () => {
    const banc = bancALaReserve([], [hero('m')], carteDeTest([AUBERGE, etablissement('caserne', undefined, undefined, CASERNE)]));
    const [c] = banc.getState().compagnies;
    const service = (tenant: IdDeCompagnie) => {
      banc.setState({ tenants: { [cleDuNoeud(a('caserne'))]: { compagnie: { id: tenant } } } });
      const { nuit, couchage, pitance } = serviceDuLieu(hero('m'), a('caserne'), banc.getState());
      return { offerte: !!nuit.offerte, couchage, pitance, note: noteDuJour(hero('m'), a('caserne'), banc.getState()) };
    };
    expect(service(c.id)).toEqual({ offerte: true, couchage: 'maison', pitance: 'maison', note: 0 });
    expect(service('une-autre-compagnie' as IdDeCompagnie)).toMatchObject({ offerte: false, couchage: null, pitance: null });
  });

  it('le membre de la réserve du groupe paie sa pitance et sa nuit de sa seule bourse : aucun débit sur le groupe engagé', () => {
    const banc = bancALaReserve([aLaBourse('temoin', 100)], [aLaBourse('loge', 100)], carteDeTest([AUBERGE]));
    banc.getState().installerLeMembre('loge', a('auberge'));
    expect(membre(banc, 'loge').lieu?.noeud).toEqual(a('auberge'));
    banc.getState().avancerLeTemps(MINUTES_PER_DAY);
    draineCascade(banc.getState);
    expect(notesDe(banc), 'la nuit de l’aube, puis la pitance du minuit').toEqual([['loge', 'couchage', -8, false], ['loge', 'pitance', -3, false]]);
    expect(bourseDe(banc, 'loge')).toBe(100 - 3 - 8);
    expect(bourseDe(banc, 'temoin')).toBe(100);
    expect(membre(banc, 'loge').lieu?.noeud).toEqual(a('auberge'));
  });

  it('la nuit impayable clôt le séjour : le membre quitte l’établissement, n’y est exposé à aucun risque et dort comme un membre sans logement', () => {
    const risque = { disease: { id: 'courante-galopante' }, pct: 100 } as const;
    const banc = bancAuLieu([hero('temoin')], [aLaBourse('fauche', 5, { wounds: blessuresDeBase(12, 3) })]);
    banc.setState({ worldMap: carteDeTest([etablissement('auberge', { couchages: [couchage('commune', 8, risque), couchage('repas', 3)] })]) });
    banc.getState().installerLeMembre('fauche', a('auberge'));
    banc.getState().avancerLeTemps(aubeApresNuits(0, 1));
    expect(risquesDeContagion(banc.getState), 'aucun risque du couchage impayé').toEqual([]);
    expect(recuperationsDe(banc, 'fauche'), 'il dort dehors, sa récupération se joue').toBe(1);
    draineCascade(banc.getState);
    expect(notesDe(banc)).toEqual([['fauche', 'couchage', 0, true]]);
    expect(bourseDe(banc, 'fauche')).toBe(5);
    expect(membre(banc, 'fauche')).toMatchObject({ lieu: null });
    expect(membre(banc, 'fauche').sejoursPasses).toBeUndefined();
  });
});

/** La ville, lieu habité (`taille` 2) sans établissement. */
const VILLE = lieuDeTest('ville-de-test');
/** La carte de la suite, et la ville. */
const carteALaVille = (): WorldMap => {
  const carte = carteDeTest();
  return { ...carte, places: [...carte.places, { ...placeDeTest(VILLE, []), taille: 2 }] };
};

describe('le gîte et le couvert d’un lieu habité sans établissement (LDB 57 l.36, MyEdO/game#6083)', () => {
  it('le membre de la réserve du groupe logé à la ville dort sous son toit, paie à minuit un jour de son Statut tenu et y mange sans ration', () => {
    const loge = aLaBourse('loge', 100, { items: [], wounds: blessuresDeBase(12, 3) });
    const banc = bancALaReserve([hero('temoin')], [loge], carteALaVille());
    banc.getState().installerLeMembre('loge', { lieu: VILLE });
    banc.getState().avancerLeTemps(aubeApresNuits(0, 1));
    expect(recuperationsDe(banc, 'loge'), 'il dort sous le toit de la ville').toBe(1);
    draineCascade(banc.getState);
    banc.getState().avancerLeTemps(aubeApresNuits(0, 2) - aubeApresNuits(0, 1));
    draineCascade(banc.getState);
    expect(notesDe(banc), 'le jour payé à la pitance, le toit compris').toEqual([['loge', 'pitance', -coutDUnJour(loge), false]]);
    expect(bourseDe(banc, 'loge')).toBe(100 - coutDUnJour(loge));
    expect(membre(banc, 'loge').heros.hunger?.days ?? 0, 'nourri sans ration').toBe(0);
    expect(membre(banc, 'loge').lieu?.noeud).toEqual({ lieu: VILLE });
  });

  describe('conserver les apparences en réserve (LDB 57 l.36, EDO 84 l.13-22, MyEdO/game#7182)', () => {
    const catalogue = catalogueDuLieu({ regles: { 'conserver-les-apparences': true } });
    /** La réserve tient `loge` (Argent 4, un Point de Standing perdu), au jour 0 d'une semaine ; `installe` le loge en ville. */
    function semaineEnReserve(installe: boolean) {
      const loge = aLaBourse('loge', 5000, { ...carriereAuStatut('argent', 4), items: Array.from({ length: 30 }, (_, i) => ({ ...itemFromTrappingById('ration', idsDeTest)!, uid: `v${i}`, enc: 0 })) });
      const activeEffects = effetsApresLaSemaine(loge, false, catalogue)!;
      const banc = bancAuLieu([hero('temoin')], [{ ...loge, activeEffects }], catalogue);
      banc.setState({ worldMap: carteALaVille() });
      if (installe) installerLeReserviste(banc.getState, banc.setState, ['loge'], { lieu: VILLE }, 'toutes');
      const offertes: string[] = [];
      const cout = coutDUnJour(membre(banc, 'loge').heros, catalogue);
      banc.getState().avancerLeTemps(8 * MINUTES_PER_DAY);
      draineEtapes(banc.getState, 60, undefined, (e) => {
        if (e.kind !== 'reglementDuTrainDeVie') return undefined;
        if (e.actorId !== 'loge') return 'renoncer';
        offertes.push(e.actorId);
        return 'completer';
      });
      return { banc, offertes, cout, loge: membre(banc, 'loge').heros };
    }

    it('logé en ville huit jours, il paie son train de vie : la semaine est tenue et rend le Point perdu', () => {
      const { offertes, loge } = semaineEnReserve(true);
      expect([offertes, pointsPerdus(loge), loge.trainDeVie?.semaine]).toEqual([[], 0, 1]);
    });

    it('ses notes d’auberge comptent chacune à son jour, d’un trait ou pas à pas de minuit à l’aube', () => {
      const notes = (pas: number[]) => {
        const banc = bancAuLieu([hero('temoin')], [aLaBourse('loge', 5000, carriereAuStatut('argent', 4))], catalogue);
        banc.setState({ worldMap: carteDeTest([AUBERGE]) });
        banc.getState().installerLeMembre('loge', a('auberge'));
        for (const minutes of pas) { banc.getState().avancerLeTemps(minutes); draineEtapes(banc.getState, 60); }
        return [membre(banc, 'loge').heros.trainDeVie, 5000 - bourseDe(banc, 'loge')];
      };
      const aube = aubeApresNuits(0, 1), minuits = [aube, MINUTES_PER_DAY - aube, aube, MINUTES_PER_DAY - aube, aube];
      const attendu = [{ semaine: 0, jours: 2, depense: 2 * 3 + 3 * 8 }, 2 * 3 + 3 * 8];
      expect(notes(minuits)).toEqual(attendu);
      expect(notes([2 * MINUTES_PER_DAY + aube])).toEqual(attendu);
    });

    it('sans logement ni dépense, sa semaine lui est offerte à régler, et sa seule bourse la complète', () => {
      const { banc, offertes, cout, loge } = semaineEnReserve(false);
      expect([offertes, pointsPerdus(loge)]).toEqual([['loge'], 0]);
      expect(cout).toBeGreaterThan(0);
      expect((5000 - bourseDe(banc, 'loge')) % cout, 'des jours entiers de son Statut').toBe(0);
      expect(bourseDe(banc, 'loge')).toBeLessThan(5000);
    });
  });

  it('la bourse vide, le membre d’une compagnie de l’IA quitte la ville à minuit et campe à l’aube suivante', () => {
    const banc = bancAuLieu([hero('temoin')], []);
    banc.setState({ worldMap: carteALaVille() });
    compagnieDeLIA(banc, [aLaBourse('fauche', 0, { items: [], skills: [{ id: 'survie-en-exterieur', advances: 40, characteristic: 'intelligence' }] })]);
    installerLeReserviste(banc.getState, banc.setState, ['fauche'], { lieu: VILLE }, 'toutes');
    expect(reserveDuHeros(banc.getState(), 'fauche')!.membre.lieu?.noeud).toEqual({ lieu: VILLE });
    banc.getState().avancerLeTemps(aubeApresNuits(0, 2));
    draineCascade(banc.getState);
    expect(notesDe(banc), 'le jour impayé').toEqual([['fauche', 'pitance', 0, true]]);
    expect(reserveDuHeros(banc.getState(), 'fauche')!.membre.lieu, 'il a quitté la ville').toBeNull();
    expect(campsDe(banc), 'il campe à l’aube').toHaveLength(1);
  });
});

describe('la toilette à l’aube de l’entretien, LDB 46 l.68 ; VDM 10 l.238', () => {
  /** Un héros dont l'Exténué tient tant qu'il ne s'est pas lavé. */
  const souille = (id: string): Combatant => {
    const h = hero(id);
    applyOps(h, [{ op: 'condition', id: { id: 'extenue' }, value: 1, unlockBy: 'toilette', pionDistinct: true, deverrouillerSeulement: true }], { auteurId: null, idNeuf: idsDeTest, catalogue: CATALOGUE });
    return h;
  };
  const unJour = (banc: Banc) => { banc.getState().avancerLeTemps(MINUTES_PER_DAY); draineCascade(banc.getState); };

  it('le membre logé se lave et se délasse la même nuit, celui qui campe loin de l’eau reste Exténué', () => {
    const banc = bancAuLieu([hero('temoin')], [souille('loge')]);
    banc.getState().installerLeMembre('loge', a('logis'));
    compagnieDeLIA(banc, [souille('campeur')]);
    unJour(banc);
    expect(['loge', 'campeur'].map((id) => extenue(herosDe(banc, id)))).toEqual([0, 1]);
  });

  it.each([['loin de l’eau', [], 1], ['au bord de l’eau', ['riviere'], 0]] as const)('le groupe d’un tour de campagne qui dort %s', (_, milieux, tient) => {
    const banc = bancAuLieu([souille('chef')], []);
    banc.setState({ lastNightDay: 0, tourDeCampagne: premierTour(0, 1), scene: { ...arena({ id: 'bivouac', label: 'Bivouac' }), milieux: [...milieux] } });
    unJour(banc);
    unJour(banc);
    expect(extenue(banc.getState().party[0])).toBe(tient);
  });
});
