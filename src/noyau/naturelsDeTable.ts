/** Les dés naturels qu'un tirage sur table laisse poser, et la rangée où chacun mène. */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDu } from '../engine/catalogueDu';
import { plageNaturelle } from '../engine/dice';
import type { CodexTarget } from '../engine/ruleRefs';
import type { DeDeTable } from '../engine/tables';
import { reverseRoll } from '../engine/tests';
import { ditDeLaRangee, liveTableDecl, tableDuTirage, tableSpec, type TableStepRow } from './tableDEtape';
import { naturelsDuTotal } from './jetDeLEtape';
import type { Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { CascadeStep, CascadeTableDecl } from './pendings/cascade';

/** PLAGE des dés NATURELS que CE tirage sur table peut sortir — `plageNaturelle` appliquée aux dés
 *  résolus de la déclaration (`tableSpec`). */
export function tableStepNaturalRange(decl: CascadeTableDecl, cat: Catalogue = catalogueDuProcessus()): { min: number; max: number } {
  return plageNaturelle(tableSpec(decl, cat));
}

/**
 * MODE TABLE (#942 L3) — dé NATUREL à poser pour atteindre la ligne `row` : le lookup se fait sur le
 * dé EFFECTIF (`naturel + mod`, cf. `rollTableStep`), donc le naturel est `min − mod`, ramené dans les
 * faces du dé et inversé sous `inverse`. `null` = ligne HORS D'ATTEINTE (aucune face n'y atterrit avec ce `mod`) — l'affordance
 * est alors désactivée, jamais un dé qui glisse en silence sur la ligne voisine. PUR.
 */
export function naturalRollForTableRow(decl: CascadeTableDecl, row: TableStepRow, cat: Catalogue = catalogueDuProcessus()): number | null {
  const mod = decl.mod ?? 0;
  const plage = tableStepNaturalRange(decl, cat);
  const { min, max } = naturelsDuTotal(decl, row.min - mod, row.max - mod);
  const lo = Math.max(plage.min, min);
  const hi = Math.min(plage.max, max);
  if (lo > hi) return null;
  return decl.inverse ? reverseRoll(lo) : lo;
}

/** Les rangées que la table de l'étape `cur`, encore à tirer, laisse poser : chacune ce qu'elle dit (`ditDeLaRangee`), sa plage au dé
 *  de la table et le dé naturel qui y mène (`naturalRollForTableRow`) ; aucune hors d'une table, ni une fois tirée. PUR. */
export function rangeesAPoser(s: Jeu & Partial<CatalogueDeLaPartie>, cur: CascadeStep): { id: string; dit: string | CodexTarget; de: DeDeTable; min: number; max: number; naturel: number }[] {
  if (!cur.table || cur.table.result) return [];
  const cat = catalogueDu(s);
  const decl = liveTableDecl(s, cur);
  const def = tableDuTirage(decl, cat);
  const { die: de, rows, lines } = def;
  return rows.flatMap((r) => {
    const naturel = naturalRollForTableRow(decl, r, cat);
    return naturel === null ? [] : [{ id: r.id, dit: r.label ?? ditDeLaRangee(def, r.id, lines(r.min)), de, min: r.min, max: r.max, naturel }];
  });
}
