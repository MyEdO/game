/**
 * La création d'un héros (#4411), un écran à étapes (`../../heros.md`, sections `creation-*`) : Caractéristiques
 * (LDB 05 l.319-464 ; méthodes l.337-341), signe astral (ADE II 03 l.36-63 ; `src/data/stars.json`), Compétences de race
 * (LDB 05 l.484), Compétences de carrière (l.535), Talents (l.484, l.514-531, l.535 ; Magie mineure LDB 10 l.714), possessions
 * (l.542-583), identité (l.432, l.590, l.705-768), présentation. Vue : `rubriquesDeLaPage` (`src/noyau/creation/vueDeLaCreation.ts`).
 * Les étapes Race et Carrière suivent les images proposées (`../../../maquettes/`).
 */
import type { Bouton, Element, Entite, Puce } from '../../../../../../src/hote/elements.ts';
import { bouton, choix, entite, jauge, jet, ligne, puce } from './elements.ts';
import type { Acquis, Carac, CreationDuHeros, Ecran, HerosDuGroupe, HerosEnCreation } from './maquette.ts';

const ETAPES = ['Race', 'Carrière', 'Caractéristiques', 'Signe astral', 'Compétences de race', 'Compétences de carrière', 'Talents', 'Possessions', 'Identité', 'Présentation'];

/** Le groupe en création : le héros neuf se dessine tant qu'il n'a pas de portrait. */
const groupe = (neuf: Partial<HerosDuGroupe> = {}): HerosDuGroupe[] => [
  { id: 'bjorn', nom: 'Bjorn', carriere: 'Chasseur', blessures: 16, max: 16 },
  { id: 'mira', nom: 'Mira', carriere: 'Éclaireuse', blessures: 11, max: 11 },
  { id: 'esquisse', nom: 'Nouveau héros', carriere: 'Artiste', choisi: true, ...neuf },
];

/** Ce que le héros d'exemple a retenu aux quatre premières étapes. */
const ACQUIS: Acquis[] = [
  { rubrique: 'Race', valeur: 'Humains (Reiklander)', px: 20 },
  { rubrique: 'Carrière · Courtisans', valeur: 'Artiste', px: 50 },
  { rubrique: 'Caractéristiques', valeur: 'Jets gardés', px: 50 },
  { rubrique: 'Signe astral', valeur: 'Le Trait du Peintre', px: 25 },
];
const COMPETENCES: Acquis = { rubrique: 'Compétences', valeur: 'Six de race, huit de carrière' };
const TALENTS: Acquis = { rubrique: 'Talents', valeur: 'Six acquis' };
const POSSESSIONS: Acquis = { rubrique: 'Possessions', valeur: 'Sept', bourse: 84 };
const SUIVANT = { libelle: 'Suivant', principal: true } as const;
const heros = (acquis: Acquis[], pose: number, refus?: string): HerosEnCreation => ({ acquis, pose, geste: refus ? { ...SUIVANT, refus, survol: true } : SUIVANT });

/* ───────── la présentation, aux zones de la création du kit (`GABARITS.creation`, `hotes/kit/creation.ts`) ───────── */
/** Ce que le héros présenté a retenu aux quatre premières étapes. */
const PRESENTE: Acquis[] = [
  { rubrique: 'Race tirée au d100', valeur: 'Humains (Reiklander)', px: 20 }, { rubrique: 'Carrière tirée au d100', valeur: 'Artiste', px: 50 },
  { rubrique: 'Caractéristiques', valeur: 'Jets gardés', px: 50 }, { rubrique: 'Signe tiré au d100', valeur: 'Le Trait du Peintre', px: 25 },
];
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
  puce('motivation', 'Motivation', 'Peindre ce que nul n’ose regarder'),
];

/* ───────── les Caractéristiques, aux zones de la création du kit (`GABARITS.creation`, `hotes/kit/creation.ts`) ───────── */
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
  ...(typeof a.valeur === 'string' ? [puce('valeur', a.valeur, null)] : []), ...(a.px ? [gainDePx(`+${a.px} PX`)] : []),
]);

