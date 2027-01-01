/** Les tables d'une section : bannière, séparateur, ligne, titre, adresse d'une cellule. */
import { describe, it, expect } from 'vitest';
import { violationsDuCorpus } from '../../../../scripts/source/porteDuSource.mjs';
import { type ChapitreParse, type FragmentCellule, type Section, estLigneDeTable } from './decoupe/bloc.ts';
import { cellRefFor, estErreur, findCells, parseChapitre, resoudreFragment, type Resolu } from './decoupe/chapitre.ts';
import { type TableParse, estSeparateur, parseTable } from './decoupe/table.ts';
import { normText, sumOf } from './decoupe/unites.ts';
import { tablesOf } from './decoupe/tables-de-section.ts';
import { A, blocs, chapitreDe, estampille, type Forge, FORGES, ligneDe, sectionOf } from './decoupe.testkit.ts';

/* ─────────────────────────────────────────────────────────────────────────────
 * La BANNIÈRE de table (#1384 B1) : l'extraction Marker rend le titre imprimé en
 * BANDEAU comme une rangée devant les en-têtes. `parseTable` l'absorbe SOUS GARDE.
 * ──────────────────────────────────────────────────────────────────────────── */

/** Première table d'un chapitre forgé dont le markdown porte `motif`. */
function tableAvec(nom: Forge, motif: string): TableParse {
  for (const s of chapitreDe(nom).sections) {
    for (const b of s.blocks) {
      if (!b.md.includes(motif)) continue;
      const t = parseTable(b.md);
      if (t) return t;
    }
  }
  throw new Error(`aucun bloc-table portant ${JSON.stringify(motif)} dans le chapitre forgé ${nom}`);
}

/** Lecture d'AVANT l'absorption : la bannière passée en MINUSCULES, que la garde refuse alors — le
 *  parseur lui-même rend donc son comportement d'avant, sans qu'aucune définition ne soit recopiée
 *  ici. Les en-têtes NORMALISÉS sont identiques (`normText` replie la casse) : la mesure ci-dessous
 *  compare bien les deux lectures du MÊME chapitre. */
function sansAbsorption(chapitre: ChapitreParse): ChapitreParse {
  const sansTitre = (s: Section): Section => ({
    ...s,
    blocks: s.blocks.map((b) => {
      if (!parseTable(b.md)?.titre) return b;
      const lignes = b.md.split('\n');
      const i = lignes.findIndex(estLigneDeTable);
      return { ...b, md: lignes.map((l, k) => (k === i ? l.toLowerCase() : l)).join('\n') };
    }),
  });
  return { sections: chapitre.sections.map(sansTitre) };
}

/** Part des cellules de DONNÉE d'un chapitre que `cellRefFor` sait adresser (en %, arrondi). Le
 *  `hit` est bâti à la position exacte de la cellule — c'est la forme que `findCells` rend. */
function pctAdressable(chapitre: ChapitreParse): number {
  let n = 0;
  let ok = 0;
  for (const s of chapitre.sections) {
    for (const { table, cle, block } of tablesOf(s)) {
      for (const row of table.rows) {
        row.forEach((c, col) => {
          if (!c.trim()) return;
          n++;
          if (cellRefFor(chapitre, { folios: block.folios, sec: s.slug, secOcc: s.occ, table: cle, headers: table.headers, row, col })) ok++;
        });
      }
    }
  }
  return Math.round((ok / n) * 100);
}

