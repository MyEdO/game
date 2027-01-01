/** Le lieu, ses établissements et la réserve qui y loge, de `reserve-au-lieu.hors-store.test.ts`. MyEdO/game#5302 */
import { itemFromTrappingById } from '../engine/items/gabarit';
import { elanFixe } from '../engine/elan.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { isRation } from '../engine/items/inventaire';
import { contractDisease } from '../engine/disease';
import { enJours, MALADIES_DE_TEST } from '../engine/maladie.testkit';
import { blessuresDeBase, blessuresSurLeProfil } from '../engine/combattantDeTest.testkit';
import type { Combatant } from '../engine/types';
import { ENTREES_DU_BANC, ouvrirLeBanc, type Banc } from './banc.testkit';
import { arena } from './mapSpec';
import { registerScene } from './monde/registreDesScenes';
import type { Scene, SceneEntity } from './monde/scene';
import { reserveDuGroupe, reserveDuHeros } from './compagnies';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { serviceDuLieu } from './lieuDeLaReserve';
import { creerPartie } from './partie';
import type { Jeu } from './etat';
import type { MapPlace, CouchageDAuberge, PlaceService, ReposDAuberge, WorldMap } from './worldMap';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { idDeFixtureSousCatalogue, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { type RefDeLieu } from '../data/schemas/grammaire/lieu';
import { etablissementDeTest, lieuDeTest } from '../engine/lieuDeTest.testkit';

const SOURCE = { book: 'livre-de-base', page: 302 };
export const GUERISON = [{ id: 'guerison', advances: 10, characteristic: 'intelligence' as const }];

/** Les sortes d'établissement de la suite : un hébergement, et une échoppe qui ne loge personne. */
const HEBERGEMENT = 'hebergement-de-test';
const ECHOPPE = 'echoppe-de-test';
export const CASERNE = 'caserne-de-test';
/** Un hébergement dont le niveau 1 sert une grande chambre. */
export const HEBERGEMENT_A_NIVEAUX = 'hebergement-a-niveaux-de-test';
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
export const catalogueDuLieu = (composition?: Parameters<typeof catalogueAvec>[1]) => catalogueAvec({
  'lieux-services.json': [
    { id: HEBERGEMENT, type: 'lieux-services', label: 'Hébergement de test', hebergement: true },
    {
      id: HEBERGEMENT_A_NIVEAUX, type: 'lieux-services', label: 'Hébergement à niveaux de test', hebergement: true,
      niveaux: [{ price: { montant: { brass: 0 }, payeur: 'groupe' }, apporte: { rest: { qualiteDuRepos: 'grande' } }, source: SOURCE }],
    },
    { id: ECHOPPE, type: 'lieux-services', label: 'Échoppe de test' },
    { id: CASERNE, type: 'lieux-services', label: 'Caserne de test', nourritLesSiens: true },
  ],
  'maladies.json': [...MALADIES_DE_TEST, maladieATestQuotidien('maladie-difficile-de-test', 'difficile'), maladieATestQuotidien('maladie-tres-difficile-de-test', 'tresDifficile')],
}, composition);
export const CATALOGUE = catalogueDuLieu();
export const ENTREES = { ...ENTREES_DU_BANC, catalogue: CATALOGUE };
const sorte = (id: string) => ({ id: idDeFixtureSousCatalogue('serviceDeLieu', id, undefined, CATALOGUE) });

/** Un héros à 40 d'Endurance (Bonus 4) et trois rations au sac. */
export const hero = (id: string, p: Partial<Combatant> = {}): Combatant =>
  (blessuresSurLeProfil({
    id, label: id, camp: 'groupe',
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 40, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 35, sociabilite: 30 },
    wounds: blessuresDeBase(12), advantage: elanFixe(0), conditions: [], skills: [], talents: [],
    weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    items: ['r1', 'r2', 'r3'].map((uid) => ({ ...itemFromTrappingById('ration', idsDeTest)!, uid, enc: 0 })),
    ...p,
  }) as Combatant);

export const malade = (id: string, p: Partial<Combatant> = {}) => hero(id, { diseases: [contractDisease('infection-de-test', { incubation: 'instant', duration: enJours(6) })!], ...p });
/** Un blessé dont le Test de récupération réussit : la nuit au logis ne lui rend rien d'autre. LDB 18 l.294 */
export const blesse = (id: string) => hero(id, { wounds: blessuresDeBase(12, 3), skills: [{ id: 'resistance', advances: 60, characteristic: 'endurance' }] });
export const rations = (h: Combatant) => (h.items ?? []).filter((i) => isRation(i)).length;

/** Une sœur de la scène à Guérison, qui veille les malades. */
const SOEUR: SceneEntity = {
  kind: 'personnage', id: 'soeur', pos: { x: 8, y: 5 }, veilleLesMalades: true,
  statblock: { type: 'statblock', label: 'Sœur', char: { intelligence: 40 }, skills: [{ id: 'guerison', value: 55 }] },
};

