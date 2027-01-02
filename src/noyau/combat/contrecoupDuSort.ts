/** Les contrecoups d'un lancement : Incantation Imparfaite, énergie étrangère, Colère des dieux. */

import type { Get, Set as SetFn } from '../flowTypes';
import { hebergerLesCibles } from '../combatPlacement';
import type { Combatant } from '../../engine/types';
import { traitCapability } from '../../engine/traits/dispatch';
import { LIBELLE_DE_GRAVITE, type MiscastResult, type MiscastSeverity, cadrerLeContrecoup, componentDowngrade, miscastRowSource } from '../../engine/miscast';
import {
  type OptionsDeLImparfaite,
  autourDe,
  autresSujets,
  corruptionDuTirage,
  emitMiscastTriggered,
  etapeDImparfaite,
  jouerLesOpsDuDe,
  miscastTableSpec,
  sujetsDuTirage,
} from './imparfaite';
import { type EntreeDuJournal, entreeDEtapeDuSort, entreeDeConsequencePerdue, entreeDeSansObjet } from '../../engine/journal';
import { energiesEtrangeres } from '../../engine/energieEtrangere';
import { crochetDuChoixDOp, jouerDesOps } from '../effets/ops';
import { domaineDeLImparfaite } from '../../engine/canauxDeMagie';
import { uniteDeLaColere } from '../../engine/magic';
import { testDuRecitAuLieu } from '../../engine/recitAuLieu';
import { nomDe } from '../../engine/nom';
import { politiqueDIncantation } from '../../engine/politiqueDIncantation';
import { castNearCorruption } from './contagionsDeFin';
import { maladresseIgnoree } from './passive';
import { type Catalogue, entreeDe } from '../../data/schemas/catalogue/catalogue';
import { ajoutDeLaFoule } from '../fouleDuDomaine';
import type { PendingMiscastStep } from '../pendings/incident';
import { objetChargeDe } from '../../engine/consumables';
import { objetDuNarratif } from '../monde/resolveursDuNarratif';
import { pushChoice } from '../rollSeam';
import { t as tr } from '../../i18n';
import { dataLabel } from '../../data/schemas/dataLabel';
import { lancerLeSortGaranti, pousserLeSortAuHasard } from './lancement';
import { pushStep } from '../cascade';
import { type Applique, faitsDe } from '../../engine/faits';
import { libelleDeLaCible } from '../../data/schemas/catalogue/libelles';
import { issueDeMarge } from '../../engine/issueDeTest';
import { crochetsDeCorruption } from '../corruptionFlow';
import { crochetsDeBlessure } from './perteHorsCoup';
import { campAdvantageHooks } from './advantagePool';
import { crochetDuSol } from '../objetsAuSol';
import { crochetsDInvocation } from './crochets';
import { crochetDePoussee } from './poussee';
import { crochetDeZone } from './coup';
import type { OpsCtx } from '../../engine/ops/contexte';
import type { Flow } from '../../data/schemas/defs-scenes/effets';
import type { GameOp } from '../../data/schemas/grammaire/mecanique/typesDesOps';
import { sansObjetDeLaRangee } from '../../engine/ops/sansObjet';
import { demandesDeDes } from '../../engine/faitsDOp';
import { applyOps } from '../../engine/ops';
import { actorIn, porteurParId } from '../monde/combatants';
import { isInanimate } from '../../engine/structures';
import { groupMatch, groupesDe } from '../../engine/groups';
import { evalCondition } from '../../engine/conditionsDuFlux';
import { combatConditionCtx } from './flowEval';
import { faitsDuLieu } from '../faitsDuLieu';
import { epargnerLaCorruption, suitesDuDe } from '../../engine/contrecoup';
import { chiffresDuLieu } from '../../engine/magicEnvironment';
import type { JetDeTest } from '../../engine/tests';
import { magieDuLieu } from '../magieDuLieu';
import { agitEnHeros } from '../sieges';
import type { RevealEntry } from '../pendings/critique';
import { pushCombatStep } from '../effets/journal';
import { revealToStep } from '../revealStep';
import { dansUnEvenement, runCombatFlow } from './triggeredTest';
import { valeurSansTirage } from '../../engine/formule';
import { journaliser } from '../combatLog';
import type { Cloture } from '../pendings/cloture';
import { garanti } from '../../lib/garanti';
import { touchActors } from '../combatOrParty';
import { resolveSpell } from './arme';


