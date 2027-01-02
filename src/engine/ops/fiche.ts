
import { type Duration, jusquALaFinDuTourDe, jusquAuDebutDuProchainTourDe } from '../duration';
import { chargeDuTrait, dureeDeclaree, durationFromCtx, durationFromOp, formuleDuCtx, poserUnPorteur, quantiteDuCtx, sansDuree } from './contexte';
import { type Applique, nomDeSource, sourceDuLot } from '../faits';
import type { ActiveEffect } from '../types';
import { caracHorsDuPool, effectPool, effectiveChar, modEntreBornes } from '../characteristics';
import { EFFET_DU_RABAIS_D_INTERMEDE, applyActiveEffect } from '../effetsActifs';
import { slBonus } from '../formule';
import { POINTS_ACCORDES, ecrireLaReserve, varierCeQueDitLaDonnee } from '../talentEffects';
import { ciblesTombees, cleDeDe, desDeclaresDe, sousVueDesDes, viseLeGroupe } from '../faitsDOp';
import { estOpAChoix, resoudreLeChoixDOp } from '../opAChoix';
import { choixDuTrait, tablesDuTirage, traitsOctroyes } from '../traitOctroye';
import { grantTrait, removeGrantedTrait, sameInstance, surLesIndicesPropres, traitsAccordesPar } from '../grantedTraits';
import { recomputeLoadout, talentAltereLesArmes } from '../items/armesDuPorteur';
import { effetActif, hasCondition, removeActiveEffects } from '../conditions';
import { acquerirTalent, refKey } from '../careerSlots';
import { entreeSansObjet, passifPose, talentDuContrecoup } from './sansObjet';
import { suspendSource } from '../suspension';
import { jouerLOpDeJauge } from '../faitsDeJauge';
import { perdreDeLaCaracteristique } from '../pertesDeCaracteristique';
import { acquisAPerdre, acquisDesigne, acquisTires, choixDesAcquis, designation, oterLAcquis, recevoirLAcquis } from '../acquisPerdus';
import { garanti } from '../../lib/garanti';
import type { GameOp, OpPassive } from '../../data/schemas/grammaire/mecanique/typesDesOps';
import { effectiveMovement } from '../encumbrance';
import type { ApplicationDOps, JoueursDOps } from './application';
import { ciblePsyLue, enversDeLaCible, individuDe } from '../psych/ciblage';

/** Pose sur la cible un effet qui porte le passif `o` le temps du contexte. MyEdO/game#5215 */
const porterLePassif = (o: Extract<OpPassive, { op: 'decalageDeSite' | 'trouvaillesAuMaximum' | 'coursMajore' }>, { target, ctx, appliquer }: ApplicationDOps): void => {
  poserUnPorteur(target, { passive: [structuredClone(o)] }, ctx);
  appliquer(o, durationFromCtx(ctx));
};

