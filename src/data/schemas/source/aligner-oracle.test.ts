// ORACLE de la relation de texte étendue (#1887 lot 6a-2b T3) : `aligner` ignore la syntaxe des deux
// côtés (D4), consomme ENTIÈRE ou saute une unité d'habillage d'adresse (D5), découpe un paragraphe
// par la même fonction des deux côtés (D3), lève sur un texte sans contenu (D6) ; une localisation ne
// commence ni ne finit sur un habillage (B4) ; l'orpheline de `judge` est définie par la relation (B3).
// Table d'oracle corrigée de #1887 : les cas 1 à 10 et B3 sur un chapitre FORGÉ qui reproduit leur forme,
// `judge` compris, lu par son lecteur (#5573 : jamais le `Source/` vivant) ; les forges `Fs` et `Fb`
// (11, 12) sont des INVARIANTS du corpus, joués par la porte du Source.
import { describe, it, expect } from 'vitest';
import { type Alignement, type Unite, aligner, estDeContenu, unitesDuTexte } from './decoupe/unites.ts';
import { type ChapitreParse, type Section, estLigneDeTable } from './decoupe/bloc.ts';
import { estErreur, fragmentBlocs, parseChapitre, unitesDe, unitesDuBloc } from './decoupe/chapitre.ts';
import { estSeparateur, parseTable } from './decoupe/table.ts';
// @ts-expect-error - dérivation ESM JS (pas de types) — même convention que `vitest.config.ts`
import { PRESENTE_AU_LIVRE, contenueNonProposee, judge } from '../../../../scripts/source/derive-decoupes.mjs';
import type { LecteurDeLivres } from '../../../../scripts/source/lieux.mjs';
import { violationsDuCorpus } from '../../../../scripts/source/porteDuSource.mjs';

const NL = '\n';

/** Le chapitre forgé : une section par forme défendue. */
const CHAPITRE: ChapitreParse = parseChapitre([
  '# **Tirages forgés**', '', '| d10 | Couleur |', '|---|---|', '| 1–2 | Rouge |', '| 3–4 | Vert |', '| 5–6 | Bleu |', '| 7–8 | Ocre |', '| 9–10 | Noir |', '',
  '# **Allures forgées**', '', '| Allure | Pas |', '|---|---|', '| Lente | 1 |', '', '| Rapide | 2 |', '| Course | 4 |', '',
  '# **Bétail forgé**', '', 'Un troupeau erre dans la plaine sans berger.', '', '|--|', '',
  '# **Écarts forgés**', '', 'Un.', '', 'Deux.', '', 'Trois.', '', 'Les écarts du compte se lisent dans la table que voici, rangée par rangée.', '',
  '| TABLE DES ÉCARTS | |', '| Écart | Effet |', '|---|---|', '| 1 | Rien |', '| 2 | Peu |', '| 3 | Assez |', '| 4 | Trop |', '| 5 | Tout |', '',
  '# **Peuples forgés**', '', 'Un.', '', 'Deux.', '', '**PEUPLES**', '', '| d100 | Peuple |', '|---|---|', '| 01–50 | Gens |', '| 51–70 | Petits |',
  '| 71–85 | Barbus |', '| 86–95 | Grands |', '| 96–00 | Sylvains |', '',
  '# **La règle forgée**', '', 'Une introduction.', '', '**Une phrase toute en gras**', '', 'Un paragraphe qui suit.', '',
  '# **Fiche forgée**', '', '| Nom | Rang |', '|---|---|', '| Joachim | Or 1 |', '',
  '# **Fiche bannie**', '', 'Un.', '', 'Deux.', '', '| FICHE DU BARREAU | |', '| Nom | Rang |', '|---|---|', '| Joachim | Or 1 |', '',
  '# **Surincantation forgée**', '', '| DS | Effet |', '|---|---|', '| 1 | a |', '| 2 | b |', '| 3 | c |', '| 4 | d |', '| 5 | e |', '| 6 | f |', '| 7 | g |', '| 8 | h |',
].join(NL));

/** Le livre que `judge` lit : un livre extrait (`sigleDe`), servi par `LECTEUR` avec le seul chapitre forgé. */
const LIVRE = 'livre-de-base';
const LECTEUR: LecteurDeLivres = {
  lire: (book, ch) => (book === LIVRE && ch === '99' ? CHAPITRE : null),
  chapitres: (book) => (book === LIVRE ? ['99'] : []),
};
/** `judge` d'une desc du livre forgé. */
const juge = (desc: string) => judge({ source: { book: LIVRE }, desc }, LECTEUR);
/** Verdict de `judge` sur une desc PARTIE STRICTE d'un bloc. */
const SOUS_BLOC = { verdict: 'ECHEC', reason: 'sous-bloc (desc = fragment d\'un bloc)' };

