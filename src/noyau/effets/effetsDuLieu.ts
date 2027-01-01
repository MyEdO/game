/** Les Effets d’un lieu : passages, navire, combat, commerce, Tests et sorts. */
import { idsDesActeurs } from '../monde/acteurDeScene';
import { collectionDuCatalogue, entreeDe } from '../../data/schemas/catalogue/catalogue';
import { libelleEffet } from '../../data/schemas/defs-scenes/effets';
import type { Jeu } from '../etat';
import type { CatalogueDeLaPartie } from '../machinerieDuNoyau';
import { tableTotale } from '../../lib/tableTotale';
import { tablesPosees } from '../tablesPosees';
import type { PorteurDuFlow } from '../pendings/dialogue';
import { entreeDeFait, faitDeChargement, faitDeJauge, faitDEquipage, sourceDuLot } from '../../engine/faits';
import { catalogueDu } from '../../engine/catalogueDu';
import { refusDesSortsChoisis, sortsImprimes } from '../../engine/sortsDuPnj';
import { possesses } from '../../engine/skills';
import { objetDuNarratif, presetDuNarratif } from '../monde/resolveursDuNarratif';
import { jaugeDuMoral, scoreDuMoral } from '../../engine/crewMorale';
import { jaugesNeuves } from '../../engine/jauges';
import { varierLaJaugeDuNavire, clampSaboteurDR, effectifNominal } from '../shipCrew';
import { HEAL_SKILL } from '../../engine/healing';
import { refusDeSoins } from '../medicFlow';
import { pratiqueLActe } from '../acteDeSoin';
import { refusDuLancer } from '../combat/incantation';
import { openPortAt } from '../voyageEnMer/journee';
import { setVesselHull } from '../voyageEnMer/coque';
import { prendreLaMer, quitterLeNavire } from '../navireDeCampagne';
import { LIEU_NEUF, refDeLieuDe } from '../../data/schemas/grammaire/lieu';
import { batir, developper, refusDeBatir, refusDeDevelopper } from '../developpement';
import { CHASSE, choixDeChasse, herbesARecolter, sitesAUneJournee } from '../recolte';
import { activityById } from '../../engine/activities';
import { refusCandidatActivite } from '../../engine/equipageDEtape';
import { AVAILABILITIES } from '../../engine/types';
import { ouvrirLesJeux, refusDOuvrirLaTaverne, tavernNpcOffers } from '../tavernFlow';
import { refusDeQuitterLaScene, jouerLArrivee } from '../entreeEnScene';
import { refusDOuvrirLaCarte } from '../avanceeDuTrajet';
import { refusDAmorcerLaBataille } from '../massBattleFlow';
import { refusDuMarchand } from '../merchantFlow';
import { embarquerDesVivres, rationsDuVivre, retirerDuVivre } from '../../engine/provisions';
import { refuserGeste } from '../refusVisible';
import { hebergerLePnjGarde } from '../combatPlacement';
import { libererLesPnjsHeberges } from '../cascade';
import { idDansLaSequence, openChoice } from '../rollSeam';
import { refusDeLaPoursuite, startGroundPursuit } from '../pursuitFlow';
import { premierOffert, sorteSemee } from '../../data/schemas/catalogue/semences';
import { campOf } from '../../engine/relations';
import { batailleEnCours } from '../objectifDeBataille';
import { appliquerAuNavire, faitsDesVivres, navireVise } from '../navireOps';
import { espacesDEquipageOccupes } from '../carriers';
import { humanizeRefus } from '../codex/refus';
import { t } from '../../i18n';
import { dataLabel } from '../../data/schemas/dataLabel';
import { nomDe } from '../../engine/nom';
import { entreeDeConsequencePerdue, entreeDeRefus, entreeDeGeste } from '../../engine/journal';
import { soigneurDuSoinPayant } from './soinPayant';
import { choisirHeros } from './environnement';
import type { EffectRefIssue } from './contratDesEffets';
import type { EffectHandlerMap } from './semis';
import { changerDeBloc } from '../combat/alliances';
import { sansRefus, refusDEngagerLaRencontre, ECRANS_D_ETABLISSEMENT, lieuDuPort, refusDuMissileHorsCombat } from './refus';
import { creatureSemee, chasseSemee, lancerDeLEffet, enjeuDuTestEtendu } from './semis';
import { ouvrirLaRecolte, openMedicalAidEffect } from './appliquer';
import { candidatsDuTestEtendu, ouvrirLeTestEtenduDuGroupe, enfonceursDeLaPorte } from './testEtendu';
import { refermer } from '../stateFields';
import { offrirDesRecrues, refusDOffrirDesRecrues } from '../offreDeRecrues';