/**
 * Tire sur la table d'Incantation Imparfaite / Colère des dieux et applique au
 * LANCEUR les effets mécaniques modélisés (États, Blessures ignorant BE+PA,
 * réduction à 0 + Inconscient). Retourne les entrées de journal. `horsDuTest` : l'Imparfaite ne naît pas d'un Test
 * d'Incantation ou de Focalisation, aucun objet n'offre de l'ignorer. ADE II 21 l.448
 */
export const applyMiscast = (get: Get, set: SetFn, caster: Combatant, severity: MiscastSeverity, opts?: OptionsDeLImparfaite): EntreeDuJournal[] =>
  declencherLImparfaite(get, set, caster, severity, opts).lignes;

/** Ce que coûte à `jeteur` le d100 `roll` du Test `jet` hors du lancement d'un Sort : les seuls chiffres du lieu qui le visent
 *  (`chiffresDuLieu`). EDO 21 l.25 */
export function jouerLeDeAuLieu(get: Get, set: SetFn, jeteur: Combatant, { roll, reussi, jet }: { roll: number; reussi: boolean; jet: JetDeTest }): EntreeDuJournal[] {
  const test = testDuRecitAuLieu(jet);
  if (!test) return [];
  const { tirages, ops } = suitesDuDe({ propre: null, roll, reussi, composant: false }, [], chiffresDuLieu(magieDuLieu(get(), jeteur), test, get().catalogue));
  jouerLesOpsDuDe(get, set, jeteur, ops);
  return tirages.flatMap(({ severite, zone, sansRemede }) => applyMiscast(get, set, jeteur, severite, { ...sujetsDuTirage(get, set, jeteur, zone), sansRemede, horsDuTest: true }));
}

/** Ce que coûte à `c` un Test manqué sur l'énergie des Domaines `domaines`, un étranger à elle (`contrecoup.etranger`) : une
 *  Exposition à la Corruption et un tirage sur leur table, sauf celle du Domaine `tire`, que le Test a déjà fait tirer.
 *  TT 11 l.114-120 */
export function subirLEnergieEtrangere(get: Get, set: SetFn, c: Combatant, domaines: readonly (string | undefined)[], tire?: string): EntreeDuJournal[] {
  const { catalogue: cat, forgerUnId: idNeuf, gameTime: now } = get();
  return energiesEtrangeres(c, domaines, cat).flatMap(({ id, exposition: level }) => [
    ...jouerDesOps(get, set, c, [{ op: 'corruptionExposure', niveau: level, nature: 'spirituelle' }], // LDB 19 l.29 ; valeur maison MyEdO/game#7875
      { idNeuf, auteurId: null, now, source: { kind: 'domaine', id }, catalogue: cat }),
    ...(id === tire ? [] : applyMiscast(get, set, c, 'mineure', { horsDuTest: true, domaineDesImparfaites: id })),
  ]);
}

/** LECTEUR UNIQUE de la Colère qu'appelle un Test de Prière de `c`, réussi ou non : sa Maladresse (`maladresse`), ou le dé des
 *  unités de son dé naturel `de` (`null` : aucun dé) sous ses Points de Péché, ou ceux d'avant le Test (`peche`), que son tirage ajoute alors aussi. LDB 40 l.36, l.46 */
