/**
 * La création d'un héros (#4411), un écran à étapes (`../../heros.md`, sections `creation-*`) : Caractéristiques
 * (LDB 05 l.319-464 ; méthodes l.337-341), signe astral (ADE II 03 l.36-63 ; `src/data/stars.json`), Compétences de race
 * (LDB 05 l.484), Compétences de carrière (l.535), Talents (l.484, l.514-531, l.535 ; Magie mineure LDB 10 l.714), possessions
 * (l.542-583), identité (l.432, l.590, l.705-768), présentation. Vue : `rubriquesDeLaPage` (`src/noyau/creation/vueDeLaCreation.ts`).
 * La race (LDB 04 l.87-101 ; `src/data/especes-aleatoires.json`), sa variante (LDB 76 l.45) et la carrière (LDB 05 l.204-212 ;
 * `src/data/carrieres-aleatoires.json`) ouvrent la création.
 */
import type { Bouton, Element, Entite, Formulaire, Puce } from '../../../../../../src/hote/elements.ts';
import { bouton, choix, entite, jauge, jet, ligne, portrait, puce, type ZonesDuKit } from './elements.ts';
import type { Carac, Ecran, EtatDuKit } from './maquette.ts';

const ETAPES = ['Race', 'Carrière', 'Caractéristiques', 'Signe astral', 'Compétences de race', 'Compétences de carrière', 'Talents', 'Possessions', 'Identité', 'Présentation'];

/** La compagnie que le héros rejoint, aux zones de la création : chaque héros, son portrait et ce qu'il est. */
const COMPAGNIE: Entite[] = [entite('bjorn', 'Bjorn', [portrait('bjorn'), ligne('carriere', 'Chasseur')]), entite('mira', 'Mira', [portrait('mira'), ligne('carriere', 'Éclaireuse')])];

/** Ce qu'une page a retenu au registre du héros : sa rubrique, ce qu'elle retient, ses PX de création ou son gain en
 *  toutes lettres. */
type Acquis = { rubrique: string; valeur?: string; px?: number; gain?: string };
/** Ce que le héros d'exemple a retenu aux quatre premières étapes. */
const ACQUIS: Acquis[] = [
  { rubrique: 'Race', valeur: 'Humains (Reiklander)', px: 20 },
  { rubrique: 'Carrière · Courtisans', valeur: 'Artiste', px: 50 },
  { rubrique: 'Caractéristiques', valeur: 'Jets gardés', px: 50 },
  { rubrique: 'Signe astral', valeur: 'Le Trait du Peintre', px: 25 },
];
/** Ce que les deux pages des Compétences retiennent, chacune la sienne. */
const COMPETENCES_PAR_PAGE: Acquis[] = [{ rubrique: 'Compétences de race', valeur: 'Six augmentées' }, { rubrique: 'Compétences de carrière', valeur: 'Huit augmentées' }];
const TALENTS: Acquis = { rubrique: 'Talents', valeur: 'Six acquis' };
const POSSESSIONS: Acquis = { rubrique: 'Possessions', valeur: 'Sept, et 7/– en bourse' };
/* ───────── la présentation, aux zones de la création du kit (`GABARITS.parcours`, `hotes/kit/creation.ts`) ───────── */
/** Une Compétence du héros présenté : sa Caractéristique, son nom nu, sa spécialisation, la valeur de son Test. */
const competence = ([nom, precision, valeur]: [string, string | null, number], k: number): Puce =>
  ({ ...puce(`competence/${k}`, precision ? `${nom} (${precision})` : nom, String(valeur)), page: entite(nom, nom, precision ? [puce('specialisation', precision, null)] : []) });
/** Le héros présenté, achevé : son état civil, son physique, ses Blessures, ses réserves, son profil, ses Compétences, ses
 *  Talents. */
const ASTRID: Element[] = [
  puce('espece', 'Humains (Reiklander)', null), puce('carriere', 'Artiste Apprentie', null), puce('classe', 'Courtisans', null),
  puce('signe', 'Signe astral', 'Le Trait du Peintre'), puce('statut', 'Statut', 'Argent 1'), puce('bourse', 'Bourse', '7/–'),
  puce('age', 'Âge', '23 ans'), puce('taille', 'Taille', '172 cm'), puce('yeux', 'Yeux', 'Marron'), puce('cheveux', 'Cheveux', 'Brun foncé'),
  jauge('blessures', 'Blessures', 10, 10),
  ...([['fate', 'Destin', 'ressource/destin', 3], ['fortune', 'Chance', 'interface/etoile', 4], ['resilience', 'Résilience', 'ressource/resilience', 3], ['resolve', 'Détermination', 'melee/poing', 3]] as const)
    .map(([id, nom, icone, n]) => ({ ...puce(`reserve/${id}`, nom, String(n)), icone })),
  ...([['profil/m', 'M', 4], ['carac/CC', 'CC', 28], ['carac/CT', 'CT', 30], ['carac/F', 'F', 27], ['carac/E', 'E', 33], ['carac/I', 'I', 41], ['carac/Ag', 'Ag', 32],
    ['carac/Dex', 'Dex', 39], ['carac/Int', 'Int', 37], ['carac/FM', 'FM', 29], ['carac/Soc', 'Soc', 35], ['profil/b', 'B', 10]] as const).map(([id, c, n]) => puce(id, c, String(n))),
  ...([['Art', 'Peinture', 49], ['Calme', null, 37], ['Charme', null, 40], ['Discrétion', 'Urbaine', 37], ['Évaluation', null, 47], ['Langue', 'Bretonnien', 40],
    ['Marchandage', null, 38], ['Perception', null, 46], ['Ragot', null, 45], ['Résistance', null, 36], ['Résistance à l\'alcool', null, 35]] as [string, string | null, number][]).map(competence),
  ...['Artiste (Peinture)', 'Chanceux', 'Destinée', 'Infatigable', 'Perspicace', 'Vivacité'].map((nom, k) => puce(`talent/${k}`, nom, null)),
];
/** Les éléments de la présentation : le nom du héros, son espèce, sa carrière, ses PX de création ; sa Motivation. */
const presentation = (): Element[] => [
  puce('nom', 'Astrid Altdorfer', null), puce('espece', 'Humains (Reiklander)', null), puce('carriere', 'Artiste', null), puce('px', 'PX de création', '145'),
  puce('motivation', 'Motivation', 'Perfectionner mon art'),
];

/* ───────── les Caractéristiques, aux zones de la création du kit (`GABARITS.parcours`, `hotes/kit/creation.ts`) ───────── */
const NOMS: [Carac, string][] = [['CC', 'Capacité de Combat'], ['CT', 'Capacité de Tir'], ['F', 'Force'], ['E', 'Endurance'], ['I', 'Initiative'], ['Ag', 'Agilité'], ['Dex', 'Dextérité'], ['Int', 'Intelligence'], ['FM', 'Force Mentale'], ['Soc', 'Sociabilité']];
/** Les pages de la création, par leur id, dans l'ordre des étapes. */
const PAGES = ['species', 'career', 'chars', 'star', 'skills.race', 'skills.career', 'skills.talents', 'trappings', 'details', 'presentation'];
/** Les dix 2d10 tirés, dans l'ordre du profil. */
const JETS = [11, 8, 7, 13, 14, 10, 16, 12, 9, 15];
const AUGMENTATIONS: Partial<Record<Carac, number>> = { F: 0, I: 2, Dex: 3 };
const HUMAINS = 20;
const BORNES = { min: 4, max: 18 };
type Methode = 'garder' | 'reassigner' | 'points';
const METHODES: { id: Methode; nom: string; px?: number }[] = [{ id: 'garder', nom: 'Garder les jets', px: 50 }, { id: 'reassigner', nom: 'Réassigner les jets', px: 25 }, { id: 'points', nom: 'Répartir 100 points' }];
const DEXTERITE = 'Elle indique votre capacité à accomplir des tâches manuelles délicates telles que jouer d\'un instrument de musique ou confectionner habilement des objets. Elle vous aide aussi pour les tours de passe-passe ou pour faire les poches.';
const FAITS = [puce('fait/blessures', 'Blessures', 'BF + (2 × BE) + BFM'), puce('fait/reserves', 'Chance, Détermination', 'Destin, Résilience')];
const PLUS_RIEN = 'Plus rien à répartir.';
const pluriel = (n: number, mot: string) => `${n} ${mot}${n > 1 ? 's' : ''}`;

