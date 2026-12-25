/** Les données du hameau et de la route, leurs décors et leur socle. MyEdO/game#5236, #6789 */
import { dessinDeLIcone } from '../../src/hote/icones';
import { voyageEnVue, type FondDuVoyage } from '../../src/hote/voyage';
import { monterLeGabarit } from '../kit/gabarits';
import type { DessinsDuVoyage, Enseigne, VuesDuVoyage } from '../kit/voyage';
import type { EcranDAventure } from './ecranDAventure';
import { fondDeGroupe } from './fondDeGroupe';
import { ANCRES, HAUTEUR, LARGEUR, sceneDuHameau } from './panoramaDuHameau';
import { attributsDAventure } from './piecesDAventure';

export type { ActionDuSac } from '../kit/voyage';

/** Les voyageurs à deux de front, dans le repère du terrain de destination. */
export function fondDuVoyage(fond: FondDuVoyage): string {
  const { terrain, voyageurs } = voyageEnVue(fond);
  return fondDeGroupe(terrain, voyageurs.map((h, i) => ({ ...h, x: 2 + (i % 2) * 2, y: i })));
}

type Etablissement = keyof typeof ANCRES;
interface Hameau {
  nom: string;
  niveaux: Record<Etablissement, number>;
  enseignes: readonly (Omit<Enseigne, 'x' | 'y'> & { id: Etablissement })[];
  victoire?: string;
}

function panorama({ nom, niveaux, enseignes, victoire }: Hameau) {
  const ruines = new Set(enseignes.filter((e) => e.ruine).map((e) => e.id));
  return {
    dessin: sceneDuHameau(nom, niveaux, (id) => ruines.has(id)), largeur: LARGEUR, hauteur: HAUTEUR, victoire,
    enseignes: enseignes.map((e) => {
      const [x, y] = ANCRES[e.id];
      return { ...e, x, y };
    }),
  };
}

type Lieu<M, V> = Pick<EcranDAventure<M, V>, 'nom' | 'socle' | 'vide'> & {
  sous: string;
  fiche: string;
  carte: string;
  service: { cadre: string } | null;
} & (
  | { type: 'hameau'; panorama: Hameau; carnet?: () => NonNullable<VuesDuVoyage['hameau']['carnet']> }
  | { type: 'voyage'; fond: FondDuVoyage; carnet: () => NonNullable<VuesDuVoyage['voyage']['carnet']> }
);

/** Une fiche remplace la scène. Un carton garde le titre et le socle, un service fournit son propre panneau.
 *  Le carnet ne se construit que si le lieu est découvert ; le hameau d'avant la partie n'en a pas. MyEdO/game#5236 */
export function lieuDAventure<M, V>(ecran: (vue: EcranDAventure<M, V>) => string, o: Lieu<M, V>): string {
  const dessins: DessinsDuVoyage = {
    icone: dessinDeLIcone, geste: attributsDAventure,
    scene: (cadres) => ecran({ nom: o.nom, classe: 'lieu', vide: o.vide, socle: o.socle, cadres }),
  };
  const vue = { nom: o.nom, sous: o.sous, fiche: o.fiche, carte: o.carte, service: o.service?.cadre };
  const couvert = o.fiche || o.carte || o.service;
  return o.type === 'hameau'
    ? monterLeGabarit('hameau', { ...vue, panorama: panorama(o.panorama), carnet: couvert ? undefined : o.carnet?.() }, dessins)
    : monterLeGabarit('voyage', { ...vue, fond: fondDuVoyage(o.fond), carnet: couvert ? undefined : o.carnet() }, dessins);
}
