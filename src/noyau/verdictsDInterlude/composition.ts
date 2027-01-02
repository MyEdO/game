import { joue } from '../../engine/effetsDActivite';
import type { CibleNommee } from '../../data/schemas/grammaire/cibleDesignee';
import { cleDeLaCible } from '../../engine/cibleDesignee';
import { surFichesFigees } from '../../engine/fichesFigees';
import { ciblesDesignables } from '../cibleDesignee';
import { lieuDuGroupe, niveauQuiSuit } from '../worldMap';
import { refusDeBatir, refusDeDevelopper } from '../developpement';
import {
  capacitesMagiques,
  genreDArtefactDe,
  findTrappingEnVente,
  matieresDeLObjet,
  matieresDOuvrage,
  groupeDeLArme,
  qualityInstance,
} from '../../data/schemas/catalogue/objets';
import { saitForger } from '../../engine/qualities/craftEconomy';
import { qualiteSuperflue } from '../../engine/qualities/dispatch';
import { entreeDe } from '../../data/schemas/catalogue/catalogue';
import type { Catalogue, EntreeDuDataset } from '../../data/schemas/catalogue/catalogue';
import { catalogueDu } from '../../engine/catalogueDu';
import type { PrixSansTirage } from '../../data/schemas/grammaire/mecanique/valeursDOp';
import type {
  CleDEtablissement,
  IdDActivite,
  IdDeQualiteDArtisanat,
  IdDeChantier,
  IdDEntrainement,
  IdDeSort,
  IdDObjet,
  IdDObjetDuCatalogue,
  IdDeSorteDEtablissement,
  IdDeSorteDeContact,
  IdDeDieu,
  IdDeHeros,
  IdDeCreancier,
  IdDeCompetenceDAtelier,
  IdDePossessionDuCatalogue,
  IdDArticle,
} from '../designations';
import { etablissementDe } from '../../engine/factions';
import { groupsFor } from '../../engine/groups';
import type { RaisonDuRefus } from '../../engine/raisonsDuRefus';
import type { Combatant } from '../../engine/types';
import { favorRequiredActivities } from '../../engine/favor';
import type { SensDuStatut } from '../../engine/social';
import { fromBrass, toBrass, toMoney } from '../../engine/money';
import { activityById, composantsACommander, porteUnSort, viseUnGroupe } from '../../engine/activities';
import type { ActivityDef } from '../../engine/equipageDEtape';
import { fabriqueDuCatalogue, ouvrageFixeDe, ouvrageDePoseDe } from '../../engine/ouvrages';
import { outOfTradeReason } from '../../engine/disponibilite';
import type { TrappingData } from '../../data/schemas/trappings.types';
import { conditionCtxDe, prixHorsChoix, refusDuPrix } from '../bourseFlow';
import { contactsEnVille } from '../contacts';
import { contactPresent } from '../../engine/contacts';
import { garanti } from '../../lib/garanti';
import { dataLabel } from '../../data/schemas/dataLabel';
import {
  seCommande,
  acheveSansCapacite,
  commandeDOuvrage,
  refusDuSortCommande,
  prixDeLArtefactCommande,
  bornesDeLaMise,
  possessionAuChoix,
  objetAComposer,
  refusDeLObjetAComposer,
} from './objetCompose';
import type { ChoixDuFlow, CiblesChoisies } from './cibles';
import { sortDeLOuvrage, groupeDeLOuvrage, refusDuGroupeAViser, chantierVise, chantiersDe, NOUVEAU_CHANTIER, creeUnArtefact } from './ouvrages';
import { refusDesComposants, refusDEngagerLaPose, refusDArtisanat, refusDeLObjetTravaille } from './artefact';
import type { EtatDInterlude } from './etat';
import { herosDe, nomDuHeros } from './etat';
import type { AllocationDeLaComposition } from './prix';
import { prixDeLActivite, prixDuNavire, bornesDuMontant } from './prix';
import {
  niveauAFinancer,
  apportsDeLaComposition,
  etablissementADevelopper,
  rembourseLaDette,
  refusDuFinancement,
  developpeLEntreprise,
  refusDeDevelopperLEntreprise,
  developpementDuPreneur,
  detteDuPreneur,
} from './entreprises';
import { coutDuContact, coutDeLIdentite, sortesABatir, contactsAEtablir } from './contacts';
import { etablitUneIdentite, joueUneMise, viseUnStatut } from './cibles';
import { refusDeLaBenediction, viseUnEtablissement, etablissementDeLaComposition } from './benedictions';
import { refusDeConstruction, refusDInvention } from './inventions';
import { refusDeLaSeance, refusDeLActivite, refusDEntrainement, refusDOuvertureDActivite } from './apprentissage';
import { objetASpecialiser, refusDeLOuvrageASpecialiser } from './specialisations';
import { refusDuMetier, refusDuMetierDeLaPose, concoctionEnCours } from './metier';
import { refusDeLOuvrageFixe, refusDActivite } from './revenus';
import { activiteDeLEdition, refusDeLaGeole } from './accueil';
import { coutDeLActivite } from './offre';
import { avecLOffreDuTalent, refusDeBrasser } from './brassage';
import { brasse } from '../../engine/brassage';

