/**
 * LE JET D'INCANTATION, celui que joue une étape d'incantation (`meta.incantation`, `etapeDIncantation.ts`) : son cycle
 * (`fluxDIncantation`), que le flux `cascade` sert tant qu'elle est courante, sa re-dérivation à chaque influence, et la fin de l'étape.
 */
import { garanti } from '../../lib/garanti';
import type { CastResult } from '../../engine/magic';
import {
  castAfterCrit,
  castTestDRModsInconditionnels,
  castTestTarget,
  cibleDuLancement,
  incantationCritique,
  rederiveCastSL,
  withCastTestDRMods,
  lignesDuTestDeMagie,
} from '../../engine/testDeMagie';
import { castInfo, castInfoIsPrayer, castingCharKey, estUneRune, testDuLancement } from '../../engine/canauxDeMagie';
import { castingNumberOf, malepierreDR, malepierreReserveOf, reserveAuDr } from '../../engine/magic';
import type { CatalogueDeLaPartie } from '../machinerieDuNoyau';
import type { Combatant, LigneDeDR } from '../../engine/types';
import type { EntreeDuJournal } from '../../engine/journal';
import type { Get, Set } from '../flowTypes';
import type { IncantationEnCours } from '../pendings/incantation';
import type { Jeu } from '../etat';
import type { RollFlowHandlers } from '../fluxDeJet/contrat';
import { makeRollFlow } from '../rollFlowFactory';
import { TestOutcome } from '../../engine/testOutcome';
import type { TestResult } from '../../engine/tests';
import { bestForcedRoll, bumpSL, cibleDe, cibleMesuree, clampTarget, evaluateTest, forcedTR, ligneQuiDoitSesDes, verdictNaturel } from '../../engine/tests';
import { actorIn, porteurParId } from '../monde/combatants';
import { aiDriven } from '../netOwnership';
import { avecLIncantation, incantationCourante, incantationDeLEtape, incantationEnCours, reglerLIncantation } from '../etapeDIncantation';
import { blessuresContreDREnAttente } from '../reglagesDIncantation';
import { catalogueDu } from '../../engine/catalogueDu';
import { crochetsDeBlessure } from './perteHorsCoup';
import { effectiveSpellOf, overcastReset } from './surincantation';
import { getTestPolicy } from '../../engine/testPolicy';
import { jetNaturelDIncantation, jeterLIncantation, lancerLIncantation, surincantationDuMoteur } from './incantation';
import { jeterAuDe } from '../rollSeam';
import { revealPurpose } from '../effets/journal';
import { journaliser } from '../combatLog';
import { malusDeLaLigne } from '../ligneDeJet';
import { paresseux } from '../../lib/paresseux';
import { passerLEtapeCourante } from '../piloteDeCascade';
import { payerLUsage } from '../consumableFlow';
import { poseDeLaZone } from '../targetingHolder';
import { previewCast } from './apercu';
import { renoncerALIncantation } from './lancement';
import { touchActors } from '../combatOrParty';
import type { NomDeDonnee } from '../../i18n/playerText';
import { nomEnVue } from '../visionDuGroupe';
import { dataLabel } from '../../data/schemas/dataLabel';
import { nomOuAbsence } from '../../engine/nom';
import { pushDie } from '../etapesSansTest';

/** Le nom en vue du porteur `id`, ou son absence nommée quand il n'est plus au combat. */
const nomDuPorteurOuAbsence = (s: Jeu, id: string): NomDeDonnee => (actorIn(s, id) ? garanti(nomEnVue(s, id), id, 'acteur du jet') : nomOuAbsence(undefined, 'combattant', id));

/** Le Sort est parti sans rien à jeter : ni Test, ni Localisation d'un Projectile. ADE II 21 l.457, l.463 */
const sortSansJet = (p: IncantationEnCours): boolean => !!p.result?.sansTest && !p.missile && (!p.garanti || !!p.occupant);

