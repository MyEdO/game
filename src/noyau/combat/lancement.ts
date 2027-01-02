/** Lancer un Sort : la zone posée, le renoncement, le Sort garanti ou tiré au hasard. */

import type { Get, Set as SetFn } from '../flowTypes';
import { voileDuLieu } from '../meteoDuLieu';
import type { Jeteur } from '../../engine/tests';
import { garanti } from '../../lib/garanti';
import { attaqueDeLEtape, etapeDAttaqueCourante } from '../etapeDAttaque';
import { actorIn, inBattleId, porteurParId } from '../monde/combatants';
import {
  applyIncomingAdvantage,
  attackWeaponOf,
  manoeuvreOfferte,
  paireDeLaDoubleFrappe,
  resolveSpell,
  surprendreParLInvisible,
  tourbillonOffert,
} from './arme';
import { attackHandGate } from '../../engine/combat';
import { testerLaMain } from './attaque';
import { agressionDe, faitsDuSort, franchirLaPorte } from '../infraction';
import { atteintsDeLAttaque } from './critique';
import { objetDuNarratif } from '../monde/resolveursDuNarratif';
import { avecSesAcquis, sansSesAcquis } from '../../engine/suspension';
import { jeterLAttaqueEnAttente, refusDuJetNul } from './resolution';
import { controlsCombatant } from '../netOwnership';
import { refuserGeste } from '../refusVisible';
import { passerDevant, passerLEtapeCourante } from '../piloteDeCascade';
import { pushStep } from '../cascade';
import { coupNonParti, poursuivreSansLeCoup } from './porterLeCoup';
import { distanceDeLAttaque, tirImposeEnAttente } from './environnement';
import { enfilerAuJournal, revealPurpose } from '../effets/journal';
import { payerLaCharge } from '../consumableFlow';
import { varierLaReserve } from '../../engine/talentEffects';
import { journaliser } from '../combatLog';
import { detruireLesHordes } from './vortex';
import { type Applique, entreeDeFait } from '../../engine/faits';
import { finDEffet, removeActiveEffects } from '../../engine/conditions';
import { distanceDeCombat } from '../monde/lineOfSight';
import { reglerLAttaque } from './attaqueEnCours';
import { poseDeLaZone } from '../targetingHolder';
import { incantationCourante, incantationEnCours, reglerLIncantation } from '../etapeDIncantation';
import { desDuTestDus, finirLIncantation } from './jetDIncantation';
import type { Pt } from '../monde/path';
import {
  castRefused,
  domaineDe,
  formeDuLancer,
  optionDeDepart,
  refusSurLaCase,
  zonesDuLancer,
} from './incantation';
import { deplacerLesZones, placedZoneValidAt, placingZoneOf, poseDuSort, visesDeLaPose } from './poseDuSort';
import { voisinsDeLaZone, detruireLesHordesVoisines } from './apresLeLancer';
import type { PoseCouverte, PoseDeZone } from '../monde/zones';
import { choixDuLanceur, drDeSurincantation, effectiveSpellOf, epreuveDue } from './surincantation';
import { ancreDeLaZdE } from '../../engine/spellRange';
import {
  type CastResult,
  niSansFocalisation,
  porteeDeLaVisee,
  toucheParLIncantation,
} from '../../engine/magic';
import { type MissileResult, castAfterCrit, entreeDIncantation, evaluateMissile, lancementSansTest } from '../../engine/testDeMagie';
import { castInfoIsPrayer } from '../../engine/canauxDeMagie';
import { surincantationDueALaTempete } from './tempeteDuSort';
import { agitApresSaPose, centreDirectDeLaZone, deDuSortDu, dureeDuLancer, pousserLeDeDuSort, sourceDuSort, toucheSansJet } from './lancer';
import { echelleDe, echelleDuFait } from '../../geometry/grid';
import type { EntreeDuJournal } from '../../engine/journal';
import type { RaisonDuRefus } from '../../engine/raisonsDuRefus';
import { distanceEntre } from '../../engine/grid';
import { castSightBlocked } from './deplacement';
import type { CoupRetenu } from '../pendings/gels';
import { jouerFlowEntier } from '../effets/marche';
import { spellIsOffensive, sortDansSaZone } from '../../engine/polariteDesOps';
import { testAvantLHostilite } from '../../engine/ops/contexte';
import { etapeDeProtection } from './protection';
import { zonesDuSort } from './zoneDuSort';
import { EVT, bus } from '../bus';
import { chainStep } from '../enchainerEtape';
import { reprendreLeClic } from './etapes';
import type { LaissezPasser } from '../../engine/actesReconnus';
import type { IncantationEnCours } from '../pendings/incantation';
import type { Combatant } from '../../engine/types';
import { projectileFrappe } from './flowEval';
import { overcastDurationParts, overcastSourceOf } from '../../engine/overcast';
import { dansUnEvenement } from './triggeredTest';
import { applyCast } from './resolutionDuSort';
import type { SortJoue } from '../pendings/coup';
import { magieDuLieu } from '../magieDuLieu';
import { autourDe, jouerLeSortLance } from './imparfaite';
import { jouerLeLancer } from '../contactDuSort';
import { testDuContact } from '../../engine/sortDeContact';
import { toucherLesCouverts } from './sortSurCible';
import type { PendingMiscastStep } from '../pendings/incident';
import { isInanimate } from '../../engine/structures';
import { pushDie } from '../etapesSansTest';
import { t as tr } from '../../i18n';
import { refLabel } from '../../data/schemas/catalogue/libelles';
import { nomDe } from '../../engine/nom';
import { hebergerLesCibles } from '../combatPlacement';


