/**
 * LES GESTES DU CHAMP (MyEdO/game#7930, #5217) : ce que le mobile du tour peut jouer d'une porte ou d'une arête de la grille, à offrir au clic là où il se tient.
 */
import { catalogueDu, gestesDuMobileDuTour, humanizeRefus, reperesDuReleve, type GesteDuNoyau, type Pt } from '../noyau/index';
import { laCarteAttend } from './projection';
import { type EtatPourLaProjection } from './formesDeLaProjection';

/** Une porte du bâti que le mobile du tour touche : son geste (`gestesDuMobileDuTour`), le milieu de sa baie au repère de la
 *  scène, sa largeur, et l'angle de son mur au plan (radians). */
export interface PorteDuTour { libelle: string; geste: GesteDuNoyau; x: number; y: number; largeurM: number; angle: number }

/** Les gestes d'arête du mobile du tour que la carte offre au clic : aucun quand elle n'attend pas l'actif (`laCarteAttend`). */
const gestesDAreteOfferts = (etat: EtatPourLaProjection) => (laCarteAttend(etat) ? gestesDuMobileDuTour(etat) : []);

export const portesDuTour = (etat: EtatPourLaProjection): PorteDuTour[] =>
  gestesDAreteOfferts(etat).flatMap(({ libelle, gestes: [geste], porte }) => {
    if (!porte) return [];
    const { x, z, nx, nz, largeur: largeurM } = porte;
    return [{ libelle, geste, ...reperesDuReleve(etat.scene!).enScene({ x, y: z }), largeurM, angle: Math.atan2(-nx, nz) }];
  });

/** Un geste que le mobile du tour joue sur une arête de la grille (`gestesDuMobileDuTour`), les deux cases qu'elle sépare, la sienne
 *  puis celle d'en face, et la raison qui le refuse. */
export interface GesteDArete { libelle: string; geste: GesteDuNoyau; de: Pt; vers: Pt; refus: string | null }

export const gestesDAreteDuTour = (etat: EtatPourLaProjection): GesteDArete[] =>
  gestesDAreteOfferts(etat).flatMap(({ libelle, gestes: [geste], refus, arete }) => (arete ? [{ libelle, geste, ...arete, refus: humanizeRefus(refus ?? null, catalogueDu(etat)) }] : []));
