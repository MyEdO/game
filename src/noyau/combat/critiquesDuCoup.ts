/** Les Blessures critiques d'un coup : leur tirage, leur déviation, ce qu'elles font, et la suite du coup qui les attend. */

import type { Get, Set as SetFn } from '../flowTypes';
import type { Combatant, HitLocation } from '../../engine/types';
import type { CascadeStepMeta } from '../pendings/metaDEtape';
import { fermerLesGestes } from '../../engine/magic';
import { reactionsALaPerte } from './testsSubis';
import { runCombatFlow } from './triggeredTest';
import { t as tr } from '../../i18n';
import { coqueDuSansTour } from '../monde/shipPostes';
import { actorIn, porteurParId, tientLeTour } from '../monde/combatants';
import { perdreLAction } from '../endTurnGuard';
import { withCrewActed } from '../shipCrew';
import { touchActors } from '../combatOrParty';
import { incantationEnCours } from '../etapeDIncantation';
import { attaqueEnCours } from './attaqueEnCours';
import { renoncerAuLancement } from './lancement';
import { reprendreLeClic } from './etapes';
import { etapeDAttaqueCourante } from '../etapeDAttaque';
import {
  type CauseCoupCritique,
  type CompteDesCritiques,
  type CriticalResolved,
  type OrigineCritique,
  critiquesDuCoup,
  estUnCoupCritique,
  jeuDeCritique,
  jeuDuCritique,
  porteurDeCritique,
  regimeDePorteur,
} from '../../engine/critical';
import { type EntreeDuJournal, entreeDeConsequencePerdue, entreeDeSansObjet } from '../../engine/journal';
import type { CritiqueSansTouche, CritiqueVoulu, DeviationCtx, GardeDeSeverite } from '../pendings/critique';
import {
  AVANT_DE_DELIER,
  type ApresLeCritique,
  type CoupDevie,
  type FinsDuCoup,
  type LigneDuCoup,
  applyCriticalToTarget,
  autoDeviate,
  breakBacleArmour,
  compteDuCritiqueSansTouche,
  critiqueDesigne,
  devierALaReprise,
  ecarterLeCritique,
  emettreLaToucheSansJet,
  emettreLeCritique,
  faitsDeLaReprise,
  finalizeHeroDeath,
  finirLesCritiques,
  instantaneAvantLeCoup,
  marquerLeCoup,
  natureDuCoup,
  ouvrirLaSeverite,
  preEncaisser,
  previewCritEntry,
  releverLesEtapesDuCoup,
  relierDAvantLeCoup,
  suspendreLeCritique,
} from './critique';
import {
  type ApplicationDesCritiques,
  type EncaissementDuCoup,
  type IssueDuCritique,
  armeDuCoup,
  pousserLaNouvelleLocalisation,
  pushDeviationStep,
  severiteDuCritique,
  coupDeLAmorti,
  avecLaTouche,
} from './deroulementDesCritiques';
import { type FenetreDuCoup, confierAuCoup, coupRetenu, livrerLesEffets, remplacerLaFenetre, retenirLesEffets, sousLeCoup } from './effetsDuCoup';
import { MAIN_RENDUE, type SignalDeSuite, jouerFlowEntier } from '../effets/marche';
import { type AttackResult, naitreLaTouche } from '../../engine/modeDeCombat';
import { critiqueIgnore, sansLesCritiquesIgnores } from '../../engine/toucheResolue';
import { localisationsAbsentes } from '../../engine/combat';
import { nomDe } from '../../engine/nom';
import { dataLabel } from '../../data/schemas/dataLabel';
import { encaisserLaToucheSansJet } from './toucheSansJet';
import type { ModeDeTouche } from '../../data/schemas/grammaire/valeurs/combat';
import { gardeDuCritique } from './arme';
import { regleActive } from '../../data/schemas/catalogue/catalogue';
import { deviatableArmourAt } from '../../engine/items/usure';
import { tenuParUnHumain } from '../sieges';
import type { Applique } from '../../engine/faits';
import { featuresOf, talentCritExtraWounds } from '../../engine/combatFeatures/dispatch';
import { appliquerMortSubite, loseWounds } from '../../engine/conditions';
import { isOutOfAction } from '../../engine/poseDesEtats';
import { typesDeLArme } from '../../engine/typesDeDegats';
import type { CoupPorte, EffetDuCoup, RenvoiDuCoup } from '../pendings/suiteDuCoup';
import { emettreLaTouche } from './focalisation';
import { effetsDuDomaineEtDuCoeur, effetsDuProjectile, toucheDuMemeJet } from './lancer';
import { appliquerLeSortSurCible, appliquerToucheDeProjectile, jouerLeRebond } from './sortSurCible';
import { jouerLApresCoup } from './apresLeCoup';
import { delierLeHorsDeCombat } from './coup';
import { defaireLAvantage } from './advantagePool';
import { journaliser } from '../combatLog';
import type { SauvegardeSuite } from '../pendings/coup';
import { appliquerLaManoeuvreSurCible } from '../effetsDeManoeuvre';
import { resumeMeleeAfterSuspension } from './suiteDuCoup';
import { cloturer, comptePorteursDeSuite } from '../effets/suites';
import { plaiesDuCoup } from '../../engine/trauma';
import { isVehicle, seDeplace } from '../../engine/coque';
import { cloreLeCoup } from './finDeCombat';
import type { PerteHorsCoup, SortDeLIllusion } from '../../engine/ops/contexte';
import { garanti } from '../../lib/garanti';
import { recompteurDuCoup } from './compteDuCoupSuspendu';
import type { GameOp } from '../../data/schemas/grammaire/mecanique/typesDesOps';
import { ouvrirAuSlotLibre } from '../piloteDeCascade';
import { TABLES_DE_MEMBRE } from '../tablesDeLocalisation';
import { refermer } from '../stateFields';


