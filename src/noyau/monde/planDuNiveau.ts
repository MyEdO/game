/**
 * Le plan conseillé d'un niveau de carrière et la progression pure d'un héros jusqu'à un niveau : l'équipement que
 * vise le plan de carrière de l'archétype (`planDe`) et qui manque au héros, puis les achats que le noyau offre
 * (`buildAdvancementView`), le passage au niveau suivant compris, simulés hors partie (`simulerAchatsDeProgression`) ;
 * leur exécuteur dans une partie (`suivreLePlan`). LDB 07 l.118-131 ; CRB 018 l.21-25 ; CRB 048 l.45 ;
 * MyEdO/game#5303 ; MyEdO/game#5600 ; MyEdO/game#5601
 */
import { interditALEspece } from '../../engine/acquisitionTalents';
import { poserLInventaire } from '../../engine/items/pose';
import type { RaisonDuRefus } from '../../engine/raisonsDuRefus';
import {
  niveauAcheve,
  seuilsDAchevement,
  competencesAAmeliorer,
  contexteDeCarriere,
} from '../../engine/advancement';
import { caracteristiqueInexistante } from '../../engine/caracteristiqueInexistante';
import { catalogueDu } from '../../engine/catalogueDu';
import { bourseOf, withBourseMoney } from '../../engine/bourse';
import { casesDuNiveau, couvre } from '../../engine/casesDeCarriere';
import type { FabriqueDId } from '../../engine/fabriqueDId';
import { ensureDefaultLoadout, equipConflicts, objetDeSlot, panoplierChaqueArme, recomputeLoadout } from '../../engine/items/armesDuPorteur';
import { isShieldItem } from '../../engine/items/arme';
import { encombrementPorte, itemsEncumbrance, maxEncumbrance } from '../../engine/items/charge';
import { gabaritDObjet, type GabaritDObjet } from '../../engine/items/gabarit';
import { add, subtract, type Money } from '../../engine/money';
import { refKey } from '../../engine/careerSlots';
import { modeleDe } from '../../engine/modeleDeProgression';
import { degatsSubis, isRepairable } from '../../engine/repair';
import { casterTalents, talentOuvre } from '../../engine/grimoire';
import {
  leDieuReprouveLePort,
  poserLesSetsPermis,
} from '../../engine/magic';
import { priestCult } from '../../engine/canauxDeMagie';
import { castingKindOf } from '../../engine/combatFeatures/dispatch';
import { isPrayerFamily } from '../../engine/combatFeatures/types';
import { cleDeLaListe, fluxDesSorts, sortsDuPnj } from '../../engine/sortsDuPnj';
import type { SourceDeDes } from '../../engine/dice';
import { poolDuJoker } from '../../engine/character';
import type { CharKey, Combatant, ItemInstance } from '../../engine/types';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { entreeDe, type Catalogue, type EntreeDuDataset } from '../../data/schemas/catalogue/catalogue';
import { bandesDe } from '../../data/schemas/catalogue/objets';
import { charAbr, planDesigne, refLabel } from '../../data/schemas/catalogue/libelles';
import { levelsForCareer, premierNiveau } from '../../data/schemas/catalogue/porteurs';
import { parserSousCatalogue } from '../../data/schemas/catalogue/references';
import { objetDeCatalogueSchema, type ObjetDeCatalogue } from '../../data/schemas/grammaire/reference';
import { memeSpecialisation, refCouvre, type RefDesignee } from '../../data/schemas/grammaire/ref';
import type { GesteDuNoyau, GesteFermable } from '../actionsDuNoyau';
import { membreParId } from '../compagnies';
import type { Jeu } from '../etat';
import type { Get } from '../flowTypes';
import type { CatalogueDeLaPartie } from '../machinerieDuNoyau';
import { t } from '../../i18n';
import type { PlayerText } from '../../i18n/playerText';
import { garanti } from '../../lib/garanti';
import { prixDAchat } from '../etalDuMarchand';
import { memoParIdentite, memoParValeur } from '../../lib/memoParIdentite';
import { remettreEtPorter } from '../remiseDObjets';
import { gesteDAchatDuSort } from '../partyFlow';
import { simulerAchatsDeProgression, type GesteDAchatDeProgression } from '../progressionDuHeros';
import { buildAdvancementView, type EtatDAvancement } from './advancement';
import { sourceAuxFaces, type JetDeSource } from '../rollSeam';

/** L'état d'un achat simulé hors de toute partie : hors combat, aucun drapeau, aucun porteur. */
export const HORS_COMBAT: EtatDAvancement = { battle: null, flags: {}, party: [], compagnies: [], detenus: [], possessions: [], horsPartie: true };

type PlanDeCarriere = EntreeDuDataset<'plansDeCarriere'>;

type VueDAvancement = ReturnType<typeof buildAdvancementView>;

/** `points` : les Augmentations exigées de chaque Caractéristique et de chaque Compétence ; `competences` : le nombre de
 *  Compétences qui les atteignent. LDB 07 l.124-131 ; CRB 048 l.45 */
export type Exigence = { type: 'completion'; points: ReturnType<typeof seuilsDAchevement>; competences: number } | { type: 'cases'; cases: number; seuil: number };

/** L'exigence du niveau courant de `c`, lue du moteur (`modeleDe(c).passage`, `seuilsDAchevement`
 *  de l'entrée qu'il y tient, `casesDuNiveau`) ; `null` au-delà du dernier seuil d'un passage par cases. LDB 07 l.124-131 ; CRB 048 l.45 */
export function exigenceDuNiveau(c: Combatant, cat: Catalogue = catalogueDuProcessus()): Exigence | null {
  const niveau = c.careerLevel ?? 1;
  const passage = modeleDe(c).passage;
  switch (passage.type) {
    case 'completion': {
      const { niveau: entree = { niveau }, skillSlots } = contexteDeCarriere(c, c.career ?? '', niveau, cat);
      return { type: 'completion', points: seuilsDAchevement(entree, cat), competences: competencesAAmeliorer(skillSlots.length, cat) };
    }
    case 'cases': {
      const seuil = passage.seuils[niveau - 1];
      return seuil === undefined ? null : { type: 'cases', cases: casesDuNiveau(c, c.career ?? '', niveau), seuil };
    }
  }
}

/** Une condition du niveau courant : où le héros en est (`n`) sur ce qu'elle demande (`sur`), les points de chaque
 *  Augmentation qu'elle compte (`points`), les Caractéristiques qu'elle vise (`caracs`). */
export type ConditionDuNiveau = { n: number; sur: number } & (
  | { genre: 'cases' } | { genre: 'talent' } | { genre: 'competences'; points: number } | { genre: 'caracteristiques'; points: number; caracs: readonly CharKey[] });

/** Chaque condition de l'exigence du niveau courant de `c` (`exigenceDuNiveau`), lue de sa vue d'avancement `vue` ;
 *  aucune sans exigence. LDB 07 l.124-131 ; CRB 048 l.45 */
export function conditionsDuNiveau(c: Combatant, vue: VueDAvancement, cat: Catalogue = catalogueDuProcessus()): ConditionDuNiveau[] {
  const exigence = exigenceDuNiveau(c, cat);
  if (!exigence) return [];
  if (exigence.type === 'cases') return [{ genre: 'cases', n: exigence.cases, sur: exigence.seuil }];
  const { points, competences } = exigence;
  const caracs = vue.chars.filter((r) => r.inCareer && !caracteristiqueInexistante(c, r.key, cat));
  return [
    { genre: 'caracteristiques', points: points.caracteristiques, caracs: caracs.map((r) => r.key), n: caracs.filter((r) => r.advances >= points.caracteristiques).length, sur: caracs.length },
    { genre: 'competences', points: points.competences, n: Math.min(competences, vue.competencesDeCompletionValidees), sur: competences },
    { genre: 'talent', n: Number(vue.talentDuNiveauAcquis), sur: 1 },
  ];
}

/** Ce que dit une condition du niveau (`ConditionDuNiveau`). LDB 07 l.124-131 ; CRB 048 l.45 */
export function libelleDeLaCondition(c: ConditionDuNiveau, cat: Catalogue): PlayerText {
  switch (c.genre) {
    case 'cases': return t('ecran.progression.condition.cases');
    case 'caracteristiques': return t('ecran.progression.condition.caracteristiques', { points: c.points, caracs: c.caracs.map((k) => charAbr(k, cat)).join(', ') });
    case 'competences': return t('ecran.progression.condition.competences', { points: c.points, nombre: c.sur });
    case 'talent': return t('ecran.progression.condition.talent');
  }
}