/** Un geste de la création, sans commande à jouer. */
const geste = (id: string, libelle: string, refus: string | null = null, presse = false): Bouton => bouton(id, libelle, { type: id, args: [] }, presse, refus);
/** Les PX d'un gain, en puce de gain. */
const gainDePx = (valeur: string) => puce('gain/px', 'PX de création', valeur);
/** Un compteur de `0` à `sur`, `n` pressé, chaque pas au-delà de ce qu'il reste refusé, sa page. */
const compteur = (id: string, n: number, sur: number, reste: number, page: Entite) =>
  ({ ...choix(id, page.nom, Array.from({ length: sur + 1 }, (_, k) => geste(`${id}/${k}`, String(k), k > n + reste ? PLUS_RIEN : null, k === n))), page });

/** Les éléments du choix des Caractéristiques à la méthode `methode`, chaque Caractéristique portant `porte`. */
function caracteristiques(methode: Methode, porte: number[]): Element[] {
  const points = methode === 'points';
  const reste = 100 - porte.reduce((a, b) => a + b, 0);
  const valeurs = new Map(NOMS.map(([c], k) => [c, porte[k] + HUMAINS + (AUGMENTATIONS[c] ?? 0)]));
  const valeur = (c: Carac) => valeurs.get(c)!;
  const bonus = (c: Carac) => Math.floor(valeur(c) / 10);
  const page = (c: Carac, nom: string, k: number) => {
    const sous = `${points ? `${porte[k]} points` : `${porte[k]} aux dés`} + ${HUMAINS} des Humains + ${pluriel(AUGMENTATIONS[c] ?? 0, 'Augmentation')}`;
    return entite(`carac/${c}`, nom, [
      points ? puce('points', `${porte[k]} points`, String(porte[k])) : puce('de', `${porte[k]} aux dés`, String(porte[k])),
      puce('valeur', c, String(valeur(c))), ligne('sous', sous),
      ...(points ? [ligne('bornes', `De ${BORNES.min} à ${BORNES.max} points par Caractéristique.`), jauge('reste', 'À répartir', reste, 100)] : []),
      ...(c === 'Dex' ? [ligne('texte', DEXTERITE)] : []), ...FAITS,
    ]);
  };
  const carac = ([c, nom]: [Carac, string], k: number): Element => {
    const p = page(c, nom, k);
    if (methode === 'garder') return { ...puce(`carac/${c}`, c, String(valeur(c))), page: p };
    if (methode === 'reassigner') {
      return { ...choix(`carac/${c}`, c, JETS.map((de, i) => ({ ...geste(`carac/${c}/${i}`, String(de), null, de === porte[k]), page: entite('jet', String(de), [puce('carac', NOMS[porte.indexOf(de)][0], null)]) }))), page: p };
    }
    return { ...choix(`carac/${c}`, c, Array.from({ length: BORNES.max - BORNES.min + 1 }, (_, i) => BORNES.min + i).map((n) => geste(`carac/${c}/${n}`, String(n), n > porte[k] + reste ? PLUS_RIEN : null, n === porte[k])), 'liste'), page: p };
  };
  const fixe = (c: Carac, nom: string, v: number, origine: string) => ({ ...puce(`carac/${c}`, c, String(v)), page: entite(`carac/${c}`, nom, [puce('origine', origine, null), puce('valeur', c, String(v)), ...FAITS]) });
  const augmentation = (c: Carac) => compteur(`augmentation/${c}`, AUGMENTATIONS[c]!, 5, 0,
    entite(`augmentation/${c}`, NOMS.find(([x]) => x === c)![1], [puce('carac', c, null), puce('valeur', c, String(valeur(c))), jauge('reste', 'À répartir', 0, 5), ligne('note', 'Artiste Apprentie')]));
  const reserve = (id: string, nom: string, n: number) => compteur(id, n, 3, 0, entite(id, nom, [puce('valeur', nom, '3'), jauge('reste', 'À répartir', 0, 3), ligne('note', 'Humains : 2 et 1')]));
  return [
    choix('methode', 'Méthode', METHODES.map((m) => ({ ...geste(`methode/${m.id}`, m.nom, null, m.id === methode), page: entite('methode', m.nom, m.px ? [gainDePx(`+${m.px} PX`)] : []) }))),
    ...(points ? [] : [{ ...geste('tirage', 'Relancer les dix 2d10'), page: entite('tirage', 'Relancer les dix 2d10', [gainDePx('sans PX')]) }]),
    fixe('M', 'Mouvement', 4, 'Humains'), ...NOMS.map(carac), fixe('B', 'Blessures', bonus('F') + 2 * bonus('E') + bonus('FM'), 'calculé'),
    ...(['F', 'I', 'Dex'] as Carac[]).map(augmentation),
    reserve('destin', 'Destin', 1), reserve('resilience', 'Résilience', 2),
  ];
}

/** Un acquis du héros en création à la page `page` : sa rubrique, ce qu'il retient, ses PX. */
const acquisALaPage = (page: string, a: Acquis) => entite(`acquis/${page}`, a.rubrique, [
  ...(a.valeur ? [puce('valeur', a.valeur, null)] : []), ...(a.px ? [gainDePx(`+${a.px} PX`)] : []), ...(a.gain ? [puce('gain/carriere', a.rubrique, a.gain)] : []),
]);

/** L'état `nom` de la page `page` de la création : ses éléments `corps`, l'élément `pressee` ouvert, ce que le héros a
 *  acquis à chaque page jusqu'à elle (`acquis`) et la somme de ses PX ; `refus`, celui de la suivante, lu au survol, sinon
 *  celui du bouton `survol` ; `pages`, celles de la création et leurs noms quand l'espèce en ajoute ; `compagnie`, celle
 *  que le héros rejoint ; `heros`, son id, son nom et ce qu'il porte d'autre ; `avance`, le geste qui avance ; `avis`, le
 *  refus que l'hôte dit ; `fenetre`, les zones de la fenêtre qui tient la main. */
const pageDeLaCreation = (nom: string, page: string, corps: Element[], acquis: Acquis[], pressee: string,
  { refus, survol = refus && 'suivante', pages = PAGES, etapes = ETAPES, compagnie = COMPAGNIE, heros = entite('heros', 'Nouveau héros', []), avance = geste('suivante', 'Suivant', refus ?? null), avis, fenetre = {} }:
  { refus?: string; survol?: string; pages?: string[]; etapes?: string[]; compagnie?: Entite[]; heros?: Entite; avance?: Bouton; avis?: string; fenetre?: Partial<ZonesDuKit<'parcours'>> } = {}): EtatDuKit<'parcours', 'fiche'> => {
  const rang = pages.indexOf(page);
  return {
    nom, gabarit: 'fiche', kit: 'parcours', tenue: { pressee, ...(avis ? { avis } : {}) }, ...(survol ? { survol } : {}),
    zones: {
      'fenetre.titre': [], 'fenetre.etape': [], 'fenetre.corps': [], 'fenetre.reglages': [], 'fenetre.gestes': [], ...fenetre,
      'creation.titre': [{ ...ligne('page', `${etapes[rang]} (${rang + 1}/${pages.length})`), etapes: pages.map((p, k) => geste(p, etapes[k], null, p === page)) }],
      'creation.corps': corps,
      'creation.gestes': [...(rang ? [geste('precedente', 'Précédent')] : []), avance],
      'groupe.gestes': [{ ...geste('creer', 'Nouveau héros'), page: entite(heros.id, heros.nom, [
        puce('px', 'PX de création', String(acquis.reduce((n, a) => n + (a.px ?? 0), 0))), ...acquis.map((a, k) => acquisALaPage(pages[k], a)), ...heros.elements]) }],
      'groupe.heros': compagnie,
    },
  };
};

/** L'état `nom` de la page des Caractéristiques à la méthode `methode` : chaque Caractéristique porte `porte`, la page
 *  retient `retenu` ; `refus`, celui de la suivante, lu au survol ; `pressee`, la Caractéristique ouverte. */
const pageDesCaracteristiques = (nom: string, methode: Methode, porte: number[], retenu: Acquis, refus?: string, pressee = 'carac/Dex'): EtatDuKit<'parcours', 'fiche'> =>
  pageDeLaCreation(nom, 'chars', caracteristiques(methode, porte), [...ACQUIS.slice(0, 2), retenu], pressee, { refus });

