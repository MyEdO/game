// Tests de la bibliothèque de DÉCOUPE (`decoupe.ts`) : recollage des paragraphes coupés par un
// saut de folio, folio COURANT, occurrences de titres dupliqués, adresse de CELLULE de table,
// contrôle d'empreinte, montage d'adresse et chargement SOUS NODE NU. Chaque cas de forme se joue sur
// un chapitre FORGÉ (`FORGES`, #5573), nommé par la forme qu'il porte ; seuls les invariants de corpus
// passent par la porte du `Source/` (`violationsDuCorpus`).
import { describe, it, expect } from 'vitest';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { cheminDuDepot } from '../../../../scripts/source/adresses.mjs';
import { violationsDuCorpus } from '../../../../scripts/source/porteDuSource.mjs';
import {
  type ChapitreParse, type Fragment, type FragmentBlocs, type FragmentCellule, type Resolu,
  type Section, type TableParse,
  adresseDe, aligner, cellRefFor, couvertureDe, estErreur, estGraphieDeChapitre, estLigneDeTable, estSeparateur, filDuChapitre,
  findAllRuns, fragmentBlocs, fragmentCellule, intervalleDe, joinNorm, positionDuBloc, scelle, unitesDeLAdresse, unitesDuTexte,
  estNomDExtraction, estNumeroDeChapitre, fichierDuChapitre, findCells, graphieDeChapitre,
  graphieDuFichier, largeurDeChapitre, normText, numeroDuFichier, parseChapitre, parseTable,
  prefixesDeChapitres, resoudreAdresse, resoudreFragment, stripSpans, sumOf, tablesOf, titreDuFichier,
} from './decoupe.ts';
import { foliosRoulants } from './ancre-vide.ts';

const LDB = 'livre-de-base';

/** Ancre de page folioée de l'extraction : `id` de page 0-based, `data-folio` imprimé. */
const A = (n: number) => `<span id="page-${n - 1}-0" data-folio="${n}"></span>`;

