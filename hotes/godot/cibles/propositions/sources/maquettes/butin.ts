/**
 * Le butin (#4411) : le corps du voyageur fouillé sur la route, l'argent réparti entre les bourses, une case par héros
 * pour chaque objet, son Encombrement en rouge quand il porte déjà tout ce qu'il peut (LDB 61 l.33) ; ce qui reste va à
 * un héros (`../../exploration-et-recit.md`, section `butin`).
 */
import type { Choix, Entite } from '../../../../../../src/hote/elements.ts';
import { LA_ROUTE, LE_CORPS, nuitSurLaRoute } from './designation-d-un-heros.ts';
import { fermer, valider } from './dome.ts';
import { bouton, choix, entite, jauge, ligne, portrait, puce } from './elements.ts';
import { scene } from './exploration.ts';
import type { Ecran } from './maquette.ts';

/** Les héros qui prennent, leur prénom, leur Encombrement sur ce qu'ils portent. */
const PRENEURS: [string, string, number, number][] = [['bjorn', 'Bjorn', 5, 8], ['mira', 'Mira', 4, 6], ['aldric', 'Aldric', 6, 6], ['greta', 'Greta', 7, 8]];
const charge = ([id, nom, enc, max]: typeof PRENEURS[number]): Entite => entite(`charge/${id}`, nom, [portrait(id), jauge('enc', 'Enc', enc, max)]);
/** L'objet `id` trouvé : une prise par héros, et celle qui le laisse. */
const objet = (id: string, nom: string, enc: number, icone: string): Choix => ({
  ...choix(`objet/${id}`, nom, [...PRENEURS, [null, 'Laisser'] as const].map(([qui, prenom]) => bouton(`${id}/${qui ?? 'laisser'}`, prenom, { type: 'butinDonner', args: [id, qui] }))), icone,
  page: entite(id, nom, [puce('enc', 'Enc', String(enc))]),
});

export default {
  etats: [scene('butin', { lieu: 'grand-route' }, {
    'exploration.lieu': [LA_ROUTE], 'journal.lignes': nuitSurLaRoute('Mira fouille le corps du voyageur.', 'Aldric prend la lettre cachetée.'),
    'fenetre.titre': [ligne('titre', 'Butin')],
    'fenetre.corps': [
      entite('fouille', LE_CORPS, [
        ligne('par', 'Fouillé par Mira'), ligne('texte', 'Un carreau d’arbalète dans le dos. Ses poches n’ont pas été vidées.'), puce('argent', '2 CO 10/–', null),
        ligne('reste', 'Ce qui reste à la fermeture va à Bjorn.'),
      ]),
      ...PRENEURS.map(charge),
    ],
    'fenetre.reglages': [objet('epee', 'Épée', 1, 'objet/arme'), objet('habit', 'Vêtements de bonne facture', 1, 'objet/cape')],
    'fenetre.gestes': [valider('butin', 'Emporter le reste'), fermer('butin', 'Évaluer')],
  })],
} satisfies Ecran;
