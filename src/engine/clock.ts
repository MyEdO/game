/** EDO 84 l.5, l.9, l.11-22, l.24-39, l.51-229 */
import type { z } from 'zod';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { collectionDuCatalogue, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import type { IconId } from '../data/schemas/icons';
import type { DureeEnJours, PeriodeDHorloge } from '../data/schemas/grammaire/valeurs/durees';
import type { JourDuCalendrier } from '../data/schemas/grammaire/valeurs/plages';
import type { Id } from '../data/schemas/grammaire/ref';
import type { creneauHoraireSchema } from '../data/schemas/grammaire/mecanique/conditions';
import { findTierEntry } from './tables';
import { garanti } from '../lib/garanti';
import { memoParIdentite } from '../lib/memoParIdentite';

/** EDO 84 l.11-22 ; MDG 80 l.5 */
export function joursParSemaine(cat: Catalogue = catalogueDuProcessus()): number {
  return collectionDuCatalogue('calendarWeekdays', cat).length;
}

/** Convertit une durée déclarée en jours, en semaines ou en années vers des jours. */
export function dureeEnJours(duree: DureeEnJours, cat: Catalogue = catalogueDuProcessus()): number {
  if (typeof duree === 'number') return duree;
  return 'semaines' in duree ? duree.semaines * joursParSemaine(cat) : duree.ans * daysPerYear(cat);
}

/** Nombre de semaines entières dans une durée en jours. */
export function semainesCompletes(jours: number, cat: Catalogue = catalogueDuProcessus()): number {
  return Math.floor(jours / joursParSemaine(cat));
}

/** Cette durée en jours se termine-t-elle au terme d'une semaine entière ? */
export function termineUneSemaine(jours: number, cat: Catalogue = catalogueDuProcessus()): boolean {
  return jours > 0 && jours % joursParSemaine(cat) === 0;
}

/** Le nombre de minutes d'un jour de l'horloge. */
export const MINUTES_PER_DAY = 24 * 60;

/** Durée en minutes d'une semaine impériale. */
export function minutesParSemaine(cat: Catalogue = catalogueDuProcessus()): number {
  return joursParSemaine(cat) * MINUTES_PER_DAY;
}

/** L'année impériale de la minute 0 de l'horloge, quand le jour qui ouvre l'année ne dit pas la sienne (`annee`). */
export const EPOCH_YEAR = 2512;

/** Un « slot de jour » de l'année : soit un jour intercalaire (par id), soit un mois (par id) et son jour. */
type YearSlot = { intercalaire: string } | { mois: string; jour: number };

/** Recalcule la structure de l'année depuis les tables de DONNÉE (mois + intercalaires). */
const yearData = memoParIdentite((cat: Catalogue) => {
  const mois = collectionDuCatalogue('calendarMonths', cat);
  const intercalaires = collectionDuCatalogue('calendarIntercalary', cat);
  const slots: YearSlot[] = [];
  const inter = (after?: string) => intercalaires.filter((i) => i.afterMonth === after);
  for (const i of inter()) slots.push({ intercalaire: i.id });
  for (const { id, jours } of mois) {
    for (let d = 1; d <= jours; d++) slots.push({ mois: id, jour: d });
    for (const i of inter(id)) slots.push({ intercalaire: i.id });
  }
  // EDO 84 l.51-229
  const monthDaysBeforeSlot: number[] = [];
  let c = 0;
  for (const slot of slots) { monthDaysBeforeSlot.push(c); if (!('intercalaire' in slot)) c++; }
  return {
    slots,
    epoque: inter().find((i) => i.annee !== undefined)?.annee ?? EPOCH_YEAR,
    monthDaysBeforeSlot,
    daysPerYear: slots.length,
    monthDaysPerYear: mois.reduce((s, m) => s + m.jours, 0),
  };
});

/** Nombre de jours dans l'année impériale. */
export const daysPerYear = (cat: Catalogue = catalogueDuProcessus()): number => yearData(cat).daysPerYear;

/** Entrée nommée d'un dataset du calendrier (`calendarMonths`, `calendarIntercalary`, `calendarWeekdays`). */
export interface NomDuCalendrier { id: string; nom: string }

/** Date impériale : un jour intercalaire est hors du mois et du cycle hebdomadaire (EDO 84 l.51-229). */
export type ImperialDate = { annee: number; heure: number; minute: number } & (
  | { intercalaire: NomDuCalendrier; mois: null; jour: null; semaine: null }
  | { intercalaire: null; mois: NomDuCalendrier; jour: number; semaine: NomDuCalendrier }
);

/** Forme d'entrée de `fromDate` : id du mois et jour compté de 1, ou id d'intercalaire. */
export type DateDuCalendrier = { annee: number; heure: number; minute: number } & ({ mois: string; jour: number } | { intercalaire: string });

const nomDuCalendrier = (e: { id: string; label: string }): NomDuCalendrier => ({ id: e.id, nom: e.label });

/** Le rang dans l'année (`yearData().slots`) du jour de la minute `minutes`. */
const jourDeLAnnee = (minutes: number, yd: ReturnType<typeof yearData>): number =>
  ((Math.floor(minutes / MINUTES_PER_DAY) % yd.daysPerYear) + yd.daysPerYear) % yd.daysPerYear;

/** Minutes depuis l'époque → date impériale. */
export function toDate(minutes: number, cat: Catalogue = catalogueDuProcessus()): ImperialDate {
  const yd = yearData(cat);
  const totalDays = Math.floor(minutes / MINUTES_PER_DAY);
  const minOfDay = minutes - totalDays * MINUTES_PER_DAY;
  const annee = yd.epoque + Math.floor(totalDays / yd.daysPerYear);
  const dayOfYear = jourDeLAnnee(minutes, yd);
  const slot = yd.slots[dayOfYear];
  const base = { annee, heure: Math.floor(minOfDay / 60), minute: minOfDay % 60 };
  if ('intercalaire' in slot) {
    const inter = garanti(entreeDe('calendarIntercalary', slot.intercalaire, cat), slot.intercalaire, 'jour intercalaire');
    return { ...base, intercalaire: nomDuCalendrier(inter), mois: null, jour: null, semaine: null };
  }
  const weekdays = collectionDuCatalogue('calendarWeekdays', cat);
  const week = weekdays.length;
  const monthDaysElapsed = (annee - yd.epoque) * yd.monthDaysPerYear + yd.monthDaysBeforeSlot[dayOfYear];
  const semaine = nomDuCalendrier(weekdays[((monthDaysElapsed % week) + week) % week]);
  const mois = garanti(entreeDe('calendarMonths', slot.mois, cat), slot.mois, 'mois du calendrier');
  return { ...base, intercalaire: null, mois: nomDuCalendrier(mois), jour: slot.jour, semaine };
}

/** Le rang du mois impérial des minutes `minutes`, un de plus à chaque mois qui commence ; un jour intercalaire est du mois
 *  qui le précède. */
export function rangDuMois(minutes: number, cat: Catalogue = catalogueDuProcessus()): number {
  const { slots } = yearData(cat);
  const { annee } = toDate(minutes, cat);
  const ouvert = slots.slice(0, jourDeLAnnee(minutes, yearData(cat)) + 1).flatMap((slot) => ('mois' in slot ? [slot.mois] : [])).pop();
  const mois = collectionDuCatalogue('calendarMonths', cat);
  return annee * mois.length + mois.findIndex((m) => m.id === ouvert);
}

/** Date impériale → minutes depuis l'époque (inverse de toDate). */
export function fromDate(d: DateDuCalendrier, cat: Catalogue = catalogueDuProcessus()): number {
  const yd = yearData(cat);
  const dayOfYear = yd.slots.findIndex((s) =>
    'intercalaire' in d ? 'intercalaire' in s && s.intercalaire === d.intercalaire
      : 'mois' in s && s.mois === d.mois && s.jour === d.jour,
  );
  const totalDays = (d.annee - yd.epoque) * yd.daysPerYear + dayOfYear;
  return totalDays * MINUTES_PER_DAY + d.heure * 60 + d.minute;
}

/** Une période de l'année qui s'ouvre au jour `debut`. */
export interface PeriodeDeLAnnee { debut: JourDuCalendrier }

/** La période en cours à la minute `minutes` : celle des `periodes` dont le début est le plus récent, cyclique sur
 *  l'année ; un jour intercalaire tombe dans celle du jour qui le précède (ordre des jours de l'année). */
export function periodeALaDate<P extends PeriodeDeLAnnee>(minutes: number, periodes: readonly P[], cat: Catalogue = catalogueDuProcessus()): P {
  const yd = yearData(cat);
  const jour = jourDeLAnnee(minutes, yd);
  const ouvertures = periodes.map((p) => {
    const rang = yd.slots.findIndex((s) => 'mois' in s && s.mois === p.debut.mois && s.jour === p.debut.jour);
    if (rang < 0) throw new Error(`periodeALaDate : le début ${p.debut.jour}/${p.debut.mois} n'est pas un jour du calendrier.`);
    return { p, rang };
  }).sort((a, b) => b.rang - a.rang);
  return garanti(ouvertures.find((o) => o.rang <= jour) ?? ouvertures[0], 'periodeALaDate', 'période de l’année').p;
}

/** « 30 Jahrdrung 2512 CI » ou « Hexenstag 2512 CI » (intercalaire). */
export const jourImperial = (d: ImperialDate): string =>
  (d.intercalaire ? `${d.intercalaire.nom} ${d.annee} CI` : `${d.jour} ${d.mois.nom} ${d.annee} CI`);

/** « 14:30 ». */
export const heureImperiale = (d: ImperialDate): string => `${String(d.heure).padStart(2, '0')}:${String(d.minute).padStart(2, '0')}`;

/** « 30 Jahrdrung 2512 CI · 14:30 » ou « Hexenstag 2512 CI · 08:00 » (intercalaire). */
export function formatImperial(minutes: number, cat: Catalogue = catalogueDuProcessus()): string {
  const d = toDate(minutes, cat);
  return `${jourImperial(d)} · ${heureImperiale(d)}`;
}

/** « Festag · 30 Jahrdrung 2512 CI », ou « Hexenstag 2512 CI » (un intercalaire est hors de la semaine). */
export function formatJourImperial(minutes: number, cat: Catalogue = catalogueDuProcessus()): string {
  const d = toDate(minutes, cat);
  return d.semaine ? `${d.semaine.nom} · ${jourImperial(d)}` : jourImperial(d);
}

/** Début de la campagne (EiS) : dernier jour de Jahrdrung 2512, 08:00 (« fin Jahrdrung », année défaut WFRP4). */
export function campaignStart(cat: Catalogue = catalogueDuProcessus()): number {
  const mois = collectionDuCatalogue('calendarMonths', cat);
  const jahrdrung = mois[1];
  return jahrdrung ? fromDate({ annee: yearData(cat).epoque, mois: jahrdrung.id, jour: jahrdrung.jours, heure: 8, minute: 0 }, cat) : 0;
}

// ─── Phases du jour (#T1c) ─── affichage riche, découplé de l'obscurité mécanique ───
/** L'id d'une phase du jour. */
export type DayPhaseId = Id<'phaseDuJour'>;
/** Une phase du jour telle que l'horloge l'affiche. */
export interface DayPhase { id: DayPhaseId; label: string; icon: IconId; isNight: boolean; }

/** Heure de début d'une phase ancre, résolue par son id. */
export function ancreDePhase(phases: readonly { id: string; seuil: number }[], id: DayPhaseId): number {
  const phase = phases.find((p) => p.id === id);
  if (!phase) {
    throw new Error(
      `clock: phase d'ancre « ${id} » absente de calendarPhases.json (ids présents : ` +
        `${phases.map((p) => p.id).join(', ') || '(aucun)'}).`,
    );
  }
  return phase.seuil;
}

/** Fenêtre d'OBSCURITÉ mécanique (combat −20 tir / rendu sombre), DÉCOUPLÉE des phases d'affichage.
 *  [start,end) en minutes-de-jour ; enjambe minuit (22:00 → 05:00). Scalaire de config. */
export const NIGHT_WINDOW = { start: 22 * 60, end: 5 * 60 } as const;

const minuteOfDay = (minutes: number) => ((minutes % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;

/** Un créneau de la journée (`creneauHoraireSchema`) : depuis une heure comprise, jusqu'à une autre exclue, chacune facultative. */
export type CreneauHoraire = z.output<ReturnType<typeof creneauHoraireSchema>>;

/** La minute `minutes` tombe-t-elle dans le créneau `c` ? PUR. */
export function dansLeCreneau(minutes: number, c: CreneauHoraire, cat: Catalogue): boolean {
  const m = minuteOfDay(minutes);
  return (!c.mois || c.mois.includes(toDate(minutes, cat).mois?.id as (typeof c.mois)[number]))
    && !(c.afterHour !== undefined && m < c.afterHour * 60 + (c.afterMinute ?? 0))
    && !(c.beforeHour !== undefined && m >= c.beforeHour * 60 + (c.beforeMinute ?? 0));
}

/** Obscurité ? (seul seuil mécanique). Vrai si l'heure du jour ∈ NIGHT_WINDOW (qui enjambe minuit). */
export function isNight(minutes: number): boolean {
  const m = minuteOfDay(minutes);
  return m >= NIGHT_WINDOW.start || m < NIGHT_WINDOW.end;
}

/** Les minutes de ]`depuis`, `jusqua`] où s'ouvre une nuit que l'astre `astre` passe plein (`astres.json`, `pleine`), dans l'ordre. EDO 84 l.9 ; VDM 85 l.29 */
export function nuitsDePleineLune(astre: string, depuis: number, jusqua: number, cat: Catalogue): number[] {
  const fetes = entreeDe('astres', astre, cat)?.pleine ?? [];
  const [premiere, derniere] = [toDate(depuis, cat).annee, toDate(jusqua, cat).annee];
  return Array.from({ length: derniere - premiere + 1 }, (_, i) => premiere + i)
    .flatMap((annee) => fetes.map((intercalaire) => fromDate({ annee, intercalaire, heure: 0, minute: NIGHT_WINDOW.start }, cat)))
    .filter((nuit) => nuit > depuis && nuit <= jusqua).sort((a, b) => a - b);
}

/** L'astre `astre` est-il plein à la minute `minute`, de nuit ? EDO 84 l.9 */
export const enPleineLune = (astre: string, minute: number, cat: Catalogue): boolean =>
  isNight(minute) && nuitsDePleineLune(astre, minute - (MINUTES_PER_DAY - NIGHT_WINDOW.start + NIGHT_WINDOW.end), minute, cat).length > 0;

/** Phase d'affichage pour une heure donnée (`findTierEntry`) ; avant le plus bas palier, la phase du
 *  plus HAUT, qui enjambe minuit. */
export function dayPhase(minutes: number, cat: Catalogue = catalogueDuProcessus()): DayPhase {
  const phases = collectionDuCatalogue('calendarPhases', cat) as readonly { id: DayPhaseId; seuil: number; label: string; icon: IconId }[];
  const chosen = findTierEntry(phases, minuteOfDay(minutes)) ?? findTierEntry(phases, Number.POSITIVE_INFINITY)!;
  return { id: chosen.id, label: chosen.label, icon: chosen.icon, isNight: isNight(minutes) };
}

/** Minutes à avancer pour atteindre la PROCHAINE occurrence (toujours en avant) de l'heure-du-jour
 *  cible. 0 si on y est déjà. Le temps ne recule jamais (« tout est horodaté »). */
export function minutesUntilNext(currentMinutes: number, targetMinuteOfDay: number): number {
  return (minuteOfDay(targetMinuteOfDay) - minuteOfDay(currentMinutes) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
}

/** Heure de l'aube (minutes-de-jour) — fin d'une nuit de sommeil ; cible du « Dormir ». */
export function dawnMinute(cat: Catalogue = catalogueDuProcessus()): number {
  return ancreDePhase(collectionDuCatalogue('calendarPhases', cat), 'aube');
}

/** Minutes jusqu'à la prochaine aube ; à l'aube pile, un jour plein. LDB 47 l.309 */
export const minutesJusquALAube = (now: number, cat: Catalogue = catalogueDuProcessus()): number => minutesUntilNext(now, dawnMinute(cat)) || MINUTES_PER_DAY;

/** Minutes de `n` semaines, mois ou années du calendrier depuis `now` : au même jour, à la même heure, d'un mois ou d'une année
 *  plus loin, au dernier jour d'un mois plus court ; un jour intercalaire est du mois qui le précède (`rangDuMois`). EDO 84 l.51-229 */
export function minutesDeCalendrier(now: number, unite: 'weeks' | 'months' | 'years', n: number, cat: Catalogue = catalogueDuProcessus()): number {
  if (unite === 'weeks') return n * minutesParSemaine(cat);
  const date = toDate(now, cat);
  const { heure, minute } = date;
  if (unite === 'years') {
    const an = { annee: date.annee + n, heure, minute };
    return fromDate(date.intercalaire ? { ...an, intercalaire: date.intercalaire.id } : { ...an, mois: date.mois.id, jour: date.jour }, cat) - now;
  }
  const mois = collectionDuCatalogue('calendarMonths', cat);
  const rang = rangDuMois(now, cat) + n;
  const index = ((rang % mois.length) + mois.length) % mois.length;
  return fromDate({ annee: Math.floor(rang / mois.length), mois: mois[index].id, jour: Math.min(date.jour ?? mois[index].jours, mois[index].jours), heure, minute }, cat) - now;
}

/** Minutes jusqu'au début du prochain des jours intercalaires `fetes` ; le jour même, celui qui suit. EDO 84 l.51-229 */
export function minutesJusquALaFete(now: number, fetes: readonly string[], cat: Catalogue = catalogueDuProcessus()): number {
  const { annee } = toDate(now, cat);
  const debuts = fetes.flatMap((intercalaire) => [annee, annee + 1].map((an) => fromDate({ annee: an, intercalaire, heure: 0, minute: 0 }, cat)));
  return Math.min(...debuts.filter((debut) => debut > now)) - now;
}

/** Le jour de la dernière aube passée à la minute `minute` ; sous un calendrier sans aube, le jour de cette minute. */
export function jourDeLaDerniereAube(minute: number, cat: Catalogue = catalogueDuProcessus()): number {
  const seuils = new Map(collectionDuCatalogue('calendarPhases', cat).map((p) => [p.id, p.seuil]));
  return dayIndex(minute - (seuils.get('aube') ?? 0));
}

/** L'heure du réveil après `nuits` nuits de sommeil commencées à `from` : la première court jusqu'à
 *  l'aube suivante (un jour plein si l'on y est), chacune des autres dure un jour. */
export function aubeApresNuits(from: number, nuits: number, cat: Catalogue = catalogueDuProcessus()): number {
  const premiere = minutesJusquALAube(from, cat);
  return from + premiere + (Math.max(1, Math.floor(nuits)) - 1) * MINUTES_PER_DAY;
}

/** Heure du crépuscule (minutes-de-jour) — fin d'une journée de voyage AVANT la halte de nuit : le
 *  jour de navigation (fluvial/maritime) s'arrête ici, puis la nuit de sommeil enjambe minuit jusqu'à
 *  l'aube — un seul franchissement de jour par cycle voyage+nuit (aligné sur le voyage terrestre). */
export function duskMinute(cat: Catalogue = catalogueDuProcessus()): number {
  return ancreDePhase(collectionDuCatalogue('calendarPhases', cat), 'crepuscule');
}

/** Créneau de DÉPART d'un voyage terrestre/fluvial : de l'aube au crépuscule (`[dawnMinute, duskMinute)`). Sert à
 *  la porte de départ maison (canon muet — arbitrage #340) : partir de nuit propose « Attendre l'aube ». */
export function isTravelDaylight(minutes: number, cat: Catalogue = catalogueDuProcessus()): boolean {
  const m = minuteOfDay(minutes);
  return m >= dawnMinute(cat) && m < duskMinute(cat);
}

/** Jour courant de l'horloge (index de jour absolu depuis l'époque). */
export function dayIndex(gameTime: number): number { return Math.floor(gameTime / MINUTES_PER_DAY); }

/** `tousLes` est-il une période d'horloge, et non un nombre de Rounds ? */
export const estPeriodeDHorloge = (tousLes: unknown): tousLes is PeriodeDHorloge =>
  typeof tousLes === 'object' && tousLes !== null && ['minutes', 'jours', 'semaines', 'mois'].some((unite) => unite in tousLes);

/** Les minutes de `]avant, apres]` où tombe une échéance de `periode`, dans l'ordre : en minutes, comptées depuis
 *  `repere` ; en jours, semaines ou mois, au minuit qui ouvre une période du calendrier, ou à l'`heure` dite de ce jour. PUR. */
export function echeancesFranchies(avant: number, apres: number, periode: PeriodeDHorloge, repere = avant, cat: Catalogue = catalogueDuProcessus()): number[] {
  const echeances: number[] = [];
  if ('minutes' in periode) {
    const { minutes } = periode;
    for (let m = repere + (Math.max(0, Math.floor((avant - repere) / minutes)) + 1) * minutes; m <= apres; m += minutes) echeances.push(m);
    return echeances;
  }
  const rang = (jour: number): number => ('jours' in periode ? Math.floor(jour / periode.jours)
    : 'semaines' in periode ? Math.floor(semainesCompletes(jour, cat) / periode.semaines)
      : Math.floor(rangDuMois(jour * MINUTES_PER_DAY, cat) / periode.mois));
  const heure = 'jours' in periode ? (periode.heure ?? 0) * 60 : 0;
  for (let jour = dayIndex(avant - heure) + 1; jour <= dayIndex(apres - heure); jour++) if (rang(jour) !== rang(jour - 1)) echeances.push(jour * MINUTES_PER_DAY + heure);
  return echeances;
}

/** Spécification d'échéance d'un effet/objectif programmé — RÉSOLUE en minute absolue par `scheduleAt`.
 *  Priorité : atDate > afterDays > afterMinutes > (atHour/atMinute seuls = prochaine occurrence). */
export interface ScheduleSpec {
  afterMinutes?: number;
  /** Dans N jours (à partir d'AUJOURD'HUI), à l'heure `atHour:atMinute` (défaut minuit). */
  afterDays?: number;
  /** Date impériale ABSOLUE (année défaut = année courante de la partie). */
  atDate?: { annee?: number; jour: JourDuCalendrier; heure?: number; minute?: number };
  atHour?: number;
  atMinute?: number;
}

/** Résout une `ScheduleSpec` en minute absolue `gameTime`. Source UNIQUE (delayedEffect ET setObjective). */
export function scheduleAt(now: number, spec: ScheduleSpec, cat: Catalogue = catalogueDuProcessus()): number {
  if (spec.atDate) {
    const { annee, jour, heure = 0, minute = 0 } = spec.atDate;
    return fromDate({ annee: annee ?? toDate(now, cat).annee, mois: jour.mois, jour: jour.jour, heure, minute }, cat);
  }
  if (spec.afterDays != null) return (dayIndex(now) + spec.afterDays) * MINUTES_PER_DAY + (spec.atHour ?? 0) * 60 + (spec.atMinute ?? 0);
  if (spec.afterMinutes != null) return now + Math.max(0, spec.afterMinutes);
  return now + minutesUntilNext(now, (spec.atHour ?? 0) * 60 + (spec.atMinute ?? 0));
}
