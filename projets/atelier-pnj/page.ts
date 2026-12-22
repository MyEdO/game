/** Configuration de l'Atelier des PNJ. Les gestes modifient l'entité par la façade (`atelier.ts`).
 *  Le noyau fournit la fiche du personnage ou ses fautes. Le projet garde les PNJ, les rencontres
 *  et leur scène, et fournit à l'hôte les données de saisie, d'impression et de placement.
 *  MyEdO/game#5705, MyEdO/game#5706, MyEdO/game#5814, MyEdO/game#5817, MyEdO/game#6541, MyEdO/game#6549 */
import { memoParIdentite } from '../../src/lib/memoParIdentite';
import {
  pageDAtelier, type ProjetDAtelier, type BaseDuPersonnage, type DonneesDuCatalogue, type EncadreDAtelier,
  type OngletDAtelier, type SaisieDAtelier, type SourceDeListe,
} from '../../hotes/pions/pageDAtelier';
import { t } from '../../src/i18n';
import { makeRNG, newDraft, parseRefKey, recrueDeLaCarriere, refKey, humanizeRefus, type CreatorDraft } from '../../src/noyau';
import { memeJsonCanonique } from '../../src/lib/jsonCanonique.mjs';
import { replier } from '../../src/lib/ordre.mjs';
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
  fautesDuPersonnage,
  ficheDeProfil,
  ficheDIndividuNomme,
  ficheDuPersonnage,
  grilleDuPersonnage,
  leve,
  libelleDe,
  mutationsDuCatalogue,
  specialisationLibre,
  specialisationsDe,
  niveauxDeLaCarriere,
  nomme,
  nomTire,
  mesurerLaRencontre,
  ouvrirLaRencontre,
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
  texteDeLEtat,
  traitsDuCatalogue,
  varie,
  statblocDe,
  catalogue,
  sceneEditee,
  selonLeBrouillon,
  survivantsDeLaRencontre,
  type AidesChoisies,
  type CharKey,
  type CleDuProfil,
  type Equipe,
  type IssueDuCombat,
  type MesureDeLaRencontre,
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
  LONGUEURS,
  SORTES_DE_DESCRIPTIONS,
  SORTES_DE_PIECES,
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
  avecLesRencontresDe,
  CADENAS,
  chargerLePnjEnCours,
  chargerMesPnj,
  ecrireLeDocument,
  garderLePnjEnCours,
  garderMesPnj,
  identiteDuBrouillon,
  lireLeDocument,
  rencontreNeuve,
  type Cadenas,
  type PnjGarde,
  type RencontreGardee,
} from './mesPnj';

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
const ONGLETS: [Onglet, string][] = [['identite', 'Identité'], ['caracteristiques', 'Caractéristiques'], ['talents', 'Talents'], ['equipement', 'Équipement'], ['magie', 'Magie'], ['origine', 'Origine']];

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
  /** Un personnage est ouvert : `ent` et son enveloppe sont les siens. Il est gardé si Mes personnages tient son id. */
  ouvert: boolean;
  ent: SceneEntity;
  /** Le personnage tel qu'à l'ouverture de ses réglages, que « Annuler les changements » rend. */
  avant?: PnjGarde;
  mode: Mode;
  /** Le profil du bestiaire repris en quittant la façon PJ. */
  profil: string;
  ignorer: boolean;
  /** Le tirage du PNJ courant : son id `pnj-<tirage>`, la graine de sa fiche façon PJ. */
  tirage: number;
  notes: string;
  rencontre: string;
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
  /** L'ordre de Mes personnages (MyEdO/game#5817). */
  tri: Tri;
  /** Ce que « Garder en troupe » garde (MyEdO/game#5817). */
  troupe: { nombre: number; rencontre: string; nomsDifferents: boolean; varies: boolean };
  /** Ce que dit le dernier combat ou la dernière mesure de chaque rencontre, par son nom (MyEdO/game#5817,
   *  MyEdO/game#6541, MyEdO/game#6546). */
  bilans: Map<string, string>;
  /** Les ennemis d'une rencontre jouée se tiennent aussi à la main (MyEdO/game#6541). */
  ennemisALaMain: boolean;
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

/** Les ordres de Mes personnages, et leur titre. MyEdO/game#5817 */
type Tri = 'ajout' | 'nom' | 'carriere';
const TRIS: [Tri, string][] = [['ajout', 'Ajout'], ['nom', 'Nom'], ['carriere', 'Carrière']];
/** Le titre de chaque cadenas, sur le champ qu'il fige. MyEdO/game#5817 */
const TITRES_DES_CADENAS: Record<Cadenas, string> = { profil: 'le profil ou l’espèce', carriere: 'la carrière', classe: 'la classe de la carrière', niveau: 'le Niveau', nom: 'le nom', genre: 'le genre', dieu: 'le dieu' };


