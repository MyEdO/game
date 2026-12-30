/** Les verbes d'un flux de jet, joués sur le slot visé. */
import type { Get, PatchDeFlux, Set } from '../flowTypes';
import type { FermetureDuJet } from '../../engine/journal';
import { sourceDeLEffort } from '../combat/effort';
import { refuserGeste, refuserGesteDuSiege } from '../refusVisible';
import type { PendingBase, RollFlowHandlers, RollFlowSpec } from './contrat';
import { annulationLevee, locate, pendingJouable, pendingOf, ranger, slotDe, slotLu, slotVise, touch } from './slot';
import {
  auChefDeGuerre,
  deReevaluable,
  dieFloor,
  ecrireLeDe,
  forcerLeJet,
  impose,
  isFailed,
  jetARelancer,
  jetAVenir,
  jetDUnTiers,
  jetDuDe,
  jetDuSlot,
  jetPose,
  lensDieTarget,
  lireLeDe,
  reresolveOf,
  sousLesPrises,
  verdictImpose,
  payerLEffortDuSlot,
} from './testDuSlot';
import {
  ECHEC_SANS_JET,
  bestForcedRoll,
  bumpSL,
  cibleDe,
  cibleDuTest,
  deciderLeTest,
  evaluateTest,
  forcedTR,
  jeterLeDe,
  maxForcedRoll,
  reussiteForcee,
  suivreLaRelanceAuDe,
} from '../../engine/tests';
import { garanti } from '../../lib/garanti';
import { actorInfluenceView, fermetureDuLancer, freeRerollAvailable, reussiteAchetee } from './fermetures';
import { catalogueDu } from '../../engine/catalogueDu';
import { opBonusSL, opDarkPact, opForceSuccess, opReroll, opRoll, opSetForcedRoll, sourceDeLAvantageAchete } from './depenses';
import {
  fermetureDeLAchat,
  fermetureDeLAnnulation,
  fermetureDeLOffre,
  fermetureDuDeChoisi,
  fermetureDuForcage,
  fermetureDuModificateur,
  fermetureDuSansMalus,
  fermeturesDuSlot,
  offreDeLIssue,
  relanceDuTiers,
  voieDInversion,
} from './offres';
import { relanceVautApres } from '../../engine/activeFlags';
import { getTestPolicy } from '../../engine/testPolicy';
import { issueDeTest } from '../../engine/issueDeTest';
import { issueDecideeDe, marquerLeChefDeGuerre } from '../cascade';
import type { Combatant } from '../../engine/types';
import type { Jeu } from '../etat';
import { entreeDUsage, leveeDuJet, levierSansMalus } from '../usagesDeSeanceDuJet';
import { applyReverse, deCompte, reversePreview as engineReversePreview } from '../../engine/reverseToken';
import { influencesLocally } from '../netOwnership';
import { depenserLaChance } from '../corruptionFlow';
import { prendreLUsageDeSeance } from '../../engine/usagesDeSeance';
import { journaliser } from '../combatLog';
import { modificateurAuChoix } from '../../engine/conditions';
import { faveurDuPacte } from '../../engine/corruption';
import type { Applique } from '../../engine/faits';
import { nomDe } from '../../engine/nom';

/** Dit au siège le geste que `fermeture` lui refuse. */
const refuserFermeture = (get: Get, set: Set, fermeture: FermetureDuJet): void => { refuserGesteDuSiege(get, set, { motif: 'jetFerme', fermeture }); };
/** Le pending jouable dont le jet peut encore changer : un jet figé (`jetFige`) refuse le geste, et le dit. */
const pendingInfluencable = <P extends PendingBase, Slot extends PendingBase>(spec: RollFlowSpec<P, Slot>, get: Get, set: Set, annulation = false, pid?: string): P | null | undefined => {
  const p = pendingJouable(spec, get(), annulation);
  const slot = p && !annulation ? slotLu(spec, get, p, pid) : null;
  if (p && slot && jetDUnTiers(spec, get(), slot, p)) { refuserFermeture(get, set, 'rangeeTemoin'); return null; }
  if (p && spec.jetFige?.(p) && !(annulation && annulationLevee(spec, p))) { refuserFermeture(get, set, 'jetFige'); return null; }
  return p;
};
/** Force le slot `pid` par la Résilience, sans juger sa fenêtre : son appelant l'a jugée (`fermetureDuForcage`). Vrai
 *  quand un point est dépensé. */
