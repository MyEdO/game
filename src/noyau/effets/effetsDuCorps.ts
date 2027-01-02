/** Les Effets du corps : ops, chutes, maladies, exposition, Corruption et repos. */
import { jouerFlowEntier } from './marche';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { collectionDuCatalogue } from '../../data/schemas/catalogue/catalogue';
import { libelleEffet } from '../../data/schemas/defs-scenes/effets';
import type { Jeu } from '../etat';
import type { CatalogueDeLaPartie } from '../machinerieDuNoyau';
import { emporterHorsDuBord } from '../stationABord';
import { applyOps } from '../../engine/ops';
import { entreeDeFait } from '../../engine/faits';
import { catalogueDu } from '../../engine/catalogueDu';
import { corruptionTarget } from '../corruptionFlow';
import { avecLesDus } from '../maladiesALaPorte';
import { applyContraction } from '../../engine/disease';
import { mettreEnAttente } from '../opsDIntermede';
import { DIFFICULTE_PAR_DEFAUT } from '../../engine/types';
import { exposesALaPsychologie, openScriptedPsych } from '../encounterPsychFlow';
import { ouvrirLeRepos, refusDuReposClos } from '../ouvertureDuRepos';
import { placesOfKind } from '../restFlow';
import { sceneLieu } from '../lieuDuRepos';
import { ouvrirLeTravailPaye, refusDeConfier } from '../interlude/activiteConfiee';
import { refusDeLInterlude } from '../interlude/ouverture';
import { fautesDeLActiviteConfiee } from '../verdictsDInterlude/ouverture';
import { ancreDePhase, dayIndex, minutesUntilNext, scheduleAt } from '../../engine/clock';
import { placerLeCouple } from '../monde/spawn';
import { refuserGeste } from '../refusVisible';
import { EMPTY_FLOW } from '../../engine/flowCore';
import { exposureWaveBand } from '../nightBands';
import { openSequence } from '../rollSeam';
import { refLabel } from '../../data/schemas/catalogue/libelles';
import { stakeRef } from '../../data/schemas/catalogue/enjeuDeCascade';
import { premierOffert } from '../../data/schemas/catalogue/semences';
import { campOf } from '../../engine/relations';
import { touchActors } from '../combatOrParty';
import { actorIn, apresLeReport, meneurDuMonde, rencontreEngagee } from '../monde/combatants';
import { garanti } from '../../lib/garanti';
import { journaliser } from '../combatLog';
import { t } from '../../i18n';
import { dataLabel } from '../../data/schemas/dataLabel';
import { poserLeGroupe } from '../marcheDuGroupe';
import { nomDe } from '../../engine/nom';
import { porteurDuFlow } from '../compagnies';
import { avecLaMinuterie } from '../bandesDeJoueurs';
import { entreeDeRefus } from '../../engine/journal';
import { ouvrirChute, ouvrirLesEcheances, jouerDesOps } from './ops';
import { messageOpHorsDeSaCible, jouerLaFeuille, jouerSurLesCibles, infligerLaPrivation } from './feuille';
import { choisirHeros, ciblesDuFlow } from './environnement';
import { premierPriant } from './branches';
import type { EffectRefIssue } from './contratDesEffets';
import type { EffectHandlerMap } from './semis';
import { sansRefus, refusSansHeros, refusSansCible, refusDesOps, refusDeLaChute, refusDeDifferer } from './refus';
import { personneSemee, ciblesDuSouffle, porteLaMaladie, sequelleSemee } from './semis';
import { cibleJouable, messageCibleHorsScene } from './equipage';
import { estCibleDeScene } from './cibles';
import { resoudreLesOpsDuMonde } from './opsDuMonde';
import { infligerLeTrauma } from './chute';
import { openWaterExposure } from './exposition';

