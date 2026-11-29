import type { IdsParEspace } from '../_ids.generated';
import type { Catalogue } from './catalogue';
import { texteDeLEnjeu, type StakeDataset, type StakeKey } from './enjeux';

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
