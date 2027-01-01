/** Ce qu'un Sort fait à ses cibles : Projectile, rebond, zone. */

import type { Get, Set as SetFn } from '../flowTypes';
import type { OpsCtx } from '../../engine/ops/contexte';
import { garanti } from '../../lib/garanti';
import { lancerDe } from '../../engine/dispel';
import { resolveSpell } from './arme';
import { frappesALEquipage, pousserLaVictimeDuTir } from './resolution';
import { actorIn, inBattleId } from '../monde/combatants';
import { cargaisonExposeeDe } from '../../engine/navalTraits';
import { type EntreeDuJournal, entreeDEtapeDuSort, entreeDeConsequencePerdue, entreeDeSansObjet } from '../../engine/journal';
import { immuniseAuSort } from '../../engine/traits/dispatch';
import { auDomaineDuLancement, domaineDuLancement } from '../../engine/grimoire';
import { nomDe } from '../../engine/nom';
import { type CastResult, isMagicMissile } from '../../engine/magic';
import {
  type PorteeDuSort,
  drDuSortContre,
  entreeDIncantation,
  evaluateMissile,
  issueDuJetDIncantation,
  modDeZoneContre,
  porteeDuLancement,
  sortDuProjectile,
  sourceDesDegatsDuSort,
  sousLaResistance,
  spellDRModFor,
  talentSpellDRMod,
} from '../../engine/testDeMagie';
import { type IssueDeTest, issueDeMarge } from '../../engine/issueDeTest';
import { markAttacked } from '../../engine/engagement';
import type { LancerDuSort, SortSurLaCible, ToucheDeProjectile } from '../pendings/coup';
import type { RebondDeChaine } from '../pendings/critique';
import { sortSEnPrendA } from '../infraction';
import { dansUnEvenement } from './triggeredTest';
import {
  type PasseDuLancer,
  type ToucheAppliquee,
  aSaLocalisation,
  atteinteDuSort,
  contactManque,
  coupDuProjectile,
  ctxDuLancer,
  effetsDuDomaineEtDuCoeur,
  jetSubi,
  jouerLeFlowDuSort,
  mesuresDuRebond,
  nouvelleLocalisationDuProjectile,
  opDeChaine,
  prochainRebond,
  runCastFlow,
  toucheDuLancer,
} from './lancer';
import { clore } from './apresLeLancer';
import { objetEnJeu, objetsQueViseLeSort, viseParLeSort } from './incantation';
import { type AttackResult } from '../../engine/modeDeCombat';
import { coupApplique, rateSurLocalisationAbsente, toucheNonIgnoree } from '../../engine/toucheResolue';
import { jugerLaLocalisation, toucheATrancher, toucheAvecPrise } from '../../engine/combat';
import { incomingDamageNullified } from '../../engine/mitigation';
import {
  acquerirLesEtapesDuCoup,
  instantaneAvantLeCoup,
  natureDuCoup,
  plaieSurDegats,
  preEncaisser,
  releverLesEtapesDuCoup,
  sortDuCoup,
  sourceDuLancer,
} from './critique';
import { planifierLesCritiques, pousserLaNouvelleLocalisation } from './deroulementDesCritiques';
import {
  destinAvantLesDegats,
  issueNiee,
  ouvrirLaFenetreDuDestin,
  pousserAbsorption,
  pousserSauvegarde,
  runHitModifiers,
  seuilsContre,
  seuilsContreLeSort,
} from './hitModifiers';
import { confierALaFenetre, coupDeLaPerte, retenirLesEffets, sousLeCoup } from './effetsDuCoup';
import type { CoupSuspendu, DeviationCtx } from '../pendings/critique';
import { appliquerLesCritiques, applyCoupCritiqueSec, apresLeCritiqueDe, jouerOuConfier, solderLeCoup } from './critiquesDuCoup';
import type { Applique } from '../../engine/faits';
import { applyZeroWounds } from '../../engine/conditions';
import { isOutOfAction } from '../../engine/poseDesEtats';
import { garderLesBlessures } from '../../engine/reportDesBlessures';
import { checkFocusInterruption } from './focalisation';
import type { Combatant } from '../../engine/types';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { localisationDeLaCoque } from '../../engine/shipBuild';
import { provenanceDuCoup } from '../planDeNavire';
import { sortAttaqueSaCible, spellIsOffensive } from '../../engine/polariteDesOps';
import { evalCondition } from '../../engine/conditionsDuFlux';
import { spellFlowFor } from '../../engine/flowCore';
import { auteurDeLaCause } from '../../engine/fortune';
import { combatConditionCtx } from './flowEval';
import { slBonus, valeurSansTirage } from '../../engine/formule';
import { SANS_DECISION } from './coup';
import type { ContactDuSort } from '../pendings/incantation';
import type { Flow } from '../../data/schemas/defs-scenes/effets';
import { faitsDuLieu } from '../faitsDuLieu';
import { emitCombatEvent } from '../combatEvents';