/** L'issue du Test de Conscience `step` : réussi, `auteur` tient ce qu'il a consenti ; raté, ses gestes se ferment
 *  (`fermerLesGestes`), son Flow d'échec se joue en combat, et le geste en préparation est abandonné : la zone d'un sort en
 *  pose, les cibles que la Surincantation ajoute, l'attaque déclarée, la case d'un pilonnage. L'Action que l'échec lui ôte est
 *  celle du tour qu'il tient, sinon celle de son prochain tour ; sans tour propre, son engagement du Round
 *  (`coqueDuSansTour`). LDB 41 l.76 ; CRB 066 l.77 */
export function conclureLaConscience(get: Get, set: SetFn, auteur: Combatant, { consentements, gestesFermes, onFail, source }: CascadeStepMeta, reussi: boolean): void {
  const enCombat = !!get().battle;
  if (reussi) auteur.infractionsConsenties = [...new Set([...auteur.infractionsConsenties ?? [], ...consentements ?? []])];
  else fermerLesGestes(auteur, gestesFermes ?? [], get().gameTime, enCombat);
  if (!reussi && enCombat && onFail) {
    const due = auteur.loseNextAction;
    auteur.loseNextAction = undefined;
    runCombatFlow({ get, set, target: auteur, caster: auteur, label: tr('fenetre.conscience'), opsCtx: { now: get().gameTime, round: get().battle!.round, ...(source ? { source } : {}) } }, onFail);
    const perdue = auteur.loseNextAction;
    const { battle } = get();
    const coque = battle && coqueDuSansTour(battle, auteur.id, get().catalogue);
    const aSonTour = tientLeTour(battle, auteur.id);
    if (!perdue || aSonTour || coque) auteur.loseNextAction = due;
    if (perdue && aSonTour) set({ battle: perdreLAction(battle) });
    else if (perdue && coque) set({ battle: { ...battle, crewActed: withCrewActed(battle.crewActed, coque.id, [auteur.id]) } });
  }
  set(touchActors(get()));
  if (reussi) return;
  const { pendingSiegeAim } = get();
  const incantation = incantationEnCours(get());
  const attaque = attaqueEnCours(get());
  if (incantation?.zone && incantation.casterId === auteur.id) renoncerAuLancement(get, set);
  if (attaque && !attaque.result && attaque.attackerId === auteur.id) reprendreLeClic(get, auteur.id, () => { if (etapeDAttaqueCourante(get())) get().jetAnnuler('cascade'); });
  if (pendingSiegeAim?.gunnerId === auteur.id) set(refermer('pendingSiegeAim'));
}

/** Triptyque PARTAGÉ d'application d'un Critique (mêlée/opposé/magie) : applique la table puis finalise
 *  une éventuelle mort par le chemin normal. La sévérité d'un Personnage, quand elle reste à tirer, s'ouvre à son étape
 *  (`ouvrirLaSeverite`) et le Critique est `reportee`. `avantLeCoup` = le porteur AVANT les dégâts de base (pris par
 *  l'appelant → restauration Destin correcte au Subir). */
export function applyCritAndFinalize(
  get: Get, set: SetFn, target: Combatant, location: HitLocation, overkill: number, origine: OrigineCritique,
  log: EntreeDuJournal[], ctx: DeviationCtx, auteur: Combatant | undefined, avantLeCoup: Combatant, crit?: CriticalResolved, suppressReveal?: boolean,
  finsDuCoup?: FinsDuCoup, plaies?: Map<HitLocation, number>,
): IssueDuCritique {
  if (!crit && !ctx.entree && porteurDeCritique(target, get().catalogue) === 'personnage') {
    ouvrirLaSeverite(get, set, { mode: 'self', attackerId: ctx.attackerId ?? '', targetId: target.id, location, overkill, origine, ctx }, false, avantLeCoup);
    return 'reportee';
  }
  const retenu = coupRetenu(avantLeCoup);
  retenirLesEffets(avantLeCoup, get().catalogue);
  const issue = sousLeCoup(avantLeCoup, () => applyCriticalToTarget(target, location, overkill, log, set, { ctx, prerolled: crit, suppressReveal, get, origine, finsDuCoup, plaies }));
  if (issue === 'letale') finalizeHeroDeath(get, set, target, avantLeCoup, log, auteur, ctx.source);
  if (!retenu) solderLeCoup(get, set, avantLeCoup, log);
  return issue;
}

/** Blessure critique « sèche » de cause `cause` : le double d'un Test opposé, touche sans jet propre à l'arme `ctx.weaponObj`
 *  dont la victime se défend (`encaisserLaToucheSansJet`), ou l'Incantation Critique d'un Sort à Dégâts hors Projectile, déjà
 *  jugé. Puis `infligerLeCritiqueSansTouche`, sans Dégâts de base. LDB 14 l.3 ; LDB 46 l.30 ; LDB 85 l.98 ; CRB 025 l.25 */