/** La Possession `t` se commande-t-elle en artefact : d'un genre au prix et au temps de création donnés, elle peut
 *  recevoir une capacité, ou elle est un artefact entier sans elle. ADE II 21 l.36, l.71, l.79 */
export const seCommandeEnArtefact = (t: Pick<TrappingData, 'id' | 'categorie' | 'shield' | 'artefact' | 'specsSource'>, cat: Catalogue): boolean =>
  seCommande(t, cat) && (acheveSansCapacite(t) || capacitesDeLOuvrage(t.id, cat).length > 0);

/** L'ouvrage `t` au Sort ou au Groupe et aux capacités que choisit `c`. ADE II 21 l.79 */
export function ouvrageCompose(t: Pick<EntreeDuDataset<'trappings'>, 'id'>, c: Pick<CompositionDActivite, 'atouts' | 'cibles'>, cat: Catalogue): NonNullable<ChoixDuFlow['ouvrage']> {
  const vise = { ouvrage: t.id, cibles: c.cibles };
  const spec = sortDeLOuvrage(vise, cat) ?? groupeDeLOuvrage(vise, cat);
  const capacites = capacitesDeLOuvrage(t.id, cat).flatMap((q) => c.atouts.filter((x) => x === q).map(() => garanti(entreeDe('qualities', q, cat), q, 'capacité magique').id));
  return { id: t.id, ...(spec === undefined ? {} : { spec }), capacites };
}

/** L'artefact que commande `c` (`ouvrageCompose`), sans capacité pour qui en est déjà un (`acheveSansCapacite`) ; `undefined` :
 *  il lui manque l'ouvrage, son Sort ou son Groupe, ou une capacité. ADE II 21 l.79 */
export function ouvrageACommander(def: Pick<ActivityDef, 'flow'>, c: Pick<CompositionDActivite, 'ouvrage' | 'atouts' | 'cibles'>, cat: Catalogue): ChoixDuFlow['ouvrage'] {
  const t = entreeDe('trappings', c.ouvrage, cat);
  if (!commandeDOuvrage(def) || !t) return undefined;
  const ouvrage = ouvrageCompose(t, c, cat);
  const aChoisir = porteUnSort(t) || viseUnGroupe(t);
  return (ouvrage.capacites.length || acheveSansCapacite(t)) && (!aChoisir || ouvrage.spec !== undefined) ? ouvrage : undefined;
}

/** Refus de l'artefact que commande à `h` la composition `c` de `def`, hors de son prix : ouvrage à choisir, inconnu, d'un genre sans
 *  prix ni temps de création, Sort ou Groupe, puis capacité à choisir, hors commerce, composant absent du sac. ADE II 21 l.71, l.79-85 ;
 *  ZI 48 l.9 */
export function refusDeLArtefact(h: Combatant, def: Pick<ActivityDef, 'flow'>, c: Pick<CompositionDActivite, 'ouvrage' | 'atouts' | 'cibles'>, conclue: boolean, cat: Catalogue): RaisonDuRefus | null {
  if (c.ouvrage === undefined) return conclue ? { motif: 'choixAFaire', choix: 'ouvrage' } : null;
  const t = findTrappingEnVente(c.ouvrage, cat);
  if (!t) return { motif: 'equipementInconnu', objet: { id: c.ouvrage } };
  if (!seCommande(t, cat)) return { motif: 'artefactSansTarif', objet: { id: c.ouvrage } };
  const cible = porteUnSort(t) ? refusDuSortCommande(c.cibles.spellId, conclue, cat) : viseUnGroupe(t) ? refusDuGroupeAViser(t.id, c.cibles.groupId, conclue, cat) : null;
  if (cible) return cible;
  const ouvrage = ouvrageACommander(def, c, cat);
  if (!ouvrage) return conclue ? { motif: 'choixAFaire', choix: 'capacite' } : null;
  if (prixDeLArtefactCommande(h, def, ouvrage, cat) === undefined) return { motif: 'orderRefused', raison: outOfTradeReason(t.label) };
  return refusDesComposants(h, t.id, composantsACommander(t), cat);
}

