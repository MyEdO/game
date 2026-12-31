/** LE CONTENU DU PROJET UBERSREIK (MyEdO/game#5994) : la taille de son groupe, ce qu'il déclare à l'ouverture de sa
 *  partie, dont les profils des compagnies de l'IA et le réglage de son tour de campagne, et sa campagne, le paquet du
 *  plan redessiné d'Ubersreik et de son duché (`ContenuDUnJeu`, `src/hote/contenu.ts`), remis à sa partie (`partie.ts`). */
import type { ContenuDUnJeu } from '../../src/hote/contenu';
import { campagneDuPaquet, FORMAT_DES_CONTENUS_DE_PROJET, type BuiltinCampaign, type ProfilsDeCompagnie, type ReglageDuTour } from '../../src/noyau';
import ubersreikProjet from './ubersreik-projet.json';

/** Le paquet du projet : le duché d'Ubersreik, ses fiefs, ses lieux et ses routes, et le plan de la ville, ses quartiers et
 *  leurs établissements, les compagnies de départ, la scène de rencontre de chacun des lieux et celles des rues et des
 *  routes. MyEdO/game#5994, MyEdO/game#7553 */
export const ubersreik: BuiltinCampaign = campagneDuPaquet(ubersreikProjet, 'ubersreik-projet.json');

/** Une recrue de profil. */
type Recrue = ProfilsDeCompagnie[string]['recrues'][number];

/** La fiche d'une recrue du bestiaire. */
type FicheDeRecrue = Extract<Recrue, { fiche: unknown }>['fiche'];

/** `n` recrues de la créature `ref` du bestiaire, au parcours des carrières `carrieres` quand elle en a un
 *  (`ParcoursDeCarriere`). */
const creatures = (n: number, ref: FicheDeRecrue['ref'], carrieres?: NonNullable<FicheDeRecrue['parcours']>['carrieres']): Recrue[] =>
  Array.from({ length: n }, () => ({ fiche: carrieres ? { ref, parcours: { carrieres } } : { ref } }));

/** `n` recrues de la carrière `carriere`, engagées avec `or` couronnes, sans le sou par défaut. */
const recrues = (n: number, carriere: Extract<Recrue, { carriere: unknown }>['carriere'], or = 0): Recrue[] =>
  Array.from({ length: n }, () => ({ carriere, budget: { px: 0, argent: { gold: or, silver: 0, brass: 0 } } }));

/** `n` mercenaires de métier. */
const mercenaires = (n: number): Recrue[] => creatures(n, 'soldat-mercenaire-aguerri', { soldat: 2 });

/** Les ordres d'un profil. */
type Ordres = NonNullable<ProfilsDeCompagnie[string]['ordres']>;

/** Un profil des compagnies de départ, aux buts `buts`, de toutes ses recrues `liste` : une recrue par jour, à une portée
 *  de `portee` km, par défaut d'un kilomètre, la traversée de la ville, huit heures de marche par jour, un repli sous la
 *  moitié de son effectif, et ni chasse ni conquête où elle n'aligne pas deux des siens pour trois adversaires, sauf ce que `propres` y change. Valeur
 *  d'adaptation MyEdO/game#5994, MyEdO/game#6081, MyEdO/game#7553, MyEdO/game#7566 */
const profil = (buts: Ordres['buts'], liste: readonly Recrue[], portee = 1, propres: Partial<Ordres> = {}): ProfilsDeCompagnie[string] => ({
  effectif: liste.length, recrues: liste,
  periode: 24 * 60, recompense: { bareme: 'seance/bonne' }, ordres: { buts, portee, heuresParJour: 8, seuilDeRepli: 1 / 2, rapportMin: 2 / 3, ...propres },
});

/** La portée, en km, d'une compagnie du duché : la journée de route d'un coureur de routes, la demi-journée d'une garde
 *  de fief, qui ne quitte pas ses terres. Valeur d'adaptation MyEdO/game#7553 */
const PORTEE = { route: 30, fief: 15 } as const;