/** Une offre de la vue d'avancement : son libellé et le geste de son achat. */
export interface OffreDAchat<Achat extends GesteDAchatDeProgression> {
  label: string;
  geste: Achat;
}

export interface OffreDeCarac extends OffreDAchat<VueDAvancement['chars'][number]['geste']> {
  id: CharKey;
  points: number;
  cout: number | null;
  refus: RaisonDuRefus | null;
}

export interface OffreDeTalent extends OffreDAchat<NonNullable<VueDAvancement['talents'][number]['geste']>> {
  ref: RefDesignee;
  possede: number;
  cout: number;
  auMaxi: boolean;
  duNiveau: boolean;
  horsCarriere?: true;
  refus: RaisonDuRefus | null;
}

function distinctesParRef<T>(rangees: readonly T[], refDe: (rangee: T) => RefDesignee): T[] {
  const vues = new Set<string>();
  return rangees.filter((r) => {
    const ref = refDe(r);
    const cle = refKey(ref.id, ref.spec);
    if (vues.has(cle)) return false;
    vues.add(cle);
    return true;
  });
}

/** L'Augmentation de la rangée `r` s'offre-t-elle : de la carrière du porteur, ou toute rangée à qui n'en a pas. LDB 07 l.91 ; CRB 018 l.69 */
const sOffre = (vue: VueDAvancement, r: { inCareer: boolean }): boolean => r.inCareer || !vue.career;

/** Les Compétences de carrière de la vue (`sOffre`), chacune à sa rangée. */
const offresDesRangees = (vue: VueDAvancement) => vue.skills.filter((r) => sOffre(vue, r)).map((r) => ({
  ref: r.skill, label: r.label, points: r.advances, cout: r.nextCost, caracteristique: r.characteristic,
  geste: r.geste, refus: r.refus, dansUnEmplacement: r.dansUnEmplacement,
}));

/** Les Compétences des emplacements à désigner de la vue. */
const offresDesEmplacements = (vue: VueDAvancement): ReturnType<typeof offresDesRangees> => vue.skillSlotsOpen.flatMap((r) => r.options.map((o) => ({
  ref: o.skill, label: o.display, points: o.ownedAdvances, cout: o.nextCost, caracteristique: o.characteristic,
  geste: o.geste, refus: o.refus, dansUnEmplacement: true,
})));

/** Les Compétences de carrière de la vue, celles des emplacements à désigner comprises, une fois chacune. */
export const offresDeCompetence = (vue: VueDAvancement) => distinctesParRef([...offresDesRangees(vue), ...offresDesEmplacements(vue)], (r) => r.ref);

/** Les Talents de la vue, les options d'un emplacement à choix comprises, une fois chacun. */
export function offresDeTalent(vue: VueDAvancement): OffreDeTalent[] {
  return distinctesParRef(vue.talents.flatMap((r): OffreDeTalent[] => r.options
    ? r.options.map((o) => ({
      ref: o.geste.args[1], label: o.display, possede: o.times, cout: o.nextCost, auMaxi: o.maxReached, geste: o.geste, duNiveau: r.duNiveau, refus: o.refus,
    }))
    : [{
      ref: r.geste.args[1], label: r.label, possede: r.times, cout: r.nextCost, auMaxi: r.maxReached, geste: r.geste, duNiveau: r.duNiveau, ...(r.horsCarriere ? { horsCarriere: r.horsCarriere } : {}), refus: r.refus,
    }]), (r) => r.ref);
}

/** Ce que le héros `membreId` a déjà et qu'un emplacement à désigner de sa vue peut tenir : l'emplacement (`entry`) et
 *  le geste qui l'y désigne sans achat, par Compétence et par Talent (`refKey`). LDB 09 l.34-44 ; CRB 045 l.25 */
export function designationsOffertes(vue: VueDAvancement, membreId: string) {
  const offre = (r: { slotKey: string; entry: string }, ref: RefDesignee) =>
    [refKey(ref.id, ref.spec), { entry: r.entry, geste: { verbe: 'designerLeCreneau', args: [membreId, r.slotKey, ref] } satisfies GesteDuNoyau }] as const;
  return {
    competences: new Map(vue.skillSlotsOpen.flatMap((r) => r.options.filter((o) => o.ownedAdvances > 0).map((o) => offre(r, o.skill)))),
    talents: new Map(vue.talents.flatMap((r) => (r.options ?? []).filter((o) => o.owned).map((o) => offre(r, o.geste.args[1])))),
  };
}

/** Les Caractéristiques de carrière de la vue (`sOffre`). */
export const offresDeCarac = (vue: VueDAvancement): OffreDeCarac[] => vue.chars.filter((r) => sOffre(vue, r)).map((r) => ({
  id: r.key, label: r.label, points: r.advances, cout: r.nextCost, geste: r.geste, refus: r.refus,
}));

/** Le niveau suivant de la carrière dans la vue, s'il existe : l'entrée que le héros tient à ce rang, sinon celle d'origine. */
export const niveauSuivant = (vue: VueDAvancement) => vue.targets.find((r) => r.niveau === vue.careerLevel + 1);

/** Une Caractéristique ou une Compétence de carrière, cible d'Augmentations. */
export type CibleDuPas = { genre: 'carac'; id: CharKey } | { genre: 'competence'; ref: { id: string; spec?: string } };

/** L'offre de la cible d'un pas dans la vue `vue` : sa Caractéristique (`offresDeCarac`) ou sa Compétence
 *  (`offresDeCompetence`), spécialisation comprise ; `undefined` hors carrière. */
export function offreDuPas(vue: VueDAvancement, cible: CibleDuPas) {
  if (cible.genre === 'carac') return offresDeCarac(vue).find((r) => r.id === cible.id);
  const { id, spec } = cible.ref;
  const visee = (r: { ref: RefDesignee }): boolean => r.ref.id === id && memeSpecialisation(r.ref.spec, spec);
  return offresDesRangees(vue).find(visee) ?? offresDesEmplacements(vue).find(visee);
}

/** Les points que les Augmentations de `cible` ont ajoutés à sa valeur chez `c` (0 pour une Compétence inconnue). */
export function pointsDe(c: Combatant, cible: CibleDuPas): number {
  if (cible.genre === 'carac') return c.charAdvances?.[cible.id] ?? 0;
  return c.skills.find((s) => s.id === cible.ref.id && memeSpecialisation(s.spec, cible.ref.spec))?.advances ?? 0;
}

/** Un pas de progression : jusqu'au prochain multiple de cinq points. */
export const PAS = 5;
/** Le but en points d'un pas depuis `points` : le prochain multiple de `PAS`. */
export const butDuPas = (points: number): number => points + PAS - (points % PAS);

/** `c` doté de PX sans borne, pour chiffrer un achat sans que ses PX le refusent. */
export const budgetDeDevis = (c: Combatant): Combatant => ({ ...c, xp: Number.MAX_SAFE_INTEGER });

/** Les achats de `geste` qui portent ses points de `points` à `but`, simulés : le héros, combien de fois, et leur coût. */
export function simulerUnPas(c: Combatant, geste: GesteDAchatDeProgression, points: number, but: number, cat: Catalogue = catalogueDuProcessus()) {
  const fois = Math.ceil((but - points) / modeleDe(c).pas);
  const r = simulerAchatsDeProgression({ ...HORS_COMBAT, catalogue: cat }, c, Array.from({ length: fois }, () => geste));
  return { ...r, fois: r.couts.length, cout: r.couts.reduce((s, x) => s + x, 0) };
}

/** Une étape d'un plan de niveau : l'achat et son geste, ou l'objet du plan, combien de fois, son libellé et ce qu'il
 *  coûte en PX en tout ; `points` : ce qu'une étape d'Augmentations ajoute à la valeur ; `flux` : les flux de dés qui
 *  décident d'un Talent et de ses sorts inclus. */
export type EtapeDuPlan = (
  | { genre: 'carac'; id: CharKey; points: number; geste: GesteDAchatDeProgression }
  | { genre: 'competence'; ref: { id: string; spec?: string }; points: number; geste: GesteDAchatDeProgression }
  | { genre: 'talent'; ref: { id: string; spec?: string }; geste: GesteDAchatDeProgression; flux: readonly string[] }
  | { genre: 'sort'; id: string; geste: GesteDAchatDeProgression }
  | { genre: 'niveau'; geste: GesteDAchatDeProgression }
  | { genre: 'objet'; ref: ObjetDuPlan['ref'] }
) & { label: string; fois: number; cout: number };

