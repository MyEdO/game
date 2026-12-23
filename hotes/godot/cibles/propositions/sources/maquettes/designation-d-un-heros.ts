/**
 * La désignation d'un héros (#4411) : sur la route d'Altdorf, l'invite de la donnée posée sur le corps du voyageur, une
 * carte par héros dans la fenêtre du bas (EDO 02 l.89-91) ; aucune sortie tant qu'un héros n'est pas désigné
 * (`../../exploration-et-recit.md`, section `designation-d-un-heros`).
 */
import { groupe } from './compagnie.ts';
import { choixSansDe, valeurDuChoix, valider } from './dome.ts';
import { entite, journalDuLieu, ligne } from './elements.ts';
import { scene } from './exploration.ts';
import type { Ecran } from './maquette.ts';

/** La route d'Altdorf, de nuit, et son journal. */
export const LA_ROUTE = { ...entite('scene', 'La route d’Altdorf', [ligne('sous', 'Dans la forêt · la nuit')]), icone: 'scenario/voyage' };
export const nuitSurLaRoute = (...phrases: string[]) => journalDuLieu('La nuit, sur la route d’Altdorf', phrases);
/** Le corps du voyageur, que le groupe trouve sur la route. */
export const LE_CORPS = 'Le corps du voyageur';

export default {
  etats: [scene('designation-d-un-heros', { lieu: 'grand-route' }, {
    'exploration.lieu': [LA_ROUTE], 'journal.lignes': nuitSurLaRoute('Mira retourne le corps du voyageur.'),
    'fenetre.titre': [ligne('titre', 'Désigner un héros')],
    'fenetre.corps': [entite('invite/corps', LE_CORPS, [ligne('texte', 'En retournant le cadavre, vous découvrez avec stupeur qu’il est le sosie de l’un d’entre vous. Lequel ?')])],
    'fenetre.reglages': [choixSansDe('designationDUnHeros', 'heros', '', groupe().map((h) => valeurDuChoix('designationDUnHeros', 'heros', h.id, h.nom, [h.carriere], { qui: h.id, presse: h.id === 'aldric' })))],
    'fenetre.gestes': [valider('designationDUnHeros', 'Désigner')],
  })],
} satisfies Ecran;
