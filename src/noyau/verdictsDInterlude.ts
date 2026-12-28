/**
 * Verdicts de l'INTERLUDE, en module FEUILLE : les gestes d'Activité (`noyau/interludeFlow.ts`,
 * `noyau/favorFlow.ts`) et l'écran d'interlude les lisent, sans que l'un importe l'autre.
 * Le geste applique le verdict en tête (`refuseSi`) ; l'écran le lit sans le recalculer.
 */
import type { CibleNommee } from '../data/schemas/grammaire/cibleDesignee';
import { objetsAuMonde } from '../engine/capabilities';
import { cleDeLaCible } from '../engine/cibleDesignee';
import { surFichesFigees } from '../engine/fichesFigees';
import { avecLaCible, ciblesDesignables } from './cibleDesignee';
import {
  compagnieParId,
  membresDebout,
  placeDuHeros,
  positionDuGroupe,
  estDetenu,
  herosDeLInterlude,
  herosPlaces,
  type EtatDesParticipants,
  compagnieDeLaPlace,
  detentionDe,
} from './compagnies';
import { milieuxAuSite } from './milieuxDeLaCarte';
import { objetsPoses } from './monde/auras';
import { sceneDuLieu } from './monde/registreDesScenes';
import {
  auNouveauMonde,
  lieuDuGroupe,
  niveauQuiSuit,
  ouSeTient,
  regionDe,
  savoirsDuLieu,
  type PlaceService,
  lieuDuHeros,
  atteintLaColonne,
  villeDuLieu,
} from './worldMap';
import { trouveDans } from '../engine/milieux';
import { avecLaBenediction, enFonction, etablissementsBatis, laisseLaBenediction, litLaBenediction, structuresVacantes } from '../engine/croissances';
import { biensDesHeros, refusDeBatir, refusDeDevelopper } from './developpement';
import { refusDeLaMarque } from './marques';
import { etablissementsARejoindre, quotasDeCloture, type QuotaDeCloture } from './adhesions';
import { fretDuLieu } from './etatsDesLieux';
import { activitesDeLaBete, nomDeLaSourceDeSpecs } from '../engine/traits/dispatch';
import { facteurDePrixALaNaissance } from '../engine/size';
import { poolDeSpecs } from '../data/schemas/catalogue/ids';
import { settlementSchema, type SpecsSource } from '../data/schemas/grammaire/valeurs';
import { combatStakeRef, type CatalogStake } from '../data/schemas/catalogue/enjeuDeCascade';
import {
  capacitesMagiques,
  findTrappingEnVente,
  matieresDeLObjet,
  matieresDOuvrage,
  qualitesDArtisanat,
  groupeDeLArme,
  qualityInstance,
  supportRunique,
} from '../data/schemas/catalogue/objets';
import { levelsForCareer, ligneDuHeros, niveauVise, premierNiveau, type NiveauDeCarriere } from '../data/schemas/catalogue/porteurs';
import { cleDeProgression, modeleDe, MODELES_DE_PROGRESSION } from '../engine/modeleDeProgression';
import {
  niveauNeuf,
  secretFerme,
  passageOuvert,
} from '../engine/advancement';
import { genreDArtefactDe, prixDeLaFiche, saitForger } from '../engine/qualities/craftEconomy';
import { demasqueLeFaux } from '../engine/fauxEtMorts';
import { qualiteRefusee, qualiteSuperflue } from '../engine/qualities/dispatch';
import { competenceDeGain, designationsFor, parseRefKey, refKey } from '../engine/careerSlots';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import {
  collectionDuCatalogue,
  entreeDe,
  offertASonEdition as offertSousLeCatalogue,
  ouvertParSaRegle,
  regle,
  regleActive,
  type Catalogue,
  type EntreeDuDataset,
} from '../data/schemas/catalogue/catalogue';
import { possessionRequiseManquante } from '../engine/casesDeCarriere';
import { catalogueDu } from '../engine/catalogueDu';
import type { SujetDuJet } from '../data/schemas/grammaire/mecanique/valeursDOp';
import { effectTableDie, findEffectTableById } from '../data/schemas/catalogue/effectTables';
import { facesDuDe, findTableEntry } from '../engine/tables';
import {
  evalCondition,
  lierLesTirages,
  poserEnjeu,
  reecrireFlow,
  refusDAcces,
  walkFlow,
  type Condition,
  type Flow,
  tableQuiRemplace,
} from '../engine/flowCore';
import { DIFFICULTY_LADDER, reverseRoll } from '../engine/tests';
import type { ConfierUneActivite, Flow as FlowDeScene } from '../data/schemas/defs-scenes/effets';
import {
  activityStakeRef,
  type SpellData,
} from '../data';
import { valeurAuxDes, valeurSansActeur, valeurSansTirage } from '../engine/formule';
import { totalDuDe, type DiceSpec } from '../engine/dice';
import type { Prix, PrixSansTirage } from '../data/schemas/grammaire/mecanique/valeursDOp';
import { refusDAccesDuPreneur, refusDeLOffre } from './interactionsDExploration';
import { estUneRecoltePerdue, recolteDuLieu, recoltePerdue } from './etatsPosesDesLieux';
import { coutDesMateriaux, type EtatDuMarche, type ModificateurDIntermede } from './opsDIntermede';
import { t } from '../i18n';
import type {
  CleDeCible,
  CleDEtablissement,
  IdDActivite,
  IdDeDepot,
  IdDeQualiteDArtisanat,
  IdDeChantier,
  IdDEntrainement,
  IdDeTalentAApprendre,
  IdDeSort,
  IdDeSortAApprendre,
  IdDeTraitPsyPorte,
  IdDeTravail,
  IdDObjet,
  IdDObjetDuCatalogue,
  IdDeSorteDEtablissement,
  IdDeSorteDeContact,
  IdDeNiveauDeCarriere,
  IdDeTalent,
  IdDeDieu,
  IdDePossession,
  IdDeDisciplineDeDressage,
  IdDeHeros,
  IdDeCreancier,
  IdDeCompetenceDAtelier,
  IdDArticle,
  IdDePossessionDuCatalogue,
  IdDeGroupe,
} from './designations';
import {
  ateliersDuHeros,
  entrepriseDe,
  entrepriseDuHeros,
  etablissementsDEntreprise,
  interetDu,
  modDeLAtelier,
  modDeLaPiece,
  modificateursDeLEntreprise,
  modificateursDesAvantages,
  niveauACredit,
  refusDeLaCompetence,
  refusDesApports,
  sourceDuHeros,
  sourceInterditeDe,
  sourcesARelever,
  sourcesEnRepos,
  sourcesOuvertes,
  viseLesRevenus,
  type ApportsDEntreprise,
  type IdDeSource,
  type DetteDEntreprise,
  type EtatDeLAtelier,
  type EtatDesEntreprises,
  type NiveauACredit,
} from './entreprises';
import { cleDuNoeud, type RefDeLieu } from '../data/schemas/grammaire/lieu';
import type { SourceAtteinte } from '../engine/croissances';
import { etablissementDe, memeVille, tenantDe } from '../engine/factions';
import {
  aidantsEligibles,
  possesses,
  employesQuiAssistent,
  soutienDe,
  soutienMod,
  testValue,
  type TestDesigne,
  peutTenter,
  refusNePeutTenter,
} from '../engine/skills';
import { porteurParId, possessionEnJeu } from './monde/combatants';
import { exemplairesDuHeros, refusDuHerosPorteur } from './monde/carrier';
import { laBeteHorsRencontre } from './monde/spawn';
import { maxBy } from '../engine/pick';
import { rollLine, type RollLineParts } from './ligneDeJet';
import { buildWeapon, objetsAPrix, sertLeMetier } from '../engine/items';
import { cleDuTravail, reparationParUnHeros } from '../engine/repair';
import { contexteDuJet, easeDifficulty } from '../engine/tests';
import { usagesDeSeancePris } from '../engine/usagesDeSeance';
import { concoctionsDe, gainAjusteParLesTalents, talentViseLOuvrage, voiesDeGainParTalent, type GainDeCarriere } from '../engine/combatFeatures/dispatch';
import type { ContexteDeTest } from '../engine/types';
import { testDeRegle } from '../engine/reglesChiffrees';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { classesDeCarriere, groupesDe, groupsFor } from '../engine/groups';
import { combatValue, weaponSkillId, type ModLine } from '../engine/combat';
import { RULE_REF, type CodexTarget } from '../engine/ruleRefs';
import { entreeDeDonnee, type EntreeDuJournal, type RaisonDuRefus } from '../engine/journal';
import type { TestDOption } from '../data/schemas/defs/activities';
import {
  DIFFICULTE_PAR_DEFAUT,
  type CharKey,
  type Combatant,
  type Difficulty,
  type ItemInstance,
  type OuvrageEnCours,
  sommeDesModificateursDR,
  type LigneDeDR,
} from '../engine/types';
import { favorRequiredActivities, type FavorLevel } from '../engine/favor';
import {
  canCastFromGrimoire,
  learnableSpells,
  rituelJouable,
  sortAccessible,
} from '../engine/grimoire';
import { sortsConnus } from '../engine/sortsDuPnj';
import { refusDuRituel } from './rituelFlow';
import { sortDeLaFiche, sortsLiables } from '../engine/lecture';
import { reussiteSansObjet, type GameOp } from '../engine/ops';
import { ciblesDeRancune, type PsychTrait } from '../engine/psychology';
import { identiteDeCiblage, refDeCible, type RefDeCible } from '../engine/psych/ciblage';
import { parsePsychTraits } from '../engine/psych/registry';
import {
  actorStatus,
  metiersIllegaux,
  reserveChezLesSiens,
  identitesDuTalent,
  standingsAGravir,
  statutDesGains,
  type SensDuStatut,
  type StatutDesGains,
} from '../engine/social';
import { dettesDe } from '../engine/dettes';
import { carriereOfferte } from '../data/schemas/catalogue/carrieresAleatoires';
import type { IdDeRegion } from '../lib/idDeLieu';
import { isTradable } from '../engine/disponibilite';
import {
  fromBrass,
  toBrass,
  toMoney,
  priceToMoney,
  enPieces,
  desReunis,
  gainDeStatut,
  type Status,
  statusBudgetBrass,
  PA_PER_CO,
  type Money,
} from '../engine/money';
import {
  RESOLVER_OWNER,
  activityAvailableAt,
  activityById,
  activityRolls,
  classGatedDifficulty,
  cleDEntrainement,
  composantsACommander,
  composantsDeLOuvrage,
  cransDeLIngredient,
  creationDArtefact,
  enseignementDeLaGeole,
  entrainementOptions,
  learnOptionOf,
  metiersAppris,
  ouvrageDArtisanat,
  orderBlockOf,
  partDuGain,
  statusIncomeMax,
  objetsIntrouvables,
  testsDeLActivite,
  travelActivitySpec,
  type ActivityDef,
  type ComposantEssentiel,
  type EntrainementOption,
  type GenreDeDepot,
  type LearnOption,
  type ResolverOf,
  type TravelActivitySpec,
  type VoieDActivite,
  sansMalusDeClasse,
  subitLeMalusDeClasse,
  articleACommander,
  orderCatalog,
  craftSpecOf,
  estUnArtefact,
  porteUnSort,
  viseUnGroupe,
  metiersDeLOuvrage,
  prisesDesComposants,
} from '../engine/activities';
import {
  coteDeLaRune,
  coteDeLOuvrage,
  fabriqueDuCatalogue,
  optionsPrises,
  activitesDeLOuvrage,
  difficulteDeLOuvrage,
  materiauxDeLOuvrage,
  optionsRetenues,
  ouvrageFixeDe,
  ouvragesPoursuivis,
  runesApprises,
  ouvrageDeRuneDe,
} from '../engine/ouvrages';
import type { GroupeDOptions, OuvrageFixe, ValeurDOption } from '../data/schemas/grammaire/ouvrage';
import { outOfTradeReason } from '../engine/disponibilite';
import { refCouvre, type Id, type RefDesignee } from '../data/schemas/grammaire/ref';
import type { TrappingData } from '../data/schemas/trappings.types';
import type { Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import {
  animauxDuHeros,
  ciblesDeDressage,
} from './dressageDInterlude';
import {
  bienDuHeros,
  bourseCouvre,
  conditionCtxDe,
  debitsDesPorteurs,
  payeursDeLAmende,
  porteursDeLaCotisation,
  prixDeLEtape,
  prixHorsChoix,
  refusDeBourse,
  refusDuMontant,
  refusDuPrix,
  resoudreLePrix,
  type EtatDesConditions,
  type MetaDuPrix,
} from './bourseFlow';
import { contactsEnVille } from './contacts';
import { cleDuSortAApprendre, refusDAcquerirLeTalent, refusDePx, refusDeChangerDeCarriere } from './depenseDePx';
import { bourseOf } from '../engine/bourse';
import { contactPresent } from '../engine/contacts';
import { rangDeGravite } from '../engine/justice';
import type { IdDeLieu } from '../lib/idDeLieu';
import { aubeApresNuits, joursParSemaine } from '../engine/clock';
import { garanti } from '../lib/garanti';
import { dataLabel } from '../data/schemas/dataLabel';
import { nomDe, nomOuAbsence } from '../engine/nom';
import { isOutOfAction } from '../engine/conditions';
import { libelleDeLEvenement } from './codex/humanize';
import type { NomDeDonnee, PlayerText } from '../i18n/playerText';
import { conditionsTenues } from './soldeDuJet';

/** L'état que lisent les verdicts d'interlude. */
export type EtatDInterlude = Jeu & Partial<CatalogueDeLaPartie>;

/** Le participant `id` de l'interlude, héros du groupe, détenu ou familier à qui son créateur offre une Activité
 *  (`porteurParId`) : lecture UNIQUE des verdicts. VDM 02 l.783-790 ; DSLF 094 l.5 */
const herosDe = (s: EtatDInterlude, id: string): Combatant | undefined => porteurParId(s, id);

/** Les Événements de la période sont-ils encore à tirer (phase `'tirage'`, #942 L7) ? LDB 22 l.5 */
export function interludeDrawPending(s: Pick<Jeu, 'interlude'>): boolean {
  return s.interlude?.phase === 'tirage';
}

const nomDuHeros = (s: EtatDInterlude, heroId: string): NomDeDonnee => nomOuAbsence(herosDe(s, heroId), 'heros', heroId);

/** Refus de l'Activité `def`, ou d'un geste qui n'en joue aucune, à un détenu quand elle ne s'ouvre pas en geôle ; d'une
 *  Activité des seuls détenus, à un héros libre, ou à un détenu d'un délit plus grave qu'elle n'en admet. DSLF 092 l.9 ;
 *  DSLF 094 l.5 ; DSLF 095 l.5 */
export function refusDeLaGeole(s: EtatDesParticipants, heroId: string, def?: Pick<ActivityDef, 'label' | 'enGeole' | 'refus'>): RaisonDuRefus | null {
  const detenu = detentionDe(s, heroId);
  if (!detenu) return def?.enGeole?.seulement ? { motif: 'reserveeAuxDetenus', activite: dataLabel(def.label) } : null;
  if (!def?.enGeole) return { motif: 'fermeAuxDetenus', qui: nomDe(detenu.heros) };
  const { graviteMax } = def.enGeole;
  return graviteMax && rangDeGravite(detenu.gravite) > rangDeGravite(graviteMax) ? { motif: 'accesReserve', texte: dataLabel(garanti(def.refus, 'refus', 'gravité en geôle').texte) } : null;
}

/** Refus d'un geste de la phase des Activités avant son ouverture. LDB 22 l.5 ; LDB 23 l.15 ; CRB 044 l.23-24 */
function refusAvantLesActivites(s: EtatDInterlude, heroId: string): RaisonDuRefus | null {
  if (interludeDrawPending(s)) return { motif: 'drawPending', qui: nomDuHeros(s, heroId) };
  return s.interlude?.phase === 'achats' ? { motif: 'achatsOuverts' } : null;
}

/** Refus au héros `heroId` de l'Activité `activiteId` que ne lui permet pas le lieu de l'intermède, qui ne l'accueille pas
 *  (`InterludeHeroState.activitesPermises`) ; un geste sans Activité du catalogue n'est jamais permis. LSS 40 l.9 */
function refusDAccueil(s: EtatDInterlude, heroId: string, activiteId: string | undefined): RaisonDuRefus | null {
  const permises = s.interlude?.perHero[heroId]?.activitesPermises;
  return !permises || permises.some((id) => id === activiteId) ? null : { motif: 'activiteHorsAccueil', qui: nomDuHeros(s, heroId) };
}

/** Refus à `h`, sans Carrière, d'un geste hors des seules Activités que son Trait lui laisse (`activitesDeLaBete`).
 *  LDB 85 l.59, l.142, l.335 ; MyEdO/game#7875 */
export function refusDeLaBete(s: Partial<CatalogueDeLaPartie>, h: Combatant | undefined, activiteId: string | undefined): RaisonDuRefus | null {
  const ouvertes = h && activitesDeLaBete(h, catalogueDu(s));
  return !ouvertes || ouvertes.some((id) => id === activiteId) ? null : { motif: 'activiteDUneBete', qui: nomDe(h!) };
}

/** Refus d'un geste qui CONSOMME `n` Activités d'interlude, au titre de l'Activité `activiteId` du catalogue : sa phase
 *  attendue, ce que son Trait laisse à une bête (`refusDeLaBete`), l'accueil du lieu (`refusDAccueil`), moins d'Activités restantes, puis, hors
 *  des Revenus eux-mêmes (`pourLesRevenus`), la dépense qui laisserait au héros moins que les Revenus que la période
 *  l'oblige à prendre (`obligationDeRevenus`). Verdict UNIQUE des gestes d'Activité et de l'écran. LDB 23 l.5 ;
 *  CRB 048 l.131 ; ADE3 09 l.31, l.55 */
export function refusDActivite(s: EtatDInterlude, heroId: string, activiteId?: string, n = 1, pourLesRevenus = false): RaisonDuRefus | null {
  const left = s.interlude?.perHero[heroId]?.left ?? 0;
  const h = herosDe(s, heroId);
  const refus = refusAvantLesActivites(s, heroId) ?? refusDeLaBete(s, h, activiteId) ?? (h && isOutOfAction(h, catalogueDu(s)) ? { motif: 'unableToAct' } : null) ?? refusDAccueil(s, heroId, activiteId) ?? (left < n ? { motif: 'noActivityLeft', qui: nomDuHeros(s, heroId) } : null);
  if (refus || pourLesRevenus) return refus;
  const obligees = obligationDeRevenus(s, heroId);
  return obligees !== undefined && left - n < obligees ? { motif: 'revenusObliges', qui: nomDuHeros(s, heroId) } : null;
}

/** Les Activités que coûtent au héros `heroId` les Revenus que la période l'oblige à prendre (`revenusObliges` ; par une
 *  Source de son Entreprise sous `parLEntreprise`), au moins cher de leurs voies, ou, sous `toutes`, chacune de celles
 *  qui lui restent ; `undefined` : rien ne l'oblige, il les a pris, ou il ne le peut pas (`refusDeRevenus`, `refusDAccesDuPreneur`). SEUL
 *  prédicat de l'obligation, lu par `refusDActivite` et par la clôture. ADE3 09 l.31, l.55 ; ADE3 11 l.29 ; LSS 41 l.9 */
export function obligationDeRevenus(s: EtatDInterlude, heroId: string): number | undefined {
  const st = s.interlude?.perHero[heroId];
  const h = herosDe(s, heroId);
  const obliges = h ? modificateursDuGenre(s, heroId, 'revenusObliges').filter((m) => viseLaClasse(m, h, catalogueDu(s))) : [];
  if (!st || !h || isOutOfAction(h, catalogueDu(s)) || !obliges.length) return undefined;
  const def = activiteDeLEdition(h, 'income', catalogueDu(s));
  if (refusDAccesDuPreneur(s, def, h)) return undefined;
  const parSource = obliges.some((m) => m.parLEntreprise);
  const toutes = obliges.some((m) => m.toutes);
  if (!toutes && (parSource ? (st.sourcesDeRevenus ?? []).length > 0 : st.didRevenus)) return undefined;
  const sources = sourcesOuvertes(s, heroId, sourcesDesAutres(s, heroId)).map((x) => x.id);
  const voies: (IdDeSource | undefined)[] = parSource ? sources : [undefined, ...sources];
  const couts = voies.filter((sourceId) => refusDeRevenus(s, heroId, def, { sourceId }) === null).map((id) => coutDeLActivite(s, heroId, def, { sourceId: id }));
  if (!couts.length || (toutes && st.left <= 0)) return undefined;
  return toutes ? st.left : Math.min(...couts);
}

/** L'Activité du catalogue de l'édition de `h` (`offertASonEdition`) que joue le verbe de résolveur `resolver` hors du
 *  catalogue, ou `undefined` : sans elle, le verbe ne dépense que ce que sa propre règle dit. CRB 048 l.45, l.72, l.82,
 *  l.202-204 */
export const activiteDuVerbe = (h: Pick<Combatant, 'progression'>, resolver: ResolverOf<'interlude'>, cat: Catalogue = catalogueDuProcessus()): ActivityDef | undefined =>
  collectionDuCatalogue('activities', cat).find((a) => a.resolver === resolver && !a.statut && !a.blocked && offertSousLeCatalogue(a, cleDeProgression(h), cat));

/** Le héros `h` a-t-il ses Revenus à l'interlude, que la composition du jeu peut fermer. PUR. LDB 21 l.108-110 ; CRB 048 l.19 */
export const revenusOuverts = (h: Pick<Combatant, 'progression'>, cat: Catalogue): boolean =>
  activiteDuVerbe(h, 'income', cat)?.contexts.includes('interlude') === true;

/** L'Activité de l'édition de `h` d'un résolveur que chaque édition porte (`activiteDuVerbe`). LDB 23 l.139-151, l.178-184,
 *  l.187 ; CRB 048 l.78-84, l.139, l.196-206, l.214 */
export const activiteDeLEdition = (h: Pick<Combatant, 'progression'>, resolver: 'commande' | 'rachatDeFaveur' | 'income' | 'entrainement', cat: Catalogue = catalogueDuProcessus()): ActivityDef =>
  garanti(activiteDuVerbe(h, resolver, cat), resolver, 'Activité de l’édition du héros');

/** L'Activité de l'édition de `h` qui commande un artefact à un artisan (`commandeDOuvrage`), `undefined` sans. ADE II 04 l.79-85 */
export const activiteDOuvrage = (h: Pick<Combatant, 'progression'>, cat: Catalogue): (ActivityDef & { flow: NonNullable<ActivityDef['flow']> }) | undefined =>
  collectionDuCatalogue('activities', cat).find((a): a is EntreeDuDataset<'activities'> & { flow: NonNullable<ActivityDef['flow']> } => commandeDOuvrage(a) !== undefined && offertSousLeCatalogue(a, cleDeProgression(h), cat));

/** L'Activité que joue le passage de `hero` vers le niveau `newLevel` de `newCareer` : celle du passage au niveau suivant de
 *  sa carrière, ou à une autre entrée de son niveau (`passageDeNiveau`), sinon celle du changement (`changementDeCarriere`) ; `undefined` quand le catalogue de
 *  son édition n'en porte pas (`activiteDuVerbe`), ou sous la règle `interlude-avancement-par-endeavour` éteinte.
 *  CRB 048 l.45, l.72 ; #7492 */
export function activiteDuChangement(hero: Combatant, newCareer: string, newLevel: number, cat: Catalogue = catalogueDuProcessus()): ActivityDef | undefined {
  if (!regle('interlude-avancement-par-endeavour', cat)) return undefined;
  const niveau = hero.careerLevel ?? 1;
  const passage = newCareer === (hero.career ?? '') && (newLevel === niveau || newLevel === niveau + 1);
  return activiteDuVerbe(hero, passage ? 'passageDeNiveau' : 'changementDeCarriere', cat);
}

/** L'état que lit le verdict d'un changement de carrière : la dépense de PX, l'interlude, et `horsPartie`, la progression
 *  simulée hors d'une partie (création au niveau N), où aucune Activité ne se dépense. CRB 045 l.66 */
export type EtatDeChangement = Partial<CatalogueDeLaPartie>
  & ((Jeu & { readonly horsPartie?: undefined }) | (Pick<Jeu, 'battle'> & { readonly horsPartie: true }));

/** Les Savoirs des régions où se tient `heroId`, aucun hors d'une partie. CRB 021 l.566 */
export function savoirsDuHeros(s: EtatDeChangement, heroId: string): string[] {
  if (s.horsPartie) return [];
  const place = placeDuHeros(s, heroId);
  return place ? savoirsDuLieu(s, compagnieDeLaPlace(s, place)) : [];
}

/** Refus d'un changement admis (`refusDeChangerDeCarriere`) de `hero` vers un niveau `newLevel` supérieur au sien, que
 *  seule sa carrière courante ouvre (`validateCareerChange`), quand elle porte l'ascension (`CareerData.ascension`), sous
 *  la règle `ascension-vers-le-pouvoir`, sans l'offrande de son niveau courant (`Combatant.offrandeAuNiveau`).
 *  MSRC 17 l.303 */
function refusDOffrande(s: EtatDeChangement, hero: Combatant, newCareer: string, newLevel: number): RaisonDuRefus | null {
  const cat = catalogueDu(s);
  const exigee = newLevel > (hero.careerLevel ?? 1) && !hero.offrandeAuNiveau
    && regle('ascension-vers-le-pouvoir', cat) && entreeDe('careers', newCareer, cat)?.ascension === true;
  return exigee ? { motif: 'careerRefused', qui: nomDe(hero), raison: { motif: 'offrandeExigee' } } : null;
}

/** Refus de l'entrée visée (`niveauVise`) au niveau `newLevel` de `newCareer`, d'accès réservé (`careerLevels.json`, `when`), jugé
 *  sur `hero` seul : toute montée dans sa carrière, et l'entrée qu'il n'a jamais prise, niveau neuf (`niveauNeuf`) ou hors de sa
 *  ligne (`ligneDuHeros`). DSLF 099 l.43 ; DSLF 100 l.5 ; #7492 */
function refusDuNiveauReserve(s: Jeu & Partial<CatalogueDeLaPartie>, hero: Combatant, newCareer: string, newLevel: number, alternatif?: string): RaisonDuRefus | null {
  const cat = catalogueDu(s);
  const entree = niveauVise(newCareer, newLevel, alternatif, cat);
  const prise = !niveauNeuf(hero, newCareer, newLevel) && ligneDuHeros(hero, newCareer, cat).some((l) => l.id === entree?.id);
  const monte = newCareer === hero.career && newLevel > (hero.careerLevel ?? 1);
  return entree && (monte || !prise) ? refusDAccesDuPreneur(s, entree, hero) : null;
}

/** Refus de changer de carrière (`refusDeChangerDeCarriere`), puis, en partie, de l'offrande d'une carrière d'ascension
 *  (`refusDOffrande`), de l'accès réservé du niveau (`refusDuNiveauReserve`), à un détenu d'une carrière qui ne se pratique pas en geôle (`enGeole`), du niveau que rien n'a ouvert en jeu (`passageOuvert`) sous la règle `avancement-reconnu-en-jeu`, sinon de l'Activité qui porte le changement (`activiteDuChangement`) : hors de l'interlude, ou faute
 *  d'Activité restante à son coût. Verdict UNIQUE du geste `changerDeCarriere` et de la vue d'avancement. CRB 045 l.66 ;
 *  CRB 048 l.45, l.72 ; MSRC 17 l.303 ; DSLF 099 l.43 */
export function refusDuChangementDeCarriere(s: EtatDeChangement, hero: Combatant, newCareer: string, newLevel: number, completed: boolean, alternatif?: string): RaisonDuRefus | null {
  const refus = refusDeChangerDeCarriere(s, hero, newCareer, newLevel, completed, alternatif) ?? (s.horsPartie ? null : refusDOffrande(s, hero, newCareer, newLevel) ?? refusDuNiveauReserve(s, hero, newCareer, newLevel, alternatif));
  if (refus || s.horsPartie) return refus;
  const reconnu = regle('avancement-reconnu-en-jeu', catalogueDu(s));
  const activite = reconnu ? undefined : activiteDuChangement(hero, newCareer, newLevel, catalogueDu(s));
  if (estDetenu(s, hero.id) && !entreeDe('careers', newCareer, catalogueDu(s))?.enGeole && (activite || newCareer !== hero.career)) return { motif: 'carriereHorsDeLaGeole', qui: nomDe(hero) };
  if (reconnu && !passageOuvert(hero, newCareer, newLevel)) return { motif: 'passageFerme', qui: nomDe(hero) };
  if (!activite) return null;
  return s.interlude?.perHero[hero.id]
    ? refusDActivite(s, hero.id, activite.id, coutDeLActivite(s, hero.id, activite))
    : { motif: 'changementALIntermede', qui: nomDe(hero), activite: dataLabel(activite.label) };
}

/** Les Activités d'interlude que coûte `def` au héros `heroId` : aucune quand la période la lui offre (`offreDe`) ou que
 *  son expert connu se consulte librement (`consultationLibre`), sinon son coût ajusté des modificateurs de la période qui
 *  la visent ; le coût d'une entrée d'offre est la formule de son temps (`temps.activites`) lue sur le héros, celui d'une
 *  entrée à résolveur ses `endeavours` (absent : une). LDB 23 l.5, l.126 ; CRB 048 l.131 ; CRB 046 l.53, l.65 ;
 *  CRB 047 l.45, l.49, l.57 */
export function coutDeLActivite(s: EtatDInterlude, heroId: string, def: Pick<ActivityDef, 'id' | 'endeavours' | 'consultationLibre' | 'temps'>, voie: VoieDeLOffre = {}): number {
  if (offreDe(s, heroId, def.id, voie) >= 0) return 0;
  const heros = herosDe(s, heroId);
  if (def.consultationLibre && heros?.expertConnu) return 0;
  const delta = modificateursDuGenre(s, heroId, 'coutDActivite').filter((m) => m.activites.some((a) => a === def.id)).reduce((n, m) => n + m.delta, 0);
  const base = def.temps ? activitesDeLEntree(def, garanti(heros, heroId, 'héros qui pratique l’Activité'), catalogueDu(s)) : def.endeavours ?? 1;
  return Math.max(0, base + delta);
}

/** Les Activités que prend à `h` l'entrée d'offre `def` (`temps.activites`), une sans. CRB 048 l.131 */
export const activitesDeLEntree = (def: Pick<ActivityDef, 'temps'>, h: Combatant, cat: Catalogue): number => (def.temps ? valeurSansTirage(def.temps.activites, h, cat) : 1);

/** Par quoi se prend une Activité offerte : une Source de l'Entreprise du héros, ou le Talent `concoction` qui mène l'ouvrage
 *  sans atelier. ADE3 09 l.119 ; CRB 021 l.149 */
export interface VoieDeLOffre { sourceId?: IdDeSource; concoction?: string }

/** Le rang, dans les modificateurs propres au héros, de l'offre de la période qui lui ouvre `activiteId` sans dépenser
 *  d'Activité, par la voie `voie` quand l'offre ne vaut que par une Source (`parLEntreprise`) ou un ouvrage sans atelier
 *  (`parTalent`) ; −1 sans offre. CRB 047 l.45, l.49, l.57 ; ADE3 09 l.119 ; CRB 021 l.149 */
export function offreDe(s: Pick<Jeu, 'interlude'>, heroId: string, activiteId: string, { sourceId, concoction }: VoieDeLOffre = {}): number {
  return (s.interlude?.perHero[heroId]?.modificateurs ?? [])
    .findIndex((m) => m.op === 'activiteOfferte' && m.activites?.some((a) => a === activiteId) && (!m.parLEntreprise || sourceId !== undefined) && (!m.parTalent || concoction !== undefined));
}

/** L'offre de la période que prend l'Activité `activiteId` du héros `heroId` (`offreDe`) ; `undefined` sans. */
const offrePrise = (s: Pick<Jeu, 'interlude'>, heroId: string, activiteId: string): Extract<ModificateurDIntermede, { op: 'activiteOfferte' }> | undefined => {
  const m = s.interlude?.perHero[heroId]?.modificateurs?.[offreDe(s, heroId, activiteId)];
  return m?.op === 'activiteOfferte' ? m : undefined;
};

/** Refus de retirer le dépôt `depotId` : la planque n'attend que le tirage, l'investissement consomme une
 *  Activité de son dépositaire et ne se retire pas au Nouveau Monde (`refusDInvestir`), le Mécénat s'ouvre comme son
 *  Activité (`refusDOuvertureDActivite` : lieu et Test d'Évaluation tentable compris). Verdict UNIQUE de `bankWithdraw`
 *  et de l'écran ; `null` pour un dépôt absent, que le geste ignore. LDB 23 l.168-170, ACE 12 l.47-49 ; LDB 09 l.30 ;
 *  Lustria 88 l.9 */
export function refusDeRetrait(s: EtatDInterlude, depotId: IdDeDepot): RaisonDuRefus | null {
  const dep = (s.bank ?? []).find((d) => d.uid === depotId);
  if (!dep) return null;
  const geole = refusDeLaGeole(s, dep.heroId);
  if (geole) return geole;
  const mecenat = dep.kind === 'mecenat' ? activiteDeMecenat(catalogueDu(s)) : undefined;
  if (mecenat) return refusDOuvertureDActivite(s, dep.heroId, mecenat, { depotId });
  if (dep.kind === 'planque') return refusAvantLesActivites(s, dep.heroId);
  return refusDActivite(s, dep.heroId) ?? refusDInvestir(s);
}

/** Refus d'un Investissement bancaire, dépôt ou retrait, au lieu du groupe : aucune maison de banque au Nouveau Monde
 *  (`auNouveauMonde`). Lustria 88 l.9 */
function refusDInvestir(s: Pick<Jeu, 'compagnies' | 'compagnieDuGroupe' | 'worldMap'>): RaisonDuRefus | null {
  const ici = lieuDuGroupe(s);
  return ici && auNouveauMonde(s.worldMap, regionDe(s.worldMap, { lieu: ici.id })) ? { motif: 'sansMaisonDeBanque' } : null;
}

/** L'Activité de Mécénat, variante d'Opération bancaire. ACE 12 l.45-49 */
export const activiteDeMecenat = (cat: Catalogue): ActivityDef | undefined => collectionDuCatalogue('activities', cat).find((a) => a.resolver === 'mecenat');

/** La table d'événements d'intermède `tableId` (`tables.json`), lue à l'appel (une édition au Codex s'y voit). */
export const tableDIntermede = (tableId: string, cat: Catalogue = catalogueDuProcessus()) => findEffectTableById(tableId, cat);

/** La rangée de la table d'intermède `tableId` atteinte par le jet `jet`, borné aux faces de son dé. LDB 22 l.5 ;
 *  CRB 046 l.5 ; CRB 047 l.5 */
export function evenementDuJet(tableId: string, jet: number, cat: Catalogue = catalogueDuProcessus()) {
  const r = findTableEntry(tableDIntermede(tableId, cat).entries, Math.max(1, Math.min(facesDuDe(effectTableDie(tableId, cat)), jet)));
  return { ...r, id: garanti(r.id, tableId, 'id de rangée'), label: garanti(r.label, tableId, 'libellé de rangée') };
}

/** L'enjeu du tirage sur la table d'intermède `tableId` (`enjeu`) : son texte et la règle dont la table est l'outil.
 *  LDB 22 l.5 ; CRB 046 l.5 ; CRB 047 l.5 */
export function enjeuDuTirage(tableId: string, cat: Catalogue = catalogueDuProcessus()): CatalogStake {
  const { key } = garanti(tableDIntermede(tableId, cat).enjeu, tableId, 'enjeu du tirage');
  return { key: { ...key } };
}

/** La conséquence de la rangée `ev` (`consequence`), chacun de ses Tests enjeué à SA rangée (`effectTableRows`) quand
 *  il ne porte pas déjà le sien ; `undefined` sans conséquence. LDB 22 l.5 ; CRB 046 l.5 ; CRB 047 l.5 */
export function consequenceDeLaRangee(ev: { id?: string; consequence?: Flow }, cat: Catalogue = catalogueDuProcessus()): Flow | undefined {
  if (!ev.consequence) return undefined;
  const enjeu = combatStakeRef('interlude-rangee-test', { entryId: garanti(ev.id, 'rangée à conséquence', 'id de rangée') }, cat);
  return reecrireFlow(ev.consequence, (n) => (n.kind === 'test' ? { ...n, test: poserEnjeu(n.test, enjeu) } : n));
}

type Evenement = ReturnType<typeof evenementDuJet>;
/** Une rangée d'Événement telle qu'un héros la subit, dehors ou en geôle. */
export type EvenementSubi = { ops: readonly GameOp[]; consequence?: Flow } & Partial<Pick<Evenement, 'id' | 'label' | 'enGeole'>>;

/** La rangée d'Événement `ev` telle que la subit un détenu : elle-même quand elle se joue comme dehors, sinon ses
 *  modificateurs d'Activité et ce que la geôle lui fait (`enGeole`). DSLF 093 l.5 */
export function rangeeEnGeole(ev: EvenementSubi): EvenementSubi {
  const { ops, enGeole, consequence: _, ...rangee } = ev;
  if (enGeole?.commeDehors) return ev;
  return { ...rangee, ops: [...ops.filter((o) => o.op === 'modificateurDActivite'), ...enGeole?.ops ?? []], ...(enGeole?.consequence ? { consequence: enGeole.consequence } : {}) };
}

/** L'id de la table d'événements tirée pour `h` dans l'état `s` : celle de son modèle (`ModeleDeProgression.intermede`),
 *  ou la table qui la remplace (`tableQuiRemplace`). LDB 22 l.5 ; CRB 047 l.5 ; Lustria 87 l.7 */
export function tableDuHeros(h: Pick<Combatant, 'progression'>, s: EtatDesConditions): string {
  const tableId = modeleDe(h).intermede.tableDuPersonnage;
  const cat = catalogueDu(s);
  return tableQuiRemplace(collectionDuCatalogue('effectTables', cat), tableId, conditionCtxDe(s), cat) ?? tableId;
}

/** L'accueil que réserve à d'autres Groupes que ceux de `h` (`groupesDe`) la faction qui tient le lieu du groupe
 *  (`accueil`) ; `undefined` : il y est le bienvenu, ou la geôle le retient (`refusDeLaGeole`). PUR. LSS 40 l.7-9 */
function accueilRefuseA(h: Combatant, s: EtatDesConditions) {
  if (estDetenu(s, h.id)) return undefined;
  const { monde } = conditionCtxDe(s);
  const tenant = monde?.lieuEvalue === undefined ? undefined : tenantDe(monde, { lieu: monde.lieuEvalue });
  const cat = catalogueDu(s);
  const faction = tenant && 'faction' in tenant && tenant.faction ? entreeDe('factions', tenant.faction.id, cat) : undefined;
  const accueil = faction?.accueil;
  return accueil && !groupesDe(h, cat).some((g) => accueil.groupes.some((x) => x === g)) ? { faction: faction.id, exceptions: accueil.exceptions } : undefined;
}

/** Le lieu du groupe accueille-t-il `h` (`accueilRefuseA`) ? LSS 40 l.7-11 */
export const accueilliAuLieu = (h: Combatant, s: EtatDesConditions): boolean => accueilRefuseA(h, s) === undefined;

/** La faction dont le lieu n'accueille pas `h`, et les Activités qu'il lui laisse : celles des `exceptions`, sous leur règle ;
 *  `undefined` au lieu qui l'accueille. LSS 40 l.9 */
export function activitesHorsAccueil(h: Combatant, s: EtatDesConditions) {
  const refus = accueilRefuseA(h, s);
  const exceptions = refus?.exceptions;
  return refus && { faction: refus.faction, activites: exceptions && regleActive(exceptions.regle.id, catalogueDu(s)) ? [...exceptions.activites] : [] };
}

/** Les tables d'événements entre lesquelles choisit `h` dans l'état `s` : la sienne (`tableDuHeros`), puis chaque table
 *  qui s'offre au choix contre elle ou contre celle de son modèle (`auChoix`), sa Condition vraie pour lui seul ; une
 *  table au choix ne s'offre plus quand un autre investisseur de son Entreprise en a tiré une cet interlude. Le choix est
 *  jugé au rang de son étape. ADE3 09 l.5 ; Lustria 87 l.7 */
export function tablesOffertes(h: Combatant, s: EtatDesConditions & EtatDesEntreprises & Pick<Jeu, 'interlude'>): string[] {
  const cat = catalogueDu(s);
  const modele = modeleDe(h).intermede.tableDuPersonnage;
  const sienne = tableDuHeros(h, s);
  const ctx = { ...conditionCtxDe(s), party: [h] };
  const auChoix = collectionDuCatalogue('effectTables', cat).filter((table) => table.auChoix);
  const ref = entrepriseDuHeros(s, h.id);
  const dejaTiree = ref !== undefined && Object.keys(entrepriseDe(s, ref)?.investi ?? {}).some((id) => {
    const tiree = id === h.id ? undefined : s.interlude?.perHero[id]?.evenement?.tableId;
    return tiree !== undefined && auChoix.some((table) => table.id === tiree);
  });
  const offertes = dejaTiree ? [] : auChoix.filter((table) => table.auChoix!.tables.some((id) => id === modele || id === sienne) && evalCondition(table.auChoix!.quand, ctx, cat));
  return [sienne, ...offertes.map((table) => table.id)];
}

/** Le jet inversé (`reverseRoll`) que l'état `s` offre au héros `heroId` dont le jet d'intermède `roll` est tombé sur la
 *  table `tableId` : une op `inversionDuJet` de cette table le lui permet cet interlude, nul héros ne l'a pris
 *  (`InterludeState.inversion`), et l'inverser change le jet ; `undefined` sinon. Lustria 86 l.100 */
export function inversionOfferte(s: Pick<Jeu, 'interlude'>, heroId: string, tableId: string, roll: number): number | undefined {
  const inverse = reverseRoll(roll);
  const permise = modificateursDuGenre(s, heroId, 'inversionDuJet').some((m) => m.table.id === tableId);
  return permise && s.interlude?.inversion === undefined && inverse !== roll ? inverse : undefined;
}

/** Les tables que tire le groupe après les Événements de l'état `s` (`tirageDuGroupe`) et qu'il n'a pas tirées cet interlude, et
 *  ce que chacune ajoute à son dé : les Ambitions de ses sortes accomplies moins celles que nul n'a accomplies et qui sont
 *  perdues depuis le dernier interlude (`Jeu.ambitionsSoldees`), chacune comptée une fois, dans sa borne. LSS 48 l.39 */
export function tablesDuGroupe(s: Jeu & Partial<CatalogueDeLaPartie>): { tableId: string; mod: number }[] {
  const cat = catalogueDu(s);
  return collectionDuCatalogue('effectTables', cat).flatMap(({ id, tirageDuGroupe }) => {
    if (!tirageDuGroupe || s.interlude?.tablesTirees?.includes(id) || !evalCondition(tirageDuGroupe.quand, conditionCtxDe(s), cat)) return [];
    const { modDesAmbitions } = tirageDuGroupe;
    if (!modDesAmbitions) return [{ tableId: id, mod: 0 }];
    const siennes = s.ambitionsSoldees.filter((x) => modDesAmbitions.sortes.some((sorte) => sorte === x.sorte));
    const accomplies = new Set(siennes.filter((x) => !x.perdue).map((x) => x.ambition));
    const perdues = new Set(siennes.filter((x) => x.perdue && !accomplies.has(x.ambition)).map((x) => x.ambition));
    return [{ tableId: id, mod: Math.max(-modDesAmbitions.borne, Math.min(modDesAmbitions.borne, accomplies.size - perdues.size)) }];
  });
}

/** Les ids des tables d'intermède du catalogue `cat`, sans doublon : celles de tous les modèles de progression, et celles
 *  qui en remplacent une (`remplace`) ou s'offrent au choix contre elle (`auChoix`), celles du groupe (`tirageDuGroupe`) et celles des établissements
 *  (`evenementDInterlude`). LDB 22 l.5 ; CRB 046 l.5 ; Lustria 87 l.7 ; ADE3 09 l.5 ; DSLF 060 l.5 ; LSS 48 l.39 */
export const tablesDIntermedeDe = (cat: Catalogue): readonly string[] => [...new Set([
  ...Object.values(MODELES_DE_PROGRESSION).flatMap((m) => [m.intermede.tableDuPersonnage, ...(m.intermede.tableRegionale ? [m.intermede.tableRegionale] : [])]),
  ...collectionDuCatalogue('effectTables', cat).filter((table) => table.remplace || table.auChoix || table.tirageDuGroupe).map((table) => table.id),
  ...collectionDuCatalogue('lieuxServices', cat).flatMap((sorte) => (sorte.evenementDInterlude ? [sorte.evenementDInterlude.table.id] : [])),
  ...collectionDuCatalogue('contacts', cat).map((sorte) => sorte.evenementDInterlude.table.id),
])];

/** La rangée d'intermède qui a posé le modificateur `m`, désignée ; `undefined` hors de toute table d'intermède. LDB 22 l.5 */
export const rangeeDuModificateur = (m: ModificateurDIntermede, cat: Catalogue = catalogueDuProcessus()): CodexTarget | undefined =>
  m.source !== undefined && tablesDIntermedeDe(cat).some((id) => entreeDe('effectTables', id, cat)?.entries.some((r) => r.id === m.source))
    ? { category: 'effectTableRows', id: m.source } : undefined;

/** L'Événement d'un refus : la rangée qui a posé le modificateur `m`, absente hors de toute table d'intermède. LDB 22 l.5 */
const evenementDe = (m: ModificateurDIntermede): { evenement?: CodexTarget } => {
  const evenement = rangeeDuModificateur(m);
  return evenement ? { evenement } : {};
};

/** Le libellé de la rangée qui a posé le modificateur `m`, sinon celui de son lot (`label`). LDB 22 l.5 ; MyEdO/game#7489 */
export const libelleDuModificateur = (m: ModificateurDIntermede): PlayerText => {
  const rangee = rangeeDuModificateur(m);
  return !rangee && m.label !== undefined ? dataLabel(m.label) : libelleDeLEvenement(rangee);
};

/** L'entrée du modificateur `m` de la période, `sur` les revenus ou l'argent placé : son pourcentage, ou le gain tiré deux
 *  fois. LDB 22 l.5 ; LDB 23 l.164-170, l.191 ; Salzenmund 71 l.95 */
export const entreeDuModificateur = (m: ModificateurDIntermede & ({ pct: number } | { meilleurDeDeux: true; pct?: undefined }), sur: 'revenus' | 'depots', cat: Catalogue): EntreeDuJournal => {
  const rangee = rangeeDuModificateur(m, cat);
  return entreeDeDonnee(RULE_REF['evenements-d-intermede'], { nature: 'modDeLaPeriode', sur, ...(m.pct === undefined ? { meilleurDeDeux: true } : { pct: m.pct }), ...(rangee ? { rangee } : {}) });
};

/** Les modificateurs de la période qui valent pour le héros : à l'entre-deux `s.interlude` où il est, les siens et ceux
 *  de cet entre-deux, d'un détenu ceux qui modulent une Activité seuls ; puis ceux de son Entreprise (`modificateursDeLEntreprise`), hors entre-deux compris. LECTEUR UNIQUE
 *  de l'état posé par les ops d'intermède. LDB 22 l.5 ; ADE3 09 l.15 ; ADE3 18 l.31 */
export function modificateursDe(s: { interlude: Pick<NonNullable<Jeu['interlude']>, 'perHero' | 'modificateurs'> | null } & Partial<EtatDesEntreprises & Pick<Jeu, 'detenus'>>, heroId: string): ModificateurDIntermede[] {
  const itl = s.interlude;
  const propre = itl?.perHero[heroId];
  const deLEntreprise = s.entreprises ? modificateursDeLEntreprise({ ...s, entreprises: s.entreprises, worldMap: s.worldMap ?? null }, heroId) : [];
  const communs = s.detenus && estDetenu({ detenus: s.detenus }, heroId) ? itl?.modificateurs?.filter((m) => m.op === 'modificateurDActivite') : itl?.modificateurs;
  return [...(itl && propre ? [...(propre.modificateurs ?? []), ...(communs ?? [])] : []), ...deLEntreprise];
}

/** Les modificateurs d'un genre `op` qui valent pour le héros. */
function modificateursDuGenre<K extends ModificateurDIntermede['op']>(s: Parameters<typeof modificateursDe>[0], heroId: string, op: K): Extract<ModificateurDIntermede, { op: K }>[] {
  return modificateursDe(s, heroId).filter((m): m is Extract<ModificateurDIntermede, { op: K }> => m.op === op);
}

/** Le modificateur vise-t-il la Classe du héros (sans `classes`, toutes) ? */
const viseLaClasse = (m: { classes?: readonly string[] }, h: Combatant, cat: Catalogue): boolean => {
  if (!m.classes) return true;
  const siennes = classesDeCarriere(h, undefined, cat);
  return m.classes.some((c) => siennes.has(c));
};

/** Les modificateurs de Revenus de la période pour la Classe, la carrière et la Compétence de gain du héros `h`, membre de réserve compris, et
 *  pour les Revenus pris par la Source `sourceId` (`viseLesRevenus`), et leur pourcentage cumulé : chacun vise le gain de
 *  base, ils s'additionnent, sauf un gain annulé (−100) que rien ne relève. LDB 22 l.40, l.44, l.83, l.91 ; CRB 046 l.41 ;
 *  ADE3 09 l.31 ; ADE3 18 l.31 ; Salzenmund 71 l.87, l.96 */
export function revenusDeLaPeriode(s: EtatDInterlude, h: Combatant, sourceId?: IdDeSource): { effets: Extract<ModificateurDIntermede, { op: 'revenusDIntermede' }>[]; pct: number } {
  const effets = modificateursDuGenre(s, h.id, 'revenusDIntermede').filter((m) => viseLaClasse(m, h, catalogueDu(s)) && viseLesRevenus(m, sourceId) && (!m.carrieres || m.carrieres.some((c) => c === h.career))
    && (!m.competences || voiesDeGain(h, catalogueDu(s)).some((v) => m.competences!.some((c) => c === v.skill?.id)))
    && !(m.fausseMonnaie && demasqueLeFaux(h, catalogueDu(s))));
  return { effets, pct: effets.some((e) => (e.pct ?? 0) <= -100) ? -100 : effets.reduce((n, e) => n + (e.pct ?? 0), 0) };
}

/** Les modificateurs `mods` du héros `h` sans ceux des tables que tire le Flow joué avant ses Revenus
 *  (`careers.avantLesRevenus`), qui ne pèsent que sur eux. Salzenmund 71 l.69 */
export function sansLeTirageDesRevenus(mods: readonly ModificateurDIntermede[], h: Combatant, cat: Catalogue): ModificateurDIntermede[] {
  const avant = h.career && entreeDe('careers', h.career, cat)?.avantLesRevenus;
  const siennes = new Set<string | undefined>();
  if (avant) walkFlow(avant, (n) => {
    if (n.kind !== 'effet' || n.effet.type !== 'ops') return;
    for (const o of n.effet.ops) if (o.op === 'tirageCommun' && o.table) for (const r of findEffectTableById(o.table.id, cat).entries) siennes.add(r.id);
  });
  return mods.filter((m) => m.source === undefined || !siennes.has(m.source));
}

/** Le Standing que les modificateurs de la période ajoutent au calcul du gain des Revenus du héros `h` pris par la Source
 *  `sourceId`. CRB 047 l.25 */
export function standingDesRevenus(s: EtatDInterlude, h: Combatant, sourceId?: IdDeSource): number {
  return revenusDeLaPeriode(s, h, sourceId).effets.reduce((n, e) => n + (e.standing ?? 0), 0);
}

/** Ce dont un héros prend ses Revenus : le Statut `statut` quand il passe le sien, la Source `sourceId` de son Entreprise,
 *  et, de sa Carrière, le Test qui les vaut (`gain`). ADE3 06 l.40 ; CRB 021 l.169 */
export interface PriseDesRevenus { statut?: StatutDesGains; sourceId?: IdDeSource; gain?: GainDeCarriere }

/** Les gains que les métiers illégaux de `h` ajoutent à ses Revenus : la somme de son Niveau de carrière, une par niveau de
 *  Talent, sauf là où il s'en garde (`reserveChezLesSiens`). LDB 10 l.291-298 ; DPG 20 l.53 */
function gainsIllegaux(s: EtatDInterlude, h: Combatant): Pick<GainDeRevenus, 'de' | 'unite'>[] {
  const cat = catalogueDu(s);
  return metiersIllegaux(h, cat).flatMap(({ metier, niveau }) => {
    const reserve = reserveChezLesSiens(h, metier, cat);
    if (reserve && evalCondition(reserve.quand, { ...conditionCtxDe(s), party: [h] }, cat)) return [];
    const { monnaie, count } = metier.revenus[Math.min(h.careerLevel ?? 1, metier.revenus.length) - 1];
    return [{ de: desReunis('fixed' in count ? { n: 0, sides: 1, plus: count.fixed } : count.roll, niveau), unite: monnaie }];
  });
}

/** Un gain de Revenus : `payoutPct` pour cent des dés `de` de pièces de `unite`, ajustés de `pct` pour cent, puis, d'un gain de Carrière
 *  (`deCarriere`), de ses Talents. LDB 08 l.110-118 ;
 *  LDB 23 l.191 ; CRB 021 l.169 */
export interface GainDeRevenus extends ReturnType<typeof gainDeStatut> { payoutPct: number; pct: number; deCarriere?: GainDeCarriere }
/** Les Revenus à prendre : le gain du Statut, s'il se tire deux fois, ceux des métiers illégaux (`gainsIllegaux`), tirés une
 *  fois, et les modificateurs de la période qui y pèsent. */
export interface RevenusAPrendre { gain: GainDeRevenus; deuxFois: boolean; illegaux: GainDeRevenus[]; effets: ReturnType<typeof revenusDeLaPeriode>['effets'] }

/** Le héros `h` tel que le juge la période, dans la Carrière `carriere` dont il prend ses Revenus. CRB 021 l.574-576 */
export const dansLaCarriere = (h: Combatant, carriere: string | undefined): Combatant => (carriere === undefined || carriere === h.career ? h : { ...h, career: carriere });

/** Les Revenus de `h` à `payoutPct` pour cent du gain de son Statut, ou du Statut `statut` quand il passe le sien
 *  (`statutDesGains`), au Standing accru par la période (`standingDesRevenus`), sous ses modificateurs (`revenusDeLaPeriode`) :
 *  ceux de l'interlude comme ceux d'une compagnie au travail (`gainDesRevenus.ts`). PUR. LDB 08 l.110-118 ; LDB 10 l.291-298 ; LDB 23 l.191 ;
 *  CRB 047 l.25 ; CRB 048 l.143-155 ; Lustria 88 l.52 ; ADE3 09 l.31 ; Salzenmund 71 l.95 */
export function revenusAPrendre(s: EtatDInterlude & Partial<EtatDesEntreprises>, h: Combatant, payoutPct: number, { statut, sourceId, gain }: PriseDesRevenus = {}): RevenusAPrendre {
  const { tier, standing } = statutDesGains(actorStatus(h, catalogueDu(s)), statut);
  const preneur = dansLaCarriere(h, gain?.carriere);
  const { effets, pct } = revenusDeLaPeriode(s, preneur, sourceId);
  const part = { payoutPct, pct };
  return {
    gain: { ...gainDeStatut(tier, standing + standingDesRevenus(s, preneur, sourceId)), ...part, ...(gain ? { deCarriere: gain } : {}) },
    deuxFois: effets.some((e) => e.meilleurDeDeux),
    illegaux: gainsIllegaux(s, h).map((g) => ({ ...g, ...part })), effets,
  };
}

/** Le dé du gain `gain` ; `undefined` pour un gain certain : celui d'un Statut Or, ou un gain nul. PUR. LDB 08 l.114-118 */
export function deDuGain({ de, payoutPct, pct }: GainDeRevenus): DiceSpec | undefined {
  return de.n > 0 && payoutPct > 0 && pct > -100 ? de : undefined;
}

/** Le gain `gain` de `h`, en sous de cuivre, au `total` de son dé (`deDuGain`), absent d'un gain certain ; d'un gain de
 *  Carrière, tel que ses Talents l'ajustent (`gainAjusteParLesTalents`). PUR. CRB 021 l.169, l.238, l.736 */
export function gainAuTotal(h: Combatant, { payoutPct, pct, deCarriere, ...gain }: GainDeRevenus, cat: Catalogue, total = 0): number {
  const brass = Math.max(0, Math.floor((toBrass(partDuGain(gain, () => total, payoutPct)) * (100 + pct)) / 100));
  return deCarriere ? gainAjusteParLesTalents(h, brass, deCarriere, cat) : brass;
}

/** Les modificateurs de la période et des avantages de son Entreprise (`modificateursDesAvantages`) sur l'Activité `activiteId` du héros pour sa Classe, celui qui n'ôte que le malus de
 *  Classe seulement où il le subit. CRB 046 l.13, l.29 ; LDB 22 l.16, l.99, l.111, l.135 ; DSLF 060 l.35-39 ; ADE3 19 l.19 */
export function modificateursDeLActivite(s: EtatDInterlude, heroId: string, activiteId: string): Extract<ModificateurDIntermede, { op: 'modificateurDActivite' }>[] {
  const h = herosDe(s, heroId);
  const def = activityById(activiteId, catalogueDu(s));
  return h && def ? [...modificateursDuGenre(s, heroId, 'modificateurDActivite'), ...modificateursDesAvantages(s, heroId)].filter((m) => (!m.activites || m.activites.some((a) => a === activiteId))
    && viseLaClasse(m, h, catalogueDu(s)) && (!m.sansMalusDeClasse || subitLeMalusDeClasse(def, h, catalogueDu(s)))) : [];
}

/** Ce qu'il en coûte de sortir le détenu `heroId` de sa geôle par l'Activité `def` : la Difficulté et le total de DR que la
 *  prison lui oppose à la gravité de son délit (`ActivityDef.evasion`), en tant de Rounds ; aux cellules d'un poste, le Test
 *  de l'Activité, une fois. `undefined` : l'Activité n'est pas une évasion, ou nul ne le garde. DSLF 095 l.7-15 */
export function tarifDeLEvasion(s: Pick<Jeu, 'detenus'>, heroId: string, def: ActivityDef): { difficulty?: Difficulty; drCible: number; tentativesMax: number } | undefined {
  const detenu = detentionDe(s, heroId);
  if (!def.evasion || !detenu) return undefined;
  if (detenu.geole === 'poste') return { drCible: 0, tentativesMax: 1 };
  const { difficultes, cibles, tentativesMax } = def.evasion;
  return { difficulty: difficultes[detenu.gravite], drCible: cibles[detenu.gravite], tentativesMax };
}

/** Ceux qui peuvent jeter ou soutenir l'évasion `def` du détenu `heroId`, chacun une Activité à y donner : lui, et ceux du
 *  groupe engagé debout au lieu de sa geôle ; hors d'un interlude, lui, s'il tient debout, et les membres debout de sa compagnie à ce lieu. DSLF 095 l.5 */
export function evadeursPossibles(s: EtatDInterlude, heroId: string, def: ActivityDef): Combatant[] {
  const detenu = detentionDe(s, heroId);
  if (detenu && !s.interlude) {
    const auLieu = compagnieParId(s, detenu.compagnie)?.position?.lieu === detenu.lieu.lieu;
    return [...(isOutOfAction(detenu.heros, catalogueDu(s)) ? [] : [detenu.heros]), ...(auLieu ? membresDebout(s, detenu.compagnie) : [])];
  }
  const surPlace = detenu && positionDuGroupe(s)?.lieu === detenu.lieu.lieu ? s.party.filter((h) => !h.dead && s.interlude?.perHero[h.id]) : [];
  return [...(detenu ? [detenu.heros] : []), ...surPlace].filter((h) => refusDActivite(s, h.id, def.id, coutDeLActivite(s, h.id, def)) === null);
}

/** L'Activité `def` telle que la période la laisse au héros `heroId` : sans son malus de Classe quand un modificateur l'en
 *  dispense (`sansMalusDeClasse`), et ses Tests à la Difficulté de sa geôle (`tarifDeLEvasion`). DSLF 060 l.37 ; DSLF 095 l.9-13 */
export const activiteALaPeriode = (s: EtatDInterlude, heroId: string, def: ActivityDef): ActivityDef => {
  const { difficulty } = tarifDeLEvasion(s, heroId, def) ?? {};
  const ici: ActivityDef = def.flow || !difficulty ? def : { ...def, tests: def.tests?.map((o: TestDOption): TestDOption => ({ ...o, difficulty })) };
  return modificateursDeLActivite(s, heroId, def.id).some((m) => m.sansMalusDeClasse) ? sansMalusDeClasse(ici) : ici;
};

/** Les DR nommés de la période sur les Tests de l'Activité `activiteId` du héros. */
const drDeLaPeriode = (s: EtatDInterlude, heroId: string, activiteId: string): LigneDeDR[] =>
  modificateursDeLActivite(s, heroId, activiteId).filter((m) => m.dr !== undefined)
    .map((m): LigneDeDR => ({ label: libelleDuModificateur(m), dr: m.dr ?? 0, famille: 'circonstance', ref: rangeeDuModificateur(m, catalogueDu(s)) }));

/** Ce que la période pose sur la ligne d'un Test de l'Activité `activiteId` du héros. */
export const ligneDeLaPeriode = (s: EtatDInterlude, heroId: string, activiteId: string): { surLaCible: ModLine[]; surLeDR: LigneDeDR[] } =>
  ({ surLaCible: modsDeLaPeriode(s, heroId, activiteId), surLeDR: drDeLaPeriode(s, heroId, activiteId) });

/** Les modificateurs nommés de la période sur les Tests de l'Activité `activiteId` du héros. */
export const modsDeLaPeriode = (s: EtatDInterlude, heroId: string, activiteId: string): ModLine[] =>
  modificateursDeLActivite(s, heroId, activiteId).filter((m) => m.mod !== undefined)
    .map((m): ModLine => ({ label: libelleDuModificateur(m), value: m.mod ?? 0, famille: 'circonstance', ref: rangeeDuModificateur(m, catalogueDu(s)) }));

/** Ce que la période fait des Tests du Flow de l'Activité `activiteId` du héros (`ChoixDuFlow.periode`) : ses
 *  modificateurs nommés et ses DR. */
export const periodeDuFlow = (s: EtatDInterlude, heroId: string, activiteId: string): NonNullable<ChoixDuFlow['periode']> => ({
  mods: modsDeLaPeriode(s, heroId, activiteId).map(({ label, value }) => ({ label, mod: value })),
  dr: sommeDesModificateursDR(drDeLaPeriode(s, heroId, activiteId)),
});

/** Le pourcentage cumulé que la période ajoute au prix du tuteur de l'Activité `activiteId` pour la Compétence ou le
 *  Talent `cible`, ou pour toute cible quand il n'en nomme aucune. CRB 046 l.13 ; LDB 22 l.135 ; DSLF 060 l.39 */
export function pctDuTuteur(s: EtatDInterlude, heroId: string, activiteId: string, cible?: { skill: string } | { talent: string }): number {
  return modificateursDeLActivite(s, heroId, activiteId)
    .filter((m) => (!m.competences && !m.talents) || (cible && ('skill' in cible ? m.competences?.some((x) => x === cible.skill) : m.talents?.some((x) => x === cible.talent))))
    .reduce((n, m) => n + (m.pctDuTuteur ?? 0), 0);
}

/** Le prix du tuteur de l'option `opt` de l'Activité `activiteId` du héros `heroId`, ajusté du pourcentage de la période
 *  (`pctDuTuteur`) et arrondi à l'inférieur ; nul pour un détenu, qui doit une Faveur à la place (`ActivityDef.enGeole`).
 *  CRB 046 l.13 ; LDB 22 l.135 ; DSLF 094 l.9-11 */
export function prixDuTuteurALaPeriode(s: EtatDInterlude, heroId: string, activiteId: string, opt: LearnOption | EntrainementOption): Prix {
  if (estDetenu(s, heroId)) return { ...opt.tuteur, montant: { brass: 0 } };
  const cible = !('kind' in opt) ? { talent: opt.id } : opt.kind === 'competence' ? { skill: opt.id } : undefined;
  const pct = pctDuTuteur(s, heroId, activiteId, cible);
  return { ...opt.tuteur, montant: { brass: { parTranche: 100, of: { times: { of: opt.tuteur.montant.brass, factor: 100 + pct } } } } };
}

/** Le coût de la Réputation `activiteId` pour `h` : « le maximum de vos revenus standards », en sous de cuivre, ajusté du
 *  pourcentage de la période (`pctDuCout`) et arrondi à l'inférieur. LDB 23 l.228-234 ; CRB 048 l.188 ; MyEdO/game#7489 */
export function coutDeReputation(s: EtatDInterlude, h: Combatant, activiteId: string): number {
  const { tier, standing } = actorStatus(h, catalogueDu(s));
  const pct = modificateursDeLActivite(s, h.id, activiteId).reduce((n, m) => n + (m.pctDuCout ?? 0), 0);
  return Math.max(0, Math.floor((toBrass(statusIncomeMax(tier, standing)) * (100 + pct)) / 100));
}

/** Refus du prix du tuteur `prix` que paie `h`, jugé avant son tirage à son plus bas, chaque dé à son minimum. */
function refusDuTuteurAuPlusBas(s: EtatDInterlude, h: Combatant, prix: Prix): RaisonDuRefus | null {
  const auPlusBas = lierLesTirages(prix, (de) => Math.round(valeurAuxDes(de, h, (spec) => totalDuDe(spec, spec.n), catalogueDu(s))));
  return refusDuPrix(s, resoudreLePrix(s, auPlusBas, h.id));
}

/** La période laisse-t-elle `h` faire un dépôt de ce genre `kind`, pour sa Classe ? CRB 046 l.81 ; LDB 22 l.32 */
const depotPermis = (s: EtatDInterlude, h: Combatant, kind: GenreDeDepot): boolean =>
  modificateursDuGenre(s, h.id, 'depotsRestreints').every((m) => !viseLaClasse(m, h, catalogueDu(s)) || m.genres.includes(kind));

/** Les lieux qui interdisent ses Revenus à `h` (`Combatant.revenusInterditsAux`) dans la ville où se tient le groupe
 *  (`memeVille`). Salzenmund 71 l.96 */
export function interditsIci(s: Pick<Jeu, 'compagnies' | 'compagnieDuGroupe' | 'worldMap'>, h: Combatant): IdDeLieu[] {
  const ici = positionDuGroupe(s)?.lieu;
  return ici === undefined ? [] : (h.revenusInterditsAux ?? []).filter((x) => memeVille({ villeDuLieu: (l) => villeDuLieu(s.worldMap, l) }, x, ici));
}

/** Ce qui interdit les Revenus au héros `heroId` dans la période ; au lieu où se tient le groupe, quand sa terre dit la récolte
 *  (`recolteDuLieu`), c'est elle qui compte. LDB 22 l.64 ; RM 48 l.67 ; LDB 49 l.20 ; ADE3 64 l.21 */
function revenusInterditsAuLieu(s: EtatDInterlude, heroId: string): Extract<ModificateurDIntermede, { op: 'revenusInterdits' }>[] {
  const interdits = modificateursDuGenre(s, heroId, 'revenusInterdits');
  const ici = positionDuGroupe(s)?.lieu;
  const recolte = ici && recolteDuLieu(s, ici);
  if (!recolte || !s.interlude) return interdits;
  const cat = catalogueDu(s);
  const perdue = recoltePerdue(cat);
  return [...interdits.filter((m) => !m.source || !estUneRecoltePerdue(m.source, cat)), ...(recolte === 'perdue' ? perdue.ops.flatMap((o) => (o.op === 'revenusInterdits' ? [{ ...o, source: perdue.id }] : [])) : [])];
}

/** Un modificateur de la période interdit-il les Revenus, pris par l'Activité `activiteId`, à la Classe du héros, ou à celle
 *  de l'identité d'emprunt `identite` sous laquelle il les prend, hors
 *  `horsCarrieres` et `horsActivites`, ou la ville où il se tient les siens (`Combatant.revenusInterditsAux`) : la raison, ou
 *  `null`. Une portée d'Entreprise ne bloque que la Source qu'elle vise (`refusDeLaSource`). Lu par la chronique ; le geste et l'écran lisent
 *  `refusDeRevenus`. LDB 22 l.32, l.64, l.72, l.111, l.123 ; ADE3 09 l.15 ; LSS 41 l.9, l.33 ; Salzenmund 71 l.96 ;
 *  CRB 021 l.574 */
export function blocageDeRevenus(s: EtatDInterlude, heroId: string, activiteId?: string, identite?: IdDeNiveauDeCarriere): RaisonDuRefus | null {
  const h = herosDe(s, heroId);
  const preneur = h && dansLaCarriere(h, carriereDesRevenus(h, identite, catalogueDu(s)));
  const bloquant = preneur && revenusInterditsAuLieu(s, heroId).find((m) => viseLaClasse(m, preneur, catalogueDu(s)) && viseLesRevenus(m, undefined)
    && !m.horsCarrieres?.some((c) => c === preneur.career) && !m.horsActivites?.some((a) => a === activiteId));
  if (h && bloquant) return { motif: 'incomeBlocked', qui: nomDe(h), ...evenementDe(bloquant) };
  return h && interditsIci(s, h).length ? { motif: 'revenusInterditsIci', qui: nomDe(h) } : null;
}

/** Les modificateurs de la période sur les sommes déposées en banque, et leur pourcentage cumulé, hors la
 *  fausse monnaie que `heroId` reconnaît (`demasqueLeFaux`). LDB 22 l.40 ; DPG 34 l.189 */
export function depotsDeLaPeriode(s: EtatDInterlude, heroId: string): { effets: Extract<ModificateurDIntermede, { op: 'depotsDIntermede' }>[]; pct: number } {
  const h = herosDe(s, heroId);
  const effets = modificateursDuGenre(s, heroId, 'depotsDIntermede').filter((m) => !(m.fausseMonnaie && h && demasqueLeFaux(h, catalogueDu(s))));
  return { effets, pct: effets.reduce((n, e) => n + e.pct, 0) };
}

/** La voie choisie des Revenus : une Source de l'Entreprise, ou une identité d'emprunt. ADE3 06 l.40 ; CRB 021 l.576 */
type VoieDesRevenus = Pick<CiblesChoisies, 'sourceId' | 'identite'>;

/** Refus d'entreprendre les Revenus, ou l'Activité à `income` `def`, par la voie choisie : celui de toute Activité, le blocage de l'Événement,
 *  puis, sans Tests propres à `def`, la Source de revenu choisie `sourceId` (`refusDeLaSource`) ou, sans elle, une
 *  possession requise manquante (`possessionRequiseManquante`), ou aucune
 *  compétence de gain, Source ouverte (`sourcesOuvertes`) ni identité d'emprunt (`identitesDuTalent`). Leur coût est celui de `def` (`coutDeLActivite`, l'offre
 *  comprise), une Activité sans elle. Verdict UNIQUE du geste, de l'entrée et du volet. LDB 22, LDB 23 l.5 ;
 *  Lustria 88 l.49-51 ; ADE3 06 l.40 ; ADE3 09 l.47, l.119 ; DPG 20 l.25 */
export function refusDeRevenus(s: EtatDInterlude, heroId: string, def?: Pick<ActivityDef, 'id' | 'tests' | 'endeavours' | 'consultationLibre' | 'temps'>, { sourceId, identite }: VoieDesRevenus = {}): RaisonDuRefus | null {
  const h = herosDe(s, heroId);
  const refus = refusDeLaGeole(s, heroId) ?? refusDActivite(s, heroId, def?.id, def ? coutDeLActivite(s, heroId, def, { sourceId }) : 1, true) ?? blocageDeRevenus(s, heroId, def?.id, identite);
  if (refus || !h || def?.tests?.length) return refus;
  if (sourceId !== undefined) return refusDeLaSource(s, h, sourceId);
  const requises = possessionRequiseManquante(h, catalogueDu(s));
  if (requises) return { motif: 'possessionRequiseManquante', qui: nomDe(h), objets: requises.map((id) => ({ id })) };
  return voiesDeGain(h, catalogueDu(s)).length || sourcesOuvertes(s, heroId, sourcesDesAutres(s, heroId)).length || identitesDuTalent(h, catalogueDu(s), true).length ? null : { motif: 'sansCompetenceDeGain', qui: nomDe(h) };
}

/** Les Sources que les autres héros ont prises cet interlude, chacune autant de fois. ADE3 06 l.40 */
const sourcesDesAutres = (s: EtatDInterlude, heroId: string): IdDeSource[] =>
  Object.entries(s.interlude?.perHero ?? {}).flatMap(([id, st]) => (id === heroId ? [] : st.sourcesDeRevenus ?? []));

/** Refus des Revenus de `h` par la Source `sourceId` : une Source que n'a pas l'Entreprise qu'il gère (`sourceDuHeros`),
 *  qu'un modificateur de la période interdit (`sourceInterditeDe`, au compte des Revenus qu'il a pris par ses Sources
 *  cet interlude), qui se repose cet interlude (`sourcesEnRepos`), dont nulle pièce n'est libre (`sourcesOuvertes`), ou
 *  sans aucune voie (`voiesDeLaSource`). ADE3 06 l.40 ; ADE3 09 l.15, l.35, l.47, l.67 ; ADE3 18 l.27 ;
 *  ADE3 19 l.25 */
function refusDeLaSource(s: EtatDInterlude, h: Combatant, sourceId: IdDeSource): RaisonDuRefus | null {
  const source = sourceDuHeros(s, h.id, sourceId);
  if (!source) return { motif: 'sourceInconnue', qui: nomDe(h) };
  const interdite = sourceInterditeDe(modificateursDe(s, h.id), sourceId, (s.interlude?.perHero[h.id]?.sourcesDeRevenus ?? []).length);
  if (interdite) return { motif: 'sourceInterdite', source: dataLabel(source.label), ...evenementDe(interdite) };
  if (sourcesEnRepos(s, garanti(entrepriseDuHeros(s, h.id), h.id, 'Entreprise du héros')).includes(sourceId)) return { motif: 'sourceEnRepos', source: dataLabel(source.label) };
  if (!sourcesOuvertes(s, h.id, sourcesDesAutres(s, h.id)).some((x) => x.id === sourceId)) return { motif: 'sourceSansPiece', source: dataLabel(source.label) };

  return activiteDuVerbe(h, 'income', catalogueDu(s)) && voiesDeLaSource(h, source, catalogueDu(s)).length ? null : { motif: 'sourceSansCompetenceDeGain', qui: nomDe(h) };
}

/** Un ouvrage en cours et le héros qui l'a engagé. LSS 42 l.15 */
export interface Chantier { proprietaire: Combatant; ouvrage: OuvrageEnCours }

/** Ce que l'axe `chantier` pose pour en commencer un, au lieu d'en poursuivre un. */
export const NOUVEAU_CHANTIER = 'nouveau';

/** Les ouvrages que `h` peut poursuivre par `def` (`ouvragesPoursuivis`) : les siens, puis, d'une équipe, ceux des autres héros
 *  du groupe ; de ceux qui se mènent sur place, les seuls de sa ville. LDB 23 l.102 ; CRB 048 l.127 ; LSS 42 l.15 */
export function chantiersDe(s: EtatDInterlude, h: Combatant, def: ActivityDef): Chantier[] {
  if (!def.ouvrage) return [];
  const ici = lieuDuHeros(s, h.id)?.id;
  const monde = { villeDuLieu: (l: IdDeLieu) => villeDuLieu(s.worldMap, l) };
  const equipe = ouvrageFixeDe(def)?.equipe ? s.party.filter((x) => x.id !== h.id) : [];
  return [h, ...equipe].flatMap((proprietaire) => ouvragesPoursuivis(proprietaire, def)
    .filter(({ lieu }) => lieu === undefined || (ici !== undefined && memeVille(monde, lieu, ici)))
    .map((ouvrage) => ({ proprietaire, ouvrage })));
}

/** L'ouvrage que `h` poursuit par `def` : celui que désigne la composition, sinon le dernier qu'il a engagé, sinon le premier de
 *  son équipe ; `undefined` : il en commence un. */
export function chantierVise(s: EtatDInterlude, h: Combatant, def: ActivityDef, { chantier }: Pick<CiblesChoisies, 'chantier'>): Chantier | undefined {
  const ouverts = chantiersDe(s, h, def);
  if (chantier !== undefined) return ouverts.find(({ ouvrage }) => ouvrage.uid === chantier);
  return ouverts.filter(({ proprietaire }) => proprietaire.id === h.id).slice(-1)[0] ?? ouverts[0];
}

/** L'objet du catalogue que fait l'ouvrage poursuivi, ou que compose `c`. */
export const objetDuChantier = (chantier: Chantier | undefined, c: Pick<CompositionDActivite, 'ouvrage' | 'atouts'>): { id?: string; atouts: readonly string[] } =>
  chantier?.ouvrage.objet ?? { id: c.ouvrage, atouts: c.atouts };

/** Cet objet est-il un artefact (`estUnArtefact`) ? ADE II 04 l.92-94 */
export const creeUnArtefact = ({ id, atouts }: ReturnType<typeof objetDuChantier>, cat: Catalogue): boolean =>
  estUnArtefact(entreeDe('trappings', id, cat), atouts, cat);

/** Les options que prend la composition `c` de l'ouvrage `o` de `h` (`optionsPrises`) : l'option imposée d'un groupe à choix
 *  unique est la première que son accès lui ouvre. LSS 42 l.17-41, l.50-73 */
export const optionsDuChantier = (s: EtatDInterlude, h: Combatant, o: OuvrageFixe, c: Pick<CompositionDActivite, 'options'>): ReturnType<typeof optionsPrises> =>
  optionsPrises(o, c.options ?? {}, (v) => refusDAccesDuPreneur(s, v, h) === null);

/** Le groupe et l'option que nomme la valeur `cle` des axes d'option (`cleDeLOption`). */
const optionDeLaCle = (o: OuvrageFixe, cle: string): { groupe: GroupeDOptions; valeur: ValeurDOption } | undefined =>
  (o.options ?? []).flatMap((groupe) => groupe.valeurs.map((valeur) => ({ groupe, valeur }))).find(({ groupe, valeur }) => cleDeLOption(groupe, valeur) === cle);

/** La valeur que posent les axes d'option : le groupe, puis l'option. */
export const cleDeLOption = (groupe: Pick<GroupeDOptions, 'id'>, valeur: Pick<ValeurDOption, 'id'>): string => refKey(groupe.id, valeur.id);

/** La composition `c` où s'ajoute l'option `cle` : elle remplace celle d'un groupe à choix unique. LSS 42 l.17-41, l.50-73 */
export function avecLOption(c: CompositionDActivite, cle: string, cat: Catalogue): CompositionDActivite {
  const o = garanti(ouvrageFixeDe(garanti(activityById(c.activite, cat), c.activite, 'Activité composée')), c.activite, 'ouvrage à DR fixe');
  const { groupe, valeur } = garanti(optionDeLaCle(o, cle), cle, 'option de l’ouvrage');
  const prises = groupe.auPlus === undefined ? [] : c.options?.[groupe.id] ?? [];
  return { ...c, options: { ...c.options, [groupe.id]: [...prises, valeur.id] } };
}

/** La composition `c` sans l'option `cle`. */
export function sansLOption(c: CompositionDActivite, cle: string): CompositionDActivite {
  const { id: groupe, spec: valeur } = parseRefKey(cle);
  return { ...c, options: { ...c.options, [groupe]: (c.options?.[groupe] ?? []).filter((x) => x !== valeur) } };
}

/** Une option à prendre ou à quitter d'un ouvrage qui se commence, et le refus de la prendre. */
export interface OptionOfferte { cle: string; groupe: GroupeDOptions; valeur: ValeurDOption; refus: RaisonDuRefus | null }

/** Les options que `h` peut encore prendre (`aPrendre`) et quitter (`aQuitter`) en commençant l'ouvrage `o` que compose `c`, et les
 *  DR à réunir sous celles qu'il a prises, `null` d'un ouvrage qu'un seul Test achève. LSS 42 l.17-41, l.50-73 ; VDM 03 l.665-681 */
export function optionsOffertes(s: EtatDInterlude, h: Combatant, o: OuvrageFixe, c: Pick<CompositionDActivite, 'options'>): { aPrendre: OptionOfferte[]; aQuitter: OptionOfferte[]; dr: number | null } {
  const prises = optionsDuChantier(s, h, o, c);
  const offertes = (o.options ?? []).flatMap((groupe) => {
    const tenues = garanti(prises.find((x) => x.groupe === groupe.id), groupe.id, 'groupe d’options').valeurs;
    return groupe.valeurs.map((valeur) => ({
      cle: cleDeLOption(groupe, valeur), groupe, valeur, tenue: tenues.some((v) => v.id === valeur.id), complet: groupe.auPlus !== undefined && tenues.length >= groupe.auPlus,
      refus: refusDAccesDuPreneur(s, valeur, h),
    }));
  });
  return {
    aPrendre: offertes.filter((x) => !x.tenue && !x.complet), aQuitter: offertes.filter((x) => x.tenue && x.groupe.auPlus !== undefined),
    dr: o.dr === undefined ? null : coteDeLOuvrage(o.dr, prises.flatMap(({ valeurs }) => valeurs)),
  };
}

/** Refus d'engager ou de poursuivre (`chantier`) l'ouvrage à DR fixe `o` de `def` : le Métier qu'exige son outillage
 *  (`refusDuMetier`) ; à l'engagement, son accès, hors de tout lieu ce qui se mène sur place, une option qui ne s'ouvre pas à `h`,
 *  les Activités de son premier Test
 *  (`activitesDeLOuvrage`), puis des matériaux hors de sa bourse. LSS 42 l.15-73 ; VDM 03 l.685-707 */
function refusDeLOuvrageFixe(s: EtatDInterlude & EtatDuMarche, h: Combatant, def: ActivityDef, o: OuvrageFixe, chantier: Chantier | undefined, c: CompositionDActivite): RaisonDuRefus | null {
  const refus = o.outillage ? refusDuMetier(s, h, def, undefined) : null;
  if (refus || chantier) return refus;
  const ferme = refusDAccesDuPreneur(s, o, h);
  if (ferme) return ferme;
  if (o.surPlace && !lieuDuHeros(s, h.id)) return { motif: 'activiteDUnAutreLieu', activite: dataLabel(def.label) };
  const prises = optionsDuChantier(s, h, o, c).flatMap(({ valeurs }) => valeurs);
  const fermee = prises.flatMap((v) => refusDAccesDuPreneur(s, v, h) ?? [])[0];
  if (fermee) return fermee;
  const enPlus = activitesDeLOuvrage(prises) - 1;
  const temps = enPlus ? refusDActivite(s, h.id, def.id, coutDeLActivite(s, h.id, def) + enPlus) : null;
  const materiaux = materiauxDeLOuvrage(o, prises);
  return temps ?? (materiaux ? refusDeBourse(h, fromBrass(coutDesMateriaux(s, materiaux)), (qui, cout) => ({ motif: 'craftMaterialsKo', qui, cout })) : null);
}

/** Le Sort que porte l'ouvrage composé `c` (`porteUnSort`). ADE II 04 l.400 */
export const sortDeLOuvrage = (c: Pick<CompositionDActivite, 'ouvrage' | 'cibles'>, cat: Catalogue): IdDeSort | undefined =>
  (porteUnSort(entreeDe('trappings', c.ouvrage, cat)) ? c.cibles.spellId : undefined);

/** Le Groupe que vise l'ouvrage composé `c` (`viseUnGroupe`). ADE II 04 l.468 */
export const groupeDeLOuvrage = (c: Pick<CompositionDActivite, 'ouvrage' | 'cibles'>, cat: Catalogue): IdDeGroupe | undefined =>
  (viseUnGroupe(entreeDe('trappings', c.ouvrage, cat)) ? c.cibles.groupId : undefined);

/** Les Groupes que peut viser l'ouvrage `ouvrage` (`viseUnGroupe`), aucun d'un autre. ADE II 04 l.468 */
export function groupesAViser(ouvrage: string | undefined, cat: Catalogue): IdDeGroupe[] {
  const t = entreeDe('trappings', ouvrage, cat);
  return t?.specsSource && viseUnGroupe(t) ? poolDeSpecs({ specsSource: t.specsSource }, cat) : [];
}

/** Les arguments entre lesquels le graveur `h` choisit pour la rune `rune`, `undefined` d'une rune qui n'en porte pas : ses
 *  Rancunes de sang (`ciblesDeRancune`) quand la Cible se renomme (`cibleRenommable`), sinon ceux de sa source
 *  (`specsSource`). DPG 34 l.53, l.103, l.295 */
function argumentsDeLaRune(h: Combatant, rune: string | undefined, cat: Catalogue): IdDeGroupe[] | undefined {
  const q = entreeDe('qualities', rune, cat);
  if (!q?.specsSource) return undefined;
  return q.capabilities?.cibleRenommable ? ciblesDeRancune(h, cat) : poolDeSpecs({ specsSource: q.specsSource }, cat);
}

/** Les Groupes entre lesquels choisit la composition `c` de `def` par `h` : les arguments de la rune à graver
 *  (`argumentsDeLaRune`), ou ce que vise l'ouvrage (`groupesAViser`). ADE II 04 l.468 ; DPG 34 l.53, l.295 */
export const groupesDeLaComposition = (h: Combatant, def: Pick<ActivityDef, 'ouvrage'>, c: Pick<CompositionDActivite, 'ouvrage' | 'atouts'>, cat: Catalogue): IdDeGroupe[] =>
  (ouvrageDeRuneDe(def) ? argumentsDeLaRune(h, c.atouts[0], cat) ?? [] : groupesAViser(c.ouvrage, cat));

/** La rune que grave la composition `c` de `def` retient-elle une phrase (`rune.message`) ? DPG 34 l.271 */
export const demandeUnePhrase = (def: Pick<ActivityDef, 'ouvrage'>, c: Pick<CompositionDActivite, 'atouts'>, cat: Catalogue): boolean =>
  !!ouvrageDeRuneDe(def) && entreeDe('qualities', c.atouts[0], cat)?.rune?.message !== undefined;

/** Refus du Groupe `groupe` que vise l'ouvrage `ouvrage` : à choisir quand la composition se conclut, puis hors de
 *  `groupesAViser`. */
const refusDuGroupeAViser = (ouvrage: string, groupe: IdDeGroupe | undefined, conclue: boolean, cat: Catalogue): RaisonDuRefus | null =>
  (groupe === undefined ? conclue ? { motif: 'choixAFaire', choix: 'groupe' } : null
    : groupesAViser(ouvrage, cat).includes(groupe) ? null : { motif: 'artefactSansCeGroupe', objet: { id: ouvrage } });

/** Les Sorts que `h`, ou l'associé `associe`, peut lier à un ouvrage : ceux de qui tient le Savoir (Magie) de l'artefact
 *  (`sortsLiables`). VDM 12 l.71-73 ; ADE II 04 l.400 */
export function sortsALier(h: Combatant, associe: Combatant | undefined, cat: Catalogue): EntreeDuDataset<'spells'>[] {
  const savants = [h, ...(associe && associe.id !== h.id ? [associe] : [])].filter((x) => refusDuSavoir(x, cat) === null);
  return [...new Set(savants.flatMap((x) => sortsLiables(x, cat)))];
}

/** Refus du Sort `spellId` que porte l'ouvrage composé `c` par `h` : à choisir quand la composition se conclut, puis hors de
 *  `sortsALier`. */
function refusDuSortALier(s: EtatDInterlude, h: Combatant, spellId: IdDeSort | undefined, c: Pick<CompositionDActivite, 'associe'>, conclue: boolean): RaisonDuRefus | null {
  if (spellId === undefined) return conclue ? { motif: 'choixAFaire', choix: 'sort' } : null;
  const associe = c.associe === undefined ? undefined : herosDe(s, c.associe);
  return sortsALier(h, associe, catalogueDu(s)).some((x) => x.id === spellId) ? null : { motif: 'spellUnknown', qui: nomDe(h), sort: { id: spellId } };
}

/** Refus de tenir le Savoir (Magie) d'un artefact : la Compétence, puis le Talent de la fiche. ADE II 04 l.92, l.98 ; ZI 13 l.879 */
function refusDuSavoir(h: Combatant, cat: Catalogue): RaisonDuRefus | null {
  if (!savoirDeLaMagie(h, cat)) return { motif: 'noSavoirMagie', qui: nomDe(h) };
  const { talent } = creationDArtefact(cat);
  return h.talents.some((x) => x.talentId === talent.id) ? null : { motif: 'talentManquant', qui: nomDe(h), talent };
}

/** Des voies de Test `voies`, la première au plus haut `testValue` de `h`, ses modificateurs et celui de l'atelier de son
 *  Entreprise comptés (`modDeLAtelier`), et ces modificateurs ; `undefined` sans voie. ADE3 11 l.19 ; ZI 13 l.448, l.458 */
function meilleureVoie<V extends TestDesigne & { mods?: readonly ModLine[] }>(s: EtatDeLAtelier, h: Combatant, voies: readonly V[]): { test: V; mods: ModLine[] } | undefined {
  const lues = voies.map((test) => { const mod = modDeLAtelier(s, h.id, test); return { test, mods: [...(test.mods ?? []), ...(mod ? [mod] : [])] }; });
  return maxBy(lues, ({ test, mods }) => mods.reduce((n, m) => n + m.value, testValue(h, test, undefined, catalogueDu(s))))?.item;
}

/** L'atelier du Métier `metier` où le héros `h` fait l'Activité `activiteId` : `libre`, le sien, où qu'il soit, ou celui du maître
 *  qui l'accueille (`atelierOffert`) ; `dAutrui`, dans la ville où il se tient, celui d'un établissement bâti en fonction (`ateliers` de sa sorte), ou d'un lieu de la Taille que fixe la règle
 *  `atelier-a-la-taille` ; `null`, aucun ; hors de tout lieu, l'atelier ne se juge pas et reste `libre`.
 *  LDB 23 l.76 ; CRB 048 l.100 ; DPG 33 l.7 */
function atelierAccessible(s: EtatDInterlude, h: Combatant, activiteId: string, metier: RefDesignee): 'libre' | 'dAutrui' | null {
  const cat = catalogueDu(s);
  const ici = lieuDuHeros(s, h.id);
  const ctx = conditionCtxDe(s);
  const { monde } = ctx;
  if (!ici || !monde || objetsAuMonde(h).some((i) => sertLeMetier({ id: i.trappingId, spec: i.spec }, 'atelier', metier, cat))) return 'libre';
  if (modificateursDeLActivite(s, h.id, activiteId).some((m) => m.atelierOffert)) return 'libre';
  const seuil = settlementSchema.parse(regle('atelier-a-la-taille', cat));
  const sortes = collectionDuCatalogue('lieuxServices', cat).filter((x) => x.ateliers?.some((id) => sertLeMetier({ id }, 'atelier', metier, cat))).map((x) => x.id);
  return (s.worldMap?.places ?? []).filter((p) => memeVille(monde, p.id, ici.id)).some((p) =>
    atteintLaColonne(p, ctx, seuil, cat) || etablissementsBatis(p, sortes, cat).some((x) => enFonction(p, x, monde))) ? 'dAutrui' : null;
}

/** Le Métier d'un ouvrage : la Compétence de son Test, ce que la forme préparée, l'atelier de l'Entreprise de l'artisan et un objet de son sac ou de la scène y ajoutent (`mods`), et
 *  s'il en fournit les matériaux ; `faveur`, celle qu'engager l'ouvrage doit à qui prête son atelier. LDB 23 l.76 ; ADE3 11 l.19 ; DPG 26 l.43 ; DPG 33 l.7 */
export interface MetierDeLOuvrage { metier: RefDesignee; mods: ModLine[]; materiauxOfferts: boolean; faveur?: FavorLevel }

/** Ce que lit de son Activité le Métier d'un ouvrage. */
type DefDeLOuvrage = Pick<ActivityDef, 'id' | 'tests' | 'ouvrage'>;

/** Le Talent qui mène sans atelier l'ouvrage en cours `objet` de `h`, tant que l'Activité `activiteId` qu'il lui offre
 *  (`offreDe`) n'est pas prise. CRB 021 l.149 */
const concoctionEnCours = (s: Pick<Jeu, 'interlude'>, h: Combatant, activiteId: string, objet: OuvrageEnCours['objet']): string | undefined =>
  (offreDe(s, h.id, activiteId, { concoction: objet?.concoction }) >= 0 ? objet?.concoction : undefined);

/** Le Métier où `h` fait par `def` l'ouvrage `ouvrage` : des Compétences apprises que couvre l'Activité (`metiersAppris`) et
 *  que nomment les formes ou le Groupe de l'ouvrage, à leur modificateur (`metiersDeLOuvrage`), la meilleure
 *  (`meilleureVoie`) dont il a les outils, siens ou d'un atelier de son Entreprise (`ateliersDuHeros`), et un atelier
 *  (celui-là, ou `atelierAccessible`), aucun par le Talent `parTalent`, au seul Métier et au seul ouvrage qu'il vise, ou ceux du Métier que nomme l'Activité (`outilsDe`) ; sinon le refus, qui nomme le meilleur Métier que l'atelier, puis les outils, lui
 *  ferment. SEULE lecture de l'outillage et du Métier d'un ouvrage. LDB 23 l.76 ; LDB 69 l.5-30 ; CRB 048 l.98-104 ;
 *  CRB 093 l.5-34 ; ADE3 11 l.19 ; ZI 13 l.448, l.458, l.469 ; CRB 021 l.149 ; DPG 33 l.7 */
export function metierDeLOuvrage(
  s: EtatDInterlude, h: Combatant, def: DefDeLOuvrage, ouvrage: string | undefined, parTalent?: string,
): MetierDeLOuvrage | { refus: RaisonDuRefus } {
  const cat = catalogueDu(s);
  const concoction = parTalent === undefined ? undefined : concoctionsDe(h, cat).find((x) => x.talent === parTalent)?.ouvrages;
  const siens = ateliersDuHeros(s, h.id);
  const deLEntreprise = (metier: RefDesignee) => siens.some((x) => refCouvre(x.competence, metier));
  const t = entreeDe('trappings', ouvrage, cat);
  const sus = metiersAppris(h, def).map(({ id, spec }) => ({ skill: spec === undefined ? { id } : { id, spec } }));
  const connus = concoction ? sus.filter(({ skill }) => talentViseLOuvrage(concoction, skill, t, cat)) : sus;
  const { outilsDe, faveur } = ouvrageDeRuneDe(def) ?? {};
  const outille = (skill: RefDesignee) => outilsDe ?? skill;
  const admis = metiersDeLOuvrage(t, cat);
  const appris = admis ? connus.flatMap(({ skill }) => {
    const voie = maxBy(admis.filter((v) => v.metier === skill.spec), (v) => v.mod ?? 0)?.item;
    return voie ? [{ skill, mods: voie.mod ? [modDeLaPreparation(voie.mod, cat)] : [] }] : [];
  }) : connus;
  const outilles = appris.filter(({ skill }) => deLEntreprise(outille(skill)) || objetsAuMonde(h).some((i) => sertLeMetier({ id: i.trappingId, spec: i.spec }, 'outils', outille(skill), cat)));
  const atelierDe = (skill: RefDesignee) => (concoction !== undefined || deLEntreprise(outille(skill)) ? 'libre' : atelierAccessible(s, h, def.id, outille(skill)));
  const retenu = meilleureVoie(s, h, outilles.filter(({ skill }) => atelierDe(skill) !== null));
  if (retenu) return { ...(faveur && atelierDe(retenu.test.skill) === 'dAutrui' ? { faveur } : {}), metier: retenu.test.skill, mods: [...retenu.mods, ...modDeLObjetDOuvrage(s, h, retenu.test.skill, cat)], materiauxOfferts: siens.some((x) => x.materiauxOfferts && refCouvre(x.competence, outille(retenu.test.skill))) };
  const sansAtelier = meilleureVoie(s, h, outilles);
  if (sansAtelier) return { refus: { motif: 'sansAtelier', qui: nomDe(h), metier: outille(sansAtelier.test.skill) } };
  const sansOutils = meilleureVoie(s, h, appris);
  if (sansOutils) return { refus: { motif: 'sansOutils', qui: nomDe(h), metier: outille(sansOutils.test.skill) } };
  if (outilsDe) return { refus: refusNePeutTenter(h, garanti(testsDeLActivite(def)[0], def.id, 'Test de l’ouvrage')) };
  return { refus: ouvrage !== undefined && admis && connus.length
    ? { motif: 'metierHorsDeLOuvrage', qui: nomDe(h), objet: { id: ouvrage }, metiers: [...new Set(admis.map((v) => v.metier))].map((spec) => ({ id: 'metier', spec })) }
    : parTalent !== undefined && sus.length ? { motif: 'ouvrageHorsDuTalent', qui: nomDe(h), talent: { id: parTalent } }
    : { motif: 'craftNoSkill', qui: nomDe(h) } };
}

/** Le modificateur `value` du Métier qui prépare une forme sans être le sien, sous sa règle. ZI 13 l.448, l.458 */
const modDeLaPreparation = (value: number, cat: Catalogue): ModLine =>
  ({ label: refLabel('regles', { id: 'preparation-alchimique' }, undefined, cat), value, famille: 'circonstance', ref: { category: 'regles', id: 'preparation-alchimique' } });

/** Le modificateur du Test qui grave la rune de `gravure` : celui de la forme dont son objet n'est qu'un support voisin ; aucun
 *  sur un support d'une de ses formes. DPG 33 l.33 */
function modDuSupportVoisin({ id, objet }: NonNullable<OuvrageEnCours['rune']>, cat: Catalogue): ModLine[] {
  const genres = entreeDe('qualities', id, cat)?.artefacts ?? [];
  const tenus = genres.map((genre) => ({ genre, support: supportRunique(genre, objet, cat) }));
  const voisin = tenus.some((x) => x.support === 'support') ? undefined : tenus.find((x) => x.support === 'voisin')?.genre;
  const value = entreeDe('artefacts', voisin, cat)?.runique?.malusDesVoisins;
  return voisin === undefined || value === undefined ? [] : [{ label: t('gravure.supportVoisin'), value, famille: 'circonstance' as const, ref: { category: 'artefacts' as const, id: voisin } }];
}

/** Le meilleur modificateur que donne aux Tests étendus des ouvrages de la Compétence `skill` un objet non brisé du sac de
 *  `h`, ou posé dans la scène du lieu où il se tient (`sceneDuLieu`, `objetsPoses`), au sol de la seule scène jouée ; aucun sans `modsDOuvrage`. DPG 26 l.43 */
function modDeLObjetDOuvrage(s: EtatDInterlude, h: Combatant, skill: RefDesignee, cat: Catalogue): ModLine[] {
  const scene = sceneDuLieu(s.scene, lieuDuHeros(s, h.id)) ?? null;
  const poses = objetsPoses(scene, scene === s.scene ? s.objetsAuSol : {}, cat).map(({ objet }) => objet);
  const mods = [...(h.items ?? []), ...poses].flatMap(({ trappingId, destroyed }) => {
    const objet = destroyed ? undefined : entreeDe('trappings', trappingId, cat);
    const value = objet?.modsDOuvrage?.find((m) => m.competence.id === skill.id)?.valeur;
    return objet && value !== undefined ? [{ label: dataLabel(objet.label), value, famille: 'circonstance' as const, ref: { category: 'trappings' as const, id: objet.id } }] : [];
  });
  const meilleur = maxBy(mods, (m) => m.value)?.item;
  return meilleur ? [meilleur] : [];
}

/** Refus de tenir le Métier de l'ouvrage `ouvrage` de `def` (`metierDeLOuvrage`). LDB 23 l.76 ; ADE II 04 l.98 */
const refusDuMetier = (s: EtatDInterlude, h: Combatant, def: DefDeLOuvrage, ouvrage: string | undefined, parTalent?: string): RaisonDuRefus | null => {
  const lu = metierDeLOuvrage(s, h, def, ouvrage, parTalent);
  return 'refus' in lu ? lu.refus : null;
};

/** Qui tient le Savoir (Magie) d'un artefact (`savant`) et qui tient son Métier (`artisan`). ADE II 04 l.98 */
export interface RolesDArtefact { savant: Combatant; artisan: Combatant }

/** Les rôles de l'artefact `ouvrage` que `h` crée par `def`, seul ou avec `associe` : à deux, chacun tient le sien, au plus haut
 *  Niveau le plus faible des deux ; sinon le refus du rôle qui manque, celui de l'associé quand `h` tient l'autre.
 *  ADE II 04 l.98 */
export function rolesDeLArtefact(s: EtatDInterlude, h: Combatant, associe: Combatant | undefined, def: DefDeLOuvrage, ouvrage: string | undefined): RolesDArtefact | { refus: RaisonDuRefus } {
  const cat = catalogueDu(s);
  const duo = associe && associe.id !== h.id ? associe : undefined;
  const partages: RolesDArtefact[] = duo ? [{ savant: h, artisan: duo }, { savant: duo, artisan: h }] : [{ savant: h, artisan: h }];
  const refusDe = ({ savant, artisan }: RolesDArtefact) => refusDuSavoir(savant, cat) ?? refusDuMetier(s, artisan, def, ouvrage);
  const valeurDuMetier = (artisan: Combatant) => {
    const lu = metierDeLOuvrage(s, artisan, def, ouvrage);
    return 'refus' in lu ? 0 : lu.mods.reduce((n, m) => n + m.value, testValue(artisan, { skill: lu.metier }, undefined, cat));
  };
  const tenus = maxBy(partages.filter((p) => refusDe(p) === null), ({ savant, artisan }) =>
    Math.min(testValue(savant, { skill: garanti(savoirDeLaMagie(savant, cat), savant.id, 'Savoir du créateur') }, undefined, cat), valeurDuMetier(artisan)))?.item;
  if (tenus) return tenus;
  const [enSavant, enArtisan] = partages;
  return { refus: garanti(enArtisan && refusDuSavoir(h, cat) !== null && refusDuMetier(s, h, def, ouvrage) === null ? refusDe(enArtisan) : refusDe(enSavant), h.id, 'refus des rôles de l’artefact') };
}

/** Refus de la création d'un artefact par `heroId` avec l'associé de `c` : les rôles (`rolesDeLArtefact`) ; brouillon en
 *  cours sans associé, seul un héros qui ne tient aucun des deux est refusé. ADE II 04 l.92, l.98 */
function refusDesRoles(s: EtatDInterlude, h: Combatant, def: DefDeLOuvrage, ouvrage: string | undefined, c: Pick<CompositionDActivite, 'associe'>, conclue: boolean): RaisonDuRefus | null {
  const cat = catalogueDu(s);
  if (!conclue && c.associe === undefined) return refusDuMetier(s, h, def, ouvrage) && refusDuSavoir(h, cat);
  const roles = rolesDeLArtefact(s, h, c.associe === undefined ? undefined : herosDe(s, c.associe), def, ouvrage);
  return 'refus' in roles ? roles.refus : null;
}

/** Refus d'engager un Artisanat : tirage, Talent choisi (`parTalent`) déjà pris cette séance ou d'un artefact, Métier, outils ou atelier absents (`refusDuMetier`), que nul Talent encore à choisir ne lève (composition non conclue), ou, d'un artefact (`creeUnArtefact`), ses rôles
 *  (`refusDesRoles`), puis l'ouvrage composé (inconnu, hors commerce, Sort qu'il porte, composant absent de son sac, matériaux hors de la bourse). Sans ouvrage choisi,
 *  seul le héros est jugé ; brouillon en cours, qui tient le Savoir (Magie) d'un artefact compose sans Métier.
 *  Verdict UNIQUE de l'ouvrage composé (`refusDeLaComposition`) et du volet. LDB 23 l.74-78 ; ADE II 04 l.92-98 ; ZI 13 l.762 ;
 *  CRB 021 l.149 */
export function refusDArtisanat(
  s: EtatDInterlude & EtatDuMarche, heroId: string, def: DefDeLOuvrage, c: Pick<CompositionDActivite, 'ouvrage' | 'cibles' | 'atouts' | 'defauts' | 'associe'>, conclue = true,
): RaisonDuRefus | null {
  const cat = catalogueDu(s);
  const refus = refusDeLaGeole(s, heroId) ?? refusAvantLesActivites(s, heroId) ?? refusDAccueil(s, heroId, def.id);
  const h = herosDe(s, heroId);
  if (refus || !h) return refus;
  const { parTalent } = c.cibles;
  const usagePris = (talent: string) => usagesDeSeancePris(h, { id: talent }) > 0;
  if (parTalent !== undefined && usagePris(parTalent)) return { motif: 'jetFerme', fermeture: 'usageDeSeancePris' };
  const artefact = creeUnArtefact(objetDuChantier(undefined, c), cat);
  if (parTalent !== undefined && artefact) return { motif: 'ouvrageHorsDuTalent', qui: nomDe(h), talent: { id: parTalent } };
  const recours = conclue || parTalent !== undefined ? [parTalent] : [undefined, ...concoctionsDe(h, cat).flatMap((x) => (usagePris(x.talent) ? [] : [x.talent]))];
  const refusDuRecours = () => {
    const lus = recours.map((talent) => refusDuMetier(s, h, def, c.ouvrage, talent));
    return lus.includes(null) ? null : lus[0];
  };
  const tenue = artefact ? refusDesRoles(s, h, def, c.ouvrage, c, conclue) : conclue || refusDuSavoir(h, cat) ? refusDuRecours() : null;
  if (tenue) return tenue;
  if (c.ouvrage === undefined) return null;
  const tr = findTrappingEnVente(c.ouvrage, cat);
  if (!tr) return { motif: 'equipementInconnu', objet: { id: c.ouvrage } };
  const spec = ouvrageDArtisanat(tr, { ...c, sort: sortDeLOuvrage(c, cat), offerts: materiauxOfferts(s, h, def, tr.id) }, h.size, cat);
  if (!spec) return { motif: 'craftRefused', raison: outOfTradeReason(tr.label) };
  const sortImpose = sortDeLaFiche(tr);
  const cible = sortImpose || porteUnSort(tr) ? refusDuSortALier(s, h, sortImpose ?? c.cibles.spellId, c, conclue)
    : viseUnGroupe(tr) ? refusDuGroupeAViser(c.ouvrage, c.cibles.groupId, conclue, cat) : null;
  const manque = cible ?? refusDesComposants(h, tr.id, composantsDeLOuvrage(tr, [...c.atouts, ...c.defauts], cat), cat);
  if (manque || spec.materialsBrass === null) return manque;
  return refusDeBourse(h, fromBrass(coutDesMateriaux(s, spec.materialsBrass)), (qui, cout) => ({ motif: 'craftMaterialsKo', qui, cout }));
}

/** Ce qui empêche `graveur` de graver la rune `rune` sur l'objet possédé `objet`, ou `null` : l'objet, avec ce que tout héros
 *  y grave déjà (`qualiteSuperflue`), ou une rune dont aucun argument ne s'offre au graveur (`argumentsDeLaRune`).
 *  DPG 33 l.17, l.29-33, l.43 ; DPG 34 l.53 */
export function refusDeLaRuneAGraver(s: EtatDInterlude, graveur: Combatant, objet: ItemInstance, rune: string): RaisonDuRefus | null {
  const enCours = herosPlaces(s).flatMap((h) => h.ouvrages ?? []).flatMap((o) => (o.rune?.objet.uid === objet.uid ? [{ id: o.rune.id }] : []));
  return qualiteSuperflue({ ...objet, qualities: [...objet.qualities, ...enCours] }, { id: rune }, catalogueDu(s))
    ?? (argumentsDeLaRune(graveur, rune, catalogueDu(s))?.length === 0 ? { motif: 'sansRancuneDeSang', qui: nomDe(graveur), qualite: { id: rune } } : null);
}

/** Les exemplaires de `h` (`exemplairesDuHeros`), ses engins compris, dont une rune apprise admet la forme (`runesApprises`,
 *  `qualiteRefusee`), gravables ou fermés par une autre règle. DPG 33 l.7, l.29 */
const objetsAGraver = (s: EtatDInterlude, h: Combatant, cat: Catalogue): ItemInstance[] => {
  const apprises = runesApprises(h, cat);
  return exemplairesDuHeros(s, h).filter((i) => i.trappingId !== undefined && !i.destroyed && apprises.some((id) => qualiteRefusee(i, id, cat)?.motif !== 'runeHorsForme'));
};

/** Refus d'engager la gravure que compose `c` : la geôle, l'accueil, le Métier et ses outils (`refusDuMetier`) ; `h` n'a aucun
 *  objet à graver (`objetsAGraver`) ; l'objet, la rune et l'argument qu'elle demande, à choisir quand la composition se conclut ;
 *  un objet qui ne reçoit aucune de ses runes, ou pas celle-là (`refusDeLaRuneAGraver`). DPG 33 l.7, l.17-19, l.29-33, l.43 ;
 *  DPG 34 l.53, l.295 */
function refusDeGraver(s: EtatDInterlude, h: Combatant, def: ActivityDef, c: Pick<CompositionDActivite, 'cibles' | 'atouts'>, conclue: boolean): RaisonDuRefus | null {
  const cat = catalogueDu(s);
  const { itemUid, groupId } = c.cibles;
  const objets = objetsAGraver(s, h, cat);
  const refus = refusDeLaGeole(s, h.id) ?? refusAvantLesActivites(s, h.id) ?? refusDAccueil(s, h.id, def.id) ?? refusDuMetier(s, h, def, undefined)
    ?? refusDeCible(objets.map((i) => i.uid), itemUid, { motif: 'aucunObjetAGraver', qui: nomDe(h) }, { motif: 'choixAFaire', choix: 'objet' }, conclue || itemUid !== undefined);
  const objet = objets.find((i) => i.uid === itemUid);
  if (refus || !objet) return refus;
  const apprises = runesApprises(h, cat);
  const refusees = apprises.flatMap((id) => refusDeLaRuneAGraver(s, h, objet, id) ?? []);
  if (refusees.length === apprises.length) return refusees.find((r) => r.motif !== 'runeHorsForme') ?? refusees[0];
  const [rune, ...autres] = c.atouts;
  if (rune === undefined && !conclue) return null;
  if (rune === undefined || autres.length || !apprises.includes(rune)) return { motif: 'choixAFaire', choix: 'rune' };
  const groupes = argumentsDeLaRune(h, rune, cat);
  const argumentManque = !!groupes && (groupId === undefined ? conclue : !groupes.includes(groupId));
  return refusDeLaRuneAGraver(s, h, objet, rune) ?? (argumentManque ? { motif: 'choixAFaire', choix: 'groupe' } : null);
}

/** Refus de la séance qui grave une rune sur un objet que nul héros n'a plus (`exemplairesDuHeros`), brisé, ou qui ne la reçoit
 *  plus (`qualiteSuperflue`) ; `null` d'un autre ouvrage. LDB 23 l.102 ; DPG 33 l.7, l.17 */
function refusDeLObjetGrave(s: EtatDInterlude, { rune }: OuvrageEnCours): RaisonDuRefus | null {
  if (!rune) return null;
  const objet = herosPlaces(s).flatMap((x) => exemplairesDuHeros(s, x)).find((i) => i.uid === rune.objet.uid);
  if (!objet) return refusDuHerosPorteur(s, rune.objet.uid) ?? { motif: 'objetSansPorteur' };
  return objet.destroyed ? { motif: 'objetBrise' } : qualiteSuperflue(objet, { id: rune.id }, catalogueDu(s));
}

/** Refus des `composants` de l'ouvrage `ouvrage` que `h` ne porte pas (`prisesDesComposants`). ZI 13 l.762 */
const refusDesComposants = (h: Combatant, ouvrage: string, composants: readonly ComposantEssentiel[], cat: Catalogue): RaisonDuRefus | null => {
  const lu = prisesDesComposants(h, composants, cat);
  if (!('manque' in lu)) return null;
  const { manque } = lu;
  return manque.objet ? { motif: 'matiereManquante', qui: nomDe(h), objet: { id: ouvrage }, matiere: manque.objet }
    : { motif: 'composantManquant', qui: nomDe(h), objet: { id: ouvrage }, creatures: manque.creatures, unites: manque.unites };
};

/** Les ingrédients exotiques que `h` peut verser à une séance de son artefact (`cransDeLIngredient`). ADE II 04 l.98 ; HEPG 45 l.169 */
export const ingredientsDeLaSeance = (h: Pick<Combatant, 'items'>, cat: Catalogue): ItemInstance[] =>
  objetsAuMonde(h).filter((piece) => cransDeLIngredient(piece, cat) !== undefined);

/** La Difficulté du Savoir (Magie) d'une séance où `h` verse l'`ingredient`, ou aucun. ADE II 04 l.94, l.98 */
export function difficulteDuSavoir(h: Pick<Combatant, 'items'>, ingredient: string | undefined, cat: Catalogue): Difficulty {
  const { difficulty } = testDeRegle('creation-d-artefact', 'enchanter', cat);
  const piece = objetsAuMonde(h).find((i) => i.uid === ingredient);
  return piece ? easeDifficulty(difficulty, cransDeLIngredient(piece, cat) ?? 0) : difficulty;
}

/** L'atelier de l'Entreprise de `h` offre-t-il les matériaux de l'ouvrage `ouvrage` de `def` (`metierDeLOuvrage`) ? ADE3 11 l.19 */
export function materiauxOfferts(s: EtatDInterlude, h: Combatant, def: DefDeLOuvrage, ouvrage: string | undefined): boolean {
  if (!ateliersDuHeros(s, h.id).some((x) => x.materiauxOfferts)) return false;
  const lu = metierDeLOuvrage(s, h, def, ouvrage);
  return !('refus' in lu) && lu.materiauxOfferts;
}

/** Refus d'une séance de l'artefact en cours `ouvrage` de `h` : l'Activité `def`, ses rôles (`refusDesRoles`), l'ingrédient choisi que
 *  `h` ne porte plus (`ingredientsDeLaSeance`), puis l'Activité que l'associé y dépense, de son propre
 *  catalogue. ADE II 04 l.98 */
function refusDeLaSeance(s: EtatDInterlude, h: Combatant, def: ActivityDef, ouvrage: string, c: Pick<CompositionDActivite, 'associe' | 'ingredient'>, conclue: boolean): RaisonDuRefus | null {
  const refus = refusDeLActivite(s, h.id, def) ?? refusDesRoles(s, h, def, ouvrage, c, conclue)
    ?? (c.ingredient !== undefined && !ingredientsDeLaSeance(h, catalogueDu(s)).some(({ uid }) => uid === c.ingredient) ? { motif: 'choixAFaire' as const, choix: 'ingredient' as const } : null);
  const associe = c.associe === undefined || c.associe === h.id ? undefined : herosDe(s, c.associe);
  return refus ?? (associe ? refusDeLActivite(s, associe.id, activiteDeLAssocie(associe, def, catalogueDu(s))) : null);
}

/** L'Activité que dépense l'associé `h` d'un artefact créé par `def` : celle qui fabrique un objet du catalogue
 *  (`fabriqueDuCatalogue`) à son édition. ADE II 04 l.98 */
export const activiteDeLAssocie = (h: Combatant, def: ActivityDef, cat: Catalogue): ActivityDef =>
  collectionDuCatalogue('activities', cat).find((d) => fabriqueDuCatalogue(d) && offertSousLeCatalogue(d, cleDeProgression(h), cat)) ?? def;

/** Les composants de la recette d'invention de `def` qui produit la Trapping `resultat`. CRB 048 l.163 */
export const recetteDe = (def: Pick<ActivityDef, 'recettes'>, resultat: string) =>
  Object.entries(def.recettes ?? {}).find(([id]) => id === resultat)?.[1];

/** Le prix cumulé des `composants`, en sous de cuivre (`prixDeLaFiche`). CRB 048 l.169-170 */
const prixDesComposants = (composants: readonly string[], cat: Catalogue): number =>
  composants.reduce((n, c) => n + toBrass(prixDeLaFiche(garanti(entreeDe('trappings', c, cat), c, 'composant d’invention'), undefined, cat) ?? fromBrass(0)), 0);

/** Une invention planifiée d'un héros : son ouvrage (`uid`), la Trapping produite et ce que coûte sa Construction, en sous de
 *  cuivre, par l'Artisanat (matériaux) ou par la Commission. CRB 048 l.169-170 */
export interface InventionPlanifiee { uid: string; resultat: string; materiaux: number; commande: number }

/** Les inventions que `h` a planifiées (`OuvrageEnCours.objet.aConstruire`), lues à l'Activité d'invention de son édition.
 *  CRB 048 l.165-170 */
export function inventionsPlanifiees(h: Combatant, cat: Catalogue = catalogueDuProcessus()): InventionPlanifiee[] {
  const def = activiteDuVerbe(h, 'invention', cat);
  if (!def?.materiauxDeConstruction || !def.commandeDeConstruction) return [];
  const { materiauxDeConstruction, commandeDeConstruction } = def;
  return (h.ouvrages ?? []).flatMap(({ uid, objet }) => {
    const composants = objet?.aConstruire ? recetteDe(def, objet.id) : undefined;
    if (!objet || !composants) return [];
    const prix = prixDesComposants(composants, cat);
    return [{ uid, resultat: objet.id, materiaux: materiauxDeConstruction * prix, commande: commandeDeConstruction * prix }];
  });
}

/** Le prix de la Commande de l'article `cle` par `h`, en sous de cuivre : celui de la Construction d'une invention
 *  qu'il a planifiée, sinon son prix listé, à la version de Taille où l'objet naît chez `h` (`facteurDePrixALaNaissance`).
 *  LDB 23 l.182 ; CRB 048 l.170 ; ADE II 02 l.751 */
export function prixDeLaCommande(h: Combatant, cle: IdDArticle, cat: Catalogue = catalogueDuProcessus()): number {
  const inv = inventionsPlanifiees(h, cat).find((x) => x.resultat === cle);
  if (inv) return inv.commande;
  const objet = entreeDe('trappings', parseRefKey(cle).id, cat);
  const article = articleACommander(cle, cat);
  return toBrass((article && prixDeLaFiche(article, 1, cat)) ?? fromBrass(0)) * (objet ? facteurDePrixALaNaissance(objet, h.size, cat) : 1);
}

/** Les articles que `h` peut commander, à leur prix (`prixDeLaCommande`) : les inventions qu'il a planifiées d'abord, puis le
 *  catalogue de la Commande (`orderCatalog`). LDB 23 l.178-184 ; CRB 048 l.170 */
export function articlesACommander(h: Combatant, cat: Catalogue = catalogueDuProcessus()): { id: IdDArticle; label: string; priceBrass: number }[] {
  const inventees = [...new Set(inventionsPlanifiees(h, cat).map((x) => x.resultat))].map((id) => garanti(entreeDe('trappings', id, cat), id, 'invention'));
  return [...inventees, ...orderCatalog(cat).filter((o) => !inventees.some((x) => x.id === o.id))]
    .map(({ id, label }) => ({ id, label, priceBrass: prixDeLaCommande(h, id, cat) }));
}

/** Refus du Plan de l'invention `resultat` de `def` : celui de l'Activité, puis une recette inconnue. CRB 048 l.163-165 */
function refusDInvention(s: EtatDInterlude, heroId: string, def: ActivityDef, resultat: string | undefined): RaisonDuRefus | null {
  const refus = refusDeLActivite(s, heroId, def);
  if (refus) return refus;
  return resultat === undefined || recetteDe(def, resultat) ? null : { motif: 'inventionSansRecette', objet: { id: resultat } };
}

/** Refus d'engager la Construction par l'Artisanat de l'invention planifiée `uid` : celui de l'Activité, un plan sans
 *  invention de l'édition, le Métier (`refusDuMetier`), puis des matériaux hors de la bourse. LDB 23 l.76 ; CRB 048 l.169 */
function refusDeConstruction(s: EtatDInterlude, h: Combatant, def: DefDeLOuvrage, uid: string): RaisonDuRefus | null {
  const inv = inventionsPlanifiees(h, catalogueDu(s)).find((x) => x.uid === uid);
  const refus = refusDActivite(s, h.id, def.id);
  if (refus) return refus;
  if (!inv) return { motif: 'inventionNonPlanifiee', qui: nomDe(h) };
  return refusDuMetier(s, h, def, inv.resultat) ?? refusDeBourse(h, fromBrass(coutDesMateriaux(s, inv.materiaux)), (qui, cout) => ({ motif: 'craftMaterialsKo', qui, cout }));
}

/** Refus d'un Talent qu'Apprentissage particulier ne peut pas enseigner au héros : inconnu, ou hors de
 *  `learnableTalents`. LDB 23 l.68 */
function refusDuTalentAApprendre(h: Combatant, cle: IdDeTalentAApprendre, cat: Catalogue): RaisonDuRefus | null {
  const talent = parseRefKey(cle);
  if (!entreeDe('talents', talent.id, cat)) return { motif: 'talentInconnu' };
  if (learnOptionOf(h, cle, cat)) return null;
  const ferme = refusDAcquerirLeTalent(h, talent.id, talent.spec, cat);
  if (ferme) return ferme;
  if (secretFerme(h, 'talent', talent.id, cat)) return { motif: 'progressionRefusee', qui: nomDe(h), quoi: { talent }, raison: { motif: 'secretDuMetier' } };
  return { motif: 'talentNonApprenable', qui: nomDe(h), talent };
}

/** Refus de l'Apprentissage particulier `activiteId`, ouvert (`refusDeLActivite`), AVANT le tirage du tuteur : Talent à apprendre, PX, puis
 *  une bourse sous le tuteur le MOINS cher (`refusDuTuteurAuPlusBas`). Le tirage se juge après. Verdict UNIQUE du geste
 *  et du volet. LDB 23 l.66-72 */
export function refusDApprentissage(s: EtatDInterlude, heroId: string, activiteId: string, talent: IdDeTalentAApprendre): RaisonDuRefus | null {
  const h = herosDe(s, heroId);
  if (!h) return null;
  const cat = catalogueDu(s);
  const opt = learnOptionOf(h, talent, cat);
  if (!opt) return refusDuTalentAApprendre(h, talent, cat);
  if (estDetenu(s, heroId) && !enseignementDeLaGeole(cat)(opt)) return { motif: 'tuteurAbsentDeLaGeole', qui: nomDe(h) };
  return refusDePx(h, opt.xpCost) ?? refusDuTuteurAuPlusBas(s, h, prixDuTuteurALaPeriode(s, heroId, activiteId, opt));
}

/** L'option d'Entraînement (`entrainementOptions`) de clé `cle` (`cleDEntrainement`), ou `undefined` : hors carrière
 *  seulement. */
export function optionDEntrainement(h: Combatant, cle: IdDEntrainement, cat: Catalogue = catalogueDuProcessus()): EntrainementOption | undefined {
  return entrainementOptions(h, cat).find((o) => cleDEntrainement(o) === cle);
}

/** Refus de l'Activité `def` qui exige l'expert (`ActivityDef.expert`, `pourAvancee` pour une Compétence `avancee`) au
 *  héros qui n'en connaît pas, sans modificateur de la période qui l'en dispense (`sansExpert`) ni offre de la période qui
 *  la lui ouvre chez l'artisan (`offreDe`), ni commande chez un artisan connu (`commande-au-comptoir`, MyEdO/game#7875). LDB 23 l.184 ; CRB 048 l.80, l.216 ; CRB 046 l.21 ;
 *  CRB 047 l.49 */
function refusDExpert(s: EtatDInterlude, h: Combatant, def: ActivityDef, avancee: boolean): RaisonDuRefus | null {
  if (h.expertConnu || (def.resolver === 'commande' && regle('commande-au-comptoir', catalogueDu(s))) || !(def.expert === 'requis' || (def.expert === 'pourAvancee' && avancee))) return null;
  const dispense = offreDe(s, h.id, def.id) >= 0 || modificateursDeLActivite(s, h.id, def.id).some((m) => m.sansExpert);
  return dispense ? null : { motif: 'expertRequis', qui: nomDe(h), activite: dataLabel(def.label) };
}

/** Refus de l'Entraînement `activiteId`, ouvert (`refusDeLActivite`), AVANT le tirage du tuteur : option hors carrière, expert, PX, puis une
 *  bourse sous le tuteur le MOINS cher (`refusDuTuteurAuPlusBas`). Verdict UNIQUE du geste et du volet. LDB 23 l.132-136 */
export function refusDEntrainement(s: EtatDInterlude, heroId: string, activiteId: string, cle: IdDEntrainement): RaisonDuRefus | null {
  const h = herosDe(s, heroId);
  if (!h) return null;
  const opt = optionDEntrainement(h, cle, catalogueDu(s));
  if (!opt) return { motif: 'entrainementUnknown', qui: nomDe(h) };
  if (estDetenu(s, heroId) && !enseignementDeLaGeole(catalogueDu(s))(opt)) return { motif: 'tuteurAbsentDeLaGeole', qui: nomDe(h) };
  return refusDExpert(s, h, activiteDeLEdition(h, 'entrainement', catalogueDu(s)), opt.advanced)
    ?? refusDePx(h, opt.xpCost) ?? refusDuTuteurAuPlusBas(s, h, prixDuTuteurALaPeriode(s, heroId, activiteId, opt));
}

/** Refus de Passer commande de l'article `articleId` : Activité (celle de l'édition du héros, `activiteDeLEdition`), expert, puis le
 *  prix de la Construction de l'invention planifiée (`prixDeLaCommande`) hors de la bourse, ou un article inconnu, hors
 *  commerce ou tenu en boutique (`articleACommander`, `orderBlockOf`), un composant absent du sac (`composantsACommander`), puis un prix hors de la bourse.
 *  Verdict UNIQUE de `orderItem` et du volet. LDB 23 l.178-184 ; CRB 048 l.80-84, l.170 ; ZI 13 l.762 */
export function refusDeCommande(s: EtatDInterlude, heroId: string, articleId: IdDArticle): RaisonDuRefus | null {
  const h = herosDe(s, heroId);
  if (!h) return refusDActivite(s, heroId);
  const cat = catalogueDu(s);
  const def = activiteDeLEdition(h, 'commande', cat);
  const refus = refusDeLaGeole(s, heroId, def) ?? refusDActivite(s, heroId, def.id, coutDeLActivite(s, heroId, def)) ?? refusDExpert(s, h, def, false);
  if (refus) return refus;
  if (!inventionsPlanifiees(h, cat).some((x) => x.resultat === articleId)) {
    const article = articleACommander(articleId, cat);
    if (!article) return { motif: 'equipementInconnu', objet: { id: articleId } };
    const block = orderBlockOf(article);
    if (block === 'sans-prix' || block === 'hors-commerce') return { motif: 'orderRefused', raison: outOfTradeReason(article.label) };
    if (block === 'stock-ordinaire' && isTradable(article.availability)) return { motif: 'orderInShops', objet: dataLabel(article.label), disponibilite: article.availability };
    const manque = refusDesComposants(h, articleId, composantsACommander(article), cat);
    if (manque) return manque;
  }
  return refusDeBourse(h, fromBrass(prixDeLaCommande(h, articleId, cat)), (_, cout) => ({ motif: 'orderTooExpensive', cout }));
}

/** Devis d'un dépôt. `refus` : la raison affichée, ou `null` ; `debite` : ce que la bourse paie (sous de
 *  cuivre) ; `depose` : ce que la banque reçoit. */
export interface DevisDeDepot { refus: RaisonDuRefus | null; debite: number; depose: number }

/** Devis d'un dépôt de `montantBrass` : le refus (Activité, règle `operations-bancaires` éteinte, genre fermé à sa Classe, Statut Bronze pour investir, sauf sous
 *  une identité d'emprunt dont la Classe et le Statut l'admettent, `identitesDuTalent`, lieu et mise
 *  minimale du Mécénat, bourse), la somme débitée, et celle RÉELLEMENT déposée après les modificateurs
 *  de la période (`depotsDeLaPeriode`). Devis UNIQUE de `bankDeposit` et du volet. LDB 23 l.164-170, LDB 22 l.40, ACE 12 l.49 ;
 *  CRB 021 l.574-576 */
export function devisDeDepot(s: EtatDInterlude, heroId: string, kind: GenreDeDepot, montantBrass: number): DevisDeDepot {
  const debite = Math.max(1, Math.floor(montantBrass));
  const { pct } = depotsDeLaPeriode(s, heroId);
  const depose = pct ? Math.max(0, Math.floor((debite * (100 + pct)) / 100)) : debite;
  return { refus: refusDeDepot(s, heroId, kind, debite), debite, depose };
}

function refusDeDepot(s: EtatDInterlude, heroId: string, kind: GenreDeDepot, montant: number): RaisonDuRefus | null {
  const refus = refusDeLaGeole(s, heroId) ?? refusDActivite(s, heroId);
  const h = herosDe(s, heroId);
  if (refus || !h) return refus;
  const cat = catalogueDu(s);
  if (!regleActive('operations-bancaires', cat)) return { motif: 'regleEteinte', regle: { id: 'operations-bancaires' } };
  const admises = [{ carriere: h.career, statut: actorStatus(h, cat) }, ...identitesDuTalent(h, cat, true).map((n) => ({ carriere: n.career.id, statut: n.status }))]
    .filter(({ carriere }) => depotPermis(s, dansLaCarriere(h, carriere), kind));
  if (!admises.length) return { motif: 'depotRestreint', qui: nomDe(h) };
  if (kind === 'investir' && admises.every(({ statut }) => statut.tier === 'bronze')) return { motif: 'bankTierKo', qui: nomDe(h) };
  if (kind === 'investir') {
    const sansBanque = refusDInvestir(s);
    if (sansBanque) return sansBanque;
  }
  if (kind === 'mecenat') {
    const def = activiteDeMecenat(catalogueDu(s));
    if (!def || !activityAvailableAt(def, positionDuGroupe(s)?.lieu ?? null)) return { motif: 'mecenatHorsLieu' };
    const min = toBrass(toMoney(def.minInvest ?? {}));
    if (montant < min) return { motif: 'mecenatMin', min: fromBrass(min) };
  }
  return refusDeBourse(h, fromBrass(montant), (qui) => ({ motif: 'depositPurseKo', qui }));
}

/** Les cibles reçues par l'ouverture d'une Activité du catalogue : objet, sort, dépôt, Talent, instance de
 *  Trait psychologique, Source de revenu de l'Entreprise du héros (ADE3 06 l.40, l.46). */
export interface CiblesChoisies { itemUid?: IdDObjet | IdDeTravail; spellId?: IdDeSortAApprendre; groupId?: IdDeGroupe; depotId?: IdDeDepot; talentId?: IdDeTalentAApprendre; traitPsy?: IdDeTraitPsyPorte; animalUid?: IdDePossession; disciplineId?: IdDeDisciplineDeDressage; sourceId?: IdDeSource; identite?: IdDeNiveauDeCarriere; parTalent?: IdDeTalent; chantier?: IdDeChantier; cible?: CleDeCible }

/** Une instance de Trait psychologique visée : son type, et sa Cible si elle en porte une. */
export interface TraitPsyVise { type: string; cible?: RefDeCible }

/** Un Trait psychologique PORTÉ que le joueur peut choisir : sa clé d'instance (`identiteDeCiblage`), le Trait,
 *  et sa visée. */
export interface TraitPsyChoisissable { cle: string; trait: PsychTrait; vise: TraitPsyVise }

/** Les cibles qu'une Activité du catalogue offre au héros : armes inhabituelles non maîtrisées
 *  (ACE 12 l.17-21) ou armes du sac d'une entrée `armeAuChoix` (ADE II 04 l.291), objets non identifiés (ADE II 4 l.41, ACE 12 l.33-42), armures abîmées
 *  qu'un héros sait réparer, ou qu'il sait s'ajuster (`pour`), chacune sous la clé de son travail, `cleDuTravail` (ADE3 24 l.26-30 ; ADE3 22 l.27), sorts payants à mémoriser (ACE 12 l.55), sinon Rituels appris ou qu'un grimoire
 *  porté rend jouables (VDM 02 l.369, l.777),
 *  Traits psychologiques portés quand la réussite en retire un au choix (ADE II 09 l.33). Les objets que teste une bête
 *  possédée sont ceux de son propriétaire. Listes UNIQUES du volet et du geste, vides hors de leur Activité. */
export interface CiblesDActivite {
  armes: ItemInstance[];
  artefacts: ItemInstance[];
  armures: { cle: string; item: ItemInstance; pour?: Combatant }[];
  sorts: { spell: SpellData; domaine?: string; cost?: number }[];
  traitsPsy: TraitPsyChoisissable[];
  /** Les objets à écouler. DSLF 040 l.11 */
  aEcouler: ItemInstance[];
  /** Les objets à graver (`objetsAGraver`). DPG 33 l.7 */
  aGraver: ItemInstance[];
}

export function ciblesDActivite(s: EtatDInterlude, h: Combatant, def: ActivityDef): CiblesDActivite {
  const cat = catalogueDu(s);
  const items = objetsAuMonde(h);
  const armes = items.filter((i) => i.kind === 'melee' || i.kind === 'distance');
  return {
    armes: def.armeAuChoix ? armes : def.resolver === 'masterWeapon'
      ? armes.filter((i) => i.requiresMastery && i.trappingId && !(h.masteredWeapons ?? []).includes(i.trappingId))
      : [],
    artefacts: def.resolver === 'identify' || def.resolver === 'identifyByResearch' ? objetsAuMonde(placeDuHeros(s, possessionEnJeu(s, h.id)?.ownerId ?? h.id)?.heros).filter((i) => i.identified === false) : [],
    armures: def.resolver === 'reparationDArmure'
      ? items.filter((i) => i.kind === 'armor').flatMap((item) => [{ cle: cleDuTravail(item.uid, false), item }, { cle: cleDuTravail(item.uid, true), item, pour: h }].filter((x) => reparationParUnHeros(item, cat, x.pour) !== undefined))
      : [],
    sorts: def.resolver === 'memorizeDiscount' ? learnableSpells(h, cat).filter((x) => x.cost > 0)
      : def.resolver === 'ritualFocus' ? collectionDuCatalogue('spells', cat).filter((spell) => spell.isRitual && (sortsConnus(h, cat).includes(spell.id) || (rituelJouable(spell) && canCastFromGrimoire(h, spell, cat)))).map((spell) => ({ spell }))
        : [],
    traitsPsy: retireUnTraitAuChoix(def) ? acquisDAbord(h, cat) : [],
    aEcouler: objetsAEcouler(s, h, def),
    aGraver: ouvrageDeRuneDe(def) ? objetsAGraver(s, h, cat) : [],
  };
}

/** La réussite de `def` retire-t-elle un Trait psychologique au choix du joueur ? ADE II 09 l.33 */
const retireUnTraitAuChoix = (def: ActivityDef): boolean =>
  (opsDeReussite(def) ?? []).some((o) => o.op === 'removePsychTrait' && !o.psychType);

/** Les ops de scène du Flow de `def`, toutes branches confondues. */
export function opsDuFlow(def: Pick<ActivityDef, 'flow'>): GameOp[] {
  const ops: GameOp[] = [];
  if (def.flow) walkFlow(def.flow, (n) => { if (n.kind === 'effet' && n.effet.type === 'ops') ops.push(...n.effet.ops); });
  return ops;
}
/** L'op par laquelle le Flow de `def` écoule un objet du preneur, que la composition choisit (`objet`). DSLF 040 l.11 ; VDM 03 l.683 */
const opQuiEcoule = (def: Pick<ActivityDef, 'flow'>): Extract<GameOp, { op: 'ecouler' }> | undefined => opsDuFlow(def).flatMap((o) => (o.op === 'ecouler' ? [o] : []))[0];
/** La clientèle de l'objet que la composition `c` de `def` vend à `h`, quand elle se cherche (`ecouler.clientele`). VDM 03 l.685 */
export function clienteleVisee(h: Combatant, def: Pick<ActivityDef, 'flow'>, c: Pick<CompositionDActivite, 'cibles'>, cat: Catalogue): EntreeDuDataset<'trappings'>['clientele'] {
  return opQuiEcoule(def)?.clientele ? entreeDe('trappings', (h.items ?? []).find((i) => i.uid === c.cibles.itemUid)?.trappingId, cat)?.clientele : undefined;
}
/** Les objets de `h` que `def` peut écouler : tous ceux qui ont un prix, ou les seuls dont la clientèle (`clientele`) se trouve là
 *  où il se tient, à la Taille qu'elle demande ou n'importe où (`partout`). DSLF 040 l.11 ; VDM 03 l.683-685 */
function objetsAEcouler(s: EtatDInterlude, h: Combatant, def: ActivityDef): ItemInstance[] {
  const o = opQuiEcoule(def);
  if (!o) return [];
  const cat = catalogueDu(s);
  const objets = objetsAPrix(h, cat);
  if (!o.clientele) return objets;
  const lieu = lieuDuHeros(s, h.id);
  const grand = lieu !== undefined && atteintLaColonne(lieu, conditionCtxDe(s), o.clientele, cat);
  return objets.filter((i) => { const c = entreeDe('trappings', i.trappingId, cat)?.clientele; return c !== undefined && (grand || c.partout === true); });
}
/** Le Flow de `def` joue-t-il une mise, que la composition choisit (`montant`) ? DSLF 040 l.17-19 */
const joueUneMise = (def: Pick<ActivityDef, 'flow'>): boolean => opsDuFlow(def).some((o) => litLeTerme(o, 'mise'));
/** Le Flow de `def` change-t-il le Statut d'un héros au choix (`vise`), dans un sens au choix (`sens`) ? DSLF 040 l.37 */
export const viseUnStatut = (def: Pick<ActivityDef, 'flow'>): boolean => opsDuFlow(def).some((o) => o.op === 'statusMod' && o.aComposer);
/** Le Flow de `def` établit-il une identité d'emprunt, que la composition choisit (`identite`) ? DSLF 040 l.29 */
export const etablitUneIdentite = (def: Pick<ActivityDef, 'flow'>): boolean => opsDuFlow(def).some((o) => o.op === 'identiteDEmprunt');

/** Les Traits psychologiques portés par `h`, un par INSTANCE (type et Cible). */
export function traitsPsyChoisissables(h: Combatant): TraitPsyChoisissable[] {
  const vus = new Map<string, PsychTrait>();
  for (const p of h.psychTraits ?? []) vus.set(identiteDeCiblage(p.type, p.cible), p);
  return [...vus].map(([cle, trait]) => ({ cle, trait, vise: { type: trait.type, ...(trait.cible !== undefined ? { cible: refDeCible(trait.cible) } : {}) } }));
}

/** `x`, un Trait psychologique porté par `h`, est-il acquis : ni de son espèce ni de son profil (`Combatant.traits` sans provenance) ? ADE II 09 l.5 */
function estAcquis(h: Combatant, { cle, trait }: TraitPsyChoisissable, cat: Catalogue): boolean {
  const natifs = parsePsychTraits((h.traits ?? []).filter((x) => !x.src), cat).psychTraits ?? [];
  return trait.src !== undefined || !natifs.some((p) => identiteDeCiblage(p.type, p.cible) === cle);
}
/** Les Traits psychologiques portés par `h`, les acquis (`estAcquis`) les premiers. */
const acquisDAbord = (h: Combatant, cat: Catalogue): TraitPsyChoisissable[] =>
  traitsPsyChoisissables(h).map((x) => ({ x, natif: !estAcquis(h, x, cat) })).sort((a, b) => Number(a.natif) - Number(b.natif)).map(({ x }) => x);
/** L'Activité `def` se donne-t-elle d'office à `h` : celle qui retire un Trait psychologique au choix attend un Trait acquis. ADE II 09 l.33 ; MyEdO/game#7875 */
export const seDonneDOffice = (h: Combatant, def: ActivityDef, cat: Catalogue): boolean =>
  !retireUnTraitAuChoix(def) || traitsPsyChoisissables(h).some((x) => estAcquis(h, x, cat));

/** La visée du Trait psychologique porté par `h` de clé `cle` (`traitsPsyChoisissables`), ou `undefined`. */
export const viseDuTrait = (h: Combatant, cle: IdDeTraitPsyPorte | undefined): TraitPsyVise | undefined =>
  (cle === undefined ? undefined : traitsPsyChoisissables(h).find((x) => x.cle === cle)?.vise);

/** La spécialisation choisie à la composition : l'objet que donne le Flow (`objetASpecialiser`), et l'ouvrage qu'elle
 *  désigne — son id, son nom, et la Difficulté des ingrédients qui modifie les Tests du Flow. VDM 12 l.149, l.364 */
export interface SpecialisationChoisie {
  objet: string;
  ouvrage: Pick<EntreeDuDataset<'trappings'>, 'id' | 'label' | 'difficulteDesIngredients'>;
}

/** Les ops d'issue sous les cibles choisies : le retrait d'un Trait psychologique « de votre choix » vise
 *  l'INSTANCE choisie `vise`, portée ou non (`opSansObjet` juge une instance disparue) ; l'objet à spécialiser, donné sans
 *  spécialisation, reçoit l'ouvrage choisi (`specialisation`). Lu par le verdict et par le Flow de l'Activité
 *  (`flowDeLActivite`). ADE II 09 l.33 ; VDM 12 l.364 */
export function opsCiblees(ops: GameOp[], vise: TraitPsyVise | undefined, specialisation?: SpecialisationChoisie): GameOp[] {
  return ops.map((o): GameOp => {
    if (o.op === 'removePsychTrait' && !o.psychType && vise) return { op: 'removePsychTrait', psychType: { id: vise.type }, ...(vise.cible ? { cible: vise.cible } : {}) };
    return o.op === 'giveTrapping' && o.objet && !o.objet.spec && o.objet.id === specialisation?.objet
      ? { ...o, objet: { ...o.objet, spec: specialisation.ouvrage.id } } : o;
  });
}

/** Ce que la composition choisit hors des cibles et pose dans le Flow d'une entrée d'offre (`flowDeLActivite`) : la sorte
 *  bâtie, sa Bénédiction et sa divinité, l'ouvrage commandé, son Sort ou son Groupe et ses capacités magiques, le navire construit, le montant (mise, Timber ou dette remboursée), la Taille du lieu du groupe,
 *  l'objet trouvé au noir et ce qu'il coûte, l'objet écoulé, la cible désignée, le héros dont le Statut change et dans quel sens, le Statut et la région de l'identité d'emprunt,
 *  ce que des héros investissent dans l'Entreprise fondée ou développée, l'établissement que l'Activité développe, celui qu'elle fait rejoindre, l'objet composé, et ce que
 *  la période ajoute à ses Tests (`periodeDuFlow`). */
export interface ChoixDuFlow {
  batiment?: IdDeSorteDEtablissement; ouvrage?: { id: Id<'trapping'>; spec?: IdDeSort | IdDeGroupe; capacites: readonly Id<'quality'>[] }; benediction?: Id<'spell'>; dieu?: Id<'god'>; possession?: IdDePossessionDuCatalogue; montant?: number; taille?: number;
  entreprise?: ApportsDEntreprise; cible?: RefDeLieu; rejoint?: RefDeLieu; releve?: IdDeSource; contact?: IdDeSorteDeContact; objet?: ObjetCompose;
  auNoir?: Pick<ReturnType<typeof objetsAuNoir>[number], 'id' | 'prix'>; ecoule?: IdDObjet; clientele?: Difficulty; designee?: CibleNommee; vise?: IdDeHeros; sens?: SensDuStatut; identite?: { statut: Status; region?: IdDeRegion };
  periode?: { mods: readonly { label: string; mod: number }[]; dr: number };
}

/** Un terme de Formula que la composition fige en littéral. */
type TermeFige = 'tailleDuLieu' | 'mise' | 'presents';
/** `v` où chaque terme `terme` vaut `valeur`, ou ce qu'elle rend du contenu du terme. Immuable. */
export const figerLeTerme = <T>(v: T, terme: TermeFige, valeur: number | ((contenu: never) => number)): T => {
  if (Array.isArray(v)) return v.map((x) => figerLeTerme(x, terme, valeur)) as T;
  if (!v || typeof v !== 'object') return v;
  if (terme in v) return (typeof valeur === 'number' ? valeur : valeur((v as Record<string, unknown>)[terme] as never)) as T;
  return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, figerLeTerme(x, terme, valeur)])) as T;
};
/** `v` lit-il le terme `terme` ? */
export const litLeTerme = (v: unknown, terme: TermeFige): boolean =>
  Array.isArray(v) ? v.some((x) => litLeTerme(x, terme)) : !!v && typeof v === 'object' && (terme in v || Object.values(v).some((x) => litLeTerme(x, terme)));

