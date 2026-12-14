/**
 * La fiche du héros (#4411), ouverte sur ses possessions (`../../heros.md`, section `fiche-possessions`), au gabarit de
 * la fiche jugée (`../../../maquettes/fiche-du-heros.jpg`), en zones de la fiche que le kit monte (`GABARITS.fiche`,
 * `hotes/kit/fiche.ts`) : les panoplies et la ligne pressée, dont les gestes sont ceux de
 * `src/noyau/gestesDeLObjet.ts` ; panoplies `creerLaPanoplie`, `supprimerLaPanoplie`, `garnirLaPanoplie`
 * (`src/noyau/partyFlow.ts`, LDB 14 l.138), composant `acheterLaComposante` (LDB 46 l.107-113), prothèse
 * `entrainerLaProthese` (LDB 73 l.19, l.23), Faveur `src/noyau/favorFlow.ts` (LDB 23 l.141-151).
 */
import type { Bouton, Element, Entite, Icone, Jauge, Puce } from '../../../../../../src/hote/elements.ts';
import { bouton, choix, entite, ligne, puce, type ZonesDeLaFiche } from './elements.ts';
import type { Carac, Ecran, FicheDuHeros, HerosDuGroupe } from './maquette.ts';

const CARACS: Carac[] = ['M', 'CC', 'CT', 'F', 'E', 'I', 'Ag', 'Dex', 'Int', 'FM', 'Soc', 'B'];
const profil = (valeurs: number[]) => valeurs.map((valeur, k) => ({ carac: CARACS[k], valeur }));
/** Le profil d'Ilyanwe, que le tour de combat lit aussi (la portée de ses Sorts). */
export const PROFIL_D_ILYANWE = profil([5, 33, 30, 26, 45, 62, 58, 52, 80, 70, 29, 17]);

/** Un geste de la fiche, sans commande à jouer. */
const geste = (id: string, libelle: string, refus: string | null = null, presse = false): Bouton => bouton(id, libelle, { type: id, args: [] }, presse, refus);
/** Le dessin `id`. */
const icone = (id: string): Icone => ({ type: 'icone', id: 'icone', icone: id });
/** Une jauge `courant` sur `max`. */
const jauge = (id: string, libelle: string, courant: number, max: number): Jauge => ({ type: 'jauge', id, ton: 'neutre', libelle, courant, max, texte: `${courant} / ${max}` });
/** Une puce et son dessin. */
const puceDessinee = (id: string, libelle: string, valeur: string | null, dessin?: string, ton: Puce['ton'] = 'neutre'): Puce => ({ ...puce(id, libelle, valeur, null, ton), ...(dessin ? { icone: dessin } : {}) });

/** Les réserves d'un héros, en puces dessinées : les quatre du 4e, ou le Destin et la Chance seuls. */
const RESERVES: [string, string, string][] = [['destin', 'Destin', 'ressource/destin'], ['chance', 'Chance', 'interface/etoile'], ['resilience', 'Résilience', 'ressource/resilience'], ['determination', 'Détermination', 'melee/poing']];
/** Un État du héros, pressé pour s'ouvrir au Compendium. */
const etat = (id: string, libelle: string, valeur: number): Puce => ({ ...puce(`etat/${id}`, libelle, String(valeur), null, 'alerte'), jeu: { type: `etat/${id}`, args: [] } });

/** Le porteur : son buste par son id, son nom, son espèce, sa carrière, ses Blessures (`blessures` sur `max`), ses
 *  réserves dans l'ordre de `RESERVES`, puis sa `suite` (sa bourse, ses États). */
const porteur = (id: string, nom: string, espece: string, carriere: string, [blessures, max]: [number, number], reserves: number[], suite: Element[] = []): Entite =>
  entite(id, nom, [
    puce('espece', espece, null), puce('carriere', carriere, null), jauge('blessures', 'Blessures', blessures, max),
    ...reserves.map((valeur, k) => puceDessinee(`reserve/${RESERVES[k][0]}`, RESERVES[k][1], String(valeur), RESERVES[k][2])),
    ...suite,
  ]);

/** Les sections `cles` du héros, chacune son onglet ; les possessions, leur page ; `contenus` : par clé, la page d'une
 *  section (une entité) ou ses éléments. */
