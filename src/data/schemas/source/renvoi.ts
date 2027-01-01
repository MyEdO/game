// RENVOIS « page N » du texte d'un livre de `Source/`, résolus en ADRESSE (#1393, épique #1388).
// Un lien est DÉRIVÉ, jamais écrit dans le verbatim : ce module lit un texte, y trouve ses renvois, et
// rend pour chacun une `Resolution` qui porte son NIVEAU DE PREUVE et, quand la preuve suffit, une
// `DescRef` — le format d'adresse EXISTANT (`bloc.ts`), section entière `b0=0..b1=blocs-1` (au niveau
// `page`, la cible est la page elle-même, `{ book, page }`), `sum`
// calculé ICI par `empreinteDe`, jamais écrit en donnée.
//
// Module PUR : aucune entrée/sortie. Les chapitres arrivent déjà parsés (`parseChapitre`), le livre
// par son id et sa `langue` (`src/data/books.json`) ; la garde `scripts/raw/check-renvois.mjs` et
// les bancs les lisent sur le disque par `scripts/source/lecteur-fs.mjs`.
//
// NIVEAUX, du plus au moins prouvé :
//  - `table` : la clause nomme « X table », et UNE section du folio N, ou UNE table titrée (`tablesOf`)
//    dont le bloc porte le folio N, a pour titre X ; la cible d'une table est sa légende `**X**` et son
//    bloc, son bloc seul quand le titre est une bannière. Une table et une section d'un même fichier au
//    même titre sont UNE cible : la table ;
//  - `section-adjacente` : le titre de section du folio N le plus proche AVANT le renvoi, dans sa clause ;
//  - `section-englobante` : aucun titre dans la clause, UN seul titre du folio N CONTIENT la clause
//    (« Poisons » dans « Selection of Poisons »), dont la clé compte au moins deux caractères comme
//    celle d'un titre — pour tout renvoi, du texte comme d'un index imprimé ;
//  - `section-phrase` : aucun titre dans la clause ni qui la contienne, UN seul titre du folio N ailleurs
//    dans la phrase ;
//  - `page` : aucun titre ne désigne UNE section — aucun ne se lit, plusieurs se lisent (listés dans
//    `candidats`), ou la clause nomme une table qu'aucun titre ne porte ; la cible est ce que le livre
//    imprime, la PAGE `{ book, page: N }` — jamais une section ;
//  - `externe` : le texte nomme un AUTRE livre du registre (`ouvrageNomme`) ; `page` est `{ book: <livre visé>, page: N }`,
//    folio de l'édition VO que cite le texte, sans `cible` : la VF du livre visé peut décaler ;
//  - `introuvable` : le folio N est hors du livre, un autre ouvrage que le registre ne connaît pas, ou une table que le
//    livre porte à un AUTRE folio (`candidats`).
// Un folio HORS du livre, et « the book », visent le dernier ouvrage que la section a nommé (`renvoisDuLivre`).
// Une clause qui nomme une table ne se résout qu'en `table`, `page` ou `introuvable`. Deux sections d'un même
// fichier au même titre normalisé (un titre et l'intitulé de sa table) sont UNE cible : la première,
// l'englobante. Un titre à parenthèse finale (`Fear (Rating)`) se compare aussi sans elle. Un titre
// trouvé DANS l'étendue d'un autre titre trouvé n'est pas nommé (« Fate » dans « Fate and Fortune »).
// Un texte NOMME une clé par `nommes`, sur des clés `cle` mises au `singulier`, dans ses trois rôles :
// titre dans une clause, clause ou terme dans un titre, terme dans le texte d'une section (#1887, lot 7).
// Design : #1393, lot 1 (2026-09-25) ; #1887, lot 7.
import { adresseDe, estErreur, graphieDuFichier } from './decoupe/chapitre.ts';
import { normText } from './decoupe/unites.ts';
import { tablesOf, type TableDeSection } from './decoupe/tables-de-section.ts';
import { type Bloc, type ChapitreParse } from './decoupe/bloc.ts';
import type { EntreeDeLivre } from './livre-extrait.ts';
import type { SourceRef } from '../grammaire/valeurs/source.ts';
import { type DescRef } from './decoupe/bloc';

