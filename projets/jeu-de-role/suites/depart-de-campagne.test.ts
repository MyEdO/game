/** Le départ d'une campagne : ce que l'arrivée vaut au groupe se joue après l'accueil de sa scène. MyEdO/game#7875 */
import { describe, expect, it } from 'vitest';
import { ouvrirLaPartieJoueur } from '../../../src/hote/joueurDeCampagne';
import { JEUX } from '../partie';

/** L'Ennemi Intérieur commencé avec le héros prétiré `heros`. */
function commencerAvec(heros: string) {
  const jeu = JEUX.find((j) => j.id === 'la-diligence')!.ouvrir();
  const joueur = ouvrirLaPartieJoueur(jeu.partie as never, { graine: 1, depart: 'la-diligence' });
  const { partie } = joueur.o;
  const envoyer = (type: string, ...args: unknown[]) => partie.envoyer({ type, args } as never);
  /** Joue les séquences ouvertes jusqu'à la dernière, sans prendre de secret (`offrirUnSecret`). */
  const clore = () => {
    for (let i = 0; i < 20 && partie.etat().pendingCascade; i++) {
      const { participants, cursor } = partie.etat().pendingCascade!;
      if (participants[cursor]?.options) envoyer('jetRegler', 'cascade', 'choix', 'aucun', participants[cursor].id);
      for (const geste of ['jetLancer', 'jetValider', 'fenetreFermer']) envoyer(geste, 'cascade');
    }
  };
  envoyer('recruterLeHeros', { pretire: heros });
  clore();
  joueur.commencer(() => {});
  return { etat: () => partie.etat(), clore };
}
const position = ({ compagnies, compagnieDuGroupe }: ReturnType<ReturnType<typeof commencerAvec>['etat']>) => compagnies.find((c) => c.id === compagnieDuGroupe)?.position;

describe('commencer une campagne', () => {
  it('sans Test à l’entrée, l’arrivée se joue aussitôt', () => {
    const { etat } = commencerAvec('sigrid-sommerfeld');
    expect(etat().pendingCascade).toBeNull();
    expect([position(etat())?.lieu, etat().scene?.id, etat().dialogue !== null, etat().lieuOuvert]).toEqual(['la-diligence', 'la-diligence', true, true]);
  });
  it('un Test de Psychologie à l’entrée passe devant, puis l’arrivée se joue', () => {
    const { etat, clore } = commencerAvec('golthog');
    const attendu = commencerAvec('sigrid-sommerfeld').etat();
    expect(position(etat()), 'le groupe est à son lieu dès l’accueil').toEqual(position(attendu));
    expect([etat().pendingCascade !== null, etat().dialogue]).toEqual([true, null]);
    clore();
    expect(etat().pendingCascade).toBeNull();
    expect(etat().dialogue).toEqual(attendu.dialogue);
  });
});
