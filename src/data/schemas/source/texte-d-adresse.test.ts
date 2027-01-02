// Tests du DÉCIDEUR DE TEXTE d'une adresse (#1887, lot 6a-2a) : les unités que le rendu produit
// (`unitesDe`), la préparation d'un texte libre (`unitesDuTexte`), `aligner` et la décision de `judge`
// (`scripts/source/derive-decoupes.mjs`). Les volets « dépôt » lisent les adresses stockées et le VRAI
// `Source/` par la porte (`violationsDesLivres`) ; les forges et les verdicts lisent une fixture ou le corpus forgé.
import { describe, it, expect } from 'vitest';
import { type ChapitreParse, type Fragment, MIN_FRAGMENT } from './decoupe/bloc.ts';
import { type Unite, aligner, joinNorm, memeTexte, normText, unitesDuTexte } from './decoupe/unites.ts';
import {
  estErreur,
  fichierDuChapitre,
  findAllRuns,
  findCells,
  fragmentBlocs,
  fragmentCellule,
  parseChapitre,
  resoudreAdresse,
  unitesDe,
  unitesDuBloc,
} from './decoupe/chapitre.ts';
import { tablesOf } from './decoupe/tables-de-section.ts';
import { adressesDuDepot } from '../../../../scripts/source/adresses.mjs';
import type { LecteurDeLivres } from '../../../../scripts/source/lieux.mjs';
import { CHAPITRE as CHAPITRE_FORGE, LIVRE as LIVRE_FORGE, corpusForge } from './corpusForge.testkit';
import { violationsDesLivres } from '../../../../scripts/source/porteDuSource.mjs';
// @ts-expect-error - dérivation ESM JS (pas de types) — même convention que `vitest.config.ts`
import { PRESENTE_AU_LIVRE, contenueNonProposee, judge, verifier } from '../../../../scripts/source/derive-decoupes.mjs';
import { cellRefFor } from './decoupe/chapitre';
import { type DescRef } from './decoupe/bloc';

/** Le corpus forgé : `LIVRE_FORGE`, d'un seul chapitre de texte `CHAPITRE_FORGE`, lu par son lecteur. */
const FORGE: LecteurDeLivres = corpusForge();
const FORGE_PARSE = parseChapitre(CHAPITRE_FORGE);
/** Le `md` du bloc `b` de la section de titre `titre` du chapitre forgé. */
const blocForge = (titre: string, b: number): string => FORGE_PARSE.sections.find((s) => s.title === titre)!.blocks[b].md;
/** `judge` sur une desc du livre forgé, lu par le corpus forgé. */
const jugeForge = (desc: string) => judge({ source: { book: LIVRE_FORGE }, desc }, FORGE);

/** Unités d'un fragment ; lève sur une erreur de résolution. */
function unites(chapitre: ChapitreParse, frag: Fragment): Unite[] {
  const u = unitesDe(chapitre, frag);
  if (estErreur(u)) throw new Error(`${u.error} : ${u.detail}`);
  return u.unites;
}

/** Le rendu assemblé des unités. */
const assemble = (us: Unite[]): string => us.map((u) => u.sep + u.md).join('');
const normDe = (us: readonly Unite[]): string => joinNorm(us.map((u) => u.norm));

/** Verdict de `judge` sur une desc PARTIE STRICTE d'un bloc. */
const SOUS_BLOC = { verdict: 'ECHEC', reason: 'sous-bloc (desc = fragment d\'un bloc)' };

/** Fixture : un bloc-table à bannière, une légende et sa table (mêmes clés), une cellule à `<br>`, un
 *  bloc à ligne vide interne (marqueur de page seul sur sa ligne), un bloc de prose. */
const FIXTURE = [
  '# Essais',
  '',
  "Paragraphe d'ouverture assez long pour être un bloc de prose ordinaire et adressable.",
  '',
  '| | TABLEAU DES ESSAIS | |',
  '|---|---|---|',
  '| Clé | Effet | Note |',
  '|---|---|---|',
  '| Tête | Assommé<br>deux rounds | a |',
  '| Bras | Fracture | b |',
  '',
  '**Table des rechutes**',
  '',
  '| Clé | Effet | Note |',
  '|---|---|---|',
  '| Tête | Migraine | c |',
  '| Bras | Entorse | d |',
  '',
  'Texte avant le saut',
  '<span id="page-3-0"></span>',
  'Texte après le saut, dans le même bloc.',
  '',
  'Dernier paragraphe de la section, lui aussi assez long pour être adressable seul.',
  '',
].join('\n');
const CHAPITRE = parseChapitre(FIXTURE);
const ESSAIS = CHAPITRE.sections.find((s) => s.slug === 'essais')!;
const blocs = (b0: number, b1: number) => fragmentBlocs(CHAPITRE, { sec: 'essais', secOcc: 1, b0, b1 });
const cellule = (row: string, col: string, table: string) =>
  fragmentCellule(CHAPITRE, { sec: 'essais', secOcc: 1, row, col, table });
