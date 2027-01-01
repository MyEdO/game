/**
 * Les cartes, les factions et les parties que les suites du tour de campagne partagent.
 */
import { afterAll, beforeAll, expect } from 'vitest';
import { ouvrirLeLancement, type JeuOuvert, type PartieAuGroupe } from './hote/partie';
import { rouverteChangee } from './hote/sauvegardes.testkit';
import { auSiege } from './hote/geste.testkit';
import { bibliothequeDeLHote, remplacerLaBibliotheque } from './hote/catalogue';
import { BIBLIOTHEQUE } from './data/_racines-vivantes.generated';
import { factionDeTest, FACTIONS_DES_CRANS, GUILDE, LIGUE, LIVRE_DES_FACTIONS } from './engine/factionsDeTest.testkit';
import { catalogueDeTest, idDeFixtureSousCatalogue } from './data/schemas/catalogue/catalogueDeTest.testkit';
import { etablissementDeTest, lieuDeTest } from './engine/lieuDeTest.testkit';
import { lancementDuProjet } from './noyau/lancementDeScenario';
import { emptyNarratif } from './noyau/monde/campaignNarratif';
import { compagnieParId, herosPlaces, reserveDuHeros } from './noyau/compagnies';
import { bourseOf, withBourseMoney } from './engine/bourse';
import { toBrass } from './engine/money';
import { itemFromTrappingById } from './engine/items/gabarit';
import { idsDeTest } from './engine/idsDeTest.testkit';
import { nomDe } from './engine/nom';
import { garanti } from './lib/garanti';
import { t } from './i18n';
import type { Combatant, SkillInstance } from './engine/types';
import { skillCharacteristicById } from './engine/character';
import type { EntreeDuJournal } from './engine/journal';
import type { RaisonDuRefus } from './engine/raisonsDuRefus';
import type { WorldMap } from './noyau/worldMap';
import { ordreDeLIA } from './noyau/tourDeCampagne/forces';
import type { OrdreDeCampagne } from './noyau/tourDeCampagne/etat';
import { A, B, COMBAT_DE_ROUTE, CONQUERANTS, D, E, ENTREES, REGLES, JEU, LIEUX, carte, poser, sceneDu } from './noyau/tourDeCampagne.testkit';
import { avecSesReprises } from './tourAuSiege.testkit';
import type { ProfilDeCompagnie } from './noyau/profilsDeCompagnie';

const VIDE = catalogueDeTest({});

/** Une faction alliée de la ligue, et une sans relation, la neutre. MyEdO/game#5958 */
export const ALLIEE = factionDeTest('alliee-de-fixture');

export const NEUTRE = factionDeTest('neutre-de-fixture');

/** Une faction hostile à la guilde et à la ligue. MyEdO/game#6081 */
export const RIVALE = factionDeTest('rivale-de-fixture');

/** Une faction alliée de la seule alliée, et une alliée de la ligue et de la rivale. MyEdO/game#7129 */
export const ARRIERE = factionDeTest('arriere-alliee-de-fixture');

export const AMBIGUE = factionDeTest('ambigue-de-fixture');

const FACTIONS = [
  ...LIVRE_DES_FACTIONS['factions.json'],
  { type: 'factions', id: RIVALE, label: 'La rivale', source: { book: 'livre-de-base', page: 1 }, relations: [{ faction: { id: GUILDE }, attitude: 'hostile' }, { faction: { id: LIGUE }, attitude: 'hostile' }] },
  { type: 'factions', id: ALLIEE, label: 'L’alliée', source: { book: 'livre-de-base', page: 1 }, relations: [{ faction: { id: LIGUE }, attitude: 'allie' }] },
  { type: 'factions', id: NEUTRE, label: 'La neutre', source: { book: 'livre-de-base', page: 1 } },
  { type: 'factions', id: ARRIERE, label: 'L’arrière-alliée', source: { book: 'livre-de-base', page: 1 }, relations: [{ faction: { id: ALLIEE }, attitude: 'allie' }] },
  { type: 'factions', id: AMBIGUE, label: 'L’ambiguë', source: { book: 'livre-de-base', page: 1 }, relations: [{ faction: { id: LIGUE }, attitude: 'allie' }, { faction: { id: RIVALE }, attitude: 'allie' }] },
  ...FACTIONS_DES_CRANS,
] as const;

