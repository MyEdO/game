/**
 * Maladresses — LDB 14 l.19 (Tableau des Oups !, LDB 14 l.21-30) ; Incident de Tir, LDB 14 l.34 ; CRB 036 l.102-113.
 */
import type { DiceSpec } from './dice';
import { findTableEntry } from './tables';
import { garanti } from '../lib/garanti';
import { isDoubleRoll } from './tests';
import type { Combatant, MinuterieDePiece, Weapon } from './types';
import { groupeDeLArme } from '../data/schemas/catalogue/objets';
import { porteLeMarqueur } from '../data/schemas/catalogue/marqueurs';
import { groupeAPoudre } from './weaponGroup';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import {
  oupsTable,
  oupsMisfire,
  ratesPropresDe,
  incidentDeTirDuCoeur,
  tablesDIncidentDeTir,
  type OupsKind,
  type TableDIncident,
} from '../data/schemas/catalogue/oups';
import type { QualityCapabilities } from '../data/schemas/defs/objets/qualities';
import { dangerousNine, resolveQualities, isUnbreakable, qualiteACapacite } from './qualities/dispatch';
import { maxFingersLostForWeapon } from './evolutionDesTraumas';
import { solideSaveThreshold, sauvegardeImperdable } from './weaponDamage';
import { lireSalveMisfire, TABLE_SALVE_MISFIRE } from './artilleryMisfire';
import type { DemandeDe } from './faitsDOp';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { SourceDeSauvegarde } from './traits/dispatch';
import { t } from '../i18n';
import { objetSourceDeLArme, type WeaponLoadState } from './weaponLoad';
import { weaponIdentity } from './items/arme';

/** La Maladresse résolue : sa rangée et ce qu'elle applique. */
export interface OupsResolved {
  /** Sa rangée, dans la catégorie Codex `oups`, ou `issuesDIncidentDeTir` sous une table de l'Incident de Tir. */
  id: string;
  roll: number;
  kind: OupsKind | 'misfire';
  label: string;
  /** Ce que la bande fait subir : à l'Action du prochain Round, ou à la jambe tirée, dont l'absence dit une Déchirure
   *  musculaire. LDB 14 l.26, l.29 ; CRB 036 l.88, l.91 */
  ops?: GameOp[];
  /** Le jet du Test qui a causé cette Maladresse, quand `roll` est celui de sa table. LDB 14 l.30 ; CRB 036 l.92, l.102 */
  jetDuTest?: number;
  /** L'arme de cet Incident de Tir explose, touchant à ce DR ; absent, elle ne part pas ; `parSalve` : une touche par
   *  tir de Salve restant (`touchesDeLExplosion`). LDB 14 l.34 ; CRB 036 l.108-113 ; DPG 24 l.19 */
  explosion?: { dr: number; parSalve?: true; radiusM?: number };
  /** Les Actions, à jeter, qui dégagent et rechargent l'arme à la place de sa Recharge. DPG 27 l.16 */
  degagement?: DiceSpec;
  /** Les Rounds, à jeter, où le coup reste coincé dans sa pièce : à leur terme il repart, ou y éclate à ce DR. DPG 30 l.165-167 */
  minuterie?: { rounds: DiceSpec; explosion?: { dr: number } };
  /** La chance sur 100 que l'arme reste chargée et tire au Round suivant. DPG 27 l.17 */
  longFeu?: number;
  /** Ce que la rangée des ratés propres fait de l'arme, de son projectile et de ceux qui l'entourent. LRCC 21 l.137-203 */
  rate?: Pick<IssueDeRate, 'detruite' | 'resteChargee' | 'toucheAffaiblie' | 'souffles' | 'chute' | 'surchauffe'>;
}
type IssueDeRate = NonNullable<ReturnType<typeof ratesPropresDe>>['table']['entries'][number];

/** La table que tire une Maladresse : le Tableau des Oups !, ou une de l'Incident de Tir. CRB 036 l.102 ; DPG 30 l.159 */
export type TableauDeMaladresse = 'oups' | TableDIncident;

