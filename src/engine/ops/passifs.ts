/** Lecture des ops passives portées par un combattant : bonus de DR, terrain, attaques et Tests subis. */

import { cibleEnVue } from '../../data/schemas/catalogue/libelles';
import { type Catalogue, collectionDuCatalogue, entreeDe } from '../../data/schemas/catalogue/catalogue';
import { getTestPolicy } from '../testPolicy';
import {
  type ActiveEffect,
  type CharKey,
  type Combatant,
  type ContexteDeTest,
  type Difficulty,
  type EffectSource,
  type GravureDeRune,
  type LigneDeDR,
  type LigneDeModificateur,
  type ModLine,
  type Weapon,
  effectRef,
} from '../types';
import { opsDuPorteur, passifsAvecLesTraits, passifsDesEffets, passiveMods, passivePartLine, sousLesPools, traumaPassiveMods } from '../trauma';
import { passifsDesJaugesDuPersonnage } from '../jauges';
import { effetsAgissants, memeSource, passifsSousCondition, traitsAgissants } from '../suspension';
import { t } from '../../i18n';
import type { GameOp, OpPassive } from '../../data/schemas/grammaire/mecanique/typesDesOps';
import { traitPassiveMods } from '../traits/dispatch';
import { estLieAUnDomaine, sertLeDomaine } from '../items/gabarit';
import { estMagique, passifsDeLaFiche } from '../qualities/dispatch';
import { sertAuPorteur } from '../items/port';
import { refKey } from '../careerSlots';
import { DIFFICULTY_LADDER, type JetDeTest, contexteTenu } from '../tests';
import { type RefDesignee, refCouvre } from '../../data/schemas/grammaire/ref';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { trouveDans } from '../milieux';
import { valeurSansTirage } from '../formule';
import type { EnvironnementDeScene } from '../../data/schemas/grammaire/valeurs/enums';
import { type EtatTestCtx } from '../porteeDUnTest';
import { hasCondition } from '../conditions';
import { tuSi, type CodexTarget } from '../ruleRefs';
import { etatsSansEffetSurLAttaque } from '../combatFeatures/dispatch';
import { campOf } from '../relations';
import type { ConditionDuTest } from '../../data/schemas/grammaire/mecanique/tests';
import type { SujetDuJet } from '../../data/schemas/grammaire/mecanique/valeursDOp';
import type { OpsCtx } from './contexte';
import { isPrayerFamily } from '../combatFeatures/types';
import { qualityInstance } from '../../data/schemas/catalogue/objets';
import { attackHasKeyword, bonusContreLesDegats, type SourceDeDegats } from '../mitigation';
import { consumeActiveFlag, hasActiveFlag } from '../activeFlags';
import { type Applique, entreeDeFait } from '../faits';
import { dataLabel } from '../../data/schemas/dataLabel';
import type { Duration } from '../duration';

/** Un bonus de DR que le porteur n'ajoute qu'à une réussite entre-t-il dans la cible de chaque dé, avant le verdict ? Oui au
 *  cœur dont le DR juge la réussite, où tout DR compte avant elle. Unique aiguillage des deux (`drDuPorteur`,
 *  `castTestTalentDR`). LDB 10 l.19 ; CRB 024 l.58-63 */
export const drDesEffetsDansLaCible = (cat: Catalogue): boolean => getTestPolicy(cat).verdict === 'dr';

/** Les ops passives de `c` que lisent les DR par Compétence et par Caractéristique, hors Traits de `c.traits`, auras et
 *  objets possédés : ses séquelles, ses jauges, ses effets actifs et ce qu'un `tantQue` tenu lui sert, et au cœur dont le DR juge la réussite ses autres passifs (`passiveMods` : maladies,
 *  mutations, Talents, Traits reçus). LDB 18 l.61, l.72 ; CRB 039 l.153-197 */
function passifsADR(c: Combatant, cat: Catalogue): PassiveMod[] {
  if (!drDesEffetsDansLaCible(cat)) return [...traumaPassiveMods(c, cat), ...passifsDesJaugesDuPersonnage(c, cat), ...passifsDesEffets(c), ...passifsSousCondition(c)];
  return passiveMods(c, cat).filter((m) => !c.passifsProjetes?.includes(m) && (m.duration || m.src?.category !== 'trappings') && !(m.src?.category === 'traits' && c.traits?.some((t) => t.id === m.src?.id)));
}

