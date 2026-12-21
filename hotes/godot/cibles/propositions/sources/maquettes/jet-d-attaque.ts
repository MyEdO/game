/**
 * L'attaque après le dé (#4411) : le jet d'attaque du dôme tombé, ses gestes après le dé et les réserves qu'ils
 * dépensent, le même relancé par la Chance (LDB 17 l.23-25), puis le second coup des deux armes (LDB 10 l.767-773) et
 * l'enchaînement de la Frappe mortelle (LDB 14 l.5-9), sur la cour (`../../combat.md`).
 */
import {
  apresLeDe,
  boutonsDuJet,
  COMBATTANTS,
  consequence,
  DIT,
  jetTombe,
  RESERVES,
  reservesDuJet,
  TOUR,
  TOUR_D_ILYANWE,
  TOUR_DE_BERTA,
  type EntreeDuJournal,
  type Reserves,
} from './dome.ts';
import { bouton, jet, ligne, puce, zonesDeLaFenetre } from './elements.ts';
import type { Ecran, EtatDeCombat } from './maquette.ts';
import type { Bouton, Element } from '../../../../../../src/hote/elements.ts';

/** La Parade de l'Orc, tombée. */
const PARADE = jetTombe('defense', 'orc', 'Parade', 35, [70, 0], '−4', false);
/** Berta, qui jette. */
const BERTA = { qui: COMBATTANTS.berta.nom, combattant: 'berta' };
const APRES_RELANCE = { ...RESERVES.ilyanwe, chance: RESERVES.ilyanwe.chance - 1 };

/** L'attaque d'Ilyanwe tombée sur `des` à `dr` DR, réussie ou non, ses réserves `r` sur son jet, ce que le corps dit de
 *  plus avant le jet (`avant`) et après lui (`apres`), ses gestes, l'élément `survol` sous le curseur ; le journal dit
 *  `journal`. */
const attaque = (nom: string, journal: EntreeDuJournal[], des: [number, number], dr: string, reussite: boolean, r: Reserves, avant: Element[], apres: Element[], gestes: Bouton[], survol?: string): EtatDeCombat<'fenetreDeCombat'> => ({
  nom, gabarit: 'fenetreDeCombat', cour: { etat: 'jet' }, combattants: COMBATTANTS, kit: 'fenetreDeCombat',
  zones: zonesDeLaFenetre({
    ...TOUR_D_ILYANWE(journal),
    'fenetre.titre': [ligne('titre', 'Attaque')],
    'fenetre.corps': [
      ligne('arme', 'Bâton de combat'), ligne('cible', 'Cible : Orc'), ...avant,
      jetTombe('jet', 'ilyanwe', 'Corps à corps (Armes d’hast)', 48, des, dr, reussite, { modificateurs: [puce('avantage', 'Avantage', '+10')], reserves: reservesDuJet(r) }),
      PARADE, ...apres,
    ],
    'fenetre.gestes': gestes,
  }),
  ...(survol ? { survol } : {}),
});

/** Le jet relancé par la Chance ; `chanceSurvolee` : le jeton de Chance sous le curseur, sa bulle ouverte, sinon la
 *  raison du Relancer fermé. */
const relance = (nom: string, chanceSurvolee: boolean): EtatDeCombat<'fenetreDeCombat'> => attaque(nom, [DIT.charge, 'Ilyanwe la Voilée rate son attaque (98).', 'Ilyanwe la Voilée relance son Test (Chance).'], [20, 7], '+2', true, APRES_RELANCE,
  [puce('relance', 'relancé', '98')],
  [consequence('localisation', 'Localisation', 'Corps', 'reussite', 'action/viser'), ligne('drNet', 'DR net +6'), ligne('issue', 'Ilyanwe la Voilée touche Orc au corps.')],
  boutonsDuJet(apresLeDe(APRES_RELANCE, { relance: true }), 'attaque'), chanceSurvolee ? 'reserve/fortune' : 'jetRelancer@attaque');

/** L'Orc touché par Berta. */
const TOUCHE = { ...COMBATTANTS, orc: { ...COMBATTANTS.orc, blessures: 11 } };

export default {
  etats: [
    attaque('combat-jet-d-attaque', [DIT.gobelin, DIT.orc, DIT.charge], [90, 8], '−5', false, RESERVES.ilyanwe, [],
      [consequence('avantage', 'Avantage', '+1', 'echec', 'action/tester'), ligne('drNet', 'DR net −1'), ligne('issue', 'Ilyanwe la Voilée rate son attaque ; Orc gagne +1 Avantage.')],
      boutonsDuJet(apresLeDe(RESERVES.ilyanwe, { echec: true }), 'attaque')),
    relance('relance-a-la-chance', false),
    relance('relance-chance-survolee', true),
    {
      nom: 'seconde-frappe', gabarit: 'fenetreDeCombat', cour: { etat: 'seconde-frappe' }, combattants: TOUCHE,
      kit: 'fenetreDeCombat',
      zones: zonesDeLaFenetre({
        ...TOUR_DE_BERTA([DIT.orc, 'Berta attaque Orc.', 'Berta touche Orc (Corps) : 10 dégâts − 7 (BE+PA) = 3 Blessures'], TOUCHE),
        'fenetre.titre': [ligne('titre', 'Second coup')],
        'fenetre.corps': [
          jet('jet', { ...BERTA, libelle: 'Bouclier (2nde −20)', cible: '≤ 21', resultat: '02', modificateurs: [puce('jet/inversion', 'Jet inversé', '20 → 02')] }),
          ligne('consigne', 'Cliquez un adversaire à portée de votre seconde arme.'),
        ],
        'fenetre.gestes': [bouton('renoncer', 'Renoncer au second coup', { type: 'fenetreFermer', args: [] })],
      }),
    },
    {
      nom: 'frappe-mortelle', gabarit: 'fenetreDeCombat', cour: { etat: 'frappe-mortelle' }, combattants: COMBATTANTS,
      kit: 'fenetreDeCombat',
      zones: zonesDeLaFenetre({
        ...TOUR(2, 3, ['berta', 'orc'], [DIT.orc, 'Berta attaque Tireur gobelin.', 'Berta tue Tireur gobelin d’un seul coup.']),
        'fenetre.titre': [ligne('titre', 'Enchaînement')],
        'fenetre.corps': [
          jet('jet', { ...BERTA, libelle: 'Épée', cible: '≤ 41', modificateurs: [puce('jet/enchainement', 'Enchaînement', '1 sur 4')] }),
          ligne('consigne', 'Cliquez un adversaire adjacent que vous n’avez pas encore frappé.'),
        ],
        'fenetre.gestes': [bouton('arreter', 'Arrêter', { type: 'fenetreFermer', args: [] })],
      }),
    },
  ],
} satisfies Ecran;
