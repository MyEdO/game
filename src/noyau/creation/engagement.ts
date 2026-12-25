/**
 * L'ENGAGEMENT d'un héros dans le groupe (#3059, #3370) : ce qu'un siège engage (un brouillon de création, un pré-tiré
 * désigné par son id ou une fiche de créature de la donnée), le héros que le noyau en bâtit, son verdict, lu par le geste
 * ET par l'écran, et ce que l'engagement d'un brouillon écrit au roster. La procédure sur le roster d'un hôte : `engagerLeHeros` (`hote/roster.ts`).
 */
import { type PlayerText } from '../../i18n/playerText';
import type { z } from 'zod';
import { fabriqueLocale, type FabriqueDId, type FabriqueDuRoster } from '../../engine/fabriqueDId';
import { GENRE_DU_HEROS, idDuPretire, type IdDeHerosDuRoster } from '../../lib/idDeHerosDuRoster';
import { catalogueDu } from '../../engine/catalogueDu';
import type { Combatant } from '../../engine/types';
import { fromBrass, type Money } from '../../engine/money';
import { actorStatus, statutTenu, type PorteurDeStatut } from '../../engine/social';
import { rollInitialWealth } from '../../engine/creation';
import type { Jeu } from '../etat';
import type { Intention } from '../partie';
import type { RosterEntry } from '../persistance/roster';
import type { IdDeCompagnie, IdDeHeros, IdDeHerosPlace, IdDePlanDeCarriere, IdDePretire } from '../designations';
import type { HorsDesignation } from '../actionsDuNoyau';
import { decidingSeat, refusDeDecisionDeGroupe } from '../netOwnership';
import {
  designationDeCompetence,
  partieEnCours,
  refusDEntree,
  refusDeComposerLeHeros,
  refusDeRecruter,
  refusDeTransfererLeReserviste,
  type EtatDeLEntree,
  type OptionsDeCreationDeCompagnie,
  type OptionsDeRecrutement,
} from '../partyFlow';
import { herosDeLaReserve, premiereCompagnieTenante, refusAutreLieu, refusDeLaTenue, sujetsDuTransfert } from '../compagnies';
import { gagesHebdo } from '../../engine/gages';
import { nomDe } from '../../engine/nom';
import { buildHero, draftLevel, ilManqueUnDe, refusDuBrouillon, richesseDeDepart, type CreatorDraft } from './brouillon';
import { porterAuNiveau, porterParLeBudget } from '../monde/planDuNiveau';
import { possessionsTireesDuPretire, pretire, richesseDuPretire } from '../../data/pregens';
import type { RNG } from '../../engine/dice';
import { carriereActuelle, refusDuParcours } from '../../engine/pnjDeCarriere';
import type { PorteurDeFiche } from '../../engine/statblock';
import { porteurDuProfil } from '../../engine/trappingChoices';
import { parcoursDe } from '../../engine/pnjDeCarriere';
import { spawnEnemy } from '../monde/spawn';
import type { SceneEntity } from '../monde/scene';
import { individuDeRace, nomSurLaGraine } from '../monde/sceneNpc';
import { armuresSousLesRegles, recomputeLoadout, type DotationResolue } from '../../engine/items';
import type { RefDesignee } from '../../data/schemas/grammaire/ref';
import type { ExpertConnu, executantSchema } from '../../data/schemas/grammaire/mecanique';
import type { Sexe } from '../../data/schemas/grammaire/valeurs';
import { dataLabel } from '../../data/schemas/dataLabel';
import { careerLabelFor as carriereDansLeCatalogue } from '../../data/schemas/catalogue/libelles';
import { coeurDeLaPartie, collectionDuCatalogue, entreeDe, regleOffertePour, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { carriereSousLEdition } from '../../data/schemas/catalogue/carrieresAleatoires';
import type { CatalogueDeLaPartie } from '../machinerieDuNoyau';
import { remettreEtPorter } from '../remiseDObjets';
import { garanti } from '../../lib/garanti';
import type { RaisonDuRefus } from '../../engine/journal';
import { cleDeProgression, type Coeur } from '../../engine/modeleDeProgression';

/** La fiche de recrutement peut prévoir des spécialisations et des objets hors de sa dotation de création. */
export type InitialisationDuRecrute = {
  designations: { niveau: number; ref: RefDesignee }[];
  dotations: DotationResolue[];
};

/** Le budget d'une recrue : les PX qu'elle dépense depuis sa création et l'argent qu'elle dépense dans l'ordre de son
 *  plan (`porterParLeBudget`). MyEdO/game#5601 */
export interface BudgetDEngagement { px: number; argent: Money }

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
 *  entre (absent : le premier) ou son budget, qui le porte au niveau qu'il atteint (`niveauDeLEngagement`). */
interface EngagementDuBrouillon {
  brouillon: HorsDesignation<CreatorDraft>;
  id?: HorsDesignation<string>;
  idDeRoster?: HorsDesignation<IdDeHerosDuRoster>;
  plan?: IdDePlanDeCarriere;
  initialisation?: HorsDesignation<InitialisationDuRecrute>;
  niveau?: number;
  budget?: BudgetDEngagement;
}

/** Une fiche de créature de la donnée, portée à un parcours de carrière s'il en a un : les champs de la branche `ref` de
 *  `PorteurDeFiche`, et le nom et le sexe de la personne qu'elle est ; sans sexe, ceux de la créature ; sans nom, tiré sur l'id du
 *  héros (`herosDeLEngagement`). MyEdO/game#5958 ;
 *  MyEdO/game#7489 */
export interface FicheDeCreature extends Pick<Extract<PorteurDeFiche, { ref: string }>, 'ref' | 'parcours'> { nom?: string; sexe?: Sexe }

/** La personne qu'une offre propose d'engager : son profil, sa carrière et le Niveau qu'elle y a atteint. */
export type PersonneAEngager = z.output<typeof executantSchema>;

/** L'engagement de la personne `p`, sous le sexe de l'individu de race qu'est son profil (`individuDeRace`), à sa carrière
 *  sous l'édition de `cat` (`carriereSousLEdition`), à défaut la sienne, que refuse `refusDeLaFiche`. PUR. LDB 75 l.5-7 ;
 *  CRB 101 l.13 ; MyEdO/game#7489 */
export function engagementDeLaPersonne(p: PersonneAEngager, cat: Catalogue): EngagementDUneFiche {
  const sexe = individuDuProfil(p.profil.id, cat)?.sexe;
  return { fiche: { ref: p.profil.id, parcours: { carrieres: { [carriereSousLEdition(p.carriere.id, cat) ?? p.carriere.id]: p.niveau } }, ...(sexe && { sexe }) } };
}

/** L'engagement du personnage `ent` de la scène : à son nom, à son sexe et à son parcours de carrière sous l'édition de
 *  `cat` ; `null` sans profil du Bestiaire ni carrière. PUR. LDB 75 l.5-7 ; CRB 101 l.13 ; MyEdO/game#7827 */
export function engagementDuPersonnage(ent: SceneEntity, cat: Catalogue): EngagementDUneFiche | null {
  const parcours = parcoursDe(ent);
  if (!ent.creature || !parcours) return null;
  const sexe = ent.appearance?.sex ?? individuDuProfil(ent.creature.id, cat)?.sexe;
  const carrieres = Object.fromEntries(Object.entries(parcours.carrieres).map(([id, niveau]) => [carriereSousLEdition(id, cat) ?? id, niveau]));
  return { fiche: { ref: ent.creature.id, parcours: { ...parcours, carrieres }, ...(ent.label ? { nom: ent.label } : {}), ...(sexe && { sexe }) } };
}

/** L'individu de race qu'est la personne du profil `profil` (`individuDeRace`). */
const individuDuProfil = (profil: string, cat: Catalogue) => individuDeRace({ kind: 'personnage', creature: { id: profil } }, cat);

/** Le nom de la personne du profil `profil`, à la banque de sa race (`nomSurLaGraine`), sur la graine `graine` ; `null` sans
 *  banque. MyEdO/game#7489 */
function nomDeLaPersonne(profil: string, graine: string, cat: Catalogue): string | null {
  const individu = individuDuProfil(profil, cat);
  return individu ? nomSurLaGraine(individu, graine, cat) : null;
}

/** Les gages d'une semaine de la personne `p`, au Statut de sa carrière sous l'édition de `cat`. LDB 75 l.5 ; CRB 101 l.13 */
export const gagesDeLaPersonne = (p: PersonneAEngager, cat: Catalogue): Money =>
  gagesHebdo(statutTenu(carriereDeLEngagement(engagementDeLaPersonne(p, cat), cat), cat), cat);

/** Le métier de la personne `p`, de sexe `sexe` : le libellé de sa carrière sous l'édition de `cat`. */
export const metierDeLaPersonne = (p: PersonneAEngager, sexe: Sexe | undefined, cat: Catalogue): PlayerText =>
  carriereDansLeCatalogue({ career: carriereSousLEdition(p.carriere.id, cat) ?? p.carriere.id, ...(sexe && { appearance: { sex: sexe } }) }, cat);

/** L'expert qu'est la personne `p` : son sexe, son nom sur la graine `graine` (`nomDeLaPersonne`), à défaut celui de son
 *  métier. LDB 23 l.126 ; CRB 048 l.88 */
export function expertNomme(p: PersonneAEngager, graine: string, cat: Catalogue): ExpertConnu {
  const sexe = individuDuProfil(p.profil.id, cat)?.sexe ?? 'M';
  return { ...structuredClone(p), nom: nomDeLaPersonne(p.profil.id, graine, cat) ?? metierDeLaPersonne(p, sexe, cat), sexe };
}

/** L'engagement de l'expert `e`, sous son nom, son sexe et l'id du héros qu'il est déjà devenu (`ExpertConnu.engage`).
 *  LDB 75 l.5-7 ; CRB 101 l.13 */
export const engagementDeLExpert = (e: ExpertConnu, cat: Catalogue): EngagementDUneFiche =>
  ({ fiche: { ...engagementDeLaPersonne(e, cat).fiche, nom: e.nom, sexe: e.sexe }, ...(e.engage === undefined ? {} : { id: e.engage }) });

/** Une fiche engagée, sous l'id du héros qu'elle est déjà devenue (`id`, absent : un id neuf). */
interface EngagementDUneFiche { fiche: HorsDesignation<FicheDeCreature>; id?: HorsDesignation<string> }

/** Ce qu'un siège engage au groupe : un brouillon de création, un pré-tiré par son id, ou une fiche de créature de la
 *  donnée (`fiche`), que le geste bâtit comme le brouillon. Le noyau en bâtit le héros (`herosDeLEngagement`).
 *  MyEdO/game#5958 */
export type HerosEngage = EngagementDuBrouillon | { pretire: IdDePretire } | EngagementDUneFiche;

/** Ce qui refuse la fiche `f` sous `cat` : une créature inconnue, ou son parcours refusé au porteur du profil de la
 *  créature (`refusDuParcours`) ; `null` si elle est admise. MyEdO/game#5958 */
export function refusDeLaFiche(f: FicheDeCreature, cat: Catalogue): RaisonDuRefus | null {
  const creature = entreeDe('creatures', f.ref, cat);
  if (!creature) return { motif: 'ficheInconnue', id: f.ref };
  return (f.parcours && refusDuParcours(f.parcours, porteurDuProfil(creature, cat), cat)) ?? null;
}

/** Le verdict de `h` dans `s` AVANT tout id forgé : l'id du héros qu'il bâtira quand il se connaît (pré-tiré, id de
 *  roster posé, fiche déjà engagée), absent pour un brouillon ou une fiche sans id ; sinon la raison qui le refuse : son édition hors du cœur
 *  de la partie (`refusDeLEdition`), dont l'offre jugerait ses étapes, puis (pré-tiré inconnu, fiche
 *  refusée (`refusDeLaFiche`), étape invalide,
 *  niveau absent de sa carrière, niveau et budget posés ensemble, budget refusé (`refusDuBudget`), plan de carrière
 *  inconnu ou d'une autre carrière, ou
 *  niveau au-delà du premier, initialisation ou budget posés par un siège qui ne tient pas les décisions de groupe,
 *  `refusDeDecisionDeGroupe`, dé manquant au niveau où il entre, `ilManqueUnDe`). MyEdO/game#5303 ;
 *  MyEdO/game#5601 ; MyEdO/game#5958 ; #6161 */
export function verdictDEngagement(s: Pick<Jeu, 'battle' | 'net' | 'party' | 'compagnies' | 'detenus' | 'compagnieDuGroupe' | 'possessions'> & Partial<CatalogueDeLaPartie>, h: HerosEngage): { id: string | undefined } | { refus: RaisonDuRefus } {
  const cat = catalogueDu(s);
  const refus = refusDeLEdition(editionDeLEngagement(h, cat), cat);
  return refus === null ? verdictDeLaForme(s, h, cat) : { refus };
}

/** Le verdict de `h` dans `s` sous `cat` propre à sa forme (`verdictDEngagement`). */
function verdictDeLaForme(s: Pick<Jeu, 'battle' | 'net' | 'party' | 'compagnies' | 'detenus' | 'compagnieDuGroupe' | 'possessions'>, h: HerosEngage, cat: Catalogue): { id: string | undefined } | { refus: RaisonDuRefus } {
  if ('pretire' in h) {
    const def = entreeDe('pregens', h.pretire, cat);
    return def ? { id: idDuPretire(def.id) } : { refus: { motif: 'pretireInconnu', id: String(h.pretire) } };
  }
  if ('fiche' in h) {
    const refus = refusDeLaFiche(h.fiche, cat);
    return refus === null ? { id: h.id } : { refus };
  }
  const refus = refusDuBrouillon(h.brouillon, cat);
  if (refus) return { refus };
  const carriere = { id: h.brouillon.careerId };
  if (h.niveau !== undefined && !draftLevel(h.brouillon, h.niveau, cat)) return { refus: { motif: 'niveauHorsCarriere', carriere, niveau: h.niveau } };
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
  if (ilManqueUnDe(h.brouillon, niveauDeLEngagement(h, cat), cat)) return { refus: { motif: 'creationInachevee', reste: 'bourse' } };
  return { id: h.id };
}

/** Le héros que le noyau bâtit de `h`, que `verdictDEngagement` admet : le pré-tiré de la donnée (`pretire`), augmenté de
 *  ses possessions imprimées à quantité aux dés, tirées à `rng` (`possessionsTireesDuPretire`), ses armures fondues
 *  (`armuresSousLesRegles`), le combattant de la fiche (`spawnEnemy`), membre du groupe sous son nom et son sexe, à l'édition de
 *  son engagement (`editionDeLEngagement`), ou le héros du brouillon (`herosDuBrouillon`). #4208 ; MyEdO/game#5303 ; MyEdO/game#5601 ;
 *  MyEdO/game#5958 ; #7129 */
export function herosDeLEngagement(h: HerosEngage, idNeuf: FabriqueDId, rng: RNG, cat: Catalogue = catalogueDuProcessus()): Combatant {
  if ('pretire' in h) {
    const hero = pretire(idNeuf, h.pretire, cat);
    hero.items = armuresSousLesRegles([...(hero.items ?? []), ...possessionsTireesDuPretire(garanti(entreeDe('pregens', h.pretire, cat), String(h.pretire), 'pré-tiré'), hero, rng, idNeuf, cat)], cat);
    recomputeLoadout(hero, cat);
    return hero;
  }
  if ('fiche' in h) {
    const edition = editionDeLEngagement(h, cat);
    const { nom: donne, sexe, ...porteur } = h.fiche;
    const id = h.id ?? idNeuf(GENRE_DU_HEROS);
    const nom = donne ?? (sexe && nomDeLaPersonne(porteur.ref, id, cat)) ?? undefined;
    return {
      ...spawnEnemy(porteur, id, undefined, sexe && { appearance: { sex: sexe } }, cat), kind: 'heros',
      ...(nom === undefined ? {} : { label: dataLabel(nom) }), ...(edition === '5e' ? { progression: edition } : {}),
    };
  }
  return herosDuBrouillon(h, idNeuf, cat);
}

/** Le héros du brouillon engagé `h`, aux ids de `idNeuf` : bâti sous son plan de carrière, ses dotations
 *  d'initialisation remises et portées (`remettreEtPorter`), puis porté par son budget (`porterParLeBudget`) ou au
 *  niveau de son engagement (`porterAuNiveau`) ; un PNJ (`CreatorDraft.pnj`) est désigné important, sinon il perd son Destin et sa
 *  Résilience (`pnjDeLEngagement`). MyEdO/game#5303 ; MyEdO/game#5601 ; MyEdO/game#5959 */
function herosDuBrouillon(h: EngagementDuBrouillon, idNeuf: FabriqueDId, cat: Catalogue): Combatant {
  let hero = buildHero(h.brouillon, idNeuf, h.id, cat);
  if (h.plan !== undefined) hero = { ...hero, planDeCarriere: h.plan };
  for (const { niveau, ref } of h.initialisation?.designations ?? []) {
    const verdict = designationDeCompetence(hero, niveau, ref, cat);
    if ('heros' in verdict) hero = verdict.heros;
  }
  hero = remettreEtPorter(hero, h.initialisation?.dotations ?? [], idNeuf, cat);
  hero = h.budget ? porterParLeBudget(hero, h.budget, idNeuf, cat) : porterAuNiveau(hero, h.niveau ?? 1, idNeuf, cat);
  if (h.brouillon.pnj) hero = pnjDeLEngagement(hero, h.brouillon.pnj);
  return h.idDeRoster ? { ...hero, idDeRoster: h.idDeRoster } : hero;
}

/** Le PNJ `pnj` que devient le héros `hero` : important, il garde ses réserves ; sinon ses réserves de Destin et de
 *  Résilience sont vides. LDB 17 l.9 */
function pnjDeLEngagement(hero: Combatant, pnj: NonNullable<CreatorDraft['pnj']>): Combatant {
  if (pnj.important) return { ...hero, important: true };
  return { ...hero, fate: 0, ...(hero.resilience !== undefined ? { resilience: 0 } : {}) };
}

/** Le Niveau de carrière où entre le brouillon engagé `h` : celui que son budget atteint, lu d'un essai de son héros
 *  sur une fabrique jetable (#2907), ou celui de son engagement (absent : le premier). MyEdO/game#5601 */
export function niveauDeLEngagement(h: EngagementDuBrouillon, cat: Catalogue = catalogueDuProcessus()): number {
  return h.budget ? (herosDuBrouillon(h, fabriqueLocale('essai'), cat).careerLevel ?? 1) : h.niveau ?? 1;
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
 *  partie (`coeurDeLaPartie`) pour une fiche de PNJ, ou celle d'un pré-tiré, qui ne porte pas la sienne
 *  (`especeDeLaFiche`). CRB 116 l.7, l.11 ; #6161 ; #7129 */
function editionDeLEngagement(h: HerosEngage, cat: Catalogue): Coeur {
  if ('brouillon' in h) return h.brouillon.procedure;
  return 'fiche' in h ? coeurDeLaPartie(cat) : cleDeProgression({});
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

/** La Richesse de départ de `h` au recrutement : le dé imprimé de la fiche du pré-tiré (`richesseDuPretire`), tiré à
 *  `rng` ; celle d'une fiche au Statut de la carrière actuelle de son parcours (`carriereDeLEngagement`,
 *  `rollInitialWealth`), tirée à `rng`, aucune sans parcours ; ou celle du brouillon au Statut du niveau où il entre
 *  (`niveauDeLEngagement`), l'apport de son Entreprise de départ débité (`richesseDeDepart`). La fiche à carrière suit
 *  le PJ, valeur maison. LDB 05 l.574 ; ADE3 06 l.20 ;
 *  ZI 14 l.57-62 ; MyEdO/game#5303 ; MyEdO/game#5601 ; MyEdO/game#5958 ; MyEdO/game#6083 */
export function richesseDeLEngagement(h: HerosEngage, rng: RNG, cat: Catalogue = catalogueDuProcessus()): Money {
  if ('pretire' in h) return richesseDuPretire(garanti(entreeDe('pregens', h.pretire, cat), String(h.pretire), 'pré-tiré'), rng);
  if ('fiche' in h) {
    const porteur = carriereDeLEngagement(h, cat);
    return porteur.career ? rollInitialWealth(statutTenu(porteur, cat), rng).montant : fromBrass(0);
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
 *  en cours, ses gages de la semaine (`gagesHebdo`), l'intention qui le fait passer à cette compagnie
 *  (`changerDeCompagnie`) et le refus de ce passage, celui de la tenue (`sujetsDuTransfert`) puis le sien
 *  (`refusDeTransfererLeReserviste`), `null` s'il passe. MyEdO/game#5236 ; MyEdO/game#7018 */
export interface CandidatOffert {
  id: IdDeHerosPlace;
  nom: string;
  espece: string | null;
  carriere: string | null;
  gages: Money;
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
  return {
    id: h.id,
    nom: nomDe(h),
    espece: entreeDe('species', h.species, cat)?.label ?? null,
    carriere: h.career ? carriereDansLeCatalogue(h, cat) : null,
    gages: gagesHebdo(actorStatus(h, cat), cat, h.conscience),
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
 *  compagnie l'engage à gages. MyEdO/game#7018 */
export function placesOffertes(s: EtatDesOffres): CandidatOffert[] {
  const reserve = s.compagnies.filter((c) => c.id === s.compagnieDuGroupe).flatMap(herosDeLaReserve);
  return compagniesAuLieuDuGroupe(s).flatMap((c) => reserve.map((h) => candidatOffert(s, h, c.id)));
}

/** Ce qu'une entrée de l'engagement (`EntreeDeLEngagement`) dit de son refus : le héros qu'elle édite, ou la compagnie
 *  qui lève le brouillon ; hors du groupe, rien ; sans aucun, un héros nouveau au groupe. */
export type EntreeAJuger = { heroId?: IdDeHeros } | { compagnie: IdDeCompagnie } | { horsGroupe: true };

/** Le refus de l'entrée `entree` pour le siège qui décide : en édition du héros `heroId`, le refus de le composer
 *  (`refusDeComposerLeHeros`), puis son absence du groupe, puis la partie en cours (`partieEnCours`) ; sinon le refus de
 *  l'entrée d'un héros nouveau dans la compagnie qui le lève, celle du groupe par défaut (`refusDEntree`). `null` s'il
 *  entre, ou s'il se crée hors du groupe. */
export function refusDeLEntreeDeLEngagement(s: EtatDeLEntree & Pick<Jeu, 'scene' | 'pendingCampaign'>, entree: EntreeAJuger): RaisonDuRefus | null {
  if ('horsGroupe' in entree) return null;
  if ('compagnie' in entree) return refusDEntree(s, undefined, entree.compagnie);
  const { heroId } = entree;
  if (!heroId) return refusDEntree(s, undefined);
  return refusDeComposerLeHeros(s, heroId, decidingSeat(s))
    ?? (s.party.some((h) => h.id === heroId) ? null : { motif: 'herosAbsentDuGroupe' })
    ?? (partieEnCours(s) ? { motif: 'editionEnPartie' } : null);
}

/** Le refus d'engager `d` par l'entrée `entree` pour le siège qui décide : le refus de l'entrée
 *  (`refusDeLEntreeDeLEngagement`), puis son édition (`refusDeLEdition`), puis la première étape invalide
 *  (`refusDuBrouillon`). `null` s'il s'engage. #6168 */
export function refusDEngagement(s: Parameters<typeof refusDeLEntreeDeLEngagement>[0] & Partial<CatalogueDeLaPartie>, d: CreatorDraft, entree: EntreeAJuger): RaisonDuRefus | null {
  const cat = catalogueDu(s);
  return refusDeLEntreeDeLEngagement(s, entree) ?? refusDeLEdition(d.procedure, cat) ?? refusDuBrouillon(d, cat);
}

/** Ce que l'engagement de `d` écrit au roster : le héros sous l'id `heroId` (celui du héros édité, ou celui de son
 *  entrée de roster), les ids de ses possessions tirés de `idDuRoster`, sa Richesse de départ et le brouillon EXACT,
 *  que le roster garde pour rouvrir le héros sans perte et l'engager de nouveau. */
export function engagement(d: CreatorDraft, idDuRoster: FabriqueDuRoster, heroId: IdDeHerosDuRoster, cat: Catalogue = catalogueDuProcessus()): RosterEntry {
  return { hero: { ...buildHero(d, idDuRoster, heroId, cat), id: heroId }, wealth: richesseDeDepart(d, 1, cat), draft: d };
}

/** L'intention qui fait entrer un brouillon engagé au groupe. */
export type IntentionDEngagement = Extract<Intention, { type: 'recruterLeHeros' | 'remplacerLeHeros' }>;

/** Où entre le brouillon engagé : son entrée de roster sous l'id `idDeLEntree`, en édition en place du héros `heroId` ;
 *  ou, sans roster, la compagnie `compagnie` qui le lève, aux options `options` ; ou nulle part, hors du groupe
 *  (`horsGroupe`) : l'hôte garde le brouillon. */
export type EntreeDeLEngagement =
  | { idDeLEntree: HorsDesignation<IdDeHerosDuRoster>; heroId?: IdDeHeros }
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
