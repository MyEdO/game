import { estUnMarqueurNarratif } from './marqueursNarratifs';
import { fortuneMax, valeurDeLaReserve, varierLaReserve, varierLIndice } from './talentEffects';
import { chanceInterdite } from './skills';
import { effetsAgissants } from './suspension';
import { hasActiveFlag } from './activeFlags';
import { retarderParLeDestin } from './passifsDeMaladie';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import type { momentDuDestinSchema } from '../data/schemas/grammaire/mecanique/valeursDOp';
import type { z } from 'zod';
import type { CauseDuDeces, Combatant, EffectSource } from './types';
import { passifsDesObjetsPortes } from './passifsDObjet';
import { valeurSansTirage } from './formule';
import { entreeDeFait, type Applique, type FaitDeReserve } from './faits';
import { campOf, estUnHeros } from './relations';
import { applyZeroWounds, viderLesBlessures, poserInconscientSiAbsent, purgerLesEtats, sortirDeLaRencontre, rentrerDansLaRencontre } from './conditions';
import { basculerHorsDeCombat } from './poseDesEtats';
import { applyHealWounds } from './healing';
import { caracDeProfil, solderLesPertes } from './characteristics';
import { garanti } from '../lib/garanti';
import { COND } from './etatsNommes';

/** Les Points de Chance que chaque objet porté donne à `c` (`attrMod` de Chance passif), par uid. DPG 34 l.207 ; EERC 075 l.15 */
function chanceDesObjets(c: Combatant, cat: Catalogue): Map<string, number> {
  const points = new Map<string, number>();
  for (const { objet, ops } of passifsDesObjetsPortes(c, cat)) for (const op of ops) {
    if (op.op === 'attrMod' && op.attr === 'fortune') points.set(objet.uid, (points.get(objet.uid) ?? 0) + valeurSansTirage(op.mod, c, cat));
  }
  return points;
}

/** La Chance de `c` suit le port de ses objets : celui qu'il met lui donne ses points (`chancePretee`), une fois par séance
 *  (`ItemInstance.chanceDonnee`), et les reprend quand il l'ôte, plancher 0. Écrit EN PLACE ; vrai s'il a changé.
 *  DPG 34 l.207 */
export function synchroniserLaChanceDesObjets(c: Combatant, cat: Catalogue): boolean {
  if (!estUnHeros(c) || c.fate == null) return false;
  const portes = chanceDesObjets(c, cat);
  const prets = c.chancePretee ?? {};
  const mis = [...portes].filter(([uid]) => prets[uid] === undefined);
  const otes = Object.keys(prets).filter((uid) => !portes.has(uid));
  if (!mis.length && !otes.length) return false;
  const restent = Object.fromEntries(Object.entries(prets).filter(([uid]) => portes.has(uid)));
  for (const uid of otes) varierLaReserve(c, 'fortune', -prets[uid], cat);
  for (const [uid, points] of mis) {
    const objet = garanti(c.items?.find((it) => it.uid === uid), uid, 'objet porté');
    restent[uid] = objet.chanceDonnee ? 0 : points;
    objet.chanceDonnee = true;
    varierLaReserve(c, 'fortune', restent[uid], cat);
  }
  if (Object.keys(restent).length) c.chancePretee = restent;
  else delete c.chancePretee;
  return true;
}

/**
 * COUTURE UNIQUE de « début de séance de jeu » : la Chance de `h` regagnée jusqu'à `fortuneMax` (LDB 17 l.41 ;
 * Chanceux, LDB 10 l.158), celle de ses objets portés comprise, et ses usages par séance remis (`usagesDeSeance`,
 * LDB 10 l.1012-1016 ; CRB 021 l.514 ; `ItemInstance.chanceDonnee`, DPG 34 l.207). PUR : rend la copie et le fait de la variation RÉELLE, `null` pour un héros sans Destin ou déjà au maximum ; un non-héros rendu tel
 * quel. SOURCE UNIQUE de l'Effet de scène `restoreFortune` (effets/), que l'action
 * `restaurerLaFortune()` (LDB 17 l.47) et la fin de séance (`terminerLaSeance`, paieDesAmbitions) jouent.
 *  Un regain plafonné (`ActiveEffect.regainDeFortune` au `prochainRegain`) ne rend que son plafond et s'y consomme. CRB 065 l.67
 */
