/** Le geste joué au nom d'un siège pour les suites (MyEdO/game#7191) : le verbe passé par la porte des gestes
 *  (`src/hote/geste.ts`), comme un hôte l'envoie à sa partie. */
import { envoyerLIntention, gesteDuVerbe, intentionDuGeste, SANS_PISTE } from './geste';
import type { PartieAuGroupe } from './partie';
import type { Jeu } from '../noyau';

/** Le siège de l'hôte (`net.mySeat`) joue le verbe `type` par la porte des gestes : son verbe contrôlé (`gesteDuVerbe`),
 *  son intention, son envoi (`envoyerLIntention`), dont le
 *  résultat porte les jetons à reprendre. */
export const auSiege = (o: Pick<PartieAuGroupe, 'partie'>, type: string, args: unknown[] = []): ReturnType<typeof envoyerLIntention> => {
  const etat = o.partie.etat();
  return envoyerLIntention(o.partie, intentionDuGeste(etat, gesteDuVerbe(etat, { type, args, siege: etat.net.mySeat }, SANS_PISTE)));
};

/** Le geste qui dépense un Point de Destin à la fenêtre `menace` : le coup d'avant les Dégâts évité, la mort survécue. LDB 17 l.29-32 */
export function gesteDuDestin(menace: NonNullable<Jeu['pendingFateSave']>) {
  const args: ['destin', 'issue', 'eviter' | 'survivre'] = ['destin', 'issue', menace.source === 'avantLesDegats' ? 'eviter' : 'survivre'];
  return { type: 'fenetreChoisir' as const, args };
}
