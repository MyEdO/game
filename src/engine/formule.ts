/**
 * Évaluation d'une formule contre son référent et calcul de l'échelle `PerSL`.
 */
import { bonus, bonusDe, effectiveChar } from './characteristics';
import { paDuBouclier, paPortes } from './armourBypass';
import { effectiveMovement } from './encumbrance';
import { mutationsComptees } from './corruption';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { regleActive, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { sizeGap, type SizeCategory, tailleCourante } from './size';
import { actorStatus } from './social';
import { etatDeLaJauge, jaugesTenues, sureteDe } from './jauges';
import { garanti } from '../lib/garanti';
import { niveauDuTalent } from './talentsPossedes';
import { skillBaseValue } from './skills';
import { formatDice, type DiceSpec } from './dice';
import type { CharKey, Combatant } from './types';
import { pxDuBareme, type TermeDeBareme } from './modeleDeProgression';
import type { z } from 'zod';
import type { FormuleParDR } from '../data/schemas/grammaire/mecanique/valeursDOp';
import type { sinPointsSchema } from '../data/schemas/grammaire/valeurs/formules';
import type { DesAuDR, Formula, FormuleAuDR, FormuleDe, FormuleLiee, FormuleSansTirage, PerSL, TermeDeDR, TermeDeJet, TermeLie } from './ops/formules';
import type { OpsCtx } from './ops/contexte';

/** Le champ du contexte où se lit chaque DR du lancer qu'une échelle ou un palier nomme. LRCC 23 l.235 ; LDB 47 l.17 */
export const CHAMP_DU_DR = { incantation: 'drDIncantation', option: 'drDOption' } as const satisfies Record<Exclude<NonNullable<PerSL['de']>, 'auteur'>, keyof OpsCtx>;

/** Les DR qu'une Formule, une échelle `PerSL` ou un palier peut lire : celui du Test courant, celui du Test d'Incantation,
 *  ceux alloués à l'option du Sort et celui du Test de l'auteur. */
export type DrsDuCtx = Pick<OpsCtx, 'issue' | 'drDIncantation' | 'drDOption'> & { jetDeLAuteur?: Readonly<{ sl: number }> };

/** Lecture d'une valeur par Caractéristique : le profil d'un porteur au statbloc (`traitsDuPorteur`). */
export type LectureDeCarac = (k: CharKey) => number;

/** Le RÉFÉRENT d'une formule : ses Caractéristiques (`charOf`), leurs Bonus (`bonusOf`) et, pour un combattant,
 *  ses Blessures maximales (`blessuresMax`) et restantes (`blessuresRestantes`), ceux qu'il a mis hors de combat (`misHorsDeCombat`), son barème de
 *  récompense (`bareme`), sa Corruption (`corruption`), ses mutations (`mutations`), ses doses du jour (`dosesDuJour`), ses PA portés (`paPortes`) et ceux de son bouclier (`paDuBouclier`), son Mouvement (`mouvement`),
 *  ses crans de Taille sous une autre (`cransSousLaTaille`), la valeur de ses Compétences (`competence`), le niveau de ses Talents (`niveauDuTalent`), son Standing (`standing`), ses pions d'un État (`condition`), pour un véhicule sa réserve (`reserve`) ; pour le navire de campagne, sa Taille (`tailleDuNavire`) et
 *  la valeur de sa cargaison (`valeurCargaison`), ou, au groupe aussi, celle de ses seuls lots illicites ; pour une op, les Dégâts du coup
 *  qui la cause (`degatsDuCoup`) et le NI du Sort en jeu (`niDuSort`). `cible` est le référent de la cible de l'op (`surLaCible`). */
export interface Referent {
  carac: LectureDeCarac; bonusDe: LectureDeCarac; blessuresMax?: () => number; blessuresRestantes?: () => number; misHorsDeCombat?: (victime: string | undefined) => number;
  bareme?: (t: TermeDeBareme) => number; tailleDuNavire?: () => number; valeurCargaison?: (lots: true | 'illicite') => number; corruption?: () => number; mutations?: () => number; dosesDuJour?: (objet: string) => number; paPortes?: () => number; paDuBouclier?: () => number; mouvement?: () => number;
  cransSousLaTaille?: (taille: SizeCategory) => number; competence?: (id: string) => number; niveauDuTalent?: (id: string) => number; standing?: () => number; condition?: (etat: string) => number;
  degatsDuCoup?: () => number; niDuSort?: () => number; reserve?: (quoi: 'score' | 'marge') => number;
  cible?: Referent;
}

/** Le nombre de combattants distincts que `auteurs` ont mis hors de combat, celui d'id `victime` seul s'il est posé. #5347 */
export const nombreDeMisHorsDeCombat = (auteurs: readonly Pick<Combatant, 'misHorsDeCombat'>[], victime: string | undefined): number =>
  new Set(auteurs.flatMap((a) => a.misHorsDeCombat ?? []).filter((v) => victime === undefined || v === victime)).size;

/** Le référent d'un combattant : ses Caractéristiques effectives, leurs Bonus par `bonusDe`, ses Blessures
 *  maximales, le nombre de combattants qu'il a mis hors de combat (`nombreDeMisHorsDeCombat`), le barème de son modèle de
 *  progression. LDB 21 l.33 ; #5347 */
export const caracDuCombattant = (ref: Combatant, cat: Catalogue = catalogueDuProcessus()): Referent => ({
  carac: (k) => effectiveChar(ref, k, cat),
  bonusDe: (k) => bonusDe(ref, k, undefined, cat),
  blessuresMax: () => ref.wounds.max,
  blessuresRestantes: () => ref.wounds.current,
  misHorsDeCombat: (victime) => nombreDeMisHorsDeCombat([ref], victime),
  bareme: (t) => pxDuBareme(ref, t),
  corruption: () => ref.corruption ?? 0,
  mutations: () => mutationsComptees(ref).length,
  dosesDuJour: (objet) => ref.dosesDuJour?.[objet] ?? 0,
  paPortes: () => paPortes(ref, cat),
  paDuBouclier: () => paDuBouclier(ref, cat),
  mouvement: () => effectiveMovement(ref, cat),
  cransSousLaTaille: (taille) => Math.max(0, sizeGap(taille, tailleCourante(ref), cat)),
  competence: (id) => skillBaseValue(ref, { skill: { id } }, cat),
  niveauDuTalent: (id) => niveauDuTalent(ref, id, cat),
  standing: () => actorStatus(ref, cat).standing,
  reserve: (quoi) => {
    const jauge = jaugesTenues(ref, cat).find((j) => j.porteur === 'vehicule');
    if (!jauge) return 0;
    const { score } = etatDeLaJauge(ref.jauges, jauge);
    return quoi === 'score' ? score : garanti(sureteDe(ref, jauge, cat), jauge.id, 'plage sûre d’une réserve').max - score;
  },
  condition: (etat) => ref.conditions.find((x) => x.id === etat)?.value ?? 0,
});

/** Le référent du lanceur `ref`, la cible de l'op `cible` lisible par `surLaCible`. #6215 */
export const referentDuLancer = (ref: Combatant, cible: Combatant, cat: Catalogue = catalogueDuProcessus()): Referent =>
  ({ ...caracDuCombattant(ref, cat), cible: caracDuCombattant(cible, cat) });

/** Le référent d'un profil lu par `lire` : Bonus nus. */
export const lectureDuProfil = (lire: LectureDeCarac): Referent => ({ carac: lire, bonusDe: (k) => bonus(lire(k)) });

/** Le référent d'une entrée publique : un combattant, un profil, ou un référent déjà formé. */
const referentDe = (ref: Combatant | LectureDeCarac | Referent, cat: Catalogue): Referent =>
  typeof ref === 'function' ? lectureDuProfil(ref) : 'bonusDe' in ref ? ref : caracDuCombattant(ref, cat);

/** Évaluation commune des deux grammaires : `jet` résout le terme de jet que `J` admet. */
export function evaluer<J>(
  f: FormuleDe<J>, ref: Referent, jet: (t: J) => number,
  indice: number | undefined = undefined,
  stacks: number | undefined = undefined,
  gap: number | undefined = undefined,
  woundsDealt: number | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
): number {
  if (typeof f === 'number') return f;
  if (typeof f !== 'object' || f === null) return 0; // formule malformée (donnée invalide) → 0, jamais un crash en plein combat
  const sous = (g: FormuleDe<J>): number => evaluer(g, ref, jet, indice, stacks, gap, woundsDealt, cat);
  if ('bonusOf' in f) return ref.bonusDe(f.bonusOf);
  if ('charOf' in f) return ref.carac(f.charOf);
  if ('indiceOf' in f) return indice ?? 0;
  if ('stacks' in f) return stacks ?? 0;
  if ('engagedAdvantageGap' in f) return gap ?? 0;
  if ('woundsDealt' in f) return woundsDealt ?? 0;
  if ('degatsDuCoup' in f) return ref.degatsDuCoup?.() ?? 0;
  if ('niDuSort' in f) return ref.niDuSort?.() ?? 0;
  if ('blessuresMax' in f) return ref.blessuresMax?.() ?? 0;
  if ('blessuresRestantes' in f) return ref.blessuresRestantes?.() ?? 0;
  if ('misHorsDeCombat' in f) return ref.misHorsDeCombat?.(f.victime) ?? 0;
  if ('tailleDuNavire' in f) return ref.tailleDuNavire?.() ?? 0;
  if ('valeurCargaison' in f) return ref.valeurCargaison?.(f.valeurCargaison) ?? 0;
  if ('bareme' in f) return ref.bareme?.(f) ?? 0;
  if ('corruption' in f) return ref.corruption?.() ?? 0;
  if ('mutations' in f) return ref.mutations?.() ?? 0;
  if ('dosesDuJour' in f) return ref.dosesDuJour?.(f.dosesDuJour.id) ?? 0;
  if ('paPortes' in f) return ref.paPortes?.() ?? 0;
  if ('paDuBouclier' in f) return ref.paDuBouclier?.() ?? 0;
  if ('movement' in f) return ref.mouvement?.() ?? 0;
  if ('cransSousLaTaille' in f) return ref.cransSousLaTaille?.(f.cransSousLaTaille) ?? 0;
  if ('skillOf' in f) return ref.competence?.(f.skillOf.id) ?? 0;
  if ('niveauDuTalent' in f) return ref.niveauDuTalent?.(f.niveauDuTalent.id) ?? 0;
  if ('tailleDuLieu' in f || 'presents' in f || 'mise' in f) return 0;
  if ('reserve' in f) return ref.reserve?.(f.reserve) ?? 0;
  if ('standing' in f) return ref.standing?.() ?? 0;
  if ('etat' in f) return ref.condition?.(f.etat) ?? 0;
  if ('surLaCible' in f) return evaluer((f as { surLaCible: FormuleDe<J> }).surLaCible, ref.cible ?? cibleNonLiee(), jet, indice, stacks, gap, woundsDealt, cat);
  if ('rule' in f) { const v = regleActive(f.rule, cat); return typeof v === 'number' && Number.isFinite(v) ? v : 0; }
  if ('minimum' in f) return Math.max(f.minimum, sous(f.of));
  if ('parTranche' in f) return Math.floor(sous(f.of) / f.parTranche);
  if ('sum' in f) return f.sum.reduce<number>((acc, term) => acc + sous(term), 0);
  if ('times' in f) return sous(f.times.of) * sous(f.times.facteur);
  return jet(f as J);
}

/** Un dé resté dans une formule dont la porte a posé les dés (`poserLesDes`) n'est pas tombé : il lève. #7587 */
function deNonTombe(spec: DiceSpec): never {
  throw new Error(`#7587 — dé ${formatDice(spec)} non tombé : la porte l'ouvre avant (\`demandesDeDes\`).`);
}

/** Résout une formule sans dé, ou aux dés posés, contre son référent (`ref`). `rolled` = valeur du
 *  jet courant d'un `rollThreshold` (injectée par l'op ; 0 hors de ce contexte) ; `indice` = Indice
 *  de l'attaque naturelle d'une manœuvre (`{indiceOf}`, 0 hors contexte). */
export function resolveFormula(
  f: Formula, ref: Combatant | Referent,
  rolled: number | undefined = undefined,
  indice: number | undefined = undefined,
  stacks: number | undefined = undefined,
  gap: number | undefined = undefined,
  woundsDealt: number | undefined = undefined,
  drs: DrsDuCtx = {},
  cat: Catalogue = catalogueDuProcessus(),
): number {
  return evaluer<TermeDeJet>(f, referentDe(ref, cat), (t) => valeurDuTerme(t, deNonTombe, rolled, drs), indice, stacks, gap, woundsDealt, cat);
}

/** Valeur d'une formule dont chaque terme `{dice}` vaut `de(spec, rang)`, `rang` comptant les termes de dés dans
 *  l'ordre d'évaluation : la valeur d'une définition liée sur les dés que la porte a posés. Hors Test, `{rolled}` et
 *  `{dr}` valent 0 ; `indice`, `stacks`, `gap`, `woundsDealt` et `drs` sont ceux de `resolveFormula`. PUR. */
export function valeurAuxDes(
  f: Formula, ref: Combatant | Referent, de: (spec: DiceSpec, rang: number) => number, cat: Catalogue = catalogueDuProcessus(),
  indice: number | undefined = undefined,
  stacks: number | undefined = undefined,
  gap: number | undefined = undefined,
  woundsDealt: number | undefined = undefined,
  drs: DrsDuCtx = {},
): number {
  let rang = 0;
  return evaluer<TermeDeJet>(f, referentDe(ref, cat), (t) => valeurDuTerme(t, (spec) => de(spec, rang++), undefined, drs), indice, stacks, gap, woundsDealt, cat);
}

/** Le DR que lit le terme `t`, 0 hors d'un Test. */
const valeurDuDR = (t: Extract<TermeDeJet, { dr: unknown }>, drs: DrsDuCtx): number => drLu(drs, t.dr === true ? undefined : t.dr) ?? 0;

/** Les dés `spec` comptent-ils autant de dés que le DR ? */
export const estAuDR = (spec: DiceSpec | DesAuDR): spec is DesAuDR => typeof spec.n === 'object';

/** Les dés à lancer pour `spec` sous les DR `drs`, `undefined` quand aucun ne tombe. HEPG 45 l.69 */
export function desTires(spec: DiceSpec | DesAuDR, drs: DrsDuCtx): DiceSpec | undefined {
  if (!estAuDR(spec)) return spec;
  const n = Math.max(0, drLu(drs, undefined) ?? 0);
  return n ? { n, sides: spec.sides } : undefined;
}

/** La valeur des dés `spec`, résolus par `de` ; 0 sans dé à lancer. */
const valeurDesDes = (spec: DiceSpec | DesAuDR, de: (spec: DiceSpec) => number, drs: DrsDuCtx): number => {
  const tires = desTires(spec, drs);
  return tires ? de(tires) : 0;
};

/** Le terme de jet `t`, son dé résolu par `de`. */
const valeurDuTerme = (t: TermeDeJet, de: (spec: DiceSpec) => number, rolled?: number, drs: DrsDuCtx = {}): number =>
  ('rolled' in t ? rolled ?? 0 : 'dr' in t ? valeurDuDR(t, drs) : 'tire' in t ? valeurNonLiee(t) : valeurDesDes(t.dice, de, drs));

/** Le DR que lit un terme `{ dr }`, une échelle ou un palier : celui du Test courant, ou celui que nomme `de`. LRCC 23 l.235 ;
 *  LDB 47 l.17 */
export function drLu(drs: DrsDuCtx, de: PerSL['de']): number | undefined {
  if (de === undefined) return drs.issue?.sl;
  if (de === 'auteur') return drs.jetDeLAuteur?.sl ?? jetDeLAuteurNonLie();
  const champ = CHAMP_DU_DR[de];
  return drs[champ] ?? drDuLancerNonLie(champ);
}

/** Le DR du Test de l'auteur lu hors de la branche de ce Test : anomalie de portée, jamais un 0 muet. */
function jetDeLAuteurNonLie(): never {
  throw new Error('MyEdO/game#7491 — DR du Test de l’auteur lu hors d’un Test que l’auteur jette (OpsCtx.jetDeLAuteur, FlowTest.jeteur).');
}

/** Un DR du lancer lu hors d'un contexte de lancer qui le pose : anomalie de portée, jamais un 0 muet. */
function drDuLancerNonLie(champ: (typeof CHAMP_DU_DR)[keyof typeof CHAMP_DU_DR]): never {
  throw new Error(`#5363 — DR du lancer lu hors du contexte d'un lancer qui le pose (OpsCtx.${champ}, ctxDuLancer).`);
}

/** Un terme `surLaCible` évalué sans référent de cible : anomalie de portée, jamais un 0 muet. #6215 */
export function cibleNonLiee(): never {
  throw new Error(`#6215 — terme « surLaCible » évalué sans cible (Referent.cible, referentDuLancer).`);
}

/** Une valeur liée atteint l'évaluation sans avoir été tirée : anomalie de portée, jamais un 0 muet. */
export function valeurNonLiee(t: TermeLie): never {
  throw new Error(`#1652 — valeur liée « ${t.tire} » évaluée hors de la portée d'un Flow qui la tire (lierLesTirages).`);
}

/** Le nombre `v`, ses Points de Péché déjà liés au lancer (`lierLePeche`, `engine/miscast.ts`) ; non liés, anomalie de portée.
 *  MDG 50 l.55 */
export function nombreLie(v: number | z.output<typeof sinPointsSchema>): number {
  if (typeof v === 'number') return v;
  throw new Error('MyEdO/game#6255 — Points de Péché évalués hors du lancer qui les lie (lierLePeche).');
}

/** Valeur d'une quantité lue avant tout jet, contre son référent : aucun RNG, aucun terme de jet. */
export function valeurSansTirage(f: FormuleSansTirage, ref: Combatant | LectureDeCarac | Referent, cat: Catalogue = catalogueDuProcessus()): number {
  return evaluer<never>(f, referentDe(ref, cat), (t) => t, undefined, undefined, undefined, undefined, cat);
}

/** Valeur d'une quantité lue une fois le Test joué (`FormuleAuDR`), aux DR `drs` : aucun RNG. */
export function valeurAuDR(f: FormuleAuDR, ref: Combatant | Referent, drs: DrsDuCtx, cat: Catalogue = catalogueDuProcessus()): number {
  return evaluer<TermeDeDR>(f, referentDe(ref, cat), (t) => valeurDuDR(t, drs), undefined, undefined, undefined, undefined, cat);
}

/** Un terme lu sur un acteur évalué dans une quantité sans acteur : anomalie de grammaire, jamais un 0 muet. MyEdO/game#6498 */
function acteurNonLie(): never {
  throw new Error(`MyEdO/game#6498 — terme lu sur un acteur évalué dans une quantité sans acteur (formuleSansActeurSchema).`);
}

/** Un terme de jet évalué hors de tout Test : anomalie de grammaire, jamais un 0 muet. MyEdO/game#5460 */
function jetNonLie(): never {
  throw new Error(`MyEdO/game#5460 — terme de jet évalué dans une quantité sans acteur ni Test.`);
}

/** Valeur d'une quantité sans acteur : aucun RNG, aucun référent ; un terme qui lit un acteur (`acteurNonLie`) ou un jet
 *  (`jetNonLie`) lève. MyEdO/game#6498 */
export function valeurSansActeur(f: Formula, cat: Catalogue = catalogueDuProcessus()): number {
  return evaluer<TermeDeJet>(f, { carac: acteurNonLie, bonusDe: acteurNonLie }, jetNonLie, undefined, undefined, undefined, undefined, cat);
}

/** Valeur d'un prix lié (`FormuleLiee`) contre son référent : aucun RNG ; une valeur liée encore là n'a pas été tirée,
 *  elle lève (`valeurNonLiee`). */
export function valeurLiee(f: FormuleLiee, ref: Combatant | Referent, cat: Catalogue = catalogueDuProcessus()): number {
  return evaluer<TermeLie>(f, referentDe(ref, cat), valeurNonLiee, undefined, undefined, undefined, undefined, cat);
}

/** La lecture des Indices formulés d'un porteur de Traits (`PorteurDeTraits`, `engine/statEntry.ts`) sur
 *  son profil (statbloc, ou Caractéristiques effectives et Compétences d'un combattant), Bonus nus : l'Indice est figé. CRB 070 l.527 */
export const indiceSurLeProfil = (ref: Combatant | LectureDeCarac, cat: Catalogue = catalogueDuProcessus()) => (f: FormuleSansTirage): number =>
  valeurSansTirage(f, typeof ref === 'function' ? lectureDuProfil(ref) : { ...lectureDuProfil((k) => effectiveChar(ref, k, cat)), competence: caracDuCombattant(ref, cat).competence }, cat);

/** Bonus de l'échelle « par +N DR » (`PerSL`) au DR qu'elle lit dans `drs`. */
export function slBonus(drs: DrsDuCtx, p?: PerSL): number {
  if (!p) return 0;
  const sl = drLu(drs, p.de);
  if (sl == null || !Number.isFinite(sl)) return 0; // DR absent OU non fini → 0 (jamais de NaN propagé)
  const magnitude = p.enCasDEchec ? Math.max(0, -sl) : Math.max(0, sl);
  const compte = p.apresLePremier ? Math.max(0, magnitude - 1) : magnitude; // CRB 024 l.26-27 ; CRB 042 l.105
  const ajout = Math.floor(compte / Math.max(1, p.every)) * p.amount;
  return p.max === undefined ? ajout : Math.min(p.max, ajout); // VDM 51 l.136 ; VDM 63 l.149
}

/** La quantité que `q` ajoute au DR qu'elle lit dans `drs`, sa formule lue contre `ref` ; 0 sans elle. LDB 47 l.17, l.477, l.513 ; VDM 39 l.186 */
export function quantiteParDR(q: FormuleParDR | undefined, drs: DrsDuCtx, ref: Combatant | Referent, cat: Catalogue = catalogueDuProcessus()): number {
  return q ? slBonus(drs, { every: q.every, amount: 1, de: q.de }) * Math.max(0, valeurSansTirage(q.formule, ref, cat)) : 0;
}
/** La plus petite des deux formules `a` et `b`. */
export const auPlus = (a: Formula, b: Formula): Formula =>
  ({ sum: [b, { times: { of: { minimum: 0, of: { sum: [b, { times: { of: a, facteur: -1 } }] } }, facteur: -1 } }] });
