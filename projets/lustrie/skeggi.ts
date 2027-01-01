/** LE CONTENU DE SKEGGI ET PAHUAX (MyEdO/game#7005, MyEdO/game#7011) : la partie de campagne d'un héros sous le cœur 5e,
 *  au tour d'une semaine, sur la carte de son paquet (`skeggi-projet.json`) ; ses compagnies, leurs profils et la levée
 *  des navires de chaque semaine (`ContenuDUnJeu`, `src/hote/contenu.ts`), remis à sa partie (`partieDeCampagne`). */
import { composerLeJeu } from '../../src/hote/catalogue';
import type { ContenuDUnJeu } from '../../src/hote/contenu';
import { partieDeCampagne } from '../../src/hote/partieDeCampagne';
import { campagneDuPaquet, idDeLieuSchema, PA_PER_CO, type BuiltinCampaign, type ProfilsDeCompagnie, type ReglageDuTour } from '../../src/noyau';
import { CARACTERES_DE_SKEGGI } from './caracteres';
import composition from './composition.json';
import { prets } from './herosPrets';
import skeggiProjet from './skeggi-projet.json';
import { TEXTES_COURTS } from './textes';

const surLeHeros = (...ops: object[]) => ({ kind: 'effet', effet: { type: 'ops', on: 'heros', ops } });

/** Ce que rapporte au thrall une semaine réussie au service du sterk : deux couronnes d'or, et une par DR. */
const PECULE = surLeHeros({ op: 'money', montant: { brass: { times: { of: { sum: [2, { dr: true }] }, facteur: PA_PER_CO } } } });
const auService = (skill: object) => ({ kind: 'test', test: { skill, difficulty: 'intermediaire' }, reussite: PECULE, echec: { kind: 'sequence', etapes: [] } });

/** Le plan du marin de drakkar, qui apprend d'abord la voile du knarr : ses Compétences offertes par la carrière de Marin dans les deux éditions, niveau
 *  par niveau (careerLevels.json `marin-1` à `-4`, `marin-5e-1` à `-4`). MDG 54 l.93 ; valeur d'adaptation MyEdO/game#8024 */
const PLAN_DU_MARIN = {
  id: 'marin-de-drakkar', type: 'plans-de-carriere', label: 'Marin de drakkar', maison: 'plan du marin de drakkar des équipages de Skeggi et de Port Reaver, MyEdO/game#8024', carriere: { id: 'marin' },
  talents: {},
  skills: { 1: [{ id: 'voile', spec: 'drakkar' }, { id: 'ramer' }, { id: 'corps-a-corps', spec: 'bagarre' }], 2: [{ id: 'corps-a-corps', spec: 'base' }, { id: 'esquive' }], 3: [{ id: 'commandement' }], 4: [{ id: 'orientation' }] },
  characteristics: { 1: ['agilite', 'dexterite'], 2: ['capacite-de-combat'], 3: ['initiative'], 4: ['intelligence'] },
  equipement: { 1: [{ id: 'arme-simple' }, { id: 'ration' }, { id: 'ration' }, { id: 'ration' }], 2: [{ id: 'plastron-de-cuir' }] },
} as const;

/** Le livre de Skeggi : ce que son paquet écrit (`composition.json` : ses peuples sous le cœur 5e, que ses débuts et ses héros prêts demandent et que le livre de base laisse à leurs suppléments, CRB 116 l.7, MyEdO/game#7827 ; le Skink lettré, Lustria 54 l.89 ; Lustria 56 l.23-33 ; Lustria 57 l.41), le plan de ses marins (`PLAN_DU_MARIN`), et le service du thrall, qui se bat pour son sterk ou endure,
 *  et gagne de quoi se racheter. Valeur d'adaptation MyEdO/game#7658 */
const LIVRE_DE_SKEGGI = {
  ...composition.livre,
  'plans-de-carriere.json': [PLAN_DU_MARIN],
  'activities.json': [{
    id: 'servir-le-sterk', type: 'activities', label: 'Servir le sterk', icon: 'repos/chope', contexts: ['interlude'],
    source: { book: 'lustria', page: 41 }, maison: 'Le livre montre les thralls des jakkers sans dire qu’ils gagnent quoi que ce soit : deux couronnes d’or pour une semaine réussie, et une de plus par DR, sur les dix de la liberté.',
    enGeole: { seulement: true }, when: { kind: 'etablissements', sortes: ['maison-de-maitre'], min: 1 }, refus: { texte: 'Seul un thrall sert un maître.' }, temps: { activites: 1 },
    flow: { kind: 'choix', invite: 'Se battre pour amuser le sterk plutôt que d’endurer ses corvées ?', options: [{ id: 'combats', label: 'Se battre', flow: auService({ id: 'corps-a-corps', spec: 'bagarre' }) }, { id: 'corvees', label: 'Endurer les corvées', flow: auService({ id: 'resistance' }) }] },
    stake: [{ genre: 'reussite', titre: 'Réussite', effet: 'deux couronnes d’or, et une par DR, à mettre de côté pour racheter sa liberté.' }, { genre: 'echec', titre: 'Échec', effet: 'une semaine de coups, et rien à mettre de côté.' }], stakeForm: 'descripteur',
  }],
};

/** Les profils des compagnies de Skeggi, sous son livre. */
type Profils = ProfilsDeCompagnie<typeof LIVRE_DE_SKEGGI>;

/** Une recrue de profil. */
type Recrue = Profils[string]['recrues'][number];

/** `n` recrues de la carrière `carriere`, engagées sans PX et avec `or` couronnes d'or (absent : aucune) : la partie au
 *  cœur 5e n'engage que des héros bâtis sous son édition, et chacune reçoit à l'engagement la richesse de départ de son
 *  Statut (`richesseDeLEngagement`). */
