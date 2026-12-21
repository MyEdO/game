/**
 * L'incantation (#4411) : la Fléchette d'Ilyanwe tombée, puis sa Surincantation, un pas alloué sur deux
 * (LDB 47 l.15-17), puis l'Incantation Critique et son effet à choisir (LDB 46 l.26-32), l'Incantation Imparfaite Mineure
 * qu'elle impose, à tirer puis tirée (LDB 46 l.28, l.36-55), sur la cour (`../../combat-suite.md`, sections
 * `surincantation` à `incantation-imparfaite`).
 */
import {
  apresLeDe,
  boutonsDuJet,
  COMBATTANTS,
  consequence,
  DIT,
  jetTombe,
  regler,
  RESERVES,
  reservesDuJet,
  TOUR_D_ILYANWE,
  type EntreeDuJournal,
} from './dome.ts';
import { bouton, choix, entite, jet, ligne, portrait, puce, zonesDeLaFenetre } from './elements.ts';
import type { Ecran, EtatDeCombat } from './maquette.ts';
import type { Element } from '../../../../../../src/hote/elements.ts';

const IMPARFAITE = 'Incantation Imparfaite Mineure';
/** L'Incantation Imparfaite `nom` sur le tour d'Ilyanwe, dont le journal dit `journal` : ce qui l'y mène (`motif`), le
 *  d100 qui l'impose (`resultat`) et ce qu'il en lit (`issue`), la table qu'elle tire, le geste qui avance. */
const imparfaite = (nom: string, journal: EntreeDuJournal[], motif: string, resultat: string, [lu, de]: [string, string], table: Element[], geste: string): EtatDeCombat<'fenetreDeCombat'> => ({
  nom, gabarit: 'fenetreDeCombat', cour: { etat: 'incantation', marques: [] }, combattants: COMBATTANTS, kit: 'fenetreDeCombat',
  zones: zonesDeLaFenetre({
    ...TOUR_D_ILYANWE(journal),
    'fenetre.titre': [ligne('titre', 'Incantation Imparfaite')],
    'fenetre.corps': [
      entite('heros/ilyanwe', COMBATTANTS.ilyanwe.nom, [
        portrait('ilyanwe'), ligne('motif', motif), jet('jet', { libelle: 'Langue (Magick)', resultat }), ligne('issue/lu', lu, 'alerte'), ligne('issue/de', de),
      ], 'alerte'),
      ...table,
    ],
    'fenetre.gestes': [{ ...bouton('suite', geste, { type: 'jetValider', args: ['cascade'] }), focus: true }],
  }),
});
/** Fléchette lancée sur l'Orc, dont le journal dit `journal` ; le Relancer fermé, sa raison lue ; `fige`, le jet figé par
 *  le Contre-sort qui lui a répondu. */
const lancer = (nom: string, journal: EntreeDuJournal[], { fige = false } = {}): EtatDeCombat<'fenetreDeCombat'> => ({
  nom, gabarit: 'fenetreDeCombat', cour: { etat: 'incantation', marques: [] }, combattants: COMBATTANTS, kit: 'fenetreDeCombat',
  zones: zonesDeLaFenetre({
    ...TOUR_D_ILYANWE(journal),
    'fenetre.titre': [ligne('titre', 'Incantation')],
    'fenetre.corps': [
      ligne('sujet', 'Fléchette · Niveau d’incantation 0'), ligne('cible', 'Cible : Orc'),
      jetTombe('jet', 'ilyanwe', 'Langue (Magick)', 85, [30, 4], '+5', true, { reserves: reservesDuJet(RESERVES.ilyanwe) }),
      entite('autre/orc', COMBATTANTS.orc.nom, [portrait('orc'), ligne('comme', 'Cible du sort'), { type: 'jauge', id: 'blessures', ton: 'neutre', libelle: 'Blessures', courant: 14, max: 14, texte: '14 / 14' }]),
      consequence('sort', 'Sort lancé', null, 'reussite', 'action/incanter'), ligne('issue', 'Ilyanwe la Voilée lance Fléchette sur Orc.'),
    ],
    'fenetre.gestes': boutonsDuJet(apresLeDe(RESERVES.ilyanwe, { fige }), 'incantation'),
  }),
  survol: 'jetRelancer@incantation',
});
const CRITIQUE = 'Ilyanwe la Voilée incante Fléchette : Critique (33) !';
const EMBALLENT = 'Les Vents s’emballent autour d’Ilyanwe la Voilée.';

