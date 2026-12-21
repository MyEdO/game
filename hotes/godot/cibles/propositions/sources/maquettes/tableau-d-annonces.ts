/**
 * Le tableau d'annonces de la place de Skeggi (#7025), au lieu `tour-d-eriksson`, service `tableau-de-la-place`
 * (`projets/lustrie/skeggi-projet.json`), ouvert en page du carnet (gabarit `carnet` du kit, zones `carnet.*`) : le
 * cartouche nomme le tableau et son lieu (`sous`), le rail les annonces, la page l'annonce ouverte comme un objectif du
 * carnet (récit, contrat : poseur, montant, délai) et le geste qui la prend (`prendreLOffre`), fermé par sa raison
 * (`refusDePrendreLOffre`, `src/noyau/lieuFlow.ts`). Contrats seuls (décision de Clément du 2026-12-20,
 * https://github.com/MyEdO/game/issues/7025#issuecomment-7893575713). États : `tableau`, la chasse à prendre ;
 * `tableau-refus`, la chasse fermée par son `refus.texte`.
 */
import { bouton, entite, ligne, puce } from './elements.ts';
import type { Ecran } from './maquette.ts';

/** Le tableau, la chasse fermée par `refus`. */
const zones = (refus: string | null) => ({
  'carnet.titre': [entite('carnet', 'Le tableau de la place', [{ type: 'icone', id: 'icone', icone: 'navigation/carnet' }, ligne('sous', 'La tour d’Eriksson')])],
  'carnet.affaires': [entite('offre/chasse', 'Rapporter du butin pris à la cité-temple', [
    ligne('recit', 'Détenir un objet pris à la cité-temple de Pahuax, repris à d’autres ou pillé soi-même : la Bande du sterk paie 5 couronnes d’or.'),
    puce('poseur', 'Poseur', 'Bande du sterk'), puce('montant', 'Montant', '5 CO'), puce('delai', 'Délai', '64 jours'),
    bouton('prendre', 'Prendre', { type: 'prendreLOffre', args: ['tableau-de-la-place', 'chasse'] }, false, refus),
  ])],
  'carnet.documents': [],
});

export default {
  etats: [
    { nom: 'tableau', gabarit: 'gestion', kit: 'carnet', tenue: { fermer: true }, zones: zones(null) },
    { nom: 'tableau-refus', gabarit: 'gestion', kit: 'carnet', tenue: { fermer: true }, zones: zones('Aucun butin pris à la cité-temple n’est signalé, ou vous en détenez déjà.') },
  ],
} satisfies Ecran;
