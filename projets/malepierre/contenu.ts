/** LE CONTENU DU PROJET MALEPIERRE (MyEdO/game#6463) : son paquet, la carte de Mordheim, un plateau par quartier et les
 *  ruines où deux bandes se livrent bataille (MyEdO/game#5203, MyEdO/game#5215), le bourg où la bande vend son butin
 *  (MyEdO/game#5219), et l'accès à ses scènes ; les profils de ses compagnies et le réglage de son tour de campagne. */
import {
  campagneDuPaquet, flowFromEffects, MINUTES_PER_DAY, paquetDuJeu,
  type BuiltinCampaign, type FlowDeScene, type ProfilsDeCompagnie, type ReglageDuTour, type Scene,
} from '../../src/noyau';
import { composerLeJeu } from '../../src/hote/catalogue';
import { COMPOSITION, IDS_DES_BANDES, type Bande, type LIVRE } from './livre';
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

/** L'espèce des recrues que les camps et les quartiers offrent à toute bande, hors le Petit Moot. Valeur d'adaptation
 *  MyEdO/game#5215 */
const HUMAINE = 'humains-reiklander';

/** `n` recrues de la créature `ref` du bestiaire. */
const creatures = (n: number, ref: Extract<Recrue, { fiche: unknown }>['fiche']['ref']): Recrue[] =>
  Array.from({ length: n }, () => ({ fiche: { ref } }));

/** Les jours de la semaine du calendrier. EDO 12 l.19-30 */
const JOURS_PAR_SEMAINE = 8;

/** Un profil sans ordres, de toutes ses recrues `liste` : la survie d'une séance à chaque semaine (CRB 076 l.129). Une
 *  menace y garde son lieu, même vaincue (`ordreDeLIA`) ; des candidats n'en reçoivent aucun (`Compagnie.candidats`).
 *  Valeur d'adaptation MyEdO/game#5215 */
const sansOrdres = (liste: readonly Recrue[]): Profil => ({
  effectif: liste.length, recrues: liste, periode: JOURS_PAR_SEMAINE * MINUTES_PER_DAY, recompense: { bareme: 'survie' },
});

/** Un profil aux buts `buts`, de toutes ses recrues `liste` : une portée qui couvre la cité, et un repli sous la moitié de
 *  son effectif. Valeur d'adaptation MyEdO/game#5215 */
const profil = (buts: NonNullable<Profil['ordres']>['buts'], liste: readonly Recrue[]): Profil => ({
  ...sansOrdres(liste), ordres: { buts, portee: 30, heuresParJour: 8, seuilDeRepli: 1 / 2 },
});

/** Chaque bande : les buts de l'IA qui la mène, et la liste entière de ses recrues, son chef au premier rang, longue de son
 *  `effectifMax` moins un au plus. Valeurs d'adaptation MyEdO/game#5215 */
