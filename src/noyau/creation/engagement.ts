/**
 * L'ENGAGEMENT d'un héros dans le groupe (#3059, #3370) : ce qu'un siège engage (un brouillon de création, un pré-tiré
 * désigné par son id ou une fiche de créature de la donnée), le héros que le noyau en bâtit, son verdict, lu par le geste
 * ET par l'écran, et ce que l'engagement d'un brouillon écrit au roster. La procédure sur le roster d'un hôte : `engagerLeHeros` (`hote/roster.ts`).
 */
import { type PlayerText } from '../../i18n/playerText';
import type { z } from 'zod';
import { fabriqueLocale, idDuGenre, type FabriqueDId, type GenreDId, type FabriqueDuRoster } from '../../engine/fabriqueDId';
import { GENRE_DU_HEROS, idDuPretire, type IdDeHerosDuRoster } from '../../lib/idDeHerosDuRoster';
import { catalogueDu } from '../../engine/catalogueDu';
import type { ChoixDeCreation } from '../../engine/character';
import type { Combatant } from '../../engine/types';
import { applyOps } from '../../engine/ops';
import { fromBrass, gainDeStatut, type Money } from '../../engine/money';
import { actorStatus, statutTenu, type PorteurDeStatut } from '../../engine/social';
import { auPleinStatut } from '../../engine/trainDeVie';
import type { Jeu } from '../etat';
import type { Intention } from '../partie';
import type { RosterEntry } from '../persistance/roster';
import type { IdDeCompagnie, IdDeHeros, IdDeHerosPlace, IdDOrigine, IdDePlanDeCarriere, IdDePretire } from '../designations';
import type { HorsDesignation } from '../actionsDuNoyau';
import { decidingSeat, refusDeDecisionDeGroupe } from '../netOwnership';
import { designationDeCompetence } from '../progressionDuHeros';
import {
  partieEnCours,
  refusDEntree,
  refusDeComposerLeHeros,
  refusDeRecruter,
  refusDeTransfererLeReserviste,
  type EtatDeLEntree,
  type OptionsDeCreationDeCompagnie,
  type OptionsDeRecrutement,
} from '../compositionDuGroupe';
import { refusDeLaCompagnie } from '../besoinsDeCompagnie';
import { herosDeLaReserve, premiereCompagnieTenante, refusAutreLieu, refusDeLaTenue, sujetsDuTransfert } from '../compagnies';
import { contratDe, francTireur, mutationsDuPlan } from '../../engine/gages';
import { hashSeed } from '../../engine/dice';
import { rangerSonVrac } from '../../engine/items/reception';
import { panoplierChaqueArme } from '../../engine/items/armesDuPorteur';
import { poserLesSetsPermis } from '../../engine/magic';
import { attacherLaMutation } from '../../engine/items/usure';
import { mutationById } from '../../data/schemas/catalogue/mutations';
import { nomDe } from '../../engine/nom';
import { buildHero, refusDuBrouillon, avecLesRangsDuNom } from './choixDuBrouillon';
import { draftLevel, type CreatorDraft } from './tiragesDuBrouillon';
import { ilManqueUnDe, richesseDeDepart } from './brouillon';
import { porterAuNiveau, porterParLeBudget } from '../monde/planDuNiveau';
import { pretire } from '../../data/pregens';
import { possessionsAuxDes } from '../../data/schemas/grammaire/ficheDeHeros';
import type { Somme, TrappingRef } from '../../data/schemas/grammaire/reference';
import { carriereActuelle, refusDuParcours } from '../../engine/pnjDeCarriere';
import type { PorteurDeFiche } from '../../engine/statblock';
import { refusDesGabarits } from '../../engine/gabaritsDeCreature';
import { porteurDuProfil } from '../../engine/trappingChoices';
import { parcoursDe } from '../../engine/pnjDeCarriere';
import { spawnEnemy } from '../monde/spawn';
import type { SceneEntity } from '../monde/scene';
import type { DotationResolue } from '../../engine/items/dotations';
import { individuDeRace } from '../monde/sceneNpc';
import { banqueDeNoms, generateName } from '../../engine/names';
import type { RefDesignee } from '../../data/schemas/grammaire/ref';
import type { ExpertConnu, executantSchema } from '../../data/schemas/grammaire/mecanique/valeursDOp';
import type { Sexe } from '../../data/schemas/grammaire/valeurs/apparence';
import { dataLabel } from '../../data/schemas/dataLabel';
import { careerLabelFor as carriereDansLeCatalogue, metierDe } from '../../data/schemas/catalogue/libelles';
import { planDeLEspece } from '../../data/schemas/catalogue/planDeBestiaire';
import { coeurDeLaPartie, collectionDuCatalogue, entreeDe, regleOffertePour, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { carriereSousLEdition } from '../../data/schemas/catalogue/carrieresAleatoires';
import type { CatalogueDeLaPartie } from '../machinerieDuNoyau';
import { recevoirLesObjetsDuCatalogue, remettreEtPorter, seServirDe } from '../remiseDObjets';
import { garanti } from '../../lib/garanti';
import { memoParIdentite } from '../../lib/memoParIdentite';
import type { RaisonDuRefus } from '../../engine/raisonsDuRefus';
import { cleDeProgression, type Coeur } from '../../engine/modeleDeProgression';
import { sourceAuxFaces, sourceDeLaGraine, sourceSousIdentite, type JetDeSource } from '../rollSeam';
import type { FacesDeNaissance, SourceDeDes } from '../../engine/dice';
import type { TirageDuGenerateur } from '../../data/schemas/grammaire/generateur';
import { tirerLePlan } from './vueDeLaCreation';
import { type GesteDuBrouillon } from './pagesDeLaCreation';

/** La fiche de recrutement peut prévoir des spécialisations et des objets hors de sa dotation de création. */
export type InitialisationDuRecrute = {
  designations: { niveau: number; ref: RefDesignee }[];
  dotations: DotationResolue[];
};

/** Les choix de création d'une recrue tranchés d'avance, le reste tiré à sa graine : son Talent de carrière et ses sorts au
 *  choix (`ChoixDeCreation`), et les spécialisations désignées à chaque niveau de sa carrière, le premier compris
 *  (`InitialisationDuRecrute.designations`). MyEdO/game#5707 */
export type ChoixDeLaRecrue = Required<Pick<ChoixDeCreation, 'careerTalent'>> & Pick<ChoixDeCreation, 'sortsChoisis'> & Partial<Pick<InitialisationDuRecrute, 'designations'>>;

/** Le budget d'une recrue : les PX qu'elle dépense depuis sa création et l'argent qu'elle dépense dans l'ordre de son
 *  plan (`porterParLeBudget`) ; `naissance` : elle en naît, au niveau qu'il dit de sa carrière, au profil moyen de son espèce, armée de l'équipement que son plan attend au niveau où elle naît, ses PX dépensés tant qu'une étape de ce plan reste à sa portée. MyEdO/game#5601 ; MyEdO/game#5215 */
export interface BudgetDEngagement { px: number; argent: Money; naissance?: number }

/** Ce qui refuse le budget `b` : des PX ou des pièces non entiers ou négatifs ; `null` s'il est admis. MyEdO/game#5214 */
export function refusDuBudget(b: BudgetDEngagement): RaisonDuRefus | null {
  const { px, argent } = b;
  return [px, argent.gold, argent.silver, argent.brass].every((v) => Number.isInteger(v) && v >= 0)
    ? null
    : { motif: 'budgetInvalide', px, argent };
}

/** Un brouillon de création engagé : l'id du héros qu'il bâtit posé quand le roster du siège le garde (absent : un id
 *  neuf), l'id de son entrée de roster quand ce n'est pas le sien (`Combatant.idDeRoster`), le plan de carrière qu'il
 *  suit (`Combatant.planDeCarriere`), l'initialisation de sa fiche de recrutement, le niveau de sa carrière où il
 *  entre (absent : le premier) ou son budget, qui le porte au niveau qu'il atteint (`niveauDeLEngagement`), et les tirages de personnage qu'il porte déjà
 *  (`Combatant.tirages`). */
interface EngagementDuBrouillon {
  brouillon: HorsDesignation<CreatorDraft>;
  id?: HorsDesignation<string>;
  idDeRoster?: HorsDesignation<IdDeHerosDuRoster>;
  plan?: IdDePlanDeCarriere;
  initialisation?: HorsDesignation<InitialisationDuRecrute>;
  niveau?: number;
  budget?: BudgetDEngagement;
  tirages?: HorsDesignation<TirageDuGenerateur[]>;
}

/** Une fiche de créature de la donnée, portée à un parcours de carrière s'il en a un : les champs de la branche `ref` de
 *  `PorteurDeFiche`, et le nom et le sexe de la personne qu'elle est ; sans sexe, ceux de la créature ; sans nom, tiré aux dés de sa
 *  naissance (`ficheDeLEngage`) ; les tirages de personnage qu'elle porte déjà (`Combatant.tirages`) ; ce qu'elle porte en plus de sa
 *  dotation (`porte`) ; l'identité sous laquelle tombent ses dés, son id à défaut (`individu`). MyEdO/game#5958 ; MyEdO/game#7489 ;
 *  MyEdO/game#5215 ; MyEdO/game#8184 */
export interface FicheDeCreature extends Pick<Extract<PorteurDeFiche, { ref: string }>, 'ref' | 'parcours' | 'gabarits'> { nom?: string; sexe?: Sexe; tirages?: TirageDuGenerateur[]; porte?: readonly DotationResolue['ref'][]; individu?: HorsDesignation<string> }

/** La personne qu'une offre propose d'engager : son profil, sa carrière et le Niveau qu'elle y a atteint. */
export type PersonneAEngager = z.output<typeof executantSchema>;

/** Qui un Effet engage au catalogue : une personne, ou une créature sans carrière. */
export type EngageAuCatalogue = PersonneAEngager | (Pick<PersonneAEngager, 'profil'> & { carriere?: undefined });

/** Le porteur de la fiche de la personne `p`, à sa carrière sous l'édition de `cat` (`carriereSousLEdition`), à défaut la
 *  sienne, que refuse `refusDeLaFiche`. ADE II 21 l.58, l.83 ; MyEdO/game#7489 */
export const porteurDeLExecutant = (p: PersonneAEngager, cat: Catalogue): Pick<FicheDeCreature, 'ref' | 'parcours'> =>
  ({ ref: p.profil.id, parcours: { carrieres: { [carriereSousLEdition(p.carriere.id, cat) ?? p.carriere.id]: p.niveau } } });

/** L'engagement de la personne `p` (`porteurDeLExecutant`), sous le sexe de l'individu de race qu'est son profil
 *  (`individuDeRace`). PUR. LDB 75 l.5-7 ; CRB 101 l.13 ; MyEdO/game#7489 */
export function engagementDeLaPersonne(p: EngageAuCatalogue, cat: Catalogue): EngagementDUneFiche {
  const sexe = individuDuProfil(p.profil.id, cat)?.sexe;
  return { fiche: { ...(p.carriere ? porteurDeLExecutant(p, cat) : { ref: p.profil.id }), ...(sexe && { sexe }) } };
}

/** L'engagement du personnage `ent` de la scène : sous le nom `nom`, le sien par défaut, à son sexe, au caractère que son auteur lui donne (`SceneEntity.tirage`) et à son parcours de carrière sous l'édition de
 *  `cat` ; `null` sans profil du Bestiaire ni carrière. PUR. LDB 75 l.5-7 ; CRB 101 l.13 ; MyEdO/game#7827 */
export function engagementDuPersonnage(ent: SceneEntity, cat: Catalogue, nom = ent.label): EngagementDUneFiche | null {
  const parcours = parcoursDe(ent);
  if (!ent.creature || !parcours) return null;
  const sexe = ent.appearance?.sex ?? individuDuProfil(ent.creature.id, cat)?.sexe;
  const carrieres = Object.fromEntries(Object.entries(parcours.carrieres).map(([id, niveau]) => [carriereSousLEdition(id, cat) ?? id, niveau]));
  return { fiche: { ref: ent.creature.id, parcours: { ...parcours, carrieres }, ...(nom ? { nom } : {}), ...(sexe && { sexe }), ...(ent.tirage ? { tirages: [ent.tirage] } : {}) } };
}

/** L'individu de race qu'est la personne du profil `profil` (`individuDeRace`). */
const individuDuProfil = (profil: string, cat: Catalogue) => individuDeRace({ kind: 'personnage', creature: { id: profil } }, cat);

/** Le nom de la personne `id` du profil `profil`, tiré à `des` à la banque de sa race (`generateName`) ; `null` sans banque.
 *  MyEdO/game#7489 */
function nomDeLaPersonne(profil: string, id: string, des: SourceDeDes, cat: Catalogue): string | null {
  const individu = individuDuProfil(profil, cat);
  return individu ? generateName(individu.race, individu.sexe, id, des, cat) : null;
}

/** Combien de noms se tirent avant d'en laisser deux pareils. */
const NOMS_ESSAYES = 24;

/** Le nom de la recrue de la fiche `f`, de la graine `graine` : celui de la fiche si nul des héros `places` ne le porte, sinon tiré à la liste de l'embauche de sa créature, sinon à la banque de la
 *  race que nomme cette embauche, sinon de la sienne (`generateName`) ; un prénom et un surnom, à défaut un prénom, à défaut un nom, qu'aucun des héros `places` ne
 *  porte ; celui de la fiche, ou `null`, sans rien où le tirer. PUR. MyEdO/game#7875 */
export function nomDeLaRecrue(f: Pick<FicheDeCreature, 'ref' | 'sexe' | 'nom'>, graine: number, places: readonly Combatant[], cat: Catalogue): string | null {
  const embauche = entreeDe('creatures', f.ref, cat)?.embauche;
  const { noms, race } = embauche && ('noms' in embauche || 'race' in embauche) ? embauche : {};
  const individu = individuDuProfil(f.ref, cat);
  const banque = race?.id ?? individu?.race;
  const portes = new Set<string>(places.map((h) => nomDe(h)));
  if (f.nom !== undefined && !portes.has(f.nom)) return f.nom;
  if (!noms && !banque) return f.nom ?? null;
  const essais = Array.from({ length: NOMS_ESSAYES }, (_, k) => (noms ? noms[(graine + k) % noms.length]
    : generateName(banque!, f.sexe ?? individu?.sexe ?? 'M', `${graine}/${k}`, sourceDeLaGraine, cat))).filter((nom) => nom !== null);
  return lePlusLibre(essais, portes, (nom) => nom);
}

/** Parmi `essais`, celui dont le nom (`nomme`) ne partage aucun mot avec ceux de `portes`, à défaut le prénom, à défaut le nom entier, à défaut le premier ; `null` sans essai. PUR. */
function lePlusLibre<T>(essais: readonly T[], portes: ReadonlySet<string>, nomme: (essai: T) => string): T | null {
  const prenom = (nom: string) => nom.split(' ')[0];
  const prenoms = new Set([...portes].map(prenom)), mots = new Set([...portes].flatMap((nom) => nom.split(' ')));
  return essais.find((e) => !nomme(e).split(' ').some((mot) => mots.has(mot))) ?? essais.find((e) => !prenoms.has(prenom(nomme(e)))) ?? essais.find((e) => !portes.has(nomme(e))) ?? essais[0] ?? null;
}

/** Le brouillon `d` de la graine `graine`, son nom retiré à sa banque (`CreatorDraft.jetsDuNom`) si l'un des héros `places` le porte déjà. PUR. MyEdO/game#7875 */
export function sousUnNomLibre(d: CreatorDraft, graine: number, places: readonly Combatant[], cat: Catalogue): CreatorDraft {
  const nom = (e: CreatorDraft) => e.label;
  const portes = new Set<string>(places.map((h) => nomDe(h))), race = d.jetsDuNom?.race, banque = race && portes.has(nom(d)) ? banqueDeNoms(race, d.apparence.sex, cat) : null;
  if (!race || !banque) return d;
  const essais = Array.from({ length: NOMS_ESSAYES }, (_, k) => avecLesRangsDuNom(d, race, banque.reservoirs.map((r, i) => 1 + (hashSeed(`nom/${graine}/${k}/${i}`) % r.length)), cat));
  return lePlusLibre(essais, portes, nom) ?? d;
}

/** La personne `id` qu'engage la fiche `f`, aux dés de `des`, sous son nom et son sexe, sans l'argent que tire sa Richesse
 *  de départ (`richesseDeLEngagement`). MyEdO/game#5958 ; MyEdO/game#7489 ; #7589 */
export function ficheDeLEngage({ nom: donne, sexe, tirages, porte: _porte, individu, ...porteur }: FicheDeCreature, id: string, desDeLaPartie: SourceDeDes, cat: Catalogue): Combatant {
  const des = individu === undefined ? desDeLaPartie : sourceSousIdentite(desDeLaPartie, id, individu);
  const nom = donne ?? (sexe && nomDeLaPersonne(porteur.ref, id, des, cat));
  return { ...spawnEnemy(porteur, id, undefined, des, { sansBourse: true, ...(sexe && { appearance: { sex: sexe } }) }, cat), ...(nom ? { label: dataLabel(nom) } : {}), ...(tirages ? { tirages } : {}) };
}

/** Les gages d'une semaine de l'engagé `e`, ceux que fixe sa fiche ou ceux du Statut de sa carrière sous l'édition de
 *  `cat` (`contratDe`). LDB 75 l.5 ; CRB 101 l.13 */
export const gagesDeLEngagement = (e: EngagementDUneFiche, cat: Catalogue): Money =>
  contratDe({ creatureId: e.fiche.ref }, statutTenu(carriereDeLEngagement(e, cat), cat), cat).semaine;

/** Les gages d'une semaine de la personne `p` (`gagesDeLEngagement`). */
export const gagesDeLaPersonne = (p: EngageAuCatalogue, cat: Catalogue): Money => gagesDeLEngagement(engagementDeLaPersonne(p, cat), cat);

/** Le métier de la personne `p`, de sexe `sexe` : le libellé de sa carrière sous l'édition de `cat`. */
export const metierDeLaPersonne = (p: PersonneAEngager, sexe: Sexe | undefined, cat: Catalogue): PlayerText =>
  carriereDansLeCatalogue({ career: carriereSousLEdition(p.carriere.id, cat) ?? p.carriere.id, ...(sexe && { appearance: { sex: sexe } }) }, cat);

/** L'expert qu'est la personne `p` : son sexe, son nom tiré à `des` sous l'id `id` (`nomDeLaPersonne`), à défaut celui de
 *  son métier. LDB 23 l.124 ; CRB 048 l.88 */
export function expertNomme(p: PersonneAEngager, id: string, des: SourceDeDes, cat: Catalogue): ExpertConnu {
  const sexe = individuDuProfil(p.profil.id, cat)?.sexe ?? 'M';
  return { ...structuredClone(p), nom: nomDeLaPersonne(p.profil.id, id, des, cat) ?? metierDeLaPersonne(p, sexe, cat), sex: sexe };
}

/** L'engagement de l'expert `e`, sous son nom, son sexe et l'id du héros qu'il est déjà devenu (`ExpertConnu.engage`).
 *  LDB 75 l.5-7 ; CRB 101 l.13 */
export const engagementDeLExpert = (e: ExpertConnu, cat: Catalogue): EngagementDUneFiche =>
  ({ fiche: { ...engagementDeLaPersonne(e, cat).fiche, nom: e.nom, sexe: e.sex }, ...(e.engage === undefined ? {} : { id: e.engage }) });

/** Une fiche engagée, sous l'id du héros qu'elle est déjà devenue (`id`, absent : un id neuf). */
interface EngagementDUneFiche { fiche: HorsDesignation<FicheDeCreature>; id?: HorsDesignation<string> }

/** Ce qu'un siège engage au groupe : un brouillon de création, un pré-tiré par son id, ou une fiche de créature de la
 *  donnée (`fiche`), que le geste bâtit comme le brouillon. Le noyau en bâtit le héros (`herosDeLEngagement`).
 *  MyEdO/game#5958 */
export type HerosEngage = EngagementDuBrouillon | { pretire: IdDePretire } | EngagementDUneFiche;

/** Ce qui remplace un héros du groupe : un brouillon ou un pré-tiré. */
export type RemplacantEngage = Exclude<HerosEngage, { fiche: unknown }>;

/** Un engagement prêt à bâtir : la fiche de créature à son id et aux faces de ses dés tombés (`naissances.ts`). #7589 */
export type HerosABatir = RemplacantEngage | { fiche: FicheDeCreature; id: string; faces: FacesDeNaissance };

/** Ce qui refuse la fiche `f` sous `cat` : une créature inconnue, ses gabarits refusés à cette créature (`refusDesGabarits`),
 *  ou son parcours refusé au porteur du profil de la créature (`refusDuParcours`) ; `null` si elle est admise.
 *  MyEdO/game#5958 ; CRB 113 ; MyEdO/game#7495 */
export function refusDeLaFiche(f: FicheDeCreature, cat: Catalogue): RaisonDuRefus | null {
  const creature = entreeDe('creatures', f.ref, cat);
  if (!creature) return { motif: 'ficheInconnue', id: f.ref };
  const fautes = refusDesGabarits(f.gabarits ?? [], f.ref, cat);
  if (fautes.length) return { motif: 'gabaritsRefuses', id: f.ref, fautes };
  const inconnu = f.porte?.find(({ id }) => !entreeDe('trappings', id, cat))?.id;
  if (inconnu !== undefined) return { motif: 'ficheInconnue', id: inconnu };
  return (f.parcours && refusDuParcours(f.parcours, porteurDuProfil(creature, cat), cat)) ?? null;
}

/** Le verdict de `h` dans `s` AVANT tout id forgé : l'id du héros qu'il bâtira quand il se connaît (pré-tiré, id de
 *  roster posé, fiche déjà engagée), absent pour un brouillon ou une fiche sans id, son espèce de création, absente pour une fiche, et la créature d'une fiche ; sinon la raison qui le refuse : son édition hors du cœur
 *  de la partie (`refusDeLEdition`), dont l'offre jugerait ses étapes, puis (pré-tiré inconnu, fiche
 *  refusée (`refusDeLaFiche`), étape invalide,
 *  niveau absent de sa carrière, niveau et budget posés ensemble, budget refusé (`refusDuBudget`), plan de carrière
 *  inconnu ou d'une autre carrière, ou
 *  niveau au-delà du premier, initialisation ou budget posés par un siège qui ne tient pas les décisions de groupe,
 *  `refusDeDecisionDeGroupe`, dé manquant à son plan, `jetsDuPlan`, ou au niveau où il entre, `ilManqueUnDe`). MyEdO/game#5303 ;
 *  MyEdO/game#5601 ; MyEdO/game#5958 ; #6161 */
export function verdictDEngagement(s: Pick<Jeu, 'battle' | 'net' | 'party' | 'compagnies' | 'detenus' | 'compagnieDuGroupe' | 'possessions'> & Partial<CatalogueDeLaPartie>, h: HerosEngage): { id: string | undefined; espece: string | undefined; creature?: string } | { refus: RaisonDuRefus } {
  const cat = catalogueDu(s);
  const refus = refusDeLEdition(editionDeLEngagement(h, cat), cat);
  return refus === null ? verdictDeLaForme(s, h, cat) : { refus };
}

/** Le verdict de `h` dans `s` sous `cat` propre à sa forme (`verdictDEngagement`). */
function verdictDeLaForme(s: Pick<Jeu, 'battle' | 'net' | 'party' | 'compagnies' | 'detenus' | 'compagnieDuGroupe' | 'possessions'>, h: HerosEngage, cat: Catalogue): { id: string | undefined; espece: string | undefined; creature?: string } | { refus: RaisonDuRefus } {
  if ('pretire' in h) {
    const def = entreeDe('pregens', h.pretire, cat);
    return def ? { id: idDuPretire(def.id), espece: def.species.id } : { refus: { motif: 'pretireInconnu', id: String(h.pretire) } };
  }
  if ('fiche' in h) {
    const refus = refusDeLaFiche(h.fiche, cat) ?? (h.fiche.porte ? refusDeDecisionDeGroupe(s) : null);
    return refus === null ? { id: h.id, espece: undefined, creature: h.fiche.ref } : { refus };
  }
  const refus = refusDuBrouillon(h.brouillon, cat);
  if (refus) return { refus };
  const carriere = { id: h.brouillon.careerId };
  const niveau = h.niveau ?? h.budget?.naissance;
  if (niveau !== undefined && !draftLevel(h.brouillon, niveau, cat)) return { refus: { motif: 'niveauHorsCarriere', carriere, niveau } };
  if (h.niveau !== undefined && h.budget) return { refus: { motif: 'niveauEtBudget' } };
  const refusB = h.budget ? refusDuBudget(h.budget) : null;
  if (refusB) return { refus: refusB };
  if (h.plan !== undefined) {
    const plan = entreeDe('plansDeCarriere', h.plan, cat);
    if (!plan) return { refus: { motif: 'planInconnu' } };
    if (carriereSousLEdition(plan.carriere.id, cat) !== h.brouillon.careerId) return { refus: { motif: 'planHorsCarriere', plan: { id: h.plan }, carriere } };
  }
  const refusDuSiege = ((h.niveau ?? 1) > 1 || h.initialisation || h.budget) ? refusDeDecisionDeGroupe(s) : null;
  if (refusDuSiege) return { refus: refusDuSiege };
  if (jetsDuPlan(h, cat).length) return { refus: { motif: 'creationInachevee', reste: 'planDeCarriere' } };
  if (ilManqueUnDe(h.brouillon, niveauDeLEngagement(h, cat), cat)) return { refus: { motif: 'creationInachevee', reste: 'bourse' } };
  return { id: h.id, espece: h.brouillon.speciesId };
}

/** Le héros que le noyau bâtit de `h`, que `verdictDEngagement` admet : le pré-tiré de la donnée (`pretire`), sans ses
 *  possessions à quantité aux dés (`possessionsDeLEngagement`), le combattant de la fiche (`ficheDeLEngage`), membre du
 *  groupe à l'édition de son engagement (`editionDeLEngagement`), ou le héros du brouillon (`herosDuBrouillon`). #4208 ;
 *  MyEdO/game#5303 ; MyEdO/game#5601 ;
 *  MyEdO/game#5958 ; #7129 */
export function herosDeLEngagement(h: HerosABatir, idNeuf: FabriqueDId, cat: Catalogue = catalogueDuProcessus()): Combatant {
  if ('pretire' in h) return pretire(idNeuf, h.pretire, cat);
  if ('fiche' in h) {
    const edition = editionDeLEngagement(h, cat);
    const nu = ficheDeLEngage(h.fiche, h.id, sourceAuxFaces(new Map(Object.entries(h.faces))).des, cat);
    const { heros, objets } = recevoirLesObjetsDuCatalogue(nu, (h.fiche.porte ?? []).map((ref) => ({ ref })), idNeuf, cat);
    const ne = objets.length ? seServirDe(heros, objets, cat) : heros;
    return {
      ...ne, ...(francTireur(ne, cat) && { items: ne.items?.map((i) => ({ ...i, propreAuFranc: true as const })) }), camp: 'groupe',
      ...(edition === '5e' ? { progression: edition } : {}),
    };
  }
  const { id, ...engagement } = h;
  return auxIdsDe(essaiDe(engagement, cat), id, idNeuf);
}

/** Le héros que bâtirait l'engagement `h` s'il entrait aussitôt dans la partie `s`, aux ids de `idNeuf`, absente : celle d'un
 *  essai (`essaiDe`) : sa fiche sous l'id et aux faces qu'elle a déjà, sinon aux dés de l'id que la partie forgera. MyEdO/game#5215 */
export const apercuDeLEngagement = (h: HerosEngage | HerosABatir, { catalogue, prochainId }: Pick<Jeu & CatalogueDeLaPartie, 'catalogue' | 'prochainId'>, idNeuf?: FabriqueDId): Combatant =>
  ('brouillon' in h && !idNeuf ? essaiDe(h, catalogue).heros
    : herosDeLEngagement('fiche' in h ? { id: idDuGenre(GENRE_DU_HEROS, prochainId), faces: {}, ...h } : h, idNeuf ?? fabriqueLocale('essai'), catalogue));

/** Le héros du brouillon engagé `h`, aux ids de `idNeuf` : bâti sous son plan de carrière et ce qu'il donne à l'engagement (`aLEngagement`), l'une des mutations qu'il propose (`mutationsDuPlan`) à sa graine, ses dotations
 *  d'initialisation remises et portées (`remettreEtPorter`), puis porté par son budget (`porterParLeBudget`) ou au
 *  niveau de son engagement (`porterAuNiveau`), au plein Statut de sa carrière (`auPleinStatut`) ; un PNJ (`CreatorDraft.pnj`) est désigné important, sinon il perd son Destin et sa
 *  Résilience (`pnjDeLEngagement`). Le plan se suit aux dés de `des`, aux flux du porteur du brouillon (`desDuPlan`).
 *  MyEdO/game#5303 ; MyEdO/game#5601 ; MyEdO/game#5959 ; #7589 */
function herosDuBrouillon(h: EngagementDuBrouillon, idNeuf: FabriqueDId, des: SourceDeDes, cat: Catalogue): Combatant {
  let hero = buildHero(h.brouillon, idNeuf, h.id, cat);
  if (h.plan !== undefined) {
    const { label, aLEngagement } = garanti(entreeDe('plansDeCarriere', h.plan, cat), h.plan, 'plan de l’engagement');
    hero = { ...hero, planDeCarriere: h.plan };
    if (aLEngagement) applyOps(hero, aLEngagement, { idNeuf, auteurId: null, catalogue: cat, label: dataLabel(label), source: { kind: 'planDeCarriere', id: h.plan } });
    const offertes = mutationsDuPlan(hero, cat);
    if (offertes.length) attacherLaMutation(hero, garanti(mutationById(offertes[hashSeed(`mutation/${h.brouillon.seed}`) % offertes.length].id, cat), h.plan, 'mutation du plan'), [], null, cat);
  }
  for (const { niveau, ref } of h.initialisation?.designations ?? []) {
    const verdict = designationDeCompetence(hero, niveau, ref, cat);
    if ('heros' in verdict) hero = verdict.heros;
  }
  hero = remettreEtPorter(hero, h.initialisation?.dotations ?? [], idNeuf, cat);
  const duPorteur = sourceSousIdentite(des, hero.id, h.brouillon.desDuPlan?.porteur ?? hero.id);
  hero = h.budget ? porterParLeBudget(hero, h.budget, idNeuf, duPorteur, cat) : porterAuNiveau(hero, h.niveau ?? 1, idNeuf, duPorteur, cat);
  hero = structuredClone(auPleinStatut(hero));
  rangerSonVrac(hero, cat);
  poserLesSetsPermis(hero, panoplierChaqueArme, cat);
  if (h.brouillon.pnj) hero = pnjDeLEngagement(hero, h.brouillon.pnj);
  if (h.tirages) hero = { ...hero, tirages: h.tirages };
  return h.idDeRoster ? { ...hero, idDeRoster: h.idDeRoster } : hero;
}

/** Le PNJ `pnj` que devient le héros `hero`, l'importance que son brouillon en dit (`Combatant.important`) : important, il garde ses réserves ; sinon ses réserves de Destin et de
 *  Résilience sont vides. LDB 17 l.9 */
function pnjDeLEngagement(hero: Combatant, pnj: NonNullable<CreatorDraft['pnj']>): Combatant {
  if (pnj.important) return { ...hero, important: true };
  return { ...hero, ...(pnj.important === false ? { important: false } : {}), fate: 0, ...(hero.resilience !== undefined ? { resilience: 0 } : {}) };
}

/** La source des dés du plan de carrière du brouillon `d` (`desDuPlan`). */
const desDuPlanDe = (d: CreatorDraft) => sourceAuxFaces(new Map(Object.entries(d.desDuPlan?.faces ?? {})));

/** Combien d'essais de héros un catalogue retient. */
const ESSAIS_RETENUS = 512;
const essaisRetenus = memoParIdentite((_cat: Catalogue) => new Map<string, EssaiDuHeros>());

/** L'essai du héros de `h` sous `cat`, retenu par ce que dit l'engagement, les dés de sa bourse exceptés (`ESSAIS_RETENUS`) : un monde
 *  rebâti à la même graine relève les mêmes recrues. Le héros, aux ids d'une fabrique jetable (#2907), et les jets de son plan de carrière. À lire, jamais à écrire. MyEdO/game#5041 */
function essaiDe(h: EngagementDuBrouillon, cat: Catalogue): EssaiDuHeros {
  const { brouillon: { facesDeLaBourse: _bourse, ...brouillon }, ...engagement } = h;
  const retenus = essaisRetenus(cat), cle = JSON.stringify([brouillon, engagement]);
  const retenu = retenus.get(cle);
  if (retenu) return retenu;
  const { des, jets } = desDuPlanDe(h.brouillon), forges = new Map<string, GenreDId>(), jetable = fabriqueLocale('essai');
  const heros = herosDuBrouillon(h, (genre) => { const id = jetable(genre); forges.set(id, genre); return id; }, des, cat);
  const essai = { heros, forges, jets: jets() };
  if (retenus.size >= ESSAIS_RETENUS) retenus.clear();
  retenus.set(cle, essai);
  return essai;
}
/** `forges` : les ids jetables de l'essai, dans leur ordre. */
interface EssaiDuHeros { heros: Combatant; forges: ReadonlyMap<string, GenreDId>; jets: (JetDeSource & { tombe: boolean })[] }

/** Le héros de l'essai, sous l'id `id`, absent : un id neuf, et aux ids que forge `idNeuf` à la place des siens, dans leur ordre. PUR. */
function auxIdsDe({ heros, forges }: EssaiDuHeros, id: string | undefined, idNeuf: FabriqueDId): Combatant {
  const neufs = new Map([...forges].map(([jetable, genre]) => [jetable, jetable === heros.id && id !== undefined ? id : idNeuf(genre)]));
  const copie = <T>(x: T): T => {
    if (typeof x === 'string') return (neufs.get(x) ?? x) as T;
    if (Array.isArray(x)) return x.map(copie) as T;
    return typeof x === 'object' && x !== null ? Object.fromEntries(Object.entries(x).map(([cle, v]) => [neufs.get(cle) ?? cle, copie(v)])) as T : x;
  };
  return copie(heros);
}

/** Les jets que le plan de carrière demande pour porter le héros de `h` au niveau ou par le budget de son engagement, et
 *  que son brouillon n'a pas (`essaiDe`). #7589 */
export function jetsDuPlan(h: EngagementDuBrouillon, cat: Catalogue = catalogueDuProcessus()): JetDeSource[] {
  if (!h.budget && (h.niveau ?? 1) === 1) return [];
  return essaiDe(h, cat).jets.filter((j) => !j.tombe);
}

/** L'engagement `h`, les dés de son plan de carrière tombés par `lever` (`jetsDuPlan`), aux flux de `porteur`, l'id du héros
 *  qu'il bâtira. #7589 */
export function auxDesDuPlan<H extends EngagementDuBrouillon>(h: H, porteur: string, lever: (d: CreatorDraft, tirage: GesteDuBrouillon) => CreatorDraft, cat: Catalogue = catalogueDuProcessus()): H {
  const aLever = { ...h, brouillon: { ...h.brouillon, desDuPlan: { porteur, faces: {} } } };
  const jets = jetsDuPlan(aLever, cat);
  return jets.length ? { ...h, brouillon: lever(h.brouillon, tirerLePlan(porteur, jets)) } : aLever;
}

/** Le Niveau de carrière où entre le brouillon engagé `h` : celui que son budget atteint, lu d'un essai de son héros
 *  (`essaiDe`), ou celui de son engagement (absent : le premier). MyEdO/game#5601 */
export function niveauDeLEngagement(h: EngagementDuBrouillon, cat: Catalogue = catalogueDuProcessus()): number {
  return h.budget ? essaiDe(h, cat).heros.careerLevel ?? 1 : h.niveau ?? 1;
}

/** La carrière et le Niveau du héros que `h` bâtira, lus avant de le bâtir : la carrière actuelle du pré-tiré ou du
 *  parcours de la fiche (aucune sans parcours), ou celle du brouillon au Niveau où il entre (`niveauDeLEngagement`).
 *  MyEdO/game#5222 ; MyEdO/game#5601 ; MyEdO/game#5958 */
export function carriereDeLEngagement(h: HerosEngage, cat: Catalogue = catalogueDuProcessus()): PorteurDeStatut {
  if ('pretire' in h) {
    const actuelle = carriereActuelle(garanti(entreeDe('pregens', h.pretire, cat), String(h.pretire), 'pré-tiré'));
    return { career: actuelle?.id, careerLevel: actuelle?.niveau };
  }
  if ('fiche' in h) {
    const actuelle = h.fiche.parcours && carriereActuelle(h.fiche.parcours);
    return { career: actuelle?.id, careerLevel: actuelle?.niveau };
  }
  return { career: h.brouillon.careerId, careerLevel: niveauDeLEngagement(h, cat) };
}

/** L'édition du héros que `h` bâtira sous `cat`, lue avant de le bâtir : la procédure du brouillon, le cœur de la
 *  partie (`coeurDeLaPartie`) pour une fiche de PNJ, ou celle que porte la fiche du pré-tiré (`FicheDeHeros.progression`).
 *  CRB 116 l.7, l.11 ; #6161 ; #7129 ; #6129 */
function editionDeLEngagement(h: HerosEngage, cat: Catalogue): Coeur {
  if ('brouillon' in h) return h.brouillon.procedure;
  return 'fiche' in h ? coeurDeLaPartie(cat) : cleDeProgression(entreeDe('pregens', h.pretire, cat) ?? {});
}

/** Ce qui refuse un héros de l'édition `edition` (`cleDeProgression`, `editionDeLEngagement`) sous le cœur de `cat`
 *  (`coeurDeLaPartie`) : une autre édition sous un cœur qui n'offre pas la règle `creation-5e` (`regleOffertePour`) ;
 *  `null` s'il est admis. #6161 #6167 */
export function refusDeLEdition(edition: Coeur, cat: Catalogue): RaisonDuRefus | null {
  const coeur = coeurDeLaPartie(cat);
  if (edition === coeur) return null;
  const creation5e = garanti(entreeDe('reglesOptionnelles', 'creation-5e', cat), 'creation-5e', 'règle optionnelle');
  return regleOffertePour(creation5e, coeur) ? null : { motif: 'editionHorsCoeur', edition, coeur };
}

/** Les possessions de `h` dont le nombre se tire à son entrée : celles d'un pré-tiré imprimées à quantité aux dés
 *  (`possessionsAuxDes`) ; aucune pour une fiche ou un brouillon, dont les dés sont tombés (`jetsDesDotations`).
 *  EDOC 145 l.376 ; ZI 52 l.3 ; #7589 */
export const possessionsDeLEngagement = (h: HerosEngage, cat: Catalogue = catalogueDuProcessus()): TrappingRef[] =>
  ('pretire' in h ? possessionsAuxDes(garanti(entreeDe('pregens', h.pretire, cat), String(h.pretire), 'pré-tiré')) : []);

/** La Richesse de départ de `h` au recrutement : la somme imprimée de la fiche du pré-tiré ; celle d'une fiche au Statut
 *  de la carrière actuelle de son parcours (`carriereDeLEngagement`, `gainDeStatut`), rien sans parcours ; l'une et l'autre
 *  à ses dés, qui tombent à son entrée ; ou le montant du brouillon, ses dés tombés, au Statut du niveau où il entre
 *  (`niveauDeLEngagement`), l'apport de son Entreprise de départ débité (`richesseDeDepart`). La fiche à carrière suit
 *  le PJ, valeur maison. LDB 06 l.258 ; ADE3 06 l.20 ;
 *  ZI 52 l.5-9 ; MyEdO/game#5303 ; MyEdO/game#5601 ; MyEdO/game#5958 ; MyEdO/game#6083 ; #7589 */
export function richesseDeLEngagement(h: HerosEngage, cat: Catalogue = catalogueDuProcessus()): Money | Somme {
  if ('pretire' in h) return garanti(entreeDe('pregens', h.pretire, cat), String(h.pretire), 'pré-tiré').richesse;
  if ('fiche' in h) {
    const porteur = carriereDeLEngagement(h, cat);
    if (!porteur.career) return fromBrass(0);
    const { tier, standing } = statutTenu(porteur, cat);
    const { de, unite } = gainDeStatut(tier, standing);
    return { monnaie: unite, count: de.n > 0 ? { roll: de } : { fixed: de.plus ?? 0 } };
  }
  return richesseDeDepart(h.brouillon, niveauDeLEngagement(h, cat), cat);
}

/** Un pré-tiré tel que le groupe le recrute : son nom, son espèce, sa carrière en cours, l'intention qui le recrute,
 *  et le refus de son recrutement (`refusDeRecruter`), `null` s'il se recrute. */
export interface PretireOffert {
  id: IdDePretire;
  nom: string;
  espece: string | null;
  carriere: string;
  recrutement: Intention;
  refus: RaisonDuRefus | null;
}

/** Chaque pré-tiré de la donnée (`pregens`, dans son ordre) tel que le groupe de `s` le recrute. */
export function pretiresOfferts(s: EtatDeLEntree): PretireOffert[] {
  const cat = catalogueDu(s);
  return collectionDuCatalogue('pregens', cat).map((d) => ({
    id: d.id,
    nom: d.label,
    espece: entreeDe('species', d.species.id, cat)?.label ?? null,
    carriere: carriereDansLeCatalogue({ career: carriereActuelle(d)?.id, appearance: { sex: d.sex } }, cat),
    recrutement: { type: 'recruterLeHeros', args: [{ pretire: d.id }] },
    refus: refusDeRecruter(s, { pretire: d.id }),
  }));
}

/** Un héros du roster tel que le groupe le recrute : son nom, son espèce, sa carrière en cours, l'intention qui le
 *  recrute, et le refus de son recrutement (`refusDeRecruter`), `null` s'il se recrute. */
export interface HerosDuRosterOffert {
  id: IdDeHerosDuRoster;
  nom: string;
  espece: string | null;
  carriere: string | null;
  recrutement: Intention;
  refus: RaisonDuRefus | null;
}

/** Chaque entrée de `roster`, dans son ordre, telle que le groupe de `s` la recrute : son brouillon engagé sous l'id
 *  de son héros, que le roster garde. */
export function herosDuRosterOfferts(s: EtatDeLEntree, roster: readonly RosterEntry[]): HerosDuRosterOffert[] {
  const cat = catalogueDu(s);
  return roster.map((e) => {
    const engage: HerosEngage = { brouillon: e.draft, id: e.hero.id };
    return {
      id: e.hero.id,
      nom: e.hero.label,
      espece: entreeDe('species', e.hero.species, cat)?.label ?? null,
      carriere: e.hero.career ? carriereDansLeCatalogue(e.hero, cat) : null,
      recrutement: { type: 'recruterLeHeros', args: [engage] },
      refus: refusDeRecruter(s, engage),
    };
  });
}

/** Un héros offert à gages à une compagnie, ou rappelé par celle d'où il est détaché : son nom, son espèce, sa carrière
 *  en cours, ses gages de la semaine et la prime de son engagement (`contratDe`), absente d'un membre déjà à gages ou qui se détache, l'intention qui le fait passer à cette compagnie
 *  (`changerDeCompagnie`) et le refus de ce passage, celui de la tenue (`sujetsDuTransfert`) puis le sien
 *  (`refusDeTransfererLeReserviste`), `null` s'il passe. MyEdO/game#5236 ; MyEdO/game#7018 */
export interface CandidatOffert {
  id: IdDeHerosPlace;
  nom: string;
  espece: string | null;
  carriere: string | null;
  gages: Money;
  prime: Money | undefined;
  engagement: Extract<Intention, { type: 'changerDeCompagnie' }>;
  refus: RaisonDuRefus | null;
}

/** L'état que lisent les offres de places : le transfert et la tenue. */
type EtatDesOffres = Parameters<typeof refusDeTransfererLeReserviste>[0] & Pick<Jeu, 'possessions'>;

/** Les compagnies autres que celle du groupe de `s`, au même lieu qu'elle (`refusAutreLieu`), dans leur ordre. */
const compagniesAuLieuDuGroupe = (s: EtatDesOffres) =>
  s.compagnies.filter((c) => c.id !== s.compagnieDuGroupe && refusAutreLieu(s, c.id, s.compagnieDuGroupe) === null);

/** Le membre de réserve `h` offert à gages à la compagnie `compagnie` sur l'état `s`, ou, si elle est celle d'où il est
 *  détaché (`Combatant.gages`), rappelé sans gages. MyEdO/game#7018 */
function candidatOffert(s: EtatDesOffres, h: Combatant, compagnie: IdDeCompagnie): CandidatOffert {
  const cat = catalogueDu(s);
  const options: OptionsDeRecrutement = h.gages?.detacheDe === compagnie ? {} : { aGages: true };
  const { semaine, prime } = contratDe(h, actorStatus(h, cat), cat);
  return {
    id: h.id,
    nom: nomDe(h),
    espece: entreeDe('species', h.species, cat)?.label ?? planDeLEspece(h.species, cat)?.label ?? null,
    carriere: h.career ? metierDe(h, cat) : null,
    gages: semaine,
    prime,
    engagement: { type: 'changerDeCompagnie', args: [h.id, compagnie, options] },
    refus: refusDeLaTenue(premiereCompagnieTenante(s, sujetsDuTransfert(s, h.id, compagnie, options))) ?? refusDeTransfererLeReserviste(s, h.id, compagnie, options),
  };
}

/** Chaque membre de la réserve d'une autre compagnie que celle du groupe de `s`, au même lieu qu'elle
 *  (`compagniesAuLieuDuGroupe`), dans l'ordre des compagnies puis de leur réserve, tel que le groupe l'engage à gages ;
 *  chez une compagnie tenue par l'IA (`Compagnie.pilotage`), le seul membre détaché du groupe, qu'il rappelle.
 *  MyEdO/game#5236 ; MyEdO/game#7525 */
export function candidatsOfferts(s: EtatDesOffres): CandidatOffert[] {
  return compagniesAuLieuDuGroupe(s).flatMap((c) => herosDeLaReserve(c).filter((h) => !c.pilotage || h.gages?.detacheDe === s.compagnieDuGroupe).map((h) => candidatOffert(s, h, s.compagnieDuGroupe)));
}

/** Les places que chaque autre compagnie au même lieu que celle du groupe de `s` (`compagniesAuLieuDuGroupe`) offre à
 *  chaque membre de la réserve du groupe, dans l'ordre des compagnies puis de cette réserve : le membre tel que la
 *  compagnie l'engage à gages, ou qu'elle le refuse (`refusDeLaCompagnie`) ; avec `ensemble`, aux seuls membres de ces ids,
 *  qui partent ensemble. MyEdO/game#7018 ; MyEdO/game#7781 */
export function placesOffertes(s: EtatDesOffres & Parameters<typeof refusDeLaCompagnie>[0], ensemble?: readonly string[]): CandidatOffert[] {
  const reserve = s.compagnies.filter((c) => c.id === s.compagnieDuGroupe).flatMap(herosDeLaReserve).filter((h) => !ensemble || ensemble.includes(h.id));
  return compagniesAuLieuDuGroupe(s).flatMap((c) => reserve.map((h) => {
    const offert = candidatOffert(s, h, c.id);
    return { ...offert, prime: undefined, refus: offert.refus ?? refusDeLaCompagnie(s, c.id, ensemble ? reserve : [h]) };
  }));
}

/** Ce qu'une entrée de l'engagement (`EntreeDeLEngagement`) dit de son refus : le héros qu'elle édite, ou la compagnie
 *  qui lève le brouillon ; hors du groupe, rien ; sans aucun, un héros nouveau au groupe. */
export type EntreeAJuger = { heroId?: IdDeHeros } | { compagnie: IdDeCompagnie } | { horsGroupe: true };

/** Le refus de l'entrée `entree` d'un héros de l'espèce `espece` (absente : encore à choisir) pour le siège qui décide :
 *  en édition du héros `heroId`, le refus de le composer
 *  (`refusDeComposerLeHeros`), puis son absence du groupe, puis la partie en cours (`partieEnCours`) ; sinon le refus de
 *  l'entrée d'un héros nouveau dans la compagnie qui le lève, celle du groupe par défaut (`refusDEntree`). `null` s'il
 *  entre, ou s'il se crée hors du groupe. */
export function refusDeLEntreeDeLEngagement(s: EtatDeLEntree & Pick<Jeu, 'scene' | 'pendingCampaign'>, entree: EntreeAJuger, espece?: string): RaisonDuRefus | null {
  if ('horsGroupe' in entree) return null;
  if ('compagnie' in entree) return refusDEntree(s, undefined, espece, entree.compagnie);
  const { heroId } = entree;
  if (!heroId) return refusDEntree(s, undefined, espece);
  return refusDeComposerLeHeros(s, heroId, decidingSeat(s))
    ?? (s.party.some((h) => h.id === heroId) ? null : { motif: 'herosAbsentDuGroupe' })
    ?? (partieEnCours(s) ? { motif: 'editionEnPartie' } : null);
}

/** Le refus d'engager `d` par l'entrée `entree` pour le siège qui décide : le refus de l'entrée
 *  (`refusDeLEntreeDeLEngagement`), puis son édition (`refusDeLEdition`), puis la première étape invalide
 *  (`refusDuBrouillon`). `null` s'il s'engage. #6168 */
export function refusDEngagement(s: Parameters<typeof refusDeLEntreeDeLEngagement>[0] & Partial<CatalogueDeLaPartie>, d: CreatorDraft, entree: EntreeAJuger): RaisonDuRefus | null {
  const cat = catalogueDu(s);
  return refusDeLEntreeDeLEngagement(s, entree, d.speciesId) ?? refusDeLEdition(d.procedure, cat) ?? refusDuBrouillon(d, cat);
}

/** Ce que l'engagement de `d` écrit au roster : le héros sous l'id `heroId` (celui du héros édité, ou celui de son
 *  entrée de roster), les ids de ses possessions tirés de `idDuRoster`, sa Richesse de départ et le brouillon EXACT,
 *  que le roster garde pour rouvrir le héros sans perte et l'engager de nouveau. */
export function engagement(d: CreatorDraft, idDuRoster: FabriqueDuRoster, heroId: IdDeHerosDuRoster, cat: Catalogue = catalogueDuProcessus()): RosterEntry {
  return { hero: { ...buildHero(d, idDuRoster, heroId, cat), id: heroId }, wealth: richesseDeDepart(d, 1, cat), draft: d };
}

/** L'intention qui fait entrer un brouillon engagé au groupe. */
export type IntentionDEngagement = Extract<Intention, { type: 'recruterLeHeros' | 'remplacerLeHeros' }>;

/** Où entre le brouillon engagé : son entrée de roster sous l'id `idDeLEntree`, en édition en place du héros `heroId`, né de
 *  l'origine `origine` s'il l'a choisie d'abord (`admisParLOrigine`) ;
 *  ou, sans roster, la compagnie `compagnie` qui le lève, aux options `options` ; ou nulle part, hors du groupe
 *  (`horsGroupe`) : l'hôte garde le brouillon. */
export type EntreeDeLEngagement =
  | { idDeLEntree: HorsDesignation<IdDeHerosDuRoster>; heroId?: IdDeHeros; origine?: IdDOrigine }
  | { compagnie: IdDeCompagnie; options: OptionsDeRecrutement }
  | { horsGroupe: true };

/** L'intention qui fait entrer le brouillon `d` par `entree` : levé dans sa compagnie sous un id neuf, ou ajouté au groupe
 *  sous l'id de son entrée de roster (`recruterLeHeros`), ou, en édition, en place du héros `heroId`, qui garde son id et
 *  désigne son entrée par `idDeRoster` quand elle porte un autre id (`remplacerLeHeros`). */
export function intentionDEngagement(d: CreatorDraft, entree: Exclude<EntreeDeLEngagement, { horsGroupe: true }>): IntentionDEngagement {
  if ('compagnie' in entree) return { type: 'recruterLeHeros', args: [{ brouillon: d }, entree.compagnie, entree.options] };
  const { idDeLEntree, heroId } = entree;
  if (!heroId) return { type: 'recruterLeHeros', args: [{ brouillon: d, id: idDeLEntree }] };
  return { type: 'remplacerLeHeros', args: [heroId, { brouillon: d, id: heroId, ...(idDeLEntree === heroId ? {} : { idDeRoster: idDeLEntree }) }] };
}

/** L'intention qui renvoie du groupe le héros `heroId`. */
export function intentionDeRenvoi(heroId: string): Intention {
  return { type: 'renvoyerLeHeros', args: [heroId] };
}

/** L'intention qui lie le héros `heroId` à son patron `patronId`, ou l'en délie (`null`). */
export function intentionDAffectationAuPatron(heroId: IdDeHerosPlace, patronId: IdDeHerosPlace | null): Extract<Intention, { type: 'affecterAuPatron' }> {
  return { type: 'affecterAuPatron', args: [heroId, patronId] };
}

/** L'intention qui crée une compagnie nommée `label`, sans profil, aux options `o` (`creerLaCompagnie`). */
export function intentionDeCreationDeCompagnie(label: string, o?: OptionsDeCreationDeCompagnie): Extract<Intention, { type: 'creerLaCompagnie' }> {
  return { type: 'creerLaCompagnie', args: o ? [label, undefined, o] : [label] };
}