export function restoreFortune(h: Combatant, cat: Catalogue = catalogueDuProcessus()): { heros: Combatant; fait: FaitDeReserve | null } {
  const portes = estUnHeros(h) ? chanceDesObjets(h, cat) : new Map<string, number>();
  const heros: Combatant = {
    ...h, usagesDeSeance: undefined,
    ...(h.items?.some((it) => it.chanceDonnee) || portes.size
      ? { items: h.items?.map((it) => ({ ...it, chanceDonnee: portes.has(it.uid) || undefined })), chancePretee: portes.size ? Object.fromEntries(portes) : undefined } : {}),
  };
  if (!estUnHeros(h) || h.fate == null) return { heros, fait: null };
  const manque = fortuneMax(h, cat) - (h.fortune ?? 0);
  const plafonds = manque <= 0 ? [] : effetsAgissants(h).flatMap((e) => (e.regainDeFortune?.jusqua === 'prochainRegain' ? e.regainDeFortune.plafond ?? [] : []));
  if (plafonds.length) heros.activeEffects = h.activeEffects!.filter((e) => e.regainDeFortune?.jusqua !== 'prochainRegain');
  return { heros, fait: varierLaReserve(heros, 'fortune', Math.min(manque, ...plafonds), cat) };
}

/** Moment du Sauvetage par le Destin (`momentDuDestinSchema`). LDB 17 l.29 ; CRB 025 l.25-27 */
export type FateSaveSource = z.output<typeof momentDuDestinSchema>;

/** Options du sacrifice, dont le geste est codé : `survivre` LDB 17 l.31, `eviter` LDB 17 l.32. */
const OPTIONS_DU_DESTIN = ['survivre', 'eviter'] as const;
/** Une façon de dépenser un point de Destin, parmi `OPTIONS_DU_DESTIN`. */
export type FateSaveOption = (typeof OPTIONS_DU_DESTIN)[number];

/** L'option de la donnée qui déclare un moment est l'une de celles dont le geste est codé : sinon la donnée est fausse. */
function optionDuDestin(id: string): FateSaveOption {
  const option = OPTIONS_DU_DESTIN.find((o) => o === id);
  if (!option) throw new Error(`characteristics « destin » : l'option « ${id} » déclare un moment sans geste de Destin`);
  return option;
}

/** Options que l'édition de la partie OFFRE à `source` (`characteristics.options` du Destin, leurs `moments`), dans
 *  l'ordre de la donnée. Source unique de la fenêtre, de son enjeu, du choix `destin.issue` et de l'auto-combat.
 *  LDB 17 l.31-32 ; CRB 025 l.25-26 */
export function fateSaveOptions(source: FateSaveSource, cat: Catalogue): readonly FateSaveOption[] {
  return (entreeDe('characteristics', 'destin', cat)?.options ?? [])
    .flatMap((o) => (o.moments?.includes(source) ? [optionDuDestin(o.id)] : []));
}

/** L'entité que la cause d'une mort désigne : la maladie nommée, ou la source de l'effet. */
export const entiteDeLaCause = (cause: CauseDuDeces): EffectSource | undefined =>
  (cause.genre === 'maladie' && cause.maladieId ? { kind: 'maladie', id: cause.maladieId } : cause.genre === 'effet' || cause.genre === 'captivite' ? cause.source : undefined);

/** LDB 18 l.34 ; CRB 038 l.92 ; `auteur` : celui qui met `c` hors de combat (`basculerHorsDeCombat`), #5347 ; le fait de la
 *  mort est émis dans `a`. */
export function constaterDeces(c: Combatant, cause: CauseDuDeces, auteur: string | null, a: Applique, cat: Catalogue = catalogueDuProcessus()): void {
  if (c.dead) return;
  basculerHorsDeCombat(c, auteur, () => { c.dead = true; }, cat);
  delete c.mortEnSuspens;
  c.deces = structuredClone(cause);
  const entite = entiteDeLaCause(cause);
  a.push(entreeDeFait(c, { genre: 'mort', cible: c.id, camp: campOf(c), cause: cause.genre, valeur: -1 }, entite && { entite }));
}

