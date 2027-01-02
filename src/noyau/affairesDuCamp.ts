/**
 * CE QU'UNE BANDE DE L'IA FAIT D'UNE SEMAINE À SON CAMP (`ReglageDuTour.depuisLeCamp`, MyEdO/game#5215), comme celle d'un joueur : chacun y
 * passe au niveau suivant (`pretAPasserDeNiveau`) ou va voir le soigneur, et assez d'hommes qui en ont besoin la retiennent d'en sortir.
 */
import { catalogueDu } from '../engine/catalogueDu';
import { fermeALaFaction, opsRetenues } from '../engine/flowCore';
import type { Combatant } from '../engine/types';
import { collectionDuCatalogue, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { memoParIdentite } from '../lib/memoParIdentite';
import { conditionCtxDe } from './bourseFlow';
import { vivantsDe } from './besoinsDeCompagnie';
import type { IdDeCompagnie } from './designations';
import type { Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { refusDeReussiteSansObjet } from './verdictsDInterlude/cibles';
import { pretAPasserDeNiveau } from './verdictsDInterlude/carriere';
import { type ActivityDef } from '../engine/equipageDEtape';

type Soin = ActivityDef & { flow: NonNullable<ActivityDef['flow']> };

/** La part de ses hommes à soigner ou prêts à changer de niveau dès laquelle une bande reste au camp. Valeur maison MyEdO/game#5215 */
const PART_RETENUE = 1 / 3;

/** Les Activités de camp qui soignent une Blessure critique, une fois par interlude (`once`). */
const soinsDe = memoParIdentite((cat: Catalogue): Soin[] => collectionDuCatalogue('activities', cat)
  .filter((a): a is typeof a & Soin => a.once === true && a.flow !== undefined && [...opsRetenues(a.flow, (n) => n.op === 'cureCriticalWound')].length > 0));

/** Le soin que le camp de la compagnie `id` donne à son membre `h`, `undefined` : il n'a rien à y guérir. PUR. */
export const soinAuCamp = (s: Jeu & Partial<CatalogueDeLaPartie>, id: IdDeCompagnie, h: Combatant): Soin | undefined =>
  (h.traumas?.length ? soinsDe(catalogueDu(s)).find((a) => !fermeALaFaction(a, conditionCtxDe(s, id), catalogueDu(s)) && refusDeReussiteSansObjet(h, a, {}) === null) : undefined);

/** Assez d'hommes de la compagnie `id` ont-ils à faire au camp pour qu'elle y reste. PUR. */
export function aFaireAuCamp(s: Jeu & Partial<CatalogueDeLaPartie>, id: IdDeCompagnie): boolean {
  const vivants = vivantsDe(s, id);
  return vivants.length > 0 && vivants.filter((h) => soinAuCamp(s, id, h) !== undefined || pretAPasserDeNiveau(s, h)).length >= vivants.length * PART_RETENUE;
}