const TROUPES: Readonly<Record<Bande, { buts: Parameters<typeof profil>[0]; liste: readonly Recrue[] }>> = {
  'bande-de-mordheim': { buts: { conquerir: 1, commercer: 0.5, defendre: 0.4 }, liste: [
    ...recrues(2, 'soldat'), ...recrues(1, 'spadassin'), ...recrues(1, 'arquebusier'), ...recrues(1, 'soldat', 'nains'), ...recrues(1, 'voleur', 'halflings'), ...recrues(1, 'eclaireur', 'elfes-sylvains'),
    ...recrues(2, 'soldat'), ...recrues(2, 'spadassin'), ...recrues(2, 'arquebusier'), ...recrues(1, 'voleur')] },
  'mercenaires-de-marienburg': { buts: { conquerir: 0.8, commercer: 0.8, servir: 0.4 }, liste: [
    ...recrues(3, 'soldat'), ...recrues(1, 'duelliste'), ...recrues(2, 'spadassin'), ...recrues(1, 'arquebusier'),
    ...recrues(2, 'soldat'), ...recrues(1, 'duelliste'), ...recrues(2, 'spadassin'), ...recrues(2, 'arquebusier')] },
  'soeurs-de-sigmar': { buts: { conquerir: 1, defendre: 0.5, chasser: 0.3 }, liste: [
    ...recrues(3, 'pretre-guerrier'), ...recrues(4, 'nonne'), ...recrues(2, 'pretre-guerrier'), ...recrues(5, 'nonne')] },
  repurgateurs: { buts: { chasser: 1, conquerir: 0.3 }, liste: [
    ...recrues(2, 'repurgateur'), ...recrues(1, 'pretre-guerrier'), ...recrues(2, 'flagellant'), ...creatures(2, 'chien-de-chasse'),
    ...recrues(1, 'repurgateur'), ...recrues(2, 'flagellant'), ...creatures(1, 'chien-de-chasse')] },
  'culte-des-possedes': { buts: { conquerir: 1, commercer: 0.5 }, liste: [
    ...creatures(1, 'sorcier-du-chaos'), ...creatures(3, 'cultiste-du-chaos'), ...creatures(2, 'mutant'), ...creatures(1, 'gor'),
    ...creatures(3, 'cultiste-du-chaos'), ...creatures(2, 'mutant'), ...creatures(2, 'gor')] },
  'clan-eshin': { buts: { conquerir: 1 }, liste: [
    ...creatures(1, 'coureur-d-egouts'), ...creatures(2, 'coureur-nocturne'), ...creatures(2, 'skaven'), ...creatures(1, 'jeune-skaven'), ...creatures(1, 'rat-geant'),
    ...creatures(1, 'coureur-d-egouts'), ...creatures(3, 'skaven'), ...creatures(4, 'jeune-skaven'), ...creatures(3, 'rat-geant'), ...creatures(1, 'rat-ogre')] },
  'morts-vivants': { buts: { conquerir: 1, defendre: 0.5 }, liste: [
    ...creatures(1, 'necromancien'), ...creatures(1, 'vampire'), ...creatures(2, 'goule-de-crypte'), ...creatures(2, 'zombie'), ...creatures(1, 'loup-funeste'),
    ...creatures(2, 'goule-de-crypte'), ...creatures(3, 'zombie'), ...creatures(2, 'loup-funeste')] },
  'peaux-vertes': { buts: { conquerir: 1, chasser: 0.5 }, liste: [
    ...creatures(2, 'guerrier-orc'), ...creatures(1, 'archer-orc'), ...creatures(3, 'gobelin'), ...creatures(1, 'squig'),
    ...creatures(2, 'guerrier-orc'), ...creatures(2, 'archer-orc'), ...creatures(4, 'gobelin'), ...creatures(1, 'chamane-orc-sauvage'), ...creatures(2, 'squig'), ...creatures(1, 'troll')] },
};

/** Les premiers rangs de sa liste (`TROUPES`) qu'une bande de l'IA engage. Valeur d'adaptation MyEdO/game#5215 */
const RANGS_DE_L_IA = 7;

/** Les profils : par bande, celui de l'IA qui la mène et celui des recrues qu'elle s'offre chez elle (`recrues-<bande>`) ;
 *  les menaces, les candidats qu'un lieu offre au groupe (l'Effet `offrirDesRecrues`). Effectifs, métiers et buts, valeurs
 *  d'adaptation MyEdO/game#5215 */
