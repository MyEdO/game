/**
 * L'achat d'une cargaison joué comme un hôte le joue (`cargaison.ts`) : l'offre, le porteur et l'Enc se composent, puis
 * l'achat se conclut, par les choix du marché ; le premier choix refusé se dit et arrête l'achat.
 */
import type { Jeu } from './etat';
import { refusDuChoix } from './choixDeFenetre';
import type { FenetreDuMarche } from './cargaison';
import type { ArgumentsDuChoix } from './choixDesFenetres';
import type { CascadeStep } from './pendings';
import { evaluateTest } from '../engine/tests';
import { garanti } from '../lib/garanti';
import { jetsEnVue, type ConsequenceEnVue } from './jetsEnVue';
import { lesDesA } from './battleRng.testkit';

/** Achète `enc` de l'offre `offre` sur le porteur `porteur` au marché `fenetre`, chaque choix joué par `jouer` (défaut :
 *  le verbe du noyau) ; rend le refus qui l'a arrêté, `null` s'il s'est conclu. */
export function acheterAuMarche(
  get: () => Jeu, fenetre: FenetreDuMarche, porteur: string, offre: string, enc: number,
  jouer: (args: ArgumentsDuChoix) => void = (args) => get().fenetreChoisir(...args),
): string | null {
  const choix: ArgumentsDuChoix[] = [[fenetre, 'offre', offre], [fenetre, 'porteur', porteur], [fenetre, 'encombrement', enc], [fenetre, 'acheter', true]];
  for (const args of choix) {
    const refus = refusDuChoix(get(), args[0], args[1], args[2]);
    jouer(args);
    if (refus) return refus;
  }
  return null;
}

/** L'étape courante de la cascade. */
export const etapeCourante = (get: () => Jeu): CascadeStep => {
  const p = garanti(get().pendingCascade, 'cascade', 'cascade ouverte');
  return garanti(p.participants[p.cursor], p.cursor, 'étape courante');
};

/** Joue la recherche d'acheteur courante, son dé de monde posé à 1 (l'acheteur est trouvé), puis ouvre le Marchandage
 *  de vente qu'elle enchaîne, les dés du marchand tombant à `d10` et `d100` (`lesDesA`) ; `reprendre` rejoue ce que
 *  l'enchaînement a différé. */
export function ouvrirLeMarchandageDeVente(get: () => Jeu, reprendre: () => void, d10: number, d100: number): CascadeStep {
  const id = etapeCourante(get).id;
  get().jetLancer('cascade', id);
  get().jetImposerLeResultat('cascade', 1, id);
  lesDesA(d10, d100, () => { get().jetValider('cascade'); reprendre(); });
  return etapeCourante(get);
}

/** Pose le d100 `d100` du marchandeur sur l'étape de Marchandage courante, par le geste « Dés fixés », sans la valider :
 *  la fenêtre publie alors ce que sa validation appliquera. Rend l'étape jetée. */
export function poserLeDeDuMarchandeur(get: () => Jeu, d100: number): CascadeStep {
  const id = etapeCourante(get).id;
  get().jetLancer('cascade', id);
  get().jetImposerLeResultat('cascade', d100, id);
  return etapeCourante(get);
}

/** Le d100 du marchandeur dont le DR, `dr.groupe` compris, dépasse de `ecart` celui du jet figé du marchand de l'étape
 *  `etape`, relu nu et `dr.marchand` compris ; à l'écart `0`, le départage se fait sur les Compétences nues. LDB 12
 *  l.160 */
export function deDuMarchandeur(etape: CascadeStep, ecart = 0, dr: { marchand?: number; groupe?: number } = {}): number {
  const { aT } = garanti(etape.meta?.opposed, etape.id, 'opposition figée');
  const cible = garanti(etape.target, etape.id, 'cible du marchandeur');
  const marchand = evaluateTest(aT.roll, aT.target).sl + (dr.marchand ?? 0);
  const de = Array.from({ length: 100 }, (_, i) => i + 1).find((d) => evaluateTest(d, cible).sl + (dr.groupe ?? 0) - marchand === ecart);
  return garanti(de, etape.id, `dé du marchandeur à ${ecart} DR du marchand`);
}

/** Les faits de prix que publient les jets en vue. */
export const prixEnVue = (get: () => Jeu): ConsequenceEnVue[] =>
  jetsEnVue(get()).flatMap((j) => j.lignes.flatMap((l) => l.consequences ?? [])).filter((c) => c.genre === 'prix');
