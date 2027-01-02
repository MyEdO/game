/** LES JEUX DES PROJETS : ce que chacun déclare à l'ouverture de sa partie, chargé à la demande. MyEdO/game#7765, MyEdO/game#8123 */
import type { JeuOuvert } from '../../src/hote/partie';
import type { Livre } from '../../src/data/schemas/catalogue/composition';

/** Chaque jeu, par le nom de son dossier sous `projets/`. */
export const JEUX_DES_PROJETS: Readonly<Record<string, () => Promise<JeuOuvert<Livre>>>> = {
  lustrie: async () => (await import('../../projets/lustrie/skeggi')).contenu,
  ubersreik: async () => (await import('../../projets/ubersreik/contenu')).contenu,
  chroniques: async () => (await import('../../projets/chroniques/contenu')).contenu,
  malepierre: async () => (await import('../../projets/malepierre/partie')).JEU,
  'jeu-de-role': async () => (await import('../../projets/jeu-de-role/contenu')).contenu,
  roguelite: async () => (await import('../../projets/roguelite/src/noyau/partie')).JEU_DU_ROGUELITE,
};