/** La rangée de Critique qui sépare la tête du corps. LDB 18 l.80 */
const DECAPITATION = 'decapitation';

/** `c` a-t-il été tué depuis `minutes` au plus à la minute `now`, sans être décapité ? Une mort que rien n'a encore
 *  notifiée est de l'instant. VDM 39 l.29 */
export function peutEtreRanime(c: Combatant, minutes: number, now: number | undefined): boolean {
  if (!c.dead || !c.deces || c.critEntriesSuffered?.includes(DECAPITATION)) return false;
  return c.deces.a === undefined ? !c.mortNotifiee : now !== undefined && now - c.deces.a <= minutes;
}

/** Les minutes de jeu pendant lesquelles le corps de `c` reste perdu (`corpsPerdu`), `Infinity` à jamais, 0 quand il ne l'est pas. */
export const minutesDuCorpsPerdu = (c: Pick<Combatant, 'corpsPerdu'>, now: number): number =>
  (c.corpsPerdu ? Math.max(0, (c.corpsPerdu.jusqua ?? Infinity) - now) : 0);

/** Le corps de `c` échappe-t-il à la minute `now` à un Sort du Domaine `domaine` : perdu, ou consacré contre ce Domaine ? LDB 42 l.110 ; CRB 067 l.93 ;
 *  HEPG 42 l.151 */
export const corpsInterditAuSort = (c: Pick<Combatant, 'corpsPerdu' | 'corpsConsacre'>, domaine: string | undefined, now: number): boolean =>
  minutesDuCorpsPerdu(c, now) > 0 || (domaine !== undefined && !!c.corpsConsacre?.includes(domaine));

/** Défait ce que `constaterDeces` a constaté : `c` rentre dans la rencontre, ses États gardés, et sa prochaine mort se notifiera. VDM 57 l.264 */
export function defaireLeDeces(c: Combatant): void {
  c.dead = false;
  for (const cle of ['deces', 'mortNotifiee', 'slainNotified', 'zeroNotifie', 'roundsAvantMortParCritiques', 'suffocationCountdown'] as const) delete c[cle];
  rentrerDansLaRencontre(c);
}

/** Le retour de `c` à la vie : au combat, sans État. HEPG 42 l.17 */
export function releverDesMorts(c: Combatant, a: Applique, cat: Catalogue = catalogueDuProcessus()): void {
  defaireLeDeces(c);
  a.push(...purgerLesEtats(c, () => true, cat));
}

/** L'auteur que la cause d'une mort nomme : l'assaillant d'un coup. #5347 */
export const auteurDeLaCause = (cause: CauseDuDeces): string | null => (cause.genre === 'coup' ? cause.assaillantId ?? null : null);

/** Le sort lancé qui tue, d'après la cause de la mort ; `undefined` si aucun. VDM 63 l.267 ; LDB 48 l.339 */
export const sortDeLaCause = (cause: CauseDuDeces | undefined): EffectSource | undefined =>
  ((cause?.genre === 'coup' || cause?.genre === 'effet' || cause?.genre === 'bannissement') && cause.source?.lancer ? cause.source : undefined);

/** `survivre` : LDB 17 l.31 ; LDB 16 l.74, l.105, l.109 ; LDB 18 l.34-36 ; arbitrage #5693. `enRencontre` : résolu par
 *  l'appelant ; `auteur` : celui de l'Inconscient et de la sortie ; émis dans `a`, dans l'ordre : le Point de Destin
 *  sacrifié, la sortie des États, les Blessures rendues, l'Inconscient posé, le retrait de la rencontre. `survie` : ce que
 *  le Destin laisse à la place, sans sortie de la rencontre ni Inconscient tant qu'il reste des Blessures ; la maladie qui en est la `cause` en est retardée. LRCC 23 l.301 ;
 *  LRCC 65 l.84 */
