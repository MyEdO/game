/** Ce qui rend la main au joueur en cadence « L'essentiel » (`cadenceEssentielle`) : une réaction à chances proches avant le dé, et, le dé
 *  tombé, une perte que la Chance rattrape ou un coup qui met un des siens hors de combat. MyEdO/game#7875 */
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { Jeu } from './etat';
import type { CascadeStep } from './pendings/cascade';
import { chancesSous } from './chancesEnVue';
import { defenseDeLEtape } from './combat/oppositionDuCoup';
import { fenetreDeDefense, type FenetreDeDefense } from './fenetreDeDefense';
import { porteurParId } from './monde/combatants';
import { FLOWS } from './rollFlowSpecs';

type Partie = Jeu & Partial<CatalogueDeLaPartie>;
type ReactionOfferte = NonNullable<FenetreDeDefense['reaction']>['options'][number]['valeur'];

/** L'écart de chances, en points, sous lequel deux réactions sont proches. `maison` MyEdO/game#7875 */
const CHANCES_PROCHES = 10;

/** La meilleure réaction au coup que subit l'étape de défense courante, et si une autre la suit de près (`CHANCES_PROCHES`) ; `null` quand
 *  aucune n'est à choisir. */
export function reactionAuCoup(s: Partie): { valeur: NonNullable<ReactionOfferte>; disputee: boolean } | null {
  const offertes = (fenetreDeDefense(s)?.reaction?.options ?? [])
    .flatMap(({ valeur, cible }) => (valeur === null || cible === null ? [] : [{ valeur, chances: chancesSous(s, 'reaction', valeur) ?? 0 }])).sort((a, b) => b.chances - a.chances);
  const [premiere, suivante] = offertes;
  return suivante ? { valeur: premiere.valeur, disputee: premiere.chances - suivante.chances <= CHANCES_PROCHES } : null;
}

/** Le coup que l'étape de défense `step` laisse passer met-il le défenseur à 0 Blessure, ou lui inflige-t-il un Critique ? */
function coupFatal(s: Partie, step: CascadeStep): boolean {
  if (!step.meta?.defense) return false;
  const { result, defenderId } = defenseDeLEtape(s, step);
  const defenseur = porteurParId(s, defenderId);
  return !!result?.hit && !!defenseur && (result.critical || (result.woundsLost ?? 0) >= defenseur.wounds.current);
}

/** Le jet tombé de `step`, ou l'une de ses rangées, se rattrape-t-il : perdu (`RollFlowHandlers.perduDe`), et la Chance s'y dépense, ou, d'un coup
 *  fatal (`coupFatal`), une autre influence ? */
export function perteRattrapable(s: Partie, step: CascadeStep): boolean {
  const flux = step.participants ? 'cascadeEnBande' as const : 'cascade' as const;
  const fatal = coupFatal(s, step);
  return (step.participants ?? [step]).some(({ id }) => {
    if (!FLOWS[flux].perduDe(() => s, id)) return false;
    const f = FLOWS[flux].fermetures(() => s, id);
    return [f.relancer, f.ajouterUnDR, ...(fatal ? [f.forcerLaReussite, f.pactiser] : [])].includes(null);
  });
}