/** Le Sort que lance le jet de `p`, avant toute Surincantation : un jet refait la remet à zéro (`overcastReset`). */
const sortDuJet = (s: Jeu & Partial<CatalogueDeLaPartie>, p: IncantationEnCours) => effectiveSpellOf({ ...p, ...overcastReset() }, porteurParId(s, p.casterId), catalogueDu(s));

/** Patch d'un jet d'incantation qui remplace `result` : le budget de Surincantation a changé, l'allocation
 *  retombe (`overcastReset`) et le moteur la refait pour le lanceur qu'il conduit (`surincantationDuMoteur`). */
function castRelance(s: Jeu & Partial<CatalogueDeLaPartie>, p: IncantationEnCours, result: CastResult): Partial<IncantationEnCours> {
  const caster = porteurParId(s, p.casterId);
  const spell = sortDuJet(s, p);
  const plan = caster && spell ? surincantationDuMoteur(s, p, caster, spell, result, p.critChoice) : {};
  return { result, ...overcastReset(), ...plan };
}

/** Le jet `jet` posé à la place de celui de l'incantation, à re-dériver (`rederiveCastSL`) : sa cible mesurée et son DR,
 *  aucun de ceux du jet qu'il remplace, dont il reprend `repris`. CRB 024 l.58-63 */
const lancerRepose = (jet: TestResult, repris: Pick<CastResult, 'base' | 'malepierreConsumed' | 'drDeLaCible'>): CastResult =>
  ({ cast: false, isCritical: false, isFumble: false, roll: jet.roll, ...cibleMesuree(jet), sl: jet.sl, ...repris });

/** Le jet d'incantation `p` de `actor` avec `n` DR de plus ; `null` sans cible, sort ou jet, ou quand un refus d'incanter n'a
 *  pas de Test auquel ajouter le DR. LDB 17 l.24, l.24 ; ADE II 21 l.450 */
export function incantationAvecDR(s: Jeu & Partial<CatalogueDeLaPartie>, p: IncantationEnCours, actor: Combatant, n: number): Partial<IncantationEnCours> | null {
  const cat = catalogueDu(s);
  const target = actorIn(s, p.targetId);
  const spell = sortDuJet(s, p);
  const courant = p.result;
  if (!target || !spell || !courant || courant.target <= 0) return null;
  const { sea, env, missile } = jetNaturelDIncantation(s, p, actor, target, spell, cat);
  const result = rederiveCastSL(actor, target, spell, courant, missile, n, sea, env, cat, p.rituel?.niMods);
  return castRelance(s, p, courant.slPropre == null ? result : { ...result, slPropre: courant.slPropre + n });
}

/** La ligne du lieu dont le d100 de l'incantation `p` de `lanceur` fait lancer les dés et qui les attend toujours. EDO 21 l.25 */
function ligneDuLieuQuiDoitSesDes(s: Jeu & Partial<CatalogueDeLaPartie>, p: IncantationEnCours, lanceur: Combatant): LigneDeDR | undefined {
  const cat = catalogueDu(s);
  const cible = actorIn(s, p.targetId);
  const spell = sortDuJet(s, p);
  if (!cible || !spell || !p.result || p.result.target <= 0) return undefined;
  const { sea, env } = jetNaturelDIncantation(s, p, lanceur, cible, spell, cat);
  const lignes = lignesDuTestDeMagie(lanceur, 'incantation', 'toujours', { spell, sea, env }, cat);
  return lignes[ligneQuiDoitSesDes(lignes, p.result.roll)];
}

/** Ce qui pousse à la porte les dés que doit une ligne du lieu au jet de l'incantation `p` de `lanceur`, son jet encore
 *  ouvert ; `undefined` : aucun. EDO 21 l.25 */
