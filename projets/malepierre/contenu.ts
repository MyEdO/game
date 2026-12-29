/** LE CONTENU DU PROJET MALEPIERRE (MyEdO/game#6463) : son paquet, la carte de Mordheim, un plateau par quartier et les
 *  ruines où deux bandes se livrent bataille (MyEdO/game#5203, MyEdO/game#5215), le bourg où la bande vend son butin
 *  (MyEdO/game#5219), et l'accès à ses scènes ; les profils de ses compagnies et le réglage de son tour de campagne. */
import {
  campagneDuPaquet, campaignStart, flowFromEffects, MINUTES_PER_DAY, paquetDuJeu,
  type BuiltinCampaign, type FlowDeScene, type ProfilsDeCompagnie, type ReglageDuTour, type Scene,
} from '../../src/noyau';
import { composerLeJeu } from '../../src/hote/catalogue';
import type { OuvertureDuJeu } from '../../src/hote/partieDeCampagne';
import { COMPOSITION, IDS_DES_BANDES, type Bande, type LIVRE } from './livre';
import { tableTotale } from '../../src/lib/tableTotale';
import malepierreProjet from './malepierre-projet.json';

/** Le paquet du projet et ses scènes, jugés sous la composition du jeu. */
export const malepierre: BuiltinCampaign = campagneDuPaquet(malepierreProjet, 'malepierre-projet.json', composerLeJeu(COMPOSITION));

/** La rencontre de chaque plateau, dont la bande adverse tient le camp ennemi. */
export const RENCONTRE_DE_LA_BATAILLE = 'rencontre';

/** La scène `id` du paquet, une copie neuve à chaque appel (`paquetDuJeu`). */
export const sceneDuPaquet = (id: string): Scene => paquetDuJeu(malepierre).scenes.find((s) => s.id === id)!;

/** Une recrue de profil sous le livre du projet. */
type Profil = ProfilsDeCompagnie<typeof LIVRE>[string];
type Recrue = Profil['recrues'][number];

type Metier = Extract<Recrue, { carriere: unknown }>;

/** `n` recrues de la carrière `carriere`, engagées sans budget, de l'espèce `espece` (absente : tirée). */
const recrues = (n: number, carriere: Metier['carriere'], espece?: Metier['espece']): Recrue[] =>
  Array.from({ length: n }, () => ({ carriere, ...(espece ? { espece } : {}), budget: { px: 0, argent: { gold: 0, silver: 0, brass: 0 } } }));

/** Les recrues `liste`, l'arme simple de chacune à la forme de même rang de `formes`, reprises en boucle. */
const armees = (liste: Recrue[], ...formes: ('epee' | 'hache' | 'masse' | 'marteau_guerre' | 'demi_lance')[]): Recrue[] =>
  liste.map((r, i) => ('fiche' in r ? r : { ...r, apparence: { ...r.apparence, apparencesObjets: { 'arme-simple': { id: formes[i % formes.length] } } } }));

/** `n` recrues de la carrière `carriere`, au service de Sigmar. */
const deSigmar = (n: number, carriere: 'pretre-guerrier' | 'nonne'): Recrue[] => recrues(n, carriere).map((r) => ({ ...r, plan: `${carriere}-de-sigmar` }));

/** Une Sœur de Sigmar prêtresse guerrière, en `tenue` au lieu de l'habit de sa faction. Valeur d'adaptation
 *  MyEdO/game#5215 */
const soeurEn = (tenue: 'habit-de-matriarche-de-sigmar' | 'habit-d-augure-de-sigmar' | 'habit-de-soeur-de-sigmar-a-capuche'): Recrue[] => deSigmar(1, 'pretre-guerrier').map((r) => ({ ...r, apparence: { tenue } }));

/** L'espèce des recrues que les camps et les quartiers offrent à toute bande, hors le Petit Moot. Valeur d'adaptation
 *  MyEdO/game#5215 */
const HUMAINE = 'humains-reiklander';

/** `n` recrues de la créature `ref` du bestiaire. */
const creatures = (n: number, ref: Extract<Recrue, { fiche: unknown }>['fiche']['ref']): Recrue[] =>
  Array.from({ length: n }, () => ({ fiche: { ref } }));

/** Une recrue de la créature `ref` par nom de `noms`, valeurs d'adaptation. MyEdO/game#7875 */
const nommees = (ref: Parameters<typeof creatures>[1], ...noms: string[]): Recrue[] => noms.map((nom) => ({ fiche: { ref, nom } }));

