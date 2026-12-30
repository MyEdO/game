/** LE CONTENU DU PROJET MALEPIERRE (MyEdO/game#6463) : son paquet, la carte de Mordheim, un plateau par quartier et les
 *  ruines où deux bandes se livrent bataille (MyEdO/game#5203, MyEdO/game#5215), le bourg où la bande vend son butin
 *  (MyEdO/game#5219), et l'accès à ses scènes ; les profils de ses compagnies et ses réglages (`reglages.json`). */
import {
  adresseDeCreation, campagneDuPaquet, MINUTES_PER_DAY, paquetDuJeu, type BuiltinCampaign, type ProfilsDeCompagnie, type Scene,
} from '../../src/noyau';
import { composerLeJeu } from '../../src/hote/catalogue';
import { niveauDeBase, reglagesDuJeu, type ProjetDeCampagne } from '../../src/hote/jeuDeCampagne';
import { COMPOSITION, IDS_DES_BANDES, type Bande, type LIVRE } from './livre';
import { garanti } from '../../src/lib/garanti';
import { tableTotale } from '../../src/lib/tableTotale';
import malepierreProjet from './malepierre-projet.json';
import reglages from './reglages.json';

/** Le paquet du projet et ses scènes, jugés sous la composition du jeu. */
export const malepierre: BuiltinCampaign = campagneDuPaquet(malepierreProjet, 'malepierre-projet.json', composerLeJeu(COMPOSITION));

/** Les réglages de la campagne, jugés sous sa composition. MyEdO/game#5215 */
export const REGLAGES = reglagesDuJeu(reglages, 'reglages.json', COMPOSITION);

/** La rencontre de chaque plateau, dont la bande adverse tient le camp ennemi. */
export const RENCONTRE_DE_LA_BATAILLE = REGLAGES.tour.rencontre;

/** La scène `id` du paquet, une copie neuve à chaque appel (`paquetDuJeu`). */
export const sceneDuPaquet = (id: string): Scene => paquetDuJeu(malepierre).scenes.find((s) => s.id === id)!;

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

const metierDe = (r: Recrue): string => ('fiche' in r ? r.fiche.ref : r.carriere);

/** Les hommes que la semaine 0 prête à la bande `id` : les premiers de sa liste derrière son chef, sauf ceux des métiers `jamais`. */
const troupePretee = (id: Bande): readonly Recrue[] => {
  const { jamais, pretes } = REGLAGES.semaineZero;
  return TROUPES[id].liste.slice(1).filter((r) => !jamais.includes(metierDe(r))).slice(0, pretes);
};

/** Les profils des bandes que mène l'IA sous la règle `rivaux` d'un niveau : combien de rangs de leur liste (`TROUPES`) elles engagent, et si leur élite, les métiers qui ne sont
 *  pas des troupiers, et leurs francs-tireurs en sont. MyEdO/game#5215 */
const profilsDeLIA = ({ rangs, troupiers }: NonNullable<ReturnType<typeof niveauDeBase>['rivaux']>): Record<Bande, Profil> => tableTotale(IDS_DES_BANDES, (id) => {
  const { buts, liste: [chef, ...hommes], francs: enPlus } = TROUPES[id];
  const engages = troupiers ? hommes.filter((r) => REGLAGES.troupiers.includes(metierDe(r))) : hommes;
  return profil(buts, [chef, ...engages].slice(0, rangs), troupiers ? [] : enPlus);
});

/** Les profils : par bande, celui de l'IA qui la mène et celui des recrues qu'elle s'offre chez elle (`recrues-<bande>`) ;
 *  les menaces, les candidats qu'un lieu offre au groupe (l'Effet `offrirDesRecrues`). Effectifs, métiers et buts, valeurs
 *  d'adaptation MyEdO/game#5215 */
export const PROFILS: ProfilsDeCompagnie<typeof LIVRE> = {
  ...profilsDeLIA(garanti(niveauDeBase(REGLAGES).rivaux, 'rivaux', 'règle du niveau de base')),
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

/** Le projet, tel que son jeu et sa campagne se bâtissent (`contenuDuJeu`, `campagneDuProjet`). */
export const PROJET: ProjetDeCampagne<typeof LIVRE> = {
  id: 'malepierre', composition: COMPOSITION, document: malepierreProjet, campagne: malepierre, reglages: REGLAGES, profils: PROFILS,
  auNiveau: profilsDeLIA, troupe: (faction) => troupePretee(faction as Bande),
};