/** Le jet de l'étape d'attaque courante (`jetDAttaque.fluxDAttaque`, `onRoll`). */
export function lancerLAttaque(get: Get, set: SetFn, jeter: Jeteur): void {
  const { battle } = get();
  const etape = garanti(etapeDAttaqueCourante(get()), 'attaque', 'étape de l’attaque à lancer');
  const pa = garanti(attaqueDeLEtape(etape), etape.id, 'attaque à lancer');
  const attacker = porteurParId(get(), pa.attackerId);
  const target = porteurParId(get(), pa.targetId);
  if (!attacker || !target) return;
  // « Des deux armes » tient aussi l'arme de la main secondaire ; la principale est éprouvée à la déclaration
  // (`openAttackCascade`). AA 46 l.49 ; LDB 10 l.763-769
  const seconde = pa.dualMode && !pa.secondeMainEprouvee ? paireDeLaDoubleFrappe(get, attacker)?.secondaire : undefined;
  if (seconde?.uid && attackHandGate(attacker, seconde.uid)) return testerLaMain(get, set, attacker, 'secondaire', { mode: 'deuxArmes' });
  // L'arme réglée dans la fenêtre change ceux que le coup atteint. LDB 40 l.29-31
  const passe = pa.suite?.passe ?? franchirLaPorte(get, set, attacker, atteintsDeLAttaque(get, pa).map(agressionDe), { verbe: 'jetLancer', args: ['cascade', etape.id] }, pa.cleave ? { enchaine: true } : {});
  if (!passe) return;
  const weapon = attackWeaponOf(objetDuNarratif(get().campaignNarratif, get().catalogue), get().scene, battle, attacker, target, pa, get().catalogue, voileDuLieu(get(), attacker));
  surprendreParLInvisible(get, attacker, target);
  applyIncomingAdvantage(get, set, attacker, target, weapon); // LDB 14 l.202 ; LDB 16 l.125, avant le jet
  const prix = pa.tourbillon ? tourbillonOffert(get()) : undefined;
  const octroi = pa.manoeuvre ? manoeuvreOfferte(get()) : undefined;
  if (weapon.manoeuvre?.acquisAdversesSuspendus) target.activeEffects = sansSesAcquis(target, weapon.manoeuvre).activeEffects; // AA 85 l.30
  const jet = jeterLAttaqueEnAttente(get, pa, attacker, target, weapon, jeter);
  if (!jet) {
    target.activeEffects = avecSesAcquis(target).activeEffects;
    if (controlsCombatant(get(), attacker)) refuserGeste(get, set, refusDuJetNul(get, attacker, target, weapon, pa.tirImmobile));
    passerLEtapeCourante(get, set, () => { if (pa.suite) return poursuivreSansLeCoup(get, set, attacker, pa.suite); });
    return;
  }
  const impose = pa.deImpose === undefined ? undefined : tirImposeEnAttente(get());
  if (impose) enfilerAuJournal(get, set, payerLaCharge(get, set, attacker, impose), attacker.id);
  // DPG 21 l.203
  const depense = prix === undefined ? null : varierLaReserve(attacker, 'fortune', -prix, get().catalogue);
  if (depense) journaliser(get, set, [entreeDeFait(attacker, depense)], 'information', { actorId: attacker.id });
  // AA 85 l.9, l.28
  if (octroi) {
    const sortie: Applique = [];
    const usees = removeActiveEffects(attacker, (e) => e === octroi.effet, sortie, get().catalogue);
    journaliser(get, set, [...usees.map((e) => finDEffet(attacker, e)), ...sortie], 'information', { actorId: attacker.id });
  }
  const distanceTiles = weapon.type === 'distance' ? distanceDeLAttaque(get(), attacker, target, weapon, get().catalogue) : distanceDeCombat(get().scene, attacker, target, get().catalogue);
  reglerLAttaque(get, set, { passe, ...jet, distanceTiles });
}