const [CLE_ESSAIS, CLE_RECHUTES] = tablesOf(ESSAIS).map((t) => t.cle!);

const ADRESSES = adressesDuDepot()
  .map(({ ref: brut, source }) => {
    const ref = brut as DescRef;
    return { ref, page: source?.book === ref?.book ? source?.page : undefined };
  })
  .filter(({ ref }) => ref && Array.isArray(ref.parts));

describe('1. composition : le rendu est l’assemblage de ses unités, sa norme leur jointure', () => {
  it('sur chaque fragment et chaque adresse stockés', () => {
    expect(violationsDesLivres((chapitres, refs) => refs.flatMap((ref) => {
      const fichier = fichierDuChapitre(chapitres.map((x) => x.fichier), ref.ch);
      const c = chapitres.find((x) => x.fichier === fichier)?.parse;
      if (!c) return [`${ref.ch} : chapitre introuvable`];
      const res = resoudreAdresse(c, ref);
      if (estErreur(res)) return [`${ref.ch} : ${res.error}`];
      const ecarts = normText(res.md) === normDe(ref.parts.flatMap((p) => unites(c, p))) ? [] : [`${ref.ch} : rendu ≠ jointure des unités`];
      return [...ecarts, ...ref.parts.filter((p) => normText(assemble(unites(c, p))) !== normDe(unites(c, p))).map(() => `${ref.ch} : fragment ≠ assemblage`)];
    }), { cites: ADRESSES.map(({ ref }) => ref) })).toEqual([]);
  });

  it('sur la fixture : bannière, légende, cellule à `<br>`, ligne vide interne', () => {
    const lus = ESSAIS.blocks.map((_, i) => unites(CHAPITRE, blocs(i, i)));
    expect(lus.map((us) => us[0].kind)).toEqual(['bloc', 'ligne', 'bloc', 'ligne', 'bloc', 'bloc']);
    expect(ESSAIS.blocks[4].md).toContain('\n\n');
    for (const us of [...lus, unites(CHAPITRE, blocs(0, ESSAIS.blocks.length - 1)), unites(CHAPITRE, cellule('Tête', 'Effet', CLE_ESSAIS))]) {
      expect(normText(assemble(us))).toBe(normDe(us));
    }
    expect(unites(CHAPITRE, cellule('Tête', 'Effet', CLE_ESSAIS))[0].md).toBe('Assommé\ndeux rounds');
  });

  it('les unités mémoïsées d’un bloc sont gelées : un appelant ne corrompt pas le mémo', () => {
    const [u] = unites(CHAPITRE, blocs(0, 0));
    expect(() => { (u as { md: string }).md = 'x'; }).toThrow(TypeError);
    expect(() => { (u.pos as { rang: number }).rang = 9; }).toThrow(TypeError);
    expect(() => { (unitesDuBloc(ESSAIS, 0) as Unite[]).push(u); }).toThrow(TypeError);
    const md = ESSAIS.blocks[0].md;
    expect(unites(CHAPITRE, blocs(0, 0))[0]).toEqual({ md, sep: '', norm: normText(md), pos: { sec: 'essais', secOcc: 1, rang: 0 }, kind: 'bloc' });
  });

  it('sur les textes libres des fixtures', () => {
    for (const md of [...ESSAIS.blocks.map((b) => b.md), '***\n\nUn paragraphe.\n\n**']) {
      expect(normDe(unitesDuTexte(md))).toBe(normText(md));
    }
    // Une ligne de titre est traduite (ci-dessous) : la norme est celle du texte traduit.
    expect(normDe(unitesDuTexte(FIXTURE))).toBe(normText(FIXTURE.replace('# Essais', '**Essais**')));
  });

  it('une ligne de titre markdown du texte libre devient le titre du fil, en gras', () => {
    const [titre, paragraphe] = unitesDuTexte(FIXTURE);
    expect(titre.md).toBe('**Essais**');
    expect(paragraphe.md).toBe(ESSAIS.blocks[0].md);
    expect(unitesDuTexte('### **Titre** ##\nsuite du paragraphe')[0].md).toBe('**Titre**\nsuite du paragraphe');
  });
});