/** L'état `nom` de la page `page` de la création : ses éléments `corps`, l'élément `pressee` ouvert, ce que le héros a
 *  acquis à chaque page jusqu'à elle (`acquis`) ; `refus`, celui de la suivante, lu au survol, sinon celui du bouton
 *  `survol` ; `neuf`, ce que le groupe montre du héros neuf, son id et son nom ceux du héros ; `heros`, ce que le héros
 *  porte d'autre ; `avance`, le geste qui avance. */
const pageDeLaCreation = (nom: string, page: string, corps: Element[], acquis: Acquis[], pressee: string,
  { refus, survol = refus && 'suivante', neuf = {}, heros = [], avance = geste('suivante', 'Suivant', refus ?? null) }:
  { refus?: string; survol?: string; neuf?: Partial<HerosDuGroupe>; heros?: Element[]; avance?: Bouton } = {}): CreationDuHeros => {
  const rang = PAGES.indexOf(page);
  return {
    nom, gabarit: 'fiche', kit: 'creation', pressee, ...(survol ? { survol } : {}), groupe: groupe(neuf),
    zones: {
      'creation.titre': [{ ...ligne('page', `${ETAPES[rang]} (${rang + 1}/10)`), etapes: PAGES.map((p, k) => geste(p, ETAPES[k], null, p === page)) }],
      'creation.corps': corps,
      'creation.gestes': [geste('precedente', 'Précédent'), avance],
      'groupe.gestes': [{ ...geste('creer', 'Nouveau héros'), page: entite(neuf.id ?? 'heros', neuf.nom ?? 'Nouveau héros', [...acquis.map((a, k) => acquisALaPage(PAGES[k], a)), ...heros]) }],
      'groupe.heros': [],
    },
  };
};

/** L'état `nom` de la page des Caractéristiques à la méthode `methode` : chaque Caractéristique porte `porte`, la page
 *  retient `retenu` ; `refus`, celui de la suivante, lu au survol. */
const pageDesCaracteristiques = (nom: string, methode: Methode, porte: number[], retenu: Acquis, refus?: string): CreationDuHeros =>
  pageDeLaCreation(nom, 'chars', caracteristiques(methode, porte), [...ACQUIS.slice(0, 2), retenu], 'carac/Dex', { refus });

/* ───────── le signe astral, aux zones de la création du kit ───────── */
const SIGNES = ['Wymund l\'Anachorète', 'La Grande Croix', 'Le Trait du Peintre', 'Gnuthus le Buffle', 'Dragomas le Dragon', 'Le Crépuscule', 'Le Fourreau de Grungni', 'Mammit le Sage', 'Mummit le Fou', 'Les Deux Bœufs',
  'Le Danseur', 'Le Tambour', 'Le Flûtiste', 'Vobist le Pâle', 'La Charrette Brisée', 'La Chèvre Sauvage', 'Le Chaudron de Rhya', 'Cackelfax le Coq', 'La Scie à Os', 'L\'Étoile du Sorcier'];
