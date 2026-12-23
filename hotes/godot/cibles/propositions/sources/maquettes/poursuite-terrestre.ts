/**
 * La poursuite terrestre (#4411) : le groupe fuit trois Brigands dans la forêt. Le Test de Mouvement de la manche, puis,
 * rattrapé, ce que fait le groupe (LDB 15 l.88-108) (`../../combat-suite.md`, sections `poursuite-terrestre*`).
 */
import type { Element } from '../../../../../../src/hote/elements.ts';
import { RESERVES } from './compagnie.ts';
import { avantLeDe } from './dome.ts';
import { bouton, choix, jet, ligne, portrait } from './elements.ts';
import type { Ecran } from './maquette.ts';
import { carte, commettre, decideur, enBande, evenement, poursuite, voyage } from './route.ts';

const BRIGANDS = { brigands: { nom: '3 Brigands', buste: 'bjorn', ennemi: true, blessures: 10, max: 10, etats: [] } };
const ABANDON = bouton('jetRegler@cascade#abandon', 'Abandonner la fuite', { type: 'jetRegler', args: ['cascade', 'abandon'] });
/** La fuite à la Distance `distance` : la manche, le récit. */
const fuite = (distance: number, manche: string, rubrique: string, recit: string): Element[] => [
  poursuite('terre', manche, [distance, 10], 'Brigand ×3', ['rattrapés', 'semés']), ...evenement(rubrique, recit),
];

const aldric = carte('choix', 'sacrifier', 'Abandonner Aldric', ['Laissé derrière, il ralentit les poursuivants']);

export default {
  etats: [
    voyage('poursuite-terrestre', 'foret', [
      ...fuite(4, 'Manche 2', 'Poursuite — manche 2', 'Le groupe prend la fuite. Trois Brigands dévalent le chemin derrière lui, leurs torches dansent entre les troncs.'),
      ligne('sorte', 'Test de Mouvement'), ligne('cascade/enjeu', 'Le DR le plus bas du groupe contre le plus haut des Brigands : ± Distance'),
      jet('jets/0/4', { qui: 'Brigands', combattant: 'brigands', libelle: 'Athlétisme', cible: '≤ 35' }),
    ], {
      combattants: BRIGANDS,
      portes: { bjorn: enBande('bjorn', 'Athlétisme', 45), mira: enBande('mira', 'Athlétisme', 52, { gestes: avantLeDe(RESERVES.mira) }), aldric: enBande('aldric', 'Athlétisme', 31), greta: enBande('greta', 'Athlétisme', 40) },
      zones: {
        'fenetre.titre': [ligne('titre', 'Poursuite')], 'fenetre.etape': [ligne('etape', 'Poursuite — manche 2')], 'fenetre.reglages': [ABANDON],
        'fenetre.gestes': [bouton('jetLancer@cascade*', 'Tout lancer', { type: 'jetLancer', args: ['cascade'] })],
      },
    }),
    voyage('poursuite-terrestre-rattrapes', 'foret', [
      ...fuite(0, 'Rattrapés !', 'Poursuite — rattrapés !', 'Manche 2 : les poursuivants gagnent du terrain (−4 → Distance 0/10). Aldric, à bout de souffle, traîne derrière les autres.'),
      decideur('bjorn', 'Bjorn', 'décide pour le groupe'),
    ], { zones: {
      'fenetre.titre': [ligne('titre', 'Poursuite')], 'fenetre.etape': [ligne('etape', 'Rattrapés — que fait le groupe ?')],
      'fenetre.reglages': [ABANDON, choix('jetRegler@cascade#choix', 'Rattrapés', [
        { ...aldric, page: { ...aldric.page!, ton: 'alerte', elements: [portrait('aldric'), ...aldric.page!.elements] } },
        carte('choix', 'affronter', 'S’arrêter et les affronter', ['Le groupe fait face aux poursuivants'], { presse: true })])],
      'fenetre.gestes': [commettre('Faire face')],
    } }),
  ],
} satisfies Ecran;