/** Le crochet d'une op `wounds` à `projectile` : le Sort qui joue l'op touche `cible` d'un Projectile magique, de son lanceur et au DR
 *  du lancer, par la même touche qu'au lancer (`appliquerToucheDeProjectile`). LDB 46 l.104 ; VDM 63 l.267 */
export const crochetDuProjectile = (get: Get, set: SetFn): Required<Pick<OpsCtx, 'onProjectile'>> => ({
  onProjectile: (cible, op, { degats, lieu }, ctx, sortie) => {
    const cat = get().catalogue;
    const lancer = garanti(lancerDe({ spell: ctx.sourceSpell, source: ctx.source }), ctx.sourceSpellId, 'Sort qui émet le Projectile');
    const sort = garanti(resolveSpell(lancer.spellId, cat), lancer.spellId, 'Sort qui émet le Projectile');
    const caster = actorIn(get(), lancer.casterId);
    if (!caster) {
      sortie.push(entreeDeConsequencePerdue({ entite: { kind: 'sort', id: sort.id } }, 'cible'));
      return 0;
    }
    if (immuniseAuSort(cible, { famille: sort.famille, domaine: domaineDuLancement(caster, sort, cat) }, cat)) {
      sortie.push(entreeDeSansObjet(nomDe(cible), { motif: 'immuniteAuxSorts', sort: sort.id }));
      return 0;
    }
    const spell = sortDuProjectile(sort, op, degats);
    // Le DR figé du lancer porte déjà la Résistance à la Magie de qui l'a reçu (`drDuSortContre`). LDB 85 l.302
    const zoneTalentMod = talentSpellDRMod(cible, cat);
    const { sl } = issueDeMarge((ctx.drDIncantation ?? 0) - spellDRModFor(cible, zoneTalentMod, cat));
    const overcastDamageSteps = ctx.overcastDamageSteps ?? 0;
    const res: CastResult = { cast: true, roll: ctx.jet?.roll ?? 0, target: 0, sl, isCritical: false, isFumble: false };
    const mres = evaluateMissile(caster, cible, spell, res, lieu, overcastDamageSteps, cat);
    markAttacked(caster, cible);
    const touche: ToucheDeProjectile = {
      casterId: caster.id, de: caster.id, targetId: cible.id, spell, mres, zoneTalentMod, critWound: false, margeSurLeNi: sl,
      overcastDamageSteps, overcastDurationSteps: 0, drDOption: 0,
    };
    const surUnMarin = !!ctx.jet && !op.localisationAuHasard && op.localisation === undefined && ctx.location === undefined && frappesALEquipage(get(), cible, res.roll).length > 0; // MDG 68 l.20
    const appliquee = surUnMarin ? appliquerTouchePourCible(get, set, cible, touche)
      : dansUnEvenement(() => appliquerToucheDeProjectile(get, set, { ...touche, ...nouvelleLocalisationDuProjectile(touche, cible, cat) }), true);
    sortie.push(...appliquee.lignes);
    return appliquee.blessures;
  },
});

/**
 * LA TOUCHE d'un Projectile magique, APPLIQUÉE (#1508) — HISSÉE hors de la closure d'`applyCast` pour
 * être RÉ-ENTRANTE : la sauvegarde « 1d10 ≥ Indice » se joue à la porte (étape par cible, push SYNCHRONE :
 * la boucle multi-cibles de l'appelant continue), et l'applier de l'étape RAPPELLE cette fonction avec la
 * décision — exactement comme `resolveDeviation` rappelle `applyAttackResult` avec le Critique construit.
 * Sa charge est de la DONNÉE (`ToucheDeProjectile`) : elle voyage sur l'étape.
 *
 * RAMENE ses lignes de journal : l'appelant les place INLINE dans son `logLines` (application immédiate),
 * l'applier en fait les conséquences de l'étape (reprise). Aucune mutation avant la sauvegarde.
 *
 * Elle rend AUSSI son `issue` : une touche SUSPENDUE n'a rien appliqué, et ce que l'appelant fait APRÈS
 * elle (le rebond d'« Attaques en chaîne ») ne se joue qu'à la reprise.
 *
 * Ses Blessures critiques passent par le plan et l'application PARTAGÉS avec le coup d'arme
 * (`planifierLesCritiques`, `appliquerLesCritiques`) ; une fenêtre de Critique la ré-entre avec ses
 * décisions (`ch.critiques`), sur la touche déjà passée par les sauvegardes.
 */
