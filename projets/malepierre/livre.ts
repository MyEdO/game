/** LE LIVRE DU PROJET MALEPIERRE (MyEdO/game#5215) : ce que la campagne ajoute à la base et ce qu'elle en change, la
 *  table des ruines et ses fouilles, les factions, les francs-tireurs, les plans des recrues et le prix de la malepierre, tout en donnée (`Livre`, `src/data/schemas/catalogue/composition.ts`). */
import type { JeuOuvert } from '../../src/hote/partie';
import { composerLeJeu } from '../../src/hote/catalogue';
import {
  entreeDe,
  type Id,
  type Money,
} from '../../src/noyau';
import { garanti } from '../../src/lib/garanti';

/** Un éclat de malepierre ramassé, et l'Exposition de la main qui le prend. LDB 19 l.51 ; CRB 043 l.35 */
const ECLAT = { op: 'giveTrapping', objet: { id: 'malepierre-brute' } } as const;
const EXPOSITION = { op: 'corruptionExposure', level: 'moderee', nature: 'physique' } as const;
/** `n` dés à dix faces de pistoles d'argent. */
const bourse = (n: number) => ({ op: 'money', montant: { brass: { times: { of: { dice: { n, sides: 10 } }, factor: 12 } } } }) as const;

/** Chaque rangée de la table des ruines : ses bornes au dé de cent, la dernière ouverte au modificateur du vainqueur, son nom et sa phrase, et la fouille qui la solde, son
 *  Test, ses gains et leur texte. Le gros lot est l'éclat (DSLF 027 l.58), les lots courants la bourse et le joyau
 *  (Lustria 85 l.31). Valeur d'adaptation MyEdO/game#5215 */
const RUINES = [
  ['pierres-nues', 1, 10, 'Pierres nues', 'D’autres sont passés avant vous.', 'retourner-les-pierres', 'Retourner les pierres', { skill: { id: 'perception' }, difficulty: 'difficile' }, [bourse(1)], '1d10 pistoles d’argent.'],
  ['demeure-effondree', 11, 35, 'Demeure effondrée', 'Le toit a cédé, les coffres sont restés.', 'fouiller-la-demeure', 'Fouiller la demeure', { skill: { id: 'perception' }, difficulty: 'intermediaire' }, [bourse(3)], '3d10 pistoles d’argent.'],
  ['echoppe-abandonnee', 36, 60, 'Échoppe abandonnée', 'Le marchand a fui sans fermer sa caisse.', 'vider-l-echoppe', 'Vider l’échoppe', { skill: { id: 'perception' }, difficulty: 'intermediaire' }, [bourse(5)], '5d10 pistoles d’argent.'],
  ['cave-muree', 61, 75, 'Cave murée', 'On a muré cette porte de l’intérieur.', 'ouvrir-la-cave', 'Ouvrir la cave', { skill: { id: 'athletisme' }, difficulty: 'intermediaire' }, [bourse(5), { op: 'giveTrapping', objet: { id: 'ration' }, count: 10 }], '5d10 pistoles d’argent et dix jours de vivres.'],
  ['maison-noble', 76, 90, 'Maison noble', 'Les tapisseries pourrissent, les bijoux non.', 'fouiller-la-maison-noble', 'Fouiller la maison noble', { skill: { id: 'perception' }, difficulty: 'intermediaire' }, [{ op: 'giveTrapping', objet: { id: 'joyau' } }], 'Un joyau de 3 couronnes d’or.'],
  ['lueur-verte', 91, 97, 'Lueur verte', 'Quelque chose luit sous les gravats.', 'ramasser-l-eclat', 'Ramasser l’éclat', undefined, [ECLAT, EXPOSITION], 'Un éclat de malepierre et une Exposition modérée à la Corruption.'],
  ['filon', 98, null, 'Filon', 'La rue entière luit sous la suie.', 'vider-le-filon', 'Vider le filon', undefined, [{ ...ECLAT, count: 3 }, EXPOSITION], 'Trois éclats de malepierre et une Exposition modérée à la Corruption.'],
] as const;

