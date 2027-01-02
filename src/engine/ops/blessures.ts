
import { JAMBES, desDeclaresDe, fractureDeLOp, hauteurDeChute, tireSaLocalisation, viseLeGroupe } from '../faitsDOp';
import {
  durationFromCtx,
  durationFromOp,
  formuleDuCtx,
  limitesDuSoin,
  nombreParDR,
  poserUnPorteur,
  sansDuree,
  sortDeLIllusion,
  typesDeLaPerte,
} from './contexte';
import { slBonus } from '../formule';
import { localisationTouchee } from '../localisationDuCoup';
import { reverseRoll } from '../tests';
import { entreeSansObjet, estUnDegat } from './sansObjet';
import { paIgnoresParLaTouche } from '../items/armure';
import { membrePerdu } from '../bras';
import { woundsFromHit } from '../woundsCalc';
import { type Applique, faitDeChute, faitDeMartyr, nomDeSource, sourceDuLot } from '../faits';
import {
  effectiveArmourAt,
} from '../characteristics';
import { LOCALISATIONS_DE_COUP, membreDeLAttaque } from '../localisations';
import { bypassedAP } from '../armourBypass';
import { degatsAttenues, estDeFeu, paContreLesTypes, typesDuSort } from '../typesDeDegats';
import { blessuresApresAbsorption, blessuresInfligeesPar, bonusContreLesDegats, bonusDeMiracle, degatsReduits, estUnMiracle } from '../mitigation';
import { isStructure } from '../structures';
import { consommerLAmorti } from './passifs';
import { blessuresDExposition, releverBlessuresDExposition } from '../passifsDePrivation';
import { applyHealWounds, soinMagiqueOperant } from '../healing';
import { faireLaToilette } from '../toilette';
import {
  LEG,
  type SequelleNeuve,
  abregerLaFracture,
  plaieDAmputation,
  poserDesSequellesPassageres,
  poserLesSequelles,
  opsDuPorteur,
  protheseAPoser,
  removeSurgicalTrauma,
  surgeryTraumas,
} from '../trauma';
import {
  consolidateAmputations,
  cureCriticalWounds,
  echeanceTombee,
  estPlaieAmputation,
  guerirLaSequelle,
  permanentAmputations,
  receiveMedicalAid,
  traumaById,
} from '../evolutionDesTraumas';
import { loseWounds } from '../conditions';
import { releaseConditionLocks } from '../poseDesEtats';
import { causeDuDecesDe, constaterDeces, fateSaveOrDie, minutesDuCorpsPerdu, releverDesMorts } from '../fortune';
import { ouvrageAAmeliorer, ouvrageAmeliore } from '../activities';
import { leverLesPertesLocalisees } from '../disease';
import { regagnerLesCaracteristiques } from '../pertesDeCaracteristique';
import { regenererLesCritiques } from '../regeneration';
import { rederiverSesArmes } from '../items/lacher';
import { SOURCE_DE_CHUTE, applyFall } from '../movement';
import { garanti } from '../../lib/garanti';
import { recevoirLesObjets } from '../items/reception';
import type { Duration } from '../duration';
import { MINUTES_PER_DAY, dayIndex } from '../clock';
import type { JoueursDOps } from './application';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import type { Combatant, EffectSource } from '../types';
import { itemFromGive } from '../items/don';

/** Le facteur dont le passif du porteur multiplie les Blessures d'une perte de `source` (`gainMultiplie.blessuresDe`), 1 sans lui. */
const facteurDesBlessuresDe = (c: Combatant, source: EffectSource | undefined, cat: Catalogue): number =>
  source?.kind === 'etat' ? opsDuPorteur(c, 'gainMultiplie', cat).reduce((n, o) => (o.blessuresDe?.id === source.id ? n * o.facteur : n), 1) : 1;

