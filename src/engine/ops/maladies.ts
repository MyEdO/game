
import { EFFET_D_IVRESSE, boire, retirerLIvresse } from '../drunkenness';
import { slBonus } from '../formule';
import { blessDiseaseDuration, cureDiseases, maladieABenir } from '../rest';
import { nomDeSource, sourceDuLot } from '../faits';
import {
  aggravateDiseaseSymptom,
  attenuateDiseaseSymptom,
  contractDiseaseOnce,
  grantDiseaseSymptom,
  muerLaMaladie,
  prendreLeRemede,
  revenirParPalier,
  suspendSymptom,
} from '../disease';
import { exposeeParSaSource, exposerALaMaladie } from '../expositionDeMaladie';
import { desDeclaresDe } from '../faitsDOp';
import { abregerLaConvalescence, lesionAAbreger } from '../trauma';
import { dayIndex } from '../clock';
import { DIFFICULTY_LADDER } from '../tests';
import { garanti } from '../../lib/garanti';
import { infectionsDePlaie, panserLaPlaie, traiterUneInfectionDePlaie } from '../plaiesOuvertes';
import { mangerUnePortion } from '../provisions';
import { groupesDe } from '../groups';
import { entreeSansObjet } from './sansObjet';
import { durationFromCtx, dureePortee, sansDuree, sourceDuCtx } from './contexte';
import { entreeDe } from '../../data/schemas/catalogue/catalogue';
import { choixDeLArg } from '../../data/schemas/grammaire/reference';
import type { ActiveEffect } from '../types';
import type { JoueursDOps } from './application';

