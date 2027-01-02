/**
 * Le catalogue du roguelite (vue lisible : `CATALOGUE.md`, `catalogue.ts`) : établissements du hameau et ce qu'apportent
 * leurs paliers, carrières du roster et
 * leurs désignations, voies et sorts, Compétences utiles, forge, hospice, destinations et adversaires, prix, gains.
 */
import {
  entreeDe,
  nomDeTalent,
  COMPETENCES_DU_COMBAT,
  type Catalogue,
  type ChoixDeLaRecrue,
  type Coeur,
  coeurDeLaPartie,
  type Combatant,
  type Epreuve,
  munitionsDesArmes,
  DISPONIBILITES,
  type Disponibilite,
  type FluxDEpreuve,
  type HealMode,
  type IconId,
  type Id,
  TAILLE_DU_GROUPE,
  priestCult,
  sortsDuPlan,
  SORTES_DU_HAMEAU,
  type IdEtablissement,
  type Lisiere,
} from '../noyau';

import { profil } from './outils';

/** Un apport d'un palier : son icône (`src/data/schemas/icons`), sa phrase, et le chiffre de la phrase à marquer. */
export interface Apport { icone: IconId; chiffre?: string; texte: string }
/** Un établissement du hameau tel que le hameau le présente : son nom et son pictogramme, ceux de sa sorte au livre du
 *  roguelite (`SORTES_DU_HAMEAU`), son rôle, et ce qu'apporte chacun de ses paliers, du niveau 0 au dernier niveau de sa
 *  sorte ; coût et trophées de chaque palier se lisent au catalogue (`paliersDe`). `sert` : il sert dès le premier jour,
 *  un autre est en ruine tant qu'on ne l'a pas relevé ; `recrute`, `soigne` : son affaire. */
export interface Etablissement extends Affaire { id: IdEtablissement; nom: string; icone: IconId; role: string; apports: readonly (readonly Apport[])[] }
type Affaire = Partial<Record<'sert' | 'recrute' | 'soigne', true>>;
/** Ce qu'apporte un palier, en une phrase : ses apports joints. */
export const phraseDuPalier = (apports: readonly Apport[]): string => apports.map((a) => a.texte).join(' ; ');
const apport = (icone: IconId, texte: string, chiffre?: string): Apport => (chiffre ? { icone, chiffre, texte } : { icone, texte });

/** Les voyageurs que le relais propose à son palier, tous engagés sans frais : de quoi monter un groupe entier, et un
 *  de plus par palier. */
export const candidatsAuPalier = (palier: number): number => TAILLE_DU_GROUPE + palier;
const candidatsDuPalier = (palier: number, carrieres?: string): Apport =>
  apport('repos/chope', `${candidatsAuPalier(palier)} candidats engagés sans frais${carrieres ? `, ${carrieres}` : ''}`, String(candidatsAuPalier(palier)));

/** Les actes que l'hospice vend, et leur tarif en CO à chaque palier : `null`, l'hospice ne le
 *  pratique pas à ce palier ; 0, il est gratuit. Valeurs d'adaptation, MyEdO/game#4963, MyEdO/game#5122. */
export const TARIFS_DE_L_HOSPICE = {
  blessures: [null, 6, 3, 0], hemorragique: [null, 6, 3, 0], 'munition-logee': [null, 6, 3, 0], aideMedicale: [null, 6, 3, 0], traumatisme: [null, 20, 20, 10], chirurgie: [null, null, 60, 30],
} as const satisfies Partial<Record<HealMode, readonly (number | null)[]>>;
export type ActeDeLHospice = keyof typeof TARIFS_DE_L_HOSPICE;
/** Les actes que le chirurgien pratique : l'opération, et entre deux passes l'arrêt de l'Hémorragie et le soin des
 *  Blessures ; la sœur pratique les autres. MyEdO/game#5485 */
export const ACTES_DU_CHIRURGIEN: readonly ActeDeLHospice[] = ['chirurgie', 'hemorragique', 'blessures'];
/** Le prix des Larmes de Shallya de l'hospice à chaque palier ; `null` : l'hospice ne les vend pas à ce palier. */
export const PRIX_DES_LARMES: readonly (number | null)[] = [null, null, 40, 20];
/** Le miracle que les sœurs prient sur un héros marqué d'une séquelle. LDB 43 l.93-97 */
export const MIRACLE_DE_L_HOSPICE = 'larmes-de-shallya';
const soinsDuPalier = (palier: number): string => `Soins à ${TARIFS_DE_L_HOSPICE.blessures[palier]} CO l’acte`;

/** L'établissement `id` du hameau, son nom et son pictogramme ceux de sa sorte. */
const etablissement = (id: IdEtablissement, role: string, apports: Etablissement['apports'], affaire: Affaire = {}): Etablissement =>
  ({ ...affaire, id, nom: SORTES_DU_HAMEAU[id].label, icone: SORTES_DU_HAMEAU[id].icon, role, apports });