/** Le Test d'une fouille et la valeur d'un éclat, aux livres. Lustria 84 l.44 ; DSLF 027 l.58 */
const FOUILLE = { book: 'lustria', page: 208 } as const;
const MALEPIERRE = { book: 'deft-steps-light-fingers', page: 28 } as const;
const MAISON_DES_RUINES = 'Table des ruines de Mordheim, bornes, Tests et butins, valeurs d’adaptation MyEdO/game#5215.';

/** Les vivres d'une recrue, en tête de son équipement de niveau 1. Valeur d'adaptation MyEdO/game#5215 */
const RATIONS = Array.from({ length: 8 }, () => ({ id: 'ration' }) as const);

/** L'arme et l'armure d'une recrue dont la base n'a pas le plan, et la Caractéristique de son niveau 1. Valeur
 *  d'adaptation MyEdO/game#5215 */
const PLANS = [
  ['hors-la-loi', 'Hors-la-loi', 'capacite-de-combat', ['arme-simple', 'justaucorps-de-cuir']],
  ['gladiateur', 'Gladiateur', 'capacite-de-combat', ['arme-simple', 'bouclier']],
  ['spadassin', 'Spadassin', 'capacite-de-combat', ['arme-simple', 'plastron-de-cuir']],
  ['flagellant', 'Flagellant', 'capacite-de-combat', ['fleau']],
  ['arquebusier', 'Arquebusier', 'capacite-de-tir', ['arquebuse', 'balle-et-poudre', 'arme-simple']],
] as const;

/** Le cœur de règles de la campagne. */
const COEUR = '5e';
const BASE = composerLeJeu({ coeur: COEUR, regles: {} });
/** Le plan d'une recrue de Sigmar, celui que la base donne à sa carrière, Béni par Sigmar. LDB 10 l.109 ; valeur d'adaptation
 *  MyEdO/game#5215 */
const PLANS_DE_SIGMAR = ([['pretre-guerrier-de-sigmar', 'Prêtre guerrier de Sigmar', 'pretre-guerrier'], ['nonne-de-sigmar', 'Nonne de Sigmar', 'nonne']] as const).map(([id, label, carriere]) => {
  const plan = garanti(entreeDe('plansDeCarriere', carriere, BASE), carriere, 'plan de carrière');
  return { ...plan, id, label, maison: `Plan de la recrue ${id} de la campagne de Mordheim, MyEdO/game#5215`, talents: { ...plan.talents, 1: [{ id: 'beni', spec: 'sigmar' }] } } as const;
});

/** Les factions de Mordheim, leur nom, leur couleur et leur source : les bandes et les menaces hors les répurgateurs
 *  et les morts sans repos, de la base, et les camps. ACE 05 l.1712, l.1714 ; LRCC 14 l.5 ; valeurs d'adaptation MyEdO/game#5215 */
const CAMP = { book: 'altdorf-couronne-de-l-empire', page: 114 } as const;
const BRUN_DES_MENACES = '#8a5a2a';
const FACTIONS = [
  ['bande-de-mordheim', 'La bande de Mordheim', '#d8a93a', CAMP],
  ['soeurs-de-sigmar', 'Les Sœurs de Sigmar', '#b03a3a', CAMP],
  ['culte-des-possedes', 'Le Culte des Possédés', '#7a2f8f', { book: 'livre-de-base', page: 333 }],
  ['clan-eshin', 'Le clan Eshin', '#4f6b3a', { book: 'rat-cornu-compagnon', page: 17 }],
  ['mercenaires-de-marienburg', 'Les mercenaires de Marienburg', '#2f6f9f', { book: 'livre-de-base', page: 74 }],
  ['morts-vivants', 'Les Morts-Vivants', '#5a5a6a', { book: 'livre-de-base', page: 328 }],
  ['peaux-vertes', 'Les Peaux-vertes', '#7fb02e', { book: 'livre-de-base', page: 325 }],
  ['choses-du-bois-mort', 'Les choses du Bois mort', BRUN_DES_MENACES, { book: 'zoo-imperial', page: 37 }],
  ['courtisans-mutes', 'Les courtisans mutés', BRUN_DES_MENACES, { book: 'livre-de-base', page: 333 }],
  ['forcats-evades', 'Les forçats', BRUN_DES_MENACES, { book: 'livre-de-base', page: 103 }],
  ['gladiateurs-mutes', 'Les gladiateurs mutés', BRUN_DES_MENACES, { book: 'livre-de-base', page: 72 }],
  ['la-bete', 'La Bête', BRUN_DES_MENACES, { book: 'livre-de-base', page: 324 }],
  ['camp-d-essen', 'Essen', '#9a9a8a', CAMP],
  ['camp-du-havre', 'Le Havre de Sigmar', '#9a9a8a', CAMP],
  ['camp-des-coupe-gorges', 'Le Bourg des Coupe-gorges', '#9a9a8a', CAMP],
  ['camp-de-brigandsburg', 'Brigandsburg', '#9a9a8a', CAMP],
] as const;

