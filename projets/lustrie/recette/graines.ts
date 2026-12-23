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
function victoire(o: PartieDeLHote): boolean {
  const { passer, agir, choisir } = pilote(o);
  const activites = () => passer(() => o.partie.etat().interlude?.phase === 'activities' && !o.partie.etat().pendingActivity && !o.partie.etat().pendingCascade);
  const travailler = (rang: number, activite: string, batiment?: string) => {
    const { id } = o.partie.etat().party[rang]!;
    for (const [axe, valeur] of [['activite', activite], ...(batiment ? [['batiment', batiment]] : []), ['pratiquer', true]]) {
      agir({ type: 'fenetreChoisir', args: ['interlude', axe, valeur, id] });
    }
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
  return cycle(o).issue === 'victoire';
}

/** La ruine s'annonce à la première semaine et frappe au retour de Swamp Town. Lustria 87 l.15 */
function ruine(o: PartieDeLHote): boolean {
  const { passer, choisir } = pilote(o);
  passer();
  if (!o.partie.etat().ruinesAnnoncees[COLONIE]) return false;
  choisir('swamp-town');
  choisir(COLONIE);
  passer(() => cycle(o).issue === 'defaite');
  return cycle(o).issue === 'defaite';
}

/** La première graine où `parcours` aboutit ; un geste refusé en route écarte la graine. */
function graine(parcours: (o: PartieDeLHote) => boolean): number {
  let refus: unknown;
  for (let n = 1; n <= GRAINES; n++) {
    const o = ouvrir(n);
    try { if (parcours(o)) return n; } catch (e) { refus = e; } finally { o.partie.fermer(); }
  }
  throw new Error(`Aucune graine de 1 à ${GRAINES} ne mène « ${parcours.name} » à son terme.`, { cause: refus });
}

if (import.meta.main) process.stdout.write(JSON.stringify({ victoire: graine(victoire), ruine: graine(ruine) }));