export function applyCoupCritiqueSec(
  get: Get,
  set: SetFn,
  victim: Combatant,
  roll: number,
  cause: CauseCoupCritique,
  ctx: Pick<DeviationCtx, 'attackerId' | 'weapon' | 'weaponObj' | 'sourceSpellId' | 'source'>,
  log: EntreeDuJournal[],
  auteur: Combatant | undefined,
  avantLeCoup: Combatant,
): void {
  const cat = get().catalogue;
  const compte = compteDuCritiqueSansTouche(victim, cause, cat);
  direLeCritiqueEcarte(compte, victim, log);
  if (!compte.critiques.length) return;
  const sec: CritiqueSansTouche = { ...ctx, roll, cause };
  if (!ctx.weaponObj) {
    jouerFlowEntier(infligerLeCritiqueSansTouche(get, set, victim, sec, null, log, auteur, avantLeCoup));
    return;
  }
  // LDB 14 l.3 ; LDB 85 l.98 ; CRB 025 l.25
  const res = naitreLaTouche({
    attackerRoll: roll, netSL: 0, critical: true, damage: 0, woundsLost: 0, advantageTo: null, defenderDefeated: false,
    issue: { genre: 'touche', attaquant: auteur ? nomDe(auteur) : dataLabel(ctx.weaponObj.label), cible: nomDe(victim), forme: victim.bodyShape, mitigation: { pa: 'touches', be: 'deduit' } },
  }, 'gardee');
  const cle = (n: number): string => (get().critiquesSuspendus.some((c) => c.etapeId === `echangePerdu-${victim.id}-${n}`) ? cle(n + 1) : `echangePerdu-${victim.id}-${n}`);
  const echange = cle(0);
  suspendreLeCritique(set, echange, victim.id, avantLeCoup);
  log.push(...(encaisserLaToucheSansJet(get, set, {
    mode: 'melee', weapon: ctx.weaponObj, res, attackerId: ctx.attackerId ?? null, targetId: victim.id, critiqueSansTouche: sec, avantLeCoup: echange,
  }, undefined, victim) ?? []));
}

/** La Blessure critique sans touche à la Localisation `tiree`, sinon (`null`) à celle que son compte tire à la porte
 *  (`localisationDuCritiqueSansTouche`), ou sans Localisation. La Déviation s'offre au porteur blindé TENU par un siège humain
 *  (étape `self`), l'automate tranche pour l'autre (`autoDeviate`). Rend `MAIN_RENDUE` quand l'un de ces dés ou choix la
 *  suspend. LDB 18 l.53 ; LDB 63 l.30 */
export function infligerLeCritiqueSansTouche(
  get: Get, set: SetFn, victim: Combatant, sec: CritiqueSansTouche, tiree: HitLocation | null, log: EntreeDuJournal[],
  auteur: Combatant | undefined, avantLeCoup: Combatant,
): SignalDeSuite {
  const { roll, cause, ...ctx } = sec;
  const cat = get().catalogue;
  const compte = compteDuCritiqueSansTouche(victim, cause, cat);
  direLeCritiqueEcarte(compte, victim, log);
  const [entree] = compte.critiques;
  if (!entree) return;
  // CRB 070 l.15 ; MDG 68 l.7 ; AA 77 l.13
  if (compte.relance && !tiree) {
    suspendreLeCritique(set, pousserLaNouvelleLocalisation(get, set, victim, 'localisationDuCritiqueSansTouche', { critiqueSansTouche: sec }), victim.id, avantLeCoup);
    return MAIN_RENDUE;
  }
  const loc = tiree ?? 'corps';
  // EERC 030 l.39 ; EDOC 084 l.51
  if (tiree && localisationsAbsentes(victim, cat).has(tiree)) {
    log.push(entreeDeSansObjet(nomDe(victim), { motif: 'critiqueEcartee', cause: 'localisationAbsente', localisation: tiree, ...(victim.bodyShape ? { forme: victim.bodyShape } : {}) }));
    return;
  }
  // LDB 60 l.50 ; LDB 63 l.76 ; #1595 c.6228496170 Q4a.
  if (tiree && critiqueIgnore({ ...entree, relance: compte.relance }, roll, victim, loc, cat)) {
    ecarterLeCritique(victim, loc, log, cat);
    return;
  }
  return subirLeCritiqueSec(get, set, victim, loc, entree.origine, roll, ctx, log, auteur, avantLeCoup) ? MAIN_RENDUE : undefined;
}

/** Subit la Blessure critique sèche d'`origine` à `loc` de `victim`, au tableau tiré, ou à la rangée du `mode` de touche :
 *  la Déviation offerte ou tranchée d'abord. `true` quand une étape tient le Critique suspendu. LDB 63 l.30 ; CRB 021 l.191 */
export function subirLeCritiqueSec(
  get: Get, set: SetFn, victim: Combatant, loc: HitLocation, origine: OrigineCritique, roll: number,
  ctx: Pick<DeviationCtx, 'attackerId' | 'weapon' | 'weaponObj' | 'sourceSpellId' | 'source'>, log: EntreeDuJournal[], auteur: Combatant | undefined, avantLeCoup: Combatant, mode?: ModeDeTouche,
): boolean {
  const cat = get().catalogue;
  if (auteur && ctx.weaponObj) marquerLeCoup(victim, auteur, ctx.weaponObj);
  // LDB 60 l.50
  const casserLaBaclee = (): void => { if (estUnCoupCritique(origine)) breakBacleArmour(victim, loc, log, cat); };
  // LDB 41 l.170 ; AA 86 l.57 ; CRB 086 l.304
  const heroConcerned = victim.camp === 'groupe' || auteur?.camp === 'groupe';
  const garde = mode ? undefined : gardeDuCritique(auteur, ctx.weaponObj, victim, loc, cat);
  const c2: DeviationCtx = { ...ctx, attackerKind: auteur?.camp, critTwice: garde, severite: severiteDuCritique(auteur, undefined, ctx.weaponObj, origine, loc, cat) };
  const duMode = mode && critiqueDesigne(victim, loc, { modeDeTouche: mode }, cat);
  const deviable = regimeDePorteur(victim, cat).fenetre && regleActive('combat-deviation-critique', cat) && deviatableArmourAt(victim, loc, cat);
  if (deviable && !tenuParUnHumain(get(), victim.id)) {
    if (autoDeviate(get, set, victim, loc, ctx, roll, log, heroConcerned)) { casserLaBaclee(); return false; }
  } else if (deviable) {
    // Porteur blindé TENU : son choix Dévier/Subir (étape `self`).
    const sec = { mode: 'self', attackerId: ctx.attackerId ?? '', targetId: victim.id, location: loc, origine, overkill: 0, ctx: c2 } as const;
    if (duMode) {
      const etapeId = pushDeviationStep(get, set, { targetId: victim.id, offerte: true, pretire: { ...sec, crit: duMode, reveal: previewCritEntry(victim, duMode, origine, ctx), resumeAfter: true } }, cat);
      suspendreLeCritique(set, etapeId, victim.id, avantLeCoup);
    } else ouvrirLaSeverite(get, set, sec, true, avantLeCoup);
    return true;
  }
  const issue = applyCritAndFinalize(get, set, victim, loc, 0, origine, log, c2, auteur, avantLeCoup, duMode);
  if (issue === 'reportee') return true;
  casserLaBaclee();
  apresLeCritiqueDe({ get, set, auteur, cible: victim, lieu: loc, log, ctx, avantLeCoup })(issue, origine); // #316
  return false;
}