/** Une étape d'Augmentations, de Talent, de sort ou de niveau, achetée par son geste. */
type EtapeDeProgression = Exclude<EtapeDuPlan, { genre: 'objet' }>;

/** Un achat que le noyau offre : une Augmentation de Caractéristique ou de Compétence, un Talent, le niveau `niveau` de
 *  sa carrière, ou un sort ; ou un objet du catalogue, que le canal de l'appelant achète. */
export type AchatAuNoyau =
  | { genre: 'carac'; id: CharKey }
  | { genre: 'competence'; ref: RefDesignee }
  | { genre: 'talent'; ref: RefDesignee }
  | { genre: 'niveau'; niveau: number }
  | { genre: 'sort'; id: string }
  | { genre: 'objet'; ref: ObjetDuPlan['ref'] };

/** L'achat d'un objet du catalogue. */
export type AchatDObjet = Extract<AchatAuNoyau, { genre: 'objet' }>;

/** Un achat qu'un plan de carrière nomme et qu'une sélection du jeu juge. */
type AchatDuPlan = Extract<AchatAuNoyau, { genre: 'talent' | 'sort' | 'competence' | 'carac' }>;

/** Ce que le jeu fait jouer : un achat hors sélection est sauté par le plan et départagé après les autres. */
export type SelectionDuJeu = (achat: AchatDuPlan | AchatDObjet) => boolean;

/** L'offre du Talent `ref` dans la vue `vue`, sa spécialisation comprise. */
export const talentDeLaVue = (vue: VueDAvancement, ref: RefDesignee): OffreDeTalent | undefined =>
  offresDeTalent(vue).find((r) => r.ref.id === ref.id && memeSpecialisation(r.ref.spec, ref.spec));

/** L'offre de l'achat `a` au héros `heroId` de l'état `s`, lue du noyau : la rangée de sa vue d'avancement
 *  (`buildAdvancementView`, `offreDuPas`, `talentDeLaVue`) ou l'achat du sort (`gesteDAchatDuSort`) ; `null` si le noyau ne l'offre pas. */
export function offreDAchat(s: Jeu, heroId: string, a: Exclude<AchatAuNoyau, AchatDObjet>): GesteFermable | null {
  if (a.genre === 'sort') return gesteDAchatDuSort(s, heroId, a.id);
  const c = membreParId(s, heroId);
  if (!c) return null;
  const vue = buildAdvancementView(s, c);
  switch (a.genre) {
    case 'carac':
    case 'competence': return offreDuPas(vue, a) ?? null;
    case 'talent': return talentDeLaVue(vue, a.ref) ?? null;
    case 'niveau': return vue.targets.find((t) => t.niveau === a.niveau) ?? null;
  }
}

/** Le plan de carrière de `c` : celui que désigne `c.planDeCarriere` (`planDesigne`), sinon celui qui porte l'id de sa carrière (`plans-de-carriere.json`), le plan par défaut de
 *  la carrière. #1816 */
export function planDe(c: Pick<Combatant, 'career' | 'planDeCarriere'>, cat: Catalogue = catalogueDuProcessus()): PlanDeCarriere | undefined {
  return planDesigne(c, cat) ?? entreeDe('plansDeCarriere', c.career, cat);
}

/** Un pas d'un plan de carrière : son niveau de carrière, l'achat qu'il nomme et sa cible, le rang du Talent, 1 pour un
 *  sort ou les points d'Augmentations. */
export interface PasDuPlan { niveau: number; achat: AchatDuPlan; cible: number }

/** La cible du `fois`-ième pas d'un même achat : le rang d'un Talent, 1 pour un sort connu, des points d'Augmentations. */
function cibleDuPas(achat: AchatDuPlan, fois: number): number {
  switch (achat.genre) {
    case 'talent': return fois;
    case 'sort': return 1;
    case 'competence':
    case 'carac': return fois * PAS;
  }
}

/** Les pas de `plan` (`tousLesPas`) jusqu'au niveau `jusquA`. */
export const pasDuPlan = (plan: PlanDeCarriere, jusquA = Infinity): readonly PasDuPlan[] => (jusquA === Infinity ? tousLesPas(plan) : tousLesPas(plan).filter((p) => p.niveau <= jusquA));

/** Les pas de `plan`, dans l'ordre du plan : par niveau croissant, les Talents, puis les
 *  sorts, puis les Compétences, puis les Caractéristiques ; le k-ième pas d'un même achat vise le rang k d'un Talent, k
 *  `PAS` d'une Compétence ou d'une Caractéristique ; un sort vise d'être connu. */
const tousLesPas = memoParIdentite((plan: PlanDeCarriere): readonly PasDuPlan[] => {
  const sorts = plan.spells ?? {};
  const niveaux = [...new Set([plan.talents, sorts, plan.skills, plan.characteristics].flatMap((r) => Object.keys(r).map(Number)))]
    .sort((a, b) => a - b);
  const vus = new Map<string, number>();
  return niveaux.flatMap((n) => {
    const cle = String(n) as keyof PlanDeCarriere['talents'];
    const achats: AchatDuPlan[] = [
      ...(plan.talents[cle] ?? []).map((ref): AchatDuPlan => ({ genre: 'talent', ref })),
      ...(sorts[cle] ?? []).map(({ id }): AchatDuPlan => ({ genre: 'sort', id })),
      ...(plan.skills[cle] ?? []).map((ref): AchatDuPlan => ({ genre: 'competence', ref })),
      ...(plan.characteristics[cle] ?? []).map((id): AchatDuPlan => ({ genre: 'carac', id })),
    ];
    return achats.map((achat) => {
      const k = achat.genre === 'carac' || achat.genre === 'sort' ? `${achat.genre}:${achat.id}` : `${achat.genre}:${refKey(achat.ref.id, achat.ref.spec)}`;
      const fois = (vus.get(k) ?? 0) + 1;
      vus.set(k, fois);
      return { niveau: n, achat, cible: cibleDuPas(achat, fois) };
    });
  });
});

/** Un objet de l'équipement d'un plan de carrière : son niveau de carrière et sa référence au catalogue. */
export interface ObjetDuPlan { niveau: number; ref: Pick<ObjetDeCatalogue, 'id' | 'spec'> }

/** Les objets de l'équipement de `plan` jusqu'au niveau `jusquA`, par niveau croissant, dans l'ordre de la donnée, chacun
 *  lu sous le catalogue comme un objet du catalogue (`objetDeCatalogueSchema`) ; le même objet nommé deux fois vaut deux
 *  objets. Lève sur un objet hors catalogue. */
export function equipementDuPlan(plan: PlanDeCarriere, jusquA = Infinity, cat: Catalogue = catalogueDuProcessus()): ObjetDuPlan[] {
  return Object.entries(plan.equipement)
    .map(([cle, refs]) => ({ niveau: Number(cle), refs: refs ?? [] }))
    .filter(({ niveau }) => niveau <= jusquA)
    .sort((a, b) => a.niveau - b.niveau)
    .flatMap(({ niveau, refs }) => refs.map((ref) => {
      const objet = parserSousCatalogue(objetDeCatalogueSchema, ref, cat);
      if (!objet.success) throw new Error(`equipementDuPlan : ${plan.id}, niveau ${niveau}, ${ref.id} hors du catalogue`);
      return { niveau, ref: objet.data };
    }));
}

/** Le niveau `n`, puis chaque niveau suivant où `plan` attend un objet de plus. MyEdO/game#7875 */
export const niveauxAEquiper = (plan: PlanDeCarriere, n: number): number[] => [n, ...Object.keys(plan.equipement).map(Number).filter((x) => x > n).sort((a, b) => a - b)];

/** L'objet du plan d'id `id`, tel que le catalogue le donne, lu et jamais posé dans l'état. */
const piecesDuPlan = memoParIdentite((cat: Catalogue) => memoParValeur((id: string): Readonly<GabaritDObjet> => garanti(gabaritDObjet(id, undefined, undefined, cat), id, 'objet du plan')));

/** L'équipement qu'un plan attend au niveau donné : ses objets jusqu'à ce niveau (`equipementDuPlan`), moins chacun qu'un objet
 *  plus tardif du plan jusque-là remplace (`equipConflicts`). MyEdO/game#5601 */
