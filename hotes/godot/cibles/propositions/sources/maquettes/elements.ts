/**
 * LES ÉLÉMENTS DE L'HÔTE (#4411) : les fabriques des maquettes de gabarit, aux formes de celles de l'hôte (`bouton`,
 * `choix`, `ligne`, `puce`, `src/hote/elements.ts` ; `jet`, `src/hote/ecran/`), qu'une maquette n'importe qu'en type
 * (`.claude/rules/maquettes.md`) ; les zones que lit un gabarit du kit, et celles de la fenêtre de combat, vides hors de
 * celles qu'un état pose.
 */
import type { Bouton, Choix, Element, Entite, Jauge, Jet, Jeu, Ligne, Portrait, Puce, Ton } from '../../../../../../src/hote/elements.ts';
import type { GABARITS, monterLeGabarit } from '../../../../../kit/gabarits.ts';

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

/** Une puce : son libellé, sa valeur, ce qu'elle tait. */
export const puce = (id: string, libelle: string, valeur: string | null, detail: string | null = null, ton: Ton = 'neutre'): Puce => ({ type: 'puce', id, ton, libelle, valeur, detail, jeu: null });

/** Une jauge `courant` sur `max`. */
export const jauge = (id: string, libelle: string, courant: number, max: number): Jauge => ({ type: 'jauge', id, ton: 'neutre', libelle, courant, max, texte: `${courant} / ${max}` });

/** Un jet dont seules les parties de `parties` sont dites. */
export const jet = (id: string, parties: Partial<Omit<Jet, 'type' | 'id'>> & { libelle: string }): Jet => ({
  type: 'jet', id, ton: 'neutre', qui: null, combattant: null, cible: null, resultat: null, dr: null, verdict: null, modificateurs: [], detail: null, ...parties,
});

/** Le portrait du combattant `combattant`. */
export const portrait = (combattant: string): Portrait => ({ type: 'portrait', id: 'portrait', combattant });

/** Une entité et ce qui la décrit. */
export const entite = (id: string, nom: string, elements: Element[], ton: Ton = 'neutre'): Entite => ({ type: 'entite', id, ton, nom, elements });

/** Un héros du groupe comme l'hôte le pose au bandeau (`herosDuGroupe`, `src/hote/ecran/ensemble.ts`) : son portrait, sa carrière,
 *  ses Blessures, le bouton de sa fiche, pressé quand elle est ouverte (`lu`). */
export const herosDuBandeau = (id: string, nom: string, carriere: string, [blessures, max]: [number, number], lu = false): Entite =>
  entite(`heros/${id}`, nom, [portrait(id), ligne('carriere', carriere), jauge('blessures', 'Blessures', blessures, max), bouton(`fiche/${id}`, 'Fiche', { fiche: lu ? null : { porteur: id } }, lu)]);

/** Un gabarit du kit (`GABARITS`). */
export type GabaritDuKit = keyof typeof GABARITS;

/** Les zones que le gabarit `N` du kit lit. */
export type ZonesDuKit<N extends GabaritDuKit> = Parameters<typeof monterLeGabarit<N>>[1];

/** Les zones du tour de combat : celles de `zones`, les autres vides. */
export const zonesDuTour = (zones: Partial<ZonesDuKit<'combat'>>): ZonesDuKit<'combat'> => ({
  'combat.actif': [], 'combat.avis': [], 'combat.apercu': [], 'combat.offres': [], 'combat.rapides': [],
  'combat.tour': [], 'combat.ordre': [], 'journal.titre': [], 'journal.lignes': [], ...zones,
});

/** Les zones de la fenêtre de combat : celles de `zones`, les autres vides. */
export const zonesDeLaFenetre = (zones: Partial<ZonesDuKit<'fenetreDeCombat'>>): ZonesDuKit<'fenetreDeCombat'> => ({
  'fenetre.titre': [], 'fenetre.etape': [], 'fenetre.corps': [], 'fenetre.reglages': [], 'fenetre.gestes': [], ...zonesDuTour({}), ...zones,
});

/** Les zones de l'exploration : celles de `zones`, les autres vides. */
export const zonesDeLExploration = (zones: Partial<ZonesDuKit<'exploration'>>): ZonesDuKit<'exploration'> => ({
  'exploration.lieu': [], 'exploration.gestes': [], 'dialogue.heros': [], 'dialogue.orateur': [], 'dialogue.replique': [], 'dialogue.reponses': [],
  'fenetre.titre': [], 'fenetre.etape': [], 'fenetre.corps': [], 'fenetre.reglages': [], 'fenetre.gestes': [], 'journal.lignes': [], 'groupe.heros': [], ...zones,
});

/** Les lignes du journal d'un lieu : le moment de sa première, en alerte, puis `phrases`. */
export const journalDuLieu = (moment: string | null, phrases: string[]): Ligne[] => [
  ...(moment ? [ligne('journal/jour', moment, 'alerte')] : []), ...phrases.map((t, k) => ligne(`journal/${k}`, t)),
];