const recrues = (n: number, carriere: Extract<Recrue, { carriere: unknown }>['carriere'], or = 0): Recrue[] =>
  Array.from({ length: n }, () => ({ carriere, budget: { px: 0, argent: { gold: or, silver: 0, brass: 0 } } }));

/** `n` marins de drakkar (`PLAN_DU_MARIN`), 50 PX chacun, de quoi savoir la voile, et `or` couronnes d'or (absent : aucune). Valeur d'adaptation MyEdO/game#8024 */
const marins = (n: number, or = 0): Recrue[] => Array.from({ length: n }, () => ({ carriere: 'marin', plan: 'marin-de-drakkar', budget: { px: 50, argent: { gold: or, silver: 0, brass: 0 } } }));

/** `n` recrues de la créature `ref` du bestiaire. */
const creatures = (n: number, ref: Extract<Recrue, { fiche: unknown }>['fiche']['ref']): Recrue[] =>
  Array.from({ length: n }, () => ({ fiche: { ref } }));

type OrdresDuProfil = NonNullable<Profils[string]['ordres']>;

/** Un profil des compagnies, aux buts `buts`, de toutes ses recrues `liste` : une recrue tous les `jours` jours, à une portée de `portee` km,
 *  huit heures de marche par jour, un repli sous la moitié de son effectif, au moins `rapportMin` homme pour un en face, deux pour trois par défaut, pour
 *  attaquer, et `preparation`, ce qu'il se procure avant de marcher, ses vivres et ses Bandages par défaut, une couronne
 *  d'or toujours gardée en bourse. Valeur d'adaptation MyEdO/game#7011, MyEdO/game#7672, MyEdO/game#5602 */
const profil = (buts: OrdresDuProfil['buts'], liste: readonly Recrue[], preparation: OrdresDuProfil['preparation'] = ['vivres', 'pansement'], postes: OrdresDuProfil['postes'] = [], { portee = 30, jours = 1, rapportMin = 2 / 3 } = {}): Profils[string] => ({
  effectif: liste.length, recrues: liste,
  periode: jours * 24 * 60, recompense: { bareme: 'seance/bonne' }, ordres: { buts, portee, heuresParJour: 8, seuilDeRepli: 1 / 2, rapportMin, preparation, postes, reserve: 240 },
});

/** Les compagnies que lève la cité-temple pour reprendre ce qu'on lui a pris : la bande de six Saurus et six Skinks
 *  (Lustria 85 l.27), l'équipe d'élite de six Caméléons (Lustria 85 l.39), la cohorte de douze Saurus (Lustria 85 l.45)
 *  et l'armée de douze Saurus et douze Skinks (Lustria 85 l.51), les deux dernières à leur taille d'adaptation ; toutes
 *  chassent, l'armée assiège d'abord. La patrouille de six Skinks de leur camp surveille la jungle alentour
 *  (Lustria 65 l.19) : elle chasse qui s'y montre et garde le camp. Valeur d'adaptation MyEdO/game#6501, MyEdO/game#7770 */
const PROFILS_DES_LEZARDS: Profils = {
  'bande-de-la-cite': profil({ chasser: 1 }, [...creatures(6, 'saurus'), ...creatures(6, 'skinks')]),
  'chasseurs-d-elite': profil({ chasser: 1 }, creatures(6, 'cameleons')),
  'cohorte-de-la-cite': profil({ chasser: 1 }, creatures(12, 'saurus')),
  'armee-de-la-cite': profil({ conquerir: 1, chasser: 0.5 }, [...creatures(12, 'saurus'), ...creatures(12, 'skinks')]),
  'patrouille-de-skinks': profil({ chasser: 1, defendre: 0.4 }, creatures(6, 'skinks')),
};

/** La bande de quatre Orcs sauvages et de leur chamane, la taille d'une rencontre de jungle (Lustria 78 l.19, l.169) : elle chasse qui
 *  se montre autour de son camp si elle ne lui cède pas en nombre, guette les pistes et le garde, sans jamais tenir un lieu ni commercer, et ne remplace un des
 *  siens que toutes les quatre semaines. Valeur d'adaptation MyEdO/game#7820 */
const PROFILS_DES_ORCS: Profils = {
  'bande-d-orcs-sauvages': profil({ chasser: 1, detrousser: 0.25, defendre: 0.4 }, [...creatures(4, 'orc-sauvage'), ...creatures(1, 'chamane-orc-sauvage')], ['vivres'], [], { portee: 22, jours: 32, rapportMin: 1 }),
};

/** La bande de six corsaires et de l'Elfe de haute naissance qui les mène, une petite bande de pillards débarquée de ses barques (Lustria 39 l.13, l.41),
 *  un chirurgien captif à leur service (Lustria 39 l.49) : elle fouille les cités-temples (Lustria 54 l.47), attaque qui passe à sa portée si elle ne lui cède pas en nombre, guette les pistes et garde ses barques, et
 *  ne remplace un des siens que toutes les quatre semaines. Valeur d'adaptation MyEdO/game#8019 */
const PROFILS_DES_ELFES_NOIRS: Profils = {
  'corsaires-de-karond-kar': profil({ explorer: 1, chasser: 0.6, detrousser: 0.4, defendre: 0.2 }, [...creatures(6, 'elfe-noir'), ...creatures(1, 'elfe-noir-de-haute-naissance'), ...recrues(1, 'medecin', 2)], undefined, [], { portee: 40, jours: 32, rapportMin: 1 }),
};