export const forcer = <P extends PendingBase, Slot extends PendingBase>(spec: RollFlowSpec<P, Slot>, get: Get, set: Set, pid?: string): boolean => {
  const s = get(); const p = pendingOf(spec, s); if (!p) return false;
  const loc = locate(spec, set, get, p, pid); if (!loc) return false;
  const actor = spec.actor(s, loc.slot, p); if (!actor) return false;
  // LDB 17 l.68 ; CRB 025 l.32. Lentille : opposé binaire ou flip → `forceWin` ; sinon `applyRoll(forcedTR au
  // plancher)`. Repli = `resolve(…,{})`.
  const { lens } = spec;
  const resolveForced = lens
    ? () => {
        const cur = lens.actorTR(loc.slot);
        if (lens.forceWin) return lens.forceWin(loc.slot, actor!, cur);
        const aForcer = lens.dieTarget?.(loc.slot, actor!, s); if (aForcer == null) return null;
        const tgt = cur ? cibleDe({ ...cur, drDAvantage: undefined }) : aForcer;
        const floor = lens.floorSL?.(loc.slot, actor!) ?? 1;
        // `bestForcedRoll` : le dé DR-max selon la policy. Le plancher de DR vient du flux (`floorSL`, défaut 1 ;
        // 0 pour un Test rendu aux dés, #1000). LDB 17 l.68 ; CRB 025 l.32
        const die = bestForcedRoll(tgt.valeur);
        return lens.applyRoll(s, loc.slot, actor!, get, forcedTR(jetDuSlot(spec, s, actor, lens.teste(s, loc.slot, actor!, p), loc.slot, p), die, tgt, { plancher: floor }, cur?.base), p);
      }
    : () => spec.resolve(s, loc.slot, actor, get, {}, p);
  const reserve = garanti(actorInfluenceView(actor, undefined, undefined, catalogueDu(s)).forcerLaReussite?.reserve, actor.id, 'réserve du forçage');
  const force = opForceSuccess(actor, reserve, () => auChefDeGuerre(get, loc.slot, actor, () => sousLesPrises(spec, s, loc.slot, p, get, () => forcerLeJet(spec, s, loc.slot, resolveForced))), get, set, loc.commit);
  if (force) payerLEffortDuSlot(spec, s, loc.slot, p, get, set);
  return force;
};
/** Lance le slot (`RollFlowHandlers.lancer`). */
const lancerLeSlot = <P extends PendingBase, Slot extends PendingBase>(spec: RollFlowSpec<P, Slot>, get: Get, set: Set, pid?: string): void => {
  const s = get(); const p = pendingJouable(spec, s); if (!p) return;
  if (spec.onRoll) {
    if (fermetureDuLancer(jetPose(spec, p, s))) return;
    payerLEffortDuSlot(spec, s, p as unknown as Slot, p, get, set);
    const { relance } = suivreLaRelanceAuDe(() => sousLesPrises(spec, s, p as unknown as Slot, p, get, () => spec.onRoll!(get, set, p)));
    const pose = relance && pendingOf(spec, get());
    if (pose) locate(spec, set, get, pose, pid)?.commit({}, { rerolled: true });
    return;
  }
  // PAS de garde `passive` : le jet INITIAL d'un témoin doit être résolu (auto-roll IA à l'ouverture).
  const loc = locate(spec, set, get, p, pid); if (!loc) return;
  const actor = spec.actor(s, loc.slot, p);
  payerLEffortDuSlot(spec, s, loc.slot, p, get, set);
  opRoll(spec.rolled(loc.slot, s), () => auChefDeGuerre(get, loc.slot, actor, () => sousLesPrises(spec, s, loc.slot, p, get, () => spec.resolve(s, loc.slot, actor, get, undefined, p))), loc.commit);
};
/** Le slot qu'un verbe d'influence vise, son jet encore ouvert au geste (`pendingInfluencable`). */
const viser = <P extends PendingBase, Slot extends PendingBase>(spec: RollFlowSpec<P, Slot>, get: Get, set: Set, pid?: string) => {
  const p = pendingInfluencable(spec, get, set, false, pid); if (!p) return null;
  const s = get();
  const loc = locate(spec, set, get, p, pid);
  return loc && { s, p, loc, actor: spec.actor(s, loc.slot, p) };
};

