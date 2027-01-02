
import { afflictionsFinies, dUnSort, entreeSansObjet, rangDeLaPose, rangDuTraitARetirer } from './sansObjet';
import {
  effectivePsychTraits,
  isPsychAfflictionActive,
  possedeLeTraitPsy,
  psychologiesEclipsees,
  psychResolution,
  suppressPsychTraits,
  traitOuRemplacant,
} from '../psychology';
import { cibleDeRef, ciblePsy, enversDeLaCible, estCibleType, identiteDeCiblage } from '../psych/ciblage';
import { psychologieOfferte } from '../psych/registry';
import { aUneHorloge, durationFromCtx, durationFromOp, dureeDeclaree, formuleDuCtx, poserUnPorteur, sansDuree } from './contexte';
import type { GameOp } from '../../data/schemas/grammaire/mecanique/typesDesOps';
import { acheverUnePenitence, annoncerLEtatPsychologique, effetsAPenitence, removeActiveEffects } from '../conditions';
import { estOpAChoix, resoudreLeChoixDOp } from '../opAChoix';
import { traitOctroye, traitsPsyAuChoix } from '../psych/opsPsy';
import { garanti } from '../../lib/garanti';
import { dernierIndex, grantPsychTrait, memeTraitPsy, remplacerParLeTraitPsy } from '../grantedTraits';
import { nomDeSource } from '../faits';
import { slBonus } from '../formule';
import { ecrireLaReserve } from '../talentEffects';
import { corruptionEaseSteps, easeExposure, recoitLaCorruption, tableDeMutationTiree, tablesDeCiblesDe } from '../corruption';
import { MINUTES_PER_DAY, dayIndex } from '../clock';
import { entreeDeJalon } from '../journal';
import { nomDe } from '../nom';
import { rendreLesRetenus } from '../items/saisie';
import { deitySkills, priestCult } from '../magic';
import { refLabel as libelleDeRef } from '../../data/schemas/catalogue/libelles';
import { applyExposureFailure, exposureFailureRank, retirerUnEchecDExposition } from '../exposure';
import { ciblesTombees, desDeclaresDe } from '../faitsDOp';
import { tirerLaMutation } from '../../data/schemas/catalogue/mutations';
import { attacherLaMutation } from '../items/usure';
import { bandeDe, campOf } from '../relations';
import { maxEncumbrance } from '../items/charge';
import type { JoueursDOps } from './application';

