/** Les écrans d'aventure au socle commun. MyEdO/game#5236 */
import { dessinDeLIcone } from '../../src/hote/icones';
import { stockageWeb } from '../../src/hote/stockageWeb';
import { CADRES, cadreA, ecran, fondDeCarton, type FondDeCarton } from '../kit/ecran';

export interface CartonDAventure<V> extends Omit<FondDeCarton, 'vignette'> { ruban: string; vignette: V }
export function cartonDAventure<V>(o: CartonDAventure<V>, dessiner: (vignette: V) => string): string {
  const contenu = fondDeCarton({ ...o, vignette: dessiner(o.vignette) });
  return cadreA(CADRES.carton, contenu, { ruban: o.ruban, classe: 'carton' });
}

export interface SocleDAventure<M, V> {
  heros: M[];
  geste: string;
  choisi: (m: M) => boolean;
  refus?: (m: M) => string | null;
  progresse?: (m: M) => boolean;
  consigne?: string;
  visee?: (m: M) => V | undefined;
  voies?: (V | undefined)[];
}

export interface EcranDAventure<M, V> {
  nom: string;
  classe?: 'lieu';
  cadres: string;
  socle: SocleDAventure<M, V>;
  vide?: string;
}

interface Presentation<M, V> {
  priorite: (m: M) => number;
  carte: (m: M, choisi: boolean, geste: string, etat: {
    refus?: string | null; progresse?: boolean; visee?: V; meilleur: boolean; cle?: string;
  }) => string;
}

/** Un socle ordonné par la disponibilité des membres, ou une carte par voie du même membre.
 *  Les ex æquo portent tous la marque, seule la première voie de tête est présélectionnée. */
export function ecranDAventure<M, V extends { chances: number }>(o: EcranDAventure<M, V>, p: Presentation<M, V>): string {
  const { socle } = o;
  const { voies, heros } = socle;
  const offres = voies
    ? voies.map((visee, i) => ({ membre: heros[0], visee, cle: String(i) }))
    : [...heros].sort((a, b) => p.priorite(a) - p.priorite(b)).map((membre) => ({ membre, visee: socle.visee?.(membre), cle: undefined }));
  const meilleures = Math.max(0, ...offres.map(({ visee }) => visee?.chances ?? 0));
  const preselection = offres.findIndex(({ visee }) => visee?.chances === meilleures);
  const cartes = offres.map(({ membre, visee, cle }, i) => p.carte(membre, voies ? i === preselection : socle.choisi(membre), socle.geste, {
    refus: socle.refus?.(membre), progresse: socle.progresse?.(membre), visee, meilleur: !!meilleures && visee?.chances === meilleures, cle,
  }));
  return ecran({
    nom: o.nom, classe: o.classe, cadres: o.cadres, socle: { cartes, consigne: socle.consigne, vide: o.vide },
    fermer: o.classe === 'lieu' ? undefined : dessinDeLIcone('interface/fermer'),
  });
}

/** La hauteur logique de la scène, indépendante de la sauvegarde de la partie. */
export const HAUTEURS_DE_VUE = { petite: 960, moyenne: 840, grande: 720 } as const;
type Taille = keyof typeof HAUTEURS_DE_VUE;
export function reglageDeTaille(cle: string) {
  let taille: Taille = 'moyenne';
  try {
    const t = stockageWeb('localStorage')?.getItem(cle);
    if (t && Object.keys(HAUTEURS_DE_VUE).includes(t)) taille = t as Taille;
  } catch { /* Stockage refusé, la préférence reste celle de la session. */ }
  return {
    tailleChoisie: (): Taille => taille,
    choisirLaTaille(t: Taille) {
      taille = t;
      try { stockageWeb('localStorage')?.setItem(cle, t); } catch { /* Stockage refusé, le réglage ne survit pas au rechargement. */ }
    },
    hauteurDeVue: (): number => HAUTEURS_DE_VUE[taille],
  };
}