/** Les DR que `drDe` lit sur les ops de `c`, chacun au nom de ce qui l'octroie : ses Traits propres, ses autres passifs
 *  (`passifsADR`), ceux que lui projettent les auras et les rôles à bord (`passifsProjetes`). */
function drDesOps(c: Combatant, drDe: (op: GameOp) => number, cat: Catalogue): LigneDeDR[] {
  return drDesPassifs([
    ...traitPassiveMods(traitsAgissants(c), cat), ...passifsADR(c, cat),
    ...(c.passifsProjetes ?? []).map((m): PassiveMod => (m.src ? m : { ...m, label: t('cond.natureAura') })),
  ], drDe, cat);
}

/** Les DR que `drDe` lit sur `passifs`, une ligne chacun, au nom de ce qui l'octroie. */
const drDesPassifs = (passifs: readonly PassiveMod[], drDe: (op: GameOp) => number, cat: Catalogue): LigneDeDR[] =>
  passifs.flatMap((m) => {
    const dr = drDe(m.op);
    if (!dr) return [];
    const { label, ref } = passivePartLine(m, dr, cat);
    return [{ label, dr, famille: 'jet' as const, ref }];
  });

/** Les DR que `vise` retient parmi ceux que donnent les effets actifs de `c` (`ActiveEffect.drBonus`), au nom de chacun. */
const drDesEffetsActifs = (c: Combatant, vise: (b: NonNullable<ActiveEffect['drBonus']>[number]) => boolean): LigneDeDR[] =>
  effetsAgissants(c).flatMap((e) => (e.drBonus ?? []).filter((b) => b.bonus && vise(b)).map((b) => ({ label: e.label, dr: b.bonus, famille: 'jet' as const, ref: cibleEnVue(effectRef(e)) })));

/** Les passifs des objets que possède `c`, une fois par fiche et par Spécialisation : un objet ne
 *  vaut que s'il lui sert (`sertAuPorteur`), et le bonus de Compétence d'un objet lié à un Domaine (`estLieAUnDomaine`) que
 *  pour ceux qu'il sert (`sertLeDomaine`), `domaine` compris. VDM 72 l.5-7 ; CRB 099 l.9-11 ; HEPG 41 l.31 */
function passifsDesObjets(c: Combatant, domaine: string | undefined, cat: Catalogue): PassiveMod[] {
  const comptes = new Set<string>();
  return (c.items ?? []).flatMap((it) => {
    const horsDomaine = estLieAUnDomaine(it, cat) && (it.spec === undefined || !sertLeDomaine(it.spec, domaine, cat));
    const passifs = passifsDeLaFiche(it).filter((op) => op.op !== 'skillDRBonus' || !horsDomaine);
    if (!passifs.length || !sertAuPorteur(c, it, cat)) return [];
    const cle = it.trappingId === undefined ? undefined : refKey(it.trappingId, it.spec);
    if (cle !== undefined && comptes.has(cle)) return [];
    if (cle !== undefined) comptes.add(cle);
    return passifs.map((op): PassiveMod => ({ op, label: it.label, ...(it.trappingId ? { src: tuSi(it.nomTu !== undefined, { category: 'trappings', id: it.trappingId }) } : {}) }));
  });
}

/** Ce qui borne un `skillDRBonus` : le Domaine du sort, les milieux et le contexte du Test, et l'issue qu'il exige.
 *  MDG 41 l.81, l.85 ; LDB 47 l.364 */
interface ContexteDuBonusDeDR extends Pick<JetDeTest, 'contexte' | 'psych' | 'chaosMagic'> { domaine?: string; milieux?: () => readonly string[]; surReussite?: boolean }

/** Les DR à la Compétence `skill` (Spécialisation comprise) que porte `c`, une ligne par passif ou effet, au nom de son
 *  octroyeur et liée à sa fiche : op `skillDRBonus` de ses Traits, passifs et passifs projetés (`drDesOps`), de ses objets
 *  (`passifsDesObjets`) ou d'un effet actif (`drDesEffetsActifs`). Le `contexte` du Test borne chaque bonus : son Domaine à
 *  celui du Sort, ses milieux à ceux où se fait le Test (`trouveDans`), son contexte à celui du Test (`contexteTenu`), et ce qu'il lit, les bonus d'un Test réussi
 *  (`surReussite`) ou de toute issue. Distincts de `skillMod` (valeur du Test). LDB 10 l.19 ; LDB 85 l.29 ; MDG 41 l.81 ;
 *  MDG 76 l.41 ; LDB 18 l.61, l.72 ; DSLF 125 l.16 ; CRB 046 l.17 */