export const ETABLISSEMENTS: readonly Etablissement[] = [
  etablissement('relais', 'Recrues', [
    [candidatsDuPalier(0), apport('repos/lit', 'repos en chambre piètre')],
    [candidatsDuPalier(1, 'carrières d’aventure'), apport('repos/lit', 'repos en chambre normale')],
    [candidatsDuPalier(2, 'carrières d’élite'), apport('repos/lit', 'repos en chambre de grande qualité')],
  ], { sert: true, recrute: true }),
  etablissement('hospice', 'Soins, chirurgie et remèdes', [
    [apport('repos/lit', 'Fermée : on ne se repose qu’en chambre à l’auberge')],
    [apport('journal/soin', soinsDuPalier(1), `${TARIFS_DE_L_HOSPICE.blessures[1]} CO`), apport('medical/dechirure', 'les sœurs soignent les déchirures à l’hospice'), apport('objet/consommable', 'potions et remèdes communs et limités')],
    [apport('journal/soin', soinsDuPalier(2), `${TARIFS_DE_L_HOSPICE.blessures[2]} CO`), apport('journal/soin', 'un chirurgien opère, les sœurs prient les Larmes de Shallya'), apport('objet/consommable', 'remèdes rares')],
    [apport('journal/soin', 'Soins gratuits ; déchirures, opérations et Larmes à moitié prix', 'gratuits'), apport('objet/consommable', 'remèdes exotiques')],
  ], { soigne: true }),
  etablissement('salle', 'Carrières', [
    [apport('objet/arme', 'Fermée : les PX attendent')],
    [apport('objet/arme', 'Avancements, jusqu’au niveau 2 de carrière', 'niveau 2')],
    [apport('objet/arme', 'Jusqu’au niveau 3 de carrière', 'niveau 3')],
    [apport('objet/arme', 'Jusqu’au niveau 4 de carrière', 'niveau 4')],
  ]),
  etablissement('forge', 'Armes et armures', [
    [apport('objet/hache', 'Armes communes, armure de cuir')],
    [apport('objet/hache', 'Armes limitées : épée bâtarde, arc long ; armure de mailles')],
    [apport('objet/hache', 'Armes rares : pistolet, armes d’ingénierie ; harnois de plates')],
    [apport('objet/hache', 'Armes exotiques : arc elfique, long fusil d’Hochland')],
  ], { sert: true }),
  etablissement('cartographe', 'Destinations', [
    [apport('expedition/cartographie', 'La lisière du Reikwald')],
    [apport('expedition/cartographie', 'Ouvre les Tertres de Grisefosse')],
    [apport('expedition/cartographie', 'Ouvre la Clairière des hardes')],
    [apport('expedition/cartographie', 'Ouvre l’Autel du Chaos')],
  ], { sert: true }),
];

/** Les Sorts mineurs qu'un lanceur de Collège connaît à la recrue. */
export const SORTS_MINEURS: readonly string[] = ['flechette', 'choc', 'eblouissant'];

/** Les Compétences que le roguelite fait jouer, en combat et dans les salles : un id (`skills.json`), ou `id:spec`
 *  pour la seule spécialisation qui joue. */
export const COMPETENCES_UTILES: ReadonlySet<string> = new Set([
  ...COMPETENCES_DU_COMBAT, 'langue:magick',
  'perception', 'piegeage', 'crochetage', 'guerison', 'charme', 'escalade', 'discretion', 'pistage', 'survie-en-exterieur',
]);
/** La Compétence `ref` est-elle dans `COMPETENCES_UTILES`, par son id ou par sa spécialisation ? */
export const estUtile = (ref: { id: string; spec?: string }): boolean => COMPETENCES_UTILES.has(ref.id) || COMPETENCES_UTILES.has(`${ref.id}:${ref.spec}`);
/** Les Talents de carrière qui agissent par la donnée mais hors d'un combat automatique, que la salle d'armes ne met
 *  pas en avant : vie sociale, voyage, fuite, soins. */
export const TALENTS_HORS_DU_COMBAT: ReadonlySet<string> = new Set(['affable', 'studieux', 'voyageur-aguerri', 'fuite', 'sprinter', 'pansement-de-fortune']);

/** La voie d'un lanceur : le Talent de niveau 2 qui ouvre les sorts ou les miracles, sa spécialisation, et ce qui
 *  s'achète ensuite. */
export interface Voie { talent: 'magie-des-arcanes' | 'invocation'; spec: string; nom: string; sorts: readonly SortDeVoie[] }
/** Un sort d'une voie et le plus bas niveau de carrière où la Salle d'armes le propose. */
export interface SortDeVoie { id: string; niveau: number }
/** Le rôle d'une carrière dans la compagnie, que le joueur lit d'un pictogramme : il choisit un groupe par rôles. */
export type Role = 'front' | 'tireur' | 'eclaireur' | 'soigneur' | 'lanceur';
export const ROLES: Record<Role, { nom: string; icone: IconId }> = {
  front: { nom: 'Ligne de front', icone: 'action/se-defendre' }, tireur: { nom: 'Tireur', icone: 'action/tirer' }, eclaireur: { nom: 'Éclaireur', icone: 'interface/oeil' },
  soigneur: { nom: 'Soigneur', icone: 'journal/soin' }, lanceur: { nom: 'Lanceur de sorts', icone: 'action/incanter' },
};
/** Le rang d'un héros à l'entrée d'une rencontre : la tête du groupe, face à l'ennemi, ou derrière elle. */
export type Rang = 'devant' | 'derriere';
export const RANGS: Record<Rang, { nom: string; bulle: string }> = {
  devant: { nom: 'Devant', bulle: 'Entre en tête du groupe, face à l’ennemi.' },
  derriere: { nom: 'Derrière', bulle: 'Entre derrière ceux qui vont devant.' },
};
/** Le rang d'un héros que le joueur n'a pas placé, selon le rôle de sa carrière. */
export const RANG_DU_ROLE: Record<Role, Rang> = { front: 'devant', eclaireur: 'devant', tireur: 'derriere', soigneur: 'derriere', lanceur: 'derriere' };
/** Les consignes de combat offertes au joueur : une doctrine de l'IA du noyau (`Combatant.aiDoctrine`), ou `null`, que
 *  le noyau déduit du héros. `meute` (une bête), `horde` (un esprit absent), `embuscade` (la charge d'un embusqué) et
 *  `standard` (le défaut neutre) ne décrivent pas un aventurier ; `artillerie`, que le noyau déduit d'un lanceur, double
 *  `tirailleurs` pour un héros. */
