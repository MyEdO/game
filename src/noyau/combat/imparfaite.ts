import { acteursPlaces } from '../revelation';
import { lierLesTirages } from '../../engine/tiragesDeFlow';
import { libelleDeLEntite } from '../codex/mots/noms';
import { groupesDe, groupMatch } from '../../engine/groups';
import type { Get, Set as SetFn } from '../flowTypes';
import type { PendingMiscastStep } from '../pendings/incident';
import type { CascadeStep } from '../pendings/cascade';
import type { LancerDuSort, SortJoue } from '../pendings/coup';
import type { Combatant, EffectSource, AireDEffet } from '../../engine/types';
import { t as tr } from '../../i18n';
import type { Applique } from '../../engine/faits';
import { campAdvantageHooks } from './advantagePool';
import { featuresOf, lanceDeuxFois } from '../../engine/combatFeatures/dispatch';
import { traitALaCapacite } from '../../engine/traits/dispatch';
import { doublesImparfaits, prendUnComposant, contrecoupsDuSort } from '../../engine/canauxDeMagie';
import type { CastResult } from '../../engine/magic';
import { valeurSansTirage } from '../../engine/formule';
import { aUnePasseDuLanceur } from '../../engine/marcheDuFlux';
import { evalCondition } from '../../engine/conditionsDuFlux';
import { spellFlowFor } from '../../engine/flowCore';
import { combatConditionCtx } from './flowEval';
import { faitsDuLieu } from '../faitsDuLieu';
import { applyOps } from '../../engine/ops';
import { presagesDuSort } from '../../engine/optionsDuLancement';
import { jouerDesOps } from '../effets/ops';
import { actorIn } from '../monde/combatants';
import { hebergerLesCibles } from '../combatPlacement';
import type { GameOp } from '../../data/schemas/grammaire/mecanique/typesDesOps';
import type { FormuleSansTirage } from '../../engine/ops/formules';
import { gainCorruption, crochetsDeCorruption } from '../corruptionFlow';
import { recoitLaCorruption } from '../../engine/corruption';
import { domaineDuLancement } from '../../engine/grimoire';
import { politiqueDIncantation } from '../../engine/politiqueDIncantation';
import { rollMiscast, miscastTableId, LIBELLE_DE_GRAVITE } from '../../engine/miscast';
import { isDoubleRoll } from '../../engine/tests';
import { isInanimate } from '../../engine/structures';
import { campOf, effectivelyHostile } from '../../engine/relations';
import { isRation } from '../../engine/items/inventaire';
import { crochetDuSol } from '../objetsAuSol';
import { crochetsDeBlessure } from './perteHorsCoup';
import { issueDeMarge } from '../../engine/issueDeTest';
import { entreeDe } from '../../data/schemas/catalogue/catalogue';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { combatStakeRef } from '../../data/schemas/catalogue/enjeuDeCascade';
import { echelleDe } from '../../geometry/grid';
import { bordQuiSepare } from '../monde/shipPostes';
import { chiffresDuLieu } from '../../engine/magicEnvironment';
import { chiffresDesContrecoups, epargnerLaCorruption, suitesDuDe } from '../../engine/contrecoup';
import type { ContrecoupEnJeu, ZoneDuContrecoup } from '../../engine/contrecoup';
import { magieDuLieu } from '../magieDuLieu';
import { porteeEnCases } from '../../engine/grid';
import { emitCombatEvent } from '../combatEvents';
import { combatantsWithinRadius } from '../monde/combatGeometry';
import { figerLeTerme, litLeTerme } from '../verdictsDInterlude/cibles';
import { runCombatFlow } from './triggeredTest';
import { gardeDeDeuxJets, tableStep } from '../etapesATable';
import type { TableSpec } from '../etapesATable';
import type { BuiltCascadeStep } from '../stepBrand';
import type { EntreeDuJournal } from '../../engine/journal';
import type { SpellData } from './arme';
import { regimeDuSort } from './gratuites';
import { castNearCorruption } from './contagionsDeFin';
import { choixDuLanceur } from './surincantation';
import { optionDeDepart, couvertsHorsCombat, objetEnJeu, objetsQueViseLeSort, SANS_PALIER } from './incantation';
import { ciblesDesignables, poserApresLeLancer, poserLaZoneDuSort } from './apresLeLancer';
import {
  lierLesDesDuSort,
  sourceDuSort,
  filtreHorsPoseDuSort,
  agitApresSaPose,
  centreDirectDeLaZone,
  aireDuSort,
  dureeDuLancer,
  runCastFlow,
  ctxDuLancer,
} from './lancer';
import type { TestAuLieu } from '../../engine/magicEnvironment';

