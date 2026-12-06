/** Ivresse : Résistance à l'alcool, Tableau d'Ivresse, dessoûlage. LDB 09 l.471-487 */
import type { Combatant } from './types';
import { RNG, rollDice } from './dice';
import { findTableEntry } from './tables';
import type { GameOp } from './ops';
import {
  addClockCondition,
  removeActiveEffects,
} from './conditions';
import { deDeTirageDe, rangeesDe, type RangeeDe } from '../data/schemas/rangees';
import type * as ivresse from '../data/schemas/defs/drunkenness';
import { t } from '../i18n';
import { nomDe } from './nom';
import { entreeDeFait, type Applique } from './faits';
import { campOf } from './relations';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { garanti } from '../lib/garanti';

export { DRUNK_CARACS, alcoholFailures, drunkPenalty, drunkCharPenalties, penaliteDIvresse } from './passifsDIvresse';

/** État d'ivresse d'un personnage (absent = sobre). */
export interface DrunkState {
  /** Tests de Résistance à l'alcool ratés (−10/échec aux DRUNK_CARACS, plafond −30). */
  failedTests: number;
  /** Seuil d'Ivresse franchi (échecs ≥ BE) : un résultat du Tableau d'Ivresse a été tiré. */
  drunk?: boolean;
  /** id du résultat d'Ivresse tiré (`drunkenness.json`). */
  result?: string;
}

/** Entrée du Tableau d'Ivresse. */
type DrunkEntry = RangeeDe<typeof ivresse>;
/** Le document du Tableau d'Ivresse au catalogue `cat`. */
const tableauDIvresse = (cat: Catalogue) => garanti(cat['drunkenness.json'], 'drunkenness.json', 'document drunkenness.json');

/** La rangée `id` du Tableau d'Ivresse au catalogue `cat`. */
export function rangeeDIvresse(id: string, cat: Catalogue = catalogueDuProcessus()): DrunkEntry {
  return garanti(entreeDe('drunkenness', id, cat), id, 'rangée du Tableau d’Ivresse');
}

/** Ivre (seuil BE d'échecs franchi) ? */
export function isDrunk(c: Combatant): boolean {
  return c.drunk?.drunk === true;
}

/** Un Test de Résistance à l'alcool raté par `c`, de Bonus d'Endurance `be` : un échec de plus, et au seuil la rangée du
 *  Tableau d'Ivresse tirée (`applyDrunkResult`). Mute `c`, verse le fait à `a`, rend les ops de la rangée tirée, que
 *  l'appelant joue. LDB 09 l.475 */
export function applyAlcoholTest(c: Combatant, be: number, rng: RNG, a: Applique, cat: Catalogue = catalogueDuProcessus()): GameOp[] {
  const s: DrunkState = c.drunk ?? { failedTests: 0 };
  s.failedTests += 1;
  c.drunk = s;
  const fait = { genre: 'ivresse', cible: c.id, camp: campOf(c), valeur: 1, total: s.failedTests } as const;
  if (s.drunk || s.failedTests < Math.max(1, be)) {
    a.push(entreeDeFait(c, fait));
    return [];
  }
  const entry = applyDrunkResult(c, rng, cat);
  a.push(entreeDeFait(c, { ...fait, ivre: entry.id }));
  return entry.ops ?? [];
}

/** Passe le personnage Ivre : tire le dé du Tableau d'Ivresse (`die`) et enregistre le résultat (`c.drunk`).
 *  La MÉCANIQUE (Bravoure → +20 Calme ; « meilleur ami » → ignore Préjugés/Animosités ; « tous » →
 *  Animosité (Tout le monde)) est `entry.ops` (`GameOp[]` de `drunkenness.json`) — RENDUE, pas exécutée
 *  ici (cf. en-tête) ; c'est `applyAlcoholTest`/l'appelant qui la joue via `applyOps`. La gueule de bois
 *  et le risque d'Empoisonné du résultat « blackout » restent résolus au dessoûlage (`soberUpDissipate`, `soberUpHangover`). Mute `c`. */
export function applyDrunkResult(c: Combatant, rng: RNG, cat: Catalogue = catalogueDuProcessus()): DrunkEntry {
  const tableau = tableauDIvresse(cat);
  const entry = findTableEntry(rangeesDe<typeof ivresse>(tableau), rollDice(deDeTirageDe<typeof ivresse>(tableau), rng));
  const s = c.drunk ?? { failedTests: 0 };
  s.drunk = true;
  s.result = entry.id;
  c.drunk = s;
  // 'staggering' : `drunkStaggers`, #6181 ; 'blackout' résolu au dessoûlage.
  return entry;
}

/** Résultat d'Ivresse « la pièce tourne » (l.481) : le tour n'autorise QUE Mouvement OU Action, pas les
 *  deux. #6181 */
export function drunkStaggers(c: Combatant): boolean {
  return c.drunk?.result === 'piece-tourne';
}

/** Id des ActiveEffect d'ivresse : posé par l'op d'alcool (`applyOps`), retiré au dessoûlage. */
export const EFFET_D_IVRESSE = 'ivresse';

/** 1ᵉʳ Test du dessoûlage (l.485) : le DR fixe la dissipation (10 − DR h). Lève l'état d'Ivresse et retire
 *  les ActiveEffect d'ivresse (marqués `effectId:'ivresse'` — identité, jamais le libellé). `{ log: [] }`
 *  si le combattant n'était pas ivre (no-op). Mute `c`. */
export function soberUpDissipate(c: Combatant, drDissipation: number, cat: Catalogue = catalogueDuProcessus()): { log: string[] } {
  if (!c.drunk) return { log: [] };
  const dissipH = Math.max(0, 10 - drDissipation);
  removeActiveEffects(c, (e) => e.effectId === EFFET_D_IVRESSE, undefined, cat);
  c.drunk = undefined;
  return { log: [t('drunk.soberUp', { name: nomDe(c), h: dissipH })] };
}

/** 2ᵉ Test du dessoûlage (l.485) : le DR fixe la gueule de bois, posée ici : Exténué à durée d'horloge
 *  (`addClockCondition`, purgée à l'entretien) pendant 5 − DR h. `now` = minute `gameTime`. Mute `c`. */
export function soberUpHangover(c: Combatant, now: number, drHangover: number, cat: Catalogue = catalogueDuProcessus()): { log: string[] } {
  const hangoverH = Math.max(1, 5 - drHangover);
  addClockCondition(c, 'extenue', 1, now + hangoverH * 60, cat);
  return { log: [t('drunk.hangover', { name: nomDe(c), h: hangoverH })] };
}