/** `v` où chaque Condition `soutien` ne lit que les Contacts de la sorte `contact`. Immuable. DSLF 066 l.32 */
const avecLeContactChoisi = <T>(v: T, contact: IdDeSorteDeContact): T => {
  if (Array.isArray(v)) return v.map((x) => avecLeContactChoisi(x, contact)) as T;
  if (!v || typeof v !== 'object') return v;
  const { kind, contacts } = v as Partial<Extract<Condition, { kind: 'soutien' }>>;
  if (kind === 'soutien' && contacts) return { ...v, contacts: contacts.filter((x) => x === contact) };
  return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, avecLeContactChoisi(x, contact)])) as T;
};

/** Le Flow de l'entrée d'offre `def`, joué sous les cibles choisies `vise`, `specialisation` et les choix `choix` :
 *  chaque feuille d'ops passée par `opsCiblees`, la Bénédiction et sa divinité nommant le sort qu'elle laisse à
 *  l'établissement (`avecLaBenediction`), l'établissement rejoint, l'expédition financée de la mise choisie, l'artefact commandé à ses capacités choisies, la dette remboursée du montant choisi,
 *  chaque Effet `batir` écrit sur la sorte choisie avec sa Bénédiction, sa divinité et les apports de l'Entreprise, le Contact établi de la seule sorte choisie (`etablirUnContact`, Condition `soutien`), chaque Effet `developper` sans
 *  cible écrit sur l'établissement du preneur, ses apports et la Source qu'il relève au choix, le navire donné sur le navire choisi, chacun de ses Tests enjeué à l'Activité (`activityStakeRef`) quand
 *  elle a un enjeu et que le Test ne porte pas déjà le sien, modifié par la Difficulté des ingrédients de l'ouvrage quand
 *  elle n'est pas nulle, ses modificateurs qui lisent la Taille du lieu figés sur elle, retirés sans elle, l'objet à
 *  composer et son prix écrits de l'objet composé, payé à sa remise quand il est introuvable au marché, l'objet écoulé, la
 *  mise figée sur le montant, le héros dont le Statut change et son sens, l'identité d'emprunt. Immuable. AA 12 l.53-57 ; ADE II 09 l.33 ; #1117 ; VDM 12 l.364 ; Lustria 86 l.82 ; Lustria 88 l.9, l.27, l.33, l.39-41, l.76 ; LDB 23 l.118 ; DSLF 040 l.11-37 */