/** Les races qu'engagent la bande libre et les mercenaires de Marienburg. Valeur d'adaptation MyEdO/game#5215 */
const RACES_LIBRES = ['humain', 'nain', 'halfling', 'haut-elfe', 'elfe-sylvain'] as const;

/** Les répurgateurs, bande que la base porte déjà : la campagne la modifie (`MODIFICATIONS`). */
const REPURGATEURS = { id: 'repurgateurs', especes: ['humain'], effectifMax: 12, ecu: ['#2c2a30', 'croix-et-flammes'] } as const;
/** Les bandes, dont un joueur fonde l'une et l'IA mène les autres : les races que chacune engage (`especes`), ses membres
 *  vivants au plus (`effectifMax`), le champ et l'emblème de son écu (`ecu`). Valeurs d'adaptation MyEdO/game#5215 */
const BANDES = [
  { id: 'bande-de-mordheim', especes: RACES_LIBRES, effectifMax: 15, ecu: ['#7d5a14', 'comete-chevelue'] },
  { id: 'mercenaires-de-marienburg', especes: RACES_LIBRES, effectifMax: 15, ecu: ['#dccfa6', 'couronne-de-manann'] },
  { id: 'soeurs-de-sigmar', especes: ['humain'], effectifMax: 15, ecu: ['#8e2626', 'marteau-de-sigmar'] },
  REPURGATEURS,
  { id: 'culte-des-possedes', especes: ['humain', 'homme-bete'], effectifMax: 15, ecu: ['#4c1c5c', 'oeil-corrompu'] },
  { id: 'clan-eshin', especes: ['skaven'], effectifMax: 20, ecu: ['#33452a', 'trois-griffes'] },
  { id: 'morts-vivants', especes: ['humain', 'goule'], effectifMax: 15, ecu: ['#43434f', 'crane-couronne'] },
  { id: 'peaux-vertes', especes: ['orc', 'gobelin'], effectifMax: 20, ecu: ['#4a3216', 'hure-de-peau-verte'] },
] as const;
/** L'id d'une bande de Mordheim. */
export type Bande = (typeof BANDES)[number]['id'];
export const IDS_DES_BANDES: readonly Bande[] = BANDES.map(({ id }) => id);

/** Les menaces, dont chacune tient un quartier. */
const MENACES = ['choses-du-bois-mort', 'morts-sans-repos', 'courtisans-mutes', 'forcats-evades', 'gladiateurs-mutes', 'la-bete'] as const;
/** Les bandes neutres entre elles au départ, une paire par ligne ; toute autre faction des bandes et des menaces est
 *  hostile à chacune. Valeur d'adaptation MyEdO/game#5215 */