export function desDuTestDus(set: Set, s: Jeu & Partial<CatalogueDeLaPartie>, p: IncantationEnCours, lanceur: Combatant): (() => void) | undefined {
  const ligne = p.garanti || p.counterspellRouted ? undefined : ligneDuLieuQuiDoitSesDes(s, p, lanceur);
  return ligne?.auDe && (() => pushDie(set, {
    id: `desDuTest-${lanceur.id}`, kind: 'desDuTest', actorId: lanceur.id, icon: 'magie/puissance', spec: garanti(ligne.auDe, lanceur.id, 'dés de la ligne').dr, label: dataLabel(ligne.label),
  }, revealPurpose('sequence', false)));
}

/** Les dés d'une ligne du lieu sont tombés sur `dr` : l'incantation en attente les retient, son jet relu. EDO 21 l.25 */
export function poserLesDesDuTest(get: Get, set: Set, dr: number): void {
  const pc = garanti(incantationEnCours(get()), 'incantation', 'dés du Test');
  const lanceur = garanti(actorIn(get(), pc.casterId), pc.casterId, 'dés du Test');
  const ligne = garanti(ligneDuLieuQuiDoitSesDes(get(), pc, lanceur), pc.spellId, 'ligne du lieu');
  reglerLIncantation(set, { ...incantationAvecDR(get(), pc, lanceur, dr - ligne.dr), desDuTest: { roll: garanti(pc.result, pc.spellId, 'jet').roll, dr } });
}

/** Le lanceur de l'incantation en attente perd `n` Blessures contre `n` DR (`blessuresContreDREnAttente`), et l'objet qui l'offre
 *  se décharge. ADE II 21 l.450 */
export function perdreDesBlessuresContreDR(get: Get, set: Set, n: number): void {
  const pc = garanti(incantationEnCours(get()), 'incantation', 'Blessures contre DR');
  const lanceur = garanti(actorIn(get(), pc.casterId), pc.casterId, 'Blessures contre DR');
  const { objet, pouvoir } = garanti(blessuresContreDREnAttente(get()), pc.spellId, 'Blessures contre DR');
  const lignes: EntreeDuJournal[] = pouvoir ? payerLUsage(get, set, lanceur, objet).suites : [];
  const suite = incantationAvecDR(get(), pc, lanceur, n);
  crochetsDeBlessure(get, set).onPerteHorsCoup(lanceur, { blessures: n, lieu: 'corps', auteur: lanceur.id, mitigation: 'sans', ...(pouvoir ? { source: { entite: pouvoir.src } } : {}) }, lignes);
  set(touchActors(get()));
  reglerLIncantation(set, suite ?? {});
  journaliser(get, set, lignes, 'etat', { actorId: lanceur.id });
}

/** Le lanceur conduit par le moteur perd le moins de Blessures qui font passer son Sort échoué, s'il lui en reste une.
 *  ADE II 21 l.450 */
function blessuresDuMoteurContreDR(get: Get, set: Set): void {
  const pc = incantationEnCours(get());
  const lanceur = pc && actorIn(get(), pc.casterId);
  if (!pc?.result || !lanceur || !aiDriven(get(), lanceur) || castAfterCrit(pc.result, pc.critChoice)) return;
  const max = Math.min(blessuresContreDREnAttente(get())?.max ?? 0, lanceur.wounds.current - 1);
  for (let n = 1; n <= max; n++) if (incantationAvecDR(get(), pc, lanceur, n)?.result?.cast) return perdreDesBlessuresContreDR(get, set, n);
}

/** Le jet d'incantation `p` de `actor` réécrit au Test naturel `tr` (dé choisi, fixé ou inversé), ses modificateurs propres
 *  et la Malepierre recomptés, au plancher du NI pour la Résilience ; `null` sans cible, sort ou jet. LDB 17 l.68, l.75 ;
 *  LDB 46 l.176 */
