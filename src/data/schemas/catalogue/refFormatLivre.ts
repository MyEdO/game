import { classerParenthese, lireMatiere, type PiecesDArmure } from '../../../engine/classementDeTrait';
import { parseStatEntry } from '../../../engine/statEntry';
import type { CharKey, Difficulty, QualityInstance } from '../../../engine/types';
import { t } from '../../../i18n';
import type { RefASpecialisation, RefDesignee } from '../grammaire/ref';
import { ARG_JOKER, traitAdmet, type TraitPose } from '../grammaire/reference';
import { difficultySchema } from '../grammaire/valeurs/difficulte';
import { type SpecsSource } from '../grammaire/valeurs/sources';
import { entreeDe, type Catalogue } from './catalogue';

export type SkillRef = RefASpecialisation & { value: number };
export interface TalentRef extends RefDesignee {
  times?: number;
  /** La mort que prédit un Talent de Destinée. LDB 10 l.315 */
  prediction?: string;
}
/** Le Talent d'un profil du Bestiaire, sa Spécialisation désignée ou au choix (`talentDeProfilSchema`). */
export type TalentDeProfil = RefASpecialisation & Omit<TalentRef, keyof RefDesignee>;

type LireId = (label: string, cat: Catalogue) => string;
type LireSpec = (label: string, ds: 'skills' | 'talents', refId: string, cat: Catalogue) => string;
type LireQualite = (label: string, cat: Catalogue) => string | undefined;

export interface LecturesDeTrait {
  id: LireId;
  spec: (label: string, source: SpecsSource, cat: Catalogue) => string | undefined;
  caracDuSigle: (sigle: string, cat: Catalogue) => CharKey | undefined;
  emplacementsDesPieces: (cat: Catalogue) => PiecesDArmure;
}

/** Saisie « (Au choix) » : un EMPLACEMENT, jamais une spécialisation (#1548). Le mot lu est celui que
 *  l'affichage compose (`ref.motAuChoix`, `choixLabel`). */
function saisieAuChoix(arg: string): boolean {
  return arg.toLowerCase().replace(/^(un |une |deux )/, '') === t('ref.motAuChoix').toLowerCase();
}

/** Branches d'une saisie « A ou B », coupées sur le liant que l'affichage compose (`ref.ou`,
 *  `ouListe`) ; une seule branche sans liant. */
function branchesOu(arg: string): string[] {
  const liant = t('ref.ou').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return arg.split(new RegExp(`\\s+${liant}\\s+`, 'i')).map((x) => x.trim());
}

/** Parse une saisie « Compétence (Spéc) Valeur » → `SkillRef` (forme unique `{id, spec?|choix?, value}`).
 *  « (Au choix) » rend `choix: true`, « (A ou B) » rend `choix: [ids]` — jamais le littéral en `spec` ;
 *  une spéc concrète revient à son `id` (le round-trip d'édition passe par le libellé d'affichage). */
export function parseSkillRef(text: string, lireId: LireId, lireSpec: LireSpec, cat: Catalogue): SkillRef {
  const p = parseStatEntry(text);
  const id = lireId(p.name, cat);
  const value = p.indice ?? 0;
  const arg = p.arg?.trim();
  if (!arg) return { id, value };
  if (saisieAuChoix(arg)) return { id, choix: true, value };
  const branches = branchesOu(arg);
  if (branches.length > 1) return { id, choix: branches.map((x) => lireSpec(x, 'skills', id, cat)), value };
  return { id, spec: lireSpec(arg, 'skills', id, cat), value };
}

/** Parse une saisie « Talent (Spéc) Niveau » → `TalentRef` (id stable + spec en id + `times` ≥2).
 *  Inverse EXACT de `talentRefLabel` : le niveau (« Maîtrise du combat 3 »), la spécialisation et la prédiction d'un
 *  Talent de Destinée survivent à l'aller-retour d'édition — un niveau absent vaut 1 (jamais écrit). */
export function parseTalentRef(text: string, lireId: LireId, lireSpec: LireSpec, cat: Catalogue): TalentRef {
  const p = parseStatEntry(text);
  let id: string | undefined;
  let arg = p.arg?.trim();
  if (arg) {
    const libelleComplet = `${p.name} (${arg})`;
    const idComplet = lireId(libelleComplet, cat);
    if (entreeDe('talents', idComplet, cat)) {
      id = idComplet;
      arg = p.suites?.[0]?.trim();
    }
  }
  id ??= lireId(p.name, cat);
  return {
    id,
    ...(!arg ? {} : entreeDe('talents', id, cat)?.destinee ? { prediction: arg } : { spec: lireSpec(arg, 'talents', id, cat) }),
    ...(p.indice != null && p.indice > 1 ? { times: p.indice } : {}),
  };
}

/** Une parenthèse qui nomme un Trait du registre (« Venin », « Venin (Complexe) »). */
const nommeUnTrait = (texte: string, lectures: LecturesDeTrait, cat: Catalogue): boolean =>
  !!entreeDe('traits', lectures.id(parseStatEntry(texte).name, cat), cat);

