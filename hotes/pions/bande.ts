/** LA BANDE (#5205, #5220) : ce que chaque porteur que le projet lit au noyau par sa porte montre à l'écran de la bande. */
import { horsCombat, type apparenceDuCombattant } from '../../src/hote/projection';
import type { Entite, Puce } from '../../src/hote/elements';

/** Un membre de la bande : le porteur du noyau, tel que l'hôte le lit (`apparenceDuCombattant`). */
export type Membre = Parameters<typeof apparenceDuCombattant>[0];

/** Les séquelles d'un porteur par nature (`label`) : leur nombre, leur issue (« repos N j », les jours de convalescence
 *  les plus longs ; « chirurgie », sinon « permanente », LDB 18 l.208, l.239) et le texte du livre de la première. */
export interface SequelleEnVue { label: string; n: number; issue: string; desc?: string }
export function sequellesDe(c: Membre): SequelleEnVue[] {
  const groupes = new Map<string, { n: number; jours?: number; chirurgie: boolean; desc?: string }>();
  for (const t of c.traumas ?? []) {
    const g = groupes.get(t.label);
    if (g) { g.n++; if (t.recoveryDays != null) g.jours = Math.max(g.jours ?? 0, t.recoveryDays); } else groupes.set(t.label, { n: 1, jours: t.recoveryDays, chirurgie: !!t.needsSurgery, desc: t.desc || undefined });
  }
  return [...groupes].map(([label, g]) => ({
    label, n: g.n, issue: g.jours != null ? `repos ${g.jours} j` : g.chirurgie ? 'chirurgie' : 'permanente', desc: g.desc,
  }));
}

/** La zone des `membres` que le kit montre à la bande (`GABARITS.bande`) : chacun son portrait, ses Blessures, sa bourse
 *  telle que le noyau l'écrit (`bourseDe`) et ses séquelles, fermé s'il est hors du combat. */
export const zoneDeLaBande = (membres: readonly Membre[], bourseDe: (c: Membre) => string): Entite[] => membres.map((c) => {
  const pv = Math.max(0, c.wounds.current);
  return {
    type: 'entite', id: c.id, nom: c.label, ton: horsCombat(c) ? 'ferme' : 'neutre', elements: [
      { type: 'portrait', id: 'portrait', combattant: c.id },
      { type: 'jauge', id: 'blessures', ton: 'neutre', libelle: 'Blessures', courant: pv, max: c.wounds.max, texte: `${pv} / ${c.wounds.max}` },
      { type: 'ligne', id: 'bourse', ton: 'neutre', texte: bourseDe(c), detail: null, touche: null },
      ...sequellesDe(c).map((s, k): Puce => ({ type: 'puce', id: `sequelle/${k}`, ton: 'neutre', libelle: `${s.label}${s.n > 1 ? ` ×${s.n}` : ''}`, valeur: s.issue, detail: null, jeu: null })),
    ],
  };
});
