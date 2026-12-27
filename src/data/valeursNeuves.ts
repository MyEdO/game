import { EMPTY_FLOW } from '../engine/flowCore';
import type { CustomStatblock } from '../engine/statblock';
import { catalogueDuProcessus } from './catalogueDuProcessus';
import type { Catalogue } from './schemas/catalogue/catalogue';
import { emptyStatblock as emptyStatblockSousCatalogue, recastSousCatalogue } from './schemas/catalogue/valeursNeuves';
import type { FlowDeScene } from './schemas/defs-scenes/effets';
import type { Condition } from './schemas/grammaire/mecanique/conditions';

export { CONDITION_TOUJOURS, ficheDeHerosDuPretire, recastSousCatalogue } from './schemas/catalogue/valeursNeuves';

/** La conversion historique attend une semence lorsque la condition exige une faction, une sorte d'établissement ou une croissance. */
export function recast(cond: Condition, kind: Condition['kind']): Condition {
  const neuve = recastSousCatalogue(cond, kind, catalogueDuProcessus());
  if (!neuve) throw new Error(`Condition « ${kind} » : le catalogue ne fournit aucune semence (faction, sorte d’établissement ou croissance).`);
  return neuve;
}

/** Statbloc personnalisé de l’atelier sous le catalogue du processus par défaut. */
export function emptyStatblock(label: string | undefined = undefined, cat: Catalogue = catalogueDuProcessus()): CustomStatblock {
  return emptyStatblockSousCatalogue(label, cat);
}

/** Ce qu'un Test NEUF éprouve, à compléter. */
export const testANommer = () => ({ skill: { id: '' }, difficulty: 'intermediaire' as const });

/** Nœud `test` NEUF : la compétence est la seule saisie laissée à l'auteur (sentinelle vide). Un nœud de
 *  document de scène, donc une instance de tout Flow de feuille `Effect`. */
export const noeudTestNeuf = (): Extract<FlowDeScene, { kind: 'test' }> => ({ kind: 'test', test: testANommer(), reussite: EMPTY_FLOW, echec: EMPTY_FLOW });

/** Bloc NEUF du menu « + Bloc » d'un Flow : condition, test de compétence ou choix du joueur. */
export function blocNeuf(kind: Exclude<FlowDeScene['kind'], 'sequence' | 'effet' | 'repartition'>): FlowDeScene {
  switch (kind) {
    case 'si': return { kind: 'si', condition: { kind: 'flag', expr: '' }, alors: EMPTY_FLOW };
    case 'test': return noeudTestNeuf();
    case 'choix': return { kind: 'choix', invite: '', options: [{ id: 'oui', label: 'Oui', flow: EMPTY_FLOW }, { id: 'non', label: 'Non' }] };
  }
}
