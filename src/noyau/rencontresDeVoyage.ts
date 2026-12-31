/**
 * Les RENCONTRES de voyage : les tables de rencontre (`tables.json`, `nature: 'rencontre'`), le choix de celles qu'un site
 * tire, par son lieu (`lieu`) et, à l'Étape, par la catégorie que tirent ses Activités (`categorie`), et le joueur unique
 * de la rangée tirée aux trois sites qui en tirent : l'Étape (`travelPostes.ts`), le jour à terre (`travelFlow.ts`) et
 * le jour sur la rivière (`riverVoyageFlow.ts`). La rangée se joue par `jouerLaRangee`, sa conséquence portée par le
 * référent des voyageurs pour eux tous. EDOC 054 l.3-54 ; LDB 51 l.208-221 ; CRB 076 l.183 ; Lustria 83 l.108, l.131
 */
import { degreDuCiel } from '../engine/ciel';
import type { CodexTarget } from '../engine/ruleRefs';
import type { CategorieDeRencontre } from '../engine/travelEncounter';
import { compteursDeRencontreRemis } from '../engine/persistence';
import { entreeDeDonnee, entreeDeRefus, type RecapTone } from '../engine/journal';
import { deDeLaTableTiree, facesDuDe, type DeDeTable } from '../engine/tables';
import { MODELES_DE_PROGRESSION, lieuDeLaRoute, modeleDe, type ModeleDeProgression } from '../engine/modeleDeProgression';
import { TRAVEL_DEFAULTS } from '../engine/travel';
import { type ProfilDeVoyage } from '../engine/travelStages';
import type { Applique } from '../engine/faits';
import { collectionDuCatalogue, entreeDe, regle, regleActive, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { dataLabel } from '../data/schemas/dataLabel';
import { garanti } from '../lib/garanti';
import { memoParIdentite } from '../lib/memoParIdentite';
import { t } from '../i18n';
import type { TableStepDef } from './cascade';
import { entreesDeLEmission } from './effets/journal';
import { refusDOuvrirLeFlow } from './effets/effets';
import { emitCombatEvent } from './combatEvents';
import { noteEvent } from './evenementDuJour';
import type { Jeu } from './etat';
import type { Get, Set } from './flowTypes';
import type { CascadeStepMeta } from './pendings/etape';
import { jouerLaRangee } from './rangeesDeTable';
import { choiceStep, tableStep } from './rollSeam';
import type { BuiltCascadeStep } from './stepBrand';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';
import {
  profilDeVoyageDeLaRoute,
  type MapRoute,
  type WorldMap,
} from './worldMap';
import { milieuxAuSite, ouEnChemin, terrainDuSite } from './milieuxDeLaCarte';
import { trouveDans } from '../engine/milieux';
import { effectifDesVoyageurs, type VoyageursDuTrajet } from './compagnies';
import { jetSurfaced } from './sieges';
import { aCoule } from './voyageEnMer/coque';
import { metaDesVoyageurs, seuilDEtape, seuilPasse, trajetDEtape, voyageursDuMeta } from './voyageursDuTrajet';
import { suffixeDEtape } from './etapesDuTrajet';
import type { Combatant } from '../engine/types';

/** Une table de rencontre de voyage. */
type TableDeRencontre = EntreeDuDataset<'effectTables'>;

/** Les genres d'étape que ce module déclare (table `appliers`) : le dé du jour ou de l'Étape, le choix de la table, le tirage, le choix
 *  de la rencontre parmi celles tirées. */
export const GENRES_D_ETAPE = ['rencontreDeVoyageDuJour', 'rencontreDeVoyageAuChoix', 'rencontreDeVoyage', 'rencontreRetenue'] as const;
const [DU_JOUR, AU_CHOIX, RENCONTRE, RETENUE] = GENRES_D_ETAPE;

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
const tireesDuMeta = (meta: CascadeStepMeta | undefined): Tirees => ({ rangees: (meta?.rangees as string[] | undefined) ?? [], jets: (meta?.jets as JetDeRencontre[] | undefined) ?? [] });

/** Le tirage de la table `table` pour les `voyageurs`, étape du monde d'id `id`, après les rangées `tirees`, son dé, d'un
 *  d100, `inverse` ou non. Lustria 83 l.80 */
function tirageDeLaTable(table: TableDeRencontre, voyageurs: VoyageursDuTrajet, id: string, inverse: boolean, tirees: Tirees = AUCUNE): BuiltCascadeStep | undefined {
  return tableStep({
    id: tirees.jets.length ? `${id}-${tirees.jets.length + 1}` : id, kind: RENCONTRE, worldOwner: true, icon: 'interface/attention', label: dataLabel(table.label),
    table: { tableId: table.id, ...(inverse && table.die && facesDuDe(deDeLaTableTiree({ die: table.die })) === 100 ? { inverse } : {}) },
    // #2097. Le tirage en attente possède l’enjeu et sa clé, même quand un choix de camp le précède.
    stake: structuredClone(garanti(table.stake, table.id, 'enjeu de la table de rencontre')),
    meta: { tirageDeRencontre: id, ...tirees, ...(inverse ? { deInverse: true } : {}), ...metaDesVoyageurs(voyageurs) },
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
export function etapeDeRencontre(get: Get, voyageurs: VoyageursDuTrajet, tables: readonly TableDeRencontre[], id: string, inverse = false): BuiltCascadeStep | undefined {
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
 *  (`MapRoute.perilDie`, 0 éteint) qui fait survenir la rencontre, et les tables qu'elle fait tirer au lieu du jour ;
 *  aucun sans face, sans table ou règle éteinte. LDB 51 l.208 ; CRB 076 l.183 */
export function perilDuJour({ tablesDuJour, cadence }: ModeleDeProgression['voyage'], carte: WorldMap | null | undefined, route: MapRoute, cat: Catalogue): { de: DeDeTable; face: number; tables: TableDeRencontre[] } | undefined {
  if (cadence.regle !== undefined && !regleActive(cadence.regle, cat)) return undefined;
  const jour = faceDuJour({ cadence }, carte, route);
  const tables = (tablesDuJour[lieuDeLaRoute(route, cat)] ?? []).map((id) => garanti(entreeDe('effectTables', id, cat), id, 'table du jour'));
  return jour && tables.length ? { ...jour, tables } : undefined;
}

/** La table que le profil de voyage de la route `route` tire chaque jour (`tablesDuJour`) : la première dont le lieu est
 *  l'un des milieux du jour, la rivière, ceux du site hors-piste, ceux de toute route sinon. SYL 09 l.51-55, l.130 ;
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
 *  à travers champs ou non (`contourne`), sous la règle optionnelle `voyage-en-pleine-nature` ; aucune sur une route tracée, ni où
 *  le dé de péril est éteint (`MapRoute.perilDie`). DSLF 113 */
export function rencontresEnPleineNature(carte: WorldMap | null | undefined, route: MapRoute, contourne: boolean | undefined, cat: Catalogue): (NonNullable<ProfilDeVoyage['enPleineNature']> & { profil: string }) | undefined {
  if (!regle('voyage-en-pleine-nature', cat) || !(route.horsPiste || contourne) || (route.perilDie ?? carte?.params?.perilDie) === 0) return undefined;
  const { id, enPleineNature } = profilDeVoyageDeLaRoute(carte, route.id, cat);
  return enPleineNature && { ...enPleineNature, profil: id };
}

/** Le dé de rencontre du jour des `voyageurs` hors des routes, sur la route `route` (`rencontresEnPleineNature`), qui fait tirer
 *  à l'adresse `id` la table du terrain où ils se tiennent alors (`tableDuTerrain`) ; aucun sur une route tracée. DSLF 113 l.5 */
export function deEnPleineNature(get: Get, voyageurs: VoyageursDuTrajet, route: MapRoute, id: string): BuiltCascadeStep | undefined {
  const { worldMap, catalogue } = get();
  const rencontres = rencontresEnPleineNature(worldMap, route, trajetDEtape(get(), voyageurs)?.contourne, catalogue);
  if (!rencontres) return undefined;
  return tableStep({
    id, kind: DU_JOUR, worldOwner: true, icon: 'interface/attention', label: t('step.rencontreDuJour'),
    table: { tableId: tableDuDeEnPleineNature(rencontres.profil) },
    stake: stakeRef('voyage', ENJEU_EN_PLEINE_NATURE, { values: { seuil: rencontres.cadence.seuil } }, catalogue),
    meta: { enjeu: ENJEU_EN_PLEINE_NATURE, survenue: SURVENUE, tablesDuTerrain: [...rencontres.tables], tirageDeRencontre: `${id}-table`, ...metaDesVoyageurs(voyageurs) },
  });
}

/** La table des `ids` que tirent les `voyageurs` là où ils se tiennent : la première du terrain de leur chemin (`terrainDuSite`),
 *  la sans-lieu où la carte n'en dessine pas. DSLF 113 l.13-57 */
function tableDuTerrain(s: Jeu & { catalogue: Catalogue }, voyageurs: VoyageursDuTrajet, ids: readonly string[]): TableDeRencontre[] {
  const terrain = terrainDuSite(s.worldMap, ouEnChemin(s, voyageurs === 'groupe' ? undefined : voyageurs.compagnie), s.catalogue);
  return tablesNommees(ids, s.catalogue).filter((table) => vautAux(table, terrain === undefined ? [] : [terrain], s.catalogue)).slice(0, 1);
}

/** Les rencontres du jour sur la route `route` : le dé du jour sur la table qu'elle nomme (`MapRoute.rencontres`), seule ; hors des routes, le seul dé de la pleine nature (`deEnPleineNature`) ; sinon les tirages de la table de son profil de voyage (`tableDuJourDuProfil`),
 *  sinon le dé du jour du modèle du héros référent (`perilDuJour`) ; aucune sous la règle des Étapes quand ce profil a le
 *  sien (`cadence`). LSS 37 l.7 */
export function rencontresDuJour(get: Get, route: MapRoute, id: string): BuiltCascadeStep[] {
  const { party, catalogue, worldMap, travelPlan } = get();
  const referent = party.find((h) => !h.dead);
  if (!referent) return [];
  const { voyage } = modeleDe(referent);
  if (route.rencontres) return deDuJour(faceDuJour(voyage, worldMap, route), tablesNommees([route.rencontres.id], catalogue), id, catalogue);
  const enPleineNature = deEnPleineNature(get, 'groupe', route, id);
  if (enPleineNature) return [enPleineNature];
  const profil = profilDeVoyageDeLaRoute(worldMap, route.id, catalogue);
  if (regle('voyage-etapes', catalogue) && profil.cadence) return [];
  if (profil.tablesDuJour) {
    const duJour = tableDuJourDuProfil(worldMap, route, catalogue);
    if (!duJour) return [];
    const n = travelPlan && travelPlan.mode !== 'pied' && duJour.sansMarcher !== undefined ? duJour.sansMarcher : duJour.tirages;
    return Array.from({ length: n }, (_, i) => etapeDeRencontre(get, 'groupe', [duJour.table], `${id}-${i}`)).filter((e) => e !== undefined);
  }
  const peril = perilDuJour(voyage, worldMap, route, catalogue);
  return deDuJour(peril, peril?.tables ?? [], id, catalogue);
}

/** Les rencontres du jour de descente sur `route`, `kmFin` km parcourus au soir : celle de chaque Étape qu'il ouvre, aux
 *  tables que le profil de voyage de la route tire à chaque Étape, sinon celles du jour (`rencontresDuJour`). Note au
 *  trajet les Étapes ouvertes. LDB 51 l.208 ; CRB 076 l.183 ; Lustria 83 l.108, l.131 */
export function rencontresDeDescente(get: Get, set: Set, route: MapRoute, kmFin: number, id: string): BuiltCascadeStep[] {
  const { catalogue, worldMap } = get();
  const plan = get().travelPlan!;
  if (!plan.etapes) return rencontresDuJour(get, route, id);
  const profil = profilDeVoyageDeLaRoute(worldMap, route.id, catalogue);
  const tables = tablesDEtape(profil.tablesDEtape ?? [], lieuDeLaRoute(route, catalogue, plan.mode), null, catalogue);
  if (!tables.length) return rencontresDuJour(get, route, id);
  const steps: BuiltCascadeStep[] = [];
  let ouvertes = plan.etapesOuvertes ?? 0;
  for (; ouvertes < plan.etapes && (ouvertes === 0 || seuilPasse(seuilDEtape(plan, ouvertes), kmFin)); ouvertes += 1) {
    const rencontre = rencontreDeLEtape(get, 'groupe', profil, tables, `${id}${suffixeDEtape(ouvertes)}`);
    if (rencontre) steps.push(rencontre);
  }
  set({ travelPlan: { ...plan, etapesOuvertes: ouvertes } });
  return steps;
}

/** Le dé du jour `jour`, qui fait tirer l'une des `tables` à l'adresse `id` ; aucun sans lui. LDB 51 l.208 */
function deDuJour(jour: { de: DeDeTable; face: number } | undefined, tables: readonly TableDeRencontre[], id: string, catalogue: Catalogue): BuiltCascadeStep[] {
  if (!jour) return [];
  const { de, face } = jour;
  const etape = tableStep({
    id, kind: DU_JOUR, worldOwner: true, icon: 'interface/attention', label: t('step.rencontreDuJour'),
    table: { tableId: tableDuDeDuJour(de, face) },
    stake: stakeRef('voyage', ENJEU_DU_JOUR, { values: { seuil: face } }, catalogue),
    meta: { enjeu: ENJEU_DU_JOUR, survenue: SURVENUE, tablesDuJour: tables.map((table) => table.id), tirageDeRencontre: `${id}-table` },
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
  noteEvent(get, set, { source: { table: table.id, id }, title: label, jet, tone: table.categorie ? TON_DE_LA_CATEGORIE[table.categorie] : 'neutre' });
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

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    /** LDB 51 l.208 ; CRB 076 l.183 ; LSS 37 l.5 ; DSLF 113 l.5 */
    [DU_JOUR]: (get, _set, step) => {
      const tiree = step.table?.result;
      if (!tiree || neRencontrePlus(get(), voyageursDuMeta(step.meta))) return {};
      const survenue = tiree.id === step.meta?.survenue;
      const applique = [entreeDeDonnee({ category: 'stakes', id: String(step.meta?.enjeu) }, { nature: 'rencontreDuJour', survenue })];
      if (!survenue) return { applique };
      const voyageurs = voyageursDuMeta(step.meta);
      const duTerrain = step.meta?.tablesDuTerrain as string[] | undefined;
      const tables = duTerrain ? tableDuTerrain(get(), voyageurs, duTerrain) : tablesNommees(garanti(step.meta?.tablesDuJour, step.id, 'tables du jour') as string[], get().catalogue);
      const suite = etapeDeRencontre(get, voyageurs, tables, String(step.meta?.tirageDeRencontre), step.meta?.deInverse === true);
      return { applique, insert: suite ? [suite] : [] };
    },
    /** Lustria 83 l.131 */
    [AU_CHOIX]: (get, _set, step) => {
      if (!step.chosen) return;
      const table = garanti(entreeDe('effectTables', step.chosen, get().catalogue), step.chosen, 'table de rencontre choisie');
      const suite = tirageDeLaTable(table, voyageursDuMeta(step.meta), String(step.meta?.tirageDeRencontre), step.meta?.deInverse === true);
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
      const id = String(step.meta?.tirageDeRencontre);
      if (tirees.jets.length < aTirer) {
        const suite = tirageDeLaTable(table, voyageurs, id, step.meta?.deInverse === true, tirees);
        return { insert: suite ? [suite] : [] };
      }
      const distinctes = [...new Set(tirees.rangees)];
      if (distinctes.length === 1) return jouerLaRencontre(get, set, table, tiree.id, tirees.jets[0], voyageurs);
      const referent = garanti(referentDesVoyageurs(get(), voyageurs), id, 'héros référent des voyageurs');
      const choix = choiceStep({
        id: `${id}-retenue`, kind: RETENUE, actorId: referent.id, icon: 'interface/attention', label: t('step.rencontreRetenue'),
        options: table.entries.flatMap((e) => (e.id && distinctes.includes(e.id) ? [{ key: e.id, label: dataLabel(garanti(e.label, e.id, 'libellé de rangée')) }] : [])),
        defaultChoice: distinctes[0], meta: { table: table.id, ...tirees, ...metaDesVoyageurs(voyageurs) },
      });
      return { insert: choix ? [choix] : [] };
    },
    /** LSS 35 l.35 */
    [RETENUE]: (get, set, step) => {
      if (!step.chosen) return;
      const table = garanti(entreeDe('effectTables', String(step.meta?.table), get().catalogue), step.id, 'table de rencontre');
      const { rangees, jets } = tireesDuMeta(step.meta);
      return jouerLaRencontre(get, set, table, step.chosen, jets[rangees.indexOf(step.chosen)], voyageursDuMeta(step.meta));
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
  famillesTirables: [tablesDuDeDuJour, tablesDesCadences],
} satisfies FragmentDeTables;
