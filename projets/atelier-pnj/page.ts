/** La page de l'Atelier des PNJ : en tête, son titre, « Nouveau PNJ », « PNJ au hasard » et « Mes PNJ » en dialogue ;
 *  dessous, la saisie sous ses onglets et, à droite, l'encadré collant, « Garder » et le menu des autres gestes
 *  (MyEdO/game#5814), ses descriptions, ses infobulles et ses fiches, le PNJ en cours repris au rechargement
 *  (MyEdO/game#5817). Chaque geste écrit l'entité personnage du PNJ par la façade (`atelier.ts`), et la
 *  fiche montrée est toujours celle que rend le noyau pour elle (`ficheDuPersonnage`), ou ses fautes. Modes de création
 *  (profil du bestiaire, PNJ de carrière, façon PJ, statbloc), aides de création, options, Mes PNJ, troupe, export, import,
 *  conversion d'un export v1, impression et copies ; « Rencontres » en dialogue, chaque rencontre du document ouverte à
 *  sa composition : son plateau choisi, tant que rien n'y est posé, parmi ceux des projets (`monterLesPlateaux`) ou
 *  l'arène vide ; sa scène éditée sur le plateau des pions (`monterLEditeurDuPlateau`), ses PNJ posés et enrôlés dans la
 *  rencontre qu'on lance ; ouverte par la façade (`ouvrirLaRencontre`) et jouée vivante dans l'écran de combat des pions
 *  (`ouvrirLeCombat`), la main rendue à sa composition avec son bilan, ou mesurée (`mesurerLaRencontre`).
 *  MyEdO/game#5705, MyEdO/game#5706, MyEdO/game#5814, MyEdO/game#6541, MyEdO/game#6549 */
import { graineDEntropie } from '../../src/hote/entropie';
import { dessinDeLIcone } from '../../src/hote/icones';
import { cadre, esc, onglets, picto, plaque } from '../../hotes/kit/kit';
import { dialogue } from '../../hotes/kit/dialogues';
import { dessinsDeLaPage, installerLaPage } from '../../hotes/pions/page';
import { combatOuvert, ouvrirLeCombat } from '../../hotes/pions/ecranDeCombat';
import { monterLEditeurDuPlateau } from '../../hotes/pions/editeurDuPlateau';
import { monterLesPlateaux } from '../../hotes/pions/plateaux';
import { plateauxDesProjets, type PaquetLu } from '../../src/hote/plateauxDesProjets';
import { caseACocher, champ, installerLesListesAChoisir, listeAChoisir, segments, type Branche } from '../../hotes/kit/saisies';
import { glose, rubrique, titre } from '../../hotes/kit/textes';
import { t } from '../../src/i18n';
import { avecSigne } from '../../src/lib/avecSigne';
import { coupeAuMot } from '../../src/lib/coupeAuMot.mjs';
import { parseRefKey, refKey } from '../../src/noyau';
import type { Aide } from './aides';
import {
  aidesDeCreation,
  bonusDEndurance,
  valeurDuPersonnage,
  classeDeLaCarriere,
  profilDeLEspece,
  tirageDuHasard,
  type Figes,
  aLAugmentationDeCaracteristique,
  aLAugmentationDeCompetence,
  aFaireEnMagie,
  aLaBourse,
  aLaQuantite,
  aLIdentifiant,
  auCatalogue,
  auDieu,
  auDomaine,
  avecLaPossession,
  avecLesSorts,
  bourseDuPersonnage,
  bourseTiree,
  dieuDuPersonnage,
  dieux,
  domaineDuPersonnage,
  entreesDuCodex,
  domainesDesArcanes,
  possessionsDuPersonnage,
  refusDeTirerLaBourse,
  sansLaPossession,
  sansLeSort,
  sortsDuPersonnage,
  sortsEcrits,
  ajouterAuStatbloc,
  appliquerLesAides,
  apparenceTiree,
  auNomFixe,
  auProfil,
  auRangDuTalent,
  auStatbloc,
  auStatblocDuProfil,
  accrocheDuProfil,
  aLaSpecialisation,
  aPartirDeRien,
  apresLeGesteDEspece,
  auxMutations,
  brouillonRepris,
  brouillonSuiviNeuf,
  divinitesOffertes,
  diviniteDuSuivi,
  choixDuBrouillon,
  competencesDEspece,
  resteARepartir,
  sourcesDesModificateurs,
  sousTitreDOffice,
  auxTalentsDeCarriere,
  auTraitDAuteur,
  avecLeTrait,
  avecLeTalent,
  blessuresCalculees,
  carrieresOuvertes,
  charAbr,
  competencesDuCatalogue,
  competencesDuPersonnage,
  dEspece,
  editionDeLaRencontre,
  duSexe,
  especeDuPersonnage,
  especesDeCreation,
  especesDuProfil,
  faconPJ,
  fauteLisible,
  ficheDeProfil,
  ficheDIndividuNomme,
  ficheDuPersonnage,
  grilleDuPersonnage,
  libelleDe,
  mutationsDuCatalogue,
  specialisationsDe,
  talentsDEspece,
  talentsDEspeceRetires,
  niveauxDeLaCarriere,
  nomme,
  nomTire,
  mesurerLaRencontre,
  ouvrirLaRencontre,
  parcoursDuPersonnage,
  personnageDuProfil,
  possessionsDuCatalogue,
  profilsDuBestiaire,
  gabaritsOfferts,
  gabaritsDuPersonnage,
  avecLeGabarit,
  sansLeGabarit,
  auChoixDuGabarit,
  auxGabarits,
  sansLaCompetence,
  sansLOption,
  talentsDeCarriereDe,
  talentsDeCarriereNonPris,
  talentsDuCatalogue,
  talentsDuPersonnage,
  traitsAProposer,
  traitsDAuteur,
  texteDeLEtat,
  traitsDuCatalogue,
  varie,
  statblocDe,
  sceneEditee,
  survivantsDeLaRencontre,
  type AidesChoisies,
  type CharKey,
  type CleDuProfil,
  type Equipe,
  type IssueDuCombat,
  type MesureDeLaRencontre,
  type Faute,
  type FicheDuPorteur,
  type Money,
  type PossessionDuPersonnage,
  type Choix,
  type BrouillonSuivi,
  type Parcours,
  type Scene,
  type SceneEntity,
  type SessionDEdition,
  type Statbloc,
} from './atelier';
import { convertirLExportV1 } from './conversion-v1';
import {
  DESCRIPTIONS_D_OFFICE,
  ficheEnHtml,
  ficheEnTexte,
  LONGUEURS,
  piece,
  prose,
  SORTES_DE_DESCRIPTIONS,
  SORTES_DE_PIECES,
  type Complements,
  type Descriptions,
  type Habillage,
  type Longueur,
  type SorteDeDescription,
} from './fiche';
import {
  arbre,
  arbreDesProfils,
  AUCUN_PROFIL,
  faitsDuCodex,
  ficheDeLAide,
  ficheDuCodex,
  parGroupe,
  parSousTitre,
  piecesDArmure,
  termeDuCodex,
  type CleDuCodex,
} from './listes';
import {
  avecLesRencontresDe,
  CADENAS,
  chargerLePnjEnCours,
  chargerMesPnj,
  ecrireLeDocument,
  garderLePnjEnCours,
  garderMesPnj,
  lireLeDocument,
  rencontreNeuve,
  type Cadenas,
  type PnjGarde,
  type RencontreGardee,
} from './mesPnj';

/** Les modes de création d'un PNJ, ses bases : chacune son libellé et sa glose. MyEdO/game#6541 */
type Mode = 'profil' | 'carriere' | 'heros' | 'statbloc';
const MODES: [Mode, string, string][] = [
  ['profil', 'Profil du bestiaire', 'Le profil d’une créature ou d’un PNJ du bestiaire, tel que le livre l’imprime ou varié.'],
  ['carriere', 'PNJ de carrière', 'Un profil du bestiaire qui gagne les Niveaux d’une ou de plusieurs carrières.'],
  ['heros', 'Façon PJ', 'Un personnage tiré comme un PJ : espèce, carrière et tirages de création.'],
  ['statbloc', 'Statbloc', 'Un profil saisi à la main, champ par champ, copié d’un profil du bestiaire ou fait à partir de rien.'],
];
/** L'intertitre du bloc de chaque base dans l'onglet Base : ce que ses champs y choisissent. MyEdO/game#6541 */
const TITRES_DU_BLOC_DE_BASE: Record<Mode, string> = { profil: 'Profil', carriere: 'Profil et carrière', heros: 'Espèce et carrière', statbloc: 'Profil' };


/** Les onglets de la saisie ; l'encadré n'en est un que sous 900 px. MyEdO/game#5814, MyEdO/game#6541 */
type Onglet = 'base' | 'identite' | 'caracteristiques' | 'talents' | 'equipement' | 'magie' | 'encadre';
const ONGLETS: [Onglet, string][] = [['base', 'Base'], ['identite', 'Identité'], ['caracteristiques', 'Caractéristiques'], ['talents', 'Talents et traits'], ['equipement', 'Équipement'], ['magie', 'Magie'], ['encadre', 'Encadré']];
/** Les gestes de saisie d'un texte : ils ne redessinent que l'encadré et les blocs de la saisie qui en montrent des
 *  valeurs calculées (`data-rafraichir`), le reste de la saisie restant en place (MyEdO/game#5814, MyEdO/game#5815). */
const GESTES_DE_TEXTE = new Set(['nom', 'notes', 'rencontre', 'sousTitre', 'car', 'champDuStatbloc', 'apparence', 'description', 'apparenceDansLEncadre', 'notesDansLEncadre', 'augmCar', 'augmComp', 'rangTalent', 'champDuTrait']);

/** La longueur de l'accroche d'un profil sous son menu, en caractères ; la complète en infobulle. MyEdO/game#5815 */
const LONGUEUR_DE_L_ACCROCHE = 160;

/** Les colonnes du tableau des possessions de chaque Catégorie du Compendium, chacune un fait de leur fiche (`Groupe` :
 *  la seconde part de leur sous-titre) ; une autre Catégorie et les objets hors catalogue montrent l'Encombrement.
 *  MyEdO/game#5816 */
const COLONNES_DES_POSSESSIONS: Record<string, readonly string[]> = {
  'Armes de mêlée': ['Groupe', 'Dégâts', 'Allonge'], 'Armes à distance': ['Groupe', 'Dégâts', 'Portée'], Munitions: ['Groupe'],
  Armures: ['Emplacement', 'PA'], Équipement: ['Groupe', 'Enc'],
};
/** Le titre du tableau des objets hors catalogue. */
const AUTRES_OBJETS = 'Autres objets';
/** Les colonnes du tableau des sorts tenus, chacune un fait de leur fiche. MyEdO/game#5816 */
const COLONNES_DES_SORTS = ['NI', 'Portée', 'Cible', 'Durée'] as const;
/** Le libellé de chaque pièce de la bourse, sous son champ. MyEdO/game#5816 */
const PIECES_DE_LA_BOURSE: Record<(typeof SORTES_DE_PIECES)[number][0], [abrege: string, nom: string]> = { or: ['CO', 'Couronnes d’or'], argent: ['pa', 'Pistoles d’argent'], cuivre: ['s', 'Sous de cuivre'] };
/** La clé d'une possession dans ses attributs : son objet du catalogue, sinon son texte. */
const cleDePossession = (p: Pick<PossessionDuPersonnage, 'id' | 'texte'>): string => (p.id ? `id:${p.id}` : `texte:${p.texte}`);
/** La possession que désigne la clé `cle` (`cleDePossession`). */
const possessionDeCle = (cle: string): Pick<PossessionDuPersonnage, 'id' | 'texte'> => (cle.startsWith('id:') ? { id: cle.slice(3) } : { texte: cle.slice(6) });
/** La clé de « Aucun » dans les listes du Domaine et du Dieu. */
const AUCUN = '(aucun)';

/** Les sortes d'entrées d'un statbloc que la page édite, leur titre, et les champs de chacune. */
type SorteDuStatbloc = 'skills' | 'talents' | 'traits';
const SORTES_DU_STATBLOC: [SorteDuStatbloc, string, [string, string, 'nombre' | 'texte'][]][] = [
  ['skills', 'Compétences', [['spec', 'Spécialisation', 'texte'], ['value', 'Valeur', 'nombre']]],
  ['talents', 'Talents', [['spec', 'Spécialisation', 'texte'], ['times', 'Fois', 'nombre']]],
  ['traits', 'Traits', [['arg', 'Argument', 'texte'], ['value', 'Indice', 'nombre']]],
];
/** Les entrées de la sorte `sorte` du statbloc `sb`, champ par champ. */
const entreesDu = (sb: Statbloc, sorte: SorteDuStatbloc): readonly Record<string, unknown>[] => (sb[sorte] ?? []) as readonly object[] as readonly Record<string, unknown>[];
/** Les sortes d'aides de création, et leur titre. */
const SORTES_D_AIDES: Record<Aide['sorte'], string> = { modele: 'Modèle de carrière', renfort: 'Renfort', role: 'Rôle de bête' };

/** L'état de la page : l'entité du PNJ, et ce que le formulaire tient hors d'elle. */
interface Etat {
  ent: SceneEntity;
  onglet: Onglet;
  mode: Mode;
  /** Le profil du bestiaire repris en quittant la façon PJ. */
  profil: string;
  ignorer: boolean;
  /** Le tirage du PNJ courant : son id `pnj-<tirage>`, la graine de sa fiche façon PJ. */
  tirage: number;
  /** L'id du PNJ gardé qu'on a rouvert, que « Garder » remplace. */
  ouvert?: string;
  notes: string;
  rencontre: string;
  /** L'apparence et la description d'accroche du PNJ, et ce que l'encadré en imprime (MyEdO/game#5815). */
  sousTitre: string;
  apparence: string;
  description: string;
  apparenceDansLEncadre: boolean;
  notesDansLEncadre: boolean;
  /** La bourse dans l'encadré (MyEdO/game#5816, MyEdO/game#5817). */
  bourseDansLEncadre: boolean;
  /** Les réserves de sorts dépliées, par leur liste (MyEdO/game#5816). */
  reserves: Set<string>;
  /** Les descriptions que l'encadré imprime, et les champs que « PNJ au hasard » ne tire pas (MyEdO/game#5817). */
  descriptions: Descriptions;
  optionsOuvertes: boolean;
  cadenas: Set<Cadenas>;
  mes: PnjGarde[];
  /** Les rencontres du document (MyEdO/game#6549). */
  rencontres: RencontreGardee[];
  recherche: string;
  /** L'ordre de Mes PNJ, la rencontre où ranger la sélection, le PNJ dont la suppression attend sa confirmation
   *  (MyEdO/game#5817). */
  tri: Tri;
  rangement: string;
  aSupprimer?: number;
  /** Ce que « Garder en troupe » garde (MyEdO/game#5817). */
  troupe: { nombre: number; rencontre: string; nomsDifferents: boolean; varies: boolean };
  /** Le dialogue ouvert (MyEdO/game#5817). */
  dialogue?: Dialogue;
  /** Ce que dit le dernier combat ou la dernière mesure de chaque rencontre, par son nom (MyEdO/game#5817,
   *  MyEdO/game#6541, MyEdO/game#6546). */
  bilans: Map<string, string>;
  /** Les ennemis d'une rencontre jouée se tiennent aussi à la main (MyEdO/game#6541). */
  ennemisALaMain: boolean;
  /** La rencontre ouverte à sa composition, par son nom, et le PNJ à poser choisi, par son rang dans Mes PNJ
   *  (MyEdO/game#6549). */
  composee?: string;
  aPoser?: number;
  choisis: Set<number>;
  message: string;
  /** L'aide de création choisie (`<sorte>:<id>`), et le Niveau d'un modèle de carrière. */
  aide: string;
  niveauDAide: number;
  /** Le statbloc avant les aides appliquées, et ces aides : réappliquer une aide repart de lui. */
  aides?: { base: Statbloc; choisies: AidesChoisies };
  /** La Compétence ou le Talent choisi à l'ajout qui attend sa spécialisation (MyEdO/game#5815). */
  aSpecialiser?: { sorte: 'skills' | 'talents'; id: string };
  /** Le brouillon de création du PNJ créé façon PJ, tant que sa fiche le suit (MyEdO/game#5815). */
  brouillon?: BrouillonSuivi;
}