const NOMS_DES_SECTIONS: Record<string, string> = {
  attaques: 'Attaques', competences: 'Compétences', talents: 'Talents', sorts: 'Sorts', possessions: 'Possessions', destinee: 'Destinée', progression: 'Progression',
};
const sections = (cles: string[], possessions: Entite, contenus: Record<string, Entite | Element[]> = {}): Entite[] =>
  cles.map((k) => {
    const contenu = k === 'possessions' ? possessions : contenus[k] ?? [];
    return Array.isArray(contenu) ? entite(`section/${k}`, NOMS_DES_SECTIONS[k], contenu) : { ...entite(`section/${k}`, NOMS_DES_SECTIONS[k], []), page: contenu };
  });

/** Une arme de la page des Attaques : son dessin, son nom, son Test, ses Dégâts et leur total, son Allonge ou sa Portée
 *  (`mesure`), ses Atouts et Défauts. */
const arme = (rang: number, dessin: string, nom: string, test: number, [degats, total]: [string, number], mesure: ['allonge' | 'portee', string], qualites: string[] = []): Entite =>
  entite(`arme/${rang}`, nom, [
    icone(dessin), puce('test', 'Test', String(test)), puce('degats', 'Dégâts', degats), puce('degats/total', 'Dégâts', String(total)),
    puce(mesure[0], mesure[0] === 'allonge' ? 'Allonge' : 'Portée', mesure[1]), ...qualites.map((q, k) => puce(`qualite/${k}`, q, null)),
  ]);
/** La page des Attaques. */
const attaques = (armes: Entite[]): Entite => entite('attaques', 'Attaques', armes);
/** Les termes d'une section (`famille`), chacun son nom, sa valeur et son détail. */
const termes = (famille: string, liste: [string, (string | null)?, (string | null)?][]): Puce[] => liste.map(([nom, valeur = null, detail = null], k) => puce(`${famille}/${k}`, nom, valeur, detail));

/** Une panoplie : sa main principale et sa secondaire (l'arme, son dessin), prise par l'arme de l'autre main ; tenue,
 *  au ton `reussite` ; le refus de l'ôter. */
const panoplie = (id: string, main: [string, string] | null, secondaire: [string, string] | null, { tenue = false, prise = false, refus = null as string | null } = {}): Entite =>
  entite(`panoplie/${id}`, id, [
    puceDessinee('main', 'Main principale', main?.[1] ?? null, main?.[0]),
    puceDessinee('secondaire', 'Main secondaire', secondaire?.[1] ?? null, secondaire?.[0], prise ? 'ferme' : 'neutre'),
    geste('prendre', 'Prendre', null, tenue), geste('oter', 'Ôter', refus),
  ], tenue ? 'reussite' : 'neutre');

/** Une ligne d'objet : sa page, son dessin, son nom, où il est (`ou`) ou combien il en a (`nombre`) ; pressée. */
const objet = (id: string, dessin: string, nom: string, ou: string, pressee = false, fin: 'ou' | 'nombre' = 'ou'): Bouton =>
  ({ ...geste(`possession/${id}`, nom, null, pressee), page: entite(id, nom, [icone(dessin), puce(fin, ou, null)]) });

/** Une pièce d'armure portée : son id de possession, son nom, sa couche (LDB 63 l.60, l.74), les localisations
 *  qu'elle couvre et ses Points d'Armure. */
type Couche = 'souple' | 'flexible' | 'rigide';
type Localisation = 'tete' | 'brasG' | 'brasD' | 'corps' | 'jambeG' | 'jambeD';
type Piece = [id: string, nom: string, couche: Couche, localisations: Localisation[], pa: number];
const COUCHES: [Couche, string][] = [['souple', 'Souple'], ['flexible', 'Flexible'], ['rigide', 'Rigide']];
const LOCALISATIONS: [Localisation, string][] = [['tete', 'Tête'], ['brasG', 'Bras gauche'], ['brasD', 'Bras droit'], ['corps', 'Corps'], ['jambeG', 'Jambe gauche'], ['jambeD', 'Jambe droite']];
const BRAS: Localisation[] = ['brasG', 'brasD'];
const JAMBES: Localisation[] = ['jambeG', 'jambeD'];
/** L'armure portée : par localisation, la pièce de chaque couche, qui ouvre sa possession (`pressee`, celle ouverte),
 *  et la somme de leurs Points d'Armure ; la `cape`, à part. */
