import { nomDe } from '../../engine/nom';
import { chainStep } from '../enchainerEtape';
import type { Jeu } from '../etat';
import type { BattleState } from '../etatDeBataille';
import type { Get, Set as SetFn } from '../flowTypes';
import type { CascadeStep, CascadeRoll } from '../pendings/cascade';
import type { RituelEnCours } from '../pendings/incantation';
import type { Combatant, Weapon, EffectSource, LigneDeSource } from '../../engine/types';
import { entiteDAction, evDuGeste, journaliser, prolonger } from '../combatLog';
import { t as tr } from '../../i18n';
import { porteurEnVue } from '../visionDuGroupe';
import type { Applique } from '../../engine/faits';
import { direLElan } from '../../engine/elan';
import type { ModLine } from '../../engine/combat';
import { attackTestOf, tirInterdit } from '../../engine/modeDeCombat';
import { lignesDeRechargeDeLObjet } from '../../engine/qualities/dispatch';
import { testDeRegle } from '../../engine/reglesChiffrees';
import { campGain } from './advantagePool';
import { courseGratuite, coutDeLAction } from '../refusDuTour';
import { reloadGrantsAssessAdvantage } from '../../engine/combatFeatures/dispatch';
import type { MagieDuTest } from '../../engine/magic';
import type { FocusResult } from '../../engine/testDeMagie';
import type { SpellLike } from '../../engine/canauxDeMagie';
import { sourcesDeFocalisation, auVentDuLieu } from '../../engine/magic';
import { critiqueEtMaladresseDeFocalisation } from '../../engine/testDeMagie';
import { applyOps } from '../../engine/ops';
import { retirerLesInvocations, retirerLesInvocationsEnScene } from '../summonFlow';
import { isDoubleRoll } from '../../engine/tests';
import { dataLabel } from '../../data/schemas/dataLabel';
import { withCrewActed } from '../shipCrew';
import { actorIn, inBattleId, porteurParId, aAgiCeRound } from '../monde/combatants';
import { garanti } from '../../lib/garanti';
import { progresDeRecharge } from '../progresEtendu';
import { touchActors, seaMagicContext, ventsAnnonces } from '../combatOrParty';
import { reloadProgressOf } from '../../engine/weaponLoad';
import { auService, mannedPosteWeapon } from '../../engine/items/postes';
import { choisirLaMeche } from './mecheDEngin';
import { acheverLaRecharge, setReloadProgress } from '../../engine/items/munitions';
import { entreeDeZone, zonesEnJeu } from '../monde/zones';
import type { BattleZone } from '../monde/zones';
import { dissipateSpell, isFromSpell } from '../../engine/dispel';
import { entreeDe, regleActive } from '../../data/schemas/catalogue/catalogue';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { stakeRef } from '../../data/schemas/catalogue/enjeuDeCascade';
import { echelleDe, echelleDuFait } from '../../geometry/grid';
import {
  testDuCavalier,
  budgetDuTourDeCourse,
  mountOf,
  depenserLeMouvement,
  prendreToutLeMouvement,
  reserveDeCourse,
  movementRemaining,
  courtSansAction,
  prendreLActionDeLaMonture,
} from '../mount';
import { ciblesDeLaVisee, gacherLaVisee } from '../visee';
import { coqueDuSansTour, posteDeLaBataille, armeDeLaRecharge, seuilDeRecharge } from '../monde/shipPostes';
import { crewedFireWeapon } from '../../engine/crewedWeapon';
import { PSY, difficulteDEntreeEnFrenesie } from '../../engine/psychology';
import { opPsy } from '../../engine/psych/opsPsy';
import { voileDuLieu } from '../meteoDuLieu';
import { magieDuLieu, sceneDuLieu } from '../magieDuLieu';
import { sortLu } from './surincantation';
import { reachable, enCourant, tileKey, tileFromKey, arretSurLeChemin } from '../monde/path';
import type { Pt } from '../monde/path';
import { bus, EVT } from '../bus';
import { risquerLeLieu } from '../integrite';
import { courirDansLeNoir } from '../tenebres';
import { tailleCourante } from '../../engine/size';
import { moveEnv } from '../monde/combatGeometry';
import { objetDuNarratif } from '../monde/resolveursDuNarratif';
import { adjacentAuMeneur } from '../effets/environnement';
import { changerLesZones } from '../effets/echeances';
import { aiDriven, withActingSeat } from '../netOwnership';
import { siegeDe } from '../sieges';
import { jouerLesFinsDEffet } from './testsSubis';
import { jouerPourLIA } from '../piloteDeCascade';
import { monoStep, idDansLaSequence, ouvrirLEtape, openChoice } from '../rollSeam';
import { participantsDuJet } from '../jetDeGroupe';
import type { BuiltCascadeStep } from '../stepBrand';
import { entreeDeGeste } from '../../engine/journal';
import type { EntreeDuJournal } from '../../engine/journal';
import { markActed, sealApproachMoves } from './tourPilote';
import { activeCombatant } from './arme';
import { accorderLesSols } from './coup';
import { castContextMods } from './contexteDuSort';
import type { SpellData } from './arme';
import { menerLeCouple } from './crochets';

