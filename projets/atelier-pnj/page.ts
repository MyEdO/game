/** Configuration de l'Atelier des PNJ. Les gestes modifient l'entité par la façade (`atelier.ts`).
 *  Le noyau fournit la fiche du personnage ou ses fautes. Le projet garde les PNJ, les rencontres
 *  et leur scène, et fournit à l'hôte les données de saisie, d'impression et de placement.
 *  MyEdO/game#5705, MyEdO/game#5706, MyEdO/game#5814, MyEdO/game#5817, MyEdO/game#6541, MyEdO/game#6549 */
import { memoParIdentite } from '../../src/lib/memoParIdentite';
import {
  motsDuFiltre, pageDAtelier, pourLeFiltre, type ProjetDAtelier, type BaseDuPersonnage, type DonneesDuCatalogue, type EncadreDAtelier,
  type OngletDAtelier, type SaisieDAtelier, type SourceDeListe,
  type BilanDeLaRencontre, type FicheLue, type LieuDAtelier,
} from '../../hotes/pions/pageDAtelier';
import { enListe } from '../../src/lib/enListe';
import { pluriel, t } from '../../src/i18n';
import { makeRNG, newDraft, parseRefKey, recrueDeLaCarriere, refKey, type CreatorDraft } from '../../src/noyau';
import { memeJsonCanonique } from '../../src/lib/jsonCanonique.mjs';
import { numerote } from '../../src/lib/numerote';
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
  avecApparenceTiree,
  auNomFixe,
  auProfil,
  auRangDuTalent,
  auStatbloc,
  auStatblocDuProfil,
  accrocheDuProfil,
  aLaSpecialisation,
  aPartirDeRien,
  auxMutations,
  brouillonSuiviNeuf,
  divinitesOffertes,
  diviniteDuSuivi,
  sourcesDesModificateurs,
  suiviALaDivinite,
  sousTitreDOffice,
  auxTalentsDeCarriere,
  auTraitDAuteur,
  avecLeTrait,
  auxTraitsPrecises,
  avecLeTalent,
  blessuresCalculees,
  carrieresOuvertes,
  competencesDuCatalogue,
  competencesDuPersonnage,
  dEspece,
  editionDeLaRencontre,
  type Equipe,
  duSexe,
  identifie,
  especeDuPersonnage,
  especesDeCreation,
  especesDuProfil,
  etapeFermee,
  faconPJ,
  fauteLisible,
  fautesDuPersonnage,
  ficheDeProfil,
  ficheDIndividuNomme,
  ficheDeSceneDe,
  ficheDuPersonnage,
  figureDuPersonnage,
  grilleDuPersonnage,
  leve,
  libelleDe,
  mutationsDuCatalogue,
  specialisationLibre,
  specialisationsDe,
  niveauxDeLaCarriere,
  nomme,
  nomTire,
  parcoursDuPersonnage,
  partieDeCreation,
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
  traitsDuCatalogue,
  varie,
  statblocDe,
  catalogue,
  sceneEditee,
  selonLeBrouillon,
  type AidesChoisies,
  type CharKey,
  type CleDuProfil,
  type FicheDuPorteur,
  type Money,
  type PossessionDuPersonnage,
  type Choix,
  type BrouillonSuivi,
  type Parcours,
  type SceneEntity,
  type SessionDEdition,
  type Statbloc,
} from './atelier';
import {
  DESCRIPTIONS_D_OFFICE,
  LONGUEURS,
  SORTES_DE_DESCRIPTIONS,
  SORTES_DE_PIECES,
  FAITS_DU_SORT,
  faitsDuSort,
  SANS_COMPLEMENT,
  sortesDecrites,
  termeDuCodex,
  type Complements,
  type Descriptions,
  type Habillage,
  type Longueur,
  type SorteDeDescription,
} from '../../src/hote/ficheDePnj';
import {
  arbre,
  arbreDesPnj,
  arbreDesProfils,
  AUCUN_PROFIL,
  cleDAide,
  faitsDuCodex,
  ficheDeLAide,
  ficheDuCodex,
  parGroupe,
  parSousTitre,
  piecesDArmure,
  type CleDuCodex,
} from './listes';
import {
  aLIdentiteDe,
  CADENAS,
  chargerLePnjEnCours,
  chargerMesPnj,
  ecrireLeDocument,
  garderLePnjEnCours,
  garderMesPnj,
  identiteDuBrouillon,
  lireLeDocument,
  type Cadenas,
  texteDeMesPnj,
  type PnjGarde,
  type Lecture,
  type RencontreGardee,
  REFUS_DE_LA_VERSION_1,
} from './mesPnj';
import { garderLesCreations, lireLesCreations } from './creationsLaissees';
import { gestesDesRencontres } from './gestesDesRencontres';
import { reunir } from './reunion';

/** Les modes de création d'un PNJ, ses bases : chacune son libellé et sa glose. MyEdO/game#6541 */
type Mode = 'profil' | 'carriere' | 'heros' | 'statbloc';
const MODES: [Mode, string, string][] = [
  ['profil', 'Bestiaire', 'Le profil d’une créature ou d’un PNJ du bestiaire, tel que le livre l’imprime ou varié.'],
  ['carriere', 'Carrière', 'Un profil du bestiaire qui gagne les Niveaux d’une ou de plusieurs carrières.'],
  ['heros', 'Comme un PJ', 'Un personnage tiré comme un PJ : espèce, carrière et tirages de création.'],
  ['statbloc', 'Saisi à la main', 'Un profil saisi à la main, champ par champ, copié d’un profil du bestiaire ou fait à partir de rien.'],
];
/** L'intertitre du bloc de chaque base dans l'onglet Origine : ce que ses champs y choisissent. MyEdO/game#6541 */
const TITRES_DU_BLOC_DE_BASE: Record<Mode, string> = { profil: 'Profil', carriere: 'Profil et carrière', heros: 'Espèce et carrière', statbloc: 'Profil' };


/** Les onglets de la saisie. MyEdO/game#5814, MyEdO/game#6541 */
type Onglet = OngletDAtelier['onglet'];
const ONGLETS: [Onglet, string][] = [['identite', 'Identité'], ['caracteristiques', 'Caractéristiques'], ['talents', 'Talents et traits'], ['equipement', 'Possessions'], ['magie', 'Magie'], ['origine', 'Origine']];

/** Les colonnes du tableau des possessions de chaque Catégorie du Compendium, chacune un fait de leur fiche (`Groupe` :
 *  la seconde part de leur sous-titre) ; une autre Catégorie et les objets hors catalogue montrent l'Encombrement.
 *  MyEdO/game#5816 */
const COLONNES_DES_POSSESSIONS: Record<string, readonly string[]> = {
  'Armes de mêlée': ['Groupe', 'Dégâts', 'Allonge'], 'Armes à distance': ['Groupe', 'Dégâts', 'Portée'], Munitions: ['Groupe'],
  Armures: ['Emplacement', 'PA'], Équipement: ['Groupe', 'Enc'],
};
/** Le titre du tableau des objets hors catalogue. */
const AUTRES_OBJETS = 'Autres objets';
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
  /** Un personnage est ouvert : `ent` et son enveloppe sont les siens. Il est gardé si Mes personnages tient son id. */
  ouvert: boolean;
  ent: SceneEntity;
  /** Le personnage tel qu'à l'ouverture de ses réglages, que « Annuler les changements » rend. */
  avant?: PnjGarde;
  /** Le personnage neuf ouvert, tel que son dernier tirage l'a laissé. MyEdO/game#7794 */
  ne?: PnjGarde;
  mode: Mode;
  /** Le profil du bestiaire repris en quittant la façon PJ. */
  profil: string;
  ignorer: boolean;
  /** Le tirage du PNJ courant : son id `pnj-<tirage>`, la graine de sa fiche façon PJ. */
  tirage: number;
  notes: string;
  /** L'apparence et la description d'accroche du PNJ, et ce que sa fiche en imprime (MyEdO/game#5815). */
  sousTitre: string;
  apparence: string;
  description: string;
  apparenceDansLEncadre: boolean;
  notesDansLEncadre: boolean;
  /** La bourse sur la fiche (MyEdO/game#5816, MyEdO/game#5817). */
  bourseDansLEncadre: boolean;
  /** Les descriptions que la fiche imprime (MyEdO/game#5817). */
  descriptions: Descriptions;
  /** Les champs que « Un autre » ne tire pas (MyEdO/game#5817) : ceux d'un personnage neuf venu du hasard, absents de
   *  tout autre. */
  cadenas?: Set<Cadenas>;
  mes: PnjGarde[];
  /** Les rencontres du document (MyEdO/game#6549). */
  rencontres: RencontreGardee[];
  recherche: string;
  /** Ce que « Garder en troupe » garde (MyEdO/game#5817). */
  troupe: { nombre: number; nomsDifferents: boolean; varies: boolean };
  /** Ce que dit le dernier combat de chaque rencontre, par son nom (MyEdO/game#5817, MyEdO/game#6541). */
  bilans: Map<string, BilanDeLaRencontre>;
  /** Les camps d'une rencontre jouée que dirige le joueur (MyEdO/game#6541). */
  aLaMain: Record<Equipe, boolean>;
  /** Les rangs choisis dans Mes personnages, absents hors de la sélection. */
  choisis?: Set<number>;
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

