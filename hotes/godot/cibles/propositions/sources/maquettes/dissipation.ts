/**
 * La dissipation d'un Sort durable (#4411) : Ilyanwe choisit, pour son Action, le Sort du Chamane gobelin à dissiper
 * (LDB 46 l.158-160), puis son Test étendu de Langue (Magick) avant et après le dé, le cumul de ses DR sur le Niveau
 * d'incantation, sur la cour (`../../combat-suite.md`, sections `dissipation`).
 */
import { apresLeDe, avantLeDe, boutonsDuJet, COMBATTANTS, DIT, RESERVES, reserves, reservesDuJet } from './dome.ts';
import { entite, jet, ligne, portrait, zonesDeLaFenetre } from './elements.ts';
import type { Combat, Cour, Ecran, EtatDeCombat, EtatDeLaFenetre } from './maquette.ts';

/** Le premier tour du round 2, dont le journal dit `journal`. */
const tour = (journal: string[]): Combat => ({ round: 2, tour: { rang: 1, sur: 4 }, ordre: ['ilyanwe', 'berta', 'chamane', 'orc'], suivant: ['ilyanwe', 'berta'], journal });
const DOME = 'Chamane gobelin s’abrite sous un Dôme.';
const COUR: Cour = { etat: 'incantation', marques: ['vise', 'dome'] };
const ENTAME = tour([DOME, DIT.defensive, 'Ilyanwe la Voilée entame la Dissipation du Dôme.']);
const TEST = 'Langue (Magick) · coûte l’Action';
/** Le Test étendu avant le dé : le Sort et son Niveau d'incantation, le cumul de ses DR, le lanceur visé. */
const AVANT_LE_DE: EtatDeLaFenetre = {
  nom: 'dissipation-avant-le-de', gabarit: 'fenetreDeCombat', cour: COUR, combattants: COMBATTANTS, combat: ENTAME,
  zones: zonesDeLaFenetre({
    'fenetre.titre': [ligne('titre', 'Dissipation')], 'fenetre.etape': [ligne('etape', 'Dôme')],
    'fenetre.corps': [
      ligne('ni', 'Niveau d’incantation 7'), ligne('sorte', 'Test étendu'),
      jet('jet', { qui: COMBATTANTS.ilyanwe.nom, combattant: 'ilyanwe', libelle: TEST, cible: '≤ 85', reserves: reservesDuJet(RESERVES.ilyanwe) }),
      { type: 'jauge', id: 'cumul', ton: 'neutre', libelle: 'Cumul', courant: 2, max: 7, texte: '2 DR sur 7' },
      ligne('phrase', 'Encore 5 DR pour dissiper le Dôme.'),
      entite('autre/chamane', COMBATTANTS.chamane.nom, [portrait('chamane'), ligne('comme', 'Lanceur du Sort visé'), { type: 'jauge', id: 'blessures', ton: 'neutre', libelle: 'Blessures', courant: 11, max: 11, texte: '11 / 11' }]),
    ],
    'fenetre.gestes': boutonsDuJet(avantLeDe(RESERVES.ilyanwe, { annuler: true }), 'cascade'),
  }),
};
/** Le Test étendu tombé, et le cumul qu'il porte. */
const TOMBE: EtatDeCombat = {
  nom: 'dissipation', gabarit: 'fenetre-du-bas', cour: COUR, combattants: COMBATTANTS, combat: ENTAME,
  fenetre: {
    titre: 'Dissipation',
    heros: { role: 'testeur', qui: 'ilyanwe', test: TEST, seuil: 85, jet: { des: [50, 1], dr: 3, reussite: true } },
    centre: { role: 'issue', sorte: 'etendu', sur: 'Dôme · Niveau d’incantation 7', verdict: 'reussite', dr: 3, cumul: { dr: 5, vise: 7 }, consequences: [], phrase: 'Le Dôme vacille : encore 2 DR pour le dissiper.' },
    autre: { role: 'vise', qui: 'chamane', comme: 'Lanceur du Sort visé' },
    gestes: apresLeDe(RESERVES.ilyanwe), reserves: reserves(RESERVES.ilyanwe),
  },
};

export default {
  etats: [
    {
      nom: 'dissipation-entree', gabarit: 'fenetre-du-bas', cour: COUR, combattants: COMBATTANTS, combat: tour(['Chamane gobelin lance Arme aethyrique.', DOME, DIT.defensive]),
      fenetre: {
        titre: 'Dissipation',
        heros: { role: 'heros', qui: 'ilyanwe', mise: { test: 'Langue (Magick)', seuil: 85 }, cout: 'Coûte l’Action' },
        centre: {
          role: 'choix', groupes: [{
            cartes: [
              { nom: 'Dôme', detail: [{ ni: 7 }, { aCumuler: 7 }], choisie: true },
              { nom: 'Arme aethyrique', detail: [{ ni: 2 }, { aCumuler: 2 }] },
            ],
          }],
        },
        autre: { role: 'vise', qui: 'chamane', comme: 'Porteur désigné' },
        gestes: [{ libelle: 'Dissiper', principal: true }, { libelle: 'Annuler' }], reserves: [],
      },
    },
    AVANT_LE_DE,
    TOMBE,
  ],
} satisfies Ecran;
