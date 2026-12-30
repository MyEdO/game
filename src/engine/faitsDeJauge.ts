/** Ce qu'une jauge (`jauges.ts`) fait dire au journal quand elle se déplace, et l'op `jauge` jouée sur les jauges d'un porteur. PUR. */
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { totalSigne, type DiceSpec } from './dice';
import { garanti } from '../lib/garanti';
import { nombreLie } from './formule';
import { entreeDeFait, faitDeJauge, type FaitDeJauge } from './faits';
import {
  compterLeFacteur,
  etatDeLaJauge,
  facteurDeLaJauge,
  jaugeDuCatalogue,
  palierAtteint,
  palierSeDit,
  scoreLu,
  varier,
  type FacteurDeJauge,
  type Jauge,
  type JaugesPortees,
  type RecalculDeJauge,
} from './jauges';
import type { EntreeDuJournal, SourceDuFait } from './journal';
import type { Formula } from './ops/formules';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { RaisonSansObjet } from './ops/sansObjet';
import { campOf } from './relations';
import type { Combatant } from './types';

type VariationDeJauge = Extract<Extract<GameOp, { op: 'jauge'; delta: unknown }>['delta'], { sign: unknown }>;
type Porteur = Pick<Combatant, 'id' | 'kind' | 'label'>;

/** Le fait `jauge` d'une variation de `delta` qui mène `jauge` de `avant` à `score`, le palier atteint compris ; rien d'une
 *  variation nulle. */
export function faitDuDeplacement(porteur: Porteur, jauge: Jauge, delta: number, avant: number, score: number, detail: Pick<FaitDeJauge, 'facteur'> = {}, source?: SourceDuFait): EntreeDuJournal[] {
  if (!delta) return [];
  const palier = palierAtteint(jauge, avant, score);
  return [entreeDeFait(porteur, faitDeJauge(porteur, { id: jauge.id, nom: jauge.label }, delta, score, { ...detail, ...(palier && palierSeDit(jauge, palier) ? { bande: { id: palier.id, nom: palier.label } } : {}) }), source)];
}

/** Le détail du fait d'une variation que porte `facteur`. */
export const detailDuFacteur = ({ id, label }: FacteurDeJauge): Pick<FaitDeJauge, 'facteur'> => ({ facteur: { id, nom: label } });

/** Un fait `jauge` par facteur compté à l'ouverture du recalcul, le palier atteint sur le dernier quand aucun dé n'est dû. */
export const faitsDuRecalcul = (porteur: Porteur, { jauge, avant, comptes, dus }: RecalculDeJauge): EntreeDuJournal[] =>
  comptes.flatMap(({ facteur, delta, score }, i) => faitDuDeplacement(porteur, jauge, delta, dus.length || i < comptes.length - 1 ? score : avant, score, detailDuFacteur(facteur)));

/** Ce dont l'op `jauge` déplace un `score`, ses dés rendus par `lancer`. MDG 10 l.284 ; MDG 11 l.169 */
const variationDe = ({ sign, dice, moins = 0 }: VariationDeJauge, score: number, lancer: (de: DiceSpec) => number): number =>
  totalSigne({ sign: 1, dice }, lancer) * (sign === 'versZero' ? -Math.sign(score) : sign) - nombreLie(moins);

/** Joue l'op `o` sur les jauges `portees` du `porteur`, une jauge absente naissant à `now`, s'il est donné : les jauges d'après, ses lignes, ou
 *  pourquoi son facteur reste sans objet ; `lancer` rend le total de ses dés, `valeurDe` la valeur de sa Formule, `jusqua` est la minute où finit ce qu'elle tient. MDG 14 l.143 ; MDG 15 l.85 */
export function jouerLOpDeJauge(porteur: Porteur, portees: JaugesPortees | undefined, o: Extract<GameOp, { op: 'jauge' }>, { now, jusqua, lancer, valeurDe, source, cat }: { now?: number; jusqua?: number; lancer: (de: DiceSpec) => number; valeurDe: (f: Formula) => number; source?: SourceDuFait; cat: Catalogue }): { portees: JaugesPortees; entrees: EntreeDuJournal[]; sansObjet?: RaisonSansObjet } {
  const jauge = jaugeDuCatalogue(o.jauge.id, cat);
  const avant = etatDeLaJauge(portees, jauge, now);
  const avec = (etat: typeof avant): JaugesPortees => ({ ...portees, [jauge.id]: etat });
  if (!('facteur' in o) || o.facteur === undefined) {
    if ('score' in o && o.tenue) {
      const tenu = { ...avant, tenue: { score: o.score, jusqua: garanti(jusqua, jauge.id, 'durée d’une jauge tenue') } };
      return { portees: avec(tenu), entrees: faitDuDeplacement(porteur, jauge, o.score - scoreLu(avant), scoreLu(avant), o.score, {}, source) };
    }
    const apres = varier(avant, jauge, 'score' in o && o.score !== undefined ? o.score - avant.score 
      : typeof o.delta === 'object' && 'sign' in o.delta ? variationDe(o.delta, avant.score, lancer) : Math.round(valeurDe(o.delta)));
    return { portees: avec(apres.etat), entrees: faitDuDeplacement(porteur, jauge, apres.delta, avant.score, apres.etat.score, {}, source) };
  }
  const facteur = facteurDeLaJauge(jauge, o.facteur.id);
  const compte = compterLeFacteur(avant, jauge, facteur, lancer);
  if ('sansObjet' in compte) return { portees: avec(compte.etat), entrees: [], sansObjet: { op: 'jauge', jauge: jauge.id, facteur: facteur.id, cause: compte.sansObjet } };
  if ('note' in compte) return { portees: avec(compte.etat), entrees: [entreeDeFait(porteur, { genre: 'effet', cible: porteur.id, camp: campOf(porteur), op: o, valeur: 1 }, source)] };
  return { portees: avec(compte.etat), entrees: faitDuDeplacement(porteur, jauge, compte.delta, avant.score, compte.etat.score, detailDuFacteur(facteur), source) };
}
