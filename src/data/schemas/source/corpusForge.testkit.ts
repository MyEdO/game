/**
 * Le CORPUS FORGÉ (#5573) : l'accès au corpus que reçoivent le manifeste (`manifesteDe`), la route d'un chapitre
 * (`texteDuChapitre`, `servirLaSource`) et le greffon (`proseSource`) de `scripts/source/prose-source-plugin.mjs`, posé
 * sur un chapitre de fixture hors dépôt (`os.tmpdir()`), jamais sur le `Source/` réel. Le chemin du chapitre prend la
 * FORME DE PRODUCTION : relatif à la racine, séparateurs de la plateforme.
 */
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative } from 'node:path';
import { fragmentBlocs, parseChapitre } from './decoupe/chapitre';
import { type ChapitreParse, type FragmentBlocs } from './decoupe/bloc';
// @ts-expect-error - plugin ESM JS (pas de types) — même convention que `vitest.config.ts`
import { texteServi } from '../../../../scripts/source/prose-source-plugin.mjs';

/** Le texte du chapitre forgé : deux sections de prose, la première section à table, qui en porte deux titrées (une
 *  cellule s'y désigne avec sa table), et une section à table qui revient (`SECTION_REPETEE`). */
export const CHAPITRE = `# Peur

<span data-folio="190"></span>

La Peur est une réaction à quelque chose de perturbant ou d'effrayant, un texte assez long pour être adressable sans ambiguïté.

Un second paragraphe de la Peur, qu'un fragment de blocs peut prendre pour départ ou pour fin, lui aussi assez long.

# Terreur

La Terreur est une réaction à quelque chose d'horrible, un second passage tout aussi long et parfaitement distinct du premier.

# Localisation

Chaque coup porte à une zone du corps, que désigne la table des coups puis celle des séquelles qui la prolonge.

**Coups**

| Zone | Effet | Durée |
| --- | --- | --- |
| Tete | Le coup porte au front | Une heure |
| Bras | Le coup porte au poignet | Un jour |

**Séquelles**

| Zone | Effet | Durée |
| --- | --- | --- |
| Jambe | La marche devient pénible | Une semaine |
| Torse | Le souffle se fait court | Un mois |

# Armures

Une première rubrique des protections, avec sa table de cuirs et de mailles, rédigée pour le banc des adresses.

| Pièce | Points |
| --- | --- |
| Cuir | 1 |
| Mailles | 2 |

# Armures

Une seconde rubrique des protections, avec sa table de plaques et de boucliers, distincte de la première en tout point.

| Pièce | Points |
| --- | --- |
| Plaques | 3 |
| Bouclier | 2 |
`;

/** La section du chapitre forgé qui revient (`secOcc`), chacune de ses occurrences avec sa table. */
export const SECTION_REPETEE = 'armures';

/** Le livre et le chapitre du corpus forgé. */
export const LIVRE = 'livre-de-base';
export const CH = '99';
/** Le fichier du chapitre `CH` : un numéro de chapitre qu'aucune adresse de la donnée ne vise. */
export const FICHIER = '99 - Chapitre forge.md';

/** Le second livre du corpus forgé : un livre servi autre que `LIVRE`, pour qu'une adresse en change. Son chapitre
 *  `CH`, puis le chapitre `CRLF`. */
const AUTRE = { book: 'core-rulebook-5e', abbr: 'CRB', ch: CH, fichier: FICHIER, texte: `# Introduction

Un chapitre d'un second livre, assez long pour être adressable, qui ne sert qu'à offrir un autre livre à l'adresse.

Son second paragraphe, qu'un fragment de blocs peut prendre pour départ ou pour fin, lui aussi assez long.
` };

/** Le second chapitre de `AUTRE`, écrit sur le disque aux fins de ligne CRLF : servi, il les a au LF (`texte`). */
export const CRLF = { book: AUTRE.book, ch: '100', fichier: '100 - Chapitre forge CRLF.md', texte: '# Annexe\r\n\r\nUn chapitre écrit aux fins de ligne CRLF, que le corpus sert ramenées au LF.\r\n' };

