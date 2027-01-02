/** Ce que la fenêtre d'un flux offre ou ferme sur un slot. */
import { bonusAuChoixDuJet } from '../../engine/lecture';
import type { JetARejeter, JeuLu, PendingBase, RollFlowSpec } from './contrat';
import type { Jeu } from '../etat';
import type { FermetureDuJet } from '../../engine/raisonsDuRefus';
import { annulationLevee, pendingOf, pidVise, slotDe, slotLu } from './slot';
import type { Get } from '../flowTypes';
import type { Combatant, ReverseQuery } from '../../engine/types';
import { type Cible, type TestResult, cibleBrute } from '../../engine/tests';
import { type VerdictDuJet } from '../../engine/paliersDeTest';
import {
  type EvaluationDeRangee,
  type IssueDuDe,
  reverseAvailable as engineReverseAvailable,
  reversePreview as engineReversePreview,
  inverseSansAvantage,
} from '../../engine/reverseToken';
import type { TestPolicy } from '../../engine/testPolicy';
import { POLITIQUES_DU_COEUR } from '../../engine/politiqueDuCoeur';
import { coeurDeLaPartie } from '../../data/schemas/catalogue/catalogue';
import { catalogueDu } from '../../engine/catalogueDu';
import {
  bonusOffert,
  contexteDuSlot,
  deReevaluable,
  echoueraDOffice,
  impose,
  isFailed,
  jetARelancer,
  jetAVenir,
  jetDUnTiers,
  jetSansSiege,
  jetDuDe,
  jetPose,
  lireLeDe,
  partsDuPorteur,
  passive,
  reresolveOf,
  verdictImpose,
} from './testDuSlot';
import { requeteDuTesteur } from '../voyageursDuTrajet';
import {
  type FermeturesDuJet,
  type RollInfluenceView,
  actorInfluenceView,
  competenceDuTest,
  fermetureDeLAvantage,
  fermetureDeLaRelance,
  fermetureDeLaResilience,
  fermetureDuBonus,
  fermetureDuLancer,
  fermetureDuPacte,
  reussiteAchetee,
} from './fermetures';
import { lanceursDeLaRelance, payeurDeLaRelance } from '../relanceImposee';
import { chanceInterdite } from '../../engine/skills';
import { chanceDisponible } from '../reserveCommune';
import { acteursEnJeu } from '../monde/combatants';
import { levierSansMalus, subitUnMalus } from '../usagesDeSeanceDuJet';
import { type SourceDUsage, changeLIssue, issuesOffertes } from '../../engine/issueDeSeance';
import { tableTotale } from '../../lib/tableTotale';
import { VERBES_DE_JET } from '../flowVerbs';
import { garanti } from '../../lib/garanti';
import { destinGarde } from '../lieutenants';
import { surFichesFigees } from '../../engine/fichesFigees';
import { canFixDie } from '../netOwnership';

/** L'annulation du pending, sauf ce que ferme sa déclaration (`annulation`), selon la clôture déclarée
 *  (`clotures.cancel`) : tant qu'aucun jet de la fenêtre n'est lancé ; avant le jet, l'action engagée
 *  (`refusDAnnuler`, refus dit au joueur) puis le jet imposé la ferment. */
export const fermetureDeLAnnulation = <P extends PendingBase, Slot extends PendingBase>(spec: RollFlowSpec<P, Slot>, s: Jeu, p: P): FermetureDuJet | null => {
  const propre = spec.annulation?.(p, s);
  if (propre) return propre;
  if (annulationLevee(spec, p)) return null;
  const toujours = spec.clotures?.annuler === 'toujours';
  if (!toujours && (spec.multi ? spec.multi.slots(p, s).some((slot) => spec.rolled(slot, s)) : spec.rolled(p as unknown as Slot, s))) return 'jetLance';
  if (spec.refusDAnnuler?.(s, p)) return 'actionEngagee';
  if (toujours) return null;
  return !spec.multi && spec.jetImpose?.(p as unknown as Slot) ? 'jetImpose' : null;
};
/** La voie d'INVERSION du slot (LDB 23 l.207/216 ; LDB 10) : l'acteur, le dé courant, le Test visé et l'ÉVALUATION
 *  de la rangée, ou ce qui la ferme. La MÊME pour le verbe, sa disponibilité, son aperçu et `fermetures`. Offerte selon
 *  l'`inversion` de la politique du cœur (LDB 12 l.42 ; CRB 024 l.50-54), ou par le jeton de l'acteur (`inverseSansAvantage`). */
