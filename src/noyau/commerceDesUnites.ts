/** Le commerce des unités, bêtes, véhicules, navires et engins de siège : ce que le lieu en vend, leur livraison, leur reprise. MyEdO/game#7899 */
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDu } from '../engine/catalogueDu';
import { premiereVoie, procedureDeLaVoie } from '../engine/coque';
import { catalogEntryOf, cleDeLUnite, type CatalogEntry, type UniteVendue } from '../engine/articles';
import { isTradable, outOfTradeReason } from '../engine/disponibilite';
import type { Applique } from '../engine/faits';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import { fromBrass, priceToMoney, toBrass, toMoney, type Money, formatMoney } from '../engine/money';
import { vesselNavalTraits, facteurDeReparation } from '../engine/navalTraits';
import { entreeDeNarration, type EntreeDuJournal, type SourceDuFait } from '../engine/journal';
import type { ConditionCtx } from '../engine/conditionsDuFlux';
import { estLieeAuMaitre, idDuCatalogue, possessionLabel, type Possession } from '../engine/possession';
import { possessionNeuve } from '../engine/possessionGrants';
import { prixDeLaReparation, reparationsDeLaCoque } from '../engine/shipBuild';
import { avariesDeLaCoque } from '../engine/shipCritical';
import { navigationFluviale } from '../engine/riverNavigation';
import { prixDuCarenage } from '../engine/seaNavigation';
import type { Combatant } from '../engine/types';
import { dataLabel } from '../data/schemas/dataLabel';
import { t } from '../i18n';
import { garanti } from '../lib/garanti';
import type { IdDeLieu } from '../lib/idDeLieu';
import { compagnieDeLaPlace, membreParId, placeDuHeros } from './compagnies';
import { resoudreLeDressage } from './dressage';
import type { IdDeCompagnie } from './designations';
import type { Jeu } from './etat';
import type { Get, Set } from './flowTypes';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { MerchantState } from './etalDuMarchand';
import { centiemesDeLEquipage } from './navirePris';
import { armerLeNavire, desarme, refusDArmer, refusDeDesarmer, rendreAuRegistre } from './navireDeCampagne';
import { ajouterLaPossession, detruireLaPossession, ownedPossessions, refusDAcces } from './possessionsFlow';
import { blessuresDeCoqueARestaurer } from './voyageEnMer/croisiere';
import { conditionCtxDe } from './bourseFlow';
import { coqueDuVehicule } from './attelage';
import { piecesDeSerie } from './monde/coqueDeCampagne';
import { estBateauFluvial, lieuDuGroupe, portDuLieu, type EtatDuLieuDuGroupe } from './worldMap';

type Partie = Jeu & Partial<CatalogueDeLaPartie>;

/** Le lieu où se tient la compagnie `compagnie`, s'il a les eaux du véhicule `vehicule` : la mer à son Port en fonction, comme `quaiDuGroupe`,
 *  le fleuve au bout d'une route qu'un bateau fluvial suit, l'air partout. PUR. MyEdO/game#7899 */
function recoitLaCoque(s: EtatDuLieuDuGroupe, vehicule: string, ctx: ConditionCtx, cat: Catalogue, compagnie?: IdDeCompagnie): IdDeLieu | undefined {
  const lieu = lieuDuGroupe(s, compagnie);
  const eau = procedureDeLaVoie(premiereVoie(vehicule, cat), cat);
  const parRoute = () => (s.worldMap?.routes ?? []).filter((r) => r.a.id === lieu?.id || r.b.id === lieu?.id).some((r) => r.modes.some((m) => procedureDeLaVoie(premiereVoie(m, cat), cat) === eau));
  return lieu && (eau === 'air' || (eau === 'mer' ? portDuLieu(lieu, ctx) : parRoute())) ? lieu.id : undefined;
}

/** Ce qui ferme l'unité de l'article `cle` au lieu où se tient la compagnie `compagnie` : un navire dont ce lieu n'a pas les eaux
 *  (`recoitLaCoque`) ; `null` : elle s'y vend. PUR. */
export function refusDeLUniteAuLieu(s: Partie, cle: string, compagnie: IdDeCompagnie = s.compagnieDuGroupe): RaisonDuRefus | null {
  const cat = catalogueDu(s);
  const entree = catalogEntryOf(cle, cat);
  return entree?.unit?.kind === 'navire' && !recoitLaCoque(s, entree.unit.id, conditionCtxDe(s, compagnie), cat, compagnie) ? { motif: 'coqueSansEaux', navire: dataLabel(entree.label) } : null;
}