/** Une section du chapitre forgé, par son slug. */
function section(slug: string): { c: ChapitreParse; s: Section } {
  const s = CHAPITRE.sections.find((x) => x.slug === slug && x.occ === 1);
  if (!s) throw new Error(`section ${slug} introuvable`);
  return { c: CHAPITRE, s };
}

/** Unités d'adresse des blocs `b0`-`b1` d'une section. */
function adresse({ c, s }: { c: ChapitreParse; s: Section }, b0: number, b1: number): Unite[] {
  const u = unitesDe(c, fragmentBlocs(c, { sec: s.slug, secOcc: s.occ, b0, b1 }));
  if (estErreur(u)) throw new Error(`${u.error} : ${u.detail}`);
  return u.unites;
}

/** Le rendu (`sep + md`) des blocs `b0`-`b1`. */
const rendu = (lieu: { c: ChapitreParse; s: Section }, b0: number, b1: number): string =>
  adresse(lieu, b0, b1).map((u) => u.sep + u.md).join('');

/** Un ajout nommé : nature, rang, ligne, habillage, côté. */
const nom = (a: Alignement['ajoute'][number]): string =>
  `${a.kind}@${a.pos.rang}${a.pos.ligne == null ? '' : `.${a.pos.ligne}`}${a.habillage ? '(hab)' : ''}:${a.cote}`;

/** Unités d'adresse TOUCHÉES : les unités de contenu moins celles ajoutées entières. */
const touchees = (al: Alignement, a: readonly Unite[]): number =>
  a.filter(estDeContenu).length - al.ajoute.filter((x) => x.cote === 'entiere').length;

/** Aligne `texte` (libre) sur `a` ; lève si rien ne s'aligne. */
function aligne(texte: string, a: readonly Unite[]): Alignement {
  const al = aligner(unitesDuTexte(texte), a);
  if (!al) throw new Error('aucun alignement');
  return al;
}

describe('1, 1b. la séparatrice est de la SYNTAXE, ignorée des deux côtés (D2, D4)', () => {
  it('1 : `|-|-|` contre la séparatrice du livre : égalité, 6 unités touchées ; judge EXACT', () => {
    const lieu = section('tirages-forges');
    const md = rendu(lieu, 0, 0);
    const forge = md.split(NL).map((l) => (estSeparateur(l) ? `|${l.split('|').slice(1, -1).map(() => '-').join('|')}|` : l)).join(NL);
    expect(forge).not.toBe(md);
    const al = aligne(forge, adresse(lieu, 0, 0));
    expect(al.ajoute).toEqual([]);
    expect(touchees(al, adresse(lieu, 0, 0))).toBe(6);
    expect(juge(forge).verdict).toBe('EXACT');
  });

  it('1b : une cellule vide refuse la séparatrice (`|--||`), un tiret par cellule suffit (`|-|-|`)', () => {
    expect(estSeparateur('|--||')).toBe(false);
    expect(estSeparateur('|-|-|')).toBe(true);
  });
});

describe('2. D3 : un paragraphe-table du texte se découpe comme un bloc-table, une ligne = une unité', () => {
  it('une table coupée en deux blocs, joints par UN saut : égalité, 4 unités touchées ; judge EXACT', () => {
    const lieu = section('allures-forgees');
    const mixte = lieu.s.blocks[0].md + NL + lieu.s.blocks[1].md;
    expect(parseTable(mixte)).not.toBeNull();
    const texte = unitesDuTexte(mixte);
    expect(texte).toHaveLength(mixte.split(NL).length);
    expect(texte.every((u) => u.kind === 'ligne')).toBe(true);
    const al = aligne(mixte, adresse(lieu, 0, 1));
    expect(al.ajoute).toEqual([]);
    expect(touchees(al, adresse(lieu, 0, 1))).toBe(4);
    expect(juge(mixte).verdict).toBe('EXACT');
  });
});

