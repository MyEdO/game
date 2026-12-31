/**
 * QUI SE BAT AVEC QUI (MyEdO/game#7191) : l'hostilité qui mène deux parties au combat à un endroit de la carte.
 */
import { catalogueDu } from '../engine/catalogueDu';
import { cranEntre, estAllieDe, relationsDe, type Partie } from '../engine/factions';
import { enTreve } from './camps';
import { enLice } from './compagnies';
import { unionDesVilles } from './ententes';
import type { Jeu } from './etat';
import { enLitige } from './pretentions';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { compagniesQuiRefusent } from './mandats';
import { enVille, routeEnMer, type OuSurLaCarte } from './worldMap';

/** Les parties `a` et `b` (une compagnie, ou la seule faction d'une compagnie à venir) se battent-elles à l'endroit `ou`
 *  du monde `s` : la faction de l'une est en litige avec l'autre, ou avec qui elle sert (`enLitige`), même sans faction ; un
 *  membre de l'une a refusé de se rendre à l'autre, qui le chasse (`compagniesQuiRefusent`) ; ou, hors d'un camp en trêve (`enTreve`), leur cran
 *  (`cranEntre`) est `guerre`, ou `hostile` hors de la ville (`enVille`) ; jamais sur une route de mer (`routeEnMer`), où chacun est passager. Dans une ville attaquée (`unionDesVilles`), ou que l'une des deux attaquerait en y venant, les siennes se battent avec qui
 *  l'attaque, sauf l'alliée d'une assaillante (`estAllieDe`), et jamais entre elles. Lu par les rencontres, les forces hostiles, le
 *  ralliement et la levée. Valeur maison. PUR. DSLF 060 l.49-51 ; Lustria 18 l.11-17 ; Lustria 20 l.9 ;
 *  MyEdO/game#6501 ; MyEdO/game#7191 ; MyEdO/game#8005 */
export function seBattent(s: Jeu & Partial<CatalogueDeLaPartie>): (a: Partie, b: Partie, ou: OuSurLaCarte) => boolean {
  const cat = catalogueDu(s);
  const relations = relationsDe(s);
  const litige = enLitige(s);
  const refus = new Map(s.compagnies.map((c) => [c.id, compagniesQuiRefusent(s, c.id)]));
  const chasse = (x: Partie, y: Partie) => x.id !== undefined && y.id !== undefined && refus.get(x.id)?.includes(y.id) === true;
  const reclameA = (x: Partie, y: Partie) => x.faction !== undefined && [y.id, y.sert].some((id) => id !== undefined && litige(x.faction!, id));
  const unions = unionDesVilles(s, (c) => enLice(s, c));
  const enMer = new Set((s.worldMap?.routes ?? []).filter((r) => routeEnMer(r, cat)).map((r) => r.id));
  return (a, b, ou) => {
    if (!('lieu' in ou) && enMer.has(ou.route)) return false;
    if (reclameA(a, b) || reclameA(b, a) || chasse(a, b) || chasse(b, a)) return true;
    if ('lieu' in ou && enTreve(s, ou.lieu)) return false;
    const union = 'lieu' in ou && enVille(s.worldMap, ou, cat) ? unions(ou.lieu) : null;
    const [rangDeA, rangDeB] = [union?.rang(a), union?.rang(b)];
    if (rangDeA && rangDeB && (union!.attaquee || rangDeA === 'assaillante' || rangDeB === 'assaillante')) return rangDeA === rangDeB ? rangDeA === 'assaillante' && cranEntre(relations, a, b) === 'guerre' : !estAllieDe(relations, a, b) && !estAllieDe(relations, b, a);
    const cran = cranEntre(relations, a, b);
    return cran === 'guerre' || (cran === 'hostile' && !enVille(s.worldMap, ou, cat));
  };
}
