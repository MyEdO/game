import type { Jeu } from '../etat';
import { voileDuLieu } from '../meteoDuLieu';
import type { Get } from '../flowTypes';
import type { IncantationEnCours } from '../pendings/incantation';
import type { Combatant, HitLocation, Weapon, Difficulty, LigneDeDR, LigneDeSource } from '../../engine/types';
import { t as tr } from '../../i18n';
import type { SubstitutionJetee, ModLine, DifficultyShown, DefenseMode, ContexteDeDefense, ModeDeDefenseArmee, DerivationDeTouche } from '../../engine/combat';
import {
  attaqueDuTest,
  porteeDuTir,
  combatValue,
  attackModifiers,
  defenseTargetMods,
  defenseValue,
  defenseValueModParts,
  DEFENSE_LABEL,
  defaultParryWeapon,
  defenseTestOf,
  advantageModLine,
  jetDAttaque,
  rangeBandId,
} from '../../engine/combat';
import { reachTiles } from '../../engine/engagement';
import { reglesIgnorees } from '../../engine/combatFeatures/dispatch';
import {
  castInfo,
  castingValue,
  castPenaltyLine,
  sujetDIncantation,
  knowsCastingSkill,
  lignesDuTestDeMagie,
  castInfoIsPrayer,
  estUneRune,
  testDuLancement,
  etatsDuLancement,
} from '../../engine/magic';
import type { SpellLike } from '../../engine/magic';
import { cibleDe, cibleMesuree } from '../../engine/tests';
import type { CibleMesuree } from '../../engine/tests';
import { forceDuPorteur } from '../../engine/characteristics';
import { auContactDeLaSerie } from '../monde/combatants';
import { campOf } from '../../engine/relations';
import { porteeDeTir } from '../../engine/items/munitions';
import { isOutOfAction, drDesEffets } from '../../engine/conditions';
import { effectiveWeaponDamage } from '../../engine/weaponDamage';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { catalogueDu } from '../../engine/catalogueDu';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { drDuPorteur } from '../../engine/apportsDeLaFiche';
import { echelleDe, sceneMetresPerTile } from '../../geometry/grid';
import { quiDefend } from '../conduiteDeCoque';
import { objetDuNarratif } from '../monde/resolveursDuNarratif';
import { bestDefenseMode } from './choixDeDefense';
import { rollLine } from '../ligneDeJet';
import type { RollLineParts } from '../ligneDeJet';
import { partieDuPorteur, soldeAttendu } from '../soldeDuJet';
import type { AttackEnv } from './environnement';
import type { JeuAvecCatalogue } from './arme';
import { firedWeapon } from './arme';
import { distanceDeLAttaque, attackEnv, visibiliteDeLAttaque } from './environnement';
import { jetNaturelDIncantation } from './incantation';
import { activeHeroAttacker } from './deplacement';

/** Aperçu d'attaque (R4) : la valeur de toucher (cible du d100) et sa décomposition de modificateurs, SANS
 *  tirer le dé. Rejoue le MÊME `attackEnv` + `attackModifiers` que la résolution → l'aperçu ne ment jamais.
 *  `inRange` = cible atteignable (mêlée : Allonge ; tir : dans une bande de portée) ; `blocked` = la cause qui empêche le tir (`AttackEnv.blocked`). */
