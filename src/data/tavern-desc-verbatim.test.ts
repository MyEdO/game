/**
 * GARDE DE VERBATIM — `tavernGames.json` `desc` ↔ `Source/` (AGENTS.md règle 5,
 * formatage Markdown CONSERVÉ).
 *
 * Le défaut que cette garde ferme est une CLASSE, mesurée sur le stock (#1279 S4-a) : trois entrées
 * avaient perdu le Markdown de la source en cours de route (`**Pari Accessible (+20)**` rendu en
 * texte nu, `*Exténué*` en texte nu) sans qu'aucun test ne s'en aperçoive — le schéma valide la FORME
 * d'une `desc`, jamais sa FIDÉLITÉ. Rien ne reliait la donnée à son texte.
 *
 * MÉTHODE : chaque `desc` doit être le bloc « **Jeu :** » d'une section du livre que cite sa
 * `source.book`, à l'étiquette près. Une seule tolérance, et elle est STRUCTURELLE, jamais une
 * réécriture : Marker coupe un paragraphe qui franchit une frontière de page et insère l'ancre de
 * folio au début de la continuation — le paragraphe se RECOLLE donc par-dessus l'ancre. Aucun
 * caractère n'est réécrit.
 *
 * Le livre se lit par la porte du Source (`violationsDesLivres`, #5573) : l'invariant reçoit les
 * chapitres du livre cité et rend ses constats, jamais la prose.
 */
import { describe, it, expect } from 'vitest';
import { TAVERN_GAMES } from './index';
import { stripSpans } from './schemas/source/decoupe';
import { violationsDesLivres } from '../../scripts/source/porteDuSource.mjs';

/** Un bloc « Jeu : » du livre, étiquette retirée : le titre de sa section, la ligne telle quelle, et la ligne
 *  RECOLLÉE par-dessus les ancres de folio qui la coupent (`<span … data-folio>` en tête de la continuation,
 *  séparée par des lignes vides). */
type BlocDeJeu = { section: string; brut: string; recolle: string };

/** Les blocs « Jeu : » d'un chapitre. @param texte le texte du chapitre, fins de ligne au LF */
function blocsDeJeu(texte: string): BlocDeJeu[] {
  const L = texte.split('\n');
  const blocs: BlocDeJeu[] = [];
  let section = '';
  L.forEach((l, i) => {
    if (/^#/.test(l)) section = stripSpans(l).replace(/^#+\s*/, '').replace(/\*\*/g, '').trim();
    if (!l.startsWith('**Jeu :**')) return;
    // Une ancre de folio posée en fin de ligne (page suivante sans texte) n'est pas de la prose.
    const brut = stripSpans(l).replace(/^\*\*Jeu :\*\* /, '');
    let recolle = brut;
    for (let k = i + 1; k < L.length; k++) {
      if (!L[k].trim()) continue;
      const m = /^<span[^>]*data-folio[^>]*><\/span>(.*)$/.exec(L[k]);
      if (!m) break;
      // La ligne coupée conserve son espace de fin : recoller en ajoutant un second le doublerait.
      recolle = `${recolle.replace(/\s+$/, '')} ${m[1]}`;
    }
    blocs.push({ section, brut, recolle });
  });
  return blocs;
}

/** La prose de chaque jeu, telle que le module chargé la matérialise, avec le livre que cite sa source. */
const proses = TAVERN_GAMES.flatMap((g) => (g.desc === undefined ? [] : [{ id: g.id, desc: g.desc, book: g.source.book }]));

/** Ce que l'invariant constate : le verdict de chaque jeu (bloc brut, bloc recollé, Markdown perdu, introuvable), et
 *  chaque section du livre dont le bloc « Jeu : » n'est INGÉRÉ par aucun jeu — nommée par son titre. */
type Constat =
  | { id: string; verdict: 'brut' | 'recolle' | 'markdown-perdu' | 'introuvable' }
  | { absent: string };

let constats: Constat[] | undefined;
/** Les constats de tous les livres cités, joués DANS la porte. Mémoïsé : un seul passage pour toute la garde. */
function constatsDesLivres(): Constat[] {
  constats ??= violationsDesLivres(
    (chapitres, deLivre): Constat[] => {
      const blocs = chapitres.flatMap((c) => blocsDeJeu(c.texte));
      const nu = (s: string) => s.replace(/\*/g, '');
      const verdicts = deLivre.map(({ id, desc }): Constat => {
        if (blocs.some((b) => b.brut === desc)) return { id, verdict: 'brut' };
        if (blocs.some((b) => b.recolle === desc)) return { id, verdict: 'recolle' };
        if (blocs.some((b) => nu(b.brut) === nu(desc) || nu(b.recolle) === nu(desc))) return { id, verdict: 'markdown-perdu' };
        return { id, verdict: 'introuvable' };
      });
      // Un bloc est INGÉRÉ si une desc lui est égale, ou le prolonge (cas du paragraphe recollé).
      const ingere = (b: BlocDeJeu) => deLivre.some((g) => g.desc === b.brut || g.desc.startsWith(b.brut.replace(/\s+$/, '')));
      return [...verdicts, ...blocs.filter((b) => !ingere(b)).map((b) => ({ absent: b.section }))];
    },
    { cites: proses },
  ).map(({ violation }) => violation);
  return constats!;
}

const verdicts = () => constatsDesLivres().flatMap((c) => ('id' in c ? [c] : []));

describe('tavernGames.json — chaque `desc` est le VERBATIM de sa règle dans Source/ (règle 5)', () => {
  it('chaque jeu porte sa prose (`exiges: [desc]`, `defs/tavernGames.ts`)', () => {
    expect(proses.map((g) => g.id)).toEqual(TAVERN_GAMES.map((g) => g.id));
  });

  // Le catalogue est un SOUS-ENSEMBLE du livre tant que des jeux restent à ingérer : ce test
  // NOMME ce qui manque, de sorte que l’ingestion d’un jeu se voie ici (la liste doit décroître).
  it('les jeux du livre encore ABSENTS du catalogue sont nommés (#3000, #1921)', () => {
    expect(constatsDesLivres().flatMap((c) => ('absent' in c ? [c.absent] : []))).toEqual([
      'QUESTIONS - RÉPONSES',
      "L'IMPÉRATRICE ÉCARLATE",
    ]);
  });

  it('chaque desc est byte-identique à un bloc « Jeu : » du livre cité (Markdown compris)', () => {
    expect(
      verdicts().filter((v) => v.verdict === 'markdown-perdu' || v.verdict === 'introuvable').map((v) => `${v.id} : ${v.verdict}`),
      '`markdown-perdu` : la règle 5 conserve le formatage ; `introuvable` : aucun bloc « Jeu : » ne correspond',
    ).toEqual([]);
    expect(verdicts().map((v) => v.id)).toEqual(proses.map((g) => g.id));
  });

  it('le RECOLLAGE par-dessus une ancre de folio ne sert qu’aux règles qui enjambent une page', () => {
    // Il est structurel et rare : le mesurer empêche qu'il devienne une tolérance fourre-tout qui
    // masquerait une vraie divergence.
    expect(verdicts().filter((v) => v.verdict === 'recolle').map((v) => v.id)).toEqual(['alvatafl']);
  });
});