type Fiche = Extract<Recrue, { fiche: unknown }>['fiche'];

/** Chaque franc-tireur et chaque personnage célèbre, le parcours de carrière de sa fiche. Valeurs d'adaptation
 *  MyEdO/game#5215 */
const PARCOURS = {
  'gladiateur-a-louer': { carrieres: { gladiateur: 2 } },
  'ogre-a-louer': undefined,
  'halfling-a-louer': { carrieres: { chasseur: 2 } },
  'mage-a-louer': { carrieres: { sorcier: 2 }, talentsDeCarriere: { sorcier: [{ id: 'magie-mineure' }, { id: 'sixieme-sens' }] } },
  'chevalier-solitaire': undefined,
  'eclaireur-elfe': { carrieres: { eclaireur: 2 } },
  'tueur-de-trolls-a-louer': { carrieres: { tueur: 1 } },
  aenur: { carrieres: { duelliste: 2 } },
  'johann-le-surin': undefined,
  'bertha-bestraufrung': { carrieres: { 'pretre-guerrier': 4 }, talentsDeCarriere: { 'pretre-guerrier': [{ id: 'beni', spec: 'sigmar' }, { id: 'invocation', spec: 'sigmar' }, { id: 'coeur-vaillant' }, { id: 'haine-sacree' }] } },
  veskit: undefined,
} satisfies Partial<Record<Fiche['ref'], Fiche['parcours']>>;

/** Les recrues que sont les francs-tireurs `refs`, un de chaque. */
const francs = (...refs: (keyof typeof PARCOURS)[]): Recrue[] => refs.map((ref) => ({ fiche: { ref, parcours: PARCOURS[ref] } }));

/** Les jours de la semaine du calendrier. EDO 12 l.19-30 */
const JOURS_PAR_SEMAINE = 8;

/** Un profil sans ordres, de toutes ses recrues `liste` : la survie d'une séance à chaque semaine (CRB 076 l.129). Une
 *  menace y garde son lieu, même vaincue (`ordreDeLIA`) ; des candidats n'en reçoivent aucun (`Compagnie.candidats`).
 *  Valeur d'adaptation MyEdO/game#5215 */
const sansOrdres = (liste: readonly Recrue[]): Profil => ({
  effectif: liste.length, recrues: liste, periode: JOURS_PAR_SEMAINE * MINUTES_PER_DAY, recompense: { bareme: 'survie' },
});

/** Un profil aux buts `buts`, de toutes ses recrues `liste` et des francs-tireurs `enPlus`, hors de son
 *  effectif : ses pertes remplacées chaque semaine, une portée qui couvre la cité, et un repli sous la moitié de
 *  son effectif. Valeur d'adaptation MyEdO/game#5215 */
const profil = (buts: NonNullable<Profil['ordres']>['buts'], liste: readonly Recrue[], enPlus: readonly Recrue[]): Profil => ({
  ...sansOrdres(liste), recrues: [...liste, ...enPlus], renforts: liste.length, ordres: { buts, portee: 30, heuresParJour: 8, seuilDeRepli: 1 / 2 },
});

/** Chaque bande : les buts de l'IA qui la mène, les francs-tireurs qu'elle engage à la suite, et la liste entière de ses recrues, son chef au premier rang, longue de son
 *  `effectifMax` moins un au plus. Valeurs d'adaptation MyEdO/game#5215 */