/** Les chapitres FORGÉS, un par forme défendue, chacun en lignes LF. */
const FORGES = {
  /** Folio qui coupe une phrase mi-mot, folio roulant d'une section à l'autre, montage ; segment ouvert par une
   *  ligne réduite à une ancre. */
  psy: [
    '# **Psychologie forgée**',
    '',
    `${A(190)}Une ouverture de chapitre assez longue pour porter le premier folio du banc forgé.`,
    '',
    '# **Méfiance (Cible)**',
    '',
    'Votre personnage nourrit une défiance tenace envers la *Cible*, un groupe entier, que ce soit les',
    '',
    '',
    `${A(191)}« bateliers », les « colporteurs » ou les « devins ». Il la proclame à chaque rencontre avec eux.`,
    '',
    'Lorsque la défiance le tient, votre personnage refuse toute aide offerte par un membre de la *Cible*.',
    '',
    '# **Effroi (Indice)**',
    '',
    'Un premier passage de l’Effroi, assez long pour être adressable seul dans ce chapitre forgé.',
    '',
    'Un second passage de l’Effroi, distinct du premier, qui le suit immédiatement dans sa section.',
    '',
    '# **Panique (Indice)**',
    '',
    'Un passage de la Panique, assez long lui aussi, posé sur le folio roulant du chapitre forgé.',
    '',
    '# **Entre deux voyages**',
    '',
    'Un long passage de cette section, qui précède une signature trop courte pour discriminer.',
    '',
    '– Ulla Brenner, Voyageuse',
    '',
    '## Folio seul',
    '',
    'Un paragraphe clos par sa ponctuation, juste avant le saut de page du chapitre forgé.',
    '',
    A(192),
    'paisible. Le segment ouvert par une ancre seule commence à la ligne de son texte.',
    '',
  ],
  /** Trois règles de non-recollage au saut de folio, une par section ; un titre dupliqué que `secOcc` seul
   *  distingue. */
  choix: [
    '# **Choix forgés**',
    '',
    '## Serment',
    '',
    '*Le passeur jure de veiller sur sa sœur cadette, quoi qu’il lui en coûte.*',
    '',
    `${A(30)}**Exemple :** *Une batelière choisit de protéger son frère avant toute autre chose.*`,
    '',
    '## Lames et esquives',
    '',
    '*Une recrue tire ses premiers points de Compétence de sa vivacité, donc de l’Agilité.*',
    '',
    `${A(31)}Les savoir-faire rares exigent un maître, et ne se tentent pas sans formation préalable.`,
    '',
    '## Doyen des tanneurs',
    '',
    '**Biens :** tablier de cuir, couteau à écharner, bourse garnie',
    '',
    `${A(32)}*Respecté et prospère, le doyen veille sur les cuves de toute la rue des tanneurs.*`,
    '',
    '### Sur les elfes',
    '',
    '« *Ils parlent peu et regardent loin, comme si la ville entière les ennuyait déjà.* »',
    '',
    '### Sur les elfes',
    '',
    '*« Mon oncle en a croisé un sur la route, et il n’a plus jamais parlé de la forêt. »*',
    '',
  ],
  /** Ligne à intitulé avant un saut de folio, une forme par section : intitulé en tête (deux-points dans le gras,
   *  puis après), au milieu de la dernière ligne, sur une ligne antérieure ; suite en minuscule ; prose
   *  sans intitulé, nue puis avec un gras sans deux-points. */
  intitules: [
    '# **Intitulés forgés**',
    '',
    '## En tete',
    '',
    '**Biens :** barque à fond plat, perche ferrée',
    '',
    `${A(41)}Les passeurs du marais ne quittent leur rive que pour enterrer un des leurs.`,
    '',
    '## Deux-points apres',
    '',
    '**Biens**: lanterne sourde, cape huilée',
    '',
    `${A(42)}Les veilleurs du quai se relaient jusqu’à ce que la brume se lève.`,
    '',
    '## Au milieu',
    '',
    'et phares côtiers) **Biens :** deux apprentis, cartes annotées',
    '',
    `${A(43)}Les gardiens de phare vivent seuls la moitié de l’année.`,
    '',
    '## Ligne anterieure',
    '',
    '**Biens :** filet, hameçons.',
    'Le pêcheur du lac connaît chaque courant et chaque',
    '',
    `${A(44)}Rocher de la rive nord, qu’il nomme comme un parent.`,
    '',
    '## Suite en minuscule',
    '',
    '**Biens :** luth, vielle et tambour. Les plus grands',
    '',
    `${A(45)}instruments coûtent le salaire d’une saison entière.`,
    '',
    '## Prose nue',
    '',
    'Le bac traverse deux fois par jour, sauf quand le vieux',
    '',
    `${A(46)}Matthias a trop bu la veille et dort au fond de la barque.`,
    '',
    '## Gras sans deux-points',
    '',
    'Le guet exige un test de **Calme Facile** avant de rencontrer le capitaine',
    '',
    `${A(47)}Ulrich, qui ne reçoit que le matin.`,
    '',
  ],
  /** Cellule clé de ligne × en-tête ; ancre qui ouvre la section, table sans span interne. */
  corruption: [
    '# TABLEAU D’ALTÉRATIONS PHYSIQUES',
    '',
    `${A(184)}Une chair corrompue se reconnaît à ses marques, que le tableau suivant énumère sur un jet de dés.`,
    '',
    '| D100 | Description | Effet | | |',
    '|------|------|------|--|--|',
    '| 01–05 | Sabots fendus | +1 Agilité | | |',
    '| 06–10 | Peau d’écailles | +1 Endurance | | |',
    '',
    '# TABLEAU D’ALTÉRATIONS MENTALES',
    '',
    A(185),
    '',
    'Un esprit corrompu se trahit moins vite qu’un corps, mais ses marques durent bien plus longtemps.',
    '',
    '| D100 | Description | Effet |',
    '|---|---|---|',
    '| 01–05 | Rêves fiévreux | -5 Force Mentale |',
    '',
  ],
  /** Un même bloc est le bloc 1 de deux sections. */
  talents: [
    '## Bousculade',
    '',
    'Vous savez déséquilibrer un adversaire d’un coup d’épaule bien placé, au plus fort de la mêlée.',
    '',
    '**Tests :** Esquive quand une lame vous vise de face',
    '',
    '## Contre',
    '',
    '**Tests :** Esquive quand une lame vous vise de face',
    '',
    'Vous savez renvoyer le coup reçu dans le même souffle, avant que l’adversaire ne se reprenne.',
    '',
  ],
  /** Quatre formes refusées par la garde de bannière : folio capté en rangée, séparateur d'index d'une lettre,
   *  en-tête réel d'une table à une colonne, bandeau devant une table sans en-têtes (la forme absorbée est `allures`). */
  bannieres: [
    '# Folio capté',
    '',
    '| | 217 | |',
    '|--|--|--|',
    '| Loup | 4 | 30 |',
    '',
    '# Index des montures',
    '',
    '| A | |',
    '|--|--|',
    '| Allures de la monture | 12 |',
    '',
    '# Table à une colonne',
    '',
    '| Effet | |',
    '|--|--|',
    '| Le cavalier lance sa monture au galop | |',
    '',
    '# Maladresses',
    '',
    '| | TABLEAU DES MALADRESSES MINEURES | |',
    '|--|--|--|',
    '| 01-05 | Une étincelle jaillit des doigts | Aucun effet durable |',
    '| 06-10 | Une odeur de soufre flotte | Aucun effet durable |',
    '',
  ],
  /** #1384 B1 : une table à bannière absorbée, seule de son chapitre, à clés de ligne uniques. */
  allures: [
    '# Allures',
    '',
    '| | TABLEAU DES ALLURES | |',
    '|--|--|--|',
    '| Allure | Pas (mètres) | Galop (mètres) |',
    '|--|--|--|',
    '| Lente | 2 | 4 |',
    '| Vive | 6 | 12 |',
    '| Folle | 10 | 20 |',
    '',
  ],
  /** #5362 : une rangée de table ouverte par une ancre de page. */
  ancreDeTable: [
    '# Le rôle de la guilde',
    '',
    'Une introduction de section, assez longue, avant la table ouverte par une ancre de page.',
    '',
    '',
    `${A(158)}| | Nord | Sud |`,
    '|---|---|---|',
    '| Portes | 2 | 3 |',
    '',
  ],
  /** #1384 B2 : une seule table, une CLÉ et une cellule non-clé coupées par un `<br>`. */
  br: [
    '# Coût des changements de Métier et de Don',
    '',
    `${A(49)}| Changement | Coût en PX |`,
    '|---|---|',
    '| Abandonner un Métier<br>Terminé | 80 PX |',
    '| +1 Palier de Don | 80 PX +80 PX par fois où<br>le Don a déjà été pris |',
    '',
  ],
  /** #1739 #1970 : légende `**X**` au-dessus d'une table — prose qui suit, titre numéroté, en-tête vide,
   *  légende en casse mixte, légende d'une lettre. */
  legendes: [
    '# Sacs et coffres',
    '',
    'Chaque contenant a sa capacité, que résume la table qui suit ce court paragraphe.',
    '',
    '**SACS ET COFFRES**',
    '',
    '| Contenant | Capacité |',
    '|---|---|',
    '| Besace | 1 |',
    '| Malle | 6 |',
    '',
    '**Besace :** une sacoche de toile qui se porte en bandoulière, pour les petits objets.',
    '',
    '### 2 : Choisir la zone',
    '',
    '**ZONES TOUCHÉES**',
    '',
    '| Jet | Zone |',
    '|---|---|',
    '| 01-09 | Tête |',
    '',
    '## Posologie',
    '',
    '**TAILLE ET POSOLOGIE**',
    '',
    '| | |',
    '|---|---|',
    '| Minuscule | Une seule dose en vaut dix. |',
    '| Petite | Une seule dose en vaut deux. |',
    '',
    '## Calendrier',
    '',
    '**Jour du Gel - Veille de l’an**',
    '',
    '| Heure | Usage |',
    '|---|---|',
    '| Aube | Feux de veille |',
    '',
    '**Jour des Brumes - Fête des ombres**',
    '',
    '| Heure | Usage |',
    '|---|---|',
    '| Soir | Lanternes voilées |',
    '',
    '**Mi-Moisson - Équinoxe des granges**',
    '',
    '| Heure | Usage |',
    '|---|---|',
    '| Midi | Gerbes liées |',
    '',
    '**Longue Nuit - Solstice des neiges**',
    '',
    '| Heure | Usage |',
    '|---|---|',
    '| Minuit | Cloches muettes |',
    '',
    '## Index',
    '',
    '**A**',
    '',
    '| Nom | Folio |',
    '|---|---|',
    '| Auberge du Pont | 12 |',
    '',
  ],
  /** #1739 : une clé de ligne présente dans les DEUX tables titrées d'une section. */
  rates: [
    '## Arcanes multiples',
    '',
    '**TABLE DES PETITS RATÉS**',
    '',
    '| Jet | Effet |',
    '|---|---|',
    '| 05 ou moins | Langue pâteuse : vos mots s’empâtent pendant un Round, sans autre suite notable. |',
    '',
    '**TABLE DES GRANDS RATÉS**',
    '',
    '| Jet | Effet |',
    '|---|---|',
    '| 05 ou moins | Babil : vous bredouillez des sons sans suite pendant 1d10 Rounds, sans pouvoir parler. |',
    '',
  ],
  /** Ancres vides enchaînées devant une ancre à texte ; titre `# <ancres>`. */
  ancres: [
    'Une ouverture sans ancre, avant le premier folio du chapitre forgé.',
    '',
    `${A(8)}${A(9)}${A(10)}Les pensées d’un voyageur ouvrent la page dix, après deux pages sans texte.`,
    '',
    `${A(11)}La page onze porte un paragraphe ordinaire, juste avant un titre chargé d’ancres.`,
    '',
    `# ${A(12)}${A(13)}${A(14)}Nos voisins`,
    'La page quatorze commence sous le titre qui porte les trois ancres.',
  ],
  /** Ancre vide en fin de la dernière ligne du fichier, sur une rangée de table. */
  finDeTable: [
    `${A(159)}Le chemin se poursuit sur cette page, ouverte par son ancre de folio.`,
    '',
    '| Jet | Obstacle |',
    '|---|---|',
    `| 01 | Un pont effondré barre la route. |${A(160)}`,
  ],
  /** Ancre vide en fin de fichier, dans un bloc qui porte aussi l'ancre de sa page. */
  finDeBloc: [
    'Un paragraphe sans ancre ouvre la dernière page de la fiche forgée.',
    '',
    `${A(377)}| BOURSE | Couronnes |`,
    '|---|---|',
    `| Or | 3 |${A(378)}`,
  ],
} as const satisfies Record<string, readonly string[]>;