/* ───────── le signe astral, aux zones de la création du kit ───────── */
const SIGNES = ['Wymund l\'Anachorète', 'La Grande Croix', 'Le Trait du Peintre', 'Gnuthus le Buffle', 'Dragomas le Dragon', 'Le Crépuscule', 'Le Fourreau de Grungni', 'Mammit le Sage', 'Mummit le Fou', 'Les Deux Bœufs',
  'Le Danseur', 'Le Tambour', 'Le Flûtiste', 'Vobist le Pâle', 'La Charrette Brisée', 'La Chèvre Sauvage', 'Le Chaudron de Rhya', 'Cackelfax le Coq', 'La Scie à Os', 'L\'Étoile du Sorcier'];
const TENU = 'Le Trait du Peintre';
/** La plage de chaque signe au d100 du Tableau des Signes astrologiques. ADE II 03 l.42-63 */
const PLAGE_DU_SIGNE = (k: number) => `${String(5 * k + 1).padStart(2, '0')}–${k === 19 ? '00' : String(5 * k + 5).padStart(2, '0')}`;
const VARIANTES = [['1-3', 'Sixième sens'], ['4-6', 'Seconde vue'], ['7-9', 'Magie mineure'], ['10', 'Sorcier !']];
/** Les éléments de la page du signe astral : le signe tiré au d100 et la table du d10 de l'Étoile du Sorcier, refusée hors
 *  d'elle ; la liste des signes, le gardé et ses PX ; le signe ouvert (sa constellation, son ciel, ses faits, ses attributs
 *  de départ, son texte). */
const signe = (): Element[] => [
  { ...jet('tirage', { libelle: 'Signe au d100', resultat: '13' }), page: entite('tirage', 'Signe au d100', [
    ligne('note', 'Le signe gardé tel que le dé l’a tiré vaut ses PX.'),
    { ...choix('variantes', 'Variante au d10', VARIANTES.map(([d10, nom]) => ({ ...geste(`variantes/${nom}`, nom, 'Le dé n’a pas tiré l’Étoile du Sorcier.'), page: entite('variante', nom, [puce('plage', 'd10', d10)]) }))),
      page: entite('variantes', 'L’Étoile du Sorcier', [ligne('note', 'l’Étoile du Sorcier seule')]) },
  ]) },
  choix('signe', 'Signe astral', SIGNES.map((x, k) => ({ ...geste(`signe/${x}`, x, null, x === TENU), page: entite('option', x, [...(x === TENU ? [gainDePx('+25 PX')] : []), puce('plage', 'd100', PLAGE_DU_SIGNE(k))]) })), 'liste'),
  { ...puce('signeChoisi', TENU, null), page: entite('signe', TENU, [
    ligne('constellation', 'Signe de la Précision'), { type: 'fond', id: 'ciel', fond: 'le-trait-du-peintre' },
    puce('classique', 'Nom classique', 'Verros'), puce('dates', 'Dates', '9 nachhexen – 28 nachhexen'), puce('apparence', 'Dans le ciel', 'un archer bandant son arc'),
    entite('attributs', 'Attributs de départ', [puce('attribut/CT', 'CT', '+2'), puce('attribut/Ag', 'Ag', '+2'), puce('attribut/CC', 'CC', '−3', null, 'alerte')]),
    ligne('texte', 'Les natifs du Trait du Peintre sont faits pour devenir poètes, peintres, sculpteurs... Des artistes de toutes sortes. Ils créent de la beauté partout où ils vont, et même ceux qui, au gré des aléas de l\'existence, ne se retrouvent pas à exercer dans un domaine artistique, trouvent le moyen de faire de l\'œuvre de leur vie une sorte d\'art.'),
  ]) },
];

/* ───────── les Compétences, aux zones de la création du kit ───────── */
/** Une Compétence d'exemple : sa Caractéristique et sa valeur, son nom, sa spécialisation. */
type Competence = { carac: Carac; base: number; nom: string; precision?: string };
/** La page d'une Compétence `c` d'id `id` : sa Caractéristique, sa spécialisation, son Test `test`, ses points d'espèce
 *  `espece`, la note de la page `note`, puis `suite`. */
const pageDeLaCompetence = (id: string, c: Competence, test: number, note: string, suite: Element[], espece = 0) => entite(id, c.nom, [
  puce('carac', c.carac, String(c.base), NOMS.find(([x]) => x === c.carac)![1]), ...(c.precision ? [puce('specialisation', c.precision, null)] : []),
  puce('test', 'Test', String(test)), ...(espece ? [puce('espece', `+${espece}`, null)] : []), ligne('note', note), ...suite,
]);
const RACE = 'Humains (Reiklander)';
/** Les paliers de l'espèce, du plus fort : ce qui en est pris, sur combien. */
const PALIERS_DE_RACE = [{ n: 5, pris: 3, quota: 3 }, { n: 3, pris: 2, quota: 3 }];
const COMPETENCES_DE_RACE: (Competence & { palier: number })[] = [
  { carac: 'FM', base: 29, nom: 'Calme', palier: 3 }, { carac: 'Soc', base: 35, nom: 'Charme', palier: 5 }, { carac: 'Soc', base: 35, nom: 'Commandement', palier: 0 },
  { carac: 'CC', base: 28, nom: 'Corps à corps', precision: 'Base', palier: 0 }, { carac: 'Int', base: 37, nom: 'Évaluation', palier: 5 },
  { carac: 'Int', base: 37, nom: 'Langue', precision: 'Bretonnien', palier: 0 }, { carac: 'Int', base: 37, nom: 'Langue', precision: 'Wastelander', palier: 0 },
  { carac: 'Soc', base: 35, nom: 'Marchandage', palier: 3 }, { carac: 'CT', base: 30, nom: 'Projectiles', precision: 'Arc', palier: 0 }, { carac: 'Soc', base: 35, nom: 'Ragot', palier: 5 },
  { carac: 'Int', base: 37, nom: 'Savoir', precision: 'Reikland', palier: 0 }, { carac: 'Int', base: 37, nom: 'Soin aux animaux', palier: 0 }];
/** Les éléments de la page des Compétences de race : le geste de la répartition par défaut, chaque Compétence au palier
 *  pris, un palier épuisé refusé. */
const competencesDeRace = (): Element[] => [
  geste('defaut', 'Répartition par défaut'),
  ...COMPETENCES_DE_RACE.map((c, i) => {
    const plein = (n: number) => PALIERS_DE_RACE.some((p) => p.n === n && p.pris === p.quota);
    const palier = (n: number) => ({ ...geste(`palier/${i}/${n}`, n ? `+${n}` : '0', n !== c.palier && plein(n) ? PLUS_RIEN : null, n === c.palier), page: entite(`palier/${n}`, n ? `+${n}` : '0', []) });
    const nom = c.precision ? `${c.nom} (${c.precision})` : c.nom;
    return { ...choix(`palier/${i}`, nom, [0, 3, 5].map(palier)), page: pageDeLaCompetence(`palier/${i}`, c, c.base + c.palier, RACE, PALIERS_DE_RACE.map((p) => jauge(`palier/${p.n}`, `+${p.n}`, p.pris, p.quota))) };
  }),
];

const NIVEAU = 'Artiste Apprentie';
const COMPETENCES_DE_CARRIERE: (Competence & { augmentations: number; race: number })[] = [
  { carac: 'Dex', base: 39, nom: 'Art', precision: 'Peinture', augmentations: 10, race: 0 }, { carac: 'FM', base: 29, nom: 'Calme', augmentations: 4, race: 3 },
  { carac: 'Ag', base: 32, nom: 'Discrétion', precision: 'Urbaine', augmentations: 2, race: 0 }, { carac: 'Int', base: 37, nom: 'Évaluation', augmentations: 5, race: 5 },
  { carac: 'I', base: 41, nom: 'Perception', augmentations: 5, race: 0 }, { carac: 'Soc', base: 35, nom: 'Ragot', augmentations: 4, race: 5 },
  { carac: 'E', base: 33, nom: 'Résistance', augmentations: 2, race: 0 }, { carac: 'E', base: 33, nom: 'Résistance à l\'alcool', augmentations: 2, race: 0 }];
const RESTE_DE_CARRIERE = 6;
const SPECIALISATIONS_D_ART = ['Calligraphie', 'Cartographie', 'Écriture', 'Gravure', 'Icones', 'Mosaïque', 'Peinture', 'Sculpture', 'Tatouage', 'Tissage', 'Boucherie', 'Rédaction', 'Dessin'];
const TEXTE_D_ART = ['Créez des œuvres d\'art avec le moyen d\'expression de votre choix.', 'Ne pas avoir accès aux Outils de la profession appropriés entraînera une pénalité à vos Tests. Le DR obtenu détermine la qualité de l\'œuvre finale.'];
/** Les éléments de la page des Compétences de carrière : le geste de la répartition simple, chaque Compétence en
 *  compteur de ses Augmentations, sa page (ce qu'il reste à répartir, son Test, son plafond, les points d'espèce hors du
 *  barème ; celle d'Art, ses spécialisations et son texte). */