export function flowDeLActivite(
  def: Pick<ActivityDef, 'id' | 'stake'> & { flow: FlowDeScene }, vise: TraitPsyVise | undefined, specialisation?: SpecialisationChoisie, choix: ChoixDuFlow = {},
): FlowDeScene {
  const { batiment, ouvrage: commande, benediction, dieu, possession, montant, taille, entreprise, cible, rejoint, releve, objet, periode, contact, auNoir, ecoule, clientele, designee, vise: heroVise, sens, identite } = choix;
  const enjeu = def.stake ? activityStakeRef(def.id) : undefined;
  const ouvrage = specialisation?.ouvrage;
  const situation = [...(ouvrage?.difficulteDesIngredients ? [{ mod: ouvrage.difficulteDesIngredients, label: ouvrage.label }] : []), ...(periode?.mods ?? [])];
  return reecrireFlow(designee ? avecLaCible(def.flow, designee) : def.flow, (n): FlowDeScene => {
    if (n.kind === 'test') {
      const enjeue = poserEnjeu(n.test, enjeu);
      const visee = clientele === undefined ? enjeue : { ...enjeue, difficulty: clientele };
      const test = contact === undefined ? visee : avecLeContactChoisi(visee, contact);
      const lus = (test.modificateurs ?? []).flatMap((m) => (!litLeTerme(m.mod, 'tailleDuLieu') ? [m] : taille === undefined ? [] : [figerLeTerme(m, 'tailleDuLieu', taille)]));
      const modificateurs = [...lus, ...situation];
      const { modificateurs: _, ...sans } = test;
      const bonusSL = [...(sans.bonusSL ?? []), ...(periode?.dr ? [{ dr: periode.dr }] : [])];
      return { ...n, test: { ...sans, ...(modificateurs.length ? { modificateurs } : {}), ...(bonusSL.length ? { bonusSL } : {}) } };
    }
    const sorte = n.kind === 'effet' && n.effet.type === 'batir' ? n.effet.sortes?.find((x) => x === batiment) : undefined;
    if (n.kind === 'effet' && sorte !== undefined) return { ...n, effet: { type: 'batir', sorte: { id: sorte }, ...(benediction === undefined ? {} : { benediction: { id: benediction } }), ...(dieu === undefined ? {} : { dieu: { id: dieu } }), ...(entreprise ? { entreprise } : {}) } };
    if (n.kind === 'effet' && n.effet.type === 'developper' && !n.effet.cible && cible?.etablissement !== undefined) {
      return { ...n, effet: { type: 'developper', cible: { lieu: { id: cible.lieu }, etablissement: { id: cible.etablissement } }, ...(entreprise ? { entreprise } : {}), ...(releve === undefined ? {} : { releve: { source: releve } }) } };
    }
    if (n.kind === 'effet' && n.effet.type === 'givePossession' && !n.effet.auHasard) {
      const { parmi, fretEnRabais: _, ...don } = n.effet;
      const ref = parmi?.find((x) => x.id === possession);
      return ref ? { ...n, effet: { ...don, ref } } : n;
    }
    if (n.kind !== 'effet' || n.effet.type !== 'ops') return n;
    const change = n.effet.ops.some((o) => o.op === 'statusMod' && o.aComposer);
    const ops = opsCiblees(montant === undefined ? n.effet.ops : figerLeTerme(n.effet.ops, 'mise', montant), vise, specialisation).flatMap((o): GameOp | GameOp[] => {
      if (o.op === 'giveTrapping' && o.aComposer && objet) { const { aComposer: _, ...don } = o; return { ...don, objet: { id: objet.id }, ...(objet.atouts.length ? { qualities: [...objet.atouts] } : {}) }; }
      if (o.op === 'giveTrapping' && o.aComposer && auNoir) { const { aComposer: _, ...don } = o; return [{ ...don, objet: { id: auNoir.id } }, { op: 'money', montant: { brass: -auNoir.prix } }]; }
      if (o.op === 'ecouler' && ecoule !== undefined) return { ...o, objet: ecoule };
      if (o.op === 'statusMod' && o.aComposer && sens !== undefined) { const { aComposer: _, ...mod } = o; return sens === 'relever' ? mod : { ...mod, amount: { times: { of: mod.amount, factor: -1 } }, ...(mod.perSL ? { perSL: { ...mod.perSL, amount: -mod.perSL.amount } } : {}) }; }
      if (o.op === 'identiteDEmprunt' && identite) return { ...o, ...identite };
      if (o.op === 'blessureCritique' && o.severite === 'prixDeLObjet' && objet) return { ...o, severite: objet.prix };
      if (o.op === 'rembourser' && o.montant === undefined && montant !== undefined) return { ...o, montant };
      if (o.op === 'adherer' && !o.etablissement && rejoint?.etablissement !== undefined) return { ...o, etablissement: { lieu: { id: rejoint.lieu }, etablissement: { id: rejoint.etablissement } } };
      if (o.op === 'commanderUnOuvrage' && o.qualites && commande) {
        const { qualites, ...termes } = o;
        return { ...termes, ouvrage: { id: commande.id, ...(commande.spec === undefined ? {} : { spec: commande.spec }), qualites: [...commande.capacites.map((id) => ({ id })), ...qualites] } };
      }
      if (o.op === 'etablirUnContact' && contact !== undefined) return { ...o, sortes: o.sortes.filter((x) => x === contact) };
      if (o.op !== 'financerUneExpedition' || !o.bornes || montant === undefined) return o;
      const { bornes: _, ...financement } = o;
      return { ...financement, mise: montant };
    });
    return { ...n, effet: { ...n.effet, ...(change && heroVise !== undefined ? { heroId: heroVise } : {}), ops: benediction === undefined ? ops : avecLaBenediction(ops, benediction, dieu) } };
  });
}

