/**
 * La maladresse (#4411) : l'attaque d'Ilyanwe échoue sur un double, le Tableau des Oups ! à tirer puis tiré
 * (LDB 14 l.17-20), sur la cour (`../../combat-suite.md`, sections `maladresse`).
 */
import { COMBATTANTS, DIT, TOUR_D_ILYANWE } from './dome.ts';
import { bouton, entite, jet, ligne, portrait, puce, zonesDeLaFenetre } from './elements.ts';
import type { Ecran, EtatDeCombat } from './maquette.ts';
import type { Element } from '../../../../../../src/hote/elements.ts';

/** L'état `nom` sur le tour d'Ilyanwe : le jet qu'elle montre (`rangee`, le double raté ou la table tirée et son
 *  sceau), la table qu'il lui impose (`table`), le geste qui avance. */
const maladresse = (nom: string, rangee: Element[], table: Element[], geste: string): EtatDeCombat<'fenetreDeCombat'> => ({
  nom, gabarit: 'fenetreDeCombat', cour: { etat: 'jet' }, combattants: COMBATTANTS, kit: 'fenetreDeCombat',
  zones: zonesDeLaFenetre({
    ...TOUR_D_ILYANWE([DIT.orc, DIT.charge, 'Ilyanwe la Voilée : maladresse (66) !']),
    'fenetre.titre': [ligne('titre', 'Maladresse')],
    'fenetre.corps': [
      entite('heros/ilyanwe', COMBATTANTS.ilyanwe.nom, [
        portrait('ilyanwe'), ligne('motif', 'Échec sur un double : 66'), ...rangee,
        ligne('issue/table', 'Tableau', 'alerte'), ligne('issue/nom', 'des Oups !', 'alerte'),
      ], 'alerte'),
      entite('table', 'Oups !', table),
    ],
    'fenetre.gestes': [{ ...bouton('suite', geste, { type: 'jetValider', args: ['cascade'] }), focus: true }],
  }),
});

export default {
  etats: [
    maladresse('maladresse-tirage', [jet('jet', { libelle: 'Corps à corps', resultat: '66' })], [
      jet('tirage', { libelle: 'Tableau des Oups !' }), ligne('tirage/dit', 'à tirer au d100'),
      ligne('texte', 'Tout Test de combat qui est un échec et dont le résultat du jet est un double est une Maladresse, ce qui signifie que quelque chose de très déplaisant vient de se produire.'),
    ], 'Lancer le dé'),
    maladresse('maladresse', [jet('jet', { libelle: 'Tableau des Oups !', resultat: '64' }), puce('tirage', 'Tableau des Oups !', '64')], [
      ligne('texte', 'Vous trébuchez franchement et peinez à vous redresser. Vous perdez votre prochain Mouvement.'),
    ], 'Continuer'),
  ],
} satisfies Ecran;