/** Refus de l'artefact que commande la composition `c` de `def` (`refusDeLArtefact`), puis d'un prix hors de la bourse. */
const refusDeCommanderUnArtefact = (s: EtatDInterlude, heroId: string, def: ActivityDef, c: CompositionDActivite, conclue: boolean): RaisonDuRefus | null =>
  refusDeLArtefact(garanti(herosDe(s, heroId), heroId, 'héros qui commande'), def, c, conclue, catalogueDu(s)) ?? refusDuPrixDeLaComposition(s, heroId, def, c);

/** Le prix de l'entrée composée `c` de `def` prise par `heroId` : son prix fixe, sinon les apports non nuls de ses
 *  associés au niveau à crédit qu'elle finance (`niveauAFinancer`), le coût du niveau 1 de la sorte qu'elle bâtit
 *  (`batiment`), le Statut du Contact qu'elle établit (`coutDuContact`), celui du niveau suivant de l'établissement qu'elle développe (`etablissementADevelopper`), l'artefact qu'elle commande (`prixDeLArtefactCommande`), la mise de l'expédition qu'elle finance, la mise qu'elle joue, le train de l'identité qu'elle établit (`coutDeLIdentite`), la dette qu'elle rembourse, ou le prix du navire qu'elle
 *  construit, rabattu du fret `montant` pris au lieu ; `undefined` sans l'un ni l'autre. L'artefact, la mise, le remboursement et le
 *  navire sont payés par le héros. Payé à la prise de l'entrée (`conclureLaPrise`). Lustria 88 l.33, l.41, l.76 ;
 *  ADE3 06 l.24 ; ADE3 07 l.15 ; ADE3 08 l.7 ; DSLF 040 l.17, l.29 */
export function prixDeLaComposition(
  s: EtatDInterlude, heroId: string, def: ActivityDef, c: Pick<CompositionDActivite, 'batiment' | 'contact' | 'possession' | 'montant' | 'apports' | 'ouvrage' | 'atouts' | 'cibles'>,
): PrixSansTirage | AllocationDeLaComposition | undefined {
  const cat = catalogueDu(s);
  if (def.price) return prixDeLActivite(s, heroId, { id: def.id, price: def.price });
  if (niveauAFinancer(s, heroId, def, c)) return { debits: Object.fromEntries(Object.entries(apportsDeLaComposition(heroId, c)).filter(([, n]) => n > 0)) };
  if (c.batiment !== undefined) return niveauQuiSuit({}, entreeDe('lieuxServices', c.batiment, cat)?.niveaux)?.price;
  if (c.contact !== undefined) return { montant: { brass: coutDuContact(c.contact, cat) }, payeur: 'heros' };
  const ref = etablissementADevelopper(s, heroId, def);
  const developpe = ref && etablissementDe(s.worldMap, ref);
  if (developpe) return niveauQuiSuit(developpe, entreeDe('lieuxServices', developpe.kind.id, cat)?.niveaux)?.price;
  const commande = ouvrageACommander(def, c, cat);
  if (commande) {
    const brass = prixDeLArtefactCommande(garanti(herosDe(s, heroId), heroId, 'héros qui commande'), def, commande, cat);
    return brass === undefined ? undefined : { montant: { brass }, payeur: 'heros' };
  }
  if (bornesDeLaMise(def) && c.montant !== undefined) return { montant: { brass: toBrass(toMoney({ gold: c.montant })) }, payeur: 'heros' };
  if (etablitUneIdentite(def) && c.cibles.identite !== undefined) {
    const cout = coutDeLIdentite(garanti(herosDe(s, heroId), heroId, 'preneur'), c.cibles.identite, cat);
    return cout > 0 ? { montant: { brass: cout }, payeur: 'heros' } : undefined;
  }
  if ((rembourseLaDette(def) || joueUneMise(def)) && c.montant !== undefined) return { montant: { brass: c.montant }, payeur: 'heros' };
  const don = possessionAuChoix(def);
  const rabais = don?.fretEnRabais;
  if (don?.nature !== 'navire' || c.possession === undefined) return undefined;
  const pris = rabais ? c.montant ?? 0 : 0;
  return {
    montant: { brass: prixDuNavire(c.possession, cat) - pris * (rabais ? toBrass(toMoney(rabais.parUnite)) : 0) },
    ...(rabais && pris > 0 ? { objets: [{ cargo: rabais.cargo, enc: pris }] } : {}),
    payeur: 'heros',
  };
}

/** Refus du prix de la composition `c` de `def` prise par `heroId` (`prixDeLaComposition`) que les bourses et le fret du
 *  lieu ne couvrent pas ; les apports d'une Entreprise se jugent à part (`refusDuFinancement`). */
function refusDuPrixDeLaComposition(s: EtatDInterlude, heroId: string, def: ActivityDef, c: CompositionDActivite): RaisonDuRefus | null {
  const prix = prixDeLaComposition(s, heroId, def, c);
  return prix === undefined || 'debits' in prix ? null : refusDuPrix(s, prixHorsChoix(s, prix, heroId));
}