/** Les sortes d'établissement que bâtit le Flow de `def` (Effet `batir`, `sortes`) : la composition en choisit une
 *  (`batiment`). Lustria 88 l.39-41 */
export function sortesABatir(def: Pick<ActivityDef, 'flow'>): IdDeSorteDEtablissement[] {
  const sortes: IdDeSorteDEtablissement[] = [];
  if (def.flow) walkFlow(def.flow, (n) => { if (n.kind === 'effet' && n.effet.type === 'batir') sortes.push(...(n.effet.sortes ?? [])); });
  return sortes;
}

/** Les sortes de Contact qu'établit le Flow de `def` (op `etablirUnContact`) : la composition en choisit une (`contact`).
 *  DSLF 050 l.7 */
export function contactsAEtablir(def: Pick<ActivityDef, 'flow'>): IdDeSorteDeContact[] {
  return [...new Set(opsDuFlow(def).flatMap((o) => (o.op === 'etablirUnContact' ? o.sortes : [])))];
}

/** Ce que coûte d'établir un Contact de la sorte `sorte`, en sous de cuivre : son Statut. DSLF 050 l.9 */
export const coutDuContact = (sorte: IdDeSorteDeContact, cat: Catalogue): number => {
  const { statut } = garanti(entreeDe('contacts', sorte, cat), sorte, 'sorte de Contact');
  return statusBudgetBrass(statut.tier, statut.standing);
};

