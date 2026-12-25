/**
 * La Défense (#4411) : la réaction de Berta avant son dé quand l'Orc l'attaque (LDB 13 l.166-167), parade au bouclier
 * et Porte-bouclier (AA 13 l.84), parade à la rapière et Riposte (LDB 10 l.1037), réaction sociale, puis le jet de
 * Défense d'Ilyanwe tombé, sur la cour (`../../combat.md`, sections `defense-avant-le-de`, `jet-de-defense`).
 */
import { apresLeDe, avantLeDe, boutonsDuJet, COMBATTANTS, consequence, DIT, jetTombe, regler, RESERVES, reservesDuJet, TOUR_DE_L_ORC } from './dome.ts';
import { jet, ligne, puce, zonesDeLaFenetre } from './elements.ts';
import type { Ecran, EtatDeCombat } from './maquette.ts';
import type { Choix, Element } from '../../../../../../src/hote/elements.ts';

/** Le coup de l'Orc, tombé. */
const COUP = jetTombe('attaque', 'orc', 'Corps à corps (Base)', 35, [20, 4], '+1', true);
const REACTIONS: [string, string, { detail: string }][] = [['Parade', 'parade', { detail: '≤ 41' }], ['Esquive', 'esquive', { detail: '≤ 34' }]];
/** Les réactions de Berta, la `tenue` retenue. */
const reaction = (liste: typeof REACTIONS, tenue: number) => regler('defense', 'reaction', 'Réaction', liste.map(([nom, v, o], k) => [nom, v, { ...o, presse: k === tenue }]));

/** La réaction de Berta avant son dé, sous `test`, ses réglages, ce qui s'ajoute au corps. */
const avant = (nom: string, test: string, seuil: number, reglages: Choix[], corps: Element[] = []): EtatDeCombat<'fenetreDeCombat'> => ({
  nom, gabarit: 'fenetreDeCombat', cour: { etat: nom }, combattants: COMBATTANTS,
  kit: 'fenetreDeCombat',
  zones: zonesDeLaFenetre({
    ...TOUR_DE_L_ORC([DIT.tir, 'Orc s’avance vers Berta.', 'Orc attaque Berta.']),
    'fenetre.titre': [ligne('titre', 'Défense')],
    'fenetre.corps': [
      ligne('arme', 'Hache'), ligne('cible', 'Cible : Berta'), ligne('sorte', 'Test opposé'),
      jet('defense/jet', { qui: COMBATTANTS.berta.nom, combattant: 'berta', libelle: test, cible: `≤ ${seuil}`, reserves: reservesDuJet(RESERVES.berta) }),
      COUP,
      ...corps,
    ],
    'fenetre.reglages': reglages,
    'fenetre.gestes': boutonsDuJet(avantLeDe(RESERVES.berta), 'defense'),
  }),
});

export default {
  etats: [
    avant('defense-avant-le-de', 'Parade', 41, [
      reaction(REACTIONS, 0),
      regler('defense', 'armeDeParade', 'Parer avec', [['Épée', null], ['Bouclier (2nde)', 'objet-2', { presse: true }]]),
      regler('defense', 'porteBouclier', 'Porte-bouclier (2 Av.)', [['Aucun', null, { presse: true }], ['Dégâts', 'degats'], ['Repousser', 'repousser']]),
    ]),
    avant('defense-riposte', 'Parade', 41, [
      reaction(REACTIONS, 0),
      regler('defense', 'armeDeParade', 'Parer avec', [['Rapière', null, { presse: true }], ['Bouclier (2nde)', 'objet-2']]),
      regler('defense', 'riposte', 'Riposte', [['Oui', true, { presse: true }], ['Non', false]]),
    ]),
    avant('defense-sociale', 'Intimidation', 38, [reaction([...REACTIONS, ['Intimidation', 'substituee:intimidation', { detail: '≤ 38' }]], 2)], [puce('sociale', 'À la place de Corps à corps', 'Orc a peur de Berta')]),
    {
      nom: 'jet-de-defense', gabarit: 'fenetreDeCombat', cour: { etat: 'jet-de-defense' }, combattants: COMBATTANTS,
      kit: 'fenetreDeCombat',
      zones: zonesDeLaFenetre({
        ...TOUR_DE_L_ORC([DIT.tir, 'Orc s’avance vers Ilyanwe la Voilée.', 'Orc attaque Ilyanwe la Voilée.']),
        'fenetre.titre': [ligne('titre', 'Défense')],
        'fenetre.corps': [
          ligne('arme', 'Hache'), ligne('cible', 'Cible : Ilyanwe la Voilée'),
          jetTombe('defense/jet', 'ilyanwe', 'Corps à corps (Armes d’hast)', 38, [60, 1], '−3', false, { reserves: reservesDuJet(RESERVES.ilyanwe) }),
          COUP,
          consequence('localisation', 'Localisation', 'Bras droit', 'echec', 'action/viser'), consequence('objet', 'Objet', '−1', 'echec', null, 'Armure du bras droit entamée'),
          ligne('drNet', 'DR net −4'), ligne('issue', 'Orc touche Ilyanwe la Voilée au bras droit.'),
        ],
        'fenetre.gestes': boutonsDuJet(apresLeDe(RESERVES.ilyanwe, { echec: true }), 'defense'),
      }),
    },
  ],
} satisfies Ecran;
