/** LDB 64 l.11 */
import { betesDuHeros } from '../engine/mountTravel';
import { profilDeLaBete } from '../engine/possession';
import { aggregateActivityOutcomes } from '../engine/postesDEtape';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { regle, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { abattusParLeGroupe } from '../engine/abattus';
import { catalogueDu } from '../engine/catalogueDu';
import { foisLeRevenu, potDeVinNegocie } from '../engine/persuasion';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { FabriqueDId } from '../engine/fabriqueDId';
import type { Combatant, ItemInstance } from '../engine/types';
import { francTireur } from '../engine/gages';
import { estALaSolde, estHommeDeMain, porteursDuPot, tientSaBourse, type EtatDesRangs } from './lieutenants';
import { giveTrappingLabel } from '../engine/items/don';
import { prisesDesObjets, retirerLesUnites } from '../engine/items/inventaire';
import { add as moneyAdd, subtract as moneySub, canAfford, toBrass, toMoney, fromBrass, fromBrassParCle, type Money } from '../engine/money';
import { BOURSE_TRAPPING_ID, bourseInstanceOf, bourseOf, ensureBourse } from '../engine/bourse';
import { compteOuvert, compterLaDepense, MOTIFS_DE_DEPENSE, trainDeVieCompte, type MotifDeDepense, type TrainDeVie } from '../engine/trainDeVie';
import { conditionCtx, type ConditionCtx } from '../engine/flowCore';
import { buildActorView } from '../engine/actorView';
import type { Get, Set } from './flowTypes';
import { jaugesDeLaCompagnie } from './jaugesDeCampagne';
import type { Compagnie, Detenu, Jeu, EtatObserve } from './etat';
import { actorIn, ecrireActeur, meneurDuMonde, possessionEnJeu } from './monde/combatants';
import { ecrireLesPorteurs } from './monde/carrier';
import { refuserGeste } from './refusVisible';
import { refermer } from './stateFields';
import { tientSonSac } from '../engine/possession';
import { entreeDeRefus, type EntreeDuJournal, type RaisonDuRefus, type SourceDuFait } from '../engine/journal';
import { REGLE_DES_GAGES } from '../engine/ruleRefs';
import {
  compagnieDeLaPlace,
  compagnieDeLObjectif,
  compagnieParId,
  effectifDeLaCompagnie,
  membresDebout,
  herosPlaces,
  membreParId,
  membresDeLaCompagnieDuGroupe,
  placeDuHeros,
  porteurDuFlow,
  type EtatDesCompagniesEtPlaces,
} from './compagnies';
import { auCoffre } from './coffre';
import type { IdDeCompagnie, IdDeHeros } from './designations';
import type { RefDeLieu } from '../data/schemas/grammaire/lieu';
import { etablissementsDesHeros } from '../engine/factions';
import type { MontantDuChoix, PorteeDeCotisation, Prix, PrixDuChoix } from '../data/schemas/grammaire/mecanique/valeursDOp';
import { valeurLiee } from '../engine/formule';
import { entreeDeFait, faitDArgent, faitDeGages } from '../engine/faits';
import { referentDeScene, referentDuHeros } from './navireOps';
import { bateauDesConditions } from './bateauDuVoyage';
import { garanti } from '../lib/garanti';
import { nomDe } from '../engine/nom';
import { dataLabel } from '../data/schemas/dataLabel';
import { t } from '../i18n';
import type { NomDeDonnee } from '../i18n/playerText';
import { tableTotale } from '../lib/tableTotale';
import { objetDuNarratif } from './monde/resolveursDuNarratif';
import { activitesNettes } from './verdictsDInterlude/cloture';
import { evenementDuJet } from './verdictsDInterlude/tirage';
import { prendreLeFret, refusDuFret, type EtatDuFret, type FretDuPrix } from './etatsDesLieux';
import { cargaisonCouverte, contenanceAFlot, lotsIllicites } from './carriers';
import type { MondeEnLecture, TrajetEnLecture } from '../engine/factions';
import {
  lignee,
  regionDe,
  lieuxDeLaVille,
  villeDuLieu,
  etablissementDeLaScene,
  lieuDeLaScene,
  regionsDe,
  savoirsDuLieu,
} from './worldMap';
import { detenteursDuGrief } from './griefs';
import { lieuxDits } from './rumeurs';
import { valeurDeLaBande } from './valeurDuCombattant';
import { refCouvre, type Id } from '../data/schemas/grammaire/ref';
import { paysDuLieu } from './paysDuLieu';
import { ravitaillementApporte } from './recoltes';
import { forceDuCamp } from './blocs';
import type { CampDeLaRencontre } from '../engine/relations';
import { entiteInterlocutrice } from './dialogue';
import { ficheDuPnjDeScene } from './monde/sceneNpc';
import { entrepriseDuHeros, montantDeLEtablissement, niveauxEffectifs } from './entreprises';

const ZERO_MONEY: Money = Object.freeze({ gold: 0, silver: 0, brass: 0 }); // #2097

/** Refus d'une dépense de `cout` que la bourse PERSONNELLE du héros ne couvre pas : la raison `refus` du geste, sur le nom
 *  du héros et ce coût, ou `null`. Verdict UNIQUE des dépenses sur la bourse d'un héros. */
export function refusDeBourse(hero: Combatant, cout: Money, refus: (qui: NomDeDonnee, cout: Money) => RaisonDuRefus): RaisonDuRefus | null {
  return bourseCouvre([hero], cout) ? null : refus(nomDe(hero), cout);
}

/** Somme des bourses des héros — SEULE source d'un affichage d'argent agrégé (il n'y a pas de bourse
 *  de groupe : l'argent vit sur les héros). */
export function partyMoneyTotal(get: Get<Jeu>, portee?: PorteeDeCotisation): Money {
  return bourseDeLaCotisation(get(), portee);
}

/** Qui cotise : toute la compagnie du groupe, le seul héros placé `heros` (`placeDuHeros`, réserve de toute compagnie
 *  comprise ; absent : personne ne porte la dépense), ou chacun des héros placés `heros`, dans leur ordre, l'effectif de
 *  la compagnie `compagnie`, sinon le groupe. MyEdO/game#5468 ; MyEdO/game#5214 ; ADE3 06 l.36 */
export type Cotisation = PorteeDeCotisation | { heros: string | undefined | readonly string[] } | { compagnie: IdDeCompagnie };

/** Les héros placés que nomme la cotisation `cotisation`. */
const idsNommes = ({ heros }: Extract<Cotisation, { heros: unknown }>): readonly string[] => (heros === undefined ? [] : typeof heros === 'string' ? [heros] : heros);

/** Les membres de la portée `cotisation`, dans leur ordre. MyEdO/game#5251 ; MyEdO/game#5468 */
export function membresDeLaCotisation(s: EtatDesCompagniesEtPlaces, cotisation?: Cotisation): Combatant[] {
  if (cotisation === 'compagnie') return membresDeLaCompagnieDuGroupe(s);
  if (cotisation === undefined) return s.party;
  if ('compagnie' in cotisation) return effectifDeLaCompagnie(s, cotisation.compagnie);
  return idsNommes(cotisation).flatMap((id) => placeDuHeros(s, id)?.heros ?? []);
}

/** Les porteurs que la cotisation peut solliciter, dans leur ordre de prélèvement : ses membres
 *  (`membresDeLaCotisation`), d'une portée qui ne nomme pas ses héros, ceux qui portent le pot (`porteursDuPot`) sans les francs-tireurs (`francTireur`) ; pour les
 *  `objets` d'un prix, aussi chaque bête nommée qui tient son sac (`tientSonSac`). MyEdO/game#5251 ; MyEdO/game#5468 ;
 *  MyEdO/game#5215 ; #7465 ; MyEdO/game#7875 */
export function porteursDeLaCotisation(s: EtatDesRangs, cotisation?: Cotisation): Combatant[];
export function porteursDeLaCotisation(s: Jeu & Partial<CatalogueDeLaPartie>, cotisation: Cotisation | undefined, quoi: 'objets'): Combatant[];
export function porteursDeLaCotisation(s: EtatDesRangs | (Jeu & Partial<CatalogueDeLaPartie>), cotisation?: Cotisation, quoi?: 'objets'): Combatant[] {
  if (typeof cotisation !== 'object' || !('heros' in cotisation)) return porteursDuPot(s, membresDeLaCotisation(s, cotisation).filter((h) => !francTireur(h, catalogueDu(s))));
  if (!quoi) return membresDeLaCotisation(s, cotisation);
  const jeu = s as Jeu & Partial<CatalogueDeLaPartie>;
  return idsNommes(cotisation).flatMap((id) => {
    const p = possessionEnJeu(jeu, id);
    return (p && tientSonSac(p, catalogueDu(jeu)) ? actorIn(jeu, id) : placeDuHeros(s, id)?.heros) ?? [];
  });
}

/** La part d'un gain que reçoit un homme de main (`estHommeDeMain`), contre une à chaque porteur du pot et à chaque lieutenant. CRB 101 l.17 */
const PART_DE_L_HOMME_DE_MAIN = 1 / 2;

/** Le partage du gain `montant` de la cotisation, par tête entre ses vivants, ses porteurs (`porteursDeLaCotisation`), ses membres quand elle n'en a
 *  pas : la part de chaque lieutenant à gages va au pot, `PART_DE_L_HOMME_DE_MAIN` à la bourse de chaque homme de main.
 *  MyEdO/game#5215 ; MyEdO/game#7875 */
export function partsDuGain(s: EtatDesRangs, montant: Money, cotisation?: Cotisation): Record<string, Money> {
  const vivants = (x: Combatant[]) => (x.some((h) => !h.dead) ? x.filter((h) => !h.dead) : x);
  const porteurs = vivants(porteursDeLaCotisation(s, cotisation));
  const membres = vivants(membresDeLaCotisation(s, cotisation));
  if (!porteurs.length) return perHead(membres, montant);
  const aGages = membres.filter((h) => !porteurs.includes(h) && tientSaBourse(s, h));
  const hommes = aGages.filter((h) => estHommeDeMain(s, h));
  const parts = porteurs.length + aGages.length - hommes.length + hommes.length * PART_DE_L_HOMME_DE_MAIN;
  const deLHomme = Math.floor((toBrass(montant) * PART_DE_L_HOMME_DE_MAIN) / parts);
  return { ...perHead(porteurs, fromBrass(toBrass(montant) - deLHomme * hommes.length)), ...Object.fromEntries(hommes.map((h) => [h.id, fromBrass(deLHomme)])) };
}

/** Le partage réglable d'une somme commune : une dépense, ou la vente d'une cargaison. MyEdO/game#3004 */
export type MotifDePartage = MotifDeDepense | 'vente';

/** Le partage de la vente `montant` : chaque porteur du pot reçoit sa part réglée, en pour cent du pot (`Jeu.partsReglees`), la dernière réglée d'abord,
 *  bornée au reste ; ce reste par tête aux vivants sans réglage, au plus ancien réglage quand tous le sont. Les hommes de main gardent la leur
 *  (`partsDuGain`). PUR. MyEdO/game#3004 */
export function partsDeLaVente(s: EtatDesRangs & Pick<Jeu, 'partsReglees'>, montant: Money): Record<string, Money> {
  const proposees = partsDuGain(s, montant);
  const reglees = s.partsReglees?.vente ?? {};
  const duPot = porteursDeLaCotisation(s).filter((h) => proposees[h.id]);
  const regles = Object.keys(reglees).filter((id) => duPot.some((h) => h.id === id));
  if (!regles.length) return proposees;
  const pot = duPot.reduce((n, h) => n + toBrass(proposees[h.id]!), 0);
  let reste = pot;
  const fixees = Object.fromEntries(regles.map((id) => {
    const part = Math.min(Math.round((pot * reglees[id]!) / 100), reste);
    reste -= part;
    return [id, part];
  }));
  const libres = duPot.filter((h) => !regles.includes(h.id));
  const ancien = regles.reduce((_, id) => id);
  const auReste = libres.length ? perHead(libres, fromBrass(reste)) : { [ancien]: fromBrass(fixees[ancien]! + reste) };
  return Object.fromEntries(Object.entries({ ...proposees, ...fromBrassParCle(fixees), ...auReste }).filter(([, part]) => toBrass(part) > 0));
}

/** Le groupe touche `prix` d'une vente commune aux parts `credits` (`partsDeLaVente`), dont le réglage s'éteint. MyEdO/game#3004 */
export function encaisserLaVente(get: Get, set: Set, prix: Money, credits: Record<string, Money>): void {
  distributeCredit(get, set, prix, credits);
  oublierLesParts(get, set, 'vente');
}

/** Éteint le réglage du partage `depense`, et lui seul. MyEdO/game#3004 */
export function oublierLesParts(get: Get, set: Set, depense: MotifDePartage): void {
  const { [depense]: eteint, ...autres } = get().partsReglees ?? {};
  if (eteint) set(Object.keys(autres).length ? { partsReglees: autres } : refermer('partsReglees'));
}

/** La cotisation de la compagnie `compagnie` qui agit : pour la compagnie du groupe, la portée `portee` (sans portée,
 *  son groupe engagé) ; pour toute autre, son effectif (`effectifDeLaCompagnie`), qui n'a pas de groupe engagé.
 *  MyEdO/game#5214 */
export function cotisationDeLaCompagnie(s: EtatDesCompagniesEtPlaces, compagnie: IdDeCompagnie, portee?: PorteeDeCotisation): Cotisation | undefined {
  return compagnie === s.compagnieDuGroupe ? portee : { compagnie };
}

/** La cotisation de la compagnie `compagnie` qui paie le héros `heroId` : les porteurs de sa cotisation
 *  (`cotisationDeLaCompagnie`) hormis lui, qu'aucune bourse ne paie de la sienne. Lue par le refus d'un paiement au héros
 *  et par son débit (`payerUnHerosDeLaCompagnie`). LDB 75 l.5 ; MyEdO/game#7018 */
export const cotisationQuiPaieLeHeros = (s: EtatDesRangs, compagnie: IdDeCompagnie, heroId: string | undefined): Cotisation =>
  ({ heros: porteursDeLaCotisation(s, cotisationDeLaCompagnie(s, compagnie)).filter((h) => h.id !== heroId).map((h) => h.id) });

/** Qui paie l'amende du détenu `d` : lui, puis les porteurs de sa compagnie (`porteursDeLaCotisation`). DSLF 090 l.9, l.29 */
export const payeursDeLAmende = (s: EtatDesRangs, { heros, compagnie }: Pick<Detenu, 'heros' | 'compagnie'>): Extract<Cotisation, { heros: unknown }> =>
  ({ heros: [heros.id, ...porteursDeLaCotisation(s, { compagnie }).map((h) => h.id)] });

/** Somme des bourses d'un groupe donné (forme PURE de `partyMoneyTotal`, pour un verdict sur un état). */
export function totalDesBourses(party: readonly Combatant[]): Money {
  return party.reduce((sum, h) => moneyAdd(sum, bourseOf(h)), ZERO_MONEY);
}

/** Les bourses de `porteurs`, ensemble, couvrent-elles `montant` ? Verdict UNIQUE de solvabilité. */
export const bourseCouvre = (porteurs: readonly Combatant[], montant: Money): boolean => canAfford(totalDesBourses(porteurs), montant);

/** Qui paie la cotisation `cotisation` : ses porteurs (`porteursDeLaCotisation`) ; un seul héros qui porte le pot de sa bande sous la règle
 *  `solde-des-hommes-de-main`, lui puis les autres porteurs du pot. PUR. MyEdO/game#7875 */
export function payeursDeLaCotisation(s: EtatDesRangs, cotisation?: Cotisation): Combatant[] {
  const porteurs = porteursDeLaCotisation(s, cotisation);
  if (typeof cotisation !== 'object' || !('heros' in cotisation) || typeof cotisation.heros !== 'string' || !regle('solde-des-hommes-de-main', catalogueDu(s))) return porteurs;
  const place = placeDuHeros(s, cotisation.heros);
  const pot = place ? porteursDeLaCotisation(s, { compagnie: compagnieDeLaPlace(s, place) }) : [];
  return pot.some((h) => h.id === cotisation.heros) ? [...porteurs, ...pot.filter((h) => h.id !== cotisation.heros)] : porteurs;
}

/** Ce que la cotisation `cotisation` peut payer, défaut le groupe : les bourses que `payFromGroup` débite. PUR. MyEdO/game#7875 */
export const bourseDeLaCotisation = (s: EtatDesRangs, cotisation?: Cotisation): Money => totalDesBourses(payeursDeLaCotisation(s, cotisation));

/** Pourquoi les bourses de `porteurs` ne paient pas `montant` (`bourseCouvre`) ; `null` si elles le paient. */
export const refusDesPorteurs = (porteurs: readonly Combatant[], montant: Money): RaisonDuRefus | null =>
  bourseCouvre(porteurs, montant) ? null : { motif: 'bourseInsuffisante', cout: montant };

/** La cotisation que le `payeur` d'un prix sollicite (`porteursDeLaCotisation`) ; `payeurId` : le héros qui paie un prix
 *  `heros`, et dont la compagnie (`porteurDuFlow`) paie un prix `groupe` ou `compagnie` ; une bête possédée n'a pas de
 *  bourse, son propriétaire paie pour elle, après les objets qu'elle porte. MyEdO/game#5468 ; MyEdO/game#7105 ; #7465 */
export function cotisationDuPrix(s: EtatDesCompagniesEtPlaces & Pick<Jeu, 'possessions'>, payeur: Prix['payeur'], payeurId: string | undefined): Cotisation | undefined {
  const proprietaire = payeurId === undefined ? undefined : possessionEnJeu(s, payeurId)?.ownerId;
  if (payeur === 'heros') return { heros: payeurId !== undefined && proprietaire !== undefined ? [payeurId, proprietaire] : payeurId };
  return porteurDuFlow(s, proprietaire ?? payeurId) ?? (payeur === 'compagnie' ? payeur : undefined);
}

/** Pourquoi `montant` ne se paie pas : aucun héros ne porte la cotisation d'un seul héros, ou les bourses de ses
 *  payeurs (`payeursDeLaCotisation`), ceux que `payFromGroup` débite, ne le couvrent pas ; `null` s'il se paie.
 *  Verdict UNIQUE d'une dépense. */
export function refusDuMontant(s: EtatDesRangs, montant: Money, cotisation?: Cotisation): RaisonDuRefus | null {
  if (typeof cotisation === 'object' && 'heros' in cotisation && cotisation.heros === undefined) return { motif: 'prixSansPayeur' };
  return refusDesPorteurs(payeursDeLaCotisation(s, cotisation), montant);
}

/** Paie `montant` de gages par la cotisation `cotisation`, défaut le groupe, au seul motif des gages, chaque bourse débitée au journal sous `source`, ou rend
 *  son refus sans rien débiter : la solde d'un équipage (`shipCrew.ts`) ou d'une troupe (`soldeDesTroupes.ts`), qu'aucun héros ne reçoit ; les gages d'un
 *  héros passent par `payerLesGagesDuHeros` ; `suite` (`Depense`). MDG 74 l.13 ; MyEdO/game#7875 */
export function payerLesGages(get: Get, set: Set, montant: Money, source: SourceDuFait, cotisation?: Cotisation, suite = false): RaisonDuRefus | null {
  const refus = refusDuMontant(get(), montant, cotisation);
  const debits = refus ? null : payFromGroup(get, set, montant, { motif: 'gages', suite }, cotisation);
  if (debits) get().ecrireAuJournal(faitsDuMouvement(get(), debits, -1, source));
  return refus;
}

/** Ce que tout prix paie, au seul motif des prix. MyEdO/game#5468 */
const MOTIF_DU_PRIX = 'service' satisfies MotifDeDepense;

/** Des objets d'un prix résolu : `nombre` unités du trapping `objet`, de la spécialisation `spec` quand l'appelant la dit. */
export interface ObjetsDuPrix { objet: string; spec?: string; nombre: number }

/** Un prix résolu sur qui le paie : son montant, les objets qu'il prend, le fret qu'il prend au lieu du groupe, son payeur
 *  et la cotisation qui le débite. MyEdO/game#5468 ; MyEdO/game#5480 */
export interface PrixResolu { montant: Money; objets: readonly ObjetsDuPrix[]; fret: readonly FretDuPrix[]; payeur: Prix['payeur']; cotisation: Cotisation | undefined }

/** Le prix `prix` payé, pour un payeur `heros`, par le héros `payeurId` : son montant, jamais négatif, évalué contre ce
 *  héros (`referentDuHeros`), sinon contre le référent de scène de sa cotisation (`referentDeScene`) ; une valeur liée encore là lève
 *  (`valeurLiee`) ; ses objets, regroupés par objet, et son fret. Sans héros qui le paie, son montant est nul et son refus le dit
 *  (`refusDuPrix`) ; un montant de l'Entreprise du héros qui paie, ou de
 *  l'établissement d'une `sorte` qu'il tient, se lit sur lui (`montantDeLEtablissement`) ; un pot-de-vin, tel que le négocie le meilleur Suborneur de qui paie, multiplié
 *  à la gravité de son délit par l'intégrité du corrompu (`foisLeRevenu`).
 *  MyEdO/game#5468 ; ADE3 09 l.39 ; ADE3 10 l.31 ; DSLF 060 l.15 ; LDB 11 l.63 ; DSLF 096 l.13-18 */
export function resoudreLePrix(s: Jeu & Partial<CatalogueDeLaPartie>, prix: PrixDuChoix, payeurId: string | undefined): PrixResolu {
  const cotisation = cotisationDuPrix(s, prix.payeur, payeurId);
  const referent = typeof cotisation === 'object'
    ? porteursDeLaCotisation(s, cotisation).slice(0, 1).map((h) => referentDuHeros(s, h))[0]
    : referentDeScene(s, prix.payeur === 'compagnie' ? prix.payeur : undefined);
  const montantLu = (lu: Extract<MontantDuChoix, { deLEntreprise: unknown }>['deLEntreprise']): number => {
    const ref = payeurId === undefined ? undefined : lu.sorte ? bienDuHeros(s, payeurId, lu.sorte.id) : entrepriseDuHeros(s, payeurId);
    return ref ? montantDeLEtablissement(s, ref, lu) : 0;
  };
  const brass = !referent || !prix.montant ? 0
    : 'deLEntreprise' in prix.montant ? montantLu(prix.montant.deLEntreprise)
      : valeurLiee(prix.montant.brass, referent);
  const cat = catalogueDu(s);
  const fois = typeof prix.potDeVin === 'object' ? foisLeRevenu(prix.potDeVin.rangee, (payeurId === undefined ? undefined : placeDuHeros(s, payeurId)?.heros.casier?.gravite) ?? 'mineur', cat) : 1;
  const du = Math.max(0, Math.round(brass)) * fois;
  const montant = referent ? fromBrass(prix.potDeVin ? Math.min(du, ...porteursDeLaCotisation(s, cotisation).map((c) => potDeVinNegocie(du, c, cat))) : du) : ZERO_MONEY;
  const objets = new Map<string, number>();
  const fret: FretDuPrix[] = [];
  for (const o of prix.objets ?? []) {
    if ('objet' in o) objets.set(o.objet.id, (objets.get(o.objet.id) ?? 0) + o.count);
    else fret.push({ cargo: o.cargo.id, enc: o.enc });
  }
  return { montant, objets: [...objets].map(([objet, nombre]) => ({ objet, nombre })), fret, payeur: prix.payeur, cotisation };
}

/** Un prix hors d'un nœud `choix` (action, réponse, flow de scène) : le héros qui paie un prix `heros` est son preneur
 *  `preneurId` quand il est donné, sinon le meneur du monde (`meneurDuMonde`). MyEdO/game#5468 */
export const prixHorsChoix = (s: Jeu & Partial<CatalogueDeLaPartie>, prix: Prix, preneurId?: string): PrixResolu => resoudreLePrix(s, prix, preneurId ?? meneurDuMonde(s)?.id);

/** La compagnie qui paie la cotisation `cotisation`, celle du premier héros qu'elle nomme (`porteurDuFlow`) ; absente, celle du groupe. */
const compagnieQuiPaie = (s: EtatDesCompagniesEtPlaces, cotisation: Cotisation | undefined): IdDeCompagnie | undefined =>
  (typeof cotisation !== 'object' ? undefined : 'compagnie' in cotisation ? cotisation.compagnie : porteurDuFlow(s, idsNommes(cotisation)[0])?.compagnie);

/** Pourquoi le prix résolu ne se paie pas : son montant (`refusDuMontant`), puis le premier de ses objets que les
 *  inventaires de ses porteurs ne couvrent pas (`refusDesObjets`), puis son fret que le lieu de la compagnie qui paie (`compagnieQuiPaie`) ne tient pas
 *  (`refusDuFret`) ; `null` s'il se paie. */
export function refusDuPrix(s: Jeu & EtatDuFret, prix: PrixResolu): RaisonDuRefus | null {
  const porteurs = porteursDeLaCotisation(s, prix.cotisation, 'objets');
  const refus = porteurs.length ? refusDuMontant(s, prix.montant, prix.cotisation) : { motif: 'prixSansPayeur' as const };
  if (refus) return refus;
  return prix.objets.map((o) => refusDesObjets(s, porteurs, o)).find((r) => r !== null) ?? refusDuFret(s, prix.fret, compagnieQuiPaie(s, prix.cotisation));
}

/** Paie le prix résolu, son montant, ses objets (le journal dit le fait d'argent et de possession de chaque payeur, sous
 *  `source`, ce qui le fait payer) puis son fret, ou rend son refus sans rien débiter. MyEdO/game#6850 */
export function payerLePrix(get: Get, set: Set, prix: PrixResolu, source: SourceDuFait): RaisonDuRefus | null {
  const refus = refusDuPrix(get(), prix);
  if (refus) return refus;
  const debits = payFromGroup(get, set, prix.montant, { motif: MOTIF_DU_PRIX }, prix.cotisation);
  if (debits) get().ecrireAuJournal(faitsDuMouvement(get(), debits, -1, source));
  for (const o of prix.objets) get().ecrireAuJournal(prendreLesObjets(get, set, porteursDeLaCotisation(get(), prix.cotisation, 'objets'), o, source));
  return prendreLeFret(get, set, prix.fret, compagnieQuiPaie(get(), prix.cotisation));
}

/** Ce que l'étape d'un nœud `choix` porte de son prix, sérialisable. */
export type MetaDuPrix = { prixDuChoix?: number; objetsDuChoix?: readonly ObjetsDuPrix[]; fretDuChoix?: readonly FretDuPrix[]; payeurDuChoix?: Prix['payeur'] };
export const metaDuPrix = (prix: PrixResolu): MetaDuPrix =>
  ({ prixDuChoix: toBrass(prix.montant), ...(prix.objets.length ? { objetsDuChoix: prix.objets } : {}), ...(prix.fret.length ? { fretDuChoix: prix.fret } : {}), payeurDuChoix: prix.payeur });
/** Le prix que l'étape d'un nœud `choix` porte, payé par son décideur `deciseurId` (`cotisationDuPrix`). */
export const prixDeLEtape = (s: EtatDesCompagniesEtPlaces & Pick<Jeu, 'possessions'>, meta: MetaDuPrix | undefined, deciseurId: string | undefined): PrixResolu | undefined =>
  meta?.prixDuChoix !== undefined && meta.payeurDuChoix
    ? { montant: fromBrass(meta.prixDuChoix), objets: meta.objetsDuChoix ?? [], fret: meta.fretDuChoix ?? [], payeur: meta.payeurDuChoix, cotisation: cotisationDuPrix(s, meta.payeurDuChoix, deciseurId) }
    : undefined;

/** La bourse de la compagnie `id` : la somme des bourses de ses porteurs (`porteursDeLaCotisation`), une vue, jamais une
 *  monnaie de la compagnie. MyEdO/game#5251 */
export const bourseDeLaCompagnie = (s: EtatDesRangs, id: IdDeCompagnie): Money => bourseDeLaCotisation(s, { compagnie: id });

/** L'or de la partie, en sous de cuivre : les bourses des héros placés (`herosPlaces`), les Bourses portées par une
 *  possession et posées au sol (`objetsAuSol`), les dépôts (`bank`), les mises des expéditions financées qu'aucune compagnie ne tient (`pendingOrders`,
 *  en couronnes d'or) et ce que les héros ont investi dans les Entreprises (`investi`), leur dette exclue. PUR.
 *  MyEdO/game#7016 */
export function orDeLaPartie(s: Pick<Jeu, 'party' | 'compagnies' | 'detenus' | 'possessions' | 'objetsAuSol' | 'bank' | 'pendingOrders' | 'entreprises'>): number {
  const bourses = [...s.possessions.flatMap((p) => p.items), ...Object.values(s.objetsAuSol).flat()].filter((i) => i.trappingId === BOURSE_TRAPPING_ID);
  return toBrass(totalDesBourses(herosPlaces(s)))
    + bourses.reduce((n, i) => n + (i.money ? toBrass(i.money) : 0), 0)
    + s.bank.reduce((n, d) => n + d.brass, 0)
    + s.pendingOrders.reduce((n, o) => n + (o.genre === 'expedition' && !o.suivi ? toBrass(toMoney({ gold: o.mise })) : 0), 0)
    + Object.values(s.entreprises).reduce((n, e) => n + Object.values(e.investi).reduce((m, v) => m + v, 0), 0);
}

/** `ConditionCtx` de SCÈNE depuis l'état vivant — SOURCE UNIQUE (remplace le `Jeu.money`
 *  disparu) : injecte le total des bourses du groupe (`totalDesBourses`) dans la Condition `money`,
 *  au lieu du `s.money` inexistant que `conditionCtx` attend en toute généralité. Tout appelant lisant
 *  l'état de scène (triggers, `if`, choix de dialogue) route DESSUS. `enDialogue` : la fiche de l'interlocuteur. */
export function condCtx(get: Get<Jeu>): ConditionCtx {
  const s = get(), qui = entiteInterlocutrice(s);
  return { ...conditionCtxDe(s), get enDialogue() { return qui && ficheDuPnjDeScene(s, qui.id, null); } };
}

/** Ce que lit le `ConditionCtx` de scène. */
export type EtatDesConditions = Pick<Jeu, 'flags' | 'gameTime' | 'party' | 'etats' | 'compagnies' | 'detenus' | 'compagnieDuGroupe'>
  & Partial<Pick<Jeu, 'battle' | 'abattus' | 'combatsRapportes' | 'jauges' | 'scene' | 'interlude' | 'worldMap' | 'postesDesLieux' | 'tenants' | 'ententes' | 'reputations' | 'accords' | 'ravitaillementEchange' | 'mecenes' | 'blocus' | 'ruinesAnnoncees' | 'jungle' | 'vessel' | 'possessions' | 'favors' | 'entreprises' | 'travelPlan' | 'rumeurs' | 'objectives' | 'profilsDeCompagnie'>> & Partial<Pick<EtatObserve, 'tourDeCampagne'>> & Partial<CatalogueDeLaPartie>;

/** Le trajet par la route `route` de la carte `carte`, tel que le lisent les Conditions et les Tests (`TrajetEnLecture`). PUR. */
export function trajetEnLecture(carte: Parameters<typeof regionDe>[0], route: string): TrajetEnLecture {
  return { route, regions: regionsDe(carte, { route }) };
}

/** La compagnie `c` est-elle pilotée par un profil sans ordres (`ProfilDeCompagnie.ordres`), qui tient son lieu ? */
const gardeSonLieu = (profils: Jeu['profilsDeCompagnie'] | undefined, c: Compagnie): boolean =>
  c.pilotage !== undefined && profils?.[c.pilotage.profil] !== undefined && !profils[c.pilotage.profil].ordres;

/** `condCtx` d'un état lu, du point de vue de la compagnie `compagnie` qui agit, par défaut celle du groupe : ses
 *  drapeaux (`Compagnie.flags`, ceux de la partie pour la compagnie du groupe), ses porteurs
 *  (`cotisationDeLaCompagnie`), son effectif, les lieux que ses rumeurs lui font connaître (`lieuxDits`) et sa position, dont le lieu est le lieu évalué des Conditions de lieu
 *  (`MondeEnLecture.lieuEvalue`), sauf pendant l'Événement d'un établissement (`InterludeState.bienEnJeu`), dont le lieu
 *  l'est, et celui de la contenance à flot (`contenanceAFlot`) ; le Contact dont l'évolution se joue
 *  (`InterludeState.contactEnJeu`) ; les Faveurs dues de la
 *  partie, le continent d'un lieu : la région racine de sa lignée (`regionDe`, `lignee`), pour une compagnie en route, son
 *  trajet (`TravelPlan.routeId`, ou celui du tour de campagne), la lignée de sa région et les Savoirs qu'elle déclare, les compagnies qui détiennent un
 *  objet grevé au profit d'une faction (`detenteursDuGrief`), les vivants d'une faction et la valeur de leur bande
 *  (`valeurDeLaBande`), les natures des lots illicites du groupe (`lotsIllicites`), les héros que leur devoir retient (`elfDuty`), l'Étape
 *  ouverte de son voyage (`StageContext`, `ConditionCtx.enRoute.etape`), son bateau ou celui du passeur (`bateauDesConditions`), ses intrigues ouvertes (`Objective.intrigue`), ses jauges de campagne (`jaugesDeLaCompagnie`), et l'environnement et l'Échelon de sa scène,
 *  tant qu'elle n'est pas celle d'un lieu qu'il a quitté (`lieuDeLaScene`). Forme PURE,
 *  pour un verdict sur un état. MyEdO/game#5214 ; MyEdO/game#5480 ; Lustria 87 l.83 ; EDOC 050 l.9, EDOC 052 l.5, EDOC 053 l.37 ;
 *  LDB 23 l.52-54 */
export function conditionCtxDe(s: EtatDesConditions, compagnie: IdDeCompagnie = s.compagnieDuGroupe): ConditionCtx {
  const activites = s.interlude ? tableTotale(Object.keys(s.interlude.perHero), (id) => activitesNettes(s, id)) : undefined;
  const party = membresDeLaCotisation(s, cotisationDeLaCompagnie(s, compagnie));
  const devoirs = s.interlude ? Object.fromEntries(Object.entries(s.interlude.perHero).flatMap(([id, st]) => (st.elfDuty ? [[id, true as const]] : []))) : undefined;
  const flags = compagnie === s.compagnieDuGroupe ? s.flags : compagnieParId(s, compagnie)?.flags ?? {};
  const ctx = conditionCtx({ flags, gameTime: s.gameTime, party, money: bourseDeLaCotisation(s, cotisationDeLaCompagnie(s, compagnie)), etats: s.etats, activites, devoirs });
  const porteurs = effectifDeLaCompagnie(s, compagnie);
  const position = compagnieParId(s, compagnie)?.position ?? null;
  const plan = compagnie === s.compagnieDuGroupe ? s.travelPlan : undefined;
  const trajetDuTour = s.tourDeCampagne?.trajets[compagnie];
  const route = plan?.routeId ?? trajetDuTour?.route;
  const etape = plan ? plan.stage : trajetDuTour?.stage;
  const cat = catalogueDu(s);
  const membresDeLaFaction = (faction: Id<'faction'>) => s.compagnies.flatMap((c) => (c.faction === faction ? effectifDeLaCompagnie(s, c.id) : []));
  const lieuDeSaScene = lieuDeLaScene(s.worldMap, s.scene?.id)?.id;
  const scene = compagnie === s.compagnieDuGroupe && (lieuDeSaScene === undefined || lieuDeSaScene === position?.lieu) ? s.scene : undefined;
  const environnement = scene?.environment;
  const echelonDuLieu = etablissementDeLaScene(s.worldMap, scene?.id)?.echelon;
  const lieuEvalue = (compagnie === s.compagnieDuGroupe ? s.interlude?.bienEnJeu?.lieu : undefined) ?? position?.lieu;
  const complet = {
    ...s, worldMap: s.worldMap ?? null, vessel: s.vessel ?? null, possessions: s.possessions ?? [], entreprises: s.entreprises ?? {}, jauges: s.jauges ?? {},
    rumeurs: s.rumeurs ?? [], battle: s.battle ?? null, tourDeCampagne: s.tourDeCampagne ?? null,
  };
  const evaluee = { porteurs, bourse: bourseDeLaCompagnie(s, compagnie), lieuxDits: lieuxDits(complet, compagnie) };
  const monde: MondeEnLecture = {
    evaluee,
    worldMap: complet.worldMap, compagnies: s.compagnies.map((c) => ({ ...c, gardienne: gardeSonLieu(s.profilsDeCompagnie, c) })), tenants: s.tenants ?? {}, ententes: s.ententes ?? {}, reputations: s.reputations ?? {}, accords: s.accords ?? [], cat, compagnieDuGroupe: compagnie,
    positionDuGroupe: position, ...(lieuEvalue === undefined ? {} : { lieuEvalue }), ...(environnement === undefined ? {} : { environnement }), ...(echelonDuLieu === undefined ? {} : { echelonDuLieu }),
    ravitaillementApporte: ravitaillementApporte(s), mecenes: s.mecenes ?? {}, blocus: s.blocus ?? {}, ruinesAnnoncees: s.ruinesAnnoncees ?? {}, jungle: s.jungle ?? {}, pays: (lieu) => paysDuLieu(s, lieu), enInterlude: !!s.interlude,
    rangeesTirees: Object.values(s.interlude?.perHero ?? {}).flatMap(({ evenement: e }) => (e ? [evenementDuJet(e.tableId, e.roll, cat).id] : [])),
    contenanceAFlot: position ? contenanceAFlot(complet, position.lieu, cat) : 0,
    faveurs: s.favors ?? [],
    entreprises: complet.entreprises,
    niveauxEffectifs: niveauxEffectifs(complet),
    continentDe: (lieu) => lignee(s.worldMap, regionDe(s.worldMap, { lieu })).reverse()[0]?.id,
    terreTenue: (lieu) => lignee(s.worldMap, regionDe(s.worldMap, { lieu })).some((r) => r.terreTenue === true),
    ...(s.interlude?.contactEnJeu ? { contactEnJeu: s.interlude.contactEnJeu } : {}),
    villeDuLieu: (lieu) => villeDuLieu(s.worldMap, lieu), colonie: (lieu) => lieuxDeLaVille(s.worldMap, lieu),
    jauges: jaugesDeLaCompagnie(complet, compagnie),
    intrigues: (s.objectives ?? []).flatMap((o) => (o.intrigue && compagnieDeLObjectif(s, o) === compagnie ? [{ objectif: o.id, etat: o.intrigue }] : [])),
    detenteursDuGrief: (faction) => detenteursDuGrief(complet, faction),
    naturesIllicites: () => (compagnie === s.compagnieDuGroupe ? lotsIllicites(complet, cat).map(({ nature }) => nature) : []),
    cargaisonCouverte: () => compagnie === s.compagnieDuGroupe && cargaisonCouverte(complet, cat),
    membresVivants: (faction) => membresDeLaFaction(faction).filter((h) => !h.dead).length,
    auCoffre: (objet, faction) => (faction === undefined ? auCoffre(compagnieParId(s, compagnie), objet) : s.compagnies.reduce((n, c) => (c.faction === faction ? n + auCoffre(c, objet) : n), 0)),
    valeurDeLaFaction: (faction) => valeurDeLaBande(membresDeLaFaction(faction), cat),
    ...(route === undefined ? {} : { trajet: trajetEnLecture(s.worldMap, route) }),
    savoirs: () => savoirsDuLieu(complet, compagnie),
  };
  const duCombat = s.battle ? [abattusParLeGroupe(s.battle.combatants, s.battle.over?.groupe === 'victoire', cat)] : [];
  const abattus = [...duCombat, ...(s.combatsRapportes ?? []), (s.abattus ?? []).map((id) => ({ id, groupes: [] }))];
  const bateau = bateauDesConditions({ ...s, possessions: s.possessions ?? [], tourDeCampagne: s.tourDeCampagne ?? null }, compagnie);
  const { battle } = s;
  const camps = battle && { force: (camp: CampDeLaRencontre) => forceDuCamp(battle, camp, cat), tenue: (camp: CampDeLaRencontre, zone: string) => battle.tenues?.[zone]?.[camp] ?? 0 };
  return { ...ctx, roundDeCombat: !!battle, abattus, ...(camps ? { camps } : {}), ...(bateau ? { bateau } : {}), compagnie: evaluee, monde, ...(etape ? { enRoute: {
    etape: { saison: etape.season, issues: aggregateActivityOutcomes(etape.results).gates, activites: etape.results.map((r) => r.activityId), derniere: etape.index + 1 >= ((plan ?? trajetDuTour)?.etapes ?? 1) },
    betes: Object.fromEntries(porteurs.map((h) =>
      [h.id, betesDuHeros(h, complet.possessions).flatMap((b) => profilDeLaBete(b, cat).traits.map((tr) => tr.id))] as const)),
  } } : {}) };
}

/** Le contexte de Condition réduit à UN testeur : groupe, bourse et cible, lui seul. MDG 79 l.77 */
export function ccDuTesteur(cc: ConditionCtx, h: Combatant, cat: Catalogue): ConditionCtx {
  return { ...cc, party: [h], money: totalDesBourses([h]), target: buildActorView(h, cat) };
}

/** L'établissement bâti de la sorte `sorte` que tient le héros `heroId` dans la ville du lieu évalué
 *  (`etablissementsDesHeros`) : celle du groupe, ou celle de l'établissement dont l'Événement se joue ; `undefined` : aucun,
 *  ou le groupe n'est en aucun lieu. PUR. DSLF 059 l.5 ; DSLF 060 l.5 */
export function bienDuHeros(s: EtatDesConditions, heroId: string, sorte: string): RefDeLieu | undefined {
  const { monde } = conditionCtxDe(s);
  return monde?.lieuEvalue === undefined ? undefined : etablissementsDesHeros(monde, [heroId], [sorte], monde.lieuEvalue)[0];
}

/** Ce qu'une somme paie (`motif`) et pour qui (`beneficiaires`, la part de chacun ; défaut : les payeurs) ; `parts` : la dépense
 *  commune dont elle est un versement et suit les parts réglées, défaut celle de son motif ; `suite` : d'autres versements de
 *  cette dépense la suivent, aux parts réglées qu'il en reste. */
export interface Depense {
  motif: MotifDeDepense;
  beneficiaires?: Readonly<Record<string, Money>>;
  parts?: MotifDeDepense;
  suite?: boolean;
}
/** Une dépense rendue à ceux qu'elle visait. */
type Remboursement = Pick<Depense, 'motif'> & { beneficiaires: NonNullable<Depense['beneficiaires']> };

/** LDB 57 l.30-36 */
function ecrireBourses(
  s: Jeu, idNeuf: FabriqueDId, montants: Record<string, (actuel: Money) => Money>,
  cat: Catalogue, compte?: { beneficiaires: Readonly<Record<string, Money>>; motif: MotifDeDepense; sens: 1 | -1 },
): ReturnType<typeof ecrireActeur> {
  const bourses: Record<string, ItemInstance> = {};
  for (const [id, montant] of Object.entries(montants)) {
    const lu = membreParId(s, id);
    const bourse = lu && bourseInstanceOf(ensureBourse(lu, idNeuf, cat));
    if (bourse) bourses[id] = { ...bourse, money: montant(bourseOf(lu)) };
  }
  const trains: Record<string, TrainDeVie> = {};
  if (compte && MOTIFS_DE_DEPENSE[compte.motif]) {
    for (const [id, part] of Object.entries(compte.beneficiaires)) {
      const lu = membreParId(s, id);
      if (lu && trainDeVieCompte(lu)) trains[id] = compterLaDepense(compteOuvert(lu, s.lastUpkeepDay), compte.sens * toBrass(part));
    }
  }
  return ecrireActeur(s, [...new Set([...Object.keys(bourses), ...Object.keys(trains)])], (h) => {
    const train = trains[h.id] && { trainDeVie: structuredClone(trains[h.id]!) };
    if (!bourses[h.id]) return { ...h, ...train };
    const bourse = structuredClone(bourses[h.id]!);
    const actuelle = bourseInstanceOf(h);
    const items = h.items ?? [];
    return { ...h, ...train, items: actuelle ? items.map((i) => (i === actuelle ? bourse : i)) : [...items, bourse] };
  });
}

/** Crédite la Bourse d'UN héros (atomique, jamais refusée — créditer ne peut pas échouer) ; ce que gagne une bête possédée
 *  va à son propriétaire, comme il paie pour elle (`cotisationDuPrix`). #7465 */
export function creditBourse(get: Get, set: Set, heroId: string, m: Money): void {
  const { forgerUnId, catalogue } = get();
  set((s) => patchDuCredit(s, forgerUnId, { [possessionEnJeu(s, heroId)?.ownerId ?? heroId]: m }, undefined, catalogue));
}

/** Débite la Bourse d'UN héros pour la dépense `depense` — refusé (aucune mutation) si insolvable. Renvoie le succès. */
export function debitBourse(get: Get, set: Set, heroId: string, m: Money, depense: Depense): boolean {
  return payWithAllocation(get, set, { debits: { [heroId]: m }, ...depense });
}

/** Débite ATOMIQUEMENT plusieurs bourses pour UNE dépense (cotisation) — TOUT ou RIEN : si une seule bourse
 *  ponctionnée est insolvable, AUCUNE n'est débitée et
 *  la fonction renvoie `false`. La dépense compte au train de vie de ses bénéficiaires (`Depense`). */
export function payWithAllocation(
  get: Get,
  set: Set,
  opts: Depense & { debits: Record<string, Money> },
): boolean {
  for (const [heroId, m] of Object.entries(opts.debits)) {
    const hero = membreParId(get(), heroId);
    if (!hero || !bourseCouvre([hero], m)) return false;
  }
  const compte = { motif: opts.motif, beneficiaires: opts.beneficiaires ?? opts.debits, sens: 1 as const };
  const { forgerUnId, catalogue } = get();
  set((s) => ecrireBourses(s, forgerUnId, Object.fromEntries(Object.entries(opts.debits).map(([id, m]) => [id, (actuel: Money) => moneySub(actuel, m)!])), catalogue, compte));
  return true;
}

/** DÉPENSE DE GROUPE (péage, gages, cargaison), miroir DÉBIT de `distributeCredit` : TOUT ou RIEN sur le total de la cotisation,
 *  débitée ATOMIQUEMENT (`payWithAllocation`) aux parts des bénéficiaires, ceux qui ne peuvent pas payer la leur couverts par
 *  les autres (`debitsDesPorteurs`). Sans bénéficiaires, elle revient au seul héros que nomme la cotisation, sinon par tête à ses
 *  héros vivants (`perHead`) ; une dépense commune du groupe, sans bénéficiaires ni cotisation, se paie aux parts réglées
 *  (`partsDeLaDepense`), qu'elle éteint. Renvoie l'allocation débitée, `null` sur refus. */
export function payFromGroup(get: Get, set: Set, cost: Money, depense: Depense, cotisation?: Cotisation): Record<string, Money> | null {
  const porteurs = payeursDeLaCotisation(get(), cotisation);
  if (!bourseCouvre(porteurs, cost)) return null;
  const nomme = typeof cotisation === 'object' && 'heros' in cotisation && typeof cotisation.heros === 'string' ? cotisation.heros : undefined;
  const beneficiaires = depense.beneficiaires ?? (nomme === undefined ? perHead(porteurs.filter((h) => !h.dead), cost) : soloPayer(nomme, cost));
  const commune = cotisation === undefined && !depense.beneficiaires;
  const reglage = depense.parts ?? depense.motif;
  const debits = commune ? partsDeLaDepense(get(), porteurs, cost, reglage) : debitsDesPorteurs(porteurs, toBrass(cost), {}, beneficiaires);
  if (!payWithAllocation(get, set, { debits, motif: depense.motif, beneficiaires })) return null;
  const reglees = commune && get().partsReglees?.[reglage];
  if (reglees && depense.suite) {
    const restent = Object.entries(reglees).map(([id, sous]) => [id, Math.max(0, sous - toBrass(debits[id] ?? fromBrass(0)))]);
    set({ partsReglees: { ...get().partsReglees, [reglage]: Object.fromEntries(restent) } });
  } else if (commune) oublierLesParts(get, set, reglage);
  return debits;
}

/** Paie `montant` au héros `heroId` de la cotisation de la compagnie `compagnie` qui le paie (`cotisationQuiPaieLeHeros`)
 *  au motif `motif` : ses porteurs débités (`payFromGroup`), puis le héros crédité (`creditBourse`) de `recu`, défaut tout le montant ; rend l'allocation
 *  débitée, `null` sans rien changer quand la cotisation ne couvre pas le montant : un membre à gages n'y met que ce que les
 *  autres ne peuvent pas payer. N'écrit rien au journal. LDB 75 l.5 ; MyEdO/game#7017 ; MyEdO/game#7016 ; MyEdO/game#7018 */
export function payerUnHerosDeLaCompagnie(get: Get, set: Set, compagnie: IdDeCompagnie, heroId: string, montant: Money, motif: MotifDeDepense, recu = montant): Record<string, Money> | null {
  const cotisation = cotisationQuiPaieLeHeros(get(), compagnie, heroId);
  const employeurs = porteursDeLaCotisation(get(), cotisation).filter((h) => !h.dead && !h.gages);
  const debits = payFromGroup(get, set, montant, { motif, ...(employeurs.length ? { beneficiaires: perHead(employeurs, montant) } : {}) }, cotisation);
  if (debits) creditBourse(get, set, heroId, recu);
  return debits;
}

/** `heroId`, à la solde de la bande (`estALaSolde`), porte-t-il lui-même le pot de la compagnie `compagnie` (`porteursDuPot`) : ce que les autres porteurs ne lui
 *  paient pas est déjà dans sa bourse. MyEdO/game#7875 */
const porteLePotQuiLePaie = (s: EtatDesRangs, compagnie: IdDeCompagnie, heroId: string | undefined): boolean =>
  porteursDeLaCotisation(s, cotisationDeLaCompagnie(s, compagnie)).some((h) => h.id === heroId && estALaSolde(s, h));

/** Pourquoi la compagnie `compagnie` ne paie pas `montant` de gages à `heroId` (`payerLesGagesDuHeros`) ; `null` si elle les paie. */
export const refusDesGages = (s: EtatDesRangs, compagnie: IdDeCompagnie, heroId: string | undefined, montant: Money): RaisonDuRefus | null =>
  (porteLePotQuiLePaie(s, compagnie, heroId) ? null : refusDuMontant(s, montant, cotisationQuiPaieLeHeros(s, compagnie, heroId)));

/** Paie `montant` de gages à `heroId` (`payerUnHerosDeLaCompagnie`) ; impayés par les autres porteurs du pot qu'il porte lui-même
 *  (`porteLePotQuiLePaie`), ils sont tenus pour payés, l'allocation vide. MyEdO/game#7875 */
export const payerLesGagesDuHeros = (get: Get, set: Set, compagnie: IdDeCompagnie, heroId: string, montant: Money, recu = montant): Record<string, Money> | null =>
  payerUnHerosDeLaCompagnie(get, set, compagnie, heroId, montant, 'gages', recu) ?? (porteLePotQuiLePaie(get(), compagnie, heroId) ? {} : null);

/** Le fait d'argent de chaque héros de l'allocation `mouvement` (`payFromGroup`, `mouvementDeLaBourseDuGroupe`…), débitée
 *  (`signe` −1) ou créditée (1), sous `source`, dans l'ordre de l'allocation. */
export const faitsDuMouvement = (s: Jeu, mouvement: Record<string, Money>, signe: 1 | -1, source: SourceDuFait): EntreeDuJournal[] =>
  Object.entries(mouvement).map(([id, part]) => {
    const heros = garanti(membreParId(s, id), id, 'héros d’une allocation de bourse');
    return entreeDeFait(heros, faitDArgent(heros, signe * toBrass(part)), source);
  });

/** Le paiement `debits` encaissé par le héros `receveur`, crédité de `montant` : les faits d'argent des deux, sous `source` ;
 *  sans receveur, ceux des seuls débités. */
export function encaisserLePaiement(get: Get, set: Set, debits: Record<string, Money>, receveur: { id: string; montant: Money } | undefined, source: SourceDuFait): EntreeDuJournal[] {
  if (receveur) creditBourse(get, set, receveur.id, receveur.montant);
  return [...faitsDuMouvement(get(), debits, -1, source), ...(receveur ? faitsDuMouvement(get(), { [receveur.id]: receveur.montant }, 1, source) : [])];
}

/** Les gages `montant` payés à `heros` sur l'allocation `debits` (`payerLesGagesDuHeros`) : chaque bourse débitée, la
 *  sienne créditée de `recu`, défaut tout le montant, puis sa paie ; sa seule paie sans débit ; rien pour un montant nul. LDB 75 l.5 */
export function faitsDesGagesPayes(s: Jeu, debits: Record<string, Money>, heros: Combatant, montant: Money, recu = montant): EntreeDuJournal[] {
  const source = { entite: { kind: 'regle', id: REGLE_DES_GAGES }, libelle: t('ecran.gages') } as const;
  const brass = toBrass(montant);
  if (!brass) return [];
  if (!Object.keys(debits).length) return [entreeDeFait(heros, faitDeGages(heros, brass))];
  return [...faitsDuMouvement(s, debits, -1, source), entreeDeFait(heros, faitDArgent(heros, toBrass(recu)), source), entreeDeFait(heros, faitDeGages(heros, brass))];
}

/** Répartit `aDebiter` sous entre les bourses des porteurs, dont `pris` sous sont déjà promis : chacun paie sa part de `parts`
 *  (défaut : par tête sur les vivants), puis les bourses qui restent couvrent, dans l'ordre des porteurs, ce qu'un porteur ne peut
 *  pas payer. PUR. LDB 08 l.95 ; LDB 23 l.174 ; MyEdO/game#3004 */
export function debitsDesPorteurs(
  porteurs: readonly Combatant[], aDebiter: number, pris: Readonly<Record<string, number>> = {},
  parts: Readonly<Record<string, Money>> = perHead(porteurs.filter((h) => !h.dead), fromBrass(aDebiter)),
): Record<string, Money> {
  let restant = aDebiter;
  const payes: Record<string, number> = {};
  const prendre = (h: Combatant, voulu: number): void => {
    const paye = payes[h.id] ?? 0;
    const part = Math.max(0, Math.min(voulu, restant, toBrass(bourseOf(h)) - (pris[h.id] ?? 0) - paye));
    payes[h.id] = paye + part;
    restant -= part;
  };
  for (const h of porteurs) prendre(h, parts[h.id] ? toBrass(parts[h.id]!) : 0);
  for (const h of porteurs) prendre(h, restant);
  return fromBrassParCle(Object.fromEntries(Object.entries(payes).filter(([, part]) => part > 0)));
}

/** Ce que chaque porteur de `porteurs` paie de `montant` pour la dépense `depense` : sa part réglée (`Jeu.partsReglees`), la
 *  dernière réglée d'abord, bornée à sa bourse et au reste ; ce reste par tête aux vivants sans réglage ; le manque aux porteurs
 *  sans réglage, puis aux réglés, du plus ancien au dernier (`debitsDesPorteurs`). PUR. MyEdO/game#3004 */
export function partsDeLaDepense(s: Pick<Jeu, 'partsReglees'>, porteurs: readonly Combatant[], montant: Money, depense: MotifDeDepense): Record<string, Money> {
  const reglees = s.partsReglees?.[depense] ?? {};
  const regles = Object.keys(reglees).flatMap((id) => porteurs.filter((h) => h.id === id));
  const libres = porteurs.filter((h) => !regles.includes(h));
  let reste = toBrass(montant);
  const fixees = Object.fromEntries(regles.map((h) => {
    const part = Math.min(reglees[h.id]!, toBrass(bourseOf(h)), reste);
    reste -= part;
    return [h.id, part];
  }));
  return debitsDesPorteurs([...libres, ...regles.reverse()], toBrass(montant), {}, {
    ...perHead(libres.filter((h) => !h.dead), fromBrass(reste)), ...fromBrassParCle(fixees),
  });
}

/** Règle à `part` la part du porteur `heros` de la cotisation du groupe dans le partage `depense`, en sous bornés à sa bourse, ou en pour cent d'une
 *  vente (`Jeu.partsReglees`) ; refuse un partage inconnu, un héros qui n'y cotise pas, un nombre non entier. MyEdO/game#3004 */
export function reglerLaPart(get: Get, set: Set, depense: MotifDePartage, heros: IdDeHeros, part: number): void {
  const s = get();
  const porteur = porteursDeLaCotisation(s).find((h) => h.id === heros);
  if (!porteur) return void refuserGeste(get, set, { motif: 'herosInconnu', id: heros });
  if (depense !== 'vente' && !Object.keys(MOTIFS_DE_DEPENSE).includes(depense)) return void refuserGeste(get, set, { motif: 'valeurNonConforme', id: heros, valeur: depense });
  if (!Number.isInteger(part)) return void refuserGeste(get, set, { motif: 'valeurNonConforme', id: heros, valeur: String(part) });
  const { [heros]: _ancienne, ...autres } = s.partsReglees?.[depense] ?? {};
  set({ partsReglees: { ...s.partsReglees, [depense]: { [heros]: Math.max(0, Math.min(part, depense === 'vente' ? 100 : toBrass(bourseOf(porteur)))), ...autres } } });
}

/** PAIEMENT EN OBJETS du groupe, miroir objet de `payFromGroup` : `nombre` unités du trapping `objet` prises dans les
 *  inventaires des héros, dans l'ORDRE du groupe, chacun jusqu'à son stock, TOUT ou RIEN : un stock court refuse, sans
 *  AUCUNE mutation. Rend ce que le journal en dit : le refus, l'objet nommé par la campagne (`objetDuNarratif`), ou le
 *  fait de possession de chaque payeur, sous `source`. */
export function payerEnObjets(get: Get, set: Set, objet: string, nombre: number, source: SourceDuFait | undefined, cotisation?: Cotisation): EntreeDuJournal[] {
  const porteurs = porteursDeLaCotisation(get(), cotisation, 'objets');
  const refus = refusDesObjets(get(), porteurs, { objet, nombre });
  return refus ? [entreeDeRefus(refus)] : prendreLesObjets(get, set, porteurs, { objet, nombre }, source);
}

/** L'objet `objet` nommé par la campagne (`objetDuNarratif`). */
const nomDeLObjet = (s: EtatDesObjets, objet: string, spec: string | undefined): string =>
  giveTrappingLabel({ objet: { id: objet, ...(spec === undefined ? {} : { spec }) } }, objetDuNarratif(s.campaignNarratif, catalogueDu(s)), catalogueDu(s));

/** Ce qu'un paiement en objets lit de l'état : les objets de la campagne et le catalogue de la partie. */
type EtatDesObjets = Pick<Jeu, 'campaignNarratif'> & Partial<CatalogueDeLaPartie>;

/** Pourquoi les inventaires de `porteurs` ne paient pas les objets `prix` ; `null` s'ils les paient. */
function refusDesObjets(s: EtatDesObjets, porteurs: readonly Combatant[], prix: ObjetsDuPrix): RaisonDuRefus | null {
  const { objet, spec, nombre } = prix;
  const stock = Object.values(prisesDesObjets(porteurs, paie(prix), Infinity)).flatMap((p) => Object.values(p)).reduce((n, u) => n + u, 0);
  return stock < nombre ? { motif: 'paiementEnObjetsRefuse', objet: dataLabel(nomDeLObjet(s, objet, spec)), n: nombre, stock } : null;
}

/** L'exemplaire `i` paie-t-il l'objet du prix ? */
const paie = ({ objet, spec }: ObjetsDuPrix) => (i: ItemInstance): boolean => refCouvre({ id: objet, spec }, { id: i.trappingId, spec: i.spec });

/** Prend les objets `prix` dans les inventaires de `porteurs`, dans leur ordre, chacun jusqu'à son stock,
 *  que `refusDesObjets` a laissé passer ; rend le fait de possession de chaque payeur, sous `source`. */
export function prendreLesObjets(get: Get, set: Set, porteurs: readonly Combatant[], prix: ObjetsDuPrix, source: SourceDuFait | undefined): EntreeDuJournal[] {
  const prises = prisesDesObjets(porteurs, paie(prix), prix.nombre);
  const cat = catalogueDu(get());
  const faits: EntreeDuJournal[] = [];
  const restes = Object.fromEntries(porteurs.filter((h) => prises[h.id]).map((h) => {
    const porteur = structuredClone(membreParId(get(), h.id) ?? h);
    retirerLesUnites(porteur, prises[h.id]!, faits, source, cat);
    return [h.id, () => structuredClone(porteur.items ?? [])];
  }));
  set((etat) => ecrireLesPorteurs(etat, restes, cat));
  return faits;
}

/** DRAINE le groupe pour une PERTE SCRIPTÉE (op `money` à `groupe`, négative), plafonnée, miroir de `payFromGroup` mais
 *  jamais tout-ou-rien : une perte supérieure au total du groupe vide TOUTES les bourses (jusqu'à 0) au lieu d'être
 *  esquivée. Prend `min(cost, total)`, par tête (`debitsDesPorteurs`). */
export function drainGroup(get: Get, set: Set, cost: Money, cotisation?: Cotisation): Record<string, Money> {
  const debits = debitsDesPorteurs(porteursDeLaCotisation(get(), cotisation), toBrass(cost));
  return Object.keys(debits).length && payWithAllocation(get, set, { debits, motif: 'perte' }) ? debits : {};
}

/** MOUVEMENT de la BOURSE DU GROUPE de `brass` sous de cuivre, sans bénéficiaire unique : un gain se répartit
 *  par tête (`distributeCredit`), une perte se draine (`drainGroup`, plafonnée). Couture unique de l'op `money` à
 *  `groupe`. */
export function mouvementDeLaBourseDuGroupe(get: Get, set: Set, brass: number, cotisation?: Cotisation): Record<string, Money> {
  if (brass < 0) return drainGroup(get, set, fromBrass(-brass), cotisation);
  if (!(brass > 0)) return {};
  const montant = fromBrass(brass);
  const parts = partsDuGain(get(), montant, cotisation);
  const credits = Object.fromEntries(Object.entries(parts).filter(([, part]) => toBrass(part) > 0));
  distributeCredit(get, set, montant, credits);
  return credits;
}

/** Qui touche pour la compagnie `id` : le premier debout de ses membres (`membresDebout`), à défaut le premier ; sous la règle
 *  `solde-des-hommes-de-main`, d'abord le premier debout qui porte son pot (`porteursDeLaCotisation`). PUR. MyEdO/game#7875 */
export function tresorierDeLaCompagnie(s: EtatDesRangs, id: IdDeCompagnie): Combatant | undefined {
  const debout = membresDebout(s, id);
  const duPot = regle('solde-des-hommes-de-main', catalogueDu(s)) ? new Set(porteursDeLaCotisation(s, { compagnie: id }).map((h) => h.id)) : undefined;
  return debout.find((h) => duPot?.has(h.id)) ?? debout[0] ?? effectifDeLaCompagnie(s, id)[0];
}

/** La compagnie `id` touche le gain `montant` sous `source` : son trésorier (`tresorierDeLaCompagnie`), qui le partage (`partagerLeGain`) ; rend les
 *  faits du gain et du partage. MyEdO/game#7875 */
export function toucherPourLaCompagnie(get: Get, set: Set, id: IdDeCompagnie, montant: Money, source: SourceDuFait): EntreeDuJournal[] {
  const tresorier = tresorierDeLaCompagnie(get(), id);
  if (!tresorier) return [];
  const recu = encaisserLePaiement(get, set, {}, { id: tresorier.id, montant }, source);
  return [...recu, ...partagerLeGain(get, set, tresorier.id, toBrass(bourseOf(tresorier)))];
}

/** Partage entre les siens (`partsDuGain`) ce que le membre `heroId` a touché pour sa compagnie depuis qu'il tenait `avant` sous de
 *  cuivre, sous la règle `solde-des-hommes-de-main` ; rend les faits d'argent du partage. MyEdO/game#7875 */
export function partagerLeGain(get: Get, set: Set, heroId: string, avant: number): EntreeDuJournal[] {
  const s = get();
  const place = placeDuHeros(s, heroId);
  const gain = place && regle('solde-des-hommes-de-main', s.catalogue) ? toBrass(bourseOf(place.heros)) - avant : 0;
  if (!place || gain <= 0) return [];
  const { [heroId]: sienne, ...parts } = partsDuGain(s, fromBrass(gain), { compagnie: compagnieDeLaPlace(s, place) });
  const debit = soloPayer(heroId, fromBrass(gain - (sienne ? toBrass(sienne) : 0)));
  if (!Object.keys(parts).length || !payWithAllocation(get, set, { debits: debit, motif: 'perte' })) return [];
  const credits = Object.fromEntries(Object.entries(parts).filter(([, part]) => toBrass(part) > 0));
  distributeCredit(get, set, fromBrass(gain), credits);
  const source = { libelle: t('bourse.partage') };
  return [...faitsDuMouvement(get(), debit, -1, source), ...faitsDuMouvement(get(), credits, 1, source)];
}

/** Crédite une somme, répartie par `allocation` (héros→montant) — défaut : PAR TÊTE (`partsDuGain`), reste
 *  au doyen. Miroir crédit de `payWithAllocation`. Un remboursement (`rembourse`) retire la dépense remboursée du
 *  train de vie de ses bénéficiaires. No-op si le groupe est vide. */
export function distributeCredit(get: Get, set: Set, m: Money, allocation?: Record<string, Money>, rembourse?: Remboursement): void {
  const { forgerUnId, catalogue } = get();
  const alloc = allocation ?? partsDuGain(get(), m);
  if (!Object.keys(alloc).length) return;
  set((s) => patchDuCredit(s, forgerUnId, alloc, rembourse, catalogue));
}

export function patchDuCredit(
  s: Jeu, idNeuf: FabriqueDId, allocation: Record<string, Money>, rembourse?: Remboursement,
  cat: Catalogue = catalogueDuProcessus(),
): ReturnType<typeof ecrireBourses> {
  const compte = rembourse && { ...rembourse, sens: -1 as const };
  return ecrireBourses(s, idNeuf, Object.fromEntries(Object.entries(allocation).map(([id, m]) => [id, (actuel: Money) => moneyAdd(actuel, m)])), cat, compte);
}

/** Allocation « un seul payeur » (achat personnel) — utilitaire pour `payWithAllocation`. */
export function soloPayer(heroId: string, m: Money): Record<string, Money> {
  return { [heroId]: m };
}

/** Allocation « par tête » (péage, cotisation par défaut) — division ENTIÈRE en sous de cuivre, le
 *  RESTE (arrondi) au DOYEN (1er héros du groupe). Groupe vide → allocation vide. */
export function perHead(party: Combatant[], m: Money): Record<string, Money> {
  if (!party.length) return {};
  const totalBrass = toBrass(m);
  const n = party.length;
  const share = Math.floor(totalBrass / n);
  const remainder = totalBrass - share * n;
  const result: Record<string, Money> = {};
  party.forEach((h, i) => {
    result[h.id] = fromBrass(share + (i === 0 ? remainder : 0)); // reste au doyen
  });
  return result;
}