const equipementAttendu = memoParIdentite((cat: Catalogue) => memoParIdentite((plan: PlanDeCarriere) => memoParValeur((n: number): readonly ObjetDuPlan[] => {
  const objets = equipementDuPlan(plan, n, cat);
  const portes = objets.map((o, i) => ({ ...piecesDuPlan(cat)(o.ref.id), uid: String(i), equipped: true }));
  return objets.filter((_, i) => !portes.slice(i + 1).some((tardif) => equipConflicts({ items: [portes[i]] }, tardif, cat).length));
})));

/** La possession d'id `id` couvre-t-elle l'objet `ref` du plan : par `couvre`, ou, armure d'une pièce (`remplace`), par
 *  des PA au moins égaux à ceux de la plus petite bande de l'objet (`bandesDe`, l'objet lui-même s'il est une armure d'une pièce).
 *  MyEdO/game#5601 */
function couvreAuPlan(ref: ObjetDuPlan['ref'], id: string, cat: Catalogue): boolean {
  if (couvre(ref, { id }, cat)) return true;
  const armure = entreeDe('trappings', id, cat);
  const [bande] = bandesDe(ref.id, cat);
  return !!armure?.remplace && !!bande && (bande.pa ?? 0) <= (armure.pa ?? 0);
}

/** `c`, qui n'emporterait que ce qu'il porte et ses possessions `tient` de son plan, serait-il surchargé une fois mis l'armure ou le bouclier `ref`, celle
 *  qu'elle remplace (`equipConflicts`) ôtée ? LDB 61 l.5 ; CRB 085 l.38 ; MyEdO/game#5215 */
function ploieraitSous(c: Combatant, tient: ReadonlySet<ItemInstance>, ref: ObjetDuPlan['ref'], cat: Catalogue): boolean {
  const piece = { ...piecesDuPlan(cat)(ref.id), uid: ref.id, equipped: true };
  if (piece.kind !== 'armor' && !isShieldItem(piece)) return false;
  const otes = equipConflicts(c, piece, cat);
  const emportes = (c.items ?? []).filter((i) => (i.equipped || tient.has(i)) && !otes.includes(i));
  return itemsEncumbrance([...emportes, piece], cat, c) > maxEncumbrance(c, cat);
}

/** L'équipement que le plan de `c` (`planDe`) attend à son niveau courant (`equipementAttendu`), hors l'objet que son dieu
 *  réprouve (`leDieuReprouveLePort`) et l'armure ou le bouclier sous lesquels il ploierait (`ploieraitSous`), devant ce que `c` possède : les objets du plan qu'il n'a pas (`manque`), et ses
 *  possessions qui en couvrent un (`tient`) ; une possession qui sert encore ou se répare (`isRepairable`) compte pour un
 *  objet qu'elle couvre (`couvreAuPlan`), l'armure d'une pièce pour tous ceux qu'elle couvre.
 *  CRB 018 l.25 ; LDB 40 l.25-31 ; LDB 62 l.133 ; MyEdO/game#5601 ; MyEdO/game#5602 */
function planEtPossessions(c: Combatant, cat: Catalogue): { manque: ObjetDuPlan[]; tient: Set<ItemInstance> } {
  const plan = planDe(c, cat);
  const tient = new Set<ItemInstance>();
  if (!plan) return { manque: [], tient };
  const libres = (c.items ?? []).filter((i) => i.trappingId && (degatsSubis(i) === 0 || isRepairable(i, cat)));
  const manque = equipementAttendu(cat)(plan)(c.careerLevel ?? 1).filter(({ ref }) => {
    if (leDieuReprouveLePort(c, piecesDuPlan(cat)(ref.id), cat)) return false;
    const i = libres.findIndex((it) => couvreAuPlan(ref, it.trappingId!, cat));
    if (i < 0) return true;
    tient.add(libres[i]);
    if (!entreeDe('trappings', libres[i].trappingId, cat)?.remplace) libres.splice(i, 1);
    return false;
  });
  return { manque: manque.filter(({ ref }) => !ploieraitSous(c, tient, ref, cat)), tient };
}

/** Les objets du plan de `c` à son niveau courant qu'il ne possède pas (`planEtPossessions`). */
export const equipementManquant = (c: Combatant, cat: Catalogue = catalogueDuProcessus()): ObjetDuPlan[] => planEtPossessions(c, cat).manque;

/** Les possessions de `c` que son plan attend à son niveau courant (`planEtPossessions`). MyEdO/game#7875 */
export const possessionsDuPlan = (c: Combatant, cat: Catalogue): ReadonlySet<ItemInstance> => planEtPossessions(c, cat).tient;

/** Le pas `pas` nomme-t-il `achat` ? Une Caractéristique par sa clé, un sort par son id ; un Talent ou une Compétence
 *  par son id, et par sa spécialisation si le pas en porte une (`refCouvre`). */
function nomme(pas: AchatDuPlan, achat: AchatDuPlan): boolean {
  switch (pas.genre) {
    case 'carac':
    case 'sort': return achat.genre === pas.genre && achat.id === pas.id;
    case 'talent':
    case 'competence': return achat.genre === pas.genre && refCouvre(pas.ref, achat.ref);
  }
}

/** Le rang de `achat` dans `plan` : l'indice du premier pas qui le nomme, `undefined` si aucun. */
export function rangDansLePlan(plan: PlanDeCarriere, achat: AchatDuPlan): number | undefined {
  const i = pasDuPlan(plan).findIndex((p) => nomme(p.achat, achat));
  return i < 0 ? undefined : i;
}

/** Le Talent `id` est-il un Talent de Prière, Béni ou Invocation (`isPrayerFamily` de son `castingKind`) ? LDB 10 l.109 ;
 *  LDB 10 l.623 */
export const estUnTalentDePriere = (id: string, cat: Catalogue = catalogueDuProcessus()): boolean =>
  isPrayerFamily(entreeDe('talents', id, cat)?.combat?.castingKind);

/** Les dieux que la carrière `carriere` offre : les spécialisations de ses Talents de Prière « (Au choix) »
 *  (`estUnTalentDePriere`, `poolDuJoker`), tous Niveaux, que chacun d'eux prend (`diviniteDuTalentDePriere`), une fois,
 *  sans celles que l'espèce `espece` s'interdit (`interditALEspece`). LDB 10 l.109 ; LDB 10 l.623 ; Lustria 35 l.103 */
export function divinitesDeLaCarriere(carriere: string, espece: string, cat: Catalogue = catalogueDuProcessus()): string[] {
  const offres = levelsForCareer(carriere, cat).flatMap((l) => l.talents).flatMap((ref) => (
    'id' in ref && ref.choix != null && estUnTalentDePriere(ref.id, cat) ? [{ id: ref.id, dieux: poolDuJoker('talent', ref, cat) }] : []
  ));
  return [...new Set(offres.flatMap(({ dieux }) => dieux))].filter((dieu) => offres.every(({ id, dieux }) => {
    const spec = diviniteDuTalentDePriere(id, dieu, cat);
    return dieux.includes(spec) && !interditALEspece({ species: espece }, 'talent', { id, spec }, cat);
  }));
}

/** La divinité que nomme le Talent de Prière `id` d'un fidèle de `divinite` : au Talent des Bénédictions (`castingKind`
 *  `beni`), le dieu dont elle est un aspect (`aspectDe`) ; sinon elle-même. DSLF 016 l.31, l.37 ; MyEdO/game#7519 */
export const diviniteDuTalentDePriere = (id: string, divinite: string, cat: Catalogue = catalogueDuProcessus()): string =>
  castingKindOf(id, cat) === 'beni' ? dieuDe(divinite, cat) : divinite;

/** La sélection qui ne retient, des Talents de Prière (`estUnTalentDePriere`), que ceux de la divinité `dieu`
 *  (`diviniteDuTalentDePriere`). */
export const selectionDeLaDivinite = (dieu: string, cat: Catalogue = catalogueDuProcessus()): SelectionDuJeu =>
  (a) => a.genre !== 'talent' || !a.ref.spec || !estUnTalentDePriere(a.ref.id, cat) || memeSpecialisation(a.ref.spec, diviniteDuTalentDePriere(a.ref.id, dieu, cat));

/** Le dieu de `divinite` : celui dont elle est un aspect (`aspectDe`), sinon elle-même. */
const dieuDe = (divinite: string, cat: Catalogue): string => entreeDe('gods', divinite, cat)?.aspectDe?.id ?? divinite;

