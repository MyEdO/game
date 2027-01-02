/**
 * LA VARIANTE DE PROFIL : ce qu'une rangée tirée change au profil de qui s'engage. AA 74 l.97-159
 */
import { collectionDuCatalogue, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { tableDeTalents } from '../data/schemas/catalogue/creation';
import { poolDeSpecs, specsLuesSous, specsNommees } from '../data/schemas/catalogue/ids';
import type { VarianteDeProfil } from '../data/schemas/grammaire/varianteDeProfil';
import { garanti } from '../lib/garanti';
import { acquerirTalent } from './acquisitionTalents';
import { effectiveMaxWounds, poserLesBlessures } from './characteristics';
import { augmenterLaCompetence } from './character';
import type { FluxDeDes } from './dice';
import { memeSpecialisation } from '../data/schemas/grammaire/ref';
import { findTableEntry } from './tables';
import type { PlayerText } from '../i18n/playerText';
import type { CharKey, Combatant } from './types';

type Competence = NonNullable<VarianteDeProfil['skills']>[number]['refs'][number];

/** La spécialisation de `ref` que la variante vise chez `c` : la sienne, sinon celle où il est le meilleur, de ses `choix` ou de toutes. */
function specialisationVisee(c: Combatant, ref: Competence, cat: Catalogue): string | undefined {
  const def = garanti(entreeDe('skills', ref.id, cat), ref.id, 'Compétence de la variante');
  const specs = specsLuesSous(def, ref.choix ? specsNommees('skills', ref, cat) ?? poolDeSpecs(def, cat) : [ref.spec], cat);
  const augmentations = (spec: string | undefined): number => c.skills?.find((s) => s.id === ref.id && memeSpecialisation(s.spec, spec))?.advances ?? 0;
  return specs.reduce((a, b) => (augmentations(b) > augmentations(a) ? b : a));
}

/** Combien de dés se jettent au plus pour chaque Talent aléatoire que le porteur ne peut pas prendre. */
const ESSAIS = 20;

/** Ajoute à `c` `n` Talents de la table de son espèce, à défaut la première du catalogue, aux dés de `de` ; un Talent qu'il
 *  ne peut pas prendre se retire. LDB 06 l.168, l.198-215 */
function tirerDesTalents(c: Combatant, n: number, de: FluxDeDes, libelle: PlayerText, cat: Catalogue): void {
  const sienne = entreeDe('species', c.species, cat)?.talents.flatMap((x) => ('table' in x ? [x.table] : []))[0];
  const table = tableDeTalents(sienne ?? garanti(collectionDuCatalogue('talentsAleatoires', cat)[0], 'talentsAleatoires', 'table de Talents aléatoires'), cat);
  for (let pris = 0, essai = 0; pris < n && essai < n * ESSAIS; essai++) {
    const { id, spec } = findTableEntry(table.entries, de(table.die, libelle));
    if (!c.talents?.some((x) => x.talentId === id && memeSpecialisation(x.spec, spec)) && acquerirTalent(c, { id, spec }, cat)) pris++;
  }
}

/** `c` au profil que change la variante `v`, hors de ses possessions : ses Caractéristiques et son Mouvement, jamais sous 0 ; ses
 *  Compétences, toutes celles qu'il a d'abord ; ses Talents, puis ceux que tire `de`, sous `libelle`. Ses Blessures
 *  suivent leur maximum. PUR. AA 74 l.97-159 */
export function prendreLaVariante(c: Combatant, v: VarianteDeProfil, de: FluxDeDes, libelle: PlayerText, cat: Catalogue): Combatant {
  const autre = structuredClone(c);
  const avant = effectiveMaxWounds(c, cat);
  for (const [k, n] of Object.entries(v.characteristics ?? {}) as [CharKey, number][]) autre.characteristics[k] = Math.max(0, autre.characteristics[k] + n);
  autre.movement = Math.max(0, autre.movement + (v.movement ?? 0));
  const skills = autre.skills ?? [];
  if (v.toutesCompetences !== undefined) for (const s of skills) s.advances += v.toutesCompetences;
  for (const { plus, refs } of v.skills ?? []) for (const ref of refs) augmenterLaCompetence(skills, { id: ref.id, spec: specialisationVisee(autre, ref, cat) }, plus, cat, autre.species);
  autre.skills = skills;
  for (const ref of v.talents ?? []) acquerirTalent(autre, ref, cat);
  if (v.talentsAleatoires) tirerDesTalents(autre, v.talentsAleatoires, de, libelle, cat);
  poserLesBlessures(autre, { ...autre.wounds, current: Math.max(1, autre.wounds.current + effectiveMaxWounds(autre, cat) - avant) });
  return autre;
}
