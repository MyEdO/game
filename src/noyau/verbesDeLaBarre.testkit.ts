import type { Offre } from './verbesDeLaBarre';
import type { ActionDef } from './gestesOfferts';

interface OffresParPorteur { porteurId: string; offres: Offre[] }

/** Les offres d'une SURFACE qui offre par candidat (pastilles du champ, gestes secondaires d'une alvéole),
 *  groupées par PORTEUR. Une offre sans porteur n'y désigne personne (garde `action-atteignabilite`). */
export function offresParPorteur(offres: readonly Offre[], surface: ActionDef['surface']): OffresParPorteur[] {
  const groupes = new Map<string, OffresParPorteur>();
  for (const o of offres) {
    if (o.def.surface !== surface || !o.porteurId) continue;
    const g = groupes.get(o.porteurId) ?? { porteurId: o.porteurId, offres: [] };
    g.offres.push(o);
    groupes.set(o.porteurId, g);
  }
  return [...groupes.values()];
}
