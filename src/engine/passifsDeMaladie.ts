import { cibleDeRef } from './psych/ciblage';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import type { DiseaseSymptom } from '../data/schemas/defs/sante/maladies';
import { symptomSeveritySchema } from '../data/schemas/grammaire/valeurs/enums';
import type { Disease } from './disease';
import type { GameOp, OpPassive } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { PassiveMod } from './ops/passifs';
import type { CodexTarget } from './ruleRefs';
import { sourceSuspended, effetsAgissants } from './suspension';
import type { ActiveEffect } from './types';
import { hasActiveFlag } from './activeFlags';
import { minutesDeCalendrier } from './clock';
import { garanti } from '../lib/garanti';

type PorteurDEffets = { readonly activeEffects?: readonly ActiveEffect[] };

/** LDB 20 l.12-13, l.176 */
export const maladieDeclaree = (d: Pick<Disease, 'phase'>): boolean => d.phase !== 'incubation';

/** Repousse l'échéance de la maladie `id` de `c` de ce que vaut un Point de Destin dépensé après l'infection. Mute `c`.
 *  LRCC 65 l.84 */
export function retarderParLeDestin(c: { diseases?: Disease[] }, id: string, cat: Catalogue): void {
  const dz = c.diseases?.find((d) => d.id === id && d.phase === 'active');
  const mois = entreeDe('maladies', id, cat)?.destin?.moisDeRetard;
  if (!dz || !mois) return;
  const echeance = garanti(dz.vecueJusqua, id, 'minute vécue de la maladie') + Math.min(0, dz.minutesLeft);
  dz.minutesLeft += minutesDeCalendrier(echeance, 'months', mois, cat);
}

/** LDB 20 l.157 ; Lustria 79 l.151-156 */
function symptomPassive(symptome: EntreeDuDataset<'symptoms'>, severity: DiseaseSymptom['gravite'], organe: DiseaseSymptom['organe']): OpPassive[] {
  const out: OpPassive[] = [...(symptome.passive ?? []), ...((organe && symptome.passiveParOrgane?.[organe]) ?? [])];
  if (!severity) return out;
  for (const palier of symptomSeveritySchema.options) {
    for (const op of symptome.passiveBySeverity?.[palier] ?? []) {
      const i = out.findIndex((o) => memeCible(o, op));
      if (i >= 0) out[i] = op;
      else out.push(op);
    }
    if (palier === severity) break;
  }
  return out;
}

/** L'op `b` d'un palier remplace-t-elle `a` (palier ABSOLU, `symptomPassive`) : magnitude de la même Caractéristique, pions du
 *  même État, Trait psychologique de la même Cible ? LDB 20 l.157 ; FOH 48 l.23, l.33 */
function memeCible(a: GameOp, b: GameOp): boolean {
  if (a.op === 'condition') return b.op === 'condition' && a.id.id === b.id.id;
  if (a.op === 'grantPsychTrait') return b.op === 'grantPsychTrait' && (a.target && cibleDeRef(a.target)) === (b.target && cibleDeRef(b.target));
  return (a.op === 'testMod' || a.op === 'charMod') && a.op === b.op && a.characteristic != null && a.characteristic === (b as typeof a).characteristic;
}

/** Identité Codex d'un symptôme — forme SOURCE du mécanisme général de suspension. */
export const srcSymptome = (symptomId: string): CodexTarget => ({ category: 'symptoms', id: symptomId });

/** Le symptôme `symptomId` est-il SUSPENDU chez `c` ? SPÉCIALISATION mince de `sourceSuspended`
 *  (`engine/suspension.ts`) : ses canaux `passive`/`onTick` sont ignorés tant que l'effet dure ;
 *  restitués d'office à l'expiration (l'effet quitte la liste). */
export function symptomSuppressed(c: PorteurDEffets, symptomId: string): boolean {
  return sourceSuspended(c, srcSymptome(symptomId));
}

/** La plus grave de deux gravités, l'absence comprise. LDB 20 l.159 */
export const plusGrave = (a: DiseaseSymptom['gravite'], b: DiseaseSymptom['gravite']): DiseaseSymptom['gravite'] =>
  [a, b].includes('grave') ? 'grave' : a ?? b;