const competencesDeCarriere = (): Element[] => [
  geste('defaut', 'Répartition simple'),
  ...COMPETENCES_DE_CARRIERE.map((c, i) => {
    const id = `competence/${i}`;
    const art = c.precision === 'Peinture';
    const page = pageDeLaCompetence(id, c, c.base + c.augmentations + c.race, NIVEAU, [
      jauge('reste', 'À répartir', RESTE_DE_CARRIERE, 40), ligne('sous', `${NOMS.find(([x]) => x === c.carac)![1]} ${c.base}, ${pluriel(c.augmentations, 'Augmentation')}`),
      ligne('plafond', '10 Augmentations au plus par Compétence.'), puce('horsDuPlafond', '+5', 'Augmentations de race : acquises, hors des 40 et des 10.'),
      ...(art ? [{ ...choix('specialisations', 'Spécialisation d’Art', SPECIALISATIONS_D_ART.map((x, k) => geste(`specialisations/${k}`, x, null, x === c.precision))) }, ...TEXTE_D_ART.map((x, k) => ligne(`texte/${k}`, x))] : []),
    ], c.race);
    return compteur(id, c.augmentations, 10, RESTE_DE_CARRIERE, page);
  }),
];

/* ───────── les Talents, aux zones de la création du kit ───────── */
const MINEURS = ['Alerte', 'Amitié animale', 'Bruits', 'Choc', 'Conservation', 'Coup de vent', 'Créer un petit animal', 'Drain', 'Éblouissant', 'En catimini', 'Feux follets', 'Flamme magique', 'Fléchette', 'Lumière', 'Murmures', 'Pas léger', 'Protection contre la pluie', 'Purification de l\'eau', 'Putréfaction', 'Repères', 'Secousse', 'Serrure ouverte', 'Sommeil', 'Source', 'Tendre l\'oreille'];
const RETENUS = ['Fléchette', 'Lumière', 'Sommeil'];
/** Un Talent d'exemple : son nom, sa spécialisation, le jet qui l'a tiré, la note de sa page, son Maxi, ses Tests, sa
 *  description ; en option, son pictogramme, s'il est choisi, sa raison de refus. */
type Talent = { nom: string; precision?: string; de?: number; note?: string; maxi?: string; tests?: string; texte?: string; icone?: string; choisi?: true; refus?: string };
/** La page d'id `id` du Talent `t` (`pageDuTalent`, `src/hote/creation.ts`). */
const pageDuTalent = (id: string, t: Talent) => entite(id, t.nom, [
  ...(t.precision ? [puce('specialisation', t.precision, null)] : []), ...(t.de ? [puce('de', 'd100', String(t.de))] : []), ...(t.note ? [ligne('note', t.note)] : []),
  ...(t.maxi ? [puce('maxi', 'Maxi', t.maxi)] : []), ...(t.tests ? [puce('tests', 'Tests', t.tests)] : []), ...(t.texte ? [ligne('texte/0', t.texte)] : []),
]);
/** Le libellé d'un Talent, sa spécialisation entre parenthèses. */
const libelleDuTalent = (t: Talent) => (t.precision ? `${t.nom} (${t.precision})` : t.nom);
/** Un Talent tiré au d100 : son état, sa page ; sa relance, son utilisation, parmi `utilisations`. */
type Tire = Talent & { etat?: string; relance?: string; utilisation?: true; utilisations?: string[] };
const tire = (t: Tire, i: number): Element[] => [
  { ...puce(`tire/${i}`, libelleDuTalent(t), t.etat ?? null), page: pageDuTalent(`tire/${i}`, t) },
  ...(t.relance ? [geste(`relance/${i}`, t.relance)] : []),
  ...(t.utilisation ? [choix(`utilisation/${i}`, `Utilisation de ${t.nom}`, (t.utilisations ?? ['Peinture', 'Sculpture']).map((u, k) => geste(`utilisation/${i}/${k}`, u, null, u === t.precision)))] : []),
];
const INFATIGABLE: Talent = { nom: 'Infatigable', icone: 'melee/poing', note: NIVEAU, maxi: 'Bonus de Force', tests: 'Ramer et Natation', choisi: true,
  texte: 'Vous avez l\'échine solide, rompue au dur labeur. Vous pouvez ajouter vos Niveaux d\'Infatigable à votre DR dans tous les Tests opposés de Force et vous pouvez porter un nombre de Points supplémentaires d\'Encombrement équivalent à votre Niveau d\'Infatigable.' };
const MAGIE_MINEURE: Talent = { nom: 'Magie mineure', note: 'Sorcière novice', choisi: true,
  texte: 'Quand vous prenez ce Talent, vous pratiquez, et mémorisez de façon permanente, un nombre de Sorts égal à votre Bonus de Force Mentale.' };
const ARTISTE_PEINTRE: Tire = { de: 15, nom: 'Artiste', precision: 'Peinture', utilisation: true };
const UTILISATIONS_D_ARTISTE = ['Calligraphie', 'Cartographie', 'Écriture', 'Gravure', 'Icones', 'Mosaïque', 'Peinture', 'Sculpture', 'Tatouage', 'Tissage'];
/** L'Artiste tiré dont l'utilisation reste à préciser, sa page entière. */
const ARTISTE_A_PRECISER: Tire = { de: 15, nom: 'Artiste', utilisation: true, utilisations: UTILISATIONS_D_ARTISTE, note: RACE, maxi: 'Bonus de Dextérité', tests: 'Art (Au choix)',
  texte: 'Vous possédez un talent naturel pour l\'art, et vous pouvez produire des dessins précis avec un peu de temps et le support approprié. Cette capacité offre plusieurs usages dans le jeu, allant de la création d\'avis de recherche à l\'illustration de journaux spécialisés, et présente des Avantages spécifiques déterminés par le MJ. Ajoutez également Art (Au choix) à n\'importe quelle Carrière que vous entamez ; si c\'est déjà inclus dans la Carrière, vous pouvez à la place acheter la Compétence pour 5 PX de moins par Augmentation.' };
/** Les éléments de la page des Talents : l'acquis de la race, son choix, les trois tirés (`premier`, `deuxieme` au
 *  milieu), le Talent de carrière d'une Artiste, ou d'une Sorcière et les sorts de Magie mineure qu'il inclut. */
const talents = (deuxieme: Tire, sorciere: boolean, premier = ARTISTE_PEINTRE): Element[] => {
  const carriere: Talent[] = sorciere
    ? [{ nom: 'Harmonisation aethyrique' }, { nom: 'Lire/Écrire' }, MAGIE_MINEURE, { nom: 'Seconde vue' }]
    : [{ nom: 'Artiste', precision: 'Au choix' }, INFATIGABLE, { nom: 'Persévérant' }, { nom: 'Vivacité', refus: 'Maxi atteint' }];
  return [
    { ...puce('acquis/0', 'Destinée', null), page: pageDuTalent('acquis/0', { nom: 'Destinée' }) },
    choix('option/0', 'Affable ou Perspicace', ['Affable', 'Perspicace'].map((n, k) => geste(`option/0/${k}`, n, null, k === 1))),
    ...[premier, deuxieme, { de: 99, nom: 'Vivacité' }].flatMap(tire),
    choix('talentDeCarriere', 'Talent de carrière', carriere.map((t, k) => ({ ...geste(`talentDeCarriere/${k}`, libelleDuTalent(t), t.refus ?? null, !!t.choisi), ...(t.icone ? { icone: t.icone } : {}), page: pageDuTalent('talent', t) }))),
    ...(sorciere
      ? [{ ...choix('sorts', 'Magie mineure (3 sorts)', MINEURS.map((m, k) => geste(`sorts/${k}`, m, RETENUS.includes(m) ? null : PLUS_RIEN, RETENUS.includes(m))), 'liste'), page: entite('sorts', 'Magie mineure (3 sorts)', [jauge('reste', 'À répartir', 0, 3)]) }]
      : []),
  ];
};
/** L'état `nom` de la page des Talents, `deuxieme` tiré au milieu ; d'une Sorcière, `sorciere`. La raison de refus
 *  lue au survol : Vivacité au Maxi, ou le dernier sort que le quota ferme ; `ouvert`, le premier tiré, pressé et ouvert au
 *  détail, et le refus de la suivante. */