export function appliquerToucheDeProjectile(get: Get, set: SetFn, recue: ToucheDeProjectile): ToucheAppliquee {
  const lignes: EntreeDuJournal[] = [];
  // `actorIn` (combat OU groupe) et non `inBattleId` : un Projectile se lance aussi HORS COMBAT
  // (couture D d'`applyCast`, `battle == null`) — les protagonistes y vivent dans le groupe.
  const caster = actorIn(get(), recue.casterId);
  const cible = actorIn(get(), recue.targetId);
  // Protagoniste disparu entre l'ouverture du dé et sa reprise : la conséquence se DIT (patron `operationsDe`).
  if (!caster || !cible) return { issue: 'cible-absente', lignes: [entreeDeConsequencePerdue({ entite: { kind: 'sort', id: recue.spell.id } }, 'cible')], blessures: 0 };
  const ch = aSaLocalisation(recue, caster, cible, get().catalogue);
  const spell = ch.spell;
  let mres = ch.mres;
  // Un Projectile qui ne touche pas n'a pas de coup : rien ne se dit ni ne s'applique sur cette cible.
  if (!mres.hit || !mres.issue) return clore(get, ch, lignes, mres, 0);
  const ne: AttackResult = { ...coupDuProjectile(ch, mres.issue), ...(incomingDamageNullified(cible, sourceDesDegatsDuSort(caster, ch.spell, get().catalogue), get().catalogue) ? { sansPrise: 'ethere' as const } : {}) };
  // LDB 18 l.53 ; LDB 63 l.32 ; LDB 46 l.30.
  const avecLaLigne = (applique: AttackResult): EntreeDuJournal[] => [
    ...(ch.critWound && !applique.critiques ? [entreeDIncantation(caster, spell, issueDuJetDIncantation(spell, mres, 'critique', get().catalogue))] : []),
    coupApplique(applique),
    ...lignes,
  ];
  // Comme le coup d'arme (`appliquerLaTouche`), la touche se tranche à sa Localisation finale, avant toute sauvegarde :
  // EERC 030 l.39 ; EDOC 084 l.51 ; LDB 18 l.53, l.55.
  if (!ch.critiques && toucheATrancher(ne, cible, get().catalogue)) {
    pousserLaNouvelleLocalisation(get, set, cible, 'localisationDuCoup', { coupALocaliser: { mode: 'projectile', touche: ch, attackerId: caster.id, targetId: cible.id } });
    return { issue: 'suspendue-deviation', lignes, blessures: 0 };
  }
  let coup = jugerLaLocalisation(ne, caster, cible, get().catalogue);
  if (rateSurLocalisationAbsente(coup)) return clore(get, ch, avecLaLigne(coup), { ...mres, hit: false, woundsLost: 0, defenderDefeated: false }, 0);
  // Une RÉ-ENTRÉE de fenêtre de Critique porte la touche déjà passée par les sauvegardes.
  if (!ch.critiques) {
    // Sauvegardes « après la touche » — MÊME registre ordonné que le coup physique
    // (`noyau/combat/hitModifiers`), et c'est SON site unique : Démoniaque/Protection (LDB 85 l.98),
    // Dôme (LDB 47 l.408, qui nomme les attaques magiques), Martyr.
    // La décision d'une fenêtre déjà tranchée voyage sur la touche (`ch.sauvegarde`, `ch.destin`, `ch.absorption`), que la fenêtre suivante
    // emporte : aucun dé ni choix ne se rejoue à la reprise.
    const apresModifiers = runHitModifiers({
      get, set, attacker: caster, target: cible, attaque: 'magique', differe: false,
      res: coup, spell,
      ouvrirSauvegarde: (seuils) => { pousserSauvegarde(set, cible.id, seuils, { mode: 'projectile', touche: ch }); },
      ouvrirAbsorption: (absorption) => { pousserAbsorption(set, cible.id, absorption, { mode: 'projectile', touche: ch }); },
      ouvrirLeDestin: () => {
        ouvrirLaFenetreDuDestin(get, set, { heroId: cible.id, source: 'avantLesDegats', touche: { mode: 'projectile', touche: ch }, cause: { genre: 'coup', assaillantId: caster.id, source: sourceDuLancer(caster.id, spell, mres.sl) } });
      },
    });
    if (apresModifiers.suspendu) return { issue: 'suspendue-sauvegarde', lignes, blessures: 0 }; // suspendu AVANT toute mutation : cette cible reprendra par l'applier
    coup = apresModifiers.res;
    lignes.push(...apresModifiers.consequences);
    mres = {
      ...mres, woundsLost: coup.woundsLost, damage: coup.damage,
      ...(coup.incidents ? { incidents: coup.incidents } : {}), ...(coup.degatsTransferes ? { degatsTransferes: true } : {}),
    };
  }
  // LDB 85 l.98 ; LDB 47 l.408.
  if (!toucheNonIgnoree(coup)) return clore(get, ch, avecLaLigne(coup), mres, 0);
  const currentBefore = cible.wounds.current;
  acquerirLesEtapesDuCoup(get, set, cible.id);
  const avantLeCoup = coupDeLaPerte(cible) ?? instantaneAvantLeCoup(cible); // LDB 17 l.32
  const suspendreSesEtapes = releverLesEtapesDuCoup(get, set, cible.id, avantLeCoup);
  let loc = mres.location ?? 'corps';
  let blessures = 0;
  let infligees = 0;
  let typesDesDegats: readonly string[] = [];
  // LDB 43 l.107 ; LDB 14 l.3.
  if (toucheAvecPrise(coup) && (mres.woundsLost || mres.degatsTransferes || plaieSurDegats(cible, loc, coup))) {
    const touche: ToucheDeProjectile = { ...ch, mres, ...(coup.amorti !== undefined ? { amorti: coup.amorti } : {}), ...(coup.report !== undefined ? { report: coup.report } : {}) };
    const suspendu: CoupSuspendu = { mode: 'projectile', touche };
    const planifie = planifierLesCritiques(get, set, {
      attacker: caster, target: cible, coup: suspendu, decides: ch.critiques ?? [],
    });
    if (!planifie) return { issue: 'suspendue-deviation', lignes, blessures: 0 };
    const { plan, compte } = planifie;
    loc = compte.lieu;
    blessures = compte.compte.blessures;
    const ctx: DeviationCtx = { attackerId: caster.id, attackerKind: caster.camp, weapon: spell.label, coup: suspendu, source: sortDuCoup(suspendu), woundsDealt: blessures };
    const nature = natureDuCoup(get(), ctx, cible);
    typesDesDegats = nature.typesDesDegats ?? [];
    lignes.push(...preEncaisser(cible, loc, blessures, suspendu, caster.id, nature, get().catalogue));
    infligees = appliquerLesCritiques({
      get, set, target: cible, compte, plan, log: lignes, auteur: caster, avantLeCoup, roll: mres.roll ?? 0, ctx,
      apres: apresLeCritiqueDe({ get, set, auteur: caster, cible, lieu: loc, log: lignes, ctx, avantLeCoup }),
    }).infligees;
    const consequences: Applique = [];
    if (cible.wounds.current <= 0 && !cible.dead) applyZeroWounds(cible, caster.id, consequences, get().catalogue, sortDuCoup(suspendu)); // LDB 18 l.15
    lignes.push(...consequences);
  }
  const infligeesALaCible = Math.min(blessures, currentBefore);
  garderLesBlessures(cible, caster, infligeesALaCible, get().catalogue);
  // Interruption de Focalisation : un Projectile magique blesse aussi un focaliseur (LDB 46 l.147).
  if (blessures) checkFocusInterruption(get, set, cible);
  jouerOuConfier(get, set, avantLeCoup, { genre: 'projectile', touche: { ...ch, mres }, lieu: loc, infligees: infligeesALaCible, types: typesDesDegats }, lignes);
  suspendreSesEtapes();
  return clore(get, ch, avecLaLigne({ ...coup, location: loc, woundsLost: blessures, critiques: infligees }), { ...mres, location: loc, woundsLost: blessures }, infligees, blessures, infligeesALaCible);
}