/** Après un Critique (`issue` = rendu d'`applyCritAndFinalize`) : Frappe blessante sur une Blessure `subie`
 *  (LDB 10 ; LDB 18 l.15), puis `onCritSubi` chez qui la subit (FOB 15 l.9) et `onCrit` (`TriggeredEffect.coupCritique` ; #316 ; #1595 c.6221792068 Q4,
 *  c.6226467544, c.6228496170 Q3, Q4b). Une Blessure `reportee` joue son après à son application (`critiqueDeNavire.ts`) :
 *  #4202. Sur une issue `aucune`, seuls les effets `coupCritique` jouent : EDOC 047 l.25 ; #4202. */
export function apresLeCritiqueDe(a: ApresLeCritique): (issue: IssueDuCritique, origine: OrigineCritique, lieu?: HitLocation) => void {
  return (issue, origine, lieu = a.lieu) => {
    const { get, set, auteur, cible, log, ctx: { weaponObj: arme, woundsDealt } } = a;
    if (issue === 'letale' || issue === 'reportee') return;
    if (issue === 'subie' && auteur) {
      const consequences: Applique = [];
      const frappe = featuresOf(auteur, get().catalogue).find(({ def }) => def.critExtraWounds);
      sousLeCoup(a.avantLeCoup, () => loseWounds(cible, talentCritExtraWounds(auteur, get().catalogue), auteur.id, consequences, 'sans', get().catalogue, undefined, frappe && { entite: frappe.ctx.source }, arme ? typesDeLArme(arme, get().catalogue) : [])); // LDB 10 l.486 ; LDB 18 l.53 ; AA 45 l.19
      log.push(...consequences);
    }
    jouerOuConfier(get, set, a.avantLeCoup, {
      genre: 'critique', subie: issue === 'subie', origine, cibleId: cible.id, lieu, ...(auteur ? { auteurId: auteur.id } : {}), ...(arme ? { arme } : {}), ...(woundsDealt !== undefined ? { woundsDealt } : {}),
    }, log);
  };
}

/** JOUE l'effet `e` d'un coup ; rend ses lignes. Un protagoniste disparu depuis n'en joue aucun. */
function jouerLEffetDuCoup(get: Get, set: SetFn, e: EffetDuCoup): LigneDuCoup[] {
  const lignesDe = (de: string, entrees: readonly EntreeDuJournal[]): LigneDuCoup[] => entrees.map((entree) => ({ entree, de }));
  const camps = ({ attackerId, targetId }: Pick<CoupPorte, 'attackerId' | 'targetId'>) => ({ attacker: porteurParId(get(), attackerId), target: porteurParId(get(), targetId) });
  switch (e.genre) {
    case 'avantage': return [];
    case 'critique': return lignesDe(e.cibleId, emettreLeCritique(get, set, e));
    case 'perte': {
      const c = porteurParId(get(), e.cibleId);
      return c ? lignesDe(c.id, reactionsALaPerte(get, set, c, e.perdues, e.types)) : [];
    }
    case 'touche': {
      const { attacker, target } = camps(e.coup);
      return attacker && target ? emettreLaTouche(get, set, e.coup, attacker, target) : [];
    }
    case 'toucheSansJet': return emettreLaToucheSansJet(get, set, e);
    case 'projectile': return lignesDe(e.touche.casterId, effetsDuProjectile(get, set, e));
    case 'sort': return lignesDe(e.sort.casterId, effetsDuDomaineEtDuCoeur(get, set, e.sort, e.blessures));
    case 'rebond': return lignesDe(e.touche.casterId, jouerLeRebond(get, set, e.touche, e.blessures));
    case 'apresCoup':
      jouerFlowEntier(jouerLApresCoup(get, set, e.queue) ? MAIN_RENDUE : undefined);
      return [];
  }
}

/** JOUE un effet que le coup pris à `avantLeCoup` avait retenu : sa victime y a les liens d'avant sa mise hors de combat. LDB 85 l.310 */
function jouerLEffetRetenu(get: Get, set: SetFn, avantLeCoup: Combatant, e: EffetDuCoup): LigneDuCoup[] {
  const victime = AVANT_DE_DELIER.has(e.genre) && get().battle ? porteurParId(get(), avantLeCoup.id) : undefined;
  if (!victime || !isOutOfAction(victime, get().catalogue)) return jouerLEffetDuCoup(get, set, e);
  relierDAvantLeCoup(get, victime, avantLeCoup);
  const lignes = jouerLEffetDuCoup(get, set, e);
  return [...lignes, ...delierLeHorsDeCombat(get, victime).map((entree) => ({ entree, de: victime.id }))];
}