/** Les options d'`applyMiscast` d'une Imparfaite née du Test `test` de `caster` sur `spell` (`regimeDuSort`). */
export const optionsDuContrecoup = (caster: Combatant, spell: SpellData, test: 'incantation' | 'focalisation', composant: boolean, cat: Catalogue) =>
  regimeDuSort(caster, contrecoupsDuSort(caster, spell, test, cat), spell, composant, cat);

/** Ce que coûte à `caster` le dé `test` du Test `au` lieu sous `contrecoups` (`suitesDuDe`) : les chiffres de ses Vents, ceux du lieu
 *  et ceux d'une Influence corruptrice proche, aucun sans dé. LDB 46 l.92 ; EDOC 100 l.5-7, EDOC 101 l.13 */
export function suitesDuTest(
  get: Get, caster: Combatant, au: TestAuLieu, contrecoups: readonly ContrecoupEnJeu[], test: Parameters<typeof suitesDuDe>[0], sansDe = false,
): ReturnType<typeof suitesDuDe> {
  const cat = get().catalogue;
  const { chiffres } = politiqueDIncantation('influenceCorruptrice', cat);
  const impose = sansDe || !isDoubleRoll(test.roll) ? undefined : doublesImparfaits(caster, cat);
  return suitesDuDe(impose ? { ...test, impose } : test, contrecoups, sansDe ? [] : [
    ...chiffresDesContrecoups(contrecoups), ...chiffresDuLieu(magieDuLieu(get(), caster), au, cat),
    ...(chiffres && castNearCorruption(get, caster) ? [{ chiffres, source: { kind: 'regle' as const, id: 'incantation' } }] : []),
  ]);
}

/** Ceux que touche la zone `zone` du contrecoup de `caster`, lui compris. EDOC 100 l.7 */
function dansLaZoneDuContrecoup(get: Get, set: SetFn, caster: Combatant, { radiusM: rayon, onlyGroups }: ZoneDuContrecoup): readonly Combatant[] {
  const cat = get().catalogue;
  return hebergerLesCibles(get, set, autourDe(get, caster, valeurSansTirage(rayon, caster, cat), (c) =>
    !c.dead && (!onlyGroups || onlyGroups.some((g) => groupMatch(g, groupesDe(c, cat), cat)))).vises);
}

/** Les options d'`applyMiscast` propres au tirage dû par le dé : ceux qui le subissent avec `caster`. EDOC 100 l.7 */
export const sujetsDuTirage = (get: Get, set: SetFn, caster: Combatant, zone: ZoneDuContrecoup | undefined): Pick<OptionsDeLImparfaite, 'sujets'> =>
  (zone ? { sujets: dansLaZoneDuContrecoup(get, set, caster, zone).map((c) => c.id) } : {});

/** Joue ce que le dé du Test coûte à `caster` ou à ceux de leur zone, moins `epargne` Points de Corruption pour `caster`,
 *  et rend ce qu'il en reste. EDOC 100 l.5-7, EDOC 101 l.13 ; TOS 27 l.13, l.33 */