/** Le genre d'étape du choix de la cible de la visée. CRB 036 l.175 */
export const VISEE_KIND = 'cibleDeVisee';

/** Ouvre l'Action de Viser de `tireur` : contre le seul adversaire en vue, sinon par l'étape de son choix, quand la visée
 *  retient sa cible (`ciblesDeLaVisee`) ; sans cible quand elle n'en retient pas. LDB 14 l.61 ; CRB 036 l.175 */
export function startVisee(get: Get, set: SetFn, tireur: Combatant): void {
  const cibles = ciblesDeLaVisee(garanti(get().battle, tireur.id, 'combat de la visée'), get().scene, voileDuLieu(get(), tireur), tireur, get().catalogue);
  if (!cibles) return viser(get, set, tireur, undefined);
  const [premier] = cibles;
  if (!premier) return;
  if (cibles.length === 1) return viser(get, set, tireur, premier);
  openChoice(get, set, {
    title: tr('fenetre.viser'), purpose: 'test', id: idDansLaSequence(get, VISEE_KIND), kind: VISEE_KIND, label: tr('fenetre.viser'), actorId: tireur.id,
    options: cibles.map((c) => ({ key: c.id, label: nomDe(c) })), defaultChoice: premier.id, meta: { source: entiteDAction('visee') }, annulable: {},
  });
}

/** `tireur` prend l'Action de Viser, sur `cible` quand la visée la retient. LDB 14 l.61 ; CRB 036 l.175 */
export function viser(get: Get, set: SetFn, tireur: Combatant, cible: Combatant | undefined): void {
  const b = markActed(get, set);
  garanti(inBattleId(b, tireur.id), tireur.id, 'tireur qui vise').aiming = cible ? { cible: cible.id } : true;
  set({ battle: { ...b, action: null, log: prolonger(get(), get().battle!.log, [evDuGeste('visee', { id: tireur.id, nom: nomDe(tireur) }, { verbe: 'joue', entite: { kind: 'action', id: 'visee' }, ...(cible ? { cible: { id: cible.id, nom: nomDe(cible) } } : {}) })]) } });
  bus.emit(EVT.SCENE_DIRTY);
}

// ── La recharge et la dissipation : des Tests de groupe de la cascade (LDB 12 l.187-200) ───────────────────

/** Le genre d'étape de la recharge d'une arme. LDB 62 l.333 */
export const RECHARGE_KIND = 'recharge';
/** Le genre d'étape de la dissipation d'un Sort durable. LDB 46 l.161-165 */
export const DISSIPATION_KIND = 'dissipation';
/** Le genre d'étape du Test d'entrée en Frénésie. LDB 21 l.31 */
export const FRENESIE_KIND = 'frenesie';
/** Le genre d'étape d'un Round de Test étendu de Focalisation. LDB 46 l.131-135 */
export const FOCALISATION_KIND = 'focalisation';
/** Le genre d'étape du Test de Calme qui laisse approcher une source de Peur. LDB 21 l.27 */
export const APPROCHE_KIND = 'approche';
/** Le genre d'étape du Test de Course. LDB 15 l.41 */
export const COURSE_KIND = 'course';

/** `c` a-t-il encore une Action à donner ce Round : son tour n'est pas passé, son Action n'est pas déjà due, et il n'est
 *  pas déjà engagé sur une coque. LDB 13 l.23 ; MDG 72 l.48 */
export function aUneActionADonner(battle: BattleState, c: Combatant): boolean {
  return !aAgiCeRound(battle, c.id) && !c.loseNextAction && !Object.values(battle.crewActed ?? {}).some((ids) => ids.includes(c.id));
}