/** Refus de la structure `batiment` que bâtit l'entrée composée `c` de `def` : structure à choisir (`conclue`), puis celui de
 *  la bâtir au lieu du groupe (`refusDeBatir`), puis le prix de la composition que les bourses et le fret du lieu ne
 *  couvrent pas (`prixDeLaComposition`), et le financement de l'Entreprise qu'elle fonde (`refusDuFinancement`).
 *  Lustria 88 l.39-41 ; ADE3 06 l.24 */
function refusDuBatiment(s: EtatDInterlude, heroId: string, def: ActivityDef, c: CompositionDActivite, conclue: boolean): RaisonDuRefus | null {
  if (c.batiment === undefined) return conclue ? { motif: 'choixAFaire', choix: 'batiment' } : null;
  return refusDeBatir(s, c.batiment, [heroId, ...Object.keys(apportsDeLaComposition(heroId, c))]) ?? refusDuPrixDeLaComposition(s, heroId, def, c) ?? refusDuFinancement(s, heroId, def, c, conclue) ?? refusDeLaBenediction(s, c, conclue);
}

/** Refus du Contact `contact` qu'établit l'entrée composée `c` de `def` : un héros hors de tout lieu, un Contact à choisir
 *  (`conclue`), celui dont la relation ne peut plus se resserrer, puis son prix que la bourse du héros ne couvre pas.
 *  DSLF 050 l.7-9 ; DSLF 052 l.9 */
function refusDuContact(s: EtatDInterlude, heroId: string, def: ActivityDef, c: CompositionDActivite, conclue: boolean): RaisonDuRefus | null {
  const lieu = lieuDuGroupe(s);
  if (!lieu) return { motif: 'horsDesLieux' };
  if (c.contact === undefined) return conclue ? { motif: 'choixAFaire', choix: 'contact' } : null;
  const { monde } = conditionCtxDe(s);
  if (monde && contactsEnVille(monde, herosDe(s, heroId) ?? {}, [c.contact], lieu.id).some((x) => x.relation === 'solide' && contactPresent(x, s.gameTime))) return { motif: 'contactDejaSolide', contact: dataLabel(garanti(entreeDe('contacts', c.contact, catalogueDu(s)), c.contact, 'sorte de Contact').label) };
  return refusDuPrixDeLaComposition(s, heroId, def, c);
}

/** Refus de développer l'établissement que tient le preneur `heroId` (`etablissementADevelopper`) : il n'en tient aucun de
 *  cette sorte dans la ville du groupe, puis le refus de le développer (`refusDeDevelopper`) et le prix de la composition
 *  (`prixDeLaComposition`). DSLF 059 l.5, l.13 */
function refusDeDevelopperLeBien(s: EtatDInterlude, heroId: string, def: ActivityDef, c: CompositionDActivite): RaisonDuRefus | null {
  const ref = etablissementADevelopper(s, heroId, def);
  return (ref ? refusDeDevelopper(s, ref) : { motif: 'pasUnEtablissement' }) ?? refusDuPrixDeLaComposition(s, heroId, def, c);
}

/** Le brouillon de l'Activité que compose un héros de l'interlude (`fenetreChoisir('interlude', …)`), que le choix
 *  `pratiquer` conclut : l'Activité, ses cibles, l'option d'Entraînement, et l'ouvrage d'Artisanat à engager avec ses
 *  Atouts et ses Défauts. LDB 23 l.5 */
export interface CompositionDActivite {
  activite: IdDActivite;
  cibles: CiblesChoisies;
  entrainement?: IdDEntrainement;
  ouvrage?: IdDObjetDuCatalogue;
  batiment?: IdDeSorteDEtablissement;
  contact?: IdDeSorteDeContact;
  /** Le héros dont l'Activité change le Statut, et dans quel sens. DSLF 040 l.37 */
  vise?: IdDeHeros;
  sens?: SensDuStatut;
  /** L'article commandé (`commanderLArticle`). LDB 23 l.176-182 */
  article?: IdDArticle;
  /** La Faveur à acquitter. LDB 23 l.145-149 */
  faveur?: string;
  /** La Carrière et le Niveau où entre le héros, à l'entrée `alternatif` s'il est donné, au prix de l'Activité facultative
   *  (`parActivite`). LDB 23 l.106 ; CRB 048 l.45, l.72 */
  carriere?: { career: string; level: number; alternatif?: string; parActivite?: true };
  dieu?: IdDeDieu;
  benediction?: IdDeSort;
  /** La clé du nœud de l'établissement que vise l'Activité (`etablissementsAViser`). */
  etablissement?: CleDEtablissement;
  possession?: IdDePossessionDuCatalogue;
  montant?: number;
  /** Les apports à l'Entreprise fondée ou développée, en sous de cuivre, par héros. ADE3 06 l.24 */
  apports?: Record<IdDeHeros, number>;
  /** L'associé du preneur, par défaut lui-même : celui dont l'axe `apport` règle l'apport, ou qui crée l'artefact avec
   *  lui. ADE3 06 l.24 ; ADE II 21 l.98 */
  associe?: IdDeHeros;
  /** La pièce de créature versée à la séance de l'artefact (`ingredientsDeLaSeance`). ADE II 21 l.98 */
  ingredient?: IdDObjet;
  creancier?: IdDeCreancier;
  /** La Compétence que sert l'atelier de l'Entreprise fondée. ADE3 11 l.19 */
  competence?: IdDeCompetenceDAtelier;
  /** La phrase que retient la rune à graver (`demandeUnePhrase`). DPG 34 l.271 */
  phrase?: string;
  atouts: IdDeQualiteDArtisanat[];
  defauts: IdDeQualiteDArtisanat[];
  /** Les options d'un ouvrage à DR fixe, par groupe. LSS 42 l.17-41, l.50-73 */
  options?: Record<string, string[]>;
}

