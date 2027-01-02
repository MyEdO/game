import type { HitLocation, Weapon } from '../../engine/types';
import type { JetPourToucher } from '../../engine/items/armure';
import type { Dir8 } from '../../geometry/dir8';
import type { OpsCtx } from '../../engine/ops/contexte';
import type { AttackResult } from '../../engine/modeDeCombat';
import type { ManoeuvreComposee } from '../../engine/creatureAttacks';
import type { OrigineCritique } from '../../engine/critical';
import type { Maladresse } from '../../engine/oups';
import type { Pt } from '../monde/path';
import type { IssueDeTest } from '../../engine/issueDeTest';
import type { SeuilDeSauvegarde } from '../../engine/traits/dispatch';
import type { AmortiParTest } from '../../engine/mitigation';
import type { IncantationDuProjectile } from '../../engine/testDeMagie';
import type { FaitDAvantage } from '../../engine/faits';
import type { SauvegardeSuite, ToucheDeProjectile, SortSurLaCible, SuiteDeCoup } from './coup';
import type { BladeTrapFreeze } from './gels';
import type { ToucheSansJet } from './critique';

/** L'étape d'un vortex : la zone qui se déplace, et le cap déjà choisi ou tiré. VDM 10 l.78-97 */
export interface EtapeDeVortex { zoneId: string; cap?: Dir8; mene?: true }

/** LA TOUCHE d'une manœuvre sur UNE cible qui a perdu l'opposition (ou n'en avait pas), en DONNÉE : son Indice déjà lu
 *  contre la cible, l'issue de chaque camp, le Sort qu'elle délivre, et la sauvegarde, le Destin et l'absorption de la cible déjà décidés à
 *  leur fenêtre. LDB 85 l.98 ; LDB 47 l.505 ; CRB 025 l.25 ; #6166 */
export interface ToucheDeManoeuvre {
  attackerId: string;
  targetId: string;
  def: ManoeuvreComposee;
  indice: number;
  /** L'issue du jet de l'attaquant et celle du jet de la cible, chacune lue par les effets de son camp ; absentes sans
   *  opposition. */
  issues?: { attaquant: IssueDeTest; cible: IssueDeTest };
  /** Le Sort que la manœuvre délivre, au DR que la cible subit (`drDuSortContre`). LDB 47 l.505 */
  sort?: IncantationDuProjectile['sort'] & Required<Pick<OpsCtx, 'drDIncantation'>>;
  /** La sauvegarde de la cible déjà tombée, jumelle d'`AttackResult.sauvegarde`. LDB 85 l.98 */
  sauvegarde?: AttackResult['sauvegarde'];
  destin?: AttackResult['destin'];
  /** Les Blessures que l'objet porté de la cible retranche, jumelles d'`AttackResult.absorption`. ADE II 21 l.479 */
  absorption?: AttackResult['absorption'];
}

/** CHARGE d'une étape de SAUVEGARDE « 1d10 ≥ Indice » (#1508) : les seuils RESTANT à jouer (grappe
 *  dépendante — le N+1 ne s'ouvre que si le N a raté, `hitModifiers.seuilsDeSauvegarde`), le premier
 *  étant celui de CETTE étape, et la suite du coup, suspendue avant toute mutation de la cible. */
export interface PendingWardSave {
  seuils: SeuilDeSauvegarde[];
  suite: SauvegardeSuite;
  /** Le dé inverse d'une sauvegarde : atteint, il fait toucher le coup manqué. VDM 78 l.89 */
  rattrape?: true;
}

/** CHARGE d'une étape d'ABSORPTION : l'objet `objet` (uid) du porteur retranche le dé des Blessures du coup, et la suite du
 *  coup, suspendue avant toute mutation de la cible. ADE II 21 l.479 */
export interface PendingAbsorption {
  objet: string;
  suite: SauvegardeSuite;
}

/** CHARGE d'une étape de Test qui AMORTIT un coup d'arme : ce que la réussite en retranche, et la suite du coup, suspendue
 *  avant toute mutation de la cible. VDM 69 l.50 */
export interface PendingAmorti {
  op: AmortiParTest;
  suite: Extract<SauvegardeSuite, { mode: 'melee' }> | { mode: 'sansJet'; sansJet: Extract<ToucheSansJet, { mode: 'melee' }> };
}

/** CHARGE de l'étape dont le dé tire le corps où part le coup renvoyé : le coup suspendu, son `amorti` à 0 Dégât, et les ids des
 *  corps, dans l'ordre des faces. VDM 69 l.50 */
export interface RenvoiDuCoup extends Pick<PendingAmorti, 'suite'> {
  amorti: AttackResult;
  corps: string[];
}

/** Un coup d'arme porté, tel que ses effets le relisent. */
export interface CoupPorte {
  attackerId: string;
  targetId: string;
  weapon: Weapon;
  res: AttackResult;
}

/** Ce qu'un coup fait à d'autres que sa victime, et que le Destin de celle-ci peut éviter (`combat/effetsDuCoup.ts`), joué par
 *  `combat/critiquesDuCoup.jouerLEffetDuCoup`. JSON-sérialisable : il attend sur la fenêtre de Destin. LDB 17 l.32 */