/** Les Blessures : prises, rendues, critiques, mort et retour. */
export const OPS_DE_BLESSURES = {
  wounds: (o, { target, ctx, cat, sujets, auteur, perdre, sortie, emettre, sourceDesBlessures, blessuresNullifiees, absorber, lecteurDe, dejaJugee }, rang) => {
    if (!viseLeGroupe(o, target, cat) || (o.epargneLeMembrePerdu && membrePerdu(target, o.localisation!, cat))) return;
    const infligeur = sourceDesBlessures(o);
    if (blessuresNullifiees(infligeur)) {
      ctx.blessuresRecues = ctx.woundsDealt = 0;
      return;
    }
    const raw = Math.max(0, formuleDuCtx(o.amount, sujets, ctx) + slBonus(ctx, o.parDR));
    // LDB 46 l.104
    if (o.projectile) {
      const avant = target.wounds.current;
      const lieu = o.localisation ?? (tireSaLocalisation(o, ctx) ? localisationTouchee(lecteurDe(rang, desDeclaresDe(o, target, ctx))('localisation'), target, cat)
        : ctx.location ?? localisationTouchee(reverseRoll(ctx.jet!.roll), target, cat));
      ctx.blessuresRecues = ctx.onProjectile?.(target, o, { degats: raw, lieu }, ctx, sortie) ?? 0;
      ctx.woundsDealt = Math.min(avant, ctx.blessuresRecues);
      return;
    }
    const coupDArme = o.weaponHit ? ctx.weapon : undefined;
    const martyr = coupDArme || estUnDegat(o) ? ctx.martyrDe?.(target) : null;
    // MODE COUP D'ARME (S1) : délègue au résolveur partagé `woundsFromHit` → qualités d'arme
    // (Perforante/Empaleuse), armure à la `ctx.location` et BE, sans dupliquer la mitigation.
    if (coupDArme) {
      // Sans auteur, aucun `hitModifiers` ne détourne la touche (`combat/toucheSansJet.encaisserLaToucheSansJet`). LDB 43 l.107
      const detourne = auteur === null ? martyr : null;
      const touche = detourne?.pretre ?? target;
      const lieu = ctx.location ?? 'corps';
      const ignores = ctx.jet ? paIgnoresParLaTouche(touche, lieu, coupDArme, ctx.jet, cat) : 0;
      const n = woundsFromHit(coupDArme, touche, lieu, raw - (detourne?.ajoutAuBE ?? 0), (o.extraAP ?? 0) - ignores, o.min ?? 1, ctx.caster, cat, 0, ctx.issue?.sl);
      if (detourne) emettre(target, faitDeMartyr(target, detourne.pretre));
      const perdues = perdre(touche, { blessures: n, lieu, auteur, mitigation: null, source: sourceDuLot(ctx), touche: { arme: coupDArme, degats: raw, jet: ctx.jet ?? { roll: 0, critical: false }, ...(dejaJugee ? { dejaJugee } : {}) } }, sortie);
      ctx.blessuresRecues = martyr ? 0 : n;
      ctx.woundsDealt = martyr ? 0 : perdues; // PB réellement perdus (drain/Vol de vie suivant)
      return;
    }
    // Défaut : ignore BE+PA. `ignoreTB:false` → déduit le Bonus d'Endurance ; `ignoreAP:false` → déduit les PA.
    const defenses = !martyr && ctx.victime?.id === target.id ? ctx.defenses : undefined;
    const touche = martyr?.pretre ?? target;
    const tb = o.ignoreTB === false ? bonusContreLesDegats(touche, cat, infligeur) + (martyr?.ajoutAuBE ?? 0) : 0;
    // `apFrom:'least'` → PA de la Localisation la moins protégée (En Flammes) ; `membreAttaquant` → le membre qui a
    // porté l'attaque (LRCC 23 l.245) ; la Localisation nommée, tirée (LDB 13 l.137-145) ou une jambe (DSLF 030 l.38) ; sinon celle de la touche (LDB 46 l.104).
    const de = lecteurDe(rang, desDeclaresDe(o, target, ctx));
    const tiree = o.localisation ?? (o.localisationAuHasard ? localisationTouchee(de('localisation'), touche, cat)
      : o.apFrom === 'jambe' ? JAMBES[de('jambe') - 1] : undefined);
    const locDesPA = tiree ?? (o.apFrom === undefined ? ctx.location ?? 'corps'
      : o.apFrom === 'least'
      ? LOCALISATIONS_DE_COUP.reduce((m, l) => (effectiveArmourAt(touche, l, cat) < effectiveArmourAt(touche, m, cat) ? l : m))
      : o.apFrom === 'membreAttaquant' ? membreDeLAttaque(ctx.attackKind, ctx.mainAdverse) : 'corps');
    const totalAP = effectiveArmourAt(touche, locDesPA, cat);
    const bypass = o.bypassArmour ? bypassedAP(touche, locDesPA, o.bypassArmour, totalAP, cat) : 0; // attribut de Domaine : perce le métal/non-magique
    // PA de la Localisation (si non ignorés) + PA situationnels du coup (`extraAP` : poupe/Bélier de collision…).
    const restants = o.ignoreAP === false ? Math.max(0, totalAP - bypass) : 0;
    const types = [...(o.typeDeDegats ? [o.typeDeDegats.id] : []), ...typesDuSort(ctx.sourceSpellId, undefined, cat)];
    const ap = Math.max(0, paContreLesTypes(touche, locDesPA, { bruts: totalAP, restants }, types, cat) + (o.extraAP ?? 0)); // HEPG 09 l.80-83
    // LDB 10 l.552 ; LDB 43 l.121 ; CRB 021 l.316
    const miracle = !ctx.miracleCompte && estUnMiracle(ctx.sourceSpellId, cat) ? ctx.sourceSpellId : undefined;
    const infliges = raw > 0 && miracle && ctx.caster && ctx.caster.id !== touche.id ? raw + bonusDeMiracle(ctx.caster, 'degatsDeMiracle', cat) : raw;
    const { degats, sansBlessure } = degatsReduits(touche, degatsAttenues(touche, locDesPA, types, infliges, cat), infligeur, cat, true);
    // LDB 13 l.159 ; EDO 80 l.17
    const plancher = ctx.attackKind != null && isStructure(touche) ? 0 : o.min ?? 0;
    // CRB 042 l.53
    const brut = facteurDesBlessuresDe(touche, ctx.source, cat) * Math.min(o.jusquAZero ? touche.wounds.current : Infinity, sansBlessure ? 0 : blessuresInfligeesPar(ctx.caster, touche, Math.max(plancher, degats - tb - ap), cat, miracle));
    if (miracle && brut > 0) ctx.miracleCompte = true;
    const subie = ctx.pertesDeFinDeRound ? target.perteDeFinDeRound ?? 0 : 0;
    const nues = Math.max(0, brut - subie);
    const n = blessuresApresAbsorption(nues, { absorption: defenses?.absorption, amorti: o.ignoreTB === false ? defenses?.amorti : 0 });
    if (ctx.pertesDeFinDeRound) target.perteDeFinDeRound = Math.max(subie, brut);
    // `ctx.woundsDealt` = PB RÉELLEMENT perdus (clampé par loseWounds) → un drain/Vol de vie qui SUIT
    // (`lifeSteal`) soigne « le même nombre » que la victime a effectivement perdu (Absorption EDO 82 l.53).
    const mitigation = o.ignoreTB === false || o.ignoreAP === false
      ? { pa: o.ignoreAP === false ? 'touches' as const : 'ignores' as const, be: o.ignoreTB === false ? 'deduit' as const : 'ignore' as const }
      : 'sans' as const;
    if (martyr) emettre(target, faitDeMartyr(target, martyr.pretre));
    const perdues = perdre(touche, { blessures: n, lieu: tiree ?? ctx.location ?? 'corps', auteur, mitigation, critiqueAZero: o.critiqueAZero, source: sourceDuLot(ctx), types: typesDeLaPerte(o, ctx, cat) }, sortie);
    ctx.blessuresRecues = martyr ? 0 : n;
    ctx.woundsDealt = martyr ? 0 : perdues;
    if (defenses?.amorti !== undefined && nues > 0) absorber(consommerLAmorti(target));
  },
  heal: (o, { target, ctx, cat, sujets, absorber, soigner }) => {
    const tire = Math.max(0, formuleDuCtx(o.amount, sujets, ctx) + slBonus(ctx, o.parDR));
    const dues = o.perdues ? blessuresDExposition(target, o.perdues) : tire;
    if (o.ouvrage) return void soigner(target, tire, false); // AA 77 l.38-41
    const n = soinMagiqueOperant(target, cat) ? Math.min(tire, dues) : 0; // AA 77 l.41
    const avant = target.wounds.current;
    // LDB 62 l.248 ; LDB 09 l.260
    soigner(target, n, ctx.sourceSpellId != null, undefined, o);
    if (o.perdues) releverBlessuresDExposition(target, o.perdues, dues - (target.wounds.current - avant)); // MSRC 10 l.115
    absorber(receiveMedicalAid(target)); // LDB 18 l.309
    absorber(releaseConditionLocks(target, ctx.sourceSpellId != null ? 'magic' : 'medicalAid', cat)); // LDB 18 l.53, l.306-309
  },
  guerisonComplete: (o, { target, ctx, cat, sortie }) => {
    if (o.releve && target.dead && !minutesDuCorpsPerdu(target, garanti(ctx.now, o.op, 'heure de jeu'))) {
      releverDesMorts(target, sortie, cat);
      poserUnPorteur(target, { effectId: o.releve }, ctx);
    }
    // LDB 51 l.212 ; EDOC 054 l.19
    if (target.wounds.current < target.wounds.max) applyHealWounds(target, target.wounds.max - target.wounds.current, sortie, { wake: false, source: sourceDuLot(ctx), limites: limitesDuSoin({}, ctx) }, cat);
  },
  healCaster: (o, { target, ctx, cat, sujets, absorber, soigner }) => {
    const who = ctx.caster ?? target;
    const n = Math.max(0, formuleDuCtx(o.amount, sujets, ctx));
    soigner(who, n, true);
    absorber(receiveMedicalAid(who)); // LDB 18 l.309
    absorber(releaseConditionLocks(who, 'magic', cat)); // LDB 18 l.53, l.306-309
  },
  aideMedicale: (_o, { target, cat, absorber }) => {
    absorber(receiveMedicalAid(target));
    absorber(releaseConditionLocks(target, 'medicalAid', cat)); // LDB 18 l.306-309
  },
  toilette: (_o, { target, cat, absorber }) => { absorber(faireLaToilette(target, cat)); },
  kill: (o, { target, ctx, cat, auteur, sortie }) => {
    if (isStructure(target)) { target.effondree = true; return; } // AA 77 l.35 ; VDM 57 l.64
    fateSaveOrDie(target, causeDuDecesDe(ctx.source), auteur, ctx.round != null, sortie, cat, o.survie);
    if (ctx.round != null && target.mortEnSuspens) return 'finDuLot';
  },
  ranimer: (o, { target, ctx, cat, sujets, sortie, appliquer }) => {
    const blessures = Math.max(0, formuleDuCtx(o.blessures, sujets, ctx));
    releverDesMorts(target, sortie, cat);
    appliquer({ ...o, blessures });
    applyHealWounds(target, blessures, sortie, {}, cat);
  },
  fracturer: (o, { target, ctx, cat, absorber, duCritique, lecteurDe }, rang) => {
    const fracture = fractureDeLOp(o, target, ctx);
    if (fracture.joursDus) echeanceTombee(fracture, lecteurDe(rang, desDeclaresDe(o, target, ctx))('convalescence'));
    absorber(poserLesSequelles(target, [{ ...fracture, ...(ctx.origineDuCoup === 'critique' && estDeFeu(ctx.typesDesDegats ?? [], cat) ? { deFeu: true } : {}), ...duCritique }], cat));
  },
  ouvrageEnCours: (o, { target, cat, appliquer }) => {
    const vise = ouvrageAAmeliorer(target, o, cat);
    if ('cause' in vise) return;
    target.ouvrages = target.ouvrages?.map((x) => (x.uid === vise.uid ? ouvrageAmeliore(x, o) : x));
    appliquer(o);
  },
  abregerLaFracture: (o, { target, ctx, cat, absorber, lecteurDe }, rang) => {
    absorber(abregerLaFracture(target, lecteurDe(rang, desDeclaresDe(o, target, ctx))('jours'), cat));
  },
  blessureCritique: (o, { target, ctx, sortie }) => {
    ctx.onBlessureCritique?.(target, o, sortie, sortDeLIllusion(ctx));
  },
  cureCriticalWound: (o, { target, ctx, cat, source, sortie, absorber, lecteurDe }, rang) => {
    if (o.sequelle) { absorber(guerirLaSequelle(target, o.sequelle.id)); return; }
    const n = Math.max(0, (o.count ?? 1) + slBonus(ctx, o.countParDR));
    const de = lecteurDe(rang, desDeclaresDe(o, target, ctx));
    if (n > 0 && !o.regeneration) absorber(regagnerLesCaracteristiques(target, (regain, rang) => (regain.soinDeCritique ? de(`regain.${rang}`) : 0)));
    const operees = o.chirurgie ? surgeryTraumas(target).slice(0, n) : [];
    for (const plaie of operees) absorber([...removeSurgicalTrauma(target, plaie.uid, cat), ...releaseConditionLocks(target, 'surgery', cat, { critiqueId: plaie.critiqueId ?? null })]);
    absorber(o.regeneration ? regenererLesCritiques(target, n, cat) : cureCriticalWounds(target, n - operees.length, cat));
    const prothese = o.prothese && protheseAPoser(target);
    if (prothese) recevoirLesObjets(target, [{ ...itemFromGive({ trappingId: prothese }, ctx.idNeuf, source, ctx.resolveTrapping, undefined, cat), equipped: true, prosthesisTrained: true }], sortie, sourceDuLot(ctx), cat);
  },
  poserLaSequelle: (o, { target, ctx, cat, sortie }) => {
    sortie.push(...poserLesSequelles(target, [traumaById(o.trauma.id, ctx.location, cat)], cat));
  },
  amputer: (o, { target, ctx, cat, sujets, source, sortie, absorber, duCritique }) => {
    const loc = o.localisation ?? ctx.location ?? 'corps';
    // Quantité perdue par les séquelles CUMULATIVES : dé de la ligne (« 1d10 dents ») + échelle de DR
    // (« un orteil par DR en dessous de 0 ») — le dé est une QUANTITÉ, jamais un Test.
    const units = Math.max(1, (o.unites != null ? formuleDuCtx(o.unites, sujets, ctx) : 1) + slBonus(ctx, o.unitesParDR));
    // Une seule plaie au site du coup pour les deux jambes. CRB 038 l.171
    const membresPerdus = (o.deuxJambes ? LEG : [loc]).flatMap((membre) => permanentAmputations(o.sequels, membre, units, cat, ctx.critiqueId ? true : undefined)
      .map((t) => ({ ...t, ...(o.partieDeJambe && { partieDeJambe: o.partieDeJambe }), ...(o.partieDuBras && { partieDuBras: o.partieDuBras }) })));
    if (o.passagere) {
      absorber(poserDesSequellesPassageres(target, membresPerdus, durationFromOp({ durationDays: o.durationDays }, ctx, sujets), nomDeSource(ctx), source, cat));
      rederiverSesArmes(target, cat);
      return;
    }
    // Une seule plaie par occurrence CRB, même pour deux membres. Hors CRB, par
    // membre, sans doubler une plaie déjà posée par l'escalade (LDB 18 l.180).
    const dejaPlaie = (target.traumas ?? []).some((t) => estPlaieAmputation(t, cat)
      && (ctx.critiqueId ? t.critiqueId === ctx.critiqueId : t.location === loc));
    const poses: SequelleNeuve[] = [
      ...(dejaPlaie || o.cicatrisee ? [] : [plaieDAmputation(loc, cat)]),
      ...membresPerdus,
    ].map((t) => ({ ...t, ...duCritique }));
    // Cumuls (LDB 18 l.245/249/271/275/279) : agrégation + escalade au seuil, au MÊME point que la pose.
    sortie.push(...poserLesSequelles(target, poses, cat, ctx.critiqueId), ...consolidateAmputations(target, cat));
    for (const membre of o.deuxJambes ? LEG : [loc]) leverLesPertesLocalisees(target, membre, cat); // LDB 20 l.170
    rederiverSesArmes(target, cat);
  },
  reduceToZero: (o, { target, ctx, cat, auteur, sortie }) => {
    // LDB 40 l.76, l.81 ; LDB 18 l.15 ; AA 77 l.35
    if (isStructure(target)) target.effondree = true;
    loseWounds(target, target.wounds.current, auteur, sortie, null, cat, undefined, sourceDuLot(ctx));
    if (o.sol && ctx.onZone) sortie.push(...ctx.onZone({ op: 'zone', shape: 'disc', radiusM: 1, sol: { terrain: o.sol, permanent: true } }, 1, target, ctx)); // Lustria 53 l.157
  },
  banish: (o, { target, ctx, cat, auteur, sortie }) => {
    if (!viseLeGroupe(o, target, cat)) return;
    // LDB 85 l.98, l.199
    constaterDeces(target, o.narration === 'unravel' ? { genre: 'dissolution' } : { genre: 'bannissement', ...(ctx.source ? { source: ctx.source } : {}) }, auteur, sortie, cat);
  },
  critTwice: (o, { target, ctx, appliquer }) => {
    const duree = durationFromCtx(ctx);
    target.activeEffects = target.activeEffects ?? [];
    target.activeEffects.push({
      label: nomDeSource(ctx), bonus: 0,
      duration: duree,
      deuxJets: ['critique'],
      ...(o.auProchain ? { deuxJetsUneFois: true } : {}),
    });
    appliquer(o, duree);
  },
  suffocate: (o, { target, ctx, sujets, appliquer }) => {
    const duree = durationFromOp(o, ctx, sujets);
    target.activeEffects = target.activeEffects ?? [];
    target.activeEffects.push({
      label: nomDeSource(ctx), bonus: 0,
      duration: duree,
      suffocates: true,
    });
    appliquer(sansDuree(o), duree);
  },
  deathWard: (o, { target, ctx, appliquer }) => {
    const duree = durationFromCtx(ctx);
    target.activeEffects = target.activeEffects ?? [];
    target.activeEffects.push({ label: nomDeSource(ctx), bonus: 0, duration: duree, mortSuspendue: true }); // ISS 14 l.31
    appliquer(o, duree);
  },
  reportDesBlessures: (o, { target, ctx, appliquer }) => {
    const duree = durationFromCtx(ctx);
    (target.activeEffects ??= []).push({ label: nomDeSource(ctx), bonus: 0, duration: duree, reportDesBlessures: {} });
    appliquer(o, duree);
  },
  critiqueFatal: (o, { target, ctx, appliquer }) => {
    const duree = durationFromCtx(ctx);
    target.activeEffects = target.activeEffects ?? [];
    target.activeEffects.push({ label: nomDeSource(ctx), bonus: 0, duration: duree, critiqueFatal: true, ...(ctx.sourceSpell ? { spell: ctx.sourceSpell } : {}) });
    appliquer(o, duree);
  },
  martyr: (o, { target, ctx, sujets, sortie, appliquer }) => {
    if (!ctx.caster) {
      sortie.push(entreeSansObjet(target, { op: 'martyr' }));
      return;
    }
    const duree = durationFromCtx(ctx);
    target.activeEffects = target.activeEffects ?? [];
    target.activeEffects.push({
      label: nomDeSource(ctx), bonus: 0,
      duration: duree,
      martyrGuard: { pretre: ctx.caster.id, ajoutAuBE: o.ajoutAuBE },
    });
    appliquer({ ...o, ajoutAuBE: formuleDuCtx(o.ajoutAuBE, sujets, ctx) }, duree);
  },
  fall: (o, { target, ctx, cat, sujets, perdre, emettre, absorber, imbrique, lecteurDe, applyOps }, rang) => {
    const { hauteur, table } = hauteurDeChute(o, target, ctx);
    // Les dés de la chute (hauteur MDG 70 l.33, Dégâts `degatsDeChute`) passent par la porte quand
    // un applier les y a ouverts (`demandesDeDes` → étape à dé nu → `ctx.des`) : le dé POSÉ remplace
    // le tirage, sans consommer de rng. Sans canal (pilote headless), l'op tire aux mêmes points.
    const declares = desDeclaresDe(o, target, ctx);
    const de = lecteurDe(rang, declares);
    // Hauteur ENTIÈRE (nid-de-pie) : aucun dé n'est DÉCLARÉ, la Formule donne le nombre telle quelle.
    const metres = 'appui' in o.hauteur ? ctx.onPerteDAppui?.(target) ?? 0 : declares.some((d) => d.champ === 'hauteur')
      ? de('hauteur')
      : nombreParDR('metres' in o.hauteur ? { ...o.hauteur, count: hauteur } : { count: hauteur }, sujets, ctx);
    if ('appui' in o.hauteur && metres <= 0) return;
    if (ctx.onChute?.(target, metres)) return;
    const pertes: Applique = [];
    const martyr = ctx.martyrDe?.(target);
    const touche = martyr?.pretre ?? target;
    const suite = applyFall(touche, metres, declares.some((d) => d.champ === 'degats') ? de('degats') : 0, (blessures, mitigation) => {
      perdre(touche, { blessures, lieu: 'corps', auteur: null, mitigation }, pertes);
    }, cat, martyr?.ajoutAuBE);
    emettre(target, faitDeChute(target, metres, table));
    if (martyr) emettre(target, faitDeMartyr(target, martyr.pretre));
    absorber(pertes);
    if (martyr) return;
    if (suite?.ops) absorber(applyOps(target, suite.ops, imbrique({ source: SOURCE_DE_CHUTE })));
    if (suite?.test && !target.dead) garanti(ctx.onTestImpose, 'fall', 'porte du Test qu’impose la chute')(target, suite.test, SOURCE_DE_CHUTE);
  },
  lifeSteal: (o, { target, ctx, emettre, sur, varierLAttribut, absorber, soigner }) => {
    const who = ctx.caster ?? target;
    const dealt = Math.max(0, ctx.woundsDealt ?? 0);
    const healed = (o.round ?? 'floor') === 'ceil'
      ? Math.ceil((dealt * o.num) / o.den)
      : Math.floor((dealt * o.num) / o.den);
    // SOURCE UNIQUE `applyHealWounds` — même plafond de munition logée (LDB 62 l.248) que le reste ;
    // le fait ne sort que si le drain rend RÉELLEMENT des PB (post-plafond).
    const avant = who.wounds.current;
    if (healed > 0 && o.maximum) for (const [c, mod] of [[target, -healed], [who, healed]] as const) {
      const pertes = varierLAttribut(c, 'wounds', mod, { scale: 'permanent' });
      emettre(c, { genre: 'effet', ...sur(c), op: { op: 'attrMod', attr: 'wounds', mod }, valeur: 1 });
      absorber(pertes);
    }
    const rendues = healed - Math.max(0, who.wounds.current - avant);
    if (rendues > 0) soigner(who, rendues, ctx.sourceSpellId != null, true);
  },
  // ADE II 21 l.501 ; RM 48 l.153
  premierEvite: (o, { target, ctx, source, appliquer }) => {
    const portee = durationFromCtx(ctx);
    const duree: Duration = o.periode === 'jour' && portee.scale === 'permanent' ? { scale: 'clock', until: (dayIndex(garanti(ctx.now, o.op, 'heure de jeu')) + 1) * MINUTES_PER_DAY } : portee;
    target.activeEffects = target.activeEffects ?? [];
    target.activeEffects.push({ label: nomDeSource(ctx), bonus: 0, duration: duree, passive: [o], ...(source ? { source } : {}) });
    appliquer(o, duree);
  },
  // LSS 42 l.65
  premierCoupAmorti: (o, { target, ctx, sujets, appliquer }) => {
    const duree = durationFromOp(o, ctx, sujets);
    target.activeEffects = target.activeEffects ?? [];
    target.activeEffects.push({ label: nomDeSource(ctx), bonus: 0, duration: duree, premierCoupAmorti: true });
    appliquer(sansDuree(o), duree);
  },
} satisfies Partial<JoueursDOps>;
