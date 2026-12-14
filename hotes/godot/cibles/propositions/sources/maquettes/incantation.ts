/**
 * L'incantation (#4411) : la Fléchette d'Ilyanwe tombée, puis sa Surincantation, un pas alloué sur deux
 * (LDB 47 l.15-17), puis l'Incantation Critique et son effet à choisir (LDB 46 l.26-32), l'Incantation Imparfaite Mineure
 * qu'elle impose, à tirer puis tirée (LDB 46 l.28, l.36-55), sur la cour (`../../combat-suite.md`, sections
 * `surincantation` à `incantation-imparfaite`).
 */
import { apresLeDe, COMBATTANTS, DIT, RESERVES, reserves, TOUR_D_ILYANWE } from './dome.ts';
import { bouton, entite, jet, ligne, portrait, zonesDeLaFenetre } from './elements.ts';
import type { Ecran, EntreeDuJournal, EtatDeCombat, EtatDeLaFenetre, Fenetre, Testeur } from './maquette.ts';
import type { Element } from '../../../../../../src/hote/elements.ts';

/** L'état `nom` sur le tour d'Ilyanwe, dont le journal dit `journal`, la cour marquée de `marques`. */
const incantation = (nom: string, journal: EntreeDuJournal[], fenetre: Fenetre, marques: 'cerne'[] = []): EtatDeCombat => ({
  nom, gabarit: 'fenetre-du-bas', cour: { etat: 'incantation', marques }, combattants: COMBATTANTS, combat: TOUR_D_ILYANWE(journal), fenetre,
});
const IMPARFAITE = 'Incantation Imparfaite Mineure';
/** L'Incantation Imparfaite `nom` sur le tour d'Ilyanwe, dont le journal dit `journal` : ce qui l'y mène (`motif`), le
 *  d100 qui l'impose (`resultat`) et ce qu'il en lit (`issue`), la table qu'elle tire, le geste qui avance. */
const imparfaite = (nom: string, journal: EntreeDuJournal[], motif: string, resultat: string, [lu, de]: [string, string], table: Element[], geste: string): EtatDeLaFenetre => ({
  nom, gabarit: 'fenetreDeCombat', cour: { etat: 'incantation', marques: [] }, combattants: COMBATTANTS, combat: TOUR_D_ILYANWE(journal),
  zones: zonesDeLaFenetre({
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
const LANGUE: Testeur = { role: 'testeur', qui: 'ilyanwe', test: 'Langue (Magick)', seuil: 85, jet: { des: [30, 4], dr: 5, reussite: true } };
const CRITIQUE = 'Ilyanwe la Voilée incante Fléchette : Critique (33) !';
const EMBALLENT = 'Les Vents s’emballent autour d’Ilyanwe la Voilée.';

export default {
  etats: [
    incantation('incantation', [{ round: 1, commence: true }, DIT.gobelin, DIT.orc], {
      titre: 'Incantation', heros: LANGUE,
      centre: { role: 'issue', sorte: 'simple', sur: 'Fléchette · Niveau d’incantation 0', cible: 'orc', verdict: 'reussite', dr: 5, consequences: [{ genre: 'sort', cible: 'orc', ton: 'gain' }], phrase: 'Ilyanwe la Voilée lance Fléchette sur Orc.' },
      autre: { role: 'vise', qui: 'orc', comme: 'Cible du sort' },
      gestes: apresLeDe(RESERVES.ilyanwe, { survol: 'relancer' }), reserves: reserves(RESERVES.ilyanwe),
    }),
    incantation('incantation-apres-contre-sort', [DIT.orc, 'Ilyanwe la Voilée incante Fléchette.', 'Contre-sort de Chamane gobelin : raté.'], {
      titre: 'Incantation', heros: LANGUE,
      centre: { role: 'issue', sorte: 'simple', sur: 'Fléchette · Niveau d’incantation 0', cible: 'orc', verdict: 'reussite', dr: 5, consequences: [{ genre: 'sort', cible: 'orc', ton: 'gain' }], phrase: 'Ilyanwe la Voilée lance Fléchette sur Orc.' },
      autre: { role: 'vise', qui: 'orc', comme: 'Cible du sort' },
      gestes: apresLeDe(RESERVES.ilyanwe, { fige: true, survol: 'relancer' }), reserves: reserves(RESERVES.ilyanwe),
    }),
    incantation('surincantation', [DIT.gobelin, DIT.orc, 'Ilyanwe la Voilée incante Fléchette.'], {
      titre: 'Incantation', heros: LANGUE,
      centre: {
        role: 'surincantation', ni: 0, sort: 'Fléchette', supplementaires: { choisies: 1, sur: 1 }, pas: { alloues: 1, sur: 2 },
        axes: [{ nom: 'Cibles', alloues: 1, sur: 2, effet: { cibles: 2 } }, { nom: 'Portée', alloues: 0, sur: 2, effet: { facteur: 1 } }, { nom: 'Zone', sansObjet: true }, { nom: 'Durée', sansObjet: true }],
        cibles: [{ qui: 'orc', comme: 'Cible du sort' }, { qui: 'gobelin', comme: 'Cible supplémentaire' }],
      },
      gestes: apresLeDe(RESERVES.ilyanwe), reserves: reserves(RESERVES.ilyanwe),
    }, ['cerne']),
    incantation('incantation-critique', [DIT.gobelin, DIT.orc, CRITIQUE], {
      titre: 'Incantation Critique',
      heros: { role: 'testeur', qui: 'ilyanwe', test: 'Langue (Magick) · Fléchette sur Orc', seuil: 85, jet: { des: [30, 3], dr: 5, reussite: true, critique: true } },
      centre: {
        role: 'choix', groupes: [{
          cartes: [
            { nom: 'Incantation Critique', detail: ['Le Sort inflige aussi', 'une Blessure Critique'], choisie: true },
            { nom: 'Puissance totale', detail: ['Lancé quels que soient NI et DR', 'Peut être Dissipé'] },
            { nom: 'Force inéluctable', detail: ['Ne peut pas être Dissipé'] },
          ],
        }],
      },
      gestes: apresLeDe(RESERVES.ilyanwe), reserves: reserves(RESERVES.ilyanwe),
    }),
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