export function skillDRBonusLines(c: Combatant, skill: RefDesignee, contexte: ContexteDuBonusDeDR = {}, cat: Catalogue = catalogueDuProcessus()): LigneDeDR[] {
  const { domaine, chaosMagic, milieux = () => [], surReussite = false } = contexte;
  const matches = (s: RefDesignee | undefined, d?: string, m?: readonly string[], r?: true, q?: ContexteDeTest, chaos?: true): boolean => s != null && refCouvre(s, skill)
    && !!r === surReussite && (q === undefined || contexteTenu(q, contexte, cat)) && (d === undefined || d === domaine) && (!chaos || !!chaosMagic) && (m === undefined || trouveDans(milieux(), m, cat));
  const drDe = (op: GameOp): number => (op.op === 'skillDRBonus' && 'skill' in op && matches(op.skill, op.domain?.id, op.milieux, op.surReussite, op.contexte, op.chaosMagic) ? valeurSansTirage(op.bonus, c, cat) : 0);
  return [
    ...drDesOps(c, drDe, cat),
    ...drDesPassifs(passifsDesObjets(c, domaine ?? skill.spec, cat), drDe, cat),
    ...drDesEffetsActifs(c, (b) => 'skill' in b && matches(b.skill, b.domaine, b.milieux, b.surReussite, b.contexte, b.chaosMagic)),
  ];
}

/** Ops `offTerrainMod` des passifs du combattant (`opsDuPorteur`), effets actifs compris. MDG 82 l.17 ; MSRC 52 l.9 ;
 *  LDB 42 l.33. PUR. */
function offTerrainOps(c: Combatant, cat: Catalogue): Extract<GameOp, { op: 'offTerrainMod' }>[] {
  return opsDuPorteur(c, 'offTerrainMod', cat);
}

/** Le diviseur du dé que lance l'effet du Trait `source` porté par `c` : le `parTranche` de son op passive
 *  `jetDeTraitDivise` qui nomme ce Trait, 1 sans elle. TT 10 l.167 */
export function diviseurDuJetDeTrait(c: Combatant, source: EffectSource | undefined, cat: Catalogue): number {
  if (source?.kind !== 'trait') return 1;
  for (const t of traitsAgissants(c)) {
    for (const op of entreeDe('traits', t.id, cat)?.passive ?? []) if (op.op === 'jetDeTraitDivise' && op.trait.id === source.id) return op.parTranche;
  }
  return 1;
}

/** Terrains d'ÉLECTION requis par les passifs `offTerrainMod` (`eau` pour Créature marine/Aquatique) —
 *  vide = aucune contrainte. Lu par le state (`placeCombatant`) pour poser le drapeau `offTerrain`. PUR. */
export function requiredTerrains(c: Combatant, cat: Catalogue = catalogueDuProcessus(), largeurM: (terrain: string) => number = () => Infinity): string[] {
  return [...new Set(offTerrainOps(c, cat).filter((o) => o.etendueMinM === undefined || largeurM(o.terrain.id) >= o.etendueMinM).map((o) => o.terrain.id))];
}

/** `c` est-il dans son élément sous la surface : son terrain d'élection (`requiredTerrains`) est celui d'une voie de plongée,
 *  et il y est ? MDG 82 l.17-19 ; DPG 30 l.115 */
export const estDansLEau = (c: Combatant, cat: Catalogue): boolean =>
  !c.offTerrain && requiredTerrains(c, cat).some((id) => collectionDuCatalogue('voiesDeDeplacement', cat).some((v) => v.terrain?.id === id));

/** Mouvement IMPOSÉ hors de son terrain (op `offTerrainMod.mSet` — Créature marine : « son M tombe à 1 »,
 *  MDG 82 l.17 ; Aquatique : « ne peut pas se déplacer sur la terre ferme », MSRC 52 l.9 → 0), actif seulement
 *  quand le drapeau POSITIONNEL `c.offTerrain` est posé. Plusieurs sources → la plus contraignante (min).
 *  `null` = pas de contrainte. Lu par `effectiveMovement`. PUR. */