describe('parseTable — la bannière de table, absorbée SOUS GARDE', () => {
  it('un bandeau en MAJUSCULES, suivi de son propre séparateur, est absorbé, les en-têtes RÉELS remontent', () => {
    const t = tableAvec('allures', 'TABLEAU DES ALLURES');
    expect(t.titre).toBe('TABLEAU DES ALLURES');
    expect(t.headers).toEqual(['Allure', 'Pas (mètres)', 'Galop (mètres)']);
    expect(t.rows[0]).toEqual(['Lente', '2', '4']);
    expect(t.banniereRefusee).toBeUndefined();
  });

  it('un FOLIO capté en rangée n’est pas un titre — rien n’est sauté', () => {
    const t = tableAvec('bannieres', '| 217 |');
    expect(t.titre).toBeUndefined();
    expect(t.banniereRefusee).toBe('217');
    expect(t.headers).toContain('217');
  });

  it('le séparateur d’index `A` (une seule lettre) n’est pas un titre', () => {
    const t = tableAvec('bannieres', 'Allures de la monture');
    expect(t.titre).toBeUndefined();
    expect(t.banniereRefusee).toBe('A');
    expect(t.headers[0]).toBe('A');
  });

  it('`| Effet | |` est l’en-tête RÉEL d’une table à UNE colonne — jamais sauté', () => {
    const t = tableAvec('bannieres', 'Le cavalier lance sa monture');
    expect(t.titre).toBeUndefined();
    expect(t.banniereRefusee).toBe('Effet');
    expect(t.headers[0]).toBe('Effet');
    expect(t.rows[0][0]).toContain('lance sa monture');
  });

  it('un bandeau devant une table SANS en-têtes n’est pas absorbé', () => {
    // La bannière est en MAJUSCULES et la table a des rangées : les deux premiers volets de la garde
    // l'absorberaient. Le troisième la refuse, parce que la ligne suivante est une DONNÉE (fourchette
    // d100) et non des en-têtes — l'absorber promouvrait `01-05` en en-tête et volerait une rangée.
    const t = tableAvec('bannieres', 'TABLEAU DES MALADRESSES MINEURES');
    expect(t.titre).toBeUndefined();
    expect(t.banniereRefusee).toBe('TABLEAU DES MALADRESSES MINEURES');
    expect(t.rows[0][0]).toBe('01-05');
    expect(t.headers[0]).toBe('');
  });

  it('tout titre absorbé du corpus a au moins 3 lettres (bandeaux de statbloc CAT, FOX, OWL : ADE3 67)', () => {
    const lettres = (s: string) => [...s].filter((c) => /\p{L}/u.test(c)).length;
    expect(violationsDuCorpus(({ parse }) => parse.sections.flatMap((s) => s.blocks
      .filter((b) => { const titre = parseTable(b.md)?.titre; return titre != null && lettres(titre) < 3; })
      .map((b) => `${s.slug}#${s.occ} l.${b.line} : titre absorbé de moins de 3 lettres`)))).toEqual([]);
  });

  it('CONTRAT POSITIF : l’absorption rend adressables des cellules qui ne l’étaient pas', () => {
    // #1384 B1 ; #1887 lot 6a : la table forgée à bannière, à clés de ligne uniques.
    // Avant : les en-têtes réels tombent en rangée, les colonnes 1 et 3 n'ont pour en-tête qu'une case
    // vide — seules les 4 cases de la colonne 2 s'adressent, sur 12 (33 %). Après : les 9 cases (100 %).
    const chapitre = chapitreDe('allures');
    expect(pctAdressable(sansAbsorption(chapitre)), 'lecture d’AVANT l’absorption').toBe(33);
    expect(pctAdressable(chapitre), 'lecture COURANTE').toBe(100);
  });
});

describe('estSeparateur — la ligne délimiteuse de table, prédicat UNIQUE (#1887)', () => {
  it.each([
    ['|-|-|', true],
    ['|:---:|--|', true],
    ['| --- | :-: |', true],
    ['|--||', false],
    ['| a | - |', false],
    ['--|--', false],
  ])('%s → %s', (ligne, attendu) => {
    expect(estSeparateur(ligne)).toBe(attendu);
  });

  it('parseTable lit une séparatrice à UN tiret par cellule comme une à trois tirets', () => {
    const table = (sep: string) => parseTable(['| Clé | Valeur |', sep, '| a | 1 |', '| b | 2 |'].join('\n'));
    const courte = table('|-|-|');
    expect(courte).toEqual(table('|---|---|'));
    expect(courte?.rows).toEqual([['a', '1'], ['b', '2']]);
  });
});