export interface AttackPreview extends Pick<CibleMesuree, 'sources'> {
  weapon: Weapon; kind: 'melee' | 'distance'; inRange: boolean; blocked: AttackEnv['blocked']; target: number; mods: ModLine[];
  modsDR?: LigneDeDR[];
  /** Difficulté du jet d'attaque, POSÉE À LA SOURCE — LDB 13 l.118 : « Lors d'un Combat, les Difficultés
   *  sont supposées être au niveau Intermédiaire (+0). » L'affichage la rend, il ne la devine pas.
   *  Quand des circonstances en composent un autre palier (`LDB 14 l.89-94`), c'est le monteur —
   *  jamais l'affichage — qui la DÉRIVE, et `difficultyParts` en porte la composition. */
  difficulty: Difficulty;
  /** Modificateur RÉEL des circonstances quand il ne tombe sur AUCUN cran de l'échelle
   *  (`RollLineParts.difficultyCombined`) : présent ⇒ `difficulty` est la DÉCLARÉE, et l'affichage
   *  compose « Combinée (+30) ». DÉRIVÉ par le monteur — aucun site ne le pose. */
  difficultyCombined?: number;
  /** Composition du palier DÉRIVÉ (`RollLineParts.difficultyParts`) : ces lignes ne sont PAS dans
   *  `mods`, le palier les porte. Absente = palier déclaré, tous les modificateurs sont en chips. */
  difficultyParts?: ModLine[];
  /** Valeur de combat NUE (`combatBaseValue`, lignes volatiles de Caractéristique sorties) —
   *  décomposition `target = base + Difficulté + Σ mods` pour l'affichage : la somme des chips est
   *  BRUTE, ce que le palier absorbe (circonstances, plafond) n'y est plus (#1153 L3b). */
  base: number;
  /** ÉCRÊTAGE réellement subi par la cible (`TestResult.clamped`) : la seule donnée qui autorise la
   *  chip « plafond 99 » sur le pré-jet (`PendingRoll.clamped`). Absent = aucun bornage. */
  clamped?: number;
  /** Dégâts d'arme (Force incluse) AVANT le DR du jet. */
  dmg: number;
}
export function previewAttack(
  get: Get<JeuAvecCatalogue>,
  attacker: Combatant,
  target: Combatant,
  location?: HitLocation,
  opts?: { dansLeTas?: boolean; tirImmobile?: boolean; weaponUid?: string; harpoonRopeCut?: boolean; weapon?: Weapon; tirIndirect?: boolean; emplacement?: DerivationDeTouche['emplacement'] },
): AttackPreview {
  const s = get();
  const { battle } = s;
  const mpt = sceneMetresPerTile(s.scene);
  // `weapon` : l'arme que le JET lira (`attackWeaponOf`, `armeDeLaGratuite`) ; absente = arme tirée.
  const resolveTrapping = objetDuNarratif(get().campaignNarratif, catalogueDu(get()));
  const weapon = opts?.weapon ?? firedWeapon(resolveTrapping, get().scene, attacker, target, opts?.weaponUid, battle?.combatants, opts?.harpoonRopeCut, undefined, catalogueDu(get()), false, voileDuLieu(get(), attacker));
  const kind: 'melee' | 'distance' = weapon.type === 'distance' ? 'distance' : 'melee';
  const dist = distanceDeLAttaque(s, attacker, target, weapon, catalogueDu(get()));
  // Estimation de dégâts (R4) : dégâts d'arme (Force incluse).
  const dmg = effectiveWeaponDamage(weapon, forceDuPorteur(attacker, catalogueDu(get())), catalogueDu(get()));
  const base = combatValue(attacker, kind, weapon, catalogueDu(get()));
  const aLAllonge = auContactDeLaSerie(s, attacker, target) || dist <= reachTiles(weapon, echelleDe(s.scene));
  if (kind === 'melee' && !aLAllonge) return { weapon, kind, inRange: false, blocked: null, target: 0, base, mods: [], dmg, difficulty: 'intermediaire' };
  const { env, blocked } = attackEnv(get, attacker, target, weapon, opts);
  if (blocked) return { weapon, kind, inRange: true, blocked, target: 0, base, mods: [], dmg, difficulty: 'intermediaire' };
  const distanceTiles = kind === 'distance' ? dist : undefined;
  const rangeM = porteeDeTir(resolveTrapping, attacker, weapon, catalogueDu(get())); // Portée résolue (jet `{bf}` → BF×N) + modificateur de la munition sélectionnée ; null = hors bande
  const inRange = kind === 'distance' ? (rangeM != null && rangeBandId(dist, rangeM, mpt, attacker, target, catalogueDu(get()), reglesIgnorees(attacker, weapon, catalogueDu(get()))) != null) : aLAllonge;
  // Ligne montée par le MONTEUR CANONIQUE (#1153) : base de combat NUE, composantes fondues dans la
  // valeur (lignes volatiles de Caractéristique — issue #202 — et mods de Test char-qualifiés) en
  // chips, PALIER composé par les circonstances (LDB 14 l.89-94) et MÊME écrêtage que le jet
  // (`clampTarget`). La Difficulté RENDUE est celle du monteur, jamais celle déclarée à l'entrée.
  const oppose = kind === 'melee' && !!quiDefend(s, attacker, target);
  const monter = (vise?: { location?: HitLocation; emplacement?: DerivationDeTouche['emplacement'] }, solde?: number) => {
    const m = attackModifiers(attacker, target, weapon, { kind, ...vise, distanceTiles, env, metresPerTile: mpt, resolveTrapping, solde, oppose, aVenir: true }, catalogueDu(get()));
    return { m, line: rollLine({
      actor: attacker, difficulty: 'intermediaire', combat: { kind, weapon },
      surLaCible: m.mods, plafond: 'difficultes', sources: m.sources,
    }, catalogueDu(get())) };
  };
  const solde = soldeAttendu(s, { ...jetDAttaque(attacker, weapon, kind, catalogueDu(get())), attaque: attaqueDuTest(kind === 'melee' ? 'melee' : porteeDuTir(dist, rangeM, mpt, attacker, target, catalogueDu(get()), reglesIgnorees(attacker, weapon, catalogueDu(get()))), target, location) }, cibleDe(cibleMesuree(monter().line)));
  const { m, line } = monter({ location, emplacement: opts?.emplacement }, solde);
  const modsDR = [...m.modsDR, ...visibiliteDeLAttaque(get, attacker, weapon, dist * mpt, opts?.tirIndirect)];
  return {
    weapon, kind, inRange, blocked: null,
    ...cibleMesuree(line), base: line.base, mods: line.mods,
    ...(modsDR.length ? { modsDR } : {}),
    dmg, difficulty: line.difficulty,
    ...(line.difficultyCombined != null ? { difficultyCombined: line.difficultyCombined } : {}),
    ...(line.difficultyParts ? { difficultyParts: line.difficultyParts } : {}),
  };
}