export function offTerrainMoveCap(c: Combatant, cat: Catalogue = catalogueDuProcessus()): number | null {
  if (!c.offTerrain) return null;
  const sets = offTerrainOps(c, cat).filter((o) => o.mSet != null).map((o) => o.mSet!);
  return sets.length ? Math.min(...sets) : null;
}

/** Les malus de DR à TOUS les Tests hors de son terrain (op `offTerrainMod.testDR` — Créature marine :
 *  « tous les Tests qu'elle effectue subissent –2 DR », MDG 82 l.17), gatés par `c.offTerrain`, une ligne par op, au nom du
 *  Trait ou de l'effet qui la porte. PUR. */
export function offTerrainTestDRLines(c: Combatant, cat: Catalogue = catalogueDuProcessus()): LigneDeDR[] {
  if (!c.offTerrain) return [];
  return drDesPassifs(passifsAvecLesTraits(c, cat), (op) => (op.op === 'offTerrainMod' ? op.testDR ?? 0 : 0), cat).map((l) => ({ ...l, famille: 'circonstance' as const }));
}

/** Suffocation hors de son terrain (op `offTerrainMod.suffocates` — Créature marine : « doivent être
 *  immergées pour respirer correctement (…) sinon elles se mettent à suffoquer », MDG 82 l.19), gaté par
 *  `c.offTerrain`. Consommé par `suffocationTick` (`engine/suffocation.ts`) — SOURCE UNIQUE avec le
 *  drapeau d'effet `suffocates` (sorts) ; aucun `hasTrait` de créature nommée. PUR. */
