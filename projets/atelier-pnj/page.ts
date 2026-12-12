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
import * as catalogueDAtelier from '../../hotes/pions/catalogueDAtelier';
import {
  dialogueDesPnj, dialogueDeTroupe, dialogueDesRencontres, dialogueDImpression, dialogueDuCodex, enteteDeRencontre, listeDesPnj,
} from '../../hotes/pions/dialoguesDAtelier';
import { graineDEntropie } from '../../src/hote/entropie';
import {
  baseDeCreation, choixDuDieu, entreesDuStatbloc, fautesDeSaisie, identiteDeCreation,
  optionsDeLaFiche, profilDeCreation, variation, type BaseDuPersonnage,
} from '../../hotes/pions/saisieDAtelier';
import type { SaisieDAtelier, SourceDeListe } from '../../hotes/pions/gestesDAtelier';
import { monterLAtelier } from '../../hotes/pions/pageDAtelier';
import { dessinsDeLaPage, installerLaPage } from '../../hotes/pions/page';
import { ouvrirLeCombat } from '../../hotes/pions/ecranDeCombat';
import { monterLEditeurDuPlateau } from '../../hotes/pions/editeurDuPlateau';
import { monterLesPlateaux } from '../../hotes/pions/plateaux';
import { plateauxDesProjets, type PaquetLu } from '../../src/hote/plateauxDesProjets';
import { t } from '../../src/i18n';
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
import { apercuDuCatalogue, ficheEnHtml } from '../../hotes/pions/ficheDePnj';
import { convertirLExportV1 } from './conversion-v1';
import {
  DESCRIPTIONS_D_OFFICE,
  ficheEnTexte,
  LONGUEURS,
  SORTES_DE_DESCRIPTIONS,
  SORTES_DE_PIECES,
  type Complements,
  type Descriptions,
  type Habillage,
  type Longueur,
  type SorteDeDescription,
} from '../../src/hote/ficheDePnj';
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
  fautesDeSaisie(liste.map((x) => fauteLisible(x)));

/** La fiche de l'entrée `cle` de la liste `liste` : celle d'un Niveau de la carrière que ses attributs nomment, d'une
 *  aide de création, ou de l'entrée du Compendium de la catégorie qu'ils nomment. */
