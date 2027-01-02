/** L’éditeur de carte au poste d’un hôte : sa campagne, ses boutons et ses choix. */
import { type Edition } from './auPoste.testkit';
import { campagneDuPaquet } from '../noyau/index';
import paquetDeTest from '../scenes/fixtures/paquet-de-test.json';
import { file } from '../data/schemas/defs-scenes/paquet-de-test';
import { contenu as contenuDuCommun } from '../scenes/fixtures/contenuDuCommun';
import type { Bouton, Choix, Formulaire, Ligne, Plan } from './elements';

/** Le bouton d'id `id` des zones de l'éditeur, posé seul ou parmi les valeurs d'un choix. */
export function boutonDe(e: Edition, id: string): Bouton {
  const b = Object.values(e.vue.zones).flat().flatMap((el: Ligne | Choix | Bouton | Formulaire | Plan) => (el.type === 'bouton' ? [el] : el.type === 'choix' || el.type === 'liste' ? el.valeurs : [])).find((v) => v.id === id);
  if (!b) throw new Error(`aucun bouton ${id}`);
  return b;
}

/** Les valeurs du choix d'id `id` des options de l'outil. */
export function valeursDe(e: Edition, id: string): Bouton[] {
  const c = e.vue.zones['editeur.options'].find((el) => el.id === id);
  if (c?.type !== 'choix' && c?.type !== 'liste') throw new Error(`aucun choix ${id}`);
  return c.valeurs;
}

/** Les valeurs du choix d'id `id` de l'inspecteur. */
export function valeursDeLInspecteur(e: Edition, id: string): Bouton[] {
  const c = e.vue.zones['editeur.inspecteur'].find((el) => el.id === id);
  if (c?.type !== 'choix' && c?.type !== 'liste') throw new Error(`aucun choix ${id}`);
  return c.valeurs;
}

/** Le paquet de test, sa scène de l'éditeur en tête : la scène qu'`editer { ouvrir }` édite d'abord (`ouvrirLEdition`). */
const deLEditeur = (sc: { id: string }) => sc.id === 'scene-de-l-editeur';
export const campagneDeLEditeur = campagneDuPaquet({ ...paquetDeTest, scenes: [...paquetDeTest.scenes.filter(deLEditeur), ...paquetDeTest.scenes.filter((sc) => !deLEditeur(sc))] }, file);
/** Le contenu du jeu de cette suite : la seule campagne de l'éditeur. */
export const contenuDeLEditeur = { ...contenuDuCommun, campagnes: [campagneDeLEditeur] };
export const CAMPAGNE = campagneDeLEditeur.id;
/** Le document que relit le dépôt où s'écrit le texte `texte` d'un enregistrement. */
export const reluDuDepot = (texte: string): unknown => JSON.parse(texte);
export const point = (x: number, y: number) => ({ case: { x, y }, f: { x, y } });