/** Les équipages de la côte, chacun à bord de son knarr (Lustria 86 l.52, l.72) : quatre marins de Skeggi, de quoi voguer jour et nuit (MDG 78 l.75), chacun de quoi payer d'avance une commande, qui servent et portent
 *  celles des ports du sud ; quatre pirates de Port Reaver (Lustria 23 l.7), qui guettent la route de la mer et gardent leur port, un des leurs remplacé toutes les quatre
 *  semaines ; dix hommes sur le même navire pour prendre une colonie (Lustria 86 l.100), de quoi attaquer deux fois plus nombreux qu'eux. Valeur d'adaptation MyEdO/game#8024, MyEdO/game#7026 */
const PROFILS_DES_EQUIPAGES: Profils = {
  'marins-marchands': { ...profil({ servir: 1 }, marins(4, 8), undefined, [], { portee: 340 }), vehicules: ['knarr'] },
  'equipage-de-pirates': { ...profil({ detrousser: 1, defendre: 0.3 }, marins(4), undefined, [], { portee: 340, jours: 32 }), vehicules: ['knarr'] },
  'equipage-de-conquete': { ...profil({ conquerir: 1, defendre: 0.5 }, marins(10, 3), undefined, [], { portee: 340, jours: 32, rapportMin: 1 / 2 }), vehicules: ['knarr'] },
};

/** L'armée de Luthor Harkon, deux Chevaliers mort-vivants et douze squelettes à bord du premier navire de sa flotte (Lustria 29 l.19-21) : elle garde le quai jusqu'à ce que sa politique la mène à une cité
 *  (Lustria 29 l.33-37), attaque jusqu'à trois hommes contre deux, et n'emporte ni vivres ni Bandages. Valeur d'adaptation MyEdO/game#8124 */
const PROFILS_DE_HARKON: Profils = {
  'armee-de-harkon': { ...profil({ defendre: 1 }, [...creatures(2, 'chevalier-mort-vivant-revenant'), ...creatures(12, 'squelette')], [], [], { portee: 500, jours: 8, rapportMin: 2 / 3 }), vehicules: ['knarr'] },
};

/** Les profils, un par puissance : la garnison de la Dodvakt, quatre marins (Lustria 17 l.61) ; la bande du sterk, six
 *  jakkers, le moins qu'en compte une bande (Lustria 18 l.11) ; le négociant de la Playa, seul à son comptoir, à 40 couronnes d'or de plus, la plus haute Value d'une prise
 *  (Lustria 85 l.7, l.17) ; le sterk de la tour, seul à la sienne ; la compagnie de trois Défricheurs (Lustria 82 l.386) et de
 *  leur médecin, qui soigne la route de retour. La
 *  garnison défend et chasse, la bande conquiert, chasse et défend ses places (Lustria 18 l.13), le négociant, qui revend ses trésors aux navires de passage (Lustria 85 l.7), et le sterk
 *  tiennent leur place, ceux qui la gardent étant du lieu (`MapPlace.effectif`), les Défricheurs explorent d'abord les
 *  sites, vendent leurs prises (Lustria 85 l.7), servent, puis chassent et conquièrent (Lustria 82 l.390) ;
 *  un déserteur, un jakker sorti des rangs, se terre au Naufragé (Lustria 22 l.17). La garnison prend un soldat qui s'y
 *  présente, les Défricheurs un garde, un éclaireur, un pilleur de tombes et un médecin (MyEdO/game#7781).
 *  Valeur d'adaptation MyEdO/game#7011, MyEdO/game#7014, MyEdO/game#7016, MyEdO/game#7129, MyEdO/game#7210,
 *  MyEdO/game#7460, MyEdO/game#7467, MyEdO/game#7827 */
const PROFILS: Profils = {
  'garnison-de-la-dodvakt': { ...profil({ defendre: 1, chasser: 0.8 }, recrues(4, 'marin')), accueille: ['soldat'] },
  'bande-du-sterk': profil({ conquerir: 1, chasser: 0.6, defendre: 0.5 }, recrues(6, 'ranconneur')),
  'negociant-de-la-playa': profil({ defendre: 1, commercer: 0.2 }, recrues(1, 'marchand', 40)),
  'sterk-de-la-tour': profil({ defendre: 1 }, recrues(1, 'ranconneur')),
  'compagnie-de-defricheurs': { ...profil({ explorer: 1, commercer: 0.8, servir: 0.6, chasser: 0.6, conquerir: 0.2 }, [...recrues(3, 'defricheur'), ...recrues(1, 'medecin')], ['vivres', 'abri', 'pansement', 'carte', 'orientation'],
    [{ poste: 'soigner-au-camp-en-jungle' }, { poste: 'trouver-un-abri', valeur: 45 }, { poste: 'eviter-les-guetteurs', valeur: 45 }, { poste: 'fouiller-la-cite', valeur: 45 }]),
    accueille: ['garde', 'eclaireur', 'pilleur-de-tombes', 'medecin'] },
  'deserteur': profil({ defendre: 1 }, recrues(1, 'ranconneur')),
  ...PROFILS_DES_LEZARDS,
  ...PROFILS_DES_ORCS,
  ...PROFILS_DES_ELFES_NOIRS,
  ...PROFILS_DES_EQUIPAGES,
  ...PROFILS_DE_HARKON,
};

/** La politique de Harkon en est à l'un des crans `valeurs`. */
const auCran = (...valeurs: string[]) => ({ kind: 'any' as const, of: valeurs.map((value) => ({ kind: 'etat' as const, etat: 'politique-de-harkon', value })) });

