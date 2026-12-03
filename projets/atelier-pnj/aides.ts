/** Les aides de création de l'Atelier des PNJ, que le *Bestiaire non officiel* propose et que l'atelier applique à la
 *  création, en un statbloc ordinaire (`appliquerLAide`, `atelier.ts`) : modèles de carrière, renforts, rôles de bête.
 *  Aucune n'est lue par le noyau. Les ids sont ceux du catalogue commun ; une Caractéristique se dit par sa clé.
 *  MyEdO/game#5705 */
import { tableTotale } from '../../src/lib/tableTotale';

/** La référence d'une aide : le passage du livre qui la donne. */
interface ReferenceDAide { book: 'bestiaire-non-officiel'; page: number; pageFin: number }
/** Une Compétence d'une aide, et sa spécialisation. */
export interface CompetenceDAide { id: string; spec?: string }
/** Une Caractéristique du profil. */
type CleDeCaracteristique =
  | 'capacite-de-combat' | 'capacite-de-tir' | 'force' | 'endurance' | 'initiative' | 'agilite' | 'dexterite' | 'intelligence' | 'force-mentale' | 'sociabilite';

/** Un modèle de carrière : les Caractéristiques, Compétences et Talents qu'il fait progresser, ses possessions du
 *  catalogue et celles qu'il nomme hors du catalogue. */
interface ModeleDeCarriere {
  sorte: 'modele'; id: string; label: string; caracteristiques: readonly CleDeCaracteristique[];
  competences: readonly CompetenceDAide[]; talents: readonly string[]; possessions: readonly string[]; horsCatalogue: readonly string[];
}
/** Un renfort : ses modificateurs de profil, ses Indices d'Arme et d'Armure ajoutés, ses Traits et Talents. */
interface Renfort {
  sorte: 'renfort'; id: string; label: string; profil: Readonly<Partial<Record<CleDeCaracteristique, number>>>;
  arme?: number; armure?: number; traits?: readonly string[]; talents?: readonly string[];
}
/** Un rôle de bête : la Compétence qu'il renforce et le Talent qu'il donne à son maximum. */
interface RoleDeBete { sorte: 'role'; id: string; label: string; competence: CompetenceDAide; talent: string }

/** Une aide de création. */
export type Aide = ModeleDeCarriere | Renfort | RoleDeBete;

/** Le passage du livre qui donne toutes les aides. */
export const REFERENCE_DES_AIDES: ReferenceDAide = { book: 'bestiaire-non-officiel', page: 4, pageFin: 5 };

/** Le modèle de carrière `id`. */
const modele = (
  id: string, label: string, caracteristiques: CleDeCaracteristique[], competences: CompetenceDAide[], talents: string[], possessions: string[], horsCatalogue: string[] = [],
): ModeleDeCarriere => ({ sorte: 'modele', id, label, caracteristiques, competences, talents, possessions, horsCatalogue });