const armure = (pieces: Piece[] = [], cape: [id: string, nom: string] | null = null, pressee?: string): Entite => {
  const emplacement = (id: string, libelle: string, piece?: [id: string, nom: string, ...unknown[]]): Puce => ({
    ...puce(id, libelle, piece?.[1] ?? null, null, piece && piece[0] === pressee ? 'reussite' : 'neutre'), ...(piece ? { jeu: { type: `possession/${piece[0]}`, args: [] } } : {}),
  });
  return entite('armure', 'Armure portée', [
    ...LOCALISATIONS.map(([l, nom]) => {
      const portees = pieces.filter((x) => x[3].includes(l));
      return entite(`localisation/${l}`, nom, [...COUCHES.map(([c, libelle]) => emplacement(`couche/${c}`, libelle, portees.find((x) => x[2] === c))), puce('pa', 'PA', String(portees.reduce((n, x) => n + x[4], 0)))]);
    }),
    entite('cape', 'Cape', [emplacement('piece', 'Cape', cape ?? undefined)]),
  ]);
};

/** La page des possessions : l'armure portée, les panoplies, ce qui est porté d'autre, en vrac ou rangé, les Faveurs
 *  dues. */
const possessions = (portee: Entite, panoplies: Entite[], porte: Bouton[], vrac: Bouton[], faveurs: Bouton[] = []): Entite => entite('possessions', 'Possessions', [
  portee, entite('panoplies', 'Panoplies', [...panoplies, geste('creer', 'Nouvelle panoplie')]),
  entite('porte', 'Porté', porte), entite('vrac', 'En vrac et rangé', vrac),
  ...(faveurs.length ? [entite('faveurs', 'Faveurs dues', faveurs)] : []),
]);

/** La possession ouverte : ses gestes, sa page (son dessin, son nom, ce qu'elle est, ses parts). */
const ouverte = (id: string, dessin: string, nom: string, sous: string, gestes: Element[], parts: Element[] = []): Entite =>
  ({ ...entite(id, nom, gestes), page: entite(id, nom, [icone(dessin), ligne('sous', sous), ...parts]) });
/** Un geste qui va vers une valeur (`liste`). */
const vers = (id: string, libelle: string, valeur: string) => choix(id, libelle, [geste(`${id}/0`, valeur)], 'liste');
const RANGER = vers('ranger', 'Ranger dans', 'Sac à dos');
const POSER = geste('poser', 'Poser au sol');

/** Les deux héros du groupe, celui dont la fiche est lue choisi. */
const groupe = (lu: string): HerosDuGroupe[] => [
  { id: 'ilyanwe', nom: 'Ilyanwe la Voilée', carriere: 'Sorcière', blessures: 17, max: 17, ...(lu === 'ilyanwe' ? { choisi: true } : {}) },
  { id: 'berta', nom: 'Berta', carriere: 'Soldate', blessures: 12, max: 12, ...(lu === 'berta' ? { choisi: true } : {}) },
];
/** Les zones de la fiche : le porteur, son profil, ses sections, la possession ouverte, la croix. */
const zones = (lu: Entite, valeurs: { carac: Carac; valeur: number }[], ouvertes: Entite[], objetOuvert: Entite | null): ZonesDeLaFiche => ({
  'fiche.porteur': [lu], 'fiche.profil': valeurs.map((c) => puce(`carac/${c.carac}`, c.carac, String(c.valeur))),
  'fiche.sections': ouvertes, 'fiche.objet': objetOuvert ? [objetOuvert] : [], 'fiche.gestes': [geste('fermer', 'Fermer')], 'fiche.source': [], 'groupe.heros': [],
});

