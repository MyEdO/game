/**
 * Magie ENVIRONNEMENTALE (`VDM 14`, folios 189-207 ; EER p.69, p.149-159) — POINT DE LECTURE UNIQUE des modificateurs de
 * Test apportés par l'état magique du LIEU : palier de Saturation environnementale et phénomènes
 * arcaniques présents (ligne de force, pierre gardienne, nexus, appui arcanique, Tempête, Corruption).
 *
 * Tout est en DONNÉE (`arcane-phenomena.json`) : aucun phénomène n'est nommé ici, et l'ajout d'un
 * phénomène ne coûte pas une ligne de moteur. Un palier ou un phénomène que sa donnée soumet à une règle
 * optionnelle (`gatedByRule`) ne joue que sous elle (`ouvertParSaRegle`).
 *
 * Consommateurs : `resolveCasting` / `castLandProbability` / `resolveFocus` (`engine/magic.ts`).
 * Le CONTEXTE (`MagicEnvironment`) est fourni par l'appelant, comme `WindContext` : le moteur pur ne
 * connaît ni la scène ni le calendrier.
 */
import type { Combatant, LigneDeDR } from './types';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { ouvertParSaRegle, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { estMagieDuChaos } from './combatFeatures/dispatch';
import type { CastingKind } from './combatFeatures/types';
import { auDomaineDuLancement } from './grimoire';
import { findSaturationLevelById, findArcanePhenomenonById, findArcaneTableById } from '../data/schemas/catalogue/arcanePhenomena';
import type { CastingNumberMod } from './castingNumber';
import type {
  ArcanePhenomenon,
  ArcaneTableRow,
  PhenomenonScope,
  PhenomenonTest,
  PhenomenonTestMod,
  SaturationLevel,
} from '../data/schemas/catalogue/arcanePhenomena';
import { findTableEntry } from './tables';

export type { PhenomenonTest };

/** Forme MINIMALE d'un sort pour la résolution : son id et son Domaine (`auDomaineDuLancement`), sa famille. */
type SpellDomainRef = { id?: string; domainId?: { id: string }; family?: CastingKind };

/** Une OCCURRENCE de phénomène dans le lieu courant : l'id du phénomène au registre + les paramètres
 *  que le RAW laisse au site (Vents réfractés, DR choisi dans la fourchette imprimée). */
export interface ArcaneOccurrence {
  /** Id d'une entrée `phenomena` d'`arcane-phenomena.json`. */
  id: string;
  /** DR effectif retenu dans la fourchette `[dr, drMax]` du RAW (ou le DR tiré du Round pour un
   *  `drDie`). Absent = borne BASSE de la fourchette, jamais la plus favorable au lanceur. */
  dr?: number;
  /** Vents effectivement réfractés par le site (ids de `domains.json`) : RESTRICTION des seuls
   *  modificateurs qui la déclarent (`windRestricted`), jamais un élargissement de portée. */
  winds?: readonly string[];
}

/** État magique du LIEU courant, fourni par l'appelant (état). Vide = aucun phénomène connu. */
export interface MagicEnvironment {
  /** Id d'un palier de `saturationLevels` (`arcane-phenomena.json`). */
  saturationLevelId?: string;
  /** Vent(s) prépondérant(s) de la zone (ids de `domains.json`). */
  dominantWinds?: readonly string[];
  /** Phénomènes arcaniques présents. */
  phenomena?: readonly ArcaneOccurrence[];
}

/** Le modificateur porte-t-il sur CE Sort ? Plusieurs clés de `scope` = OU (le RAW énumère
 *  « la Sorcellerie, la Magie noire ou le Chaos »). `scope` absent = tous les Domaines. */
function scopeMatches(
  scope: PhenomenonScope | undefined,
  spell: SpellDomainRef,
  env: MagicEnvironment,
  caster: Combatant | undefined,
  cat: Catalogue,
): boolean {
  if (!scope) return true;
  const domain = spell.domainId?.id ?? null;
  const dominant = env.dominantWinds ?? [];
  if (scope.domains && domain != null && scope.domains.some((d) => d === domain)) return true;
  if (scope.domainsExcept && domain != null && !scope.domainsExcept.some((d) => d === domain)) return true;
  if (scope.chaosMagic && estMagieDuChaos(spell, caster, cat)) return true;
  if (scope.dominantWinds && domain != null && dominant.includes(domain)) return true;
  if (scope.nonDominantWinds && domain != null && !dominant.includes(domain)) return true;
  return false;
}

/** Les Vents déclarés par le site RESTREIGNENT le modificateur qui porte `windRestricted`
 *  (`VDM 14` l.161) : il vaut seulement pour ces Domaines. Un modificateur sans ce drapeau est
 *  insensible aux Vents du site — une portée fermée ne s'ouvre JAMAIS par cette voie. */
function windRestrictionHolds(
  mod: PhenomenonTestMod,
  spell: SpellDomainRef,
  winds: readonly string[] | undefined,
): boolean {
  if (!mod.windRestricted || !winds || winds.length === 0) return true;
  return spell.domainId != null && winds.includes(spell.domainId.id);
}

/** DR retenu pour un modificateur : la valeur choisie par le site si elle tient dans la fourchette
 *  imprimée, sinon la borne BASSE (`dr`) — jamais la plus favorable au lanceur. */
export function modDR(mod: PhenomenonTestMod, chosen?: number): number {
  if (chosen == null) return mod.dr;
  const hi = mod.drMax ?? mod.dr;
  const lo = Math.min(mod.dr, hi);
  return Math.min(Math.max(chosen, lo), Math.max(mod.dr, hi));
}

/** Les porteurs de modificateurs de Test du lieu que leur règle ouvre : le palier de Saturation, puis chaque phénomène. */
function modsOf(env: MagicEnvironment, cat: Catalogue): { porteur: SaturationLevel | ArcanePhenomenon; occ?: ArcaneOccurrence }[] {
  const out: { porteur: SaturationLevel | ArcanePhenomenon; occ?: ArcaneOccurrence }[] = [];
  const palier = findSaturationLevelById(env.saturationLevelId, cat);
  if (palier) out.push({ porteur: palier });
  for (const occ of env.phenomena ?? []) {
    const phenomene = findArcanePhenomenonById(occ.id, cat);
    if (phenomene) out.push({ porteur: phenomene, occ });
  }
  return out.filter(({ porteur }) => ouvertParSaRegle(porteur, cat));
}

/**
 * Lignes de DR que l'état magique du lieu apporte au Test `test` de `spell`, au Domaine où `caster` le lance : une par
 * palier ou phénomène dont la portée tient. `part` : ce qui vaut toujours, ou ce qui ne compte que sur un Test réussi
 * (`surReussite`). VDM 14 l.26 ; EER p.69, p.149
 */
export function lignesDuLieu(
  spell: SpellDomainRef,
  test: PhenomenonTest,
  part: 'toujours' | 'reussite' = 'toujours',
  env: MagicEnvironment = {},
  caster: Combatant | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
): LigneDeDR[] {
  const lance = caster ? auDomaineDuLancement(caster, spell, cat) : spell;
  return modsOf(env, cat).flatMap(({ porteur, occ }) => {
    const mods = (porteur.testMods ?? []).filter((mod) =>
      mod.tests.includes(test)
      && (mod.surReussite === true) === (part === 'reussite')
      && scopeMatches(mod.scope, lance, env, caster, cat)
      && windRestrictionHolds(mod, lance, occ?.winds));
    if (!mods.length) return [];
    const dr = mods.reduce((somme, mod) => somme + modDR(mod, occ?.dr), 0);
    return [{ label: porteur.label, dr, famille: 'circonstance' as const, ref: { category: 'arcanePhenomena', id: porteur.id } }];
  });
}

/** Delta de DR apporté au Test `test` par l'état magique du lieu : la somme de `lignesDuLieu`. */
export function environmentTestDR(
  spell: SpellDomainRef,
  test: PhenomenonTest,
  env: MagicEnvironment = {},
  caster: Combatant | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
  part: 'toujours' | 'reussite' = 'toujours',
): number {
  return lignesDuLieu(spell, test, part, env, caster, cat).reduce((somme, l) => somme + l.dr, 0);
}

/**
 * Modificateurs de NIVEAU D'INCANTATION apportés par le LIEU (`VDM 14 l.353`, l.437, l.489) : les `niMods` des
 * phénomènes présents que leur règle ouvre. Le calcul lui-même vit dans `effectiveCastingNumber`.
 */
export function environmentNIMods(env: MagicEnvironment = {}, cat: Catalogue = catalogueDuProcessus()): CastingNumberMod[] {
  return (env.phenomena ?? []).flatMap((occ) => {
    const phenomene = findArcanePhenomenonById(occ.id, cat);
    return phenomene && ouvertParSaRegle(phenomene, cat) ? phenomene.niMods ?? [] : [];
  });
}

/** L'Incantation Critique est-elle ÉLARGIE aux réussites finissant par 0 (Jonction saturée,
 *  `VDM 14` folio 198) par l'un des phénomènes présents que sa règle ouvre ? */
export function environmentWidensCrit(env: MagicEnvironment = {}, cat: Catalogue = catalogueDuProcessus()): boolean {
  return (env.phenomena ?? []).some((occ) => {
    const phenomene = findArcanePhenomenonById(occ.id, cat);
    return phenomene?.critOnTens === true && ouvertParSaRegle(phenomene, cat);
  });
}

/** Tirage sur une table du chapitre (`findTableEntry` — jamais un lookup recodé). */
export function rollArcaneTable(tableId: string, roll: number, cat: Catalogue = catalogueDuProcessus()): ArcaneTableRow {
  return findTableEntry(findArcaneTableById(tableId, cat).entries, roll);
}
