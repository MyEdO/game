/**
 * LE CHOIX D'UNE FENÊTRE (#3369) : un seul verbe, `fenetreChoisir(fenetre, axe, valeur, pid?)`, la fenêtre en argument, le
 * héros en dernier pour un choix de rangée. Chaque
 * choix se déclare à `ChoixDesFenetres` et `CHOIX_DES_FENETRES` (`choixDesFenetres.ts`) ; les valeurs que l'état lui
 * ouvre vivent dans la table totale `OUVERTS_DU_CHOIX`, que lisent le refus du verbe (`refusDuChoix`) et les hôtes du
 * noyau (`reglagesDesChoix`) ; son corps vit dans la table totale `CorpsDesChoix`, assemblée par `fabriquesDuNoyau.ts`.
 */
import { brasse, potionsABrasser, travailAOptions } from '../engine/brassage';
import { prixDuBrassage, refusDuChoixDeBrassage } from './verdictsDInterlude/brassage';
import type { CibleNommee } from '../data/schemas/grammaire/cibleDesignee';
import { cleDeLaCible } from '../engine/cibleDesignee';
import { surFichesFigees } from '../engine/fichesFigees';
import { ciblesDesignables } from './cibleDesignee';
import { gagesDeLaPersonne, type PersonneAEngager } from './creation/engagement';
import { effetDeLActivite, joue } from '../engine/effetsDActivite';
import { walkFlow } from '../engine/flowCore';
import { coutDesMateriaux } from './opsDIntermede';
import type { RaisonDuRefus } from '../engine/journal';
import { cibleCodex } from '../data/schemas/catalogue/references';
import {
  libelleDeSpecSource,
  refLabel,
  specLabel,
  libelleDeLaCible,
} from '../data/schemas/catalogue/libelles';
import type { SpecsSource } from '../data/schemas/grammaire/valeurs/sources';
import { nomEtNombre, t, type MsgKey } from '../i18n';
import { dataLabel } from '../data/schemas/dataLabel';
import { garanti } from '../lib/garanti';
import { nomDuMembre, nomEnVue } from './visionDuGroupe';
import { refusDEquiperLHomme, refusDeLuiDestinerLeButin, tientSaBourse } from './lieutenants';
import { piloteIAAgit } from './netOwnership';
import { compagnieParId, effectifDeLaCompagnie, estDetenu, herosDeLInterlude, membreParId } from './compagnies';
import { porteursDeLaCotisation } from './bourseFlow';
import { fateSaveOptions } from '../engine/fortune';
import { actesDeSoin, libelleDeLActe } from '../engine/healing';
import { acteDeLInfirmerie, refusDeLActeALInfirmerie, refusDuPatient, soinDeLInfirmerie } from './acteDeSoin';
import { nomDIndividu } from './monde/sceneNpc';
import { porteurParId, porteursDuGroupe, possessionEnJeu } from './monde/combatants';
import { facteursDuConstat, jaugeDuMoral, payChoiceCostBrass, payChoices, recommendedPayChoiceId, type PayChoice } from '../engine/crewMorale';
import { facteurDeLaJauge } from '../engine/jauges';
import type { ActionsDuNoyau } from './actionsDuNoyau';
import type { Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { catalogueDu } from '../engine/catalogueDu';
import type { Get, Set } from './flowTypes';
import { DESIGNATIONS } from './designations';
import { libelleDuChoix, libelleDuLitteral, libelleDuParametre } from './libelles';
import { fenetreDuRegistre, soinEnCours, type GesteDuJeu } from './modalArbiter';
import { plaiesNommees } from './medicFlow';
import { conversationRepond, reponsesDuNoeud } from './dialogue';
import { refuserGesteDuSiege } from './refusVisible';
import type { Reglage, ValeurDuReglage } from './reglages';
import { constatDeLaRelache, refusDeChoixDePaie, semainesDuConseil, seuilDeDesertion } from './shipCrew';
import {
  activityById,
  cleDEntrainement,
  craftCatalog,
  porteUnSort,
  entrainementOptions,
  cleDuTalentAApprendre,
  learnableTalents,
  enseignementDeLaGeole,
  type EntrainementOption,
  type LearnOption,
  type ActivityDef,
} from '../engine/activities';
import { describeQuality } from '../engine/qualities/describe';
import { matieresDeLObjet, qualitesDArtisanat } from '../data/schemas/catalogue/objets';
import { ciblePsyLue, libelleDeCible, libelleDePsy } from '../engine/psych/ciblage';
import { possessionLabel, type Possession } from '../engine/possession';
import type { SpellData } from '../data';
import { animauxDuHeros, ciblesDeDressage } from './dressage';
import { betesDuRituel, cibleDuRituel } from './rituelFlow';
import {
  formatMoney,
  fromBrass,
  toBrass,
  type Money,
  libelleDuStatut,
} from '../engine/money';
import { identitesDuTalent, type SensDuStatut } from '../engine/social';
import { bourseOf } from '../engine/bourse';
import { resoudreLePrix } from './bourseFlow';
import type { FavorLevel } from '../engine/favor';
import { refKey } from '../engine/careerSlots';
import { creanceDuHeros } from './creances';
import { competencesDeLAtelier, entrepriseDuHeros, sourcesARelever, sourcesDeLEntreprise } from './entreprises';
import { interludeCatalog } from './interlude/catalogue';
import { activiteDeLEdition } from './verdictsDInterlude/accueil';
import {
  brouillonDe,
  seCommandeEnArtefact,
  capacitesACommander,
  capacitesDeLOuvrage,
  refusDeLaComposition,
  refusDeLaValeur,
  refusDAbandonner,
  type AxeDuBrouillon,
  type CompositionDActivite,
  ouvrageCompose,
  refusDeLaCapacite,
} from './verdictsDInterlude/composition';
import {
  difficulteDuSavoir,
  chantierVise,
  chantiersDe,
  creeUnArtefact,
  objetDuChantier,
  optionsOffertes,
  NOUVEAU_CHANTIER,
  type OptionOfferte,
  sortDeLOuvrage,
  groupesAViser,
  demandeUnePhrase,
  groupesDeLaComposition,
  sortsALier,
  ingredientsDeLaSeance,
} from './verdictsDInterlude/ouvrages';
import { ciblesDActivite, refusDeLaQualiteAPoser } from './verdictsDInterlude/artefact';
import {
  sortsEnCommande,
  commandeDOuvrage,
  prixDeLArtefactCommande,
  possessionAuChoix,
  objetAComposer,
  objetCompose,
  objetsAuNoir,
} from './verdictsDInterlude/objetCompose';
import { materiauxOfferts, metierDeLOuvrage } from './verdictsDInterlude/metier';
import { talentsAuRecours } from './verdictsDInterlude/voiesDuTest';
import { objetASpecialiser, ouvragesASpecialiser } from './verdictsDInterlude/specialisations';
import { seJoueParUnVerbe } from './verdictsDInterlude/ouverture';
import { benedictionsABatir, divinitesABatir, etablissementsAViser, viseUnEtablissement, type EtablissementVise } from './verdictsDInterlude/benedictions';
import { sortesABatir, contactsAEtablir, coutDuContact, identitesAEmprunter, coutDeLIdentite } from './verdictsDInterlude/contacts';
import { bornesDuMontant, prixDeLActivite } from './verdictsDInterlude/prix';
import { developpeLEntreprise, niveauAFinancer } from './verdictsDInterlude/entreprises';
import { opsDeReussite, viseUnStatut, etablitUneIdentite } from './verdictsDInterlude/cibles';
import {
  activitesDuNavireEnResolution, plafondDeMiseDOpportunite, plafondDePlanque, seaActivitiesCatalog, seaActivityBlocked, seaActivityRefus,
} from './seaActivities';
import {
  fabriqueDuCatalogue,
  nomDeLOption,
  nomDeLOuvrage,
  ouvrageDePoseDe,
  ouvrageDeRuneDe,
  ouvrageFixeDe,
  ouvragesPoursuivis,
  seJoueDUnTest,
  texteDeLOption,
  qualitesDePose,
} from '../engine/ouvrages';
import { decidingSeat, refusDeDecisionDeGroupe } from './netOwnership';
import { seatOwns } from './sieges';
import type { IdDeGroupe, IdDeHeros, IdDeRangee } from './designations';
import { catalogEntryOf } from '../engine/articles';
import { betesDuRayon, refusDeJugerLeDressage } from './dressageAuMarche';
import {
  BAISSES_DE_PRIX_MAX, MODES_DE_MARCHE, ficheDeLArticle, contexteDAchat, coutDeReparation, demandeDuTroc, devisDeTroc, devisDeVente, devisDuPanier, exemplaireCede, libelleDeLaRepartition, objetsAReparer, unitesDeLEtal,
  articlesAuRabaisDIntermede, lignesDAchat, optionsDeTroc, titulairesDuRabaisDIntermede, refusDeMarchandage, refusDuPayeur, refusDeRecherche, refusDeRefusDuMarche, destinatairesDesAchats, refusDuBienDeTroc, sellRefusal, type MerchantState, type ModeDeMarche,
} from './merchantFlow';
import { ouvragesALEchoppe, pieceEnCours, refusDeLaPiece } from './pieceAuComptoir';
import { coeurDeLaPartie, collectionDuCatalogue, entreeDe, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import type { NiveauDeCarriere } from '../data/schemas/catalogue/porteurs';
import { cleDuSortAApprendre } from './depenseDePx';
import { couchagesDeLaNuit, dormeurDuRepos, foodOptions, nourrituresDeTroupe } from './restFlow';
import { itemLabel } from '../engine/items/don';
import { unitesDeLObjet } from '../engine/items/inventaire';
import { type TrappingResolver } from '../data/schemas/trappings.types';
import { objetDuNarratif } from './monde/resolveursDuNarratif';
import { battleSceneById, herosQuiSePostent, postesDeBataille, refusDAlea, refusDeMelee, refusDeRassemblement, refusDeSceneDeBataille } from './massBattleFlow';
import { formatDice, formatEffetSigne } from '../engine/dice';
import { deDAleaDeBataille } from '../engine/massBattle';
import { actAfterIds, actFirstIds, precedentDuPlace } from './turnEconomy';
import { preemptShooterIds } from './targeting';
import { libelleDeDifficulte, type Combatant, type ItemInstance, type OuvrageEnCours } from '../engine/types';
import type { Camp } from '../engine/relations';
import { cleDuNoeud } from '../data/schemas/grammaire/lieu';
import { litLaBenediction } from '../engine/croissances';
import { creaturesDeLaRecolte, refusDeDepecer } from './effets/butin';
import { FORMULES_DES_MARCHES, devisDeLAchat, type FenetreDuMarche } from './cargaison';
import { bulkCarriers, vueDuMarche } from './carriers';
import { carrierFreeEnc, nomDeLaCargaison, type CargoLot } from '../engine/cargo';
import { niveauQuiSuit } from './worldMap';
import { affichesLues, gestesAupresDesCompagnies, peutSOffrir, type GesteAupresDUneCompagnie } from './compagnieRejointe';
import {
  afficheDuDepart,
  bornesDeLEpargne,
  candidatsDuDepart,
  epargneDuGroupe,
  modeChoisi,
  modesDuDepart,
  postesARecruter,
  preparatifsAAcheter,
  TOUT,
} from './preparerLeDepart';
import { gestesDeRumeur, type GesteDeRumeur } from './passageDesRumeurs';
import { entreesDuLieu, refusDEntrerAuPoint, refusDeJouerLaCompagnie } from './lieuFlow';
import { gestesOfferts } from './creation/vueDeLaCreation';
import {
  VERBE_DE_CHOIX, declarationDuChoixNomme, estAxeDe, estFenetreAChoix, type AxeDe, type AxeDuChoix, type CorpsDesChoix, type FenetreAChoix, type OuvertsDuChoix,
} from './choixDesFenetres';

/** Le réglage de l'axe `axe` de la fenêtre `fenetre`, sur le héros `pid` d'un choix de rangée : ses valeurs `valeurs`,
 *  chacune avec la raison qui la ferme, et sa valeur `courant`. */
const reglage = <F extends FenetreAChoix>(
  fenetre: F,
  axe: AxeDe<F>,
  valeurs: (s: Jeu, pid: IdDeHeros | undefined, cat: Catalogue) => readonly ValeurDuReglage[],
  courant: (s: Jeu, pid: IdDeHeros | undefined, cat: Catalogue) => ValeurDuReglage['valeur'] = () => null,
) => (s: Jeu, pid: IdDeHeros | undefined, cat: Catalogue): Reglage => ({
  geste: { verbe: VERBE_DE_CHOIX, fenetre, axe: axe as AxeDuChoix },
  libelle: libelleDuChoix(fenetre, axe),
  courant: courant(s, pid, cat),
  valeurs: [...valeurs(s, pid, cat)],
  bornes: null,
  note: null,
});

/** Le réglage `lire`, dont la saisie nomme la valeur attendue par la clé `cle` plutôt que par le geste qui la prend. */
const nommeSaValeur = (cle: MsgKey, lire: (s: Jeu, pid: IdDeHeros | undefined, cat: Catalogue) => Reglage) =>
  (s: Jeu, pid: IdDeHeros | undefined, cat: Catalogue): Reglage => ({ ...lire(s, pid, cat), libelle: t(cle) });

/** Le réglage de l'axe numérique `axe` de la fenêtre `fenetre`, sur le héros `pid` d'un choix de rangée : de la borne
 *  `min` à la borne `max` de `bornes` (`null` : l'axe n'est pas ouvert), et sa valeur `courant` ; hors de toute rangée,
 *  fermé : seule une rangée le borne. */
const quantite = <F extends FenetreAChoix>(
  fenetre: F, axe: AxeDe<F>,
  bornes: (s: Jeu, pid: IdDeHeros, cat: Catalogue) => { min: number; max: number } | null,
  courant: (s: Jeu, pid: IdDeHeros, cat: Catalogue) => number,
) => (s: Jeu, pid: IdDeHeros | undefined, cat: Catalogue): Reglage => {
  const base = { geste: { verbe: VERBE_DE_CHOIX, fenetre, axe: axe as AxeDuChoix }, libelle: libelleDuChoix(fenetre, axe), note: null };
  if (pid === undefined) return { ...base, courant: null, valeurs: [], bornes: null };
  const b = bornes(s, pid, cat);
  return b === null
    ? { ...base, courant: null, valeurs: [], bornes: null }
    : { ...base, courant: courant(s, pid, cat), valeurs: null, bornes: { ...b, pas: 1 } };
};

/** Le paramètre du verbe qui désigne le héros d'un choix de rangée. */
const PARAMETRE_DE_RANGEE = 'pid';

/** Une valeur ouverte, nommée `libelle`, que ferme `refus` (`null` : ouverte). */
const ouverte = (valeur: ValeurDuReglage['valeur'], libelle: string, refus: RaisonDuRefus | null = null): ValeurDuReglage => ({ valeur, libelle, refus });
/** Oui, puis non, tant que `ouvert` (sur le héros `pid` d'un choix de rangée) ; chacune fermée par la raison de `refus`. */
const ouiNon = (
  ouvert: (s: Jeu, pid: IdDeHeros | undefined) => boolean,
  refus: (s: Jeu, v: boolean, cat: Catalogue, pid: IdDeHeros | undefined) => RaisonDuRefus | null = () => null,
) => (s: Jeu, pid: IdDeHeros | undefined, cat: Catalogue): ValeurDuReglage[] =>
  (ouvert(s, pid) ? [true, false].map((v) => ouverte(v, garanti(libelleDuLitteral(v), String(v), 'libellé du booléen'), refus(s, v, cat, pid))) : []);

/** Accorder ou refuser la relâche à terre, et ce qu'elle engage : le Moral du prochain recalcul, la désertion de la bande
 *  de Moral quand elle est accordée. MDG 74 l.29, l.37, l.53-71 */
function deLaRelache(s: Jeu, accordee: boolean, cat: Catalogue): ValeurDuReglage {
  const libelle = t(accordee ? 'relache.accorder' : 'relache.refuser');
  if (!s.vessel) return ouverte(accordee, libelle);
  const seuil = accordee ? seuilDeDesertion(s.vessel, cat) : 0, jauge = jaugeDuMoral(cat);
  const moral = facteursDuConstat((fait) => fait === constatDeLaRelache(accordee), cat).map((id) => t('relache.moral', { effet: formatEffetSigne(facteurDeLaJauge(jauge, id).effet) }));
  return { ...ouverte(accordee, libelle), detail: [...moral, ...(seuil ? [t('relache.desertion', { seuil })] : [])].join(t('ecran.separateur')) };
}

/** Un choix de paie du Conseil de bord, et ce qu'il engage : le Moral du prochain recalcul, la solde de tout le bloc ;
 *  recommandé si la donnée le désigne (`recommendedPayChoiceId`). MDG 74 l.21-47 */
function deLaPaie(s: Jeu, { factorId }: PayChoice, cat: Catalogue): ValeurDuReglage {
  const { label, effet: effect } = facteurDeLaJauge(jaugeDuMoral(cat), factorId);
  const solde = semainesDuConseil(s) * payChoiceCostBrass(s.pendingCouncil?.wageBrass ?? 0, factorId, cat);
  return { ...ouverte(factorId, label, refusDeChoixDePaie(s, factorId)), ...(factorId === recommendedPayChoiceId(cat) ? { recommandee: true } : {}), detail: [t('relache.moral', { effet: formatEffetSigne(effect) }), ...(solde ? [formatMoney(fromBrass(solde))] : [])].join(t('ecran.separateur')) };
}

/** Le héros `pid` de la semaine en mer : un héros du groupe qui tient encore une Activité (MDG 80 l.5). */
const herosDeLaSemaine = (s: Jeu, pid: IdDeHeros) => (s.pendingSeaActivities && !activitesDuNavireEnResolution(s.pendingSeaActivities)
  ? s.party.find((h) => h.id === pid && !h.dead && !h.outOfRencontre) : undefined);
/** Le choix du héros `pid` pour la semaine en mer, et l'Activité qu'il a choisie. */
const choixDuHeros = (s: Jeu, pid: IdDeHeros | undefined) => (pid === undefined ? undefined : s.pendingSeaActivities?.picks[pid] ?? undefined);
const activiteChoisie = (s: Jeu, pid: IdDeHeros, cat: Catalogue) => {
  const id = choixDuHeros(s, pid)?.activityId;
  return id === undefined ? undefined : activityById(id, cat);
};

/** L'article `id` du stock du marchand, nommé par son catalogue. */
const article = (id: string, cat: Catalogue): ValeurDuReglage => ouverte(id, garanti(catalogEntryOf(id, cat), id, 'article du marchand').label);
/** La seule valeur d'un geste qui vide (`axe`) tant que `plein` : `true`. */
const vider = (axe: 'viderLePanier' | 'viderLaVente', plein: (m: MerchantState) => boolean) => reglage('marchand', axe, (s) => (s.merchant && plein(s.merchant) ? [ouverte(true, libelleDuChoix('marchand', axe))] : []));
/** Chaque objet d'un membre de la compagnie de l'échoppe ouverte (MyEdO/game#5251 ; MyEdO/game#5214) que `retenu` garde, fermé par la raison de `refus` ; et chaque unité que son étal reprend, au lot ou hors de lui selon `unitesAuLot`. */
const objetsALEchoppe = (
  axe: AxeDe<'marchand'>,
  retenu: (it: ItemInstance, m: MerchantState, resolveTrapping: TrappingResolver, cat: Catalogue) => boolean,
  refus: (it: ItemInstance, resolveTrapping: TrappingResolver, visite: { s: Jeu; m: MerchantState }, cat: Catalogue) => RaisonDuRefus | null = () => null,
  unitesAuLot?: boolean,
) => reglage('marchand', axe, (s, _pid, cat) => {
  const m = s.merchant;
  if (!m) return [];
  const resolveTrapping = objetDuNarratif(s.campaignNarratif, cat);
  const unites = unitesAuLot === undefined ? [] : unitesDeLEtal(s, m, cat).filter(({ bien }) => enVente(m, bien.uid) === unitesAuLot);
  return [...effectifDeLaCompagnie(s, m.compagnie).flatMap((h) => (h.items ?? [])
    .filter((it) => retenu(it, m, resolveTrapping, cat))
    .map((it) => ouverte(it.uid, itemLabel(it, cat), refus(it, resolveTrapping, { s, m }, cat)))),
  ...unites.map(({ bien, refus: raison }) => ouverte(bien.uid, possessionLabel(bien, cat), unitesAuLot ? null : raison && { motif: 'sellRefused', raison }))];
});
/** Les valeurs du choix `axe` de l'échoppe ouverte `m` (`valeurs`), et sa valeur courante. */
const aLEchoppe = (axe: AxeDe<'marchand'>, valeurs: (s: Jeu, m: MerchantState, cat: Catalogue) => readonly ValeurDuReglage[], courant?: (s: Jeu) => ValeurDuReglage['valeur']) =>
  reglage('marchand', axe, (s, _pid, cat) => (s.merchant ? valeurs(s, s.merchant, cat) : []), courant);
/** Le côté `mode` d'un marché, fermé par `refus`. */
const duMarche = (mode: ModeDeMarche, refus: RaisonDuRefus | null): ValeurDuReglage => ouverte(mode, garanti(libelleDuLitteral(mode), mode, 'côté du marché'), refus);
const baissesDe = (m: MerchantState, it: ItemInstance): number => m.sellHalvings?.[it.uid] ?? 0;
const enVente = (m: MerchantState, uid: string): boolean => (m.sellCart ?? []).some((c) => c.uid === uid);
/** Le héros `pid` d'une rangée, hors de toute rangée tout héros : un héros du groupe. */
const duGroupe = (s: Jeu, pid: IdDeHeros | undefined): boolean => pid === undefined || s.party.some((h) => h.id === pid);
/** Ce qui empêche de remettre une ligne de butin au héros `pid` de la rangée (`refusDeLuiDestinerLeButin`) ; `null` : rien. */
const refusDuButin = (s: Jeu, pid: IdDeHeros | undefined): RaisonDuRefus | null => {
  const heros = pid === undefined ? undefined : membreParId(s, pid);
  return heros ? refusDeLuiDestinerLeButin(s, heros) : null;
};
/** Qui peut payer seul le panier de l'échoppe `m` : les porteurs de sa compagnie, et le membre à gages qui achète pour lui
 *  (`tientSaBourse`, `piloteIAAgit`). MyEdO/game#7875 */
const payeursDuPanier = (s: Jeu, m: MerchantState): Combatant[] => [
  ...porteursDeLaCotisation(s, { compagnie: m.compagnie }),
  ...effectifDeLaCompagnie(s, m.compagnie).filter((h) => piloteIAAgit(h.id) && tientSaBourse(s, h)),
];
/** Le héros `pid` est-il d'un camp que la bataille finie donne vainqueur : du groupe à sa victoire, ou l'un de ses combattants. */
function estDesVainqueurs(s: Jeu, pid: IdDeHeros | undefined): boolean {
  const { over, combatants = [] } = s.battle ?? {};
  const gagne = (camp: Camp): boolean => camp !== 'neutre' && (over ? over[camp] === 'victoire' : camp === 'groupe');
  return (gagne('groupe') && duGroupe(s, pid)) || combatants.some((c) => c.id === pid && gagne(c.camp));
}
/** La nuit à régler, au dormeur `pid` (hors de toute rangée, la troupe). */
const nuitDuDormeur = (s: Jeu, pid: IdDeHeros | undefined) => {
  const p = s.pendingRest;
  return p?.phase === 'setup' && (pid === undefined || dormeurDuRepos(s, pid)) ? { p, dormeur: dormeurDuRepos(s, pid) } : null;
};
/** Une valeur du repos, nommée par son axe (`couchage`, `pitance`). */
const duRepos = (v: string, axe: 'couchage' | 'pitance'): ValeurDuReglage => ouverte(v, garanti(libelleDuLitteral(v, axe), v, 'valeur du repos'));

/** Le nom du porteur `id` tel que le groupe le connaît (`nomEnVue`, #4017). */
const nomDuPorteur = (s: Jeu, id: string): string => garanti(nomEnVue(s, id), id, 'porteur du réglage');

/** Le combattant `id` de la bataille, nommé. */
const combattant = (s: Jeu, id: string): ValeurDuReglage => ouverte(id, nomDuPorteur(s, id));

/** Les Activités que compose le héros `h` de l'interlude : celles de son catalogue en ce lieu (`interludeCatalog`), hors
 *  de la préparation de bataille (`menerLActionDeBataille`) et de ce qu'un verbe joue (`seJoueParUnVerbe`) ; d'une bête, celles de son espèce (`activitesDuFamilier`). LDB 23 l.5 ;
 *  VDM 13 l.19-26 */
export const activitesComposables = (
  s: Jeu & Partial<CatalogueDeLaPartie>, h: Combatant, cat: Catalogue = catalogueDu(s),
): ActivityDef[] => (possessionEnJeu(s, h.id)
  ? (entreeDe('species', h.species, cat)?.activitesDuFamilier ?? []).map((id) => garanti(activityById(id, cat), id, 'Activité de l’espèce'))
  : interludeCatalog({ ...s, catalogue: cat }, h))
  .filter((d) => !d.contexts.includes('bataille') && !seJoueParUnVerbe(d));

/** Ce que lit une cible de la composition pour retenir l'Activité composée `def` : elle-même (son Flow),
 *  le héros `h`, la composition `c`, et les ouvrages en cours de l'état `s`. */
type LueDeLaComposition = (def: ActivityDef, h: Combatant, cat: Catalogue, c: CompositionDActivite, s: Jeu) => boolean;
/** Le héros `pid` de l'interlude ouvert, l'Activité qu'il compose et sa composition, quand `lue` la retient. */
const composee = (s: Jeu, pid: IdDeHeros | undefined, lue: LueDeLaComposition, cat: Catalogue) => {
  const c = pid === undefined ? undefined : s.interlude?.perHero[pid]?.composition;
  const h = c && pid !== undefined ? porteurParId({ ...s, catalogue: cat }, pid) : undefined;
  const def = c && activityById(c.activite, cat);
  return h && c && def && lue(def, h, cat, c, s) ? { h, c, def } : null;
};
/** Une Activité du catalogue, hors de ce que l'Artisanat, l'Apprentissage et l'Entraînement composent à part. */
const duCatalogue: LueDeLaComposition = (d) => !fabriqueDuCatalogue(d) && !brasse(d) && !ouvrageDePoseDe(d) && !joue('apprendreLeTalent')(d) && !joue('sEntrainer')(d);
/** L'ouvrage que poursuit la composition `c` (`chantierVise`). */
const chantierDe = (s: Jeu, d: ActivityDef, h: Combatant, cat: Catalogue, c: CompositionDActivite) => chantierVise({ ...s, catalogue: cat }, h, d, c.cibles);
/** L'ouvrage d'Artisanat à engager, la composition n'en poursuivant aucun. LDB 23 l.74 */
const aEngager: LueDeLaComposition = (d, h, cat, c, s) => fabriqueDuCatalogue(d) && !chantierDe(s, d, h, cat, c);
/** La potion à brasser, la composition n'en poursuivant aucune. VDM 75 l.234 */
const aBrasser: LueDeLaComposition = (d, h, cat, c, s) => brasse(d) && !chantierDe(s, d, h, cat, c);
/** La Qualité à poser, gravure ou retouche à engager. DPG 33 l.7 ; LSS 42 l.95 */
const aPoser: LueDeLaComposition = (d, h, cat, c, s) => !!ouvrageDePoseDe(d) && !chantierDe(s, d, h, cat, c);
/** L'artefact que compose ou poursuit l'Artisanat du héros (`creeUnArtefact`). ADE II 21 l.98 */
const enCreation: LueDeLaComposition = (d, h, cat, c, s) => {
  const chantier = fabriqueDuCatalogue(d) ? chantierDe(s, d, h, cat, c) : undefined;
  return fabriqueDuCatalogue(d) && !chantier?.ouvrage.objet?.aConstruire && creeUnArtefact(objetDuChantier(chantier, c), cat);
};
/** L'artefact à commander à des artisans (`commandeDOuvrage`). ADE II 21 l.83 */
const aCommander: LueDeLaComposition = (d) => commandeDOuvrage(d) !== undefined;
/** L'ouvrage à engager ou à commander qui porte un Sort (`porteUnSort`). ADE II 21 l.398 */
const aLier: LueDeLaComposition = (d, h, cat, c, s) => (aEngager(d, h, cat, c, s) || aCommander(d, h, cat, c, s)) && porteUnSort(entreeDe('trappings', c.ouvrage, cat));
/** L'ouvrage à engager, à graver ou à commander qui demande un Groupe (`groupesDeLaComposition`). ADE II 21 l.466 ; DPG 34 l.53 */
const aViser: LueDeLaComposition = (d, h, cat, c, s) => (aEngager(d, h, cat, c, s) || aPoser(d, h, cat, c, s) || aCommander(d, h, cat, c, s)) && groupesDeLaComposition(h, d, c, cat).length > 0;
/** La rune à graver qui retient une phrase (`demandeUnePhrase`). DPG 34 l.271 */
const aDicter: LueDeLaComposition = (d, h, cat, c, s) => aPoser(d, h, cat, c, s) && demandeUnePhrase(d, c, cat);
/** L'artefact en cours du héros, à qui l'Artisanat donne une séance. ADE II 21 l.98 */
const poursuitUnArtefact: LueDeLaComposition = (...lu) => enCreation(...lu) && !aEngager(...lu);
/** L'invention à planifier. CRB 048 l.163 */
const aPlanifier: LueDeLaComposition = joue('planifierLInvention');
/** L'objet que donne le Flow de l'Activité, à spécialiser (`objetASpecialiser`). VDM 75 l.255 */
const aSpecialiser: LueDeLaComposition = (d, _h, cat) => d.flow !== undefined && objetASpecialiser(d.flow, cat) !== undefined;
/** L'objet que donne le Flow de l'Activité, à composer avec ses Atouts (`objetAComposer`). AA 85 l.54 */
const aComposer: LueDeLaComposition = (d) => objetAComposer(d) !== undefined;
/** Celui-là se compose sous un plafond, avec ses Atouts. AA 85 l.54 */
const sousPlafond: LueDeLaComposition = (d) => 'plafond' in (objetAComposer(d) ?? {});
/** Une cible de l'Activité composée : l'Activité que `lue` retient, chacune de `liste` sur son héros, sa valeur et son nom. */
interface CibleDeLaComposition<T> {
  lue: LueDeLaComposition;
  liste: (h: Combatant, def: ActivityDef, s: Jeu, c: CompositionDActivite, cat: Catalogue) => readonly T[];
  valeur: (x: T) => string;
  libelle: (x: T, cat: Catalogue, s: Jeu) => string;
}
/** Les valeurs du choix `axe` de la cible `c`, au héros `pid` qui compose l'Activité qu'elle vise, chacune fermée par son
 *  refus (`refusDeLaValeur`). */
const valeursDeLaCible = <T>(axe: AxeDuBrouillon, c: CibleDeLaComposition<T>) => (s: Jeu, pid: IdDeHeros | undefined, cat: Catalogue): ValeurDuReglage[] => {
  const lu = composee(s, pid, c.lue, cat);
  if (!lu) return [];
  const etat = { ...s, catalogue: cat };
  return c.liste(lu.h, lu.def, s, lu.c, cat).map((x) => {
    const valeur = c.valeur(x);
    return ouverte(valeur, c.libelle(x, cat, s), refusDeLaValeur(etat, lu.h.id, lu.c, axe, valeur));
  });
};
/** Le choix de la cible `cle` de l'Activité composée que retient `lue`, du catalogue par défaut (`duCatalogue`). */
const cibleDuCatalogue = <T>(axe: 'objet' | 'traitPsychologique' | 'discipline', cle: keyof CompositionDActivite['cibles'], c: Omit<CibleDeLaComposition<T>, 'lue'>, lue: LueDeLaComposition = duCatalogue) =>
  reglage('interlude', axe, valeursDeLaCible(axe, { ...c, lue }), (s, pid, cat) => composee(s, pid, lue, cat)?.c.cibles[cle] ?? null);

/** Le Rituel choisi de l'Activité composée qui en accomplit un. VDM 13 l.13 */
const rituelCompose = (def: ActivityDef, c: CompositionDActivite, cat: Catalogue): SpellData | undefined =>
  (joue('accomplirLeRituel')(def) && c.cibles.spellId !== undefined ? entreeDe('spells', c.cibles.spellId, cat) : undefined);

/** Ce que coûte une valeur : des PX, un prix, une Faveur due, ou des points d'Encombrement de la marchandise nommée. */
export type CoutDeLaValeur = { px: number } | { prix: Money } | { faveur: FavorLevel } | { fret: { nom: string; enc: number } };
/** Une cible de l'Activité composée dont une valeur peut coûter : ce que coûte chacune. */
interface CibleACout<T> extends CibleDeLaComposition<T> { cout: (x: T, cat: Catalogue) => CoutDeLaValeur | null }
const aCout = <T>(c: CibleACout<T>): CibleACout<T> => c;
/** Celles des `options` d'un tuteur qui s'offrent à `h` : d'un détenu, ce que la geôle enseigne. DSLF 094 l.9-11 */
const enseignes = <T extends LearnOption | EntrainementOption>(s: Jeu, h: Combatant, options: T[], cat: Catalogue): T[] =>
  (estDetenu(s, h.id) ? options.filter(enseignementDeLaGeole(cat)) : options);
/** LDB 23 l.64-70 */
const TALENT = aCout({ lue: joue('apprendreLeTalent'), liste: (h: Combatant, _activite, s, _c, cat) => enseignes(s, h, learnableTalents(h, cat), cat), valeur: cleDuTalentAApprendre, libelle: (o) => o.label, cout: (o) => ({ px: o.xpCost }) });
/** LDB 23 l.130-134 */
const ENTRAINEMENT = aCout({ lue: joue('sEntrainer'), liste: (h: Combatant, _activite, s, _c, cat) => enseignes(s, h, entrainementOptions(h, cat), cat), valeur: cleDEntrainement, libelle: (o) => o.label, cout: (o) => ({ px: o.xpCost }) });
/** LDB 23 l.72-76 ; ADE3 11 l.19 */
const OUVRAGE = aCout({ lue: aEngager, liste: (h, activite, s, c, cat) => craftCatalog(cat, h.size, { ...c, sort: sortDeLOuvrage(c, cat) }, (id) => materiauxOfferts({ ...s, catalogue: cat }, h, activite, id)).map((o) => ({ ...o, materialsBrass: o.materialsBrass && coutDesMateriaux(s, o.materialsBrass) })), valeur: (o) => o.id, libelle: (o) => o.label, cout: (o) => (o.materialsBrass === null ? null : { prix: fromBrass(o.materialsBrass) }) });
/** Les Possessions qu'un genre d'artefact couvre, au prix de leur commande, aucun tant qu'il y manque un Sort. ADE II 21 l.25-36, l.79 */
const COMMANDE = aCout({
  lue: aCommander,
  liste: (h, def, _s, c, cat) => craftCatalog(cat, h.size).flatMap(({ id, label }) => {
    const t = garanti(entreeDe('trappings', id, cat), id, 'ouvrage');
    if (!seCommandeEnArtefact(t, cat)) return [];
    const prix = prixDeLArtefactCommande(h, def, ouvrageCompose(t, c, cat), cat);
    return prix === undefined && !porteUnSort(t) ? [] : [{ id, label, prix }];
  }),
  valeur: (o) => o.id, libelle: (o) => o.label, cout: (o) => (o.prix === undefined ? null : { prix: fromBrass(o.prix) }),
});
/** DSLF 040 l.11 */
const OBJET_AU_NOIR = aCout({
  lue: aComposer, liste: (_h, def, _s, _c, cat) => objetsAuNoir(objetAComposer(def), cat), valeur: (o) => o.id, libelle: (o) => o.label, cout: (o) => ({ prix: fromBrass(o.prix) }),
});
/** AA 85 l.54 */
const OBJET_COMPOSE = aCout({
  lue: sousPlafond, liste: (h, _activite, _s, c, cat) => craftCatalog(cat, h.size).flatMap((o) => { const compose = objetCompose(h, o.id, c.atouts, cat); return compose ? [{ ...o, compose }] : []; }),
  valeur: (o) => o.id, libelle: (o) => o.label, cout: (o) => ({ prix: { gold: o.compose.prix, silver: 0, brass: 0 } }),
});
/** Les potions qui se brassent, au prix de leurs ingrédients. VDM 75 l.253, l.288 */
const POTION = aCout({
  lue: aBrasser, liste: (h, def, s, c, cat) => potionsABrasser(cat).map(({ id, label }) => ({ id, label, prix: prixDuBrassage({ ...s, catalogue: cat }, h, def, c, id) })),
  valeur: (o) => o.id, libelle: (o) => o.label, cout: (o) => (o.prix ? { prix: fromBrass(o.prix) } : null),
});
/** Les inventions que planifie l'Activité, par la Trapping qu'elles produisent. CRB 048 l.163 */
const INVENTION: CibleDeLaComposition<string> = {
  lue: aPlanifier, liste: (_h, def) => Object.keys(effetDeLActivite(def, 'planifierLInvention')?.recettes ?? {}), valeur: (id) => id,
  libelle: (id, cat) => garanti(entreeDe('trappings', id, cat), id, 'invention').label,
};
/** Les spécialisations de l'objet que donne l'Activité (`ouvragesASpecialiser`), chacune nommée par sa source. VDM 75 l.255 ; CRB 031 l.33-35 */
const SPECIALISATION: CibleDeLaComposition<{ id: string; source: SpecsSource }> = {
  lue: aSpecialiser, liste: (_h, def, _s, _c, cat) => ouvragesASpecialiser(def, cat), valeur: (o) => o.id,
  libelle: (o, cat) => libelleDeSpecSource(o.source, o.id, cat),
};
/** Les structures que bâtit l'Activité (`sortesABatir`), chacune au fret que prend son premier niveau. Lustria 88 l.39-41 */
const BATIMENT = aCout<string>({
  lue: (d) => sortesABatir(d).length > 0, liste: (_h, def) => sortesABatir(def), valeur: (id) => id,
  libelle: (id, cat) => garanti(entreeDe('lieuxServices', id, cat), id, 'structure à bâtir').label,
  cout: (id, cat) => {
    const pris = niveauQuiSuit({}, entreeDe('lieuxServices', id, cat)?.niveaux)?.price.objets?.flatMap((o) => ('cargo' in o ? [o] : []))[0];
    return pris ? { fret: { nom: nomDeLaCargaison(pris.cargo.id, cat), enc: pris.enc } } : null;
  },
});
/** Les sortes de Contact qu'établit l'Activité (`contactsAEtablir`). DSLF 050 l.7-9 */
const CONTACT = aCout<string>({
  lue: (d) => contactsAEtablir(d).length > 0, liste: (_h, def) => contactsAEtablir(def), valeur: (id) => id,
  libelle: (id, cat) => garanti(entreeDe('contacts', id, cat), id, 'Contact à établir').label,
  cout: (id, cat) => ({ prix: fromBrass(coutDuContact(id, cat)) }),
});
/** Les cibles que l'Activité peut désigner (`ciblesDesignables`). LDB 23 l.213, l.238 */
const CIBLE: CibleDeLaComposition<CibleNommee> = {
  lue: (d) => d.designe !== undefined, liste: (h, def, s, _c, cat) => ciblesDesignables({ ...s, catalogue: cat }, h.id, def.designe ?? []),
  valeur: (x) => cleDeLaCible(x.designee), libelle: (x) => x.nom,
};
/** Les héros de l'interlude dont l'Activité change le Statut, et le sens du changement (`viseUnStatut`). DSLF 040 l.37 */
const VISE: CibleDeLaComposition<IdDeHeros> = {
  lue: (d) => viseUnStatut(d), liste: (_h, _activite, s) => herosDeLInterlude(s).filter((h) => !h.dead && s.interlude?.perHero[h.id]).map((h) => h.id), valeur: (id) => id,
  libelle: (id, _cat, s) => nomDuPorteur(s, id),
};
const SENS: CibleDeLaComposition<SensDuStatut> = {
  lue: (d) => viseUnStatut(d), liste: () => ['relever', 'rabaisser'], valeur: (x) => x, libelle: (x) => garanti(libelleDuLitteral(x, 'sens'), x, 'sens du changement de Statut'),
};
/** Le nom d'une identité d'emprunt : son Niveau, sa Carrière et son Statut. */
const nomDeLIdentite = (n: Pick<NiveauDeCarriere, 'label' | 'carriere' | 'statut'>, cat: Catalogue): string =>
  t('valeur.identite', { niveau: n.label, carriere: garanti(entreeDe('careers', n.carriere.id, cat), n.carriere.id, 'carrière').label, statut: libelleDuStatut(n.statut) });
/** Les identités sous lesquelles le héros `pid` peut prendre ses Revenus (`identitesDuTalent`), ou `null`. CRB 021 l.576 */
const identitesAuxRevenus = (s: Jeu, pid: IdDeHeros | undefined, cat: Catalogue) => {
  const lu = composee(s, pid, () => true, cat);
  const niveaux = lu && lu.def.id === activiteDeLEdition(lu.h, 'revenus', cat).id ? identitesDuTalent(lu.h, cat, true) : [];
  return lu && niveaux.length ? { ...lu, niveaux } : null;
};
/** Les identités que l'Activité peut établir (`identitesAEmprunter`). DSLF 040 l.29 */
const IDENTITE = aCout({
  lue: (d) => etablitUneIdentite(d), liste: (h, _activite, _s, _c, cat) => identitesAEmprunter(cat).map((n) => ({ ...n, prix: coutDeLIdentite(h, n.id, cat) })), valeur: (n) => n.id,
  libelle: nomDeLIdentite,
  cout: (n) => ({ prix: fromBrass(n.prix) }),
});
/** Les divinités que choisit la structure bâtie qui lit la Bénédiction (`divinitesABatir`). #6733 */
const DIEU: CibleDeLaComposition<string> = {
  lue: (d) => sortesABatir(d).length > 0,
  liste: (_h, _activite, _s, c, cat) => (c.batiment !== undefined && litLaBenediction(c.batiment, cat) ? divinitesABatir(cat) : []),
  valeur: (id) => id, libelle: (id, cat) => garanti(entreeDe('gods', id, cat), id, 'divinité').label,
};
/** Les Bénédictions de sa divinité que choisit la structure bâtie qui la lit (`benedictionsABatir`). Lustria 86 l.82 ;
 *  #6733 */
const BENEDICTION: CibleDeLaComposition<string> = {
  lue: (d) => sortesABatir(d).length > 0,
  liste: (_h, _activite, _s, c, cat) => (c.batiment !== undefined && litLaBenediction(c.batiment, cat) ? benedictionsABatir(cat, c.dieu) : []),
  valeur: (id) => id, libelle: (id, cat) => garanti(entreeDe('spells', id, cat), id, 'Bénédiction').label,
};
/** Les établissements que l'Activité peut viser (`etablissementsAViser`). Lustria 88 l.27 ; DSLF 061 l.11 */
const ETABLISSEMENT: CibleDeLaComposition<EtablissementVise> = {
  lue: viseUnEtablissement,
  liste: (h, activite, s, _c, cat) => etablissementsAViser({ ...s, catalogue: cat }, h.id, activite),
  valeur: ({ ref }) => cleDuNoeud(ref),
  libelle: ({ service }, cat) => service.label ?? garanti(entreeDe('lieuxServices', service.kind.id, cat), service.kind.id, 'établissement').label,
};
/** Les possessions au choix de l'Activité (`possessionAuChoix`). Lustria 88 l.33 ; ADE3 69 l.7-11 */
const POSSESSION: CibleDeLaComposition<{ id: string; type: 'creature' | 'vehicle' }> = {
  lue: (d) => possessionAuChoix(d) !== undefined, liste: (_h, def) => [...possessionAuChoix(def)?.parmi ?? []], valeur: ({ id }) => id,
  libelle: (ref, cat) => libelleDeLaCible(cibleCodex(ref), cat),
};
/** Les bornes du montant de l'Activité que compose le héros `pid` (`bornesDuMontant`). Lustria 88 l.33, l.76 */
const bornesDeLaComposee = (s: Jeu, pid: IdDeHeros, cat: Catalogue) => {
  const lu = composee(s, pid, () => true, cat);
  return lu && bornesDuMontant({ ...s, catalogue: cat }, pid, lu.def, lu.c);
};
/** Le héros `pid` qui compose une Activité qui finance un niveau à crédit (`niveauAFinancer`), et ce niveau. ADE3 06 l.24 ;
 *  ADE3 08 l.7 */
const financee = (s: Jeu, pid: IdDeHeros | undefined, cat: Catalogue) => {
  const lu = composee(s, pid, (d) => sortesABatir(d).length > 0 || developpeLEntreprise(d), cat);
  const niveau = lu && niveauAFinancer({ ...s, catalogue: cat }, lu.h.id, lu.def, lu.c);
  return lu && niveau ? { ...lu, niveau } : null;
};
/** L'associé dont la composition du héros `pid` règle l'apport : celui qu'elle choisit, sinon le preneur. */
const associeDe = (c: CompositionDActivite, pid: IdDeHeros): IdDeHeros => c.associe ?? pid;
/** Les bornes de l'apport de l'associé de la composition du héros `pid` : de 0 au plus que couvrent sa bourse et le coût
 *  du niveau qu'elle finance. ADE3 06 l.24 */
const bornesDeLApport = (s: Jeu, pid: IdDeHeros, cat: Catalogue) => {
  const lu = financee(s, pid, cat);
  const associe = lu && s.party.find((h) => h.id === associeDe(lu.c, pid));
  return lu && associe ? { min: 0, max: Math.min(lu.niveau.cout, toBrass(bourseOf(associe))) } : null;
};
/** Les Sources de revenu qu'offre la composition du héros `pid` : à ses Revenus (`activiteDeLEdition`), celles de l'Entreprise
 *  qu'il gère, sa carrière en tête (`carriere`) ; quand elle développe son Entreprise, celles dont le niveau suivant relève
 *  une au choix (`sourcesARelever`). ADE3 06 l.40, l.46 ; ADE3 09 l.47 */
const sourcesDeLaComposition = (s: Jeu, pid: IdDeHeros | undefined, cat: Catalogue) => {
  const lu = composee(s, pid, () => true, cat);
  const etat = { ...s, catalogue: cat };
  const ref = lu && entrepriseDuHeros(etat, lu.h.id);
  if (!lu || !ref) return null;
  if (lu.def.id === activiteDeLEdition(lu.h, 'revenus', cat).id) {
    const sources = sourcesDeLEntreprise(etat, ref);
    return sources.length ? { ...lu, sources, carriere: true } : null;
  }
  const aRelever = developpeLEntreprise(lu.def) ? sourcesARelever(etat, ref) : undefined;
  return aRelever ? { ...lu, sources: aRelever.sources, carriere: false } : null;
};
/** Ce que règle un débiteur à la clôture : payer, refuser l'intérêt, renier la dette.
 *  ADE3 07 l.23, l.29 */
const REFUS_DE_LA_DETTE = ['aucun', 'interet', 'dette'] as const;
/** Ce que doit le héros `pid` de l'interlude (`creanceDuHeros`). ADE3 07 l.23 */
const creanceAReglerPar = (s: Jeu, pid: IdDeHeros | undefined) => (pid === undefined || !s.interlude?.perHero[pid] ? undefined : creanceDuHeros(s, pid));
const SORT = aCout({ lue: duCatalogue, liste: (h: Combatant, def: ActivityDef, s, _c, cat) => ciblesDActivite({ ...s, catalogue: cat }, h, def).sorts, valeur: cleDuSortAApprendre, libelle: (x, cat) => refLabel('spells', { id: x.spell.id, ...(x.domaine ? { spec: x.domaine } : {}) }, undefined, cat), cout: (x) => (x.cost === undefined ? null : { px: x.cost }) });
/** Les Sorts que lie l'ouvrage composé (`sortsALier`), ou l'artisan qui le fait (`sortsEnCommande`). ADE II 21 l.398 ; VDM 74 l.21 */
const SORT_LIE: CibleDeLaComposition<EntreeDuDataset<'spells'>> = {
  lue: aLier, liste: (h, def, s, c, cat) => (commandeDOuvrage(def) ? sortsEnCommande(cat) : sortsALier(h, s.party.find((x) => x.id === c.associe), cat)), valeur: (x) => x.id, libelle: (x) => x.label,
};
/** Ce que coûte chaque valeur de la cible `c`, par sa valeur, au héros `pid` qui compose l'Activité qu'elle vise. */
const coutsDe = <T>(c: CibleACout<T>) => (
  s: Jeu & Partial<CatalogueDeLaPartie>, pid: IdDeHeros, cat: Catalogue = catalogueDu(s),
): ReadonlyMap<string, CoutDeLaValeur> => {
  const lu = composee(s, pid, c.lue, cat);
  return new Map(lu ? c.liste(lu.h, lu.def, s, lu.c, cat).flatMap((x) => { const cout = c.cout(x, cat); return cout ? [[c.valeur(x), cout] as const] : []; }) : []);
};
/** Le Groupe que vise un ouvrage, nommé. ADE II 21 l.466 ; DPG 34 l.53, l.295 */
const libelleDuGroupe = (id: IdDeGroupe, cat: Catalogue, s: Jeu): string => libelleDeCible(garanti(ciblePsyLue(id, cat), id, 'Cible à viser'), nomDIndividu(s), cat);
/** Une Qualité que vise un ouvrage, nommée, ouverte sauf `refus`. */
const qualite = (id: string, cat: Catalogue, refus: RaisonDuRefus | null = null): ValeurDuReglage => ouverte(id, garanti(describeQuality({ id }, cat), id, 'qualité d’artisanat').label, refus);
/** Les qualités qu'offre encore l'ouvrage que `lue` retient à la composition `c` du héros `h`. */
interface OffreDeQualites { lue: LueDeLaComposition; offertes: (c: CompositionDActivite, cat: Catalogue, h: Combatant, def: ActivityDef) => readonly string[] }
/** L'Artisanat vise les Atouts, les Défauts, les capacités magiques (`capacitesDeLOuvrage`) et les matières (`matieresDeLObjet`) ; une pose, une des runes
 *  apprises ou un des Atouts, l'objet choisi (`qualitesDePose`) ; une commande, celles que son artisan sait forger (`capacitesACommander`) ; l'objet à composer, les Atouts seuls.
 *  LDB 23 l.93 ; ADE II 21 l.25-36, l.83 ; AA 85 l.54 ; ZI 48 l.11-21, l.55-65 ; DPG 33 l.7 ; LSS 42 l.95 */
const QUALITES_OFFERTES: readonly OffreDeQualites[] = [
  { lue: aEngager, offertes: (c, cat) => { const { atouts, defauts } = qualitesDArtisanat(cat); return [...atouts, ...defauts, ...capacitesDeLOuvrage(c.ouvrage, cat, c.atouts), ...matieresDeLObjet(entreeDe('trappings', c.ouvrage, cat), cat)]; } },
  { lue: aPoser, offertes: (c, cat, h, def) => (c.cibles.itemUid !== undefined && !c.atouts.length ? qualitesDePose(garanti(ouvrageDePoseDe(def), def.id, 'pose'), h, cat) : []) },
  { lue: aCommander, offertes: (c, cat, _h, def) => capacitesACommander(def, c.ouvrage, cat, c.atouts) },
  { lue: sousPlafond, offertes: (_c, cat) => qualitesDArtisanat(cat).atouts },
];
/** Les qualités `lire` de l'ouvrage que compose le héros, parmi celles qu'il offre (`QUALITES_OFFERTES`), et ce qui en ferme une à
 *  l'objet choisi (`refusDeLaQualiteAPoser`) ; une gravure les nomme runes. */
const qualitesDeLOuvrage = (axe: 'ajouterLaQualite' | 'retirerLaQualite', lire: (visees: readonly string[], offertes: readonly string[], cat: Catalogue, refusDe: (id: string) => RaisonDuRefus | null) => readonly ValeurDuReglage[]) => {
  const lue = reglage('interlude', axe, (s, pid, cat) => {
    for (const { lue, offertes } of QUALITES_OFFERTES) {
      const lu = composee(s, pid, lue, cat);
      if (!lu) continue;
      const etat = { ...s, catalogue: cat };
      const objet = ciblesDActivite(etat, lu.h, lu.def).supports.find((i) => i.uid === lu.c.cibles.itemUid);
      return lire([...lu.c.atouts, ...lu.c.defauts], offertes(lu.c, cat, lu.h, lu.def), cat, (id) => (objet ? refusDeLaQualiteAPoser(etat, lu.h, objet, id) : null));
    }
    return [];
  });
  return (s: Jeu, pid: IdDeHeros | undefined, cat: Catalogue): Reglage =>
    (composee(s, pid, (d, ...lu) => ouvrageDeRuneDe(d) !== undefined && aPoser(d, ...lu), cat) ? { ...lue(s, pid, cat), libelle: t(`verbe.interlude.${axe}.rune`) } : lue(s, pid, cat));
};
/** Un ouvrage en cours, nommé, à ses DR. */
const nomDuChantier = (o: OuvrageEnCours, cat: Catalogue): string =>
  (seJoueDUnTest(o) ? nomDeLOuvrage(o, cat) : t('valeur.chantier', { objet: nomDeLOuvrage(o, cat), fait: o.fait, cible: o.cible }));
/** Les options (`lire`) de l'ouvrage à DR fixe, ou du brassage, que commence la composition du héros, chacune à ce qu'elle demande, sous le total
 *  à réunir. LSS 42 l.17-41, l.50-73 ; VDM 21 l.62-84 */
const optionsDeLOuvrage = (axe: 'ajouterLOption' | 'retirerLOption', lire: (o: ReturnType<typeof optionsOffertes>) => readonly OptionOfferte[]) =>
  (s: Jeu, pid: IdDeHeros | undefined, cat: Catalogue): Reglage => {
    const lu = composee(s, pid, (d, h, _cat, c) => travailAOptions(d, cat) !== undefined && !chantierDe(s, d, h, cat, c), cat);
    const o = lu && travailAOptions(lu.def, cat);
    const etat = { ...s, catalogue: cat };
    const offertes = lu && o ? optionsOffertes(etat, lu.h, o, lu.c, brasse(lu.def) ? (v) => refusDuChoixDeBrassage(etat, lu.h, lu.def, lu.c, v.id) : undefined) : undefined;
    const valeurs = lu && o && offertes ? lire(offertes).map(({ cle, groupe, valeur, refus }) => ({
      ...ouverte(cle, t('valeur.optionDOuvrage', { groupe: dataLabel(groupe.label), option: dataLabel(nomDeLOption(o, valeur, cat)) }), refus), detail: texteDeLOption(valeur, cat),
    })) : [];
    return { ...reglage('interlude', axe, () => valeurs)(s, pid, cat), note: offertes && offertes.dr !== null && valeurs.length ? t('valeur.ouvrage.dr', { dr: offertes.dr }) : null };
  };
/** Les compagnies du lieu où le groupe joue `axe`, partir avec elle ou la quitter (`gestesAupresDesCompagnies`). MyEdO/game#7024 */
const aupresDUneCompagnie = (axe: GesteAupresDUneCompagnie['axe']) => reglage('ecranDuLieu', axe, (s) =>
  gestesAupresDesCompagnies(s).flatMap((g) => (g.axe === axe ? [ouverte(g.compagnie, compagnieParId(s, g.compagnie)?.label ?? g.compagnie, g.refus)] : [])));
/** Les gestes d'axe `axe` du groupe sur les rumeurs du lieu, ceux du héros de sa rangée quand il en a une (`gestesDeRumeur`). MyEdO/game#7128 */
const surUneRumeur = (axe: GesteDeRumeur['axe']) => reglage('ecranDuLieu', axe, (s, pid, catalogue) => gestesDeRumeur({ ...s, catalogue })
  .filter((g) => g.axe === axe && g.heros === pid).map((g) => ouverte(g.valeur, compagnieParId(s, g.compagnie)?.label ?? g.compagnie, g.refus)));
/** Les choix du marché de cargaison `fenetre` ouvert : chaque offre, et sur l'achat en composition (`cargaison.ts`) chaque
 *  porteur du groupe fermé par la raison du marché, l'Enc borné par le devis, la conclusion fermée par sa raison ; chaque
 *  lot des porteurs du groupe, sa vente et son bradage fermés par la raison du marché. */
const choixDuMarche = (fenetre: FenetreDuMarche) => {
  // La table de cargaison peut encore se charger quand le registre assemble ces lecteurs.
  const formule = () => FORMULES_DES_MARCHES[fenetre];
  const ouvert = (s: Jeu): boolean => garanti(fenetreDuRegistre(fenetre), fenetre, 'fenêtre de marché').ouverte(s);
  const brouillon = (s: Jeu) => (ouvert(s) ? formule().brouillon(s) : undefined);
  const lots = (s: Jeu, refus: (porteur: string, lot: CargoLot) => RaisonDuRefus | null, cat: Catalogue): ValeurDuReglage[] => (ouvert(s)
    ? bulkCarriers(vueDuMarche(s), cat).flatMap((c) => c.cargo.map((l) => ouverte(l.uid, t('valeur.lot', { lot: nomDeLaCargaison(l.cargoId, cat), enc: l.enc, porteur: c.label }), refus(c.id, l))))
    : []);
  return {
    offre: reglage(fenetre, 'offre', (s) => (ouvert(s) ? formule().offres(s).map((o) => ouverte(o.id, o.label)) : []), (s) => brouillon(s)?.offre ?? null),
    porteur: reglage(fenetre, 'porteur', (s, _pid, cat) => {
      const achat = brouillon(s);
      return achat ? bulkCarriers(vueDuMarche(s), cat).map((c) => ouverte(c.id, t('valeur.porteur', { nom: c.label, libre: carrierFreeEnc(c), capacite: c.capacity }), formule().refusDuPorteur(s, c.id))) : [];
    }, (s) => brouillon(s)?.porteur ?? null),
    // De 1 à la borne du devis.
    encombrement: (s: Jeu, _pid: IdDeRangee | undefined, cat: Catalogue): Reglage => {
      const base = { geste: { verbe: VERBE_DE_CHOIX, fenetre, axe: 'encombrement' as const }, libelle: libelleDuChoix(fenetre, 'encombrement'), note: null };
      const achat = brouillon(s);
      const max = achat ? formule().devis(s, achat.porteur, achat.offre, undefined, cat).max : 0;
      return achat && max >= 1
        ? { ...base, courant: achat.enc, valeurs: null, bornes: { min: 1, max, pas: 1 } }
        : { ...base, courant: null, valeurs: [], bornes: null };
    },
    acheter: reglage(fenetre, 'acheter', (s, _pid, cat) => {
      const achat = brouillon(s);
      return achat ? [ouverte(true, libelleDuChoix(fenetre, 'acheter'), devisDeLAchat(s, formule(), achat, cat).refus)] : [];
    }),
    vendre: reglage(fenetre, 'vendre', (s, _pid, cat) => lots(s, (porteur, lot) => formule().refusDuPorteur(s, porteur) ?? formule().refusDeVente(s, lot, cat), cat)),
    jeter: reglage(fenetre, 'jeter', (s, _pid, cat) => lots(s, (porteur, lot) => formule().refusDuPorteur(s, porteur) ?? formule().refusDeBradage(s, lot, cat), cat)),
  };
};

/** La bataille de masse est-elle à un Round ? */
const enRoundDeBataille = (s: Jeu): boolean => s.massBattle?.phase === 'round';
/** Chaque poste de la bataille (`postesDeBataille`) que `retenu` garde pour le héros `pid` qui se poste
 *  (`herosQuiSePostent`), lu sur les PJ qui y sont postés ; hors de toute rangée, ce qu'il garde pour l'un d'eux. */
const postesDuHeros = (s: Jeu, pid: IdDeHeros | undefined, retenu: (postes: readonly string[], heroId: string) => boolean, cat: Catalogue): ValeurDuReglage[] => {
  const mb = s.massBattle;
  if (!mb) return [];
  const heros = herosQuiSePostent(mb, s.party).map((h) => h.id).filter((id) => pid === undefined || id === pid);
  return postesDeBataille(mb, cat).filter((def) => heros.some((h) => retenu(mb.assignment[def.id] ?? [], h))).map((def) => ouverte(def.id, def.label));
};

/** Les issues du Sauvetage par le Destin dans l'ordre de la fenêtre, chacune offerte par sa source (`fateSaveOptions`) ou
 *  acceptée ; un coup avant ses Dégâts retient d'abord l'acceptation. LDB 17 l.29-32 */
const ISSUES_DU_DESTIN = ['eviter', 'survivre', 'accepter'] as const;

/** Les valeurs ouvertes de chaque choix, table TOTALE sur `ChoixDesFenetres`. */
export const OUVERTS_DU_CHOIX = {
  destin: {
    issue: reglage('destin', 'issue', (s, _pid, cat) => {
      const p = s.pendingFateSave;
      const offertes = p ? fateSaveOptions(p.source, cat) : [];
      return p ? ISSUES_DU_DESTIN.filter((v) => v === 'accepter' || offertes.includes(v)).map((v) => ouverte(v, t(`valeur.issue.${v}`))) : [];
    }, (s) => (s.pendingFateSave?.source === 'avantLesDegats' ? 'accepter' : null)),
  },
  cibleDeMonture: {
    cible: reglage('cibleDeMonture', 'cible', (s) => {
      const nom = DESIGNATIONS.IdDuCoupleMonte.nom(s);
      return DESIGNATIONS.IdDuCoupleMonte.lire(s).map((id) => ouverte(id, garanti(nom(id), id, 'couple monté')));
    }),
  },
  conseil: {
    paie: reglage('conseil', 'paie', (s, _pid, cat) => (s.pendingCouncil?.phase === 'choix'
      ? payChoices(cat).map((choix) => deLaPaie(s, choix, cat))
      : [])),
  },
  relacheATerre: { accorder: reglage('relacheATerre', 'accorder', (s, _pid, cat) => (s.pendingShoreLeave ? [true, false].map((v) => deLaRelache(s, v, cat)) : [])) },
  infirmerie: {
    patient: reglage('infirmerie', 'patient', (s) => {
      const verrou: RaisonDuRefus | null = soinEnCours(s) ? { motif: 'jetFerme', fermeture: 'soinEnCours' } : null;
      return porteursDuGroupe(s).map((h) => ouverte(h.id, nomDuMembre(s, h), verrou ?? refusDuPatient(s, h.id, s.medic ?? {})));
    }, (s) => s.medic?.patientId ?? null),
    acte: reglage('infirmerie', 'acte', (s, _pid, cat) => actesDeSoin(cat).map((a) => ouverte(a, libelleDeLActe(a, cat), refusDeLActeALInfirmerie(s, a))), (s) => acteDeLInfirmerie(s)),
    abandon: reglage('infirmerie', 'abandon', (s) => (s.medic?.surgery ? [ouverte(true, libelleDuChoix('infirmerie', 'abandon'))] : [])),
    plaie: reglage('infirmerie', 'plaie', (s) => plaiesNommees(s).map((p) => ouverte(p.uid, p.libelle)), (s) => soinDeLInfirmerie(s)?.plaie ?? null),
  },
  dialogue: { reponse: reglage('dialogue', 'reponse', (s) => reponsesDuNoeud(s).map((r) => ouverte(r.id, r.label, r.refus ?? (conversationRepond(s) ? null : { motif: 'mainTenue' })))) },
  // EDO 16 l.17 : seuls les héros vivants se désignent.
  designationHeros: {
    heros: reglage('designationHeros', 'heros', (s) => (s.pendingDesignationHeros ? s.party.filter((h) => !h.dead).map((h) => ouverte(h.id, nomDuPorteur(s, h.id))) : [])),
  },
  // MDG 80 l.5 : une Activité par héros, ou aucune ; fermée pour tous (`seaActivityBlocked`), ou pour ce héros seul
  // (`seaActivityRefus`, LDB 09 l.30). Hors de toute rangée, chaque Activité avec ce qui la ferme pour tous.
  activitesEnMer: {
    activite: reglage('activitesEnMer', 'activite', (s, pid, cat) => {
      const hero = pid === undefined ? undefined : herosDeLaSemaine(s, pid);
      if (!s.pendingSeaActivities || activitesDuNavireEnResolution(s.pendingSeaActivities) || (pid !== undefined && !hero)) return [];
      return [ouverte(null, t('valeur.activite.repos')), ...seaActivitiesCatalog(s.pendingSeaActivities.escale, cat).map((def) => ouverte(def.id, def.label, seaActivityBlocked(s, def) ?? (hero && seaActivityRefus(s, hero, def)) ?? null))];
    }, (s, pid) => choixDuHeros(s, pid)?.activityId ?? null),
    investir: quantite('activitesEnMer', 'investir', (s, pid, cat) => (herosDeLaSemaine(s, pid) && activiteChoisie(s, pid, cat)?.resolver === 'opportunityTrade' ? { min: 0, max: plafondDeMiseDOpportunite(s, pid) } : null), (s, pid) => choixDuHeros(s, pid)?.investGold ?? 0),
    cacher: quantite('activitesEnMer', 'cacher', (s, pid, cat) => {
      const hero = herosDeLaSemaine(s, pid);
      return hero && activiteChoisie(s, pid, cat)?.resolver === 'seaChart' ? { min: 0, max: plafondDePlanque(s, hero) } : null;
    }, (s, pid) => choixDuHeros(s, pid)?.stashGold ?? 0),
  },
  // LDB 59 l.43-60
  marchand: {
    ajouterAuPanier: aLEchoppe('ajouterAuPanier', (s, m, cat) => lignesDAchat(s, m, cat).map(({ id, nom, refus }) => ouverte(id, nom, refus))),
    oterDuPanier: reglage('marchand', 'oterDuPanier', (s, _pid, cat) => (s.merchant?.cart ?? []).map((c) => article(c.id, cat))),
    retirerDuPanier: reglage('marchand', 'retirerDuPanier', (s, _pid, cat) => (s.merchant?.cart ?? []).map((c) => article(c.id, cat))),
    viderLePanier: vider('viderLePanier', (m) => m.cart.length > 0),
    ajouterALaVente: objetsALEchoppe('ajouterALaVente', (it, m) => !enVente(m, it.uid), (it, resolveTrapping, visite, cat) => {
      const raison = sellRefusal(it, resolveTrapping, visite, cat);
      return raison && { motif: 'sellRefused', raison };
    }, false),
    retirerDeLaVente: objetsALEchoppe('retirerDeLaVente', (it, m) => enVente(m, it.uid), undefined, true),
    viderLaVente: vider('viderLaVente', (m) => !!m.sellCart?.length),
    baisserLePrix: objetsALEchoppe('baisserLePrix',
      (it, m, resolveTrapping, cat) => sellRefusal(it, resolveTrapping, undefined, cat) === null && baissesDe(m, it) < BAISSES_DE_PRIX_MAX, sellRefusal),
    releverLePrix: objetsALEchoppe('releverLePrix', (it, m) => baissesDe(m, it) > 0),
    repartition: nommeSaValeur('valeur.repartition.achat', reglage('marchand', 'repartition', (s, pid, cat) => {
      const m = s.merchant;
      if (!m || (pid !== undefined && !contexteDAchat(s, m, cat).receveurs.some((h) => h.id === pid))) return [];
      return (m.pendingDistribution ?? []).map((d) => {
        const objet = libelleDeLaRepartition(d, cat), porteur = membreParId(s, d.heroId);
        const receveur = pid === undefined ? undefined : membreParId(s, pid);
        return ouverte(d.uid, porteur ? t('valeur.repartition.pour', { objet, heros: nomDuMembre(s, porteur) }) : objet, receveur && 'item' in d ? refusDEquiperLHomme(s, receveur, [d.item]) : null);
      });
    })),
    destinataire: aLEchoppe('destinataire', (s, m, cat) => [ouverte(null, t('valeur.destinataire.plusTard')), ...destinatairesDesAchats(s, m, cat).map((h) => ouverte(h.id, nomDuMembre(s, h)))], (s) => s.merchant?.destinataire ?? null),
    payeur: aLEchoppe('payeur', (s, m, cat) => {
      const contexte = contexteDAchat(s, m, cat);
      return [ouverte(null, t(contexte.cotisation === undefined ? 'valeur.payeur.groupe' : 'valeur.payeur.compagnie')), ...payeursDuPanier(s, m).map((h) => ouverte(h.id, nomDuMembre(s, h), refusDuPayeur(h, devisDuPanier(m, { ...contexte, payeur: h }, cat).total)))];
    }, (s) => s.merchant?.payeur ?? null),
    beneficiaireDuRabais: aLEchoppe('beneficiaireDuRabais', (s, m) => {
      const titulaires = titulairesDuRabaisDIntermede(s, m);
      return titulaires.length
        ? [ouverte(null, t('valeur.rabais.aucun')), ...titulaires.map((h) => ouverte(h.id, nomDuMembre(s, h)))]
        : [];
    }, (s) => s.merchant?.selectionRabais?.beneficiaireId ?? null),
    articleAuRabais: aLEchoppe('articleAuRabais', (s, m, cat) => {
      const articles = articlesAuRabaisDIntermede(s, m, cat);
      return articles.length ? [ouverte(null, t('valeur.rabais.aucun')), ...articles.map((id) => article(id, cat))] : [];
    }, (s) => s.merchant?.selectionRabais?.articleId ?? null),
    jugerLeDressage: aLEchoppe('jugerLeDressage', (s, m, cat) => betesDuRayon(m, cat).map((id) => ({ ...article(id, cat), refus: refusDeJugerLeDressage(s, m, id, cat) }))),
    payer: aLEchoppe('payer', (s, m, cat) => [ouverte(true, libelleDuChoix('marchand', 'payer'), devisDuPanier(m, contexteDAchat(s, m, cat), cat).refus)]),
    vendre: aLEchoppe('vendre', (s, m, cat) => [ouverte(true, libelleDuChoix('marchand', 'vendre'), devisDeVente(m, s, objetDuNarratif(s.campaignNarratif, cat), cat).refus)]),
    refuser: aLEchoppe('refuser', (_s, m) => MODES_DE_MARCHE.map((mode) => duMarche(mode, refusDeRefusDuMarche(m, mode)))),
    marchander: aLEchoppe('marchander', (s, m, cat) => MODES_DE_MARCHE.map((mode) => duMarche(mode, refusDeMarchandage(s, m, mode, cat)))),
    chercher: aLEchoppe('chercher', (s, m, cat) => [ouverte(true, libelleDuChoix('marchand', 'chercher'), refusDeRecherche(s, m, cat))]),
    reparer: aLEchoppe('reparer', (s, m, cat) => {
      const resolveTrapping = objetDuNarratif(s.campaignNarratif, cat);
      return objetsAReparer(s, m, resolveTrapping, cat).map(({ cle, item, hero, pour, aRabais, refus }) => ouverte(cle, t(
        pour ? 'mf.ajuster' : aRabais ? 'mf.rafistoler' : refus?.motif === 'irreparable' ? 'mf.irreparable' : 'mf.reparer',
        { objet: item.label, qui: nomDuMembre(s, hero), prix: formatMoney(coutDeReparation(s, item, resolveTrapping, cat, pour, aRabais)) },
      ), refus));
    }),
    // LDB 59 l.64-76
    trocCeder: aLEchoppe('trocCeder', (s, m, cat) => optionsDeTroc(s, m, objetDuNarratif(s.campaignNarratif, cat), cat).map((o) => {
      const hero = garanti(membreParId(s, o.heroId), o.heroId, 'héros cédant');
      return ouverte(exemplaireCede(hero, o.article, s, cat), `${nomEtNombre({ nom: o.label, nombre: o.count })} (${nomDuMembre(s, hero)})`, o.refus);
    }), (s: Jeu & Partial<CatalogueDeLaPartie>) => {
      const cede = s.merchant?.troc?.cede;
      const hero = cede && membreParId(s, cede.heroId);
      return hero && cede ? exemplaireCede(hero, cede.article, s, catalogueDu(s)) : null;
    }),
    trocRecevoir: aLEchoppe('trocRecevoir', (s, m, cat) => m.stock.filter((l) => l.qty > 0)
      .map((l) => ({ ...article(l.id, cat), refus: refusDuBienDeTroc(ficheDeLArticle(l.id, cat), { s, m }, cat) })), (s) => s.merchant?.troc?.recu ?? null),
    // Les exemplaires acquis : de 1 au stock de l'article choisi.
    trocQuantite: (s): Reglage => {
      const base = { geste: { verbe: VERBE_DE_CHOIX, fenetre: 'marchand' as const, axe: 'trocQuantite' as const }, libelle: libelleDuChoix('marchand', 'trocQuantite'), note: null };
      const troc = s.merchant?.troc;
      const stock = troc?.recu ? s.merchant?.stock.find((l) => l.id === troc.recu)?.qty ?? 0 : 0;
      return troc && stock > 0
        ? { ...base, courant: troc.quantite, valeurs: null, bornes: { min: 1, max: stock, pas: 1 } }
        : { ...base, courant: null, valeurs: [], bornes: null };
    },
    troquer: aLEchoppe('troquer', (s, m, cat) => {
      const demande = demandeDuTroc(m);
      return demande ? [ouverte(true, libelleDuChoix('marchand', 'troquer'), devisDeTroc(m, s, demande, objetDuNarratif(s.campaignNarratif, cat), cat).refus)] : [];
    }),
    // ADE II 21 l.79-85
    pieceOuvrage: aLEchoppe('pieceOuvrage', (s, m, cat) => {
      const ouvrages = ouvragesALEchoppe(s, m, cat);
      return ouvrages.length ? [ouverte(null, t('valeur.piece.autre')), ...ouvrages.map(({ trapping }) => ouverte(trapping.id, trapping.label))] : [];
    }, (s) => s.merchant?.piece?.ouvrage ?? null),
    pieceCapacite: aLEchoppe('pieceCapacite', (s, m, cat) => {
      const lu = pieceEnCours(s, m, cat);
      if (!lu) return [];
      const { ouvrage, atouts } = lu.composition;
      return ouvrage === undefined ? [] : capacitesACommander(lu.def, ouvrage, cat).map((id) => qualite(id, cat, atouts.includes(id) ? null : refusDeLaCapacite(ouvrage, id, cat, atouts)));
    }),
    pieceSort: aLEchoppe('pieceSort', (s, m, cat) => (porteUnSort(entreeDe('trappings', pieceEnCours(s, m, cat)?.composition.ouvrage, cat)) ? sortsEnCommande(cat).map((x) => ouverte(x.id, x.label)) : []), (s) => s.merchant?.piece?.cibles.spellId ?? null),
    pieceGroupe: aLEchoppe('pieceGroupe', (s, m, cat) => groupesAViser(pieceEnCours(s, m, cat)?.composition.ouvrage, cat).map((id) => ouverte(id, libelleDuGroupe(id, cat, s))), (s) => s.merchant?.piece?.cibles.groupId ?? null),
    commanderLaPiece: aLEchoppe('commanderLaPiece', (s, m, cat) => {
      const refus = refusDeLaPiece(s, m, cat);
      return refus === undefined ? [] : [ouverte(true, libelleDuChoix('marchand', 'commanderLaPiece'), refus)];
    }),
  },
  butin: { ligne: reglage('butin', 'ligne', (s, pid) => (duGroupe(s, pid) ? (s.pendingLoot?.gear ?? []).map((g) => ouverte(g.uid, g.label, refusDuButin(s, pid))) : [])) },
  // ZI 41-50
  victoire: {
    ligne: reglage('victoire', 'ligne', (s, pid) => (estDesVainqueurs(s, pid) ? (s.pendingVictory?.gear ?? []).map((g) => ouverte(g.uid, g.label, refusDuButin(s, pid))) : [])),
    depecer: reglage('victoire', 'depecer', (s, _pid, cat) => {
      const nom = DESIGNATIONS.IdDeCreatureADepecer.nom(s);
      return creaturesDeLaRecolte(s, cat).map((id) => ouverte(id, garanti(nom(id), id, 'créature à dépecer'), refusDeDepecer(s, id)));
    }),
  },
  // LDB 66
  repos: {
    couchage: reglage('repos', 'couchage', (s, pid) => {
      const nuit = nuitDuDormeur(s, pid);
      return nuit ? couchagesDeLaNuit(nuit.p, s.party, pid).map((c) => ouverte(c.id, c.libelle, c.refus)) : [];
    }, (s, pid) => (pid === undefined ? null : s.pendingRest?.perHero[pid]?.lodging ?? null)),
    pitance: reglage('repos', 'pitance', (s, pid, cat) => {
      const nuit = nuitDuDormeur(s, pid);
      return nuit ? (nuit.dormeur ? foodOptions(s, nuit.p, s.party, cat) : nourrituresDeTroupe(nuit.p)).map((v) => duRepos(v, 'pitance')) : [];
    }, (s, pid) => (pid === undefined ? null : s.pendingRest?.perHero[pid]?.food ?? null)),
  },
  // LDB 17 l.25, LDB 11 l.97-103
  debutDuRound: {
    promouvoir: reglage('debutDuRound', 'promouvoir', (s) => actFirstIds(s).map((id) => combattant(s, id))),
    agirApres: reglage('debutDuRound', 'agirApres', (s) => actAfterIds(s).map((id) => combattant(s, id)), precedentDuPlace),
    viser: reglage('debutDuRound', 'viser', (s, _pid, cat) => {
      if (s.preemptAiming) return [ouverte(null, t('valeur.viser.aucun', { nom: nomDuPorteur(s, s.preemptAiming) }))];
      const declares = s.battle?.tirsRapides ?? [];
      return preemptShooterIds(() => ({ ...s, catalogue: cat })).map((id) => ({ ...combattant(s, id), ...(declares.some((x) => x.id === id) ? { detail: t('valeur.viser.declare') } : {}) }));
    }),
  },
  // LDB 23 l.5 : chaque héros compose son Activité, puis la pratique.
  interlude: {
    activite: reglage('interlude', 'activite', (s, pid, cat) => {
      const h = pid === undefined || !s.interlude?.perHero[pid] ? undefined : porteurParId({ ...s, catalogue: cat }, pid);
      return h && !h.dead ? activitesComposables(s, h, cat).map((def) => ouverte(def.id, def.label, refusDeLaComposition({ ...s, catalogue: cat }, h.id, brouillonDe(undefined, def.id), false))) : [];
    }, (s, pid) => (pid === undefined ? null : s.interlude?.perHero[pid]?.composition?.activite ?? null)),
    // LDB 23 l.64-70
    talent: reglage('interlude', 'talent', valeursDeLaCible('talent', TALENT), (s, pid, cat) => composee(s, pid, TALENT.lue, cat)?.c.cibles.talentId ?? null),
    // LDB 23 l.130-134
    entrainement: reglage('interlude', 'entrainement', valeursDeLaCible('entrainement', ENTRAINEMENT), (s, pid, cat) => composee(s, pid, ENTRAINEMENT.lue, cat)?.c.entrainement ?? null),
    // LDB 23 l.72-76 ; CRB 048 l.163 ; VDM 75 l.255 ; AA 85 l.54
    ouvrage: reglage('interlude', 'ouvrage', (s, pid, cat) => [
      ...valeursDeLaCible('ouvrage', OUVRAGE)(s, pid, cat), ...valeursDeLaCible('ouvrage', COMMANDE)(s, pid, cat), ...valeursDeLaCible('ouvrage', INVENTION)(s, pid, cat), ...valeursDeLaCible('ouvrage', SPECIALISATION)(s, pid, cat),
      ...valeursDeLaCible('ouvrage', OBJET_COMPOSE)(s, pid, cat), ...valeursDeLaCible('ouvrage', OBJET_AU_NOIR)(s, pid, cat), ...valeursDeLaCible('ouvrage', POTION)(s, pid, cat),
    ],
      (s, pid, cat) => composee(s, pid, (...lu) => [aEngager, aBrasser, aCommander, aPlanifier, aSpecialiser, aComposer].some((lue) => lue(...lu)), cat)?.c.ouvrage ?? null),
    ajouterLaQualite: qualitesDeLOuvrage('ajouterLaQualite', (visees, offertes, cat, refusDe) =>
      offertes.filter((q) => !visees.includes(q) || entreeDe('qualities', q, cat)?.capabilities?.repetable).map((q) => qualite(q, cat, refusDe(q)))),
    retirerLaQualite: qualitesDeLOuvrage('retirerLaQualite', (visees, _offertes, cat) => [...new Set(visees)].map((q) => {
      const v = qualite(q, cat), n = visees.filter((x) => x === q).length;
      return n > 1 ? { ...v, libelle: t('valeur.objet.pile', { objet: v.libelle, n }) } : v;
    })),
    // LDB 23 l.100 ; CRB 048 l.127 ; LSS 42 l.15
    chantier: reglage('interlude', 'chantier', (s, pid, cat) => {
      const lu = composee(s, pid, (d) => d.ouvrage !== undefined, cat);
      const etat = { ...s, catalogue: cat };
      const ouverts = lu ? chantiersDe(etat, lu.h, lu.def) : [];
      const occupe = lu && ouvrageFixeDe(lu.def)?.surPlace && ouverts.some(({ proprietaire }) => proprietaire.id === lu.h.id);
      return lu && ouverts.length
        ? [...ouverts.map(({ ouvrage }) => ({ valeur: ouvrage.uid, libelle: nomDuChantier(ouvrage, cat) })), ...(occupe ? [] : [{ valeur: NOUVEAU_CHANTIER, libelle: t('valeur.chantier.nouveau') }])]
          .map(({ valeur, libelle }) => ouverte(valeur, libelle, refusDeLaValeur(etat, lu.h.id, lu.c, 'chantier', valeur)))
        : [];
    }, (s, pid, cat) => {
      const lu = composee(s, pid, (d) => d.ouvrage !== undefined, cat);
      return lu && chantiersDe({ ...s, catalogue: cat }, lu.h, lu.def).length ? chantierDe(s, lu.def, lu.h, cat, lu.c)?.ouvrage.uid ?? NOUVEAU_CHANTIER : null;
    }),
    // LDB 23 l.100
    abandonner: reglage('interlude', 'abandonner', (s, pid, cat) => {
      const lu = composee(s, pid, (d) => d.ouvrage !== undefined, cat);
      return lu ? ouvragesPoursuivis(lu.h, lu.def).map((o) => ouverte(o.uid, nomDuChantier(o, cat), refusDAbandonner(s, lu.h.id, o.uid))) : [];
    }),
    // LSS 42 l.17-41, l.50-73
    ajouterLOption: optionsDeLOuvrage('ajouterLOption', (offertes) => offertes.aPrendre),
    retirerLOption: optionsDeLOuvrage('retirerLOption', (offertes) => offertes.aQuitter),
    objet: cibleDuCatalogue('objet', 'itemUid', { liste: (h, def, s, _c, cat) => {
      const { armes, artefacts, aEcouler, supports, armures } = ciblesDActivite({ ...s, catalogue: cat }, h, def);
      return [...[...armes, ...artefacts, ...aEcouler, ...supports].map((item) => ({ cle: item.uid, item, pour: undefined })), ...armures];
    }, valeur: (x) => x.cle, libelle: ({ item, pour }) => {
      if (pour) return t('ajustement.titre', { objet: item.label });
      return unitesDeLObjet(item) > 1 ? t('valeur.objet.pile', { objet: item.label, n: unitesDeLObjet(item) }) : item.label;
    } }, (...lu) => duCatalogue(...lu) || aPoser(...lu)),
    sort: reglage('interlude', 'sort', (s, pid, cat) => [...valeursDeLaCible('sort', SORT)(s, pid, cat), ...valeursDeLaCible('sort', SORT_LIE)(s, pid, cat)],
      (s, pid, cat) => composee(s, pid, (...lu) => duCatalogue(...lu) || aLier(...lu), cat)?.c.cibles.spellId ?? null),
    // ADE II 21 l.466 ; DPG 34 l.53, l.289, l.295
    groupe: reglage('interlude', 'groupe', valeursDeLaCible('groupe', {
      lue: aViser, liste: (h, def, _s, c, cat) => groupesDeLaComposition(h, def, c, cat).map((id) => ({ id, rune: ouvrageDeRuneDe(def) && c.atouts[0] })), valeur: ({ id }) => id,
      libelle: ({ id, rune }, cat, s) => (rune && !ciblePsyLue(id, cat) ? specLabel('qualities', rune, id, cat) : libelleDuGroupe(id, cat, s)),
    }), (s, pid, cat) => composee(s, pid, aViser, cat)?.c.cibles.groupId ?? null),
    // DPG 34 l.271
    phrase: (s, pid, cat): Reglage => {
      const base = reglage('interlude', 'phrase', () => [])(s, pid, cat);
      const lu = composee(s, pid, aDicter, cat);
      return lu ? { ...base, courant: lu.c.phrase ?? null, valeurs: null, texteLibre: true } : base;
    },
    traitPsychologique: cibleDuCatalogue('traitPsychologique', 'traitPsy', {
      liste: (h, def, s, _c, cat) => ciblesDActivite({ ...s, catalogue: cat }, h, def).traitsPsy,
      valeur: (x) => x.cle, libelle: (x, cat) => libelleDePsy(x.trait.type, x.trait.cible, undefined, cat),
    }),
    // LDB 23 l.128 ; ADE3 70 l.17 ; VDM 13 l.19
    animal: (s, pid, cat) => {
      const lu = composee(s, pid, duCatalogue, cat);
      const rituel = lu && rituelCompose(lu.def, lu.c, cat);
      const auFamilier = lu && opsDeReussite(lu.def)?.some((o) => o.op === 'activiteOfferte' && o.auFamilier);
      const lue = reglage('interlude', 'animal', valeursDeLaCible('animal', {
        lue: duCatalogue, valeur: (bete: Possession) => bete.uid, libelle: possessionLabel,
        liste: (h, def) => {
          if (joue('dresserLaBete')(def)) return ciblesDeDressage(s, h, def).map((x) => x.bete);
          if (auFamilier) return animauxDuHeros({ ...s, catalogue: cat }, h, { auFamilier: true });
          return rituel ? betesDuRituel({ ...s, catalogue: cat }, h, rituel).map((x) => x.bete) : [];
        },
      }), () => {
        if (!lu || !rituel?.ritual?.beteEnHarmonie || lu.c.cibles.animalUid) return lu?.c.cibles.animalUid ?? null;
        const visee = cibleDuRituel({ ...s, catalogue: cat }, lu.h, rituel);
        return 'cible' in visee ? visee.cible.id : null;
      })(s, pid, cat);
      return auFamilier ? { ...lue, libelle: t('verbe.interlude.animal.familier') } : lue;
    },
    discipline: cibleDuCatalogue('discipline', 'disciplineId', {
      liste: (h, def, s, c) => (joue('dresserLaBete')(def)
        ? ciblesDeDressage(s, h, def).find((x) => x.bete.uid === c.cibles.animalUid)?.disciplines ?? [] : []),
      valeur: (d) => d.id, libelle: (d) => d.label,
    }),
    // Lustria 88 l.39-41
    batiment: reglage('interlude', 'batiment', valeursDeLaCible('batiment', BATIMENT), (s, pid, cat) => composee(s, pid, BATIMENT.lue, cat)?.c.batiment ?? null),
    // DSLF 050 l.7-9
    contact: reglage('interlude', 'contact', valeursDeLaCible('contact', CONTACT), (s, pid, cat) => composee(s, pid, CONTACT.lue, cat)?.c.contact ?? null),
    // LDB 23 l.213, l.238
    cible: reglage('interlude', 'cible', valeursDeLaCible('cible', CIBLE), (s, pid, cat) => composee(s, pid, CIBLE.lue, cat)?.c.cibles.cible ?? null),
    // DSLF 040 l.37
    vise: reglage('interlude', 'vise', valeursDeLaCible('vise', VISE), (s, pid, cat) => composee(s, pid, VISE.lue, cat)?.c.vise ?? null),
    sens: reglage('interlude', 'sens', valeursDeLaCible('sens', SENS), (s, pid, cat) => composee(s, pid, SENS.lue, cat)?.c.sens ?? null),
    // DSLF 040 l.29 ; CRB 021 l.576
    identite: reglage('interlude', 'identite', (s, pid, cat) => {
      const lu = identitesAuxRevenus(s, pid, cat);
      if (!lu) return valeursDeLaCible('identite', IDENTITE)(s, pid, cat);
      const etat = { ...s, catalogue: cat };
      const { identite: _, ...cibles } = lu.c.cibles;
      return [
        ouverte(null, t('valeur.identite.sienne'), refusDeLaComposition(etat, lu.h.id, { ...lu.c, cibles }, false)),
        ...lu.niveaux.map((n) => ouverte(n.id, nomDeLIdentite(n, cat), refusDeLaValeur(etat, lu.h.id, lu.c, 'identite', n.id))),
      ];
    }, (s, pid, cat) => composee(s, pid, () => true, cat)?.c.cibles.identite ?? null),
    // CRB 021 l.149, l.236, l.576
    parTalent: reglage('interlude', 'parTalent', (s, pid, cat) => {
      const lu = composee(s, pid, () => true, cat);
      const etat = { ...s, catalogue: cat };
      const talents = lu ? talentsAuRecours(etat, lu.h, lu.def, lu.c) : [];
      if (!lu || !talents.length) return [];
      const { parTalent: _, ...cibles } = lu.c.cibles;
      return [
        ouverte(null, t('valeur.parTalent.aucun'), refusDeLaComposition(etat, lu.h.id, { ...lu.c, cibles }, false)),
        ...talents.map((id) => ouverte(id, refLabel('talents', { id }, undefined, cat), refusDeLaValeur(etat, lu.h.id, lu.c, 'parTalent', id))),
      ];
    }, (s, pid, cat) => composee(s, pid, () => true, cat)?.c.cibles.parTalent ?? null),
    // #6733
    dieu: reglage('interlude', 'dieu', valeursDeLaCible('dieu', DIEU), (s, pid, cat) => composee(s, pid, DIEU.lue, cat)?.c.dieu ?? null),
    // Lustria 86 l.82
    benediction: reglage('interlude', 'benediction', valeursDeLaCible('benediction', BENEDICTION), (s, pid, cat) => composee(s, pid, BENEDICTION.lue, cat)?.c.benediction ?? null),
    // Lustria 88 l.27
    etablissement: reglage('interlude', 'etablissement', valeursDeLaCible('etablissement', ETABLISSEMENT), (s, pid, cat) => composee(s, pid, ETABLISSEMENT.lue, cat)?.c.etablissement ?? null),
    // Lustria 88 l.33
    possession: reglage('interlude', 'possession', valeursDeLaCible('possession', POSSESSION), (s, pid, cat) => composee(s, pid, POSSESSION.lue, cat)?.c.possession ?? null),
    // Lustria 88 l.33, l.76
    montant: quantite('interlude', 'montant', (s, pid, cat) => bornesDeLaComposee(s, pid, cat) ?? null,
      (s, pid, cat) => composee(s, pid, () => true, cat)?.c.montant ?? bornesDeLaComposee(s, pid, cat)?.min ?? 0),
    // ADE3 06 l.22, l.24 ; ADE3 08 l.7 ; ADE II 21 l.98
    associe: reglage('interlude', 'associe', (s, pid, cat) => {
      const lu = financee(s, pid, cat) ?? composee(s, pid, enCreation, cat);
      const etat = { ...s, catalogue: cat };
      return lu ? s.party.filter((h) => !h.dead && s.interlude?.perHero[h.id]).map((h) => ouverte(h.id, nomDuPorteur(s, h.id), refusDeLaValeur(etat, lu.h.id, lu.c, 'associe', h.id))) : [];
    }, (s, pid, cat) => { const lu = financee(s, pid, cat) ?? composee(s, pid, enCreation, cat); return lu && pid !== undefined ? associeDe(lu.c, pid) : null; }),
    // ADE II 21 l.98 ; ZI 41-50
    ingredient: reglage('interlude', 'ingredient', (s, pid, cat) => {
      const lu = composee(s, pid, poursuitUnArtefact, cat);
      if (!lu) return [];
      const etat = { ...s, catalogue: cat };
      const { ingredient: _, ...sansIngredient } = lu.c;
      const offerts = ingredientsDeLaSeance(lu.h, cat);
      return offerts.length || lu.c.ingredient !== undefined ? [
        ouverte(null, t('valeur.ingredient.aucun'), refusDeLaComposition(etat, lu.h.id, sansIngredient, false)),
        ...offerts.map((piece) => ouverte(piece.uid, t('valeur.ingredient', { piece: itemLabel(piece, cat), unites: unitesDeLObjet(piece), difficulte: libelleDeDifficulte(difficulteDuSavoir(lu.h, piece.uid, cat), coeurDeLaPartie(cat)) }), refusDeLaValeur(etat, lu.h.id, lu.c, 'ingredient', piece.uid))),
      ] : [];
    }, (s, pid, cat) => composee(s, pid, poursuitUnArtefact, cat)?.c.ingredient ?? null),
    apport: quantite('interlude', 'apport', bornesDeLApport, (s, pid, cat) => { const lu = financee(s, pid, cat); return lu?.c.apports?.[associeDe(lu.c, pid)] ?? 0; }),
    creancier: reglage('interlude', 'creancier', (s, pid, cat) => {
      const lu = financee(s, pid, cat);
      const etat = { ...s, catalogue: cat };
      return lu ? lu.niveau.creanciers.map((nom) => ouverte(nom, nom, refusDeLaValeur(etat, lu.h.id, lu.c, 'creancier', nom))) : [];
    }, (s, pid, cat) => financee(s, pid, cat)?.c.creancier ?? null),
    // ADE3 11 l.19
    competence: reglage('interlude', 'competence', (s, pid, cat) => {
      const lu = financee(s, pid, cat);
      const etat = { ...s, catalogue: cat };
      return lu ? competencesDeLAtelier(lu.niveau.atelier, cat).map((x) => {
        const cle = refKey(x.id, x.spec);
        return ouverte(cle, refLabel('skills', x, undefined, cat), refusDeLaValeur(etat, lu.h.id, lu.c, 'competence', cle));
      }) : [];
    }, (s, pid, cat) => financee(s, pid, cat)?.c.competence ?? null),
    // ADE3 07 l.23, l.29
    refus: reglage('interlude', 'refus', (s, pid) => (creanceAReglerPar(s, pid) ? REFUS_DE_LA_DETTE.map((v) => ouverte(v, garanti(libelleDuLitteral(v, 'refus'), v, 'refus de la dette'))) : []),
      (s, pid) => { const c = creanceAReglerPar(s, pid); return c ? c.refus ?? 'aucun' : null; }),
    // ADE3 06 l.40, l.46 ; ADE3 09 l.47
    source: reglage('interlude', 'source', (s, pid, cat) => {
      const lu = sourcesDeLaComposition(s, pid, cat);
      if (!lu) return [];
      const etat = { ...s, catalogue: cat };
      const { sourceId: _, ...cibles } = lu.c.cibles;
      return [
        ...(lu.carriere ? [ouverte(null, t('valeur.source.carriere'), refusDeLaComposition(etat, lu.h.id, { ...lu.c, cibles }, false))] : []),
        ...lu.sources.map((x) => ouverte(x.id, x.label, refusDeLaValeur(etat, lu.h.id, lu.c, 'source', x.id))),
      ];
    }, (s, pid, cat) => sourcesDeLaComposition(s, pid, cat)?.c.cibles.sourceId ?? null),
    pratiquer: reglage('interlude', 'pratiquer', (s, pid, cat) => {
      const lu = composee(s, pid, () => true, cat);
      return lu ? [ouverte(true, libelleDuChoix('interlude', 'pratiquer'), refusDeLaComposition({ ...s, catalogue: cat }, lu.h.id, lu.c))] : [];
    }),
  },
  // ADE II 28 l.25, ADE II 29 l.7-15, l.200 : la Scène et le Test spectaculaire au Round ; les postes en préparation aussi.
  batailleDeMasse: {
    scene: reglage('batailleDeMasse', 'scene', (s, _pid, cat) => {
      if (!enRoundDeBataille(s)) return [];
      return s.massBattle!.situation.map((id) => ouverte(id, garanti(battleSceneById(id, cat), id, 'Scène de bataille').label, refusDeSceneDeBataille(s, id, cat)));
    }),
    engager: reglage('batailleDeMasse', 'engager', (s) => (enRoundDeBataille(s) ? [ouverte(true, libelleDuChoix('batailleDeMasse', 'engager'), refusDeMelee(s))] : [])),
    rallier: reglage('batailleDeMasse', 'rallier', (s) => (s.massBattle ? [ouverte(true, libelleDuChoix('batailleDeMasse', 'rallier'), refusDeRassemblement(s))] : [])),
    ajouterAuPoste: reglage('batailleDeMasse', 'ajouterAuPoste', (s, pid, cat) => postesDuHeros(s, pid, (postes, h) => !postes.includes(h), cat)),
    retirerDuPoste: reglage('batailleDeMasse', 'retirerDuPoste', (s, pid, cat) => postesDuHeros(s, pid, (postes, h) => postes.includes(h), cat)),
    alea: reglage('batailleDeMasse', 'alea', (s, _pid, cat) => {
      const de = deDAleaDeBataille(cat);
      if (!s.massBattle || !de) return [];
      const refus = refusDAlea(s, cat);
      return [
        ouverte(null, t('mbf.tirerAlea', { die: formatDice(de) }), refus),
        ...collectionDuCatalogue('massBattleHazards', cat).map((h) => ouverte(h.id, h.label, refus)),
      ];
    }),
  },
  // MDG 81 l.13-92, MSRC 40 l.126-156
  port: choixDuMarche('port'),
  marcheDeTerre: choixDuMarche('marcheDeTerre'),
  preparatifs: {
    acheter: reglage('preparatifs', 'acheter', (s, _pid, cat) => {
      const achetables = preparatifsAAcheter({ ...s, catalogue: cat });
      return achetables.length ? [...achetables.map((p) => ouverte(p.id, p.objets[0])), ouverte(TOUT, garanti(libelleDuLitteral(TOUT), TOUT, 'libellé du tout'))] : [];
    }),
    mode: reglage('preparatifs', 'mode', (s, _pid, cat) => modesDuDepart({ ...s, catalogue: cat }).map((m) => ouverte(m.id, m.mode.nom, m.refus)), (s, _pid, cat) => modeChoisi({ ...s, catalogue: cat })?.id ?? null),
    poste: reglage('preparatifs', 'poste', (s, _pid, cat) => [
      ouverte(null, garanti(libelleDuLitteral(null), 'aucun', 'libellé d’aucun')), ...postesARecruter({ ...s, catalogue: cat }).map((p) => ouverte(p.id, p.nom)),
    ], (s) => s.preparation?.poste ?? null),
    engager: reglage('preparatifs', 'engager', (s, _pid, cat) => candidatsDuDepart({ ...s, catalogue: cat }).map((c) => ouverte(c.id, c.heros.label, c.refus))),
    paie: reglage('preparatifs', 'paie', (s, _pid, cat) => {
      const affiche = afficheDuDepart({ ...s, catalogue: cat });
      return affiche && !affiche.posee ? affiche.offres.map((g) => ouverte(g, formatMoney(fromBrass(g)))) : [];
    }, (s, _pid, cat) => afficheDuDepart({ ...s, catalogue: cat })?.gages ?? null),
    epingler: reglage('preparatifs', 'epingler', ouiNon((s) => s.preparation?.poste !== undefined), (s, _pid, cat) => afficheDuDepart({ ...s, catalogue: cat })?.posee ?? null),
    epargne: (s): Reglage => ({
      geste: { verbe: VERBE_DE_CHOIX, fenetre: 'preparatifs', axe: 'epargne' },
      libelle: libelleDuChoix('preparatifs', 'epargne'), courant: epargneDuGroupe(s), valeurs: null, bornes: bornesDeLEpargne(s), note: null,
    }),
  },
  ecranDuLieu: {
    entrer: reglage('ecranDuLieu', 'entrer', (s) => entreesDuLieu(s).map((p) => ouverte(p.id, p.label, refusDEntrerAuPoint(s, p)))),
    jouer: reglage('ecranDuLieu', 'jouer', (s) => s.compagnies.filter((c) => c.id !== s.compagnieDuGroupe && !c.cachee).map((c) => ouverte(c.id, c.label, refusDeJouerLaCompagnie(s, c.id)))),
    rejoindre: aupresDUneCompagnie('rejoindre'),
    engager: reglage('ecranDuLieu', 'engager', (s, _pid, cat) => affichesLues({ ...s, catalogue: cat }).map(({ id, compagnie, refus }) => ouverte(id, compagnieParId(s, compagnie)?.label ?? compagnie, refus))),
    refuser: reglage('ecranDuLieu', 'refuser', (s, _pid, cat) => affichesLues({ ...s, catalogue: cat }).flatMap(({ id, compagnie, propose }) => (propose === s.compagnieDuGroupe ? [ouverte(id, compagnieParId(s, compagnie)?.label ?? compagnie)] : []))),
    offrir: reglage('ecranDuLieu', 'offrir', (s, pid, cat) => ouiNon((x) => peutSOffrir({ ...x, catalogue: cat }))(s, pid, cat), (s) => compagnieParId(s, s.compagnieDuGroupe)?.disponible === true),
    quitter: aupresDUneCompagnie('quitter'),
    acheterLaRumeur: surUneRumeur('acheterLaRumeur'),
    payerDUneFaveur: surUneRumeur('payerDUneFaveur'),
    cederLaRumeur: surUneRumeur('cederLaRumeur'),
  },
  // Les gestes offerts du brouillon en cours, chacun fermé par sa raison (#6048).
  creation: {
    renommer: (s): Reglage => ({
      geste: { verbe: VERBE_DE_CHOIX, fenetre: 'creation', axe: 'renommer' },
      libelle: libelleDuChoix('creation', 'renommer'), courant: s.creation?.brouillon.label ?? null,
      valeurs: null, bornes: null, note: null, texteLibre: true,
    }),
    jouer: reglage('creation', 'jouer', (s, _pid, cat) => (s.creation ? gestesOfferts(s.creation.brouillon, cat).map((g) => ouverte(g.cle, g.geste.geste, g.refus)) : [])),
  },
} as const satisfies OuvertsDuChoix;

/** Ce que coûte chaque Activité au héros `pid` : son prix (`prixDeLActivite`), ou les gages d'une
 *  semaine de qui elle engage (Effet `engagerAGages`), l'expert qu'il connaît compris. LDB 23 l.226-232 ; LDB 75 l.5 ; CRB 101 l.13 */
const coutsDesActivites = (s: Jeu & Partial<CatalogueDeLaPartie>, pid: IdDeHeros): ReadonlyMap<string, CoutDeLaValeur> => {
  const cat = catalogueDu(s);
  const h = membreParId(s, pid);
  return new Map(collectionDuCatalogue('activities', cat).flatMap((def) => {
    if (h && def.price) return [[def.id, { prix: resoudreLePrix(s, prixDeLActivite(s, pid, { id: def.id, price: def.price }), pid).montant }] as const];
    const engages: PersonneAEngager[] = [];
    if (def.flow) walkFlow(def.flow, (n) => {
      if (n.kind !== 'effet' || n.effet.type !== 'engagerAGages' || (n.effet.personne !== 'expert' && ('entite' in n.effet.personne || n.effet.personne.sansGages))) return;
      const personne = n.effet.personne === 'expert' ? h?.expertConnu : n.effet.personne;
      if (personne) engages.push(personne);
    });
    return engages.length ? [[def.id, { prix: gagesDeLaPersonne(engages[0], cat) }] as const] : [];
  }));
};

/** Ce que coûte au héros `pid` de pratiquer l'Activité composée : la Faveur due à qui prête l'atelier d'une gravure (`metierDeLOuvrage`), sinon
 *  le coût de l'Activité (`coutsDesActivites`). DPG 33 l.7 */
const coutDeLaPratique = (s: Jeu & Partial<CatalogueDeLaPartie>, pid: IdDeHeros): ReadonlyMap<string, CoutDeLaValeur> => {
  const cat = catalogueDu(s);
  const lu = composee(s, pid, aPoser, cat);
  const metier = lu && metierDeLOuvrage({ ...s, catalogue: cat }, lu.h, lu.def, undefined);
  const activite = s.interlude?.perHero[pid]?.composition?.activite;
  const cout = metier && 'faveur' in metier && metier.faveur ? { faveur: metier.faveur } : activite && coutsDesActivites(s, pid).get(activite);
  return new Map(cout ? [['true', cout]] : []);
};

/** Ce que coûte chaque valeur des choix de l'interlude qui coûtent, par sa valeur, au héros `pid` (`OUVERTS_DU_CHOIX`). */
export const COUTS_DE_L_INTERLUDE: Partial<Record<AxeDe<'interlude'>, (s: Jeu, pid: IdDeHeros) => ReadonlyMap<string, CoutDeLaValeur>>> = {
  activite: coutsDesActivites, batiment: coutsDe(BATIMENT), talent: coutsDe(TALENT), entrainement: coutsDe(ENTRAINEMENT), ouvrage: (s, pid) => new Map([...coutsDe(OUVRAGE)(s, pid), ...coutsDe(COMMANDE)(s, pid), ...coutsDe(OBJET_COMPOSE)(s, pid), ...coutsDe(OBJET_AU_NOIR)(s, pid), ...coutsDe(POTION)(s, pid)]), contact: coutsDe(CONTACT), identite: coutsDe(IDENTITE), sort: coutsDe(SORT), pratiquer: coutDeLaPratique,
};

/** Le réglage du choix `axe` de la fenêtre `fenetre` dans l'état `s`, sur le héros `pid` d'un choix de rangée
 *  (`OUVERTS_DU_CHOIX`). */
export const reglageDuChoixDeFenetre = (
  s: Jeu & Partial<CatalogueDeLaPartie>, fenetre: FenetreAChoix, axe: AxeDuChoix, pid?: IdDeRangee, cat: Catalogue = catalogueDu(s),
): Reglage =>
  surFichesFigees(s.party, () => (OUVERTS_DU_CHOIX[fenetre] as Readonly<Record<string, (s: Jeu, pid: IdDeRangee | undefined, cat: Catalogue) => Reglage>>)[axe](s, pid, cat));

/** Un réglage ouvre-t-il une valeur ? */
const ouvreUneValeur = (r: Reglage): boolean => !!r.bornes || !!r.texteLibre || !!r.valeurs?.length;

/** Le réglage de la rangée (`pid`) du choix de rangée `axe` de la fenêtre `fenetre` : chaque héros du groupe auquel il
 *  ouvre une valeur, posé d'avance quand il est seul. */
const reglageDeLaRangee = (s: Jeu, fenetre: FenetreAChoix, axe: AxeDuChoix, cat: Catalogue): Reglage => {
  const marchandDeLaRepartition = fenetre === 'marchand' && axe === 'repartition' && s.merchant;
  const heros = marchandDeLaRepartition ? contexteDAchat(s, marchandDeLaRepartition, cat).receveurs : s.party;
  const ouverts = heros.filter((h) => ouvreUneValeur(reglageDuChoixDeFenetre(s, fenetre, axe, h.id, cat)));
  return {
    geste: { verbe: VERBE_DE_CHOIX, fenetre, axe },
    parametre: PARAMETRE_DE_RANGEE,
    libelle: libelleDuParametre(VERBE_DE_CHOIX, PARAMETRE_DE_RANGEE),
    courant: ouverts.length === 1 ? ouverts[0].id : null,
    valeurs: ouverts.map((h) => ouverte(h.id, marchandDeLaRepartition ? nomDuMembre(s, h) : nomDuPorteur(s, h.id))),
    bornes: null,
    note: null,
  };
};

/** Les réglages des choix que nomment les gestes `gestes` d'une fenêtre (`fenetreChoisir`), hors de toute rangée, et pour
 *  un choix de rangée, celui de sa rangée (`reglageDeLaRangee`). */
export const reglagesDesChoix = (s: Jeu & Partial<CatalogueDeLaPartie>, gestes: readonly GesteDuJeu[], cat: Catalogue = catalogueDu(s)): Reglage[] =>
  gestes.flatMap((g) => {
    if (g.verbe !== VERBE_DE_CHOIX || !g.fenetre || !g.axe) return [];
    const fenetre = g.fenetre as FenetreAChoix;
    const deRangee = declarationDuChoixNomme(fenetre, g.axe)?.portee === 'rangee';
    return [reglageDuChoixDeFenetre(s, fenetre, g.axe, undefined, cat), ...(deRangee ? [reglageDeLaRangee(s, fenetre, g.axe, cat)] : [])];
  });

/** La valeur `valeur` est-elle dans les bornes `bornes` d'un réglage ? */
const dansLesBornes = (valeur: unknown, bornes: NonNullable<Reglage['bornes']>): boolean =>
  typeof valeur === 'number' && Number.isInteger(valeur) && valeur >= bornes.min && valeur <= bornes.max;

/** Un choix de la semaine en mer d'un héros de la semaine que l'état n'ouvre plus (MDG 80 l.5) : son Activité fermée
 *  ou hors du catalogue, sa mise ou sa planque hors de ses bornes — l'état a changé depuis le choix (héros remplacé,
 *  bourse, cale). La validation de la semaine reste fermée jusqu'à ce qu'il se reprenne. */
export function semaineAReprendre(s: Jeu & Partial<CatalogueDeLaPartie>, cat: Catalogue = catalogueDu(s)): boolean {
  return Object.keys(s.pendingSeaActivities?.picks ?? {}).some((pid) => herosDeLaSemaine(s, pid) && (['activite', 'investir', 'cacher'] as const).some((axe) => {
    const lu = reglageDuChoixDeFenetre(s, 'activitesEnMer', axe, pid, cat);
    if (lu.bornes) return !dansLesBornes(lu.courant, lu.bornes);
    if (axe !== 'activite') return false;
    const lue = lu.valeurs?.find((v) => v.valeur === lu.courant);
    return !lue || lue.refus !== null;
  }));
}

/** Ce qui refuse le choix venu d'une frontière (JSON d'un hôte, intention d'un siège) : un choix que la fenêtre ne
 *  déclare pas, une fenêtre fermée, une rangée absente d'un choix de rangée, ou posée sur un choix de la fenêtre, le choix
 *  du monde au siège qui ne le tient pas (`refusDeDecisionDeGroupe`), le choix du héros d'un autre siège, une valeur que l'état n'ouvre pas ou hors de
 *  ses bornes, ou la raison qui la ferme ; `null` : il se joue. */
export function refusDuChoix(
  s: Jeu & Partial<CatalogueDeLaPartie>, fenetre: unknown, axe: unknown, valeur: unknown, pid?: unknown, cat: Catalogue = catalogueDu(s),
): RaisonDuRefus | null {
  return estFenetreAChoix(fenetre) && estAxeDe(fenetre, axe)
    ? refusDuChoixNomme(s, fenetre, axe, valeur, typeof pid === 'string' ? pid : undefined, cat)
    : { motif: 'choixNonDeclare' };
}

/** Ce qui refuse le choix `axe` de la fenêtre `fenetre` à la valeur `valeur`, sur la rangée `pid` d'un choix de rangée
 *  (`refusDuChoix`) ; `null` : il se joue. */
export function refusDuChoixNomme(
  s: Jeu & Partial<CatalogueDeLaPartie>, fenetre: FenetreAChoix, axe: AxeDuChoix, valeur: unknown, pid?: IdDeRangee, cat: Catalogue = catalogueDu(s),
): RaisonDuRefus | null {
  const declaration = garanti(declarationDuChoixNomme(fenetre, axe), `${fenetre}.${axe}`, 'choix déclaré');
  if (!garanti(fenetreDuRegistre(fenetre), fenetre, 'fenêtre à choix').ouverte(s)) return { motif: 'fenetreFermee' };
  if ((pid !== undefined) !== (declaration.portee === 'rangee')) return { motif: 'choixHorsDeSaRangee' };
  const duMonde = declaration.qui === 'monde' ? refusDeDecisionDeGroupe(s) : null;
  if (duMonde) return duMonde;
  if (declaration.portee === 'rangee' && declaration.qui === 'proprietaire' && !seatOwns(s, decidingSeat(s), pid as IdDeHeros)) return { motif: 'heroOfAnotherSeat' };
  const lu = reglageDuChoixDeFenetre(s, fenetre, axe, pid, cat);
  if (lu.texteLibre) return typeof valeur === 'string' && valeur.trim() ? null : { motif: 'choixFerme' };
  if (lu.bornes) return dansLesBornes(valeur, lu.bornes) ? null : { motif: 'choixHorsBornes' };
  const lue = lu.valeurs?.find((v) => v.valeur === valeur);
  return lue ? lue.refus : { motif: 'choixFerme' };
}

/** Le verbe de choix du noyau sur `get`/`set` : il refuse, et le dit, le choix que `refusDuChoix` refuse, sinon joue le
 *  corps de son axe (`corps`). */
export function creerChoixDeFenetre(get: Get, set: Set, corps: CorpsDesChoix): Pick<ActionsDuNoyau, 'fenetreChoisir'> {
  return {
    fenetreChoisir: (...[fenetre, axe, valeur, pid]) => {
      const s = get();
      const refus = refusDuChoix(s, fenetre, axe, valeur, pid, s.catalogue);
      if (refus) { refuserGesteDuSiege(get, set, refus); return; }
      (corps[fenetre] as unknown as Readonly<Record<string, (v: unknown, pid: IdDeRangee | undefined) => void>>)[axe](valeur, pid);
    },
  };
}
