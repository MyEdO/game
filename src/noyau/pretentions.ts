/**
 * LES PRÉTENTIONS (MyEdO/game#7026) : la colonie d'un joueur dont le siège bâti n'est plus tenu attire des rivaux, qui
 * viennent la prendre, et le joueur la reprend. Lustria 86 l.100
 */
import { siegesDuLieu } from '../engine/croissances';
import { catalogueDu } from '../engine/catalogueDu';
import { tenantDe, type Partie } from '../engine/factions';
import type { Tenant } from '../data/schemas/grammaire/faction';
import type { Id } from '../data/schemas/grammaire/ref';
import type { IdDeLieu } from '../lib/idDeLieu';
import { conditionCtxDe } from './bourseFlow';
import { estDUnJoueur } from './compagnies';
import type { IdDeCompagnie } from './designations';
import type { Compagnie, Jeu } from './etat';
import { tenantEnPersonne } from './garde';
import { reclame } from './griefs';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { placeById, type OuSurLaCarte } from './worldMap';
import { evalCondition } from '../engine/conditionsDuFlux';

type Monde = Jeu & Partial<CatalogueDeLaPartie>;

/** La compagnie d'un joueur qui tient le lieu `lieu` et n'y tient plus son siège : il y est bâti (`siegesDuLieu`), et ce
 *  qui le tient (`siegeSchema.tenueSi`) est faux ; `undefined` : aucune. PUR. Lustria 86 l.98-100 */
export function dechueDuSiege(s: Monde, lieu: IdDeLieu): Compagnie | undefined {
  const cat = catalogueDu(s);
  const place = s.worldMap ? placeById(s.worldMap, lieu) : undefined;
  const sieges = place ? siegesDuLieu(place, cat) : [];
  const tenante = sieges.length ? s.compagnies.find((c) => estDUnJoueur(c) && tenantEnPersonne(s, lieu, c)) : undefined;
  if (!tenante) return undefined;
  const ctx = conditionCtxDe(s, tenante.id);
  const auLieu = ctx.monde ? { ...ctx, monde: { ...ctx.monde, lieuEvalue: lieu } } : ctx;
  return sieges.some(({ tenueSi }) => evalCondition(tenueSi, auLieu, cat)) ? undefined : tenante;
}

/** La compagnie `c` a-t-elle tenu en personne le lieu `lieu`, qu'on lui a pris de force (`Compagnie.lieuxPerdus`). PUR. */
export const aPerdu = (c: Compagnie, lieu: IdDeLieu): boolean => c.lieuxPerdus?.includes(lieu) === true;

/** À qui le lieu `lieu` est disputé : la compagnie d'un joueur qui n'y tient plus son siège (`dechueDuSiege`), ou celle à qui la faction
 *  `par` qui le tient l'a pris (`aPerdu`) ; `undefined` : à personne. PUR. */
function disputeDe(s: Monde, lieu: IdDeLieu): { a: Compagnie; par?: Id<'faction'> } | undefined {
  const dechue = dechueDuSiege(s, lieu);
  if (dechue) return { a: dechue };
  const tenant = tenantDe(s, { lieu });
  const privee = tenant !== null && 'faction' in tenant ? s.compagnies.find((c) => aPerdu(c, lieu)) : undefined;
  return privee && tenant !== null && 'faction' in tenant ? { a: privee, par: tenant.faction.id } : undefined;
}

/** Le lieu que la compagnie `c` vient prendre (`Compagnie.pilotage.pretention`), ou garde, tant qu'il est disputé (`disputeDe`) et que
 *  nulle autre faction ne l'a pris ; `undefined` : aucun. PUR. */
export function lieuPretendu(s: Monde, c: Compagnie): IdDeLieu | undefined {
  const lieu = c.pilotage?.pretention?.lieu;
  const dispute = lieu === undefined ? undefined : disputeDe(s, lieu);
  return dispute && (dispute.par === undefined || dispute.par === c.faction) ? lieu : undefined;
}

/** Le litige du monde `s` : la faction de la partie `x` réclame-t-elle un objet à la compagnie `compagnie` (`reclame`), ou lui dispute-t-elle un lieu :
 *  sa compagnie levée pour le prendre (`lieuPretendu`), où qu'elles se croisent, et sa faction à ce lieu même (`ou`). PUR. */
export function enLitige(s: Monde): (x: Partie, compagnie: IdDeCompagnie, ou: OuSurLaCarte) => boolean {
  const reclamee = reclame(s);
  const pretendants = s.compagnies.flatMap((c) => {
    const lieu = lieuPretendu(s, c);
    return lieu === undefined ? [] : [{ lieu, id: c.id, faction: c.faction, a: disputeDe(s, lieu)!.a.id }];
  });
  const pris = s.compagnies.flatMap((c) => (c.lieuxPerdus ?? []).flatMap((lieu) => {
    const dispute = disputeDe(s, lieu);
    return dispute?.par === undefined ? [] : [{ lieu, id: undefined, faction: dispute.par, a: dispute.a.id }];
  }));
  const disputes = [...pretendants, ...pris];
  return (x, compagnie, ou) => (x.faction !== undefined && reclamee(x.faction, compagnie))
    || disputes.some((d) => d.a === compagnie && ((d.id !== undefined && d.id === x.id) || ('lieu' in ou && ou.lieu === d.lieu && x.faction !== undefined && x.faction === d.faction)));
}

/** La compagnie `c` prendrait-elle le lieu `lieu` : levée pour en prendre un (`Compagnie.pilotage.pretention`), elle ne prend que lui. PUR. */
export const prendrait = ({ pilotage }: Compagnie, lieu: IdDeLieu): boolean => (pilotage?.pretention?.lieu ?? lieu) === lieu;

/** Qui un lieu pris a pour tenant : une faction, ou une compagnie en son nom. */
export type PreneurDuLieu = Extract<Tenant, { faction: unknown } | { compagnie: unknown }>;

/** Au nom de qui le camp `camp` prend le lieu `lieu` : de celle des siennes à qui on l'a pris (`aPerdu`), sinon de la première faction des siennes ;
 *  `undefined` : de personne. PUR. */
export function preneurDuLieu(camp: readonly Compagnie[], lieu: IdDeLieu): PreneurDuLieu | undefined {
  const privee = camp.find((c) => aPerdu(c, lieu));
  if (privee) return { compagnie: { id: privee.id } };
  const faction = camp.find((c) => c.faction !== undefined && prendrait(c, lieu))?.faction;
  return faction === undefined ? undefined : { faction: { id: faction } };
}