/** Les ordres de Mes PNJ, et leur titre. MyEdO/game#5817 */
type Tri = 'ajout' | 'nom' | 'carriere';
const TRIS: [Tri, string][] = [['ajout', 'Ordre d’ajout'], ['nom', 'Nom'], ['carriere', 'Carrière']];
/** Les dialogues de la page : Mes PNJ, les rencontres, la troupe, la fiche d'un terme, l'invite à imprimer.
 *  MyEdO/game#5817, MyEdO/game#6541 */
type Dialogue = { sorte: 'mesPnj' } | { sorte: 'rencontres' } | { sorte: 'troupe' } | { sorte: 'fiche'; categorie: CleDuCodex; id: string } | { sorte: 'imprimer'; texte: string };
/** Le titre de chaque cadenas, sur le champ qu'il fige. MyEdO/game#5817 */
const TITRES_DES_CADENAS: Record<Cadenas, string> = { profil: 'le profil ou l’espèce', carriere: 'la carrière', classe: 'la classe de la carrière', niveau: 'le Niveau', nom: 'le nom', genre: 'le genre', dieu: 'le dieu' };
/** La hauteur d'un encadré, en pixels à l'écran, au-delà de laquelle il s'imprime en paysage sur deux colonnes. */
const HAUTEUR_D_UN_ENCADRE_HAUT = 1000;

/** Les camps d'une rencontre et leur titre. */
const CAMPS: [Equipe, string][] = [['allie', 'Alliés'], ['ennemi', 'Ennemis']];
/** L'attente d'un champ qui nomme la rencontre d'un PNJ. MyEdO/game#6549 */
const ATTENTE_DE_LA_RENCONTRE = 'Rencontre (un nom neuf la crée)';
/** Les zones de l'éditeur que montre la composition d'une rencontre : celles de la pose. MyEdO/game#6549 */
const ZONES_DE_LA_COMPOSITION = ['editeur.historique', 'editeur.outils', 'editeur.options', 'editeur.presse', 'editeur.pointee', 'editeur.inspecteur'] as const;

/** Le premier `<base> <n>` que `noms` ne porte pas, `n` compté depuis 1 : le nom d'un homonyme de Mes PNJ.
 *  MyEdO/game#5817 */
function numerote(base: string, noms: ReadonlySet<string>): string {
  let n = 1;
  while (noms.has(`${base} ${n}`)) n += 1;
  return `${base} ${n}`;
}

/** Ce que l'issue d'une rencontre dit pour le camp allié, et les survivants de chaque camp
 *  (`survivantsDeLaRencontre`) : nom, Blessures restantes sur leur maximum, États. */
function suiteDeLaRencontre(issue: IssueDuCombat, libelleDEtat: (id: string, valeur: number) => string): string {
  const survivants = survivantsDeLaRencontre(issue);
  const liste = (camp: Equipe) => survivants[camp]
    .map((c) => `${c.nom} (${Math.max(0, c.blessures[0])}/${c.blessures[1]} Blessures${c.etats.length ? `, ${c.etats.map((x) => libelleDEtat(x.id, x.valeur)).join(', ')}` : ''})`).join(' ; ') || 'aucun';
  return `${issue.issue === 'victoire' ? 'Le camp allié l’emporte.' : 'Le camp allié est vaincu.'} Survivants alliés : ${liste('allie')}. Survivants ennemis : ${liste('ennemi')}.`;
}

/** Combien de combats « Mesurer » joue d'une rencontre. MyEdO/game#6546 */
const COMBATS_MESURES = 10;

/** Ce que dit la mesure `m` d'une rencontre : ses issues pour le camp allié, et les pertes de chaque camp. MyEdO/game#6546 */
function suiteDeLaMesure(m: MesureDeLaRencontre): string {
  const fois = (n: number, un: string, plusieurs: string) => `${n} ${n > 1 ? plusieurs : un}`;
  const pertes = (camp: Equipe) => {
    const p = m.parCamp[camp];
    return `${fois(p.horsDeCombat, 'hors de combat', 'hors de combat')} et ${fois(p.morts, 'mort', 'morts')} sur ${p.engages} engagés`;
  };
  return `Sur ${m.combats} combats : ${fois(m.victoires, 'victoire alliée', 'victoires alliées')}, ${fois(m.defaites, 'défaite', 'défaites')}, ${fois(m.impasses, 'impasse', 'impasses')}. Alliés : ${pertes('allie')}. Ennemis : ${pertes('ennemi')}.`;
}

/** Le parcours de `ent` : celui de sa fiche de héros, ou le sien. */
const parcoursDe = parcoursDuPersonnage;
/** Le nom que la fiche du noyau donne à `ent`, son identifiant s'il est refusé. */
const nomDe = (ent: SceneEntity): string => {
  const r = ficheDuPersonnage(ent);
  return 'fiche' in r ? r.fiche.nom : ent.label ?? ent.id;
};
/** Les fautes d'un personnage refusé, chacune à son lieu. */
const fautes = (liste: readonly Faute[]): string =>
  `<ul class="fautes">${liste.map((x) => `<li>${esc(fauteLisible(x))}</li>`).join('')}</ul>`;

/** Le dessin de la coche des listes et des cases. */
const COCHE = dessinDeLIcone('interface/fait');
/** Une liste à choisir du kit, sur l'arbre `branche`, la valeur `la` tenue. */
const choix = (libelle: string, attrs: string, branche: Branche, la: string | undefined, attente?: string): string =>
  listeAChoisir(branche, la ?? '', attrs, { libelle, coche: COCHE, ...(attente ? { attente } : {}) });
/** Une case à cocher libellée. */
const coche = (libelle: string, attrs: string, oui: boolean): string => caseACocher(esc(libelle), attrs, { cochee: oui, coche: COCHE });
/** Le dessin du cadenas. */
const VERROU = dessinDeLIcone('interface/verrou');
/** Un bloc de la saisie sous son intertitre. */
const bloc = (titreDuBloc: string, corps: readonly string[]): string => `<section class="bloc">${rubrique({ texte: esc(titreDuBloc) })}${corps.join('')}</section>`;

/** La fiche de l'entrée `cle` de la liste `liste` : celle d'un Niveau de la carrière que ses attributs nomment, d'une
 *  aide de création, ou de l'entrée du Compendium de la catégorie qu'ils nomment. */
function ficheDeLaListe(liste: HTMLElement, cle: string): string {
  const lu = (nom: string) => new RegExp(`data-${nom}="([^"]*)"`).exec(liste.dataset.attrs!)?.[1];
  const carriere = lu('carriere-du-niveau');
  if (carriere) return ficheDuCodex('careers', carriere, [Number(cle)]);
  const aide = lu('a') === 'aide' ? aidesDeCreation().find((x) => cleDAide(x) === cle) : undefined;
  if (aide) return ficheDeLAide(aide);
  const codex = lu('codex');
  return codex ? ficheDuCodex(codex as CleDuCodex, cle) : '';
}

/** L'abréviation de la clé `k` du profil. */
const abrege = (k: CleDuProfil): string => (k === 'M' ? t('ecran.statbloc.m') : k === 'B' ? t('ecran.statbloc.b') : charAbr(k));
/** Le début de la ligne de notes qu'écrit un modèle de carrière appliqué. */
const PREFIXE_DU_MODELE = 'Modèle de carrière ';
/** La ligne de notes du modèle de carrière `m` : sa bourse, en dés à tirer à la table, et ses possessions hors du
 *  catalogue. */
const noteDuModele = (m: Extract<Aide, { sorte: 'modele' }>): string =>
  `${PREFIXE_DU_MODELE}${m.label} : bourse ${t(`money.${m.bourse.piece}`, { n: `${m.bourse.des}d10`, s: 's' })}${m.horsCatalogue.length ? ` ; possessions : ${m.horsCatalogue.join(', ')}` : ''}`;
/** La clé d'une aide de création dans son menu. */
const cleDAide = (a: Aide): string => `${a.sorte}:${a.id}`;
/** `ent` sans le libellé de son statbloc, posé faute de nom : le statbloc quitté ou remplacé l'emporte. */
function sansLibelleDuStatbloc(ent: SceneEntity): SceneEntity {
  const { label, ...reste } = ent;
  return label === ent.statblock?.label ? reste : ent;
}