/** Le brouillon de l'Activité `activite` : la composition `c` du héros quand elle la compose, sinon un brouillon vide. */
export const brouillonDe = (c: CompositionDActivite | undefined, activite: IdDActivite): CompositionDActivite =>
  (c?.activite === activite ? c : { activite, cibles: {}, atouts: [], defauts: [] });

/** Où chaque axe de la composition pose sa valeur dans le brouillon : une cible, l'option d'Entraînement, l'ouvrage, la
 *  structure à bâtir. */
const POSE_DE_L_AXE = { talent: 'talentId', objet: 'itemUid', sort: 'spellId', groupe: 'groupId', traitPsychologique: 'traitPsy', animal: 'animalUid', discipline: 'disciplineId', source: 'sourceId', entrainement: null, ouvrage: null, batiment: null, contact: null, vise: null, sens: null, identite: 'identite', parTalent: 'parTalent', chantier: 'chantier', cible: 'cible', dieu: null, benediction: null, etablissement: null, possession: null, associe: null, ingredient: null, creancier: null, competence: null } as const;
/** Un axe de la composition qui pose une valeur dans le brouillon. */
export type AxeDuBrouillon = keyof typeof POSE_DE_L_AXE;

/** Ce qui empêche l'ouvrage `ouvrage` aux Atouts `atouts` de recevoir encore la capacité magique `id` (`qualiteSuperflue`). ADE II 21 l.249, l.349, l.369 */
export function refusDeLaCapacite(ouvrage: string, id: string, cat: Catalogue, atouts: readonly string[]): RaisonDuRefus | null {
  const t = garanti(entreeDe('trappings', ouvrage, cat), ouvrage, 'ouvrage au catalogue');
  return qualiteSuperflue({ subType: groupeDeLArme(t, cat), qualities: [...t.qualities.map(qualityInstance), ...atouts.map((q) => ({ id: q }))] }, { id }, cat);
}

/** Les capacités magiques que peut encore recevoir l'ouvrage `ouvrage` aux Atouts `atouts` : celles de son genre d'artefact
 *  que rien n'empêche (`refusDeLaCapacite`). ADE II 21 l.25-36 */
export function capacitesDeLOuvrage(ouvrage: string | undefined, cat: Catalogue, atouts: readonly string[] = []): string[] {
  const t = entreeDe('trappings', ouvrage, cat);
  const genre = t && genreDArtefactDe(t, cat);
  return genre ? capacitesMagiques(cat, genre.id).filter((id) => refusDeLaCapacite(t.id, id, cat, atouts) === null) : [];
}

/** Les capacités magiques que l'artisan de la commande `def` peut encore donner à l'ouvrage `ouvrage` (`capacitesDeLOuvrage`), hors
 *  celles qu'un autre peuple que le sien sait seul forger (`forgeeParGroupes`). ADE II 21 l.79, l.341, l.345 */
export function capacitesACommander(def: Pick<ActivityDef, 'flow'>, ouvrage: string | undefined, cat: Catalogue, atouts: readonly string[] = []): string[] {
  const siens = groupesDeLArtisan(def, cat);
  return capacitesDeLOuvrage(ouvrage, cat, atouts).filter((id) => saitForger(siens, [{ id }], cat));
}

/** Les groupes de l'artisan qui fait l'ouvrage commandé par `def`. ADE II 21 l.79 */
export const groupesDeLArtisan = (def: Pick<ActivityDef, 'flow'>, cat: Catalogue): string[] =>
  groupsFor({ creature: entreeDe('creatures', commandeDOuvrage(def)?.artisans.artisan.profil.id, cat) }, cat);