describe('2. aller-retour : chaque fragment et chaque adresse stockés repassent par `judge`', () => {
  const ADOPTABLES = ['EXACT', 'EXACT-MULTI-SECTIONS', 'MONTAGE', 'CELLULE'];
  const cas = ADRESSES.flatMap(({ ref, page }) => [
    { book: ref.book, ref, page },
    ...(ref.parts.length > 1 ? ref.parts.map((p) => ({ book: ref.book, ref: { ...ref, parts: [p] }, page })) : []),
  ]);
  const nom = (ref: DescRef) => `${ref.book} ${ref.ch} ${JSON.stringify(ref.parts.map((p) => (p.kind === 'blocs' ? `${p.sec}:${p.b0}-${p.b1}` : `${p.sec}:${p.row}×${p.col}`)))}`;

  /** Les écarts de l'aller-retour d'une adresse dans son livre, lu par `lecteur` ; `livre` : ses chapitres parsés. */
  function ecartsDe(ref: DescRef, page: number | undefined, lecteur: LecteurDeLivres, livre: readonly ChapitreParse[]): string[] {
    const chapitreDe = (ch: string): ChapitreParse | null => lecteur.lire(ref.book, ch);
    /** Nombre de places du livre où ce texte se lit à l'identique (runs de blocs et cases). */
    const placesDuLivre = (md: string): number => {
      const norme = normText(md);
      return livre.reduce((n, parse) => n + findAllRuns(parse, norme).length + findCells(parse, norme).length, 0);
    };
    const c = chapitreDe(ref.ch);
    if (!c) return ['chapitre introuvable'];
    const res = resoudreAdresse(c, ref);
    if (estErreur(res)) return [`${res.error} : ${res.detail}`];
    const j = judge({ source: { book: ref.book, page }, desc: res.md }, lecteur);
    const [part] = ref.parts;
    if (j.verdict === 'CELLULE-AMBIGUE' && ref.parts.length === 1 && part.kind === 'cellule') {
      // Des cases de même texte au même folio : aucune preuve ne les départage, l'adresse stockée est l'une d'elles.
      const jumelles = findCells(c, normText(res.md)).filter((hit) => page !== undefined && hit.folios.includes(page));
      if (jumelles.length > 1 && jumelles.some((hit) => JSON.stringify(cellRefFor(c, hit)) === JSON.stringify(part))) return [];
    }
    if (!ADOPTABLES.includes(j.verdict)) return [`verdict ${j.verdict}${j.reason ? ` (${j.reason})` : ''}`];
    if (j.verification !== undefined) return [`verification : ${j.verification}`];
    const cj = chapitreDe(j.ref.ch);
    const rendu = cj ? resoudreAdresse(cj, j.ref) : null;
    if (!rendu || estErreur(rendu) || !memeTexte(rendu.md, res.md)) return ['l’adresse jugée ne rend pas le texte'];
    const unique = ref.parts.every((p) => {
      const r = resoudreAdresse(c, { ...ref, parts: [p] });
      return !estErreur(r) && placesDuLivre(r.md) === 1;
    });
    return (unique || j.verdict === 'CELLULE') && JSON.stringify({ ch: j.ref.ch, parts: j.ref.parts }) !== JSON.stringify({ ch: ref.ch, parts: ref.parts })
      ? [`adresse jugée ${j.ref.ch} ≠ adresse stockée`] : [];
  }

  it('chaque adresse stockée, et chacun de ses fragments, se re-juge à l’identique dans son livre', () => {
    expect(violationsDesLivres((chapitres, refs, lecteur) => {
      const livre = chapitres.map((x) => x.parse);
      return refs.flatMap(({ ref, page }) => ecartsDe(ref, page, lecteur, livre).map((e) => `${nom(ref)} : ${e}`));
    }, { cites: cas })).toEqual([]);
  });
});

