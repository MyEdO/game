import type { IconId } from '../data/schemas/icons';

/** Marqueurs NARRATIFS hors LDB 16 (PAS des États `etats.json`, cf. `data-wellformed.test`) : Pétrifié
 *  (LDB 85), sans entrée catalogue — REGISTRE UNIQUE de l'exception (libellé, sévérité, icone) : le
 *  résolveur `etatConnu` et la référence d'État d'une op (`refDEtatSchema`, `data/schemas/grammaire/mecanique/valeursDOp.ts`) le COMPOSENT, aucun n'en garde de copie. */
export const NARRATIVE_MARKERS: readonly { id: string; label: string; gravite: number; icon: IconId }[] = [
  { id: 'petrifie', label: 'Pétrifié', gravite: 95, icon: 'etat/petrifie' },
];

/** `id` est-il un marqueur narratif (`NARRATIVE_MARKERS`) ? */
export const estUnMarqueurNarratif = (id: string): boolean => NARRATIVE_MARKERS.some((marqueur) => marqueur.id === id);
