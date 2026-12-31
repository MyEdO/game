/** Les modificateurs d’une attaque et de sa défense. */
import { lignesDuCiel } from './ciel';
import { groupAdvantage } from './advantagePool';
import { elanApresGain, elanDe, plafondDElan } from './elan';
import { t } from '../i18n';
import { avecSigne } from '../lib/avecSigne';
import { POLITIQUES_DU_COEUR } from './politiqueDuCoeur';
import { bumpSL, sommeDesDRComptes, type MalusDuJet, exactDifficultyFromModifier, cibleMesuree, hydrateTR, TestResult } from './tests';
import { EFFET_BATTU } from './effetsActifs';
import { caracDeProfil } from './characteristics';
import { estNavire, isVehicle, seDeplace } from './coque';
import { effectiveSkillCharKey, sujetEmploye } from './skills';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { getTestPolicy } from './testPolicy';
import { hullNavalTraits } from './navalTraits';
import { coeurDeLaPartie, entreeDe, libelleDe, entreeOfferteDe, regleActive, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { groupeDeLArme } from '../data/schemas/catalogue/objets';
import type { PorteeDAssaut } from '../data/schemas/grammaire/valeurs/enums';
import type { SujetDuJet } from '../data/schemas/grammaire/mecanique/valeursDOp';
import type { RefDesignee } from '../data/schemas/grammaire/ref';
import { defenseurImmobile } from './shipBuild';
import {
  Combatant,
  HitLocation,
  Weapon,
  RangeBandId,
  modificateurDeDifficulte,
  montantDe,
  verser,
  type CharKey,
  type Difficulty,
  type LigneDeDR,
  type LigneDeModificateur,
  type LigneDeSource,
  type ModificateursDuTest,
  type ModLine,
} from './types';
import {
  combatTestPenaltyParts,
  drDesEtats,
  drDesEffets,
  drPassifs,
  desavantageDesEtats,
  sourcesDAvantage,
  tenuSansDefense,
  activeCharTestDRParts,
  type EtatTestCtx,
  incomingAdvantage,
} from './porteeDUnTest';
import { effetActif } from './conditions';
import { opposeSansMainSecondaire, seLargue } from './weaponGroup';
import { cibleSansVue, drDePrise } from './sequellesDuTest';
import { groupMatch, groupesDe } from './groups';
import { effectivelyHostile } from './relations';
import { amputationCombatPenalty } from './evolutionDesTraumas';
import { passiveMods } from './trauma';
import { porteHorsDeSaTaille } from './wearPenalty';
import { possessionASaTaille, sizeGap, effectiveSize } from './size';
import { porteeDeTir } from './items/munitions';
import { isUnarmed } from './items/arme';
import { isOffHandEligible } from './items/maniement';
import { type TrappingResolver } from '../data/schemas/trappings.types';
import { assautFausse, incomingAttackLines } from './ops/passifs';
import { afflictionsDe, isPsychImmune, PSY, psychImmuneToFrom, sourceCombattant, sousPeur, traitsToujoursEnvers, vise } from './psychology';
import {
  lignesDAttaqueDeLObjet,
  canFireWhileEngaged as qCanFireWhileEngaged,
  rapideParryMod,
  resolveQualities,
  ajoutALInitiativeEnCombat,
  initiativeAdjust,
  qualiteACapacite,
  inversionsDeLArme,
  lignesDeParadeDeLObjet,
} from './qualities/dispatch';
import { RULE_REF } from './ruleRefs';
import { ligneDeRegle, ligneDeValeur, ligneParSeuil, rangeesDeRegle } from './reglesChiffrees';
import { penaliteDeLocalisationVisee, type CirconstancesDuCoup, reglesIgnorees, sniperRangeAdjust, formesParantesADeuxArmes } from './combatFeatures/dispatch';
import { armePlusLongue, isEngagedWith } from './engagement';
import { objetSourceDeLArme } from './weaponLoad';
import {
  attackTestOf,
  combatSkillPick,
  defaultParryWeapon,
  type DefenseMode,
  type DerivationDeTouche,
  EN_OPPOSITION,
  type LignesDeDefense,
  penaliteDeMainSecondaire,
  penaliteDeParadeSecondaire,
  type RollBreakdown,
  type SubstitutionJetee,
  testDeDefenseArmee,
  weaponSkillId,
} from './modeDeCombat';

/** Reprend un jet de combat (attaque ou défense) avant ses modificateurs de DR pour une nouvelle résolution. */
export function hydrateAttackTR(d: Parameters<typeof hydrateTR>[0] & Pick<RollBreakdown, 'modsDR'>, cat: Catalogue): TestResult {
  return bumpSL(hydrateTR(d), -sommeDesDRComptes(d, d.modsDR), getTestPolicy(cat));
}

/** Détail d'AFFICHAGE d'un jet de combat. La valeur nue voyage AVEC lui (`nue`, lue sur le
 *  `TestResult` décrit) : sans elle, tout jet réhydraté du détail (Chance, dé posé, ré-opposition)
 *  reprendrait `base` — la valeur TESTÉE — et rouvrirait le départage mixte (`LDB 12 l.160`). */
export const bd = (label: string, base: number, t: TestResult, c: AttackComposition, cat: Catalogue, mode?: DefenseMode): RollBreakdown => {
  // La Difficulté n'est PAS recomposée ici : elle est POSÉE par qui a roulé le jet, avec les
  // modificateurs qui ont fait la cible. `bd` la relaie — un détail d'affichage ne redécide rien.
  const compte = bumpSL(t, sommeDesDRComptes(t, c.modsDR), getTestPolicy(cat));
  return {
    label,
    ...(mode ? { mode } : {}),
    base,
    ...(t.base != null ? { nue: t.base } : {}),
    modifier: t.target - base,
    mods: c.mods, difficulty: c.difficulty,
    ...(c.difficultyCombined != null ? { difficultyCombined: c.difficultyCombined } : {}),
    ...(c.difficultyParts ? { difficultyParts: c.difficultyParts } : {}),
    ...(c.modsDR ? { modsDR: c.modsDR } : {}),
    ...cibleMesuree(compte),
    roll: compte.roll,
    success: compte.success,
    sl: compte.sl,
  };
};
/** Le libellé de chaque défense active. */
export const DEFENSE_LABEL: Record<'parade' | 'esquive', string> = { parade: t('valeur.parade'), esquive: t('valeur.esquive') };

/**
 * La combinaison des modificateurs d'un Test : la famille `circonstance` entre dans les deux sommes plafonnées
 * (`combat-plafond-bonus-difficulte`/`-malus`, règles optionnelles du `4e`), la famille `jet` (ressources et États du
 * jeteur, Soutien) s'ajoute hors plafond ; le `5e` combine sans plafond. LDB 14 l.48, l.89-94 ; LDB 16 l.11, l.13 ;
 * LDB 12 l.189 ; CRB 024 l.63
 */
export function combineMods(mods: ModLine[], cat: Catalogue = catalogueDuProcessus()): number {
  let pos = 0;
  let neg = 0;
  let free = 0;
  for (const m of mods) {
    if (m.famille !== 'circonstance') free += m.value;
    else if (m.value >= 0) pos += m.value;
    else neg += m.value;
  }
  const capBonus = regleActive('combat-plafond-bonus-difficulte', cat) ?? Number.POSITIVE_INFINITY;
  const capMalus = regleActive('combat-plafond-malus-difficulte', cat) ?? Number.POSITIVE_INFINITY;
  return free + Math.min(capBonus, pos) + Math.max(-capMalus, neg);
}

/** Les modificateurs négatifs d'un jet de combat : ceux que sa valeur a fondus (`dansLaValeur`), ce que ceux de sa cible
 *  lui ôtent une fois combinés (`combineMods`), et ses DR, comptés après le dé. CRB 021 l.652 ; CRB 024 l.58-75 */
export function malusDeCombat(m: Pick<ModificateursDuTest, 'mods' | 'modsDR'>, dansLaValeur: readonly ModLine[], cat: Catalogue): MalusDuJet {
  const negatif = (n: number, v: number): number => n + Math.min(0, v);
  return {
    valeur: dansLaValeur.reduce((n, l) => negatif(n, l.value), 0) + combineMods(m.mods, cat) - combineMods(m.mods.filter((l) => l.value > 0), cat),
    dr: 0,
    apresLeDe: m.modsDR.reduce((n, l) => negatif(n, l.dr), 0),
  };
}

/** Ce que les modificateurs pesant sur la CIBLE DU d100 (le nombre visé) font de la Difficulté d'un
 *  jet de combat — forme UNIQUE, lue par le pré-jet (`noyau/rollSeam.ts`, monteur canonique) comme
 *  par le post-jet (`bd`). « Cible » désigne ici le NOMBRE visé, jamais l'adversaire. */
export interface DifficultyComposition {
  /** Difficulté à AFFICHER : le palier composé quand il tombe sur un cran de l'échelle, la déclarée sinon. */
  difficulty: Difficulty;
  /** Modificateur RÉEL des circonstances quand il ne tombe sur AUCUN cran de l'échelle (`LDB 14` n'en
   *  nomme pas) : l'AFFICHAGE en compose « Combinée (+30) ». Présent ⇒ `difficulty` est la DÉCLARÉE et
   *  ne doit JAMAIS s'afficher seule. */
  difficultyCombined?: number;
  /** Composition du palier (circonstances + écart du plafond) : ces lignes ne sont PLUS dans `mods`. */
  difficultyParts?: ModLine[];
  /** Ce qui reste en CHIPS — hors table (`LDB 14 l.48`), plus l'écart du plafond quand rien n'est composé. */
  mods: ModLine[];
  /** Combinaison PLAFONNÉE des seules circonstances (`LDB 14 l.89-94`) — 0 sans circonstance. */
  circCombined: number;
}

/** La Difficulté d'un jet réduite à ce qui la NOMME : le cran de l'échelle, plus le modificateur RÉEL
 *  quand la composition n'en atteint aucun. DÉRIVÉE de `DifficultyComposition` — même paire, mêmes noms
 *  de champs : ce que le moteur transporte est ce que l'affichage met en mots (`noyau/difficultyText`). */
export type DifficultyShown = Pick<DifficultyComposition, 'difficulty' | 'difficultyCombined'>;

/** La Difficulté d'un jet de combat composée de ce qui pèse sur sa cible. LDB 14 l.48, l.89-94 ; LDB 13 l.118 ; CRB 024 l.58-63 */
export function composeDifficulty(declared: Difficulty, surLaCible: ModLine[], cat: Catalogue = catalogueDuProcessus()): DifficultyComposition {
  const circonstances = surLaCible.filter((m) => m.famille === 'circonstance');
  const circBrut = circonstances.reduce((s, m) => s + m.value, 0);
  const circCombined = combineMods(circonstances, cat);
  // L'amputation du plafond est une LIGNE : sans elle, elle ne serait imputable à personne.
  const ecretage: ModLine[] = circCombined === circBrut
    ? []
    : [{ label: 'plafond Difficultés', value: circCombined - circBrut, famille: 'circonstance', ref: RULE_REF['combiner-les-difficultes'] }];
  if (!circonstances.length || !entreeOfferteDe('regles', 'combiner-les-difficultes', cat) || modificateurDeDifficulte(declared, '4e') !== 0) {
    return { difficulty: declared, mods: [...surLaCible, ...ecretage], circCombined };
  }
  const parts = [...circonstances, ...ecretage];
  const mods = surLaCible.filter((m) => m.famille !== 'circonstance');
  const cran = exactDifficultyFromModifier(circCombined);
  return cran
    ? { difficulty: cran, difficultyParts: parts, mods, circCombined }
    : { difficulty: declared, difficultyCombined: circCombined, difficultyParts: parts, mods, circCombined };
}

/** Difficulté d'un jet de COMBAT composée par ce qui pèse sur sa cible : Intermédiaire à la source
 *  (`LDB 13 l.118`), puis la table (`LDB 14 l.89-94`). SEUL point d'entrée des résolveurs — ils
 *  composent avec les modificateurs qui ont RÉELLEMENT fait la cible, une fois. */
export type AttackComposition = DifficultyComposition & { modsDR?: LigneDeDR[] };

/** La Difficulté d'une attaque, composée des modificateurs `mods` et des modificateurs de DR. */
export function composeAttack({ mods, modsDR }: ModificateursDuTest, cat: Catalogue = catalogueDuProcessus()): AttackComposition {
  return { ...composeDifficulty('intermediaire', mods, cat), ...(modsDR.length ? { modsDR } : {}) };
}

/**
 * COMPTEUR des re-dérivations qui ont RECOMPOSÉ faute de composition transportée (#1153 L4) — sonde
 * partagée, patron `ANONYMES`/`REPLIS_DEUX_CIBLES`. Un site de re-dérivation qui oublie le transport
 * retombe dans le défaut d'origine (Difficulté d'une attaque qui change parce qu'on dépense sa
 * Chance) : le repli reste possible — un appel direct hors flux doit rester résoluble — mais il ne
 * peut plus être SILENCIEUX. Inerte en PROD hors journal.
 */
export const REDERIVATIONS = { recomposees: 0 };

/** Repli du transport : compose depuis le contexte APPAUVRI du re-jet, et le DIT. */
export function compoDeRepli(mods: ModificateursDuTest, site: string, cat: Catalogue): AttackComposition {
  REDERIVATIONS.recomposees += 1;
  console.error(`[combat] ${site} : re-dérivation SANS Difficulté transportée — recomposée depuis un contexte appauvri (ni distance, ni env, ni flanc/dos). Passer \`frozenDifficulty(detail d'origine)\` au call-site.`);
  return composeAttack(mods, cat);
}

/**
 * REPREND la Difficulté d'un jet DÉJÀ résolu (`RollBreakdown`) pour la transporter telle quelle vers
 * une re-dérivation (#1153 L4) — Chance « +1 DR », dé choisi, Résilience, touche déviée. Dépenser un
 * point ne rejoue pas les circonstances : re-composer depuis le contexte appauvri du re-jet (sans
 * distance, sans env, sans flanc/dos) changerait la Difficulté AFFICHÉE d'une attaque déjà tranchée.
 * `circCombined` se relit de la composition portée (les `difficultyParts` en SONT la somme).
 */
export function frozenDifficulty(d: RollBreakdown): AttackComposition;
export function frozenDifficulty(d: RollBreakdown | undefined): AttackComposition | undefined;
export function frozenDifficulty(d: RollBreakdown | undefined): AttackComposition | undefined {
  if (!d) return undefined;
  const parts = d.difficultyParts;
  return {
    difficulty: d.difficulty,
    ...(d.difficultyCombined != null ? { difficultyCombined: d.difficultyCombined } : {}),
    ...(parts ? { difficultyParts: parts } : {}),
    mods: d.mods ?? [],
    ...(d.modsDR ? { modsDR: d.modsDR } : {}),
    circCombined: (parts ?? []).reduce((s, m) => s + m.value, 0),
  };
}

/** Liste commune des modificateurs de cible en défense pour le pré-jet (`previewDefense`),
 *  le jet (`rollMeleeDefender`) et le détail résolu (`combineOpposed`).
 *  LDB 62 l.296-300 ; CRB 086 l.47 ; CRB 036 l.142, l.144 ; CRB 021 l.336 ; LSS 10 l.55 */
export function defenseTargetMods(
  defender: Combatant,
  mode: DefenseMode,
  defenseEnv: LignesDeDefense | undefined = undefined,
  parryWeapon: Weapon | undefined = undefined,
  vsWeapon: Weapon | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
  sub: SubstitutionJetee | undefined = undefined,
): ModificateursDuTest {
  const mods = defenseModifiers(defender, mode, defenseEnv, parryWeapon, cat, sub, vsWeapon);
  if (mode === 'parade' && getTestPolicy(cat).inversion === 'avantage') verser(mods, ...inversionsALaParade(parryWeapon, vsWeapon, cat));
  const rapide = mode === 'parade' ? rapideParryMod(vsWeapon, parryWeapon, cat) : 0;
  if (rapide) mods.mods.push({ label: 'Rapide', value: rapide, famille: 'jet', ref: RULE_REF.rapide });
  if (mode === 'parade' && parryWeapon) mods.mods.push(...lignesDeParadeDeLObjet(parryWeapon, cat));
  if (mode === 'parade' && vsWeapon && !defenseEnv?.sansAllonge && armePlusLongue(parryWeapon, vsWeapon)) verser(mods, ligneDeRegle('allonge-longueur-d-arme', 'parade-arme-plus-longue', undefined, cat));
  return mods;
}

/** Les inversions que l'arme `parryWeapon` donne à sa parade, contre une attaque de mêlée. LSS 10 l.55 */
export const inversionsALaParade = (parryWeapon: Weapon | undefined, vsWeapon: Weapon | undefined, cat: Catalogue): LigneDeSource[] =>
  (vsWeapon?.type === 'melee' ? inversionsDeLArme(parryWeapon, 'paradeDuDefenseur', { attaquant: undefined, cible: null }, cat) : []);

/** LDB 62 l.170 ; LDB 62 l.28, l.156 */
export function weaponReachPenalty(attackerWeapon: Weapon, targetMelee: Weapon | undefined, cat: Catalogue = catalogueDuProcessus()): LigneDeModificateur | null {
  return regleActive('combat-longueur-arme', cat) && armePlusLongue(targetMelee, attackerWeapon) ? ligneDeRegle('allonge-longueur-d-arme', 'arme-plus-longue', undefined, cat) : null;
}

/**
 * DR psychologique de l'attaquant contre `target`, porté par l'`attackDR` de chaque Psychologie active, nul sous
 * immunité (`isPsychImmune`) ; appliqué une fois à `atkSL` par résolution d'attaque. LDB 21 l.21, l.27, l.41, l.75,
 * l.81 ; LDB 17 l.59 ; CRB 041 l.39
 */
export function psychDRAdjust(attacker: Combatant, target: Combatant | null, cat: Catalogue = catalogueDuProcessus()): number {
  if (!target || isPsychImmune(attacker, undefined, cat)) return 0;
  const psy = afflictionsDe(attacker, cat);
  // Siège unique de l'immunité de canal, partagé avec `fearSourceFor`. LDB 21 l.41, l.75
  const fearCancelled = psychImmuneToFrom(attacker, sourceCombattant(target), PSY.peur, cat);
  let dr = 0;
  // CRB 041 l.39
  const toujours = traitsToujoursEnvers(attacker, sourceCombattant(target), cat);
  for (const d of toujours) if (d.attackDR?.vs === 'group') dr += d.attackDR.amount;
  // LDB 21 l.27
  const dejaComptees = new Set<string>();
  for (const p of psy) {
    const entree = entreeDe('psychologies', p.type, cat);
    const adr = entree?.attackDR;
    if (!adr || (adr.vs === 'group' && entree.enversLaCibleToujours)) continue;
    const applies = adr.vs === 'source'
      ? p.sourceId === target.id && sousPeur(p) && !dejaComptees.has(p.type)
      : adr.vs === 'group'
        ? !!p.active && !!p.cible && vise(p.cible, sourceCombattant(target), 'appartenance', attacker, cat) // LDB 21 l.41 ; #3045
        : !!p.active; // 'any' : Amour/Camaraderie (défense), dès lors qu'actif
    if (!applies || (adr.amount < 0 && fearCancelled)) continue; // malus de Peur effacé par Haine/Amour
    if (adr.vs === 'source') dejaComptees.add(p.type);
    dr += adr.amount;
  }
  return dr;
}

/** Lignes de mod des ÉTATS d'un combattant — SOURCE UNIQUE des trois producteurs (attaque, défense,
 *  Test de combat « brut »). Chaque composante de la pénalité arrive NOMMÉE et liée au Codex
 *  (`combatTestPenaltyParts`) : le gagnant du pool non-cumul porte le nom de SON État (« −30 Brisé »),
 *  le sort et le symptôme qui stackent gardent chacun leur ligne. `[]` si rien ne pèse. `ctx` = le Test
 *  courant (Compétence, sens, maladie), contre lequel se lisent les pénalités restreintes. */
export function conditionModLines(c: Combatant, ctx: EtatTestCtx = {}, cat: Catalogue = catalogueDuProcessus()): ModLine[] {
  return combatTestPenaltyParts(c, ctx, cat);
}

/** Le moteur ne lit pas la partie : une source à Condition s'y verse au dé, par le noyau (`modulerLeJet`). */
const SANS_ETAT_DE_PARTIE = (): boolean => false;

/** Contexte d'une attaque pour `attackModifiers` : une distance mesurée (`distanceTiles`, en cases) voyage avec
 *  l'échelle de sa scène (`metresPerTile`, `sceneMetresPerTile`), LDB 15 l.12. */
export type AttackModOpts = { kind: 'melee' | 'distance'; location?: HitLocation | null; emplacement?: DerivationDeTouche['emplacement']; env?: LigneDeModificateur[]; flankRear?: boolean;
  /** Un tiers s'oppose au coup à la place de la cible (`SubstitutionJetee.par`). DPG 28 l.23 ; EW 19 l.116 */
  oppose?: boolean;
  /** Le solde d'Avantage du jet, tombé ou attendu (`soldeDuTest`), que lit la Localisation visée ; absent avant lui. */
  solde?: number;
  /** Le jet n'est pas tombé : l'Avantage que l'État de la cible donnera d'ici là compte (`avantageDeLAssaut`). */
  aVenir?: true }
  & ({ distanceTiles?: undefined } | { distanceTiles: number; metresPerTile: number; resolveTrapping: TrappingResolver });

/** `c` vise-t-il `cible` : sa visée vaut contre elle seule quand elle retient sa cible. LDB 14 l.61 ; CRB 036 l.175 */
export const viseLaCible = (c: Combatant, cible: Combatant | null): boolean =>
  (typeof c.aiming === 'object' ? c.aiming.cible === cible?.id : !!c.aiming);

/** Les circonstances de l'attaque de `c` contre `cible` à l'arme `weapon`, son jet au solde d'Avantage `solde`. CRB 021 l.9, l.71, l.101, l.175, l.632 */
export const circonstancesDe = (c: Combatant, cible: Combatant | null, solde: number | undefined, weapon: Weapon): CirconstancesDuCoup =>
  ({ charge: !!c.chargedThisTurn || !!weapon.enCharge, visee: viseLaCible(c, cible), avantage: (solde ?? 0) > 0 });

/** La Localisation que vise l'attaque : le corps, quand le coup bas armé la porte à mains nues, sinon `declaree`.
 *  CRB 021 l.191 */
export const localisationDuCoup = (c: Combatant, weapon: Weapon, declaree: HitLocation | null | undefined): HitLocation | undefined =>
  (c.modeDeTouche === 'coupBas' && isUnarmed(weapon) ? 'corps' : declaree ?? undefined);

/** La ligne d'une attaque qui vise `lieu`, Localisation d'un corps ou emplacement d'une coque, ou, sans `lieu`, qui frappe un
 *  véhicule en marche, ce que les Talents de l'attaquant en laissent ; `null` sans pénalité, dont une créature plus grande de
 *  deux catégories et un navire frappé en mêlée. LDB 14 l.73 ; LDB 76 l.39 ; LDB 10 ; EDOC 047 l.5 ; MDG 68 l.47 ;
 *  CRB 036 l.179 ; CRB 021 l.101, l.175 ; HEPG 42 l.69 ; EW 20 l.72 */
export function ligneDeLocalisationVisee(
  attacker: Combatant, target: Combatant | null, weapon: Weapon, lieu: string | undefined, solde: number | undefined, cat: Catalogue,
): LigneDeModificateur | null {
  if (weapon.critiqueChoisi || (target && weapon.type === 'melee' && estNavire(target, cat) && !defenseurImmobile(target, cat))) return null;
  if (target && !isVehicle(target) && (sizeGap(target.size, attacker.size, cat) >= 2 || assautFausse(target, weapon.type, 'localisationAuChoix', cat))) return null;
  if (lieu && target && isVehicle(target) && hullNavalTraits(target, cat).some(({ id }) => entreeDe('navalTraits', id, cat)?.viseeLevee?.id === lieu)) return null;
  const l = ligneDeRegle('viser-une-localisation', lieu ? 'localisation' : 'vehicule-en-marche', {
    ajuste: (mod) => penaliteDeLocalisationVisee(attacker, mod, weapon.type, lieu, weapon, circonstancesDe(attacker, target, solde, weapon), cat, target ?? undefined),
  }, cat);
  return l && montantDe(l) ? l : null;
}

/** Les lignes que le service d'une pièce pose à son tir (`armeServie`), seul ou en bordée. MDG 58 l.25 ; ADE II 29 l.124 ; DPG 27 l.7 ; DPG 29 l.38 */
export function lignesDuService(weapon: Weapon, cat: Catalogue): LigneDeModificateur[] {
  const { crewedTohitPenalty, crewTeamIncomplete, servantsManquants, nacelleInstable } = weapon;
  return [
    crewedTohitPenalty ? { label: 'Sous-effectif (Défaut redoublé)', value: crewedTohitPenalty, famille: 'jet', ref: { category: 'qualities', id: 'arme-d-equipe' } } satisfies ModLine : null,
    crewTeamIncomplete ? ligneDeRegle('equipe-incomplete-machine-de-guerre', 'equipe-incomplete', undefined, cat) : null,
    servantsManquants ? ligneDeRegle('servants-manquants', 'par-servant', { ajuste: (parServant) => parServant * servantsManquants }, cat) : null,
    nacelleInstable ? ligneDeRegle('nacelle-instable', 'tir', undefined, cat) : null,
  ].filter((l) => l !== null);
}

/** La peine du Test d'attaque que porte la manœuvre déclarée de `weapon`, à l'échelle du cœur. AA 85 l.28 ; CRB 024 l.67-75 */
function ligneDeLaManoeuvre({ manoeuvre }: Weapon, cat: Catalogue): LigneDeModificateur | null {
  if (!manoeuvre?.difficulty) return null;
  const coeur = coeurDeLaPartie(cat);
  const mod = modificateurDeDifficulte(manoeuvre.difficulty, coeur);
  const ligne = { label: manoeuvre.label, famille: 'circonstance' as const, ref: { category: 'maneuvers' as const, id: manoeuvre.id } };
  return POLITIQUES_DU_COEUR[coeur].echelle === 'dr' ? { ...ligne, dr: mod } : { ...ligne, value: mod };
}

/**
 * Modificateurs étiquetés d'un Test d'attaque (source UNIQUE : le moteur les somme pour le jet,
 * l'UI les affiche), rangés par colonne : la valeur et le DR. Les valeurs des règles chiffrées se lisent dans leur
 * fiche (`ligneDeRegle`), de valeur ou de DR selon la rangée en vigueur : Avantage (LDB 14 l.213), portée
 * (LDB 14 l.54-84 ; CRB 036 l.158), Viser (LDB 14 l.61 ; CRB 036 l.160), Précise (LDB 62 l.290), Localisation visée
 * (LDB 14 l.73 ; CRB 036 l.179), Cible vulnérable (LDB 14 l.64).
 */
export function attackModifiers(
  attacker: Combatant,
  target: Combatant | null,
  weapon: Weapon,
  opts: AttackModOpts,
  cat: Catalogue = catalogueDuProcessus(),
): ModificateursDuTest {
  if (seLargue(weapon, cat)) target = null; // DPG 27 l.115
  const out: ModificateursDuTest = { mods: [], modsDR: [], sources: [] };
  verser(out, advantageModLine(attacker, cat, avantageCompteAuTest(attacker, { attaque: opts.kind }, cat) + (opts.aVenir && target ? avantageDeLAssaut(attacker, target, opts.kind, cat) : 0)));
  const teste = attackTestOf(attacker, weapon, opts.kind, { cat });
  const etat: EtatTestCtx = { skill: teste.skill, characteristic: weapon.resolveChar ?? (opts.kind === 'distance' ? 'capacite-de-tir' : 'capacite-de-combat'), attaque: opts.kind, ...(target ? { autrePartie: target.id, vsGroups: groupesDe(target, cat) } : {}) };
  out.mods.push(...conditionModLines(attacker, etat, cat));
  verser(out, ...drDesEffets(attacker, etat, cat), ...drDesEtats(attacker, etat, cat), ...drPassifs(attacker, etat, cat), ...desavantageDesEtats(attacker, etat, cat), ...sourcesDAvantage(attacker, { ...teste, attaque: opts.kind }, SANS_ETAT_DE_PARTIE, cat));
  if (attacker.nextActionPenalty) out.mods.push({ label: 'Maladresse (Round précédent)', value: attacker.nextActionPenalty, famille: 'jet', ref: RULE_REF['maladresse-tableau-des-oups'] });
  // Amputation (LDB 18 l.249/261) : pénalité CONTEXTUELLE à l'arme — s'applique ssi l'arme implique la main blessée.
  out.modsDR.push(...drDePrise(attacker, weapon));
  if (target && opts.kind === 'melee') out.sources.push(...cibleSansVue(target));
  const amp = amputationCombatPenalty(attacker, weapon, cat);
  if (amp) out.mods.push({ label: 'Amputation', value: amp, famille: 'jet', ref: RULE_REF.amputation });
  // LDB 21 l.21, l.27, l.41 : `psychDRAdjust`.
  if (opts.kind === 'distance') {
    // Portée RÉSOLUE à l'usage (jet `{bf}` → BF×N ; mètres fixes inchangés) + modificateur de la munition tirée.
    const rangeM = opts.distanceTiles == null ? null : porteeDeTir(opts.resolveTrapping, attacker, weapon, cat);
    const band = opts.distanceTiles != null && rangeM != null ? bandeDuCoup(opts.distanceTiles, rangeM, opts.metresPerTile, attacker, target, cat, reglesIgnorees(attacker, weapon, cat)) : null;
    const sansPorteeAuContact = !!target && isEngagedWith(attacker, target, cat) && qualiteACapacite(weapon, 'sansModificateurDePorteeAuContact', cat) !== undefined; // CRB 086 l.254
    if (band && !sansPorteeAuContact) {
      const sansPenalite = qualiteACapacite(weapon, 'sansPenaliteDePortee', cat) !== undefined; // LSS 32 l.43
      const l = ligneDeRegle('portee-d-une-arme', band, { ajuste: (mod) => (sansPenalite ? Math.max(0, mod) : sniperRangeAdjust(attacker, band, mod, cat)) }, cat); // LDB 10 ; CRB 021 l.604
      if (l && montantDe(l)) verser(out, l);
    }
    if (viseLaCible(attacker, target)) verser(out, ligneDeRegle('viser', 'viser', undefined, cat));
    const pointage = attacker.pointage?.arme === weapon.uid ? qualiteACapacite(weapon, 'pointage', cat) : undefined;
    if (pointage && attacker.pointage) out.mods.push({ label: pointage.qualite.def.key, value: attacker.pointage.mod, famille: 'jet', ref: pointage.qualite.ref });
    // Salve (Aux Armes p.126) : la pénalité par tir SUPPLÉMENTAIRE du Round est celle de la qualité.
    const salve = qualiteACapacite(weapon, 'salvo', cat)?.qualite;
    const suivants = (salve?.caps?.salvo?.parTirSuivant ?? 0) * (attacker.shotsThisTurn ?? 0);
    if (salve && suivants) out.mods.push({ label: `${salve.def.key} (tir suivant)`, value: suivants, famille: 'jet', ref: salve.ref });
    // Une Nuée ignore la Taille (LDB 85 l.253) ; son bonus au tir est une op de son trait.
    const ignorees = reglesIgnorees(attacker, weapon, cat);
    if (target) verser(out, ...incomingAttackLines(target, 'distance', { attaquant: attacker, deja: opts.env, sansCouvert: ignorees.has('cible-sous-couverture') }, cat));
    if (target && !target.swarm && !ignorees.has('taille-cible-au-tir')) verser(out, ligneDeTailleAuTir(attacker, target, cat)); // Tireur d'élite (LDB 10)
  } else if (target) {
    if (attacker.elanDeCharge) verser(out, ligneDeRegle('charge-en-avantage-de-groupe', 'premier-test-de-corps-a-corps', undefined, cat)); // AA 84 l.89
    verser(out, ...incomingAttackLines(target, 'melee', { attaquant: attacker, flankRear: opts.flankRear, deja: opts.env }, cat));
    // Option « Longueur d'Arme » (LDB 62 l.170).
    verser(out, weaponReachPenalty(weapon, target.weapons?.find((w) => w.type === 'melee'), cat));
    const immobile = opts.oppose ? undefined : defenseurImmobile(target, cat);
    if (immobile) out.modsDR.push({ label: t('ecran.jet.defenseurImmobile', { dr: avecSigne(immobile.dr) }), dr: -immobile.dr, famille: 'circonstance', ref: { category: 'tablesDeCoque', id: immobile.table } }); // DPG 28 l.23
  }
  // Le plus petit, mêlée ET tir (LDB 85 l.366), sauf le tir sur une coque dont la Taille est déclarée (EW 19 l.118).
  // Une Nuée ignore TOUTES les règles de Taille (l.253).
  if (target && !attacker.swarm && !target.swarm && !(opts.kind === 'distance' && target.size && isVehicle(target)) && sizeGap(attacker.size, target.size, cat) < 0) verser(out, ligneDeRegle('taille-modificateurs-en-combat', 'plus-petit', undefined, cat));
  out.mods.push(...lignesDAttaqueDeLObjet(weapon, { attaquant: attacker, cible: target }, cat));
  if (getTestPolicy(cat).inversion === 'avantage') verser(out, ...inversionsDeLArme(weapon, 'attaque', { attaquant: attacker, cible: target }, cat));
  verser(out, ...lignesDuService(weapon, cat));
  const visee = opts.emplacement?.id ?? localisationDuCoup(attacker, weapon, opts.location);
  // SWC 05 l.49-51 ; EDOC 047 l.5 ; AA 77 l.5
  if (visee || (opts.kind === 'melee' && target && isVehicle(target) && seDeplace(target) && !defenseurImmobile(target, cat))) verser(out, ligneDeLocalisationVisee(attacker, target, weapon, visee, opts.solde, cat));
  verser(out, ligneDArmeHorsDeSaTaille(attacker, weapon, cat));
  verser(out, ligneDeLaManoeuvre(weapon, cat));
  // Main secondaire (LDB 14 l.78 ; CRB 036 l.170) ; Ambidextre la réduit via le registre combatFeatures.
  if (weapon.hand === 'secondaire') verser(out, penaliteDeMainSecondaire(attacker, cat, opts.kind));
  // AA 55 l.15 : la retenue du gantelet compte au DR quand sa rangée en vigueur est de DR.
  if (!weapon.resolveChar) out.modsDR.push(...activeCharTestDRParts(attacker, opts.kind === 'distance' ? 'capacite-de-tir' : 'capacite-de-combat', { weaponHand: weapon.hand, deuxMains: weapon.hands === 2 }, cat));
  const tested = combatSkillPick(attacker, opts.kind, weapon, { cat }); // LDB 62 l.178
  out.mods.push(...lignesDuCiel(attacker.ciel, { ck: opts.kind === 'distance' ? 'capacite-de-tir' : 'capacite-de-combat', skill: tested.skill }, cat)); // EDOC 052 l.35 ; MDG 63 l.26
  // DR du maniement hors de la Spé du Groupe. CRB 086 l.114 ; CRB 086 l.118
  const groupe = groupeDeLArme(weapon, cat);
  if (tested.consequence?.dr && groupe) out.modsDR.push({ label: libelleDe('weaponGroups', groupe, cat), dr: tested.consequence.dr, famille: 'jet', ref: { category: 'weaponGroups', id: groupe } });
  // Modificateurs WEAPON-CONTEXTUELS dérivés de la SCÈNE (couvert / obscurité / météo au TIR /
  // mouvement / tir-mêlée), calculés côté state (combat/) et injectés ici — la table de
  // Difficultés de Combat n'est pas exhaustive.
  if (opts.env) verser(out, ...opts.env);
  if (opts.kind === 'melee' && target && effetActif(target, EFFET_BATTU)) verser(out, { label: t('ecran.jet.battue'), famille: 'circonstance', ref: RULE_REF.battement, sens: 'avantage', cause: 'talents/battement' }); // CRB 021 l.63
  return out;
}

/** La ligne de Taille de la cible d'un tir : celle de sa catégorie quand la fiche en vigueur la chiffre, sinon celle de
 *  sa Taille Monstrueuse ou comparée à celle du tireur. LDB 14 l.116-129 ; CRB 036 l.157 ; CRB 115 l.206-216 */
function ligneDeTailleAuTir(attacker: Combatant, target: Combatant, cat: Catalogue): LigneDeModificateur | null {
  const taille = effectiveSize(target.size);
  const absolue = ligneDeRegle('taille-cible-au-tir', taille, undefined, cat);
  if (absolue) return montantDe(absolue) ? absolue : null;
  if (taille === 'monstrueuse') return ligneDeRegle('taille-cible-au-tir', 'monstrueux', undefined, cat);
  const ecart = sizeGap(target.size, attacker.size, cat);
  return ecart > 0 ? ligneDeRegle('taille-cible-au-tir', 'plus-grand', undefined, cat)
    : ecart < 0 ? ligneDeRegle('taille-cible-au-tir', 'plus-petit', undefined, cat) : null;
}

/** Surnombre en mêlée (LDB 14 l.56/63/108) : `attackers` inclut l'attaquant courant. Renvoyé en `ModLine`
 *  pour injection via `env`. */
export function outnumberMod(attackers: number, cat: Catalogue = catalogueDuProcessus()): LigneDeModificateur | null {
  return ligneParSeuil('superiorite-numerique', attackers, cat);
}

/** « Tirer dans le tas » (LDB 14 l.104) : `group` inclut la cible elle-même. */
export function crowdMod(group: number, cat: Catalogue = catalogueDuProcessus()): LigneDeModificateur | null {
  return ligneParSeuil('tirer-dans-le-tas', group, cat);
}

/** Les deux armes à une main que tient `c`, celle de la main principale et celle de la main secondaire, chacune maniable
 *  de la main secondaire ; `undefined` sans paire. LDB 14 l.136 ; CRB 036 l.209 */
export function paireTenue(c: Combatant, cat: Catalogue = catalogueDuProcessus()): { principale: Weapon; secondaire: Weapon } | undefined {
  const principale = c.weapons.find((w) => w.hand === 'main');
  const secondaire = c.weapons.find((w) => w.hand === 'secondaire');
  const maniable = (w: Weapon): boolean => {
    const objet = objetSourceDeLArme(c, w);
    return objet ? isOffHandEligible(objet, cat) : w.type === 'melee' ? (w.hands ?? 1) === 1 : qCanFireWhileEngaged(w, cat);
  };
  return principale && secondaire && maniable(principale) && maniable(secondaire) ? { principale, secondaire } : undefined;
}

/** L'arme de la main principale de `c`, une arme de profil sans main à défaut. */
const armePrincipale = (c: Combatant): Weapon | undefined => c.weapons.find((w) => w.hand === 'main') ?? c.weapons.find((w) => w.hand === undefined);

/** La Caractéristique d'Initiative de `c` en combat contre les adversaires qu'il a dans `tous` : sa base, ses Traits, l'ajout
 *  de son arme principale et ce que valent ces adversaires (`initiativeContre`).
 *  LDB 13 l.29 ; CRB 033 l.29 ; ADE II 21 l.222 ; SHP 06 l.23 */
export function initiativeEnCombat(c: Combatant, tous: readonly Combatant[], cat: Catalogue = catalogueDuProcessus()): number {
  const contre = passiveMods(c, cat).reduce((n, { op }) => (op.op === 'initiativeContre'
    && tous.some((x) => effectivelyHostile(c, x) && groupMatch(op.groupe.id, groupesDe(x, cat), cat)) ? n + op.amount : n), 0);
  return caracDeProfil(c, 'initiative', cat) + ajoutALInitiativeEnCombat(armePrincipale(c), cat) + contre;
}

/** Le bonus d'Initiative de combat (`initiativeAdjust`) de l'arme principale (`armePrincipale`) de `c` ; nul quand `c` tient
 *  une paire (`paireTenue`). CRB 086 l.224 ; M3 de #6968 */
export function bonusDInitiativeDeLArme(c: Combatant, cat: Catalogue = catalogueDuProcessus()): number {
  const arme = armePrincipale(c);
  if (!arme || paireTenue(c, cat)) return 0;
  return initiativeAdjust(arme, cat);
}

/** L'arme `arme` de `c` porte-t-elle la Parade : capacité `parade` de ses qualités, ou forme que nomme une capacité
 *  `paradeADeuxArmes` de `c` quand l'arme est de sa paire tenue (`paireTenue`) ou compte pour deux (`compteDouble`). CRB 086 l.246 ; CRB 021 l.232 ;
 *  DPG 34 l.45 */
export function porteLaParade(c: Combatant, arme: Weapon, cat: Catalogue = catalogueDuProcessus()): boolean {
  if (resolveQualities(arme, cat).some((r) => r.caps?.parade)) return true;
  const forme = objetSourceDeLArme(c, arme)?.shape?.id;
  if (!forme || !formesParantesADeuxArmes(c, cat).includes(forme)) return false;
  if (resolveQualities(arme, cat).some((r) => r.caps?.compteDouble)) return true;
  const paire = paireTenue(c, cat);
  return !!paire && (paire.principale.uid === arme.uid || paire.secondaire.uid === arme.uid);
}

/** Pénalité de main secondaire d'une Parade, que lèvent une arme qui porte la Parade (`porteLaParade`) et la Spé possédée
 *  retenue (`combatSkillPick`) quand son Groupe est `opposeSansMainSecondaire`. LDB 62 l.149 ; LDB 14 l.78 ; CRB 086 l.246 */
function parryPenalty(defender: Combatant, weapon: Weapon | undefined, cat: Catalogue): LigneDeModificateur | null {
  if (!weapon || weapon.hand !== 'secondaire') return null;
  if (porteLaParade(defender, weapon, cat)) return null;
  if (opposeSansMainSecondaire(combatSkillPick(defender, 'melee', weapon, { ...EN_OPPOSITION, cat }).skill?.spec, cat)) return null;
  return penaliteDeParadeSecondaire(defender, cat);
}

/** La pénalité de l'arme `w` que `c` manie hors de sa Taille, sauf pour une arme naturelle ou sans Taille
 *  (`Weapon.natural`, `Weapon.sizeless`) et quand une pièce portée hors de sa Taille la lui retire déjà à tous les Tests
 *  (`porteHorsDeSaTaille`). ADE II 12 l.7, l.108 */
function ligneDArmeHorsDeSaTaille(c: Combatant, w: Weapon, cat: Catalogue): LigneDeModificateur | null {
  if (w.natural || w.sizeless || possessionASaTaille(w.sizeFor, c.size) || porteHorsDeSaTaille(c, cat)) return null;
  return ligneDeRegle('possession-pas-a-sa-taille', 'possession-pas-a-sa-taille', undefined, cat);
}

/** Modificateurs étiquetés d'un Test de défense, rangés par colonne, les lignes de contexte du mode (`defenseEnv`)
 *  comprises ; la table des modificateurs d'attaque n'y entre pas. LDB 14 l.79, l.82, l.182. LDB 62 l.149 ;
 *  CRB 024 l.31 ; CRB 036 l.151 */
export function defenseModifiers(
  defender: Combatant,
  mode: DefenseMode,
  defenseEnv: LignesDeDefense | undefined = undefined,
  weapon: Weapon | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
  sub: SubstitutionJetee | undefined = undefined,
  vsWeapon: Weapon | undefined = undefined, // DPG 34 l.143
): ModificateursDuTest {
  const out: ModificateursDuTest = { mods: [], modsDR: [...(sub?.modsDR ?? [])], sources: [] };
  verser(out, advantageModLine(defender, cat, avantageCompteAuTest(defender, sub ? { skill: sub.competence.id } : mode === 'parade' ? { attaque: 'melee' } : {}, cat)));
  const etat: EtatTestCtx = {
    ...(sub
      ? sub.competence.id === undefined ? { characteristic: sub.competence.characteristic } : { skill: sub.competence, characteristic: effectiveSkillCharKey(defender, sujetEmploye(defender, { skill: sub.competence }, cat), undefined, cat) }
      : { skill: mode === 'parade' ? { id: weaponSkillId('melee'), spec: testDeDefenseArmee(defender, mode, weapon, cat).skill?.spec } : mode === 'esquive' ? { id: 'esquive' } : undefined, characteristic: defenseTestChar(mode) ?? undefined }),
    ...(vsWeapon?.type === 'melee' ? { contexte: 'oppositionDeMelee' as const } : {}), autrePartie: defenseEnv?.autrePartie,
  };
  out.mods.push(...conditionModLines(defender, etat, cat));
  verser(out, ...drDesEffets(defender, etat, cat));
  if (mode === 'parade') verser(out, ...drDesEtats(defender, etat, cat), ...drPassifs(defender, etat, cat), ...desavantageDesEtats(defender, etat, cat));
  if (mode !== 'substituee') verser(out, ...sourcesDAvantage(defender, testDeDefenseArmee(defender, mode, weapon, cat), SANS_ETAT_DE_PARTIE, cat));
  if (defender.defensiveStance) verser(out, ligneDeRegle('sur-la-defensive', 'sur-la-defensive', undefined, cat));
  if (mode !== 'substituee') verser(out, ...(defenseEnv?.[mode] ?? []));
  if (mode === 'parade') {
    verser(out, parryPenalty(defender, weapon, cat));
    const parante = weapon ?? defaultParryWeapon(defender, cat);
    verser(out, ligneDArmeHorsDeSaTaille(defender, parante, cat));
    // LDB 18 l.249 l.261
    const amp = weapon ? amputationCombatPenalty(defender, weapon, cat) : 0;
    if (amp) out.mods.push({ label: 'Amputation', value: amp, famille: 'jet', ref: RULE_REF.amputation });
    // AA 55 l.15
    out.modsDR.push(...drDePrise(defender, parante));
    if (!parante.resolveChar) out.modsDR.push(...activeCharTestDRParts(defender, 'capacite-de-combat', { weaponHand: parante.hand, deuxMains: parante.hands === 2 }, cat));
  }
  if (mode !== 'substituee' && defender.dualStrikeDefensePenalty) out.mods.push({ label: 'Maniement deux armes', value: defender.dualStrikeDefensePenalty, famille: 'jet', ref: RULE_REF['combat-deux-armes'] }); // LDB 10 l.769
  out.mods.push(...lignesDuCiel(defender.ciel, { ck: defenseTestChar(mode), skill: defenseTestSkill(mode) }, cat)); // EDOC 052 l.35 ; MDG 63 l.26
  return out;
}

/** Compétence RÉELLE d'un mode de défense (Parade = Corps à corps, Esquive = Esquive) — clé du canal de
 *  Précipitations (MDG 63 l.28-41). Une Compétence substituée n'en désigne aucune. */
function defenseTestSkill(mode: DefenseMode): RefDesignee | undefined {
  return mode === 'parade' ? { id: 'corps-a-corps' } : mode === 'esquive' ? { id: 'esquive' } : undefined;
}

/** Le jet est-il le Test d'attaque, ou un Test de défense de Corps à corps ? LDB 13 l.183 ; LDB 62 l.246. */
export function testDArmeOuDeCorpsACorps(b: Pick<RollBreakdown, 'mode'>): boolean {
  return !b.mode || b.mode === 'parade';
}

/** Caractéristique RÉELLE d'un mode de défense (Parade = Test de CC, Esquive = Agilité) — pour le canal météo
 *  « Tests physiques » (EDOC 052 l.35). Une Compétence substituée n'en désigne aucune : `null`. */
function defenseTestChar(mode: DefenseMode): CharKey | null {
  return mode === 'parade' ? 'capacite-de-combat' : mode === 'esquive' ? 'agilite' : null;
}

/** LA ligne d'AVANTAGE d'un porteur (`LDB 14 l.213`), ou `null`
 *  sans Avantage ou quand l'entrée effective de la règle ne chiffre aucun point (CRB 037 l.13) — SOURCE UNIQUE de sa mise en ligne, partagée par les Tests de combat « bruts »
 *  (`baseTestModLines`, ci-dessous) et par tout Test HORS arène que la règle dit « approprié »
 *  (Middenball NADJ 65 l.9 : « en utilisant les règles habituelles relatives à l'Avantage »).
 *  Réutiliser ; ne jamais recalculer la valeur au site. Famille : celle de la rangée (`LDB 14 l.48`). */
export function advantageModLine(c: Pick<Combatant, 'advantage'>, cat: Catalogue = catalogueDuProcessus(), comptes = 0): ModLine | null {
  const points = elanDe(c) + comptes;
  return points ? ligneDeValeur('avantage', 'par-point', { ajuste: (parPoint) => parPoint * points }, cat) : null;
}

/** L'Avantage que gagnera `c` à attaquer `cible` à la portée `attaque`, avant son jet (`incomingAdvantage`) ; en Avantage de
 *  groupe, aucun ne pèse sur le jet. LDB 14 l.202 ; LDB 16 l.125 ; AA 84 l.11 */
function avantageDeLAssaut(c: Combatant, cible: Combatant, attaque: Weapon['type'], cat: Catalogue): number {
  const gain = incomingAdvantage(cible, attaque, cat);
  return !gain || groupAdvantage(cat) ? 0 : elanApresGain(elanDe(c), gain, plafondDElan(c, cat), 'contenu', c, cat) - elanDe(c);
}

/** L'Avantage que `c` compte sans l'avoir gagné à un Test de la portée `attaque`, ou de la Compétence `skill`
 *  (`avantageCompte.attaque`). TT 11 l.358, l.438 */
export function avantageCompteAuTest(c: Combatant, { skill, attaque = skill === weaponSkillId('melee') ? 'melee' : skill === weaponSkillId('distance') ? 'distance' : undefined }: { skill?: string; attaque?: Exclude<PorteeDAssaut, 'all'> }, cat: Catalogue): number {
  return attaque ? passiveMods(c, cat).reduce((n, { op }) => n + (op.op === 'avantageCompte' && (op.attaque === 'all' || op.attaque === attaque) ? op.amount : 0), 0) : 0;
}

/** Les Compétences et les Caractéristiques que teste un Test de combat, celles des attaques et des défenses. LDB 14 l.44-48 */
const COMPETENCES_DE_COMBAT: readonly string[] = [weaponSkillId('melee'), weaponSkillId('distance'), 'esquive'];
const CARACTERISTIQUES_DE_COMBAT: readonly CharKey[] = ['capacite-de-combat', 'capacite-de-tir'];

/** La ligne d'Avantage de `c` au Test déclenché `test` quand c'est un Test de combat, vide sinon. LDB 14 l.213 */
export function elanDuTestDeCombat(c: Combatant, { skill, characteristic }: Pick<SujetDuJet, 'skill' | 'characteristic'>, cat: Catalogue): ModLine[] {
  const deCombat = skill ? COMPETENCES_DE_COMBAT.includes(skill.id) : characteristic !== undefined && CARACTERISTIQUES_DE_COMBAT.includes(characteristic);
  const elan = deCombat ? advantageModLine(c, cat, avantageCompteAuTest(c, { skill: skill?.id }, cat)) : null;
  return elan ? [elan] : [];
}

/** Modificateurs de BASE d'un Test de combat « brut » (hors Atouts d'arme et bonus de cible), en lignes
 *  NOMMÉES : Avantage ×10, pénalité d'États, ciel subi (`lignesDuCiel`).
 *  MÊME nomenclature que `attackModifiers`/`defenseModifiers` — une modale de Test opposé « brut »
 *  (Empoignade, Au Contact, Désengagement) affiche ainsi ses modificateurs au lieu d'un +N anonyme.
 *  `ck` = la Caractéristique RÉELLE du Test brut (Empoignade → Force, Désengagement/coup dans le dos →
 *  CC) : la météo n'arrive que si elle est physique (LISTE maison `physicalTestChars`). `ctx` = le Test
 *  tel que l'appelant le déclare : `ctx.skill`, la Compétence lancée (Au Contact, Désengagement :
 *  `weaponSkillId('melee')`), absente pour un Test de Caractéristique (Empoignade, `GRAPPLE_TEST_CTX`) —
 *  lue par les États (`conditionModLines`) ET par les Précipitations, comme `attackModifiers`/`defenseModifiers`. */
export function baseTestModLines(c: Combatant, ck: CharKey | undefined = undefined, ctx: EtatTestCtx = {}, cat: Catalogue = catalogueDuProcessus()): ModLine[] {
  return [...conditionModLines(c, ctx, cat), ...lignesDuRound(c, ck, ctx.skill, cat)];
}

/** Les lignes de `baseTestModLines` hors des États, qu'un canal de valeur qui les compte déjà (`RollLineCombat` `test`) ne
 *  porte pas : Avantage, météo, Précipitations. LDB 14 l.213 ; EDOC 052 l.35 ; MDG 63 l.26 */
export function lignesDuRound(c: Combatant, ck: CharKey | undefined, skill: RefDesignee | undefined, cat: Catalogue): ModLine[] {
  const elan = advantageModLine(c, cat, avantageCompteAuTest(c, { skill: skill?.id }, cat));
  return [...(elan ? [elan] : []), ...lignesDuCiel(c.ciel, { ck, skill }, cat)];
}

/** Somme des modificateurs de base d'un Test de combat « brut » — la VALEUR que roule le résolveur.
 *  SOURCE UNIQUE partagée avec `baseTestModLines` (l'affichage et le jet ne peuvent pas diverger).
 *  Réutiliser ; ne pas recalculer l'Avantage au site. */
export function baseTestMods(c: Combatant, ck: CharKey | undefined = undefined, ctx: EtatTestCtx = {}, cat: Catalogue = catalogueDuProcessus()): number {
  return baseTestModLines(c, ck, ctx, cat).reduce((s, l) => s + l.value, 0);
}

/** Cible sans défense possible face à une attaque. LDB 16 l.113 ; CRB 036 l.183 */
export const isHelplessTarget = (c: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean => tenuSansDefense(c, cat);

/** L'attaque contre une cible sans défense prend-elle le résultat choisi : règle `cible-sans-defense`, entrée effective de
 *  `cat`. LDB 16 l.113 ; CRB 036 l.183 */
export const auResultatChoisi = (cat: Catalogue): boolean => entreeDe('regles', 'cible-sans-defense', cat)?.resultatChoisi === true;

type RangeeDeRegleData = NonNullable<EntreeDuDataset<'regles'>['rangees']>[number];

/** Bande de portée applicable : la première rangée en vigueur de `portee-d-une-arme` (`LDB 62 l.194-204`,
 *  `LDB 14 l.50-86` ; `CRB 086 l.126`) dont le plafond, en mètres ou en facteur de la Portée `rangeM`, contient la
 *  distance ; `undefined` au-delà. Une arme qui ignore la règle (`ignorees`, `reglesIgnorees`) n'a que sa Portée : la
 *  rangée au plafond d'une Portée, jusqu'à elle. LDB 62 l.101 ; CRB 086 l.198
 *  `cible` en vol pour un `tireur` au sol (`Combatant.altitude`) : la rangée suivante, aucune après la dernière. LDB 85 l.437
 *  `metresPerTile` = échelle de la Scène (`sceneMetresPerTile`), LDB 15 l.12. */
export function rangeBandAt(
  distanceTiles: number, rangeM: number, metresPerTile: number, tireur: Pick<Combatant, 'altitude'>, cible: Pick<Combatant, 'altitude'> | null | undefined, cat: Catalogue, ignorees: ReturnType<typeof reglesIgnorees> | undefined,
): RangeeDeRegleData | undefined {
  const m = distanceTiles * metresPerTile;
  const rangees = rangeesDeRegle('portee-d-une-arme', cat);
  const cran = (cible?.altitude ?? 0) > 0 && (tireur.altitude ?? 0) <= 0 ? 1 : 0;
  if (ignorees?.has('portee-d-une-arme')) return !cran && m <= rangeM ? rangees.find((b) => b.plafond === 1) : undefined;
  const rang = rangees.findIndex((b) => m <= (b.plafondMetres ?? rangeM * b.plafond!));
  return rang < 0 ? undefined : rangees[rang + cran];
}

/** id STABLE de la bande de portée courante (≠ libellé) ; null si hors de portée. */
export function rangeBandId(
  distanceTiles: number, rangeM: number, metresPerTile: number, tireur: Pick<Combatant, 'altitude'>, cible: Pick<Combatant, 'altitude'> | null | undefined,
  cat: Catalogue = catalogueDuProcessus(), ignorees: ReturnType<typeof reglesIgnorees> | undefined = undefined,
): RangeBandId | null {
  return (rangeBandAt(distanceTiles, rangeM, metresPerTile, tireur, cible, cat, ignorees)?.id as RangeBandId | undefined) ?? null;
}

/** La bande dont un tir prend ses modificateurs et ses Dégâts : celle de sa distance, à bout portant contre une cible sans
 *  défense, hors du résultat choisi (`auResultatChoisi`) ; null si hors de portée. LDB 16 l.113 ; CRB 036 l.183 */
export function bandeDuCoup(
  distanceTiles: number, rangeM: number, metresPerTile: number, tireur: Pick<Combatant, 'altitude'>, cible: Combatant | null, cat: Catalogue, ignorees: ReturnType<typeof reglesIgnorees>,
): RangeBandId | null {
  const bande = rangeBandId(distanceTiles, rangeM, metresPerTile, tireur, cible, cat, ignorees);
  return bande && cible && isHelplessTarget(cible, cat) && !auResultatChoisi(cat) ? 'bout-portant' : bande;
}