const dossiers: string[] = [];
process.once('exit', () => { for (const d of dossiers) rmSync(d, { recursive: true, force: true }); });

/** Le chemin d'un chapitre forgé neuf, de texte `CHAPITRE`, dans son propre dossier temporaire avec les chapitres de
 *  `AUTRE` et `CRLF`, retiré à la sortie du processus. */
export function forgerLeChapitre(): string {
  const corpus = mkdtempSync(join(tmpdir(), 'prose-corpus-'));
  dossiers.push(corpus);
  for (const [livre, fichier, texte] of [[LIVRE, FICHIER, CHAPITRE], [AUTRE.book, AUTRE.fichier, AUTRE.texte], [CRLF.book, CRLF.fichier, CRLF.texte]]) {
    mkdirSync(join(corpus, livre), { recursive: true });
    writeFileSync(join(corpus, livre, fichier), texte, 'utf8');
  }
  return relative(process.cwd(), join(corpus, LIVRE, FICHIER));
}

/** L'accès au corpus forgé du chapitre `chapitre` (`forgerLeChapitre`) : `LIVRE` et son chapitre `CH`, `AUTRE` et les
 *  siens, à l'interface que le greffon consomme ; texte servi par la lecture de production (`texteServi`), mémoire par
 *  `livre|chapitre`, comme le lecteur partagé (`lecteur-fs.mjs`) que la production lui passe. */
export function corpusDe(chapitre: string) {
  const cache = new Map<string, ChapitreParse>();
  const racine = dirname(dirname(chapitre));
  const chemins: Record<string, string> = {
    [`${LIVRE}|${CH}`]: chapitre,
    [`${AUTRE.book}|${AUTRE.ch}`]: join(racine, AUTRE.book, AUTRE.fichier),
    [`${CRLF.book}|${CRLF.ch}`]: join(racine, CRLF.book, CRLF.fichier),
  };
  const chemin = (book: string, ch: string): string | null => chemins[`${book}|${ch}`] ?? null;
  const texte = (book: string, ch: string): string | null => {
    const fichier = chemin(book, ch);
    return fichier ? (texteServi(fichier) as string) : null;
  };
  return {
    chemin,
    texte,
    dossiers: () => [...new Set(Object.values(chemins).map((c) => dirname(c)))],
    lire: (book: string, ch: string) => {
      const lu = texte(book, ch);
      if (lu === null) return null;
      const clef = `${book}|${ch}`;
      if (!cache.has(clef)) cache.set(clef, parseChapitre(lu));
      return cache.get(clef)!;
    },
    oublier: (book: string, ch: string) => cache.delete(`${book}|${ch}`),
    livres: () => [LIVRE, AUTRE.book],
    abbr: (book: string) => (book === LIVRE ? 'LDB' : AUTRE.abbr),
    chapitres: (book: string) => (book === LIVRE ? [CH] : book === AUTRE.book ? [AUTRE.ch, CRLF.ch] : []),
  };
}

/** L'adresse du premier bloc de la section `titre` du chapitre forgé (`CHAPITRE`), empreinte posée. */
export function adresseForgee(titre: string): { book: string; ch: string; parts: FragmentBlocs[] } {
  const parse = parseChapitre(CHAPITRE);
  const section = parse.sections.find((s) => s.title === titre);
  if (!section) throw new Error(`chapitre forgé sans section « ${titre} »`);
  return { book: LIVRE, ch: CH, parts: [fragmentBlocs(parse, { sec: section.slug, secOcc: section.occ, b0: 0, b1: 0 })] };
}

/** Le corpus forgé d'un chapitre neuf (`forgerLeChapitre`). */
export const corpusForge = () => corpusDe(forgerLeChapitre());