/** Les véhicules à passage de la fixture (MyEdO/game#5894) : le bateau fluvial, à voile (Spécialisation chaland) et à
 *  avirons, deux classes et une coque ; le coche et le carrosse, routiers au même Déplacement, le carrosse plus cher. */
export const BATEAU = idDeFixtureSousCatalogue('vehicle', 'bateau-de-fixture', undefined, VIDE);

export const COCHE = idDeFixtureSousCatalogue('vehicle', 'coche-de-fixture', undefined, VIDE);

export const CARROSSE = idDeFixtureSousCatalogue('vehicle', 'carrosse-de-fixture', undefined, VIDE);

/** La bête de selle de la fixture et son profil de monture (EDOC 041 l.13-92), M 7. */
export const DESTRIER = idDeFixtureSousCatalogue('creature', 'destrier-de-fixture', undefined, VIDE);

const SOURCE_DE_FIXTURE = { book: 'livre-de-base', page: 306 } as const;

const routier = (id: string, label: string, brassPerKm: number) =>
  ({ id, type: 'vehicles', label, source: SOURCE_DE_FIXTURE, voies: [{ voie: { id: 'terrestre' } }], travel: { movement: 6, classes: [{ id: `place-de-${id}`, label: 'Place', brassPerKm }] } });

const VEHICULES = [
  {
    id: BATEAU, type: 'vehicles', label: 'Bateau de fixture', source: SOURCE_DE_FIXTURE,
    travel: { movement: 8, classes: [{ id: 'cabine-de-fixture', label: 'Cabine', brassPerKm: 5 }, { id: 'pont-de-fixture', label: 'Pont', brassPerKm: 2 }] },
    hull: { char: { endurance: 45, B: 60 }, bodyShape: 'vehicule', footprint: 2 }, voies: [{ voie: { id: 'fluvial' }, m: 8 }],
    manoeuvre: 0, ship: { crew: 4, longueurM: 20 }, propulsions: [{ propulsion: { id: 'voile' }, m: 3, crew: 3, spec: 'chaland' }, { propulsion: { id: 'avirons' }, m: 3, crew: 4 }],
  },
  routier(COCHE, 'Coche de fixture', 1),
  routier(CARROSSE, 'Carrosse de fixture', 3),
];

const CREATURES = [{
  id: DESTRIER, type: 'creatures', label: 'Destrier de fixture', source: SOURCE_DE_FIXTURE,
  char: { M: 7, 'capacite-de-combat': 25, 'capacite-de-tir': null, force: 30, endurance: 45, initiative: 20, agilite: 30, dexterite: null, intelligence: 10, 'force-mentale': 10, sociabilite: 20, B: 24 },
  traits: [{ id: 'dresse-monture' }, { id: 'taille', arg: 'grande' }], optionals: [], skills: [], talents: [], trappings: [], spells: [],
}];

const MONTURES = [{ id: 'destrier-de-fixture', type: 'montures', label: 'Destrier de fixture', creatureIds: [DESTRIER], m: 7, e: 45, trot: true, encPortee: 20, source: SOURCE_DE_FIXTURE }];

let bibliotheque: ReturnType<typeof bibliothequeDeLHote>;

/** La partie du tour lancée sur la carte, le groupe vide : G1 (guilde) en B, G2 (guilde) en A, L1 (ligue) en E, de l'IA ;
 *  H, sans faction ni pilote, en D. */
export function partieDuTour(graine: number = ENTREES.graine, party: Combatant[] = []) {
  const scenes = [...LIEUX, 'route'].map((l) => sceneDu(l));
  const o = ouvrirLeLancement({ ...ENTREES, graine }, JEU, () => lancementDuProjet({ scenes, worldMap: carte(), narratif: emptyNarratif() }, party, scenes[0].id, null), () => {});
  const g1 = poser(o, 'Guilde 1', 'g1', B, GUILDE);
  const g2 = poser(o, 'Guilde 2', 'g2', A, GUILDE);
  const l1 = poser(o, 'Ligue 1', 'l1', E, LIGUE);
  const h = poser(o, 'Errants', 'h1', D, null, false);
  return { o, g1, g2, l1, h };
}

export const ou = (o: PartieAuGroupe, id: string) => compagnieParId(o.partie.etat(), id)?.position?.lieu ?? null;