/** La Difficulté d'une attaque APERÇUE, telle que la modale du jet la dira — la DONNÉE (cran de
 *  l'échelle + modificateur combiné quand la composition ne tombe sur aucun cran), que l'affichage met
 *  en mots par l'unique `noyau/difficultyText`. `undefined` sur un aperçu sans cible atteignable (hors
 *  portée / LdV coupée), où `previewAttack` ne compose aucune Difficulté. SOURCE UNIQUE de la question
 *  « que dira le jet de ce geste ? » : réticule au survol comme aperçu d'attaque de la projection. PUR. */
export function difficultyOf(p: AttackPreview): DifficultyShown | undefined {
  if (p.blocked || !p.inRange) return undefined;
  return { difficulty: p.difficulty, ...(p.difficultyCombined != null ? { difficultyCombined: p.difficultyCombined } : {}) };
}

/** La réaction de `defender` sous `ctx` : son arme de parade et son mode, déclarés ou les siens par défaut (`bestDefenseMode`). */
export function reactionSous(defender: Combatant, ctx: ContexteDeDefense & { mode?: ModeDeDefenseArmee }, cat: Catalogue): { arme: Weapon | undefined; armee: ModeDeDefenseArmee } {
  const arme = 'parryWeapon' in ctx ? ctx.parryWeapon : defaultParryWeapon(defender, cat);
  return { arme, armee: ctx.mode ?? bestDefenseMode(defender, cat, { ...ctx, parryWeapon: arme }) };
}