export function survivreParLeDestin(
  c: Combatant, cause: CauseDuDeces, auteur: string | null, enRencontre: boolean, a: Applique, cat: Catalogue = catalogueDuProcessus(), survie?: NonNullable<Combatant['mortEnSuspens']>['survie'],
): boolean {
  if (c.dead) return false;
  const sacrifice = varierLIndice(c, 'fate', -1, cat);
  if (!sacrifice.length) return false;
  delete c.mortEnSuspens;
  delete c.roundsAvantMortParCritiques;
  delete c.suffocationCountdown;
  delete c.thirst?.joursAvantMort;
  a.push(...sacrifice.map((fait) => entreeDeFait(c, fait)));
  if (cause.genre === 'maladie' && cause.maladieId) retarderParLeDestin(c, cause.maladieId, cat);
  if (survie) {
    if (survie.characteristic !== undefined && survie.value !== undefined) {
      const rendu = survie.value - caracDeProfil(c, survie.characteristic, cat);
      c.characteristics[survie.characteristic] += rendu;
      solderLesPertes(c, survie.characteristic, rendu);
    }
    viderLesBlessures(c, auteur, a, cat, undefined, survie.blessures);
    applyZeroWounds(c, auteur, a, cat);
    return true;
  }
  a.push(...purgerLesEtats(c, (x) => x.id === COND.hemorragique || x.id === COND.empoisonne || estUnMarqueurNarratif(x.id), cat));
  if (c.wounds.current < 1) applyHealWounds(c, 1 - c.wounds.current, a, { wake: false }, cat);
  a.push(...poserInconscientSiAbsent(c, auteur, cat));
  if (enRencontre) sortirDeLaRencontre(c, 'destin', auteur, a, cat);
  return true;
}

/** La cause du décès que provoque l'entité `source` : la maladie qu'elle est, sinon l'effet qu'elle applique. */
export function causeDuDecesDe(source: EffectSource | undefined): CauseDuDeces {
  return source?.kind === 'maladie' && source.id ? { genre: 'maladie', maladieId: source.id } : { genre: 'effet', ...(source?.id ? { source: { ...source } } : {}) };
}

/** La mort de `c` : suspendue par un effet porté (`mortSuspendue`), en suspens jusqu'au choix d'un héros à Destin
 *  (`mortEnSuspens`, que le balayage `constaterLesMisesHorsDeCombat` offre), évitée d'office par un autre porteur à Destin,
 *  sinon constatée ; les faits en sont émis dans `a`. Rend `true` si `c` reste en vie. LDB 17 l.29-37 ; ISS 14 l.31 */
export function fateSaveOrDie(
  c: Combatant, cause: CauseDuDeces, auteur: string | null, enRencontre: boolean, a: Applique, cat: Catalogue = catalogueDuProcessus(), survie?: NonNullable<Combatant['mortEnSuspens']>['survie'],
): boolean {
  if (hasActiveFlag(c, 'mortSuspendue')) {
    const entite = entiteDeLaCause(cause);
    a.push(entreeDeFait(c, { genre: 'mortSuspendue', cible: c.id, camp: campOf(c), cause: cause.genre, valeur: 0 }, entite && { entite }));
    return true;
  }
  if (!c.dead && c.camp === 'groupe' && (c.fate ?? 0) > 0) {
    basculerHorsDeCombat(c, auteur, () => { c.mortEnSuspens ??= { cause, auteur, ...(survie ? { survie } : {}) }; }, cat);
    return true;
  }
  if (survivreParLeDestin(c, cause, auteur, enRencontre, a, cat, survie)) return true;
  constaterDeces(c, cause, auteur, a, cat);
  return false;
}

/** `c` peut-il dépenser `n` Points de Chance hors d'un Test : sa réserve les tient et rien ne l'interdit. LDB 10 ;
 *  CRB 021 l.740 ; DPG 21 l.99, l.203 */
export const peutDepenserLaChance = (c: Combatant, n: number, cat: Catalogue): boolean =>
  !chanceInterdite(c, undefined, cat) && valeurDeLaReserve(c, 'fortune') >= n;
