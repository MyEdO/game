/**
 * REPOS — source UNIQUE de la nuit de sommeil (remplace le POC restPartyOvernight de combat/).
 *
 * `sleepParty` est LE moteur de nuit : horloge jusqu'à l'aube (chaque journée de repos se termine
 * à l'aube — le « temps minimum entre deux repos » est le temps lui-même), entretien quotidien #T3
 * (anti-double-comptage), récupération + cauchemars par héros, contagion de promiscuité. Consommé
 * par : la MODALE de Repos (ci-dessous), la nuit de voyage (travelFlow), la clôture d'interlude et
 * la triche de recette (`reposerLeGroupe`).
 *
 * La MODALE (pendingRest) ajoute par-dessus la phase RÉGLAGES par héros (couchage + pitance, coût
 * RAW calculé) ; « Dormir » ouvre ensuite une CHAÎNE de cascades séquentielles influençables (#347,
 * `openRestNight`/`continueRestNights`) — une nuit à la fois, jamais un jet pré-résolu, même pour un
 * repos de plusieurs jours (chaque nuit est reconstruite APRÈS que la précédente ait été validée).
 *
 * RAW :
 *  - CRB 038 l.13 : une récupération au franchissement de jour, puis seulement le sommeil à l’aube.
 *  - Récupération (LDB 18 l.294) : Résistance +20 après « une bonne nuit de sommeil » → DR+BE PB,
 *    + BE/jour inconditionnel — le canon ne module PAS la récupération par la qualité du lit ;
 *  - Prix et chambres : LDB 66 l.12-16, l.28 (`CHAMBRES`, `prixDuCouchage`) ; qualité : `QUALITE_DU_REPOS` (LDB 66 l.5) ;
 *  - Couchages d'un établissement : ACE 23 l.56 (`PendingRest.couchages`) ;
 *  - Dehors : le Test du camp de chaque campeur (LDB 09 l.552, `etapesDuCampDuGroupe`), puis l'Exposition (LDB 18 l.324-332 —
 *    engine/exposure) selon `expositionDeLaNuit` (combat/meteo) ;
 *  - Faim (LDB 18 l.335-341) : un héros sans pitance ne récupère pas (engine/provisions).
 */