/** MDG 16 l.226 */
function aspectEtDifficulte(texte: string, lireSpec: LecturesDeTrait['spec'], cat: Catalogue): { aspect?: string; difficulte?: Difficulty } {
  const m = /^(?:(.*?),\s*)?Difficulté\s+(.+)$/i.exec(texte.trim());
  if (!m) return { aspect: texte };
  const difficulte = difficultySchema.safeParse(lireSpec(m[2].replace(/\s*\(.*\)\s*$/, ''), 'difficulties', cat)).data;
  if (!difficulte) return { aspect: texte };
  return { ...(m[1] ? { aspect: m[1] } : {}), difficulte };
}

/** Parse une saisie « Trait (Argument) Indice » → Trait posé (`TraitPose` : id stable, argument en ids,
 *  Indice/bonus ou Indice relatif ou fourchette ou Indice par Localisation, Difficulté, Traits conférés,
 *  compte, portée). Inverse de `formatTrait`. */
export function parseTraitInstance(text: string, lectures: LecturesDeTrait, cat: Catalogue): TraitPose {
  const p = parseStatEntry(text);
  const trait: TraitPose = { id: lectures.id(p.name, cat) };
  const def = entreeDe('traits', trait.id, cat);
  const value = p.bonus ?? p.indice;
  // ZI 03 l.75, l.77
  const groupes = [p.arg, ...(p.suites ?? [])].filter((g): g is string => g != null);
  const conferes = traitAdmet(trait.id, 'confere', cat) ? groupes.filter((g) => nommeUnTrait(g, lectures, cat)) : [];
  const pieces = traitAdmet(trait.id, 'parLocalisation', cat) ? lectures.emplacementsDesPieces(cat) : undefined;
  let aspect: string | undefined;
  if (value != null) trait.value = value;
  if (p.plage) trait.plage = p.plage;
  for (const g of groupes.filter((x) => !conferes.includes(x))) {
    const classe = p.plage == null && def?.indice ? classerParenthese(g, { indice: value, pieces, caracs: (sigle) => lectures.caracDuSigle(sigle, cat) }) : undefined;
    if (!classe) aspect ??= g;
    else if ('plage' in classe) trait.plage = classe.plage;
    else if ('parLocalisation' in classe) {
      trait.parLocalisation = classe.parLocalisation;
      delete trait.value;
    } else if ('formule' in classe) trait.value = classe.formule;
    else {
      aspect ??= classe.aspect;
      trait.value = classe.indice;
    }
  }
  // LDB 63 l.41-58 ; LDB 85 l.39
  const matiere = traitAdmet(trait.id, 'matiere', cat) ? groupes.filter((x) => !conferes.includes(x)).map((g) => lireMatiere(g, { indice: value, pieces })).find((m) => m !== undefined) : undefined;
  if (matiere) trait.matiere = matiere;
  const lu = aspect != null && traitAdmet(trait.id, 'difficulty', cat) ? aspectEtDifficulte(aspect, lectures.spec, cat) : { aspect };
  if (lu.aspect != null) {
    const source = def?.specsSource;
    trait.arg = source && !ARG_JOKER.test(lu.aspect.trim())
      ? lectures.spec(lu.aspect, source, cat) ?? lu.aspect.trim()
      : lu.aspect;
  }
  if (lu.difficulte) trait.difficulty = lu.difficulte;
  if (conferes.length) trait.confere = conferes.map((c) => parseTraitInstance(c, lectures, cat));
  if (p.count != null) trait.count = p.count;
  if (p.range != null) trait.range = p.range;
  return trait;
}

/** AA 08 l.136 */
export function splitIndice(raw: string): { label: string; indice?: number } {
  const m = raw.trim().match(/^(.*?[^\s+])\s*\(?(\d+)\s*[A-Za-zÀ-ÿ]*\)?\s*$/);
  if (m && m[2] != null && m[1].trim()) return { label: m[1].trim(), indice: parseInt(m[2], 10) };
  return { label: raw.trim() };
}

/** Parse une saisie « Qualité Indice » en id stable et Indice, ou rend `null` si le libellé ne se résout pas. */
export function parseQuality(raw: string, lireQualite: LireQualite, cat: Catalogue): { id: string; indice?: number } | null {
  const { label, indice } = splitIndice(raw);
  const id = lireQualite(label, cat);
  return id ? { id, indice } : null;
}

/** Parse une saisie « Qualité Indice » → `QualityInstance` (`{ id, value? }`), ou `null` si inconnue. Inverse de
 *  `qualityRefLabel` d'une Qualité sans argument. */
export function parseQualityInstance(raw: string, lireQualite: LireQualite, cat: Catalogue): QualityInstance | null {
  const p = parseQuality(raw, lireQualite, cat);
  if (!p) return null;
  return p.indice != null ? { id: p.id, value: p.indice } : { id: p.id };
}