/** Les buts des compagnies du duché, par rôle : la garde et la patrouille défendent leurs places, la harde son
 *  repaire, les veneurs et les gobelins chassent, les brigands guettent les voyageurs (DSLF 099 l.7) ; la chasse aux
 *  délits de la ville reste au Guet. Valeur d'adaptation MyEdO/game#7553 */
const GARDIEN = { defendre: 1 } as const;
const CHASSEUR = { chasser: 1, defendre: 0.6 } as const;
const BRIGAND = { detrousser: 1 } as const;

/** Le profil d'une armée du duché, de `n` soldats en fiches : elle défend ses places à une journée de route, et prend celles de qui est en guerre avec les siens. Valeur d'adaptation
 *  MyEdO/game#7708 */
const armee = (n: number): ProfilsDeCompagnie[string] => {
  const base = profil({ ...GARDIEN, conquerir: 0.5 }, recrues(n, 'soldat'), PORTEE.route);
  return { ...base, ordres: { ...base.ordres!, conquetesDeGuerre: true } };
};

/** Les profils de la ville, un par puissance, chacun des membres que le livre d'Ubersreik de la Boîte d'initiation lui
 *  donne : la patrouille du Guet d'un sergent et de trois hommes, les gangs du Baron de voyous et d'un voleur, leurs contrebandiers (« Dunkelfeucht »), les
 *  rançonneurs Havrebas halflings, les Doigts Crochus, voleurs et prêtre de Ranald. Le Guet chasse et défend, les gangs
 *  vivent de leurs délits, conquièrent et chassent, les Doigts Crochus tiennent leur tripot. Chaque recrue porte la
 *  carrière de son rôle : le sergent Sergent de la Milice, l'homme du Guet Milicien, le voyou et le halfling
 *  Coupe-jarret, le racketteur Rançonneur, le voleur Voleur, le contrebandier Contrebandier, le voleur aguerri Maître voleur, le prêtre de Ranald
 *  Prêtre-voleur. Les chasseurs de primes vivent des avis du tableau de la Marktplatz (DSLF 104 l.43-65), et le recherché,
 *  un voleur qui a son nom sur l'avis, se terre, sans but. Valeur
 *  d'adaptation MyEdO/game#5993 (passages cités), MyEdO/game#5994, MyEdO/game#6083, MyEdO/game#7420,
 *  MyEdO/game#7467, MyEdO/game#7495 */
const PROFILS_DE_LA_VILLE: ProfilsDeCompagnie = {
  'patrouille-du-guet': profil({ chasser: 1, defendre: 0.6 }, [...creatures(1, 'sergent-du-guet', { milicien: 3 }), ...creatures(3, 'homme-du-guet', { milicien: 2 })]),
  'bande-du-baron': profil({ sevir: 1.5, conquerir: 1, chasser: 0.6 }, [...creatures(3, 'voyou', { ranconneur: 1 }), ...creatures(1, 'voleur', { voleur: 2 })]),
  contrebandiers: profil({ sevir: 1.5, defendre: 0.8 }, creatures(3, 'contrebandier', { contrebandier: 2 })),
  'bande-havrebas': profil({ sevir: 1.5, conquerir: 1, chasser: 0.6 }, [...creatures(2, 'halfling', { ranconneur: 1 }), ...creatures(2, 'racketteur', { ranconneur: 2 })]),
  'doigts-crochus': profil({ sevir: 1, defendre: 0.8 }, [...creatures(2, 'voleur', { voleur: 2 }), ...creatures(1, 'voleur-aguerri', { voleur: 3 }), ...creatures(1, 'pretre-voleur-de-ranald-niveau-2', { 'pretre-voleur': 2 })]),
  'chasseurs-de-primes': profil({ servir: 1 }, creatures(2, 'chasseur-de-primes-dslf', { 'chasseur-de-primes': 2 })),
  recherche: profil({}, [{ carriere: 'voleur', budget: { px: 0, argent: { gold: 0, silver: 0, brass: 0 } } }]),
};