export const voieDInversion = <P extends PendingBase, Slot extends PendingBase>(spec: RollFlowSpec<P, Slot>, s: JeuLu, get: Get<Jeu>, p: P, slot: Slot):
  { actor: Combatant; cur: { roll: number; cible: Cible }; q: ReverseQuery; evaluer: EvaluationDeRangee; evaluerLaRangee: (tr: TestResult) => { patch: () => Partial<Slot>; issue: IssueDuDe } | null; policy: TestPolicy | undefined } | FermetureDuJet => {
  const rev = spec.reverse;
  const acteur = rev && spec.actor(s, slot, p);
  if (!rev || (POLITIQUES_DU_COEUR[coeurDeLaPartie(catalogueDu(s))].inversion !== 'verbe' && !(acteur && inverseSansAvantage(acteur)))) return 'nonOffert';
  if (impose(spec, slot, s)) return 'jetImpose';
  if (passive(spec, slot, s, get, p)) return 'rangeeTemoin';
  if (!spec.rolled(slot, s)) return 'jetNonLance';
  const actor = acteur; if (!actor) return 'sansActeur';
  const pose = rev.current(slot, p, s);
  const teste = pose && rev.skillOf(s, slot, actor, get, p);
  const q = teste && { ...teste, ...requeteDuTesteur(s, actor.id, teste.contexte) };
  if (!pose || !q) return 'sansVoieDInversion';
  const cur = { roll: pose.roll, cible: cibleBrute(pose) };
  const evaluerLaRangee = (tr: TestResult) => rev.evaluate(s, slot, actor, get, { ...tr, ...(pose.drDeSequelle ? { drDeSequelle: pose.drDeSequelle } : {}) }, p);
  const evaluer: EvaluationDeRangee = (tr) => evaluerLaRangee(tr)?.issue ?? null;
  const policy = spec.die?.policy?.(s, p);
  // L'aperçu nul (rangée sans évaluation : cible ou porteur absent) ferme la voie : le jeton ne se dépense jamais pour rien.
  const voieOuverte = engineReverseAvailable(actor, q, cur.roll, cur.cible, evaluer, policy, catalogueDu(s)) && !!engineReversePreview(actor, q, cur.roll, cur.cible, evaluer, policy, catalogueDu(s));
  return voieOuverte ? { actor, cur, q, evaluer, evaluerLaRangee, policy } : 'sansVoieDInversion';
};
/** Le dé CHOISI (Résilience, slot `forcee`) ou FIXÉ (option « Dés fixés ») : un accesseur qui lit le dé du slot et
 *  sait réécrire son issue. Fenêtre de `opSetForcedRoll` ; l'option, elle, se juge au siège (`canFixDie`). */
export const fermetureDuDeChoisi = <P extends PendingBase, Slot extends PendingBase>(spec: RollFlowSpec<P, Slot>, slot: Slot, actor: Combatant | undefined, p: P, s: Jeu): FermetureDuJet | null => {
  if (!spec.caps?.forcer) return 'nonOffert';
  if (verdictImpose(spec, slot, s)) return 'jetImpose';
  if (slot.forcee && !actor) return 'sansActeur';
  if (!deReevaluable(spec)) return 'deNonFixable';
  return lireLeDe(spec, slot, actor, p, s) ? null : 'jetNonLance';
};
/** Fenêtre UNIQUE de `forcerLaReussite`, lue par l'op et par `fermetures`. Avant le jet, le geste force sans dé quand
 *  le flux le sait, sinon il lance puis force. LDB 17 l.68 ; CRB 025 l.32 */
export const fermetureDuForcage = <P extends PendingBase, Slot extends PendingBase>(spec: RollFlowSpec<P, Slot>, s: JeuLu, get: Get<Jeu>, p: P, slot: Slot, actor: Combatant | undefined): FermetureDuJet | null => {
  if (!spec.caps?.forcer) return 'nonOffert';
  if (verdictImpose(spec, slot, s)) return 'jetImpose';
  if (passive(spec, slot, s, get, p)) return 'rangeeTemoin';
  if (!actor) return 'sansActeur';
  if (!spec.rolled(slot, s) && echoueraDOffice(spec, s, slot, actor, p)) return 'jetImpose';
  const vue = actorInfluenceView(actor, undefined, undefined, catalogueDu(s));
  const ferme = fermetureDeLaResilience(vue, { rolled: spec.rolled(slot, s), failed: isFailed(spec, slot, s), rerolled: slot.rerolled, lost: !!spec.perdu?.(slot, s) });
  return ferme ?? (vue.reserveDuForcage === 'fate' && vue.resilience <= destinGarde(s, actor.id) ? 'destinGarde' : null);
};
/** Fenêtre UNIQUE de `imposerLaRelance`, lue par le verbe et par `fermetures` : ce qui la ferme, ou son payeur et le jet qu'elle
 *  rejette. LDB 48 l.195 ; LDB 12 l.40 */