export const marche = (route: number, vers: string): OrdreDeCampagne => ({ verbe: 'deplacer', route: `route-${route}`, vers: { lieu: vers as never }, mode: 'pied' });

/** Le refus que le siège de l'hôte reçoit du verbe `type`, dit à l'écran (`refuserGeste`), le tour et le journal
 *  inchangés ; `null` : le verbe ne refuse rien. */
export function refusAuSiege(o: PartieAuGroupe, type: string, args: unknown[] = []): RaisonDuRefus | null {
  const avant = o.partie.etat();
  avecSesReprises(o, auSiege(o, type, args));
  const apres = o.partie.etat();
  if (apres.refus === avant.refus) return null;
  expect(apres.tourDeCampagne, `${type} refusé change le tour`).toBe(avant.tourDeCampagne);
  expect(apres.lignesAuJournal, `${type} refusé écrit au journal`).toBe(avant.lignesAuJournal);
  return apres.refus!.raison;
}

export const [X, Y, P, Q] = ['x', 'y', 'p', 'q'].map((id) => lieuDeTest(`chemin-${id}`));

export const XY = 'route-xy';

/** X, tenu par la guilde, et Y, tenu par la ligue, reliés par la route `XY` de `km` km à pied ; 8 h de route par jour. */
export const carteDuChemin = (km: number): WorldMap => ({
  id: 'carte-du-chemin', label: 'Carte du chemin', params: { hoursPerDay: 8 },
  places: [
    { id: X, label: 'Lieu X', pos: { x: 0, y: 0 }, scene: { id: `scene-${X}` }, tenant: { faction: { id: GUILDE } } },
    { id: Y, label: 'Lieu Y', pos: { x: 10, y: 0 }, scene: { id: `scene-${Y}` }, tenant: { faction: { id: LIGUE } } },
  ],
  routes: [{ id: XY, a: { id: X }, b: { id: Y }, km, modes: ['pied'], ambush: COMBAT_DE_ROUTE }],
});

/** La partie lancée sur la carte `carte`, le groupe vide, sous les règles maison `regles`. */
export const lancerSur = (carte: WorldMap, jeuOuvert: JeuOuvert = JEU, regles: Record<string, unknown> = {}) => {
  const scenes = [...carte.places.map((p) => p.id), 'route'].map((l) => sceneDu(l));
  return ouvrirLeLancement({ ...ENTREES, regles: { ...REGLES, ...regles } } as typeof ENTREES, jeuOuvert, () => lancementDuProjet({ scenes, worldMap: carte, narratif: emptyNarratif() }, [], scenes[0].id, null), () => {});
};

/** La partie `o` du jeu `jeuOuvert` rouverte par sa sauvegarde, le Mouvement de chaque membre nommé par `mouvements`
 *  posé, un lest de l'Encombrement que nomme `lests` porté par chaque membre qu'il nomme, et trois rations sans
 *  Encombrement à chaque membre de `nourris` ; `o` fermée. */
export function avecLesMouvements(o: Pick<PartieAuGroupe, 'partie'>, mouvements: Record<string, number>, lests: Record<string, number> = {}, nourris: readonly string[] = [], jeuOuvert: JeuOuvert = JEU): PartieAuGroupe {
  const rations = (h: Combatant) => (nourris.includes(h.id) ? [1, 2, 3].map((i) => ({ ...itemFromTrappingById('ration', idsDeTest)!, uid: `ration-${i}`, enc: 0 })) : []);
  const lester = (h: Combatant): Combatant => ({ ...h, items: [...h.items ?? [], ...(h.id in lests ? [{ uid: 'lest', label: 'lest', kind: 'misc' as const, qualities: [], enc: lests[h.id], equipped: false }] : []), ...rations(h)] });
  return rouvertAvec(o, (h) => lester(h.id in mouvements ? { ...h, movement: mouvements[h.id] } : h), jeuOuvert);
}

/** La partie `o` du jeu `jeuOuvert`, lancée ou rouverte, rouverte par sa sauvegarde, chaque membre de compagnie changé par
 *  `changer` ; `o` fermée. */