const PAIRES_NEUTRES: readonly (readonly [Bande, Bande])[] = [
  ['bande-de-mordheim', 'soeurs-de-sigmar'], ['bande-de-mordheim', 'repurgateurs'],
  ['mercenaires-de-marienburg', 'soeurs-de-sigmar'], ['mercenaires-de-marienburg', 'repurgateurs'],
  ['soeurs-de-sigmar', 'repurgateurs'],
];
const hostilesA = (id: string) => [...IDS_DES_BANDES, ...MENACES]
  .filter((h) => h !== id && !PAIRES_NEUTRES.some((p) => p.some((x) => x === h) && p.some((x) => x === id)))
  .map((h) => ({ faction: { id: h as Id<'faction'> }, attitude: 'hostile' as const }));
/** Les habits des Sœurs de Sigmar, le foulard et la capuche, et les pièces de chacun. Valeur d'adaptation MyEdO/game#5215 */
const HABITS_DE_SOEUR = [
  ['habit-de-soeur-de-sigmar', 'Habit de Sœur de Sigmar', { vet1: { id: 'tissu-vieux-rose' } }, ['robe', 'ceinture', 'sceau-de-cire', 'insigne', 'bandeau', 'parchemins-de-ceinture']],
  ['habit-de-soeur-de-sigmar-a-capuche', 'Habit de Sœur de Sigmar à capuche', { vet1: { id: 'tissu-ecru' }, vet2: { id: 'tissu-rouge' } }, ['capuche', 'tabard', 'ceinture', 'insigne', 'bottes']],
] as const;

/** Le sexe et la tenue des membres d'une bande qui les fixe. Valeur d'adaptation MyEdO/game#5215 */
const SOEUR = { id: HABITS_DE_SOEUR[0][0] };
const MEMBRES: Partial<Record<string, { sexe: 'F'; tenues: Record<'pretre-guerrier' | 'pretre-guerrier-5e', typeof SOEUR> }>> = {
  'soeurs-de-sigmar': { sexe: 'F', tenues: { 'pretre-guerrier': SOEUR, 'pretre-guerrier-5e': SOEUR } },
};

/** Ce que la campagne pose à la faction d'une bande : ses races, son effectif, son écu et ses relations. */
const deLaBande = ({ id, especes, effectifMax, ecu: [champDeLEcu, embleme] }: (typeof BANDES)[number]) => ({
  especes: [...especes], effectifMax, champDeLEcu, embleme: { id: embleme }, relations: hostilesA(id),
});

/** `n` couronnes d'or. */
const couronnes = (n: number) => ({ gold: n, silver: 0, brass: 0 });
/** Les factions hors la liste `servies`, celles qu'un franc-tireur refuse. */
const toutesSauf = (...servies: Bande[]) => IDS_DES_BANDES.filter((id) => !servies.includes(id));
/** Les bandes que servent le chevalier, l'éclaireur elfe et le tueur nain. */
const HONORABLES = ['bande-de-mordheim', 'mercenaires-de-marienburg', 'repurgateurs'] as const;

/** Ce qu'un franc-tireur a de propre : sa solde de la semaine quand sa fiche n'a pas de carrière, ses sorts, son service d'une
 *  seule bataille, son engagement sans prime, son sexe quand son profil ne le dit pas. */
type PropreAuFranc = { solde?: Money; sorts?: readonly Id<'spell'>[]; sansRenouvellement?: true; sansPrime?: true; sexe?: 'F' };

/** Les soldes d'un engagé d'Argent 5 et d'Argent 4, et celle d'un ogre. LDB 75 l.5 ; CRB 101 l.13 ; CRB 018 l.1605 ; HOW 05 l.7 */
const ARGENT_5 = couronnes(6), ARGENT_4 = { gold: 4, silver: 16, brass: 0 }, SOLDE_D_UN_OGRE = couronnes(6);

/** Les francs-tireurs : leur nom, le profil du bestiaire dont ils sont, les factions qu'ils refusent, puis ce
 *  qui leur est propre (`PropreAuFranc`). Valeurs d'adaptation MyEdO/game#5215 */
