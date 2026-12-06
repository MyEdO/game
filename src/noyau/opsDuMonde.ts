/**
 * Ops du MONDE (`estOpDuMonde`, `engine/faitsDOp.ts`) : des ops que le noyau retire de la liste qui les porte, joue une
 * fois sur l'état du monde, ou sur les héros que la liste vise (`ContexteDuMonde.heros`), puis rend le reste à `applyOps`
 * (qui les laisse inertes). Composé par la feuille de scène `ops` (`noyau/combatEffects.ts`) et par la rangée d'une table
 * d'effets (`jouerLaRangee`, `noyau/rangeesDeTable.ts`) : le schéma n'ouvre aux ops du monde que les conteneurs que ces deux chemins
 * jouent (régime `opsDuMonde`, `data/schemas/grammaire/mecanique.ts`). Celles de la tenue, du déplacement et du trajet
 * terrestre en cours (`GESTES_DU_TRAJET`) se jouent sans référent.
 * MDG 15 l.245-247, l.253, l.256, l.259, l.263 ; LDB 22 ; LDB 75 l.11
 */
import type { Get, Set } from './flowTypes';
import type { Combatant } from '../engine/types';
import type { Referent } from '../engine/formule';
import type { RNG } from '../engine/dice';
import {
  demandesDeDesDuMonde,
  estOpDeLaBete,
  estOpDeLaBourseDuGroupe,
  estOpDePx,
  estOpDIntermede,
  estOpDeTirageDeDivinite,
  estOpDeLaTenue,
  estOpDeDeplacement,
  estOpDuMarche,
  estOpDuMonde,
  estOpDuPaiementEnObjets,
  estOpDuTrajet,
  resolveFormula,
  type GameOp,
  type NomDOpDuTrajet,
  type OpDuTrajet,
} from '../engine/ops';
import { entreeDeFait, faitDArgent, nomDeSource, sourceDuLot } from '../engine/faits';
import { entreeDeDonnee, type EntreeDuJournal } from '../engine/journal';
import { toBrass } from '../engine/money';
import { mouvementDeLaBourseDuGroupe, payerEnObjets, porteursDeLaCotisation } from './bourseFlow';
import { alterLeMarche } from './portFlow';
import { jouerLOpDIntermede } from './opsDIntermede';
import { jouerLOpDeLaBete } from './incidentsDeBetes';
import { applyEffects, jouerFlowEntier, ouvrirLeDeDuMonde } from './combatEffects';
import { priestCult } from '../engine/magic';
import { nomDe } from '../engine/nom';
import type { Jeu } from './etat';
import { jouerLOpDeLaTenue, refusDeLOpDeLaTenue } from './tenueFlow';
import { crediterLesPx } from './partyFlow';
import { referentAuGroupe } from './compagnies';
import { jouerLeDeplacement, refusDuDeplacement } from './lieuFlow';
import { t } from '../i18n';
import { ouvrirLActiviteSupplementaire } from './travelPostes';
import { tomberDansLEmbuscade } from './travelFlow';
import { garanti } from '../lib/garanti';

/** L'op du monde `o` demande-t-elle un référent (`ContexteDuMonde.referent`) ? Celles de la tenue, du déplacement et du
 *  trajet se jouent sans. */
export const exigeUnReferent = (o: GameOp): boolean => !(estOpDeLaTenue(o) || estOpDeDeplacement(o) || estOpDuTrajet(o));

/** Le trajet TERRESTRE en cours de `s`, celui dont chaque Étape tire sa Météo (`buildTravelDayCascade`, `noyau/travelFlow.ts`) ;
 *  `null` sans trajet, en mer ou au fleuve. EDOC 08 l.50 */
const trajetTerrestre = (s: Jeu) => (s.travelPlan && !s.travelPlan.sea && !s.travelPlan.river ? s.travelPlan : null);

type LigneDuMonde = string | EntreeDuJournal;

/** Le refus PUR d'une op du trajet sur l'état `s` (`null` : elle se joue) et son geste, qui se fie au refus. */
type GesteDuTrajet<N extends NomDOpDuTrajet> = {
  refus: (s: Jeu) => string | null;
  jouer: (get: Get, set: Set, o: Extract<GameOp, { op: N }>) => LigneDuMonde[];
};