/** Joue l'effet `e` du coup pris à `avantLeCoup`, ses lignes dans `log` ; son coup le retient ou l'attend (`confierAuCoup`). */
export function jouerOuConfier(get: Get, set: SetFn, avantLeCoup: Combatant, e: EffetDuCoup, log: EntreeDuJournal[]): void {
  if (!confierAuCoup(get, set, avantLeCoup, e)) log.push(...jouerLEffetDuCoup(get, set, e).map((l) => l.entree));
}

/** Les Blessures critiques du coup pris à `avantLeCoup` sont jouées : ses effets retenus se jouent, ou passent à la fenêtre de
 *  Destin de sa victime, ou à la Blessure critique qui lui reste à subir. LDB 17 l.32 */
export function solderLeCoup(get: Get, set: SetFn, avantLeCoup: Combatant, log: EntreeDuJournal[]): void {
  for (const e of livrerLesEffets(get, set, avantLeCoup)) log.push(...jouerLEffetRetenu(get, set, avantLeCoup, e).map((l) => l.entree));
}

/** Le Destin de la fenêtre `p` est tranché : ce que le coup fait aux autres se joue, avant ce que le choix fait au porteur ;
 *  évité (`evite`), il n'en reste que l'après-coup d'une touche manquée. LDB 17 l.31-32 */
export function jouerLesEffetsEnAttente(get: Get, set: SetFn, p: FenetreDuCoup, evite: boolean): void {
  const { effets = [], ...fenetre } = p;
  remplacerLaFenetre(get, set, p, { ...fenetre, tranchee: true });
  for (const e of effets) {
    if (evite && e.genre === 'avantage') {
      const porteurs = e.faits.flatMap((f) => porteurParId(get(), f.cible) ?? []);
      defaireLAvantage(get, e.faits, p.heroId, e.touche, porteurs);
      const gagnant = e.gagnant !== undefined ? porteurParId(get(), e.gagnant) : undefined;
      if (gagnant) gagnant.gainedAdvThisRound = !e.touche;
    }
    if (evite && e.genre !== 'apresCoup') continue;
    const joue: EffetDuCoup = evite && e.genre === 'apresCoup' ? { ...e, queue: { ...e.queue, evitePar: [...(e.queue.evitePar ?? []), p.heroId] } } : e;
    for (const { entree, de } of jouerLEffetRetenu(get, set, p.avantLeCoup, joue)) journaliser(get, set, [entree], 'etat', { actorId: de });
  }
}

/** Le coup de `suite`, réduit à 0 Dégât en `amorti`, RÉ-ENTRE sans prise à son site d'origine, puis touche `cible` au même jet, par la
 *  touche sans jet propre, qu'aucun Test n'amortit plus (`amortiParTest`) ; sans `cible`, il se perd. VDM 69 l.50 */
export function renvoyerLeCoup(get: Get, set: SetFn, { suite, amorti }: Pick<RenvoiDuCoup, 'suite' | 'amorti'>, assaillant: Combatant, cible: Combatant | undefined): EntreeDuJournal[] {
  const touche = cible && toucheDuMemeJet(get(), { mode: 'melee', ...coupDeLAmorti(suite) }, assaillant, cible);
  const res: AttackResult = { ...amorti, sansPrise: 'renvoi', advantageTo: null, incidents: [...(amorti.incidents ?? []), { genre: 'renvoi', ...(cible ? { sur: nomDe(cible) } : {}) }] };
  return [
    ...reprendreApresSauvegarde(get, set, avecLaTouche(suite, res), {}),
    ...(cible && touche?.mode === 'melee' ? encaisserLaToucheSansJet(get, set, { ...touche, res: { ...touche.res, amortiParTest: true as const } }, undefined, cible) ?? [] : []),
  ];
}

/** RÉ-ENTRE dans le site qu'une fenêtre de la cible (sauvegarde, Destin avant les Dégâts, absorption) avait suspendu, avec sa
 *  décision. La décision voyage sur la TOUCHE elle-même (`AttackResult.sauvegarde`, `AttackResult.destin`, et leurs jumeaux
 *  `ToucheDeProjectile.sauvegarde`, `ToucheDeProjectile.destin`, `ToucheDeManoeuvre.sauvegarde`, `ToucheDeManoeuvre.absorption`, jumeaux des
 *  `critiques: DecisionDeCritique[]` de la ré-entrée) : elle survit ainsi à la fenêtre SUIVANTE (Déviation Critique), qui
 *  repasse par le registre sans rejouer de dé ni de choix. */
export function reprendreApresSauvegarde(get: Get, set: SetFn, suite: SauvegardeSuite, decision: Pick<AttackResult, 'sauvegarde' | 'destin' | 'absorption'>): EntreeDuJournal[] {
  if (suite.mode === 'sort') {
    const [caster, cible] = [actorIn(get(), suite.sort.casterId), actorIn(get(), suite.sort.targetId)];
    if (!caster || !cible) return [entreeDeConsequencePerdue({ entite: { kind: 'sort', id: suite.sort.spell.id } }, 'cible')];
    return appliquerLeSortSurCible(get, set, caster, cible, { ...suite.sort, ...(decision.sauvegarde ? { sauvegarde: decision.sauvegarde } : {}), ...(decision.destin ? { destin: decision.destin } : {}) });
  }
  if (suite.mode === 'manoeuvre') return appliquerLaManoeuvreSurCible(get, set, { ...suite.touche, ...decision });
  if (suite.mode === 'sansJet') {
    const { sansJet } = suite;
    const cible = porteurParId(get(), sansJet.targetId);
    const { label } = sansJet.mode === 'melee' ? sansJet.weapon : sansJet.touche.spell;
    if (!cible) return [entreeDeConsequencePerdue({ libelle: dataLabel(label) }, 'cible')];
    return encaisserLaToucheSansJet(get, set, sansJet.mode === 'melee' ? { ...sansJet, res: { ...sansJet.res, ...decision } } : { ...sansJet, touche: { ...sansJet.touche, ...decision } }, undefined, cible) ?? [];
  }
  if (suite.mode === 'projectile') {
    const appliquee = appliquerToucheDeProjectile(get, set, { ...suite.touche, ...decision });
    // La reprise JOUE ce que l'appelant avait DÉCLARÉ : le rebond relit les PB FRAIS de la cible — un
    // coup IGNORÉ par la sauvegarde (`LDB 85 l.98`) n'a réduit personne, il ne rebondit pas. Une
    // Déviation Critique enchaînée ici le remporte dans SA charge : c'est elle qui le jouera.
    if (appliquee.issue !== 'appliquee') return appliquee.lignes;
    return [...appliquee.lignes, ...jouerLeRebond(get, set, suite.touche, appliquee.blessures)];
  }
  resumeMeleeAfterSuspension(get, set, suite.attackerId, suite.targetId, suite.weapon,
    { ...suite.res, ...decision }, { suite: suite.suite });
  return [];
}