/** Une Maladresse encore à tirer sur sa table, au jet du Test qui l'a causée ; `nomme` : la règle qui la cause nomme la table.
 *  LDB 14 l.21-30 ; CRB 036 l.102 ; HEPG 30 l.17 */
export interface MaladresseATirer { tableau: TableauDeMaladresse; jetDuTest: number; nomme?: true }
/** Ce que joue une Maladresse : une table à tirer, ou son Incident de Tir déjà résolu (`incidentDeTir`). */
export type Maladresse = MaladresseATirer | OupsResolved;
/** La Maladresse attend-elle encore son tirage sur un tableau ? */
export const estATirer = (m: Maladresse | null): m is MaladresseATirer => !!m && 'tableau' in m;

/** Une Maladresse = jet d100 raté ET (double (11,22,…,99,00), OU — Doigts amputés, LDB 18 l.249 — chiffre
 *  des unités du jet ∈ [1..fingersLost] si le Test implique une main où `fingersLost` doigts ont été
 *  perdus). `fingersLost` omis/0 = comportement d'origine (LDB 14 l.19). */
export function isFumble(roll: number, success: boolean, fingersLost = 0): boolean {
  if (success) return false;
  if (isDoubleRoll(roll)) return true;
  if (fingersLost <= 0) return false;
  const unit = roll % 10;
  return unit >= 1 && unit <= fingersLost;
}

/** Le jet naturel `jet` d'un Test de Corps à corps fait `arme` en main est-il une Maladresse de `porteur` ? LDB 14 l.19 ;
 *  LDB 62 l.313 ; LDB 18 l.249 */
export function testMaladroit({ roll, success }: { roll: number; success: boolean }, arme: Weapon | undefined, porteur: Combatant | undefined, cat: Catalogue): boolean {
  return isFumble(roll, success, porteur && arme ? maxFingersLostForWeapon(porteur, arme, cat) : 0) || dangerousNine(arme, roll, success, cat);
}

/** LDB 14 l.34 ; LDB 85 l.249 ; LDB 62 l.176 ; AA 78 l.17, l.29 ; #4345 */
export function armeAPoudre(w: Weapon, cat: Catalogue = catalogueDuProcessus()): boolean {
  const groupe = groupeDeLArme(w, cat);
  return groupeAPoudre(groupe, cat) || (!!groupe && porteLeMarqueur('weaponGroup', 'explosive', groupe, cat)) || resolveQualities(w, cat).some((r) => r.caps?.firearm);
}

/** Ce qui cause l'Incident de Tir de l'arme selon ses qualités ; chaque tir l'emporte. ADE I 41 l.99 */
function causeDIncident(arme: Weapon, cat: Catalogue): QualityCapabilities['incidentDeTir'] {
  const causes = resolveQualities(arme, cat).flatMap((r) => r.caps?.incidentDeTir ?? []);
  return causes.includes('chaqueTir') ? 'chaqueTir' : causes[0];
}

/** Chaque tir de l'arme cause-t-il un Incident de Tir, son Test fût-il réussi. ADE I 41 l.99 */
export const incidentAChaqueTir = (arme: Weapon, cat: Catalogue): boolean => causeDIncident(arme, cat) === 'chaqueTir';

/** L'arme explose-t-elle de toute sa Salve sur 00, sa table d'Incidents par Salve cédant à celle de l'Incident de Tir. DPG 24 l.19 */
const exploseDeSaSalve = (arme: Weapon, cat: Catalogue): boolean =>
  !!incidentDeTirDuCoeur(cat).table && resolveQualities(arme, cat).some((r) => r.caps?.explosionDeSalve);

/** Les ratés propres au tir de `arme` : ceux de la munition qu'elle tire, sinon les siens. DPG 30 l.159 ; LRCC 21 l.137-203 */
const ratesPropresDeLArme = (arme: Weapon, cat: Catalogue) => ratesPropresDe(arme.munition, cat) ?? ratesPropresDe(weaponIdentity(arme), cat);