export const CONSIGNES: readonly { doctrine: Id<'doctrine'> | null; nom: string; bulle: string }[] = [
  { doctrine: null, nom: 'À son idée', bulle: 'Combat selon ce qu’il porte et ce qu’il sait faire.' },
  { doctrine: 'soldats', nom: 'Tenir la ligne', bulle: 'Cherche le contact et reste au coude à coude avec les siens.' },
  { doctrine: 'tirailleurs', nom: 'Harceler', bulle: 'Garde ses distances, recule devant l’ennemi et vise les plus dangereux.' },
  { doctrine: 'racaille', nom: 'Se ménager', bulle: 'Achève les blessés et se replie quand il est très entamé.' },
];
/** Une carrière du roster et les choix de scénario qui définissent sa recrue. */
export interface Profil {
  id: string;
  relais: number;
  niveau: number;
  role: Role;
  identite: ChoixDeLaRecrue;
  devise: string;
  /** Niveaux dont le profil reprend les objets de carrière à l'engagement. */
  possessionsDeCarriere?: readonly number[];
  voie?: Pick<Voie, 'talent' | 'spec'>;
  dieux?: readonly string[];
  /** MyEdO/game#4947 */
  parCoeur?: Partial<Record<Coeur, { identite: ChoixDeLaRecrue; devise?: string }>>;
}

/** Les emplacements « (Au choix) » de Corps à corps et de Projectiles désignés à la recrue, valeur d'adaptation par
 *  profil : la spécialisation qui sert son identité. */
const cac = (niveau: number, spec: string) => ({ niveau, ref: { id: 'corps-a-corps', spec } });
const tir = (niveau: number, spec: string) => ({ niveau, ref: { id: 'projectiles', spec } });
/** Une carrière de Collège (VDM ch. 22-70) : lanceur, recrutée au niveau 1, sa voie la Magie des Arcanes de son domaine. */
const college = (id: string, relais: number, domaine: string, devise: string): Profil =>
  ({ id, relais, niveau: 1, role: 'lanceur', identite: MAGIE_MINEURE, devise, voie: { talent: 'magie-des-arcanes', spec: domaine } });
const MAGIE_MINEURE: ChoixDeLaRecrue = { careerTalent: { id: 'magie-mineure' }, sortsChoisis: [...SORTS_MINEURS] };

export const PROFILS: readonly Profil[] = [
  { id: 'soldat', relais: 0, niveau: 1, role: 'front', identite: { careerTalent: { id: 'guerrier-ne' }, designations: [cac(2, 'armes-d-hast'), tir(2, 'arc')] }, devise: 'Tient la ligne. Guerrier né.',
    parCoeur: { '5e': { identite: { careerTalent: { id: 'guerrier-ne' }, designations: [cac(1, 'armes-d-hast'), tir(1, 'arc')] } } } },
  { id: 'chasseur', relais: 0, niveau: 1, role: 'tireur', identite: { careerTalent: { id: 'dur-a-cuire' } }, devise: 'Tire de loin, encaisse de près. Dur à cuire.' },
  { id: 'ratier', relais: 0, niveau: 1, role: 'eclaireur', identite: { careerTalent: { id: 'coup-puissant' }, designations: [{ niveau: 1, ref: { id: 'discretion', spec: 'souterrains' } }] }, devise: 'Fouille les caves, frappe fort. Coup puissant.',
    parCoeur: { '5e': { identite: { careerTalent: { id: 'combattant-en-espace-clos' } }, devise: 'Fouille les caves, frappe fort. Combattant en espace clos.' } } },
  { id: 'nonne', relais: 0, niveau: 1, role: 'soigneur', identite: { careerTalent: { id: 'beni', spec: 'shallya' }, designations: [cac(2, 'base')] }, devise: 'Soigne et protège. Bénie de Shallya.',
    voie: { talent: 'invocation', spec: 'shallya' } },
  college('pyromancien', 0, 'feu', 'Le Collège Flamboyant. Magie mineure.'),
  college('hierophante', 0, 'lumiere', 'Le Collège Lumineux. Magie mineure.'),
  { id: 'tueur', relais: 1, niveau: 1, role: 'front', identite: { careerTalent: { id: 'tueur' } }, devise: 'Cherche une mort glorieuse. Tueur.' },
  { id: 'repurgateur', relais: 1, niveau: 2, possessionsDeCarriere: [2], role: 'tireur', identite: { careerTalent: { id: 'determine' }, designations: [tir(2, 'poudre-noire')] }, devise: 'Traque l’hérétique. Déterminé.',
    parCoeur: { '5e': { identite: { careerTalent: { id: 'menacant' }, designations: [tir(2, 'poudre-noire')] }, devise: 'Traque l’hérétique. Menaçant.' } } },
  { id: 'medecin', relais: 1, niveau: 2, possessionsDeCarriere: [2], role: 'soigneur', identite: { careerTalent: { id: 'pansement-de-fortune' } }, devise: 'Recoud les plaies, tranche le mal. Pansement de fortune.' },
  { id: 'voleur', relais: 1, niveau: 2, possessionsDeCarriere: [2], role: 'eclaireur', identite: { careerTalent: { id: 'chat-de-gouttiere' } }, devise: 'Passe sans bruit par les toits. Chat de gouttière.' },
  college('druide', 1, 'vie', 'Le Collège de Jade. Magie mineure.'),
  college('chamane', 1, 'bete', 'Le Collège d’Ambre. Magie mineure.'),
  { id: 'joueur-d-epee', relais: 2, niveau: 1, role: 'front', identite: { careerTalent: { id: 'guerrier-ne' }, designations: [cac(2, 'parade')] }, devise: 'Le zweihänder des Carroburg. Guerrier né.',
    parCoeur: { '5e': { identite: { careerTalent: { id: 'guerrier-ne' } } } } },
  { id: 'duelliste', relais: 2, niveau: 2, possessionsDeCarriere: [2], role: 'front', identite: { careerTalent: { id: 'battement' }, designations: [cac(1, 'escrime'), cac(4, 'deux-mains')] }, devise: 'Bat le fer adverse. Battement.' },
  { id: 'chasseur-de-primes', relais: 2, niveau: 2, possessionsDeCarriere: [2], role: 'tireur', identite: { careerTalent: { id: 'frappe-assommante' } }, devise: 'Vivant, de préférence. Frappe assommante.' },
  // careerLevels.json l.11637
  { id: 'ingenieur', relais: 2, niveau: 2, possessionsDeCarriere: [2], role: 'tireur', identite: { careerTalent: { id: 'artilleur' } }, devise: 'La poudre et la mécanique. Artilleur.',
    parCoeur: { '5e': { identite: { careerTalent: { id: 'bricoleur' } }, devise: 'La poudre et la mécanique. Bricoleur.' } } },
  { id: 'pretre-guerrier', relais: 2, niveau: 2, possessionsDeCarriere: [2], role: 'front', identite: { careerTalent: { id: 'beni' }, designations: [cac(1, 'base'), cac(2, 'deux-mains'), tir(2, 'arbalete')] }, devise: 'L’arme et la foi. Béni.', dieux: ['sigmar', 'ulric', 'myrmidia'] },
  college('alchimiste', 2, 'metal', 'Le Collège Doré. Magie mineure.'),
  college('spirite', 2, 'mort', 'Le Collège d’Améthyste. Magie mineure.'),
];
/** Le dieu d'un héros : son culte (`priestCult`). */
export const dieuDe = (c: Combatant): string | undefined => priestCult(c);
/** La voie de lanceur de la carrière `carriere` sous l'édition de `cat` (`profil`) ; celle d'une carrière à dieu tiré
 *  suit le dieu du héros `c`. Ses sorts sont ceux que la voie ouvre au plan de carrière (`sortsDuPlan`). */