/** Dit le Coup Critique que la Mort subite de `cible` écarte du `compte`. LDB 18 l.44 */
function direLeCritiqueEcarte(compte: CompteDesCritiques, cible: Combatant, log: EntreeDuJournal[]): void {
  if (compte.critiqueEcarte) log.push(entreeDeSansObjet(nomDe(cible), { motif: 'critiqueEcartee', cause: 'mortSubite' }));
}

/** APPLIQUE le plan des Blessures critiques d'un coup, Blessures du coup déjà retirées : Mort subite, puis
 *  chaque décision dans l'ordre — Dévier (LDB 63 l.30 ; son échec applique la Blessure) ou Subir —, la
 *  casse de la pièce Bâclée après le Coup Critique. S'arrête à la première Blessure létale (LDB 18 l.53).
 *  Rend le d100 nu du tableau du Coup Critique, quand une table l'a tiré : LDB 10 l.769 ; LDB 18 l.53.
 *  Rend `infligees`, le nombre de Blessures critiques appliquées : LDB 63 l.30, l.32.
 *  Un véhicule en marche, d'un coup critique ou à 0 Blessure, fait passer un seul Test à qui le conduit. */
export function appliquerLesCritiques(a: ApplicationDesCritiques): { lancerDuTableau?: number; infligees: number } {
  const { target, log, ctx } = a;
  const cat = a.get().catalogue;
  const { compte, lieu: touche, lieuDuDouble, coupCritique } = a.compte;
  const heroConcerne = target.camp === 'groupe' || ctx.attackerKind === 'groupe';
  retenirLesEffets(a.avantLeCoup, cat);
  const suspendreSesEtapes = releverLesEtapesDuCoup(a.get, a.set, target.id, a.avantLeCoup);
  const porteurs = comptePorteursDeSuite(a.get());
  direLeCritiqueEcarte(compte, target, log);
  if (compte.mortSubite) appliquerMortSubite(target, a.auteur?.id ?? null, log, cat, ctx.source);
  // LDB 60 l.50 ; #1595 c.6225326419 : la casse suit le Coup Critique, dévié, subi ou ignoré.
  let bacle = coupCritique;
  const casse = (): void => { if (bacle) breakBacleArmour(target, lieuDuDouble ?? touche, log, cat); bacle = false; };
  if (!compte.critiques.some((c) => estUnCoupCritique(c.origine))) casse();
  let issue: IssueDuCritique | undefined;
  let lancerDuTableau: number | undefined;
  let infligees = 0;
  // CRB 038 l.53+72
  const garde = (lieu: HitLocation): GardeDeSeverite | undefined => gardeDuCritique(a.auteur, a.ctx.weaponObj, target, lieu, cat);
  const tire = a.plan.find((d) => d.crit)?.crit;
  const crb = (tire ? jeuDuCritique(tire, cat) : jeuDeCritique(!!garde(touche), cat)) === 'crb';
  const plaies = crb ? plaiesDuCoup(a.avantLeCoup, compte.blessures > 0 ? touche : undefined) : undefined;
  const finsDuCoup: FinsDuCoup | undefined = a.plan.length > 1 && crb ? { fins: [], enAttente: false } : undefined;
  for (let i = 0; i < a.plan.length && issue !== 'letale'; i++) {
    const decision = a.plan[i];
    const entree = compte.critiques[i];
    const coupCritiqueEntree = estUnCoupCritique(entree.origine);
    const lieu = coupCritiqueEntree ? lieuDuDouble ?? touche : touche;
    if (coupCritiqueEntree) lancerDuTableau = decision.crit?.naturel;
    // Les faits de la décision de rang `i` vont au rang `i` de la reprise (`recueillirLaReprise`).
    if (faitsDeLaReprise) faitsDeLaReprise.rang = i;
    const devie = decision.deviation === 'devier' && (decision.auto
      ? autoDeviate(a.get, a.set, target, lieu, { attackerId: ctx.attackerId, weapon: ctx.weapon }, a.roll, log, heroConcerne, { avantLeCoup: a.avantLeCoup, ctx })
      : devierALaReprise(a.get, a.set, target, lieu, log, { avantLeCoup: a.avantLeCoup, ctx }));
    if (!devie) {
      // « Subir » applique LA Blessure déjà montrée, sans la re-révéler ; le Critique d'une fenêtre sans voies
      // (pose du dé, #942 L4) garde sa révélation.
      issue = applyCritAndFinalize(a.get, a.set, target, lieu, entree.overkill, entree.origine, log, { ...ctx, critTwice: garde(lieu), severite: severiteDuCritique(a.auteur, ctx.coup, (ctx.coup && armeDuCoup(ctx.coup)) ?? ctx.weaponObj, entree.origine, lieu, cat) }, a.auteur, a.avantLeCoup, decision.crit, !!decision.crit && !!decision.deviation, finsDuCoup, plaies);
      a.apres?.(issue, entree.origine, lieu);
      if (issue !== 'aucune') infligees++;
    }
    if (coupCritiqueEntree) casse();
  }
  if (finsDuCoup) {
    if (issue === 'letale') for (const fin of finsDuCoup.fins) fin.pertes = [];
    finirLesCritiques(a.get, a.set, target, finsDuCoup, log);
  }
  solderLeCoup(a.get, a.set, a.avantLeCoup, log);
  suspendreSesEtapes();
  // SWC 05 l.55 ; EDOC 047 l.25
  if (isVehicle(target) && seDeplace(target) && (compte.critiques.some((c) => estUnCoupCritique(c.origine)) || (a.avantLeCoup.wounds.current > 0 && target.wounds.current <= 0))) {
    cloturer(a.get, a.set, comptePorteursDeSuite(a.get()) > porteurs ? MAIN_RENDUE : undefined, [{ verbe: 'eprouverLaConduite', coqueId: target.id }]);
  }
  return lancerDuTableau == null ? { infligees } : { lancerDuTableau, infligees };
}

