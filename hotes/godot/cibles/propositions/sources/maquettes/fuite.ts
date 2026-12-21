/**
 * La fuite (#4411) : Ilyanwe fuit, l'Orc frappe dans le dos ; le Test de Calme de la fuyarde contre le coup de l'Orc,
 * et les États Brisé que le coup pose (LDB 15 l.59-66 ; `touche-en-fuyant`, `src/data/regles.json`)
 * (`../../combat-suite.md`, section `fuite`).
 */
import { apresLeDe, boutonsDuJet, COMBATTANTS, consequence, jetTombe, RESERVES, reservesDuJet, TOUR_D_ILYANWE } from './dome.ts';
import { ligne, puce, zonesDeLaFenetre } from './elements.ts';
import type { Ecran, EtatDeCombat } from './maquette.ts';

const CALME = 'Calme · Touché en fuyant';

/** La fuite, le seuil de l'Orc survolé ou non. */
const fuite = (nom: string, survol: boolean): EtatDeCombat<'fenetreDeCombat'> => ({
  nom, gabarit: 'fenetreDeCombat', cour: { etat: 'fuite' }, combattants: COMBATTANTS,
  kit: 'fenetreDeCombat',
  zones: zonesDeLaFenetre({
    ...TOUR_D_ILYANWE(['Orc touche Ilyanwe la Voilée au bras droit.', 'Ilyanwe la Voilée veut rompre le combat.', 'Ilyanwe la Voilée fuit — Orc frappe dans le dos.']),
    'fenetre.titre': [ligne('titre', 'Fuite')],
    'fenetre.corps': [
      ligne('sujet', CALME),
      jetTombe('jet', 'ilyanwe', CALME, 52, [70, 1], '−2', false, { reserves: reservesDuJet(RESERVES.ilyanwe) }),
      jetTombe('attaque', 'orc', 'Corps à corps (Base)', 75, [20, 4], '+5', true, { modificateurs: [puce('avantage', 'Avantage 2', null), puce('dos', 'Dos tourné', '+20')] }),
      consequence('etat', 'Brisé', '+3', 'echec', null), ligne('issue', 'Orc touche Ilyanwe la Voilée dans le dos : elle fuit, Brisée.'),
    ],
    'fenetre.gestes': boutonsDuJet(apresLeDe(RESERVES.ilyanwe, { echec: true }), 'cascade'),
  }),
  ...(survol ? { survol: 'attaque' } : {}),
});

export default { etats: [fuite('fuite', false), fuite('fuite-seuil-survole', true)] } satisfies Ecran;
