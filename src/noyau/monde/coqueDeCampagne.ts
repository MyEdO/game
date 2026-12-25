import { postesDeSerie, type CombatantEnVoie } from '../../engine/vehicle';
import { entreeDe, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import type { PieceMontee } from '../../data/schemas/grammaire/deplacement';
import type { Id } from '../../data/schemas/grammaire/ref';
import type { QuantitesDeVivres } from '../../engine/provisions';
import type { ShipPoste } from '../../engine/types';
import type { CampaignVessel } from '../etat';
import type { SceneEntity } from './scene';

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
  return true;
}

/** Ce qui reste des pièces `postes` : ni détruite, ni perdue, et les munitions de leur coffre. AA 10 l.270-277 ; MDG 12 l.410-424 */
export const armementRestant = (postes: readonly ShipPoste[]): PieceMontee[] =>
  postes.flatMap(({ item: { trappingId, destroyed }, side, ammo }) => {
    if (destroyed || !trappingId) return [];
    const coffre = (ammo ?? []).flatMap((pile) => (pile.trappingId && pile.qty ? [[pile.trappingId, pile.qty] as const] : []));
    return [{ engin: { id: trappingId as Id<'engin'> }, ...(side ? { side } : {}), ...(coffre.length ? { ammo: Object.fromEntries(coffre) } : {}) }];
  });

/** L'armement de `vessel` face à celui de sa fiche : ce que l'achat `achats` y remet, chaque pièce à son bord, coffre vide,
 *  puis chaque munition à un coffre, et ce qui s'achète, `achats` compris. PUR. MDG 12 l.410-424 */
export function regarnirLArmement(
  vessel: Pick<CampaignVessel, 'vehicleId' | 'armement'>, achats: QuantitesDeVivres, cat: Catalogue,
): { armement: PieceMontee[]; pieces: Map<Id<'engin'>, number>; munitions: Map<Id<'trapping'>, number> } {
  const pieces = new Map<Id<'engin'>, number>(), munitions = new Map<Id<'trapping'>, number>();
  const fiche = entreeDe('vehicles', vessel.vehicleId, cat);
  const serie = (fiche && postesDeSerie(fiche)) ?? [];
  const aBord = [...(vessel.armement ?? serie)];
  const reste = new Map<string, number>(Object.entries(achats));
  const armement = serie.flatMap(({ engin, side, ammo: plein }): PieceMontee[] => {
    const rang = aBord.findIndex((p) => p.engin.id === engin.id && p.side === side);
    let piece = rang < 0 ? undefined : aBord.splice(rang, 1)[0];
    if (!piece) {
      const id = engin.id as Id<'engin'>;
      pieces.set(id, (pieces.get(id) ?? 0) + 1);
      const achetees = reste.get(id) ?? 0;
      if (achetees < 1) return [];
      reste.set(id, achetees - 1);
      piece = { engin: { ...engin }, ...(side ? { side } : {}) };
    }
    const coffre: Record<string, number> = { ...piece.ammo };
    for (const [id, total] of Object.entries(plein ?? {}) as [Id<'trapping'>, number][]) {
      const vide = total - (coffre[id] ?? 0);
      munitions.set(id, (munitions.get(id) ?? 0) + vide);
      const pris = Math.min(vide, reste.get(id) ?? 0);
      if (pris < 1) continue;
      reste.set(id, reste.get(id)! - pris);
      coffre[id] = (coffre[id] ?? 0) + pris;
    }
    return [{ ...piece, ...(Object.keys(coffre).length ? { ammo: coffre } : {}) }];
  });
  return { armement, pieces, munitions };
}

export function estLeNavireDeCampagne(
  coque: CombattantDeRencontreOuTrajet | null | undefined,
  vessel: Pick<CampaignVessel, 'uid'> | null | undefined,
): boolean {
  return vessel?.uid !== undefined && coque?.navireDeCampagneUid === vessel.uid;
}