export function rouvertAvec(o: Pick<PartieAuGroupe, 'partie'>, changer: (h: Combatant) => Combatant, jeuOuvert: JeuOuvert = JEU): PartieAuGroupe {
  return rouverteChangee(o, (data) => ({ ...data, compagnies: data.compagnies!.map((c) => ({ ...c, reserve: c.reserve.map((m) => ({ ...m, heros: changer(m.heros) })) })) }), jeuOuvert);
}

/** L'ordre de voyager par `XY` vers `vers` au mode `mode`, à l'allure `heuresParJour` si elle est donnée. */
export const parXY = (vers: string, heuresParJour?: number, mode = 'pied'): OrdreDeCampagne =>
  ({ verbe: 'deplacer', route: XY, vers: { lieu: vers as never }, mode, ...(heuresParJour === undefined ? {} : { heuresParJour }) });

/** Le membre `h`, la Compétence `competence` (Spécialisation `spec`) augmentée de `avances`. */
export const sachant = (competence: string, spec?: string, avances = 5) => (h: Combatant): Combatant =>
  ({ ...h, skills: [...h.skills.filter((x) => x.id !== competence), { id: competence, spec, characteristic: skillCharacteristicById(competence), advances: avances } as SkillInstance] });

/** Un fait d'Exténué posé au héros `h`, ou à quiconque sans `h` : sa valeur, sinon `null`. */
export const extenuePose = (e: EntreeDuJournal, h?: Combatant): number | null =>
  (e.sorte === 'fait' && e.fait.genre === 'etat' && (!h || e.fait.cible === h.id) && e.fait.id === 'extenue' ? e.fait.valeur : null);

/** Le jet `e` est-il un Test de marche forcée ? */
const testDeMarcheForcee = (e: EntreeDuJournal | undefined): e is Extract<EntreeDuJournal, { sorte: 'jet' }> =>
  e?.sorte === 'jet' && 'precision' in e.camp.sujet && e.camp.sujet.precision?.libelle === t('step.marcheForcee');

/** Le fait d'Exténué `i` de `journal` découle-t-il d'un Test de marche forcée ? Les faits de la marche suivent la série
 *  des Tests de la compagnie. */
const deLaMarche = (journal: readonly EntreeDuJournal[], i: number): boolean => {
  let k = i - 1;
  while (k >= 0 && extenuePose(journal[k]!) !== null) k--;
  return testDeMarcheForcee(journal[k]);
};

/** Le fait d'Exténué `i` de `journal` découle-t-il du Test de Résistance du campement ? Il suit son jet. */
export const duCamp = (journal: readonly EntreeDuJournal[], i: number): boolean => journal[i - 1]?.sorte === 'jet' && !deLaMarche(journal, i);

/** Le jeton de la Fatigue d'Encombrement de `n` Exténué, dans `marcheDe`. */
export const fatigueDe = (n: number): string => `fatigue +${n}`;

/** Le jeton du Test de marche forcée, dans `marcheDe`. */
export const TEST_DE_MARCHE = 'test de marche';

/** Le jeton des `n` Exténué de l'échec au Test de marche forcée, dans `marcheDe`. */
export const marcheForceeDe = (n: number): string => `marche +${n}`;

/** La marche du héros `h` au journal de `o`, dans l'ordre : sa Fatigue d'Encombrement, fait d'État (`fatigueDe`), son
 *  Test de marche forcée (`TEST_DE_MARCHE`) et le fait d'État de son échec (`marcheForceeDe`), sans le camp de sa
 *  compagnie (plan § 3.17, « Le camp ») ni les Exténué que la nuit lui retire. */
export const marcheDe = (o: PartieAuGroupe, h: Combatant): string[] => {
  const { journal } = o.partie.etat();
  return journal.flatMap((e, i) => {
    const n = extenuePose(e, h);
    if (n !== null) return n < 0 || duCamp(journal, i) ? [] : [deLaMarche(journal, i) ? marcheForceeDe(n) : fatigueDe(n)];
    return testDeMarcheForcee(e) && e.camp.nom === nomDe(h) ? [TEST_DE_MARCHE] : [];
  });
};

/** Le membre `id` de la partie `o`. */
export const membre = (o: PartieAuGroupe, id: string): Combatant => garanti(herosPlaces(o.partie.etat()).find((h) => h.id === id), id, 'membre');

/** L'auberge payante des compagnies : la salle commune à 8 sous de cuivre, la chambre plus chère, le repas à 3.
 *  LDB 66 l.12-16 */