/** Formes d'un renvoi dans une LANGUE : mesurées sur le corpus, jamais écrites par livre. */
export interface MotifsDeRenvoi {
  /** Le mot « page », singulier et pluriel. */
  mots: string[];
  /** Ce qui peut précéder le mot dans le renvoi (inclus dans son étendue). */
  introducteurs: string[];
  /** Séparateurs de plage collés aux nombres (`196–197`). */
  tirets: string[];
  /** Liaisons de plage entre espaces (`183 and 356`). */
  liaisons: string[];
  /** Séparateurs d'une LISTE de pages (`301, 303`) : chaque page y est son propre renvoi. */
  separateursDeListe: string[];
  /** Liaison admise après un séparateur de liste (`156, and 162`). */
  liaisonsDeListe: string[];
  /** Le mot « table », singulier et pluriel. */
  tables: string[];
  /** Liaisons de la forme « table de X » (le mot « table » AVANT X). */
  liaisonsDeTable: string[];
  /** Liaisons vers l'ouvrage qui SUIT la page (`page 323 of WFRP`). */
  liaisonsDOuvrage: string[];
  /** Déterminants admis devant le titre d'un ouvrage (`of the core **WFRP Core Rulebook**`). */
  determinants: string[];
  /** Nature d'un ouvrage, admise après son titre (`**Winds of Magic** sourcebook, page 186`). */
  natures: string[];
  /** Ce qui introduit l'ouvrage que le lecteur possède, et que vise la page de la même phrase. */
  possessions: string[];
  /** Un autre ouvrage désigné sans son titre (`on page 77 of the book`). */
  ouvragesAnonymes: string[];
  /** Marque du pluriel retirée en fin de mot (mot de 4 lettres ou plus) pour comparer les titres. */
  pluriel: string;
}

/**
 * Motifs par LANGUE (`books.json#langue`). VO : comptage du CRB, mesure du 2026-09-25 sur 451 renvois —
 * introducteurs `(see` 143, `(` 129, `see` 85, `on` 26, `found on` 7, `listed on`, `described on`,
 * `explained on`, `presented on` 1 chacun ; plages `–` 8, `-` 1, `and` 3, `to` 1 ; listes `, ` 1
 * (`081 - Consumer Guide.md:13`), `, and ` 1 (`016 - 5. Talents, Trappings, and Final Game Details.md:45`) ;
 * ouvrages nommés, mesure du 2026-12-23 sur les 1 355 renvois des livres VO extraits ;
 * « table of X » : 2 occurrences au CRB le 2026-09-26, dont 1 renvoi (`047 - Character Events.md:53`).
 */
export const MOTIFS_DE_RENVOI: Readonly<Partial<Record<string, MotifsDeRenvoi>>> = {
  VO: {
    mots: ['page', 'pages'],
    introducteurs: ['see', 'on', 'found on', 'listed on', 'described on', 'explained on', 'presented on'],
    tirets: ['–', '-'],
    liaisons: ['and', 'to'],
    separateursDeListe: [','],
    liaisonsDeListe: ['and'],
    tables: ['table', 'tables'],
    liaisonsDeTable: ['of'],
    liaisonsDOuvrage: ['of', 'in'],
    determinants: ['the', 'the core'],
    natures: ['rulebook', 'core rulebook', 'sourcebook'],
    possessions: ['if you have', 'if you have a copy of', 'with access to'],
    ouvragesAnonymes: ['the book'],
    pluriel: 's',
  },
};

/** Motifs d'une langue ; une langue sans motifs est une ERREUR, jamais un livre muet. */
function motifsDe(langue: string): MotifsDeRenvoi {
  const m = MOTIFS_DE_RENVOI[langue];
  if (!m) throw new Error(`renvoi : aucun motif de renvoi pour la langue « ${langue} »`);
  return m;
}

/** Un renvoi trouvé dans un texte : sa page, sa fin de plage, sa CLAUSE porteuse et sa PHRASE. */
export interface Renvoi {
  folio: number;
  fin: number | null;
  /** Position du renvoi dans le texte lu. */
  debut: number;
  /** Texte avant le renvoi, borné (début de phrase ou de ligne, `;`, parenthèse close, renvoi précédent). */
  clause: string;
  /** Phrase entière qui porte le renvoi. */
  phrase: string;
  /** L'ouvrage que le texte nomme pour cette page : l'id de son livre, `null` hors du registre, `OUVRAGE_ANONYME`
   *  sans son titre ; absent, aucun. */
  ouvrage?: string | null;
}

