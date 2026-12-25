/**
 * Les prisonniers (#7707) : ceux que garde la compagnie du groupe, un chef pris en fiche et une troupe qui s'est rendue, et ce
 * qu'elle en décide ; les siens aux mains d'un autre, qu'elle rachète ou échange (DSLF 086 l.11 ; LDB 18 l.46 ; LDB 09 l.124 ; AU2 44 l.11).
 */
import type { Bouton, Entite, Jeu } from '../../../../../../src/hote/elements.ts';
import { bouton, choix, entite, jauge, ligne, puce } from './elements.ts';
import { commerce } from './negoce.ts';
import type { Commerce, Ecran } from './maquette.ts';

/** Les services de l'écran des prisonniers, leur dessin. */
const SERVICES = { captifs: ['Vos prisonniers', 'interface/verrou'], pris: ['Les vôtres, captifs', 'scenario/piege'] } as const;
const geste = (type: string, ...args: unknown[]): Jeu => ({ type, args });

/** Les prisonniers à `lieu`, ouverts sur `ouvert` : ce qui se pose dans la scène, la `page`, le captif tenu. */
const gardes = (nom: string, lieu: string, sous: string, ouvert: keyof typeof SERVICES, scene: Entite[], page: Entite, { pied, choisi }: { pied: string; choisi: string }): Commerce => ({
  ...commerce(nom, 'champ', {
    'exploration.lieu': [{ ...entite('lieu', lieu, [ligne('sous', sous), ligne('services', 'Prisonniers'), ligne('pied', pied)]), icone: 'interface/verrou' }],
    'commerce.services': Object.entries(SERVICES).map(([id, [n, icone]]) => ({ ...entite(id, n, id === ouvert ? scene : []), icone, ...(id === ouvert ? { page } : {}) })),
  }, 'Quitter', { service: ouvert, choisi }),
});

/** Un captif, ou une troupe captive, à la page : qui il est, ce qu'on en lit au bout. */
const rang = (id: string, nom: string, sous: string, etat: string): Entite => entite(`captif/${id}`, nom, [ligne('sous', sous), puce('prix', '', etat)]);
/** Un sort : ce qu'il demande, ce qu'il rapporte. */
const sort = (id: string, nom: string, dessin: string, exige: string, prix: string, presse = false, refus: string | null = null): Bouton => ({ ...bouton(id, nom, geste('deciderDuCaptif', id), presse, refus), dessin, exige, prix, detail: exige });
const garde = (tenus: number, places: number, prix: string): Entite => ({ ...entite('garde', 'La garde', [ligne('sous', 'Un homme en garde cinq'), jauge('gardes', 'Prisonniers gardés', tenus, places), puce('vivres', 'Vivres par jour', prix)]), icone: 'objet/bouclier' });

export default {
  etats: [
    gardes('un-chef-captif', 'Grünburg', 'Ville close · Reikland', 'captifs', [
      { ...entite('captif', 'Konrad Weiss', [ligne('sous', 'Commandait la garnison de Grünburg'), puce('siens', 'Les siens', 'Armée du Reikland'), puce('depuis', 'Pris il y a', '3 jours')]), icone: 'objet/couronne' },
      garde(22, 75, '18/4'),
    ], entite('page', 'Grünburg', [
      ligne('titre', 'Vos prisonniers'), ligne('sous', '22 prisonniers'), ligne('note', 'Son poste reste vacant tant qu’il est captif.'),
      rang('konrad', 'Konrad Weiss', 'Officier', '12 CO'), rang('soldats', 'La garnison', '20 soldats', '66 CO'), rang('otto', 'Otto Krebs', 'Bandit recherché', '11/–'),
      choix('voies', 'Son sort', [
        sort('rancon', 'Demander rançon', 'ressource/bourse', 'Les siens peuvent payer', '12 CO', true),
        sort('echange', 'L’échanger', 'journal/dialogue', 'Contre Lena, que tiennent les siens', 'Lena'),
        sort('enrolement', 'L’enrôler', 'action/commander', 'Commandement contre Calme · un essai par semaine', '52 contre 48'),
        sort('justice', 'Le livrer à la justice', 'interface/balance', 'Répond de ses délits', '', false, 'Nul délit ne pèse sur lui.'),
        sort('liberation', 'Le relâcher', 'action/se-liberer', 'Il rejoint les siens', '—'),
      ]),
    ]), { choisi: 'captif/konrad', pied: 'Vos hommes gardent les prisonniers de ce lieu.' }),
    gardes('une-troupe-rendue', 'Grünburg', 'Ville close · Reikland', 'captifs', [
      { ...entite('captif', 'La garnison de Grünburg', [ligne('sous', 'S’est rendue à l’assaut'), puce('hommes', 'Prisonniers', '20'), puce('siens', 'Les siens', 'Armée du Reikland')]), icone: 'journal/reddition' },
      garde(21, 15, '17/6'),
    ], entite('page', 'Grünburg', [
      ligne('titre', 'Vos prisonniers'), ligne('sous', '21 prisonniers · 3 gardes'), ligne('note', 'Mal gardés ou mal nourris, ils s’échappent.'),
      rang('konrad', 'Konrad Weiss', 'Officier', '12 CO'), rang('soldats', 'La garnison', '20 soldats', '66 CO'),
      ligne('avis/garde', 'Trop peu de gardes : 6 s’échapperont à la fin du tour.', 'alerte'),
      choix('voies', 'Leur sort', [
        sort('rancon', 'Demander rançon', 'ressource/bourse', 'Les leurs n’ont pas cette somme', '66 CO', false, 'Les leurs n’ont pas cette somme.'),
        sort('echange', 'Les échanger', 'journal/dialogue', 'Les leurs ne tiennent aucun des vôtres', '', false, 'Les leurs ne tiennent aucun des vôtres.'),
        sort('enrolement', 'Les enrôler', 'action/commander', 'Commandement contre Calme · 4 hommes et un par DR', '52 contre 35', true),
        sort('liberation', 'Les relâcher', 'action/se-liberer', 'Ils rejoignent les leurs', '—'),
      ]),
    ]), { choisi: 'captif/soldats', pied: 'Vos hommes gardent les prisonniers de ce lieu.' }),
    gardes('un-des-votres-pris', 'Wheburg', 'Village · Reikland', 'pris', [
      { ...entite('captif', 'Lena', [ligne('sous', 'Aux mains de la bande de Sterk'), puce('ou', 'Gardée à', 'Eilhart'), puce('depuis', 'Prise il y a', '5 jours')]), icone: 'scenario/piege' },
    ], entite('page', 'Wheburg', [
      ligne('titre', 'Les vôtres, captifs'), ligne('sous', 'Une compagne captive'), ligne('note', 'Sans rançon, elle sera renvoyée dans 23 jours.'),
      rang('lena', 'Lena', 'Aux mains de la bande de Sterk', '2 CO 4/–'),
      choix('voies', 'Le reprendre', [
        sort('payer', 'Payer sa rançon', 'ressource/bourse', 'De sa bourse, puis des vôtres', '2 CO 4/–', true),
        sort('echange', 'Proposer un échange', 'journal/dialogue', 'Otto Krebs vaut moins que sa rançon', 'Otto', false, 'Ses geôliers veulent un captif qui vaille au moins 2 CO 4/–.'),
        sort('evasion', 'Tenter de s’évader', 'action/se-liberer', 'Discrétion · Intermédiaire (+0) · un essai par semaine', '41 %'),
      ]),
    ]), { choisi: 'captif/lena', pied: 'La bande de Sterk tient l’un des vôtres.' }),
  ],
} satisfies Ecran;