const TENU = 'Le Trait du Peintre';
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
  choix('signe', 'Signe astral', SIGNES.map((x) => ({ ...geste(`signe/${x}`, x, null, x === TENU), page: entite('option', x, x === TENU ? [gainDePx('+25 PX')] : []) })), 'liste'),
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
/** Un Talent tiré au d100 : son état, sa page ; sa relance, son utilisation. */
type Tire = Talent & { etat?: string; relance?: string; utilisation?: true };
const tire = (t: Tire, i: number): Element[] => [
  { ...puce(`tire/${i}`, libelleDuTalent(t), t.etat ?? null), page: pageDuTalent(`tire/${i}`, t) },
  ...(t.relance ? [geste(`relance/${i}`, t.relance)] : []),
  ...(t.utilisation ? [choix(`utilisation/${i}`, `Utilisation de ${t.nom}`, ['Peinture', 'Sculpture'].map((u, k) => geste(`utilisation/${i}/${k}`, u, null, u === t.precision)))] : []),
];
const INFATIGABLE: Talent = { nom: 'Infatigable', icone: 'melee/poing', note: NIVEAU, maxi: 'Bonus de Force', tests: 'Ramer et Natation', choisi: true,
  texte: 'Vous avez l\'échine solide, rompue au dur labeur. Vous pouvez ajouter vos Niveaux d\'Infatigable à votre DR dans tous les Tests opposés de Force et vous pouvez porter un nombre de Points supplémentaires d\'Encombrement équivalent à votre Niveau d\'Infatigable.' };
const MAGIE_MINEURE: Talent = { nom: 'Magie mineure', note: 'Sorcière novice', choisi: true,
  texte: 'Quand vous prenez ce Talent, vous pratiquez, et mémorisez de façon permanente, un nombre de Sorts égal à votre Bonus de Force Mentale.' };
/** Les éléments de la page des Talents : l'acquis de la race, son choix, les trois tirés (`deuxieme` au milieu), le
 *  Talent de carrière d'une Artiste, ou d'une Sorcière et les sorts de Magie mineure qu'il inclut. */
const talents = (deuxieme: Tire, sorciere: boolean): Element[] => {
  const carriere: Talent[] = sorciere
    ? [{ nom: 'Harmonisation aethyrique' }, { nom: 'Lire/Écrire' }, MAGIE_MINEURE, { nom: 'Seconde vue' }]
    : [{ nom: 'Artiste', precision: 'Au choix' }, INFATIGABLE, { nom: 'Persévérant' }, { nom: 'Vivacité', refus: 'Maxi atteint' }];
  return [
    { ...puce('acquis/0', 'Destinée', null), page: pageDuTalent('acquis/0', { nom: 'Destinée' }) },
    choix('option/0', 'Affable ou Perspicace', ['Affable', 'Perspicace'].map((n, k) => geste(`option/0/${k}`, n, null, k === 1))),
    ...[{ de: 15, nom: 'Artiste', precision: 'Peinture', utilisation: true } as Tire, deuxieme, { de: 99, nom: 'Vivacité' }].flatMap(tire),
    choix('talentDeCarriere', 'Talent de carrière', carriere.map((t, k) => ({ ...geste(`talentDeCarriere/${k}`, libelleDuTalent(t), t.refus ?? null, !!t.choisi), ...(t.icone ? { icone: t.icone } : {}), page: pageDuTalent('talent', t) }))),
    ...(sorciere
      ? [{ ...choix('sorts', 'Magie mineure (3 sorts)', MINEURS.map((m, k) => geste(`sorts/${k}`, m, RETENUS.includes(m) ? null : PLUS_RIEN, RETENUS.includes(m))), 'liste'), page: entite('sorts', 'Magie mineure (3 sorts)', [jauge('reste', 'À répartir', 0, 3)]) }]
      : []),
  ];
};
/** L'état `nom` de la page des Talents, `deuxieme` tiré au milieu ; d'une Sorcière, `sorciere`. La raison de refus
 *  lue au survol : Vivacité au Maxi, ou le dernier sort que le quota ferme. */
const pageDesTalents = (nom: string, deuxieme: Tire, sorciere: boolean): CreationDuHeros => pageDeLaCreation(nom, 'skills.talents', talents(deuxieme, sorciere),
  [...(sorciere ? [ACQUIS[0], { rubrique: 'Carrière · Lettrés', valeur: 'Sorcière', px: 50 }, ...ACQUIS.slice(2)] : ACQUIS), COMPETENCES, TALENTS], 'talentDeCarriere',
  { survol: sorciere ? `sorts/${MINEURS.length - 1}` : 'talentDeCarriere/3', ...(sorciere ? { neuf: { carriere: 'Sorcière' } } : {}) });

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

