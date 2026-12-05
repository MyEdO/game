/** L'engagement d'un brouillon joué sur un jeu, pour les tests : `engagerLeHeros` (`roster.ts`) sous un id de son
 *  entropie, puis son intention (`intentionDEngagement`) jouée par le verbe du jeu, comme un hôte l'envoie à sa partie. */
import { intentionDEngagement, type JeuDuNoyau } from '../noyau/index';
import { engagerLeHeros } from './roster';

type Engagement = Parameters<typeof engagerLeHeros>;

/** Le brouillon engagé au roster et au groupe de `jeu` : `null`, ou le refus de l'engagement, rien n'étant joué. */
export function engagerSurLeJeu(stockage: Engagement[0], jeu: Engagement[1] & Pick<JeuDuNoyau, 'recruterLeHeros' | 'remplacerLeHeros'>, d: Engagement[2], idDuRoster: Engagement[3], heroId?: string): string | null {
  const engage = engagerLeHeros(stockage, jeu, d, idDuRoster, idDuRoster('hero'), heroId);
  if ('refus' in engage) return engage.refus;
  const intention = intentionDEngagement(d, engage.entree);
  if (intention.type === 'recruterLeHeros') jeu.recruterLeHeros(...intention.args);
  else jeu.remplacerLeHeros(...intention.args);
  return null;
}