/** Le Talent `ref` est-il un Talent de Prière d'un autre dieu (`dieuDe`) que celui du culte de `c` (`priestCult`) ?
 *  LDB 10 l.109, l.623 ; SYL 46 l.11 */
function dUnAutreCulte(c: Combatant, ref: RefDesignee, cat: Catalogue): boolean {
  if (ref.spec === undefined || !estUnTalentDePriere(ref.id, cat)) return false;
  const culte = priestCult(c, cat);
  return culte !== undefined && dieuDe(ref.spec, cat) !== dieuDe(culte, cat);
}

/** Le flux de dés où le plan de `c` tire l'offre du pas de Talent `ref` à la cible `cible`. */
const fluxDuPas = (c: Combatant, ref: RefDesignee, cible: number): string => `plan:${c.id}:talent:${refKey(ref.id, ref.spec)}:${cible}`;

/** L'offre de Talent que le plan de `c` prend parmi `offres` au flux `flux` de `des` : parmi celles que `selection` retient,
 *  hors d'un autre culte (`dUnAutreCulte`), le Talent de Prière du culte de `c` (`priestCult`) s'il y en a, puis une tirée ;
 *  `undefined` si `selection` n'en retient aucune. MyEdO/game#6622 */
function choixDuPlan(c: Combatant, flux: string, offres: readonly OffreDeTalent[], des: SourceDeDes, selection: SelectionDuJeu, cat: Catalogue): OffreDeTalent | undefined {
  const retenues = offres.filter((o) => selection({ genre: 'talent', ref: o.ref }) && !dUnAutreCulte(c, o.ref, cat));
  const culte = priestCult(c, cat);
  const duCulte = culte === undefined ? [] : retenues.filter((o) => estUnTalentDePriere(o.ref.id, cat) && memeSpecialisation(o.ref.spec, culte));
  return des(flux).parmi(duCulte.length ? duCulte : retenues, t('pnj.de.talent', { carriere: refLabel('careers', { id: c.career ?? '' }, undefined, cat) }));
}

/** Une étape simulée : le héros après elle, et ses étapes. */
type PasSimule = { heros: Combatant; etapes: EtapeDeProgression[] };

/** Les sorts que le Talent de lanceur `talent`, que `heros` vient d'acheter, lui donne d'office : ceux que `sortsDuPnj`
 *  tire de `des` au quota de sa liste, ses sorts connus pris pour choisis, que `talent` ouvre (`talentOuvre`) et que `selection` retient,
 *  achetés un à un (`acheterLeSort`) ; aucun si `talent` n'est pas un Talent de lanceur. LDB 10 l.623 ;
 *  LDB 10 l.703 ; LDB 10 l.711 */
function sortsInclus(heros: Combatant, talent: RefDesignee, des: SourceDeDes, selection: SelectionDuJeu, cat: Catalogue): PasSimule {
  const lanceur = casterTalents(heros, cat).find((t) => t.talentId === talent.id && memeSpecialisation(t.spec, talent.spec));
  if (!lanceur) return { heros, etapes: [] };
  const connus = heros.spells ?? [];
  let courant = heros;
  const etapes: EtapeDeProgression[] = [];
  for (const id of sortsDuPnj(heros, connus, des, cat, undefined, cleDeLaListe(lanceur))) {
    const sort = garanti(entreeDe('spells', id, cat), id, 'sort inclus');
    if (connus.includes(id) || !talentOuvre(lanceur, sort, cat) || !selection({ genre: 'sort', id })) continue;
    const geste: GesteDAchatDeProgression = { verbe: 'acheterLeSort', args: [courant.id, id] };
    const r = simulerAchatsDeProgression({ ...HORS_COMBAT, catalogue: cat }, courant, [geste]);
    if (r.refus !== null) continue;
    etapes.push({ genre: 'sort', id, label: sort.label, fois: 1, cout: r.couts[0], geste });
    courant = r.heros;
  }
  return { heros: courant, etapes };
}

/** L'achat simulé du Talent `offre` chez `heros`, que les flux `flux` ont décidé, puis ses sorts inclus (`sortsInclus`) ;
 *  `null` si le noyau le refuse. */
function simulerLeTalent(heros: Combatant, offre: OffreDeTalent, flux: readonly string[], des: SourceDeDes, selection: SelectionDuJeu, cat: Catalogue): PasSimule | null {
  const r = simulerAchatsDeProgression({ ...HORS_COMBAT, catalogue: cat }, heros, [offre.geste]);
  if (r.refus !== null) return null;
  const inclus = sortsInclus(r.heros, offre.ref, des, selection, cat);
  const siens = fluxDesSorts(heros.id, cleDeLaListe({ talentId: offre.ref.id, spec: offre.ref.spec }));
  return { heros: inclus.heros, etapes: [{ genre: 'talent', ref: offre.ref, label: offre.label, fois: 1, cout: r.couts[0], geste: offre.geste, flux: [...flux, siens] }, ...inclus.etapes] };
}

/** Une Caractéristique ou une Compétence offerte, et ses points. */
type OffreDePoints = { cible: CibleDuPas; label: string; points: number; geste: GesteDAchatDeProgression };

/** Les Augmentations de `offre` simulées chez `heros` jusqu'à `but` points (`simulerUnPas`), en une étape ; `null` si le
 *  noyau refuse la première. */
function simulerLesPoints(heros: Combatant, offre: OffreDePoints, but: number, cat: Catalogue): PasSimule | null {
  const r = simulerUnPas(heros, offre.geste, offre.points, but, cat);
  if (!r.fois) return null;
  return { heros: r.heros, etapes: [{ ...offre.cible, label: offre.label, fois: r.fois, points: pointsDe(r.heros, offre.cible) - offre.points, cout: r.cout, geste: offre.geste }] };
}

/** Le pas `pas` simulé chez `heros` jusqu'à sa cible, sur l'offre de la vue `vue` qu'il nomme et que `selection`
 *  retient : un Talent atteint dès que ses offres nommées en tiennent la cible, sinon celle que prend `choixDuPlan`,
 *  suivi de ses sorts inclus ; un sort par son geste `acheterLeSort` ; `null` si aucune, si elle est à sa cible (le sort
 *  connu) ou si le noyau refuse son premier achat. */
function simulerLePasDuPlan(heros: Combatant, vue: VueDAvancement, { achat, cible }: PasDuPlan, des: SourceDeDes, selection: SelectionDuJeu, cat: Catalogue): PasSimule | null {
  if (achat.genre === 'sort') {
    const connu = (heros.spells ?? []).includes(achat.id) ? 1 : 0;
    if (!selection(achat) || connu >= cible) return null;
    const geste: GesteDAchatDeProgression = { verbe: 'acheterLeSort', args: [heros.id, achat.id] };
    const r = simulerAchatsDeProgression({ ...HORS_COMBAT, catalogue: cat }, heros, [geste]);
    if (r.refus !== null) return null;
    const label = garanti(entreeDe('spells', achat.id, cat), achat.id, 'sort du plan').label;
    return { heros: r.heros, etapes: [{ genre: 'sort', id: achat.id, label, fois: 1, cout: r.couts[0], geste }] };
  }
  if (achat.genre === 'talent') {
    const nommees = offresDeTalent(vue).filter((o) => nomme(achat, { genre: 'talent', ref: o.ref }));
    if (nommees.reduce((n, o) => n + o.possede, 0) >= cible) return null;
    const flux = fluxDuPas(heros, achat.ref, cible);
    const offre = choixDuPlan(heros, flux, nommees.filter((o) => !o.auMaxi), des, selection, cat);
    return offre ? simulerLeTalent(heros, offre, [flux], des, selection, cat) : null;
  }
  const offre = achat.genre === 'carac'
    ? offresDeCarac(vue).map((o) => ({ ...o, cible: { genre: 'carac', id: o.id } as const })).find((o) => o.id === achat.id && selection(o.cible))
    : offresDeCompetence(vue).map((o) => ({ ...o, cible: { genre: 'competence', ref: o.ref } as const })).find((o) => nomme(achat, o.cible) && selection(o.cible));
  return offre && offre.points < cible ? simulerLesPoints(heros, offre, cible, cat) : null;
}

/** Rend les étapes du pas que `simuler` simule, une à une, et le pas simulé ; `true` reçu à sa première étape le simule de
 *  nouveau : un dé qui en décide est tombé. */
