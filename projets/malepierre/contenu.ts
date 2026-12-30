/** LE CONTENU DU PROJET MALEPIERRE (MyEdO/game#6463) : son paquet, la carte de Mordheim, un plateau par quartier et les
 *  ruines où deux bandes se livrent bataille (MyEdO/game#5203, MyEdO/game#5215), le bourg où la bande vend son butin
 *  (MyEdO/game#5219), et l'accès à ses scènes ; les profils de ses compagnies et le réglage de son tour de campagne. */
import {
  adresseDeCreation, campagneDuPaquet, campaignStart, flowFromEffects, MINUTES_PER_DAY, paquetDuJeu,
  type BuiltinCampaign, type FlowDeScene, type ProfilsDeCompagnie, type ReglageDuTour, type Scene,
} from '../../src/noyau';
import { composerLeJeu } from '../../src/hote/catalogue';
import type { JeuOuvert } from '../../src/hote/partie';
import type { OuvertureDuJeu } from '../../src/hote/partieDeCampagne';
import { COMPOSITION, IDS_DES_BANDES, type Bande, type LIVRE } from './livre';
import { garanti } from '../../src/lib/garanti';
import { tableTotale } from '../../src/lib/tableTotale';
import malepierreProjet from './malepierre-projet.json';

/** Le paquet du projet et ses scènes, jugés sous la composition du jeu. */
export const malepierre: BuiltinCampaign = campagneDuPaquet(malepierreProjet, 'malepierre-projet.json', composerLeJeu(COMPOSITION));

/** La rencontre de chaque plateau, dont la bande adverse tient le camp ennemi. */
export const RENCONTRE_DE_LA_BATAILLE = 'rencontre';

/** La scène `id` du paquet, une copie neuve à chaque appel (`paquetDuJeu`). */
export const sceneDuPaquet = (id: string): Scene => paquetDuJeu(malepierre).scenes.find((s) => s.id === id)!;
/** L'habitant `id` de la scène `scene` du paquet. */
export const habitantDuPaquet = (scene: string, id: string) => garanti(sceneDuPaquet(scene).entities.find((e) => e.id === id), id, `habitant de ${scene}`);

/** Une recrue de profil sous le livre du projet. */
type Profil = ProfilsDeCompagnie<typeof LIVRE>[string];
type Recrue = Profil['recrues'][number];

type Metier = Extract<Recrue, { carriere: unknown }>;

/** `n` recrues de la carrière `carriere`, sous son plan, engagées sans budget, de l'espèce `espece` (absente : tirée). */
const recrues = (n: number, carriere: Metier['carriere'] & NonNullable<Metier['plan']>, espece?: Metier['espece']): Recrue[] =>
  Array.from({ length: n }, () => ({ carriere, plan: carriere, ...(espece ? { espece } : {}), budget: { px: 0, argent: { gold: 0, silver: 0, brass: 0 } } }));

/** Les recrues `liste`, l'arme simple de chacune à la forme de même rang de `formes`, reprises en boucle. */
const armees = (liste: Recrue[], ...formes: ('epee' | 'hache' | 'masse' | 'marteau_guerre' | 'demi_lance')[]): Recrue[] =>
  liste.map((r, i) => ('fiche' in r ? r : { ...r, apparence: { ...r.apparence, apparencesObjets: { 'arme-simple': { id: formes[i % formes.length] } } } }));

/** `n` recrues de la carrière `carriere`, sous le plan `plan`. */
const sousLePlan = (n: number, carriere: 'pretre-guerrier' | 'nonne', plan: NonNullable<Metier['plan']>): Recrue[] => recrues(n, carriere).map((r) => ({ ...r, plan }));

/** `n` Sœurs de Sigmar de la troupe. */
const soeurs = (n: number): Recrue[] => sousLePlan(n, 'nonne', 'nonne-de-sigmar');
/** `n` Sœurs supérieures de Sigmar. */
const superieures = (n: number): Recrue[] => sousLePlan(n, 'pretre-guerrier', 'superieure-des-soeurs-de-sigmar');

/** `n` Sœurs supérieures, en capuche au lieu du foulard de leur faction. Valeur d'adaptation MyEdO/game#5215 */
const encapuchonnees = (n: number): Recrue[] => superieures(n).map((r) => ({ ...r, apparence: { tenue: 'habit-de-soeur-de-sigmar-a-capuche' } }));