/** Tout tir manqué de `arme` tire-t-il ses ratés, sa Maladresse ou non. LRCC 21 l.167 */
export const rateATousSesEchecs = (arme: Weapon, cat: Catalogue): boolean => ratesPropresDeLArme(arme, cat)?.jets === 'rates';

/** L'Incident de Tir que cause ce jet de Maladresse sous le cœur de `cat` : résolu par le jet même, ou à tirer sur sa
 *  table (`desDOups`) ; `null` hors incident, dont les jets sont ceux des ratés propres (`ratesPropresDeLArme`), sinon de la qualité
 *  `incidentDeTir` de l'arme, sinon ceux du cœur ; `auLoin` : le coup vise au-delà de la Portée moyenne. LDB 14 l.19, l.34 ; CRB 036 l.102 ; DPG 24 l.19 ; DPG 25 l.64 ;
 *  DPG 27 l.42, l.58 ; DPG 30 l.159 ; ADE I 41 l.99 */
export function incidentDeTir(arme: Weapon, jetDeMaladresse: number, cat: Catalogue = catalogueDuProcessus(), auLoin = false): Maladresse | null {
  const propres = ratesPropresDeLArme(arme, cat);
  if (propres) return propres.jets !== 'doubles' || isDoubleRoll(jetDeMaladresse) ? { tableau: propres.tableau, jetDuTest: jetDeMaladresse } : null;
  if (!armeAPoudre(arme, cat)) return null;
  const { jets, table } = incidentDeTirDuCoeur(cat);
  const pair = jetDeMaladresse % 2 === 0;
  const cause = causeDIncident(arme, cat);
  const duCoeur = jets === 'pairs' ? pair : jets === 'doubles' ? isDoubleRoll(jetDeMaladresse) : jets.includes(jetDeMaladresse);
  const incident = !cause ? duCoeur
    : cause === 'auLoin' ? auLoin || duCoeur
    : cause === 'chaqueTir' || (cause === 'doubleZero' ? jetDeMaladresse === 100 : pair && isDoubleRoll(jetDeMaladresse));
  if (!incident) return null;
  const rangeeDeSalve = jetDeMaladresse === 100 && exploseDeSaSalve(arme, cat) ? table?.entries.find((e) => e.explosion) : undefined;
  if (rangeeDeSalve) return { id: rangeeDeSalve.id, roll: jetDeMaladresse, kind: 'misfire', label: rangeeDeSalve.label, explosion: { ...rangeeDeSalve.explosion!, parSalve: true } };
  if (table) return { tableau: 'incidentDeTir', jetDuTest: jetDeMaladresse };
  const { id, label } = oupsMisfire(cat);
  return { id, roll: jetDeMaladresse, kind: 'misfire', label, explosion: { dr: jetDeMaladresse % 10 } };
}

/** L'explosion de `arme` au bout de sa surchauffe, au jet `jet` de sa dernière attaque : la rangée de sa table qui explose. LRC 073 l.51-52 */
export function explosionDeSurchauffe(arme: Weapon, jet: number, cat: Catalogue): OupsResolved {
  const propres = garanti(ratesPropresDeLArme(arme, cat), weaponIdentity(arme), 'table des ratés de l’arme en surchauffe');
  const rangee = garanti(propres.table.entries.find((e) => e.explosion), weaponIdentity(arme), 'rangée qui explose');
  return { ...lireLesOups(rangee.min, { tableau: propres.tableau, jetDuTest: jet }, cat), jetDuTest: jet };
}

/** L'Oups `r` d'une arme en `surchauffe` : son explosion garde les Dégâts de l'arme froide. LRC 073 l.52 */
export const sansLaSurchauffe = (r: OupsResolved, surchauffe: WeaponLoadState['surchauffe']): OupsResolved =>
  (r.explosion && surchauffe ? { ...r, explosion: { ...r.explosion, dr: r.explosion.dr - surchauffe.damage } } : r);

