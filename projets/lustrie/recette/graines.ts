/** Les graines dont les dés mènent la recette de l'expédition à la victoire et à la ruine : les premières où le parcours
 *  de la recette, joué au pilote, y arrive. Tout lot qui ajoute un jet au monde décale les dés d'une graine fixe.
 *  MyEdO/game#6509, MyEdO/game#7188 */
import type { PartieDeLHote } from '../../../src/hote/jouerLeJeu';
import { COLONIE } from '../cote';
import { cycle } from '../cycle';
import { ouvrir } from '../partie';
import { pilote } from '../pilote.testkit';

/** Les graines essayées au plus. */
const GRAINES = 200;

/** Deux coupes de bois financent la fortification et le lieu de divertissement, entre deux retours de Swamp Town. */
function victoire(o: PartieDeLHote): true | undefined {
  const { passer, choisir, pratiquer } = pilote(o);
  const activites = () => passer(() => o.partie.etat().interlude?.phase === 'activities' && !o.partie.etat().pendingActivity && !o.partie.etat().pendingCascade);
  const travailler = (rang: number, activite: string, batiment?: string) => {
    pratiquer(o.partie.etat().party[rang]!.id, activite, batiment);
    activites();
  };
  activites();
  travailler(0, 'deforestation');
  travailler(1, 'courtiser-un-mecene');
  choisir('swamp-town');
  choisir(COLONIE);
  activites();
  travailler(2, 'deforestation');
  travailler(0, 'construction', 'fortification');
  travailler(1, 'construction', 'lieu-de-divertissement');
  return cycle(o).issue === 'victoire' || undefined;
}

/** La ruine s'annonce à la première semaine et frappe au retour de Swamp Town. Lustria 87 l.15 */
function ruine(o: PartieDeLHote): true | undefined {
  const { passer, choisir } = pilote(o);
  passer();
  if (!o.partie.etat().ruinesAnnoncees[COLONIE]) return undefined;
  choisir('swamp-town');
  choisir(COLONIE);
  passer(() => cycle(o).issue === 'defaite');
  return cycle(o).issue === 'defaite' || undefined;
}

/** La première graine où `parcours` aboutit, et ce qu'il y rend ; `undefined` ou un geste refusé en route écarte la graine. */
export function premiere<T>(parcours: (o: PartieDeLHote) => T | undefined): { graine: number; rendu: T } {
  let refus: unknown;
  for (let graine = 1; graine <= GRAINES; graine++) {
    const o = ouvrir(graine);
    try {
      const rendu = parcours(o);
      if (rendu !== undefined) return { graine, rendu };
    } catch (e) { refus = e; } finally { o.partie.fermer(); }
  }
  throw new Error(`Aucune graine de 1 à ${GRAINES} ne mène « ${parcours.name} » à son terme.`, { cause: refus });
}

export const parties = () => ({ victoire: premiere(victoire).graine, ruine: premiere(ruine).graine });
