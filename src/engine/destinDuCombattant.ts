/** L’entrée, le retrait et le décès d’un combattant. */
import type { RefDesignee } from '../data/schemas/grammaire/ref';
import type { NatureDeMention } from '../data/schemas/grammaire/valeurs/monnaie';
import type { DotationDeMention } from '../data/schemas/grammaire/reference';
import type { IdsParEspace } from '../data/schemas/_ids.generated';
import type { DrsDuCtx } from './formule';
import type { EffectSource } from './lignesDeModificateur';

/** Une Terreur subie (ADE II 31 l.5) : les États Brisé qu'elle a infligés, et les Groupes perçus de sa cause
 *  (`groupesPercus`), vides pour une cause sans Groupe. */
export interface TerreurSubie {
  brise: number;
  groupes: string[];
}

/** Une mention portée : sa nature, son libellé imprimé, la sorte d'établissement d'un immeuble, celle du Contact qui reste à
 *  poser (`poserLesContactsDeDepart`) et son nombre. */
export interface MentionDuPorteur {
  nature: NatureDeMention;
  label: string;
  sorte?: DotationDeMention['sorte'];
  contact?: DotationDeMention['contact'];
  nombre: number;
}

/** Cases d'un niveau de carrière : Augmentations et Talents de carrière achetés, ids des dotations du niveau suivant
 *  acquises. CRB 018 l.21-25 */
export interface CasesDuNiveau { achats: number; dotations: string[] }

/** CRB 021 l.203 */
export type CauseDuDeces =
  /** `source` : le sort qui frappe. VDM 63 l.267 */
  | { genre: 'coup'; assaillantId?: string; source?: EffectSource }
  | { genre: 'agonie' }
  | { genre: 'hemorragie' }
  | { genre: 'maladie'; maladieId?: string }
  | { genre: 'effet'; source?: EffectSource }
  | { genre: 'noyade' }
  /** LDB 18 l.344 */
  | { genre: 'suffocation' }
  /** `source` : le sort qui bannit. LDB 85 l.98 ; LDB 48 l.339 */
  | { genre: 'bannissement'; source?: EffectSource }
  /** LDB 85 l.199 */
  | { genre: 'dissolution' }
  /** `source` : l'Activité qui finit sa captivité. MyEdO/game#5215 */
  | { genre: 'captivite'; source: EffectSource };

/** Une mort constatée : sa cause, et la minute de jeu où le balayage l'a notifiée (`constaterLesMisesHorsDeCombat`). VDM 39 l.29 */
export type Deces = CauseDuDeces & { a?: number };

/** Ce que l'incantation donne à son op `summon` : sa durée en Rounds (`null` : aucune échéance par Round), sa fin à l'horloge
 *  (`gameTime`), la divinité de la Prière (absente : le culte du lanceur), le libellé du sort et son id (absent pour un trait). LDB 40 l.84 */
export interface PorteeDInvocation extends DrsDuCtx {
  rounds?: number | null;
  jusqua?: number;
  divinite?: string;
  label?: string;
  spellId?: string;
  /** Le lancer qui invoque (`OpsCtx.lancement`). */
  lancement?: string;
}

/** L'Entreprise de départ d'un héros, choisie à l'Étape 5 de sa création : la sorte d'établissement qu'elle fonde, l'apport
 *  payé sur sa richesse de départ, en sous de cuivre, le créancier qui prête le reste du coût, et la Compétence que sert son
 *  atelier. ADE3 06 l.20, l.24 ; ADE3 11 l.19 */
export interface EntrepriseDeDepart { sorte: IdsParEspace['lieux-services.json']; apport: number; creancier?: string; competence?: RefDesignee }

/** CRB 021 l.203 ; CRB 047 l.53 */
export type Destinee = { nature: 'proposee' | 'convenue'; texte: string } | { nature: 'table'; rangee: string };
