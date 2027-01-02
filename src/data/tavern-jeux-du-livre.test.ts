/** Les jeux de taverne et les blocs « Jeu : » de leur livre. NADJ 54 ; MyEdO/game#3000 */
import { describe, expect, it } from 'vitest';
import { TAVERN_GAMES } from './index';
import { stripSpans } from './schemas/source/decoupe/bloc';
import { memeTexte } from './schemas/source/decoupe/unites';
import { parseChapitre } from './schemas/source/decoupe/chapitre';
import { violationsDesLivres } from '../../scripts/source/porteDuSource.mjs';

const REGLE = '**Jeu :** ';
const jeux = TAVERN_GAMES.map(({ id, desc, source }) => ({ id, regle: desc ?? '', book: source.book })).filter(({ book }) => book === 'nuits-agitees-et-dures-journees');

describe('tavernGames.json — les jeux du livre', () => {
  it('chaque jeu adresse un seul bloc « Jeu : »', () => {
    expect(jeux.filter(({ regle }) => !regle.startsWith(REGLE) || regle.indexOf(REGLE, 1) > 0).map(({ id }) => id)).toEqual([]);
    expect(new Set(jeux.map(({ regle }) => regle)).size).toBe(jeux.length);
  });

  it('chaque jeu adresse sa section jusqu’au bout, table et « Spécial : » compris (#3000)', () => {
    const tronques = violationsDesLivres((chapitres, deLivre) => chapitres.flatMap(({ texte }) =>
      parseChapitre(texte).sections.flatMap(({ blocks }) => {
        const debut = blocks.findIndex(({ md }) => md.startsWith(REGLE));
        const jeu = debut < 0 ? undefined : deLivre.find(({ regle }) => blocks[debut].md.startsWith(regle.slice(0, 80)));
        return jeu && !memeTexte(jeu.regle, blocks.slice(debut).map(({ md }) => md).join('\n\n')) ? [jeu.id] : [];
      })), { cites: jeux });
    expect(tronques.map(({ violation }) => violation)).toEqual([]);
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