export function jouerLaColereDuTest(get: Get, set: SetFn, c: Combatant, { de, maladresse, peche: avant }: { de: number | null; maladresse: boolean; peche?: number }, opts?: OptionsDeLImparfaite): EntreeDuJournal[] {
  const peche = avant ?? c.sinPoints ?? 0;
  const unites = maladresse || !de ? null : uniteDeLaColere(de, peche);
  if (!maladresse && unites === null) return [];
  return [
    ...(unites === null ? [] : [entreeDEtapeDuSort({ etape: 'colere', lanceur: { id: c.id, nom: nomDe(c) }, unites, peche })]),
    ...applyMiscast(get, set, c, 'colere', { ...opts, ...(avant !== undefined ? { peche: avant } : {}) }),
  ];
}

/** `applyMiscast`, et ce qu'il est advenu de l'Imparfaite : évitée, à décider par le lanceur (`imparfaiteAIgnorer`), ou subie. */
export function declencherLImparfaite(get: Get, set: SetFn, caster: Combatant, severity: MiscastSeverity, opts?: OptionsDeLImparfaite): { lignes: EntreeDuJournal[]; issue: 'evitee' | 'aDecider' | 'subie' } {
  if (opts?.sujets && !opts.sujets.length) return { lignes: [], issue: 'evitee' }; // EDOC 100 l.7
  // CRB 070 l.127-129
  const relevee = severity === 'mineure' && politiqueDIncantation('influenceCorruptrice', get().catalogue).tableRelevee && castNearCorruption(get, caster);
  let due: MiscastSeverity = relevee || (severity === 'mineure' && opts?.toutesMajeures) ? 'majeure' : severity;
  const lignes: EntreeDuJournal[] = [];
  // LDB 46 l.114 ; CRB 070 l.43
  if (opts?.componentDowngrade && !opts.sansRemede && due !== 'colere') {
    const downgraded = componentDowngrade(due);
    if (downgraded === null) return { lignes: [entreeDeSansObjet(nomDe(caster), { motif: 'imparfaiteAbsorbee' })], issue: 'evitee' };
    due = downgraded;
    lignes.push(entreeDEtapeDuSort({ etape: 'imparfaiteDegradee', lanceur: { id: caster.id, nom: nomDe(caster) } }));
  }
  if (due === 'majeure' && traitCapability(caster, 'imparfaiteMajeureReduite', get().catalogue)) { // Lustria 52 l.146
    due = 'mineure';
    lignes.push(entreeDEtapeDuSort({ etape: 'imparfaiteDegradee', lanceur: { id: caster.id, nom: nomDe(caster) }, deNature: true }));
  }
  const ignoree = !opts?.sansRemede && (severity === 'mineure' || due === 'mineure') ? maladresseIgnoree(get, set, caster) : null;
  // Ce que le lanceur ignore, ceux de sa zone le subissent. EDOC 100 l.7
  const sujets = ignoree ? autresSujets(caster, opts?.sujets) : opts?.sujets;
  if (ignoree) {
    lignes.push(ignoree);
    if (!sujets?.length) return { lignes, issue: 'evitee' };
  }
  // TT 11 l.23
  const propre = due === 'mineure' || due === 'majeure' ? opts?.domaineDesImparfaites : undefined;
  const table = entreeDe('domains', propre, get().catalogue)?.contrecoup?.imparfaites?.table.id;
  const mod = (opts?.mod ?? 0) + (propre === undefined ? 0 : ajoutDeLaFoule(get(), caster, propre, get().catalogue));
  const ctx: PendingMiscastStep = {
    casterId: caster.id, severity: due,
    ...(opts?.sort ? { sort: opts.sort } : {}),
    ...(opts?.grimoire ? { grimoire: opts.grimoire } : {}),
    ...(opts?.sortSubi ? { sortSubi: opts.sortSubi } : {}),
    ...(mod ? { mod } : {}),
    ...(table === undefined ? {} : { table }),
    ...(opts?.dr === undefined ? {} : { dr: opts.dr }),
    ...(opts?.corruptionParTirage ? { corruptionParTirage: opts.corruptionParTirage } : {}),
    ...(opts?.epargneDeCorruption ? { epargneDeCorruption: opts.epargneDeCorruption } : {}),
    ...(sujets ? { sujets } : {}),
    ...(opts?.suppressReveal ? { suppressReveal: true } : {}),
    ...(opts?.targetIds?.length ? { targetIds: opts.targetIds } : {}),
    ...(opts?.divinite ? { divinite: opts.divinite } : {}),
    ...(opts?.peche !== undefined ? { peche: opts.peche } : {}),
    ...(opts?.inscription ? { inscription: opts.inscription } : {}),
    ...(opts?.composantJusqua !== undefined && !opts.sansRemede && due !== 'colere' ? { composantJusqua: opts.composantJusqua } : {}),
  };
  const objet = due === 'mineure' && !opts?.horsDuTest && !opts?.sansRemede && !ignoree
    ? objetChargeDe(caster, 'imparfaiteMineureIgnoree', objetDuNarratif(get().campaignNarratif, get().catalogue), get().gameTime, get().catalogue)?.objet : undefined;
  if (objet) {
    pushChoice(set, (index) => ({
      id: `imparfaiteAIgnorer-${caster.id}-${index}`, kind: 'imparfaiteAIgnorer', actorId: caster.id, icon: 'feu/explosif',
      label: tr('step.imparfaiteAIgnorer', { objet: dataLabel(objet.label) }),
      options: [{ key: 'ignorer', label: tr('step.imparfaiteAIgnorer.ignorer') }, { key: 'subir', label: tr('step.imparfaiteAIgnorer.subir') }],
      defaultChoice: 'ignorer', incantationImparfaite: ctx, meta: { differeLaSuite: true },
    }));
    return { lignes, issue: 'aDecider' };
  }
  if (ctx.sortSubi) return { lignes: [...lignes, ...emitMiscastTriggered(get, set, caster, ctx), ...lancerLeSortGaranti(get, set, caster, caster, ctx.sortSubi.id)], issue: 'subie' };
  // Le tirage de la table est une étape à TABLE, poussée NON RÉSOLUE (#1426) : aucun effet n'est
  // appliqué avant que le DERNIER dé ne tombe (relances comprises), et il tombe au RANG de l'étape.
  // Ce qu'il advient de l'étape appartient au socle (`cascade.poserLeCurseur`) : fenêtre pour le
  // siège qui tient le LANCEUR (c'est SON Imparfaite), résolution d'office si nul siège ne le tient —
  // l'option « Dés fixés » n'y ajoute que la POSE. Le +10 par Point de Péché de la Colère
  // (LDB 40 l.46) est lu par la table au MOMENT du jet (`TableStepDef.modVivant`).
  //
  // La porte est celle de la séquence de COMBAT (`pushStep`), comme la révélation qui la dénoue et
  // le Test imbriqué qui la suit (`testDeclenche` → `pushCombatStep`) : le sous-arbre d'un contrecoup
  // tient dans UNE séquence. Hors combat, une séquence d'un autre `purpose` en vol est donc PARQUÉE
  // puis reprise — doctrine du slot, jamais un écrasement.
  pushStep(set, (index) => etapeDImparfaite(get, caster, miscastTableSpec(caster, ctx, `miscast-table-${caster.id}-${index}`, get().catalogue)), 'combat');
  return { lignes: severity === 'complication' || severity === 'grimoire' ? lignes : [...lignes, ...emitMiscastTriggered(get, set, caster, ctx)], issue: 'subie' }; // l'Imparfaite EST déclenchée, seule sa ligne reste à tirer
}