const ECHELON_INFERIEUR: Record<'moderee' | 'grave', 'moderee' | undefined> = { grave: 'moderee', moderee: undefined };

/** Nombre d'ÉCHELONS d'atténuation ACTIFS sur l'instance `symptomId` de `diseaseId` — un par effet
 *  `attenuatedSymptom` en cours (op `attenuateSymptom`, dose UNIQUE : 0 ou 1). Miroir de `symptomSuppressed`. */
export function attenuationEchelons(c: PorteurDEffets, diseaseId: string, symptomId: string): number {
  return effetsAgissants(c).filter((e) => !!e.attenuatedSymptom && e.attenuatedSymptom.disease === diseaseId && e.attenuatedSymptom.symptom === symptomId).length;
}

/** LDB 20 l.159 */
export function severiteEffective(c: PorteurDEffets, diseaseId: string, inst: DiseaseSymptom): 'moderee' | 'grave' | undefined {
  let sev = inst.gravite;
  for (let n = attenuationEchelons(c, diseaseId, inst.symptom); n > 0 && sev; n--) sev = ECHELON_INFERIEUR[sev];
  return sev;
}

/** Ce qui porte une instance de symptôme : la maladie déclarée qui la compte, ou l'effet actif qui l'octroie sans maladie
 *  (`ActiveEffect.grantedSymptom`). */
export type OrigineDeSymptome = { maladie: Disease } | { effet: ActiveEffect };

/** Une instance de symptôme active et son origine. */
export interface SymptomeActif { inst: DiseaseSymptom; origine: OrigineDeSymptome }

type PorteurDeSymptomes = PorteurDEffets & { readonly diseases?: readonly Disease[] };

/** Instances de symptôme ACTIVES et NON suspendues du porteur, de toute origine : PORTE UNIQUE de leur lecture (passifs,
 *  capacités, effets déclenchés, cycle quotidien, `blocksHealing`). LDB 20 l.12-14 ; LDB 72 l.28 ; CRB 040 l.7 ; CRB 039 l.153 */
export function activeSymptoms(c: PorteurDeSymptomes): SymptomeActif[] {
  if ((!c.diseases?.length && !c.activeEffects?.length) || hasActiveFlag(c, 'sansEffetDEtat')) return [];
  const deMaladies = (c.diseases ?? []).filter(maladieDeclaree).flatMap((maladie) => maladie.symptoms.filter((inst) => !inst.incise).map((inst) => ({ inst, origine: { maladie } })));
  const dEffets = effetsAgissants(c).flatMap((effet) => (effet.grantedSymptom ? [{ inst: effet.grantedSymptom, origine: { effet } }] : []));
  return [...deMaladies, ...dEffets].filter((s) => !symptomSuppressed(c, s.inst.symptom));
}

/** La sévérité que joue l'instance `s`, l'atténuation de sa maladie comprise. LDB 20 l.159 */
export function severiteDuSymptome(c: PorteurDEffets, s: SymptomeActif): DiseaseSymptom['gravite'] {
  return 'maladie' in s.origine ? severiteEffective(c, s.origine.maladie.id, s.inst) : s.inst.gravite;
}

/** LDB 20 l.12-14, l.157-159 ; LDB 72 l.28 ; MSRC 16 l.134 */
export function diseasePassiveOps(c: PorteurDeSymptomes, cat: Catalogue = catalogueDuProcessus()): PassiveMod[] {
  const out: PassiveMod[] = [];
  for (const s of activeSymptoms(c)) {
    const sd = entreeDe('symptoms', s.inst.symptom, cat);
    if (!sd) continue;
    const src = srcSymptome(s.inst.symptom);
    for (const op of symptomPassive(sd, severiteDuSymptome(c, s), s.inst.organe)) out.push({ op, kind: 'maladie', src });
    const lesion = 'maladie' in s.origine ? s.origine.maladie.localisation : undefined;
    if (sd.visiblePassive?.length && lesion && (sd.visibleLocations ?? []).includes(lesion)) {
      for (const op of sd.visiblePassive) out.push({ op, kind: 'maladie', src, visible: true });
    }
  }
  return out;
}