/** Les possessions d'Ilyanwe, la ligne `pressee` de son vrac ouverte. */
const possessionsDIlyanwe = (pressee?: 'dague' | 'composant') => possessions(
  armure(),
  [panoplie('baton', ['objet/baton', 'Bâton de combat'], null, { tenue: true, prise: true }), panoplie('dague', ['objet/dague', 'Dague'], null)],
  [objet('baton', 'objet/baton', 'Bâton de combat', 'En main'), objet('robe', 'objet/cape', 'Robe', 'Portée'), objet('sac', 'objet/sac', 'Sac à dos', 'Porté')],
  [objet('dague', 'objet/dague', 'Dague', 'Seconde panoplie', pressee === 'dague'), objet('grimoire', 'navigation/compendium', 'Grimoire', 'Dans : Sac à dos'),
    objet('licence', 'fichier/document', 'Licence magique', 'Dans : Sac à dos'), objet('composant-1', 'objet/consommable', 'Composant d\'incantation', 'Mur de feu'),
    objet('composant-2', 'objet/consommable', 'Composant d\'incantation', 'À lier', pressee === 'composant')],
);
/** Les possessions de Berta, sa `pressee` ouverte ; `vrac`, ce qu'elle a en vrac ou rangé. */
const VRAC_DE_BERTA = [objet('dague', 'objet/dague', 'Dague', 'Dans : Sac à dos'), objet('vivres', 'ressource/vivres', 'Vivres, 1 jour', '× 3', false, 'nombre')];
const ARMURE_DE_BERTA: Piece[] = [['veste', 'Veste de cuir', 'souple', [...BRAS, 'corps'], 1]];
/** Berta en armes : trois couches au Corps, deux à la Tête et aux Bras, une aux Jambes. */
const ARMURE_DE_GUERRE: Piece[] = [
  ['calotte', 'Calotte de cuir', 'souple', ['tete'], 1], ['heaume', 'Heaume ouvert', 'rigide', ['tete'], 2], ...ARMURE_DE_BERTA,
  ['cotte', 'Cotte de mailles', 'flexible', [...BRAS, 'corps'], 2], ['plastron', 'Plastron', 'rigide', ['corps'], 2], ['jambieres', 'Jambières de cuir', 'souple', JAMBES, 1],
];
const possessionsDeBerta = (pressee?: 'prothese' | 'faveur' | 'cotte', vrac: Bouton[] = VRAC_DE_BERTA, pieces = ARMURE_DE_BERTA, cape: [string, string] | null = null) => possessions(
  armure(pieces, cape, pressee),
  [panoplie('epee', ['objet/arme', 'Arme simple'], ['objet/bouclier', 'Bouclier'], { tenue: true, refus: 'Dernière panoplie — un héros en garde toujours une.' })],
  [objet('epee', 'objet/arme', 'Arme simple', 'En main'), objet('bouclier', 'objet/bouclier', 'Bouclier', 'En main'),
    objet('jambe', 'medical/jambe', 'Fausse jambe', 'Portée', pressee === 'prothese'), objet('sac', 'objet/sac', 'Sac à dos', 'Porté')],
  vrac,
  [{ ...geste('faveur/blucher', 'Capitaine Blucher', null, pressee === 'faveur'), page: entite('blucher', 'Capitaine Blucher', [icone('fichier/document'), puce('niveau', 'Majeure', null), jauge('solde', 'Activités consécutives à l’interlude', 1, 2)]) }],
);
const PROFIL_DE_BERTA = profil([4, 41, 33, 38, 36, 31, 30, 28, 27, 34, 29, 12]);
const SECTIONS_D_ILYANWE = ['attaques', 'competences', 'talents', 'sorts', 'possessions'];
const SECTIONS_DE_BERTA = ['attaques', 'competences', 'talents', 'possessions'];

/** La fiche d'Ilyanwe, la ligne `pressee` de son vrac ouverte. */
const ilyanwe = (nom: string, pressee: 'dague' | 'composant', objetOuvert: Entite, survol?: string): FicheDuHeros => ({
  nom, gabarit: 'fiche', pressee: 'section/possessions', ...(survol ? { survol } : {}), groupe: groupe('ilyanwe'),
  zones: zones(porteur('ilyanwe', 'Ilyanwe la Voilée', 'Hauts elfes', 'Sorcière', [17, 17], [4, 4, 3, 3]), PROFIL_D_ILYANWE, sections(SECTIONS_D_ILYANWE, possessionsDIlyanwe(pressee)), objetOuvert),
});

/** La fiche de Berta, sa `pressee` ouverte. */
const berta = (nom: string, pressee: 'prothese' | 'faveur', objetOuvert: Entite, survol?: string): FicheDuHeros => ({
  nom, gabarit: 'fiche', pressee: 'section/possessions', ...(survol ? { survol } : {}), groupe: groupe('berta'),
  zones: zones(porteur('berta', 'Berta', 'Humains (Reiklander)', 'Soldate', [12, 12], [2, 2, 2, 2]), PROFIL_DE_BERTA, sections(SECTIONS_DE_BERTA, possessionsDeBerta(pressee)), objetOuvert),
});