export const voieDe = (carriere: string | undefined, c: Combatant, cat: Catalogue): Voie | undefined => {
  const p = profil(carriere, cat);
  const dieu = p?.dieux ? dieuDe(c) : undefined;
  const v = dieu ? { talent: 'invocation' as const, spec: dieu } : p?.voie;
  return p && v && carriere ? { ...v, nom: nomDeTalent({ id: v.talent, spec: v.spec }, cat), sorts: sortsDuPlan({ career: carriere, planDeCarriere: p.id }, v.talent, v.spec, cat) } : undefined;
};
/** Le signe de la voie `v` : celui de son Domaine ou de son dieu. */
export const signeDeLaVoie = (v: Pick<Voie, 'talent' | 'spec'>, cat: Catalogue) =>
  (v.talent === 'invocation' ? entreeDe('gods', v.spec, cat) : entreeDe('domains', v.spec, cat))?.signe;
/** L'identité et la devise du profil `p` sous le cœur de `cat` (`Profil.parCoeur`). */
export const identiteDuProfil = (p: Profil, cat: Catalogue): { identite: ChoixDeLaRecrue; devise: string } => {
  const propre = p.parCoeur?.[coeurDeLaPartie(cat)];
  return { identite: propre?.identite ?? p.identite, devise: propre?.devise ?? p.devise };
};
export const deviseDe = (carriere: string | undefined, cat: Catalogue): string => {
  const p = profil(carriere, cat);
  return p ? identiteDuProfil(p, cat).devise : '';
};
/** Le rôle d'une carrière, s'il est au roster (`PROFILS`). */
export const roleDe = (carriere: string | undefined, cat: Catalogue): Role | undefined => profil(carriere, cat)?.role;

/** La prière utilitaire d'un Béni entre deux salles, une fois par expédition. */
export const PRIERE_DE_SOIN = 'benediction-de-guerison';

export type TypeDeSalle = 'combat' | 'elite' | 'camp' | 'tresor' | 'rencontre' | 'autel' | 'puits' | 'blesse' | 'boss';
/** Une destination : son nom, son récit, son palier, ses salles, ses adversaires, son or, sa lumière, son terrain et la
 *  lisière de son arène (`Lisiere` : son type de `lisieres.json`, sa largeur et ses repères). */
