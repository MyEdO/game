import { careers, levelsForCareer } from '../data';
import type { StatusTier } from '../engine/money';

/** La première carrière dont un niveau porte le Statut `tier` `standing`, et ce niveau. */
export function carriereAuStatut(tier: StatusTier, standing: number): { career: string; careerLevel: number } {
  for (const c of careers) {
    const i = levelsForCareer(c.id).findIndex((l) => l.status.tier === tier && l.status.standing === standing);
    if (i >= 0) return { career: c.id, careerLevel: i + 1 };
  }
  throw new Error(`aucune carrière au Statut ${tier} ${standing}`);
}
