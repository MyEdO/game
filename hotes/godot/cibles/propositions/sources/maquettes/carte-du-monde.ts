/**
 * La carte du monde (#4411) : le Reikland et les seuls lieux que le groupe connaît, la destination choisie, ses moyens et
 * ce qu'ils coûtent ; de nuit, le départ à pied pressé ouvre la porte du départ de nuit, règle maison
 * `voyage-heure-de-depart` (#340) (`../../exploration-et-recit.md`, sections `carte-du-monde`,
 * `carte-du-monde-depart-de-nuit`).
 */
import type { Bouton, Entite, Plan, PointDuPlan } from '../../../../../../src/hote/elements.ts';
import { BOURSES, groupeAuBandeau, type Id } from './compagnie.ts';
import { bouton, choix, entite, ligne, puce } from './elements.ts';
import type { CarteDuMonde, Ecran } from './maquette.ts';

/** Un lieu connu, à sa place du dessin (`../exploration-et-recit/carte.js`, 1225 × 572). */
const lieu = (id: string, nom: string, [x, y]: [number, number], dessin: string, nature: string, ici = false): PointDuPlan =>
  ({ type: 'point', id, nom, x: x / 1225, y: y / 572, ton: ici ? 'alerte' : 'neutre', elements: [], dessin, nature });
const REIKLAND: Plan = {
  type: 'plan', id: 'carte/plan', nom: 'Le Reikland', cadre: null, emprise: { x: 0, y: 0, largeur: 1, hauteur: 1 }, noms: null, ecran: null, niveaux: [1], pions: [], symbole: 0.042, decor: { fragments: [], poses: [] }, esquisse: null, surligne: null, traits: [],
  points: [
    lieu('diligence', 'Auberge La Diligence', [318, 389], 'repos/lit', 'Auberge-relais', true),
    lieu('rayons', 'Auberge des Sept Rayons', [539, 292], 'repos/lit', 'Auberge-relais'),
    lieu('altdorf', 'Altdorf', [882, 149], 'scenario/ville', 'Grande ville'),
  ],
};
/** Un départ par `mode` sur la route `route` vers le lieu `sur`, sa durée ; en `classes`, une place par tête. */
const depart = (route: string, sur: string, mode: string, nom: string, dessin: string, duree: string, classes: [id: string, nom: string, prix: string][] = []): Bouton => ({
  ...bouton(mode, nom, { type: 'partirEnVoyage', args: [route, mode] }), sur, dessin, couple: { rubrique: nom, valeur: duree },
  ...(classes.length ? { classes: classes.map(([id, n, prix]) => ({ ...bouton(id, n, { type: 'partirEnVoyage', args: [route, mode, { classeId: id }] }), prix })) } : {}),
});
const trajet = (route: string, vers: string, distance: string, departs: Bouton[]): Entite => entite(`trajet/${route}`, vers, [choix(route, distance, departs)]);
const DILIGENCE = ['diligence', 'Diligence', 'voyage/roue'] as const, PIED = ['pied', 'À pied', 'voyage/a-pied'] as const;

/** La carte, `de nuit` ou non. */
const carte = (nom: string, deNuit: boolean): CarteDuMonde => ({
  nom, gabarit: 'lieu-et-voyage', decor: 'reikland', kit: 'carteDuMonde',
  zones: {
    'fenetre.corps': [
      REIKLAND,
      trajet('rayons', 'Auberge des Sept Rayons', '75 km', [depart('rayons', 'rayons', ...DILIGENCE, '1 jour', [['exterieur', 'Extérieur', '6/– 3 sc'], ['interieur', 'Intérieur', '12/– 6 sc']]), depart('rayons', 'rayons', ...PIED, '3 jours · 2 nuits en route')]),
      trajet('altdorf', 'Altdorf', '190 km', [depart('altdorf', 'altdorf', ...DILIGENCE, '2 jours · 1 nuit à l’auberge', [['exterieur', 'Extérieur', '15/– 10 sc'], ['interieur', 'Intérieur', '1 CO 11/– 8 sc']]), depart('altdorf', 'altdorf', ...PIED, '6 jours · 5 nuits en route')]),
    ],
    'fenetre.gestes': [bouton('fenetreFermer', 'Fermer la carte', { type: 'fenetreFermer', args: ['carteDuMonde'] })],
    'groupe.heros': groupeAuBandeau().map((h) => ({ ...h, bourse: puce('bourse', 'Bourse', BOURSES[h.id.slice('heros/'.length) as Id]) })),
  },
  tenue: {
    choisi: 'altdorf',
    ...(deNuit ? { moyen: 'trajet/altdorf/pied', fenetre: {
      'fenetre.titre': [ligne('titre', 'Départ de nuit')],
      'fenetre.corps': [ligne('corps', 'La nuit est tombée — un voyage à pied ne s’ébranle qu’au grand jour. Prochain départ possible à l’aube (6 h).')],
      'fenetre.gestes': [{ ...bouton('fenetreValider', 'Attendre l’aube', { type: 'fenetreValider', args: ['depart'] }), focus: true }, bouton('fenetreFermer', 'Rester', { type: 'fenetreFermer', args: ['depart'] })],
    } } : {}),
  },
});

export default { etats: [carte('carte-du-monde', false), carte('carte-du-monde-depart-de-nuit', true)] } satisfies Ecran;