export const PROFILS: ProfilsDeCompagnie<typeof LIVRE> = {
  ...Object.fromEntries(IDS_DES_BANDES.flatMap((id) => [
    [id, profil(TROUPES[id].buts, TROUPES[id].liste.slice(0, RANGS_DE_L_IA))], [`recrues-${id}`, sansOrdres(TROUPES[id].liste)],
  ])),
  'choses-du-bois-mort': sansOrdres(creatures(3, 'choses-du-bois-mort')),
  'morts-sans-repos': sansOrdres([...creatures(2, 'squelette'), ...creatures(4, 'zombie')]),
  'courtisans-mutes': sansOrdres(creatures(6, 'mutant')),
  'forcats-evades': sansOrdres(recrues(8, 'hors-la-loi')),
  'gladiateurs-mutes': sansOrdres([...recrues(2, 'gladiateur'), ...creatures(2, 'mutant')]),
  'la-bete': sansOrdres(creatures(1, 'troll')),
  'recrues-d-essen': sansOrdres((['soldat', 'chasseur', 'medecin', 'voleur', 'duelliste', 'eclaireur'] as const).flatMap((c) => recrues(1, c, HUMAINE))),
  'recrues-hors-la-loi': sansOrdres(recrues(4, 'hors-la-loi', HUMAINE)),
  'recrues-du-petit-moot': sansOrdres((['voleur', 'eclaireur', 'herboriste', 'milicien'] as const).flatMap((c) => recrues(1, c, 'halflings'))),
  'recrues-de-l-amphitheatre': sansOrdres(recrues(3, 'gladiateur', HUMAINE)),
  'recrues-de-la-porte-sud': sansOrdres([...recrues(2, 'soldat', HUMAINE), ...recrues(2, 'spadassin', HUMAINE)]),
};

/** La levée de chaque bande, sous son profil et le nom de sa compagnie de départ, au plafond d'une compagnie. Valeur
 *  d'adaptation MyEdO/game#5215 */
const LEVEES: NonNullable<ReglageDuTour['levees']> = Object.fromEntries(paquetDuJeu(malepierre).worldMap!.places
  .flatMap((p) => p.compagnies ?? []).filter((c) => IDS_DES_BANDES.some((id) => id === c.profil))
  .map(({ profil: id, label }) => [id, { profil: id, label, rythme: { semaines: 2 }, plafond: 1 }]));

/** Le tour d'une semaine, ses rencontres jouées, l'objectif principal au vainqueur, plus haut contre plus fort que lui
 *  (CRB 076 l.137), et la fouille du vainqueur (MyEdO/game#5274). Valeur d'adaptation MyEdO/game#5215 */
export const REGLAGE_DU_TOUR: ReglageDuTour = {
  duree: { semaines: 1 }, rencontre: RENCONTRE_DE_LA_BATAILLE, levees: LEVEES, rencontres: 'jouees', fouille: 'apresVictoire',
  victoire: [
    { rapport: 0, px: { bareme: 'objectifPrincipal', valeur: 50 } },
    { rapport: 1.25, px: { bareme: 'objectifPrincipal', valeur: 75 } },
    { rapport: 1.5, px: { bareme: 'objectifPrincipal', valeur: 100 } },
  ],
};

/** Les semaines entières du 6 Pflugzeit à Mittherbst. EDO 12 l.155 */
const SEMAINES_DE_LA_CAMPAGNE = 24;

/** L'ouverture de la campagne, celle du paquet : au plateau du bourg, le drapeau de Mittherbst daté ; à celui de la Fosse,
 *  l'attitude des Sœurs de Sigmar et des répurgateurs envers chaque bande sans relation hostile avec eux, relue chaque semaine :
 *  hostiles si elle tient la Fosse ou le Quartier Pauvre, neutres sinon. La paie de ces deux quartiers les retourne dès la
 *  prise (`MapPlace.rapporte`). Valeur d'adaptation MyEdO/game#5215 */
export function ouverture(): FlowDeScene {
  const flowDe = (scene: string, id: string) => sceneDuPaquet(scene).triggers.find((d) => d.id === id)!.flow;
  const attitude = flowDe('quartier-fosse', 'attitude-des-sigmarites');
  return { kind: 'sequence', etapes: [flowDe('bourg', 'ouverture'), flowFromEffects(Array.from({ length: SEMAINES_DE_LA_CAMPAGNE }, (_, i) => (
    { type: 'delayedEffect' as const, afterDays: (i + 1) * JOURS_PAR_SEMAINE, flow: attitude })))] };
}
