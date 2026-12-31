/** L’entrée, le retrait et le décès d’un combattant. */
import type { RefDesignee } from '../data/schemas/grammaire/ref';
import type { NatureDeMention } from '../data/schemas/grammaire/valeurs/monnaie';
import type { DotationDeMention } from '../data/schemas/grammaire/reference';
import type { IdsParEspace } from '../data/schemas/_ids.generated';
import type { DrsDuCtx } from './formule';
import type { EffectSource } from './lignesDeModificateur';

/** UNE exposition à une maladie (op `exposeDisease`) — consommée par le bilan de fin de combat
 *  (Test de Contraction, LDB 20 l.25/51). Les modulateurs viennent de la SOURCE de l'exposition :
 *  Contagieux (Type), EDO 82 l.59-61 → `difficultyShift: -2` (« 2 niveaux plus difficile »,
 *  sens `easeDifficulty` : négatif = plus difficile) + `instant` (« incubation “Instantanée” »). */
export interface DiseaseExposure {
  /** id de la maladie (`maladies.json`). */
  disease: string;
  /** Crans de difficulté du Test de Contraction (sens `easeDifficulty` : négatif = plus difficile). */
  difficultyShift?: number;
  /** Si contractée, l'incubation devient « Instantanée » (symptômes immédiats). */
  instant?: boolean;
  /** La créature qui expose. MSRC 10 l.127 */
  transmetteur?: TransmetteurDeMaladie;
}

/** Ce qu'une maladie garde de la créature qui l'a transmise : ses Groupes et ses Traits (ids). MSRC 10 l.127 */
export interface TransmetteurDeMaladie { groupes: string[]; traits: string[] }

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
  | { genre: 'dissolution' };

/** Une mort constatée : sa cause, et la minute de jeu où le balayage l'a notifiée (`constaterLesMisesHorsDeCombat`). VDM 39 l.29 */
export type Deces = CauseDuDeces & { a?: number };

/** La raison d'une sortie vivante de la rencontre (`sortirDeLaRencontre`). LDB 17 l.31 ; #215 ; #237 */
export type RaisonDuRetrait =
  /** #215 */
  | 'reddition'
  /** #237 */
  | 'prise'
  /** LDB 17 l.31 */
  | 'destin'
  /** MDG 70 l.23 ; #237 */
  | 'naufrage'
  /** NADJ 21 l.125-127 ; #471 */
  | 'firstBlood'
  /** MDG 79 l.58 ; #215 */
  | 'repousse'
  /** MSRC 43 l.72-74 ; LDB 13 l.19 ; CRB 033 l.19 */
  | 'fuite'
  /** LDB 46 l.96 ; LDB 47 l.29 */
  | 'finDInvocation'
  /** LDB 19 l.87-89 */
  | 'damnation'
  /** MDG 79 l.65 */
  | 'retourABord'
  /** LDB 15 l.94 */
  | 'poursuite'
  /** VDM 45 l.25 ; VDM 57 l.148-154 */
  | 'horsDuMonde'
  /** EER 014 l.109 */
  | 'perche';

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

/** La raison d'une entrée dans une rencontre ouverte (`entreeEnPresence`). */
export type RaisonDeLEntree =
  /** LDB 50 l.43 */
  | 'invocation'
  /** Middenheim 38 p.115 */
  | 'reconstitution'
  /** MDG 79 l.62, l.68 */
  | 'abordage'
  /** MSR 21 l.39 */
  | 'renfort'
  /** MDG 79 l.65 */
  | 'assailli'
  /** LDB 15 l.94 */
  | 'rejoint'
  /** VDM 45 l.25 ; VDM 57 l.153 */
  | 'retour';

/** L'Entreprise de départ d'un héros, choisie à l'Étape 5 de sa création : la sorte d'établissement qu'elle fonde, l'apport
 *  payé sur sa richesse de départ, en sous de cuivre, le créancier qui prête le reste du coût, et la Compétence que sert son
 *  atelier. ADE3 06 l.20, l.24 ; ADE3 11 l.19 */
export interface EntrepriseDeDepart { sorte: IdsParEspace['lieux-services.json']; apport: number; creancier?: string; competence?: RefDesignee }

/** CRB 021 l.203 ; CRB 047 l.53 */
export type Destinee = { nature: 'proposee' | 'convenue'; texte: string } | { nature: 'table'; rangee: string };

/** Un enfant conçu : la minute de sa conception, son terme, l'autre parent (nommé au jour de la conception), l'id de sa mère, puis,
 *  né, la minute de sa naissance, son sexe et, si une aura l'a changée, la part de son espérance de vie. LDB 43 l.50 ; VDM 55 l.20 */
export interface Enfant { concuLe: number; terme: number; avec: { id: string; nom: import('../i18n/playerText').PlayerText }; mere: string; neLe?: number; sexe?: import('../data/schemas/grammaire/valeurs/apparence').Sexe; longevite?: number }
