/** Le banc de la réserve laissée à un lieu : ses hébergements, ses membres, sa carte. */
import { elanFixe } from '../engine/elan.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { isRation } from '../engine/items/inventaire';
import { MINUTES_PER_DAY } from '../engine/clock';
import { deDeLaPartie, deSelonLaPlage, desEnSuite } from '../engine/dice.testkit';
import { blessuresDeBase, blessuresSurLeProfil } from '../engine/combattantDeTest.testkit';
import type { Combatant } from '../engine/types';
import { ouvrirLeBanc, type Banc, ENTREES_DU_BANC } from './banc.testkit';
import { draineCascade } from './cascade.testkit';
import { avecLaCompagnie, avecLaPosition, reserveDuGroupe, reserveDuHeros } from './compagnies';
import type { ProfilDeCompagnie } from './profilsDeCompagnie';
import type { IdDeCompagnie } from './designations';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { serviceDuLieu } from './lieuDeLaReserve';
import type { Jeu } from './etat';
import type { MapPlace, CouchageDAuberge, PlaceService, ReposDAuberge, WorldMap } from './worldMap';
import { poserBattleRng, seedBattleRng } from './battleRng';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { idDeFixtureSousCatalogue, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { type RefDeLieu } from '../data/schemas/grammaire/lieu';
import { etablissementDeTest, lieuDeTest } from '../engine/lieuDeTest.testkit';
import type { Scene, SceneEntity } from './monde/scene';
import { arena } from './mapSpec';
import { contractDisease } from '../engine/disease';
import { creerPartie } from './partie';
import { enJours, MALADIES_DE_TEST } from '../engine/maladie.testkit';
import { registerScene } from './monde/registreDesScenes';

const SOURCE = { book: 'livre-de-base', page: 302 };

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
/** Un blessé dont le Test de récupération réussit : la nuit au logis ne lui rend rien d'autre. LDB 18 l.294 */
export const blesse = (id: string) => hero(id, { wounds: blessuresDeBase(12, 3), skills: [{ id: 'resistance', advances: 60, characteristic: 'endurance' }] });
export const rations = (h: Combatant) => (h.items ?? []).filter((i) => isRation(i)).length;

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

export const membre = (banc: Banc, id: string) => reserveDuGroupe(banc.getState()).find((m) => m.heros.id === id)!;
export const qualiteServie = (s: Jeu, id: string) => {
  const m = reserveDuHeros(s, id)!.membre;
  return serviceDuLieu(m.heros, m.lieu!.noeud, { ...s, catalogue: CATALOGUE }).nuit.quality;
};

/** Un profil de pilotage dont la période passe la suite : la compagnie de l'IA ne recrute ni ne bouge. */
const PILOTE: ProfilDeCompagnie = { effectif: 1, recrues: [], periode: 10_000_000, recompense: { bareme: 'seance/bonne' } };

/** Le banc de `bancALaReserve` sous le catalogue `catalogue`, la compagnie du groupe posée au lieu de la suite
 *  (`avecLaPosition`), qui tient en réserve `reserve`. */
export function bancAuLieu(party: Combatant[], reserve: Combatant[], catalogue: Catalogue = CATALOGUE): Banc {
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
export function compagnieDeLIA(banc: Banc, membres: Combatant[]): IdDeCompagnie {
  banc.getState().creerLaCompagnie('Bande de l’IA', 'pilote');
  const { id } = banc.getState().compagnies[banc.getState().compagnies.length - 1];
  banc.setState((s) => ({ compagnies: avecLaCompagnie(s.compagnies, id, (c) => ({ ...c, reserve: membres.map((heros) => ({ heros, lieu: null })) })) }));
  return id;
}

export const herosDe = (banc: Banc, id: string) => reserveDuHeros(banc.getState(), id)!.membre.heros;
export const recuperationsDe = (banc: Banc, id: string) =>
  banc.getState().pendingCascade?.participants.filter((s) => s.kind === 'recuperation' && s.actorId === id).length ?? 0;
export const saigne = (id: string) => hero(id, { wounds: blessuresDeBase(12, 0), fate: 0, conditions: [{ id: 'hemorragique', value: 1 }, { id: 'inconscient', value: 1 }] });
export const ration = (uid: string) => ({ ...itemFromTrappingById('ration', idsDeTest)!, uid, enc: 0 });
/** Un campeur sans ration, à Survie en extérieur (Intelligence 30, 40 Augmentations). */
export const campeur = (id: string, p: Partial<Combatant> = {}) => hero(id, { items: [], skills: [{ id: 'survie-en-exterieur', advances: 40, characteristic: 'intelligence' }], ...p });
/** Les Tests de Survie en extérieur du journal du banc (le Test du camp) : leur réussite. */
export const campsDe = (banc: Banc) => banc.getState().journal.flatMap((e) =>
  (e.sorte === 'jet' && 'teste' in e.camp.sujet && e.camp.sujet.teste.skill?.id === 'survie-en-exterieur' ? [e.reussi] : []));

/** Un campeur sans ration ni Augmentation, d'Intelligence `intelligence` : sa valeur de Survie en extérieur. */
export const campeurA = (id: string, intelligence: number, p: Partial<Combatant> = {}) =>
  hero(id, { items: [], characteristics: { ...hero('x').characteristics, intelligence }, ...p });
/** Les Tests de Survie en extérieur (`camp`) et de Résistance Intermédiaire (`resistance`) du journal du banc, dans leur
 *  ordre : le genre, le testeur et la cible. */
export const testsDuCamp = (banc: Banc) => banc.getState().journal.flatMap((e): [genre: 'camp' | 'resistance', nom: string | null, cible: number][] => {
  if (e.sorte !== 'jet' || !('teste' in e.camp.sujet)) return [];
  const { teste, difficulte } = e.camp.sujet;
  if (teste.skill?.id === 'survie-en-exterieur') return [['camp', e.camp.nom, e.camp.cible]];
  return teste.skill?.id === 'resistance' && difficulte === 'intermediaire' ? [['resistance', e.camp.nom, e.camp.cible]] : [];
});
/** `testsDuCamp`, sans la cible. */
export const testeursDuCamp = (banc: Banc) => testsDuCamp(banc).map(([genre, nom]) => [genre, nom]);
/** Le dé de la partie, posé le temps de `corps` : chaque d100 rend la face suivante de `d100`, et lève au-delà ; tout
 *  autre dé rend sa borne basse. */
export function sousLesDes<T>(d100: readonly number[], corps: () => T): T {
  const suite = desEnSuite(d100);
  poserBattleRng(deDeLaPartie(deSelonLaPlage((min, max) => (max === 100 ? suite.int(min, max) : min))));
  try { return corps(); } finally { seedBattleRng(1); }
}
/** Joue et draine la première aube et le minuit suivant de la compagnie de l'IA aux membres `membres`, sous les d100 `d100` et le
 *  catalogue `catalogue`. */
export function campe(membres: Combatant[], d100: readonly number[], catalogue?: Catalogue): Banc {
  const banc = bancAuLieu([hero('temoin')], [], catalogue);
  compagnieDeLIA(banc, membres);
  sousLesDes(d100, () => {
    banc.getState().laisserPasserLeTemps(MINUTES_PER_DAY);
    draineCascade(banc.getState);
  });
  return banc;
}

export const GUERISON = [{ id: 'guerison', advances: 10, characteristic: 'intelligence' as const }];
export const ENTREES = { ...ENTREES_DU_BANC, catalogue: CATALOGUE };

export const malade = (id: string, p: Partial<Combatant> = {}) => hero(id, { diseases: [contractDisease('infection-de-test', { incubation: 'instant', duration: enJours(6) })!], ...p });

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

/** La scène du relais, où veille la sœur. */
export const sceneDuRelais = () => sceneDeTest('scene-du-relais', [SOEUR]);

export function partieAvecUnCandidat(reserve: Combatant[], candidat: Combatant) {
  const banc = bancALaReserve([hero('temoin')], reserve);
  banc.getState().creerLaCompagnie('Candidats');
  const [groupe, candidats] = banc.getState().compagnies;
  banc.setState({ compagnies: [groupe, { ...candidats, reserve: [{ heros: candidat, lieu: null }] }] });
  return creerPartie(banc.getState(), { ...ENTREES, cadence: 'manuel' });
}
export const dureeDe = (h: Combatant) => h.diseases![0].minutesLeft;
export const extenue = (h: Combatant) => (h.conditions ?? []).find((c) => c.id === 'extenue')?.value ?? 0;
/** Le refus du dernier geste, dit à l’écran (`refuserGeste`). */
export const dernier = (banc: Banc) => banc.getState().refus?.raison;
