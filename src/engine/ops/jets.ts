
import { type Duration, jusquALaFinDuTourDe } from '../duration';
import {
  aUneHorloge,
  duMemeLancement,
  durationFromCtx,
  durationFromOp,
  dureeDeclaree,
  formuleDuCtx,
  poserUnPorteur,
  quantiteDuCtx,
  rayonDeGarde,
  sansDuree,
  sourceDuCtx,
} from './contexte';
import { MINUTES_PER_DAY, joursParSemaine } from '../clock';
import { nomDeSource } from '../faits';
import { ALL_MAGIC, type Combatant } from '../types';
import { prendreLaDose } from '../consumables';
import { cleDuTestDActivite, epreuveDeLActivite, jourDuTest } from '../testDActivite';
import { garanti } from '../../lib/garanti';
import { entreeSansObjet } from './sansObjet';
import { lierLaMainAuPion, removeActiveEffects } from '../conditions';
import { slBonus, valeurSansTirage } from '../formule';
import { diviseurDuJetDeTrait, figerLaCible } from './passifs';
import { mainDuBras } from '../localisations';
import { testModRestreint } from '../trauma';
import { desDeclaresDe } from '../faitsDOp';
import { traitsOctroyes } from '../traitOctroye';
import type { JoueursDOps } from './application';

