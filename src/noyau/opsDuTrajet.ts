/**
 * Ops du TRAJET en cours (`estOpDuTrajet`, `engine/famillesDOps.ts`) : le refus et le geste de chacune (`GESTES_DU_TRAJET`),
 * que `jouerLesOpsDuMonde` et `refusDOpDuMonde` composent (`noyau/opsDuMonde.ts`).
 */
import { prendreDuRetard, prendreLeRetardDesEtapes } from './avanceeDuTrajet';
import { perdreDesHeures } from './perilsDuFleuve';
import { ouvrirAuSlotLibre } from './piloteDeCascade';
import { accueilDuMonde } from './sequenceOuverte';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import type { IdDeCompagnie } from './designations';
import type { Get, Set } from './flowTypes';
import type { Combatant } from '../engine/types';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { cleDeDe } from '../engine/faitsDOp';
import type { OpDuTrajet } from '../engine/famillesDOps';
import { nomDeSource, sourceDuLot } from '../engine/faits';
import {
  entreeDeDonnee,
  entreeDeRefus,
  entreeDeSansObjet,
  type EntreeDuJournal,
  entreeDeJalon,
} from '../engine/journal';
import { betesDuHeros, betesEnSelle } from '../engine/mountTravel';
import { profilDeLaBete } from '../engine/possession';
import type { CodexTarget } from '../engine/ruleRefs';
import { refDuDegre } from '../engine/ciel';
import { catalogueDu } from '../engine/catalogueDu';
import { effetActif } from '../engine/conditions';
import { EFFET_ANIMAL_SOUFFRANT } from '../engine/effetsActifs';
import { SIZE_ORDER, tailleCourante } from '../engine/size';
import { lieuFragile, risquerLeLieu } from './integrite';
import { possessionLabel, type Possession } from '../engine/possession';
import { dataLabel } from '../data/schemas/dataLabel';
import { detruireLaPossession } from './possessionsFlow';
import { betesHorsRencontre, possessionEnJeu } from './monde/combatants';
import { jouerLeFlowDeLaCompagnie } from './effets/effets';
import { MAIN_RENDUE } from './effets/marche';
import { ouvrirLeDeDuMonde, applyLeafOps, opsDeLEtape } from './effets/ops';
import { ouvrirLeTestDeChacun, ouvrirLeTestEtenduDuGroupe } from './effets/testEtendu';
import { nomDe } from '../engine/nom';
import { slBonus, resolveFormula } from '../engine/formule';
import { startGroundPursuit } from './pursuitFlow';
import type { Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { libelleDeLaCible, refLabel } from '../data/schemas/catalogue/libelles';
import { choiceStep } from './rollSeam';
import { pushStep, type CascadeApplier } from './cascade';
import { effectifDesVoyageurs, membreParId } from './compagnies';
import { t } from '../i18n';
import { gaterLesVivres, ouvrirLeTestDExposition } from './travelPostes';
import { ouvrirLActiviteSupplementaire, perdreDesRations } from './campDuTrajet';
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
import { abandonnerLaCargaison } from './carriers';
import { aCoule } from './voyageEnMer/coque';
import { garderPourLaVictoire, tomberDansLEmbuscade } from './travelFlow';
import { entreeDeLaBande } from './bandeDeRencontre';
import { faireSurvenirLaBande } from './bandeEnScene';
import { garanti } from '../lib/garanti';
import { touchActors } from './combatOrParty';
import { attaquerLaCompagnie, garderPourLaVictoireDuTour } from './tourDeCampagne/assaillants';
import type { ContexteDuMonde, EtatDuRefus } from './opsDuMonde';

/** Le trajet TERRESTRE en cours de `s`, celui dont chaque Étape tire sa Météo (`buildTravelDayCascade`, `noyau/travelFlow.ts`) ;
 *  `null` sans trajet, en mer, au fleuve ou en vol. EDOC 052 l.5 */
const trajetTerrestre = (s: Jeu) => (s.travelPlan && !s.travelPlan.sea && !s.travelPlan.river && !s.travelPlan.air ? s.travelPlan : null);

/** Le trajet terrestre en cours des voyageurs du héros `porteurId`, du groupe sans porteur. */
function trajetDuPorteur(s: Jeu, porteurId: string | undefined): TrajetDEtape | null | undefined {
  const voyageurs = porteurId === undefined ? 'groupe' : voyageursDuHeros(s, porteurId);
  return voyageurs === 'groupe' ? trajetTerrestre(s) : trajetDEtape(s, voyageurs);
}

/** La journée de route ou de fleuve du groupe se joue-t-elle ? */
const journeeDuGroupe = (s: Jeu): boolean => !!(trajetTerrestre(s)?.land ?? s.travelPlan?.river?.day);

/** La compagnie du héros `porteurId` en marche au tour de campagne ; `undefined` sans trajet du tour. */
function compagnieEnMarche(s: Jeu, porteurId: string | undefined): IdDeCompagnie | undefined {
  const voyageurs = porteurId === undefined ? 'groupe' : voyageursDuHeros(s, porteurId);
  return voyageurs !== 'groupe' && s.tourDeCampagne?.trajets[voyageurs.compagnie] ? voyageurs.compagnie : undefined;
}

/** Le refus PUR d'une op du trajet sur l'état `s`, portée par le héros `porteurId` (`null` : elle se joue) et son geste, qui se fie au refus. */
type GesteDuTrajet<N extends OpDuTrajet['op']> = {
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
 *  jour (`rangeeDeRencontreDuJour`). EDOC 054 l.54 ; Lustria 83 l.56 */
const causeDeLaFuite = (s: Jeu & CatalogueDeLaPartie, o: Extract<GameOp, { op: 'montureEnFuite' }>, porteurId: string | undefined): CodexTarget =>
  (o.auTrait
    ? refDuDegre('temps', garanti(trajetDuPorteur(s, porteurId)?.stage, o.op, 'Étape en cours').weather)
    : garanti(rangeeDeRencontreDuJour(s), o.op, 'rangée de Rencontre du jour'));

/** Écrit la bête en fuite `montureEnFuite` du trajet des voyageurs du héros `heroId`, ou l'efface. */
const ecrireLaBeteEnFuite = (get: Get, set: Set, heroId: string, montureEnFuite: TrajetDEtape['montureEnFuite']): void =>
  ecrireLEtatDEtape(set, voyageursDuHeros(get(), heroId), (e) => ({ ...e, montureEnFuite }));

/** Le trajet où s'enfuit la bête de l'op `o` : celui des voyageurs du porteur pour la sienne (`auTrait`), sinon celui du groupe. */
const trajetDeLaBete = (s: Jeu, o: Extract<GameOp, { op: 'montureEnFuite' }>, porteurId: string | undefined) => (o.auTrait ? trajetDuPorteur(s, porteurId) : trajetTerrestre(s));

/** Le premier voyageur que vise la liste de `ctx`, dont les voyageurs sont ceux de l'op `o`. */
const voyageurVise = (ctx: ContexteDuMonde, o: GameOp): string => garanti(ctx.heros()[0], o.op, 'voyageur du trajet');

/** Les ops du trajet en cours (`estOpDuTrajet`), chacune refusée hors de lui. EDOC 050 l.9, EDOC 054 l.16, l.48, l.51,
 *  l.54 ; LDB 51 l.215 ; Lustria 83 l.119 ; SYL 09 l.135-137 ; DSLF 118 l.48 */
const GESTES_DU_TRAJET: { [N in OpDuTrajet['op']]: GesteDuTrajet<N> } = {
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
      const trajet = trajetDEtape(s, porteurId === undefined ? 'groupe' : voyageursDuHeros(s, porteurId));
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
    jouer: (get, set, o, ctx) => {
      const voyageurs = voyageursDuHeros(get(), voyageurVise(ctx, o)), source = sourceDuLot(ctx.label ? { label: ctx.label } : {});
      if (o.count === undefined && !o.parDR && !o.toutLeCru) return gaterLesVivres(get, set, voyageurs, source);
      return [...perdreDesRations(get, set, voyageurs, { n: o.toutLeCru ? Infinity : (o.count ?? 0) + slBonus(ctx, o.parDR), toutLeCru: !!o.toutLeCru }, source)];
    },
  },
  activiteDeVoyageSupplementaire: {
    refus: (s) => (trajetTerrestre(s)?.stage ? null : { motif: 'horsDEtape' }),
    jouer: (get, set) => ouvrirLActiviteSupplementaire(get, set),
  },
  embuscadeDeRoute: {
    refus: (s, o, porteurId) => (journeeDuGroupe(s) || compagnieEnMarche(s, porteurId) || (o.bande && s.scene && entreeDeLaBande(s.scene, s.partyPos)) ? null : { motif: 'horsDeLaJournee' }),
    jouer: (get, set, o, ctx) => {
      const referent = () => garanti(ctx.referent(o), o.op, 'référent de la bande');
      const bande = o.bande?.map(({ id, count, gabarits }) => ({ profil: id, effectif: Math.round(resolveFormula(count, referent())), ...(gabarits && { gabarits: structuredClone(gabarits) }) })); // #2097
      const compagnie = compagnieEnMarche(get(), ctx.heros()[0]);
      if (compagnie !== undefined) return attaquerLaCompagnie(get, set, compagnie, bande, o.surpris);
      if (!journeeDuGroupe(get())) {
        faireSurvenirLaBande(get, set, garanti(bande, o.op, 'bande de la scène'), o.surpris);
        return [];
      }
      const { worldMap, travelPlan } = get();
      const plan = garanti(travelPlan, 'embuscadeDeRoute', 'trajet du groupe');
      const route = garanti(worldMap?.routes.find((r) => r.id === plan.routeId), plan.routeId, 'route du trajet');
      return tomberDansLEmbuscade(get, set, route, o.surpris, bande && { bande });
    },
  },
  perilDuLieu: {
    refus: (s, _o, porteurId) => (porteurId !== undefined && lieuFragile(s, porteurId) ? null : { motif: 'lieuSansIntegrite' }),
    jouer: (get, set, o, ctx) => {
      const auteur = garanti(membreParId(get(), garanti(ctx.heros()[0], 'perilDuLieu', 'héros visé')), 'perilDuLieu', 'héros visé');
      risquerLeLieu(get, set, auteur, { actes: [o.acte], taille: tailleCourante(auteur) }, o.plus);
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
    refus: (s, o) => (s.travelPlan?.river && !aCoule(s) && (o.peril || s.travelPlan.river.day?.ecueil) ? null : { motif: 'horsDeLaDescente' }),
    jouer: (get, set, o) => subirLePeril(get, set, o),
  },
  cederLaCargaison: {
    refus: (s) => (s.travelPlan ? null : { motif: 'horsDuTrajet' }),
    jouer: (get, set, _o, ctx) => abandonnerLaCargaison(get, set, sourceDuLot(ctx.label ? { label: ctx.label } : {})),
  },
  jourDeRetard: {
    refus: (s, o, porteurId) => (journeeDuGroupe(s) || (o.heures === undefined && compagnieEnMarche(s, porteurId)) ? null : { motif: 'horsDeLaJournee' }),
    jouer: (get, set, o, ctx) => {
      const compagnie = compagnieEnMarche(get(), ctx.heros()[0]);
      if (compagnie === undefined) return get().travelPlan!.river ? perdreDesHeures(get, set, o.heures) : prendreDuRetard(get, set, o.heures);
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
      if (effetActif(bete, EFFET_ANIMAL_SOUFFRANT)) return detruireLaPossession(get, set, bete.id, { libelle: refLabel('maladies', o.disease, undefined, catalogueDu(get())) }, { genre: 'maladie', maladieId: o.disease.id });
      const issue = applyLeafOps(get, set, bete, { type: 'ops', ops: [{ op: 'effetDurable', effet: EFFET_ANIMAL_SOUFFRANT, sansEcheance: true }, ...(o.soignee ? [] : [{ op: 'contractDisease' as const, disease: o.disease }])], ...(ctx.label ? { label: ctx.label } : {}) }, { idNeuf: get().forgerUnId, auteurId: null });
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
      const { applique } = jouerLeFlowDeLaCompagnie(get, set, referent, flow, nomDeSource(ctx));
      return [...applique];
    },
  },
  testEtenduEnRoute: {
    refus: (s, _o, porteurId) => (trajetDuPorteur(s, porteurId) ? null : { motif: 'horsDuTrajet' }),
    jouer: (get, _set, o, ctx) => {
      const heroId = porteurDuTrajet(ctx);
      if (heroId === undefined) return [];
      const { op: _op, reussite, maladresse, ...test } = structuredClone(o); // #2097
      const groupe = effectifDesVoyageurs(get(), voyageursDuHeros(get(), heroId)).filter((h) => !h.dead);
      const refus = ouvrirLeTestEtenduDuGroupe(get, { type: 'extendedTest', ...test }, {
        groupe, ...(maladresse ? { maladresse } : {}),
        outcome: { kind: 'suiteDuMeneur', meta: { onSuccess: reussite, flowPorteur: { heroId, pourSaCompagnie: true } } },
      });
      return refus ? [entreeDeRefus(refus)] : [];
    },
  },
  testEtenduDeChacun: {
    refus: (s) => (s.battle ? { motif: 'batailleEnCours' } : null),
    jouer: (get, _set, o, ctx) => {
      ouvrirLeTestDeChacun(get, o, ctx.heros());
      return [];
    },
  },
  enfoncerEnRoute: {
    refus: (s, _o, porteurId) => (trajetDuPorteur(s, porteurId) ? null : { motif: 'horsDuTrajet' }),
    jouer: (get, _set, o, ctx) => {
      const referent = porteurDuTrajet(ctx);
      if (referent === undefined) return [];
      const { label, BE, B, reussite } = structuredClone(o); // #2097
      const heroIds = effectifDesVoyageurs(get(), voyageursDuHeros(get(), referent)).filter((h) => !h.dead).map((h) => h.id);
      get().enfoncerLaPorte({ label, BE, B, heroIds, reussite: { flow: reussite, label, referent } });
      return [];
    },
  },
  cederUneBete: {
    refus: (s, _o, porteurId) => (trajetDuPorteur(s, porteurId) ? null : { motif: 'horsDuTrajet' }),
    jouer: (get, set, o, ctx) => {
      const porteurId = porteurDuTrajet(ctx);
      const referent = porteurId === undefined ? undefined : membreParId(get(), porteurId);
      const betes = betesACeder(get(), o, porteurId);
      if (!referent || !betes.length) return [...jouerLeFlowDeLaCompagnie(get, set, referent, structuredClone(o.sinon), nomDeSource(ctx)).applique]; // #2097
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
  finDeLaFuite: {
    refus: (s, _o, porteurId) => (beteEnFuite(s, porteurId) ? null : { motif: 'sansBeteEnFuite' }),
    jouer: (get, set, o, ctx) => {
      const heroId = voyageurVise(ctx, o);
      const bete = garanti(beteEnFuite(get(), heroId), o.op, 'bête en fuite');
      const { cause } = garanti(trajetDuPorteur(get(), heroId)?.montureEnFuite, o.op, 'bête en fuite');
      const applique = o.issue === 'retrouvee' ? [] : detruireLaPossession(get, set, bete.uid, { libelle: libelleDeLaCible(cause, catalogueDu(get())) });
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
export const porteurDuTrajet = (ctx: ContexteDuMonde): string | undefined => ctx.porteur ?? ctx.heros()[0];

/** Le geste de l'op du trajet `o` : la table indexée par son nom. */
export const gesteDuTrajet = <N extends OpDuTrajet['op']>(o: { op: N }): GesteDuTrajet<N> => GESTES_DU_TRAJET[o.op];

/** Le modificateur `mod` du prochain jet de Météo du trajet terrestre en cours (`TravelPlan.prochaineMeteo`), servi à la
 *  Météo de l'Étape suivante. EDOC 054 l.51 */
function poserLaMeteoDuProchainJet(get: Get, set: Set, mod: number): [] {
  set({ travelPlan: { ...garanti(trajetTerrestre(get()), 'meteoDuProchainJet', 'trajet terrestre'), prochaineMeteo: { mod } } });
  return [];
}