export interface Destination {
  id: string; nom: string; recit: string; palier: number; salles: number;
  meutes: string[][]; elites: string[][]; boss: string[]; or: number; lumiere: string; terrain: string; lisiere: Lisiere;
}
export const DESTINATIONS: readonly Destination[] = [
  { id: 'reikwald', nom: 'Lisière du Reikwald', palier: 0, salles: 4, or: 45, lumiere: 'jour', terrain: 'herbe',
    lisiere: { lisiere: 'foret-de-pins', largeur: 5,
      reperes: [{ decor: 'souche', x: -2, y: 1 }, { decor: 'souche', x: 3, y: -2 }, { decor: 'tonneau', x: -1, y: 4 }, { decor: 'buisson', x: -1, y: 6 }] },
    recit: 'Des loups et des peaux-vertes rôdent le long de la route de la diligence.',
    meutes: [['gobelin', 'gobelin'], ['loup'], ['rat-geant', 'rat-geant'], ['brigand'], ['snotling', 'snotling', 'gobelin']],
    elites: [['orc'], ['brigand', 'loup']], boss: ['loup-funeste'] },
  { id: 'tertres', nom: 'Tertres de Grisefosse', palier: 1, salles: 5, or: 55, lumiere: 'crepuscule', terrain: 'dalle',
    lisiere: { lisiere: 'tertres-funeraires', largeur: 5,
      reperes: [{ decor: 'colonne-brisee', x: -2, y: 5 }, { decor: 'colonne-brisee', x: 4, y: -2 },
        { decor: 'brasero', x: -1, y: 3 }, { decor: 'brasero', x: 3, y: -1 }] },
    recit: 'Les morts ne reposent plus sous les vieux tertres. Quelqu’un les réveille.',
    meutes: [['squelette', 'zombie'], ['zombie', 'zombie', 'zombie'], ['goule-de-crypte', 'zombie']],
    elites: [['squelette', 'squelette', 'goule-de-crypte'], ['chevalier-mort-vivant-revenant']], boss: ['necromancien', 'squelette', 'squelette'] },
  { id: 'hardes', nom: 'Clairière des hardes', palier: 2, salles: 5, or: 75, lumiere: 'couvert', terrain: 'terre',
    lisiere: { lisiere: 'pierres-de-harde', largeur: 5,
      reperes: [{ decor: 'menhir', x: 2, y: -2 }, { decor: 'trophee-cranes', x: 1, y: -2 }, { decor: 'trophee-cranes', x: 3, y: -2 }, { decor: 'caisse', x: -2, y: 1 },
        { decor: 'tonneau', x: -2, y: 2 }, { decor: 'brasero', x: -1, y: 4 }, { decor: 'brasero', x: 4, y: -1 }] },
    recit: 'Les hommes-bêtes se rassemblent autour d’une pierre de harde.',
    meutes: [['ungor', 'ungor'], ['gor', 'ungor'], ['ungor', 'ungor', 'ungor']],
    elites: [['gor', 'gor', 'ungor'], ['gor-combattant', 'ungor']], boss: ['minotaure', 'ungor'] },
  { id: 'autel', nom: 'Autel du Chaos', palier: 3, salles: 6, or: 100, lumiere: 'crepuscule', terrain: 'roche',
    lisiere: { lisiere: 'autel-du-chaos', largeur: 5,
      reperes: [{ decor: 'autel', x: 2, y: -2 }, { decor: 'banniere-chaos', x: 2, y: -3 }, { decor: 'colonne-brisee', x: -2, y: 4 }, { decor: 'menhir', x: -2, y: 1 },
        { decor: 'ossements', x: -1, y: -1 }, { decor: 'brasero', x: -1, y: 3 }, { decor: 'brasero', x: 4, y: -1 }] },
    recit: 'Un culte a dressé un autel aux Puissances de la Ruine. Il faut l’abattre.',
    meutes: [['cultiste', 'cultiste'], ['mutant', 'cultiste'], ['cultiste', 'cultiste', 'mutant']],
    elites: [['guerrier-du-chaos', 'cultiste'], ['mutant', 'mutant', 'cultiste']], boss: ['guerrier-du-chaos', 'troll'] },
];

/** Ce que coûte l'échec d'une action, en plus de la branche d'échec de son Test (`flux.echec`) : le combat contre
 *  les `adversaires` (ids de `creatures.json`) que la salle met en scène, ou la part `part` de l'or de l'étape
 *  (`Destination.or`) prise sur la bourse de l'expédition. */
export type Consequence = { type: 'combat'; adversaires: readonly string[] } | { type: 'bourse'; part: number };
/** Une action à jet d'une salle à choix : son geste, la question au socle, son épreuve (le héros choisi jette la
 *  voie choisie parmi celles qu'il peut tenter, `voiesTentables`, sinon la meilleure), ce que disent sa réussite et son échec, et la
 *  conséquence de l'échec. */
export interface ActionAJet { libelle: string; question: string; epreuve: Epreuve; reussite: string; echec: string; consequence?: Consequence }
/** Une salle à choix jouée par le noyau (`jouerLEpreuve`) : son titre, son annonce, ses actions à jet, « passer », et
 *  le gain d'une réussite : la part `part` d'un tirage entre une et deux fois l'or de l'étape (`Destination.or`). */
export interface SalleAChoix<A extends string> {
  titre: string; annonce: string; actions: Record<A, ActionAJet>; gain: { libelle: string; part: number };
  passer: { libelle: string; issue: string; recit: string };
}

/** MyEdO/game#4961 */
const LAME: FluxDEpreuve['echec'] = { kind: 'effet', effet: { type: 'ops', on: 'participants', ops: [{ op: 'wounds', amount: 4 }] } };
const RIEN: FluxDEpreuve['echec'] = { kind: 'sequence', etapes: [] };
/** Une épreuve : son action, les Compétences de son Test (la première, puis ses voies au choix, `ou`), sa Difficulté et sa branche d'échec. */
const epreuve = (label: string, [skill, ...ou]: readonly [string, ...string[]], difficulty: NonNullable<FluxDEpreuve['test']['difficulty']>, echec: FluxDEpreuve['echec'] = LAME): Epreuve =>
  ({ label, flux: { kind: 'test', test: { skill: { id: skill }, ...(ou.length ? { ou: ou.map((id) => ({ skill: { id } })) } : {}), difficulty }, reussite: RIEN, echec } });

