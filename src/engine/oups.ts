/**
 * Maladresses — LDB 14 l.19 (Tableau des Oups !, LDB 14 l.21-30) ; Incident de Tir, LDB 14 l.34.
 */
import { rollDice, RNG, type DiceSpec } from './dice';
import { findTableEntry } from './tables';
import { isDoubleRoll } from './tests';
import { Combatant, Weapon } from './types';
import { groupeDeLArme } from '../data';
import { groupeAPoudre } from './weaponGroup';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { oupsTable, oupsMisfire, oupsDie, type OupsKind } from '../data/schemas/catalogue/oups';
import { resolveQualities, hasQuality, isUnbreakable } from './qualities/dispatch';
import { solideSaveThreshold, sauvegardeImperdable } from './weaponDamage';
import { TABLE_SALVE_MISFIRE } from './artilleryMisfire';
import type { DemandeDe } from './ops';
import { formatWardSave, type SourceDeSauvegarde } from './traits/dispatch';
import { t } from '../i18n';
import { objetSourceDeLArme } from './weaponLoad';

export interface OupsResolved {
  roll: number;
  kind: OupsKind | 'misfire';
  label: string;
  /** Modificateur de l'Action suivante, lu sur la bande (`OupsEntry.mod`). */
  mod?: number;
}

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

/** L'arme est-elle « à Poudre noire, mécanique ou explosive » ? Son Groupe (`groupeDeLArme`) à poudre
 *  (`groupeAPoudre`) ou `explosifs`, ou une qualité à capacité `firearm`. Lu par l'Incident de Tir et
 *  l'effroi Nerveux. LDB 14 l.34 ; LDB 85 l.249 ; LDB 62 l.178 ; AA 10 l.150, l.165 ; #4345 */
export function armeAPoudre(w: Weapon): boolean {
  const groupe = groupeDeLArme(w);
  return groupeAPoudre(groupe) || groupe === 'explosifs' || resolveQualities(w).some((r) => r.caps?.firearm);
}

/** L'Incident de Tir de cette Maladresse, lu sur le jet du Test de combat qui l'a produite (sa parité,
 *  son dé des unités), ou `null` : la Maladresse va au Tableau des Oups !. LDB 14 l.19, l.34 */
export function incidentDeTir(arme: Weapon, jetDeMaladresse: number, cat: Catalogue = catalogueDuProcessus()): OupsResolved | null {
  if (!armeAPoudre(arme) || jetDeMaladresse % 2 !== 0) return null;
  return { roll: jetDeMaladresse, kind: 'misfire', label: oupsMisfire(cat).label };
}

/** Tire sur le Tableau des Oups !. LDB 14 l.21-30 */
export function rollOups(rng: RNG, cat: Catalogue = catalogueDuProcessus()): OupsResolved {
  const roll = rollDice(oupsDie(cat), rng);
  const entry = findTableEntry(oupsTable(cat), roll);
  return { roll, kind: entry.kind, label: entry.label, ...(entry.mod !== undefined ? { mod: entry.mod } : {}) };
}

/** LA LECTURE que la porte fera du dé demandé par la grappe (#1508 T3b-4) : un SEUIL « 1d10 ≥ Indice »
 *  (la Sauvegarde Solide, `LDB 60 l.30`) ou une TABLE (les Incidents de Tir par Salve, `AA 10 l.270`).
 *  Le moteur DIT la lecture ; la porte sait seule ouvrir l'étape qui la porte. */
export type LectureDeCasse =
  | { kind: 'seuil'; indice: number; source: SourceDeSauvegarde }
  | { kind: 'table'; tableId: string };

/** UN dé de la grappe d'une casse d'arme — `DemandeDe` (forme du canal op → porte) + sa LECTURE. Lu en
 *  TABLE, il ne porte aucun dé : sa table est le seul porteur du sien (`noyau/cascade.TableStepDef.die`, #1667). */
export type DemandeDeCasse =
  | (DemandeDe & { lecture: Extract<LectureDeCasse, { kind: 'seuil' }> })
  | (Omit<DemandeDe, 'spec'> & { spec?: never; lecture: Extract<LectureDeCasse, { kind: 'table' }> });

/** La qualité qui OFFRE la sauvegarde contre la cassure instantanée (`LDB 60 l.30`) — id STABLE. */
export const SOURCE_SOLIDE: SourceDeSauvegarde = Object.freeze({ kind: 'qualite', id: 'solide' }); // #2097

const D10_SOLIDE: DiceSpec = Object.freeze({ n: 1, sides: 10 }); // #2097

/** Le SEUIL de la Sauvegarde Solide de l'arme TENUE (`LDB 60 l.30`), ou `null` quand aucun dé n'est à
 *  jouer : arme non Solide, Incassable (`LDB 62 l.262`), ou objet source DÉJÀ détruit. L'`ItemInstance`
 *  SOURCE fait foi, comme à l'usure (`combatFlow.wearActiveWeapon`), qui décide sur ces mêmes faits. */