/** La rangée de la table `tableau` de l'Incident de Tir où tombe le dé `die`. CRB 036 l.108-113 */
const rangeeDeLIncident = (die: number, tableau: TableDIncident, cat: Catalogue): IssueDeRate =>
  findTableEntry(garanti(tablesDIncidentDeTir(cat).get(tableau), tableau, 'table de l’Incident de Tir').entries, die);

/** Le DR de l'explosion d'une rangée : le sien, ou le dé des unités du jet `jet` du Test de tir. LDB 14 l.34 ; LRCC 21 l.189 */
export const drDeLExplosion = ({ dr }: NonNullable<IssueDeRate['explosion']>, jet: number): number => (dr === 'unites' ? jet % 10 : dr);

/** Ce que lit le dé `die` tombé sur le tableau de `m`. LDB 14 l.21-30 ; CRB 036 l.108-113 ; LRCC 21 l.137-203 */
export function lireLesOups(die: number, { tableau, jetDuTest: jet }: MaladresseATirer, cat: Catalogue): OupsResolved {
  if (tableau !== 'oups') {
    const { id, label, explosion: touche, degagement, longFeu, minuterie, detruite, resteChargee, toucheAffaiblie, souffles, chute, surchauffe } = rangeeDeLIncident(die, tableau, cat);
    const explosion = touche && { ...touche, dr: drDeLExplosion(touche, jet) };
    const rate = [detruite, resteChargee, toucheAffaiblie, souffles, chute, surchauffe].some((x) => x !== undefined)
      ? { detruite, resteChargee, toucheAffaiblie, souffles, chute, surchauffe } : undefined;
    return { id, roll: die, kind: 'misfire', label, ...(degagement ? { degagement } : {}), ...(longFeu ? { longFeu } : {}), ...(rate ? { rate } : {}),
      ...(minuterie ? { minuterie: { rounds: minuterie, ...(explosion ? { explosion } : {}) } } : explosion ? { explosion } : {}) };
  }
  const { id, kind, label, ops } = findTableEntry(oupsTable(cat), die);
  return { id, roll: die, kind, label, ...(ops ? { ops } : {}) };
}

/** Le jet du Test qui a causé la Maladresse : celui qui touche, et dont le dé des unités donne le DR. LDB 14 l.30, l.34 ;
 *  CRB 036 l.92 ; AA 79 l.48-50 */
export const jetDuTest = (r: Pick<OupsResolved, 'roll' | 'jetDuTest'>): number => r.jetDuTest ?? r.roll;

/** La clé du dé de la table des Incidents par Salve. AA 79 l.44 */
export const CLE_DE_LA_TABLE_DE_SALVE = 'salve-table';

/** La clé du dé de la table de la Maladresse, le premier de sa grappe (`desDOups`). */
export const CLE_TIRAGE = 'tirage';
/** La clé du dé du Tableau des Oups !, où la rangée tirée renvoie. LRCC 21 l.189 */
export const CLE_RENVOI = 'tirage-oups';

/** La table dont la Maladresse `m` attend le dé, et la clé de ce dé ; `null` une fois tirée. LRCC 21 l.189 */
function tirageAttendu(m: MaladresseATirer, des: ReadonlyMap<string, number>, cat: Catalogue): { cle: string; tirage: MaladresseATirer } | null {
  const die = des.get(CLE_TIRAGE);
  if (die === undefined) return { cle: CLE_TIRAGE, tirage: m };
  if (m.tableau === 'oups' || !rangeeDeLIncident(die, m.tableau, cat).oups || des.has(CLE_RENVOI)) return null;
  return { cle: CLE_RENVOI, tirage: { ...m, tableau: 'oups' } };
}

