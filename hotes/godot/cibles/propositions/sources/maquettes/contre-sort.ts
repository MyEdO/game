/**
 * Le contre-sort (#4411) : le Chamane gobelin incante Fléchette sur Berta ; Ilyanwe déclare son Contre-sort avant les
 * jets (LDB 46 l.156 ; fiche `user-doctrine-declaration-avant-jets`), seule, unie à un lanceur du même Domaine
 * (LDB 46 l.162) ou en passant, puis son jet opposé tombé, sur la cour (`../../combat-suite.md`, sections `contre-sort`).
 */
import {
  apresLeDe,
  boutonsDuJet,
  choixSansDe,
  COMBATTANTS,
  consequence,
  fermer,
  jetTombe,
  RESERVES,
  reservesDuJet,
  TOUR,
  valeurDuChoix,
  valider,
} from './dome.ts';
import { entite, ligne, puce, zonesDeLaFenetre } from './elements.ts';
import type { Ecran } from './maquette.ts';

const COMBAT = TOUR(3, 4, ['chamane', 'orc'], ['Ilyanwe la Voilée lance Fléchette sur Orc.', 'Berta se met en Défensive.', 'Chamane gobelin incante Fléchette sur Berta.']);
const COUR = { etat: 'jet-de-defense', marques: ['vise' as const] };

export default {
  etats: [
    {
      nom: 'contre-sort-declaration', gabarit: 'fenetreDeCombat', cour: COUR, combattants: COMBATTANTS, kit: 'fenetreDeCombat',
      zones: zonesDeLaFenetre({
        ...COMBAT,
        'fenetre.titre': [ligne('titre', 'Contre-sort')],
        'fenetre.corps': [entite('annonce', 'Fléchette', [ligne('lanceur', COMBATTANTS.chamane.nom), ligne('cible', 'Cible : Berta')])],
        'fenetre.reglages': [choixSansDe('contreSort', 'voie', '', [
          valeurDuChoix('contreSort', 'voie', 'seul', 'Contrer seul', ['Langue (Magick) ≤\u00a085 contre\u00a0≤\u00a052', puce('portee', `${COMBATTANTS.berta.nom} à 6 m`, 'portée 62 m')], { presse: true }),
          valeurDuChoix('contreSort', 'voie', 'unir', 'S’unir', ['Test Soutenu, même Domaine'], { refus: 'Aucun lanceur du même Domaine à portée.' }),
          valeurDuChoix('contreSort', 'voie', 'passer', 'Passer', ['Un seul Contre-sort par Round']),
        ])],
        'fenetre.gestes': [valider('contreSort', 'Déclarer'), fermer('contreSort', 'Annuler')],
      }),
    },
    {
      nom: 'contre-sort', gabarit: 'fenetreDeCombat', cour: COUR, combattants: COMBATTANTS, kit: 'fenetreDeCombat',
      zones: zonesDeLaFenetre({
        ...COMBAT,
        'fenetre.titre': [ligne('titre', 'Contre-sort')],
        'fenetre.corps': [
          ligne('sujet', 'Fléchette'), ligne('cible', 'Cible : Berta'),
          jetTombe('jet', 'ilyanwe', 'Langue (Magick)', 85, [40, 2], '+4', true, { reserves: reservesDuJet(RESERVES.ilyanwe) }),
          jetTombe('attaque', 'chamane', 'Langue (Magick)', 52, [30, 7], '+2', true),
          consequence('dissipation', 'Sort dissipé', null, 'reussite', null), ligne('drNet', 'DR net +2'), ligne('issue', 'Contre-sort d’Ilyanwe la Voilée : le Sort est dissipé.'),
        ],
        'fenetre.gestes': boutonsDuJet(apresLeDe(RESERVES.ilyanwe), 'cascade'),
      }),
    },
  ],
} satisfies Ecran;