const TROUPES: Readonly<Record<Bande, { buts: Parameters<typeof profil>[0]; liste: readonly Recrue[]; francs: readonly Recrue[] }>> = {
  'bande-de-mordheim': { buts: { conquerir: 1, commercer: 0.5, defendre: 0.4, explorer: 0.2 }, francs: francs('chevalier-solitaire', 'ogre-a-louer'), liste: armees([
    ...recrues(2, 'soldat'), ...recrues(1, 'spadassin'), ...recrues(1, 'arquebusier'), ...recrues(1, 'soldat', 'nains'), ...recrues(1, 'voleur', 'halflings'), ...recrues(1, 'eclaireur', 'elfes-sylvains'),
    ...recrues(2, 'soldat'), ...recrues(2, 'spadassin'), ...recrues(2, 'arquebusier'), ...recrues(1, 'voleur')], 'epee', 'hache', 'masse', 'epee', 'hache', 'epee', 'demi_lance') },
  'mercenaires-de-marienburg': { buts: { conquerir: 0.8, commercer: 0.8, servir: 0.4, explorer: 0.2 }, francs: francs('eclaireur-elfe', 'tueur-de-trolls-a-louer'), liste: armees([
    ...recrues(3, 'soldat'), ...recrues(1, 'duelliste'), ...recrues(2, 'spadassin'), ...recrues(1, 'arquebusier'),
    ...recrues(2, 'soldat'), ...recrues(1, 'duelliste'), ...recrues(2, 'spadassin'), ...recrues(2, 'arquebusier')], 'epee', 'demi_lance', 'demi_lance', 'epee', 'masse', 'epee', 'epee') },
  'soeurs-de-sigmar': { buts: { conquerir: 1, defendre: 0.5, chasser: 0.3, explorer: 0.2 }, francs: francs('gladiateur-a-louer'), liste: armees([
    ...soeurEn('habit-de-matriarche-de-sigmar'), ...deSigmar(1, 'pretre-guerrier'), ...soeurEn('habit-d-augure-de-sigmar'), ...deSigmar(4, 'nonne'), ...deSigmar(1, 'pretre-guerrier'), ...soeurEn('habit-de-soeur-de-sigmar-a-capuche'), ...deSigmar(5, 'nonne')], 'marteau_guerre', 'masse', 'marteau_guerre', 'masse') },
  repurgateurs: { buts: { chasser: 1, conquerir: 0.3, explorer: 0.2 }, francs: francs('chevalier-solitaire'), liste: armees([
    ...recrues(2, 'repurgateur'), ...deSigmar(1, 'pretre-guerrier'), ...recrues(2, 'flagellant'), ...creatures(2, 'chien-de-chasse'),
    ...recrues(1, 'repurgateur'), ...recrues(2, 'flagellant'), ...creatures(1, 'chien-de-chasse')], 'epee', 'epee', 'marteau_guerre') },
  'culte-des-possedes': { buts: { conquerir: 1, commercer: 0.5, explorer: 0.2 }, francs: francs('mage-a-louer'), liste: [
    ...creatures(1, 'sorcier-du-chaos'), ...creatures(3, 'cultiste-du-chaos'), ...creatures(2, 'mutant'), ...creatures(1, 'gor'),
    ...creatures(3, 'cultiste-du-chaos'), ...creatures(2, 'mutant'), ...creatures(2, 'gor')] },
  'clan-eshin': { buts: { conquerir: 1, explorer: 0.2 }, francs: francs('mage-a-louer'), liste: [
    ...creatures(1, 'coureur-d-egouts'), ...creatures(2, 'coureur-nocturne'), ...creatures(2, 'skaven'), ...creatures(1, 'jeune-skaven'), ...creatures(1, 'rat-geant'),
    ...creatures(1, 'coureur-d-egouts'), ...creatures(3, 'skaven'), ...creatures(4, 'jeune-skaven'), ...creatures(3, 'rat-geant'), ...creatures(1, 'rat-ogre')] },
  'morts-vivants': { buts: { conquerir: 1, defendre: 0.5, explorer: 0.2 }, francs: francs('ogre-a-louer'), liste: [
    ...creatures(1, 'necromancien'), ...creatures(1, 'vampire'), ...creatures(2, 'goule-de-crypte'), ...creatures(2, 'zombie'), ...creatures(1, 'loup-funeste'),
    ...creatures(2, 'goule-de-crypte'), ...creatures(3, 'zombie'), ...creatures(2, 'loup-funeste')] },
  'peaux-vertes': { buts: { conquerir: 1, chasser: 0.5, explorer: 0.2 }, francs: francs('ogre-a-louer'), liste: [
    ...creatures(2, 'guerrier-orc'), ...creatures(1, 'archer-orc'), ...creatures(1, 'chamane-orc-sauvage'), ...creatures(2, 'gobelin'), ...creatures(1, 'squig'),
    ...creatures(2, 'guerrier-orc'), ...creatures(2, 'archer-orc'), ...creatures(5, 'gobelin'), ...creatures(2, 'squig'), ...creatures(1, 'troll')] },
};

/** Les premiers rangs de sa liste (`TROUPES`) qu'une bande de l'IA engage. Valeur d'adaptation MyEdO/game#5215 */
const RANGS_DE_L_IA = 7;