/** La levée des navires de chaque semaine (Lustria 04 l.7) : une compagnie de chacune des deux factions de Défricheurs
 *  à un lieu de sa faction (`lieuDeLaFaction`), la Playa où pose le pied chaque arrivant (Lustria 21 l.59) ou une place
 *  qu'elle tient, au plafond de deux compagnies pour chacune, atteint dès le départ (une de chaque
 *  au Naufragé, les autres à la Playa) ; le négociant de la Playa relevé à son lieu, au plafond d'une compagnie, la
 *  bande du sterk relevée toutes les quatre semaines, au plafond de deux, la bande
 *  et le sterk de la tour posés au départ (Lustria 04 l.7 ; Lustria 18 l.19) ; un déserteur par semaine au Naufragé, au plafond d'un, sorti des rangs du sterk, que la bande
 *  du sterk recherche vivant pour 5 couronnes d'or au tableau de la tour (Lustria 22 l.17 ; DSLF 104 l.83) ; une
 *  patrouille du camp des Skinks par mois de quatre semaines, au plafond d'une compagnie d'Hexoatl (Lustria 17 l.31 ;
 *  Lustria 65 l.19) ; une bande du camp des Orcs sauvages toutes les huit semaines, au plafond d'une (Lustria 78 l.9) ;
 *  une bande d'Elfes noirs à leur anse toutes les dix semaines, au plafond d'une (Lustria 39 l.13) ;
 *  un équipage de marins de Skeggi à la Playa toutes les deux semaines, un de pirates à Port Reaver toutes les quatre, au plafond d'un chacun (Lustria 23 l.7) ;
 *  l'armée de Luthor Harkon, le mois où il la rassemble (Lustria 29 l.37), au plafond d'une ;
 *  la garnison de la Dodvakt, perdue, relevée à la Palissade toutes les quatre semaines (Lustria 18 l.13).
 *  Valeur d'adaptation MyEdO/game#7011, MyEdO/game#7129, MyEdO/game#7007, MyEdO/game#7210, MyEdO/game#7467,
 *  MyEdO/game#7770, MyEdO/game#7820, MyEdO/game#8011, MyEdO/game#8019, MyEdO/game#8024, MyEdO/game#8124 */
const LEVEES: NonNullable<ReglageDuTour['levees']> = {
  'defricheurs-du-cap': { profil: 'compagnie-de-defricheurs', label: 'Les Défricheurs du Cap', rythme: { semaines: 1 }, plafond: 2 },
  'defricheurs-de-la-baie': { profil: 'compagnie-de-defricheurs', label: 'Les Défricheurs de la Baie', rythme: { semaines: 1 }, plafond: 2 },
  'maisonnee-du-negociant': { profil: 'negociant-de-la-playa', label: 'Le négociant de la Playa', rythme: { semaines: 1 }, plafond: 1 },
  'bande-du-sterk': { profil: 'bande-du-sterk', label: 'La bande du sterk', rythme: { semaines: 4 }, plafond: 2 },
  'dodvakt': { profil: 'garnison-de-la-dodvakt', label: 'La garnison de la Dodvakt', rythme: { semaines: 4 }, plafond: 1 },
  'reseau-skink-d-hexoatl': { profil: 'patrouille-de-skinks', label: 'La patrouille de Skinks', rythme: { semaines: 4 }, plafond: 1 },
  'orcs-sauvages-de-lustrie': { profil: 'bande-d-orcs-sauvages', label: 'La bande d’Orcs sauvages', rythme: { semaines: 8 }, plafond: 1 },
  'elfes-noirs-de-karond-kar': { profil: 'corsaires-de-karond-kar', label: 'Les corsaires de Karond Kar', rythme: { semaines: 10 }, plafond: 1 },
  'marins-de-skeggi': { profil: 'marins-marchands', label: 'Les marins de Skeggi', rythme: { semaines: 2 }, plafond: 1 },
  'pirates-de-port-reaver': { profil: 'equipage-de-pirates', label: 'Les pirates de Port Reaver', rythme: { semaines: 4 }, plafond: 1 },
  'harkon': { profil: 'armee-de-harkon', label: 'L’armée de Luthor Harkon', rythme: { semaines: 1 }, plafond: 1, when: auCran('lever') },
  'deserteurs': {
    profil: 'deserteur', label: 'Le déserteur', rythme: { semaines: 1 }, plafond: 1, transfugeDe: 'bande-du-sterk',
    puis: [{ op: 'mandat', vivant: { brass: 1200 }, poseur: { id: 'bande-du-sterk' } }],
  },
};

/** La réponse de la cité-temple à chaque poursuite du pillage (Lustria 85 l.27-51) : la bande pour l'or et les gemmes,
 *  l'élite pour l'obsinite, la cohorte pour l'œuf, l'armée pour la stèle et la plaque. Valeur d'adaptation
 *  MyEdO/game#6501 */
const REPONSES: NonNullable<ReglageDuTour['reponses']> = {
  'fuir-la-patrouille': { profil: 'bande-de-la-cite', label: 'La bande de la cité-temple' },
  'semer-les-cameleons': { profil: 'chasseurs-d-elite', label: 'Les chasseurs caméléons' },
  'distancer-la-cohorte': { profil: 'cohorte-de-la-cite', label: 'La cohorte de la cité-temple' },
  'defendre-la-colonie': { profil: 'armee-de-la-cite', label: 'L’armée de la cité-temple' },
  'proteger-la-plaque': { profil: 'armee-de-la-cite', label: 'L’armée de la cité-temple' },
};

/** Qui vient prendre la colonie d'un joueur dont le Capitole n'est plus tenu (Lustria 86 l.100) : les pirates de Port Reaver, voisins par la mer
 *  (Lustria 23 l.7), ou les marins de Skeggi si le joueur est des leurs. Valeur d'adaptation MyEdO/game#7026 */
const PRETENDANTS: NonNullable<ReglageDuTour['pretendants']> = [
  { faction: 'pirates-de-port-reaver', profil: 'equipage-de-conquete', label: 'Les rapaces de Port Reaver' },
  { faction: 'marins-de-skeggi', profil: 'equipage-de-conquete', label: 'Les marins en armes de Skeggi' },
];