describe('cellules répétées dans un livre', () => {
  const desc = 'Le témoin change de couleur.';
  const table = (folio?: number) => parseChapitre([
    '# Table de test', '', ...(folio == null ? [] : [`<span data-folio="${folio}"></span>`, '']),
    '| Clé | Effet |', '|---|---|', `| Alpha | ${desc} |`,
  ].join('\n'));
  function juger(page?: number, autre: number | null = 80) {
    const chapitres = new Map([['03', table(21)], ['17', table(autre ?? undefined)]]);
    const lecteur: LecteurDeLivres = {
      lire: (_book, ch) => chapitres.get(ch) ?? null,
      chapitres: () => [...chapitres.keys()],
    };
    return judge({ source: { book: LIVRE_FORGE, page }, desc }, lecteur);
  }

  it('le folio cité départage deux tables, dans les deux sens', () => {
    for (const [page, ch] of [[21, '03'], [80, '17']] as const) {
      const j = juger(page);
      expect(j).toMatchObject({ verdict: 'CELLULE', ref: { ch, parts: [{ kind: 'cellule', row: 'Alpha', col: 'Effet' }] } });
      expect(j.verification).toBeUndefined();
    }
  });

  it('sans preuve unique, aucune cellule ne devient adoptable', () => {
    for (const j of [juger(), juger(37), juger(21, 21), juger(21, null)]) {
      expect(j.verdict).toBe('CELLULE-AMBIGUE');
      expect(j.ref).toBeUndefined();
    }
  });
});

describe('3. aligner', () => {
  const adresse = unitesDuTexte('Alpha beta\n\nGamma delta\n\nEpsilon zeta');
  const nomme = (unite: number, cote: string) => expect.objectContaining({ unite, cote });

  it('égalité : rien d’ajouté', () => {
    const al = aligner(unitesDuTexte('alpha BETA\n\ngamma   delta\n\nepsilon zeta'), adresse);
    expect(al).toEqual({ couvertes: { premiere: { unite: 0, coupe: 0 }, derniere: { unite: 2, coupe: 12 } }, ajoute: [] });
  });

  it('partie stricte à gauche, à droite, au milieu : restes nommés', () => {
    expect(aligner(unitesDuTexte('Epsilon zeta'), adresse)?.ajoute).toEqual([nomme(0, 'entiere'), nomme(1, 'entiere')]);
    expect(aligner(unitesDuTexte('Alpha beta'), adresse)?.ajoute).toEqual([nomme(1, 'entiere'), nomme(2, 'entiere')]);
    expect(aligner(unitesDuTexte('Gamma delta'), adresse)?.ajoute).toEqual([nomme(0, 'entiere'), nomme(2, 'entiere')]);
    const coupe = aligner(unitesDuTexte('beta gamma'), adresse)!;
    expect(coupe.couvertes).toEqual({ premiere: { unite: 0, coupe: 6 }, derniere: { unite: 1, coupe: 5 } });
    expect(coupe.ajoute).toEqual([nomme(0, 'gauche'), nomme(1, 'droite'), nomme(2, 'entiere')]);
    expect(aligner(unitesDuTexte('lpha beta'), adresse)?.ajoute, 'coupe à un caractère').toEqual([nomme(0, 'gauche'), nomme(1, 'entiere'), nomme(2, 'entiere')]);
    expect(aligner(unitesDuTexte('Alpha bet'), adresse)?.ajoute, 'coupe à un caractère').toEqual([nomme(0, 'droite'), nomme(1, 'entiere'), nomme(2, 'entiere')]);
    expect(aligner(unitesDuTexte('mma del'), adresse)?.ajoute).toEqual([nomme(0, 'entiere'), nomme(1, 'gauche'), nomme(1, 'droite'), nomme(2, 'entiere')]);
  });

  it('un ajout porte la position et la nature de l’unité, jamais son texte', () => {
    const [ajout] = aligner(unitesDuTexte('Epsilon zeta'), adresse)!.ajoute;
    expect(ajout).toEqual({ unite: 0, pos: { rang: 0 }, kind: 'paragraphe', cote: 'entiere' });
  });

  it('une unité d’adresse de norme vide n’est jamais un ajout', () => {
    const vide: Unite = { md: '**', sep: '\n\n', norm: '', pos: { rang: 9 }, kind: 'bloc' };
    expect(aligner(unitesDuTexte('Alpha beta\n\nGamma delta\n\nEpsilon zeta'), [...adresse, vide])?.ajoute).toEqual([]);
  });

  it('texte absent : null ; texte vide : refusé', () => {
    expect(aligner(unitesDuTexte('Omega'), adresse)).toBeNull();
    expect(() => aligner(unitesDuTexte('**'), adresse)).toThrow(/texte sans unité de contenu/);
  });
});

