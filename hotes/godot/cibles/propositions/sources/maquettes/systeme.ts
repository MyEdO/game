/**
 * LE SYSTÈME (#4411) : l'instant de la partie en cours et la séance de la compagnie, communs aux écrans posés hors du jeu
 * (menu de la partie, sauvegardes, fin de séance, fin de chapitre). Motivations et Ambitions écrites : les exemples de
 * LDB 05 l.443, l.776-778, l.786-788 ; ce qu'octroie une Ambition accomplie : LDB 05 l.795-799, l.837-841.
 */
import type { Bouton } from '../../../../../../src/hote/elements.ts';
import type { ZonesDeLaSeance } from '../../../../../../src/hote/seance.ts';
import { bouton, entite, ligne, portrait, puce } from './elements.ts';
import type { Instant } from './maquette.ts';

/** L'instant `i` en entité `id`, nommée de son lieu : sa date impériale, son heure. */
export const instantEnEntite = (id: string, i: Instant) => ({ ...entite(id, i.lieu, []), elements: [ligne('date', `${i.jour} ${i.mois} ${i.annee} CI`), ligne('heure', i.heure)] });

/** L'instant de la partie en cours. */
export const MAINTENANT: Instant = { lieu: 'Steinbruck', jour: 14, mois: 'Pflugzeit', annee: 2512, heure: '18:20' };

/** Les PX d'une Ambition accomplie, selon son terme. */
const PX = { courte: 50, longue: 500 };
const TERMES = { courte: 'court', longue: 'long' } as const;
const CHAMPS = { courte: 'ambitionShort', longue: 'ambitionLong' } as const;
const AXES = { courte: 'ambitionPersonnelleCourte', longue: 'ambitionPersonnelleLongue' } as const;
const COMPAGNIE = { courte: 'ambitionCourte', longue: 'ambitionLongue' } as const;

/** Ce qu'un héros a écrit, sa Détermination, ses cases cochées ; `nouvelle`, l'Ambition suivante à écrire. */
interface HerosDeLaSeance {
  id: string; nom: string; carriere: string; motivation: string; courte?: string; longue?: string;
  determination: [courant: number, max: number]; coches: { motivation?: true; courte?: true; longue?: true }; nouvelle?: 'courte' | 'longue';
}
const HEROS: HerosDeLaSeance[] = [
  { id: 'bjorn', nom: 'Bjorn', carriere: 'Chasseur', motivation: '« Amateur de sensations fortes »', courte: 'Venger un camarade tombé au combat.', longue: 'Posséder votre propre relais de diligences.', determination: [1, 1], coches: { courte: true }, nouvelle: 'courte' },
  { id: 'mira', nom: 'Mira', carriere: 'Éclaireuse', motivation: '« Rebelle »', courte: 'Ruiner la réputation d’un rival amoureux.', longue: 'Faire de votre village une ville prospère', determination: [1, 2], coches: { motivation: true } },
  { id: 'aldric', nom: 'Aldric', carriere: 'Érudit', motivation: '« Esprit brillant »', courte: 'Se lier d’amitié avec un érudit solitaire', longue: 'Débarrasser les Collèges de Magie de l’influence des elfes.', determination: [1, 1], coches: {} },
  { id: 'greta', nom: 'Greta Hartmann', carriere: 'Soldate', motivation: '« Protectrice »', determination: [2, 2], coches: {} },
];
/** Les cases cochées du groupe. */
const GROUPE: HerosDeLaSeance['coches'] = { courte: true };

/** La case `axe` (`seance.*`, `src/hote/seance.ts`), son gain au bout. */
const caseDe = (axe: string, libelle: string, gain: string, cochee = false, heros: string[] = []): Bouton => ({
  ...bouton(axe, libelle, { type: 'fenetreChoisir', args: ['finDeSeance', axe, !cochee, ...heros] }, cochee), detail: gain,
});
const champDAmbition = (h: HerosDeLaSeance, terme: 'courte' | 'longue') => entite(CHAMPS[terme], `Ambition à ${TERMES[terme]} terme`, [
  h[terme] ? ligne('ecrit', h[terme]) : ligne('absent', `Aucune Ambition à ${TERMES[terme]} terme notée`, 'ferme'),
  caseDe(AXES[terme], `Ambition à ${TERMES[terme]} terme accomplie`, `+${PX[terme]} PX`, !!h.coches[terme], [h.id]),
  ...(h.nouvelle === terme ? [{
    type: 'formulaire' as const, id: 'suivante', libelle: `Nouvelle Ambition à ${TERMES[terme]} terme`, verbe: 'ecrireLHistorique', focus: false, refus: null,
    champs: [{ type: 'fixe' as const, id: 'suivante/0', nom: '0', optionnel: false, valeur: h.id }, {
      type: 'saisieObjet' as const, id: 'historique', nom: 'patch', libelle: '', ton: 'neutre' as const, optionnel: false,
      champs: [{ type: 'saisieTexte' as const, id: CHAMPS[terme], nom: CHAMPS[terme], libelle: `Nouvelle Ambition à ${TERMES[terme]} terme`, valeur: '', ton: 'neutre' as const, optionnel: false }],
    }],
  }] : []),
]);
/** Les PX que la séance vaut au héros `h` : ses Ambitions accomplies et celles du groupe. */
const pxDe = (h: HerosDeLaSeance): number => (['courte', 'longue'] as const).reduce((n, x) => n + PX[x] * (Number(!!h.coches[x]) + Number(!!GROUPE[x])), 0);

/** La séance de la compagnie (`zonesDeLaSeance`, `src/hote/seance.ts`) : l'Ambition de groupe à court terme accomplie. */
export const SEANCE: ZonesDeLaSeance = {
  'seance.heros': HEROS.map((h) => entite(`heros/${h.id}`, h.nom, [
    portrait(h.id), ligne('carriere', h.carriere), ligne('gain/px', `+${pxDe(h)} PX`), ...(h.coches.motivation ? [ligne('gain/determination', '+1 Détermination')] : []),
    entite('motivation', 'Motivation', [
      puce('determination', 'Détermination', h.determination.join(' / ')), ligne('ecrit', h.motivation),
      caseDe('motivation', 'A agi selon sa Motivation', '+1 Détermination', !!h.coches.motivation, [h.id]),
    ]),
    champDAmbition(h, 'courte'), champDAmbition(h, 'longue'),
  ])),
  'seance.groupe': (['courte', 'longue'] as const).map((x) => caseDe(COMPAGNIE[x], `Ambition de groupe à ${TERMES[x]} terme accomplie`, `+${PX[x]} PX à chaque héros`, !!GROUPE[x])),
};
