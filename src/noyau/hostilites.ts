/**
 * QUI SE BAT AVEC QUI (MyEdO/game#7191) : l'hostilité de deux parties dans le monde, et celle qui les mène au combat à un
 * endroit de la carte.
 */
import { catalogueDu } from '../engine/catalogueDu';
import { gravite } from '../engine/entente';
import { cranEntre, estAllieDe, relationsDe, type Partie } from '../engine/factions';
import { enLice } from './compagnies';
import { unionDesVilles } from './ententes';
import type { Jeu } from './etat';
import { reclame } from './griefs';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { compagniesQuiRefusent } from './mandats';
import { enVille, type OuSurLaCarte } from './worldMap';

/** Les parties `a` et `b` sont-elles ennemies dans le monde `s`, quel que soit l'endroit : leur cran (`cranEntre`)
 *  est `hostile` ou plus grave. Lu pour le tenant d'un lieu (`hostileAuLieu`). PUR. MyEdO/game#5958 ; MyEdO/game#7191 */
export const ennemis = (s: Jeu & Partial<CatalogueDeLaPartie>, a: Partie, b: Partie): boolean =>
  gravite(cranEntre(relationsDe(s), a, b)) >= gravite('hostile');

/** Les parties `a` et `b` (une compagnie, ou la seule faction d'une compagnie à venir) se battent-elles à l'endroit `ou`
 *  du monde `s` : la faction de l'une réclame un objet à l'autre (`reclame`), même sans faction ; un
 *  membre de l'une a refusé de se rendre à l'autre, qui le chasse (`compagniesQuiRefusent`) ; ou leur cran
 *  (`cranEntre`) est `guerre`, ou `hostile` hors de la ville (`enVille`). Dans une ville attaquée (`unionDesVilles`), les siennes se battent avec qui
 *  l'attaque, sauf l'alliée d'une assaillante (`estAllieDe`), et jamais entre elles. Lu par les rencontres, les forces hostiles, le
 *  ralliement et la levée. Valeur maison. PUR. DSLF 060 l.49-51 ; Lustria 18 l.11-17 ; Lustria 20 l.9 ;
 *  MyEdO/game#6501 ; MyEdO/game#7191 */
export function seBattent(s: Jeu & Partial<CatalogueDeLaPartie>): (a: Partie, b: Partie, ou: OuSurLaCarte) => boolean {
  const cat = catalogueDu(s);
  const relations = relationsDe(s);
  const reclamee = reclame(s);
  const refus = new Map(s.compagnies.map((c) => [c.id, compagniesQuiRefusent(s, c.id)]));
  const chasse = (x: Partie, y: Partie) => x.id !== undefined && y.id !== undefined && refus.get(x.id)?.includes(y.id) === true;
  const reclameA = (x: Partie, y: Partie) => x.faction !== undefined && y.id !== undefined && reclamee(x.faction, y.id);
  const union = unionDesVilles(s, (c) => enLice(s, c));
  return (a, b, ou) => {
    if (reclameA(a, b) || reclameA(b, a) || chasse(a, b) || chasse(b, a)) return true;
    const rang = 'lieu' in ou && enVille(s.worldMap, ou, cat) ? union(ou.lieu) : null;
    const [rangDeA, rangDeB] = [rang?.(a), rang?.(b)];
    if (rangDeA && rangDeB) return rangDeA === rangDeB ? rangDeA === 'assaillante' && cranEntre(relations, a, b) === 'guerre' : !estAllieDe(relations, a, b) && !estAllieDe(relations, b, a);
    const cran = cranEntre(relations, a, b);
    return cran === 'guerre' || (cran === 'hostile' && !enVille(s.worldMap, ou, cat));
  };
}