/** L'ouvrage désigné sans son titre (« on page 77 of the book »). */
export const OUVRAGE_ANONYME = '';

/** Un titre ou un sigle sous lequel un livre VO cite le livre `book`. */
export interface TitreCite { titre: string; book: string }

/** Les titres que lit le livre `book` : ceux du registre (`books.json#titresCites`), et le sien. Un livre de cœur
 *  se nomme lui-même par les titres d'un livre de cœur (« Warhammer Fantasy Roleplay » dans le CRB est le CRB). */
export function titresCitesPar(
  book: string,
  registre: readonly (Pick<EntreeDeLivre, 'coeur' | 'titresCites'> & { id: string; label: string })[],
): TitreCite[] {
  const porteur = registre.find((b) => b.id === book);
  return [
    ...registre.flatMap((b) => (b.titresCites ?? []).map((titre) => ({ titre, book: porteur?.coeur && b.coeur ? book : b.id }))),
    ...(porteur ? [{ titre: porteur.label, book }] : []),
  ];
}

const echapper = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const alternative = (xs: string[]): string =>
  [...xs].sort((a, b) => b.length - a.length).map((x) => echapper(x).replace(/ /g, '\\s+')).join('|');

const motifRenvoi = (m: MotifsDeRenvoi): RegExp =>
  new RegExp(
    `\\(?(?:(?:${alternative(m.introducteurs)})\\s+)?\\b(?:${alternative(m.mots)})\\s+(\\d+)` +
      `(?:\\s*(?:${alternative(m.tirets)})\\s*(\\d+)|\\s+(?:${alternative(m.liaisons)})\\s+(\\d+))?` +
      `((?:${elementDeListe(m)})*)\\)?`,
    'giu',
  );

/** Un élément de liste de pages après le premier : séparateur, liaison facultative, nombre. */
const elementDeListe = (m: MotifsDeRenvoi): string =>
  `\\s*(?:${alternative(m.separateursDeListe)})\\s*(?:(?:${alternative(m.liaisonsDeListe)})\\s+)?\\d+`;

/**
 * L'ouvrage que `texte` nomme pour le renvoi `[at, bout)`, dans cet ordre : le titre collé DEVANT la page (`**Sea of
 * Claws**, page 107`), le titre qui la SUIT (`page 323 of WFRP`), l'ouvrage que le lecteur POSSÈDE dans la phrase (`If
 * you have a copy of **Lustria**, see the box on page 201`). Devant la page, un titre qui n'est pas un sigle ouvre son
 * emphase ou sa parenthèse : « the Sea of Claws (page 12) » est la mer. Un ouvrage en emphase après la page que
 * `titres` ignore est `null`, un ouvrage sans titre est `OUVRAGE_ANONYME`. `depuis` borne la phrase lue pour la possession.
 */
