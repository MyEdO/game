/** La Blessure critique régénérée tout entière : ses lésions, ses membres perdus, ses États et ses peines, jamais ce que le feu
 *  a causé. LDB 85 l.292-298 ; CRB 115 l.202 */
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { finDEffet, removeActiveEffects } from './conditions';
import { retirerLesPionsRegeneres } from './poseDesEtats';
import type { Applique } from './faits';
import { recomputeLoadout } from './items/armesDuPorteur';
import { decompterUnCritiqueGueri, solderLesCritiques } from './suiviDesCritiques';
import { avecSequelles, entreeDeGuerison, traumaFicheById } from './trauma';
import { consolidateAmputations, partsDe, poserLesParts, setTraumaCount, seuilDuCumul, traumaById } from './evolutionDesTraumas';
import type { OpDe } from './ops/application';
import { CHAR_KEYS, type Combatant, type Trauma } from './types';

/** Les occurrences dont la séquelle `t` garde la trace : celles de ses parts, la sienne, ou elle seule pour une lésion de
 *  convalescence née hors d'un tirage. La marque d'une cicatrice à venir n'en est pas une. */
function occurrencesDe(t: Trauma): string[] {
  if (t.onHealGrant || t.passagere) return [];
  const siennes = partsDe(t).flatMap((p) => p.regenerable ?? []);
  return siennes.length || t.deFeu || t.kind == null ? siennes : [t.uid];
}

/** La première Blessure critique que `c` peut régénérer, `undefined` sans aucune. */
export function occurrenceARegenerer(c: Combatant): string | undefined {
  return [
    ...(c.traumas ?? []).flatMap(occurrencesDe),
    ...(c.amputationsDues ?? []).flatMap((a) => a.regenerable ?? []),
    ...c.conditions.flatMap((x) => (x.pionsLies ?? []).flatMap((p) => p.regenerable ?? [])),
    ...(c.activeEffects ?? []).flatMap((e) => e.regenerable ?? []),
  ][0];
}

/** La table que tire l'op `rollMutation` `o` sur `c` : la première de ses rangées qui tienne à la Blessure critique que la
 *  Régénération va refermer, sinon la sienne. MyEdO/game#5215 */
export function tableDeLaPlaie(c: Combatant, o: OpDe<'rollMutation'>): string | undefined {
  const occurrence = o.selonLaPlaie && occurrenceARegenerer(c);
  const atteintes = occurrence === undefined ? [] : (c.traumas ?? []).filter((t) => occurrencesDe(t).includes(occurrence));
  return (o.selonLaPlaie?.find(({ sequelles, localisations }) => atteintes.some((t) =>
    (!sequelles || sequelles.some((x) => x === t.traumaId)) && (!localisations || localisations.some((l) => l === t.location)))) ?? o).table?.id;
}

/** Régénère jusqu'à `n` Blessures critiques de `c` (muté) et rend ce que chacune ôte. */
export function regenererLesCritiques(c: Combatant, n: number, cat: Catalogue): Applique {
  const log: Applique = [];
  for (let i = 0; i < n; i++) {
    const occurrence = occurrenceARegenerer(c);
    if (occurrence === undefined) break;
    regenerer(c, occurrence, log, cat);
  }
  return log;
}

function regenerer(c: Combatant, occurrence: string, log: Applique, cat: Catalogue): void {
  const atteintes = (c.traumas ?? []).filter((t) => occurrencesDe(t).includes(occurrence));
  const peine = (e: { regenerable?: string }): boolean => e.regenerable === occurrence;
  // Une Blessure critique déjà soignée ne laisse que son membre perdu : elle n'est plus comptée.
  const dues = c.amputationsDues?.filter(peine) ?? [];
  const comptee = !!dues.length || atteintes.some((t) => t.kind != null || t.needsSurgery || t.drCible != null)
    || c.conditions.some((x) => x.pionsLies?.some(peine)) || !!c.activeEffects?.some(peine);
  const suivie = !!c.critiquesEnCours?.some((x) => x.id === occurrence)
    || !!c.traumas?.some((t) => t.onHealGrant && t.regenerable === occurrence);
  if (atteintes.length) {
    rendreLesPertesDeBase(c);
    c.traumas = c.traumas!.flatMap((t) => (atteintes.includes(t) ? resteDe(t, occurrence, c.traumas!, cat) : [t]));
    leverLesCumulsRompus(c, cat);
    log.push(...atteintes.map((t) => entreeDeGuerison(c, t)));
    log.push(...consolidateAmputations(c, cat));
  }
  if (dues.length) {
    c.amputationsDues = c.amputationsDues!.filter((a) => !dues.includes(a));
    log.push(...dues.map((a) => entreeDeGuerison(c, a)));
  }
  retirerLesPionsRegeneres(c, occurrence, log, cat);
  for (const e of removeActiveEffects(c, peine, log, cat)) log.push(finDEffet(c, e));
  if (comptee && !suivie) decompterUnCritiqueGueri(c);
  log.push(...solderLesCritiques(c, cat));
  if (c.items?.length) recomputeLoadout(c, cat);
}

/** Ce qui reste de `t`, `occurrence` rendue : rien, ou les pertes des autres, à la fiche du cumul quand son seuil n'est plus
 *  atteint. LDB 18 l.249 ; CRB 038 l.144, l.272 */
function resteDe(t: Trauma, occurrence: string, portees: readonly Trauma[], cat: Catalogue): Trauma[] {
  const parts = partsDe(t).filter((p) => p.regenerable !== occurrence);
  if (!t.parts || !parts.length) return [];
  const unites = parts.reduce((n, p) => n + p.unites, 0);
  const fiche = traumaFicheById(t.cumulDe ?? t.traumaId!, cat);
  if (t.cumulDe && unites >= (seuilDuCumul(fiche, !!t.crb) ?? 0)) return [{ ...t, parts }];
  const reste = t.cumulDe ? avecSequelles(portees, [traumaById(fiche.id, t.location, cat, !!t.crb)]).slice(-1)[0] : t;
  setTraumaCount(reste, fiche, unites);
  poserLesParts(reste, parts);
  return [reste];
}

/** Lève la séquelle qu'un cumul avait ajoutée (`cumulDe`) quand il n'atteint plus son seuil : la vue ou l'ouïe revient.
 *  LDB 18 l.271, l.275 */
function leverLesCumulsRompus(c: Combatant, cat: Catalogue): void {
  c.traumas = c.traumas!.filter((t) => {
    if (!t.cumulDe || t.parts) return true;
    const fiche = traumaFicheById(t.cumulDe, cat);
    if (fiche.cumul?.escalade?.mode !== 'ajoute') return true;
    return c.traumas!.reduce((n, x) => (x.traumaId === fiche.id ? n + (x.count ?? 1) : n), 0) >= (seuilDuCumul(fiche, !!t.crb) ?? 0);
  });
}

/** Rend aux Caractéristiques de `c` ce que ses membres perdus leur avaient pris : la consolidation reprend ce que doivent
 *  ceux qui restent. CRB 038 l.210, l.276 */
function rendreLesPertesDeBase(c: Combatant): void {
  for (const t of c.traumas ?? []) {
    for (const cle of CHAR_KEYS) c.characteristics[cle] += t.pertesDeBase?.[cle] ?? 0;
    delete t.pertesDeBase;
    delete t.perteDejaSubie;
  }
}
