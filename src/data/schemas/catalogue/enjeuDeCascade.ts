import type { CibleEnVue } from '../../../engine/ruleRefs';
import { effectRef, type EffectSource } from '../../../engine/types';
import type { IdsParEspace } from '../_ids.generated';
import type { Catalogue } from './catalogue';
import { enjeuParle, texteDeLEnjeu, type StakeDataset, type StakeKey } from './enjeux';
import { cibleEnVue, entreeDuCodex, libelleDeLaCible } from './libelles';

/** Coordonnée de l'enjeu et valeurs calculées par l'étape. */
export interface CatalogStake {
  key: StakeKey;
  values?: Record<string, string | number>;
}

type OptionsDEnjeu = Pick<StakeKey, 'entryId' | 'entryCategory'> & Pick<CatalogStake, 'values'>;

/** Construit l'enjeu d'une étape après validation de sa clé dans le catalogue. */
export function stakeRef<D extends StakeDataset>(
  dataset: D, kind: string, opts: OptionsDEnjeu | undefined, cat: Catalogue,
): CatalogStake & { key: { dataset: D } } {
  if (!texteDeLEnjeu({ dataset, kind }, cat)) {
    throw new Error(`stakeRef('${dataset}/${kind}') : aucune entrée d'enjeu — une surface qui LANCE dit ce qu'elle met en jeu`);
  }
  return {
    key: {
      dataset, kind,
      ...(opts?.entryId ? { entryId: opts.entryId } : {}),
      ...(opts?.entryCategory ? { entryCategory: opts.entryCategory } : {}),
    },
    ...(opts?.values ? { values: opts.values } : {}),
  };
}

export function combatStakeRef(
  id: IdsParEspace['stakes.json?cascade=combat'], opts: OptionsDEnjeu | undefined, cat: Catalogue,
): CatalogStake {
  return stakeRef('combat', id, opts, cat);
}

/** L'enjeu d'agir malgré un effet de source `source`, dont la fiche dit la règle. LDB 71 l.35 */
export function enjeuDAgirMalgre(source: EffectSource | undefined, cat: Catalogue): CatalogStake {
  const fiche = cibleEnVue(effectRef({ source }));
  return combatStakeRef('agir-malgre-effet', fiche && { entryId: fiche.id, entryCategory: fiche.category }, cat);
}

/** Un Enjeu dérivé garde l'identité de l'entité qui exige le Test. */
export interface DerivedStake {
  from: EffectSource;
}

/** Le nom et la fiche que montre le porteur d'un Enjeu, sous le catalogue de la partie ; `undefined` sans fiche. */
export function porteurDEnjeu(from: EffectSource, cat: Catalogue): { fiche: CibleEnVue; label: string } | undefined {
  const cible = effectRef({ source: from });
  return cible && entreeDuCodex(cible.category, cible.id, cat) && { fiche: cibleEnVue(cible), label: libelleDeLaCible(cible, cat) };
}

/** Un enjeu dérivé parle quand son porteur existe dans le catalogue qui juge le jet. */
export function enjeuParleSousCatalogue(stake: Parameters<typeof enjeuParle>[0] | DerivedStake, cat: Catalogue): boolean {
  return stake && 'from' in stake ? !!porteurDEnjeu(stake.from, cat) : enjeuParle(stake);
}

/** L'Enjeu dérivé de l'entité `from`, que porte une fiche sous `cat`. */
export function derivedStake(from: EffectSource, cat: Catalogue): DerivedStake {
  if (!porteurDEnjeu(from, cat)) throw new Error(`derivedStake('${from.kind}/${from.id}') : aucune fiche — une surface qui LANCE dit ce qu'elle met en jeu`);
  return { from: { kind: from.kind, id: from.id, ...(from.tue ? { tue: true } : {}) } };
}
