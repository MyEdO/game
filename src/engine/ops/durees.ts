
import type { ApplicationDOps, JoueursDOps, OpDe } from './application';
import { type Duration, jusquALaFinDuProchainTourDe, jusquALaFinDuTourDe } from '../duration';
import {
  type OpsCtx,
  auDRDIncantation,
  deTombe,
  durationFromCtx,
  durationFromOp,
  dureeDeclaree,
  formuleDuCtx,
  nombreParDR,
  poserUnPorteur,
  sansDuree,
  sourceDuCtx,
  stampSource,
  traceDuLancement,
  aUneHorloge,
  dureePortee,
} from './contexte';
import { type Applique, entreeDeFait, nomDeSource, sourceDuLot } from '../faits';
import { garanti } from '../../lib/garanti';
import { changerLesAfflictions } from '../psychology';
import { objetTenu } from '../items/gabarit';
import { finDEffet, removeActiveEffects } from '../conditions';
import { retirerLesPions } from '../poseDesEtats';
import { type Flow, flowPorteUneOp } from '../flowCore';
import { reecrireFlow, reecrireLesOps } from '../marcheDuFlux';
import { cumulerLeGesteOffert, fermerLeGesteOffert, viseLesCiblesDuSort } from '../gesteOffert';
import { effectRef } from '../types';
import { cleDeSource, estOpAChoix, octroiPsyAuChoix, resoudreLeChoixDOp } from '../opAChoix';
import {
  capsAuChoix,
  contrecoupVise,
  ecritsOublies,
  effetVise,
  lanceurLeve,
  passifPose,
  pionVise,
  sortOublie,
  sourcesASuspendre,
  vientDeLObjet,
} from './sansObjet';
import { ciblesTombees, cleDeDe, desDeclaresDe, desDuTirage, sousVueDesDes } from '../faitsDOp';
import { entreeDeDonnee } from '../journal';
import { nomDe } from '../nom';
import { competencesDeLaForme, formeDeLaMetamorphose, polymorphOps } from '../polymorph';
import { applyActiveEffect, leverLaPosePrecedente } from '../effetsActifs';
import { traitsPsyAuChoix } from '../psych/opsPsy';
import { exemplaireSansEffet, leverDeLExemplaire } from '../items/don';
import { itemCapability } from '../capabilities';
import { remettreEnEtat } from '../repair';
import { estLEffet } from '../cibleDesignee';
import { mutationById } from '../../data/schemas/catalogue/mutations';
import { attacherLaMutation } from '../items/usure';
import { tablesDeCiblesDe } from '../corruption';
import { libelleDeValeur } from '../../data/schemas/grammaire/meta';
import { effetDurableSchema } from '../../data/schemas/grammaire/valeurs/enums';
import { dissipateSpell } from '../dispel';
import { dataLabel } from '../../data/schemas/dataLabel';
import { suspendreLesOctrois } from '../grantedTraits';
import { suspendSource } from '../suspension';
import { objetsMagiques, prisesEntieres, retirerLesUnites } from '../items/inventaire';
import { hasQuality } from '../qualities/dispatch';
import type { Id } from '../../data/schemas/grammaire/ref';
import { oublierLeSort, retenirLeSort, sortsDeToutDomaine } from '../grimoire';
import { refLabel as libelleDeRef } from '../../data/schemas/catalogue/libelles';
import { entreeDe } from '../../data/schemas/catalogue/catalogue';
import { rendreLesRetenus } from '../items/saisie';
import { contreLIncantation } from '../contreLIncantation';
import { marqueDe, memoriserLaMarque } from '../marquesArcaniques';