export const relanceDuTiers = <P extends PendingBase, Slot extends PendingBase>(spec: RollFlowSpec<P, Slot>, s: JeuLu, get: Get, p: P, slot: Slot): FermetureDuJet | { payeur: Combatant; enFace: boolean; jet: JetARejeter<P, Slot> } => {
  const cat = catalogueDu(s);
  const face = spec.jetEnFace?.(s, slot, p, get) ?? null;
  const actor = spec.actor(s, slot, p);
  const enFace = !!face && lanceursDeLaRelance(s, face.porteur).length > 0;
  const vise = enFace ? face.porteur : actor?.id;
  const lanceurs = lanceursDeLaRelance(s, vise);
  if (slot.relanceImposee) return 'dejaRelance';
  if (!lanceurs.length || !actor && !enFace) return 'nonOffert';
  if (!enFace && !jetDuDe(spec, s, slot, actor, p)) return 'nonOffert';
  if (enFace ? face.fermeture : !spec.rolled(slot, s)) return enFace ? face.fermeture! : 'jetNonLance';
  if (!enFace && slot.rerolled) return 'dejaRelance';
  if (!enFace && slot.forcee) return 'jetImpose';
  const payeur = payeurDeLaRelance(s, vise);
  if (!payeur) return lanceurs.some((c) => chanceInterdite(c, undefined, cat)) ? 'chanceInterdite' : 'sansChance';
  return { payeur, enFace, jet: enFace ? face : { rejeter: () => reresolveOf(spec, s, slot, actor!, get, p) } };
};
/** Fenêtre UNIQUE de `gagnerUnAvantage`, lue par le verbe et par `fermetures`. CRB 025 l.9 */
export const fermetureDeLAchat = <P extends PendingBase, Slot extends PendingBase>(spec: RollFlowSpec<P, Slot>, s: JeuLu, p: P, slot: Slot, actor: Combatant | undefined): FermetureDuJet | null => {
  if (spec.jetImpose?.(slot)) return 'jetImpose';
  if (!actor) return 'sansActeur';
  const vue = actorInfluenceView(actor, { fortune: chanceDisponible(actor, acteursEnJeu(s)) }, jetARelancer(spec, s, slot, actor, p), catalogueDu(s));
  return fermetureDeLAvantage(vue, { rolled: spec.rolled(slot, s), failed: false, avantageAchete: !!slot.avantageAchete });
};
/** Fenêtre UNIQUE de `jouerSansMalus`, lue par le verbe et par `fermetures`. CRB 021 l.652 */
export const fermetureDuSansMalus = <P extends PendingBase, Slot extends PendingBase>(spec: RollFlowSpec<P, Slot>, s: JeuLu, get: Get, p: P, slot: Slot, actor: Combatant | undefined): FermetureDuJet | null => {
  if (!actor) return 'sansActeur';
  const levier = levierSansMalus(actor, catalogueDu(s));
  if (!levier) return 'nonOffert';
  if (spec.jetImpose?.(slot)) return 'jetImpose';
  if (spec.rolled(slot, s)) return 'jetLance';
  if (slot.sansMalus) return 'dejaPris';
  if (levier.pris) return 'usageDeSeancePris';
  const jet = jetAVenir(spec, s, slot, actor, p, get);
  return jet && subitUnMalus(s, actor, jet, null) ? null : 'sansMalusALever';
};
/** Fenêtre UNIQUE de `jouerLeModificateur`, lue par le verbe et par `fermetures`. PDTC 27 l.363 */
export const fermetureDuModificateur = <P extends PendingBase, Slot extends PendingBase>(spec: RollFlowSpec<P, Slot>, s: JeuLu, p: P, slot: Slot, actor: Combatant | undefined): FermetureDuJet | null => {
  if (!actor) return 'sansActeur';
  if (slot.modificateurJoue) return 'dejaPris';
  const jet = jetDuDe(spec, s, slot, actor, p);
  if (!jet || !bonusAuChoixDuJet(actor, jet, !!s.battle, catalogueDu(s))) return 'nonOffert';
  if (spec.jetImpose?.(slot)) return 'jetImpose';
  return spec.rolled(slot, s) ? 'jetLance' : null;
};
/** La décision de `issue` offerte sur le slot, la première de ses sources qui soit ouverte, au DR qu'elle pose ; ou ce qui la
 *  ferme. Lue par le verbe et par `fermetures`. LDB 10 l.1012-1016 ; CRB 021 l.514 ; HEPG 17 l.21 */