export function jetDIncantationReecrit(s: Jeu & Partial<CatalogueDeLaPartie>, p: IncantationEnCours, actor: Combatant, tr: TestResult, resilience = false): Partial<IncantationEnCours> | null {
  const cat = catalogueDu(s);
  const t = actorIn(s, p.targetId); const spell = sortDuJet(s, p);
  if (!t || !spell || !p.result) return null;
  const { sea, env, missile } = jetNaturelDIncantation(s, p, actor, t, spell, cat);
  const adj = withCastTestDRMods(actor, 'incantation', tr, { spell, sea, env }, cat);
  const malepierreConsumed = adj.success && !estUneRune(spell) ? malepierreDR(Math.max(0, adj.sl), malepierreReserveOf(actor, cat)) : 0;
  const jet = malepierreConsumed ? bumpSL(adj, malepierreConsumed, getTestPolicy(cat), cat) : adj;
  const plancher = resilience && castInfo(spell).requireNI ? Math.max(0, garanti(castingNumberOf(spell, env, p.rituel?.niMods, actor, cat), spell.id, 'NI du Sort incanté') - reserveAuDr(actor, spell, cat) - jet.sl) : 0;
  return castRelance(s, p, rederiveCastSL(actor, t, spell, lancerRepose(jet, { base: p.result.base, malepierreConsumed, drDeLaCible: p.result.drDeLaCible }), missile, plancher, sea, env, cat, p.rituel?.niMods));
}

