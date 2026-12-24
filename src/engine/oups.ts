/**
 * Maladresses — LDB 14 l.19 (Tableau des Oups !, LDB 14 l.21-30) ; Incident de Tir, LDB 14 l.34 ; CRB 036 l.102-113.
 */
import type { DiceSpec } from './dice';
import { findTableEntry } from './tables';
import { garanti } from '../lib/garanti';
import { isDoubleRoll } from './tests';
import { Combatant, Weapon } from './types';
import { groupeDeLArme } from '../data/schemas/catalogue/objets';
import { groupeAPoudre } from './weaponGroup';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { oupsTable, oupsMisfire, incidentDeTirDuCoeur, tableDIncidentDeTir, type OupsKind } from '../data/schemas/catalogue/oups';
import { resolveQualities, hasQuality, isUnbreakable } from './qualities/dispatch';
import { solideSaveThreshold, sauvegardeImperdable } from './weaponDamage';
import { TABLE_SALVE_MISFIRE } from './artilleryMisfire';
import type { DemandeDe } from './ops';
import type { SourceDeSauvegarde } from './traits/dispatch';
import { t } from '../i18n';
import { objetSourceDeLArme } from './weaponLoad';

export interface OupsResolved {
  /** Sa rangée, dans la catégorie Codex `oups`. */
  id: string;
  roll: number;
  kind: OupsKind | 'misfire';
  label: string;
  /** Modificateur de l'Action suivante, lu sur la bande (`OupsEntry.mod`). */
  mod?: number;
  /** Le jet du Test qui a causé cette Maladresse, quand `roll` est celui de sa table. LDB 14 l.30 ; CRB 036 l.92, l.102 */
  jetDuTest?: number;
  /** L'arme de cet Incident de Tir explose ; absent, elle ne part pas. LDB 14 l.34 ; CRB 036 l.108-113 ; DPG 27 l.18 */
  explosion?: IssueDIncident['explosion'];
  /** Les Rounds où l'arme ne tire ni ne se recharge. DPG 27 l.16 */
  indisponible?: DiceSpec;
  /** La chance (%) que le coup parte au Round suivant. DPG 27 l.17 */
  retard?: number;
}

type IssueDIncident = NonNullable<ReturnType<typeof tableDIncidentDeTir>>['entries'][number];

/** La table que tire une Maladresse : le Tableau des Oups !, celle de l'Incident de Tir du cœur, ou celle d'une Qualité
 *  d'arme, nommée par son id. CRB 036 l.102 ; DPG 27 l.11 */
export type TableauDeMaladresse = 'oups' | 'incidentDeTir' | `incidentDeTir:${string}`;

/** Une Maladresse encore à tirer sur sa table, au jet du Test qui l'a causée. LDB 14 l.21-30 ; CRB 036 l.102 */
export interface MaladresseATirer { tableau: TableauDeMaladresse; jetDuTest: number }
/** Ce que joue une Maladresse : une table à tirer, ou son Incident de Tir déjà résolu (`incidentDeTir`). */
export type Maladresse = MaladresseATirer | OupsResolved;
export const estATirer = (m: Maladresse | null): m is MaladresseATirer => !!m && 'tableau' in m;
/** La Qualité d'arme dont `m` tire la table d'Incident de Tir ; aucune pour une table du cœur. DPG 27 l.13-18 */
export const qualiteDeLIncident = (m: Maladresse): string | undefined => (estATirer(m) ? m.tableau.split(':')[1] : undefined);

/** Une Maladresse = jet d100 raté ET (double (11,22,…,99,00), OU — Doigts amputés, LDB 18 l.251 — chiffre
 *  des unités du jet ∈ [1..fingersLost] si le Test implique une main où `fingersLost` doigts ont été
 *  perdus). `fingersLost` omis/0 = comportement d'origine (LDB 14 l.19). */
export function isFumble(roll: number, success: boolean, fingersLost = 0): boolean {
  if (success) return false;
  if (isDoubleRoll(roll)) return true;
  if (fingersLost <= 0) return false;
  const unit = roll % 10;
  return unit >= 1 && unit <= fingersLost;
}

/** LDB 14 l.34 ; LDB 85 l.249 ; LDB 62 l.178 ; AA 10 l.150, l.165 ; #4345 */
export function armeAPoudre(w: Weapon, cat: Catalogue = catalogueDuProcessus()): boolean {
  const groupe = groupeDeLArme(w, cat);
  return groupeAPoudre(groupe, cat) || groupe === 'explosifs' || resolveQualities(w, cat).some((r) => r.caps?.firearm);
}

