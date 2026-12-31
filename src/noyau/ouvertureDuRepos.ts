/** Ouvrir un repos, en régler les choix et en enchaîner les nuits. */
import type { PasDeNuit } from './pendings/repos';
import { sceneLieu } from './lieuDuRepos';
import type { Combatant } from '../engine/types';
import { estJete, reverseRoll } from '../engine/tests';
import { localisationTouchee } from '../engine/localisationDuCoup';
import { type RaisonDuRefus } from '../engine/raisonsDuRefus';
import { reposSansReserve } from './clockHooks';
import { porteurParId } from './monde/combatants';
import { touchActors } from './combatOrParty';
import { dessouler } from '../engine/drunkenness';
import { stacks } from '../engine/pionsDEtat';
import { poserLEtat } from '../engine/poseDesEtats';
import { entreeDeFait, type Applique } from '../engine/faits';
import { campOf } from '../engine/relations';
import { applyRecoveryDay, solderLaRecuperation, journeesDeRepos, seDelasser, applyDiseaseEnd } from '../engine/rest';
import { compterLaPerteLocalisee, difficulteDeContraction, dansLaMaladie, localiserLaMaladie, protegerDeLaMaladie, tempsALEntretien } from '../engine/disease';
import { expositionDue } from '../engine/expositionDeMaladie';
import { issueDeTest } from '../engine/issueDeTest';
import { flattenFlow } from '../engine/flowCore';
import { applyFractureEnd } from '../engine/evolutionDesTraumas';
import { testDeLaBeteNegligee, type DeferredUpkeepTest, differe } from './entretien/tests';
import { exposureTestCount, mettreALAbri, perilDExposition, dropHeaviestPossession } from '../engine/exposure';
import { applyForcedMarch } from '../engine/travel';
import { startCascade } from './cascade';
import { confierLaBorne } from './sequenceOuverte';
import { nightBands, bandeDeNuit } from './nightBands';
import { EXPOSURE_BAND_KINDS } from './bandesDExposition';
import { monoStep } from './rollSeam';
import { pousseSi } from './bandes';
import { jouerLaRangee } from './rangeesDeTable';
import { findEffectTableById } from '../data/schemas/catalogue/effectTables';
import { porteursDeMaladies } from './shipCrew';
import { slBonus } from '../engine/formule';
import { appliquerContagion, appliquerLeRisqueDeContagion, type ContagionSpec } from './contagion';
import { type BuiltCascadeStep } from './stepBrand';
import type { CascadeStep, PendingCascade } from './pendings/cascade';
import { feedFromMeal, donnerLesRations, jourSansSoins, nourrirParLeFourrage } from '../engine/provisions';
import { forageYield } from '../engine/travelStages';
import { toBrass } from '../engine/money';
import { condCtx, payFromGroup, refusDuMontant } from './bourseFlow';
import type { EtatDesRangs } from './lieutenants';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, regle, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { momentDeLaRecuperation } from '../engine/regimeDesBlessures';
import { stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { libelleOuAbsence } from '../data/schemas/catalogue/libelles';
import type { QualiteDeRepos } from '../data/schemas/grammaire/valeurs/enums';
import { aubeApresNuits, dayIndex } from '../engine/clock';
import { jouerLEntretienDesRoundsEcoules } from './outOfCombatUpkeep';
import { comptePorteursDeSuite, confierLaSuite } from './effets/suites';
import { MAIN_RENDUE } from './effets/marche';
import { attendSonDestin } from './combat/hitModifiers';
import { checkPartyWiped } from './partyWipe';
import { appliquerLeDeDePrivation } from './echecDePrivation';
import { appliquerLEchecDExposition, appliquerLeDeDExposition } from './echecDExposition';
import { continueTravelAfterNight, faireAttendreLaHalte } from './travelFlow';
import { expositionDeLaNuit } from './combat/meteo';
import { localisationTiree, tablesDeLocalisation } from './tablesDeLocalisation';
import type { Jeu } from './etat';
import type { Get, Set } from './flowTypes';
import { dataLabel } from '../data/schemas/dataLabel';
import { t, type MsgKey } from '../i18n';
import { lieuDuGroupe, couchagesDeLAubergeDeScene, type CouchageDuRepos } from './worldMap';
import { hebergementsDuLieu, refusDuServiceFerme } from './lieuFlow';
import { surfaceTientLaMain } from './modalArbiter';
import { entreeDeLEtat, lieuDuFret } from './etatsDesLieux';
import { estPose } from './etatsPosesDesLieux';
import { facteurDuPrixDesAliments, motifDuRefusDuPrixDesAliments } from './opsDIntermede';
import { refuserGeste } from './refusVisible';
import { garanti } from '../lib/garanti';
import type { CatalogueDeLaPartie, FabriqueDuNoyau } from './machinerieDuNoyau';
import type { GesteFermable } from './actionsDuNoyau';
import type { SortiesDeFenetre } from './sortieDeFenetre';
import type { ValidationsDeFenetre } from './validationDeFenetre';
import type { CorpsDesChoix } from './choixDesFenetres';
import { tableTotale } from '../lib/tableTotale';
import { type FragmentDeTables, type PartDeTable } from './tablesPosees';
import { sourceDuCouvert } from './entretien/carnets';
import {
  appariementEnChambres,
  couchageDuRepos,
  lireLaChambre,
  type OpenRestOpts,
  type PartsDeLaNuit,
  partsDuRepos,
  type PendingRest,
  prixDuCouchage,
  QUALITE_DU_REPOS,
  restCost,
  type RestFood,
  type RestLodging,
  restPlacesHere,
  SERVICES_DU_REPOS,
} from './chambresDuRepos';
import {
  avancerLaNuitReglee,
  campeursDeLaNuit,
  chambreDeTroupe,
  construireLesEtapesDeLaNuitReglee,
  denouerLaPlaie,
  effectuerLEntretienDeLaNuitReglee,
  foodOptions,
  lodgingOptions,
  pasDeNuit,
  protegerAuCoucher,
  reprendreLeRepos,
  type RepriseDeLaNuitReglee,
  reveillerLeGroupe,
  sleepParty,
  tirerLaTableDeLaNuit,
  type ToitDeLaNuit,
  toitDuCouchage,
  deferredUpkeepSteps,
  etapesDuSommeil,
} from './restFlow';
import {
  ANIMAL_NEGLIGE_SUITE,
  appliquerLaPrivationDeLaNuit,
  appliquerLExposition,
  campeursVivants,
  type ChaineDuCamp,
  etapeDeResistanceDuCamp,
  etapeDuCamp,
  etapesDuCampDuGroupe,
  expositionDuCamp,
  opsDeLaSource,
  ordreDuPourvoi,
  SKILL_RESISTANCE,
  suitesPuisVague,
  UPKEEP_STEP_ICON,
  VOLEURS,
} from './camp';
import { COND } from '../engine/etatsNommes';
import { crochetsDeBlessure } from './combat/perteHorsCoup';
import { incubationPendantLeVoyage } from './expositionAMaladie';

/** Le repos qu'offre l'endroit où se tient le groupe : à un lieu de la carte, l'établissement d'hébergement
 *  `hebergementId` (`hebergementsDuLieu`), son offre de repos (places, qualité, couchages d'auberge) et son nom d'auteur (le
 *  nom du lieu sans lui) ; ailleurs, la scène à la position du groupe (`restPlacesHere`) ; `null` : aucun. */
export function reposDuLieu(get: Get, hebergementId?: string): OpenRestOpts | null {
  const s = get();
  const ici = lieuDuGroupe(s);
  if (ici) {
    const etablissement = hebergementsDuLieu(s).find((svc) => svc.id === hebergementId);
    if (!etablissement) return null;
    const nom = etablissement.nommeParLAuteur ? dataLabel(etablissement.label) : libelleOuAbsence(ici, 'lieu', ici.id);
    return { ...etablissement.rest, lieu: { nom } };
  }
  const scene = restPlacesHere(s);
  return scene && { ...scene, lieu: sceneLieu(get) };
}

/** Le repos ne s'ouvre ni en combat ni sur une nuit qui attend encore son règlement : la garde de toute ouverture
 *  (`ouvrirLeRepos`), le verdict de l'effet `rest`, et le premier refus de la nuit (`refusDuRepos`). PUR. */
export const refusDuReposClos = (s: Pick<Jeu, 'battle' | 'pendingRest'>): RaisonDuRefus | null =>
  (s.battle ? { motif: 'enCombat', effet: 'rest' } : s.pendingRest ? { motif: 'nuitARegler' } : null);

/** Refus de la nuit au lieu ou en scène : le repos clos (`refusDuReposClos`), l'hébergement `hebergementId` fermé
 *  (`refusDuServiceFerme`) ou inconnu au lieu de la carte, ou aucun repos : un hébergement qui ne vend aucun lit,
 *  ou, hors lieu, aucun là où se tient le groupe (`restPlacesHere`) ; `null` : il s'ouvre. Verdict de l'effet `ouvrirLEtablissement`. PUR. */
export function refusDuRepos(s: Jeu, hebergementId?: string): RaisonDuRefus | null {
  const ferme = refusDuReposClos(s) ?? refusDuServiceFerme(s, hebergementId);
  if (ferme) return ferme;
  if (lieuDuGroupe(s)) {
    const hebergement = hebergementsDuLieu(s).find((svc) => svc.id === hebergementId);
    if (!hebergement) return { motif: 'etablissementInconnu', id: hebergementId ?? '' };
    return hebergement.rest.couchages.some((c) => !SERVICES_DU_REPOS[c.id].risqueDuRepas) ? null : { motif: 'sansRepos' };
  }
  return restPlacesHere(s) ? null : { motif: 'sansRepos' };
}

/** Refus du verbe `ouvrirLeRepos` : le repos clos (`refusDuReposClos`), une fenêtre autre que l'écran du lieu qui tient la
 *  main (`surfaceTientLaMain`), puis le refus de la nuit (`refusDuRepos`). Verdict UNIQUE du verbe et de son offre
 *  (`gesteDuRepos`). PUR. #4123 */
const refusDOuvrirLeRepos = (s: Jeu, hebergementId?: string): RaisonDuRefus | null =>
  refusDuReposClos(s) ?? (surfaceTientLaMain(s, 'ecranDuLieu') ? { motif: 'mainTenue' } : refusDuRepos(s, hebergementId));

/** L'offre de dormir là où se tient le groupe, porteur la scène (`restPlacesHere`, `ouvrirLeRepos`) : son refus,
 *  `refusDOuvrirLeRepos`. PUR. #5477 */
export function gesteDuRepos(s: Jeu): GesteFermable {
  return { geste: { verbe: 'ouvrirLeRepos', args: [] }, refus: refusDOuvrirLeRepos(s) };
}

/** Le réglage que la nuit propose à chaque héros vivant du groupe, le premier dont les bourses couvrent la note : sous un
 *  toit d'abord, la chambre de troupe puis les couchages sans chambre, dehors en dernier ; sous chacun, la première
 *  pitance offerte, puis la suivante, aucune à qui a déjà pris le repas de la seule journée. LDB 66 l.12-16, l.28 */
function nuitParDefaut(s: Jeu & CatalogueDeLaPartie, nuit: Omit<PartsDeLaNuit, 'perHero'> & Pick<PendingRest, 'places'>): PendingRest['perHero'] {
  const { party, catalogue: cat } = s;
  const vivants = party.filter((h) => !h.dead);
  const chambre = chambreDeTroupe(nuit);
  const chambres = chambre && appariementEnChambres(vivants, chambre);
  const sansChambre = lodgingOptions(nuit);
  const toits: ((h: Combatant) => RestLodging)[] = [
    ...(chambres ? [(h: Combatant) => chambres[h.id]] : []), ...sansChambre.filter((c) => c !== 'dehors').map((c) => () => c),
  ];
  const pitances = vivants.map((h): RestFood[] => (nuit.jours === 1 && h.hunger?.coveredDay === true ? ['rien'] : foodOptions(s, nuit, vivants, cat)));
  const rangs = [...Array(Math.max(1, ...pitances.map((p) => p.length))).keys()];
  const nuits = [toits, sansChambre.filter((c) => c === 'dehors').map((c) => () => c)].flatMap((couchages) => rangs.flatMap((k) => couchages.map((couchage) =>
    Object.fromEntries(vivants.map((h, i) => [h.id, { lodging: couchage(h), food: pitances[i][Math.min(k, pitances[i].length - 1)] }])))));
  return nuits.find((perHero) => !refusDuMontant(s, restCost({ ...nuit, perHero }, party, cat))) ?? nuits[nuits.length - 1];
}

/** Ouvre la modale de Repos avec une OFFRE de lieux (effet, halte de voyage, bouton de Repos). Une nuit déjà à régler devient
 *  la halte de voyage demandée, à son endroit (#4123) ; celle d'un voyage interrompu l'attend (`faireAttendreLaHalte`).
 *  LDB 22 l.64 ; CRB 046 l.89 ; LDB 66 l.12-16 ; CRB 072 l.91 */
export function ouvrirLeRepos(get: Get, set: Set, opts: OpenRestOpts): void {
  if (faireAttendreLaHalte(get, set, opts)) return;
  const st = get();
  // CHRONIQUE de voyage (#333) : une halte de voyage porte le jour FINALISÉ — on l'accumule sur le plan
  // (même `set` que la nuit à régler) pour que le trajet en vue (`voyageEnVue`) en tienne le journal (une journée par
  // jour passé), source unique (STRUCTURE `TravelRecapDay`, jamais une chaîne recomposée). No-op hors halte.
  const logPatch = opts.travelDay && st.travelPlan
    ? { travelPlan: { ...st.travelPlan, log: [...(st.travelPlan.log ?? []), opts.travelDay] } }
    : {};
  const halte = { travelHalt: opts.travelHalt, travelMarch: opts.travelMarch };
  if (!st.battle && st.pendingRest && opts.travelHalt) return void set({ ...logPatch, pendingRest: { ...st.pendingRest, ...halte } });
  if (refusDuReposClos(st)) return;
  const places = { ...(opts.places ?? { maison: true, camp: true }) }; // #2097
  const quality = opts.quality ?? 'normale';
  const couchages = places.auberge ? structuredClone(opts.couchages ?? couchagesDeLAubergeDeScene(st.catalogue)) : [];
  const repas = couchageDuRepos({ couchages }, 'repas');
  const lieu = lieuDuFret(st);
  const repasRefuse = !repas ? null : lieu !== undefined && estPose(st, lieu, 'vivres-gates') ? entreeDeLEtat(st, 'pose.vivres-gates', lieu) : toBrass(prixDuCouchage(repas, quality, 1, st.catalogue)) > 0 ? motifDuRefusDuPrixDesAliments(st)?.entree : null;
  const facteurAliments = repas ? facteurDuPrixDesAliments(st) : 1;
  const nuit = {
    places,
    couchages: repasRefuse ? couchages.filter((couchage) => couchage !== repas)
      : facteurAliments === 1 ? couchages
      : couchages.map((couchage) => couchage === repas ? { ...couchage, price: prixDuCouchage(couchage, quality, facteurAliments, st.catalogue) } : couchage),
  };
  const days = Math.max(1, opts.jours ?? 1);
  const perHero = nuitParDefaut(st, { ...nuit, quality, jours: days });
  set({ ...logPatch, pendingRest: { ...nuit, lieu: opts.lieu, quality, jours: days, perHero, phase: 'setup', ...halte } });
  if (repasRefuse) get().ecrireAuJournal(repasRefuse);
}

/** Le dormeur `pid` de la nuit à régler : un héros du groupe qui dort ici, tant que la nuit n'est pas réglée. */
export const dormeurDuRepos = (s: Pick<Jeu, 'pendingRest' | 'party'>, pid: string | undefined): Combatant | undefined =>
  (s.pendingRest?.phase === 'setup' && pid !== undefined && s.pendingRest.perHero[pid] ? s.party.find((h) => h.id === pid) : undefined);

/** Les choix de la nuit à régler (`CorpsDesChoix`) : le couchage et la pitance du dormeur de la rangée. */
export function choixDuRepos(get: Get, set: Set) {
  const regler = (pid: string, patch: Partial<PendingRest['perHero'][string]>) => {
    const p = garanti(get().pendingRest, pid, 'nuit à régler');
    set({ pendingRest: { ...p, perHero: { ...p.perHero, [pid]: { ...p.perHero[pid], ...patch } } } });
  };
  return {
    repos: {
      couchage: (lodging, pid) => regler(pid, { lodging }),
      pitance: (food, pid) => regler(pid, { food }),
    },
  } satisfies Partial<CorpsDesChoix>;
}

/** Les bourses du groupe couvrent-elles la note de la halte réglée (`restCost`) ? Vrai sans halte. LDB 66 */
export function noteDAubergeCouverte(s: Pick<Jeu, 'pendingRest'> & EtatDesRangs, cat: Catalogue = catalogueDuProcessus()): boolean {
  return !s.pendingRest || !refusDuMontant(s, restCost(s.pendingRest, s.party, cat));
}

/** Les risques d'exposition des couchages que prend un dormeur réglé `cfg` : le `risque` de chaque couchage pris
 *  (ACE 23 l.56), le repas sans risque propre exposant à la Courante galopante de la qualité (LDB 66 l.5). PUR. */
export function risquesDesCouchages(p: Pick<PendingRest, 'couchages' | 'quality'>, cfg: PendingRest['perHero'][string]): { maladie: string; pourcent: number }[] {
  const couchage = cfg.lodging === 'commune' ? 'commune' : lireLaChambre(cfg.lodging)?.couchage;
  // Le repas est résolu en premier pour conserver l'ordre des tirages.
  const prises: (CouchageDuRepos['id'] | undefined)[] = [cfg.food === 'repas' ? 'repas' : undefined, couchage];
  return prises.flatMap((id) => {
    const pris = id && couchageDuRepos(p, id);
    return pris ? risqueDuCouchage(pris, p.quality) : [];
  });
}

function risqueDuCouchage(c: CouchageDuRepos, qualite: QualiteDeRepos): { maladie: string; pourcent: number }[] {
  if (c.risque) return [{ maladie: c.risque.disease.id, pourcent: c.risque.pct }];
  const courante = SERVICES_DU_REPOS[c.id].risqueDuRepas ? QUALITE_DU_REPOS[qualite].courante : 0;
  return courante > 0 ? [{ maladie: 'courante-galopante', pourcent: courante }] : [];
}

/** La carte de la maison, avant partage des prix des chambres entre leurs occupants. */
export function offresDeLaNuit(p: Pick<PendingRest, 'couchages' | 'quality'>, cat: Catalogue) {
  return p.couchages.map((c) => ({
    id: c.id, prix: prixDuCouchage(c, p.quality, 1, cat), risque: risqueDuCouchage(c, p.quality)[0]?.pourcent ?? null,
    lits: SERVICES_DU_REPOS[c.id].lits ?? null,
  }));

}

/** Les Contractions qu'une pitance et un couchage réglés `cfg` font devoir au héros `h` le jour `jour` : chaque risque de
 *  ses couchages (`risquesDesCouchages`) dont la maladie lui est due. LDB 66 l.5 ; ACE 23 l.56 */
export function contagionsDesCouchages(
  p: Pick<PendingRest, 'couchages' | 'quality'>, cfg: PendingRest['perHero'][string], h: Combatant, jour: number,
  cat: Catalogue = catalogueDuProcessus(),
): ContagionSpec[] {
  return risquesDesCouchages(p, cfg).flatMap(({ maladie, pourcent }) => (expositionDue(h, maladie, jour, cat)
    ? [{ porteurId: h.id, diseaseName: maladie, difficulty: difficulteDeContraction(maladie, h, cat), nombre: 1, jour, pourcent }]
    : []));
}

/** Sert à `h` la pitance `food` ; rend la faim qu'un repas lève. */
function servirLaPitance(h: Combatant, food: RestFood): Applique {
  return food === 'repas' || food === 'maison' ? feedFromMeal(h) : [];
}

/** Dormir : paie (RAW ch.66), nourrit, puis ouvre la CHAÎNE de cascades de nuit (#347, `openRestNight`). Corps de la
 *  validation du repos (`fenetreValider('repos')`), que l'hôte joue au quorum, la note couverte. */
function dormir(get: Get, set: Set): void {
  const s = get();
  const reglee = s.pendingRest!;
  // « rien » ne refuse que la ration offerte (`foodOptions`) : à qui n'en a pas, le garde-manger du jour reste ouvert à ce
  // que le camp ou un des siens y apporte. LDB 09 l.552 ; LDB 10 l.860, l.911 ; #4770
  const offerte = foodOptions(s, reglee, s.party, s.catalogue).includes('ration');
  const p: PendingRest = offerte ? reglee : { ...reglee, perHero: Object.fromEntries(Object.entries(reglee.perHero).map(([id, cfg]) => [id, cfg.food === 'rien' ? { ...cfg, food: 'ration' as const } : cfg])) };

  // 1. La note d'auberge (LDB 66) — dépense de BANDE tirée gloutonnement des bourses, au profit de chaque dormeur
  //    pour sa part (`partsDuRepos`), couverte par la validation (`FERMETURES_DE_LA_VALIDATION.rest`) ; la part de
  //    chaque nuit compte au train de vie au jour que la nuit ouvre, une fois, au pas qui finit à l'aube (`nuitPayee`).
  //    LDB 57 l.36 ; MyEdO/game#7129
  const cost = restCost(p, s.party, s.catalogue);
  const paye = toBrass(cost) > 0 && payFromGroup(get, set, cost, { motif: 'trainDeVie', beneficiaires: partsDuRepos(p, s.party, s.catalogue), source: sourceDuCouvert() });
  if (paye) get().ecrireAuJournal(paye.faits);

  // 2. Pitance AVANT la nuit (un héros nourri n'est plus affamé). Chaque couchage pris expose au risque de son
  //    établissement (`risquesDesCouchages`, ACE 23 l.56), le repas sans risque propre à celui de sa qualité
  //    (`QUALITE_DU_REPOS`, LDB 66 l.5) — Test DIFFÉRÉ en étape de cascade.
  //    `party` est relu APRÈS le débit : `payFromGroup` remplace les objets héros des bourses ponctionnées,
  //    et `feedFromMeal` mute EN PLACE — nourrir un objet héros périmé laisserait le dormeur affamé.
  const party = get().party;
  const extraContagion: ContagionSpec[] = [];
  const repas: Applique = [];
  for (const h of party) {
    const cfg = p.perHero[h.id];
    if (!cfg || h.dead) continue;
    repas.push(...servirLaPitance(h, cfg.food));
    // La ration se consomme à l'entretien quotidien ; qui n'en veut pas y jeûne (`runDailyUpkeep`, `jeuneurs`).
    extraContagion.push(...contagionsDesCouchages(p, cfg, h, dayIndex(get().gameTime), s.catalogue));
  }
  if (repas.length) get().ecrireAuJournal(repas);

  // 3. Nuit(s) → CHAÎNE de cascades séquentielles influençables (#347, patron #253) : CHAQUE jet subi
  //    (faim, maladie, convalescence, contagion, abri, Exposition, récupération, cauchemars) est une
  //    ÉTAPE qu'on lance, influence (Chance/Résilience) puis VERROUILLE avant la suivante — AUCUN jet
  //    pré-résolu. Un repos de PLUSIEURS jours n'est PAS pré-construit d'un coup (l'entretien de la
  //    nuit N+1 lit l'état MUTÉ par la nuit N — compteurs de faim/soif, jours de maladie…) : chaque
  //    nuit est reconstruite APRÈS que la précédente ait été validée, chaînée par `dispatchCascadeDone`
  //    (`combat/clotureDeLaCascade.ts`, `done.restNights`) — une nuit UNIQUE est le cas `days=1` de la même primitive.
  //    Le report de voyage du jour a déjà été lu en phase RÉGLAGES (`voyageEnVue`).
  set({ pendingRest: null });
  openRestNight(get, set, p, p.jours, extraContagion);
}

/** Les toits, du premier qui fait celui de la nuit (`toitDeLaNuit`) au dernier. */
const TOITS: readonly ToitDeLaNuit[] = ['auberge', 'maison', 'bord'];

/** Le toit de la nuit — le couchage RÉELLEMENT choisi (pas l'OFFRE du lieu) : tout le monde dehors →
 *  campement, même si une auberge était dispo (le joueur a choisi la belle étoile). Identique pour
 *  toutes les nuits d'un repos multi-jours (les choix de couchage ne changent pas en cours de séjour). */
export function toitDeLaNuit(p: PendingRest, party: Combatant[]): ToitDeLaNuit {
  const toits = new Set(party.filter((h) => !h.dead && p.perHero[h.id]).map((h) => toitDuCouchage(p.perHero[h.id].lodging)));
  return TOITS.find((toit) => toits.has(toit)) ?? 'campement';
}

/** Le titre de la nuit, par son toit (`toitDeLaNuit`). */
export const TITRE_DE_LA_NUIT = { auberge: 'rf.nightInn', maison: 'rf.nightHome', bord: 'rf.nightAboard', campement: 'rf.nightCamp' } as const satisfies Record<ToitDeLaNuit, MsgKey>;

/** Ouvre (ou enchaîne) UNE nuit de repos (#347) : reconstruit `buildNightCascade` pour CETTE nuit et
 *  l'ouvre en cascade influençable, en portant `nightsLeft` (nuits ENCORE à enchaîner après celle-ci)
 *  sur la cascade — sa clôture (`continueRestNights`, appelée par `dispatchCascadeDone`) reprend alors
 *  la nuit suivante. `extraContagion` (repas de la qualité à risque) ne s'applique qu'à la nuit d'ARRIVÉE (repas
 *  du soir posé une fois en amont par `dormir`). La nuit s'arrête à la minute où la réserve de la coque s'épuise, le voyage
 *  interrompu (`reposSansReserve`). DPG 30 l.117
 */
export function openRestNight(
  get: Get, set: Set, p: PendingRest, nightsLeft: number, extraContagion: ContagionSpec[] = [], apresLesRounds?: true,
  reprise?: RepriseDeLaNuitReglee,
): void {
  // CRB 037 l.57-59. L'abri peut éviter une échéance mortelle avant l'aube.
  if (!apresLesRounds && !reprise && !p.campAuCoucher) {
    protegerAuCoucher(get, p);
    const { party, catalogue } = get();
    // Les repas de chaque nuit ont été payés à l'ouverture (partsDuRepos). Le premier est déjà servi.
    if (nightsLeft < p.jours) {
      const repas = party.flatMap((h) => (!h.dead && !attendSonDestin(get(), h) && p.perHero[h.id] ? servirLaPitance(h, p.perHero[h.id].food) : []));
      if (repas.length) get().ecrireAuJournal(repas);
    }
    const aube = aubeApresNuits(get().gameTime, 1, catalogue);
    const campeurs = campeursDeLaNuit(get, p, aube);
    if (campeurs.some((h) => h.activeEffects?.some(perilDExposition))) {
      const nuit = expositionDeLaNuit(get);
      if (!nuit.tente && nuit.severite !== 'clement' && !exposureTestCount(nuit.severite, true, catalogue)) {
        const steps = nightBands(etapesDuCampDuGroupe(get, campeurs, dayIndex(aube)), get);
        if (steps.length) {
          startCascade(get, set, {
            title: t('step.campement'), icon: 'repos/campement', purpose: 'night',
            steps, restNights: { p, nightsLeft, auCoucher: extraContagion },
          });
          return;
        }
      }
    }
  }
  // CRB 038 l.13. À la reprise, seul le reliquat de la nuit reste à jouer.
  if (reprise && checkPartyWiped(get, set)) return;
  if (reprise?.phase === 'apresMinuit') {
    apresLesRounds = undefined;
    reprise = undefined;
  }
  const pas = reprise?.pas ?? pasDeNuit(get());
  const court = apresLesRounds || reprise ? undefined : reposSansReserve(get, pas.fin - pas.debut);
  if (court !== undefined) {
    const { travelPlan } = get();
    if (travelPlan) set({ travelPlan: { ...travelPlan, interrupted: true } });
    return get().avancerLeTemps(court);
  }
  if (!apresLesRounds && jouerLEntretienDesRoundsEcoules(get, set, pas.fin - pas.debut, pas.fin) === MAIN_RENDUE) {
    confierLaSuite(set, [{ verbe: 'reprendreLaNuit', p, nightsLeft, extraContagion }]);
    return;
  }
  const steps = preparerLaNuitReglee(get, set, p, pas, nightsLeft, extraContagion, reprise);
  if (!steps) return;
  if (pas.minuit) {
    const suite = { ...p, travelMarch: undefined };
    const apres = { phase: 'apresMinuit' } as const;
    if (!steps.length) return openRestNight(get, set, suite, nightsLeft, [], true, apres);
    startCascade(get, set, {
      title: t(TITRE_DE_LA_NUIT[toitDeLaNuit(p, get().party)]), icon: 'temps/nuit', purpose: 'night', steps,
      apresSequence: [{ verbe: 'reprendreLaNuit', p: suite, nightsLeft, extraContagion: [], reprise: apres }],
    });
    return;
  }
  const remaining = nightsLeft - 1;
  const prochainRepos = p.campAuCoucher ? { ...p, campAuCoucher: undefined } : p;
  // La halte de voyage (travelHalt) reprend la route à la clôture — SEULEMENT sur la DERNIÈRE nuit du
  // séjour (`remaining === 0`) : une nuit intermédiaire d'un repos multi-jours ne doit PAS re-déclencher
  // la reprise du voyage avant que les nuits suivantes n'aient eu lieu.
  const isLast = remaining <= 0;
  if (steps.length) {
    startCascade(get, set, {
      title: t(TITRE_DE_LA_NUIT[toitDeLaNuit(p, get().party)]), icon: 'temps/nuit', purpose: 'night',
      travelHalt: isLast ? p.travelHalt : undefined, steps, restNights: { p: prochainRepos, nightsLeft: remaining },
    });
  } else if (checkPartyWiped(get, set)) {
    return;
  } else if (remaining > 0) {
    // `buildNightCascade` a DÉJÀ journalisé le titre + tout ce qui suit l'entretien (#216) — rien à
    // influencer cette nuit-ci (PB pleins, pas de campement) → enchaîne directement la suivante.
    openRestNight(get, set, prochainRepos, remaining, []);
  } else if (p.travelHalt && !confierLaBorne(get, set, { travelHalt: true })) {
    continueTravelAfterNight(get, set);
  }
}

/** CRB 021 l.203 */
function preparerLaNuitReglee(
  get: Get, set: Set, p: PendingRest, pas: PasDeNuit, nightsLeft: number, extraContagion: ContagionSpec[],
  reprise?: Exclude<RepriseDeLaNuitReglee, { phase: 'apresMinuit' }>,
): BuiltCascadeStep[] | undefined {
  const confierLaNuit = (suite: RepriseDeLaNuitReglee): void =>
    confierLaSuite(set, [{ verbe: 'reprendreLaNuit', p, nightsLeft, extraContagion, reprise: suite }]);
  if (!reprise) {
    const avant = comptePorteursDeSuite(get());
    const contagion = avancerLaNuitReglee(get, set, p, pas);
    reprise = { phase: 'entretien', contagion, pas };
    if (comptePorteursDeSuite(get()) > avant) {
      confierLaNuit(reprise);
      return;
    }
  }
  if (reprise.phase === 'entretien') {
    const avant = comptePorteursDeSuite(get());
    const entretien = effectuerLEntretienDeLaNuitReglee(get, set, p, pas, reprise.contagion, extraContagion, pas.minuit ? {} : {
      nuitPayee: partsDuRepos({ ...p, jours: 1 }, get().party, get().catalogue),
    });
    if (!pas.minuit) reveillerLeGroupe(get, set);
    reprise = { phase: 'etapes', entretien, pas };
    if (comptePorteursDeSuite(get()) > avant) {
      confierLaNuit(reprise);
      return;
    }
  }
  if (pas.minuit) return nightBands(reprise.entretien, get);
  return construireLesEtapesDeLaNuitReglee(get, set, p, pas, reprise.entretien);
}

/** Reprend le repos MULTI-JOURS (#347) à la clôture d'une nuit (`dispatchCascadeDone`, `combat/clotureDeLaCascade.ts`,
 *  `done.restNights`) : ouvre la nuit SUIVANTE tant que `nightsLeft > 0`. No-op silencieux — le
 *  travelHalt de fin de séjour est repris par `openRestNight` lui-même sur la DERNIÈRE nuit. */
export function continueRestNights(get: Get, set: Set, ctx: NonNullable<PendingCascade['restNights']>, etapes: CascadeStep[]): void {
  if (ctx.nightsLeft <= 0) return;
  if (ctx.auCoucher) {
    const camp = etapes.filter((e) => e.kind === 'campement');
    const campAuCoucher = {
      abrites: camp[camp.length - 1].meta!.pourvus as string[],
      aResister: camp.flatMap((e) => (e.result?.success || e.actorId === undefined ? [] : [e.actorId])),
    };
    return openRestNight(get, set, { ...ctx.p, campAuCoucher }, ctx.nightsLeft, ctx.auCoucher);
  }
  openRestNight(get, set, ctx.p, ctx.nightsLeft, []);
}

/** Le repos se renonce hors halte de voyage (`MODAL_DEFS.repos.sortieFermee`). */
export function sortiesDuRepos(_get: Get, set: Set) {
  return { repos: () => set({ pendingRest: null }) } satisfies Partial<SortiesDeFenetre>;
}

export function validationsDuRepos(get: Get, set: Set) {
  return { repos: () => dormir(get, set) } satisfies Partial<ValidationsDeFenetre>;
}

/** Ouvre la nuit du lieu ou de la scène (`reposDuLieu`), ou dit son refus (`refusDuRepos`). */
export function ouvrirLeReposDuLieu(get: Get, set: Set, hebergementId?: string): void {
  const refus = refusDuRepos(get(), hebergementId);
  if (refus) return void refuserGeste(get, set, refus);
  ouvrirLeRepos(get, set, garanti(reposDuLieu(get, hebergementId), hebergementId, 'repos du lieu'));
}

export function creerActionsDuRepos(get: Get, set: Set) {
  return {
    ouvrirLeRepos: (hebergementId) => {
      const refus = refusDOuvrirLeRepos(get(), hebergementId);
      if (refus) return void refuserGeste(get, set, refus);
      ouvrirLeReposDuLieu(get, set, hebergementId);
    },
    offrirLeRepos: (opts) => ouvrirLeRepos(get, set, opts),
    // « Dormir » : sommeil de `days` journée(s) (défaut 1) — récup. (Exténué/Blessures) + cauchemars (LDB 16/18/21).
    reposerLeGroupe: (days = 1) => { sleepParty(get, set, days); },
  } satisfies FabriqueDuNoyau;
}

/** Fin de Durée : résolution ET réconciliation des États portés par un passif (LDB 20 l.182) en UN geste —
 *  `applyDiseaseEnd` (engine/rest) est le foyer unique, ici comme dans toute autre voie. Les Tests que doit la maladie qui
 *  reste, sa Durée encore écoulée ou les minuits qu'elle attendait, s'insèrent à l'issue du précédent (MDG 75 l.19). */
const appliquerLaFinDeDuree = bandeDeNuit((get, set, band, row, hero, ctx) => {
  const cat = get().catalogue;
  const diseaseName = String(row.meta?.diseaseName ?? '');
  const suivant: DeferredUpkeepTest[] = [];
  const defer = differe(get, set, hero, Number(band.meta?.day), (test) => { suivant.push(test); }, cat);
  const issue = issueDeTest(row.result!, { requis: 0 }, cat);
  const ouvrir = tempsALEntretien(defer, cat);
  const incubation = incubationPendantLeVoyage(get);
  const applique = applyDiseaseEnd(hero, diseaseName, issue,
    (ops) => opsDeLaSource(get, set, hero, ops, { kind: 'maladie', id: diseaseName }, { issue, onTempsDeMaladie: ouvrir }),
    ouvrir, defer, incubation && ((id) => incubation(hero.id, id)), cat, crochetsDeBlessure(get, set).onPerteHorsCoup);
  return { applique, insert: deferredUpkeepSteps(get(), suivant, ctx.steps.length, cat) };
});

/** Un Échec pose un État Exténué au porteur de la rangée. LDB 09 l.552 */
const extenueSurEchec = bandeDeNuit((get, _set, _band, row, hero) => (row.result!.success ? {} : { applique: poserLEtat(hero, COND.extenue, 1, get().catalogue) }));

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = [
  ...EXPOSURE_BAND_KINDS, 'recuperation', 'cauchemar', 'extenue-tenace', 'exposition-delestage', 'expositionDe', 'marche-forcee', 'faim', 'privationDe',
  'plaie-ouverte', 'infection-plaie',
  'soif', 'dessoulage', 'convalescence-fracture', 'maladie-test-quotidien', 'maladie-perte-localisee', 'localisation-de-maladie',
  'maladie-persistance', 'maladie-fin-de-duree', 'maladie-epreuve-tiree', 'maladie-fin-de-symptome', 'protection-du-soignant', 'contagion', 'risque-de-contagion', 'campement', 'campement-resistance', 'animal-neglige', 'tableDuRepos', 'cibleDuVol', 'soin-des-animaux', 'suiteDuRepos',
] as const;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  clotures: {
    reprendreLaNuit: (get, set, { p, nightsLeft, extraContagion, reprise }) => openRestNight(get, set, p, nightsLeft, extraContagion, true, reprise),
    reprendreLeRepos: (get, set, { reprise }) => {
      if (!checkPartyWiped(get, set)) reprendreLeRepos(get, set, reprise);
    },
  },
  appliers: {
    suiteDuRepos: (get, set, step) => {
      if (step.couture) {
        const nuit = step.meta?.sommeil;
        return nuit && { insert: etapesDuSommeil(get, set, nuit.p, nuit.pas) };
      }
      const reprise = garanti(step.meta?.repriseDuRepos, step.id, 'suite du repos');
      if (!checkPartyWiped(get, set)) reprendreLeRepos(get, set, reprise);
    },
    ...tableTotale(EXPOSURE_BAND_KINDS, () => appliquerLExposition),
    recuperation: bandeDeNuit((get, _set, band, row, hero) => {
      const before = hero.wounds.current;
      const sortie: Applique = [];
      const { catalogue } = get();
      const journee = garanti(row.meta?.journee, row.id, 'journée de la récupération');
      const jour = {
        journeesDeRepos: journeesDeRepos(hero, journee, catalogue),
        ...(momentDeLaRecuperation(catalogue) === 'finDuJour' ? { blessuresARecuperer: solderLaRecuperation(hero, Number(row.meta?.day ?? band.meta?.day)) } : {}),
      };
      applyRecoveryDay(hero, { sl: row.result!.sl, success: row.result!.success }, sortie, catalogue, jour);
      if (hero.wounds.current <= before) sortie.unshift(entreeDeFait(hero, { genre: 'blessures', cible: hero.id, camp: campOf(hero), valeur: 0 }));
      return { applique: sortie };
    }),
    cauchemar: bandeDeNuit((get, _set, _band, row, hero) => {
      if (row.result!.success) return { applique: [] };
      return { applique: poserLEtat(hero, COND.extenue, 1, get().catalogue) }; // LDB 21 l.95
    }),
    // MDG 53 l.62
    'extenue-tenace': bandeDeNuit((get, _set, _band, row, hero) => ({ applique: row.result!.success ? seDelasser(hero, get().catalogue, 'parLeReposEprouve') : [] })),
    'exposition-delestage': (get, set, step, hero, ctx) => {
      if (!hero || step.chosen == null) return;
      const band = ctx.steps.find((s) => s.id === step.meta?.nextWaveOf);
      const applique: Applique = [];
      if (step.chosen === 'jeter') dropHeaviestPossession(hero, applique, { libelle: t('step.possessionLourde') }, get().catalogue); // LDB 18 l.330
      const sortie = step.chosen === 'jeter' ? { applique } : appliquerLEchecDExposition(get, set, hero, 'chaleur', step.meta?.temperature, step.meta?.issue);
      return { ...sortie, insert: suitesPuisVague(get, band, 'insert' in sortie ? sortie.insert ?? [] : []) };
    },
    expositionDe: (get, set, step, hero, ctx) => {
      if (!step.de?.result) return;
      const band = ctx.steps.find((s) => s.id === step.meta?.nextWaveOf);
      const sortie = hero && !hero.dead ? appliquerLeDeDExposition(get, set, step, hero) : { applique: [] };
      return { ...sortie, insert: suitesPuisVague(get, band, []) };
    },
    // LDB 09 l.552 ; CRB 030 l.25 ; MyEdO/game#6112
    campement: (get, set, step, hero) => {
      if (!step.result || !hero || attendSonDestin(get(), hero)) return;
      const { catalogue } = get();
      const chaine = step.meta as unknown as ChaineDuCamp;
      const auCoucher = !!get().pendingCascade?.restNights?.auCoucher;
      const campeurs = campeursVivants(get, chaine.campeurs);
      const pourvus = [...chaine.pourvus];
      const testes = [...chaine.testes, hero.id];
      const applique = nourrirParLeFourrage(campeurs, catalogue);
      const insert: BuiltCascadeStep[] = [];
      if (step.result.success && !hero.dead) {
        const autres = ordreDuPourvoi(campeurs.filter((h) => h.id !== hero.id && !pourvus.includes(h.id)), catalogue);
        for (const h of [hero, ...autres].slice(0, forageYield(step.result, { fourrage: 'recherche' }, catalogue))) {
          pourvus.push(h.id);
          applique.push(...donnerLesRations([h], 1, get().forgerUnId, catalogue, { libelle: t('step.campement') }));
          if (auCoucher) applique.push(...mettreALAbri(h, catalogue));
        }
      } else if (!auCoucher && !hero.dead) pousseSi(insert, etapeDeResistanceDuCamp(hero, chaine.day, catalogue));
      const suite = { ...chaine, pourvus, testes };
      step.meta = { ...suite };
      const suivant = etapeDuCamp(campeurs.filter((h) => !pourvus.includes(h.id) && !testes.includes(h.id)), suite, catalogue);
      if (suivant) insert.push(suivant);
      else if (chaine.expose) insert.push(...expositionDuCamp(get, chaine.campeurs, pourvus));
      set(touchActors(get(), chaine.campeurs));
      return { applique, insert: nightBands(insert, get) };
    },
    'campement-resistance': extenueSurEchec,
    // AA 66 l.9 ; EDOC 043 l.11
    'animal-neglige': bandeDeNuit((get, _set, band, row, bete) => {
      if (row.result!.success) return {};
      const cat = get().catalogue;
      const avant = stacks(bete, COND.extenue, cat);
      const applique = poserLEtat(bete, COND.extenue, 1, cat);
      if (avant === 0 || !regle('entretien-des-animaux-suites', cat)) return { applique };
      const proprietaire = garanti(get().possessions.find((p) => p.uid === bete.id), bete.id, 'possession de la bête négligée').ownerId;
      return { applique, insert: tirerLaTableDeLaNuit(ANIMAL_NEGLIGE_SUITE, proprietaire, cat, { beteLiee: bete.id, ...(band.meta?.day !== undefined ? { day: band.meta.day } : {}) }) };
    }),
    // LDB 66 l.26 ; TAV 22 l.15
    cibleDuVol: (get, _set, step) => {
      const face = step.de?.result?.total;
      const vise = face === undefined ? undefined : step.meta?.candidats?.[face - 1];
      return vise === undefined ? {} : { insert: tirerLaTableDeLaNuit(VOLEURS, vise, get().catalogue) };
    },
    // AA 66 l.9 ; LDB 66 l.26
    tableDuRepos: (get, set, step, porteur) => {
      const { tableId, result } = garanti(step.table, step.id, 'table de la nuit');
      if (!porteur || !result) return;
      const ev = garanti(findEffectTableById(tableId, get().catalogue).entries.find((r) => r.id === result.id), result.id, 'rangée de la table de la nuit');
      return { applique: jouerLaRangee(get, set, ev, [porteur], 'chaqueHeros', step.meta?.beteLiee) };
    },
    // AA 66 l.7, l.9
    'soin-des-animaux': bandeDeNuit((get, _set, band, row) => {
      if (row.result!.success) return {};
      const { catalogue } = get();
      const test = testDeLaBeteNegligee();
      const betes = ((row.meta?.betes ?? []) as string[]).flatMap((id) => {
        const b = porteurParId(get(), id);
        return b && !b.dead ? [b] : [];
      });
      return {
        insert: betes.flatMap((b) => {
          jourSansSoins(b);
          return monoStep({ id: `${test.kind}-${b.id}`, kind: test.kind, actor: b, label: test.label, icon: UPKEEP_STEP_ICON[test.kind],
            rollLabel: SKILL_RESISTANCE(catalogue), difficulty: test.difficulty, stake: stakeRef('nuit', test.kind, undefined, catalogue),
            ligne: { test: test.test }, ...(band.meta?.day !== undefined ? { meta: { day: band.meta.day } } : {}) }, catalogue) ?? [];
        }),
      };
    }),
    'marche-forcee': bandeDeNuit((get, _set, _band, row, hero) => ({ applique: applyForcedMarch(hero, row.result!.success, get().catalogue) })), // LDB 51 l.195
    faim: appliquerLaPrivationDeLaNuit('faim'),
    soif: appliquerLaPrivationDeLaNuit('soif'),
    privationDe: (get, set, step, hero) => (step.de?.result && hero && !hero.dead ? appliquerLeDeDePrivation(get, set, step, hero) : undefined),
    // LDB 09 l.483 ; #253 ; #6849
    dessoulage: bandeDeNuit((get, _set, _band, row, hero) => ({ applique: dessouler(hero, get().gameTime, row.result!.sl, get().catalogue) })),
    'convalescence-fracture': bandeDeNuit((get, _set, _band, row, hero) => ({
      applique: applyFractureEnd(hero, row.result!.success, String(row.meta?.severity ?? 'mineur'), String(row.meta?.location ?? ''), get().catalogue, row.meta?.crb === true ? true : undefined),
    })),
    'plaie-ouverte': bandeDeNuit(denouerLaPlaie),
    'infection-plaie': bandeDeNuit(denouerLaPlaie),
    'maladie-test-quotidien': bandeDeNuit((get, set, _band, row, hero) => {
      // Le Test d'un symptôme (`onTick`) ou de la maladie (`DiseaseDef.dailyTest`), ses ops d'échec en `meta.opsEchec`.
      // LDB 20 l.139 ; EDOC 052 l.57-61
      if (row.result!.success) return {};
      const opsEchec = row.meta?.opsEchec ?? [];
      // L'issue du Test (DR négatif de l'échec) → alimente `rollTable{drAjoute}` (Vers de carie : « ajoutez le
      // nombre de DR négatifs », MSRC 55 l.27) et les échelles `parDR` de ces ops.
      // L'ORIGINE du symptôme (sa maladie, ou l'objet qui l'octroie) est l'entité SOURCE de ce qu'il inflige : tout effet
      // actif posé par ces ops (Trait octroyé, État durable) porte son ancrage de règle, donc sa fiche à l'écran.
      return { applique: opsDeLaSource(get, set, hero, opsEchec, row.meta?.source, { issue: issueDeTest(row.result!, { requis: 0 }, get().catalogue) }) };
    }),
    // LDB 20 l.170 ; CRB 039 l.181
    'maladie-perte-localisee': bandeDeNuit((get, set, _band, row, hero) => {
      const source = { kind: 'maladie' as const, id: String(row.meta?.diseaseName ?? '') };
      const issue = issueDeTest(row.result!, { requis: 0 }, get().catalogue);
      const { applique, perte } = compterLaPerteLocalisee(hero, source.id, issue, Number(row.meta?.be ?? 0), get().catalogue);
      return { applique: perte ? [...applique, ...opsDeLaSource(get, set, hero, perte.ops, source, { location: perte.localisation, issue })] : applique };
    }),
    // MSRC 55 l.74 ; LDB 20 l.170 ; CRB 039 l.179
    'localisation-de-maladie': (get, set, step, hero) => {
      const rangee = step.table?.result?.id;
      if (!hero || !rangee) return;
      const lieu = localisationTiree(rangee);
      const source = { kind: 'maladie' as const, id: String(step.meta?.diseaseName) };
      const ops = localiserLaMaladie(hero, source.id, lieu, get().catalogue);
      return { applique: [
        entreeDeFait(hero, { genre: 'localisation', cible: hero.id, camp: campOf(hero), valeur: lieu }, { entite: source }),
        ...opsDeLaSource(get, set, hero, ops, source, { location: lieu }),
      ] };
    },
    'maladie-persistance': appliquerLaFinDeDuree,
    'maladie-fin-de-duree': appliquerLaFinDeDuree,
    'maladie-epreuve-tiree': appliquerLaFinDeDuree,
    // LDB 09 l.265 ; CRB 039 l.201
    'protection-du-soignant': bandeDeNuit((get, set, _band, row, hero) => {
      if (!row.result!.success) return {};
      const cat = get().catalogue;
      const maladies = (row.meta?.maladies ?? []) as string[];
      const jour = Number(row.meta?.jour);
      const { aLaReussite, parDR } = garanti(entreeDe('regles', 'traitement-des-maladies', cat)?.protegesDuSoin, 'traitement-des-maladies', 'protégés du soin');
      const exposes = new Set((get().pendingCascade?.participants ?? [])
        .filter((st) => st.kind === 'contagion' && maladies.includes(String(st.meta?.diseaseName)))
        .flatMap((st) => (st.participants ?? []).filter((r) => r.meta?.jour === jour).map((r) => r.id)));
      const presents = (row.meta?.presents ?? []) as string[];
      const autres = porteursDeMaladies(get, set)
        .filter((p) => presents.includes(p.id) && p.id !== hero.id && p.id !== row.meta?.patientId)
        .sort((a, b) => Number(exposes.has(b.id)) - Number(exposes.has(a.id)));
      protegerDeLaMaladie(hero, maladies, jour);
      for (const p of autres.slice(0, aLaReussite + slBonus({ issue: issueDeTest(row.result!, { requis: 0 }, cat) }, parDR) - 1)) {
        protegerDeLaMaladie(p.porteur, maladies, jour);
        p.ecrire();
      }
      return {};
    }),
    // LDB 20 l.157 ; CRB 039 l.197
    'maladie-fin-de-symptome': bandeDeNuit((get, set, _band, row, hero) => {
      const { catalogue } = get();
      const symptome = String(row.meta?.symptom);
      const noeud = garanti(entreeDe('symptoms', symptome, catalogue)?.aLaFin, symptome, 'Test à la fin du symptôme');
      const jet = garanti(estJete(row.result) ? row.result : undefined, row.id, 'jet de fin du symptôme');
      if (jet.success) return {};
      const issue = issueDeTest(jet, { requis: 0 }, catalogue);
      const lieu = localisationTouchee(reverseRoll(jet.roll), hero, catalogue);
      const source = garanti(row.meta?.source, symptome, 'origine de la fin du symptôme');
      const echec = flattenFlow(noeud.echec, { ...condCtx(get), location: lieu, issue }, catalogue).flatMap((e) => (e.type === 'ops' ? e.ops : []));
      const ops = source.kind === 'maladie' ? dansLaMaladie(echec, source.id) : echec;
      return { applique: [
        entreeDeFait(hero, { genre: 'localisation', cible: hero.id, camp: campOf(hero), valeur: lieu }, { entite: source }),
        ...opsDeLaSource(get, set, hero, ops, source, { location: lieu, issue }),
      ] };
    }),
    contagion: appliquerContagion,
    'risque-de-contagion': appliquerLeRisqueDeContagion,
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
  famillesTirables: [tablesDeLocalisation],
} satisfies FragmentDeTables;