/** Livre l'UNITÉ `unit` achetée ou commandée (#619, #760) à `ownerId`, qu'elle suit : sa Possession, un navire à quai au lieu qui le
 *  reçoit et armé aussitôt si le groupe n'en mène aucun (`armerLeNavire`), puis les Traits que la vente lui a déjà appris
 *  (`purchase.dresse`), leur dé ouvert dans la fenêtre `purpose`. Rend son uid et ce qu'elle a appris sans dé. ADE3 69 l.13 */
export function livrerLUnite(get: Get, set: Set, unit: UniteVendue, ownerId: string, purpose: Parameters<typeof resoudreLeDressage>[4]): { uid: string; appris: EntreeDuJournal[] } {
  const s = get();
  const place = placeDuHeros(s, ownerId);
  const compagnie = place && compagnieDeLaPlace(s, place);
  const lieu = unit.kind === 'navire' ? recoitLaCoque(s, unit.id, conditionCtxDe(s, compagnie), s.catalogue, compagnie) : undefined;
  const commun = { ownerId, location: lieu ? { kind: 'au-lieu', ref: { lieu } } as const : { kind: 'avec-son-proprietaire' } as const, items: [] };
  const type = ({ bete: 'creature', 'vehicule-terrestre': 'vehicle', navire: 'vehicle', engin: 'engin' } as const)[unit.kind];
  const uid = ajouterLaPossession(get, set, { ...possessionNeuve({ id: unit.id, type }, commun, get().gameTime, get().catalogue), ...(unit.kind === 'bete' && unit.jeune ? { jeune: true } : {}) });
  if (unit.kind === 'navire' && !get().vessel && refusDArmer(get(), uid) === null) armerLeNavire(get, set, uid);
  const proprietaire = garanti(membreParId(get(), ownerId), ownerId, 'propriétaire de l’unité livrée');
  const dresse = unit.kind === 'bete' ? entreeDe('creatures', unit.id, get().catalogue)?.purchase?.dresse ?? [] : [];
  return { uid, appris: dresse.flatMap((disciplineId) => resoudreLeDressage(get, set, proprietaire, { animalUid: uid, disciplineId }, purpose)) };
}

/** L'article de catalogue de la possession `p`, une unité. */
function articleDeLaPossession(p: Possession, cat: Catalogue): (CatalogEntry & Required<Pick<CatalogEntry, 'unit'>>) | undefined {
  const id = idDuCatalogue(p);
  const entree = id === undefined ? undefined : catalogEntryOf(cleDeLUnite({ kind: 'bete', id, ...(p.nature === 'bete' && p.jeune ? { jeune: true } : {}) }), cat);
  return entree?.unit && { ...entree, unit: entree.unit };
}

/** Une unité du panier de vente ou à y mettre, chez son propriétaire, avec son gain, la part de l'équipage ôtée (`equipage`, MDG 77 l.9), et son refus. */
export interface UniteAVendre { hero: Combatant; bien: Possession; gain: Money; equipage?: Money; refus: RaisonDuRefus | null }

/** Ce que coûterait la remise en état de la coque `p` à son chantier : ses Blessures, rafistolées comprises, les heures de ses avaries chez
 *  l'artisan d'une ville, son carénage, et ce que valent de moins les pièces de ses postes que celles de sa fiche. MDG 62 l.40-49, MDG 69 l.3-15 ;
 *  MSRC 30 l.5-7, MSRC 39 l.37 ; EDOC 047 l.42-46 ; DPG 28 l.25 */
function coutDeLaCoque(p: Possession, cat: Catalogue): number {
  if (p.nature !== 'navire' && p.nature !== 'vehicule') return 0;
  const { missing, current } = blessuresDeCoqueARestaurer(p, cat);
  const blessures = missing + Math.min(p.blessuresRafistolees ?? 0, current);
  const tarif = reparationsDeLaCoque({ creatureId: p.vehicleId, voie: undefined }, cat)?.chantier.tarif;
  const coque = p.nature === 'vehicule' ? coqueDuVehicule(p, cat) : undefined;
  const heures = coque ? avariesDeLaCoque(coque, cat).reduce((n, { minutes, nombre }) => n + (minutes / 60) * nombre, 0) : 0;
  const facteur = facteurDeReparation(vesselNavalTraits(p, cat), cat);
  const travaux = tarif !== undefined ? tarif * (blessures + heures)
    : estBateauFluvial(p, cat) ? navigationFluviale(cat).permanentRepairGoldPerDamage * blessures * facteur
    : p.nature === 'navire' ? prixDeLaReparation(blessures, facteur, cat) : 0;
  const carenage = p.nature === 'navire' ? prixDuCarenage(p.vehicleId, p.fouling?.niveau ?? 0, cat) : 0;
  const prixDeLaPiece = (id: string | undefined) => toBrass(priceToMoney(entreeDe('siegeEngines', id, cat)?.price ?? null));
  const pieces = piecesDeSerie(p, cat).reduce((n, { piece: { item }, serie }) => n + Math.max(0, prixDeLaPiece(serie) - (item.destroyed ? 0 : prixDeLaPiece(item.trappingId))), 0);
  return toBrass(toMoney({ gold: Math.ceil(travaux) + carenage })) + pieces;
}

