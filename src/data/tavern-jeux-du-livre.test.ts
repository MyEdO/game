/** Les jeux de taverne et les blocs « Jeu : » de leur livre. NADJ 54 ; MyEdO/game#3000 */
import { describe, expect, it } from 'vitest';
import { TAVERN_GAMES } from './index';
import { stripSpans } from './schemas/source/decoupe';
import { violationsDesLivres } from '../../scripts/source/porteDuSource.mjs';

const REGLE = '**Jeu :** ';
const jeux = TAVERN_GAMES.map(({ id, desc, source }) => ({ id, regle: desc ?? '', book: source.book })).filter(({ book }) => book === 'nuits-agitees-et-dures-journees');

describe('tavernGames.json — les jeux du livre', () => {
  it('chaque jeu adresse un bloc « Jeu : », et lui seul', () => {
    expect(jeux.filter(({ regle }) => !regle.startsWith(REGLE) || regle.indexOf(REGLE, 1) > 0).map(({ id }) => id)).toEqual([]);
    expect(new Set(jeux.map(({ regle }) => regle)).size).toBe(jeux.length);
  });

  it('les jeux du livre encore absents du catalogue sont nommés (#3000, #1921)', () => {
    const absents = violationsDesLivres((chapitres, deLivre) => chapitres.flatMap(({ texte }) => {
      let section = '';
      return texte.split('\n').flatMap((ligne) => {
        if (ligne.startsWith('#')) section = stripSpans(ligne).replace(/^#+\s*|\*\*/g, '').trim();
        const bloc = stripSpans(ligne).trimEnd();
        return bloc.startsWith(REGLE) && !deLivre.some(({ regle }) => regle.startsWith(bloc)) ? [section] : [];
      });
    }), { cites: jeux });
    expect(absents.map(({ violation }) => violation)).toEqual(['QUESTIONS - RÉPONSES']);
  });
});