/** Les armes de Berta, sa bourse et son État. */
const ARMES_DE_BERTA = attaques([
  arme(0, 'objet/arme', 'Arme simple', 51, ['+BF+4', 7], ['allonge', 'Moyenne']),
  arme(1, 'objet/bouclier', 'Bouclier', 46, ['+BF+2', 5], ['allonge', 'Très courte'], ['Protectrice 2', 'Défensive', 'Inoffensive']),
  arme(2, 'objet/dague', 'Dague', 46, ['+BF+2', 5], ['allonge', 'Très courte']),
  arme(3, 'objet/arbalete', 'Arbalète', 38, ['+9', 9], ['portee', '60'], ['Recharge 1']),
]);
const SUITE_DE_BERTA = [puce('bourse', 'Bourse', '3 CO 12/4'), etat('a-terre', 'À Terre', 1), etat('hemorragique', 'Hémorragique', 2)];

/** Les Compétences d'Ilyanwe : la valeur du Test, sa Caractéristique et ses Augmentations au détail. */
const COMPETENCES_D_ILYANWE = termes('competence', [
  ['Art (Calligraphie)', '57', 'Dex 52 + 5 Augmentations'], ['Athlétisme', '58'], ['Calme', '80', 'FM 70 + 10 Augmentations'], ['Charme', '29'], ['Chevaucher (Cheval)', '58'],
  ['Commandement', '34', 'Soc 29 + 5 Augmentations'], ['Conduite d’attelage', '58'], ['Corps à corps (Base)', '38', 'CC 33 + 5 Augmentations'], ['Discrétion (Rurale)', '58'],
  ['Divertissement (Chant)', '34', 'Soc 29 + 5 Augmentations'], ['Escalade', '26'], ['Esquive', '63', 'Ag 58 + 5 Augmentations'], ['Évaluation', '85', 'Int 80 + 5 Augmentations'],
  ['Focalisation (Aqshy)', '85', 'FM 70 + 15 Augmentations'], ['Intimidation', '26'], ['Intuition', '67', 'I 62 + 5 Augmentations'], ['Langue (Magick)', '90', 'Int 80 + 10 Augmentations'],
  ['Langue (Reikspiel)', '83', 'Int 80 + 3 Augmentations'], ['Marchandage', '29'], ['Musicien (Harpe)', '57', 'Dex 52 + 5 Augmentations'], ['Natation', '26'], ['Orientation', '65', 'I 62 + 3 Augmentations'],
  ['Pari', '80'], ['Perception', '72', 'I 62 + 10 Augmentations'], ['Projectiles (Arc)', '35', 'CT 30 + 5 Augmentations'], ['Ragot', '29'], ['Résistance', '45'], ['Résistance à l’alcool', '45'],
  ['Savoir (Magie)', '90', 'Int 80 + 10 Augmentations'], ['Savoir (Théologie)', '83', 'Int 80 + 3 Augmentations'], ['Soin aux animaux', '80'], ['Subornation', '29'], ['Survie en extérieur', '80'], ['Voile', '58'],
]);
const TALENTS_D_ILYANWE = termes('talent', [
  ['Diction instinctive'], ['Harmonisation aethyrique', '2'], ['Lire/Écrire'], ['Magie des Arcanes (Feu)'], ['Magie mineure'], ['Perspicace'], ['Résistance à la magie'],
  ['Sang-froid'], ['Seconde vue'], ['Sens aiguisé (Vue)'], ['Sixième sens'], ['Vision nocturne'],
]);
const SORTS_D_ILYANWE = termes('sort', [['Carreau', 'NI 4'], ['Cautériser', 'NI 4'], ['Dôme', 'NI 7'], ['Mur de feu', 'NI 6']]);
const ARMES_D_ILYANWE = attaques([
  arme(0, 'objet/baton', 'Bâton de combat', 38, ['+BF+4', 6], ['allonge', 'Longue'], ['Assommante', 'Défensive']),
  arme(1, 'objet/dague', 'Dague', 38, ['+BF+2', 4], ['allonge', 'Très courte']),
]);
const CONTENUS_D_ILYANWE = { attaques: ARMES_D_ILYANWE, competences: COMPETENCES_D_ILYANWE, talents: TALENTS_D_ILYANWE, sorts: SORTS_D_ILYANWE };

