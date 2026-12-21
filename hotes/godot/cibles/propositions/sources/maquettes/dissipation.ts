/**
 * La dissipation d'un Sort durable (#4411) : Ilyanwe choisit, pour son Action, le Sort du Chamane gobelin à dissiper
 * (LDB 46 l.158-160), puis son Test étendu de Langue (Magick) avant et après le dé, le cumul de ses DR sur le Niveau
 * d'incantation, sur la cour (`../../combat-suite.md`, sections `dissipation`).
 */
import {
  apresLeDe,
  avantLeDe,
  boutonsDuJet,
  choixSansDe,
  COMBATTANTS,
  DIT,
  fermer,
  jetTombe,
  RESERVES,
  reservesDuJet,
  TOUR,
  valeurDuChoix,
  valider,
} from './dome.ts';
import { entite, jet, ligne, portrait, zonesDeLaFenetre } from './elements.ts';
import type { Cour, Ecran, EtatDeCombat } from './maquette.ts';

/** Le premier tour du round 2, dont le journal dit `journal`. */
const tour = (journal: string[]) => TOUR(1, 4, ['ilyanwe', 'berta', 'chamane', 'orc'], journal, { round: 2 });
const DOME = 'Chamane gobelin s’abrite sous un Dôme.';
const COUR: Cour = { etat: 'incantation', marques: ['vise', 'dome'] };
const ENTAME = tour([DOME, DIT.defensive, 'Ilyanwe la Voilée entame la Dissipation du Dôme.']);
const TEST = 'Langue (Magick) · coûte l’Action';
/** Le Chamane gobelin, ce qu'il est pour la Dissipation, sa vie. */
const chamane = (comme: string) => entite('autre/chamane', COMBATTANTS.chamane.nom, [portrait('chamane'), ligne('comme', comme), { type: 'jauge', id: 'blessures', ton: 'neutre', libelle: 'Blessures', courant: 11, max: 11, texte: '11 / 11' }]);
/** Le Test étendu avant le dé : le Sort et son Niveau d'incantation, le cumul de ses DR, le lanceur visé. */
const AVANT_LE_DE: EtatDeCombat<'fenetreDeCombat'> = {
  nom: 'dissipation-avant-le-de', gabarit: 'fenetreDeCombat', cour: COUR, combattants: COMBATTANTS, kit: 'fenetreDeCombat',
  zones: zonesDeLaFenetre({
    ...ENTAME,
    'fenetre.titre': [ligne('titre', 'Dissipation')], 'fenetre.etape': [ligne('etape', 'Dôme')],
    'fenetre.corps': [
      ligne('ni', 'Niveau d’incantation 7'), ligne('sorte', 'Test étendu'),
      jet('jet', { qui: COMBATTANTS.ilyanwe.nom, combattant: 'ilyanwe', libelle: TEST, cible: '≤ 85', reserves: reservesDuJet(RESERVES.ilyanwe) }),
      { type: 'jauge', id: 'cumul', ton: 'neutre', libelle: 'Cumul', courant: 2, max: 7, texte: '2 DR sur 7' },
      ligne('phrase', 'Encore 5 DR pour dissiper le Dôme.'),
      chamane('Lanceur du Sort visé'),
    ],
    'fenetre.gestes': boutonsDuJet(avantLeDe(RESERVES.ilyanwe, { annuler: true }), 'cascade'),
  }),
};
/** Le Test étendu tombé, et le cumul qu'il porte. */
const TOMBE: EtatDeCombat<'fenetreDeCombat'> = {
  nom: 'dissipation', gabarit: 'fenetreDeCombat', cour: COUR, combattants: COMBATTANTS, kit: 'fenetreDeCombat',
  zones: zonesDeLaFenetre({
    ...ENTAME,
    'fenetre.titre': [ligne('titre', 'Dissipation')],
    'fenetre.corps': [
      ligne('sujet', 'Dôme · Niveau d’incantation 7'),
      jetTombe('jet', 'ilyanwe', TEST, 85, [50, 1], '+3', true, { reserves: reservesDuJet(RESERVES.ilyanwe) }),
      { type: 'jauge', id: 'cumul', ton: 'neutre', libelle: 'Cumul', courant: 5, max: 7, texte: '5 DR sur 7' },
      ligne('issue', 'Le Dôme vacille : encore 2 DR pour le dissiper.'),
      chamane('Lanceur du Sort visé'),
    ],
    'fenetre.gestes': boutonsDuJet(apresLeDe(RESERVES.ilyanwe), 'cascade'),
  }),
};

export default {
  etats: [
    {
      nom: 'dissipation-entree', gabarit: 'fenetreDeCombat', cour: COUR, combattants: COMBATTANTS, kit: 'fenetreDeCombat',
      zones: zonesDeLaFenetre({
        ...tour(['Chamane gobelin lance Arme aethyrique.', DOME, DIT.defensive]),
        'fenetre.titre': [ligne('titre', 'Dissipation')],
        'fenetre.corps': [
          entite('heros/ilyanwe', COMBATTANTS.ilyanwe.nom, [portrait('ilyanwe'), ligne('test', 'Langue (Magick) ≤ 85'), ligne('cout', 'Coûte l’Action')]),
          chamane('Porteur désigné'),
        ],
        'fenetre.reglages': [choixSansDe('dissipation', 'sort', '', [
          valeurDuChoix('dissipation', 'sort', 'dome', 'Dôme', ['Niveau d’incantation 7', 'Test étendu : 7 DR à cumuler'], { presse: true }),
          valeurDuChoix('dissipation', 'sort', 'arme-aethyrique', 'Arme aethyrique', ['Niveau d’incantation 2', 'Test étendu : 2 DR à cumuler']),
        ])],
        'fenetre.gestes': [valider('dissipation', 'Dissiper'), fermer('dissipation', 'Annuler')],
      }),
    },
    AVANT_LE_DE,
    TOMBE,
  ],
} satisfies Ecran;
