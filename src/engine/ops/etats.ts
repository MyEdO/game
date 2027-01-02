
import {
  aUneHorloge,
  dureeDeclaree,
  durationFromCtx,
  durationFromOp,
  dureePortee,
  formuleDuCtx,
  messageRecurrenceHorloge,
  minutesDHorloge,
  poserUnPorteur,
  sansDuree,
  sourceDuCtx,
  type OpsCtx,
} from './contexte';
import { groupAdvantage } from '../advantagePool';
import { completerLElan, elanDe, faitDElan, gagnerLElan, perdreLElan } from '../elan';
import { crediterLaReserve } from '../magic';
import { viseLeGroupe } from '../faitsDOp';
import { vapeursPercees } from '../perception';
import { entreeSansObjet, etatARetirer, estDesSymptomes } from './sansObjet';
import { clearGrapple, empoigner, peutEtreEmpoigne } from '../grapple';
import { entreeDe, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { typeAttenueA } from '../typesDeDegats';
import {
  type PoseDEtat,
  etatReserveALaMagie,
  exceptionDeLEtat,
  hasCondition,
  pionsPortes,
  porteUnPionDe,
  porteursDeLEtat,
  poserLEtat,
  removeActiveEffects,
  retirerLEtat,
  retirerLesPions,
} from '../conditions';
import { slBonus } from '../formule';
import { isVehicle } from '../coque';
import { refLabel as libelleDeRef } from '../../data/schemas/catalogue/libelles';
import { domaineDeLaSource } from './passifs';
import { type Duration, jusquALaFinDuTourDe } from '../duration';
import { nomDeSource, sourceDuLot, type Applique } from '../faits';
import { garanti } from '../../lib/garanti';
import { applyActiveEffect } from '../effetsActifs';
import type { Combatant } from '../types';
import { armeTenueDe } from '../items/lots';
import type { JoueursDOps } from './application';

/** `target` gagne `n` d'élan par la porte que le contexte branche, sinon sur lui-même. */
const gagnerParLeContexte = (target: Combatant, n: number, ctx: OpsCtx, cat: Catalogue): void =>
  void (ctx.onGainAdvantage ? ctx.onGainAdvantage(target, n) : gagnerLElan(target, n, 'contenu', cat));

/** Les États, l'Avantage, le tour et l'Action. */
export const OPS_DES_ETATS = {
  gainAdvantage: (o, { target, ctx, cat, sujets, emettre }) => {
    const avant = elanDe(target);
    gagnerParLeContexte(target, Math.max(0, formuleDuCtx(o.amount, sujets, ctx)), ctx, cat);
    const gagne = elanDe(target) - avant;
    if (gagne > 0) emettre(target, faitDElan(target, gagne, elanDe(target), cat));
    if (o.tantQuAuPoste && gagne > 0) target.elanDePoste = (target.elanDePoste ?? 0) + gagne;
  },
  gainFocus: (o, { target, ctx, cat, sujets, appliquer }) => {
    const n = Math.max(0, formuleDuCtx(o.amount, sujets, ctx));
    if (!crediterLaReserve(target, n, ctx.sourceSpellId, cat)) return;
    appliquer({ ...o, amount: n });
  },
  topUpAdvantage: (o, { target, ctx, cat, sujets, emettre }) => {
    // MDG 82 l.11 ; en Avantage de groupe, MDG 82 l.13
    const want = typeof o.amount === 'string' ? 0 : Math.max(0, formuleDuCtx(o.amount, sujets, ctx));
    const avant = elanDe(target);
    if (groupAdvantage(cat)) gagnerParLeContexte(target, want, ctx, cat);
    else completerLElan(target, want, cat);
    const gagne = elanDe(target) - avant;
    if (gagne > 0) emettre(target, faitDElan(target, gagne, elanDe(target), cat, true));
  },
  condition: (o, { target, ctx, cat, sujets, auteur, sortie, emettre, sur, subiDeMagie, blesseParMagie, absorber }) => {
    const id = o.id.id;
    if (!viseLeGroupe(o, target, cat)) return;
    if (o.vapeur && vapeursPercees(target, cat) === 'toutes') {
      sortie.push(entreeSansObjet(target, { motif: 'vapeurPercee', etat: id }));
      return;
    }
    if (o.grapple && !peutEtreEmpoigne(target)) return; // #1595 c.6230022636
    // Une attaque sans Localisation touche au Corps, comme ses Dégâts (`wounds`). ADE II 21 l.364
    const lieu = ctx.location ?? (ctx.attackKind != null || ctx.sourceSpellId != null ? 'corps' : undefined);
    const type = entreeDe('etats', id, cat)?.typeDeDegats?.id;
    if (lieu && type && typeAttenueA(target, lieu, [type], cat)) {
      sortie.push(entreeSansObjet(target, { motif: 'etatEcarte', etat: id, localisation: lieu, ...(target.bodyShape ? { forme: target.bodyShape } : {}) }));
      return;
    }
    if (o.perRound && aUneHorloge(o)) throw new Error(messageRecurrenceHorloge(id));
    // Gates d'État (Sommeil, LDB 47) : l'op ne s'applique que si la cible porte / ne porte pas
    // l'État — évalués à CHAQUE application. Sous `perRound`, l'application est le REJEU de fin
    // de Round : les gates partent AVEC l'op récurrente (ci-dessous) et sont évalués là.
    if (!o.perRound) {
      if (o.onlyIfCondition && !hasCondition(target, o.onlyIfCondition.id, cat)) return;
      if (o.unlessCondition && hasCondition(target, o.unlessCondition.id, cat)) return;
      if (o.uniqueParSource && porteUnPionDe(target, id, sourceDuCtx(ctx))) return;
    }
    const reserve = etatReserveALaMagie(target, id, cat);
    if (reserve && !subiDeMagie()) { sortie.push(entreeSansObjet(target, { op: 'condition', etat: id, magieSeule: true })); return; }
    const epargne = exceptionDeLEtat(target, id, cat);
    const v = formuleDuCtx(o.value ?? 1, sujets, ctx) + slBonus(ctx, o.valueParDR);
    if (v <= 0) return; // LDB 48 l.361
    if (!o.perRound && isVehicle(target) && entreeDe('etats', id, cat)?.surUneCoque) {
      absorber(ctx.onCoqueEnFlammes?.(target, v, ctx) ?? []);
      return;
    }
    if (o.carried) {
      // État PORTÉ (#1695, LDB 48 l.493, LDB 16 l.117) : UN effet porteur par op — deux lancers du même
      // sort font deux effets, donc deux pions (LDB 16 l.11). L'effet porteur dure ce que l'op déclare,
      // à défaut ce que le contexte déclare. L'op passive porte la valeur RÉSOLUE ; le pion, sa durée
      // et son retrait sont l'affaire de la réconciliation (`syncDerivedConditions`, fin d'`applyOps`)
      // — qui pousse AUSSI la ligne de journal et la notification de l'État.
      target.activeEffects = [...(target.activeEffects ?? []), {
        label: ctx.label ?? libelleDeRef('etats', { id }, undefined, cat), bonus: 0, duration: o.jusquALaFinDuProchainTour ? dureeDeclaree(o, ctx, sujets, durationFromCtx(ctx)) : dureePortee(o, ctx, sujets),
        passive: [{ op: 'condition', id: o.id, value: v, ...(o.resolveWindow ? { resolveWindow: o.resolveWindow } : {}), ...(o.sansSuite ? { sansSuite: true as const } : {}) }],
      }];
      return;
    }
    // Force d'évasion (Empêtré « se libérer » — LDB 16 l.66) : résolue MAINTENANT contre le
    // référent (le lanceur pour un sort) et FIGÉE sur l'entrée d'État → le flux de récupération
    // l'opposera, même si le lanceur n'est plus en jeu.
    const entrave = typeof o.escapeStrength === 'object' && 'indiceOu' in o.escapeStrength ? o.escapeStrength.indiceOu : o.escapeStrength;
    const escape = entrave != null && typeof entrave !== 'string' ? Math.max(0, formuleDuCtx(entrave, sujets, ctx)) : undefined;
    const threshold = o.escapeThreshold != null ? Math.max(0, formuleDuCtx(o.escapeThreshold, sujets, ctx)) : undefined;
    const struggleDamage = o.struggleDamage != null ? Math.max(0, formuleDuCtx(o.struggleDamage, sujets, ctx)) : undefined;
    // Durée PORTÉE par l'op, résolue UNE fois ici : horloge (minutes/heures depuis `ctx.now`) ou
    // Rounds. Exclusives (cf. JSDoc du champ) — l'horloge prime, aucun dé n'est tiré pour l'autre.
    const sansDuree = o.durationRounds == null && !aUneHorloge(o) && !o.perRound && !o.finDeRencontre && !o.lockedUntil && !o.unlockBy && ctx.critiqueId == null;
    const heures = sansDuree ? entreeDe('etats', id, cat)?.heuresParDefaut : undefined; // CRB 042 l.135
    const clockMin = minutesDHorloge(heures != null ? { durationHours: heures } : o, sujets, ctx);
    const rounds = clockMin == null && o.durationRounds != null ? formuleDuCtx(o.durationRounds, sujets, ctx) : undefined;
    const poseDeLOp: PoseDEtat = {
      ...((reserve || blesseParMagie()) && { magique: true as const }), ...(epargne && subiDeMagie() && domaineDeLaSource(sourceDuCtx(ctx), cat) !== epargne.domain.id && { blesse: true as const }), pionDistinct: o.pionDistinct, deverrouillerSeulement: o.deverrouillerSeulement, critiqueId: ctx.critiqueId, regenerable: ctx.regenerable,
      escapeStrength: escape, escapeThreshold: threshold, entangleOnFail: o.entangleOnFail, struggleDamage, difficulty: o.difficulty, emplacement: o.emplacement?.id, parole: o.parLaParole && garanti(ctx.caster, o.op, 'qui parle').id,
      // LDB 62 l.256 ; CRB 086 l.238
      armeQuiEntrave: ctx.weapon && escape != null && ['qualite', 'objet'].includes(sourceDuCtx(ctx)?.kind ?? '') ? armeTenueDe(ctx.weapon, ctx.caster?.weapons ?? []).uid : undefined,
      causeDInconscience: ctx.origineDuCoup ?? (sourceDuCtx(ctx)?.kind === 'sort' ? 'sort' : undefined),
      lockedUntil: o.lockedUntil, unlockBy: o.unlockBy,
    };
    if (o.perRound) {
      // État récurrent = cas particulier de l'effet récurrent général (op `perRound`) : la
      // valeur est figée maintenant, l'op `condition` littérale est re-jouée chaque fin de Round,
      // gates compris. L'effet porteur dure ce que l'op déclare, sinon ce que le contexte déclare.
      const duree: Duration | undefined = rounds != null ? { scale: 'rounds', left: rounds } : undefined;
      poserUnPorteur(target, { opsPerRound: [{ op: 'condition', id: o.id, value: v, ...(o.onlyIfCondition ? { onlyIfCondition: o.onlyIfCondition } : {}), ...(o.unlessCondition ? { unlessCondition: o.unlessCondition } : {}), ...(escape != null ? { escapeStrength: escape } : {}), ...(threshold != null ? { escapeThreshold: threshold } : {}), ...(o.entangleOnFail ? { entangleOnFail: true } : {}), ...(struggleDamage != null ? { struggleDamage } : {}), ...(o.difficulty ? { difficulty: o.difficulty } : {}) }] }, ctx, duree);
      // L'annonce ne pose aucun État : son fait vaut 0, chaque pose de fin de Round dira le sien.
      emettre(target, { genre: 'etat', ...sur(target), id, valeur: 0, duree: { parRound: v } });
    } else if (clockMin != null) {
      // État à durée d'HORLOGE (Belladone/Fleur de lune : sommeil « 1d10+4/5 heures ») — échéance
      // résolue depuis `ctx.now`, à défaut depuis la prochaine avance d'horloge (`daterLesDurees`), purgée par purgeClockEffects (patron castPenalty.minutes).
      absorber(poserLEtat(target, id, v, cat, { auteur, source: sourceDuLot(ctx), pose: poseDeLOp, malgreLImmunite: o.malgreLImmunite, duree: { depuis: ctx.now, minutes: clockMin } }));
    } else if (rounds != null) {
      absorber(poserLEtat(target, id, v, cat, { auteur, source: sourceDuLot(ctx), pose: poseDeLOp, malgreLImmunite: o.malgreLImmunite, duree: { roundsLeft: rounds } }));
    } else {
      absorber(poserLEtat(target, id, v, cat, { auteur, source: sourceDuLot(ctx), pose: poseDeLOp, malgreLImmunite: o.malgreLImmunite, duree: o.finDeRencontre ? { finDeRencontre: true } : undefined }));
    }
    // Empoignade (LDB 14 l.157) : le flag `grapple` pose la relation symétrique entre l'attaquant
    // (`ctx.caster`) et la cible — UNE seule fois (les ré-applications perRound ne portent pas le flag).
    if (o.grapple && ctx.caster && ctx.caster.id !== target.id) empoigner(ctx.caster, target, ctx.attackKind);
  },
  removeCondition: (o, { target, ctx, cat, sujets, absorber, imbrique, applyOps }) => {
    if (o.grapple) { // LDB 14 l.159
      const autre = garanti(ctx.caster, o.op, 'autre partie de la prise');
      clearGrapple(target, autre);
      for (const x of [target, autre]) if (!x.grapplingWith?.length) absorber(retirerLEtat(x, garanti(o.id, o.op, 'État de la prise').id, 'tous', cat, sourceDuLot(ctx)));
      return;
    }
    if (o.desSymptomes) {
      const { desSymptomes } = o, lignes: Applique = [];
      retirerLesPions(target, (p) => estDesSymptomes(p, desSymptomes), lignes, cat);
      absorber(lignes);
      return;
    }
    const id = etatARetirer(target, o)!; // `opSansObjet` : un État retirable est porté
    // `all` : retire TOUT l'État (Potion de vitalité « tout État Exténué ») ; sinon `value` pions (défaut 1).
    const v = o.all ? 'tous' : formuleDuCtx(o.value ?? 1, sujets, ctx) + slBonus(ctx, o.valueParDR);
    if (v !== 'tous' && v <= 0) return;
    const portes = pionsPortes(target, id);
    const siens = porteursDeLEtat(target, id, sourceDuCtx(ctx)); // LDB 47 l.275
    const suites: Applique = [];
    if (siens.length) removeActiveEffects(target, (e) => siens.includes(e), suites, cat);
    absorber(siens.length ? suites : retirerLEtat(target, id, v, cat, sourceDuLot(ctx), o.verrouCompris ? 'verrouCompris' : 'natifs'));
    const retires = portes - pionsPortes(target, id);
    if (o.devient && retires > 0) absorber(applyOps(target, [{ op: 'condition', id: o.devient, value: retires }], imbrique()));
  },
  frappeEnDernier: (o, { target, ctx, cat, appliquer }) => {
    if (!hasCondition(target, o.tantQue.id, cat)) return;
    target.activeEffects = [
      ...(target.activeEffects ?? []).filter((e) => !e.frappeEnDernier || e.tantQueEtat !== o.tantQue.id),
      { label: nomDeSource(ctx), bonus: 0, duration: { scale: 'permanent' }, tantQueEtat: o.tantQue.id, frappeEnDernier: { drAdverse: o.drAdverse } },
    ];
    appliquer(o);
  },
  ignoreStatePenalties: (o, { target, ctx, appliquer }) => {
    const duree = durationFromCtx(ctx);
    target.activeEffects = target.activeEffects ?? [];
    target.activeEffects.push({
      label: nomDeSource(ctx), bonus: 0,
      duration: duree,
      // `count` (Les dames de L'Anguille, MDG 41 l.97 : « peut ignorer UN État ») → n'ignore que
      // les N pires États ; absent = TOUTES les pénalités d'État (Endurance de l'anachorète, LDB 42).
      ...(o.etats || o.pensees ? { passive: [o] } : o.count != null ? { ignoreStatesCount: o.count } : { ignoreStatePenalties: true, ...(o.toutEffet ? { sansEffetDEtat: true } : {}) }),
    });
    appliquer(o, duree);
  },
  noHunger: (o, { target, ctx, appliquer }) => {
    const duree = durationFromCtx(ctx);
    target.activeEffects = target.activeEffects ?? [];
    target.activeEffects.push({
      label: nomDeSource(ctx), bonus: 0,
      duration: duree,
      noHunger: true,
    });
    appliquer(o, duree);
  },
  testDAgir: (o, { target, ctx, sujets, appliquer }) => {
    const duree = durationFromOp(o, ctx, sujets);
    target.activeEffects = target.activeEffects ?? [];
    target.activeEffects.push({
      label: nomDeSource(ctx), bonus: 0,
      duration: duree,
      testDAgir: {
        test: o.test, ...(o.echec ? { echec: o.echec } : {}), ...(o.avantUnTest ? { avantUnTest: o.avantUnTest } : {}),
        ...(o.contre ? { contre: garanti(ctx.caster, o.op, 'auteur de la garde').id, ...(o.contre === 'lunLAutre' ? { reciproque: true as const } : {}) } : {}),
      },
    });
    appliquer(sansDuree(o), duree);
  },
  noBreath: (o, { target, ctx, appliquer }) => {
    const duree = durationFromCtx(ctx);
    target.activeEffects = target.activeEffects ?? [];
    target.activeEffects.push({
      label: nomDeSource(ctx), bonus: 0,
      duration: duree,
      noBreath: true,
    });
    appliquer(o, duree);
  },
  // LDB 50 l.81 ; VDM 27 l.98
  actionSupplementaire: (o, { target, ctx, appliquer }) => {
    if (o.immediate && !o.avantDeMourir && ctx.round === undefined) return;
    const duree = o.round === undefined && !o.avantDeMourir ? jusquALaFinDuTourDe(target.id) : durationFromCtx(ctx);
    (target.activeEffects ??= []).push({ label: nomDeSource(ctx), bonus: 0, duration: duree, passive: [o] });
    appliquer(o, duree);
  },
  // Lustria 86 l.90
  retraitParDetermination: (o, { target, ctx, appliquer }) => {
    const duree: Duration = o.pourLaProchaineAventure ? { scale: 'adventure' } : durationFromCtx(ctx);
    target.activeEffects = target.activeEffects ?? [];
    target.activeEffects.push({ label: nomDeSource(ctx), bonus: 0, duration: duree, retraitParDetermination: o.etat.id });
    appliquer(o, duree);
  },
  // ZI 49 l.43
  sansVoix: (o, { target, ctx, cat, sujets, source, sortie, appliquer }) => {
    const duree = durationFromOp(o, ctx, sujets);
    applyActiveEffect(target, { label: nomDeSource(ctx), bonus: 0, duration: duree, sansVoix: true, ...(source ? { source } : {}), ...(o.finDeRencontre ? { finDeRencontre: true } : {}) }, sortie, cat);
    appliquer(sansDuree(o), duree);
  },
  // ZI 47 l.193, ZI 49 l.109
  etatRetenu: (o, { target, ctx, sujets, source, appliquer }) => {
    const duree = durationFromOp(o, ctx, sujets);
    (target.activeEffects ??= []).push({ label: nomDeSource(ctx), bonus: 0, duration: duree, etatRetenu: o.etat.id, ...(source ? { source } : {}) });
    appliquer(sansDuree(o), duree);
  },
  // Lustria 88 l.68 ; LSS 36 l.15
  vivresAssures: (o, { target, ctx, sujets, appliquer }) => {
    const duree: Duration = o.pourLaProchaineAventure ? { scale: 'adventure' } : durationFromOp(o, ctx, sujets);
    target.activeEffects = target.activeEffects ?? [];
    target.activeEffects.push({ label: nomDeSource(ctx), bonus: 0, duration: duree, ...(o.eauSeule ? { eauAssuree: true } : { vivresAssures: { ...(o.etapes && { etapes: o.etapes }) } }) });
    appliquer(sansDuree(o), duree);
  },
  // ADE3 17 l.33
  penalitesDeStatutIgnorees: (o, { target, ctx, appliquer }) => {
    const duree: Duration = o.pourLaProchaineAventure ? { scale: 'adventure' } : durationFromCtx(ctx);
    target.activeEffects = target.activeEffects ?? [];
    target.activeEffects.push({ label: nomDeSource(ctx), bonus: 0, duration: duree, penalitesDeStatutIgnorees: true });
    appliquer(o, duree);
  },
  loseTurn: (o, { target, ctx, appliquer }) => {
    // `what` cible UNE des deux ressources (issue du choix du gate de Mandragore) ; absent = les deux.
    const cause = garanti(structuredClone(sourceDuCtx(ctx)), o.op, 'cause du tour perdu'); // #2097
    // Les tours à perdre et la perte de ce Round coexistent (`Combatant.loseNextMovement`) : aucune n'efface l'autre.
    const endetter = <D extends NonNullable<Combatant['loseNextMovement']>>(due: D | undefined, neuve: D): D => {
      const dus = due && due.ceRound !== 'seule' ? due.tours ?? 1 : 0;
      if (o.ceRound) return due && dus ? { ...due, ceRound: 'aussi' } : { ...neuve, ceRound: 'seule' };
      const tours = o.count === undefined ? Math.max(1, dus) : dus + o.count;
      return { ...neuve, ...(tours > 1 ? { tours } : {}), ...(due?.ceRound ? { ceRound: 'aussi' as const } : {}) };
    };
    if (o.what !== 'movement') target.loseNextAction = endetter(target.loseNextAction, { ...cause, cause: o.cause ?? 'perdue' });
    if (o.what !== 'action') target.loseNextMovement = endetter(target.loseNextMovement, cause);
    if (ctx.tourQuiSOuvre) ctx.onTourPerdu?.(target);
    appliquer(o);
  },
  spendAdvantage: (o, { target, ctx, cat, emettre }) => {
    const avant = elanDe(target);
    if (ctx.onSpendAdvantage) ctx.onSpendAdvantage(target, o.amount ?? 'tout');
    else perdreLElan(target, o.amount ?? 'tout', 'contenu', cat);
    if (o.amount == null && avant > 0) emettre(target, faitDElan(target, -avant, elanDe(target), cat));
  },
  mouvementOuAction: (o, { target, ctx, appliquer }) => {
    const duree = durationFromCtx(ctx);
    (target.activeEffects ??= []).push({ label: nomDeSource(ctx), bonus: 0, duration: duree, mouvementOuAction: true }); // LDB 09 l.479 ; CRB 028 l.222
    appliquer(o, duree);
  },
} satisfies Partial<JoueursDOps>;