/**
 * UNE touche de Projectile POUR UNE CIBLE (#1508) — ÉCRITURE UNIQUE des pré-traitements qui précèdent
 * l'application : immunité de Domaine (Middenheim, #18), re-localisation d'un Coup Critique
 * (`LDB 18 l.53-55`), Résistance à la Magie (`LDB 85 l.302` / `LDB 10 l.1022`). HISSÉE hors de la closure
 * d'`applyCast` pour être RÉ-ENTRANTE, comme `appliquerToucheDeProjectile` qu'elle appelle : la cible
 * initiale, une cible supplémentaire de Surincantation et un maillon de rebond passent tous par ICI.
 * Sur une coque dont le même jet lit l'Équipage, elle frappe le marin exposé `victimeId`, que son dé (`victimeDuTir`) désigne parmi
 * plusieurs. MDG 68 l.20
 */
export function appliquerTouchePourCible(get: Get, set: SetFn, cible: Combatant, touche: ToucheDeProjectile, victimeId?: string): ToucheAppliquee {
  const caster = actorIn(get(), touche.casterId);
  if (!caster) return { issue: 'cible-absente', lignes: [entreeDeConsequencePerdue({ entite: { kind: 'sort', id: touche.spell.id } }, 'cible')], blessures: 0 };
  if (!touche.mres.cast) return appliquerToucheDeProjectile(get, set, touche);
  const spell = touche.spell;
  const atteinte = atteinteDuSort(get, caster, spell, cible, { mres: touche.mres, zoneTalentMod: touche.zoneTalentMod, contactManque: touche.contactManque });
  if (!atteinte.atteint) return clore(get, touche, atteinte.lignes, { ...touche.mres, woundsLost: 0 }, 0);
  const marins = frappesALEquipage(get(), cible, touche.mres.roll);
  const marin = marins.length === 1 ? marins[0] : marins.find((c) => c.id === victimeId);
  const aLaCargaison = marin?.id === cible.id;
  if (marin && !aLaCargaison) {
    const portee = appliquerTouchePourCible(get, set, marin, toucheSurLeMarin(get().catalogue, caster, marin, touche));
    return { ...portee, lignes: [...atteinte.lignes, ...portee.lignes] };
  }
  if (marins.length && !aLaCargaison) {
    pousserLaVictimeDuTir(get, set, marins, { projectile: structuredClone(touche) }, cible);
    return { issue: 'suspendue-victime', lignes: [], blessures: 0 };
  }
  // Les Dégâts suivent le DR réduit par la Résistance à la Magie ; le jet figé n'est pas rejoué. LDB 85 l.302 ; LDB 13 l.155-163
  const evaluee = atteinte.drMod !== 0
    ? evaluateMissile(caster, cible, spell, { ...touche.mres, zoneSpellDRMod: touche.zoneTalentMod }, touche.mres.location, touche.overcastDamageSteps, get().catalogue, touche.rebond?.ligne && touche.rebond.bounce > 0 ? 0 : 1)
    : touche.mres;
  // LDB 46 l.104 ; EER 014 l.49-58
  const emplacement = aLaCargaison ? cargaisonExposeeDe(cible, get().catalogue)?.localisation.id : localisationDeLaCoque(cible, evaluee.roll, provenanceDuCoup(get(), caster, cible).cote, get().catalogue);
  const mres = emplacement ? { ...evaluee, emplacement: { id: emplacement } } : evaluee;
  const appliquee = dansUnEvenement(() => appliquerToucheDeProjectile(get, set, { ...touche, mres, ...nouvelleLocalisationDuProjectile(touche, cible, get().catalogue) }), true);
  return { ...appliquee, lignes: [...atteinte.lignes, ...appliquee.lignes] };
}