/** Les profils : par bande, celui de l'IA qui la mène et celui des recrues qu'elle s'offre chez elle (`recrues-<bande>`) ;
 *  les menaces, les candidats qu'un lieu offre au groupe (l'Effet `offrirDesRecrues`). Effectifs, métiers et buts, valeurs
 *  d'adaptation MyEdO/game#5215 */
export const PROFILS: ProfilsDeCompagnie<typeof LIVRE> = {
  ...Object.fromEntries(IDS_DES_BANDES.flatMap((id) => [
    [id, profil(TROUPES[id].buts, TROUPES[id].liste.slice(0, RANGS_DE_L_IA), TROUPES[id].francs)], [`recrues-${id}`, sansOrdres(TROUPES[id].liste)],
  ])),
  'choses-du-bois-mort': sansOrdres(nommees('choses-du-bois-mort', 'Celle qui Craque', 'Racine-Grise', 'Œil d’Écorce')),
  'morts-sans-repos': sansOrdres([...nommees('squelette', 'Cliquetis', 'Vieil-Os'), ...creatures(4, 'zombie')]),
  'courtisans-mutes': sansOrdres(creatures(6, 'mutant')),
  'forcats-evades': sansOrdres(recrues(8, 'hors-la-loi')),
  'gladiateurs-mutes': sansOrdres([...recrues(2, 'gladiateur'), ...creatures(2, 'mutant')]),
  'la-bete': sansOrdres(creatures(1, 'troll')),
  'recrues-d-essen': sansOrdres([...(['soldat', 'chasseur', 'medecin', 'voleur', 'duelliste', 'eclaireur'] as const).flatMap((c) => recrues(1, c, HUMAINE)), ...francs('mage-a-louer', 'chevalier-solitaire')]),
  'recrues-hors-la-loi': sansOrdres([...recrues(4, 'hors-la-loi', HUMAINE), ...francs('gladiateur-a-louer', 'ogre-a-louer')]),
  'recrues-du-petit-moot': sansOrdres([...(['voleur', 'eclaireur', 'herboriste', 'milicien'] as const).flatMap((c) => recrues(1, c, 'halflings')), ...francs('halfling-a-louer', 'eclaireur-elfe')]),
  'recrues-de-l-amphitheatre': sansOrdres([...recrues(3, 'gladiateur', HUMAINE), ...francs('gladiateur-a-louer', 'ogre-a-louer')]),
  'recrues-de-la-porte-sud': sansOrdres([...recrues(2, 'soldat', HUMAINE), ...recrues(2, 'spadassin', HUMAINE), ...francs('chevalier-solitaire', 'tueur-de-trolls-a-louer')]),
  ...tableTotale(['aenur', 'johann-le-surin', 'bertha-bestraufrung', 'veskit'] as const, (id) => sansOrdres(francs(id))),
};

/** La levée de chaque bande, sous son profil et le nom de sa compagnie de départ, au plafond d'une compagnie. Valeur
 *  d'adaptation MyEdO/game#5215 */
const leveesDuPaquet = (): NonNullable<ReglageDuTour['levees']> => Object.fromEntries(paquetDuJeu(malepierre).worldMap!.places
  .flatMap((p) => p.compagnies ?? []).filter((c) => IDS_DES_BANDES.some((id) => id === c.profil))
  .map(({ profil: id, label }) => [id, { profil: id, label, rythme: { semaines: 2 }, plafond: 1 }]));
let levees: ReglageDuTour['levees'];

/** Les scénarios de bataille, un poids égal chacun, l'escarmouche au double : elle vaut en toute situation. Valeur
 *  d'adaptation MyEdO/game#5215 */