/** Les profils du duché, un par rôle, aux effectifs et aux membres de ceux de Chroniques : la patrouille routière, les
 *  brigands, les gobelins de la Mort Rampante, la harde ; la troupe qu'un seigneur ou l'armée met en campagne, six, huit ou douze
 *  soldats à sa tête et trente, cent ou deux cents en nombre (`troupe`), pris à une garnison qui en compte deux cents au plus, trois à quatre
 *  cents, ou mille (`MapPlace.effectif` ; BI, « La province d'Ubersreik », table des garnisons) ; les veneurs du graf Steirlich, qui chassent les bandits sur ses terres (BI, « Les Duchés de Grauwerk et
 *  de Karstadt ») ; un bélier au régiment et à la forte troupe ; le convoi de la Guilde des Marchands (BI, « La Guilde des
 *  Marchands »), un marchand à quarante couronnes, un muletier et deux gardes, sur un chariot léger ; chacun prend en plus
 *  un homme de son métier qui se présente, le convoi un garde et un soldat (MyEdO/game#7781) ; les Maraudeurs de Trott, leur capitaine et son second, et la Compagnie
 *  Nuvala, qui doutait de lui et cherche un autre maître (AU2 55 l.17-71) ; les morts sans repos du Pilier solitaire (BI, « Le Comté du Val de la Veuve »), qui ne se replient jamais. Valeur d'adaptation MyEdO/game#7553,
 *  MyEdO/game#7632, MyEdO/game#7625, MyEdO/game#7672, MyEdO/game#7495, MyEdO/game#7860 */
const PROFILS_DU_DUCHE: ProfilsDeCompagnie = {
  'patrouille-routiere': { ...profil(GARDIEN, recrues(4, 'patrouilleur-routier'), PORTEE.route), accueille: ['patrouilleur-routier'] },
  troupe: { ...profil(GARDIEN, recrues(6, 'soldat'), PORTEE.fief), troupe: 30, accueille: ['soldat'] },
  'forte-troupe': { ...armee(8), troupe: 100, engins: ['belier-ade2'], accueille: ['soldat'] },
  regiment: { ...armee(12), troupe: 200, engins: ['belier-ade2'], accueille: ['soldat'] },
  veneurs: { ...profil(CHASSEUR, [...recrues(3, 'garde-chasse'), ...recrues(2, 'soldat')], PORTEE.route), accueille: ['garde-chasse'] },
  brigands: { ...profil(BRIGAND, [...recrues(2, 'hors-la-loi'), ...creatures(3, 'brigand')], PORTEE.route), accueille: ['hors-la-loi'] },
  gobelins: profil(CHASSEUR, creatures(6, 'gobelin-des-forets'), PORTEE.route),
  'convoi-de-la-guilde': { ...profil({ commercer: 1 }, [...recrues(1, 'marchand', 40), ...recrues(1, 'muletier'), ...recrues(2, 'soldat')], PORTEE.route), vehicules: ['chariot-leger'], accueille: ['garde', 'soldat'] },
  harde: profil(GARDIEN, [...creatures(1, 'chamane-brey'), ...creatures(2, 'gor'), ...creatures(3, 'ungor')], PORTEE.fief),
  maraudeurs: { ...profil({ ...GARDIEN, conquerir: 0.5 }, [{ fiche: { ref: 'absolem-trott', nom: 'Absolem Trott', parcours: { carrieres: { soldat: 4 } } } }, { fiche: { ref: 'vidar-skarost', nom: 'Vidar Skarost', parcours: { carrieres: { soldat: 3 } } } }, ...mercenaires(6)], PORTEE.route), accueille: ['soldat'] },
  'compagnie-nuvala': { ...profil({ ...GARDIEN, conquerir: 0.5 }, [{ fiche: { ref: 'sous-officier', nom: 'Nuvala', parcours: { carrieres: { soldat: 3 } } } }, ...mercenaires(5)], PORTEE.route), accueille: ['soldat'] },
  'morts-sans-repos': profil(CHASSEUR, [...creatures(4, 'zombie'), ...creatures(2, 'squelette')], PORTEE.fief, { seuilDeRepli: undefined }),
};