/** La touche `touche` d'un Projectile sur une coque, portée au même jet sur son marin `marin`, qui lui oppose sa propre Résistance à la Magie et
 *  ne sera plus d'un rebond. MDG 68 l.20 ; LDB 10 l.1022 ; LDB 47 l.338 */
function toucheSurLeMarin(cat: Catalogue, caster: Combatant, marin: Combatant, touche: ToucheDeProjectile): ToucheDeProjectile {
  const { spell, rebond } = touche;
  const zoneTalentMod = Math.min(touche.zoneTalentMod, talentSpellDRMod(marin, cat, auDomaineDuLancement(caster, spell, cat)));
  const mres = evaluateMissile(caster, marin, spell, { ...touche.mres, zoneSpellDRMod: zoneTalentMod }, undefined, touche.overcastDamageSteps, cat);
  return { ...touche, ...SANS_DECISION, targetId: marin.id, mres, zoneTalentMod, ...(rebond ? { rebond: { ...rebond, hitIds: [...rebond.hitIds, marin.id] } } : {}) };
}

/** La touche `touche` reprend sur le marin `victimeId` que son dé a désigné, puis rebondit. MDG 68 l.20 ; LDB 47 l.338 */
export function frapperLeMarin(get: Get, set: SetFn, touche: ToucheDeProjectile, victimeId: string): EntreeDuJournal[] {
  const coque = inBattleId(get().battle, touche.targetId);
  if (!coque) return [entreeDeConsequencePerdue({ entite: { kind: 'sort', id: touche.spell.id } }, 'cible')];
  const rendu = appliquerTouchePourCible(get, set, coque, touche, victimeId);
  return rendu.touche ? [...rendu.lignes, ...jouerLeRebond(get, set, rendu.touche, rendu.blessures)] : rendu.lignes;
}

/**
 * UN SORT NON PROJECTILE APPLIQUÉ À UNE CIBLE qu'il atteint (`atteinteDuSort`), jumeau d'`appliquerToucheDeProjectile` :
 * RÉ-ENTRANT, la reprise du dé qui le fait échouer (ADE II 21 l.477) et celle du Destin le rappellent avec leur décision
 * (`SortSurLaCible.sauvegarde`, `SortSurLaCible.destin`). Un sort offensif sur elle
 * (`sortAttaqueSaCible`) est une attaque contre la cible : son Destin s'offre avant les effets, et nié le sort n'en a aucun
 * sur elle. Puis les effets `target`, le Coup Critique d'une Incantation critique, le rider de Domaine et le cœur du vortex.
 * CRB 025 l.25 ; CRB 071 l.153 ; CRB 067 l.13 ; LDB 46 l.30 ; LDB 18 l.21 ; #6166
 */