/** LDB 19 l.29 ; LDB 19 l.48-51 */
const PROFANATION = (nature: 'physique' | 'spirituelle'): FluxDEpreuve['echec'] =>
  ({ kind: 'effet', effet: { type: 'ops', on: 'participants', ops: [{ op: 'corruptionExposure', niveau: 'moderee', nature }] } });
/** LDB 20 l.11 */
const CONTAGION = (maladie: string): FluxDEpreuve['echec'] => ({ kind: 'effet', effet: { type: 'ops', on: 'participants', ops: [{ op: 'exposeDisease', disease: { id: maladie } }] } });

const DECLENCHE = 'Une pierre bascule et une lame jaillit du mur : le piège se déclenche, la bourse reste hors d’atteinte.';
/** Valeurs d'adaptation : la cache piégée de la salle `tresor` ; les rencontres (`RENCONTRES`) : les voyageurs de la
 *  salle `rencontre`, l'autel profané, le puits souillé (Courante galopante, LDB 20 l.37-43) et le blessé contagieux
 *  (Vérole urticante, LDB 20 l.112-117). MyEdO/game#4961. */
export const EPREUVES = {
  tresor: {
    titre: 'Une cache piégée',
    annonce: 'Des pierres semblent avoir été déplacées : une bourse dessous, peut-être, et un piège avec elle.',
    actions: {
      fouiller: { libelle: 'Fouiller', question: 'Qui fouille la cache ?', epreuve: epreuve('Fouiller la cache', ['perception'], 'difficile'),
        reussite: 'Un fil tendu court sous les pierres : le piège est repéré, la bourse dégagée.', echec: DECLENCHE },
      desarmer: { libelle: 'Désarmer d’abord', question: 'Qui désarme le piège ?',
        epreuve: epreuve('Désarmer le piège', ['piegeage', 'crochetage'], 'intermediaire'),
        reussite: 'Le mécanisme cède sans un bruit : le piège est désarmé, la cache se fouille sans risque.', echec: DECLENCHE },
    },
    gain: { libelle: 'Bourse cachée', part: 1 },
    passer: { libelle: 'Passer son chemin', issue: 'ni bourse ni risque', recit: 'Le groupe laisse les pierres en place et poursuit sa route.' },
  },
  rencontre: {
    titre: 'Des voyageurs sur la route',
    annonce: 'Un colporteur et deux gardes du village voisin font halte au bord du chemin. Ils toisent le groupe, la main près de la ceinture.',
    actions: {
      parlementer: { libelle: 'Parlementer', question: 'Qui parlemente ?', epreuve: epreuve('Parlementer', ['charme'], 'intermediaire', RIEN),
        reussite: 'On parle de la route et des bêtes qui la hantent : le colporteur paie bien les nouvelles du hameau.',
        echec: 'Le marchandage tourne court : le colporteur vous soulage de quelques pièces avant de repartir.', consequence: { type: 'bourse', part: 0.5 } },
      intimider: { libelle: 'Intimider', question: 'Qui intimide ?', epreuve: epreuve('Intimider', ['intimidation'], 'difficile', RIEN),
        reussite: 'Les gardes baissent les yeux : le colporteur lâche sa bourse pour passer son chemin.',
        echec: 'Les gardes ne plient pas : ils croisent le fer, et le colporteur empoigne son gourdin pour les épauler.',
        consequence: { type: 'combat', adversaires: ['garde-du-village', 'garde-du-village', 'marchand-habitants-des-champs'] } },
    },
    gain: { libelle: 'Bourse du colporteur', part: 0.5 },
    passer: { libelle: 'Ignorer', issue: 'ni gain ni risque', recit: 'Le groupe salue de loin et poursuit sa route.' },
  },
  autel: {
    titre: 'Un autel profané',
    annonce: 'Une pierre noircie se dresse entre les arbres, couverte de signes impies. Des offrandes y luisent dans le sang séché.',
    actions: {
      purifier: { libelle: 'Purifier', question: 'Qui purifie l’autel ?', epreuve: epreuve('Purifier l’autel', ['priere'], 'intermediaire', PROFANATION('spirituelle')),
        reussite: 'La prière couvre les murmures : les signes s’effacent, et les offrandes ne sont plus que de l’or.',
        echec: 'La prière se brise sur la pierre : les murmures s’insinuent dans l’esprit de qui priait.' },
      piller: { libelle: 'Rafler les offrandes', question: 'Qui rafle les offrandes ?', epreuve: epreuve('Rafler les offrandes', ['perception'], 'difficile', PROFANATION('physique')),
        reussite: 'Seules les pièces que les signes n’ont pas touchées sont prises : la bourse est pleine, les mains nettes.',
        echec: 'La main frôle la pierre souillée : un froid remonte le long du bras.' },
    },
    gain: { libelle: 'Offrandes de l’autel', part: 1 },
    passer: { libelle: 'S’éloigner', issue: 'ni or ni souillure', recit: 'Le groupe contourne la pierre sans la regarder et poursuit sa route.' },
  },
  puits: {
    titre: 'Un puits souillé',
    annonce: 'Un vieux puits au bord du chemin, l’eau croupie à portée de bras. Au fond, sous la vase, brille la bourse d’un voyageur.',
    actions: {
      descendre: { libelle: 'Descendre', question: 'Qui descend dans le puits ?', epreuve: epreuve('Descendre dans le puits', ['escalade'], 'intermediaire', CONTAGION('courante-galopante')),
        reussite: 'Les pierres tiennent sous les pieds : la bourse remonte sans une goutte bue.',
        echec: 'Une pierre cède : le héros tombe dans l’eau croupie et en avale une gorgée.' },
      sonder: { libelle: 'Sonder à la perche', question: 'Qui sonde le puits ?', epreuve: epreuve('Sonder le puits', ['perception'], 'difficile', RIEN),
        reussite: 'La perche accroche la bourse et la ramène au bord.', echec: 'La perche remue la vase : rien ne remonte, que l’odeur.' },
    },
    gain: { libelle: 'Bourse du puits', part: 0.5 },
    passer: { libelle: 'Passer son chemin', issue: 'ni bourse ni risque', recit: 'Le groupe laisse le puits à sa vase et poursuit sa route.' },
  },
  blesse: {
    titre: 'Un blessé au bord du chemin',
    annonce: 'Un homme gît contre une borne, le corps couvert de boursouflures. Il supplie qu’on le soigne et montre sa bourse.',
    actions: {
      panser: { libelle: 'Panser ses plaies', question: 'Qui panse le blessé ?', epreuve: epreuve('Panser le blessé', ['guerison'], 'intermediaire', CONTAGION('verole-urticante')),
        reussite: 'Des gestes sûrs, sans toucher les boursouflures : l’homme, soulagé, tend sa bourse.',
        echec: 'Le pansement glisse, la main touche les boursouflures à vif.' },
      questionner: { libelle: 'Le questionner', question: 'Qui le questionne ?', epreuve: epreuve('Questionner le blessé', ['charme'], 'intermediaire', CONTAGION('verole-urticante')),
        reussite: 'À distance, on gagne sa confiance : il dit où il a caché sa bourse avant de tomber.',
        echec: 'Il se jette en suppliant au bras de qui l’approche.' },
    },
    gain: { libelle: 'Bourse du blessé', part: 0.5 },
    passer: { libelle: 'Passer son chemin', issue: 'ni bourse ni contagion', recit: 'Le groupe presse le pas sans se retourner.' },
  },
} satisfies {
  tresor: SalleAChoix<'fouiller' | 'desarmer'>; rencontre: SalleAChoix<'parlementer' | 'intimider'>; autel: SalleAChoix<'purifier' | 'piller'>;
  puits: SalleAChoix<'descendre' | 'sonder'>; blesse: SalleAChoix<'panser' | 'questionner'>;
};
/** Les salles à choix dont les actions se jouent par un Test (`EPREUVES`). */
export type SalleAJet = keyof typeof EPREUVES;
export type IdActionAJet = { [S in SalleAJet]: keyof (typeof EPREUVES)[S]['actions'] }[SalleAJet];
/** Toutes les actions à jet, par id. */
export const ACTIONS_A_JET = Object.assign({}, ...Object.values(EPREUVES).map((s) => s.actions)) as Record<IdActionAJet, ActionAJet>;
/** Les rencontres : les salles à jet que tire le créneau de rencontre d'une expédition, une au plus (`partir`). */
export const RENCONTRES: readonly SalleAJet[] = ['rencontre', 'autel', 'puits', 'blesse'];