/** Renoncer à l'incantation de l'étape courante (`fluxDIncantation`, `onCancel`). Un jet lancé n'arrive ici que sa zone en pose
 *  (`clotures.annuler`). LDB 47 l.15, l.28 */
export function renoncerALIncantation(get: Get, set: SetFn): void {
  if (poseDeLaZone(garanti(incantationCourante(get()), 'incantation', 'incantation annulée'))) renoncerALaPose(get, set);
  else finirLIncantation(get, set);
}

/** Dépose la zone en cours sur `pt` — dispatch par source (chaque consommateur garde ses gates). */
export function commitPlacedZone(get: Get, set: SetFn, pt: Pt): void {
  const pz = placingZoneOf(get(), get().catalogue);
  if (!pz) return;
  switch (pz.source) {
    case 'incantation': castCommitZone(get, set, pt); return;
    case 'deplacement': {
      const deplacee = get().pendingZoneADeplacer;
      if (!deplacee || !placedZoneValidAt(get, pz, pt)) return;
      const siennes = zonesDuLancer(get().battle, deplacee, get().catalogue), suivante = deplacee.zoneId === undefined ? undefined : siennes[siennes.findIndex((z) => z.id === deplacee.zoneId) + 1]?.id;
      set({ pendingZoneADeplacer: suivante === undefined ? null : { ...deplacee, zoneId: suivante } });
      journaliser(get, set, deplacerLesZones(get, set, deplacee, pt), 'sort', { actorId: deplacee.casterId });
      return;
    }
    case 'siege': get().poserLePointDImpact(pt); return; // pilonnage indirect → ouvre la modale de tir sur la case
    default: pz.source satisfies never;
  }
}

/** POSE de la zone d'un SORT (après le jet et la Surincantation) : gates portée (LDB 47) + Ligne
 *  de Vue vers le point (LDB 46 l.124) et de la case (`refusSurLaCase`), puis applique le MÊME jet à tous les combattants du
 *  rayon FINAL (`resoudreLeSortDeZone`), zone vide comprise. Un occupant qui exige un Test avant un acte hostile
 *  (`testAvantLHostilite`) le fait jeter avant ; manqué, il n'est pas visé. TOS 28 l.13, l.190 */