import { recuperationAuCamp, trajetDEtape } from './voyageursDuTrajet';
import type { RepriseDuRepos } from './pendings/repos';
import type { PasDeNuit } from './pendings/repos';
import type { CampDeLAube } from './pendings/repos';
import type { IconId } from '../data/schemas/icons';
import type { Combatant } from '../engine/types';
import { type RollBreakdown } from '../engine/modeDeCombat';
import { entreeDeGeste, entreeDeJalon, type EntreeDuJournal, type RecapTone } from '../engine/journal';
import { fireWakeTriggers, reposSansReserve } from './clockHooks';
import { betesHorsRencontre, porteurParId, possessionEnJeu } from './monde/combatants';
import { placeDuPorteur } from './compagnies';
import { touchActors } from './combatOrParty';
import { designeGaranti } from './ligneDeJet';
import { epuiserLesRoundsHorsCombat } from '../engine/conditions';
import { nomDe } from '../engine/nom';
import { nuitDuDormeur } from '../engine/rest';
import { tempsALEntretien } from '../engine/disease';
import { issueDeLaPlaie, issueDeLInfection } from '../engine/cycleDesMaladies';
import { type CouvertDuJour, caleDuGroupe, reservistesAuCamp } from './entretien/journee';
import { type DeferredUpkeepTest, differe } from './entretien/tests';
import { runDailyUpkeep } from './upkeep';
import { mettreALAbri, perilDExposition } from '../engine/exposure';
import { runCascadeImmediate } from './piloteDeCascade';
import { campeursVivants, nightBands, ISSUES_DUES, type NightRowApplier } from './nightBands';
import { coutureStep, dieStep, displayStep } from './etapesSansTest';
import { monoStep } from './rollSeam';
import { ligneReportee } from './jetDeGroupe';
import { pousseSi } from './bandes';
import { tableStep } from './etapesATable';
import { enjeuDuTirage } from './rangeesDeTable';
import { porteursABord } from './conseilDeBord';
import { porteursDesBetes } from './shipCrew';
import { etapesDeContagion, type ContagionSpec } from './contagion';
import { etapeDuRecalcul } from './jaugesALaPorte';
import { etapeDeLEpreuve, etapeDuRisque, etapeDuDestinDeMaladie, etapeDuTemps } from './maladiesALaPorte';
import { membresALaSceneDuGroupe, serviceDuLieu } from './lieuDeLaReserve';
import { calculerLesTestsDExposition, exposer, groupeAuMemeLieu, incubationPendantLeVoyage, type GroupeExpose } from './expositionAMaladie';
import { WORLD_STEP_OWNER } from './pendings/cascade';
import { type BuiltCascadeStep } from './stepBrand';
import type { BatchParticipant, CascadeStep } from './pendings/cascade';
import type { CascadeStepMeta } from './pendings/etape';
import type { Cloture } from './pendings/cloture';
import { isRation } from '../engine/items/inventaire';
import { rationsDeLaCale } from '../engine/provisions';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { regle, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { momentDeLaRecuperation } from '../engine/regimeDesBlessures';
import { stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { testSkillLabel } from '../data/schemas/catalogue/libelles';
import { aubeApresNuits, MINUTES_PER_DAY, dayIndex } from '../engine/clock';
import { etapesDuTrainDeVie, offrirLeTrainDeVie } from './trainDeVie';
import { jouerLEntretienDesRoundsEcoules } from './outOfCombatUpkeep';
import { comptePorteursDeSuite, confierLaSuite, jouerLesClotures } from './effets/suites';
import { MAIN_RENDUE, jouerFlowEntier, type SignalDeSuite } from './effets/marche';
import { attendSonDestin } from './combat/hitModifiers';
import { expositionDeLaNuit } from './combat/meteo';
import { tableDeLocalisation } from './tablesDeLocalisation';
import { bus, EVT } from './bus';
import type { Jeu } from './etat';

import type { Get, Set } from './flowTypes';
import { dataLabel } from '../data/schemas/dataLabel';
import { listeEt, t } from '../i18n';
import { garanti } from '../lib/garanti';
import { libelleDuLitteral } from './libelles';
import {
  CHAMBRES,
  chambresDuRepos,
  type CouchageDeLaNuit,
  couchageDuRepos,
  type CouchageEnChambre,
  COUCHAGES_EN_CHAMBRE,
  type CouchageSansChambre,
  idDeChambre,
  LIBELLES_DE_CHAMBRE,
  lireLaChambre,
  type PendingRest,
  type RestFood,
  type RestLodging,
  type RestPlaces,
  type SceneRestPlaces,
} from './chambresDuRepos';
import {
  etapeDeResistanceDuCamp,
  etapesDeLaMarche,
  etapesDuCampDuGroupe,
  expositionDuCamp,
  lendemainDeLInfection,
  SKILL_RESISTANCE,
  TABLES_DE_LA_NUIT,
  UPKEEP_STEP_ICON,
  VOLEURS,
} from './camp';

export type RestKind = keyof SceneRestPlaces;

/** L'offre par DÉFAUT d'un contexte nommé (`kind`, faute de `lodging` explicite fourni par
 *  l'effet `rest` / halte de voyage) — dormir dehors reste toujours possible (choix personnel :
 *  on peut manger à l'auberge et dormir à la belle étoile). */
export function placesOfKind(kind: RestKind): RestPlaces {
  return kind === 'auberge' ? { auberge: true, camp: true } : kind === 'maison' ? { maison: true, camp: true } : { camp: true };
}

/** Entrée du PROCÈS-VERBAL (bilan multi-jets, réutilisable : jour de mer #232, chronique de voyage…).
 *  Une ligne = un jet de ROUTINE déjà résolu (témoin), en LECTURE SEULE ; un jet de nuit de repos est une ÉTAPE de
 *  cascade influençable (`noyau/cascade.ts`, #347). */
export interface NightEntry {
  id?: string;
  actorId?: string;
  icon?: IconId;
  label: string;
  /** Le jet (base + mods = cible · d100 · DR). */
  d?: RollBreakdown;
  /** Issue / note du jet (« +7 PB », « jour 4/6 »), rédigée par l'hôte, entrées jointes par une espace. */
  issue?: EntreeDuJournal[];
  /** RUBRIQUE de la ligne : les lignes consécutives d'une MÊME rubrique (les contributeurs d'un même
   *  Test d'équipage) se lisent sous UNE rubrique, sans répéter l'en-tête. */
  group?: string;
  /** Vocabulaire PARTAGÉ (#349) — `RecapTone`, `engine/journal.ts` (même trio que le ton d'une entrée). */
  tone?: RecapTone;
  /** Relance de Chance déjà consommée sur CETTE ligne (LDB 12 l.40 : une relance max par Test). */
  rerolled?: boolean;
  /** ENJEU du jet consigné (#1117 L1b) — la RÉFÉRENCE de donnée, jamais un texte : l'entrée de PV
   *  porte ce que l'ÉTAPE mettait en jeu (`CascadeStep.stake`, recopié à l'émission). Rendu UNE fois
   *  par rubrique (`group`) — l'enjeu est celui de l'étape, pas de chaque ligne. */
  stake?: CascadeStep['stake'];
}

/** CRB 038 l.13. Récupération en fin de jour : résoudre la journée avant les heures qui restent jusqu’à l’aube. */
export function pasDeNuit(s: ReturnType<Get>): PasDeNuit {
  const { gameTime: debut, catalogue } = s;
  const aube = aubeApresNuits(debut, 1, catalogue);
  const borne = (dayIndex(debut) + 1) * MINUTES_PER_DAY;
  const minuit = momentDeLaRecuperation(catalogue) === 'finDuJour' && borne < aube;
  return { debut, fin: minuit ? borne : aube, minuit };
}

/** L'aube du groupe reste indépendante de la clôture du jour, même pour une nuit commencée après minuit. */
export function reveillerLeGroupe(get: Get, set: Set): void {
  if (momentDeLaRecuperation(get().catalogue) !== 'finDuJour') return;
  const lignes = fireWakeTriggers(get, set, get().party);
  if (lignes.length) get().ecrireAuJournal(lignes.map(({ entree }) => entree));

}

/** Les nuits du groupe, l'une après l'autre : l'horloge, l'entretien et ses Tests, puis le sommeil des dormeurs, chaque
 *  Test qu'un siège tient ouvert chez lui. Le couvert de l’interlude ne dispense pas de son travail (#6164 c.7655114408). */
export function sleepParty(
  get: Get,
  set: Set,
  days = 1,
  opts: { fedDaily?: CouvertDuJour; travail?: boolean; suite?: Cloture[] } = {},
): void {
  const nuits = Math.max(1, Math.floor(days));
  get().ecrireAuJournal([entreeDeJalon({ flux: 'repos', moment: 'ouverture', jours: nuits })]);
  reprendreLeRepos(get, set, {
    debut: get().gameTime, nuits, rang: 0, fedDaily: opts.fedDaily, travail: opts.travail, suite: opts.suite ?? [], phase: { genre: 'aube' },
  });
}

/** Le repos s'arrête à la minute où la réserve de la coque s'épuise (`reposSansReserve`).
 *  LDB 18 l.294 ; MSRC 55 l.38 ; CRB 021 l.203 ; LDB 16 l.76, l.105 ; DPG 30 l.117 ; #4855 */
export function reprendreLeRepos(get: Get, set: Set, reprise: RepriseDuRepos): void {
  if (get().battle || get().partyWiped) return;
  const n = reprise.nuits;
  let phase = reprise.phase;
  const confierLeRepos = (rang: number, attente: RepriseDuRepos['phase']): void =>
    confierLaSuite(set, [{ verbe: 'reprendreLeRepos', reprise: { ...reprise, rang, phase: attente } }]);

  /** Joue les Tests d'une nuit, arrêtés aux vrais choix ; rend `false` quand l'un d'eux a pris la main, le repos confié
   *  à sa clôture au rang `rang`, à sa phase `suite`. */
  const jouerLesTestsDuRepos = (etapes: BuiltCascadeStep[], rang: number, suite: RepriseDuRepos['phase']): boolean => {
    if (!etapes.length) return true;
    const finSurArret = displayStep({
      id: `suite-repos-${rang}-${suite.genre}`, kind: 'suiteDuRepos', label: t('rf.nuit'), worldOwner: true,
      meta: { repriseDuRepos: { ...reprise, rang, phase: suite } },
    });
    return !!runCascadeImmediate(get, set, etapes, { title: t('rf.nuit'), purpose: 'upkeep', arret: 'vraisChoix' }, finSurArret);
  };

  const quotidien = momentDeLaRecuperation(get().catalogue) === 'finDuJour';
  const reposDepuis = reprise.travail ? undefined : reprise.debut;
  for (let rang = reprise.rang; rang < n;) {
    if (phase.genre === 'aube') {
      const pas = pasDeNuit(get());
      const court = reposSansReserve(get, pas.fin - pas.debut);
      if (court !== undefined) {
        jouerLesClotures(get, set, [{ verbe: 'avancerHorloge', minutes: court }, { verbe: 'reprendreLeRepos', reprise: { ...reprise, rang: n } }]);
        return;
      }
      phase = { genre: 'horloge', pas };
      if (jouerLEntretienDesRoundsEcoules(get, set, pas.fin - pas.debut, pas.fin) === MAIN_RENDUE) {
        confierLeRepos(rang, phase);
        return;
      }
    }
    if (phase.genre === 'horloge') {
      const { pas } = phase;
      const minutes = pas.fin - pas.debut;
      const contagion = calculerLesTestsDExposition(get, set, minutes, [groupeAuMemeLieu(get, set)]);
      const signal = get().avancerLHorloge(minutes);
      phase = { genre: 'entretien', contagion, pas };
      if (signal === MAIN_RENDUE) {
        confierLeRepos(rang, phase);
        return;
      }
    }

    if (phase.genre === 'entretien') {
      const contagion = [...phase.contagion];
      const deferred: DeferredUpkeepTest[] = [];
      const camps: BuiltCascadeStep[] = [];
      let camp: CampDeLAube | undefined;
      const { pas } = phase;
      const avant = comptePorteursDeSuite(get());
      set({ lastNightDay: dayIndex(get().gameTime) });
      runDailyUpkeep(get, set, {
        fedDaily: reprise.fedDaily, reposDepuis, onDeferTest: (d) => deferred.push(d), onContagion: (c) => contagion.push(c),
        onCamp: (campeurs, day) => {
          if (day === dayIndex(pas.fin)) camp = { campeurs: campeurs.map((h) => h.id), jour: day };
          else camps.push(...etapesDuCampDuGroupe(get, campeurs, day));
        },
      });
      const s = get();
      phase = { genre: 'tests', pas, camp, etapes: [...nightBands([...deferredUpkeepSteps(s, deferred, 0, s.catalogue), ...camps]), ...etapesDeContagion(get, set, contagion)] };
      if (comptePorteursDeSuite(get()) > avant) {
        confierLeRepos(rang, phase);
        return;
      }
    }

    if (phase.genre === 'tests') {
      const { etapes, pas, camp } = phase;
      phase = pas.minuit ? { genre: 'aube' } : { genre: 'sommeil', camp };
      if (!jouerLesTestsDuRepos(etapes, rang, phase)) return;
      if (phase.genre === 'aube') continue;
    }
    const { camp } = phase;
    if (quotidien) reveillerLeGroupe(get, set);
    const { catalogue } = get();
    const { etapes, journal } = etapesDesDormeurs(get, { jour: dayIndex(get().gameTime) - 1, reposDepuis }, () => false, rang > 0 ? (h) => epuiserLesRoundsHorsCombat(h, catalogue) : undefined);
    set(touchActors(get()));
    if (journal.length) get().ecrireAuJournal(journal);
    if (camp) etapes.push(...etapesDuCampDuGroupe(get, campeursVivants(get, camp.campeurs), camp.jour));
    bus.emit(EVT.SCENE_DIRTY);
    rang++;
    phase = { genre: 'aube' };
    if (!jouerLesTestsDuRepos(nightBands(etapes), rang, phase)) return;
  }

  offrirLeTrainDeVie(get, set); // LDB 08 l.97-99 : offert à son siège, jamais tranché d'office
  jouerLesClotures(get, set, reprise.suite);
}

/** La nuit des dormeurs du groupe, de ses bêtes et de ses serviteurs (`nuitDuDormeur`) : un Test, une étape ; ce qui s'applique sans Test se
 *  dit au journal rendu. `dehors` : qui dort dehors. `avant` : ce que chacun passe avant sa nuit. LDB 18 l.294 ; LDB 21 l.95 ; DSLF 119 l.33 ; #4804 */
function etapesDesDormeurs(get: Get, journee: Parameters<typeof nuitDuDormeur>[2], dehors: (h: Combatant) => boolean, avant?: (h: Combatant) => EntreeDuJournal[]): { etapes: BuiltCascadeStep[]; journal: EntreeDuJournal[] } {
  const { party, catalogue } = get();
  const etapes: BuiltCascadeStep[] = [];
  const journal: EntreeDuJournal[] = [];
  const auCamp = recuperationAuCamp(trajetDEtape(get(), 'groupe')?.stage?.results ?? [], catalogue);
  for (const h of [...party, ...betesHorsRencontre(get())]) {
    if (h.dead || attendSonDestin(get(), h)) continue;
    if (avant) journal.push(...avant(h));
    journal.push(...nuitDuDormeur(h, (spec) => {
      const test = garanti(spec.test, spec.kind, 'Test du dormeur');
      pousseSi(etapes, monoStep({ id: `${spec.kind}-${h.id}`, kind: spec.kind, actor: h, label: dataLabel(spec.label), icon: garanti(UPKEEP_STEP_ICON[spec.kind], spec.kind, 'icône du Test du dormeur'),
        rollLabel: garanti(testSkillLabel(test, catalogue), spec.kind, 'compétence du Test du dormeur'), difficulty: garanti(spec.difficulty, spec.kind, 'Difficulté du Test du dormeur'),
        stake: stakeRef('nuit', spec.kind, undefined, catalogue),
        ligne: { test }, meta: spec.meta as CascadeStepMeta }, catalogue));
    }, journee, catalogue, dehors(h) ? auCamp : undefined));
  }
  return { etapes, journal };
}

/** Une bête couche avec son propriétaire (`avec-son-proprietaire`), un membre de la réserve logé à la scène du groupe à son
 *  couchage, hors d'une chambre. LDB 20 l.200 ; LDB 66 l.28 ; MDG 75 l.7 ; #6306 */
function groupesDeLaNuit(get: Get, set: Set, p: PendingRest): GroupeExpose[] {
  const parCouchage = new Map<RestLodging, GroupeExpose>();
  for (const porteur of [...porteursABord(get, set), ...porteursDesBetes(get, set)]) {
    const couchage = porteur.id === WORLD_STEP_OWNER ? 'bord' : p.perHero[possessionEnJeu(get(), porteur.id)?.ownerId ?? porteur.id]?.lodging;
    if (!couchage) continue;
    parCouchage.set(couchage, [...(parCouchage.get(couchage) ?? []), porteur]);
  }
  // MyEdO/game#5315
  const s = get();
  for (const { heros, lieu } of membresALaSceneDuGroupe(s)) {
    const dormeur = placeDuPorteur(s, heros.id)?.heros ?? heros;
    if (dormeur.dead) continue;
    const { couchage } = serviceDuLieu(dormeur, lieu.noeud, s);
    if (couchage && !lireLaChambre(couchage)) parCouchage.set(couchage, [...(parCouchage.get(couchage) ?? []), ...exposer(s, [heros])]);
  }
  return [...parCouchage.values()];
}

// ── CASCADE de NUIT (régime SÉQUENTIEL influençable, cf. cascade.ts) : chaque jet subi devient une
//    ÉTAPE (Lancer → Chance/Résilience → Valider, qui VERROUILLE le jet avant le suivant). La
//    CONSÉQUENCE par `kind` réutilise les primitives PURES (applyRecoveryDay…) et l'échec d'Exposition unique
//    (`appliquerLEchecDExposition`), communes à la nuit réglée et à celles de `sleepParty`. Une défaillance
//    impacte la suite (escalade Exposition, abri → nombre de jets) → c'est pourquoi c'est séquentiel.

/** Symptôme JOUÉ par un Test d'entretien différé, quand le producteur en nomme un — l'ENTRÉE que la
 *  clé d'enjeu doit nommer pour que le renvoi descende à SA fiche (et non à l'intro du chapitre). */
function symptomOf(meta: CascadeStepMeta | undefined): string | undefined {
  return typeof meta?.symptom === 'string' ? meta.symptom : undefined;
}

/** CRB 038 l.31, CRB 039 l.173-175. Les avances sans repos peuvent franchir plusieurs
 *  minuits. Recalculer le jet du lendemain après l'issue validée du jour, y compris
 *  à la reprise de la cascade. Une Infection résorbée n'appelle plus de jet. */
export function denouerLaPlaie(get: Get, set: Set, band: CascadeStep, row: BatchParticipant, hero: Combatant, ctx: { steps: CascadeStep[]; index: number }): ReturnType<NightRowApplier> {
  const cat = get().catalogue;
  const jour = Number(row.meta?.day ?? band.meta?.day);
  const fin = Number(row.meta?.dernierJour);
  const echec = band.kind === 'infection-plaie' && !row.result!.success;
  const temps: DeferredUpkeepTest[] = [];
  const ouvrir = tempsALEntretien(differe(get, set, hero, jour, (test) => { temps.push(test); }, cat), cat);
  const applique = band.kind === 'plaie-ouverte'
    ? issueDeLaPlaie(hero, row.result!.success)
    : echec ? issueDeLInfection(hero, ouvrir, cat) : [];
  return { applique, insert: [...deferredUpkeepSteps(get(), temps, ctx.steps.length, cat), ...lendemainDeLInfection(hero, jour, fin, cat)] };
}

/** Les campeurs de la nuit réglée `p` qui finit à l'aube `aube` : le groupe qui dort dehors, et les réservistes non logés de
 *  sa compagnie (`reservistesAuCamp`), sauf la nuit à bord. LDB 09 l.552 ; MyEdO/game#5859 */
export function campeursDeLaNuit(get: Get, p: PendingRest, aube: number): Combatant[] {
  const aBord = Object.values(p.perHero).some(({ lodging }) => lodging === 'bord');
  return [...get().party.filter((h) => !h.dead && !attendSonDestin(get(), h) && p.perHero[h.id]?.lodging === 'dehors'), ...(aBord ? [] : reservistesAuCamp(get(), aube))];
}

/** Convertit les Tests d'entretien DIFFÉRÉS (`runDailyUpkeep` onDeferTest — Faim/Soif/maladie/
 *  convalescence/dessoûlage, nuit d'un membre de la réserve) en étapes de cascade influençables, chacune au porteur de son
 *  dé (`porteurParId`, héros ou PNJ hébergé), avec leur enjeu verbatim (`stakes.json`)
 *  quand il est documenté. SOURCE UNIQUE partagée par la nuit (`buildNightCascade`) et l'avance
 *  d'horloge (`avancerLeTemps`). `startIndex` = décalage d'id quand d'autres étapes précèdent (marche forcée). #5350 */
export function deferredUpkeepSteps(
  s: Jeu, deferred: DeferredUpkeepTest[], startIndex = 0, cat: Catalogue = catalogueDuProcessus(),
): BuiltCascadeStep[] {
  const steps: BuiltCascadeStep[] = [];
  // Une bande se place au premier porteur rencontré. Reporter les récupérations après toutes les
  // plaies du même jour, y compris si le premier blessé du groupe n’a aucune plaie (CRB 038 l.13+31).
  const tests = momentDeLaRecuperation(cat) === 'finDuJour' ? [...deferred].sort((a, b) =>
    a.day - b.day || Number(a.kind === 'recuperation') - Number(b.kind === 'recuperation')) : deferred;
  for (const t of tests) {
    const id = `${t.kind}-${t.heroId}-j${t.day}-${startIndex + steps.length}`;
    if (t.kind === 'echeance-de-jauge' && t.heroId === WORLD_STEP_OWNER) {
      pousseSi(steps, etapeDuRecalcul(id, t.heroId, t, t.day));
      continue;
    }
    const h = porteurParId(s, t.heroId);
    if (!h || h.dead || (attendSonDestin(s, h) && !ISSUES_DUES.has(t.kind))) continue;
    if (t.kind === 'temps-de-maladie') {
      pousseSi(steps, etapeDuTemps(id, h.id, t, { day: t.day }));
      continue;
    }
    if (t.kind === 'destin-de-maladie') {
      pousseSi(steps, etapeDuDestinDeMaladie(id, h.id, t, { day: t.day }, cat));
      continue;
    }
    if (t.kind === 'echeance-de-jauge') {
      pousseSi(steps, etapeDuRecalcul(id, h.id, t, t.day));
      continue;
    }
    if (t.kind === 'epreuve-de-maladie') {
      pousseSi(steps, etapeDeLEpreuve(id, h.id, t.tirage.epreuve, dataLabel(t.label), { day: t.day }, cat));
      continue;
    }
    if (t.kind === 'risque-de-maladie') {
      steps.push(etapeDuRisque(id, h.id, t, cat));
      continue;
    }
    // MSRC 55 l.74 ; LDB 20 l.170
    if (t.tirage) {
      pousseSi(steps, tableStep({ id, kind: t.kind, label: dataLabel(t.label), icon: UPKEEP_STEP_ICON[t.kind],
        actorId: h.id, table: { tableId: tableDeLocalisation(t.tirage.forme, cat) }, stake: stakeRef('nuit', t.kind, undefined, cat), meta: { ...t.meta, day: t.day } as CascadeStepMeta }));
      continue;
    }
    const st = monoStep({ id, kind: t.kind, actor: h, label: dataLabel(t.label),
      // La compétence se DÉRIVE des ids quand le producteur les porte (Dessoûlage = Résistance à
      // l'alcool, LDB 09 l.483) ; sans ids, le repli reste la Résistance de l'entretien (LDB 18 l.336).
      icon: UPKEEP_STEP_ICON[t.kind] ?? 'navigation/des', rollLabel: testSkillLabel(t.test ?? {}, cat) ?? SKILL_RESISTANCE(cat),
      difficulty: t.difficulty, ...(t.contexte ? { contexte: t.contexte } : {}),
      // L'ENTRÉE JOUÉE (le symptôme dû ce jour) entre dans la clé : le renvoi descend à SA fiche.
      stake: stakeRef('nuit', t.kind, { entryId: symptomOf(t.meta as CascadeStepMeta | undefined) }, cat),
      // Ligne montée par le wrapper d'entretien (`entretien/tests.ts`, `rollStep`) AU MOMENT du Test dû : la
      // remonter ici la calculerait sur un héros que l'entretien a changé entre-temps.
      montee: ligneReportee(t),
      teste: designeGaranti(t.test ?? {}, t.kind),
      // Le JOUR rejoint le `meta` : il entre dans la CLÉ de bande (`nightBands`) — trois jours
      // franchis font trois bandes de Dessoûlage, pas trois rangées de même id dans une seule.
      meta: { ...t.meta, day: t.day } as CascadeStepMeta }, cat);
    if (!st) continue;
    steps.push(st);
  }
  return steps;
}

/**
 * Construit la cascade d'UNE nuit (single-night INTERACTIVE) : avance l'horloge à l'aube, applique
 * l'entretien et la récupération sans jet, puis monte les étapes influençables. Réutilise les calculs
 * et les bandes de Contraction communs avec `sleepParty`. Renvoie les étapes et l'horloge avant et
 * après le repos.
 */
export function buildNightCascade(get: Get, set: Set, p: PendingRest, opts: { fedDaily?: CouvertDuJour; extraContagion?: ContagionSpec[] } = {}): { steps: BuiltCascadeStep[]; slept: { from: number; to: number } } {
  const from = get().gameTime;
  protegerAuCoucher(get, p);
  const pas = { debut: from, fin: aubeApresNuits(from, 1, get().catalogue), minuit: false };
  const { contagion, signal } = avancerLaNuitReglee(get, set, p, pas);
  jouerFlowEntier(signal);
  const entretien = effectuerLEntretienDeLaNuitReglee(get, set, p, pas, contagion, opts.extraContagion ?? [], { fedDaily: opts.fedDaily });
  reveillerLeGroupe(get, set);
  const steps = construireLesEtapesDeLaNuitReglee(get, set, p, pas, entretien);
  return { steps, slept: { from, to: get().gameTime } };
}

export type RepriseDeLaNuitReglee =
  | { phase: 'apresMinuit' }
  | { phase: 'entretien'; pas: PasDeNuit; contagion: ContagionSpec[] }
  | { phase: 'etapes'; pas: PasDeNuit; entretien: BuiltCascadeStep[] };

export function protegerAuCoucher(get: Get, p: PendingRest): void {
  // CRB 037 l.57-59 ; #6164 c.7652158286. Un couchage couvert protège dès le coucher.
  for (const h of get().party) {
    const couchage = p.perHero[h.id]?.lodging;
    if (!couchage || !h.activeEffects?.some(perilDExposition)) continue;
    const nuit = expositionDeLaNuit(get);
    if (couchage !== 'dehors' || (nuit.tente && !nuit.tests)) {
      const abri = mettreALAbri(h, get().catalogue);
      if (abri.length) get().ecrireAuJournal(abri);
    }
  }
}

export function avancerLaNuitReglee(get: Get, set: Set, p: PendingRest, pas: PasDeNuit): { contagion: ContagionSpec[]; signal: SignalDeSuite } {
  const minutes = pas.fin - pas.debut;
  const contagion = calculerLesTestsDExposition(
    get, set, minutes, groupesDeLaNuit(get, set, p), p.travelHalt ? incubationPendantLeVoyage(get) : undefined,
  );
  return { contagion, signal: get().avancerLHorloge(minutes, campeursDeLaNuit(get, p, pas.fin).map((h) => h.id)) };
}

/** LDB 18 l.200, l.340 ; LDB 20 l.106, l.129, l.157 ; LDB 66 l.14 */
export function effectuerLEntretienDeLaNuitReglee(
  get: Get, set: Set, p: PendingRest, pas: PasDeNuit, exposition: readonly ContagionSpec[], extraContagion: readonly ContagionSpec[],
  couvert: Pick<Parameters<typeof runDailyUpkeep>[2], 'fedDaily' | 'nuitPayee'> = {},
): BuiltCascadeStep[] {
  // Le second pas d'une nuit coupée à minuit n'ouvre pas de nuit d'écurie. LDB 66 l.14
  const nuitOuverte = get().lastNightDay === dayIndex(get().gameTime);
  set({ lastNightDay: dayIndex(get().gameTime) });
  const contagion = [...exposition];
  const deferred: DeferredUpkeepTest[] = [];
  const camps: BuiltCascadeStep[] = [];
  const jeuneurs = new Set(get().party.filter((h) => p.perHero[h.id]?.food === 'rien').map((h) => h.id));
  runDailyUpkeep(get, set, { ...couvert, jeuneurs, reposDepuis: pas.debut,
    maitresALAuberge: nuitOuverte ? [] : get().party.filter((h) => p.perHero[h.id] && toitDuCouchage(p.perHero[h.id].lodging) === 'auberge').map((h) => h.id),
    onDeferTest: (t) => deferred.push(t), onContagion: (c) => contagion.push(c),
    // Le camp de cette aube se joue après le sommeil (`etapesDuSommeil`).
    onCamp: (campeurs, day) => { if (day !== dayIndex(pas.fin)) camps.push(...etapesDuCampDuGroupe(get, campeurs, day)); } });
  const s = get();
  const { catalogue } = s;
  const steps: BuiltCascadeStep[] = [];
  // MARCHE FORCÉE de la journée de voyage (LDB 51 l.195) : un jet par héros — la chaîne ouvre la cascade.
  steps.push(...etapesDeLaMarche(get, p.travelMarch ?? []));
  // Tests d'entretien DIFFÉRÉS (faim, soif, maladie, convalescence, dessoûlage) → étapes influençables.
  steps.push(...deferredUpkeepSteps(s, deferred, steps.length, catalogue), ...camps);
  // LDB 20 l.200 ; MDG 75 l.7 ; LDB 66 l.5
  steps.push(...etapesDeContagion(get, set, [...contagion, ...extraContagion]));
  return steps;
}

/** L'étape de la table `tableId` de `tables.json` pour `actorId`, sous le jour et la bête liée de `meta`, puis la couture
 *  derrière laquelle la nuit reprend, le Test qu'une rangée ouvre joué. AA 66 l.9 ; LDB 66 l.26 */
export function tirerLaTableDeLaNuit(
  tableId: keyof typeof TABLES_DE_LA_NUIT, actorId: string, cat: Catalogue, meta?: CascadeStepMeta,
): BuiltCascadeStep[] {
  const { label, icon } = TABLES_DE_LA_NUIT[tableId];
  const id = `${tableId}-${meta?.beteLiee ?? actorId}`;
  const table = tableStep({ id, kind: 'tableDuRepos', label: t(label), icon, actorId, table: { tableId }, stake: enjeuDuTirage(tableId, cat), ...(meta ? { meta } : {}) });
  return table ? [table, coutureStep({ id: `${id}-fin`, kind: 'suiteDuRepos', label: t('rf.nuit'), actorId })] : [];
}

/** Les voleurs de la nuit réglée `p` : leur table pour le dormeur de la chambre commune, le dé qui le désigne d'abord
 *  quand ils sont plusieurs. LDB 66 l.26 ; TAV 22 l.15 ; MyEdO/game#7698 */
function voleursDeLaChambreCommune(get: Get, p: PendingRest): BuiltCascadeStep[] {
  const { catalogue, party } = get();
  if (!regle(VOLEURS, catalogue)) return [];
  const dormeurs = party.filter((h) => !h.dead && !attendSonDestin(get(), h) && p.perHero[h.id]?.lodging === 'commune');
  if (dormeurs.length < 2) return dormeurs.flatMap((h) => tirerLaTableDeLaNuit(VOLEURS, h.id, catalogue));
  const steps: BuiltCascadeStep[] = [];
  pousseSi(steps, dieStep({
    id: 'dormeur-vise', kind: 'cibleDuVol', worldOwner: true, icon: TABLES_DE_LA_NUIT[VOLEURS].icon,
    label: t('step.dormeurVise', { dormeurs: dormeurs.map((h, i) => `${i + 1} ${nomDe(h)}`).join(', ') }),
    spec: { n: 1, sides: dormeurs.length }, stake: enjeuDuTirage(VOLEURS, catalogue), meta: { candidats: dormeurs.map((h) => h.id) },
  }));
  return steps;
}

/** Les Tests de la nuit réglée, puis la couture d'où part le sommeil (`etapesDuSommeil`), à l'état qu'ils laissent ; sans
 *  eux, le sommeil seul. LDB 16 l.92 ; LDB 51 l.195 ; LDB 18 l.294 */
export function construireLesEtapesDeLaNuitReglee(
  get: Get, set: Set, p: PendingRest, pas: PasDeNuit, entretien: readonly BuiltCascadeStep[],
): BuiltCascadeStep[] {
  get().ecrireAuJournal([entreeDeJalon({ flux: 'repos', moment: 'ouverture', jours: 1 })]);
  const tests = [...entretien, ...etapesDuTrainDeVie(get)]; // LDB 08 l.97-99
  if (!tests.length) return etapesDuSommeil(get, set, p, pas);
  return [...nightBands(tests, get), coutureStep({ id: 'sommeil', kind: 'suiteDuRepos', label: t('rf.nuit'), meta: { sommeil: { p, pas } } })];
}

/** Le sommeil de la nuit réglée : ce qui s'y applique sans Test, les Tests des dormeurs, puis le camp et les voleurs. */
export function etapesDuSommeil(get: Get, set: Set, p: PendingRest, pas: PasDeNuit): BuiltCascadeStep[] {
  const log: EntreeDuJournal[] = [];
  const { catalogue } = get();

  const dormeurs = etapesDesDormeurs(get, { jour: dayIndex(pas.fin) - 1, reposDepuis: pas.debut }, (h) => p.perHero[h.id]?.lodging === 'dehors');
  const steps = [...dormeurs.etapes];
  log.push(...dormeurs.journal);

  const campeurs = campeursDeLaNuit(get, p, pas.fin);
  if (campeurs.length) {
    const day = dayIndex(pas.fin);
    const nuit = expositionDeLaNuit(get);
    if (nuit.tente && nuit.severite !== 'clement') log.push(entreeDeGeste(null, { verbe: 'monterLaTente' }));
    const ids = campeurs.map((h) => h.id);
    const camp = p.campAuCoucher ? [] : etapesDuCampDuGroupe(get, campeurs, day, true);
    for (const h of campeursVivants(get, p.campAuCoucher?.aResister ?? [])) pousseSi(steps, etapeDeResistanceDuCamp(h, day, catalogue));
    steps.push(...(camp.length ? camp : expositionDuCamp(get, ids, p.campAuCoucher?.abrites ?? [])));
  }

  steps.push(...voleursDeLaChambreCommune(get, p));

  // BANDES (#1117 L3) : les Tests qui répondent à la MÊME entrée de règle le MÊME jour font UNE
  // fenêtre, une rangée par héros appelé — 1er des TROIS bâtisseurs à passer par la fabrique.
  const banded = nightBands(steps, get);

  set(touchActors(get()));
  if (log.length) get().ecrireAuJournal(log);
  bus.emit(EVT.SCENE_DIRTY);
  return banded;
}

/** Le couchage en chambre de l'appariement de troupe (`appariementEnChambres`) : le premier de `CHAMBRES` que la nuit
 *  offre. */
export const chambreDeTroupe = (p: Pick<PendingRest, 'couchages'>): CouchageEnChambre | undefined => COUCHAGES_EN_CHAMBRE.find((o) => couchageDuRepos(p, o));

/** Les chambres que la nuit offre au dormeur `pid` : une chambre prise, fermée s'il n'y dort pas et que ses lits sont
 *  tous occupés, ou la chambre neuve d'un couchage de la nuit (numéro libre suivant). PUR. */
function chambresOffertes(p: Pick<PendingRest, 'perHero' | 'couchages'>, party: Combatant[], pid?: string): CouchageDeLaNuit[] {
  const prises = chambresDuRepos(p, party);
  const nom = (id: string) => party.find((h) => h.id === id)?.label ?? id;
  const ouvertes = prises.map((c) => {
    const lits = CHAMBRES[c.couchage].lits;
    const chambre = t(LIBELLES_DE_CHAMBRE[c.couchage].prise, { n: c.numero, lits });
    const autres = c.occupants.filter((o) => o !== pid).map(nom);
    const pleine = c.occupants.length >= lits && !c.occupants.includes(pid ?? '');
    return {
      id: c.id, libelle: autres.length ? t('rf.chambreAvec', { chambre, noms: listeEt(autres) }) : chambre,
      chambre: { couchage: c.couchage, numero: c.numero, lits, occupants: c.occupants, pleine }, refus: pleine ? { motif: 'chambrePleine' as const } : null,
    };
  });
  const neuves = COUCHAGES_EN_CHAMBRE.filter((couchage) => couchageDuRepos(p, couchage)).map((couchage) => {
    let numero = 1;
    while (prises.some((c) => c.id === idDeChambre(couchage, numero))) numero++;
    const lits = CHAMBRES[couchage].lits;
    return { id: idDeChambre(couchage, numero), libelle: t(LIBELLES_DE_CHAMBRE[couchage].neuve, { lits }), chambre: { couchage, numero, lits, occupants: [], pleine: false }, refus: null };
  });
  return [...ouvertes, ...neuves];
}

/** Les couchages que la nuit offre au dormeur `pid` : les chambres d'une auberge, puis les couchages sans chambre
 *  (`lodgingOptions`). PUR. LDB 66 */
export function couchagesDeLaNuit(p: Pick<PendingRest, 'perHero' | 'couchages' | 'places'>, party: Combatant[], pid?: string): CouchageDeLaNuit[] {
  return [
    ...chambresOffertes(p, party, pid),
    ...lodgingOptions(p).map((id) => ({ id, libelle: garanti(libelleDuLitteral(id, 'couchage'), id, 'couchage sans chambre'), chambre: null, refus: null })),
  ];
}

/** Couchages sans chambre que propose la nuit — PAR HÉROS ensuite (choix personnels) ; avec les chambres
 *  d'une auberge : `couchagesDeLaNuit`. */
export function lodgingOptions(p: Pick<PendingRest, 'places' | 'couchages'>): CouchageSansChambre[] {
  const { places } = p;
  const out: CouchageSansChambre[] = [];
  if (couchageDuRepos(p, 'commune')) out.push('commune');
  if (places.maison) out.push('maison');
  if (places.bord) out.push('bord'); // à bord = hamacs (MDG 15 l.9) ; par défaut si offert
  if (places.camp || places.auberge || places.maison) out.push('dehors'); // la belle étoile reste un choix
  return out;
}

/** Pitances qu'offre la nuit (repas d'auberge, table de la maison), communes à toute la troupe. */
export const pitancesDuLieu = (p: Pick<PendingRest, 'places' | 'couchages'>): Extract<RestFood, 'repas' | 'maison'>[] => [...(couchageDuRepos(p, 'repas') ? ['repas' as const] : []), ...(p.places.maison ? ['maison' as const] : [])];

/** Pitances proposées à un héros (orthogonales au couchage : manger à l'auberge et dormir dehors est permis).
 *  « ration » si le garde-manger de l'état `s` en a une au prochain minuit : la cale à bord en mer (`caleDuGroupe`), sinon
 *  le sac de l'un de ceux de sa table (`table`, lui compris). MDG 76 l.5 ; LDB 18 l.336 ; LDB 66 l.20 ; #4770 */
export function foodOptions(s: Pick<Jeu, 'travelPlan' | 'vessel' | 'gameTime'>, p: Pick<PendingRest, 'places' | 'couchages'>, table: readonly Combatant[], cat: Catalogue): RestFood[] {
  const cale = caleDuGroupe(s);
  const servie = cale ? rationsDeLaCale(cale, (dayIndex(s.gameTime) + 1) * MINUTES_PER_DAY, cat)(1, []) !== null : table.some((h) => (h.items ?? []).some((i) => isRation(i)));
  return [...pitancesDuLieu(p), ...(servie ? ['ration' as const] : []), 'rien'];
}

/** Pitances du choix « pour toute la troupe » : celles du lieu, sans la ration, qui dépend du garde-manger de chacun. */
export function nourrituresDeTroupe(p: Pick<PendingRest, 'places' | 'couchages'>): RestFood[] {
  return [...pitancesDuLieu(p), 'rien'];
}

/** Le toit d'une nuit : l'auberge, un logis, le bord, ou le campement. */
export type ToitDeLaNuit = 'auberge' | 'maison' | 'bord' | 'campement';

/** Le toit de chaque couchage sans chambre. LDB 66 l.12-16 ; MDG 15 l.9 */
const TOIT_DU_COUCHAGE = { commune: 'auberge', maison: 'maison', bord: 'bord', dehors: 'campement' } as const satisfies Record<CouchageSansChambre, ToitDeLaNuit>;

/** Le toit du couchage `l` : l'auberge pour une chambre (`lireLaChambre`), sinon celui du couchage sans chambre. */
export const toitDuCouchage = (l: RestLodging): ToitDeLaNuit => (lireLaChambre(l) ? 'auberge' : TOIT_DU_COUCHAGE[l as CouchageSansChambre]);
