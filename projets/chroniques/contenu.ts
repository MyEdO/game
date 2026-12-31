/** LE CONTENU DU PROJET CHRONIQUES (#5631, MyEdO/game#5585) : la taille de son groupe, ce qu'il déclare à l'ouverture de
 *  sa partie, dont les profils des compagnies de l'IA et le réglage de son tour de campagne, et sa campagne, le paquet du
 *  Reikland (`ContenuDUnJeu`, `src/hote/contenu.ts`), remis à sa partie (`partie.ts`). */
import type { ContenuDUnJeu } from '../../src/hote/contenu';
import { adresseDeCreation, campagneDuPaquet, type BuiltinCampaign, type ProfilsDeCompagnie, type ReglageDuTour } from '../../src/noyau';
import chroniquesProjet from './chroniques-projet.json';

/** Le paquet du projet : la carte du Reikland, ses compagnies de départ et un plateau de rencontre par nature de lieu et
 *  de paysage, que désignent chacun de ses lieux et chacune de ses routes. MyEdO/game#5631, MyEdO/game#6460. Les deux karaks :
 *  une Enclume du Destin à leur scène commune, un maître des runes à leur forge, qui instruit sans salaire et y accueille les graveurs, et des runes au seul chef de leur
 *  garnison, deux porteurs de la même combinaison s'éteignant l'un l'autre. DPG 26 l.41 ; DPG 32 l.77 ; DPG 33 l.7, l.37 ;
 *  ADE I 28 l.102 ; valeur d'adaptation MyEdO/game#7464 */
export const chroniques: BuiltinCampaign = campagneDuPaquet(chroniquesProjet, 'chroniques-projet.json');

/** Les vivres d'une recrue, en tête de son équipement de niveau 1. LDB 18 l.340 ; valeur d'adaptation MyEdO/game#5906 */
const RATIONS = Array.from({ length: 3 }, () => ({ id: 'ration' }) as const);

/** Les sorts de Magie mineure qu'un lanceur des cultes apprend avec le Talent : ceux que le noyau applique et que l'IA
 *  lance en combat avec effet, mesurés au ticket. Valeur d'adaptation MyEdO/game#6002 */
const SORTS_MINEURS = [{ id: 'flechette' }, { id: 'choc' }, { id: 'eblouissant' }] as const;

/** Le livre du projet : les plans des carrières de recrue sans plan dans la base, chacun ses vivres et la première
 *  Caractéristique de son niveau 1, le patrouilleur routier la Compétence qui soigne son cheval (LDB 08 l.1874 ; AA 66 l.7) ; ceux des lanceurs des cultes, les Talents clés de chaque niveau, au niveau 1 dans
 *  l'ordre où le Talent de carrière les vise (`talentDuPlan`), les sorts qu'ils ouvrent, puis les Compétences et Caractéristiques de la carrière (careerLevels.json `magus-du-culte-de-tzeentch-1` à
 *  `-4`, `guerrier-de-tzeentch-1` à `-4`). Valeur d'adaptation MyEdO/game#5906, MyEdO/game#5958, MyEdO/game#6002, MyEdO/game#6407 */