/** L'Incident de Tir que cause ce jet de Maladresse, selon la Qualité de l'arme qui le dit (la dernière : celle de la
 *  munition) ou le cœur de `cat` : résolu par le jet même, ou à tirer sur sa table (`desDOups`) ; `null` hors incident.
 *  LDB 14 l.19, l.34 ; CRB 036 l.102 ; DPG 27 l.11, l.58 */
export function incidentDeTir(arme: Weapon, jetDeMaladresse: number, cat: Catalogue = catalogueDuProcessus()): Maladresse | null {
  const propre = resolveQualities(arme, cat).filter((q) => q.caps?.incidentDeTir).pop();
  if (!propre && !armeAPoudre(arme, cat)) return null;
  const { jets } = propre?.caps?.incidentDeTir ?? incidentDeTirDuCoeur(cat);
  const pair = jetDeMaladresse % 2 === 0;
  const double = isDoubleRoll(jetDeMaladresse);
  const incident = jets === 'pairs' ? pair : jets === 'doubles' ? double : jets === 'doublesPairs' ? pair && double : jets.includes(jetDeMaladresse);
  if (!incident) return null;
  const tableau: TableauDeMaladresse = propre?.caps?.incidentDeTir?.table ? `incidentDeTir:${propre.id}` : 'incidentDeTir';
  if (tableDIncidentDeTir(cat, tableau)) return { tableau, jetDuTest: jetDeMaladresse };
  const { id, label } = oupsMisfire(cat);
  return { id, roll: jetDeMaladresse, kind: 'misfire', label, explosion: { dr: jetDeMaladresse % 10 } };
}

/** Ce que lit le dé `die` tombé sur `tableau`. LDB 14 l.21-30 ; CRB 036 l.108-113 */
export function lireLesOups(die: number, tableau: TableauDeMaladresse, cat: Catalogue): OupsResolved {
  if (tableau !== 'oups') {
    const table = garanti(tableDIncidentDeTir(cat, tableau), tableau, 'table de l’Incident de Tir');
    const { id, label, explosion, indisponible, retard } = findTableEntry(table.entries, die);
    return { id, roll: die, kind: 'misfire', label, ...(explosion && { explosion }), ...(indisponible && { indisponible }), ...(retard && { retard }) };
  }
  const entry = findTableEntry(oupsTable(cat), die);
  return { id: entry.id, roll: die, kind: entry.kind, label: entry.label, ...(entry.mod !== undefined ? { mod: entry.mod } : {}) };
}

/** Le jet du Test qui a causé la Maladresse : celui qui touche, et dont le dé des unités donne le DR. LDB 14 l.30, l.34 ;
 *  CRB 036 l.92 ; AA 10 l.274-276 */
export const jetDuTest = (r: Pick<OupsResolved, 'roll' | 'jetDuTest'>): number => r.jetDuTest ?? r.roll;

/** La clé du dé de la table de la Maladresse, le premier de sa grappe (`desDOups`). */
export const CLE_TIRAGE = 'tirage';

/** Ce que la Maladresse `m` a tiré, `null` tant que son dé n'est pas tombé (`des`). */
export function oupsTire(m: Maladresse, des: ReadonlyMap<string, number>, cat: Catalogue): OupsResolved | null {
  if (!estATirer(m)) return m;
  const die = des.get(CLE_TIRAGE);
  if (die === undefined) return null;
  return { ...lireLesOups(die, m.tableau, cat), jetDuTest: m.jetDuTest };
}

/** LA LECTURE que la porte fera du dé demandé par la grappe (#1508 T3b-4) : un SEUIL « 1d10 ≥ Indice »
 *  (la Sauvegarde Solide, `LDB 60 l.30`), une TABLE (les Incidents de Tir par Salve, `AA 10 l.270`) ou un RANG (l'allié
 *  touché, `LDB 14 l.30`).
 *  Le moteur DIT la lecture ; la porte sait seule ouvrir l'étape qui la porte. */
export type LectureDeCasse =
  | { kind: 'seuil'; indice: number; source: SourceDeSauvegarde }
  | { kind: 'table'; tableId: string }
  | { kind: 'rang' };

/** UN dé de la grappe d'une casse d'arme — `DemandeDe` (forme du canal op → porte) + sa LECTURE. Lu en
 *  TABLE, il ne porte aucun dé : sa table est le seul porteur du sien (`noyau/cascade.TableStepDef.die`, #1667). */
export type DemandeDeCasse =
  | (DemandeDe & { lecture: Exclude<LectureDeCasse, { kind: 'table' }> })
  | (Omit<DemandeDe, 'spec'> & { spec?: never; lecture: Extract<LectureDeCasse, { kind: 'table' }> });

/** La qualité qui OFFRE la sauvegarde contre la cassure instantanée (`LDB 60 l.30`) — id STABLE. */
export const SOURCE_SOLIDE: SourceDeSauvegarde = Object.freeze({ kind: 'qualite', id: 'solide' }); // #2097