/** Les Effets du corps : ops, chutes, maladies, exposition, Corruption et repos. */
export const EFFETS_DU_CORPS: Pick<EffectHandlerMap, 'ops' | 'zoneBlast' | 'fall' | 'inflictDisease' | 'inflictHunger' | 'inflictThirst' | 'exposureNight' | 'inflictTrauma' | 'inflictNightmares' | 'inflictPsychology' | 'corruptionExposure' | 'giveSin' | 'waterExposure' | 'rest' | 'interlude' | 'confierUneActivite' | 'seFaireAider' | 'setTime' | 'delayedEffect'> = {
  // ── Afflictions ────────────────────────────────────────────────────────
  ops: {
    group: 'Afflictions', label: libelleEffet('ops'), icon: 'mecanique/modificateur',
    make: () => ({ type: 'ops', on: 'groupe', ops: [{ op: 'wounds', amount: 5 }] }),
    refusDOuverture: (e, s, porteurId) => refusDesOps(s, e, porteurId),
    apply: (feuilleAuthoree, env) => {
      // EffectOp : applique les GameOps (vocabulaire mécanique des sorts) à la cible de SCÈNE
      // (`groupe`/`heros`, défaut `groupe`). `applyLeafOps` = SOURCE UNIQUE : contexte de FEUILLE
      // (untilTime/label bakés par un consommable — la branche d'un `test` suspendu garde sa durée)
      // + programmation des ops `delayed`.
      const horsCible = messageOpHorsDeSaCible(feuilleAuthoree);
      if (horsCible) throw new Error(horsCible);
      cibleJouable(feuilleAuthoree);
      // Refusée AVANT tout `set` (aucune op de la feuille, aucun dé posé) : la série s'ouvre hors bataille, une à la fois.
      if (feuilleAuthoree.ops.some((o) => o.op === 'attaquesSubies') && rencontreEngagee(env.get())) throw new Error(t('eff.attaquesSubiesSerieEngagee'));
      const e = resoudreLesOpsDuMonde(env, feuilleAuthoree);
      if (!e) return;
      jouerLaFeuille(env, e);
    },
    // Un contenu de scène fautif se refuse dans l'ÉDITEUR (`validateScene`), avec le MÊME message
    // que la levée du marcheur.
    refs: (e) => {
      const on = e.on ?? 'groupe';
      if (!estCibleDeScene(on)) return [{ level: 'error', message: messageCibleHorsScene(e, on) }];
      const horsCible = messageOpHorsDeSaCible(e);
      return horsCible ? [{ level: 'error', message: horsCible }] : [];
    },
  },
  zoneBlast: {
    group: 'Afflictions', label: libelleEffet('zoneBlast'), icon: 'magie/zone',
    make: () => ({ type: 'zoneBlast', center: { x: 0, y: 0 }, radius: 2, ops: [{ op: 'wounds', amount: { dice: { n: 1, sides: 10, plus: 15 } } }] }),
    refusDOuverture: (e, s) => refusSansCible(ciblesDuSouffle(s, e)),
    apply: (e, env) => {
      const etat = env.get();
      const targets = ciblesDuSouffle(etat, e);
      if (!targets.length) return;
      // La géométrie se lit sur le pool ci-dessus ; les Effets s'appliquent à l'acteur en jeu par id (`actorIn`, #4860).
      jouerSurLesCibles(env, targets.map((c) => actorIn(env.get(), c.id) ?? c), { type: 'ops', ops: e.ops });
    },
    refs: (e, ctx) => {
      const out: EffectRefIssue[] = [];
      if (!ctx.within(e.center.x, e.center.y)) out.push({ level: 'warn', message: `Souffle de zone : centre (${e.center.x},${e.center.y}) hors de la carte` });
      if (!e.ops?.length) out.push({ level: 'error', message: `Souffle de zone : aucun effet mécanique` });
      if (e.radius < 0) out.push({ level: 'error', message: `Souffle de zone : rayon négatif` });
      return out;
    },
  },
  fall: {
    group: 'Afflictions', label: libelleEffet('fall'), icon: 'journal/chute',
    make: () => ({ type: 'fall', target: 'groupe', metres: 4 }),
    refusDOuverture: (e, s) => refusDeLaChute(s, e),
    apply: (e, env) => {
      // LDB 15 l.80-84 ; CRB 037 l.45. Le dé de chaque tombant passe par la PORTE (#1508, `ouvrirChute`).
      const targets = env.targets(e.target, e.heroId);
      const m = Math.max(0, e.metres);
      // `to` pose le groupe hors combat ou les combattants ciblés en combat.
      // Hors combat, l'atterrissage du groupe est une POSE : `poserLeGroupe` (déclencheurs, cap du groupe).
      // Un `to` où le groupe ne se pose pas (faute d'authoring, levée par `refs`) REFUSE l'Effet entier.
      const refus = refusDeLaChute(env.get(), e);
      if (refus) return void refuserGeste(env.get, env.set, refus);
      const sc = env.get().scene;
      const surLaFile = !!env.get().battle && !apresLeReport(env.get());
      if (e.to && surLaFile && sc) for (const c of targets) {
        const { battle, forgerUnId, catalogue } = env.get();
        journaliser(env.get, env.set, emporterHorsDuBord(battle!, c, { idNeuf: forgerUnId, catalogue }), 'etat', { actorId: c.id });
        placerLeCouple(battle, sc, c, e.to, catalogue);
      }
      if (e.to && !surLaFile) poserLeGroupe(env.get, env.set, e.to);
      if (targets.length) {
        env.set(touchActors(env.get()));
        if (m > 0) for (const c of targets) ouvrirChute(env.get, env.set, c, m);
      }
    },
    refs: (e, ctx) => {
      if (!e.to) return [];
      if (!ctx.within(e.to.x, e.to.y)) return [{ level: 'error', message: `Chute : atterrissage (${e.to.x},${e.to.y}) hors de la carte` }];
      const z = e.to.z ?? 0;
      return ctx.walkable(e.to.x, e.to.y, z) ? [] : [{ level: 'error', message: `Chute : atterrissage (${e.to.x},${e.to.y}, étage ${z}) sur une case non marchable` }];
    },
  },
  inflictDisease: {
    group: 'Afflictions', label: libelleEffet('inflictDisease'), icon: 'medical/infection',
    make: (cat) => ({ type: 'inflictDisease', disease: collectionDuCatalogue('maladies', cat)[0]?.id ?? '', heroId: '' }),
    refusDOuverture: (e, s: Jeu & Partial<CatalogueDeLaPartie>, porteurId) => {
      const cible = choisirHeros(s, porteurId, e.heroId);
      if (!cible) return { motif: 'aucuneCible' };
      return porteLaMaladie(cible, e.disease) ? { motif: 'maladieDejaPortee', qui: nomDe(cible), maladie: { id: e.disease } } : null;
    },
    apply: (e, env) => {
      // LDB 20 l.10-14, l.123
      const cible = env.hero(e.heroId);
      if (!cible) return;
      const { catalogue } = env.get();
      const contractee = { ...cible };
      avecLesDus(env.get, env.set, (ouvrir) => {
        const applique = applyContraction(contractee, e.disease, false, ouvrir, dayIndex(env.get().gameTime), undefined, catalogue);
        if (!applique.length) return;
        const dz = garanti(contractee.diseases?.find((d) => d.id === e.disease), e.disease, 'maladie contractée');
        env.mutateHero(cible.id, (h) => ({ ...h, diseases: [...(h.diseases ?? []), structuredClone(dz)] }));
        for (const l of applique) env.get().ecrireAuJournal(l, env.porteurId);
        // VISIBLE (le journal seul ne suffit pas) : effet d'AUTEUR → révélation témoin.
        const disease = refLabel('maladies', { id: e.disease }, undefined, catalogue);
        env.pushReveal({ kind: 'effet', title: t('eff.titreDeMaladie', { disease }), lines: applique, subjectId: cible.id });
      });
    },
  },
  inflictHunger: {
    group: 'Afflictions', label: libelleEffet('inflictHunger'), icon: 'drapeau/affame',
    make: () => ({ type: 'inflictHunger', jours: 1, target: 'groupe' }),
    refusDOuverture: (e, s, porteurId) => refusSansCible(ciblesDuFlow(s, porteurId, e.target ?? 'groupe', e.heroId)),
    apply: infligerLaPrivation('faim'),
  },
  inflictThirst: {
    group: 'Afflictions', label: libelleEffet('inflictThirst'), icon: 'drapeau/affame',
    make: () => ({ type: 'inflictThirst', jours: 1, target: 'groupe' }),
    refusDOuverture: (e, s, porteurId) => refusSansCible(ciblesDuFlow(s, porteurId, e.target ?? 'groupe', e.heroId)),
    apply: infligerLaPrivation('soif'),
  },
  exposureNight: {
    group: 'Afflictions', label: libelleEffet('exposureNight'), icon: 'repos/froid',
    make: () => ({ type: 'exposureNight', kind: 'froid', count: 2, target: 'groupe' }),
    refusDOuverture: (e, s, porteurId) => refusSansCible(ciblesDuFlow(s, porteurId, e.target ?? 'groupe', e.heroId)),
    apply: (e, env) => {
      // LDB 18 l.324-332
      const kind = e.kind;
      const cat = env.get().catalogue;
      const { bande, applique } = exposureWaveBand(env.targets(e.target ?? 'groupe', e.heroId), {
        route: 'exposition-nocturne', volet: kind, difficulte: DIFFICULTE_PAR_DEFAUT, vagues: Math.max(1, e.count ?? 2), etape: null,
        stake: stakeRef('nuit', 'exposition-nocturne', undefined, cat),
      }, cat);
      if (applique.length) { env.set(touchActors(env.get())); applique.forEach((l) => env.get().ecrireAuJournal(l, env.porteurId)); }
      if (bande.length) openSequence(env.get, env.set, { title: t(kind === 'froid' ? 'eff.expoFroidTitre' : 'eff.expoChaleurTitre'), icon: 'repos/froid', purpose: 'test', steps: bande });
    },
  },
  inflictTrauma: {
    group: 'Afflictions', label: libelleEffet('inflictTrauma'), icon: 'journal/critique',
    make: (cat) => ({ type: 'inflictTrauma', trauma: { id: sequelleSemee(cat) }, localisation: 'jambeD', heroId: '' }),
    refusDOuverture: (e, s, porteurId) => refusSansHeros(s, porteurId, e.heroId),
    apply: (e, env) => {
      const cible = env.hero(e.heroId);
      if (!cible) return;
      const depuis = cible.traumas?.length ?? 0;
      const faits = infligerLeTrauma(env.get, env.set, cible, e);
      faits.forEach((f) => env.get().ecrireAuJournal(f, env.porteurId));
      env.pushReveal({ kind: 'effet', title: t('eff.titreDeCritique'), lines: faits, subjectId: cible.id });
      ouvrirLesEcheances(env.get, env.set, garanti(actorIn(env.get(), cible.id), cible.id, 'blessé'), depuis);
    },
  },
  inflictNightmares: {
    group: 'Afflictions', label: libelleEffet('inflictNightmares'), icon: 'drapeau/peur',
    make: () => ({ type: 'inflictNightmares', heroId: '' }),
    refusDOuverture: (e, s, porteurId) => refusSansHeros(s, porteurId, e.heroId),
    apply: (e, env) => {
      // Trauma « Cauchemars » (LDB 21 l.95) posé sur un héros (défaut : le premier).
      const who = env.mutateHero(e.heroId, (h) => ({ ...h, nightmares: true }));
      if (who) env.get().ecrireAuJournal(entreeDeFait(who, { genre: 'psychologie', cible: who.id, camp: campOf(who), trauma: 'cauchemars', valeur: 1 }, { libelle: libelleEffet('inflictNightmares') }), env.porteurId);
    },
  },
  inflictPsychology: {
    group: 'Afflictions', label: libelleEffet('inflictPsychology'), icon: 'drapeau/peur',
    make: () => ({ type: 'inflictPsychology', kind: 'peur', indice: 1, label: t('eff.defaut.vision'), target: 'groupe' }),
    refusDOuverture: (e, s, porteurId) => refusSansCible(exposesALaPsychologie(ciblesDuFlow(s, porteurId, e.target ?? 'groupe', e.heroId), catalogueDu(s))),
    apply: (e, env) => {
      // Source de Peur/Terreur SCÉNIQUE (apparition, présage) : MÊME cascade de Tests de Calme que la
      // Psychologie de rencontre (`openScriptedPsych`, applier 'psychologieDeRencontre' partagé) — jamais un jet
      // silencieux. Frénésie s'octroie déjà via `ops`/`grantPsychTrait` (capacité, pas une affliction testée).
      const heroes = env.targets(e.target ?? 'groupe', e.heroId);
      openScriptedPsych(env.get, env.set, e.kind, Math.max(1, e.indice ?? 1), e.label || t('eff.sceneDePsychologie'), heroes, { difficulty: e.difficulty, echec: e.echec });
    },
  },
  corruptionExposure: {
    group: 'Afflictions', label: libelleEffet('corruptionExposure'), icon: 'navigation/mutation',
    make: () => ({ type: 'corruptionExposure', niveau: 'mineure', nature: 'physique', heroId: '' }),
    refusDOuverture: (e, s: Jeu & Partial<CatalogueDeLaPartie>, porteurId) => {
      const cat = catalogueDu(s);
      return corruptionTarget(s, e.heroId || porteurId, cat) ? null : { motif: 'aucuneCible' };
    },
    apply: (e, env) => {
      // LDB 19 l.29 ; VDM 33 l.39
      const hero = corruptionTarget(env.get(), e.heroId || env.porteurId, env.get().catalogue);
      if (!hero) return;
      const lignes = jouerDesOps(env.get, env.set, hero, [{ op: 'corruptionExposure', niveau: e.niveau, nature: e.nature }],
        { idNeuf: env.get().forgerUnId, auteurId: null, ...(env.label !== undefined && { label: env.label }) });
      if (lignes.length) {
        env.set(touchActors(env.get()));
        lignes.forEach((l) => env.get().ecrireAuJournal(l, env.porteurId));
      }
    },
  },
  giveSin: {
    group: 'Afflictions', label: libelleEffet('giveSin'), icon: 'interface/balance',
    make: () => ({ type: 'giveSin', amount: 1, heroId: '' }),
    refusDOuverture: (e, s, porteurId) => refusSansHeros(s, porteurId, e.heroId),
    apply: (e, env) => {
      // Points de Péché (LDB 40 l.25) : sanction d'auteur, 1 à 3 selon la gravité — appliquée par
      // l'op `sinMod` (COUTURE UNIQUE du Péché, partagée avec les issues d'Activité ACE).
      // Cible : héros désigné, sinon le premier sachant Prier (le Péché vise un Bienheureux).
      const amount = Math.max(1, e.amount ?? 1);
      const cible = env.hero(e.heroId, (heros) => premierPriant(heros, env.get().catalogue));
      if (!cible) return;
      const apres = { ...cible };
      const lines = applyOps(apres, [{ op: 'sinMod', amount }], { idNeuf: env.get().forgerUnId, auteurId: null, now: env.get().gameTime });
      env.mutateHero(cible.id, (h) => ({ ...h, sinPoints: apres.sinPoints, dernierPeche: apres.dernierPeche }));
      for (const l of lines) env.get().ecrireAuJournal(l, env.porteurId);
    },
  },
  waterExposure: {
    group: 'Afflictions', label: libelleEffet('waterExposure'), icon: 'voyage/vague',
    make: () => ({ type: 'waterExposure', mode: 'ingestion', target: 'heros' }),
    refusDOuverture: (e, s, porteurId) => refusSansCible(ciblesDuFlow(s, porteurId, e.target ?? 'heros', e.heroId)),
    apply: (e, env) => openWaterExposure(env.get, env.set, env.targets(e.target ?? 'heros', e.heroId), e),
  },

  // ── Temps & repos ──────────────────────────────────────────────────────
  rest: {
    group: 'Temps & repos', label: libelleEffet('rest'), icon: 'repos/lit',
    make: () => ({ type: 'rest', jours: 1 }),
    moment: 'horsDuCombat',
    refusDOuverture: (_e, s) => refusDuReposClos(s),
    apply: (e, env) => {
      // Repos déclenché par l'éditeur (trigger/dialogue) : ouvre la MODALE DE NUIT (couchage +
      // pitance par héros, prix RAW, bilan globalisé). `lodging` non renseigné dans l'effet ⇒
      // défaut maison (arbitrage de contexte, cf. `placesOfKind`).
      ouvrirLeRepos(env.get, env.set, { places: placesOfKind(e.lodging ?? 'maison'), lieu: sceneLieu(env.get), quality: e.qualiteDuRepos, jours: e.jours ?? 1 });
    },
  },
  interlude: {
    group: 'Temps & repos', label: libelleEffet('interlude'), icon: 'temps/calendrier',
    make: () => ({ type: 'interlude', semaines: 1 }),
    moment: 'horsDuCombat',
    refusDOuverture: (_e, s) => refusDeLInterlude(s),
    apply: (e, env) => {
      // « Entre deux aventures » (LDB 22-23) — via l'action store (pas d'import direct : cycle).
      env.get().ouvrirLInterlude(e.semaines ?? 1);
    },
  },
  confierUneActivite: {
    group: 'Temps & repos', label: libelleEffet('confierUneActivite'), icon: 'temps/calendrier',
    make: (cat) => ({
      type: 'confierUneActivite', activite: { id: '' },
      executant: personneSemee(cat),
    }),
    refusDOuverture: (e, s, porteurId) => (s.interlude ? refusDeConfier(s, porteurId ?? meneurDuMonde(s, catalogueDu(s))?.id, e) : { motif: 'horsDInterlude' }),
    apply: (e, env) => {
      const refus = EFFETS_DU_CORPS.confierUneActivite.refusDOuverture(e, env.get(), env.porteurId);
      if (refus) return void env.get().ecrireAuJournal(entreeDeRefus(refus));
      const employeur = env.porteurId ?? garanti(meneurDuMonde(env.get(), env.get().catalogue), e.type, 'meneur du groupe').id;
      ouvrirLeTravailPaye(env.get, env.set, e, employeur, dataLabel(env.label, t('eff.titreDeFlux')));
    },
    refs: (e, { catalogue = catalogueDuProcessus() }) =>
      fautesDeLActiviteConfiee(e, catalogue).map((faute) => ({ level: 'error', message: `Activité confiée « ${e.activite.id} » : ${faute}` })),
  },
  seFaireAider: {
    group: 'Temps & repos', label: libelleEffet('seFaireAider'), icon: 'temps/calendrier',
    make: (cat) => ({ type: 'seFaireAider', carriere: { id: premierOffert(collectionDuCatalogue('careers', cat), 'Carrière semée par un effet neuf') }, aide: { kind: 'sequence', etapes: [] } }),
    refusDOuverture: (_e, s) => (s.interlude ? null : { motif: 'horsDInterlude' }),
    apply: (e, env) => {
      const refus = EFFETS_DU_CORPS.seFaireAider.refusDOuverture(e, env.get(), env.porteurId);
      if (refus) return void env.get().ecrireAuJournal(entreeDeRefus(refus));
      const employeur = env.porteurId ?? garanti(meneurDuMonde(env.get(), env.get().catalogue), e.type, 'meneur du groupe').id;
      ouvrirLeTravailPaye(env.get, env.set, e, employeur, dataLabel(env.label, t('eff.titreDeFlux')));
    },
  },
  setTime: {
    group: 'Temps & repos', label: libelleEffet('setTime'), icon: 'temps/heure',
    make: () => ({ type: 'setTime', phase: 'nuit' }),
    refusDOuverture: sansRefus,
    apply: (e, env) => {
      // Saut EN AVANT d'une durée, ou jusqu'à la prochaine occurrence de la phase/heure visée (le temps ne recule jamais).
      // `phase` ⊕ `heure` ⊕ `dans` (porté par `setTimeSchema`, defs-scenes/horloge.ts).
      const s = env.get();
      if (e.dans !== undefined) return void jouerFlowEntier(s.avancerLeTemps(e.dans));
      const target = e.phase !== undefined
        ? ancreDePhase(collectionDuCatalogue('calendarPhases', s.catalogue), e.phase)
        : (e.heure ?? 0) * 60 + (e.minute ?? 0);
      jouerFlowEntier(s.avancerLeTemps(minutesUntilNext(s.gameTime, target)));
    },
  },
  delayedEffect: {
    group: 'Temps & repos', label: libelleEffet('delayedEffect'), icon: 'interface/attendre',
    make: () => ({ type: 'delayedEffect', afterMinutes: 60, flow: EMPTY_FLOW, cancelFlag: '' }),
    refusDOuverture: (e, s, porteurId) => (e.auProchainInterlude ? refusDeDifferer(s, porteurId ?? meneurDuMonde(s, catalogueDu(s))?.id, e.flow) : null),
    apply: (e, env) => {
      if (e.auProchainInterlude) {
        const heroId = env.porteurId ?? garanti(meneurDuMonde(env.get(), env.get().catalogue), e.type, 'meneur du groupe').id;
        mettreEnAttente(env.set, { genre: 'differe', heroId, flow: e.flow, label: dataLabel(env.label, t('eff.titreDeFlux')), ...(e.cancelFlag ? { cancelFlag: e.cancelFlag } : {}) });
        return;
      }
      // Échéance absolue (minute `gameTime`), résolue par `scheduleAt` (engine/clock — source unique).
      const { gameTime, catalogue } = env.get();
      const executeAt = scheduleAt(gameTime, e, catalogue);
      env.set((s: Jeu) => avecLaMinuterie(s, { executeAt, flow: e.flow, cancelFlag: e.cancelFlag }, porteurDuFlow(s, env.porteurId)?.compagnie));
    },
  },
};