/** Le brouillon `c` où l'axe `axe` pose `valeur` ; un autre objet perd les Qualités visées, un autre ouvrage les capacités magiques que son genre n'a pas, et
 *  les matières qu'il ne reçoit pas. */
export function poserDansLeBrouillon(c: CompositionDActivite, axe: AxeDuBrouillon, valeur: string, cat: Catalogue): CompositionDActivite {
  const cle = POSE_DE_L_AXE[axe];
  if (axe === 'ouvrage') {
    const permises = [...capacitesDeLOuvrage(valeur, cat), ...matieresDeLObjet(entreeDe('trappings', valeur, cat), cat)];
    const interdites = [...capacitesMagiques(cat), ...matieresDOuvrage(cat)].filter((q) => !permises.includes(q));
    return { ...c, ouvrage: valeur, atouts: c.atouts.filter((q) => !interdites.some((x) => x === q)) };
  }
  if (axe === 'batiment') {
    const { dieu: _, benediction: __, creancier: ___, competence: ____, ...sansBenediction } = c;
    return { ...sansBenediction, batiment: valeur };
  }
  if (axe === 'dieu') {
    const { benediction: _, ...sansBenediction } = c;
    return { ...sansBenediction, dieu: valeur };
  }
  if (axe === 'possession') {
    const { montant: _, ...sansMontant } = c;
    return { ...sansMontant, possession: valeur };
  }
  if (cle === null) return { ...c, [axe]: valeur };
  const cibles = { ...c.cibles, [cle]: valeur };
  if (axe === 'animal') delete cibles.disciplineId;
  if (axe === 'sort') delete cibles.animalUid;
  if (axe === 'objet') {
    delete cibles.groupId;
    return { ...c, cibles, atouts: [], defauts: [] };
  }
  if (axe === 'source') {
    delete cibles.identite;
    delete cibles.parTalent;
  }
  if (axe === 'identite' || axe === 'parTalent') delete cibles.sourceId;
  return { ...c, cibles };
}

/** Refus de pratiquer l'Activité composée `c` : engager l'ouvrage choisi quand elle n'en poursuit aucun (`chantierVise`,
 *  `refusDArtisanat`, `refusDeLOuvrageFixe`, `refusDEngagerLaPose`, `refusDeBrasser`), suivre l'Entraînement choisi (`refusDEntrainement`), un Apprentissage sans Talent choisi, sinon
 *  ouvrir l'Activité sur ses cibles (`refusDOuvertureDActivite`), puis un dé en vol à la porte (le prix d'un tuteur pris,
 *  #5489 ; le tirage des Revenus, Salzenmund 71 l.69) ou le Test d'une Activité prise. Brouillon en cours (`conclue` faux), ce qu'un choix à venir tranche (ouvrage à poursuivre ou à commencer, option, Talent, cible) ne le
 *  ferme pas. Verdict UNIQUE du choix `pratiquer`, de chaque valeur offerte à la composition, et des volets. LDB 23 l.5 */
export function refusDeLaComposition(s: EtatDInterlude, heroId: string, c: CompositionDActivite, conclue = true): RaisonDuRefus | null {
  return surFichesFigees(s.party, () => refusDeComposer(s, heroId, c, conclue)) ?? refusDuDeEnVol(s, heroId);
}

/** Refus, au héros `heroId`, de ce qu'un Test ou un tirage ouvert viserait encore : un dé est en vol. LDB 23 l.5 */
const refusDuDeEnVol = (s: EtatDInterlude, heroId: string): RaisonDuRefus | null =>
  (s.pendingCascade ? { motif: 'deEnAttente', qui: nomDuHeros(s, heroId) } : null);

/** Refus, au héros `heroId`, d'abandonner l'ouvrage `uid` : son Test, ou sa séance d'artefact, est ouvert. LDB 23 l.100 */
export const refusDAbandonner = (s: EtatDInterlude, heroId: string, uid: IdDeChantier): RaisonDuRefus | null =>
  (s.pendingCascade?.participants.some(({ meta }) => meta?.chantier === uid || meta?.activiteEnCours?.chantier?.uid === uid) ? { motif: 'deEnAttente', qui: nomDuHeros(s, heroId) } : null);