function seuilSolide(c: Combatant, weapon: Weapon): number | null {
  const it = objetSourceDeLArme(c, weapon);
  const source = it ?? weapon;
  if (isUnbreakable(source) || it?.destroyed) return null;
  const thr = solideSaveThreshold(weapon);
  // Un seuil imperdable ne DEMANDE pas de dé : un dé qui ne décide rien ne s'ouvre pas (`LDB 60 l.30`).
  return thr != null && sauvegardeImperdable(thr) ? null : thr;
}

/** Le porteur MISE UN OBJET : l'étape le NOMME, sans quoi un héros à deux armes ne sait pas laquelle
 *  son dé décide (le journal ne le dit qu'après coup). Le libellé est de l'AFFICHAGE ; la clé (`cle`)
 *  reste l'identité de la demande. */
const deSolide = (cle: string, indice: number, arme: string): DemandeDeCasse =>
  ({ cle, spec: D10_SOLIDE, libelle: t('step.sauvegardeSolide', { weapon: arme }), lecture: { kind: 'seuil', indice, source: SOURCE_SOLIDE } });

/** LA LIGNE de journal d'une Sauvegarde Solide (`LDB 60 l.30`) — ÉCRITURE UNIQUE de ses issues : le dé
 *  lu en seuil (`de`), ou le seuil imperdable, qui n'ouvre aucun dé (`de` absent). */
export function ligneDeSolide(arme: string, seuil: { indice: number; source: SourceDeSauvegarde }, de?: number): string {
  const trait = formatWardSave(seuil.source, seuil.indice);
  if (de == null) return t('cf.solideImperdable', { weapon: arme, trait });
  return t(de >= seuil.indice ? 'cf.solideResiste' : 'cf.solideSeBrise', { weapon: arme, roll: de, trait });
}

/**
 * LES DÉS QUE CETTE MALADRESSE DEMANDE À LA PORTE (#1508 T3b-4) — PURE et ORDONNÉE ; toutes ses
 * demandes sont connaissables d'emblée, aucune ne dépend d'un dé déjà tombé.
 *
 *  - `solide`      : la Sauvegarde Solide (`LDB 60 l.30`), dès qu'une cause au moins casse l'arme —
 *                    Bâclé (`LDB 60 l.50`), Incident de tir (`LDB 14 l.34`) ;
 *  - `salve-table` : une arme à Atout *Salve* tire EN PLUS sur sa table (`AA 10 l.264`).
 *
 * UNE sauvegarde Solide par Maladresse, lue par chacune de ses causes de cassure (tableau de Salve
 * compris, `AA 10 l.274-276`) : #1508, commentaire du 2026-09-26, « Une sauvegarde par Incident
 * (Recommended) » ; #1764, commentaire du 2026-09-27, « Une par événement (Recommended) ».
 *
 * L'applier prend la PREMIÈRE non servie par les dés tombés ; toutes servies, la Maladresse s'applique.
 */
export function desDOups(c: Combatant, weapon: Weapon, r: OupsResolved): DemandeDeCasse[] {
  const out: DemandeDeCasse[] = [];
  const indice = casseSurMaladresse(weapon, r) ? seuilSolide(c, weapon) : null;
  if (indice != null) out.push(deSolide(CLE_SOLIDE, indice, weapon.label));
  if (r.kind === 'misfire' && hasQuality(weapon, 'salve')) out.push({ cle: 'salve-table', libelle: t('step.salveMisfire', { weapon: weapon.label }), lecture: { kind: 'table', tableId: TABLE_SALVE_MISFIRE } });
  return out;
}

/** La clé de LA Sauvegarde Solide d'une Maladresse — celle que chaque cause de cassure lit. */
export const CLE_SOLIDE = 'solide';

/** Cette Maladresse casse-t-elle l'arme ? Bâclé (`LDB 60 l.50`) ou Incident de tir (`LDB 14 l.34`). */
export function casseSurMaladresse(weapon: Weapon, r: OupsResolved): boolean {
  return hasQuality(weapon, 'bacle') || r.kind === 'misfire';
}

/**
 * LE DÉ de la Sauvegarde Solide d'une lame que le Piège-lame BRISE (`LDB 62 l.280` : « à moins qu'elle
 * ne possède l'Atout Incassable » ; `LDB 60 l.30` nomme justement la Lame piégée comme la source de
 * cassure instantanée contre laquelle Solide sauve). MÊME lecture, MÊME forme que la grappe d'une
 * Maladresse : une seule écriture de la sauvegarde d'un objet. `[]` = aucun dé à jouer.
 */
export function desDeBrisDeLame(porteur: Combatant, weapon: Weapon): DemandeDeCasse[] {
  const indice = seuilSolide(porteur, weapon);
  return indice == null ? [] : [deSolide('piege-a-lame-solide', indice, weapon.label)];
}
