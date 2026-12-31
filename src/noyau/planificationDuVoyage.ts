/**
 * LA PLANIFICATION DU VOYAGE hors des routes : l'Activité d'avant le départ que nomme le profil (`enPleineNature.activites.depart`),
 * jouée d'office par ses `voyageurs` au départ du trajet, là où se joue le Test d'orientation d'une route tracée. Son Flow dit qui peut
 * planifier, les Tests et les relances gagnées (op `freeReroll`). DSLF 115 l.17-35
 */
import { coutureStep } from './etapesSansTest';
import type { ActivityDef } from '../engine/equipageDEtape';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { dataLabel } from '../data/schemas/dataLabel';
import { garanti } from '../lib/garanti';
import type { VoyageursDuTrajet } from './compagnies';
import { jouerLeFlowDeLaCompagnie } from './effets/effets';
import type { Jeu } from './etat';
import type { Get } from './flowTypes';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { milieuxDeLEtape } from './milieuxDeLaCarte';
import { joueSesRencontresDuJour, referentDesVoyageurs } from './rencontresDeVoyage';
import type { BuiltCascadeStep } from './stepBrand';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';
import { enPleineNature, metaDesVoyageurs, trajetDEtape, voyageursDuMeta } from './voyageursDuTrajet';

/** Le genre d'étape que ce module déclare (table `appliers`) : la planification au départ. */
export const GENRES_D_ETAPE = ['etapeDepart'] as const;
const [PLANIFICATION] = GENRES_D_ETAPE;

/** L'Activité d'avant le départ des `voyageurs`, sur leur route ; `undefined` sur une route tracée, sous un profil qui n'en nomme pas, à
 *  qui n'affronte pas la pleine nature (`joueSesRencontresDuJour`). PUR. DSLF 115 l.17 */
function activiteDuDepart(s: Jeu & CatalogueDeLaPartie, voyageurs: VoyageursDuTrajet): ActivityDef | undefined {
  const { routeId, contourne } = garanti(trajetDEtape(s, voyageurs), PLANIFICATION, 'trajet en cours');
  const depart = joueSesRencontresDuJour(s, voyageurs) ? enPleineNature(s.worldMap, routeId, contourne, s.catalogue)?.activites?.depart : undefined;
  return depart && garanti(entreeDe('activities', depart.id, s.catalogue), depart.id, 'Activité d’avant le départ');
}

/** L'étape qui joue la planification des `voyageurs` au départ (`activiteDuDepart`), aucune sans elle. DSLF 115 l.17 */
export function etapeDePlanification(get: Get, voyageurs: VoyageursDuTrajet): BuiltCascadeStep[] {
  const def = activiteDuDepart(get(), voyageurs);
  return def ? [coutureStep({ id: 'planification-du-voyage', kind: PLANIFICATION, icon: 'navigation/campagne', label: dataLabel(def.label), meta: metaDesVoyageurs(voyageurs) })] : [];
}

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    /** DSLF 115 l.30-35 */
    [PLANIFICATION]: (get, set, step) => {
      const voyageurs = voyageursDuMeta(step.meta);
      const s = get();
      const { id, flow, label } = garanti(activiteDuDepart(s, voyageurs), step.id, 'Activité d’avant le départ');
      const { routeId } = garanti(trajetDEtape(s, voyageurs), step.id, 'trajet en cours');
      const milieux = milieuxDeLEtape(s, routeId, s.catalogue, voyageurs === 'groupe' ? undefined : voyageurs.compagnie);
      return jouerLeFlowDeLaCompagnie(get, set, referentDesVoyageurs(s, voyageurs), garanti(flow, id, 'Flow de la planification'), label, { activite: id, activiteDuTest: { id, milieux } });
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
} satisfies FragmentDeTables;
