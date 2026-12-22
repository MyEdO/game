/**
 * LE CASIER D'UN HÉROS (`Combatant.casier`), en fonctions pures : le délit dont il répond, ses condamnations et les lieux
 * qui l'ont mis hors la loi. DSLF 085, 090, 095, 097 ; MyEdO/game#7420
 */
import { graviteSchema, type Gravite, type IssueDuDelit } from '../data/schemas/grammaire/justice';
import type { IdDeLieu } from '../lib/idDeLieu';

/** Ce que la justice retient d'un héros. `gravite` : le délit dont il répond, absent s'il ne répond de rien ; `flagrant` :
 *  commis au grand jour ; `condamnations` : leur nombre ; `horsLaLoi` : les lieux qui l'ont mis hors la loi. */
export interface Casier {
  gravite?: Gravite;
  flagrant?: true;
  condamnations?: number;
  horsLaLoi?: readonly IdDeLieu[];
}

/** Le rang de la gravité `g`, 1 pour la moindre. */
export const rangDeGravite = (g: Gravite): number => graviteSchema.options.indexOf(g) + 1;

/** Le casier `c` chargé du délit `gravite` : le pire des deux gardé, au grand jour si l'un l'a été. DSLF 084 l.37-41 */
export const avecLeDelit = (c: Casier | undefined, gravite: Gravite, flagrant?: true): Casier => ({
  ...c, gravite: c?.gravite && rangDeGravite(c.gravite) > rangDeGravite(gravite) ? c.gravite : gravite, ...(flagrant ? { flagrant } : {}),
});

/** Le casier `c` dont le délit est soldé à l'issue `issue` : coupable, il compte une condamnation de plus ; acquitté, nul lieu
 *  ne le tient plus hors la loi. DSLF 085 l.11 ; DSLF 088 l.19 ; DSLF 097 l.9 */
export function sansLeDelit(c: Casier | undefined, issue: IssueDuDelit): Casier {
  const { gravite: _gravite, flagrant: _flagrant, horsLaLoi, ...reste } = c ?? {};
  return {
    ...reste, ...(horsLaLoi && issue !== 'acquitte' ? { horsLaLoi } : {}),
    ...(issue === 'coupable' ? { condamnations: (reste.condamnations ?? 0) + 1 } : {}),
  };
}

/** Le casier `c` mis hors la loi au lieu `lieu`. DSLF 095 l.17 */
export const horsLaLoiAu = (c: Casier | undefined, lieu: IdDeLieu): Casier =>
  (c?.horsLaLoi?.includes(lieu) ? c : { ...c, horsLaLoi: [...c?.horsLaLoi ?? [], lieu] });

/** Le casier `c` porte-t-il tout ce que nomme `lu` : un délit au moins de cette gravité, commis au grand jour, une
 *  condamnation. */
export const casierPorte = (c: Casier | undefined, lu: { gravite?: Gravite; flagrant?: true; condamne?: true }): boolean =>
  (lu.gravite === undefined || (c?.gravite !== undefined && rangDeGravite(c.gravite) >= rangDeGravite(lu.gravite)))
  && (!lu.flagrant || c?.flagrant === true) && (!lu.condamne || (c?.condamnations ?? 0) > 0);
