import { careers, levelsForCareer } from '../data';
import type { StatusTier } from '../engine/money';

/** La première carrière dont un niveau porte le Statut `tier` `standing`, et ce niveau. */
export function carriereAuStatut(tier: StatusTier, standing: number): { career: string; careerLevel: number } {
  for (const c of careers) {
    const niveau = levelsForCareer(c.id).find((l) => l.statut.tier === tier && l.statut.standing === standing);
    if (niveau) return { career: c.id, careerLevel: niveau.niveau };
  }
  throw new Error(`aucune carrière au Statut ${tier} ${standing}`);
}