/** Une scène construite par la suite, enregistrée au registre, où se tiennent les entités `entites`. */
export function sceneDeTest(id: string, entites: SceneEntity[] = []): Scene {
  const base = arena({ id, label: id });
  return registerScene({ ...base, entities: [...base.entities, ...entites] });
}

export const couchage = (id: 'commune' | 'chambre' | 'repas', brass = 0, risque?: CouchageDAuberge['risque']) =>
  ({ id, price: { brass }, ...(risque ? { risque } : {}), source: SOURCE });

/** Le lieu de la carte de la suite, et la place où il mène. */
export const LIEU = lieuDeTest('lieu-de-test');
export const AUTRE_LIEU = lieuDeTest('autre-lieu');
/** Le logement à l'établissement `id` du lieu de la suite. */
export const a = (id: string, lieu = LIEU): Required<RefDeLieu> => ({ lieu, etablissement: etablissementDeTest(id) });

/** Un établissement `id`, nommé par son id, de sorte `kind`, au repos `rest`, dont la scène est `scene`. */
export function etablissement(id: string, rest?: ReposDAuberge, scene?: string, kind = HEBERGEMENT): PlaceService {
  return { id: etablissementDeTest(id), kind: sorte(kind), label: id, ...(rest ? { rest } : {}), ...(scene ? { scene: { id: scene } } : {}) };
}

export const placeDeTest = (id: MapPlace['id'], services: PlaceService[]): MapPlace =>
  ({ id, label: id, pos: { x: 50, y: 50 }, scene: { id: `place-${id}` }, services });

/** Les établissements de la suite : le relais (chambre et repas offerts, la sœur veille à sa scène), la chambre, le
 *  village (repas sans couchage), le logis (salle commune), l'auberge payante, l'asile (salle commune à risque), l'échoppe. */
const RELAIS = etablissement('relais', { qualiteDuRepos: 'normale', couchages: [couchage('chambre'), couchage('repas')] }, 'scene-du-relais');
export const ETABLISSEMENTS: PlaceService[] = [
  RELAIS,
  etablissement('chambre', { couchages: [couchage('chambre')] }),
  etablissement('village', { couchages: [couchage('repas')] }),
  etablissement('logis', { couchages: [couchage('commune')] }, 'scene-du-logis'),
  etablissement('annexe', { couchages: [couchage('commune')] }),
  etablissement('auberge-payante', { couchages: [couchage('repas', 2)] }),
  etablissement('echoppe', undefined, undefined, ECHOPPE),
];

/** La carte de la suite : son lieu et ses établissements, et un autre lieu sans établissement. */
export const carteDeTest = (services: PlaceService[] = ETABLISSEMENTS): WorldMap => ({
  id: 'carte-de-test', label: 'Carte de test', routes: [], places: [placeDeTest(LIEU, services), placeDeTest(AUTRE_LIEU, [])],
});

/** La scène du relais, où veille la sœur. */
export const sceneDuRelais = () => sceneDeTest('scene-du-relais', [SOEUR]);

/** Un banc d'un jeu qui tient une réserve, sur la carte `carte`, dont le groupe engagé est `party`, la compagnie du
 *  groupe tenant en réserve `reserve`, à la minute 0. */
export function bancALaReserve(party: Combatant[], reserve: Combatant[], carte = carteDeTest()): Banc {
  const banc = ouvrirLeBanc({ catalogue: CATALOGUE });
  const [c] = banc.getState().compagnies;
  banc.setState({
    party, gameTime: 0, lastUpkeepDay: 0, derniereAubeDeLaReserve: -1, pendingCascade: null, worldMap: carte,
    compagnies: [{ ...c, reserve: reserve.map((heros) => ({ heros, lieu: null })) }],
  });
  return banc;
}

/** Recharge la sauvegarde du banc sur le banc, sous le catalogue de la suite. */
export function recharger(banc: Banc): void {
  chargerSurLeBanc(banc, sauverLeBanc(banc));
  banc.recomposer(CATALOGUE);
}

export function partieAvecUnCandidat(reserve: Combatant[], candidat: Combatant) {
  const banc = bancALaReserve([hero('temoin')], reserve);
  banc.getState().creerLaCompagnie('Candidats');
  const [groupe, candidats] = banc.getState().compagnies;
  banc.setState({ compagnies: [groupe, { ...candidats, reserve: [{ heros: candidat, lieu: null }] }] });
  return creerPartie(banc.getState(), { ...ENTREES, cadence: 'manuel' });
}

export const membre = (banc: Banc, id: string) => reserveDuGroupe(banc.getState()).find((m) => m.heros.id === id)!;
export const dureeDe = (h: Combatant) => h.diseases![0].minutesLeft;
export const extenue = (h: Combatant) => (h.conditions ?? []).find((c) => c.id === 'extenue')?.value ?? 0;
/** Le refus du dernier geste, dit à l’écran (`refuserGeste`). */
export const dernier = (banc: Banc) => banc.getState().refus?.raison;
export const qualiteServie = (s: Jeu, id: string) => {
  const m = reserveDuHeros(s, id)!.membre;
  return serviceDuLieu(m.heros, m.lieu!.noeud, { ...s, catalogue: CATALOGUE }).nuit.quality;
};
