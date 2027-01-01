import { nomDe } from '../../engine/nom';
import { maxBy } from '../../engine/pick';
import type { Jeu, BattleState } from '../etat';
import type { Get, Set as SetFn } from '../flowTypes';
import type { IncantationEnCours, CounterDeclaration, DeclarationDeContreSort } from '../pendings/incantation';
import type { CascadeStep, CascadeRoll } from '../pendings/cascade';
import type { JetDuGroupe } from '../pendings/test';
import type { Combatant, LigneDeDR, LigneDeSource } from '../../engine/types';
import { entiteDAction, ev, journaliser } from '../combatLog';
import { t as tr } from '../../i18n';
import type { Applique } from '../../engine/faits';
import {
  castInfo,
  castTestOf,
  cibleDuLancement,
  lignesDuTestDeMagie,
  counterspellOutcomeFrom,
  rederiveCastSL,
  RESISTANCE_A_LA_MAGIE,
  dissipeParResistance,
  parLaResistance,
  resisteSansPortee,
  voieDuContreSort,
  castPenaltyLine,
  DIFFICULTE_DU_CONTRE_SORT,
  isDispellableSpell,
  soutenuPartners,
  peutDissiper,
} from '../../engine/magic';
import type { CounterspellOutcome, MagieDuTest, CastResult, SpellLike } from '../../engine/magic';
import type { PassiveMod } from '../../engine/ops/passifs';
import { payerLaCharge } from '../consumableFlow';
import { auDomaineDuLancement, domaineAssocie } from '../../engine/grimoire';
import { evaluateTest, isDoubleRoll, hydrateTR, cibleBrute, cibleMesuree, estJete, verdictNaturel, rejeuSansLaLigne, cibleDe } from '../../engine/tests';
import { getTestPolicy } from '../../engine/testPolicy';
import { effectiveChar } from '../../engine/characteristics';
import type { CeQueTeste } from '../../engine/tests';
import type { SujetContextualise } from '../../engine/skills';
import { dataLabel } from '../../data/schemas/dataLabel';
import { actorIn, inBattleId, porteurParId, porteursDeSorts } from '../monde/combatants';
import { garanti } from '../../lib/garanti';
import { progresDeDissipation } from '../progresEtendu';
import { touchActors } from '../combatOrParty';
import { effectivelyHostile } from '../../engine/relations';
import { cannotDefend } from '../../engine/conditions';
import { effetsDesAttributs } from '../../engine/domainAttributes';
import { passiveMods } from '../../engine/trauma';
import type { DispellableSpell } from '../../engine/dispel';
import { catalogueDu } from '../../engine/catalogueDu';
import type { CatalogueDeLaPartie } from '../machinerieDuNoyau';
import { entreeDe } from '../../data/schemas/catalogue/catalogue';
import { stakeRef } from '../../data/schemas/catalogue/enjeuDeCascade';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import type { Scene } from '../monde/scene';
import { echelleDe } from '../../geometry/grid';
import { distanceDeCombat, cibleDegagee, makeLosMemo, pointDeVueDe } from '../monde/lineOfSight';
import type { VoileDeVue } from '../monde/lineOfSight';
import { bordQuiSepare } from '../monde/shipPostes';
import { voileDuLieu } from '../meteoDuLieu';
import { magieDuLieu } from '../magieDuLieu';
import { casesDansLaPortee } from '../../engine/grid';
import { objetChargeDe } from '../../engine/consumables';
import type { OpChargee } from '../../engine/consumables';
import { emitCombatEvent } from '../combatEvents';
import { objetDuNarratif } from '../monde/resolveursDuNarratif';
import { enfilerAuJournal } from '../effets/journal';
import { tenuParUnHumain } from '../sieges';
import { sourceDuPassif } from '../../engine/reverseToken';
import {
  campSansSiege,
  idDansLaSequence,
  pushChoice,
  choiceStep,
  pushBand,
  participantsDuJet,
  testeurDOffice,
  testeurPrevu,
  type CampSansSiege,
  candidatsDuTest,
  composerLeJet,
} from '../rollSeam';
import type { BuiltCascadeStep } from '../stepBrand';
import { zoneNonPosee } from '../targetingHolder';
import { inversionsDeLIncantation, chancesDuJet } from '../soldeDuJet';
import type { JeuAvecCatalogue, SpellData } from './arme';
import { effectiveSpellOf, overcastReset } from './surincantation';
import {
  ciblesDeLIncantation,
  jetNaturelDIncantation,
  surincantationDuMoteur,
  assistantsLibres,
  aidesAdmises,
  etapeDeDissipation,
} from './incantation';
import type { VoieDeDissipation } from './incantation';
import { payerLesActions, leverLeSort } from './etapes';
import { noterLaMagieDuTour } from './tourPilote';
import { incantationEnCours, reglerLIncantation } from '../etapeDIncantation';
import { jetDIncantationReecrit } from './jetDIncantation';
import type { OptionsDuGroupe } from '../../engine/skills';
import { sommeDesModificateursDR } from '../../engine/types';
import type { ModLine } from '../../engine/combat';
import { advantageModLine } from '../../engine/combat';
import { politiqueDIncantation } from '../../engine/politiqueDIncantation';
import { assiste } from '../../engine/skills';
import type { LigneDuGroupe } from '../rollSeam';
import type { RaisonDuRefus } from '../../engine/journal';