const pageDesTalents = (nom: string, deuxieme: Tire, sorciere: boolean, ouvert?: { premier: Tire; pressee: string; refus: string }): EtatDuKit<'parcours', 'fiche'> => pageDeLaCreation(nom, 'skills.talents', talents(deuxieme, sorciere, ouvert?.premier),
  [...(sorciere ? [ACQUIS[0], { rubrique: 'Carrière · Lettrés', valeur: 'Sorcière', px: 50 }, ...ACQUIS.slice(2)] : ACQUIS), ...COMPETENCES_PAR_PAGE, TALENTS], ouvert?.pressee ?? 'talentDeCarriere',
  ouvert ? { refus: ouvert.refus } : { survol: sorciere ? `sorts/${MINEURS.length - 1}` : 'talentDeCarriere/3' });

/* ───────── les possessions, aux zones de la création du kit ───────── */
/** Un objet d'exemple : son id (le dessin de sa vignette), son nom, sa spécialisation, sa note. */
type Objet = { id: string; nom: string; precision?: string; note?: string };
/** L'objet `o` d'id `id` en puce, sa note à sa valeur ; sa page, sa spécialisation et sa vignette. */
const objet = (id: string, o: Objet) => ({ ...puce(id, o.nom, o.note ?? null), page: entite(id, o.nom, [...(o.precision ? [puce('specialisation', o.precision, null)] : []), { type: 'fond', id: 'vignette', fond: o.id }]) } as Element);
/** L'option choisie du choix du niveau, son pictogramme ; sa page : sa spécialisation, ce qu'elle est, son prix, sa vignette. */
const PINCEAU = { ...geste('dotation/6/0', 'Pinceau (brosse)', null, true), icone: 'objet/palette',
  page: entite('option', 'Pinceau', [puce('specialisation', 'brosse', null), ligne('sous', 'Outils et nécessaires · Encombrement 0'), puce('prix', 'Prix', '4/–'), { type: 'fond', id: 'vignette', fond: 'pinceau' }]) };
const COURTISANS: Objet[] = [{ id: 'vetements', nom: 'Vêtements', precision: 'costume luxueux', note: 'Raffiné' }, { id: 'dague', nom: 'Dague' }, { id: 'bourse', nom: 'Bourse' }, { id: 'pince-a-epiler', nom: 'Pince à épiler' }, { id: 'cure-oreille', nom: 'Cure-oreille', note: '× 2' }, { id: 'peigne', nom: 'Peigne' }];
/** Les éléments de la page des possessions : la bourse tirée (son dé, le Statut et sa formule), le choix du niveau, la
 *  dotation de la classe et celle du niveau, le bagage (chaque objet à sa vignette, le choisi). */
const possessions = (): Element[] => [
  { ...jet('bourse', { libelle: 'Bourse', resultat: '7/–' }), page: entite('bourse', 'Bourse', [puce('de', 'd10', '7'), puce('statut', 'Statut', 'Argent 1'), ligne('formule', '1d10 pistoles d\'argent × Standing')]) },
  { ...choix('dotation/6', 'Au choix', [PINCEAU, ...['Ciseau', 'Plume d\'oie'].map((n, k) => ({ ...geste(`dotation/6/${k + 1}`, n), page: entite('option', n, []) }))]), page: entite('dotation/6', 'Au choix', [ligne('note', NIVEAU)]) },
  { ...puce('dotations/0', 'Dotation des Courtisans', null), page: entite('dotations/0', 'Dotation des Courtisans', COURTISANS.map((o, k) => objet(`objet/${k}`, o))) },
  { ...puce('dotations/1', 'Dotation de l\'Artiste Apprentie', null), page: entite('dotations/1', 'Dotation de l\'Artiste Apprentie', [PINCEAU]) },
  { ...puce('bagage', 'Le bagage', null), page: entite('bagage', 'Le bagage', [
    ...COURTISANS.slice(0, 3).map((o, k) => objet(`objet/${k}`, o.id === 'bourse' ? { ...o, note: '7/–' } : { ...o, precision: undefined })), PINCEAU,
    ...COURTISANS.slice(3).map((o, k) => objet(`objet/${k + 4}`, o))]) },
];

/* ───────── l'identité, aux zones de la création du kit ───────── */
/** Une ligne écrite d'id `id`, sous la rubrique `libelle`, son texte ; en saisie, `focus`. */
const ecrit = (id: string, libelle: string, texte: string, focus = false): Formulaire => ({
  type: 'formulaire', id, libelle, verbe: 'renommer', focus, refus: null,
  champs: [{ type: 'saisieTexte', id: 'texte', nom: 'valeur', optionnel: false, ton: 'neutre', libelle, valeur: texte }],
});
/** Un trait du physique tiré : son nom, sa valeur ; sa page, le dé de sa table et son jet. */
const trait = (id: string, nom: string, valeur: string, de: string, n: number) => ({ ...puce(id, nom, valeur), page: entite(id, nom, [puce('de', de, String(n))]) });
/** Les Motivations au choix (`src/data/motivations.json`), la retenue pressée. */
const MOTIVATIONS = ['Amateur de sensations fortes', 'Connaissance', 'Curieux', 'Esprit brillant', 'Excellence', 'Explorer', 'Faire ses preuves', 'Perfectionner mon art', 'Perfectionniste', 'Protectrice', 'Protéger les faibles', 'Rebelle'];
/** Les éléments de la page de l'identité : le sexe, le tirage du nom et sa ligne écrite, le tirage du physique et chaque
 *  trait tiré ; la Motivation choisie, les Ambitions écrites ; `enSaisie`, l'id de la ligne qu'on écrit. */
const identite = (enSaisie?: string): Element[] => [
  choix('sexe', 'Sexe', ['Masculin', 'Féminin'].map((v, k) => geste(`sexe/${k}`, v, null, k === 1))),
  geste('nom', 'Nom aux dés'),
  ecrit('nomDuHeros', 'Nom', enSaisie === 'nomDuHeros' ? 'Astrid Alt' : 'Astrid Altdorfer', enSaisie === 'nomDuHeros'),
  geste('physique', 'Physique aux dés'),
  trait('age', 'Âge', '23 ans', '15 + d10', 8), trait('taille', 'Taille', '172 cm', '145 + 5d10', 27),
  trait('yeux', 'Yeux', 'Marron', '2d10', 16), trait('cheveux', 'Cheveux', 'Brun foncé', '2d10', 13),
  choix('motivation', 'Motivation', MOTIVATIONS.map((m) => geste(`motivation/${m}`, m, null, m === 'Perfectionner mon art')), 'liste'),
  ecrit('ambition/courte', 'Ambition à court terme', 'Trouver un mécène à Altdorf'),
  ecrit('ambition/longue', 'Ambition à long terme', 'Voir une de ses toiles au palais impérial'),
];
/** L'état civil du héros en création : son espèce, le Niveau de sa carrière et son emblème. */
const ETAT_CIVIL = [puce('espece', RACE, null), { ...puce('carriere', NIVEAU, null), icone: 'objet/palette' }];
/** Ce que le héros a retenu à chaque page avant l'identité. */
const AVANT_L_IDENTITE = [...ACQUIS, ...COMPETENCES_PAR_PAGE, TALENTS, POSSESSIONS];

