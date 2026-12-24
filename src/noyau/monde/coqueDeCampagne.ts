import type { CombatantAvecMilieuNaval } from '../../engine/vehicle';
import { entreeDe, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import type { CampaignVessel } from '../etat';
import type { SceneEntity } from './scene';
import { hydratePoste } from '../../engine/items';
import type { AuthoredShipPoste, Combatant } from '../../engine/types';

export type CombattantDeRencontreOuTrajet = CombatantAvecMilieuNaval & {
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
  return true;
}

export function estLeNavireDeCampagne(
  coque: CombattantDeRencontreOuTrajet | null | undefined,
  vessel: Pick<CampaignVessel, 'uid'> | null | undefined,
): boolean {
  return vessel?.uid !== undefined && coque?.navireDeCampagneUid === vessel.uid;
}

/** L'uid de la pièce que tient chacun des postes d'auteur `postes` du navire `vessel` : son engin, et son rang parmi ceux du
 *  même engin, communs à toute scène qui pose ce navire. */
const uidsDesPieces = (vessel: Pick<CampaignVessel, 'uid'>, postes: readonly AuthoredShipPoste[]): string[] =>
  postes.map(({ engin }, i) => `${vessel.uid}-${engin.id}-${postes.slice(0, i).filter((p) => p.engin.id === engin.id).length}`);

/** Arme la coque de campagne `coque` aux postes d'auteur `postes` : chaque pièce que le navire a déjà servie y revient dans son
 *  état, une pièce détruite n'y revient pas. Mute `coque`. MyEdO/game#7464 */
export function prendreLesPieces(coque: Combatant, vessel: CampaignVessel, postes: readonly AuthoredShipPoste[], cat: Catalogue): void {
  const uids = uidsDesPieces(vessel, postes);
  coque.postes = postes.flatMap((auteur, i) => {
    const piece = vessel.pieces?.find((p) => p.item.uid === uids[i]);
    return piece?.item.destroyed ? [] : [{ ...hydratePoste(structuredClone(auteur), uids[i], cat), ...structuredClone(piece) }];
  });
}

/** Les pièces du navire `vessel` après le combat de sa coque `coque`, armée aux `postes` : celles qu'elle tient encore, dans leur
 *  état ; celles qu'elle a perdues, détruites ; celles d'autres postes, inchangées. PUR. MDG 13 l.765 ; DPG 34 l.431 */
export function rendreLesPieces(coque: Combatant, vessel: CampaignVessel, postes: readonly AuthoredShipPoste[], cat: Catalogue): NonNullable<CampaignVessel['pieces']> {
  const uids = uidsDesPieces(vessel, postes);
  const rendues = postes.map((auteur, i) => {
    const poste = coque.postes?.find((p) => p.item.uid === uids[i]);
    const { item, ammo, ammoUid } = poste ?? vessel.pieces?.find((p) => p.item.uid === uids[i]) ?? hydratePoste(auteur, uids[i], cat);
    return { item: poste ? item : { ...item, destroyed: true }, ...(ammo ? { ammo } : {}), ...(ammoUid ? { ammoUid } : {}) };
  });
  return [...(vessel.pieces ?? []).filter((p) => !uids.includes(p.item.uid)), ...rendues];
}