/** La page de l'atelier sous `racine` ; `tirerUneGraine` tire la graine de chaque rencontre jouée. */
export function demarrer(racine: HTMLElement, tirerUneGraine: () => number = graineDEntropie): void {
  racine.innerHTML = '<div class="vue atelier"></div><div class="composition atelier" hidden><div class="tete-de-la-composition"></div><div class="plateaux-a-choisir"></div><div class="editeur-de-la-rencontre"></div></div><div class="combat" hidden></div><div class="impression atelier parchemin"></div><div class="dialogues atelier"></div>';
  installerLesListesAChoisir({ fiche: ficheDeLaListe });
  installerLaPage((texte) => { const d = document.createElement('div'); d.innerHTML = prose(texte); return [...d.childNodes]; });
  const vue = racine.querySelector<HTMLElement>('.vue')!;
  const combat = racine.querySelector<HTMLElement>('.combat')!;
  const composition = racine.querySelector<HTMLElement>('.composition')!;
  const dialogues = racine.querySelector<HTMLElement>('.dialogues')!;
  const premier = profilsDuBestiaire()[0].id;
  const lu = chargerMesPnj();
  const e: Etat = {
    ent: personnageDuProfil(premier, 'pnj-0'), onglet: 'base', mode: 'profil', profil: premier, ignorer: false, tirage: 0,
    notes: '', rencontre: '', sousTitre: '', apparence: '', description: '', apparenceDansLEncadre: false, notesDansLEncadre: false, bourseDansLEncadre: false, reserves: new Set(),
    descriptions: DESCRIPTIONS_D_OFFICE, optionsOuvertes: false, cadenas: new Set(), mes: lu.pnj, rencontres: lu.rencontres, recherche: '', tri: 'ajout', rangement: '', troupe: { nombre: 5, rencontre: '', nomsDifferents: true, varies: true }, bilans: new Map(), ennemisALaMain: false,
    choisis: new Set(), message: lu.refus.join('\n'), aide: cleDAide(aidesDeCreation()[0]), niveauDAide: 1,
  };

  /** Le parcours `p` écrit dans le mode courant : le PNJ de carrière le porte, la façon PJ en tire sa fiche, à la
   *  divinité `divinite`, sinon tirée (`brouillonSuiviNeuf`). */
  function auParcours(p: Parcours, espece?: string, divinite?: string): void {
    if (e.mode === 'heros') {
      const sp = espece ?? e.ent.heros?.species.id ?? especesDeCreation()[0].id;
      const parcours = Object.keys(p).length ? p : { [carrieresOuvertes(sp, e.ignorer)[0].id]: 1 };
      try {
        const suivi = brouillonSuiviNeuf(sp, Object.keys(parcours)[0], e.tirage, divinite);
        e.ent = faconPJ(e.ent, suivi, parcours);
        e.brouillon = suivi;
      } catch (err) {
        e.message = `Fiche refusée : ${(err as Error).message}`;
      }
    } else {
      e.ent = auProfil(espece ? dEspece(e.ent, espece) : e.ent, e.ent.creature?.id ?? e.profil, e.mode === 'carriere' ? p : undefined);
    }
  }

  /** Le PNJ ouvert : son entité, son mode, ses notes, sa rencontre et, créé façon PJ, le brouillon que sa fiche suit. */
  function ouvrir(p: PnjGarde): void {
    e.ent = p.entite;
    e.brouillon = p.brouillon && p.entite.heros ? brouillonRepris(p.entite, p.brouillon) : undefined;
    e.ouvert = p.entite.id;
    e.mode = p.entite.heros ? 'heros' : p.entite.carrieres ? 'carriere' : p.entite.statblock ? 'statbloc' : 'profil';
    if (p.entite.creature) e.profil = p.entite.creature.id;
    e.notes = p.notes ?? '';
    e.rencontre = p.rencontre ?? '';
    e.sousTitre = p.sousTitre ?? '';
    e.apparence = p.apparence ?? '';
    e.description = p.description ?? '';
    e.apparenceDansLEncadre = !!p.apparenceDansLEncadre;
    e.notesDansLEncadre = !!p.notesDansLEncadre;
    e.bourseDansLEncadre = !!p.bourseDansLEncadre;
    e.descriptions = p.descriptions ?? DESCRIPTIONS_D_OFFICE;
    e.cadenas = new Set(p.cadenas);
  }

  const enCours = chargerLePnjEnCours();
  if (enCours) {
    ouvrir(enCours);
    if (!e.mes.some((m) => m.entite.id === enCours.entite.id)) e.ouvert = undefined;
  }

  /** Les ids des PNJ gardés. */
  const pris = (): Set<string> => new Set(e.mes.map((m) => m.entite.id));

  /** Le PNJ courant sous un id libre dans Mes PNJ, au tirage suivant. */
  function aUnIdLibre(): void {
    const ids = pris();
    do e.tirage += 1; while (ids.has(`pnj-${e.tirage}`));
    e.ent = aLIdentifiant(e.ent, `pnj-${e.tirage}`);
  }

  /** La divinité du PNJ courant, si la carrière `carriere` l'offre (`divinitesOffertes`) ; si `figee`, seulement celle
   *  que fige son cadenas. MyEdO/game#6622 */
  const diviniteGardee = (carriere: string | undefined, figee: boolean): string | undefined => {
    const dieu = (!figee || e.cadenas.has('dieu')) && e.mode === 'heros' && e.brouillon ? diviniteDuSuivi(e.brouillon) : undefined;
    return dieu !== undefined && carriere !== undefined && divinitesOffertes(carriere).some((d) => d.id === dieu) ? dieu : undefined;
  };

  /** Le PNJ courant à un tirage neuf, d'id libre dans Mes PNJ, sa fiche façon PJ tirée sur sa graine, sa divinité figée
   *  gardée (`diviniteGardee`). */
  function nouveauTirage(): void {
    aUnIdLibre();
    const parcours = parcoursDe(e.ent);
    if (e.mode === 'heros') auParcours(parcours, undefined, diviniteGardee(Object.keys(parcours)[0], true));
  }

  /** Garde le document : Mes PNJ, et les rencontres, une neuve pour chaque rencontre qu'un PNJ nomme sans elle
   *  (`avecLesRencontresDe`) ; faux, dit, si le stockage est indisponible. MyEdO/game#6549 */
  function enregistrer(): boolean {
    e.rencontres = avecLesRencontresDe(e.mes, e.rencontres);
    if (garderMesPnj(e.mes, e.rencontres)) return true;
    e.message = 'Le stockage du navigateur est indisponible : exportez vos PNJ pour les garder.';
    return false;
  }

  /** Garde `pnj` dans Mes PNJ, chacun remplaçant le gardé de même id. */
  function garder(pnj: readonly PnjGarde[]): void {
    for (const p of pnj) {
      const i = e.mes.findIndex((m) => m.entite.id === p.entite.id);
      if (i < 0) e.mes.push(p);
      else e.mes[i] = p;
    }
    e.choisis.clear();
    enregistrer();
  }

  /** L'enveloppe du PNJ courant. */
  const courant = (): PnjGarde => ({
    entite: e.ent, ...(e.notes ? { notes: e.notes } : {}), ...(e.rencontre ? { rencontre: e.rencontre } : {}),
    ...(e.sousTitre ? { sousTitre: e.sousTitre } : {}), ...(e.apparence ? { apparence: e.apparence } : {}), ...(e.description ? { description: e.description } : {}),
    ...(e.apparenceDansLEncadre ? { apparenceDansLEncadre: true } : {}), ...(e.notesDansLEncadre ? { notesDansLEncadre: true } : {}),
    ...(e.bourseDansLEncadre ? { bourseDansLEncadre: true } : {}),
    ...(e.descriptions === DESCRIPTIONS_D_OFFICE ? {} : { descriptions: e.descriptions }), ...(e.cadenas.size ? { cadenas: CADENAS.filter((k) => e.cadenas.has(k)) } : {}),
    ...(brouillonSuivi() ? { brouillon: choixDuBrouillon(brouillonSuivi()!) } : {}),
  });
  /** Ce que l'encadré de `p` imprime autour de sa fiche. */
  const habillageDe = (p: PnjGarde): Habillage => ({
    sousTitre: p.sousTitre || sousTitreDOffice(p.entite),
    ...(p.description ? { description: p.description } : {}),
    ...(p.apparenceDansLEncadre && p.apparence ? { apparence: p.apparence } : {}), ...(p.notesDansLEncadre && p.notes ? { notes: p.notes } : {}),
    ...(p.bourseDansLEncadre ? { bourse: true } : {}), ...(p.descriptions ? { descriptions: p.descriptions } : {}),
  });
  /** Ce que l'encadré de `p`, de fiche `f`, lit hors de la fiche du noyau. MyEdO/game#5817 */
  const complementsDe = (p: PnjGarde, f: FicheDuPorteur): Complements => {
    const b = bonusDEndurance(p.entite);
    const valeur = valeurDuPersonnage(p.entite);
    return {
      lire: termeDuCodex, ...(b === undefined ? {} : { bonusDEndurance: b }), ...(valeur === undefined ? {} : { valeur }), armures: piecesDArmure(f.possessions),
      listesDeSorts: sortsDuPersonnage(p.entite).listes.map((l) => ({ libelle: l.libelle, ids: l.connus })),
    };
  };
  /** Les PNJ choisis dans Mes PNJ, dans leur ordre. */
  const selection = (): PnjGarde[] => [...e.choisis].sort((a, b) => a - b).map((i) => e.mes[i]);
  /** Les fiches de `pnj` que le noyau rend. */
  const fichesDe = (pnj: readonly PnjGarde[]) => pnj.flatMap((p) => {
    const r = ficheDuPersonnage(p.entite);
    return 'fiche' in r ? [{ fiche: r.fiche, habillage: habillageDe(p), complements: complementsDe(p, r.fiche) }] : [];
  });
  /** L'encadré de `p` : la fiche que rend le noyau, ou ses fautes. */
  const encadreDe = (p: PnjGarde): string => {
    const r = ficheDuPersonnage(p.entite);
    return 'fiche' in r ? ficheEnHtml(r.fiche, habillageDe(p), complementsDe(p, r.fiche)) : fautes(r.fautes);
  };

  /** Le cadenas du champ `k` : figé, « PNJ au hasard » ne le tire pas (MyEdO/game#5817). */
  const cadenas = (k: Cadenas): string => {
    const fige = e.cadenas.has(k);
    return `<button type="button" class="cadenas${fige ? ' fige' : ''}" data-a="cadenas" data-k="${k}" aria-pressed="${fige}" aria-label="Figer ${esc(TITRES_DES_CADENAS[k])} au hasard" data-bulle="${fige ? 'Figé' : 'Libre'} au hasard : ${esc(TITRES_DES_CADENAS[k])}">${picto(VERROU, 16)}</button>`;
  };
  /** Le champ `html` et le cadenas `k` à sa droite. */
  const avecCadenas = (html: string, k: Cadenas): string => `<div class="avec-cadenas">${html}${cadenas(k)}</div>`;

  /** Le champ du Dieu (Béni, Invocation) : hors de la façon PJ, tout dieu (`dieux`, `auDieu`) ou `aucun` ; façon PJ, le
   *  dieu du brouillon suivi (`diviniteDuSuivi`) parmi ceux de sa carrière (`divinitesOffertes`), à cadenas, aucun champ
   *  si elle n'en offre pas. MyEdO/game#5816 ; MyEdO/game#6622 */
  function champDuDieu(aucun: Choix): string {
    if (e.mode !== 'heros') return choix('Dieu (Béni, Invocation)', 'data-a="dieu"', arbre([aucun, ...dieux()]), dieuDuPersonnage(e.ent) || AUCUN);
    const carriere = Object.keys(parcoursDe(e.ent))[0];
    const offerts = carriere ? divinitesOffertes(carriere) : [];
    return offerts.length && e.brouillon ? avecCadenas(choix('Dieu (Béni, Invocation)', 'data-a="dieu"', arbre(offerts), diviniteDuSuivi(e.brouillon) ?? ''), 'dieu') : '';
  }

  /** Ce que montre l'onglet `onglet` de la saisie : hors de l'encadré, la base du PNJ en tête, ses segments et la
   *  glose de celle choisie, puis les blocs de l'onglet. MyEdO/game#6541 */
  function saisie(onglet: Onglet): string {
    if (onglet === 'encadre') return '';
    const gloseDeLaBase = MODES.find(([k]) => k === e.mode)![2];
    return `<div class="base-du-pnj">${segments(MODES.map(([k, n]) => [k, esc(n)] as const), e.mode, 'data-a="mode"')}${glose({ texte: esc(gloseDeLaBase) })}</div>${blocsDeLOnglet(onglet)}`;
  }

  /** Les blocs de l'onglet `onglet` de la saisie, chacun ceux de la base du PNJ seulement (MyEdO/game#5815,
   *  MyEdO/game#6541). */
  function blocsDeLOnglet(onglet: Exclude<Onglet, 'encadre'>): string {
    const ent = e.ent;
    const sb = ent.statblock;
    switch (onglet) {
      case 'base': {
        const corps: string[] = [];
        if (e.mode !== 'heros') {
          corps.push(avecCadenas(choix('Profil du bestiaire', 'data-a="profil" data-codex="creatures"', arbreDesProfils(), ent.creature?.id ?? (ent.statblock ? AUCUN_PROFIL : e.profil)), 'profil'));
          const accroche = ent.creature && accrocheDuProfil(ent.creature.id);
          if (accroche) corps.push(`<p class="accroche" title="${esc(accroche)}">${esc(coupeAuMot(accroche, LONGUEUR_DE_L_ACCROCHE))}</p>`);
        }
        const espece = e.mode === 'heros' ? ent.heros?.species.id : especeDuPersonnage(ent);
        if (e.mode === 'carriere') {
          const especes = especesDuProfil(ent);
          corps.push(especes.length ? choix('Espèce', 'data-a="espece" data-codex="especes"', arbre(especes), espece) : `<p class="message">Ce profil ne désigne aucune espèce du catalogue : ses carrières s’ouvrent en ignorant les restrictions de race.</p>`);
        }
        if (e.mode === 'heros') corps.push(avecCadenas(choix('Espèce', 'data-a="espece" data-codex="especes"', arbre(especesDeCreation()), espece), 'profil'));
        if (e.mode === 'carriere' || e.mode === 'heros') {
          const deLaRace = new Set(carrieresOuvertes(espece, false).map((o) => o.id));
          const ouvertes = carrieresOuvertes(espece, e.ignorer).map((o) => (deLaRace.has(o.id) ? o : { ...o, label: `${o.label} (hors race)` }));
          const etapes = Object.entries(parcoursDe(ent));
          const lignes = etapes.map(([id, niveau], rang) => `<div class="carriere" data-rang="${rang}">${
            choix(rang ? 'Carrière suivante' : 'Carrière', 'data-a="carriere" data-codex="careers"', arbre(ouvertes.some((o) => o.id === id) ? ouvertes : [{ id, label: libelleDe('careers', id) }, ...ouvertes], parGroupe('careers')), id)
          }${choix('Niveau', `data-a="niveau" data-carriere-du-niveau="${esc(id)}"`, arbre(niveauxDeLaCarriere(id).map((n) => ({ id: String(n.niveau), label: `${n.niveau} · ${n.label}` }))), String(niveau))}${
            rang === etapes.length - 1 ? `<span class="cadenas-de-carriere">${cadenas('carriere')}${cadenas('classe')}${cadenas('niveau')}</span>` : ''}${rang ? plaque('Retirer', 'data-a="retirerCarriere"', { taille: 'petite' }) : ''}</div>`);
          corps.push(coche('Ignorer les restrictions de race', 'data-a="ignorer"', e.ignorer), ...lignes, plaque('Ajouter une carrière suivante', 'data-a="ajouterCarriere"', { taille: 'petite', fermee: !ouvertes.length }));
          if (e.mode === 'carriere') corps.push(`<div class="talents-de-carriere"><span class="rubrique">Talents de carrière</span>${segments([['un', '1 par niveau'], ['tous', 'Tous']], talentsDeCarriereDe(ent), 'data-a="talentsDeCarriere"')}</div>`);
          if (e.mode === 'heros') corps.push(plaque('Tirer une autre fiche', 'data-a="retirer"', { taille: 'petite' }));
        }
        return [bloc(TITRES_DU_BLOC_DE_BASE[e.mode], corps), recapitulatif(), aides(), gabarits()].join('');
      }
      case 'identite': return bloc('Identité', [
        `<div class="nom-et-tirage">${champ('Nom', 'data-a="nom"', { valeur: ent.label ?? '', attente: nomDe(ent) })}${plaque('Tirer', 'data-a="tirerNom"', { taille: 'petite' })}${cadenas('nom')}</div>`,
        `<div class="genre"><span class="rubrique">Genre</span>${segments([['M', 'Homme'], ['F', 'Femme']], ent.appearance?.sex ?? '', 'data-a="sexe"')}${cadenas('genre')}</div>`,
        peuple(),
        champ('Sous-titre', 'data-a="sousTitre"', { valeur: e.sousTitre, attente: sousTitreDOffice(ent) }),
        `<div class="nom-et-tirage">${champ('Apparence', 'data-a="apparence"', { valeur: e.apparence, attente: 'Âge, taille, yeux, cheveux' })}${plaque('Tirer', 'data-a="tirerApparence"', { taille: 'petite' })}</div>`,
        coche('Apparence dans l’encadré', 'data-a="apparenceDansLEncadre"', e.apparenceDansLEncadre),
        champ('Description d’accroche', 'data-a="description"', { valeur: e.description, nature: 'lignes' }),
        champ('Notes du MJ', 'data-a="notes"', { valeur: e.notes, nature: 'lignes' }), coche('Notes dans l’encadré', 'data-a="notesDansLEncadre"', e.notesDansLEncadre),
        champ('Rencontre', 'data-a="rencontre"', { valeur: e.rencontre, attente: ATTENTE_DE_LA_RENCONTRE }),
      ]);
      case 'caracteristiques': return [
        grille(),
        e.mode !== 'heros' ? bloc('Variation', [`<div class="barre">${plaque('Varier au hasard', 'data-a="varier"', { taille: 'petite', fermee: ficheDIndividuNomme(ent), titre: ficheDIndividuNomme(ent) ? esc(t('ecran.editeur.combat.tirageDuNomme')) : '' })}${plaque('Revenir au profil du livre', 'data-a="revenir"', { taille: 'petite', fermee: !ent.combat?.randomChars })}</div>`]) : '',
        competencesDEspeceDuPJ(),
        sb ? sorteDuStatbloc(sb, SORTES_DU_STATBLOC[0]) : competences(),
      ].join('');
      case 'talents': return [
        ...(sb ? [sorteDuStatbloc(sb, SORTES_DU_STATBLOC[1])] : [talents()]),
        talentsDEspeceDuPJ(),
        talentsDeCarriere(),
        sb ? sorteDuStatbloc(sb, SORTES_DU_STATBLOC[2]) : traits(),
        liste('Mutations', 'mutation', 'mutations', ent.mutations ?? [], mutationsDuCatalogue(), parGroupe('mutations'), (id) => esc(libelleDe('mutations', id))),
      ].join('');
      case 'equipement': return [possessions(), bourse()].join('');
      case 'magie': return magie();
    }
  }

  /** Les entrées de la sorte `sorte` du statbloc `sb`, chacune retirable et ses champs saisis, et la liste qui en ajoute
   *  une. */
  function sorteDuStatbloc(sb: Statbloc, [sorte, titreDeLaSorte, champs]: (typeof SORTES_DU_STATBLOC)[number]): string {
    const offerts: Record<SorteDuStatbloc, Choix[]> = { skills: competencesDuCatalogue(), talents: talentsDuCatalogue(), traits: traitsDuCatalogue() };
    const lignes = entreesDu(sb, sorte).map((x, rang) => `<div class="entree-du-statbloc" data-sorte="${sorte}" data-rang="${rang}"><span>${esc(libelleDe(sorte, String(x.id)))}</span>${champs.map(([cle, libelle, nature]) => {
      const v = x[cle];
      return champ(esc(libelle), `data-a="champDuStatbloc" data-champ="${cle}"${nature === 'nombre' && v !== undefined && typeof v !== 'number' ? ' disabled' : ''}`, { valeur: typeof v === 'number' || typeof v === 'string' ? String(v) : '', nature });
    }).join('')}${plaque('Retirer', 'data-a="retirerDuStatbloc"', { taille: 'petite' })}</div>`).join('');
    return `<section class="bloc statbloc" data-sorte="${sorte}">${rubrique({ texte: esc(titreDeLaSorte) })}${lignes}${
      choix('', `data-a="ajouterAuStatbloc" data-sorte="${sorte}" data-codex="${sorte}"`, arbre(offerts[sorte]), '', `Ajouter : ${titreDeLaSorte.toLowerCase()}`)}</section>`;
  }

  /** La grille des Caractéristiques du PNJ (`grilleDuPersonnage`) : Profil, Augm., Modif., Total sur M, chaque
   *  Caractéristique (son nom au survol, « * » si sa carrière la fait progresser) et B ; le profil saisi d'un statbloc,
   *  les augmentations saisies d'un PNJ façon PJ ; ses Blessures calculées ou saisies. MyEdO/game#5815 */
  function grille(): string {
    const g = grilleDuPersonnage(e.ent);
    if (!g) return '';
    const sb = e.ent.statblock;
    const nombre = (attrs: string, v: number | undefined) => champ('', attrs, { valeur: v === undefined ? '' : String(v), nature: 'nombre' });
    const signe = (n: number) => (n ? avecSigne(n) : '');
    /** Chaque colonne de la grille : son en-tête, puis ses cellules Profil, Augm., Modif. et Total. */
    const colonnes: [string, string[]][] = [
      [`<th title="Mouvement">${esc(abrege('M'))}</th>`, [sb ? nombre('data-a="car" data-k="M"', sb.char.M) : '', '', '', String(g.mouvement)]],
      ...g.caracteristiques.map((x): [string, string[]] => [`<th title="${esc(x.libelle)}${x.deCarriere ? ' (de carrière)' : ''}">${esc(x.abrege)}${x.deCarriere ? '*' : ''}</th>`, [
        sb ? nombre(`data-a="car" data-k="${x.cle}"`, sb.char[x.cle]) : String(x.profil),
        sb ? signe(x.augm) : nombre(`data-a="augmCar" data-k="${x.cle}"`, x.augm), signe(x.modif), String(x.total)]]),
      [`<th title="Blessures">${esc(abrege('B'))}</th>`, [sb && sb.char.B !== undefined ? nombre('data-a="car" data-k="B"', sb.char.B) : '', '', '', String(g.blessures)]],
    ];
    const tableDe = (cols: typeof colonnes) => `<table class="grille-des-caracteristiques"><tr><th></th>${cols.map(([th]) => th).join('')}</tr>${
      ['Profil', 'Augm.', 'Modif.', 'Total'].map((titreDeLaRangee, r) => `<tr><th scope="row">${titreDeLaRangee}</th>${cols.map(([, cellules]) => `<td>${cellules[r]}</td>`).join('')}</tr>`).join('')}</table>`;
    const moitie = Math.ceil(colonnes.length / 2);
    const table = `<div class="grilles">${tableDe(colonnes.slice(0, moitie))}${tableDe(colonnes.slice(moitie))}</div>`;
    const sources = sourcesDesModificateurs(e.ent).map((x) => `${x.source} (${x.abrege} ${signe(x.valeur)})`);
    const modif = sources.length ? `<p class="sources-des-modif">Modif. : ${esc(sources.join(', '))}</p>` : '';
    const blessures = sb ? coche('Blessures calculées', 'data-a="blessuresCalculees"', sb.char.B === undefined) : glose({ texte: 'Blessures calculées par le noyau sur le profil.' });
    return `<section class="bloc grille" data-rafraichir="grille">${rubrique({ texte: 'Caractéristiques' })}${table}${modif}${blessures}</section>`;
  }

  /** La clé d'une Compétence ou d'un Talent dans ses attributs : son id, sa Spécialisation après « | ». */
  const cleDeRef = (r: { id: string; spec?: string }) => esc(refKey(r.id, r.spec));

  /** Les Compétences de la fiche du PNJ hors statbloc (`competencesDuPersonnage`) : chacune, « * » si sa carrière
   *  l'offre, sa Caractéristique, ses Augm. saisies, son Total, retirable si l'auteur l'écrit ; la liste qui en ajoute
   *  une. MyEdO/game#5815 */
  function competences(): string {
    const lignes = competencesDuPersonnage(e.ent).map((x) => `<div class="competence">${`<span>${nomSpecialise('skills', x)}${x.deCarriere ? '<b title="De carrière">*</b>' : ''}</span>`}<span class="carac">${esc(charAbr(x.caracteristique))}</span>${
      champ('', `data-a="augmComp" data-k="${cleDeRef(x)}" aria-label="Augm. ${esc(x.libelle)}"`, { valeur: String(x.augm), nature: 'nombre' })}<span class="total">${x.valeur}</span>${
      x.deLAuteur ? plaque('Retirer', `data-a="retirerComp" data-k="${cleDeRef(x)}"`, { taille: 'petite' }) : '<span></span>'}</div>`).join('');
    return `<section class="bloc competences-du-pnj" data-rafraichir="competences">${rubrique({ texte: 'Compétences' })}<div class="competence entete"><span>Compétence</span><span>Carac.</span><span>Augm.</span><span>Total</span><span></span></div>${lignes}${
      ajout('skills', 'data-a="ajouterComp" data-codex="skills"', competencesDuCatalogue(), 'Ajouter : compétences')}</section>`;
  }

  /** La liste qui ajoute une Compétence ou un Talent (`sorte`) de `offerts` ; celui qui y est choisi et prend une
   *  spécialisation l'attend dans la liste de ses spécialisations connues, une autre saisissable (`specialisationsDe`).
   *  MyEdO/game#5815 */
  function ajout(sorte: 'skills' | 'talents', attrs: string, offerts: readonly Choix[], attente: string): string {
    const attendu = e.aSpecialiser?.sorte === sorte ? e.aSpecialiser.id : undefined;
    return `${choix('', attrs, arbre(offerts), attendu ?? '', attente)}${attendu === undefined ? '' : listeAChoisir(arbre(specialisationsDe(sorte, attendu)!), '', `data-a="specialiserLAjout" data-sorte="${sorte}"`, { coche: COCHE, attente: 'Spécialisation', libre: true })}`;
  }

  /** Le nom de la Compétence ou du Talent `x` de la fiche : celui qu'écrit son auteur et qui prend une spécialisation,
   *  son nom et la liste de ses spécialisations connues, une autre saisissable (`specialisationsDe`) ; sinon son
   *  libellé. MyEdO/game#5815 */
  function nomSpecialise(sorte: 'skills' | 'talents', x: { id: string; spec?: string; libelle: string; deLAuteur: boolean }): string {
    const specs = x.deLAuteur ? specialisationsDe(sorte, x.id) : undefined;
    if (!specs) return esc(x.libelle);
    return `${esc(libelleDe(sorte, x.id))} ${listeAChoisir(arbre(specs), x.spec ?? '', `data-a="specialisation" data-sorte="${sorte}" data-ref="${cleDeRef(x)}"`, { coche: COCHE, attente: 'À préciser', libre: true })}`;
  }

  /** Les Talents de la fiche du PNJ hors statbloc (`talentsDuPersonnage`) : chacun, son rang, saisi si l'auteur ou son
   *  profil l'écrit, sur son maximum, rouge s'il le dépasse, retirable si l'auteur l'écrit ; la liste qui en ajoute un.
   *  MyEdO/game#5815 */
  function talents(): string {
    const lignes = talentsDuPersonnage(e.ent).map((x) => `<div class="talent"><span>${nomSpecialise('talents', x)}</span>${
      x.rangEditable ? champ('', `data-a="rangTalent" data-k="${cleDeRef(x)}" aria-label="Rang ${esc(x.libelle)}"`, { valeur: String(x.rang), nature: 'nombre' }) : `<span class="rang">${x.rang}</span>`
    }<span class="max${x.max !== null && x.rang > x.max ? ' depasse' : ''}">${x.max === null ? '' : `/ ${x.max}`}</span>${x.deLAuteur ? plaque('Retirer', `data-a="retirerTalent" data-k="${cleDeRef(x)}"`, { taille: 'petite' }) : '<span></span>'}</div>`).join('');
    return `<section class="bloc talents-du-pnj">${rubrique({ texte: 'Talents' })}${lignes || '<p class="message">Aucun Talent.</p>'}${
      ajout('talents', 'data-a="ajouterTalent" data-codex="talents"', talentsDuCatalogue(), 'Ajouter : talents')}</section>`;
  }

  /** Les Traits que l'auteur pose sur le profil du PNJ (`traitsDAuteur`), chacun sa Précision, son Indice, retirable ;
   *  la liste qui en ajoute un ; les puces de ses Traits facultatifs et des Traits standard (`traitsAProposer`). Un PNJ
   *  façon PJ n'en porte pas. MyEdO/game#5815, MyEdO/game#6541 */
  function traits(): string {
    if (e.ent.heros) return '';
    const lignes = traitsDAuteur(e.ent).map((x) => `<div class="trait" data-rang="${x.rang}"><span>${esc(x.libelle)}</span>${
      champ('', `data-a="champDuTrait" data-champ="arg" aria-label="Précision ${esc(x.libelle)}"`, { valeur: x.arg ?? '', attente: 'Précision' })}${
      champ('', `data-a="champDuTrait" data-champ="value" aria-label="Indice ${esc(x.libelle)}"`, { valeur: x.value ?? '', attente: 'Indice' })}${
      plaque('Retirer', 'data-a="retirerTrait"', { taille: 'petite' })}</div>`).join('');
    const { facultatifs, standard } = traitsAProposer(e.ent);
    const puces = (titreDesPuces: string, liste: string[]) => (liste.length ? `<div class="niveau-de-carriere"><span class="rubrique">${titreDesPuces}</span><div class="puces">${liste.join('')}</div></div>` : '');
    return `<section class="bloc traits-du-pnj">${rubrique({ texte: 'Traits ajoutés au profil' })}${lignes}${
      choix('', 'data-a="ajouterTrait" data-codex="traits"', arbre(traitsDuCatalogue()), '', 'Ajouter : traits')}${
      puces('Facultatifs', facultatifs.map((x, i) => plaque(esc(`+ ${x.libelle}`), `data-a="traitFacultatif" data-i="${i}"`, { taille: 'petite' })))}${
      puces('Standard', standard.map((x) => plaque(esc(`+ ${x.label}`), `data-a="traitStandard" data-k="${esc(x.id)}"`, { taille: 'petite' })))}</section>`;
  }

  /** Les talents de carrière que le PNJ ne tient pas, par carrière et Niveau (`talentsDeCarriereNonPris`), chacun une
   *  puce qui le prend, son maximum dit. MyEdO/game#5815 */
  function talentsDeCarriere(): string {
    if (e.mode !== 'carriere' && e.mode !== 'heros') return '';
    const niveaux = talentsDeCarriereNonPris(e.ent).filter((n) => n.talents.length);
    if (!niveaux.length) return '';
    return `<section class="bloc talents-de-carriere">${rubrique({ texte: 'Talents de carrière non pris' })}${niveaux.map((n) => `<div class="niveau-de-carriere"><span class="rubrique">${esc(`${libelleDe('careers', n.carriere)} ${n.niveau}. ${n.libelle}`)}</span><div class="puces">${
      n.talents.map((x) => plaque(esc(`+ ${x.libelle}${x.max === null ? '' : ` · max ${x.max}`}`), `data-a="talentDeCarriere" data-carriere="${esc(n.carriere)}" data-k="${esc(x.cle)}"`, { taille: 'petite' })).join('')
    }</div></div>`).join('')}</section>`;
  }

  /** Le récapitulatif de ce que donne au PNJ chaque carrière de son parcours, Niveau par Niveau jusqu'à celui atteint,
   *  et chaque aide de création appliquée à son statbloc, avec leurs sources (`ficheDuCodex`, `ficheDeLAide`).
   *  MyEdO/game#5815 */
  function recapitulatif(): string {
    const carrieres = Object.entries(parcoursDe(e.ent)).map(([id, niveau]) => ficheDuCodex('careers', id, Array.from({ length: niveau }, (_, k) => k + 1)));
    const appliquees = Object.entries(e.aides?.choisies ?? {}).flatMap(([sorte, c]) => aidesDeCreation().filter((a) => a.sorte === sorte && a.id === c.id).map(ficheDeLAide));
    const fiches = [...carrieres, ...appliquees];
    return fiches.length ? `<details class="bloc recapitulatif"><summary>${rubrique({ texte: 'Récapitulatif' })}</summary>${fiches.join('')}</details>` : '';
  }

  /** Le peuple d'un PNJ de profil ou de statbloc, dont il tire son nom et son apparence (`appearance.species`) : un de
   *  ceux de l'espèce de son profil, ou de toute espèce de création s'il n'en désigne aucune. MyEdO/game#5815 */
  function peuple(): string {
    if (e.mode !== 'profil' && e.mode !== 'statbloc') return '';
    const duProfil = especesDuProfil(e.ent);
    return choix('Peuple', 'data-a="peuple" data-codex="especes"', arbre(duProfil.length ? duProfil : especesDeCreation()), especeDuPersonnage(e.ent) ?? '');
  }

  /** Le brouillon du PNJ créé façon PJ que sa fiche suit encore, `undefined` hors façon PJ. */
  const brouillonSuivi = (): BrouillonSuivi | undefined => (e.mode === 'heros' && e.ent.heros ? e.brouillon : undefined);

  /** Les Compétences d'espèce d'un PNJ créé façon PJ (`competencesDEspece`) : chacune une puce à son palier, que la
   *  presser passe au suivant (0, +5, +3), et le compte des paliers. MyEdO/game#5815 */
  function competencesDEspeceDuPJ(): string {
    const suivi = brouillonSuivi();
    if (!suivi) return '';
    const liste = competencesDEspece(suivi.brouillon);
    const compte = [5, 3].map((n) => `${liste.filter((x) => x.palier === n).length}×+${n}`).join(', ');
    const reste = resteARepartir(suivi);
    return `<section class="bloc competences-d-espece">${rubrique({ texte: `Compétences d’espèce · ${compte}` })}<div class="puces">${
      liste.map((x, i) => plaque(esc(`${x.nom}${x.palier ? ` +${x.palier}` : ''}`), `data-a="palierDEspece" data-i="${i}"`, { taille: 'petite', fermee: !x.suivant })).join('')}</div>${
      reste ? `<p class="message">${esc(reste)} La fiche suit la répartition une fois soldée.</p>` : ''}</section>`;
  }

  /** Les Talents d'espèce d'un PNJ créé façon PJ (`talentsDEspece`) : chaque « A ou B » en segments, chaque Talent tiré,
   *  sa relance s'il est un doublon, et « Relancer » qui les tire de nouveau. MyEdO/game#5815 */
  function talentsDEspeceDuPJ(): string {
    const suivi = brouillonSuivi();
    if (!suivi) return '';
    const { auChoix, tires } = talentsDEspece(suivi.brouillon);
    if (!auChoix.length && !tires.length) return '';
    return `<section class="bloc talents-d-espece">${rubrique({ texte: 'Talents d’espèce' })}${
      auChoix.map((c, i) => `<div class="au-choix">${segments(c.options.map((o, k) => [String(k), esc(o.nom)] as const), String(c.options.findIndex((o) => o.choisie)), `data-a="talentDEspece" data-i="${i}"`)}</div>`).join('')}${
      tires.map((x, i) => `<div class="tire"><span>${esc(x.nom)}</span>${x.relance ? plaque('Relancer le doublon', `data-a="doublonDEspece" data-i="${i}"`, { taille: 'petite' }) : ''}</div>`).join('')}${
      tires.length ? plaque('Relancer', 'data-a="relancerLesTalentsDEspece"', { taille: 'petite' }) : ''}</section>`;
  }

  /** Les aides de création d'une fiche de profil (`ficheDeProfil`) : leur liste, le Niveau d'un modèle, le bouton qui
   *  l'applique. MyEdO/game#6541 */
  function aides(): string {
    if (!ficheDeProfil(e.ent)) return '';
    const toutes = aidesDeCreation();
    const choisie = toutes.find((a) => cleDAide(a) === e.aide);
    return `<section class="bloc aides">${rubrique({ texte: 'Aides de création' })}<div class="barre">${
      choix('', 'data-a="aide"', arbre(toutes.map((a) => ({ id: cleDAide(a), label: a.label })), (id) => [SORTES_D_AIDES[id.split(':')[0] as Aide['sorte']]]), e.aide)}${
      choisie?.sorte === 'modele' ? choix('Niveau', 'data-a="niveauDAide"', arbre([1, 2, 3, 4].map((n) => ({ id: String(n), label: String(n) }))), String(e.niveauDAide)) : ''
    }${plaque('Appliquer', 'data-a="appliquerAide"', { taille: 'petite' })}</div></section>`;
  }

  /** Les gabarits de créature d'une fiche de profil (`ficheDeProfil`, `gabaritsDuPersonnage`) : chacun son nom, ses
   *  choix et « Retirer » ; la liste qui en applique un de plus (`gabaritsOfferts`). CRB 113 ; MyEdO/game#6005,
   *  MyEdO/game#6541 */
  function gabarits(): string {
    if (!ficheDeProfil(e.ent)) return '';
    const offerts = gabaritsOfferts(e.ent);
    return `<section class="bloc gabarits">${rubrique({ texte: 'Gabarits de créature' })}${gabaritsDuPersonnage(e.ent).map((g) => `<div class="gabarit" data-rang="${g.rang}"><span class="rubrique">${esc(g.libelle)}</span>${
      g.choix.map((c) => choix(c.libelle, `data-a="choixDuGabarit" data-cle="${esc(c.cle)}"`, arbre(c.valeurs), c.valeur)).join('')}${
      plaque('Retirer', 'data-a="retirerGabarit"', { taille: 'petite' })}</div>`).join('')}${
      choix('', 'data-a="ajouterGabarit"', arbre(offerts, (id) => [offerts.find((o) => o.id === id)?.group]), undefined, 'Appliquer un gabarit')}</section>`;
  }

  /** Les possessions de la fiche du PNJ (`possessionsDuPersonnage`) en tableaux par Catégorie du Compendium, chacun sous
   *  son en-tête et ses colonnes (`COLONNES_DES_POSSESSIONS`), les objets hors catalogue à part : chacune sa Qté saisie,
   *  retirable si l'auteur l'écrit ; la liste en cascade qui en ajoute une, du catalogue ou libre. MyEdO/game#5816 */
  function possessions(): string {
    const tables = new Map<string, PossessionDuPersonnage[]>();
    for (const p of possessionsDuPersonnage(e.ent)) {
      const categorie = p.id ? parSousTitre('trappings')(p.id)[0] ?? AUTRES_OBJETS : AUTRES_OBJETS;
      tables.set(categorie, [...(tables.get(categorie) ?? []), p]);
    }
    const ordre = [...Object.keys(COLONNES_DES_POSSESSIONS), AUTRES_OBJETS];
    const rangees = [...tables].sort(([a], [b]) => (ordre.indexOf(a) + 1 || ordre.length) - (ordre.indexOf(b) + 1 || ordre.length)).map(([categorie, liste]) => {
      const colonnes = COLONNES_DES_POSSESSIONS[categorie] ?? ['Enc'];
      const cellule = (p: PossessionDuPersonnage, c: string) => (!p.id ? '' : c === 'Groupe' ? parSousTitre('trappings')(p.id)[1] ?? '' : faitsDuCodex('trappings', p.id)[c] ?? '');
      return `<table class="possessions" data-categorie="${esc(categorie)}"><tr><th>${esc(categorie)}</th>${colonnes.map((c) => `<th>${esc(c === 'Enc' ? 'Enc.' : c)}</th>`).join('')}<th>Qté</th><th></th></tr>${
        liste.map((p) => `<tr class="possession" data-k="${esc(cleDePossession(p))}"><td>${esc(p.libelle)}</td>${colonnes.map((c) => `<td>${esc(cellule(p, c))}</td>`).join('')}<td>${
          champ('', `data-a="qte" data-k="${esc(cleDePossession(p))}" min="1" aria-label="Qté ${esc(p.libelle)}"`, { valeur: String(p.nombre), nature: 'nombre' })}</td><td>${
          p.deLAuteur ? plaque('×', `data-a="retirerPossession" data-k="${esc(cleDePossession(p))}" aria-label="Retirer ${esc(p.libelle)}"`, { taille: 'petite' }) : ''}</td></tr>`).join('')}</table>`;
    }).join('');
    return `<section class="bloc possessions-du-pnj">${rubrique({ texte: 'Possessions' })}${rangees || '<p class="message">Aucune possession.</p>'}${
      listeAChoisir(arbre(possessionsDuCatalogue(), parSousTitre('trappings')), '', 'data-a="ajouterPossession" data-codex="trappings"', { coche: COCHE, attente: 'Ajouter un objet, de la liste ou libre', libre: true })}</section>`;
  }

  /** La bourse du PNJ : la somme que l'auteur y écrit, en couronnes d'or, pistoles d'argent et sous de cuivre, chaque
   *  champ suivi de sa pièce, celle de sa fiche en attente (`bourseDuPersonnage`) ; « Tirer », la somme que tire le noyau
   *  (`bourseTiree`), fermé sans carrière ; et si l'encadré la montre. MyEdO/game#5816 */
  function bourse(): string {
    const { ecrite, fiche } = bourseDuPersonnage(e.ent);
    const refus = refusDeTirerLaBourse(e.ent);
    const champs = SORTES_DE_PIECES.map(([sorte, cle]) => {
      const [abr, nomDeLaPiece] = PIECES_DE_LA_BOURSE[sorte];
      return `<span class="champ-de-piece">${champ('', `data-a="bourse" data-k="${cle}" min="0" aria-label="${esc(nomDeLaPiece)}"`, { valeur: ecrite ? String(ecrite[cle]) : '', attente: String(fiche[cle]), nature: 'nombre' })}${piece(sorte, abr)}</span>`;
    }).join('');
    return `<section class="bloc bourse-du-pnj">${rubrique({ texte: 'Bourse' })}<div class="barre">${champs}${
      // EDO 11 l.44
      plaque('Tirer', 'data-a="tirerBourse"', { taille: 'petite', fermee: !!refus, titre: esc(refus ?? 'La somme que le noyau tire selon le Statut du Niveau de carrière.') })}${
      coche('Dans l’encadré', 'data-a="bourseDansLEncadre"', e.bourseDansLEncadre)}</div></section>`;
  }

  /** La magie du PNJ : son Domaine des Arcanes et son Dieu (`auDomaine`, `auDieu` ; façon PJ, celui du brouillon
   *  suivi parmi ceux de sa carrière, à cadenas, `champDuDieu`), ce qui reste à régler
   *  (`aFaireEnMagie`), ses sorts tenus en tableaux par liste (NI, Portée, Cible, Durée), retirables si l'auteur les
   *  écrit, la réserve dépliable de chaque liste que sa fiche ouvre, sort par sort ou « Tout ajouter », et la liste en
   *  cascade de tout sort (`sortsDuPersonnage`, `sortsEcrits`). MyEdO/game#5816 */
  function magie(): string {
    const aucun = { id: AUCUN, label: 'Aucun' };
    const reglages = `<div class="barre">${choix('Domaine des Arcanes', 'data-a="domaine"', arbre([aucun, ...domainesDesArcanes()]), domaineDuPersonnage(e.ent) || AUCUN)}${
      champDuDieu(aucun)}</div>`;
    const aFaire = aFaireEnMagie(e.ent);
    const ecrits = sortsEcrits(e.ent);
    const { listes, autres } = sortsDuPersonnage(e.ent);
    const tableau = (titreDuTableau: string, ids: readonly string[]) => (ids.length ? `<table class="sorts"><tr><th>${esc(titreDuTableau)}</th>${COLONNES_DES_SORTS.map((c) => `<th>${c}</th>`).join('')}<th></th></tr>${
      ids.map((id) => `<tr class="sort" data-k="${esc(id)}"><td>${esc(libelleDe('spells', id))}</td>${COLONNES_DES_SORTS.map((c) => `<td>${esc(faitsDuCodex('spells', id)[c] ?? '')}</td>`).join('')}<td>${
        ecrits?.includes(id) ? plaque('×', `data-a="retirerSort" data-k="${esc(id)}" aria-label="Retirer ${esc(libelleDe('spells', id))}"`, { taille: 'petite' }) : ''}</td></tr>`).join('')}</table>` : '');
    const tenus = [...listes.map((l) => tableau(l.libelle, l.connus)), tableau('Autres sorts', autres)].join('');
    const ajout = (id: string) => { const ni = faitsDuCodex('spells', id).NI; return plaque(esc(`+ ${libelleDe('spells', id)}${ni ? ` · NI ${ni}` : ''}`), `data-a="ajouterSort" data-k="${esc(id)}"`, { taille: 'petite' }); };
    const reserves = ecrits ? listes.filter((l) => l.reserve.length).map((l) => `<details class="reserve" data-liste="${esc(l.cle)}"${e.reserves.has(l.cle) ? ' open' : ''}><summary>${esc(l.libelle)} <small>${l.reserve.length} à ajouter${l.quota === undefined ? '' : ` · ${l.quota} d’office`}</small></summary><div class="puces">${
      l.reserve.map(ajout).join('')}${plaque('Tout ajouter', `data-a="toutAjouter" data-k="${esc(l.cle)}"`, { taille: 'petite' })}</div></details>`).join('') : '';
    return `<section class="bloc magie-du-pnj">${rubrique({ texte: 'Magie et foi' })}${reglages}${aFaire.length ? `<p class="message a-faire">${esc(`À faire : ${aFaire.join(' ; ')}.`)}</p>` : ''}${
      tenus || '<p class="message">Aucun sort connu.</p>'}${reserves}${ecrits
      ? choix('', 'data-a="ajouterSort" data-codex="spells"', arbre(entreesDuCodex('spells'), parSousTitre('spells')), '', 'Ajouter un sort ou une prière')
      : glose({ texte: 'Ce profil du bestiaire imprime ses sorts : passez-le en Statbloc pour les changer.' })}</section>`;
  }

  /** La liste des `tenus` d'une sorte `sorte` (les mutations), chacun retirable, et la liste qui en ajoute un de
   *  `offerts`, rangés par `chemin`, leurs fiches celles de la catégorie `codex` ; `libelle` : le HTML d'un tenu. */
  function liste(titreDeLaListe: string, sorte: string, codex: CleDuCodex, tenus: readonly string[], offerts: readonly Choix[], chemin: (id: string) => readonly (string | undefined)[], libelle: (id: string) => string): string {
    return `<section class="bloc tenus" data-sorte="${sorte}">${rubrique({ texte: esc(titreDeLaListe) })}${tenus.map((id) => `<div class="tenu" data-id="${esc(id)}"><span>${libelle(id)}</span>${plaque('Retirer', `data-a="retirerTenu" data-sorte="${sorte}" data-id="${esc(id)}"`, { taille: 'petite' })}</div>`).join('')}${
      choix('', `data-a="ajouterTenu" data-sorte="${sorte}" data-codex="${codex}"`, arbre(offerts.filter((o) => !tenus.includes(o.id)), chemin), '', `Ajouter : ${titreDeLaListe.toLowerCase()}`)}</section>`;
  }

  /** Le sous-titre de `p` dans Mes PNJ : le sien, sinon celui d'office. */
  const sousTitreDe = (p: PnjGarde): string => p.sousTitre || sousTitreDOffice(p.entite);
  /** Les noms des rencontres du document, dans l'ordre alphabétique. */
  const rencontres = (): string[] => e.rencontres.map((r) => r.nom).sort((a, b) => a.localeCompare(b));
  /** La liste de Mes PNJ, filtrée par la recherche (nom, sous-titre, rencontre, notes), rangée par rencontre et dans
   *  l'ordre choisi ; chaque rencontre sa case de groupe, chaque PNJ sa case, son nom, son sous-titre, l'aperçu de ses
   *  notes, Ouvrir, Supprimer et sa confirmation. MyEdO/game#5817 */
  function mesPnj(): string {
    const mots = e.recherche.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const groupes = new Map<string, [number, PnjGarde, string][]>();
    e.mes.forEach((p, i) => {
      const n = nomDe(p.entite);
      const texte = [n, sousTitreDe(p), p.rencontre ?? '', p.notes ?? ''].join(' ').toLowerCase();
      if (!mots.every((m) => texte.includes(m))) return;
      const g = p.rencontre ?? '';
      groupes.set(g, [...(groupes.get(g) ?? []), [i, p, n]]);
    });
    const ordre = (x: [number, PnjGarde, string], y: [number, PnjGarde, string]) => (e.tri === 'nom' ? x[2].localeCompare(y[2]) : e.tri === 'carriere' ? sousTitreDe(x[1]).localeCompare(sousTitreDe(y[1])) : x[0] - y[0]);
    return [...groupes].sort(([a], [b]) => (a ? b ? a.localeCompare(b) : -1 : 1)).map(([g, ps]) => {
      const pris = ps.filter(([i]) => e.choisis.has(i)).length;
      return `<section class="rencontre" data-rencontre="${esc(g)}">${coche(g || 'Sans rencontre', `data-a="choisirGroupe" data-rencontre="${esc(g)}"${pris && pris < ps.length ? ' data-partiel' : ''}`, pris === ps.length)}${[...ps].sort(ordre).map(([i, p, n]) => `<div class="garde" data-i="${i}"><div class="qui">${
        coche(n, `data-a="choisir" data-i="${i}"`, e.choisis.has(i))}<small class="sous-titre-du-garde">${esc(sousTitreDe(p))}</small>${p.notes ? `<small class="notes-du-garde">${esc(coupeAuMot(p.notes, 80))}</small>` : ''}</div><div class="gestes">${
        plaque('Ouvrir', `data-a="ouvrir" data-i="${i}"`, { taille: 'petite' })}${e.aSupprimer === i
        ? `${plaque('Confirmer ?', `data-a="confirmerSuppression" data-i="${i}"`, { taille: 'petite', armee: true })}${plaque('Annuler', 'data-a="annulerSuppression"', { taille: 'petite' })}`
        : plaque('Supprimer', `data-a="supprimer" data-i="${i}"`, { taille: 'petite' })}</div></div>`).join('')}</section>`;
    }).join('') || '<p class="message">Aucun PNJ gardé.</p>';
  }

  /** Le dialogue de Mes PNJ : l'avertissement, la recherche et l'ordre, Tout et Aucun, la liste, les gestes sur la
   *  sélection avec son compte, la rencontre où la ranger ou dont la retirer, l'import, l'export, la conversion d'un
   *  export v1. MyEdO/game#5817 */
  function dialogueDeMesPnj(): string {
    const n = e.choisis.size;
    const fermee = { taille: 'petite' as const, fermee: !n };
    return dialogue({
      titre: `Mes PNJ (${e.mes.length})`, fermer: 'data-a="fermerDialogue"',
      corps: [
        glose({ texte: 'Vos PNJ sont gardés dans ce navigateur seulement : exportez-les pour les retrouver ailleurs.' }),
        `<div class="barre">${champ('', 'data-a="recherche"', { valeur: e.recherche, attente: 'Chercher un nom, une carrière, une rencontre, une note' })}${segments(TRIS.map(([k, t]) => [k, esc(t)] as const), e.tri, 'data-a="tri"')}</div>`,
        `<div class="barre">${plaque('Tout', 'data-a="toutChoisir"', { taille: 'petite' })}${plaque('Aucun', 'data-a="aucunChoisir"', { taille: 'petite' })}<span class="compte-de-la-selection">${n} choisi${n > 1 ? 's' : ''}</span></div>`,
        `<div class="liste mes-pnj">${mesPnj()}</div>`,
        `<div class="barre">${plaque(`Imprimer (${n})`, 'data-a="imprimerLaSelection"', fermee)}${plaque(`Copier pour Word (${n})`, 'data-a="copierPourWordLaSelection"', fermee)}${plaque(`Copier le texte (${n})`, 'data-a="copierTexteLaSelection"', fermee)}${plaque(`Exporter (${n})`, 'data-a="exporterLaSelection"', fermee)}</div>`,
        `<div class="barre">${listeAChoisir(arbre(rencontres().map((r) => ({ id: r, label: r }))), e.rangement, 'data-a="rangement"', { coche: COCHE, attente: ATTENTE_DE_LA_RENCONTRE, libre: true })}${plaque(`Ranger (${n})`, 'data-a="ranger"', { taille: 'petite', fermee: !n || !e.rangement.trim() })}${plaque(`Retirer de la rencontre (${n})`, 'data-a="deranger"', fermee)}</div>`,
        `<div class="barre">${plaque('Importer', 'data-a="importerFichier"', { taille: 'petite' })}<input type="file" accept=".json,application/json" data-a="importer" hidden>${plaque('Convertir un export v1', 'data-a="convertirFichier"', { taille: 'petite' })}<input type="file" accept=".json,application/json" data-a="convertir" hidden></div>`,
      ].join(''),
    });
  }

  /** Le dialogue « Garder en troupe » : le Nombre, la Rencontre, « Noms différents », « Profils variés ». MyEdO/game#5817 */
  const dialogueDeLaTroupe = (): string => dialogue({
    titre: 'Garder en troupe', fermer: 'data-a="fermerDialogue"',
    corps: [
      champ('Nombre', 'data-a="troupeNombre" min="2" max="30"', { valeur: String(e.troupe.nombre), nature: 'nombre' }),
      listeAChoisir(arbre(rencontres().map((r) => ({ id: r, label: r }))), e.troupe.rencontre, 'data-a="troupeRencontre"', { libelle: 'Rencontre', coche: COCHE, attente: ATTENTE_DE_LA_RENCONTRE, libre: true }),
      `<div class="barre">${coche('Noms différents', 'data-a="troupeNoms"', e.troupe.nomsDifferents)}${coche('Profils variés', 'data-a="troupeVaries"', e.troupe.varies)}</div>`,
    ].join(''),
    pied: plaque('Garder la troupe', 'data-a="garderLaTroupe"', { armee: true }),
  });

  /** Le dialogue ouvert. */
  function dialogueOuvert(): string {
    const d = e.dialogue;
    if (!d) return '';
    if (d.sorte === 'mesPnj') return dialogueDeMesPnj();
    if (d.sorte === 'rencontres') return dialogueDesRencontres();
    if (d.sorte === 'troupe') return dialogueDeLaTroupe();
    if (d.sorte === 'imprimer') return dialogue({ titre: 'Imprimer', fermer: 'data-a="fermerDialogue"', corps: `<p>${esc(d.texte)}</p>` });
    return dialogue({ titre: 'Fiche', fermer: 'data-a="fermerDialogue"', corps: ficheDuCodex(d.categorie, d.id) || '<p class="message">Aucune fiche au Compendium.</p>' });
  }
  /** Redessine le dialogue ouvert, sa case de groupe partielle à demi cochée. */
  function montrerLeDialogue(): void {
    dialogues.innerHTML = dialogueOuvert();
    for (const c of dialogues.querySelectorAll<HTMLInputElement>('[data-partiel]')) c.indeterminate = true;
  }

  /** La rencontre gardée de nom `nom`. */
  const rencontreDe = (nom: string): RencontreGardee => e.rencontres.find((r) => r.nom === nom)!;
  /** Les membres de la rencontre qu'on lance dans la scène de `r`, aucun tant qu'elle n'en a pas. MyEdO/game#6549 */
  const membresDe = (r: RencontreGardee) => (r.combat === null ? [] : r.scene.encounters.find((enc) => enc.id === r.combat)?.members ?? []);
  /** Pourquoi la rencontre `r` ne se lance pas, `undefined` si elle se lance : chaque camp de la rencontre qu'on lance a
   *  au moins un membre. MyEdO/game#6549 */
  const refusDeLancer = (r: RencontreGardee): string | undefined => {
    const membres = membresDe(r);
    const vides = CAMPS.filter(([camp]) => !membres.some((m) => (m.side === 'allie' ? 'allie' : 'ennemi') === camp)).map(([, titre]) => titre.toLowerCase());
    return vides.length ? `Ajoutez au moins un PNJ ${vides.length === 2 ? 'à chaque camp' : `aux ${vides[0]}`} pour lancer la rencontre.` : undefined;
  };

  /** Le dialogue « Rencontres » : chaque rencontre du document sous son nom et celui de son plateau, ses PNJ rangés et
   *  ses enrôlés comptés, « Ouvrir » et le bilan de son dernier combat ou de sa dernière mesure. Sans rencontre, comment
   *  en faire une. MyEdO/game#6541, MyEdO/game#6546, MyEdO/game#6549 */
  function dialogueDesRencontres(): string {
    const corps = rencontres().map((nom) => {
      const r = rencontreDe(nom);
      const bilan = e.bilans.get(nom);
      const ranges = e.mes.filter((p) => p.rencontre === nom).length;
      return `<section class="une-rencontre" data-rencontre="${esc(nom)}">${rubrique({ texte: esc(nom), note: esc(r.scene.label ?? r.scene.id) })}${
        glose({ texte: esc(`${ranges} PNJ rangé${ranges > 1 ? 's' : ''}, ${membresDe(r).length} enrôlé${membresDe(r).length > 1 ? 's' : ''}`) })}${
        plaque('Ouvrir', `data-a="ouvrirLaRencontre" data-rencontre="${esc(nom)}"`, { taille: 'petite' })}${bilan ? `<p class="message bilan">${esc(bilan)}</p>` : ''}</section>`;
    }).join('');
    return dialogue({
      titre: `Rencontres (${rencontres().length})`, fermer: 'data-a="fermerDialogue"',
      corps: corps || glose({ texte: 'Aucune rencontre : rangez des PNJ sous un nom de rencontre depuis Mes PNJ, ou gardez un PNJ en troupe dans une rencontre.' }),
    });
  }

  /** Le dessin d'un combattant manque à l'éditeur d'une rencontre, qui n'en montre aucun. */
  const DESSINS_DE_L_EDITEUR = dessinsDeLaPage(() => { throw new Error('l’éditeur d’une rencontre ne dessine aucun combattant'); });
  const editeur = composition.querySelector<HTMLElement>('.editeur-de-la-rencontre')!;
  const plateauxAChoisir = composition.querySelector<HTMLElement>('.plateaux-a-choisir')!;
  /** Le jeu de l'éditeur de la scène composée (`monterLEditeurDuPlateau`), et la scène qu'il a rendue en dernier. */
  let jouerDansLaScene: ((jeu: object) => void) | undefined;
  let sceneRendue: Scene | undefined;

  /** La tête de la composition de la rencontre `r` : son nom, le retour à l'atelier, le message ; tant que rien n'y est
   *  enrôlé, le choix de son plateau, l'arène vide ou un plateau des projets ; ses PNJ à poser, le choisi pressé ; Jouer
   *  et Mesurer, ou pourquoi ils ne se lancent pas ; le bilan de son dernier combat ou de sa dernière mesure.
   *  MyEdO/game#6549 */
  function teteDeLaComposition(r: RencontreGardee): string {
    const refus = refusDeLancer(r);
    const bilan = e.bilans.get(r.nom);
    const aPoser = e.mes.flatMap((p, i) => (p.rencontre === r.nom
      ? [plaque(esc(nomDe(p.entite)), `data-a="aPoser" data-i="${i}" aria-pressed="${e.aPoser === i}"`, { taille: 'petite', armee: e.aPoser === i })] : []));
    return `<header class="atelier-tete">${titre({ texte: esc(r.nom), ecran: true })}<div class="gestes">${plaque('Retour à l’atelier', 'data-a="fermerLaRencontre"')}</div></header>${
      e.message ? `<p class="message">${esc(e.message)}</p>` : ''}${
      membresDe(r).length ? '' : bloc('Plateau', [glose({ texte: esc(`${r.scene.label ?? r.scene.id} : se change tant qu’aucun PNJ n’est enrôlé.`) }),
        `<div class="barre">${plaque('Arène vide', 'data-a="areneVide"', { taille: 'petite' })}${plaque('Choisir un plateau', 'data-a="choisirUnPlateau"', { taille: 'petite' })}</div>`])}${
      bloc('PNJ à poser', [aPoser.length ? glose({ texte: 'Choisissez un PNJ, puis une case du plateau : il s’y pose, enrôlé aux ennemis.' }) : glose({ texte: 'Aucun PNJ rangé dans cette rencontre : rangez-en depuis Mes PNJ.' }), `<div class="barre">${aPoser.join('')}</div>`])}${
      bloc('Lancer', [`<div class="barre">${coche('Jouer aussi les ennemis à la main', 'data-a="ennemisALaMain"', e.ennemisALaMain)}${plaque('Jouer', 'data-a="jouer"', { armee: true, fermee: !!refus })}${
        plaque(`Mesurer sur ${COMBATS_MESURES} combats`, 'data-a="mesurer"', { fermee: !!refus })}</div>`,
        refus ? `<p class="message refus-de-lancer">${esc(refus)}</p>` : '', bilan ? `<p class="message bilan">${esc(bilan)}</p>` : ''])}`;
  }
  /** Redessine la tête de la composition, l'éditeur restant en place. */
  const montrerLaComposition = (): void => { composition.querySelector('.tete-de-la-composition')!.innerHTML = teteDeLaComposition(rencontreDe(e.composee!)); };

  /** La scène `s` rendue par l'éditeur à la rencontre composée et gardée au document : la rencontre qu'on lance suivie
   *  quand elle naît ou se renomme ; puis le personnage neuf sélectionné, absent de la scène rendue avant, que la
   *  rencontre qu'on lance ne compte pas, y est enrôlé par la porte (`membre`, une rencontre neuve tant qu'il n'y en a
   *  pas), aux ennemis d'office : un personnage déjà vu n'est jamais réenrôlé. MyEdO/game#6549 */
  function quandLaSceneEstEditee(s: SessionDEdition): void {
    const r = rencontreDe(e.composee!);
    const scene = sceneEditee(s);
    const avant = sceneRendue ?? scene;
    sceneRendue = scene;
    if (r.combat === null || !scene.encounters.some((enc) => enc.id === r.combat)) r.combat = scene.encounters.find((enc) => !avant.encounters.some((a) => a.id === enc.id))?.id ?? null;
    r.scene = scene;
    enregistrer();
    montrerLaComposition();
    const sel = s.sel?.type === 'entity' ? s.sel.id : undefined;
    const neuve = scene.entities.find((x) => x.id === sel && x.kind === 'personnage' && !avant.entities.some((a) => a.id === x.id));
    if (neuve && !membresDe(r).some((m) => m.entityId.id === neuve.id)) jouerDansLaScene!({ edition: { geste: 'membre', patch: { rencontre: r.combat, enrole: true } } });
  }

  /** Monte l'éditeur sur la scène de la rencontre composée (`editionDeLaRencontre`), aux zones de la pose. */
  function monterLaScene(): void {
    const r = rencontreDe(e.composee!);
    sceneRendue = undefined;
    jouerDansLaScene = monterLEditeurDuPlateau(editeur, editionDeLaRencontre(r.nom, r.scene), { zones: ZONES_DE_LA_COMPOSITION, dessins: DESSINS_DE_L_EDITEUR, quandEdite: quandLaSceneEstEditee }).jouer;
  }

  /** Ouvre la rencontre `nom` à sa composition, l'atelier caché. MyEdO/game#6549 */
  function composer(nom: string): void {
    Object.assign(e, { composee: nom, aPoser: undefined, dialogue: undefined });
    montrerLeDialogue();
    vue.hidden = true;
    composition.hidden = false;
    plateauxAChoisir.innerHTML = '';
    monterLaScene();
  }

  /** Ferme la composition, la main rendue à l'atelier, Rencontres rouvert. */
  function fermerLaComposition(): void {
    Object.assign(e, { composee: undefined, aPoser: undefined, dialogue: { sorte: 'rencontres' } });
    jouerDansLaScene = undefined;
    editeur.innerHTML = '';
    plateauxAChoisir.innerHTML = '';
    composition.hidden = true;
    vue.hidden = false;
    montrer();
  }

  /** La scène de la rencontre composée remplacée par `scene`, de rencontre à lancer `combat`, gardée et remontée. */
  function changerDeScene(scene: Scene, combat: string | null): void {
    Object.assign(rencontreDe(e.composee!), { scene, combat });
    plateauxAChoisir.innerHTML = '';
    enregistrer();
    monterLaScene();
  }

  /** Les plateaux des projets (`paquets.json`, lu à ce moment seulement) montés au choix (`monterLesPlateaux`) : le
   *  plateau choisi devient la scène de la rencontre composée, sans rencontre à lancer jusqu'au premier enrôlé. */
  async function choisirUnPlateau(): Promise<void> {
    let paquets: PaquetLu[];
    try {
      const reponse = await fetch('paquets.json');
      if (!reponse.ok) throw new Error(reponse.statusText);
      paquets = await reponse.json() as PaquetLu[];
    } catch (err) {
      e.message = `Les plateaux ne se chargent pas : ${(err as Error).message}`;
      return montrerLaComposition();
    }
    monterLesPlateaux(plateauxAChoisir, plateauxDesProjets(paquets), ({ scene }) => changerDeScene(scene, null));
  }

  /** Ouvre la rencontre composée à une graine tirée (`ouvrirLaRencontre`) et la joue vivante dans l'écran de combat des
   *  pions ; à sa fin, son bilan dit, la partie fermée, la main rendue à sa composition. MyEdO/game#6541, MyEdO/game#6549 */
  function jouer(): void {
    const r = rencontreDe(e.composee!);
    const { partie, recus } = ouvrirLaRencontre(r.scene, r.combat!, tirerUneGraine(), e.ennemisALaMain);
    composition.hidden = true;
    ouvrirLeCombat(combat, {
      partie, recus, dessins: dessinsDeLaPage(() => partie.partie.etat()),
      fin: (issue) => {
        e.bilans.set(r.nom, suiteDeLaRencontre(issue, texteDeLEtat));
        partie.partie.fermer();
        composition.hidden = false;
        montrerLaComposition();
      },
    });
  }

  editeur.addEventListener('click', (ev) => {
    if (e.aPoser === undefined || !(ev.target as Element).closest('.editeur-de-la-rencontre > .plateau')) return;
    const { entite } = e.mes[e.aPoser];
    e.aPoser = undefined;
    jouerDansLaScene!({ edition: { geste: 'coller', entite } });
    montrerLaComposition();
  });

  /** L'encadré du PNJ courant. */
  const encadre = (): string => encadreDe(courant());

  /** Le menu des autres gestes sur le PNJ affiché : copies, impression, troupe (MyEdO/game#5817). */
  const autresGestes = (): string => `<details class="autres-gestes"><summary aria-label="Autres gestes">⋮</summary><div class="menu">${[
    plaque('Copier le texte', 'data-a="copierTexte"'), plaque('Copier en Markdown', 'data-a="copierMarkdown"'), plaque('Copier pour Word / Docs', 'data-a="copierPourWord"'),
    plaque('Imprimer', 'data-a="imprimer"'),
    plaque('Garder en troupe…', 'data-a="troupe"'),
  ].join('')}</div></details>`;

  /** Les descriptions que l'encadré imprime : de quelles sortes, à quelle longueur (MyEdO/game#5817). */
  const optionsDeLEncadre = (): string => `<details class="descriptions-de-l-encadre"${e.optionsOuvertes ? ' open' : ''}><summary>${rubrique({ texte: 'Descriptions dans l’encadré' })}</summary><div class="barre">${
    SORTES_DE_DESCRIPTIONS.map(([k, n]) => coche(n, `data-a="descriptionDe" data-k="${k}"`, e.descriptions.sortes.includes(k))).join('')}${
    segments(LONGUEURS.map(([k, n]) => [k, esc(n)] as const), e.descriptions.longueur, 'data-a="longueur"')}</div></details>`;

  /** La clé du champ ou du bouton `el` de la vue, qui le retrouve après un redessin : sa liste à choisir, ou son geste et
   *  sa place. */
  const cleDeFocus = (el: Element | null): string | undefined => {
    if (!(el instanceof HTMLElement) || !vue.contains(el)) return undefined;
    const rang = el.closest<HTMLElement>('[data-rang]')?.dataset.rang ?? '';
    const listeDuChamp = el.closest<HTMLElement>('.liste-a-choisir');
    if (listeDuChamp) return `liste ${listeDuChamp.dataset.attrs} ${rang}`;
    const { a = '', k = '', champ: c = '', i = '', sorte = '' } = el.dataset;
    return a ? `${a} ${k} ${c} ${i} ${sorte} ${rang}` : undefined;
  };

  /** Redessine la page ; le champ qui tenait le focus le reprend. */
  function montrer(): void {
    const focus = cleDeFocus(document.activeElement);
    vue.innerHTML = `<header class="atelier-tete">${titre({ texte: 'Atelier des PNJ', ecran: true })}<div class="gestes">${
      plaque('Nouveau PNJ', 'data-a="nouveau"')}${plaque('PNJ au hasard', 'data-a="auHasard"')}${plaque(`Mes PNJ (${e.mes.length})`, 'data-a="voirMesPnj"')}${plaque(`Rencontres (${rencontres().length})`, 'data-a="voirRencontres"')}</div></header>
      <p id="toast" class="message" role="status"${e.message ? '' : ' hidden'}>${esc(e.message)}</p><textarea class="repli" hidden readonly></textarea>
      <div class="atelier-corps" data-onglet="${e.onglet}">${
        cadre(saisie(e.onglet), { fond: 'parchemin', classe: 'saisie', tete: onglets(ONGLETS, e.onglet) })
      }<aside class="encadre"><div class="gestes">${plaque('Garder', 'data-a="garder"', { armee: true })}${autresGestes()}</div>${
        cadre(`<div class="fiche">${encadre()}</div>`, { fond: 'parchemin', classe: 'encadre-du-pnj' })}${optionsDeLEncadre()}</aside></div>`;
    montrerLeDialogue();
    garderLePnjEnCours(courant());
    if (!focus) return;
    const el = [...vue.querySelectorAll<HTMLElement>('[data-a], [data-filtre]')].find((x) => cleDeFocus(x) === focus);
    (el?.closest('.liste-a-choisir')?.querySelector<HTMLElement>('[data-filtre]') ?? el)?.focus({ preventScroll: true });
  }

  /** Redessine l'encadré, les blocs de la saisie à valeurs calculées et le message, le reste de la saisie restant en
   *  place ; le champ qui tenait le focus dans un bloc redessiné le reprend. */
  function montrerLEncadre(): void {
    racine.querySelector('.atelier-corps .fiche')!.innerHTML = encadre();
    const focus = cleDeFocus(document.activeElement);
    const blocs: Record<string, () => string> = { grille, competences };
    for (const el of vue.querySelectorAll<HTMLElement>('[data-rafraichir]')) el.outerHTML = blocs[el.dataset.rafraichir!]();
    if (focus) [...vue.querySelectorAll<HTMLElement>('[data-rafraichir] [data-a]')].find((x) => cleDeFocus(x) === focus)?.focus({ preventScroll: true });
    dire(e.message);
    garderLePnjEnCours(courant());
  }

  /** Copie `texte` au presse-papiers, sinon le sélectionne dans le champ de repli. */
  function copier(texte: string, ok: string): void {
    const repli = () => {
      const t = racine.querySelector<HTMLTextAreaElement>('.repli')!;
      t.hidden = false;
      t.value = texte;
      t.select();
      dire('Copie refusée par ce navigateur : le texte est sélectionné ci-dessous, faites Ctrl+C.');
    };
    if (!navigator.clipboard?.writeText) return repli();
    navigator.clipboard.writeText(texte).then(() => dire(ok), repli);
  }

  /** Dit `m` sans redessiner. */
  function dire(m: string): void {
    e.message = m;
    const toast = racine.querySelector<HTMLElement>('.message[role="status"]')!;
    toast.textContent = m;
    toast.hidden = !m;
  }

  /** Exporte `pnj` en fichier, par un lien de téléchargement. */
  function exporter(pnj: readonly PnjGarde[]): void {
    const rencontres = [...new Set(pnj.map((p) => p.rencontre ?? ''))];
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([ecrireLeDocument(pnj, e.rencontres.filter((r) => rencontres.includes(r.nom)))], { type: 'application/json' }));
    a.download = `${pnj.length === 1 ? nomDe(pnj[0].entite) : rencontres.length === 1 && rencontres[0] ? rencontres[0] : `Mes PNJ (${pnj.length})`}.json`;
    a.click();
    dire('Fichier téléchargé');
  }

  /** Les encadrés de `pnj`, chacun un article. */
  const encadresDe = (pnj: readonly PnjGarde[]): string => fichesDe(pnj).map((f) => `<article class="fiche">${ficheEnHtml(f.fiche, f.habillage, f.complements)}</article>`).join('');

  /** Imprime les encadrés de `pnj`, un encadré haut en paysage sur deux colonnes : `print()`, sinon le dialogue qui
   *  invite à le faire, là où le navigateur n'ouvre pas l'impression.
   *  MyEdO/game#5817 */
  function imprimer(pnj: readonly PnjGarde[]): void {
    const impression = racine.querySelector<HTMLElement>(':scope > .impression')!;
    impression.innerHTML = encadresDe(pnj);
    impression.classList.add('a-mesurer');
    const hauts = [...impression.querySelectorAll<HTMLElement>('article')].filter((a) => a.offsetHeight > HAUTEUR_D_UN_ENCADRE_HAUT);
    impression.classList.remove('a-mesurer');
    for (const a of hauts) a.classList.add('deux-colonnes');
    if (hauts.length) impression.insertAdjacentHTML('afterbegin', '<style>@page { size: landscape; }</style>');
    let ouverte = false;
    const marque = () => { ouverte = true; };
    addEventListener('beforeprint', marque, { once: true });
    print();
    setTimeout(() => {
      removeEventListener('beforeprint', marque);
      if (ouverte) return;
      e.dialogue = { sorte: 'imprimer', texte: `${matchMedia?.('(pointer:coarse)').matches ? 'Touchez Partager, puis Imprimer, dans votre navigateur' : 'Faites Ctrl+P (⌘P sur Mac)'} : seuls les encadrés choisis s’impriment.` };
      montrerLeDialogue();
    }, 400);
  }

  /** Copie les encadrés de `pnj` pour Word ou Docs : en HTML, leur texte à côté, sinon leur texte seul. MyEdO/game#5817 */
  function copierPourWord(pnj: readonly PnjGarde[]): void {
    const fiches = fichesDe(pnj);
    const texte = fiches.map((f) => ficheEnTexte(f.fiche, false, f.habillage, f.complements)).join('\n\n');
    const html = `<div style="font-family: Georgia, serif">${encadresDe(pnj).replace(/ data-apercu="[^"]*"/g, '')}</div>`;
    if (typeof ClipboardItem !== 'function' || !navigator.clipboard?.write) return copier(texte, 'Copié en texte : ce navigateur ne copie pas la mise en forme.');
    navigator.clipboard.write([new ClipboardItem({ 'text/html': new Blob([html], { type: 'text/html' }), 'text/plain': new Blob([texte], { type: 'text/plain' }) })])
      .then(() => dire('Copié pour Word / Docs'), () => copier(texte, 'Copié en texte : la mise en forme est refusée par ce navigateur.'));
  }

  /** « PNJ au hasard » : un PNJ neuf que tire le noyau (`tirageDuHasard`) hors des champs figés par leur cadenas, son
   *  profil varié, son nom tiré ; son mode, ses options d'encadré, son apparence et sa bourse gardés. MyEdO/game#5817 */
  function auHasard(): void {
    const graine = tirerUneGraine();
    const c = e.cadenas;
    const etapes = Object.entries(parcoursDe(e.ent));
    const [carriere, niveau] = etapes[etapes.length - 1] ?? [];
    const espece = e.mode === 'heros' ? e.ent.heros?.species.id : especeDuPersonnage(e.ent);
    const classe = c.has('classe') && carriere ? classeDeLaCarriere(carriere) : undefined;
    const divinite = c.has('dieu') && e.brouillon ? diviniteDuSuivi(e.brouillon) : undefined;
    const figes: Figes = {
      ...(c.has('profil') && espece ? { espece } : {}), ...(c.has('carriere') && carriere ? { carriere } : {}), ...(classe ? { classe } : {}), ...(divinite ? { divinite } : {}),
    };
    const tire = tirageDuHasard(graine, figes);
    const niveaux = niveauxDeLaCarriere(tire.carriere).length;
    const parcours = { [tire.carriere]: Math.min(c.has('niveau') && niveau ? niveau : tire.niveau, niveaux) };
    const { label: nom, appearance } = e.ent;
    aUnIdLibre();
    Object.assign(e, { ouvert: undefined, aides: undefined, aSpecialiser: undefined, notes: '', rencontre: '', sousTitre: '', description: '' });
    if (e.mode === 'heros') auParcours(parcours, tire.espece, tire.divinite);
    else {
      const profil = c.has('profil') ? e.ent.creature?.id ?? e.profil : profilDeLEspece(tire.espece) ?? e.profil;
      Object.assign(e, { mode: 'carriere', profil });
      e.ent = varie(auProfil(dEspece(personnageDuProfil(profil, e.ent.id), tire.espece), profil, parcours), true, graine);
    }
    e.ent = duSexe(e.ent, c.has('genre') && appearance?.sex ? appearance.sex : tire.sexe);
    e.ent = nomme(e.ent, c.has('nom') && nom ? nom : nomTire(e.ent, graine));
  }

  /** Le geste `a` sur l'élément `el`. */
  function geste(a: string, el: HTMLElement): void {
    const valeur = el instanceof HTMLButtonElement ? el.dataset.k ?? '' : (el as HTMLInputElement).value;
    const i = Number(el.dataset.i);
    e.message = '';
    const statblocAvant = e.ent.statblock;
    switch (a) {
      case 'onglet': e.onglet = el.dataset.k as Onglet; break;
      case 'nouveau':
        Object.assign(e, { mode: 'profil', profil: premier, ignorer: false, notes: '', rencontre: '', sousTitre: '', apparence: '', description: '', apparenceDansLEncadre: false, notesDansLEncadre: false, bourseDansLEncadre: false, ouvert: undefined, aides: undefined, aSpecialiser: undefined, aide: cleDAide(aidesDeCreation()[0]), niveauDAide: 1, onglet: 'base' });
        e.ent = personnageDuProfil(premier, e.ent.id);
        nouveauTirage();
        break;
      case 'auHasard': auHasard(); break;
      case 'cadenas': {
        const k = el.dataset.k as Cadenas;
        if (e.cadenas.has(k)) e.cadenas.delete(k);
        else {
          e.cadenas.add(k);
          if (k === 'carriere') e.cadenas.delete('classe');
          if (k === 'classe') e.cadenas.delete('carriere');
        }
        break;
      }
      case 'descriptionDe': {
        const k = el.dataset.k as SorteDeDescription;
        const sortes = (el as HTMLInputElement).checked ? [...e.descriptions.sortes, k] : e.descriptions.sortes.filter((x) => x !== k);
        e.descriptions = { ...e.descriptions, sortes: SORTES_DE_DESCRIPTIONS.map(([x]) => x).filter((x) => sortes.includes(x)) };
        break;
      }
      case 'longueur': e.descriptions = { ...e.descriptions, longueur: el.dataset.k as Longueur }; break;
      case 'voirMesPnj': e.dialogue = { sorte: 'mesPnj' }; e.aSupprimer = undefined; return montrerLeDialogue();
      case 'voirRencontres': e.dialogue = { sorte: 'rencontres' }; return montrerLeDialogue();
      case 'ouvrirLaRencontre': return composer(el.dataset.rencontre!);
      case 'fermerLaRencontre': return fermerLaComposition();
      case 'aPoser': e.aPoser = e.aPoser === i ? undefined : i; return montrerLaComposition();
      case 'areneVide': {
        const { scene, combat: rencontre } = rencontreNeuve(e.composee!);
        return changerDeScene(scene, rencontre);
      }
      case 'choisirUnPlateau': void choisirUnPlateau(); return;
      case 'ennemisALaMain': e.ennemisALaMain = (el as HTMLInputElement).checked; return;
      case 'jouer': return jouer();
      case 'mesurer': {
        const r = rencontreDe(e.composee!);
        e.bilans.set(r.nom, suiteDeLaMesure(mesurerLaRencontre(r.scene, r.combat!, tirerUneGraine(), COMBATS_MESURES)));
        return montrerLaComposition();
      }
      case 'fermerDialogue': e.dialogue = undefined; e.aSupprimer = undefined; return montrerLeDialogue();
      case 'tri': e.tri = el.dataset.k as Tri; return montrerLeDialogue();
      case 'toutChoisir': case 'aucunChoisir':
        e.choisis = new Set(a === 'toutChoisir' ? e.mes.map((_, k) => k) : []);
        return montrerLeDialogue();
      case 'choisirGroupe': {
        const ids = [...dialogues.querySelectorAll<HTMLElement>(`.rencontre[data-rencontre="${CSS.escape(el.dataset.rencontre!)}"] [data-a="choisir"]`)].map((x) => Number(x.dataset.i));
        for (const k of ids) if ((el as HTMLInputElement).checked) e.choisis.add(k); else e.choisis.delete(k);
        return montrerLeDialogue();
      }
      case 'rangement': e.rangement = valeur.trim(); return montrerLeDialogue();
      case 'ranger': case 'deranger':
        for (const k of e.choisis) {
          const { rencontre: _r, ...reste } = e.mes[k];
          e.mes[k] = a === 'ranger' ? { ...reste, rencontre: e.rangement } : reste;
        }
        if (enregistrer()) e.message = a === 'ranger' ? `${e.choisis.size} PNJ rangé(s) dans « ${e.rangement} ».` : `${e.choisis.size} PNJ retiré(s) de leur rencontre.`;
        dire(e.message);
        return montrerLeDialogue();
      case 'troupeNombre': e.troupe.nombre = Math.min(30, Math.max(2, Math.trunc(Number(valeur)) || 2)); return;
      case 'troupeRencontre': e.troupe.rencontre = valeur.trim(); return montrerLeDialogue();
      case 'troupeNoms': e.troupe.nomsDifferents = (el as HTMLInputElement).checked; return;
      case 'troupeVaries': e.troupe.varies = (el as HTMLInputElement).checked; return;
      case 'mode': {
        const mode = el.dataset.k as Mode;
        if (mode === e.mode) return;
        if (e.ent.creature) e.profil = e.ent.creature.id;
        const parcours = parcoursDe(e.ent);
        const quitte = e.mode;
        e.mode = mode;
        if (mode === 'statbloc') {
          e.ent = auStatblocDuProfil(e.ent, e.profil);
          break;
        }
        if (quitte === 'statbloc') e.ent = sansLibelleDuStatbloc(e.ent);
        if (mode === 'heros') e.ent = varie(e.ent, false);
        if (mode === 'carriere' || mode === 'heros') e.ent = auxGabarits(e.ent, []);
        if (mode === 'carriere' && !Object.keys(parcours).length) {
          const ouverte = carrieresOuvertes(especeDuPersonnage(auProfil(e.ent, e.profil)), e.ignorer)[0];
          auParcours(ouverte ? { [ouverte.id]: 1 } : {});
        } else auParcours(mode === 'profil' ? {} : parcours);
        break;
      }
      case 'profil':
        if (valeur === AUCUN_PROFIL) {
          e.mode = 'statbloc';
          e.ent = aPartirDeRien(sansLibelleDuStatbloc(e.ent));
          break;
        }
        e.ent = e.mode === 'statbloc' ? auStatblocDuProfil(sansLibelleDuStatbloc(e.ent), valeur) : auProfil(e.ent, valeur, e.mode === 'carriere' ? parcoursDe(e.ent) : undefined);
        e.profil = valeur;
        break;
      case 'car': {
        const sb = e.ent.statblock!;
        const { [el.dataset.k as CleDuProfil]: _v, ...char } = sb.char;
        e.ent = auStatbloc(e.ent, { ...sb, char: valeur === '' ? char : { ...char, [el.dataset.k!]: Number(valeur) } });
        break;
      }
      case 'ajouterAuStatbloc': case 'retirerDuStatbloc': case 'champDuStatbloc': {
        const sb = e.ent.statblock!;
        const ligne = el.closest<HTMLElement>('[data-rang]');
        const sorte = (ligne ?? el).dataset.sorte as SorteDuStatbloc;
        const entrees = [...entreesDu(sb, sorte)];
        const rang = Number(ligne?.dataset.rang);
        if (a === 'ajouterAuStatbloc') {
          if (valeur) e.ent = auStatbloc(e.ent, ajouterAuStatbloc(sb, sorte, valeur));
          break;
        }
        if (a === 'retirerDuStatbloc') entrees.splice(rang, 1);
        else {
          const champ = el.dataset.champ!;
          const { [champ]: _v, ...reste } = entrees[rang];
          entrees[rang] = valeur === '' ? reste : { ...reste, [champ]: (el as HTMLInputElement).type === 'number' ? Number(valeur) : valeur };
        }
        const { [sorte]: _l, ...autres } = sb;
        e.ent = auStatbloc(e.ent, (entrees.length ? { ...autres, [sorte]: entrees } : autres) as Statbloc);
        break;
      }
      case 'ajouterGabarit': if (valeur) e.ent = avecLeGabarit(e.ent, valeur); break;
      case 'retirerGabarit': e.ent = sansLeGabarit(e.ent, Number(el.closest<HTMLElement>('[data-rang]')!.dataset.rang)); break;
      case 'choixDuGabarit': e.ent = auChoixDuGabarit(e.ent, Number(el.closest<HTMLElement>('[data-rang]')!.dataset.rang), el.dataset.cle!, valeur); break;
      case 'aide': e.aide = valeur; break;
      case 'niveauDAide': e.niveauDAide = Number(valeur); break;
      case 'appliquerAide': {
        const aide = aidesDeCreation().find((x) => cleDAide(x) === e.aide)!;
        const base = e.aides?.base ?? statblocDe(e.ent);
        const choisies: AidesChoisies = { ...e.aides?.choisies, [aide.sorte]: { id: aide.id, niveau: e.niveauDAide } };
        const { ent, modele } = appliquerLesAides(auNomFixe(e.ent), base, choisies);
        const quitte = e.mode;
        e.ent = ent;
        e.mode = 'statbloc';
        e.aides = { base, choisies };
        if (modele) e.notes = [...e.notes.split('\n').filter((l) => l && !l.startsWith(PREFIXE_DU_MODELE)), noteDuModele(modele)].join('\n');
        e.message = `${aide.label} appliqué${quitte === 'statbloc' ? '' : ' : le PNJ passe en Statbloc, son profil et ses listes s’y éditent'}.`;
        return montrer();
      }
      case 'espece': auParcours(e.mode === 'heros' ? {} : parcoursDe(e.ent), valeur); break;
      case 'ignorer': e.ignorer = (el as HTMLInputElement).checked; break;
      case 'carriere': case 'niveau': {
        const rang = Number(el.closest<HTMLElement>('.carriere')!.dataset.rang);
        const etapes = Object.entries(parcoursDe(e.ent));
        etapes[rang] = a === 'carriere' ? [valeur, 1] : [etapes[rang][0], Number(valeur)];
        auParcours(Object.fromEntries(etapes), undefined, diviniteGardee(etapes[0]?.[0], false));
        break;
      }
      case 'ajouterCarriere': {
        const p = parcoursDe(e.ent);
        const libre = carrieresOuvertes(e.mode === 'heros' ? e.ent.heros?.species.id : especeDuPersonnage(e.ent), e.ignorer).find((o) => !(o.id in p));
        if (libre) auParcours({ ...p, [libre.id]: 1 }, undefined, diviniteGardee(Object.keys(p)[0], false));
        break;
      }
      case 'retirerCarriere': {
        const rang = Number(el.closest<HTMLElement>('.carriere')!.dataset.rang);
        const reste = Object.entries(parcoursDe(e.ent)).filter((_, k) => k !== rang);
        auParcours(Object.fromEntries(reste), undefined, diviniteGardee(reste[0]?.[0], false));
        break;
      }
      case 'nom': e.ent = nomme(e.ent, valeur); break;
      case 'tirerNom': e.ent = nomme(e.ent, nomTire(e.ent, tirerUneGraine())); break;
      case 'sexe': e.ent = duSexe(e.ent, el.dataset.k as 'M' | 'F'); break;
      case 'apparence': e.apparence = valeur; break;
      case 'sousTitre': e.sousTitre = valeur; break;
      case 'peuple': e.ent = dEspece(e.ent, valeur); break;
      case 'tirerApparence': {
        const tiree = apparenceTiree(e.ent, tirerUneGraine());
        if (tiree === undefined) e.message = 'Ce profil n’est d’aucune espèce dont l’apparence se tire.';
        else Object.assign(e, { apparence: tiree, apparenceDansLEncadre: true });
        break;
      }
      case 'apparenceDansLEncadre': e.apparenceDansLEncadre = (el as HTMLInputElement).checked; break;
      case 'description': e.description = valeur; break;
      case 'notesDansLEncadre': e.notesDansLEncadre = (el as HTMLInputElement).checked; break;
      case 'talentsDeCarriere': e.ent = auxTalentsDeCarriere(e.ent, el.dataset.k as 'un' | 'tous'); break;
      case 'talentDeCarriere': e.ent = avecLeTalent(e.ent, el.dataset.k!, el.dataset.carriere!); break;
      case 'ajouterTalent': case 'ajouterComp': {
        const sorte = a === 'ajouterComp' ? 'skills' : 'talents';
        e.aSpecialiser = valeur && specialisationsDe(sorte, valeur) ? { sorte, id: valeur } : undefined;
        if (valeur && !e.aSpecialiser) e.ent = sorte === 'skills' ? aLAugmentationDeCompetence(e.ent, { id: valeur }, 0) : avecLeTalent(e.ent, valeur);
        break;
      }
      case 'palierDEspece': case 'talentDEspece': case 'doublonDEspece': {
        const d = e.brouillon!.brouillon;
        const g = a === 'palierDEspece' ? competencesDEspece(d)[i].suivant
          : a === 'talentDEspece' ? talentsDEspece(d).auChoix[i].options[Number(valeur)].geste : talentsDEspece(d).tires[i].relance;
        if (g) ({ ent: e.ent, suivi: e.brouillon } = apresLeGesteDEspece(e.ent, e.brouillon!, g));
        break;
      }
      case 'relancerLesTalentsDEspece': ({ ent: e.ent, suivi: e.brouillon } = talentsDEspeceRetires(e.ent, e.brouillon!, tirerUneGraine())); break;
      case 'specialiserLAjout': {
        const { sorte, id } = e.aSpecialiser!;
        e.aSpecialiser = undefined;
        e.ent = sorte === 'skills' ? aLAugmentationDeCompetence(e.ent, { id, spec: valeur }, 0) : avecLeTalent(e.ent, refKey(id, valeur));
        break;
      }
      case 'champDuTrait': e.ent = auTraitDAuteur(e.ent, Number(el.closest<HTMLElement>('[data-rang]')!.dataset.rang), el.dataset.champ as 'arg' | 'value', valeur); break;
      case 'retirerTrait': e.ent = sansLOption(e.ent, Number(el.closest<HTMLElement>('[data-rang]')!.dataset.rang)); break;
      case 'ajouterTrait': if (valeur) e.ent = avecLeTrait(e.ent, { id: valeur }); break;
      case 'traitFacultatif': e.ent = avecLeTrait(e.ent, traitsAProposer(e.ent).facultatifs[i].pose); break;
      case 'traitStandard': e.ent = avecLeTrait(e.ent, { id: el.dataset.k! }); break;
      case 'rangTalent': case 'retirerTalent': e.ent = auRangDuTalent(e.ent, parseRefKey(el.dataset.k!), a === 'retirerTalent' ? 0 : Math.max(0, Number(valeur) || 0)); break;
      case 'augmCar': e.ent = aLAugmentationDeCaracteristique(e.ent, el.dataset.k as CharKey, Math.max(0, Number(valeur) || 0)); break;
      case 'blessuresCalculees': e.ent = blessuresCalculees(e.ent, (el as HTMLInputElement).checked); break;
      case 'augmComp': e.ent = aLAugmentationDeCompetence(e.ent, parseRefKey(el.dataset.k!), Math.max(0, Number(valeur) || 0)); break;
      case 'specialisation': e.ent = aLaSpecialisation(e.ent, el.dataset.sorte as 'skills' | 'talents', parseRefKey(el.dataset.ref!), valeur); break;
      case 'retirerComp': e.ent = sansLaCompetence(e.ent, parseRefKey(el.dataset.k!)); break;
      case 'varier': case 'revenir': e.ent = varie(e.ent, a === 'varier', tirerUneGraine()); break;
      case 'retirer': nouveauTirage(); break;
      case 'ajouterTenu': case 'retirerTenu': {
        const id = a === 'ajouterTenu' ? valeur : el.dataset.id!;
        if (!id) return;
        e.ent = auxMutations(e.ent, a === 'ajouterTenu' ? [...(e.ent.mutations ?? []), id] : (e.ent.mutations ?? []).filter((x) => x !== id));
        break;
      }
      case 'ajouterPossession': {
        const texte = valeur.trim();
        if (!texte) return;
        e.ent = avecLaPossession(e.ent, auCatalogue('trappings', texte) ? { id: texte } : { texte });
        break;
      }
      case 'qte': e.ent = aLaQuantite(e.ent, possessionDeCle(el.dataset.k!), Number(valeur)); break;
      case 'retirerPossession': e.ent = sansLaPossession(e.ent, possessionDeCle(el.dataset.k!)); break;
      case 'bourse': {
        const lu = (k: keyof Money) => vue.querySelector<HTMLInputElement>(`[data-a="bourse"][data-k="${k}"]`)!.value;
        const n = (k: keyof Money) => Math.max(0, Math.trunc(Number(lu(k))) || 0);
        e.ent = aLaBourse(e.ent, SORTES_DE_PIECES.every(([, k]) => lu(k) === '') ? undefined : { gold: n('gold'), silver: n('silver'), brass: n('brass') });
        break;
      }
      case 'tirerBourse': e.ent = aLaBourse(e.ent, bourseTiree(e.ent, tirerUneGraine())); e.bourseDansLEncadre = true; break;
      case 'bourseDansLEncadre': e.bourseDansLEncadre = (el as HTMLInputElement).checked; break;
      case 'domaine': e.ent = auDomaine(e.ent, valeur === AUCUN ? '' : valeur); break;
      case 'dieu':
        if (e.mode === 'heros') auParcours(parcoursDe(e.ent), undefined, valeur);
        else e.ent = auDieu(e.ent, valeur === AUCUN ? '' : valeur);
        break;
      case 'ajouterSort': if (valeur) e.ent = avecLesSorts(e.ent, [valeur]); break;
      case 'toutAjouter': e.ent = avecLesSorts(e.ent, sortsDuPersonnage(e.ent).listes.find((l) => l.cle === el.dataset.k)?.reserve ?? []); break;
      case 'retirerSort': e.ent = sansLeSort(e.ent, el.dataset.k!); break;
      case 'notes': e.notes = valeur; break;
      case 'rencontre': e.rencontre = valeur.trim(); break;
      case 'garder':
        if (e.ouvert !== e.ent.id && pris().has(e.ent.id)) aUnIdLibre();
        garder([{ ...courant(), entite: auNomFixe(e.ent) }]);
        e.message ||= `${nomDe(e.ent)} est gardé.`;
        break;
      case 'troupe': e.troupe.rencontre = courant().rencontre ?? ''; e.dialogue = { sorte: 'troupe' }; return montrerLeDialogue();
      case 'garderLaTroupe': return garderLaTroupe();
      case 'choisir':
        if ((el as HTMLInputElement).checked) e.choisis.add(i);
        else e.choisis.delete(i);
        return montrerLeDialogue();
      case 'ouvrir': ouvrir(e.mes[i]); e.dialogue = undefined; break;
      case 'supprimer': e.aSupprimer = i; return montrerLeDialogue();
      case 'annulerSuppression': e.aSupprimer = undefined; return montrerLeDialogue();
      case 'confirmerSuppression':
        e.mes.splice(i, 1);
        e.choisis.clear();
        e.aSupprimer = undefined;
        enregistrer();
        break;
      case 'exporterLaSelection': exporter(selection()); return;
      case 'imprimerLaSelection': imprimer(selection()); return;
      case 'copierPourWordLaSelection': copierPourWord(selection()); return;
      case 'copierTexteLaSelection': copier(fichesDe(selection()).map((f) => ficheEnTexte(f.fiche, false, f.habillage, f.complements)).join('\n\n'), 'Copié'); return;
      case 'copierPourWord': copierPourWord([courant()]); return;
      case 'importerFichier': racine.querySelector<HTMLInputElement>('[data-a="importer"]')!.click(); return;
      case 'convertirFichier': racine.querySelector<HTMLInputElement>('[data-a="convertir"]')!.click(); return;
      case 'importer': case 'convertir': {
        const fichier = (el as HTMLInputElement).files?.[0];
        if (fichier) void fichier.text().then((texte) => (a === 'importer' ? importer(texte) : convertir(texte)));
        return;
      }
      case 'imprimer': imprimer([courant()]); return;
      case 'copierTexte': copier(fichesDe([courant()]).map((f) => ficheEnTexte(f.fiche, false, f.habillage, f.complements)).join('\n\n'), 'Copié'); return;
      case 'copierMarkdown': copier(fichesDe([courant()]).map((f) => ficheEnTexte(f.fiche, true, f.habillage, f.complements)).join('\n\n---\n\n'), 'Copié en Markdown'); return;
      case 'recherche':
        e.recherche = valeur;
        dialogues.querySelector('.liste')!.innerHTML = mesPnj();
        for (const c of dialogues.querySelectorAll<HTMLInputElement>('[data-partiel]')) c.indeterminate = true;
        return;
      default: return;
    }
    if (e.ent.statblock !== statblocAvant) e.aides = undefined;
    if (GESTES_DE_TEXTE.has(a)) montrerLEncadre();
    else montrer();
  }

  /** Garde la troupe du PNJ courant (`e.troupe`) : son Nombre de PNJ d'ids libres, rangés dans sa Rencontre, chacun son
   *  nom tiré par le noyau (`nomTire`) si « Noms différents », sinon, ou si chaque tirage est déjà gardé, le
   *  nom du PNJ numéroté (`numerote`), varié si « Profils variés » : son profil (`varie`), ou, créé façon PJ, sa fiche
   *  tirée d'un brouillon neuf sur sa graine et portée à son parcours (`faconPJ`) ; Mes PNJ s'ouvre sur elle, choisie.
   *  MyEdO/game#5817, MyEdO/game#6606 */
  function garderLaTroupe(): void {
    const { nombre, rencontre, nomsDifferents, varies } = e.troupe;
    const base = auNomFixe(e.ent);
    const ids: string[] = [];
    const deja = pris();
    for (let k = 1; ids.length < nombre; k++) if (!deja.has(`${e.ent.id}-${k}`)) ids.push(`${e.ent.id}-${k}`);
    const noms = new Set(e.mes.map((p) => nomDe(p.entite)));
    const { rencontre: _r, ...enveloppe } = courant();
    const troupe = ids.map((id): PnjGarde => {
      const graine = tirerUneGraine();
      const premiere = base.heros && Object.keys(base.heros.carrieres)[0];
      const suivi = varies && base.heros ? brouillonSuiviNeuf(base.heros.species.id, premiere!, graine, diviniteGardee(premiere, true)) : undefined;
      const ent = suivi ? faconPJ(aLIdentifiant(base, id), suivi, base.heros!.carrieres)
        : varies ? varie(aLIdentifiant(base, id), true, graine) : aLIdentifiant(base, id);
      let nom = nomsDifferents ? nomTire(ent, graine) : undefined;
      for (let essai = 1; nom !== undefined && essai < 10 && noms.has(nom); essai++) nom = nomTire(ent, graine + essai);
      if (nom === undefined || noms.has(nom)) nom = numerote(nomDe(base), noms);
      noms.add(nom);
      return { ...enveloppe, entite: nomme(ent, nom), ...(rencontre ? { rencontre } : {}), ...(suivi ? { brouillon: choixDuBrouillon(suivi) } : {}) };
    });
    garder(troupe);
    e.choisis = new Set(troupe.map((p) => e.mes.findIndex((m) => m.entite.id === p.entite.id)));
    e.dialogue = { sorte: 'mesPnj' };
    e.message ||= `Troupe de ${nombre} gardée.`;
    montrer();
  }

  /** Importe le document `texte` dans Mes PNJ et ses rencontres, une rencontre d'un nom déjà pris laissée, et dit ce
   *  qu'il écarte. */
  function importer(texte: string): void {
    const lu = lireLeDocument(texte);
    if ('erreur' in lu) {
      e.message = lu.erreur;
    } else {
      const [neuves, prises] = [lu.rencontres.filter((r) => !rencontres().includes(r.nom)), lu.rencontres.filter((r) => rencontres().includes(r.nom))];
      e.rencontres.push(...neuves);
      garder(lu.pnj);
      e.message = [`${lu.pnj.length} PNJ importé(s).`, ...lu.refus, ...prises.map((r) => `Rencontre « ${r.nom} » : déjà dans le document, laissée telle quelle.`)].join('\n');
    }
    montrer();
  }

  /** Convertit l'export v1 `texte` (`convertirLExportV1`), garde ses PNJ admis dans Mes PNJ, et affiche le rapport de
   *  conversion. */
  function convertir(texte: string): void {
    const lu = convertirLExportV1(texte, pris());
    if ('erreur' in lu) {
      e.message = lu.erreur;
    } else {
      garder(lu.pnj);
      e.message = [`${lu.pnj.length} PNJ converti(s).`, ...lu.rapport].join('\n');
    }
    montrer();
  }

  /** Ouvre la fiche du terme `el` de l'encadré (`data-renvoi`) en dialogue. MyEdO/game#5817 */
  function ouvrirLaFicheDu(el: HTMLElement): void {
    const [categorie, id] = el.dataset.renvoi!.split(':');
    e.dialogue = { sorte: 'fiche', categorie: categorie as CleDuCodex, id };
    montrerLeDialogue();
  }

  racine.addEventListener('click', (ev) => {
    if (combatOuvert()) return;
    const cible = ev.target as HTMLElement;
    if (cible.closest('.editeur-de-la-rencontre, .plateaux-a-choisir')) return;
    if (cible.classList.contains('voile-du-dialogue')) return geste('fermerDialogue', cible);
    const terme = cible.closest<HTMLElement>('.terme[data-renvoi]');
    if (terme) return ouvrirLaFicheDu(terme);
    const el = cible.closest<HTMLElement>('button[data-a]');
    el?.closest('details')?.removeAttribute('open');
    if (el) geste(el.dataset.a!, el);
  });
  racine.addEventListener('change', (ev) => {
    const el = ev.target as HTMLElement;
    if (el.closest('.editeur-de-la-rencontre, .plateaux-a-choisir')) return;
    if (el.dataset.a && el.dataset.a !== 'recherche') geste(el.dataset.a, el);
  });
  racine.addEventListener('keydown', (ev) => {
    if (combatOuvert()) return;
    const cible = ev.target as HTMLElement;
    if (ev.key === 'Escape' && e.dialogue && !cible.closest('.liste-a-choisir')) geste('fermerDialogue', cible);
    else if (ev.key === 'Enter' && cible.matches('.terme[data-renvoi]')) ouvrirLaFicheDu(cible);
  });
  racine.addEventListener('toggle', (ev) => {
    const d = ev.target as HTMLElement;
    if (d.matches?.('details.descriptions-de-l-encadre')) e.optionsOuvertes = (d as HTMLDetailsElement).open;
    if (!d.matches?.('details.reserve')) return;
    if ((d as HTMLDetailsElement).open) e.reserves.add(d.dataset.liste!);
    else e.reserves.delete(d.dataset.liste!);
  }, true);
  racine.addEventListener('input', (ev) => {
    const el = ev.target as HTMLElement;
    if (el.dataset.a === 'recherche') geste('recherche', el);
  });
  montrer();
}

if (import.meta.main) demarrer(document.getElementById('atelier-pnj')!);