/* ───────── la race, sa variante et la carrière, aux zones de la création du kit ───────── */
/** Une option nommée d'un choix : `n`, la pressée ; `plage`, la sienne au dé de la table qui la tire. */
const options = (id: string, libelle: string, noms: string[], n: number, plages: string[] = []) => choix(id, libelle, noms.map((x, k) => ({
  ...geste(`${id}/${k}`, x, null, k === n), ...(plages[k] ? { page: entite('option', x, [puce('plage', 'd100', plages[k])]) } : {}),
})), noms.length > 11 ? 'liste' : 'choix');
const RACES = ['Humains', 'Halflings', 'Nains', 'Hauts elfes', 'Elfes sylvains'];
const PLAGES_DES_RACES = ['01–90', '91–94', '95–98', '99', '00'];
const LIGNEES = { Humains: ['Reiklander', 'Altdorf — Rive Sud', 'Altdorf — Quartier Est', 'Altdorf — Hexxerbezrik', 'Altdorf — Docks', 'Middenheim', 'Middenland', 'Nordland', 'Tiléens', 'Bjornling Norse', 'Sarl Norse', 'Skaeling Norse'], Nains: ['Nains', 'Altdorf', 'Norse'] };
/** La page d'une race : ce qu'elle est, ses faits, ce que son profil porte, ses Talents, sa description. */
const pageDeLaRace = (nom: string, sous: string, faits: [string, string][], profil: [string, string][], talents: string[], textes: string[]) => entite('espece', nom, [
  ligne('sous', sous), ...faits.map(([l, v], k) => puce(`fait/${k}`, l, v)),
  entite('profil', 'Caractéristiques', profil.map(([c, v]) => puce(c, c, v))), entite('talents', 'Talents', talents.map((x, k) => puce(`talent/${k}`, x, null))),
  ...textes.map((x, k) => ligne(`texte/${k}`, x)),
]);
const DES_HUMAINS = pageDeLaRace('Humains (Reiklander)', 'Douze Compétences de race', [['Mouvement', '4'], ['Points supplémentaires', '3'], ['Destin', '2'], ['Résilience', '1']],
  [['Toutes', '2d10 + 20']], ['Destinée', 'Affable ou Perspicace', '3 Talents aléatoires'],
  ['Les humains constituent la race civilisée la plus répandue du Vieux Monde. Depuis les plaines des Royaumes estaliens aux provinces gelées de Kislev, les humains occupent chaque région du continent, et ils y prospèrent. Le plus grand et le plus puissant royaume humain est l\'Empire, une mosaïque de provinces puissantes couvertes de forêts apparemment sans fin. Situé au cœur de l\'Empire, le Reikland en est la région la plus riche et la plus cosmopolite.']);
const DES_NAINS = pageDeLaRace('Nains', 'Douze Compétences de race', [['Mouvement', '3'], ['Points supplémentaires', '2'], ['Destin', '0'], ['Résilience', '2']],
  [['CC', '+30'], ['E', '+30'], ['Dex', '+30'], ['FM', '+40'], ['Ag', '+10'], ['Soc', '+10'], ['Les autres', '+20']], ['Costaud', 'Déterminé ou Obstiné', 'Lire/Écrire ou Impitoyable', 'Résistance à la magie', 'Vision nocturne'],
  ['Les nains, ou Dawi, le nom qu\'ils se donnent – sont légendairement bourrus et têtus. Bien que la majorité vive dans de vastes constructions à flanc de montagne, connues sous le nom de « forteresses », la plupart des grandes villes et la capitale du Reikland abritent également des populations naines.']);
const TIRER_LA_RACE = { ...geste('tirage', 'Race au d100 (+20 PX)'), page: entite('tirage', 'Race au d100', [gainDePx('+20 PX')]) };
const RACE_TIREE = jet('tirage', { libelle: 'Race au d100', resultat: '14', detail: 'Humains (Reiklander)' });
/** Les éléments de la page de la race : le tirage ou le jet tombé, les races à leur plage, la lignée de la choisie, sa
 *  page et le gain de la tirée gardée. */
const race = (tirage: Element, choisie?: 'Humains' | 'Nains', gardee = false): Element[] => [
  tirage, options('famille', 'Race', RACES, choisie ? RACES.indexOf(choisie) : -1, PLAGES_DES_RACES),
  ...(choisie ? [options('lignee', 'Lignée', LIGNEES[choisie], 0), { ...puce('espece', choisie === 'Nains' ? 'Nains' : 'Humains (Reiklander)', null), page: choisie === 'Nains' ? DES_NAINS : DES_HUMAINS }] : []),
  ...(gardee ? [puce('px', 'PX de création', '+20 PX')] : []),
];

/** La fenêtre du d100 de la race, avant le dé : son titre, le jet à lancer et ce qu'il décide, le geste qui le lance. */
const DE_DE_LA_RACE: Partial<ZonesDuKit<'parcours'>> = {
  'fenetre.titre': [ligne('titre', 'Race')],
  'fenetre.corps': [jet('jets/0/0', { libelle: 'Tableau des Races aléatoires' }), ligne('enjeu', 'Un d100 sur le Tableau des Races aléatoires : la rangée atteinte est la race du personnage, et la garder telle quelle rapporte le gain du tirage accepté.', 'alerte')],
  'fenetre.gestes': [{ ...geste('lancer', 'Lancer le dé'), focus: true }],
};

const PAGES_DU_GOR = ['species', 'variante', ...PAGES.slice(1)];
const ETAPES_DU_GOR = ['Race', 'Variante', ...ETAPES.slice(1)];
const FACULTATIFS: [string, string][] = [['Aucune variante', ''], ['Armure 2', 'La créature est protégée par une armure ou une peau épaisse. Elle a Indice PA à toutes ses Localisations.'], ['Corruption (Mineure)', ''], ['Infecté', ''], ['Parasité', ''], ['Taille (Grande)', '']];
/** Les éléments de la page de la variante : le tirage, aucune ou chaque Facultatif offert, la page du choisi. */
const variante = (n: number): Element[] => [
  geste('tirage', 'Tirer la variante'), options('variante', 'Variante', FACULTATIFS.map(([x]) => x), n),
  { ...puce('varianteChoisie', FACULTATIFS[n][0], null), page: entite('varianteChoisie', FACULTATIFS[n][0], [ligne('sous', 'Trait facultatif des Gors'), ligne('texte/0', FACULTATIFS[n][1])]) },
];

const CLASSES = ['Citadins', 'Courtisans', 'Guerriers', 'Itinérants', 'Lettrés', 'Riverains', 'Roublards', 'Ruraux'];
/** La plage de chaque carrière au d100 de la table des humains. LDB 05 l.214-299 */
const PLAGES_DES_CARRIERES: Record<string, string> = {
  Agitateur: '01', Artisan: '02–03', Bourgeois: '04–06', Enquêteur: '07', Marchand: '08', Mendiant: '09–10', Milicien: '11', Ratier: '12–13',
  Artiste: '14', Conseiller: '15', Duelliste: '16', Émissaire: '17', Espion: '18', Intendant: '19', Noble: '20', Serviteur: '21–23',
  Soldat: '31–34',
  Batelier: '60–61', Contrebandier: '62', Débardeur: '63–64', 'Femme du fleuve': '65–67', Marin: '68–69', Naufrageur: '70', Nautonier: '71', 'Patrouilleur fluvial': '72–73',
};
const plagesDes = (noms: string[]) => noms.map((x) => PLAGES_DES_CARRIERES[x]);
const CARRIERES = { Courtisans: ['Artiste', 'Conseiller', 'Duelliste', 'Émissaire', 'Espion', 'Intendant', 'Noble', 'Serviteur'], Riverains: ['Batelier', 'Contrebandier', 'Débardeur', 'Femme du fleuve', 'Marin', 'Naufrageur', 'Nautonier', 'Patrouilleur fluvial'] };
const TEXTE_DE_L_ARTISTE = ['Vous possédez un talent artistique inné, un de ceux qui transcendent la vie de tous les jours et qui exaltent l\'âme d\'autrui.',
  'Les Artistes utilisent leurs talents – pour la peinture, la sculpture, l\'écriture ou autre – pour créer des œuvres d\'art raffinées. Souvent, ils débutent leur Carrière en tant qu\'Étudiants en Arts auprès d\'Artistes de renom, même si certains sont déjà de purs prodiges.'];
/** La page d'une carrière : sa Classe et son premier niveau, son Statut, les objets de sa dotation, ses Augmentations,
 *  ses Compétences, ses Talents, sa description. */
const pageDeLaCarriere = (nom: string, sous: string, statut: string, dotation: string[], augmentations: string[], competences: string[], talentsDuNiveau: string[], textes: string[]) => entite('carriereChoisie', nom, [
  ligne('sous', sous), puce('fait/statut', 'Statut', statut),
  entite('dotation', 'Dotation', dotation.map((x, k) => puce(`objet/${k}`, x, null))),
  entite('profil', 'Augmentations', augmentations.map((c) => puce(c, c, null))),
  entite('competences', 'Compétences', competences.map((x, k) => puce(`competence/${k}`, x, null))),
  entite('talents', 'Talents', talentsDuNiveau.map((x, k) => puce(`talent/${k}`, x, null))),
  ...textes.map((x, k) => ligne(`texte/${k}`, x)),
]);
const DE_L_ARTISTE = pageDeLaCarriere('Artiste', 'Courtisans · Artiste Apprentie', 'Argent 1', ['Pinceau, Ciseau ou Plume d\'oie'], ['F', 'I', 'Dex'],
  ['Art', 'Calme', 'Discrétion (Urbaine)', 'Évaluation', 'Perception', 'Ragot', 'Résistance', 'Résistance à l\'alcool'], ['Artiste', 'Infatigable', 'Persévérant', 'Vivacité'], TEXTE_DE_L_ARTISTE);
