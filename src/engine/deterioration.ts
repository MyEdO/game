/**
 * La DÉTÉRIORATION d'une potion bue (`regles.json › brassage-de-potion`, tables de nature `deterioration`) : son risque,
 * ce qu'elle tire, et les temps de ce qu'elle fait. VDM 75 l.50-221
 */
import { reecrireFlow } from './marcheDuFlux';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import type { BrassageDePotion } from '../data/schemas/grammaire/fabrication';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { dataLabel } from '../data/schemas/dataLabel';
import { brassageDe, regleDuBrassage, voieDeBrassage } from './brassage';
import { MINUTES_PER_DAY } from './clock';
import { preparationVisee, type UsageVise } from './consumables';
import type { LancerUnDe } from './dice';
import { estUnDelai, tablesDeplieesAuDe, TEMPS_DU_DIFFERE, UNITES_DE_TEMPS, type RangeeDeTirage } from './faitsDOp';
import { type Flow } from './flowCore';
import { valeurAuxDes } from './formule';
import type { Formula } from './ops/formules';
import type { Combatant, ItemInstance } from './types';

/** Ce qu'une potion détériorée fait de plus : `flow`, sous le nom `label`, `apres` minutes. VDM 75 l.84 */
export interface SuiteDeDeterioration { label: ReturnType<typeof dataLabel>; flow: Flow; apres?: number }

/** La détérioration d'une potion bue : l'effet voulu joue-t-il, et ce qui s'y ajoute. VDM 75 l.60 */
export interface Deterioration { effetVoulu: 'perdu' | 'garde'; suites: SuiteDeDeterioration[] }

/** Les circonstances de la prise : son buveur, sa minute, qui lance les dés que nul ne voit, et le catalogue. */
interface Prise { buveur: Combatant; maintenant: number; lancer: LancerUnDe; cat: Catalogue }

/** Les seuils du risque de la potion `item` à la minute `maintenant`. VDM 75 l.56, l.63-76 */
function seuilsDuRisque(item: ItemInstance, maintenant: number, { risque, sansCuvee }: BrassageDePotion): { perdu: number; altere: number } {
  const { preparee } = item;
  const age = preparee?.dr === undefined ? sansCuvee.saisons : Math.ceil((maintenant - preparee.le) / (risque.joursParSaison * MINUTES_PER_DAY));
  const colonne = risque.saisons.findIndex((s) => age <= s);
  const dr = Math.max(0, Math.min(preparee?.dr ?? sansCuvee.dr, risque.parDR.length - 1));
  return risque.parDR[dr].seuils[colonne < 0 ? risque.saisons.length : colonne];
}

/** Ce que le risque décide de la potion `item` ; `undefined`, elle fait effet comme prévu. VDM 75 l.58, l.76 */
function issueDuRisque(item: ItemInstance, { maintenant, lancer, cat }: Prise): Deterioration['effetVoulu'] | undefined {
  if (entreeDe('etatsDObjet', item.etat?.id, cat)?.tourne) return 'perdu';
  const regle = regleDuBrassage(cat);
  const de = lancer({ n: 1, sides: 100 }) + voieDeBrassage(item.preparee?.voie ?? regle.sansCuvee.voie, cat).modDuRisque;
  const { perdu, altere } = seuilsDuRisque(item, maintenant, regle);
  return de <= perdu ? 'perdu' : de <= altere ? 'garde' : undefined;
}

/** Les ops `ops` jouées à la minute `debut`, leurs tables dépliées et leurs temps tirés ; et ce que leurs rangées à conséquence
 *  font de leur côté, `apres` minutes. VDM 75 l.84, l.190 */
function opsLiees(ops: readonly GameOp[], debut: number, apres: number, prise: Prise): { feuilles: { ops: GameOp[]; untilTime?: number }[]; suites: SuiteDeDeterioration[] } {
  const { buveur, lancer, cat } = prise;
  const lire = (f: Formula | undefined): number => (f === undefined ? 0 : valeurAuxDes(f, buveur, lancer, cat));
  const { ops: nues, rangees } = tablesDeplieesAuDe(ops, { catalogue: cat }, lancer);
  const feuilles: { ops: GameOp[]; untilTime?: number }[] = [];
  const suites = suitesDes(rangees, apres, prise);
  for (const o of nues) {
    if (o.op !== 'delayed') {
      feuilles.push({ ops: [Object.fromEntries(Object.entries(o).map(([champ, v]) => [champ, champ in UNITES_DE_TEMPS ? lire(v as Formula) : v])) as GameOp] });
      continue;
    }
    const [delai, duree] = [true, false].map((x) => TEMPS_DU_DIFFERE.filter(({ champ }) => estUnDelai(champ) === x).reduce((n, { champ, minutes }) => n + lire(o[champ]) * minutes, 0));
    const dessous = opsLiees(o.ops, debut + delai, apres + delai, prise);
    suites.push(...dessous.suites);
    const jouees = dessous.feuilles.flatMap((f) => f.ops);
    if (!jouees.length) continue;
    feuilles.push(delai
      ? { ops: [{ op: 'delayed', afterMinutes: delai, ...(duree ? { forMinutes: duree } : {}), ops: jouees }] }
      : { ops: jouees, ...(duree ? { untilTime: debut + duree } : {}) });
  }
  return { feuilles, suites };
}

/** Ce que font les rangées `rangees`, `apres` minutes. VDM 75 l.98-221 */
function suitesDes(rangees: readonly RangeeDeTirage[], apres: number, prise: Prise): SuiteDeDeterioration[] {
  return rangees.flatMap(({ consequence, label }) => {
    if (!consequence || label === undefined) return [];
    const suites: SuiteDeDeterioration[] = [];
    let jouee = false;
    const flow = reecrireFlow(consequence as Flow, (n) => {
      if (n.kind !== 'effet') { jouee ||= n.kind === 'test'; return n; }
      const liees = opsLiees(n.effet.ops, prise.maintenant + apres, apres, prise);
      suites.push(...liees.suites);
      jouee ||= liees.feuilles.length > 0;
      return { kind: 'sequence', etapes: liees.feuilles.map((f) => ({ kind: 'effet' as const, effet: { ...n.effet, ...f } })) };
    });
    return [...(jouee ? [{ label: dataLabel(label), flow, ...(apres ? { apres } : {}) }] : []), ...suites];
  });
}

/** Ce que devient la potion `item` avalée dans son usage `vise` ; `undefined`, rien : elle n'est pas de celles qui se brassent, elle
 *  s'applique, ou elle fait effet comme prévu. VDM 75 l.48-221 */
export function deteriorationDe(item: ItemInstance, vise: UsageVise | undefined, prise: Prise): Deterioration | undefined {
  const { cat, lancer } = prise;
  const brassage = brassageDe(item.trappingId, cat);
  if (!brassage) return undefined;
  const { deterioration, appliquees } = regleDuBrassage(cat);
  const preparation = preparationVisee(vise) ?? entreeDe('trappings', item.trappingId, cat)?.preparation;
  if (preparation && appliquees.includes(preparation)) return undefined;
  const risque = issueDuRisque(item, prise);
  if (!risque) return undefined;
  const { rangees } = tablesDeplieesAuDe([{ op: 'rollTable', table: deterioration[brassage.instabilite] }], { catalogue: cat }, lancer);
  const dites = new Set(rangees.map((r) => r.effetVoulu));
  return { effetVoulu: dites.has('perdu') ? 'perdu' : dites.has('garde') ? 'garde' : risque, suites: suitesDes(rangees, 0, prise) };
}