/** Les candidats au Contre-sort de l'incantation figée de `pc`, vide quand aucun n'est dû : en combat, le jet posé, le
 *  moment du Contre-sort à venir (`counterspellRouted` absent), le Sort dissipable (`isDispellableCast`) et au moins un
 *  candidat (`counterspellCandidates`, ancré au lanceur tant que la ZdE n'est pas posée), que l'effet d'une Incantation
 *  Critique soit choisi ou non. Lu par la validation de l'incantation (`cloreLIncantation`, que la clôture
 *  `choixCritiqueDu` tient fermée jusqu'au choix, LDB 46 l.28-32), le masquage du jet figé (`JET_FIGE.incantation`) et
 *  l'issue de la fenêtre (`fenetreDIncantation`). LDB 46 l.159 ; fiche `user-doctrine-declaration-avant-jets` */
export function contreSortAttendu(s: JeuAvecCatalogue, pc: IncantationEnCours): Combatant[] {
  const { battle, scene } = s;
  const cat = catalogueDu(s);
  if (!pc.result || pc.counterspellRouted || !battle) return [];
  const caster = inBattleId(battle, pc.casterId);
  const spell = effectiveSpellOf(pc, caster, cat);
  const target = spell && ciblesDeLIncantation(s, pc, spell)[0];
  if (!caster || !target || !spell) return [];
  if (!isDispellableCast(pc, spell, cat)) return [];
  return counterspellCandidates(battle, scene, (c) => voileDuLieu(s, c), caster, zoneNonPosee(pc) ? caster : target, cat);
}

/** Contre-lanceurs ÉLIGIBLES à la Dissipation contre un Sort de `caster` visant `target` : LDB 46 l.159. Portée :
 *  FM mètres convertis en cases au plancher à l'échelle de la scène (`echelleDe`) (`distanceDeCombat`), que lève
 *  `resisteSansPortee` (DPG 34 l.361) ; Ligne de Vue scène + fumée.
 *  Restriction de camp par HOSTILITÉ effective (#1029, cf. `effectivelyHostile`,
 *  `src/engine/relations.ts` — maison UNIQUE du camp) ; `l.156` ne porte aucune clause de camp. Seul est candidat celui
 *  dont la porte du Test compose le jet de Contre-sort (`contreSortUni`), la source de la bande. LDB 09 l.30 */
export function counterspellCandidates(
  battle: BattleState | null,
  scene: Scene | null,
  voileDe: (c: Combatant) => VoileDeVue,
  caster: Combatant,
  target: Combatant,
  cat: Catalogue,
): Combatant[] {
  if (!battle || battle.over) return [];
  return battle.combatants.filter((c) => {
    if (!effectivelyHostile(c, caster) || c.id === caster.id || c.dispelledThisRound) return false;
    if (c.id !== target.id) {
      if (!c.pos || !target.pos) return false;
      if (!resisteSansPortee(c, cat) && distanceDeCombat(scene, c, target, cat) > casesDansLaPortee(effectiveChar(c, 'force-mentale', cat), echelleDe(scene))) return false;
      if (bordQuiSepare(battle.combatants, c, target, cat)) return false;
      if (scene && !cibleDegagee(scene, pointDeVueDe(c, c.pos), target, makeLosMemo(scene, voileDe(c), cat).clear, cat)) return false;
    }
    return !('refus' in contreSortUni([c], [c.id], cat));
  });
}

/** Applique une issue de Contre-sort DÉJÀ obtenue (`out`) à l'incantation FIGÉE : dissipé → le Sort
 *  échoue ; sinon l'incantation se re-détermine au DR qu'elle garde (`CounterspellOutcome.drDuSort`, Projectile compris) et la Surincantation
 *  de l'IA est re-planifiée. Lue par l'applier de la bande du Contre-sort (`appliquerLeContreSort`). Écrit l'UNIQUE
 *  entrée du Contre-sort au `battle.log`. N'effectue PAS le jet (déjà fait) ni la consommation d'essai (à l'appelant). */
export function applyCounterspellOutcome(get: Get, set: SetFn, counter: Combatant, out: CounterspellOutcome): boolean {
  const { battle, catalogue } = get();
  const pc = incantationEnCours(get());
  if (!pc?.result || pc.result.dispelled) return false;
  const caster = inBattleId(battle, pc.casterId);
  const target = inBattleId(battle, pc.targetId);
  const spell = effectiveSpellOf({ ...pc, ...overcastReset() }, caster, catalogue);
  if (!caster || !target || !spell) return false;
  const res = pc.result;
  let next: typeof pc.result;
  if (out.dispelled) {
    next = { ...res, cast: false, dispelled: true, hit: false, damage: undefined, woundsLost: undefined, defenderDefeated: false };
  } else {
    const { sea, env, missile } = jetNaturelDIncantation(get(), pc, caster, target, spell, catalogue);
    next = rederiveCastSL(caster, target, spell, res, missile, out.drDuSort - res.sl, sea, env, catalogue);
  }
  next = { ...next, slPropre: res.slPropre ?? res.sl };
  // Surincantation : le surplus a changé — re-plan IA (lanceur ennemi), remise à zéro sinon.
  const oc = surincantationDuMoteur(get(), pc, caster, spell, next, pc.critChoice);
  reglerLIncantation(set, { result: next, ...overcastReset(), ...oc });
  if (get().battle) journaliser(get, set, [], 'information', { extra: [ev('sort', out.log, counter.id, caster.id)] });
  return true;
}