/** La Matriarche des Sœurs de Sigmar, à leur tête, et le prix de son plastron (`trappings.json`). Valeur d'adaptation
 *  MyEdO/game#5215 */
const MATRIARCHE: Recrue = {
  carriere: 'pretre-guerrier', plan: 'matriarche-des-soeurs-de-sigmar', chef: true, budget: { px: 0, argent: { gold: 15, silver: 0, brass: 0 } },
  apparence: { tenue: 'habit-de-matriarche-de-sigmar' },
};

/** L'Augure des Sœurs de Sigmar, une au plus. Valeur d'adaptation MyEdO/game#5215 */
const AUGURE: Recrue = {
  carriere: 'nonne', plan: 'augure-des-soeurs-de-sigmar', budget: { px: 0, argent: { gold: 0, silver: 0, brass: 0 } }, apparence: { tenue: 'habit-d-augure-de-sigmar' },
};

/** Le Capitaine d'une bande, de la carrière `carriere` sous le plan `plan`, à sa tête, et le prix `gold` de son armure
 *  (`trappings.json`). Valeurs d'adaptation MyEdO/game#5215 */
const capitaine = (carriere: 'soldat' | 'repurgateur', plan: 'capitaine-mercenaire' | 'capitaine-repurgateur', gold: number): Recrue =>
  ({ carriere, plan, chef: true, budget: { px: 0, argent: { gold, silver: 0, brass: 0 } } });

/** L'espèce des recrues que les camps et les quartiers offrent à toute bande, hors le Petit Moot. Valeur d'adaptation
 *  MyEdO/game#5215 */
const HUMAINE = 'humains-reiklander';

/** `n` recrues de la créature `ref` du bestiaire. */
const creatures = (n: number, ref: Extract<Recrue, { fiche: unknown }>['fiche']['ref']): Recrue[] =>
  Array.from({ length: n }, () => ({ fiche: { ref } }));

/** `n` recrues de la créature `ref`, au premier rang de sa carrière (`careers.json`). MyEdO/game#5215 */
const unites = (n: number, ref: Parameters<typeof creatures>[1]): Recrue[] =>
  Array.from({ length: n }, () => ({ fiche: { ref, parcours: { carrieres: { [ref]: 1 } } } }));

/** Le chef de bande qu'est la créature `ref`, au premier rang de sa carrière. MyEdO/game#5215 */
const chefDe = (ref: Parameters<typeof creatures>[1]): Recrue => ({ ...unites(1, ref)[0], chef: true });

/** Une recrue de la créature `ref` par nom de `noms`, valeurs d'adaptation. MyEdO/game#7875 */
const nommees = (ref: Parameters<typeof creatures>[1], ...noms: string[]): Recrue[] => noms.map((nom) => ({ fiche: { ref, nom } }));

type Fiche = Extract<Recrue, { fiche: unknown }>['fiche'];

/** Chaque franc-tireur et chaque personnage célèbre, le parcours de carrière de sa fiche. Valeurs d'adaptation
 *  MyEdO/game#5215 */
const PARCOURS = {
  'gladiateur-a-louer': {
    carrieres: { gladiateur: 2 }, talentsDeCarriere: { gladiateur: [{ id: 'combat-deloyal' }, { id: 'maniement-de-deux-armes' }] },
    competencesDeCarriere: { gladiateur: [{ id: 'corps-a-corps', spec: 'fleau' }] },
  },
  'ogre-a-louer': { carrieres: { 'mangeur-d-hommes': 1 } },
  'halfling-a-louer': { carrieres: { chasseur: 2 } },
  'mage-a-louer': { carrieres: { 'sorcier-dissident': 2 }, talentsDeCarriere: { 'sorcier-dissident': [{ id: 'magie-mineure' }, { id: 'seconde-vue' }] } },
  'chevalier-solitaire': { carrieres: { chevalier: 1 } },
  'eclaireur-elfe': { carrieres: { eclaireur: 2 } },
  'tueur-de-trolls-a-louer': { carrieres: { tueur: 1 }, talentsDeCarriere: { tueur: [{ id: 'maniement-de-deux-armes' }] } },
  'geolier-a-louer': { carrieres: { ranconneur: 2 } },
  aenur: { carrieres: { duelliste: 2 } },
  'johann-le-surin': { carrieres: { ranconneur: 1 } },
  'bertha-bestraufrung': {
    carrieres: { 'pretre-guerrier': 4 },
    talentsDeCarriere: { 'pretre-guerrier': [{ id: 'beni', spec: 'sigmar' }, { id: 'invocation', spec: 'sigmar' }, { id: 'maniement-de-deux-armes' }, { id: 'coeur-vaillant' }, { id: 'haine-sacree' }] },
    dotationsDeCarriere: { [adresseDeCreation.dotation([0])]: 'marteau-de-sigmar', [adresseDeCreation.dotation([5])]: 'marteau-de-sigmar' },
  },
  veskit: { carrieres: { assassin: 1 } },
  luthor: { carrieres: { duelliste: 2 } },
} satisfies Partial<Record<Fiche['ref'], Fiche['parcours']>>;