/** L'Action de chacun de `payeurs` : l'actif paie par son tour (`markActed`), ou par son Mouvement quand l'action
 *  `source` coûte le Mouvement (`coutDeLAction`) ; un combattant sans tour propre, par son engagement du Round sur sa coque
 *  (`crewActed`) ; un autre, par l'Action de son tour à venir (op `loseTurn`). Rend les faits du journal.
 *  LDB 13 l.23, l.106 ; LDB 12 l.189 ; MDG 72 l.32, l.48 ; VDM 10 l.139 ; LDB 10 l.362 */
export function payerLesActions(get: Get, set: SetFn, aPayer: readonly string[], source: EffectSource | undefined): Applique {
  const battle = get().battle;
  if (!battle) {
    set(touchActors(get()));
    return [];
  }
  const payeurs = [...new Set(aPayer)];
  const faits: Applique = [];
  let crewActed = battle.crewActed;
  for (const id of payeurs) {
    const c = inBattleId(battle, id);
    if (!c || id === activeCombatant(battle)?.id) continue;
    gacherLaVisee(battle, c, 'action', get().catalogue);
    const coque = coqueDuSansTour(battle, id);
    if (coque) crewActed = withCrewActed(crewActed, coque.id, [id]);
    else faits.push(...applyOps(c, [{ op: 'loseTurn', what: 'action', cause: 'prise' }], { idNeuf: get().forgerUnId, auteurId: null, catalogue: get().catalogue, source }));
  }
  const actif = activeCombatant(battle);
  const paye = actif && payeurs.includes(actif.id);
  const def = paye && source?.kind === 'action' ? entreeDe('actions', source.id, get().catalogue) : undefined;
  if (paye && def && coutDeLAction(def, actif) === 'mouvement') {
    const b = get().battle!;
    set({ battle: { ...b, action: null, crewActed, ...prendreToutLeMouvement(b, actif, echelleDe(get().scene), get().catalogue), reachable: new Map() } });
    return faits;
  }
  const b = paye ? markActed(get, set) : get().battle!;
  set({ battle: { ...b, action: null, crewActed } });
  return faits;
}

/** L'étape du Test de la recharge de `arme` par `porteur` (`armeDeLaRecharge`), tentée par le porteur et l'équipage de la
 *  pièce qui a encore son Action, un seul aidant adjacent au jeteur. LDB 62 l.333 ; MDG 58 l.13-27 ; LDB 12 l.187-200 */
function etapeDeRecharge(get: Get, porteur: Combatant, arme: Weapon, { chargee, munition, piece, present }: ReturnType<typeof armeDeLaRecharge>, indice: number): BuiltCascadeStep | undefined {
  const s = get();
  const cat = s.catalogue;
  const battle = garanti(s.battle, porteur.id, 'combat de la recharge');
  const w = present != null ? crewedFireWeapon(chargee, present, cat) : chargee;
  const equipage = (piece?.crewIds ?? []).flatMap((id) => {
    const c = inBattleId(battle, id);
    return c && c.id !== porteur.id && aUneActionADonner(battle, c) && !tirInterdit(c, w, cat) ? [c] : [];
  });
  return monoStep({
    id: idDansLaSequence(get, RECHARGE_KIND), kind: RECHARGE_KIND, label: dataLabel(w.label), difficulty: 'intermediaire',
    stake: stakeRef('flux', 'rechargement-test', { values: { indice } }, cat),
    groupe: { membres: [porteur, ...equipage], aidantsMax: 1, sansAidantPropose: true, eligible: (aidant, jeteur, sujet) => adjacentAuMeneur(s, jeteur, sujet, cat)?.(aidant) ?? true },
    // LDB 09 l.44
    test: (c) => {
      const projectiles = attackTestOf(c, w, 'distance', { cat });
      return projectiles.skill ? [{ test: projectiles }, { test: { characteristic: 'capacite-de-tir' } }] : [{ test: projectiles }];
    },
    ligne: { surLaCible: [arme, ...(munition ? [munition] : [])].flatMap((objet) => lignesDeRechargeDeLObjet(objet, cat)) },
    extendedDrTarget: indice, extendedDrDone: reloadProgressOf(porteur, arme),
    meta: { porteur: porteur.id, arme: arme.uid ?? '', source: entiteDAction(piece ? 'rechargement-piece' : 'rechargement') },
    annulable: {},
  }, cat);
}