/** Les Tests : modificateurs, relances, issues, gardes et contrecoups. */
export const OPS_DES_TESTS = {
  testDActivite: (o, { target, ctx, cat }) => {
    prendreLaDose(target, cleDuTestDActivite(o), 'jour', jourDuTest(o, ctx));
    garanti(ctx.onTestImpose, o.op, 'porte du Test de l’Activité')(target, epreuveDeLActivite(o, cat), garanti(sourceDuCtx(ctx), o.op, 'source du Test'));
  },
  castPenalty: (o, { target, ctx, cat, sujets, source, appliquer }) => {
    const { rounds: _rounds, minutes: _minutes, heures: _hours, jours: _days, semaines: _weeks, ...charge } = o;
    const dans = (minutes: number): Duration => ({ scale: 'clock', until: garanti(ctx.now, o.op, 'heure de jeu') + minutes });
    const duree: Duration | undefined = o.rounds != null ? { scale: 'rounds', left: formuleDuCtx(o.rounds, sujets, ctx) }
      : o.minutes != null ? dans(formuleDuCtx(o.minutes, sujets, ctx))
      : o.heures != null ? dans(formuleDuCtx(o.heures, sujets, ctx) * 60)
      : o.jours != null || o.semaines != null ? dans((formuleDuCtx(o.jours ?? 0, sujets, ctx) + formuleDuCtx(o.semaines ?? 0, sujets, ctx) * joursParSemaine(cat)) * MINUTES_PER_DAY)
      : o.pourLaProchaineAventure ? { scale: 'adventure' } : undefined;
    // LDB 46 l.163 ; VDM 69 l.229
    if (ctx.sourceSpellId || !duree) {
      poserUnPorteur(target, { label: nomDeSource(ctx, 'contrecoup'), passive: [charge] }, ctx, duree);
      appliquer(charge, duree ?? durationFromCtx(ctx));
      return;
    }
    const cp: NonNullable<Combatant['castPenalties']>[number] = {
      label: nomDeSource(ctx, 'contrecoup'),
      skill: o.skill?.id ?? ALL_MAGIC,
      ...(source ? { source } : {}),
      ...(o.mod != null ? { mod: o.mod } : {}),
      ...(o.blocked ? { blocked: true } : {}),
      ...(o.maxZeroDR ? { maxZeroDR: true } : {}),
      ...(o.dissipation ? { dissipation: true } : {}),
      ...(o.spell === 'dissipe' ? { sort: { id: garanti(ctx.sortDissipe, o.op, 'sort dissipé') } } : o.spell ? { sort: o.spell } : {}),
      ...(o.spells ? { sorts: o.spells } : {}),
      ...(o.doublesImparfaits ? { doublesImparfaits: o.doublesImparfaits } : {}),
      ...(o.doublesRates ? { doublesRates: o.doublesRates } : {}),
      ...(o.domain ? { domaine: o.domain.id } : {}),
      ...(o.pourLaProchaineAventure ? { aventure: true as const } : {}),
    };
    if (duree?.scale === 'rounds') cp.roundsLeft = duree.left;
    else if (duree?.scale === 'clock') cp.untilTime = duree.until;
    target.castPenalties = [...(target.castPenalties ?? []), cp];
    appliquer(charge, duree);
  },
  grantReverseToken: (o, { target, ctx, sujets, appliquer }) => {
    if (o.deLaBenediction) throw new Error('grantReverseToken : la Bénédiction de l’établissement choisi se résout à la composition (`flowDeLActivite`).');
    if (o.competenceDuTest) throw new Error('grantReverseToken : la Compétence testée se cuit dans la branche de son Test (`avecLaTestee`).');
    if (o.aDesigner) throw new Error('grantReverseToken : la cible à désigner se résout à la composition (`flowDeLActivite`).');
    target.activeEffects = target.activeEffects ?? [];
    // CRB 038 l.179+181+185. Le Tour est celui de la victime, même pendant son propre Tour.
    const duree: Duration = o.jusquALaFinDuTourDuPorteur ? jusquALaFinDuTourDe(target.id)
      : o.durationRounds != null || aUneHorloge(o) || o.comptePour !== undefined ? durationFromOp(o, ctx, sujets) : { scale: 'adventure' };
    target.activeEffects.push({ label: nomDeSource(ctx), bonus: 0, duration: duree, reverseToken: {
      ...(o.movementOnly ? { movementOnly: true } : {}),
      skill: o.skill ? structuredClone(o.skill) : undefined, ...(o.characteristic ? { characteristic: o.characteristic } : {}),
      ...(o.contexte ? { contexte: o.contexte } : {}), ...(o.illimite ? { illimite: true } : {}), ...(o.sens ? { sens: o.sens } : {}), ...(o.comptePour !== undefined ? { comptePour: o.comptePour } : {}),
      ...(o.activite ? { activite: o.activite.id } : {}), ...(o.entreDeuxAventures ? { entreDeuxAventures: true } : {}),
      ...(o.spell ? { sort: o.spell.id } : {}), ...(o.competenceDeGain ? { competenceDeGain: true } : {}),
      ...(o.cessible ? { cessible: true } : {}), ...(o.coutEnChance !== undefined ? { coutEnChance: o.coutEnChance } : {}), ...(o.target ? { cible: structuredClone(o.target) } : {}),
    } });
    appliquer(sansDuree(o), duree.scale === 'adventure' ? undefined : duree);
  },
  // Sans `prochainTest`, passif lu par `issuesOffertes` ; avec lui, posé jusqu'au Test qui le prend (`prochainTestDOffice`). HEPG 47 l.175
  reussiteDOffice: (o, { target, ctx, sujets, appliquer }) => {
    if (!o.prochainTest) {
      const duree = durationFromCtx(ctx);
      poserUnPorteur(target, { passive: [o] }, ctx, duree);
      appliquer(o, duree);
      return;
    }
    const posee = { ...o, prochainTest: { ...o.prochainTest, dr: formuleDuCtx(o.prochainTest.dr, sujets, ctx) } };
    (target.activeEffects ??= []).push({ label: nomDeSource(ctx), bonus: 0, duration: { scale: 'permanent' }, passive: [structuredClone(posee)] });
    appliquer(posee);
  },
  freeReroll: (o, { target, ctx, sujets, source, sortie, appliquer }) => {
    const restantes = o.count === undefined ? undefined : formuleDuCtx(o.count, sujets, ctx);
    if (restantes !== undefined && restantes <= 0) return;
    const duree: Duration = o.pourLaProchaineAventure ? { scale: 'adventure' } : durationFromCtx(ctx);
    target.activeEffects = target.activeEffects ?? [];
    const gardees = target.activeEffects.filter((e) => e.freeReroll && e.source?.kind === source?.kind && e.source?.id === source?.id).length;
    const max = o.max === undefined ? undefined : formuleDuCtx(o.max, sujets, ctx);
    if (max !== undefined && gardees >= max) { sortie.push(entreeSansObjet(target, { op: 'freeReroll' })); return; }
    target.activeEffects.push({
      label: nomDeSource(ctx), bonus: 0,
      duration: duree,
      ...(o.tables && !o.enVoyage ? {} : { freeReroll: true }), ...(o.effet ? { effectId: o.effet } : {}),
      ...(o.skills ? { competencesDeRelance: [...o.skills] } : {}),
      ...(o.surEchecSeulement ? { relanceSurEchecSeulement: true } : {}),
      ...(o.psychTypes ? { psychologiesDeRelance: [...o.psychTypes] } : {}),
      ...(o.trompeuse ? { relanceTrompeuse: true } : {}),
      ...(o.attaque || o.cadence || o.cout || o.enVoyage || o.tables || restantes !== undefined ? { regimeDeRelance: { attaque: o.attaque, cadence: o.cadence, cout: o.cout, enVoyage: o.enVoyage, restantes, ...(o.tables ? { tables: o.tables } : {}) } } : {}),
      ...(o.contreLui ? { relanceContreLui: o.contreLui } : {}),
      ...(o.domains ? { domainesDeRelance: [...o.domains] } : {}),
      ...(o.aPorteeDeBras && target.pos ? { aPorteeDeBras: { ...target.pos } } : {}),
      ...(max !== undefined && source ? { source } : {}),
    });
    const { trompeuse: _trompeuse, max: _max, count: _nombre, ...montree } = o;
    appliquer({ ...montree, ...(restantes === undefined ? {} : { count: restantes }), ...(max === undefined ? {} : { max }) }, duree);
  },
  testMod: (o, { target, ctx, cat, sujets, source, sortie, appliquer }) => {
    if (o.groupesAdverses) throw new Error('op `testMod` : `groupesAdverses` non figé, seul un effet déclenché le lit à l’événement (`figerLEvenement`).');
    const duree: Duration = o.pourLaProchaineAventure ? { scale: 'adventure' } : dureeDeclaree(o, ctx, sujets, durationFromCtx(ctx));
    if (o.effet) removeActiveEffects(target, (e) => e.effectId === o.effet, sortie, cat);
    // VDM 45 l.208
    if (o.usage === 'prochain') removeActiveEffects(target, (e) => !duMemeLancement(e, ctx) && e.source?.kind === source?.kind && e.source?.id === source?.id && !!e.passive?.some((p) => p.op === 'testMod' && p.usage === 'prochain'), sortie, cat);
    const { jusquALaFinDuProchainTour: _tour, parDR: _parDR, ...portee } = sansDuree(o);
    const amount = formuleDuCtx(o.amount, sujets, ctx) + slBonus(ctx, o.parDR);
    const charge = { ...portee, amount, ...(o.when ? { when: figerLaCible(o.when, ctx.victime) } : {}) };
    // Le bras de `duBras` : celui du coup, à défaut de sa main nommée. CRB 038 l.142
    const main = o.weaponHand ?? (o.duBras ? mainDuBras(ctx.location) : undefined);
    if (o.duBras && !main) return;
    if ((o.unite && o.unite !== 'dr') || (testModRestreint({ ...o, contexte: undefined }) && !(o.movementOnly && o.characteristic))) {
      const { effet, pourLaProchaineAventure: _aventure, ...passif } = charge;
      (target.activeEffects ??= []).push({ label: nomDeSource(ctx), bonus: 0, duration: duree, ...(effet ? { effectId: effet } : {}), passive: [passif] });
      appliquer(charge, duree);
      return;
    }
    // `characteristic` présent = modificateur QUALIFIÉ (Mystracine « +10 aux Tests d'Endurance et de FM,
    // −10 Ag/I/Int », LDB 71 l.33) → `testModChar`, lu par `testValue` pour les seuls Tests de cette
    // Caractéristique ; absent = mod GLOBAL (lu par `effectGlobalTestMod`, qui EXCLUT les qualifiés).
    target.activeEffects = target.activeEffects ?? [];
    target.activeEffects.push({
      label: nomDeSource(ctx), bonus: 0,
      duration: duree,
      ...(o.unite === 'dr' ? { testModDR: amount } : { testMod: amount }),
      ...(o.effet ? { effectId: o.effet } : {}),
      ...(o.characteristic ? { testModChar: o.characteristic } : {}),
      ...(main ? { testModHand: main } : {}),
      ...(o.movementOnly ? { testModMovementOnly: true } : {}),
      ...(o.contexte ? { testModContexte: o.contexte } : {}),
      ...(o.psychTypes ? { testModPsych: o.psychTypes } : {}),
      ...(o.groupes ? { testModGroupes: o.groupes } : {}),
      ...(o.menace ? { testModMenace: o.menace } : {}),
      ...(o.domains ? { testModDomains: o.domains } : {}),
      ...(o.saufContexte ? { testModSaufContexte: o.saufContexte } : {}),
      ...(o.siVise ? { testModSiVise: true as const } : {}),
      ...(o.skills ? { testModSkills: o.skills } : {}),
    });
    appliquer(charge, duree);
  },
  weatherWard: (o, { target, ctx, appliquer }) => {
    const duree = durationFromCtx(ctx);
    target.activeEffects = target.activeEffects ?? [];
    target.activeEffects.push({
      label: nomDeSource(ctx), bonus: 0,
      duration: duree,
      ...(o.volet || o.tenue ? { passive: [o] } : { weatherImmune: true }),
    });
    appliquer(o, duree);
  },
  rollThreshold: (o, { target, ctx, cat, source, absorber, imbrique, lecteurDe, applyOps }, rang) => {
    const de = lecteurDe(rang, desDeclaresDe(o, target, ctx))('jet');
    const rolled = Math.floor(de / diviseurDuJetDeTrait(target, source, cat)); // TT 10 l.167
    for (const th of o.seuils) {
      if (de >= valeurSansTirage(th.atLeast, target, cat)) absorber(applyOps(target, th.ops, imbrique({ rolled })));
    }
  },
  castWard: (o, { target, ctx, sujets, appliquer }) => {
    const duree = durationFromCtx(ctx);
    const radius = Math.max(0, formuleDuCtx(o.radiusM, sujets, ctx)) + quantiteDuCtx(o.parDR, sujets, ctx);
    target.activeEffects = target.activeEffects ?? [];
    target.activeEffects.push({
      label: nomDeSource(ctx), bonus: 0,
      duration: duree,
      castWard: { radiusM: radius, mod: o.mod, ...(o.spells ? { sorts: o.spells } : {}) },
    });
    const { parDR: _parDR, ...charge } = o;
    appliquer({ ...charge, radiusM: radius }, duree);
  },
  arrowWard: (o, { target, ctx, appliquer }) => {
    const duree = durationFromCtx(ctx);
    target.activeEffects = target.activeEffects ?? [];
    target.activeEffects.push({
      label: nomDeSource(ctx), bonus: 0,
      duration: duree,
      arrowWard: { radiusM: rayonDeGarde(ctx, 'arrowWard'), ...(o.saufGroupes ? { saufGroupes: [...o.saufGroupes] } : {}) },
    });
    appliquer(o, duree);
  },
  domeWard: (o, { target, ctx, cat, ref, appliquer }) => {
    const [ward] = traitsOctroyes(o, { lanceur: ref, porteur: target, cibles: [] }, cat);
    if (ward.value === undefined) throw new Error(`[domeWard] Trait « ${ward.id} » octroyé sans Indice (LDB 47 l.408)`);
    const duree = durationFromCtx(ctx);
    target.activeEffects = target.activeEffects ?? [];
    target.activeEffects.push({
      label: nomDeSource(ctx), bonus: 0,
      duration: duree,
      domeWard: { radiusM: rayonDeGarde(ctx, 'domeWard'), ward },
    });
    appliquer({ ...o, trait: ward }, duree);
  },
  attackWardFM: (o, { target, ctx, appliquer }) => {
    const duree = durationFromCtx(ctx);
    poserUnPorteur(target, { passive: [o] }, ctx, duree);
    appliquer(o, duree);
  },
  localisationVisee: (o, { target, ctx, appliquer }) => {
    const passif = { ...o, cibleDuSort: garanti(ctx.victime, o.op, 'cible du Sort (`OpsCtx.victime`)').id };
    const duree = durationFromCtx(ctx);
    poserUnPorteur(target, { passive: [passif] }, ctx, duree);
    appliquer(passif, duree);
  },
  // CRB 047 l.21
  maladresseIgnoree: (o, { target, ctx, appliquer }) => {
    const duree: Duration = o.pourLaProchaineAventure ? { scale: 'adventure' } : durationFromCtx(ctx);
    target.activeEffects = target.activeEffects ?? [];
    target.activeEffects.push({ label: nomDeSource(ctx), bonus: 0, duration: duree, maladresseIgnoree: true });
    appliquer(o, duree);
  },
  handGate: (o, { target, ctx, appliquer }) => {
    const hand = garanti(mainDuBras(ctx.location), String(ctx.location), 'bras du coup dont la main est gatée');
    if (o.dernierSaignement && !lierLaMainAuPion(target, o.tantQue.id, hand)) return;
    target.handGates = [...(target.handGates ?? []).filter((g) => g.main !== hand), { main: hand, tantQue: o.tantQue.id }];
    appliquer(o);
  },
  senseLoss: (o, { target, ctx, source, appliquer }) => {
    if (!o.entier) { appliquer(o); return; }
    const duree = durationFromCtx(ctx);
    (target.activeEffects ??= []).push({ label: nomDeSource(ctx), bonus: 0, duration: duree, passive: [o], ...(source ? { source } : {}) });
    appliquer(o, duree);
  },
} satisfies Partial<JoueursDOps>;