function* etapesDuPas(simuler: () => PasSimule | null): Generator<EtapeDeProgression, PasSimule | null, true | undefined> {
  for (;;) {
    const r = simuler();
    if (!r) return null;
    const [premiere, ...reste] = r.etapes;
    if (yield premiere) continue;
    for (const etape of reste) yield etape;
    return r;
  }
}

/** Le plan conseillé du niveau courant de `c`, aux dés de `des`, dans l'ordre où ses achats sont simulés : les pas de son plan de
 *  carrière (`planDe`) jusqu'au niveau courant que la vue offre et que `selection` retient, chacun jusqu'à sa cible,
 *  l'offre d'un Talent prise par `choixDuPlan`, chaque Talent acheté suivi de ses sorts inclus (`sortsInclus`) ; puis, le niveau incomplet sous une exigence (`exigenceDuNiveau`), un Talent du niveau et les Augmentations qui le
 *  complètent, départagés par `selection`, puis par les points, puis par le rang du plan (`rangDansLePlan`) ; puis le
 *  niveau suivant ; sous le premier niveau de la carrière, le niveau suivant seul. Sans aucune de ces étapes ni niveau suivant dans la
 *  vue, une étape au-delà : de la carrière, un Talent et ses sorts inclus ou un pas (`PAS`) d'une Compétence d'emplacement ou d'une
 *  Caractéristique, que `selection` retient, le nommé au plan d'abord, puis le moins cher, puis le premier au plan, le
 *  suivant si le noyau le refuse. Chaque étape se simule quand elle est demandée, et le
 *  pas d'un Talent de nouveau sur demande (`etapesDuPas`). `rangDAbord` : le niveau suivant dès que le courant est achevé, ce qui reste du plan après lui. LDB 07 l.118-160 ; CRB 045 l.25, l.58 ; CRB 048 l.45 */
function* etapesDuNiveau(c: Combatant, des: SourceDeDes, selection: SelectionDuJeu = () => true, cat: Catalogue = catalogueDuProcessus(), rangDAbord = false): Generator<EtapeDeProgression, void, true | undefined> {
  const plan = planDe(c, cat);
  const HORS_DU_PLAN = Number.MAX_SAFE_INTEGER;
  const rang = (achat: AchatDuPlan) => (plan ? rangDansLePlan(plan, achat) : undefined) ?? HORS_DU_PLAN;
  const depart = budgetDeDevis(c);
  let heros = depart;
  let vue = buildAdvancementView({ ...HORS_COMBAT, catalogue: cat }, heros);
  const passage = (): EtapeDeProgression[] => {
    const prochain = niveauSuivant(vue);
    return prochain?.refus === null ? [{ genre: 'niveau', label: prochain.label, fois: 1, cout: prochain.cost, geste: prochain.geste }] : [];
  };
  if (vue.careerLevel < (premierNiveau(vue.career, cat)?.niveau ?? 1)) return yield* passage();
  let offert = false;
  const desQuIlPeut = (): EtapeDeProgression[] => { const prochain = rangDAbord && !offert ? passage() : []; offert ||= prochain.length > 0; return prochain; };
  yield* desQuIlPeut();
  for (const pas of plan ? pasDuPlan(plan, c.careerLevel ?? 1) : []) {
    const r = yield* etapesDuPas(() => simulerLePasDuPlan(heros, vue, pas, des, selection, cat));
    if (!r) continue;
    heros = r.heros;
    vue = buildAdvancementView({ ...HORS_COMBAT, catalogue: cat }, heros);
    yield* desQuIlPeut();
  }
  const exigence = exigenceDuNiveau(c, cat);
  const complet = () => !exigence || vue.completed;
  const completion = exigence?.type === 'completion' ? exigence : null;
  const talents = offresDeTalent(vue).filter((t) => !t.horsCarriere).map((t) => {
    const achat = { genre: 'talent', ref: t.ref } as const;
    return { t, palier: Number(selection(achat)), rang: rang(achat) };
  }).sort((x, m) => m.palier - x.palier || x.rang - m.rang);
  const talentAcquis = completion ? vue.talentDuNiveauAcquis : talents.some(({ t }) => t.possede > 0);
  if (!complet() && !talentAcquis) {
    for (const { t: talent } of talents) {
      if (talent.auMaxi || (completion && !talent.duNiveau) || dUnAutreCulte(heros, talent.ref, cat)) continue;
      const r = yield* etapesDuPas(() => simulerLeTalent(heros, talent, [], des, selection, cat));
      if (!r) continue;
      heros = r.heros;
      vue = buildAdvancementView({ ...HORS_COMBAT, catalogue: cat }, heros);
      break;
    }
  }

  type Cible = OffreDePoints & { palier: number; rang: number };
  const cleDe = ({ cible }: Cible) => cible.genre === 'carac' ? `carac:${cible.id}` : `competence:${refKey(cible.ref.id, cible.ref.spec)}`;
  const avant = (x: Cible, m: Cible) => completion
    ? Number(x.cible.genre === 'carac') - Number(m.cible.genre === 'carac') || x.palier - m.palier || x.points - m.points || m.rang - x.rang
    : x.palier - m.palier || m.points - x.points || m.rang - x.rang;
  const ciblee = (cible: CibleDuPas, o: { label: string; points: number; geste: GesteDAchatDeProgression }): Cible => ({
    cible, label: o.label, points: o.points, geste: o.geste, palier: Number(selection(cible)), rang: rang(cible),
  });
  const competencesCiblees = (dUnEmplacement: boolean): Cible[] =>
    offresDeCompetence(vue).filter((k) => !dUnEmplacement || k.dansUnEmplacement).map((k) => ciblee({ genre: 'competence', ref: k.ref }, k));
  const caracsCiblees = (): Cible[] => offresDeCarac(vue).map((k) => ciblee({ genre: 'carac', id: k.id }, k));
  const plafondDe = ({ cible }: Cible) => completion?.points[cible.genre === 'carac' ? 'caracteristiques' : 'competences'] ?? Infinity;
  const refusees = new Set<string>();
  while (!complet()) {
    const competences: Cible[] = completion && vue.competencesDeCompletionValidees >= completion.competences
      ? []
      : competencesCiblees(completion !== null);
    const choisie = [...competences, ...caracsCiblees()].reduce<Cible | undefined>((m, x) => (
      x.points < plafondDe(x) && !refusees.has(cleDe(x)) && (!m || avant(x, m) > 0) ? x : m
    ), undefined);
    if (!choisie) break;
    const but = Math.min(butDuPas(choisie.points), plafondDe(choisie));
    const r = simulerLesPoints(heros, choisie, but, cat);
    if (!r || pointsDe(r.heros, choisie.cible) < but) refusees.add(cleDe(choisie));
    if (!r) continue;

    yield* r.etapes;
    heros = r.heros;
    vue = buildAdvancementView({ ...HORS_COMBAT, catalogue: cat }, heros);
  }

  if (exigence && !offert) yield* passage();
  if (heros !== depart || niveauSuivant(vue)) return;

  const talentsAuDela = talents.filter(({ t, palier }) => palier && !t.auMaxi && !dUnAutreCulte(heros, t.ref, cat));
  const ciblesAuDela = [...competencesCiblees(true), ...caracsCiblees()].filter((x) => x.palier);
  for (const nommee of [true, false]) {
    const duGroupe = (x: { rang: number }) => (x.rang < HORS_DU_PLAN) === nommee;
    const candidats = [
      ...talentsAuDela.filter(duGroupe).map(({ t, rang }) => ({ rang, cout: t.cout, simuler: () => simulerLeTalent(heros, t, [], des, selection, cat) })),
      ...ciblesAuDela.filter(duGroupe).flatMap((x) => {
        const r = simulerLesPoints(heros, x, butDuPas(x.points), cat);
        return r ? [{ rang: x.rang, cout: r.etapes[0].cout, simuler: () => r }] : [];
      }),
    ].sort((x, m) => x.cout - m.cout || x.rang - m.rang);
    for (const { simuler } of candidats) if (yield* etapesDuPas(simuler)) return;
  }
}

/** Le plan conseillé entier du niveau courant de `c` (`etapesDuNiveau`). */
export const planDuNiveau = (...a: Parameters<typeof etapesDuNiveau>): EtapeDeProgression[] => [...etapesDuNiveau(...a)];

/** Les gestes d'un plan, chacun autant de fois que son étape l'achète. */
const gestesDuPlan = (plan: readonly EtapeDeProgression[]): GesteDAchatDeProgression[] => plan.flatMap((x) => Array.from({ length: x.fois }, () => x.geste));

