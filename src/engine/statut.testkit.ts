import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { levelsForCareer } from '../data/schemas/catalogue/porteurs';
import { careers } from '../data';
import { statutTenu } from './social';
import { statusBudgetBrass } from './money';

/**
 * Carrière et niveau au Statut le plus haut de la donnée, avec son budget « Tenir les comptes » en sous
 * (LDB 59 l.9-11) — le héros dont les moyens couvrent le plus d'objets.
 */
export function statutLePlusHaut(): { career: string; careerLevel: number; budget: number } {
  let best = { career: '', careerLevel: 1, budget: -1 };
  for (const c of careers) {
    levelsForCareer(c.id, catalogueDuProcessus()).forEach(({ niveau: level }) => {
      const st = statutTenu({ career: c.id, careerLevel: level });
      const budget = statusBudgetBrass(st.tier, st.standing);
      if (budget > best.budget) best = { career: c.id, careerLevel: level, budget };
    });
  }
  return best;
}
