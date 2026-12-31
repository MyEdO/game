/** LES RETRAITS d'un document élagué (`noyau/persistance/elagage.ts`), nommés au joueur. */
import { DATASET_DE_L_ESPACE } from '../data/schemas/_cles-de-dataset.generated';
import { TYPES } from '../data/schemas/grammaire/ref';
import { t } from '../i18n';
import { DATASETS_A_ENTREE, type DatasetAEntree, type RetraitsDElagage } from '../noyau/index';

/** Le nom au joueur du catalogue `cle`, celui du type d'entité dont l'espace est porté par ce dataset (`TYPES`, `DATASET_DE_L_ESPACE`). */
const nomDuCatalogue = (cle: DatasetAEntree): string =>
  Object.values(TYPES).find((x) => DATASET_DE_L_ESPACE[x.espace]?.cle === cle)?.catalogue ?? cle;

/** Les ids retirés, NOMMÉS pour le message au joueur : « règles optionnelles a, b ; États x ; … ». */
export function nommerLesRetraits(r: RetraitsDElagage): string {
  return [
    ...(r.regles.length ? [t('elagage.regles', { ids: r.regles.join(', ') })] : []),
    ...(r.etats.length ? [t('elagage.etats', { ids: r.etats.join(', ') })] : []),
    ...(r.groupes.length ? [t('elagage.groupes', { ids: r.groupes.join(', ') })] : []),
    ...DATASETS_A_ENTREE.flatMap((cle) => (r.entrees[cle]?.length ? [t('elagage.entrees', { catalogues: nomDuCatalogue(cle), ids: r.entrees[cle].join(', ') })] : [])),
    ...(r.profils.length ? [t('elagage.profils', { ids: r.profils.join(', ') })] : []),
    ...(r.journal?.length ? [t('elagage.journal', { ids: r.journal.join(', ') })] : []),
  ].join(' ; ');
}