/** Les ops du trajet terrestre en cours (`estOpDuTrajet`), chacune refusée hors de lui. EDOC 08 l.195, l.227, l.230 */
const GESTES_DU_TRAJET: { [N in NomDOpDuTrajet]: GesteDuTrajet<N> } = {
  meteoDuProchainJet: {
    refus: (s) => (trajetTerrestre(s) ? null : t('eff.meteoHorsDuTrajet')),
    jouer: (get, set, o) => poserLaMeteoDuProchainJet(get, set, o.mod),
  },
  activiteDeVoyageSupplementaire: {
    refus: (s) => (trajetTerrestre(s)?.stage ? null : t('eff.activiteSupplementaireHorsDEtape')),
    jouer: (get, set) => ouvrirLActiviteSupplementaire(get, set),
  },
  embuscadeDeRoute: {
    refus: (s) => (trajetTerrestre(s)?.land ? null : t('eff.embuscadeHorsDuTrajet')),
    jouer: (get, set) => {
      const { worldMap, travelPlan } = get();
      const plan = garanti(travelPlan, 'embuscadeDeRoute', 'trajet terrestre');
      const route = garanti(worldMap?.routes.find((r) => r.id === plan.routeId), plan.routeId, 'route du trajet');
      return tomberDansLEmbuscade(get, set, route, garanti(plan.land, plan.routeId, 'journée du trajet').destLabel);
    },
  },
};

/** Le geste de l'op du trajet `o` : la table indexée par son nom. */
const gesteDuTrajet = <N extends NomDOpDuTrajet>(o: { op: N }): GesteDuTrajet<N> => GESTES_DU_TRAJET[o.op];

/** Le refus PUR de l'op du monde `o` sur l'état `s`, déclaré par sa famille ; `null` : elle se joue. */
export const refusDOpDuMonde = (s: Jeu, o: GameOp): string | null =>
  (estOpDeLaTenue(o) ? refusDeLOpDeLaTenue(o, s)
    : estOpDeDeplacement(o) ? refusDuDeplacement(o, s)
      : estOpDuTrajet(o) ? gesteDuTrajet(o).refus(s) : null);

/** Ce que l'appelant sait de la liste qui porte les ops : son libellé, son dé, le référent de ses quantités, les héros
 *  qu'elle vise, la rangée de table qui l'a tirée (`source`, id stable), s'il en est une, la bête liée de l'étape qui la
 *  joue (`bete`, UID de possession) que lisent les ops de la bête, et les dés déjà tombés à la porte pour ses ops (`des`,
 *  par `cleDeDe`). */
export interface ContexteDuMonde {
  label?: string;
  rng: RNG;
  referent: (op: GameOp) => Referent | Combatant | undefined;
  heros: () => readonly string[];
  source?: string;
  bete?: string;
  des?: ReadonlyMap<string, number>;
}

/** Joue les ops du MONDE de `ops`, une fois chacune, et rend le reste (à appliquer aux cibles) et les lignes du journal.
 *  Une op qui demande un dé à la porte (`demandesDeDesDuMonde`) non encore tombé l'ouvre (`ouvrirLeDeDuMonde`) et se
 *  joue à sa chute. #1508 */
export function jouerLesOpsDuMonde(get: Get, set: Set, ops: readonly GameOp[], ctx: ContexteDuMonde): { reste: GameOp[]; lignes: LigneDuMonde[] } {
  const lignes = ops.filter(estOpDuMonde).flatMap((o) => {
    if (estOpDeLaTenue(o)) return jouerLOpDeLaTenue(get, set, o);
    if (estOpDeDeplacement(o)) return jouerLeDeplacement(get, set, o);
    if (estOpDuTrajet(o)) return jouerLOpDuTrajet(get, set, o);
    const ref = ctx.referent(o);
    if (!ref) return [];
    const demande = demandesDeDesDuMonde([o]).find((d) => !ctx.des?.has(d.cle));
    if (demande) { ouvrirLeDeDuMonde(set, o, ctx, demande); return []; }
    return jouerLOpDuMonde(get, set, o, ctx, ref);
  });
  return { reste: ops.filter((o) => !estOpDuMonde(o)), lignes };
}