/** Ouvre la recharge de `arme` par `porteur` (`armeDeLaRecharge`) vers son seuil (`seuilDeRecharge`) : le geste sans
 *  Test (`rechargerSansTest`) hors Test étendu, sinon l'étape de son Test (`etapeDeRecharge`). Rend `'resolue'` jouée sur
 *  place, `'ouverte'` quand sa fenêtre attend, `undefined` sans recharge. Lue par `rechargerLArme` et le tour de l'IA.
 *  LDB 62 l.333 ; CRB 086 l.296 */
export function ouvrirLaRecharge(get: Get, set: SetFn, porteur: Combatant, arme: Weapon): 'resolue' | 'ouverte' | undefined {
  const cat = get().catalogue;
  const vers = armeDeLaRecharge(objetDuNarratif(get().campaignNarratif, cat), porteur, arme, get().battle?.combatants, cat);
  const { seuil, parTest } = seuilDeRecharge(porteur, vers, cat);
  if (!parTest) {
    rechargerSansTest(get, set, porteur, arme, vers, seuil);
    return 'resolue';
  }
  const step = etapeDeRecharge(get, porteur, arme, vers, seuil);
  if (!step) return undefined;
  return ouvrirLEtape(get, set, step, tr('fenetre.rechargement')) ? 'resolue' : 'ouverte';
}

/** La recharge de `arme` par `porteur` portée à `avance` : l'arme chargée (`acheverLaRecharge`) ou son cumul
 *  écrit (`setReloadProgress`), l'Action de chacun de `payeurs` (`payerLesActions`) et l'équipage sans tour propre de la
 *  pièce engagé sur sa coque (`crewActed`) ; rend l'entrée `etendu` de la recharge et les faits du paiement.
 *  MDG 58 l.7-23 ; MDG 72 l.34, l.48 */
function finirLaRecharge(
  get: Get, set: SetFn, porteur: Combatant, arme: Weapon,
  avance: { cumul: number; indice: number; chargee: boolean; unite?: 'actions' }, payeurs: readonly string[], source: EffectSource | undefined,
): Applique {
  const cat = get().catalogue;
  const battle = garanti(get().battle, porteur.id, 'combat de la recharge');
  if (avance.chargee) {
    acheverLaRecharge(objetDuNarratif(get().campaignNarratif, cat), porteur, arme, cat);
    choisirLaMeche(set, porteur, arme);
  } else setReloadProgress(porteur, arme, avance.cumul);
  const faits = payerLesActions(get, set, payeurs, source);
  const piece = porteur.mannedPoste?.item.uid === arme.uid ? porteur.mannedPoste : undefined;
  const coque = piece && posteDeLaBataille(piece.item.uid, battle.combatants)?.porteur;
  const sansTour = (piece?.crewIds ?? []).filter((id) => !battle.order.includes(id));
  if (coque && sansTour.length) set({ battle: { ...get().battle!, crewActed: withCrewActed(get().battle!.crewActed, coque.id, sansTour) } });
  bus.emit(EVT.SCENE_DIRTY);
  const commun = { sorte: 'etendu', porteur: nomDe(porteur), objet: porteurEnVue(get(), porteur.id) ? dataLabel(arme.label) : tr('vision.armeHorsDeVue'), cumul: avance.cumul, cible: avance.indice } as const;
  const entree: EntreeDuJournal = avance.unite ? { ...commun, test: 'rechargeEnActions' } : { ...commun, test: 'recharge' };
  return [entree, ...faits];
}

/** Le geste de recharge sans Test de `arme` par `porteur` : son Action, ajoutée au cumul vers `indice`, ses Actions de
 *  recharge (`seuilDeRecharge`). CRB 086 l.294-296 ; CRB 034 l.9 ; AA 79 l.11-16 (maison) */
function rechargerSansTest(get: Get, set: SetFn, porteur: Combatant, arme: Weapon, { piece }: ReturnType<typeof armeDeLaRecharge>, indice: number): void {
  const cumul = reloadProgressOf(porteur, arme) + 1;
  const source = entiteDAction(piece ? 'rechargement-piece' : 'rechargement');
  const faits = finirLaRecharge(get, set, porteur, arme, { cumul, indice, chargee: cumul >= indice, unite: 'actions' }, [porteur.id], source);
  journaliser(get, set, faits, 'information', { actorId: porteur.id, entite: source });
}

