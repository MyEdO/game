/** Les DR que l'échange de coups ajoute au jet de chaque camp, posés sur sa ligne et repris d'elle. LDB 12 l.119-121, l.160 ; CRB 024 l.58-63 */
import type { LigneDeDR } from './types';
import { bumpSL, cibleMesuree, hydrateTR, sansCibleMesuree, sommeDesDRComptes, type CibleMesuree, type TestResult } from './tests';
import { getTestPolicy } from './testPolicy';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { RollBreakdown } from './modeDeCombat';

/** Un jet et la ligne qui le décrit. */
type JetEtLigne = [TestResult, RollBreakdown];

/** `ligne` au jet `jet` : sa cible, son verdict et son DR. */
const auJet = (ligne: RollBreakdown, jet: CibleMesuree & Pick<TestResult, 'success' | 'sl'>): RollBreakdown =>
  ({ ...sansCibleMesuree(ligne), ...cibleMesuree(jet), success: jet.success, sl: jet.sl });

/** Le jet `t` et sa ligne `ligne`, les `lignes` de DR de l'échange comptées en plus. */
export function avecLesDR(t: TestResult, ligne: RollBreakdown, lignes: readonly LigneDeDR[], cat: Catalogue): JetEtLigne {
  const modsDR = [...(ligne.modsDR ?? []), ...lignes.map((l): LigneDeDR => ({ ...l, echange: true }))];
  const jet = bumpSL(t, sommeDesDRComptes(t, modsDR), getTestPolicy(cat), cat);
  return [jet, { ...auJet(ligne, jet), ...(modsDR.length ? { modsDR } : {}) }];
}

/** Les lignes de DR de `d` que son échange n'a pas ajoutées (`LigneDeDR.echange`). */
export const horsDeLEchange = (d: Pick<RollBreakdown, 'modsDR'>): Pick<RollBreakdown, 'modsDR'> => {
  const modsDR = d.modsDR?.filter((l) => !l.echange);
  return modsDR?.length ? { modsDR } : {};
};

/** L'inverse d'`avecLesDR` : `ligne` telle que son jet l'a laissée, avant l'échange. */
export function sansLesDR({ modsDR, ...nue }: RollBreakdown, cat: Catalogue): RollBreakdown {
  const jet = bumpSL(nue, -sommeDesDRComptes(nue, modsDR?.filter((l) => l.echange)), getTestPolicy(cat), cat);
  return { ...auJet(nue, jet), ...horsDeLEchange({ modsDR }) };
}

/** Le jet de la ligne `d` sans les lignes que l'échange doit à celui qu'il vise, pour le comparer à un autre. LDB 21 l.27, l.41 ; EW 19 l.66 */
export const jetSansSaCible = (d: RollBreakdown, cat: Catalogue): TestResult =>
  bumpSL(hydrateTR(d, cat), -sommeDesDRComptes(d, d.modsDR?.filter((l) => l.echange && l.ref?.category === 'psychologies')), getTestPolicy(cat), cat);

/** Son porteur a-t-il choisi le résultat du jet `t` (`forcedTR`) ? LDB 17 l.68 ; CRB 025 l.32 */
const resultatChoisi = (t: TestResult): boolean => !!t.forcee && !t.echecImpose && !t.sansDe;

/** Les jets `a` et `b` d'un Test opposé, celui d'un seul camp qui a choisi son résultat porté à l'emporter d'au moins DR +1.
 *  LDB 17 l.68 ; #1000 */
export function emporterLeResultatChoisi(a: JetEtLigne, b: JetEtLigne, cat: Catalogue): [JetEtLigne, JetEtLigne] {
  const contre = ([t, ligne]: JetEtLigne, adverse: number): JetEtLigne => {
    if (t.sl > adverse) return [t, ligne];
    const jet = bumpSL(t, adverse + 1 - t.sl, getTestPolicy(cat), cat);
    return [jet, auJet(ligne, jet)];
  };
  const [aChoisi, bChoisi] = [resultatChoisi(a[0]), resultatChoisi(b[0])];
  if (aChoisi === bChoisi) return [a, b];
  return aChoisi ? [contre(a, b[0].sl), b] : [a, contre(b, a[0].sl)];
}