export function jouerLesOpsDuDe(get: Get, set: SetFn, caster: Combatant, suites: ReturnType<typeof suitesDuDe>['ops'], epargne = 0): number {
  let reste = epargne;
  for (const { ops, zone, source } of suites) {
    const label = libelleDeLEntite(source, get().catalogue);
    for (const cible of zone ? dansLaZoneDuContrecoup(get, set, caster, zone) : [caster]) {
      const dus = cible.id === caster.id ? epargnerLaCorruption(ops, reste) : undefined;
      if (dus) reste = dus.reste;
      runCombatFlow({ get, set, target: cible, caster, label, opsCtx: { auteurId: null, label, source } }, { kind: 'effet', effet: { type: 'ops', on: 'target', ops: dus?.ops ?? ops } });
    }
  }
  return reste;
}

/** Le Domaine que lisent les rangées à `domainTable` du contrecoup `ctx` de `caster` : celui où il lance le Sort. VDM 10 l.239 ;
 *  LDB 47 l.307 */
export function domaineDuContrecoup(caster: Combatant, ctx: Pick<PendingMiscastStep, 'sort'>, cat: Catalogue): string | undefined {
  const sort = ctx.sort && entreeDe('spells', ctx.sort, cat);
  return sort ? domaineDuLancement(caster, sort, cat) : undefined;
}

/** Joue sur le lanceur les ops que lui coûte son lancement, sous leur propre source. */
export function coutDuLancement(get: Get, set: SetFn, caster: Combatant, ops: GameOp[], source: EffectSource): EntreeDuJournal[] {
  return applyOps(caster, ops, {
    idNeuf: get().forgerUnId, caster, auteurId: caster.id, now: get().gameTime, source, catalogue: get().catalogue,
    ...crochetsDeCorruption(get, set), ...crochetsDeBlessure(get, set), ...campAdvantageHooks(get), ...crochetDuSol(get, set),
  });
}

/** Le lanceur à capacité `castingHunger` qui lance un Sort à composant sans en consumer un, et sans Vivres sur
 *  lui, perd 1 Blessure par NI du Sort (op `wounds`). ADE II 13 l.13 */
export function faimALIncantation(get: Get, set: SetFn, caster: Combatant, spell: SpellData, componentUsed: boolean, lines: EntreeDuJournal[]): void {
  if (spell.cn == null) return;
  const faim = componentUsed || !prendUnComposant(spell, get().catalogue) ? undefined : traitALaCapacite(caster, 'castingHunger', get().catalogue);
  if (!faim || (caster.items ?? []).some((i) => isRation(i, get().catalogue))) return;
  lines.push(...coutDuLancement(get, set, caster, [{ op: 'wounds', amount: spell.cn }], faim));
}

// ---------------------------------------------------------------------------
// Les tirages d'INCANTATION IMPARFAITE / COLÈRE en étapes à TABLE (#942 L6) — LDB 46 l.34-83 et
// LDB 40 l.52-86 ; les relances prescrites (l.54-55) sont des étapes INSÉRÉES.
// ---------------------------------------------------------------------------

/** DÉCLARATION de l'étape à TABLE d'une Imparfaite/Colère (dé à poser), sous l'`id` que l'appelant
 *  lui donne : une relance pousse une étape de plus dans la MÊME séquence, chacune avec son id. La
 *  déclaration se rend NUE (jamais mintée ici) — l'append la passe à `pushStep`, la relance de
 *  l'applier à l'insertion, par `etapeDImparfaite` : deux fenêtres différentes, un seul mint chacune. */
export function miscastTableSpec(caster: Combatant, ctx: PendingMiscastStep, id: string, cat: Catalogue): TableSpec {
  const colere = ctx.severity === 'colere';
  return {
    id,
    kind: 'tableDIncantationImparfaite', actorId: caster.id,
    icon: colere ? 'magie/puissance' : 'feu/explosif',
    label: tr(LIBELLE_DE_GRAVITE[ctx.severity]),
    // Le modificateur de l'étape, et le dé que lui lègue le débordement de la table d'en dessous. CRB 070 l.63, l.184
    table: {
      tableId: miscastTableId(ctx.severity, cat, ctx.sansRemplacement, ctx.table),
      ...(ctx.mod ? { mod: ctx.mod } : {}), ...(ctx.jetImpose != null ? { forcedRoll: ctx.jetImpose } : {}),
    },
    // Deux tirages de nature DIFFÉRENTE partagent ce `kind` d'étape : le contrecoup magique (LDB 46)
    // et la sanction divine (LDB 40, +10 par Point de Péché) ne mettent pas la même chose en jeu.
    stake: combatStakeRef(colere ? 'colere-des-dieux' : 'incantation-imparfaite-table', undefined, cat),
    incantationImparfaite: ctx,
    meta: { differeLaSuite: true },
  };
}