/** Le genre d'étape de la déclaration d'un candidat au Contre-sort. LDB 46 l.159, l.165 */
export const DECLARATION_DE_CONTRE_SORT_KIND = 'declaration-de-contre-sort';
/** Le genre d'étape de la bande des jeteurs du Contre-sort, opposée au Test d'Incantation figé. LDB 46 l.159 */
export const CONTRE_SORT_KIND = 'contre-sort';

/** Le Contre-sort des `candidats` contre l'incantation figée, poussé dans la fenêtre d'insertion : le
 *  candidat qu'aucun humain ne tient et que la porte du Test de groupe propose contre seul (`contreLanceurDOffice`), les
 *  autres passent ; chaque candidat tenu déclare ensuite à son tour, puis la bande des jeteurs se lance. Toutes les
 *  déclarations précèdent les jets. LDB 46 l.159, l.165 ; LDB 12 l.189 */
export function pousserLeContreSort(get: Get, set: SetFn, candidats: readonly Combatant[]): void {
  const s = get();
  const office = contreLanceurDOffice(s, campSansSiege(s, candidats));
  pousserLaSuiteDuContreSort(get, set, candidats.map((c): DeclarationDeContreSort =>
    (tenuParUnHumain(s, c.id) ? { id: c.id } : { id: c.id, choix: c.id === office?.id ? 'solo' : 'passer' })));
}

/** L'objet chargé de `c` qui impose le dé d'une dissipation par la Résistance à la Magie, qu'il peut jeter, d'un Sort
 *  `persistant` compris. DPG 34 l.219, l.361 */
export function deImposeALaDissipation(s: Jeu & CatalogueDeLaPartie, c: Combatant, persistant = false): OpChargee<'imposeLeDe'> | undefined {
  const cat = s.catalogue;
  if (!dissipeParResistance(c, cat, persistant) || cannotDefend(c, cat)) return undefined;
  return objetChargeDe(c, 'imposeLeDe', objetDuNarratif(s.campaignNarratif, cat), s.gameTime, cat, (op) => op.test === 'dissipation');
}

/** L'inversion que `c` a imposée au Test d'Incantation figé (`incantationAdverse: 'enVue'`) et peut reporter sur sa propre
 *  Résistance à la Magie : le passif qui l'octroie et la source que le Test en porte. DPG 34 l.237 */
function inversionAReporter(s: Jeu & CatalogueDeLaPartie, c: Combatant): { passif: PassiveMod; imposee: LigneDeSource & { sens: 'desavantage' } } | undefined {
  const cat = s.catalogue;
  if (!dissipeParResistance(c, cat) || cannotDefend(c, cat)) return undefined;
  for (const passif of passiveMods(c, cat)) {
    if (passif.op.op !== 'grantReverseToken' || passif.op.incantationAdverse !== 'enVue') continue;
    const { cause } = sourceDuPassif(passif, 'desavantage', cat);
    const imposee = incantationEnCours(s)?.result?.sources?.find((l): l is LigneDeSource & { sens: 'desavantage' } => l.sens === 'desavantage' && l.cause === cause);
    if (imposee) return { passif, imposee };
  }
  return undefined;
}

/** Réécrit le Test d'Incantation figé sans l'inversion `imposee` que ses porteurs `renoncent` à y imposer, à moins qu'un autre
 *  ennemi du lanceur ne l'impose encore (`inversionsDeLIncantation`). DPG 34 l.237 */
function rendreLInversion(get: Get, set: SetFn, renoncent: readonly string[], imposee: LigneDeSource & { sens: 'desavantage' }): void {
  const s = get();
  const cat = s.catalogue;
  const pc = garanti(incantationEnCours(s), 'incantation', 'incantation contrée');
  const res = garanti(pc.result, pc.casterId, 'Test d’Incantation figé');
  const caster = garanti(porteurParId(s, pc.casterId), pc.casterId, 'lanceur du Sort contré');
  const { skill } = castInfo(garanti(effectiveSpellOf(pc, caster, cat), pc.spellId, 'Sort contré'));
  if (inversionsDeLIncantation(s, caster, { skill }, cat, renoncent).some((l) => l.cause === imposee.cause)) return;
  const policy = getTestPolicy(cat);
  // `jetDIncantationReecrit` y remet les modificateurs propres au Test.
  const nu = { roll: res.roll, ...cibleDuLancement(res) };
  const { sl, success } = evaluateTest(res.roll, cibleBrute(nu), undefined, policy);
  const pose = { ...nu, sl, success };
  const rejoue = rejeuSansLaLigne(pose, imposee, policy);
  const patch = jetDIncantationReecrit(s, pc, caster, { ...rejoue, ...(res.drDeSequelle ? { drDeSequelle: res.drDeSequelle } : {}) });
  if (patch) reglerLIncantation(set, patch);
}

/** La suite de la chaîne du Contre-sort des `candidats` : la déclaration du premier qui n'a pas déclaré, le dé imposé
 *  offert à qui en a la charge (`deImposeALaDissipation`), l'inversion à qui l'a imposée (`inversionAReporter`), son refus de
 *  S'unir posé à sa naissance, et son « Annuler » qui passe comme « Passer » (`appliquerLaDeclarationDeContreSort`) ;
 *  sinon les assistants des jeteurs (`assistantsDuContreSort`), qui se déclarent à leur tour, puis la bande des jeteurs.
 *  LDB 46 l.159, l.165 ; ADE3 71 l.11 ; DPG 34 l.219, l.237 */
