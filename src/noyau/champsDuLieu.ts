/** Les champs d’un lieu, d’une route et d’une région. */
import { type EncounterDef } from './monde/scene';
import { estUneCoqueNavale } from './monde/coqueDeCampagne';
import { mapPlaceSchema, mapRouteSchema } from '../data/schemas/defs-scenes/worldmap';
import { regionSchema } from '../data/schemas/grammaire/region';
import { type DecorDeCarte } from '../data/schemas/grammaire/decor';
import { couchageDAubergeSchema } from '../data/schemas/grammaire/hebergement';
import { ambitionSchema, etapeDAmbitionSchema } from '../data/schemas/grammaire/campagne';
import { indiceSchema, indiceStadeSchema, type Ambition, type Indice } from '../data/schemas/defs-scenes/narratif';
import { ETAPES, STADES, idFrais } from '../data/schemas/defs-scenes/ecritures-du-narratif';
import { type ChoixDuContexte } from './codex/editFields';
import { travelModeLabels, vehicleTravel } from '../engine/travel';
import { t } from '../i18n';
import { marcheNeuf, offreNeuve, peripetieNeuve, portNeuf, siegeNeuf } from './worldMapEdit';
import { dansLaRegion, estUnHebergement, resolvePortRef, type MapPlace, type MapRoute, type PlaceService, type Region } from './worldMap';
import { type CheminsOfferts, type Segment } from './edition/formulaire';
import { collectionDuCatalogue, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { apportDuNiveau, litLaBenediction } from '../engine/croissances';
import { auRangNeuf, type CadreDuPorteur, champsDesElements, champsSauf, poseNeuf } from './sceneEditLecture';

/** Les champs d'une rencontre que son formulaire offre entiers. */
const CHAMPS_DE_LA_RENCONTRE: CheminsOfferts = [['victoryCondition'], ['onVictory'], ['onDefeat'], ['auRound'], ['camps'], ['surprise'], ['embuscade'], ['maneuverability'], ['threat'], ['terrain'], ['banRanged'], ['siege'], ['seulMeneur'], ['rixe'], ['dangereuse'], ['butinDesVaincus'], ['couvre'], ['adversaire'], ['depart'], ['grappins'], ['deroute']];

/** #3606, #4227 */
export function champsDeLaRencontre(enc: EncounterDef, { scene, catalogue }: CadreDuPorteur): CheminsOfferts {
  const entites = new Map(scene.entities.map((e) => [e.id, e]));
  return [...CHAMPS_DE_LA_RENCONTRE, ...(enc.members ?? []).flatMap((m, i) => {
    const champs: CheminsOfferts = [['members', i, 'mount'], ['members', i, 'ridesEntityId'], ['members', i, 'ops']];
    return m.navireDeCampagne || (m.camp === 'groupe' && estUneCoqueNavale(entites.get(m.entityId.id), catalogue))
      ? [...champs, ['members', i, 'navireDeCampagne']]
      : champs;
  })];
}

/** Les champs qu'offre le formulaire d'un lieu : chacun de son schéma, hors de son identifiant, de sa position sur la
 *  carte (`pos`, donnée spatiale), de ses établissements et de ses points d'intérêt ; de chacun de ses établissements, à
 *  son rang, son nom, son accès réservé (`champsDAcces`), son tenant, sa réserve au bien d'un héros, ses factions présentes, sa scène, ses offres et, s'il est tiré, ses étapes parties (`tirageDEtablissementSchema`), son type et son identifiant posés à sa création
 *  (`etablissementAjoute`), son niveau si sa sorte se développe, son ravitaillement en plus si son niveau en apporte
 *  (`apportDuNiveau`, Lustria 87 l.127), sa Bénédiction si sa sorte la lit (`litLaBenediction`, Lustria 86 l.82), son dieu
 *  si elle le lit aussi ou si elle est consacrée (LDB 40 l.50), les
 *  issues de son évasion si sa sorte est une prison (DSLF 095 l.19-27), et, s'il héberge
 *  (`estUnHebergement`), la qualité de son repos et, de chacun de ses couchages déclarés, à son rang, chaque champ hors de
 *  son identifiant, le couchage s'ajoutant et se retirant par ses écrivains (`couchageAjoute`, `couchageRetire`) ; de chacun de
 *  ses points d'intérêt, à son rang, son icône et, s'il mène à une scène, son nom, sa position posée au plan, sa cible
 *  par son écrivain (`ciblerPoi`). #3606 #4277 MyEdO/game#5474 MyEdO/game#5484 */
export const CHAMPS_DE_LA_CALE_SECHE = ['constructeurDeBateaux', 'materiauxCaleSeche'] as const;
const CHAMPS_DU_LIEU = champsSauf(mapPlaceSchema, ['id', 'pos', 'services', 'poi', ...CHAMPS_DE_LA_CALE_SECHE]);
const CHAMPS_DU_COUCHAGE = champsSauf(couchageDAubergeSchema, ['id']);
/** De chacun des couchages d'auberge déclarés `couchages` d'un repos au chemin `repos`, à son rang, chaque champ hors de son
 *  identifiant (`CHAMPS_DU_COUCHAGE`) : ceux d'un établissement (`champsDuLieu`) et ceux de la scène. #4277 #5149 */
export const champsDesCouchages = (repos: Segment[], couchages: readonly unknown[] | undefined): CheminsOfferts =>
  (couchages ?? []).flatMap((_, j) => CHAMPS_DU_COUCHAGE.map(([cle]) => [...repos, 'couchages', j, cle]));
/** Les niveaux que la sorte de l'établissement `sv` déclare (`lieux-services.json`). */
const niveauxDeLaSorte = (sv: PlaceService, catalogue: Catalogue) => entreeDe('lieuxServices', sv.kind.id, catalogue)?.niveaux ?? [];
export function champsDuLieu(lieu: MapPlace, { catalogue }: CadreDuPorteur): CheminsOfferts {
  return [
  ...CHAMPS_DU_LIEU,
  ...(lieu.amarrage === 'cale-seche' ? CHAMPS_DE_LA_CALE_SECHE.map((champ) => [champ]) : []),
  ...(lieu.services ?? []).flatMap((sv, i) => [
    ['services', i, 'label'],
    ['services', i, 'hostLine'],
    ['services', i, 'adapteDe'],
    ['services', i, 'when'],
    ['services', i, 'refus'],
    ['services', i, 'tenant'],
    ['services', i, 'bienDeHeros'],
    ['services', i, 'presences'],
    ['services', i, 'scene'],
    ['services', i, 'echelon'],
    ...(sv.echelon ? [['services', i, 'savoirVivre'], ['services', i, 'habitue'], ['services', i, 'accueil']] : []),
    ['services', i, 'offres'],
    ...(sv.tirage ? [['services', i, 'tirage', 'parties']] : []),
    ...(niveauxDeLaSorte(sv, catalogue).length ? [['services', i, 'niveau']] : []),
    ...(apportDuNiveau(sv, catalogue) > 0 ? [['services', i, 'ravitaillementEnPlus']] : []),
    ...(litLaBenediction(sv.kind.id, catalogue) ? [['services', i, 'benediction'], ['services', i, 'dieu']] : entreeDe('lieuxServices', sv.kind.id, catalogue)?.consacre ? [['services', i, 'dieu']] : []),
    ...(['prison', 'maitre'].includes(entreeDe('lieuxServices', sv.kind.id, catalogue)?.geole ?? '') ? [['services', i, 'evasion']] : []),
    ...(estUnHebergement(sv, catalogue) ? [['services', i, 'rest', 'qualiteDuRepos'], ...champsDesCouchages(['services', i, 'rest'], sv.rest?.couchages)] : []),
  ]),
  ...(lieu.poi ?? []).flatMap((p, i) => [...(p.sceneId ? [['poi', i, 'label']] : []), ['poi', i, 'icon']]),
];
}

/** Les champs qu'offre le formulaire d'une route : chacun de son schéma, hors de son identifiant, de ses extrémités et
 *  de son sens, que pose sa liaison (`lierLieux`). #3606 */
export const CHAMPS_DE_LA_ROUTE = champsSauf(mapRouteSchema, ['id', 'a', 'b', 'from', 'points']);

/** Les champs d'une région que pose un geste au pointeur, son contour (donnée spatiale, tracé au pointeur) et son plan
 *  (donné par « Donner un plan », son symbole glissé au pointeur) : hors de son formulaire, chacun se retire par son
 *  retrait déclaré. MyEdO/game#5490 MyEdO/game#4277 */
export const CHAMPS_POSES_DE_LA_REGION = ['contour', 'plan'] as const satisfies readonly (keyof Region)[];

/** Les champs qu'offre le formulaire d'une région : chacun de son schéma, hors de son identifiant, que change son
 *  renommage, et de ses champs posés au pointeur (`CHAMPS_POSES_DE_LA_REGION`) ; d'une région à plan, s'y ajoute le motif
 *  de son symbole (`plan.motif`). MyEdO/game#5490 MyEdO/game#4277 MyEdO/game#7024 */
export const CHAMPS_DE_LA_REGION = champsSauf(regionSchema, ['id', ...CHAMPS_POSES_DE_LA_REGION]);

/** Les deux tenues d'une région, dont le schéma n'admet qu'une : poser l'une retire l'autre. MyEdO/game#7563 */
const TENUES_DE_LA_REGION: readonly Segment[] = ['tenant', 'chefLieu'] as const satisfies readonly (keyof Region)[];
export function exclusDeLaRegion([champ]: readonly Segment[], valeur: unknown): CheminsOfferts {
  return (valeur !== undefined && TENUES_DE_LA_REGION.includes(champ) ? TENUES_DE_LA_REGION.filter((tenue) => tenue !== champ).map((tenue) => [tenue]) : []);
}
/** Les champs du terrain nu du décor au chemin `decor` de son porteur : son milieu et la provenance de celui-ci.
 *  MyEdO/game#7466 */
export const champsDuTerrainNu = (...decor: string[]) => (['milieu', 'provenanceDuMilieu'] as const satisfies readonly (keyof DecorDeCarte)[]).map((champ) => [...decor, champ]);

/** Les choix du contexte d'une région `region` au chemin `chemin` : de sa parente, chaque région de la carte qui ne la
 *  contiendrait pas par ses parentes, ni elle-même ni l'une de ses sous-régions (`dansLaRegion`), posée entière
 *  (`{ id }`) ou par son identifiant. MyEdO/game#5490 */
export function choixDeLaRegion(region: Region, chemin: readonly Segment[], { projet }: CadreDuPorteur): readonly ChoixDuContexte[] | undefined {
  if (chemin[0] !== 'parent') return undefined;
  const carte = { regions: projet.worldMap?.regions };
  return (carte.regions ?? []).filter((r) => !dansLaRegion(carte, region.id, r)).map((r) => ({ valeur: chemin.length > 1 ? r.id : { id: r.id }, libelle: r.label, refus: null }));
}

/** Les points d'entrée de la scène `id` du cadre `cadre`, chacun par son nom. */
const entreesDeLaScene = (id: string | undefined, { projet }: CadreDuPorteur): readonly ChoixDuContexte[] =>
  Object.keys(projet.scenes.find((sc) => sc.id === id)?.entryPoints ?? {}).map((nom) => ({ valeur: nom, libelle: nom, refus: null }));

/** Les profils neufs qu'un lieu reçoit à son port et à son marché absents (`portNeuf`, `marcheNeuf`), chacun son libellé. */
const PROFILS_NEUFS_DU_LIEU = {
  port: { neuf: portNeuf, libelle: 'ecran.editeur.lieu.portNeuf' },
  market: { neuf: marcheNeuf, libelle: 'ecran.editeur.lieu.marcheNeuf' },
} as const;

/** Les ports du catalogue qu'un lieu reçoit à son port absent : chaque port de l'Index (`navalPorts`), son profil
 *  entier tiré du catalogue (`resolvePortRef`). MDG 78-81 */
const portsDuCatalogue = (cat: Catalogue): readonly ChoixDuContexte[] =>
  collectionDuCatalogue('navalPorts', cat).map((p) => ({ valeur: resolvePortRef({ navalPort: { id: p.id } }, cat), libelle: `${p.label} (${p.region})`, refus: null }));

/** Les offres d'un établissement (`PlaceService.offres`). */
const OFFRES = ['offres'] as const;

/** Les sièges du gouvernement d'un lieu (`Gouvernement.sieges`). */
const SIEGES = ['sieges'] as const;

/** Les choix que le contexte de l'établissement `sv` pose au chemin `chemin` de sa donnée : à ses offres absentes, puis au
 *  rang qui suit sa dernière offre, l'offre neuve que ses offres laissent libre (`offreNeuve`), par son identifiant. #5476 */
function choixDesOffres(sv: PlaceService | undefined, chemin: readonly Segment[]): readonly ChoixDuContexte[] | undefined {
  const offres = sv?.offres ?? [];
  const neuve = offreNeuve(offres);
  if (chemin.length === 1 && chemin[0] === OFFRES[0]) return sv?.offres ? undefined : [{ valeur: [neuve], libelle: neuve.id, refus: null }];
  return auRangNeuf(chemin, OFFRES, offres.length) ? poseNeuf(neuve) : undefined;
}

/** Les choix que le contexte du lieu `lieu` pose au chemin `chemin` de sa donnée : au niveau d'un établissement, chaque
 *  niveau que sa sorte déclare (`niveauxDeLaSorte`) ; à son point d'entrée, ceux de sa scène (`entreesDeLaScene`) ; à
 *  son port ou à son marché absent, son profil neuf (`PROFILS_NEUFS_DU_LIEU`), et, au port, chaque port du catalogue
 *  (`portsDuCatalogue`) ; au rang qui suit le dernier siège de son gouvernement, le siège neuf (`siegeNeuf`). #3606 ;
 *  MyEdO/game#5479 */
export function choixDuLieu(lieu: MapPlace, chemin: readonly Segment[], cadre: CadreDuPorteur): readonly ChoixDuContexte[] | undefined {
  const [cle, ...reste] = chemin;
  const service = cle === 'services' && typeof reste[0] === 'number' ? lieu.services?.[reste[0]] : undefined;
  if (service && reste.length === 2 && reste[1] === 'niveau') {
    return niveauxDeLaSorte(service, cadre.catalogue).map((_, k) => ({ valeur: k + 1, libelle: t('codex.fiche.niveauN', { n: k + 1 }), refus: null }));
  }
  if (cle === 'services' && typeof reste[0] === 'number') return choixDesOffres(service, reste.slice(1));
  const sieges = lieu.gouvernement?.sieges ?? [];
  if (cle === 'gouvernement' && auRangNeuf(reste, SIEGES, sieges.length)) return poseNeuf(siegeNeuf(sieges));
  if (reste.length) return undefined;
  if (cle === 'entry') return entreesDeLaScene(lieu.scene.id, cadre);
  if ((cle !== 'port' && cle !== 'market') || lieu[cle] !== undefined) return undefined;
  const { neuf, libelle } = PROFILS_NEUFS_DU_LIEU[cle];
  return [{ valeur: neuf(), libelle: t(libelle), refus: null }, ...(cle === 'port' ? portsDuCatalogue(cadre.catalogue) : [])];
}

/** Les lieux d'où part un billet de la route `route` (`routeBilletSchema.depuis`) : son lieu de départ si elle est à sens
 *  unique (`from`), sinon chacune de ses extrémités, chacun posé entier (`{ id }`) ou par son identifiant (`id`, `cle`). */
const departsDuBillet = (route: MapRoute, cle: Segment | undefined, { projet }: CadreDuPorteur): readonly ChoixDuContexte[] =>
  (route.from ? [route.from] : [route.a, route.b]).map(({ id }) => ({ valeur: cle === undefined ? { id } : id, libelle: projet.worldMap?.places.find((p) => p.id === id)?.label ?? id, refus: null }));

/** Les modes de la route `route` que retient `retenu`, chacun à son libellé (`travelModeLabels`). */
function modesDeLaRoute(route: MapRoute, cat: Catalogue, retenu: (mode: string) => boolean = () => true): ChoixDuContexte[] {
  const libelles = travelModeLabels(cat);
  return route.modes.filter(retenu).map((mode) => ({ valeur: mode, libelle: libelles[mode] ?? mode, refus: null }));
}

/** Les modes de voyage catalogués ou réservés, hors des doublons de la route. */
const modesDeVoyage = (route: MapRoute, rang: number, cat: Catalogue): ChoixDuContexte[] =>
  Object.entries(travelModeLabels(cat))
    .filter(([mode]) => mode === route.modes[rang] || !route.modes.some((m) => m === mode))
    .map(([valeur, libelle]) => ({ valeur, libelle, refus: null }));

/** Les clés des prix d'un billet en `mode` (`prixParClasseSchema`) : chaque classe de passage de son véhicule. */
const classesDuBillet = (mode: Segment, cat: Catalogue): ChoixDuContexte[] =>
  (typeof mode === 'string' ? vehicleTravel(mode, cat)?.classes ?? [] : []).map((c) => ({ valeur: c.id, libelle: c.label, refus: null }));

/** Les routes que la suite du billet en `mode` de la route `route` couvre au rang `rang` : chaque autre route de la carte
 *  qui offre ce mode, hors de celles que sa suite couvre déjà, la courante restant offerte, chacune nommée par ses
 *  extrémités. EDO 09 l.65 */
function suitesDuBillet(route: MapRoute, mode: Segment, rang: number, { projet }: CadreDuPorteur): ChoixDuContexte[] {
  const carte = projet.worldMap;
  const suite = route.billets?.[mode]?.suite ?? [];
  const nom = (ref: { id: string }) => carte?.places.find((p) => p.id === ref.id)?.label ?? ref.id;
  return (carte?.routes ?? [])
    .filter((r) => r.id !== route.id && r.modes.some((m) => m === mode) && (r.id === suite[rang] || !suite.includes(r.id)))
    .map((r) => ({ valeur: r.id, libelle: `${nom(r.a)} → ${nom(r.b)}`, refus: null }));
}

/** Les choix que le contexte d'un billet de la route `route`, en `mode`, pose sous lui au chemin `reste` : ses départs
 *  (`departsDuBillet`) ; les routes de sa suite (`suitesDuBillet`) ; les clés de son prix et de celui de chaque palier
 *  de son marchandage (`classesDuBillet`). EDO 09 l.65 */
function choixDuBillet(route: MapRoute, mode: Segment, reste: readonly Segment[], cadre: CadreDuPorteur): readonly ChoixDuContexte[] | undefined {
  const [cle, ...sous] = reste;
  if (cle === 'depuis' && (sous.length === 0 || (sous.length === 1 && sous[0] === 'id'))) return departsDuBillet(route, sous[0], cadre);
  if (cle === 'price' && !sous.length) return classesDuBillet(mode, cadre.catalogue);
  if (cle === 'suite' && sous.length === 1 && typeof sous[0] === 'number') return suitesDuBillet(route, mode, sous[0], cadre);
  const [paliers, rang, prix, ...plus] = sous;
  return cle === 'marchandage' && paliers === 'paliers' && typeof rang === 'number' && prix === 'price' && !plus.length ? classesDuBillet(mode, cadre.catalogue) : undefined;
}

/** Les choix que le contexte de la route `route` pose au chemin `chemin` de sa donnée : chacun de ses modes
 *  (`modesDeVoyage`) ; les clés de ses billets, chacun
 *  de ses modes à passage payant (`vehicleTravel`), et sous l'un d'eux, ceux du billet (`choixDuBillet`) ; les clés de
 *  sa vitesse, chacun de ses modes ; au rang qui suit sa dernière péripétie, la péripétie neuve (`peripetieNeuve`) ; à
 *  son embuscade, de son point d'entrée, ceux de sa scène (`entreesDeLaScene`), de sa rencontre, chaque rencontre de sa
 *  scène. #3606 */
export function choixDeLaRoute(route: MapRoute, chemin: readonly Segment[], cadre: CadreDuPorteur): readonly ChoixDuContexte[] | undefined {
  const [ambush, cle, ...reste] = chemin;
  if (ambush === 'billets') return cle === undefined ? modesDeLaRoute(route, cadre.catalogue, (mode) => vehicleTravel(mode, cadre.catalogue) !== undefined) : choixDuBillet(route, cle, reste, cadre);
  if (ambush === 'speed') return cle === undefined ? modesDeLaRoute(route, cadre.catalogue) : undefined;
  if (ambush === 'modes' && typeof cle === 'number' && !reste.length) return modesDeVoyage(route, cle, cadre.catalogue);
  if (ambush === 'perils' && cle === (route.perils?.length ?? 0) && !reste.length) {
    const neuve = peripetieNeuve();
    return [{ valeur: neuve, libelle: neuve.label, refus: null }];
  }
  if (ambush !== 'ambush' || reste.length) return undefined;
  const id = route.ambush?.scene.id;
  if (cle === 'entry') return entreesDeLaScene(id, cadre);
  if (cle !== 'encounter') return undefined;
  return (cadre.projet.scenes.find((sc) => sc.id === id)?.encounters ?? []).map((e) => ({ valeur: e.id, libelle: e.id, refus: null }));
}

/** Les champs qu'offre le formulaire d'un indice : chacun de son schéma hors de son identifiant et de ses stades, et
 *  ceux de ses stades (`champsDesElements`). */
export function champsDeLIndice(indice: Indice): CheminsOfferts {
  return [...champsSauf(indiceSchema, ['id', 'stades']), ...champsDesElements(STADES, indiceStadeSchema, indice.stades)];
}

/** Les choix que le contexte de l'indice `indice`, dans le cadre `cadre`, pose au chemin `chemin` de sa donnée : au rang
 *  qui suit son dernier stade, le stade neuf, d'identifiant frais (`idFrais`), à prose vide (`NarratifEditor`, `addStade`) ;
 *  à un de ses renvois (`refs`), chaque autre indice de son narratif, hors de ceux qu'il renvoie déjà, le courant restant
 *  offert. #3606 */
export function choixDeLIndice(indice: Indice, chemin: readonly Segment[], { projet: { narratif } }: CadreDuPorteur): readonly ChoixDuContexte[] | undefined {
  if (auRangNeuf(chemin, STADES, indice.stades.length)) return poseNeuf({ id: idFrais('stade', indice.stades), prose: '' });
  const [refs, rang, ...reste] = chemin;
  if (refs !== 'refs' || typeof rang !== 'number' || reste.length) return undefined;
  const poses = indice.refs ?? [];
  return narratif.indices
    .filter((i) => i.id !== indice.id && (i.id === poses[rang] || !poses.includes(i.id)))
    .map((i) => ({ valeur: i.id, libelle: i.titre || i.id, refus: null }));
}

/** Les champs qu'offre le formulaire d'une Ambition : chacun de son schéma hors de son identifiant et de ses étapes, et
 *  ceux de ses étapes (`champsDesElements`). MyEdO/game#7019 */
export function champsDeLAmbition(ambition: Ambition): CheminsOfferts {
  return [...champsSauf(ambitionSchema, ['id', 'etapes']), ...champsDesElements(ETAPES, etapeDAmbitionSchema, ambition.etapes)];
}

/** Le choix que le contexte de l'Ambition `ambition`, dans le cadre `cadre`, pose au rang qui suit sa dernière étape :
 *  l'étape neuve, d'identifiant frais parmi les étapes de toutes les Ambitions du narratif (`idFrais`), soldée toujours.
 *  MyEdO/game#7019 */
export function choixDeLAmbition(ambition: Ambition, chemin: readonly Segment[], { projet: { narratif } }: CadreDuPorteur): readonly ChoixDuContexte[] | undefined {
  if (!auRangNeuf(chemin, ETAPES, ambition.etapes.length)) return undefined;
  return poseNeuf({ id: idFrais('etape', ambition.etapes, narratif.ambitions.flatMap((a) => a.etapes)), desc: t('ecran.editeur.narratif.etapeNeuve'), quand: { kind: 'always' } });
}