const PILLAGE_CONNU = { kind: 'grief', lese: { id: 'reseau-skink-d-hexoatl' } };
const vivants = (faction: string, min: number) => ({ kind: 'membresVivants', faction: { id: faction }, min });

/** Ce que chaque puissance poursuit de mois en mois, et les buts que ses bandes y gagnent : la Dodvakt renforce sa garde dès qu'un pillage de Pahuax
 *  est connu et enrôle quand sa garnison n'est plus de quatre ; la bande du sterk convoite le butin de Pahuax (Lustria 85 l.7), prend des
 *  rues à ses rangs pleins, le sterk compris (Lustria 18 l.13), et se refait sinon ; le négociant fait livrer la commande du mois ; les Skinks
 *  sortent chercher les pilleurs (Lustria 85 l.27) et rentrent quand ils perdent des leurs ; les Orcs sauvages sortent à cinq au moins ; les Elfes noirs pillent une
 *  cité-temple, ou des passants quand la cité est déjà sur ses gardes (Lustria 39 l.49), et se refont sous cinq. Une menace passe avant tout. Luthor Harkon monte d'un cran
 *  par mois (Lustria 29 l.37) : il relève des morts jusqu'au quatrième mois, cherche des objets de pouvoir, rassemble son armée, la mène à Axlotl, puis, la cité prise, à Santa
 *  Magritta ; l'armée perdue, tout recommence. Valeur d'adaptation MyEdO/game#8011, MyEdO/game#8019, MyEdO/game#8124 */
const POLITIQUES = {
  dodvakt: [
    { valeur: 'defendre', urgent: true, siMenacee: true, buts: { 'garnison-de-la-dodvakt': { defendre: 1 } } },
    { valeur: 'renforcer', urgent: true, when: PILLAGE_CONNU, buts: { 'garnison-de-la-dodvakt': { defendre: 1, chasser: 0.4 } } },
    { valeur: 'enroler', when: { kind: 'not', of: vivants('dodvakt', 4) }, buts: { 'garnison-de-la-dodvakt': { defendre: 1 } } },
    { valeur: 'tenir' },
  ],
  'bande-du-sterk': [
    { valeur: 'defendre', urgent: true, siMenacee: true, buts: { 'bande-du-sterk': { defendre: 1, chasser: 0.3 } } },
    { valeur: 'racheter', urgent: true, when: PILLAGE_CONNU, buts: { 'bande-du-sterk': { chasser: 1, conquerir: 0.6, defendre: 0.5 } } },
    { valeur: 'conquerir', when: vivants('bande-du-sterk', 7) },
    { valeur: 'se-refaire', buts: { 'bande-du-sterk': { defendre: 1 } } },
  ],
  'maisonnee-du-negociant': [
    { valeur: 'fermer', urgent: true, siMenacee: true },
    { valeur: 'livrer', when: { kind: 'not', of: { kind: 'etat', etat: 'commande-du-cast-away', value: 'confiee' } } },
    { valeur: 'vendre' },
  ],
  'reseau-skink-d-hexoatl': [
    { valeur: 'defendre', urgent: true, siMenacee: true, buts: { 'patrouille-de-skinks': { defendre: 1 } } },
    { valeur: 'reprendre', urgent: true, when: PILLAGE_CONNU, buts: { 'patrouille-de-skinks': { chasser: 1, defendre: 0.4 } } },
    { valeur: 'se-refaire', when: { kind: 'not', of: vivants('reseau-skink-d-hexoatl', 5) }, buts: { 'patrouille-de-skinks': { defendre: 1 } } },
    { valeur: 'surveiller' },
  ],
  'orcs-sauvages-de-lustrie': [
    { valeur: 'defendre', urgent: true, siMenacee: true, buts: { 'bande-d-orcs-sauvages': { defendre: 1 } } },
    { valeur: 'chasser', when: vivants('orcs-sauvages-de-lustrie', 5) },
    { valeur: 'garder', buts: { 'bande-d-orcs-sauvages': { defendre: 1, detrousser: 0.25 } } },
  ],
  'elfes-noirs-de-karond-kar': [
    { valeur: 'defendre', urgent: true, siMenacee: true, buts: { 'corsaires-de-karond-kar': { defendre: 1 } } },
    { valeur: 'se-refaire', when: { kind: 'not', of: vivants('elfes-noirs-de-karond-kar', 5) }, buts: { 'corsaires-de-karond-kar': { defendre: 1 } } },
    { valeur: 'prendre', urgent: true, when: PILLAGE_CONNU, buts: { 'corsaires-de-karond-kar': { chasser: 1, detrousser: 0.8, defendre: 0.2 } } },
    { valeur: 'piller' },
  ],
  harkon: [
    { valeur: 'regner', urgent: true, when: { kind: 'all', of: [auCran('marcher', 'regner'), { kind: 'tenant', lieu: { lieu: { id: 'axlotl' } }, tenant: { faction: { id: 'harkon' } } }, vivants('harkon', 1)] }, conduite: { but: 'conquerir', lieu: { id: 'santa-magritta' } } },
    { valeur: 'marcher', when: { kind: 'all', of: [auCran('lever', 'marcher', 'regner'), vivants('harkon', 1)] }, conduite: { but: 'conquerir', lieu: { id: 'axlotl' } } },
    { valeur: 'lever', when: auCran('chercher', 'lever') },
    { valeur: 'chercher', when: { kind: 'any', of: [auCran('chercher'), { kind: 'all', of: [auCran('rassembler'), { kind: 'time', window: { mois: ['nachgeheim', 'erntezeit', 'brauzeit', 'kaldezeit', 'ulriczeit', 'vorhexen', 'nachhexen', 'jahrdrung'] } }] }] } },
    { valeur: 'rassembler' },
  ],
} as ReglageDuTour['politiques'];

