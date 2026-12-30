/**
 * Ops du MONDE (`estOpDuMonde`, `engine/famillesDOps.ts`) : des ops que le noyau retire de la liste qui les porte, joue une
 * fois sur l'état du monde, ou sur les héros que la liste vise (`ContexteDuMonde.heros`), puis rend le reste à `applyOps`
 * (qui les laisse inertes). Composé par la feuille de scène `ops` (`noyau/effets/`) et par la rangée d'une table
 * d'effets (`jouerLaRangee`, `noyau/rangeesDeTable.ts`) : le schéma n'ouvre aux ops du monde que les conteneurs que ces deux chemins
 * jouent (régime `opsDuMonde`, `data/schemas/grammaire/mecanique/`). Celles de la tenue, du déplacement et du trajet
 * terrestre en cours (`GESTES_DU_TRAJET`) se jouent sans référent.
 * MDG 15 l.244-246, l.251, l.254, l.257, l.261 ; LDB 22 ; LDB 75 l.11
 */
import { renseignerSurLaCible } from './cibleDesignee';
import { preterUnTalent } from './pretDeTalent';
import type { IdDeCompagnie } from './designations';
import type { Get, Set } from './flowTypes';
import type { IssueDeTest } from '../engine/issueDeTest';
import type { Combatant } from '../engine/types';
import type { FormuleLiee } from '../engine/ops/formules';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { relanceDeTable } from '../engine/activeFlags';
import { DECISION_DE_RELANCE, poserLesDes, cleDeDe, demandesDeDesDuMonde, type DemandeDe } from '../engine/faitsDOp';
import {
  estOpDeLaBete,
  estOpDeLEntreprise,
  estOpDeLaBourseDuGroupe,
  estOpDePx,
  estOpDIntermede,
  estOpDeTirageDeDivinite,
  estOpDeLaTenue,
  estOpDeDeplacement,
  estOpDuMarche,
  estOpDuMonde,
  estOpDuPaiementEnObjets,
  estOpDuFretDuLieu,
  estOpDesLotsIllicites,
  estOpDuRavitaillementDuLieu,
  estOpDuTrajet,
  estOpDesLieux,
  estOpDeTirageCommun,
  estOpDeLaJustice,
  estOpDePiste,
  estOpDeLAlliePerdu,
  estOpDeLevee,
  estOpDeRangeeDeTable,
  type NomDOpDuTrajet,
  type OpDeLEntreprise,
  type OpDesLieux,
  estOpDeLExpert,
  estOpDeRenseignement,
  estOpDePretDeTalent,
  estOpDesContacts,
  estOpDesAmbitions,
} from '../engine/famillesDOps';
import { entreeDeFait, faitDArgent, nomDeSource, sourceDuLot } from '../engine/faits';
import {
  entreeDeDonnee,
  entreeDeRefus,
  entreeDeSansObjet,
  type EntreeDuJournal,
  type RaisonDuRefus,
  entreeDeJalon,
} from '../engine/journal';
import { betesDuHeros, betesEnSelle } from '../engine/mountTravel';
import { profilDeLaBete } from '../engine/possession';
import type { CodexTarget } from '../engine/ruleRefs';
import { weatherRef } from '../engine/travelStages';
import { catalogueDu } from '../engine/catalogueDu';
import { effectiveSize, SIZE_ORDER, tailleCourante } from '../engine/size';
import { lieuFragile, risquerLeLieu } from './integrite';
import { marqueDeLaSorte } from '../engine/croissances';
import { possessionLabel, type Possession } from '../engine/possession';
import { dataLabel } from '../data/schemas/dataLabel';
import type { PlayerText } from '../i18n/playerText';
import { detruireLaPossession } from './possessionsFlow';
import { fromBrass } from '../engine/money';
import { bienDuHeros, conditionCtxDe, creditBourse, faitsDuMouvement, mouvementDeLaBourseDuGroupe, payerEnObjets, type Cotisation } from './bourseFlow';
import { statuerSurLesLotsIllicites } from './carriers';
import { tirerLesConsciences } from './personnel';
import { rivaliser } from './rivaux';
import { jouerLOpDesContacts } from './contacts';
import { jouerLOpDeLaJustice, lieuDuHeros, patrouilleAuLieu } from './justiceFlow';
import { placeById, tailleDuLieu, type MapPlace } from './worldMap';
import { expertNomme, metierDeLaPersonne } from './creation/engagement';
import {
  ecrireActeur,
  betesHorsRencontre,
  possessionEnJeu,
} from './monde/combatants';
import type { IdsParEspace } from '../data/schemas/_ids.generated';
import { alterLeMarche } from './portFlow';
import { demarquer, ecrireLEtablissement, marquer, refusDeMarquer } from './marques';
import { acquitterLeQuota, adherer } from './adhesions';
import { presenceDuGuet } from '../engine/effectifs';
import { etablissementDe, memeVille } from '../engine/factions';
import { jouerLOpDIntermede, refusDeLOpDIntermede } from './opsDIntermede';
import { jouerLOpDeLaBete } from './incidentsDeBetes';
import { applyEffects, runFlow, jouerLeFlowDeLaCompagnie, jouerLOpDesAmbitions } from './effets/effets';
import { cloturer } from './effets/suites';
import {
  jouerFlowEntier,
  MAIN_RENDUE,
} from './effets/marche';
import {
  ouvrirLeDeDuMonde,
  jouerDesOps,
  applyLeafOps,
  opsDeLEtape,
} from './effets/ops';
import { refusDeLOpDesAmbitions } from './effets/objectifs';
import { jetDuPorteurSeul, ouvrirLeTestEtenduDuGroupe } from './effets/testEtendu';
import { priestCult } from '../engine/magic';
import { nomDe, nomOuAbsence } from '../engine/nom';
import {
  slBonus,
  valeurSansTirage,
  type Referent,
  valeurLiee, resolveFormula,
} from '../engine/formule';
import { startGroundPursuit } from './pursuitFlow';
import type { Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { jouerLOpDeLaTenue, refusDeLOpDeLaTenue } from './tenueFlow';
import {
  apporterDuFret,
  defricher,
  echangerDuRavitaillement,
  jungleQuiAvance,
  poserAuLieu,
  refusDeLEtatDuLieu,
} from './etatsDesLieux';
import { choixDesDestructions, dechoir, detruireDesStructures, detruireLesEtablissements, ravitaillementEnPlus } from './developpement';
import { effetDurableSchema } from '../data/schemas/grammaire/valeurs/enums';
import {
  avecLEntreprise, competencesDeLAtelier, coutDeReference, dernierCout, ecrireLesEntreprises, entrepriseAuModDeGain, entrepriseAvecReleve, entrepriseAvecSuite, entrepriseCedee,
  entrepriseDe, entrepriseDesendettee, entrepriseDuHeros, entrepriseInnovante, entrepriseMajoree, entrepriseMultipliee, entrepriseSansSuites,
  entrepriseSuspendue, sorteDeLEntreprise, sourcesDeLEntreprise, sourcesDuNiveauSuivant, type BorneDeLaPeriode, type Entreprise,
} from './entreprises';
import { rabaisserLaFaveur } from './favorFlow';
import { refDeLieuDe, type RefDeLieu } from '../data/schemas/grammaire/lieu';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { avancerLaPiste } from './chasse';
import { jouerLaRangee } from './rangeesDeTable';
import { amenager } from './amenagements';
import { jouerSurUnBien, livrerLeBien, modelesAAcquerir, nomDuModele } from './biensDEntreprise';
import { choiceStep, sourceAuxFaces } from './rollSeam';
import { accueilDuMonde, ouvrirAuSlotLibre, pushStep, tableStepDef, type CascadeApplier } from './cascade';
import type { CascadeStep } from './pendings/cascade';
import type { ObjetEnJeu, PorteurDuFlow } from './pendings/dialogue';
import { tableDuHeros } from './verdictsDInterlude/tirage';
import { voiesDeGain } from './verdictsDInterlude/voiesDuTest';
import { parseRefKey, refKey } from '../engine/careerSlots';
import { statusMeets } from '../engine/social';
import { sinistrerLesCoques } from './possessionsFlow';
import { findTableEntry } from '../engine/tables';
import { effectTableDie, findEffectTableById } from '../data/schemas/catalogue/effectTables';
import {
  crediterLesPx,
  entrerEnCarriere,
  ouvrirLePassage,
  perdreUnAllie,
} from './partyFlow';
import { effectifDesVoyageurs, leveeAuPlafond, membreParId, referentAuGroupe } from './compagnies';
import { jouerLeDeplacement, refusDuDeplacement } from './lieuFlow';
import { t } from '../i18n';
import { gaterLesVivres, ouvrirLActiviteSupplementaire, ouvrirLeTestDExposition } from './travelPostes';
import { rangeeDeRencontreDuJour } from './rencontresDeVoyage';
import {
  changerLesEtapes,
  ecrireLEtatDEtape,
  trajetDEtape,
  voyageursDuHeros,
  type TrajetDEtape,
  retarderLeTrajetDuTour,
} from './voyageursDuTrajet';
import { seNoyer } from './noyade';
import { subirLePeril } from './riverVoyageFlow';
import { aCoule } from './voyageEnMer/coque';
import { prendreLeRetardDesEtapes, prendreUnJourDeRetard, garderPourLaVictoire, tomberDansLEmbuscade } from './travelFlow';
import { garanti } from '../lib/garanti';
import { touchActors } from './combatOrParty';
import { garderPourLaVictoireDuTour, lancerLesAssaillants } from './tourDeCampagne/assaillants';

/** L'op du monde `o` demande-t-elle un référent (`ContexteDuMonde.referent`) ? Celles de la tenue, du déplacement et du
 *  trajet se jouent sans. */
export const exigeUnReferent = (o: GameOp): boolean => !(estOpDeLaTenue(o) || estOpDeDeplacement(o) || estOpDuTrajet(o));

/** Le trajet TERRESTRE en cours de `s`, celui dont chaque Étape tire sa Météo (`buildTravelDayCascade`, `noyau/travelFlow.ts`) ;
 *  `null` sans trajet, en mer, au fleuve ou en vol. EDOC 08 l.50 */
const trajetTerrestre = (s: Jeu) => (s.travelPlan && !s.travelPlan.sea && !s.travelPlan.river && !s.travelPlan.air ? s.travelPlan : null);

/** Le trajet terrestre en cours des voyageurs du héros `porteurId`, du groupe sans porteur. */
function trajetDuPorteur(s: Jeu, porteurId: string | undefined): TrajetDEtape | null | undefined {
  const voyageurs = porteurId === undefined ? 'groupe' : voyageursDuHeros(s, porteurId);
  return voyageurs === 'groupe' ? trajetTerrestre(s) : trajetDEtape(s, voyageurs);
}

/** La compagnie du héros `porteurId` en marche au tour de campagne ; `undefined` sans trajet du tour. */
function compagnieEnMarche(s: Jeu, porteurId: string | undefined): IdDeCompagnie | undefined {
  const voyageurs = porteurId === undefined ? 'groupe' : voyageursDuHeros(s, porteurId);
  return voyageurs !== 'groupe' && s.tourDeCampagne?.trajets[voyageurs.compagnie] ? voyageurs.compagnie : undefined;
}

/** L'état que lisent les refus : le jeu et, en partie, son catalogue. */
type EtatDuRefus = Jeu & Partial<CatalogueDeLaPartie>;

/** Le refus PUR d'une op du trajet sur l'état `s`, portée par le héros `porteurId` (`null` : elle se joue) et son geste, qui se fie au refus. */
type GesteDuTrajet<N extends NomDOpDuTrajet> = {
  refus: (s: EtatDuRefus, o: Extract<GameOp, { op: N }>, porteurId: string | undefined) => RaisonDuRefus | null;
  jouer: (get: Get, set: Set, o: Extract<GameOp, { op: N }>, ctx: ContexteDuMonde) => EntreeDuJournal[];
};

/** Les bêtes que l'op `o` peut faire fuir, chacune avec son propriétaire : les bêtes en selle (`betesEnSelle`) des héros
 *  vivants, dans l'ordre du groupe, ou celles au Trait `auTrait` qui suivent (`betesDuHeros`) le héros porteur `porteurId`. */
function betesTirables(s: EtatDuRefus, o: Extract<GameOp, { op: 'montureEnFuite' }>, porteurId: string | undefined): { bete: Possession & { nature: 'bete' }; proprietaire: Combatant }[] {
  const cat = catalogueDu(s);
  const { auTrait } = o;
  if (!auTrait) return s.party.filter((h) => !h.dead).flatMap((h) => betesEnSelle(h, s.possessions, cat).map((bete) => ({ bete, proprietaire: h })));
  const porteur = porteurId === undefined ? undefined : membreParId(s, porteurId);
  if (!porteur || porteur.dead) return [];
  return betesDuHeros(porteur, s.possessions).filter((b) => profilDeLaBete(b, cat).traits.some((tr) => tr.id === auTrait.id)).map((bete) => ({ bete, proprietaire: porteur }));
}

/** Les bêtes qui accompagnent les voyageurs du héros `porteurId`, celles du groupe sans lui. DSLF 113 l.22 */
const betesEnRoute = (s: Jeu & Partial<CatalogueDeLaPartie>, porteurId: string | undefined): Combatant[] =>
  betesHorsRencontre(s, porteurId === undefined ? 'groupe' : voyageursDuHeros(s, porteurId)).filter((b) => possessionEnJeu(s, b.id)?.nature === 'bete');

/** Le genre de l'étape où les voyageurs choisissent la bête qu'ils cèdent (`cederUneBete`). DSLF 114 l.29 */
export const BETE_CEDEE = 'cederUneBete';
/** L'option de n'en céder aucune. */
const AUCUNE_BETE = 'aucune';

/** Les bêtes que les voyageurs du héros `porteurId` peuvent céder à l'op `o`, chacune avec son propriétaire : celles qui les
 *  accompagnent (`betesEnRoute`), de Taille `taille` ou plus. DSLF 114 l.29 */
const betesACeder = (s: Jeu & Partial<CatalogueDeLaPartie>, o: Extract<GameOp, { op: 'cederUneBete' }>, porteurId: string | undefined): { bete: Possession; proprietaire: Combatant }[] =>
  betesEnRoute(s, porteurId).filter((b) => SIZE_ORDER[tailleCourante(b)] >= SIZE_ORDER[o.taille]).map((b) => {
    const bete = garanti(possessionEnJeu(s, b.id), b.id, 'bête en route');
    return { bete, proprietaire: garanti(membreParId(s, bete.ownerId), bete.ownerId, 'propriétaire de la bête') };
  });

/** La bête en fuite du trajet terrestre en cours du porteur (`EtatDEtape.montureEnFuite`), `undefined` sans elle. */
const beteEnFuite = (s: Jeu, porteurId: string | undefined): (Possession & { nature: 'bete' }) | undefined => {
  const uid = trajetDuPorteur(s, porteurId)?.montureEnFuite?.possessionUid;
  return s.possessions.find((p): p is Possession & { nature: 'bete' } => p.uid === uid && p.nature === 'bete');
};

/** Ce qui fait fuir la bête de l'op `o` : le temps de l'Étape du porteur (`auTrait`), sinon la rangée de Rencontre du
 *  jour (`rangeeDeRencontreDuJour`). EDOC 08 l.233 ; Lustria 83 l.56 */
const causeDeLaFuite = (s: Jeu & CatalogueDeLaPartie, o: Extract<GameOp, { op: 'montureEnFuite' }>, porteurId: string | undefined): CodexTarget =>
  (o.auTrait
    ? weatherRef(garanti(trajetDuPorteur(s, porteurId)?.stage, o.op, 'Étape en cours').weather)
    : garanti(rangeeDeRencontreDuJour(s), o.op, 'rangée de Rencontre du jour'));

/** Écrit la bête en fuite `montureEnFuite` du trajet des voyageurs du héros `heroId`, ou l'efface. */
const ecrireLaBeteEnFuite = (get: Get, set: Set, heroId: string, montureEnFuite: TrajetDEtape['montureEnFuite']): void =>
  ecrireLEtatDEtape(set, voyageursDuHeros(get(), heroId), (e) => ({ ...e, montureEnFuite }));

/** Le trajet où s'enfuit la bête de l'op `o` : celui des voyageurs du porteur pour la sienne (`auTrait`), sinon celui du groupe. */
const trajetDeLaBete = (s: Jeu, o: Extract<GameOp, { op: 'montureEnFuite' }>, porteurId: string | undefined) => (o.auTrait ? trajetDuPorteur(s, porteurId) : trajetTerrestre(s));

/** Le premier voyageur que vise la liste de `ctx`, dont les voyageurs sont ceux de l'op `o`. */
const voyageurVise = (ctx: ContexteDuMonde, o: GameOp): string => garanti(ctx.heros()[0], o.op, 'voyageur du trajet');

/** Les ops du trajet en cours (`estOpDuTrajet`), chacune refusée hors de lui. EDOC 08 l.27, l.195, l.227, l.230,
 *  l.233 ; LDB 51 l.215 ; Lustria 83 l.119 ; SYL 09 l.137-139 ; DSLF 118 l.48 */
const GESTES_DU_TRAJET: { [N in NomDOpDuTrajet]: GesteDuTrajet<N> } = {
  meteoDuProchainJet: {
    refus: (s) => (trajetTerrestre(s) ? null : { motif: 'horsDuTrajet' }),
    jouer: (get, set, o) => poserLaMeteoDuProchainJet(get, set, o.mod),
  },
  evenementDu: {
    refus: (s, _o, porteurId) => (trajetDuPorteur(s, porteurId)?.stage ? null : { motif: 'horsDEtape' }),
    jouer: (get, set, o, ctx) => {
      ecrireLEtatDEtape(set, voyageursDuHeros(get(), voyageurVise(ctx, o)), (e) => ({ ...e, evenementDu: true }));
      return [];
    },
  },
  etapes: {
    refus: (s, o, porteurId) => {
      const trajet = trajetDuPorteur(s, porteurId);
      if (trajet?.etapes === undefined) return { motif: 'horsDuTrajetParEtapes' };
      return o.n < 0 && trajet.etapesOuvertes && trajet.etapes + o.n < trajet.etapesOuvertes ? { motif: 'etapeDejaOuverte' } : null;
    },
    jouer: (get, set, o, ctx) => {
      const voyageurs = voyageursDuHeros(get(), voyageurVise(ctx, o));
      changerLesEtapes(set, voyageurs, o.n);
      return voyageurs === 'groupe' ? prendreLeRetardDesEtapes(get, set, o.n) : [];
    },
  },
  vivresGates: {
    refus: (s, _o, porteurId) => (trajetDuPorteur(s, porteurId)?.stage ? null : { motif: 'horsDEtape' }),
    jouer: (get, set, o, ctx) => gaterLesVivres(get, set, voyageursDuHeros(get(), voyageurVise(ctx, o)), sourceDuLot(ctx.label ? { label: ctx.label } : {})),
  },
  activiteDeVoyageSupplementaire: {
    refus: (s) => (trajetTerrestre(s)?.stage ? null : { motif: 'horsDEtape' }),
    jouer: (get, set) => ouvrirLActiviteSupplementaire(get, set),
  },
  embuscadeDeRoute: {
    refus: (s, o, porteurId) => (trajetTerrestre(s)?.land || (o.bande && compagnieEnMarche(s, porteurId)) ? null : { motif: 'horsDeLaJournee' }),
    jouer: (get, set, o, ctx) => {
      const referent = () => garanti(ctx.referent(o), o.op, 'référent de la bande');
      const bande = o.bande?.map(({ id, count, gabarits }) => ({ profil: id, effectif: Math.round(resolveFormula(count, referent())), ...(gabarits && { gabarits: structuredClone(gabarits) }) })); // #2097
      const compagnie = compagnieEnMarche(get(), ctx.heros()[0]);
      if (compagnie !== undefined) {
        lancerLesAssaillants(set, compagnie, garanti(bande, o.op, 'bande des assaillants'));
        return [];
      }
      const { worldMap, travelPlan } = get();
      const plan = garanti(travelPlan, 'embuscadeDeRoute', 'trajet terrestre');
      const route = garanti(worldMap?.routes.find((r) => r.id === plan.routeId), plan.routeId, 'route du trajet');
      return tomberDansLEmbuscade(get, set, route, o.surpris, bande && { bande });
    },
  },
  perilDuLieu: {
    refus: (s, _o, porteurId) => (porteurId !== undefined && lieuFragile(s, porteurId) ? null : { motif: 'lieuSansIntegrite' }),
    jouer: (get, set, o, ctx) => {
      const auteur = garanti(membreParId(get(), garanti(ctx.heros()[0], 'perilDuLieu', 'héros visé')), 'perilDuLieu', 'héros visé');
      risquerLeLieu(get, set, auteur, { actes: [o.acte], taille: effectiveSize(auteur.size) }, o.plus);
      return [];
    },
  },
  poursuiteDeRoute: {
    refus: (s, _o, porteurId) => (trajetDuPorteur(s, porteurId) ? null : { motif: 'horsDuTrajet' }),
    jouer: (get, set, o, ctx) => {
      const { worldMap, travelPlan, catalogue: cat } = get();
      const fuyards = ctx.heros().flatMap((id) => membreParId(get(), id) ?? []);
      const route = trajetTerrestre(get())?.land && worldMap?.routes.find((r) => r.id === travelPlan?.routeId);
      startGroundPursuit(get, set, {
        distance: o.distance + slBonus(ctx, o.parDR), skill: o.skill.id,
        foes: Array.from({ length: o.poursuivants.count }, () => ({ id: o.poursuivants.id })),
        suite: route && route.ambush?.scene.id && route.ambush.encounter
          ? { verbe: 'rejoindreLEmbuscade', route: route.id, bande: [{ profil: o.poursuivants.id, effectif: o.poursuivants.count }] }
          : { verbe: 'subirLeRattrapage', flow: o.rattrape, label: refLabel('creatures', { id: o.poursuivants.id }, undefined, cat) },
      }, fuyards);
      return [];
    },
  },
  perilDuBateau: {
    refus: (s) => (s.travelPlan?.river && !aCoule(s) ? null : { motif: 'horsDeLaDescente' }),
    jouer: (get, set, o) => subirLePeril(get, set, o.peril.id),
  },
  jourDeRetard: {
    refus: (s, _o, porteurId) => (trajetTerrestre(s)?.land || compagnieEnMarche(s, porteurId) ? null : { motif: 'horsDeLaJournee' }),
    jouer: (get, set, _o, ctx) => {
      const compagnie = compagnieEnMarche(get(), ctx.heros()[0]);
      if (compagnie === undefined) return prendreUnJourDeRetard(get, set);
      retarderLeTrajetDuTour(set, compagnie);
      return [entreeDeJalon({ flux: 'voyage', moment: 'retard' })];
    },
  },
  montureEnFuite: {
    refus: (s, o, porteurId) => (!trajetDeLaBete(s, o, porteurId) ? { motif: 'horsDuTrajet' } : betesTirables(s, o, porteurId).length ? null : { motif: 'sansBeteEnSelle' }),
    jouer: (get, set, o, ctx) => {
      const betes = betesTirables(get(), o, ctx.porteur);
      const cle = cleDeDe(0, 'monture');
      const tiree = betes.length === 1 ? 1 : ctx.des?.get(cle);
      if (tiree === undefined) {
        ouvrirLeDeDuMonde(get, set, o, ctx, { cle, spec: { n: 1, sides: betes.length }, libelle: t('op.montureEnFuite.de') });
        return [];
      }
      const { bete, proprietaire } = garanti(betes[tiree - 1], String(tiree), 'bête tirée');
      const cause = causeDeLaFuite(get(), o, ctx.porteur);
      ecrireLaBeteEnFuite(get, set, proprietaire.id, { possessionUid: bete.uid, cause });
      return [entreeDeDonnee(cause, { nature: 'beteEnFuite', animal: dataLabel(possessionLabel(bete, catalogueDu(get()))), proprietaire: nomDe(proprietaire) })];
    },
  },
  maladieDeBete: {
    refus: (s, _o, porteurId) => (!trajetDuPorteur(s, porteurId) ? { motif: 'horsDuTrajet' } : betesEnRoute(s, porteurId).length ? null : { motif: 'sansBeteEnRoute' }),
    jouer: (get, set, o, ctx) => {
      const betes = betesEnRoute(get(), porteurDuTrajet(ctx));
      const cle = cleDeDe(0, 'bete');
      const tiree = betes.length === 1 ? 1 : ctx.des?.get(cle);
      if (tiree === undefined) {
        ouvrirLeDeDuMonde(get, set, o, ctx, { cle, spec: { n: 1, sides: betes.length }, libelle: t('op.maladieDeBete.de') });
        return [];
      }
      const bete = garanti(betes[tiree - 1], String(tiree), 'bête tirée');
      if (bete.diseases?.some((d) => d.id === o.disease.id)) return detruireLaPossession(get, set, bete.id, { libelle: refLabel('maladies', o.disease, undefined, catalogueDu(get())) }, { genre: 'maladie', maladieId: o.disease.id });
      const issue = applyLeafOps(get, set, bete, { type: 'ops', ops: [{ op: 'contractDisease', disease: o.disease }], ...(ctx.label ? { label: ctx.label } : {}) }, { idNeuf: get().forgerUnId, auteurId: null });
      set(touchActors(get()));
      return issue === MAIN_RENDUE ? [] : [...issue];
    },
  },
  aLaVictoireEnRoute: {
    refus: (s, _o, porteurId) => (trajetTerrestre(s)?.land || compagnieEnMarche(s, porteurId) ? null : { motif: 'horsDeLaJournee' }),
    jouer: (get, set, o, ctx) => {
      const flow = structuredClone(o.flow); // #2097
      const porteurId = porteurDuTrajet(ctx);
      const compagnie = compagnieEnMarche(get(), porteurId);
      const attente = compagnie === undefined ? garderPourLaVictoire(get, set, flow) : garderPourLaVictoireDuTour(get, set, compagnie, flow) ? 'gardee' : 'libre';
      const referent = porteurId === undefined ? undefined : membreParId(get(), porteurId);
      if (attente === 'gardee' || !referent) return [];
      if (attente === 'sansObjet') return [entreeDeSansObjet(nomDe(referent), { op: 'aLaVictoireEnRoute' })];
      const { applique } = jouerLeFlowDeLaCompagnie(get, set, referent, flow, ctx.label ?? '');
      return [...applique];
    },
  },
  testEtenduEnRoute: {
    refus: (s, _o, porteurId) => (trajetDuPorteur(s, porteurId) ? null : { motif: 'horsDuTrajet' }),
    jouer: (get, _set, o, ctx) => {
      const { op: _op, par, label, drCible, stake, difficulty, skill, characteristic, reussite, maladresse } = structuredClone(o);
      const teste = { skill, characteristic, difficulty };
      const issue = (heroId: string) => ({
        ...(maladresse ? { maladresse } : {}),
        ...(reussite ? { outcome: { kind: 'suiteDuMeneur' as const, meta: { onSuccess: reussite, flowPorteur: { heroId, ...(par === 'groupe' ? { pourSaCompagnie: true as const } : {}) } } } } : {}),
      });
      if (par === 'groupe') {
        const porteurId = porteurDuTrajet(ctx);
        if (porteurId === undefined) return [];
        const groupe = effectifDesVoyageurs(get(), voyageursDuHeros(get(), porteurId)).filter((h) => !h.dead);
        const refus = ouvrirLeTestEtenduDuGroupe(get, { type: 'extendedTest', label, drCible, stake, ...teste }, { ...issue(porteurId), groupe });
        return refus ? [entreeDeRefus(refus)] : [];
      }
      for (const id of ctx.heros()) {
        const heros = membreParId(get(), id);
        if (!heros || heros.dead) continue;
        get().ouvrirLeTestEtendu({ jet: jetDuPorteurSeul(heros, teste, catalogueDu(get())), label, drCible, stake, sansRenoncement: true, ...issue(id) });
      }
      return [];
    },
  },
  enfoncerEnRoute: {
    refus: (s, _o, porteurId) => (trajetDuPorteur(s, porteurId) ? null : { motif: 'horsDuTrajet' }),
    jouer: (get, _set, o, ctx) => {
      const referent = porteurDuTrajet(ctx);
      if (referent === undefined) return [];
      const { label, doorBE, doorB, reussite } = structuredClone(o); // #2097
      const heroIds = effectifDesVoyageurs(get(), voyageursDuHeros(get(), referent)).filter((h) => !h.dead).map((h) => h.id);
      get().enfoncerLaPorte({ label, doorBE, doorB, heroIds, reussite: { flow: reussite, label, referent } });
      return [];
    },
  },
  cederUneBete: {
    refus: (s, _o, porteurId) => (trajetDuPorteur(s, porteurId) ? null : { motif: 'horsDuTrajet' }),
    jouer: (get, set, o, ctx) => {
      const porteurId = porteurDuTrajet(ctx);
      const referent = porteurId === undefined ? undefined : membreParId(get(), porteurId);
      const betes = betesACeder(get(), o, porteurId);
      if (!referent || !betes.length) return [...jouerLeFlowDeLaCompagnie(get, set, referent, structuredClone(o.sinon), ctx.label ?? '').applique]; // #2097
      ouvrirAuSlotLibre(get, set, () => pushStep(set, (i) => choiceStep({
        id: `${BETE_CEDEE}-${i}`, kind: BETE_CEDEE, actorId: referent.id, label: t('op.cederUneBete.choix'),
        options: [
          ...betes.map(({ bete, proprietaire }) => ({ key: bete.uid, label: dataLabel(possessionLabel(bete, catalogueDu(get()))), detail: nomDe(proprietaire) })),
          { key: AUCUNE_BETE, label: t('op.cederUneBete.aucune') },
        ],
        defaultChoice: AUCUNE_BETE,
        meta: { operationsDe: [structuredClone(o)], differeLaSuite: true, ...(ctx.label ? { flowLabel: ctx.label } : {}) }, // #2097
      }), accueilDuMonde));
      return [];
    },
  },
  montureRetrouvee: {
    refus: (s, _o, porteurId) => (beteEnFuite(s, porteurId) ? null : { motif: 'sansBeteEnFuite' }),
    jouer: (get, set, o, ctx) => {
      ecrireLaBeteEnFuite(get, set, voyageurVise(ctx, o), undefined);
      return [];
    },
  },
  monturePerdue: {
    refus: (s, _o, porteurId) => (beteEnFuite(s, porteurId) ? null : { motif: 'sansBeteEnFuite' }),
    jouer: (get, set, o, ctx) => {
      const heroId = voyageurVise(ctx, o);
      const bete = garanti(beteEnFuite(get(), heroId), o.op, 'bête en fuite');
      const { cause } = garanti(trajetDuPorteur(get(), heroId)?.montureEnFuite, o.op, 'bête en fuite');
      const applique = detruireLaPossession(get, set, bete.uid, { libelle: refLabel(cause.category, { id: cause.id }, undefined, catalogueDu(get())) });
      ecrireLaBeteEnFuite(get, set, heroId, undefined);
      return applique;
    },
  },
  testDExposition: {
    refus: (s, o) => (o.temperature || trajetTerrestre(s)?.stage ? null : { motif: 'horsDEtape' }),
    jouer: (get, set, o, ctx) => ouvrirLeTestDExposition(get, set, ctx.heros(), o.temperature),
  },
  noyade: {
    refus: (s) => (s.battle ? { motif: 'batailleEnCours' } : null),
    jouer: (get, set, o, ctx) => seNoyer(get, set, ctx.heros(), o.etat.id),
  },
};

/** La réponse d'une étape `BETE_CEDEE` : la bête choisie est perdue, sinon la suite de l'op se joue à la compagnie du
 *  porteur. DSLF 114 l.29 */
export const appliquerLaBeteCedee: CascadeApplier = (get, set, step) => {
  const o = opsDeLEtape(step)?.[0];
  if (o?.op !== 'cederUneBete' || !step.chosen || !step.actorId) return;
  const label = step.meta?.flowLabel;
  const cedee = betesACeder(get(), o, step.actorId).find(({ bete }) => bete.uid === step.chosen);
  return cedee
    ? { applique: detruireLaPossession(get, set, cedee.bete.uid, sourceDuLot(label ? { label } : {})) }
    : jouerLeFlowDeLaCompagnie(get, set, membreParId(get(), step.actorId), o.sinon, label ?? '');
};

/** Le héros dont une op du trajet lit les voyageurs : le porteur du Flow, sinon le premier visé. */
const porteurDuTrajet = (ctx: ContexteDuMonde): string | undefined => ctx.porteur ?? ctx.heros()[0];

/** Le geste de l'op du trajet `o` : la table indexée par son nom. */
const gesteDuTrajet = <N extends NomDOpDuTrajet>(o: { op: N }): GesteDuTrajet<N> => GESTES_DU_TRAJET[o.op];

/** Le refus PUR de l'op du monde `o` sur l'état `s`, portée par le héros `porteurId`, déclaré par sa famille ; `null` :
 *  elle se joue. */
export const refusDOpDuMonde = (s: EtatDuRefus, o: GameOp, porteurId?: string): RaisonDuRefus | null =>
  (estOpDeLaTenue(o) ? refusDeLOpDeLaTenue(o, s)
    : estOpDeDeplacement(o) ? refusDuDeplacement(o, s)
      : estOpDuTrajet(o) ? gesteDuTrajet(o).refus(s, o, porteurId)
        : estOpDuFretDuLieu(o) || estOpDuRavitaillementDuLieu(o) || estOpDesLieux(o) ? refusDeLEtatDuLieu(s)
          : estOpDesAmbitions(o) ? refusDeLOpDesAmbitions(o, s, porteurId)
            : estOpDIntermede(o) ? refusDeLOpDIntermede(s, o)
              : o.op === 'marquer' && porteurId !== undefined ? refusDeMarquer(s, o, porteurId) : null);

/** Ce que l'appelant sait de la liste qui porte les ops : son libellé, son dé, le référent de ses quantités, les héros
 *  qu'elle vise, la cotisation du porteur du Flow qui la joue (`porteurDuFlow`), qui paie et encaisse ses ops du groupe à
 *  la place de leur portée, la rangée de table qui l'a tirée (`source`, id stable), s'il en est une, l'Activité
 *  d'interlude qui les joue (`activite`), la bête liée de
 *  l'étape qui la joue (`bete`, UID de possession) que lisent les ops de la bête, l'objet en jeu (`objet`) et l'ouvrage inachevé (`ouvrage`) que lisent celles de l'ouvrage, et les dés déjà tombés à la porte pour
 *  ses ops (`des`, par `cleDeDe`), l'issue du Test dont elle est la branche (`issue`), et le héros porteur du Flow qui la
 *  joue (`porteur`). MyEdO/game#7105 ; DSLF 060 l.51 */
export interface ContexteDuMonde {
  label?: string;
  referent: (op: GameOp) => Referent | Combatant | undefined;
  heros: () => readonly string[];
  cotisation?: Extract<Cotisation, { compagnie: unknown }>;
  source?: string;
  activite?: PorteurDuFlow['activite'];
  bete?: string;
  objet?: ObjetEnJeu;
  /** Les ops de la liste ont leur objet en jeu (`OpsCtx.objet`) : `applyOps` y répare. VDM 05 l.488 */
  surObjet?: boolean;
  ouvrage?: PorteurDuFlow['ouvrage'];
  des?: ReadonlyMap<string, number>;
  groupe?: string;
  issue?: IssueDeTest;
  porteur?: string;
}

/** Joue les ops du MONDE de `ops`, une fois chacune, et rend le reste (à appliquer aux cibles) et les lignes du journal.
 *  Une op qui demande un dé à la porte (`demandesDeDesDuMonde`) non encore tombé l'ouvre (`ouvrirLeDeDuMonde`), un par héros
 *  visé pour ses PX ou sa peine, et se joue à sa chute, ses formules posées (`poserLesDes`). #1508 ; #7587 */
export function jouerLesOpsDuMonde(get: Get, set: Set, ops: readonly GameOp[], ctx: ContexteDuMonde): { reste: GameOp[]; lignes: EntreeDuJournal[] } {
  const auMonde = (o: GameOp): boolean => estOpDuMonde(o) && !(ctx.surObjet && o.op === 'reparerUnObjet');
  const lignes = ops.filter(auMonde).flatMap((o) => {
    if (estOpDeLaTenue(o)) return jouerLOpDeLaTenue(get, set, o);
    if (estOpDeDeplacement(o)) return jouerLeDeplacement(get, set, o);
    if (estOpDuTrajet(o) && gesteDuTrajet(o).refus(get(), o, porteurDuTrajet(ctx)) !== null) return [];
    const ref = estOpDuTrajet(o) ? undefined : ctx.referent(o);
    if (!ref && !estOpDuTrajet(o)) return [];
    const demande = demandesDeDesDuMonde([o]).find((d) => !ctx.des?.has(d.cle));
    if (demande) {
      const grappes = estOpDePx(o) || estOpDeLaJustice(o) ? ctx.heros().map((id) => ({ ...ctx, heros: () => [id] })) : [ctx];
      for (const grappe of grappes) ouvrirLeDeDuMonde(get, set, o, grappe, demande);
      return [];
    }
    const posee = ctx.des ? structuredClone(o) : o; // #2097
    if (ctx.des) poserLesDes([posee], ctx.des);
    return estOpDuTrajet(posee) ? gesteDuTrajet(posee).jouer(get, set, posee, ctx) : jouerLOpDuMonde(get, set, posee, ctx, garanti(ref, o.op, 'référent de l’op'));
  });
  return { reste: ops.filter((o) => !auMonde(o)), lignes };
}

function jouerLOpDuMonde(get: Get, set: Set, o: GameOp, ctx: ContexteDuMonde, ref: Referent | Combatant): EntreeDuJournal[] {
  if (estOpDeTirageDeDivinite(o)) return jouerLeTirageDeDivinite(get, set, o, ctx);
  if (o.op === 'parChance') return jouerParChance(get, set, o, ctx);
  if (estOpDeLaBete(o)) return jouerLOpDeLaBete(get, set, o, ctx.heros(), ctx.source, ctx.bete);
  if (estOpDeLEntreprise(o)) return ctx.heros().flatMap((id) => jouerLOpDeLEntreprise(get, set, o, id, ctx));
  if (estOpDIntermede(o)) return jouerLOpDIntermede(get, set, o, ctx.heros(), ctx);
  if (estOpDePx(o)) return crediterLesPx(get, set, ctx.heros(), (h) => resolveFormula(o.amount, referentAuGroupe(get(), h)), sourceDuLot({ label: ctx.label }));
  if (o.op === 'entrerEnCarriere') return ctx.heros().flatMap((id) => entrerEnCarriere(get, set, id, o, sourceDuLot({ label: ctx.label })));
  if (o.op === 'ouvrirLePassage') return ctx.heros().flatMap((id) => ouvrirLePassage(get, set, id, o, sourceDuLot({ label: ctx.label })));
  if (estOpDuMarche(o)) {
    return lignesOuDe(get, set, o, ctx, alterLeMarche(get, set, o, dataLabel(nomDeSource({ label: ctx.label })), (f) => Math.max(0, Math.round(resolveFormula(f, ref))), ctx.des));
  }
  if (estOpDuPaiementEnObjets(o)) return payerEnObjets(get, set, o.objet.id, o.count, sourceDuLot({ label: ctx.label }), ctx.cotisation ?? o.portee);
  if (estOpDuFretDuLieu(o)) return apporterDuFret(get, set, o.cargo.id, Math.round(valeurSansTirage(o.enc, ref, catalogueDu(get()))));
  if (estOpDuRavitaillementDuLieu(o)) return echangerDuRavitaillement(get, set, o.n);
  if (estOpDesLotsIllicites(o)) return statuerSurLesLotsIllicites(get, set, o, sourceDuLot({ label: ctx.label }));
  if (estOpDesLieux(o)) return jouerLOpDesLieux(get, set, o, ctx);
  if (estOpDeTirageCommun(o)) return jouerLeTirageCommun(get, set, o, ctx);
  if (estOpDeLaJustice(o)) return ctx.heros().flatMap((id) => jouerLOpDeLaJustice(get, set, o, id, ctx));
  if (estOpDePiste(o)) {
    for (const id of ctx.heros()) avancerLaPiste(get, set, id);
    return [];
  }
  if (estOpDeLAlliePerdu(o)) return ctx.heros().flatMap((id) => perdreUnAllie(get, set, id));
  if (estOpDeLevee(o)) {
    if (leveeAuPlafond(get(), o.faction.id)) return [entreeDeRefus({ motif: 'leveeAuPlafond', faction: { id: o.faction.id } })];
    const lieu = lieuDuHeros(get(), garanti(ctx.heros()[0], o.op, 'héros de la levée'))?.lieu;
    if (lieu !== undefined) cloturer(get, set, undefined, [{ verbe: 'leverDesCompagnies', faction: o.faction.id, nombre: o.count + slBonus(ctx, o.countParDR), entour: lieu }]);
    return [];
  }
  if (estOpDesContacts(o)) return ctx.heros().flatMap((id) => lignesOuDe(get, set, o, ctx, jouerLOpDesContacts(get, set, o, id, ctx)));
  if (estOpDePretDeTalent(o)) return ctx.heros().flatMap((id) => preterUnTalent(get, set, o, id, ctx));
  if (estOpDeRenseignement(o)) return ctx.heros().flatMap((id) => renseignerSurLaCible(get(), o, id));
  if (estOpDeLExpert(o)) return ctx.heros().flatMap((id) => lignesOuDe(get, set, o, { ...ctx, heros: () => [id] }, connaitreUnExpert(get, set, o, id, ctx)));
  if (estOpDesAmbitions(o)) return jouerLOpDesAmbitions(get, set, o, ctx.heros());
  if (estOpDeRangeeDeTable(o)) {
    const rangee = findTableEntry(findEffectTableById(o.table.id, catalogueDu(get())).entries, o.value);
    return jouerLaRangee(get, set, rangee, ctx.heros().flatMap((id) => membreParId(get(), id) ?? []), 'chaqueHeros');
  }
  if (!estOpDeLaBourseDuGroupe(o)) return [];
  const montant = Math.round(resolveFormula(o.montant.brass, ref));
  const allocation = mouvementDeLaBourseDuGroupe(get, set, montant, ctx.cotisation ?? (o.groupe === 'compagnie' ? o.groupe : undefined));
  return faitsDuMouvement(get(), allocation, montant < 0 ? -1 : 1, sourceDuLot({ label: nomDeSource(ctx) }));
}

/** Une op de l'Entreprise qui vise l'établissement d'une `sorte` nommée. */
type OpDuBien = Exclude<Extract<OpDeLEntreprise, { sorte?: unknown }>, { op: 'adherer' | 'quotaAcquitte' }>;

/** L'op `o` sur l'établissement `bien` que tient le héros `heroId` : une marque posée, des gens engagés, qui tirent leur
 *  Conscience professionnelle (`tirerLesConsciences`), levés ou réduits, son dernier niveau ou tous
 *  perdus, son rachat au double du dernier coût payé pour lui ; rend les entrées du journal qui le disent. DSLF 059 l.25 ;
 *  DSLF 060 */
function jouerLOpDuBien(get: Get, set: Set, o: OpDuBien, heroId: string, bien: RefDeLieu, ctx: ContexteDuMonde): EntreeDuJournal[] {
  const hero = get().party.find((h) => h.id === heroId);
  if (!hero) return [];
  const valeurDe = (f: FormuleLiee) => Math.round(valeurLiee(f, hero, catalogueDu(get())));
  const etablissement = garanti(bien.etablissement, bien.lieu, 'établissement du héros');
  switch (o.op) {
    case 'marquer': {
      const lignes = marquer(get, set, bien, o, valeurDe, ctx.issue?.sl);
      const { kind } = garanti(etablissementDe(get().worldMap, bien), etablissement, 'établissement du héros');
      return o.marque !== undefined && !marqueDeLaSorte(kind.id, o.marque, catalogueDu(get()))?.poste ? lignes : [...lignes, ...tirerLesConsciences(get, set, bien)];
    }
    case 'demarquer': return lignesOuDe(get, set, o, ctx, demarquer(get, set, bien, o, heroId, valeurDe, ctx.des));
    case 'niveauPerdu': return o.tous ? detruireLesEtablissements(get, set, bien.lieu, [etablissement]) : dechoir(get, set, bien);
    case 'entrepriseRachetee': {
      const montant = 2 * dernierCout(get(), bien);
      const sorte = garanti(etablissementDe(get().worldMap, bien), etablissement, 'établissement racheté').kind.id;
      creditBourse(get, set, heroId, fromBrass(montant));
      detruireLesEtablissements(get, set, bien.lieu, [etablissement]);
      return [entreeDeDonnee({ category: 'lieuxServices', id: sorte }, { nature: 'entrepriseRachetee', montant, nom: nomDe(hero) }), entreeDeFait(hero, faitDArgent(hero, montant), { libelle: t('bourse.source.bienVendu') })];
    }
  }
}

/** L'op `o` sur l'Entreprise du héros `heroId` (`entrepriseDuHeros`) : sa dette (intérêt majoré ou multiplié, Faveur due à
 *  son créancier, saisie, réduction, vente à un autre créancier), son niveau perdu ou suspendu, son rachat, l'Événement de sa
 *  sorte, le Statut de ses Sources, une Source inventée, le modificateur de ses Tests de gain, les suites de ses
 *  Événements, une Faveur rabaissée ; ses gens, ses biens (`biensDEntreprise.ts`) ; un geste envers son concurrent (`rivaux.ts`) ; un établissement mis au
 *  travail ; son adhésion à un établissement (`adhesions.ts`) ; une autre op à `sorte` nommée vise son Entreprise quand elle en est, sinon l'établissement qu'il en tient (`bienDuHeros`,
 *  `jouerLOpDuBien`) ; rend les entrées du journal qui le disent, aucune sans Entreprise, ou sans dette pour
 *  une op de la dette. ADE3 07 l.27-29 ; ADE3 09 ; ADE3 10-19 ; DSLF 059 l.25 */
function jouerLOpDeLEntreprise(get: Get, set: Set, o: OpDeLEntreprise, heroId: string, ctx: ContexteDuMonde): EntreeDuJournal[] {
  if (o.op === 'adherer') return adherer(get, set, heroId, o.sorte.id, refDeLieuDe(garanti(o.etablissement, o.op, 'établissement posé par la composition (`flowDeLActivite`)')));
  if (o.op === 'quotaAcquitte') return acquitterLeQuota(get, set, heroId, o.sorte.id);
  if (o.op === 'mettreAuTravail') {
    ecrireLEtablissement(get, set, refDeLieuDe(o.etablissement), (service) => ({ ...service, ordre: true }));
    return [];
  }
  if (o.op === 'marquer' || o.op === 'demarquer' || ('sorte' in o && o.sorte)) {
    const entreprise = entrepriseDuHeros(get(), heroId);
    const bien = !o.sorte || (entreprise && etablissementDe(get().worldMap, entreprise)?.kind.id === o.sorte.id) ? entreprise : bienDuHeros(get(), heroId, o.sorte.id);
    return bien ? jouerLOpDuBien(get, set, o, heroId, bien, ctx) : [];
  }
  const ref = entrepriseDuHeros(get(), heroId);
  const e = ref && entrepriseDe(get(), ref);
  if (!ref || !e) return [];
  if (o.op === 'rivalite') return lignesOuDe(get, set, o, ctx, rivaliser(get, set, ref, o, heroId, ctx.issue?.sl, ctx.des));
  const dette = e.dette;
  const sorte = sorteDeLEntreprise(get(), ref);
  const entree = (detail: Parameters<typeof entreeDeDonnee>[1]) => [entreeDeDonnee({ category: 'lieuxServices', id: sorte }, detail)];
  const ecrire = (f: (x: Entreprise) => Entreprise) => ecrireLesEntreprises(get, set, (es) => avecLEntreprise(es, ref, f));
  switch (o.op) {
    case 'interetMajore':
      if (!dette) return [];
      ecrire((x) => entrepriseMajoree(x, o.facteur));
      return entree({ nature: 'interetMajore', facteur: o.facteur, creancier: dette.creancier });
    case 'faveurAuCreancier':
      if (dette) get().accorderLaFaveur(heroId, o.niveau, dette.creancier, t('favor.creancier.desc', { creancier: dette.creancier }), 'due');
      return [];
    case 'entrepriseSaisie':
      if (!dette) return [];
      detruireLesEtablissements(get, set, ref.lieu, [garanti(ref.etablissement, ref.lieu, 'établissement de l’Entreprise')]);
      return entree({ nature: 'entrepriseSaisie', creancier: dette.creancier });
    case 'interetMultiplie':
      if (!dette) return [];
      ecrire((x) => entrepriseMultipliee(x, o.facteur));
      return entree({ nature: 'interetMultiplie', facteur: o.facteur, creancier: dette.creancier });
    case 'niveauPerdu':
      if (o.suspenduSousDette && dette) {
        ecrire(entrepriseSuspendue);
        return [...entree({ nature: 'niveauPerdu', suspendu: true }), ...amenager(get, set, ref)];
      }
      return dechoir(get, set, ref);
    case 'detteReduite': {
      if (!dette) return [];
      const montant = Math.ceil((dette.montant * o.pct) / 100);
      ecrire((x) => entrepriseDesendettee(x, montant));
      return entree({ nature: 'detteReduite', montant, reste: entrepriseDe(get(), ref)?.dette?.montant ?? 0 });
    }
    case 'entrepriseRachetee': return racheterLEntreprise(get, set, ref, e, entree);
    case 'bienDeLEntreprise': return o.geste === 'acquerir' ? choisirUnBien(get, set, ref, heroId)
      : lignesOuDe(get, set, o, ctx, jouerSurUnBien(get, set, ref, o, garanti(ctx.source, o.op, 'rangée de l’Événement'), garanti(sourceDuLot({ label: ctx.label }), o.op, 'libellé de l’Événement'), ctx.des));
    case 'graceDuCulte': return recevoirLaGrace(get, set, ref, o, heroId);
    case 'competenceAuChoix': return choisirUneSpecialisation(get, set, heroId, o);
    case 'creancierChange': return dette ? lignesOuDe(get, set, o, ctx, cederLaDette(get, set, ref, sorte, dette.creancier, ctx.des, entree)) : [];
    case 'evenementDeLaSorte': {
      const rangee = entreeDe('lieuxServices', sorte, catalogueDu(get()))?.evenements?.[o.rang - 1];
      const hero = get().party.find((h) => h.id === heroId);
      return rangee && hero ? jouerLaRangee(get, set, rangee, [hero], 'chaqueHeros') : [];
    }
    case 'statutDeSource': {
      if (o.sourceVisee === 'auChoix') return choisirUneSource(get, set, ref, heroId, o);
      const source = o.sourceVisee?.id;
      ecrire((x) => entrepriseAvecReleve(x, { ...(source ? { source } : {}), standing: o.standing, jusqua: o.jusqua }));
      const label = source && sourcesDeLEntreprise(get(), ref).find((x) => x.id === source)?.label;
      return entree({ nature: 'statutDeSource', ...(label ? { source: dataLabel(label) } : {}), standing: o.standing });
    }
    case 'sourceInventee':
      if (o.source) {
        const source = structuredClone(o.source); // #2097
        ecrire((x) => entrepriseInnovante(x, { ...source, jusqua: o.jusqua }));
        return entree({ nature: 'sourceInventee', source: dataLabel(source.label) });
      }
      return o.deNiveauSuivant ? choisirUneSourceDuNiveauSuivant(get, set, ref, heroId, o.jusqua) : choisirUneInnovation(get, set, ref, heroId);
    case 'suiteDEvenement':
      ecrire((x) => entrepriseAvecSuite(x, o.apres ? { rangee: o.rangee, apres: o.apres.id }
        : o.moment === 'chaqueInterlude' ? { rangee: o.rangee, heroId, moment: o.moment }
          : { rangee: o.rangee, heroId, moment: 'interludeSuivant', ...(o.duTireur ? { duTireur: true } : {}) }));
      return [];
    case 'suiteLevee':
      ecrire((x) => entrepriseSansSuites(x, (suite) => suite.rangee === o.rangee));
      return [];
    case 'faveurRabaissee': return choisirUneFaveur(get, set, heroId, Object.keys(e.investi), dette?.creancier);
    case 'modDeGain':
      ecrire((x) => entrepriseAuModDeGain(x, { mod: o.mod, rangee: garanti(ctx.source, o.op, 'rangée du modificateur de gain') }));
      return entree({ nature: 'modDeGain', mod: o.mod });
  }
}

/** Le genre de l'étape où le héros choisit ce que vise une op de son Entreprise : la Source dont `statutDeSource` change le
 *  Statut, la Compétence de gain de la Source qu'invente `sourceInventee` ou la Source du niveau suivant qu'elle lui
 *  ouvre, le bien qu'acquiert `bienDeLEntreprise`, le Miracle de `graceDuCulte`, la Faveur que `faveurRabaissee` rabaisse ; son applier (`noyau/interlude/`) est
 *  `appliquerLeChoixDeLEntreprise`. */
const CHOIX_DE_L_ENTREPRISE = 'choixDeLEntreprise' as const;

/** L'étape où le héros `heroId` choisit parmi `options` (la première par défaut), poussée dans la séquence de l'interlude,
 *  `meta` portant ce que l'applier écrit. Sans option, aucune. */
function pousserLeChoixDeLEntreprise(set: Set, heroId: string, label: PlayerText, options: { key: string; label: PlayerText }[], meta: NonNullable<CascadeStep['meta']>): [] {
  const step = options.length ? choiceStep({
    id: `${CHOIX_DE_L_ENTREPRISE}-${heroId}`, kind: CHOIX_DE_L_ENTREPRISE, actorId: heroId, icon: 'ressource/bourse', label, options, defaultChoice: options[0].key, meta,
  }) : undefined;
  if (step) pushStep(set, step, 'interlude');
  return [];
}

/** Le choix, par le héros `heroId`, de la Source de l'Entreprise de l'établissement `ref` dont l'op `o` change le Statut.
 *  ADE3 09 l.107, l.127 */
function choisirUneSource(get: Get, set: Set, ref: RefDeLieu, heroId: string, o: Extract<OpDeLEntreprise, { op: 'statutDeSource' }>): [] {
  const options = sourcesDeLEntreprise(get(), ref).map((x) => ({ key: x.id, label: dataLabel(x.label) }));
  return pousserLeChoixDeLEntreprise(set, heroId, t('entreprise.choisirSource'), options, { standing: o.standing, jusqua: o.jusqua });
}

/** Le choix, par le héros `heroId`, de la Compétence de gain de la Source qu'invente l'Entreprise de l'établissement
 *  `ref` : l'une des siennes (`voiesDeGain`) qu'aucune de ses Sources n'emploie. ADE3 09 l.123 ; valeur maison (M25, #5481) */
function choisirUneInnovation(get: Get, set: Set, ref: RefDeLieu, heroId: string): [] {
  const hero = get().party.find((h) => h.id === heroId);
  const employees = new Set(sourcesDeLEntreprise(get(), ref).flatMap((x) => x.tests.flatMap((test) => (test.skill ? [test.skill.id] : []))));
  const cat = catalogueDu(get());
  const options = (hero ? voiesDeGain(hero, cat) : []).flatMap((v) => (v.skill && !employees.has(v.skill.id)
    ? [{ key: refKey(v.skill.id, v.skill.spec), label: dataLabel(refLabel('skills', v.skill, undefined, cat)) }] : []));
  return pousserLeChoixDeLEntreprise(set, heroId, t('entreprise.choisirCompetence'), options, { inventee: true });
}

/** Le choix, par le héros `heroId`, de la Source du niveau suivant de l'Entreprise de l'établissement `ref`
 *  (`sourcesDuNiveauSuivant`) qu'elle lui ouvre jusqu'à `jusqua`. ADE3 17 l.37 */
function choisirUneSourceDuNiveauSuivant(get: Get, set: Set, ref: RefDeLieu, heroId: string, jusqua: BorneDeLaPeriode | undefined): [] {
  const options = sourcesDuNiveauSuivant(get(), ref, heroId).map((x) => ({ key: x.id, label: dataLabel(x.label) }));
  return pousserLeChoixDeLEntreprise(set, heroId, t('entreprise.choisirSource'), options, { niveauSuivant: true, ...(jusqua ? { jusqua } : {}) });
}

/** Le choix, par le héros `heroId`, du bien qu'acquiert l'Entreprise de l'établissement `ref` (`modelesAAcquerir`).
 *  ADE3 09 l.131 */
function choisirUnBien(get: Get, set: Set, ref: RefDeLieu, heroId: string): [] {
  const cat = catalogueDu(get());
  const options = modelesAAcquerir(get(), ref).map((m) => ({ key: m.id, label: nomDuModele(m, cat) }));
  return pousserLeChoixDeLEntreprise(set, heroId, t('entreprise.choisirUnBien'), options, { acquis: true });
}

/** Joue `ops` sur le héros `heroId` au nom de la sorte d'Entreprise `sorte` ; rend les entrées du journal qui le disent. */
function accorderPourLAventure(get: Get, set: Set, heroId: string, sorte: string, ops: GameOp[]): EntreeDuJournal[] {
  const cat = catalogueDu(get());
  const hero = garanti(membreParId(get(), heroId), heroId, 'héros exaucé');
  return jouerDesOps(get, set, hero, ops, { idNeuf: get().forgerUnId, auteurId: null, label: dataLabel(garanti(entreeDe('lieuxServices', sorte, cat), sorte, 'sorte de l’Entreprise').label), catalogue: cat });
}

/** Le choix, par le héros `heroId`, de la Spécialisation que l'op `o` ajoute à sa Carrière. ADE3 18 l.19 */
function choisirUneSpecialisation(get: Get, set: Set, heroId: string, o: Extract<OpDeLEntreprise, { op: 'competenceAuChoix' }>): [] {
  const cat = catalogueDu(get());
  const options = competencesDeLAtelier({ skills: o.skills }, cat).map((x) => ({ key: refKey(x.id, x.spec), label: dataLabel(refLabel('skills', x, undefined, cat)) }));
  return pousserLeChoixDeLEntreprise(set, heroId, t('entreprise.choisirSpecialisation'), options, { effet: o.effet });
}

/** La faveur que le dieu du temple `ref` accorde au héros `heroId` par l'op `o`. ADE3 13 l.31 */
function recevoirLaGrace(get: Get, set: Set, ref: RefDeLieu, o: Extract<OpDeLEntreprise, { op: 'graceDuCulte' }>, heroId: string): EntreeDuJournal[] {
  const cat = catalogueDu(get());
  const dieu = etablissementDe(get().worldMap, ref)?.dieu;
  const siens = membreParId(get(), heroId)?.talents.filter((x) => x.talentId === o.talent.id);
  if (!dieu || !siens) return [];
  if (!siens.length) {
    return accorderPourLAventure(get, set, heroId, sorteDeLEntreprise(get(), ref), [
      { op: 'competenceDeBase', skill: { id: o.skill.id }, pourLaProchaineAventure: 'pendant' },
      { op: 'grantTalent', talent: { id: o.talent.id, spec: dieu.id }, pourLaProchaineAventure: 'pendant' },
    ]);
  }
  if (!siens.some((x) => x.spec === dieu.id)) return [];
  const options = (entreeDe('gods', dieu.id, cat)?.miracles ?? []).map((id) => ({ key: id, label: dataLabel(refLabel('spells', { id }, undefined, cat)) }));
  return pousserLeChoixDeLEntreprise(set, heroId, t('entreprise.choisirUnMiracle'), options, { miracle: true });
}

/** Le choix, par le héros `heroId`, de la Faveur qu'il rabaisse (`rabaisserLaFaveur`) : l'une de celles qu'il doit, ou que
 *  doit au créancier `creancier` de la dette de son Entreprise l'un de ses `investisseurs` ; la seule, sans choix.
 *  ADE3 16 l.31 */
function choisirUneFaveur(get: Get, set: Set, heroId: string, investisseurs: readonly string[], creancier: string | undefined): EntreeDuJournal[] {
  const faveurs = (get().favors ?? []).filter((f) => f.sens === 'due' && (f.heroId === heroId || (creancier !== undefined && f.owedTo === creancier && investisseurs.includes(f.heroId))));
  if (faveurs.length === 1) return [rabaisserLaFaveur(get, set, faveurs[0].id)];
  const options = faveurs.map((f) => ({ key: f.id, label: t('entreprise.optionFaveur', { name: nomOuAbsence(get().party.find((h) => h.id === f.heroId), 'heros', f.heroId), level: f.niveau, owedTo: f.owedTo }) }));
  return pousserLeChoixDeLEntreprise(set, heroId, t('entreprise.choisirFaveur'), options, { faveur: true });
}

/** Ce qu'écrit le choix de l'étape `step` du héros `heroId` (`CHOIX_DE_L_ENTREPRISE`) : la Faveur choisie rabaissée ; le bien
 *  choisi livré ; la Spécialisation choisie, ajoutée à la Carrière ; le Miracle choisi, ouvert pour la prochaine aventure ; la
 *  Source du niveau suivant choisie, ouverte à lui seul ; le Statut de la Source choisie changé ; ou la Source inventée
 *  sur la Compétence choisie, au Statut de la deuxième plus haute de ses Sources (la sienne s'il n'en a qu'une).
 *  ADE3 09 l.107, l.123, l.127 ; ADE3 16 l.31 ; ADE3 17 l.37 ; valeur maison (M25, #5481) */
export function appliquerLeChoixDeLEntreprise(get: Get, set: Set, step: Pick<CascadeStep, 'chosen' | 'meta'>, heroId: string): EntreeDuJournal[] {
  const ref = entrepriseDuHeros(get(), heroId);
  const chosen = step.chosen;
  if (chosen === undefined) return [];
  if (step.meta?.faveur) return [rabaisserLaFaveur(get, set, chosen)];
  if (!ref) return [];
  if (step.meta?.miracle) {
    const dieu = garanti(etablissementDe(get().worldMap, ref)?.dieu, ref.lieu, 'dieu du temple');
    const id = garanti(entreeDe('gods', dieu.id, catalogueDu(get()))?.miracles.find((x) => x === chosen), chosen, 'Miracle du dieu');
    return accorderPourLAventure(get, set, heroId, sorteDeLEntreprise(get(), ref), [{ op: 'sortOuvert', spell: { id }, dieu, pourLaProchaineAventure: 'pendant' }]);
  }
  const effet = effetDurableSchema.options.find((x) => x === step.meta?.effet);
  if (effet) {
    const { id, spec } = parseRefKey(chosen);
    return accorderPourLAventure(get, set, heroId, sorteDeLEntreprise(get(), ref), [{ op: 'effetDurable', effet, passive: [{ op: 'grantCareerSkill', skill: { id, ...(spec ? { spec } : {}) } }] }]);
  }
  if (step.meta?.acquis) return livrerLeBien(get, set, ref, { modele: garanti(modelesAAcquerir(get(), ref).find((m) => m.id === chosen), chosen, 'bien acquis') }, heroId);
  const sorte = sorteDeLEntreprise(get(), ref);
  const entree = (detail: Parameters<typeof entreeDeDonnee>[1]) => [entreeDeDonnee({ category: 'lieuxServices', id: sorte }, detail)];
  const sources = sourcesDeLEntreprise(get(), ref);
  if (step.meta?.niveauSuivant) {
    const source = garanti(sourcesDuNiveauSuivant(get(), ref, heroId).find((x) => x.id === chosen), chosen, 'Source du niveau suivant');
    const jusqua = step.meta.jusqua === 'aventure' ? 'aventure' : 'cloture';
    ecrireLesEntreprises(get, set, (es) => avecLEntreprise(es, ref, (x) => entrepriseInnovante(x, { ...structuredClone({ id: source.id, label: source.label, tests: source.tests, statut: source.statut }), jusqua, heroId }))); // #2097
    return entree({ nature: 'sourceInventee', source: dataLabel(source.label) });
  }
  if (step.meta?.inventee) {
    const [premiere, deuxieme] = [...sources].sort((a, b) => (statusMeets(a.statut, b.statut) ? (statusMeets(b.statut, a.statut) ? 0 : -1) : 1));
    const statut = (deuxieme ?? premiere)?.statut;
    if (!statut) return [];
    const { id, spec } = parseRefKey(chosen);
    const inventees = entrepriseDe(get(), ref)?.sourcesInventees ?? [];
    ecrireLesEntreprises(get, set, (es) => avecLEntreprise(es, ref, (x) => entrepriseInnovante(x, { id: `innovation-${inventees.length + 1}`, tests: [{ skill: { id, ...(spec ? { spec } : {}) } }], statut: { ...statut } })));
    const inventee = sourcesDeLEntreprise(get(), ref);
    return entree({ nature: 'sourceInventee', source: dataLabel(inventee[inventee.length - 1].label) });
  }
  const standing = Number(step.meta?.standing);
  const jusqua = step.meta?.jusqua === 'aventure' || step.meta?.jusqua === 'durable' ? step.meta.jusqua : 'cloture';
  ecrireLesEntreprises(get, set, (es) => avecLEntreprise(es, ref, (x) => entrepriseAvecReleve(x, { source: chosen, standing, jusqua })));
  return entree({ nature: 'statutDeSource', source: dataLabel(sources.find((x) => x.id === chosen)?.label, chosen), standing });
}

/** L'Entreprise de l'établissement `ref` rachetée : le double de son coût de référence (`coutDeReference`) crédité à ses
 *  investisseurs vivants du groupe au prorata de leur `investi` (à parts égales s'ils n'ont rien investi), l'arrondi au
 *  premier ; puis l'établissement retiré avec sa dette (`detruireLesEtablissements`). ADE3 09 l.139 ; valeur maison (M26,
 *  #5481) */
function racheterLEntreprise(get: Get, set: Set, ref: RefDeLieu, e: Entreprise, entree: (detail: Parameters<typeof entreeDeDonnee>[1]) => EntreeDuJournal[]): EntreeDuJournal[] {
  const montant = 2 * coutDeReference(get(), ref);
  const vivants = Object.keys(e.investi).filter((id) => get().party.some((h) => h.id === id && !h.dead));
  const total = vivants.reduce((n, id) => n + e.investi[id], 0);
  const parts = vivants.map((id) => Math.floor(total > 0 ? (montant * e.investi[id]) / total : montant / vivants.length));
  const reste = montant - parts.reduce((n, x) => n + x, 0);
  const faits = vivants.flatMap((id, i) => {
    const part = parts[i] + (i === 0 ? reste : 0);
    const hero = get().party.find((h) => h.id === id)!;
    if (part > 0) creditBourse(get, set, id, fromBrass(part));
    return part > 0 ? [entreeDeFait(hero, faitDArgent(hero, part), { libelle: t('bourse.source.bienVendu') })] : [];
  });
  detruireLesEtablissements(get, set, ref.lieu, [garanti(ref.etablissement, ref.lieu, 'établissement de l’Entreprise')]);
  return [...entree({ nature: 'entrepriseRachetee', montant }), ...faits];
}

/** La dette de l'Entreprise de l'établissement `ref`, due à `ancien`, vendue à un autre créancier de sa sorte (`creanciers`),
 *  le seul, ou tiré au dé posé (`cleDeDe(0, 'creancier')`) ; la demande du dé tant qu'il n'est pas tombé ; sans autre
 *  créancier, rien. ADE3 09 l.63 ; valeur maison (M24, #5481) */
function cederLaDette(get: Get, set: Set, ref: RefDeLieu, sorte: string, ancien: string, des: ReadonlyMap<string, number> | undefined, entree: (detail: Parameters<typeof entreeDeDonnee>[1]) => EntreeDuJournal[]): EntreeDuJournal[] | DemandeDe {
  const autres = (entreeDe('lieuxServices', sorte, catalogueDu(get()))?.creanciers ?? []).filter((c) => c !== ancien);
  if (!autres.length) return [];
  const cle = cleDeDe(0, 'creancier');
  const tire = autres.length === 1 ? 1 : des?.get(cle);
  if (tire === undefined) return { cle, spec: { n: 1, sides: autres.length }, libelle: t('op.creancierChange.de') };
  const creancier = garanti(autres[tire - 1], String(tire), 'créancier tiré');
  ecrireLesEntreprises(get, set, (es) => avecLEntreprise(es, ref, (x) => entrepriseCedee(x, creancier)));
  return entree({ nature: 'creancierChange', ancien, creancier });
}

/** Le modificateur `mod` du prochain jet de Météo du trajet terrestre en cours (`TravelPlan.prochaineMeteo`), servi à la
 *  Météo de l'Étape suivante. EDOC 08 l.230 */
function poserLaMeteoDuProchainJet(get: Get, set: Set, mod: number): [] {
  set({ travelPlan: { ...garanti(trajetTerrestre(get()), 'meteoDuProchainJet', 'trajet terrestre'), prochaineMeteo: { mod } } });
  return [];
}

/** Le dieu tiré par le dé posé (`des`, clé de `demandesDeDesDuMonde`) parmi les dieux de l'op ; ses ops jouées sur chaque
 *  héros visé voué à ce dieu (`priestCult`). CRB 046 l.9 */
function jouerLeTirageDeDivinite(get: Get, set: Set, o: Extract<GameOp, { op: 'tirageDeDivinite' }>, ctx: ContexteDuMonde): EntreeDuJournal[] {
  const [demande] = demandesDeDesDuMonde([o]);
  const dieu = o.dieux[ctx.des!.get(demande.cle)! - 1];
  const devots = ctx.heros().flatMap((id) => membreParId(get(), id) ?? []).filter((h) => !h.dead && priestCult(h) === dieu);
  for (const h of devots) jouerFlowEntier(applyEffects(get, set, [{ type: 'ops', on: 'heros', heroId: h.id, ops: o.ops, ...(ctx.label ? { label: ctx.label } : {}) }], undefined, undefined, { heroId: h.id, ...(ctx.source ? { source: ctx.source } : {}) }));
  return [entreeDeDonnee({ category: 'gods', id: dieu }, { nature: 'diviniteTiree', devots: devots.map(nomDe) })];
}

/** Les ops de `o` jouées sur chaque héros visé vivant quand le d100 posé (`des`, clé de `demandesDeDesDuMonde`) tombe à sa
 *  chance ou moins, ses ops `sinon` au-delà. Lustria 87 l.83 ; LSS 41 l.65 */
function jouerParChance(get: Get, set: Set, o: Extract<GameOp, { op: 'parChance' }>, ctx: ContexteDuMonde): [] {
  const [demande] = demandesDeDesDuMonde([o]);
  const ops = ctx.des!.get(demande.cle)! > o.chance ? o.sinon : o.ops;
  if (!ops?.length) return [];
  const vises = ctx.heros().flatMap((id) => membreParId(get(), id) ?? []).filter((h) => !h.dead);
  for (const h of vises) jouerFlowEntier(applyEffects(get, set, [{ type: 'ops', on: 'heros', heroId: h.id, ops, ...(ctx.label ? { label: ctx.label } : {}) }], undefined, undefined, { heroId: h.id, ...(ctx.source ? { source: ctx.source } : {}) }));
  return [];
}

/** Les lignes d'une op à dés tirés selon l'état (`DemandeDe`) : la demande s'ouvre à la porte dans la grappe de
 *  `ctx.groupe`, et l'op se rejoue à la chute du dé. */
function lignesOuDe(get: Get, set: Set, o: GameOp, ctx: ContexteDuMonde, r: EntreeDuJournal[] | DemandeDe): EntreeDuJournal[] {
  if (Array.isArray(r)) return r;
  ouvrirLeDeDuMonde(get, set, o, ctx, r, ctx.groupe);
  return [];
}

/** L'op `o` sur l'état du lieu du groupe. Lustria 87 l.11, l.15-47, l.75, l.91, l.127 */
function jouerLOpDesLieux(get: Get, set: Set, o: Extract<GameOp, { op: OpDesLieux['op'] }>, ctx: ContexteDuMonde): EntreeDuJournal[] {
  switch (o.op) {
    case 'detruireDesStructures': {
      const flow = choixDesDestructions(get(), o);
      if (!flow) return lignesOuDe(get, set, o, ctx, detruireDesStructures(get, set, o, ctx.des));
      jouerFlowEntier(runFlow(get, set, flow, ctx.label, { heroId: garanti(ctx.heros()[0], o.op, 'héros visé'), ...(ctx.source ? { source: ctx.source } : {}) }));
      return [];
    }
    case 'ravitaillementEnPlus': return ravitaillementEnPlus(get, set, o);
    case 'sinistreDesCoques': return lignesOuDe(get, set, o, ctx, sinistrerLesCoques(get, set, o.chance, ctx.des, sourceDuLot({ label: ctx.label })));
    case 'annoncerLaRuine': return poserAuLieu(get, set, 'ruinesAnnoncees');
    case 'bloquerLePort': return poserAuLieu(get, set, 'blocus');
    case 'renforcerLeGuet': return poserAuLieu(get, set, 'guetRenforce');
    case 'jungleQuiAvance': return jungleQuiAvance(get, set, o.deforestations);
    case 'defricher': return defricher(get, set);
  }
}

/** La valeur en jeu de chaque trait du lieu qu'une table ajoute à son dé (`modDuLieu`). DSLF 084 l.13-22 ; LDB 23 l.118 */
const TRAITS_DU_LIEU: Record<NonNullable<ReturnType<typeof findEffectTableById>['modDuLieu']>, (place: MapPlace, s: Jeu & CatalogueDeLaPartie) => number | undefined> = {
  presenceDuGuet,
  taille: (place, s) => tailleDuLieu(place, conditionCtxDe(s)),
};

/** Le dé `jet` d'une table qui ajoute le trait `modDuLieu` du lieu où se tient le héros `heroId` (`lieuDuHeros`), et, au Guet, un de plus
 *  là où celui de sa ville est renforcé (`EtatDeJeu.guetRenforce`), borné à ses rangées, la dernière quand une patrouille s'y
 *  tient (`patrouilleAuLieu`), la première à un lieu sans ce trait. DSLF 084 l.13-33 */
function auTraitDuLieu(s: Jeu & CatalogueDeLaPartie, table: ReturnType<typeof findEffectTableById>, heroId: string, jet: number): number {
  const lieu = lieuDuHeros(s, heroId)?.lieu;
  const { max } = table.entries[table.entries.length - 1];
  if (lieu === undefined || !table.modDuLieu || !s.worldMap) return jet;
  const auGuet = table.modDuLieu === 'presenceDuGuet';
  if (auGuet && patrouilleAuLieu(s, lieu)) return max;
  const place = placeById(s.worldMap, lieu);
  const trait = place && TRAITS_DU_LIEU[table.modDuLieu](place, s);
  if (trait === undefined) return table.entries[0].min;
  const { monde } = conditionCtxDe(s);
  const renforce = auGuet && !!monde && s.worldMap.places.some(({ id }) => s.guetRenforce[id] && memeVille(monde, id, lieu));
  return Math.max(table.entries[0].min, Math.min(jet + trait + (renforce ? 1 : 0), max));
}

/** Le tirage de `heroId` sur la table `tableId` : son dé (clé `cleDeDe(0, 'tirage')`) et la rangée de son total au trait du
 *  lieu (`auTraitDuLieu`), ou le dé qui manque, dit `libelle` ; celui qu'un effet lui laisse refaire (`relanceDeTable`), il le
 *  garde ou le relance, le second tient. Une table qui déclare son enjeu (`stake`), sans trait du lieu, se tire à sa fenêtre (`tableStep`), qui dit sa rangée. DSLF 022 l.11 */
function tirageAuLieu(get: Get, tableId: string, heroId: string, des: ContexteDuMonde['des'], libelle: (table: PlayerText) => PlayerText): { jet: number; rangee: ReturnType<typeof findEffectTableById>['entries'][number] } | DemandeDe {
  const cat = catalogueDu(get());
  const table = findEffectTableById(tableId, cat);
  const cle = cleDeDe(0, 'tirage');
  const jet = des?.get(cle);
  const enjeu = table.modDuLieu || !tableStepDef(tableId, cat) ? undefined : table.stake;
  const demande = (champ: string): DemandeDe => ({ cle: champ, spec: effectTableDie(tableId, cat), libelle: libelle(dataLabel(table.label)), ...(enjeu && { table: { tableId, mod: 0, enjeu: structuredClone(enjeu) } }) }); // #2097
  const tire = (face: number) => ({ jet: face, rangee: findTableEntry(table.entries, auTraitDuLieu(get(), table, heroId, face)) });
  if (jet === undefined) return demande(cle);
  const heros = membreParId(get(), heroId);
  if (!heros || !relanceDeTable(heros, tableId)) return tire(jet);
  const cleDeDecision = cleDeDe(0, 'decision');
  const decision = des?.get(cleDeDecision);
  if (decision === undefined) return { ...demande(cleDeDecision), decision: garanti(tire(jet).rangee.label, tableId, 'libellé de rangée') };
  if (decision === DECISION_DE_RELANCE.garder) return tire(jet);
  const second = des?.get(cleDeDe(0, 'relance'));
  return second === undefined ? demande(cleDeDe(0, 'relance')) : tire(second);
}

/** La table des experts d'un lieu. LDB 23 l.118-122 ; CRB 048 l.88-94 */
const TABLE_DES_EXPERTS = 'experts' satisfies IdsParEspace['tables.json'];

/** Le héros `heroId` connaît l'expert de l'op `o`, à la place du précédent : sa `personne`, nommée aux dés tombés
 *  (`expertNomme`), ou, sans elle, celui de la rangée tirée sur `TABLE_DES_EXPERTS` ; beau parleur sous `trompeur`.
 *  Rend les entrées du journal, ou le dé qui manque. LDB 23 l.118-126 ; CRB 048 l.88-90 ; LSS 41 l.85 ; #7589 */
function connaitreUnExpert(get: Get, set: Set, o: Extract<GameOp, { op: 'expertTrouve' }>, heroId: string, ctx: ContexteDuMonde): EntreeDuJournal[] | DemandeDe {
  const hero = membreParId(get(), heroId);
  if (!hero || hero.dead) return [];
  if (!o.personne) {
    const tirage = tirageAuLieu(get, TABLE_DES_EXPERTS, heroId, ctx.des, () => t('op.expertTrouve.de'));
    if ('cle' in tirage) return tirage;
    const ops = tirage.rangee.ops.map((x) => (o.trompeur && estOpDeLExpert(x) ? { ...x, trompeur: o.trompeur } : x));
    return [...jouerLaRangee(get, set, { ...tirage.rangee, ops }, [hero], 'chaqueHeros')];
  }
  const cat = catalogueDu(get());
  const { des, jets } = sourceAuxFaces(ctx.des ?? new Map());
  const expert = expertNomme(o.personne, heroId, des, cat);
  const du = jets().find((j) => !j.tombe);
  if (du) return { cle: du.cle, spec: du.spec, libelle: du.libelle };
  set(ecrireActeur(get(), heroId, (h) => ({ ...h, expertConnu: { ...expert, ...(o.trompeur && { trompeur: o.trompeur }) } })));
  return [entreeDeDonnee({ category: 'careers', id: expert.carriere.id }, { nature: 'expert', nom: nomDe(hero), expert: expert.nom, metier: metierDeLaPersonne(expert, expert.sex, cat) })];
}

/** UN tirage sur la table de l'op (son dé à la porte, son total au trait du lieu, `auTraitDuLieu`, clé `cleDeDe(0, 'tirage')`), puis les ops de la rangée tirée sur
 *  chaque porteur de la compagnie du héros visé (`on: 'porteurs'`) et sa conséquence pour elle (`PorteurDeLaRangee.referent`), ou la rangée entière jouée pour ce héros
 *  (`jouerLaRangee`) sous la cible `heros`, sans table sur celle de ses Événements (`tableDuHeros`), pour un autre participant vivant de l'interlude sous `autreHeros`, tiré au dé
 *  (clé `cleDeDe(0, 'autreHeros')`) quand ils sont plusieurs, rien quand il est seul. Lustria 87 l.51 ; ADE3 18 l.31 ;
 *  DSLF 060 l.27 ; MyEdO/game#7127 */
function jouerLeTirageCommun(get: Get, set: Set, o: Extract<GameOp, { op: 'tirageCommun' }>, ctx: ContexteDuMonde): EntreeDuJournal[] {
  const vise = garanti(ctx.heros()[0], o.op, 'héros visé');
  const autres = get().party.filter((h) => h.id !== vise && !h.dead && get().interlude?.perHero[h.id]);
  const cleDuHeros = cleDeDe(0, 'autreHeros');
  const rang = autres.length === 1 ? 1 : ctx.des?.get(cleDuHeros);
  if (o.target === 'autreHeros') {
    if (!autres.length) return [];
    if (rang === undefined) return lignesOuDe(get, set, o, ctx, { cle: cleDuHeros, spec: { n: 1, sides: autres.length }, libelle: t('op.tirageCommun.autreHeros.de') });
  }
  const heroId = o.target === 'autreHeros' ? garanti(autres[garanti(rang, o.op, 'rang tiré') - 1], o.op, 'autre héros tiré').id : vise;
  const tableId = o.table?.id ?? tableDuHeros(garanti(membreParId(get(), heroId), heroId, 'héros visé'), get());
  const tirage = tirageAuLieu(get, tableId, heroId, ctx.des, (table) => t('op.tirageCommun.de', { table }));
  if ('cle' in tirage) return lignesOuDe(get, set, o, ctx, tirage);
  const { jet, rangee } = tirage;
  if (o.target) for (const e of jouerLaRangee(get, set, rangee, [garanti(membreParId(get(), heroId), heroId, 'héros visé')], 'chaqueHeros')) get().ecrireAuJournal(e);
  else {
    jouerFlowEntier(applyEffects(get, set, [{ type: 'ops', on: 'porteurs', heroId, ops: rangee.ops, ...(ctx.label ? { label: ctx.label } : {}) }], undefined, undefined, { heroId, ...(ctx.source ? { source: ctx.source } : {}) }));
    jouerLaRangee(get, set, { ...rangee, ops: [] }, [garanti(membreParId(get(), heroId), heroId, 'héros visé')], { referent: heroId });
  }
  return [entreeDeDonnee({ category: 'effectTableRows', id: garanti(rangee.id, tableId, 'id de rangée') }, { nature: 'rangeeCommune', jet, libelle: dataLabel(garanti(rangee.label, tableId, 'libellé de rangée')) })];
}