/** Ce qui se lit du flux sans y rien écrire. */
export const lecturesDuFlux = <P extends PendingBase, Slot extends PendingBase>(spec: RollFlowSpec<P, Slot>): Pick<RollFlowHandlers, 'fermetures' | 'fermetureDeLIssue' | 'relanceGratuite' | 'slotOf' | 'rangees' | 'actorOf' | 'outcomeOf' | 'issuesDesTests' | 'picker' | 'fixable' | 'prisesEnAttente' | 'reverseAvailable' | 'compteLeDe' | 'reversePreview'> => ({
  fermetures(get, pid) { return fermeturesDuSlot(spec, get, pid); },
  fermetureDeLIssue(get, issue, pid) {
    const s = get(); const p = pendingJouable(spec, s); const slot = p && slotLu(spec, get, p, pid);
    if (!slot) return 'sansJet';
    return spec.jetFige?.(p) ? 'jetFige' : fermetureDeLOffre(spec, s, get, p, slot, spec.actor(s, slot, p), issue);
  },
  relanceGratuite(get, pid) {
    const s = get(); const p = pendingOf(spec, s); const slot = p && slotLu(spec, get, p, pid);
    if (!slot) return false;
    const actor = spec.actor(s, slot, p);
    return relanceVautApres(freeRerollAvailable(actor, jetARelancer(spec, s, slot, actor, p)), isFailed(spec, slot, s));
  },
  slotOf(get, pid) { return slotVise(spec, get, pid); },
  rangees(get) {
    const s = get(); const p = pendingOf(spec, s);
    return p && spec.multi ? spec.multi.slots(p, s).map((x) => spec.multi!.idOf(x)) : [];
  },
  actorOf(get, pid) {
    const s = get(); const p = pendingOf(spec, s); if (!p) return undefined;
    const slot = slotVise(spec, get, pid);
    return slot ? spec.actor(s, slot, p) : undefined;
  },
  outcomeOf(get, pid) {
    const slot = slotVise(spec, get, pid);
    return slot ? spec.outcome(slot, get()) : null;
  },
  issuesDesTests(get) {
    const s = get(); const p = pendingOf(spec, s);
    if (!p) return [];
    if (spec.issuesOpposees) return spec.issuesOpposees(s, p);
    return (spec.multi ? spec.multi.slots(p, s) : [p as unknown as Slot]).flatMap((slot) => {
      const acteur = spec.rolled(slot, s) && !spec.issueDejaJouee?.(slot, p) ? spec.actor(s, slot, p) : undefined;
      const jet = acteur && jetDuDe(spec, s, slot, acteur, p);
      if (!acteur || !jet) return [];
      const { won, sl } = spec.outcome(slot, s);
      const de = lireLeDe(spec, slot, acteur, p, s);
      const cat = catalogueDu(s);
      const naturel = de ? evaluateTest(de.roll, de.cible, undefined, getTestPolicy(cat), cat) : ECHEC_SANS_JET;
      return [{ verbe: 'issueDuTest' as const, actorId: acteur.id, issue: issueDeTest(naturel, { gagne: won, net: sl }, cat), de: spec.colereAuCorps ? null : de?.roll ?? null, jet: structuredClone(jet), peche: acteur.sinPoints ?? 0 }, ...issueDecideeDe(acteur.id, slot)]; // #2097
    });
  },
  // OÙ vit le dé de ce slot (LDB 17 l.68 : « vous choisissez le résultat ») : l'ACCESSEUR, point.
  picker: ((slot: Slot, actor: Combatant | undefined, st?: Jeu) =>
    lireLeDe(spec, slot, actor, st ? pendingOf(spec, st) ?? undefined : undefined, st) ?? null) as RollFlowHandlers['picker'],
  fixable: deReevaluable(spec),
  prisesEnAttente(get, pid) {
    const s = get(); const p = pendingOf(spec, s); if (!p) return null;
    const slot = spec.multi ? slotDe(spec, p, s, pid) : p as unknown as Slot;
    const actor = slot && (slot.sansMalus || slot.modificateurJoue || slot.effort || slot.avantageAchete) && !spec.rolled(slot, s) ? spec.actor(s, slot, p) : undefined;
    if (!slot || !actor) return null;
    const cat = catalogueDu(s);
    const jet = slot.sansMalus && jetAVenir(spec, s, slot, actor, p, get as Get);
    const levee = jet ? leveeDuJet(actor, jet, cibleDuTest(0), cat) : null;
    return { porteur: actor.id, sources: [...(levee ? [levee] : []), ...(slot.modificateurJoue ? [slot.modificateurJoue] : []), ...(slot.effort ? [sourceDeLEffort(slot.effort, cat)] : []), ...(slot.avantageAchete ? [sourceDeLAvantageAchete(cat)] : [])] };
  },
  reverseAvailable(get, pid) {
    return fermeturesDuSlot(spec, get, pid).inverser === null;
  },
  compteLeDe(get, pid) {
    const s = get(); const p = pendingOf(spec, s); const slot = p && slotLu(spec, get, p, pid);
    const voie = slot ? voieDInversion(spec, s, get, p, slot) : undefined;
    return typeof voie === 'object' ? deCompte(voie.actor, voie.q, catalogueDu(s)) : undefined;
  },
  reversePreview(get, pid) {
    const s = get(); const p = pendingOf(spec, s); if (!p) return null;
    const slot = slotLu(spec, get, p, pid); if (!slot) return null;
    const voie = voieDInversion(spec, s, get, p, slot);
    return typeof voie === 'string' ? null : engineReversePreview(voie.actor, voie.q, voie.cur.roll, voie.cur.cible, voie.evaluer, voie.policy);
  },
});