export function castCommitZone(get: Get, set: SetFn, pt: PoseDeZone['centre']): void {
  const pc = incantationEnCours(get());
  const battle = get().battle;
  if (!pc?.zone || !pc.result || !battle) return;
  const { zone } = pc;
  const poser = (ou: { center?: Pt } = {}): void => reglerLIncantation(set, { zone: { ...zone, ...ou, placing: false } });
  const caster = inBattleId(battle, pc.casterId);
  const spell = effectiveSpellOf(pc, caster, get().catalogue);
  if (!caster?.pos || !spell) return;
  const ancrage = ancreDeLaZdE(spell);
  const res = pc.result;
  if (ancrage === 'target' || !castAfterCrit(res, pc.critChoice)) return;
  // Un Test ou un dé dû passe avant la pose, qu'il peut changer. HEPG 42 l.95, l.163 ; VDM 85 l.103
  if (desDuTestDus(set, get(), pc, caster) || epreuveDue(pc, caster, get().catalogue) || deDuSortDu(spell, caster, get().catalogue, pc.garanti) || surincantationDueALaTempete(get(), pc, caster, spell)) {
    poser();
    get().jetValider('cascade');
    return;
  }
  const centre = centreDirectDeLaZone(get, spell, caster, undefined) ?? poseDuSort(get, pt);
  const forme = garanti(formeDuLancer(get(), pc, spell, caster, get().catalogue), spell.id, 'forme de la Zone d’Effet');
  const range = porteeDeLaVisee(forme, spell, caster, pc.overcast?.range ?? 0, echelleDe(get().scene), get().catalogue);
  const refus: RaisonDuRefus | null = ancrage !== 'caster' && range != null && distanceEntre(echelleDe(get().scene), caster.pos, centre) > range
    ? { motif: 'zoneHorsDePortee', sort: { id: spell.id }, portee: range, ...echelleDuFait(get().scene) }
    : ancrage !== 'caster' && castSightBlocked(get, caster, centre) ? { motif: 'sansLigneDeVue', sort: { id: spell.id } }
      : refusSurLaCase(get(), caster, spell, centre);
  if (refus) {
    castRefused(get, set, caster, refus);
    return;
  }
  const { cases, vises } = visesDeLaPose(get(), pc, caster, spell, forme, centre);
  const apresSaPose = agitApresSaPose(spell);
  const coup: CoupRetenu = { mode: 'incantation', ...(ancrage === 'point' ? { pose: { ...pt } } : {}) };
  const passe = franchirLaPorte(get, set, caster, faitsDuSort(caster, vises, spell, get().catalogue, pc.formeChoisie), coup);
  if (passe === 'attend' || passe === 'perdu') {
    jouerFlowEntier(coupNonParti(get, set, caster, coup, passe));
    return;
  }
  const garde = !apresSaPose && spellIsOffensive(spell, get().catalogue) ? vises.find((c) => !pc.gardes?.[c.id] && testAvantLHostilite(caster, c)) : undefined;
  if (garde) {
    reglerLIncantation(set, { zone: { ...zone, autoCenter: { ...centre }, placing: false }, counterspellRouted: true });
    passerDevant(get, set, () => pushStep(set, () => etapeDeProtection(get, caster, garde, { sortRetenu: { spellId: spell.id, enZone: true } }), 'combat'));
    return;
  }
  const pose = { centre: { ...centre }, cases, forme };
  poser({ center: { ...centre } });
  if (!apresSaPose && !zonesDuSort(spell, caster, get().catalogue).length) bus.emit(EVT.ANIM_AOE, { de: caster.id, centre: { ...centre }, tiles: cases, sort: spell.id, ...domaineDe(spell) });
  if (spellIsOffensive(sortDansSaZone(spell), get().catalogue)) journaliser(get, set, detruireLesHordes(get, set, cases), 'sort');
  resoudreLeSortDeZone(get, set, passe, pc, caster, spell, res, apresSaPose ? [] : vises, pose);
}

/** Le lanceur renonce à ce que son sort jeté enfreindrait : les cibles que la Surincantation ajoute d'abord, puis toutes. Joué une
 *  fois rendu le geste en cours (`chainStep`). LDB 40 l.25-31 ; LDB 41 l.76 */
export function renoncerAuLancement(get: Get, set: SetFn): void {
  chainStep(get, () => {
    const pc = incantationEnCours(get());
    const caster = pc?.result ? actorIn(get(), pc.casterId) : undefined;
    if (!pc || !caster) return;
    if (pc.extraTargetIds?.length) {
      reglerLIncantation(set, { extraTargetIds: [] });
      return reprendreLeClic(get, caster.id, () => get().jetValider('cascade'));
    }
    renoncerALaPose(get, set);
  });
}

/** Le lanceur renonce à toute cible de son sort jeté, zone à poser comprise : il se résout sans elles.
 *  LDB 47 l.28 */
function renoncerALaPose(get: Get, set: SetFn): void {
  const pc = incantationEnCours(get());
  if (!pc?.result) return;
  const caster = actorIn(get(), pc.casterId);
  const spell = effectiveSpellOf(pc, caster, get().catalogue);
  if (!caster || !spell) return;
  const passe = franchirLaPorte(get, set, caster, faitsDuSort(caster, [], spell, get().catalogue, pc.formeChoisie), { verbe: 'jetAnnuler', args: ['cascade'] }, { enchaine: true });
  if (passe) resoudreLeSortDeZone(get, set, passe, pc, caster, spell, pc.result, [], null);
}

