/**
 * Les RENCONTRES de voyage : les tables de rencontre (`tables.json`, `nature: 'rencontre'`), le choix de celles qu'un site
 * tire, par son lieu (`lieu`) et, à l'Étape, par la catégorie que tirent ses Activités (`categorie`), et le joueur unique
 * de la rangée tirée aux trois sites qui en tirent : l'Étape (`travelPostes.ts`), le jour à terre (`travelFlow.ts`) et
 * le jour sur la rivière (`riverVoyageFlow.ts`). La rangée se joue par `jouerLaRangee`, sa conséquence portée par le
 * référent des voyageurs pour eux tous. EDOC 054 l.3-54 ; LDB 51 l.208-221 ; CRB 076 l.183 ; Lustria 83 l.108, l.131
 */
import { aCoule } from './voyageEnMer/coque';
import { degreDuCiel } from '../engine/ciel';
import type { CodexTarget } from '../engine/ruleRefs';
import type { CategorieDeRencontre } from '../engine/travelEncounter';
import { compteursDeRencontreRemis } from '../engine/persistence';
import { entreeDeDonnee, entreeDeJalon, entreeDeRefus, type RecapTone } from '../engine/journal';
import { deDeLaTableTiree, facesDuDe, type DeDeTable } from '../engine/tables';
import { MODELES_DE_PROGRESSION, lieuDeLaRoute, modeleDe, type LieuDuJour, type ModeleDeProgression } from '../engine/modeleDeProgression';
import { TRAVEL_DEFAULTS } from '../engine/travel';
import { type ProfilDeVoyage } from '../engine/travelStages';
import type { Applique } from '../engine/faits';
import { collectionDuCatalogue, entreeDe, regle, regleActive, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { dataLabel } from '../data/schemas/dataLabel';
import { garanti } from '../lib/garanti';
import { memoParIdentite } from '../lib/memoParIdentite';
import { t } from '../i18n';
import type { TableStepDef } from './tableDEtape';
import { entreesDeLEmission } from './effets/journal';
import { jouerLeFlowDeLaCompagnie, refusDOuvrirLeFlow } from './effets/effets';
import { emitCombatEvent } from './combatEvents';
import { noteEvent } from './evenementDuJour';
import type { Jeu } from './etat';
import type { Get, Set } from './flowTypes';
import type { CascadeStepMeta } from './pendings/metaDEtape';
import { jouerLaRangee } from './rangeesDeTable';
import { choiceStep } from './rollSeam';
import { tableStep } from './etapesATable';
import type { BuiltCascadeStep } from './stepBrand';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';
import {
  atteintLaColonne,
  placeById,
  profilDeVoyageDeLaRoute,
  type MapRoute,
  type WorldMap,
} from './worldMap';
import { conditionCtxDe } from './bourseFlow';
import { milieuxAuSite, ouEnChemin, terrainDuSite } from './milieuxDeLaCarte';
import { trouveDans } from '../engine/milieux';
import { compagnieParId, effectifDesVoyageurs, type VoyageursDuTrajet } from './compagnies';
import { jetSurfaced, tenuParUnHumain } from './sieges';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { enPleineNature, metaDesVoyageurs, seuilDEtape, seuilPasse, trajetDEtape, voyageursDuMeta } from './voyageursDuTrajet';
import { suffixeDEtape } from './etapesDuTrajet';
import type { ActiveEffect, Combatant } from '../engine/types';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { consommerLaRelance, relanceDeTable } from '../engine/activeFlags';
import { finDEffet } from '../engine/conditions';
import { effetAgissant } from '../engine/suspension';
import { touchActors } from './combatOrParty';

/** Une table de rencontre de voyage. */
type TableDeRencontre = EntreeDuDataset<'effectTables'>;
type Partie = Jeu & CatalogueDeLaPartie;

/** Les genres d'étape que ce module déclare (table `appliers`) : le dé du jour ou de l'Étape, le choix de la table, le tirage, le choix
 *  de la rencontre parmi celles tirées, ce qu'on fait d'une rencontre annoncée. */
export const GENRES_D_ETAPE = ['rencontreDeVoyageDuJour', 'rencontreDeVoyageAuChoix', 'rencontreDeVoyage', 'rencontreRetenue', 'rencontrePrevue'] as const;
const [DU_JOUR, AU_CHOIX, RENCONTRE, RETENUE, PREVUE] = GENRES_D_ETAPE;

/** Les tables `ids`, au catalogue `cat`. */
export const tablesNommees = (ids: readonly string[], cat: Catalogue): TableDeRencontre[] => ids.map((id) => garanti(entreeDe('effectTables', id, cat), id, 'table de rencontre'));

/** La table `table` vaut-elle à l'un des `milieux` ou de leurs milieux englobés (`trouveDans`) : sans lieu, partout. */
const vautAux = (table: TableDeRencontre, milieux: readonly string[], cat: Catalogue): boolean => !table.lieu || trouveDans(milieux, [table.lieu.id], cat);

/** Les tables `ids` qui valent au lieu `lieu` : sans lieu, en tout lieu ; sinon à leur lieu, ou à l'un de ses milieux
 *  englobés (`trouveDans`). CRB 076 l.183 ; Lustria 83 l.131 */
const tablesAuLieu = (ids: readonly string[], lieu: string, cat: Catalogue): TableDeRencontre[] =>
  tablesNommees(ids, cat).filter((table) => vautAux(table, [lieu], cat));

/** Les tables d'Étape `ids` qui valent au lieu `lieu` sous la catégorie `categorie` que tirent les Activités : une table
 *  sans catégorie se tire à chaque Étape, une table catégorisée à la seule sienne. EDOC 054 l.7 ; Lustria 83 l.108 */
export function tablesDEtape(ids: readonly string[], lieu: string, categorie: CategorieDeRencontre | null, cat: Catalogue): TableDeRencontre[] {
  return tablesAuLieu(ids, lieu, cat).filter((table) => table.categorie === undefined || table.categorie === categorie);
}

/** Les rangées déjà tirées de la même rencontre, chacune à son jet, dont les voyageurs retiendront une. LSS 35 l.35 */
type JetDeRencontre = { naturel: number; effectif: number };
interface Tirees { rangees: string[]; jets: JetDeRencontre[] }
const AUCUNE: Tirees = { rangees: [], jets: [] };

/** Les rangées tirées que porte le `meta` d'une étape. */
const tireesDuMeta = (meta: CascadeStepMeta | undefined): Tirees => ({ rangees: meta?.rangees ?? [], jets: meta?.jets ?? [] });

/** D'où vient un tirage hors des routes : la table du terrain (`racine`) dont une rangée y renvoie, et si une relance l'a donné (`relance`). DSLF 113 l.32 ;
 *  DSLF 115 l.34 */
type SuiteDuTirage = { racine?: string; relance?: true };
const suiteDuMeta = (meta: CascadeStepMeta | undefined): SuiteDuTirage => ({ ...(meta?.racine ? { racine: meta.racine } : {}), ...(meta?.relance ? { relance: true as const } : {}) });

/** Le tirage de la table `table` pour les `voyageurs`, étape du monde d'id `id`, après les rangées `tirees`, son dé, d'un
 *  d100, `inverse` ou non, sa `suite` au `meta`. Lustria 83 l.80 */
function tirageDeLaTable(table: TableDeRencontre, voyageurs: VoyageursDuTrajet, id: string, inverse: boolean, tirees: Tirees = AUCUNE, suite: SuiteDuTirage = {}): BuiltCascadeStep | undefined {
  return tableStep({
    id: tirees.jets.length ? `${id}-${tirees.jets.length + 1}` : id, kind: RENCONTRE, worldOwner: true, icon: 'interface/attention', label: dataLabel(table.label),
    table: { tableId: table.id, ...(inverse && table.die && facesDuDe(deDeLaTableTiree({ die: table.die })) === 100 ? { inverse } : {}) },
    // #2097. Le tirage en attente possède l’enjeu et sa clé, même quand un choix de camp le précède.
    stake: structuredClone(garanti(table.stake, table.id, 'enjeu de la table de rencontre')),
    meta: { tirageDeRencontre: id, ...tirees, ...suite, ...(inverse ? { deInverse: true } : {}), ...metaDesVoyageurs(voyageurs) },
  });
}

/** Le référent des `voyageurs` : le premier vivant de leur effectif (`effectifDesVoyageurs`) dont les jets remontent à un
 *  siège (`jetSurfaced`), sinon le premier vivant. Lustria 83 l.131 ; MyEdO/game#7127 */
export function referentDesVoyageurs(s: Jeu, voyageurs: VoyageursDuTrajet): Combatant | undefined {
  const vivants = effectifDesVoyageurs(s, voyageurs).filter((h) => !h.dead);
  return vivants.find((h) => jetSurfaced(s, h)) ?? vivants[0];
}

/** L'étape qui tire une rencontre des `voyageurs` parmi les `tables` : le tirage de la seule, ou le choix de la table à
 *  leur référent (`referentDesVoyageurs`) quand plusieurs valent, que tranche celle du lieu quand les dés du monde tombent d'office
 *  (`ReglageDuTour.desDuMondeDOffice`) ; aucune sans table. `inverse` : le dé du tirage est inversé. Lustria 83 l.80, l.131 ; MyEdO/game#7967 */
export function etapeDeRencontre(get: Get<Partie>, voyageurs: VoyageursDuTrajet, tables: readonly TableDeRencontre[], id: string, inverse = false): BuiltCascadeStep | undefined {
  const duLieu = get().reglageDuTour?.desDuMondeDOffice ? tables.find((table) => table.lieu) : undefined;
  const seule = duLieu ?? (tables.length === 1 ? tables[0] : undefined);
  if (seule || !tables.length) return seule && tirageDeLaTable(seule, voyageurs, id, inverse);
  const referent = garanti(referentDesVoyageurs(get(), voyageurs), id, 'héros référent des voyageurs');
  return choiceStep({
    id: `${id}-choix`, kind: AU_CHOIX, actorId: referent.id, icon: 'interface/attention', label: t('step.rencontreAuChoix'),
    options: tables.map((table) => ({ key: table.id, label: dataLabel(table.label) })),
    defaultChoice: tables[0].id,
    meta: { tirageDeRencontre: id, ...(inverse ? { deInverse: true } : {}), ...metaDesVoyageurs(voyageurs) },
  });
}

/** La rangée d'un dé de rencontre où la rencontre survient. */
const SURVENUE = 'rencontre';

/** L'enjeu du dé de rencontre du jour. LDB 51 l.208 */
const ENJEU_DU_JOUR = 'route-peripetie';

/** L'enjeu du dé de rencontre de l'Étape. LSS 37 l.5 */
const ENJEU_DE_L_ETAPE = 'etape-peripetie';

/** L'enjeu du dé de rencontre d'un jour hors des routes. DSLF 113 l.5 */
const ENJEU_EN_PLEINE_NATURE = 'pleine-nature-peripetie';

/** L'id de la table du dé de rencontre de l'Étape sous le profil de voyage `profil`. */
const tableDuDeDeLEtape = (profil: string) => `rencontre-de-l-etape-${profil}`;

/** L'id de la table du dé de rencontre d'un jour hors des routes sous le profil de voyage `profil`. */
const tableDuDeEnPleineNature = (profil: string) => `rencontre-en-pleine-nature-${profil}`;

/** Le dé de l'Étape des `voyageurs` sous le `profil` de voyage qui en porte un (`cadence`), qui fait tirer l'une des
 *  `tables` à l'adresse `id`, son dé `inverse` ou non ; aucun sans table. LSS 37 l.5 ; Lustria 83 l.80 */
function deDeRencontreDeLEtape(profil: ProfilDeVoyage, voyageurs: VoyageursDuTrajet, tables: readonly TableDeRencontre[], id: string, cat: Catalogue, inverse = false): BuiltCascadeStep | undefined {
  if (!tables.length) return undefined;
  return tableStep({
    id: `${id}-de`, kind: DU_JOUR, worldOwner: true, icon: 'interface/attention', label: t('step.rencontreDeLEtape'),
    table: { tableId: tableDuDeDeLEtape(profil.id) },
    stake: stakeRef('voyage', ENJEU_DE_L_ETAPE, { values: { seuil: garanti(profil.cadence, profil.id, 'dé de rencontre').seuil } }, cat),
    meta: { enjeu: ENJEU_DE_L_ETAPE, survenue: SURVENUE, tablesDuJour: tables.map((table) => table.id), tirageDeRencontre: id, ...(inverse ? { deInverse: true } : {}), ...metaDesVoyageurs(voyageurs) },
  });
}

/** La rencontre d'une Étape des `voyageurs` parmi les `tables` du `profil` de voyage, à l'adresse `id` : à son dé s'il en a un
 *  (`cadence`), sinon à chaque Étape ; son dé `inverse` ou non. LSS 37 l.5 ; Lustria 83 l.80, l.108, l.131 */
export const rencontreDeLEtape = (get: Get, voyageurs: VoyageursDuTrajet, profil: ProfilDeVoyage, tables: readonly TableDeRencontre[], id: string, inverse = false): BuiltCascadeStep | undefined =>
  profil.cadence ? deDeRencontreDeLEtape(profil, voyageurs, tables, id, get().catalogue, inverse) : etapeDeRencontre(get, voyageurs, tables, id, inverse);

/** L'id de la table du dé du jour au dé `de` pour la face `face`. */
const tableDuDeDuJour = (de: DeDeTable, face: number) => `rencontre-du-jour-d${facesDuDe(de)}-${face}`;

/** Le dé de cadence du `voyage` d'un modèle et sa face qui fait survenir la rencontre du jour sur la route `route`
 *  (`MapRoute.perilDie`, 0 éteint) ; `undefined` sans face. LDB 51 l.208 */
function faceDuJour({ cadence }: Pick<ModeleDeProgression['voyage'], 'cadence'>, carte: WorldMap | null | undefined, route: MapRoute): { de: DeDeTable; face: number } | undefined {
  const de = deDeLaTableTiree(cadence);
  const face = route.perilDie ?? carte?.params?.perilDie ?? TRAVEL_DEFAULTS.perilDie;
  return Number.isInteger(face) && face >= 1 && face <= facesDuDe(de) ? { de, face } : undefined;
}

/** Le péril d'un jour sur la route `route` de la carte `carte` : le dé de cadence du `voyage` d'un modèle
 *  (`ModeleDeProgression.voyage`), sous sa règle optionnelle quand il en nomme une, la face de la route
 *  (`MapRoute.perilDie`, 0 éteint) qui fait survenir la rencontre, et les tables qu'elle fait tirer au lieu `lieu` ;
 *  aucun sans face, sans table ou règle éteinte. LDB 51 l.208 ; CRB 076 l.183 */
export function perilDuJour({ tablesDuJour, cadence }: ModeleDeProgression['voyage'], carte: WorldMap | null | undefined, route: MapRoute, cat: Catalogue, lieu: LieuDuJour = lieuDeLaRoute(route, cat)): { de: DeDeTable; face: number; tables: TableDeRencontre[] } | undefined {
  if (cadence.regle !== undefined && !regleActive(cadence.regle, cat)) return undefined;
  const jour = faceDuJour({ cadence }, carte, route);
  const tables = (tablesDuJour[lieu] ?? []).map((id) => garanti(entreeDe('effectTables', id, cat), id, 'table du jour'));
  return jour && tables.length ? { ...jour, tables } : undefined;
}

/** La table que le profil de voyage de la route `route` tire chaque jour (`tablesDuJour`) : la première dont le lieu est
 *  l'un des milieux du jour, la rivière, ceux du site hors-piste, ceux de toute route sinon. SYL 09 l.51-53, l.128 ;
 *  SYL 10 l.25 ; SYL 11 l.29 */
export function tableDuJourDuProfil(carte: WorldMap | null | undefined, route: MapRoute, cat: Catalogue): { table: TableDeRencontre; tirages: number; sansMarcher?: number } | undefined {
  const { tablesDuJour = [], milieuxDesRoutes } = profilDeVoyageDeLaRoute(carte, route.id, cat);
  const lieu = lieuDeLaRoute(route, cat);
  const milieux = lieu === 'riviere' ? [lieu] : route.horsPiste ? milieuxAuSite(carte, { route: route.id }, cat) : milieuxDesRoutes;
  for (const { table: { id }, ...tirage } of tablesDuJour) {
    const table = garanti(entreeDe('effectTables', id, cat), id, 'table du jour');
    if (vautAux(table, milieux, cat)) return { table, ...tirage };
  }
  return undefined;
}

/** Les rencontres hors des routes que le profil de voyage de la route `route` de la carte `carte` y tire (`enPleineNature`), prise
 *  à travers champs ou non (`contourne`) ; aucune où le dé de péril est éteint (`MapRoute.perilDie`). DSLF 113 */
export function rencontresEnPleineNature(carte: WorldMap | null | undefined, route: MapRoute, contourne: boolean | undefined, cat: Catalogue): (NonNullable<ProfilDeVoyage['enPleineNature']> & { profil: string }) | undefined {
  const nature = (route.perilDie ?? carte?.params?.perilDie) === 0 ? undefined : enPleineNature(carte, route.id, contourne, cat);
  return nature && { ...nature, profil: profilDeVoyageDeLaRoute(carte, route.id, cat).id };
}

/** Le dé de rencontre du jour des `voyageurs` hors des routes, sur la route `route` (`rencontresEnPleineNature`), qui fait tirer
 *  à l'adresse `id` la table du terrain où ils se tiennent alors (`tableDuTerrain`) ; aucun sur une route tracée. DSLF 113 l.5 */
function deEnPleineNature(get: Get<Partie>, voyageurs: VoyageursDuTrajet, route: MapRoute, id: string, contourne = trajetDEtape(get(), voyageurs)?.contourne): BuiltCascadeStep | undefined {
  const { worldMap, catalogue } = get();
  const rencontres = rencontresEnPleineNature(worldMap, route, contourne, catalogue);
  if (!rencontres) return undefined;
  return tableStep({
    id, kind: DU_JOUR, worldOwner: true, icon: 'interface/attention', label: t('step.rencontreDuJour'),
    table: { tableId: tableDuDeEnPleineNature(rencontres.profil) },
    stake: stakeRef('voyage', ENJEU_EN_PLEINE_NATURE, { values: { seuil: rencontres.cadence.seuil } }, catalogue),
    meta: { enjeu: ENJEU_EN_PLEINE_NATURE, survenue: SURVENUE, tablesDuTerrain: [...rencontres.tables], tirageDeRencontre: `${id}-table`, ...metaDesVoyageurs(voyageurs) },
  });
}

/** Les jours de marche des `voyageurs` ont-ils leurs rencontres (`rencontresDuJour`) : ceux du groupe, ou d'une compagnie qu'un joueur commande ou tient
 *  (`tenuParUnHumain`) ; aucune pour celle que l'IA pilote (`Compagnie.pilotage`), valeur maison du tour. PUR. LDB 51 l.208 ; DSLF 113 l.5 ; MyEdO/game#7135 */
export const joueSesRencontresDuJour = (s: Jeu & Partial<CatalogueDeLaPartie>, voyageurs: VoyageursDuTrajet): boolean =>
  voyageurs === 'groupe' || !compagnieParId(s, voyageurs.compagnie)?.pilotage || tenuParUnHumain(s, voyageurs.compagnie);

/** L'événement dû aux `voyageurs` (`EtatDEtape.evenementDu`), à l'adresse `id`, sur la table du terrain où ils se tiennent
 *  (`tableDuTerrain`) ; aucun où ils n'en rencontrent pas (`rencontresEnPleineNature`, `joueSesRencontresDuJour`). DSLF 118 l.48-49 */
export function evenementDuTerrain(get: Get, voyageurs: VoyageursDuTrajet, id: string): BuiltCascadeStep[] {
  const s = get();
  const trajet = trajetDEtape(s, voyageurs);
  const route = s.worldMap?.routes.find((r) => r.id === trajet?.routeId);
  const rencontres = route && joueSesRencontresDuJour(s, voyageurs) && rencontresEnPleineNature(s.worldMap, route, trajet?.contourne, s.catalogue);
  const etape = rencontres && etapeDeRencontre(get, voyageurs, tableDuTerrain(s, voyageurs, rencontres.tables), id);
  return etape ? [etape] : [];
}

/** La table des `ids` que tirent les `voyageurs` là où ils se tiennent : la première du terrain de leur chemin (`terrainDuSite`),
 *  la sans-lieu où la carte n'en dessine pas. DSLF 113 l.13-57 */
function tableDuTerrain(s: Jeu & { catalogue: Catalogue }, voyageurs: VoyageursDuTrajet, ids: readonly string[]): TableDeRencontre[] {
  const terrain = terrainDuSite(s.worldMap, ouEnChemin(s, voyageurs === 'groupe' ? undefined : voyageurs.compagnie), s.catalogue);
  return tablesNommees(ids, s.catalogue).filter((table) => vautAux(table, terrain === undefined ? [] : [terrain], s.catalogue)).slice(0, 1);
}

/** Les rencontres du jour de rang `jour` des `voyageurs` sur la route `route` : celle de la ville dont ils sortent (`rencontreDeLaVille`), puis celles
 *  de la route (`rencontresDeLaRoute`). CRB 076 l.183 */
export function rencontresDuJour(get: Get, voyageurs: VoyageursDuTrajet, jour: number, route: MapRoute, id: string): BuiltCascadeStep[] {
  const voyage = voyageDuModele(get, voyageurs);
  return voyage ? [...rencontreDeLaVille(get, voyageurs, jour, route, id), ...rencontresDeLaRoute(get, voyageurs, voyage, route, id)] : [];
}

/** Le `voyage` du modèle de progression des `voyageurs` ; aucun sans vivant. */
function voyageDuModele(get: Get<Partie>, voyageurs: VoyageursDuTrajet): ModeleDeProgression['voyage'] | undefined {
  const referent = effectifDesVoyageurs(get(), voyageurs).find((h) => !h.dead);
  return referent && modeleDe(referent).voyage;
}

/** Le dé de la ville dont les `voyageurs` sortent (`sortentDUneVille`) le jour de rang `jour` ; aucun les jours suivants. CRB 076 l.183 */
function rencontreDeLaVille(get: Get, voyageurs: VoyageursDuTrajet, jour: number, route: MapRoute, id: string): BuiltCascadeStep[] {
  const voyage = jour === 0 && sortentDUneVille(get, voyageurs) ? voyageDuModele(get, voyageurs) : undefined;
  const { catalogue, worldMap } = get();
  const enVille = voyage && perilDuJour(voyage, worldMap, route, catalogue, 'ville');
  return enVille ? deDuJour(enVille, enVille.tables, voyageurs, `${id}-ville`, catalogue) : [];
}

/** Les rencontres du jour des `voyageurs` sur la route `route` elle-même : le dé du jour sur la table qu'elle nomme (`MapRoute.rencontres`), seule ; hors des routes, le seul dé de la pleine nature (`deEnPleineNature`) ; sinon les tirages de la table de son profil de voyage (`tableDuJourDuProfil`),
 *  sinon le dé du jour du `voyage` du modèle (`perilDuJour`) ; aucune sous la règle des Étapes quand ce profil a le
 *  sien (`cadence`). LSS 37 l.7 */
function rencontresDeLaRoute(get: Get<Partie>, voyageurs: VoyageursDuTrajet, voyage: ModeleDeProgression['voyage'], route: MapRoute, id: string, contourne?: true): BuiltCascadeStep[] {
  const { catalogue, worldMap } = get();
  if (route.rencontres) return deDuJour(faceDuJour(voyage, worldMap, route), tablesNommees([route.rencontres.id], catalogue), voyageurs, id, catalogue);
  const enPleineNature = deEnPleineNature(get, voyageurs, route, id, contourne);
  if (enPleineNature) return [enPleineNature];
  const profil = profilDeVoyageDeLaRoute(worldMap, route.id, catalogue);
  if (regle('voyage-etapes', catalogue) && profil.cadence) return [];
  if (profil.tablesDuJour) {
    const duJour = tableDuJourDuProfil(worldMap, route, catalogue);
    if (!duJour) return [];
    const mode = trajetDEtape(get(), voyageurs)?.mode ?? 'pied';
    const n = mode !== 'pied' && duJour.sansMarcher !== undefined ? duJour.sansMarcher : duJour.tirages;
    return Array.from({ length: n }, (_, i) => etapeDeRencontre(get, voyageurs, [duJour.table], `${id}-${i}`)).filter((e) => e !== undefined);
  }
  const peril = perilDuJour(voyage, worldMap, route, catalogue);
  return deDuJour(peril, peril?.tables ?? [], voyageurs, id, catalogue);
}

/** La chance qu'une rencontre survienne chaque jour de route, ou chaque Étape quand leur dé y tombe : `chances` faces sur `faces`. */
export interface ChanceDeRencontre { chances: number; faces: number; par: 'jour' | 'etape' }

/** Celle des `voyageurs` sur la route `route`, prise à travers champs ou non (`contourne`) : les faces du dé de l'Étape sous la règle
 *  des Étapes, sinon celles du dé du jour, toutes quand la table se tire d'office (`rencontresDeLaRoute`) ; `null` sans rencontre.
 *  PUR. LDB 51 l.208 ; LSS 37 l.5-7 ; CRB 076 l.183 ; DSLF 113 l.5 */
export function chanceDeRencontre(s: Partie, voyageurs: VoyageursDuTrajet, route: MapRoute, contourne: true | undefined): ChanceDeRencontre | null {
  const cat = s.catalogue;
  const profil = profilDeVoyageDeLaRoute(s.worldMap, route.id, cat);
  const parEtape = !!regle('voyage-etapes', cat) && !!profil.cadence;
  const voyage = voyageDuModele(() => s, voyageurs);
  const [premiere] = parEtape || !voyage ? [] : rencontresDeLaRoute(() => s, voyageurs, voyage, route, 'apercu', contourne);
  if (!parEtape && !premiere) return null;
  const par = parEtape ? 'etape' as const : 'jour' as const;
  const tableId = parEtape ? tableDuDeDeLEtape(profil.id) : premiere?.kind === DU_JOUR ? premiere.table?.tableId : undefined;
  if (tableId === undefined) return { chances: 1, faces: 1, par };
  const { die, rows } = garanti(tablesDuDeDuJour(cat).get(tableId) ?? tablesDesCadences(cat).get(tableId), tableId, 'table du dé de rencontre');
  const { min, max } = garanti(rows.find((r) => r.id === SURVENUE), tableId, 'rangée où la rencontre survient');
  return { chances: max - min + 1, faces: facesDuDe(die), par };
}

/** Le lieu dont partent les `voyageurs` est-il d'une Taille de ville au moins (`atteintLaColonne`) ? Une ville où ils passent se
 *  tire ainsi une fois, à leur sortie, le premier jour de leur trajet. Valeur maison, le livre laisse le moment libre. CRB 076 l.183 */
function sortentDUneVille(get: Get, voyageurs: VoyageursDuTrajet): boolean {
  const s = get();
  const compagnie = voyageurs === 'groupe' ? s.compagnieDuGroupe : voyageurs.compagnie;
  const depuis = voyageurs === 'groupe' ? s.travelPlan?.fromPlaceId : s.tourDeCampagne?.trajets[compagnie]?.depuis.lieu;
  const depart = s.worldMap && depuis !== undefined ? placeById(s.worldMap, depuis) : undefined;
  return !!depart && atteintLaColonne(depart, conditionCtxDe(s, compagnie), 'ville', s.catalogue);
}

/** Les rencontres du jour de descente sur `route`, `kmFin` km parcourus au soir : celle de la ville dont il part (`rencontreDeLaVille`) et
 *  celle de chaque Étape qu'il ouvre, aux tables que le profil de voyage de la route tire à chaque Étape, sinon celles du jour (`rencontresDuJour`). Note au
 *  trajet les Étapes ouvertes. LDB 51 l.208 ; CRB 076 l.183 ; Lustria 83 l.108, l.131 */
export function rencontresDeDescente(get: Get, set: Set, route: MapRoute, kmFin: number, id: string): BuiltCascadeStep[] {
  const { catalogue, worldMap } = get();
  const plan = get().travelPlan!;
  const jour = plan.log?.length ?? 0;
  if (!plan.etapes) return rencontresDuJour(get, 'groupe', jour, route, id);
  const profil = profilDeVoyageDeLaRoute(worldMap, route.id, catalogue);
  const tables = tablesDEtape(profil.tablesDEtape ?? [], lieuDeLaRoute(route, catalogue, plan.mode), null, catalogue);
  if (!tables.length) return rencontresDuJour(get, 'groupe', jour, route, id);
  const steps = rencontreDeLaVille(get, 'groupe', jour, route, id);
  let ouvertes = plan.etapesOuvertes ?? 0;
  for (; ouvertes < plan.etapes && (ouvertes === 0 || seuilPasse(seuilDEtape(plan, ouvertes), kmFin)); ouvertes += 1) {
    const rencontre = rencontreDeLEtape(get, 'groupe', profil, tables, `${id}${suffixeDEtape(ouvertes)}`);
    if (rencontre) steps.push(rencontre);
  }
  set({ travelPlan: { ...plan, etapesOuvertes: ouvertes } });
  return steps;
}

/** Le dé du jour `jour` des `voyageurs`, qui fait tirer l'une des `tables` à l'adresse `id` ; aucun sans lui. LDB 51 l.208 ; CRB 076 l.183 */
function deDuJour(jour: { de: DeDeTable; face: number } | undefined, tables: readonly TableDeRencontre[], voyageurs: VoyageursDuTrajet, id: string, catalogue: Catalogue): BuiltCascadeStep[] {
  if (!jour) return [];
  const { de, face } = jour;
  const etape = tableStep({
    id, kind: DU_JOUR, worldOwner: true, icon: 'interface/attention', label: t('step.rencontreDuJour'),
    table: { tableId: tableDuDeDuJour(de, face) },
    stake: stakeRef('voyage', ENJEU_DU_JOUR, { values: { seuil: face } }, catalogue),
    meta: { enjeu: ENJEU_DU_JOUR, survenue: SURVENUE, tablesDuJour: tables.map((table) => table.id), tirageDeRencontre: `${id}-table`, ...metaDesVoyageurs(voyageurs) },
  });
  return etape ? [etape] : [];
}

/** Le ton d'un événement de rencontre, par la catégorie de sa table ; neutre sans elle. EDOC 054 l.7-54 */
const TON_DE_LA_CATEGORIE: Record<CategorieDeRencontre, RecapTone> = { positives: 'reussite', fortuites: 'neutre', dangereuses: 'echec' };

/** La rangée de rencontre tirée ce jour, dernier événement d'une table de rencontre (`noteEvent`) : la donnée qui cause les
 *  conséquences qu'elle joue. EDOC 054 l.54 */
export function rangeeDeRencontreDuJour(s: Jeu & { catalogue: Catalogue }): CodexTarget | undefined {
  const evenements = s.travelPlan?.evenements ?? [];
  for (let k = evenements.length - 1; k >= 0; k--) {
    if (entreeDe('effectTables', evenements[k].source.table, s.catalogue)?.nature === 'rencontre') return { category: 'effectTableRows', id: evenements[k].source.id };
  }
  return undefined;
}

/** La FAMILLE des tables tirables du dé du jour : une table par face du dé de chaque cadence des modèles de progression ;
 *  les tables de rencontre sont celles de `tables.json` (`effets/etapes.ts › tablesDeLOperation`). LDB 51 l.208 ;
 *  CRB 076 l.183 */
const tablesDuDeDuJour = memoParIdentite((_cat: Catalogue) => {
  const tables = new Map<string, TableStepDef>();
  for (const { voyage: { cadence } } of Object.values(MODELES_DE_PROGRESSION)) {
    const de = deDeLaTableTiree(cadence);
    const faces = facesDuDe(de);
    for (let face = 1; face <= faces; face++) {
      tables.set(tableDuDeDuJour(de, face), {
        label: t('step.rencontreDuJour'), die: de,
        rows: [
          ...(face > 1 ? [{ id: 'aucune-avant', min: 1, max: face - 1, label: t('tf.sansRencontre') }] : []),
          { id: SURVENUE, min: face, max: face, label: t('tf.rencontreSurvenue') },
          ...(face < faces ? [{ id: 'aucune-apres', min: face + 1, max: faces, label: t('tf.sansRencontre') }] : []),
        ],
        lines: (roll) => [roll === face ? t('tf.rencontreSurvenue') : t('tf.sansRencontre')],
      });
    }
  }
  return tables;
});

/** La table du dé de cadence `cadence`, de libellé `label` : la rencontre survient au seuil et au-delà. LSS 37 l.5 ; DSLF 113 l.5 */
const tableDeLaCadence = ({ die, seuil }: NonNullable<ProfilDeVoyage['cadence']>, label: TableStepDef['label']): TableStepDef => ({
  label, die: deDeLaTableTiree({ die }),
  rows: [
    ...(seuil > die.n ? [{ id: 'aucune-avant', min: die.n, max: seuil - 1, label: t('tf.sansRencontre') }] : []),
    { id: SURVENUE, min: seuil, max: die.n * die.sides, label: t('tf.rencontreSurvenue') },
  ],
  lines: (roll) => [roll >= seuil ? t('tf.rencontreSurvenue') : t('tf.sansRencontre')],
});

/** Les tables des dés de rencontre des profils de voyage : celui de l'Étape (`cadence`) et celui d'un jour hors des routes
 *  (`enPleineNature`). LSS 37 l.5 ; DSLF 113 l.5 */
const tablesDesCadences = memoParIdentite((cat: Catalogue) => new Map(collectionDuCatalogue('profilsDeVoyage', cat).flatMap(({ id, cadence, enPleineNature }): [string, TableStepDef][] => [
  ...(cadence ? [[tableDuDeDeLEtape(id), tableDeLaCadence(cadence, t('step.rencontreDeLEtape'))] as [string, TableStepDef]] : []),
  ...(enPleineNature ? [[tableDuDeEnPleineNature(id), tableDeLaCadence(enPleineNature.cadence, t('step.rencontreDuJour'))] as [string, TableStepDef]] : []),
])));

/** Les `voyageurs` ne rencontrent plus rien : leur bateau a coulé, ou la journée du groupe s'interrompt déjà, sa suite en attente (`TravelPlan.interrupt`). PUR. */
const neRencontrePlus = (s: Jeu, voyageurs: VoyageursDuTrajet): boolean => aCoule(s) || (voyageurs === 'groupe' && s.travelPlan?.interrupt !== undefined);

/** Joue la rencontre `rangee` de la table `table`, tirée au jet `jet`, pour les `voyageurs`. EDOC 054 l.3-54 */
function jouerLaRencontre(get: Get, set: Set, table: TableDeRencontre, id: string, jet: JetDeRencontre, voyageurs: VoyageursDuTrajet): { applique: Applique } | undefined {
  const rangee = table.entries.find((r) => r.id === id);
  if (!rangee) return undefined;
  const label = garanti(rangee.label, id, 'libellé de rangée');
  noteEvent(get, set, { source: { table: table.id, id }, jet, tone: table.categorie ? TON_DE_LA_CATEGORIE[table.categorie] : 'neutre' });
  const heros = effectifDesVoyageurs(get(), voyageurs).filter((h) => !h.dead);
  // LDB 09 l.260
  for (const h of heros) Object.assign(h, compteursDeRencontreRemis(h, get().catalogue));
  const referent = referentDesVoyageurs(get(), voyageurs)?.id;
  if (referent === undefined) return undefined;
  const refus = rangee.consequence ? refusDOuvrirLeFlow(get(), rangee.consequence, referent) : null;
  const jouee = refus === null ? rangee : { ...rangee, consequence: undefined };
  // La rangée tirée se journalise avant sa conséquence, que `runFlow` journalise en la jouant.
  get().ecrireAuJournal(entreeDeDonnee({ category: 'effectTableRows', id }, { nature: 'rangeeCommune', jet: jet.naturel, libelle: dataLabel(label) }), referent);
  get().ecrireAuJournal(entreesDeLEmission(get, set, (sink) => emitCombatEvent('onRencontre', { get, set, battle: null, audience: heros, sink }))); // DSLF 079 l.69
  return { applique: [...(refus === null ? [] : [entreeDeRefus(refus)]), ...jouerLaRangee(get, set, jouee, heros, { referent })] };
}

/** La rencontre tirée sur la `table`, sa rangée d'id `id` au jet `jet`, pour les `voyageurs`, à l'`adresse` de son tirage, la `suite` d'où il vient. */
interface RencontreTiree extends SuiteDuTirage { table: TableDeRencontre; id: string; jet: JetDeRencontre; voyageurs: VoyageursDuTrajet; adresse: string }

/** La table des `ids` où renvoie la rangée `rangee`, dont le seul effet est de la tirer ; `undefined` d'une rencontre. PUR. DSLF 113 l.32, l.42, l.52 */
function tableDuRenvoi({ ops, consequence: c }: TableDeRencontre['entries'][number], ids: readonly string[], cat: Catalogue): TableDeRencontre | undefined {
  const [op, ...reste] = ops.length === 0 && c?.kind === 'effet' && c.effet.type === 'ops' ? c.effet.ops : [];
  return op?.op === 'tirageCommun' && !reste.length && op.table && ids.includes(op.table.id) ? tablesNommees([op.table.id], cat)[0] : undefined;
}

/** Les relances que gardent les `voyageurs` pour un tirage sur la table `table` (`relanceDeTable`), chacune et son porteur. DSLF 115 l.32-34 */
const relancesDuTirage = (s: Jeu, voyageurs: VoyageursDuTrajet, table: string): { porteur: Combatant; effet: ActiveEffect }[] =>
  effectifDesVoyageurs(s, voyageurs).flatMap((porteur) => { const effet = porteur.dead ? undefined : relanceDeTable(porteur, table); return effet ? [{ porteur, effet }] : []; });

/** Ce que le profil joue hors des routes aux `voyageurs` en trajet (`enPleineNature`) ; `undefined` ailleurs. */
function natureDuTrajet(s: Jeu & { catalogue: Catalogue }, voyageurs: VoyageursDuTrajet): ProfilDeVoyage['enPleineNature'] {
  const trajet = trajetDEtape(s, voyageurs);
  return trajet && enPleineNature(s.worldMap, trajet.routeId, trajet.contourne, s.catalogue);
}

/** Joue sur les `voyageurs` les `ops` de la rencontre de libellé `label`, sous leur référent. */
const jouerSurLesVoyageurs = (get: Get, set: Set, voyageurs: VoyageursDuTrajet, ops: GameOp[], label: string): Applique =>
  jouerLeFlowDeLaCompagnie(get, set, referentDesVoyageurs(get(), voyageurs), { kind: 'effet', effet: { type: 'ops', on: 'groupe', ops } }, label).applique;

/** Ce que devient la rencontre `r` tirée : hors des routes, le tirage de la table où elle renvoie (`tableDuRenvoi`) ; défavorable
 *  (`defavorable`), son annonce à qui en est prévenu (`eclaireur`, que cette rencontre consomme) et peut l'éviter, ou garde une
 *  relance ; sinon elle se joue, dite inévitable à qui en est prévenu. Le second tirage d'une relance tient. DSLF 115 l.34 ; DSLF 118 l.61 */
function recevoirLaRencontre(get: Get, set: Set, r: RencontreTiree): { applique?: Applique; insert?: BuiltCascadeStep[] } | undefined {
  const { table, id, jet, voyageurs, adresse, relance } = r;
  const { catalogue: cat } = get();
  const jouer = () => jouerLaRencontre(get, set, table, id, jet, voyageurs);
  const nature = natureDuTrajet(get(), voyageurs);
  const rangee = table.entries.find((e) => e.id === id);
  if (!nature || !rangee) return jouer();
  const label = garanti(rangee.label, id, 'libellé de rangée');
  const racine = r.racine ?? table.id;
  const renvoi = tableDuRenvoi(rangee, nature.tables, cat);
  if (renvoi) {
    const suite = tirageDeLaTable(renvoi, voyageurs, `${adresse}-renvoi`, false, AUCUNE, { racine, ...(relance ? { relance } : {}) });
    return { applique: [entreeDeDonnee({ category: 'effectTableRows', id }, { nature: 'rangeeCommune', jet: jet.naturel, libelle: dataLabel(label) })], insert: suite ? [suite] : [] };
  }
  const { eclaireur } = nature;
  const prevenus = rangee.defavorable && eclaireur && effectifDesVoyageurs(get(), voyageurs).some((h) => !h.dead && effetAgissant(h, eclaireur.effet));
  const evitable = prevenus && !relance && rangee.defavorable === 'evitable';
  const applique = prevenus ? [
    ...jouerSurLesVoyageurs(get, set, voyageurs, [{ op: 'leverLEffetDurable', effet: eclaireur.effet }], label),
    ...(evitable ? [] : [entreeDeJalon({ flux: 'voyage', moment: 'rencontreInevitable', rencontre: { id, nom: dataLabel(label) } })]),
  ] : [];
  const relances = !rangee.defavorable || relance ? 0 : relancesDuTirage(get(), voyageurs, racine).reduce((n, { effet }) => n + (effet.regimeDeRelance?.restantes ?? 1), 0);
  const options = [
    ...(evitable ? [{ key: 'eviter', label: t('step.rencontrePrevue.eviter', { n: eclaireur.detour }) }] : []),
    ...(relances > 0 ? [{ key: 'relancer', label: relances > 1 ? t('step.rencontrePrevue.relancer', { n: relances }) : t('step.rencontrePrevue.derniereRelance') }] : []),
  ];
  const referent = options.length ? referentDesVoyageurs(get(), voyageurs) : undefined;
  const annonce = referent && choiceStep({
    id: `${adresse}-annonce`, kind: PREVUE, actorId: referent.id, icon: 'interface/attention', label: t('step.rencontrePrevue', { rencontre: label }),
    options: [{ key: AFFRONTER, label: t('step.rencontrePrevue.affronter') }, ...options], defaultChoice: AFFRONTER, stakeRule: { category: 'effectTableRows', id },
    meta: { table: table.id, rangees: [id], jets: [jet], racine, tirageDeRencontre: adresse, ...metaDesVoyageurs(voyageurs) },
  });
  if (annonce) return { applique, insert: [annonce] };
  return { applique: [...applique, ...jouer()?.applique ?? []] };
}
/** L'option d'une rencontre annoncée qui la joue. */
const AFFRONTER = 'affronter';

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    /** LDB 51 l.208 ; CRB 076 l.183 ; LSS 37 l.5 ; DSLF 113 l.5 */
    [DU_JOUR]: (get, _set, step) => {
      const tiree = step.table?.result;
      if (!tiree || neRencontrePlus(get(), voyageursDuMeta(step.meta))) return {};
      const survenue = tiree.id === step.meta?.survenue;
      const applique = [entreeDeDonnee({ category: 'stakes', id: garanti(step.meta?.enjeu, step.id, 'enjeu de la rencontre') }, { nature: 'rencontreDuJour', survenue })];
      if (!survenue) return { applique };
      const voyageurs = voyageursDuMeta(step.meta);
      const duTerrain = step.meta?.tablesDuTerrain;
      const tables = duTerrain ? tableDuTerrain(get(), voyageurs, duTerrain) : tablesNommees(garanti(step.meta?.tablesDuJour, step.id, 'tables du jour'), get().catalogue);
      const suite = etapeDeRencontre(get, voyageurs, tables, garanti(step.meta?.tirageDeRencontre, step.id, 'tirage de la rencontre'), step.meta?.deInverse === true);
      return { applique, insert: suite ? [suite] : [] };
    },
    /** Lustria 83 l.131 */
    [AU_CHOIX]: (get, _set, step) => {
      if (!step.chosen) return;
      const table = garanti(entreeDe('effectTables', step.chosen, get().catalogue), step.chosen, 'table de rencontre choisie');
      const suite = tirageDeLaTable(table, voyageursDuMeta(step.meta), garanti(step.meta?.tirageDeRencontre, step.id, 'tirage de la rencontre'), step.meta?.deInverse === true);
      return { insert: suite ? [suite] : [] };
    },
    /** EDOC 054 l.3-54 ; LDB 51 l.210-221 ; CRB 076 l.158-198 ; Lustria 83 l.110-147 ; LSS 35 l.35 */
    [RENCONTRE]: (get, set, step) => {
      const tiree = step.table?.result;
      const table = step.table && entreeDe('effectTables', step.table.tableId, get().catalogue);
      const voyageurs = voyageursDuMeta(step.meta);
      if (!tiree?.id || !table || neRencontrePlus(get(), voyageurs)) return;
      const avant = tireesDuMeta(step.meta);
      const tirees: Tirees = { rangees: [...avant.rangees, tiree.id], jets: [...avant.jets, { naturel: tiree.roll, effectif: tiree.die }] };
      const temps = trajetDEtape(get(), voyageurs)?.stage?.weather;
      const aTirer = temps === undefined ? 1 : degreDuCiel('temps', temps, get().catalogue).rencontresTirees ?? 1;
      const id = garanti(step.meta?.tirageDeRencontre, step.id, 'tirage de la rencontre');
      const suite = suiteDuMeta(step.meta);
      if (tirees.jets.length < aTirer) {
        const encore = tirageDeLaTable(table, voyageurs, id, step.meta?.deInverse === true, tirees, suite);
        return { insert: encore ? [encore] : [] };
      }
      const distinctes = [...new Set(tirees.rangees)];
      if (distinctes.length === 1) return recevoirLaRencontre(get, set, { table, id: tiree.id, jet: tirees.jets[0], voyageurs, adresse: id, ...suite });
      const referent = garanti(referentDesVoyageurs(get(), voyageurs), id, 'héros référent des voyageurs');
      const choix = choiceStep({
        id: `${id}-retenue`, kind: RETENUE, actorId: referent.id, icon: 'interface/attention', label: t('step.rencontreRetenue'),
        options: table.entries.flatMap((e) => (e.id && distinctes.includes(e.id) ? [{ key: e.id, label: dataLabel(garanti(e.label, e.id, 'libellé de rangée')) }] : [])),
        defaultChoice: distinctes[0], meta: { table: table.id, ...tirees, ...suite, tirageDeRencontre: id, ...metaDesVoyageurs(voyageurs) },
      });
      return { insert: choix ? [choix] : [] };
    },
    /** LSS 35 l.35 */
    [RETENUE]: (get, set, step) => {
      if (!step.chosen) return;
      const table = garanti(entreeDe('effectTables', step.meta?.table, get().catalogue), step.id, 'table de rencontre');
      const { rangees, jets } = tireesDuMeta(step.meta);
      return recevoirLaRencontre(get, set, { table, id: step.chosen, jet: jets[rangees.indexOf(step.chosen)], voyageurs: voyageursDuMeta(step.meta), adresse: String(step.meta?.tirageDeRencontre), ...suiteDuMeta(step.meta) });
    },
    /** DSLF 115 l.34 ; DSLF 118 l.61 */
    [PREVUE]: (get, set, step) => {
      if (!step.chosen) return;
      const { catalogue: cat } = get();
      const voyageurs = voyageursDuMeta(step.meta);
      const [table, racine] = [step.meta?.table, step.meta?.racine].map((id) => garanti(entreeDe('effectTables', String(id), cat), step.id, 'table de rencontre'));
      const { rangees: [id], jets: [jet] } = tireesDuMeta(step.meta);
      if (step.chosen === AFFRONTER) return jouerLaRencontre(get, set, table, id, jet, voyageurs);
      if (step.chosen === 'eviter') {
        const { detour } = garanti(natureDuTrajet(get(), voyageurs)?.eclaireur, step.id, 'détour de l’éclaireur');
        return { applique: jouerSurLesVoyageurs(get, set, voyageurs, [{ op: 'etapes', n: detour }], garanti(table.entries.find((e) => e.id === id)?.label, id, 'libellé de rangée')) };
      }
      const { porteur, effet } = garanti(relancesDuTirage(get(), voyageurs, racine.id)[0], step.id, 'relance du tirage');
      const applique = consommerLaRelance(porteur, effet) ? [finDEffet(porteur, effet)] : [];
      set(touchActors(get(), [porteur.id]));
      const suite = tirageDeLaTable(racine, voyageurs, `${String(step.meta?.tirageDeRencontre)}-relance`, false, AUCUNE, { relance: true });
      return { applique, insert: suite ? [suite] : [] };
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
  famillesTirables: [tablesDuDeDuJour, tablesDesCadences],
} satisfies FragmentDeTables;