type Forge = keyof typeof FORGES;

/** Texte LF d'un chapitre forgé. */
const texteDe = (nom: Forge): string => FORGES[nom].join('\n');

/** Ligne 1-based de la `n`-ième ligne du chapitre forgé qui porte `motif`, lue au littéral. */
function ligneDe(nom: Forge, motif: string, n = 1): number {
  let vus = 0;
  const i = FORGES[nom].findIndex((l) => l.includes(motif) && ++vus === n);
  if (i < 0) throw new Error(`chapitre forgé ${nom} sans ligne ${JSON.stringify(motif)}`);
  return i + 1;
}

const _cache = new Map<Forge, ChapitreParse>();

/** Chapitre forgé parsé, avec cache. */
function chapitreDe(nom: Forge): ChapitreParse {
  const memo = _cache.get(nom);
  if (memo) return memo;
  const parse = parseChapitre(texteDe(nom));
  _cache.set(nom, parse);
  return parse;
}

const sectionOf = (nom: Forge, slug: string, occ = 1) =>
  chapitreDe(nom).sections.find((s) => s.slug === slug && s.occ === occ)!;

/** Fragment forgé, estampillé de son empreinte RÉELLE (`scelle`). */
const estampille = <T extends Fragment>(chapitre: ChapitreParse, frag: Omit<T, 'sum'>): T =>
  scelle(chapitre, { ...frag, sum: '' } as T);

/** Résout un fragment de blocs d'un chapitre forgé, empreinte posée à la volée. */
function blocs(nom: Forge, sec: string, b0: number, b1: number, opts: { secOcc?: number; sum?: string } = {}) {
  const chapitre = chapitreDe(nom);
  const frag = estampille<FragmentBlocs>(chapitre, { kind: 'blocs', sec, secOcc: opts.secOcc ?? 1, b0, b1 });
  return resoudreFragment(chapitre, opts.sum === undefined ? frag : { ...frag, sum: opts.sum });
}

/** La cellule `Sabots fendus` × `Effet` du chapitre forgé `corruption`. */
const CELL = { kind: 'cellule' as const, sec: 'tableau-d-alterations-physiques', secOcc: 1, row: 'Sabots fendus', col: 'Effet' };

/** Résout un fragment de cellule du chapitre forgé `corruption`, empreinte posée à la volée. */
function cellule(over: Partial<Omit<FragmentCellule, 'kind'>> = {}, sum?: string) {
  const chapitre = chapitreDe('corruption');
  const frag = estampille<FragmentCellule>(chapitre, { ...CELL, ...over });
  return resoudreFragment(chapitre, sum === undefined ? frag : { ...frag, sum });
}