/** Les recrues que sont les francs-tireurs `refs`, un de chaque. */
const francs = (...refs: (keyof typeof PARCOURS)[]): Recrue[] => refs.map((ref) => ({ fiche: { ref, parcours: PARCOURS[ref] } }));

/** Les jours de la semaine du calendrier. EDO 12 l.19-30 */
export const JOURS_PAR_SEMAINE = 8;

/** Un profil sans ordres, de toutes ses recrues `liste` : la survie d'une séance à chaque semaine (CRB 076 l.129). Une
 *  menace (`menace`) y garde son lieu (`ordreDeLIA`) ; des candidats n'en reçoivent aucun (`Compagnie.candidats`).
 *  Valeur d'adaptation MyEdO/game#5215 */
const sansOrdres = (liste: readonly Recrue[]): Profil => ({
  effectif: liste.length, recrues: liste, periode: JOURS_PAR_SEMAINE * MINUTES_PER_DAY, recompense: { bareme: 'survie' },
});

/** Une menace de taille `taille` : son chef `[ref, nom, tresor]`, qui porte ce trésor, puis `reste`, sans ordres. Valeur
 *  d'adaptation MyEdO/game#5215 */
const menace = (taille: NonNullable<Profil['menace']>, [ref, nom, tresor]: [Fiche['ref'], string, NonNullable<Fiche['porte']>[number]], ...reste: Recrue[]): Profil =>
  ({ ...sansOrdres([{ fiche: { ref, nom, porte: [tresor] } }, ...reste]), menace: taille });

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
    capitaine('soldat', 'capitaine-mercenaire', 17), ...recrues(1, 'soldat'), ...recrues(1, 'spadassin'), ...recrues(1, 'arquebusier'), ...recrues(1, 'soldat', 'nains'), ...recrues(1, 'voleur', 'halflings'), ...recrues(1, 'eclaireur', 'elfes-sylvains'),
    ...recrues(2, 'soldat'), ...recrues(2, 'spadassin'), ...recrues(2, 'arquebusier'), ...recrues(1, 'voleur')], 'epee', 'hache', 'masse', 'epee', 'hache', 'epee', 'demi_lance') },
  'mercenaires-de-marienburg': { buts: { conquerir: 0.8, commercer: 0.8, servir: 0.4, explorer: 0.2 }, francs: francs('eclaireur-elfe', 'tueur-de-trolls-a-louer'), liste: armees([
    capitaine('soldat', 'capitaine-mercenaire', 24), ...recrues(2, 'soldat'), ...recrues(1, 'duelliste'), ...recrues(2, 'spadassin'), ...recrues(1, 'arquebusier'),
    ...recrues(2, 'soldat'), ...recrues(1, 'duelliste'), ...recrues(2, 'spadassin'), ...recrues(2, 'arquebusier')], 'epee', 'demi_lance', 'demi_lance', 'epee', 'masse', 'epee', 'epee') },
  'soeurs-de-sigmar': { buts: { conquerir: 1, defendre: 0.5, chasser: 0.3, explorer: 0.2 }, francs: francs('gladiateur-a-louer'), liste: armees([
    MATRIARCHE, ...superieures(2), ...encapuchonnees(1), ...soeurs(2), AUGURE, ...soeurs(7)], 'marteau_guerre', 'masse', 'marteau_guerre', 'masse') },
  repurgateurs: { buts: { chasser: 1, conquerir: 0.3, explorer: 0.2 }, francs: francs('chevalier-solitaire'), liste: armees([
    capitaine('repurgateur', 'capitaine-repurgateur', 15), ...recrues(1, 'repurgateur'), ...sousLePlan(1, 'pretre-guerrier', 'pretre-guerrier-de-sigmar'), ...recrues(1, 'flagellant'), ...unites(1, 'fanatique-religieux'), ...unites(2, 'chien-de-chasse'),
    ...recrues(1, 'repurgateur'), ...recrues(2, 'flagellant'), ...unites(1, 'fanatique-religieux')], 'epee', 'epee', 'marteau_guerre') },
  'culte-des-possedes': { buts: { conquerir: 1, commercer: 0.5, explorer: 0.2 }, francs: francs('mage-a-louer'), liste: [
    ...unites(1, 'sorcier-du-chaos'), ...unites(1, 'possede'), ...unites(1, 'mutant'), ...unites(2, 'ame-damnee'), ...unites(1, 'cultiste-du-chaos'), ...unites(1, 'mutant'),
    ...unites(3, 'gor'), ...unites(1, 'possede'), ...unites(3, 'cultiste-du-chaos')] },
  'clan-eshin': { buts: { conquerir: 1, explorer: 0.2 }, francs: francs('mage-a-louer'), liste: [
    chefDe('assassin'), ...unites(1, 'sorcier-eshin'), ...unites(1, 'coureur-nocturne'), ...unites(1, 'vermine-de-choc'), ...unites(1, 'skaven'), ...unites(1, 'jeune-skaven'), ...unites(1, 'rat-geant'),
    ...unites(1, 'coureur-d-egouts'), ...unites(1, 'coureur-nocturne'), ...unites(1, 'vermine-de-choc'), ...unites(3, 'skaven'), ...unites(3, 'jeune-skaven'), ...unites(2, 'rat-geant'), ...unites(1, 'rat-ogre')] },
  'morts-vivants': { buts: { conquerir: 1, defendre: 0.5, explorer: 0.2 }, francs: francs('ogre-a-louer'), liste: [
    chefDe('vampire'), ...unites(1, 'necromancien'), ...unites(1, 'goule-de-crypte'), ...unites(1, 'rebut'), ...unites(2, 'zombie'), ...unites(1, 'loup-funeste'),
    ...unites(1, 'rebut'), ...unites(2, 'goule-de-crypte'), ...unites(2, 'zombie'), ...unites(2, 'loup-funeste')] },
  'peaux-vertes': { buts: { conquerir: 1, chasser: 0.5, explorer: 0.2 }, francs: francs('ogre-a-louer'), liste: [
    chefDe('chef-orc-sauvage'), ...unites(1, 'chamane-orc-sauvage'), ...unites(1, 'costaud-orc'), ...unites(3, 'gobelin'), ...unites(1, 'squig'),
    ...unites(1, 'costaud-orc'), ...unites(3, 'guerrier-orc'), ...unites(2, 'archer-orc'), ...unites(3, 'gobelin'), ...unites(2, 'squig'), ...unites(1, 'troll')] },
};

