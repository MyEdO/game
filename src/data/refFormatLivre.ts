/**
 * Lecture d'une saisie au format livre pour l'atelier du Codex. La saisie produit une référence
 * de statbloc avec l'identifiant que désigne le catalogue passé.
 */
import { classerParenthese, lireMatiere } from '../engine/classementDeTrait';
import { parseStatEntry } from '../engine/statEntry';
import { DIFFICULTY_NAMES, type Difficulty, type QualityInstance } from '../engine/types';
import { t } from '../i18n';
import { norm } from '../lib/normalize';
import { catalogueDuProcessus } from './catalogueDuProcessus';
import { ARG_JOKER, traitAdmet, type TraitPose } from './schemas/grammaire/reference';
import { entreeDe, type Catalogue, type EntreeDuDataset } from './schemas/catalogue/catalogue';
import {
  caracDuSigle,
  emplacementsDesPiecesDuCatalogue,
  skillIdByLabel,
  talentIdByLabel,
  qualityIdByLabel,
  specDeRefByLabel,
  specIdByLabel,
  traitIdByLabel,
  type SkillRef,
  type TalentRef,
} from './index';

type TraitData = EntreeDuDataset<'traits'>;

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

function specIdOf(label: string, ds: 'skills' | 'talents', refId: string, cat: Catalogue): string {
  return specDeRefByLabel(label, ds, refId, cat);
}

/** Parse une saisie « Compétence (Spéc) Valeur » → `SkillRef` (forme unique `{id, spec?|choix?, value}`).
 *  « (Au choix) » rend `choix: true`, « (A ou B) » rend `choix: [ids]` — jamais le littéral en `spec` ;
 *  une spéc concrète revient à son `id` (le round-trip d'édition passe par le libellé d'affichage). */
export function parseSkillRef(text: string, cat: Catalogue = catalogueDuProcessus()): SkillRef {
  const p = parseStatEntry(text);
  const id = skillIdByLabel(p.name, cat);
  const value = p.indice ?? 0;
  const arg = p.arg?.trim();
  if (!arg) return { id, value };
  if (saisieAuChoix(arg)) return { id, choix: true, value };
  const branches = branchesOu(arg);
  if (branches.length > 1) return { id, choix: branches.map((x) => specIdOf(x, 'skills', id, cat)), value };
  return { id, spec: specIdOf(arg, 'skills', id, cat), value };
}

/** Parse une saisie « Talent (Spéc) Niveau » → `TalentRef` (id stable + spec en id + `times` ≥2).
 *  Inverse EXACT de `talentRefLabel` : le niveau (« Maîtrise du combat 3 ») et la spécialisation
 *  survivent à l'aller-retour d'édition — un niveau absent vaut 1 (jamais écrit). */
export function parseTalentRef(text: string, cat: Catalogue = catalogueDuProcessus()): TalentRef {
  const p = parseStatEntry(text);
  const id = talentIdByLabel(p.name, cat);
  const arg = p.arg?.trim();
  return {
    id,
    ...(arg ? { spec: specIdOf(arg, 'talents', id, cat) } : {}),
    ...(p.indice != null && p.indice > 1 ? { times: p.indice } : {}),
  };
}

/** Nom de Trait SAISI → son `id` (`traitIdByLabel`, casse ignorée) ; inconnu du registre → slug du
 *  texte (« Arme », « Griffes »). */
function idDeTraitSaisi(nom: string, cat: Catalogue): string {
  return traitIdByLabel(nom, cat);
}

/** Argument SAISI d'un Trait à registre (`specsSource`) : le libellé d'une entrée du registre revient
 *  à son id (`specIdByLabel`) ; un joker ou un texte libre reste verbatim. Sans registre, le texte est
 *  l'argument. Une saisie est UNE spécialisation : une liste jointe reste verbatim, et le schéma
 *  d'instance la refuse sur un registre fermé. */
function argDeTraitSaisi(def: TraitData | undefined, texte: string, cat: Catalogue): string {
  const source = def?.specsSource;
  if (!source || ARG_JOKER.test(texte.trim())) return texte;
  return specIdByLabel(texte, source, cat) ?? texte.trim();
}

/** Une parenthèse qui nomme un Trait du registre (« Venin », « Venin (Complexe) »). */
const nommeUnTrait = (texte: string, cat: Catalogue): boolean =>
  !!entreeDe('traits', idDeTraitSaisi(parseStatEntry(texte).name, cat), cat);

/** MDG 16 l.226 */
function aspectEtDifficulte(texte: string): { aspect?: string; difficulte?: Difficulty } {
  const m = /^(?:(.*?),\s*)?Difficulté\s+(.+)$/i.exec(texte.trim());
  const nom = m ? norm(m[2].replace(/\s*\(.*\)\s*$/, '')) : undefined;
  const difficulte = nom ? (Object.keys(DIFFICULTY_NAMES) as Difficulty[]).find((d) => norm(DIFFICULTY_NAMES[d]) === nom) : undefined;
  if (!m || !difficulte) return { aspect: texte };
  return { ...(m[1] ? { aspect: m[1] } : {}), difficulte };
}

/** Parse une saisie « Trait (Argument) Indice » → Trait posé (`TraitPose` : id stable, argument en ids,
 *  Indice/bonus ou Indice relatif ou fourchette ou Indice par Localisation, Difficulté, Traits conférés,
 *  compte, portée). Inverse de `formatTrait`. */
export function parseTraitInstance(text: string, cat: Catalogue = catalogueDuProcessus()): TraitPose {
  const p = parseStatEntry(text);
  const trait: TraitPose = { id: idDeTraitSaisi(p.name, cat) };
  const def = entreeDe('traits', trait.id, cat);
  const value = p.bonus ?? p.indice;
  // ZI 03 l.75, l.77
  const groupes = [p.arg, ...(p.suites ?? [])].filter((g): g is string => g != null);
  const conferes = traitAdmet(trait.id, 'confere', cat) ? groupes.filter((g) => nommeUnTrait(g, cat)) : [];
  const pieces = traitAdmet(trait.id, 'parLocalisation', cat) ? emplacementsDesPiecesDuCatalogue(cat) : undefined;
  let aspect: string | undefined;
  if (value != null) trait.value = value;
  if (p.plage) trait.plage = p.plage;
  for (const g of groupes.filter((x) => !conferes.includes(x))) {
    const classe = p.plage == null && def?.indice ? classerParenthese(g, { indice: value, pieces, caracs: (sigle) => caracDuSigle(sigle, cat) }) : undefined;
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
  const lu = aspect != null && traitAdmet(trait.id, 'difficulte', cat) ? aspectEtDifficulte(aspect) : { aspect };
  if (lu.aspect != null) trait.arg = argDeTraitSaisi(def, lu.aspect, cat);
  if (lu.difficulte) trait.difficulte = lu.difficulte;
  if (conferes.length) trait.confere = conferes.map((c) => parseTraitInstance(c, cat));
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
export function parseQuality(raw: string, cat: Catalogue = catalogueDuProcessus()): { id: string; indice?: number } | null {
  const { label, indice } = splitIndice(raw);
  const id = qualityIdByLabel(label, cat);
  return id ? { id, indice } : null;
}

/** Parse une saisie « Qualité Indice » → `QualityInstance` (`{ id, value? }`), ou `null` si inconnue. Inverse de
 *  `qualityRefLabel`. */
export function parseQualityInstance(raw: string, cat: Catalogue = catalogueDuProcessus()): QualityInstance | null {
  const p = parseQuality(raw, cat);
  if (!p) return null;
  return p.indice != null ? { id: p.id, value: p.indice } : { id: p.id };
}