/** Ligne ADVERSE du panneau de jet pré-rempli (modale d'attaque) : ce que le joueur est en droit
 *  de savoir de la défense à venir — la compétence probable (« Parade » / « Esquive ») et ses
 *  bonus/malus visibles (Avantage, États, Sur la défensive…), SANS la valeur de compétence ni
 *  l'encaissé. Compétence = meilleure défense (`bestDefenseMode`) par défaut ; Bestial → Esquive
 *  seule. `forcee` : la défense que le contexte IMPOSE (tir défendu, `bestRangedDefense` — LDB 13 l.135),
 *  `defenseEnv` les lignes de contexte de la défense, par mode (`defenseEnv` : monture, obscurité) — celles-là mêmes
 *  que la résolution passera au jet.
 *
 *  Montée par le MONTEUR CANONIQUE en mode plafonné, comme l'attaque, sur les modificateurs QUI FONT
 *  LA CIBLE du jet de défense (`defenseTargetMods` — source unique partagée avec `rollMeleeDefender`
 *  et la ligne résolue). La valeur est celle du moteur (`defenseValue`) et n'est pas un Niveau de
 *  Compétence — la rangée la masque de toute façon. */
export function previewDefense(
  defender: Combatant,
  ctx: ContexteDeDefense & { mode?: ModeDeDefenseArmee; sub?: SubstitutionJetee } = {},
  cat: Catalogue = catalogueDuProcessus(),
): { label: string; test: ReturnType<typeof defenseTestOf>; mods: ModLine[]; modsDR?: LigneDeDR[]; sources?: readonly LigneDeSource[]; difficulty: Difficulty; difficultyCombined?: number; difficultyParts?: ModLine[] } {
  const { sub } = ctx;
  const { arme, armee } = reactionSous(defender, ctx, cat);
  const mode = sub ? 'substituee' : armee;
  const { mods, modsDR, sources, difficulty, difficultyCombined, difficultyParts } = ligneDeDefense(defender, { ...ctx, mode, parryWeapon: arme }, cat);
  return {
    label: sub?.label ?? DEFENSE_LABEL[armee], test: defenseTestOf(defender, mode, arme, sub?.competence, cat), mods, difficulty,
    ...(modsDR ? { modsDR } : {}),
    ...(sources ? { sources } : {}),
    ...(difficultyCombined != null ? { difficultyCombined } : {}),
    ...(difficultyParts ? { difficultyParts } : {}),
  };
}

/** La ligne ENTIÈRE du jet de défense `mode` avant le dé, valeur et cible comprises : ce que le défenseur lit de sa
 *  propre réaction. Montée comme `rollMeleeDefender` la jette (valeur `defenseValue`, nommée en base NUE et
 *  `defenseValueModParts`, modificateurs qui font la cible `defenseTargetMods`, LDB 13 l.118), par le monteur canonique en mode plafonné. `sub` : la Compétence
 *  substituée. LDB 09 l.207, l.287 ; DPG 28 l.23 */
export function ligneDeDefense(
  defender: Combatant,
  ctx: ContexteDeDefense & { mode: DefenseMode; sub?: SubstitutionJetee },
  cat: Catalogue,
): RollLineParts {
  const { mods, modsDR, sources } = defenseTargetMods(defender, ctx.mode, ctx.defenseEnv, ctx.parryWeapon, ctx.vsWeapon, cat, ctx.sub);
  return {
    ...rollLine({
      difficulty: 'intermediaire', // LDB 13 l.118
      valeur: defenseValue(defender, ctx.mode, ctx.parryWeapon, ctx.sub, cat), dansLaValeur: defenseValueModParts(defender, ctx.mode, ctx.parryWeapon, cat, ctx.sub), valeurEtrangere: true,
      surLaCible: mods, surLeDR: modsDR, plafond: 'difficultes', sources,
    }, cat),
    ...(ctx.mode === 'parade' ? { combat: true as const } : {}), // CRB 036 l.72-74
  };
}

/** Ce qui se lance : la Prière, la lecture d'un parchemin, le Sort sans Test d'un anneau, ou l'Incantation et son NI `ni`.
 *  LDB 40 l.13 ; LDB 46 l.24 ; ADE II 21 l.418, l.457 */
export const libelleDuLancement = (spell: SpellLike, ni: number | null): string =>
  castInfoIsPrayer(spell) || ni === null ? tr('cf.libelleDeLaPriere') : estUneRune(spell) ? tr('cf.libelleDeLaFrappe') : !spell.lecture ? tr('cf.libelleDuSort', { ni })
    : tr('sansTest' in spell.lecture ? 'cf.libelleSansTest' : 'cf.libelleDeLaLecture');