type OpDePassifPorte = OpDe<'coupsMenages' | 'sansDefense' | 'conditionWard' | 'assiseFerme' | 'localisationAbsente' | 'severiteSubie' | 'mitigateIncoming' | 'paliersDeCharge' | 'deuxJets' | 'offTerrainMod' | 'psychDevient' | 'gainMultiplie' | 'visionNocturne' | 'bonusMod' | 'grantCareerTalent' | 'fuiteSansRiposte' | 'retraitDiffere' | 'reserveFermee' | 'etatTenace' | 'reserveDeChance' | 'relanceImposee' | 'restriction' | 'tourImpose' | 'detourneDeLAuteur' | 'inattaquable' | 'ignorerLesRegles' | 'drDeFocalisationDouble' | 'relanceTenue' | 'fouleComptee' | 'avantageCompte' | 'jaugeSurete' | 'incomingAttackMod' | 'incomingTestMod' | 'sequelleRefusee' | 'coupsDetournes' | 'caracteristiqueNulle'>;
const porterLePassif = (o: OpDePassifPorte, { target, ctx, cat, sujets, appliquer }: ApplicationDOps) => {
  const bornee = o.op === 'tourImpose' && o.geste !== 'fuir' ? o : undefined;
  const duree: Duration = o.op === 'avantageCompte' && o.auProchainTour ? jusquALaFinDuTourDe(target.id) : o.op === 'detourneDeLAuteur' && o.sansEcheance ? { scale: 'permanent' } : dureeDeclaree(bornee ?? {}, ctx, sujets, durationFromCtx(ctx));
  const detour = o.op === 'detourneDeLAuteur' ? { ...o, permises: o.permises === undefined ? undefined : Math.max(0, formuleDuCtx(o.permises, sujets, ctx)) } : undefined;
  const pose = bornee ? sansDuree(bornee) : detour ?? (o as Exclude<typeof o, NonNullable<typeof bornee> | { op: 'detourneDeLAuteur' }>);
  const ordre = o.op === 'tourImpose' && o.geste === 'attaquer' && o.parmi === 'designee';
  target.activeEffects = (target.activeEffects ?? []).filter((e) => !ordre || e.cibleDesignee === undefined);
  target.activeEffects.push({ label: nomDeSource(ctx), bonus: 0, duration: duree, passive: [pose], ...(ordre ? { cibleDesignee: (o.op === 'tourImpose' && o.geste === 'attaquer' ? o.connu : undefined) ?? garanti(ctx.victime, o.op, 'cible désignée').id } : {}),
    ...(o.op === 'detourneDeLAuteur' ? { detournement: { de: o.connu ?? garanti(ctx.auteurId === target.id ? ctx.victime?.id : ctx.auteurId, o.op, 'auteur de l’op'), ...(o.manoeuvre ? { manoeuvre: o.manoeuvre.id } : {}), ...(detour?.permises === undefined ? {} : { permises: detour.permises }) }, ...(o.effet ? { effectId: o.effet } : {}), ...(o.finDeRencontre ? { finDeRencontre: true } : {}) } : {}) });
  if (o.op === 'psychDevient') changerLesAfflictions(target, [{ de: o.de.id, vers: o.vers.id }], cat);
  appliquer(pose, duree);
};

type OpDuSortDuTest = OpDe<'issueDuTest' | 'testInterdit'>;
const porterLeSortDuTest = (o: OpDuSortDuTest, { target, ctx, sujets, appliquer }: ApplicationDOps) => {
  const duree = dureeDeclaree(o, ctx, sujets, durationFromCtx(ctx));
  const passif = sansDuree(o);
  poserUnPorteur(target, { passive: [passif] }, ctx, duree);
  appliquer(passif, duree);
};

type OpDePassifDuContexte = OpDe<'vent' | 'inapercu' | 'percer' | 'visionLointaine' | 'sensDeLaMagie' | 'regardDepuis' | 'revele' | 'immunitePsy' | 'peurInspiree' | 'traverserLesObstacles' | 'tempsSuspendu' | 'porteeDeVoix' | 'amplifieLesLumieres' | 'defenseParCaracteristique' | 'porteeDuLien' | 'forbidFlee'>;
const porterLePassifDuContexte = (o: OpDePassifDuContexte, { target, ctx, sujets, source, appliquer, uidsRetenus }: ApplicationDOps) => {
  const duree = o.op === 'regardDepuis' && o.durationRounds !== undefined ? dureePortee(o, ctx, sujets) : o.op === 'inapercu' ? dureeDeclaree(o, ctx, sujets, durationFromCtx(ctx)) : durationFromCtx(ctx);
  const posee = o.op === 'regardDepuis' ? { ...o, durationRounds: undefined } : o.op === 'inapercu' ? sansDuree(o) : o.op === 'porteeDuLien' ? { ...o, metres: formuleDuCtx(o.metres, sujets, ctx) } : o;
  const portes = o.op === 'inapercu' && (o.cibleObjet || o.objet !== undefined) ? uidsRetenus(o).flatMap((uid) => target.items?.find((i) => i.uid === uid) ?? []) : [];
  if (o.op === 'inapercu' && (o.cibleObjet || portes.length)) {
    for (const objet of portes) {
      poserUnPorteur(target, { passive: [{ op: o.op, forme: o.forme, objet: objet.uid }] }, ctx, duree);
      appliquer({ op: o.op, forme: o.forme }, duree, objetTenu(objet));
    }
    return;
  }
  target.activeEffects = target.activeEffects ?? [];
  target.activeEffects.push({
    label: nomDeSource(ctx), bonus: 0, duration: duree, passive: [structuredClone(posee)], ...(source ? { source } : {}),
    ...(ctx.drDIncantation !== undefined ? { drDIncantation: ctx.drDIncantation } : {}),
    ...(o.op === 'tempsSuspendu' && ctx.now !== undefined ? { suspenduJusqua: ctx.now } : {}),
  });
  appliquer(posee, duree);
};