export const AUBERGE_PAYANTE = etablissementDeTest('auberge-payante');

const SOURCE_DES_PRIX = { book: 'livre-de-base', page: 302 } as const;

export const couchageAPrix = (id: 'commune' | 'chambre' | 'repas', brass: number) => ({ id, price: { gold: 0, silver: 0, brass }, source: SOURCE_DES_PRIX });

/** Chaque membre au Mouvement 4, à `brass` sous de cuivre en bourse. */
export const aSous = (brass: number) => (h: Combatant): Combatant => withBourseMoney({ ...h, movement: 4 }, { gold: 0, silver: 0, brass }, idsDeTest);

/** Le logement du membre `id` de la partie `o`, et sa bourse en sous de cuivre. */
export const logementDe = (o: PartieAuGroupe, id: string) => {
  const { membre } = garanti(reserveDuHeros(o.partie.etat(), id), id, 'membre');
  return { lieu: membre.lieu?.noeud ?? null, bourse: toBrass(bourseOf(membre.heros)) };
};

/** Un profil des conquérants aux buts `buts`, à la portée `portee` en km. MyEdO/game#5956 */
export const auxButs = (buts: NonNullable<ProfilDeCompagnie['ordres']>['buts'], portee = 4): ProfilDeCompagnie => ({ ...CONQUERANTS, ordres: { buts, portee } });

/** Le jeu du tour qui déclare en outre les profils `profils`. */
export const jeuAuxProfils = (profils: Record<string, ProfilDeCompagnie>): JeuOuvert => ({ ...JEU, profilsDeCompagnie: { ...JEU.profilsDeCompagnie, ...profils } });

/** L'ordre et le motif que l'IA donne à la compagnie `id` de la partie `o`. */
export const choixDeLIA = (o: PartieAuGroupe, id: string) => ordreDeLIA(o.partie.etat(), id);

export const vise = (but: string, lieu: string) => ({ but, cible: { lieu } });

/** La chaîne de `carte` sans tenant d'auteur, A déclarant la ligue présente et B tenu par l'alliée de la ligue. */
export const carteDesRefuges = (): WorldMap => ({
  ...carte(),
  places: carte().places.map(({ tenant: _t, ...p }) => (p.id === A ? { ...p, presences: [LIGUE] } : p.id === B ? { ...p, tenant: { faction: { id: ALLIEE } } } : p)),
});

/** Les conquérants de trois recrues qui se replient sous la moitié de leur effectif. */
export const REPLIEURS: ProfilDeCompagnie = { ...CONQUERANTS, effectif: 3, recrues: [0, 1, 2].map(() => CONQUERANTS.recrues[0]), ordres: { buts: { conquerir: 1 }, portee: 4, seuilDeRepli: 1 / 2 } };

/** Les membres `morts` de la partie `o` tués, par sa sauvegarde rouverte sous le jeu `jeuOuvert`. */
export const tues = (o: PartieAuGroupe, morts: readonly string[], jeuOuvert: JeuOuvert) => rouvertAvec(o, (h) => (morts.includes(h.id) ? { ...h, dead: true } : h), jeuOuvert);

/** Le membre Inconscient à 0 Blessure. LDB 18 l.15 */
export const aTerre = (h: Combatant): Combatant => ({ ...h, wounds: { ...h.wounds, current: 0 }, conditions: [{ id: 'inconscient', value: 1 }] as never });

/** Pose la bibliothèque de fixture du tour avant la suite, et rend celle de l'hôte après elle. */
export function poserLaBibliothequeDuTour(): void {
  beforeAll(() => {
    bibliotheque = bibliothequeDeLHote();
    const plus = (fichier: 'vehicles.json' | 'creatures.json' | 'montures.json', ajouts: readonly unknown[]) => [...BIBLIOTHEQUE[fichier] as readonly unknown[], ...ajouts];
    remplacerLaBibliotheque({
      ...BIBLIOTHEQUE, 'factions.json': FACTIONS, 'vehicles.json': plus('vehicles.json', VEHICULES), 'creatures.json': plus('creatures.json', CREATURES),
      'montures.json': plus('montures.json', MONTURES),
    } as never);
  });
  afterAll(() => remplacerLaBibliotheque(bibliotheque));
}
