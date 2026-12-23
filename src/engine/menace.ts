/**
 * Réussite d'office contre une menace (`reussiteDeMenace`), une fois par séance et par spécialisation : qui la porte, et ce
 * qu'elle change à un jet. L'issue se pose par la voie des jets forcés (`ForcedResolve`, verbe `resist`) ; l'usage se
 * compte au registre `usagesDeSeance`. LDB 10 l.1016-1020 ; CRB 021 l.514
 *
 * Un Test est éligible quand son slot porte un tag `menace`, posé par le site du Test ou en donnée (`FlowTest.menace`),
 * comparé par id à la spécialisation du Talent.
 */
import type { Combatant } from './types';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import type { RefDesignee, SpecId } from '../data/schemas/grammaire/ref';
import { featuresOf } from './combatFeatures/talents';
import { valeurSansTirage } from './formule';
import { usagesDeSeancePris } from './usagesDeSeance';

/** Id de spec de l'entrée `resistance` de `talents.json` : le tag `menace` d'un Test, lu en donnée par
 *  `menaceSchema` (`data/schemas/grammaire/mecanique.ts`). Un littéral de code hors catalogue ne compile pas. */
export type MenaceId = SpecId<'talent', 'resistance'>;

/**
 * Les Menaces AUTHORÉES : les ids de SPEC de l'entrée `resistance` de `talents.json`, lus À
 * L'EXÉCUTION — SOURCE UNIQUE. LDB 10 l.1016-1020. Le tag `menace` est une CLÉ ÉTRANGÈRE vers cette
 * liste : jugé en donnée par `menaceSchema` (`data/schemas/grammaire/mecanique.ts`), au code par son
 * type `MenaceId`.
 */
export function menaceIds(cat: Catalogue = catalogueDuProcessus()): string[] {
  return (entreeDe('talents', 'resistance', cat)?.specs ?? []).map((s) => s.id);
}

/** Une réussite d'office que son porteur peut encore prendre : l'usage qu'elle compte, son moment, son DR. */
export interface ReussiteDOffice {
  usage: RefDesignee;
  avantLeJet: boolean;
  sl: number;
}

/** La réussite d'office de `c` contre `menaceId`, dont l'usage n'est pas pris cette séance ; sinon null. */
export function availableResistance(c: Combatant, menaceId: string, cat: Catalogue = catalogueDuProcessus()): ReussiteDOffice | null {
  if (!menaceIds(cat).includes(menaceId)) return null;
  for (const { def, ctx } of featuresOf(c, cat)) {
    const reussite = def.reussiteDeMenace;
    if (!reussite || ctx.spec !== menaceId) continue;
    const usage = { id: ctx.source.id, spec: ctx.spec };
    if (usagesDeSeancePris(c, usage) > 0) continue;
    return { usage, avantLeJet: reussite.moment === 'avantLeJet', sl: reussite.dr === undefined ? 0 : valeurSansTirage(reussite.dr, c, cat) };
  }
  return null;
}

/** La réussite d'office au DR `sl` change-t-elle l'issue posée ? Elle la remplace, sans s'y ajouter. LDB 10 l.1020 */
export function resistanceImproves(sl: number, posed: { won: boolean; sl: number }): boolean {
  return !posed.won || posed.sl < sl;
}