/** Ce que la Maladresse `m` a tiré, `null` tant que son dé n'est pas tombé (`des`). */
export function oupsTire(m: Maladresse, des: ReadonlyMap<string, number>, cat: Catalogue): OupsResolved | null {
  if (!estATirer(m)) return m;
  if (tirageAttendu(m, des, cat)) return null;
  const renvoi = des.get(CLE_RENVOI);
  return { ...lireLesOups(renvoi ?? garanti(des.get(CLE_TIRAGE), CLE_TIRAGE, 'dé de la Maladresse'), renvoi === undefined ? m : { ...m, tableau: 'oups' }, cat), jetDuTest: m.jetDuTest };
}

/** LA LECTURE que la porte fera du dé demandé par la grappe (#1508 T3b-4) : un SEUIL « 1d10 ≥ Indice »
 *  (la Sauvegarde Solide, `LDB 60 l.30`), une TABLE (les Incidents de Tir par Salve, `AA 79 l.44`) ou un RANG (l'allié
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

/** LDB 60 l.30 ; LDB 62 l.260 */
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
 *  - `tirage`      : la table de la Maladresse (LDB 14 l.21-30 ; CRB 036 l.102), puis celle où sa rangée renvoie
 *                    (LRCC 21 l.189) ; les suivants dépendent de la rangée ;
 *  - `cote`        : le côté où dévie le projectile d'un raté latéral (LRCC 21 l.138) ;
 *  - `solide`      : la Sauvegarde Solide (`LDB 60 l.30`), dès qu'une cause au moins casse l'arme —
 *                    Bâclé (`LDB 60 l.50`), Incident de tir (`LDB 14 l.34`) ;
 *  - `salve-table` : une arme à Atout *Salve* tire EN PLUS sur sa table (`AA 79 l.38`), hors `exploseDeSaSalve` (`DPG 24 l.19`) ;
 *  - `long-feu`, puis `degagement` si le coup est perdu : la rangée de l'Incident de Tir qui les porte (`DPG 27 l.16-17`) ;
 *  - `minuterie`  : les Rounds où le coup reste coincé dans sa pièce (`DPG 30 l.165-167`).
 *
 * UNE sauvegarde Solide par Maladresse, lue par chacune de ses causes de cassure (tableau de Salve
 * compris, `AA 79 l.48-50`) : #1508, commentaire du 2026-09-26, « Une sauvegarde par Incident
 * (Recommended) » ; #1764, commentaire du 2026-09-27, « Une par événement (Recommended) ».
 *
 * L'applier sert la PREMIÈRE ; aucune, la Maladresse s'applique.
 */
export function desDOups(c: Combatant, weapon: Weapon, m: Maladresse, des: ReadonlyMap<string, number>, cat: Catalogue): DemandeDeCasse[] {
  const attendu = estATirer(m) && tirageAttendu(m, des, cat);
  if (attendu) return [{ cle: attendu.cle, libelle: t('step.maladresse'), lecture: { kind: 'table', tableId: attendu.tirage.tableau } }];
  const r = garanti(oupsTire(m, des, cat), c.id, 'tirage de la Maladresse');
  const out: DemandeDeCasse[] = [];
  const indice = casseSurMaladresse(weapon, r, cat, des) ? seuilSolide(c, weapon, cat) : null;
  if (indice != null) out.push(deSolide(CLE_SOLIDE, indice, weapon.label));
  if (r.kind === 'misfire' && qualiteACapacite(weapon, 'salvo', cat) && !exploseDeSaSalve(weapon, cat)) out.push({ cle: CLE_DE_LA_TABLE_DE_SALVE, libelle: t('step.salveMisfire', { weapon: weapon.label }), lecture: { kind: 'table', tableId: TABLE_SALVE_MISFIRE } });
  if (r.longFeu) out.push({ cle: CLE_LONG_FEU, spec: { n: 1, sides: 100 }, libelle: t('step.longFeu', { weapon: weapon.label, chance: r.longFeu }), lecture: { kind: 'rang' } });
  if (r.degagement && !(r.longFeu && (des.get(CLE_LONG_FEU) ?? 0) <= r.longFeu)) out.push({ cle: CLE_DEGAGEMENT, spec: r.degagement, libelle: t('step.degagement', { weapon: weapon.label }), lecture: { kind: 'rang' } });
  if (r.rate?.chute?.lateral) out.push({ cle: CLE_COTE, spec: { n: 1, sides: 10 }, libelle: t('step.coteDeLaDeviation', { weapon: weapon.label }), lecture: { kind: 'rang' } });
  if (r.minuterie) out.push({ cle: CLE_MINUTERIE, spec: r.minuterie.rounds, libelle: t('step.minuterie', { weapon: weapon.label }), lecture: { kind: 'rang' } });
  return out.filter((d) => !des.has(d.cle));
}