/** L'étape du tirage `spec` d'une Imparfaite de `caster`, doublée quand il lance deux fois le dé de cette gravité pour en
 *  garder un (`lanceDeuxFois`). Tout tirage de la table en part. CRB 021 l.17 */
export function etapeDImparfaite(get: Get, caster: Combatant, spec: TableSpec): BuiltCascadeStep | undefined {
  const gravite = spec.incantationImparfaite?.severity;
  const genre = gravite === 'mineure' ? 'imparfaiteMineure' : gravite === 'majeure' ? 'imparfaiteMajeure' : undefined;
  return genre && lanceDeuxFois(caster, genre, get().catalogue) ? gardeDeDeuxJets(get, spec, caster.id) : tableStep(spec);
}

/** Points de Péché pesant sur CE tirage : ceux d'avant le Test qui l'appelle (`peche`), sinon ceux du lanceur, à la Colère ;
 *  0 partout ailleurs (le moteur ne les ajoute qu'à la Colère). SOURCE UNIQUE lue par la table (`modVivant`,
 *  au moment du jet) ET par le moteur (à l'application). LDB 40 l.46 */
export function pecheDuTirage(caster: Combatant, { severity, peche }: Pick<PendingMiscastStep, 'severity' | 'peche'>): number {
  return severity === 'colere' ? peche ?? caster.sinPoints ?? 0 : 0;
}

export type OptionsDeLImparfaite = { suppressReveal?: boolean; componentDowngrade?: boolean; toutesMajeures?: true; sort?: string; mod?: number; targetIds?: string[]; divinite?: string; horsDuTest?: boolean; sansRemede?: true; domaineDesImparfaites?: string }
  & Pick<PendingMiscastStep, 'dr' | 'grimoire' | 'inscription' | 'corruptionParTirage' | 'epargneDeCorruption' | 'composantJusqua' | 'sujets' | 'sortSubi' | 'peche'>;

/** Ceux de `sujets` autres que `caster`. */
export const autresSujets = (caster: Combatant, sujets: readonly string[] | undefined): string[] | undefined => sujets?.filter((id) => id !== caster.id);

/** La Corruption que chaque jet sur une table d'Incantation Imparfaite coûte au lanceur, relances comprises. LDB 49 l.5 ; #4096 */
export function corruptionDuTirage(get: Get, set: SetFn, caster: Combatant, ctx: PendingMiscastStep): Applique {
  const due = Math.max(0, (ctx.corruptionParTirage ?? 0) - (ctx.epargneDeCorruption ?? 0));
  return due && recoitLaCorruption(caster, get().catalogue, true) ? gainCorruption(get, set, caster, due) : [];
}

/** Ceux que `compte` retient à `metres` de `centre`, et cette aire : les combattants du champ de bataille ; hors de lui, ceux de la
 *  scène autour de sa case (`acteursPlaces`), à défaut le groupe et lui. CRB 070 l.173, l.196, l.207, l.209 ; EDOC 100 l.7 */
export function autourDe(get: Get, centre: Combatant, metres: number, compte: (c: Combatant) => boolean): { vises: Combatant[]; aire?: AireDEffet } {
  const s = get(), { battle, scene, party } = s;
  const places = battle ? battle.combatants.map((c) => ({ acteur: c, place: c })) : scene ? acteursPlaces(s) : [];
  const pos = battle ? centre.pos : places.find(({ acteur }) => acteur.id === centre.id)?.place.pos;
  if (!pos) return { vises: (party.some((c) => c.id === centre.id) ? party : [...party, centre]).filter(compte) };
  const aire: AireDEffet = { ...pos, ...(centre.altitude ? { altitude: centre.altitude } : {}), rayon: porteeEnCases(metres, echelleDe(scene)) };
  const pool = places.map(({ place }) => place);
  const couverts = combatantsWithinRadius(scene, aire, aire.altitude, aire.rayon, pool, (c) => compte(c) && !bordQuiSepare(pool, centre, c, s.catalogue));
  return { vises: couverts.map((c) => places[pool.indexOf(c)].acteur), aire };
}