function ficheDeLaListe({ carriere, aide: estAide, codex }: SourceDeListe, cle: string): string {
  if (carriere) return ficheDuCodex('careers', carriere, [Number(cle)]);
  const aide = estAide ? aidesDeCreation().find((x) => cleDAide(x) === cle) : undefined;
  if (aide) return ficheDeLAide(aide);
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
  const page = monterLAtelier(racine);
  const { combat, editeur, plateauxAChoisir } = page;
  installerLaPage(apercuDuCatalogue);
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
  const verrou = (cle: Cadenas) => ({ cle, titre: TITRES_DES_CADENAS[cle], fige: e.cadenas.has(cle) });

  /** Le champ du Dieu (Béni, Invocation) : hors de la façon PJ, tout dieu (`dieux`, `auDieu`) ou `aucun` ; façon PJ, le
   *  dieu du brouillon suivi (`diviniteDuSuivi`) parmi ceux de sa carrière (`divinitesOffertes`), à cadenas, aucun champ
   *  si elle n'en offre pas. MyEdO/game#5816 ; MyEdO/game#6622 */
  function champDuDieu(aucun: Choix): string {
    if (e.mode !== 'heros') return choixDuDieu({ liste: arbre([aucun, ...dieux()]), valeur: dieuDuPersonnage(e.ent) || AUCUN });
    const carriere = Object.keys(parcoursDe(e.ent))[0];
    const offerts = carriere ? divinitesOffertes(carriere) : [];
    return offerts.length && e.brouillon ? choixDuDieu({ liste: arbre(offerts), valeur: diviniteDuSuivi(e.brouillon) ?? '', verrou: verrou('dieu') }) : '';
  }

  /** Ce que montre l'onglet `onglet` de la saisie : hors de l'encadré, la base du PNJ en tête, ses segments et la
   *  glose de celle choisie, puis les blocs de l'onglet. MyEdO/game#6541 */
  function saisie(onglet: Onglet): string {
    if (onglet === 'encadre') return '';
    return baseDeCreation(MODES, e.mode, blocsDeLOnglet(onglet));
  }

  /** Les blocs de l'onglet `onglet` de la saisie, chacun ceux de la base du PNJ seulement (MyEdO/game#5815,
   *  MyEdO/game#6541). */
  function blocsDeLOnglet(onglet: Exclude<Onglet, 'encadre'>): string {
    const ent = e.ent;
    const sb = ent.statblock;
    switch (onglet) {
      case 'base': {
        const base: BaseDuPersonnage = { titre: TITRES_DU_BLOC_DE_BASE[e.mode] };
        if (e.mode !== 'heros') base.profil = {
          liste: arbreDesProfils(), valeur: ent.creature?.id ?? (ent.statblock ? AUCUN_PROFIL : e.profil),
          verrou: verrou('profil'), accroche: ent.creature && accrocheDuProfil(ent.creature.id),
        };
        const espece = e.mode === 'heros' ? ent.heros?.species.id : especeDuPersonnage(ent);
        if (e.mode === 'carriere') {
          const especes = especesDuProfil(ent);
          base.espece = especes.length ? { liste: arbre(especes), valeur: espece }
            : 'Ce profil ne désigne aucune espèce du catalogue : ses carrières s’ouvrent en ignorant les restrictions de race.';
        }
        if (e.mode === 'heros') base.espece = { liste: arbre(especesDeCreation()), valeur: espece, verrou: verrou('profil') };
        if (e.mode === 'carriere' || e.mode === 'heros') {
          const deLaRace = new Set(carrieresOuvertes(espece, false).map((o) => o.id));
          const ouvertes = carrieresOuvertes(espece, e.ignorer).map((o) => (deLaRace.has(o.id) ? o : { ...o, label: `${o.label} (hors race)` }));
          base.parcours = {
            ignorer: e.ignorer, ajout: !!ouvertes.length, tirage: e.mode === 'heros',
            verrous: [verrou('carriere'), verrou('classe'), verrou('niveau')],
            talents: e.mode === 'carriere' ? talentsDeCarriereDe(ent) : undefined,
            etapes: Object.entries(parcoursDe(ent)).map(([id, niveau]) => ({
              id, niveau, carrieres: arbre(ouvertes.some((o) => o.id === id) ? ouvertes : [{ id, label: libelleDe('careers', id) }, ...ouvertes], parGroupe('careers')),
              niveaux: arbre(niveauxDeLaCarriere(id).map((n) => ({ id: String(n.niveau), label: `${n.niveau} · ${n.label}` }))),
            })),
          };
        }
        return [profilDeCreation(base), recapitulatif(), aides(), gabarits()].join('');
      }
      case 'identite': return identiteDeCreation({
        nom: ent.label ?? '', nomParDefaut: nomDe(ent), genre: ent.appearance?.sex ?? '', peuple: peuple(),
        nomFige: verrou('nom'), genreFige: verrou('genre'), sousTitre: e.sousTitre, sousTitreParDefaut: sousTitreDOffice(ent),
        apparence: e.apparence, apparenceDansLEncadre: e.apparenceDansLEncadre, description: e.description, notes: e.notes,
        notesDansLEncadre: e.notesDansLEncadre, rencontre: e.rencontre, attente: ATTENTE_DE_LA_RENCONTRE,
      });
      case 'caracteristiques': return [
        grille(),
        e.mode !== 'heros' ? variation(ficheDIndividuNomme(ent) ? t('ecran.editeur.combat.tirageDuNomme') : undefined, !!ent.combat?.randomChars) : '',
        competencesDEspeceDuPJ(),
        sb ? sorteDuStatbloc(sb, SORTES_DU_STATBLOC[0]) : competences(),
      ].join('');
      case 'talents': return [
        ...(sb ? [sorteDuStatbloc(sb, SORTES_DU_STATBLOC[1])] : [talents()]),
        talentsDEspeceDuPJ(),
        talentsDeCarriere(),
        sb ? sorteDuStatbloc(sb, SORTES_DU_STATBLOC[2]) : traits(),
        liste('Mutations', 'mutation', 'mutations', ent.mutations ?? [], mutationsDuCatalogue(), parGroupe('mutations'), (id) => libelleDe('mutations', id)),
      ].join('');
      case 'equipement': return [possessions(), bourse()].join('');
      case 'magie': return magie();
    }
  }

  /** Les entrées de la sorte `sorte` du statbloc `sb`, chacune retirable et ses champs saisis, et la liste qui en ajoute
   *  une. */
  function sorteDuStatbloc(sb: Statbloc, [sorte, titreDeLaSorte, champs]: (typeof SORTES_DU_STATBLOC)[number]): string {
    const offerts: Record<SorteDuStatbloc, Choix[]> = { skills: competencesDuCatalogue(), talents: talentsDuCatalogue(), traits: traitsDuCatalogue() };
    return entreesDuStatbloc({
      sorte, titre: titreDeLaSorte, offerts: arbre(offerts[sorte]),
      entrees: entreesDu(sb, sorte).map((x) => ({
        nom: libelleDe(sorte, String(x.id)), champs: champs.map(([cle, libelle, nature]) => ({ cle, libelle, nature, valeur: x[cle] })),
      })),
    });
  }

  /** La grille des Caractéristiques du PNJ (`grilleDuPersonnage`) : Profil, Augm., Modif., Total sur M, chaque
   *  Caractéristique (son nom au survol, « * » si sa carrière la fait progresser) et B ; le profil saisi d'un statbloc,
   *  les augmentations saisies d'un PNJ façon PJ ; ses Blessures calculées ou saisies. MyEdO/game#5815 */
  function grille(): string {
    const g = grilleDuPersonnage(e.ent);
    if (!g) return '';
    const sb = e.ent.statblock;
    return catalogueDAtelier.grille([
      { cle: 'M', libelle: 'Mouvement', abrege: abrege('M'), total: g.mouvement, ...(sb ? { saisie: 'profil', profil: sb.char.M } : {}) },
      ...g.caracteristiques.map((x) => sb ? { ...x, saisie: 'profil' as const, profil: sb.char[x.cle] } : { ...x, saisie: 'augm' as const }),
      { cle: 'B', libelle: 'Blessures', abrege: abrege('B'), total: g.blessures, ...(sb && sb.char.B !== undefined ? { saisie: 'profil', profil: sb.char.B } : {}) },
    ], sourcesDesModificateurs(e.ent), sb ? sb.char.B === undefined : undefined);
  }

  /** Les choix spécialisés d'un Talent ou d'une Compétence à ajouter ou à modifier. MyEdO/game#5815 */
  function ajout(sorte: 'skills' | 'talents', offerts: readonly Choix[]) {
    const id = e.aSpecialiser?.sorte === sorte ? e.aSpecialiser.id : undefined;
    return { offerts: arbre(offerts), ...(id === undefined ? {} : { attendu: { id, options: arbre(specialisationsDe(sorte, id)!) } }) };
  }

  function designation(sorte: 'skills' | 'talents', x: { id: string; spec?: string; deLAuteur: boolean }) {
    const specs = x.deLAuteur ? specialisationsDe(sorte, x.id) : undefined;
    return {
      cle: refKey(x.id, x.spec),
      ...(specs ? { specialisation: { nom: libelleDe(sorte, x.id), options: arbre(specs), valeur: x.spec ?? '' } } : {}),
    };
  }

  function competences(): string {
    const lignes = competencesDuPersonnage(e.ent).map((x) => ({ ...x, ...designation('skills', x), abrege: charAbr(x.caracteristique) }));
    return catalogueDAtelier.competences(lignes, ajout('skills', competencesDuCatalogue()));
  }

  function talents(): string {
    const lignes = talentsDuPersonnage(e.ent).map((x) => ({ ...x, ...designation('talents', x) }));
    return catalogueDAtelier.talents(lignes, ajout('talents', talentsDuCatalogue()));
  }

  function traits(): string {
    return e.ent.heros ? '' : catalogueDAtelier.traits(traitsDAuteur(e.ent), arbre(traitsDuCatalogue()), traitsAProposer(e.ent));
  }

  function talentsDeCarriere(): string {
    if (e.mode !== 'carriere' && e.mode !== 'heros') return '';
    return catalogueDAtelier.talentsDeCarriere(talentsDeCarriereNonPris(e.ent).map((n) => ({
      ...n, titre: `${libelleDe('careers', n.carriere)} ${n.niveau}. ${n.libelle}`,
    })));
  }

  /** Les carrières du parcours jusqu'au niveau atteint et les aides appliquées. MyEdO/game#5815 */
  function recapitulatif(): string {
    const carrieres = Object.entries(parcoursDe(e.ent)).map(([id, niveau]) => ficheDuCodex('careers', id, Array.from({ length: niveau }, (_, k) => k + 1)));
    const appliquees = Object.entries(e.aides?.choisies ?? {}).flatMap(([sorte, c]) => aidesDeCreation().filter((a) => a.sorte === sorte && a.id === c.id).map(ficheDeLAide));
    return catalogueDAtelier.recapitulatif([...carrieres, ...appliquees]);
  }

  function peuple(): string {
    if (e.mode !== 'profil' && e.mode !== 'statbloc') return '';
    const duProfil = especesDuProfil(e.ent);
    return catalogueDAtelier.peuple(arbre(duProfil.length ? duProfil : especesDeCreation()), especeDuPersonnage(e.ent) ?? '');
  }

  /** Le brouillon du PNJ créé façon PJ que sa fiche suit encore, `undefined` hors façon PJ. */
  const brouillonSuivi = (): BrouillonSuivi | undefined => (e.mode === 'heros' && e.ent.heros ? e.brouillon : undefined);

  function competencesDEspeceDuPJ(): string {
    const suivi = brouillonSuivi();
    if (!suivi) return '';
    const liste = competencesDEspece(suivi.brouillon);
    const compte = [5, 3].map((n) => `${liste.filter((x) => x.palier === n).length}×+${n}`).join(', ');
    return catalogueDAtelier.competencesDEspece(liste.map(({ nom, palier, suivant }) => ({ nom, palier, fermee: !suivant })), compte, resteARepartir(suivi));
  }

  function talentsDEspeceDuPJ(): string {
    const suivi = brouillonSuivi();
    if (!suivi) return '';
    const { auChoix, tires } = talentsDEspece(suivi.brouillon);
    return catalogueDAtelier.talentsDEspece(auChoix, tires.map(({ nom, relance }) => ({ nom, relancer: !!relance })));
  }

  function aides(): string {
    if (!ficheDeProfil(e.ent)) return '';
    const toutes = aidesDeCreation();
    const choisie = toutes.find((a) => cleDAide(a) === e.aide);
    const offertes = arbre(toutes.map((a) => ({ id: cleDAide(a), label: a.label })), (id) => [SORTES_D_AIDES[id.split(':')[0] as Aide['sorte']]]);
    return catalogueDAtelier.aides(offertes, e.aide, choisie?.sorte === 'modele'
      ? { choix: arbre([1, 2, 3, 4].map((n) => ({ id: String(n), label: String(n) }))), valeur: e.niveauDAide } : undefined);
  }

  /** CRB 113 ; MyEdO/game#6005, #6541 */
  function gabarits(): string {
    if (!ficheDeProfil(e.ent)) return '';
    const offerts = gabaritsOfferts(e.ent);
    const liste = gabaritsDuPersonnage(e.ent).map((g) => ({ ...g, choix: g.choix.map((c) => ({ ...c, valeurs: arbre(c.valeurs) })) }));
    return catalogueDAtelier.gabarits(liste, arbre(offerts, (id) => [offerts.find((o) => o.id === id)?.group]));
  }

  /** Les possessions groupées par catégorie du Compendium, les objets hors catalogue à part. MyEdO/game#5816 */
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
      return {
        titre: categorie, colonnes: colonnes.map((c) => c === 'Enc' ? 'Enc.' : c),
        lignes: liste.map((p) => ({
          cle: cleDePossession(p), libelle: p.libelle, cellules: colonnes.map((c) => cellule(p, c)), nombre: p.nombre, retirable: p.deLAuteur,
        })),
      };
    });
    return catalogueDAtelier.possessions(rangees, arbre(possessionsDuCatalogue(), parSousTitre('trappings')));
  }

  function bourse(): string {
    const { ecrite, fiche } = bourseDuPersonnage(e.ent);
    const pieces = SORTES_DE_PIECES.map(([sorte, cle]) => {
      const [abr, nom] = PIECES_DE_LA_BOURSE[sorte];
      return { sorte, cle, abr, nom, valeur: ecrite ? String(ecrite[cle]) : '', attente: String(fiche[cle]) };
    });
    return catalogueDAtelier.bourse(pieces, refusDeTirerLaBourse(e.ent), e.bourseDansLEncadre);
  }

  /** Les sorts connus et la réserve de chaque liste ouverte par le profil. MyEdO/game#5816 */
  function magie(): string {
    const aucun = { id: AUCUN, label: 'Aucun' };
    const ecrits = sortsEcrits(e.ent);
    const { listes, autres } = sortsDuPersonnage(e.ent);
    const tableau = (titre: string, ids: readonly string[]) => ({
      titre, colonnes: COLONNES_DES_SORTS,
      lignes: ids.map((id) => {
        const faits = faitsDuCodex('spells', id);
        return { cle: id, libelle: libelleDe('spells', id), cellules: COLONNES_DES_SORTS.map((c) => faits[c] ?? ''), retirable: !!ecrits?.includes(id) };
      }),
    });
    const ajout = (id: string) => {
      const ni = faitsDuCodex('spells', id).NI;
      return { id, libelle: `${libelleDe('spells', id)}${ni ? ` · NI ${ni}` : ''}` };
    };
    return catalogueDAtelier.magie({
      domaines: arbre([aucun, ...domainesDesArcanes()]), domaine: domaineDuPersonnage(e.ent) || AUCUN, champDuDieu: champDuDieu(aucun),
      aFaire: aFaireEnMagie(e.ent), tenus: [...listes.map((l) => tableau(l.libelle, l.connus)), tableau('Autres sorts', autres)],
      reserves: ecrits ? listes.filter((l) => l.reserve.length).map((l) => ({ ...l, ouverte: e.reserves.has(l.cle), sorts: l.reserve.map(ajout) })) : [],
      offerts: ecrits ? arbre(entreesDuCodex('spells'), parSousTitre('spells')) : undefined,
    });
  }

  function liste(titreDeLaListe: string, sorte: string, codex: CleDuCodex, tenus: readonly string[], offerts: readonly Choix[], chemin: (id: string) => readonly (string | undefined)[], libelle: (id: string) => string): string {
    return catalogueDAtelier.liste(titreDeLaListe, sorte, codex, tenus.map((id) => ({ id, libelle: libelle(id) })), arbre(offerts.filter((o) => !tenus.includes(o.id)), chemin));
  }

  /** Le sous-titre de `p` dans Mes PNJ : le sien, sinon celui d'office. */
  const sousTitreDe = (p: PnjGarde): string => p.sousTitre || sousTitreDOffice(p.entite);
  /** Les noms des rencontres du document, dans l'ordre alphabétique. */
  const rencontres = (): string[] => e.rencontres.map((r) => r.nom).sort((a, b) => a.localeCompare(b));
  /** La liste de Mes PNJ, filtrée par la recherche (nom, sous-titre, rencontre, notes), rangée par rencontre et dans
   *  l'ordre choisi ; chaque rencontre sa case de groupe, chaque PNJ sa case, son nom, son sous-titre, l'aperçu de ses
   *  notes, Ouvrir, Supprimer et sa confirmation. MyEdO/game#5817 */

  function groupesDePnj() {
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
    return [...groupes].sort(([a], [b]) => (a ? b ? a.localeCompare(b) : -1 : 1)).map(([rencontre, ps]) => ({
      rencontre,
      pnj: ps.sort(ordre).map(([rang, p, nom]) => ({
        rang, nom, sousTitre: sousTitreDe(p), notes: p.notes, choisi: e.choisis.has(rang), aSupprimer: e.aSupprimer === rang,
      })),
    }));
  }
  const mesPnj = (): string => listeDesPnj(groupesDePnj());

  const choixDeRencontre = () => ({
    rencontres: arbre(rencontres().map((r) => ({ id: r, label: r }))),
    attente: ATTENTE_DE_LA_RENCONTRE,
  });

  /** Le dialogue ouvert. MyEdO/game#5817 */
  function dialogueOuvert(): string {
    const d = e.dialogue;
    if (!d) return '';
    if (d.sorte === 'mesPnj') return dialogueDesPnj({
      ...choixDeRencontre(), total: e.mes.length, recherche: e.recherche, tris: TRIS, tri: e.tri,
      selection: e.choisis.size, groupes: groupesDePnj(), rangement: e.rangement,
    });
    if (d.sorte === 'rencontres') return dialogueDesRencontres(rencontres().map((nom) => ({
      ...resumeDeLaRencontre(rencontreDe(nom)), ranges: e.mes.filter((p) => p.rencontre === nom).length,
    })));
    if (d.sorte === 'troupe') return dialogueDeTroupe({ ...choixDeRencontre(), ...e.troupe });
    if (d.sorte === 'imprimer') return dialogueDImpression(d.texte);
    return dialogueDuCodex(ficheDuCodex(d.categorie, d.id));
  }
  /** Redessine le dialogue ouvert, sa case de groupe partielle à demi cochée. */
  function montrerLeDialogue(): void {
    page.afficherLeDialogue(dialogueOuvert());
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

  /** La rencontre dans la liste et en tête de sa composition. MyEdO/game#6541, MyEdO/game#6546, MyEdO/game#6549 */
  const resumeDeLaRencontre = (r: RencontreGardee) => ({
    nom: r.nom, plateau: r.scene.label ?? r.scene.id, enroles: membresDe(r).length, bilan: e.bilans.get(r.nom),
  });

  /** Le dessin d'un combattant manque à l'éditeur d'une rencontre, qui n'en montre aucun. */
  const DESSINS_DE_L_EDITEUR = dessinsDeLaPage(() => { throw new Error('l’éditeur d’une rencontre ne dessine aucun combattant'); });

  /** Le jeu de l'éditeur de la scène composée (`monterLEditeurDuPlateau`), et la scène qu'il a rendue en dernier. */
  let jouerDansLaScene: ((jeu: object) => void) | undefined;
  let sceneRendue: Scene | undefined;

  /** La tête de la composition de la rencontre `r` : son nom, le retour à l'atelier, le message ; tant que rien n'y est
   *  enrôlé, le choix de son plateau, l'arène vide ou un plateau des projets ; ses PNJ à poser, le choisi pressé ; Jouer
   *  et Mesurer, ou pourquoi ils ne se lancent pas ; le bilan de son dernier combat ou de sa dernière mesure.
   *  MyEdO/game#6549 */
  function teteDeLaComposition(r: RencontreGardee): string {
    return enteteDeRencontre({
      ...resumeDeLaRencontre(r), refus: refusDeLancer(r), message: e.message, ennemisALaMain: e.ennemisALaMain, combats: COMBATS_MESURES,
      aPoser: e.mes.flatMap((p, rang) => (p.rencontre === r.nom ? [{ nom: nomDe(p.entite), rang, choisi: e.aPoser === rang }] : [])),
    });
  }
  /** Redessine la tête de la composition, l'éditeur restant en place. */
  const montrerLaComposition = (): void => { page.teteDeLaComposition(teteDeLaComposition(rencontreDe(e.composee!))); };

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
    page.composer(true);
    monterLaScene();
  }

  /** Ferme la composition, la main rendue à l'atelier, Rencontres rouvert. */
  function fermerLaComposition(): void {
    Object.assign(e, { composee: undefined, aPoser: undefined, dialogue: { sorte: 'rencontres' } });
    jouerDansLaScene = undefined;
    page.composer(false);
    montrer();
  }

  /** La scène de la rencontre composée remplacée par `scene`, de rencontre à lancer `combat`, gardée et remontée. */
  function changerDeScene(scene: Scene, combat: string | null): void {
    Object.assign(rencontreDe(e.composee!), { scene, combat });
    page.fermerLesPlateaux();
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
    page.masquerLaComposition(true);
    ouvrirLeCombat(combat, {
      partie, recus, dessins: dessinsDeLaPage(() => partie.partie.etat()),
      fin: (issue) => {
        e.bilans.set(r.nom, suiteDeLaRencontre(issue, texteDeLEtat));
        partie.partie.fermer();
        page.masquerLaComposition(false);
        montrerLaComposition();
      },
    });
  }

  function poser(): void {
    if (e.aPoser === undefined) return;
    const { entite } = e.mes[e.aPoser];
    e.aPoser = undefined;
    jouerDansLaScene!({ edition: { geste: 'coller', entite } });
    montrerLaComposition();
  }

  /** L'encadré du PNJ courant. */
  const encadre = (): string => encadreDe(courant());
  page.brancherImpression(() => fichesDe([courant()]));

  function montrer(): void {
    page.afficher({
      pnj: e.mes.length, rencontres: rencontres().length, message: e.message, onglet: e.onglet, onglets: ONGLETS,
      saisie: saisie(e.onglet), encadre: encadre(),
      options: optionsDeLaFiche({
        ouvertes: e.optionsOuvertes, longueur: e.descriptions.longueur, longueurs: LONGUEURS,
        sortes: SORTES_DE_DESCRIPTIONS.map(([k, n]) => [k, n, e.descriptions.sortes.includes(k)]),
      }),
    });
    montrerLeDialogue();
    garderLePnjEnCours(courant());
  }

  function montrerLEncadre(): void {
    page.rafraichir(encadre(), { grille, competences });
    dire(e.message);
    garderLePnjEnCours(courant());
  }

  const copier = (texte: string, ok: string) => page.copier(texte, ok, dire);

  /** Dit `m` sans redessiner. */
  function dire(m: string): void {
    e.message = m;
    page.annoncer(m);
  }

  /** Exporte `pnj` en fichier, par un lien de téléchargement. */
  function exporter(pnj: readonly PnjGarde[]): void {
    const rencontres = [...new Set(pnj.map((p) => p.rencontre ?? ''))];
    const nom = pnj.length === 1 ? nomDe(pnj[0].entite) : rencontres.length === 1 && rencontres[0] ? rencontres[0] : `Mes PNJ (${pnj.length})`;
    page.telecharger(nom, ecrireLeDocument(pnj, e.rencontres.filter((r) => rencontres.includes(r.nom))));
    dire('Fichier téléchargé');
  }

  function imprimer(pnj: readonly PnjGarde[]): void {
    page.imprimer(fichesDe(pnj), (texte) => {
      e.dialogue = { sorte: 'imprimer', texte };
      montrerLeDialogue();
    });
  }

  /** Copie les encadrés de `pnj` pour Word ou Docs : en HTML, leur texte à côté, sinon leur texte seul. MyEdO/game#5817 */
  function copierPourWord(pnj: readonly PnjGarde[]): void {
    const fiches = fichesDe(pnj);
    const texte = fiches.map((f) => ficheEnTexte(f.fiche, false, f.habillage, f.complements)).join('\n\n');
    page.copierPourWord(fiches, texte, dire);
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

  function geste(a: string, saisie: SaisieDAtelier): void {
    const { valeur, i } = saisie;
    e.message = '';
    const statblocAvant = e.ent.statblock;
    switch (a) {
      case 'onglet': e.onglet = saisie.k as Onglet; break;
      case 'nouveau':
        Object.assign(e, { mode: 'profil', profil: premier, ignorer: false, notes: '', rencontre: '', sousTitre: '', apparence: '', description: '', apparenceDansLEncadre: false, notesDansLEncadre: false, bourseDansLEncadre: false, ouvert: undefined, aides: undefined, aSpecialiser: undefined, aide: cleDAide(aidesDeCreation()[0]), niveauDAide: 1, onglet: 'base' });
        e.ent = personnageDuProfil(premier, e.ent.id);
        nouveauTirage();
        break;
      case 'auHasard': auHasard(); break;
      case 'cadenas': {
        const k = saisie.k as Cadenas;
        if (e.cadenas.has(k)) e.cadenas.delete(k);
        else {
          e.cadenas.add(k);
          if (k === 'carriere') e.cadenas.delete('classe');
          if (k === 'classe') e.cadenas.delete('carriere');
        }
        break;
      }
      case 'descriptionDe': {
        const k = saisie.k as SorteDeDescription;
        const sortes = saisie.cochee ? [...e.descriptions.sortes, k] : e.descriptions.sortes.filter((x) => x !== k);
        e.descriptions = { ...e.descriptions, sortes: SORTES_DE_DESCRIPTIONS.map(([x]) => x).filter((x) => sortes.includes(x)) };
        break;
      }
      case 'longueur': e.descriptions = { ...e.descriptions, longueur: saisie.k as Longueur }; break;
      case 'voirMesPnj': e.dialogue = { sorte: 'mesPnj' }; e.aSupprimer = undefined; return montrerLeDialogue();
      case 'voirRencontres': e.dialogue = { sorte: 'rencontres' }; return montrerLeDialogue();
      case 'ouvrirLaRencontre': return composer(saisie.rencontre!);
      case 'fermerLaRencontre': return fermerLaComposition();
      case 'aPoser': e.aPoser = e.aPoser === i ? undefined : i; return montrerLaComposition();
      case 'areneVide': {
        const { scene, combat: rencontre } = rencontreNeuve(e.composee!);
        return changerDeScene(scene, rencontre);
      }
      case 'choisirUnPlateau': void choisirUnPlateau(); return;
      case 'ennemisALaMain': e.ennemisALaMain = saisie.cochee; return;
      case 'jouer': return jouer();
      case 'mesurer': {
        const r = rencontreDe(e.composee!);
        e.bilans.set(r.nom, suiteDeLaMesure(mesurerLaRencontre(r.scene, r.combat!, tirerUneGraine(), COMBATS_MESURES)));
        return montrerLaComposition();
      }
      case 'fermerDialogue': e.dialogue = undefined; e.aSupprimer = undefined; return montrerLeDialogue();
      case 'tri': e.tri = saisie.k as Tri; return montrerLeDialogue();
      case 'toutChoisir': case 'aucunChoisir':
        e.choisis = new Set(a === 'toutChoisir' ? e.mes.map((_, k) => k) : []);
        return montrerLeDialogue();
      case 'choisirGroupe': {
        const ids = page.indicesDeLaRencontre(saisie.rencontre!);
        for (const k of ids) if (saisie.cochee) e.choisis.add(k); else e.choisis.delete(k);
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
      case 'troupeNoms': e.troupe.nomsDifferents = saisie.cochee; return;
      case 'troupeVaries': e.troupe.varies = saisie.cochee; return;
      case 'mode': {
        const mode = saisie.k as Mode;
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
        const { [saisie.k as CleDuProfil]: _v, ...char } = sb.char;
        e.ent = auStatbloc(e.ent, { ...sb, char: valeur === '' ? char : { ...char, [saisie.k!]: Number(valeur) } });
        break;
      }
      case 'ajouterAuStatbloc': case 'retirerDuStatbloc': case 'champDuStatbloc': {
        const sb = e.ent.statblock!;
        const sorte = saisie.sorte as SorteDuStatbloc;
        const entrees = [...entreesDu(sb, sorte)];
        const rang = saisie.rang;
        if (a === 'ajouterAuStatbloc') {
          if (valeur) e.ent = auStatbloc(e.ent, ajouterAuStatbloc(sb, sorte, valeur));
          break;
        }
        if (a === 'retirerDuStatbloc') entrees.splice(rang, 1);
        else {
          const champ = saisie.champ!;
          const { [champ]: _v, ...reste } = entrees[rang];
          entrees[rang] = valeur === '' ? reste : { ...reste, [champ]: saisie.nombre ? Number(valeur) : valeur };
        }
        const { [sorte]: _l, ...autres } = sb;
        e.ent = auStatbloc(e.ent, (entrees.length ? { ...autres, [sorte]: entrees } : autres) as Statbloc);
        break;
      }
      case 'ajouterGabarit': if (valeur) e.ent = avecLeGabarit(e.ent, valeur); break;
      case 'retirerGabarit': e.ent = sansLeGabarit(e.ent, saisie.rang); break;
      case 'choixDuGabarit': e.ent = auChoixDuGabarit(e.ent, saisie.rang, saisie.cle!, valeur); break;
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
      case 'ignorer': e.ignorer = saisie.cochee; break;
      case 'carriere': case 'niveau': {
        const rang = saisie.rang;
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
        const rang = saisie.rang;
        const reste = Object.entries(parcoursDe(e.ent)).filter((_, k) => k !== rang);
        auParcours(Object.fromEntries(reste), undefined, diviniteGardee(reste[0]?.[0], false));
        break;
      }
      case 'nom': e.ent = nomme(e.ent, valeur); break;
      case 'tirerNom': e.ent = nomme(e.ent, nomTire(e.ent, tirerUneGraine())); break;
      case 'sexe': e.ent = duSexe(e.ent, saisie.k as 'M' | 'F'); break;
      case 'apparence': e.apparence = valeur; break;
      case 'sousTitre': e.sousTitre = valeur; break;
      case 'peuple': e.ent = dEspece(e.ent, valeur); break;
      case 'tirerApparence': {
        const tiree = apparenceTiree(e.ent, tirerUneGraine());
        if (tiree === undefined) e.message = 'Ce profil n’est d’aucune espèce dont l’apparence se tire.';
        else Object.assign(e, { apparence: tiree, apparenceDansLEncadre: true });
        break;
      }
      case 'apparenceDansLEncadre': e.apparenceDansLEncadre = saisie.cochee; break;
      case 'description': e.description = valeur; break;
      case 'notesDansLEncadre': e.notesDansLEncadre = saisie.cochee; break;
      case 'talentsDeCarriere': e.ent = auxTalentsDeCarriere(e.ent, saisie.k as 'un' | 'tous'); break;
      case 'talentDeCarriere': e.ent = avecLeTalent(e.ent, saisie.k!, saisie.carriere!); break;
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
      case 'champDuTrait': e.ent = auTraitDAuteur(e.ent, saisie.rang, saisie.champ as 'arg' | 'value', valeur); break;
      case 'retirerTrait': e.ent = sansLOption(e.ent, saisie.rang); break;
      case 'ajouterTrait': if (valeur) e.ent = avecLeTrait(e.ent, { id: valeur }); break;
      case 'traitFacultatif': e.ent = avecLeTrait(e.ent, traitsAProposer(e.ent).facultatifs[i].pose); break;
      case 'traitStandard': e.ent = avecLeTrait(e.ent, { id: saisie.k! }); break;
      case 'rangTalent': case 'retirerTalent': e.ent = auRangDuTalent(e.ent, parseRefKey(saisie.k!), a === 'retirerTalent' ? 0 : Math.max(0, Number(valeur) || 0)); break;
      case 'augmCar': e.ent = aLAugmentationDeCaracteristique(e.ent, saisie.k as CharKey, Math.max(0, Number(valeur) || 0)); break;
      case 'blessuresCalculees': e.ent = blessuresCalculees(e.ent, saisie.cochee); break;
      case 'augmComp': e.ent = aLAugmentationDeCompetence(e.ent, parseRefKey(saisie.k!), Math.max(0, Number(valeur) || 0)); break;
      case 'specialisation': e.ent = aLaSpecialisation(e.ent, saisie.sorte as 'skills' | 'talents', parseRefKey(saisie.ref!), valeur); break;
      case 'retirerComp': e.ent = sansLaCompetence(e.ent, parseRefKey(saisie.k!)); break;
      case 'varier': case 'revenir': e.ent = varie(e.ent, a === 'varier', tirerUneGraine()); break;
      case 'retirer': nouveauTirage(); break;
      case 'ajouterTenu': case 'retirerTenu': {
        const id = a === 'ajouterTenu' ? valeur : saisie.id!;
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
      case 'qte': e.ent = aLaQuantite(e.ent, possessionDeCle(saisie.k!), Number(valeur)); break;
      case 'retirerPossession': e.ent = sansLaPossession(e.ent, possessionDeCle(saisie.k!)); break;
      case 'bourse': {
        const lu = (k: keyof Money) => page.montant(k);
        const n = (k: keyof Money) => Math.max(0, Math.trunc(Number(lu(k))) || 0);
        e.ent = aLaBourse(e.ent, SORTES_DE_PIECES.every(([, k]) => lu(k) === '') ? undefined : { gold: n('gold'), silver: n('silver'), brass: n('brass') });
        break;
      }
      case 'tirerBourse': e.ent = aLaBourse(e.ent, bourseTiree(e.ent, tirerUneGraine())); e.bourseDansLEncadre = true; break;
      case 'bourseDansLEncadre': e.bourseDansLEncadre = saisie.cochee; break;
      case 'domaine': e.ent = auDomaine(e.ent, valeur === AUCUN ? '' : valeur); break;
      case 'dieu':
        if (e.mode === 'heros') auParcours(parcoursDe(e.ent), undefined, valeur);
        else e.ent = auDieu(e.ent, valeur === AUCUN ? '' : valeur);
        break;
      case 'ajouterSort': if (valeur) e.ent = avecLesSorts(e.ent, [valeur]); break;
      case 'toutAjouter': e.ent = avecLesSorts(e.ent, sortsDuPersonnage(e.ent).listes.find((l) => l.cle === saisie.k)?.reserve ?? []); break;
      case 'retirerSort': e.ent = sansLeSort(e.ent, saisie.k!); break;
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
        if (saisie.cochee) e.choisis.add(i);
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
      case 'importerFichier': page.choisirUnFichier('importer'); return;
      case 'convertirFichier': page.choisirUnFichier('convertir'); return;
      case 'importer': case 'convertir': {
        const fichier = saisie.fichier;
        if (fichier) void fichier.text().then((texte) => (a === 'importer' ? importer(texte) : convertir(texte)));
        return;
      }
      case 'imprimer': imprimer([courant()]); return;
      case 'copierTexte': copier(fichesDe([courant()]).map((f) => ficheEnTexte(f.fiche, false, f.habillage, f.complements)).join('\n\n'), 'Copié'); return;
      case 'copierMarkdown': copier(fichesDe([courant()]).map((f) => ficheEnTexte(f.fiche, true, f.habillage, f.complements)).join('\n\n---\n\n'), 'Copié en Markdown'); return;
      case 'recherche':
        e.recherche = valeur;
        page.afficherLeDialogue(mesPnj(), true);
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

  page.brancher({
    saisir: geste, fiche: ficheDeLaListe, poser,
    consulter(categorie, id) {
      e.dialogue = { sorte: 'fiche', categorie: categorie as CleDuCodex, id };
      montrerLeDialogue();
    },
    dialogueOuvert: () => !!e.dialogue,
    options(ouvert) { e.optionsOuvertes = ouvert; },
    reserve(liste, ouvert) { if (ouvert) e.reserves.add(liste); else e.reserves.delete(liste); },
  });
  montrer();
}

if (import.meta.main) demarrer(document.getElementById('atelier-pnj')!);