const DU_CONTREBANDIER = pageDeLaCarriere('Contrebandier', 'Riverains · Coureuse de rivières', 'Bronze 2', ['Grand sac', 'Masque ou Écharpe', 'Boîte à amadou', 'Lampe-tempête', 'Huile de lampe'], ['Ag', 'Dex', 'FM'],
  ['Athlétisme', 'Calme', 'Discrétion', 'Natation', 'Ramer', 'Résistance à l\'alcool', 'Subornation', 'Voile'], ['Bon marcheur (Marécages)', 'Criminel', 'Infatigable', 'Pêcheur'],
  ['Vous faites de la contrebande de cargaisons, cherchant à éviter les taxes et esquiver les patrouilleurs fluviaux afin d\'encaisser le maximum de bénéfice.']);
/** Les éléments de la page de la carrière : le tirage, ou ses jets `jets`, leurs tirées (`tirees`, la `n`ᵉ choisie) et la
 *  relance `relance` ; les classes, les carrières de celle de la choisie ; ce qui ouvre le choix ; la page de la choisie. */
const carriere = (jets?: { resultat: string; tirees: string[]; relance: string }, classe?: keyof typeof CARRIERES, n = 0, page?: Entite): Element[] => [
  ...(jets
    ? [jet('tirage', { libelle: 'Carrière au d100', resultat: jets.resultat }), geste('relance', jets.relance), options('tirees', 'Tirées', jets.tirees, classe ? jets.tirees.indexOf(CARRIERES[classe][n]) : -1, plagesDes(jets.tirees))]
    : [{ ...geste('tirage', 'Carrière au d100 (+50 PX)'), page: entite('tirage', 'Carrière au d100', [gainDePx('+50 PX')]) }]),
  options('classe', 'Classe', CLASSES, classe ? CLASSES.indexOf(classe) : -1),
  ...(classe ? [options('carriere', 'Carrière', CARRIERES[classe], n, plagesDes(CARRIERES[classe]))] : []),
  geste('restrictions', 'Ignorer les restrictions de race'), geste('cotiers', 'Côtiers à la place des Riverains', jets ? 'Avant le premier jet de carrière.' : null),
  ...(page ? [{ ...puce('carriereChoisie', page.nom, null), page }] : []),
];
const TIREE = ACQUIS[0];

/* ───────── les données longues : un gain en toutes lettres, des dotations au choix, une prose à table, des noms longs ───────── */
/** Ce que la carrière tirée et les jets gardés rapportent, en toutes lettres. */
const GAINS_LONGS = { carriere: '2 dotations du niveau 2', garder: '+6 aux Caractéristiques de carrière', reassigner: '+3 aux Caractéristiques de carrière' };
const TEXTE_DE_L_AGITATEUR = ['*Charismatique et beau parleur, vous défendez votre cause face à l\'ordre établi.*',
  'Les Agitateurs font pression pour diverses causes politiques, en utilisant des affiches, en manifestant et en prenant la parole en public. Ils gagnent la sympathie et le soutien des populations les plus pauvres, mais doivent faire attention à ne pas attirer l\'attention des Sigmarites ou des nains, très conservateurs. Les Agitateurs les plus dangereux parviennent à mettre à mal l\'autorité de nobles, de villes, et même quelquefois de provinces entières. Les Pamphlétaires placardent des tracts sur les panneaux d\'affichage ou les distribuent sur les places de marché.',
  'Les Agitateurs religieux parviennent à gagner leur vie en étant prêcheurs de rue, recevant l\'aumône de la part des fidèles les plus pieux et attirent des disciples en la personne des flagellants et des fanatiques. Les Agitateurs qui survivent assez longtemps pour devenir Démagogues sont la plupart du temps soutenus par des alliés qui restent dans l\'ombre et qui cherchent à imposer un changement aux motivations, souvent connues d\'eux seuls.'];
const DE_L_AGITATEUR = pageDeLaCarriere('Agitateur', 'Citadins · Pamphlétaire', 'Bronze 1', ['Nécessaire d\'écriture', 'Marteau', 'Clou', 'Tract (pile de prospectus)'], ['CT', 'Int', 'Soc'],
  ['Art (Écriture)', 'Charme', 'Marchandage', 'Métier (Imprimerie)', 'Ragot', 'Résistance à l\'alcool', 'Savoir (Politique)', 'Subornation'], ['Baratiner', 'Faire la manche', 'Lire/Écrire', 'Sociable'], TEXTE_DE_L_AGITATEUR);
const CITADINS = ['Agitateur', 'Artisan', 'Bourgeois', 'Enquêteur', 'Marchand', 'Mendiant', 'Milicien', 'Ratier'];
/** Les éléments de la page d'une carrière tirée dont la relance et le gain se disent en toutes lettres, et le choix des
 *  dotations du niveau suivant, qu'aucune place ne nomme. */
const carriereAuxDotations = (): Element[] => [
  jet('tirage', { libelle: 'Carrière au d100', resultat: '1' }), geste('relance', 'Deux jets de plus (1 dotation du niveau 2)'), options('tirees', 'Tirées', ['Agitateur'], 0, plagesDes(['Agitateur'])),
  options('classe', 'Classe', ['Citadins', ...CLASSES.filter((c) => c !== 'Citadins')], 0), options('carriere', 'Carrière', CITADINS, 0, plagesDes(CITADINS)),
  geste('restrictions', 'Ignorer les restrictions de race'), geste('cotiers', 'Côtiers à la place des Riverains', 'Avant le premier jet de carrière.'),
  choix('dotationsDuNiveauSuivant', 'Dotations du niveau 2 (2 au choix)', ['Veste de cuir', 'Porte-voix', 'Pinceau', 'Pot de colle'].map((x, k) => geste(`dotationsDuNiveauSuivant/${k}`, x, null, k === 0))),
  { ...puce('carriereChoisie', DE_L_AGITATEUR.nom, null), page: DE_L_AGITATEUR },
];
const MOUVEMENT = 'Le Mouvement est utilisé pour déterminer vos vitesses de marche et de course. Le Mouvement humain standard est de 4. Si vous utilisez une grille pour le déplacement, cela indique le nombre de cases que vous pouvez parcourir en un Round, ou de centimètres sur une table. À plus long terme, il indique combien de kilomètres par heure vous pouvez aisément parcourir à pied. Pour plus de détails sur le Mouvement, voir page 164.\n\n| Mouvement | Marche | Charge |\n| --- | --- | --- |\n| 3 | 6 | 12 |\n| 4 | 8 | 16 |\n| 5 | 10 | 20 |';
/** Ce que le héros a retenu jusqu'aux Caractéristiques, ses gains en toutes lettres. */
const ACQUIS_LONGS: Acquis[] = [TIREE, { rubrique: 'Carrière', valeur: 'Agitateur', gain: GAINS_LONGS.carriere }, { rubrique: 'Caractéristiques', valeur: 'Garder les jets', gain: GAINS_LONGS.garder }];
/** Les éléments des Caractéristiques aux jets gardés, les gains des méthodes en toutes lettres et le Mouvement à sa
 *  description du livre, table comprise. */
const caracteristiquesAuxGainsLongs = (): Element[] => caracteristiques('garder', JETS).map((e) => (e.id === 'methode' && e.type === 'choix'
  ? { ...e, valeurs: e.valeurs.map((b, k) => ({ ...b, page: entite('methode', b.libelle, k === 0 ? [puce('gain/carriere', 'Caractéristiques de carrière', GAINS_LONGS.garder)] : k === 1 ? [puce('gain/carriere', 'Caractéristiques de carrière', GAINS_LONGS.reassigner)] : []) })) }
  : e.id === 'carac/M' && 'page' in e && e.page ? { ...e, page: { ...e.page, elements: [...e.page.elements.slice(0, 2), ligne('texte', MOUVEMENT), ...e.page.elements.slice(2)] } } : e));