const LIVRE = {
  'plans-de-carriere.json': [
    ...([
      ['garde', 'Garde', 'capacite-de-combat'], ['eclaireur', 'Éclaireur', 'endurance'],
      ['patrouilleur-routier', 'Patrouilleur routier', 'capacite-de-tir', { 2: [{ id: 'soin-aux-animaux' }] }], ['patrouilleur-fluvial', 'Patrouilleur fluvial', 'capacite-de-tir'],
      ['hors-la-loi', 'Hors-la-loi', 'capacite-de-combat'], ['contrebandier', 'Contrebandier', 'agilite'],
    ] as const).map(([id, label, carac, skills = {}]) => ({
      id, type: 'plans-de-carriere', label, maison: `plan de la recrue ${id} des compagnies de Chroniques, MyEdO/game#5906`, carriere: { id },
      talents: {}, skills, characteristics: { 1: [carac] }, equipement: { 1: RATIONS },
    } as const)),
    {
      id: 'magus-du-culte-de-tzeentch', type: 'plans-de-carriere', label: 'Magus du culte de Tzeentch',
      maison: 'plan du magus de la Main pourpre des compagnies de Chroniques, MyEdO/game#6002', carriere: { id: 'magus-du-culte-de-tzeentch' },
      talents: { 1: [{ id: 'magie-mineure' }], 2: [{ id: 'magie-du-chaos', spec: 'tzeentch' }], 3: [{ id: 'magie-du-chaos', spec: 'tzeentch' }], 4: [{ id: 'effrayant' }] },
      spells: { 1: SORTS_MINEURS, 2: [{ id: 'feu-rose-de-tzeentch' }], 3: [{ id: 'feu-bleu-de-tzeentch' }] },
      skills: {
        1: [{ id: 'focalisation', spec: 'dhar' }, { id: 'langue', spec: 'magick' }, { id: 'perception' }],
        2: [{ id: 'focalisation', spec: 'dhar' }, { id: 'langue', spec: 'magick' }, { id: 'esquive' }],
        3: [{ id: 'focalisation', spec: 'dhar' }, { id: 'langue', spec: 'magick' }, { id: 'corps-a-corps', spec: 'base' }],
        4: [{ id: 'focalisation', spec: 'dhar' }, { id: 'langue', spec: 'magick' }, { id: 'esquive' }],
      },
      characteristics: { 1: ['force-mentale', 'intelligence'], 2: ['force-mentale', 'intelligence'], 3: ['force-mentale', 'agilite'], 4: ['force-mentale', 'endurance'] },
      equipement: { 1: RATIONS },
    },
    {
      id: 'guerrier-de-tzeentch', type: 'plans-de-carriere', label: 'Guerrier de Tzeentch',
      maison: 'plan du guerrier de la Couronne rouge des compagnies de Chroniques, MyEdO/game#6002', carriere: { id: 'guerrier-de-tzeentch' },
      talents: { 1: [{ id: 'corruption-choisie' }, { id: 'coup-puissant' }], 2: [{ id: 'magie-mineure' }], 3: [{ id: 'magie-du-chaos', spec: 'tzeentch' }], 4: [{ id: 'tueur' }] },
      spells: { 2: SORTS_MINEURS, 3: [{ id: 'feu-rose-de-tzeentch' }] },
      skills: {
        1: [{ id: 'corps-a-corps', spec: 'base' }, { id: 'athletisme' }, { id: 'perception' }],
        2: [{ id: 'corps-a-corps', spec: 'base' }, { id: 'esquive' }, { id: 'resistance' }],
        3: [{ id: 'corps-a-corps', spec: 'base' }, { id: 'focalisation', spec: 'dhar' }, { id: 'langue', spec: 'magick' }],
        4: [{ id: 'corps-a-corps', spec: 'base' }, { id: 'esquive' }, { id: 'calme' }],
      },
      characteristics: { 1: ['capacite-de-combat', 'endurance'], 2: ['capacite-de-combat', 'force-mentale'], 3: ['capacite-de-combat', 'agilite'], 4: ['capacite-de-combat', 'force'] },
      equipement: { 1: RATIONS },
    },
  ],
} as const;

/** Les plans du soldat et du répurgateur de la base, leurs vivres en tête de leur équipement de niveau 1, le reste tel
 *  quel. Valeur d'adaptation MyEdO/game#5906, MyEdO/game#5958 */