describe('parseChapitre — blocs, folios, sections', () => {
  // Le module est PUR : son texte vient d'un lecteur fs, d'un `fetch` d'asset ou d'une fixture, et
  // tous ne rendent pas du LF. La découpe ne peut donc pas dépendre des fins de ligne : mêmes
  // sections, mêmes blocs, mêmes folios, mêmes empreintes.
  it('LF et CRLF rendent la MÊME découpe (sections, blocs, folios, empreintes)', () => {
    const lf = texteDe('psy');
    const enLf = parseChapitre(lf);
    const enCrlf = parseChapitre(lf.replace(/\n/g, '\r\n'));
    expect(enLf.sections.length, 'la fixture doit porter plusieurs sections').toBeGreaterThan(5);
    const image = (c: ChapitreParse) => c.sections.map((s) => ({
      slug: s.slug, occ: s.occ, title: s.title, level: s.level, folio: s.folio,
      blocks: s.blocks.map((b) => ({ md: b.md, line: b.line, folio: b.folio, folios: b.folios, sum: sumOf(b.md) })),
    }));
    expect(image(enCrlf)).toEqual(image(enLf));
  });

  it('recollage : une phrase coupée mi-mot par un folio rend un paragraphe d\'un seul tenant', () => {
    const sec = sectionOf('psy', 'mefiance-cible');
    expect(sec.blocks.length).toBe(2);
    expect(sec.blocks[0].md).toMatch(/que ce soit les « bateliers », les « colporteurs »/);
    // Premier morceau du bloc recollé.
    expect(sec.blocks[0].line).toBe(ligneDe('psy', 'défiance tenace'));
  });

  // Le segment s'ouvre sur une ligne réduite à un marqueur de folio, le texte commence à la suivante.
  it('line : un segment ouvert par un marqueur de folio seul pointe la ligne du texte', () => {
    const bloc = chapitreDe('psy').sections.flatMap((s) => s.blocks).find((b) => b.md.startsWith('paisible.'));
    expect(bloc?.line).toBe(ligneDe('psy', 'paisible.'));
    expect(ligneDe('psy', A(192))).toBe(ligneDe('psy', 'paisible.') - 1);
  });

  // `line` est la ligne du fichier où commence `md`, sur tout le corpus extrait.
  it('line : chaque bloc de chaque chapitre du corpus pointe la ligne où commence son texte, en ordre croissant', () => {
    expect(violationsDuCorpus(({ texte: md, parse }) => {
      const lignes = md.split('\n');
      const texte = (n: number) => stripSpans(lignes[n - 1] ?? '').trim();
      const ecarts: string[] = [];
      let avant = 0;
      for (const s of parse.sections) {
        for (const b of s.blocks) {
          const ouverture = texte(b.line);
          if (!ouverture || !b.md.split('\n')[0].startsWith(ouverture)) ecarts.push(`l.${b.line} : n'ouvre pas le texte`);
          const heading = s.level > 0 && b.line - 1 === s.line;
          if (b.line > 1 && !heading && texte(b.line - 1)) ecarts.push(`l.${b.line} : la ligne précédente porte du texte`);
          if (b.line <= avant) ecarts.push(`l.${b.line} : non croissant (précédent ${avant})`);
          avant = b.line;
        }
      }
      return ecarts;
    })).toEqual([]);
  });

  // Le bloc précédent finit sur une ponctuation masquée sous l'emphase et le suivant
  // OUVRE sur `**Exemple :**`, après un saut de folio — deux paragraphes logiques.
  it('D1 : pas de recollage quand la ponctuation finale est sous l\'emphase et que le suivant ouvre sur `**`', () => {
    const sec = sectionOf('choix', 'serment');
    const passeur = sec.blocks.findIndex((b) => b.md.includes('passeur'));
    expect(passeur).toBeGreaterThanOrEqual(0);
    expect(sec.blocks[passeur].md.endsWith('qu’il lui en coûte.*')).toBe(true);
    expect(sec.blocks[passeur].md.includes('batelière')).toBe(false);
    expect(sec.blocks[passeur + 1].md.startsWith('**Exemple :** *Une batelière')).toBe(true);
  });

  // Discrimine la SEULE règle de ponctuation sous habillage — le bloc suivant, après un
  // saut de folio, est de la prose nue : seul un `….*` vu comme terminé empêche la soudure.
  it('D1 : ponctuation terminale sous emphase — coupe même quand le suivant est de la prose nue', () => {
    const sec = sectionOf('choix', 'lames-et-esquives');
    const recrue = sec.blocks.findIndex((b) => b.md.includes('recrue'));
    expect(sec.blocks[recrue].md.endsWith('donc de l’Agilité.*')).toBe(true);
    expect(sec.blocks[recrue + 1].md.startsWith('Les savoir-faire rares')).toBe(true);
  });

  // Discrimine la SEULE règle d'ouverture — le bloc précédent ne finit sur AUCUNE
  // ponctuation, le suivant ouvre sur une emphase après un saut de folio.
  it('D1 : un bloc suivant ouvert par une emphase reste un paragraphe distinct', () => {
    const sec = sectionOf('choix', 'doyen-des-tanneurs');
    const biens = sec.blocks.findIndex((b) => b.md.startsWith('**Biens :**'));
    expect(biens).toBeGreaterThanOrEqual(0);
    expect(/[.!?»”:;]$/.test(sec.blocks[biens].md)).toBe(false);
    expect(sec.blocks[biens + 1].md.startsWith('*Respecté et prospère')).toBe(true);
  });

  it.each([
    ['en-tete', 'perche ferrée', 'Les passeurs du marais'],
    ['deux-points-apres', 'cape huilée', 'Les veilleurs du quai'],
    ['au-milieu', 'cartes annotées', 'Les gardiens de phare'],
  ])('D1 : un intitulé en gras sur la dernière ligne et une majuscule après le folio font deux blocs (%s)', (slug, fin, debut) => {
    const mds = sectionOf('intitules', slug).blocks.map((b) => b.md);
    expect(mds).toHaveLength(2);
    expect(mds[0].endsWith(fin)).toBe(true);
    expect(mds[1].startsWith(debut)).toBe(true);
  });

  it.each([
    ['ligne-anterieure', 'chaque courant et chaque Rocher de la rive nord'],
    ['suite-en-minuscule', 'Les plus grands instruments coûtent'],
    ['prose-nue', 'sauf quand le vieux Matthias a trop bu'],
    ['gras-sans-deux-points', 'rencontrer le capitaine Ulrich, qui ne reçoit'],
  ])('recollage : la phrase coupée par le folio reste d\'un seul tenant (%s)', (slug, couture) => {
    const mds = sectionOf('intitules', slug).blocks.map((b) => b.md);
    expect(mds).toHaveLength(1);
    expect(mds[0]).toContain(couture);
  });

  // Le marqueur `data-folio="185"` ouvre la section, aucun span n'est INTERNE au bloc
  // de la table qui suit — sans folio courant, l'adresse rendrait `folios: []`.
  it('B : folio courant — une adresse sans span interne rend tout de même son folio', () => {
    const sec = sectionOf('corruption', 'tableau-d-alterations-mentales');
    const last = sec.blocks.length - 1;
    expect(sec.blocks[last].folios).toEqual([]);
    const res = blocs('corruption', 'tableau-d-alterations-mentales', last, last);
    expect((res as Resolu).folios).toEqual([185]);
  });

  it('B : le folio courant roule d\'une section à l\'autre du chapitre', () => {
    const effroi = sectionOf('psy', 'effroi-indice');
    expect(effroi.folio).toBe(191);
    expect((blocs('psy', 'effroi-indice', 0, 0) as Resolu).folios).toEqual([191]);
  });

  // Un même titre revient, `secOcc` seul distingue ses sections.
  it('titres dupliqués : occ=2 résout une section différente d\'occ=1', () => {
    const s1 = sectionOf('choix', 'sur-les-elfes', 1);
    const s2 = sectionOf('choix', 'sur-les-elfes', 2);
    expect([s1.line, s2.line]).toEqual([ligneDe('choix', '### Sur les elfes', 1), ligneDe('choix', '### Sur les elfes', 2)]);
    const r1 = blocs('choix', 'sur-les-elfes', 0, 0, { secOcc: 1 }) as Resolu;
    const r2 = blocs('choix', 'sur-les-elfes', 0, 0, { secOcc: 2 }) as Resolu;
    expect(r1.md).toMatch(/^« \*Ils parlent peu/);
    expect(r2.md).toMatch(/^\*« Mon oncle/);
  });
});

describe('ancre de page VIDE (`ancreVide`) — ni folio roulant, ni `folios` (CRB)', () => {
  it('`foliosRoulants` : une ancre vaut pour la ligne dont elle précède le texte, posée après du texte pour la suivante ; vide, pour aucune', () => {
    expect(foliosRoulants(['avant', `${A(10)}Texte`, `suite ${A(11)}fin`, 'après', `${A(12)}`, 'douze', `  ${A(13)}${A(14)}Page 14`, `# ${A(15)}Titre`, 'quinze', `${A(16)}`, `${A(17)}dix-sept`, `x ${A(18)}`])).toEqual([null, 10, 10, 11, 12, 12, 14, 14, 15, 15, 17, 17]);
  });
  it('folio de SECTION : celui qui court au bout de la ligne du titre — ancre en tête de la ligne SUIVANTE exclue, ancre de la ligne du titre comprise', () => {
    const { sections } = parseChapitre([`${A(1)}Avant`, '', '# **Titre**', `${A(2)}Suite`, '', `## ${A(3)}**Trois**`, '', 'Corps'].join('\n'));
    expect(sections.map((s) => [s.title, s.folio, s.blocks.map((b) => b.folio)])).toEqual([['', null, [1]], ['Titre', 1, [2]], ['Trois', 3, [3]]]);
  });
  it('`foliosRoulants` : ancres vides enchaînées → 10 ; titre `# <ancres 12-14>` → 11, ligne suivante → 14 ; ancre vide en fin de ligne → 159, 377', () => {
    const roulants = (nom: Forge) => foliosRoulants([...FORGES[nom]]);
    const titre = ligneDe('ancres', 'Nos voisins');
    expect([
      roulants('ancres')[ligneDe('ancres', 'Les pensées') - 1], roulants('ancres')[titre - 1], roulants('ancres')[titre],
      roulants('finDeTable')[ligneDe('finDeTable', A(160)) - 1], roulants('finDeBloc')[ligneDe('finDeBloc', A(378)) - 1],
    ]).toEqual([10, 11, 14, 159, 377]);
  });
  const blocDe = (nom: Forge, trouve: (md: string) => boolean) =>
    chapitreDe(nom).sections.flatMap((s) => s.blocks).find((b) => trouve(b.md))!;
  it('ancres vides 8 et 9 enchaînées devant l’ancre à texte 10 → folio 10, folios [10]', () => {
    const b = blocDe('ancres', (md) => md.startsWith('Les pensées'));
    expect([b.line, b.folio, b.folios]).toEqual([ligneDe('ancres', 'Les pensées'), 10, [10]]);
  });
  it('ancre vide 160 en fin de la dernière ligne du fichier, sur une rangée de table → folios []', () => {
    expect(blocDe('finDeTable', (md) => md.includes('Un pont effondré')).folios).toEqual([]);
  });
  it('ancre vide 378 en fin de fichier, dans un bloc qui porte l’ancre de sa page → folios [377]', () => {
    expect(blocDe('finDeBloc', (md) => md.includes('BOURSE')).folios).toEqual([377]);
  });
});