function pousserLaSuiteDuContreSort(get: Get, set: SetFn, candidats: readonly DeclarationDeContreSort[]): void {
  const s = get();
  const declarant = candidats.find((d) => d.choix === undefined);
  if (!declarant) {
    const assistants = assistantsDuContreSort(s, candidats);
    if (assistants.length) pousserLaSuiteDuContreSort(get, set, [...candidats, ...assistants]);
    else pousserLaBandeDuContreSort(get, set, candidats);
    return;
  }
  const porteur = garanti(porteurParId(s, declarant.id), declarant.id, 'déclarant du Contre-sort');
  const aide = declarant.soutient !== undefined;
  const refus = aide ? null : refusDeSUnir(s, candidats, declarant.id);
  pushChoice(set, (index) => ({
    id: `${DECLARATION_DE_CONTRE_SORT_KIND}-${declarant.id}-${index}`, kind: DECLARATION_DE_CONTRE_SORT_KIND, actorId: declarant.id,
    label: tr('contreSort.trace', { name: nomDe(porteur) }),
    options: (aide ? ['soutenu', 'passer'] as const : ['solo', ...(deImposeALaDissipation(s, porteur) ? ['imposer' as const] : []), ...(inversionAReporter(s, porteur) ? ['inverser' as const] : []), 'soutenu', 'passer'] as const).map((choix) => ({
      key: choix, label: tr(`valeur.declaration.${choix}`), ...(choix === 'soutenu' && refus ? { refus } : {}),
    })),
    defaultChoice: aide ? 'soutenu' : 'solo',
    meta: { contreSort: candidats },
    annulable: {},
  }));
}

/** La déclaration de l'étape `step` jointe aux candidats de son `meta`, puis la suite de la chaîne. Une étape annulée
 *  n'a pas de choix : son déclarant passe. LDB 46 l.159 */
export function appliquerLaDeclarationDeContreSort(get: Get, set: SetFn, step: CascadeStep): void {
  const choix: CounterDeclaration = step.chosen === 'solo' || step.chosen === 'imposer' || step.chosen === 'inverser' || step.chosen === 'soutenu' ? step.chosen : 'passer';
  const candidats = garanti(step.meta?.contreSort, step.id, 'candidats du Contre-sort');
  pousserLaSuiteDuContreSort(get, set, candidats.map((d) => (d.id === step.actorId ? { ...d, choix } : d)));
}

/** Les jets du Contre-sort que déclarent les `candidats` : un par candidat qui contre seul, par sa Résistance à la Magie s'il
 *  impose un dé ou reporte une inversion, un pour les unis, chacun avec sa `voie` et les aides qui assistent l'un de ses
 *  `membres`. LDB 46 l.159, l.165 ; ADE3 71 l.11 ; DPG 34 l.219, l.237 */
function jetsDuContreSort(s: Jeu & CatalogueDeLaPartie, candidats: readonly DeclarationDeContreSort[], ligne: LigneDuContreSort = {}): { jet: JetDuGroupe; membres: Combatant[]; aides: Combatant[]; choix: CounterDeclaration; voie: VoieDeDissipation }[] {
  const porteur = ({ id }: DeclarationDeContreSort): Combatant => garanti(porteurParId(s, id), id, 'participant du Contre-sort');
  const seuls = candidats.flatMap((d) => (d.choix === 'solo' || d.choix === 'imposer' || d.choix === 'inverser' ? [{ membres: [porteur(d)], choix: d.choix }] : []));
  const unis = candidats.filter((d) => d.choix === 'soutenu' && d.soutient === undefined).map(porteur);
  return [...seuls, ...(unis.length ? [{ membres: unis, choix: 'soutenu' as const }] : [])].flatMap(({ membres, choix }) => {
    const voie: VoieDeDissipation = choix === 'imposer' || choix === 'inverser' ? () => RESISTANCE_A_LA_MAGIE : voieDuLieu(s);
    const aides = candidats.filter((d) => d.choix === 'soutenu' && membres.some((c) => c.id === d.soutient)).map(porteur);
    const jet = contreSortUni(membres, [...membres, ...aides].map((c) => c.id), s.catalogue, aides, ligne, voie);
    return 'refus' in jet ? [] : [{ jet, membres, aides, choix, voie }];
  });
}

/** Les assistants à déclarer des jeteurs que composent les `candidats` déclarés : ceux qui ont leur Action
 *  (`assistantsLibres`) et que le jet admet encore (`aidesAdmises`), unis d'office quand aucun humain ne les tient.
 *  ADE3 71 l.11 ; LDB 12 l.198 */
function assistantsDuContreSort(s: Jeu & CatalogueDeLaPartie, candidats: readonly DeclarationDeContreSort[]): DeclarationDeContreSort[] {
  const cat = s.catalogue;
  return jetsDuContreSort(s, candidats).flatMap(({ jet, membres, aides, voie }) => {
    const jeteur = garanti(membres.find((c) => c.id === jet.id), jet.id, 'jeteur du Contre-sort');
    const libres = assistantsLibres(s, jeteur, voie(jeteur)).filter((c) => !candidats.some((d) => d.id === c.id));
    return aidesAdmises([...membres, ...aides].map((c) => c.id), libres.map((c) => c.id), (ids) => contreSortUni(membres, ids, cat, [...aides, ...libres], undefined, voie))
      .map((id): DeclarationDeContreSort => ({ id, soutient: jeteur.id, ...(tenuParUnHumain(s, id) ? {} : { choix: 'soutenu' }) }));
  });
}