/** Applique la recharge jetée `step` : cumul du Test étendu (`progresDeRecharge`), Avantage d'Évaluer du jeteur, et
 *  l'Action du porteur et des participants, l'aidant exempté hors `recharge-aidant-depense-son-action`
 *  (`finirLaRecharge`). LDB 62 l.333 ; LDB 13 l.106 (arbitrage #3595) ; AA 86 l.9, l.85 ; MDG 58 l.27 */
export function appliquerLaRecharge(get: Get, set: SetFn, step: CascadeStep & { result: CascadeRoll }): Applique {
  const cat = get().catalogue;
  const battle = garanti(get().battle, step.id, 'combat de la recharge');
  const marin = garanti(inBattleId(battle, step.meta?.porteur), step.meta?.porteur, 'porteur de la recharge');
  const servie = marin.weapons.some((w) => w.uid === step.meta?.arme) ? undefined : posteDeLaBataille(garanti(step.meta?.arme, step.id, 'arme de l’étape'), battle.combatants)?.poste;
  const porteur = servie ? auService(marin, servie) : marin;
  const jeteur = garanti(inBattleId(battle, step.actorId ?? ''), step.id, 'jeteur de la recharge');
  const arme = garanti([...porteur.weapons, porteur.mannedPoste && mannedPosteWeapon(porteur, porteur.mannedPoste, cat)].find((w) => w && (w.uid ?? '') === step.meta?.arme), step.meta?.arme, 'arme rechargée');
  const indice = garanti(step.extendedDrTarget, step.id, 'indice de la recharge');
  const { total, done } = progresDeRecharge({ ...step.result, isDouble: isDoubleRoll(step.result.roll) }, reloadProgressOf(porteur, arme), indice, jeteur, arme, cat);
  const gain = step.result.success && reloadGrantsAssessAdvantage(jeteur, cat) ? campGain(get, jeteur, 1, 'contenu') : null;
  const participants = participantsDuJet(step);
  const payeurs = [porteur.id, ...(regleActive('recharge-aidant-depense-son-action', cat) === true ? participants : participants.slice(0, 1))];
  return [...direLElan(jeteur, gain), ...finirLaRecharge(get, set, porteur, arme, { cumul: total, indice, chargee: done }, payeurs, step.meta?.source)];
}

/** Le Sort `spellId` de `casterId` prend fin sur `porteurs` : ses effets et ses États, ses zones, celles des scènes quittées comprises, ses invoqués, puis la fin de ses
 *  effets (`jouerLesFinsDEffet`) et ce qu'elle pose encore de lui. LDB 46 l.163 ; LRCC 23 l.69 ; ADE3 27 l.21 `atteinte`, ce qui le lève, se dit
 *  entre ce qui part et ce que cette fin entraîne. */
export function leverLeSort(get: Get, set: SetFn, porteurs: readonly Combatant[], { spellId, casterId }: { spellId: string; casterId?: string }, dissipe: boolean, atteinte: Applique = []): Applique {
  const lignes: Applique = [];
  const invoque = (c: Readonly<Combatant>): boolean => c.summon?.spellId === spellId && (casterId === undefined || c.summon.byId === casterId);
  const retirerSesPoses = (): void => {
    lignes.push(...retirerLesInvocationsEnScene(get, set, invoque));
    const duSort = (z: BattleZone): boolean => isFromSpell(z, spellId, casterId), siennes = zonesEnJeu(get()).filter(duSort);
    lignes.push(...siennes.map((z) => entreeDeZone(z, 'dissipee')));
    if (siennes.length) lignes.push(...changerLesZones(get, set, zonesEnJeu(get()).filter((z) => !duSort(z))));
    const { sceneInstances } = get(), quittees = Object.entries(sceneInstances).filter(([, m]) => m.zonesPosees?.some(duSort));
    if (quittees.length) set({ sceneInstances: { ...sceneInstances, ...Object.fromEntries(quittees.map(([id, m]) => [id, { ...m, zonesPosees: m.zonesPosees?.filter((z) => !duSort(z)) }])) } });
    accorderLesSols(get, set, siennes);
    const { battle } = get();
    if (!battle) return;
    lignes.push(...retirerLesInvocations(get, set, battle, invoque));
  };
  const retraits = dissipateSpell([...porteurs], spellId, casterId, lignes, get().catalogue);
  retirerSesPoses();
  lignes.push(...atteinte);
  for (const { porteur, echus } of retraits) lignes.push(...jouerLesFinsDEffet(get, set, porteur, echus, dissipe, retraits));
  retirerSesPoses();
  return lignes;
}