describe('4. forges : une adresse qui ne rend pas le texte porte sa `verification`', () => {
  const texte = (frag: Fragment) => unitesDuTexte(assemble(unites(CHAPITRE, frag)));
  const ref = (parts: Fragment[]): DescRef => ({ book: 'fixture', ch: '01', parts });

  it('l’adresse juste passe', () => {
    expect(verifier(CHAPITRE, ref([blocs(0, 0)]), texte(blocs(0, 0)))).toBeUndefined();
    expect(verifier(CHAPITRE, ref([cellule('Tête', 'Effet', CLE_ESSAIS)]), texte(cellule('Tête', 'Effet', CLE_ESSAIS)))).toBeUndefined();
  });

  it('cible décalée d’un bloc, mauvaise table, cible élargie d’un bloc', () => {
    expect(verifier(CHAPITRE, ref([blocs(1, 1)]), texte(blocs(0, 0)))).toBe('texte re-résolu != desc');
    expect(verifier(CHAPITRE, ref([cellule('Tête', 'Effet', CLE_RECHUTES)]), texte(cellule('Tête', 'Effet', CLE_ESSAIS)))).toBe('texte re-résolu != desc');
    expect(verifier(CHAPITRE, ref([blocs(0, 1)]), texte(blocs(0, 0)))).toBe('texte re-résolu != desc');
  });
});

describe('Z1. sous-bloc : une partie stricte d’un bloc-table, au corpus forgé', () => {
  it('un bloc-table du livre forgé, privé de sa dernière ligne, est un « sous-bloc »', () => {
    const table = blocForge('Localisation', 2);
    expect(table.startsWith('|')).toBe(true);
    expect(jugeForge(table.split('\n').slice(0, -1).join('\n'))).toEqual(SOUS_BLOC);
  });
});

describe('5-6. verdicts au corpus forgé : deux blocs disjoints d’un chapitre font un MONTAGE', () => {
  it.each([
    ['Peur', 0, 'Terreur', 0],
    ['Peur', 0, 'Armures', 0],
    ['Peur', 1, 'Localisation', 0],
  ] as const)('`%s` %i + `%s` %i : MONTAGE', (t1, b1, t2, b2) => {
    const j = jugeForge(`${blocForge(t1, b1)}\n\n${blocForge(t2, b2)}`);
    expect(j.verdict).toBe('MONTAGE');
    expect(j.ref.parts).toHaveLength(2);
    expect(j.verification).toBeUndefined();
  });

  it('une desc à cheval sur deux paragraphes contigus, qu’aucun chercheur ne propose, a un LIEU de deux blocs', () => {
    const [p1, p2] = [blocForge('Peur', 0), blocForge('Peur', 1)];
    const desc = `${p1.slice(p1.length / 2)}\n\n${p2.slice(0, p2.length / 2)}`;
    expect(jugeForge(desc)).toEqual({ verdict: 'ECHEC', reason: contenueNonProposee(2) });
  });
});

describe('8. plancher de « sous-bloc » : `MIN_FRAGMENT` caractères au moins', () => {
  const BLOC = normText(blocForge('Terreur', 0));
  /** Une partie stricte du bloc, de norme `n` caractères. */
  const partie = (n: number) => [0, 1, 2, 3, 4].map((k) => BLOC.slice(k, k + n)).find((t) => normText(t).length === n) ?? '';

  it('une partie stricte d’un bloc de `MIN_FRAGMENT` caractères : « sous-bloc »', () => {
    expect(normText(partie(MIN_FRAGMENT))).toHaveLength(MIN_FRAGMENT);
    expect(jugeForge(partie(MIN_FRAGMENT))).toEqual(SOUS_BLOC);
  });

  it('un caractère de moins, inclus dans un bloc : pas « sous-bloc », et sans orpheline (B3)', () => {
    expect(normText(partie(MIN_FRAGMENT - 1))).toHaveLength(MIN_FRAGMENT - 1);
    expect(jugeForge(partie(MIN_FRAGMENT - 1)).reason).toBe(PRESENTE_AU_LIVRE);
  });
});

describe('9. unités vides', () => {
  it('une desc sans unité de contenu est vide', () => {
    expect(jugeForge('**')).toEqual({ verdict: 'ECHEC', reason: 'desc-vide' });
  });

  it('la raison cite le paragraphe absent, jamais une unité vide', () => {
    const j = jugeForge('***\n\nCe paragraphe zqxw ne figure dans aucun livre du dépôt.');
    expect(j).toEqual({ verdict: 'ECHEC', reason: 'introuvable: « ce paragraphe zqxw ne figure dans aucun livre du dépôt. »' });
  });
});
