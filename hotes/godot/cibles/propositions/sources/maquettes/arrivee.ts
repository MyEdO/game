/**
 * L'arrivée (#4411) : l'écran du lieu où le trajet s'achève, dont la première ligne est le récit du trajet, ses services
 * et le départ qu'il offre (`../../voyage.md`, section `arrivee`). Récit : composé par `recitDuVoyage`
 * (`src/hote/ecran/recit.ts`) ; un seul départ : `routesFrom` (`src/noyau/routesDuPlan.ts`) ; place de diligence :
 * LDB 51 l.184, `billetImplicite` (`src/engine/travel.ts`), EDO 09 l.67. Un état par enceinte du lieu, le reste de
 * l'écran inchangé : mur de bois ou de pierre, ou aucun, EDO 08 l.13.
 */
import { groupeAuBandeau } from './compagnie.ts';
import { bouton, entite, ligne, puce } from './elements.ts';
import type { Ecran, Escale } from './maquette.ts';
import { depart, gestesDeLEscale } from './negoce.ts';

/** L'arrivée aux Sept Rayons, derrière l'enceinte `enceinte` que nomme `sous`. */
const arrivee = (enceinte: NonNullable<Escale['enceinte']>, sous: string): Escale => ({
  nom: `arrivee-${enceinte}`, gabarit: 'lieu-et-voyage', decor: 'relais', kit: 'escale', enceinte,
  trajet: { titre: 'La route d’Altdorf', de: 'Sept Rayons', vers: 'Altdorf', part: 0 },
  zones: {
    'exploration.lieu': [{ ...entite('lieu', 'Auberge des Sept Rayons', [ligne('sous', `Auberge-relais · ${sous}`), { ...puce('ciel', 'temps sec', null), icone: 'meteo/beau' }, ligne('departs', 'Partir'),
      ligne('recit', 'Une auberge-relais liée aux Lignes du Rochet, disposée comme La Diligence. Trois diligences s’y sont arrêtées pour la nuit et les lieux sont bondés ; on y colporte toutes les rumeurs de la route.', 'neutre', 'Arrivée à Auberge des Sept Rayons · Voyage de 5 h.'),
      puce('bjorn', 'descend du toit, les reins moulus', null), puce('mira', 'compte trois attelages dans la cour', null), { ...puce('aldric', 'couve un « Rhume commun »', null, null, 'alerte'), icone: 'etat/hemorragique' }, puce('greta', 'garde un œil sur les bagages', null)]), icone: 'repos/lit' }],
    'escale.services': [{ ...entite('service/auberge', 'Auberge', [ligne('accueil', '« Trois voitures ce soir ! Il reste de la paille au dortoir, et du ragoût tant qu’il y en a. »'),
      ...([['entrer', 'Entrer', 'outil-de-carte/porte'], ['dormir', 'Dormir', 'repos/lit'], ['informations', 'Recueillir des informations', 'journal/dialogue']] as const).map(([id, l, icone]) => ({ ...bouton(id, l, { type: 'frequenterLeService', args: ['auberge', id] }), icone }))]), icone: 'repos/lit' }],
    'escale.departs': [depart('altdorf', 'Altdorf', 'Par la grand-route · 115 km', [['voyage/a-pied', '5 j', 'À pied'], ['voyage/roue', '2 j', 'En diligence']], 'Diligence : 9/– 7 sc la place, à l’extérieur.')],
    'groupe.heros': groupeAuBandeau().map((h, k) => ({ ...h, elements: [...h.elements, puce('bourse', 'Bourse', ['14/–', '9/– 4 sc', '2 CO 6/–', '1 CO 3/–'][k])] })),
    'fenetre.gestes': gestesDeLEscale,
  },
});

export default {
  etats: [arrivee('aucune', 'sans enceinte'), arrivee('palissade', 'palissade de bois'), arrivee('rempart', 'rempart de pierre')],
} satisfies Ecran;
