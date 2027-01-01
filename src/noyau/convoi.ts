/**
 * LES CONVOIS (MyEdO/game#7625) : la cargaison qu'une compagnie s'est engagée à livrer, un objectif qui demande des objets
 * à un lieu ; ce qu'elle pèse et ce qu'elle vaut ; les bras et l'escorte qu'elle demande, recrutés comme tout poste de la
 * route ; et sa charge répartie entre les sacs. Le joueur, l'IA et ceux qui guettent la route la lisent d'ici.
 */
import { nombreDInscrits } from './registresDuBord';
import { hasSkillAdvance } from '../engine/skills';
import {
  activitiesFor,
} from '../engine/activities';
import { type ActivityDef, testsDeLActivite } from '../engine/equipageDEtape';
import { catalogueDu } from '../engine/catalogueDu';
import { encDeLObjet } from '../engine/qualities/dispatch';
import { maxEncumbrance, totalEncumbrance } from '../engine/items/charge';
import { valeurDeLObjet } from '../engine/items/inventaire';
import { cargoTotalEnc, carrierFreeEnc, valeurDeLaCargaison, type CargoLot } from '../engine/cargo';
import type { Combatant, ItemInstance } from '../engine/types';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import type { ConditionCondCtx } from '../data/schemas/grammaire/campagne';
import { refDeLieuDe } from '../data/schemas/grammaire/lieu';
import type { IdDeLieu } from '../lib/idDeLieu';
import { bulkCarriers, landBulkCarriers, partyLandPossessions, porteurAQuai } from './carriers';
import { bateauxAQuai } from './bateauDuVoyage';
import { membresDebout, porteurDeLaCompagnie, vueDeLaCompagnie } from './compagnies';
import type { IdDeCompagnie } from './designations';
import type { Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { objectifsEnCours } from './partyFlow';
import type { DonDeSac } from './partageDesSacs';
import { donsDesTropCharges } from './repartitionDeLaCharge';
import { effectifNominal } from './shipCrew';

/** Une livraison : `nombre` unités de l'objet `objet` à porter au lieu `vers`. */
export interface Livraison { objet: string; nombre: number; vers: IdDeLieu }

/** La livraison que demande la Condition `quand` d'un objectif : détenir des objets à un lieu ; `undefined` pour toute autre. PUR. */
export function livraisonDe(quand: ConditionCondCtx | undefined): Livraison | undefined {
  if (quand?.kind !== 'all') return undefined;
  const objet = quand.of.find((c) => c.kind === 'hasItem');
  const position = quand.of.find((c) => c.kind === 'position');
  return objet?.objet && position ? { objet: objet.objet.id, nombre: objet.count ?? 1, vers: refDeLieuDe(position.lieu).lieu } : undefined;
}

/** Les livraisons en cours de la compagnie `id`. PUR. */
export const livraisonsDe = (s: Jeu, id: IdDeCompagnie): Livraison[] =>
  objectifsEnCours(s, porteurDeLaCompagnie(s, id)).flatMap(({ objectif }) => livraisonDe(objectif.when) ?? []);

/** Un ballot à livrer, et qui le porte. */
export interface Ballot { de: Combatant; objet: ItemInstance }

/** Les ballots des `livraisons` que portent les `membres` : de chaque objet, le nombre demandé, ceux que nul ne porte équipés d'abord. PUR. */
export function ballotsDe(membres: readonly Combatant[], livraisons: readonly Livraison[]): Ballot[] {
  return [...new Set(livraisons.map(({ objet }) => objet))].flatMap((id) => {
    const demandes = livraisons.reduce((n, { objet, nombre }) => (objet === id ? n + nombre : n), 0);
    const portes = membres.flatMap((de) => (de.items ?? []).filter((i) => i.trappingId === id).map((objet): Ballot => ({ de, objet })))
      .sort((a, b) => Number(!!a.objet.equipped) - Number(!!b.objet.equipped));
    return portes.filter((_, rang) => portes.slice(0, rang).reduce((n, { objet }) => n + (objet.qty ?? 1), 0) < demandes);
  });
}

/** Les lots de vrac que la compagnie `id` transporte : par terre (`landBulkCarriers`), et `aFlot`, en cale (`bulkCarriers`).
 *  PUR. MSRC 40 l.138 */
export const lotsDe = (s: Jeu, id: IdDeCompagnie, cat: Catalogue, aFlot = false): CargoLot[] =>
  (aFlot ? bulkCarriers : landBulkCarriers)(vueDeLaCompagnie(s, id), cat).flatMap((c) => c.cargo);

/** Les véhicules chargés de la compagnie `id` : ceux qu'un attelage tire (`atteles`), les porteurs que demandent les autres
 *  (`porteurs`), et ce que leur poids et leur charge leur pèsent (`charge`). PUR. EDOC 044 l.50-68 */
function vehiculesCharges(s: Jeu, id: IdDeCompagnie, cat: Catalogue): { atteles: number; porteurs: number; charge: number } {
  const total = { atteles: 0, porteurs: 0, charge: 0 };
  for (const p of partyLandPossessions(vueDeLaCompagnie(s, id))) {
    if (p.nature !== 'vehicule' || !p.cargo?.length) continue;
    const fiche = entreeDe('vehicles', p.vehicleId, cat);
    if (fiche?.traction?.par !== 'porteurs') { total.atteles++; continue; }
    total.porteurs += fiche.traction.min;
    total.charge += fiche.traction.part * ((fiche.enc ?? 0) + cargoTotalEnc(p.cargo));
  }
  return total;
}

/** Les mains d'Équipage que demande encore la coque chargée de la compagnie `id`, ses inscrits déduits ; 0 sans cale
 *  chargée. PUR. MDG 54 l.21 */
function equipageManquant(s: Jeu, id: IdDeCompagnie, cat: Catalogue): number {
  const { vessel } = vueDeLaCompagnie(s, id);
  return vessel?.cargo?.length ? Math.max(0, effectifNominal(vessel, cat) - nombreDInscrits(vessel)) : 0;
}

/** La place libre de la cale où la compagnie `id` charge ses ballots, la plus grande de celles qu'elle a à quai (`bateauxAQuai`) : elle ne part que sur un
 *  navire. PUR. MDG 54 l.21-37 */
const placeEnCale = (s: Jeu, id: IdDeCompagnie, cat: Catalogue): number =>
  Math.max(0, ...bateauxAQuai(s, id).map((p) => carrierFreeEnc(porteurAQuai(vueDeLaCompagnie(s, id), p, cat))));

/** La cargaison d'une compagnie, ses ballots à livrer et ses lots de vrac : son Encombrement, dans un sac ou non, sa valeur en sous de cuivre,
 *  les lieux qui attendent ses ballots, ce que ceux-ci et ses véhicules à porteurs font dépasser de la place de tous les
 *  sacs ensemble, et à flot de sa cale (`excedent`), les bras qui manquent à ces véhicules (`porteurs`), ceux que ses lots chargent et qu'un
 *  attelage tire, et l'équipage que demande sa cale. */
export interface Cargaison { enc: number; valeur: number; vers: IdDeLieu[]; excedent: number; porteurs: number; vehicules: number; equipage: number }

/** La cargaison que la compagnie `id` emmène, sa cale comprise quand elle part `aFlot` ; `null` sans rien à livrer. PUR.
 *  LDB 61 l.5 */
export function cargaisonDe(s: Jeu & Partial<CatalogueDeLaPartie>, id: IdDeCompagnie, aFlot = false): Cargaison | null {
  const livraisons = livraisonsDe(s, id);
  const cat = catalogueDu(s);
  const membres = membresDebout(s, id);
  const ballots = ballotsDe(membres, livraisons).map(({ objet }) => objet);
  const lots = lotsDe(s, id, cat, aFlot);
  if (!ballots.length && !lots.length) return null;
  const { atteles, porteurs, charge } = vehiculesCharges(s, id, cat);
  return {
    enc: ballots.reduce((n, i) => n + encDeLObjet(i, cat), 0) + cargoTotalEnc(lots),
    valeur: Math.round(ballots.reduce((n, i) => n + valeurDeLObjet(i, cat), 0)) + valeurDeLaCargaison(lots),
    vers: ballots.length ? [...new Set(livraisons.map(({ vers }) => vers))] : [],
    excedent: ballots.length || charge ? Math.max(0, membres.reduce((n, h) => n + totalEncumbrance(h, cat) - maxEncumbrance(h, cat), charge) - (aFlot ? placeEnCale(s, id, cat) : 0)) : 0,
    porteurs: Math.max(0, porteurs - membres.length),
    vehicules: atteles,
    equipage: aFlot ? equipageManquant(s, id, cat) : 0,
  };
}

/** Un besoin d'un convoi : l'Activité de son poste, ceux qu'il lui faut et ceux de la compagnie qui le tiennent. */
export interface BesoinDuConvoi { def: ActivityDef; requis: number; qui: Combatant[] }

/** Combien de personnes un poste de convoi demande à la cargaison `c`, selon ce qu'il mesure : une par part de son excédent,
 *  ou les bras qui manquent à ses véhicules à porteurs ; une par véhicule attelé et chargé ; une par main d'Équipage ; à la racine de sa valeur, une pour une part, deux pour quatre, trois pour neuf. */
const REQUIS: Record<NonNullable<ActivityDef['convoi']>['mesure'], (c: Cargaison, part: number) => number> = {
  excedent: (c, part) => Math.max(c.porteurs, Math.ceil(c.excedent / part)),
  vehicules: (c, part) => Math.ceil(c.vehicules / part),
  equipage: (c, part) => Math.ceil(c.equipage / part),
  valeur: (c, part) => Math.ceil(Math.sqrt(c.valeur / part)),
};

/** Ce que demande la cargaison `c` portée par `membres`, poste après poste (contexte `convoi`, `REQUIS`), et ceux d'entre eux
 *  qui le tiennent : qui a appris la Compétence de son Test ; à flot, tout l'équipage pour l'escorte ; personne pour l'excédent, que tous les sacs
 *  laissent. PUR. LDB 75 l.17-23 ; valeur maison MyEdO/game#8024 */
export const besoinsDeLaCargaison = (c: Cargaison, membres: readonly Combatant[], cat: Catalogue, aFlot = false): BesoinDuConvoi[] =>
  activitiesFor('convoi', cat).flatMap((def): BesoinDuConvoi[] => {
    if (!def.convoi) return [];
    const { mesure, part } = def.convoi;
    const requis = REQUIS[mesure](c, part);
    const qui = mesure === 'excedent' ? [] : aFlot && mesure === 'valeur' ? [...membres] : membres.filter((h) => testsDeLActivite(def).some(({ skill }) => skill && hasSkillAdvance(h, skill, cat)));
    return requis > 0 ? [{ def, requis, qui }] : [];
  });

/** Les besoins du convoi que la compagnie `id` emmène, sa cale comprise `aFlot` (`besoinsDeLaCargaison`) ; aucun sans
 *  cargaison. PUR. MyEdO/game#7625 */
export function besoinsDuConvoi(s: Jeu & Partial<CatalogueDeLaPartie>, id: IdDeCompagnie, aFlot = false): BesoinDuConvoi[] {
  const c = cargaisonDe(s, id, aFlot);
  return c ? besoinsDeLaCargaison(c, membresDebout(s, id), catalogueDu(s), aFlot) : [];
}

/** L'Encombrement que la compagnie `id` porterait encore sans qu'un de ses membres dépasse le sien. PUR. LDB 61 l.5 */
export function placeDansLesSacs(s: Jeu & Partial<CatalogueDeLaPartie>, id: IdDeCompagnie): number {
  const cat = catalogueDu(s);
  return membresDebout(s, id).reduce((n, h) => n + Math.max(0, maxEncumbrance(h, cat) - totalEncumbrance(h, cat)), 0);
}

/** Les dons qui répartissent la cargaison de la compagnie `id` : les ballots des membres trop chargés à qui a de la place
 *  (`donsDesTropCharges`). PUR. LDB 61 l.5 */
export function donsDeLaCargaison(s: Jeu & Partial<CatalogueDeLaPartie>, id: IdDeCompagnie): DonDeSac[] {
  const membres = membresDebout(s, id);
  const ballots = ballotsDe(membres, livraisonsDe(s, id));
  return donsDesTropCharges(membres, catalogueDu(s), (h) => ballots.flatMap(({ de, objet }) => (de.id === h.id ? [objet] : [])));
}