const MODIFICATIONS = {
  plansDeCarriere: {
    soldat: {
      equipement: {
        1: [...RATIONS, { id: 'arme-simple' }, { id: 'bouclier' }, { id: 'plastron-de-cuir' }],
        2: [{ id: 'plastron' }, { id: 'heaume' }, { id: 'arc' }, { id: 'fleche' }],
      },
    },
    repurgateur: {
      equipement: {
        1: [...RATIONS, { id: 'arme-simple' }, { id: 'veste-de-cuir' }],
        2: [{ id: 'pistolet' }, { id: 'balle-et-poudre' }],
        3: [{ id: 'chemise-de-mailles' }],
      },
    },
  },
} satisfies NonNullable<ContenuDUnJeu['composition']['modifications']>;

/** Une recrue de profil sous le livre du projet. */
type Recrue = ProfilsDeCompagnie<typeof LIVRE>[string]['recrues'][number];

/** `n` recrues de la carrière `carriere`, au niveau `niveau` où elles entrent, ou sans lui engagées sans budget. */
const recrues = (n: number, carriere: Extract<Recrue, { carriere: unknown }>['carriere'], niveau?: number): Recrue[] =>
  Array.from({ length: n }, () => (niveau === undefined ? { carriere, budget: { px: 0, argent: { gold: 0, silver: 0, brass: 0 } } } : { carriere, niveau }));

/** La fiche d'une recrue du bestiaire. */
type FicheDeRecrue = Extract<Recrue, { fiche: unknown }>['fiche'];

/** `n` recrues de la créature `ref` du bestiaire, aux gabarits et au nom de `individu`. */
const creatures = (n: number, ref: FicheDeRecrue['ref'], individu: Pick<FicheDeRecrue, 'gabarits' | 'nom'> = {}): Recrue[] =>
  Array.from({ length: n }, () => ({ fiche: { ref, ...individu } }));

/** Le revenant et le champion revenant à l'arme simple et au bouclier. TNP 09 l.7-17 ; TNP 10 l.7-17 */
const REVENANT = [{ id: 'revenant', choix: { skills: [{ id: 'corps-a-corps', spec: 'base' }], dotations: { [adresseDeCreation.dotation([4])]: 0 } } }] satisfies FicheDeRecrue['gabarits'];
const CHAMPION_REVENANT = [{ id: 'champion-revenant', choix: { skills: [{ id: 'corps-a-corps', spec: 'base' }], dotations: { [adresseDeCreation.dotation([1])]: 0 } } }] satisfies FicheDeRecrue['gabarits'];

/** Les ordres d'un profil. */
type Ordres = NonNullable<ProfilsDeCompagnie[string]['ordres']>;

/** Un profil des compagnies de départ, aux buts `buts`, de toutes ses recrues `liste` : une recrue par jour, à une portée
 *  de 120 km, huit heures de route par jour, un repli sous la moitié de son effectif, deux hommes pour trois en face au moins
 *  pour attaquer, un défenseur derrière son enceinte comptant pour deux, et ce que `propres` y change. Valeur d'adaptation
 *  MyEdO/game#7594, MyEdO/game#5585, MyEdO/game#5803, MyEdO/game#5956, MyEdO/game#5959 */
const profil = (buts: Ordres['buts'], liste: readonly Recrue[], propres: Partial<Ordres> = {}): ProfilsDeCompagnie<typeof LIVRE>[string] => ({
  effectif: liste.length, recrues: liste,
  periode: 24 * 60, recompense: { bareme: 'seance/bonne' }, ordres: { buts, portee: 120, heuresParJour: 8, seuilDeRepli: 1 / 2, rapportMin: 2 / 3, ...propres },
});

/** Un mort-vivant ne se replie jamais. Valeur d'adaptation MyEdO/game#7495 */
const SANS_REPLI = { seuilDeRepli: undefined } as const;

/** La portée, en km, de qui ne quitte pas l'entour de sa forteresse. Valeur d'adaptation MyEdO/game#7495 */
const AUTOUR = 45;