/** La bande des jeteurs du Contre-sort que déclarent les `candidats` : une rangée par jet (`jetsDuContreSort`), au dé que paie
 *  la charge de qui l'impose (DPG 34 l.219), avec l'Avantage de l'inversion rendue au lanceur (`rendreLInversion`,
 *  DPG 34 l.237), chacune opposée au Test d'Incantation figé et portant les DR de Dissipation de tout jet
 *  (`lignesDuTestDeMagie`) ; l'essai du Round consommé par chaque
 *  lanceur engagé, l'Action payée par chaque assistant (`payerLesActions`). Aucun jeteur, aucune bande. LDB 46 l.159, l.165 ;
 *  LDB 12 l.189 ; ADE3 71 l.11 */
function pousserLaBandeDuContreSort(get: Get, set: SetFn, candidats: readonly DeclarationDeContreSort[]): void {
  const inverses = candidats.filter((d) => d.choix === 'inverser').map((d) => {
    const c = garanti(porteurParId(get(), d.id), d.id, 'jeteur du Contre-sort');
    return { c, ...garanti(inversionAReporter(get(), c), d.id, 'inversion à reporter') };
  });
  for (const { imposee } of inverses) rendreLInversion(get, set, inverses.map(({ c }) => c.id), imposee);
  const s = get();
  const cat = s.catalogue;
  const pc = garanti(incantationEnCours(s), 'incantation', 'incantation contrée');
  const res = garanti(pc.result, pc.casterId, 'Test d’Incantation figé');
  const caster = garanti(porteurParId(s, pc.casterId), pc.casterId, 'lanceur du Sort contré');
  const spell = garanti(effectiveSpellOf(pc, caster, cat), pc.spellId, 'Sort contré');
  const domaine = domaineAssocie(auDomaineDuLancement(caster, spell, cat), cat);
  const cibles = new Set(ciblesDeLIncantation(s, pc, spell).map((c) => c.id));
  const jets = jetsDuContreSort(s, candidats, { domaine, surLeDR: (c, teste) => lignesDuTestDeMagie(c, 'dissipation', 'toujours', { env: magieDuLieu(s, c), dissipe: spell, vise: cibles.has(c.id), teste }, cat) }).map((j) => ({
    ...j,
    charge: j.choix === 'imposer' ? deImposeALaDissipation(s, j.membres[0]) : undefined,
    inversion: j.choix === 'inverser' ? inverses.find(({ c }) => c.id === j.membres[0].id)?.passif : undefined,
  }));
  if (!jets.length) return;
  for (const { membres: [c], charge } of jets) if (charge) enfilerAuJournal(get, set, payerLaCharge(get, set, c, charge), c.id);
  for (const { membres } of jets) for (const c of membres) c.dispelledThisRound = true;
  for (const { jet, aides } of jets) {
    if (!aides.length) continue;
    const entite = entiteDAction('dissipation');
    journaliser(get, set, payerLesActions(get, set, aides.map((c) => c.id), entite), 'information', { actorId: jet.id, entite });
  }
  set(touchActors(get()));
  pushBand(get, set, (index) => ({
    id: `${CONTRE_SORT_KIND}-${caster.id}-${index}`, kind: CONTRE_SORT_KIND, contexte: 'dissipation', stake: stakeRef('flux', 'contre-sort', undefined, cat),
    meta: { opposed: { aT: castTestOf(res, cat), attackerId: caster.id, attackerName: nomDe(caster), test: { skill: castInfo(spell).skill } } },
    rows: jets.map(({ jet, charge, inversion }) => ({
      id: jet.id, result: null, base: jet.base, ...(jet.mods ? { mods: jet.mods } : {}), ...(jet.modsDR ? { modsDR: jet.modsDR } : {}), ...cibleMesuree(jet), difficulty: jet.difficulty, ...(domaine ? { domaine } : {}),
      ...(inversion ? { sources: [...(jet.sources ?? []), sourceDuPassif(inversion, 'avantage', cat)] } : {}),
      teste: garanti(jet.teste, jet.id, 'ce que teste le Contre-sort'), ...(charge ? { deImpose: charge.op.de } : {}),
    })),
  }));
}

/** Applique le Contre-sort de la bande `step` : chaque rangée jetée traduite en issue (`counterspellOutcomeFrom`) contre
 *  le Test d'Incantation figé de son `meta.opposed` ; celle qui dissipe l'emporte, sinon celle de meilleur DR.
 *  Le Sort dissipé par la Résistance à la Magie déclenche `onSortDissipe`. LDB 46 l.159 ; VDM 10 l.184 ; DPG 34 l.225 */
