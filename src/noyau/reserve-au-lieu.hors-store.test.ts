/**
 * Le logement de la réserve (MyEdO/game#5302, MyEdO/game#5474) : un membre de la réserve logé à un établissement de la
 * carte de l'état y vit le temps qui passe comme le groupe engagé à sa scène : il mange la pitance de l'établissement,
 * il y est veillé par les veilleurs de la scène de l'établissement (`PlaceService.scene`) et par qui y loge depuis le
 * début du jour, et il dort sous son toit ; le repos et sa qualité se lisent sur l'établissement, dans la carte de l'état
 * sauvée avec la partie ; le verbe refuse un logement qu'il ne saurait servir, et la sauvegarde garde le logement.
 */
import { describe, expect, it } from 'vitest';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { texteDe } from '../engine/journal.testkit';
import { itemFromTrappingById } from '../engine/items';
import { isRation } from '../engine/provisions';
import { contractDisease } from '../engine/disease';
import { aubeApresNuits, dawnMinute, dayIndex, MINUTES_PER_DAY } from '../engine/clock';
import { deFixe } from '../engine/dice.testkit';
import { blessuresDeBase, blessuresSurLeProfil } from '../engine/combattantDeTest.testkit';
import type { Combatant } from '../engine/types';
import { ENTREES_DU_BANC, catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { draineCascade } from './cascade.testkit';
import { arena } from './mapSpec';
import { registerScene, resetSceneRegistry } from './monde/registreDesScenes';
import type { Scene, SceneEntity } from './monde/scene';
import { avecLaCompagnie, avecLaPosition, placeDuHeros, reserveDuGroupe, reserveDuHeros } from './compagnies';
import { premierTour } from './tourDeCampagne';
import type { ProfilDeCompagnie } from './profilsDeCompagnie';
import type { IdDeCompagnie } from './designations';
import { hasCondition } from '../engine/conditions';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { chargerLaSave, lireSave, snapshotSave } from './persistance/save';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { installerLeReserviste, serviceDuLieu } from './lieuDeLaReserve';
import { surfaceTientLaMain } from './modalArbiter';
import { creerPartie } from './partie';
import type { Jeu } from './etat';
import { DESIGNATIONS } from './designations';
import type { MapPlace, OffreDAuberge, PlaceService, ReposDAuberge, WorldMap } from './worldMap';
import { attachMutation } from '../engine/corruption';
import { makeRNG } from '../engine/dice';
import { findMutationById } from '../data';
import { datasetArray, setDataset } from '../data/overrides';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { idDeFixtureSousCatalogue } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { cleDuNoeud, type RefDeLieu } from '../data/schemas/grammaire/lieu';
import { etablissementDeTest, lieuDeTest } from '../engine/lieuDeTest.testkit';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { t } from '../i18n';

const SOURCE = { book: 'livre-de-base', page: 302 };
const GUERISON = [{ id: 'guerison', advances: 10, characteristic: 'intelligence' as const }];

/** Les sortes d'établissement de la suite : un hébergement, et une échoppe qui ne loge personne. */
const HEBERGEMENT = 'hebergement-de-test';
const ECHOPPE = 'echoppe-de-test';
const CATALOGUE = catalogueAvec({
  'lieux-services.json': [
    { id: HEBERGEMENT, type: 'lieux-services', label: 'Hébergement de test', hebergement: true },
    { id: ECHOPPE, type: 'lieux-services', label: 'Échoppe de test' },
  ],
});
const ENTREES = { ...ENTREES_DU_BANC, catalogue: CATALOGUE };
const sorte = (id: string) => ({ id: idDeFixtureSousCatalogue('serviceDeLieu', id, undefined, CATALOGUE) });

/** Un héros à 40 d'Endurance (Bonus 4) et trois rations au sac. */
const hero = (id: string, p: Partial<Combatant> = {}): Combatant =>
  (blessuresSurLeProfil({
    id, label: id, kind: 'heros',
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 40, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 35, sociabilite: 30 },
    wounds: blessuresDeBase(12), advantage: 0, conditions: [], skills: [], talents: [],
    weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    items: ['r1', 'r2', 'r3'].map((uid) => ({ ...itemFromTrappingById('ration', idsDeTest)!, uid, enc: 0 })),
    ...p,
  }) as Combatant);

