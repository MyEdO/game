
import {
  type OpDeLOccupant,
  chuteDe,
  distanceDuCtx,
  duMemeLancement,
  durationFromCtx,
  durationFromOp,
  dureeDeclaree,
  formuleDuCtx,
  minutesDHorloge,
  nombreParDR,
  poserUnPorteur,
  sansDuree,
  traceDuLancement,
  rayonDeGarde,
} from './contexte';
import type { ApplicationDOps, JoueursDOps, OpDe } from './application';
import { nomDeSource } from '../faits';
import { SUR_PLACE, estOpAChoix } from '../opAChoix';
import { capsAuChoix } from './sansObjet';
import { t } from '../../i18n';
import { DIR8_ORDER } from '../../geometry/dir8';
import { desDeclaresDe } from '../faitsDOp';
import { objetsMagiques } from '../items/inventaire';
import { entreeDeDonnee } from '../journal';
import { nomDe } from '../nom';
import { type Duration, jusquALaFinDuTourDe } from '../duration';
import { MINUTES_PER_DAY } from '../clock';
import { altitudeDe } from '../trauma';
import { garanti } from '../../lib/garanti';
import { renvoiDeLObjet } from '../items/connaissance';

const confierALOccupant = (o: OpDeLOccupant, { target, ctx, sortie }: ApplicationDOps) => {
  if (ctx.onOccupant) sortie.push(...ctx.onOccupant(o, target, ctx));
};

type OpQuiConfieUneBete = OpDe<'lierLaBete' | 'naitreLeFamilier' | 'desapprendreLeTrait'>;
const confierLaBete = (o: OpQuiConfieUneBete, { target, ctx, sortie }: ApplicationDOps) => {
  sortie.push(...(ctx.onBetePossedee?.(target, o, ctx) ?? []));
};