export function appliquerLeContreSort(get: Get, set: SetFn, step: CascadeStep): void {
  const s = get();
  const cat = s.catalogue;
  const policy = getTestPolicy(cat);
  const { aT } = garanti(step.meta?.opposed, step.id, 'Test d’Incantation figé');
  const issues = (step.participants ?? []).flatMap((p) => {
    const r = p.result;
    if (!estJete(r)) return [];
    const jeteur = garanti(porteurParId(s, p.id), p.id, 'jeteur du Contre-sort');
    const propre = p.forcee ? { ...r, forcee: true as const } : r;
    const counterT = hydrateTR({ ...propre, success: verdictNaturel(propre, policy), base: p.base }, cat);
    return [{ jeteur, teste: p.teste, out: counterspellOutcomeFrom(jeteur, counterT, aT, cat, p.teste) }];
  });
  const retenue = issues.find((i) => i.out.dispelled) ?? maxBy(issues, (i) => i.out.counter.sl)?.item;
  if (!retenue || !applyCounterspellOutcome(get, set, retenue.jeteur, retenue.out) || !retenue.out.dispelled) return;
  const pc = garanti(incantationEnCours(get()), step.id, 'incantation contrée');
  sortDissipePar(get, set, retenue.jeteur, retenue.teste, pc.casterId, garanti(effectiveSpellOf(pc, garanti(porteurParId(get(), pc.casterId), pc.casterId, 'lanceur du Sort contré'), cat), pc.spellId, 'Sort contré').id);
}

/** `jeteur` vient de dissiper par son Test `teste` le Sort `sortDissipe` du lanceur `lanceurId` : `onSortDissipe` quand sa
 *  Résistance à la Magie l'a fait. DPG 34 l.225 */
function sortDissipePar(get: Get, set: SetFn, jeteur: Combatant, teste: CeQueTeste | undefined, lanceurId: string, sortDissipe: string): void {
  const { battle } = get();
  const victim = actorIn(get(), lanceurId);
  if (!victim || !teste || !parLaResistance(teste)) return;
  emitCombatEvent('onSortDissipe', {
    get, set, battle, self: jeteur, triggerCtx: { victim, sortDissipe },
    sink: (entree, c) => journaliser(get, set, [entree], 'information', { actorId: c?.id }),
  });
}

/** Ce qu'ouvre la dissipation du Sort `cible` par `lanceur` : le choix d'imposer le dé de son objet chargé
 *  (`deImposeALaDissipation`), sinon l'étape du Test (`etapeDeDissipation`). LDB 46 l.161-163 ; DPG 34 l.219, l.361 */
export function ouvertureDeLaDissipation(get: Get, lanceur: Combatant, cible: DispellableSpell): BuiltCascadeStep | undefined {
  if (!deImposeALaDissipation(get(), lanceur, true)) return etapeDeDissipation(get, lanceur, cible);
  return choiceStep({
    id: idDansLaSequence(get, 'dissipationAImposer'), kind: 'dissipationAImposer', actorId: lanceur.id, label: tr('step.dissipationAImposer', { sort: cible.label }),
    options: [{ key: 'jeter', label: tr('step.dissipationAImposer.jeter') }, { key: 'imposer', label: tr('step.dissipationAImposer.imposer') }],
    defaultChoice: 'jeter',
    meta: { sort: cible.spellId, lanceurDuSort: cible.casterId, libelle: cible.label, ni: cible.ni },
    annulable: {},
  });
}

/** Applique la dissipation jetée `step` : le cumul de l'équipe (`progresDeDissipation`) écrit sur chaque participant, le
 *  Sort dissipé au NI, la charge du dé imposé, et l'Action du lanceur et de chaque participant (`payerLesActions`).
 *  LDB 46 l.161-165 ; VDM 10 l.182-186 ; CRB 076 l.113 ; DPG 34 l.219 */
export function appliquerLaDissipation(get: Get, set: SetFn, step: CascadeStep & { result: CascadeRoll }): Applique {
  const cat = get().catalogue;
  const sort = { spellId: String(step.meta?.sort), spellCasterId: String(step.meta?.lanceurDuSort), ni: garanti(step.extendedDrTarget, step.id, 'NI du Sort dissipé') };
  const libelle = dataLabel(String(step.meta?.libelle));
  const participants = participantsDuJet(step).flatMap((id) => actorIn(get(), id) ?? []);
  const { total, done, echoue } = progresDeDissipation(sort, participants, { ...step.result, isDouble: isDoubleRoll(step.result.roll) }, cat);
  const lignes: Applique = [];
  const charge = step.deImpose !== undefined && participants[0] ? deImposeALaDissipation(get(), participants[0], true) : undefined;
  if (charge) lignes.push(...payerLaCharge(get, set, participants[0], charge));
  for (const c of participants) c.dispel = echoue && !total ? undefined : { spellId: sort.spellId, spellCasterId: sort.spellCasterId, total };
  if (done) {
    const tous = [...porteursDeSorts(get())];
    for (const c of tous) if (c.dispel?.spellId === sort.spellId && c.dispel.spellCasterId === sort.spellCasterId) c.dispel = undefined;
    lignes.push(...leverLeSort(get, set, tous, { spellId: sort.spellId, casterId: sort.spellCasterId }, true, [{ sorte: 'etendu', test: 'dissipation', objet: libelle, cumul: total, cible: sort.ni }]));
    const { travelPlan } = get();
    if (travelPlan?.vehicle) set({ travelPlan: { ...travelPlan } });
    if (participants[0]) sortDissipePar(get, set, participants[0], step.teste, sort.spellCasterId, sort.spellId);
    const [auteur, dissipe] = [actorIn(get(), sort.spellCasterId), entreeDe('spells', sort.spellId, cat)];
    if (auteur && dissipe) emitCombatEvent('onSonSortDissipe', { get, set, battle: get().battle, self: auteur, attributs: effetsDesAttributs(auteur, dissipe, cat), sink: (entree) => lignes.push(entree) });
  } else lignes.push({ sorte: 'etendu', test: 'dissipation', objet: libelle, cumul: total, cible: sort.ni, ...(echoue ? { echoue: true } : {}) });
  set(touchActors(get()));
  for (const c of participants) noterLaMagieDuTour(get, set, c);
  return step.meta?.sansAction ? lignes : [...lignes, ...payerLesActions(get, set, [String(step.meta?.lanceur), ...participantsDuJet(step)], step.meta?.source)];
}

