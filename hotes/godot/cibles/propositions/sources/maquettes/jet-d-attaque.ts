/**
 * L'attaque après le dé (#4411) : le jet d'attaque du dôme tombé, ses gestes après le dé et les réserves qu'ils
 * dépensent, le même relancé par la Chance (LDB 17 l.23-25), puis le second coup des deux armes (LDB 10 l.767-773) et
 * l'enchaînement de la Frappe mortelle (LDB 14 l.5-9), sur la cour (`../../combat.md`).
 */
import { apresLeDe, COMBATTANTS, DIT, RESERVES, reserves, TOUR, TOUR_D_ILYANWE, TOUR_DE_BERTA } from './dome.ts';
import { bouton, jet, ligne, puce, zonesDeLaFenetre } from './elements.ts';
import type { Ecran, Etat, Testeur } from './maquette.ts';

/** La Parade de l'Orc, tombée. */
const PARADE: Testeur = { role: 'testeur', qui: 'orc', test: 'Parade', seuil: 35, jet: { des: [70, 0], dr: -4, reussite: false } };
/** Berta, qui jette. */
const BERTA = { qui: COMBATTANTS.berta.nom, combattant: 'berta' };
const AVANTAGE = [{ nom: 'Avantage', valeur: 10 }];
const APRES_RELANCE = { ...RESERVES.ilyanwe, chance: RESERVES.ilyanwe.chance - 1 };

/** Le jet relancé par la Chance ; `chanceSurvolee` : le jeton de Chance sous le curseur, sa bulle ouverte. */
const relance = (nom: string, chanceSurvolee: boolean): Etat => ({
  nom, gabarit: 'fenetre-du-bas', cour: { etat: 'jet' }, combattants: COMBATTANTS,
  combat: TOUR_D_ILYANWE([DIT.charge, 'Ilyanwe la Voilée rate son attaque (98).', 'Ilyanwe la Voilée relance son Test (Chance).']),
  fenetre: {
    titre: 'Attaque',
    heros: { role: 'testeur', qui: 'ilyanwe', test: 'Corps à corps (Armes d’hast)', seuil: 48, modificateurs: AVANTAGE, jet: { des: [20, 7], dr: 2, reussite: true } },
    centre: { role: 'issue', sorte: 'oppose', sur: 'Bâton de combat', cible: 'orc', relance: 98, verdict: 'reussite', dr: 2, drNet: 6, consequences: [{ genre: 'localisation', valeur: 'corps', cible: 'orc', ton: 'gain' }], phrase: 'Ilyanwe la Voilée touche Orc au corps.' },
    autre: PARADE,
    gestes: apresLeDe(APRES_RELANCE, { relance: true, ...(chanceSurvolee ? {} : { survol: 'relancer' }) }),
    reserves: reserves(APRES_RELANCE).map((r) => (chanceSurvolee && r.id === 'chance' ? { ...r, survol: true } : r)),
  },
});

export default {
  etats: [
    {
      nom: 'combat-jet-d-attaque', gabarit: 'fenetre-du-bas', cour: { etat: 'jet' }, combattants: COMBATTANTS, combat: TOUR_D_ILYANWE(),
      fenetre: {
        titre: 'Attaque',
        heros: { role: 'testeur', qui: 'ilyanwe', test: 'Corps à corps (Armes d’hast)', seuil: 48, modificateurs: AVANTAGE, jet: { des: [90, 8], dr: -5, reussite: false } },
        centre: { role: 'issue', sorte: 'oppose', sur: 'Bâton de combat', cible: 'orc', verdict: 'echec', dr: -5, drNet: -1, consequences: [{ genre: 'avantage', valeur: 1, cible: 'orc', ton: 'perte' }], phrase: 'Ilyanwe la Voilée rate son attaque ; Orc gagne +1 Avantage.' },
        autre: PARADE,
        gestes: apresLeDe(RESERVES.ilyanwe, { echec: true }), reserves: reserves(RESERVES.ilyanwe),
      },
    },
    relance('relance-a-la-chance', false),
    relance('relance-chance-survolee', true),
    {
      nom: 'seconde-frappe', gabarit: 'fenetreDeCombat', cour: { etat: 'seconde-frappe' }, combattants: { ...COMBATTANTS, orc: { ...COMBATTANTS.orc, blessures: 11 } },
      combat: TOUR_DE_BERTA([DIT.orc, 'Berta attaque Orc.', 'Berta touche Orc (Corps) : 10 dégâts − 7 (BE+PA) = 3 Blessures']),
      zones: zonesDeLaFenetre({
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
      combat: TOUR(2, 3, ['berta', 'orc'], [DIT.orc, 'Berta attaque Tireur gobelin.', 'Berta tue Tireur gobelin d’un seul coup.']),
      zones: zonesDeLaFenetre({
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