export function appliquerLeSortSurCible(get: Get, set: SetFn, caster: Combatant, cible: Combatant, s: SortSurLaCible): EntreeDuJournal[] {
  const spell = s.spell;
  if (s.sauvegarde?.sauve) return [entreeDeSansObjet(nomDe(cible), { motif: 'sortDejoue', sort: spell.id })];
  const cat = get().catalogue;
  const seuils = s.sauvegarde || cible.dead ? []
    : [...seuilsContreLeSort(cible, spell, cat), ...(spellIsOffensive(spell, cat) ? seuilsContre(cible, sourceDesDegatsDuSort(caster, spell, cat), cat) : [])];
  if (seuils.length) {
    pousserSauvegarde(set, cible.id, seuils, { mode: 'sort', sort: s });
    return [];
  }
  if (!cible.dead && sortAttaqueSaCible(spell, get().catalogue)) {
    const destin = destinAvantLesDegats(cible, s.destin, get().catalogue);
    if (destin === 'offert') {
      ouvrirLaFenetreDuDestin(get, set, { heroId: cible.id, source: 'avantLesDegats', touche: { mode: 'sort', sort: s }, cause: { genre: 'coup', assaillantId: caster.id, source: sourceDuLancer(caster.id, spell, s.sl) } });
      return [];
    }
    if (destin === 'nie') return [{ sorte: 'coup', issue: issueNiee(caster, cible, { id: spell.id }) }];
  }
  acquerirLesEtapesDuCoup(get, set, cible.id);
  const avantLeCoup = s.critWound || sortAttaqueSaCible(spell, get().catalogue) ? instantaneAvantLeCoup(cible) : null; // LDB 17 l.32
  const suspendreSesEtapes = avantLeCoup && releverLesEtapesDuCoup(get, set, cible.id, avantLeCoup);
  const blessuresAvant = cible.wounds.current;
  const jouer = (): EntreeDuJournal[] => jouerLeFlowDuSort(get, set, caster, cible, s, spellFlowFor(spell.effects, 'target'));
  if (avantLeCoup) retenirLesEffets(avantLeCoup, get().catalogue);
  const lignes = avantLeCoup ? sousLeCoup(avantLeCoup, jouer) : jouer();
  // LDB 46 l.30 ; LDB 18 l.21
  if (s.critWound && avantLeCoup && cible.wounds.current < avantLeCoup.wounds.current) applyCoupCritiqueSec(get, set, cible, s.jet.roll, 'incantation-critique', { attackerId: caster.id, weapon: spell.label, sourceSpellId: spell.id, source: sourceDuLancer(caster.id, spell, s.sl) }, lignes, caster, avantLeCoup);
  const blessures = Math.max(0, blessuresAvant - cible.wounds.current);
  if (avantLeCoup) {
    jouerOuConfier(get, set, avantLeCoup, { genre: 'sort', sort: s, blessures }, lignes);
    solderLeCoup(get, set, avantLeCoup, lignes);
  } else lignes.push(...effetsDuDomaineEtDuCoeur(get, set, s, blessures));
  suspendreSesEtapes?.();
  return lignes;
}

/**
 * LE REBOND d'« Attaques en chaîne » (`LDB 47 l.338`), JOUÉ depuis la touche qui le DÉCLARE — l'appelant
 * DÉCLARE, la reprise JOUE. Relit `get().battle` à CHAQUE maillon : « réduit la cible à 0 Blessure » se
 * juge sur l'état FRAIS, jamais sur celui d'avant une fenêtre en vol (sauvegarde, Déviation Critique).
 * Un maillon qui SUSPEND rend la main — sa charge porte le rebond RESTANT (`bounce`/`hitIds` avancés),
 * et c'est la reprise de CETTE fenêtre qui rappellera cette fonction : jamais deux fois le même maillon.
 */