/** Les morts liés à leur lieu, sans ordres : ils ne le quittent pas. Valeur d'adaptation MyEdO/game#7495 */
const hantise = (liste: readonly Recrue[]): ProfilsDeCompagnie<typeof LIVRE>[string] => ({ ...profil({}, liste), ordres: undefined });

/** Les buts par rôle : l'ordre défend et chasse, et patrouille quand rien de plus pressant n'est proche (MyEdO/game#6335), le répurgateur et les morts en marche chassent et défendent, la bande chasse,
 *  sévit et conquiert, le culte conquiert. Valeur d'adaptation MyEdO/game#5958, MyEdO/game#7495 */
const GARDIEN = { defendre: 1, chasser: 0.8, patrouiller: 0.7 } as const;
const TRAQUEUR = { chasser: 1, defendre: 0.6 } as const;
const PILLARD = { chasser: 1, sevir: 1, conquerir: 0.6 } as const;
const CULTE = { conquerir: 1 } as const;
/** Le but des brigands : les voyageurs qui passent, d'abord. DSLF 099 l.7 ; valeur d'adaptation MyEdO/game#7467 */
const BRIGAND = { ...PILLARD, detrousser: 1.5 } as const;
/** Le but des chasseurs de primes : les avis des tableaux d'annonces. DSLF 104 l.43-65 ; valeur d'adaptation MyEdO/game#7467 */
const LIMIER = { servir: 1 } as const;
/** Le solde sous lequel Brunner laisse un contrat, vingt couronnes, en sous de cuivre. DSLF 105 l.43 */
const CONTRAT_DE_BRUNNER = 20 * 240;

/** Les profils, un par rôle et composition, et leurs effectifs : patrouille de 4, la routière au niveau de sa monture (LDB 08 l.1874 ; MyEdO/game#6407), troupe de l'armée de 5, répurgateurs de 4, harde
 *  de 6, dont un minotaure (LDB 83 l.38 ; MyEdO/game#6075), bande de mutants de 4, bande de brigands de 5, équipage de pirates de 4, bande de gobelins de 6, cellule de culte
 *  de 4, chasseurs de primes à deux, Brunner seul (DSLF 105 l.21), chacun aux membres que la source de sa faction cite (`src/data/factions.json`) ; le
 *  recherché, seul, se terre, sans but ; l'équipe du gang d'un héros, qui ne quitte pas sa
 *  ville, ou de sa bande, à deux, vit de ses délits
 *  (MyEdO/game#7728) ; un homme de métier qui se présente entre en plus aux patrouilles, à la troupe, chez les répurgateurs,
 *  les brigands et les pirates (MyEdO/game#7781). Les morts sans repos, chacun à la page de son lieu : les chevaliers squelettes de Helspire, à la tête de soixante de ses morts en nombre (`troupe`) (LDB 56 l.24),
 *  les esprits de Drachenfels (Adventures Afoot in the Reikland 09), Krell et ses revenants (ADE I 31 l.28-34 ;
 *  EERC 115 l.25-27), les momies du Furdienst (EW 05 l.31 ; EW 11), le cœur de la Parade nocturne (TNP 22, « Bring Out Your Dead ») et ses
 *  traînards (TNP 22, « Mop Up the Stragglers ») ; la patrouille de Kratz, six gardes et un homme-bête (MSR 55 l.123). Valeur
 *  d'adaptation MyEdO/game#5958, MyEdO/game#6002, MyEdO/game#7467, MyEdO/game#7495 */