describe('3. D6 : un texte sans contenu', () => {
  it('`|--|` : `aligner` lève (`RangeError`) ; judge rend ECHEC « desc-vide » (verdict NOMMÉ)', () => {
    const lieu = section('betail-forge');
    expect(lieu.s.blocks[1].md).toBe('|--|');
    expect(unitesDuBloc(lieu.s, 1).filter(estDeContenu)).toEqual([]);
    expect(() => aligner(unitesDuTexte('|--|'), adresse(lieu, 0, lieu.s.blocks.length - 1))).toThrow(RangeError);
    expect(juge('|--|')).toEqual({ verdict: 'ECHEC', reason: 'desc-vide' });
  });
});

describe('4, 4b. D5 : la bannière absorbée est une unité d’HABILLAGE, sautée quand la desc l’omet', () => {
  const lieu = () => section('ecarts-forges');
  /** La desc qui recopie le paragraphe et la table, sans la bannière que la table absorbe. */
  const desc = (): string => rendu(lieu(), 3, 4).split(NL).filter((l) => !l.includes('TABLE DES ÉCARTS')).join(NL);

  it('la ligne de bannière du bloc-table est habillage, et elle seule', () => {
    const us = unitesDuBloc(lieu().s, 4);
    expect(us.map((u) => Boolean(u.habillage))).toEqual(us.map((_, i) => i === 0));
  });

  it('4 : la desc contre les blocs 3-4 : 7 unités touchées, la bannière sautée ; contre le bloc 4 seul : rien', () => {
    const al = aligne(desc(), adresse(lieu(), 3, 4));
    expect(al.ajoute.map(nom)).toEqual(['ligne@4.0(hab):entiere']);
    expect(touchees(al, adresse(lieu(), 3, 4))).toBe(7);
    expect(aligner(unitesDuTexte(desc()), adresse(lieu(), 4, 4))).toBeNull();
  });

  it('4 : judge ECHEC, la desc a pour lieu une SUITE de 2 blocs que les chercheurs ne proposent pas (B1)', () => {
    expect(juge(desc())).toEqual({ verdict: 'ECHEC', reason: contenueNonProposee(2) });
  });

  it('4b : le bloc 4 privé de sa bannière : la bannière sautée ; judge « sous-bloc »', () => {
    const forge = lieu().s.blocks[4].md.split(NL).slice(1).join(NL);
    const al = aligne(forge, adresse(lieu(), 4, 4));
    expect(al.ajoute.map(nom)).toEqual(['ligne@4.0(hab):entiere']);
    expect(touchees(al, adresse(lieu(), 4, 4))).toBe(6);
    expect(juge(forge)).toEqual(SOUS_BLOC);
  });
});

describe('5-5d. la LÉGENDE posée par `tablesOf` est une unité d’habillage ; un bloc gras qui n’en est pas une reste du contenu', () => {
  const lieu = () => section('peuples-forges');

  it('le bloc 2 (légende de la table du bloc 3) est habillage ; les lignes de la table ne le sont pas', () => {
    expect(unitesDuBloc(lieu().s, 2).map((u) => Boolean(u.habillage))).toEqual([true]);
    expect(unitesDuBloc(lieu().s, 3).some((u) => u.habillage)).toBe(false);
  });

  it('5 : desc = blocs 2-3 contre 2-3 : la légende consommée, rien d’ajouté ; judge EXACT', () => {
    const al = aligne(rendu(lieu(), 2, 3), adresse(lieu(), 2, 3));
    expect(al.ajoute).toEqual([]);
    expect(touchees(al, adresse(lieu(), 2, 3))).toBe(7);
    expect(juge(rendu(lieu(), 2, 3)).verdict).toBe('EXACT');
  });

  it('5b : desc = bloc 3 contre 2-3 : la légende sautée ; judge EXACT adresse le bloc 3 seul', () => {
    const al = aligne(rendu(lieu(), 3, 3), adresse(lieu(), 2, 3));
    expect(al.ajoute.map(nom)).toEqual(['bloc@2(hab):entiere']);
    expect(touchees(al, adresse(lieu(), 2, 3))).toBe(6);
    const j = juge(rendu(lieu(), 3, 3));
    expect(j.verdict).toBe('EXACT');
    expect(j.ref.parts[0]).toMatchObject({ sec: 'peuples-forges', secOcc: 1, b0: 3, b1: 3 });
  });

  it('5c (B4) : la légende SEULE contre 2-3 s’aligne mais ne LOCALISE rien (`couvertes` nul) ; judge EXACT sur le bloc 2', () => {
    const al = aligne(rendu(lieu(), 2, 2), adresse(lieu(), 2, 3));
    expect(touchees(al, adresse(lieu(), 2, 3))).toBe(1);
    expect(al.ajoute.map(nom)).toEqual([0, 2, 3, 4, 5, 6].map((l) => `ligne@3.${l}:entiere`));
    expect(al.couvertes).toBeNull();
    const j = juge(rendu(lieu(), 2, 2));
    expect(j.verdict).toBe('EXACT');
    expect(j.ref.parts[0]).toMatchObject({ b0: 2, b1: 2 });
  });

  it('B4 : la localisation d’une desc qui porte la légende commence sur la table, jamais sur la légende', () => {
    const a = adresse(lieu(), 2, 3);
    const al = aligne(rendu(lieu(), 2, 3), a);
    expect(a[al.couvertes!.premiere.unite].habillage).toBeFalsy();
    expect(al.couvertes!.premiere.coupe).toBe(0);
  });

  it('5d : piège — un bloc tout en gras que ne suit aucune table n’est la légende de rien : contenu', () => {
    const { s } = section('la-regle-forgee');
    expect(s.blocks[1].md).toMatch(/^\*\*[^*]+\*\*$/);
    expect(parseTable(s.blocks[2].md)).toBeNull();
    expect(unitesDuBloc(s, 1).map((u) => Boolean(u.habillage))).toEqual([false]);
  });
});

