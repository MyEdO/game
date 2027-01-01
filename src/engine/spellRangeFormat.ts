/**
 * Affichage FR de la portée/cible d'un sort — DÉRIVÉ de la structure (`SpellRange`/`SpellTarget`),
 * SOURCE UNIQUE de cette prose — `spells.json` ne la stocke pas. Régénérer le texte ici (au lieu
 * de le stocker) rend l'i18n possible : changer `CHAR_LABELS` ou ces gabarits propage partout.
 */
import type { Formula } from './ops/formules';
import { formatDice } from './dice';
import { CHAR_LABELS } from './types';
import type { SpellRange, SpellTarget } from './spellRange';
import type { SpellDuration } from './spellDuration';
import { t, deElide } from '../i18n';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { ouListe, refLabel } from '../data/schemas/catalogue/libelles';
import { garanti } from '../lib/garanti';

/** Une mesure en mots, sans ses parenthèses ; une moitié se lit « ÷ 2 ». */
function motsDeLaMesure(f: Formula): string {
  if (typeof f === 'number') return String(f);
  if ('bonusOf' in f) return t('spellFmt.bonusOf', { deChar: deElide(CHAR_LABELS[f.bonusOf]) });
  if ('charOf' in f) return CHAR_LABELS[f.charOf];
  if ('dr' in f) return t('spellFmt.dr');
  if ('sum' in f) return f.sum.map(motsDeLaMesure).join(' + ');
  if ('times' in f) return f.times.facteur === 0.5 ? `${motsDeLaMesure(f.times.of)} ÷ 2` : `${motsDeLaMesure(f.times.of)} × ${motsDeLaMesure(f.times.facteur)}`;
  return '?'; // dés/rolled/indiceOf n'apparaissent pas en portée/cible/durée
}
/** Mesure → prose : `6` → « 6 », `{charOf}` → « (Force Mentale) », `{bonusOf}` → « (Bonus de Force Mentale) ». */
const fmtMeasure = (f: Formula): string => (typeof f === 'number' ? String(f) : t('spellFmt.mesure', { mesure: motsDeLaMesure(f) }));

/** « mètre(s) » / « kilomètre(s) » selon le pluriel (littéral 1 = singulier). */
function unitWord(f: Formula, unit: 'm' | 'km'): string {
  const sing = f === 1;
  return unit === 'km' ? (sing ? t('spellFmt.km') : t('spellFmt.kms')) : (sing ? t('spellFmt.m') : t('spellFmt.ms'));
}

/** La mesure que la Surincantation n'étend pas porte sa mention. CRB 070 l.555 */
const auMaximum = (mesure: string, maximum?: true): string => (maximum ? t('spellFmt.maximum', { mesure }) : mesure);

/** La portée d'un sort, en texte. */
export function formatSpellRange(r: SpellRange): string {
  switch (r.kind) {
    case 'self': return t('spellFmt.self');
    case 'touch': return t('spellFmt.touch');
    case 'distance': return auMaximum(t('spellFmt.distance', { n: fmtMeasure(r.value), unit: unitWord(r.value, r.unite) }), r.maximum);
    case 'special': return r.texte;
  }
}

function formatZdE(zde: Extract<SpellTarget, { kind: 'area' }>): string {
  switch (zde.span) {
    case 'radius': return t('spellFmt.area', { span: t('spellFmt.spanRadius'), n: fmtMeasure(zde.metres) });
    case 'diameter': return t('spellFmt.area', { span: t('spellFmt.spanDiameter'), n: fmtMeasure(zde.metres) });
    case 'ligne-largeur': return t('spellFmt.ligneLargeur', { n: fmtMeasure(zde.metres) });
    case 'ligne-longueur': return t('spellFmt.ligneLongueur', { n: fmtMeasure(zde.metres), largeur: fmtMeasure(garanti(zde.largeurM, zde.span, 'largeur de la ligne')) });
  }
}

/** La cible d'un sort, en texte. */
export function formatSpellTarget(t2: SpellTarget): string {
  switch (t2.kind) {
    case 'self': return t('spellFmt.self');
    case 'count': return auMaximum(t2.n === 1 ? t('spellFmt.oneTarget') : t('spellFmt.targets', { n: fmtMeasure(t2.n) }), t2.maximum);
    case 'area': return auMaximum(formatZdE(t2), t2.maximum);
    case 'navire': return t('spellFmt.navire');
    case 'decor': return t2.quoi.map((q) => t(`spellFmt.${q}`)).join(', ');
    case 'bete': case 'special': return t2.texte;
  }
}

/** Unité d'horloge, au SINGULIER ou au PLURIEL. */
function clockUnit(unit: Extract<SpellDuration, { kind: 'clock' }>['unite'], plural: boolean): string {
  if (unit === 'minutes') return plural ? t('spellFmt.minutes') : t('spellFmt.minute');
  if (unit === 'hours') return plural ? t('spellFmt.heures') : t('spellFmt.heure');
  if (unit === 'weeks') return plural ? t('spellFmt.semaines') : t('spellFmt.semaine');
  if (unit === 'months') return t('spellFmt.mois');
  if (unit === 'years') return plural ? t('spellFmt.ans') : t('spellFmt.an');
  return plural ? t('spellFmt.jours') : t('spellFmt.jour');
}

/** Le fragment « + » de fin de Durée, ou le Test qui la prolonge. LDB 47 l.309 ; ADE3 56 l.21 */
const fragmentPlus = (plus: Extract<SpellDuration, { kind: 'rounds' }>['plus'], cat: Catalogue): string =>
  (!plus ? '' : plus === true ? t('spellFmt.fragPlus') : t('spellFmt.fragTest', { test: refLabel('skills', plus.skill, undefined, cat) }));

/** La mesure d'une durée d'horloge, son dé compris. */
function mesureDeLaDuree({ value, de }: Extract<SpellDuration, { kind: 'clock' }>): string {
  if (!de) return fmtMeasure(value);
  return value === 1 ? formatDice(de) : t('spellFmt.parPoint', { n: fmtMeasure(value), de: formatDice(de) });
}

/** La durée d'un sort, en texte. */
export function formatSpellDuration(d: SpellDuration, cat: Catalogue = catalogueDuProcessus()): string {
  switch (d.kind) {
    case 'instant': return t('spellFmt.instant');
    case 'rounds': return t('spellFmt.rounds', { n: fmtMeasure(d.value), unit: d.value === 1 ? t('spellFmt.round') : t('spellFmt.roundsUnit'), plus: fragmentPlus(d.plus, cat) });
    case 'clock': return t('spellFmt.clock', { n: mesureDeLaDuree(d), unit: clockUnit(d.unite, d.value !== 1 || !!d.de), plus: fragmentPlus(d.plus, cat) });
    case 'untilDawn': return t('spellFmt.untilDawn');
    case 'prochaineFete': return t('spellFmt.prochaineFete', { fetes: ouListe(d.fetes.map((f) => garanti(entreeDe('calendarIntercalary', f, cat), f, 'jour intercalaire').label)) });
    case 'special': return d.texte;
  }
}