export default {
  etats: [
    pageDesCaracteristiques('creation-caracteristiques', 'garder', JETS, ACQUIS[2]),
    pageDesCaracteristiques('creation-caracteristiques-reassigner', 'reassigner', [9, 8, 7, 13, 14, 10, 16, 12, 11, 15], { rubrique: 'Caractéristiques', valeur: 'Jets réassignés', px: 25 }),
    pageDesCaracteristiques('creation-caracteristiques-points', 'points', [9, 8, 7, 13, 14, 10, 16, 10, 4, 5], { rubrique: 'Caractéristiques', valeur: 'Cent points répartis' }, 'Répartition des 100 Points : total 96/100 Points.'),
    pageDeLaCreation('creation-signe-astral', 'star', signe(), ACQUIS, 'signeChoisi'),
    pageDeLaCreation('creation-competences-de-race', 'skills.race', competencesDeRace(), [...ACQUIS, { rubrique: 'Compétences de race', valeur: '5 sur 6' }], 'palier/0', { refus: 'Encore une Compétence de race à +3.' }),
    pageDeLaCreation('creation-competences-de-carriere', 'skills.career', competencesDeCarriere(),
      [...ACQUIS, { rubrique: 'Compétences de race', valeur: 'Six augmentées' }, { rubrique: 'Compétences de carrière', valeur: '34 sur 40' }], 'competence/0', { refus: 'Six Augmentations restent à répartir.' }),
    pageDesTalents('creation-talents', { de: 24, nom: 'Chanceux' }, false),
    pageDesTalents('creation-talents-doublon', { de: 68, nom: 'Perspicace', etat: 'Maxi atteint : sans effet si gardé', relance: 'Relancer Perspicace' }, false),
    pageDesTalents('creation-talents-sorts-mineurs', { de: 24, nom: 'Chanceux' }, true),
    pageDeLaCreation('creation-possessions', 'trappings', possessions(), [...ACQUIS, COMPETENCES, TALENTS, { rubrique: 'Possessions', valeur: 'Sept, et 7/– en bourse' }], 'bagage'),
    {
      nom: 'creation-identite', gabarit: 'fiche', etapes: ETAPES, rang: 9,
      page: {
        etape: 'identite', sexe: { valeurs: ['Masculin', 'Féminin'], tenue: 1 }, nom: 'Astrid Altdorfer',
        physique: [{ de: 8, nom: 'Âge', formule: '15 + d10', valeur: '23 ans' }, { de: 27, nom: 'Taille', formule: '145 + 5d10', valeur: '172 cm' }, { de: 16, nom: 'Yeux', formule: '2d10', valeur: 'Marron' }, { de: 13, nom: 'Cheveux', formule: '2d10', valeur: 'Brun foncé' }],
        ecrits: [{ nom: 'Motivation', texte: 'Peindre ce que nul n’ose regarder', saisi: true }, { nom: 'Ambition à court terme', texte: 'Trouver un mécène à Altdorf' }, { nom: 'Ambition à long terme', texte: 'Voir une de ses toiles au palais impérial' }],
        espece: 'Humains (Reiklander)', carriere: 'Artiste Apprentie', marque: 'palette',
      },
      heros: { ...heros([...ACQUIS, COMPETENCES, TALENTS, POSSESSIONS], 0.9), nom: 'Astrid Altdorfer' }, groupe: groupe({ nom: 'Astrid Altdorfer' }),
    },
    pageDeLaCreation('creation-presentation', 'presentation', presentation(), PRESENTE, 'nom', {
      neuf: { id: 'astrid', nom: 'Astrid Altdorfer', blessures: 10, max: 10 }, heros: [entite('acquis/presentation', 'PX de création', [gainDePx('145 PX')]), ...ASTRID],
      avance: geste('engager', 'Engager'),
    }),
  ],
} satisfies Ecran;