/** DÉNOUEMENT de l'étape à table (applier `tableDIncantationImparfaite`) : ops immédiats et expiation
 *  du Péché, Corruption du tirage, étape de révélation, puis les ops qui attendent un dé et le Test imbriqué. Le déclencheur
 *  `onMiscast` n'est PAS ici : il vaut par ÉVÉNEMENT d'Imparfaite, donc au site d'`applyMiscast`
 *  (`emitMiscastTriggered`) — une Multiplication d'infortune dénoue DEUX fois. */
function finishMiscast(get: Get, set: SetFn, caster: Combatant, ctx: PendingMiscastStep, m: MiscastResult, cat: Catalogue): { applique: Applique; affichee: boolean } {
  const { severity } = ctx;
  const { tirage } = m;
  const entreeDuTirage: EntreeDuJournal = { sorte: 'fiasco', tirage };
  /** Le nom de la rangée tirée, source des effets qu'elle pose. */
  const rangee = libelleDeLaCible(tirage.rangee, cat);
  const lines: EntreeDuJournal[] = [entreeDuTirage];
  // La révélation porte les faits, et les autres entrées.
  const revealLines: EntreeDuJournal[] = [entreeDuTirage];
  const absorber = (a: Applique): void => {
    lines.push(...a);
    revealLines.push(...a.filter((e) => e.sorte !== 'fait'));
  };
  // Ops IMMÉDIATS de la rangée (États, Blessures et leur mitigation DÉCLARÉE, Corruption,
  // pénalités/blocages d'incantation, réduction à 0) — applicateur unique, AVANT le Test imbriqué
  // que la même rangée porte (LDB 46 l.57-78, LDB 40 l.56-86).
  /** Contexte d'application des ops de la rangée. */
  const { ctx: opsCtx, metres } = cadrerLeContrecoup(m, caster, {
    idNeuf: get().forgerUnId,
    auteurId: null,
    label: rangee,
    now: get().gameTime,
    // ANCRAGE DE RÈGLE des effets posés par le contrecoup : la RANGÉE tirée (`tirage.rangee`, l'autorité de
    // ligne) — sans lui, la pastille d'un effet durable (« Purifier la chair », `LDB 40 l.72`) s'afficherait nue, sans fiche ni popover.
    source: miscastRowSource(tirage.rangee.id),
    catalogue: cat,
    ...(ctx.divinite ? { divinite: ctx.divinite } : {}),
    ...(ctx.sort ? { sortDuContrecoup: ctx.sort } : {}),
    ...(ctx.grimoire ? { grimoire: ctx.grimoire } : {}),
    ...(ctx.dr === undefined ? {} : { issue: issueDeMarge(ctx.dr) }),
    ...crochetsDeCorruption(get, set), ...crochetsDeBlessure(get, set), ...campAdvantageHooks(get), ...crochetDuSol(get, set),
    ...crochetsDInvocation(get, set), ...crochetDePoussee(get, set), ...crochetDeZone(get, set), onChoixDOp: crochetDuChoixDOp(get, set),
  });
  /** Par éprouvé, ce qui se joue une fois la rangée révélée : ses ops qui attendent un dé de la porte, puis son Test. */
  const suites = new Map<string, { cible: Combatant; ctx: OpsCtx; etapes: Flow[] }>();
  const remettre = (cible: Combatant, ctx: OpsCtx, etape: Flow): void => {
    const suite = suites.get(cible.id) ?? { cible, ctx, etapes: [] };
    suite.etapes.push(etape);
    suites.set(cible.id, suite);
  };
  const jouer = (cible: Combatant, ops: GameOp[], ctx: OpsCtx): void => {
    absorber(sansObjetDeLaRangee(cible, ops, ctx));
    if (demandesDeDes(ops, cible, ctx).length) remettre(cible, ctx, { kind: 'effet', effet: { type: 'ops', on: 'target', ops } });
    else absorber(applyOps(cible, ops, ctx));
  };
  // CRB 070 l.173, l.196, l.207, l.209 ; EDOC 100 l.7
  const porteurs = ctx.sujets ? ctx.sujets.map((id) => actorIn(get(), id)).filter((c): c is Combatant => !!c && !c.dead) : [caster];
  const eprouves = porteurs.flatMap((porteur) => {
    const { autour } = m;
    if (!autour) return [{ cible: porteur, ctx: opsCtx }];
    if (autour.auLanceur) jouer(porteur, autour.auLanceur, opsCtx);
    const { vises, aire } = autourDe(get, porteur, metres, (c) => !c.dead && !isInanimate(c) && (!!autour.centreCompris || c.id !== porteur.id)
      && (!autour.onlyGroups || autour.onlyGroups.some((g) => groupMatch(g, groupesDe(c, cat), cat)))
      && (!autour.parmi || evalCondition(autour.parmi, combatConditionCtx(c, { caster: porteur, catalogue: cat }, faitsDuLieu(get)), cat)));
    const presents = hebergerLesCibles(get, set, vises);
    if (!presents.length && autour.siPersonne) jouer(porteur, autour.siPersonne, opsCtx);
    return presents.map((cible) => ({ cible, ctx: { ...opsCtx, caster: porteur, auteurId: porteur.id, ...(aire ? { aire } : {}) } }));
  });
  const epargnees = epargnerLaCorruption(m.ops, Math.max(0, (ctx.epargneDeCorruption ?? 0) - (ctx.corruptionParTirage ?? 0))).ops;
  for (const e of eprouves) jouer(e.cible, e.cible.id === caster.id ? epargnees : m.ops, e.ctx);
  // LDB 40 l.46
  if (severity === 'colere') absorber(applyOps(caster, [{ op: 'sinMod', amount: -1 }], opsCtx));
  // « vos cibles » (LDB 40 l.64) : les cibles de l'incantation, le lanceur en contexte (sa divinité).
  if (m.targetOps.length) {
    const cibles = (ctx.targetIds ?? []).map((id) => actorIn(get(), id)).filter((c): c is Combatant => !!c);
    if (!cibles.length) {
      const perdue = entreeDeConsequencePerdue(opsCtx.source ? { entite: opsCtx.source } : { libelle: rangee }, 'cible');
      lines.push(perdue);
      revealLines.push(perdue);
    }
    for (const c of cibles) jouer(c, m.targetOps, { ...opsCtx, caster, auteurId: caster.id });
  }
  // Le jet de CETTE étape ; ceux des étapes de relance ont été comptés par l'applier. LDB 49 l.5
  absorber(corruptionDuTirage(get, set, caster, ctx));
  // « Un jet = une modale » : le héros voit la conséquence (Colère/Imparfaite) INLINE dans la séquence
  // partagée (étape d'affichage). `suppressReveal` est un paramètre d'appel qu'AUCUN appelant ne pose
  // aujourd'hui (Focalisation interrompue comprise) — cf. #942, ticket de suite.
  const affichee = agitEnHeros(get(), caster) && !ctx.suppressReveal;
  if (affichee) {
    const colere = severity === 'colere';
    const title = tr(severity === 'mineure' || severity === 'majeure' ? 'step.incantationImparfaite' : LIBELLE_DE_GRAVITE[severity]);
    // Charge riche `reveal` (table : dé + lignes) — comme le Critique ; le dé reste observable (Péché +10).
    const reveal: RevealEntry = { kind: 'incantationImparfaite', title, dice: tirage.jet, lines: revealLines, subjectId: caster.id };
    // FOLD : l'Imparfaite/Colère est une ÉTAPE de la cascade d'incantation ACTIVE (parité avec le
    // Critique d'attaque, appendu via pushReveal) — plus une cascade SÉPARÉE. L'append vise la
    // cascade `purpose:'combat'` en cours (jet d'incantation), ou démarre « Conséquences » si aucune
    // (Focalisation interrompue suppressReveal / contextes hors-cast) — la MÊME séquence que l'étape
    // à table qu'elle dénoue et que le Test imbriqué qui la suit. Le mint de révélation
    // (`revealToStep`) monte l'étape ; l'en-tête de la RANGÉE est plus court que le titre de la
    // charge, et son icône dit la sévérité — d'où les deux surcharges.
    pushCombatStep(set, (index) => revealToStep(reveal, index, {
      label: severity === 'mineure' || severity === 'majeure' ? tr('step.imparfaite') : title,
      icon: colere ? 'magie/puissance' : 'feu/explosif',
      faits: faitsDe(lines),
    }));
  }
  // Les ops aux dés, puis le Test imbriqué de l'entrée (« Résistance ou Sonné ») — résolu CADENCE-AWARE par l'exécuteur de Flow
  // UNIQUE, APRÈS les ops de la rangée et l'étape de révélation : un lanceur HÉROS manuel le subit comme une
  // étape de cascade INFLUENÇABLE (Chance/Pacte/Résilience), appendue à la cascade d'incantation active ;
  // un ENNEMI/cadence auto le jette inline. Plus de jet imbriqué silencieux (fin du goal « aucun jet
  // silencieux héros »). `onFailHard` (Purifier la chair −4 DR → Inconscient) est honoré dans la branche
  // d'échec via la Condition Flow `slThreshold ≤ −4` (cf. `mkTest`).
  if (m.testFlow) for (const e of eprouves) remettre(e.cible, e.ctx, m.testFlow);
  for (const { cible, ctx: situe, etapes } of suites.values()) runCombatFlow({ get, set, target: cible, caster, label: rangee, opsCtx: situe }, { kind: 'sequence', etapes });
  if (m.sortAuHasard) lines.push(...pousserLeSortAuHasard(get, set, caster, ctx, valeurSansTirage(m.sortAuHasard.radiusM, caster, cat)));
  // Le journal reçoit le dénouement ICI, que la révélation le montre ou non (#4787) ; `affichee` : l'étape de
  // révélation PORTE ces lignes et ces faits, l'appelant en cascade ne les montre pas une seconde fois.
  journaliser(get, set, lines, 'information', { actorId: caster.id });
  return { applique: lines, affichee };
}

