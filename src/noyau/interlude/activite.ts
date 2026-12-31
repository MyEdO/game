import type { Jeu } from '../etat';
import type { GENRES_D_ETAPE } from './tables';
import type { TestDesigne } from '../../engine/skills';
import type { EffectSource } from '../../engine/types';
import type { CascadeRoll, CascadeStep } from '../pendings/cascade';

// ── Activités (LDB 23) — le Test d'une Activité est une étape de la cascade ─────────────────────

/** Le genre d'étape du Test d'une Activité du catalogue (`ouvrirLeTestDeLOuvrage`). LDB 23 l.5 */
export const ACTIVITE_KIND = 'activite' satisfies (typeof GENRES_D_ETAPE)[number];

/** Ce que l'étape du Test d'un ouvrage porte jusqu'à son application (`appliquerLActivite`). */
export interface ActiviteEnCours {
  heroId: string;
  /** L'Activité du catalogue (`activities.json`). */
  activityId: string;
  label: string;
  /** L'ouvrage que le Test avance, et le héros qui l'a engagé (`Chantier`). */
  chantier: { heroId: string; uid: string };
  /** Le héros y ignore ses pénalités de Critique (`testEtenduSansCritiques`). HEPG 45 l.73 */
  critiquesIgnorees?: true;
  /** Le Talent qui mène sans atelier l'ouvrage poursuivi (`OuvrageEnCours.objet`). CRB 021 l.149 */
  concoction?: string;
}

/** L'Activité dont le Test est jeté : ce qu'il teste et son issue. */
export interface ActiviteJetee extends ActiviteEnCours {
  teste: TestDesigne;
  jet: CascadeRoll;
  sl: number;
  success: boolean;
}

export const heroState = (s: Jeu, heroId: string) => s.interlude?.perHero[heroId];

/** L'étape courante quand c'est le Test d'une Activité (`ACTIVITE_KIND`), avec ce qu'elle porte. */
export function etapeDActivite(s: Pick<Jeu, 'pendingCascade'>): { etape: CascadeStep; activite: ActiviteEnCours } | undefined {
  const etape = s.pendingCascade?.participants[s.pendingCascade.cursor];
  const activite = etape?.kind === ACTIVITE_KIND ? etape.meta?.activiteEnCours : undefined;
  return etape && activite ? { etape, activite } : undefined;
}

/** Ancrage de règle des effets d'une Activité d'interlude — l'`ActivityDef` du catalogue (`activities.json`), par id STABLE. */
export const activitySource = (pa: Pick<ActiviteEnCours, 'activityId'>): EffectSource => ({ kind: 'activite', id: pa.activityId });
