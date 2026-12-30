/**
 * La fiche du héros (#4411), ouverte sur ses possessions (`../../heros.md`, section `fiche-possessions`), au gabarit de
 * la fiche jugée (`../../../maquettes/fiche-du-heros.jpg`), en zones de la fiche que le kit monte (`GABARITS.fiche`,
 * `hotes/kit/fiche.ts`) : les panoplies et la ligne pressée, dont les gestes sont ceux de
 * `src/noyau/gestesDeLObjet.ts` ; panoplies `creerLaPanoplie`, `supprimerLaPanoplie`, `garnirLaPanoplie`
 * (`src/noyau/progressionDuHeros.ts`, LDB 14 l.136), composant `acheterLaComposante` (LDB 46 l.110-116), prothèse
 * `entrainerLaProthese` (LDB 73 l.19, l.23), Faveur `src/noyau/favorFlow.ts` (LDB 23 l.139-149).
 */
import type { Bouton, Element, Entite, Icone, Puce } from '../../../../../../src/hote/elements.ts';
import { bouton, choix, entite, herosDuBandeau, jauge, ligne, puce, type ZonesDuKit } from './elements.ts';
import type { Carac, Ecran, EtatDuKit } from './maquette.ts';

const CARACS: Carac[] = ['M', 'CC', 'CT', 'F', 'E', 'I', 'Ag', 'Dex', 'Int', 'FM', 'Soc', 'B'];
const profil = (valeurs: number[]) => valeurs.map((valeur, k) => ({ carac: CARACS[k], valeur }));
/** Le profil d'Ilyanwe, que le tour de combat lit aussi (la portée de ses Sorts). */
export const PROFIL_D_ILYANWE = profil([5, 33, 30, 26, 45, 62, 58, 52, 80, 70, 29, 17]);

/** Un geste de la fiche, sans commande à jouer. */
const geste = (id: string, libelle: string, refus: string | null = null, presse = false): Bouton => bouton(id, libelle, { type: id, args: [] }, presse, refus);
/** Le dessin `id`. */
const icone = (id: string): Icone => ({ type: 'icone', id: 'icone', icone: id });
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

/** Une pièce d'armure portée : son id de possession, son nom, sa couche (LDB 63 l.58, l.72), les localisations
 *  qu'elle couvre et ses Points d'Armure. */
type Couche = 'souple' | 'flexible' | 'rigide';
type Localisation = 'tete' | 'brasG' | 'brasD' | 'corps' | 'jambeG' | 'jambeD';
type Piece = [id: string, nom: string, couche: Couche, localisations: Localisation[], pa: number];
const COUCHES: [Couche, string][] = [['souple', 'Souple'], ['flexible', 'Flexible'], ['rigide', 'Rigide']];
const LOCALISATIONS: [Localisation, string][] = [['tete', 'Tête'], ['brasG', 'Bras gauche'], ['brasD', 'Bras droit'], ['corps', 'Corps'], ['jambeG', 'Jambe gauche'], ['jambeD', 'Jambe droite']];
const BRAS: Localisation[] = ['brasG', 'brasD'];
const JAMBES: Localisation[] = ['jambeG', 'jambeD'];
/** L'armure portée : par localisation, la pièce de chaque couche, qui ouvre sa possession, la couche vide sa
 *  localisation (`pressee`, celle ouverte : l'id d'une pièce, ou `localisation/<l>/<couche>`), et la somme de leurs
 *  Points d'Armure ; la `cape`, à part. */