const pourTous = (...ops: object[]) => ({ kind: 'effet', effet: { type: 'ops', on: 'groupe', ops } });
/** Le groupe à terre se réveille `jours` jours plus tard au lieu `lieu`, dans la scène `scene`, soigné et nourri par celui qui lui parle, `personne`, sa promesse de défendre une ville finie.
 *  Valeurs d'adaptation MyEdO/game#7967 */
const seReveiller = (jours: number, lieu: string, scene: string, personne: string, drapeau: string) => ({
  kind: 'sequence', etapes: [
    { kind: 'si', condition: { kind: 'factionDuGroupe', faction: { id: 'volontaires-contre-harkon' } }, alors: { kind: 'sequence', etapes: [pourTous({ op: 'changerDeFaction', faction: null }), ...['tenir-axlotl', 'tenir-santa-magritta'].map((id) => ({ kind: 'effet', effet: { type: 'clearObjective', id } })), ...['promis_a_axlotl', 'promis_a_santa_magritta'].map((flag) => ({ kind: 'effet', effet: { type: 'setFlag', flag, value: false } }))] } },
    { kind: 'effet', effet: { type: 'setFlag', flag: 'pris_dans_les_algues', value: false } },
    pourTous({ op: 'nourrir' }, { op: 'cureDisease', count: 9 }, { op: 'removeCondition', id: { id: 'hemorragique' }, all: true }, { op: 'heal', amount: 1 }),
    pourTous({ op: 'deplacerCompagnie', vers: { lieu: { id: lieu } } }),
    { kind: 'effet', effet: { type: 'transition', scene: { id: scene } } },
    ...Array.from({ length: jours }, () => [...['nuit', 'matin'].map((phase) => ({ kind: 'effet', effet: { type: 'setTime', phase } })), pourTous({ op: 'nourrir' })]).flat(),
    pourTous({ op: 'heal', amount: 6 }, ...['inconscient', 'extenue', 'a-terre'].map((id) => ({ op: 'removeCondition', id: { id }, all: true }))),
    { kind: 'effet', effet: { type: 'setFlag', flag: drapeau } },
    { kind: 'effet', effet: { type: 'startDialogue', dialogue: { id: `${personne}-reveil` }, speakerId: { id: personne } } },
  ],
}) as NonNullable<ReglageDuTour['secours']>['ailleurs'];
const SECOURUS_AU_LOIN = [
  { lieux: ['cast-away', 'pahuax', 'camp-des-skinks', 'camp-des-orcs', 'anse-aux-barques', 'ruines-de-la-rive', 'ruines-de-l-interieur'], flow: seReveiller(3, 'cast-away', 'cast-away-salle', 'willsen', 'secouru_au_naufrage') },
  { lieux: ['swamp-town', 'la-concession', 'temple-du-fleuve'], flow: seReveiller(2, 'swamp-town', 'la-brasserie-commune', 'anneliese', 'secouru_a_swamp_town') },
  { lieux: ['port-reaver'], flow: seReveiller(2, 'port-reaver', 'la-quille-en-l-air', 'oda', 'secouru_a_port_reaver') },
  { lieux: ['santa-magritta'], flow: seReveiller(2, 'santa-magritta', 'l-auberge-du-phare', 'berenguela', 'secouru_a_santa_magritta') },
  { lieux: ['tlaxtlan'], flow: seReveiller(5, 'santa-magritta', 'l-auberge-du-phare', 'berenguela', 'secouru_a_santa_magritta') },
  { lieux: ['les-sargasses', 'nouvelle-bechafen'], flow: seReveiller(2, 'nouvelle-bechafen', 'l-auberge-gravesend', 'diogo', 'secouru_a_bechafen') },
  { lieux: ['axlotl', 'quetza'], flow: seReveiller(5, 'nouvelle-bechafen', 'l-auberge-gravesend', 'diogo', 'secouru_a_bechafen') },
  { lieux: ['la-pointe-de-la-lustrie'], flow: seReveiller(2, 'la-pointe-de-la-lustrie', 'la-maison-des-etrangers', 'maud', 'secouru_a_la_pointe') },
];
/** Au-delà de la ville, la rameuse ramène le groupe au Naufragé, les gens du sud le relèvent au port le plus proche ; en ville, on le porte chez Ása.
 *  Valeur d'adaptation MyEdO/game#7967, MyEdO/game#7026 */
const SECOURS: ReglageDuTour['secours'] = {
  lieux: SECOURUS_AU_LOIN.flatMap(({ lieux, flow }) => lieux.map((id) => ({ lieu: idDeLieuSchema.parse(id), flow }))),
  ailleurs: seReveiller(2, 'taudis', 'la-cahute-d-asa', 'asa', 'secouru_chez_asa'),
};
/** Le tour d'une semaine, la rencontre `rencontre` de chaque scène de lieu, les levées (`LEVEES`), les réponses aux
 *  griefs (`REPONSES`), les prétendants à une colonie déchue (`PRETENDANTS`) et les politiques (`POLITIQUES`) ; une rencontre de route se joue au plateau de son paysage (`MapRoute.ambush` : rue, jungle, rive
 *  du lac) ; une compagnie qui ne tient rien depuis 99 jours est oubliée (`oubli`) ; seize compagnies au plus à la fois (`compagniesAuPlus`, MyEdO/game#8005). Valeur d'adaptation MyEdO/game#7011,
 *  MyEdO/game#6501, MyEdO/game#7022, MyEdO/game#7129 ; ses
 *  dés et son entretien tombent sans fenêtre, et nul n'y reste à terre (`SECOURS`), MyEdO/game#7967 ; le groupe anéanti, un autre héros prend sa suite, MyEdO/game#7026 ; le groupe n'y sait d'une autre bande que ce qu'il voit, éclaire ou file, MyEdO/game#7801 */
