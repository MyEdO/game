/**
 * L'issue d'un combat (#4411, #5742) : la victoire, le bilan de chaque membre et son butin (dépeçage : ZI 13
 * l.304-316), la défaite du dôme, puis le repli et l'anéantissement de la bataille (ADE II 08 l.175, l.223), chacun son
 * titre, ce qu'il laisse et sa sortie, sur la cour, en zones de l'hôte du gabarit `recit` du kit.
 */
import type { Ecran, IssueDuCombat } from './maquette.ts';

type Element = IssueDuCombat['zones']['recit.bilan'][number];
type Entite = IssueDuCombat['zones']['recit.titre'][number];
type Ligne = Extract<Element, { type: 'ligne' }>;
type Jeu = Extract<Element, { type: 'bouton' }>['jeu'];

const ligne = (id: string, texte: string, ton: Ligne['ton'] = 'neutre'): Ligne => ({ type: 'ligne', id, ton, texte, detail: null, touche: null });
const puce = (id: string, libelle: string, valeur: string): Element => ({ type: 'puce', id, ton: 'neutre', libelle, valeur, detail: null, jeu: null });
type Bouton = Extract<Element, { type: 'bouton' }>;
const bouton = (id: string, libelle: string, jeu: Jeu): Bouton => ({ type: 'bouton', id, libelle, jeu, presse: false, focus: false, detail: null, touche: null, refus: null });
const blessures = (courant: number, max: number): Element => ({ type: 'jauge', id: 'blessures', ton: 'neutre', libelle: 'Blessures', courant, max, texte: `${courant} / ${max}` });
const choisir = (...args: unknown[]): Jeu => ({ type: 'fenetreChoisir', args: ['victoire', ...args] });

/** L'issue `nom` : son `titre` au ton de l'issue, ce qu'elle laisse (`suite`), son bilan, l'action unique. */
const issue = (nom: string, titre: string, suite: string | null, action: string, bilan: Element[] = []): IssueDuCombat => ({
  nom, gabarit: 'recit', cour: { etat: nom }, action,
  zones: {
    'recit.titre': [{ type: 'entite', id: 'issue', ton: nom === 'fin-victoire' ? 'reussite' : 'echec', nom: titre, elements: suite ? [ligne('suite', suite)] : [] }],
    'recit.bilan': bilan,
  },
});

/** Un membre au bilan : son portrait s'il est encore là, sa mort, ses Blessures, ses séquelles. */
const membre = (id: string, nom: string, o: { portrait: boolean; mort?: true; blessures: [number, number]; sequelles?: string[] }): Entite => ({
  type: 'entite', id: `heros/${id}`, ton: o.mort ? 'echec' : 'neutre', nom,
  elements: [
    ...(o.portrait ? [{ type: 'portrait', id: 'portrait', combattant: id } as const] : []),
    ...(o.mort ? [ligne('mort', 'Mort', 'echec')] : []),
    blessures(...o.blessures),
    ...(o.sequelles ?? []).map((s, i) => ligne(`critique/${i}`, s, 'alerte')),
  ],
});

/** Un objet du butin, attribué d'un clic à l'un des héros qui peuvent le prendre. */
const objet = (id: string, nom: string): Element => ({
  type: 'choix', id: `objet/${id}`, ton: 'neutre', libelle: nom, focus: false, refus: null,
  valeurs: [bouton(`${id}/ilyanwe`, 'Ilyanwe', choisir('ligne', id, 'ilyanwe')), bouton(`${id}/berta`, 'Berta', choisir('ligne', id, 'berta'))],
});

export default {
  etats: [
    issue('fin-victoire', 'Victoire', null, 'Reprendre', [
      membre('ilyanwe', 'Ilyanwe la Voilée', { portrait: true, blessures: [9, 17], sequelles: ['Nez cassé'] }),
      membre('berta', 'Berta', { portrait: true, blessures: [12, 12] }),
      membre('kurt', 'Kurt', { portrait: false, mort: true, blessures: [0, 11] }),
      puce('experience', 'Expérience', '20 PX'),
      puce('argent', 'Argent', '14/6'),
      ligne('vaincu/orc', 'Orc ×1'),
      ligne('vaincu/gobelin', 'Tireur gobelin ×1'),
      ligne('vaincu/loup', 'Grand Loup ×1'),
      bouton('depecer/loup', 'Dépecer le Grand Loup', choisir('depecer', 'grand-loup')),
      objet('hache', 'Hache'), objet('arc', 'Arc'), objet('bouclier', 'Bouclier'),
    ]),
    issue('fin-defaite', 'Défaite', 'Le combat est perdu, la compagnie reprend pied sur les lieux.', 'Reprendre'),
    issue('fin-repli', 'Repoussés', 'Les héros sont soignés, la bataille continue.', 'Poursuivre la bataille'),
    issue('fin-aneantissement', 'Le groupe a péri', 'Aucun héros ne tient debout.', 'Retour au menu'),
  ],
} satisfies Ecran;