describe('6, 7, 10. aucune unité de TEXTE n’est ignorable', () => {
  const lieu = () => section('tirages-forges');

  it('6 : F3, un titre inventé par la desc : rien ; judge ECHEC, l’orpheline est le titre', () => {
    const forge = `# Titre invente par la desc${NL}${NL}${rendu(lieu(), 0, 0)}`;
    expect(aligner(unitesDuTexte(forge), adresse(lieu(), 0, 0))).toBeNull();
    expect(juge(forge)).toEqual({ verdict: 'ECHEC', reason: 'introuvable: « titre invente par la desc »' });
  });

  it('7 : F4, une bannière inventée par la desc devant une table qui n’en porte pas : rien ; judge ECHEC', () => {
    expect(unitesDuBloc(lieu().s, 0).some((u) => u.habillage)).toBe(false);
    const forge = `| CETTE LIGNE EST INVENTEE PAR LA DESC |  |${NL}${rendu(lieu(), 0, 0)}`;
    expect(aligner(unitesDuTexte(forge), adresse(lieu(), 0, 0))).toBeNull();
    expect(juge(forge)).toEqual({ verdict: 'ECHEC', reason: 'introuvable: « |cette ligne est inventee par la desc|| »' });
  });

  it('10 : le bloc et une phrase que le livre n’imprime pas : rien', () => {
    expect(aligner(unitesDuTexte(`${rendu(lieu(), 0, 0)}${NL}${NL}Une phrase que le livre n imprime pas.`), adresse(lieu(), 0, 0))).toBeNull();
  });
});

describe('8, 8b. un rendu ré-adressé', () => {
  const A = () => section('fiche-bannie');
  const B = () => section('fiche-forgee');

  it('8 : le rendu d’une table à bannière contre la même table sans bannière : rien', () => {
    expect(aligner(unitesDuTexte(rendu(A(), 2, 2)), adresse(B(), 0, 0))).toBeNull();
  });

  it('8b : le sens inverse s’aligne en sautant la bannière (2 unités touchées)', () => {
    const al = aligne(rendu(B(), 0, 0), adresse(A(), 2, 2));
    expect(al.ajoute.map(nom)).toEqual(['ligne@2.0(hab):entiere']);
    expect(touchees(al, adresse(A(), 2, 2))).toBe(2);
  });
});

describe('9. la table sans sa dernière rangée', () => {
  it('s’aligne dans son bloc, la dernière ligne ajoutée entière (8 unités touchées) ; judge « sous-bloc »', () => {
    const lieu = section('surincantation-forgee');
    const desc = rendu(lieu, 0, 0).split(NL).slice(0, -1).join(NL);
    const al = aligne(desc, adresse(lieu, 0, 0));
    expect(al.ajoute.map(nom)).toEqual(['ligne@0.9:entiere']);
    expect(touchees(al, adresse(lieu, 0, 0))).toBe(8);
    expect(juge(desc)).toEqual(SOUS_BLOC);
  });
});