export function jouerLeRebond(get: Get, set: SetFn, touche: ToucheDeProjectile, blessures: number): EntreeDuJournal[] {
  const rebond = touche.rebond;
  if (!rebond) return [];
  let spell = touche.spell;
  let recues = blessures;
  const lignes: EntreeDuJournal[] = [];
  let prevId = touche.targetId;
  let hitIds = rebond.hitIds;
  for (let bounce = rebond.bounce; bounce < rebond.maxBounces; bounce++) {
    const battle = get().battle;
    if (!battle) break;
    const caster = inBattleId(battle, touche.casterId);
    const prev = inBattleId(battle, prevId);
    if (!caster?.pos || !prev) break;
    if (confierALaFenetre(get, set, (p) => p.heroId === prev.id && auteurDeLaCause(p.cause) === caster.id, { genre: 'rebond', touche: { ...touche, spell, targetId: prev.id, rebond: { ...rebond, bounce, hitIds } }, blessures: recues })) break;
    const touchee = prev.dead ? { ...prev, wounds: { ...prev.wounds, current: 0 } } : prev;
    if (!evalCondition(rebond.when, combatConditionCtx(touchee, { caster, now: get().gameTime, blessuresRecues: recues, catalogue: get().catalogue }), get().catalogue)) break;
    const next = prochainRebond(get, caster, prev, hitIds, rebond, spell);
    if (!next) break;
    // « infligeant de nouveau les mêmes Dégâts » : le jet ORIGINAL du lancement, ré-évalué CONTRE cette
    // cible — le résultat déjà atténué de la précédente (Résistance à la Magie, loc de Critique) la
    // contaminerait. La cible d'un rebond est HORS de la zone du lancement : elle est SA propre zone.
    if (rebond.degatsParSaut) spell = { ...spell, damage: valeurSansTirage(spell.damage ?? 0, caster, get().catalogue) + rebond.degatsParSaut };
    const contre = sousLaResistance(rebond.res, [next], spell, get().catalogue);
    const r2 = evaluateMissile(caster, next, spell, contre.res, undefined, touche.overcastDamageSteps, get().catalogue, rebond.ligne ? 0 : 1);
    lignes.push(entreeDEtapeDuSort({ etape: 'rebond', sort: { id: spell.id }, cible: { id: next.id, nom: nomDe(next) } }), ...contre.lignes);
    hitIds = [...hitIds, next.id];
    const maillon = appliquerTouchePourCible(get, set, next, {
      ...touche, ...SANS_DECISION, spell, de: prev.id, targetId: next.id, mres: r2, zoneTalentMod: talentSpellDRMod(next, get().catalogue, spell),
      rebond: { ...rebond, bounce: bounce + 1, hitIds },
    });
    lignes.push(...maillon.lignes);
    if (!maillon.touche) return lignes; // la reprise de cette fenêtre jouera le reste
    recues = maillon.blessures;
    prevId = maillon.touche.targetId;
    hitIds = maillon.touche.rebond?.hitIds ?? hitIds;
  }
  return lignes;
}

/** Le rebond que déclare le Projectile en chaîne `lancer` sur `cibles`, parti de `premiere` ; aucun hors du combat. LDB 47 l.338 ; CRB 070 l.467 */
export function rebondDeclare(get: Get, caster: Combatant, { spell, res, drDOption }: LancerDuSort, cibles: readonly Combatant[], premiere: Combatant): RebondDeChaine | undefined {
  const { battle, catalogue: cat } = get();
  const op = opDeChaine(spell);
  if (!op || !res.cast || !battle || !caster.pos) return undefined;
  return {
    hitIds: cibles.map((t) => t.id), bounce: 0,
    maxBounces: Math.max(0, valeurSansTirage(op.maxBounces, caster, cat)) + slBonus({ issue: issueDeMarge(res.sl), drDOption }, op.ciblesParDR),
    when: structuredClone(op.when), ...(op.degatsParSaut ? { degatsParSaut: op.degatsParSaut } : {}),
    ...mesuresDuRebond(get, caster, spell, op, premiere), res,
  };
}

/** Le Projectile `lancer` sur `cible` hors du Test d'un lancement : le même jet, évalué contre elle, puis le `rebond` qu'il y déclare ;
 *  suspendue, la touche rebondit à sa reprise. LDB 47 l.28-30, l.338 */
function toucherParLeLancer(get: Get, set: SetFn, caster: Combatant, cible: Combatant, lancer: LancerDuSort, portee: PorteeDuSort, objetVise: PasseDuLancer['objetVise'], rebond: RebondDeChaine | undefined): EntreeDuJournal[] {
  const cat = get().catalogue;
  const mres = evaluateMissile(caster, cible, lancer.spell, lancer.res, undefined, lancer.overcastDamageSteps, cat);
  const touche: ToucheDeProjectile = { ...toucheDuLancer(lancer, cible, mres, modDeZoneContre(portee, cible, cat)), ...(objetVise ? { objetVise } : {}), ...(rebond ? { rebond } : {}) };
  const rendu = appliquerTouchePourCible(get, set, cible, touche);
  return rendu.touche ? [...rendu.lignes, ...jouerLeRebond(get, set, rendu.touche, rendu.blessures)] : rendu.lignes;
}