/** Le contexte du jet naturel de Focalisation de `spell` par `lanceur` : la mer, la magie du lieu, ses lignes et leur somme
 *  (`castContextMods` sans cible, Vents Tourbillonnants), et les sources d'Avantage du lieu (`sourcesDeFocalisation`). Lu par
 *  l'étape (`etapeDeFocalisation`), et avant le dé (`jete` faux : les seuls Vents que `lanceur` a perçus) par l'estimation de
 *  l'IA (`buildAiInput`). LDB 48 l.201, l.686 ; LDB 46 l.182-192 ; CRB 070 l.71 */
export function jetNaturelDeFocalisation(
  s: Jeu, lanceur: Combatant, spell: SpellLike, cat: Catalogue, jete = true, rituel?: RituelEnCours,
): { sea: ReturnType<typeof seaMagicContext>; env: MagieDuTest; mods: ModLine[]; extraMod: number; sources: LigneDeSource[] } {
  const ctx = castContextMods(s, lanceur, lanceur, spell, { skipWard: true, kind: 'focalisation', rituel }, cat);
  const vents = ventsAnnonces(s.battle?.windsOfMagic, lanceur, spell, jete);
  const env: MagieDuTest = { ...magieDuLieu(s, lanceur), foule: ctx.foule.dr };
  return {
    sea: seaMagicContext(s, lanceur), env, mods: vents ? [...ctx.mods, vents] : ctx.mods, extraMod: ctx.total + (vents?.value ?? 0),
    sources: [...ctx.foule.sources, ...sourcesDeFocalisation(lanceur, spell, { ...env, environment: sceneDuLieu(s)?.environment }, cat)],
  };
}

/** Le Sort que focalise l'étape `step`, au Domaine et par le Vent où elle le focalise (`meta.domaine`, `meta.canal`),
 *  tel que `lanceur` lit son Rituel (`meta.rituel`, `sortLu`). HEPG 35 l.29 ; EDOC 104 l.25 ; VDM 12 l.11 */
export function sortDeLaFocalisation(step: Pick<CascadeStep, 'meta'>, lanceur: Combatant, cat: Catalogue): SpellData & Pick<SpellLike, 'canal'> {
  const { domaine, canal, rituel, sort: id } = step.meta ?? {};
  const imprime = garanti(entreeDe('spells', id, cat), id, 'Sort focalisé'), sort = rituel ? sortLu(lanceur, imprime, rituel, cat) : imprime;
  return { ...sort, ...(domaine ? { domain: { id: domaine } as SpellData['domain'] } : {}), ...(canal ? { canal } : {}) };
}

/** Le Critique et la Maladresse du Round de Focalisation jeté `step`, dé choisi compris. LDB 46 l.139, l.143 ; LDB 17 l.68 */
export function critiqueDeLaFocalisation(s: Jeu, step: Pick<CascadeStep, 'id' | 'actorId' | 'meta'> & { result: CascadeRoll }, cat: Catalogue): Pick<FocusResult, 'isCritical' | 'isFumble'> {
  const caster = garanti(actorIn(s, step.actorId ?? ''), step.id, 'lanceur de la Focalisation');
  const { roll, success } = step.result;
  return critiqueEtMaladresseDeFocalisation({ roll, success, isDouble: isDoubleRoll(roll) }, auVentDuLieu(caster, sortDeLaFocalisation(step, caster, cat), magieDuLieu(s, caster), cat), seaMagicContext(s).atSea, cat);
}

// Le pilote ne survit pas à la fermeture de l’étape. Au rejeu, retrouver celui du porteur
// pour que le clic passe les mêmes contrôles et ouvre ses fenêtres au bon siège.
export function reprendreLeClic(get: Get, acteurId: string, clic: () => void): void {
  chainStep(get, () => {
    const s = get();
    const acteur = porteurParId(s, acteurId);
    if (!acteur) return;
    if (s.battle && aiDriven(s, acteur)) jouerPourLIA(get, acteurId, clic);
    else withActingSeat(siegeDe(s, acteurId), clic);
  });
}