/**
 * Le Sort FIGÉ de `pc` est-il encore dissipable ? GARDE UNIQUE du Contre-sort (`LDB 46 l.159`), lue
 * par l'aiguilleur ET par le jet inline — plus deux gardes divergentes.
 *  - `isDispellableSpell` : `LDB 46 l.159` (« Si un Sort vous cible ») ;
 *  - effet d'Incantation Critique EFFECTIVEMENT CHOISI (`pc.critChoice` ÉCRIT — aucun défaut lu ici,
 *    `LDB 46 l.28` : sans choix, l'effet retenu est le lancer sur les Imparfaites Mineures, pas un des
 *    trois) = Force inéluctable → indissipable, sur un DR suffisant (`LDB 46 l.32`, `pc.result.cast`) ou au
 *    choix seul (`VDM 10 l.56` ; `CRB 070 l.17`).
 *    « Puissance totale » (`LDB 46 l.31`, `VDM 10 l.55`) reste dissipable, et l'ABOUTISSEMENT du Sort
 *    n'est PAS une condition : `LDB 46 l.159` fait de l'incantation l'objet du Test opposé et rend sa
 *    réussite POSTÉRIEURE.
 */
export function isDispellableCast(pc: IncantationEnCours, spell: SpellLike, cat: Catalogue): boolean {
  // Un refus d'incanter n'a pas de Test d'Incantation à opposer. LDB 46 l.159
  if (!pc.result || pc.result.dispelled || (pc.result.target <= 0 && !pc.result.sansTest)) return false;
  if (!isDispellableSpell(spell)) return false;
  const ineluctable = pc.critChoice === 'ineluctable'
    && (!politiqueDIncantation('forceIneluctableExigeLeNi', cat) || pc.result.cast);
  return !ineluctable;
}

/** Ce que la valeur du Contre-sort de `c` fond hors du Test (`castingValue`) : ses contrecoups à Langue (Magick) et son
 *  Avantage. LDB 46 l.128 */
const lignesDuContreSort = (cat: Catalogue, voie: VoieDeDissipation) => (c: Combatant): ModLine[] =>
  [voie(c).skill ? castPenaltyLine(c, 'langue', undefined, cat) : null, advantageModLine(c, cat)].filter((l): l is ModLine => l !== null);

/** Ce que le Sort contré ajoute à la ligne des jeteurs : son Domaine et leurs lignes au DR, selon ce que teste chacun. */
export type LigneDuContreSort = Pick<LigneDuGroupe, 'domaine'> & { surLeDR?: (c: Combatant, teste: SujetContextualise) => readonly LigneDeDR[] };

/** La voie de chacun là où il se tient (`magieDuLieu`). EDO 21 l.25 */
const voieDuLieu = (s: Jeu & CatalogueDeLaPartie): VoieDeDissipation => (c) => voieDuContreSort(c, magieDuLieu(s, c), s.catalogue);

/** Le Test que jette qui contre seul : sa voie, ce que sa valeur fond et qui le peut. LDB 46 l.128, l.159 */
function testDuContreSort(s: Jeu & CatalogueDeLaPartie): [OptionsDuGroupe, VoieDeDissipation] {
  const cat = s.catalogue, voie = voieDuLieu(s);
  const lignes = lignesDuContreSort(cat, voie);
  return [{ extraMod: (c) => lignes(c).reduce((n, l) => n + l.value, 0), tenter: (c) => peutDissiper(c, cat) }, voie];
}

/** Celui des `membres` qui contrerait seul, tel que l'IA l'attend. LDB 12 l.189 */
export function contreLanceurPrevu(s: Jeu & CatalogueDeLaPartie, membres: readonly Combatant[]): Combatant | undefined {
  const [options, voie] = testDuContreSort(s);
  const prevu = testeurPrevu({ membres, ...options }, voie, s.catalogue);
  return membres.find((c) => c.id === prevu?.id);
}

/** Celui du camp sans siège `membres` qui contre seul. LDB 12 l.189 */
export function contreLanceurDOffice(s: Jeu & CatalogueDeLaPartie, membres: CampSansSiege): Combatant | undefined {
  const [options, voie] = testDuContreSort(s);
  return testeurDOffice({ membres, ...options }, voie, s.catalogue);
}

/** La chance que `contreur`, contre seul, laisse aboutir une incantation réussie de `spell` (`CastTestModsContext.passeLeContreSort`),
 *  `chances` gardant celles de ses Tests pour la décision. LDB 46 l.159 ; CRB 070 l.149 */