/** Dénoue le contrecoup `resultat` dont la durée et le rayon sont tombés (`finishMiscast`) : un événement à lui seul. */
export function denouerLeContrecoup(get: Get, set: SetFn, { contrecoup, resultat }: Extract<Cloture, { verbe: 'denouerLeContrecoup' }>): ReturnType<typeof finishMiscast> {
  const caster = garanti(porteurParId(get(), contrecoup.casterId), contrecoup.casterId, 'lanceur du contrecoup');
  const fin = dansUnEvenement(() => finishMiscast(get, set, caster, contrecoup, resultat, get().catalogue), true);
  set(touchActors(get()));
  return fin;
}

/** Le crochet d'`applyOps` qui JOUE l'op `incantationImparfaite` (`OpsCtx.onImparfaite`) : elle ne naît pas d'un Test d'Incantation
 *  ou de Focalisation (`horsDuTest`), et se tire à la table du Domaine de `cible` (`domaineDeLImparfaite`). ADE II 21 l.162, l.448 ;
 *  TT 11 l.23 */
export function crochetDImparfaite(get: Get, set: SetFn): Required<Pick<OpsCtx, 'onImparfaite'>> {
  return {
    onImparfaite: ({ gravite }, cible, ctx) => {
      const { catalogue } = get();
      const sort = ctx.caster?.id === cible.id && ctx.sourceSpellId !== undefined ? resolveSpell(ctx.sourceSpellId, catalogue) : undefined;
      return applyMiscast(get, set, cible, gravite, { horsDuTest: true, domaineDesImparfaites: domaineDeLImparfaite(cible, sort, catalogue) });
    },
  };
}