const FLUX = paresseux({
  incantation: () => makeRollFlow<IncantationEnCours>({
    attente: { lire: incantationDeLEtape, ranger: avecLIncantation },
    malus: (s, p, actor) => {
      const cat = catalogueDu(s);
      const target = actorIn(s, p.targetId); const spell = effectiveSpellOf(p, actor, cat);
      if (!actor || !target || !spell) return undefined;
      const { mods } = previewCast(s, p, actor, target, spell, null, cat);
      const { sea, env } = jetNaturelDIncantation(s, p, actor, target, spell, cat);
      return { ...malusDeLaLigne({ mods }, cat), dr: 0, apresLeDe: Math.min(0, castTestDRModsInconditionnels(actor, 'incantation', { spell, sea, env }, cat)) };
    },
    onRoll: (get, set) => {
      lancerLIncantation(get, set, jeterAuDe(get().catalogue));
      blessuresDuMoteurContreDR(get, set);
    },
    onCancel: renoncerALIncantation,
    // LDB 47 l.15, l.28
    clotures: { annuler: poseDeLaZone },
    colereAuCorps: true,
    // LDB 46 l.24 (#1031) ; ADE II 21 l.179
    refusDAnnuler: (s, p) => (p.rituel ? { motif: 'rituelEntame', qui: nomDuPorteurOuAbsence(s, p.casterId) } // VDM 12 l.33
      : p.vents || (p.result && (!sortSansJet(p) || p.counterspellRouted)) ? { motif: 'castCancelLocked', qui: nomDuPorteurOuAbsence(s, p.casterId) } : null),
    rolled: (p) => !!p.result && !sortSansJet(p),
    sansJet: sortSansJet,
    // Sort non lancé malgré un jet propre réussi (DR sous le NI) : la Résilience s'y ouvre. LDB 17 l.68, l.75
    perdu: (p) => !!p.result && !p.result.cast,
    // L'Incantation Critique d'un Sort attend son `critChoice`, LDB 46 l.28-32
    cloture: (p, s) => {
      const spell = sortDuJet(s, p);
      return p.result && !p.critChoice && spell && incantationCritique(p.result, spell, catalogueDu(s)) ? 'choixCritiqueDu' : null;
    },
    // Le Contre-sort joué fige le jet du lanceur : son influence précède l'opposition. LDB 46 l.159 ; fiche
    // `user-doctrine-declaration-avant-jets` ; décision #6586 du 2026-12-10
    jetFige: (p) => !!p.counterspellRouted,
    actor: (s, p) => porteurParId(s, p.casterId),
    // Résolveur UNIQUE (`caps.forced`) : jet normal (Relance Chance/Pacte) OU Résilience
    // (LDB 17 l.68) selon `forced` — plus de dérives `force`/`forceRoll` séparées. La localisation d'un
    // Projectile suit le dé inversé (LDB 46 l.159) : choisir le dé le re-dérive (socle + accesseur).
    // Picker : 11 → Incantation Critique seulement pour un sort (les Prières n'ont pas de Critique).
    caps: {
      forcer: true,
    },
    // ACCESSEUR DE DÉ : le d100 d'incantation ; `critable` faux pour une Prière (aucun Critique).
    die: {
      read: (p, _actor, _parent, s) => {
        const spell = s && sortDuJet(s, p);
        if (!spell || !p.result || p.result.target <= 0) return null;
        return { roll: p.result.roll, cible: cibleDe(cibleDuLancement(p.result)), critable: !castInfoIsPrayer(spell) };
      },
      write: (s, p, actor, _g, tr) => (actor ? jetDIncantationReecrit(s, p, actor, tr) : null),
      // Voie RÉSILIENCE : le point acheté fait PARTIR le sort (DR ≥ NI, LDB 17 l.75).
      resilience: (s, p, actor, _g, tr) => (actor ? jetDIncantationReecrit(s, p, actor, tr, true) : null),
      // LDB 40 l.13 ; LDB 46 l.22-24 ; ADE II 21 l.463
      teste: (s, p, actor) => {
        const spell = sortDuJet(s, p);
        const info = spell && castInfo(spell);
        return info && !info.sansTest ? { skill: info.skill, ...(actor ? { characteristic: castingCharKey(actor, info, catalogueDu(s)) } : {}) } : undefined;
      },
      composeSonDR: true,
      contexte: (s, p, actor) => { const spell = sortDuJet(s, p); return actor && spell ? testDuLancement(actor, spell, catalogueDu(s)) : {}; },
      jetRelance: 'incantation',
    },
    resolve: (s, p, actor, _get, forced) => {
      const target = actorIn(s, p.targetId);
      const spell = sortDuJet(s, p); // NI ×2 si lecture au grimoire (LDB 47 l.21)
      if (!actor || !target || !spell) return null;
      // La relance se rejette au contexte du jet naturel ; le dé choisi s'évalue contre sa cible, jet posé ou non.
      if (forced) {
        const { difficulty, extraMod, sources, sea, env, missile } = jetNaturelDIncantation(s, p, actor, target, spell, catalogueDu(s));
        // — Résilience « Je ne faillirai pas ! » (LDB 17 l.68) —
        const ni = castInfo(spell).requireNI ? garanti(castingNumberOf(spell, env, p.rituel?.niMods, actor, catalogueDu(s)), spell.id, 'NI du Sort incanté') - reserveAuDr(actor, spell, catalogueDu(s)) : 0;
        const cible = p.result ? (p.result.target > 0 ? cibleDe(cibleDuLancement(p.result)) : null) : castTestTarget(actor, spell, difficulty, extraMod, catalogueDu(s), sources);
        if (!cible) return null; // Compétence d'incantation non maîtrisée : rien à forcer
        const tgt = clampTarget(cible, undefined, catalogueDu(s)).target;
        // Dé PAR DÉFAUT = LE MEILLEUR (LDB 17 l.68 « vous choisissez le résultat »), jamais le dé raté
        // courant — plancher conservé : le sort PART (DR ≥ NI).
        const cDie = bestForcedRoll(tgt, undefined, catalogueDu(s));
        const dr = withCastTestDRMods(actor, 'incantation', evaluateTest(cDie, cible, undefined, undefined, catalogueDu(s)), { spell, sea, env }, catalogueDu(s)).sl;
        // Le jet posé (s'il existe) reste la base du re-dérivé — malepierre déjà consommée comprise. Sans jet posé, la
        // Malepierre se compte sur le DR du dé choisi, comme au jet. LDB 46 l.176
        const choisi = forcedTR({ porteur: actor.id, ...testDuLancement(actor, spell, catalogueDu(s)) }, cDie, cible, { impose: dr }, undefined, undefined, catalogueDu(s));
        const malepierreConsumed = p.result || estUneRune(spell) ? undefined : malepierreDR(Math.max(0, choisi.sl), malepierreReserveOf(actor, catalogueDu(s)));
        const force = malepierreConsumed ? bumpSL(choisi, malepierreConsumed, undefined, catalogueDu(s)) : choisi;
        // `Math.max(0, …)` : le DR du MEILLEUR dé suffit — un +1 fantôme au-dessus du maximum
        // nourrirait la Surincantation (LDB 47) sans rien dans la source pour le justifier.
        return castRelance(s, p, rederiveCastSL(actor, target, spell, lancerRepose(force, p.result ? { base: p.result.base, malepierreConsumed: p.result.malepierreConsumed, drDeLaCible: p.result.drDeLaCible } : { malepierreConsumed, drDeLaCible: cible.dr }), missile, Math.max(0, ni - force.sl), sea, env, catalogueDu(s), p.rituel?.niMods));
      }
      // — Jet NORMAL (relance Chance/Pacte) : re-jet complet. LDB 17 l.23 —
      return castRelance(s, p, jeterLIncantation(s, p, actor, target, spell, jeterAuDe(catalogueDu(s)), catalogueDu(s)));
    },
    // Issue CANONIQUE = d100 propre réussi (LDB 12 l.25-28) — relance/Pacte alignés sur le jet propre.
    outcome: ({ result }, s) => (result
      ? TestOutcome.seal({ roll: result.roll, target: result.target, success: verdictNaturel(result, undefined, catalogueDu(s)), sl: result.sl, echecImpose: result.echecImpose })
      : TestOutcome.seal({ roll: 0, target: 0, success: false, sl: 0 })),
    // Inversion (LDB 12 l.42) : le Test de lancement du sort, qu'un jeton peut seul viser (Lustria 88 l.27).
    reverse: {
      skillOf: (s, p) => {
        const spell = sortDuJet(s, p);
        return spell ? { skill: castInfo(spell).skill, sort: spell.id } : null;
      },
      // `jetDIncantationReecrit` y remet les modificateurs propres au Test.
      current: ({ result }) => (result && result.target > 0 ? { roll: result.roll, ...cibleDuLancement(result) } : null),
      evaluate: (s, p, actor, _g, tr) => {
        const patch = jetDIncantationReecrit(s, p, actor, tr);
        return patch?.result ? { patch: () => patch, issue: { roll: patch.result.roll, sl: patch.result.sl, success: tr.success } } : null;
      },
    },
    bonus: {
      // Chance « +1 DR » : peut franchir le NI, cumulable.
      derive: (s, p, actor) => {
        return incantationAvecDR(s, p, actor, 1);
      },
    },
  }),
});