/** Les équipes des repaires des héros, à deux : les gros bras d'un gang vivent de leurs délits en ville, les hors-la-loi d'une
 *  bande guettent les voyageurs, et sévissent faute de route. Valeur d'adaptation MyEdO/game#7728 */
const PROFILS_DES_EQUIPES: ProfilsDeCompagnie = {
  'equipe-de-gang': profil({ sevir: 1 }, creatures(2, 'racketteur-dslf', { ranconneur: 2 })),
  'equipe-de-bande': profil({ detrousser: 1, sevir: 0.8 }, creatures(2, 'hors-la-loi-dslf', { 'hors-la-loi': 2 }), PORTEE.fief),
};

const PROFILS: ProfilsDeCompagnie = { ...PROFILS_DE_LA_VILLE, ...PROFILS_DU_DUCHE, ...PROFILS_DES_EQUIPES };

/** La levée de chaque puissance de la ville, sous le profil de ses compagnies de départ, au plafond de celles-ci plus
 *  une : les gangs chaque semaine, le Guet et les Doigts Crochus chaque quinzaine ; les chasseurs de primes chaque quinzaine,
 *  une compagnie ; le tribunal recherche un voleur de plus chaque semaine, quatre au plus, chacun caché dans la ville sous un
 *  mandat tiré (DSLF 104 l.67-90). Valeur d'adaptation MyEdO/game#6081, MyEdO/game#7467 */
const LEVEES_DE_LA_VILLE: NonNullable<ReglageDuTour['levees']> = {
  'guet-d-ubersreik': { profil: 'patrouille-du-guet', label: 'Levée du Guet', rythme: { semaines: 2 }, plafond: 4 },
  'gangs-du-baron': { profil: 'bande-du-baron', label: 'Levée du Baron', rythme: { semaines: 1 }, plafond: 4 },
  'clan-havrebas': { profil: 'bande-havrebas', label: 'Levée des Havrebas', rythme: { semaines: 1 }, plafond: 3 },
  'doigts-crochus': { profil: 'doigts-crochus', label: 'Levée des Doigts Crochus', rythme: { semaines: 2 }, plafond: 2 },
  'chasseurs-de-primes': { profil: 'chasseurs-de-primes', label: 'Chasseurs de primes', rythme: { semaines: 2 }, plafond: 1 },
  recherches: {
    profil: 'recherche', label: 'Recherché', rythme: { semaines: 1 }, plafond: 4, cachee: true,
    puis: [{ op: 'tirageCommun', table: { id: 'mandat-du-tribunal' }, target: 'heros' }],
  },
};

/** La levée de chaque faction qui a des compagnies de départ au duché, sous le profil de celles-ci, au plafond de celles-ci
 *  plus une, la harde seule, les morts du Pilier toutes les trois semaines : les gardiens chaque quinzaine, les pillards chaque semaine ; l'armée en a deux au plus, ses
 *  garnisons tenant leurs lieux. Valeur d'adaptation MyEdO/game#7553, MyEdO/game#7672, MyEdO/game#7495 */
const LEVEES_DU_DUCHE: NonNullable<ReglageDuTour['levees']> = {
  'service-imperial-des-patrouilleurs-routiers': { profil: 'patrouille-routiere', label: 'Levée de la patrouille routière', rythme: { semaines: 2 }, plafond: 3 },
  'armee-reguliere-du-reikland': { profil: 'troupe', label: 'Levée de l’armée', rythme: { semaines: 2 }, plafond: 2 },
  'maison-jungfreud': { profil: 'regiment', label: 'Levée des von Jungfreud', rythme: { semaines: 2 }, plafond: 3 },
  'maison-aschaffenberg': { profil: 'troupe', label: 'Levée des Aschaffenberg', rythme: { semaines: 2 }, plafond: 1 },
  'maison-bruner': { profil: 'forte-troupe', label: 'Levée des von Bruner', rythme: { semaines: 2 }, plafond: 2 },
  'maison-schluessel': { profil: 'troupe', label: 'Levée des von Schluessel', rythme: { semaines: 2 }, plafond: 1 },
  'maison-schadelfaust': { profil: 'troupe', label: 'Levée des Schadelfaust', rythme: { semaines: 2 }, plafond: 1 },
  'guilde-des-marchands-d-ubersreik': { profil: 'convoi-de-la-guilde', label: 'Convoi de la Guilde des Marchands', rythme: { semaines: 2 }, plafond: 2 },
  bandits: { profil: 'brigands', label: 'Levée des brigands', rythme: { semaines: 1 }, plafond: 3 },
  'gobelins-des-forets': { profil: 'gobelins', label: 'Levée de la Mort Rampante', rythme: { semaines: 1 }, plafond: 3 },
  'hommes-betes': { profil: 'harde', label: 'Levée de la harde', rythme: { semaines: 1 }, plafond: 1 },
  'morts-sans-repos': { profil: 'morts-sans-repos', label: 'Morts sans repos', rythme: { semaines: 3 }, plafond: 2 },
};