/** Les Effets d’un lieu : passages, navire, combat, commerce, Tests et sorts. */
export const EFFETS_DU_LIEU: Pick<EffectHandlerMap, 'transition' | 'transitionBack' | 'openWorldMap' | 'setVessel' | 'adjustVessel' | 'leaveVessel' | 'startCombat' | 'changerDeBloc' | 'startPursuit' | 'startMassBattle' | 'openMerchant' | 'ouvrirLEtablissement' | 'offrirDesRecrues' | 'developper' | 'batir' | 'recolter' | 'chasser' | 'openPort' | 'openTavernGames' | 'medicalAid' | 'castSpell' | 'extendedTest' | 'forceDoor'> = {
  // ── Navigation ─────────────────────────────────────────────────────────
  transition: {
    group: 'Navigation', label: libelleEffet('transition'), icon: 'navigation/point-d-entree',
    make: () => ({ type: 'transition', scene: { id: '' }, entry: '' }),
    moment: 'horsDuCombat',
    refusDOuverture: (e) => refusDeQuitterLaScene(e.scene.id),
    apply: (e, env) => {
      const cur = env.get();
      if (cur.scene && !refusDeQuitterLaScene(e.scene.id)) env.set({ previousScene: { id: cur.scene.id, pos: { ...cur.partyPos } } });
      env.get().quitterLaScene(e.scene.id, e.entry);
      if (e.arrivee) jouerLArrivee(env.get, env.set);
    },
    refs: (e, ctx) => ctx.sceneIds.has(e.scene.id) ? [] : [{ level: 'error', message: `Effet → scène inexistante « ${e.scene.id} »` }],
  },
  transitionBack: {
    group: 'Navigation', label: libelleEffet('transitionBack'), icon: 'interface/revenir',
    make: () => ({ type: 'transitionBack' }),
    moment: 'horsDuCombat',
    refusDOuverture: (_e, s) => (s.previousScene ? null : { motif: 'aucuneSceneDOrigine' }),
    apply: (_e, env) => {
      const prev = env.get().previousScene;
      if (prev) {
        env.set(refermer('previousScene'));
        env.get().quitterLaScene(prev.id, undefined, prev.pos);
      }
    },
  },
  openWorldMap: {
    group: 'Navigation', label: libelleEffet('openWorldMap'), icon: 'voyage/cosmopolite',
    make: () => ({ type: 'openWorldMap' }),
    moment: 'horsDuCombat',
    refusDOuverture: (_e, s) => refusDOuvrirLaCarte(s),
    apply: (_e, env) => { env.get().ouvrirLaCarte(); }, // « Partir en voyage » depuis une porte/route de la scène (#T2)
  },
  setVessel: {
    group: 'Navigation', label: libelleEffet('setVessel'), icon: 'voyage/ancre',
    make: (cat) => ({
      type: 'setVessel',
      navire: { id: premierOffert(collectionDuCatalogue('vehicles', cat).filter((v) => v.ship), 'Navire semé par un effet neuf') },
      morale: jaugeDuMoral(cat).base,
    }),
    refusDOuverture: sansRefus,
    apply: (e, env) => {
      // Pose le NAVIRE DE CAMPAGNE (`state.vessel`) — comme le champ de scénario `ContenuDeScenario.vessel`,
      // mais authorable. Jauges neuves (`jaugesNeuves`), le Moral au score authoré ; coque intacte sauf `hull*` authoré.
      const cat = env.get().catalogue;
      const v = entreeDe('vehicles', e.navire.id, cat);
      if (!v?.ship) return;
      const jauges = jaugesNeuves('navire', env.get().gameTime, cat);
      const moral = jaugeDuMoral(cat);
      const uid = env.get().forgerUnId('navire');
      prendreLaMer(env.get, env.set, {
        uid,
        vehicleId: e.navire.id,
        ...(e.label?.trim() ? { label: e.label.trim() } : {}), // #230 — nom d'instance (affichage)
        jauges: e.morale == null ? jauges : { ...jauges, [moral.id]: { ...jauges[moral.id], score: e.morale } },
        ...(e.hullMax != null ? { wounds: { current: e.hullCurrent ?? e.hullMax, max: e.hullMax } } : {}),
        ...(e.saboteurDR != null ? { saboteurDR: e.saboteurDR } : {}),
        ...(e.waterLitres != null ? { waterLitres: Math.max(0, e.waterLitres) } : {}),
        ...(e.vivre && e.provisions != null ? { provisions: embarquerDesVivres([], e.vivre.id, e.provisions, env.get().gameTime) } : {}),
        ...(e.crew && e.crew.length ? { crew: e.crew.filter((h) => h.role && h.count > 0) } : {}),
      });
      env.get().ecrireAuJournal(entreeDeGeste(null, { verbe: 'prendreLeNavire', navire: { id: uid, nom: dataLabel(e.label?.trim() || v.label) } }), env.porteurId);
    },
  },
  adjustVessel: {
    group: 'Navigation', label: libelleEffet('adjustVessel'), icon: 'voyage/ancre',
    make: (cat) => ({ type: 'adjustVessel', morale: jaugeDuMoral(cat).base }),
    refusDOuverture: (_e, s) => (s.vessel ? null : { motif: 'sansNavire' }),
    apply: (e, env) => {
      const vessel = env.get().vessel;
      if (!vessel) { env.get().ecrireAuJournal(entreeDeConsequencePerdue({ libelle: libelleEffet('adjustVessel') }, 'navire'), env.porteurId); return; }
      const source = sourceDuLot({ label: libelleEffet('adjustVessel') });
      const avant = navireVise(env.get())?.coque;
      const next: typeof vessel = { ...vessel };
      const nom = e.label?.trim();
      if (nom && nom !== vessel.label) {
        next.label = nom;
        if (avant) env.get().ecrireAuJournal(entreeDeFait(avant, { genre: 'designation', cible: avant.id, camp: campOf(avant), valeur: 0, designe: { quoi: 'nom', nom: dataLabel(nom) } }, source), env.porteurId);
      }
      if (e.saboteurDR != null) next.saboteurDR = clampSaboteurDR(e.saboteurDR);
      if (e.waterLitres != null) next.waterLitres = Math.max(0, e.waterLitres);
      if (e.vivre && e.provisions != null) {
        // Valeur absolue d'auteur : l'écart s'embarque daté de maintenant, ou se retire du lot le plus vieux au plus jeune.
        const lots = vessel.provisions ?? [];
        const ecart = e.provisions - rationsDuVivre(lots, e.vivre.id);
        next.provisions = ecart >= 0 ? embarquerDesVivres(lots, e.vivre.id, ecart, env.get().gameTime) : retirerDuVivre(lots, e.vivre.id, -ecart);
      }
      if (e.crew && e.crew.length) next.crew = e.crew.filter((h) => h.role && h.count > 0);
      // Blessures de coque, valeurs ABSOLUES d'auteur (#308) : l'écart des Blessures courantes passe par la porte du navire
      // (`appliquerAuNavire`), qui en dit le fait, puis le maximum s'écrit en muet (`setVesselHull`).
      const hullMax = e.hullMax ?? vessel.wounds?.max ?? avant?.wounds.max;
      const hasHullWrite = hullMax != null && (e.hullMax != null || e.hullCurrent != null);
      env.set({ vessel: next });
      const coque = navireVise(env.get())?.coque;
      const sabotage = (next.saboteurDR ?? 0) - clampSaboteurDR(vessel.saboteurDR ?? 0);
      if (coque && sabotage) env.get().ecrireAuJournal(entreeDeFait(coque, faitDeJauge(coque, 'sabotage', sabotage, next.saboteurDR ?? 0), source), env.porteurId);
      const eau = (next.waterLitres ?? 0) - (vessel.waterLitres ?? 0);
      if (coque && eau) env.get().ecrireAuJournal(entreeDeFait(coque, faitDeChargement(coque, 'eauDouce', eau, next.waterLitres ?? 0), source), env.porteurId);
      if (coque) env.get().ecrireAuJournal(faitsDesVivres(coque, vessel.provisions ?? [], next.provisions ?? [], source, env.get().catalogue), env.porteurId);
      if (coque && e.morale != null) env.get().ecrireAuJournal(varierLaJaugeDuNavire(env.get, env.set, coque, jaugeDuMoral(env.get().catalogue), e.morale - scoreDuMoral(vessel.jauges, env.get().catalogue), source), env.porteurId);
      const ajustement = (next.crew ?? []).reduce((n, h) => n + h.count, 0) - (vessel.crew ?? []).reduce((n, h) => n + h.count, 0);
      if (coque && ajustement) {
        env.get().ecrireAuJournal(entreeDeFait(coque, faitDEquipage(coque, 'ajustement', ajustement, espacesDEquipageOccupes(env.get(), next, env.get().catalogue), effectifNominal(next, env.get().catalogue)), source), env.porteurId);
      }
      if (hasHullWrite) {
        const cible = Math.max(0, Math.min(e.hullCurrent ?? hullMax, hullMax));
        const ecart = cible - (vessel.wounds?.current ?? hullMax);
        if (ecart) {
          appliquerAuNavire(env.get, env.set, {
            type: 'ops', on: 'navire',
            ops: [ecart < 0 ? { op: 'wounds', amount: -ecart, ignoreTB: true, ignoreAP: true } : { op: 'heal', amount: ecart }],
          }, { idNeuf: env.get().forgerUnId, auteurId: null, label: libelleEffet('adjustVessel') }).forEach((l) => env.get().ecrireAuJournal(l, env.porteurId));
        }
        setVesselHull(env.get, env.set, cible, hullMax);
      }
    },
  },

  leaveVessel: {
    group: 'Navigation', label: libelleEffet('leaveVessel'), icon: 'voyage/ancre',
    make: () => ({ type: 'leaveVessel', devenir: 'a-quai' }),
    refusDOuverture: (_e, s) => (s.vessel ? null : { motif: 'sansNavire' }),
    apply: (e, env) => {
      const source = sourceDuLot({ label: libelleEffet('leaveVessel') });
      env.get().ecrireAuJournal(env.get().vessel ? quitterLeNavire(env.get, env.set, e.devenir, source) : entreeDeConsequencePerdue(source, 'navire'), env.porteurId);
    },
  },

  // ── Combat & social ────────────────────────────────────────────────────
  startCombat: {
    group: 'Combat & social', label: libelleEffet('startCombat'), icon: 'action/attaquer',
    make: () => ({ type: 'startCombat', encounter: { id: '' } }),
    refusDOuverture: (e, s) => refusDEngagerLaRencontre(s, e.encounter.id),
    apply: (e, env) => { env.get()[batailleEnCours(env.get()) ? 'faireEntrerLaRencontre' : 'lancerLeCombat'](e.encounter.id); },
  },
  changerDeBloc: {
    group: 'Combat & social', label: libelleEffet('changerDeBloc'), icon: 'drapeau/hostilite',
    make: () => ({ type: 'changerDeBloc', camp: 'ennemis' }),
    moment: 'enCombat',
    refusDOuverture: (e, s) => (batailleEnCours(s) ? null : { motif: 'horsCombat', effet: e.type }),
    apply: (e, env) => changerDeBloc(env.get, env.set, e.camp, e.avec),
  },
  startPursuit: {
    group: 'Combat & social', label: libelleEffet('startPursuit'), icon: 'voyage/a-pied',
    make: (cat) => ({ type: 'startPursuit', partyRole: 'fleeing', distance: 4, skill: { id: 'athletisme' }, foes: [{ id: creatureSemee(cat) }] }),
    refusDOuverture: (e, s) => refusDeLaPoursuite(s.party, e.foes),
    ouvreDialogues: (e) => (e.recit ? [e.recit.rejoints.id, e.recit.semes.id] : []),
    apply: (e, env) => { startGroundPursuit(env.get, env.set, { partyRole: e.partyRole, distance: e.distance, escapeAt: e.escapeAt, skill: e.skill.id, foes: e.foes, encounter: e.encounter?.id, rattrapes: e.rattrapes, recit: e.recit && { rejoints: e.recit.rejoints.id, semes: e.recit.semes.id }, policy: e.policy && { ...e.policy, prioritaires: idsDesActeurs(env.get().party, e.policy.prioritaires) } }); },
    refs: (e, ctx) => {
      const cat = catalogueDu(ctx);
      const issues: EffectRefIssue[] = [];
      if (!e.foes?.length) issues.push({ level: 'error', message: 'Poursuite : aucun adversaire' });
      // Chaque adversaire est une RÉFÉRENCE : c'est sur la fiche que se lisent son Mouvement et sa
      // valeur de Test — une référence cassée n'a aucune stat à offrir.
      for (const f of e.foes ?? []) {
        if ('id' in f && !entreeDe('creatures', f.id, cat)) {
          issues.push({ level: 'error', message: `Poursuite → créature inexistante « ${f.id || '(aucune)'} »` });
        }
      }
      return issues;
    },
  },
  startMassBattle: {
    group: 'Combat & social', label: libelleEffet('startMassBattle'), icon: 'outil-de-carte/depart',
    make: () => ({ type: 'startMassBattle', battle: { puissanceAlliee: 50, puissanceEnnemie: 50, plannedRounds: 3 } }),
    moment: 'horsDuCombat',
    refusDOuverture: (_e, s) => refusDAmorcerLaBataille(s),
    apply: (e, env) => { env.get().amorcerLaBataille(e.battle); }, // ouvre l'écran de bataille sur le spec authoré (ADE II 26-29)
  },
  openMerchant: {
    group: 'Combat & social', label: libelleEffet('openMerchant'), icon: 'marchand/panier',
    make: () => ({ type: 'openMerchant', entityId: { id: '' } }),
    refusDOuverture: (e, s) => refusDuMarchand(s, e.entityId.id),
    apply: (e, env) => { env.get().ouvrirLeMarchand(e.entityId.id); }, // ouvre la boutique de l'entité (Marchand inclus dans un dialogue, #2)
  },
  ouvrirLEtablissement: {
    group: 'Combat & social', label: libelleEffet('ouvrirLEtablissement'), icon: 'navigation/point-d-entree',
    make: () => ({ type: 'ouvrirLEtablissement', ecran: 'repos' }),
    refs: (e) => (e.etablissement ? [] : [{ level: 'error', message: 'Effet → aucun établissement du lieu désigné' }]),
    refusDOuverture: (e, s) => (e.etablissement ? ECRANS_D_ETABLISSEMENT[e.ecran].refus(s, e.etablissement.id, e.compagnie?.id) : { motif: 'etablissementNonDesigne' }),
    apply: (e, env) => { if (e.etablissement) ECRANS_D_ETABLISSEMENT[e.ecran].ouvrir(env.get, env.set, e.etablissement.id, e); },
  },
  offrirDesRecrues: {
    group: 'Combat & social', label: libelleEffet('offrirDesRecrues'), icon: 'interface/ajouter',
    make: () => ({ type: 'offrirDesRecrues', profil: '', label: t('eff.defaut.recrues') }),
    refusDOuverture: (e, s) => refusDOffrirDesRecrues(s, e.profil),
    apply: (e, env) => { offrirDesRecrues(env.get, env.set, e.profil, e.label); },
  },
  developper: {
    group: 'Narration', label: libelleEffet('developper'), icon: 'navigation/atelier',
    make: () => ({ type: 'developper', target: { lieu: { id: LIEU_NEUF } } }),
    refs: (e) => (e.target ? [] : [{ level: 'error', message: 'Effet → aucun établissement à développer désigné' }]),
    // Sans `cible` : la composition de l'interlude la remplit et juge son refus (`refusDeLaComposition`).
    refusDOuverture: (e, s) => (e.target ? refusDeDevelopper(s, refDeLieuDe(e.target)) : null),
    apply: (e, env) => { if (e.target) developper(env.get, env.set, refDeLieuDe(e.target), e.entreprise, e.releve?.source); },
  },
  batir: {
    group: 'Narration', label: libelleEffet('batir'), icon: 'navigation/atelier',
    make: (cat) => ({ type: 'batir', sortes: [sorteSemee(cat) ?? ''] }),
    // `sortes` : la composition de l'interlude choisit la sorte et juge son refus (`refusDeLaComposition`).
    refusDOuverture: (e, s) => (e.sorte ? refusDeBatir(s, e.sorte.id) : null),
    apply: (e, env) => { if (e.sorte) for (const entree of batir(env.get, env.set, e.sorte.id, e.niveau ?? 1, env.porteurId, { ...(e.benediction ? { benediction: e.benediction } : {}), ...(e.dieu ? { dieu: e.dieu } : {}) }, e.entreprise)) env.get().ecrireAuJournal(entree, env.porteurId); },
  },
  recolter: {
    group: 'Récompenses', label: libelleEffet('recolter'), icon: 'magie/composante',
    make: () => ({ type: 'recolter', coutEnDR: tableTotale(AVAILABILITIES, () => 1) }),
    refusDOuverture: sansRefus,
    apply: (e, env) => {
      const preneur = env.hero(env.porteurId);
      if (!preneur) return;
      const herbes = herbesARecolter(env.get(), sitesAUneJournee(env.get()));
      if (!ouvrirLaRecolte(env.get, env.set, preneur.id, { dr: env.issue?.sl ?? 0, herbes, coutEnDR: e.coutEnDR })) {
        env.get().ecrireAuJournal({ sorte: 'recolteVide', preneur: nomDe(preneur) }, env.porteurId);
      }
    },
  },
  chasser: {
    group: 'Récompenses', label: libelleEffet('chasser'), icon: 'action/tirer',
    make: (cat) => ({ type: 'chasser', activite: { id: chasseSemee(cat) }, tests: 1 }),
    refusDOuverture: (e, s, porteurId) => {
      const cat = catalogueDu(s);
      const chasseur = choisirHeros(s, porteurId, porteurId);
      const def = activityById(e.activite.id, cat);
      if (!chasseur || !def) return { motif: 'aucuneCible' };
      if (e.terresGardees && chasseur.casier?.gravite) return { motif: 'repondDUnDelit', qui: nomDe(chasseur) };
      return refusCandidatActivite(chasseur, def, cat) ?? null;
    },
    apply: (e, env) => {
      const chasseur = env.hero(env.porteurId);
      if (!chasseur) return;
      const porteur: PorteurDuFlow = { heroId: chasseur.id, ...(env.source === undefined ? {} : { source: env.source }), ...(env.activite === undefined ? {} : { activite: env.activite }) };
      openChoice(env.get, env.set, { ...choixDeChasse(env.get(), idDansLaSequence(env.get, CHASSE, 'test'), chasseur, porteur, e), title: dataLabel(env.label, libelleEffet('chasser')), purpose: 'test' });
    },
  },
  openPort: {
    group: 'Navigation', label: libelleEffet('openPort'), icon: 'voyage/ancre',
    make: () => ({ type: 'openPort', lieu: { id: LIEU_NEUF } }),
    refusDOuverture: (e, s) => (lieuDuPort(s, e.lieu.id) ? null : { motif: 'lieuInconnu', id: e.lieu.id }),
    apply: (e, env) => {
      // SOURCE UNIQUE avec l'accostage en mer (`finishSeaDay`) : `openPortAt` (noyau/voyageEnMer/journee).
      const place = lieuDuPort(env.get(), e.lieu.id);
      if (!place) return;
      openPortAt(env.get, env.set, place);
    },
  },
  openTavernGames: {
    group: 'Combat & social', label: libelleEffet('openTavernGames'), icon: 'navigation/des',
    make: () => ({ type: 'openTavernGames' }),
    refusDOuverture: (_e, s: Jeu & Partial<CatalogueDeLaPartie>) => refusDOuvrirLaTaverne(catalogueDu(s)),
    // Option facultative : sans effet si éteinte (comme interlude). Le PROPOSEUR est celui qui PARLE
    // (`dialogue.speakerId`, posé par l'interaction ou `startDialogue`, sinon `EffectEnv.interlocuteurId`) quand son entité offre
    // une partie (`SceneEntity.tavernGame`) : la table s'ouvre alors sur SON offre. Aucun PNJ n'est
    // nommé ici — tout proposeur en hérite, et une ouverture hors dialogue reste générique.
    apply: (e, env) => {
      const { catalogue: cat, dialogue, scene, campaignNarratif } = env.get();
      if (refusDOuvrirLaTaverne(cat)) return;
      const parle = dialogue?.speakerId ?? env.interlocuteurId;
      const propose = parle && tavernNpcOffers(scene, presetDuNarratif(campaignNarratif), objetDuNarratif(campaignNarratif, cat), cat).some((o) => o.id === parle);
      ouvrirLesJeux(env.get, env.set, propose ? parle : undefined, e.jeu);
    },
  },
  medicalAid: {
    group: 'Combat & social', label: libelleEffet('medicalAid'), icon: 'medical/soins-payants',
    // tarif par défaut : « aide médicale 4-6 pistoles » (LDB 75) → 5 pa
    make: () => ({ type: 'medicalAid', acts: [{ act: 'blessures', montant: { brass: 60 } }], entityId: { id: '' } }),
    refusDOuverture: (e, s) => { const soigneur = soigneurDuSoinPayant(s, e); return 'refus' in soigneur ? soigneur.refus : refusDeSoins(s, undefined, soigneur); },
    apply: (e, env) => { openMedicalAidEffect(env.get, env.set, e); }, // soins payants d'un PNJ : ouvre son infirmerie (actes tarifés)
    // Le soigneur PORTE ses stats (LDB 09 l.30) ; un soigneur absent de la scène, le parse le refuse
    // (`PERSONNAGES_DE_LA_SCENE`).
    refs: (e, ctx) => {
      if (!ctx.entityIds.has(e.entityId.id)) return [];
      const npc = ctx.npcSheet(e.entityId.id);
      const cat = catalogueDu(ctx);
      if (!npc) return [{ level: 'error', message: `Soins payants → le PNJ « ${e.entityId.id} » n'a aucune fiche (ni réf de bestiaire, ni profil, ni preset)` }];
      if (!possesses(npc, { id: HEAL_SKILL }, cat)) return [{ level: 'error', message: `Soins payants → le PNJ « ${e.entityId.id} » ne possède pas la Compétence Guérison` }];
      return (e.acts ?? []).filter((a) => !pratiqueLActe(npc, a.act, cat)).map((a) => ({ level: 'error', message: `Soins payants → le PNJ « ${e.entityId.id} » ne pratique pas l'acte « ${a.act} » (Talent Chirurgie)` }));
    },
  },
  castSpell: {
    group: 'Combat & social', label: libelleEffet('castSpell'), icon: 'magie/puissance',
    make: () => ({ type: 'castSpell', caster: { kind: 'groupe', rang: 1 }, spell: { id: '' }, mode: 'jet' }),
    // Le lancer garanti ne passe pas par `refusDuLancer` (`lancerLeSortGaranti`). #98
    refusDOuverture: (e, s) => {
      const lancer = lancerDeLEffet(s, e);
      if ('refus' in lancer) return lancer.refus;
      if (e.mode === 'forcerLaReussite') return null;
      return refusDuMissileHorsCombat(s, lancer.spell) ?? refusDuLancer(s, lancer.caster, lancer.target, lancer.spell);
    },
    apply: (e, env) => {
      const { get, set } = env;
      const lancer = lancerDeLEffet(get(), e);
      if ('refus' in lancer) return void env.get().ecrireAuJournal(entreeDeRefus(lancer.refus), env.porteurId);
      const { spell, target } = lancer;
      const forcer = e.mode === 'forcerLaReussite';
      const missile = forcer ? null : refusDuMissileHorsCombat(get(), spell);
      if (missile) return void refuserGeste(get, set, missile);
      // Le PNJ de scène incante hébergé : ses écritures et ses étapes le trouvent parmi les acteurs en jeu.
      const caster = hebergerLePnjGarde(get, set, get().scene?.id, lancer.caster);
      if (forcer) {
        // Exécuteur déclaré par `combat/lancement` (table `lancerLeSortGaranti`). #98
        for (const line of tablesPosees().lancerLeSortGaranti(get, set, caster, target, spell.id)) env.get().ecrireAuJournal(line, env.porteurId);
      } else tablesPosees().lancerLeSort(get, set, caster, target, spell.id);
      libererLesPnjsHeberges(get, set);
    },
    // Un PNJ de la scène incante de sa fiche : un sort que son profil imprime (`sortsImprimes`), sinon un sort des listes
    // qu'elle ouvre (`refusDesSortsChoisis`) ; son Talent se juge à l'incantation (`refusDuLancer`).
    refs: (e, ctx) => {
      const lanceur = e.caster.kind === 'entite' ? e.caster.entityId.id : undefined;
      if (lanceur === undefined || !ctx.entityIds.has(lanceur)) return [];
      const npc = ctx.npcSheet(lanceur);
      if (!npc) return [{ level: 'error', message: `Incanter → le PNJ « ${lanceur} » n'a aucune fiche (ni réf de bestiaire, ni profil, ni preset)` }];
      const cat = catalogueDu(ctx);
      const imprimes = sortsImprimes(npc.porteurDeFiche, cat);
      const refus = !imprimes
        ? refusDesSortsChoisis(npc, [e.spell.id], cat) ?? null
        : imprimes.includes(e.spell.id)
          ? undefined
          : { motif: 'horsImprimes', sort: { id: e.spell.id } } as const;
      return refus ? [{ level: 'error', message: `Incanter → le PNJ « ${lanceur} » : ${humanizeRefus(refus, cat)}` }] : [];
    },
  },

  // ── Tests ──────────────────────────────────────────────────────────────
  extendedTest: {
    group: 'Tests', label: libelleEffet('extendedTest'), icon: 'interface/cle',
    make: (cat) => ({ type: 'extendedTest', skill: { id: 'crochetage' }, difficulty: 'intermediaire', label: 'Crocheter la serrure', drCible: 5, flag: '', stake: enjeuDuTestEtendu(cat) }),
    refusDOuverture: (e, s, porteurId) => { const groupe = candidatsDuTestEtendu(s, e, { porteurId }); return 'refus' in groupe ? groupe.refus : null; },
    apply: (e, env) => ouvrirLeTestEtenduDuGroupe(env.get, e, {}, env.porteurId),
  },
  forceDoor: {
    group: 'Tests', label: libelleEffet('forceDoor'), icon: 'action/enfoncer',
    make: () => ({ type: 'forceDoor', label: t('eff.defaut.porte'), BE: 3, B: 10, flag: '' }),
    refusDOuverture: (_e, s) => (enfonceursDeLaPorte(s).length ? null : { motif: 'sansHerosVivant' }),
    apply: (e, env) => {
      // Enfoncer une PORTE/objet à plusieurs (EDO Append. 2) : tout le groupe vivant frappe.
      const heroes = enfonceursDeLaPorte(env.get());
      if (!heroes.length) return;
      env.get().enfoncerLaPorte({ label: e.label, BE: e.BE, B: e.B, rounds: e.rounds, heroIds: heroes, flag: e.flag });
    },
  },
};