const PROFILS: ProfilsDeCompagnie<typeof LIVRE> = {
  'patrouille-routiere': { ...profil(GARDIEN, recrues(4, 'patrouilleur-routier', 2)), accueille: ['patrouilleur-routier'] },
  'patrouille-fluviale': { ...profil(GARDIEN, recrues(4, 'patrouilleur-fluvial')), accueille: ['patrouilleur-fluvial'] },
  troupe: { ...profil(GARDIEN, recrues(5, 'soldat')), accueille: ['soldat'] },
  repurgateurs: { ...profil(TRAQUEUR, [...recrues(2, 'repurgateur'), ...recrues(2, 'soldat')]), accueille: ['soldat', 'garde'] },
  harde: profil(PILLARD, [...creatures(1, 'chamane-brey'), ...creatures(1, 'minotaure'), ...creatures(1, 'gor'), ...creatures(3, 'ungor')]),
  mutants: profil(PILLARD, creatures(4, 'mutant')),
  brigands: { ...profil(BRIGAND, [...recrues(2, 'hors-la-loi'), ...creatures(3, 'brigand')]), accueille: ['hors-la-loi'] },
  pirates: { ...profil(PILLARD, [...creatures(3, 'pirate-fluvial'), ...recrues(1, 'contrebandier')]), accueille: ['contrebandier'] },
  gobelins: profil(PILLARD, creatures(6, 'gobelin-des-forets')),
  'cellule-de-culte': profil(CULTE, [...recrues(1, 'magus-du-culte-de-tzeentch'), ...recrues(1, 'garde'), ...recrues(1, 'soldat'), ...recrues(1, 'eclaireur')]),
  'cercle-de-la-couronne-rouge': profil(CULTE, [...recrues(1, 'guerrier-de-tzeentch'), ...recrues(1, 'eclaireur'), ...creatures(2, 'mutant')]),
  'chasseurs-de-primes': profil(LIMIER, creatures(2, 'chasseur-de-primes-dslf')),
  brunner: profil(LIMIER, creatures(1, 'brunner'), { contratMin: CONTRAT_DE_BRUNNER }),
  recherche: profil({}, recrues(1, 'hors-la-loi')),
  'equipe-de-gang': profil({ sevir: 1 }, creatures(2, 'racketteur-dslf')),
  'equipe-de-bande': profil({ detrousser: 1.5, sevir: 1 }, creatures(2, 'hors-la-loi-dslf')),
  'morts-errants': profil(TRAQUEUR, [...creatures(3, 'zombie'), ...creatures(2, 'squelette')], SANS_REPLI),
  'chevaliers-de-helspire': { ...profil(TRAQUEUR, [...creatures(2, 'chevalier-mort-vivant-revenant'), ...creatures(3, 'squelette')], { ...SANS_REPLI, portee: AUTOUR }), troupe: 60 },
  'esprits-de-drachenfels': hantise(creatures(4, 'fantome')),
  'tertre-de-krell': hantise([...creatures(1, 'squelette', { nom: 'Krell', gabarits: CHAMPION_REVENANT }), ...creatures(2, 'squelette', { gabarits: REVENANT }), ...creatures(3, 'squelette')]),
  'momies-du-furdienst': hantise([...creatures(1, 'liche-des-tourbieres'), ...creatures(3, 'momie-des-tourbieres')]),
  'parade-nocturne': profil(TRAQUEUR, [
    ...creatures(1, 'zombie', { nom: 'Vieux Jasper', gabarits: [{ id: 'liche-maitre-des-cadavres' }] }), ...creatures(1, 'squelette', { nom: 'Mheava', gabarits: CHAMPION_REVENANT }),
    ...creatures(2, 'squelette', { gabarits: REVENANT }), ...creatures(1, 'charrette-a-cadavres'), ...creatures(1, 'squelette'), ...creatures(2, 'zombie'),
  ], SANS_REPLI),
  trainards: profil(TRAQUEUR, [...creatures(5, 'zombie'), ...creatures(2, 'squelette'), ...creatures(1, 'zombie', { gabarits: [{ id: 'morts-de-fosse-commune' }] })], SANS_REPLI),
  'patrouille-des-wittgenstein': profil(TRAQUEUR, [...creatures(1, 'sous-officier', { nom: 'Kratz' }), ...creatures(6, 'soldat'), ...creatures(1, 'ungor')], { portee: AUTOUR }),
};

