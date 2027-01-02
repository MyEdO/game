/**
 * Magie — Livre de base, chapitres « Les règles magiques » (p.235-239) et
 * « Les prières » (p.219-221).
 *
 * Trois branches, chacune testée avec sa propre Compétence :
 *  - Prières (Béni, Invocation)        → Test de Prière (Soc). Succès simple,
 *    pas de Niveau d'Incantation. Maladresse → Colère des dieux.
 *  - Sorts (Magie mineure, des Arcanes,
 *    des Domaines, du Chaos)            → Test de Langue (Magick) (Int). Réussite
 *    SI succès ET DR ≥ NI. Maladresse → Incantation Imparfaite.
 *  - Focalisation (FM, spécialisée)     → Test étendu pour alimenter les Sorts
 *    d'Arcane/Domaine à NI élevé ; quand le DR cumulé atteint le NI, le Sort se
 *    lance ensuite avec NI = 0.
 *
 * Projectile magique : la Localisation atteinte est le jet d'Incantation inversé,
 * et les Dégâts (`degatsDuProjectile`) sont réduits
 * normalement par le Bonus d'Endurance et les PA (p.238).
 */
import type { ContexteDeTest } from './types';
import { groupesDe, groupMatch } from './groups';
import { evaluateTest, cibleBrute, type CibleMesuree, type DR, type CeQueTeste } from './tests';
import { getTestPolicy } from './testPolicy';
import { refCouvre, type RefDesignee } from '../data/schemas/grammaire/ref';
import { traitCapability } from './traits/dispatch';
import { isHeld, objetsAuMonde } from './capabilities';
import { porteeDuContact, type SortDeContact } from './sortDeContact';
import { bonusDe } from './characteristics';
import { skillDRBonusLines, offTerrainTestDRLines, charDRBonusOf, drDesEffetsDansLaCible } from './ops/passifs';
import type { GameOp, OpPassive } from '../data/schemas/grammaire/mecanique/typesDesOps';
import {
  effectiveSkillCharKey,
  possesses,
  type TestDesigne,
  type SupportDetail,
  type SujetContextualise,
} from './skills';
import { effetsAPenitence } from './conditions';
import { t } from '../i18n';
import { conjureFormOptions, type ConjureForm } from './conjuredWeapons';
import {
  quantiteParDR,
  valeurSansTirage,
  valeurAuDR,
} from './formule';
import { acteVise, acteDejaPaye, cleDuGesteFerme, portDe, type FaitAccompli } from './actesReconnus';
import type { PeriodeDHorloge } from '../data/schemas/grammaire/valeurs/durees';
import { murDuSort, type SpellRange, type SpellTarget } from './spellRange';
import type { SpellData } from '../data';
import type { SpellDuration } from './spellDuration';
import { effectiveRangeMetres, multiplicateurDeZone, overcastSourceOf, type AuxValeursInitiales, valeurSurincantee } from './overcast';
import { politiqueDIncantation, reserveGardeeParTest } from './politiqueDIncantation';
import { aPayeUnProdige } from './petitsProdiges';
import { estMagieDuChaos } from './combatFeatures/dispatch';
import { domainSeaFocalisationDR, domainSeaFocalisationDoubled, domainSeaIncantationDR, domainWindDR, avantageDuLieu } from './domainAttributes';
import { lignesDuLieu, environmentNIMods, sousLePrisme, ventsDominants } from './magicEnvironment';
import type { MagicEnvironment, TestAuLieu } from './magicEnvironment';
import { issueDeMarge } from './issueDeTest';
import { castingNumberScopeMatches, effectiveCastingNumber } from './castingNumber';
import type { CastingNumberMod, CastingNumberSubject } from './castingNumber';
import { type ArmourBypass } from './armourBypass';
import { domaineDeLObjet, sertLeDomaine } from './items/gabarit';
import { isWearable } from './items/port';
import {
  casesDansLaPortee,
  enUnites,
  rayonDuDisque,
  porteeEnCases,
} from './grid';
import type { Echelle } from '../geometry/grid';
import { MINUTES_PER_DAY, minutesDeCalendrier, minutesJusquALaFete, minutesJusquALAube } from './clock';
import { type ActiveEffect, Combatant, Difficulty, type ItemInstance, sommeDesModificateursDR, type LigneDeDR, type LigneDeSource } from './types';
import type { RangeeDe } from './ruleRefs';
import { rangeeDeRegle } from './reglesChiffrees';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import {
  entreeDe,
  regle,
  regleActive,
  type Catalogue,
  type EntreeDuDataset,
  collectionDuCatalogue,
} from '../data/schemas/catalogue/catalogue';
import { niveauxAuDR } from './talentsPossedes';
import {
  arcaneDomainsOf,
  auDomaineDuLancement,
  domaineDuLancement,
  domainesDuLancement,
  domainesPratiques,
  focalisationDuDomaine,
  ventToujoursAccessible,
  ritualReduction,
  canCastFromGrimoire,
  carriedGrimoire,
  niModsAuLivre,
  domaineAssocie,
} from './grimoire';
import { evalCondition, type ConditionCtx } from './conditionsDuFlux';
import { spellOps, type Flow } from './flowCore';
import { buildActorView } from './actorView';
import { passiveMods, passivePartLine } from './trauma';
import { garanti } from '../lib/garanti';
import { tableTotale } from '../lib/tableTotale';
import { effetsAgissants, traitsAgissants } from './suspension';
import {
  canauxOuverts,
  castInfoIsPrayer,
  focalisationPour,
  focalisationsTestees,
  focalisationValue,
  focaliseCeSort,
  sortFocalise,
  type SpellLike,
  ventDuDomaine,
  incantationArcane,
  castInfo,
} from './canauxDeMagie';

/** La Focalisation que `c` teste pour CE sort ; `null` sans Compétence. LDB 46 l.133 */
export function focalisationTestee(c: Combatant, spell: SpellLike, cat: Catalogue = catalogueDuProcessus()): { id: 'focalisation'; spec?: string } | null {
  const sk = focusSkillFor(c, spell, cat);
  return sk ? { id: 'focalisation', spec: sk.spec } : null;
}

/** La Focalisation de `c` a-t-elle atteint le NI de `spell`, réserve exclue. LDB 46 l.131, l.135 */
export function focalisationAboutie(c: Combatant, spell: SpellLike, env: MagicEnvironment, cat: Catalogue = catalogueDuProcessus(), niMods: readonly CastingNumberMod[] = []): boolean {
  const ni = niSansFocalisation(spell, c, env, cat, niMods);
  return ni !== undefined && focaliseCeSort(c, spell, cat) && c.focus!.dr >= ni;
}

/** Le Vent de la réserve de `c`, d'un Vent et non d'un Sort, quand elle ne sert pas `spell` (`focalisationPour`),
 *  sinon `null` : une seule réserve, d'un seul Vent. Lu par le verdict `refusDeFocalisation`
 *  (`noyau/actionRegistry.ts`). VDM 10 l.131 ; CRB 070 l.57-59 */
export function reserveDUnAutreVent(c: Combatant, spell: SpellLike, cat: Catalogue = catalogueDuProcessus()): string | null {
  const focus = c.focus;
  if (politiqueDIncantation('reserve', cat) === 'parSort' || !focus || focus.dr <= 0 || focalisationPour(c, spell, cat)) return null;
  const source = garanti(sortFocalise(c, cat), focus.spell, 'sort de la réserve de Focalisation');
  const vents = focalisationsTestees(c, source, cat).flatMap((f) => ventDuDomaine(f?.spec, cat) ?? []);
  return vents.length ? vents.join(', ') : source.label;
}

/** `c` porte-t-il une réserve de Focalisation qu'une Action évacue ? Lu par la gate
 *  `reserve-a-evacuer` et `quitterLaFocalisation`. VDM 10 l.141 */