describe('resoudreFragment — cellules, empreinte, bornes', () => {
  it('C : adresse de cellule — clé de ligne × en-tête de colonne', () => {
    const res = cellule() as Resolu;
    expect(res.md).toBe('+1 Agilité');
    expect(res.folios).toEqual([184]);
  });

  it('C : la clé de ligne se cherche dans TOUTES les colonnes', () => {
    expect((cellule({ row: '01–05', col: 'Description' }) as Resolu).md).toBe('Sabots fendus');
  });

  it('C : erreurs structurées — ligne introuvable, colonne inconnue', () => {
    expect((cellule({ row: 'Sabots de bois' }) as { error: string }).error).toBe('ligne-introuvable');
    expect((cellule({ col: 'Conséquence' }) as { error: string }).error).toBe('colonne-inconnue');
  });

  it('C : `findCells` retrouve la cellule dans le chapitre, une seule fois', () => {
    const hits = findCells(chapitreDe('corruption'), normText('+1 Agilité'));
    expect(hits.length).toBe(1);
    expect(hits[0].sec).toBe('tableau-d-alterations-physiques');
  });

  it('C : `findCells` compte une fois une case répétée à ses rangées voisines, et deux fois deux cases séparées', () => {
    const c = parseChapitre('# Essais\n\n| D100 | Qui | Quoi |\n|---|---|---|\n| 01 | Un fou | Un témoin |\n| 02 | Un roi | Un témoin |\n| 03 | Un fou | Une clé |\n');
    expect(['Un témoin', 'Un fou'].map((texte) => findCells(c, normText(texte)).map(({ row }) => row[0]))).toEqual([['01'], ['01', '03']]);
  });

  it('C : une table sans en-têtes nomme ses colonnes par leur rang, à la résolution comme à la recherche', () => {
    const c = parseChapitre('# Essais\n\n| | |\n|---|---|\n| 01 | Un fou |\n| 02 | Un roi |\n');
    const choix = { sec: 'essais', secOcc: 1, row: '02', col: '#2' };
    const adresse = fragmentCellule(c, choix);
    expect((resoudreFragment(c, adresse) as Resolu).md).toBe('Un roi');
    expect(findCells(c, normText('Un roi')).map((trouvee) => cellRefFor(c, trouvee))).toEqual([adresse]);
    expect(resoudreFragment(c, { ...adresse, col: '#3' })).toMatchObject({ error: 'colonne-inconnue' });
    expect(resoudreFragment(c, { ...adresse, col: '' })).toMatchObject({ error: 'colonne-inconnue' });
  });

  it('D : empreinte — une adresse juste passe, une adresse falsifiée est refusée', () => {
    const ok = blocs('psy', 'mefiance-cible', 0, 1);
    expect(estErreur(ok)).toBe(false);
    const ko = blocs('psy', 'mefiance-cible', 0, 1, { sum: '0000000000000000' });
    expect((ko as { error: string }).error).toBe('empreinte-divergente');
    expect((ko as { detail: string }).detail).toMatch(/texte résolu=/);
  });

  it('D : l\'empreinte est vérifiée aussi sur une adresse de cellule', () => {
    expect(estErreur(cellule())).toBe(false);
    expect((cellule({}, 'deadbeefcafe0000') as { error: string }).error).toBe('empreinte-divergente');
  });

  it('bornes hors limites, fin avant départ et section inconnue', () => {
    const sec = sectionOf('psy', 'mefiance-cible');
    const err = (r: unknown) => (r as { error: string }).error;
    expect(err(blocs('psy', 'mefiance-cible', 0, sec.blocks.length))).toBe('bornes-hors-limites');
    expect(err(blocs('psy', 'mefiance-cible', -1, 0))).toBe('bornes-hors-limites');
    expect(err(blocs('psy', 'mefiance-cible', 1, 0))).toBe('fin-avant-depart');
    expect(err(blocs('psy', 'mefiance-cible', 0, 1.5))).toBe('bornes-hors-limites');
    expect(err(blocs('psy', 'section-qui-nexiste-pas', 0, 0))).toBe('section-inconnue');
  });
});

describe('filDuChapitre — mémo par identité', () => {
  it('le mémo du fil tient par IDENTITÉ de chapitre', () => {
    const chapitre = chapitreDe('psy');
    expect(filDuChapitre(chapitre)).toBe(filDuChapitre(chapitre));
    const jumeau = parseChapitre(texteDe('psy'));
    expect(filDuChapitre(jumeau)).not.toBe(filDuChapitre(chapitre));
    expect(filDuChapitre(jumeau)).toEqual(filDuChapitre(chapitre));
  });
});