/** Refus de l'Activité composée `c` hors du dé en vol (`refusDeLaComposition`). */
function refusDeComposer(s: EtatDInterlude, heroId: string, c: CompositionDActivite, conclue: boolean): RaisonDuRefus | null {
  const def = garanti(activityById(c.activite, catalogueDu(s)), c.activite, 'Activité composée');
  const h = herosDe(s, heroId);
  const aChoisir = (choix: Extract<RaisonDuRefus, { motif: 'choixAFaire' }>['choix']): RaisonDuRefus | null => (conclue ? { motif: 'choixAFaire', choix } : null);
  const chantier = h && chantierVise(s, h, def, c.cibles);
  if (!conclue && chantier && c.cibles.chantier === undefined && [...chantiersDe(s, h, def).map(({ ouvrage }) => ouvrage.uid), NOUVEAU_CHANTIER]
    .some((uid) => refusDeComposer(s, heroId, { ...c, cibles: { ...c.cibles, chantier: uid } }, false) === null)) return null;
  const enCours = chantier?.ouvrage.objet;
  const pose = ouvrageDePoseDe(def);
  if (h && !chantier && pose) return refusDEngagerLaPose(s, h, def, pose, c, conclue);
  if (h && brasse(def)) {
    const sous = chantier ? s : avecLOffreDuTalent(s, h, c.cibles.parTalent, conclue);
    return refusDeLActivite(sous, heroId, def, { concoction: enCours?.concoction }) ?? refusDeBrasser(s, h, def, chantier, c, conclue)
      ?? (conclue ? refusDOuvertureDActivite(sous, heroId, def, c.cibles, conclue) : null);
  }
  if (fabriqueDuCatalogue(def) && !enCours) return refusDArtisanat(s, heroId, def, c, conclue) ?? (c.ouvrage === undefined ? aChoisir('ouvrage') : null);
  if (chantier && enCours?.aConstruire) return refusDeConstruction(s, chantier.proprietaire, def, chantier.ouvrage.uid);
  if (h && enCours && creeUnArtefact(enCours, catalogueDu(s))) return refusDeLaSeance(s, h, def, enCours.id, c, conclue);
  if (joue('planifierLInvention')(def)) return refusDInvention(s, heroId, def, c.ouvrage) ?? (c.ouvrage === undefined ? aChoisir('ouvrage') : null);
  if (joue('sEntrainer')(def)) return refusDeLActivite(s, heroId, def) ?? (c.entrainement === undefined ? aChoisir('entrainement') : refusDEntrainement(s, heroId, def.id, c.entrainement));
  if (joue('apprendreLeTalent')(def) && c.cibles.talentId === undefined) return refusDeLActivite(s, heroId, def) ?? aChoisir('talent');
  const objet = def.flow && objetASpecialiser(def.flow, catalogueDu(s));
  const aComposer = objetAComposer(def);
  const fixe = ouvrageFixeDe(def);
  const refus = h && enCours ? refusDeLActivite(s, heroId, def, enCours) ?? refusDuMetier(s, h, def, enCours.id, concoctionEnCours(s, h, def.id, enCours))
    : h && chantier?.ouvrage.pose ? refusDeLActivite(s, heroId, def) ?? refusDuMetierDeLaPose(s, h, def, { trappingId: chantier.ouvrage.pose.objet.id }) ?? refusDeLObjetTravaille(s, chantier.ouvrage)
    : h && fixe ? refusDeLActivite(s, heroId, def) ?? refusDeLOuvrageFixe(s, h, def, fixe, chantier, c)
    : objet ? refusDeLActivite(s, heroId, def) ?? refusDeLOuvrageASpecialiser(s, objet, c.ouvrage, conclue)
    : aComposer && h ? refusDeLActivite(s, heroId, def) ?? refusDeLObjetAComposer(h, aComposer, c, conclue, catalogueDu(s))
    : commandeDOuvrage(def) ? refusDeLActivite(s, heroId, def) ?? refusDeCommanderUnArtefact(s, heroId, def, c, conclue)
    : sortesABatir(def).length ? refusDeLActivite(s, heroId, def) ?? refusDuBatiment(s, heroId, def, c, conclue)
    : contactsAEtablir(def).length ? refusDeLActivite(s, heroId, def) ?? refusDuContact(s, heroId, def, c, conclue)
    : viseUnEtablissement(def) ? refusDeLActivite(s, heroId, def) ?? (etablissementDeLaComposition(s, heroId, def, c) ? null : aChoisir('etablissement'))
    : possessionAuChoix(def) || bornesDeLaMise(def) || rembourseLaDette(def) || joueUneMise(def) ? refusDeLActivite(s, heroId, def) ?? refusDuMontantAChoisir(s, heroId, def, c, conclue)
    : def.designe ? refusDeLActivite(s, heroId, def) ?? (cibleDeLaComposition(s, heroId, def, c) ? null : aChoisir('cible'))
    : viseUnStatut(def) ? refusDeLActivite(s, heroId, def) ?? (s.interlude?.perHero[c.vise ?? ''] ? null : aChoisir('vise')) ?? (c.sens ? null : aChoisir('sens'))
    : etablitUneIdentite(def) ? refusDeLActivite(s, heroId, def) ?? (c.cibles.identite === undefined ? aChoisir('identite') : refusDuPrixDeLaComposition(s, heroId, def, c))
    : developpeLEntreprise(def) ? refusDeLActivite(s, heroId, def) ?? refusDeDevelopperLEntreprise(s, heroId, def, c, conclue)
    : developpementDuPreneur(def) ? refusDeLActivite(s, heroId, def) ?? refusDeDevelopperLeBien(s, heroId, def, c)
    : null;
  return refus ?? refusDOuvertureDActivite(s, heroId, def, c.cibles, conclue);
}

