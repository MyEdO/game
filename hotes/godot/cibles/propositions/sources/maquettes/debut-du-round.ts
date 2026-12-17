/**
 * Le début du round (#4411) : « Agir en premier » (LDB 17 l.25), puis avec la préemption du Tir rapide
 * (LDB 11 l.97-103), sur la cour (`../../combat.md`, section `debut-du-round`).
 */
import { choixSansDe, COMBATTANTS, DIT, RESERVES, valeurDuChoix, valider } from './dome.ts';
import { entite, ligne, portrait, puce, zonesDeLaFenetre } from './elements.ts';
import type { Combat, Ecran, EtatDeLaFenetre } from './maquette.ts';
import type { Choix } from '../../../../../../src/hote/elements.ts';

/** Le deuxième round qui débute : aucun combattant n'a encore la main. */
const ROUND_2: Combat = { round: 2, tour: null, ordre: ['ilyanwe', 'berta', 'gobelin', 'orc'], suivant: ['ilyanwe', 'berta'], journal: [DIT.tir, 'Orc s’avance vers Ilyanwe la Voilée.', { round: 2 }] };
/** Qui agit en premier : Berta pour un Point de Chance (LDB 17 l.25), pressée ou non ; la Chance qu'elle dépense. */
const premier = (presse: boolean): Choix => choixSansDe('debutDuRound', 'promouvoir', 'Agir en premier', [
  valeurDuChoix('debutDuRound', 'promouvoir', 'berta', COMBATTANTS.berta.nom, ['Soldate'], { qui: 'berta', marque: ['Chance', '1'], presse }),
], entite('heros/berta', COMBATTANTS.berta.nom, [portrait('berta'), { ...puce('reserve/fortune', `Chance de ${COMBATTANTS.berta.nom}`, String(RESERVES.berta.chance)), icone: 'interface/etoile' }]));

/** L'état `nom` du round qui débute, ses choix. */
const debut = (nom: string, reglages: Choix[]): EtatDeLaFenetre => ({
  nom, gabarit: 'fenetreDeCombat', cour: { etat: nom }, combattants: COMBATTANTS, combat: ROUND_2,
  zones: zonesDeLaFenetre({
    'fenetre.titre': [ligne('titre', 'Début du round')],
    'fenetre.corps': [entite('annonce', 'Round 2', [ligne('sous', 'le round débute')])],
    'fenetre.reglages': reglages,
    'fenetre.gestes': [valider('debutDuRound', 'Commencer le round')],
  }),
});

export default {
  etats: [
    debut('debut-du-round', [premier(true)]),
    debut('debut-du-round-tir-rapide', [premier(false), choixSansDe('debutDuRound', 'viser', 'Préempter · Tir rapide', [
      valeurDuChoix('debutDuRound', 'viser', 'aucune', 'Aucune visée', []),
      valeurDuChoix('debutDuRound', 'viser', 'berta', COMBATTANTS.berta.nom, ['Arbalète chargée'], { qui: 'berta', marque: ['Action et Mouvement', null], presse: true }),
    ])]),
  ],
} satisfies Ecran;