/** Ce qui empêche de vendre l'unité `p` : hors du commerce, bien d'une Entreprise, liée à son maître, loin du groupe, ou chargée. */
function refusDeVendreLUnite(s: Partie, p: Possession, entree: CatalogEntry, cat: Catalogue): RaisonDuRefus | null {
  if (!entree.price || !isTradable(entree.availability)) return outOfTradeReason(possessionLabel(p, cat));
  if (p.bien) return { motif: 'possessionDEntreprise', chose: dataLabel(possessionLabel(p, cat)) };
  if (estLieeAuMaitre(p, cat)) return { motif: 'lieeASonMaitre' };
  const charge = p.items.length || p.cargo?.length || s.possessions.some((x) => !x.destroyed && x.location.kind === 'embarquee' && x.location.hostUid === p.uid);
  return refusDAcces(s, p) ?? (charge ? { motif: 'possessionChargee', chose: dataLabel(possessionLabel(p, cat)) } : null);
}

/** Les unités de `heros` que l'étal `m` reprend, celles des sortes qu'il vend (`unitKinds`), à leur prix listé moins la remise en état de
 *  la coque, au taux de rachat et au facteur du marché `facteur` ; le navire de campagne au nom d'un des leurs en est, s'il se désarme
 *  (`refusDeDesarmer`). PUR. LDB 59 l.54-60 ; MyEdO/game#7899 */
export function unitesAVendre(s: Partie, m: Pick<MerchantState, 'archetype' | 'resaleRate'>, heros: readonly Combatant[], facteur: number, cat: Catalogue): UniteAVendre[] {
  const sortes = entreeDe('merchants', m.archetype, cat)?.unitKinds ?? [];
  const arme = s.vessel?.titre && desarme(s, s.vessel);
  return heros.flatMap((hero) => ownedPossessions(arme ? [arme, ...s.possessions] : s.possessions, hero.id).flatMap((bien): UniteAVendre[] => {
    const entree = bien.destroyed ? undefined : articleDeLaPossession(bien, cat);
    if (!entree || !sortes.includes(entree.unit.kind)) return [];
    const valeur = Math.max(0, toBrass(priceToMoney(entree.price)) - coutDeLaCoque(bien, cat));
    const prix = Math.round(valeur * m.resaleRate * facteur);
    const equipage = bien.nature === 'navire' ? Math.round(prix * centiemesDeLEquipage(s, bien, cat) / 100) : 0;
    return [{ hero, bien, gain: fromBrass(prix - equipage), ...(equipage ? { equipage: fromBrass(equipage) } : {}), refus: (bien === arme ? refusDeDesarmer(s) : null) ?? refusDeVendreLUnite(s, bien, entree, cat) }];
  }));
}

/** Les unités vendues `vendues`, le navire de campagne d'abord désarmé, quittent le registre, ou passent au `receveur` de l'étal qui les reprend ; rend les faits de leur départ. */
export function cederLesUnites(get: Get, set: Set, vendues: readonly UniteAVendre[], receveur: Combatant | undefined, source: SourceDuFait): Applique {
  if (vendues.some((v) => v.bien.uid === get().vessel?.uid)) rendreAuRegistre(get, set);
  for (const { bien, equipage } of vendues) if (equipage) get().ecrireAuJournal(entreeDeNarration(t('sv.partsDePrise', { montant: formatMoney(equipage), navire: dataLabel(possessionLabel(bien, get().catalogue)) })));
  if (receveur) set((s) => ({ possessions: s.possessions.map((p) => (vendues.some((v) => v.bien.uid === p.uid) ? { ...p, ownerId: receveur.id } : p)) }));
  return receveur ? [] : vendues.flatMap((v) => detruireLaPossession(get, set, v.bien.uid, source));
}