const FRANCS_TIREURS = [
  ['gladiateur-a-louer', 'Gladiateur', 'humain', ['morts-vivants', 'clan-eshin'], {}],
  ['ogre-a-louer', 'Ogre', 'ogre', ['clan-eshin'], { solde: SOLDE_D_UN_OGRE }],
  ['halfling-a-louer', 'Archer halfling', 'halfling', ['clan-eshin', 'morts-vivants', 'culte-des-possedes', 'peaux-vertes'], {}],
  ['mage-a-louer', 'Mage', 'humain', ['repurgateurs', 'soeurs-de-sigmar', 'peaux-vertes'], { sorts: ['choc', 'flechette'] }],
  ['chevalier-solitaire', 'Chevalier solitaire', 'chevalier', toutesSauf(...HONORABLES), { solde: ARGENT_5 }],
  ['eclaireur-elfe', 'Éclaireur elfe', 'elfe-haut-et-sylvain', toutesSauf(...HONORABLES), {}],
  ['tueur-de-trolls-a-louer', 'Tueur de trolls', 'nain', toutesSauf(...HONORABLES), {}],
] as const;

/** Les francs-tireurs célèbres, un seul de chacun au monde, dans la même forme. Valeurs d'adaptation MyEdO/game#5215 */
const CELEBRES = [
  ['aenur', 'Aenur, l’épée du crépuscule', 'elfe-haut-et-sylvain', ['clan-eshin', 'culte-des-possedes', 'morts-vivants', 'peaux-vertes'], { sansRenouvellement: true }],
  ['johann-le-surin', 'Johann le Surin', 'tueur-a-gages', ['clan-eshin', 'culte-des-possedes', 'morts-vivants'], { solde: ARGENT_4 }],
  ['bertha-bestraufrung', 'Bertha Bestraufrung', 'humain', toutesSauf('soeurs-de-sigmar'), { sansPrime: true, sexe: 'F' }],
  ['veskit', 'Veskit', 'assassin', toutesSauf('clan-eshin'), { solde: ARGENT_4 }],
] as const;

/** La prime d'un franc-tireur et d'un célèbre, en semaines de ses gages. Valeurs d'adaptation MyEdO/game#5215 */
const SEMAINES_DE_PRIME = 4, SEMAINES_D_UN_CELEBRE = 10;

/** La fiche d'un franc-tireur : le profil `base` du bestiaire sous son nom et son embauche, sans monture, à la prime de
 *  `semaines` semaines de ses gages, sauf `sansPrime`. */
const ficheDuFrancTireur = <I extends string>([id, label, base, refuse, { solde, sorts, sansRenouvellement, sansPrime, sexe }]: readonly [I, string, string, readonly string[], PropreAuFranc], semaines: number) => {
  const { char, traits, optionals, skills, talents, trappings, spells, appearance, followsCharacterRules, grantGroups, title, folder, source } = garanti(entreeDe('creatures', base, BASE), base, 'profil du bestiaire');
  return {
    id, type: 'creatures', label, title, folder, char, traits, optionals, skills, talents, grantGroups, source,
    maison: `Franc-tireur de la campagne de Mordheim, profil « ${base} », valeurs d’adaptation MyEdO/game#5215.`,
    trappings: trappings.filter((x) => !('nature' in x)), spells: sorts ? [...sorts] : spells,
    ...(appearance ? { appearance: { ...appearance, ...(sexe ? { sex: sexe } : {}) } } : {}), ...(followsCharacterRules ? { followsCharacterRules } : {}),
    embauche: {
      ...(sansPrime ? {} : { semaines }), refuse: refuse as readonly Id<'faction'>[] as Id<'faction'>[], ...(solde ? { weekly: solde } : {}),
      ...(sansRenouvellement ? { sansRenouvellement } : {}),
    },
  } as const;
};

/** La table des ruines, que tire la fouille de chaque quartier. MyEdO/game#5274 */
const TABLE_DES_RUINES = 'ruines-de-mordheim';