/** Les maladies, leurs symptômes, l'ivresse et la nourriture. */
export const OPS_DES_MALADIES = {
  retirerLIvresse: (_o, { target, cat, sortie }) => {
    retirerLIvresse(target, sortie, cat);
  },
  cureDisease: (o, { target, ctx, cat, sortie }) => {
    const n = Math.max(0, (o.count ?? 1) + slBonus(ctx, o.countParDR));
    sortie.push(...cureDiseases(target, n, o.disease?.id, sourceDuLot(ctx), cat, o.saufMagiques));
  },
  remedeDeMaladie: (o, { target, appliquer }) => {
    if (prendreLeRemede(target, o.disease.id, o.evite)) appliquer(o);
  },
  muerLaMaladie: (o, { target, cat, absorber }) => {
    absorber(muerLaMaladie(target, o.disease.id, o.into.id, cat));
  },
  reduceDiseaseDays: (o, { target, ctx, cat, absorber, lecteurDe }, rang) => {
    // LDB 41 l.84 ; MSRC 10 l.91, l.141
    const declares = desDeclaresDe(o, target, ctx);
    const days = (declares.length ? lecteurDe(rang, declares)('jours') : (o.jours ?? 1)) + slBonus(ctx, o.joursParDR);
    absorber(blessDiseaseDuration(target, maladieABenir(target, { disease: o.disease?.id, once: o.oncePerDisease }, cat)!, days, o.oncePerDisease));
  },
  convalescenceAbregee: (o, { target, absorber }) => {
    absorber(abregerLaConvalescence(target, lesionAAbreger(target, o.lesions)!, o.jours));
  },
  guerisonDuJour: (o, { target, ctx, appliquer }) => {
    const { op: _op, ...gain } = o;
    const jour = dayIndex(garanti(ctx.now, 'guerisonDuJour', 'horloge du contexte'));
    const deja = target.guerisonDuJour?.jour === jour ? target.guerisonDuJour : undefined;
    const difficulty = DIFFICULTY_LADDER.find((d) => d === deja?.difficulty || d === gain.difficulty);
    target.guerisonDuJour = { ...deja, jour, ...gain, ...(difficulty ? { difficulty } : {}) };
    appliquer(o);
  },
  preventInfection: (o, { target, appliquer, absorber }) => {
    absorber(panserLaPlaie(target)); // CRB 038 l.31
    target.woundDressed = true; // LDB 09 l.260
    appliquer(o);
  },
  nourrir: (o, { target, cat, absorber }) => {
    absorber(mangerUnePortion(target, !!o.enCas, cat));
  },
  exposeDisease: (o, { target, ctx, cat, malSansPrise }) => {
    // SILENCIEUX : l'exposition se résout au bilan de fin de combat, hors combat par `ouvrirLesContagions`, ou à minuit
    // quand la maladie s'expose au jour (`testsDeFinDeJour`).
    if (malSansPrise() || choixDeLArg(o.disease.id)) return;
    target.diseaseExposure = exposerALaMaladie(target.diseaseExposure, exposeeParSaSource(o, ctx.caster, cat), ctx.caster && ctx.caster.id !== target.id ? { groupes: groupesDe(ctx.caster, cat), traits: (ctx.caster.traits ?? []).map((tr) => tr.id) } : undefined);
  },
  contractDisease: (o, { target, ctx, cat, sortie, subiDeMagie, malSansPrise, absorber }) => {
    // LDB 20 l.27 ; EDOC 052 l.45, l.75
    const malade = o.parLAuteur ? ctx.caster : target;
    const maladie = o.disease?.id ?? target.diseases?.find((d) => d.phase !== 'sequelle')?.id;
    if (!malade || maladie === undefined) return;
    if (malade === target && malSansPrise()) { sortie.push(entreeSansObjet(target, { op: 'contractDisease', maladie, cause: 'immunise' })); return; }
    const deja = new Set(target.diseases);
    absorber(contractDiseaseOnce(malade, maladie, garanti(ctx.onTempsDeMaladie, maladie, 'ouvreur du temps de la maladie (`OpsCtx.onTempsDeMaladie`)'), o, cat));
    if (subiDeMagie() || ctx.source?.kind === 'sort' || ctx.source?.kind === 'priere') for (const d of target.diseases ?? []) if (d.id === maladie && !deja.has(d)) d.magique = true;
  },
  diseaseTestMod: (o, { target, ctx, appliquer }) => {
    const duree = durationFromCtx(ctx);
    // LDB 72 l.28 ; sommé par `diseaseTestModLines` (engine/disease).
    target.activeEffects = target.activeEffects ?? [];
    target.activeEffects.push({
      label: nomDeSource(ctx), bonus: 0,
      duration: duree,
      diseaseTestMod: { amount: o.amount, ...(o.diseases?.length ? { diseases: o.diseases } : {}), ...(o.transmise ? { transmise: o.transmise } : {}) },
    });
    appliquer(o, duree);
  },
  suppressSymptom: (o, { target, ctx, cat, sujets, appliquer, absorber }) => {
    // CRB 038 l.31 ; CRB 039 l.175+207 ; CRB 097 l.37
    if (infectionsDePlaie(target) && entreeDe('symptoms', o.symptom.id, cat)?.capabilities?.infectionDePlaie) {
      absorber(traiterUneInfectionDePlaie(target));
      return;
    }
    // LDB 72 l.28 ; lu par `symptomSuppressed`, levé à l'expiration de l'effet.
    const duree = o.durationRounds === undefined ? durationFromCtx(ctx) : dureePortee(o, ctx, sujets);
    suspendSymptom(target, o.symptom.id, duree, nomDeSource(ctx));
    if (o.retourParPalier && duree.scale === 'rounds') revenirParPalier(target, o.symptom.id, duree.left, nomDeSource(ctx));
    appliquer(sansDuree(o), duree);
  },
  aggravateSymptom: (o, { target, ctx, sortie, absorber, imbrique, applyOps }) => {
    // EDOC 052 l.57-61
    if (aggravateDiseaseSymptom(target, o, sourceDuLot(ctx), sortie) === 'deja' && o.sinon?.length) absorber(applyOps(target, o.sinon, imbrique()));
  },
  attenuateSymptom: (o, { target, ctx, appliquer, absorber, imbrique, applyOps }) => {
    // LDB 20 l.153
    const duree = durationFromCtx(ctx);
    const issue = attenuateDiseaseSymptom(target, o.disease.id, o.symptom.id, duree, nomDeSource(ctx));
    const { sinon: _echelonSuivant, ...attenuation } = o;
    if (issue === 'bouge') appliquer(attenuation, duree);
    else if (issue === 'deja' && o.sinon?.length) absorber(applyOps(target, o.sinon, imbrique()));
  },
  grantSymptom: (o, { target, ctx, sujets, appliquer, malSansPrise, absorber }) => {
    if (o.disease) {
      absorber(grantDiseaseSymptom(target, { ...o, disease: o.disease }, sourceDuLot(ctx)));
      return;
    }
    if (malSansPrise()) return;
    // CRB 040 l.7 ; CRB 039 l.197
    const duree = dureePortee(o, ctx, sujets);
    const origine = sourceDuCtx(ctx);
    const memeOrigine = (e: ActiveEffect) => e.grantedSymptom?.symptom === o.symptom.id && e.source?.kind === origine?.kind && e.source?.id === origine?.id;
    if ((target.activeEffects ?? []).some(memeOrigine)) return;
    target.activeEffects = [...(target.activeEffects ?? []), {
      label: nomDeSource(ctx), bonus: 0, duration: duree,
      grantedSymptom: { symptom: o.symptom.id, ...(o.gravite ? { gravite: o.gravite } : {}) },
    }];
    appliquer(sansDuree(o), duree);
  },
  intoxicate: (o, { target, ctx, cat, sujets, sortie, absorber, imbrique, lecteurDe, applyOps }, rang) => {
    // LDB 09 l.473 ; CRB 028 l.212-214
    const de = lecteurDe(rang, desDeclaresDe(o, target, ctx));
    const duree = o.ivre || o.durationMinutes !== undefined || o.durationHours !== undefined ? dureePortee(o, ctx, sujets) : undefined;
    const bu = boire(target, o, { sl: ctx.issue?.sl, now: ctx.now, de: () => de('ivresse'), duree }, sortie, cat);
    if (!bu) return;
    // Les ops de la rangée tirée et `tantQuIvre`, sous l'échéance de l'effet d'ivresse et marquées comme lui.
    const sousIvresse = [...bu.ops, ...(o.tantQuIvre ?? [])];
    const echeance = bu.duree.scale === 'clock' ? { defaultUntilTime: bu.duree.until } : { defaultUntilTime: undefined };
    if (sousIvresse.length) absorber(applyOps(target, sousIvresse, imbrique({ effectId: EFFET_D_IVRESSE, defaultDurationRounds: undefined, ...echeance })));
  },
} satisfies Partial<JoueursDOps>;