/** Le Sort non Projectile `lancer` sur `cible`. L'opposition résolue dans la modale : la cible qui l'a emportée résiste ; sinon
 *  les ops lisent son issue, à la marge du lanceur. Un Sort Souffle n'atteint que par la touche de sa manœuvre
 *  (`appliquerLaManoeuvreSurCible`). LDB 47 l.505 */
export function appliquerLeLancerSurCible(
  get: Get, set: SetFn, caster: Combatant, cible: Combatant, lancer: LancerDuSort, portee: PorteeDuSort,
  { contact, opp, horsDePortee, objetVise }: { contact?: ContactDuSort; opp?: IssueDeTest; horsDePortee?: boolean; objetVise?: PasseDuLancer['objetVise'] } = {},
): EntreeDuJournal[] {
  const cat = get().catalogue;
  const { res, spell, ...fixe } = lancer;
  const atteinte = atteinteDuSort(get, caster, spell, cible, { mres: res, zoneTalentMod: modDeZoneContre(portee, cible, cat), resiste: opp?.reussi, contactManque: contactManque(contact), horsDePortee });
  if (!atteinte.atteint || spell.breathAttack) return atteinte.lignes;
  const sl = drDuSortContre(portee, cible, cat);
  return [...atteinte.lignes, ...appliquerLeSortSurCible(get, set, caster, cible, {
    ...fixe, spell: structuredClone(spell), targetId: cible.id, jet: jetSubi(res, sl, cat), sl, ...(opp ? { issue: opp } : {}), ...(objetVise ? { objetVise } : {}),
  })];
}

/** Ce que le lancer `lancer` fait à ceux de `couverts` qu'il vise (`viseParLeSort`), qu'un vortex balaie en un déplacement ou qu'un groupe désigné couvre : les Dégâts et
 *  les effets du Sort, et avec eux ceux du cœur du vortex à celles de `coeur` ; ce que touche le seul cœur n’en subit que les
 *  effets. LDB 47 l.28 ; VDM 10 l.79 ; VDM 45 l.230 ; VDM 57 l.64-66 */
export function toucherLesCouverts(get: Get, set: SetFn, caster: Combatant, lancer: LancerDuSort, couverts: readonly Combatant[], coeur?: { effets: Flow; cibles: readonly Combatant[] }): EntreeDuJournal[] {
  const { spell } = lancer;
  const cat = get().catalogue;
  const cibles = couverts.filter((c) => viseParLeSort(caster, c, spell, undefined, { now: get().gameTime, sl: lancer.res.sl, resistance: lancer.res.resistance }, cat, faitsDuLieu(get)));
  const { res, lignes: resistance } = sousLaResistance(lancer.res, [...cibles, ...(coeur?.cibles ?? [])], spell, cat);
  const subi = auDomaineDuLancement(caster, spell, cat);
  const portee = porteeDuLancement(res, cibles, cat, subi);
  const projectile = isMagicMissile(spell);
  const lignes: EntreeDuJournal[] = [...resistance];
  for (const c of cibles) {
    if (projectile || sortSEnPrendA(caster, c, spell, cat)) markAttacked(caster, c); // LDB 85 l.383
    const objetVise = objetEnJeu(spell, objetsQueViseLeSort(get(), caster, c, spell, { issue: issueDeMarge(res.sl), drDIncantation: res.sl, drDOption: lancer.drDOption }));
    const touche: LancerDuSort = { ...lancer, res, ...(coeur?.cibles.includes(c) ? { coeur: structuredClone(coeur.effets) } : {}) }; // #2097
    lignes.push(...(projectile ? toucherParLeLancer(get, set, caster, c, touche, portee, objetVise, c === cibles[0] ? rebondDeclare(get, caster, touche, cibles, c) : undefined) : appliquerLeLancerSurCible(get, set, caster, c, touche, portee, { objetVise })));
    if (projectile && !isOutOfAction(c, cat)) emitCombatEvent('onStartled', { get, set, battle: get().battle, self: c, sink: (e) => lignes.push(e), triggerCtx: { startleCause: 'magic' } });
  }
  if (coeur) for (const c of coeur.cibles.filter((x) => !cibles.includes(x))) {
    if (atteinteDuSort(get, caster, spell, c, { mres: res, zoneTalentMod: portee.zoneTalentMod }).atteint)
      lignes.push(...runCastFlow(get, set, c, caster, coeur.effets, ctxDuLancer(get, set, caster, spell, { sl: drDuSortContre(portee, c, cat), drDOption: lancer.drDOption, duree: lancer.duree, sourceSpell: lancer.sourceSpell })));
  }
  return lignes;
}