/** Les identités qui s'empruntent sous `cat` : les Niveaux des Carrières offertes (`carriereOfferte`). DSLF 040 l.29 ; LDB 10 l.570 */
export const identitesAEmprunter = (cat: Catalogue): NiveauDeCarriere[] =>
  collectionDuCatalogue('careers', cat).filter((c) => carriereOfferte(c, cat)).flatMap((c) => levelsForCareer(c.id, cat));

/** Ce que coûte à `h` de s'établir sous l'identité `niveau`, en sous de cuivre : le maximum de ses Revenus par Standing qui
 *  sépare son Statut de celui de l'identité, plus haut. DSLF 040 l.29 */
export const coutDeLIdentite = (h: Combatant, niveau: IdDeNiveauDeCarriere, cat: Catalogue): number => {
  const sien = actorStatus(h, cat);
  return standingsAGravir(sien, garanti(entreeDe('careerLevels', niveau, cat), niveau, 'identité').status) * toBrass(statusIncomeMax(sien.tier, sien.standing));
};

/** L'objet que compose l'Activité : son id, ses Atouts, un par prise, et son prix arrondi à la couronne d'or la plus proche. AA 12 l.53 */
export interface ObjetCompose { id: string; atouts: ReturnType<typeof qualitesDArtisanat>['atouts']; prix: number }

/** L'objet à composer que donne le Flow de `def` (op `giveTrapping`, `aComposer`) : la composition choisit l'objet et ses
 *  Atouts. AA 12 l.53 */
export function objetAComposer(def: Pick<ActivityDef, 'flow'>): NonNullable<Extract<GameOp, { op: 'giveTrapping' }>['aComposer']> | undefined {
  return opsDuFlow(def).flatMap((o) => (o.op === 'giveTrapping' && o.aComposer ? [o.aComposer] : []))[0];
}

/** Les objets introuvables au marché (`objetsIntrouvables`) que trouve l'Activité qui compose `aComposer`, chacun à ce qu'il
 *  coûte, en sous de cuivre ; aucun pour un objet sous plafond. DSLF 040 l.11 */
export const objetsAuNoir = (aComposer: ReturnType<typeof objetAComposer>, cat: Catalogue): { id: string; label: string; prix: number }[] =>
  (aComposer && 'foisSonPrix' in aComposer ? objetsIntrouvables(cat).map(({ id, label, priceBrass }) => ({ id, label, prix: priceBrass * aComposer.foisSonPrix })) : []);

/** L'objet du commerce `ouvrage` à la Taille où il naît chez `h`, sous les `atouts` ; `undefined` hors du commerce.
 *  AA 12 l.53 ; LDB 60 l.11 ; ADE II 02 l.751 */
export function objetCompose(h: Combatant, ouvrage: string, atouts: readonly IdDeQualiteDArtisanat[], cat: Catalogue): ObjetCompose | undefined {
  const t = findTrappingEnVente(ouvrage, cat);
  const facteur = t && facteurDePrixALaNaissance(t, h.size, cat);
  const prix = t && craftSpecOf(t, facteur, cat) && prixDeLaFiche({ price: t.price, qualities: [...(t.qualities ?? []), ...atouts.map((id) => ({ id }))] }, facteur, cat);
  return prix ? { id: ouvrage, atouts: atouts.flatMap((id) => qualitesDArtisanat(cat).atouts.filter((a) => a === id)), prix: Math.round(toBrass(prix) / PA_PER_CO) } : undefined;
}

/** `n` couronnes d'or. */
const enCouronnes = (n: number): Money => ({ gold: n, silver: 0, brass: 0 });

/** Refus de l'objet que compose `c` : objet à choisir (`conclue`), hors du commerce, plus cher que le plafond de
 *  l'Activité, ou que la bourse du preneur quand il se paie à sa remise. AA 12 l.53 ; DSLF 040 l.11 */
function refusDeLObjetAComposer(h: Combatant, aComposer: NonNullable<ReturnType<typeof objetAComposer>>, c: CompositionDActivite, conclue: boolean, cat: Catalogue): RaisonDuRefus | null {
  if (c.ouvrage === undefined) return conclue ? { motif: 'choixAFaire', choix: 'ouvrage' } : null;
  if ('foisSonPrix' in aComposer) {
    const auNoir = objetsAuNoir(aComposer, cat).find((o) => o.id === c.ouvrage);
    return auNoir ? refusDeBourse(h, fromBrass(auNoir.prix), (_qui, cout) => ({ motif: 'bourseInsuffisante', cout })) : { motif: 'equipementInconnu', objet: { id: c.ouvrage } };
  }
  const objet = objetCompose(h, c.ouvrage, c.atouts, cat);
  if (!objet) return { motif: 'equipementInconnu', objet: { id: c.ouvrage } };
  const maximum = valeurSansActeur(aComposer.plafond, cat);
  return objet.prix > maximum ? { motif: 'objetAuDelaDuPlafond', cout: enCouronnes(objet.prix), plafond: enCouronnes(maximum) } : null;
}

/** La possession au choix que donne le Flow de `def` (Effet `givePossession`, `parmi`) et le fret qui en rabat le prix : la
 *  composition en choisit une (`possession`). Lustria 88 l.33 ; ADE3 69 l.7-11 */
export function possessionAuChoix(def: Pick<ActivityDef, 'flow'>): Pick<Extract<FlowDeScene, { kind: 'effet' }>['effet'] & { type: 'givePossession' }, 'nature' | 'parmi' | 'fretEnRabais'> | undefined {
  let don: ReturnType<typeof possessionAuChoix>;
  if (def.flow) walkFlow(def.flow, (n) => (n.kind === 'effet' && n.effet.type === 'givePossession' && n.effet.parmi && !n.effet.auHasard ? ((don = n.effet), 'stop') : undefined));
  return don;
}

/** Les bornes de la mise de l'expédition que finance le Flow de `def` (op `financerUneExpedition`), en couronnes d'or.
 *  Lustria 88 l.76 */
export function bornesDeLaMise(def: Pick<ActivityDef, 'flow'>): { min: number; max: number } | undefined {
  return opsDuFlow(def).find((o) => o.op === 'financerUneExpedition')?.bornes;
}

/** L'op `commanderUnOuvrage` en donnée du Flow de `def` : l'Activité compose un artefact qu'elle fait faire. ADE II 04 l.83 */
export function commandeDOuvrage(def: Pick<ActivityDef, 'flow'>): Extract<GameOp, { op: 'commanderUnOuvrage' }> | undefined {
  let commande: ReturnType<typeof commandeDOuvrage>;
  if (def.flow) walkFlow(def.flow, (n) => (n.kind === 'effet' && n.effet.type === 'ops' ? ((commande = n.effet.ops.find((o) => o.op === 'commanderUnOuvrage') ?? commande), undefined) : undefined));
  return commande;
}

/** La Possession `t` se commande-t-elle en artefact : d'un genre au prix et au temps de création donnés, elle peut
 *  recevoir une capacité, ou elle est un artefact entier sans elle. ADE II 04 l.36, l.71, l.79 */
export const seCommandeEnArtefact = (t: Pick<TrappingData, 'id' | 'categorie' | 'shield' | 'artefact' | 'specsSource'>, cat: Catalogue): boolean =>
  seCommande(t, cat) && (acheveSansCapacite(t) || capacitesDeLOuvrage(t.id, cat).length > 0);

/** L'artefact `t` est-il entier sans capacité ajoutée, au Sort ou au Groupe que choisit sa commande ? ADE II 04 l.400, l.468 */
export const acheveSansCapacite = (t: Pick<TrappingData, 'artefact' | 'specsSource'>): boolean =>
  !!t.artefact && (!t.specsSource || porteUnSort(t) || viseUnGroupe(t));

/** Les Sorts qu'un artisan lie à un ouvrage commandé : la Magie mineure, les Arcanes et les Domaines des Vents, hors des
 *  Rituels et des Sorts réservés à un Groupe (`sortAccessible`). ADE II 04 l.65, l.402-416 */
export const sortsEnCommande = (cat: Catalogue): EntreeDuDataset<'spells'>[] =>
  collectionDuCatalogue('spells', cat).filter((s) => s.cn !== null && !s.isRitual && sortAccessible([], s, cat)
    && (s.domainId ? !!entreeDe('domains', s.domainId.id, cat)?.windModifiers : s.family === 'mineure' || !!s.commun));