/** La Psychologie, la Corruption, le Péché et la foi. */
export const OPS_DE_L_ESPRIT = {
  endPsych: (o, { target, ctx, cat, emettre, sur }) => {
    const finies = afflictionsFinies(target, o, ctx, cat); // `opSansObjet` : au moins une
    const actives = finies.filter((p) => isPsychAfflictionActive(p, cat));
    for (const p of finies) if (estCibleType(p.type, cat)) p.active = false;
    target.psychState = (target.psychState ?? []).filter((p) => estCibleType(p.type, cat) || !finies.includes(p));
    for (const p of actives) emettre(target, { genre: 'psychologie', ...sur(target), id: p.type, valeur: -1 });
  },
  beginPsych: (o, { target, ctx, cat, sujets, sortie, emettre, sur }) => {
    // Pose/mise à jour d'un état psychologique porté (collection `psychState`, ≠ `conditions`).
    // UPSERT par identité pour un Trait CIBLÉ, par (`type` + `sourceId` + `cause`) sinon (`rangDeLaPose`). #1816
    if (!psychologieOfferte(o.psychType.id, cat)) return;
    const { mode } = psychResolution(o.psychType.id, cat);
    if (o.active === undefined && o.sourceId === undefined && (mode === 'terreur' || mode === 'etendu')) {
      if (ctx.auteurId && ctx.onFrayeur) sortie.push(...ctx.onFrayeur(target, { kind: o.psychType.id, indice: o.indice != null ? Math.max(0, formuleDuCtx(o.indice, sujets, ctx)) : 0, source: o.source }, ctx.auteurId, ctx));
      return;
    }
    const list = [...(target.psychState ?? [])];
    const type = o.psychType.id;
    // LDB 21 l.25 ; TOS 27 l.40
    const sourceId = o.sourceId ?? (psychResolution(type, cat).mode === 'etendu' && ctx.auteurId ? ctx.auteurId : undefined);
    const cible = o.target === undefined ? undefined : cibleDeRef(o.target);
    const at = rangDeLaPose(list, { ...o, sourceId });
    const avant = at >= 0 && isPsychAfflictionActive(list[at], cat);
    const precedente: Partial<(typeof list)[number]> = at >= 0 ? list[at] : {};
    const { calmeDR: _calmeDR, surmontee: _surmontee, fromTest: _fromTest, ...gardee } = precedente;
    const active = o.active ?? (estCibleType(type, cat) ? true : undefined);
    const next = {
      ...gardee,
      type,
      ...(cible !== undefined ? { cible } : {}),
      ...(sourceId != null ? { sourceId } : {}),
      ...(o.cause != null ? { cause: o.cause.id } : {}),
      ...(o.indice != null ? { indice: Math.max(0, formuleDuCtx(o.indice, sujets, ctx)) } : {}),
      ...(o.calmeDR != null ? { calmeDR: Math.max(0, formuleDuCtx(o.calmeDR, sujets, ctx)) } : {}),
      ...(o.surmontee != null ? { surmontee: o.surmontee } : {}),
      ...(active != null ? { active } : {}),
      // LDB 21 l.39
      ...(o.lastTestRound != null ? { lastTestRound: o.lastTestRound } : cible !== undefined && precedente.active !== true && ctx.round != null ? { lastTestRound: ctx.round } : {}),
      ...(o.fromTest != null ? { fromTest: o.fromTest } : {}),
    };
    if (at >= 0) list[at] = next; else list.push(next);
    target.psychState = list;
    const apres = isPsychAfflictionActive(next, cat);
    if (avant !== apres) emettre(target, { genre: 'psychologie', ...sur(target), id: type, valeur: apres ? 1 : -1 });
    const entre = !avant && apres;
    if (entre) sortie.push(...psychologiesEclipsees(target, cat)); // LDB 21 l.21
    // L'échéance que la pose déclare : l'effet porteur met fin, à son expiration, à l'entrée de même identité. LDB 09 l.204
    if (o.durationRounds != null || o.jusquALaFinDuProchainTour) {
      const fin: GameOp = { op: 'endPsych', psychType: o.psychType, ...(o.sourceId !== undefined && o.cause ? { sourceId: o.sourceId, cause: o.cause } : {}) };
      poserUnPorteur(target, { flowAtExpiry: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [fin] } } }, ctx, dureeDeclaree(o, ctx, sujets, durationFromCtx(ctx)));
    }
    if (entre) annoncerLEtatPsychologique(target, type);
  },
  grantPsychTrait: (o, { target, ctx, cat, sujets, source, sortie, appliquer, applyOps }) => {
    // Trait PSYCHOLOGIQUE conféré (≠ état de combat) : posé dans `c.psychTraits` (la DONNÉE persistée),
    // noyau PARTAGÉ `grantPsychTrait` (`grantedTraits.ts`) — même chemin qu'`attachMutation` (permanent).
    // À durée d'horloge, l'`ActiveEffect` porteur EST la durée (patron `grantTrait`).
    if (estOpAChoix(o)) {
      const options = traitsPsyAuChoix(o, target.psychTraits, cat);
      if (options.length && !ctx.onChoixDOp?.(target, o, options, ctx)) sortie.push(...applyOps(target, [resoudreLeChoixDOp(o, options[0].key, cat)], ctx));
      return;
    }
    if (o.envers === 'personneChoisie') throw new Error(`grantPsychTrait « ${o.psychType?.id} » : \`envers\` non résolu — le noyau le résout en Cible d'individu avant applyOps (noyau/personneChoisie.ts).`);
    if (o.groupeAdverse) throw new Error('op `grantPsychTrait` : `groupeAdverse` non figé, seul un effet déclenché le lit à l’événement (`figerLEvenement`).');
    const { type: voulu, cible: groupe } = traitOctroye(o);
    const cible = o.envers === 'porteur' ? ciblePsy.individu(garanti(ctx.caster, o.op, 'porteur de l’effet').id) : groupe;
    if (o.remplacant && cible !== undefined && possedeLeTraitPsy(target, o.remplacant.id, cible)) return;
    const acquis = traitOuRemplacant(target, voulu, o.remplacant?.id, cible);
    if (!psychologieOfferte(acquis.type, cat)) return; // #1816
    if (o.envers === 'porteur' && target.psychTraits?.some(memeTraitPsy({ type: voulu, cible, src: source }))) return;
    const pose = remplacerParLeTraitPsy(target, acquis, cible, source);
    const duree = o.durationRounds != null || aUneHorloge(o) ? durationFromOp(o, ctx, sujets) : undefined;
    if (duree) {
      target.activeEffects = target.activeEffects ?? [];
      target.activeEffects.push({ label: nomDeSource(ctx), bonus: 0, duration: duree, grantedPsychTrait: pose });
    }
    const { remplacant: _remplacant, ...octroi } = sansDuree(o);
    appliquer({ ...octroi, psychType: { id: acquis.type } }, duree, undefined, enversDeLaCible(cible, ctx.nomDIndividu).envers);
  },
  removePsychTrait: (o, { target, cat, sortie, appliquer }) => {
    // Convalescence « Les choses s'arrangent » (ADE II Annexe I) : retire UN Trait psy de `c.psychTraits`
    // (≠ `endPsych`, qui apaise une affliction de combat `psychState`). Sans `psychType` = le 1ᵉʳ porté.
    const rang = rangDuTraitARetirer(target, o);
    const removed = target.psychTraits![rang];
    // L'`ActiveEffect` porteur de CETTE instance tombe avec elle, et l'emporte (`removeActiveEffects`) :
    // son échéance retirerait sinon une instance accordée depuis.
    const porteur = (target.activeEffects ?? [])[dernierIndex(target.activeEffects ?? [], (e) => !!e.grantedPsychTrait && memeTraitPsy(removed)(e.grantedPsychTrait))];
    if (porteur) removeActiveEffects(target, (e) => e === porteur, sortie, cat);
    else target.psychTraits = target.psychTraits!.filter((_, i) => i !== rang);
    appliquer({ op: 'removePsychTrait', psychType: { id: removed.type } });
  },
  corruption: (o, { target, ctx, cat, sujets, source, emettre, sur, sortie }) => {
    const amount = formuleDuCtx(o.amount, sujets, ctx) + slBonus(ctx, o.parDR);
    if (amount === 0) return;
    if (amount < 0) {
      // RETRAIT de Corruption (Innocence immaculée, LDB 42 — −1 de plus par +2 DR) :
      // décrément direct, jamais sous 0.
      const before = target.corruption ?? 0;
      target.corruption = Math.max(0, before + amount);
      emettre(target, { genre: 'corruption', ...sur(target), valeur: target.corruption - before, total: target.corruption });
    } else if (dUnSort(ctx) && !recoitLaCorruption(target, cat, true)) {
      return;
    } else if (ctx.onCorruption) {
      ctx.onCorruption(target, amount, {
        ...(o.align ? { align: o.align } : {}), ...(o.natureDeLaMutation ? { natureDeLaMutation: o.natureDeLaMutation } : {}), ...(source?.lancer ? { source } : {}), ...(ctx.auteurId && ctx.auteurId !== target.id ? { auteurId: ctx.auteurId } : {}),
      }, sortie);
    } else if (recoitLaCorruption(target, cat)) {
      // Sans contexte store (moteur pur, tests unitaires) : simple incrément — align ignoré.
      target.corruption = (target.corruption ?? 0) + amount;
      emettre(target, { genre: 'corruption', ...sur(target), valeur: amount, total: target.corruption });
    }
  },
  sinMod: (o, { target, ctx, emettre, sur }) => {
    // LDB 40 l.25, l.50 ; ACE Annexe I
    const before = target.sinPoints ?? 0;
    target.sinPoints = Math.max(0, before + o.amount);
    if (target.sinPoints > before && ctx.now !== undefined) target.dernierPeche = dayIndex(ctx.now);
    emettre(target, { genre: 'peche', ...sur(target), valeur: target.sinPoints - before, total: target.sinPoints });
  },
  teinter: (o, { target, emettre, sur }) => {
    target.appearanceOverride = { ...target.appearanceOverride, couleurs: { ...target.appearanceOverride?.couleurs, [o.slot]: { id: o.couleur.id } } };
    emettre(target, { genre: 'teinte', ...sur(target), valeur: 0, couleur: { id: o.couleur.id } });
  },
  consacrerLeCorps: (o, { target, ctx, appliquer }) => {
    if (o.ame) target.ameBannie = true;
    else if (o.domain) target.corpsConsacre = [...(target.corpsConsacre ?? []), o.domain.id];
    else target.corpsPerdu = o.jours === undefined ? {} : { jusqua: garanti(ctx.now, 'consacrerLeCorps', 'heure de la partie') + o.jours * MINUTES_PER_DAY };
    appliquer(o);
  },
  corruptionExposure: (o, { target, ctx, cat, sortie, emettre, sur, appliquer }) => {
    // VDM 33 l.39
    if (o.easeSteps != null) {
      target.activeEffects = target.activeEffects ?? [];
      const duree = durationFromCtx(ctx);
      target.activeEffects.push({ label: nomDeSource(ctx), bonus: 0, duration: duree, corruptionEase: o.easeSteps });
      appliquer({ op: 'corruptionExposure', easeSteps: o.easeSteps }, duree);
      return;
    }
    if (o.contenue) {
      poserUnPorteur(target, { corruptionContenue: { cibles: ctx.ciblesDuSort ?? [], difficulty: garanti(o.difficulty, 'corruptionExposure', 'contenue') } }, ctx, durationFromCtx(ctx));
      appliquer(o, durationFromCtx(ctx));
      return;
    }
    if (o.parade) {
      (target.activeEffects ??= []).push({ label: nomDeSource(ctx), bonus: 0, duration: durationFromCtx(ctx), corruptionParade: structuredClone(o.parade) });
      appliquer(o, durationFromCtx(ctx));
      return;
    }
    // LDB 19 l.29 ; VDM 33 l.39
    const niveau = garanti(o.niveau, 'corruptionExposure', 'niveau de l’Exposition');
    if (dUnSort(ctx) && !recoitLaCorruption(target, cat, true)) return;
    if (ctx.onCorruptionExposure) {
      ctx.onCorruptionExposure(target, { niveau, ...(o.surEchec === undefined ? {} : { surEchec: o.surEchec }), ...(o.mutation && { mutation: o.mutation.id }), entite: ctx.source, auteurId: ctx.auteurId, sort: ctx.sortDuContrecoup ?? ctx.sourceSpellId, ...(o.align ? { align: o.align } : {}), ...(ctx.label !== undefined && { origine: ctx.label }) }, garanti(o.nature, 'corruptionExposure', 'nature de l’Influence'), o.difficulty, sortie);
      return;
    }
    const level = easeExposure(niveau, corruptionEaseSteps(target, cat));
    if (level == null) {
      if (recoitLaCorruption(target, cat)) emettre(target, { genre: 'corruption', ...sur(target), valeur: 0, contre: 'protection' });
      return;
    }
    sortie.push(entreeDeJalon({ flux: 'corruption', moment: 'ouverture', porteur: { id: target.id, nom: nomDe(target) }, test: 'exposition', niveau: level }));
  },
  // PDT 73 l.27
  oublierLesCauchemars: (o, { target, appliquer }) => {
    if (!target.nightmares) return;
    delete target.nightmares;
    appliquer(o);
  },
  // LDB 40 l.75-85
  penitenceAchevee: (o, { target, ctx, cat, emettre, appliquer, absorber }) => {
    if (!effetsAPenitence(target).length) return;
    const rendus = effetsAPenitence(target).flatMap((e) => e.objetsRetenus?.splice(0, 1) ?? []);
    appliquer(o);
    const { journal } = acheverUnePenitence(target, cat);
    absorber(journal);
    rendreLesRetenus(target, rendus, ctx.idNeuf, cat, emettre);
  },
  deityBan: (o, { target, ctx, cat, ref, sujets, sortie, appliquer }) => {
    const dieu = ctx.divinite ?? priestCult(ref, cat);
    if (!dieu) {
      sortie.push(entreeSansObjet(target, { op: 'deityBan' }));
      return;
    }
    const duree = durationFromOp(o, ctx, sujets);
    target.activeEffects = target.activeEffects ?? [];
    target.activeEffects.push({ label: nomDeSource(ctx), bonus: 0, duration: duree, deityBan: dieu });
    appliquer(sansDuree(o), duree);
  },
  gardeDesCommandements: (o, { target, ctx, cat, ref, sortie, appliquer }) => {
    const dieu = ctx.divinite ?? priestCult(ref, cat);
    if (!dieu) {
      sortie.push(entreeSansObjet(target, { op: 'gardeDesCommandements' }));
      return;
    }
    const duree = durationFromCtx(ctx);
    poserUnPorteur(target, { gardeDesCommandements: { dieu, flow: o.flow } }, ctx, duree);
    appliquer(o, duree, undefined, { id: dieu, nom: libelleDeRef('gods', { id: dieu }, undefined, cat) });
  },
  prayerForAction: (o, { target, ctx, sujets, appliquer }) => {
    const duree = durationFromOp(o, ctx, sujets);
    target.activeEffects = target.activeEffects ?? [];
    target.activeEffects.push({ label: nomDeSource(ctx), bonus: 0, duration: duree, prayerForAction: true });
    appliquer(sansDuree(o), duree);
  },
  echecDExposition: (o, { target, ctx, cat, perdre, sortie, lecteurDe }, rang) => {
    if (o.remove) {
      sortie.push(...retirerUnEchecDExposition(target, o.volet, cat));
      return;
    }
    const declares = desDeclaresDe(o, target, ctx);
    const jet = declares.length ? lecteurDe(rang, declares)('degats') : null;
    sortie.push(...applyExposureFailure(target, exposureFailureRank(target, o.volet), jet, o.volet, garanti(ctx.now, o.op, 'heure de jeu'), cat, perdre, 0, ctx.martyrDe?.(target)).log);
  },
  suppressPsych: (o, { target, ctx, cat, appliquer, emettre, sur }) => {
    const duree = durationFromCtx(ctx);
    const actives = (target.psychState ?? []).filter((p) => isPsychAfflictionActive(p, cat));
    target.activeEffects = target.activeEffects ?? [];
    target.activeEffects.push({
      label: nomDeSource(ctx), bonus: 0,
      duration: duree,
      suppressedPsych: suppressPsychTraits(target),
    });
    appliquer(o, duree);
    for (const p of actives) emettre(target, { genre: 'psychologie', ...sur(target), id: p.type, valeur: -1 });
  },
  rollMutation: (o, { target, ctx, cat, sortie, dureeDuFait, lecteurDe }, rang) => {
    // EDOC 103 l.15 ; durée du ctx par défaut : l'ActiveEffect porteur la détache à l'expiration ;
    // permanente (`duration:'permanent'` ou ctx sans durée) : aucun porteur, hors `tantQuePsych`, que la rencontre n'outrepasse pas.
    const borne = o.tantQuePsych && { tantQuePsych: o.tantQuePsych.id, finDeRencontre: true as const };
    const dur = o.duration === 'permanent' || borne ? { scale: 'permanent' as const } : durationFromCtx(ctx);
    const lire = (champ: string): number => lecteurDe(rang, desDeclaresDe(o, target, ctx))(champ);
    const table = garanti(tableDeMutationTiree(target, o.table?.id, lire, cat), o.op, 'table de la mutation');
    const tiree = garanti(tirerLaMutation(table, lire, cat), table, 'mutation tirée');
    const m = attacherLaMutation(target, { ...tiree, ...(o.horsCompte && { horsCompte: o.horsCompte }) }, ciblesTombees(tablesDeCiblesDe(tiree), lire, cat), sortie, cat,
      dur.scale === 'permanent' ? undefined : dureeDuFait(dur).duree);
    if (borne || dur.scale !== 'permanent') {
      target.activeEffects = target.activeEffects ?? [];
      target.activeEffects.push({ label: nomDeSource(ctx, 'mutation'), bonus: 0, duration: dur, grantedMutation: m, ...borne });
    }
  },
  partagerLesTraitsPsy: (o, { target, ctx, cat, ref, source, appliquer }) => {
    const duree = durationFromCtx(ctx);
    const portes = [target, ref].map((c) => ({ c, traits: effectivePsychTraits(c, cat) }));
    for (const [{ c, traits }, { traits: donnes }] of [portes, [portes[1], portes[0]]] as const) for (const { type, cible } of donnes) {
      const sorte = identiteDeCiblage(type, cible);
      if (traits.some((p) => identiteDeCiblage(p.type, p.cible) === sorte)) continue;
      c.activeEffects = [...(c.activeEffects ?? []), { label: nomDeSource(ctx), bonus: 0, duration: duree, grantedPsychTrait: grantPsychTrait(c, type, cible, source) }];
    }
    appliquer(o, duree);
  },
  // LDB 47 l.61 ; LDB 48 l.68 ; VDM 12 l.213, l.360-364 ; LSS 55 l.47, l.59
  allegeance: (o, { target, ctx, cat, sujets, sortie, appliquer }) => {
    if (!ctx.caster) return;
    const duree = durationFromOp(o, ctx, sujets);
    appliquer(sansDuree(o), duree);
    if (o.conduite === 'camp') {
      delete target.aiControlled;
      target.activeEffects = target.activeEffects?.filter((e) => !e.allegeance);
      return;
    }
    target.activeEffects = [{
      label: nomDeSource(ctx), bonus: 0, duration: duree, effectId: 'allegeance',
      allegeance: { ...(o.contre ? { camp: campOf(ctx.caster) === 'groupe' ? 'ennemis' : 'groupe', contre: o.contre } : { camp: bandeDe(ctx.caster), ...(campOf(ctx.caster) === bandeDe(ctx.caster) ? {} : { bloc: campOf(ctx.caster) }) }), ...(o.conduite === 'lanceur' ? { conducteur: ctx.caster.id } : {}), ...(o.prudent ? { prudent: o.prudent } : {}), ...(o.portage ? { portage: maxEncumbrance(target, cat) } : {}) },
    }, ...(target.activeEffects ?? [])];
    if (o.contre) delete target.summon;
    if (o.service) target.summon ??= { byId: ctx.caster.id, label: nomDeSource(ctx), ...(ctx.sourceSpellId ? { spellId: ctx.sourceSpellId } : {}) };
    if (o.portage) sortie.push(...(ctx.onBetePossedee?.(target, o, ctx) ?? []));
  },
  deitySkillMod: (o, { target, ctx, cat, sujets, appliquer, lecteurDe }, rang) => {
    const associees = deitySkills(ctx.divinite ?? priestCult(target, cat), cat); // `opSansObjet` : au moins une
    const frappees = o.pick === 'all' ? associees : [associees[associees.length > 1 ? lecteurDe(rang, desDeclaresDe(o, target, ctx))('competence') - 1 : 0]];
    const duree = durationFromOp(o, ctx, sujets);
    target.activeEffects = target.activeEffects ?? [];
    target.activeEffects.push({
      label: nomDeSource(ctx), bonus: 0, duration: duree,
      ...(o.unite === 'dr'
        ? { drBonus: frappees.map((id) => ({ skill: { id }, bonus: o.mod })) }
        : { passive: frappees.map((id) => ({ op: 'skillMod' as const, skill: { id }, mod: o.mod })) }),
    });
    for (const id of frappees) appliquer(o.unite === 'dr' ? { op: 'skillDRBonus', skill: { id }, bonus: o.mod } : { op: 'skillMod', skill: { id }, mod: o.mod }, duree);
  },
  // CRB 070 l.203 ; LDB 46 l.75
  fortuneCorruptrice: (o, { target, ctx, cat, sujets, appliquer, emettre }) => {
    const fait = o.points === undefined ? undefined : ecrireLaReserve(target, 'fortune', formuleDuCtx(o.points, sujets, ctx), cat);
    if (fait === null) return;
    target.activeEffects = target.activeEffects ?? [];
    target.activeEffects.push({ label: nomDeSource(ctx), bonus: 0, duration: { scale: 'permanent' }, fortuneCorruptrice: true, ...(fait ? { grantedFortune: fait.valeur } : {}) });
    if (fait) emettre(target, fait);
    appliquer(fait ? { ...o, points: fait.valeur } : { op: 'fortuneCorruptrice' });
  },
  ignoreAnimosity: (o, { target, ctx }) => {
    target.activeEffects = target.activeEffects ?? [];
    target.activeEffects.push({
      label: nomDeSource(ctx), bonus: 0,
      duration: durationFromCtx(ctx),
      ignoreAnimosity: o.psychTypes ?? true,
    });
  },
} satisfies Partial<JoueursDOps>;