/** Les effets qui durent, leurs échéances et les Sorts qui les portent. */
export const OPS_DE_LA_DUREE = {
  dissiper: (o, { target, ctx, sortie }) => {
    ctx.onDissiper?.(target, o, sortie, ctx.caster);
  },
  perRound: (o, { target, ctx }) => {
    poserUnPorteur(target, { opsPerRound: o.ops }, ctx);
  },
  atExpiry: (o, { target, ctx, cat, sujets, sortie, objetSeulEnJeu }) => {
    if (o.effet) removeActiveEffects(target, (e) => e.effectId === o.effet, sortie, cat);
    // CRB 071 l.541
    const relaye = reecrireFlow(o.flow, (n) => (n.kind === 'test' ? { ...n, test: contreLIncantation(n.test, ctx) } : n));
    // VDM 33 l.165
    const flow = ctx.location ? reecrireLesOps(relaye, (op) => {
      if (op.op !== 'damageArmour' || !op.atHitLocation) return op;
      return { op: op.op, localisation: ctx.location };
    }) : relaye;
    poserUnPorteur(target, { flowAtExpiry: flow, ...objetSeulEnJeu(), ...(o.effet ? { effectId: o.effet } : {}), ...(o.surDissipation ? { surDissipation: true } : {}) }, ctx, dureeDeclaree(o, ctx, sujets, durationFromCtx(ctx)));
  },
  gesteOffert: (o, { target, ctx, sujets }) => {
    const { op: _op, sansEcheance, durationRounds: _rounds, effet, cumul, ...geste } = o;
    const duree = dureeDeclaree(o, ctx, sujets, durationFromCtx(ctx));
    poserUnPorteur(target, { gesteOffert: { ...geste, ...(cumul ? { cumul: { cible: Math.max(1, formuleDuCtx(cumul.drCible, sujets, ctx)), total: 0, atteint: cumul.atteint } } : {}), ...(viseLesCiblesDuSort(geste.flow) ? { cibles: ctx.ciblesDuSort ?? [] } : {}) }, ...(effet ? { effectId: effet } : {}), ...(ctx.sourceSpell ? { label: ctx.label ?? ctx.sourceSpell.label } : {}) }, ctx, garanti(sansEcheance || duree.scale !== 'permanent' ? duree : undefined, 'gesteOffert', 'échéance de l’op ou durée de la source'));
  },
  manoeuvreOfferte: (o, { target, ctx, source }) => {
    poserUnPorteur(target, { manoeuvreOfferte: { manoeuvre: o.manoeuvre.id, flow: o.flow }, ...(source ? { source } : {}) }, ctx);
  },
  fermerLeGesteOffert: (_o, { target, ctx, cat, sortie }) => {
    const duree = durationFromCtx(ctx);
    const ref = effectRef(ctx);
    if (ref && duree.scale === 'clock') fermerLeGesteOffert(target, ref, duree.until, cat);
    if (ref && ctx.issue) sortie.push(...cumulerLeGesteOffert(target, ref, ctx.issue, cat));
  },
  effetsDeclenches: (o, { target, ctx, cat, sujets, source, sortie, objetSeulEnJeu }) => {
    const modele = o.commeLEffet && target.activeEffects?.find((e) => e.effectId === o.commeLEffet);
    if (estOpAChoix(o) && ctx.onChoixDOp?.(target, o, capsAuChoix(), ctx)) return;
    // LDB 40 l.75, l.82
    if (o.effet && o.penitences === undefined) removeActiveEffects(target, (e) => e.effectId === o.effet, sortie, cat);
    poserUnPorteur(target, {
      ...(modele ? { spell: modele.spell, sourceSpellId: modele.sourceSpellId } : {}),
      effects: auDRDIncantation(stampSource(o.effects, source ?? sourceDuCtx(ctx)), sujets, ctx),
      ...(o.effects.some((e) => e.trigger === 'onRoundEnd' && e.tousLes != null) ? { roundsDepuisLaPose: 0 } : {}),
      ...(ctx.casesDeZone && o.effects.some((e) => flowPorteUneOp(e.flow, (x) => x.op === 'feuDuDecor')) ? { casesDeZone: ctx.casesDeZone.map((x) => ({ ...x })) } : {}),
      ...objetSeulEnJeu(), ...(o.effet ? { effectId: o.effet } : {}),
      ...(o.degatsParRound ? { degatsParRound: o.degatsParRound } : {}),
    }, ctx, o.pourLaProchaineAventure ? { scale: 'adventure' } : o.sansEcheance ? { scale: 'permanent' }
      : o.jusquALaFinDuTourDuPorteur ? jusquALaFinDuProchainTourDe(target.id, false)
        : o.penitences !== undefined ? durationFromOp(o, ctx, sujets) : dureeDeclaree(o, ctx, sujets, modele ? { ...modele.duration } : durationFromCtx(ctx)));
  },
  rollTable: (o, { target, ctx, sortie, absorber, imbrique, objetsEnJeu, applyOps }, rang) => {
    const lire = (champ: string): number => deTombe(ctx, cleDeDe(rang, champ));
    for (const { champ, rolled, rangee: r } of desDuTirage(o, ctx, lire, objetsEnJeu())) {
      if (!r) continue;
      if (o.table && o.memoriser === 'destinee') {
        const rangee = garanti(r.id, o.table.id, 'rangée de Destinée');
        target.destinee = { nature: 'table', rangee };
        sortie.push(entreeDeDonnee({ category: 'effectTableRows', id: rangee }, { nature: 'destinee', nom: nomDe(target) }));
      }
      // VDM 10 l.239
      const marque = o.table && o.memoriser === 'marque' ? marqueDe(r, o.table.id) : undefined;
      if (marque && target.activeEffects?.some((e) => e.source?.kind === 'rangee' && e.source.id === marque.source.id)) {
        absorber(applyOps(target, [{ op: 'incantationImparfaite', gravite: 'majeure' }], imbrique()));
        continue;
      }
      if (r.consequence && !marque) throw new Error(`rollTable : la conséquence de la rangée « ${r.id} » ne se joue pas ici.`);
      if (marque) memoriserLaMarque(target, marque);
      absorber(applyOps(target, r.ops, imbrique({ ...marque, rolled, des: sousVueDesDes(ctx.des, cleDeDe(rang, champ)), ...(o.table && o.sansMunitions ? { sansMunitions: true } : {}), ...(o.table && o.nonIdentifie ? { nonIdentifie: true } : {}) })));
      // VDM 25 l.29
      if (marque && r.consequence?.kind === 'test') garanti(ctx.onTestImpose, marque.source.id, 'porte du Test qu’impose une Marque')(target, r.consequence, marque.source, marque.label);
    }
  },
  scheduleRespawn: (o, { target, ctx, sujets, sortie, lecteurDe }, rang) => {
    if (!ctx.onReconstitution) return;
    const { delayDays, delayRounds, blessures, foyer } = o;
    const rounds = delayRounds === undefined ? undefined : formuleDuCtx(delayRounds, sujets, ctx);
    sortie.push(...ctx.onReconstitution(o, {
      echeance: rounds !== undefined ? { rounds } : { jours: formuleDuCtx(garanti(delayDays, o.creature.id, 'délai de la reconstitution'), sujets, ctx) },
      nombre: Math.max(1, formuleDuCtx(o.count ?? 1, sujets, ctx)),
      ...(blessures ? { blessures: lecteurDe(rang, desDeclaresDe(o, target, ctx))('blessures') } : {}),
    }, target, ctx));
    if (foyer && rounds && ctx.onZone) {
      const prendre: Flow = { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: foyer.etat }] } };
      sortie.push(...ctx.onZone({ op: 'zone', shape: 'disc', radiusM: foyer.radiusM, onCross: prendre, perRound: prendre, ...(foyer.rendu ? { rendu: foyer.rendu } : {}) }, rounds, target, ctx));
    }
  },
  polymorph: (o, { target, ctx, cat, sortie, appliquer, absorber, imbrique, applyOps }) => {
    // Métamorphose : développée en charMod différentiel + grantTrait (auto-restitués) — pure. + id de
    // la forme le temps de l'effet (morphRef, `liveMorphRef`), restitué à l'expiration.
    absorber(applyOps(target, polymorphOps(target, o, ctx.formeChoisie, cat), imbrique()));
    applyActiveEffect(target, { label: nomDeSource(ctx, 'metamorphose'), morphRef: formeDeLaMetamorphose(o, ctx.formeChoisie, cat).id, ...(o.entiere ? { formeEntiere: { competences: competencesDeLaForme(formeDeLaMetamorphose(o, ctx.formeChoisie, cat), cat) } } : {}), bonus: 0, duration: durationFromCtx(ctx) }, sortie, cat);
    appliquer({ ...o, creatures: [formeDeLaMetamorphose(o, ctx.formeChoisie, cat).id] }, durationFromCtx(ctx));
  },
  transform: (o, { target, cat, sortie, appliquer, absorber, imbrique, applyOps }) => {
    // Applique les deltas AUTHORÉS sous le LABEL `tag` (déterministe → retrait atomique) et une durée
    // PERMANENTE (forme durable ≠ buff de sort : on efface toute durée héritée du ctx). L'apparence
    // (morphRef) porte le MÊME tag pour être retirée avec le reste par `endTransform`.
    const inner: OpsCtx = imbrique({ label: o.tag, effectId: o.tag, defaultDurationRounds: undefined, defaultUntilTime: undefined });
    absorber(applyOps(target, o.ops, inner));
    if (o.creature) applyActiveEffect(target, { label: o.tag, effectId: o.tag, morphRef: o.creature.id, bonus: 0, duration: { scale: 'permanent' } }, sortie, cat);
    appliquer({ ...o, ops: [] });
  },
  endTransform: (o, { target, cat, appliquer, absorber }) => {
    const portes: Applique = [];
    removeActiveEffects(target, (e) => e.effectId === o.tag, portes, cat);
    appliquer(o);
    absorber(portes);
  },
  sansDefense: porterLePassif,
  conditionWard: porterLePassif,
  sequelleRefusee: porterLePassif,
  coupsDetournes: porterLePassif,
  caracteristiqueNulle: porterLePassif,
  forbidFlee: (o, app) => {
    const duree = durationFromCtx(app.ctx);
    if (duree.scale !== 'rounds' || duree.left > 0) porterLePassifDuContexte(o, app);
  },
  assiseFerme: porterLePassif,
  localisationAbsente: porterLePassif,
  severiteSubie: porterLePassif,
  mitigateIncoming: porterLePassif,
  paliersDeCharge: porterLePassif,
  deuxJets: porterLePassif,
  offTerrainMod: porterLePassif,
  psychDevient: porterLePassif,
  gainMultiplie: porterLePassif,
  visionNocturne: porterLePassif,
  bonusMod: porterLePassif,
  grantCareerTalent: porterLePassif,
  fuiteSansRiposte: porterLePassif,
  retraitDiffere: porterLePassif,
  reserveFermee: porterLePassif,
  etatTenace: porterLePassif,
  reserveDeChance: porterLePassif,
  relanceImposee: porterLePassif,
  restriction: porterLePassif,
  tourImpose: porterLePassif,
  detourneDeLAuteur: porterLePassif,
  coupsMenages: porterLePassif,
  inattaquable: porterLePassif,
  ignorerLesRegles: porterLePassif,
  taireLesMaux: (o, { target, ctx, appliquer }) => {
    const duree = durationFromCtx(ctx);
    for (const category of o.maux) suspendSource(target, { category }, duree, nomDeSource(ctx));
    appliquer(o, duree);
  },
  drDeFocalisationDouble: porterLePassif,
  relanceTenue: porterLePassif,
  fouleComptee: porterLePassif,
  avantageCompte: porterLePassif,
  jaugeSurete: porterLePassif,
  incomingAttackMod: (o, jeu) => {
    if (o.sansCumul) leverLaPosePrecedente(jeu.target, o.op, jeu.source, jeu.sortie, jeu.cat);
    porterLePassif(o, jeu);
  },
  incomingTestMod: porterLePassif,
  issueDuTest: porterLeSortDuTest,
  testInterdit: porterLeSortDuTest,
  vent: porterLePassifDuContexte,
  inapercu: porterLePassifDuContexte,
  percer: porterLePassifDuContexte,
  visionLointaine: porterLePassifDuContexte,
  sensDeLaMagie: porterLePassifDuContexte,
  regardDepuis: porterLePassifDuContexte,
  revele: porterLePassifDuContexte,
  immunitePsy: porterLePassifDuContexte,
  peurInspiree: porterLePassifDuContexte,
  traverserLesObstacles: porterLePassifDuContexte,
  tempsSuspendu: porterLePassifDuContexte,
  porteeDeVoix: porterLePassifDuContexte,
  amplifieLesLumieres: porterLePassifDuContexte,
  defenseParCaracteristique: porterLePassifDuContexte,
  porteeDuLien: porterLePassifDuContexte,
  tantQue: (o, { target, ctx, source, appliquer }) => {
    const duree = durationFromCtx(ctx);
    target.activeEffects = target.activeEffects ?? [];
    target.activeEffects.push({ label: nomDeSource(ctx), bonus: 0, duration: duree, passive: [structuredClone(o)], ...(source ? { source } : {}) }); // #2097
    appliquer(o, duree);
  },
  aura: (o, { target, ctx, cat, sujets, sortie, appliquer, applyOps }) => {
    const auChoix = octroiPsyAuChoix(o);
    if (auChoix) {
      const options = traitsPsyAuChoix(auChoix, undefined, cat);
      if (options.length && !ctx.onChoixDOp?.(target, o, options, ctx)) sortie.push(...applyOps(target, [resoudreLeChoixDOp(o, options[0].key, cat)], ctx));
      return;
    }
    const { op: _op, rangeM, ...reste } = o;
    const aura = { ...reste, ...(rangeM !== undefined ? { rangeM: formuleDuCtx(rangeM, sujets, ctx) } : {}) };
    const duree = durationFromCtx(ctx);
    target.activeEffects = target.activeEffects ?? [];
    target.activeEffects.push({ label: nomDeSource(ctx), bonus: 0, duration: duree, aura });
    appliquer({ op: 'aura', ...aura }, duree);
  },
  // CRB 047 l.89
  effetDurable: (o, { target, ctx, cat, sujets, source, dureeDuFait, appliquer, absorber, lecteurDe, auMoinsUnObjetEnJeu }, rang) => {
    if (o.objetVise) {
      for (const it of auMoinsUnObjetEnJeu(o.op).filter((i) => !i.effetsDurables?.includes(o.effet))) {
        it.effetsDurables = [...(it.effetsDurables ?? []), o.effet];
        appliquer({ op: 'effetDurable', effet: o.effet, objetVise: true }, undefined, objetTenu(it));
      }
      return;
    }
    if (o.objet) {
      const it = garanti(exemplaireSansEffet(target, o.objet.id, o.effet), o.objet.id, 'exemplaire'); // `opSansObjet`
      it.effetsDurables = [...(it.effetsDurables ?? []), o.effet];
      if (o.remetEnEtat && !itemCapability(it, 'irreparable')) remettreEnEtat(it, cat);
      appliquer({ op: 'effetDurable', effet: o.effet, objet: o.objet, ...(o.remetEnEtat ? { remetEnEtat: true } : {}) });
      return;
    }
    const duration: Duration = o.pourLaProchaineAventure ? { scale: 'adventure' } : o.sansEcheance ? { scale: 'permanent' } : dureeDeclaree(o, ctx, sujets, durationFromCtx(ctx));
    const memeFin = (d: Duration): boolean => d.scale === duration.scale && (d.scale !== 'tours' || (duration.scale === 'tours' && d.par === duration.par));
    // Le déclencheur du même nom (`effetsDeclenches`) demeure : il fait finir celui-ci. DSLF 118 l.55, l.61
    const pose = o.cumul ? [] : (target.activeEffects ?? []).filter((e) => estLEffet(e, o.effet, o.target) && !e.effects?.length && (!!o.target || !e.cible) && e.surLeSort === o.surLeSort?.id && e.localisation === o.localisation && e.groupe === o.groupe?.id && memeFin(e.duration));
    if (duration.scale === 'permanent' && pose.length && !o.surPlace) return;
    const remplaces: Applique = [];
    removeActiveEffects(target, (e) => pose.includes(e), remplaces, cat);
    const nommee = o.mutation && garanti(mutationById(o.mutation.id, cat), o.mutation.id, 'mutation');
    const mutation = nommee && attacherLaMutation(target, { ...nommee, ...(o.horsCompte && { horsCompte: o.horsCompte }) }, ciblesTombees(tablesDeCiblesDe(nommee), lecteurDe(rang, desDeclaresDe(o, target, ctx)), cat), remplaces, cat,
      duration.scale === 'permanent' ? undefined : dureeDuFait(duration).duree);
    applyActiveEffect(target, {
      ...(mutation ? { grantedMutation: mutation } : {}),
      label: [libelleDeValeur(effetDurableSchema, o.effet), ...(o.target ? [o.target.nom] : [])].join(' : '), bonus: 0, duration, effectId: o.effet, ...(o.surLeSort ? { surLeSort: o.surLeSort.id } : {}), ...(o.localisation ? { localisation: o.localisation } : {}), ...(o.groupe ? { groupe: o.groupe.id } : {}), ...(o.target ? { cible: structuredClone(o.target) } : {}), ...(o.passive ? { passive: o.passive.map((p) => passifPose(p, target, cat)) } : {}),
      ...(ctx.sourceSpellId && (o.durationRounds !== undefined || aUneHorloge(o)) ? { dureePropre: true } : {}),
      ...(source ? { source } : {}), ...(o.finDeRencontre ? { finDeRencontre: true } : {}), ...(o.finDeScene ? { finDeScene: true } : {}), ...(o.surPlace && target.pos ? { surPlace: { ...target.pos } } : {}), ...(o.dansLAire && ctx.aire ? { aire: ctx.aire } : {}),
    }, remplaces, cat);
    absorber(remplaces);
    const { durationRounds: _rounds, durationMinutes: _minutes, durationHours: _heures, penitences: _penitences, sansEcheance: _sans, jusquALaFinDuProchainTour: _tour, finDeRencontre: _rencontre, ...posee } = o;
    appliquer(posee, duration.scale === 'permanent' ? undefined : duration);
  },
  // CRB 047 l.89 ; ZI 47 l.85
  leverLEffetDurable: (o, { target, ctx, cat, sortie, emettre, sur, absorber, appliquer, auMoinsUnObjetEnJeu }) => {
    if (o.effet && o.objetVise) {
      const { effet } = o;
      for (const it of auMoinsUnObjetEnJeu(o.op).filter((i) => leverDeLExemplaire(i, effet))) appliquer(o, undefined, objetTenu(it));
      return;
    }
    if (o.spell && !o.unSeul) { dissipateSpell([target], o.spell.id, lanceurLeve(o.spell.id, ctx), sortie, cat); return; } // LDB 46 l.163
    const portes: Applique = [];
    const vise = effetVise(o, ctx, cat);
    const premier = o.spell && target.activeEffects?.find((e) => !e.enchantRef && vise(e)); // LRCC 23 l.361
    const leves = removeActiveEffects(target, o.spell ? (e) => e === premier : vise, portes, cat);
    for (const e of leves) sortie.push(o.effet
      ? entreeDeFait(target, { genre: 'effet', ...sur(target), op: { op: 'effetDurable', effet: o.effet, ...(o.surLeSort ? { surLeSort: o.surLeSort } : {}), ...(o.groupe ? { groupe: o.groupe } : {}) }, valeur: -1 }, { libelle: dataLabel(e.label) })
      : finDEffet(target, e));
    rendreLesRetenus(target, leves.flatMap((e) => e.objetsRetenus ?? []), ctx.idNeuf, cat, emettre);
    const contrecoups = (target.castPenalties ?? []).filter(contrecoupVise(o, cat));
    if (contrecoups.length) {
      target.castPenalties = target.castPenalties!.filter((p) => !contrecoups.includes(p));
      for (const p of contrecoups) sortie.push(finDEffet(target, p));
    }
    retirerLesPions(target, pionVise(o, target, ctx, cat), portes, cat);
    absorber(portes);
  },
  // ZI 47 l.195
  prolongerLEffet: (o, { target, ctx, cat, sujets, appliquer }) => {
    const deLui = vientDeLObjet(o.origine.id, cat);
    const durees = (target.activeEffects ?? []).flatMap((e) => (!e.enchantRef && deLui(e) && e.duration.scale === 'clock' ? [e.duration] : []));
    const heures = formuleDuCtx(o.heures, sujets, ctx);
    if (!durees.length) return;
    const fin = durees[0].until + heures * 60;
    for (const d of durees) d.until = fin;
    appliquer({ ...o, heures });
  },
  // MSRC 10 l.113
  suspendreLObjet: (o, { target, ctx, cat, sortie, appliquer, applyOps }) => {
    const duree = durationFromCtx(ctx);
    if (o.armure || o.enMain || o.effetsDurables || o.sequels) {
      poserUnPorteur(target, { passive: [o] }, ctx, duree);
      appliquer(o, duree);
      return;
    }
    if (estOpAChoix(o)) {
      const options = sourcesASuspendre(target, cat);
      if (!ctx.onChoixDOp?.(target, o, options, ctx)) sortie.push(...applyOps(target, [resoudreLeChoixDOp(o, options[0].key, cat)], ctx)); // `opSansObjet` : une au moins
      return;
    }
    if (o.spell) {
      const sort = { category: 'spells', id: o.spell.id } as const;
      suspendreLesOctrois(target, sort, cat);
      suspendSource(target, sort, duree, nomDeSource(ctx), `suspension/${cleDeSource('spells', o.spell.id)}`);
      appliquer(o, duree);
      return;
    }
    for (const id of o.origine ? [o.origine.id] : new Set(objetsMagiques(target, cat).filter((it) => !o.qualities || o.qualities.some((q) => hasQuality(it, q, cat))).flatMap((it) => it.trappingId ?? []))) {
      suspendSource(target, { category: 'trappings', id }, duree, nomDeSource(ctx), `suspension/${id}`);
      appliquer({ op: 'suspendreLObjet', origine: { id: id as Id<'trapping'> } }, duree);
    }
  },
  // VDM 76 l.40
  retenirLeSort: (o, { target, ctx, cat, appliquer }) => {
    const sort = entreeDe('spells', ctx.sortDuContrecoup, cat);
    if (!sort || target.spells?.includes(sort.id)) return;
    retenirLeSort(target, sort, undefined, cat);
    appliquer(o);
  },
  // CRB 070 l.208 ; EDOC 104 l.116 ; VDM 10 l.262
  oublierLeSort: (o, { target, ctx, cat, sujets, source, sortie, appliquer, lecteurDe }, rang) => {
    const oublie = sortOublie(target, o, ctx, () => lecteurDe(rang, desDeclaresDe(o, target, ctx))('sort'));
    const ecrits = ecritsOublies(target, o, ctx);
    if (o.page) {
      for (const livre of ecrits) {
        const sort = garanti(ctx.sortDuContrecoup, livre.uid, 'Sort lu au grimoire') as Id<'spell'>;
        livre.sortsEcrits = livre.sortsEcrits?.filter((id) => id !== sort);
        appliquer({ op: 'oublierLeSort', spell: { id: sort }, page: true });
      }
    } else if (ecrits.length) retirerLesUnites(target, prisesEntieres(target, ecrits), sortie, sourceDuLot(ctx), cat);
    if (oublie === undefined) return;
    const { durationDays: _jours, page: _page, ...oubli } = o;
    const nomme = o.auHasard ? { op: 'oublierLeSort' as const, spell: { id: oublie as Id<'spell'> } } : oubli;
    if (o.durationDays !== undefined) {
      const duree = durationFromOp(o, ctx, sujets);
      target.activeEffects = [...(target.activeEffects ?? []), { label: nomDeSource(ctx), bonus: 0, duration: duree, sortOublie: oublie, ...(source ? { source } : {}), ...traceDuLancement(ctx) }];
      appliquer(nomme, duree);
      return;
    }
    oublierLeSort(target, oublie);
    appliquer(nomme);
  },
  // Lustria 86 l.82 ; EDOC 104 l.25
  sortOuvert: (o, { target, ctx, cat, sortie, appliquer, applyOps }) => {
    if (estOpAChoix(o)) {
      const options = sortsDeToutDomaine(ctx.sourceSpellId, cat).map((s) => ({ key: s.id, label: libelleDeRef('spells', { id: s.id }, undefined, cat) }));
      if (options.length && !ctx.onChoixDOp?.(target, o, options, ctx)) sortie.push(...applyOps(target, [resoudreLeChoixDOp(o, options[0].key, cat)], ctx));
      return;
    }
    const spell = garanti(o.spell, 'sortOuvert', 'sort ouvert résolu avant la pose (`jouerLesSejours`)').id;
    const duree: Duration = o.pourLaProchaineAventure ? { scale: 'adventure' } : durationFromCtx(ctx);
    target.activeEffects = target.activeEffects ?? [];
    target.activeEffects.push({ label: nomDeSource(ctx), bonus: 0, duration: duree, sortOuvert: { spell, ...(o.mod !== undefined ? { mod: o.mod } : {}), ...(o.dieu ? { dieu: o.dieu.id } : {}), ...(o.canal ? { canal: o.canal.id } : {}), ...(o.sansTest ? { sansTest: o.sansTest } : {}) } });
    appliquer(o, duree);
  },
  narrative: (o, { ctx, sujets, sortie }) => {
    if (ctx.nonIdentifie) return; // ADE II 21 l.41
    sortie.push({ sorte: 'narration', texte: dataLabel(o.texte), ...(o.count === undefined && !o.parDR ? {} : { nombre: Math.round(nombreParDR(o, sujets, ctx)) }) });
  },
} satisfies Partial<JoueursDOps>;