/** L'ouvrage `t` au Sort ou au Groupe et aux capacités que choisit `c`. ADE II 04 l.79 */
export function ouvrageCompose(t: Pick<EntreeDuDataset<'trappings'>, 'id'>, c: Pick<CompositionDActivite, 'atouts' | 'cibles'>, cat: Catalogue): NonNullable<ChoixDuFlow['ouvrage']> {
  const vise = { ouvrage: t.id, cibles: c.cibles };
  const spec = sortDeLOuvrage(vise, cat) ?? groupeDeLOuvrage(vise, cat);
  const capacites = capacitesDeLOuvrage(t.id, cat).flatMap((q) => c.atouts.filter((x) => x === q).map(() => garanti(entreeDe('qualities', q, cat), q, 'capacité magique').id));
  return { id: t.id, ...(spec === undefined ? {} : { spec }), capacites };
}

/** L'artefact que commande `c` (`ouvrageCompose`), sans capacité pour qui en est déjà un (`acheveSansCapacite`) ; `undefined` :
 *  il lui manque l'ouvrage, son Sort ou son Groupe, ou une capacité. ADE II 04 l.79 */
export function ouvrageACommander(def: Pick<ActivityDef, 'flow'>, c: Pick<CompositionDActivite, 'ouvrage' | 'atouts' | 'cibles'>, cat: Catalogue): ChoixDuFlow['ouvrage'] {
  const t = entreeDe('trappings', c.ouvrage, cat);
  if (!commandeDOuvrage(def) || !t) return undefined;
  const ouvrage = ouvrageCompose(t, c, cat);
  const aChoisir = porteUnSort(t) || viseUnGroupe(t);
  return (ouvrage.capacites.length || acheveSansCapacite(t)) && (!aChoisir || ouvrage.spec !== undefined) ? ouvrage : undefined;
}

/** Le prix, en sous de cuivre, de l'artefact `id` à son `spec` et aux `capacites`, que `h` commande par `def` : son prix de création, à sa
 *  Taille, relevé des Qualités que la commande ajoute ; `undefined` : hors commerce. ADE II 04 l.25-36, l.79 */
export function prixDeLArtefactCommande(h: Combatant, def: Pick<ActivityDef, 'flow'>, { id, spec, capacites }: NonNullable<ChoixDuFlow['ouvrage']>, cat: Catalogue): number | undefined {
  const t = findTrappingEnVente(id, cat);
  const cote = t && ouvrageDArtisanat(t, { atouts: capacites, defauts: [], sort: porteUnSort(t) ? spec : undefined }, h.size, cat);
  const prix = cote && cote.priceBrass !== null && prixDeLaFiche({ price: fromBrass(cote.priceBrass), qualities: commandeDOuvrage(def)?.qualites }, undefined, cat);
  return prix ? toBrass(prix) : undefined;
}

/** Refus du Sort `spellId` que porte l'ouvrage commandé : à choisir quand la composition se conclut, puis hors de
 *  `sortsEnCommande`. */
const refusDuSortCommande = (spellId: IdDeSort | undefined, conclue: boolean, cat: Catalogue): RaisonDuRefus | null =>
  (spellId === undefined ? conclue ? { motif: 'choixAFaire', choix: 'sort' } : null
    : sortsEnCommande(cat).some((x) => x.id === spellId) ? null : { motif: 'sortHorsCommande', sort: { id: spellId } });

/** Refus de l'artefact que commande à `h` la composition `c` de `def`, hors de son prix : ouvrage à choisir, inconnu, d'un genre sans
 *  prix ni temps de création, Sort ou Groupe, puis capacité à choisir, hors commerce, composant absent du sac. ADE II 04 l.71, l.79-85 ;
 *  ZI 13 l.762 */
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

/** Le genre d'artefact de `t` a-t-il un prix et un temps de création ? ADE II 04 l.71 */
function seCommande(t: Pick<TrappingData, 'categorie' | 'shield' | 'artefact'>, cat: Catalogue): boolean {
  const genre = genreDArtefactDe(t, cat);
  return genre?.cout !== undefined && genre.semaines !== undefined;
}

/** Le prix, en sous de cuivre, du navire `vehicule` du catalogue. Lustria 88 l.33 */
const prixDuNavire = (vehicule: string, cat: Catalogue): number =>
  toBrass(priceToMoney(garanti(entreeDe('vehicles', vehicule, cat)?.purchase?.price, vehicule, 'prix du navire à construire')));

/** Les bornes du montant de la composition `c` de `def` prise par `heroId` : la mise de l'expédition (`bornesDeLaMise`),
 *  la dette de l'Entreprise du preneur qu'elle rembourse, d'un sou à toute la dette, ou le fret qui rabat le prix du navire
 *  choisi, de 0 au fret du lieu du groupe et au plus que le prix du navire n'en couvre ; `undefined` sans montant à
 *  choisir ; la mise du jeu, d'un sou à toute sa bourse. Lustria 88 l.33, l.76 ; ADE3 07 l.15 ; DSLF 040 l.17 */
export function bornesDuMontant(s: EtatDInterlude, heroId: string, def: ActivityDef, c: Pick<CompositionDActivite, 'possession'>): { min: number; max: number } | undefined {
  const mise = bornesDeLaMise(def);
  if (mise) return mise;
  if (joueUneMise(def)) return { min: 1, max: toBrass(bourseOf(garanti(herosDe(s, heroId), heroId, 'preneur'))) };
  if (rembourseLaDette(def)) {
    const dette = detteDuPreneur(s, heroId);
    return dette ? { min: 1, max: dette.montant } : undefined;
  }
  const rabais = possessionAuChoix(def)?.fretEnRabais;
  const ici = lieuDuGroupe(s);
  if (!rabais || c.possession === undefined) return undefined;
  const parUnite = toBrass(toMoney(rabais.parUnite));
  return { min: 0, max: Math.min(ici ? fretDuLieu(s, ici.id, rabais.fret.id) : 0, Math.floor(prixDuNavire(c.possession, catalogueDu(s)) / parUnite)) };
}

/** Les apports, en sous de cuivre, que paient leurs héros à la prise d'une entrée composée qui finance une Entreprise
 *  (`conclureLaPrise`, `payWithAllocation`). ADE3 06 l.24 ; ADE3 08 l.7 */
export interface AllocationDeLaComposition { debits: Record<IdDeHeros, number> }

/** Le prix `prix` d'une entrée d'offre que paie le héros `heroId`, une part de son établissement (`deLEntreprise`) lue à
 *  l'état. DSLF 059 l.17-25 */
function prixDeLActivite(s: Jeu, heroId: string, prix: NonNullable<ActivityDef['prix']>): PrixSansTirage {
  const { montant } = prix;
  return { ...prix, montant: 'deLEntreprise' in montant ? { brass: toBrass(resoudreLePrix(s, { ...prix, montant }, heroId).montant) } : montant };
}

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
  if (def.prix) return prixDeLActivite(s, heroId, def.prix);
  if (niveauAFinancer(s, heroId, def, c)) return { debits: Object.fromEntries(Object.entries(apportsDeLaComposition(heroId, c)).filter(([, n]) => n > 0)) };
  if (c.batiment !== undefined) return niveauQuiSuit({}, entreeDe('lieuxServices', c.batiment, cat)?.niveaux)?.cout;
  if (c.contact !== undefined) return { montant: { brass: coutDuContact(c.contact, cat) }, payeur: 'heros' };
  const ref = etablissementADevelopper(s, heroId, def);
  const developpe = ref && etablissementDe(s.worldMap, ref);
  if (developpe) return niveauQuiSuit(developpe, entreeDe('lieuxServices', developpe.kind.id, cat)?.niveaux)?.cout;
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
    ...(rabais && pris > 0 ? { objets: [{ fret: rabais.fret, enc: pris }] } : {}),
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

/** L'Effet `developper` sans `cible` du Flow de `def` : il développe un établissement de son preneur. */
function developpementDuPreneur(def: Pick<ActivityDef, 'flow'>): Extract<FlowDeScene, { kind: 'effet' }>['effet'] & { type: 'developper' } | undefined {
  let effet: ReturnType<typeof developpementDuPreneur>;
  if (def.flow) walkFlow(def.flow, (n) => (n.kind === 'effet' && n.effet.type === 'developper' && !n.effet.cible ? ((effet = n.effet), 'stop') : undefined));
  return effet;
}

/** L'Activité `def` développe-t-elle l'Entreprise de son preneur (un Effet `developper` sans `cible` ni `sorte`) ? ADE3 08 l.5 */
export function developpeLEntreprise(def: Pick<ActivityDef, 'flow'>): boolean {
  const effet = developpementDuPreneur(def);
  return effet !== undefined && !effet.sorte;
}

/** L'établissement que développe l'Activité `def` prise par `heroId` : celui de la `sorte` de son Effet `developper` qu'il
 *  tient dans la ville du groupe (`bienDuHeros`), sinon son Entreprise ; `undefined` : aucun, ou elle n'en développe pas.
 *  PUR. ADE3 08 l.5 ; DSLF 059 l.13 */
export function etablissementADevelopper(s: EtatDInterlude, heroId: string, def: Pick<ActivityDef, 'flow'>): RefDeLieu | undefined {
  const effet = developpementDuPreneur(def);
  return effet && (effet.sorte ? bienDuHeros(s, heroId, effet.sorte.id) : entrepriseDuHeros(s, heroId));
}

/** L'Activité `def` rembourse-t-elle la dette de l'Entreprise de son preneur (op `rembourser`) ? ADE3 07 l.15 */
export function rembourseLaDette(def: Pick<ActivityDef, 'flow'>): boolean {
  let rembourse = false;
  if (def.flow) walkFlow(def.flow, (n) => (n.kind === 'effet' && n.effet.type === 'ops' && n.effet.ops.some((o) => o.op === 'rembourser') ? ((rembourse = true), 'stop') : undefined));
  return rembourse;
}

/** La dette de l'Entreprise du héros `heroId` (`entrepriseDuHeros`) ; `undefined` : il n'en gère aucune, ou elle ne doit
 *  rien. PUR. */
const detteDuPreneur = (s: EtatDInterlude, heroId: string): DetteDEntreprise | undefined => {
  const ref = entrepriseDuHeros(s, heroId);
  return ref && entrepriseDe(s, ref)?.dette;
};

/** Le niveau à crédit que finance une composition : sa sorte, son coût et son crédit, en sous de cuivre, les créanciers
 *  que suggère la sorte, et l'établissement de l'Entreprise qui se développe. ADE3 06 l.24 ; ADE3 08 l.7 */
export interface NiveauAFinancer extends NiveauACredit { sorte: IdDeSorteDEtablissement; entreprise?: RefDeLieu }

/** Le niveau à crédit (`credit`) que finance la composition `c` de `def` prise par `heroId` : le niveau 1 de la sorte
 *  qu'elle bâtit, ou le niveau suivant de l'Entreprise du preneur qu'elle développe (`entrepriseDuHeros`) ; `undefined`
 *  sans niveau à crédit. PUR. ADE3 06 l.24 ; ADE3 08 l.5-7 */
export function niveauAFinancer(s: EtatDInterlude, heroId: string, def: ActivityDef, c: Pick<CompositionDActivite, 'batiment'>): NiveauAFinancer | undefined {
  const ref = etablissementADevelopper(s, heroId, def);
  const service = ref && etablissementDe(s.worldMap, ref);
  const sorte = service ? service.kind.id : sortesABatir(def).length ? c.batiment : undefined;
  const entree = sorte === undefined ? undefined : entreeDe('lieuxServices', sorte, catalogueDu(s));
  const niveau = entree && niveauACredit(entree, niveauQuiSuit(service ?? {}, entree.niveaux));
  return niveau && { ...niveau, sorte: entree.id, ...(ref ? { entreprise: ref } : {}) };
}

/** Les apports de la composition `c`, en sous de cuivre, par héros : ceux de ses associés et celui du preneur `heroId`,
 *  nul s'il n'en règle pas ; chacun est investisseur de l'Entreprise. ADE3 06 l.22, l.24 ; ADE3 12 l.19 */
export const apportsDeLaComposition = (heroId: string, c: Pick<CompositionDActivite, 'apports'>): Record<IdDeHeros, number> =>
  ({ ...c.apports, [heroId]: c.apports?.[heroId] ?? 0 });

/** La Compétence que la composition `c` choisit pour l'atelier de l'Entreprise qu'elle fonde. ADE3 11 l.19 */
export function competenceDeLaComposition(c: Pick<CompositionDActivite, 'competence'>): RefDesignee | undefined {
  if (c.competence === undefined) return undefined;
  const { id, spec } = parseRefKey(c.competence);
  return spec ? { id, spec } : { id };
}

/** Refus de financer le niveau à crédit que finance la composition `c` de `def` prise par `heroId` (`niveauAFinancer`) :
 *  un associé qui gère une autre Entreprise ; un apport que la bourse de son héros ne couvre pas ; des apports au-delà du
 *  coût ; puis, la composition conclue, des apports sous l'apport minimal et un créancier à choisir parmi ceux de la sorte
 *  quand ils ne couvrent pas le coût, et la Compétence de l'atelier qu'il ouvre (`refusDeLaCompetence`). Sans niveau à
 *  crédit, aucun. ADE3 06 l.22, l.24 ; ADE3 08 l.7 ; ADE3 11 l.19 */
function refusDuFinancement(s: EtatDInterlude, heroId: string, def: ActivityDef, c: CompositionDActivite, conclue: boolean): RaisonDuRefus | null {
  const niveau = niveauAFinancer(s, heroId, def, c);
  if (!niveau) return null;
  const apports = apportsDeLaComposition(heroId, c);
  const sienne = niveau.entreprise && cleDuNoeud(niveau.entreprise);
  for (const [id, n] of Object.entries(apports)) {
    const h = herosDe(s, id);
    if (!h) return { motif: 'herosAbsentDuGroupe' };
    const geree = entrepriseDuHeros(s, id);
    if (geree && cleDuNoeud(geree) !== sienne) return { motif: 'dejaInvestisseur', qui: nomDe(h) };
    const bourse = refusDeBourse(h, fromBrass(n), (qui, cout) => ({ motif: 'apportHorsBourse', qui, cout }));
    if (bourse) return bourse;
  }
  // ADE3 09 l.51
  const somme = Object.values(apports).reduce((x, n) => x + n, 0);
  if (niveau.entreprise && somme < niveau.cout && modificateursDuGenre(s, heroId, 'financementInterdit').length) return { motif: 'financementInterdit' };
  return refusDesApports(niveau, somme, c.creancier, conclue)
    ?? refusDeLaCompetence(niveau, competenceDeLaComposition(c), catalogueDu(s), conclue);
}

/** Refus de développer l'Entreprise du preneur `heroId` : il n'en gère aucune, sa dette court sans que l'offre de la
 *  période qu'il prend l'en dispense (`malgreLaDette`), puis le refus de développer son établissement
 *  (`refusDeDevelopper`), son financement (`refusDuFinancement`) et la Source que le niveau relève au choix
 *  (`refusDuReleve`). ADE3 06 l.46 ; ADE3 08 l.5-9 ; ADE3 09 l.103 */
function refusDeDevelopperLEntreprise(s: EtatDInterlude, heroId: string, def: ActivityDef, c: CompositionDActivite, conclue: boolean): RaisonDuRefus | null {
  const ref = entrepriseDuHeros(s, heroId);
  if (!ref) return { motif: 'sansEntreprise', qui: nomDuHeros(s, heroId) };
  if (entrepriseDe(s, ref)?.dette && !offrePrise(s, heroId, def.id)?.malgreLaDette) return { motif: 'detteEnCours' };
  return refusDeDevelopper(s, ref) ?? refusDuFinancement(s, heroId, def, c, conclue) ?? refusDuReleve(s, ref, c.cibles.sourceId, conclue);
}

/** Refus de développer l'établissement que tient le preneur `heroId` (`etablissementADevelopper`) : il n'en tient aucun de
 *  cette sorte dans la ville du groupe, puis le refus de le développer (`refusDeDevelopper`) et le prix de la composition
 *  (`prixDeLaComposition`). DSLF 059 l.5, l.13 */
function refusDeDevelopperLeBien(s: EtatDInterlude, heroId: string, def: ActivityDef, c: CompositionDActivite): RaisonDuRefus | null {
  const ref = etablissementADevelopper(s, heroId, def);
  return (ref ? refusDeDevelopper(s, ref) : { motif: 'pasUnEtablissement' }) ?? refusDuPrixDeLaComposition(s, heroId, def, c);
}

/** Refus de la Source `sourceId` que relève au choix le niveau suivant de l'Entreprise de l'établissement `ref` : à choisir
 *  (`conclue`) parmi ses Sources à ce niveau (`sourcesARelever`) quand il en relève une. ADE3 06 l.46 */
function refusDuReleve(s: EtatDInterlude, ref: RefDeLieu, sourceId: IdDeSource | undefined, conclue: boolean): RaisonDuRefus | null {
  const aRelever = sourcesARelever(s, ref);
  if (!aRelever || (sourceId === undefined && !conclue)) return null;
  return aRelever.sources.some((x) => x.id === sourceId) ? null : { motif: 'choixAFaire', choix: 'sourceARelever' };
}

/** Refus de la divinité et de la Bénédiction que choisit la composition `c` pour la structure qu'elle bâtit, quand sa
 *  sorte la lit (`litLaBenediction`) : à choisir (`conclue`), la divinité parmi celles qui en donnent
 *  (`divinitesABatir`), puis la Bénédiction parmi les siennes (`benedictionsABatir`). Lustria 86 l.82 ; #6733 */
function refusDeLaBenediction(s: EtatDInterlude, c: CompositionDActivite, conclue: boolean): RaisonDuRefus | null {
  const cat = catalogueDu(s);
  if (c.batiment === undefined || !litLaBenediction(c.batiment, cat)) return null;
  if (c.dieu === undefined) return conclue ? { motif: 'choixAFaire', choix: 'dieu' } : null;
  if (!divinitesABatir(cat).some((id) => id === c.dieu)) return { motif: 'choixAFaire', choix: 'dieu' };
  if (c.benediction === undefined) return conclue ? { motif: 'choixAFaire', choix: 'benediction' } : null;
  return benedictionsABatir(cat, c.dieu).some((id) => id === c.benediction) ? null : { motif: 'choixAFaire', choix: 'benediction' };
}

/** Les divinités que choisit la composition d'une structure qui lit la Bénédiction : celles qui en donnent
 *  (`gods.json › blessings`) sans les laisser au choix du fidèle (`prieresAuChoix`). #6733 ; LDB 41 l.5 ; ADE3 53 l.11-13 */
export const divinitesABatir = (cat: Catalogue): Id<'god'>[] => collectionDuCatalogue('gods', cat).filter((g) => g.blessings.length > 0 && !g.prieresAuChoix).map((g) => g.id);

/** Les Bénédictions de la divinité `dieu` que choisit la composition d'une structure qui la lit (`gods.json › blessings`).
 *  Lustria 86 l.82 ; #6733 ; LDB 41 l.5 */
export const benedictionsABatir = (cat: Catalogue, dieu: IdDeDieu | undefined): Id<'spell'>[] =>
  (dieu === undefined ? [] : entreeDe('gods', dieu, cat)?.blessings ?? []);

/** L'Activité `def` laisse-t-elle un sort à l'établissement que choisit sa composition (`laisseLaBenediction`) ?
 *  Lustria 88 l.27 */
export function laisseLaBenedictionALEtablissement(def: Pick<ActivityDef, 'flow'>): boolean {
  let laisse = false;
  if (def.flow) walkFlow(def.flow, (n) => { if (n.kind === 'effet' && n.effet.type === 'ops' && n.effet.ops.some(laisseLaBenediction)) laisse = true; });
  return laisse;
}

/** Les établissements bâtis en fonction du lieu du groupe dont la sorte lit la Bénédiction qu'ils portent (`litLaBenediction`), que
 *  choisit la composition d'une Activité qui la lit (`laisseLaBenedictionALEtablissement`). Lustria 88 l.27 */
export function etablissementsBenis(s: EtatDInterlude): PlaceService[] {
  const ici = lieuDuGroupe(s);
  const monde = conditionCtxDe(s).monde;
  if (!ici || !monde) return [];
  const vacants = structuresVacantes(ici, monde);
  return etablissementsBatis(ici, (ici.services ?? []).map((sv) => sv.kind.id), monde.cat).filter((sv) => sv.benediction && litLaBenediction(sv.kind.id, monde.cat) && !vacants.has(sv.id));
}

/** La sorte d'établissement que l'Activité `def` fait rejoindre à son preneur (op `adherer`). DSLF 061 l.11 */
export function sorteARejoindre(def: Pick<ActivityDef, 'flow'>): IdDeSorteDEtablissement | undefined {
  let sorte: IdDeSorteDEtablissement | undefined;
  if (def.flow) walkFlow(def.flow, (n) => { if (n.kind === 'effet' && n.effet.type === 'ops') for (const o of n.effet.ops) if (o.op === 'adherer') sorte = o.sorte.id; });
  return sorte;
}

/** L'Activité `def` vise-t-elle un établissement au choix de sa composition ? Lustria 88 l.27 ; DSLF 061 l.11 */
export function viseUnEtablissement(def: Pick<ActivityDef, 'flow'>): boolean {
  return laisseLaBenedictionALEtablissement(def) || sorteARejoindre(def) !== undefined;
}

/** Un établissement que vise une Activité, son nœud, et la clé qui le choisit (`cleDuNoeud`). */
export interface EtablissementVise { ref: RefDeLieu; service: PlaceService }

/** Les établissements que l'Activité `def` prise par `heroId` peut viser : ceux de la ville qu'elle lui fait rejoindre
 *  (`etablissementsARejoindre`), ou ceux du lieu dont elle laisse la Bénédiction (`etablissementsBenis`). Lustria 88 l.27 ;
 *  DSLF 061 l.11 */
export function etablissementsAViser(s: EtatDInterlude, heroId: string, def: Pick<ActivityDef, 'flow'>): EtablissementVise[] {
  const sorte = sorteARejoindre(def);
  if (sorte !== undefined) return etablissementsARejoindre(s, heroId, sorte);
  const ici = lieuDuGroupe(s);
  return ici && laisseLaBenedictionALEtablissement(def) ? etablissementsBenis(s).map((service) => ({ ref: { lieu: ici.id, etablissement: service.id }, service })) : [];
}

/** L'établissement que vise la composition `c` de `def` : celui qu'elle choisit, sinon le seul que l'Activité peut viser
 *  (`etablissementsAViser`). Lustria 88 l.27 ; DSLF 061 l.11 */
export function etablissementDeLaComposition(s: EtatDInterlude, heroId: string, def: Pick<ActivityDef, 'flow'>, c: Pick<CompositionDActivite, 'etablissement'>): EtablissementVise | undefined {
  const vises = etablissementsAViser(s, heroId, def);
  return c.etablissement === undefined ? (vises.length === 1 ? vises[0] : undefined) : vises.find(({ ref }) => cleDuNoeud(ref) === c.etablissement);
}

/** La Bénédiction de la composition `c` de `def` et sa divinité : celles qu'elle choisit pour la structure qu'elle bâtit,
 *  sinon celles de l'établissement qu'elle vise quand l'Activité lui laisse un sort. Lustria 86 l.82 ; Lustria 88 l.27 ;
 *  #6733 */
export function benedictionDeLaComposition(s: EtatDInterlude, heroId: string, def: Pick<ActivityDef, 'flow'>, c: CompositionDActivite): Pick<ChoixDuFlow, 'benediction' | 'dieu'> {
  if (c.benediction !== undefined) {
    const dieu = divinitesABatir(catalogueDu(s)).find((id) => id === c.dieu);
    const benediction = benedictionsABatir(catalogueDu(s), dieu).find((id) => id === c.benediction);
    return dieu && benediction ? { benediction, dieu } : {};
  }
  const sv = laisseLaBenedictionALEtablissement(def) ? etablissementDeLaComposition(s, heroId, def, c)?.service : undefined;
  return sv?.benediction ? { benediction: sv.benediction.id, ...(sv.dieu ? { dieu: sv.dieu.id } : {}) } : {};
}

/** La spécialisation que la composition de `def` choisit, l'ouvrage `ouvrage` posé : l'objet que donne son Flow
 *  (`objetASpecialiser`) et l'entrée de l'ouvrage ; `undefined` sans l'un d'eux. VDM 12 l.364 */
export function specialisationChoisie(def: Pick<ActivityDef, 'flow'>, ouvrage: string | undefined, cat: Catalogue): SpecialisationChoisie | undefined {
  const objet = def.flow && objetASpecialiser(def.flow, cat);
  const entree = ouvrage === undefined ? undefined : entreeDe('trappings', ouvrage, cat);
  return objet && entree ? { objet: objet.id, ouvrage: entree } : undefined;
}

/** L'objet que la réussite du Flow `flow` donne sans spécialisation, quand son trapping déclare le registre qui la
 *  désigne (`specsSource`) : la composition la choisit (`ouvrage`). VDM 12 l.364 */
export function objetASpecialiser(flow: FlowDeScene, cat: Catalogue): (EntreeDuDataset<'trappings'> & { specsSource: SpecsSource }) | undefined {
  for (const o of opsHorsDeLEchec(flow)) {
    const objet = o.op === 'giveTrapping' && o.objet && !o.objet.spec ? entreeDe('trappings', o.objet.id, cat) : undefined;
    if (objet?.specsSource) return { ...objet, specsSource: objet.specsSource };
  }
  return undefined;
}

/** Les ouvrages que la composition de `def` peut choisir : le pool du registre de l'objet que donne son Flow
 *  (`objetASpecialiser`). VDM 12 l.364 */
export function ouvragesASpecialiser(def: Pick<ActivityDef, 'flow'>, cat: Catalogue): string[] {
  const objet = def.flow && objetASpecialiser(def.flow, cat);
  return objet ? poolDeSpecs({ specsSource: objet.specsSource }, cat) : [];
}

/** Refus de l'ouvrage `ouvrage` que vise la spécialisation de l'objet `objet` : ouvrage à choisir (`conclue`), hors du
 *  pool de l'objet, puis, sous `ingredients-a-proximite`, un ouvrage dont aucun milieu ne se trouve là où se
 *  tient le groupe (`milieuxAuSite`) — sans milieu, il n'en a aucun. VDM 12 l.147, l.364 ; VDM 02 l.800 */
function refusDeLOuvrageASpecialiser(
  s: EtatDInterlude, objet: EntreeDuDataset<'trappings'> & { specsSource: SpecsSource }, ouvrage: string | undefined, conclue: boolean,
): RaisonDuRefus | null {
  const cat = catalogueDu(s);
  if (ouvrage === undefined) return conclue ? { motif: 'specialisationDOuvrageAChoisir', source: dataLabel(nomDeLaSourceDeSpecs(objet.specsSource)) } : null;
  if (!poolDeSpecs({ specsSource: objet.specsSource }, cat).includes(ouvrage)) return { motif: 'ouvrageHorsDuRegistre', objet: { id: ouvrage } };
  if (!regle('ingredients-a-proximite', cat)) return null;
  const choisi = garanti(entreeDe('trappings', ouvrage, cat), ouvrage, 'ouvrage à spécialiser');
  if (!choisi.milieux) return { motif: 'ingredientsSansEmplacement', objet: dataLabel(choisi.label) };
  return trouveDans(milieuxAuSite(s.worldMap, ouSeTient(s), cat), choisi.milieux, cat) ? null : { motif: 'ingredientsLoin', objet: dataLabel(choisi.label) };
}

/** Le Savoir (Magie) qu'exige l'identification d'un artefact, ou `undefined`. ADE II 4 l.41 */
export const savoirDeLaMagie = (h: Combatant, cat: Catalogue): Combatant['skills'][number] | undefined =>
  (possesses(h, SAVOIR_MAGIE, cat) ? h.skills.find((k) => refCouvre(SAVOIR_MAGIE, k)) : undefined);
const SAVOIR_MAGIE = { id: 'savoir', spec: 'magie' } as const;

/** Refus d'une cible : liste vide (`vide`), ou, la cible choisie (`choisie`), cible hors de la liste (`horsListe`). */
function refusDeCible(ids: string[], id: string | undefined, vide: RaisonDuRefus, horsListe: RaisonDuRefus, choisie: boolean): RaisonDuRefus | null {
  if (!ids.length) return vide;
  return !choisie || (id != null && ids.includes(id)) ? null : horsListe;
}

/** Ops que pose une RÉUSSITE de l'Activité : celles de son Flow hors des branches d'échec (entrée d'offre), sinon
 *  `onSuccess` et ses bandes de succès ou sans `on` qu'un succès peut atteindre ; `null` si un résolveur, un ouvrage, un rendu de
 *  dépôt ou une issue de bataille la résout : son effet ne se lit pas en ops. Lu par le verdict et par l'Activité que la
 *  période compte aux Revenus. CRB 046 l.49 */
export function opsDeReussite(def: ActivityDef): GameOp[] | null {
  if (def.flow) return opsHorsDeLEchec(def.flow);
  const bandes = (def.outcomes ?? []).filter((b) => b.on === 'reussite' || (b.on == null && (b.maxSL == null || b.maxSL >= 0)));
  const horsOps = bandes.some((b) => b.resolver || b.payoutPct != null || b.battle?.length);
  if (horsOps || ((def.resolver || def.ouvrage) && !def.outcomes?.length && !def.onSuccess?.length)) return null;
  return [...(def.onSuccess ?? []), ...bandes.flatMap((b) => b.ops ?? [])];
}

/** Les ops des feuilles de `flow` qu'aucune branche d'échec d'un Test ne porte : ce qu'une réussite peut poser. */
function opsHorsDeLEchec(flow: FlowDeScene): GameOp[] {
  const ops: GameOp[] = [];
  walkFlow(flow, (n, chemin) => {
    if (chemin[chemin.length - 1] === 'echec') return 'ignorer';
    if (n.kind === 'effet' && n.effet.type === 'ops') ops.push(...n.effet.ops);
  });
  return ops;
}

/** Refus d'une Activité dont la RÉUSSITE, sous la cible choisie, n'aurait rien à changer au héros
 *  (`reussiteSansObjet`, jugée avant le jet). ACE 12 l.15, ADE II 09 l.33 */
function refusDeReussiteSansObjet(h: Combatant, def: ActivityDef, opts: CiblesChoisies): RaisonDuRefus | null {
  const raison = reussiteSansObjet(h, opsCiblees(opsDeReussite(def) ?? [], viseDuTrait(h, opts.traitPsy)), { avantLeJet: true, source: { kind: 'activite', id: def.id } });
  return raison ? { motif: 'reussiteSansObjet', qui: nomDe(h), activite: dataLabel(def.label), sansObjet: raison } : null;
}

/** Refus de la cible d'une Activité du catalogue : celle de son résolveur, puis le Trait psychologique au choix ; avant le
 *  choix de ses cibles (`choisie` faux), seule une cible qui manque au héros la ferme. L'Activité offerte au familier
 *  (`activiteOfferte` `auFamilier`) vise un familier créé du héros. VDM 02 l.783 */
function refusDeCibleDActivite(s: EtatDInterlude, h: Combatant, def: ActivityDef, opts: CiblesChoisies, choisie: boolean): RaisonDuRefus | null {
  const cibles = ciblesDActivite(s, h, def);
  const ecoule = opQuiEcoule(def);
  if (opsDeReussite(def)?.some((o) => o.op === 'activiteOfferte' && o.auFamilier)) {
    return refusDeCible(animauxDuHeros(s, h, { auFamilier: true }).map((p) => p.uid), opts.animalUid, { motif: 'aucunFamilierAAmeliorer', qui: nomDe(h) }, { motif: 'choixAFaire', choix: 'familier' }, choisie);
  }
  return refusDeCibleDuResolveur(s, h, def, cibles, opts, choisie)
    ?? (retireUnTraitAuChoix(def) ? refusDeCible(cibles.traitsPsy.map((x) => x.cle), opts.traitPsy, { motif: 'noPsychTrait', qui: nomDe(h) }, { motif: 'psychTraitNotTarget', qui: nomDe(h) }, choisie) : null)
    ?? (ecoule ? refusDeCible(cibles.aEcouler.map((i) => i.uid), opts.itemUid, { motif: ecoule.clientele ? 'aucunProduitAVendreIci' : 'aucunObjetAEcouler', qui: nomDe(h) }, { motif: 'choixAFaire', choix: 'objet' }, choisie) : null);
}