/** Les gestes d'où sort un personnage neuf. MyEdO/game#7794 */
const NAISSANCES: ReadonlySet<string> = new Set(['auHasard', 'unAutre', 'partirDeRien', 'quelPnj']);
/** Le titre de chaque cadenas, sur le champ qu'il fige. MyEdO/game#5817 */
const TITRES_DES_CADENAS: Record<Cadenas, string> = { profil: 'le profil ou l’espèce', carriere: 'la carrière', classe: 'la classe de la carrière', niveau: 'le Niveau', nom: 'le nom', genre: 'le genre', dieu: 'le dieu' };


/** Le plus d'Augmentations, ou de rangs, qu'une saisie accepte : une valeur maison, contre la faute de frappe. */
const AUGMENTATIONS_AU_PLUS = 99;
/** Le nombre de personnages gardés à partir duquel leur liste se filtre. */
const SEUIL_DU_FILTRE = 8;

/** Le parcours de `ent` : celui de sa fiche de héros, ou le sien. */
const parcoursDe = parcoursDuPersonnage;
/** Le nom que la fiche du noyau donne à `ent`, son identifiant s'il est refusé. */
const nomDe = (ent: SceneEntity): string => {
  const r = ficheDuPersonnage(ent);
  return 'fiche' in r ? r.fiche.nom : ent.label ?? ent.id;
};
/** La fiche de l'entrée `cle` de la liste `liste` : celle d'un Niveau de la carrière que ses attributs nomment, d'une
 *  aide de création, d'une entrée de « Quel PNJ ? » (`pnj`, `arbreDesPnj`), ou de l'entrée du Compendium de la catégorie
 *  qu'ils nomment. */
function ficheDeLaListe({ carriere, aide: estAide, codex }: SourceDeListe, cle: string) {
  if (carriere) return ficheDuCodex('careers', carriere, [Number(cle)]);
  const aide = estAide || codex === 'pnj' ? aidesDeCreation().find((x) => cleDAide(x) === cle) : undefined;
  if (aide) return ficheDeLAide(aide);
  if (codex === 'pnj') {
    const { id: source, spec: id } = parseRefKey(cle);
    return source === 'profil' ? ficheDuCodex('creatures', id!) : ficheDuCodex('careers', id!, [Number(source)]);
  }
  return codex ? ficheDuCodex(codex as CleDuCodex, cle) : undefined;
}

/** Le début de la ligne de notes qu'écrit un modèle de carrière appliqué. */
const PREFIXE_DU_MODELE = 'Modèle de carrière ';
/** La ligne de notes du modèle de carrière `m` : sa bourse, en dés à tirer à la table, et ses possessions hors du
 *  catalogue. */
const noteDuModele = (m: Extract<Aide, { sorte: 'modele' }>): string =>
  `${PREFIXE_DU_MODELE}${m.label} : bourse ${t(`money.${m.bourse.piece}`, { n: `${m.bourse.des}d10`, s: 's' })}${m.horsCatalogue.length ? ` ; possessions : ${m.horsCatalogue.join(', ')}` : ''}`;
/** `ent` sans le libellé de son statbloc, posé faute de nom : le statbloc quitté ou remplacé l'emporte. */
function sansLibelleDuStatbloc(ent: SceneEntity): SceneEntity {
  const { label, ...reste } = ent;
  return label === ent.statblock?.label ? reste : ent;
}