/** Les objets du plan qui manquent au héros que rend `lu` (`equipementManquant`), un à un dans l'ordre du plan, parmi
 *  ceux qui manquaient au premier appel : le manque est relu à chaque objet, si bien qu'un objet que couvre un objet
 *  obtenu avant lui n'est plus rendu. MyEdO/game#5601 */
export function* objetsManquants(lu: () => Combatant, cat: Catalogue = catalogueDuProcessus()): Generator<ObjetDuPlan['ref'], void, undefined> {
  const aDemander = equipementManquant(lu(), cat).map(({ ref }) => ref.id);
  for (;;) {
    const objet = equipementManquant(lu(), cat).find(({ ref }) => aDemander.includes(ref.id));
    if (!objet) return;
    aDemander.splice(aDemander.indexOf(objet.ref.id), 1);
    yield objet.ref;
  }
}

/** `c` doté de l'équipement que son plan attend à son niveau courant et qui lui manque (`objetsManquants`), chaque objet
 *  remis et porté (`remettreEtPorter`) aux ids de `idNeuf` avant de relire le suivant, et les objets remis, dans
 *  l'ordre. MyEdO/game#5601 */
export function equiperDuPlan(c: Combatant, idNeuf: FabriqueDId, cat: Catalogue = catalogueDuProcessus()): { heros: Combatant; remise: { ref: ObjetDuPlan['ref'] }[] } {
  let heros = c;
  const remise: { ref: ObjetDuPlan['ref'] }[] = [];
  for (const ref of objetsManquants(() => heros, cat)) {
    remise.push({ ref });
    heros = remettreEtPorter(heros, [{ ref }], idNeuf, cat);
  }
  return { heros, remise };
}

/** `c` porté au niveau `niveau` de sa carrière, hors partie : à chaque niveau traversé, les PX exactement nécessaires à
 *  son plan conseillé (`planDuNiveau`) crédités puis dépensés par ses gestes, le passage au niveau suivant compris
 *  (`simulerAchatsDeProgression`), et le niveau `niveau` achevé de même si `acheve` ; puis, au-delà du premier niveau de sa
 *  carrière, une fois au niveau `niveau` atteint, l'équipement que son plan y attend et qui lui manque (`equiperDuPlan`) ; le
 *  plan conseillé aux dés de `des`, sous `selection`. Lève si un niveau n'est pas atteint, ou achevé, ou si des PX restent ou manquent. LDB 06 l.256 ; LDB 07 l.118-131 ; CRB 018 l.77 ; CRB 048 l.45 ;
 *  MyEdO/game#5303 ; MyEdO/game#5601 ; MyEdO/game#6622 ; #7492 */
export function porterAuNiveau(c: Combatant, niveau: number, idNeuf: FabriqueDId, des: SourceDeDes, cat: Catalogue = catalogueDuProcessus(), selection: SelectionDuJeu = () => true, acheve = false): Combatant {
  let porte = c;
  const xp = c.xp ?? 0;
  const jouer = (plan: readonly EtapeDeProgression[], cible: number): void => {
    const cout = plan.reduce((s, x) => s + x.cout, 0);
    const credite: Combatant = { ...porte, xp: xp + cout };
    const r = simulerAchatsDeProgression({ ...HORS_COMBAT, catalogue: cat }, credite, gestesDuPlan(plan));
    if ((r.heros.careerLevel ?? 1) !== cible || (r.heros.xp ?? 0) !== xp) {
      throw new Error(`porterAuNiveau : ${porte.career} ${cible} rendu au niveau ${r.heros.careerLevel}, ${(r.heros.xp ?? 0) - xp} PX d'écart${r.refus ? ` (${JSON.stringify(r.refus)})` : ''}`);
    }
    porte = r.heros;
  };
  while ((porte.careerLevel ?? 1) < niveau) jouer(planDuNiveau(porte, des, selection, cat), (porte.careerLevel ?? 1) + 1);
  const carriere = porte.career ?? '';
  if (acheve && !niveauAcheve(porte, carriere, niveau, cat)) {
    jouer(planDuNiveau(porte, des, selection, cat).filter((x) => x.genre !== 'niveau'), niveau);
    if (!niveauAcheve(porte, carriere, niveau, cat)) throw new Error(`porterAuNiveau : ${carriere} ${niveau} inachevé par son plan`);
  }
  return niveau > (premierNiveau(carriere, cat)?.niveau ?? 1) ? equiperDuPlan(porte, idNeuf, cat).heros : porte;
}

/** Les objets de `c` sans ceux qu'il ne porte pas et que son plan n'attend pas (`possessionsDuPlan`), un contenant plein gardé, le plus lourd d'abord, tant qu'il est
 *  surchargé. MyEdO/game#5215 */
function sansPoidsDeTrop(c: Combatant, cat: Catalogue): readonly ItemInstance[] {
  const duPlan = possessionsDuPlan(c, cat);
  const pese = (i: ItemInstance) => encombrementPorte(i, c, cat);
  let items = c.items ?? [];
  const deTrop = (i: ItemInstance) => !i.equipped && !duPlan.has(i) && pese(i) > 0 && !items.some((x) => x.inside === i.uid);
  for (const objet of items.filter(deTrop).sort((a, b) => pese(b) - pese(a))) {
    if (itemsEncumbrance(items, cat, c) <= maxEncumbrance(c, cat)) break;
    items = items.filter((i) => i !== objet);
  }
  return items;
}

/** `c` doté de l'équipement de son plan (`equiperDuPlan`) et armé de lui : ses armes hors de son sac, ses sets par défaut (`ensureDefaultLoadout`) des seules armes que ce plan porte, celui de la première
 *  en main, puis un set pour chaque autre arme qu'il garde (`sansPoidsDeTrop`). MyEdO/game#5215 */
function armerDuPlan(c: Combatant, idNeuf: FabriqueDId, cat: Catalogue): Combatant {
  const arme = structuredClone(equiperDuPlan(c, idNeuf, cat).heros);
  const plan = planDe(arme, cat);
  if (!plan) return arme;
  const portes = new Set<string>(equipementDuPlan(plan, arme.careerLevel ?? 1, cat).map(({ ref }) => ref.id));
  poserLInventaire(arme, sansPoidsDeTrop({ ...arme, items: arme.items?.map((i) => (portes.has(i.trappingId ?? '') && (i.kind === 'melee' || i.kind === 'distance') ? { ...i, inside: undefined } : i)) }, cat));
  const { uid } = [...portes].flatMap((id) => (arme.items ?? []).filter((i) => i.trappingId === id && (i.kind === 'melee' || i.kind === 'distance') && !isShieldItem(i)))[0] ?? {};
  if (uid === undefined) return arme;
  const duPlan: Combatant = { ...arme, loadouts: undefined, items: arme.items?.filter((i) => portes.has(i.trappingId ?? '') || !objetDeSlot(arme, i.uid, cat)) };
  ensureDefaultLoadout(duPlan, cat);
  arme.loadouts = duPlan.loadouts;
  arme.activeLoadoutId = arme.loadouts?.find((set) => set.main === uid)?.id ?? duPlan.activeLoadoutId;
  poserLesSetsPermis(arme, panoplierChaqueArme, cat);
  recomputeLoadout(arme, cat);
  return arme;
}

/** `c` crédité de `px` PX et de `argent` en Bourse, et porté par eux, hors partie, d'abord porté au niveau `naissance` où il naît, s'il en naît, et armé (`porterAuNiveau`, `armerDuPlan`) : tour après tour, l'équipement de
 *  son plan qui lui manque (`objetsManquants`), objet par objet payé de sa Bourse au prix du catalogue (`prixDAchat`)
 *  jusqu'au premier trop cher, après lequel il n'achète plus d'objet ; puis les étapes de son plan conseillé
 *  (`planDuNiveau`), chacune entière (`simulerAchatsDeProgression`), le plan relu tant qu'un tour en achète une, jusqu'à la
 *  première dont le coût dépasse ses PX restants, qu'il passe, elle et ce qui l'attend, pour une autre du même niveau à sa portée s'il en naît, ou jusqu'au plan vide ; le plan conseillé aux dés de `des`, sous `selection`. Lève si le noyau refuse
 *  une étape payée. MyEdO/game#5600 ; MyEdO/game#5601 ; MyEdO/game#6622 */
