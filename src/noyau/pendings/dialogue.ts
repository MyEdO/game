import type { Cuvee } from '../../engine/brassage';
import type { FacesDeNaissance } from '../../engine/dice';
import type { ActiviteDuTest } from '../../engine/conditionsDuFlux';
import type { EffectSource } from '../../engine/types';
import type { Dialogue } from '../monde/scene';
import type { GameOp } from '../../data/schemas/grammaire/mecanique/typesDesOps';
import type { IdDActivite } from '../designations';
import type { OpsCtxPorte } from './cloture';
import type { CompositionDActivite } from '../verdictsDInterlude/composition';

/** CONVERSATION EN COURS : le dialogue ouvert, le nœud courant, l'interlocuteur de session, et la
 *  `session` — id MONOTONE posé à l'ouverture par l'unique fabrique `ouvrirDialogue`
 *  (`noyau/dialogue.ts`). La session REGROUPE les tours d'une même conversation à la relecture : deux
 *  visites au même PNJ portent deux ids, là où `dialogueId` seul les confondait. */
export interface EtatDialogue {
  dialogue: Dialogue;
  nodeId: string;
  speakerId?: string;
  /** La scène où se tient l'interlocuteur à qui l'on parle de loin (op `reveler` `parole`). VDM 45 l.147 */
  absent?: string;
  session: number;
}

/** Avancée d'un dialogue une fois un Test suspendu résolu : transition vers un nœud (dialogue ET
 *  session CONSERVÉS — on avance DANS la conversation, on n'en ouvre pas une autre), ou clôture. */
export type DialogueTransition = EtatDialogue | { close: number };

/** Le héros qui porte un Flow (`runFlow`) ; ce qui l'a tiré (`source`), dont une rangée de table (`sourceDeRangee`), sous quoi ses faits et les ops du
 *  monde de ses branches s'écrivent (`jouerLesOpsDuMonde`) ; l'Activité d'interlude qu'il pratique (`activite`), que ses
 *  Tests jettent (`modulerLeJet`) ; l'Activité dont son Test est celui et son gibier (`activiteDuTest`) ; `pourSaCompagnie` : le Flow est celui de toute la compagnie du héros, qui en est le
 *  référent : ses Conditions se jugent sur elle, ses Tests se proposent à chacun de ses membres ; `objet` : l'objet
 *  en jeu, parmi ceux du héros, que lisent ses ops ; `ouvrage` : l'uid de la gravure du héros qu'elles avancent ; `cuvee` : celle que donnent ses ops (VDM 75 l.280) ; `composition` : ce que son Activité
 *  d'interlude a choisi, que lisent ses Effets (`EFFETS_D_INTERLUDE`) ; `coque` : l'id de ce que vise, en bataille, une feuille du
 *  navire ; `ctx` : le contexte de la feuille de combat ou de Sort qu'il joue au navire. LDB 22 l.5 ; LDB 23 l.195 ; CRB 024 l.50-54 ;
 *  CRB 046 l.5 ; CRB 047 l.5 ; Lustria 83 l.108 ; ADE II 21 l.104-115 ; DPG 33 l.49 ; HEPG 46 l.137 */
export interface PorteurDuFlow { heroId: string; source?: EffectSource; activite?: IdDActivite; activiteDuTest?: ActiviteDuTest; pourSaCompagnie?: true; objet?: ObjetEnJeu; ouvrage?: string; cuvee?: Cuvee; composition?: CompositionDActivite; coque?: string; ctx?: OpsCtxPorte }

/** L'objet en jeu d'un Flow, par son uid, et les termes de la commande qui l'a fait naître (op `commanderUnOuvrage`), s'il
 *  en vient. ADE II 21 l.104-115 */
export interface ObjetEnJeu { uid: string; commande?: CommandeDOuvrage }

/** Les termes d'un artefact commandé : ses semaines de travail, et les artisans qui en jettent le produit fini, aux faces
 *  `faces` des dés de leurs fiches. ADE II 21 l.58, l.83 ; #7589 */
export interface CommandeDOuvrage extends Pick<Extract<GameOp, { op: 'commanderUnOuvrage' }>, 'artisans'> { semaines: number; faces: FacesDeNaissance }