describe('B3. l’orpheline de `judge` est définie par la relation', () => {
  const lieu = () => section('ecarts-forges');

  it('la première unité de la desc qui ne s’aligne dans AUCUN bloc du livre — une partie stricte de bloc n’en est pas une', () => {
    const partie = rendu(lieu(), 3, 3).slice(0, 60);
    const desc = `${partie}${NL}${NL}Ce paragraphe zqxw ne figure dans aucun livre du dépôt.`;
    expect(juge(desc)).toEqual({ verdict: 'ECHEC', reason: 'introuvable: « ce paragraphe zqxw ne figure dans aucun livre du dépôt. »' });
  });

  it('sans orpheline, la raison est NOMMÉE', () => {
    const desc = `${rendu(lieu(), 3, 3).slice(0, 60)}${NL}${NL}${rendu(section('betail-forge'), 0, 0)}`;
    expect(juge(desc)).toEqual({ verdict: 'ECHEC', reason: PRESENTE_AU_LIVRE });
  });
});

describe('D5. préférence : le témoin est l’alignement qui touche le plus d’unités, puis le plus tôt', () => {
  it('une occurrence plus tardive qui touche deux unités l’emporte sur la première, qui n’en touche qu’une', () => {
    const a = unitesDuTexte('Une beta gamma ici\n\nPuis beta\n\ngamma enfin');
    const al = aligne('beta gamma', a);
    expect(al.couvertes).toEqual({ premiere: { unite: 1, coupe: 5 }, derniere: { unite: 2, coupe: 5 } });
    expect(al.ajoute.map(nom)).toEqual(['paragraphe@0:entiere', 'paragraphe@1:gauche', 'paragraphe@2:droite']);
  });

  it('à étendue égale, la plus tôt', () => {
    expect(aligne('beta', unitesDuTexte('alpha beta\n\nbeta')).couvertes?.premiere).toEqual({ unite: 0, coupe: 6 });
  });
});

/** Chaque bloc-table d'un chapitre, avec sa lecture et son site (`slug#occ bN`). */
const blocsTables = (parse: ChapitreParse) => parse.sections.flatMap((s) => s.blocks.flatMap((b, rang) => {
  const lue = parseTable(b.md);
  return lue ? [{ ou: `${s.slug}#${s.occ} b${rang}`, s, rang, md: b.md, titre: lue.titre }] : [];
}));

/** `Fs` : chaque bloc-table à séparatrice, séparatrices ôtées, s'aligne à l'égalité sur son bloc ; rend les sites ratés. */
const fsRates = ({ parse }: { parse: ChapitreParse }): string[] => blocsTables(parse)
  .filter((t) => t.md.split(NL).some(estSeparateur))
  .filter((t) => aligner(unitesDuTexte(t.md.split(NL).filter((l) => !estSeparateur(l)).join(NL)), unitesDuBloc(t.s, t.rang))?.ajoute.length !== 0)
  .map((t) => t.ou);

/** `Fb` : chaque bloc-table à bannière absorbée, bannière ôtée, s'aligne, la bannière seule ajoutée entière ; rend les sites ratés. */
const fbRates = ({ parse }: { parse: ChapitreParse }): string[] => blocsTables(parse)
  .filter((t) => t.titre != null)
  .filter((t) => {
    const lignes = t.md.split(NL);
    const forge = lignes.filter((_, i) => i !== lignes.findIndex(estLigneDeTable)).join(NL);
    const al = aligner(unitesDuTexte(forge), unitesDuBloc(t.s, t.rang));
    return !al || al.ajoute.length !== 1 || !al.ajoute[0].habillage || al.ajoute[0].cote !== 'entiere';
  })
  .map((t) => t.ou);

describe('11, 12. forges GÉNÉRÉES sur chaque bloc-table du corpus (invariants, porte du Source)', () => {
  it('le chapitre forgé porte des blocs-tables à séparatrice et à bannière, et les deux invariants y tiennent', () => {
    const tables = blocsTables(CHAPITRE);
    expect([tables.some((t) => t.md.split(NL).some(estSeparateur)), tables.some((t) => t.titre != null)]).toEqual([true, true]);
    expect([fsRates({ parse: CHAPITRE }), fbRates({ parse: CHAPITRE })]).toEqual([[], []]);
  });

  it('11 : `Fs` — chaque bloc-table, séparatrices ôtées, s’aligne à l’égalité sur son bloc', () => {
    expect(violationsDuCorpus(fsRates)).toEqual([]);
  });

  it('12 : `Fb` — chaque bannière absorbée ôtée : le bloc s’aligne, la bannière seule ajoutée', () => {
    expect(violationsDuCorpus(fbRates)).toEqual([]);
  });
});