/** Les 12 modèles de carrière. */
export const MODELES_DE_CARRIERE: readonly ModeleDeCarriere[] = [
  modele('assassin', 'Assassin', ['capacite-de-combat', 'initiative', 'agilite', 'dexterite'], [{ id: 'escalade' }, { id: 'corps-a-corps', spec: 'base' }, { id: 'projectiles', spec: 'lancer' }, { id: 'discretion' }], ['ambidextre', 'discret', 'frappe-blessante', 'frappe-assommante'], ['dague', 'flechette', 'veste-de-cuir'], ['Fiole de poison']),
  modele('chef', 'Chef', ['capacite-de-combat', 'endurance', 'force-mentale', 'sociabilite'], [{ id: 'esquive' }, { id: 'intimidation' }, { id: 'commandement' }, { id: 'perception' }], ['maitrise-du-combat', 'desarmer', 'sixieme-sens', 'coup-puissant'], ['plastron', 'heaume', 'bouclier', 'arme-simple', 'uniforme'], ['Troupes']),
  modele('diplomate', 'Diplomate', ['endurance', 'initiative', 'agilite', 'sociabilite'], [{ id: 'charme' }, { id: 'resistance' }, { id: 'savoir', spec: 'region' }, { id: 'chevaucher', spec: 'cheval' }], ['fuite', 'sociable', 'lire-ecrire', 'pas-de-cote'], ['dague', 'parchemin', 'etui-a-parchemin', 'necessaire-d-ecriture'], ['Livret']),
  modele('fanatique', 'Fanatique', ['capacite-de-combat', 'force', 'endurance', 'force-mentale'], [{ id: 'esquive' }, { id: 'resistance' }, { id: 'intimidation' }, { id: 'corps-a-corps', spec: 'base' }], ['sans-peur', 'frenesie', 'assaut-feroce', 'dur-a-cuire'], ['symbole-religieux'], ['Hache ou fléau', 'Vêtements en lambeaux']),
  modele('chasseur', 'Chasseur', ['capacite-de-tir', 'force', 'endurance', 'initiative'], [{ id: 'survie-en-exterieur' }, { id: 'projectiles', spec: 'arc' }, { id: 'piegeage' }, { id: 'pistage' }], ['tir-precis', 'dur-a-cuire', 'oeil-du-chasseur', 'nomade'], ['piege-a-animaux', 'arc', 'dague'], ['Peaux']),
  modele('marchand', 'Marchand', ['initiative', 'agilite', 'intelligence', 'sociabilite'], [{ id: 'conduite-d-attelage' }, { id: 'marchandage' }, { id: 'intuition' }, { id: 'savoir', spec: 'region' }], ['baratiner', 'negociateur', 'savoir-vivre', 'lire-ecrire'], ['boulier', 'licence-de-guilde'], ['Mule et charrette', 'Biens de commerce']),
  modele('noble', 'Noble', ['initiative', 'intelligence', 'force-mentale', 'sociabilite'], [{ id: 'ragot' }, { id: 'commandement' }, { id: 'savoir', spec: 'politique' }, { id: 'corps-a-corps', spec: 'base' }], ['savoir-vivre', 'noblesse', 'orateur', 'lire-ecrire'], ['dague', 'fleau', 'necessaire-d-ecriture'], ['Vêtements de qualité', 'Serviteur']),
  modele('medecin', 'Médecin', ['dexterite', 'intelligence', 'force-mentale', 'sociabilite'], [{ id: 'guerison' }, { id: 'savoir', spec: 'anatomie' }, { id: 'savoir', spec: 'medecine' }, { id: 'metier', spec: 'barbier' }], ['pansement-de-fortune', 'lire-ecrire', 'frappe-assommante', 'chirurgie'], ['bandages', 'licence-de-guilde', 'outils-professionnels-medecin']),
  modele('pretre', 'Prêtre', ['dexterite', 'intelligence', 'force-mentale', 'sociabilite'], [{ id: 'charme' }, { id: 'resistance' }, { id: 'savoir', spec: 'theologie' }, { id: 'priere' }], ['beni', 'invocation', 'ame-pure', 'lire-ecrire'], ['symbole-religieux', 'robes'], ['Livres', 'Dague de cérémonie']),
  modele('voleur', 'Voleur', ['force', 'initiative', 'agilite', 'dexterite'], [{ id: 'escalade' }, { id: 'corps-a-corps', spec: 'base' }, { id: 'crochetage' }, { id: 'discretion' }], ['effraction', 'criminel', 'grimpeur', 'pas-de-cote'], ['pied-de-biche', 'dague', 'veste-de-cuir', 'outils-de-crochetage']),
  modele('guerrier', 'Guerrier', ['capacite-de-combat', 'capacite-de-tir', 'endurance', 'initiative'], [{ id: 'esquive' }, { id: 'savoir', spec: 'guerre' }, { id: 'corps-a-corps', spec: 'base' }, { id: 'projectiles', spec: 'arbalete' }], ['vigilance', 'porte-bouclier', 'inebranlable'], ['plastron', 'arbalete', 'heaume', 'arme-simple', 'uniforme']),
  modele('sorcier', 'Sorcier', ['capacite-de-combat', 'initiative', 'intelligence', 'force-mentale'], [{ id: 'focalisation' }, { id: 'intuition' }, { id: 'langue', spec: 'magick' }, { id: 'savoir', spec: 'magie' }], ['magie-des-arcanes', 'detection-d-artefact', 'lire-ecrire', 'seconde-vue'], ['grimoire', 'baton-de-combat', 'robes'], ['Licence magique']),
];

/** Le profil d'un renfort, Caractéristique par Caractéristique, de la Capacité de Combat à la Sociabilité. */
const profil = (valeurs: readonly number[]): Record<CleDeCaracteristique, number> =>
  tableTotale(['capacite-de-combat', 'capacite-de-tir', 'force', 'endurance', 'initiative', 'agilite', 'dexterite', 'intelligence', 'force-mentale', 'sociabilite'], (_k, i) => valeurs[i]);

/** Les 3 renforts. */
export const RENFORTS: readonly Renfort[] = [
  { sorte: 'renfort', id: 'chef', label: 'Chef d’unité', profil: profil([15, 10, 5, 5, 10, 5, 0, 5, 10, 10]) },
  { sorte: 'renfort', id: 'mineur', label: 'Héros mineur', profil: profil([30, 20, 10, 10, 20, 10, 5, 10, 20, 20]), arme: 1, armure: 1, traits: ['champion'] },
  { sorte: 'renfort', id: 'majeur', label: 'Héros majeur', profil: profil([45, 30, 20, 20, 30, 20, 10, 20, 30, 30]), arme: 2, armure: 2, traits: ['champion', 'pisteur'], talents: ['dur-a-cuire'] },
];

/** Les 2 rôles de bête. */
const ROLES_DE_BETE: readonly RoleDeBete[] = [
  { sorte: 'role', id: 'predateur', label: 'Prédateur', competence: { id: 'corps-a-corps', spec: 'bagarre' }, talent: 'frappe-blessante' },
  { sorte: 'role', id: 'proie', label: 'Proie', competence: { id: 'perception' }, talent: 'fuite' },
];

/** Toutes les aides, par sorte. */
export const AIDES: readonly Aide[] = [...MODELES_DE_CARRIERE, ...RENFORTS, ...ROLES_DE_BETE];