function ouvrageNomme(texte: string, at: number, bout: number, depuis: number, m: MotifsDeRenvoi, titres: TitreCite[]): string | null | undefined {
  const desTitres = (ts: TitreCite[]): string => (ts.length ? alternative(ts.map((t) => t.titre)).replace(/['’]/g, "['’]") : '(?!)');
  const tous = `(${desTitres(titres)})(?![\\p{L}\\p{N}])`;
  const sigles = desTitres(titres.filter((t) => t.titre === t.titre.toUpperCase()));
  const introduit = `(?:(?:${alternative(m.introducteurs)})\\s+)?`;
  const suite = `(?:[*_:]*\\s+(?:${alternative(m.natures)}))?[ *_,(]*`;
  const determine = `(?:(?:${alternative(m.determinants)})\\s+)?`;
  const liaison = `(?:${alternative(m.liaisonsDOuvrage)})\\s+`;
  const livreDe = (titre: string): string | undefined => titres.find((t) => cle(t.titre) === cle(titre))?.book;

  const devant = new RegExp(`(?:(?<![\\p{L}\\p{N}])(${sigles})|(?:[*_]|\\(${introduit})${tous})${suite}$`, 'iu').exec(texte.slice(0, at));
  if (devant) return livreDe(devant[1] ?? devant[2]);

  const apres = texte.slice(bout);
  if (texte[bout - 1] !== ')') {
    const page = `(?!${suite}${introduit}(?:${alternative(m.mots)})\\s)`;
    const nomme = new RegExp(`^(?:\\s+${liaison}${determine}[*_]*|,\\s*[*_]+)${tous}${page}`, 'iu').exec(apres);
    if (nomme) return livreDe(nomme[1]);
    if (new RegExp(`^\\s+${liaison}${determine}[*_]+[\\p{L}\\p{N}]`, 'iu').test(apres)) return null;
    if (new RegExp(`^\\s+${liaison}(?:${alternative(m.ouvragesAnonymes)})(?![\\p{L}\\p{N}])`, 'iu').test(apres)) return OUVRAGE_ANONYME;
  }

  const possede = new RegExp(`(?:${alternative(m.possessions)})\\s+['‘"*_]*${tous}[^.;|()]*$`, 'iu').exec(texte.slice(depuis, at));
  return possede ? livreDe(possede[1]) : undefined;
}

/** Début de la phrase qui contient la position `at` (ligne ou `. `). */
export function debutDePhrase(texte: string, at: number): number {
  return Math.max(texte.lastIndexOf('\n', at - 1) + 1, texte.lastIndexOf('. ', at - 1) + 1);
}

/** Fin de la phrase ouverte avant `depuis`. */
export function finDePhrase(texte: string, depuis: number): number {
  const bornes = [texte.indexOf('. ', depuis), texte.indexOf('\n', depuis)].filter((i) => i >= 0);
  return bornes.length ? Math.min(...bornes) : texte.length;
}

/** Renvois « page N » d'un texte, dans l'ordre ; `titres`, les ouvrages qu'il peut nommer (`titresCitesPar`). */
export function renvoisDe(texte: string, langue: string, titres: TitreCite[] = []): Renvoi[] {
  const out: Renvoi[] = [];
  const motifs = motifsDe(langue);
  let finPrecedent = 0;
  for (const m of texte.matchAll(motifRenvoi(motifs))) {
    const at = m.index;
    const bout = at + m[0].length;
    const phrase = debutDePhrase(texte, at);
    const bornes = [phrase, texte.lastIndexOf(';', at - 1) + 1, texte.lastIndexOf('|', at - 1) + 1, finPrecedent];
    const ouvrante = texte.lastIndexOf('(', at - 1);
    const fermante = ouvrante >= 0 ? texte.indexOf(')', ouvrante) : -1;
    if (fermante >= 0 && fermante < at) bornes.push(fermante + 1);
    const fin = m[2] ?? m[3];
    const ouvrage = ouvrageNomme(texte, at, bout, Math.max(phrase, finPrecedent), motifs, titres);
    const commun = {
      clause: texte.slice(Math.max(...bornes), at),
      phrase: texte.slice(phrase, finDePhrase(texte, bout)),
      ...(ouvrage === undefined ? {} : { ouvrage }),
    };
    out.push({ folio: Number(m[1]), fin: fin == null ? null : Number(fin), debut: at, ...commun });
    const liste = m[4] ?? '';
    const origine = bout - (m[0].endsWith(')') ? 1 : 0) - liste.length;
    for (const n of liste.matchAll(/\d+/g)) out.push({ folio: Number(n[0]), fin: null, debut: origine + n.index, ...commun });
    finPrecedent = bout;
  }
  return out;
}

/** Un chapitre du livre : son nom de fichier et son parse. */
export interface ChapitreDuLivre { fichier: string; parse: ChapitreParse }

/** Une section qui porte du texte à un folio. */
export interface SectionAuFolio {
  fichier: string;
  slug: string;
  occ: number;
  titre: string;
  /** Rang de la section dans son fichier. */
  rang: number;
}

/** Livre prêt à résoudre : ses chapitres, et les sections qui portent du texte à chaque folio. */
export interface LivreIndexe {
  book: string;
  langue: string;
  chapitres: Map<string, ChapitreParse>;
  parFolio: Map<number, SectionAuFolio[]>;
  /** Le dernier folio imprimé. */
  dernier: number;
  /** Les ouvrages que son texte peut nommer (`titresCitesPar`). */
  titres: TitreCite[];
}

/** Les folios où un bloc porte du texte : celui où il ouvre, et ceux de ses marqueurs. */
const foliosDuBloc = (b: Bloc): number[] => [...(b.folio == null ? [] : [b.folio]), ...b.folios];

/** Indexe un livre : un folio porte une section dès qu'un de ses blocs y ouvre ou y a un marqueur. */
export function indexerLivre(book: string, langue: string, chapitres: ChapitreDuLivre[], titres: TitreCite[] = []): LivreIndexe {
  const parFolio = new Map<number, SectionAuFolio[]>();
  for (const { fichier, parse } of chapitres) {
    parse.sections.forEach((s, rang) => {
      const folios = new Set<number>();
      for (const b of s.blocks) for (const f of foliosDuBloc(b)) folios.add(f);
      for (const f of folios) {
        if (!parFolio.has(f)) parFolio.set(f, []);
        parFolio.get(f)!.push({ fichier, slug: s.slug, occ: s.occ, titre: s.title, rang });
      }
    });
  }
  return { book, langue, chapitres: new Map(chapitres.map((c) => [c.fichier, c.parse])), parFolio, dernier: Math.max(0, ...parFolio.keys()), titres };
}

export type Niveau =
  | 'table' | 'section-adjacente' | 'section-englobante' | 'section-phrase' | 'page' | 'externe' | 'introuvable';

/** Résolution d'un renvoi. `page` est ce que le livre dit, à tout niveau (fin de plage : `fin`) ; au
 *  niveau `page`, c'est LA cible ; au niveau `externe`, son `book` est le livre visé. `cible` n'existe qu'aux niveaux `section-*` et `table` ; `candidats`
 *  nomme les sections en lice (`fichier § titre`) ; `table` est le X d'une clause qui nomme « X table ». */
export interface Resolution {
  niveau: Niveau;
  page: SourceRef;
  cible: DescRef | null;
  candidats: string[];
  fin: number | null;
  table: string | null;
}

/** Clé de comparaison d'un texte : normalisé, ponctuation aplatie en espaces. */
export const cle = (s: string): string => normText(s).replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

/** Clé au singulier : la marque du pluriel retirée des mots de 4 lettres ou plus. */
export const singulier = (k: string, pluriel: string): string =>
  k.split(' ').map((w) => (w.length >= 4 && w.endsWith(pluriel) ? w.slice(0, -pluriel.length) : w)).join(' ');

/** Une même cible par fichier et titre normalisé : la PREMIÈRE section, l'englobante. */
function unParTitre(sections: SectionAuFolio[]): SectionAuFolio[] {
  const vues = new Map<string, SectionAuFolio>();
  for (const s of [...sections].sort((a, b) => a.rang - b.rang)) {
    const k = `${s.fichier}\u0000${cle(s.titre)}`;
    if (!vues.has(k)) vues.set(k, s);
  }
  return sections.filter((s) => [...vues.values()].includes(s));
}

/** Une cible du niveau `table` : une section, ou une table titrée d'une section. */
interface Cible { s: SectionAuFolio; t?: TableDeSection }

const nommer = ({ s, t }: Cible): string => `${s.fichier} § ${t?.table.titre ?? s.titre}`;


/** Titre sans sa parenthèse finale (`Fear (Rating)` → `Fear`), ou `null` s'il n'en porte pas. */
const sansParametre = (titre: string): string | null => {
  const nu = titre.replace(/\s*\([^()]*\)\s*$/, '');
  return nu !== titre && nu.trim() ? nu : null;
};

/** Clés de comparaison d'un titre : le titre entier, et sans sa parenthèse finale. */
const clesDuTitre = (titre: string): string[] => {
  const nu = sansParametre(titre);
  return nu == null ? [cle(titre)] : [cle(titre), cle(nu)];
};

/** Étendue `[debut, fin)` d'un titre trouvé dans un texte. */
interface Etendue { debut: number; fin: number }

/** Clés NOMMÉES dans un texte bordé d'espaces : chaque occurrence ` k ` des clés de chaque porteur,
 *  hors celles qui tombent DANS l'étendue plus longue d'une clé d'un autre porteur (« Fate » dans
 *  « Fate and Fortune », `007 - Character Sheet Explained.md:14`). */
export function nommes<T>(texte: string, cles: [T, string[]][]): Map<T, Etendue[]> {
  const trouves: { s: T; e: Etendue }[] = [];
  for (const [s, ks] of cles) {
    for (const k of ks) {
      for (let j = texte.indexOf(` ${k} `); j >= 0; j = texte.indexOf(` ${k} `, j + 1)) {
        trouves.push({ s, e: { debut: j + 1, fin: j + 1 + k.length } });
      }
    }
  }
  const out = new Map<T, Etendue[]>();
  for (const o of trouves) {
    const dedans = trouves.some((q) => q.s !== o.s && q.e.debut <= o.e.debut && o.e.fin <= q.e.fin
      && q.e.fin - q.e.debut > o.e.fin - o.e.debut);
    if (!dedans) out.set(o.s, [...(out.get(o.s) ?? []), o.e]);
  }
  return out;
}

/** La section parsée d'une section au folio, son chapitre et la graphie de son fichier. */
function lue(livre: LivreIndexe, s: SectionAuFolio) {
  const chapitre = livre.chapitres.get(s.fichier);
  const section = chapitre?.sections.find((x) => x.slug === s.slug && x.occ === s.occ);
  const ch = graphieDuFichier(s.fichier);
  if (!chapitre || !section || ch == null) throw new Error(`renvoi : section inconnue ${s.fichier} §${s.slug}#${s.occ}`);
  return { chapitre, section, ch };
}

/** Adresse d'une cible (`adresseDe`). Une section au folio porte au moins un bloc (`indexerLivre`) :
 *  une adresse qui ne résout pas lève. */
function adresseDeLaCible(livre: LivreIndexe, { s, t }: Cible): DescRef {
  const { chapitre, section, ch } = lue(livre, s);
  const ref = adresseDe({ book: livre.book, ch }, chapitre, { section, table: t });
  if (estErreur(ref)) throw new Error(`renvoi : ${ref.error} — ${ref.detail}`);
  return ref;
}

/** Le livre imprime-t-il ce folio ? Une page sans texte (une carte) est une page du livre. */
const dansLeLivre = (livre: LivreIndexe, folio: number): boolean => folio >= 1 && folio <= livre.dernier;

/** Résout un renvoi dans un livre indexé. */
export function resoudreRenvoi(livre: LivreIndexe, renvoi: Renvoi): Resolution {
  const motifs = motifsDe(livre.langue);
  const base = { page: { book: livre.book, page: renvoi.folio }, fin: renvoi.fin, table: null as string | null };
  const { ouvrage } = renvoi;
  if (ouvrage != null && ouvrage !== OUVRAGE_ANONYME && ouvrage !== livre.book) {
    return { ...base, page: { book: ouvrage, page: renvoi.folio }, niveau: 'externe', cible: null, candidats: [] };
  }
  const toutes = livre.parFolio.get(renvoi.folio) ?? [];
  if (ouvrage === null || ouvrage === OUVRAGE_ANONYME || !dansLeLivre(livre, renvoi.folio)) {
    return { ...base, niveau: 'introuvable', cible: null, candidats: [] };
  }
  const secs = unParTitre(toutes);
  const sg = (k: string): string => singulier(k, motifs.pluriel);
  const rendre = (niveau: Niveau, sections: SectionAuFolio[], table: string | null = null): Resolution =>
    rendreCibles(niveau, sections.map((s) => ({ s })), table);
  const rendreCibles = (niveau: Niveau, elues: Cible[], table: string | null): Resolution =>
    elues.length === 1
      ? { ...base, table, niveau, cible: adresseDeLaCible(livre, elues[0]), candidats: [nommer(elues[0])] }
      : { ...base, table, niveau: 'page', cible: null, candidats: elues.map(nommer) };

  const clause = ` ${cle(renvoi.clause)} `;
  const motTable = `(?:${alternative(motifs.tables)})`;
  const nommee =
    new RegExp(` ([\\p{L}\\p{N} ]{2,60}?) ${motTable} $`, 'u').exec(clause) ??
    new RegExp(` ${motTable} (?:${alternative(motifs.liaisonsDeTable)}) ([\\p{L}\\p{N} ]{2,60}?) $`, 'u').exec(clause) ??
    new RegExp(` ([\\p{L}\\p{N} ]{2,60}?) ${motTable} (?:[\\p{L}\\p{N}]+ ){0,3}$`, 'u').exec(clause);
  if (nommee) {
    const x = ` ${sg(nommee[1].trim())} `;
    const finTable = new RegExp(` ${motTable}$`, 'u');
    const cleDe = ({ s, t }: Cible): string => sg(cle(t?.table.titre ?? s.titre).replace(finTable, ''));
    const porteesA = (folio: number): Cible[] => {
      const auFolio = livre.parFolio.get(folio) ?? [];
      const tables = auFolio.flatMap((s) =>
        tablesOf(lue(livre, s).section)
          .filter((t) => t.cle != null && foliosDuBloc(t.block).includes(folio))
          .map((t): Cible => ({ s, t })));
      const cibles: Cible[] = [...unParTitre(auFolio).map((s) => ({ s })), ...tables];
      const trouves = nommes(x, cibles.map((c): [Cible, string[]] => [c, [cleDe(c)].filter((k) => k.length > 3)]));
      return cibles.filter((c) => trouves.get(c)?.some((e) => e.fin === x.length - 1));
    };
    const touchees = porteesA(renvoi.folio);
    if (!touchees.length) {
      const ailleurs = [...livre.parFolio.keys()].flatMap((folio) => (folio === renvoi.folio ? [] : porteesA(folio)));
      if (ailleurs.length) return { ...base, table: nommee[1].trim(), niveau: 'introuvable', cible: null, candidats: [...new Set(ailleurs.map(nommer))] };
    }
    const elues = touchees.filter((c) => c.t || !touchees.some((u) => u.t && u.s.fichier === c.s.fichier && cleDe(u) === cleDe(c)));
    return rendreCibles('table', elues, nommee[1].trim());
  }

  const cles = secs.map((s): [SectionAuFolio, string[]] => [s, clesDuTitre(s.titre).map(sg).filter((k) => k.length > 1)]);
  const places = [...nommes(` ${sg(clause.trim())} `, cles)].map(([s, es]) => {
    const [e] = [...es].sort((a, b) => b.fin - a.fin || a.debut - b.debut);
    return { s, fin: e.fin, long: e.fin - e.debut };
  });
  if (places.length) {
    const plusProche = Math.max(...places.map((p) => p.fin));
    const aDistance = places.filter((p) => p.fin === plusProche);
    const long = Math.max(...aDistance.map((p) => p.long));
    return rendre('section-adjacente', aDistance.filter((p) => p.long === long).map((p) => p.s));
  }

  const k = sg(clause.trim());
  const englobantes = k.length > 1
    ? cles.filter(([, ks]) => ks.some((t) => nommes(` ${t} `, [[k, [k]]]).size)).map(([s]) => s)
    : [];
  if (englobantes.length) return rendre('section-englobante', englobantes);

  const dansPhrase = [...nommes(` ${sg(cle(renvoi.phrase))} `, cles).keys()];
  if (dansPhrase.length) return rendre('section-phrase', dansPhrase);
  return { ...base, niveau: 'page', cible: null, candidats: [] };
}

/** Un renvoi du livre à son site : fichier, section porteuse, rang parmi les renvois de la section
 *  vers le même folio, et sa résolution. */
export interface RenvoiDuLivre {
  fichier: string;
  slug: string;
  occ: number;
  rang: number;
  renvoi: Renvoi;
  resolution: Resolution;
}

/** Tous les renvois d'un livre indexé — titre de section puis blocs (`119 - Appendix IV.md:7`,
 *  `# **Ablaze (page 185)**`) —, résolus. Un renvoi à un folio hors du livre, ou à un ouvrage sans titre, vise le
 *  dernier autre ouvrage que la section a nommé : « **WFRP**, page 257 … *Flock of Doom* (page 245) ». */
export function renvoisDuLivre(livre: LivreIndexe): RenvoiDuLivre[] {
  const out: RenvoiDuLivre[] = [];
  for (const [fichier, parse] of livre.chapitres) {
    for (const s of parse.sections) {
      const rangs = new Map<number, number>();
      let cite: string | null = null;
      for (const texte of [s.title, ...s.blocks.map((b) => b.md)]) {
        for (const lu of renvoisDe(texte, livre.langue, livre.titres)) {
          const sansLivre = lu.ouvrage === OUVRAGE_ANONYME || (lu.ouvrage === undefined && !dansLeLivre(livre, lu.folio));
          const renvoi: Renvoi = sansLivre && cite ? { ...lu, ouvrage: cite } : lu;
          if (renvoi.ouvrage && renvoi.ouvrage !== livre.book) cite = renvoi.ouvrage;
          const rang = (rangs.get(renvoi.folio) ?? 0) + 1;
          rangs.set(renvoi.folio, rang);
          out.push({ fichier, slug: s.slug, occ: s.occ, rang, renvoi, resolution: resoudreRenvoi(livre, renvoi) });
        }
      }
    }
  }
  return out;
}
