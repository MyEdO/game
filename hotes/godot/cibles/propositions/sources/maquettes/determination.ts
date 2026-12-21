/**
 * La Détermination (#4411) : Berta, À Terre, dépense son Point de Détermination (LDB 17 l.57-61), pour l'Immunité à
 * la Psychologie puis pour retirer un État (LDB 16), sur la cour (`../../combat.md`, section `determination`).
 */
import { choixSansDe, COMBATTANTS, DIT, fermer, RESERVES, TOUR_DE_BERTA, valeurDuChoix, valider } from './dome.ts';
import { entite, ligne, portrait, puce, zonesDeLaFenetre } from './elements.ts';
import type { Ecran, EtatDeCombat } from './maquette.ts';

const USAGES = [
  ['psychologie', 'Immunité Psychologie', 'jusqu’à la fin du prochain Round'],
  ['critique', 'Ignorer les modificateurs de critique', 'jusqu’au début du prochain Round'],
  ['etat', 'Retirer un État', 'À Terre (+1 PB en se relevant)'],
] as const;
/** Berta, sa Détermination. */
const BERTA = [portrait('berta'), { ...puce('reserve/resolve', 'Détermination', String(RESERVES.berta.determination)), icone: 'melee/poing' }];

/** Berta À Terre, l'Orc qui saigne. */
const AU_SOL = {
  ...COMBATTANTS,
  berta: { ...COMBATTANTS.berta, blessures: 9, etats: [{ etat: 'aTerre' as const, nom: 'À Terre', n: 1 }] },
  orc: { ...COMBATTANTS.orc, etats: [{ etat: 'hemorragique' as const, nom: 'Hémorragique', n: 2 }] },
};

/** L'état `nom`, la carte choisie au rang `choisie` ; l'État retiré se presse dans l'ordre du tour. */
const depense = (nom: string, choisie: number): EtatDeCombat<'fenetreDeCombat'> => ({
  nom, gabarit: 'fenetreDeCombat', cour: { etat: nom }, combattants: AU_SOL,
  kit: 'fenetreDeCombat',
  ...(choisie === 2 ? { tenue: { pressee: 'etat/a-terre' } } : {}),
  zones: zonesDeLaFenetre({
    ...TOUR_DE_BERTA([DIT.gobelin, DIT.orc, 'Berta est À Terre.'], AU_SOL),
    'fenetre.titre': [ligne('titre', 'Détermination')],
    'fenetre.corps': [entite('heros/berta', COMBATTANTS.berta.nom, [portrait('berta'), ligne('reserve', `${RESERVES.berta.determination} Point de Détermination`)])],
    'fenetre.reglages': [choixSansDe('determination', 'usage', '', USAGES.map(([id, usage, duree], k) => valeurDuChoix('determination', 'usage', id, usage, [duree], { presse: k === choisie })), entite('heros/berta', COMBATTANTS.berta.nom, BERTA))],
    'fenetre.gestes': [valider('determination', 'Dépenser'), fermer('determination', 'Annuler')],
  }),
});

export default {
  etats: [depense('determination', 0), depense('determination-etat', 2)],
} satisfies Ecran;