/** Ceux que la semaine 0 ne prête pas : qui prie ou lance des sorts, son combat n'apprenant que les coups, et le gobelin, qui fuit. */
const JAMAIS_PRETES: ReadonlySet<string> = new Set(['pretre-guerrier', 'sorcier-eshin', 'necromancien', 'chamane-orc-sauvage', 'gobelin']);
const metierDe = (r: Recrue): string => ('fiche' in r ? r.fiche.ref : r.carriere);

/** Combien d'hommes la semaine 0 prête. Valeur d'adaptation MyEdO/game#5215 */
export const PRETES = 3;

/** Les hommes que la semaine 0 prête à la bande `id` : les premiers de sa liste derrière son chef. Valeur d'adaptation MyEdO/game#5215 */
export const troupePretee = (id: Bande): readonly Recrue[] => TROUPES[id].liste.slice(1).filter((r) => !JAMAIS_PRETES.has(metierDe(r))).slice(0, PRETES);

/** Les premiers rangs de sa liste (`TROUPES`) qu'une bande de l'IA engage, à chaque niveau. Valeurs d'adaptation MyEdO/game#5215 */
const RANGS_DE_L_IA = { decouverte: 4, aventure: 7, 'cite-maudite': 9 };

/** Les troupiers de chaque bande, ses autres recrues son élite : à la Découverte, l'IA n'engage qu'eux derrière son chef. Valeurs
 *  d'adaptation MyEdO/game#5215 */