describe('numéro de chapitre — un ENTIER, une graphie à la largeur de son LIVRE', () => {
  it('la largeur est celle du plus grand numéro du livre, DEUX au minimum', () => {
    expect(largeurDeChapitre(1)).toBe(2);
    expect(largeurDeChapitre(85)).toBe(2);
    expect(largeurDeChapitre(99)).toBe(2);
    expect(largeurDeChapitre(100)).toBe(3);
    expect(largeurDeChapitre(120)).toBe(3);
    expect(largeurDeChapitre(1000)).toBe(4);
  });

  it('la graphie zéro-padde à la largeur reçue, et n’ampute jamais un numéro plus large', () => {
    expect(graphieDeChapitre(7, largeurDeChapitre(85))).toBe('07');
    expect(graphieDeChapitre(21, largeurDeChapitre(85))).toBe('21');
    expect(graphieDeChapitre(7, largeurDeChapitre(120))).toBe('007');
    expect(graphieDeChapitre(99, largeurDeChapitre(120))).toBe('099');
    expect(graphieDeChapitre(105, largeurDeChapitre(120))).toBe('105');
    expect(graphieDeChapitre(105, 2)).toBe('105');
  });

  it('refuse ce qui n’est pas un numéro de chapitre : zéro, négatif, non entier', () => {
    for (const n of [0, -1, 1.5, Number.NaN]) {
      expect(estNumeroDeChapitre(n), `estNumeroDeChapitre(${n})`).toBe(false);
      expect(() => largeurDeChapitre(n), `largeurDeChapitre(${n})`).toThrow(/entier ≥ 1/);
      expect(() => graphieDeChapitre(n, 2), `graphieDeChapitre(${n})`).toThrow(/entier ≥ 1/);
    }
    expect(estNumeroDeChapitre(1)).toBe(true);
    expect(estNumeroDeChapitre('1')).toBe(false);
  });

  it('l’INDEX n’est pas un chapitre : `00 - Index.md` ne porte aucun numéro, et `00` ne résout rien', () => {
    expect(numeroDuFichier('00 - Index.md')).toBeNull();
    expect(graphieDuFichier('00 - Index.md')).toBeNull();
    // Un `00 - Autre.md` non plus : c'est le NUMÉRO qui tranche, jamais le nom de l'index.
    expect(numeroDuFichier('00 - Prologue.md')).toBeNull();
    expect(numeroDuFichier('07 - Peur.md')).toBe(7);
    expect(graphieDuFichier('007 - Peur.md')).toBe('007');
    expect(titreDuFichier('00 - Index.md')).toBe('Index');
    // Le motif d'EXTRACTION, lui, couvre l'index : c'est la question des gardes de FORME.
    expect(estNomDExtraction('00 - Index.md')).toBe(true);
    expect(estNomDExtraction('Index.md')).toBe(false);

    const listing = ['00 - Index.md', '07 - Peur.md', '105 - Suite.md'];
    expect(prefixesDeChapitres(listing)).toEqual(['07', '105']);
    for (const nul of [0, '00', '', null, undefined, 'x']) {
      expect(fichierDuChapitre(listing, nul), `fichierDuChapitre(…, ${JSON.stringify(nul)})`).toBeNull();
    }
    expect(fichierDuChapitre(listing, '007')).toBe('07 - Peur.md');
  });

  it('la GRAPHIE d’un `ch` d’adresse : deux chiffres au moins, et un numéro de CHAPITRE', () => {
    for (const bon of ['07', '21', '105', '0105']) expect(estGraphieDeChapitre(bon), bon).toBe(true);
    for (const mauvais of ['00', '000', '7', '', 'ch7', '2a', '-1']) {
      expect(estGraphieDeChapitre(mauvais), mauvais).toBe(false);
    }
  });
});

describe('sumOf — empreinte 64 bits', () => {
  it('rend 16 hex dont les deux moitiés DIFFÈRENT (deux sels distincts)', () => {
    const sec = sectionOf('psy', 'effroi-indice');
    expect(sec.blocks.length).toBe(2);
    for (const b of sec.blocks) {
      const s = sumOf(b.md);
      expect(s).toMatch(/^[0-9a-f]{16}$/);
      expect(s.slice(0, 8)).not.toBe(s.slice(8));
    }
  });

  it('aucune COLLISION sur les blocs du corpus', () => {
    const parSum = new Map<string, string>();
    expect(violationsDuCorpus(({ parse }) => filDuChapitre(parse).flatMap((b) => {
      if (b.kind !== 'bloc' || !b.norm) return [];
      const sum = sumOf(b.md);
      const vu = parSum.get(sum);
      if (vu === undefined) parSum.set(sum, b.norm);
      return vu === undefined || vu === b.norm ? [] : [`collision ${sum}`];
    }))).toEqual([]);
  });
});

describe('resoudreAdresse — montage de fragments', () => {
  const chapitrePsy = () => chapitreDe('psy');
  const fragmentPsy = (sec: string, b0: number, b1: number) =>
    estampille<FragmentBlocs>(chapitrePsy(), { kind: 'blocs', sec, secOcc: 1, b0, b1 });

  it('monte 2 fragments d\'un même chapitre, textes joints et folios en union', () => {
    const ref = {
      book: LDB, ch: '99',
      // Dans l'ordre inverse du livre : à l'endroit, ces deux blocs s'écrivent en UN fragment
      // (`fragments-contigus`).
      parts: [fragmentPsy('effroi-indice', 1, 1), fragmentPsy('effroi-indice', 0, 0)],
    };
    const res = resoudreAdresse(chapitrePsy(), ref);
    expect(estErreur(res)).toBe(false);
    const sec = sectionOf('psy', 'effroi-indice');
    expect((res as Resolu).md).toBe(`${sec.blocks[1].md}\n\n${sec.blocks[0].md}`);
  });

  it('refuse un montage de 4 fragments (plafond 3)', () => {
    const p = [fragmentPsy('effroi-indice', 0, 0), fragmentPsy('effroi-indice', 1, 1)];
    const res = resoudreAdresse(chapitrePsy(), { book: LDB, ch: '99', parts: [...p, ...p] });
    expect((res as { error: string }).error).toBe('montage-hors-plafond');
  });

  // Une signature de citation, trop courte pour discriminer.
  it('refuse un fragment de montage trop court pour être discriminant', () => {
    const court = sectionOf('psy', 'entre-deux-voyages').blocks[1];
    expect(normText(court.md).length).toBeLessThan(40);
    const res = resoudreAdresse(chapitrePsy(), {
      book: LDB, ch: '99',
      parts: [fragmentPsy('effroi-indice', 0, 0), fragmentPsy('entre-deux-voyages', 1, 1)],
    });
    expect((res as { error: string }).error).toBe('fragment-trop-court');
  });

  // Un même bloc `**Tests :** …` vit dans deux sections — deux places pour un même texte.
  it('refuse un fragment de montage dupliqué ailleurs dans le chapitre', () => {
    const chapitre = chapitreDe('talents');
    const frag = (sec: string, b0: number) =>
      estampille<FragmentBlocs>(chapitre, { kind: 'blocs', sec, secOcc: 1, b0, b1: b0 });
    const res = resoudreAdresse(chapitre, {
      book: LDB, ch: '99', parts: [frag('bousculade', 1), frag('contre', 1)],
    });
    expect((res as { error: string }).error).toBe('fragment-ambigu');
    expect((res as { detail: string }).detail).toMatch(/2 fois/);
  });
});