export function offTerrainSuffocates(c: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean {
  if (!c.offTerrain) return false;
  return offTerrainOps(c, cat).some((o) => o.suffocates);
}

/** Les lignes de DR aux Tests d'une CARACTÉRISTIQUE (op `charDRBonus` — chanson « Camarades
 *  d'équipage » : +1 DR aux Tests de Sociabilité, MDG 41 l.89) : Traits, passifs (`passifsADR`), auras et effets actifs, hors
 *  `testBrut` (`drDesTestsBruts`) ; `surReussite` lit les bonus d'un Test réussi, sinon ceux de toute issue. */
export function charDRBonusOf(c: Combatant, char: CharKey | undefined, cat: Catalogue = catalogueDuProcessus(), surReussite = false): LigneDeDR[] {
  if (!char) return [];
  return [
    ...drDesOps(c, (op) => (op.op === 'charDRBonus' && !op.testBrut && op.characteristic === char && !!op.surReussite === surReussite ? valeurSansTirage(op.bonus, c, cat) : 0), cat),
    ...drDesEffetsActifs(c, (b) => 'characteristic' in b && !b.testBrut && b.characteristic === char && !!b.surReussite === surReussite),
  ];
}

/** Une op `incomingAttackMod` de `cible` donne-t-elle `effet` aux attaques de portée `mode` ? HEPG 42 l.69 */
export const assautFausse = (cible: Combatant, mode: Weapon['type'], effet: 'bouclierSansEffet' | 'localisationAuChoix', cat: Catalogue): boolean =>
  passiveMods(cible, cat).some(({ op }) => op.op === 'incomingAttackMod' && !!op[effet] && (op.mode === mode || op.mode === 'all'));

/** Les lignes de l'op `incomingAttackMod` des États, des traits, des effets actifs et des auras (`passifsProjetes`) et des passifs projetés de `cible` que reçoit
 *  `opts.attaquant` pour une attaque de portée `mode`, rangées par unité, chacune au nom de son octroyeur. Une `rangee`
 *  déjà tenue par `opts.deja` ou par une ligne retenue ne compte pas ; `saufAttaquant` se lit sur `opts.attaquant`.
 *  États en pourcentage : LDB 16 l.13, l.29, l.37, l.137 ; en DR : CRB 036 l.153, l.159, l.163 ; en Avantage :
 *  CRB 042 l.13, l.61, l.109. Traits et effets : LDB 85 l.253, l.257 ; LRCC 23 l.409. Circonstance : LDB 14 l.48 ; LSS 38 l.76.
 *  Psychologie, la seule source de l'affliction (`vs`) : CRB 041 l.25. Les ops bornées à des environnements
 *  (`environments`) sont celles que rend `opts.milieu`, et lui seul (ADE II 21 l.502). */
export function incomingAttackLines(
  cible: Combatant, mode: 'melee' | 'distance',
  opts: { attaquant?: Combatant; flankRear?: boolean; deja?: readonly LigneDeModificateur[]; sansCouvert?: boolean; milieu?: EnvironnementDeScene } = {},
  cat: Catalogue = catalogueDuProcessus(),
): LigneDeModificateur[] {
  type Apport = Extract<GameOp, { op: 'incomingAttackMod' }>;
  // La rangée `couvert` est celle de la règle `cible-sous-couverture`, que l'attaquant peut ignorer (`sansCouvert`).
  // CRB 036 l.159 ; CRB 021 l.588
  const tenue = opts.deja?.find((l) => memeSource(l.ref, { category: 'regles', id: 'cible-sous-couverture' }));
  const couvert = tenue && ('dr' in tenue ? 10 * tenue.dr : 'value' in tenue ? tenue.value : undefined); // CRB 024 l.60
  const rangees = new Set<string>(opts.sansCouvert || (tenue && couvert === undefined) ? ['couvert'] : []);
  const retenu = (op: Apport): boolean => {
    if (!op.amount && op.unite !== 'avantage') return false;
    if (op.mode !== mode && op.mode !== 'all') return false;
    if (opts.milieu ? !op.environments?.includes(opts.milieu) : op.environments) return false;
    if (op.saufAttaquant && opts.attaquant && hasCondition(opts.attaquant, op.saufAttaquant.id, cat)) return false;
    if (!op.rangee) return true;
    if (rangees.has(op.rangee) || (couvert !== undefined && (op.unite || op.amount >= couvert))) return false;
    rangees.add(op.rangee);
    return true;
  };
  const ligne = (op: Apport, { label, ref }: Pick<LigneDeModificateur, 'label' | 'ref'>, src: CodexTarget | undefined, montant: number): LigneDeModificateur =>
    op.unite === 'dr' ? { label, famille: 'circonstance', ref, dr: montant }
      : op.unite === 'avantage' || op.unite === 'desavantage' ? { label, famille: 'circonstance', ref, sens: op.unite, cause: src ? `${src.category}/${src.id}` : label }
        : { label, famille: 'circonstance', ref, value: montant };
  const etats: LigneDeModificateur[] = [];
  const effets: LigneDeModificateur[] = [];
  const traits: LigneDeModificateur[] = [];
  let meilleur: ModLine | undefined;
  let flanc: ModLine | undefined;
  const sansEffet = etatsSansEffetSurLAttaque(cible, cat); // DPG 21 l.195
  for (const m of passiveMods(cible, cat)) {
    if (m.op.op !== 'incomingAttackMod' || m.src?.category === 'traits' || !retenu(m.op)) continue;
    if (m.op.amount > 0 && m.kind === 'etat' && m.src && sansEffet.has(m.src.id)) continue;
    if (m.op.vs === 'source' ? !opts.attaquant || m.sourceId !== opts.attaquant.id : m.op.vs && !adverseDuDehors(opts.attaquant, cible, m.src)) continue;
    const l = { ...passivePartLine(m, m.op.amount, cat), famille: 'circonstance' as const };
    if (m.kind !== 'etat') effets.push(ligne(m.op, l, m.src, m.op.amount - (m.op.rangee ? couvert ?? 0 : 0))); // DPG 34 l.419
    else if (m.op.unite === 'dr') etats.push(ligne(m.op, l, m.src, m.op.amount));
    else if (m.op.unite) { const sens = m.op.unite; if (!etats.some((x) => 'sens' in x && x.sens === sens)) etats.push(ligne(m.op, l, m.src, m.op.amount)); }
    else if (m.op.flankRear) { if (opts.flankRear && l.value > (flanc?.value ?? 0)) flanc = l; }
    else if (l.value > (meilleur?.value ?? 0)) meilleur = l;
  }
  for (const t of traitsAgissants(cible)) {
    const trait = entreeDe('traits', t.id, cat);
    const parUnite = new Map<Apport['unite'], Apport>();
    for (const op of trait?.passive ?? []) {
      if (op.op !== 'incomingAttackMod' || !retenu(op)) continue;
      const deja = parUnite.get(op.unite);
      parUnite.set(op.unite, deja ? { ...deja, amount: deja.amount + op.amount } : op);
    }
    for (const op of parUnite.values()) if (op.amount || op.unite === 'avantage' || op.unite === 'desavantage') {
      const ref = { category: 'traits', id: t.id };
      traits.push(ligne(op, { label: trait!.label, ref }, ref, op.amount));
    }
  }
  // Une aura ne compte qu'une fois par source, au montant le plus fort ; celle qui a un `kind` est déjà dans `passiveMods`. LDB 85 l.262 ; DPG 21 l.117
  const auras = new Map<string, LigneDeModificateur>();
  const force = (l: LigneDeModificateur | undefined): number => Math.abs((l && 'value' in l ? l.value : l && 'dr' in l ? l.dr : 0) ?? 0);
  for (const m of cible.passifsProjetes ?? []) {
    if (m.kind || m.op.op !== 'incomingAttackMod' || !retenu(m.op)) continue;
    const nom = passivePartLine(m, m.op.amount, cat);
    const cle = `${m.op.unite ?? ''} ${m.src ? `${m.src.category}/${m.src.id}` : nom.label}`;
    const l = ligne(m.op, nom, m.src, m.op.amount);
    if (!auras.has(cle) || force(l) > force(auras.get(cle))) auras.set(cle, l);
  }
  return [...[meilleur, flanc].filter((l): l is ModLine => !!l?.value), ...etats, ...traits, ...effets, ...auras.values()];
}

/** `attaquant`, du camp adverse de `cible`, ne reçoit rien lui-même de la source `src` ? LRCC 23 l.279 */
const adverseDuDehors = (attaquant: Combatant | undefined, cible: Combatant, src: CodexTarget | undefined): boolean =>
  !!attaquant && campOf(attaquant) !== campOf(cible) && !attaquant.passifsProjetes?.some((p) => memeSource(p.src, src));

/** La Condition `cond` d'un modificateur de Test, l'autre partie `cibleDuSort` figée en l'id de `cible`. VDM 51 l.310 */
export function figerLaCible(cond: ConditionDuTest, cible: Combatant | undefined): ConditionDuTest {
  switch (cond.kind) {
    case 'all': case 'any': return { ...cond, of: cond.of.map((x) => figerLaCible(x, cible)) };
    case 'not': return { ...cond, of: figerLaCible(cond.of, cible) };
    case 'interlocuteur':
      if (cond.cibleDuSort !== true) return cond;
      if (!cible) throw new Error('op `testMod` : `cibleDuSort` sans cible au contexte (`OpsCtx.victime`), que pose la passe du lanceur.');
      return { ...cond, cibleDuSort: cible.id };
    default: return cond;
  }
}

/** Ce que l'op passive `incomingTestMod` de `cible`, projetée sur elle comprise (`passifsProjetes`), impose à un Test au `sujet` opposé à elle, sous l'environnement `milieu`
 *  de la Scène : sur la cible du jet et sur son DR, chaque unité sous ses pools (`sousLesPools`). ADE II 21 l.496, l.499, l.502 ;
 *  LDB 46 l.122 ; LDB 47 l.210 */
export function incomingTestLines(
  cible: Combatant, sujet: SujetDuJet & Pick<EtatTestCtx, 'contexte' | 'psych'>, milieu: EnvironnementDeScene | undefined, cat: Catalogue = catalogueDuProcessus(),
): { surLaCible: ModLine[]; surLeDR: LigneDeDR[] } {
  const subis = [...passiveMods(cible, cat), ...(cible.passifsProjetes ?? []).filter((m) => !m.kind)];
  const auTest = (unite: 'dr' | undefined) => sousLesPools(subis.filter(({ op }) =>
    op.op === 'incomingTestMod' && op.amount !== undefined && op.unite === unite && subitLeTest(op, sujet, milieu, cat)), montantSubi, cat)
    .map((m) => ({ ...passivePartLine(m, montantSubi(m), cat), famille: 'circonstance' as const }));
  return { surLaCible: auTest(undefined), surLeDR: auTest('dr').map(({ value: dr, ...ligne }) => ({ ...ligne, dr })) };
}
type TestSubi = Extract<GameOp, { op: 'incomingTestMod' }>;
const montantSubi = (m: PassiveMod): number => (m.op as TestSubi).amount ?? 0;
const subitLeTest = (op: TestSubi, sujet: SujetDuJet & Pick<EtatTestCtx, 'contexte' | 'psych' | 'sense'>, milieu: EnvironnementDeScene | undefined, cat: Catalogue): boolean =>
  (!op.skills || op.skills.some((s) => sujet.skill && refCouvre(s, sujet.skill))) && (!op.sense || op.sense === sujet.sense)
  && (!op.contexte || contexteTenu(op.contexte, sujet, cat)) && (!op.environments || (!!milieu && op.environments.includes(milieu)));

/** La Difficulté `declaree` d'un Test au `sujet` opposé à `cible`, relevée au minimum qu'elle lui impose (`incomingTestMod.auMoins`). VDM 43 l.28 */
export function difficulteContre(
  cible: Combatant, sujet: Parameters<typeof subitLeTest>[1], milieu: EnvironnementDeScene | undefined, declaree: Difficulty, cat: Catalogue = catalogueDuProcessus(),
): Difficulty {
  return [...passiveMods(cible, cat), ...(cible.passifsProjetes ?? []).filter((m) => !m.kind)].reduce((dure, { op }) =>
    (op.op === 'incomingTestMod' && op.auMoins && subitLeTest(op, sujet, milieu, cat) && DIFFICULTY_LADDER.indexOf(op.auMoins) > DIFFICULTY_LADDER.indexOf(dure) ? op.auMoins : dure), declaree);
}

/** La source des ops du contexte `ctx` est-elle un Sort (ni Bénédiction ni Miracle), le contrecoup d'un Sort, ou un objet
 *  magique ? La créature magique se lit sur le lanceur (`attackHasKeyword`). VDM 83 l.155, l.159, l.189-191 */
export function sourceMagique(ctx: Pick<OpsCtx, 'source' | 'sourceSpellId' | 'weapon'>, cat: Catalogue): boolean {
  if (estMagique(ctx.weapon, cat)) return true;
  const source: EffectSource | undefined = ctx.sourceSpellId ? { kind: 'sort', id: ctx.sourceSpellId } : ctx.source;
  switch (source?.kind) {
    case 'sort': return !isPrayerFamily(entreeDe('spells', source.id, cat)?.famille);
    case 'domaine': case 'imparfaite': return true;
    case 'manoeuvre': return !!entreeDe('maneuvers', source.id, cat)?.magic; // LDB 85 l.331
    case 'objet': return estMagique({ qualities: (entreeDe('trappings', source.id, cat)?.qualities ?? []).map(qualityInstance) }, cat);
    default: return false;
  }
}

/** Le Domaine de `source` : celui du Sort, ou le Domaine lui-même. VDM 83 l.151 */
export const domaineDeLaSource = (source: EffectSource | undefined, cat: Catalogue): string | undefined =>
  (source?.kind === 'sort' ? entreeDe('spells', source.id, cat)?.domain?.id : source?.kind === 'domaine' ? source.id : undefined);

/** Ce que subit `cible` sous `ctx` lui vient-il de magie : d'une source magique (`sourceMagique`), ou d'un autre, lanceur ou
 *  assaillant, qui porte le Trait Magique (`attackHasKeyword`) ? VDM 83 l.155, l.159 */
export const vientDeMagie = (cible: Combatant, ctx: Pick<OpsCtx, 'source' | 'sourceSpellId' | 'weapon' | 'caster'>, cat: Catalogue): boolean =>
  sourceMagique(ctx, cat) || (!!ctx.caster && ctx.caster.id !== cible.id && attackHasKeyword(ctx.caster, 'magic', cat));

/** Le Bonus d'Endurance que `c` compte une seconde fois contre le premier coup, de `source` ; `undefined` sans amorti. LSS 42 l.65 */
export const amortiDuPremierCoup = (c: Combatant, source: SourceDeDegats, cat: Catalogue): number | undefined =>
  hasActiveFlag(c, 'premierCoupAmorti') ? bonusContreLesDegats(c, cat, source) : undefined;

/** Consomme un amorti de `c`, et rend sa ligne ; aucune sans amorti. LSS 42 l.65 */
export function consommerLAmorti(c: Combatant): Applique {
  const libelle = consumeActiveFlag(c, 'premierCoupAmorti');
  return libelle === null ? [] : [entreeDeFait(c, { genre: 'effet', cible: c.id, camp: campOf(c), op: { op: 'premierCoupAmorti' }, valeur: -1 }, { libelle: dataLabel(libelle) })];
}

/** Profil d'ANNULATION d'un effet PASSIF (système unifié) — le « flag de typage » qui dit CE QUI le neutralise.
 *  Porté par chaque `PassiveMod` ; une table `kind → annulateurs` (engine/trauma) applique le gating. */
export type PassiveKind =
  | 'douleur'      // pénalité de douleur (séquelle) : Détermination + Insensible + prothèse 'all'
  | 'mobilite'     // pénalité de mobilité (séquelle de jambe) : idem + prothèse 'movement'
  | 'structurel'   // membre perdu : prothèse 'all' SEULE (ni Détermination ni Insensible)
  | 'sensoriel'    // organe perdu : rien
  | 'maladie'      // symptôme de maladie : Détermination SEULE (pas Insensible)
  | 'faim'         // pénalité de Faim : « Plus besoin de manger »
  | 'magique'      // effet ACTIF (ActiveEffect) : inconditionnel ; pool selon sa SOURCE (`poolDeNonCumul` : Sorts LDB 46 l.122, même Prière LDB 40 l.19), sinon sommé ; expire seul
  | 'etat'         // pénalité/effet d'un État (LDB 16) : pool NON-CUMUL, le pire seul (LDB 16 l.13) ; Exténué ×stacks
  | 'ivresse'      // pénalité d'Ivresse (LDB 09 l.473) : sommée (LDB 14 l.93) ; écartée par la suspension de sa source (`sourceSuspended`)
  | 'intrinseque'; // trait/mutation/qualité : inconditionnel ET ADDITIF (Σ dans la base — corps/équipement permanent)

/** Effet PASSIF porté par un élément (trauma/trait/mutation/qualité…) : une op + son profil d'annulation.
 *  Unité du collecteur unifié `passiveMods` ; `kind` absent ⇒ `intrinseque`.
 *
 *  `src` = IDENTITÉ Codex de l'entité qui porte le passif (l'État pour un `kind:'etat'`, le symptôme
 *  pour un `kind:'maladie'`, le trait pour une aura) — posée par le collecteur, qui la connaît au
 *  moment où il pousse. Elle sert l'AFFICHAGE nommé d'une composante (chip « −30 Brisé » et son
 *  renvoi Codex, `combatTestPenaltyParts`) ; le calcul ne la lit jamais. */
export interface PassiveMod {
  op: OpPassive;
  kind?: PassiveKind;
  /** Entité ÉMETTRICE en ids stables — c'est elle qui NOMME la composante d'un détail de jet et lui
   *  donne son renvoi Codex (`passivePartLine`). À poser à l'ÉMISSION, jamais devinée au rendu. */
  src?: CodexTarget;
  /** Id du combattant qui émet l'aura projetée (`aurasDuCombat`), ou d'un employé qui n'en est pas un (`horsJeu`). */
  de?: string;
  /** Un employé de l'Entreprise du porteur émet le passif (`passifsDuPersonnel`) : aucun combattant de l'état ne porte `de`. ADE3 11 l.21 */
  horsJeu?: true;
  /** La gravure de la rune qui émet l'aura projetée (`aurasDuCombat`). DPG 34 l.271 */
  gravure?: GravureDeRune;
  /** Nom PROPRE de l'émetteur, pour une entité HORS CATALOGUE (armure forgée à la main, mutation
   *  maison) : il n'y a aucune fiche à ouvrir, mais la composante doit rester NOMMÉE — jamais repliée
   *  sur sa famille (« Passif »). Lu par `passivePartLine` quand `src` manque ou ne résout pas. */
  label?: string;
  /** Le passif se VOIT sur le porteur (lésion apparente : Vers du Reik au visage/aux mains) — posé à
   *  l'ÉMISSION, jamais deviné au rendu. Ce que la doctrine appelle « visible » est une propriété de la
   *  part émise, pas du porteur : elle s'agrège par `aPassifVisible` (engine/trauma) et se lit en
   *  Condition `visiblePassive` — une apparence qui suscite la sympathie du passant (LDB 09 l.97). */
  visible?: true;
  /** Durée de l'émetteur qui en a une (effet actif) — posée à l'ÉMISSION, comme `src`. Elle dit la durée
   *  d'un État que la réconciliation dérive de lui (`syncDerivedConditions`). */
  duration?: Duration;
  /** La source de l'affliction psychologique émettrice (`PsychAffliction.sourceId`), posée à l'ÉMISSION : lue par
   *  `incomingAttackMod.vs`. CRB 041 l.25 */
  sourceId?: string;
  /** La spécialisation du Talent émetteur, posée à l'ÉMISSION : lue par `immunitePsy` (CRB 021 l.258) et `issueDeSeance.menaceDeLInstance`. */
  spec?: string;
}