/** Valeurs d'adaptation : le camp, salle à choix ; le repos lève le camp. */
export const CAMP = {
  titre: 'Un abri pour la nuit',
  ventreVide: 'Sans vivres : ',
  annonce: 'Un abri se devine entre les arbres. Le groupe peut y passer la nuit.',
  reposer: { libelle: 'Se reposer', issue: 'Une nuit de repos pour tous, puis la route', recit: 'Le groupe établit un camp et monte la garde à tour de rôle.' },
};
/** Le soin de Guérison entre deux salles (`soignerEnRoute`) : son libellé, le titre de son récit, la question au socle. */
export const SOIN_EN_ROUTE = { libelle: 'Guérison', titre: 'Les soins de la route', patient: 'Qui est soigné ?' };

/** Le butin d'une salle de combat : l'or de l'étape (`Destination.or`) multiplié par son type, puis par un tirage
 *  entre `ecart.min` et `ecart.max` centièmes. */
export const BUTIN_DES_SALLES = { facteur: { combat: 1, elite: 2, boss: 4 }, ecart: { min: 75, max: 125 } } as const;
/** Les trophées : la chance en pour cent qu'une élite en laisse un, ceux du maître, et celui de plus la première fois
 *  qu'il tombe. */
export const TROPHEES = { elite: 60, boss: 1, premiereVictoire: 1 } as const;
/** PX gagnés par salle franchie, par type. */
export const PX_PAR_SALLE: Record<TypeDeSalle, number> = { combat: 80, elite: 140, boss: 240, camp: 0, tresor: 20, rencontre: 20, autel: 20, puits: 20, blesse: 20 };
/** Les CO de la compagnie de départ, réparties par tête entre les bourses de ses héros. */
export const OR_INITIAL = 100;
/** Le prix d'un objet au hameau : son prix au catalogue (CO) multiplié, à l'échelle du butin des expéditions. */
export const ECHELLE_DES_PRIX = 10;
/** Jours de repos accordés à tous quand personne n'est plus en état de partir ; durée d'un séjour à l'hospice. */
export const SEMAINE_DE_REPOS = 7;
/** La fiche des sœurs de Shallya de l'hospice : Intelligence, Sociabilité, Guérison et Prière. Valeurs d'adaptation,
 *  MyEdO/game#5122. */