export const LIVRE = {
  'sites.json': [{
    id: TABLE_DES_RUINES, type: 'sites', label: 'Ruines de Mordheim', maison: MAISON_DES_RUINES, die: { n: 1, sides: 100 }, borneHauteOuverte: true,
    entries: RUINES.map(([id, min, max, label, desc, fouille]) => ({ id, min, max, label, desc, fouilles: [fouille] })),
  }],
  'activities.json': RUINES.map(([, , , , , id, label, test, onSuccess, effet]) => ({
    id, type: 'activities', label, icon: 'interface/rechercher', contexts: [], source: test ? FOUILLE : MALEPIERRE, maison: MAISON_DES_RUINES,
    ...(test ? { tests: [test] } : {}), onSuccess,
    stake: [{ genre: 'reussite', titre: 'Réussite', effet }], stakeForm: 'descripteur',
  })),
  'factions.json': FACTIONS.map(([id, label, couleur, source]) => {
    const bande = BANDES.find((b) => b.id === id);
    return {
      id, type: 'factions', label, source, maison: 'Faction de la campagne de Mordheim, valeur d’adaptation MyEdO/game#5215.', couleur,
      ...(bande ? { ...deLaBande(bande), ...MEMBRES[bande.id] } : id.startsWith('camp-') ? {} : { relations: hostilesA(id) }),
    } as const;
  }),
  'creatures.json': [...FRANCS_TIREURS.map((x) => ficheDuFrancTireur(x, SEMAINES_DE_PRIME)), ...CELEBRES.map((x) => ({ ...ficheDuFrancTireur(x, SEMAINES_D_UN_CELEBRE), named: true as const }))],
  'garde-robe.json': HABITS_DE_SOEUR.flatMap(([id, label, couleurs, pieces]) => [
    { id, type: 'garde-robe', label, kind: 'tenue', couleurs },
    { id: `tenue-${id}`, type: 'garde-robe', label, kind: 'ensemble', habille: { id, type: 'tenue' }, pieces: [...pieces] },
  ] as const),
  'plans-de-carriere.json': [...PLANS_DE_SIGMAR, ...PLANS.map(([id, label, carac, equipement]) => ({
    id, type: 'plans-de-carriere', label, maison: `Plan de la recrue ${id} de la campagne de Mordheim, MyEdO/game#5215`, carriere: { id },
    talents: {}, competences: {}, caracteristiques: { 1: [carac] }, equipement: { 1: [...RATIONS, ...equipement.map((x) => ({ id: x }))] },
  } as const))],
} as const;

/** L'éclat de malepierre vaut 3 CO (DSLF 027 l.58) ; le raffiné, au même prix. Brut ou raffiné, il se revend à un cours qui
 *  baisse à chaque exemplaire de la semaine : le premier au prix listé, puis vers la moitié d'une revente ordinaire
 *  (LDB 59 l.54), et dessous. Valeur d'adaptation MyEdO/game#5215 */
const ECLAT_VENDU = { price: { gold: 3, silver: 0, brass: 0 }, valeurDeRevente: { cours: { marche: 'malepierre', parts: [100, 60, 45, 40] } } };

const MODIFICATIONS: NonNullable<JeuOuvert['composition']['modifications']> = {
  factions: { repurgateurs: deLaBande(REPURGATEURS), 'morts-sans-repos': { couleur: BRUN_DES_MENACES, relations: hostilesA('morts-sans-repos') } },
  trappings: { 'malepierre-brute': ECLAT_VENDU, 'malepierre-raffinee': ECLAT_VENDU },
};

/** La composition du jeu, sous laquelle sa partie se joue et son paquet se juge : le cœur de règles de la 5e, que le joueur
 *  change à la nouvelle partie (MyEdO/game#7000), et les espèces du livre fan Peuples du bestiaire, celles de ses bandes
 *  (MyEdO/game#5216, MyEdO/game#5998), et leurs variantes (#6003). CRB 005 l.13 ; CRB 102 l.19 ; LDB 76 l.45 */
export const COMPOSITION = {
  coeur: COEUR, regles: { 'creation-peuples-du-bestiaire': true, 'facultatifs-a-la-creation': true, 'groupe-evanoui-se-reveille': true }, modifications: MODIFICATIONS, livre: LIVRE,
} as const;
