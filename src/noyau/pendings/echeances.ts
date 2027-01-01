import type { IdDeLieu } from '../../lib/idDeLieu';
import type { CampDeLaRencontre } from '../../engine/relations';
import type { Enfant } from '../../engine/enfant';
import type { Combatant, EffectSource } from '../../engine/types';
import type { PorteurDeFiche } from '../../engine/statblock';
import type { Pt } from '../monde/path';
import type { Effect, Flow } from '../../data/schemas/defs-scenes/effets';
import type { GameOp } from '../../data/schemas/grammaire/mecanique/typesDesOps';
import type { PlayerText } from '../../i18n/playerText';
import type { Money } from '../../engine/money';
import type { IdParticipantDeCampagne } from '../participantsDeCampagne';
import type { LootGear } from './butin';

/** Reconstitution DIFFÉRÉE programmée à la mort (Gardien éternel, Renaissance du phénix) : à l'échéance d'un `ScheduledEffect`,
 *  ré-invoque la fiche `summon.porteur` (celle du défunt pour `ref:'self'`, #1882) près de `caster.pos`, ou du groupe sans elle, dans la scène
 *  `sceneId`, ou la première où il se tient sans elle, dans le camp de `caster.camp` (cf. `summonFlow.applySummon`), ou au retour du groupe dans cette scène
 *  (`summonFlow.jouerLesRetours`). `caster` est un INSTANTANÉ minimal du
 *  défunt — les seuls champs lus par `applySummon` (id/name/kind/pos). */
export interface ScheduledRespawn {
  caster: { id: string; label: string; camp: Combatant['camp']; pos?: Pt };
  sceneId?: string;
  summon: { porteur: PorteurDeFiche; count: number; camp?: Extract<GameOp, { op: 'summon' }>['camp']; blessures?: number };
  /** L'effet qui la programme, dont le foyer s'éteint à l'échéance. SWC 06 l.89 */
  source?: EffectSource;
}
/** L'événement de port `id` de l'escale à `placeId`, sous la permission `relache` de faire relâche à terre.
 *  MDG 79 l.50, l.164 */
export interface EvenementDePort { id: string; placeId: IdDeLieu; relache: boolean }
/** Une naissance à venir : la mère et le père, leur id et leur nom au jour de la conception. LDB 43 l.50 */
export interface NaissanceAVenir { mere: Enfant['avec']; pere: Enfant['avec'] }
/** Entrée de la file d'effets PROGRAMMÉS (runtime, Lot 0), déclenchée quand l'horloge atteint `executeAt`
 *  (minute absolue `gameTime`), sauf si `cancelFlag` a été posé entre-temps. Quatre charges possibles : un
 *  `flow` (minuterie `delayedEffect` : exécuté via runFlow → branches/Test possibles) OU un `respawn`
 *  (reconstitution d'une créature à la mort — résolu par `applySummon`) OU un `evenementDePort` OU une `naissance`. `participant` : le joueur à qui elle
 *  est parmi plusieurs bandes, posé par `avecLaMinuterie` ; absent, elle est à toute la partie. MyEdO/game#5325 */
export interface ScheduledEffect {
  participant?: IdParticipantDeCampagne;
  executeAt: number;
  flow?: Flow;
  cancelFlag?: string;
  respawn?: ScheduledRespawn;
  /** Son lanceur et sa cible, dont le départ le perd, comme un combat ; tenus au repos jusqu'à l'échéance
   *  (`Combatant.soinJusqua`), ou le seul lanceur `de` d'une prière, `engagee` dès que finit le tour où il l'a commencée. LDB 43 l.20, l.97 */
  interruptible?: { entre: string[]; priere?: { de: string; engagee: boolean } };
  /** L'événement de port tiré à l'accostage, qui survient à son heure. MDG 79 l.50 */
  evenementDePort?: EvenementDePort;
  /** La naissance à son terme, éteinte si la mère n'y vit plus (`noyau/enfants.ts`). LDB 43 l.50 */
  naissance?: NaissanceAVenir;
  /** Le détenu dont l'effet est le terme : retiré avec sa détention (`noyau/justiceFlow.ts`). MyEdO/game#7420 */
  detenu?: string;
}
/** Les drapeaux du groupe et la file des minuteries avant une échéance commune à plusieurs bandes. MyEdO/game#5325 */
export interface AvantLEcheance { flags: Record<string, boolean>; scheduledEffects: ScheduledEffect[] }
/** Récompenses capturées à la victoire (pour l'écran de fin de combat) : PX gagnés par héros, or récupéré,
 *  butin (noms d'objets, dans l'inventaire de groupe, assignables à un héros), ennemis vaincus (groupés). */
export interface PendingVictory {
  /** PX gagnés, par id de héros placé (`herosPlaces`) : seuls ceux qui en ont gagné. */
  xp: Readonly<Record<string, number>>;
  gold: Money;
  /** Les objets du butin, hors l'argent des vaincus, déjà versé (`verserLesBourses`) et compté dans `gold`. MyEdO/game#7875 */
  gear?: LootGear[];
  /** Les vaincus par fiche et par vue du groupe (`porteurEnVue`) : un groupe hors de vue porte le nom neutre (#4017). */
  defeated: { nom: PlayerText; count: number; creatureId?: string; enVue: boolean }[];
  /** Le destinataire de chaque ligne de `gear`, par `uid` de ligne : réparti à l'ouverture (`repartirLeButin`), changé par
   *  `destinerLaLigne`, livré à la sortie (`livrerLeButin`) ; la dépouille sans destinataire reste sur place. MyEdO/game#7875 */
  destinataires: Readonly<Record<string, string>>;
  /** Créatures déjà récoltées (« Précieuses Entrailles », ZI) sur cet écran — grise le bouton (par id). */
  harvested?: string[];
  /** Effets DIFFÉRÉS à la sortie de la victoire (téléport/dialogue/combat) — sinon ils masquent l'écran (#9). */
  onContinue?: Effect[];
  /** COOP (spec §4bis) : ✓ de chaque siège — l'écran est synchronisé, l'hôte ferme à l'unanimité. */
  readyBySeat?: Record<number, boolean>;
}
/** Une perte d'un membre au combat : sa mort, sa sortie (`exitReason`), sa mise hors de combat (`inconscient`), un
 *  critique subi (`critEntriesSuffered`), une séquelle de fiche (`traumas.json`). #5742, #7160 */
export type Perte =
  | { genre: 'mort' }
  | { genre: 'sortie'; raison: NonNullable<Combatant['exitReason']> }
  | { genre: 'horsDeCombat' }
  | { genre: 'critique'; critId: string }
  | { genre: 'sequelle'; traumaId: string };
/** Les pertes d'un membre, dans l'ordre : mort, sortie, hors de combat, critiques, séquelles. #5742 */
export interface PertesDuMembre { heroId: string; pertes: Perte[] }
/** Les pertes de chaque camp d'un combat reporté : le groupe, et ceux où un joueur a une bande. MyEdO/game#5210 */
export type PertesDesCamps = Readonly<{ groupe: PertesDuMembre[] } & Partial<Record<CampDeLaRencontre, PertesDuMembre[]>>>;