export const SOEUR_DE_L_HOSPICE = { intelligence: 35, sociabilite: 35, guerison: 45, priere: 45 } as const;
/** La fiche du chirurgien qui opère à l'hospice, aux paliers où il opère : Intelligence, Sociabilité et Guérison.
 *  Valeurs d'adaptation, choix de laurent du 2026-12-01, MyEdO/game#5485. */
export const CHIRURGIEN_DE_L_HOSPICE = { intelligence: 35, sociabilite: 35, guerison: 65 } as const;
/** Les établissements où un héros séjourne sans partir en expédition : le nom de son séjour, la marque de sa carte. */
export const LIEUX_DE_SEJOUR = { hospice: { nom: 'Hospice', icone: 'journal/soin' } } as const satisfies Record<string, { nom: string; icone: IconId }>;
export type LieuDeSejour = keyof typeof LIEUX_DE_SEJOUR;

/** Les Disponibilités (`DISPONIBILITES`) qu'ouvre le palier `palier` de la forge ou de l'hospice : une de plus par palier. */
export const disponibilitesDuPalier = (palier: number): readonly Disponibilite[] => DISPONIBILITES.slice(0, palier + 1);
/** Les armures que la forge vend : les trois armures d'une pièce de l'option du noyau `armure-regles-rapides`, de la plus
 *  légère à la plus lourde. LDB 63 l.93-101 ; arbitrage du 2026-11-24, MyEdO/game#4966. */
export const ARMURES_DE_LA_FORGE = ['armure-legere', 'armure-moyenne', 'armure-lourde'] as const;
export type ArmureDeLaForge = (typeof ARMURES_DE_LA_FORGE)[number];
/** Le Groupe des potions et remèdes du catalogue, que l'hospice reconnaît au sac d'un héros. */
export const GROUPE_DES_REMEDES = 'herbes-et-potions';
/** Ce que l'hospice vend du Groupe des remèdes : ceux dont le combat et la route jouent l'effet, un au moins par
 *  Disponibilité. Arbitrage du 2026-11-23, MyEdO/game#4947. */
export const REMEDES_DE_L_HOSPICE: readonly string[] = ['cataplasme-de-guerison', 'soude-commune', 'potion-de-guerison', 'potion-de-vitalite', 'racine-des-tombes', 'faxtoryll'];
/** Les vivres que le départ d'une expédition vend pour la route. LDB 66 l.20 ; MyEdO/game#5121 */
export const VIVRES_DU_DEPART: readonly string[] = ['ration'];
/** Les Groupes d'armes que la forge vend. */
export type GroupeDeLaForge = 'base' | 'escrime' | 'parade' | 'deux-mains' | 'armes-d-hast' | 'fleau' | 'arc' | 'arbalete' | 'fronde' | 'poudre-noire' | 'ingenierie' | 'lancer' | 'entraves';
/** Les armes que la forge vend, par Groupe : une sélection qui couvre chaque Disponibilité, sans armes d'ogre ni
 *  lances de cavalerie. Arbitrage du 2026-11-23, MyEdO/game#4947. */
export const ARMES_DE_LA_FORGE: Readonly<Record<GroupeDeLaForge, readonly string[]>> = {
  base: ['arme-simple', 'bouclier', 'pique-d-armes'],
  escrime: ['rapiere'],
  parade: ['main-gauche'],
  'deux-mains': ['epee-batarde'],
  'armes-d-hast': ['hallebarde'],
  fleau: ['fleau'],
  arc: ['arc', 'arc-long', 'arc-elfique'],
  arbalete: ['arbalete'],
  fronde: ['fronde'],
  'poudre-noire': ['arquebuse', 'pistolet', 'long-fusil-d-hochland'],
  ingenierie: ['pistolet-a-repetition', 'arquebus-a-repetition'],
  lancer: ['hache-de-lancer'],
  entraves: ['fouet'],
};
/** Les Groupes que la forge propose à tout héros, sans Compétence qui les couvre. Arbitrage du 2026-11-23, MyEdO/game#4947. */
export const GROUPES_SANS_COMPETENCE: ReadonlySet<GroupeDeLaForge> = new Set<GroupeDeLaForge>(['arbalete']);
/** Les armes tenues dans la main secondaire en plus des Boucliers et des armes à une main dont le Groupe oppose sans malus
 *  de main secondaire (`articleDuCatalogue`) ; les autres vont dans la main principale, ou au set de tir. */
export const ARMES_DE_MAIN_SECONDAIRE: ReadonlySet<string> = new Set(['dague']);
/** La munition qu'une arme à distance reçoit quand sa fiche n'en nomme aucune, par famille (`ammoFamily`). */
export const MUNITION_DE_FAMILLE: Readonly<Record<string, string>> = { arc: 'fleche', arbalete: 'carreau', fronde: 'projectile-de-pierre', 'poudre-ingenierie': 'balle-et-poudre' };
/** La munition de chaque arme à distance du catalogue, `null` pour celle qui s'utilise seule (`munitionsDesArmes`). */
export const MUNITION_DES_ARMES: Readonly<Record<string, string | null>> = munitionsDesArmes(MUNITION_DE_FAMILLE);
/** Les munitions qu'une arme à projectiles réclame. */
export const MUNITIONS: Record<string, string> = Object.fromEntries(Object.entries(MUNITION_DES_ARMES).filter((e): e is [string, string] => e[1] !== null));