/** Les Blessures d'un coup d'arme, puis ses Blessures critiques planifiées, sur la cible : LDB 13 l.161 ;
 *  LDB 18 l.53 ; AA 45 l.5. */
export function encaisserLeCoup(e: EncaissementDuCoup): { lancerDuTableau?: number; infligees: number } {
  const { get, set, cible, log, avantLeCoup } = e;
  const { lieu, compte: { blessures } } = e.compte;
  if (e.arme && e.auteur) marquerLeCoup(cible, e.auteur, e.arme);
  const currentBefore = cible.wounds.current;
  const auteurId = e.ctx.attackerId ?? null;
  const ctx: DeviationCtx = { ...e.ctx, ...(e.arme ? { weaponObj: e.arme } : {}), woundsDealt: blessures };
  const nature = natureDuCoup(get(), ctx, cible);
  log.push(...preEncaisser(cible, lieu, blessures, e.coup, auteurId, nature, get().catalogue));
  const applique = appliquerLesCritiques({
    get, set, target: cible, compte: e.compte, plan: e.plan, log, ctx, auteur: e.auteur, avantLeCoup, roll: e.roll,
    apres: apresLeCritiqueDe({ get, set, auteur: e.auteur, cible, lieu, log, ctx, avantLeCoup }),
  });
  const perdues = Math.min(blessures, currentBefore);
  if (perdues > 0) jouerOuConfier(get, set, avantLeCoup, { genre: 'perte', cibleId: cible.id, perdues, types: nature.typesDesDegats ?? [] }, log);
  if (regimeDePorteur(cible, get().catalogue).clore) cloreLeCoup(get, cible, auteurId, currentBefore, log);
  return applique;
}

/** La perte `perte` hors d'un coup, puis ses Blessures critiques à sa Localisation, sans Déviation ; rend les Blessures
 *  perdues. #5173 c.7261759180 Q1 ; LDB 18 l.17, l.53 ; LDB 63 l.30 ; CRB 038 l.9. `avantLeCoup` : le porteur avant
 *  toute écriture de la source de la perte (`instantaneAvantLeCoup`, LDB 17 l.32). */
export function perdreDesBlessures(
  get: Get, set: SetFn, porteur: Combatant, perte: PerteHorsCoup, log: EntreeDuJournal[], avantLeCoup: Combatant,
): number {
  const { blessures, lieu } = perte;
  const cat = get().catalogue;
  const auteur = perte.auteur && perte.auteur !== porteur.id ? porteurParId(get(), perte.auteur) : undefined; // #5347
  const compte = sansLesCritiquesIgnores(
    critiquesDuCoup(porteur, { coupCritique: null, prise: true, current: porteur.wounds.current, touche: perte.emplacement !== undefined, relance: false, blessures, critiqueAZero: perte.critiqueAZero }, undefined, cat),
    0, () => ({ cible: porteur, lieu }), cat, // `jet` : un `jetImpair` exige un Coup critique, `coupCritique` est nul
  );
  retenirLesEffets(avantLeCoup, cat);
  const perdues = sousLeCoup(avantLeCoup, () => loseWounds(porteur, blessures, perte.auteur, log, perte.mitigation, cat, undefined, perte.source, perte.types));
  appliquerLesCritiques({
    get, set, target: porteur, compte: { compte, lieu, coupCritique: false }, plan: compte.critiques.map(() => ({})), log, ctx: { source: perte.source?.entite, ...(auteur ? { attackerId: auteur.id, attackerKind: auteur.camp } : {}), ...(perte.types?.length ? { typesDesDegats: perte.types } : {}), ...(perte.emplacement ? { emplacement: perte.emplacement } : {}) },
    auteur, avantLeCoup, roll: 0, // `roll` : lu par la seule Déviation, qu'aucune décision ne porte
  });
  return perdues;
}

/** Le coup dévié, relu quand le dé de la pièce de `porteur` à `lieu` rend `usee` : les Blessures et la Blessure critique que
 *  ce Dégât de plus ajoute au compte du coup (`recompteurDuCoup`), Déviation comprise. Le compte part du porteur d'avant le
 *  coup et des Dégâts que son armure a pris depuis. LDB 63 l.30, l.32 ; ADE3 27 l.25 */