/** Le projet de l'atelier, chaque graine tirée par `tirerUneGraine`. */
export const projetDeLAtelier = (tirerUneGraine: () => number): ProjetDAtelier => {
  const premier = profilsDuBestiaire()[0].id;
  const offreDePnj = arbreDesPnj();
  const lu = chargerMesPnj();
  const e: Etat = {
    ouvert: false, ent: personnageDuProfil(premier, 'pnj-0'), mode: 'profil', profil: premier, ignorer: false, tirage: 0,
    notes: '', sousTitre: '', apparence: '', description: '', apparenceDansLEncadre: false, notesDansLEncadre: false, bourseDansLEncadre: false,
    descriptions: DESCRIPTIONS_D_OFFICE, mes: lu.pnj, rencontres: lu.rencontres, recherche: '', troupe: { nombre: 5, nomsDifferents: true, varies: true }, bilans: new Map(), aLaMain: { allie: true, ennemi: false },
    message: '', aide: cleDAide(aidesDeCreation()[0]), niveauDAide: 1,
  };

  /** Le brouillon du PNJ créé façon PJ que sa fiche suit, `undefined` hors façon PJ ou sans brouillon. */
  const brouillonSuivi = (): BrouillonSuivi | undefined => (e.mode === 'heros' && e.ent.heros ? e.brouillon : undefined);

  /** Un brouillon neuf pour le PNJ créé façon PJ, sur la graine `graine` (`brouillonSuiviNeuf`) : PNJ ou Personnage
   *  Joueur comme celui qu'il suit, sinon PNJ important. MyEdO/game#7427 */
  function suiviNeuf(espece: string, carriere: string, graine: number, divinite?: string): BrouillonSuivi {
    const tenu = brouillonSuivi();
    return brouillonSuiviNeuf(espece, carriere, graine, tenu ? tenu.brouillon.pnj : { important: true }, divinite);
  }

  /** Le parcours `p` écrit dans le mode courant : le PNJ de carrière le porte ; la façon PJ en refait sa fiche, du
   *  brouillon qu'elle suit à la divinité `divinite` si son espèce et sa première carrière restent et que `graine` ne
   *  demande pas un brouillon neuf tiré sur elle (`suiviNeuf`). MyEdO/game#7427 */
  function auParcours(p: Parcours, { espece, divinite, graine }: { espece?: string; divinite?: string; graine?: number } = {}): void {
    if (e.mode === 'heros') {
      const sp = espece ?? e.ent.heros?.species.id ?? especesDeCreation()[0].id;
      const parcours = Object.keys(p).length ? p : { [carrieresOuvertes(sp, e.ignorer)[0].id]: 1 };
      const [premiere] = Object.keys(parcours);
      const tenu = graine === undefined ? brouillonSuivi()?.brouillon : undefined;
      try {
        const suivi = tenu?.speciesId === sp && tenu.careerId === premiere ? suiviALaDivinite(tenu, divinite) : suiviNeuf(sp, premiere, graine ?? e.tirage, divinite);
        e.ent = faconPJ(e.ent, suivi, parcours);
        e.brouillon = suivi;
      } catch {
        const fermee = etapeFermee(sp, parcours);
        e.message = `Fiche refusée : ${fermee ? `${libelleDe('careers', fermee.id)}, ${fermee.raison}` : 'ces choix ne font pas un personnage complet'}.`;
      }
    } else {
      e.ent = auProfil(espece ? dEspece(e.ent, espece) : e.ent, e.ent.creature?.id ?? e.profil, e.mode === 'carriere' ? p : undefined);
    }
  }

  /** Les ids des PNJ gardés. */
  const pris = (): Set<string> => new Set(e.mes.map((m) => m.entite.id));
  /** Le rang du personnage ouvert dans Mes personnages, -1 s'il est neuf ou si rien n'est ouvert. */
  const rangOuvert = (): number => (e.ouvert ? e.mes.findIndex((m) => m.entite.id === e.ent.id) : -1);

  /** Le PNJ ouvert : son entité, son mode, ses notes et, créé façon PJ, le brouillon que sa fiche suit. */
  function ouvrir(p: PnjGarde): void {
    e.ouvert = true;
    e.ent = p.entite;
    e.brouillon = p.brouillon && { brouillon: p.brouillon, ...(p.divinite === undefined ? {} : { divinite: p.divinite }) };
    e.mode = p.entite.heros ? 'heros' : p.entite.carrieres ? 'carriere' : p.entite.statblock ? 'statbloc' : 'profil';
    if (p.entite.creature) e.profil = p.entite.creature.id;
    e.aides = undefined;
    e.aSpecialiser = undefined;
    e.notes = p.notes ?? '';
    e.sousTitre = p.sousTitre ?? '';
    e.apparence = p.apparence ?? '';
    e.description = p.description ?? '';
    e.apparenceDansLEncadre = !!p.apparenceDansLEncadre;
    e.notesDansLEncadre = !!p.notesDansLEncadre;
    e.bourseDansLEncadre = !!p.bourseDansLEncadre;
    e.descriptions = p.descriptions ?? DESCRIPTIONS_D_OFFICE;
    e.cadenas = p.cadenas && rangOuvert() < 0 ? new Set(p.cadenas) : undefined;
  }

  /** Le PNJ courant sous un id libre dans Mes personnages et autre que le sien, au tirage suivant. */
  function aUnIdLibre(): void {
    const ids = pris().add(e.ent.id);
    do e.tirage += 1; while (ids.has(`pnj-${e.tirage}`));
    e.ent = aLIdentifiant(e.ent, `pnj-${e.tirage}`);
  }

  const { pnj: enCours, ne, refus: ditDuPnjEnCours } = chargerLePnjEnCours();
  e.message = [...new Set([...lu.refus, ...ditDuPnjEnCours])].join('\n');
  if (enCours) {
    ouvrir(enCours);
    e.ne = ne ?? enCours;
    const garde = e.mes[rangOuvert()];
    if (garde && !memeJsonCanonique(garde, { ...enCours, entite: auNomFixe(enCours.entite) })) aUnIdLibre();
  }

  /** La divinité du PNJ courant, si la carrière `carriere` l'offre (`divinitesOffertes`) ; si `figee`, seulement celle
   *  que fige son cadenas. MyEdO/game#6622 */
  const diviniteGardee = (carriere: string | undefined, figee: boolean): string | undefined => {
    const dieu = (!figee || e.cadenas?.has('dieu')) && e.mode === 'heros' && e.brouillon ? diviniteDuSuivi(e.brouillon) : undefined;
    return dieu !== undefined && carriere !== undefined && divinitesOffertes(carriere).some((d) => d.id === dieu) ? dieu : undefined;
  };

  /** Le texte du document tel que cet onglet l'a lu ou écrit la dernière fois, et ce que sa lecture écarte. */
  let vu = texteDeMesPnj();
  let { ecartes } = lu;
  /** Le personnage ouvert suit ce que Mes personnages en garde. MyEdO/game#7794, MyEdO/game#7796 */
  function suivreLeGarde(): void {
    const garde = e.mes[rangOuvert()];
    if (garde && !memeJsonCanonique(garde, aGarder())) ouvrir(garde);
  }
  /** Reprend ce qu'un autre onglet a gardé depuis (`reunir`) ; vrai s'il y en avait. Le personnage gardé qui est ouvert
   *  suit ; la sélection se défait. MyEdO/game#7794 */
  function reprendre(): boolean {
    const texte = texteDeMesPnj();
    if (texte === null || texte === vu) return false;
    const autre = lireLeDocument(texte);
    if ('erreur' in autre) return false;
    const base = vu === null ? undefined : lireLeDocument(vu);
    const { pnj, rencontres } = reunir({ pnj: e.mes, rencontres: e.rencontres }, autre, base && 'erreur' in base ? undefined : base);
    Object.assign(e, { mes: pnj.liste, rencontres: rencontres.liste, choisis: undefined });
    vu = texte;
    ecartes = autre.ecartes;
    suivreLeGarde();
    pageDesRencontres.verifier();
    return true;
  }

  /** Garde le document : Mes personnages, et les rencontres, réunis à ce qu'un autre onglet a gardé (`reprendre`) ; faux,
   *  dit, si le stockage est indisponible. MyEdO/game#6549 */
  function enregistrer(): boolean {
    reprendre();
    suivreLeGarde();
    const garde = garderMesPnj(e.mes, e.rencontres, ecartes);
    vu = texteDeMesPnj();
    if (garde) return true;
    e.message = 'Le stockage du navigateur est indisponible : exportez vos PNJ pour les garder.';
    return false;
  }

  /** Garde `pnj` dans Mes personnages, chacun remplaçant le gardé de même id ; faux, dit, si l'un d'eux est fautif. */
  function garder(pnj: readonly PnjGarde[]): boolean {
    const fautif = pnj.find((p) => fautesDuPersonnage(p.entite).length);
    if (fautif) {
      e.message = `${nomDe(fautif.entite)} n’est pas gardé : ${fautesDuPersonnage(fautif.entite).map(fauteLisible).join(' ; ')}`;
      return false;
    }
    for (const p of pnj) {
      const i = e.mes.findIndex((m) => m.entite.id === p.entite.id);
      if (i < 0) e.mes.push(p);
      else e.mes[i] = p;
    }
    enregistrer();
    return true;
  }

  /** L'enveloppe du PNJ courant. */
  const courant = (): PnjGarde => ({
    entite: e.ent, ...(e.notes ? { notes: e.notes } : {}),
    ...(e.sousTitre ? { sousTitre: e.sousTitre } : {}), ...(e.apparence ? { apparence: e.apparence } : {}), ...(e.description ? { description: e.description } : {}),
    ...(e.apparenceDansLEncadre ? { apparenceDansLEncadre: true } : {}), ...(e.notesDansLEncadre ? { notesDansLEncadre: true } : {}),
    ...(e.bourseDansLEncadre ? { bourseDansLEncadre: true } : {}),
    ...(e.descriptions === DESCRIPTIONS_D_OFFICE ? {} : { descriptions: e.descriptions }), ...(e.cadenas ? { cadenas: CADENAS.filter((k) => e.cadenas!.has(k)) } : {}),
    ...brouillonSuivi(),
  });
  /** Le PNJ courant tel que Mes personnages le garde : nommé, sans cadenas. */
  const aGarder = (): PnjGarde => {
    const { cadenas: _c, ...p } = courant();
    return { ...p, entite: auNomFixe(e.ent) };
  };
  /** Ce que la fiche de `p` imprime autour de sa fiche. */
  const habillageDe = (p: PnjGarde): Habillage => ({
    sousTitre: p.sousTitre || sousTitreDOffice(p.entite),
    ...(p.description ? { description: p.description } : {}),
    ...(p.apparenceDansLEncadre && p.apparence ? { apparence: p.apparence } : {}), ...(p.notesDansLEncadre && p.notes ? { notes: p.notes } : {}),
    ...(p.bourseDansLEncadre ? { bourse: true } : {}), ...(p.descriptions ? { descriptions: p.descriptions } : {}),
  });
  /** Ce que l'imprimé de `p`, de fiche `f`, lit hors de la fiche du noyau. MyEdO/game#5817 */
  const complementsDe = (p: PnjGarde, f: FicheDuPorteur): Complements => {
    const b = bonusDEndurance(p.entite);
    const valeur = valeurDuPersonnage(p.entite);
    return {
      lire: (r) => termeDuCodex(r, catalogue()), faitsDuSort: (r) => faitsDuSort(r, catalogue()), ...(b === undefined ? {} : { bonusDEndurance: b }), ...(valeur === undefined ? {} : { valeur }), armures: piecesDArmure(f.possessions),
      listesDeSorts: sortsDuPersonnage(p.entite).listes.map((l) => ({ libelle: l.libelle, ids: l.connus })),
    };
  };
  /** Les PNJ choisis dans Mes personnages, dans leur ordre. */
  const selection = (): PnjGarde[] => [...e.choisis ?? []].sort((a, b) => a - b).map((i) => e.mes[i]);
  /** L'imprimé de `p` : la fiche que rend le noyau, ou ses fautes. */
  const encadreDe = (p: PnjGarde): EncadreDAtelier => {
    const r = ficheDuPersonnage(p.entite);
    return 'fiche' in r ? { fiche: r.fiche, habillage: habillageDe(p), complements: complementsDe(p, r.fiche) } : { fautes: r.fautes.map((x) => fauteLisible(x)) };
  };

  /** La fiche en scène de `p` à sa chose `objet`, et ce que l'Atelier garde de lui. */
  const ficheEnSceneDe = ({ entite, description, apparence, notes }: PnjGarde, objet?: string): FicheLue =>
    ficheDeSceneDe(entite, [['Apparence', apparence], ['Description', description], ['Notes, pour vous seul', notes]].flatMap(([titre, texte]) => (titre && texte ? [{ titre, texte }] : [])), objet);

  /** Le cadenas du champ `cle` d'un personnage venu du hasard : figé, « Un autre » ne le tire pas (MyEdO/game#5817). */
  const verrou = (cle: Cadenas) => e.cadenas && { cle, titre: TITRES_DES_CADENAS[cle], fige: e.cadenas.has(cle) };

  /** Le champ du Dieu (Béni, Invocation) : hors de la façon PJ, tout dieu (`dieux`, `auDieu`) ou `aucun` ; façon PJ, le
   *  dieu du brouillon suivi (`diviniteDuSuivi`) parmi ceux de sa carrière (`divinitesOffertes`), à cadenas, aucun champ
   *  si elle n'en offre pas. MyEdO/game#5816 ; MyEdO/game#6622 */
  function champDuDieu(aucun: Choix) {
    if (e.mode !== 'heros') return { liste: arbre([aucun, ...dieux()]), valeur: dieuDuPersonnage(e.ent) || AUCUN };
    const carriere = Object.keys(parcoursDe(e.ent))[0];
    const offerts = carriere ? divinitesOffertes(carriere) : [];
    return offerts.length && e.brouillon ? { liste: arbre(offerts), valeur: diviniteDuSuivi(e.brouillon) ?? '', verrou: verrou('dieu') } : undefined;
  }

  /** Les données du seul onglet ouvert pour le PNJ en cours. MyEdO/game#5815, MyEdO/game#6541 */
  function saisie(onglet: Onglet, reserves: ReadonlySet<string>): OngletDAtelier {
    const ent = e.ent;
    const sb = ent.statblock;
    switch (onglet) {
      case 'origine': {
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
          const etapes = Object.entries(parcoursDe(ent));
          const ouvertesApres = (avant: Parcours) => {
            const deLaRace = new Set(carrieresOuvertes(espece, false, avant).map((o) => o.id));
            return carrieresOuvertes(espece, e.ignorer, avant).map((o) => (deLaRace.has(o.id) ? o : { ...o, label: `${o.label} (hors race)` }));
          };
          base.parcours = {
            ignorer: e.ignorer, ajout: !!ouvertesApres(parcoursDe(ent)).length, tirage: e.mode === 'heros',
            verrous: (['carriere', 'classe', 'niveau'] as const).flatMap((k) => verrou(k) ?? []),
            talents: e.mode === 'carriere' ? talentsDeCarriereDe(ent) : undefined,
            etapes: etapes.map(([id, niveau], rang) => {
              const ouvertes = ouvertesApres(Object.fromEntries(etapes.slice(0, rang)));
              return {
                id, niveau, carrieres: arbre(ouvertes.some((o) => o.id === id) ? ouvertes : [{ id, label: libelleDe('careers', id) }, ...ouvertes], parGroupe('careers')),
                niveaux: arbre(niveauxDeLaCarriere(id).map((n) => ({ id: String(n.niveau), label: `${n.niveau} · ${n.label}` }))),
              };
            }),
          };
        }
        return {
          onglet, modes: MODES, mode: e.mode, aReprendre: !!brouillonSuivi(), profil: base, aides: aides(), gabarits: gabarits(),
          variation: e.mode !== 'heros' ? [ficheDIndividuNomme(ent) ? t('ecran.editeur.combat.tirageDuNomme') : undefined, !!ent.combat?.randomChars] : undefined,
        };
      }
      case 'identite': return { onglet, identite: {
        nom: ent.label ?? '', nomParDefaut: nomDe(ent), genre: ent.appearance?.sex ?? '', peuple: peuple(),
        nomFige: verrou('nom'), genreFige: verrou('genre'), sousTitre: e.sousTitre, sousTitreParDefaut: sousTitreDOffice(ent),
        apparence: e.apparence, description: e.description, notes: e.notes,
      } };
      case 'caracteristiques': return {
        onglet, grille: grille(),
        ...(sb ? { statbloc: sorteDuStatbloc(sb, SORTES_DU_STATBLOC[0]) } : { competences: competences() }),
      };
      case 'talents': return {
        onglet, carriere: talentsDeCarriere(),
        ...(sb ? { statbloc: { talents: sorteDuStatbloc(sb, SORTES_DU_STATBLOC[1]), traits: sorteDuStatbloc(sb, SORTES_DU_STATBLOC[2]) } } : { talents: talents(), traits: traits() }),
        mutations: liste('Mutations', 'Ajouter une mutation', 'mutation', 'mutations', ent.mutations ?? [], mutationsDuCatalogue(), parGroupe('mutations'), (id) => libelleDe('mutations', id)),
      };
      case 'equipement': return { onglet, possessions: possessions(), bourse: bourse() };
      case 'magie': return { onglet, magie: magie(reserves) };
    }
  }

  /** Les entrées de la sorte `sorte` du statbloc `sb`, chacune retirable et ses champs saisis, et la liste qui en ajoute
   *  une. */
  function sorteDuStatbloc(sb: Statbloc, [sorte, titreDeLaSorte, champs]: (typeof SORTES_DU_STATBLOC)[number]) {
    const offerts: Record<SorteDuStatbloc, Choix[]> = { skills: competencesDuCatalogue(), talents: talentsDuCatalogue(), traits: traitsDuCatalogue() };
    return {
      sorte, titre: titreDeLaSorte, offerts: arbre(offerts[sorte]),
      entrees: entreesDu(sb, sorte).map((x) => ({
        nom: libelleDe(sorte, String(x.id)), champs: champs.map(([cle, libelle, nature]) => ({ cle, libelle, nature, valeur: x[cle] })),
      })),
    };
  }

  /** La grille des Caractéristiques du PNJ (`grilleDuPersonnage`) : Profil, Augm., Modif., Total sur M, chaque
   *  Caractéristique (son nom au survol, « * » si sa carrière la fait progresser) et B ; le profil saisi d'un statbloc,
   *  les augmentations saisies d'un PNJ façon PJ ; ses Blessures calculées ou saisies. MyEdO/game#5815 */
  function grille(): DonneesDuCatalogue<'grille'> | undefined {
    const g = grilleDuPersonnage(e.ent);
    if (!g) return undefined;
    const sb = e.ent.statblock;
    return [[
      { cle: 'M', libelle: 'Mouvement', total: g.mouvement, ...(sb ? { saisie: 'profil', profil: sb.char.M } : {}) },
      ...g.caracteristiques.map((x) => sb ? { ...x, saisie: 'profil' as const, profil: sb.char[x.cle] } : { ...x, saisie: 'augm' as const }),
      { cle: 'B', libelle: 'Blessures', total: g.blessures, ...(sb && sb.char.B !== undefined ? { saisie: 'profil', profil: sb.char.B } : {}) },
    ], sourcesDesModificateurs(e.ent), sb ? sb.char.B === undefined : undefined];
  }

  /** Les choix spécialisés d'un Talent ou d'une Compétence à ajouter ou à modifier. MyEdO/game#5815 */
  function ajout(sorte: 'skills' | 'talents', offerts: readonly Choix[]) {
    const id = e.aSpecialiser?.sorte === sorte ? e.aSpecialiser.id : undefined;
    return { offerts: arbre(offerts), ...(id === undefined ? {} : { attendu: { id, options: arbre(specialisationsDe(sorte, id)!), libre: specialisationLibre(sorte, id) } }) };
  }

  function designation(sorte: 'skills' | 'talents', x: { id: string; spec?: string; deLAuteur: boolean }) {
    const specs = x.deLAuteur ? specialisationsDe(sorte, x.id) : undefined;
    return {
      cle: refKey(x.id, x.spec),
      ...(specs ? { specialisation: { nom: libelleDe(sorte, x.id), options: arbre(specs), valeur: x.spec ?? '', libre: specialisationLibre(sorte, x.id) } } : {}),
    };
  }

  function competences(): DonneesDuCatalogue<'competences'> {
    const noms = new Map(grilleDuPersonnage(e.ent)?.caracteristiques.map((x) => [x.cle, x.libelle]));
    const lignes = competencesDuPersonnage(e.ent).map((x) => ({ ...x, ...designation('skills', x), nomDeLaCaracteristique: noms.get(x.caracteristique) ?? '' }));
    return [lignes, ajout('skills', competencesDuCatalogue())];
  }

  function talents(): DonneesDuCatalogue<'talents'> {
    const lignes = talentsDuPersonnage(e.ent).map((x) => ({ ...x, ...designation('talents', x) }));
    return [lignes, ajout('talents', talentsDuCatalogue())];
  }

  function traits(): DonneesDuCatalogue<'traits'> | undefined {
    if (e.ent.heros) return undefined;
    return [traitsDAuteur(e.ent).map((x) => {
      const specs = specialisationsDe('traits', x.id);
      return specs ? { ...x, precisions: { options: arbre(specs), libre: specialisationLibre('traits', x.id) } } : x;
    }), arbre(traitsDuCatalogue()), traitsAProposer(e.ent)];
  }

  function talentsDeCarriere(): DonneesDuCatalogue<'talentsDeCarriere'> | undefined {
    if (e.mode !== 'carriere' && e.mode !== 'heros') return undefined;
    return [talentsDeCarriereNonPris(e.ent).map((n) => ({
      ...n, titre: `${libelleDe('careers', n.carriere)} ${n.niveau}. ${n.libelle}`,
    }))];
  }

  /** Les carrières du parcours jusqu'au niveau atteint et les aides appliquées. MyEdO/game#5815 */
  function peuple(): DonneesDuCatalogue<'peuple'> | undefined {
    if (e.mode !== 'profil' && e.mode !== 'statbloc') return undefined;
    const duProfil = especesDuProfil(e.ent);
    return [arbre(duProfil.length ? duProfil : especesDeCreation()), especeDuPersonnage(e.ent) ?? ''];
  }

  function aides(): DonneesDuCatalogue<'aides'> | undefined {
    if (!ficheDeProfil(e.ent)) return undefined;
    const toutes = aidesDeCreation();
    const choisie = toutes.find((a) => cleDAide(a) === e.aide);
    const offertes = arbre(toutes.map((a) => ({ id: cleDAide(a), label: a.label })), (id) => [SORTES_D_AIDES[id.split(':')[0] as Aide['sorte']]]);
    return [offertes, e.aide, choisie?.sorte === 'modele'
      ? { choix: arbre([1, 2, 3, 4].map((n) => ({ id: String(n), label: String(n) }))), valeur: e.niveauDAide } : undefined];
  }

  /** CRB 113 ; MyEdO/game#6005, #6541 */
  function gabarits(): DonneesDuCatalogue<'gabarits'> | undefined {
    if (!ficheDeProfil(e.ent)) return undefined;
    const offerts = gabaritsOfferts(e.ent);
    const liste = gabaritsDuPersonnage(e.ent).map((g) => ({ ...g, choix: g.choix.map((c) => ({ ...c, valeurs: arbre(c.valeurs) })) }));
    return [liste, arbre(offerts, (id) => [offerts.find((o) => o.id === id)?.group])];
  }

  /** Les possessions groupées par catégorie du Compendium, les objets hors catalogue à part. MyEdO/game#5816 */
  function possessions(): DonneesDuCatalogue<'possessions'> {
    const rayons = new Map<string, PossessionDuPersonnage[]>();
    for (const p of possessionsDuPersonnage(e.ent)) {
      const categorie = p.id ? parSousTitre('trappings')(p.id)[0] ?? AUTRES_OBJETS : AUTRES_OBJETS;
      rayons.set(categorie, [...(rayons.get(categorie) ?? []), p]);
    }
    const ordre = [...Object.keys(COLONNES_DES_POSSESSIONS), AUTRES_OBJETS];
    const ranges = [...rayons].sort(([a], [b]) => (ordre.indexOf(a) + 1 || ordre.length) - (ordre.indexOf(b) + 1 || ordre.length)).map(([categorie, liste]) => {
      const colonnes = COLONNES_DES_POSSESSIONS[categorie] ?? ['Enc'];
      const fait = ({ id }: PossessionDuPersonnage, c: string) => {
        const v = !id ? undefined : c === 'Groupe' ? parSousTitre('trappings')(id)[1] : faitsDuCodex('trappings', id)[c];
        return !v ? [] : c === 'Groupe' || c === 'Emplacement' ? [v] : [`${c === 'Enc' ? 'Encombrement' : c} ${v}`];
      };
      return {
        titre: categorie,
        lignes: liste.map((p) => ({
          cle: cleDePossession(p), libelle: p.libelle, faits: colonnes.flatMap((c) => fait(p, c)).join(' · '), nombre: p.nombre, retirable: !!p.id || p.deLAuteur,
        })),
      };
    });
    return [ranges, arbre(possessionsDuCatalogue(), parSousTitre('trappings'))];
  }

  function bourse(): DonneesDuCatalogue<'bourse'> {
    const { ecrite, fiche } = bourseDuPersonnage(e.ent);
    const pieces = SORTES_DE_PIECES.map(([sorte, cle]) => {
      const [abr, nom] = PIECES_DE_LA_BOURSE[sorte];
      return { sorte, cle, abr, nom, valeur: ecrite ? String(ecrite[cle]) : '', attente: String(fiche[cle]) };
    });
    return [pieces, refusDeTirerLaBourse(e.ent)];
  }

  /** Les sorts connus et la réserve de chaque liste ouverte par le profil. MyEdO/game#5816 */
  function magie(reserves: ReadonlySet<string>) {
    const aucun = { id: AUCUN, label: 'Aucun' };
    const ecrits = sortsEcrits(e.ent);
    const { listes, autres } = sortsDuPersonnage(e.ent);
    const rayon = (titre: string, ids: readonly string[]) => ({
      titre,
      lignes: ids.map((id) => {
        const faits = faitsDuCodex('spells', id);
        return { cle: id, libelle: libelleDe('spells', id), faits: FAITS_DU_SORT.flatMap((c) => (faits[c] ? [`${c} ${faits[c]}`] : [])).join(' · '), retirable: !!ecrits?.includes(id) };
      }),
    });
    const ajout = (id: string) => {
      const ni = faitsDuCodex('spells', id).NI;
      return { id, libelle: `${libelleDe('spells', id)}${ni ? ` · NI ${ni}` : ''}` };
    };
    return {
      domaines: arbre([aucun, ...domainesDesArcanes()]), domaine: domaineDuPersonnage(e.ent) || AUCUN, dieu: champDuDieu(aucun),
      aFaire: aFaireEnMagie(e.ent), tenus: [...listes.map((l) => rayon(l.libelle, l.connus)), rayon('Autres sorts', autres)],
      reserves: ecrits ? listes.filter((l) => l.reserve.length).map((l) => ({ ...l, ouverte: reserves.has(l.cle), sorts: l.reserve.map(ajout) })) : [],
      offerts: ecrits ? arbre(entreesDuCodex('spells'), parSousTitre('spells')) : undefined,
    };
  }

  function liste(titreDeLaListe: string, attente: string, sorte: string, codex: CleDuCodex, tenus: readonly string[], offerts: readonly Choix[], chemin: (id: string) => readonly (string | undefined)[], libelle: (id: string) => string): DonneesDuCatalogue<'liste'> {
    return [titreDeLaListe, attente, sorte, codex, tenus.map((id) => ({ id, libelle: libelle(id) })), arbre(offerts.filter((o) => !tenus.includes(o.id)), chemin)];
  }

  /** Le sous-titre de `p` dans Mes personnages : le sien, sinon celui d'office. */
  const sousTitreDe = (p: PnjGarde): string => p.sousTitre || sousTitreDOffice(p.entite);
  /** Ce que Mes personnages montre de `p` : sa figure, son nom, son sous-titre et sa valeur. Un réglage enregistré
   *  remplace l'objet, donc le recalcule. */
  const presenter = memoParIdentite((p: PnjGarde) => {
    const valeur = valeurDuPersonnage(p.entite);
    return { id: p.entite.id, nom: nomDe(p.entite), sousTitre: sousTitreDe(p), figure: figureDuPersonnage(p.entite), valeur: valeur === undefined ? '' : Math.round(valeur).toLocaleString('fr-FR') };
  });

  /** Mes personnages, chacun à son rang du document ; à partir de `SEUIL_DU_FILTRE`, filtrés par la recherche (nom,
   *  sous-titre, notes). MyEdO/game#5817 */
  function personnagesMontres() {
    const ouvert = rangOuvert();
    const lignes = e.mes.map((p, rang) => ({ ...presenter(p), rang, notes: p.notes, ouvert: rang === ouvert, choisi: !!e.choisis?.has(rang) }));
    if (e.mes.length < SEUIL_DU_FILTRE) return lignes;
    const mots = motsDuFiltre(e.recherche);
    return lignes.filter((l) => {
      const texte = pourLeFiltre([l.nom, l.sousTitre, l.notes ?? ''].join(' '));
      return mots.every((m) => texte.includes(m));
    });
  }

  /** La scène de la rencontre `nom`, dont l'hôte montre le terrain, et ce que ses gestes en écrivent. */
  function rencontre(nom: string): ReturnType<ProjetDAtelier['rencontre']> {
    const r = e.rencontres.find((x) => x.nom === nom)!;
    return {
      combat: r.combat,
      edition: (tenue) => (tenue && sceneEditee(tenue) === r.scene ? tenue : editionDeLaRencontre(r.nom, r.scene)),
      editer(s: SessionDEdition) {
        const scene = sceneEditee(s);
        if (scene === r.scene) return;
        pageDesRencontres.effacer(r.nom);
        r.scene = scene;
        enregistrer();
      },
    };
  }

  /** Le document à télécharger : les seuls personnages choisis, celui de la fiche ouverte, ou le document entier. */
  function exporter(quoi: Parameters<ProjetDAtelier['exporter']>[0]) {
    if (quoi === 'tout') return { nom: 'Atelier des PNJ', contenu: ecrireLeDocument(e.mes, e.rencontres, ecartes) };
    const pnj = quoi === 'fiche' ? [courant()] : selection();
    return { nom: pnj.length === 1 ? nomDe(pnj[0].entite) : `Mes personnages (${pnj.length})`, contenu: ecrireLeDocument(pnj, []) };
  }

  /** L'acteur Foundry du PNJ courant, son encadré en biographie ; `undefined` s'il est refusé. MyEdO/game#7946 */
  async function exporterPourFoundry() {
    const p = courant();
    const { acteurFoundry } = await import('./foundry');
    const h = habillageDe(p);
    const acteur = acteurFoundry(p.entite, { biographie: [h.sousTitre, p.apparence, h.description].flatMap((x) => (x ? [x] : [])), notes: p.notes });
    return acteur && { nom: `${acteur.name} (Foundry)`, contenu: JSON.stringify(acteur, null, 1) };
  }

  /** Le PNJ courant, neuf, tiré par le noyau (`tirageDuHasard`) hors des champs figés par leur cadenas `c`, son profil
   *  varié, ses Traits au choix précisés, son nom tiré ; son mode, ses options d'impression, son apparence et sa bourse gardés. MyEdO/game#5817 */
  function tirerAuHasard(c: ReadonlySet<Cadenas>): void {
    const graine = tirerUneGraine();
    const etapes = Object.entries(parcoursDe(e.ent));
    const [carriere, niveau] = etapes[etapes.length - 1] ?? [];
    const espece = e.mode === 'heros' ? e.ent.heros?.species.id : especeDuPersonnage(e.ent);
    const classe = c.has('classe') && carriere ? classeDeLaCarriere(carriere) : undefined;
    const divinite = c.has('dieu') && e.brouillon ? diviniteDuSuivi(e.brouillon) : undefined;
    const figes: Figes = {
      ...(c.has('profil') && espece ? { espece } : {}), ...(c.has('carriere') && carriere ? { carriere } : {}), ...(classe ? { classe } : {}), ...(divinite ? { divinite } : {}),
    };
    const tire = tirageDuHasard(graine, figes);
    const niveaux = niveauxDeLaCarriere(tire.carriere).map((n) => n.niveau);
    const ouverteDEmblee = niveaux[0] === 1;
    const parcours = {
      ...(ouverteDEmblee ? {} : Object.fromEntries(etapes.slice(0, -1))),
      [tire.carriere]: Math.min(Math.max(c.has('niveau') && niveau ? niveau : tire.niveau, niveaux[0]), niveaux[niveaux.length - 1]),
    };
    const { label: nom, appearance } = e.ent;
    aUnIdLibre();
    Object.assign(e, { aides: undefined, aSpecialiser: undefined, notes: '', sousTitre: '', description: '' });
    if (e.mode === 'heros') auParcours(parcours, { espece: tire.espece, divinite: ouverteDEmblee ? tire.divinite : undefined, graine });
    else {
      const tenu = c.has('profil') ? { profil: e.ent.creature?.id ?? e.profil, espece: tire.espece } : auBestiaire(tire.espece, tire.carriere);
      Object.assign(e, deCarriere(e.ent.id, tenu.profil, tenu.espece, parcours, graine));
    }
    e.ent = identifie(auxTraitsPrecises(e.ent, graine), c.has('genre') && appearance?.sex ? appearance.sex : tire.sexe, graine, c.has('nom') ? nom : undefined);
  }

  /** L'espèce `espece` d'un PNJ de la carrière `carriere` et le profil du bestiaire qui la désigne ; sans lui, la première
   *  espèce ouverte à la carrière qu'un profil désigne ; sans elle, `espece` au premier profil du bestiaire. */
  function auBestiaire(espece: string, carriere: string): { espece: string; profil: string } {
    const ouvertes = especesDeCreation().map((s) => s.id).filter((id) => carrieresOuvertes(id, false).some((x) => x.id === carriere));
    for (const id of [espece, ...ouvertes]) {
      const profil = profilDeLEspece(id);
      if (profil) return { espece: id, profil };
    }
    return { espece, profil: premier };
  }

  /** Le PNJ de carrière d'id `id` : le profil `profil` du bestiaire, d'espèce `espece`, au parcours `parcours`, varié sur
   *  la graine `graine`. */
  const deCarriere = (id: string, profil: string, espece: string, parcours: Parcours, graine: number): Pick<Etat, 'ent' | 'mode' | 'profil'> =>
    ({ mode: 'carriere', profil, ent: varie(auProfil(dEspece(personnageDuProfil(profil, id), espece), profil, parcours), true, graine) });

  /** L'aide de création choisie appliquée au PNJ `de`, qui passe en Statbloc : son statbloc d'avant les aides gardé pour
   *  la réappliquer, et la note du modèle de carrière (`noteDuModele`) à la place de la précédente. */
  function aide(de: Pick<Etat, 'ent' | 'aide' | 'niveauDAide' | 'aides' | 'notes'>): Pick<Etat, 'ent' | 'mode' | 'aides' | 'notes'> {
    const choisie = aidesDeCreation().find((x) => cleDAide(x) === de.aide)!;
    const base = de.aides?.base ?? statblocDe(de.ent);
    const choisies: AidesChoisies = { ...de.aides?.choisies, [choisie.sorte]: { id: choisie.id, niveau: de.niveauDAide } };
    const { ent, modele } = appliquerLesAides(auNomFixe(de.ent), base, choisies);
    const notes = modele ? [...de.notes.split('\n').filter((l) => l && !l.startsWith(PREFIXE_DU_MODELE)), noteDuModele(modele)].join('\n') : de.notes;
    return { ent, mode: 'statbloc', aides: { base, choisies }, notes };
  }

  /** Garde le personnage neuf qu'un autre remplace, s'il a changé depuis sa naissance (`e.ne`), et le dit. MyEdO/game#7794 */
  function garderLeRemplace(): void {
    if (!e.ouvert || rangOuvert() >= 0) return;
    const p = aGarder();
    const { cadenas: _c, ...ne } = e.ne!;
    if (!memeJsonCanonique({ ...ne, entite: aLIdentifiant(auNomFixe(ne.entite), e.ent.id) }, p) && garder([p])) e.message = `La fiche que vous aviez modifiée est gardée dans Mes personnages : ${nomDe(p.entite)}.`;
  }

  /** Un PNJ neuf, d'id libre, à la place du personnage ouvert (`garderLeRemplace`) : la saisie vidée, ses descriptions gardées, au premier profil du bestiaire. */
  function nouveau(): void {
    garderLeRemplace();
    Object.assign(e, { mode: 'profil', profil: premier, ignorer: false, notes: '', sousTitre: '', apparence: '', description: '', apparenceDansLEncadre: false, notesDansLEncadre: false, bourseDansLEncadre: false, ouvert: true, cadenas: undefined, aides: undefined, aSpecialiser: undefined, aide: cleDAide(aidesDeCreation()[0]), niveauDAide: 1 });
    e.ent = personnageDuProfil(premier, e.ent.id);
    aUnIdLibre();
  }

  /** Le PNJ neuf d'id `ident` de l'entrée `cle` de « Quel PNJ ? » (`arbreDesPnj`), sexe et nom tirés, et ce que la page
   *  tient de lui hors de son entité ; le personnage ouvert n'en sait rien : le profil
   *  du bestiaire, nommé tel quel s'il est un individu nommé ou n'est d'aucune espèce ; le Niveau de carrière, d'une
   *  espèce tirée parmi celles qui l'offrent (`recrueDeLaCarriere`, `auBestiaire`) ; le modèle de carrière au Niveau 1, sur
   *  le premier profil du bestiaire.
   *  MyEdO/game#6554 */
  function pnjDe(cle: string, ident = 'pnj-0'): Partial<Etat> & Pick<Etat, 'ent'> {
    const graine = tirerUneGraine();
    const { id: source, spec: id } = parseRefKey(cle);
    const sexe = makeRNG(graine).int(0, 1) ? 'F' : 'M';
    if (id === undefined || source === 'profil') {
      const profil = id ?? premier;
      const brut = personnageDuProfil(profil, ident);
      const ent = especesDuProfil(brut).length && !ficheDIndividuNomme(brut) ? identifie(brut, sexe, graine) : brut;
      return id === undefined ? { profil, aide: cle, ...aide({ ent, aide: cle, niveauDAide: 1, notes: '' }) } : { profil, ent };
    }
    const { speciesId: tiree } = leve(recrueDeLaCarriere(newDraft(graine, catalogue()), id), 'career');
    const { espece, profil } = auBestiaire(tiree, id);
    const pris = deCarriere(ident, profil, espece, { [id]: Number(source) }, graine);
    return { ...pris, ent: identifie(pris.ent, sexe, graine) };
  }

  /** Ouvre le PNJ neuf (`nouveau`) de l'entrée `cle` de « Quel PNJ ? » (`pnjDe`). */
  function prendre(cle: string): void {
    nouveau();
    Object.assign(e, pnjDe(cle, e.ent.id));
  }

  /** Le brouillon `rendu` d'une création engagée, au PNJ courant : neuf (`nouveau`), ou repris du brouillon `avant` que
   *  sa fiche suivait (`selonLeBrouillon`) ; sa divinité, celle de son Talent de carrière, sinon celle qu'il tenait
   *  (`suiviALaDivinite`) ; il est gardé (`garderLeCourant`), et sa fiche refaite et chaque carrière
   *  retirée (`etapeFermee`) se disent. Une fiche refusée se dit et n'écrit rien.
   *  MyEdO/game#7427 */
  function garderLaCreation(rendu: CreatorDraft, avant: BrouillonSuivi | undefined): void {
    e.message = '';
    let ent: SceneEntity;
    let apres: BrouillonSuivi;
    try {
      apres = suiviALaDivinite(rendu, diviniteDuSuivi({ brouillon: rendu, divinite: avant && diviniteDuSuivi(avant) }));
      ent = avant ? selonLeBrouillon(e.ent, avant, apres) : faconPJ(personnageDuProfil(premier), apres, { [rendu.careerId]: 1 });
    } catch {
      e.message = 'Fiche refusée : ces choix ne font pas un personnage complet.';
      return;
    }
    const neuves = avant ? [avant.brouillon.speciesId !== rendu.speciesId && 'sa nouvelle espèce', avant.brouillon.careerId !== rendu.careerId && 'sa nouvelle carrière'].filter((x) => x) : [];
    const [, ...suivantes] = Object.entries(avant ? e.ent.heros!.carrieres : {});
    const gardees = ent.heros!.carrieres;
    const dits = [
      ...(neuves.length ? [`Sa fiche est refaite pour ${neuves.join(' et ')}.`] : []),
      ...suivantes.filter(([id]) => !(id in gardees)).map(([id, niveau]) => `${libelleDe('careers', id)} retirée : ${etapeFermee(rendu.speciesId, { ...gardees, [id]: niveau })!.raison}.`),
    ];
    if (!avant) nouveau();
    const { entite: { id }, brouillon: _b, divinite: _d, ...enveloppe } = courant();
    ouvrir({ ...identiteDuBrouillon(aLIdentifiant(ent, id), enveloppe, avant?.brouillon, apres.brouillon), ...apres });
    garderLeCourant();
    e.message = [e.message, ...dits].join(' ');
  }

  /** Garde le PNJ courant dans Mes personnages, à la place du gardé de même id ; ses cadenas s'en vont. */
  function garderLeCourant(): void {
    if (!garder([aGarder()])) return;
    e.cadenas = undefined;
    e.message ||= `${nomDe(e.ent)} est gardé.`;
  }

  /** Enregistre le personnage ouvert, s'il est gardé et a changé ; fautif, le document garde sa dernière version admise,
   *  et c'est dit. */
  function enregistrerLesReglages(): void {
    const rang = rangOuvert();
    if (rang < 0) return;
    const p = aGarder();
    if (memeJsonCanonique(p, e.mes[rang])) return;
    const fautes = fautesDuPersonnage(p.entite);
    if (fautes.length) {
      e.message = [e.message, `Réglage non enregistré : ${fautes.map(fauteLisible).join(' ; ')}`].filter(Boolean).join(' ');
      return;
    }
    e.mes[rang] = p;
    enregistrer();
  }

  /** Joue le geste `a`, puis enregistre ce qu'il change au personnage gardé qui est ouvert. */
  function jouer(a: string, saisie: SaisieDAtelier): void {
    geste(a, saisie);
    if (NAISSANCES.has(a)) e.ne = courant();
    enregistrerLesReglages();
  }

  /** Les personnages gardés que vise un geste (« Supprimer », « Ajouter à une rencontre ») : les choisis, ou celui qui est ouvert. */
  const vises = (choisies: boolean): PnjGarde[] => (choisies ? selection() : e.mes.slice(rangOuvert(), rangOuvert() + 1));

  /** Les Augmentations ou le rang que dit la saisie `valeur`, de 0 à `AUGMENTATIONS_AU_PLUS` ; hors de là, le dit. */
  function augmentation(valeur: string): number {
    const n = Number(valeur) || 0;
    if (n < 0) e.message = 'Une valeur sous 0 revient à 0.';
    if (n > AUGMENTATIONS_AU_PLUS) e.message = `Une valeur au-dessus de ${AUGMENTATIONS_AU_PLUS} revient à ${AUGMENTATIONS_AU_PLUS}.`;
    return Math.min(AUGMENTATIONS_AU_PLUS, Math.max(0, n));
  }

  function geste(a: string, saisie: SaisieDAtelier): void {
    const { valeur, i } = saisie;
    e.message = '';
    const statblocAvant = e.ent.statblock;
    switch (a) {
      case 'auHasard':
        nouveau();
        e.cadenas = new Set();
        tirerAuHasard(e.cadenas);
        break;
      case 'unAutre': tirerAuHasard(e.cadenas!); break;
      case 'partirDeRien':
        nouveau();
        e.mode = 'statbloc';
        e.ent = aPartirDeRien(e.ent);
        e.avant = courant();
        break;
      case 'modifier': e.avant = courant(); return;
      case 'annulerLesChangements': ouvrir(e.avant!); break;
      case 'quelPnj': prendre(valeur); e.message = [e.message, `Voici ${auNomFixe(e.ent).label}.`].filter(Boolean).join(' '); return;
      case 'cadenas': {
        const k = saisie.k as Cadenas;
        const cadenas = e.cadenas!;
        if (cadenas.has(k)) cadenas.delete(k);
        else {
          cadenas.add(k);
          if (k === 'carriere') cadenas.delete('classe');
          if (k === 'classe') cadenas.delete('carriere');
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
      case 'choisirPlusieurs': e.choisis = new Set(); return;
      case 'finirDeChoisir': e.choisis = undefined; return;
      case 'toutChoisir': e.choisis = new Set(personnagesMontres().map((l) => l.rang)); return;
      case 'aucunChoisir': e.choisis = new Set(); return;
      case 'troupeNombre': e.troupe.nombre = Math.min(30, Math.max(2, Math.trunc(Number(valeur)) || 2)); return;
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
        if (mode === 'carriere') e.ent = auxGabarits(e.ent, []);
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
        const quitte = e.mode;
        Object.assign(e, aide(e));
        const { label } = aidesDeCreation().find((x) => cleDAide(x) === e.aide)!;
        e.message = `${label} appliqué${quitte === 'statbloc' ? '' : ' : le PNJ passe en « Saisi à la main », son profil et ses listes s’y éditent'}.`;
        return;
      }
      case 'espece': auParcours(e.mode === 'heros' ? {} : parcoursDe(e.ent), { espece: valeur }); break;
      case 'ignorer': e.ignorer = saisie.cochee; break;
      case 'carriere': case 'niveau': {
        const rang = saisie.rang;
        const etapes = Object.entries(parcoursDe(e.ent));
        etapes[rang] = a === 'carriere' ? [valeur, niveauxDeLaCarriere(valeur)[0].niveau] : [etapes[rang][0], Number(valeur)];
        auParcours(Object.fromEntries(etapes), { divinite: diviniteGardee(etapes[0]?.[0], false) });
        break;
      }
      case 'ajouterCarriere': {
        const p = parcoursDe(e.ent);
        const libre = carrieresOuvertes(e.mode === 'heros' ? e.ent.heros?.species.id : especeDuPersonnage(e.ent), e.ignorer, p).find((o) => !(o.id in p));
        if (libre) auParcours({ ...p, [libre.id]: niveauxDeLaCarriere(libre.id)[0].niveau }, { divinite: diviniteGardee(Object.keys(p)[0], false) });
        break;
      }
      case 'retirerCarriere': {
        const rang = saisie.rang;
        const reste = Object.entries(parcoursDe(e.ent)).filter((_, k) => k !== rang);
        auParcours(Object.fromEntries(reste), { divinite: diviniteGardee(reste[0]?.[0], false) });
        break;
      }
      case 'nom': e.ent = nomme(e.ent, valeur); break;
      case 'tirerNom': e.ent = nomme(e.ent, nomTire(e.ent, tirerUneGraine())); break;
      case 'sexe': e.ent = duSexe(e.ent, saisie.k as 'M' | 'F'); break;
      case 'apparence': e.apparence = valeur; break;
      case 'sousTitre': e.sousTitre = valeur; break;
      case 'peuple': e.ent = dEspece(e.ent, valeur); break;
      case 'tirerApparence': {
        const tiree = avecApparenceTiree(e.ent, tirerUneGraine());
        if (tiree === undefined) e.message = 'Ce profil n’est d’aucune espèce dont l’apparence se tire.';
        else Object.assign(e, { ...tiree, apparenceDansLEncadre: true });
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
      case 'traitAPreciser': e.ent = avecLeTrait(e.ent, { id: saisie.k! }); break;
      case 'rangTalent': case 'retirerTalent': {
        const rang = a === 'retirerTalent' ? 0 : augmentation(valeur);
        e.ent = auRangDuTalent(e.ent, parseRefKey(saisie.k!), rang);
        const reste = talentsDuPersonnage(e.ent).find((x) => refKey(x.id, x.spec) === saisie.k);
        if (!rang) e.message = reste ? `${reste.libelle} vient de son profil : il y reste au rang ${reste.rang}.` : 'Talent retiré.';
        break;
      }
      case 'augmCar': e.ent = aLAugmentationDeCaracteristique(e.ent, saisie.k as CharKey, augmentation(valeur)); break;
      case 'blessuresCalculees': e.ent = blessuresCalculees(e.ent, saisie.cochee); break;
      case 'augmComp': e.ent = aLAugmentationDeCompetence(e.ent, parseRefKey(saisie.k!), augmentation(valeur)); break;
      case 'specialisation': e.ent = aLaSpecialisation(e.ent, saisie.sorte as 'skills' | 'talents', parseRefKey(saisie.ref!), valeur); break;
      case 'retirerComp': e.ent = sansLaCompetence(e.ent, parseRefKey(saisie.k!)); break;
      case 'varier': case 'revenir': e.ent = varie(e.ent, a === 'varier', tirerUneGraine()); break;
      case 'retirer': {
        const parcours = parcoursDe(e.ent);
        auParcours(parcours, { divinite: diviniteGardee(Object.keys(parcours)[0], true), graine: tirerUneGraine() });
        break;
      }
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
      case 'qte': {
        const p = possessionDeCle(saisie.k!);
        const tenue = possessionsDuPersonnage(e.ent).find((x) => cleDePossession(x) === saisie.k);
        e.ent = valeur.trim() === '0' ? sansLaPossession(e.ent, p) : aLaQuantite(e.ent, p, Number(valeur));
        if (valeur.trim() === '0') e.message = `« ${tenue?.libelle} » retiré.`;
        break;
      }
      case 'bourse': {
        const lu = (k: keyof Money) => saisie.montants![k];
        const n = (k: keyof Money) => Math.max(0, Math.trunc(Number(lu(k))) || 0);
        e.ent = aLaBourse(e.ent, SORTES_DE_PIECES.every(([, k]) => lu(k) === '') ? undefined : { gold: n('gold'), silver: n('silver'), brass: n('brass') });
        break;
      }
      case 'tirerBourse': e.ent = aLaBourse(e.ent, bourseTiree(e.ent, tirerUneGraine())); e.bourseDansLEncadre = true; break;
      case 'bourseDansLEncadre': e.bourseDansLEncadre = saisie.cochee; break;
      case 'domaine': e.ent = auDomaine(e.ent, valeur === AUCUN ? '' : valeur); break;
      case 'dieu':
        if (e.mode === 'heros') auParcours(parcoursDe(e.ent), { divinite: valeur });
        else e.ent = auDieu(e.ent, valeur === AUCUN ? '' : valeur);
        break;
      case 'ajouterSort': if (valeur) e.ent = avecLesSorts(e.ent, [valeur]); break;
      case 'toutAjouter': e.ent = avecLesSorts(e.ent, sortsDuPersonnage(e.ent).listes.find((l) => l.cle === saisie.k)?.reserve ?? []); break;
      case 'retirerSort': e.ent = sansLeSort(e.ent, saisie.k!); break;
      case 'notes': e.notes = valeur; break;
      case 'garder': garderLeCourant(); break;
      case 'garderLaTroupe': return garderLaTroupe();
      case 'choisir':
        if (!e.choisis!.delete(i)) e.choisis!.add(i);
        return;
      case 'ouvrir': {
        const p = e.mes[i];
        if (!p) return;
        garderLeRemplace();
        return ouvrir(p);
      }
      case 'confirmerSuppression': {
        const otes = new Set(vises(saisie.k === 'selection').map((p) => p.entite.id));
        if (rangOuvert() >= 0 && otes.has(e.ent.id)) e.ouvert = false;
        e.mes = e.mes.filter((p) => !otes.has(p.entite.id));
        e.choisis = undefined;
        enregistrer();
        return;
      }
      case 'recherche': e.recherche = valeur; return;
      default: return;
    }
    if (e.ent.statblock !== statblocAvant) e.aides = undefined;
  }

  /** Garde la troupe du PNJ courant (`e.troupe`) : son Nombre de PNJ d'ids libres, chacun son
   *  nom tiré par le noyau (`nomTire`) si « Noms différents », sinon, ou si chaque tirage est déjà gardé, le
   *  nom du PNJ numéroté (`numerote`), varié si « Profils variés » : son profil (`varie`), ou, créé façon PJ, sa fiche
   *  tirée d'un brouillon neuf sur sa graine (`suiviNeuf`) et portée à son parcours (`faconPJ`) ; elle est choisie dans Mes personnages.
   *  MyEdO/game#5817, MyEdO/game#6606 */
  function garderLaTroupe(): void {
    const { nombre, nomsDifferents, varies } = e.troupe;
    const base = auNomFixe(e.ent);
    const ids: string[] = [];
    const deja = pris();
    for (let k = 1; ids.length < nombre; k++) if (!deja.has(`${e.ent.id}-${k}`)) ids.push(`${e.ent.id}-${k}`);
    const noms = new Set(e.mes.map((p) => nomDe(p.entite)));
    const { brouillon: _b, divinite: _d, cadenas: _c, ...enveloppe } = courant();
    const troupe = ids.map((id): PnjGarde => {
      const graine = tirerUneGraine();
      const premiere = base.heros && Object.keys(base.heros.carrieres)[0];
      const suivi = varies && base.heros ? suiviNeuf(base.heros.species.id, premiere!, graine, diviniteGardee(premiere, true)) : undefined;
      const ent = suivi ? faconPJ(aLIdentifiant(base, id), suivi, base.heros!.carrieres)
        : varies ? varie(aLIdentifiant(base, id), true, graine) : aLIdentifiant(base, id);
      let nom = nomsDifferents ? nomTire(ent, graine) : undefined;
      for (let essai = 1; nom !== undefined && essai < 10 && noms.has(nom); essai++) nom = nomTire(ent, graine + essai);
      if (nom === undefined || noms.has(nom)) nom = numerote(nomDe(base), noms);
      noms.add(nom);
      return { ...enveloppe, entite: nomme(ent, nom), ...(suivi ?? brouillonSuivi()) };
    });
    if (!garder(troupe)) return;
    e.choisis = new Set(troupe.map((p) => e.mes.findIndex((m) => m.entite.id === p.entite.id)));
    e.message ||= `Troupe de ${nombre} gardée.`;
  }

  /** Fait entrer les personnages et les rencontres lus (`reunir`) ; dit combien sont entrés, au participe `fait`, combien
   *  y étaient, ce que la lecture dit, puis chaque homonyme. Le personnage ouvert, neuf, cède son id. Des rencontres seules
   *  mènent à Rencontres, la seule entrée ouverte. MyEdO/game#7794 */
  function garderLaLecture(lu: Lecture, fait: 'importé' | 'converti'): LieuDAtelier | undefined {
    e.message = '';
    const { pnj, rencontres } = reunir({ pnj: e.mes, rencontres: e.rencontres }, lu);
    const [p, r] = [pnj.entres.length, rencontres.entres.length];
    const la = lu.pnj.length + lu.rencontres.length - p - r;
    const neuf = rangOuvert() < 0;
    e.mes = pnj.liste;
    e.rencontres = rencontres.liste;
    enregistrer();
    if (r && !p) pageDesRencontres.ouvrir(r === 1 ? rencontres.entres[0].element.nom : undefined);
    const compte = enListe([...(p ? [`${p} personnage${pluriel(p)}`] : []), ...(r ? [`${r} rencontre${pluriel(r)}`] : [])]);
    e.message = [
      e.message, compte ? `${compte} ${fait}${p ? '' : 'e'}${pluriel(p + r)}.` : `Rien n’est ${fait}.`,
      la ? `${la} y ${la > 1 ? 'étaient' : 'était'} déjà.` : '', ...lu.refus,
      ...rencontres.entres.filter((x) => x.element.nom !== x.de).map((x) => `Rencontre « ${x.de} » : ce nom est pris, elle entre sous « ${x.element.nom} ».`),
    ].filter(Boolean).join('\n');
    if (neuf && rangOuvert() >= 0) aUnIdLibre();
    return p ? 'personnages' : r ? 'rencontres' : undefined;
  }

  /** Garde ce que `lu` a lu (`garderLaLecture`), ou dit l'erreur qui le refuse. */
  function garderOuDire(lu: Lecture | { erreur: string }, fait: 'importé' | 'converti'): LieuDAtelier | undefined {
    if (!('erreur' in lu)) return garderLaLecture(lu, fait);
    e.message = lu.erreur;
    return undefined;
  }
  /** Garde ce que tient un export ; celui de l'ancien atelier se convertit. */
  async function importer(texte: string): Promise<LieuDAtelier | undefined> {
    const lu = lireLeDocument(texte);
    if (!('erreur' in lu) || lu.erreur !== REFUS_DE_LA_VERSION_1) return garderOuDire(lu, 'importé');
    const { convertirLExportV1 } = await import('./conversion-v1');
    return garderOuDire(convertirLExportV1(texte, pris()), 'converti');
  }

  const pageDesRencontres = gestesDesRencontres(e, {
    tirerUneGraine, enregistrer, vises, offre: offreDePnj, neuf: (cle) => pnjDe(cle).ent,
    mien: (p) => ({ cle: p.entite.id, nom: presenter(p).nom, precision: presenter(p).sousTitre }),
    membre: (entite) => ({ ...presenter({ entite }), lire: (objet) => ficheEnSceneDe({ entite }, objet) }),
  });

  return {
    pageDesRencontres,
    onglets: ONGLETS,
    donnees() {
      const p = courant();
      return {
        personnages: e.mes.length, rencontres: e.rencontres.length, message: e.message,
        fiche: e.ouvert ? {
          ...presenter(p), neuve: rangOuvert() < 0, duHasard: !!e.cadenas, modifiee: !!e.avant && !memeJsonCanonique(e.avant, p), lire: (objet) => ficheEnSceneDe(p, objet),
        } : undefined,
      };
    },
    options() {
      const encadre = encadreDe(courant());
      const decrites = 'fautes' in encadre ? [] : sortesDecrites(encadre.fiche, encadre.complements ?? SANS_COMPLEMENT);
      return {
        apparence: e.apparence ? e.apparenceDansLEncadre : undefined, notes: e.notes ? e.notesDansLEncadre : undefined, bourse: e.bourseDansLEncadre,
        longueur: e.descriptions.longueur, longueurs: LONGUEURS,
        sortes: SORTES_DE_DESCRIPTIONS.flatMap(([k, n]) => (decrites.includes(k) ? [[k, n, e.descriptions.sortes.includes(k)]] : [])),
      };
    },
    saisie, saisir: jouer,
    memoriser() {
      const p = e.ouvert ? e.mes[rangOuvert()] ?? courant() : undefined;
      if (!p || !fautesDuPersonnage(p.entite).length) garderLePnjEnCours(p, rangOuvert() < 0 ? e.ne : undefined);
    },
    message: (texte) => { e.message = texte; },
    fiche: ficheDeLaListe,
    personnages: () => ({
      offre: offreDePnj, total: e.mes.length,
      neuf: e.ouvert && rangOuvert() < 0 ? presenter(courant()) : undefined,
      lignes: personnagesMontres(), choisis: e.choisis?.size,
      recherche: e.mes.length < SEUIL_DU_FILTRE ? undefined : e.recherche,
    }),
    aSupprimer: (choisies) => vises(choisies).map((p) => nomDe(p.entite)),
    troupe: () => e.troupe,
    creation(sorte) {
      const graine = tirerUneGraine();
      const suivi = sorte === 'reprise' ? brouillonSuivi() : undefined;
      const avant = suivi && { ...suivi, brouillon: aLIdentiteDe(suivi.brouillon, auNomFixe(e.ent)) };
      return {
        partie: partieDeCreation(graine),
        brouillon: avant?.brouillon ?? { ...newDraft(graine, catalogue()), ...(sorte === 'pnj' ? { pnj: {} } : {}) },
        garder: (rendu) => garderLaCreation(rendu, avant),
      };
    },
    laissees: { lire: lireLesCreations, garder: garderLesCreations },
    rencontre, importer, exporter, exporterPourFoundry, reprendre,
    fiches: (choisies) => (choisies ? selection() : e.ouvert ? [courant()] : []).map(encadreDe),
  };
};

export const demarrer = pageDAtelier(projetDeLAtelier);
if (import.meta.main) demarrer();
