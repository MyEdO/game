/**
 * La course-poursuite en mer (#4411) : une cogue pirate en chasse pendant la traversée. La manche du jour, le Test
 * d'équipage poste après poste, la sommation et le tribut à Stromfels (MDG 13 l.354-403, l.420 ; MDG 14 l.19-39,
 * l.67-71 ; MDG 15 l.171-173 ; le pillage, valeur maison `pirate-pillage-pct`) (`../../combat-suite.md`, sections
 * `course-poursuite-en-mer*`).
 */
import type { Element } from '../../../../../../src/hote/elements.ts';
import { RESERVES, type Id } from './compagnie.ts';
import { apresLeDe, avantLeDe } from './dome.ts';
import { bouton, choix, entite, jet, ligne, portrait, puce } from './elements.ts';
import type { Ecran } from './maquette.ts';
import { carte, commettre, compagnie, decideur, enBande, evenement, journee, navire, poursuite, voyage, type Dits, type Portes } from './route.ts';

/** Ce que chaque héros tient à bord, ce qu'il y fait. */
const POSTES: Dits = {
  bjorn: ['Mousse : borde la toile avec les marins', 'nautique/cordage'], mira: ['Timonier : serre le vent au plus près', 'action/tenir-la-barre'],
  aldric: ['Navigateur : coupe par les hauts-fonds', 'interface/etoile'], greta: ['Capitaine : presse l’équipage à la manœuvre', 'objet/couronne'],
};
/** Un jour de la traversée, et ce qu'il porte. */
const enMer = (...corps: Element[]): Element[] => [
  ...journee('mer', { jour: 'Wellentag', date: '21 Sigmarzeit · 3ᵉ jour en mer', meteo: 'meteo/beau', moment: 'Temps dégagé, bon vent', arche: 'arche-matin' }, { titre: 'La mer des Griffes', de: 'Salzenmund', vers: 'Erengrad', part: 0.3 }), ...corps,
];
/** La chasse de la cogue à la Distance `distance`. */
const chasse = (distance: number, recit: string): Element[] => [
  poursuite('mer', 'Cogue pirate', [distance, 100], 'Cogue pirate', ['collision et abordage', 'semés']),
  ...evenement('En mer · Course-poursuite', `Une voile noire grossit dans le sillage : la Cogue pirate a pris la chasse. ${recit}`),
];
const STERNE = navire('La Sterne', [['coque', 'Coque', '50 / 50', 1], ['moral', 'Moral', '75', 0.75], ['eau', 'Eau douce', '2 900 L'], ['vivres', 'Vivres', '735 rations']]);
/** Le Test d'équipage, rôle après rôle (MDG 14 l.67-71). */
type Tour = Pick<NonNullable<Parameters<typeof enBande>[3]>, 'tombe' | 'gestes'>;
const equipage = (bjorn: Tour, aldric: Tour, mira: Tour): Portes => ({
  bjorn: enBande('bjorn', 'Voile', 45, { poste: 'Mousse', ...bjorn }), mira: enBande('mira', 'Voile', 36, { poste: 'Timonier', ...mira }),
  aldric: enBande('aldric', 'Orientation', 38, { poste: 'Navigateur', ...aldric }), greta: enBande('greta', 'Commandement', 41, { poste: 'Capitaine', tombe: [32, '+1 DR'] }),
});
const TITRE = [ligne('titre', 'Poursuite')];
/** Ce qu'un poste apporte au Test d'équipage de la manche. */
const role = (id: Id, nom: string, dr: string) => entite(`role/${id}`, nom, [portrait(id), puce('dr', 'DR', dr)]);

export default {
  etats: [
    voyage('course-poursuite-en-mer', 'mer', enMer(...chasse(51, 'L’équipage borde la toile, le navire creuse l’écart.'), compagnie(POSTES)), {
      survol: 'heros/bjorn',
      portes: { bjorn: [{ ...jet('jet', { libelle: 'Poursuite', poste: { nom: 'Test d’équipage' }, resultat: '5', dr: '+5 DR', ton: 'reussite' }),
        page: entite('roles', 'Poursuite', [role('bjorn', 'Bjorn, Mousse', '+1 DR ×2'), role('greta', 'Greta Hartmann, Capitaine', '+1 DR'), role('mira', 'Mira, Timonier', '+1 DR'), role('aldric', 'Aldric, Navigateur', '+1 DR')]) }] },
      zones: { 'fenetre.titre': TITRE, 'exploration.gestes': [{ ...bouton('postes', 'Postes de bord', { type: 'ouvrir', args: ['postes'] }), icone: 'nautique/cordage', place: 'ecrans' }] },
    }),
    voyage('course-poursuite-en-mer-test', 'mer', enMer(...chasse(50, 'L’équipage court à ses postes.'), ligne('sorte', 'Test d’équipage')), {
      portes: equipage({ gestes: avantLeDe(RESERVES.bjorn) }, {}, {}), zones: { 'fenetre.titre': TITRE },
    }),
    voyage('course-poursuite-en-mer-test-tombe', 'mer', enMer(...chasse(50, 'L’équipage court à ses postes.'), ligne('sorte', 'Test d’équipage')), {
      portes: equipage({ tombe: [25, '+2 DR'] }, { tombe: [27, '+1 DR'] }, { tombe: [52, '−2 DR'], gestes: apresLeDe(RESERVES.mira, { echec: true, valider: 'Continuer' }) }), zones: { 'fenetre.titre': TITRE },
    }),
    voyage('course-poursuite-en-mer-sommation', 'mer', enMer(
      ...evenement('En mer · Cogue pirate', 'Cogue pirate. Une cogue avec un équipage de 25 personnes et 6 grands canons apparaît à l’horizon.'), STERNE, decideur('bjorn', 'Bjorn', 'décide pour le bord'),
    ), { zones: {
      'fenetre.etape': [ligne('etape', 'Cogue pirate')],
      'fenetre.reglages': [choix('jetRegler@cascade#choix', 'Cogue pirate', [
        carte('choix', 'fuir', 'Prendre la fuite', ['Course-poursuite : distancer la cogue'], { presse: true }),
        carte('choix', 'combattre', 'Combattre', ['Refuser l’abordage et se défendre', 'Abordage immédiat']),
        carte('choix', 'soumettre', 'Se soumettre', ['La cale fouillée, 100 % pillée', 'puis un tribut à Stromfels'])])],
      'fenetre.gestes': [commettre('Prendre la fuite')],
    } }),
    voyage('course-poursuite-en-mer-tribut', 'mer', enMer(
      ...evenement('En mer · Cogue pirate', 'Les forbans fouillent la cale et emportent 12 Enc de cargaison (100 %).'), STERNE, decideur('bjorn', 'Bjorn', 'décide pour le bord'),
    ), { zones: {
      'fenetre.etape': [ligne('etape', 'Un prisonnier à sacrifier à Stromfels')],
      'fenetre.reglages': [choix('jetRegler@cascade#choix', 'Un prisonnier à sacrifier à Stromfels', [
        carte('choix', 'livrer', 'Livrer un membre d’équipage', ['Un marin est emmené', 'L’équipage est ébranlé : Moral −2d10'], { presse: true }),
        carte('choix', 'refuser', 'Refuser', ['Les forbans passent à l’abordage'])])],
      'fenetre.gestes': [commettre('Livrer un marin')],
    } }),
  ],
} satisfies Ecran;