export function recompterLeCoupDevie(get: Get, set: SetFn, porteur: Combatant, lieu: HitLocation, { avantLeCoup, ctx }: CoupDevie, log: EntreeDuJournal[]): void {
  if (!ctx.coup || porteur.dead) return;
  const cat = get().catalogue;
  const auteur = ctx.attackerId === undefined ? undefined : garanti(porteurParId(get(), ctx.attackerId), porteur.id, 'auteur du coup dévié');
  const pris = (c: Combatant): number => (c.items ?? []).reduce((n, i) => n + (i.usure?.[lieu] ?? 0), 0);
  const usures = pris(porteur) - pris(avantLeCoup);
  const recompter = recompteurDuCoup(auteur, avantLeCoup, ctx.coup, cat);
  const [avant, apres] = [recompter(usures - 1, true), recompter(usures, true)];
  const blessures = apres.compte.blessures - avant.compte.blessures;
  retenirLesEffets(avantLeCoup, cat);
  sousLeCoup(avantLeCoup, () => loseWounds(porteur, blessures, auteur?.id ?? null, log, null, cat, undefined, undefined, natureDuCoup(get(), ctx, porteur).typesDesDegats));
  const critiques = [...apres.compte.critiques];
  for (const { origine } of avant.compte.critiques) critiques.splice(critiques.map((c) => c.origine).lastIndexOf(origine), 1);
  const [entree] = critiques;
  const loc = entree && estUnCoupCritique(entree.origine) ? apres.lieuDuDouble ?? apres.lieu : apres.lieu;
  const deviable = !!entree && regimeDePorteur(porteur, cat).fenetre && !!regleActive('combat-deviation-critique', cat) && deviatableArmourAt(porteur, loc, cat);
  if (deviable && tenuParUnHumain(get(), porteur.id)) {
    const critTwice = gardeDuCritique(auteur, armeDuCoup(ctx.coup), porteur, loc, cat);
    ouvrirLaSeverite(get, set, {
      mode: 'self', attackerId: auteur?.id ?? '', targetId: porteur.id, location: loc, origine: entree.origine, overkill: entree.overkill,
      ctx: { ...ctx, critTwice, severite: severiteDuCritique(auteur, ctx.coup, armeDuCoup(ctx.coup), entree.origine, loc, cat) },
    }, true, avantLeCoup);
    solderLeCoup(get, set, avantLeCoup, log);
    return;
  }
  const { coup } = ctx;
  appliquerLesCritiques({
    get, set, target: porteur, log, ctx, auteur, avantLeCoup, roll: (coup.mode === 'melee' ? coup.res.attackerRoll : coup.touche.mres.roll) ?? 0,
    compte: { ...apres, coupCritique: false, compte: { ...apres.compte, critiques, mortSubite: apres.compte.mortSubite && !avant.compte.mortSubite } },
    plan: critiques.map(() => (deviable ? { deviation: 'devier', auto: true } : {})),
    apres: apresLeCritiqueDe({ get, set, auteur, cible: porteur, lieu: loc, log, ctx: { weaponObj: coup.weapon, woundsDealt: blessures }, avantLeCoup }),
  });
}

/** La Blessure critique que `voulu` impose à `porteur` à `lieu`, nommée ou tirée à son tableau modifié, sauf si l'armure
 *  l'ignore. ADE II 21 l.341 ; AA 85 l.58 ; AA 83 l.87 */
export function imposerLeCritique(get: Get, set: SetFn, porteur: Combatant, lieu: HitLocation, { illusion, ...voulu }: CritiqueVoulu, log: EntreeDuJournal[]): void {
  const cat = get().catalogue;
  if (illusion) return ouvrirLaSeverite(get, set, { mode: 'self', attackerId: '', targetId: porteur.id, location: lieu, overkill: 0, origine: 'imposee', ctx: {}, illusion }, false, instantaneAvantLeCoup(porteur));
  if (critiqueIgnore({ origine: 'imposee', relance: false }, 0, porteur, lieu, cat)) ecarterLeCritique(porteur, lieu, log, cat);
  else applyCritAndFinalize(get, set, porteur, lieu, 0, 'imposee', log, voulu, undefined, instantaneAvantLeCoup(porteur));
}

/** La Blessure critique qu'une règle impose à `porteur` hors d'un coup, sans Déviation, à une Localisation imposée ou
 *  tirée (une jambe, un membre, ou toute la table), son tableau modifié de sa `severite` ; la séquence qu'elle ouvre hors
 *  combat et qu'aucun siège ne tient se joue d'office (`ouvrirAuSlotLibre`). CRB 037 l.45 ; DSLF 090 l.11,
 *  l.31 ; LDB 63 l.30 ; AA 85 l.58 */
export function subirUneBlessureCritique(
  get: Get, set: SetFn, porteur: Combatant, { lieu, severite, entree, sansFracture, illusoire }: Extract<GameOp, { op: 'blessureCritique' }>, log: EntreeDuJournal[], sort: SortDeLIllusion,
): void {
  if (porteur.dead) return;
  if (severite === 'prixDeLObjet') throw new Error(`Blessure critique de « ${porteur.label} » au prix d’un objet qu’aucune composition n’a figé (flowDeLActivite).`);
  const voulu: CritiqueVoulu = { ...(severite === undefined ? {} : { severite }), ...(entree === undefined ? {} : { entree }), ...(sansFracture && { sansFracture }), ...(illusoire ? { illusion: { ...illusoire, sort } } : {}) };
  ouvrirAuSlotLibre(get, set, () => (lieu === 'corps' || lieu === 'tete'
    ? imposerLeCritique(get, set, porteur, lieu, voulu, log)
    : pousserLaNouvelleLocalisation(get, set, porteur, 'localisationDeCritique', voulu, lieu === 'aleatoire' ? undefined : TABLES_DE_MEMBRE[lieu])));
}
