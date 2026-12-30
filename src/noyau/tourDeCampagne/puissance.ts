/** LA PUISSANCE des deux camps d'une rencontre du tour : celle qui la résout sans combat (`bataille.ts`), et que lit d'avance qui s'y engage (`prevision.ts`). ADE II 08 */
import type { Jeu } from '../etat';
import type { CatalogueDeLaPartie } from '../machinerieDuNoyau';
import type { ActorView } from '../../engine/flowCore';
import type { RencontreDuTour } from './etat';
import { buildActorView } from '../../engine/actorView';
import { catalogueDu } from '../../engine/catalogueDu';
import { puissancesDeDepart } from '../../engine/massBattle';
import { entreeDe, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { garanti } from '../../lib/garanti';
import { compagnieParId, hommesDebout, membresDebout } from '../compagnies';
import { enceinteDuLieu } from '../constructionsDuLieu';
import { hommesEnNombre } from '../garde';
import { puissanceDesMachines } from '../monde/machinesDeSiege';
import { machinesDesCompagnies, poidsDerriereLesMurs } from '../placeAssiegee';
import { aUnComplice } from '../renseignement';
import { puissanceDuLieu } from '../travauxDuLieu';
import { placeById } from '../worldMap';
import { campAssaillant } from './rencontre';

type SansLeFait<R> = R extends unknown ? Omit<R, 'fait' | 'minute'> : never;
/** Deux camps ou plus qui s'affrontent à un lieu ou sur une route, que la rencontre ait eu lieu ou non. */
type AffrontementDuTour = SansLeFait<Extract<RencontreDuTour, { camps: unknown }>>;

/** Le camp de la rencontre `r` qui donne l'assaut à l'enceinte de son lieu (`enceinteDuLieu`, `campAssaillant`), 0 ou 1 ;
 *  `undefined` : ce n'est pas un siège. PUR. */
export function campDuSiege(s: Jeu, r: AffrontementDuTour): 0 | 1 | undefined {
  const assaillant = 'lieu' in r && !r.rase && enceinteDuLieu(s, placeById(s.worldMap!, r.lieu.lieu)) ? campAssaillant(s, r, r.lieu.lieu) : undefined;
  return assaillant && (assaillant === 'groupe' ? 0 : 1);
}

/** Le camp de la rencontre `r`, 0 ou 1, qui a un complice parmi les hommes du lieu, en face (`aUnComplice`) ; `undefined` : aucun, ou l'on se bat hors de la place. PUR. MyEdO/game#7710 */
export function campAuComplice(s: Jeu, r: AffrontementDuTour): 0 | 1 | undefined {
  if (!('lieu' in r) || r.rase || r.rixe) return undefined;
  return ([0, 1] as const).find((i) => aUnComplice(s, r.lieu.lieu, r.camps[i]) && r.camps[1 - i].some((id) => compagnieParId(s, id)?.garde));
}

/** Ce que coûte à la Puissance de la garde le désordre d'un complice, hors d'une enceinte : l'issue du Sabotage. PUR. ADE II 28 l.50 */
const desordreDuComplice = (cat: Catalogue): number =>
  garanti(entreeDe('activities', 'sabotage', cat)?.issues?.find((o) => 'palier' in o && o.palier === 'normal')?.battle?.find((b) => b.target === 'startMight')?.amount, 'sabotage', 'issue du Sabotage');

/** La Puissance de départ des deux camps de la rencontre `r` (`puissancesDeDepart`), le camp 0 en allié : la vue de leurs
 *  membres debout et de leurs hommes en nombre, et l'apport de leurs machines de guerre (`puissanceDesMachines`). À un
 *  siège (`campDuSiege`), les défenseurs comptent à leur poids derrière leurs murs (`poidsDerriereLesMurs`), arrondi à l'homme et pris dans leur ordre ; à un siège, le défenseur a l'apport des travaux et des constructions du lieu (`puissanceDuLieu`). Un complice de l'assaillant (`campAuComplice`) lui ouvre l'enceinte, ou désorganise une garde sans enceinte (`desordreDuComplice`). PUR. ADE II 27 l.10-20, ADE II 29 l.195 ; MyEdO/game#7672 */
export function puissancesDeLaRencontre(s: Jeu & Partial<CatalogueDeLaPartie>, r: AffrontementDuTour): ReturnType<typeof puissancesDeDepart> {
  const cat = catalogueDu(s);
  const siege = campDuSiege(s, r);
  const hommes = r.camps.map((camp) => camp.reduce((n, id) => n + hommesDebout(s, id), 0));
  const complice = campAuComplice(s, r);
  const poids = siege === undefined || siege === complice || !('lieu' in r) ? 1 : poidsDerriereLesMurs(s, r.camps[siege], r.lieu.lieu);
  const vues = r.camps.map((camp, i) => {
    const siennes = [
      ...camp.flatMap((id) => membresDebout(s, id)).map((h) => buildActorView(h, cat)!),
      ...hommesEnNombre(s, camp, cat).flatMap(({ homme, nombre }) => Array<ActorView>(nombre).fill(buildActorView(homme, cat)!)),
    ];
    return i === siege ? siennes : Array.from({ length: Math.round(siennes.length * poids) }, (_, n) => siennes[n % siennes.length]);
  });
  const defenses = siege !== undefined && 'lieu' in r ? puissanceDuLieu(s, r.lieu.lieu) : 0;
  const desordre = complice !== undefined && siege === undefined ? desordreDuComplice(cat) : 0;
  const [allie, ennemi] = r.camps.map((camp, i) => puissanceDesMachines(machinesDesCompagnies(s, camp), hommes[i], siege === i, cat) + (siege === i ? 0 : defenses) + (complice === 1 - i ? desordre : 0));
  return puissancesDeDepart(vues[0], vues[1], cat, { allie, ennemi });
}