/* Rangée de table ouverte par une ancre de page (#5362) : chapitre forgé `ancreDeTable`. */
describe('estLigneDeTable — la ligne de table, prédicat UNIQUE (#5362)', () => {
  it('une rangée ouverte par une ancre de page est une ligne de table, au brut comme au bloc', () => {
    const ligne = ligneDe('ancreDeTable', A(158));
    const brute = FORGES.ancreDeTable[ligne - 1];
    expect(brute.startsWith('<span id="page-')).toBe(true);
    expect(estLigneDeTable(brute)).toBe(true);
    const section = sectionOf('ancreDeTable', 'le-role-de-la-guilde');
    expect(tablesOf(section).map((t) => t.block.line)).toContain(ligne);
  });
});

/* Le `<br>` de cellule (#1384 B2) : UNE seule table dans sa section (donc aucune
 * ambiguïté de clé), qui porte les deux formes à la fois — une CLÉ coupée et une CELLULE non-clé coupée. */
const SEC_BR = 'cout-des-changements-de-metier-et-de-don';

describe('`<br>` de cellule — saut de ligne IMPRIMÉ : absorbé à l’adressage, rendu en `\\n`', () => {
  const chapitre = () => chapitreDe('br');
  const frag = (row: string, col: string) =>
    resoudreFragment(
      chapitre(),
      estampille<FragmentCellule>(chapitre(), { kind: 'cellule', sec: SEC_BR, secOcc: 1, row, col }),
    );

  it('une CLÉ de ligne coupée par un `<br>` est adressable telle qu’elle se LIT', () => {
    // L'adresse porte la clé IMPRIMÉE, jamais la balise d'extraction.
    const res = frag('Abandonner un Métier Terminé', 'Coût en PX');
    expect(estErreur(res)).toBe(false);
    expect((res as Resolu).md).toBe('80 PX');
    expect((res as Resolu).folios).toContain(49);
  });

  it('une CELLULE à `<br>` rend le SAUT qu’elle imprime, jamais la balise (règle 5)', () => {
    const res = frag('+1 Palier de Don', 'Coût en PX');
    expect(estErreur(res)).toBe(false);
    expect((res as Resolu).md).toBe('80 PX +80 PX par fois où\nle Don a déjà été pris');
    expect((res as Resolu).md).not.toContain('<br>');
  });

  it('le md d’un fragment de BLOCS ne porte plus de `<br>` sur ses lignes de table (rendu GFM)', () => {
    const res = blocs('br', SEC_BR, 0, 0);
    expect(estErreur(res)).toBe(false);
    expect((res as Resolu).md).not.toContain('<br>');
    expect((res as Resolu).md).toContain('Abandonner un Métier Terminé');
  });

  it('ANGLE MORT DIT : `normText` (donc `sumOf`) est AVEUGLE au `<br>` — les deux formes ont la même empreinte', () => {
    expect(normText('Abandonner un Métier<br>Terminé')).toBe(normText('Abandonner un Métier Terminé'));
    expect(sumOf('| a<br>b |')).toBe(sumOf('| a b |'));
  });
});