export type EffetDuCoup =
  /** L'Avantage que le coup a déplacé, `touche` s'il a porté ; `gagnant`, celui dont il est le premier gain du Round. Il se
   *  défait avec un coup évité. LDB 13 l.123 ; LDB 14 l.217 */
  | { genre: 'avantage'; faits: readonly FaitDAvantage[]; touche: boolean; gagnant?: string }
  | { genre: 'critique'; subie: boolean; origine: OrigineCritique; cibleId: string; auteurId?: string; lieu: HitLocation; arme?: Weapon; woundsDealt?: number }
  | { genre: 'perte'; cibleId: string; perdues: number; types: readonly string[] }
  | { genre: 'touche'; coup: CoupPorte }
  | { genre: 'toucheSansJet'; attackerId: string; targetId: string; weapon: Weapon; location?: HitLocation; jet: JetPourToucher; issue?: IssueDeTest; blessures: number }
  | { genre: 'projectile'; touche: ToucheDeProjectile; lieu: HitLocation; infligees: number; types: readonly string[] }
  | { genre: 'sort'; sort: SortSurLaCible; blessures: number }
  | { genre: 'rebond'; touche: ToucheDeProjectile; blessures: number }
  | { genre: 'apresCoup'; queue: QueueDuCoup };

/** L'APRÈS-COUP d'un coup appliqué (#1508 T3b-4) — UNE liste ordonnée de temps, jouée par
 *  `combat/apresLeCoup.jouerLApresCoup` depuis le temps porté par la queue (`QueueDuCoup.depuis`). L'ordre est
 *  un choix `maison` (le livre est muet sur l'ordre) : `LDB 14 l.9`, `l.19` ; CRB 036 l.214. */
export const APRES_COUP = ['oupsAttaquant', 'oupsDefenseur', 'murmures', 'reaction', 'volee', 'suite', 'secondeArme'] as const;
export type TempsDApresCoup = typeof APRES_COUP[number];

/** LA QUEUE d'un coup appliqué (#1508 T3b-4) : ce qu'il faut pour rejouer son après-coup, et le TEMPS
 *  où le reprendre (`depuis`) — une fenêtre ouverte par un temps emporte la queue au temps SUIVANT.
 *  JSON-sérialisable : elle voyage sur l'étape (Maladresse du défenseur, dé de casse d'arme). */
export interface QueueDuCoup {
  attackerId: string;
  targetId: string;
  weapon: Weapon;
  res: AttackResult;
  suite: SuiteDeCoup;
  depuis: TempsDApresCoup;
  /** La cible avait le Momentum avant la touche : l'événement `onToucheMalgreLaDefense` de l'après-coup le dit
   *  (`elanEnJeu`), après les États et Critiques du coup. CRB 021 l.522 */
  elanAvantLaTouche?: true;
  /** Ceux de l'échange qui l'ont évité par le Destin : leur Maladresse ne se joue pas. LDB 17 l.32 */
  evitePar?: readonly string[];
  /** La case que vise un pilonnage, à la place de sa cible. AA 78 l.33 */
  centre?: Pt;
  /** Le choix d'annuler la Maladresse du temps `depuis` est fait (`maladresseAAnnuler`). DPG 34 l.383 */
  maladresseDecidee?: true;
}

/** CE QUE LE DÉ D'UNE CASSE D'ARME RE-JOUE (#1508 T3b-4) — union par SITE DE REPRISE, patron
 *  `SauvegardeSuite` : chaque membre nomme le point d'application qui ré-entre avec le dé tombé, et
 *  porte ce que la reprise ne saurait pas rebâtir. JSON-sérialisable : elle voyage sur l'étape. */
export type RepriseDeCasse =
  | {
    mode: 'oups';
    actorId: string;
    weapon: Weapon;
    /** Ce que joue la Maladresse, et sa table quand elle la tire (`engine/oups.oupsTire`). */
    maladresse: Maladresse;
    /** La queue du coup dont cette Maladresse est un temps d'après-coup. Absente quand la
     *  Maladresse ne vient pas d'un coup en cours (fenêtre de Maladresse du héros). */
    coup?: QueueDuCoup;
  }
  | { mode: 'piegeALame'; defenderId: string; bt: BladeTrapFreeze; net: number };

/** CHARGE d'une étape de la GRAPPE de dés d'une CASSE D'ARME (#1508 T3b-4) — Sauvegarde Solide
 *  (`LDB 60 l.30`), table de la Maladresse (LDB 14 l.21-30 ; CRB 036 l.102) et table des Incidents par Salve (`AA 79 l.44-51`) : les dés DÉJÀ TOMBÉS de la
 *  grappe, par clé (`engine/oups.desDOups`), et le point d'application qui les consommera. La
 *  demande que CETTE étape sert est celle que la grappe rend en tête avec ces dés-là — rien n'est
 *  recopié, donc rien ne peut diverger de ce que la fenêtre a montré (patron `effets/operationsDe`). */
export interface PendingCasseDArme {
  des: [string, number][];
  reprise: RepriseDeCasse;
}