function refusDeCibleDuResolveur(s: EtatDInterlude, h: Combatant, def: ActivityDef, cibles: CiblesDActivite, opts: CiblesChoisies, choisie: boolean): RaisonDuRefus | null {
  if (fabriqueDuCatalogue(def) && !chantierVise(s, h, def, opts)) return { motif: 'craftNone', qui: nomDe(h) };
  if (def.armeAuChoix) return refusDeCible(cibles.armes.map((i) => i.uid), opts.itemUid, { motif: 'sansArme', qui: nomDe(h) }, { motif: 'choixAFaire', choix: 'arme' }, choisie);
  switch (def.resolver) {
    case 'dressageAnimal': return refusDeDressage(s, h, def, opts, choisie);
    case 'masterWeapon': return refusDeCible(cibles.armes.map((i) => i.uid), opts.itemUid, { motif: 'noWeaponToMaster', qui: nomDe(h) }, { motif: 'weaponNotTarget', qui: nomDe(h) }, choisie);
    case 'identify':
      return refusDeCible(cibles.artefacts.map((i) => i.uid), opts.itemUid, { motif: 'noArtefact', qui: nomDe(h) }, { motif: 'artefactNotTarget', qui: nomDe(h) }, choisie)
        ?? (savoirDeLaMagie(h, catalogueDu(s)) ? null : { motif: 'noSavoirMagie', qui: nomDe(h) });
    case 'identifyByResearch': return refusDeCible(cibles.artefacts.map((i) => i.uid), opts.itemUid, { motif: 'noArtefact', qui: nomDe(h) }, { motif: 'artefactNotTarget', qui: nomDe(h) }, choisie);
    case 'reparationDArmure':
      return refusDeCible(cibles.armures.map((x) => x.cle), opts.itemUid, { motif: 'noArmourToRepair', qui: nomDe(h) }, { motif: 'armourNotTarget', qui: nomDe(h) }, choisie)
        ?? refusDuTravail(s, h, cibles.armures.find((x) => x.cle === opts.itemUid));
    case 'memorizeDiscount': return refusDeCible(cibles.sorts.map(cleDuSortAApprendre), opts.spellId, { motif: 'noSpellToMemorize', qui: nomDe(h) }, { motif: 'spellNotTarget', qui: nomDe(h) }, choisie);
    case 'ritualFocus': {
      const rituel = cibles.sorts.find((x) => x.spell.id === opts.spellId)?.spell;
      return refusDeCible(cibles.sorts.map((x) => x.spell.id), opts.spellId, { motif: 'rituelNoSelection', qui: nomDe(h) }, opts.spellId === undefined ? { motif: 'rituelNoSelection', qui: nomDe(h) } : { motif: 'rituelNonAppris', sort: { id: opts.spellId } }, choisie)
        ?? (rituel && (choisie || opts.animalUid !== undefined) ? refusDuRituel(s, h, rituel, opts.animalUid) : null);
    }
    case 'mecenat': {
      const dep = (s.bank ?? []).find((d) => d.uid === opts.depotId);
      return dep?.kind === 'mecenat' && dep.heroId === h.id ? null : { motif: 'mecenatDepotKo', qui: nomDe(h) };
    }
    case 'reputation': return refusDeBourse(h, fromBrass(coutDeReputation(s, h, def.id)), (qui, cout) => ({ motif: 'reputationPurseKo', qui, cout }));
    default: return null;
  }
}

/** Le contexte du Test d'un travail sur une armure : la réparer, jamais l'ajuster. CRB 021 l.688 */
const contexteDuTravail = (travail: CiblesDActivite['armures'][number]): { contexte?: ContexteDeTest } => (travail.pour ? {} : { contexte: 'reparation' });

/** Pourquoi `h` ne peut pas faire le travail `travail` sur une armure (`ciblesDActivite`) : son Métier, qu'il ne peut pas tenter, puis ses outils et son atelier. LDB 63 l.66 */
function refusDuTravail(s: EtatDInterlude, h: Combatant, travail: CiblesDActivite['armures'][number] | undefined): RaisonDuRefus | null {
  const reparation = travail && reparationParUnHeros(travail.item, catalogueDu(s), travail.pour);
  if (!reparation) return null;
  return peutTenter(h, { skill: reparation.metier, ...contexteDuTravail(travail) }, catalogueDu(s)) ? refusDAcces(reparation, conditionCtxDe(s)) : refusNePeutTenter(h, { skill: reparation.metier });
}

function refusDeDressage(s: EtatDInterlude, h: Combatant, def: ActivityDef, opts: CiblesChoisies, choisie: boolean): RaisonDuRefus | null {
  const animaux = ciblesDeDressage(s, h, def);
  if (!animaux.length) return { motif: 'aucunAnimalADresser', qui: nomDe(h) };
  if (opts.animalUid === undefined && !choisie) return null;
  const animal = animaux.find((x) => x.bete.uid === opts.animalUid);
  if (!animal) return { motif: 'choixAFaire', choix: 'animal' };
  if (!choisie) return null;
  return animal.disciplines.some((d) => d.id === opts.disciplineId) ? null : { motif: 'choixAFaire', choix: 'discipline' };
}

/** Comment s'ouvre une Activité d'interlude : par le catalogue sur la meilleure de ses compétences déclarées (`voie`), par
 *  le catalogue sur une valeur que le résolveur dérive (`derivee`), par le catalogue sans Test (`sansTest` : une Activité
 *  sans Test ni résolveur), ou jamais par le catalogue (`horsCatalogue` : une issue de bande, ou un verbe qui la joue). */
type OuvertureDActivite = 'voie' | 'derivee' | 'sansTest' | 'horsCatalogue';
const OUVERTURE: Record<ResolverOf<'interlude'>, Exclude<OuvertureDActivite, 'sansTest'>> = {
  income: 'derivee', learnTalent: 'derivee', identify: 'derivee', entrainement: 'derivee',
  mecenat: 'voie', ritualFocus: 'derivee', masterWeapon: 'derivee', identifyByResearch: 'voie', memorizeDiscount: 'voie',
  combatTraining: 'voie', punchausen: 'voie', knowledgeResearch: 'derivee', reputation: 'derivee',
  dissensionScout: 'voie', dissensionEmeute: 'voie', invention: 'voie', dressageAnimal: 'derivee',
  reparationDArmure: 'derivee',
  passageDeNiveau: 'horsCatalogue', changementDeCarriere: 'horsCatalogue', commande: 'horsCatalogue', rachatDeFaveur: 'horsCatalogue',
  evasion: 'voie', amende: 'derivee',
};

/** L'ouverture de `def` : sans résolveur, sa meilleure compétence, ou sans Test s'il n'en déclare pas ; un résolveur hors
 *  interlude ne s'y ouvre pas. */
export function ouvertureDe(def: ActivityDef): OuvertureDActivite {
  if (!def.resolver) return def.tests?.length || def.freeSkill ? 'voie' : 'sansTest';
  return RESOLVER_OWNER[def.resolver] === 'interlude' ? OUVERTURE[def.resolver as ResolverOf<'interlude'>] : 'horsCatalogue';
}

/** Refus de payer l'amende du détenu `h` : il n'en doit aucune, ou les bourses de ses payeurs (`payeursDeLAmende`) ne la
 *  couvrent pas. DSLF 090 l.9, l.29 */
function refusDeLAmende(s: EtatDInterlude, h: Combatant): RaisonDuRefus | null {
  const detenu = detentionDe(s, h.id);
  return detenu?.amende === undefined ? { motif: 'sansAmende', qui: nomDe(h) } : refusDuMontant(s, fromBrass(detenu.amende), payeursDeLAmende(s, detenu));
}

/** Refus de l'Activité `def` du catalogue quelle que soit sa cible : celui de toute Activité à son coût (Revenus a le sien),
 *  une marque de son établissement qui l'interdit (`refusDeLaMarque`), Activité fermée, d'un livre d'une autre édition que celle du héros ; puis, de l'entrée d'offre, l'expert qu'elle exige (`refusDExpert`) et le refus de l'offre
 *  prise par le héros (`refusDeLOffre`) ; de l'entrée à résolveur, hors catalogue ou sans compétence, hors de ce lieu,
 *  préalable de la Dissension. D'une bête, d'abord, hors des Activités de son espèce (`activitesDuFamilier`). L'offre de la
 *  période (`offreDe`) ouvre l'Activité où que soit le groupe. LDB 09 l.30, LDB 23 l.5, l.197 ; CRB 116 l.3-35 ;
 *  VDM 02 l.781-790 */
export function refusDeLActivite(s: EtatDInterlude, heroId: string, def: ActivityDef, voie: VoieDesRevenus & VoieDeLOffre = {}): RaisonDuRefus | null {
  const h = herosDe(s, heroId);
  const possession = possessionEnJeu(s, heroId);
  if (possession && !entreeDe('species', h?.species, catalogueDu(s))?.activitesDuFamilier?.some((id) => id === def.id)) return { motif: 'activiteHorsDuFamilier', qui: nomDuHeros(s, heroId), activite: dataLabel(def.label) };
  const refus = def.resolver === 'income' ? refusDeRevenus(s, heroId, def, voie)
    : refusDeLaGeole(s, heroId, def) ?? (def.evasion && evadeursPossibles(s, heroId, def).length ? null : refusDActivite(s, heroId, def.id, coutDeLActivite(s, heroId, def, voie))) ?? refusDeLaMarque(s, heroId, def.id);
  if (refus) return refus;
  if (!h) return { motif: 'herosAbsentDuGroupe' };
  const ouverture = ouvertureDe(def);
  if (!def.contexts.includes('interlude') || def.blocked || !ouvertParSaRegle(def, catalogueDu(s)) || !offertSousLeCatalogue(def, cleDeProgression(h), catalogueDu(s))) {
    return { motif: 'activiteFermee', activite: dataLabel(def.label) };
  }
  if (def.pasApresLaBanque && s.interlude?.perHero[heroId]?.aBanque) return { motif: 'apresLaBanque', activite: dataLabel(def.label) };
  if (def.flow) return refusDExpert(s, h, def, false) ?? refusDeLOffre(s, { ...def, prix: def.prix && prixDeLActivite(s, heroId, def.prix) }, def.flow, h);
  const acces = refusDAccesDuPreneur(s, def, h);
  if (acces) return acces;
  if (ouverture === 'horsCatalogue') return { motif: 'activiteHorsCatalogue', activite: dataLabel(def.label) };
  if (ouverture === 'voie' && !def.tests?.length) return { motif: 'activiteSansCompetence', activite: dataLabel(def.label) };
  if (offreDe(s, heroId, def.id, voie) < 0 && !activityAvailableAt(def, positionDuGroupe(s)?.lieu ?? null)) return { motif: 'activiteDUnAutreLieu', activite: dataLabel(def.label) };
  if (def.resolver === 'amende') return refusDeLAmende(s, h);
  if (def.resolver === 'dissensionEmeute' && !s.interlude?.perHero[heroId]?.dissensionReady) return { motif: 'dissensionNotReady', qui: nomDe(h) };
  return null;
}

const porteUnTest = (flow: FlowDeScene): boolean => !walkFlow(flow, (n) => (n.kind === 'test' ? 'stop' : undefined));

/** La composition de l'Activité `def` demande-t-elle un choix à son preneur (`refusDeComposer`) ? */
const demandeUnChoix = (def: ActivityDef & { flow: FlowDeScene }, cat: Catalogue): boolean =>
  objetASpecialiser(def.flow, cat) !== undefined || objetAComposer(def) !== undefined || commandeDOuvrage(def) !== undefined || sortesABatir(def).length > 0
  || viseUnEtablissement(def) || possessionAuChoix(def) !== undefined || bornesDeLaMise(def) !== undefined || rembourseLaDette(def)
  || developpementDuPreneur(def) !== undefined || retireUnTraitAuChoix(def);

/** Le Test que jette l'exécutant à qui se confie le Flow `flow` : le sien, ou celui dont un `si` dispense qui l'a déjà gagné
 *  (un expert connu, un Contact du preneur) ; `undefined` sans Test de tête. MyEdO/game#7489 */
export function testConfie(flow: FlowDeScene): Extract<FlowDeScene, { kind: 'test' }> | undefined {
  const tete = flow.kind === 'si' && flow.sinon && !porteUnTest(flow.alors) ? flow.sinon : flow;
  return tete.kind === 'test' ? tete : undefined;
}

/** Ce qui empêche l'Effet `e` de se jouer quel que soit l'employeur : son Activité sans Flow, d'un Flow qui n'est pas un
 *  Test simple, à son propre prix, dont la composition demande un choix, ou dont la cible à désigner manque ou n'en est aucune des natures ; un `revers` qui porte un Test, ou qui suit un Test secret. LDB 23 l.118 ; MyEdO/game#7489 */
export function fautesDeLActiviteConfiee({ activite, cible, revers }: Pick<ConfierUneActivite, 'activite' | 'cible' | 'revers'>, cat: Catalogue): string[] {
  const def = activityById(activite.id, cat);
  const flow = def?.flow;
  const confie = flow && testConfie(flow);
  const simple = confie && !confie.test.opposed && !('chacun' in confie.test) && !confie.test.crewTestType && !confie.test.ou && !porteUnTest(confie.reussite) && !porteUnTest(confie.echec);
  return [
    ...(!def ? ['Activité inexistante'] : !flow ? ['cette Activité n’a pas de Flow à confier'] : !simple ? ['le Flow de cette Activité n’est pas un Test simple']
      : def.prix ? ['cette Activité a son propre prix, que l’offre ne prend pas']
      : demandeUnChoix({ ...def, flow }, cat) ? ['la composition de cette Activité demande un choix à son preneur'] : []),
    ...(def?.designe && !cible ? ['cette Activité demande une cible, que l’offre ne désigne pas']
      : cible && !def?.designe?.some((n) => n in cible) ? ['la cible désignée n’est pas de celles de cette Activité'] : []),
    ...(revers && porteUnTest(revers) ? ['le `revers` porte un Test, que l’employeur jetterait'] : []),
    ...(revers && confie?.test.secret ? ['le `revers` suit le Test secret de cette Activité, dont il trahirait l’issue'] : []),
  ];
}

/** Ceux que l'Activité `def`, prise par `heroId`, attend encore pour jouer son Flow : aucun, ou, prise en commun (`enCommun`), les
 *  autres héros vivants du groupe à qui elle est ouverte et qui l'ont prise moins de fois que lui cet interlude, cette prise
 *  comptée. PUR. LSS 42 l.116 */
export function attendusEnCommun(s: EtatDInterlude, heroId: string, def: ActivityDef): Combatant[] {
  if (!def.enCommun) return [];
  const prises = (id: string) => (s.interlude?.perHero[id]?.activitesPrises ?? []).filter((x) => x === def.id).length;
  return s.party.filter((h) => h.id !== heroId && !h.dead && s.interlude?.perHero[h.id] && prises(h.id) <= prises(heroId)
    && offertSousLeCatalogue(def, cleDeProgression(h), catalogueDu(s)) && !refusDAccesDuPreneur(s, def, h));
}

/** La voie des Revenus `def` de `heroId` que juge le verdict avant leur choix : sa Carrière, sinon la première de ses
 *  identités d'emprunt (`identitesDuTalent`) ou Sources ouvertes (`sourcesOuvertes`) par laquelle ils se prennent, une
 *  offre de son Entreprise les ouvrant hors budget. ADE3 09 l.119 ; CRB 021 l.576 */
function voieAvantLeChoix(s: EtatDInterlude, heroId: string, def: ActivityDef): VoieDesRevenus {
  const h = herosDe(s, heroId);
  const voies: VoieDesRevenus[] = [{}, ...(h ? identitesDuTalent(h, catalogueDu(s), true) : []).map((n) => ({ identite: n.id })), ...sourcesOuvertes(s, heroId, sourcesDesAutres(s, heroId)).map((x) => ({ sourceId: x.id }))];
  return voies.find((v) => refusDeRevenus(s, heroId, def, v) === null) ?? {};
}

/** Refus d'ouvrir l'Activité `def` du catalogue : celui de l'Activité (`refusDeLActivite`), et de l'Apprentissage, la
 *  cible (`ciblesDActivite`), aucune voie que le héros puisse tenter (`preJetDActivite`), puis une réussite sans objet.
 *  Avant le choix de sa cible (`choisie` faux), seule une cible qui manque au héros la ferme, et ce qui suit la cible
 *  attend qu'elle soit choisie. Verdict UNIQUE de l'Activité composée (`refusDeLaComposition`), du retrait de Mécénat et
 *  des volets : une Activité que le verdict ouvre, le geste l'ouvre. LDB 09 l.30, LDB 23 l.5, ACE 12, ADE II 4,
 *  ADE II 09 l.33 */
export function refusDOuvertureDActivite(s: EtatDInterlude, heroId: string, def: ActivityDef, opts: CiblesChoisies = {}, choisie = true): RaisonDuRefus | null {
  const voie = def.resolver === 'income' && !choisie && opts.sourceId === undefined && opts.identite === undefined ? voieAvantLeChoix(s, heroId, def) : opts;
  const h = herosDe(s, heroId);
  const concoction = h && chantierVise(s, h, def, opts)?.ouvrage.objet?.concoction;
  const refus = refusDeLActivite(s, heroId, def, { ...voie, concoction }) ?? (def.resolver === 'learnTalent' ? refusDApprentissage(s, heroId, def.id, opts.talentId ?? '') : null);
  if (refus || !h) return refus;
  if (!choisie && cibleAChoisir(s, h, def, opts)) return refusDeCibleDActivite(s, h, def, opts, choisie);
  const cible = refusDeCibleDActivite(s, h, def, opts, choisie);
  if (cible || def.flow) return cible ?? refusDeReussiteSansObjet(h, def, opts);
  const preJet = preJetDActivite(s, heroId, def, opts);
  return preJet || !activityRolls(def) ? (preJet?.refus ? preJet.refus : refusDeReussiteSansObjet(h, def, opts)) : { motif: 'activiteSansVoie', activite: dataLabel(def.label) };
}

/** L'Activité `def` lit-elle une cible (objet, sort, Trait psychologique, Source de revenu sans Compétence de gain de carrière) absente d'`opts` ? */
function cibleAChoisir(s: EtatDInterlude, h: Combatant, def: ActivityDef, opts: CiblesChoisies): boolean {
  const { armes, artefacts, armures, sorts, traitsPsy, aEcouler } = ciblesDActivite(s, h, def);
  return (def.resolver === 'dressageAnimal' && opts.animalUid === undefined)
    || ((armes.length > 0 || artefacts.length > 0 || aEcouler.length > 0 || armures.length > 0) && opts.itemUid === undefined)
    || (sorts.length > 0 && opts.spellId === undefined)
    || (traitsPsy.length > 0 && opts.traitPsy === undefined)
    || (def.resolver === 'income' && !def.tests?.length && opts.sourceId === undefined && opts.identite === undefined && !voiesDeGain(h, catalogueDu(s)).length);
}

/** Le brouillon de l'Activité que compose un héros de l'interlude (`fenetreChoisir('interlude', …)`), que le choix
 *  `pratiquer` conclut : l'Activité, ses cibles, l'option d'Entraînement, et l'ouvrage d'Artisanat à engager avec ses
 *  Atouts et ses Défauts. LDB 23 l.5 */
export interface CompositionDActivite {
  activite: IdDActivite;
  cibles: Omit<CiblesChoisies, 'depotId'>;
  entrainement?: IdDEntrainement;
  ouvrage?: IdDObjetDuCatalogue;
  batiment?: IdDeSorteDEtablissement;
  contact?: IdDeSorteDeContact;
  /** Le héros dont l'Activité change le Statut, et dans quel sens. DSLF 040 l.37 */
  vise?: IdDeHeros;
  sens?: SensDuStatut;
  dieu?: IdDeDieu;
  benediction?: IdDeSort;
  /** La clé du nœud de l'établissement que vise l'Activité (`etablissementsAViser`). */
  etablissement?: CleDEtablissement;
  possession?: IdDePossessionDuCatalogue;
  montant?: number;
  /** Les apports à l'Entreprise fondée ou développée, en sous de cuivre, par héros. ADE3 06 l.24 */
  apports?: Record<IdDeHeros, number>;
  /** L'associé du preneur, par défaut lui-même : celui dont l'axe `apport` règle l'apport, ou qui crée l'artefact avec
   *  lui. ADE3 06 l.24 ; ADE II 04 l.98 */
  associe?: IdDeHeros;
  /** La pièce de créature versée à la séance de l'artefact (`ingredientsDeLaSeance`). ADE II 04 l.98 */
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

/** Ce qui empêche l'ouvrage `ouvrage` aux Atouts `atouts` de recevoir encore la capacité magique `id` (`qualiteSuperflue`). ADE II 04 l.251, l.351, l.371 */
export function refusDeLaCapacite(ouvrage: string, id: string, cat: Catalogue, atouts: readonly string[]): RaisonDuRefus | null {
  const t = garanti(entreeDe('trappings', ouvrage, cat), ouvrage, 'ouvrage au catalogue');
  return qualiteSuperflue({ subType: groupeDeLArme(t, cat), qualities: [...t.qualities.map(qualityInstance), ...atouts.map((q) => ({ id: q }))] }, { id }, cat);
}

/** Les capacités magiques que peut encore recevoir l'ouvrage `ouvrage` aux Atouts `atouts` : celles de son genre d'artefact
 *  que rien n'empêche (`refusDeLaCapacite`). ADE II 04 l.25-36 */
export function capacitesDeLOuvrage(ouvrage: string | undefined, cat: Catalogue, atouts: readonly string[] = []): string[] {
  const t = entreeDe('trappings', ouvrage, cat);
  const genre = t && genreDArtefactDe(t, cat);
  return genre ? capacitesMagiques(cat, genre.id).filter((id) => refusDeLaCapacite(t.id, id, cat, atouts) === null) : [];
}

/** Les capacités magiques que l'artisan de la commande `def` peut encore donner à l'ouvrage `ouvrage` (`capacitesDeLOuvrage`), hors
 *  celles qu'un autre peuple que le sien sait seul forger (`forgeeParGroupes`). ADE II 04 l.79, l.343, l.347 */
export function capacitesACommander(def: Pick<ActivityDef, 'flow'>, ouvrage: string | undefined, cat: Catalogue, atouts: readonly string[] = []): string[] {
  const siens = groupesDeLArtisan(def, cat);
  return capacitesDeLOuvrage(ouvrage, cat, atouts).filter((id) => saitForger(siens, [{ id }], cat));
}

/** Les groupes de l'artisan qui fait l'ouvrage commandé par `def`. ADE II 04 l.79 */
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
 *  `refusDArtisanat`, `refusDeLOuvrageFixe`, `refusDeGraver`), suivre l'Entraînement choisi (`refusDEntrainement`), un Apprentissage sans Talent choisi, sinon
 *  ouvrir l'Activité sur ses cibles (`refusDOuvertureDActivite`), puis un dé en vol à la porte (le prix d'un tuteur pris,
 *  #5489 ; le tirage des Revenus, Salzenmund 71 l.69) ou le Test d'une Activité prise. Brouillon en cours (`conclue` faux), ce qu'un choix à venir tranche (ouvrage à poursuivre ou à commencer, option, Talent, cible) ne le
 *  ferme pas. Verdict UNIQUE du choix `pratiquer`, de chaque valeur offerte à la composition, et des volets. LDB 23 l.5 */
export function refusDeLaComposition(s: EtatDInterlude, heroId: string, c: CompositionDActivite, conclue = true): RaisonDuRefus | null {
  return surFichesFigees(s.party, () => refusDeComposer(s, heroId, c, conclue)) ?? refusDuDeEnVol(s, heroId);
}

/** Refus, au héros `heroId`, de ce qu'un Test ou un tirage ouvert viserait encore : un dé est en vol. LDB 23 l.5 */
const refusDuDeEnVol = (s: EtatDInterlude, heroId: string): RaisonDuRefus | null =>
  (s.pendingCascade || s.pendingActivity ? { motif: 'deEnAttente', qui: nomDuHeros(s, heroId) } : null);

/** Refus, au héros `heroId`, d'abandonner l'ouvrage `uid` : son Test, ou sa séance d'artefact, est ouvert. LDB 23 l.102 */
export const refusDAbandonner = (s: EtatDInterlude, heroId: string, uid: IdDeChantier): RaisonDuRefus | null =>
  (s.pendingActivity?.chantier?.uid === uid || s.pendingCascade?.participants.some(({ meta }) => meta?.chantier === uid) ? { motif: 'deEnAttente', qui: nomDuHeros(s, heroId) } : null);