const TROUPIERS: ReadonlySet<string> = new Set(['soldat', 'spadassin', 'voleur', 'nonne', 'flagellant', 'chien-de-chasse', 'cultiste-du-chaos', 'ame-damnee', 'mutant',
  'skaven', 'jeune-skaven', 'rat-geant', 'rebut', 'zombie', 'loup-funeste', 'gobelin', 'guerrier-orc', 'archer-orc']);
const estTroupier = (r: Recrue): boolean => TROUPIERS.has(metierDe(r));

/** Les profils des bandes que mène l'IA au niveau `niveau`. MyEdO/game#5215 */
const profilsDeLIA = (niveau: keyof typeof RANGS_DE_L_IA): Record<Bande, Profil> => tableTotale(IDS_DES_BANDES, (id) => {
  const { buts, liste, francs: enPlus } = TROUPES[id], [chef, ...rangs] = liste;
  const engages = niveau === 'decouverte' ? [chef, ...rangs.filter(estTroupier)] : liste;
  return profil(buts, engages.slice(0, RANGS_DE_L_IA[niveau]), niveau === 'decouverte' ? [] : enPlus);
});

/** Les profils : par bande, celui de l'IA qui la mène et celui des recrues qu'elle s'offre chez elle (`recrues-<bande>`) ;
 *  les menaces, les candidats qu'un lieu offre au groupe (l'Effet `offrirDesRecrues`). Effectifs, métiers et buts, valeurs
 *  d'adaptation MyEdO/game#5215 */
export const PROFILS: ProfilsDeCompagnie<typeof LIVRE> = {
  ...profilsDeLIA('aventure'),
  ...Object.fromEntries(IDS_DES_BANDES.map((id) => [`recrues-${id}`, sansOrdres(TROUPES[id].liste)])),
  'choses-du-bois-mort': menace(3, ['choses-du-bois-mort', 'Celle qui Craque', { id: 'egorgeuse' }], ...nommees('choses-du-bois-mort', 'Racine-Grise', 'Œil d’Écorce', 'La Souche', 'Mère des Ronces', 'Longue-Branche')),
  'morts-sans-repos': menace(2, ['chevalier-mort-vivant-revenant', 'Le Chevalier sans Repos', { id: 'anneau-de-protection', spec: 'humain' }], ...creatures(2, 'loup-funeste'), ...nommees('squelette', 'Cliquetis', 'Vieil-Os', 'Trois-Côtes', 'Mâchoire-Pendante'), ...creatures(4, 'zombie')),
  'courtisans-mutes': menace(2, ['mutant-homme-araignee', 'La Dame aux Huit Mains', { id: 'couronne-de-commandement' }], ...creatures(10, 'mutant')),
  'forcats-evades': menace(1, ['ogre', 'L’Enchaîné', { id: 'anneau-de-coups' }], ...recrues(8, 'hors-la-loi')),
  'gladiateurs-mutes': menace(1, ['minotaure', 'Cornes-Noires', { id: 'massue-brise-tibias' }], ...recrues(4, 'gladiateur'), ...creatures(2, 'mutant')),
  'la-bete': menace(3, ['chimere', 'La Bête', { id: 'amulette-d-opale' }]),
  'recrues-d-essen': sansOrdres((['soldat', 'chasseur', 'medecin', 'voleur', 'duelliste', 'eclaireur'] as const).flatMap((c) => recrues(1, c, HUMAINE))),
  // Les deux que rencontre la semaine 0.
  rodeurs: sansOrdres(Array.from({ length: 2 }, () => ({ carriere: 'mendiant', espece: HUMAINE, budget: { px: 0, argent: { gold: 0, silver: 0, brass: 0 } } }))),
  'recrues-hors-la-loi': sansOrdres(recrues(4, 'hors-la-loi', HUMAINE)),
  'recrues-des-geoles': sansOrdres([...recrues(4, 'hors-la-loi', HUMAINE), ...francs('geolier-a-louer')]),
  'recrues-du-quartier-nain': sansOrdres(francs('tueur-de-trolls-a-louer')),
  'recrues-des-baraquements': sansOrdres(francs('ogre-a-louer')),
  'recrues-de-la-bibliotheque': sansOrdres(francs('mage-a-louer')),
  'recrues-des-marchands': sansOrdres(francs('eclaireur-elfe')),
  'recrues-du-petit-moot': sansOrdres([...(['voleur', 'eclaireur', 'herboriste', 'milicien'] as const).flatMap((c) => recrues(1, c, 'halflings')), ...francs('halfling-a-louer')]),
  'recrues-de-l-amphitheatre': sansOrdres([...recrues(3, 'gladiateur', HUMAINE), ...francs('gladiateur-a-louer')]),
  'recrues-de-la-porte-sud': sansOrdres([...recrues(2, 'soldat', HUMAINE), ...recrues(2, 'spadassin', HUMAINE)]),
  'recrues-du-palais': sansOrdres(francs('chevalier-solitaire')),
  ...tableTotale(['aenur', 'johann-le-surin', 'bertha-bestraufrung', 'veskit', 'luthor'] as const, (id) => sansOrdres(francs(id))),
};