const SCENARIOS: NonNullable<ReglageDuTour['scenarios']> = [
  {
    id: 'escarmouche', label: 'Escarmouche', situations: ['tenu', 'libre', 'chemin'], poids: 2,
    annonce: { attaque: 'Mettez la bande adverse hors de combat, ou en fuite.', defense: 'Mettez la bande adverse hors de combat, ou en fuite.' },
  },
  {
    id: 'defense-du-butin', label: 'Défense du butin', situations: ['tenu'], poids: 1, fin: { genre: 'lieux', combien: 'un', auRound: 6 },
    annonce: {
      attaque: 'Le butin est au lieu marqué au sol : soyez-y les plus nombreux à la fin du sixième Round.',
      defense: 'Votre butin est au lieu marqué au sol : que l’adversaire n’y soit pas le plus nombreux à la fin du sixième Round.',
    },
  },
  {
    id: 'occupation', label: 'Occupation', situations: ['tenu', 'libre'], poids: 1, fin: { genre: 'lieux', combien: 'tous', auRound: 6 },
    annonce: {
      attaque: 'Tenez plus de lieux que l’adversaire à la fin du sixième Round. À égalité, il l’emporte.',
      defense: 'Tenez autant de lieux que l’adversaire à la fin du sixième Round : à égalité, vous l’emportez.',
    },
  },
  {
    id: 'percee', label: 'Percée', situations: ['tenu'], poids: 1, fin: { genre: 'bords', pour: 'attaquant', nombre: 2 },
    annonce: {
      attaque: 'Amenez des vôtres au bord opposé, marqué au sol : il en faut {nombre}.',
      defense: 'Empêchez l’adversaire d’amener des siens à votre bord, marqué au sol : il lui en faut {nombre}.',
    },
  },
  {
    id: 'combat-de-rue', label: 'Combat de rue', situations: ['chemin'], poids: 1, fin: { genre: 'bords', pour: 'tous', nombre: 2 },
    annonce: {
      attaque: 'Amenez des vôtres au bord opposé avant que l’adversaire n’atteigne le vôtre : il vous en faut {nombre}.',
      defense: 'Amenez des vôtres au bord opposé avant que l’adversaire n’atteigne le vôtre : il vous en faut {nombre}.',
    },
  },
  {
    id: 'prospection', label: 'Prospection', situations: ['libre'], poids: 1, objets: { objet: 'malepierre-brute', ou: 'sol', nombre: [3, 5], exposition: 'moderee' },
    annonce: {
      attaque: 'Ramassez les éclats de malepierre au sol. Le vainqueur garde ceux qui restent.',
      defense: 'Ramassez les éclats de malepierre au sol. Le vainqueur garde ceux qui restent.',
    },
  },
  {
    id: 'rencontre-fortuite', label: 'Rencontre fortuite', situations: ['chemin'], poids: 1, objets: { objet: 'malepierre-brute', ou: 'porteurs', nombre: [1, 3], exposition: 'moderee' },
    annonce: {
      attaque: 'Chaque bande porte des éclats de malepierre : qui tombe lâche les siens. Prenez-les.',
      defense: 'Chaque bande porte des éclats de malepierre : qui tombe lâche les siens. Prenez-les.',
    },
  },
  {
    id: 'chasse-au-tresor', label: 'Chasse au trésor', situations: ['libre'], poids: 1, fin: { genre: 'rapporter' },
    objets: { objet: 'coffre', ou: 'cache', nombre: [1, 1], contenu: [{ objet: 'joyau', nombre: [1, 6] }, { objet: 'malepierre-brute', nombre: [0, 2] }] },
    annonce: {
      attaque: 'Un coffre est caché dans un des lieux marqués au sol : trouvez-le, et ramenez-le à votre bord. Sinon, il revient au vainqueur.',
      defense: 'Un coffre est caché dans un des lieux marqués au sol : trouvez-le, et ramenez-le à votre bord. Sinon, il revient au vainqueur.',
    },
  },
  {
    id: 'attaque-surprise', label: 'Attaque surprise', situations: ['tenu', 'chemin'], poids: 1, reserve: { auRound: 2 },
    annonce: {
      attaque: 'La moitié de la bande adverse est au loin. Elle se rassemble dès le deuxième Round : mettez-la en fuite avant.',
      defense: 'La moitié de votre bande est au loin et vous rejoint au deuxième Round : tenez jusque-là, puis repoussez l’adversaire.',
    },
  },
];

/** Ce que fait le chef d'une bande que mène l'ordinateur devant une bande hostile du même lieu : l'orgueilleux attaque, sauf à un contre
 *  deux ; l'ambitieux, un lieu qu'il prendrait ou plus faible que lui ; l'intéressé, la seule proie nettement plus faible, sinon il s'allie
 *  contre plus fort ; le fidèle à son devoir, l'ennemie en guerre avec sa faction. Valeur maison, d'adaptation MyEdO/game#7875 */
