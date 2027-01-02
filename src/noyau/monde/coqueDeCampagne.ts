import { postesDeLaCoque, type CombatantEnVoie } from '../../engine/vehicle';
import { cargaisonExposeeDe, fichePossedee } from '../../engine/navalTraits';
import { collectionDuCatalogue, entreeDe, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import type { Id } from '../../data/schemas/grammaire/ref';
import type { QuantitesDeVivres } from '../../engine/provisions';
import type { CampaignVessel, Jeu } from '../etat';
import { possessionEnJeu } from './combatants';
import type { SceneEntity } from './scene';
import { hydratePoste } from '../../engine/items/postes';
import { nacelleInstable, uidsDesPieces } from '../../engine/piecesDuBord';
import type { Possession } from '../../engine/possession';
import { projeterLesEtats } from '../../engine/conditions';
import { occupantsExposes, synchroniserLesEtatsNavals } from '../../engine/shipCritical';
import type { AuthoredShipPoste, Combatant, ShipPoste } from '../../engine/types';
import { etatDeLaJauge, jaugesTenues, type JaugesPortees } from '../../engine/jauges';
import { poserLesBlessures } from '../../engine/characteristics';

export type CombattantDeRencontreOuTrajet = CombatantEnVoie & {
  /** Identité du navire de campagne représenté par la coque. */
  navireDeCampagneUid?: string;
};

export function estUneCoqueNavale(entite: Pick<SceneEntity, 'vehicule'> | undefined, cat: Catalogue): boolean {
  const fiche = entreeDe('vehicles', entite?.vehicule?.id, cat);
  return !!fiche?.ship && !!fiche.hull;
}

/** Identité de campagne que la fiche de cette coque peut recevoir. */
export function uidDeCampagnePourLaCoque(vehiculeId: string | undefined, vessel?: Pick<CampaignVessel, 'uid' | 'vehicleId'> | null): string | undefined {
  return vehiculeId === vessel?.vehicleId ? vessel?.uid : undefined;
}

/** La coque représente cette instance à partir de sa construction ou de sa désignation dans la rencontre. */
export function lierLaCoqueDeCampagne(coque: CombattantDeRencontreOuTrajet, vessel: CampaignVessel): boolean {
  const uid = uidDeCampagnePourLaCoque(coque.creatureId, vessel);
  if (uid === undefined) return false;
  coque.navireDeCampagneUid = uid;
  coque.materielUse = vessel.materielUse;
  coque.reparationsEnCours = vessel.reparationsEnCours;
  return true;
}

export function estLeNavireDeCampagne(
  coque: CombattantDeRencontreOuTrajet | null | undefined,
  vessel: Pick<CampaignVessel, 'uid'> | null | undefined,
): boolean {
  return vessel?.uid !== undefined && coque?.navireDeCampagneUid === vessel.uid;
}

/** Ceux qu'un coup à l'Équipage de `coque` peut frapper : les marins exposés d'`equipage` et, quand la coque porte une cargaison
 *  connue, la coque elle-même autant de fois que ses Traits navals en donnent par marin (`cargaisonExposeeDe`). Aucun sans marin
 *  exposé. MDG 68 l.20 ; MSRC 29 l.27 */
export function exposesALEquipage(s: Pick<Jeu, 'vessel' | 'possessions'>, coque: Combatant, equipage: Combatant[], cat: Catalogue): Combatant[] {
  const marins = occupantsExposes(equipage, cat);
  const { cargo } = (estLeNavireDeCampagne(coque, s.vessel) ? s.vessel : possessionEnJeu(s, coque.id)) ?? {};
  return [...marins, ...(cargo?.length ? Array.from({ length: marins.length * (cargaisonExposeeDe(coque, cat)?.parMarin ?? 0) }, () => coque) : [])];
}

/** Une possession qui a une coque : un véhicule, ou un bateau. */
type CoquePossedee = Possession & { nature: 'vehicule' | 'navire' };

/** Ce qui garde les pièces de sa coque : le navire de campagne, ou un véhicule possédé. */
type PorteurDePieces = Pick<CampaignVessel, 'uid' | 'vehicleId' | 'upgrades' | 'pieces'>;

/** Arme la coque de campagne `coque` aux postes d'auteur `postes` : chaque pièce que le navire a déjà servie y revient dans son
 *  état, une pièce détruite n'y revient pas ; les servants de chaque poste de `coque` y restent. Mute `coque`. MyEdO/game#7464 ; DPG 29 l.38 */
export function prendreLesPieces(coque: Combatant, vessel: PorteurDePieces, postes: readonly AuthoredShipPoste[], cat: Catalogue): void {
  const uids = uidsDesPieces(vessel, postes), instable = nacelleInstable(vessel, cat), servants = coque.postes?.map((p) => p.crewIds);
  coque.postes = postes.flatMap((auteur, i) => {
    const piece = vessel.pieces?.find((p) => p.item.uid === uids[i]);
    return piece?.item.destroyed ? [] : [{ ...hydratePoste(structuredClone(auteur), uids[i], cat), ...(servants?.[i] ? { crewIds: servants[i] } : {}), ...structuredClone(piece), ...(instable ? { instable } : {}) }];
  });
}

/** La pièce que tient chacun des postes de série du navire `navire`, détruite comprise, et l'engin que sa fiche y met. PUR. MDG 57 l.45-59 */
export function piecesDeSerie(navire: PorteurDePieces, cat: Catalogue): { piece: ShipPoste; serie: string; bord?: ShipPoste['side'] }[] {
  const serie = postesDeLaCoque(undefined, fichePossedee(navire, cat)) ?? [];
  const uids = uidsDesPieces(navire, serie);
  return serie.map((auteur, i) => ({
    piece: { ...hydratePoste(structuredClone(auteur), uids[i], cat), ...structuredClone(navire.pieces?.find((p) => p.item.uid === uids[i])) }, serie: auteur.engin.id, bord: auteur.side,
  }));
}

/** Les pièces en état que le navire `vessel` a à bord sans sa scène : celles de sa fiche (`piecesDeSerie`), et celles que d'autres
 *  postes lui ont laissées (`CampaignVessel.pieces`). PUR. MDG 57 l.45-59 */
export function piecesABord(vessel: CampaignVessel, cat: Catalogue): ShipPoste[] {
  const siennes = piecesDeSerie(vessel, cat).map(({ piece }) => piece);
  const autres = (vessel.pieces ?? []).filter((p) => !siennes.some((x) => x.item.uid === p.item.uid));
  return [...siennes, ...structuredClone(autres)].filter((p) => !p.item.destroyed);
}

/** Les pièces du navire `vessel` après un Critique : celles d'`avant` que `restent` ne compte plus sont perdues, celles qu'il a mises
 *  hors service le restent. PUR. MDG 70 l.109, l.111 */
export function perdreLesPieces(vessel: CampaignVessel, avant: readonly ShipPoste[], restent: readonly ShipPoste[]): NonNullable<CampaignVessel['pieces']> {
  const perdues = avant.filter((p) => !restent.some((r) => r.item.uid === p.item.uid));
  const touchees = [...perdues, ...restent.filter((p) => p.horsService)];
  return [
    ...(vessel.pieces ?? []).filter((p) => !touchees.some((x) => x.item.uid === p.item.uid)),
    ...perdues.map(({ item }) => ({ item: { ...item, destroyed: true as const } })),
    ...restent.flatMap(({ item, ammo, ammoUid, horsService }) => (horsService ? [{ item, horsService, ...(ammo ? { ammo } : {}), ...(ammoUid ? { ammoUid } : {}) }] : [])),
  ];
}

/** Les pièces du navire `vessel` après le combat de sa coque `coque`, armée aux `postes` : celles qu'elle tient encore, dans leur
 *  état ; celles qu'elle a perdues, détruites ; celles d'autres postes, inchangées. PUR. MDG 70 l.111 ; DPG 34 l.431 */
export function rendreLesPieces(coque: Combatant, vessel: PorteurDePieces, postes: readonly AuthoredShipPoste[], cat: Catalogue): NonNullable<CampaignVessel['pieces']> {
  const uids = uidsDesPieces(vessel, postes);
  const rendues = postes.map((auteur, i) => {
    const poste = coque.postes?.find((p) => p.item.uid === uids[i]);
    const { item, ammoUid, horsService, ...reste } = poste ?? vessel.pieces?.find((p) => p.item.uid === uids[i]) ?? hydratePoste(auteur, uids[i], cat);
    // DPG 30 l.167 (maison)
    const coince = poste?.minuterie?.explosion ? poste.loadedAmmoUid ?? ammoUid ?? reste.ammo?.[0]?.uid : undefined;
    const ammo = coince === undefined ? reste.ammo : reste.ammo?.flatMap((m) => (m.uid !== coince ? [m] : (m.qty ?? 0) > 1 ? [{ ...m, qty: m.qty! - 1 }] : []));
    return { item: poste ? item : { ...item, destroyed: true }, ...(ammo ? { ammo } : {}), ...(ammoUid ? { ammoUid } : {}), ...(poste && horsService ? { horsService } : {}) };
  });
  return [...(vessel.pieces ?? []).filter((p) => !uids.includes(p.item.uid)), ...rendues];
}

/** La réserve (`VehicleData.reserve`) de la coque `hull`, à son état parmi les jauges `portees`. */
export const reserveDeLaCoque = (hull: Combatant, portees: JaugesPortees | undefined, cat: Catalogue): JaugesPortees =>
  Object.fromEntries(jaugesTenues(hull, cat).filter((j) => j.porteur === 'vehicule').map((j) => [j.id, etatDeLaJauge(portees, j)]));

/** Pose sur `coque`, neuve de sa fiche, l'état que garde le véhicule ou le bateau possédé `p` : ses Blessures, ses États, ses Critiques, sa réserve, ses pièces. Mute
 *  `coque`. EDOC 044 l.85-105 ; EW 17 l.20-40 ; Lustria 83 l.133 */
export function reprendreLaCoque(coque: Combatant, p: CoquePossedee, cat: Catalogue): void {
  if (p.wounds) poserLesBlessures(coque, { ...coque.wounds, current: Math.min(p.wounds.current, coque.wounds.max) });
  if (p.criticals) coque.critEntriesSuffered = [...p.criticals];
  if (p.conditions) projeterLesEtats(coque, structuredClone(p.conditions));
  if (p.jauges) coque.jauges = structuredClone(p.jauges);
  const postes = postesDeLaCoque(undefined, fichePossedee(p, cat));
  if (postes) prendreLesPieces(coque, p, postes, cat);
}

/** Le véhicule ou le bateau possédé `p` sous l'état de sa coque `coque` : ses Blessures, absentes au maximum, ses États persistants
 *  (`synchroniserLesEtatsNavals`), ses Critiques, sa réserve quand le combat ne la remet pas à sa base, et ses pièces (`rendreLesPieces`). PUR. EDOC 044 l.85-105 ; EW 17 l.20-40 ;
 *  Lustria 83 l.133 */
export function garderLaCoque<P extends CoquePossedee>(p: P, coque: Combatant, cat: Catalogue): P {
  const { current, max } = coque.wounds;
  const etats: Pick<Combatant, 'conditions'> = { conditions: [] };
  synchroniserLesEtatsNavals(etats, coque, cat);
  const postes = coque.postes && postesDeLaCoque(undefined, fichePossedee(p, cat));
  const jauges = { ...p.jauges, ...Object.fromEntries(Object.entries(reserveDeLaCoque(coque, coque.jauges, cat)).filter(([id]) => !entreeDe('jauges', id, cat)?.remiseAuCombat)) };
  return {
    ...p, wounds: current < max ? { current, max } : undefined, conditions: etats.conditions.length ? etats.conditions : undefined,
    criticals: coque.critEntriesSuffered?.length ? [...coque.critEntriesSuffered] : undefined,
    jauges: p.nature === 'navire' || Object.keys(jauges).length ? jauges : undefined, ...(postes ? { pieces: rendreLesPieces(coque, p, postes, cat) } : {}),
  };
}

/** Le véhicule possédé `p` une fois posées ses Améliorations `upgrades` : ses Blessures sous leur nouveau maximum, et les seules pièces qu'il monte
 *  avant comme après. PUR. EW 20 l.23-58 */
export function equiperLeVehicule(p: Possession & { nature: 'vehicule' }, upgrades: NonNullable<typeof p.upgrades>, cat: Catalogue): Possession {
  const fiche = fichePossedee({ vehicleId: p.vehicleId, upgrades }, cat), uids = uidsDesPieces(p, fiche?.postes ?? []);
  const max = fiche?.hull?.char.B, pieces = p.pieces?.filter(({ item }) => uids.includes(item.uid));
  return {
    ...p, upgrades, wounds: p.wounds && max !== undefined ? (p.wounds.current < max ? { current: p.wounds.current, max } : undefined) : p.wounds,
    pieces: pieces?.length ? pieces : undefined,
  };
}

/** Les munitions que les coques du catalogue embarquent pour une pièce qui les charge comme `engin` : de chacune, le plus grand coffre. */
function dotationDeLaPiece(engin: string, cat: Catalogue): AuthoredShipPoste['munitions'] {
  const coffres = collectionDuCatalogue('vehicles', cat).flatMap((v) => (v.postes ?? []).flatMap((p) => Object.entries(p.munitions ?? {})));
  return Object.fromEntries((entreeDe('siegeEngines', engin, cat)?.munitions ?? []).flatMap((id) => {
    const qty = Math.max(0, ...coffres.flatMap(([m, n]) => (m === id ? [n] : [])));
    return qty ? [[id, qty]] : [];
  }));
}

/** Les pièces de `vessel` face à l'armement de ses postes : ce que l'achat `achats` y remet, chaque pièce détruite à sa place, celles
 *  d'autres postes comprises, coffre vide, puis chaque munition à un coffre, et ce qui s'achète, `achats` compris. PUR. MDG 57 l.45-59 */
export function regarnirLesPieces(
  vessel: Pick<CampaignVessel, 'uid' | 'vehicleId' | 'upgrades' | 'pieces'>, achats: QuantitesDeVivres, cat: Catalogue,
): { pieces: CampaignVessel['pieces']; perdues: Map<Id<'engin'>, number>; munitions: Map<Id<'trapping'>, number> } {
  const perdues = new Map<Id<'engin'>, number>(), munitions = new Map<Id<'trapping'>, number>();
  const serie = postesDeLaCoque(undefined, fichePossedee(vessel, cat)) ?? [];
  const uids = uidsDesPieces(vessel, serie);
  const reste = new Map<string, number>(Object.entries(achats));
  const prendre = (id: string, voulu: number): number => {
    const pris = Math.min(voulu, reste.get(id) ?? 0);
    reste.set(id, (reste.get(id) ?? 0) - pris);
    return pris;
  };
  const pieces = vessel.pieces?.map((piece) => {
    const rang = uids.indexOf(piece.item.uid);
    const engin = piece.item.trappingId;
    if (engin === undefined) return piece;
    const auteur = serie[rang]?.engin.id === engin ? serie[rang] : { engin: { id: engin }, munitions: rang < 0 ? undefined : dotationDeLaPiece(engin, cat) };
    const { item: neuve, ammo: plein = [] } = hydratePoste(auteur, piece.item.uid, cat);
    let garnie = piece;
    if (piece.item.destroyed) {
      const id = engin as Id<'engin'>;
      perdues.set(id, (perdues.get(id) ?? 0) + 1);
      if (!prendre(id, 1)) return piece;
      garnie = { item: neuve, ammo: [] };
    }
    for (const munition of plein) {
      const id = munition.trappingId as Id<'trapping'>;
      const coffre = garnie.ammo ?? [];
      const vide = Math.max(0, (munition.qty ?? 0) - coffre.reduce((n, m) => n + (m.trappingId === id ? m.qty ?? 0 : 0), 0));
      munitions.set(id, (munitions.get(id) ?? 0) + vide);
      const pris = prendre(id, vide);
      if (!pris) continue;
      const pile = coffre.find((m) => m.uid === munition.uid);
      garnie = { ...garnie, ammo: [...coffre.filter((m) => m !== pile), { ...(pile ?? munition), qty: (pile?.qty ?? 0) + pris }] };
    }
    return garnie;
  });
  return { pieces, perdues, munitions };
}
