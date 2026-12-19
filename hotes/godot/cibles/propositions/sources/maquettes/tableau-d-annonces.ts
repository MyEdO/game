/**
 * Le tableau d'annonces de la place de Skeggi (#7025), au lieu `tour-d-eriksson`, service `tableau-de-la-place`
 * (`projets/lustrie/skeggi-projet.json`), dans l'écran du lieu (`ecranDuLieu`, `src/hote/ecran.ts`) monté par le
 * gabarit `lieu` du kit : le service en entité `service/<id>` de `fenetre.corps`, son enseigne sur le plan, chacune de
 * ses offres en entité `offre/<id>`, ce qu'elle engage (le poseur, l'échéance, le montant d'un contrat ; l'Ambition
 * qu'elle pose) et son geste `prendreLOffre`, refusé avec sa raison (`refusDePrendreLOffre`, `src/noyau/lieuFlow.ts`).
 * États : `tableau`, les deux offres à prendre ; `tableau-refus`, la chasse au butin refusée par son `refus.texte`.
 */
import { bouton, entite, ligne, puce } from './elements.ts';
import type { Ecran } from './maquette.ts';
import type { Bouton, Element } from '../../../../../../src/hote/elements.ts';

/** Le geste qui prend l'offre `id` du tableau, refusé par `refus`. */
const prendre = (id: string, refus: string | null = null): Bouton => bouton(id, 'Prendre', { type: 'prendreLOffre', args: ['tableau-de-la-place', id] }, false, refus);

/** L'offre `id` du tableau : son libellé, ce qu'elle engage, son geste. */
const offre = (id: string, nom: string, engage: Element[], geste: Bouton) => entite(`offre/${id}`, nom, [...engage, geste]);

/** Le tableau ; `refusDeLaChasse` : la raison qui ferme la chasse au butin. */
const tableau = (refusDeLaChasse: string | null) => entite('service/tableau-de-la-place', 'Le tableau de la place', [
  { type: 'icone', id: 'icone', icone: 'scenario/puits' },
  offre('carte', 'Chercher une carte de la cité perdue de Huatl', [
    puce('ambition', 'Ambition', 'Trouver une carte de la cité perdue de Huatl.'),
  ], prendre('carte')),
  offre('chasse', 'Rapporter du butin pris à la cité-temple', [
    puce('poseur', 'Poseur', 'Bande du sterk'), puce('echeance', 'Échéance', '64 jours'), puce('montant', 'Montant', '5 CO'),
  ], prendre('chasse', refusDeLaChasse)),
]);

/** L'état `nom` de l'écran du lieu, la chasse fermée par `refusDeLaChasse` ; `survol` : l'élément survolé. */
const etat = (nom: string, refusDeLaChasse: string | null, survol?: string): Ecran['etats'][number] => ({
  nom, gabarit: 'lieu', kit: 'lieu', ...(survol ? { survol } : {}),
  zones: {
    'fenetre.titre': [ligne('titre', 'La tour d’Eriksson')],
    'fenetre.corps': [tableau(refusDeLaChasse)],
    'fenetre.gestes': [bouton('fenetreFermer@ecranDuLieu', 'Fermer', { type: 'fenetreFermer', args: ['ecranDuLieu'] })],
    'fenetre.etape': [], 'fenetre.reglages': [], 'groupe.heros': [], 'journal.lignes': [],
  },
});

export default {
  etats: [
    etat('tableau', null),
    etat('tableau-refus', 'Aucun butin pris à la cité-temple n’est signalé, ou vous en détenez déjà.', 'chasse'),
  ],
} satisfies Ecran;