describe('couvertureDe — ce qu’un fragment CITE DÉJÀ (prédicat unique du chevauchement)', () => {
  // Une CELLULE couvre le bloc de SA table. Une section à DEUX tables est le cas qui distingue le
  // prédicat juste d'une recherche de lignes à travers la section ; banc à tables titrées : la forge
  // `rates` (`FragmentCellule.table`, plus bas).
  const CHAPITRE = parseChapitre([
    '### Blessures',
    '',
    'Un paragraphe d’ouverture assez long pour être adressable sans ambiguïté dans ce chapitre.',
    '',
    '| Localisation | Effet |',
    '| --- | --- |',
    '| Tete | Assommé jusqu’à la fin du Round suivant, sans autre effet notable. |',
    '',
    'Un second paragraphe, distinct du premier, qui sépare les deux tables de cette section.',
    '',
    '| Localisation | Séquelle |',
    '| --- | --- |',
    '| Bras | Fracture ouverte qui empêche toute action de la main concernée. |',
    '',
  ].join('\n'));
  const section = CHAPITRE.sections.find((s) => s.slug === 'blessures')!;
  const cellule = (row: string, col: string) =>
    estampille<FragmentCellule>(CHAPITRE, { kind: 'cellule', sec: 'blessures', secOcc: 1, row, col });
  const bloc = (i: number) =>
    estampille<FragmentBlocs>(CHAPITRE, { kind: 'blocs', sec: 'blessures', secOcc: 1, b0: i, b1: i });
  const monte = (...parts: Fragment[]) => resoudreAdresse(CHAPITRE, { book: LDB, ch: '00', parts });

  it('la cellule couvre le bloc de SA table, jamais celui de la table voisine', () => {
    // La fixture porte bien DEUX tables : les deux cellules résolvent, chacune dans la sienne.
    expect(section.blocks.filter((b) => b.md.startsWith('|')), 'la fixture doit porter DEUX tables').toHaveLength(2);
    expect((resoudreFragment(CHAPITRE, cellule('Tete', 'Effet')) as Resolu).md).toContain('Assommé');
    expect((resoudreFragment(CHAPITRE, cellule('Bras', 'Séquelle')) as Resolu).md).toContain('Fracture');
    const position = (idx: number) => positionDuBloc(CHAPITRE, { sec: 'blessures', secOcc: 1, idx });
    expect(couvertureDe(CHAPITRE, cellule('Bras', 'Séquelle'))).toEqual({ blocs: new Set([position(3)]), case: { rangee: 0, colonne: 1 } });
    expect(couvertureDe(CHAPITRE, cellule('Tete', 'Effet'))).toEqual({ blocs: new Set([position(1)]), case: { rangee: 0, colonne: 1 } });
  });

  it('la table VOISINE et une cellule se montent ; SA table et elle se recouvrent', () => {
    expect(estErreur(monte(bloc(1), cellule('Bras', 'Séquelle'))), 'deux passages distincts refusés').toBe(false);
    expect((monte(bloc(3), cellule('Bras', 'Séquelle')) as { error: string }).error).toBe('fragments-chevauchants');
  });
});

describe('chargement SOUS NODE NU', () => {
  // Le parseur est importé tel quel par les scripts `.mjs` de `scripts/source/` (migrations, gardes),
  // lancés par `node` sans transpilation : Node 22 efface les types, à condition que les imports
  // internes portent leur extension (`./normalize.ts`, `../hash.ts`).
  it('`node` importe `decoupe.ts` et expose `parseChapitre`', () => {
    const url = pathToFileURL(cheminDuDepot('src/data/schemas/source/decoupe.ts')).href;
    const r = spawnSync(
      process.execPath,
      ['--input-type=module', '-e', `import(${JSON.stringify(url)}).then((m) => console.log(typeof m.parseChapitre))`],
      { encoding: 'utf8' },
    );
    expect(r.stderr).toBe('');
    expect(r.status).toBe(0);
    expect(r.stdout.trim()).toBe('function');
  });
});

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