/** Les rythmes de levée, en semaines du calendrier, par genre de profil : les pillards (`PILLARD`) chaque semaine, les gardiens et les
 *  traqueurs (`GARDIEN`, `TRAQUEUR`) chaque quinzaine, les cultes (`CULTE`) et les morts sans repos toutes les trois semaines.
 *  Valeur d'adaptation MyEdO/game#5959, MyEdO/game#7495 */
const RYTHME = { pillard: { semaines: 1 }, gardien: { semaines: 2 }, culte: { semaines: 3 }, morts: { semaines: 3 } } as const;

/** La levée de chaque faction qui a des compagnies de départ, sous le profil de celles-ci, au plafond de ses compagnies de
 *  départ plus une ; l'armée, dont les hommes tiennent leurs places (`MapPlace.effectif`), en mobilise trois patrouilles au
 *  plus (MyEdO/game#7672) ; les Wittgenstein, dont les vingt-cinq gardes sont comptés, patrouille comprise, n'ont qu'elle (MSR 58 l.13) ; les morts
 *  sans repos lèvent des morts errants, la Parade ses traînards ; les chasseurs de primes chaque quinzaine, deux compagnies ; un recherché de plus chaque semaine, quatre
 *  au plus, caché à l'entour d'un tableau d'annonces sous un mandat tiré (DSLF 104 l.67-90). Valeur d'adaptation
 *  MyEdO/game#5959, MyEdO/game#7467, MyEdO/game#7495 */
const LEVEES: NonNullable<ReglageDuTour['levees']> = {
  'service-imperial-des-patrouilleurs-routiers': { profil: 'patrouille-routiere', label: 'Levée de la patrouille routière', rythme: RYTHME.gardien, plafond: 6 },
  'patrouille-fluviale-imperiale': { profil: 'patrouille-fluviale', label: 'Levée de la patrouille fluviale', rythme: RYTHME.gardien, plafond: 5 },
  'armee-reguliere-du-reikland': { profil: 'troupe', label: 'Patrouille de l’armée', rythme: RYTHME.gardien, plafond: 3 },
  repurgateurs: { profil: 'repurgateurs', label: 'Levée des répurgateurs', rythme: RYTHME.gardien, plafond: 3 },
  'hommes-betes': { profil: 'harde', label: 'Levée de la harde', rythme: RYTHME.pillard, plafond: 6 },
  'mutants-hors-la-loi': { profil: 'mutants', label: 'Levée des mutants', rythme: RYTHME.pillard, plafond: 4 },
  bandits: { profil: 'brigands', label: 'Levée des brigands', rythme: RYTHME.pillard, plafond: 5 },
  'pirates-des-rivieres': { profil: 'pirates', label: 'Levée des pirates', rythme: RYTHME.pillard, plafond: 5 },
  'gobelins-des-forets': { profil: 'gobelins', label: 'Levée des gobelins', rythme: RYTHME.pillard, plafond: 5 },
  'main-pourpre': { profil: 'cellule-de-culte', label: 'Levée de la Main pourpre', rythme: RYTHME.culte, plafond: 4 },
  'couronne-rouge': { profil: 'cercle-de-la-couronne-rouge', label: 'Levée de la Couronne rouge', rythme: RYTHME.culte, plafond: 4 },
  'maison-wittgenstein': { profil: 'patrouille-des-wittgenstein', label: 'Patrouille des Wittgenstein', rythme: RYTHME.gardien, plafond: 1 },
  'morts-sans-repos': { profil: 'morts-errants', label: 'Morts errants', rythme: RYTHME.morts, plafond: 5 },
  'parade-nocturne': { profil: 'trainards', label: 'Traînards de la Parade', rythme: RYTHME.morts, plafond: 3 },
  'chasseurs-de-primes': { profil: 'chasseurs-de-primes', label: 'Chasseurs de primes', rythme: RYTHME.gardien, plafond: 2 },
  recherches: {
    profil: 'recherche', label: 'Recherché', rythme: RYTHME.pillard, plafond: 4, cachee: true,
    puis: [{ op: 'tirageCommun', table: { id: 'mandat-du-tribunal' }, target: 'heros' }],
  },
};