/** Lancer, et ce que le porteur prend avant son dé. */
export const gestesAvantLeJet = <P extends PendingBase, Slot extends PendingBase>(spec: RollFlowSpec<P, Slot>): Pick<RollFlowHandlers, 'lancer' | 'lancerSansRangee' | 'gagnerUnAvantage' | 'jouerSansMalus' | 'jouerLeModificateur'> => ({
  lancer(get, set, pid) { lancerLeSlot(spec, get, set, pid); },
  lancerSansRangee(get, set, duSiege) {
    const s = get(); const p = pendingJouable(spec, s);
    if (!p || !spec.multi) return;
    const multi = spec.multi;
    if (multi.sansRangee) {
      const fermee = multi.sansRangee.fermeture(p, s);
      if (fermee) refuserFermeture(get, set, fermee);
      else multi.sansRangee.jouer(get, set);
      return;
    }
    const aLancer = multi.slots(p, s)
      .filter((slot) => !spec.rolled(slot, s) && (!duSiege || (!!(slot as { interactive?: boolean }).interactive && influencesLocally(s, multi.idOf(slot)))))
      .map((slot) => multi.idOf(slot))
      .filter((id) => !multi.refusDuSlot?.(s, id));
    for (const id of aLancer) lancerLeSlot(spec, get, set, id);
  },
  gagnerUnAvantage(get, set, pid) {
    const vise = viser(spec, get, set, pid); if (!vise) return;
    const { s, p, loc, actor } = vise;
    const fermee = fermetureDeLAchat(spec, s, p, loc.slot, actor);
    if (fermee) { refuserFermeture(get, set, fermee); return; }
    depenserLaChance(actor!, get, set, (depense) => loc.commit({ avantageAchete: true } as Partial<Slot>, { touch: true, depense }));
  },
  jouerSansMalus(get, set, pid) {
    const vise = viser(spec, get, set, pid); if (!vise) return;
    const { s, p, loc, actor } = vise;
    const fermee = fermetureDuSansMalus(spec, s, get, p, loc.slot, actor);
    if (fermee || !actor) { refuserFermeture(get, set, fermee ?? 'sansActeur'); return; }
    const de = { category: 'talents', id: garanti(levierSansMalus(actor, s.catalogue), actor.id, 'Talent sans malus').id };
    loc.commit({ sansMalus: true } as Partial<Slot>, { touch: true, depense: () => prendreLUsageDeSeance(actor, de) });
    journaliser(get, set, [entreeDUsage(actor, de)], 'information', { actorId: actor.id });
  },
  jouerLeModificateur(get, set, pid) {
    const vise = viser(spec, get, set, pid); if (!vise) return;
    const { s, p, loc, actor } = vise;
    const fermee = fermetureDuModificateur(spec, s, p, loc.slot, actor);
    if (fermee || !actor) { refuserFermeture(get, set, fermee ?? 'sansActeur'); return; }
    const jet = garanti(jetDuDe(spec, s, loc.slot, actor, p), actor.id, 'Test du bonus joué');
    const { source } = garanti(modificateurAuChoix(actor, jet, s.catalogue), actor.id, 'bonus au choix du porteur');
    loc.commit({ modificateurJoue: source } as Partial<Slot>, { touch: true });
  },
});