/** Pré-jet d'INCANTATION (même rôle que previewAttack/previewDefense) : la ligne du jet `p` de `lanceur` sur `cible`, montée
 *  par le monteur canonique sur le contexte que le jet lit (`jetNaturelDIncantation`). Avant le dé (`jete` faux), les Vents
 *  Tourbillonnants n'y entrent que révélés. LDB 46 l.126-128, l.182-192 */
export function previewCast(
  s: Jeu, p: Pick<IncantationEnCours, 'zone' | 'missile' | 'discreet' | 'vents' | 'rituel'>, lanceur: Combatant, cible: Combatant, spell: SpellLike, jete: { success: boolean } | null, cat: Catalogue,
): Pick<RollLineParts, 'base' | 'mods' | 'difficulty' | 'target' | 'clamped' | 'sources'> & { modsDR?: LigneDeDR[] } {
  const ci = castInfo(spell);
  const test = testDuLancement(lanceur, spell, cat);
  const jet = jetNaturelDIncantation(s, p, lanceur, cible, spell, cat, !!jete);
  // Sans la Compétence, aucun jet ne compte de DR (`resolveCasting`). LDB 09 l.17
  const lignes = (part: 'toujours' | 'porteur' | 'reussite'): LigneDeDR[] => (knowsCastingSkill(lanceur, ci.skill, cat)
    ? lignesDuTestDeMagie(lanceur, 'incantation', part, { spell, sea: jet.sea, env: jet.env }, cat) : []);
  const { base, mods, difficulty, target, clamped, sources } = rollLine({
    actor: lanceur, test: sujetDIncantation(lanceur, { ...ci, ...test }, cat), difficulty: jet.difficulty,
    valeur: castingValue(lanceur, { ...ci, ...test }, cat) + (jet.soutien?.bonus ?? 0), ...(jet.soutien ? { soutien: jet.soutien } : {}),
    dansLaValeur: [advantageModLine(lanceur, cat), castPenaltyLine(lanceur, ci.skill.id, ci.sort, cat)].filter((l): l is ModLine => l !== null),
    surLaCible: jet.mods, surLeDR: lignes('toujours'),
  }, cat);
  const surReussite = !jete ? lignes('reussite').map((l) => ({ ...l, label: tr('incantation.dr.surReussite', { ligne: l.label }) }))
    : jete.success ? lignes('reussite') : [];
  const modsDR = [...(knowsCastingSkill(lanceur, ci.skill, cat) ? [...drDesEffets(lanceur, etatsDuLancement(lanceur, test, cat), cat), ...drDuPorteur(lanceur, test, false, partieDuPorteur(s, lanceur, test), cat).toute] : []), ...lignes('toujours'), ...lignes('porteur'), ...surReussite];
  return { base, mods, difficulty, target, ...(clamped ? { clamped } : {}), ...(sources?.length ? { sources } : {}), ...(modsDR.length ? { modsDR } : {}) };
}

/** Ennemis SANS Ligne de Vue depuis le héros actif (LDB 13 l.114 — le tir est impossible) :
 *  l'UI les GRISE pour distinguer « hors LdV » de « hors de portée » (pas d'anneau dans les
 *  deux cas). Même vérité que l'attaque réelle (`previewAttack.blocked`, arme à distance
 *  seulement — la mêlée n'est jamais bloquée par la LdV). */
export function outOfSightTargetIds(get: Get): Set<string> {
  const battle = get().battle;
  const ids = new Set<string>();
  if (!battle) return ids;
  const active = activeHeroAttacker(get); // navire-coque (sans arme) → aucune cible « hors de vue » à griser
  if (!active) return ids;
  for (const c of battle.combatants) {
    if (campOf(c) === campOf(active) || isOutOfAction(c, get().catalogue) || !c.pos) continue; // camp RELATIF
    if (previewAttack(get, active, c).blocked) ids.add(c.id);
  }
  return ids;
}