/** La levée de chaque bande, sous son profil et le nom de sa compagnie de départ, au plafond d'une compagnie. Valeur
 *  d'adaptation MyEdO/game#5215 */
const leveesDuPaquet = (): NonNullable<ReglageDuTour['levees']> => Object.fromEntries(paquetDuJeu(malepierre).worldMap!.places
  .flatMap((p) => p.compagnies ?? []).filter((c) => IDS_DES_BANDES.some((id) => id === c.profil))
  .map(({ profil: id, label }) => [id, { profil: id, label, rythme: { semaines: 2 }, plafond: 1 }]));
let levees: ReglageDuTour['levees'];

/** Les scénarios de bataille, un poids égal chacun, l'escarmouche au double : elle vaut en toute situation. Valeur
 *  d'adaptation MyEdO/game#5215 */
type Scenario = NonNullable<ReglageDuTour['scenarios']>[number];
export const ESCARMOUCHE: Scenario = {
  id: 'escarmouche', label: 'Escarmouche', situations: ['tenu', 'libre', 'chemin'], poids: 2,
  annonce: { attaque: 'Mettez la bande adverse hors de combat, ou en fuite.', defense: 'Mettez la bande adverse hors de combat, ou en fuite.' },
};
const SCENARIOS: Scenario[] = [
  ESCARMOUCHE,
  {
    id: 'jusqu-au-dernier', label: 'Jusqu’au dernier', situations: ['gardee'], poids: 1,
    annonce: { attaque: 'Vos adversaires ne fuient pas et ne se rendent pas : abattez-les tous.', defense: 'Vous ne fuyez pas : abattez tous les assaillants.' },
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
    id: 'attaque-surprise', label: 'Attaque surprise', situations: ['rentre', 'chemin'], poids: 1, reserve: { auRound: 2 },
    annonce: {
      attaque: 'La moitié de la bande adverse est au loin. Elle se rassemble dès le deuxième Round : mettez-la en fuite avant.',
      defense: 'La moitié de votre bande est au loin et vous rejoint au deuxième Round : tenez jusque-là, puis repoussez l’adversaire.',
    },
  },
];

/** Ce que fait le chef d'une bande que mène l'ordinateur devant une bande hostile du même lieu : l'orgueilleux attaque, sauf à un contre
 *  deux ; les autres s'allient d'abord contre une menace plus forte qu'eux ; l'ambitieux, au lieu qu'il prendrait ou qu'il tient, ou plus faible que lui ; l'intéressé, la seule proie nettement plus faible, sinon il s'allie
 *  contre plus fort ; le fidèle à son devoir, l'ennemie en guerre avec sa faction, ou qui est chez lui. Valeur maison, d'adaptation MyEdO/game#7875 */
const TEMPERAMENTS: NonNullable<ReglageDuTour['croisement']> = {
  orgueil: { rapport: 0.5 }, ambition: { rapport: 1, lieuAPrendre: true, front: true }, interet: { rapport: 1.5, allie: true, front: true }, devoir: { guerre: true, sien: true, front: true },
};

/** Les lieutenants d'une bande : cinq au plus, deux dès sa fondation, les autres après trois batailles. Valeurs maison, d'adaptation MyEdO/game#7875 */
const LIEUTENANTS: NonNullable<ReglageDuTour['lieutenants']> = { max: 5, fondation: 2, batailles: 3, talentDuChef: 'seigneur-de-guerre' };