export function porterParLeBudget(
  c: Combatant, { px, argent, naissance }: { px: number; argent: Money; naissance?: number }, idNeuf: FabriqueDId, des: SourceDeDes, cat: Catalogue = catalogueDuProcessus(), selection: SelectionDuJeu = () => true,
): Combatant {
  let porte: Combatant = { ...(naissance ? armerDuPlan(porterAuNiveau(c, naissance, idNeuf, des, cat, selection), idNeuf, cat) : c), xp: (c.xp ?? 0) + px };
  porte = withBourseMoney(porte, add(bourseOf(c), argent), idNeuf, cat);
  let argentTari = false;
  for (;;) {
    for (const ref of argentTari ? [] : objetsManquants(() => porte, cat)) {
      const reste = subtract(bourseOf(porte), garanti(prixDAchat(ref.id, 1, cat), ref.id, 'prix de l’objet du plan'));
      if (!reste) {
        argentTari = true;
        break;
      }
      porte = remettreEtPorter(withBourseMoney(porte, reste, idNeuf, cat), [{ ref }], idNeuf, cat);
    }
    let achete = false, passee = false;
    for (const etape of etapesDuNiveau(porte, des, selection, cat)) {
      if (passee && etape.genre === 'niveau') return porte;
      if (etape.cout > (porte.xp ?? 0)) {
        if (!naissance) return porte;
        passee = true;
        continue;
      }
      const r = simulerAchatsDeProgression({ ...HORS_COMBAT, catalogue: cat }, porte, gestesDuPlan([etape]));
      if (r.refus !== null && passee) continue;
      if (r.refus !== null) throw new Error(`porterParLeBudget : ${porte.career} ${etape.label} refusé (${JSON.stringify(r.refus)})`);
      porte = r.heros;
      achete = true;
    }
    if (!achete) return porte;
  }
}

/** Le canal d'achat d'un exécuteur de plan : l'état de la partie, et l'achat que le jeu valide comme un geste du joueur
 *  (son refus `R`, `null` s'il est fait). */
export interface CanalDAchat<R = RaisonDuRefus> {
  etat: Get<Jeu & Partial<CatalogueDeLaPartie>>;
  acheter: (achat: AchatAuNoyau) => R | null;
}

/** L'achat de `canal` qui joue l'étape `etape` du plan d'un héros au niveau `niveau`. */
function achatDeLEtape(etape: EtapeDeProgression, niveau: number): AchatAuNoyau {
  switch (etape.genre) {
    case 'carac': return { genre: 'carac', id: etape.id };
    case 'competence': return { genre: 'competence', ref: etape.ref };
    case 'talent': return { genre: 'talent', ref: etape.ref };
    case 'sort': return { genre: 'sort', id: etape.id };
    case 'niveau': return { genre: 'niveau', niveau: niveau + 1 };
  }
}

/** Où en est un plan suivi qu'une fenêtre de dé arrête : les faces tombées de l'achat en suspens, par clé de jet, et le
 *  refus qui a clos les achats d'objets. #7589 */
export interface RepriseDuPlan<R> { faces: Readonly<Record<string, number>>; refusDObjet: R | null }

/** Le dé `jet` d'un plan suivi, jeté à la porte : sa face tombée ; `null` s'il attend un siège, le plan repris de `reprise`
 *  une fois tombé. */
export type LanceurDuPlan<R> = (jet: JetDeSource, reprise: RepriseDuPlan<R>) => number | null;

/** Suit le plan du héros `heroId` par les achats de `canal`, dans l'ordre et tant qu'il les accepte : au niveau
 *  courant, l'équipement de son plan qui lui manque (`objetsManquants`), relu après chaque achat, puis son plan conseillé (`planDuNiveau`), sous `selection` (un objet hors sélection est sauté), puis le
 *  niveau suivant, et recommence tant qu'un tour achète une étape de ce plan. Le premier objet refusé clôt les achats d'objets de l'appel, les PX
 *  continuent. Rend les étapes prises, objets compris (la dernière peut l'être en partie, à ses PX et points réels), les
 *  PX débités, le refus de PX qui l'a arrêté (au dernier tour, sans étape, le refus du niveau suivant) et celui de
 *  l'objet refusé. Un Talent dont l'achat est admis (`offreDAchat`) à la face de la graine tire d'abord ses dés et ceux de
 *  ses sorts inclus, un à un, par `lancer` ; `enAttente` : l'un d'eux attend un siège. `objetsSeuls` : sans une étape de PX ; `rangDAbord` : le niveau suivant
 *  dès le courant achevé ; refusé, ses PX se gardent et le surplus suit le plan. MyEdO/game#5600 ; MyEdO/game#5601 ; #7589 */
export function suivreLePlan<R>(
  canal: CanalDAchat<R>, heroId: string, lancer: LanceurDuPlan<R>, selection?: SelectionDuJeu, reprise: RepriseDuPlan<R> = { faces: {}, refusDObjet: null },
  { objetsSeuls = false, rangDAbord = false }: { objetsSeuls?: boolean; rangDAbord?: boolean } = {},
): { achats: EtapeDuPlan[]; cout: number; refus: R | RaisonDuRefus | null; refusDObjet: R | null; enAttente: boolean } {
  const membre = (): Combatant => {
    const c = membreParId(canal.etat(), heroId);
    if (!c) throw new Error(`suivreLePlan : héros ${heroId} absent de la partie`);
    return c;
  };
  const achats: EtapeDuPlan[] = [];
  const total = () => achats.reduce((s, x) => s + x.cout, 0);
  let { refusDObjet } = reprise;
  const faces = new Map(Object.entries(reprise.faces));
  const { des, jets } = sourceAuxFaces(faces);
  const fin = (refus: R | RaisonDuRefus | null, enAttente = false) => ({ achats, cout: total(), refus, refusDObjet, enAttente });
  for (;;) {
    const depart = membre();
    const cat = catalogueDu(canal.etat());
    for (const ref of refusDObjet ? [] : objetsManquants(membre, cat)) {
      if (selection && !selection({ genre: 'objet', ref })) continue;
      const avant = membre();
      refusDObjet = canal.acheter({ genre: 'objet', ref });
      if (refusDObjet) break;
      achats.push({ genre: 'objet', ref, label: garanti(entreeDe('trappings', ref.id, cat), ref.id, 'objet du plan').label, fois: 1, cout: (avant.xp ?? 0) - (membre().xp ?? 0) });
    }
    if (objetsSeuls) return fin(null);
    let achete = false;
    let passage: { cout: number; refus: R } | undefined;
    const plan = etapesDuNiveau(membre(), des, selection, cat, rangDAbord);
    for (let pas = plan.next(); !pas.done;) {
      const etape = pas.value;
      const achat = achatDeLEtape(etape, depart.careerLevel ?? 1);
      if (etape.genre === 'talent') {
        const jet = jets().find((j) => !j.tombe && etape.flux.includes(j.flux));
        if (jet && offreDAchat(canal.etat(), heroId, { genre: 'talent', ref: etape.ref })?.refus === null) {
          const face = lancer(jet, { faces: Object.fromEntries(faces), refusDObjet });
          if (face === null) return fin(null, true);
          faces.set(jet.cle, face);
          pas = plan.next(true);
          continue;
        }
        faces.clear();
      }
      const avant = membre();
      const points = etape.genre === 'carac' || etape.genre === 'competence' ? pointsDe(avant, etape) : 0;
      let fois = 0;
      let refus: R | null = null;
      const payable = () => !passage || (membre().xp ?? 0) - etape.cout / etape.fois >= passage.cout;
      while (fois < etape.fois && payable() && !(refus = canal.acheter(achat))) fois++;
      const apres = membre();
      if (fois) {
        achats.push({
          ...etape, fois, cout: (avant.xp ?? 0) - (apres.xp ?? 0),
          ...(etape.genre === 'carac' || etape.genre === 'competence' ? { points: pointsDe(apres, etape) - points } : {}),
        });
        achete = true;
      }
      if (refus && !(rangDAbord && etape.genre === 'niveau')) return fin(refus);
      if (refus) passage = { cout: etape.cout, refus };
      else if (fois < etape.fois) return fin(passage!.refus);
      else if (etape.genre === 'niveau') break;
      pas = plan.next();
    }
    if (passage) return fin(passage.refus);
    if (!achete) return fin(niveauSuivant(buildAdvancementView({ ...HORS_COMBAT, catalogue: cat }, membre()))?.refus ?? null);
  }
}
