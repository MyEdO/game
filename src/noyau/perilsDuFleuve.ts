/** Les périls du fleuve : coque percée, échouage, écluse et barrage. */
import { quitterLeTrajet } from './finDuTrajet';
import { entreeDe, regle, type Catalogue } from '../data/schemas/catalogue/catalogue';
import type { PlayerText } from '../i18n/playerText';
import { minutesUntilNext, duskMinute, MINUTES_PER_DAY } from '../engine/clock';
import { formatDice } from '../engine/dice';
import { ouvrirLeRepos } from './ouvertureDuRepos';
import { placesOfKind } from './restFlow';
import { routeLieu } from './lieuDuRepos';
import { type WorldMap, placeById } from './worldMap';
import { estLeNavireDeCampagne } from './monde/coqueDeCampagne';
import { damageVesselHull, aCoule, persistHullWounds } from './voyageEnMer/coque';
import { reparationTemporaireFluviale } from './voyageEnMer/reparationTemporaire';
import { avancerLeTrajet, stepRecapLines } from './travelFlow';
import { baseHoursPerDay } from './devisDeTrajet';
import type { TravelRecapDay } from './devisDeTrajet';
import { stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { faitsDeCargaison, partyCargoTotalEnc } from './carriers';
import { refusPersonneNePeutTenter, type TestDesigne, type VoieDuTest } from '../engine/skills';
import { poserLEtat } from '../engine/poseDesEtats';
import type { ModLine } from '../engine/combat';
import { RULE_REF } from '../engine/ruleRefs';
import { strandingPenaltyLine } from '../engine/seaPerils';
import { bonus, effectiveChar } from '../engine/characteristics';
import { cargoTotalEnc, gaterLesLotsNonEtanches } from '../engine/cargo';
import {
  holeSinkMinutes,
  findRiverPeril,
  echouageDamage,
  ecluseDuFleuve,
  palierDeLEcluse,
  degatsALaPorte,
  type RiverPerilDef,
} from '../engine/riverNavigation';
import { type Combatant, type Difficulty } from '../engine/types';
import { accueilDuMonde } from './sequenceOuverte';
import { jouerLaJournee } from './piloteDeCascade';
import { pushStep } from './cascade';
import { beginShipwreck } from './shipwreck';
import { composeRollLabel } from './libellesDeJet';
import { monoStep, choiceStep, idDansLaSequence } from './rollSeam';
import { dieStep, displayStep, worldStep } from './etapesSansTest';
import { pousseSi } from './bandes';
import { testeurPrevu } from './jetDeGroupe';
import { etapeDeRencontre, tablesNommees } from './rencontresDeVoyage';
import type { BuiltCascadeStep } from './stepBrand';
import { garanti } from '../lib/garanti';
import type { CascadeStep, PendingCascade } from './pendings/cascade';
import type { CascadeStepMeta } from './pendings/metaDEtape';
import type { Get, Set } from './flowTypes';
import { dataLabel } from '../data/schemas/dataLabel';
import { t } from '../i18n';
import { opsDuCritiqueDeNavire } from '../engine/shipCritical';
import { apresLaReparation } from '../engine/critiquesAuRegistre';
import { ouvrirLesCritiques, type FileDeCritiques } from './critiqueDeNavire';
import { stepDetail, stepPrecision } from './libellesDeJet';
import type { GenreDEtape } from './tablesPosees';
import type { Jeu } from './etat';
import { nomDe } from '../engine/nom';
import { entreeDeCompte, entreeDeRefus, entreeDeSansObjet, type EntreeDuJournal, type SourceDuFait } from '../engine/journal';
import { type Applique } from '../engine/faits';
import { aAugmente, accosterLeTrajet, type RiverVoyageState, trajetDuPlan } from './etatDeLaDescente';
import { CHANCE_DE_BRECHE, CHANCE_D_ECHOUAGE, PORTE_DE_L_ECLUSE, TRAVAUX_DE_LA_PORTE } from './genresDuFleuve';
import { riverNavSkill } from './propulsionDeRiviere';
import { sensDuCourant } from './courantDeRiviere';

export const ECHOUE = 'echoue';
const NAUFRAGE = 'naufrage';

/** Le geste `geste` sur les États de la coque du trajet, rendu visible au store : rend ses faits. MSRC 28 l.24-25, MSRC 29 l.35-39,
 *  MSRC 29 l.55-59 */
export function etatDuBateau(get: Get, set: Set, geste: (coque: Combatant, cat: Catalogue) => Applique): Applique {
  const a = geste(get().travelPlan!.vehicle!, get().catalogue);
  persistHullWounds(get, set);
  return a;
}

/** Les lignes de la cascade close `done` (`stepRecapLines`) ; aucune sans elle. */
export const lignesDuJour = (done: PendingCascade | undefined) => done?.participants.flatMap(stepRecapLines) ?? [];

/** Reprise après l'Exposition hydrique (`exposition`), puis après les Tests de Contraction (`contagion`) : la
 *  cascade close `done` verse ses lignes à la journée figée. */
export function continueRiverDayAfterExposure(get: Get, set: Set, done?: PendingCascade): void {
  const plan = get().travelPlan;
  const river = plan?.river;
  const fin = river?.pendingFinish;
  if (!plan || !river || !fin) return;
  const trajet = trajetDuPlan(get);
  if (!trajet) { quitterLeTrajet(get, set, 'groupe'); return; }
  const { route, to } = trajet;
  const jour: TravelRecapDay = { ...fin.jour, lines: [...fin.jour.lines, ...lignesDuJour(done)] };
  if (fin.etape === 'exposition') {
    finishRiverDay(get, set, jour);
    return;
  }

  set({ travelPlan: { ...plan, river: { ...river, pendingFinish: undefined } } });
  if (aCoule(get())) return beginShipwreck(get, set);
  if (plan.km - plan.kmDone < 1e-9) { accosterLeTrajet(get, set, to, [jour], 'fleuve'); return; }
  // MSRC 28 l.22
  const quitte = jour.river?.derive && plan.kmDone <= 0 && sensDuCourant(route, plan.fromPlaceId) === 'amont' ? placeById(get().worldMap!, plan.fromPlaceId) : undefined;
  if (quitte) {
    set({ travelPlan: { ...get().travelPlan!, toPlaceId: quitte.id } });
    accosterLeTrajet(get, set, quitte, [jour], 'fleuve');
    return;
  }

  // MSRC 37 l.91
  const places = { ...placesOfKind(route.inns ? 'auberge' : 'camp'), ...(get().vessel ? { bord: true } : {}) };
  ouvrirLeRepos(get, set, { places, lieu: routeLieu(plan), travelHalt: true, travelDay: jour });
}

/** Le Coup Critique de bateau à la localisation `ou` de la coque du trajet. MSRC 29 l.29-51, l.57 */
export const subirLeCritique = (get: Get, set: Set, ou: FileDeCritiques['file'][number]): Applique =>
  ouvrirLesCritiques(get, set, { coqueId: get().travelPlan!.vehicle!.id, file: [ou] });

/** Les Critiques `cles` de la coque du trajet, et du navire de campagne qu'elle porte, sont réparés (`apresLaReparation`). MSRC 29 l.39, MSRC 30 l.3-13 */
export function oublierLesCritiques(get: Get, set: Set, cles: readonly string[]): void {
  const { travelPlan, vessel, catalogue } = get();
  const coque = travelPlan!.vehicle!;
  const restants = [...(coque.critEntriesSuffered ?? [])];
  for (const cle of cles) restants.splice(0, restants.length, ...apresLaReparation(restants, cle, catalogue));
  coque.critEntriesSuffered = restants;
  set({ travelPlan: { ...travelPlan! }, ...(vessel && estLeNavireDeCampagne(coque, vessel) ? { vessel: { ...vessel, criticals: [...restants] } } : {}) });
}

/** Les Critiques de la coque du trajet dont la rangée pose un des États `etats`. */
export const critiquesQuiPosent = (get: Get, etats: readonly string[]): string[] =>
  (get().travelPlan!.vehicle!.critEntriesSuffered ?? []).filter((cle) =>
    opsDuCritiqueDeNavire(cle, get().catalogue).some((op) => op.op === 'condition' && etats.includes(op.id.id)));

/** Le Test de détection d'un péril du fleuve par le barreur. MSRC 31 l.19 */
export const AGILITE: TestDesigne = { characteristic: 'agilite' };

/** SPÉCIALISATIONS de Métier lues par la réparation de bateau (MSRC 30 l.3-13) — ids STABLES de
 *  `skills.json`, JAMAIS des libellés : `testValue` compare `s.spec === spec` à l'ID que porte
 *  l'instance (`SkillInstance.spec`), donc un libellé ne matche AUCUN personnage et le jaugerait à sa
 *  caractéristique nue (#1341). Le texte affiché se dérive de l'id par `specLabel`. */
const SPEC = { constructionBateaux: 'construction-de-bateaux', charpentier: 'charpentier' } as const;

/** Les Tests au choix de la réparation temporaire : Construction de bateaux ou Charpentier. MSRC 30 l.11 */
export const VOIES_DU_CALFAT: readonly (VoieDuTest & { test: TestDesigne })[] = [SPEC.constructionBateaux, SPEC.charpentier]
  .map((spec) => ({ test: { skill: { id: 'metier', spec } } }));

/** La cargaison non étanche du navire prend l'eau : d10 % de sa valeur d'origine à chaque Round de 6 secondes, donc toute sa
 *  valeur en dix minutes au plus, avant la fin d'un calfatage de vingt minutes. MSRC 29 l.61, MSRC 30 l.13 ; MyEdO/game#2150 */
export function gaterLaCargaison(get: Get, set: Set): Applique {
  const { vessel, catalogue } = get();
  if (!vessel?.cargo?.length) return [];
  const { lots, pertes } = gaterLesLotsNonEtanches(vessel.cargo, catalogue);
  if (!pertes.length) return [];
  set({ vessel: { ...vessel, cargo: lots } });
  return faitsDeCargaison(get(), vessel.uid, pertes.map((p) => ({ ...p, enc: -p.enc })), cargoTotalEnc(lots), { libelle: t('fleuve.voieDEau') });
}

/** La réparation temporaire de la brèche de `coque`, étape tenue par qui peut la tenter ; `undefined` : personne. MSRC 30 l.9-13 */
export function calfatage(get: Get, coque: Combatant, id: string): BuiltCascadeStep | undefined {
  const { party, catalogue } = get();
  const minutes = holeSinkMinutes(effectiveChar(coque, 'endurance', catalogue));
  return monoStep({
    id, kind: 'fleuveReparationDeBreche', icon: 'voyage/reparer',
    label: t('step.fleuveReparationDeBreche'), difficulty: regle('fleuve-reparation-temporaire-reparation-difficulte', catalogue),
    groupe: { membres: party }, test: VOIES_DU_CALFAT, contexte: 'reparation',
    stake: stakeRef('voyage', 'fleuve-calfatage', { values: { minutes } }, catalogue),
  }, catalogue);
}

/** Le bateau percé que personne ne peut calfater sombre. MSRC 29 l.59 ; LDB 09 l.30 */
export const sombrerSansCalfat = (get: Get, set: Set): Applique =>
  [entreeDeRefus({ motif: 'reparationNonTentable', reparation: 'breche' }), ...sinkBoat(get, set, { libelle: t('fleuve.naufrageParVoieDEau') })];

/** La coque `coque` PERCÉE en descente : la cargaison prend l'eau, puis le calfatage. MSRC 29 l.57-61 */
export function holeBoat(get: Get, set: Set, coque: Combatant): Applique {
  const { travelPlan } = get();
  if (!travelPlan?.river || travelPlan.vehicle !== coque) return [];
  const cargaison = gaterLaCargaison(get, set);
  const st = calfatage(get, coque, idDansLaSequence(get, 'fleuve-breche', accueilDuMonde(get())));
  if (!st) return [...cargaison, ...sombrerSansCalfat(get, set)];
  pushStep(set, st, accueilDuMonde);
  return cargaison;
}

/** Le bateau COULE sous la cause `source` : `beginShipwreck` clôt le trajet. MSRC 28 l.24, MSRC 29 l.59 */
export function sinkBoat(get: Get, set: Set, source: SourceDuFait): Applique {
  return etatDuBateau(get, set, (coque, cat) => poserLEtat(coque, NAUFRAGE, 1, cat, { auteur: null, source }));
}

/** Le bateau heurte `peril` : ses Dégâts à la coque vont à `j` ; rend les dés de la percée puis de l'échouage.
 *  MSRC 31 l.19-27 */
export function heurterLePeril(
  get: Get, set: Set, peril: RiverPerilDef & Required<Pick<RiverPerilDef, 'onHit'>>, idPrefix: string, j: EntreeDuJournal[],
): BuiltCascadeStep[] {
  const { hullDamage, holeChancePct, echouageChancePct } = peril.onHit;
  j.push(...damageVesselHull(get, set, get().travelPlan!.vehicle!, hullDamage, { label: peril.label }));
  return [
    ...(holeChancePct === undefined ? [] : [desDuMonde(`${idPrefix}-${CHANCE_DE_BRECHE}`, CHANCE_DE_BRECHE, stepDetail(dataLabel(peril.label), t('step.coquePercee')), holeChancePct)]),
    ...(echouageChancePct === undefined ? [] : [chanceDEchouage(idPrefix, peril, echouageChancePct)]),
  ];
}

/** Le d100 du monde qui dit si le péril `peril`, heurté, échoue le bateau. MSRC 31 l.23 ; SYL 09 l.136 */
const chanceDEchouage = (idPrefix: string, peril: RiverPerilDef, cible: number): BuiltCascadeStep =>
  desDuMonde(`${idPrefix}-${CHANCE_D_ECHOUAGE}`, CHANCE_D_ECHOUAGE, stepDetail(dataLabel(peril.label), t('step.echouage')), cible);

/** Le d100 du monde qui dit si le risque `label`, de `cible` pour cent, survient. */
export const desDuMonde = (id: string, kind: GenreDEtape, label: PlayerText, cible: number, meta?: CascadeStepMeta): BuiltCascadeStep => worldStep({
  id, kind, worldOwner: true, icon: 'nautique/bois-flottant', label, cible: Math.max(0, Math.min(100, cible)),
  verdict: { reussite: t('seuil.survient'), echec: t('seuil.evite') }, ...(meta ? { meta } : {}),
});

/** La conséquence d'un péril survenu, par son `kind` (`river-perils.json`) : l'évitement jugé par `step.result`, ou la
 *  détection du timonier, qui s'ouvre à sa porte. MSRC 31 l.3-33, MSRC 32 l.3-17 */
export function resolveRiverPerilConsequence(get: Get, set: Set, peril: RiverPerilDef, step: Pick<CascadeStep, 'id' | 'result'>): { applique: Applique; insert?: BuiltCascadeStep[] } {
  const { travelPlan, catalogue } = get();
  const coque = travelPlan!.vehicle!;
  const j: EntreeDuJournal[] = [];
  const insert: BuiltCascadeStep[] = [];
  const damageHull = (dmg: number) => j.push(...damageVesselHull(get, set, coque, dmg, { label: peril.label }));
  if (peril.kind === 'navigation' && peril.echec) {
    // MSRC 31 l.9 ; LDB 09 l.30
    if (!step.result) j.push(entreeDeRefus(refusPersonneNePeutTenter({ skill: riverNavSkill(coque, catalogue) })));
    if (!step.result?.success) {
      const { hullHits, damagePerHit, plusDR, echouageChancePct } = peril.echec;
      for (let i = 0; i < hullHits; i++) damageHull(damagePerHit + (plusDR ? Math.max(0, -(step.result?.sl ?? 0)) : 0));
      if (echouageChancePct !== undefined) insert.push(chanceDEchouage(step.id, peril, echouageChancePct));
    }
  } else if (peril.kind === 'certain') {
    const { etat } = peril;
    if (peril.echouage) insert.push(...applyEchouageSteps(get, set, step.id, j));
    if (etat) {
      j.push(...etatDuBateau(get, set, (c, cat) => poserLEtat(c, etat.id, 1, cat, { auteur: null, source: { libelle: dataLabel(peril.label) } })));
      const { vessel } = get();
      const tenus = vessel?.etatsJusquAuNettoyage ?? [];
      if (vessel && estLeNavireDeCampagne(coque, vessel) && !tenus.includes(etat.id)) set({ vessel: { ...vessel, etatsJusquAuNettoyage: [...tenus, etat.id] } });
    }
  } else if (peril.kind === 'perception' && peril.onHit) {
    // MSRC 31 l.19
    const pilot = timonierDuJour(get());
    const skilled = pilot && aAugmente(pilot, riverNavSkill(coque, catalogue), catalogue);
    if (skilled) {
      j.push(entreeDeSansObjet(nomDe(pilot), { motif: 'passageConnu', peril: peril.label }));
    } else if (pilot) {
      pousseSi(insert, monoStep({
        id: `${step.id}-detect`, kind: 'fleuveDetectionDePeril', actor: pilot, icon: 'nautique/bois-flottant', label: stepDetail(dataLabel(peril.label), t('step.detection')),
        rollLabel: t('char.agilite'), difficulty: 'intermediaire',
        ligne: { test: AGILITE },
        stake: stakeRef('voyage', 'fleuve-peril-detection', { values: { damage: peril.onHit.hullDamage } }, catalogue),
        meta: { perilId: peril.id },
      }, catalogue));
    } else {
      j.push(entreeDeRefus(refusPersonneNePeutTenter(AGILITE)));
      insert.push(...heurterLePeril(get, set, { ...peril, onHit: peril.onHit }, step.id, j));
    }
  }
  return { applique: j, insert: insert.length ? insert : undefined };
}

export const patchLeFleuve = (get: Get, set: Set, patch: Partial<RiverVoyageState>): void => {
  const plan = get().travelPlan!;
  set({ travelPlan: { ...plan, river: { ...plan.river!, ...patch } } });
};

/** Le bateau se présente à l'écluse. MSRC 24 l.23 */
export const approcheDeLEcluse = (get: Get, id: string, meta?: { rang: number }): BuiltCascadeStep =>
  displayStep({ id, kind: 'fleuveEcluse', icon: 'nautique/coque', label: dataLabel(ecluseDuFleuve(get().catalogue).label), worldOwner: true, ...(meta ? { meta } : {}) });

/** Le bateau se présente à l'écluse sous la main d'un des `pilotes` : son Test d'Agilité, sans objet si l'un d'eux a
 *  augmenté la Navigation du bateau, ou quand personne ne peut le tenter. MSRC 24 l.23 */
export function entrerDansLEcluse(get: Get, set: Set, id: string, pilotes: readonly Combatant[]): { applique: Applique; insert: BuiltCascadeStep[] } {
  const { catalogue, travelPlan } = get();
  const { label, ecluse } = ecluseDuFleuve(catalogue);
  const aguerri = pilotes.find((h) => aAugmente(h, riverNavSkill(travelPlan!.vehicle, catalogue), catalogue));
  if (aguerri) return { applique: [entreeDeSansObjet(nomDe(aguerri), { motif: 'passageConnu', peril: label })], insert: franchirLEcluse(get, set) };
  const test = monoStep({
    id: `${id}-manoeuvre`, kind: 'fleuveManoeuvreDEcluse', icon: 'nautique/coque', label: stepDetail(dataLabel(label), t('step.manoeuvreDEcluse')),
    difficulty: ecluse.difficulty, groupe: { membres: pilotes, sansSoutien: true }, test: AGILITE,
    stake: stakeRef('voyage', 'fleuve-ecluse', undefined, catalogue),
  }, catalogue);
  return test ? { applique: [], insert: [test] } : { applique: [entreeDeRefus(refusPersonneNePeutTenter(AGILITE))], insert: franchirLEcluse(get, set) };
}

/** Le bateau passe l'écluse, qui ne se présente plus : la rencontre qui l'y attend (`MapRoute.rencontresALEcluse`). MSRC 25 l.3-5 */
function franchirLEcluse(get: Get, set: Set): BuiltCascadeStep[] {
  const { travelPlan, worldMap, catalogue } = get();
  const rang = travelPlan!.river!.eclusesFranchies ?? 0;
  patchLeFleuve(get, set, { eclusesFranchies: rang + 1 });
  const table = worldMap?.routes.find((r) => r.id === travelPlan!.routeId)?.rencontresALEcluse;
  const rencontre = table && etapeDeRencontre(get, 'groupe', tablesNommees([table.id], catalogue), `fleuve-ecluse-${rang}-rencontre`);
  return rencontre ? [rencontre] : [];
}

/** Le bateau entre dans l'écluse, et y attend les travaux de la porte qu'il a abîmée. MSRC 24 l.25 */
export function entreeDansLEcluse(get: Get, set: Set, id: string): BuiltCascadeStep[] {
  const rencontre = franchirLEcluse(get, set);
  return [...rencontre, ...(get().travelPlan!.river!.porteAbimee ? [travauxDeLaPorte(get, id)] : [])];
}

/** L'échec au DR `dr` heurte l'écluse du choc `rang` de son palier, et abîme parfois la porte, dont les Blessures se tirent
 *  au premier dégât ; l'échec minime y entre, tout autre s'y représente. MSRC 24 l.23-36 */
export function heurterLEcluse(get: Get, set: Set, id: string, dr: number, rang: number): { applique: Applique; insert: BuiltCascadeStep[] } {
  const peril = ecluseDuFleuve(get().catalogue);
  const { chocs, porte, entre } = palierDeLEcluse(peril.ecluse, dr);
  const applique: EntreeDuJournal[] = [];
  const insert = heurterLePeril(get, set, { ...peril, onHit: garanti(chocs[rang], id, 'choc à l’écluse') }, id, applique);
  const { porteAbimee = 0, blessuresDeLaPorte } = get().travelPlan!.river!;
  const infligees = porte ? degatsALaPorte(peril.ecluse, porte) : 0;
  if (infligees) patchLeFleuve(get, set, { porteAbimee: porteAbimee + infligees });
  if (aCoule(get())) return { applique, insert };
  if (infligees && blessuresDeLaPorte === undefined) {
    insert.push(garanti(dieStep({
      id: `${id}-porte`, kind: PORTE_DE_L_ECLUSE, worldOwner: true, icon: 'nautique/coque', label: t('fleuve.porteDeLEcluse'), unite: t('jet.unite.blessures'), spec: { ...peril.ecluse.blessuresDeLaPorte.dice },
    }), id, 'dé des Blessures de la porte'));
  }
  if (!entre) return { applique, insert: [...insert, approcheDeLEcluse(get, `${id}-retour`)] };
  return { applique, insert: [...insert, ...entreeDansLEcluse(get, set, id)] };
}

/** Le métier de qui remet la porte en état. MSRC 24 l.25 */
const CHARPENTIER: TestDesigne = { skill: { id: 'metier', spec: 'charpentier' } };

/** Le Test du charpentier de l'écluse sur la porte abîmée, au monde : le bateau reste jusqu'à la fin des travaux ;
 *  `dehors` : il se représente ensuite. MSRC 24 l.25 */
export function travauxDeLaPorte(get: Get, id: string, meta: CascadeStepMeta = {}): BuiltCascadeStep {
  const { catalogue } = get();
  const { travaux } = ecluseDuFleuve(catalogue).ecluse;
  return garanti(monoStep({
    monde: t('fleuve.leCharpentier'), ligne: { test: CHARPENTIER, valeur: travaux.charpentier },
    id: `${id}-travaux`, kind: TRAVAUX_DE_LA_PORTE, icon: 'voyage/reparer', difficulty: travaux.difficulty, meta,
    label: composeRollLabel(undefined, t('fleuve.heuresDesTravaux'), CHARPENTIER, catalogue),
    stake: stakeRef('voyage', TRAVAUX_DE_LA_PORTE, { values: { heures: formatDice(travaux.heures.dice), blessures: formatDice(travaux.blessures.dice) } }, catalogue),
  }, catalogue), id, 'Test du charpentier de l’écluse');
}

/** `heures` de route passées à quai, une journée sans elles, dues par le trajet (`heuresDues`). MSRC 31 l.11 ; MSRC 24 l.25 ; MSRC 25 l.39 */
export function perdreDesHeures(get: Get, set: Set, heures: number = baseHoursPerDay(get().worldMap as WorldMap)): EntreeDuJournal[] {
  patchLeFleuve(get, set, { heuresDues: (get().travelPlan!.river!.heuresDues ?? 0) + heures });
  return [entreeDeCompte({ flux: 'voyage', quoi: 'travaux', minutes: heures * 60 })];
}

/** MSRC 29 l.55 ; LDB 12 l.148. */
const ECHOUAGE_DIFFICULTY: Difficulty = 'intermediaire';
/** Le Test de renflouage. MSRC 29 l.55 */
const FORCE_DE_RENFLOUAGE: TestDesigne = { characteristic: 'force' };

/** Pénalité du renflouage, dérivée au jet de `strandingPenalty` : l'Enc propre du bateau et celle de la cargaison des
 *  porteurs du groupe (`partyCargoTotalEnc`). MSRC 29 l.55 ; MSRC 32 l.21-31 */
function echouagePenalty(get: Get): ModLine | null {
  const etat = get();
  const coque = etat.travelPlan!.vehicle!;
  const bateau = entreeDe('vehicles', coque.creatureId, etat.catalogue)?.enc ?? 0;
  return strandingPenaltyLine(bateau, partyCargoTotalEnc(etat, etat.catalogue), RULE_REF['navigation-echouage']);
}

/** Le Test de Force qui renfloue le bateau échoué, après l'étape `idPrefix` ; `undefined` si personne ne peut le tenter.
 *  MSRC 29 l.55 */
export function etapeDeRenflouage(get: Get, idPrefix: string): BuiltCascadeStep | undefined {
  const { party, catalogue } = get();
  const penalite = echouagePenalty(get);
  return monoStep({
    id: `${idPrefix}-echouage`, kind: 'fleuveEchouageForce', icon: 'voyage/reparer',
    label: t('step.riverEchouage'), difficulty: ECHOUAGE_DIFFICULTY,
    groupe: { membres: party }, test: FORCE_DE_RENFLOUAGE, ...(penalite ? { ligne: { surLaCible: [penalite] } } : {}),
    stake: stakeRef('voyage', 'fleuve-renflouage', undefined, catalogue),
  }, catalogue);
}

/** Le bateau S'ÉCHOUE : ses Dégâts de coque, l'État échoué, puis le Test de Force qui le renfloue. MSRC 29 l.53-55 ; SYL 09 l.137 */
export function applyEchouageSteps(get: Get, set: Set, idPrefix: string, j: EntreeDuJournal[]): BuiltCascadeStep[] {
  const source = { libelle: t('fleuve.sourceEchouage') };
  j.push(...damageVesselHull(get, set, get().travelPlan!.vehicle!, echouageDamage(get().catalogue), { label: source.libelle }));
  j.push(...etatDuBateau(get, set, (coque, cat) => poserLEtat(coque, ECHOUE, 1, cat, { source })));
  const st = etapeDeRenflouage(get, idPrefix);
  return st ? [st] : [];
}

/** LDB 20 l.200 ; MDG 75 l.7 */
function finishRiverDay(get: Get, set: Set, jour: TravelRecapDay): void {
  const plan = get().travelPlan!;
  const river = plan.river!;

  // Naufrage : voyage perdu.
  if (aCoule(get())) {
    const steps = avancerLeTrajet(get, MINUTES_PER_DAY, 'naufrage');
    set({ travelPlan: { ...get().travelPlan!, river: { ...river, pendingFinish: { etape: 'contagion', jour } } } });
    jouerLaJournee(get, set, steps, { title: t('fleuve.titreDeLaJournee'), purpose: 'riverExposure' }, true);
    return;
  }

  const kmDone = jour.kmTo;
  const arrived = plan.km - kmDone < 1e-9;
  // Arrivée après une journée complète, sinon halte au crépuscule. La nuit de halte garde
  // son repas avant l’entretien. Un minuit déjà franchi en navigation se joue à bord en 5e.
  const minutes = arrived ? MINUTES_PER_DAY : minutesUntilNext(get().gameTime, duskMinute(get().catalogue));
  const steps = avancerLeTrajet(get, minutes, 'fleuve');
  set({
    travelPlan: {
      ...get().travelPlan!, kmDone,
      river: {
        ...river, ventDu: true, daysAfloat: river.daysAfloat + 1,
        pendingFinish: { etape: 'contagion', jour },
      },
    },
  });

  if (steps.length) {
    jouerLaJournee(get, set, steps, { title: t('fleuve.titreDeLaJournee'), purpose: 'riverExposure' }, true);
  } else {
    continueRiverDayAfterExposure(get, set);
  }
}

/** `reparationTemporaireFluviale` du bateau de la route, tant qu'il flotte. MSRC 30 l.13 */
export function reparationTemporaireDuBateau(get: Get, apres: string): BuiltCascadeStep | undefined {
  const plan = get().travelPlan;
  if (!plan?.vehicle || aCoule(get())) return undefined;
  return reparationTemporaireFluviale(get, plan.vehicle, apres);
}

/** Le barrage `perilId` que le bateau a devant lui, au rang `rang` du choix : son Endurance et ses Blessures restantes. MSRC 31 l.11 */
interface BarrageEnTravers { perilId: string; endurance: number; blessures: number; rang: number }

/** Le timonier du jour : qui a tenu la Navigation. MSRC 31 l.19 */
const timonierDuJour = ({ party, travelPlan }: Pick<Jeu, 'party' | 'travelPlan'>): Combatant | undefined => {
  const id = travelPlan?.river?.day?.timonier;
  return id === undefined ? undefined : party.find((h) => h.id === id);
};

/** Le choix au barrage, forcer au bélier ou déblayer à la main, tenu par le timonier du jour, sinon par qui y mettrait sa
 *  Force, sinon par le premier vivant. MSRC 31 l.11 */
export function choixAuBarrage(get: Get, idPrefix: string, { rang, ...barrage }: BarrageEnTravers): BuiltCascadeStep | undefined {
  const { party, catalogue } = get();
  const peril = findRiverPeril(barrage.perilId, catalogue);
  if (!peril?.obstacle) return undefined;
  const { ramDamage } = peril.obstacle;
  const bonusDEndurance = bonus(barrage.endurance);
  const entame = ramDamage > bonusDEndurance; // EDO 80 l.17
  const decideur = timonierDuJour(get())?.id
    ?? testeurPrevu({ membres: party, sansSoutien: true }, { characteristic: 'force' }, catalogue)?.id
    ?? party.find((h) => !h.dead)?.id ?? '';
  return choiceStep({
    id: `${idPrefix}-choix-${rang}`, kind: 'fleuveChoixDObstacle', actorId: decideur, icon: 'interface/attention',
    label: stepDetail(stepPrecision(dataLabel(peril.label), t('step.obstacleStats', { endurance: barrage.endurance, blessures: barrage.blessures })), t('step.forcerOuDeblayer')),
    options: [
      { key: 'deblayer', label: t('opt.deblayer'), detail: t('fleuve.detailDuDeblayage') },
      { key: 'forcer', label: t('opt.forcerBelier'), detail: t('fleuve.detailDuBelier', { dmg: ramDamage }), ...(entame ? {} : { refus: { motif: 'belierSansEffet', degats: ramDamage, bonusDEndurance } }) },
    ],
    meta: { ...barrage, rang, idDuBarrage: idPrefix },
  });
}
