/**
 * Les RENCONTRES de voyage : les tables de rencontre (`tables.json`, `nature: 'rencontre'`), le choix de celles qu'un site
 * tire, par son lieu (`lieu`) et, à l'Étape, par la catégorie que tirent ses Activités (`categorie`), et le joueur unique
 * de la rangée tirée aux trois sites qui en tirent : l'Étape (`travelPostes.ts`), le jour à terre (`travelFlow.ts`) et
 * le jour sur la rivière (`riverVoyageFlow.ts`). La rangée se joue par `jouerLaRangee`, sa conséquence portée par le
 * référent des voyageurs pour eux tous. EDOC 08 l.182-233 ; LDB 51 l.208-221 ; CRB 076 l.183 ; Lustria 83 l.108, l.131
 */
import type { CodexTarget } from '../engine/ruleRefs';
import type { CategorieDeRencontre } from '../engine/travelEncounter';
import { entreeDeDonnee, entreeDeRefus, type RecapTone } from '../engine/journal';
import { deDeLaTableTiree, facesDuDe, type DeDeTable } from '../engine/tables';
import { MODELES_DE_PROGRESSION, lieuDeLaRoute, modeleDe, type ModeleDeProgression } from '../engine/modeleDeProgression';
import { TRAVEL_DEFAULTS } from '../engine/travel';
import { entreeDe, regleActive, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { dataLabel } from '../data/schemas/dataLabel';
import { garanti } from '../lib/garanti';
import { memoParIdentite } from '../lib/memoParIdentite';
import { t } from '../i18n';
import type { TableStepDef } from './cascade';
import { refusDOuvrirLeFlow } from './combatEffects';
import { noteEvent } from './evenementDuJour';
import type { Jeu } from './etat';
import type { Get } from './flowTypes';
import { jouerLaRangee } from './rangeesDeTable';
import { choiceStep, tableStep } from './rollSeam';
import type { BuiltCascadeStep } from './stepBrand';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';
import {
  type MapRoute,
  type WorldMap,
} from './worldMap';
import { trouveDans } from '../engine/milieux';
import { effectifDesVoyageurs, type VoyageursDuTrajet } from './compagnies';
import { jetSurfaced } from './sieges';
import { metaDesVoyageurs, voyageursDuMeta } from './voyageursDuTrajet';
import type { Combatant } from '../engine/types';

/** Une table de rencontre de voyage. */
type TableDeRencontre = EntreeDuDataset<'effectTables'>;

/** Les genres d'étape que ce module déclare (table `appliers`) : le dé du jour, le choix de la table, le tirage. */
export const GENRES_D_ETAPE = ['rencontreDeVoyageDuJour', 'rencontreDeVoyageAuChoix', 'rencontreDeVoyage'] as const;
const [DU_JOUR, AU_CHOIX, RENCONTRE] = GENRES_D_ETAPE;

/** Les tables `ids` qui valent au lieu `lieu` : sans lieu, en tout lieu ; sinon à leur lieu, ou à l'un de ses milieux
 *  englobés (`trouveDans`). CRB 076 l.183 ; Lustria 83 l.131 */
function tablesAuLieu(ids: readonly string[], lieu: string, cat: Catalogue): TableDeRencontre[] {
  return ids
    .map((id) => garanti(entreeDe('effectTables', id, cat), id, 'table de rencontre'))
    .filter((table) => table.lieu === undefined || trouveDans([lieu], [table.lieu.id], cat));
}

/** Les tables d'Étape `ids` qui valent au lieu `lieu` sous la catégorie `categorie` que tirent les Activités : une table
 *  sans catégorie se tire à chaque Étape, une table catégorisée à la seule sienne. EDOC 08 l.186 ; Lustria 83 l.108 */
export function tablesDEtape(ids: readonly string[], lieu: string, categorie: CategorieDeRencontre | null, cat: Catalogue): TableDeRencontre[] {
  return tablesAuLieu(ids, lieu, cat).filter((table) => table.categorie === undefined || table.categorie === categorie);
}

/** Le tirage de la table `table` pour les `voyageurs`, étape du monde d'id `id`. */
function tirageDeLaTable(table: TableDeRencontre, voyageurs: VoyageursDuTrajet, id: string): BuiltCascadeStep | undefined {
  return tableStep({
    id, kind: RENCONTRE, worldOwner: true, icon: 'interface/attention', label: dataLabel(table.label),
    table: { tableId: table.id },
    // #2097. Le tirage en attente possède l’enjeu et sa clé, même quand un choix de camp le précède.
    stake: structuredClone(garanti(table.enjeu, table.id, 'enjeu de la table de rencontre')),
    meta: metaDesVoyageurs(voyageurs),
  });
}

/** Le référent des `voyageurs` : le premier vivant de leur effectif (`effectifDesVoyageurs`) dont les jets remontent à un
 *  siège (`jetSurfaced`), sinon le premier vivant. Lustria 83 l.131 ; MyEdO/game#7127 */
export function referentDesVoyageurs(s: Jeu, voyageurs: VoyageursDuTrajet): Combatant | undefined {
  const vivants = effectifDesVoyageurs(s, voyageurs).filter((h) => !h.dead);
  return vivants.find((h) => jetSurfaced(s, h)) ?? vivants[0];
}

/** L'étape qui tire une rencontre des `voyageurs` parmi les `tables` : le tirage de la seule, ou le choix de la table à
 *  leur référent (`referentDesVoyageurs`) quand plusieurs valent ; aucune sans table. Lustria 83 l.131 */
export function etapeDeRencontre(get: Get, voyageurs: VoyageursDuTrajet, tables: readonly TableDeRencontre[], id: string): BuiltCascadeStep | undefined {
  if (tables.length <= 1) return tables[0] && tirageDeLaTable(tables[0], voyageurs, id);
  const referent = garanti(referentDesVoyageurs(get(), voyageurs), id, 'héros référent des voyageurs');
  return choiceStep({
    id: `${id}-choix`, kind: AU_CHOIX, actorId: referent.id, icon: 'interface/attention', label: t('step.rencontreAuChoix'),
    options: tables.map((table) => ({ key: table.id, label: dataLabel(table.label) })),
    defaultChoice: tables[0].id,
    meta: { tirageDeRencontre: id, ...metaDesVoyageurs(voyageurs) },
  });
}

/** L'enjeu du dé de rencontre du jour. LDB 51 l.208 */
const ENJEU_DU_JOUR = 'route-peripetie';

/** L'id de la table du dé du jour au dé `de` pour la face `face`. */
const tableDuDeDuJour = (de: DeDeTable, face: number) => `rencontre-du-jour-d${facesDuDe(de)}-${face}`;

/** Le péril d'un jour sur la route `route` de la carte `carte` : le dé de cadence du `voyage` d'un modèle
 *  (`ModeleDeProgression.voyage`), sous sa règle optionnelle quand il en nomme une, la face de la route
 *  (`MapRoute.perilDie`, 0 éteint) qui fait survenir la rencontre, et les tables qu'elle fait tirer au lieu du jour ;
 *  aucun sans face, sans table ou règle éteinte. LDB 51 l.208 ; CRB 076 l.183 */
export function perilDuJour({ tablesDuJour, cadence }: ModeleDeProgression['voyage'], carte: WorldMap | null | undefined, route: MapRoute, cat: Catalogue): { de: DeDeTable; face: number; tables: TableDeRencontre[] } | undefined {
  if (cadence.regle !== undefined && !regleActive(cadence.regle, cat)) return undefined;
  const de = deDeLaTableTiree(cadence);
  const face = route.perilDie ?? carte?.params?.perilDie ?? TRAVEL_DEFAULTS.perilDie;
  const tables = (tablesDuJour[lieuDeLaRoute(route, cat)] ?? []).map((id) => garanti(entreeDe('effectTables', id, cat), id, 'table du jour'));
  return Number.isInteger(face) && face >= 1 && face <= facesDuDe(de) && tables.length ? { de, face, tables } : undefined;
}

/** Le dé du jour sur la route `route`, sous le modèle du héros référent (`perilDuJour`). */
export function deDeRencontreDuJour(get: Get, route: MapRoute, id: string): BuiltCascadeStep | undefined {
  const { party, catalogue, worldMap } = get();
  const referent = party.find((h) => !h.dead);
  if (!referent) return undefined;
  const peril = perilDuJour(modeleDe(referent).voyage, worldMap, route, catalogue);
  if (!peril) return undefined;
  const { de, face, tables } = peril;
  return tableStep({
    id, kind: DU_JOUR, worldOwner: true, icon: 'interface/attention', label: t('step.rencontreDuJour'),
    table: { tableId: tableDuDeDuJour(de, face) },
    stake: stakeRef('voyage', ENJEU_DU_JOUR, { values: { seuil: face } }, catalogue),
    meta: { seuil: face, tablesDuJour: tables.map((table) => table.id), tirageDeRencontre: `${id}-table` },
  });
}

/** Le ton d'un événement de rencontre, par la catégorie de sa table ; neutre sans elle. EDOC 08 l.186-233 */
const TON_DE_LA_CATEGORIE: Record<CategorieDeRencontre, RecapTone> = { positives: 'reussite', fortuites: 'neutre', dangereuses: 'echec' };

/** La rangée de rencontre tirée ce jour, dernier événement d'une table de rencontre (`noteEvent`) : la donnée qui cause les
 *  conséquences qu'elle joue. EDOC 08 l.233 */
export function rangeeDeRencontreDuJour(s: Jeu & { catalogue: Catalogue }): CodexTarget | undefined {
  const evenements = s.travelPlan?.evenements ?? [];
  for (let k = evenements.length - 1; k >= 0; k--) {
    if (entreeDe('effectTables', evenements[k].source.table, s.catalogue)?.nature === 'rencontre') return { category: 'effectTableRows', id: evenements[k].source.id };
  }
  return undefined;
}

/** La FAMILLE des tables tirables du dé du jour : une table par face du dé de chaque cadence des modèles de progression ;
 *  les tables de rencontre sont celles de `tables.json` (`combatEffects.ts › tablesDeLOperation`). LDB 51 l.208 ;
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
          { id: 'rencontre', min: face, max: face, label: t('tf.rencontreSurvenue') },
          ...(face < faces ? [{ id: 'aucune-apres', min: face + 1, max: faces, label: t('tf.sansRencontre') }] : []),
        ],
        lines: (roll) => [roll === face ? t('tf.rencontreSurvenue') : t('tf.sansRencontre')],
      });
    }
  }
  return tables;
});

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    /** LDB 51 l.208 ; CRB 076 l.183 */
    [DU_JOUR]: (get, _set, step) => {
      const tiree = step.table?.result;
      if (!tiree) return {};
      const survenue = tiree.roll === step.meta?.seuil;
      const applique = [entreeDeDonnee({ category: 'stakes', id: ENJEU_DU_JOUR }, { nature: 'rencontreDuJour', survenue })];
      if (!survenue) return { applique };
      const ids = garanti(step.meta?.tablesDuJour, step.id, 'tables du jour') as string[];
      const suite = etapeDeRencontre(get, voyageursDuMeta(step.meta), ids.map((id) => garanti(entreeDe('effectTables', id, get().catalogue), id, 'table du jour')), String(step.meta?.tirageDeRencontre));
      return { applique, insert: suite ? [suite] : [] };
    },
    /** Lustria 83 l.131 */
    [AU_CHOIX]: (get, _set, step) => {
      if (!step.chosen) return;
      const table = garanti(entreeDe('effectTables', step.chosen, get().catalogue), step.chosen, 'table de rencontre choisie');
      const suite = tirageDeLaTable(table, voyageursDuMeta(step.meta), String(step.meta?.tirageDeRencontre));
      return { insert: suite ? [suite] : [] };
    },
    /** EDOC 08 l.182-233 ; LDB 51 l.210-221 ; CRB 076 l.158-198 ; Lustria 83 l.110-147 */
    [RENCONTRE]: (get, set, step) => {
      const tiree = step.table?.result;
      const table = step.table && entreeDe('effectTables', step.table.tableId, get().catalogue);
      const rangee = tiree && table?.entries.find((r) => r.id === tiree.id);
      if (!tiree || !table || !rangee?.id) return;
      const label = garanti(rangee.label, rangee.id, 'libellé de rangée');
      noteEvent(get, set, { source: { table: table.id, id: rangee.id }, title: label, jet: { naturel: tiree.roll, effectif: tiree.die }, tone: table.categorie ? TON_DE_LA_CATEGORIE[table.categorie] : 'neutre' });
      const voyageurs = voyageursDuMeta(step.meta);
      const heros = effectifDesVoyageurs(get(), voyageurs).filter((h) => !h.dead);
      const referent = referentDesVoyageurs(get(), voyageurs)?.id;
      if (referent === undefined) return;
      const refus = rangee.consequence ? refusDOuvrirLeFlow(get(), rangee.consequence, referent) : null;
      const jouee = refus === null ? rangee : { ...rangee, consequence: undefined };
      // La rangée tirée se journalise avant sa conséquence, que `runFlow` journalise en la jouant.
      get().ecrireAuJournal(entreeDeDonnee({ category: 'effectTableRows', id: rangee.id }, { nature: 'rangeeCommune', jet: tiree.roll, libelle: dataLabel(label) }), referent);
      return { applique: [...(refus === null ? [] : [entreeDeRefus(refus)]), ...jouerLaRangee(get, set, jouee, heros, { referent })] };
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
  famillesTirables: [tablesDuDeDuJour],
} satisfies FragmentDeTables;