describe('TITRE de table (#1739) — bannière absorbée, ou légende `**X**` du bloc qui précède', () => {
  const section = (slug: string) => sectionOf('legendes', slug);

  it('la légende `**X**` titre sa table, et la prose qui suit reste dans SA section', () => {
    const s = section('sacs-et-coffres');
    expect(chapitreDe('legendes').sections.filter((x) => x.slug === 'sacs-et-coffres')).toHaveLength(1);
    expect(tablesOf(s).map((t) => [t.table.titre, t.cle])).toEqual([['SACS ET COFFRES', 'sacs et coffres#1']]);
    expect(s.blocks.some((b) => b.md.startsWith('**Besace :**'))).toBe(true);
  });

  it('la légende titre la table d’une section au titre numéroté', () => {
    const s = section('2-choisir-la-zone');
    expect(tablesOf(s).map((t) => t.table.titre)).toEqual(['ZONES TOUCHÉES']);
  });

  it('légende au-dessus d’une table à en-tête VIDE — aucune rangée perdue', () => {
    const [t] = tablesOf(section('posologie'));
    expect([t.table.titre, t.table.headers, t.table.rows[0], t.table.banniereRefusee])
      .toEqual(['TAILLE ET POSOLOGIE', ['', ''], ['Minuscule', 'Une seule dose en vaut dix.'], undefined]);
  });

  it('les tables partagées entre appelants sont gelées en profondeur : lecture, en-têtes, rangées et chacune', () => {
    const [{ table }] = tablesOf(section('posologie'));
    expect([table, table.headers, table.rows, ...table.rows].every((x) => Object.isFrozen(x))).toBe(true);
  });

  it('un `**X**` suivi d’une ligne VIDE puis d’un paragraphe n’est pas une légende ; la bannière absorbée prime', () => {
    const [s] = parseChapitre(['**X**', '', 'Prose.', '', '| a | b |', '|---|---|', '| 1 | 2 |', '', '**Y**', '', '| | BANDEAU | |', '|--|--|--|', '| c | d | e |', '| 3 | 4 | 5 |'].join('\n')).sections;
    expect(tablesOf(s).map((t) => [t.table.titre, t.cle])).toEqual([[undefined, undefined], ['BANDEAU', 'bandeau#1']]);
  });

  // #1739 #1970 : hors CRB, la légende `**X**` au-dessus d'une table est lue comme son titre.
  const titresDe = (slug: string) => tablesOf(section(slug)).map((t) => t.table.titre);

  it.each([
    'Jour du Gel - Veille de l’an',
    'Jour des Brumes - Fête des ombres',
    'Mi-Moisson - Équinoxe des granges',
    'Longue Nuit - Solstice des neiges',
  ])('la légende en casse mixte « %s » est lue titre de la table qui suit', (titre) => {
    expect(titresDe('calendrier')).toContain(titre);
  });

  it('la légende d’une seule lettre « A » est lue titre de la table qui suit', () => {
    expect(titresDe('index')).toEqual(['A']);
  });
});

describe('FragmentCellule.table (#1739) — une clé de ligne ambiguë entre tables se résout dans SA table', () => {
  const chapitre = () => chapitreDe('rates');
  const brouillon = (table?: string) =>
    estampille<FragmentCellule>(chapitre(), { kind: 'cellule', sec: 'arcanes-multiples', secOcc: 1, row: '05 ou moins', col: 'Effet', ...(table ? { table } : {}) });

  it('une clé de ligne présente dans les DEUX tables titrées — sans `table`, ambiguë ; avec, résolue', () => {
    expect((resoudreFragment(chapitre(), brouillon()) as { error: string }).error).toBe('ligne-ambigue');
    expect((resoudreFragment(chapitre(), brouillon('table des grands ratés#1')) as Resolu).md).toMatch(/^Babil/);
    expect((resoudreFragment(chapitre(), brouillon('table des petits ratés#1')) as Resolu).md).toMatch(/^Langue pâteuse/);
  });

  it('`cellRefFor` pose `table` QUAND la clé est ambiguë, et seulement alors', () => {
    const [hit] = findCells(chapitre(), normText(
      'Babil : vous bredouillez des sons sans suite pendant 1d10 Rounds, sans pouvoir parler.'));
    expect(cellRefFor(chapitre(), hit)).toMatchObject({ row: '05 ou moins', col: 'Effet', table: 'table des grands ratés#1' });
    const [unique] = findCells(chapitreDe('corruption'), normText('+1 Agilité'));
    expect(cellRefFor(chapitreDe('corruption'), unique)).not.toHaveProperty('table');
  });

  it('`cellRefFor` prend la case visée pour clé quand deux lignes de sa table portent les mêmes', () => {
    const double = parseChapitre('# Essais\n\n| D100 | Effet |\n|---|---|\n| 34 – 39 | Le témoin se cache. |\n| 34 – 39 | Le témoin se lasse. |\n');
    const [hit] = findCells(double, normText('Le témoin se lasse.'));
    expect(cellRefFor(double, hit)).toMatchObject({ row: 'Le témoin se lasse.', col: 'Effet' });
  });
});
