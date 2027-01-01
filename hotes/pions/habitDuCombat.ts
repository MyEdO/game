/** L'HABIT D'UN COMBAT : ce que dessine, à la place des pièces de la scène, une page restée à l'ancien kit. MyEdO/game#7875 */
import type { IssueDuCombat } from '../../src/hote/combat';
import type { Entite } from '../../src/hote/elements';
import type { ZonesDeLEcran } from '../../src/hote/ecran/zones';
import type { ZonesDuRecit } from '../../src/hote/recit';
import type { teteDeScene } from '../kit/combatDeScene';
import type { DessinsDeLHote } from '../kit/elements';

/** Ce qui tient la main : la fin du combat (`recit`), la fenêtre aux zones du combat, ou le tour de l'actif. */
export type MainAMontrer =
  | { recit: ZonesDuRecit }
  | { fenetre: ZonesDeLEcran }
  | { tour: ZonesDeLEcran; pressee?: string; garniture?: Entite; consigne: string | null };

export interface HabitDuCombat {
  /** Le round, l'ordre du tour et le journal. */
  tete: typeof teteDeScene;
  /** Le tour de l'actif, sans la main. */
  attente(z: { 'combat.actif': Entite[]; 'combat.offres': ZonesDeLEcran['combat.offres'] }, d: DessinsDeLHote): string;
  main(m: MainAMontrer & { refus: string | null }, d: DessinsDeLHote): string;
  /** La fin d'un combat rejoué, et sa `suite`. */
  issue(issue: IssueDuCombat, suite: string | null, d: DessinsDeLHote): string;
  /** Le coup porté sur un des siens, dit en `texte`. */
  coupSurUnAllie(texte: string): string;
  /** Les gestes du zoom, et ce qui les ferme à ses bornes. */
  zoom: { dessin: string; borner(champ: HTMLElement, reste: { rapprocher: boolean; eloigner: boolean }): void };
}