const D10_SOLIDE: DiceSpec = Object.freeze({ n: 1, sides: 10 }); // #2097

/** LDB 60 l.30 ; LDB 62 l.262 */
function seuilSolide(c: Combatant, weapon: Weapon, cat: Catalogue): number | null {
  const it = objetSourceDeLArme(c, weapon);
  const source = it ?? weapon;
  if (isUnbreakable(source, cat) || it?.destroyed) return null;
  const thr = solideSaveThreshold(weapon, cat);
  // Un seuil imperdable ne DEMANDE pas de dé : un dé qui ne décide rien ne s'ouvre pas (`LDB 60 l.30`).
  return thr != null && sauvegardeImperdable(thr) ? null : thr;
}

/** Le porteur MISE UN OBJET : l'étape le NOMME, sans quoi un héros à deux armes ne sait pas laquelle
 *  son dé décide (le journal ne le dit qu'après coup). Le libellé est de l'AFFICHAGE ; la clé (`cle`)
 *  reste l'identité de la demande. */
const deSolide = (cle: string, indice: number, arme: string): DemandeDeCasse =>
  ({ cle, spec: D10_SOLIDE, libelle: t('step.sauvegardeSolide', { weapon: arme }), lecture: { kind: 'seuil', indice, source: SOURCE_SOLIDE } });

/**
 * LES DÉS QUE CETTE MALADRESSE DEMANDE ENCORE À LA PORTE (#1508 T3b-4) — PURE et ORDONNÉE, `des` les dés déjà tombés.
 *
 *  - `tirage`      : la table de la Maladresse (LDB 14 l.21-30 ; CRB 036 l.102) ; les suivants dépendent de sa rangée ;
 *  - `solide`      : la Sauvegarde Solide (`LDB 60 l.30`), dès qu'une cause au moins casse l'arme —
 *                    Bâclé (`LDB 60 l.50`), Incident de tir (`LDB 14 l.34`) ;
 *  - `salve-table` : une arme à Atout *Salve* tire EN PLUS sur sa table (`AA 10 l.264`).
 *
 * UNE sauvegarde Solide par Maladresse, lue par chacune de ses causes de cassure (tableau de Salve
 * compris, `AA 10 l.274-276`) : #1508, commentaire du 2026-09-26, « Une sauvegarde par Incident
 * (Recommended) » ; #1764, commentaire du 2026-09-27, « Une par événement (Recommended) ».
 *
 * L'applier sert la PREMIÈRE ; aucune, la Maladresse s'applique.
 */
export function desDOups(c: Combatant, weapon: Weapon, m: Maladresse, des: ReadonlyMap<string, number>, cat: Catalogue): DemandeDeCasse[] {
  if (estATirer(m) && !des.has(CLE_TIRAGE)) return [{ cle: CLE_TIRAGE, libelle: t('step.maladresse'), lecture: { kind: 'table', tableId: m.tableau } }];
  const r = garanti(oupsTire(m, des, cat), c.id, 'tirage de la Maladresse');
  const out: DemandeDeCasse[] = [];
  const indice = casseSurMaladresse(weapon, r, cat) ? seuilSolide(c, weapon, cat) : null;
  if (indice != null) out.push(deSolide(CLE_SOLIDE, indice, weapon.label));
  if (r.kind === 'misfire' && hasQuality(weapon, 'salve', cat)) out.push({ cle: CLE_DE_LA_TABLE_DE_SALVE, libelle: t('step.salveMisfire', { weapon: weapon.label }), lecture: { kind: 'table', tableId: TABLE_SALVE_MISFIRE } });
  return out.filter((d) => !des.has(d.cle));
}

/** La clé du dé de la table des Incidents par Salve. AA 10 l.270 */
export const CLE_DE_LA_TABLE_DE_SALVE = 'salve-table';

/** La clé de LA Sauvegarde Solide d'une Maladresse — celle que chaque cause de cassure lit. */
export const CLE_SOLIDE = 'solide';

/** LDB 60 l.50 ; LDB 14 l.34 ; CRB 036 l.113 */
export function casseSurMaladresse(weapon: Weapon, r: OupsResolved, cat: Catalogue = catalogueDuProcessus()): boolean {
  return hasQuality(weapon, 'bacle', cat) || !!r.explosion;
}

/** LDB 60 l.30 ; LDB 62 l.280 */
export function desDeBrisDeLame(porteur: Combatant, weapon: Weapon, cat: Catalogue = catalogueDuProcessus()): DemandeDeCasse[] {
  const indice = seuilSolide(porteur, weapon, cat);
  return indice == null ? [] : [deSolide('piege-a-lame-solide', indice, weapon.label)];
}