/** `spell` lancé par `caster`, les présents que lisent ses formules comptés à l'instant du lancer. DSLF 024 l.43 */
export function avecLesPresents(get: Get, caster: Combatant, spell: SortJoue): SortJoue {
  if (!litLeTerme(spell.effects, 'presents')) return spell;
  const presents = ({ radiusM }: { radiusM: FormuleSansTirage }): number =>
    autourDe(get, caster, valeurSansTirage(radiusM, caster, get().catalogue), (c) => !c.dead && !isInanimate(c) && c.id !== caster.id && (campOf(c) === 'neutre' || !effectivelyHostile(c, caster))).vises.length;
  return { ...spell, effects: figerLeTerme(spell.effects, 'presents', presents) };
}

/** Ce que `c` peut ajouter au résultat d'une Imparfaite Mineure, et le Talent qui le lui donne. CRB 021 l.342 */
export function reductionDImparfaite(c: Combatant, cat: Catalogue): { valeur: number; source: EffectSource } | undefined {
  const porteuse = featuresOf(c, cat).find(({ def }) => def.imparfaiteMineure !== undefined);
  return porteuse && { valeur: porteuse.def.imparfaiteMineure!, source: porteuse.ctx.source };
}

/** La rangée où la réduction de `caster` mène le tirage `table` d'une Imparfaite Mineure : `null` sous 01, `undefined` sans
 *  réduction ou tranchée déjà (`reductionTranchee`). CRB 021 l.342 */
export function rangeeReduite(caster: Combatant, ctx: PendingMiscastStep, table: NonNullable<CascadeStep['table']>, cat: Catalogue): string | null | undefined {
  const reduction = ctx.severity === 'mineure' && !ctx.reductionTranchee ? reductionDImparfaite(caster, cat) : undefined;
  if (!reduction || !table.result) return undefined;
  const mod = (ctx.mod ?? 0) + reduction.valeur;
  return table.result.roll + mod < 1 ? null
    : rollMiscast('mineure', 0, domaineDuContrecoup(caster, ctx, cat), { tableId: table.tableId, roll: table.result.roll, mod }, cat).tirage.rangee.id;
}

/**
 * Effet déclenché « sur une Imparfaite » (`onMiscast`) — dispatcher générique via le bus. Émis UNE
 * fois par ÉVÉNEMENT d'Imparfaite (une par appel réel ; le repli-composant qui absorbe tout retourne
 * AVANT). C'est le déclencheur qui le dicte, pas le nombre de dés : son libellé joueur est « Sur une
 * Imparfaite » (`noyau/codex/triggerLabels.ts`), et ses consommateurs (hooks de machinerie +
 * `effects` de donnée) réagissent à l'ÉVÉNEMENT, pas à chaque lancer d'une cascade de relances.
 * D'où l'émission au site d'`applyMiscast` et NON dans le dénouement : sous l'option « Dés fixés »,
 * une Multiplication d'infortune dénoue DEUX fois et sur-déclencherait. Inerte sans donnée. Un Sort de présage y attache un
 * symbole inversé à ses cibles (`presagesDuSort`). VDM 19 l.75
 */