/** Un long vrac : ce qu'un héros amasse en route, assez pour que la liste défile. */
const LONG_VRAC = ([
  ['dague', 'objet/dague', 'Dague', 'Dans : Sac à dos'], ['arbalete', 'objet/arbalete', 'Arbalète', 'Seconde panoplie'], ['carreaux', 'objet/munition', 'Carreaux', '× 12', 'nombre'],
  ['vivres', 'ressource/vivres', 'Vivres, 1 jour', '× 3', 'nombre'], ['couverture', 'objet/cape', 'Couverture', 'Dans : Sac à dos'], ['corde', 'objet/divers', 'Corde, 10 mètres', 'Dans : Sac à dos'],
  ['briquet', 'objet/divers', 'Boîte d’amadou', 'Dans : Sac à dos'], ['gourde', 'objet/consommable', 'Outre', 'Dans : Sac à dos'], ['torches', 'objet/divers', 'Torche', '× 4', 'nombre'],
  ['lanterne', 'objet/divers', 'Lanterne', 'Dans : Sac à dos'], ['huile', 'objet/consommable', 'Huile de lampe', '× 2', 'nombre'], ['bandages', 'objet/consommable', 'Bandage', '× 5', 'nombre'],
  ['cataplasme', 'objet/consommable', 'Cataplasme médicinal', '× 2', 'nombre'], ['des', 'objet/divers', 'Dés', 'Dans : Bourse'], ['cartes', 'objet/divers', 'Jeu de cartes', 'Dans : Bourse'],
  ['uniforme', 'objet/cape', 'Uniforme', 'Dans : Sac à dos'], ['gamelle', 'objet/divers', 'Gamelle et couverts', 'Dans : Sac à dos'], ['pied-de-biche', 'objet/divers', 'Pied-de-biche', 'Dans : Sac à dos'],
  ['grappin', 'objet/divers', 'Grappin', 'Dans : Sac à dos'], ['bourse', 'objet/sac', 'Bourse', 'En vrac'], ['tente', 'objet/divers', 'Tente', 'En vrac'], ['pelle', 'objet/divers', 'Pelle', 'En vrac'],
] as [string, string, string, string, ('ou' | 'nombre')?][]).map(([id, dessin, nom, ou, fin]) => objet(id, dessin, nom, ou, false, fin));

