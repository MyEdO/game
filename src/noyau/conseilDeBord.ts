/** Le conseil de bord : la semaine du navire, la paie et la chanson. */
import { cielAlentour, cielSubiPar, type EtatDeLaMeteo, meteoDuLieu } from './meteoDuLieu';
import { entreeDeRefus, type EntreeDuJournal } from '../engine/journal';
import { type RaisonDuRefus } from '../engine/raisonsDuRefus';
import type { Combatant } from '../engine/types';
import { entreeDe, regle, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { type Id } from '../data/schemas/grammaire/ref';
import {
  weeklyCrewWageBrass,
  payChoiceCostBrass,
  payChoices,
  isPayChoice,
  isFreePayChoice,
  freePayChoiceId,
  recommendedPayChoiceId,
  facteursDeLEncadrement,
  facteursDuConstat,
  jaugeDuMoral,
  scoreDuMoral,
  maladieFaitRage,
  type ConstatDuBord,
  type CrewHireATerme,
} from '../engine/crewMorale';
import { fromBrass } from '../engine/money';
import { payerLesGages, porteursDeLaCotisation, refusDesPorteurs, refusDuMontant } from './bourseFlow';
import { navireVise } from './navireOps';
import { tonDuFait } from './recapLine';
import { cadenceAutoCombat } from '../engine/cadence';
import { REGISTRES_DU_BORD, type CampaignVessel, type Compagnie, type Jeu, type RegistreDuBord } from './etat';
import { nombreDHommes, POSTES_DU_LIEU } from '../engine/effectifs';
import type { NightEntry } from './restFlow';
import type { PendingBase } from './fluxDeJet/contrat';
import { voieEnVigueur, profilNavalDe } from '../engine/coque';
import { estLeNavireDeCampagne } from './monde/coqueDeCampagne';
import { exposedCrew, propulsionAvarieeDuNavire, remorqueDuBord, tireLaCoque, type PropulsionEnVigueur } from '../engine/shipCritical';
import { propulsionsDuNavire, type PropulsionDuNavire } from '../engine/shipBuild';
import { autonomieDeLaCale } from '../engine/airNavigation';
import { windAspect, windEffect, windForces, type WindAspect, type WindDirection, type WindEffectCell, VENT_DOMINANT } from '../engine/navigationAuVent';
import { brasDeLEquipage, knownShanties } from '../engine/combatFeatures/dispatch';
import { type SujetContextualise } from '../engine/skills';
import { MINUTES_PER_DAY } from '../engine/clock';
import {
  echeancesDeLaJauge,
  etatDeLaJauge,
  facteurDeLaJauge,
  noterLeFacteur,
  recalculer,
  reglerLesJauges,
  type RecalculDeJauge,
  jaugesDuPorteur,
} from '../engine/jauges';
import { desDuRecalcul, ouvrirLeRecalculDuNavire, type DeDuRecalcul } from './jaugesALaPorte';
import { faitsDuRecalcul } from '../engine/faitsDeJauge';
import { hullNavalTraits, navalPassiveOps, shipHasNavalTrait } from '../engine/navalTraits';
import { catalogueDu } from '../engine/catalogueDu';
import { t } from '../i18n';
import type { Get, Set as SetFn } from './flowTypes';
import { actorIn, equipageApte, inBattleId } from './monde/combatants';
import { compagnieParId } from './compagnies';
import { garanti } from '../lib/garanti';
import type { Dir8 } from '../geometry/dir8';
import { capEnCombat } from './planDeNavire';
import type { CatalogueDeLaPartie, JeuDuNoyau } from './machinerieDuNoyau';
import { type PorteurDeMaladies } from '../engine/disease';
import { ligneDeContraction } from './contraction';
import { WORLD_STEP_OWNER, type CascadeStep } from './pendings/cascade';
import type { BandPorteur } from './bandes';
import type { SujetDuJet } from '../data/schemas/grammaire/mecanique/valeursDOp';
import { entreeDeFait, faitDeGages } from '../engine/faits';

/** L'effet d'un vent de force `duJour` et d'allure `aspect` sur la coque `hull`, à son gréement et sous ses effets actifs (op `vent`) :
 *  les crans changent la force du jour, une force imposée la remplace, un vent favorable ne retranche rien.
 *  MDG 63 l.98-122 ; MDG 53 l.82 ; LDB 42 l.60. PUR. */
export function effetDuVentSur(hull: Combatant, duJour: Id<'forceDeVent'> | undefined, aspect: WindAspect, cat: Catalogue): WindEffectCell {
  const traits = hullNavalTraits(hull, cat);
  const rigging = shipHasNavalTrait(traits, 'greement-de-course') ? 'greement' : shipHasNavalTrait(traits, 'clinfoc') ? 'clinfoc' : 'none';
  const vents = ventsDesEffets(hull, cat);
  const forces = windForces(cat);
  const crans = vents.reduce((n, o) => n + (o.cran ?? 0), 0);
  const force = vents.reduce<Id<'forceDeVent'> | undefined>((id, o) => o.force?.id ?? id, undefined)
    ?? (duJour === undefined ? undefined : forces[Math.min(forces.length - 1, Math.max(0, forces.indexOf(duJour) + crans))]);
  const cell = force === undefined ? {} : windEffect(force, aspect, rigging, cat);
  return vents.some((o) => o.favorable) ? { pctSail: Math.max(0, cell.pctSail ?? 0), pctOther: Math.max(0, cell.pctOther ?? 0) } : cell;
}

const ventsDesEffets = (hull: Combatant, cat: Catalogue) => navalPassiveOps(hull, cat).flatMap((o) => (o.op === 'vent' ? [o] : []));

/** Le cap de la rencontre dans la rose des vents ; oblique, il n'y figure pas. MDG 63 l.98-106 */
const CAP_AU_VENT: Partial<Record<Dir8, WindDirection>> = { N: 'nord', S: 'sud', E: 'est', O: 'ouest' };

/** Le vent que subit la coque `ship` (`effetDuVentSur`) : celui du lieu (`meteoDuLieu`) autour d'elle (`cielAlentour`), à son cap de la rencontre ou du
 *  trajet, un cap oblique le prenant de côté (valeur maison), le vent dominant hors d'un jour de mer ; sans vent ni cap, celui que ses
 *  effets actifs lui donnent, `undefined` sans eux. MDG 63 l.92-122 ; HEPG 46 l.135. PUR. */
export function ventSurLaCoque(s: EtatDuVent, ship: Combatant): WindEffectCell | undefined {
  const { travelPlan, catalogue: cat } = s;
  const { windFrom = VENT_DOMINANT, heading } = travelPlan?.sea ?? {};
  const { vent } = meteoDuLieu(s);
  const cap = inBattleId(s.battle ?? null, ship.id) && capEnCombat(s, ship.id);
  const auVent = cap ? CAP_AU_VENT[cap] : heading;
  if (!vent || (!cap && !heading)) return ventsDesEffets(ship, cat).length ? effetDuVentSur(ship, undefined, 'arriere', cat) : undefined;
  return effetDuVentSur(ship, cielAlentour(s, ship, 'vent', vent), auVent ? windAspect(auVent, windFrom) : 'lateral', cat);
}

export type EtatDuVent = EtatDeLaMeteo & Pick<JeuDuNoyau, 'catalogue'> & Partial<Pick<JeuDuNoyau, 'battle' | 'facing'>>;

/** La propulsion en vigueur de la coque `ship` sur sa voie (`voieEnVigueur`), que le schéma de véhicule garantit à un
 *  navire. Le navire de campagne en mer garde celle du jour (`modeToday`), en vol celle qui marche (`AirVoyageState.propulsion`)
 *  tant que sa cale la nourrit ; encalminé (`ventSurLaCoque`) ou la soute vide, il passe à sa propulsion suivante, et encalminé sans
 *  autre qu'à voiles, à sa remorque (`remorqueDuBord`). MSRC 27 l.5-11 ; MDG 60 l.7-14,
 *  MDG 63 l.133-135, MDG 70 l.65-66, l.99-104 ; EER 014 l.43 */
export function propulsionEnJeu(get: () => Pick<JeuDuNoyau, 'vessel'> & EtatDuVent, ship: Combatant): PropulsionEnVigueur {
  const { travelPlan, vessel, catalogue: cat } = get();
  const enTrajet = travelPlan && (travelPlan.vehicle === ship || estLeNavireDeCampagne(ship, vessel)) ? travelPlan : undefined;
  const { sea, air } = enTrajet ?? {};
  const aSec = ({ carburant }: PropulsionDuNavire) => !!air && !!carburant?.cargo && autonomieDeLaCale(carburant, air.minutesDeMarche, vessel?.cargo) < 1;
  const enMarche = propulsionsDuNavire(ship.creatureId, ship.upgrades, voieEnVigueur(ship, travelPlan, cat), cat).find((p) => p.propulsion.id === air?.propulsion);
  const vent = ventSurLaCoque(get(), ship);
  const enVigueur = garanti(
    propulsionAvarieeDuNavire(ship.creatureId, ship.upgrades, voieEnVigueur(ship, travelPlan, cat), ship, sea?.modeToday ?? (enMarche && !aSec(enMarche) ? enMarche.propulsion.id : undefined), cat,
      (p) => (!!vent?.encalmine && p.propulsion.vent === 'voiles') || aSec(p)),
    ship.creatureId, 'propulsion du navire',
  );
  const remorque = remorqueDuBord(ship, enVigueur, vent, cat);
  return remorque ? { ...enVigueur, competence: remorque.competence, remorque } : enVigueur;
}

/** Les hommes en nombre de la compagnie du groupe (`Compagnie.effectif`), qui embarquent avec lui. MyEdO/game#7672 */
export const troupeDuGroupe = (s: Pick<Jeu, 'compagnies' | 'compagnieDuGroupe'>): Compagnie['effectif'] => compagnieParId(s, s.compagnieDuGroupe)?.effectif;

/** Les gens à bord du navire de campagne : les héros vivants, les inscrits aux registres du bord (`nombreDInscrits`), et la
 *  troupe du groupe (`troupeDuGroupe`), qui y prend place, mange et prête ses bras sans être inscrite. L'équipage et la troupe
 *  mangent la cale le jour (`consumeCrewProvisions`), les héros à leur entretien (`runDailyUpkeep`). PUR.
 *  MDG 54 l.21 ; MDG 72 l.7, MDG 76 l.5, MDG 77 l.5, l.11-20 */
export function shipboardSouls(s: Pick<JeuDuNoyau, 'party' | 'vessel' | 'compagnies' | 'compagnieDuGroupe'>): { heroes: number; crew: number; troupe: number; total: number } {
  const heroes = s.party.filter((h) => !h.dead).length;
  const crew = s.vessel ? nombreDInscrits(s.vessel) : 0;
  const troupe = s.vessel ? nombreDHommes(troupeDuGroupe(s)) : 0;
  return { heroes, crew, troupe, total: heroes + crew + troupe };
}

/** Un porteur de maladies à bord (`porteursABord`). */
export interface PorteurABord {
  /** L'id de sa rangée de bande (`BandPorteur`) : le héros, ou `WORLD_STEP_OWNER` pour l'équipage collectif. */
  id: string;
  /** Ce que le moteur maladie lit et mute ; une COPIE pour l'équipage collectif, à écrire par `ecrire`. */
  porteur: PorteurDeMaladies;
  /** Sa rangée de Test de Résistance. */
  rangee: BandPorteur;
  /** Sa rangée de Test de Contraction contre `diseaseId` (au `sujet` tiré, sinon celui qu'elle déclare), taguée de la menace `maladie` : celle du PJ porte en lignes
   *  nommées sur la cible les bonus d'effet scopés à cette maladie (`diseaseTestModLines`). LDB 10 l.1012-1016 ; LDB 20 l.25 */
  contraction: (diseaseId: string, sujet?: SujetContextualise) => BandPorteur;
  /** Écrit l'état muté de `porteur` dans le jeu. */
  ecrire: () => void;
}

const RESISTANCE: SujetDuJet = { skill: { id: 'resistance' }, characteristic: 'endurance' };
/** La rangée `r` en Test de Contraction, qui résiste à la menace maladie. LDB 10 l.1012-1016 */
const enContraction = (r: BandPorteur): BandPorteur => ({ ...r, menace: 'maladie' });

/** Le navire `vessel` qui porte `equipage` comme équipage collectif ; sans maladie ni régime, le champ tombe. */
export function avecLEquipage(vessel: CampaignVessel, equipage: CampaignVessel['porteurDeLEquipage']): CampaignVessel {
  const { porteurDeLEquipage: _ancien, ...reste } = vessel;
  const diseases = equipage?.diseases?.length ? equipage.diseases : undefined;
  const maladiesSurvecues = equipage?.maladiesSurvecues?.length ? equipage.maladiesSurvecues : undefined;
  const regimeDeBord = equipage?.regimeDeBord;
  if (!diseases && !maladiesSurvecues && !regimeDeBord) return reste;
  return {
    ...reste,
    porteurDeLEquipage: {
      ...(diseases ? { diseases } : {}),
      ...(maladiesSurvecues ? { maladiesSurvecues } : {}),
      ...(regimeDeBord ? { regimeDeBord } : {}),
    },
  };
}

/** Le porteur vivant `h` à sa propre fiche (héros, bête), sous le temps qu'il subit dans `s` (`cielSubiPar`) : sa rangée de Résistance, sa Contraction, l'écriture de son état. */
export const porteurAFiche = (h: Combatant, ecrire: () => void, s: Jeu & CatalogueDeLaPartie): PorteurABord => ({
  id: h.id,
  porteur: h,
  rangee: { actor: h, ligne: { test: RESISTANCE } },
  contraction: (diseaseId, sujet) => enContraction({ actor: h, ligne: ligneDeContraction(h, diseaseId, cielSubiPar(s, h.id), s.catalogue, sujet) }),
  ecrire,
});

/**
 * Les PORTEURS DE MALADIES à bord du navire de campagne : les PJ vivants, chacun sur sa copie en jeu (`actorIn`), puis l'équipage PNJ collectif
 * (`CampaignVessel.porteurDeLEquipage`), troupe du groupe comprise, tant que son effectif présent (`shipboardSouls`) n'est pas nul. Chacun dit sa
 * rangée de Test et écrit son état : le collectif teste à la valeur maison `mer-resistance-de-l-equipage`, en rangée de
 * monde. MDG 74 l.42, MDG 75 l.7-8, l.29 ; #4243
 */
export function porteursABord(get: Get, set: SetFn): PorteurABord[] {
  const s = get();
  const ecrire = (equipage?: PorteurDeMaladies) => () => set((e) => ({
    party: [...e.party],
    ...(equipage && e.vessel ? { vessel: avecLEquipage(e.vessel, equipage) } : {}),
  }));
  const pjs = s.party.map((h) => actorIn(s, h.id) ?? h).filter((h) => !h.dead).map((h) => porteurAFiche(h, ecrire(), s));
  const { crew, troupe } = shipboardSouls(s);
  if (!s.vessel || !(crew + troupe)) return pjs;
  const equipage: PorteurDeMaladies = { id: WORLD_STEP_OWNER, label: t('crew.lEquipage'), camp: 'groupe', ...structuredClone(s.vessel.porteurDeLEquipage ?? {}) };
  const rangee: BandPorteur = { monde: t('crew.lEquipage'), ligne: { test: RESISTANCE, valeur: regle('mer-resistance-de-l-equipage', s.catalogue) } };
  return [...pjs, {
    id: WORLD_STEP_OWNER,
    porteur: equipage,
    rangee,
    contraction: () => enContraction(rangee),
    ecrire: ecrire(equipage),
  }];
}

/** Le minimum requis (É) de la propulsion du jour du navire `ship` et ses présents : le navire de campagne compte ses
 *  héros aptes, lus dans leur état en jeu (`actorIn`), ses inscrits et la troupe du groupe, moins ceux à 0 Blessure en bataille et,
 *  valeur maison, tout blessé en route, au repos jusqu'à sa guérison, une autre coque sa Caractéristique Équipage
 *  moins ses `crewIds` hors d'état (`exposedCrew`, #2853 lecture 4). MDG 54 l.43 ; MDG 61 l.41 ; MDG 72 l.34, l.50 */
export function effectifDuNavire(get: Get, ship: Combatant, combatants: Combatant[]): { minimum: number; presents: number } {
  const etat = get();
  const { vessel, party, catalogue } = etat;
  const campagne = vessel && estLeNavireDeCampagne(ship, vessel) ? vessel : undefined;
  const minimum = propulsionEnJeu(get, ship).crew;
  const voie = voieEnVigueur(ship, etat.travelPlan, catalogue);
  if (campagne) return { minimum, presents: brasDeLEquipage(equipageApte(party.map((h) => actorIn(etat, h.id) ?? h)), voie, catalogue) + shipboardSouls(etat).crew + shipboardSouls(etat).troupe - blessuresDuBord(etat).filter((reste) => !etat.battle || reste === 0).length };
  const nominal = profilNavalDe(ship, catalogue)?.crew ?? 0;
  const named = (ship.crewIds ?? []).map((id) => combatants.find((c) => c.id === id)).filter((c): c is Combatant => !!c && !tireLaCoque(c, catalogue));
  const valides = exposedCrew(named);
  return { minimum, presents: Math.max(0, nominal - (named.length - valides.length)) + brasDeLEquipage(valides, voie, catalogue) - valides.length };
}

/** CONSEIL DE BORD hebdomadaire (#229) : phase `choix` de la paie (aucune mutation), puis `bilan` du recalcul de Moral, que
 *  la fenêtre montre une fois tombés les dés de ses facteurs (`jaugesALaPorte.ts`). Ancré au navire de campagne unique. */
export interface PendingCouncil extends PendingBase {
  /** Jour de campagne au franchissement de semaine (source de la semaine recalculée). */
  today: number;
  /** Barème hebdomadaire (solde régulière due, sous de cuivre) — base des montants offerts. */
  wageBrass: number;
  phase: 'choix' | 'bilan';
  /** bilan : id du facteur de paie retenu. */
  decision?: string;
  /** bilan : semaines réglées par la décision (`semainesDuConseil` à l'arrêt de la paie). */
  semaines?: number;
  /** bilan : procès-verbal des jets de Moral (un par facteur). */
  results?: NightEntry[];
  /** bilan : le Moral avant le recalcul. */
  before?: number;
}

/** Résultat PUR d'une semaine d'entretien du navire (paie + recalcul du Moral). */
export interface VesselWeekOutcome {
  /** Navire mis à jour (recalcul du Moral ouvert, `wagesOwed` cumulé). */
  vessel: CampaignVessel;
  /** La PAIE de la semaine : le montant versé (0 au choix gratuit), ou le refus des bourses ; `null` sans équipage
   *  salarié. */
  paie: { valeur: number } | { refus: RaisonDuRefus } | null;
  /** Solde EFFECTIVEMENT versée cette semaine (sous de cuivre). */
  costBrass: number;
  /** Le recalcul du Moral : les facteurs déjà comptés, et ceux dont le dé se tire à la porte. */
  recalcul: RecalculDeJauge;
}

/**
 * Cœur PUR de l'entretien HEBDOMADAIRE du navire de campagne (MDG 71-77), à l'échéance `quand` : PAIE de l'équipage salarié selon
 * la DÉCISION `decision` (id d'un facteur de `paies`, ou null = pas d'équipage salarié) PUIS recalcul du Moral, ouvert.
 * Ne lit ni ne mute le store — prend le navire + les porteurs dont les bourses paient (leur verdict :
 * `refusDesPorteurs`), renvoie le navire + le coût à débiter (`costBrass`) + la paie + le recalcul ouvert ; le DÉBIT
 * de groupe (gages, sans bénéficiaire unique) est appliqué par l'appelant via `payerLesGages`. La solde =
 * `payChoiceCostBrass(barème, decision)` ; un choix GRATUIT, ou un groupe insolvable qui s'y replie, cumule la solde due dans
 * `wagesOwed`. Le facteur de paie et ceux de la `situation` de la semaine (`facteursDeSituation`, calculés par l'appelant)
 * jouent avec les facteurs notés. MDG 74 l.13, l.42, MDG 75 l.7 ; #216/#229/#4058.
 */
export function resolveVesselWeek(vessel: CampaignVessel, porteurs: readonly Combatant[], decision: string | null, quand: number, situation: readonly string[], cat: Catalogue = catalogueDuProcessus()): VesselWeekOutcome {
  const wageBrass = weeklyCrewWageBrass(vessel.crew, cat);
  let paidFactor: string | null = null;
  let paie: VesselWeekOutcome['paie'] = null;
  let costBrass = 0;
  let wagesOwed = vessel.wagesOwed ?? 0;
  if (wageBrass > 0 && decision && isPayChoice(decision, cat)) {
    if (isFreePayChoice(decision, cat)) {
      paidFactor = decision;
      wagesOwed += wageBrass;
      paie = { valeur: 0 };
    } else {
      costBrass = payChoiceCostBrass(wageBrass, decision, cat);
      const refus = refusDesPorteurs(porteurs, fromBrass(costBrass));
      if (!refus) {
        paidFactor = decision;
        paie = { valeur: costBrass };
      } else {
        // Bourse insuffisante → repli sur le choix GRATUIT du registre + dette (défaut de la cadence
        // auto ; en Conseil de bord manuel l'option non payable est désactivée, ce repli ne s'y produit pas).
        paidFactor = freePayChoiceId(cat);
        costBrass = 0;
        wagesOwed += wageBrass;
        paie = { refus };
      }
    }
  }
  const jauge = jaugeDuMoral(cat);
  const avant = etatDeLaJauge(vessel.jauges, jauge);
  const recalcul = recalculer(avant, jauge, [...(paidFactor ? [paidFactor] : []), ...situation], quand);
  const newVessel: CampaignVessel = {
    ...vessel,
    jauges: { ...vessel.jauges, [jauge.id]: recalcul.etat },
    ...(wagesOwed ? { wagesOwed } : {}),
  };
  return { vessel: newVessel, paie, costBrass, recalcul: { ...recalcul, jauge, avant: avant.score } };
}

/** Décision de paie PAR DÉFAUT de la cadence auto (#216) : paie RÉGULIÈRE dès qu'il y a un équipage
 *  salarié — `resolveVesselWeek` bascule seul sur le repli « bourse insuffisante » (dette) si besoin ;
 *  null sans équipage salarié. PUR. */
function defaultPayDecision(wageBrass: number, cat: Catalogue): string | null {
  return wageBrass > 0 ? recommendedPayChoiceId(cat) : null;
}

/** Les échéances du Moral que `vessel` a franchies à l'entretien du jour `today`. MDG 74 l.13 */
const semainesDues = (vessel: CampaignVessel, today: number, cat: Catalogue): number[] => {
  const jauge = jaugeDuMoral(cat);
  return echeancesDeLaJauge(etatDeLaJauge(vessel.jauges, jauge), jauge, today * MINUTES_PER_DAY, cat);
};

/**
 * Entretien HEBDOMADAIRE du navire de campagne (MDG 71-77) — appelé par `upkeep.ts` (site UNIQUE) à chaque entretien,
 * règle les semaines franchies depuis le dernier recalcul (`semainesDues`), et les autres jauges du navire à leurs propres
 * échéances (`reglerLesAutresJauges`). CADENCE-AWARE (#229) : quand un humain est à la barre
 * (cadence Manuelle ou Rapide, MyEdO/game#7854) et qu'un vrai choix de paie existe (équipage salarié), la décision REMONTE en CONSEIL DE
 * BORD (modale `pendingCouncil`) — aucune mutation ici, le recalcul se joue à la validation du joueur. Il n'y
 * a pas de combattant « navire » à piloter → le prédicat de contrôle canonique se réduit à la cadence
 * (`cadenceAutoCombat`). En combat, jamais
 * de conseil (repli auto silencieux). Cadence auto / pas d'équipage salarié → recalcul immédiat, régulière par
 * défaut (#216). Chaque semaine franchie se règle (`reglerLesSemaines`) ; un Conseil en cours vaut pour les semaines
 * qui passent pendant qu'il siège (bloc étendu en phase `choix`, reprises au prochain entretien en phase `bilan`).
 * Renvoie le journal (vide si aucune semaine franchie / conseil convoqué / pas de navire) ; les dés des facteurs vont à
 * `defer`.
 */
export function tickCampaignVesselWeek(get: Get, set: SetFn, today: number, defer: (de: DeDuRecalcul) => void): EntreeDuJournal[] {
  const lignes = reglerLesAutresJauges(get, set, today, defer);
  const { vessel, catalogue } = get();
  if (!vessel || !semainesDues(vessel, today, catalogue).length) return lignes;
  const conseil = get().pendingCouncil;
  if (conseil) {
    if (conseil.phase === 'choix') set({ pendingCouncil: { ...conseil, today } });
    return lignes;
  }
  const wageBrass = weeklyCrewWageBrass(vessel.crew, catalogue);
  if (!cadenceAutoCombat() && wageBrass > 0 && !get().battle) {
    set({ pendingCouncil: { today, wageBrass, phase: 'choix' } });
    return lignes;
  }
  return [...lignes, ...reglerLesSemaines(get, set, defaultPayDecision(wageBrass, catalogue), today, defer)];
}

/** Ouvre à leurs échéances le recalcul des jauges du navire de campagne autres que le Moral, leurs dés à `defer` ; rend leurs
 *  faits. */
function reglerLesAutresJauges(get: Get, set: SetFn, today: number, defer: (de: DeDuRecalcul) => void): EntreeDuJournal[] {
  const { vessel, catalogue } = get();
  if (!vessel) return [];
  const { portees, recalculs } = reglerLesJauges(
    jaugesDuPorteur('navire', catalogue).filter((j) => j.id !== jaugeDuMoral(catalogue).id), vessel.jauges, today * MINUTES_PER_DAY, catalogue,
  );
  if (!recalculs.length) return [];
  const coque = garanti(navireVise(get())?.coque, vessel.vehicleId, 'coque du navire de campagne');
  set({ vessel: { ...vessel, jauges: portees } });
  recalculs.flatMap(desDuRecalcul).forEach(defer);
  return recalculs.flatMap((r) => faitsDuRecalcul(coque, r));
}

/** Semaines que le Conseil de bord en phase `choix` règle d'une décision : celles que dit `semainesDues` à son jour. */
export function semainesDuConseil(s: Jeu & Partial<CatalogueDeLaPartie>): number {
  const p = s.pendingCouncil;
  return p && s.vessel ? semainesDues(s.vessel, p.today, catalogueDu(s)).length : 0;
}

/** Les facteurs de Moral que suscite la situation du navire de campagne de coque `coque` : une maladie qui y fait rage
 *  (`maladieFaitRage`), des présents sous son minimum requis (`effectifDuNavire`), le nombre de ses officiers parmi ses inscrits
 *  (`facteursDeLEncadrement`). MDG 72 l.50, MDG 74 l.13, l.24, l.30, l.39, l.42, l.48 */
function facteursDeSituation(get: Get, set: SetFn, coque: Combatant): string[] {
  const { party, vessel, catalogue } = get();
  const { minimum, presents } = effectifDuNavire(get, coque, []);
  const malade = maladieFaitRage(party, porteursABord(get, set).find((p) => p.id === WORLD_STEP_OWNER)?.porteur, catalogue);
  return [
    ...(malade ? facteursDuConstat((fait) => fait === 'maladie', catalogue) : []),
    ...(presents < minimum ? facteursDuConstat((fait) => fait === 'manqueDeBras', catalogue) : []),
    ...facteursDeLEncadrement(inscritsDuBord({ vessel }), party, catalogue),
  ];
}

/** Le constat du bord que fait la relâche à terre, accordée ou refusée. MDG 74 l.29, l.37 */
export const constatDeLaRelache = (accordee: boolean): ConstatDuBord => (accordee ? 'relacheAccordee' : 'relacheRefusee');

/** `vessel`, les facteurs que suscite `constat` notés à son prochain recalcul du Moral. MDG 74 l.13 */
export function noterLeConstat(vessel: CampaignVessel, constat: ConstatDuBord, cat: Catalogue): CampaignVessel {
  const jauge = jaugeDuMoral(cat);
  const moral = facteursDuConstat((fait) => fait === constat, cat).reduce((e, id) => noterLeFacteur(e, jauge, facteurDeLaJauge(jauge, id)), etatDeLaJauge(vessel.jauges, jauge));
  return { ...vessel, jauges: { ...vessel.jauges, [jauge.id]: moral } };
}

/** Règle chaque semaine due au jour `today` (`semainesDues` ; MDG 74 l.13, MDG 77 l.11-20) : une solde et un
 *  recalcul du Moral par semaine, sous la même `decision`, ses dés à `defer`. Débite le groupe semaine après semaine (la solvabilité de
 *  chaque semaine lit la bourse restante). Renvoie les lignes du bloc. */
function reglerLesSemaines(get: Get, set: SetFn, decision: string | null, today: number, defer: (de: DeDuRecalcul) => void): EntreeDuJournal[] {
  const { vessel: navire, catalogue } = get();
  let vessel = garanti(navire, today, 'navire de campagne');
  const coque = garanti(navireVise(get())?.coque, vessel.vehicleId, 'coque du navire de campagne');
  const situation = facteursDeSituation(get, set, coque);
  const lignes: EntreeDuJournal[] = [];
  for (const quand of semainesDues(vessel, today, catalogue)) {
    const out = resolveVesselWeek(vessel, porteursDeLaCotisation(get()), decision, quand, situation, catalogue);
    if (out.costBrass > 0) payerLesGages(get, set, fromBrass(out.costBrass), { libelle: t('bourse.source.equipage') });
    vessel = out.vessel;
    set({ vessel });
    const { paie } = out;
    if (paie) lignes.push(...('refus' in paie ? [entreeDeRefus(paie.refus)] : []), entreeDeFait(coque, faitDeGages(coque, 'refus' in paie ? 0 : paie.valeur)));
    lignes.push(...faitsDuRecalcul(coque, out.recalcul));
    desDuRecalcul(out.recalcul).forEach(defer);
  }
  return lignes;
}

/** Une entrée de procès-verbal (`NightEntry`) par fait `jauge` d'un facteur de Moral de `entrees` — non-d100 (dés signés
 *  `+2d10`), donc ligne de PV LECTURE SEULE (le recalcul de Moral n'est pas un Test influençable par la Chance). #229 */
function factorLedger(entrees: readonly EntreeDuJournal[], rang = 0): NightEntry[] {
  return entrees.flatMap((e) => (e.sorte === 'fait' && e.fait.genre === 'jauge' && e.fait.facteur ? [{ e, fait: e.fait, facteur: e.fait.facteur }] : []))
    .map(({ e, fait, facteur }, i) => ({ id: `council-factor-${rang + i}`, icon: 'scenario/naval', label: facteur.nom, issue: [e], tone: tonDuFait(fait) }));
}

/**
 * CONSEIL DE BORD — le joueur ARRÊTE la paie du bloc de semaines franchies (#229, #1652). Phase `choix` (aucune
 * mutation encore) → `fenetreChoisir('conseil', 'paie', decision)` règle chaque semaine du bloc sous cette décision
 * (`reglerLesSemaines`, partagé avec la cadence auto : une solde et un recalcul par semaine, une ligne de solde par
 * semaine au journal), bascule en phase `bilan` et ouvre les dés du recalcul, que `noterAuConseil` porte au procès-verbal. Le verbe n'admet qu'un choix que `refusDeChoixDePaie` ouvre (`OUVERTS_DU_CHOIX`) ; le choix
 * GRATUIT reste toujours offert.
 */
export function arreterLaPaie(get: Get, set: SetFn, decision: string): void {
  const s = get();
  const p = garanti(s.pendingCouncil, decision, 'Conseil de bord');
  if (!s.vessel) return;
  const semaines = semainesDuConseil(s);
  const before = scoreDuMoral(s.vessel.jauges, catalogueDu(s));
  const des: DeDuRecalcul[] = [];
  const lignes = reglerLesSemaines(get, set, decision, p.today, (de) => des.push(de));
  set({ pendingCouncil: { ...p, phase: 'bilan', decision, semaines, before, results: factorLedger(lignes) } });
  get().ecrireAuJournal(lignes);
  ouvrirLeRecalculDuNavire(get, set, des);
}

/** Porte au procès-verbal du Conseil en phase `bilan` les facteurs de jauge que disent `entrees`. #229 */
export function noterAuConseil(get: Get, set: SetFn, entrees: readonly EntreeDuJournal[]): void {
  const { pendingCouncil: p } = get();
  if (p?.phase !== 'bilan') return;
  const results = p.results ?? [];
  set({ pendingCouncil: { ...p, results: [...results, ...factorLedger(entrees, results.length)] } });
}

/** Les choix de paie que `fenetreChoisir('conseil', 'paie', …)` accepte : ceux du registre (`payChoices`) dont la bourse du groupe couvre la
 *  solde de tout le bloc (`semainesDuConseil`), le choix gratuit compris. Vide hors phase `choix` du Conseil. #229 */
export function choixDePaieOuverts(s: Jeu & Partial<CatalogueDeLaPartie>): string[] {
  const p = s.pendingCouncil;
  if (!p || p.phase !== 'choix' || !s.vessel) return [];
  const semaines = semainesDuConseil(s);
  const cat = catalogueDu(s);
  return payChoices(cat).map((c) => c.factorId).filter((id) => isFreePayChoice(id, cat) || !refusDuMontant(s, fromBrass(semaines * payChoiceCostBrass(p.wageBrass, id, cat))));
}

/** Refus d'un choix de paie du Conseil : la bourse ne couvre pas ce choix ; `null` sinon. Lu par le choix de la paie
 *  (`OUVERTS_DU_CHOIX`), que `refusDuChoix` refuse d'abord à un invité. #229 */
export function refusDeChoixDePaie(s: Jeu & Partial<CatalogueDeLaPartie>, decision: string): RaisonDuRefus | null {
  return choixDePaieOuverts(s).includes(decision) ? null : { motif: 'paieHorsBourse' };
}

/** Le genre de l'étape-jet d'une chanson de marin. MDG 39 l.36 */
export const CHANSON_KIND = 'chansonDeMarin';

/** L'étape de chanson courante, son dé à jeter. */
export function etapeDeLaChanson(s: Pick<Jeu, 'pendingCascade'>): CascadeStep | undefined {
  const etape = s.pendingCascade?.participants[s.pendingCascade.cursor];
  return etape?.kind === CHANSON_KIND && !etape.result ? etape : undefined;
}

/** Les chansons que `chanteur` connaît (`knownShanties`) et que le catalogue porte. MDG 39 l.32 */
export const chansonsConnues = (chanteur: Combatant, cat: Catalogue): string[] => knownShanties(chanteur, cat).filter((id) => entreeDe('seaShanties', id, cat));

/** Les chansons que le réglage `cascade.chanson` accepte : celles que connaît le chanteur de l'étape courante
 *  (`etapeDeLaChanson`). MDG 39 l.32-40 */
export function chansonsDuChanteur(s: Jeu & Partial<CatalogueDeLaPartie>): string[] {
  const chanteur = inBattleId(s.battle, etapeDeLaChanson(s)?.actorId ?? '');
  return chanteur ? chansonsConnues(chanteur, catalogueDu(s)) : [];
}

/** Les postes du bord dans leur ordre : les registres de l'équipage par rôle (`REGISTRES_DU_BORD`), chaque inscrit à son
 *  rôle. MDG 77 l.11-20 */
export const inscritsDuBord = (s: { vessel: Pick<CampaignVessel, RegistreDuBord> | null }) => REGISTRES_DU_BORD.flatMap((registre) => (s.vessel?.[registre] ?? []).map((h: CrewHireATerme) => ({ ...h, registre })));

/** Le nombre d'inscrits aux registres du bord. MDG 77 l.11-20 */
export const nombreDInscrits = (vessel: Pick<CampaignVessel, RegistreDuBord>): number => inscritsDuBord({ vessel }).reduce((n, h) => n + h.count, 0);

/** Ce qu'il reste de Blessures à chaque blessé des inscrits et de la troupe du groupe. */
const blessuresDuBord = (s: Pick<Jeu, 'vessel' | 'compagnies' | 'compagnieDuGroupe'>): number[] => {
  const troupe = troupeDuGroupe(s);
  return [...inscritsDuBord(s), ...POSTES_DU_LIEU.flatMap((p) => troupe?.[p] ?? [])].flatMap((l) => l.blessures ?? []);
};