/** Résout la tentative d'un Sort de ZONE sur `targets`, vides pour une zone jamais posée ou posée dans le
 *  vide (LDB 47 l.28), `pose` nulle quand le lanceur y renonce : l'étape d'incantation se passe, dont `applyCast` est la suite (`finirLIncantation`). Le tour de
 *  l'IA reprend au dénouement de sa séquence (`dispatchCascadeDone`). */
export function resoudreLeSortDeZone(
  get: Get, set: SetFn, passe: LaissezPasser, pc: IncantationEnCours, caster: Combatant, spell: NonNullable<ReturnType<typeof effectiveSpellOf>>,
  res: CastResult & Partial<MissileResult>, targets: readonly Combatant[], pose?: PoseCouverte | null,
): void {
  const premiere = targets.find((t) => projectileFrappe(caster, spell, t, get().gameTime, get().catalogue));
  const r1 = pc.missile && res.cast && premiere ? evaluateMissile(caster, premiere, spell, res, undefined, undefined, get().catalogue) : res;
  const ocDur = overcastDurationParts(overcastSourceOf(spell), pc.overcast?.duration ?? 0, get().catalogue);
  finirLIncantation(get, set, () => dansUnEvenement(() => applyCast(get, set, passe, caster, targets, spell, r1, pc.missile, pc.critChoice, {
    durationMult: ocDur.mult,
    durationBonusRounds: ocDur.bonusRounds,
    overcastDurationSteps: pc.overcast?.duration ?? 0,
    drDOption: pc.overcast?.option ?? 0,
    formeChoisie: pc.formeChoisie,
    overcastDamageSteps: pc.overcast?.damage ?? 0,
    overcastZoneSteps: pc.overcast?.zone ?? 0,
    overcastRangeSteps: pc.overcast?.range ?? 0,
    optionsDeSurincantation: pc.optionsDeSurincantation,
    chosenTableRolls: pc.chosenTableRolls,
    pose,
    rituel: pc.rituel,
    libre: pc.libre,
    garanti: pc.garanti,
    aidants: pc.soutien?.ids,
    drDeSurincantation: drDeSurincantation(caster, pc, spell, get().catalogue),
  }), true));
}

/** Lancer GARANTI de l'Effet d'auteur `castSpell` `mode:'forcerLaReussite'` (#98) et du Sort qu'une Imparfaite détourne
 *  (`pousserLeSortAuHasard`) : aucun jet, DR = NI, sur `target` et, en combat, sur les autres occupants de sa ZdE. Un Projectile
 *  magique les touche (`appliquerTouchePourCible`), un autre Sort se joue par `jouerLeSortLance`, puis l'incantation
 *  garantie se dit. Les dés dus par le Sort tombent d'abord (`pousserLeDeDuSort`), qui reprennent le lancer. Celui que
 *  sa cible oppose ou que son lanceur doit toucher passe par ces Tests (`jouerLeLancer`). LDB 46 l.104, l.108 ; LDB 12 l.160 */