/** Applique le Test d'approche jeté `step` : `battle.fearGate`, et sur une réussite le geste retenu (`retenuParLaPeur`)
 *  rejoué par son clic, au siège du porteur, une fois l'étape close (`chainStep`). LDB 21 l.27 */
export function appliquerLApproche(get: Get, set: SetFn, step: CascadeStep & { result: CascadeRoll }): void {
  const battle = garanti(get().battle, step.id, 'combat de l’Approche');
  const porteur = garanti(inBattleId(battle, step.actorId ?? ''), step.id, 'porteur de l’Approche');
  const ok = step.result.success;
  set({ battle: { ...battle, fearGate: ok ? 'passed' : 'failed' } });
  if (ok) {
    const { adversaire, intentionId, x, y, z } = step.meta ?? {};
    const opts = { confirm: true, ...(intentionId === undefined ? {} : { intentionId }) };
    reprendreLeClic(get, porteur.id, () => {
      // La cible du couple monté a déjà été choisie avant le Test de Peur.
      if (adversaire !== undefined) get().cliquerLeCombattant(adversaire, { ...opts, skipMountChoice: true });
      else get().cliquerLaCaseDuCombat({ x: garanti(x, step.id, 'colonne de la case visée'), y: garanti(y, step.id, 'rangée de la case visée'), ...(z === undefined ? {} : { z }) }, opts);
    });
  }
}

/** L'étape du Test de Course de `active` le long de `chemin`, au Test du cavalier quand il est monté (`testDuCavalier`).
 *  Lue par `ouvrirLaCourse`. LDB 15 l.41 ; LDB 14 l.177 */
export function etapeDeCourse(get: Get, active: Combatant, chemin: readonly Pt[]): BuiltCascadeStep | undefined {
  const cat = get().catalogue;
  const test = testDuCavalier(garanti(get().battle, active.id, 'combat de la Course'), active, testDeRegle('course', 'courir', cat), cat);
  return monoStep({
    id: idDansLaSequence(get, COURSE_KIND), kind: COURSE_KIND, label: tr('fenetre.course'), actor: active,
    ligne: { test }, difficulty: test.difficulty,
    stake: stakeRef('flux', 'course-test', undefined, cat),
    meta: { source: entiteDAction('course'), chemin: chemin.map((p) => tileKey(p.x, p.y, p.z ?? 0)) },
    annulable: {},
  }, cat);
}

/** Applique le Test de Course jeté `step` : le couple court `meta.chemin` jusqu'à son dernier point dans le budget du Tour
 *  de Course (`budgetDuTourDeCourse`, au DR du jet), et l'Action est prise, celle de sa monture et la sienne, sauf s'il la
 *  dirige librement (`courtSansAction`) ; gratuite (`courseGratuite`), elle n'en prend pas au coureur et verse sa distance
 *  dans la réserve (`reserveDeCourse`). Le Test jeté ferme l'annulation du déplacement.
 *  LDB 15 l.41 ; AA 67 l.13-15 ; LDB 15 l.18-31 ; LDB 21 l.27 ; CRB 035 l.37 ; CRB 036 l.239 */