export default {
  etats: [
    lancer('incantation', [{ round: 1, commence: true }, DIT.gobelin, DIT.orc]),
    lancer('incantation-apres-contre-sort', [DIT.orc, 'Ilyanwe la Voilée incante Fléchette.', 'Contre-sort de Chamane gobelin : raté.'], { fige: true }),
    {
      nom: 'surincantation', gabarit: 'fenetreDeCombat', cour: { etat: 'incantation', marques: ['cerne'] }, combattants: COMBATTANTS,
      kit: 'fenetreDeCombat',
      zones: zonesDeLaFenetre({
        ...TOUR_D_ILYANWE([DIT.gobelin, DIT.orc, 'Ilyanwe la Voilée incante Fléchette.']),
        'fenetre.titre': [ligne('titre', 'Incantation')],
        'fenetre.corps': [
          jet('jet', { qui: COMBATTANTS.ilyanwe.nom, combattant: 'ilyanwe', libelle: 'Langue (Magick)', cible: '≤ 85', resultat: '34', dr: 'DR +5', verdict: 'Réussite', ton: 'reussite', reserves: reservesDuJet(RESERVES.ilyanwe) }),
          ligne('nature', 'Sort'), ligne('ni', 'Niveau d’incantation 0'), ligne('sort', 'Fléchette'),
          ligne('cibles', 'Cibles supplémentaires : 1 / 1, à cliquer sur la carte.'), puce('surincantation', 'Surincantation', '1 pas sur 2'),
          entite('cible/orc', COMBATTANTS.orc.nom, [portrait('orc'), ligne('comme', 'Cible du sort')]),
          entite('cible/gobelin', COMBATTANTS.gobelin.nom, [portrait('gobelin'), ligne('comme', 'Cible supplémentaire')]),
        ],
        'fenetre.reglages': [
          regler('incantation', 'surincantationCibles', 'Cibles', [['Aucune', 0, { detail: '1 cible' }], ['Une', 1, { presse: true, detail: '2 cibles' }], ['Deux', 2, { detail: '3 cibles' }]]),
          regler('incantation', 'surincantationPortee', 'Portée', [['Aucune', 0, { presse: true, detail: '×1' }], ['Une', 1, { detail: '×2' }], ['Deux', 2, { detail: '×3' }]]),
          { ...choix('jetRegler@incantation#surincantationZone', 'Zone', []), refus: 'sans objet' },
          { ...choix('jetRegler@incantation#surincantationDuree', 'Durée', []), refus: 'sans objet' },
        ],
        'fenetre.gestes': boutonsDuJet(apresLeDe(RESERVES.ilyanwe), 'incantation'),
      }),
    },
    {
      nom: 'incantation-critique', gabarit: 'fenetreDeCombat', cour: { etat: 'incantation', marques: [] }, combattants: COMBATTANTS,
      kit: 'fenetreDeCombat',
      zones: zonesDeLaFenetre({
        ...TOUR_D_ILYANWE([DIT.gobelin, DIT.orc, CRITIQUE]),
        'fenetre.titre': [ligne('titre', 'Incantation Critique')],
        'fenetre.corps': [jetTombe('jet', 'ilyanwe', 'Langue (Magick) · Fléchette sur Orc', 85, [30, 3], '+5', true, { reserves: reservesDuJet(RESERVES.ilyanwe), critique: true, verdict: 'Critique' })],
        // LDB 46 l.28-32
        'fenetre.reglages': [regler('incantation', 'effetCritique', '', [
          ['Incantation Critique', 'critique', { presse: true, lignes: ['Le Sort inflige aussi', 'une Blessure Critique'] }],
          ['Puissance totale', 'puissance', { lignes: ['Lancé quels que soient NI et DR', 'Peut être Dissipé'] }],
          ['Force inéluctable', 'ineluctable', { lignes: ['Ne peut pas être Dissipé'] }],
        ])],
        'fenetre.gestes': boutonsDuJet(apresLeDe(RESERVES.ilyanwe), 'incantation'),
      }),
    },
    imparfaite('incantation-imparfaite-tirage', [DIT.orc, CRITIQUE, EMBALLENT], 'Incantation Critique', '33', ['Critique : 33', 'du jet d’Incantation'], [
      entite('table', 'Les Vents s’emballent', [
        jet('tirage', { libelle: IMPARFAITE }), ligne('tirage/dit', 'à tirer au d100'),
        ligne('texte', 'À moins que vous n’ayez le Talent Diction instinctive, effectuez un lancer sur le Tableau des Incantations Imparfaites Mineures lorsque la puissance dépasse votre contrôle.'),
      ]),
    ], 'Lancer le dé'),
    imparfaite('incantation-imparfaite', [DIT.orc, 'Ilyanwe la Voilée lance Fléchette sur Orc.', EMBALLENT], 'Influence malfaisante', '18', ['8 aux unités', 'du jet d’Incantation'], [
      entite('table', 'Rupture', [
        jet('tirage', { libelle: IMPARFAITE, resultat: '33' }), ligne('tirage/dit', 'tirée au d100'),
        ligne('texte', 'Votre nez, vos yeux et vos oreilles saignent abondamment. Gagnez 1d10 États Hémorragique.'),
      ]),
    ], 'Continuer'),
  ],
} satisfies Ecran;
