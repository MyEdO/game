/**
 * Ce que Grisefosse pose sur le gabarit d'écran du kit (`hotes/kit/ecran`) : ses rectangles propres, le carton à
 * vignette de salle, le socle de la compagnie (ses héros triés, leur visée), et la taille de l'interface.
 */
import { stockageWeb } from '../../../../src/hote/stockageWeb';
import * as J from '../jeu';
import type { Visee } from '../noyau';
import { vignetteDeSalle, type Vignette } from '../vignettes';
import { CADRES, cadreA, ecran as gabarit, fondDeCarton, type FondDeCarton, type Rect } from '../../../../hotes/kit/ecran';
import { carteDeHeros, icone } from './pieces';

/** Les rectangles propres à l'hôte, faute de rôle dans les maquettes : un bâtiment s'ouvre sur toute la largeur
 *  au-dessus du socle, à la manière de Darkest Dungeon, sans rien cacher qu'on doive voir en même temps ; étiré
 *  (`data-etire`), il descend jusqu'au socle. Au hameau, la chronique et les réglages montent au coin haut-droit
 *  (place du système des maquettes), le coin bas-droit étant à l'action de partir ; le carnet (bourse, maîtres vaincus, dernière
 *  ligne de la chronique) pend sous le cartouche, à sa largeur. */
export const CADRES_DE_L_HOTE = {
  batiment: [24, 20, 1232, 524], 'coins-du-hameau': [1150, 18, 108, 52], 'carnet-du-hameau': [30, 124, 360, 112],
} satisfies Record<string, Rect>;

/** Un carton : récit, confirmation, sa vignette de salle rendue au fond du kit (`fondDeCarton`). Il s'ouvre au-dessus
 *  du socle, qui reste ; la scène du lieu ne garde que son cartouche. */
export interface Carton extends Omit<FondDeCarton, 'vignette'> { ruban: string; vignette: Vignette }
export function carton(o: Carton): string {
  return cadreA(CADRES.carton, fondDeCarton({ ...o, vignette: vignetteDeSalle(o.vignette) }), { ruban: o.ruban, classe: 'carton' });
}

/** Le socle : la compagnie en cartes, seul endroit où l'on choisit un héros ; `geste` dit ce qu'un clic fait,
 *  `choisi` l'état de chacune, `refus` pourquoi une carte est fermée à ce geste, `progresse` si le héros peut acheter
 *  un avancement ; `consigne` : l'écran attend qu'on y choisisse, et le dit sur le ruban du socle ; `visee` : ce que le
 *  héros viserait au Test du geste, dont les meilleures chances se marquent ; `voies` : le seul héros de `heros` choisit
 *  la voie du Test, une carte par voie à sa visée, la plus forte présélectionnée. LDB 12 l.195 */
export interface Socle { heros: J.Heros[]; geste: string; choisi: (h: J.Heros) => boolean; refus?: (h: J.Heros) => string | null; progresse?: (h: J.Heros) => boolean; consigne?: string; visee?: (h: J.Heros) => Visee | undefined; voies?: (Visee | undefined)[] }

/** `classe` : `lieu` est la scène même du hameau ou de
 *  l'expédition, posée sur leur décor, sans croix. `vide` : ce que dit le socle sans personne. */
export function ecran(o: { nom: string; classe?: 'lieu'; cadres: string; socle: Socle; vide?: string }): string {
  // Les héros disponibles d'abord ; puis les hors de combat ; puis ceux qui séjournent à un bâtiment.
  const rang = (h: J.Heros) => (h.sejour ? 2 : J.valide(h) ? 0 : 1);
  const { voies } = o.socle;
  const offertes = voies
    ? voies.map((visee, i) => ({ h: o.socle.heros[0], visee, cle: String(i) }))
    : [...o.socle.heros].sort((a, b) => rang(a) - rang(b)).map((h) => ({ h, visee: o.socle.visee?.(h), cle: undefined }));
  const meilleures = Math.max(0, ...offertes.map(({ visee }) => visee?.chances ?? 0));
  const preselection = offertes.findIndex(({ visee }) => visee?.chances === meilleures);
  const cartes = offertes.map(({ h, visee, cle }, i) => carteDeHeros(h, voies ? i === preselection : o.socle.choisi(h), o.socle.geste, {
    refus: o.socle.refus?.(h), progresse: o.socle.progresse?.(h), visee, meilleur: !!meilleures && visee?.chances === meilleures, cle,
  }));
  return gabarit({ nom: o.nom, classe: o.classe, cadres: o.cadres, socle: { cartes, consigne: o.socle.consigne, vide: o.vide }, fermer: icone('interface/fermer') });
}

/** La taille de l'interface, réglage du joueur : la hauteur de vue, en pixels logiques, que l'écran montre (les
 *  maquettes visent 720). Gardée hors de la sauvegarde, que Recommencer n'efface pas. */
export const TAILLES = { petite: 960, moyenne: 840, grande: 720 } as const;
export type Taille = keyof typeof TAILLES;
const CLE_DE_TAILLE = 'grisefosse-taille';
let taille: Taille = (() => {
  try {
    const t = stockageWeb('localStorage')?.getItem(CLE_DE_TAILLE);
    return t && t in TAILLES ? (t as Taille) : 'moyenne';
  } catch { return 'moyenne'; }
})();
export const tailleChoisie = (): Taille => taille;
export function choisirLaTaille(t: Taille): void {
  taille = t;
  try { stockageWeb('localStorage')?.setItem(CLE_DE_TAILLE, t); } catch { /* stockage refusé : le réglage ne survit pas au rechargement */ }
}

/** La hauteur de vue de la taille choisie, que le gabarit du kit pose à l'écran (`ajusterLaScene`). */
export const hauteurDeVue = (): number => TAILLES[taille];