export function appliquerLaCourse(get: Get, set: SetFn, step: CascadeStep & { result: CascadeRoll }): Applique {
  const battle = garanti(get().battle, step.id, 'combat de la Course');
  const scene = garanti(get().scene, step.id, 'scène de la Course');
  const c = garanti(inBattleId(battle, step.actorId ?? ''), step.id, 'porteur de la Course');
  const from = garanti(c.pos, step.id, 'case du porteur de la Course');
  const chemin = (step.meta?.chemin ?? []).map(tileFromKey);
  const geom = mountOf(battle, c) ?? c;
  const cat = get().catalogue;
  const echelle = echelleDe(scene);
  const gratuite = courseGratuite(c, cat);
  const budget: Pick<BattleState, 'runBudget' | 'reserveDeMouvement'> = gratuite
    ? { reserveDeMouvement: reserveDeCourse(battle, c, step.result.sl, echelle, cat) }
    : { runBudget: budgetDuTourDeCourse(battle, c, step.result.sl, echelle, cat) };
  const range = movementRemaining({ ...battle, ...budget }, c, echelle, cat);
  const env = enCourant(moveEnv(scene, battle, geom, cat));
  const arret = arretSurLeChemin(scene, chemin, reachable(scene, from, range, env, cat), range, env, cat);
  const stop = arret?.chemin[arret.chemin.length - 1];
  let cost = 0;
  let court = false;
  if (arret && stop && (stop.x !== from.x || stop.y !== from.y)) {
    const sub = arret.chemin;
    cost = arret.cout;
    menerLeCouple(get, set, c, sub, sub, 'course');
    const dest = chemin[chemin.length - 1];
    court = stop.x !== dest.x || stop.y !== dest.y;
  }
  const lignes = [entreeDeGeste({ id: c.id, nom: nomDe(c) }, { verbe: 'courir', cases: cost, ...echelleDuFait(scene), ...(court ? { court: true as const } : {}) })];
  const monture = mountOf(battle, c);
  if (monture) prendreLActionDeLaMonture(monture);
  const sansAction = gratuite || courtSansAction(battle, c, cat);
  if (sansAction) sealApproachMoves(get, set, c);
  const b = { ...(sansAction ? garanti(get().battle, step.id, 'combat de la Course') : markActed(get, set)), ...budget };
  set({ battle: { ...b, ...depenserLeMouvement(b, c, cost, cat), moveSnapshot: null, action: null, reachable: new Map(), preview: null } });
  journaliser(get, set, lignes, 'deplacement', { actorId: c.id, entite: entiteDAction('course') });
  if (cost) (monture ?? c).aCouru = true;
  if (cost) courirDansLeNoir(get, set, c);
  if (cost) risquerLeLieu(get, set, c, { actes: ['course'], taille: tailleCourante(c) });
  return lignes;
}

/** L'étape du Test de Force Mentale d'entrée en Frénésie de `porteur`, à la Difficulté de `frenesie-difficulte`. Lue par
 *  `entrerEnFrenesie` et le critère de l'IA. LDB 21 l.31 */
export function etapeDeFrenesie(get: Get, porteur: Combatant): BuiltCascadeStep | undefined {
  const cat = get().catalogue;
  return monoStep({
    id: idDansLaSequence(get, FRENESIE_KIND), kind: FRENESIE_KIND, label: tr('fenetre.frenesie'), actor: porteur,
    ligne: { test: { characteristic: 'force-mentale', contexte: 'frenesie', psych: PSY.frenesie } }, difficulty: difficulteDEntreeEnFrenesie(cat),
    stake: stakeRef('flux', 'frenesie-test', undefined, cat),
    meta: { source: entiteDAction('frenesie') },
    annulable: {},
  }, cat);
}

/** Applique le Test d'entrée en Frénésie jeté `step` : la Frénésie posée sur une réussite, et l'Action du porteur
 *  (`payerLesActions`). LDB 21 l.31 */
export function appliquerLaFrenesie(get: Get, set: SetFn, step: CascadeStep & { result: CascadeRoll }): Applique {
  const battle = garanti(get().battle, step.id, 'combat de la Frénésie');
  const porteur = garanti(inBattleId(battle, step.actorId ?? ''), step.id, 'porteur de la Frénésie');
  const geste = step.meta?.source;
  const pose = step.result.success ? poserLaFrenesie(get, porteur, geste) : [];
  set(touchActors(get()));
  return [...pose, ...payerLesActions(get, set, [porteur.id, ...participantsDuJet(step)], geste)];
}

/** Pose la Frénésie sur `porteur`, au nom du `geste`. LDB 21 l.31 */
function poserLaFrenesie(get: Get, porteur: Combatant, geste: EffectSource | undefined): Applique {
  return applyOps(porteur, [opPsy.pose(PSY.frenesie)], { idNeuf: get().forgerUnId, auteurId: null, catalogue: get().catalogue, source: geste });
}

/** L'entrée en Frénésie sans Test de `porteur`, qui la maîtrise (`frenesieMaitrisee`) : la Frénésie posée, sans Action ni
 *  Test. CRB 021 l.59 ; CRB 034 l.39 */
export function entrerEnFrenesieSansTest(get: Get, set: SetFn, porteur: Combatant): void {
  const pose = poserLaFrenesie(get, porteur, entiteDAction('frenesie'));
  set(touchActors(get()));
  journaliser(get, set, pose, 'frenesie', { actorId: porteur.id, entite: entiteDAction('frenesie') });
}
