/**
 * Avancement par Points d'Expérience (PX), chiffré par le modèle de progression du héros (`modeleDe`).
 * LDB 07 l.35-109 ; CRB 045 ; CRB 048 l.45, l.72
 */
import { Combatant, CharKey } from './types';
import {
  CareerSlot,
  wildcardSpecs,
  acquerirTalent,
  interditALEspece,
  slotCovers,
  availableChars,
  designationsFor,
  parseRefKey,
  skillSlots,
  talentAcquisitions,
  talentSlots,
  talentSlotsUpTo,
  type EmplacementsDuNiveau,
  incompatibiliteDe,
  refusDeLaPrise,
} from './careerSlots';
import { retirerTalent } from './acquisitionTalents';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { collectionDuCatalogue, entreeDe, regleActive, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import {
  entreesDeNiveau,
  ligneDuHeros,
  niveauVise,
  niveauxDeCompetence,
  niveauxProlonges,
  premierNiveau,
  type NiveauDeCarriere,
} from '../data/schemas/catalogue/porteurs';
import { planTitre } from '../data/schemas/catalogue/libelles';
import { findTableEntryIndex, tableOuverte } from './tables';
import { garanti } from '../lib/garanti';
import { memoParIdentite } from '../lib/memoParIdentite';
import { prixRemise } from './talentEffects';
import type { RaisonDuRefus } from './raisonsDuRefus';
import { prixFixeDUneAugmentation } from './combatFeatures/dispatch';
import { retenirLeSort } from './grimoire';
import { memeSpecialisation, refCouvre, type RefDesignee } from '../data/schemas/grammaire/ref';
import { caracteristiqueInexistante } from './caracteristiqueInexistante';
import { cleDeProgression, modeleDe, type CleDeProgression } from './modeleDeProgression';
import { casesDuNiveau, cocherUnAchat } from './casesDeCarriere';
import { recomputeLoadout, talentAltereLesArmes } from './items/armesDuPorteur';
import { prixDuTalentOuvert } from './talentEffects';
import { enGardantSonStatut } from './trainDeVie';

/** La Caractéristique `char` est-elle de la carrière (`careerChars`, cumul des niveaux ≤ courant) ? LDB 07 l.41-43,
 *  l.91 ; CRB 018 l.43 */
export function inCareerChar(careerChars: CharKey[], char: CharKey): boolean {
  return careerChars.includes(char);
}

/** LDB 07 l.124-131 */
const completerUneCarriere = (cat: Catalogue) => garanti(entreeDe('regles', 'completer-une-carriere', cat)?.completerUneCarriere, 'completer-une-carriere', 'ce que demande un Niveau');
/** Combien de Compétences un Niveau demande d'augmenter, et la création en augmente. LDB 06 l.219 ; LDB 07 l.124 ; AA 10 l.30 ; VDM 14 l.37 */
export const competencesDUnNiveau = (cat: Catalogue): number => completerUneCarriere(cat).nombreDeCompetences;

/** Les tables de coût par modèle, telles que `findTableEntryIndex` les lit : la borne OUVERTE d'une dernière bande devient son infini
 *  (`tableOuverte`). Une table fermée n'a aucune bande au-delà de sa dernière. */
const tablesDeCout = memoParIdentite((cat: Catalogue) => {
  const tables: Record<CleDeProgression, ReturnType<typeof tableOuverte<EntreeDuDataset<'advancementCosts'>>>> = { '4e': [], '5e': [] };
  for (const b of tableOuverte(collectionDuCatalogue('advancementCosts', cat))) tables[b.progression ?? '4e'].push(b);
  return tables;
});

/** Ce qu'une Augmentation augmente : une Caractéristique, ou une Compétence par sa référence (LDB 09 l.44). */
export type CibleDAugmentation = { kind: 'caracteristique'; char: CharKey } | { kind: 'competence'; competence: RefDesignee };

/** Points déjà ajoutés à la valeur de `cible` (0 pour une Compétence inconnue). */
function pointsDe(hero: Combatant, cible: CibleDAugmentation): number {
  if (cible.kind === 'caracteristique') return hero.charAdvances?.[cible.char] ?? 0;
  const { id, spec } = cible.competence;
  return hero.skills.find((s) => s.id === id && memeSpecialisation(s.spec, spec))?.advances ?? 0;
}

/** Nombre d'Augmentations déjà achetées pour `cible` : ses points divisés par le pas du modèle. LDB 07 l.45, l.78 ;
 *  CRB 045 l.15, l.25 */
export function augmentationsAchetees(hero: Combatant, cible: CibleDAugmentation): number {
  return Math.floor(pointsDe(hero, cible) / modeleDe(hero).pas);
}

/** Le prix de la prochaine Augmentation, ou la raison qui la ferme. */
export type Chiffrage = { ok: true; cout: number } | { ok: false; raison: RaisonDuRefus };

/** SEUL chiffrage public de la PROCHAINE Augmentation de `cible` pour `hero`, sur la table de son modèle. Hors carrière,
 *  le coût est multiplié par le coefficient du modèle ; `discount` : remise de Talent en carrière (LDB 10). Au-delà
 *  d'une table fermée, d'une Caractéristique inexistante (`caracteristiqueInexistante`) ou d'une Compétence interdite à
 *  l'espèce (`interditALEspece`) ou que le héros ne peut apprendre (`incompatibiliteDe`), hors carrière d'un secret du métier
 *  (`secretFerme`), sans aucune de ses Carrières préalables (`carrieresPrealablesManquantes`), ou au plafond de la Focalisation qui réunit des Vents (`plafondDeFocalisation`), l'Augmentation est
 *  refusée ; le prix fixe d'un Talent (`prixFixeDUneAugmentation`) vaut partout.
 *  LDB 07 l.51-70, l.91 ; CRB 045 l.33-52 ; CRB 018 l.69 ; LDB 77 l.107 ; CRB 021 l.382, l.394 ; HEPG 38 l.9 ; VDM 20 l.18-29 */
export function coutDeLAugmentation(hero: Combatant, cible: CibleDAugmentation, inCareer = true, discount = 0, cat: Catalogue = catalogueDuProcessus()): Chiffrage {
  if (cible.kind === 'caracteristique' && caracteristiqueInexistante(hero, cible.char, cat)) return { ok: false, raison: { motif: 'caracteristiqueInexistante' } };
  if (cible.kind === 'competence' && interditALEspece(hero, 'skill', cible.competence, cat)) return { ok: false, raison: { motif: 'interditALEspece' } };
  const avec = cible.kind === 'competence' ? incompatibiliteDe(hero, { type: 'skill', id: cible.competence.id }, cat) : null;
  if (avec) return { ok: false, raison: { motif: 'incompatible', avec } };
  if (!inCareer && cible.kind === 'competence' && secretFerme(hero, 'skill', cible.competence.id, cat)) return { ok: false, raison: { motif: 'secretDuMetier' } };
  const carrieres = cible.kind === 'competence' ? carrieresPrealablesManquantes(hero, cible.competence.id, cat) : null;
  if (carrieres) return { ok: false, raison: { motif: 'carrierePrealable', carrieres } };
  if (cible.kind === 'competence') {
    const plafond = plafondDeFocalisation(hero, cible.competence, cat);
    if (plafond && augmentationsAchetees(hero, cible) + modeleDe(hero).pas > plafond.augmentations) return { ok: false, raison: { motif: 'plafondDeFocalisation', ...plafond } };
  }
  const base = prixDeLAugmentation(hero, cible.kind, augmentationsAchetees(hero, cible), cat);
  if (base === undefined) return { ok: false, raison: { motif: 'tableEpuisee' } };
  const fixe = cible.kind === 'competence' ? prixFixeDUneAugmentation(hero, cible.competence, cat) : undefined;
  if (fixe !== undefined) return { ok: true, cout: fixe };
  return { ok: true, cout: inCareer ? Math.max(1, base - discount) : base * modeleDe(hero).horsCarriere.coefficient };
}

/** La plus faible des Focalisations que réunit le Domaine de `competence` (`domains.plafondDeFocalisation`), qui en borne les
 *  Augmentations chez `hero` ; `undefined` hors d'une telle Focalisation. HEPG 38 l.9 */
function plafondDeFocalisation(hero: Combatant, competence: RefDesignee, cat: Catalogue): { domaine: { id: string }; augmentations: number } | undefined {
  const vents = refCouvre({ id: 'focalisation', spec: competence.spec }, competence) ? entreeDe('domains', competence.spec, cat)?.plafondDeFocalisation : undefined;
  return vents?.map((id) => ({ domaine: { id }, augmentations: augmentationsAchetees(hero, { kind: 'competence', competence: { id: 'focalisation', spec: id } }) }))
    .reduce((faible, v) => (v.augmentations < faible.augmentations ? v : faible));
}

/** Le prix en carrière de l'Augmentation de rang `rang` (0 : la première) d'une Caractéristique ou d'une Compétence, sur la
 *  table du modèle de `hero` ; `undefined` au-delà d'une table fermée. LDB 07 l.51-70 ; CRB 045 l.33-52 */
export function prixDeLAugmentation(hero: Pick<Combatant, 'progression'>, kind: CibleDAugmentation['kind'], rang: number, cat: Catalogue = catalogueDuProcessus()): number | undefined {
  const table = tablesDeCout(cat)[cleDeProgression(hero)];
  const i = findTableEntryIndex(table, rang);
  if (i < 0) return undefined;
  return kind === 'caracteristique' ? table[i].coutCarac : table[i].coutCompetence;
}

/** Coût en PX de la prochaine prise du Talent (`talentId`, `spec`) par `hero` : celui de la liste qui le lui vend
 *  (`prixDuTalentOuvert`), sinon selon ses prises (`talentAcquisitions`). LDB 07 l.105, l.156 ; CRB 045 l.60 */
export function coutDuTalent(hero: Combatant, talentId: string, spec: string | undefined = undefined, cat: Catalogue = catalogueDuProcessus()): number {
  return prixDuTalentOuvert(hero, { id: talentId, spec }, cat) ?? prixRemise(hero, prixDuTalent(hero, talentAcquisitions(hero, talentId, spec, cat)), (o) => !!o.talents?.some((id) => id === talentId), cat);
}

/** Le prix en PX d'une prise de Talent quand `prises` sont déjà faites, au modèle de `hero`. LDB 07 l.105 ; CRB 045 l.60 */
export function prixDuTalent(hero: Pick<Combatant, 'progression'>, prises: number): number {
  const { base, parPrise } = modeleDe(hero).coutDuTalent;
  return base + parPrise * prises;
}

/** Le prix en PX d'un Trait de créature qu'ouvre un Niveau de carrière. ADE3 71 l.5 */
export const pxDUnTrait = (cat: Catalogue): number => garanti(entreeDe('regles', 'traits-d-un-familier', cat)?.pxDUnTrait, 'traits-d-un-familier', 'prix d’un Trait');

const PORTEE_DES_TALENTS = { niveau: talentSlots, cumul: talentSlotsUpTo } as const;

/** Les emplacements de Talents de carrière que `hero` peut acheter au niveau `level` de `levels`. LDB 07 l.103 ;
 *  CRB 045 l.58 */
export function talentSlotsAchetables(hero: Combatant, levels: readonly EmplacementsDuNiveau[], level: number, cat: Catalogue = catalogueDuProcessus()): CareerSlot[] {
  return PORTEE_DES_TALENTS[modeleDe(hero).porteeDesTalents](levels, level, cat);
}

/** Le verdict d'une Avance : son coût en PX, et la raison quand elle est refusée. */
export type AdvanceResult = { ok: true; cost: number } | { ok: false; cost: number; reason: RaisonDuRefus };

/** Paie et applique UNE Augmentation de `cible` si elle est chiffrée et les PX suffisent : `pas` points ajoutés à la
 *  valeur et au compteur, case cochée en carrière. N'écrit que des champs de `hero`, jamais dans leur valeur. LDB 07 l.47, l.80 ; CRB 045 l.15, l.27, l.54 */
function acheterLAugmentation(hero: Combatant, cible: CibleDAugmentation, inCareer: boolean, discount: number, ajouter: (pas: number) => void, cat: Catalogue): AdvanceResult {
  const c = coutDeLAugmentation(hero, cible, inCareer, discount, cat);
  if (!c.ok) return { ok: false, cost: 0, reason: c.raison };
  const cost = c.cout;
  if ((hero.xp ?? 0) < cost) return { ok: false, cost, reason: { motif: 'pxInsuffisants' } };
  hero.xp = (hero.xp ?? 0) - cost;
  ajouter(modeleDe(hero).pas);
  if (inCareer) cocherUnAchat(hero);
  return { ok: true, cost };
}

/** Achète UNE Augmentation de Caractéristique (`acheterLAugmentation`). */
export function buyCharAdvance(hero: Combatant, char: CharKey, inCareer = true, cat: Catalogue = catalogueDuProcessus()): AdvanceResult {
  return acheterLAugmentation(hero, { kind: 'caracteristique', char }, inCareer, 0, (pas) => {
    hero.charAdvances = { ...(hero.charAdvances ?? {}), [char]: (hero.charAdvances?.[char] ?? 0) + pas };
    hero.characteristics = { ...hero.characteristics, [char]: hero.characteristics[char] + pas };
  }, cat);
}

/** Achète UNE Augmentation pour une Compétence DÉJÀ connue — identité : la référence. LDB 09 l.44 */
export function buySkillAdvance(hero: Combatant, ref: RefDesignee, inCareer = true, discount = 0, cat: Catalogue = catalogueDuProcessus()): AdvanceResult {
  const skill = hero.skills.find((s) => s.id === ref.id && memeSpecialisation(s.spec, ref.spec));
  if (!skill) return { ok: false, cost: 0, reason: { motif: 'unknownSkill' } };
  return acheterLAugmentation(hero, { kind: 'competence', competence: ref }, inCareer, discount, (pas) => {
    hero.skills = hero.skills.map((s) => (s === skill ? { ...s, advances: s.advances + pas } : s));
  }, cat);
}

/** Achète UNE prise du Talent (`talentId`, `spec`), identité stable résolue par l'appelant, si les PX suffisent ; le
 *  hors-carrière est jugé par l'appelant, la prise par `refusDeLaPrise`. LDB 07 l.93, l.105 ; LDB 10 l.18 ; CRB 021 l.394 */
export function buyTalent(hero: Combatant, talentId: string, spec: string | undefined = undefined, cat: Catalogue = catalogueDuProcessus()): AdvanceResult {
  const cost = coutDuTalent(hero, talentId, spec, cat);
  if ((hero.xp ?? 0) < cost) return { ok: false, cost, reason: { motif: 'pxInsuffisants' } };
  const refus = refusDeLaPrise(hero, { id: talentId, spec }, cat);
  if (refus) return { ok: false, cost, reason: refus };
  acquerirTalent(hero, { id: talentId, spec }, cat);
  hero.xp = (hero.xp ?? 0) - cost;
  if (talentAltereLesArmes(talentId, cat)) recomputeLoadout(hero, cat);
  return { ok: true, cost };
}

/** LDB 18 l.261 ; CRB 038 l.280. La dépense du rang offert et son inscription sur la séquelle sont indissociables. */
export function acheterLaReeducation(hero: Combatant, perte: NonNullable<Combatant['traumas']>[number], rang: NonNullable<typeof perte.reeducationMainSecondaire>, cost: number): void {
  hero.traumas = hero.traumas?.map((t) => t === perte ? { ...t, reeducationMainSecondaire: rang } : t);
  hero.xp = (hero.xp ?? 0) - cost;
}

/** Retire UNE prise du Talent (`talentId`, `spec`) contre `cost` PX, prix et refus jugés par l'appelant. Mute le héros.
 *  CRB 021 l.171 */
export function quitterUnePrise(hero: Combatant, talentId: string, spec: string | undefined, cost: number): void {
  retirerTalent(hero, { id: talentId, spec });
  hero.xp = (hero.xp ?? 0) - cost;
}

/** Mémorise le sort `spell`, sous `domaine` s'il se retient sous un Domaine (`retenirLeSort`), contre `cost` PX, prix et
 *  refus jugés par l'appelant. Mute le héros. LDB 46 l.20 ; HEPG 35 l.27 */
export function buySpell(hero: Combatant, spell: EntreeDuDataset<'spells'>, domaine: string | undefined, cost: number, cat: Catalogue = catalogueDuProcessus()): void {
  hero.xp = (hero.xp ?? 0) - cost;
  retenirLeSort(hero, spell, domaine, cat);
}

// ── Changer de Carrière (LDB 07 l.111-140) ──

/** Nombre d'Augmentations requis pour COMPLÉTER le Niveau de Carrière `level`. LDB 07 l.126-131 */
export function careerCompletionAdvances(level: number, cat: Catalogue): number {
  return completerUneCarriere(cat).augmentationsParNiveau * level;
}

/** Augmentations exigées pour achever `niveau` : de chaque Caractéristique, que sa donnée peut fixer
 *  (`augmentationsDeCaracteristique`), et de chaque Compétence. LDB 07 l.126-131 ; #7492 */
export function seuilsDAchevement(niveau: Pick<NiveauDeCarriere, 'niveau' | 'augmentationsDeCaracteristique'>, cat: Catalogue): { caracteristiques: number; competences: number } {
  const competences = careerCompletionAdvances(niveau.niveau, cat);
  return { caracteristiques: niveau.augmentationsDeCaracteristique ?? competences, competences };
}

/** Référence `(id, spec)` couverte par un slot : l'option UNIQUE d'un slot EXPLICITE, ou — pour un
 *  slot À CHOIX ou « (Toutes) » — la désignation du héros (clé `refKey` décodée par `parseRefKey`, JAMAIS un
 *  libellé re-parsé). null = rien ne couvre ce slot (pas encore désigné, ou tirage aléatoire sans
 *  identité réelle). */
export function slotRef(slot: CareerSlot, designations: Record<string, string>): { id: string; spec?: string } | null {
  if (!slot.needsChoice && !slot.options[0].toutes) {
    const o = slot.options[0];
    return o.optionId ? { id: o.optionId, spec: o.spec } : null;
  }
  const key = designations[slot.key];
  return key ? parseRefKey(key) : null;
}

/** Le Niveau de Carrière `level` est-il complété : Caractéristiques de carrière disponibles (hors inexistantes,
 *  `caracteristiqueInexistante`), `competencesExigees`
 *  Compétences disponibles (un emplacement « (Au choix) » par sa spec désignée) et un Talent du Niveau. LDB 07 l.124 */
export function isCareerLevelComplete(
  hero: Combatant,
  level: number,
  opts: {
    /** Slots de Compétences des niveaux ≤ courant (careerSlots.skillSlots). */
    skillSlots: CareerSlot[];
    /** Slots de Talents du niveau courant (careerSlots.talentSlots). */
    talentSlots: CareerSlot[];
    /** Caractéristiques de carrière disponibles, clés `CharKey` (careerSlots.availableChars). */
    careerChars: CharKey[];
    /** Désignations du héros pour SA carrière (careerSlots.designationsFor). */
    designations: Record<string, string>;
    /** L'entrée du Niveau jugé, qui porte ses seuils (`seuilsDAchevement`) ; absente : ceux de son rang. */
    niveau?: NiveauDeCarriere;
  },
  cat: Catalogue = catalogueDuProcessus(),
): boolean {
  const req = seuilsDAchevement(opts.niveau ?? { niveau: level }, cat).caracteristiques;
  const charKeys = opts.careerChars.filter((k) => !caracteristiqueInexistante(hero, k, cat));
  if (!charKeys.length || !charKeys.every((k) => (hero.charAdvances?.[k] ?? 0) >= req)) return false;

  if (competencesDeCompletionValidees(hero, level, opts, cat) < competencesExigees(hero, opts.skillSlots, cat)) return false;

  return tientUnTalentDuNiveau(hero, opts.talentSlots, opts.designations, cat);
}

/** Les Compétences que l'achèvement du Niveau exige de `hero` : `competencesDUnNiveau`, ou tous les emplacements
 *  que son espèce lui laisse (`interditALEspece`) quand le Niveau en offre et qu'il en reste moins. LDB 07 l.124 ; Lustria 67 l.113 ; MyEdO/game#7875 */
export function competencesExigees(hero: Pick<Combatant, 'species' | 'traits'>, slots: readonly CareerSlot[], cat: Catalogue = catalogueDuProcessus()): number {
  const ouverte = ({ optionId: id, ...o }: CareerSlot['options'][number]): boolean => id === undefined || (o.wildcard
    ? wildcardSpecs({ optionId: id, ...o }, 'skill', cat).some((spec) => !interditALEspece(hero, 'skill', { id, spec }, cat))
    : !interditALEspece(hero, 'skill', { id, spec: o.spec }, cat));
  const ouverts = slots.filter((s) => s.options.some(ouverte)).length;
  const duNiveau = competencesDUnNiveau(cat);
  return slots.length ? Math.min(duNiveau, ouverts) : duNiveau;
}

/** LDB 07 l.124 */
export function competencesDeCompletionValidees(
  hero: Pick<Combatant, 'skills'>, level: number, opts: Pick<ContexteDeCompletion, 'skillSlots' | 'designations'>,
  cat: Catalogue = catalogueDuProcessus(),
): number {
  const req = seuilsDAchevement({ niveau: level }, cat).competences;
  return opts.skillSlots.filter((slot) => hero.skills.some((s) =>
    s.advances >= req && tientLEmplacement(slot, opts.designations, s.id, s.spec, cat))).length;
}

/** `hero` tient-il le Talent d'un des emplacements `talentSlots` (`slotRef`) ? LDB 07 l.124 */
export function tientUnTalentDuNiveau(hero: Pick<Combatant, 'talents'>, talentSlots: CareerSlot[], designations: Record<string, string>, cat: Catalogue = catalogueDuProcessus()): boolean {
  return talentSlots.some((slot) => hero.talents.some((t) => t.times > 0 && tientLEmplacement(slot, designations, t.talentId, t.spec, cat)));
}

/** L'entrée `(id, spec)` du héros tient-elle `slot` : sa référence (`slotRef`), ou pour un joker « (Toutes) » non
 *  désigné toute spécialisation qu'il couvre (`slotCovers`). CRB 018 l.107 */
function tientLEmplacement(slot: CareerSlot, designations: Record<string, string>, id: string, spec: string | undefined, cat: Catalogue): boolean {
  const ref = slotRef(slot, designations);
  if (ref) return ref.id === id && memeSpecialisation(spec, ref.spec);
  return slot.options[0].toutes === true && slotCovers(slot, id, spec, cat);
}

/** Options de `isCareerLevelComplete` : emplacements, Caractéristiques de carrière, désignations du héros et Niveau jugé. */
export type ContexteDeCompletion = Parameters<typeof isCareerLevelComplete>[2];

/** Le contexte de la carrière `career` au rang jugé : la ligne du héros, son entrée courante à ce rang, ses emplacements. */
interface ContexteDeCarriere extends ContexteDeCompletion {
  career: string;
  levels: readonly NiveauDeCarriere[];
}

/** Le contexte de `hero` dans la carrière `careerId` au rang `rang` : Compétences et Caractéristiques cumulées, Compétences
 *  prolongées comprises (`niveauxDeCompetence`), Talents achetables à ce rang. LDB 07 l.43, l.76, l.103 ; CRB 045 l.58 */
export function contexteDeCarriere(hero: Combatant, careerId: string, rang: number, cat: Catalogue = catalogueDuProcessus(), maitre?: Pick<Combatant, 'skills'>): ContexteDeCarriere {
  const levels = ligneDuHeros(hero, careerId, cat);
  return {
    career: careerId,
    levels,
    niveau: levels.find((l) => l.niveau === rang),
    skillSlots: skillSlots(niveauxDeCompetence(hero, careerId, cat), rang, cat, maitre),
    talentSlots: talentSlotsAchetables(hero, levels, rang, cat),
    careerChars: availableChars(levels, rang),
    designations: designationsFor(hero, careerId, cat),
  };
}

/** Le niveau `rang` de la carrière `careerId`, courante ou non, est-il achevé par `hero`, selon le critère de son modèle
 *  (`PassageDeNiveau`) ? Jamais un rang que la carrière ne déclare pas. LDB 07 l.124 ; LDB 23 l.139 ; CRB 048 l.45 */
export function niveauAcheve(hero: Combatant, careerId: string, rang: number, cat: Catalogue = catalogueDuProcessus()): boolean {
  const ctx = contexteDeCarriere(hero, careerId, rang, cat);
  if (!ctx.niveau) return false;
  const passage = modeleDe(hero).passage;
  switch (passage.type) {
    case 'completion': return isCareerLevelComplete(hero, rang, ctx, cat);
    case 'cases': return rang <= passage.seuils.length && casesDuNiveau(hero, careerId, rang) >= passage.seuils[rang - 1];
  }
}

/** Un rang d'une carrière. */
type RangDeCarriere = { carriere: { id: string }; niveau: number };

/** Le rang que l'entrée dans la carrière `careerId` exige d'avoir atteint et achevé dans celle qu'elle prolonge, quand il manque
 *  à `hero`. #7492 */
export function prolongementManquant(hero: Combatant, careerId: string, cat: Catalogue = catalogueDuProcessus()): RangDeCarriere | undefined {
  const prolonge = entreeDe('careers', careerId, cat)?.prolonge?.id;
  const premier = premierNiveau(careerId, cat)?.niveau;
  if (!prolonge || premier === undefined) return undefined;
  const niveau = premier - 1;
  return rangAcheve(hero, prolonge, niveau, cat) ? undefined : { carriere: { id: prolonge }, niveau };
}

/** `hero` a-t-il atteint et achevé (`niveauAcheve`) le rang `rang` de la carrière `careerId` ? #7492 ; HEPG 35 l.41 */
export function rangAcheve(hero: Combatant, careerId: string, rang: number, cat: Catalogue = catalogueDuProcessus()): boolean {
  return (carrieresAtteintes(hero)[careerId] ?? 0) >= rang && niveauAcheve(hero, careerId, rang, cat);
}

/** Coût en PX d'un changement de Carrière de `hero`, niveau courant validé ou non (`completed`), vers une carrière de
 *  la même Classe ou non, ou par l'Activité facultative de son modèle. LDB 07 l.118, l.144 ; LDB 23 l.106 ; CRB 048 l.72 */
export function coutDuChangement(hero: Combatant, completed: boolean, sameClass = true, parActivite = false): number {
  const c = modeleDe(hero).changement;
  if (parActivite && c.parActivite) return completed ? c.parActivite.complete : c.parActivite.incomplet;
  return (completed ? c.complete : c.incomplet) + (sameClass ? 0 : c.autreClasse);
}

/** Ce que lit un changement de Carrière de la situation du personnage. */
export interface CareerChangeContext {
  /** Le Niveau de Carrière COURANT est-il validé (`niveauAcheve`) ? */
  completed: boolean;
  /** La Carrière cible est-elle de la MÊME Classe que l'actuelle (LDB 07 l.144 : sinon +100 PX) ? */
  sameClass: boolean;
  /** Le Niveau cible existe-t-il dans les données de la Carrière cible ? */
  targetLevelExists: boolean;
  /** Règle optionnelle `progression-saut-de-niveau` applicable au héros (`regleDeProgression`). LDB 07 l.140, l.148 */
  gmJump?: boolean;
  /** La donnée de la Carrière cible ne l'ouvre pas à l'Espèce du héros (`races`) : valeur maison de l'accord du MJ.
   *  CRB 048 l.72 */
  especeFermee?: boolean;
  /** La Carrière cible est réservée à d'autres factions que celle du héros (`carriereDeLaFaction`). MyEdO/game#5215 */
  factionFermee?: boolean;
  /** Le premier Niveau de la Carrière cible ; absent : 1. */
  premierNiveau?: number;
  /** Le Talent que le parcours de la Carrière cible devrait donner au héros pour qu'il y entre (`parcoursManquant`).
   *  CRB 021 l.171 */
  parcours?: { id: string };
  /** Ce qui manque à `hero` pour entrer dans une Carrière cible qui en prolonge une autre (`prolongementManquant`). */
  prolongement?: RangDeCarriere;
  /** L'entrée visée n'est pas celle que le héros tient au Niveau cible. */
  autreEntree?: boolean;
  /** L'entrée visée, alternative, est réservée à d'autres peuples que celui du héros (`races`). */
  niveauFerme?: boolean;
  /** Le changement passe par l'Activité facultative du modèle (`ModeleDeProgression.changement`). LDB 23 l.106 */
  parActivite?: boolean;
}

/** Valide et chiffre un changement de Carrière de `hero` vers (`newCareer`, `newLevel`) : même Carrière, Niveau
 *  suivant ou autre entrée du même Niveau, le Niveau courant validé ou sous le premier (coût du passage), Niveau inférieur si le modèle
 *  l'ouvre, saut sur règle optionnelle ; autre Carrière, premier Niveau, ou le même Niveau de la Classe sur règle
 *  optionnelle ; par l'Activité, tout Niveau jusqu'au sien, tout Niveau sur la même règle. LDB 07 l.118, l.135-148 ; LDB 23 l.106 ; CRB 048 l.45, l.72 ; CRB 021 l.171 ; #7492 */
export function validateCareerChange(
  hero: Combatant,
  newCareer: string,
  newLevel: number,
  ctx: CareerChangeContext,
): AdvanceResult {
  const m = modeleDe(hero);
  const base = coutDuChangement(hero, ctx.completed, true, ctx.parActivite);
  if (!ctx.targetLevelExists) return { ok: false, cost: base, reason: { motif: 'unknownLevel' } };
  if (ctx.niveauFerme) return { ok: false, cost: base, reason: { motif: 'niveauFerme' } };
  const cur = hero.careerLevel ?? 1;
  if (newCareer === (hero.career ?? '')) {
    if (newLevel === cur && !ctx.autreEntree) return { ok: false, cost: base, reason: { motif: 'sameLevel' } };
    if (newLevel < cur) return m.changement.descente ? { ok: true, cost: base } : { ok: false, cost: base, reason: { motif: 'descenteFermee' } };
    if (newLevel === cur || newLevel === cur + 1) {
      if (!ctx.completed && cur >= (ctx.premierNiveau ?? 1)) return { ok: false, cost: m.passage.cout, reason: { motif: 'levelNotCompleted' } };
      return { ok: true, cost: m.passage.cout };
    }
    if (ctx.gmJump) return { ok: true, cost: base };
    return { ok: false, cost: base, reason: { motif: 'jumpNeedsGm' } };
  }
  if (ctx.especeFermee) return { ok: false, cost: base, reason: { motif: 'especeFermee' } };
  if (ctx.factionFermee) return { ok: false, cost: base, reason: { motif: 'factionFermee' } };
  if (ctx.parcours) return { ok: false, cost: base, reason: { motif: 'parcoursSansTalent', talent: ctx.parcours } };
  if (ctx.prolongement) return { ok: false, cost: base, reason: { motif: 'carriereAProlonger', ...ctx.prolongement } };
  if (newLevel === (ctx.premierNiveau ?? 1)) return { ok: true, cost: coutDuChangement(hero, ctx.completed, ctx.sameClass, ctx.parActivite) };
  if (ctx.parActivite && newLevel > (ctx.premierNiveau ?? 1) && (newLevel <= cur || ctx.gmJump)) return { ok: true, cost: base };
  if (ctx.gmJump && ctx.sameClass && ctx.completed && newLevel === cur) return { ok: true, cost: base };
  return { ok: false, cost: base, reason: { motif: 'newCareerFirstLevel' } };
}

/** Une Augmentation hors carrière est-elle bloquée faute de mentor, la règle `progression-mentor` active ? LDB 07 l.89 */
export function mentorBlocks(inCareer: boolean, policyOn: boolean, hasMentor: boolean): boolean {
  return !inCareer && policyOn && !hasMentor;
}

/** Les Carrières que `hero` a un jour portées, chacune à son plus haut Niveau atteint (`Combatant.careerHistory`) ;
 *  sans historique, sa carrière courante à son Niveau. */
export function carrieresAtteintes(hero: Pick<Combatant, 'career' | 'careerLevel' | 'careerHistory'>): Readonly<Record<string, number>> {
  return hero.careerHistory ?? (hero.career ? { [hero.career]: hero.careerLevel ?? 1 } : {});
}

/** Ce qui interdit à `hero` toute armure et tout bouclier : une Carrière présente ou passée, sous sa règle, ou le plan titré sous
 *  lequel il s'est engagé (`planTitre`). DPG 20 l.231-237 ; MyEdO/game#5215 */
export function voieSansProtection(hero: Pick<Combatant, 'career' | 'careerLevel' | 'careerHistory' | 'planDeCarriere'>, cat: Catalogue): { category: 'careers' | 'plansDeCarriere'; id: string } | undefined {
  const carriere = Object.keys(carrieresAtteintes(hero)).find((id) => { const r = entreeDe('careers', id, cat)?.sansProtection; return !!r && regleActive(r.id, cat); });
  if (carriere) return { category: 'careers', id: carriere };
  const plan = planTitre(hero, cat);
  return plan?.sansProtection && { category: 'plansDeCarriere', id: plan.id };
}

/** La Compétence ou le Talent `id` est-il un secret du métier (`secretDuMetier`) fermé à `hero` : aucun emplacement, à aucun Niveau, d'une
 *  Carrière qu'il a un jour portée (`carrieresAtteintes`) ne l'ouvre, quelle qu'en soit la spécialisation ? DPG 32 l.17 */
export function secretFerme(hero: Combatant, quoi: 'skill' | 'talent', id: string, cat: Catalogue): boolean {
  if (!entreeDe(quoi === 'skill' ? 'skills' : 'talents', id, cat)?.secretDuMetier) return false;
  const emplacements = quoi === 'skill' ? skillSlots : talentSlotsUpTo;
  return !Object.keys(carrieresAtteintes(hero)).some((career) =>
    emplacements([...niveauxProlonges(hero, career, cat), ...entreesDeNiveau(career, cat)], Infinity, cat).some((s) => s.options.some((o) => o.optionId === id)));
}

/** Les Carrières préalables de la Compétence `id` (`carrieresPrealables`), quand `hero` n'en a jamais porté une seule (`carrieresAtteintes`),
 *  ni une Carrière prise à sa place (`aLaPlaceDe`) ; `null` sinon. VDM 20 l.18-29 */
function carrieresPrealablesManquantes(hero: Combatant, id: string, cat: Catalogue): readonly string[] | null {
  const prealables = entreeDe('skills', id, cat)?.carrieresPrealables;
  if (!prealables) return null;
  const portees = new Set<string | undefined>(Object.keys(carrieresAtteintes(hero)).flatMap((c) => [c, entreeDe('careers', c, cat)?.aLaPlaceDe?.id]));
  return prealables.some((c) => portees.has(c)) ? null : prealables;
}

/** Le Niveau `level` de `career` est-il atteint par `hero` pour la première fois ? EDOC 095 l.13 */
export function niveauNeuf(hero: Pick<Combatant, 'career' | 'careerLevel' | 'careerHistory'>, career: string, level: number): boolean {
  return level > (carrieresAtteintes(hero)[career] ?? 0);
}

/** Le Niveau `level` de `career` est-il ouvert à `hero` par ce qu'il a fait : reconnu en jeu (`passagesOuverts`), ou déjà tenu
 *  (`niveauNeuf`) ? MyEdO/game#7827 */
export const passageOuvert = (hero: Pick<Combatant, 'career' | 'careerLevel' | 'careerHistory' | 'passagesOuverts'>, career: string, level: number): boolean =>
  !niveauNeuf(hero, career, level) || (hero.passagesOuverts?.[career] ?? 0) >= level;

/** Inscrit à `Combatant.niveauxPris` l'entrée `niveau` que prend `hero`, la dernière prise en fin de liste ; un rang que son
 *  niveau d'origine tient seul n'y entre pas, et ce niveau s'inscrit d'abord quand il était tenu (`dejaAtteint`). #7492 */
function inscrireLeNiveauPris(hero: Combatant, { id, niveau: level, alternatifA, carriere: career }: NiveauDeCarriere, dejaAtteint: boolean, cat: Catalogue): void {
  const pris = hero.niveauxPris?.[career.id] ?? [];
  const rangTenu = pris.some((x) => niveauVise(career.id, level, x, cat));
  if (!alternatifA && !rangTenu) return;
  const origine = !rangTenu && dejaAtteint ? [niveauVise(career.id, level, undefined, cat)!.id] : [];
  hero.niveauxPris = { ...hero.niveauxPris, [career.id]: [...pris.filter((x) => x !== id), ...origine, id] };
}

/** Change de Carrière/Niveau si la cible est valide et les PX suffisent (mute le héros) ; `alternatif` : l'id de l'entrée
 *  visée à ce Niveau, absent pour celui d'origine.
 *  Validation + coût par `validateCareerChange` ; les désignations d'emplacements de l'ANCIENNE
 *  carrière sont conservées (elles sont par carrière — un retour les retrouve). */
export function changeCareer(hero: Combatant, newCareer: string, newLevel: number, ctx: CareerChangeContext, cat: Catalogue = catalogueDuProcessus(), alternatif?: string): AdvanceResult {
  const v = validateCareerChange(hero, newCareer, newLevel, ctx);
  if (!v.ok) return v;
  if ((hero.xp ?? 0) < v.cost) return { ok: false, cost: v.cost, reason: { motif: 'pxInsuffisants' } };
  hero.xp = (hero.xp ?? 0) - v.cost;
  poserLaCarriere(hero, newCareer, newLevel, cat, alternatif);
  return { ok: true, cost: v.cost };
}

/** Met `hero` au Niveau `level` de `career`, à l'entrée `alternatif` ou d'origine (mute le héros). L'historique garde
 *  chaque Carrière à son plus haut Niveau atteint ; l'offrande du Niveau quitté et le passage pris s'effacent. AA 85 l.5 ; EDOC 095 l.13 ; MSRC 61 l.177 ;
 *  GMB 33 l.31-33 */
export function poserLaCarriere(hero: Combatant, career: string, level: number, cat: Catalogue = catalogueDuProcessus(), alternatif?: string): void {
  const history = carrieresAtteintes(hero);
  const niveau = niveauVise(career, level, alternatif, cat);
  if (niveau) inscrireLeNiveauPris(hero, niveau, !niveauNeuf(hero, career, level), cat);
  if (career !== hero.career || level !== hero.careerLevel) delete hero.offrandeAuNiveau;
  const { [career]: ouvert, ...autres } = hero.passagesOuverts ?? {};
  if (ouvert !== undefined && ouvert <= level) hero.passagesOuverts = Object.keys(autres).length ? autres : undefined;
  hero.careerHistory = { ...history, [career]: Math.max(history[career] ?? 0, level) };
  enGardantSonStatut(hero, () => { hero.career = career; hero.careerLevel = level; }, cat);
}