function jouerLOpDuMonde(get: Get, set: Set, o: GameOp, ctx: ContexteDuMonde, ref: Referent | Combatant): LigneDuMonde[] {
  if (estOpDeTirageDeDivinite(o)) return jouerLeTirageDeDivinite(get, set, o, ctx);
  if (estOpDeLaBete(o)) return jouerLOpDeLaBete(get, set, o, ctx.heros(), ctx.source, ctx.bete);
  if (estOpDIntermede(o)) return jouerLOpDIntermede(get, set, o, ctx.heros(), ctx.source);
  if (estOpDePx(o)) return crediterLesPx(get, set, ctx.heros(), (h) => resolveFormula(o.amount, referentAuGroupe(get(), h), ctx.rng), sourceDuLot({ label: ctx.label }));
  if (estOpDuMarche(o)) {
    return alterLeMarche(get, set, o, nomDeSource({ label: ctx.label }), (f) => Math.max(0, Math.round(resolveFormula(f, ref, ctx.rng))), ctx.rng);
  }
  if (estOpDuPaiementEnObjets(o)) return [payerEnObjets(get, set, o.objet.id, o.count, o.portee)];
  if (!estOpDeLaBourseDuGroupe(o)) return [];
  const portee = o.groupe === 'compagnie' ? o.groupe : undefined;
  const montant = Math.round(resolveFormula(o.montant.brass, ref, ctx.rng));
  const porteurs = porteursDeLaCotisation(get(), portee);
  const allocation = mouvementDeLaBourseDuGroupe(get, set, montant, portee);
  return porteurs.flatMap((heros) => Object.prototype.hasOwnProperty.call(allocation, heros.id)
    ? [entreeDeFait(heros, faitDArgent(heros, Math.sign(montant) * toBrass(allocation[heros.id])), sourceDuLot({ label: ctx.label }))]
    : []);
}

/** L'op du trajet `o`, jouée si son refus ne la retient pas. */
function jouerLOpDuTrajet(get: Get, set: Set, o: OpDuTrajet): LigneDuMonde[] {
  const geste = gesteDuTrajet(o);
  return geste.refus(get()) === null ? geste.jouer(get, set, o) : [];
}

/** Le modificateur `mod` du prochain jet de Météo du trajet terrestre en cours (`TravelPlan.prochaineMeteo`), servi à la
 *  Météo de l'Étape suivante. EDOC 08 l.230 */
function poserLaMeteoDuProchainJet(get: Get, set: Set, mod: number): [] {
  set({ travelPlan: { ...garanti(get().travelPlan, 'meteoDuProchainJet', 'trajet terrestre'), prochaineMeteo: { mod } } });
  return [];
}

/** Le dieu tiré par le dé posé (`des`, clé de `demandesDeDesDuMonde`) parmi les dieux de l'op ; ses ops jouées sur chaque
 *  héros visé voué à ce dieu (`priestCult`). CRB 046 l.9 */
function jouerLeTirageDeDivinite(get: Get, set: Set, o: Extract<GameOp, { op: 'tirageDeDivinite' }>, ctx: ContexteDuMonde): EntreeDuJournal[] {
  const [demande] = demandesDeDesDuMonde([o]);
  const dieu = o.dieux[ctx.des!.get(demande.cle)! - 1];
  const devots = get().party.filter((h) => !h.dead && ctx.heros().includes(h.id) && priestCult(h) === dieu);
  for (const h of devots) jouerFlowEntier(applyEffects(get, set, [{ type: 'ops', on: 'heros', heroId: h.id, ops: o.ops, ...(ctx.label ? { label: ctx.label } : {}) }], undefined, undefined, { heroId: h.id, ...(ctx.source ? { source: ctx.source } : {}) }));
  return [entreeDeDonnee({ category: 'gods', id: dieu }, { nature: 'diviniteTiree', devots: devots.map(nomDe) })];
}