const TEMPERAMENTS: NonNullable<ReglageDuTour['croisement']> = {
  orgueil: { rapport: 0.5 }, ambition: { rapport: 1, lieuAPrendre: true }, interet: { rapport: 1.5, allie: true }, devoir: { guerre: true },
};

/** Le tour d'une semaine, ses rencontres jouées, l'objectif principal au vainqueur, plus haut contre plus fort que lui
 *  (CRB 076 l.137), la survie et l'antagoniste aux deux bandes (CRB 076 l.129, l.132 ; MyEdO/game#5201 § 7), et la fouille des deux camps, celle du vainqueur à +10 au dé de la table, ce que vaut un Avantage (LDB 14 l.215 ; MyEdO/game#5274) ; les bandes d'un même lieu y choisissent de se battre (`TEMPERAMENTS`), et ne voient que leur lieu et ses voisins ; elles y envoient un éclaireur, s'y pistent, nomment cinq lieutenants au plus, dont deux dès la fondation, ensuite après trois batailles, et leurs Hommes de main suivent leur plan ; chacune vit à un camp qui l'accueille (`MapPlace.heberge`), en sort chaque semaine et y rentre (MyEdO/game#7875). Valeur d'adaptation MyEdO/game#5215 */
export const REGLAGE_DU_TOUR: ReglageDuTour = {
  duree: { semaines: 1 }, rencontre: RENCONTRE_DE_LA_BATAILLE, rencontres: 'jouees', fouille: { vainqueur: 10 }, scenarios: SCENARIOS, giteEtCouvert: 'payes', trajets: 'locaux',
  croisement: TEMPERAMENTS, vue: 'voisins', eclaireurs: true, pistage: true, lieutenants: { max: 5, fondation: 2, batailles: 3 }, planDOffice: true,
  sansLouage: true, sansEvenements: true, entretienDOffice: true, desDuMondeDOffice: true, depuisLeCamp: true,
  // Lues au premier tour : la page s'ouvre sans la carte ni les scènes du paquet (`complements.mjs`).
  get levees() { return levees ??= leveesDuPaquet(); },
  combat: { survie: { bareme: 'survie' }, antagoniste: { bareme: 'antagoniste', value: 15 } },
  victoire: [
    { rapport: 0, px: { bareme: 'objectifPrincipal', value: 50 } },
    { rapport: 1.25, px: { bareme: 'objectifPrincipal', value: 75 } },
    { rapport: 1.5, px: { bareme: 'objectifPrincipal', value: 100 } },
  ],
};

/** Les semaines entières du 6 Pflugzeit à Mittherbst. EDO 12 l.155 */
const SEMAINES_DE_LA_CAMPAGNE = 24;

/** L'ouverture de la campagne, celle du paquet : au plateau du bourg, le drapeau de Mittherbst daté ; à celui de la Fosse,
 *  l'attitude des Sœurs de Sigmar et des répurgateurs envers chaque bande sans relation hostile avec eux, relue chaque semaine :
 *  hostiles si elle tient la Fosse ou le Quartier Pauvre, neutres sinon. La paie de ces deux quartiers les retourne dès la
 *  prise (`MapPlace.rapporte`). Valeur d'adaptation MyEdO/game#5215 */
function ouverture(): FlowDeScene {
  const flowDe = (scene: string, id: string) => sceneDuPaquet(scene).triggers.find((d) => d.id === id)!.flow;
  const attitude = flowDe('quartier-fosse', 'attitude-des-sigmarites');
  return { kind: 'sequence', etapes: [flowDe('bourg', 'ouverture'), flowFromEffects(Array.from({ length: SEMAINES_DE_LA_CAMPAGNE }, (_, i) => (
    { type: 'delayedEffect' as const, afterDays: (i + 1) * JOURS_PAR_SEMAINE, flow: attitude })))] };
}

/** Les jours du début du calendrier de campagne (`campaignStart`) au 6 Pflugzeit 2512. EDO 12 l.60-203 */
const JOURS_AVANT_L_OUVERTURE = 7;

/** Le début de la campagne : le 6 Pflugzeit 2512, son ouverture (`ouverture`), et l'offre où une bande recrute les siens
 *  chez elle. MyEdO/game#5215 */
export const OUVERTURE: OuvertureDuJeu = {
  date: campaignStart() + JOURS_AVANT_L_OUVERTURE * MINUTES_PER_DAY, flow: ouverture, recrues: { etablissement: 'campement', offre: 'recruter' },
};