/** Refus de l'Activité composée `c` hors du dé en vol (`refusDeLaComposition`). */
function refusDeComposer(s: EtatDInterlude, heroId: string, c: CompositionDActivite, conclue: boolean): RaisonDuRefus | null {
  const def = garanti(activityById(c.activite, catalogueDu(s)), c.activite, 'Activité composée');
  const h = herosDe(s, heroId);
  const aChoisir = (choix: Extract<RaisonDuRefus, { motif: 'choixAFaire' }>['choix']): RaisonDuRefus | null => (conclue ? { motif: 'choixAFaire', choix } : null);
  const chantier = h && chantierVise(s, h, def, c.cibles);
  if (!conclue && chantier && c.cibles.chantier === undefined && [...chantiersDe(s, h, def).map(({ ouvrage }) => ouvrage.uid), NOUVEAU_CHANTIER]
    .some((uid) => refusDeComposer(s, heroId, { ...c, cibles: { ...c.cibles, chantier: uid } }, false) === null)) return null;
  const enCours = chantier?.ouvrage.objet;
  if (h && !chantier && ouvrageDeRuneDe(def)) return refusDeGraver(s, h, def, c, conclue);
  if (fabriqueDuCatalogue(def) && !enCours) return refusDArtisanat(s, heroId, def, c, conclue) ?? (c.ouvrage === undefined ? aChoisir('ouvrage') : null);
  if (chantier && enCours?.aConstruire) return refusDeConstruction(s, chantier.proprietaire, def, chantier.ouvrage.uid);
  if (h && enCours && creeUnArtefact(enCours, catalogueDu(s))) return refusDeLaSeance(s, h, def, enCours.id, c, conclue);
  if (def.resolver === 'invention') return refusDInvention(s, heroId, def, c.ouvrage) ?? (c.ouvrage === undefined ? aChoisir('ouvrage') : null);
  if (def.resolver === 'entrainement') return refusDeLActivite(s, heroId, def) ?? (c.entrainement === undefined ? aChoisir('entrainement') : refusDEntrainement(s, heroId, def.id, c.entrainement));
  if (def.resolver === 'learnTalent' && c.cibles.talentId === undefined) return refusDeLActivite(s, heroId, def) ?? aChoisir('talent');
  const objet = def.flow && objetASpecialiser(def.flow, catalogueDu(s));
  const aComposer = objetAComposer(def);
  const fixe = ouvrageFixeDe(def);
  const refus = h && enCours ? refusDeLActivite(s, heroId, def, enCours) ?? refusDuMetier(s, h, def, enCours.id, concoctionEnCours(s, h, def.id, enCours))
    : h && chantier?.ouvrage.rune ? refusDeLActivite(s, heroId, def) ?? refusDuMetier(s, h, def, undefined) ?? refusDeLObjetGrave(s, chantier.ouvrage)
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
 *  choix, ou sur une cible qui ne s'offre plus. LDB 23 l.215-218, l.240 */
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
 *  `settleFavorActivity` et du volet. LDB 23 l.147-151 */
export function refusDAcquitterUneFaveur(s: EtatDInterlude, heroId: string, favorId: string): RaisonDuRefus | null {
  const h = herosDe(s, heroId);
  const def = h && activiteDeLEdition(h, 'rachatDeFaveur', catalogueDu(s));
  const refus = refusDeLaGeole(s, heroId, def) ?? refusDActivite(s, heroId, def?.id, def && coutDeLActivite(s, heroId, def));
  if (refus) return refus;
  const favor = (s.favors ?? []).find((f) => f.id === favorId && f.heroId === heroId);
  if (!favor) return { motif: 'faveurNonDue', qui: nomDuHeros(s, heroId) };
  if (favor.sens === 'acquise') return { motif: 'faveurDueAuHeros' };
  return favorRequiredActivities(favor.level) == null ? { motif: 'faveurImportanteHorsActivite' } : null;
}

/** Ce que lit le verdict de confirmation dans le jet d'Activité en attente. */
export interface CibleDeDressage { animalUid: IdDePossession; disciplineId: IdDeDisciplineDeDressage }

export interface ConfirmationDActivite extends MetaDuPrix {
  heroId: string;
  activityId?: string;
  success?: boolean;
  talent?: IdDeTalentAApprendre;
  costBrass?: number;
  dressage?: CibleDeDressage;
  sourceId?: IdDeSource;
  concoction?: string;
  chantier?: { heroId: string; uid: string };
}

/** Refus d'appliquer le jet d'Activité confirmé : Activité, Talent à apprendre (et, sur un succès, les PX
 *  de son achat : avec la liste du volet, les deux refus d'`acheterLeTalent`), puis ce que la confirmation
 *  débite (prix du tuteur d'Apprentissage, `prixDeLEtape` ; dépense de Réputation) hors de la bourse. Verdict UNIQUE de
 *  `jetValider('activite')`, avant tout débit. LDB 23 l.66-72, l.228-234 */
export function refusDeConfirmerLActivite(s: EtatDInterlude, pa: ConfirmationDActivite): RaisonDuRefus | null {
  const def = pa.activityId === undefined ? undefined : activityById(pa.activityId, catalogueDu(s));
  const refus = refusDActivite(s, pa.heroId, def?.id, def ? coutDeLActivite(s, pa.heroId, def, pa) : 1, def?.resolver === 'income');
  const h = herosDe(s, pa.heroId);
  if (refus || !h) return refus;
  const cat = catalogueDu(s);
  const opt = pa.talent ? learnOptionOf(h, pa.talent, cat) : undefined;
  const enCours = h.ouvrages?.find((o) => o.uid === pa.chantier?.uid);
  return (def?.resolver === 'dressageAnimal' ? refusDeDressage(s, h, def, pa.dressage ?? {}, true) : null)
    ?? (enCours ? refusDeLObjetGrave(s, enCours) : null)
    ?? (pa.talent && !opt ? refusDuTalentAApprendre(h, pa.talent, cat) : null)
    ?? (opt && pa.success ? refusDePx(h, opt.xpCost) : null)
    ?? refusDuPrixDeLEtape(s, pa)
    ?? (pa.costBrass ? refusDeBourse(h, fromBrass(pa.costBrass), (qui, cout) => ({ motif: 'reputationPurseKo', qui, cout })) : null);
}

/** Refus du prix que porte le jet d'Activité confirmé (`prixDeLEtape`), payé par son héros ; `null` sans prix. */
function refusDuPrixDeLEtape(s: EtatDInterlude, pa: ConfirmationDActivite): RaisonDuRefus | null {
  const prix = prixDeLEtape(s, pa, pa.heroId);
  return prix ? refusDuPrix(s, prix) : null;
}

/** Les voies du Test de gain du héros : la Compétence de gain de sa carrière (`competenceDeGain`) que désigne son
 *  emplacement, chaque option d'un « A ou B », et, pour un joker non désigné, chaque Spécialisation que le héros en porte
 *  (sinon la Compétence nue). Une carrière sans Compétence de gain n'en a aucune. LDB 07 l.82 ; LDB 08 l.110 ;
 *  CRB 048 l.143 */
export function voiesDeGain(h: Combatant, cat: Catalogue = catalogueDuProcessus()): TestDesigne[] {
  const slot = competenceDeGain(h, cat);
  if (!slot || !h.career) return [];
  const designee = designationsFor(h, h.career, cat)[slot.key];
  if (designee) {
    const { id, spec } = parseRefKey(designee);
    return [{ skill: { id, ...(spec ? { spec } : {}) } }];
  }
  return slot.options.flatMap((o): TestDesigne[] => {
    if (!o.optionId) return [];
    if (!o.wildcard) return [{ skill: { id: o.optionId, ...(o.spec ? { spec: o.spec } : {}) } }];
    return voiesDuJoker(h, o.optionId, o.specOptions);
  });
}

/** Les voies du Test de gain de `h` sous l'identité `niveau` : jouer la comédie, ou la Compétence de gain de la Carrière
 *  d'emprunt, à Difficulté Intermédiaire. CRB 021 l.576 */
const voiesSousLIdentite = (h: Combatant, niveau: Pick<NiveauDeCarriere, 'career'>, cat: Catalogue): VoieDActivite[] =>
  [{ skill: { id: 'divertissement', spec: 'interpretation' } }, ...voiesDeGain({ ...h, career: niveau.career.id }, cat)].map((test) => ({ test, difficulty: 'intermediaire' }));

/** Les Talents auxquels `h` peut recourir pour l'Activité `def` aux cibles qu'il compose : ses Revenus par une autre Compétence
 *  (`voiesDeGainParTalent`), ou l'ouvrage à engager sans atelier (`concoctionsDe`). CRB 021 l.149, l.236, l.576 */
export function talentsAuRecours(s: EtatDInterlude, h: Combatant, def: ActivityDef, { cibles }: Pick<CompositionDActivite, 'cibles'>): string[] {
  const cat = catalogueDu(s);
  if (def.id === activiteDeLEdition(h, 'income', cat).id) return voiesDeGainParTalent(h, cat).map((v) => v.talent);
  return fabriqueDuCatalogue(def) && !chantierVise(s, h, def, cibles) ? concoctionsDe(h, cat).map((x) => x.talent) : [];
}

/** La Carrière dont `h` tire ses Revenus : celle de l'identité d'emprunt `identite`, sinon la sienne. CRB 021 l.576 */
export const carriereDesRevenus = (h: Pick<Combatant, 'career'>, identite: string | undefined, cat: Catalogue): string | undefined =>
  (identite === undefined ? h.career : garanti(entreeDe('careerLevels', identite, cat)?.career, identite, 'Carrière d’emprunt').id);

/** Le contexte du Test de gain de la Carrière `careerId`. CRB 021 l.460 */
const contexteDuGain = (careerId: string | undefined, cat: Catalogue): { contexte?: ContexteDeTest } =>
  (entreeDe('careers', careerId, cat)?.mendicite ? { contexte: 'mendicite' } : {});

/** Les voies d'un joker de la Compétence `id` : chaque Spécialisation que `h` en porte, parmi `specOptions` quand il en
 *  déclare, sinon la Compétence nue. LDB 08 l.110 ; ADE3 06 l.40 */
function voiesDuJoker(h: Combatant, id: string, specOptions?: readonly string[]): TestDesigne[] {
  const portees = h.skills.filter((k) => k.id === id && k.spec && (!specOptions || specOptions.includes(k.spec)));
  return portees.length ? portees.map((k) => ({ skill: { id: k.id, spec: k.spec } })) : [{ skill: { id } }];
}

/** Les voies du Test de gain de `h` par une Source de revenu aux `tests` : chacun, une Compétence sans Spécialisation
 *  déployée en joker (`voiesDuJoker`), et, sous la règle `source-competence-de-carriere`, ses voies de gain de carrière
 *  (`voiesDeGain`). ADE3 06 l.40 */
function voiesDeLaSource(h: Combatant, source: Pick<SourceAtteinte, 'tests'>, cat: Catalogue): TestDesigne[] {
  const siennes = source.tests.flatMap((test): TestDesigne[] => {
    if (!test.skill) return test.characteristic ? [{ characteristic: test.characteristic }] : [];
    return test.skill.spec ? [{ skill: { id: test.skill.id, spec: test.skill.spec } }] : voiesDuJoker(h, test.skill.id);
  });
  return regleActive('source-competence-de-carriere', cat) ? [...siennes, ...voiesDeGain(h, cat)] : siennes;
}

/** Le Test de gain de `h` : l'Activité Revenus de son édition (`activiteDeLEdition`), sa meilleure voie de gain, celle de la
 *  Source de revenu `source` quand il la prend (`voiesDeLaSource`), sinon de sa carrière (`voiesDeGain`), par `testValue`,
 *  la Difficulté de l'Activité pour lui (`classGatedDifficulty`), et ses modificateurs : par une Source, le sien (`mod`), lié
 *  à la rangée qui l'a posé, celui de la pièce qui la sert (`modDeLaPiece`), et celui de l'atelier de l'Entreprise, compté dans le choix de la voie (`meilleureVoie`) ;
 *  `undefined` sans voie. SEUL déploiement des voies d'une Source, pour les Revenus et le travail. LDB 08 l.110 ;
 *  CRB 048 l.143 ; ADE3 06 l.40 ; ADE3 09 l.67 ; ADE3 11 l.19 */
export function testDeGain(s: EtatDeLAtelier, h: Combatant, source?: Pick<SourceAtteinte, 'tests' | 'mod' | 'exige'>): { revenus: ActivityDef; test: TestDesigne; difficulty: Difficulty; mods: ModLine[]; contexte?: ContexteDeTest } | undefined {
  const cat = catalogueDu(s);
  const revenus = activiteDeLEdition(h, 'income', cat);
  const voie = source ? meilleureVoie(s, h, voiesDeLaSource(h, source, cat)) : undefined;
  const test = source ? voie?.test : maxBy(voiesDeGain(h, cat), (v) => testValue(h, v, undefined, cat))?.item;
  const mod: ModLine | undefined = source?.mod && { label: t('entreprise.modDeGain'), value: source.mod.mod, famille: 'jet', ref: { category: 'effectTableRows', id: source.mod.rangee } };
  const piece = source && modDeLaPiece(s, h.id, source);
  return test ? { revenus, test, difficulty: classGatedDifficulty(revenus, h, cat), mods: [...(mod ? [mod] : []), ...(piece ? [piece] : []), ...(voie?.mods ?? [])], ...(source ? {} : contexteDuGain(h.career, cat)) } : undefined;
}

/** Pré-jet d'une Activité d'interlude : la spec de Test de `travelActivitySpec`. */
export type PreJetDActivite = Extract<TravelActivitySpec, { test: TestDesigne }> & { ligne: RollLineParts; contexte?: ContexteDeTest };

/** Les voies du Test de gain de `h` par son Talent `parTalent` (`voiesDeGainParTalent`), à la Difficulté `difficulty`
 *  (absente : celle de l'Activité) ; `undefined` sans lui. CRB 021 l.236, l.576 */
const voiesParTalent = (h: Combatant, parTalent: string | undefined, difficulty: Difficulty | undefined, cat: Catalogue): VoieDActivite[] | undefined =>
  voiesDeGainParTalent(h, cat).find((v) => v.talent === parTalent)?.competences.map((id) => ({ test: { skill: { id } }, ...(difficulty ? { difficulty } : {}) }));

/** `h` peut-il tenter le Test de l'équipe (`equipe.voie`) de l'ouvrage poursuivi : le seul qui le tient, ou, tant que nul du groupe ne le
 *  tient, un héros à côté d'un autre ? LSS 42 l.17 */
const tientLeTestDeLEquipe = (s: Pick<EtatDInterlude, 'party'>, h: Combatant, chantier: Chantier | undefined): boolean =>
  chantier !== undefined && (!s.party.some(({ id }) => id === chantier.ouvrage.specialiste) ? (chantier.ouvrage.equipiers ?? []).some((id) => id !== h.id) : chantier.ouvrage.specialiste === h.id);

/** La Difficulté qu'impose au Test de `h` l'ouvrage à DR fixe `o` de `def`, engagé (`chantier`) ou que compose sa période
 *  (`difficulteDeLOuvrage`). VDM 03 l.665-681, l.736-789 */
function difficulteDuTravail(s: EtatDInterlude, h: Combatant, def: ActivityDef, o: OuvrageFixe, chantier: Chantier | undefined): Difficulty | undefined {
  if (chantier) return difficulteDeLOuvrage(o, optionsRetenues(o, chantier.ouvrage), chantier.ouvrage.aPreparer === true);
  const c = s.interlude?.perHero[h.id]?.composition;
  return difficulteDeLOuvrage(o, optionsDuChantier(s, h, o, c?.activite === def.id ? c : {}).flatMap(({ valeurs }) => valeurs), o.prealable !== undefined);
}

/** Voies du Test de l'ouvrage que `h` engage ou poursuit (`chantier`) par `def` : du Métier dont il a l'outillage
 *  (`metierDeLOuvrage`), à la Difficulté de l'objet qu'il fait ou de la rune qu'il grave (`coteDeLaRune`), sinon celles de l'Activité et de son
 *  équipe, à celle du travail (`difficulteDuTravail`) ; `undefined` sans objet en cours ou sans Métier.
 *  LDB 23 l.76-95 ; LSS 42 l.17, l.50 ; DPG 33 l.7, l.33 */
function voiesDeLOuvrage(s: EtatDInterlude, h: Combatant, def: ActivityDef, chantier: Chantier | undefined): { voies?: VoieDActivite[]; mods?: ModLine[] } | undefined {
  const fixe = ouvrageFixeDe(def);
  const { objet, rune } = chantier?.ouvrage ?? {};
  const grave = ouvrageDeRuneDe(def);
  if (grave) {
    const lu = rune && metierDeLOuvrage(s, h, def, undefined);
    const cat = catalogueDu(s);
    return rune && lu && !('refus' in lu) ? { voies: [{ test: { skill: lu.metier }, difficulty: coteDeLaRune(grave, rune.id, cat).difficulty }], mods: [...lu.mods, ...modDuSupportVoisin(rune, cat)] } : undefined;
  }
  if (!fixe && !objet) return undefined;
  if (!fixe || fixe.outillage) {
    const lu = metierDeLOuvrage(s, h, def, objet?.id, concoctionEnCours(s, h, def.id, objet));
    return 'refus' in lu ? undefined : { voies: [{ test: { skill: lu.metier }, difficulty: objet?.difficulty ?? (fixe && difficulteDuTravail(s, h, def, fixe, chantier)) }], mods: lu.mods };
  }
  const difficulty = difficulteDuTravail(s, h, def, fixe, chantier);
  const voie = tientLeTestDeLEquipe(s, h, chantier) ? fixe.equipe?.voie : undefined;
  return { voies: [...testsDeLActivite(def).map((test) => ({ test, difficulty })), ...(voie ? [{ test: { skill: voie.skill }, difficulty: voie.difficulty }] : [])] };
}

/** Voies du Test d'Activité que son résolveur DÉRIVE du héros (`OUVERTURE` `derivee`), et les
 *  modificateurs qu'il pose ; `{}` = les voies déclarées par la donnée ; `undefined` = la cible ou la
 *  compétence que l'ouverture lit manque. LDB 08 l.110, LDB 23 l.66-102, LDB 23 l.220-234, ACE 12 l.21,
 *  ADE II 4 l.41, VDM 02 l.129-141, ADE3 11 l.19 */
function voiesDuTest(
  s: EtatDInterlude, h: Combatant, def: ActivityDef, cibles: CiblesChoisies,
): { voies?: VoieDActivite[]; mods?: ModLine[]; contexte?: ContexteDeTest } | undefined {
  const cat = catalogueDu(s);
  if (def.ouvrage) return voiesDeLOuvrage(s, h, def, chantierVise(s, h, def, cibles));
  switch (def.resolver) {
    case 'dressageAnimal': {
      const animal = ciblesDeDressage(s, h, def).find((x) => x.bete.uid === cibles.animalUid);
      if (!animal) return undefined;
      const { bete, spec } = animal;
      // ADE3 70 l.5
      const sauvage = animal.disciplines.some((d) => d.id === animal.voie?.discipline.id) ? animal.voie : undefined;
      const duGroupe = cibles.disciplineId === undefined || cibles.disciplineId === sauvage?.discipline.id ? sauvage : undefined;
      // DSLF 126 l.45 ; DSLF 127 l.33
      const apprentissage = animal.disciplines.find((d) => d.id === cibles.disciplineId)?.disciplineDeChasse?.difficulty ?? def.tests?.[0]?.difficulty ?? DIFFICULTE_PAR_DEFAUT;
      const difficulty = sauvage && !bete.jeune ? maxBy([apprentissage, sauvage.mature], (d) => DIFFICULTY_LADDER.indexOf(d))?.item : apprentissage;
      return { voies: [
        ...(spec === undefined ? [] : [{ test: { skill: { id: 'dressage', spec } }, difficulty }]),
        ...(duGroupe ? [{ test: { skill: duGroupe.competence }, difficulty }] : []),
      ] };
    }
    case 'income':
    case 'reputation': {
      if (def.tests?.length) return {};
      if (cibles.identite !== undefined) {
        const niveau = identitesDuTalent(h, cat, true).find((n) => n.id === cibles.identite);
        return niveau && { voies: voiesParTalent(h, cibles.parTalent, 'intermediaire', cat) ?? voiesSousLIdentite(h, niveau, cat), ...contexteDuGain(niveau.career.id, cat) };
      }
      if (cibles.sourceId === undefined) {
        const siennes = voiesDeGain(h, cat).map((test) => ({ test }));
        return { voies: (siennes.length ? voiesParTalent(h, cibles.parTalent, undefined, cat) : undefined) ?? siennes, ...contexteDuGain(h.career, cat) };
      }
      const source = sourceDuHeros(s, h.id, cibles.sourceId);
      const gain = source && testDeGain(s, h, source);
      return gain ? { voies: [{ test: gain.test }], mods: gain.mods } : undefined;
    }
    case 'invention': {
      const voie = meilleureVoie(s, h, testsDeLActivite(def));
      return voie && { voies: [{ test: voie.test }], mods: voie.mods };
    }
    case 'learnTalent': {
      const cle = cibles.talentId;
      const talent = cle === undefined ? undefined : entreeDe('talents', parseRefKey(cle).id, cat);
      if (cle === undefined || !talent) return undefined;
      const tMax = talent.max;
      const termes: { bonusOf: CharKey }[] = !tMax || typeof tMax !== 'object' ? [] : 'bonusOf' in tMax ? [tMax] : tMax.sum ?? [];
      const tentatives = h.echecsDApprentissage?.[cle] ?? 0;
      return {
        voies: (termes.length ? termes : [{ bonusOf: 'intelligence' as const }]).map(({ bonusOf }) => ({ test: { characteristic: bonusOf } })),
        mods: tentatives ? [{ label: t('if.acharnement'), value: bonusDesEchecs(tentatives), famille: 'jet', ref: RULE_REF['apprentissage-particulier'] }] : [],
      };
    }
    case 'masterWeapon': {
      const item = ciblesDActivite(s, h, def).armes.find((i) => i.uid === cibles.itemUid);
      if (!item) return undefined;
      // L'arme synthétique n'a pas d'uid retrouvable : le gate de maîtrise est inerte pour ce Test.
      const kind = item.kind === 'distance' ? ('distance' as const) : ('melee' as const);
      const valeur = combatValue(h, kind, buildWeapon({ label: item.label, type: kind, damage: item.damage ?? { plusBF: true, flat: 0 }, subType: item.subType, uid: `entrainement-${item.uid}` }));
      return { voies: [{ test: { skill: { id: weaponSkillId(kind) } }, valeur }] };
    }
    case 'identify': {
      const savoir = savoirDeLaMagie(h, cat);
      return savoir ? { voies: [{ test: { skill: { id: savoir.id, ...(savoir.spec ? { spec: savoir.spec } : {}) } } }] } : undefined;
    }
    case 'reparationDArmure': {
      const travail = ciblesDActivite(s, h, def).armures.find((x) => x.cle === cibles.itemUid);
      const reparation = travail && reparationParUnHeros(travail.item, cat, travail.pour);
      return reparation ? { voies: [{ test: { skill: reparation.metier } }], ...contexteDuTravail(travail) } : undefined;
    }
    case 'knowledgeResearch': {
      const savoirs = h.skills.filter((k) => k.id === 'savoir' && (k.advances ?? 0) > 0);
      return {
        voies: savoirs.length
          ? savoirs.map((k) => ({ test: { skill: { id: k.id, ...(k.spec ? { spec: k.spec } : {}) } } }))
          : [{ test: { characteristic: 'intelligence' }, difficulty: 'complexe' }],
      };
    }
    default:
      return {};
  }
}

/** Le bonus au Test d'apprentissage d'un Talent après `echecs` tentatives ratées. LDB 23 l.72 */
export const bonusDesEchecs = (echecs: number): number => 10 * echecs;

/** La ligne du Soutien que ses familiers et les employés de son Entreprise donnent au héros `h` sur le Test `test` d'une
 *  Activité ; aucune sans aidant. PUR. LDB 12 l.195 ; VDM 13 l.528 ; ADE3 11 l.21 */
export function soutienDInterlude(s: EtatDInterlude, h: Combatant, test: SujetDuJet): ModLine[] {
  const cat = catalogueDu(s);
  const familiers = animauxDuHeros(s, h, { auFamilier: true }).map((p) => laBeteHorsRencontre(p, cat));
  const aidants = [...aidantsEligibles(familiers, h, test, undefined, cat).map((c) => c.id), ...employesQuiAssistent(h, test)];
  return [soutienMod(soutienDe(h, test, aidants, cat), cat) ?? []].flat();
}

/** PRÉ-JET d'une Activité d'interlude : la voie, sa valeur, sa Difficulté et ses modificateurs, par la
 *  spec UNIQUE des Activités (`travelActivitySpec`), et sa LIGNE de jet montée par `rollLine` (base nue,
 *  composantes nommées, cible).
 *  Le geste (`openCatalogActivity`) en pose son pending, le volet en rend la ligne. `undefined` = rien à jeter (Activité sans Test, cible absente). */
export function preJetDActivite(
  s: EtatDInterlude, heroId: string, def: ActivityDef, cibles: CiblesChoisies = {},
): PreJetDActivite | undefined {
  const h = herosDe(s, heroId);
  const voies = h ? voiesDuTest(s, h, def, cibles) : undefined;
  const cat = catalogueDu(s);
  const jouee = activiteALaPeriode(s, heroId, def);
  if (!h || !voies) return undefined;
  const spec = travelActivitySpec(h, jouee, { ...voies, mods: (test) => [...(voies.mods ?? []), ...modsDeLaPeriode(s, heroId, def.id), ...soutienDInterlude(s, h, test)] }, cat);
  if (!spec || spec.target === null) return undefined;
  // Une valeur POSÉE par la voie (arme visée, Focalisation) ne se décompose pas en Niveau de Compétence.
  const valeurPosee = (voies.voies ?? []).some((v) => v.valeur != null);
  const ligne = rollLine({
    actor: h, test: { ...spec.test, ...contexteDuJet(voies) }, valeur: spec.value, difficulty: spec.difficulty, surLaCible: spec.mods, whenHolds: conditionsTenues(s),
    ...(valeurPosee ? { valeurEtrangere: true } : {}),
  }, cat);
  return { ...spec, ligne, ...(voies.contexte ? { contexte: voies.contexte } : {}) };
}

/** L'état que lit le devis de clôture : celui du groupe en interlude. */
export type EtatDeCloture = Pick<Jeu, 'party' | 'bank' | 'pendingOrders' | 'gameTime' | 'entreprises' | 'worldMap' | 'compagnies' | 'detenus' | 'compagnieDuGroupe'> & EtatDesConditions & { interlude: NonNullable<Jeu['interlude']> };

type LotDeCloture = NonNullable<NonNullable<Jeu['interlude']>['perHero'][string]['closeOps']>[number];

/** Un montant, en sous de cuivre, attaché à un héros. */
export interface MontantDeHeros { heroId: string; brass: number }

/** L'intérêt d'une Entreprise endettée à la clôture : son établissement, l'intérêt dû et son créancier, et ce que paie
 *  chacun de ses investisseurs, en sous de cuivre ; `null` : manqué, ses investisseurs ne le paient pas en entier ou
 *  refusent de le payer. ADE3 06 l.36 ; ADE3 07 l.19, l.23 */
export interface InteretDeCloture { entreprise: RefDeLieu; montant: number; creancier: string; debits: Record<IdDeHeros, number> | null }

/** Ce que la clôture de l'interlude FAIT, calculé une fois : sa validation (`fenetreValider('interlude')`) l'applique, le récap l'affiche. */
export interface DevisDeCloture {
  /** Les intérêts des Entreprises endettées, débités avant le gaspillage. ADE3 07 l.19 */
  interets: InteretDeCloture[];
  /** Les quotas des membres d'un établissement, débités après les intérêts et avant le gaspillage. DSLF 061 l.11 */
  quotas: QuotaDeCloture[];
  /** Sous la règle `argent-a-gaspiller`, les bourses non vides après les intérêts et les quotas, chacune dépensée en totalité ; sans
   *  elle, aucune. LDB 21 l.108-110 ; LDB 23 l.15 ; CRB 044 l.25 ; CRB 048 l.53 ; ADE3 07 l.19 ; MyEdO/game#7129 */
  gaspillages: MontantDeHeros[];
  gaspille: number;
  /** Les dettes des participants (`ActiveEffect.dette`), réclamées sur ce qu'il leur reste et sur leurs Revenus, le gaspillage
   *  fait ; ce qui manque reste dû. DSLF 040 l.19 ; valeur maison */
  dettes: { heroId: string; due: number; payee: number }[];
  /** Ce que chaque participant reçoit après le gaspillage : ses Revenus, les fonds retirés de ses dépôts, et, sans Revenus
   *  sous un modèle qui la porte et la règle `argent-a-gaspiller`, une seule pièce de son Échelon. LDB 23 l.172, l.191 ;
   *  CRB 048 l.64, l.155, l.176 ; MyEdO/game#7129 */
  revenus: MontantDeHeros[];
  revenu: number;
  /** Les participants vivants qui redescendent d'un Niveau de Carrière, et leur Niveau d'arrivée. LDB 23 l.33 */
  retrogradations: { heroId: string; niveau: number }[];
  /** Les établissements qui perdent un niveau, faute de l'entretien de leur héros. DSLF 058 l.7 */
  entretiensManques: RefDeLieu[];
  /** Les participants vivants au dernier Niveau de leur carrière qui passent le Test de gain sans avoir pris les
   *  Revenus. CRB 048 l.19 */
  testsDeGain: string[];
  /** Les dépôts, que la clôture ne touche pas. */
  conserve: number;
  /** Les commandes, livrées à l'ouverture du prochain interlude. LDB 23 l.182 */
  commandes: string[];
  /** Les issues différées, posées après le repos de clôture. ACE 12 l.15 */
  lots: { heroId: string; lots: LotDeCloture[] }[];
  /** Le repos de la période, et l'heure de la reprise. */
  jours: number;
  reprise: number;
}

/** La période d'un interlude de `weeks` semaines ouvert à `gameTime` : son repos en jours, et l'heure de la reprise.
 *  PUR. CRB 038 l.214 */
export const periodeDeLInterlude = (gameTime: number, weeks: number, cat: Catalogue = catalogueDuProcessus()): { jours: number; reprise: number } => {
  const jours = weeks * joursParSemaine(cat);
  return { jours, reprise: aubeApresNuits(gameTime, jours, cat) };
};

/** Les intérêts que doivent à la clôture les Entreprises endettées de `s` dont un héros du groupe est investisseur
 *  (`entrepriseDuHeros`, `interetDu`) : chacun payé par les bourses de ses investisseurs vivants, dans leur ordre
 *  (`debitsDesPorteurs`), s'ils le couvrent en entier et ne refusent ni l'intérêt ni la dette ; sinon manqué. PUR.
 *  ADE3 06 l.36 ; ADE3 07 l.19, l.23, l.29 */
export function interetsDeCloture(s: EtatDeCloture): InteretDeCloture[] {
  const siennes = new Set(herosDeLInterlude(s).flatMap((h) => { const ref = entrepriseDuHeros(s, h.id); return ref ? [cleDuNoeud(ref)] : []; }));
  return etablissementsDEntreprise(s).filter((ref) => siennes.has(cleDuNoeud(ref))).flatMap((ref) => {
    const e = entrepriseDe(s, ref)!;
    const montant = interetDu(s, ref);
    if (!e.dette || montant <= 0) return [];
    const porteurs = porteursDeLaCotisation(s, { heros: Object.keys(e.investi) }).filter((h) => !h.dead);
    const paye = !e.refus && bourseCouvre(porteurs, fromBrass(montant));
    const debits = paye ? Object.fromEntries(Object.entries(debitsDesPorteurs(porteurs, montant)).map(([id, m]) => [id, toBrass(m)])) : null;
    return [{ entreprise: ref, montant, creancier: e.dette.creancier, debits }];
  });
}

/** Les établissements bâtis d'une sorte à `entretien` que tient un héros qui n'a pas pris cet interlude, dans leur ville,
 *  une Activité qui les entretient ni celle qui les a bâtis (`InterludeHeroState.activitesPrises`) : mort, en réserve ou
 *  ailleurs, il ne l'a pas prise ; le héros d'une autre compagnie que celle du groupe n'est pas de cet interlude. PUR.
 *  DSLF 058 l.7 ; DSLF 059 l.5 ; DSLF 099 l.45-51 */
export function entretiensManques(s: EtatDeCloture): RefDeLieu[] {
  const cat = catalogueDu(s);
  const { monde } = conditionCtxDe(s);
  if (!monde) return [];
  return biensDesHeros(s).flatMap(({ ref, service, heroId }): RefDeLieu[] => {
    const entretien = entreeDe('lieuxServices', service.kind.id, cat)?.entretien;
    if (!entretien) return [];
    const surPlace = monde.lieuEvalue !== undefined && memeVille(monde, monde.lieuEvalue, ref.lieu);
    const prises = surPlace ? s.interlude.perHero[heroId]?.activitesPrises ?? [] : [];
    return prises.some((id) => entretien.some((a) => a === id) || sortesABatir(garanti(activityById(id, cat), id, 'Activité prise')).includes(service.kind.id)) ? [] : [ref];
  });
}

/** Le devis de clôture de l'interlude du groupe de `s`. Devoirs du rang (`devoirsDuPouvoir` du modèle), sommes
 *  remises, ouvrages et issues différées visent les participants VIVANTS (`perHero`) ; les intérêts des Entreprises du
 *  groupe (`interetsDeCloture`), les quotas de ses membres d'un établissement (`quotasDeCloture`), puis, sous la règle
 *  `argent-a-gaspiller`, le gaspillage de toutes ses bourses après eux, et la pièce du participant sans Revenus, reste de ce gaspillage ; leurs dettes, sur ce qui leur reste ; les entretiens manqués (`entretiensManques`) ;
 *  les dépôts, ceux du groupe. LDB 21 l.108-110 ; LDB 23 l.15, l.33, l.191 ; CRB 044 l.25 ; CRB 047 l.93 ;
 *  CRB 048 l.19, l.176 ; ADE3 07 l.19 ; MyEdO/game#7129 */
export function devisDeCloture(s: EtatDeCloture): DevisDeCloture {
  const cat = catalogueDu(s);
  const itl = s.interlude;
  const gaspillage = regle('argent-a-gaspiller', cat);
  const membres = herosDeLInterlude(s);
  const participants = membres.filter((h) => itl.perHero[h.id] && !h.dead);
  // LSS 50 l.29
  const dispense = (h: Combatant) => { const r = entreeDe('careers', h.career, cat)?.sansDevoirsDuPouvoir; return !!r && regleActive(r.id, cat) === true; };
  // Lustria 86 l.100
  const sansRevenus = participants.filter((h) => !itl.perHero[h.id].didRevenus && revenusOuverts(h, cat) && !dispense(h) && modificateursDuGenre(s, h.id, 'devoirsDuPouvoirLeves').length === 0);
  const devoirs = (h: Combatant) => modeleDe(h).intermede.devoirsDuPouvoir;
  const dernierNiveau = (h: Combatant) => Math.max(0, ...levelsForCareer(h.career ?? '', cat).map((l) => l.level));
  const interets = interetsDeCloture(s);
  const interetsPayes = (heroId: string) => interets.reduce((n, i) => n + (i.debits?.[heroId] ?? 0), 0);
  const quotas = quotasDeCloture(s, (h) => toBrass(bourseOf(h)) - interetsPayes(h.id));
  const paye = (heroId: string) => quotas.reduce((n, q) => n + (q.paye && q.heroId === heroId ? q.montant : 0), interetsPayes(heroId));
  const gaspillages = !gaspillage ? [] : membres.map((h) => ({ heroId: h.id, brass: toBrass(bourseOf(h)) - paye(h.id) })).filter((g) => g.brass > 0);
  const revenus = participants.map((h) => {
    const st = itl.perHero[h.id];
    const piece = gaspillage && !st.didRevenus && modeleDe(h).intermede.pieceSansRevenus ? toBrass(enPieces(gainDeStatut(actorStatus(h, cat).tier, 1).unite, 1)) : 0;
    return { heroId: h.id, brass: st.revenueBrass + (st.retraitsBrass ?? 0) + piece };
  }).filter((r) => r.brass > 0);
  const de = (montants: readonly MontantDeHeros[], heroId: string) => montants.find((m) => m.heroId === heroId)?.brass ?? 0;
  const dettes = participants.flatMap((h) => {
    const due = dettesDe(h);
    return due > 0 ? [{ heroId: h.id, due, payee: Math.min(due, toBrass(bourseOf(h)) - paye(h.id) - de(gaspillages, h.id) + de(revenus, h.id)) }] : [];
  });
  return {
    interets,
    quotas,
    dettes,
    gaspillages,
    gaspille: gaspillages.reduce((n, g) => n + g.brass, 0),
    revenus,
    revenu: revenus.reduce((n, r) => n + r.brass, 0),
    retrogradations: sansRevenus.flatMap((h) => {
      const niveau = (h.careerLevel ?? 1) - 1;
      return devoirs(h).type === 'retrogradation' && niveau >= (premierNiveau(h.career ?? '', cat)?.level ?? Infinity) && niveau >= dernierNiveau(h) - 2 ? [{ heroId: h.id, niveau }] : [];
    }),
    entretiensManques: entretiensManques(s),
    testsDeGain: sansRevenus
      .filter((h) => devoirs(h).type === 'testDeGain' && (h.careerLevel ?? 1) >= dernierNiveau(h) && voiesDeGain(h, cat).length > 0)
      .map((h) => h.id),
    conserve: (s.bank ?? []).filter((b) => membres.some((h) => h.id === b.heroId)).reduce((n, b) => n + b.brass, 0),
    commandes: (s.pendingOrders ?? []).flatMap((o) => (o.genre === 'commande' ? [o.articleId] : o.genre === 'ouvrage' && o.objet.trappingId !== undefined ? [o.objet.trappingId] : [])),
    lots: participants
      .filter((h) => (itl.perHero[h.id].closeOps ?? []).length > 0)
      .map((h) => ({ heroId: h.id, lots: itl.perHero[h.id].closeOps! })),
    ...periodeDeLInterlude(s.gameTime, itl.weeks, cat),
  };
}

/** Les pertes d'argent de la période, bourse par bourse, sur la bourse d'avant les Activités : les `perteDeBourse` qui
 *  valent pour le participant s'additionnent sur cette même assiette, plafonnées à la bourse. LDB 22 l.36, l.115 */
export function pertesDArgentDuTirage(s: Pick<Jeu, 'interlude'> & EtatDesParticipants): { heroId: string; pct: number; brass: number }[] {
  const itl = s.interlude;
  if (!itl) return [];
  return herosDeLInterlude(s).flatMap((h) => {
    if (!itl.perHero[h.id]) return [];
    const pct = Math.min(100, modificateursDuGenre(s, h.id, 'perteDeBourse').reduce((n, m) => n + m.pct, 0));
    const brass = Math.floor((toBrass(bourseOf(h)) * pct) / 100);
    return pct > 0 && brass > 0 ? [{ heroId: h.id, pct, brass }] : [];
  });
}

/** Les modificateurs du budget d'Activités de la période pour le participant, appliqués au dénouement du tirage. LDB 22 l.52, l.87, l.123 */
export function activitesDeLaPeriode(s: Pick<Jeu, 'interlude'>, heroId: string): Extract<ModificateurDIntermede, { op: 'activitesDIntermede' }>[] {
  return modificateursDuGenre(s, heroId, 'activitesDIntermede');
}

/** Le budget d'Activités NET du participant : ce qui lui reste (`left`), et, tant que le tirage n'est pas dénoué, les
 *  modificateurs de la période qu'il attend (`activitesDeLaPeriode`), jamais sous zéro. SEULE lecture du budget,
 *  par la Condition `activitesDuGroupe` (`conditionCtxDe`) et par la dépense du groupe. LDB 23 l.5 ; CRB 048 l.5 */
export function activitesNettes(s: Partial<Pick<Jeu, 'interlude'>>, heroId: string): number {
  const interlude = s.interlude;
  const st = interlude?.perHero[heroId];
  if (!interlude || !st) return 0;
  const enAttente = interlude.phase === 'tirage' ? activitesDeLaPeriode({ interlude }, heroId).reduce((n, m) => n + m.delta, 0) : 0;
  return Math.min(st.plafond ?? Infinity, Math.max(0, st.left + enAttente));
}

/** Un modificateur de la période exige-t-il que les dépôts en banque réputée vérifient leur faillite ? LDB 22 l.111 */
export function verificationDeFaillite(s: Pick<Jeu, 'interlude'>, heroId: string): boolean {
  return modificateursDuGenre(s, heroId, 'failliteBancaire').length > 0;
}
