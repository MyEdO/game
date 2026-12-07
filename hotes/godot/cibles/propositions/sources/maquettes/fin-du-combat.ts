/**
 * L'issue d'un combat (#4411, #5742) : la victoire et son butin (dépeçage : ZI 13 l.304-316), dans une petite troupe,
 * dans une compagnie de quinze et sans rien à prendre ; la défaite du dôme, le repli et l'anéantissement de la bataille
 * (ADE II 08 l.175, ADE II 08 l.223), puis le combat qui s'enlise, chacun son titre et sa sortie, sur la cour. Chaque
 * état porte les zones du récit (`ZonesDuRecit`, `src/hote/recit.ts`), que le kit monte (`GABARITS.recit`).
 */
import type { Bouton, Choix, Element, Entite, Jeu, Ligne, Ton } from '../../../../../../src/hote/elements.ts';
import type { ZonesDuRecit } from '../../../../../../src/hote/recit.ts';
import type { Ecran, IssueDuCombat } from './maquette.ts';

const ligne = (id: string, texte: string, ton: Ton = 'neutre'): Ligne => ({ type: 'ligne', id, ton, texte, detail: null, touche: null });
const bouton = (id: string, libelle: string, jeu: Jeu, { presse = false, focus = false, detail = null as string | null } = {}): Bouton =>
  ({ type: 'bouton', id, libelle, jeu, presse, focus, refus: null, detail, touche: null });
/** Le titre : l'issue au ton `ton`, sa suite, une ligne par part. */
const titre = (nom: string, ton: Ton, ...suite: string[]): Entite[] => [{ type: 'entite', id: 'issue', ton, nom, elements: suite.map((s, i) => ligne(`suite/${i}`, s)) }];
/** Le membre `nom` et ses pertes, une ligne chacune. */
const perte = (id: string, nom: string, ...pertes: string[]): Entite => ({ type: 'entite', id: `perte/${id}`, ton: 'echec', nom, elements: pertes.map((p, i) => ligne(`perte/${i}`, p, 'echec')) });
/** Le vaincu `nom` ×`nombre`, suivi de son dépeçage quand il s'offre. */
const vaincu = (i: number, nom: string, nombre: number, depecer?: string): Element[] => [
  ligne(`vaincu/${i}`, `${nom} ×${nombre}`),
  ...(depecer ? [bouton(`depecer/${depecer}`, 'Dépecer', { type: 'fenetreChoisir', args: ['victoire', 'depecer', depecer] })] : []),
];
/** Les membres qui peuvent prendre un objet, chacun sa charge. */
const COMPAGNIE = [{ id: 'ilyanwe', nom: 'Ilyanwe la Voilée', charge: 'Enc 4 / 6' }, { id: 'berta', nom: 'Berta', charge: 'Enc 5 / 8' }];
/** L'objet `nom` du butin, au rang `i`, et son destinataire `a` parmi la compagnie. */
const objet = (i: number, nom: string, a: string): Choix => ({
  type: 'choix', id: `ligne/${i}`, ton: 'neutre', libelle: nom, focus: false, refus: null,
  valeurs: COMPAGNIE.map((m) => bouton(`ligne/${i}/${m.id}`, m.nom, { type: 'fenetreChoisir', args: ['victoire', 'ligne', { ligne: i, pid: m.id }] }, { presse: m.id === a, detail: m.charge })),
});
const fermer = (cle: string, libelle: string): Bouton[] => [bouton('fermer', libelle, { type: 'fenetreFermer', args: [cle] }, { focus: true })];
const issue = (nom: string, zones: ZonesDuRecit): IssueDuCombat => ({ nom, gabarit: 'recit', cour: { etat: nom }, zones });
/** Une fin sans victoire : son titre et sa suite, rien dans la fenêtre du bas. */
const sansButin = (titres: Entite[], geste: Bouton[]): ZonesDuRecit => ({ 'recit.titre': titres, 'recit.pertes': [], 'recit.vaincus': [], 'recit.butin': [], 'recit.geste': geste });

export default {
  etats: [
    issue('fin-victoire', {
      'recit.titre': titre('Victoire', 'reussite', '20 PX pour chaque membre', '14/6 répartis entre les bourses'),
      'recit.pertes': [perte('ilyanwe', 'Ilyanwe la Voilée', 'Nez cassé'), perte('berta', 'Berta', 'Hors de combat')],
      'recit.vaincus': [...vaincu(0, 'Orc', 1), ...vaincu(1, 'Tireur gobelin', 1), ...vaincu(2, 'Grand Loup', 1, 'grand-loup')],
      'recit.butin': [objet(0, 'Hache', 'berta'), objet(1, 'Arc', 'ilyanwe'), objet(2, 'Bouclier', 'berta')],
      'recit.geste': fermer('victoire', 'Reprendre'),
    }),
    issue('fin-victoire-compagnie', {
      'recit.titre': titre('Victoire', 'reussite', '20 PX pour 11 membres', '15 PX pour 2 membres', '2/4 répartis entre les bourses'),
      'recit.pertes': [
        perte('kurt', 'Kurt', 'Mort'), perte('ilyanwe', 'Ilyanwe la Voilée', 'Nez cassé', 'Main amputée'), perte('berta', 'Berta', 'Hors de combat'),
        perte('lotte', 'Lotte', 'Œil crevé'), perte('johann', 'Johann', 'S’est rendu'), perte('wendel', 'Wendel', 'Mort'),
      ],
      'recit.vaincus': [...vaincu(0, 'Orc', 6), ...vaincu(1, 'Tireur gobelin', 4), ...vaincu(2, 'Grand Loup', 2, 'grand-loup')],
      'recit.butin': [
        objet(0, 'Hache', 'berta'), objet(1, 'Arc', 'ilyanwe'), objet(2, 'Bouclier', 'berta'),
        objet(3, 'Dague', 'ilyanwe'), objet(4, 'Casque', 'berta'), objet(5, 'Lance', 'berta'),
      ],
      'recit.geste': fermer('victoire', 'Reprendre'),
    }),
    issue('fin-victoire-sans-butin', {
      'recit.titre': titre('Victoire', 'reussite', '20 PX pour chaque membre'),
      'recit.pertes': [],
      'recit.vaincus': [...vaincu(0, 'Orc', 1), ...vaincu(1, 'Tireur gobelin', 1)],
      'recit.butin': [],
      'recit.geste': fermer('victoire', 'Reprendre'),
    }),
    issue('fin-defaite', sansButin(titre('Défaite', 'echec', 'Le combat est perdu, la compagnie reprend pied sur les lieux.'), fermer('defaite', 'Reprendre'))),
    issue('fin-repli', sansButin(titre('Repoussés', 'echec', 'Les héros sont soignés, la bataille continue.'), fermer('repli', 'Poursuivre la bataille'))),
    issue('fin-aneantissement', sansButin(titre('Le groupe a péri', 'echec', 'Aucun héros ne tient debout.'), fermer('aneantissement', 'Retour au menu'))),
    issue('fin-impasse', sansButin(titre('Le combat s’enlise', 'neutre'), [bouton('fermer', 'Reprendre', { finDuCombat: true }, { focus: true })])),
  ],
} satisfies Ecran;
