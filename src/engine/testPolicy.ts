/**
 * Politique de résolution d'un Test d100 (LDB 12 ; CRB 024) : la politique du cœur de la partie (`POLITIQUES_DU_COEUR`),
 * ses bandes réglées par les règles optionnelles du LDB quand le cœur ne les fixe pas.
 *
 * `evaluateTest`, `rollTest` et `maxForcedRoll` (tests.ts) LISENT cette policy : c'est le SEUL
 * endroit qui décide comment une réussite, un DR et les bandes automatiques sont calculés. Changer
 * une règle de Test (panneau in-game ou défaut du registre) suffit ; aucun autre fichier ne bouge.
 *
 * - bandsMode : 'normal' = RAW (01..autoSuccessMax réussite auto, autoFailMin..00 échec auto,
 *   LDB 12 l.28) ; 'inverted' = règle maison (les deux bandes échangées) ; 'off' = aucune bande.
 * - slMode : 'standard' = DR par différence de dizaines ; 'fast' = sur une réussite, DR = dizaines
 *   du jet (« Calculer Rapidement un DR », LDB 12 l.102).
 */
import { coeurDeLaPartie, regle, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { memoParIdentite } from '../lib/memoParIdentite';
import type { ValeurDeRegle } from '../data/schemas/_ids.generated';
import { catalogueBranche, rule, type RegleOptionnelleId } from './policy';
import { POLITIQUES_DU_COEUR, type PolitiqueDuCoeur } from './politiqueDuCoeur';

/** La politique d'un Test résolue sous un catalogue : celle de son cœur, bandes réglées. */
export type TestPolicy = Omit<PolitiqueDuCoeur, 'bandes' | 'etendu'> & NonNullable<PolitiqueDuCoeur['bandes']> & {
  /** `rupture` : ce que garde un Test étendu rompu, `perdu` rien, `acquis` son total d'avant. CRB 076 l.113 */
  readonly etendu: PolitiqueDuCoeur['etendu'] & { readonly rupture: ValeurDeRegle['test-etendu-rupture'] };
};

/** Politique effective d'un Test sous le catalogue reçu. LDB 12 l.28, l.77, l.102, l.170-185. */
export const getTestPolicy = (cat?: Catalogue): TestPolicy => (cat ? politiqueDuCatalogue(cat) : resoudreLaPolitique());

const politiqueDuCatalogue = memoParIdentite((cat: Catalogue) => resoudreLaPolitique(cat));

function resoudreLaPolitique(cat?: Catalogue): TestPolicy {
  const lire = <I extends RegleOptionnelleId>(id: I) => cat ? regle(id, cat) : rule(id);
  const { bandes, ...reste } = POLITIQUES_DU_COEUR[coeurDeLaPartie(cat ?? catalogueBranche())];
  const politique = { ...reste, etendu: { ...reste.etendu, rupture: reste.etendu.sousZero === 'echoue' ? lire('test-etendu-rupture') : 'perdu' as const } };
  if (bandes) return { ...politique, ...bandes };
  // Largeur des bandes auto réglable (LDB 12 l.32) : 01..N réussite, (101−N)..00 échec. Défaut 5 → 01-05 / 96-00.
  const bandWidth = lire('test-largeur-bandes-auto');
  return {
    ...politique,
    etendu: { ...politique.etendu, drMinimum: politique.etendu.drMinimum || lire('test-etendu-dr-minimum') },
    autoSuccessMax: bandWidth,
    autoFailMin: 101 - bandWidth,
    bandsMode: lire('test-bandes-auto'),
    slMode: lire('test-dr-rapide') ? 'fast' : 'standard',
    targetMin: 1,
    // « Tests >100 % » (LDB 12 l.77) : on lève le plafond → tens(valeur) donne +1 DR par 10 % au-delà de 100.
    targetMax: lire('test-plus-de-100') ? 999 : 99,
  };
}