export function passeLeContreSortDe(s: JeuAvecCatalogue, contreur: Combatant, spell: SpellData, env: MagieDuTest, chances: Map<string, number>): (incante: CastResult) => number {
  const cat = catalogueDu(s);
  const jet = contreSortUni([contreur], [contreur.id], cat, [], { surLeDR: (c, teste) => lignesDuTestDeMagie(c, 'dissipation', 'toujours', { env, dissipe: spell, teste }, cat) }, (c) => voieDuContreSort(c, env, cat));
  if ('refus' in jet) return () => 1;
  const teste = garanti(jet.teste, contreur.id, 'ce que teste le Contre-sort');
  const drNet = politiqueDIncantation('drApresContreSort', cat) !== 'incantation';
  const parDR = new Map<number, number>();
  return (incante) => {
    const connue = parDR.get(incante.sl);
    if (connue !== undefined) return connue;
    const fige = castTestOf(incante, cat);
    const egalitePerdue = counterspellOutcomeFrom(contreur, fige, fige, cat, teste).dispelled;
    const ni = drNet ? incante.niRequired ?? 0 : 0;
    const drQuiContre = Math.max(0, ni > 0 ? incante.sl - ni + 1 : incante.sl + (egalitePerdue ? 0 : 1));
    const cle = `${contreur.id}|${sommeDesModificateursDR(jet.modsDR ?? [])}|${drQuiContre}`;
    const contre = chances.get(cle) ?? chancesDuJet(s, { porteur: contreur.id, teste, contexte: 'dissipation' }, cibleDe(jet), drQuiContre, jet.modsDR);
    chances.set(cle, contre);
    parDR.set(incante.sl, 1 - contre);
    return 1 - contre;
  };
}

/** Le jet du Contre-sort uni que composent les `participants` parmi `membres` et `aides`, qui ne jettent pas
 *  (`composerLeJet`), ou son refus : aidants du même Domaine non hostiles (`soutenuPartners`) ou qui assistent le jeteur
 *  (`assiste`), sans l'adjacence de LDB 12 l.196, arbitrage [entériné 2026-08-04] #1042 ;
 *  un membre que ses statuts empêchent de se défendre par sa `voie` (`cannotDefend`) ne le jette pas ; une Résistance à la
 *  Magie n'a pas de Domaine et ne s'unit à aucune. `surLeDR` : les lignes au DR de chaque jeteur ; aucune n'entre dans un
 *  refus. LDB 12 l.187-198 ; LDB 46 l.165 ; LDB 16 l.125 ; ADE3 71 l.11 ; CRB 034 l.43-45 */
export function contreSortUni(
  membres: readonly Combatant[], participants: readonly string[], cat: Catalogue, aides: readonly Combatant[] = [], { surLeDR, ...ligne }: LigneDuContreSort = {},
  voie: VoieDeDissipation = (c) => voieDuContreSort(c, {}, cat),
): JetDuGroupe | { refus: RaisonDuRefus } {
  const tous = [...membres, ...aides];
  const porte = candidatsDuTest({
    membres,
    soutiens: () => tous,
    eligible: (aidant, jeteur, sujet) => assiste(jeteur, aidant, sujet) || (!!voie(aidant).skill && !!voie(jeteur).skill && soutenuPartners(jeteur, [aidant], cat).length > 0),
    tenter: (c) => peutDissiper(c, cat) && !cannotDefend(c, cat, voie(c).skill),
    dansLaValeur: lignesDuContreSort(cat, voie),
  }, voie, { difficulty: DIFFICULTE_DU_CONTRE_SORT, contexte: 'dissipation', enDefense: true, ...ligne, ...(surLeDR ? { surLeDR: (c) => surLeDR(c, voie(c)) } : {}) }, cat);
  if (!porte) return { refus: { motif: 'sansJeteur' } };
  return composerLeJet(porte.candidats, participants, (id) => tous.find((c) => c.id === id));
}

/** Combattants des candidats au Contre-sort `candidats` (ids → acteurs vivants de l'état). PUR. */
export function counterspellActors(s: Jeu, candidats: readonly { id: string }[]): Combatant[] {
  return candidats.map((p) => porteurParId(s, p.id)).filter((c): c is Combatant => !!c);
}

/** Pourquoi le candidat `id` ne peut pas S'UNIR au Test Soutenu, `null` s'il le peut : aucun autre des `candidats` ne
 *  partage son Domaine sans lui être hostile (`soutenuPartners`, LDB 46 l.165), ou les candidats déjà unis et lui ne
 *  composent pas le jet (`composerLeJet`, LDB 12 l.189, l.195-198). Lu par l'étape de déclaration du Contre-sort
 *  (`pousserLaSuiteDuContreSort`), dont l'option `soutenu` porte ce refus. */
export function refusDeSUnir(s: Jeu & Partial<CatalogueDeLaPartie>, candidats: readonly DeclarationDeContreSort[], id: string): RaisonDuRefus | null {
  const cat = catalogueDu(s);
  const actors = counterspellActors(s, candidats);
  const me = actors.find((c) => c.id === id);
  if (me && !soutenuPartners(me, actors, cat).length) return { motif: 'sansPartenaire' };
  const unis = new Set([...candidats.filter((p) => p.choix === 'soutenu').map((p) => p.id), id]);
  const jet = contreSortUni(actors.filter((c) => unis.has(c.id)), [...unis], cat, [], undefined, (c) => voieDuContreSort(c, magieDuLieu(s, c), cat));
  return 'refus' in jet ? jet.refus : null;
}