const REGLAGE_DU_TOUR: ReglageDuTour = { duree: { semaines: 1 }, rencontre: 'rencontre', compagniesAuPlus: 16, levees: LEVEES, reponses: REPONSES, pretendants: PRETENDANTS, politiques: POLITIQUES, rencontres: 'resumees', oubli: 99, rendLaMain: true, trajets: 'locaux', entretienDOffice: true, desDuMondeDOffice: true, secours: SECOURS, succession: true, vue: 'sur-place', eclaireurs: true, pistage: true };

const enchaine = (jours: number) => ({ op: 'emprisonner', geole: 'poste', terme: { jours, puis: [{ op: 'liberer', auTerme: true }] } });

/** Le prix d'un thrall à son sterk, en sous de cuivre : dix couronnes d'or, le double de la prime d'un déserteur
 *  (MyEdO/game#7467). Lustria 18 l.37 ; valeur d'adaptation MyEdO/game#7658 */
const RACHAT = 10 * PA_PER_CO;

/** La justice de Skeggi, qui n'a ni loi ni procès (Lustria 18 l.5) : un délit Mineur vaut la correction ; un délit Odieux,
 *  ou la récidive, tout ce qu'il porte et l'esclavage, sept jours enchaîné au Keðja Nes (Lustria 21 l.69-71), puis chez le
 *  sterk qui l'achète (Lustria 18 l.21) ; tout autre, la confiscation et les chaînes de la Pierre aux Chaînes, un jour pour qui s'y
 *  bat bien, sept pour les autres (Lustria 21 l.91-93). Valeurs d'adaptation MyEdO/game#7651, MyEdO/game#7658 */
const JUSTICE_DE_SKEGGI = {
  'presence-du-guet': { label: 'La présence des Gardes' },
  interpellation: { label: 'Interpellé par les Gardes' },
  'sanction-du-guet': { label: 'La sanction des Gardes' },
  'justice-du-lieu': {
    label: 'La justice de Skeggi',
    source: { book: 'lustria', page: 50 },
    maison: 'Skeggi n’a ni loi ni procès. Un délit Mineur se règle dans la rue, par une correction. Un délit Odieux, ou un délit Modéré ou pire d’un héros déjà condamné, lui coûte tout ce qu’il porte et la liberté : sept jours enchaîné au Keðja Nes, puis vendu à un sterk, jusqu’à son rachat pour dix couronnes d’or ou son évasion. Tout autre coûte la bourse, l’objet le plus précieux et les chaînes de la Pierre aux Chaînes : un Test de Corps à corps (Bagarre) contre les autres captifs, réussi, vous y laisse un jour ; manqué, sept jours et une Blessure critique.',
    entries: [{
      id: 'devant-les-gardes', min: 1, max: null, label: 'Devant les Gardes', ops: [],
      consequence: {
        kind: 'si', condition: { kind: 'casier', gravite: 'modere' },
        alors: {
          kind: 'si', condition: { kind: 'any', of: [{ kind: 'casier', gravite: 'odieux' }, { kind: 'casier', condamne: true }] },
          alors: surLeHeros(
            { op: 'confisquer', tout: true },
            { op: 'emprisonner', geole: 'prison', terme: { jours: 7, puis: [{ op: 'emprisonner', geole: 'maitre', terme: { amende: { brass: RACHAT } } }] } },
            { op: 'delitSolde', issue: 'coupable' },
          ),
          sinon: {
            kind: 'sequence', etapes: [
              surLeHeros({ op: 'confisquer' }),
              {
                kind: 'test', test: { skill: { id: 'corps-a-corps', spec: 'bagarre' }, difficulty: 'intermediaire' },
                reussite: surLeHeros(enchaine(1)),
                echec: surLeHeros({ op: 'blessureCritique', lieu: 'aleatoire' }, enchaine(7)),
              },
              surLeHeros({ op: 'delitSolde', issue: 'coupable' }),
            ],
          },
        },
        sinon: surLeHeros({ op: 'blessureCritique', lieu: 'aleatoire' }, { op: 'delitSolde', issue: 'coupable' }),
      },
    }],
  },
  // Lustria 18 l.21 ; Lustria 21 l.69-71 ; ADE3 07 l.23-29
  'impayes-d-un-pret': {
    label: 'La dette impayée', source: { book: 'archives-de-l-empire-3', page: 8 },
    maison: 'À Skeggi, l’intérêt vaut chaque mois un vingtième de ce qu’on a emprunté, et une dette ne se règle pas par une Faveur. Le premier intérêt manqué triple le suivant ; au deuxième, le prêteur fait prendre ce que le débiteur a de plus cher ; au troisième, ou s’il renie sa dette, il perd tout ce qu’il porte et sa liberté : sept jours enchaîné au Keðja Nes, puis vendu à un sterk, jusqu’à son rachat pour dix couronnes d’or, et la dette s’éteint.',
    entries: [
      { id: 'pret-interet-triple', min: 1, max: 1, label: 'L’intérêt triplé', ops: [], consequence: surLeHeros({ op: 'interetMajore', facteur: 3, pret: true }) },
      { id: 'pret-saisie', min: 2, max: 2, label: 'La saisie', ops: [], consequence: surLeHeros({ op: 'objetPerdu', tirage: 'plusPrecieux' }) },
      {
        id: 'pret-asservi', min: 3, max: null, label: 'Vendu pour dette', ops: [],
        consequence: surLeHeros(
          { op: 'confisquer', tout: true }, { op: 'leverLEffetDurable', effet: 'pret' },
          { op: 'emprisonner', geole: 'prison', terme: { jours: 7, puis: [{ op: 'emprisonner', geole: 'maitre', terme: { amende: { brass: RACHAT } } }] } },
        ),
      },
    ],
  },
} as NonNullable<ContenuDUnJeu['composition']['modifications']>['effectTables'];

