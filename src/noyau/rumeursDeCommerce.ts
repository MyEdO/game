/**
 * LES RUMEURS DE COMMERCE (#7588) : la halle, le milieu, le Ragot d'auberge et la route y ouvrent les deux dés d'une
 * rumeur entendue, le lieu qu'elle désigne puis la rangée de sa table. MSRC 40 l.176 ; EDOC 053 l.27 ; Salzenmund 71 l.98-113
 */
import type { Get, Set } from './flowTypes';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';
import type { IdDeCompagnie } from './designations';
import type { IdDeLieu } from '../lib/idDeLieu';
import type { Combatant } from '../engine/types';
import type { Applique } from '../engine/faits';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { combatStakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { dataLabel } from '../data/schemas/dataLabel';
import { catalogueDu } from '../engine/catalogueDu';
import { dayIndex } from '../engine/clock';
import { entreeDePiste, entreeDeSansObjet } from '../engine/journal';
import {
  biensDeLaRumeur, multDesRumeurs, rangeeDeRumeur, SENS_DE_RUMEUR, TABLES_DE_RUMEURS, type TableDeRumeurs, type RumeurDePrix,
} from '../engine/landCargo';
import { nomDe } from '../engine/nom';
import { deDeLaTableTiree } from '../engine/tables';
import { t } from '../i18n';
import { garanti } from '../lib/garanti';
import { memoParIdentite } from '../lib/memoParIdentite';
import { conditionCtxDe } from './bourseFlow';
import { pushStep } from './cascade';
import { purposeDeLaCascadeEnCours } from './sequenceOuverte';
import { type TableStepDef } from './tableDEtape';
import { nomDeLaCargaison } from '../engine/cargo';
import { pushDie } from './etapesSansTest';
import { tableStep } from './etapesATable';
import { rumeursDePrix } from './rumeurs';
import { marcheEcrit } from './worldMap';
import { visiblePlaces } from './routesDuPlan';

const RUMEUR_LIEU = 'rumeurLieu';
const RUMEUR_RANGEE = 'rumeurRangee';

/** La rumeur que ses étapes tirent pour la compagnie `porteur` : sa table, et les lieux que son dé départage. */
export interface RumeurATirer { porteur: IdDeCompagnie; table: TableDeRumeurs; lieux: IdDeLieu[] }

/** La table tirable et l'Enjeu de chaque table de rumeurs. */
const TIRAGE = {
  'land-cargo.json': { tableId: 'rumeurs-commerciales', enjeu: 'marche-rumeur' },
  'contrebande.json': { tableId: 'rumeurs-du-milieu', enjeu: 'contrebande-rumeur' },
} as const satisfies Record<TableDeRumeurs, unknown>;

const sansRumeur = (auteur: Combatant): Applique => [entreeDeSansObjet(nomDe(auteur), { motif: 'sansRumeurNeuve' })];

/** `auteur` entend une rumeur de `table` pour la compagnie `porteur`, ailleurs qu'en `ici` : le dé du lieu, parmi ceux à
 *  marché de la carte que la compagnie connaît (`visiblePlaces`), puis celui de la rangée ; sans autre lieu, le constat
 *  qu'aucune rumeur neuve ne circule. MSRC 40 l.176 ; MyEdO/game#7023 */
export function entendreUneRumeurDePrix(
  get: Get, set: Set, { auteur, porteur }: { auteur: Combatant; porteur: IdDeCompagnie }, ici: IdDeLieu | null, table: TableDeRumeurs = 'land-cargo.json',
): Applique {
  const { worldMap: map } = get();
  const lieux = (map ? visiblePlaces(map, conditionCtxDe(get(), porteur)) : []).filter((p) => marcheEcrit(p, catalogueDu(get())) && p.id !== ici).map((p) => p.id);
  if (!lieux.length) return sansRumeur(auteur);
  if (lieux.length === 1) tirerLaRangee(get, set, auteur, { porteur, table, lieux });
  else pushDie(set, {
    id: RUMEUR_LIEU, kind: RUMEUR_LIEU, label: t('lm.deDuLieuDeLaRumeur'), icon: 'voyage/boussole', actorId: auteur.id,
    spec: { n: 1, sides: lieux.length }, meta: { rumeurATirer: { porteur, table, lieux } },
  }, purposeDeLaCascadeEnCours);
  return [];
}

function tirerLaRangee(get: Get, set: Set, auteur: Combatant, rumeurATirer: RumeurATirer): void {
  const { tableId, enjeu } = TIRAGE[rumeurATirer.table];
  pushStep(set, (index) => tableStep({
    id: `${RUMEUR_RANGEE}-${index}`, kind: RUMEUR_RANGEE, label: t('lm.rumeurEntendue'), icon: 'voyage/boussole', actorId: auteur.id,
    table: { tableId }, stake: combatStakeRef(enjeu, undefined, get().catalogue), meta: { rumeurATirer },
  }), purposeDeLaCascadeEnCours);
}

/** La rumeur `rangee` de `table` sur le lieu `placeId`, une par sens qu'elle dit (`biensDeLaRumeur`), ajoutée à celles de sa
 *  compagnie : même table, même sens, même lieu et mêmes biens ne s'empilent pas. Rend les pistes, ou le constat qu'aucune
 *  n'est neuve. MSRC 40 l.176 ; Salzenmund 71 l.98-113 */
function retenirLaRumeur(get: Get, set: Set, auteur: Combatant, { porteur, table }: RumeurATirer, placeId: IdDeLieu, rangee: string): Applique {
  const { worldMap, catalogue: cat, gameTime } = get();
  const lieu = garanti(worldMap?.places.find((p) => p.id === placeId), placeId, 'lieu de la rumeur');
  const row = garanti(rangeeDeRumeur(rangee, table, cat), rangee, 'rangée de rumeur');
  const board = rumeursDePrix(get());
  const neuves = SENS_DE_RUMEUR.flatMap((sens): RumeurDePrix[] => {
    const biens = biensDeLaRumeur(row, sens);
    if (!biens || board.some((r) => r.table === table && r.sens === sens && r.porteur === porteur && r.placeId === placeId && r.biens.join(',') === biens.join(','))) return [];
    return [{ genre: 'prix', porteur, placeId, biens: [...biens], mult: multDesRumeurs(table, cat), table, rangee, sens, jour: dayIndex(gameTime) }];
  });
  if (!neuves.length) return sansRumeur(auteur);
  set((s) => ({ rumeurs: [...s.rumeurs, ...neuves] }));
  return neuves.map((r) => entreeDePiste({
    genre: 'rumeur', biens: r.biens.map((id) => ({ category: 'cargoes', id })), lieu: { id: lieu.id, nom: dataLabel(lieu.label) },
    ...(r.table === 'contrebande.json' ? { milieu: r.sens } : {}),
  }));
}

const tablesDesRumeurs = memoParIdentite((cat: Catalogue) => new Map<string, TableStepDef>(TABLES_DE_RUMEURS.flatMap((table): [string, TableStepDef][] => {
  const rumeurs = cat[table]?.rumeurs;
  if (!rumeurs) return [];
  const biens = (id: string) => [...new Set(SENS_DE_RUMEUR.flatMap((sens) => biensDeLaRumeur(garanti(rangeeDeRumeur(id, table, cat), id, 'rangée de rumeur'), sens) ?? []))]
    .map((c) => nomDeLaCargaison(c, cat)).join(', ');
  return [[TIRAGE[table].tableId, {
    label: t('lm.rumeurEntendue'),
    die: deDeLaTableTiree(rumeurs),
    rows: rumeurs.entries.map(({ id, min, max }) => ({ id, min, max, label: biens(id) })),
    lines: (die) => rumeurs.entries.filter((e) => die >= e.min && die <= e.max).map((e) => ('label' in e ? e.label : garanti(e.desc, e.id, 'texte de la rumeur matérialisé'))),
  }]];
})));

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = [RUMEUR_LIEU, RUMEUR_RANGEE] as const;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    [RUMEUR_LIEU]: (get, set, step, auteur) => {
      const charge = step.meta?.rumeurATirer;
      if (!charge || !auteur || !step.de?.result) return {};
      tirerLaRangee(get, set, auteur, { ...charge, lieux: [charge.lieux[step.de.result.total - 1]] });
      return {};
    },
    [RUMEUR_RANGEE]: (get, set, step, auteur) => {
      const charge = step.meta?.rumeurATirer;
      const tiree = step.table?.result;
      return charge && auteur && tiree ? { applique: retenirLaRumeur(get, set, auteur, charge, charge.lieux[0], tiree.id) } : {};
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
  famillesTirables: [tablesDesRumeurs],
} satisfies FragmentDeTables;