/** Les influences d'un jet posé, l'inversion comprise. */
export const influencesSurLeJet = <P extends PendingBase, Slot extends PendingBase>(spec: RollFlowSpec<P, Slot>): Pick<RollFlowHandlers, 'relancer' | 'imposerLaRelance' | 'ajouterUnDR' | 'pactiser' | 'inverser'> => ({
  relancer(get, set, pid) {
    const vise = viser(spec, get, set, pid); if (!vise) return;
    const { s, p, loc, actor } = vise;
    if (impose(spec, loc.slot, s)) return;
    const issueDe = (patch: Partial<Slot>) => spec.outcome({ ...loc.slot, ...patch }, s);
    const pire = (a: Partial<Slot>, b: Partial<Slot>): Partial<Slot> => {
      const [x, y] = [issueDe(a), issueDe(b)];
      return (x.won === y.won ? y.sl < x.sl : x.won) ? b : a;
    };
    opReroll(loc.slot, actor, spec.rolled(loc.slot, s), isFailed(spec, loc.slot, s), () => reresolveOf(spec, s, loc.slot, actor!, get, p), pire, get, set, loc.commit, jetARelancer(spec, s, loc.slot, actor, p));
  },
  imposerLaRelance(get, set, pid) {
    const p = pendingJouable(spec, get()); const s = get(); if (!p) return;
    const loc = locate(spec, set, get, p, pid, true); if (!loc) return;
    const tiers = spec.jetFige?.(p) ? 'jetFige' : relanceDuTiers(spec, s, get, p, loc.slot);
    if (typeof tiers === 'string') { refuserFermeture(get, set, tiers); return; }
    if ('rejeterPourTous' in tiers.jet) {
      const fenetre = tiers.jet.rejeterPourTous(tiers.payeur.id);
      if (fenetre) depenserLaChance(tiers.payeur, get, set, (depense) => { depense(); set({ ...ranger(spec, get(), { ...p, ...fenetre }), ...touch(spec, get()) } as PatchDeFlux); });
      return;
    }
    const patch = tiers.jet.rejeter();
    if (!patch) return;
    depenserLaChance(tiers.payeur, get, set, (depense) => loc.commit({ ...patch, relanceImposee: tiers.payeur.id }, { touch: true, depense, ...(tiers.enFace ? {} : { rerolled: true }) }));
  },
  ajouterUnDR(get, set, pid) {
    const { lens } = spec;
    if (!spec.bonus && !lens) return;
    const vise = viser(spec, get, set, pid); if (!vise) return;
    const { s, p, loc, actor } = vise;
    if (verdictImpose(spec, loc.slot, s)) return;
    const allowed = lens ? true : (!spec.bonus!.guard || spec.bonus!.guard(loc.slot));
    // +1 DR de Chance (LDB 17 l.24) : lentille = `applyRoll(bumpSL)` — `bumpSL` n'écrit jamais `success`
    // (celui-ci reste dérivé du d100, LDB 12 l.11). Repli = le `bonus.derive` du flux.
    const derive = lens
      ? () => { const cur = lens.actorTR(loc.slot); return cur ? lens.applyRoll(s, loc.slot, actor!, get, bumpSL(cur), p) : null; }
      : () => spec.bonus!.derive(s, loc.slot, actor!, p);
    opBonusSL(actor, spec.rolled(loc.slot, s), allowed, derive, get, set, loc.commit, jetARelancer(spec, s, loc.slot, actor, p), s.catalogue);
  },
  pactiser(get, set, pid) {
    const vise = viser(spec, get, set, pid); if (!vise) return;
    const { s, p, loc, actor } = vise;
    if (impose(spec, loc.slot, s)) return;
    const cat = catalogueDu(s);
    opDarkPact(actor, spec.rolled(loc.slot, s), () => reresolveOf(spec, s, loc.slot, actor!, get, p), get, set, loc.commit, cat, actor && faveurDuPacte(actor, jetDuDe(spec, s, loc.slot, actor, p)?.teste, cat));
  },
  inverser(get, set, pid) {
    const vise = viser(spec, get, set, pid); if (!vise) return;
    const { s, p, loc } = vise;
    const voie = voieDInversion(spec, s, get, p, loc.slot); if (typeof voie === 'string') return;
    const jeton: Applique = [];
    const tr = applyReverse(voie.actor, voie.q, voie.cur.roll, voie.cur.cible, jeton, voie.evaluer, voie.policy); if (!tr) return;
    if (jeton.length) get().ecrireAuJournal(jeton);
    const ev = voie.evaluerLaRangee(tr); if (!ev) return;
    const patch = auChefDeGuerre(get, loc.slot, voie.actor, () => { if (ev.issue?.success) marquerLeChefDeGuerre(get, set, voie.actor.id, voie.q); return ev.patch(); });
    if (patch) loc.commit(patch, { touch: true });
  },
});