/** Le nombre de personnages gardés à partir duquel leur liste se filtre et se trie. */
const SEUIL_DU_FILTRE = 8;

/** Les camps d'une rencontre et leur titre. */
const CAMPS: [Equipe, string][] = [['allie', 'Alliés'], ['ennemi', 'Ennemis']];
/** L'attente d'un champ qui nomme la rencontre d'un PNJ. MyEdO/game#6549 */
const ATTENTE_DE_LA_RENCONTRE = 'Rencontre (un nom neuf la crée)';
/** Le premier `<base> <n>` que `noms` ne porte pas, `n` compté depuis 1 : le nom d'un homonyme gardé.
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

/** L'abréviation de la clé `k` du profil. */
const abrege = (k: CleDuProfil): string => (k === 'M' ? t('ecran.statbloc.m') : k === 'B' ? t('ecran.statbloc.b') : charAbr(k, catalogue()));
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
    notes: '', rencontre: '', sousTitre: '', apparence: '', description: '', apparenceDansLEncadre: false, notesDansLEncadre: false, bourseDansLEncadre: false,
    descriptions: DESCRIPTIONS_D_OFFICE, mes: lu.pnj, rencontres: lu.rencontres, recherche: '', tri: 'ajout', troupe: { nombre: 5, rencontre: '', nomsDifferents: true, varies: true }, bilans: new Map(), ennemisALaMain: false,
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
        const [, ...suivantes] = Object.keys(parcours);
        const fermee = suivantes.find((id) => !carrieresOuvertes(sp, false).some((c) => c.id === id));
        e.message = `Fiche refusée : ${fermee === undefined ? 'ces choix ne font pas un personnage complet' : `${libelleDe('careers', fermee)}, ${humanizeRefus({ motif: 'especeFermee' }, catalogue())}`}.`;
      }
    } else {
      e.ent = auProfil(espece ? dEspece(e.ent, espece) : e.ent, e.ent.creature?.id ?? e.profil, e.mode === 'carriere' ? p : undefined);
    }
  }

  /** Les ids des PNJ gardés. */
  const pris = (): Set<string> => new Set(e.mes.map((m) => m.entite.id));
  /** Le rang du personnage ouvert dans Mes personnages, -1 s'il est neuf ou si rien n'est ouvert. */
  const rangOuvert = (): number => (e.ouvert ? e.mes.findIndex((m) => m.entite.id === e.ent.id) : -1);

  /** Le PNJ ouvert : son entité, son mode, ses notes, sa rencontre et, créé façon PJ, le brouillon que sa fiche suit. */
  function ouvrir(p: PnjGarde): void {
    e.ouvert = true;
    e.ent = p.entite;
    e.brouillon = p.brouillon && { brouillon: p.brouillon, ...(p.divinite === undefined ? {} : { divinite: p.divinite }) };
    e.mode = p.entite.heros ? 'heros' : p.entite.carrieres ? 'carriere' : p.entite.statblock ? 'statbloc' : 'profil';
    if (p.entite.creature) e.profil = p.entite.creature.id;
    e.aides = undefined;
    e.aSpecialiser = undefined;
    e.notes = p.notes ?? '';
    e.rencontre = p.rencontre ?? '';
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

  const { pnj: enCours, refus: ditDuPnjEnCours } = chargerLePnjEnCours();
  e.message = [...new Set([...lu.refus, ...ditDuPnjEnCours])].join('\n');
  if (enCours) {
    ouvrir(enCours);
    const garde = e.mes[rangOuvert()];
    if (garde && !memeJsonCanonique(garde, { ...enCours, entite: auNomFixe(enCours.entite) })) aUnIdLibre();
  }

  /** La divinité du PNJ courant, si la carrière `carriere` l'offre (`divinitesOffertes`) ; si `figee`, seulement celle
   *  que fige son cadenas. MyEdO/game#6622 */
  const diviniteGardee = (carriere: string | undefined, figee: boolean): string | undefined => {
    const dieu = (!figee || e.cadenas?.has('dieu')) && e.mode === 'heros' && e.brouillon ? diviniteDuSuivi(e.brouillon) : undefined;
    return dieu !== undefined && carriere !== undefined && divinitesOffertes(carriere).some((d) => d.id === dieu) ? dieu : undefined;
  };

  /** Garde le document : Mes personnages, et les rencontres, une neuve pour chaque rencontre qu'un PNJ nomme sans elle
   *  (`avecLesRencontresDe`) ; faux, dit, si le stockage est indisponible. MyEdO/game#6549 */
  function enregistrer(): boolean {
    e.rencontres = avecLesRencontresDe(e.mes, e.rencontres);
    if (garderMesPnj(e.mes, e.rencontres)) return true;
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
    entite: e.ent, ...(e.notes ? { notes: e.notes } : {}), ...(e.rencontre ? { rencontre: e.rencontre } : {}),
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
      lire: (r) => termeDuCodex(r, catalogue()), ...(b === undefined ? {} : { bonusDEndurance: b }), ...(valeur === undefined ? {} : { valeur }), armures: piecesDArmure(f.possessions),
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
          const deLaRace = new Set(carrieresOuvertes(espece, false).map((o) => o.id));
          const ouvertes = carrieresOuvertes(espece, e.ignorer).map((o) => (deLaRace.has(o.id) ? o : { ...o, label: `${o.label} (hors race)` }));
          base.parcours = {
            ignorer: e.ignorer, ajout: !!ouvertes.length, tirage: e.mode === 'heros',
            verrous: (['carriere', 'classe', 'niveau'] as const).flatMap((k) => verrou(k) ?? []),
            talents: e.mode === 'carriere' ? talentsDeCarriereDe(ent) : undefined,
            etapes: Object.entries(parcoursDe(ent)).map(([id, niveau]) => ({
              id, niveau, carrieres: arbre(ouvertes.some((o) => o.id === id) ? ouvertes : [{ id, label: libelleDe('careers', id) }, ...ouvertes], parGroupe('careers')),
              niveaux: arbre(niveauxDeLaCarriere(id).map((n) => ({ id: String(n.niveau), label: `${n.niveau} · ${n.label}` }))),
            })),
          };
        }
        return {
          onglet, modes: MODES, mode: e.mode, aReprendre: !!brouillonSuivi(), profil: base, recapitulatif: recapitulatif(), aides: aides(), gabarits: gabarits(),
          variation: e.mode !== 'heros' ? [ficheDIndividuNomme(ent) ? t('ecran.editeur.combat.tirageDuNomme') : undefined, !!ent.combat?.randomChars] : undefined,
        };
      }
      case 'identite': return { onglet, identite: {
        nom: ent.label ?? '', nomParDefaut: nomDe(ent), genre: ent.appearance?.sex ?? '', peuple: peuple(),
        nomFige: verrou('nom'), genreFige: verrou('genre'), sousTitre: e.sousTitre, sousTitreParDefaut: sousTitreDOffice(ent),
        apparence: e.apparence, description: e.description, notes: e.notes, rencontre: e.rencontre, attente: ATTENTE_DE_LA_RENCONTRE,
      } };
      case 'caracteristiques': return {
        onglet, grille: grille(),
        ...(sb ? { statbloc: sorteDuStatbloc(sb, SORTES_DU_STATBLOC[0]) } : { competences: competences() }),
      };
      case 'talents': return {
        onglet, carriere: talentsDeCarriere(),
        ...(sb ? { statbloc: { talents: sorteDuStatbloc(sb, SORTES_DU_STATBLOC[1]), traits: sorteDuStatbloc(sb, SORTES_DU_STATBLOC[2]) } } : { talents: talents(), traits: traits() }),
        mutations: liste('Mutations', 'mutation', 'mutations', ent.mutations ?? [], mutationsDuCatalogue(), parGroupe('mutations'), (id) => libelleDe('mutations', id)),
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
      { cle: 'M', libelle: 'Mouvement', abrege: abrege('M'), total: g.mouvement, ...(sb ? { saisie: 'profil', profil: sb.char.M } : {}) },
      ...g.caracteristiques.map((x) => sb ? { ...x, saisie: 'profil' as const, profil: sb.char[x.cle] } : { ...x, saisie: 'augm' as const }),
      { cle: 'B', libelle: 'Blessures', abrege: abrege('B'), total: g.blessures, ...(sb && sb.char.B !== undefined ? { saisie: 'profil', profil: sb.char.B } : {}) },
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
    const lignes = competencesDuPersonnage(e.ent).map((x) => ({ ...x, ...designation('skills', x), abrege: charAbr(x.caracteristique, catalogue()) }));
    return [lignes, ajout('skills', competencesDuCatalogue())];
  }

  function talents(): DonneesDuCatalogue<'talents'> {
    const lignes = talentsDuPersonnage(e.ent).map((x) => ({ ...x, ...designation('talents', x) }));
    return [lignes, ajout('talents', talentsDuCatalogue())];
  }

  function traits(): DonneesDuCatalogue<'traits'> | undefined {
    if (e.ent.heros) return undefined;
    return [traitsDAuteur(e.ent), arbre(traitsDuCatalogue()), traitsAProposer(e.ent)];
  }

  function talentsDeCarriere(): DonneesDuCatalogue<'talentsDeCarriere'> | undefined {
    if (e.mode !== 'carriere' && e.mode !== 'heros') return undefined;
    return [talentsDeCarriereNonPris(e.ent).map((n) => ({
      ...n, titre: `${libelleDe('careers', n.carriere)} ${n.niveau}. ${n.libelle}`,
    }))];
  }

  /** Les carrières du parcours jusqu'au niveau atteint et les aides appliquées. MyEdO/game#5815 */
  function recapitulatif() {
    const carrieres = Object.entries(parcoursDe(e.ent)).map(([id, niveau]) => ficheDuCodex('careers', id, Array.from({ length: niveau }, (_, k) => k + 1)));
    const appliquees = Object.entries(e.aides?.choisies ?? {}).flatMap(([sorte, c]) => aidesDeCreation().filter((a) => a.sorte === sorte && a.id === c.id).map(ficheDeLAide));
    return [...carrieres, ...appliquees];
  }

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
    return [rangees, arbre(possessionsDuCatalogue(), parSousTitre('trappings'))];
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
    return {
      domaines: arbre([aucun, ...domainesDesArcanes()]), domaine: domaineDuPersonnage(e.ent) || AUCUN, dieu: champDuDieu(aucun),
      aFaire: aFaireEnMagie(e.ent), tenus: [...listes.map((l) => tableau(l.libelle, l.connus)), tableau('Autres sorts', autres)],
      reserves: ecrits ? listes.filter((l) => l.reserve.length).map((l) => ({ ...l, ouverte: reserves.has(l.cle), sorts: l.reserve.map(ajout) })) : [],
      offerts: ecrits ? arbre(entreesDuCodex('spells'), parSousTitre('spells')) : undefined,
    };
  }

  function liste(titreDeLaListe: string, sorte: string, codex: CleDuCodex, tenus: readonly string[], offerts: readonly Choix[], chemin: (id: string) => readonly (string | undefined)[], libelle: (id: string) => string): DonneesDuCatalogue<'liste'> {
    return [titreDeLaListe, sorte, codex, tenus.map((id) => ({ id, libelle: libelle(id) })), arbre(offerts.filter((o) => !tenus.includes(o.id)), chemin)];
  }

  /** Le sous-titre de `p` dans Mes personnages : le sien, sinon celui d'office. */
  const sousTitreDe = (p: PnjGarde): string => p.sousTitre || sousTitreDOffice(p.entite);
  /** Les noms des rencontres du document, dans l'ordre alphabétique. */
  const rencontres = (): string[] => e.rencontres.map((r) => r.nom).sort((a, b) => a.localeCompare(b));
  /** Ce qu'une ligne de Mes personnages dit de `p` : son nom, son sous-titre et sa valeur. Un réglage enregistré
   *  remplace l'objet, donc le recalcule. */
  const presenter = memoParIdentite((p: PnjGarde) => {
    const valeur = valeurDuPersonnage(p.entite);
    return { nom: nomDe(p.entite), sousTitre: sousTitreDe(p), valeur: valeur === undefined ? '' : Math.round(valeur).toLocaleString('fr-FR') };
  });

  /** Mes personnages, chacun à son rang du document ; à partir de `SEUIL_DU_FILTRE`, filtrés par la recherche (nom,
   *  sous-titre, rencontre, notes) et dans l'ordre choisi. MyEdO/game#5817 */
  function personnagesMontres() {
    const ouvert = rangOuvert();
    const lignes = e.mes.map((p, rang) => ({ ...presenter(p), rang, rencontre: p.rencontre, notes: p.notes, ouvert: rang === ouvert, choisi: !!e.choisis?.has(rang) }));
    if (e.mes.length < SEUIL_DU_FILTRE) return lignes;
    const mots = replier(e.recherche).split(/\s+/).filter(Boolean);
    const montres = lignes.filter((l) => {
      const texte = replier([l.nom, l.sousTitre, l.rencontre ?? '', l.notes ?? ''].join(' '));
      return mots.every((m) => texte.includes(m));
    });
    if (e.tri === 'ajout') return montres;
    const cle = e.tri === 'nom' ? 'nom' : 'sousTitre';
    return montres.sort((x, y) => x[cle].localeCompare(y[cle]));
  }

  const choixDeRencontre = () => ({
    rencontres: arbre(rencontres().map((r) => ({ id: r, label: r }))),
    attente: ATTENTE_DE_LA_RENCONTRE,
  });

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

  /** La rencontre opère sur son document. L'hôte monte la scène et pilote le choix du plateau. */
  function rencontre(nom: string): ReturnType<ProjetDAtelier['rencontre']> {
    const r = e.rencontres.find((x) => x.nom === nom)!;
    let aPoser: number | undefined;
    let sceneRendue: Scene;
    return {
      donnees: () => ({
        ...resumeDeLaRencontre(r), combat: r.combat, refus: refusDeLancer(r), message: e.message, ennemisALaMain: e.ennemisALaMain, combats: COMBATS_MESURES,
        aPoser: e.mes.flatMap((p, rang) => (p.rencontre === r.nom ? [{ nom: nomDe(p.entite), rang, choisi: aPoser === rang }] : [])),
      }),
      edition() {
        sceneRendue = r.scene;
        return editionDeLaRencontre(r.nom, r.scene);
      },
      remplacer(scene) {
        const { scene: plateau, combat } = scene ? { scene, combat: null } : rencontreNeuve(r.nom);
        Object.assign(r, { scene: plateau, combat });
        enregistrer();
      },
      choisir(rang) { aPoser = aPoser === rang ? undefined : rang; },
      poser() {
        if (aPoser === undefined) return;
        const { entite } = e.mes[aPoser];
        aPoser = undefined;
        return entite;
      },
      editer(s: SessionDEdition) {
        const scene = sceneEditee(s);
        const avant = sceneRendue;
        sceneRendue = scene;
        if (r.combat === null || !scene.encounters.some((enc) => enc.id === r.combat)) r.combat = scene.encounters.find((enc) => !avant.encounters.some((a) => a.id === enc.id))?.id ?? null;
        r.scene = scene;
        enregistrer();
        // Seul le personnage neuf arrive enrôlé. MyEdO/game#6549
        const sel = s.sel?.type === 'entity' ? s.sel.id : undefined;
        const neuve = scene.entities.find((x) => x.id === sel && x.kind === 'personnage' && !avant.entities.some((a) => a.id === x.id));
        if (neuve && !membresDe(r).some((m) => m.entityId.id === neuve.id)) return { rencontre: r.combat, enrole: true };
      },
      ennemisALaMain() { e.ennemisALaMain = !e.ennemisALaMain; },
      mesurer() { e.bilans.set(r.nom, suiteDeLaMesure(mesurerLaRencontre(r.scene, r.combat!, tirerUneGraine(), COMBATS_MESURES))); },
      jouer() {
        const { partie, recus } = ouvrirLaRencontre(r.scene, r.combat!, tirerUneGraine(), e.ennemisALaMain);
        return {
          partie, recus,
          fin(issue) {
            e.bilans.set(r.nom, suiteDeLaRencontre(issue, texteDeLEtat));
            partie.partie.fermer();
          },
        };
      },
    };
  }

  /** Le document à télécharger : les personnages choisis et leurs rencontres, ou, `tout`, le document entier. */
  function exporter(tout: boolean) {
    if (tout) return { nom: 'Atelier des PNJ', contenu: ecrireLeDocument(e.mes, e.rencontres) };
    const pnj = selection();
    const rencontres = [...new Set(pnj.map((p) => p.rencontre ?? ''))];
    const nom = pnj.length === 1 ? nomDe(pnj[0].entite) : rencontres.length === 1 && rencontres[0] ? rencontres[0] : `Mes personnages (${pnj.length})`;
    return { nom, contenu: ecrireLeDocument(pnj, e.rencontres.filter((r) => rencontres.includes(r.nom))) };
  }

  /** Le PNJ courant, neuf, tiré par le noyau (`tirageDuHasard`) hors des champs figés par leur cadenas `c`, son profil
   *  varié, son nom tiré ; son mode, ses options d'impression, son apparence et sa bourse gardés. MyEdO/game#5817 */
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
    const niveaux = niveauxDeLaCarriere(tire.carriere).length;
    const parcours = { [tire.carriere]: Math.min(c.has('niveau') && niveau ? niveau : tire.niveau, niveaux) };
    const { label: nom, appearance } = e.ent;
    aUnIdLibre();
    Object.assign(e, { aides: undefined, aSpecialiser: undefined, notes: '', rencontre: '', sousTitre: '', description: '' });
    if (e.mode === 'heros') auParcours(parcours, { espece: tire.espece, divinite: tire.divinite, graine });
    else {
      const tenu = c.has('profil') ? { profil: e.ent.creature?.id ?? e.profil, espece: tire.espece } : auBestiaire(tire.espece, tire.carriere);
      deCarriere(tenu.profil, tenu.espece, parcours, graine);
    }
    identifier(c.has('genre') && appearance?.sex ? appearance.sex : tire.sexe, graine, c.has('nom') ? nom : undefined);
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

  /** Le PNJ courant fait PNJ de carrière : le profil `profil` du bestiaire, d'espèce `espece`, au parcours `parcours`,
   *  varié sur la graine `graine`. */
  function deCarriere(profil: string, espece: string, parcours: Parcours, graine: number): void {
    Object.assign(e, { mode: 'carriere', profil });
    e.ent = varie(auProfil(dEspece(personnageDuProfil(profil, e.ent.id), espece), profil, parcours), true, graine);
  }

  /** Le PNJ courant de sexe `sexe`, nommé `nom`, sinon du nom que lui tire la graine `graine`. */
  function identifier(sexe: 'M' | 'F', graine: number, nom?: string): void {
    e.ent = duSexe(e.ent, sexe);
    e.ent = nomme(e.ent, nom || nomTire(e.ent, graine));
  }

  /** L'aide de création choisie appliquée au PNJ courant, qui passe en Statbloc : son statbloc d'avant les aides gardé
   *  pour la réappliquer, et la note du modèle de carrière (`noteDuModele`) à la place de la précédente. */
  function appliquerLAide(): Aide {
    const aide = aidesDeCreation().find((x) => cleDAide(x) === e.aide)!;
    const base = e.aides?.base ?? statblocDe(e.ent);
    const choisies: AidesChoisies = { ...e.aides?.choisies, [aide.sorte]: { id: aide.id, niveau: e.niveauDAide } };
    const { ent, modele } = appliquerLesAides(auNomFixe(e.ent), base, choisies);
    Object.assign(e, { ent, mode: 'statbloc', aides: { base, choisies } });
    if (modele) e.notes = [...e.notes.split('\n').filter((l) => l && !l.startsWith(PREFIXE_DU_MODELE)), noteDuModele(modele)].join('\n');
    return aide;
  }

  /** Un PNJ neuf, d'id libre : la saisie vidée, ses descriptions gardées, au premier profil du bestiaire. */
  function nouveau(): void {
    Object.assign(e, { mode: 'profil', profil: premier, ignorer: false, notes: '', rencontre: '', sousTitre: '', apparence: '', description: '', apparenceDansLEncadre: false, notesDansLEncadre: false, bourseDansLEncadre: false, ouvert: true, cadenas: undefined, aides: undefined, aSpecialiser: undefined, aide: cleDAide(aidesDeCreation()[0]), niveauDAide: 1 });
    e.ent = personnageDuProfil(premier, e.ent.id);
    aUnIdLibre();
  }

  /** Le PNJ courant, neuf (`nouveau`), à l'entrée `cle` de « Quel PNJ ? » (`arbreDesPnj`), sexe et nom tirés : le profil
   *  du bestiaire, nommé tel quel s'il est un individu nommé ou n'est d'aucune espèce ; le Niveau de carrière, d'une
   *  espèce tirée parmi celles qui l'offrent (`recrueDeLaCarriere`, `auBestiaire`) ; le modèle de carrière au Niveau 1, sur
   *  le premier profil du bestiaire.
   *  MyEdO/game#6554 */
  function prendre(cle: string): void {
    const graine = tirerUneGraine();
    const { id: source, spec: id } = parseRefKey(cle);
    const sexe = makeRNG(graine).int(0, 1) ? 'F' : 'M';
    nouveau();
    if (id === undefined || source === 'profil') {
      e.profil = id ?? premier;
      e.ent = personnageDuProfil(e.profil, e.ent.id);
      if (especesDuProfil(e.ent).length && !ficheDIndividuNomme(e.ent)) identifier(sexe, graine);
      if (id !== undefined) return;
      e.aide = cle;
      appliquerLAide();
      return;
    }
    const { speciesId: tiree } = leve(recrueDeLaCarriere(newDraft(graine, catalogue()), id), 'career');
    const { espece, profil } = auBestiaire(tiree, id);
    deCarriere(profil, espece, { [id]: Number(source) }, graine);
    identifier(sexe, graine);
  }

  /** Le brouillon `rendu` d'une création engagée, au PNJ courant : neuf (`nouveau`), ou repris du brouillon `avant` que
   *  sa fiche suivait (`selonLeBrouillon`) ; sa divinité, celle de son Talent de carrière, sinon celle qu'il tenait
   *  (`suiviALaDivinite`) ; il est gardé (`garderLeCourant`), et sa fiche refaite et chaque carrière que son
   *  espèce lui ferme se disent. Une fiche refusée se dit et n'écrit rien.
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
    const [, ...suivantes] = Object.keys(avant ? e.ent.heros!.carrieres : {});
    const dits = [
      ...(neuves.length ? [`Sa fiche est refaite pour ${neuves.join(' et ')}.`] : []),
      ...suivantes.filter((id) => !(id in ent.heros!.carrieres)).map((id) => `${libelleDe('careers', id)} retirée : ${humanizeRefus({ motif: 'especeFermee' }, catalogue())}.`),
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
    enregistrerLesReglages();
  }

  /** Les personnages gardés que « Supprimer » retire : les choisis, ou celui qui est ouvert. */
  const aSupprimer = (choisies: boolean): PnjGarde[] => (choisies ? selection() : e.mes.slice(rangOuvert(), rangOuvert() + 1));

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
      case 'quelPnj': prendre(valeur); e.message = `Voici ${auNomFixe(e.ent).label}.`; return;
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
      case 'tri': e.tri = saisie.k as Tri; return;
      case 'choisirPlusieurs': e.choisis = new Set(); return;
      case 'finirDeChoisir': e.choisis = undefined; return;
      case 'toutChoisir': e.choisis = new Set(personnagesMontres().map((l) => l.rang)); return;
      case 'aucunChoisir': e.choisis = new Set(); return;
      case 'troupeNombre': e.troupe.nombre = Math.min(30, Math.max(2, Math.trunc(Number(valeur)) || 2)); return;
      case 'troupeRencontre': e.troupe.rencontre = valeur.trim(); return;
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
        const quitte = e.mode;
        const { label } = appliquerLAide();
        e.message = `${label} appliqué${quitte === 'statbloc' ? '' : ' : le PNJ passe en « Saisi à la main », son profil et ses listes s’y éditent'}.`;
        return;
      }
      case 'espece': auParcours(e.mode === 'heros' ? {} : parcoursDe(e.ent), { espece: valeur }); break;
      case 'ignorer': e.ignorer = saisie.cochee; break;
      case 'carriere': case 'niveau': {
        const rang = saisie.rang;
        const etapes = Object.entries(parcoursDe(e.ent));
        etapes[rang] = a === 'carriere' ? [valeur, 1] : [etapes[rang][0], Number(valeur)];
        auParcours(Object.fromEntries(etapes), { divinite: diviniteGardee(etapes[0]?.[0], false) });
        break;
      }
      case 'ajouterCarriere': {
        const p = parcoursDe(e.ent);
        const libre = carrieresOuvertes(e.mode === 'heros' ? e.ent.heros?.species.id : especeDuPersonnage(e.ent), e.ignorer).find((o) => !(o.id in p));
        if (libre) auParcours({ ...p, [libre.id]: 1 }, { divinite: diviniteGardee(Object.keys(p)[0], false) });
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
      case 'qte': e.ent = aLaQuantite(e.ent, possessionDeCle(saisie.k!), Number(valeur)); break;
      case 'retirerPossession': e.ent = sansLaPossession(e.ent, possessionDeCle(saisie.k!)); break;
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
      case 'rencontre': e.rencontre = valeur.trim(); break;
      case 'garder': garderLeCourant(); break;
      case 'troupe': e.troupe.rencontre = courant().rencontre ?? ''; return;
      case 'garderLaTroupe': return garderLaTroupe();
      case 'choisir':
        if (saisie.cochee) e.choisis!.add(i);
        else e.choisis!.delete(i);
        return;
      case 'ouvrir': if (e.mes[i]) ouvrir(e.mes[i]); return;
      case 'confirmerSuppression': {
        const otes = new Set(aSupprimer(saisie.k === 'selection').map((p) => p.entite.id));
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

  /** Garde la troupe du PNJ courant (`e.troupe`) : son Nombre de PNJ d'ids libres, rangés dans sa Rencontre, chacun son
   *  nom tiré par le noyau (`nomTire`) si « Noms différents », sinon, ou si chaque tirage est déjà gardé, le
   *  nom du PNJ numéroté (`numerote`), varié si « Profils variés » : son profil (`varie`), ou, créé façon PJ, sa fiche
   *  tirée d'un brouillon neuf sur sa graine (`suiviNeuf`) et portée à son parcours (`faconPJ`) ; elle est choisie dans Mes personnages.
   *  MyEdO/game#5817, MyEdO/game#6606 */
  function garderLaTroupe(): void {
    const { nombre, rencontre, nomsDifferents, varies } = e.troupe;
    const base = auNomFixe(e.ent);
    const ids: string[] = [];
    const deja = pris();
    for (let k = 1; ids.length < nombre; k++) if (!deja.has(`${e.ent.id}-${k}`)) ids.push(`${e.ent.id}-${k}`);
    const noms = new Set(e.mes.map((p) => nomDe(p.entite)));
    const { rencontre: _r, brouillon: _b, divinite: _d, cadenas: _c, ...enveloppe } = courant();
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
      return { ...enveloppe, entite: nomme(ent, nom), ...(rencontre ? { rencontre } : {}), ...(suivi ?? brouillonSuivi()) };
    });
    if (!garder(troupe)) return;
    e.choisis = new Set(troupe.map((p) => e.mes.findIndex((m) => m.entite.id === p.entite.id)));
    e.message ||= `Troupe de ${nombre} gardée.`;
  }

  /** Garde les personnages importés `pnj` : celui qui est ouvert, remplacé, se rouvre ; neuf, il cède son id. */
  function garderLesImportes(pnj: readonly PnjGarde[]): void {
    const neuf = rangOuvert() < 0;
    garder(pnj);
    const garde = e.mes[rangOuvert()];
    if (!garde) return;
    if (neuf) aUnIdLibre();
    else ouvrir(garde);
  }

  /** Importe le document `texte` dans Mes personnages et ses rencontres, une rencontre d'un nom déjà pris laissée, et dit ce
   *  qu'il écarte. */
  function importer(texte: string): void {
    const lu = lireLeDocument(texte);
    if ('erreur' in lu) {
      e.message = lu.erreur;
    } else {
      const [neuves, prises] = [lu.rencontres.filter((r) => !rencontres().includes(r.nom)), lu.rencontres.filter((r) => rencontres().includes(r.nom))];
      e.rencontres.push(...neuves);
      garderLesImportes(lu.pnj);
      e.message = [`${lu.pnj.length} personnage(s) importé(s).`, ...lu.refus, ...prises.map((r) => `Rencontre « ${r.nom} » : déjà dans le document, laissée telle quelle.`)].join('\n');
    }
  }

  /** Convertit l'export v1 `texte` (`convertirLExportV1`), garde ses PNJ admis, et affiche le rapport de
   *  conversion. */
  function convertir(texte: string): void {
    const lu = convertirLExportV1(texte, pris());
    if ('erreur' in lu) {
      e.message = lu.erreur;
    } else {
      garderLesImportes(lu.pnj);
      e.message = [`${lu.pnj.length} personnage(s) converti(s).`, ...lu.rapport].join('\n');
    }
  }

  return {
    onglets: ONGLETS,
    donnees() {
      const p = courant();
      return {
        personnages: e.mes.length, rencontres: e.rencontres.length, message: e.message,
        fiche: e.ouvert ? {
          id: e.ent.id, nom: nomDe(e.ent), neuve: rangOuvert() < 0, duHasard: !!e.cadenas, modifiee: !!e.avant && !memeJsonCanonique(e.avant, p), encadre: encadreDe(p),
          options: {
            apparence: e.apparenceDansLEncadre, notes: e.notesDansLEncadre, bourse: e.bourseDansLEncadre,
            longueur: e.descriptions.longueur, longueurs: LONGUEURS,
            sortes: SORTES_DE_DESCRIPTIONS.map(([k, n]) => [k, n, e.descriptions.sortes.includes(k)]),
          },
        } : undefined,
      };
    },
    saisie, valeurs: { grille, competences }, saisir: jouer,
    memoriser() {
      const p = e.ouvert ? e.mes[rangOuvert()] ?? courant() : undefined;
      if (!p || !fautesDuPersonnage(p.entite).length) garderLePnjEnCours(p);
    },
    message: (texte) => { e.message = texte; },
    fiche: ficheDeLaListe, consulter: (categorie, id) => ficheDuCodex(categorie as CleDuCodex, id),
    personnages: () => ({
      offre: offreDePnj, total: e.mes.length,
      neuf: e.ouvert && rangOuvert() < 0 ? presenter(courant()) : undefined,
      lignes: personnagesMontres(), choisis: e.choisis?.size,
      filtre: e.mes.length < SEUIL_DU_FILTRE ? undefined : { recherche: e.recherche, tris: TRIS, tri: e.tri },
    }),
    aSupprimer: (choisies) => aSupprimer(choisies).map((p) => nomDe(p.entite)),
    rencontres: () => rencontres().map((nom) => ({
      ...resumeDeLaRencontre(e.rencontres.find((r) => r.nom === nom)!), ranges: e.mes.filter((p) => p.rencontre === nom).length,
    })),
    troupe: () => ({ ...choixDeRencontre(), ...e.troupe }),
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
    rencontre, importer, convertir, exporter,
    fiches: (choisies) => (choisies ? selection() : e.ouvert ? [courant()] : []).map(encadreDe),
  };
};

export const demarrer = pageDAtelier(projetDeLAtelier);
if (import.meta.main) demarrer();
