/**
 * LES PRÉTENTIONS (MyEdO/game#7026) : la colonie d'un joueur dont le siège bâti n'est plus tenu attire des rivaux, qui
 * viennent la prendre. Lustria 86 l.100
 */
import { siegesDuLieu } from '../engine/croissances';
import { catalogueDu } from '../engine/catalogueDu';
import { evalCondition } from '../engine/flowCore';
import type { Id } from '../data/schemas/grammaire/ref';
import type { IdDeLieu } from '../lib/idDeLieu';
import { conditionCtxDe } from './bourseFlow';
import { estDUnJoueur } from './compagnies';
import type { IdDeCompagnie } from './designations';
import type { Compagnie, Jeu } from './etat';
import { tenantEnPersonne } from './garde';
import { reclame } from './griefs';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { placeById } from './worldMap';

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

/** Le lieu que la compagnie `c` vient prendre (`Compagnie.pilotage.pretention`), tant que son siège n'y est plus tenu
 *  (`dechueDuSiege`) ; `undefined` : aucun. PUR. */
export function lieuPretendu(s: Monde, c: Compagnie): IdDeLieu | undefined {
  const lieu = c.pilotage?.pretention?.lieu;
  return lieu !== undefined && dechueDuSiege(s, lieu) ? lieu : undefined;
}

/** Le litige du monde `s` : la faction `faction` réclame-t-elle un objet à la compagnie `compagnie` (`reclame`), ou l'une de ses
 *  compagnies vient-elle lui prendre un lieu (`lieuPretendu`). Seule lecture de l'hostilité née d'une réclamation. PUR. */
export function enLitige(s: Monde): (faction: Id<'faction'>, compagnie: IdDeCompagnie) => boolean {
  const reclamee = reclame(s);
  const convoitises = s.compagnies.flatMap(({ faction, pilotage }) => {
    const tenante = pilotage?.pretention && dechueDuSiege(s, pilotage.pretention.lieu);
    return tenante ? [{ faction, tenante: tenante.id }] : [];
  });
  return (faction, compagnie) => reclamee(faction, compagnie) || convoitises.some((x) => x.faction === faction && x.tenante === compagnie);
}