/** Le tour d'une semaine, ses rencontres jouées, l'objectif principal au vainqueur, plus haut contre plus fort que lui
 *  (CRB 076 l.137), l'antagoniste aux deux bandes (CRB 076 l.132 ; MyEdO/game#5201 § 7), la survie à chaque semaine, le lieu pris et la fouille fructueuse comme objectifs mineurs (CRB 076 l.129, l.133), et la fouille des deux camps, celle du vainqueur à +10 au dé de la table, ce que vaut un Avantage (LDB 14 l.215 ; MyEdO/game#5274) ; les bandes d'un même lieu y choisissent de se battre (`TEMPERAMENTS`), et ne voient que leur lieu et ses voisins ; elles y envoient un éclaireur, s'y pistent, nomment cinq lieutenants au plus, dont deux dès la fondation, ensuite après trois batailles, et leurs Hommes de main suivent leur plan ; chacune vit à un camp qui l'accueille (`MapPlace.heberge`), en sort chaque semaine et y rentre (MyEdO/game#7875). Valeur d'adaptation MyEdO/game#5215 */
export const REGLAGE_DU_TOUR: ReglageDuTour = {
  duree: { semaines: 1 }, rencontre: RENCONTRE_DE_LA_BATAILLE, rencontres: 'jouees', fouille: { vainqueur: 10, trouvaille: { bareme: 'objectifMineur', value: 10 } }, scenarios: SCENARIOS, giteEtCouvert: 'payes', trajets: 'locaux',
  croisement: TEMPERAMENTS, defense: true, vue: 'voisins', eclaireurs: true, pistage: true, lieutenants: LIEUTENANTS, planDOffice: true,
  sansLouage: true, sansEvenements: true, entretienDOffice: true, desDuMondeDOffice: true, depuisLeCamp: true,
  // Lues au premier tour : la page s'ouvre sans la carte ni les scènes du paquet (`complements.mjs`).
  get levees() { return levees ??= leveesDuPaquet(); },
  survie: { bareme: 'survie' }, prise: { bareme: 'objectifMineur', value: 25 }, combat: { antagoniste: { bareme: 'antagoniste', value: 15 } },
  victoire: [
    { rapport: 0, px: { bareme: 'objectifPrincipal', value: 75 } },
    { rapport: 1.25, px: { bareme: 'objectifPrincipal', value: 90 } },
    { rapport: 1.5, px: { bareme: 'objectifPrincipal', value: 100 } },
  ],
};

/** Les niveaux de difficulté : à la Découverte, des rivaux sans leur élite, trois semaines de répit, un chef et des lieutenants que le Destin garde ;
 *  à l'Aventure, le jeu tel quel ; à la Cité maudite, des rivaux plus nombreux et une bourse réduite. Les dés sont les mêmes à tous. Valeurs
 *  d'adaptation MyEdO/game#5215 */
export const NIVEAUX = {
  decouverte: {
    profilsDeCompagnie: { ...PROFILS, ...profilsDeLIA('decouverte') },
    // Lu à l'ouverture d'une partie, comme ses levées.
    get reglageDuTour(): ReglageDuTour { return { ...REGLAGE_DU_TOUR, repit: { tours: 3 }, lieutenants: { ...LIEUTENANTS, destin: 1 } }; },
  },
  aventure: {},
  'cite-maudite': { profilsDeCompagnie: { ...PROFILS, ...profilsDeLIA('cite-maudite') }, richesseDeDepartDeCompagnie: { gold: 40, silver: 0, brass: 0 } },
} satisfies JeuOuvert<typeof LIVRE>['niveaux'];

/** Les semaines entières du 6 Pflugzeit à Mittherbst. EDO 12 l.154 */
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

/** Les jours du début du calendrier de campagne (`campaignStart`) au 6 Pflugzeit 2512. EDO 12 l.60-202 */
const JOURS_AVANT_L_OUVERTURE = 7;

/** Le début de la campagne : le 6 Pflugzeit 2512, son ouverture (`ouverture`), et l'offre où une bande recrute les siens
 *  chez elle. MyEdO/game#5215 */
export const OUVERTURE: OuvertureDuJeu = {
  date: campaignStart() + JOURS_AVANT_L_OUVERTURE * MINUTES_PER_DAY, flow: ouverture, recrues: { etablissement: 'campement', offre: 'recruter' },
};
