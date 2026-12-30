/**
 * LE CASIER D'UN HÉROS (`Combatant.casier`), en fonctions pures : le délit dont il répond, ses condamnations et les lieux
 * qui l'ont mis hors la loi, les mandats qui le recherchent. DSLF 085, 090, 095, 097, 102 ; MyEdO/game#7420 ;
 * MyEdO/game#7467
 */
import { graviteSchema, type Gravite, type IssueDuDelit } from '../data/schemas/grammaire/justice';
import type { Id } from '../data/schemas/grammaire/ref';
import type { IdDeLieu } from '../lib/idDeLieu';

/** Un mandat contre un héros : `lieu`, celui dont le tableau l'affiche et où sa prime se touche ; `vivant` et `mort`, la
 *  prime en sous de cuivre selon l'état où il est rendu, dû vivant sans `mort` ; `gravite`, le délit dont il répondra pris ;
 *  `poseur`, la faction qui paie, le tribunal sans elle. DSLF 102 l.21-25 ; DSLF 104 l.24 */
export interface Mandat {
  lieu: IdDeLieu;
  vivant: number;
  mort?: number;
  gravite?: Gravite;
  poseur?: Id<'faction'>;
  placarde?: true;
}

/** Ce que la justice retient d'un héros. `gravite` : le délit dont il répond, absent s'il ne répond de rien ; `flagrant` :
 *  commis au grand jour ; `contrebande` : il ne répond que de contrebande ; `condamnations` : leur nombre ; `horsLaLoi` : les lieux qui l'ont mis hors la loi ; `mandats` : ceux
 *  qui courent contre lui, un par lieu. */
export interface Casier {
  gravite?: Gravite;
  flagrant?: true;
  contrebande?: true;
  condamnations?: number;
  horsLaLoi?: readonly IdDeLieu[];
  mandats?: readonly Mandat[];
}

/** Le rang de la gravité `g`, 1 pour la moindre. */
export const rangDeGravite = (g: Gravite): number => graviteSchema.options.indexOf(g) + 1;

/** Le casier `c` chargé du délit `delit` : le pire des deux gardé, au grand jour si l'un l'a été, de contrebande si tout ce
 *  dont il répond l'est. DSLF 084 l.37-41 ; MyEdO/game#7473 */
export function avecLeDelit(c: Casier | undefined, { gravite, flagrant, contrebande }: { gravite: Gravite; flagrant?: true; contrebande?: true }): Casier {
  const { contrebande: deja, ...reste } = c ?? {};
  return {
    ...reste, gravite: reste.gravite && rangDeGravite(reste.gravite) > rangDeGravite(gravite) ? reste.gravite : gravite, ...(flagrant ? { flagrant } : {}),
    ...(contrebande && (reste.gravite === undefined || deja) ? { contrebande } : {}),
  };
}

/** Le casier `c` dont le délit est soldé à l'issue `issue` : coupable, il compte une condamnation de plus ; acquitté, nul lieu
 *  ne le tient plus hors la loi ; jugé, coupable ou non, aucun mandat du tribunal ne court plus contre lui. DSLF 085 l.11 ;
 *  DSLF 088 l.19 ; DSLF 097 l.9 */
export function sansLeDelit(c: Casier | undefined, issue: IssueDuDelit): Casier {
  if (issue === 'meconnu') {
    const { flagrant: _vu, ...anonyme } = c ?? {};
    return anonyme;
  }
  const { gravite: _gravite, flagrant: _flagrant, contrebande: _contrebande, horsLaLoi, ...reste } = (issue === 'ignore' ? c : c && sansMandatDuTribunal(c)) ?? {};
  return {
    ...reste, ...(horsLaLoi && issue !== 'acquitte' ? { horsLaLoi } : {}),
    ...(issue === 'coupable' ? { condamnations: (reste.condamnations ?? 0) + 1 } : {}),
  };
}

/** Le casier `c` mis hors la loi au lieu `lieu`. DSLF 095 l.17 */
export const horsLaLoiAu = (c: Casier | undefined, lieu: IdDeLieu): Casier =>
  (c?.horsLaLoi?.includes(lieu) ? c : { ...c, horsLaLoi: [...c?.horsLaLoi ?? [], lieu] });

/** Le casier `c` sous le mandat `mandat` : un seul par lieu, la prime la plus haute gardée. DSLF 102 */
export function avecLeMandat(c: Casier | undefined, mandat: Mandat): Casier {
  const ici = c?.mandats?.find((m) => m.lieu === mandat.lieu);
  return ici && ici.vivant >= mandat.vivant ? c! : { ...c, mandats: [...c?.mandats?.filter((m) => m !== ici) ?? [], mandat] };
}

/** Le casier `c` d'un héros pris : il ne court plus de mandat contre lui. */
export function sansMandat(c: Casier | undefined): Casier {
  const { mandats: _mandats, ...reste } = c ?? {};
  return reste;
}

/** Le casier `c` sans les mandats du tribunal, ceux des poseurs gardés. DSLF 085 l.11 */
export function sansMandatDuTribunal(c: Casier): Casier {
  const { mandats, ...reste } = c;
  const courent = mandats?.filter((m) => m.poseur !== undefined);
  return { ...reste, ...(courent?.length ? { mandats: courent } : {}) };
}

/** Le casier `c` porte-t-il tout ce que nomme `lu` : un délit au moins de cette gravité, commis au grand jour, la seule
 *  contrebande, une condamnation. */
export const casierPorte = (c: Casier | undefined, lu: { gravite?: Gravite; flagrant?: true; contrebande?: true; condamne?: true }): boolean =>
  (lu.gravite === undefined || (c?.gravite !== undefined && rangDeGravite(c.gravite) >= rangDeGravite(lu.gravite)))
  && (!lu.flagrant || c?.flagrant === true) && (!lu.contrebande || c?.contrebande === true) && (!lu.condamne || (c?.condamnations ?? 0) > 0);
