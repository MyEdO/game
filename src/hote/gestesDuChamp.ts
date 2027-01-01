/**
 * LES GESTES DU CHAMP (MyEdO/game#7930, #5217) : ce que le mobile du tour, ou le groupe en exploration, peut jouer d'une
 * porte ou d'une arête de la grille, à offrir au clic là où il se tient.
 */
import {
  catalogueDu, gestesDesPortes, gestesDuMobileDuTour, humanizeRefus, reperesDuReleve,
  type GesteDExploration, type GesteDuNoyau, type Pt,
} from '../noyau/index';
import { laCarteAttend } from './projection';
import { type EtatPourLaProjection } from './formesDeLaProjection';

/** Une porte du bâti que le mobile touche : son geste (`gestesDuChampOfferts`), le milieu de sa baie au repère de la
 *  scène, sa largeur, et l'angle de son mur au plan (radians). */
export interface PorteOfferte { libelle: string; geste: GesteDuNoyau; x: number; y: number; largeurM: number; angle: number }

/** Ce dont une porte s'offre au groupe en exploration : à ce nombre de cases du meneur, au plus. */
const A_PORTEE_DU_GROUPE = 2;

/** Les gestes d'arête et de porte que la carte offre au clic : en combat, ceux du mobile du tour (`gestesDuMobileDuTour`) quand elle
 *  attend l'actif (`laCarteAttend`) ; en exploration, ceux des portes toutes proches du groupe (`gestesDesPortes`). */
function gestesDuChampOfferts(etat: EtatPourLaProjection): GesteDExploration[] {
  if (etat.mode !== 'exploration') return laCarteAttend(etat) ? gestesDuMobileDuTour(etat) : [];
  const { x, y, z = 0 } = etat.partyPos;
  return gestesDesPortes(etat).filter(({ arete }) => !arete || ((arete.de.z ?? 0) === z && Math.hypot(arete.de.x - x, arete.de.y - y) <= A_PORTEE_DU_GROUPE));
}

export const portesOffertes = (etat: EtatPourLaProjection): PorteOfferte[] =>
  gestesDuChampOfferts(etat).flatMap(({ libelle, gestes: [geste], porte }) => {
    if (!porte) return [];
    const { x, z, nx, nz, largeur: largeurM } = porte;
    return [{ libelle, geste, ...reperesDuReleve(etat.scene!).enScene({ x, y: z }), largeurM, angle: Math.atan2(-nx, nz) }];
  });

/** Un geste que le mobile joue sur une arête de la grille (`gestesDuChampOfferts`), les deux cases qu'elle sépare, la sienne
 *  puis celle d'en face, et la raison qui le refuse. */
export interface GesteDArete { libelle: string; geste: GesteDuNoyau; de: Pt; vers: Pt; refus: string | null }

export const gestesDAreteOfferts = (etat: EtatPourLaProjection): GesteDArete[] =>
  gestesDuChampOfferts(etat).flatMap(({ libelle, gestes: [geste], refus, arete }) => (arete ? [{ libelle, geste, ...arete, refus: humanizeRefus(refus ?? null, catalogueDu(etat)) }] : []));