/** Ce qu'une op demande au monde : la scène, le déplacement, les invocations, la météo. */
export const OPS_DE_LA_SCENE = {
  remonterEnSurface: (_o, { target, ctx, absorber }) => {
    absorber(ctx.onRemontee?.(target) ?? []);
  },
  soulever: (o, { target, ctx, appliquer }) => {
    const deja = (target.activeEffects ?? []).find((e) => e.souleveDe !== undefined && duMemeLancement(e, ctx));
    const duree = deja?.duration ?? durationFromCtx(ctx);
    const leve = (m: number) => Math.min(m + o.metres, o.max ?? Infinity);
    const metres = leve(deja?.souleveDe ?? 0);
    const suspendu = o.attireA !== undefined && ctx.caster ? { parId: ctx.caster.id, metres: o.attireA }
      : deja?.suspendu && { ...deja.suspendu, metres: leve(deja.suspendu.metres) }; // VDM 27 l.65
    const tantQueEtat = o.tantQueEtat?.id ?? deja?.tantQueEtat;
    target.activeEffects = [...(target.activeEffects ?? []).filter((e) => e !== deja), {
      label: nomDeSource(ctx), bonus: 0, duration: duree, souleveDe: metres, ...traceDuLancement(ctx),
      ...(suspendu ? { suspendu } : {}), ...(tantQueEtat ? { tantQueEtat } : {}), flowAtExpiry: chuteDe(metres),
    }];
    appliquer(o, duree);
  },
  phenomene: (o, { target, ctx, sujets, sortie, appliquer }) => {
    const { op, durationRounds: _rounds, durationHours: _heures, pose: brute, aDemeure, remove, dansJours, voisin, ...portee } = o;
    const pose = brute && { ...brute, dr: brute.dr === undefined ? undefined : formuleDuCtx(brute.dr, sujets, ctx) };
    if (aDemeure) {
      if (!ctx.onPhenomeneADemeure) return;
      const jours = dansJours === undefined ? undefined : Math.max(0, formuleDuCtx(dansJours, sujets, ctx));
      const change = { ...(pose ? { pose } : {}), ...(remove ? { remove } : {}), ...(voisin ? { voisin } : {}) };
      const refus = ctx.onPhenomeneADemeure(change, (jours ?? 0) * MINUTES_PER_DAY, target);
      if (refus.length) sortie.push(...refus);
      else appliquer({ op, aDemeure, ...change, ...(jours === undefined ? {} : { dansJours: jours }) });
      return;
    }
    const duree = durationFromOp(o, ctx, sujets);
    const phenomene = pose ? { ...portee, pose } : portee;
    target.activeEffects = (target.activeEffects ?? []).filter((e) => !(e.phenomene && e.phenomene.auLieu === o.auLieu && ((pose && e.phenomene.pose?.id === pose.id) || (o.circonstance && e.phenomene.circonstance === o.circonstance))));
    target.activeEffects.push({ label: nomDeSource(ctx), bonus: 0, duration: duree, phenomene });
    appliquer({ op, ...phenomene }, duree);
  },
  zone: (o, { target, ctx, sujets, sortie }) => {
    // Zone d'un sort (sans `durationRounds`) : posée par `placeSpellZone`, à la durée du sort (LDB 47 l.15).
    if (o.durationRounds === undefined || !ctx.onZone) return;
    sortie.push(...ctx.onZone(o, formuleDuCtx(o.durationRounds, sujets, ctx), target, ctx));
  },
  summon: (o, { target, ctx, sortie }) => {
    if (ctx.onInvocation) sortie.push(...ctx.onInvocation(o, target, ctx));
  },
  donnerUnOrdre: (o, { target, ctx, sortie }) => {
    sortie.push(...(ctx.onOrdre?.(o, target, ctx) ?? []));
  },
  oups: (_o, { target, ctx, sortie }) => {
    if (ctx.onOups && ctx.jetDeLAuteur) sortie.push(...ctx.onOups(target, ctx.jetDeLAuteur.roll));
  },
  incantationImparfaite: (o, { target, ctx, sortie }) => {
    if (ctx.onImparfaite) sortie.push(...ctx.onImparfaite(o, target, ctx));
  },
  empriseDeLOccupant: confierALOccupant,
  sortDeLOccupant: confierALOccupant,
  push: (o, { target, ctx, sujets, appliquer, absorber, lecteurDe, applyOps }, rang) => {
    if (!ctx.onPoussee) return;
    if (estOpAChoix(o) && ctx.onChoixDOp?.(target, o, [...capsAuChoix(), { key: SUR_PLACE, label: t('incantation.direction.surPlace') }], ctx)) return;
    const direction = o.direction === 'auHasard' ? DIR8_ORDER[lecteurDe(rang, desDeclaresDe(o, target, ctx))('direction') - 1] : o.direction; // VDM 69 l.35
    const poussee = ctx.onPoussee({ ...o, direction }, distanceDuCtx(o, sujets, ctx), target, ctx);
    if (poussee.parcourus > 0) appliquer({ op: 'push', metres: poussee.parcourus });
    // LDB 47 l.477 ; VDM 45 l.230 ; LDB 13 l.159
    if (o.impact && (poussee.heurte === 'obstacle' || (poussee.heurte === 'occupant' && o.impact.personnages))) {
      const degats = o.impact.damage === 'distance' ? poussee.parcourus : formuleDuCtx(o.impact.damage, sujets, ctx);
      absorber(applyOps(target, [{ op: 'wounds', amount: degats, ignoreTB: false, ignoreAP: false, min: 1 }], ctx));
    }
  },
  lierLaBete: confierLaBete,
  naitreLeFamilier: confierLaBete,
  desapprendreLeTrait: confierLaBete,
  concevoir: (_o, { target, ctx, source, sortie }) => {
    target.activeEffects = [...(target.activeEffects ?? []), { label: nomDeSource(ctx), bonus: 0, duration: durationFromCtx(ctx), passive: [{ op: 'concevoir' }], ...(source ? { source } : {}), ...traceDuLancement(ctx) }];
    sortie.push(...(ctx.onConception?.(target) ?? []));
  },
  poserLEtatDuLieu: (o, { target, ctx, sujets, sortie }) => {
    sortie.push(...(ctx.onEtatDuLieu?.(o, Math.max(0, formuleDuCtx(o.duration.n, sujets, ctx)), target) ?? []));
  },
  reveler: (o, { target, ctx, cat, sujets, source, sortie }) => {
    const { quoi } = o;
    if (quoi === 'maladies' || quoi === 'objetsMagiques') {
      const portes = quoi === 'maladies' ? (target.diseases ?? []).map(({ id }) => ({ category: 'maladies', id }))
        : objetsMagiques(target, cat).flatMap((it) => renvoiDeLObjet(it) ?? []);
      for (const cible of portes) sortie.push(entreeDeDonnee(cible, { nature: 'revele', nom: nomDe(target) }));
      return;
    }
    const lu = (n: NonNullable<typeof o.count>, parDR?: typeof o.parDR) => Math.max(0, nombreParDR({ count: n, parDR }, sujets, ctx));
    const deLaZone = (quoi === 'presences' || quoi === 'objets') && o.radiusM === undefined;
    const quantite = deLaZone ? rayonDeGarde(ctx, 'reveler') : lu(o.radiusM ?? o.count ?? 1, quoi === 'mort' ? undefined : o.parDR), nombre = o.count === undefined ? undefined : quoi === 'mort' ? lu(o.count, o.parDR) : o.radiusM === undefined ? quantite : lu(o.count);
    const duree = dureeDeclaree(o, ctx, sujets, durationFromCtx(ctx)), { parDR: _parDR, ...permanente } = sansDuree(o);
    if ((quoi === 'presences' || quoi === 'objets' || quoi === 'passages') && duree.scale !== 'permanent') {
      target.activeEffects = [...(target.activeEffects ?? []), { label: nomDeSource(ctx), bonus: 0, duration: duree, passive: [{ ...structuredClone(permanente), radiusM: quantite }], ...(source ? { source } : {}) }];
    }
    sortie.push(...(ctx.onRevelation?.(target, { ...o, quoi, count: nombre }, quantite, ctx) ?? []));
  },
  bruit: (_o, { target, ctx, sortie }) => {
    sortie.push(...(ctx.onBruit?.(target) ?? []));
  },
  feuDuDecor: (o, { target, ctx, sortie }) => {
    sortie.push(...(ctx.onFeuDuDecor?.(o, target, ctx) ?? []));
  },
  agrandirLeDecor: (o, { target, ctx, sortie }) => {
    sortie.push(...(ctx.onDecorAgrandi?.(o, target) ?? []));
  },
  porteDuDecor: (o, { target, ctx, sujets, sortie }) => {
    sortie.push(...(ctx.onPorteDuDecor?.(o, target, nombreParDR({ count: o.count ?? 1, parDR: o.parDR }, sujets, ctx)) ?? []));
  },
  piegeAlentour: (o, { target, ctx, sortie }) => {
    sortie.push(...(ctx.onPiegeAlentour?.(o, target, ctx) ?? []));
  },
  retirerDuJeu: (o, { target, ctx, sujets, sortie }) => {
    const prochaineIncantation = o.jusqua === 'prochaineIncantation';
    const duree: Duration = prochaineIncantation ? { scale: 'permanent' } : o.jusqua ? jusquALaFinDuTourDe(target.id) : durationFromOp(o, ctx, sujets);
    poserUnPorteur(target, {
      retireDuJeu: { ...(prochaineIncantation ? { prochaineIncantation } : {}), ...(o.siLanceurMort ? { siLanceurMort: o.siLanceurMort } : {}) },
      ...(o.retour ? { flowAtExpiry: o.retour } : {}),
    }, ctx, duree);
    sortie.push(...(ctx.onRetraitDuJeu?.(target, ctx) ?? []));
  },
  deplacerLaZone: (o, { target, ctx, sortie }) => {
    sortie.push(...(ctx.onZoneDeplacee?.(target, ctx, o.entendueAM) ?? []));
  },
  detournerLeSort: (o, { target, ctx, sortie }) => {
    sortie.push(...(ctx.onSortDetourne?.(o, target, ctx) ?? []));
  },
  meteoImposee: (o, { target, ctx, sujets, appliquer }) => {
    const minutes = minutesDHorloge({ durationMinutes: o.minutes, durationHours: o.heures, durationDays: o.jours }, sujets, ctx) ?? 0;
    const { minutes: _minutes, heures: _heures, jours: _jours, ...posee } = o;
    if (ctx.onMeteo?.(target, o, minutes, ctx)) appliquer({ ...posee, ...(minutes % 60 ? { minutes } : { heures: minutes / 60 }) }, { scale: 'clock', until: garanti(ctx.now, o.op, 'heure de jeu') + minutes });
  },
  aLAutreEnSelle: (o, { target, ctx, sortie }) => {
    sortie.push(...(ctx.onCavalier?.(o, target, ctx) ?? []));
  },
  teleport: (o, { target, ctx, sujets, appliquer }) => {
    const metres = distanceDuCtx(o, sujets, ctx);
    if (ctx.onTeleportation?.(o, metres, target, ctx)) appliquer({ op: 'teleport', metres: metres });
  },
  altitude: (o, { target, ctx, cat, sujets, appliquer }) => {
    const pose = { op: o.op, m: o.m === undefined ? altitudeDe(garanti(ctx.caster, o.op, 'lanceur dont il prend la hauteur'), cat) : formuleDuCtx(o.m, sujets, ctx) }, duree = durationFromCtx(ctx);
    poserUnPorteur(target, { passive: [pose] }, ctx, duree);
    appliquer(pose, duree);
  },
} satisfies Partial<JoueursDOps>;