/** Le Lieu de divertissement de Skeggi se trouve être une taverne, dont le comptoir sert à boire. Lustria 86 l.19, l.86 */
const TAVERNE_DE_COLONIE: NonNullable<ContenuDUnJeu['composition']['modifications']>['lieuxServices'] = {
  'lieu-de-divertissement': {
    merchantArchetype: { id: 'taverniere' },
    offres: [{ id: 'entrer', flow: { kind: 'effet', effet: { type: 'ouvrirLEtablissement', ecran: 'boutique' } }, temps: { minutes: 0 } }],
  },
};

/** Un groupe sans troupe traite aussi : on ne le chasse pas moins qu'un autre. MyEdO/game#8116 */
const TREVE_SANS_TROUPE: NonNullable<ContenuDUnJeu['composition']['modifications']>['accords'] = { treve: { troupes: undefined } };

/** Ce que son paquet demande de changer (`composition.json`) : l'emplacement de Langue de l'Interprète offre celles que le livre de base propose, et le saurien, qu'il apprend en Lustrie.
 *  Lustria 82 l.196-198 ; MyEdO/game#8116 */
const CE_QUE_LE_PAQUET_CHANGE = composition.modifications as unknown as NonNullable<ContenuDUnJeu['composition']['modifications']>;

/** La composition du jeu, sous laquelle sa partie se joue et son paquet se juge. */
const COMPOSITION = { proseVO: 'enClair', regles: { 'voyage-etapes': true, 'avancement-reconnu-en-jeu': true, 'caractere-des-compagnons': true, 'jeux-de-taverne': true, 'jeux-de-taverne-rapides': true, 'nouveau-monde-prix': 50, 'mort-heroique': true, 'colere-des-cites': true, 'expedition-suivie': 10, 'creation-ogre-jouable': true, 'creation-skink-jouable': true }, coeur: '5e', livre: LIVRE_DE_SKEGGI, modifications: { ...CE_QUE_LE_PAQUET_CHANGE, effectTables: { ...JUSTICE_DE_SKEGGI, ...CARACTERES_DE_SKEGGI }, lieuxServices: TAVERNE_DE_COLONIE, accords: TREVE_SANS_TROUPE, activities: { 'payer-l-amende': { label: 'Racheter sa liberté' } }, ...TEXTES_COURTS } } satisfies ContenuDUnJeu<typeof LIVRE_DE_SKEGGI>['composition'];

/** Le catalogue de Lustrie : celui du jeu, sous sa composition. */
export const CATALOGUE = composerLeJeu(COMPOSITION);

/** Le paquet : la Playa, la Palissade, la tour d'Eriksson, le Naufragé et Pahuax, leurs compagnies de départ, la scène de
 *  rencontre de chaque lieu et les plateaux de ses routes, jugés sous sa composition. MyEdO/game#7011 */
const paquet: BuiltinCampaign = campagneDuPaquet(skeggiProjet, 'skeggi-projet.json', CATALOGUE);

/** Un groupe de quatre, le héros du joueur et ceux qui s'engagent auprès de lui en route, aucun contenu de projet, aucune succession de patron, une réserve, où le héros se détache auprès d'une
 *  compagnie (valeur d'adaptation MyEdO/game#7015), une richesse de départ de 20 couronnes
 *  d'or par compagnie que mène le jeu (Lustria 18 l.19 ; valeur d'adaptation MyEdO/game#7016), les profils de ses compagnies et le réglage du tour ; sa composition sous le cœur 5e, le livre de Skeggi (`LIVRE_DE_SKEGGI`) et sa justice (`JUSTICE_DE_SKEGGI`), ses textes courts (`TEXTES_COURTS`), avec le voyage par
 *  Étapes de la jungle (`voyage-etapes`, Lustria 83 l.11), un trajet durant sa distance à sa vitesse (EDOC 048 l.9 ;
 *  valeur d'adaptation MyEdO/game#7616), les jeux de taverne d'un seul Test (`jeux-de-taverne-rapides`,
 *  NADJ 54 l.9-11), et le niveau de Carrière reconnu en jeu (`avancement-reconnu-en-jeu`,
 *  MyEdO/game#7827), des compagnons qui ont un caractère (`caractere-des-compagnons`, MyEdO/game#7915), l'Ogre et le Skink à la création (`creation-ogre-jouable`,
 *  `creation-skink-jouable`, MyEdO/game#8116) ; sa seule campagne, ni scénario de test ni fiche de dossier. */
export const contenu: ContenuDUnJeu<typeof LIVRE_DE_SKEGGI> = {
  id: 'lustrie-skeggi',
  formatDuContenu: null,
  successionDuPatron: null,
  offreLesPretires: true,
  richesseDeDepartDeCompagnie: { gold: 20, silver: 0, brass: 0 },
  profilsDeCompagnie: PROFILS, reglageDuTour: REGLAGE_DU_TOUR,
  composition: COMPOSITION,
  tailleDuGroupe: 4,
  rejeu: true,
  campagnes: [paquet],
  scenarios: [],
};

/** Ce que chaque membre fait d'office de sa semaine, dans l'ordre : servir le maître qui le tient captif, guérir l'esprit qui souffre,
 *  couper le bois de sa colonie, s'entraîner au combat. Valeurs d'adaptation MyEdO/game#7658 ; MyEdO/game#7875 ; MyEdO/game#7026 ; ADE II 21 l.218 ; CRB 048 l.74-76 */
const SEMAINE = ['servir-le-sterk', 'convalescence', 'deforestation', 'entrainement-au-combat-5e'];

/** La partie de Skeggi et Pahuax. */
export const partie = partieDeCampagne(paquet, contenu, { prets, semaine: SEMAINE });