/** Le héros présenté d'une carrière aux noms longs, son portrait dessiné. */
const ASTRID_PAMPHLETAIRE: Element[] = [
  puce('espece', 'Humains (Reiklander)', null), puce('carriere', 'Pamphlétaire', null), puce('classe', 'Citadins', null),
  puce('statut', 'Statut', 'Bronze 1'), puce('bourse', 'Bourse', '32 sc'),
  puce('age', 'Âge', '20'), puce('taille', 'Taille', '169 cm'), puce('yeux', 'Yeux', 'Gris'), puce('cheveux', 'Cheveux', 'Brun foncé'),
  jauge('blessures', 'Blessures', 12, 12),
  ...([['fate', 'Destin', 'ressource/destin', 5], ['fortune', 'Chance', 'interface/etoile', 4]] as const).map(([id, nom, icone, n]) => ({ ...puce(`reserve/${id}`, nom, String(n)), icone })),
  ...([['profil/m', 'M', 4], ['carac/CC', 'CC', 36], ['carac/CT', 'CT', 39], ['carac/F', 'F', 35], ['carac/E', 'E', 35], ['carac/I', 'I', 30], ['carac/Ag', 'Ag', 32],
    ['carac/Dex', 'Dex', 25], ['carac/Int', 'Int', 26], ['carac/FM', 'FM', 32], ['carac/Soc', 'Soc', 25], ['profil/b', 'B', 12]] as const).map(([id, c, n]) => puce(id, c, String(n))),
  ...([['Art', 'Écriture', 30], ['Calme', null, 37], ['Charme', null, 35], ['Évaluation', null, 31], ['Langue', 'Reikspiel', 56], ['Marchandage', null, 30], ['Métier', 'Imprimerie', 30], ['Ragot', null, 35],
    ['Résistance à l\'alcool', null, 40], ['Savoir', 'Politique', 31], ['Soin aux animaux', null, 31], ['Subornation', null, 30]] as [string, string | null, number][]).map(competence),
  ...['Destinée', 'Coopératif', 'Brouet', 'Réflexes foudroyants', 'Tireur de précision', 'Baratiner'].map((nom, k) => puce(`talent/${k}`, nom, null)),
];

export default {
  etats: [
    pageDeLaCreation('creation-race', 'species', race(TIRER_LA_RACE), [], 'espece', { refus: 'Choisissez une race, ou tirez-la.' }),
    pageDeLaCreation('creation-race-tiree', 'species', race(RACE_TIREE, 'Humains', true), [TIREE], 'espece'),
    pageDeLaCreation('creation-race-choisie', 'species', race(RACE_TIREE, 'Nains'), [{ rubrique: 'Race', valeur: 'Nains' }], 'espece'),
    pageDeLaCreation('creation-race-premier-heros', 'species', race(RACE_TIREE, 'Humains', true), [TIREE], 'espece', { compagnie: [] }),
    pageDeLaCreation('creation-variante', 'variante', variante(1), [{ rubrique: 'Race', valeur: 'Gors' }, { rubrique: 'Variante', valeur: 'Armure 2' }], 'varianteChoisie', { pages: PAGES_DU_GOR, etapes: ETAPES_DU_GOR }),
    pageDeLaCreation('creation-carriere', 'career', carriere(), [TIREE], 'carriereChoisie', { refus: 'Choisissez une carrière, ou tirez-la.' }),
    pageDeLaCreation('creation-carriere-tiree', 'career', carriere({ resultat: '14', tirees: ['Artiste'], relance: 'Deux jets de plus (+25 PX)' }, 'Courtisans', 0, DE_L_ARTISTE), [TIREE, ACQUIS[1]], 'carriereChoisie'),
    pageDeLaCreation('creation-carriere-trois-jets', 'career', carriere({ resultat: '14 · 62 · 31', tirees: ['Artiste', 'Contrebandier', 'Soldat'], relance: 'Relancer' }, 'Riverains', 1, DU_CONTREBANDIER),
      [TIREE, { rubrique: 'Carrière · Riverains', valeur: 'Contrebandier', px: 25 }], 'carriereChoisie'),
    pageDesCaracteristiques('creation-caracteristiques', 'garder', JETS, ACQUIS[2]),
    pageDesCaracteristiques('creation-caracteristiques-reassigner', 'reassigner', [9, 8, 7, 13, 14, 10, 16, 12, 11, 15], { rubrique: 'Caractéristiques', valeur: 'Jets réassignés', px: 25 }),
    pageDesCaracteristiques('creation-caracteristiques-points', 'points', [9, 8, 7, 13, 14, 10, 16, 10, 4, 5], { rubrique: 'Caractéristiques', valeur: 'Cent points répartis' }, 'Répartition des 100 Points : total 96/100 Points.'),
    pageDeLaCreation('creation-signe-astral', 'star', signe(), ACQUIS, 'signeChoisi'),
    pageDeLaCreation('creation-competences-de-race', 'skills.race', competencesDeRace(), [...ACQUIS, { rubrique: 'Compétences de race', valeur: '5 sur 6' }], '', { refus: 'Encore une Compétence de race à +3.' }),
    pageDeLaCreation('creation-competences-de-carriere', 'skills.career', competencesDeCarriere(),
      [...ACQUIS, { rubrique: 'Compétences de race', valeur: 'Six augmentées' }, { rubrique: 'Compétences de carrière', valeur: '34 sur 40' }], 'competence/0', { refus: 'Six Augmentations restent à répartir.' }),
    pageDesTalents('creation-talents', { de: 24, nom: 'Chanceux' }, false),
    pageDesTalents('creation-talents-doublon', { de: 68, nom: 'Perspicace', etat: 'Maxi atteint : sans effet si gardé', relance: 'Relancer Perspicace' }, false),
    pageDesTalents('creation-talents-sorts-mineurs', { de: 24, nom: 'Chanceux' }, true),
    pageDeLaCreation('creation-possessions', 'trappings', possessions(), [...ACQUIS, ...COMPETENCES_PAR_PAGE, TALENTS, POSSESSIONS], 'bagage'),
    pageDeLaCreation('creation-identite', 'details', identite(), AVANT_L_IDENTITE, 'age', { heros: entite('heros', 'Astrid Altdorfer', ETAT_CIVIL) }),
    pageDesCaracteristiques('creation-caracteristiques-pressee', 'reassigner', [9, 8, 7, 13, 14, 10, 16, 12, 11, 15], { rubrique: 'Caractéristiques', valeur: 'Jets réassignés', px: 25 }, undefined, 'carac/I'),
    pageDesTalents('creation-talents-utilisation', { de: 24, nom: 'Chanceux' }, false, { premier: ARTISTE_A_PRECISER, pressee: 'tire/0', refus: 'Choisissez l\'utilisation du Talent tiré « Artiste ».' }),
    pageDeLaCreation('creation-identite-nom-en-saisie', 'details', identite('nomDuHeros'), AVANT_L_IDENTITE, 'age', { heros: entite('heros', 'Astrid Alt', ETAT_CIVIL) }),
    pageDeLaCreation('creation-race-refus', 'species', race(TIRER_LA_RACE), [], 'espece', { refus: 'Choisissez une race, ou tirez-la.', survol: '', avis: 'Choisissez une race, ou tirez-la.' }),
    pageDeLaCreation('creation-race-au-de', 'species', race(TIRER_LA_RACE), [], 'espece', { refus: 'Choisissez une race, ou tirez-la.', survol: '', fenetre: DE_DE_LA_RACE }),
    pageDeLaCreation('creation-carriere-dotations', 'career', carriereAuxDotations(), ACQUIS_LONGS.slice(0, 2), 'carriereChoisie'),
    pageDeLaCreation('creation-caracteristiques-gain-long', 'chars', caracteristiquesAuxGainsLongs(), ACQUIS_LONGS, 'carac/Dex'),
    pageDeLaCreation('creation-caracteristiques-table', 'chars', caracteristiquesAuxGainsLongs(), ACQUIS_LONGS, 'carac/M'),
    pageDeLaCreation('creation-presentation-noms-longs', 'presentation', presentation(), [...ACQUIS_LONGS, ACQUIS[3], ...COMPETENCES_PAR_PAGE, TALENTS, { rubrique: 'Possessions', valeur: 'Onze, et 32 sc en bourse' }], 'nom',
      { heros: entite('mira', 'Astrid Altdorfer', ASTRID_PAMPHLETAIRE), avance: geste('engager', 'Engager') }),
    pageDeLaCreation('creation-presentation', 'presentation', presentation(), AVANT_L_IDENTITE, 'nom', { heros: entite('astrid', 'Astrid Altdorfer', ASTRID), avance: geste('engager', 'Engager') }),
  ],
} satisfies Ecran;