/** Les soldats de l'Empire et des maisons du Reikland se font brigands quand nul ne les reprend, ni les morts ni le culte. AA 09 l.11 ; valeur
 *  d'adaptation MyEdO/game#7713 */
const DESERTEURS: NonNullable<ReglageDuTour['deserteurs']> = {
  faction: 'bandits', profil: 'brigands', label: 'Bande de déserteurs',
  de: ['armee-reguliere-du-reikland', 'maison-hardenburg', 'maison-wallenstein', 'maison-saponatheim', 'conseil-de-kemperbad'],
};

/** L'équipe qu'envoie chaque repaire d'un héros. Valeur d'adaptation MyEdO/game#7728 */
const EQUIPES: NonNullable<ReglageDuTour['equipes']> = {
  gang: { poste: 'gros-bras', profil: 'equipe-de-gang', label: 'Gros bras du gang', faction: 'gangs-des-aventuriers', enVille: true },
  'bande-de-hors-la-loi': { poste: 'hors-la-loi', profil: 'equipe-de-bande', label: 'Hommes de la bande', faction: 'bandes-des-aventuriers' },
};

/** Le tour d'un jour, la rencontre `rencontre` du plateau de chaque lieu (celui de sa nature : place de marché, quai ou
 *  venelle d'une ville, place, ferme ou orée d'un village, auberge, château, tour, forteresse naine, monastère, tombeau,
 *  cercle de pierres, col de montagne, marais), les levées (`LEVEES`) et les équipes des repaires (`EQUIPES`) ; une rencontre de route se joue au plateau de son paysage
 *  (`MapRoute.ambush` : route, campagne, forêt, collines, fleuve), celle qu'aucun joueur ne tient se résume
 *  (choix de Clem, 2026-12-25, MyEdO/game#5982). Valeur d'adaptation MyEdO/game#5585, MyEdO/game#5959,
 *  MyEdO/game#6082, MyEdO/game#6460 ; le groupe n'y sait d'une autre bande que ce qu'il voit, éclaire ou file, MyEdO/game#7801 */
const REGLAGE_DU_TOUR: ReglageDuTour = { duree: 24 * 60, rencontre: 'rencontre', levees: LEVEES, equipes: EQUIPES, deserteurs: DESERTEURS, rencontres: 'resumees', vue: 'sur-place', eclaireurs: true, pistage: true };

/** Les héros qu'engage son groupe, aucun contenu de projet, aucune succession de patron, aucune réserve, aucune richesse
 *  de départ de compagnie, les profils de ses compagnies et le réglage du tour, sa composition où la guerre coûte (ADE II 27 l.41-42), où les lieux s'administrent (MyEdO/game#6075) et où
 *  le terrain compte (DSLF 113), le plan du
 *  soldat modifié et son livre ; sa seule campagne, ni scénario de test ni fiche de dossier. */
export const contenu: ContenuDUnJeu<typeof LIVRE> = {
  id: 'chroniques',
  formatDuContenu: null,
  successionDuPatron: null,
  offreLesPretires: true,
  richesseDeDepartDeCompagnie: null,
  profilsDeCompagnie: PROFILS, reglageDuTour: REGLAGE_DU_TOUR,
  composition: { proseVO: 'enClair', regles: { 'cout-de-la-guerre': true, 'regie-des-lieux': true, 'voyage-en-pleine-nature': true, 'voyage-allures': true }, modifications: MODIFICATIONS, livre: LIVRE },
  tailleDuGroupe: 4,
  campagnes: [chroniques],
  scenarios: [],
};