const LEVEES: NonNullable<ReglageDuTour['levees']> = { ...LEVEES_DE_LA_VILLE, ...LEVEES_DU_DUCHE };

/** Les soldats de l'armée et des maisons du duché se font brigands quand nul ne les reprend. AA 09 l.11 ; valeur d'adaptation MyEdO/game#7713 */
const DESERTEURS: NonNullable<ReglageDuTour['deserteurs']> = {
  faction: 'bandits', profil: 'brigands', label: 'Bande de déserteurs',
  de: ['armee-reguliere-du-reikland', 'maison-jungfreud', 'maison-aschaffenberg', 'maison-bruner', 'maison-schluessel', 'maison-schadelfaust'],
};

/** L'équipe qu'envoie chaque repaire d'un héros. Valeur d'adaptation MyEdO/game#7728 */
const EQUIPES: NonNullable<ReglageDuTour['equipes']> = {
  gang: { poste: 'gros-bras', profil: 'equipe-de-gang', label: 'Gros bras du gang', faction: 'gangs-des-aventuriers', enVille: true },
  'bande-de-hors-la-loi': { poste: 'hors-la-loi', profil: 'equipe-de-bande', label: 'Hommes de la bande', faction: 'bandes-des-aventuriers' },
};

/** Le tour d'un jour, la rencontre `rencontre` de chaque scène de lieu (le plateau de son quartier), les levées
 *  (`LEVEES`) et les équipes des repaires (`EQUIPES`) ; une rencontre de rue se joue au combat de sa rue (`MapRoute.ambush`). Valeur d'adaptation
 *  MyEdO/game#5994, MyEdO/game#6081, MyEdO/game#6082 ; le groupe n'y sait d'une autre bande que ce qu'il voit, éclaire ou file, MyEdO/game#7801 */
const REGLAGE_DU_TOUR: ReglageDuTour = { duree: 24 * 60, rencontre: 'rencontre', levees: LEVEES, equipes: EQUIPES, deserteurs: DESERTEURS, rencontres: 'jouees', vue: 'sur-place', eclaireurs: true, pistage: true };

/** Les héros qu'engage son groupe, le carnet de ses visites en ville, aucune succession de patron, aucune réserve, aucune richesse
 *  de départ de compagnie, les profils de ses compagnies et le réglage du tour, sa composition où la guerre coûte (ADE II 27 l.41-42) et où le terrain compte (DSLF 113) ; sa
 *  seule campagne, ni scénario de test ni fiche de dossier. */
export const contenu: ContenuDUnJeu = {
  id: 'ubersreik',
  formatDuContenu: FORMAT_DES_CONTENUS_DE_PROJET.ubersreik,
  successionDuPatron: null,
  offreLesPretires: true,
  richesseDeDepartDeCompagnie: null,
  profilsDeCompagnie: PROFILS, reglageDuTour: REGLAGE_DU_TOUR,
  composition: { proseVO: 'enClair', regles: { 'cout-de-la-guerre': true, 'voyage-en-pleine-nature': true } },
  tailleDuGroupe: 4,
  campagnes: [ubersreik],
  scenarios: [],
};
