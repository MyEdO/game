/**
 * L'événement de route (#4411) : la péripétie « Voyage éreintant ! » sur la route d'Altdorf, son Test au bandeau du
 * jet, son échec, puis la route qui reprend (`../../voyage.md`, sections `evenement-de-route*`). Péripétie :
 * LDB 51 l.208-221, l.215 ; `rencontreDeVoyage` (`src/noyau/rencontresDeVoyage.ts`) ; relance : LDB 17 l.23 ;
 * cadence : `voyageEnVue` (`src/noyau/voyageEnVue.ts`).
 */
import { RESERVES } from './compagnie.ts';
import { apresLeDe, boutonsDuJet, consequence, reservesDuJet } from './dome.ts';
import { jet, ligne, puce } from './elements.ts';
import type { Ecran } from './maquette.ts';
import { cadence, compagnie, evenement, journee, testDeLaRoute, testeur, voyage, type Temps, type Trajet } from './route.ts';

const JOUR: Temps = { jour: 'Marktag', date: '14 Pflugzeit · 2ᵉ jour de route', meteo: 'meteo/beau', moment: 'Crépuscule, temps sec', arche: 'arche-crepuscule' };
const ALTDORF: Trajet = { titre: 'La route d’Altdorf', de: 'Auberge des Sept Rayons', vers: 'Altdorf', part: 0.55, nuits: [0.33], reste: ['52', 'km'] };
const EREINTANT = evenement('Voyage éreintant !', 'La route est bloquée. Un pont peut être effondré, une rivière bloquée ou une route inondée, ou quelque autre obstacle insurmontable. Un Personnage effectue un Test de Survie en extérieur Accessible (+20) pour trouver un bon itinéraire de substitution, sinon tout le monde arrive un jour plus tard avec un État Exténué.', '4');
const PONT = { type: 'icone' as const, id: 'vignette/pont', icone: 'scenario/voyage' };
const ENJEU = ligne('cascade/enjeu', 'Sinon tout le monde arrive un jour plus tard avec un État Exténué.', 'alerte');
const TEST = testDeLaRoute('bjorn', 'Bjorn', 'Survie en extérieur', 61);
const ETAPE = [ligne('etape', 'Test de Survie en extérieur')];
const RESERVE = reservesDuJet(RESERVES.bjorn);

export default {
  etats: [
    voyage('evenement-de-route', 'route', [...journee('route', JOUR, ALTDORF), ...EREINTANT, PONT, ENJEU, ...TEST.corps], { zones: {
      'fenetre.etape': ETAPE, 'fenetre.gestes': TEST.gestes,
      'fenetre.reglages': [testeur('bjorn')],
    } }),
    voyage('evenement-de-route-issue', 'route', [
      ...journee('route', JOUR, ALTDORF), ...evenement('Sur la route d’Altdorf · Voyage éreintant !', 'Le pont a cédé sous la crue. Bjorn trouve un gué en amont, et la diligence repasse la rivière avant la nuit.'), cadence('jourParJour'),
      compagnie({ bjorn: ['trouve un gué en amont du pont', 'scenario/voyage'], mira: 'guide les chevaux dans le courant', aldric: 'reporte le détour sur le vélin', greta: 'pousse à la roue, de l’eau jusqu’aux genoux' }),
    ], { survol: 'heros/bjorn', portes: { bjorn: [jet('jet', { qui: 'Bjorn', combattant: 'bjorn', libelle: 'Survie en extérieur', cible: '61', modificateurs: [puce('difficulte', 'Accessible', '+20')], resultat: '27', dr: '+4 DR', verdict: 'Réussite', ton: 'reussite', reserves: RESERVE })] } }),
    voyage('evenement-de-route-echec', 'route', [...journee('route', JOUR, ALTDORF), ...EREINTANT, PONT, ENJEU,
      jet('jet', { qui: 'Bjorn', combattant: 'bjorn', libelle: 'Survie en extérieur', cible: '≤ 61', resultat: '78', dr: 'DR −1', verdict: 'Échec', ton: 'echec', reserves: RESERVE }),
      consequence('retard', 'Tout le monde arrive un jour plus tard', '+1 j', 'echec', 'temps/heure'), consequence('etat', 'Exténué', '+1', 'echec', null),
    ], { zones: { 'fenetre.etape': ETAPE, 'fenetre.gestes': boutonsDuJet(apresLeDe(RESERVES.bjorn, { echec: true }), 'cascade') } }),
  ],
} satisfies Ecran;