export const offreDeLIssue = <P extends PendingBase, Slot extends PendingBase>(spec: RollFlowSpec<P, Slot>, s: JeuLu, get: Get<Jeu>, p: P, slot: Slot, actor: Combatant | undefined, issue: VerdictDuJet): { de: SourceDUsage | null; sl: number } | FermetureDuJet => {
  if (!spec.caps?.deciderLIssue) return 'nonOffert';
  if (slot.decidee) return 'jetImpose';
  if (passive(spec, slot, s, get, p) || jetDUnTiers(spec, s, slot, p)) return 'rangeeTemoin';
  if (!actor) return 'sansActeur';
  const rolled = spec.rolled(slot, s);
  const { extendedDrTarget = 0, extendedDrDone = 0, requireSL = 0 } = slot as Slot & { extendedDrTarget?: number; extendedDrDone?: number; requireSL?: number };
  let fermee: FermetureDuJet = 'sansIssueOfferte';
  const { attaque, ...contexte } = contexteDuSlot(spec, s, actor, slot, p);
  for (const { issue: offerte, de, avantLeJet, dr = Math.max(0, extendedDrTarget - extendedDrDone, requireSL) } of issuesOffertes(actor, { ...contexte, attaque: attaque?.mode, skill: competenceDuTest(jetDuDe(spec, s, slot, actor, p)?.teste) }, catalogueDu(s))) {
    if (offerte !== issue) continue;
    const sl = issue === 'reussite' ? dr : 0;
    if (!rolled || (!avantLeJet && changeLIssue({ issue, sl: sl + (issue === 'reussite' ? partsDuPorteur(spec, s, slot, actor, p) : 0) }, spec.outcome(slot, s)))) return { de, sl };
    fermee = avantLeJet ? 'jetLance' : issue === 'reussite' ? 'jetReussi' : 'jetRate';
  }
  return fermee;
};
export const fermetureDeLOffre = <P extends PendingBase, Slot extends PendingBase>(...a: Parameters<typeof offreDeLIssue<P, Slot>>): FermetureDuJet | null => { const o = offreDeLIssue(...a); return typeof o === 'string' ? o : null; };
/** Ce qui ferme toute décision sur le slot (`null` : une issue au moins s'offre) : la raison d'une issue que son porteur
 *  tient, avant celle d'une issue qu'il n'a pas. */
