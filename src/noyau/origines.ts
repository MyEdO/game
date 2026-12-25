import { evalCondition, refusDAcces } from '../engine/flowCore';
import type { RaisonDuRefus } from '../engine/journal';
import { catalogueDu } from '../engine/catalogueDu';
import type { Origine } from '../data/schemas/defs-scenes/narratif';
import { conditionCtxDe } from './bourseFlow';
import type { Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';

/** Une origine de la campagne devant le groupe : ce qui la lui ferme (`refusDAcces`, `null` : ouverte), et le texte de sa
 *  première variante vraie (`selonLePersonnage`). */
export interface OrigineEnVue { origine: Origine; refus: RaisonDuRefus | null; selonLui: string | null }

/** Les origines de la campagne (`narratif.origines`) devant le groupe composé, dans l'ordre du paquet : un membre qui
 *  remplit l'accès l'ouvre à tous. PUR. MyEdO/game#7827 */
export function originesDuGroupe(s: Jeu & Partial<CatalogueDeLaPartie>): OrigineEnVue[] {
  const cat = catalogueDu(s);
  const ctx = conditionCtxDe(s);
  return (s.campaignNarratif?.origines ?? []).map((origine) => ({
    origine,
    refus: refusDAcces(origine, ctx, cat),
    selonLui: origine.selonLePersonnage?.find((v) => evalCondition(v.when, ctx, cat))?.texte ?? null,
  }));
}
