/** Les chapitres forgés des essais du parseur. */
import { type ChapitreParse, type Fragment, type FragmentBlocs } from './decoupe/bloc.ts';
import { parseChapitre, resoudreFragment, scelle } from './decoupe/chapitre.ts';

/** Ancre de page folioée de l'extraction : `id` de page 0-based, `data-folio` imprimé. */
export const A = (n: number) => `<span id="page-${n - 1}-0" data-folio="${n}"></span>`;

/** Les chapitres FORGÉS, un par forme défendue, chacun en lignes LF. */
export const FORGES = {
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

export type Forge = keyof typeof FORGES;

/** Texte LF d'un chapitre forgé. */
export const texteDe = (nom: Forge): string => FORGES[nom].join('\n');

/** Ligne 1-based de la `n`-ième ligne du chapitre forgé qui porte `motif`, lue au littéral. */
export function ligneDe(nom: Forge, motif: string, n = 1): number {
  let vus = 0;
  const i = FORGES[nom].findIndex((l) => l.includes(motif) && ++vus === n);
  if (i < 0) throw new Error(`chapitre forgé ${nom} sans ligne ${JSON.stringify(motif)}`);
  return i + 1;
}

const _cache = new Map<Forge, ChapitreParse>();

/** Chapitre forgé parsé, avec cache. */
export function chapitreDe(nom: Forge): ChapitreParse {
  const memo = _cache.get(nom);
  if (memo) return memo;
  const parse = parseChapitre(texteDe(nom));
  _cache.set(nom, parse);
  return parse;
}

export const sectionOf = (nom: Forge, slug: string, occ = 1) =>
  chapitreDe(nom).sections.find((s) => s.slug === slug && s.occ === occ)!;

/** Fragment forgé, estampillé de son empreinte RÉELLE (`scelle`). */
export const estampille = <T extends Fragment>(chapitre: ChapitreParse, frag: Omit<T, 'sum'>): T =>
  scelle(chapitre, { ...frag, sum: '' } as T);

/** Résout un fragment de blocs d'un chapitre forgé, empreinte posée à la volée. */
export function blocs(nom: Forge, sec: string, b0: number, b1: number, opts: { secOcc?: number; sum?: string } = {}) {
  const chapitre = chapitreDe(nom);
  const frag = estampille<FragmentBlocs>(chapitre, { kind: 'blocs', sec, secOcc: opts.secOcc ?? 1, b0, b1 });
  return resoudreFragment(chapitre, opts.sum === undefined ? frag : { ...frag, sum: opts.sum });
}