export function emitMiscastTriggered(get: Get, set: SetFn, caster: Combatant, { sort, targetIds }: Pick<PendingMiscastStep, 'sort' | 'targetIds'>): EntreeDuJournal[] {
  const lines: EntreeDuJournal[] = [];
  emitCombatEvent('onMiscast', { get, set, battle: get().battle, self: caster, ...(sort === undefined ? {} : { triggerCtx: { sortLance: { id: sort } } }), sink: (entree) => lines.push(entree) });
  const presage = sort === undefined ? undefined : presagesDuSort(sort, get().catalogue)?.imparfaite;
  if (presage) for (const cible of targetIds?.length ? targetIds.flatMap((id) => actorIn(get(), id) ?? []) : [caster])
    lines.push(...jouerDesOps(get, set, cible, presage, { idNeuf: get().forgerUnId, auteurId: null, now: get().gameTime, source: { kind: 'sort', id: sort! }, catalogue: get().catalogue }));
  return lines;
}

/** Joue le Sort `lu` lancé au DR `sl` par `caster` sur `target`, sans option, ses dés tombés (`des`) : le
 *  Flow par le walker (`runCastFlow`), une passe par côté (`spellFlowFor`), puis sa zone. `voisins` : les autres cibles
 *  de sa ZdE. Rend les lignes du journal, l'incantation tue. */
export function jouerLeSortLance(get: Get, set: SetFn, caster: Combatant, target: Combatant, lu: SpellData, sl: number, des?: SortJoue['desDuSort'], voisins: readonly Combatant[] = []): EntreeDuJournal[] {
  const spell: SortJoue = { ...avecLesPresents(get, caster, choixDuLanceur(lu, optionDeDepart(get(), caster, target, lu))), ...(des ? { desDuSort: des } : {}) };
  if (lierLesDesDuSort(spell, caster, get().catalogue)) spell.effects = lierLesTirages(spell.effects, (de) => de); // les mêmes pour toutes les cibles
  const sourceSpell = sourceDuSort(get(), spell, caster, 0, get().catalogue);
  const affects = filtreHorsPoseDuSort(spell);
  const apresSaPose = agitApresSaPose(spell);
  const centreDirect = centreDirectDeLaZone(get, spell, caster, target);
  const cibles = apresSaPose ? [] : hebergerLesCibles(get, set, (couvertsHorsCombat(get(), caster, spell, 0, { sl }) ?? [target, ...voisins])
    .filter((c) => !affects || evalCondition(affects, combatConditionCtx(c, { caster, now: get().gameTime, centreDeZone: centreDirect, issue: issueDeMarge(sl) }, faitsDuLieu(get)))));
  const aire = aireDuSort(get, caster, spell, centreDirect, 0);
  const duree = dureeDuLancer(get, caster, spell, sl);
  const lignes = cibles.flatMap((cible) => runCastFlow(get, set, cible, caster, spellFlowFor(spell.effects, 'target'),
    ctxDuLancer(get, set, caster, spell, { sl, drDOption: 0, duree, sourceSpell, objetVise: objetEnJeu(spell, objetsQueViseLeSort(get(), caster, cible, spell, { issue: issueDeMarge(sl), drDIncantation: sl, drDOption: 0 })), ...(aire ? { aire } : {}) })));
  if (aUnePasseDuLanceur(spell.effects)) {
    lignes.push(...runCastFlow(get, set, caster, caster, spellFlowFor(spell.effects, 'caster'),
      { ...ctxDuLancer(get, set, caster, spell, { sl, drDOption: 0, duree, sourceSpell }), victime: target, ciblesDuSort: cibles.map((c) => c.id), ciblesDesignables: ciblesDesignables(get, caster, spell, 0, () => cibles) }));
  }
  const lancer: LancerDuSort = {
    casterId: caster.id, spell, res: { cast: true, roll: 0, target: 0, sl, niRequired: sl } as CastResult, margeSurLeNi: sl, critWound: false,
    duree, overcastDamageSteps: 0, overcastDurationSteps: 0, drDOption: 0, ...(sourceSpell ? { sourceSpell } : {}),
  };
  if (apresSaPose) poserApresLeLancer(get, set, caster, lancer, SANS_PALIER, target.pos && { ...target.pos, altitude: target.altitude }, lignes);
  else poserLaZoneDuSort(get, set, caster, target, centreDirect, { paliers: 0, drs: { issue: issueDeMarge(sl), drDIncantation: sl, drDOption: 0 }, lancer }, lignes);
  return lignes;
}