/** La cible que désigne la composition `c` de `def`, parmi celles que connaît la partie (`ciblesDesignables`) ; `undefined` sans
 *  choix, ou sur une cible qui ne s'offre plus. LDB 23 l.213-216, l.238 */
export const cibleDeLaComposition = (s: EtatDInterlude, heroId: string, def: ActivityDef, { cibles }: Pick<CompositionDActivite, 'cibles'>): CibleNommee | undefined =>
  (cibles.cible === undefined ? undefined : ciblesDesignables(s, heroId, def.designe ?? []).find((x) => cleDeLaCible(x.designee) === cibles.cible));

/** Refus de la possession et du montant que choisit la composition `c` de `def` : possession à choisir parmi ceux que donne son Flow
 *  (`possessionAuChoix`), une dette à rembourser que le preneur n'a pas, montant à choisir dans ses bornes
 *  (`bornesDuMontant`), puis le prix de la composition que la bourse du héros et le fret du lieu ne couvrent pas
 *  (`prixDeLaComposition`). Lustria 88 l.33, l.76 ; ADE3 07 l.15 */
function refusDuMontantAChoisir(s: EtatDInterlude, heroId: string, def: ActivityDef, c: CompositionDActivite, conclue: boolean): RaisonDuRefus | null {
  const parmi = possessionAuChoix(def)?.parmi;
  if (parmi && !parmi.some((x) => x.id === c.possession)) return c.possession === undefined && !conclue ? null : { motif: 'choixAFaire', choix: 'possession' };
  if (rembourseLaDette(def) && !detteDuPreneur(s, heroId)) return { motif: 'sansDetteDEntreprise', qui: nomDuHeros(s, heroId) };
  const bornes = bornesDuMontant(s, heroId, def, c);
  if (bornes && bornes.max < bornes.min) return { motif: 'bourseInsuffisante', cout: fromBrass(bornes.min) };
  if (bornes && (c.montant === undefined || c.montant < bornes.min || c.montant > bornes.max)) {
    if (c.montant === undefined && !conclue) return null;
    return joueUneMise(def) || rembourseLaDette(def) ? { motif: 'sommeAChoisir', min: fromBrass(bornes.min), max: fromBrass(bornes.max) } : { motif: 'montantAChoisir', min: bornes.min, max: bornes.max };
  }
  return refusDuPrixDeLaComposition(s, heroId, def, c);
}

/** Le refus de la valeur `valeur` de l'axe `axe` offerte à la composition : celui du brouillon `c` où elle est posée,
 *  brouillon en cours (`refusDeLaComposition`) ; ce qu'un choix à venir tranche reste à `pratiquer`. LDB 23 l.5 */
export const refusDeLaValeur = (s: EtatDInterlude, heroId: string, c: CompositionDActivite, axe: AxeDuBrouillon, valeur: string): RaisonDuRefus | null =>
  refusDeLaComposition(s, heroId, poserDansLeBrouillon(c, axe, valeur, catalogueDu(s)), false);

/** Refus d'acquitter la Faveur `favorId` par une Activité : celui de l'Activité, une Faveur que le héros ne
 *  porte pas ou qu'on lui doit, puis une Faveur Importante, qui ne s'acquitte pas par Activité. Verdict UNIQUE de
 *  `settleFavorActivity` et du volet. LDB 23 l.145-149 */
export function refusDAcquitterUneFaveur(s: EtatDInterlude, heroId: string, favorId: string): RaisonDuRefus | null {
  const h = herosDe(s, heroId);
  const def = h && activiteDeLEdition(h, 'acquitterLaFaveur', catalogueDu(s));
  const refus = refusDeLaGeole(s, heroId, def) ?? refusDActivite(s, heroId, def?.id, def && coutDeLActivite(s, heroId, def));
  if (refus) return refus;
  const favor = (s.favors ?? []).find((f) => f.id === favorId && f.heroId === heroId);
  if (!favor) return { motif: 'faveurNonDue', qui: nomDuHeros(s, heroId) };
  if (favor.sens === 'acquise') return { motif: 'faveurDueAuHeros' };
  return favorRequiredActivities(favor.niveau) == null ? { motif: 'faveurImportanteHorsActivite' } : null;
}