export function lancerLeSortGaranti(get: Get, set: SetFn, caster: Combatant, target: Combatant, spellId: string, des?: SortJoue['desDuSort']): EntreeDuJournal[] {
  const spell = resolveSpell(spellId, get().catalogue);
  if (!spell) return [];
  const option = optionDeDepart(get(), caster, target, spell);
  const joue: SortJoue = { ...choixDuLanceur(spell, option), ...(des ? { desDuSort: des } : {}) };
  const ni = niSansFocalisation(joue, caster, magieDuLieu(get(), caster), get().catalogue);
  if (ni === undefined && !castInfoIsPrayer(spell)) {
    castRefused(get, set, caster, { motif: 'rituelNoFormula', sort: { id: spell.id } });
    return [];
  }
  if (deDuSortDu(joue, caster, get().catalogue, true)) {
    pousserLeDeDuSort(set, caster, joue, get().catalogue, { casterId: caster.id, targetId: target.id, spellId, ...(des ? { des } : {}) });
    return [];
  }
  const sl = ni ?? 0;
  if (get().battle && target.id !== caster.id && (joue.opposed || testDuContact(caster, target, joue, get().catalogue))) {
    const passe = franchirLaPorte(get, set, caster, [], { mode: 'incantation' }, { enchaine: true });
    if (passe !== 'attend' && passe !== 'perdu') {
      jouerLeLancer(get, set, { casterId: caster.id, targetId: target.id, spellId, missile: toucheParLIncantation(joue), result: resultatGaranti(sl, ni, des?.localisation), garanti: true, passe, ...option, ...(des ? { desDuSort: des } : {}) });
    }
    return [];
  }
  const centre = centreDirectDeLaZone(get, joue, caster, target) ?? target.pos;
  const voisins = voisinsDeLaZone(get, caster, joue, centre, [target], 0);
  return [...(joue.voisins ? detruireLesHordesVoisines(get, set, caster, joue, centre, 0) : []), ...(toucheSansJet(joue)
    ? toucherDuSortGaranti(get, set, caster, [...hebergerLesCibles(get, set, [target, ...voisins])], joue, sl)
    : jouerLeSortLance(get, set, caster, target, spell, sl, des, voisins)), entreeDIncantation(caster, spell, { genre: 'lance', dr: sl, garanti: true })];
}

/** Le résultat d'un Sort lancé sans jet au DR `sl`, son surplus compté du NI `ni` ; `localisation` : le dé d'un Projectile. LDB 46 l.104 ; LDB 47 l.17 */
export const resultatGaranti = (sl: number, ni?: number, localisation = 0): CastResult =>
  ({ ...lancementSansTest(sl, localisation), ...(ni === undefined ? {} : { niRequired: ni }) });

/** Touche `cibles` du Projectile magique `spell` lancé sans jet au DR `sl`, à une seule Localisation (`desDuSort.localisation`). LDB 46 l.104 */
function toucherDuSortGaranti(get: Get, set: SetFn, caster: Combatant, cibles: readonly Combatant[], spell: SortJoue, sl: number): EntreeDuJournal[] {
  const cat = get().catalogue;
  const roll = spell.localisation ? 0 : garanti(spell.desDuSort?.localisation, spell.id, 'dé de Localisation du Projectile garanti');
  const res = resultatGaranti(sl, undefined, roll);
  const sourceSpell = sourceDuSort(get(), spell, caster, 0, cat);
  return toucherLesCouverts(get, set, caster, {
    casterId: caster.id, spell, res, margeSurLeNi: 0, critWound: false, duree: dureeDuLancer(get, caster, spell, sl), overcastDamageSteps: 0, overcastDurationSteps: 0, drDOption: 0, ...(sourceSpell ? { sourceSpell } : {}),
  }, cibles.filter((t) => projectileFrappe(caster, spell, t, get().gameTime, cat)));
}

/** Le Sort du contrecoup `ctx` se lance (`lancerLeSortGaranti`) sur l'un de ceux qui se tiennent à `metres` de `caster`, lui
 *  compris, tiré à la porte des dés ; seul, il en est la cible. TT 11 l.70 */
export function pousserLeSortAuHasard(get: Get, set: SetFn, caster: Combatant, ctx: PendingMiscastStep, metres: number): EntreeDuJournal[] {
  const cat = get().catalogue;
  const sort = garanti(ctx.sort, caster.id, 'Sort du contrecoup');
  const candidats = hebergerLesCibles(get, set, autourDe(get, caster, metres, (c) => !c.dead && !isInanimate(c)).vises);
  if (candidats.length < 2) return lancerLeSortGaranti(get, set, caster, caster, sort);
  pushDie(set, {
    id: `sortAuHasard-${caster.id}`, kind: 'sortAuHasard', actorId: caster.id, icon: 'feu/explosif', spec: { n: 1, sides: candidats.length },
    label: tr('eff.ciblage.cible', { label: refLabel('spells', { id: sort }, undefined, cat), candidats: candidats.map((c, i) => `${i + 1} ${nomDe(c)}`).join(', ') }),
    meta: { sort, candidats: candidats.map((c) => c.id) },
  }, revealPurpose('sequence', false));
  return [];
}