const fermetureDesIssues = <P extends PendingBase, Slot extends PendingBase>(spec: RollFlowSpec<P, Slot>, s: JeuLu, get: Get<Jeu>, p: P, slot: Slot, actor: Combatant | undefined): FermetureDuJet | null => {
  const reussite = fermetureDeLOffre(spec, s, get, p, slot, actor, 'reussite');
  const echec = reussite && fermetureDeLOffre(spec, s, get, p, slot, actor, 'echec');
  return echec === 'sansIssueOfferte' ? reussite : echec;
};
/** Ce qui ferme chaque verbe (`RollFlowHandlers.fermetures`). */
export const fermeturesDuSlot = <P extends PendingBase, Slot extends PendingBase>(spec: RollFlowSpec<P, Slot>, get: Get<JeuLu>, pid?: string): FermeturesDuJet => {
  const s = get(); const p = pendingOf(spec, s);
  const cat = catalogueDu(s);
  const partout = (f: FermetureDuJet): FermeturesDuJet => tableTotale(VERBES_DE_JET, () => f);
  if (!p) return partout('sansJet');
  if (spec.sansJet?.(p, s)) return { ...partout('nonOffert'), annuler: fermetureDeLAnnulation(spec, s, p), valider: spec.cloture?.(p, s) ?? null };
  const fenetre = !!spec.multi && pid == null;
  const valider = spec.clotures?.valider === 'toujours' || jetPose(spec, p, s) ? spec.cloture?.(p, s) ?? null : 'jetNonLance';
  const vise = pidVise(spec, p, pid);
  const slot = slotLu(spec, get, p, vise);
  const sansJet = vise == null ? null : spec.multi?.fermetureSansJet?.(p, vise) ?? null;
  const lancerLaFenetre = !fenetre ? null : spec.multi!.sansRangee ? spec.multi!.sansRangee.fermeture(p, s) : jetPose(spec, p, s) ? 'jetLance' : null;
  if (!slot) {
    const tiers = sansJet && vise != null ? relanceDuTiers(spec, s, get as Get, p, garanti(slotDe(spec, p, s, vise) ?? undefined, vise, 'rangée sans jet')) : null;
    return fenetre || sansJet ? { ...partout(sansJet ?? 'sansJet'), ...(tiers ? { imposerLaRelance: typeof tiers === 'string' ? tiers : null } : {}), ...(fenetre ? { lancer: lancerLaFenetre } : {}), annuler: fermetureDeLAnnulation(spec, s, p), valider } : partout('sansJet');
  }
  const actor = spec.actor(s, slot, p);
  return surFichesFigees(actor ? [actor] : [], () => {
    const rolled = spec.rolled(slot, s);
    const faits: RollInfluenceView = { rolled, failed: isFailed(spec, slot, s), rerolled: slot.rerolled, relanceTenue: slot.relanceTenue, forcee: slot.forcee };
    const vue = actorInfluenceView(actor, actor ? { fortune: chanceDisponible(actor, acteursEnJeu(s)) } : undefined, jetARelancer(spec, s, slot, actor, p), cat);
    const tiers = relanceDuTiers(spec, s, get as Get, p, slot);
    const duTiers = jetDUnTiers(spec, s, slot, p);
    const sansSiege = jetSansSiege(spec, s, slot, p);
    const parActeur = (f: (a: Combatant) => FermetureDuJet | null): FermetureDuJet | null => (sansSiege ? 'rangeeTemoin' : actor ? f(actor) : 'sansActeur');
    const voie = voieDInversion(spec, s, get, p, slot);
    // Le jet figé ferme ce qui le change, et son annulation, quand le flux les offre (`jetFige`).
    const fige = (f: FermetureDuJet | null): FermetureDuJet | null => (f !== 'nonOffert' && spec.jetFige?.(p) ? 'jetFige' : f);
    const duPorteur = (f: FermetureDuJet | null): FermetureDuJet | null => (duTiers && f !== 'nonOffert' ? 'rangeeTemoin' : fige(f));
    return {
      lancer: fenetre ? lancerLaFenetre : fermetureDuLancer(rolled),
      gagnerUnAvantage: duPorteur(fermetureDeLAchat(spec, s, p, slot, actor)),
      jouerSansMalus: duPorteur(fermetureDuSansMalus(spec, s, get as Get, p, slot, actor)),
      jouerLeModificateur: duPorteur(fermetureDuModificateur(spec, s, p, slot, actor)),
      relancer: fige(impose(spec, slot, s) ? 'jetImpose' : parActeur(() => fermetureDeLaRelance(vue, faits))),
      imposerLaRelance: fige(typeof tiers === 'string' ? tiers : null),
      ajouterUnDR: fige(verdictImpose(spec, slot, s) ? 'jetImpose' : parActeur(() => fermetureDuBonus(vue, faits) ?? (bonusOffert(spec, slot) ? null : 'nonOffert'))),
      pactiser: fige(impose(spec, slot, s) ? 'jetImpose' : parActeur(() => fermetureDuPacte(vue, faits))),
      forcerLaReussite: duPorteur(fermetureDuForcage(spec, s, get, p, slot, actor)),
      // Le dé FIXÉ se juge au siège qui le pose (`canFixDie`) ; l'op ne le rejuge pas (`VerbesDeJet.jetImposerLeResultat`).
      imposerLeResultat: duPorteur(fermetureDuDeChoisi(spec, slot, actor, p, s) ?? (!reussiteAchetee(slot) && !spec.die?.auChoix?.(s, p) && !canFixDie(s, actor?.id) ? 'desFixesInactifs' : null)),
      deciderLIssue: fige(fermetureDesIssues(spec, s, get, p, slot, actor)),
      annuler: annulationLevee(spec, p) ? fermetureDeLAnnulation(spec, s, p) : fige(fermetureDeLAnnulation(spec, s, p)),
      inverser: duPorteur(typeof voie === 'string' ? voie : null),
      valider: fenetre || !spec.multi ? valider : spec.clotures?.valider === 'toujours' || rolled ? null : 'jetNonLance',
    };
  });
};