/** Les Caractéristiques, Compétences, Talents, Traits et réserves de la fiche. */
export const OPS_DE_LA_FICHE = {
  quitterLeGroupe: (_o, { target }) => {
    target.retraite = true;
  },
  charMod: (o, { target, ctx, cat, sujets, source, appliquer, absorber, blessuresAuTotal }) => {
    const dur: Duration = o.pourLaProchaineAventure ? { scale: 'adventure' } : durationFromOp(o, ctx, sujets);
    const pertes: Applique = [];
    const { min, max, plus = 0, ...charge } = sansDuree(o);
    const effet: ActiveEffect = {
      label: nomDeSource(ctx), characteristic: o.characteristic, bonus: 0, duration: dur,
      ...(blessuresAuTotal ? { blessuresAuTotal } : {}),
      ...(ctx.sourceSpell ? { spell: ctx.sourceSpell } : {}),
      ...(ctx.sourceSpellId ? { sourceSpellId: ctx.sourceSpellId } : {}),
      ...(ctx.lancement ? { lancement: ctx.lancement } : {}),
      ...(source ? { source } : {}),
    };
    const mod = modEntreBornes(formuleDuCtx(o.mod, sujets, ctx) + formuleDuCtx(plus, sujets, ctx), { min, max }, caracHorsDuPool(target, o.characteristic, effectPool(effet, cat), cat));
    applyActiveEffect(target, { ...effet, bonus: mod }, pertes, cat, o.sansCumul);
    appliquer({ ...charge, mod }, dur);
    absorber(pertes);
  },
  gainResource: (o, { target, ctx, cat, emettre, dureeDuFait }) => {
    // `amount` négatif = RETRAIT (VDM 78 l.56). Seul le COMPTEUR porte un plancher (0) ; l'argument
    // de l'op n'en porte pas — le neutraliser rendrait un retrait indistinguable d'un no-op.
    const n = o.amount + slBonus(ctx, o.parDR);
    if ((o.jusquAuDebutDuProchainTour || o.finDeRencontre) && ctx.round === undefined) return;
    const accorde = n > 0 && (o.temporary || o.jusquAuDebutDuProchainTour || o.finDeRencontre) ? POINTS_ACCORDES[o.resource] : undefined;
    if (!accorde) return varierCeQueDitLaDonnee(target, o.resource, n, cat).forEach((fait) => emettre(target, fait));
    const fait = ecrireLaReserve(target, o.resource, n, cat);
    if (!fait) return;
    const duree: Duration = o.temporary ? durationFromCtx(ctx)
      : o.jusquAuDebutDuProchainTour ? jusquAuDebutDuProchainTourDe(target.id) : { scale: 'permanent' };
    target.activeEffects = target.activeEffects ?? [];
    target.activeEffects.push({
      label: nomDeSource(ctx), bonus: 0, duration: duree, [accorde]: n,
      ...(o.finDeRencontre ? { finDeRencontre: true } : {}),
    });
    emettre(target, { ...fait, ...dureeDuFait(o.finDeRencontre ? undefined : duree) });
  },
  identiteDEmprunt: (o, { target, ctx, appliquer }) => {
    const { statut, region } = o;
    if (!statut) throw new Error('identiteDEmprunt : le Statut de l’identité se choisit à la composition (`flowDeLActivite`).');
    const duree: Duration = o.pourLaProchaineAventure ? { scale: 'adventure' } : durationFromCtx(ctx);
    target.activeEffects = [...(target.activeEffects ?? []), { label: nomDeSource(ctx), bonus: 0, duration: duree, identite: { statut, ...(region === undefined ? {} : { region }) } }];
    appliquer(o, duree);
  },
  statusMod: (o, { target, ctx, sujets, appliquer }) => {
    const amount = formuleDuCtx(o.amount, sujets, ctx) + slBonus(ctx, o.parDR);
    if (amount === 0 && !o.plancher) return;
    const duree: Duration = o.pourLaProchaineAventure && o.durationDays == null ? { scale: 'adventure' } : durationFromOp(o, ctx, sujets);
    const { parDR: _parDR, ...charge } = sansDuree(o);
    const { pourLaProchaineAventure: _aventure, ...passif } = { ...charge, amount };
    target.activeEffects = target.activeEffects ?? [];
    target.activeEffects.push({ label: nomDeSource(ctx), bonus: 0, duration: duree, passive: [structuredClone(passif)] });
    appliquer({ ...charge, amount }, duree);
  },
  grantTrait: (o, { target, ctx, cat, ref, sujets, source, appliquer, lecteurDe }, rang) => {
    if (!viseLeGroupe(o, target, cat)) return; // « les Mort-vivant/Démoniaque gagnent Instable » (Bannissement)
    if (estOpAChoix(o) && ctx.onChoixDOp?.(target, o, choixDuTrait(o.trait.id, target, cat), ctx)) return;
    const duree = o.pourLaProchaineAventure ? { scale: 'adventure' as const } : dureeDeclaree(o, ctx, sujets, durationFromCtx(ctx));
    for (const inst of traitsOctroyes(o, { lanceur: ref, porteur: target, cibles: ciblesTombees(tablesDuTirage(o), lecteurDe(rang, desDeclaresDe(o, target, ctx)), cat), issue: ctx.issue, drDIncantation: ctx.drDIncantation, jetDeLAuteur: ctx.jetDeLAuteur, drDOption: ctx.drDOption, src: source }, cat)) {
      const accorde = grantTrait(target, inst, ctx.idNeuf, cat);
      target.activeEffects = target.activeEffects ?? [];
      target.activeEffects.push({
        label: nomDeSource(ctx), bonus: 0,
        duration: { ...duree },
        grantedTrait: structuredClone(accorde), ...(o.remplace ? { traitRemplace: true } : {}), ...(o.finDeRencontre ? { finDeRencontre: true } : {}),
      });
      appliquer({ op: 'grantTrait', trait: { ...chargeDuTrait(inst), id: o.trait.id } }, duree);
    }
  },
  indiceMod: (o, { target, ctx, cat, sujets, appliquer }) => {
    const duree = durationFromOp(o, ctx, sujets);
    const borne = { ...(o.max !== undefined ? { max: o.max } : {}), ...(o.min !== undefined ? { min: o.min } : {}) };
    const amount = formuleDuCtx(o.amount, sujets, ctx);
    surLesIndicesPropres(target, cat, () => {
      (target.activeEffects ??= []).push({ label: nomDeSource(ctx), bonus: 0, duration: duree, indiceMod: { trait: o.trait.id, amount, ...borne } });
    });
    if (target.items?.length) recomputeLoadout(target, cat);
    appliquer({ op: 'indiceMod', trait: o.trait, amount, ...borne }, duree);
  },
  removeTrait: (o, { target, cat, source, sortie, emettre, sur }) => {
    // Les instances que CETTE source a accordées (`traitsAccordesPar`), le natif et l'octroi d'un tiers
    // restant intacts (EDOC 084 l.166 ; LDB 226). Une instance à effet porteur part avec lui
    // (`removeActiveEffects`) ; un octroi permanent se retire seul.
    const accordes = surLesIndicesPropres(target, cat, () => {
      const siens = traitsAccordesPar(target, o.trait.id, source);
      const permanents = [...siens];
      const porteurs = (target.activeEffects ?? []).filter((e) => {
        const i = e.grantedTrait ? permanents.findIndex((g) => sameInstance(e.grantedTrait!, g)) : -1;
        if (i >= 0) permanents.splice(i, 1);
        return i >= 0;
      });
      for (const g of permanents) removeGrantedTrait(target, g, cat);
      removeActiveEffects(target, (e) => porteurs.includes(e), sortie, cat);
      return siens;
    });
    for (const g of accordes) emettre(target, { genre: 'effet', ...sur(target), op: { op: 'grantTrait', trait: { ...chargeDuTrait(g), id: o.trait.id } }, valeur: -1 });
  },
  grantTalent: (o, { target, ctx, cat, sujets, sortie, appliquer }) => {
    const dur: Duration = o.pourLaProchaineAventure ? { scale: 'adventure' } : o.jusquALaFinDuTourDuPorteur ? jusquALaFinDuTourDe(target.id) : durationFromOp(o, ctx, sujets);
    // Octroi SANS échéance (VDM 10 l.239) : acquisition structurelle, `acquerirTalent` (engine/careerSlots.ts).
    const { enPlus: _enPlus, parDR, ...octroi } = o;
    const enPlus = o.enPlus === undefined && !parDR ? undefined : formuleDuCtx(o.enPlus ?? 0, sujets, ctx) + quantiteDuCtx(parDR, sujets, ctx);
    if (enPlus !== undefined && enPlus <= 0) return;
    const accordee = enPlus === undefined ? octroi : { ...octroi, enPlus };
    const cible = o.talent.spec === undefined ? undefined : ciblePsyLue(o.talent.spec, cat);
    if (dur.scale === 'permanent' && !enPlus && !o.contexte) {
      const acquis = acquerirTalent(target, o.talent, cat);
      if (acquis) appliquer(sansDuree(accordee));
      else sortie.push(entreeSansObjet(target, { op: 'grantTalent', talent: o.talent }));
      if (acquis && talentAltereLesArmes(o.talent.id, cat)) recomputeLoadout(target, cat);
      return;
    }
    const accorde = { talentId: o.talent.id, ...(o.talent.spec ? { spec: o.talent.spec } : {}), ...(enPlus ? { enPlus } : {}), ...(o.contexte ? { contexte: o.contexte } : {}) };
    target.activeEffects = target.activeEffects ?? [];
    if (dur.scale === 'permanent' && !ctx.lancement && target.activeEffects.some((e) => e.duration.scale === 'permanent' && e.grantedTalent && refKey(e.grantedTalent.talentId, e.grantedTalent.spec) === refKey(accorde.talentId, accorde.spec) && (e.grantedTalent.enPlus ?? 0) >= (accorde.enPlus ?? 0))) {
      sortie.push(entreeSansObjet(target, { op: 'grantTalent', talent: o.talent }));
      return;
    }
    target.activeEffects.push({
      label: nomDeSource(ctx), bonus: 0,
      duration: dur,
      grantedTalent: accorde,
    });
    if (talentAltereLesArmes(accorde.talentId, cat)) recomputeLoadout(target, cat);
    const envers = enversDeLaCible(cible, ctx.nomDIndividu).envers;
    const dite = cible !== undefined && individuDe(cible) !== undefined ? { ...accordee, talent: { id: o.talent.id } } : accordee;
    appliquer(sansDuree(dite), dur.scale === 'permanent' ? undefined : dur, undefined, envers);
  },
  suppressTalents: (o, { target, ctx, cat, sujets, appliquer }) => {
    const duree: Duration = o.sansEcheance ? { scale: 'permanent' } : durationFromOp(o, ctx, sujets);
    if (o.talents === 'tous') { // LDB 51 l.49
      suspendSource(target, { category: 'talents' }, duree, nomDeSource(ctx));
      appliquer({ op: 'suppressTalents', talents: 'tous' }, duree);
      return;
    }
    const duSort = talentDuContrecoup(target, ctx, cat);
    const talents = o.talents ?? (duSort ? [{ id: duSort }] : []);
    if (!talents.length) return;
    for (const talent of talents) suspendSource(target, { category: 'talents', id: talent.id }, duree, nomDeSource(ctx));
    appliquer({ op: 'suppressTalents', talents }, duree);
  },
  jauge: (o, { target, ctx, cat, sortie, lecteurDe }, rang) => {
    const { portees, entrees, sansObjet } = jouerLOpDeJauge(target, target.jauges, o, { now: ctx.now, lancer: () => lecteurDe(rang, desDeclaresDe(o, target, ctx))('jauge'), valeurDe: (f) => formuleDuCtx(f, { ref: ctx.caster ?? target, cible: target }, ctx), source: sourceDuLot(ctx), cat });
    target.jauges = portees;
    sortie.push(...(sansObjet ? [entreeSansObjet(target, sansObjet)] : entrees));
  },
  attrMod: (o, { target, ctx, sujets, appliquer, varierLAttribut, absorber }) => {
    // EXÉCUTABLE (Bonnet de fou « +4 Blessures », LDB 71 l.20) : effet actif `attrMods`, lu par le
    // calcul du max concerné (wounds → effectiveMaxWounds ; fortune → fortuneMax ;
    // resolve → resolveMax). Destin/Résilience exclus de l'union `attr` (#292, ci-dessus).
    const n = formuleDuCtx(o.mod, sujets, ctx);
    if (!n) return;
    const duree: Duration = o.pourLaProchaineAventure ? { scale: 'adventure' } : durationFromCtx(ctx);
    const pertes = varierLAttribut(target, o.attr, n, duree, 'finDeRencontre' in o && o.finDeRencontre ? { finDeRencontre: true } : {});
    appliquer({ ...o, mod: n }, duree);
    absorber(pertes);
  },
  charDamage: (o, { target, ctx, cat, sujets, absorber }) => {
    // Perte PERMANENTE de Caractéristique (Vers de carie, MSRC 55 l.31-40), jamais sous 0 au profil (`caracDeProfil`).
    absorber(perdreDeLaCaracteristique(target, { ...o, amount: Math.max(0, formuleDuCtx(o.amount, sujets, ctx)) }, sourceDuLot(ctx), cat));
  },
  perdreUnAcquis: (o, { target, ctx, cat, sortie, appliquer, lecteurDe, applyOps }, rang) => {
    if (estOpAChoix(o)) {
      const options = choixDesAcquis(acquisAPerdre(target, o, cat), cat);
      if (options.length) {
        if (!ctx.onChoixDOp?.(target, o, options, ctx)) sortie.push(...applyOps(target, [resoudreLeChoixDOp(o, options[0].key, cat)], ctx));
        return;
      }
      if (o.aDefaut) sortie.push(...applyOps(target, [o.aDefaut], { ...ctx, des: sousVueDesDes(ctx.des, cleDeDe(rang, 'defaut')) }));
      return;
    }
    const designe = acquisDesigne(o);
    const perdus = designe ? [designe] : acquisTires(target, o, ctx, (i) => lecteurDe(rang, desDeclaresDe(o, target, ctx))(`acquis${i}`), cat);
    for (const acquis of perdus) {
      const augmentations = oterLAcquis(target, acquis, !!o.aNu);
      appliquer({ op: 'perdreUnAcquis', parmi: [acquis.sorte], ...(o.aNu ? { aNu: true } : {}), ...designation(acquis) });
      if (o.ouvreALAuteur && ctx.caster && ctx.caster !== target) recevoirLAcquis(ctx.caster, acquis, augmentations, nomDeSource(ctx), cat);
    }
  },
  copierCaracteristique: (o, { target, ctx, cat, ref, appliquer, absorber, imbrique, applyOps }) => {
    if (o.contre) {
      const cible = garanti(ctx.victime, o.op, 'cible du Sort (`OpsCtx.victime`)');
      absorber(applyOps(target, o.characteristics.map((characteristic): GameOp => ({
        op: 'testMod', characteristic, amount: effectiveChar(cible, characteristic, cat) - effectiveChar(target, characteristic, cat), when: { kind: 'interlocuteur', cibleDuSort: true },
      })), imbrique({})));
      return;
    }
    for (const c of o.characteristics) target.characteristics[c] = ref.characteristics[c];
    appliquer(o);
  },
  competenceALaPlace: (o, { target, ctx, cat, appliquer }) => {
    const tantQueEtat = o.characteristic && o.tests[0].etat?.id; // LDB 48 l.351
    if (tantQueEtat && !hasCondition(target, tantQueEtat, cat)) return;
    const duree = tantQueEtat ? { scale: 'permanent' as const } : durationFromCtx(ctx);
    poserUnPorteur(target, { passive: [o], ...(tantQueEtat ? { tantQueEtat } : {}) }, ctx, duree);
    appliquer(o, duree);
  },
  decalageDeSite: porterLePassif,
  trouvaillesAuMaximum: porterLePassif,
  coursMajore: porterLePassif,
  skillMod: (o, { target, ctx, cat, appliquer }) => {
    const duree: Duration = o.pourLaProchaineAventure ? { scale: 'adventure' } : durationFromCtx(ctx);
    const { plus: _plus, ...pose } = passifPose(o, target, cat);
    target.activeEffects = target.activeEffects ?? [];
    target.activeEffects.push({
      label: nomDeSource(ctx), bonus: 0,
      duration: duree,
      passive: [pose],
    });
    appliquer(pose, duree);
  },
  // +DR temporisé à une Compétence / une Caractéristique (chansons de marin, MDG 41 l.81/85) :
  // porté par `ActiveEffect.drBonus`, lu par `skillDRBonusLines`/`charDRBonusOf`.
  skillDRBonus: (o, { target, ctx, sujets, appliquer }) => {
    const duree: Duration = 'pourLaProchaineAventure' in o && o.pourLaProchaineAventure ? { scale: 'adventure' } : durationFromOp(o, ctx, sujets);
    const bonus = formuleDuCtx(o.bonus, sujets, ctx);
    target.activeEffects = target.activeEffects ?? [];
    // MDG 50 l.37-39
    if ('crewTestType' in o && o.crewTestType) target.activeEffects.push({ label: nomDeSource(ctx), bonus: 0, duration: duree, passive: [{ op: 'skillDRBonus', crewTestType: o.crewTestType, bonus }] });
    else target.activeEffects.push({
      label: nomDeSource(ctx), bonus: 0, duration: duree,
      drBonus: [{ skill: o.skill ? structuredClone(o.skill) : undefined, ...('domain' in o && o.domain ? { domaine: o.domain.id } : {}), ...('chaosMagic' in o && o.chaosMagic ? { chaosMagic: true } : {}), ...('milieux' in o && o.milieux ? { milieux: [...o.milieux] } : {}), ...('contexte' in o && o.contexte ? { contexte: o.contexte } : {}), ...('surReussite' in o && o.surReussite ? { surReussite: true } : {}), bonus }],
    });
    appliquer({ ...sansDuree(o), bonus }, duree);
  },
  charDRBonus: (o, { target, ctx, sujets, appliquer }) => {
    const duree: Duration = o.pourLaProchaineAventure ? { scale: 'adventure' } : durationFromOp(o, ctx, sujets);
    const bonus = formuleDuCtx(o.bonus, sujets, ctx);
    target.activeEffects = target.activeEffects ?? [];
    target.activeEffects.push({
      label: nomDeSource(ctx), bonus: 0, duration: duree,
      drBonus: [{ characteristic: o.characteristic, bonus, ...(o.testBrut ? { testBrut: true } : {}), ...(o.surReussite ? { surReussite: true } : {}) }],
      ...(o.dansLAire && ctx.aire ? { aire: ctx.aire } : {}),
    });
    appliquer({ ...sansDuree(o), bonus }, duree);
  },
  // CRB 047 l.77
  chanceInterdite: (o, { target, ctx, appliquer }) => {
    const duree: Duration = o.pourLaProchaineAventure ? { scale: 'adventure' } : durationFromCtx(ctx);
    target.activeEffects = target.activeEffects ?? [];
    target.activeEffects.push({ label: nomDeSource(ctx), bonus: 0, duration: duree, chanceInterdite: o.characteristic ?? 'toute' });
    appliquer(o, duree);
  },
  // CRB 047 l.41
  rabaisDIntermede: (_o, { target, ctx, cat, sortie }) => {
    if (!effetActif(target, EFFET_DU_RABAIS_D_INTERMEDE)) {
      applyActiveEffect(target, {
        label: nomDeSource(ctx),
        effectId: EFFET_DU_RABAIS_D_INTERMEDE,
        bonus: 0,
        duration: { scale: 'permanent' },
      }, sortie, cat);
    }
  },
  // CRB 070 l.206 ; CRB 065 l.67 ; LDB 46 l.79
  regainDeFortune: (o, { target, ctx, appliquer }) => {
    const duree: Duration = { scale: o.jusqua === 'intermedeOuTrahison' ? 'adventure' : 'permanent' };
    target.activeEffects = target.activeEffects ?? [];
    target.activeEffects.push({ label: nomDeSource(ctx), bonus: 0, duration: duree, regainDeFortune: { ...(o.rendTout ? { rendTout: true } : { plafond: o.plafond }), jusqua: o.jusqua } });
    appliquer(o, duree);
  },
  // Lustria 86 l.82
  competenceDeBase: (o, { target, ctx, appliquer }) => {
    const duree: Duration = o.pourLaProchaineAventure ? { scale: 'adventure' } : durationFromCtx(ctx);
    target.activeEffects = target.activeEffects ?? [];
    target.activeEffects.push({ label: nomDeSource(ctx), bonus: 0, duration: duree, passive: [o] });
    appliquer(o, duree);
  },
  // Modificateur aux Tests INDIVIDUELS d'un Test d'équipage (« Naviguons tous ensemble », MDG 41 l.77).
  crewTestMod: (o, { target, ctx, appliquer }) => {
    const duree = durationFromCtx(ctx);
    target.activeEffects = target.activeEffects ?? [];
    target.activeEffects.push({
      label: nomDeSource(ctx), bonus: 0, duration: duree,
      crewTestMod: o.mod,
    });
    appliquer(o, duree);
  },
  moveScale: (o, { target, ctx, sujets, appliquer }) => {
    const duree = o.jusquALaFinDuTourDuPorteur ? jusquALaFinDuTourDe(target.id) : durationFromOp(o, ctx, sujets);
    target.activeEffects = target.activeEffects ?? [];
    target.activeEffects.push({
      label: nomDeSource(ctx), bonus: 0,
      duration: duree,
      passive: [sansDuree(o)],
    });
    appliquer(sansDuree(o), duree);
  },
  moveMod: (o, { target, ctx, cat, sujets, source, sortie, appliquer }) => {
    const duree = durationFromCtx(ctx);
    const brut = formuleDuCtx(o.mod, sujets, ctx) + slBonus(ctx, o.parDR);
    if (o.sansCumul) removeActiveEffects(target, (e) => e.source?.kind === source?.kind && e.source?.id === source?.id && !!e.passive?.some((p) => p.op === 'moveMod'), sortie, cat);
    const mod = o.max === undefined ? brut : modEntreBornes(brut, { max: o.max }, effectiveMovement(target, cat));
    target.activeEffects = target.activeEffects ?? [];
    target.activeEffects.push({
      label: nomDeSource(ctx), bonus: 0,
      duration: duree,
      passive: [{ op: 'moveMod', mod }],
    });
    const { parDR: _parDR, max: _plafond, sansCumul: _remplace, ...charge } = o;
    appliquer({ ...charge, mod }, duree);
  },
  teamCommander: (o, { target }) => {
    // Le chef passe en dernier de `commandePar` ; chaque capacité de chef revalide le sien à chaque lecture
    // (`effectiveCommander`). AA 86 l.29-35 ; CRB 021 l.720
    target.commandePar = [...(target.commandePar ?? []).filter((id) => id !== o.commanderId), o.commanderId];
  },
} satisfies Partial<JoueursDOps>;
