/**
 * LES ÉLÉMENTS DE L'HÔTE (#4411) : les fabriques des maquettes de gabarit, aux formes de celles de l'hôte (`bouton`,
 * `choix`, `ligne`, `src/hote/elements.ts`), qu'une maquette n'importe qu'en type (`.claude/rules/maquettes.md`).
 */
import type { Bouton, Choix, Jeu, Ligne, Ton } from '../../../../../../src/hote/elements.ts';

/** Un bouton qui joue `jeu`. */
export const bouton = (id: string, libelle: string, jeu: Jeu, presse = false, refus: string | null = null): Bouton => ({
  type: 'bouton', id, libelle, jeu, presse, focus: false, detail: null, touche: null, refus,
});

/** Un choix (ou une liste) parmi les boutons `valeurs`. */
export const choix = (id: string, libelle: string, valeurs: Bouton[], type: Choix['type'] = 'choix'): Choix => ({
  type, id, ton: 'neutre', libelle, focus: false, refus: null, valeurs,
});

/** Une ligne. */
export const ligne = (id: string, texte: string, ton: Ton = 'neutre', detail: string | null = null): Ligne => ({ type: 'ligne', id, ton, texte, detail, touche: null });