/** L'issue forcée, choisie, décidée, et l'annulation de la fenêtre. */
export const issuesDuJet = <P extends PendingBase, Slot extends PendingBase>(spec: RollFlowSpec<P, Slot>): Pick<RollFlowHandlers, 'forcerLaReussite' | 'imposerLeResultat' | 'deciderLIssue' | 'annuler'> => ({
  forcerLaReussite(get, set, pid, auJet) {
    const vise = viser(spec, get, set, pid); if (!vise) return;
    const { s, p, loc, actor } = vise;
    const fermee = fermetureDuForcage(spec, s, get, p, loc.slot, actor);
    if (fermee) { refuserFermeture(get, set, fermee); return; }
    // Avant le jet, le geste s'encadre par `auJet`, sa fenêtre jugée avant le jet.
    if (auJet && !spec.rolled(loc.slot, s)) auJet(() => forcer(spec, get, set, pid));
    else forcer(spec, get, set, pid);
  },
  imposerLeResultat(get, set, roll, pid) {
    if (!spec.caps?.forcer) return;
    const vise = viser(spec, get, set, pid); if (!vise) return;
    const { s, p, loc, actor } = vise;
    const fermee = fermetureDuDeChoisi(spec, loc.slot, actor, p, s);
    if (fermee) { refuserFermeture(get, set, fermee); return; }
    // Provenance du dé : slot `forcee`, le point déjà dépensé ; sinon dé fixé (option de confort).
    const fixed = !reussiteAchetee(loc.slot);
    // Un seul chemin pour les deux provenances : la cible vient de l'accesseur (`read`), l'issue s'y réécrit par le
    // même accesseur (`write`), sans résolveur de flux ; le dé fixé s'évalue au naturel, le dé choisi garde la réussite
    // achetée (`maxForcedRoll`, `floorSL`, `reussiteForcee`). Un dé qui n'est pas un Test (`jetDuDe` nul) se lit sans
    // jet (`evaluateTest`). LDB 17 l.68 ; CRB 025 l.32
    const resolveChosen = (r: number) => {
      const cur = lireLeDe(spec, loc.slot, actor, p, s);
      if (!cur) return null;
      const jet = jetDuDe(spec, s, loc.slot, actor, p);
      const policy = spec.die?.policy?.(s, p);
      if (fixed) {
        const tr = jet ? sousLesPrises(spec, s, loc.slot, p, get, () => jeterLeDe(jet, r, cur.cible, cur.base, policy)) : evaluateTest(r, cur.cible, cur.base, policy);
        return ecrireLeDe(spec, s, loc.slot, actor, get, tr, p);
      }
      if (r > maxForcedRoll(cur.cible.valeur, policy)) return null;
      const floor = dieFloor(spec, loc.slot, actor, p);
      const tr = jet ? reussiteForcee(jet, r, cur.cible, { plancher: floor }, cur.base, policy) : evaluateTest(r, cur.cible, cur.base, policy);
      if (actor && jet && !('puissance' in jet.teste)) marquerLeChefDeGuerre(get, set, actor.id, jet.teste); // un dé choisi n'est pas observé
      return spec.die?.resilience ? spec.die.resilience(s, loc.slot, actor, get, tr, p) : ecrireLeDe(spec, s, loc.slot, actor, get, tr, p);
    };
    if (!opSetForcedRoll(roll, (r) => auChefDeGuerre(get, loc.slot, actor, () => resolveChosen(r)), loc.commit, fixed, lireLeDe(spec, loc.slot, actor, p, s)?.tirage?.plage) || !fixed) return;
    // Journal : la valeur RÉELLEMENT APPLIQUÉE, relue sur le slot FRAIS par le même `picker` qui dit où
    // vit le dé — jamais la valeur saisie (le résolveur peut en appliquer une autre).
    const fresh = slotVise(spec, get, pid);
    const pose = fresh ? lireLeDe(spec, fresh, actor, pendingOf(spec, get()) ?? undefined, get()) : null;
    const { des = { n: 1, sides: 100 }, chacunSous, auMJ } = pose?.tirage ?? {};
    if (pose) journaliser(get, set, [{ sorte: 'dePose', nom: actor ? nomDe(actor) : null, des, ...(chacunSous === undefined ? {} : { chacunSous }), roll: pose.roll, ...(auMJ ? { auMJ } : {}) }], 'information', { actorId: actor?.id });
  },
  deciderLIssue(get, set, issue, pid) {
    const vise = viser(spec, get, set, pid); if (!vise) return;
    const { s, p, loc, actor } = vise;
    const offre = offreDeLIssue(spec, s, get, p, loc.slot, actor, issue);
    if (typeof offre === 'string') { refuserFermeture(get, set, offre); return; }
    const { de, sl } = offre;
    const { lens } = spec;
    const cur = lens?.actorTR(loc.slot);
    // Le jet POSÉ fait foi (`lensDieTarget`) : `dieTarget` s'éteint sur un Test réussi.
    const patch = auChefDeGuerre(get, loc.slot, actor, () => forcerLeJet(spec, s, loc.slot, () => (lens
      ? lens.applyRoll(s, loc.slot, actor!, get, deciderLeTest(jetDuSlot(spec, s, actor, lens.teste(s, loc.slot, actor!, p), loc.slot, p), lensDieTarget(spec, loc.slot, actor, s) ?? cibleDuTest(0), { issue, sl }, cur?.base), p)
      : spec.resolve(s, loc.slot, actor, get, { decidee: { issue, sl } }, p))));
    if (patch && loc.commit({ ...patch, decidee: { issue, de } }, { touch: true, ...(de ? { depense: () => prendreLUsageDeSeance(actor!, de) } : {}) }) && de) journaliser(get, set, [entreeDUsage(actor!, de)], 'information', { actorId: actor!.id });
  },
  annuler(get, set) {
    const p = pendingInfluencable(spec, get, set, true);
    if (!p) return; // rien d'ouvert : no-op (pas d'undo à jouer, pas de cascade à toucher)
    const refus = annulationLevee(spec, p) ? null : spec.refusDAnnuler?.(get(), p);
    if (refus) { refuserGeste(get, set, refus); return; }
    // Le jet posé (ou imposé) engage la fenêtre (`clotures.cancel`), ou la déclaration du flux la ferme : le refus se dit.
    const fermee = fermetureDeLAnnulation(spec, get(), p);
    if (fermee) { refuserFermeture(get, set, fermee); return; }
    garanti(spec.onCancel, 'annulation', 'annulation du flux')(get, set, p);
  },
});
