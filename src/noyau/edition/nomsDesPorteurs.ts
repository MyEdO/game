/** Le nom sous lequel l'éditeur liste un porteur (`FormulaireDuPorteur.nom`, `src/noyau/sceneEditLecture.ts`). #5671 */
import { entreeDe, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import type { PoseDeCarte, TraceDeCarte, ZoneDeCarte } from '../../data/schemas/grammaire/decor';
import { libellesDesMotifs } from '../../data/schemas/motifs';
import { t } from '../../i18n';

export const leTitre = ({ titre }: { titre: string }): string => titre;
export const leLibelle = ({ label }: { label: string }): string => label;

const LIBELLE_DES_MOTIFS = libellesDesMotifs('seme', 'symbole', 'aplat', 'trace');
/** Un élément du décor se nomme de son motif et du lieu qu'il montre. */
export function nomDuMotifPose({ motif, lieu }: PoseDeCarte | ZoneDeCarte | TraceDeCarte, { catalogue }: { catalogue: Catalogue }): string {
  const nom = LIBELLE_DES_MOTIFS[motif], du = entreeDe('locations', lieu?.id, catalogue)?.label;
  return du ? t('ecran.editeur.logique.motifDuLieu', { motif: nom, lieu: du }) : nom;
}