export function reserveAEvacuer(c: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean {
  return politiqueDIncantation('reserve', cat) === 'parVentAuNi' && (c.focus?.dr ?? 0) > 0;
}

/** Ce que les Actions d'un Tour font d'une réserve : focaliser ou perdre l'Action la tient, une Action close l'a rompue. VDM 10 l.139 */
export type TenueDeLaReserve = 'focalisation' | 'actionPerdue' | 'rompue';

/** La réserve de `c` exige-t-elle, à la fin de ce Tour, le Test qui la garde : il en a une et n'a pas focalisé, quelle
 *  qu'en soit la raison ? CRB 070 l.59 */
export const reserveAGarder = (c: Combatant, reserveTenue: TenueDeLaReserve | undefined, cat: Catalogue): boolean =>
  reserveGardeeParTest(cat) && (c.focus?.dr ?? 0) > 0 && reserveTenue !== 'focalisation';

/** Sous `magie-vdm-incantation`, une Action de ce Tour a-t-elle fait autre chose que servir la réserve de `c` : une Action close
 *  (`rompue`), ou celle en cours, dépensée (`actionDepensee`) sans la tenir (`reserveTenue`), et sans petit prodige payé ? VDM 10 l.139 ; ADE3 79 l.7 */
export function focalisationRompueParLeTour(c: Combatant, actionDepensee: boolean, reserveTenue: TenueDeLaReserve | undefined, cat: Catalogue = catalogueDuProcessus()): boolean {
  return reserveAEvacuer(c, cat) && !aPayeUnProdige(c) && (reserveTenue === 'rompue' || (actionDepensee && !reserveTenue));
}

/** Réserve de Focalisation de `c` que le lancement de `spell` consomme : en points de NI (LDB 46 l.135, illimitée une fois
 *  la Focalisation aboutie au NI que donnent les `niMods` du lancement ; VDM 10 l.131, l.133), ou de DR (CRB 070 l.59). */
export function reserveDeFocalisation(c: Combatant, spell: SpellLike, env: MagicEnvironment, cat: Catalogue = catalogueDuProcessus(), niMods: readonly CastingNumberMod[] = []): number {
  if (spell.lecture || !focalisationPour(c, spell, cat)) return 0;
  if (politiqueDIncantation('reserve', cat) !== 'parSort') return c.focus!.dr;
  return focalisationAboutie(c, spell, env, cat, niMods) ? Infinity : 0;
}

/** Ajoute `dr` à la réserve de Focalisation que `c` tient du Vent de `sort`, ou l'ouvre ; une réserve d'un autre Vent
 *  (`reserveDUnAutreVent`), un Vent que `c` ne focalise pas et un gain nul la laissent. Rend si elle a crû. CRB 070 l.57-59 ;
 *  CRB 071 l.87 */
export function crediterLaReserve(c: Combatant, dr: number, sort: string | undefined, cat: Catalogue): boolean {
  const spell = entreeDe('spells', sort, cat);
  if (dr <= 0 || !spell || !focusSkillFor(c, spell, cat) || reserveDUnAutreVent(c, spell, cat)) return false;
  c.focus = { ...(c.focus ?? { spell: spell.id, domaine: domaineDuLancement(c, spell, cat) }), dr: (c.focus?.dr ?? 0) + dr };
  return true;
}

/** Les DR que la réserve de Focalisation de `c` ajoute au Test qui lance `spell`. CRB 070 l.59 */
export const reserveAuDr = (c: Combatant, spell: SpellLike, cat: Catalogue): number =>
  (politiqueDIncantation('reserve', cat) === 'parVentAuDr' && focalisationPour(c, spell, cat) ? c.focus!.dr : 0);

/** Le lancement de `spell` vide-t-il la réserve de Focalisation de `c` : celle qui l'a servi (LDB 46 l.135 ; VDM 10 l.133),
 *  ou toute réserve au premier Test d'Incantation (CRB 070 l.59). */
export const lancerVideLaReserve = (c: Combatant, spell: SpellLike, env: MagicEnvironment, cat: Catalogue = catalogueDuProcessus()): boolean =>
  (politiqueDIncantation('reserve', cat) === 'parVentAuDr' ? !castInfoIsPrayer(spell) : reserveDeFocalisation(c, spell, env, cat) > 0);

/** L'échec d'un lancement qu'une réserve de Focalisation a servi vaut-il une Incantation Imparfaite ? Test raté
 *  (LDB 46 l.135) ; DR sous le NI réduit compris, dissipation exclue (VDM 10 l.48, l.135, l.178) ; jamais (CRB 070 l.59). */
export function incantationFocaliseeEchouee(res: CastResult, cat: Catalogue = catalogueDuProcessus()): boolean {
  switch (politiqueDIncantation('reserve', cat)) {
    case 'parSort': return !evaluateTest(res.roll, cibleBrute(res), undefined, getTestPolicy(cat)).success;
    case 'parVentAuNi': return !res.cast && !res.dispelled;
    case 'parVentAuDr': return false;
  }
}

/** Compétence Focalisation que `c` teste pour CE sort (`focalisationDuDomaine`) : celle du Domaine où il le lance, toute
 *  Focalisation sans lui ; de chacun des Vents d'un Sort qui en réunit plusieurs, la plus faible. LDB 46 l.133 ;
 *  LDB 47 l.307 ; HEPG 37 l.7. Focalisation sans spécialisation portée par la donnée : `creatures.json`,
 *  `careerLevels.json` (#1927). */
export function focusSkillFor(c: Combatant, spell: SpellLike, cat: Catalogue = catalogueDuProcessus()): RefDesignee | undefined {
  const testees = focalisationsTestees(c, spell, cat);
  if (testees.length === 1) return testees[0];
  const valeur = (s: RefDesignee) => focalisationValue(c, { id: 'focalisation', spec: s.spec }, cat);
  return testees.reduce((faible, s) => (faible && s ? (valeur(s) < valeur(faible) ? s : faible) : undefined));
}

/** Les Domaines où `c` peut focaliser `spell`, parmi ceux où il peut le lancer (`domainesDuLancement`) : ceux dont il a la
 *  Focalisation. LDB 46 l.133 ; HEPG 35 l.29 */
export function domainesDeFocalisation(c: Combatant, spell: SpellLike, cat: Catalogue = catalogueDuProcessus()): string[] {
  return domainesDuLancement(c, spell, cat).filter((id) => focusSkillFor(c, { ...spell, domain: { id } }, cat));
}

/** Ce que `c` peut choisir pour focaliser `spell` : ses Domaines (`domainesDeFocalisation`), celui du Sort à défaut, puis les
 *  Vents ouverts (`canauxOuverts`) dont il a la Focalisation. EDOC 104 l.25 */
export function canauxDeFocalisation(c: Combatant, spell: SpellLike, cat: Catalogue = catalogueDuProcessus()): string[] {
  const domaines = domainesDeFocalisation(c, spell, cat);
  const ouverts = canauxOuverts(c, spell).filter((v) => focalisationDuDomaine(c, v, cat));
  const duSort = !domaines.length && ouverts.length ? domaineDuLancement(c, spell, cat) : undefined;
  return [...new Set([...domaines, ...(duSort !== undefined && focalisationDuDomaine(c, duSort, cat) ? [duSort] : []), ...ouverts])];
}

/** `spell` rendu au Domaine où `c` le focalise : celui de son lancement s'il en a la Focalisation, sinon le premier
 *  qu'il peut focaliser (`domainesDeFocalisation`). LDB 46 l.133 */
export function auDomaineDeFocalisation<S extends SpellLike>(c: Combatant, spell: S, cat: Catalogue = catalogueDuProcessus()): S {
  const auSien = auDomaineDuLancement(c, spell, cat);
  const [id] = focusSkillFor(c, auSien, cat) ? [] : domainesDeFocalisation(c, spell, cat);
  return id === undefined ? auSien : { ...spell, domain: { id } };
}

/** Les sources d'Avantage du Test de Focalisation de `spell` par `c` au lieu `lieu` (`avantageDuLieu`), son prisme compris : celles du Vent que
 *  sa Focalisation nomme, ou du Domaine du Sort quand elle n'en nomme aucun. CRB 070 l.71 */
export function sourcesDeFocalisation(c: Combatant, spell: SpellLike, lieu: MagicEnvironment & Parameters<typeof avantageDuLieu>[1], cat: Catalogue): LigneDeSource[] {
  const vent = focalisationTestee(c, spell, cat)?.spec ?? domaineAssocie(auDomaineDuLancement(c, spell, cat), cat);
  const recu = vent === undefined ? undefined : sousLePrisme({ domain: { id: vent } }, lieu).domain.id;
  return avantageDuLieu(vent, { environment: lieu.environment, dominantWinds: ventsDominants(lieu) }, cat, recu);
}

/** Le lanceur peut-il tenter le Test de Compétence d'incantation `skill` : il la possède (`possesses`), ou il porte le
 *  Trait « Lanceur de Sorts », ou un Trait de Prière au Test de sa `castingSkill` : le Test se fait sur la Caractéristique
 *  seule (`castingValue`). Le Trait « Lanceur de Sorts » vaut aussi
 *  Langue (Magick) pour dissiper : https://github.com/MyEdO/game/issues/6586#issuecomment-7600244717.
 *  LDB 09 l.30 ; LDB 85 l.205-207 ; LDB 76 l.9 ; LDB 46 l.159 */
export function knowsCastingSkill(c: Combatant, skill: RefDesignee, cat: Catalogue = catalogueDuProcessus()): boolean {
  return possesses(c, skill, cat) || traitCapability(c, 'spellcaster', cat)
    || traitsAgissants(c).map((t) => entreeDe('traits', t.id, cat)?.capabilities).some((k) => k?.castingKind && k.castingSkill && refCouvre(k.castingSkill, skill));
}

/**
 * Dégâts d'un Projectile magique de `lanceur`, LUS DANS LA DONNÉE (`SpellData.missile`/`damage`/`bypass`/
 * `ignoreBE`), jamais par regex sur la desc FR (data-driven + multilangue). `null` si non-missile. LDB 50 l.71 ; LDB 48 l.421
 * Les Dégâts sont ADDITIFS (+ DR + BFM) — cf. `evaluateMissile` ; contre `cible`, ceux de la première rangée
 * `degatsContre` qu'elle remplit. HEPG 42 l.151
 */
export function missileDamage(
  spell: SpellLike,
  lanceur: Combatant,
  cat: Catalogue = catalogueDuProcessus(),
  cible?: Combatant,
): { damage: number; bypass: ArmourBypass | undefined; ignoreBE: boolean } | null {
  if (!spell.missile) return null;
  const vue = (target: Combatant): ConditionCtx =>
    ({ flags: {}, gameTime: 0, party: [target], target: buildActorView(target, cat), caster: buildActorView(lanceur, cat) });
  const propre = cible && spell.degatsContre?.find((d) => evalCondition(d.contre, vue(cible), cat));
  return { damage: valeurSansTirage(propre?.damage ?? spell.damage ?? 0, lanceur, cat), bypass: spell.bypass, ignoreBE: !!spell.ignoreBE };
}

/** Vrai si le sort est un Projectile magique (Dégâts résolus comme une attaque) — DONNÉE `missile`. */
export function isMagicMissile(spell: SpellLike): boolean {
  return spell.missile === true;
}

/** Le Flow du Sort émet-il un Projectile magique sur sa cible (`wounds.projectile`) ? LDB 46 l.104 */
export function emetUnProjectile<E>(spell: { effects?: Flow<E> }): boolean {
  return spellOps(spell.effects, 'target').some((o) => o.op === 'wounds' && !!o.projectile);
}

/** Le Sort est-il une attaque contre la cible désignée : Projectile magique, au lancer ou émis par son Flow, ou Souffle.
 *  LDB 46 l.104 ; CRB 070 l.443 */
export function attaqueSaCible<E>(spell: SpellLike & { effects?: Flow<E> }): boolean {
  return isMagicMissile(spell) || spell.breathAttack !== undefined || emetUnProjectile(spell);
}

/** Le Projectile magique touche-t-il la cible du Sort par l'Incantation ? Celui d'un Sort Souffle touche par son attaque
 *  de Souffle. LDB 46 l.104 ; LDB 47 l.505 ; LDB 51 l.17 */
export function toucheParLIncantation(spell: SpellLike): boolean {
  return isMagicMissile(spell) && spell.breathAttack === undefined;
}

/** Les lignes de DR que le lanceur ajoute à son Test. `porteur`, toute issue : ses bonus de DR (`skillDRBonusLines`,
 *  `charDRBonusOf`, auras comprises) et ses Traits hors de leur terrain (`offTerrainTestDRLines`) ; `reussite` : ses Talents
 *  liés à ce Test (`niveauxAuDR`) et ses bonus `surReussite`. Le casting n'a pas de vue de combat : les
 *  `when` ne s'appliquent pas. Aucune au cœur où la porte des jets les compte dans la cible (`drDesEffetsDansLaCible`,
 *  `drDuPorteur`). LDB 10 l.19 ; MDG 82 l.17 ; MDG 41 l.85 ; CRB 024 l.61 */
export function castTestTalentDR(c: Combatant, teste: TestDesigne, part: 'porteur' | 'reussite', cat: Catalogue = catalogueDuProcessus(), domaine?: string, contexte?: ContexteDeTest, chaosMagic?: true): LigneDeDR[] {
  if (drDesEffetsDansLaCible(cat)) return [];
  const surReussite = part === 'reussite';
  const bonus = [...(teste.skill ? skillDRBonusLines(c, teste.skill, { domaine, chaosMagic, contexte, surReussite }, cat) : []), ...charDRBonusOf(c, effectiveSkillCharKey(c, teste, undefined, cat), cat, surReussite)];
  return surReussite ? [...niveauxAuDR(c, { ...teste, contexte }, () => false, cat), ...bonus] : [...bonus, ...offTerrainTestDRLines(c, cat)];
}

/** Les mètres que nomme la Cible de zone `target` après `pas` pas de Surincantation de Zone. LDB 47 l.15 ; VDM 10 l.203 */
function metresDeLaZdE(target: Extract<SpellTarget, { kind: 'area' }>, initiales: AuxValeursInitiales['initiales'], caster: Combatant, pas: number, cat: Catalogue): number {
  const imprimee = initiales?.target;
  return valeurSurincantee(
    'arcane', valeurSansTirage(target.metres, caster, cat), multiplicateurDeZone('arcane', pas, cat), cat,
    imprimee?.kind === 'area' ? valeurSansTirage(imprimee.metres, caster, cat) : undefined,
  );
}

/**
 * Zone d'Effet (LDB 47 l.28) : « les Sorts marqués ZdE affectent tous les individus à l'intérieur de
 * ce DIAMÈTRE ». Diamètre en mètres d'un disque depuis la cible STRUCTURÉE (`{kind:'area'}`), résolu contre le
 * lanceur, après `pasDeZone` pas de Surincantation. Null si la cible n'est pas un disque chiffrable (une ligne n'a pas de diamètre). Zéro parsing de chaîne.
 */
export function zdeDiameterMeters(spell: { target?: SpellTarget | null } & AuxValeursInitiales, caster: Combatant, pasDeZone: number, cat: Catalogue = catalogueDuProcessus()): number | null {
  const { target } = spell;
  if (target?.kind !== 'area' || (target.span !== 'radius' && target.span !== 'diameter')) return null;
  const m = metresDeLaZdE(target, spell.initiales, caster, pasDeZone, cat);
  return target.span === 'radius' ? m * 2 : m;
}

/** Forme d'une Zone d'Effet en CASES, à l'échelle de la scène : un disque de Chebyshev de `rayon` cases autour de la
 *  visée, une ligne partie du lanceur vers la visée, bande de `largeur` cases (impaire) bornée à `longueur` cases de
 *  Chebyshev du lanceur, ou un mur de `longueur` cases en travers de la visée, large de `largeur` (une case sans elle), ou `dansLAxe` du lanceur à elle, courbé de `courbeDeg` autour de lui et percé d'`ouvertures`. Sa géométrie : `casesDeLaZdE` (`noyau/monde/zones.ts`). */
export type FormeDeZdE = { kind: 'disque'; rayon: number } | { kind: 'ligne'; largeur: number; longueur: number } | { kind: 'mur'; longueur: number; largeur?: number; dansLAxe?: true; courbeDeg?: number; ouvertures?: number };

/** Une ligne de `largeurM` sur `longueurM` mètres en cases : la demi-largeur suit la règle de pose du disque
 *  (`rayonDuDisque`, bande de 2·hw+1 cases comme un disque a 2·r+1 cases de côté), la longueur celle
 *  de la portée (`casesDansLaPortee`), que mesure la visée. LRCC 23 l.191, l.379 */
export const formeDeLigne = (largeurM: number, longueurM: number, echelle: Echelle): Extract<FormeDeZdE, { kind: 'ligne' }> =>
  ({ kind: 'ligne', largeur: enUnites(largeurM, echelle, (n) => 2 * Math.max(0, Math.floor(n / 2)) + 1), longueur: casesDansLaPortee(longueurM, echelle) });

/** Le mur de l'op `mur`, long de `longueurM` mètres, une ouverture au plus par section de 2 mètres. LDB 48 l.284 ; LDB 47 l.469 ; VDM 27 l.108 */
export const formeDuMur = (mur: Pick<Extract<GameOp, { op: 'zone' }>, 'largeurM' | 'dansLAxe' | 'courbeDeg' | 'ouvertures'>, longueurM: number, caster: Combatant, echelle: Echelle, cat: Catalogue): Extract<FormeDeZdE, { kind: 'mur' }> => ({
  kind: 'mur', longueur: porteeEnCases(longueurM, echelle),
  ...(mur.largeurM === undefined ? {} : { largeur: Math.max(1, porteeEnCases(valeurSansTirage(mur.largeurM, caster, cat), echelle)) }), ...(mur.dansLAxe ? { dansLAxe: true } : {}),
  ...(mur.courbeDeg === undefined ? {} : { courbeDeg: valeurSansTirage(mur.courbeDeg, caster, cat) }),
  ...(mur.ouvertures === undefined ? {} : { ouvertures: Math.min(valeurSansTirage(mur.ouvertures, caster, cat), Math.floor(longueurM / 2)) }),
});

/** La Portée et la Durée de `spell` quand `lanceur` porte un bien de la cible, qu'il n'a plus à voir ; sinon null. CRB 072 l.124-128 */
export const parUnBienDeLaCible = (spell: Pick<SpellData, 'avecUnBienDeLaCible'>, lanceur: Combatant, cibleId: string): SpellData['avecUnBienDeLaCible'] | null =>
  (lanceur.items?.some((i) => i.provenance === cibleId) && spell.avecUnBienDeLaCible) || null;

/** La Portée chiffrée `range` du Sort `spell` en mètres, multipliée par ce que porte son lanceur ; `undefined` sinon. ADE II 21 l.446 */
const metresDeLaPortee = (spell: { famille?: string }, range: SpellRange | null | undefined, caster: Combatant, cat: Catalogue): number | undefined =>
  range?.kind === 'distance' ? valeurSansTirage(range.value, caster, cat) * (range.unite === 'km' ? 1000 : 1) * facteurDesSorts(caster, spell, 'portee', cat) : undefined;

/** La forme de la ZdE de `spell` lancé par `caster`, après `paliers` pas de Surincantation des axes Zone et Portée, à
 *  l'échelle `echelle` : SEUL lecteur de la géométrie d'une ZdE. L'axe Zone multiplie toujours `metres`, la
 *  dimension que nomme la Cible (LDB 47 l.15) ; la longueur d'une `ligne-largeur` est la portée effective du sort.
 *  Un mur est long de `longueurM`, que l'axe Zone multiplie (CRB 071 l.177), et de ce que son option y ajoute aux
 *  `option` DR qu'elle a reçus (LDB 48 l.284). Null si le sort n'a pas de ZdE chiffrable. */
export function formeDeLaZdE(
  spell: { target?: SpellTarget | null; range?: SpellRange | null; famille?: string; effects?: SpellData['effects'] } & AuxValeursInitiales, caster: Combatant, paliers: { zone: number; range: number; option?: number }, echelle: Echelle,
  cat: Catalogue = catalogueDuProcessus(),
): FormeDeZdE | null {
  const mur = murDuSort(spell);
  if (mur) {
    const base = valeurSurincantee('arcane', valeurSansTirage(garanti(mur.longueurM, 'longueurM', 'longueur du mur'), caster, cat), multiplicateurDeZone('arcane', paliers.zone, cat), cat);
    return formeDuMur(mur, base + quantiteParDR(mur.longueurParDR, { drDOption: paliers.option ?? 0 }, caster, cat), caster, echelle, cat);
  }
  const target = spell.target;
  if (target?.kind !== 'area') return null;
  const allonge = spellOps(spell.effects, 'caster').find((o): o is Extract<GameOp, { op: 'zone' }> => o.op === 'zone' && o.shape === 'disc')?.longueurParDR;
  const m = metresDeLaZdE(target, spell.initiales, caster, paliers.zone, cat) + quantiteParDR(allonge, { drDOption: paliers.option ?? 0 }, caster, cat);
  switch (target.span) {
    case 'radius':
    case 'diameter': return { kind: 'disque', rayon: rayonDuDisque(target.span, m, echelle) };
    case 'ligne-longueur': return formeDeLigne(valeurSansTirage(garanti(target.largeurM, target.span, 'largeur de la ligne'), caster, cat), m, echelle);
    case 'ligne-largeur': {
      const baseM = metresDeLaPortee(spell, spell.range, caster, cat);
      if (baseM === undefined) return null;
      return formeDeLigne(m, effectiveRangeMetres(overcastSourceOf(spell), baseM, paliers.range, cat, metresDeLaPortee(spell, spell.initiales?.range, caster, cat)), echelle);
    }
  }
}

/** Portée de la visée d'une ZdE en cases, en Chebyshev depuis le lanceur, après `pasDePortee` pas de Surincantation de
 *  Portée : la longueur d'une ligne, dont la visée ne donne que la direction, Portée « Vous » comprise ; sinon la Portée
 *  effective du sort (`effectiveSpellRangeTiles`). LDB 47 l.15, l.28 ; LRCC 23 l.191, l.379 */
export function porteeDeLaVisee(
  forme: FormeDeZdE | null, spell: Pick<SortDeContact, 'range' | 'famille' | 'contactALaMain'> & AuxValeursInitiales, caster: Combatant, pasDePortee: number, echelle: Echelle,
  cat: Catalogue = catalogueDuProcessus(),
): number | null {
  return forme?.kind === 'ligne' ? forme.longueur : effectiveSpellRangeTiles(spell, caster, pasDePortee, echelle, cat);
}

/**
 * Portée d'un sort en CASES à l'échelle `echelle` depuis la portée STRUCTURÉE : `self` → 0, `touch` → `porteeDuContact`,
 * `distance` → `casesDansLaPortee` (km ×1000). Null = non chiffrable (`special`/absente). Zéro parsing.
 */
export function spellRangeTiles(spell: Pick<SortDeContact, 'range' | 'famille' | 'contactALaMain'>, caster: Combatant, echelle: Echelle, cat: Catalogue = catalogueDuProcessus()): number | null {
  if (spell.range?.kind === 'self') return 0;
  if (spell.range?.kind === 'touch') return porteeDuContact(caster, spell, echelle);
  const metres = metresDeLaPortee(spell, spell.range, caster, cat);
  return metres === undefined ? null : casesDansLaPortee(metres, echelle);
}

/** Portée EFFECTIVE en cases après `steps` pas de Surincantation de Portée. Étend une portée chiffrée
 *  (×initial arcane/miracle, +6 m fixe bénédiction) et — RAW Bénédiction (LDB 41 l.27 : Guérison touchée
 *  → 6 m / 12 m) — une portée Contact (0 m → +6 m/pas). « Vous »/« Spécial », et le Contact d'un Sort/
 *  Miracle, ne s'étendent pas (LDB 47 « Contact ne peut pas être étendu » ; LDB 42 « Vous » non augmentable).
 *  `initiales.range` : la Portée imprimée quand une option la change (`valeurSurincantee`). */
export function effectiveSpellRangeTiles(
  spell: Pick<SortDeContact, 'range' | 'famille' | 'contactALaMain'> & AuxValeursInitiales, caster: Combatant, steps: number, echelle: Echelle, cat: Catalogue = catalogueDuProcessus(),
): number | null {
  const source = overcastSourceOf(spell);
  const baseM = spell.range?.kind === 'touch' && source === 'blessing' ? 0 : metresDeLaPortee(spell, spell.range, caster, cat);
  if (steps <= 0 || baseM === undefined) return spellRangeTiles(spell, caster, echelle, cat);
  return casesDansLaPortee(effectiveRangeMetres(source, baseM, steps, cat, metresDeLaPortee(spell, spell.initiales?.range, caster, cat)), echelle);
}

/** Nombre de cibles INITIAL d'un sort (la valeur « Cible » résolue), 1 par défaut. Base de la capacité
 *  de cibles supplémentaires en Surincantation (cf. `extraTargetCapacity`) : la valeur imprimée, qu'une option la change
 *  ou non. LDB 47 l.15 */
export function spellTargetCount(spell: { target?: SpellTarget | null } & AuxValeursInitiales, caster: Combatant, cat: Catalogue = catalogueDuProcessus()): number {
  const { target } = spell.initiales ?? spell;
  return target?.kind === 'count' ? Math.max(1, valeurSansTirage(target.n, caster, cat)) : 1;
}

/** Le dé des unités du Test de Prière `roll` qui appelle la Colère des dieux sous `sinPoints` Péchés, `null` sans Colère ;
 *  le dé des unités d'un 100 (00) est 0. LDB 40 l.36 */
export function uniteDeLaColere(roll: number, sinPoints: number): number | null {
  const unites = roll % 10;
  return sinPoints > 0 && unites <= sinPoints ? unites : null;
}

type PorteurDePrieres = Pick<Combatant, 'prieresDeRencontre'>;

/** Les Péchés que vaut à `c` sa Prière `spellId` réussie sur `cibleIds`, un par cible qu'elle a déjà visée cette rencontre ; aucun
 *  pour un sort d'arcane. LDB 41 l.17 ; #5056 */
export function pechesDeLaPriereRepetee(c: PorteurDePrieres, spellId: string, cibleIds: readonly string[], cat: Catalogue = catalogueDuProcessus()): GameOp[] {
  const amount = regle('priere-repetee-peche', cat), deja = c.prieresDeRencontre?.[spellId] ?? [];
  return amount > 0 ? cibleIds.filter((id) => deja.includes(id)).map(() => ({ op: 'sinMod', amount })) : [];
}

/** La Prière `spellId` de `c` sur `cibleId` lui vaudrait-elle du Péché ? Faux pour un sort d'arcane. LDB 41 l.17 ; #5056 */
export function priereFeraitPecher(c: PorteurDePrieres, spellId: string, cibleId: string, cat: Catalogue = catalogueDuProcessus()): boolean {
  return pechesDeLaPriereRepetee(c, spellId, [cibleId], cat).length > 0;
}

/** Le dieu dont `c` a juré les commandements : la spécialisation de son Talent de Prière POSSÉDÉ, fût-il suspendu ; qui
 *  peut prier se lit à `priestCult`. LDB 40 l.25-31, l.83 */
export function culteDe(c: Pick<Combatant, 'talents'>, cat: Catalogue = catalogueDuProcessus()): string | undefined {
  return c.talents.find(({ talentId, spec }) => {
    const genre = entreeDe('talents', talentId, cat)?.combat?.castingKind;
    return !!spec && (genre === 'beni' || genre === 'invocation');
  })?.spec;
}

/** Le dieu `dieu`, ou celui dont il est un aspect. DSLF 005 l.3 */
export const souche = (dieu: string | undefined, cat: Catalogue): string | undefined => entreeDe('gods', dieu, cat)?.aspectDe?.id ?? dieu;

/** Les Groupes qui disent un fidèle du dieu `dieu`, ou du dieu dont il est un aspect : ceux qu'aucun autre dieu n'accorde.
 *  LDB 40 l.83 */
export function groupesDesFideles(dieu: string | undefined, cat: Catalogue = catalogueDuProcessus()): string[] {
  const [siens, autres] = [true, false].map((sien) => collectionDuCatalogue('gods', cat).filter((d) => (souche(d.id, cat) === souche(dieu, cat)) === sien).flatMap((d) => d.grantGroups ?? []));
  return [...new Set(siens)].filter((g) => !autres.includes(g));
}

/** La Difficulté qu'un passif de `c` impose à son Test face à un interlocuteur fidèle de son dieu, par ses Groupes
 *  `vsGroups` ou par le dieu `vsCulte` qu'il sert (`culteDe`), et ce qui la porte ; `undefined` sans l'un ni l'autre.
 *  LDB 40 l.83, l.85 */
export function difficulteEnversLesFideles(c: Combatant, { vsGroups = [], vsCulte }: { vsGroups?: readonly string[]; vsCulte?: string }, cat: Catalogue): { difficulty: Difficulty; source: ReturnType<typeof passivePartLine> } | undefined {
  if (!vsGroups.length && vsCulte === undefined) return undefined;
  for (const mod of passiveMods(c, cat)) {
    if (mod.op.op !== 'difficulteEnversLesFideles') continue;
    const sien = culteDe(c, cat);
    const duMemeCulte = vsCulte !== undefined && souche(vsCulte, cat) === souche(sien, cat);
    if (!duMemeCulte && !groupesDesFideles(sien, cat).some((g) => groupMatch(g, vsGroups, cat))) return undefined;
    return { difficulty: mod.op.difficulty, source: passivePartLine(mod, 0, cat) };
  }
  return undefined;
}

/** Un commandement que le jeu reconnaît au dieu `dieu`, sa clé de paiement et la période où il ne pèse qu'une fois. */
export type CommandementReconnu = NonNullable<EntreeDuDataset<'gods'>['commandements']>[number] & { dieu: string; cle: string; uneFoisPar: PeriodeDHorloge };

/** La cadence des actes de foi, et les pénitences de tous les cultes (règle `actes-de-foi`). LDB 40 l.29, l.50, l.95 */
export const actesDeFoiDe = (cat: Catalogue): NonNullable<EntreeDuDataset<'regles'>['actesDeFoi']> =>
  garanti(entreeDe('regles', 'actes-de-foi', cat)?.actesDeFoi, 'actes-de-foi', 'actes de foi');

/** Le dieu dont `dieu` tient ses actes ou son Serviteur `champ` : lui-même, ou celui dont il est un aspect. DSLF 005 l.3 */
function dieuQuiPorte(champ: 'commandements' | 'serviteur', dieu: string | undefined, cat: Catalogue): EntreeDuDataset<'gods'> | undefined {
  const culte = entreeDe('gods', dieu, cat);
  return culte?.[champ] ? culte : entreeDe('gods', culte?.aspectDe?.id, cat);
}

/** Les commandements que le jeu reconnaît au dieu `dieu` ; un aspect a ceux de son dieu (`aspectDe`). LDB 40 l.25-31 ;
 *  DSLF 005 l.3 */
export function commandementsDe(dieu: string | undefined, cat: Catalogue = catalogueDuProcessus()): CommandementReconnu[] {
  const porteur = dieuQuiPorte('commandements', dieu, cat);
  if (!porteur?.commandements) return [];
  const uneFoisPar = actesDeFoiDe(cat).commandement;
  return porteur.commandements.map((c) => ({ ...c, dieu: porteur.id, cle: `gods/${porteur.id}/${c.id}`, uneFoisPar }));
}

/** La créature dont le Serviteur du dieu `dieu` prend l'apparence, `undefined` s'il n'en a pas ; un aspect a celui de son dieu.
 *  LDB 40 l.84, l.91 ; DSLF 005 l.3 */
export const serviteurDe = (dieu: string | undefined, cat: Catalogue): string | undefined => dieuQuiPorte('serviteur', dieu, cat)?.serviteur?.id;

/** Un acte de pénitence du dieu `dieu`, sa clé de paiement et la période où il ne vaut qu'une fois. */
export type PenitenceReconnue = NonNullable<EntreeDuDataset<'gods'>['penitences']>[number] & { dieu: string; cle: string; uneFoisPar: PeriodeDHorloge };

/** Les actes de pénitence du dieu `dieu`, les siens et ceux de tout culte qui a des Bénis (règle `actes-de-foi`) ; un aspect
 *  a ceux de son dieu (`aspectDe`). LDB 40 l.50, l.95 ; DSLF 005 l.3 */
export function penitencesDe(dieu: string | undefined, cat: Catalogue = catalogueDuProcessus()): PenitenceReconnue[] {
  const porteur = entreeDe('gods', souche(dieu, cat), cat);
  if (!porteur?.blessings.length) return [];
  const { penitence: uneFoisPar, penitencesDeTousLesCultes: communes } = actesDeFoiDe(cat);
  return [...porteur.penitences ?? [], ...communes].map((p) => ({ ...p, dieu: porteur.id, cle: `gods/${porteur.id}/penitence`, uneFoisPar }));
}

/** `c` a-t-il une Pénitence due, ou un Péché à se faire absoudre ? LDB 40 l.50, l.95 */
export const aUneFauteARacheter = (c: Combatant): boolean => effetsAPenitence(c).length > 0 || !!c.sinPoints;

/** Un acte de pénitence de `c` lui vaudrait-il à la minute `now` : il a une faute à racheter, et son culte ne lui en a
 *  compté aucun de la période ? LDB 40 l.50, l.95 */
export function penitenceAFaire(c: Combatant, now: number, cat: Catalogue): boolean {
  const [acte] = penitencesDe(culteDe(c, cat), cat);
  return !!acte && aUneFauteARacheter(c) && !acteDejaPaye(c, acte, now, cat);
}

/** Les commandements de `dieu` que le geste `fait` de `c` trahirait. LDB 40 l.25-31 ; CRB 065 l.27 */
export const commandementsTrahis = (c: Combatant, dieu: string | undefined, fait: FaitAccompli, cat: Catalogue): CommandementReconnu[] =>
  commandementsDe(dieu, cat).filter((k) => acteVise(k, c, fait, cat));

/** Porter l'objet `objet` trahirait-il un commandement du dieu de `c` (`culteDe`) ? LDB 40 l.25-31 */
export const leDieuReprouveLePort = (c: Combatant, objet: Pick<ItemInstance, 'trappingId' | 'subType'>, cat: Catalogue = catalogueDuProcessus()): boolean =>
  commandementsTrahis(c, culteDe(c, cat), { trigger: 'onPort', objets: [objet] }, cat).length > 0;

/** Joue `agir`, qui pose les sets d'un porteur, sur `c` privé des objets que son dieu réprouve (`leDieuReprouveLePort`). LDB 40 l.25-31 */
export function poserLesSetsPermis(c: Combatant, agir: (permis: Combatant, cat: Catalogue) => void, cat: Catalogue): void {
  const permis: Combatant = { ...c, items: c.items?.filter((i) => !leDieuReprouveLePort(c, i, cat)) };
  agir(permis, cat);
  Object.assign(c, { loadouts: permis.loadouts, activeLoadoutId: permis.activeLoadoutId });
}

/** Les gardes que `c` porte sur les commandements d'un dieu, une par dieu, chacune avec l'effet qui la porte.
 *  LDB 41 l.76 ; CRB 066 l.77 */
export function gardesDesCommandements(c: Combatant): { dieu: string; flow: Flow; effet: ActiveEffect }[] {
  const parDieu = new Map(effetsAgissants(c).flatMap((effet) => (effet.gardeDesCommandements ? [[effet.gardeDesCommandements.dieu, { ...effet.gardeDesCommandements, effet }] as const] : [])));
  return [...parDieu.values()];
}

/** Ferme à `c` les gestes de clé `cles` que le Test raté d'une garde lui refuse : jusqu'à la fin de son tour en combat
 *  (`infractionsConsenties`), sinon pour la période de la règle `actes-de-foi` (`actesReconnus`). LDB 41 l.76 ;
 *  CRB 066 l.77 */
export function fermerLesGestes(c: Pick<Combatant, 'actesReconnus' | 'infractionsConsenties'>, cles: readonly string[], now: number, enCombat: boolean): void {
  const fermes = cles.map(cleDuGesteFerme);
  if (enCombat) c.infractionsConsenties = [...new Set([...c.infractionsConsenties ?? [], ...fermes])];
  else c.actesReconnus = { ...c.actesReconnus, ...tableTotale(fermes, () => now) };
}

/** Le geste de clé `cle` est-il fermé à `c` à la minute `now` (`fermerLesGestes`) ? */
export const gesteFerme = (c: Pick<Combatant, 'actesReconnus' | 'infractionsConsenties'>, cle: string, now: number, cat: Catalogue): boolean =>
  !!c.infractionsConsenties?.includes(cleDuGesteFerme(cle)) || acteDejaPaye(c, { cle: cleDuGesteFerme(cle), uneFoisPar: actesDeFoiDe(cat).gesteFerme }, now, cat);

/** Les commandements de `dieu` que le geste `fait` de `c` enfreindrait à la minute `now`, hors ceux qui ont déjà pesé de la
 *  période. LDB 40 l.25-31 ; CRB 065 l.27 */
export function infractionsDuGeste(c: Combatant, dieu: string | undefined, fait: FaitAccompli, now: number, cat: Catalogue = catalogueDuProcessus()): CommandementReconnu[] {
  return commandementsTrahis(c, dieu, fait, cat).filter((k) => !acteDejaPaye(c, k, now, cat));
}

/** Consigne sur `c` les cibles `cibleIds` de sa Prière réussie `spellId`. LDB 41 l.17 ; #5056 */
export function consignerLaPriere(c: PorteurDePrieres, spellId: string, cibleIds: readonly string[]): void {
  const deja = c.prieresDeRencontre?.[spellId] ?? [];
  c.prieresDeRencontre = { ...c.prieresDeRencontre, [spellId]: [...new Set([...deja, ...cibleIds])] };
}

/**
 * Durée d'un sort à l'échelle de l'HORLOGE (LDB 47), en minutes à partir de `now`, depuis la durée
 * STRUCTURÉE : `{clock}` (« 1 heure », « (Bonus de FM) jours »…) résolu contre le lanceur au DR `sl` du lancer, `{untilDawn}`
 * (« Jusqu'au lever du soleil » = prochaine aube ; à l'aube pile, un cycle entier), `{prochaineFete}` (VDM 69 l.208). `de` : le dé tombé de la durée. Null pour les autres
 * échelles (Rounds / Instantané / Spécial) — l'appelant n'invente RIEN. Zéro parsing de chaîne. `fois` : la durée répétée,
 * dans son unité. LDB 47 l.15
 */
export function durationClockMinutes(duration: SpellDuration | null | undefined, caster: Combatant, now: number, sl: number, cat: Catalogue = catalogueDuProcessus(), de?: number, fois = 1): number | null {
  if (!duration) return null;
  if (duration.kind === 'untilDawn') {
    return minutesJusquALAube(now, cat) * fois;
  }
  if (duration.kind === 'prochaineFete') return minutesJusquALaFete(now, duration.fetes, cat) * fois;
  if (duration.kind !== 'clock') return null;
  const n = valeurAuDR(duration.value, caster, { issue: issueDeMarge(sl), drDIncantation: sl }, cat) * (duration.de ? garanti(de, duration.kind, 'dé de la durée') : 1) * fois;
  switch (duration.unite) {
    case 'minutes': return n;
    case 'hours': return n * 60;
    case 'days': return n * MINUTES_PER_DAY;
    default: return minutesDeCalendrier(now, duration.unite, n, cat);
  }
}

/** Les trois effets supplémentaires d'une Incantation Critique (LDB 46 l.30-32, `VDM 10 l.54-56`). */
export type CritChoice = 'critique' | 'puissance' | 'ineluctable';

/** L'issue d'une Incantation. */
export interface CastResult extends CibleMesuree {
  /** Le sort est-il effectivement lancé ? */
  cast: boolean;
  roll: number;
  /** Valeur cible effective du test (utile au journal/tests). */
  target: number;
  /** NIVEAU DE COMPÉTENCE du lanceur (`castingBaseValue` : Caractéristique + Augmentations,
   *  `LDB 09 l.17`) — PAS la valeur testée : ni Avantage, ni contrecoup, ni ward, ni Difficulté.
   *  `castTestOf` la reconduit dans `TestResult.base` pour le départage à DR égal d'un Test opposé
   *  (`LDB 12 l.160` : Contre-sort, opposition d'incantation). Optionnelle pour les seuls résultats
   *  RÉHYDRATÉS d'avant ce champ (save/réseau) : le tout-ou-rien d'`openValues` (`testOppose.ts`) fait
   *  alors retomber les DEUX camps sur leurs cibles, jamais un mixte. */
  base?: number;
  sl: DR;
  /** DR du Test d'incantation avant la résolution du Contre-sort (LDB 46 l.159). */
  slPropre?: number;
  /** Double réussi au Test de lancement, d'un Sort comme d'une Prière ; l'Incantation Critique se lit par
   *  `incantationCritique`. LDB 46 l.26-32 */
  isCritical: boolean;
  /** Maladresse (double raté) → Incantation Imparfaite / Colère des dieux. */
  isFumble: boolean;
  /** DISSIPÉ par un Contre-sort (LDB 46 l.159) — une « Puissance totale » ne le repêche pas. */
  dispelled?: boolean;
  /** Perdu par détournement (op `detournerLeSort`), `dispelled` sans qu'on l'ait dissipé. VDM 96 l.101-112 */
  detourne?: true;
  /** DR bonus consommé CE Test sur la réserve de NI d'une malepierre PORTÉE (`LDB 46 l.176`) —
   *  absent/0 si aucun doublement (aucun objet, ou réserve épuisée). Écriture de la réserve
   *  (`consumeMalepierre`) déférée au site de résolution (state layer). */
  malepierreConsumed?: number;
  /** Les DR de la cible du jet, avant ceux de l'Avantage, des parts du porteur et des modificateurs propres au Test, absents à
   *  0 : un Test refait s'y juge (`cibleDuLancement`). LDB 12 l.40 ; LDB 17 l.68 ; CRB 024 l.58-63 */
  drDeLaCible?: DR;
  /** DR de la réserve de Focalisation compris dans `sl` (`reserveAuDr`). CRB 070 l.59 */
  drDeReserve?: number;
  /** NI que le DR doit atteindre pour que le Sort soit lancé (`LDB 46 l.24`) — absent quand la
   *  résolution n'en demande pas (Prière, Bénédiction). Figé par `evaluateCasting` pour que le DR
   *  RÉDUIT par cible (Résistance à la Magie) se re-confronte au MÊME NI, sans re-dériver le contexte
   *  de NI (lieu/porteur) au site de résolution. Lu par `spellLandsOn`. */
  niRequired?: number;
  /** Le Sort est parti sans Test, au DR de son objet : `target` est nulle, et `roll`, tiré pour un Projectile seul, n'en donne que la
   *  Localisation. ADE II 21 l.457, l.463 */
  sansTest?: true;
  /** Lancé par la « Puissance totale » d'une Incantation Critique (`applyFullPower`). LDB 46 l.31 ; VDM 10 l.55 ; CRB 070 l.16 */
  puissanceTotale?: true;
  /** NI du Sort dont le lancement n'exige aucun NI (parchemin, objet) : seuil de sa Surincantation. LDB 47 l.17 */
  niDeReference?: number;
  /** DR que les Talents du lanceur ajoutent à son surplus de Surincantation (`surplusDesTalents`). HEPG 38 l.21 */
  surplusDuTalent?: number;
  /** Modificateur de DR le plus fort du TALENT Résistance à la Magie dans la ZONE des cibles de ce
   *  lancement (`LDB 10 l.1022`) — posé par le site qui connaît la zone (state), lu par
   *  `spellDRModFor`/`evaluateMissile`. Absent = la cible est sa propre zone. */
  zoneSpellDRMod?: number;
  /** Modificateur de DR que la Résistance à la Magie des cibles a déjà mis dans `sl` (`resistanceAuTest`). CRB 115 l.174 ;
   *  CRB 021 l.394 */
  resistance?: number;
}

/** L'état magique où se joue un Test : celui du lieu, ce que la cible désignée ôte au Test d'Incantation
 *  (`lignesDeResistance`), et ce que la foule du Domaine donne au Test ou lui ôte (`apportDeLaFoule`). VDM 85 l.16 ;
 *  CRB 115 l.174 ; CRB 021 l.394 ; EER 084 l.453 ; TT 11 l.21-22 */
export type MagieDuTest = MagicEnvironment & { resistance?: readonly LigneDeDR[]; foule?: readonly LigneDeDR[] };

/**
 * NIVEAU D'INCANTATION EFFECTIF d'un Sort au moment de sa résolution — SITE UNIQUE de lecture du NI.
 * Le NI imprimé traverse les modificateurs du LIEU (`environmentNIMods`), ceux du porteur (`niModsDuPorteur`), ceux
 * que l'appelant apporte (breuvage, support de lecture, Activité), puis la réserve de Focalisation du lanceur
 * (`reserveDeFocalisation`) quand elle baisse le NI — `effectiveCastingNumber` fait toute l'arithmétique. Le NI IMPRIMÉ de départ
 * est celui de la parenthèse quand le lanceur est fourni et que le Rituel lui ouvre sa valeur
 * réduite (`VDM 12 l.40`, `ritualReduction`) : c'est une autre valeur de BASE, pas un
 * modificateur — la clause vise les Domaines du LANCEUR, là où `CastingNumberSubject.domain`
 * porte celui du SORT. Absent sans NI chiffré : une Prière, ou un Sort que refusent `refusDIncanter` et
 * `refusDeFocalisation`. LDB 40 l.13 ; VDM 12 l.207, l.260, l.350 ; VDM 98 l.37
 */
export function castingNumberOf(
  spell: SpellLike,
  env: MagicEnvironment,
  niMods: readonly CastingNumberMod[] = [],
  caster: Combatant | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
): number | undefined {
  const reserve = caster && politiqueDIncantation('reserve', cat) !== 'parVentAuDr' ? reserveDeFocalisation(caster, spell, env, cat, niMods) : 0;
  return niDuSort(spell, env, reserve > 0 ? [...niMods, modDeReserve(reserve)] : niMods, caster, cat);
}

/** NI de `spell` tel que `caster` le lance, sans sa réserve de Focalisation : cible de la Focalisation
 *  (LDB 46 l.133, l.135) et NI à dissiper (LDB 46 l.161). Lu au grimoire quand seul le grimoire le
 *  lui ouvre (LDB 47 l.21), depuis l'entrée du catalogue : `spell` peut déjà porter ce NI doublé ; il porte seul celui qu'elle n'imprime pas (VDM 12 l.207). Un Sort lu sur un
 *  parchemin garde le sien (LDB 46 l.161). Les `niMods` du lancement (Activité, VDM 13 l.13) s'appliquent en
 *  dernier. Le grimoire y passe avant le lieu, comme à l'Incantation, qui reçoit de l'appelant un sort au NI déjà doublé. */
export function niSansFocalisation(spell: SpellLike, caster: Combatant, env: MagicEnvironment, cat: Catalogue = catalogueDuProcessus(), niMods: readonly CastingNumberMod[] = []): number | undefined {
  const catalogue = spell.id === undefined || spell.lecture ? undefined : entreeDe('spells', spell.id, cat);
  return catalogue && catalogue.cn !== null && canCastFromGrimoire(caster, catalogue, cat)
    ? niDuSort(catalogue, env, niMods, caster, cat, niModsAuLivre(carriedGrimoire(caster, catalogue.id, cat), cat))
    : niDuSort(spell, env, niMods, caster, cat);
}

/** VDM 10 l.133 */
function modDeReserve(reserve: number): CastingNumberMod {
  return {
    delta: -reserve,
    min: 0,
    source: { book: 'VDM', page: 22 },
  };
}

/** Le NI imprimé de `spell` sous les modificateurs `support`, ceux du lieu (le moins favorable de ses Vents, HEPG 37 l.7),
 *  puis `niMods` et ceux de `caster` (`niModsDuPorteur`). */
function niDuSort(spell: SpellLike, env: MagicEnvironment, niMods: readonly CastingNumberMod[], caster: Combatant | undefined, cat: Catalogue, support: readonly CastingNumberMod[] = []): number | undefined {
  const subject: CastingNumberSubject = {
    id: spell.id,
    domain: domaineAssocie(caster ? auDomaineDuLancement(caster, spell, cat) : spell, cat),
    commun: spell.commun,
    kind: spell.isRitual ? 'rituel' : 'sort',
    chaosMagic: estMagieDuChaos(spell, caster, cat),
  };
  const printed = (caster ? ritualReduction(caster, spell, cat)?.cn : undefined) ?? spell.cn;
  if (printed === null) return undefined;
  const lieu = castInfoIsPrayer(spell) ? [] : environmentNIMods(env, cat);
  const ensuite = [...niMods, ...(caster ? niModsDuPorteur(caster, spell, subject, cat) : [])];
  return Math.max(...(spell.ventsDeMagie ?? [subject.domain]).map((domain) => effectiveCastingNumber(printed, subject, [
    ...[...support, ...lieu].filter((m) => castingNumberScopeMatches(m.scope, { ...subject, domain })).map((m) => ({ ...m, scope: undefined })),
    ...ensuite,
  ])));
}

/** Les modificateurs de NI que porte `c` (op passive `castingNumberMod`), les Domaines de leur portée étendus à ceux que
 *  sert un objet lié à l'un d'eux (`sertLeDomaine`) ; un objet sans Domaine nommé sert celui du lancement, s'il est pratiqué. Ceux
 *  d'un Rituel d'Arcane, déjà jugés sur les Domaines qui l'ouvrent (`arcaneDomainsOf`) : tous sous la portée `commun`,
 *  sinon ceux que pratique `c`. Aucun au Sort qu'il lit au grimoire, des deux mains. LDB 47 l.21 ; VDM 73 l.11, VDM 76 l.26 ; CRB 070 l.397 ; CRB 099 l.9, l.20 */
function niModsDuPorteur(c: Combatant, spell: SpellLike, subject: CastingNumberSubject, cat: Catalogue): CastingNumberMod[] {
  const pratiques = domainesPratiques(c, cat);
  const portes = passiveMods(c, cat, pratiques.find((d) => d === subject.domain)).flatMap(({ op }) => {
    if (op.op !== 'castingNumberMod') return [];
    const { scope, ...mod } = op.modificateur;
    const domains = scope?.domains && collectionDuCatalogue('domains', cat).map((d) => d.id).filter((id) => scope.domains!.some((lie) => sertLeDomaine(lie, id, cat)));
    return [scope ? { ...mod, scope: { ...scope, ...(domains ? { domains } : {}) } } : op.modificateur];
  });
  const rituel = portes.length && spell.id !== undefined ? entreeDe('spells', spell.id, cat) : undefined;
  if (rituel && canCastFromGrimoire(c, rituel, cat)) return [];
  if (!rituel?.ritual || rituel.famille !== 'arcane') return portes;
  const admis = arcaneDomainsOf(rituel, cat);
  const ouvrants = pratiques.filter((d) => !admis || admis.includes(d));
  return portes
    .filter(({ scope }) => [null, ...(scope?.commun && admis ? admis : ouvrants)]
      .some((domainId) => castingNumberScopeMatches(scope, { ...subject, domain: domainId, commun: admis === null })))
    .map((mod) => ({ ...mod, scope: undefined }));
}

/** Ce dont `caster` multiplie l'`axe` de son Sort `spell` (op passive `multiplieLesSorts`), 1 sans multiplicateur ou pour
 *  une Prière. ADE II 21 l.440, l.446 */
export const facteurDesSorts = (caster: Combatant, spell: { famille?: string }, axe: Extract<OpPassive, { op: 'multiplieLesSorts' }>['axe'], cat: Catalogue): number =>
  overcastSourceOf(spell) !== 'arcane' ? 1
    : passiveMods(caster, cat).reduce((f, { op }) => (op.op === 'multiplieLesSorts' && op.axe === axe ? f * op.facteur : f), 1);

/**
 * Famille de Test servie par `withCastTestDRMods` :
 *  - `incantation` — « Pour lancer un Sort, effectuez un Test de Langue (Magick) » (LDB 46 l.22-24),
 *    et son homologue de Prière (LDB 40) ;
 *  - `focalisation` — « Pour focaliser la magie pour un Sort, effectuez un Test étendu de
 *    Focalisation » (LDB 46 l.133) ;
 *  - `dissipation` — « Effectuez un Test opposé de Langue (Magick) » du Contre-sort (LDB 46 l.159) :
 *    aucun Sort n'y est incanté.
 * Le lieu les lit par `testAuLieu` (VDM 84-93).
 */
export type CastTestKind = 'incantation' | 'focalisation' | 'dissipation';

/** Contexte d'un Test de la famille Incantation : ses modificateurs de DR, et ce que son estimation (`castLandProbability`,
 *  `roundsDeFocalisationAttendus`, `noyau/progresEtendu.ts`) lit du jet qu'elle énumère. Comme pour `resolveCasting`, tout vient de l'APPELANT : le moteur
 *  pur ne connaît ni la scène, ni la météo, ni le lieu. */
export interface CastTestModsContext {
  /** Le Sort incanté ou focalisé. Absent en `dissipation`. */
  spell?: SpellLike | null;
  /** Magie des mers (MDG 11 l.7-15). */
  sea?: { atSea?: boolean; wind?: string | null };
  /** État magique du LIEU, lu par `lignesDuLieu` : ce que chaque phénomène apporte, sous la règle optionnelle que sa
   *  donnée désigne ; rien pour une Prière. Avec lui, la Résistance à la Magie de la cible désignée. VDM 85 l.16 ;
   *  EER 040 l.15 ; EER 084 l.7-423 ; CRB 115 l.174 */
  env: MagieDuTest;
  /** Le Sort que ce Test dissipe. */
  dissipe?: SpellLike & Pick<SpellData, 'effects'>;
  /** Le Sort que ce Test dissipe vise-t-il le jeteur ? VDM 33 l.39 */
  vise?: boolean;
  /** Ce que teste la dissipation (`voieDuContreSort`) ; absent, Langue (Magick). */
  teste?: CeQueTeste | SujetContextualise;
  difficulty?: Difficulty;
  /** Modificateur ponctuel du jet : LDB 43 l.145 ; LDB 48 l.201, l.686 ; LDB 46 l.182-192. */
  extraMod?: number;
  /** Modificateurs de NI apportés par le PORTEUR (`resolveCasting`). */
  niMods?: readonly CastingNumberMod[];
  /** Le Soutien du lanceur, que son estimation compte. LDB 12 l.187-200 ; CRB 024 l.144 */
  soutien?: SupportDetail;
  /** La chance que le Contre-sort attendu laisse aboutir cette incantation réussie, que son estimation compte. LDB 46 l.159 */
  passeLeContreSort?: (incante: CastResult) => number;
}

/** Les robes de sorcier que porte `c`, chacune avec le Domaine auquel elle est liée. VDM 72 l.19-21 */
const robesPortees = (c: Combatant, cat: Catalogue): { robe: ItemInstance; domaine: string }[] => (c.items ?? []).flatMap((robe) => {
  const domaine = domaineDeLObjet(robe, cat);
  return domaine !== undefined && isWearable(robe, cat) && isHeld(c, robe) ? [{ robe, domaine }] : [];
});

/** `c`, sans la robe du Domaine de `spell`, n'est pas vêtu de façon appropriée au Vent qu'il attire (règle `magie-tenue-du-vent`) ;
 *  un Domaine sans Vent n'attend aucune tenue. LDB 46 l.153 ; VDM 72 l.21 */
export function sansLaTenueDuVent(c: Combatant, spell: SpellLike, cat: Catalogue): boolean {
  const d = spell.domain && entreeDe('domains', spell.domain.id, cat);
  return !!d?.windModifiers && regleActive('magie-tenue-du-vent', cat) === true && !robesPortees(c, cat).some((r) => sertLeDomaine(r.domaine, d.id, cat));
}

/** Le DR que la règle `repousser-les-vents` donne à la tenue `cle`. LDB 46 l.153 ; VDM 72 l.19 */
export const drDeTenue = (cle: RangeeDe<'repousser-les-vents'>, cat: Catalogue): number =>
  garanti(rangeeDeRegle('repousser-les-vents', cle, cat)?.dr, cle, 'rangée en DR de la règle « repousser-les-vents »');

/** La robe que porte `c`, Sorcier de Collège, de village ou dissident (un Domaine arcanique qui n'est ni sombre ni celui
 *  d'un peuple), liée à un Domaine qu'il ne pratique pas ni ne canalise (`sertLeDomaine`) ; `undefined` sans elle. VDM 72 l.19 */
export function robeDUnAutreDomaine(c: Combatant, cat: Catalogue): ItemInstance | undefined {
  const pratiques = domainesPratiques(c, cat);
  const vise = pratiques.some((id) => {
    const d = entreeDe('domains', id, cat);
    return !!d?.arcane && !d.dark && !d.onlyGroups;
  });
  return vise ? robesPortees(c, cat).find((r) => !pratiques.some((d) => sertLeDomaine(r.domaine, d, cat)))?.robe : undefined;
}

/** La règle de `sansMalepierre` qui vise `c` : celle dont il porte le Groupe. CRB 070 l.139 */
const regleDeMalepierre = (c: Combatant, cat: Catalogue): EntreeDuDataset<'regles'>['sansMalepierre'] => {
  const regle = entreeDe('regles', 'incantation', cat)?.sansMalepierre;
  return regle && groupMatch(regle.groupe, groupesDe(c, cat), cat) ? regle : undefined;
};

/** Ce que coûte à `caster` l'Incantation ou la Focalisation de `spell` sans morceau de malepierre à réserve ; rien pour une
 *  Prière. CRB 070 l.139 */
export function sansSaMalepierre(caster: Combatant, spell: SpellLike, cat: Catalogue): LigneDeDR[] {
  const regle = regleDeMalepierre(caster, cat);
  if (!regle || castInfoIsPrayer(spell) || malepierreItemOf(caster)) return [];
  return [{ label: t('incantation.dr.sansMalepierre'), dr: regle.dr, famille: 'circonstance', ref: { category: 'groups', id: regle.groupe } }];
}

/** `c` use-t-il de la malepierre sans qu'elle compte pour lui comme Influence corruptrice ? CRB 070 l.139 */
export const maitriseLaMalepierre = (c: Combatant, cat: Catalogue): boolean =>
  c.creatureId !== undefined && !!regleDeMalepierre(c, cat)?.accomplis.some((id) => id === c.creatureId);

/** Est-ce un Test de Langue (Magick) ? LDB 46 l.22-24 */
export const estLangueMagick = ({ skill }: Pick<CeQueTeste, 'skill'>): boolean => {
  const { skill: magick } = incantationArcane();
  return skill?.id === magick.id && skill.spec === magick.spec;
};

/** Le Test `joue` tel que le lit le lieu, sur ce que teste `teste` ; absent, Langue (Magick). EDO 21 l.25 ; DPG 34 l.219 ; LDB 47 l.15 */
export const testAuLieu = (joue: CastTestKind, teste?: Pick<CeQueTeste, 'skill'>): TestAuLieu =>
  ({ joue, langueMagick: joue !== 'focalisation' && (!teste || estLangueMagick(teste)) });

/** Ce que le Vent du Sort `lance` ajoute à un Test : la mer, la rubrique de son Domaine et le lieu, sous le prisme de celui-ci
 *  (`sousLePrisme`), qui lit aussi les Vents `focalisation` que teste une Focalisation. MDG 11 l.11-15 ; VDM 21 l.154-166 ; VDM 23 l.25-33 ; VDM 85 l.16 */
export function lignesDuVent(caster: Combatant, lance: SpellLike | null, kind: CastTestKind, part: 'toujours' | 'porteur' | 'reussite', ctx: CastTestModsContext, focalisation: readonly string[], cat: Catalogue): LigneDeDR[] {
  const sort = lance && sousLePrisme(lance, ctx.env);
  const lieu = part === 'porteur' ? [] : lignesDuLieu({ ...sort, focalisation }, testAuLieu(kind, kind === 'incantation' && lance ? castInfo(lance) : ctx.teste), part, ctx.env, caster, cat);
  if (part !== 'toujours') return lieu;
  const mer = !sort ? 0 : kind === 'focalisation'
    ? domainSeaFocalisationDR(sort, !!ctx.sea?.atSea, cat)
    : domainSeaIncantationDR(sort, !!ctx.sea?.atSea, ctx.sea?.wind, cat);
  const vent = lance && sort && kind !== 'dissipation' ? domainWindDR(lance, kind, ctx.env.circonstances, cat, sort) : 0;
  const accessible = kind === 'incantation' && ventToujoursAccessible(caster, lance?.domain?.id, cat); // HEPG 38 l.21
  const domaine = sort?.domain && { category: 'domains', id: sort.domain.id };
  const nomDuVent = ventDuDomaine(sort?.domain?.id, cat) ?? '';
  return [
    ...(mer && !(accessible && mer < 0) ? [{ label: t('incantation.dr.mer', { vent: nomDuVent }), dr: mer, famille: 'circonstance' as const, ref: domaine }] : []),
    ...(vent && !(accessible && vent < 0) ? [{ label: t('incantation.dr.vent', { vent: nomDuVent }), dr: vent, famille: 'circonstance' as const, ref: domaine }] : []),
    ...lieu,
  ];
}

/** Ce que gagne un Sort du Vent `domaine` au lieu : la somme de ses lignes d'Incantation et de Focalisation, et un de plus quand la mer
 *  double sa Focalisation. MDG 11 l.15 ; VDM 21 l.154-166 */
export function faveurDuVent(caster: Combatant, domaine: string, ctx: CastTestModsContext, cat: Catalogue): number {
  const sort = { domain: { id: domaine } } as SpellLike;
  const lignes = (['incantation', 'focalisation'] as const).flatMap((kind) => (['toujours', 'reussite'] as const).flatMap((part) => lignesDuVent(caster, sort, kind, part, ctx, kind === 'focalisation' ? [domaine] : [], cat)));
  return sommeDesModificateursDR(lignes) + (domainSeaFocalisationDoubled(sousLePrisme(sort, ctx.env), !!ctx.sea?.atSea, cat) ? 1 : 0);
}

/** Le Sort `spell` au Domaine où `caster` le lance (`auDomaineDuLancement`), sous le prisme du lieu `env` (`sousLePrisme`) : celui dont
 *  il subit la magie des mers. MDG 11 l.7-15 ; VDM 21 l.154-166 */
export const auVentDuLieu = <S extends SpellLike>(caster: Combatant, spell: S, env: MagicEnvironment, cat: Catalogue): S =>
  sousLePrisme(auDomaineDuLancement(caster, spell, cat), env);

/** Ce qu'une Focalisation critique donne : le Sort lançable au prochain Round, ou un bonus de DR. LDB 46 l.139 ;
 *  VDM 10 l.145 ; CRB 070 l.63 */
export function critiqueDeFocalisation(cat: Catalogue = catalogueDuProcessus()): 'lancable' | 'bonus' {
  return politiqueDIncantation('reserve', cat) === 'parSort' ? 'lancable' : 'bonus';
}

/** Une Focalisation critique impose-t-elle une Incantation Imparfaite ? LDB 46 l.139 ; VDM 10 l.145 ; CRB 070 l.63 */
export const focalisationCritiqueImparfaite = (cat: Catalogue = catalogueDuProcessus()): boolean => politiqueDIncantation('reserve', cat) !== 'parVentAuDr';

/** DR accumulé après une Focalisation Critique (`critiqueDeFocalisation`). LDB 46 l.139 ; VDM 10 l.145 ; CRB 070 l.63 */
export function focusCriticalDR(caster: Combatant, dr: number, ni: number, cat: Catalogue = catalogueDuProcessus()): number {
  return critiqueDeFocalisation(cat) === 'bonus'
    ? dr + bonusDe(caster, 'force-mentale', undefined, cat)
    : Math.max(dr, ni);
}

/** Franchissements de Round que vit une réserve aboutie, comme Distraire (LDB 10 l.362) : LDB 46 l.133, l.139 ;
 *  aucune borne pour la réserve d'un Vent (VDM 10 l.131, l.137 ; CRB 070 l.59). */
export function roundsDeReserveAboutie(cat: Catalogue = catalogueDuProcessus()): number | undefined {
  return politiqueDIncantation('reserve', cat) === 'parSort' ? 2 : undefined;
}

/** `c` tient-il une réserve que ses Rounds ne comptent pas (`roundsDeReserveAboutie`) : hors combat, un Round passé sans focaliser
 *  la rompt. VDM 10 l.139-141 ; CRB 070 l.59 */
export const reserveSansBorne = (c: Combatant, cat: Catalogue): boolean => (c.focus?.dr ?? 0) > 0 && roundsDeReserveAboutie(cat) === undefined;

/** Le DR qu'ajoute au Test de Langue (Magick) de dissiper son PROPRE Sort. VDM 10 l.186 ; CRB 070 l.155 */
export function dispelOwnSpellDR(ownSpell: boolean, cat: Catalogue = catalogueDuProcessus()): number {
  return ownSpell ? politiqueDIncantation('drDeSonPropreSort', cat) : 0;
}

/** Malepierre (`LDB 46 l.176` : « Un Sorcier utilisant une malepierre pour Incanter ou Focaliser
 *  double son DR pour les Tests appropriés ») : double tout DR obtenu à un Test d'Incantation OU de
 *  Focalisation tant que la réserve de NI n'est pas épuisée (`malepierreReserveOf`). Point de lecture UNIQUE du delta — renvoie le DR bonus à AJOUTER au DR
 *  déjà obtenu (0 = réserve à 0). */
export function malepierreDR(dr: number, chargesRemaining: number): number {
  return chargesRemaining > 0 && dr > 0 ? dr : 0;
}

/** Réserve de NI restante d'un morceau de malepierre après un Test qui vient de bénéficier de
 *  `malepierreDR` (`VDM 10 l.165` : « garder une trace du nombre de NI qu'un morceau de malepierre
 *  peut apporter avant qu'il ne soit entièrement consommé »). Plancher à 0, jamais négatif.
 *  `ratePerDR` (NI consommés par point de DR bonus accordé) : le corpus (`VDM 10 l.163-165`) ne
 *  fixe AUCUNE formule de consommation — seule l'équivalence `1 g = 20 NI` (`niPerGram`) est RAW.
 *  Taux arbitraire, sorti en DONNÉE (`TrappingData.niConsumedPerDR`/`maison`), défaut 1. */
export function malepierreCharge(chargesRemaining: number, dr: number, ratePerDR = 1): number {
  return Math.max(0, chargesRemaining - malepierreDR(dr, chargesRemaining) * ratePerDR);
}

/** Objet PORTÉ par `c` apportant une réserve de NI ENCORE DISPONIBLE — reconnu par sa DONNÉE
 *  (réserve déjà entamée `ItemInstance.niReserve`, ou réserve initiale `ItemInstance.niPerGram` encore
 *  intacte), JAMAIS par id. Une pierre à réserve ÉPUISÉE (`niReserve <= 0`) est IGNORÉE ici : elle ne
 *  masque plus indéfiniment une seconde pierre intacte portée par le même combattant. `undefined` =
 *  aucun objet de ce type porté, ou tous épuisés. */
export function malepierreItemOf(c: Combatant): ItemInstance | undefined {
  return objetsAuMonde(c).find((it) => {
    if (it.destroyed) return false;
    const reserve = it.niReserve ?? it.niPerGram;
    return reserve != null && reserve > 0;
  });
}

/** Réserve de NI ACTUELLE du premier objet malepierre encore disponible porté par `c` (0 = aucun
 *  objet porté, ou tous épuisés). Malepierre épuisable : réserve comptée en NI
 *  (`ItemInstance.niReserve`, à défaut sa réserve initiale `ItemInstance.niPerGram` — `VDM 10 l.165`,
 *  `CRB 070 l.135`). Sinon (`LDB 46 l.176`) : `Infinity` tant qu'un objet est porté. Point de lecture UNIQUE du bonus. */
export function malepierreReserveOf(c: Combatant, cat: Catalogue = catalogueDuProcessus()): number {
  const it = malepierreItemOf(c);
  if (!it) return 0;
  if (!politiqueDIncantation('malepierreEpuisable', cat)) return Infinity;
  return it.niReserve ?? it.niPerGram ?? 0;
}

/** Décrémente la réserve de NI de l'objet malepierre porté par `c`, du DR consommé CE Test/Round
 *  (`CastResult.malepierreConsumed` / `drDuJetDeFocalisation`). No-op pour une malepierre inépuisable
 *  (`LDB 46 l.176`), si aucun objet n'est porté ou si aucun bonus n'a été consommé. `VDM 10 l.165` ; `CRB 070 l.135`.
 *  Seul point d'ÉCRITURE de la réserve. */
export function consumeMalepierre(c: Combatant, drConsumed: number | undefined, cat: Catalogue = catalogueDuProcessus()): void {
  if (!drConsumed) return;
  if (!politiqueDIncantation('malepierreEpuisable', cat)) return;
  const it = malepierreItemOf(c);
  if (!it) return;
  const before = it.niReserve ?? it.niPerGram ?? 0;
  it.niReserve = malepierreCharge(before, drConsumed, it.niConsumedPerDR ?? 1);
}

/** `fait` trahirait-il un commandement du dieu de `c`, ou d'un dieu qui le garde ? LDB 40 l.25-31 ; LDB 41 l.76 */
export const reprouve = (c: Combatant, fait: FaitAccompli, cat: Catalogue): boolean =>
  [culteDe(c, cat), ...gardesDesCommandements(c).map(({ dieu }) => dieu)].some((dieu) => commandementsTrahis(c, dieu, fait, cat).length > 0);

/** Le port de l'arme à la forme `forme`, tel que les commandements le jugent. */
export const portDeLaForme = ({ weapon, group }: ConjureForm): FaitAccompli => portDe([{ trappingId: weapon, subType: group }]);

/** La forme que `ops`, joués par `lanceur`, donnent à l'arme qu'ils invoquent tant qu'il n'en règle pas une autre : la première que
 *  ni son dieu ni une garde ne réprouve, sinon la première ; aucune quand ils n'en laissent pas choisir. LDB 47 l.319 ; LDB 40 l.25-31 */
export function formeParDefaut(lanceur: Combatant, ops: readonly GameOp[], cat: Catalogue): { formeChoisie?: string } {
  const invoquee = ops.find((o) => o.op === 'grantWeapon' && 'chooseForm' in o && o.chooseForm);
  if (invoquee?.op !== 'grantWeapon') return {};
  const formes = conjureFormOptions(lanceur, cat, invoquee.formesDe);
  return { formeChoisie: (formes.find((f) => !reprouve(lanceur, portDeLaForme(f), cat)) ?? formes[0]).weapon };
}