/** La clé du dé d'un long feu, et celle du dégagement de l'arme. DPG 27 l.16-17 */
const CLE_LONG_FEU = 'long-feu';
const CLE_DEGAGEMENT = 'degagement';
const CLE_MINUTERIE = 'minuterie';
/** La clé du dé du côté où dévie un projectile. LRCC 21 l.138 */
export const CLE_COTE = 'cote';

/** Ce que l'Incident de Tir `r` laisse de la charge de l'arme, ses dés tombés : le coup encore en chambre, coincé sous sa
 *  `minuterie`, ou l'arme à recharger, en ces Actions quand il les fixe. CRB 036 l.112 ; DPG 27 l.16-17 ; DPG 30 l.165-167 ; LRCC 21 l.203 */
export function chargeApresIncident(r: OupsResolved, des: ReadonlyMap<string, number>): 'chargee' | { minuterie: MinuterieDePiece } | { degagement: number | undefined } {
  if (r.minuterie) return { minuterie: { rounds: garanti(des.get(CLE_MINUTERIE), CLE_MINUTERIE, 'dé de la minuterie'), ...(r.minuterie.explosion ? { explosion: { ...r.minuterie.explosion } } : {}) } };
  return r.rate?.resteChargee || (r.longFeu && (des.get(CLE_LONG_FEU) ?? 0) <= r.longFeu) ? 'chargee' : { degagement: des.get(CLE_DEGAGEMENT) };
}

/** Les touches de l'explosion `r` : une, ou une par tir de Salve restant dans l'arme, une au moins. DPG 24 l.19 */
export const touchesDeLExplosion = (r: OupsResolved, salveRestante: number): number => (r.explosion?.parSalve ? Math.max(1, salveRestante) : 1);

/** L'explosion `r` de `arme` touche-t-elle chaque servant à une Localisation tirée. DPG 24 l.9 */
export const exploseAuHasard = (arme: Weapon, r: OupsResolved, cat: Catalogue): boolean =>
  !!r.explosion && !!incidentDeTirDuCoeur(cat).equipeAuHasard && !!qualiteACapacite(arme, 'crewedTeam', cat);

/** La clé de LA Sauvegarde Solide d'une Maladresse — celle que chaque cause de cassure lit. */
export const CLE_SOLIDE = 'solide';

/** LDB 60 l.50 ; LDB 14 l.34 ; CRB 036 l.113 ; AA 79 l.48-50 ; EW 19 l.99-101 ; LRCC 21 l.201 */
export function casseSurMaladresse(weapon: Weapon, r: OupsResolved, cat: Catalogue = catalogueDuProcessus(), des?: ReadonlyMap<string, number>): boolean {
  const salve = des?.get(CLE_DE_LA_TABLE_DE_SALVE);
  return !!qualiteACapacite(weapon, 'casseSurMaladresse', cat) || !!r.explosion || !!r.rate?.detruite || (salve !== undefined && lireSalveMisfire(salve, 0, cat).destroyed);
}

/** LDB 60 l.30 ; LDB 62 l.278 */
export function desDeBrisDeLame(porteur: Combatant, weapon: Weapon, cat: Catalogue = catalogueDuProcessus()): DemandeDeCasse[] {
  const indice = seuilSolide(porteur, weapon, cat);
  return indice == null ? [] : [deSolide('piege-a-lame-solide', indice, weapon.label)];
}