describe('constructeurs d’adresse (#1887) — `scelle`, `fragmentBlocs`, `fragmentCellule`, `adresseDe`', () => {
  const chapitre = parseChapitre([
    '# Titre', '', '## Vide', '', '## Avec table', '', 'Intro.', '', '**Tableau des tests**', '',
    '| Clé | Valeur |', '|---|---|', '| a | 1 |', '| b | 2 |', '', 'Après.',
  ].join('\n'));
  const section = (slug: string) => chapitre.sections.find((s) => s.slug === slug)!;
  const sumDe = (r: Resolu | { error: string }) => sumOf((r as Resolu).md);

  it('`fragmentBlocs` scelle le fragment sur le texte qu’il résout ; vide quand il ne résout pas', () => {
    const f = fragmentBlocs(chapitre, { sec: 'avec-table', secOcc: 1, b0: 0, b1: 1 });
    expect(f).toEqual({ kind: 'blocs', sec: 'avec-table', secOcc: 1, b0: 0, b1: 1, sum: sumDe(resoudreFragment(chapitre, f)) });
    expect((resoudreFragment(chapitre, f) as Resolu).md).toBe('Intro.\n\n**Tableau des tests**');
    expect(fragmentBlocs(chapitre, { sec: 'avec-table', secOcc: 1, b0: 0, b1: 9 }).sum).toBe('');
  });

  it('`fragmentCellule` part d’un choix ; sans clé de table, il n’en porte aucune', () => {
    const f = fragmentCellule(chapitre, { sec: 'avec-table', secOcc: 1, row: 'b', col: 'Valeur' });
    expect(f).not.toHaveProperty('table');
    expect((resoudreFragment(chapitre, f) as Resolu).md).toBe('2');
    const t = fragmentCellule(chapitre, { sec: 'avec-table', secOcc: 1, row: 'b', col: 'Valeur', table: 'tableau des tests#1' });
    expect(Object.keys(t)).toEqual(['kind', 'sec', 'secOcc', 'row', 'col', 'table', 'sum']);
    expect(estErreur(resoudreFragment(chapitre, t))).toBe(false);
  });

  it('`scelle` repose l’empreinte d’un fragment au texte du jour', () => {
    const f = fragmentBlocs(chapitre, { sec: 'avec-table', secOcc: 1, b0: 3, b1: 3 });
    expect(scelle(chapitre, { ...f, sum: '0000000000000000' })).toEqual(f);
  });

  it('`adresseDe` : la section entière, ou la légende et le bloc de sa table', () => {
    const s = section('avec-table');
    const [table] = tablesOf(s);
    const entiere = adresseDe({ book: LDB, ch: '07' }, chapitre, { section: s });
    expect(entiere).toEqual({ book: LDB, ch: '07', parts: [fragmentBlocs(chapitre, { sec: 'avec-table', secOcc: 1, b0: 0, b1: 3 })] });
    const deTable = adresseDe({ book: LDB, ch: '07' }, chapitre, { section: s, table });
    expect(deTable).toEqual({ book: LDB, ch: '07', parts: [fragmentBlocs(chapitre, { sec: 'avec-table', secOcc: 1, b0: 1, b1: 2 })] });
  });

  it('`adresseDe` d’une section SANS bloc rend l’erreur de résolution, nommée, sans lever', () => {
    const r = adresseDe({ book: LDB, ch: '07' }, chapitre, { section: section('vide') });
    expect(r).toMatchObject({ error: 'bornes-hors-limites' });
    expect((r as { detail: string }).detail).toMatch(/§vide#1 .*\(section : 0 blocs\)/);
  });
});

describe('fil titré et intervalle (#1887)', () => {
  const A0 = 'Premier bloc de la section Alpha, assez long pour discriminer seul un passage.';
  const A1 = 'Second bloc de la section Alpha, qui précède immédiatement le titre de Beta.';
  const B0 = 'Unique bloc de la section Beta, encadré par deux titres de même niveau ici.';
  const D0 = 'Premier bloc de la section Delta, après une section Gamma restée sans bloc.';
  const D1 = 'Second bloc de la section Delta, le dernier passage de cette fixture complète.';
  const chapitre = parseChapitre([
    '# Chapitre', '', '## Alpha', '', A0, '', A1, '', '## Beta', '', B0, '', '### Gamma', '', '## Delta', '', D0, '', D1, '',
  ].join('\n'));
  const md = (r: unknown) => (r as Resolu).md;
  const code = (r: unknown) => (r as { error: string }).error;
  const monte = (...parts: Fragment[]) => resoudreAdresse(chapitre, { book: LDB, ch: '00', parts });
  const bloc = (sec: string, idx: number) => ({ sec, secOcc: 1, idx });
  const blocs = (sec: string, b0: number, b1: number) => fragmentBlocs(chapitre, { sec, secOcc: 1, b0, b1 });

  it('le fil ouvre chaque section titrée sur son titre en gras, puis ses blocs', () => {
    expect(filDuChapitre(chapitre).map((e) => (e.kind === 'titre' ? e.md : `${e.sec}:${e.idx}`))).toEqual([
      '**Chapitre**', '**Alpha**', 'alpha:0', 'alpha:1', '**Beta**', 'beta:0', '**Gamma**', '**Delta**', 'delta:0', 'delta:1',
    ]);
  });

  it('un intervalle rend les titres INTERMÉDIAIRES, jamais celui de sa section de départ', () => {
    const f = intervalleDe(chapitre, bloc('alpha', 1), bloc('delta', 0));
    expect(f).toMatchObject({ kind: 'blocs', sec: 'alpha', secOcc: 1, b0: 1, finSec: 'delta', finSecOcc: 1, b1: 0 });
    expect(md(resoudreFragment(chapitre, f))).toBe([A1, '**Beta**', B0, '**Gamma**', '**Delta**', D0].join('\n\n'));
    expect(f.sum).toBe(sumOf(md(resoudreFragment(chapitre, f))));
  });

  it('une fin dans la section de départ ne s’écrit pas : forme canonique unique', () => {
    const f = intervalleDe(chapitre, bloc('alpha', 0), bloc('alpha', 1));
    expect(Object.keys(f)).toEqual(['kind', 'sec', 'secOcc', 'b0', 'b1', 'sum']);
    expect(f).toEqual(blocs('alpha', 0, 1));
  });

  it('`fin-avant-depart` : la fin précède le départ au fil, dans une autre section ou dans la même', () => {
    expect(code(resoudreFragment(chapitre, intervalleDe(chapitre, bloc('delta', 0), bloc('alpha', 1))))).toBe('fin-avant-depart');
    expect(code(resoudreFragment(chapitre, intervalleDe(chapitre, bloc('alpha', 1), bloc('alpha', 0))))).toBe('fin-avant-depart');
  });

  it('une section de fin inconnue, ou un bloc de fin hors d’elle, se nomment', () => {
    expect(code(resoudreFragment(chapitre, intervalleDe(chapitre, bloc('alpha', 0), bloc('epsilon', 0))))).toBe('section-inconnue');
    const horsFin = resoudreFragment(chapitre, intervalleDe(chapitre, bloc('alpha', 0), bloc('beta', 4)));
    expect(horsFin).toMatchObject({ error: 'bornes-hors-limites' });
    expect((horsFin as { detail: string }).detail).toMatch(/section de fin §beta#1 : 1 blocs/);
  });

  it('la couture entre fragments : la tête d’un fragment qui en suit un autre, intervalle compris, porte une ligne vide', () => {
    const intervalle = intervalleDe(chapitre, bloc('alpha', 1), bloc('beta', 0));
    const u = unitesDeLAdresse(chapitre, { book: LDB, ch: '00', parts: [blocs('delta', 1, 1), intervalle] });
    expect(estErreur(u)).toBe(false);
    const unites = (u as { unites: { md: string; sep: string; kind: string }[] }).unites;
    expect(unites.map((x) => [x.sep, x.kind])).toEqual([['', 'bloc'], ['\n\n', 'bloc'], ['\n\n', 'titre'], ['\n\n', 'bloc']]);
    expect(md(monte(blocs('delta', 1, 1), intervalle))).toBe([D1, A1, '**Beta**', B0].join('\n\n'));
  });

  it('`fragments-contigus` : deux fragments consécutifs DANS L’ORDRE DE L’ADRESSE qui se touchent s’écrivent en un intervalle', () => {
    const dansLaSection = monte(blocs('alpha', 0, 0), blocs('alpha', 1, 1));
    expect(dansLaSection).toMatchObject({ error: 'fragments-contigus', fragment: 1 });
    // Le premier BLOC après la fin du premier est le départ du second, titre intermédiaire sauté.
    expect(monte(blocs('alpha', 0, 1), blocs('beta', 0, 0))).toMatchObject({ error: 'fragments-contigus', fragment: 1 });
    expect(monte(blocs('beta', 0, 0), intervalleDe(chapitre, bloc('delta', 0), bloc('delta', 1)))).toMatchObject({ error: 'fragments-contigus' });
    // Contigus au FIL mais écrits à rebours : le montage réordonne le livre, aucun intervalle ne l'écrit.
    expect(estErreur(monte(blocs('alpha', 1, 1), blocs('alpha', 0, 0)))).toBe(false);
    expect(estErreur(monte(blocs('alpha', 0, 0), blocs('beta', 0, 0)))).toBe(false);
  });

  it('`fragments-chevauchants` sur les POSITIONS : un intervalle et un bloc d’une section qu’il traverse', () => {
    const intervalle = intervalleDe(chapitre, bloc('alpha', 1), bloc('delta', 0));
    expect(monte(intervalle, blocs('beta', 0, 0))).toMatchObject({ error: 'fragments-chevauchants', fragment: 1 });
    expect(monte(blocs('beta', 0, 0), intervalle)).toMatchObject({ error: 'fragments-chevauchants', fragment: 1 });
    expect([...couvertureDe(chapitre, intervalle).blocs]).toEqual([3, 5, 8]);
  });

  it('un run à cheval sur un titre est UN intervalle, et le texte qui recopie l’intertitre en `#` s’y aligne', () => {
    const texte = [A1, '## Beta', B0].join('\n\n');
    const unites = unitesDuTexte(texte);
    expect(unites.map((x) => x.md)).toEqual([A1, '**Beta**', B0]);
    const runs = findAllRuns(chapitre, joinNorm(unites.map((x) => x.norm)));
    expect(runs).toEqual([intervalleDe(chapitre, bloc('alpha', 1), bloc('beta', 0))]);
    const adresse = unitesDeLAdresse(chapitre, { book: LDB, ch: '00', parts: runs });
    expect(aligner(unites, (adresse as { unites: Parameters<typeof aligner>[1] }).unites)?.ajoute).toEqual([]);
    // Sans son intertitre, le texte n'est plus un run du fil.
    expect(findAllRuns(chapitre, joinNorm(unitesDuTexte([A1, B0].join('\n\n')).map((x) => x.norm)))).toEqual([]);
  });
});