const malade = (id: string, p: Partial<Combatant> = {}) => hero(id, { diseases: [contractDisease('infection-mineure', deFixe(1), { incubation: 0, duration: 6 })!], ...p });
const blesse = (id: string) => hero(id, { wounds: blessuresDeBase(12, 3) });
const rations = (h: Combatant) => (h.items ?? []).filter(isRation).length;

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

const offre = (id: 'commune' | 'chambre' | 'repas', brass = 0, risque?: OffreDAuberge['risque']) =>
  ({ id, prix: { brass }, ...(risque ? { risque } : {}), source: SOURCE });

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
const RELAIS = etablissement('relais', { quality: 'normale', offres: [offre('chambre'), offre('repas')] }, 'scene-du-relais');
const ETABLISSEMENTS: PlaceService[] = [
  RELAIS,
  etablissement('chambre', { offres: [offre('chambre')] }),
  etablissement('village', { offres: [offre('repas')] }),
  etablissement('logis', { offres: [offre('commune')] }, 'scene-du-logis'),
  etablissement('annexe', { offres: [offre('commune')] }),
  etablissement('auberge-payante', { offres: [offre('repas', 2)] }),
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
  const banc = ouvrirLeBanc({ catalogue: CATALOGUE, etat: { tientUneReserve: true } });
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
const dernier = (banc: Banc) => texteDe(banc.getState().journal[banc.getState().journal.length - 1]);
const qualiteServie = (s: Pick<Jeu, 'compagnies' | 'worldMap'>, id: string) => {
  const m = reserveDuHeros(s, id)!.membre;
  return serviceDuLieu(m.heros, m.lieu!.noeud, s.worldMap, CATALOGUE).nuit.quality;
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
      etablissement('masure', { quality: 'pietre', offres: [offre('commune'), offre('repas')] }),
      etablissement('palais', { quality: 'grande', offres: [offre('commune'), offre('repas')] }),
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

  it('un catalogue sans aube laisse créer, faire vivre et sauvegarder une partie sans couchage de réserve', () => {
    const phases = [...datasetArray('calendarPhases')];
    setDataset('calendarPhases', phases.filter(({ id }) => id !== 'aube'));
    try {
      const banc = bancALaReserve([hero('temoin')], []);
      banc.getState().avancerLeTemps(MINUTES_PER_DAY);
      expect(rations(banc.getState().party[0])).toBe(2);
      expect(typeof lireSave(sauverLeBanc(banc), null)).toBe('object');
    } finally {
      setDataset('calendarPhases', phases);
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

  it('un membre à Guérison logé au même établissement depuis le début du jour veille le malade ; installé en cours de jour, ou à un autre établissement du même lieu, il ne compte pas (LDB 09 l.265)', () => {
    const banc = bancALaReserve([hero('temoin')], [malade('malade'), hero('soignant', { skills: GUERISON })]);
    banc.getState().installerLeMembre('malade', a('logis'));
    banc.getState().installerLeMembre('soignant', a('logis'));
    banc.getState().avancerLeTemps(MINUTES_PER_DAY);
    draineCascade(banc.getState);
    expect(dureeDe(membre(banc, 'malade').heros)).toBe(4 * MINUTES_PER_DAY);

    const tard = bancALaReserve([hero('temoin')], [malade('malade'), hero('soignant', { skills: GUERISON })]);
    tard.getState().installerLeMembre('malade', a('logis'));
    tard.setState({ gameTime: 60 });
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

  it('la récupération à l’aube roule le candidat d’office dans la bande que le membre joue (LDB 18 l.296)', () => {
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
      expect(active()?.kind).toBe('recuperation');
      expect(active()?.participants).toMatchObject([
        { id: 'membre', interactive: true, result: null },
        { id: 'candidat', interactive: false, result: expect.any(Object) },
      ]);
      expect(snapshotSave(partie.etat(), 'test').tirage).toBe(rng.graine());
      const resultatDuCandidat = active()?.participants?.[1].result;

      partie.envoyer({ type: 'jetLancer', args: ['cascadeEnBande', 'membre'] });
      expect(active()?.participants?.[0].result).toBeTruthy();
      expect(active()?.participants?.[1].result).toEqual(resultatDuCandidat);
      partie.envoyer({ type: 'jetValider', args: ['cascade'] });

      expect(active()?.kind).not.toBe('recuperation');
      for (const id of ['membre', 'candidat']) {
        expect(reserveDuHeros(partie.etat(), id)!.membre.heros.wounds.current).toBeGreaterThan(3);
      }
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
    expect(dureeDe(membre(banc, 'patient').heros)).toBe(4 * MINUTES_PER_DAY);
    expect(dureeDe(banc.getState().party[0])).toBe(4 * MINUTES_PER_DAY);
  });

  it('le verbe refuse un héros hors de la réserve, un nœud que la carte de l’état ne porte pas et un établissement qui fait payer', () => {
    const banc = bancALaReserve([hero('temoin')], [hero('membre')]);
    const refus: [string, RefDeLieu, string][] = [
      ['temoin', a('auberge-payante'), t('pf.horsDeLaReserve')],
      ['membre', a('nulle-part'), t('carte.refus.lieuInconnu', { lieu: 'nulle-part' })],
      ['membre', { lieu: lieuDeTest('ailleurs') }, t('carte.refus.lieuInconnu', { lieu: 'ailleurs' })],
      ['membre', a('auberge-payante'), t('reserve.lieuPayant', { lieu: 'auberge-payante' })],
    ];
    for (const [id, logement, message] of refus) {
      const avant = banc.getState().compagnies;
      banc.getState().installerLeMembre(id, logement);
      expect(dernier(banc)).toBe(message);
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
    const service = serviceDuLieu(m.heros, m.lieu!.noeud, etat.worldMap, CATALOGUE);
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
    expect(lire((s) => { (s.data.worldMap!.places[0].services![0] as { rest: unknown }).rest = { quality: 'BOGUS', offres: 42 }; })).toBe('sceneInvalide');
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

  it('la salle commune expose aux risques de son offre le membre qui y dort, même sans repas, et la bande de Contagion le résout (ACE 04 l.247)', () => {
    const asile = etablissement('asile', { offres: [offre('commune', 0, { maladie: { id: 'courante-galopante' }, pourcent: 100 })] });
    const banc = bancALaReserve([hero('temoin')], [hero('dormeur')], carteDeTest([asile]));
    banc.getState().installerLeMembre('dormeur', a('asile'));
    banc.getState().avancerLeTemps(MINUTES_PER_DAY);
    const contagion = banc.getState().pendingCascade?.participants.find((e) => e.kind === 'contagion');
    expect((contagion?.participants ?? []).map((p) => p.id)).toEqual(['dormeur']);
    draineCascade(banc.getState);
  });

  it('le risque du repas est tiré à minuit et celui du couchage à l’aube, chacun une fois', () => {
    const risque = { maladie: { id: 'courante-galopante' }, pourcent: 100 } as const;
    const asile = etablissement('asile', { offres: [offre('commune', 0, risque), offre('repas', 0, risque)] });
    const banc = bancALaReserve([hero('temoin')], [hero('dormeur')], carteDeTest([asile]));
    const contagions = () => banc.getState().pendingCascade?.participants.find((s) => s.kind === 'contagion')?.participants ?? [];
    const arrivee = MINUTES_PER_DAY - 1;
    banc.getState().avancerLeTemps(arrivee);
    banc.getState().installerLeMembre('dormeur', a('asile'));

    banc.getState().avancerLeTemps(1);
    expect(contagions().map((r) => [r.id, r.meta?.contagionRestante])).toEqual([['dormeur', 0]]);
    draineCascade(banc.getState, 200, () => 1);

    const aube = aubeApresNuits(arrivee, 1);
    banc.getState().avancerLeTemps(aube - MINUTES_PER_DAY);
    expect(contagions().map((r) => [r.id, r.meta?.contagionRestante])).toEqual([['dormeur', 0]]);
    draineCascade(banc.getState, 200, () => 1);

    banc.getState().avancerLeTemps(1);
    expect(contagions()).toEqual([]);
  });

  it('le temps émet pour le membre le début du jour, et le réveil à celui qui a dormi sous un toit seulement', () => {
    const desespere = (id: string) => hero(id, { traits: [{ id: 'desespoir' }] });
    const sporadique = hero('sporadique');
    attachMutation(sporadique, { ...findMutationById('haine-sporadique')!, roll: 1 }, makeRNG(7));
    const banc = bancALaReserve([hero('temoin')], [desespere('aLAbri'), hero('temoinAbri'), desespere('auVillage'), hero('temoinVillage'), sporadique]);
    for (const id of ['aLAbri', 'temoinAbri']) banc.getState().installerLeMembre(id, a('relais'));
    for (const id of ['auVillage', 'temoinVillage']) banc.getState().installerLeMembre(id, a('village'));
    banc.getState().avancerLeTemps(MINUTES_PER_DAY);
    draineCascade(banc.getState);
    expect(extenue(membre(banc, 'aLAbri').heros) - extenue(membre(banc, 'temoinAbri').heros)).toBe(1);
    expect(extenue(membre(banc, 'auVillage').heros) - extenue(membre(banc, 'temoinVillage').heros)).toBe(0);
    expect(banc.getState().journal.some((e) => texteDe(e).includes('gagne le Trait'))).toBe(true);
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

describe('le repos posé à un établissement de la carte de l’état', () => {
  it('change la qualité servie au membre qui y loge, et la carte rechargée la garde', () => {
    const banc = bancALaReserve([hero('temoin')], [hero('membre')]);
    banc.getState().installerLeMembre('membre', a('relais'));
    const partie = creerPartie(banc.getState(), ENTREES);
    try {
      expect(qualiteServie(partie.etat(), 'membre')).toBe('normale');
      expect(partie.poserLeReposDeLEtablissement(a('relais'), { quality: 'grande', offres: [offre('chambre'), offre('repas')] }).refus).toBeUndefined();
      expect(qualiteServie(partie.etat(), 'membre')).toBe('grande');
      const lue = lireSave(JSON.stringify(snapshotSave(partie.etat(), '2026-12-02T00:00:00Z')), null, CATALOGUE);
      if (typeof lue === 'string') throw new Error(lue);
      expect(qualiteServie(chargerLaSave(lue, CATALOGUE).etat, 'membre')).toBe('grande');
    } finally { partie.fermer(); }
  });

  it('refuse un nœud que la carte ne porte pas, un établissement qui fait payer ou n’offre aucun toit, et la borne due d’un séjour passé au même établissement', () => {
    const banc = bancALaReserve([hero('temoin')], [blesse('blesse')]);
    banc.getState().installerLeMembre('blesse', a('relais'));
    banc.getState().avancerLHorloge(aubeApresNuits(0, 1));
    banc.getState().installerLeMembre('blesse', a('village'));
    expect(membre(banc, 'blesse').sejoursPasses?.map((s) => s.noeud)).toEqual([a('relais')]);
    const partie = creerPartie(banc.getState(), ENTREES);
    try {
      const repos = { quality: 'grande' as const, offres: [offre('chambre'), offre('repas')] };
      expect(partie.poserLeReposDeLEtablissement(a('nulle-part'), repos).refus).toBe(t('carte.refus.lieuInconnu', { lieu: 'nulle-part' }));
      expect(partie.poserLeReposDeLEtablissement(a('chambre'), { offres: [offre('chambre', 2)] }).refus).toBe(t('reserve.lieuPayant', { lieu: 'chambre' }));
      expect(partie.poserLeReposDeLEtablissement(a('chambre'), { offres: [offre('repas')] }).refus).toBe(t('reserve.lieuACiel', { lieu: 'chambre' }));
      expect(partie.poserLeReposDeLEtablissement(a('relais'), repos).refus).toBe(t('jet.ferme.etapesDues'));
      expect(partie.etat().worldMap).toEqual(carteDeTest());
    } finally { partie.fermer(); }
  });
});

/** Un profil de pilotage dont la période passe la suite : la compagnie de l'IA ne recrute ni ne bouge. */
const PILOTE: ProfilDeCompagnie = { effectif: 1, recrues: [], periode: 10_000_000, recompense: { bareme: 'seance/bonne' } };

/** Le banc de `bancALaReserve` sous le catalogue `catalogue`, la compagnie du groupe posée au lieu de la suite
 *  (`avecLaPosition`), qui tient en réserve `reserve`. */
function bancAuLieu(party: Combatant[], reserve: Combatant[], catalogue: Catalogue = CATALOGUE): Banc {
  const banc = ouvrirLeBanc({ catalogue, etat: { tientUneReserve: true, profilsDeCompagnie: { pilote: PILOTE } } });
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
      tourDeCampagne: { ...premierTour(0, 1), trajets: { [id]: { route: 'route', depuis: { lieu: LIEU }, vers: { lieu: AUTRE_LIEU }, depart: 0, heures: 8, H: 8, arrivee: 10 * MINUTES_PER_DAY, aConfronterDepuis: 0 } } },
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

  it.each([
    ['active, le membre de l’IA vit sur le pays : un repas, aucune ration, aucune Faim', true, [3, 0, 0]],
    ['désactivée, le membre de l’IA mange une ration de son sac', false, [2, 0, 1]],
  ] as const)('compagnies-vivent-sur-le-pays %s ; le membre sans logement de la compagnie du groupe mange toujours son sac', (_cas, active, jourDeLIA) => {
    const banc = bancAuLieu([hero('temoin')], [hero('du-groupe')], catalogueDuBanc({ 'compagnies-vivent-sur-le-pays': active }));
    compagnieDeLIA(banc, [hero('de-l-ia')]);
    banc.getState().avancerLeTemps(MINUTES_PER_DAY);
    draineCascade(banc.getState);
    const ia = herosDe(banc, 'de-l-ia');
    expect([rations(ia), ia.hunger?.days ?? 0, ia.regimeDeBord?.joursSansVivreFrais], 'rations, jours de Faim, jours sans repas frais').toEqual(jourDeLIA);
    expect(rations(herosDe(banc, 'du-groupe'))).toBe(2);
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
    compagnieDeLIA(banc, [hero('malade', { diseases: [contractDisease('infection-mineure', deFixe(1), { incubation: 1, duration: 6 })!] })]);
    if (logement) expect(installerLeReserviste(banc.getState, banc.setState, 'malade', logement, 'toutes')).toBeNull();
    banc.getState().avancerLeTemps(MINUTES_PER_DAY);
    expect(herosDe(banc, 'malade').diseases![0].phase, 'les symptômes se sont déclarés').toBe('active');
    expect(banc.getState().journal.map(texteDe)).toContain(t('dz.symptomsOnset', { name: 'malade', disease: refLabel('maladies', { id: 'infection-mineure' }, undefined, CATALOGUE) }));
    expect(surfaceTientLaMain(banc.getState())).toBe(false);
  });
});