export default {
  etats: [
    ilyanwe('fiche-possessions', 'dague', ouverte('dague', 'objet/dague', 'Dague', 'Arme de mêlée · Base', [
      geste('main', 'Main principale'), geste('secondaire', 'Main secondaire', 'Arme à deux mains — pas de seconde main.'), RANGER, vers('donner', 'Donner à', 'Berta'), POSER,
    ], [puce('fait/degats', 'Dégâts', '+BF+2'), puce('fait/allonge', 'Allonge', 'Très courte'), puce('fait/enc', 'Enc.', '0')]), 'secondaire'),
    ilyanwe('fiche-possessions-composant', 'composant', ouverte('composant-2', 'objet/consommable', 'Composant d\'incantation', 'À lier', [
      { ...geste('lier', 'Lier à Carreau'), focus: true }, RANGER, vers('donner', 'Donner à', 'Berta'), POSER,
    ], [choix('lier', 'Lier à un sort', [
      { ...geste('lier/carreau', 'Carreau', null, true), detail: 'NI 4' }, { ...geste('lier/cauteriser', 'Cautériser'), detail: 'NI 4' },
      { ...geste('lier/dome', 'Dôme'), detail: 'NI 7' }, { ...geste('lier/mur-de-feu', 'Mur de feu'), detail: 'NI 6' },
    ])])),
    berta('fiche-possessions-prothese', 'prothese', ouverte('jambe', 'medical/jambe', 'Fausse jambe', 'Prothèse · portée', [
      geste('porter', 'Porter'), vers('donner', 'Donner à', 'Ilyanwe'), POSER,
    ], [entite('entrainement', 'S’entraîner', [
      puce('reste', '240 PX à dépenser', null),
      { ...geste('palier/1', 'récupérer le dernier Point de Mouvement perdu', null, true), detail: '100 PX' },
      { ...geste('palier/2', 'réapprendre à utiliser Esquive'), detail: '200 PX' },
    ])]), 'oter'),
    berta('fiche-possessions-faveur', 'faveur', ouverte('faveur/blucher', 'fichier/document', 'Faveur Majeure', 'Due au capitaine Blucher', [geste('rompre', 'Rompre la Faveur')], [
      ligne('nature', 'Escorter son chariot de solde jusqu’à Weissbruck.'), jauge('solde', 'Activités consécutives à l’interlude', 1, 2),
      puce('rompre', 'Rompre : Niveau de carrière réduit de 1', null),
    ])),
    {
      nom: 'fiche-attaques', gabarit: 'fiche', pressee: 'section/attaques', groupe: groupe('berta'),
      zones: zones(porteur('berta', 'Berta', 'Humains (Reiklander)', 'Soldate', [9, 12], [2, 2, 2, 2], SUITE_DE_BERTA), PROFIL_DE_BERTA, sections(SECTIONS_DE_BERTA, possessionsDeBerta(), { attaques: ARMES_DE_BERTA }), null),
    },
    {
      nom: 'fiche-competences', gabarit: 'fiche', pressee: 'section/competences', groupe: groupe('ilyanwe'),
      zones: zones(porteur('ilyanwe', 'Ilyanwe la Voilée', 'Hauts elfes', 'Sorcière', [17, 17], [4, 4, 3, 3], [puce('bourse', 'Bourse', '12 CO 4/-')]), PROFIL_D_ILYANWE, sections(SECTIONS_D_ILYANWE, possessionsDIlyanwe(), CONTENUS_D_ILYANWE), null),
    },
    {
      nom: 'fiche-sept-onglets', gabarit: 'fiche', pressee: 'section/talents', groupe: groupe('ilyanwe'),
      zones: zones(porteur('ilyanwe', 'Ilyanwe la Voilée', 'Hauts elfes', 'Sorcière', [17, 17], [4, 4], [puce('bourse', 'Bourse', '12 CO 4/-')]), PROFIL_D_ILYANWE,
        sections([...SECTIONS_D_ILYANWE, 'destinee', 'progression'], possessionsDIlyanwe(), {
          ...CONTENUS_D_ILYANWE, destinee: [puce('destinee/statut', 'Prédiction convenue', null)], progression: [puce('experience', 'PX', '240')],
        }), null),
    },
    {
      nom: 'fiche-longue-liste', gabarit: 'fiche', pressee: 'section/possessions', groupe: groupe('berta'),
      zones: zones(porteur('berta', 'Berta', 'Humains (Reiklander)', 'Soldate', [12, 12], [2, 2, 2, 2], [puce('bourse', 'Bourse', '3 CO 12/4')]), PROFIL_DE_BERTA, sections(SECTIONS_DE_BERTA, possessionsDeBerta(undefined, LONG_VRAC)), null),
    },
    {
      nom: 'fiche-armure', gabarit: 'fiche', pressee: 'section/possessions', groupe: groupe('berta'),
      zones: zones(porteur('berta', 'Berta', 'Humains (Reiklander)', 'Soldate', [12, 12], [2, 2], [puce('bourse', 'Bourse', '3 CO 12/4')]), PROFIL_DE_BERTA,
        sections(SECTIONS_DE_BERTA, possessionsDeBerta(undefined, VRAC_DE_BERTA, ARMURE_DE_GUERRE, ['cape', 'Cape'])), null),
    },
    {
      nom: 'fiche-armure-piece', gabarit: 'fiche', pressee: 'section/possessions', groupe: groupe('berta'),
      zones: zones(porteur('berta', 'Berta', 'Humains (Reiklander)', 'Soldate', [12, 12], [2, 2], [puce('bourse', 'Bourse', '3 CO 12/4')]), PROFIL_DE_BERTA,
        sections(SECTIONS_DE_BERTA, possessionsDeBerta('cotte', VRAC_DE_BERTA, ARMURE_DE_GUERRE, ['cape', 'Cape'])),
        ouverte('cotte', 'objet/armure', 'Cotte de mailles', 'Armure · Mailles · portée', [geste('oter', 'Ôter'), RANGER, vers('donner', 'Donner à', 'Ilyanwe'), POSER],
          [puce('fait/pa', 'PA', '2'), puce('fait/localisations', 'Localisations', 'Bras, Corps'), puce('fait/enc', 'Enc.', '3')])),
    },
  ],
} satisfies Ecran;