const armure = (pieces: Piece[] = [], cape: [id: string, nom: string] | null = null, pressee?: string): Entite => {
  const emplacement = (id: string, libelle: string, ou: string, piece?: [id: string, nom: string, ...unknown[]]): Puce => ({
    ...puce(id, libelle, piece?.[1] ?? null, null, (piece ? piece[0] : ou) === pressee ? 'reussite' : 'neutre'), jeu: { type: piece ? `possession/${piece[0]}` : ou, args: [] },
  });
  return entite('armure', 'Armure portée', [
    ...LOCALISATIONS.map(([l, nom]) => {
      const portees = pieces.filter((x) => x[3].includes(l));
      return entite(`localisation/${l}`, nom, [...COUCHES.map(([c, libelle]) => emplacement(`couche/${c}`, libelle, `localisation/${l}/${c}`, portees.find((x) => x[2] === c))), puce('pa', 'PA', String(portees.reduce((n, x) => n + x[4], 0)))]);
    }),
    entite('cape', 'Cape', [emplacement('piece', 'Cape', 'localisation/cape', cape ?? undefined)]),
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

/** Les deux héros du groupe, celui dont la fiche est lue pressé. */
const HEROS: [id: string, nom: string, carriere: string, blessures: number][] = [['ilyanwe', 'Ilyanwe la Voilée', 'Sorcière', 17], ['berta', 'Berta', 'Soldate', 12]];
const groupe = (lu: string): Entite[] => HEROS.map(([id, nom, carriere, blessures]) => herosDuBandeau(id, nom, carriere, [blessures, blessures], id === lu));
/** L'emplacement rapide de rang `k` : ce qu'il porte et son dessin, rien pour un libre, pressé quand il est ouvert. */
const rapide = (k: number, ouvert: string | undefined, [nom, dessin]: readonly [string, string] | readonly [] = []) =>
  ({ ...geste(`raccourci/${k}`, nom ?? String(k + 1), null, ouvert === `raccourci/${k}`), detail: nom ?? null, ...(dessin ? { icone: dessin } : {}) });
const SORT = 'action/incanter';
const RAPIDES: Record<string, (readonly [string, string])[]> = {
  ilyanwe: [['Carreau', SORT], ['Mur de feu', SORT], ['Dague', 'objet/dague'], ['Dôme', SORT]],
  berta: [['Charger', 'melee/au-contact'], ['Arbalète', 'objet/arbalete'], ['Bandage', 'objet/consommable']],
};
/** Les zones de la fiche : le porteur, son profil, ses sections, la possession ouverte, la croix, le groupe, ses emplacements rapides. */
const zones = (lu: Entite, valeurs: { carac: Carac; valeur: number }[] | Puce[], ouvertes: Entite[], objetOuvert: Entite | null): ZonesDuKit<'fiche'> => ({
  'fiche.porteur': [lu], 'fiche.profil': valeurs.map((c) => ('carac' in c ? puce(`carac/${c.carac}`, c.carac, String(c.valeur)) : c)),
  'fiche.sections': ouvertes, 'fiche.objet': objetOuvert ? [objetOuvert] : [], 'fiche.gestes': [geste('fermer', 'Fermer')], 'fiche.source': [], 'groupe.heros': groupe(lu.id), 'fiche.rapides': [0, 1, 2, 3, 4, 5].map((k) => rapide(k, objetOuvert?.id, RAPIDES[lu.id][k])),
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
const possessionsDeBerta = (pressee?: 'prothese' | 'faveur' | 'cotte' | `localisation/${Localisation}/${Couche}`, vrac: Bouton[] = VRAC_DE_BERTA, pieces = ARMURE_DE_BERTA, cape: [string, string] | null = null) => possessions(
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
const ilyanwe = (nom: string, pressee: 'dague' | 'composant', objetOuvert: Entite, survol?: string): EtatDuKit<'fiche'> => ({
  nom, gabarit: 'fiche', kit: 'fiche', tenue: { pressee: 'section/possessions' }, ...(survol ? { survol } : {}),
  zones: zones(porteur('ilyanwe', 'Ilyanwe la Voilée', 'Hauts elfes', 'Sorcière', [17, 17], [4, 4, 3, 3]), PROFIL_D_ILYANWE, sections(SECTIONS_D_ILYANWE, possessionsDIlyanwe(pressee)), objetOuvert),
});

/** La fiche de Berta, sa `pressee` ouverte. */
const berta = (nom: string, pressee: 'prothese' | 'faveur', objetOuvert: Entite, survol?: string): EtatDuKit<'fiche'> => ({
  nom, gabarit: 'fiche', kit: 'fiche', tenue: { pressee: 'section/possessions' }, ...(survol ? { survol } : {}),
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

/** Une chose de règle qui s'ouvre au volet : son geste, cernée quand elle est l'ouverte. */
const ouvrable = (p: Puce, ouverte?: string): Puce => ({ ...p, ton: p.id === ouverte ? 'reussite' : p.ton, jeu: { type: p.id, args: [] } });
/** Le geste qui achète sur la ligne : son libellé, son coût, son refus. */
const achat = (libelle: string, cout: number, refus: string | null = null): Bouton => ({ ...geste('acheter', libelle, refus), detail: `${cout} PX` });
/** Le geste qui ouvre le Compendium sur la chose ouverte. */
const AU_CODEX = geste('renvoi', 'Ouvrir au Codex');
/** La chose de règle ouverte : son dessin, son nom, ce qu'elle est, ses faits, le texte du livre et sa source, puis ses
 *  `parts` ; ses `gestes`, le renvoi au Codex le dernier. */
const chose = (id: string, dessin: string, nom: string, sous: string, faits: [string, string][], texte: string, source: string, gestes: Element[] = [], parts: Element[] = []): Entite =>
  ouverte(id, dessin, nom, sous, [...gestes, AU_CODEX], [...faits.map(([l, v], k) => puce(`fait/${k}`, l, v)), ligne('texte', texte), ligne('source', source), ...parts]);

/** Le profil composé : chaque Caractéristique, son initiale et ses Augmentations (`augmentations`, ce qu'elles
 *  ajoutent, écrit comme la feuille de l'édition l'écrit) en `page`, qui s'ouvre au volet (`ouverte`, cernée) ; le
 *  Mouvement et les Blessures, sans composition. */
const NOMS_DES_CARACS: Partial<Record<Carac, string>> = { CC: 'Capacité de Combat', CT: 'Capacité de Tir', F: 'Force', E: 'Endurance', I: 'Initiative', Ag: 'Agilité', Dex: 'Dextérité', Int: 'Intelligence', FM: 'Force Mentale', Soc: 'Sociabilité' };
const profilCompose = (valeurs: { carac: Carac; valeur: number }[], augmentations: Partial<Record<Carac, number>>, ouverte?: Carac): Puce[] => valeurs.map(({ carac, valeur }) => {
  const nom = NOMS_DES_CARACS[carac];
  const p = puce(`carac/${carac}`, carac, String(valeur), nom ?? null);
  const a = augmentations[carac] ?? 0;
  return nom ? { ...ouvrable(p, ouverte && `carac/${ouverte}`), page: entite(carac, nom, [puce('initiale', 'Initiale', String(valeur - a)), puce('augmentations', 'Augmentations', a ? `+${a}` : null)]) } : p;
});
const AUGMENTATIONS_D_ILYANWE: Partial<Record<Carac, number>> = { I: 5, Int: 15, FM: 10 };

/** Les Compétences composées d'un héros : chacune sa Caractéristique et la valeur de celle-ci, ses Augmentations
 *  (`ecrit` : comme la feuille de l'édition les écrit), son total, le geste qui en achète une quand sa carrière
 *  l'offre ; elle s'ouvre au volet (`ouverte`, son rang). */
type Competence = [nom: string, carac: Carac, augmentations: number, achat?: [cout: number, refus?: string]];
const competencesComposees = (profilDuHeros: { carac: Carac; valeur: number }[], liste: Competence[], ecrit: (a: number) => string, pas: string, ouverte?: number): Puce[] => liste.map(([nom, carac, a, offre], k) => {
  const base = profilDuHeros.find((c) => c.carac === carac)!.valeur;
  return {
    ...ouvrable(puce(`competence/${k}`, nom, String(base + a)), ouverte === undefined ? undefined : `competence/${ouverte}`),
    page: entite(`competence/${k}`, nom, [puce('caracteristique', carac, String(base)), puce('augmentations', 'Augmentations', a ? ecrit(a) : null), ...(offre ? [achat(pas, offre[0], offre[1] ?? null)] : [])]),
  };
});
const MANQUE = (px: number) => `Il manque ${px} PX.`;
const COMPETENCES_COMPOSEES_D_ILYANWE: Competence[] = [
  ['Art (Calligraphie)', 'Dex', 5], ['Athlétisme', 'Ag', 0], ['Calme', 'FM', 10, [20]], ['Charme', 'Soc', 0, [10]], ['Chevaucher (Cheval)', 'Ag', 0],
  ['Commandement', 'Soc', 5], ['Conduite d’attelage', 'Ag', 0], ['Corps à corps (Base)', 'CC', 5], ['Discrétion (Rurale)', 'Ag', 0], ['Divertissement (Chant)', 'Soc', 5],
  ['Escalade', 'F', 0], ['Esquive', 'Ag', 5, [15]], ['Évaluation', 'Int', 5], ['Focalisation (Aqshy)', 'FM', 15, [30, MANQUE(10)]], ['Intimidation', 'F', 0], ['Intuition', 'I', 5, [15]],
  ['Langue (Magick)', 'Int', 10, [20]], ['Langue (Reikspiel)', 'Int', 3], ['Marchandage', 'Soc', 0], ['Musicien (Harpe)', 'Dex', 5], ['Natation', 'F', 0], ['Orientation', 'I', 3],
  ['Pari', 'Int', 0], ['Perception', 'I', 10, [20]], ['Projectiles (Arc)', 'CT', 5], ['Ragot', 'Soc', 0], ['Résistance', 'E', 0], ['Résistance à l’alcool', 'E', 0],
  ['Savoir (Magie)', 'Int', 10, [20]], ['Savoir (Théologie)', 'Int', 3], ['Soin aux animaux', 'Int', 0], ['Subornation', 'Soc', 0], ['Survie en extérieur', 'Int', 0], ['Voile', 'Ag', 0],
];
/** Les Talents d'Ilyanwe qui s'ouvrent, puis ceux que sa carrière offre, à apprendre. */
const talentsOuvrables = (ouvert?: number): Element[] => [
  ...TALENTS_D_ILYANWE.map((t) => ouvrable(t, ouvert === undefined ? undefined : `talent/${ouvert}`)),
  ligne('groupe/offerts', 'À apprendre'),
  { ...ouvrable(puce('talent/offert/0', 'Détection de la magie', null)), page: entite('offert/0', 'Détection de la magie', [achat('Apprendre', 100)]) },
  { ...ouvrable(puce('talent/offert/1', 'Harmonisation aethyrique', null)), page: entite('offert/1', 'Harmonisation aethyrique', [achat('Apprendre', 300, MANQUE(60))]) },
];
/** Les Sorts d'Ilyanwe qui s'ouvrent, puis ceux qu'elle peut apprendre. */
const sortsOuvrables = (ouvert?: number): Element[] => [
  ...SORTS_D_ILYANWE.map((t) => ouvrable(t, ouvert === undefined ? undefined : `sort/${ouvert}`)),
  ligne('groupe/offerts', 'À apprendre'),
  { ...ouvrable(puce('sort/offert/0', 'Bouclier d’Aqshy', 'NI 5')), page: entite('offert/0', 'Bouclier d’Aqshy', [achat('Apprendre', 100)]) },
  { ...ouvrable(puce('sort/offert/1', 'Couronne de flammes', 'NI 8')), page: entite('offert/1', 'Couronne de flammes', [achat('Apprendre', 100)]) },
];
/** Les Compétences de Berta sous la 5e : une Augmentation y vaut +5 (CRB 015 l.7). */
const COMPETENCES_5E_DE_BERTA: Competence[] = [
  ['Athlétisme', 'Ag', 5, [25]], ['Calme', 'FM', 5, [25]], ['Charme', 'Soc', 0], ['Corps à corps (Base)', 'CC', 10, [50]], ['Escalade', 'F', 5, [25]], ['Esquive', 'Ag', 5, [25]],
  ['Intimidation', 'F', 0, [25]], ['Intuition', 'I', 0], ['Langue (Bataille)', 'Int', 5, [25]], ['Pari', 'Int', 5, [25]], ['Perception', 'I', 5, [25]], ['Projectiles (Arbalète)', 'CT', 5, [25]],
  ['Ragot', 'Soc', 0], ['Résistance', 'E', 5, [75, MANQUE(25)]], ['Résistance à l’alcool', 'E', 5, [25]],
];
const PX = (px: number) => puce('experience', 'PX', String(px));
/** La fiche d'Ilyanwe aux Augmentations : son profil composé, ses PX, la section `pressee` et ses `contenus`, la
 *  `chose` ouverte au volet. */
const augmentations = (nom: string, pressee: string, contenus: Record<string, Entite | Element[]>, objetOuvert: Entite | null = null, carac?: Carac): EtatDuKit<'fiche'> => ({
  nom, gabarit: 'fiche', kit: 'fiche', tenue: { pressee: `section/${pressee}` },
  zones: zones(porteur('ilyanwe', 'Ilyanwe la Voilée', 'Hauts elfes', 'Sorcière', [17, 17], [4, 4, 3, 3], [puce('bourse', 'Bourse', '12 CO 4/-'), PX(240)]), profilCompose(PROFIL_D_ILYANWE, AUGMENTATIONS_D_ILYANWE, carac),
    sections(SECTIONS_D_ILYANWE, possessionsDIlyanwe(), { ...CONTENUS_D_ILYANWE, ...contenus }), objetOuvert),
});
const competencesDIlyanwe = (ouverte?: number) => ({ competences: competencesComposees(PROFIL_D_ILYANWE, COMPETENCES_COMPOSEES_D_ILYANWE, String, '+1', ouverte) });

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

/** La fiche de Berta ouverte sur ses attaques au clic de son rang dans l'ordre du tour de combat (`tour-de-combat`,
 *  `fiche-au-clic`), aux valeurs de cet état : indemne, sans État, l'épée et le bouclier en main. */
export const BERTA_AU_TOUR: ZonesDuKit<'fiche'> = { ...zones(porteur('berta', 'Berta', 'Humains (Reiklander)', 'Soldate', [12, 12], [2, 2, 1, 1]), profil([4, 41, 33, 38, 35, 31, 34, 28, 27, 35, 30, 12]), sections(SECTIONS_DE_BERTA, possessionsDeBerta(), {
  attaques: attaques([
    arme(0, 'objet/arme', 'Épée', 41, ['+BF+4', 7], ['allonge', 'Moyenne']),
    arme(1, 'objet/bouclier', 'Bouclier', 41, ['+BF+2', 5], ['allonge', 'Très courte'], ['Bouclier 2', 'Défensive', 'Assommante']),
  ]),
}), null), 'groupe.heros': [], 'fiche.rapides': [] };

/** Les niveaux du Soldat, chacun à son Statut ; celui de Berta, pressé. */
const PARCOURS_DU_SOLDAT = choix('parcours', 'Les niveaux de la carrière', [['Recrue', 'Argent 1'], ['Soldate', 'Argent 3'], ['Sergente', 'Argent 5'], ['Officière', 'Or 1']]
  .map(([nom, statut], k) => ({ ...geste(`niveau/soldat/${k + 1}`, nom, null, k === 0), detail: statut })), 'liste');
/** La fiche de Berta, `volet` ouvert à droite de ses Attaques. */
const carriereDeBerta = (nom: string, volet: Entite) => ({
  nom, gabarit: 'fiche' as const, kit: 'fiche' as const, tenue: { pressee: 'section/attaques' },
  zones: zones(porteur('berta', 'Berta', 'Humains (Reiklander)', 'Soldate', [9, 12], [2, 2, 2, 2], [...SUITE_DE_BERTA, PX(140)]), PROFIL_DE_BERTA, sections(SECTIONS_DE_BERTA, possessionsDeBerta(), { attaques: ARMES_DE_BERTA }), volet),
});

export default {
  etats: [
    augmentations('fiche-raccourci-ouvert', 'sorts', { sorts: sortsOuvrables() }, ouverte('raccourci/4', SORT, 'Raccourci 5', 'Emplacement libre', [], [
      choix('sorts', 'Lancer un sort', [{ ...geste('g/1', 'Carreau'), detail: 'déjà en 1' }, geste('g/2', 'Cautériser'), { ...geste('g/3', 'Dôme'), detail: 'déjà en 4' }, { ...geste('g/4', 'Mur de feu'), detail: 'déjà en 2' }]),
      choix('actions', 'Actions', [geste('g/5', 'Attaque'), geste('g/6', 'Défensive'), geste('g/7', 'Focaliser')]),
    ])),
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
      nom: 'fiche-attaques', gabarit: 'fiche', kit: 'fiche', tenue: { pressee: 'section/attaques' },
      zones: zones(porteur('berta', 'Berta', 'Humains (Reiklander)', 'Soldate', [9, 12], [2, 2, 2, 2], SUITE_DE_BERTA), PROFIL_DE_BERTA, sections(SECTIONS_DE_BERTA, possessionsDeBerta(), { attaques: ARMES_DE_BERTA }), null),
    },
    {
      nom: 'fiche-competences', gabarit: 'fiche', kit: 'fiche', tenue: { pressee: 'section/competences' },
      zones: zones(porteur('ilyanwe', 'Ilyanwe la Voilée', 'Hauts elfes', 'Sorcière', [17, 17], [4, 4, 3, 3], [puce('bourse', 'Bourse', '12 CO 4/-')]), PROFIL_D_ILYANWE, sections(SECTIONS_D_ILYANWE, possessionsDIlyanwe(), CONTENUS_D_ILYANWE), null),
    },
    {
      nom: 'fiche-sept-onglets', gabarit: 'fiche', kit: 'fiche', tenue: { pressee: 'section/talents' },
      zones: zones(porteur('ilyanwe', 'Ilyanwe la Voilée', 'Hauts elfes', 'Sorcière', [17, 17], [4, 4], [puce('bourse', 'Bourse', '12 CO 4/-')]), PROFIL_D_ILYANWE,
        sections([...SECTIONS_D_ILYANWE, 'destinee', 'progression'], possessionsDIlyanwe(), {
          ...CONTENUS_D_ILYANWE, destinee: [puce('destinee/statut', 'Prédiction convenue', null)], progression: [puce('experience', 'PX', '240')],
        }), null),
    },
    {
      nom: 'fiche-longue-liste', gabarit: 'fiche', kit: 'fiche', tenue: { pressee: 'section/possessions' },
      zones: zones(porteur('berta', 'Berta', 'Humains (Reiklander)', 'Soldate', [12, 12], [2, 2, 2, 2], [puce('bourse', 'Bourse', '3 CO 12/4')]), PROFIL_DE_BERTA, sections(SECTIONS_DE_BERTA, possessionsDeBerta(undefined, LONG_VRAC)), null),
    },
    {
      nom: 'fiche-armure', gabarit: 'fiche', kit: 'fiche', tenue: { pressee: 'section/possessions' },
      zones: zones(porteur('berta', 'Berta', 'Humains (Reiklander)', 'Soldate', [12, 12], [2, 2], [puce('bourse', 'Bourse', '3 CO 12/4')]), PROFIL_DE_BERTA,
        sections(SECTIONS_DE_BERTA, possessionsDeBerta(undefined, VRAC_DE_BERTA, ARMURE_DE_GUERRE, ['cape', 'Cape'])), null),
    },
    {
      nom: 'fiche-armure-piece', gabarit: 'fiche', kit: 'fiche', tenue: { pressee: 'section/possessions' },
      zones: zones(porteur('berta', 'Berta', 'Humains (Reiklander)', 'Soldate', [12, 12], [2, 2], [puce('bourse', 'Bourse', '3 CO 12/4')]), PROFIL_DE_BERTA,
        sections(SECTIONS_DE_BERTA, possessionsDeBerta('cotte', VRAC_DE_BERTA, ARMURE_DE_GUERRE, ['cape', 'Cape'])),
        ouverte('cotte', 'objet/armure', 'Cotte de mailles', 'Armure · Mailles · portée', [geste('oter', 'Ôter'), RANGER, vers('donner', 'Donner à', 'Ilyanwe'), POSER],
          [puce('fait/pa', 'PA', '2'), puce('fait/localisations', 'Localisations', 'Bras, Corps'), puce('fait/enc', 'Enc.', '3')])),
    },
    augmentations('fiche-competences-augmentations', 'competences', competencesDIlyanwe()),
    augmentations('fiche-competence-ouverte', 'competences', competencesDIlyanwe(2), chose('competence/2', 'interface/etoile', 'Calme', 'Compétence de base · Force Mentale',
      [['FM', '70'], ['Augmentations', '10'], ['Test', '80']],
      'La Compétence Calme vous permet de rester serein sous la pression, de résister à la peur quand vous affrontez l\'horreur, et à vous en tenir à vos convictions.\n\nLe Calme est en général utilisé pour résister aux autres Compétences – Charme, Intimidation et autres Compétences similaires –, mais vous devrez peut-être aussi faire un Test de Calme face à quelque chose qui vous oblige à agir contre votre volonté. Le Calme est aussi la principale Compétence utilisée pour résister aux effets de la Psychologie (voir page 190).',
      'Livre de base, p. 119', [{ ...achat('Augmenter · 20 PX', 20), id: 'augmenter', detail: null, focus: true }])),
    augmentations('fiche-caracteristique-ouverte', 'competences', competencesDIlyanwe(), chose('carac/Int', 'interface/etoile', 'Intelligence', 'Caractéristique',
      [['Initiale', '65'], ['Augmentations', '15'], ['Actuelle', '80']],
      'L\'Intelligence symbolise le potentiel de pensée, d\'analyse et de compréhension. Utile pour soigner, évaluer et pour les connaissances en général, elle est indispensable pour comprendre et lancer des Sorts.',
      'Livre de base, p. 34', [geste('augmenter', 'Augmenter · 250 PX', MANQUE(10))]), 'Int'),
    augmentations('fiche-talent-ouvert', 'talents', { talents: talentsOuvrables(8) }, chose('talent/8', 'interface/etoile', 'Seconde vue', 'Talent · Maximum : Bonus d’Initiative',
      [['Tests', 'N\'importe quel Test pour détecter les Vents de Magie']],
      'Vous pouvez percevoir les Vents changeants de la Magie, qui soufflent depuis les Portes du Chaos jusqu\'aux pôles du monde. Vous possédez à présent Seconde vue (voir page 233).',
      'Livre de base, p. 145')),
    augmentations('fiche-sort-ouvert', 'sorts', { sorts: sortsOuvrables(0) }, chose('sort/0', 'navigation/compendium', 'Carreau', 'Sort · Magie des Arcanes',
      [['NI', '4'], ['Portée', 'Force Mentale mètres'], ['Cible', '1']],
      'Vous concentrez la magie en un carreau destructeur. Carreau est un Projectile magique avec Dégât +4.',
      'Livre de base, p. 243')),
    {
      nom: 'fiche-armure-vide-ouverte', gabarit: 'fiche', kit: 'fiche', tenue: { pressee: 'section/possessions' },
      zones: zones(porteur('berta', 'Berta', 'Humains (Reiklander)', 'Soldate', [12, 12], [2, 2], [puce('bourse', 'Bourse', '3 CO 12/4')]), PROFIL_DE_BERTA,
        sections(SECTIONS_DE_BERTA, possessionsDeBerta('localisation/tete/rigide')),
        ouverte('localisation/tete/rigide', 'objet/armure', 'Tête', 'Localisation · couche rigide vide', [AU_CODEX],
          [puce('fait/pa', 'PA', '0'), puce('fait/couches', 'Couches portées', 'Aucune'), choix('porter', 'Ce qu’elle peut porter', [
            { ...geste('porter/heaume', 'Heaume ouvert'), detail: 'Rigide · PA 2' }, { ...geste('porter/calotte', 'Calotte de cuir'), detail: 'Souple · PA 1' },
            { ...geste('porter/camail', 'Camail de mailles', 'Rangé dans le Sac à dos d’Ilyanwe.'), detail: 'Flexible · PA 2' },
          ])])),
    },
    carriereDeBerta('fiche-carriere-ouverte', chose('carriere', 'melee/poing', 'Soldate', 'Guerriers', [['Niveau', 'Recrue'], ['Statut', 'Argent 1']],
      'Vous êtes payé pour vous entraîner, être discipliné et, quand c\'est nécessaire, partir en guerre.',
      'Livre de base, p. 110', [geste('niveau', 'Passer Soldate · 100 PX', 'Niveau actuel non complété.')], [
        entite('passage', 'Pour achever Recrue', [
          puce('condition/caracteristiques', 'CC, E, FM : +5 chacune', '2 / 3'), puce('condition/competences', '8 Compétences à +5', '6 / 8'), { ...puce('condition/talent', 'Un Talent de ce niveau', '1 / 1'), ton: 'reussite' },
        ]),
        PARCOURS_DU_SOLDAT,
        choix('classe/guerriers', 'Changer de carrière : Guerriers', [['Cavalier', 100], ['Garde', 100], ['Prêtre guerrier', 100], ['Spadassin', 100]].map(([nom, px]) => ({ ...geste(`carriere/${nom}`, String(nom)), detail: `${px} PX` })), 'liste'),
      ])),
    carriereDeBerta('fiche-niveau-ouvert', chose('niveau/soldat/3', 'interface/etoile', 'Sergente', 'Soldat · niveau 3 · Argent 5', [], '', '', [
      geste('devenir', 'Devenir Sergente · 200 PX', 'Niveau actuel non complété.'), geste('carriere', 'Sa carrière'),
    ], [
      entite('apport/0', 'Caractéristiques avancées', [puce('attribut/0/0', 'Initiative', null)]),
      entite('apport/1', 'Compétences', ['Commandement', 'Guérison', 'Intuition', 'Perception'].map((n, k) => puce(`competence/1/${k}`, n, null))),
      entite('apport/2', 'Talents', ['Combattant en espace clos', 'Inébranlable', 'Seigneur de guerre', 'Vigilance'].map((n, k) => puce(`talent/2/${k}`, n, null))),
      entite('apport/3', 'Possessions', ['Unité de recrues (Compagnie)', 'Symbole de grade'].map((n, k) => puce(`objet/3/${k}`, n, null))),
      PARCOURS_DU_SOLDAT,
    ])),
    {
      nom: 'fiche-etat-ouvert', gabarit: 'fiche', kit: 'fiche', tenue: { pressee: 'section/attaques' },
      zones: zones(porteur('berta', 'Berta', 'Humains (Reiklander)', 'Soldate', [9, 12], [2, 2, 2, 2], SUITE_DE_BERTA.map((p) => (p.id === 'etat/hemorragique' ? ouvrable(p, p.id) : p))), PROFIL_DE_BERTA, sections(SECTIONS_DE_BERTA, possessionsDeBerta(), { attaques: ARMES_DE_BERTA }),
        chose('etat/hemorragique', 'medical/dechirure', 'Hémorragique', 'État · 2', [],
          'Vous saignez abondamment. Perdez 1 Blessure à la fin de chaque Round, en ignorant tous les modificateurs. De plus, vous subissez une pénalité de -10 lorsqu\'il s\'agit de faire un Test pour résister à une Blessure Purulente, Infection Mineure ou Infection du Sang (voir page 187). Si vous atteignez 0 Blessure, vous ne perdez plus de Points de Blessure supplémentaires et tombez immédiatement inconscient (et vous gagnez l\'État Inconscient) à cause de la perte de sang.',
          'Livre de base, p. 169')),
    },
    {
      nom: 'fiche-competences-augmentations-5e', gabarit: 'fiche', kit: 'fiche', tenue: { pressee: 'section/competences' },
      zones: zones(porteur('berta', 'Berta', 'Humains (Reiklander)', 'Soldate', [12, 12], [2, 2], [puce('bourse', 'Bourse', '3 CO 12/4'), PX(50)]), profilCompose(PROFIL_DE_BERTA, { CC: 5, E: 5 }),
        sections(SECTIONS_DE_BERTA, possessionsDeBerta(), { competences: competencesComposees(PROFIL_DE_BERTA, COMPETENCES_5E_DE_BERTA, (a) => `+${a}`, '+5') }), null),
    },
  ],
} satisfies Ecran;