/** Le jet que joue l'étape d'incantation courante : tout jet qui remplace `result` change le budget de Surincantation, l'allocation
 *  retombe (`castRelance`, `overcastReset`), celle du moteur se refait (`surincantationDuMoteur`). Son premier jet est métier
 *  (`lancerLIncantation`), sa clôture celle de l'étape (`incantation`, `fenetres.ts`). */
export const fluxDIncantation = (): RollFlowHandlers => FLUX.incantation;

/** L'étape d'incantation courante est jouée : `suite` d'abord, puis l'issue de son Test (`issuesDesTests`) et ce qui l'attend (`apresLeSort`), confiés à ce qui attend
 *  encore. MSRC 56 l.9 ; LDB 17 l.81 */
export function finirLIncantation(get: Get, set: Set, suite?: Parameters<typeof passerLEtapeCourante>[2]): void {
  const issues = FLUX.incantation.issuesDesTests(get).filter((c) => c.verbe === 'issueDuTest');
  const apres = incantationCourante(get())?.apresLeSort ?? [];
  set((s) => {
    const seq = garanti(s.pendingCascade, 'incantation', 'séquence de l’incantation jouée');
    return { pendingCascade: { ...seq, participants: seq.participants.map((st, i) => (i === seq.cursor ? { ...st, meta: { ...st.meta, apresSuite: [...issues, ...apres, ...(st.meta?.apresSuite ?? [])] } } : st)) } };
  });
  passerLEtapeCourante(get, set, suite);
}
