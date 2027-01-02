/**
 * Actions GROUPE (hors combat) — module à part du store, même patron
 * `(get, set)` que combat/ : équipement (équiper/transférer), avancement PX
 * (caractéristiques/compétences/talents/carrière, prothèses), consommables de fiche, butin.
 */
import type { ActivityDef } from '../engine/activities';
import { conclureLaPratique } from './interlude/pratique';
import { brouillonDe, type CompositionDActivite } from './verdictsDInterlude/composition';
import { entreeDeDonnee, entreeDeGeste, type Designe, type EntreeDuJournal, type RaisonDuRefus, type SourceDuFait } from '../engine/journal';
import { impossibleHorsDeSaTaille } from '../engine/size';
import { Combatant, CharKey, ItemInstance, MAINS, type Main } from '../engine/types';
import { actorStatus, statutTenu } from '../engine/social';
import { catalogueDu } from '../engine/catalogueDu';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { evalCondition, type ConditionCtx } from '../engine/flowCore';
import {
  coeurDeLaPartie,
  collectionDuCatalogue,
  entreeDe,
  type Catalogue,
  type EntreeDuDataset,
  entreeDeLEdition,
} from '../data/schemas/catalogue/catalogue';
import { effectTableDie, findEffectTableById } from '../data/schemas/catalogue/effectTables';
import { stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { essaiDArmureSchema } from '../data/schemas/grammaire/valeurs/armure';
import { findTableEntry } from '../engine/tables';
import type { Ambition } from '../data/schemas/defs-scenes/narratif';
import {
  armuresSousLesRegles,
  inventaireDesDotations,
  porteurALEquipementEffectif,
  recomputeLoadout,
  equipConflicts,
  ganteletsAuxMains,
  setCompatibleAvecSangle,
  refusDeProtection,
} from '../engine/items/armesDuPorteur';
import { avecObjet } from '../engine/items/reception';
import { choisirApparenceDObjet } from '../engine/items/apparence';
import { emplacementsDeLArme, rangementDeLObjet } from './apparence/composition';
import { contexteDeNaissanceDObjet, ficheDObjetPorte } from '../engine/items/naissance';
import { itemFromTrappingById, itemFromTrappingRef, objetTenu, domaineDeLObjet, estLieAUnDomaine } from '../engine/items/gabarit';
import { type TrappingResolver } from '../data/schemas/trappings.types';
import { retirerLesUnites, unitesDeLObjet } from '../engine/items/inventaire';
import { refusHorsDuMonde, refusDOter, refusDuMecanisme } from '../engine/items/mecanisme';
import { resoudreLesDotations } from '../engine/items/dotations';
import { loadoutCreate, loadoutDelete, loadoutSetSlot, casesDeMain } from '../engine/items/lots';
import { essaiPour, quitterSonPorteur, tableDEssayage } from '../engine/items/charge';
import { estUnGanteletVerrouille } from '../engine/items/retenue';
import { isWearable, armuresSansLeurDoublure, manqueDeDoublure } from '../engine/items/port';
import { canStow } from '../engine/items/contenants';
import { itemLabel } from '../engine/items/don';
import { detruireLObjetVise } from '../engine/items/usure';
import { isOffHandEligible, setADeuxMains, mainsDuPorteur } from '../engine/items/maniement';
import { objetEtContenu } from '../engine/items/lacher';
import { attendUnPoison, estUnPoison } from '../engine/consumables';
import { bouclierSangle, maniementAvecSangle, peutSeSangler } from '../engine/qualities/dispatch';
import { entretienDeLObjet, occupantDeLObjet } from '../engine/magieDesObjets';
import type { Possession } from '../engine/possession';
import {
  possessionLabel,
  profilDeLaBete,
  traitsDeDressage,
  estLieeAuMaitre,
  estNeeEnPersonnage,
  partageLaVie,
  sansLeLienDeVie,
  tientSonSac,
} from '../engine/possession';
import {
  resolveCarrier,
  porteurLocalise,
  porteurDeLObjet,
  refusSansPorteur,
  refusDuHerosPorteur,
  lotDeLObjet,
  mettreAPart,
  objetsDuPorteur,
  ecrireLesPorteurs,
  patchDuTransfert,
} from './monde/carrier';
import { libererLesEspritsDesObjetsBrises } from './espritsDesObjets';
import { faitsDesGriefs } from './griefs';
import { carriersColocated } from '../engine/cargo';
import { refuserGeste, refuserGesteDuSiege } from './refusVisible';
import { portDe, type LaissezPasser } from '../engine/actesReconnus';
import { objetsPrisEnMain } from './combat/pieces';
import type { GesteRetenu } from './pendings/cloture';
import { franchirLaPorte, retirerLesConsentements } from './infraction';
import { accomplirLActe, jouerLAugmentation, jouerLePort } from './triggeredEffects';
import type { ActionsDuNoyau, GesteDuNoyau, GesteFermable } from './actionsDuNoyau';
import { tirerSurLaFiche } from './tiragesDePersonnage';
import { refusDepensePx, refusDInventaire, refusDuBackground, refusDuTirageDeFiche, refuseSi, type EtatDeLaDepense } from './verrousDeFiche';
import {
  entrainementDeLaMain,
  talentsAQuitter,
  refusDAcquerirLeTalent,
  refusDePx,
  contexteDeChangement,
  refusDAugmentation,
  refusDAchatDuSort,
  prixDuSort,
  sortDeLaCle,
} from './depenseDePx';
import {
  acheterLaReeducation,
  quitterUnePrise,
  buyCharAdvance as engineBuyCharAdvance,
  buySkillAdvance as engineBuySkillAdvance,
  buyTalent as engineBuyTalent,
  buySpell as engineBuySpell,
  changeCareer as engineChangeCareer,
  niveauNeuf,
  passageOuvert,
  PX_DU_TRAIT,
  carrieresAtteintes,
  niveauAcheve,
  contexteDeCarriere,
  inCareerChar,
  coutDuTalent,
  voieSansProtection,
  poserLaCarriere,
} from '../engine/advancement';
import { entreeSansObjet } from '../engine/ops/sansObjet';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { valeurSansTirage } from '../engine/formule';
import { cocherUnAchat } from '../engine/casesDeCarriere';
import {
  skillSlots,
  freeSlotFor,
  slotCovers,
  designateSlot,
  acquerirTalent,
  type CareerSlot,
} from '../engine/careerSlots';
import {
  applyTalentAcquisition,
  competenceEnCarriere,
  retenirLAjout,
  talentEnCarriere,
  prixDuTalentOuvert,
  maximaDesReserves,
  reporterLaHausseDesMaxima,
} from '../engine/talentEffects';
import {
  cleDeProgression,
  modeleDe,
  type Coeur,
} from '../engine/modeleDeProgression';
import { skillCharacteristicById } from '../engine/character';
import { partieDuBrasInutilisable } from '../engine/bras';
import { nextProsthesisTier, grantProsthesisTier } from '../engine/trauma';
import { blessuresReconciliees } from '../engine/characteristics';
import {
  add,
  fromBrass,
  montantAuPct,
  toMoney,
  Money,
  toBrass,
  type Status,
  PA_PER_SC,
} from '../engine/money';
import { prendUnComposant } from '../engine/magic';
import { politiqueDIncantation } from '../engine/politiqueDIncantation';
import { itemCapability } from '../engine/capabilities';
import { sansEffetEnJeu } from '../engine/traits/dispatch';
import {
  auDomaineDuLancement,
  domaineDuLancement,
  domainesPratiques,
  corruptionDuSort,
  oublierLeSort,
  sortsPerdusAvec,
  vautUnePrise,
  ecrireLesGrimoires,
  eligibleTalent,
} from '../engine/grimoire';
import { choixDeSorts, cleDeLaListe } from '../engine/sortsDuPnj';
import { corruptionThresholdExceeded, recoitLaCorruption } from '../engine/corruption';
import { talentDeDestinee } from '../engine/acquisitionTalents';
import { ambitionsDeLaPartie, objetDuNarratif } from './monde/resolveursDuNarratif';
import {
  careerLabelFor,
  displayLabelForSex,
  refLabel,
  sexeDuPorteur,
  nomAuDeDeLaDotation,
} from '../data/schemas/catalogue/libelles';
import { levelsForCareer, niveauVise, niveauxDeCompetence, premierNiveau } from '../data/schemas/catalogue/porteurs';
import { idDObjet } from '../data/schemas/catalogue/objets';
import { t } from '../i18n';
import { decidingSeat, refusDeDecisionDeGroupe, seatSlotsRemaining, withActingSeat } from './netOwnership';
import { ouvrirLesNaissancesPuis } from './naissances';
import { bandesDesJoueurs, rangDAjout, rangsDuGroupe, seatOwns, siegeDuHeros } from './sieges';
import {
  actorIn,
  ecrireActeur,
  ecrireLePorteur,
  laBeteEnJeu,
  maitreDuPorteur,
  porteurParId,
} from './monde/combatants';
import { releaseSeat } from './monde/seating';
import type { Scene } from './monde/scene';
import { persisterLeHeros } from './plateforme';
import {
  creditBourse,
  faitsDesGagesPayes,
  patchDuCredit,
  payWithAllocation,
  perHead,
  refusDeBourse,
  soloPayer,
  totalDesBourses,
  payerLesGagesDuHeros,
  refusDesGages,
} from './bourseFlow';
import {
  contratDe,
  estIncessible,
  francTireur,
  semaineCourante,
  sansSesGages,
} from '../engine/gages';
import { refusDeLaBande } from '../engine/factions';
import {
  entreeDeFait,
  faitDAcquis,
  faitDArgent,
  faitDeGages,
  faitDePossession,
  faitDePx,
  objetPossede,
  type CauseDuDepart,
  type FaitDAcquis,
  faitDeConnaissance,
} from '../engine/faits';
import { ensureBourse, bourseOf, reunirLesBourses, withBourseMoney } from '../engine/bourse';
import { fabriqueLocale, type FabriqueDId } from '../engine/fabriqueDId';
import type { PorteeDeCotisation } from '../data/schemas/grammaire/mecanique/valeursDOp';
import { patchAvecIdsNeufs } from './idsDuMonde';
import { nomDuPorteur, poserLObjet } from './objetsAuSol';
import { ACTION_GATES, etatDeLaBarre } from './actionRegistry';
import { finishPlayerAction } from './combat/finDeCombat';

import type { Get, Set, SetDesClesReservees } from './flowTypes';
import { surfaceTientLaMain, type ArbiterState } from './modalArbiter';
import { purposeDeLaCascadeEnCours, pushStep, type TableStepDef } from './cascade';
import {
  choiceStep,
  dieStep,
  idDansLaSequence,
  openSequence,
  ouvrirLEtape,
  tableStep,
} from './rollSeam';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';
import { totalDuDe, type DiceSpec, type FacesDeNaissance } from '../engine/dice';
import { estDotationDArgent } from '../data/schemas/catalogue/objets';
import type { TrappingRef } from '../data/schemas/grammaire/reference';
import {
  apercuDeLEngagement,
  carriereDeLEngagement,
  herosDeLEngagement,
  possessionsDeLEngagement,
  refusDeLEntreeDeLEngagement,
  richesseDeLEngagement,
  verdictDEngagement,
  type HerosABatir,
  type HerosEngage,
  type RemplacantEngage,
} from './creation/engagement';
import { memeCleDObjectif, type Jeu, type MembreDeLaReserve, type Objective, type PorteurDObjectif } from './etat';
import type { EtatDAvancement } from './monde/advancement';
import { activiteDuChangement } from './verdictsDInterlude/accueil';
import { refusDuChangementDeCarriere, savoirsDuHeros } from './verdictsDInterlude/carriere';
import { memeSpecialisation, type Id, type RefDesignee } from '../data/schemas/grammaire/ref';
import { applyMiscast } from './combat/contrecoupDuSort';
import { competencesDuTalent } from '../engine/skills';
import { gainCorruption, ouvrirLaMutationDEntreeDeNiveau, type MutationDEntreeDeNiveau } from './corruptionFlow';
import { touchActors } from './combatOrParty';
import { applyEffects, runFlow } from './effets/effets';
import { runCombatFlow } from './combat/triggeredTest';
import { visePersonneChoisie } from './personneChoisie';
import { offrirUnSecret, SECRET_DU_PRETIRE, volerUnCompagnon } from './secretsDuPretire';
import { cloturer } from './effets/suites';
import { jouerFlowEntier, nePeutPasDifferer } from './effets/marche';
import { desDeLaGrappe } from './effets/ops';
import { jaugesALaBascule } from './jaugesDeCampagne';
import type { CatalogueDeLaPartie, FabriqueDuNoyau } from './machinerieDuNoyau';
import type { IdDeCompagnie, IdDeProfil } from './designations';
import { gardienDuBateau } from './bateauDuVoyage';
import {
  avecLaCompagnie,
  avecLaReserve,
  compagnieDeLaPlace,
  compagnieParId,
  drapeauxALaBascule,
  effectifDeLaCompagnie,
  herosDeLInterlude,
  herosDeLaReserve,
  hommesDeMainDe,
  membreParId,
  placeDuHeros,
  sansSurvivant,
  compagnieTenante,
  participantDeLaCompagnie,
  positionDuGroupe,
  refusAutreLieu,
  refusDuLieuOccupe,
  refusEnRoute,
  reserveDuHeros,
  type EtatDesCompagniesEtPlaces,
  type PlaceDuHeros,
  herosPlaces,
  nommesPlaces,
  alliesDuHeros,
  couchageDeLaRecrue,
} from './compagnies';
import { nommerALaFondation, refusDEquiperLHomme, refusDePrendreALHomme, porteursDuPot, tientSaBourse, type EtatDesRangs } from './lieutenants';
import { refusDeLaCompagnie } from './besoinsDeCompagnie';
import { installerLeMembre } from './lieuDeLaReserve';
import { seedStartingPossessions } from './possessionsFlow';
import { poserLEntrepriseDeDepart, poserLesBiensDuHeros } from './tenueFlow';
import { poserLesContactsDeDepart } from './contacts';
import { idDeRosterDuMembre } from './persistance/roster';
import {
  SORTIES_DEFINITIVES,
  etatDuHerosRetire,
  premierJeuDuGroupe,
  premierJeuDuHeros,
  reprendreLeHeros,
  inscrireLeRetrait,
} from './succession';
import { refusHorsDEtatDAgir } from './refusDuTour';
import { garanti } from '../lib/garanti';
import { GENRE_DU_HEROS } from '../lib/idDeHerosDuRoster';
import { apprendreLeProdige } from '../engine/petitsProdiges';
import { dataLabel } from '../data/schemas/dataLabel';
import { campOf, followsCharacterRules } from '../engine/relations';
import { nomDe } from '../engine/nom';
import { subirUnConge, tirerLaConscienceDuMembre } from './conscience';
import { jouerLaDepouille } from './triggeredEffects';
import { nouerLeCompagnon } from './caractereDesCompagnons';
import { remettreLesBiens } from './biensDEntreprise';

/** Les clés des emplacements de carrière du héros, Compétences puis Talents (`contexteDeCarriere`), que `designerLeCreneau`
 *  désigne. */
export function creneauxDuHeros(hero: Combatant, cat: Catalogue = catalogueDuProcessus()): string[] {
  const ctx = contexteDeCarriere(hero, hero.career ?? '', hero.careerLevel ?? 1, cat);
  return [...ctx.skillSlots, ...ctx.talentSlots].map((sl) => sl.key);
}

/** Pose `equipped` à `porte` sur un item d'un porteur (héros OU possession, #620) en place : le porter retire d'abord
 *  les conflits de port (armure de même couche, autre cape — LDB 63, échange façon jeu vidéo), dont le geste `troquer`
 *  du porteur `acteur` est le retour ; l'armure qui y perd la doublure qu'elle exige s'ôte (`armuresSansLeurDoublure`). `items`
 *  est muté EN PLACE (référence du porteur clone). ADE3 25 l.46 */
export function applyEquip(
  porteur: { items: ItemInstance[] } & Partial<Pick<Combatant, 'loadouts'>>,
  uid: string, porte: boolean, acteur: Designe, cat: Catalogue = catalogueDuProcessus(),
): EntreeDuJournal | null {
  let msg: EntreeDuJournal | null = null;
  const it = porteur.items.find((i) => i.uid === uid);
  if (!it || it.equipped === porte) return msg;
  const avant = porteur.items.map((i) => ({ ...i }));
  it.equipped = porte;
  if (porte) {
    it.inside = undefined; // on ne porte pas un objet rangé dans un sac : il en sort d'abord
    const out = equipConflicts(porteur, it, cat);
    for (const o of out) o.equipped = false;
    const [premier, ...autres] = [...out, ...oterSansDoublure(avant, porteur.items, cat)];
    if (premier) msg = entreeDeGeste(acteur, { verbe: 'troquer', objet: objetTenu(it), contre: [objetTenu(premier), ...autres.map((o) => objetTenu(o))] });
  } else oterSansDoublure(avant, porteur.items, cat);
  return msg;
}

/** Ôte en place, et rend, les armures de `items` qui perdent la doublure qu'elles avaient dans `avant`
 *  (`armuresSansLeurDoublure`). ADE3 25 l.46 */
function oterSansDoublure(avant: readonly ItemInstance[], items: ItemInstance[], cat: Catalogue): ItemInstance[] {
  const otees = armuresSansLeurDoublure(avant, items, cat);
  for (const i of otees) i.equipped = false;
  return otees;
}

/** L'id du porteur de l'objet `uid` (`porteurDeLObjet`), `undefined` après son refus dit (`refusSansPorteur`). Hors combat
 *  (`refusDInventaire` d'abord), ce porteur est un héros du groupe ou une possession. */
function porteurDuGroupe(get: Get, set: Set, uid: string): string | undefined {
  return refuseSi(get, set, (s) => refusSansPorteur(s, uid)) ? undefined : porteurDeLObjet(get(), uid);
}

/** L'id du porteur de l'objet `uid` qui le quitte (`porteurDuGroupe`), `undefined` aussi quand son mécanisme le retient
 *  (`refusDOter`), refus dit. ADE3 27 l.28 */
function porteurQuiSEnDefait(get: Get, set: Set, uid: string): string | undefined {
  const id = porteurDuGroupe(get, set, uid);
  if (id === undefined) return undefined;
  const it = garanti(objetsDuPorteur(garanti(resolveCarrier(get(), id), id, 'porteur')).find((i) => i.uid === uid), uid, 'objet du porteur');
  return refuseSi(get, set, () => refusDOter(it, get().catalogue)) ? undefined : id;
}

/** L'id du héros qui porte l'objet `uid`, engagé ou en réserve (`placeDuHeros`), `undefined` après son refus dit
 *  (`refusDuHerosPorteur`). MyEdO/game#5251 */
function herosPorteur(get: Get, set: Set, uid: string): string | undefined {
  return refuseSi(get, set, (s) => refusDuHerosPorteur(s, uid)) ? undefined : porteurDeLObjet(get(), uid);
}

/** Pourquoi le héros `c` ne peut pas porter son objet `uid` : une protection que sa voie ou un statut lui interdit (`refusDeProtection`) ; un gantelet verrouillé quand l'un de ses sets tient déjà
 *  un gantelet dans chaque main (`ganteletsAuxMains`) ; une pièce au mécanisme bloqué (`refusDuMecanisme`) ; une pièce qui en échange une que son mécanisme retient (`refusDOter`) ; une armure sans la doublure qu'elle exige (`manqueDeDoublure`),
 *  qui ne lui va pas (`essaiPour`), ou impossible hors de sa Taille (`impossibleHorsDeSaTaille`). AA 55 l.13 ; ADE II 21 l.304 ; ADE3 25 l.46 ; ADE3 22 l.31 ; ADE3 27 l.28 */
export function refusDePorter(c: Combatant, uid: string, cat: Catalogue = catalogueDuProcessus()): RaisonDuRefus | null {
  const it = c.items?.find((i) => i.uid === uid);
  const interdite = it && refusDeProtection(c, it, cat);
  if (interdite) return interdite;
  const bloquee = it && refusDuMecanisme(it, cat);
  if (bloquee) return bloquee;
  if (it && essaiPour(it, c, cat) === 'non') return { motif: 'armureNeVaPas', qui: nomDe(c), objet: dataLabel(itemLabel(it, cat)) };
  if (it && peutSeSangler(it, cat) && !maniementAvecSangle(c, it, cat)) return { motif: 'sangleIncompatible' };
  if (it && manqueDeDoublure(c.items!, it, cat)) return { motif: 'doublureManquante', objet: dataLabel(itemLabel(it, cat)) };
  const retenue = it && equipConflicts(c, it, cat).map((o) => refusDOter(o, cat)).find((r) => r !== null);
  if (retenue) return retenue;
  if (it && impossibleHorsDeSaTaille(it, c.size, cat)) return { motif: 'armureHorsDeSaTaille', qui: nomDe(c) };
  return it && estUnGanteletVerrouille(it) && ganteletsAuxMains(c, it, cat).tenus >= MAINS.length
    ? { motif: 'mainsGantelees', qui: nomDe(c) } : null;
}

/** Pourquoi la possession `p` ne peut pas porter son objet `it` : une bête qui ne tient pas son sac (`tientSonSac`) ne porte
 *  que ce qui est né avec elle, l'armure de monture et ce qui n'est ni une arme ni porté sur soi (`isWearable`) ; une pièce au
 *  mécanisme bloqué (`refusDuMecanisme`). AA 70 l.46 ; ADE3 27 l.28 ; #6267 */
export function refusDePorterDeLaPossession(p: Possession, it: ItemInstance, cat: Catalogue): RaisonDuRefus | null {
  const surUnePersonne = isWearable(it, cat) || it.kind === 'melee' || it.kind === 'distance';
  if (p.nature === 'bete' && !tientSonSac(p, cat) && surUnePersonne && !itemCapability(it, 'armureDeMonture') && it.possessionDeDepart !== p.uid) {
    return { motif: 'armureNeVaPas', qui: dataLabel(possessionLabel(p, cat)), objet: dataLabel(itemLabel(it, cat)) };
  }
  return refusDuMecanisme(it, cat);
}

/** Le genre du jet d'essayage d'une armure. ADE3 22 l.11-19 */
const ESSAYAGE = 'essayageDArmure';

/** Ouvre l'essayage de l'armure `it` par le héros `hero` : le jet sur la table de son Groupe (`tableDEssayage`).
 *  ADE3 22 l.11-19 */
function essayerLArmure(get: Get, set: Set, passe: LaissezPasser, hero: Combatant, it: ItemInstance): void {
  const cat = get().catalogue;
  const titre = t('essayage.titre', { objet: itemLabel(it, cat) });
  const etape = tableStep({
    id: idDansLaSequence(get, ESSAYAGE), kind: ESSAYAGE, label: titre, icon: 'navigation/des', actorId: hero.id,
    table: { tableId: garanti(tableDEssayage(it, cat), it.uid, 'table d’essayage') },
    stake: stakeRef('flux', 'essayage-d-armure', undefined, cat), meta: { itemUid: it.uid, passe },
  });
  if (etape) ouvrirLEtape(get, set, etape, titre);
}

/** Les tables tirées `ids`, chacune au dé et aux rangées de sa fiche, qui dit le libellé de sa rangée. */
export const tablesTirees = (ids: readonly string[], cat: Catalogue): ReadonlyMap<string, TableStepDef> => new Map(
  ids.map((tableId) => {
    const { label, entries } = findEffectTableById(tableId, cat);
    return [tableId, {
      label, die: effectTableDie(tableId, cat),
      rows: entries.map((r) => ({ ...r, id: garanti(r.id, tableId, 'id de rangée') })),
      lines: (die: number) => [garanti(findTableEntry(entries, die).label, tableId, 'libellé de rangée')],
    }];
  }),
);

/** Les tables d'essayage des Groupes d'armure (`weaponGroups.essayage`). ADE3 22 l.13-19 */
const tablesDEssayage = (cat: Catalogue): ReadonlyMap<string, TableStepDef> =>
  tablesTirees(collectionDuCatalogue('weaponGroups', cat).flatMap((g) => (g.essayage ? [g.essayage.id] : [])), cat);

/** Équipe (`porte`) ou déséquipe un objet de son PORTEUR (héros de `party` OU possession de `possessions`, doctrine
 *  « porteur unique » #614/#620) ; rejoué, il ne change rien — un héros recalcule aussi ses armes/armure actives
 *  (`recomputeLoadout`, réservé aux Combatant : une possession n'a pas de loadout d'arme), et essaie d'abord l'armure faite
 *  pour un autre (`essayerLArmure`) ; le refus d'une possession est celui de `refusDePorterDeLaPossession`, un homme de main s'équipe seul (`refusDEquiperLHomme`). Une arme se tient en main par `garnirLaPanoplie`. ADE3 22 l.11 ; AA 70 l.46 */
export function equiperLObjet(get: Get, set: Set, uid: string, porte: boolean): void {
  if (refuseSi(get, set, (s) => refusDInventaire(s))) return;
  const carrierId = porte ? porteurDuGroupe(get, set, uid) : porteurQuiSEnDefait(get, set, uid);
  if (!carrierId) return;
  const etat = get();
  const porteur = resolveCarrier(etat, carrierId);
  if (porteur?.nature === 'heros' && refuseSi(get, set, () => refusDEquiperLHomme(etat, porteur.hero, porteur.hero.items?.filter((i) => i.uid === uid)))) return;
  if (porte && porteur && refuseSi(get, set, () => {
    if (porteur.nature === 'heros') return refusDePorter(porteur.hero, uid, etat.catalogue);
    const { possession: p } = porteur;
    return refusDePorterDeLaPossession(p, garanti(p.items.find((i) => i.uid === uid), uid, 'objet à porter'), etat.catalogue);
  })) return;
  if (porte && porteur?.nature === 'heros') {
    const it = garanti(porteur.hero.items?.find((i) => i.uid === uid), uid, 'objet à porter');
    const passe = franchirLaPorte(get, set, porteur.hero, it.equipped ? [] : [portDe([it])], { verbe: 'equiperLObjet', args: [uid, true] });
    if (!passe) return;
    if (essaiPour(it, porteur.hero, etat.catalogue) === undefined) return essayerLArmure(get, set, passe, porteur.hero, it);
    return mettreEnUsage(get, set, passe, carrierId, uid);
  }
  basculerLUsage(get, set, carrierId, uid, porte);
}

/** Le héros `heroId`, admis (`passe`), porte l'objet `uid`, et l'acte se joue (`jouerLePort`). LDB 40 l.25-31 */
function mettreEnUsage(get: Get, set: Set, passe: LaissezPasser, heroId: string, uid: string): void {
  const objet = (): ItemInstance | undefined => membreParId(get(), heroId)?.items?.find((i) => i.uid === uid);
  const enUsage = !!objet()?.equipped;
  basculerLUsage(get, set, heroId, uid, true);
  const porte = objet();
  if (!enUsage && porte?.equipped) accomplirLActe(get, set, heroId, (h) => jouerLePort(get, set, passe, h, [porte]));
}

/** Écrit le port de l'objet `uid`, ou son retrait, sur son porteur `carrierId`. */
function basculerLUsage(get: Get, set: Set, carrierId: string, uid: string, porte: boolean): void {
  let msg: EntreeDuJournal | null = null;
  set((s: Jeu & Partial<CatalogueDeLaPartie>) => {
    const carrier = resolveCarrier(s, carrierId);
    if (!carrier) return {};
    const cat = catalogueDu(s);
    if (carrier.nature === 'heros') {
      return ecrireActeur(s, carrierId, (h) => {
        const clone: Combatant = structuredClone(h);
        msg = applyEquip({ items: clone.items ??= [], loadouts: clone.loadouts }, uid, porte, { id: clone.id, nom: nomDe(clone) }, cat);
        recomputeLoadout(clone, cat);
        return clone;
      });
    }
    return {
      possessions: s.possessions.map((p) => {
        if (p.uid !== carrierId) return p;
        const clone: Possession = structuredClone(p);
        msg = applyEquip(clone, uid, porte, { id: clone.uid, nom: possessionLabel(clone, cat) }, cat);
        return clone;
      }),
    };
  });
  if (msg) get().ecrireAuJournal(msg);
}

/** Range (`containerUid` non-null) ou sort (null) un objet d'un PORTEUR d'un contenant (LDB 64). Ranger
 *  vérifie la capacité (`canStow`) et met l'objet à l'état « rangé » (ni porté ni tenu) ; sortir le remet
 *  en vrac. Renvoie le geste `ranger` ou `sortir` du porteur `acteur`, ou le refus de capacité (`refus`, que l'appelant dit par
 *  `refuserGeste`) ; `items` muté EN PLACE. */
function applyStow(
  items: ItemInstance[], uid: string, containerUid: string | null, acteur: Designe, cat: Catalogue,
): { moved: true; msg: EntreeDuJournal } | { moved: false; refus: RaisonDuRefus | null } {
  const it = items.find((i) => i.uid === uid);
  if (!it) return { moved: false, refus: null };
  if (containerUid) {
    if (!canStow({ items }, it, containerUid, cat)) return { moved: false, refus: { motif: 'stowTooBig', qui: dataLabel(acteur.nom), objet: dataLabel(it.label) } };
    const bag = items.find((i) => i.uid === containerUid);
    const avant = items.map((i) => ({ ...i }));
    it.inside = containerUid; // rangé : ni porté ni tenu
    it.equipped = false;
    oterSansDoublure(avant, items, cat);
    return { moved: true, msg: entreeDeGeste(acteur, { verbe: 'ranger', objet: objetTenu(it), ...(bag ? { dans: objetTenu(bag) } : {}) }) };
  }
  it.inside = undefined; // sorti du sac (remis en vrac)
  return { moved: true, msg: entreeDeGeste(acteur, { verbe: 'sortir', objet: objetTenu(it) }) };
}

/** Pourquoi `porteurId` ne retire pas l'objet `uid` du hors du monde (`ItemInstance.horsDuMonde`), `null` s'il l'en retire : le sort qui l'y a
 *  rangé le rend seul (`parLeSort`) ; en combat, c'est l'Action de son tour (`etatDeLaBarre`, `action-libre`). VDM 51 l.246 ; ISS 11 l.25 */
export function refusDeRetirerDuHorsDuMonde(s: Jeu & Partial<CatalogueDeLaPartie>, uid: string, porteurId: string): RaisonDuRefus | null {
  const objet = actorIn(s, porteurId)?.items?.find((i) => i.uid === uid);
  if (objet?.horsDuMonde?.parLeSort) return refusHorsDuMonde(objet, catalogueDu(s));
  if (!s.battle) return null;
  const barre = etatDeLaBarre(s);
  if (barre.forme !== 'ouverte') return barre.raison;
  const { active, battle } = barre;
  if (active.id !== porteurId) return { motif: 'horsDuTour', qui: nomDe(actorIn(s, porteurId) ?? active) };
  const offre = ACTION_GATES['action-libre']({ active, battle, scene: s.scene, gameTime: s.gameTime, catalogue: catalogueDu(s), args: {} });
  return offre.ok ? null : offre.reason!;
}

/** Retire du hors du monde l'objet `uid` de `porteurId`, avec ce qu'il contient. VDM 51 l.246 ; ISS 11 l.25 */
function retirerDuHorsDuMonde(get: Get, set: Set, uid: string, porteurId: string): void {
  if (refuseSi(get, set, (s) => refusDeRetirerDuHorsDuMonde(s, uid, porteurId))) return;
  let msg: EntreeDuJournal | null = null;
  set((s: Jeu & Partial<CatalogueDeLaPartie>) => ecrireActeur(s, porteurId, (h) => {
    const clone: Combatant = structuredClone(h);
    const it = clone.items?.find((i) => i.uid === uid);
    if (it) for (const i of objetEtContenu(clone, it)) delete i.horsDuMonde;
    reunirLesBourses(clone);
    if (it) msg = entreeDeGeste({ id: clone.id, nom: nomDe(clone) }, { verbe: 'sortir', objet: objetTenu(it) });
    recomputeLoadout(clone, catalogueDu(s));
    return clone;
  }));
  const dit = garanti<EntreeDuJournal>(msg, uid, 'objet retiré du hors du monde');
  if (get().battle) finishPlayerAction(get, set, { auteur: porteurId }, [dit], 'objet');
  else get().ecrireAuJournal(dit);
}

/** Même patron qu'`equiperLObjet` (clone + recomputeLoadout réservé au héros) — porteur héros OU possession. Sortir un objet
 *  hors du monde l'en retire (`retirerDuHorsDuMonde`). */
export function rangerLObjet(get: Get, set: Set, uid: string, containerUid: string | null): void {
  const porteurId = porteurDeLObjet(get(), uid);
  const porteur = porteurId === undefined ? undefined : actorIn(get(), porteurId);
  if (porteur && containerUid === null && porteur.items?.find((i) => i.uid === uid)?.horsDuMonde) return retirerDuHorsDuMonde(get, set, uid, porteur.id);
  if (refuseSi(get, set, (s) => refusDInventaire(s))) return;
  const carrierId = porteurQuiSEnDefait(get, set, uid);
  if (!carrierId) return;
  let r: ReturnType<typeof applyStow> | null = null;
  set((s: Jeu & Partial<CatalogueDeLaPartie>) => {
    const carrier = resolveCarrier(s, carrierId);
    if (!carrier) return {};
    const cat = catalogueDu(s);
    if (carrier.nature === 'heros') {
      return ecrireActeur(s, carrierId, (h) => {
        const clone: Combatant = structuredClone(h);
        clone.items ??= [];
        r = applyStow(clone.items, uid, containerUid, { id: clone.id, nom: nomDe(clone) }, cat);
        if (!r.moved) return h; // capacité insuffisante ou item introuvable : aucune mutation, pas de recompute
        recomputeLoadout(clone, cat);
        return clone;
      });
    }
    return {
      possessions: s.possessions.map((p) => {
        if (p.uid !== carrierId) return p;
        const clone: Possession = structuredClone(p);
        r = applyStow(clone.items, uid, containerUid, { id: clone.uid, nom: possessionLabel(clone, cat) }, cat);
        return r.moved ? clone : p;
      }),
    };
  });
  const issue = r as ReturnType<typeof applyStow> | null;
  if (issue?.moved) get().ecrireAuJournal(issue.msg);
  else if (issue?.refus) refuserGeste(get, set, issue.refus);
}

/** Applique une mutation de loadout à un héros (clone + recompute), même pattern qu'equiperLObjet. */
function mutLoadout(set: Set, heroId: string, fn: (c: Combatant, cat: Catalogue) => void): void {
  set((s: Jeu & Partial<CatalogueDeLaPartie>) => ecrireActeur(s, heroId, (h) => {
    const clone: Combatant = structuredClone(h);
    const cat = catalogueDu(s);
    fn(clone, cat);
    recomputeLoadout(clone, cat);
    return clone;
  }));
}

/** Applique `fn` au loadout du héros, sauf refus d'inventaire (`refusDInventaire`) ou d'un porteur sans place de héros
 *  (`placeDuHeros` : une bête, dont chaque arme a son set), qui se DIT. */
function gesteDeSet(get: Get, set: Set, heroId: string, fn: (c: Combatant, cat: Catalogue) => void): void {
  if (refuseSi(get, set, (s) => refusDInventaire(s) ?? (placeDuHeros(s, heroId) ? null : { motif: 'horsDesPlaces' }))) return;
  mutLoadout(set, heroId, fn);
}

export function creerLaPanoplie(get: Get, set: Set, heroId: string): void {
  gesteDeSet(get, set, heroId, (c) => loadoutCreate(c));
}
/** Refus de supprimer le set `id` de `hero` : la raison affichée, ou `null`. Combat (`refusDInventaire`), set
 *  introuvable, set d'une arme invoquée (le sort le gère), dernier set (le héros en garde toujours un), celui de qui s'équipe seul (`refusDEquiperLHomme`).
 *  Verdict UNIQUE de `supprimerLaPanoplie` et du bouton Supprimer d'`EquipmentPanel`. */
export function refusDeSupprimerSet(s: Pick<Jeu, 'battle'> & EtatDesRangs, hero: Combatant, id: string): RaisonDuRefus | null {
  const verrou = refusDInventaire(s);
  if (verrou) return verrou;
  const lo = hero.loadouts?.find((l) => l.id === id);
  if (!lo) return { motif: 'loadoutNotFound' };
  if ((hero.items ?? []).find((it) => it.uid === lo.main)?.conjured) return { motif: 'loadoutConjured' };
  const suivant = hero.loadouts?.find((l) => l.id !== id);
  if (!suivant) return { motif: 'loadoutLast' };
  return hero.activeLoadoutId === id && !setCompatibleAvecSangle(hero, suivant, catalogueDu(s)) ? { motif: 'sangleIncompatible' } : refusDEquiperLHomme(s, hero);
}

export function supprimerLaPanoplie(get: Get, set: Set, heroId: string, id: string): void {
  const hero = placeDuHeros(get(), heroId) && membreParId(get(), heroId);
  const refus: RaisonDuRefus | null = hero ? refusDeSupprimerSet(get(), hero, id) : { motif: 'horsDesPlaces' };
  if (refus || !hero) return void refuserGeste(get, set, refus ?? { motif: 'horsDesPlaces' });
  prendreEnMain(get, set, hero, (c) => loadoutDelete(c, id), { verbe: 'supprimerLaPanoplie', args: [heroId, id] });
}
/** Refus de tenir `uid` (ou de vider l'emplacement, `null`) dans la main `slot` du set `loadoutId` : la
 *  raison affichée, ou `null`. Verdict UNIQUE du geste `garnirLaPanoplie` et des deux écrans d'armes
 *  (`EquipmentPanel`, `HandPicker`). `hero` = la copie que l'appelant lit (`membreParId`). LDB 14 l.136 */
export function refusEmplacementDeMain(
  s: Pick<Jeu, 'battle'> & Partial<CatalogueDeLaPartie>, hero: Combatant, loadoutId: string, slot: Main, uid: string | null,
): RaisonDuRefus | null {
  const verrou = refusDInventaire(s);
  if (verrou) return verrou;
  const lo = hero.loadouts?.find((l) => l.id === loadoutId);
  if (!lo) return { motif: 'loadoutNotFound' };
  if ((hero.items ?? []).find((it) => it.uid === lo.main)?.conjured) return { motif: 'loadoutConjured' };
  const cat = catalogueDu(s);
  if (slot === 'secondaire' && setADeuxMains(hero, lo, cat)) return { motif: 'offHandTwoHanded' };
  if (uid == null) return null;
  const it = (hero.items ?? []).find((i) => i.uid === uid);
  if (!it) return { motif: 'loadoutItemNotFound' };
  const interdite = refusDeProtection(hero, it, cat);
  if (interdite) return interdite;
  if (it.equipped && isWearable(it, cat)) return { motif: 'loadoutWorn' };
  const cases = casesDeMain(hero, cat);
  if ((!cases.main || partieDuBrasInutilisable(hero, 'main') || partieDuBrasInutilisable(hero, 'secondaire'))
    && (!cases[slot] || mainsDuPorteur(hero, it, true, cat) === 2)) return { motif: 'mainInutilisable' };
  const sangle = bouclierSangle(hero, cat);
  if (slot === 'secondaire' && !isOffHandEligible(it, cat, sangle)) return { motif: 'offHandIneligible' };
  if (sangle && !setCompatibleAvecSangle(hero, lo, cat, { main: slot, objet: it })) return { motif: 'sangleIncompatible' };
  const autre = (hero.items ?? []).find((i) => i.uid !== uid && i.uid === lo[slot === 'main' ? 'secondaire' : 'main']);
  const gantelees = ganteletsAuxMains(hero, it, cat).portes.length + (autre && estUnGanteletVerrouille(autre) ? 1 : 0);
  return estUnGanteletVerrouille(it) && gantelees >= MAINS.length ? { motif: 'mainsGantelees', qui: nomDe(hero) } : null;
}

/** Met l'objet `uid` dans la main `slot` de la panoplie `id` du héros `heroId`, ou l'en ôte (`null`) ; refusé par `refusEmplacementDeMain`, et
 *  à un homme de main, qui s'équipe seul (`refusDEquiperLHomme`). */
export function garnirLaPanoplie(get: Get, set: Set, heroId: string, id: string, slot: Main, uid: string | null): void {
  const hero = placeDuHeros(get(), heroId) && membreParId(get(), heroId);
  const refus: RaisonDuRefus | null = hero ? refusEmplacementDeMain(get(), hero, id, slot, uid) ?? refusDEquiperLHomme(get(), hero) : { motif: 'horsDesPlaces' };
  if (refus || !hero) return void refuserGeste(get, set, refus ?? { motif: 'horsDesPlaces' });
  prendreEnMain(get, set, hero, (c, cat) => loadoutSetSlot(c, id, slot, uid, cat), { verbe: 'garnirLaPanoplie', args: [heroId, id, slot, uid] });
}

/** Applique `fn` aux panoplies de `hero`, et joue l'acte (`jouerLePort`) des armes qu'elle lui met en main, une fois la
 *  porte franchie sur elles ; `geste` le rejoue. LDB 40 l.25-31 */
function prendreEnMain(get: Get, set: Set, hero: Combatant, fn: (c: Combatant, cat: Catalogue) => void, geste: GesteRetenu): void {
  const apres = structuredClone(hero);
  fn(apres, get().catalogue);
  const prises = objetsPrisEnMain(apres, apres.activeLoadoutId, new Set(hero.weapons.map((w) => w.uid)));
  const passe = franchirLaPorte(get, set, hero, prises.length ? [portDe(prises)] : [], geste);
  if (!passe) return;
  mutLoadout(set, hero.id, fn);
  if (prises.length) accomplirLActe(get, set, hero.id, (h) => jouerLePort(get, set, passe, h, prises));
}

/** Donne un objet de son PORTEUR (héros ou possession) à un autre — #620 généralise le don héros→héros
 *  aux 4 combinaisons (héros↔héros, héros↔possession, possession↔possession). `recomputeLoadout`
 *  reste réservé aux Combatant (armes actives) — une possession n'a pas de loadout. En combat, rien ne
 *  change de mains (`refusDInventaire`) : un don à sa mule contournerait le verrou d'`equiperLObjet`. `unites` : d'un paquet, ce
 *  qui en part (`mettreAPart`). */
export function transmettreLObjet(get: Get, set: Set, uid: string, toCarrierId: string, unites?: number): void {
  if (refuseSi(get, set, (s) => refusDInventaire(s))) return;
  const fromCarrierId = porteurQuiSEnDefait(get, set, uid);
  if (!fromCarrierId) return;
  const state = get();
  const cat = state.catalogue;
  const from = resolveCarrier(state, fromCarrierId)!;
  const to = resolveCarrier(state, toCarrierId);
  const fromItems = from.nature === 'heros' ? (from.hero.items ?? []) : from.possession.items;
  const item = fromItems.find((i) => i.uid === uid)!;
  if (!to) return void refuserGeste(get, set, { motif: 'giveNotFound' });
  const objet = dataLabel(item.label);
  if (from.nature === 'heros' && estIncessible(from.hero, item, cat)) return void refuserGeste(get, set, { motif: 'objetIncessible', objet });
  const lot = lotDeLObjet(fromItems, uid);
  const homme = (from.nature === 'heros' ? refusDePrendreALHomme(state, from.hero, lot) : null) ?? (to.nature === 'heros' ? refusDEquiperLHomme(state, to.hero, lot) : null);
  if (homme) return void refuserGeste(get, set, homme);
  if (fromCarrierId === toCarrierId) return void refuserGeste(get, set, { motif: 'giveSelf', porteur: nomDuPorteur(from, cat), objet });
  if (!carriersColocated(porteurLocalise(state, from), porteurLocalise(state, to))) {
    return void refuserGeste(get, set, { motif: 'giveNotColocated', porteur: nomDuPorteur(from, cat), destinataire: nomDuPorteur(to, cat), objet });
  }
  const part = mettreAPart(get, set, fromCarrierId, uid, unites);
  const { patch, faits } = patchDuTransfert(get(), [{ de: fromCarrierId, vers: toCarrierId, lot: lotDeLObjet(objetsDuPorteur(resolveCarrier(get(), fromCarrierId)!), part) }], cat, { libelle: t('pf.don') });
  set(patch);
  const rangement = !faits.some((e) => e.sorte === 'fait' && e.fait.genre === 'possession');
  const don = entreeDeGeste({ id: fromCarrierId, nom: nomDuPorteur(from, cat) }, { verbe: 'transmettre', objet: objetTenu(item), a: { id: toCarrierId, nom: nomDuPorteur(to, cat) } });
  get().ecrireAuJournal(rangement ? [don, ...faits] : faits);
  const [mort, pilleur] = [fromCarrierId, toCarrierId].map((id) => membreParId(get(), id));
  const maudit = mort && pilleur ? jouerLaDepouille(get, set, mort, pilleur) : [];
  if (maudit.length) get().ecrireAuJournal(maudit);
}

/** #2967 */
export function poserLApparence(get: Get, set: Set, uid: string, apparence: string): void {
  const heroId = herosPorteur(get, set, uid);
  if (!heroId) return;
  const etat = get();
  const cat = catalogueDu(etat);
  const resolveTrapping = objetDuNarratif(etat.campaignNarratif, cat);
  const it = membreParId(etat, heroId)!.items!.find((i) => i.uid === uid)!;
  if (!it.trappingId) return void refuserGeste(get, set, { motif: 'apparenceSansCatalogue', objet: dataLabel(it.label) });
  const proposition = { ...it };
  const choixAdmis = choisirApparenceDObjet(proposition, apparence, resolveTrapping, cat);
  const formeActuelle = it.shape?.id;
  const formeProposee = proposition.shape?.id;
  const changementDeFormeFixee = formeActuelle !== formeProposee && (
    entreeDe('apparences', formeActuelle, cat)?.formeFixeeALaNaissance ||
    entreeDe('apparences', formeProposee, cat)?.formeFixeeALaNaissance
  );
  if (!choixAdmis || changementDeFormeFixee) {
    return void refuserGeste(get, set, { motif: 'apparenceNonAdmise', objet: dataLabel(it.label) });
  }
  mutLoadout(set, heroId, (c) => {
    choisirApparenceDObjet(c.items!.find((i) => i.uid === uid)!, apparence, resolveTrapping, cat);
  });
}

/** Range l'arme `uid` hors des mains à l'emplacement `emplacement` (`emplacementsDeLArme`) ; celui de son trapping retire le
 *  choix. MyEdO/game#3441 */
export function poserLeRangement(get: Get, set: Set, uid: string, emplacement: string): void {
  const heroId = herosPorteur(get, set, uid);
  if (!heroId) return;
  const cat = catalogueDu(get());
  const it = membreParId(get(), heroId)!.items!.find((i) => i.uid === uid)!;
  if (!emplacementsDeLArme(it, cat).includes(emplacement)) return void refuserGeste(get, set, { motif: 'rangementNonAdmis', objet: dataLabel(it.label) });
  mutLoadout(set, heroId, (c) => {
    const objet = c.items!.find((i) => i.uid === uid)!;
    delete objet.rangement;
    if (rangementDeLObjet(objet, cat) !== emplacement) objet.rangement = emplacement;
  });
}

/** `c` reçoit-il en propre les récompenses de la séance : vivant, et pas Homme de main. LDB 75 l.11 ; CRB 101 l.17 */
export const recoitEnPropre = (c: Combatant): boolean => !c.dead && c.patron === undefined;

/** Ce que chaque porteur gagne quand les héros `ids` reçoivent `montant` PX, par porteur crédité : chaque héros `ids` vivant
 *  et sans patron, `montant` lu sur lui (arrondi) ; chacun de ses Hommes de main vivants, et chacune de ses bêtes nées en
 *  Personnage (`estNeeEnPersonnage`), vivantes et avec lui, la moitié arrondie à l'inférieur de chaque gain. LDB 75 l.11 ;
 *  CRB 101 l.17 */
function gainsDePx(s: Jeu, ids: readonly string[], montant: (patron: Combatant) => number): Map<string, { porteur: Combatant; n: number }> {
  const gains = new Map<string, { porteur: Combatant; n: number }>();
  for (const id of ids) {
    const patron = membreParId(s, id);
    if (!patron || !recoitEnPropre(patron)) continue;
    const n = Math.round(montant(patron));
    if (n === 0) continue;
    gains.set(patron.id, { porteur: patron, n });
    const part = n > 0 ? Math.floor(n / 2) : 0;
    if (part === 0) continue;
    for (const lie of hommesDeMainDe(s, patron.id)) {
      const homme = membreParId(s, lie.id);
      if (homme && !homme.dead) gains.set(homme.id, { porteur: homme, n: part });
    }
    for (const p of s.possessions) {
      if (p.nature !== 'bete' || p.ownerId !== patron.id || p.destroyed || p.location.kind !== 'avec-son-proprietaire' || !estNeeEnPersonnage(p)) continue;
      const bete = laBeteEnJeu(s, p);
      if (!bete.dead) gains.set(bete.id, { porteur: bete, n: part });
    }
  }
  return gains;
}

/** SEUL crédit de PX : chaque gain de `gainsDePx`, compté parmi les PX gagnés (`Combatant.xpGagnes`), un fait `px` par
 *  porteur crédité, sous `source`. */
export function crediterLesPx(get: Get, set: Set, ids: readonly string[], montant: (patron: Combatant) => number, source?: SourceDuFait): EntreeDuJournal[] {
  const gains = gainsDePx(get(), ids, montant);
  if (!gains.size) return [];
  set((etat) => ecrireLePorteur(etat, [...gains.keys()], (c) => {
    const { n } = gains.get(c.id)!;
    return { ...c, xp: (c.xp ?? 0) + n, xpGagnes: (c.xpGagnes ?? 0) + Math.max(0, n) };
  }));
  return [...gains.values()].map(({ porteur, n }) => entreeDeFait(porteur, faitDePx(porteur, n), source));
}

/** SEULE couture de dépense de PX : le refus (`refusDepensePx`) tombe ici, sinon `depense` s'écrit sur chaque porteur `qui`
 *  (un id, ou une liste) par `ecrireLePorteur`, en une fois, et le journal dit l'écart de PX qu'elle a écrit sur chacun,
 *  sous `source`, s'il n'est pas nul. Rend `false` au refus. */
export function depenserPx(get: Get, set: Set, qui: string | readonly string[], depense: (h: Combatant) => Combatant, source: SourceDuFait | undefined): boolean {
  const refus = refusDepensePx(get());
  if (refus) return !refuserGeste(get, set, refus);
  const ids = typeof qui === 'string' ? [qui] : qui;
  const avant = ids.map((id) => porteurParId(get(), id)?.xp ?? 0);
  set((s) => ecrireLePorteur(s, ids, depense));
  ids.forEach((id, i) => {
    const apres = porteurParId(get(), id);
    const ecart = (apres?.xp ?? 0) - avant[i];
    if (apres && ecart !== 0) get().ecrireAuJournal(entreeDeFait(apres, faitDePx(apres, ecart), source));
  });
  return true;
}

/** Le propriétaire de la bête `possessionUid`, vivante et née en Personnage, lui donne `montant` de ses PX : de 1 à tous
 *  ceux qu'il a. ADE3 68 l.12 ; VDM 82 l.108 */
export function donnerDesPx(get: Get, set: Set, possessionUid: string, montant: number): void {
  const s = get();
  const p = s.possessions.find((x) => x.uid === possessionUid);
  const bete = p?.nature === 'bete' && !p.destroyed && estNeeEnPersonnage(p) ? laBeteEnJeu(s, p) : undefined;
  const maitre = p && placeDuHeros(s, p.ownerId)?.heros;
  if (!bete || bete.dead || !maitre) return void refuserGeste(get, set, { motif: 'offreAbsente', action: null });
  const max = maitre.xp ?? 0;
  const refus = refusDePx(maitre, 1) ?? (Number.isInteger(montant) && montant >= 1 && montant <= max ? null : { motif: 'montantAChoisir', min: 1, max } as const);
  if (refus) return void refuserGeste(get, set, refus);
  depenserPx(get, set, [maitre.id, possessionUid], (c) => ({ ...c, xp: (c.xp ?? 0) + (c.id === possessionUid ? montant : -montant) }), undefined);
}

type VerbeDAchatDeProgression = 'acheterLaCaracteristique' | 'acheterLaCompetence' | 'acheterLeTalent' | 'quitterLeTalent' | 'acheterLeTrait' | 'acheterLeSort' | 'apprendreLeProdige' | 'entrainerLaMainSecondaire' | 'changerDeCarriere' | 'changerDeCarriereParActivite';

export type GesteDAchatDeProgression<V extends VerbeDAchatDeProgression = VerbeDAchatDeProgression> = {
  [K in V]: { verbe: K; args: Parameters<ActionsDuNoyau[K]> };
}[V];

/** Un achat résolu : le héros changé, son coût, le fait de ce qu'il acquiert ou le Trait qu'il apprend (`apprendreLeTrait`),
 *  la Corruption qu'il rapporte, la Colère des dieux qu'il attire et la mutation que risque le Niveau neuf qu'il atteint (`niveauNeuf`) ; ou son refus.
 *  EDOC 095 l.13 ; ADE3 71 l.5 */
type ResolutionDAchat = ({ heros: Combatant; cout: number } & (
  | { acquis: FaitDAcquis; trait?: never; corruption?: number; colere?: true; mutation?: { carriere: string; niveau: number; risque: MutationDEntreeDeNiveau } }
  | { trait: string; acquis?: never; corruption?: never; colere?: never; mutation?: never }
)) | { refus: RaisonDuRefus };

/** La remise de PX d'un achat, appliquée au seul sort (ACE 93 l.55). */
type OptionsDAchat = { discountXp?: number };

function resoudreAchatDeProgression(s: EtatDAvancement, heros: Combatant, geste: GesteDAchatDeProgression, opts: OptionsDAchat = {}): ResolutionDAchat {
  const refus = refusDepensePx(s);
  if (refus) return { refus };
  switch (geste.verbe) {
    case 'acheterLaCaracteristique': return resoudreAchatDeCaracteristique(s, heros, geste.args[1]);
    case 'acheterLaCompetence': return resoudreAchatDeCompetence(s, heros, geste.args[1]);
    case 'acheterLeTalent': return resoudreAchatDeTalent(heros, geste.args[1], s.party, catalogueDu(s));
    case 'quitterLeTalent': return resoudreAbandonDeTalent(heros, geste.args[1], catalogueDu(s));
    case 'entrainerLaMainSecondaire': {
      const offre = entrainementDeLaMain(heros, catalogueDu(s));
      if (!offre) return { refus: { motif: 'mainSansEntrainement', qui: nomDe(heros) } };
      if (offre.refus) return { refus: offre.refus };
      const { perte, cout, rang } = offre;
      const apres = { ...heros };
      acheterLaReeducation(apres, perte, rang, cout);
      return { heros: apres, cout, acquis: faitDAcquis(apres, { quoi: 'main' }, false) };
    }
    case 'acheterLeTrait': {
      const trait = geste.args[1];
      const offre = offresDeTrait(s, heros).find((o) => o.trait === trait);
      if (!offre) return { refus: { motif: 'offreAbsente', action: dataLabel(refLabel('traits', { id: trait }, undefined, catalogueDu(s))) } };
      if (offre.refus) return { refus: offre.refus };
      return { heros: { ...heros, xp: (heros.xp ?? 0) - offre.cost, traits: [...(heros.traits ?? []), { id: trait }] }, cout: offre.cost, trait };
    }
    case 'acheterLeSort': return resoudreAchatDuSort(s, heros, geste.args[1], opts);
    case 'apprendreLeProdige': {
      const apres = { ...heros };
      const prodige = geste.args[1];
      if (!apprendreLeProdige(apres, prodige, catalogueDu(s))) return { refus: { motif: 'offreAbsente', action: dataLabel(refLabel('petitsProdiges', { id: prodige }, undefined, catalogueDu(s))) } };
      return { heros: apres, cout: 0, acquis: faitDAcquis(apres, { quoi: 'prodige', prodige: { id: prodige } }, false) };
    }
    case 'changerDeCarriere': return resoudreChangementDeCarriere(s, heros, geste.args[1], geste.args[2], geste.args[3]);
    case 'changerDeCarriereParActivite': return resoudreChangementDeCarriere(s, heros, geste.args[1], geste.args[2], undefined, true);
  }
}

/** Joue les achats de ce héros dans l’ordre, changements de carrière compris, avec ses PX et les refus de l’état fourni ;
 *  la Corruption d'un achat s'ajoute au héros, et l'achat qui lui ferait franchir son seuil (`corruptionThresholdExceeded`)
 *  se refuse, son Test n'étant pas simulé. LDB 19 l.70 */
export function simulerAchatsDeProgression(
  s: EtatDAvancement, heros: Combatant, gestes: readonly GesteDAchatDeProgression[],
): { heros: Combatant; couts: number[]; refus: RaisonDuRefus | null } {
  const cat = catalogueDu(s);
  let courant = heros;
  const couts: number[] = [];
  for (const geste of gestes) {
    if (geste.args[0] !== heros.id) throw new Error('Le geste d’avancement désigne un autre héros.');
    const achat = resoudreAchatDeProgression(s, courant, geste);
    if ('refus' in achat) return { heros: courant, couts, refus: achat.refus };
    const corruption = achat.corruption && recoitLaCorruption(achat.heros, cat) ? achat.corruption : 0;
    const apres = corruption ? { ...achat.heros, corruption: (achat.heros.corruption ?? 0) + corruption } : achat.heros;
    if (corruption && corruptionThresholdExceeded(apres, cat)) return { heros: courant, couts, refus: { motif: 'seuilDeCorruption', qui: nomDe(courant) } };
    courant = apres;
    courant.wounds = blessuresReconciliees(courant, cat);
    couts.push(achat.cout);
  }
  return { heros: courant, couts, refus: null };
}

/** Joue l'achat `geste`, sous la remise `opts`, sa dépense dite sous ce qu'il achète ; seule couture qui applique la Corruption d'un achat (`gainCorruption`)
 *  et ouvre le dé de la mutation de son Niveau neuf (`ouvrirLaMutationDEntreeDeNiveau`). Rend `true` quand il est fait. */
export function jouerAchatDeProgression(get: Get, set: Set, geste: GesteDAchatDeProgression, opts: OptionsDAchat = {}): boolean {
  let fait: Extract<ResolutionDAchat, { heros: Combatant }> | null = null;
  let refus: RaisonDuRefus | null = null;
  const cat = catalogueDu(get());
  const source = ((): SourceDuFait => {
    switch (geste.verbe) {
      case 'acheterLaCaracteristique': return { libelle: t(`char.${geste.args[1]}`) };
      case 'acheterLaCompetence': return { libelle: refLabel('skills', geste.args[1], undefined, cat) };
      case 'acheterLeTalent':
      case 'quitterLeTalent': return { entite: { kind: 'talent', id: geste.args[1].id }, libelle: refLabel('talents', geste.args[1], undefined, cat) };
      case 'acheterLeTrait': return { entite: { kind: 'trait', id: geste.args[1] } };
      case 'acheterLeSort': return { entite: { kind: 'sort', id: geste.args[1] } };
      case 'apprendreLeProdige': return { entite: { kind: 'petitProdige', id: geste.args[1] } };
      case 'entrainerLaMainSecondaire': return { libelle: t('ecran.acquis.main') };
      case 'changerDeCarriere':
      case 'changerDeCarriereParActivite': return { libelle: careerLabelFor({ career: geste.args[1], appearance: porteurParId(get(), geste.args[0])?.appearance }, cat) };
    }
  })();
  if (!depenserPx(get, set, geste.args[0], (heros) => {
    const achat = resoudreAchatDeProgression(get(), heros, geste, opts);
    if ('refus' in achat) {
      refus = achat.refus;
      return heros;
    }
    fait = achat;
    return achat.heros;
  }, source)) return false;
  if (refus !== null) return !refuserGeste(get, set, refus);
  if (fait === null) return false;
  const { acquis, trait, corruption, colere, mutation } = fait as Extract<ResolutionDAchat, { heros: Combatant }>;
  const hero = garanti(porteurParId(get(), geste.args[0]), geste.args[0], 'porteur de l’achat');
  if (trait !== undefined) {
    get().apprendreLeTrait(hero.id, trait);
    get().ecrireAuJournal(entreeDeDonnee({ category: 'traits', id: trait }, { nature: 'disciplineApprise', animal: nomDe(hero) }));
  } else get().ecrireAuJournal(entreeDeFait(hero, acquis));
  if (corruption) {
    for (const l of gainCorruption(get, set, hero, corruption)) get().ecrireAuJournal(l);
    set(touchActors(get()));
  }
  if (colere) for (const l of applyMiscast(get, set, hero, 'colere', { horsDuTest: true })) get().ecrireAuJournal(l);
  if (mutation) ouvrirLaMutationDEntreeDeNiveau(get, set, hero, mutation.carriere, mutation.niveau, mutation.risque);
  return true;
}

export function acheterLaCaracteristique(get: Get, set: Set, heroId: string, char: CharKey): void {
  const geste: GesteDAchatDeProgression = { verbe: 'acheterLaCaracteristique', args: [heroId, char] };
  const heros = membreParId(get(), heroId);
  if (heros && simulerAchatsDeProgression(get(), heros, [geste]).refus === null && !franchirLaPorte(get, set, heros, [{ trigger: 'onAugmentation', caracteristique: char }], geste)) return;
  if (!jouerAchatDeProgression(get, set, geste)) return;
  accomplirLActe(get, set, heroId, (h) => jouerLAugmentation(get, set, h, char));
}

function resoudreAchatDeCaracteristique(s: EtatDAvancement, heros: Combatant, char: CharKey): ResolutionDAchat {
  const cat = catalogueDu(s);
  const inC = inCareerChar(contexteDeCarriere(heros, heros.career ?? '', heros.careerLevel ?? 1, cat).careerChars, char);
  const cible = { kind: 'caracteristique', char } as const;
  const refus = refusDAugmentation(s, heros, cible, inC);
  if (refus) return { refus };
  const clone = { ...heros };
  const r = engineBuyCharAdvance(clone, char, inC, cat);
  if (!r.ok) return { refus: { motif: 'progressionRefusee', qui: nomDe(clone), quoi: cible, raison: r.reason } };
  return { heros: clone, cout: r.cost, acquis: faitDAcquis(clone, { quoi: 'caracteristique', caracteristique: { id: char } }, !inC) };
}

export function acheterLaCompetence(get: Get, set: Set, heroId: string, skill: RefDesignee): void {
  jouerAchatDeProgression(get, set, { verbe: 'acheterLaCompetence', args: [heroId, skill] });
}

/** LDB 09 l.40, l.44 ; LDB 10 l.70, l.741, l.887 ; CRB 021 l.566, l.744 */
function resoudreAchatDeCompetence(s: EtatDAvancement, heros: Combatant, skill: RefDesignee): ResolutionDAchat {
  const cat = catalogueDu(s);
  const { id: skillId, spec } = skill;
  const ctx = contexteDeCarriere(heros, heros.career ?? '', heros.careerLevel ?? 1, cat, maitreDuPorteur(s, heros.id));
  const known = heros.skills.some((sk) => sk.id === skillId && memeSpecialisation(sk.spec, spec));
  const { statut: status, remise: discount } = competenceEnCarriere(heros, ctx.skillSlots, ctx.designations, skillId, spec, cat, savoirsDuHeros(s, heros.id));
  const inC = status != null;
  if (!known && !inC && !competencesDuTalent(heros, cat).some((r) => r.id === skillId && memeSpecialisation(r.spec, spec))) return { refus: { motif: 'skillNotAcquirable', qui: nomDe(heros), competence: skill } };
  const cible = { kind: 'competence', competence: skill } as const;
  const refus = refusDAugmentation(s, heros, cible, inC, discount);
  if (refus) return { refus };
  const clone = { ...heros, skills: known ? heros.skills : [...heros.skills, { id: skillId, spec, characteristic: skillCharacteristicById(skillId, cat, heros.species), advances: 0 }] };
  const r = engineBuySkillAdvance(clone, skill, inC, discount, cat);
  if (!r.ok) return { refus: { motif: 'progressionRefusee', qui: nomDe(clone), quoi: cible, raison: r.reason } };
  if (status === 'free') {
    const slots = [...ctx.skillSlots, ...ctx.talentSlots];
    const slot = freeSlotFor(ctx.skillSlots, ctx.designations, skillId, spec, slots, cat);
    if (slot) designateSlot(clone, ctx.career, slot, skillId, spec, slots, cat);
  }
  if (status === 'ajout') retenirLAjout(clone, ctx.career, skill, cat);
  return { heros: clone, cout: r.cost, acquis: faitDAcquis(clone, { quoi: 'competence', competence: skill }, !inC) };
}

function herosAvecDesignation(
  heros: Combatant, carriere: string, slot: CareerSlot, option: RefDesignee, emplacements: CareerSlot[], cat: Catalogue,
): { heros: Combatant } | { refus: RaisonDuRefus } {
  const clone = { ...heros };
  const verdict = designateSlot(clone, carriere, slot, option.id, option.spec, emplacements, cat);
  return verdict.ok ? { heros: clone } : { refus: verdict.reason };
}

export function designationDeCompetence(heros: Combatant, niveau: number, option: RefDesignee, cat: Catalogue = catalogueDuProcessus()): { heros: Combatant } | { refus: RaisonDuRefus } {
  const carriere = heros.career ?? '';
  const emplacements = skillSlots(niveauxDeCompetence(heros, carriere, cat), niveau, cat);
  const slot = emplacements.find((s) => s.niveau === niveau && s.needsChoice && slotCovers(s, option.id, option.spec, cat));
  if (!slot) return { refus: { motif: 'unknownSlot', qui: nomDe(heros) } };
  return herosAvecDesignation(heros, carriere, slot, option, emplacements, cat);
}

/** LDB 09 l.34-44 ; CRB 045 l.25 */
export function designerLeCreneau(get: Get, set: Set, heroId: string, slotKey: string, option: RefDesignee): void {
  let msg: EntreeDuJournal | null = null;
  let refus: RaisonDuRefus | null = null;
  const cat = get().catalogue;
  set((s) => ecrireLePorteur(s, heroId, (h) => {
    const ctx = contexteDeCarriere(h, h.career ?? '', h.careerLevel ?? 1, cat, maitreDuPorteur(s, h.id));
    const all = [...ctx.skillSlots, ...ctx.talentSlots];
    const slot = all.find((sl) => sl.key === slotKey);
    if (!slot) {
      refus = { motif: 'unknownSlot', qui: nomDe(h) };
      return h;
    }
    const verdict = herosAvecDesignation(h, ctx.career, slot, option, all, cat);
    if ('refus' in verdict) {
      refus = { motif: 'designateRefused', qui: nomDe(h), raison: verdict.refus };
      return h;
    }
    msg = entreeDeFait(h, { genre: 'designation', cible: h.id, camp: campOf(h), valeur: 0, designe: slot.kind === 'skill' ? { quoi: 'creneau', competence: option } : { quoi: 'creneau', talent: option } });
    return verdict.heros;
  }));
  if (msg) get().ecrireAuJournal(msg);
  if (refus) refuserGeste(get, set, refus);
}

export function acheterLeTalent(get: Get, set: Set, heroId: string, talent: RefDesignee): void {
  jouerAchatDeProgression(get, set, { verbe: 'acheterLeTalent', args: [heroId, talent] });
}

export function acheterLeTrait(get: Get, set: Set, acheteurId: string, trait: Id<'trait'>): void {
  jouerAchatDeProgression(get, set, { verbe: 'acheterLeTrait', args: [acheteurId, trait] });
}

/** L'offre d'un Trait de carrière : son achat (`geste`, `acheterLeTrait`) et son refus, celui que rend le verbe. */
export interface OffreDeTrait extends GesteFermable {
  geste: GesteDAchatDeProgression<'acheterLeTrait'>;
  trait: Id<'trait'>;
  /** Libellé D'AFFICHAGE seulement. */
  label: string;
  /** Le Niveau de carrière qui l'ouvre. */
  niveau: number;
  cost: number;
  owned: boolean;
  /** Seul son texte s'achète (`sansEffetEnJeu`). */
  sansEffetEnJeu: boolean;
}

/** Les Traits qu'ouvrent les Niveaux atteints de la carrière de `c`, ceux d'une autre espèce exclus : ce qu'offrent la vue
 *  d'avancement et le verbe `acheterLeTrait`. ADE3 71 l.5, l.15 ; ADE3 72 */
export function offresDeTrait(s: EtatDeLaDepense, c: Combatant): OffreDeTrait[] {
  const cat = catalogueDu(s);
  return levelsForCareer(c.career ?? '', cat).filter((l) => l.niveau <= (c.careerLevel ?? 1)).flatMap(({ niveau, traits = [] }) => traits.flatMap((trait) => {
    const entree = garanti(entreeDe('traits', trait, cat), trait, 'Trait de carrière');
    if (entree.species && !entree.species.some((e) => e === c.species)) return [];
    const owned = (c.traits ?? []).some((x) => x.id === trait);
    return [{
      geste: { verbe: 'acheterLeTrait', args: [c.id, trait] }, trait, label: refLabel('traits', { id: trait }, undefined, cat), niveau, cost: PX_DU_TRAIT, owned,
      sansEffetEnJeu: sansEffetEnJeu(trait, cat),
      refus: refusDepensePx(s) ?? (owned ? { motif: 'rituelBeteDejaLiee', animal: nomDe(c), trait: { id: trait } } : refusDePx(c, PX_DU_TRAIT)),
    }];
  }));
}

/** CRB 021 l.35, l.81, l.171, l.350, l.470, l.746 */
function resoudreAbandonDeTalent(heros: Combatant, talent: RefDesignee, cat: Catalogue): ResolutionDAchat {
  const offre = talentsAQuitter(heros, cat).find((o) => o.talent.id === talent.id && memeSpecialisation(o.talent.spec, talent.spec));
  if (!offre) return { refus: { motif: 'talentManquant', qui: nomDe(heros), talent } };
  if (offre.refus) return { refus: offre.refus };
  const apres = structuredClone(heros);
  quitterUnePrise(apres, talent.id, talent.spec, offre.cout);
  const perdus = sortsPerdusAvec(heros, apres, { talentId: talent.id, spec: talent.spec }, cat);
  for (const id of perdus) {
    const sp = entreeDe('spells', id, cat);
    oublierLeSort(apres, id, sp && eligibleTalent(apres, sp, cat) ? talent.spec : undefined); // HEPG 35 l.27
  }
  return {
    heros: apres, cout: offre.cout, acquis: faitDAcquis(apres, { quoi: 'talentQuitte', talent, ...(perdus.length ? { sortsPerdus: perdus.length } : {}) }, false),
    ...(offre.colere ? { colere: true } : {}),
  };
}

/** LDB 07 l.93, l.103, l.105 ; LDB 10 l.711 ; CRB 045 l.58-62 */
function resoudreAchatDeTalent(heros: Combatant, talent: RefDesignee, groupe: readonly Combatant[], cat: Catalogue): ResolutionDAchat {
  const { id: talentId, spec } = talent;
  const ctx = contexteDeCarriere(heros, heros.career ?? '', heros.careerLevel ?? 1, cat);
  const slots = [...ctx.skillSlots, ...ctx.talentSlots];
  const status = talentEnCarriere(heros, ctx.talentSlots, ctx.designations, talentId, spec, slots, cat);
  if (!status && prixDuTalentOuvert(heros, talent, cat) === undefined) return { refus: { motif: 'talentOutOfCareer', qui: nomDe(heros), talent } };
  const refus = refusDAcquerirLeTalent(heros, talentId, spec, cat, groupe) ?? refusDePx(heros, coutDuTalent(heros, talentId, spec, cat));
  if (refus) return { refus };
  const clone = structuredClone(heros);
  const maximaAvant = maximaDesReserves(clone, cat);
  const r = engineBuyTalent(clone, talentId, spec, cat);
  if (!r.ok) return { refus: { motif: 'progressionRefusee', qui: nomDe(clone), quoi: { talent }, raison: r.reason } };
  if (status === 'free') {
    const slot = freeSlotFor(ctx.talentSlots, ctx.designations, talentId, spec, slots, cat);
    if (slot) designateSlot(clone, ctx.career, slot, talentId, spec, slots, cat);
  }
  if (status) cocherUnAchat(clone); // CRB 045 l.62
  applyTalentAcquisition(clone, talentId, spec, cat);
  ecrireLesGrimoires(clone, cat);
  reporterLaHausseDesMaxima(clone, maximaAvant, cat);
  const liste = choixDeSorts(clone, clone.spells ?? [], cat).find((l) => l.cle === cleDeLaListe({ talentId, spec }));
  const sortsOfferts = liste ? liste.quota - liste.retenus.length : 0;
  return { heros: clone, cout: r.cost, acquis: faitDAcquis(clone, { quoi: 'talent', talent, ...(sortsOfferts > 0 ? { sortsOfferts } : {}) }, false) };
}

/** LDB 46 l.14-20 ; LDB 10 l.701-705, l.711 ; ACE 93 l.55 ; VDM 82 l.104 ; CRB 021 l.115-121 */
function resoudreAchatDuSort(s: EtatDAvancement, heros: Combatant, cle: string, opts: OptionsDAchat): ResolutionDAchat {
  const cat = catalogueDu(s);
  const conditions = { ...opts, maitre: maitreDuPorteur(s, heros.id) };
  const refus = refusDAchatDuSort(heros, cle, conditions, cat);
  if (refus) return { refus };
  const { sp: lu, id, domaine } = sortDeLaCle(cle, cat);
  const sp = garanti(lu, id, 'sort à apprendre');
  const clone: Combatant = structuredClone(heros);
  const { full, cout } = prixDuSort(clone, sp, { ...conditions, domaine }, cat)!;
  const talent = eligibleTalent(clone, sp, cat, domaine)!;
  const corruption = corruptionDuSort(talent, sp);
  if (vautUnePrise(talent, sp) && full > 0) acquerirTalent(clone, { id: talent.talentId, spec: talent.spec }, cat);
  engineBuySpell(clone, sp, domaine, cout, cat);
  const acquis = faitDAcquis(clone, { quoi: 'sort', sort: { id: sp.id, ...(domaine && domainesPratiques(clone, cat).length > 1 ? { spec: domaine } : {}) }, ...(full === 0 ? { inclus: true } : cout < full ? { remise: full - cout } : {}) }, false);
  return { heros: clone, cout, acquis, ...(corruption ? { corruption } : {}) };
}

/** L'offre d'apprendre le sort de clé `cle` (`cleDuSortAApprendre`) au porteur `porteurId` (`acheterLeSort`), `null` sans lui : son refus est celui de
 *  toute dépense de PX (`refusDepensePx`), puis `refusDAchatDuSort`. PUR. */
export function gesteDAchatDuSort(s: Jeu & Partial<CatalogueDeLaPartie>, porteurId: string, cle: string): GesteFermable | null {
  const porteur = porteurParId(s, porteurId);
  return porteur ? { geste: { verbe: 'acheterLeSort', args: [porteurId, cle] }, refus: refusDepensePx(s) ?? refusDAchatDuSort(porteur, cle, { maitre: maitreDuPorteur(s, porteurId) }, catalogueDu(s)) } : null;
}

/** Achète un composant d'incantation lié à un Sort d'Arcane/Domaine CONNU du héros, payé sur sa Bourse
 *  (`coutDuComposant`). LDB 46 l.110-116 */
export function acheterLaComposante(get: Get, set: Set, heroId: string, spellId: string): void {
  const etat = get();
  const cat = etat.catalogue;
  const hero = placeDuHeros(etat, heroId) && membreParId(etat, heroId);
  if (!hero) return void refuserGeste(get, set, { motif: 'horsDesPlaces' });
  const refus = refusAchatDeComposant(hero, spellId, cat);
  if (refus) return void refuserGeste(get, set, refus);
  const sp = auDomaineDuLancement(hero, entreeDe('spells', spellId, cat)!, cat);
  const cost = coutDuComposant(hero, sp, cat);
  const objet = garanti(
    itemFromTrappingById(COMPOSANT_D_INCANTATION, etat.forgerUnId, undefined, contexteDeNaissanceDObjet(hero, cat), cat),
    COMPOSANT_D_INCANTATION,
    'composant d’incantation',
  );
  payWithAllocation(get, set, { debits: soloPayer(heroId, cost), motif: 'composant' });
  set((s) => ecrireActeur(s, heroId, (h) => avecObjet(h, { ...objet, sortLie: spellId }, cat)));
  const source = { entite: { kind: 'sort', id: spellId } } as const;
  get().ecrireAuJournal([entreeDeFait(hero, faitDArgent(hero, -toBrass(cost)), source), entreeDeFait(hero, faitDePossession(hero, objetPossede(objet, cat), unitesDeLObjet(objet)), source)]);
}

/** L'entrée de catalogue que crée l'achat d'un composant. LDB 46 l.116 */
const COMPOSANT_D_INCANTATION = 'composant-d-incantation';

/** Coût d'un composant de `hero` pour le Sort `sp`, au Domaine où il le lance (`domaineDuLancement`), par la règle en vigueur (`composant`) : la part du NI en pistoles d'argent, ou le
 *  prix d'un Sort au NI 0 ; celui que dit son Domaine (`composant.prix`), ou le NI en sous de cuivre (`composant.prixAuNi`). LDB 46 l.116 ; LDB 47 l.307 ;
 *  LDB 49 l.5 ; CRB 070 l.45 ; CRB 072 l.11, l.81 */
function coutDuComposant(hero: Combatant, sp: EntreeDuDataset<'spells'>, cat: Catalogue): Money {
  const composant = entreeDe('domains', domaineDuLancement(hero, sp, cat), cat)?.composant;
  if (composant?.price !== undefined) return toMoney({ brass: composant.price });
  const ni = garanti(sp.cn, sp.id, 'NI du Sort à composant');
  if (composant?.prixAuNi) return toMoney({ brass: ni });
  const { prixSansNi = 0, partDuNi } = politiqueDIncantation('composant', cat);
  if (!ni) return toMoney({ brass: prixSansNi });
  const pistoles = ni * partDuNi;
  return toMoney({ silver: Math.floor(pistoles), brass: (pistoles % 1) * PA_PER_SC });
}

/** Le composant que la fiche offre pour chaque Sort CONNU du héros qui en prend un : son prix (`coutDuComposant`), le
 *  geste qui l'achète et son refus (`refusAchatDeComposant`, la bourse). LDB 46 l.110-116 */
export function composantsOfferts(hero: Combatant, cat: Catalogue = catalogueDuProcessus()) {
  return (hero.spells ?? []).flatMap((id) => {
    const imprime = entreeDe('spells', id, cat), sp = imprime && auDomaineDuLancement(hero, imprime, cat);
    return sp && prendUnComposant(sp, cat)
      ? [{ id, prix: coutDuComposant(hero, sp, cat), geste: { verbe: 'acheterLaComposante', args: [hero.id, id] } satisfies GesteDuNoyau, refus: refusAchatDeComposant(hero, id, cat) }]
      : [];
  });
}

/** Refus de lier un composant au Sort `spellId` : introuvable, hors Arcane/Domaine, inconnu du héros. LDB 46 l.116 */
function refusDuSortDuComposant(hero: Combatant, spellId: string, cat: Catalogue): RaisonDuRefus | null {
  const sp = entreeDe('spells', spellId, cat);
  if (!sp) return { motif: 'sortAbsent', id: spellId };
  if (!prendUnComposant(auDomaineDuLancement(hero, sp, cat), cat)) return { motif: 'componentArcaneOnly', sort: { id: sp.id } };
  if (!(hero.spells ?? []).includes(spellId)) return { motif: 'spellUnknown', qui: nomDe(hero), sort: { id: sp.id } };
  return null;
}

/** Refus d'acheter un composant pour `spellId` : la raison affichée, ou `null`. Verdict UNIQUE du geste
 *  `acheterLaComposante` et de la fiche. LDB 46 l.110-116 */
export function refusAchatDeComposant(hero: Combatant, spellId: string, cat: Catalogue = catalogueDuProcessus()): RaisonDuRefus | null {
  const refus = refusDuSortDuComposant(hero, spellId, cat);
  if (refus) return refus;
  const sp = entreeDe('spells', spellId, cat)!;
  return refusDeBourse(hero, coutDuComposant(hero, sp, cat), (_, cout) => ({ motif: 'composantTropCher', sort: { id: sp.id }, cout }));
}

/** Refus de lier le composant `uid` du héros au Sort `designe`, ou son objet de sorcier au Domaine `designe`, ou `null` : le
 *  Domaine visé et celui auquel l'objet est déjà lié sont de ceux qu'il pratique. Verdict UNIQUE du geste
 *  `designerLObjet` et de la fiche. LDB 46 l.116 ; VDM 72 l.19, VDM 73 l.11 ; CRB 099 l.9 */
export function refusDeDesignation(hero: Combatant, uid: string, designe: string, cat: Catalogue = catalogueDuProcessus()): RaisonDuRefus | null {
  const it = garanti(hero.items?.find((i) => i.uid === uid), uid, 'objet du héros');
  if (estLieAUnDomaine(it, cat)) {
    const pratiques = domainesPratiques(hero, cat);
    const etranger = [domaineDeLObjet(it, cat), designe].find((d) => d !== undefined && !pratiques.includes(d));
    return etranger === undefined ? null : { motif: 'domaineNonPratique', qui: nomDe(hero), domaine: { id: etranger } };
  }
  if (!itemCapability(it, 'isSpellComponent')) return { motif: 'componentNotAComponent', objet: dataLabel(it.label) };
  if (it.sortLie) return { motif: 'componentAlreadyBound', objet: dataLabel(it.label), sort: { id: garanti(entreeDe('spells', it.sortLie, cat), it.sortLie, 'Sort lié au composant').id } };
  return refusDuSortDuComposant(hero, designe, cat);
}

/** Lie un composant d'incantation à LIER du héros à un de ses Sorts, ou son objet de sorcier à un de ses Domaines.
 *  LDB 46 l.116 ; VDM 72 l.19, VDM 73 l.11 ; CRB 099 l.9 */
export function designerLObjet(get: Get, set: Set, uid: string, designe: string): void {
  const heroId = herosPorteur(get, set, uid);
  if (!heroId) return;
  const etat = get();
  const cat = etat.catalogue;
  const hero = membreParId(etat, heroId)!;
  const refus = refusDeDesignation(hero, uid, designe, cat);
  if (refus) return void refuserGeste(get, set, refus);
  const it = hero.items!.find((i) => i.uid === uid)!;
  const auDomaine = estLieAUnDomaine(it, cat);
  mutLoadout(set, heroId, (c) => {
    c.items!.find((i) => i.uid === uid)![auDomaine ? 'spec' : 'sortLie'] = designe;
  });
  get().ecrireAuJournal(entreeDeFait(hero, { genre: 'designation', cible: hero.id, camp: campOf(hero), valeur: 0, designe: auDomaine ? { quoi: 'domaine', objet: objetTenu(it), domaine: { id: designe } } : { quoi: 'composant', objet: objetTenu(it), sort: { id: designe } } }));
}

/** Les doses de poison que porte `hero` et que son objet `solvant` peut recevoir. ZI 47 l.113 */
export const dosesAVerser = (hero: Combatant, solvant: ItemInstance, resolveTrapping: TrappingResolver): ItemInstance[] =>
  (hero.items ?? []).filter((i) => i.uid !== solvant.uid && !i.destroyed && estUnPoison(ficheDObjetPorte(i, resolveTrapping), resolveTrapping));

/** Pourquoi `hero` ne peut pas verser une dose dans son objet `solvant`, ou, `doseUid` nommée, pourquoi pas celle-là.
 *  ZI 47 l.113-115 */
export function refusDeVerser(hero: Combatant, solvant: ItemInstance, doseUid: string | undefined, resolveTrapping: TrappingResolver): RaisonDuRefus | null {
  const horsDEtat = refusHorsDEtatDAgir(hero);
  if (horsDEtat) return horsDEtat;
  const objet = dataLabel(solvant.label);
  if (!attendUnPoison(solvant, resolveTrapping)) return { motif: 'versementSansSolvant', objet };
  const doses = dosesAVerser(hero, solvant, resolveTrapping);
  return doses.some((d) => doseUid === undefined || d.uid === doseUid) ? null : { motif: 'versementSansDose', objet };
}

/** Le héros qui porte le solvant `uid` y verse une dose de son poison `doseUid` : le solvant devient l'antidote de ce
 *  poison (`ItemInstance.spec`), la dose et le solvant nu partent. ZI 47 l.113 */
export function verserLaDose(get: Get, set: Set, uid: string, doseUid: string): void {
  if (refuseSi(get, set, refusDInventaire)) return;
  const heroId = herosPorteur(get, set, uid);
  if (!heroId) return;
  const etat = get();
  const cat = etat.catalogue;
  const hero = membreParId(etat, heroId)!;
  const resoudre = objetDuNarratif(etat.campaignNarratif, cat);
  const solvant = hero.items!.find((i) => i.uid === uid)!;
  if (refuseSi(get, set, () => refusDeVerser(hero, solvant, doseUid, resoudre))) return;
  const dose = hero.items!.find((i) => i.uid === doseUid)!;
  const spec = garanti(dose.trappingId, doseUid, 'poison du catalogue');
  const antidote = garanti(itemFromTrappingRef({ id: garanti(idDObjet(solvant.trappingId, cat), uid, 'solvant du catalogue'), spec }, etat.forgerUnId, resoudre, contexteDeNaissanceDObjet(hero, cat), cat), uid, 'antidote');
  mutLoadout(set, heroId, (c) => {
    retirerLesUnites(c, { [uid]: 1, [doseUid]: 1 }, [], undefined, cat);
    c.items!.push({ ...antidote, ...(solvant.inside !== undefined ? { inside: solvant.inside } : {}) });
  });
  get().ecrireAuJournal(entreeDeGeste({ id: hero.id, nom: nomDe(hero) }, { verbe: 'verser', objet: objetTenu(dose), dans: objetTenu(solvant) }));
}

/** Le héros qui a l'objet `uid`, à nourrir chaque matin (`entretienDeLObjet`), le nourrit ou cesse. ADE II 21 l.172 */
export function nourrirLObjet(get: Get, set: Set, uid: string, nourrir: boolean): void {
  if (refuseSi(get, set, refusDInventaire)) return;
  const heroId = herosPorteur(get, set, uid);
  if (!heroId) return;
  const objet = membreParId(get(), heroId)!.items!.find((i) => i.uid === uid)!;
  if (refuseSi(get, set, () => refusDeNourrir(objet, get().catalogue))) return;
  mutLoadout(set, heroId, (c) => {
    const it = c.items!.find((i) => i.uid === uid)!;
    if (nourrir) it.aNourrir = true;
    else delete it.aNourrir;
  });
}

/** Le héros qui a l'objet `uid` libère son occupant (`occupantDeLObjet`), en brisant celui qu'un esprit habite (`libererLesEspritsDesObjetsBrises`) : la Qualité qui le retient quitte l'objet, et sa
 *  table se tire pour lui. ADE II 21 l.177 */
export function libererLOccupant(get: Get, set: Set, uid: string): void {
  if (refuseSi(get, set, refusDInventaire)) return;
  const heroId = herosPorteur(get, set, uid);
  if (!heroId) return;
  const cat = catalogueDu(get());
  const hero = membreParId(get(), heroId)!;
  const objet = hero.items!.find((i) => i.uid === uid)!;
  if (refuseSi(get, set, () => refusHorsDEtatDAgir(hero, cat))) return;
  const occupant = occupantDeLObjet(objet, cat);
  if (!occupant) return void refuseSi(get, set, () => ({ motif: 'objetSansOccupant', objet: dataLabel(objet.label) }));
  if ('esprit' in occupant) {
    get().ecrireAuJournal(entreeDeGeste({ id: hero.id, nom: nomDe(hero) }, { verbe: 'liberer', objet: objetTenu(objet) }));
    mutLoadout(set, heroId, (c) => { detruireLObjetVise(c, uid, cat); });
    libererLesEspritsDesObjetsBrises(get, set);
    return;
  }
  mutLoadout(set, heroId, (c) => {
    const it = c.items!.find((i) => i.uid === uid)!;
    it.qualities = it.qualities.filter((q) => q.id !== occupant.qualite);
    delete it.emprise;
  });
  get().ecrireAuJournal(entreeDeGeste({ id: hero.id, nom: nomDe(hero) }, { verbe: 'liberer', objet: objetTenu(objet) }));
  jouerFlowEntier(runFlow(get, set, { kind: 'effet', effet: { type: 'ops', on: 'heros', ops: [{ op: 'tirageCommun', table: occupant.table, target: 'heros' }] } }, refLabel('qualities', { id: occupant.qualite }, undefined, cat), { heroId }));
}

/** Refus de nourrir `objet` : aucune de ses Qualités ne prend de Blessures. ADE II 21 l.172 */
const refusDeNourrir = (objet: ItemInstance, cat: Catalogue): RaisonDuRefus | null =>
  entretienDeLObjet(objet, cat) ? null : { motif: 'objetSansEntretien', objet: dataLabel(objet.label) };

const LONGUEUR_DE_LA_DESTINEE = 300;
const normaliserLeTexteDeLaDestinee = (texte: string): string => texte.trim().normalize('NFC');

/** LDB 10 l.313 ; CRB 021 l.203 ; CRB 047 l.53 */
function refusDuHerosDeLaDestinee(heros: Combatant | undefined, cat: Catalogue): RaisonDuRefus | null {
  return heros && !heros.dead && talentDeDestinee(heros, cat) ? null : { motif: 'inapteALaDestinee' };
}

function refusDeProposerLaDestinee(s: Jeu & Partial<CatalogueDeLaPartie>, heroId: string, heros: Combatant | undefined): RaisonDuRefus | null {
  const prediction = heros?.destinee;
  return refusDuBackground(s) ?? refusDuHerosDeLaDestinee(heros, catalogueDu(s))
    ?? (seatOwns(s, decidingSeat(s), heroId) ? null : { motif: 'heroOfAnotherSeat' })
    ?? (prediction ? { motif: prediction.nature === 'proposee' ? 'predictionEnAttente' : 'destineeFixee' } : null);
}

const refusDeTirerLaDestinee = (s: Jeu & Partial<CatalogueDeLaPartie>, heroId: string, heros: Combatant | undefined): RaisonDuRefus | null =>
  refusDuTirageDeFiche(s) ?? refusDeProposerLaDestinee(s, heroId, heros);

function refusDeFixerLaDestinee(s: Jeu & Partial<CatalogueDeLaPartie>, heros: Combatant | undefined): RaisonDuRefus | null {
  return refusDuBackground(s) ?? refusDuHerosDeLaDestinee(heros, catalogueDu(s)) ?? refusDeDecisionDeGroupe(s)
    ?? (heros?.destinee?.nature === 'proposee' ? null : { motif: 'aucunePrediction' });
}

export interface GestesDeLaDestinee {
  proposer: GesteFermable | null;
  tirer: GesteFermable | null;
  decision: { accepter: GesteFermable; refuser: GesteFermable } | null;
}

/** LDB 10 l.313 ; CRB 021 l.203 */
export function gestesDeLaDestinee(s: Jeu & Partial<CatalogueDeLaPartie>, heroId: string): GestesDeLaDestinee | null {
  const heros = placeDuHeros(s, heroId)?.heros;
  if (!heros || heros.dead || !talentDeDestinee(heros, catalogueDu(s))) return null;
  const prediction = heros.destinee;
  const refus = prediction === undefined ? refusDeProposerLaDestinee(s, heroId, heros) : null;
  const decision = (texte: string, accord: boolean): GesteFermable => ({
    geste: { verbe: 'fixerLaDestinee', args: [heroId, texte, accord] },
    refus: refusDeFixerLaDestinee(s, heros),
  });
  return {
    proposer: prediction === undefined
      ? { geste: { verbe: 'ecrireLHistorique', args: [heroId] }, refus }
      : null,
    tirer: prediction === undefined ? { geste: { verbe: 'tirerLaDestinee', args: [heroId] }, refus: refusDeTirerLaDestinee(s, heroId, heros) } : null,
    decision: prediction?.nature === 'proposee'
      ? { accepter: decision(prediction.texte, true), refuser: decision(prediction.texte, false) }
      : null,
  };
}

/** LDB 05 ; CRB 021 l.203 */
export function ecrireLHistorique(get: Get, set: Set, heroId: string, patch: Parameters<ActionsDuNoyau['ecrireLHistorique']>[1]): void {
  if (refuseSi(get, set, (s) => refusDuBackground(s))) return;
  const texte = patch.destinee === undefined ? undefined : normaliserLeTexteDeLaDestinee(patch.destinee);
  if (texte !== undefined) {
    const s = get();
    if (refuseSi(get, set, () => refusDeProposerLaDestinee(s, heroId, placeDuHeros(s, heroId)?.heros))) return;
    if (!texte || texte.length > LONGUEUR_DE_LA_DESTINEE) {
      refuserGeste(get, set, { motif: 'predictionHorsLongueur', max: LONGUEUR_DE_LA_DESTINEE });
      return;
    }
  }
  const membre = placeDuHeros(get(), heroId) && membreParId(get(), heroId);
  if (!membre) return void refuserGeste(get, set, { motif: 'horsDesPlaces' });
  const motivation = patch.motivation === undefined || !modeleDe(membre).motivation ? undefined : entreeDe('motivations', patch.motivation, catalogueDu(get()))?.id;
  if (patch.motivation !== undefined && !motivation) return void refuserGeste(get, set, { motif: 'champFerme' });
  set((s) => ecrireActeur(s, heroId, (h) => ({
    ...h,
    motivation: motivation ?? h.motivation,
    ...(texte === undefined ? {} : { destinee: { nature: 'proposee', texte } }),
  })));
  const hero = membreParId(get(), heroId);
  if (hero) persisterLeHeros(hero, catalogueDu(get()));
}

/** Tire la prédiction du héros `heroId` à la table de son Talent. LDB 10 l.313 ; CRB 021 l.203 */
function tirerLaDestinee(get: Get, set: Set, heroId: string): void {
  const s = get();
  const heros = placeDuHeros(s, heroId)?.heros;
  if (refuseSi(get, set, () => refusDeTirerLaDestinee(s, heroId, heros))) return;
  const { talentId, table } = garanti(heros && talentDeDestinee(heros, s.catalogue), heroId, 'Talent de Destinée');
  const tire = runFlow(get, set, { kind: 'effet', effet: { type: 'ops', on: 'heros', ops: [{ op: 'rollTable', table, memoriser: 'destinee' }] } }, refLabel('talents', { id: talentId }, undefined, s.catalogue), { heroId });
  cloturer(get, set, tire, [{ verbe: 'persisterLeHeros', heroId }]);
}

/** CRB 021 l.203 */
function fixerLaDestinee(get: Get, set: Set, heroId: string, texteAttendu: string, accord: boolean): void {
  const s = get();
  const heros = placeDuHeros(s, heroId)?.heros;
  if (refuseSi(get, set, () => refusDeFixerLaDestinee(s, heros))) return;
  const prediction = heros?.destinee;
  if (prediction?.nature !== 'proposee' || prediction.texte !== normaliserLeTexteDeLaDestinee(texteAttendu)) {
    refuserGeste(get, set, { motif: 'jetFerme', fermeture: 'choixAReprendre' });
    return;
  }
  set((etat) => ecrireActeur(etat, heroId, (h) => ({
    ...h,
    destinee: accord ? { nature: 'convenue', texte: prediction.texte } : undefined,
  })));
  const hero = membreParId(get(), heroId);
  if (hero) persisterLeHeros(hero, catalogueDu(get()));
}

type LectureDesAmbitions = Pick<Jeu, 'objectives' | 'objectifsSoldes' | 'etapesFranchies' | 'campaignNarratif' | 'ambitionsPrises'> & Partial<CatalogueDeLaPartie>;

/** L'objectif ou l'Ambition prise (`Jeu.ambitionsPrises`) est-il du porteur `porteur` (absent : la partie), à sa clé (`memeCleDObjectif`). */
export const duPorteur = (porteur: PorteurDObjectif | undefined) => (o: Pick<Objective, 'porteur'>): boolean => memeCleDObjectif({ id: '', porteur: o.porteur }, { id: '', porteur });

/** L'Ambition `ambition` est-elle accomplie de `porteur` : chacune de ses étapes consignée (`Jeu.etapesFranchies`).
 *  MyEdO/game#7315 */
export const ambitionAccomplie = (s: Pick<Jeu, 'etapesFranchies'>, ambition: Ambition, porteur: PorteurDObjectif | undefined): boolean =>
  ambition.etapes.every((e) => s.etapesFranchies.some((f) => memeCleDObjectif(f, { id: e.id, porteur })));

/** Les Ambitions de la partie (`ambitionsDeLaPartie`) que porte `porteur` (absent : la partie), chacune à sa sorte (`sorteDe`), avec ses étapes encore à sa pile
 *  (`enPile`), ses étapes soldées atteintes depuis la dernière fin de séance (`soldees`), dans l'ordre de l'Ambition, et
 *  si elle est accomplie (`ambitionAccomplie`) ; seules celles qui ont l'une, l'autre ou les deux. Pile et archive lues à
 *  la clé du porteur (`memeCleDObjectif`). Lu aussi par le carnet (`carnetEnVue`).
 *  MyEdO/game#7019 ; MyEdO/game#7020 ; MyEdO/game#7231 ; MyEdO/game#7315 */
export function ambitionsDuPorteur(s: LectureDesAmbitions, porteur: PorteurDObjectif | undefined) {
  const sien = duPorteur(porteur);
  const pile = s.objectives.filter(sien);
  const soldes = s.objectifsSoldes.filter((o) => o.issue === undefined && sien(o));
  return [...ambitionsDeLaPartie(s.campaignNarratif, catalogueDu(s)).values()].map((ambition) => ({
    ambition,
    sorte: sorteDe(ambition, s, porteur),
    enPile: ambition.etapes.filter((e) => pile.some((o) => o.id === e.id)),
    soldees: ambition.etapes.filter((e) => soldes.some((o) => o.id === e.id)),
    accomplie: ambitionAccomplie(s, ambition, porteur),
  })).filter(({ enPile, soldees, accomplie }) => enPile.length > 0 || soldees.length > 0 || accomplie);
}

/** Les objectifs de `objectifs` qui ne sont l'étape d'aucune Ambition de la partie (`ambitionsDeLaPartie`). PUR. */
export function objectifsHorsEtape<O extends Objective>(s: LectureDesAmbitions, objectifs: readonly O[]): O[] {
  const etapes = new Set([...ambitionsDeLaPartie(s.campaignNarratif, catalogueDu(s)).values()].flatMap((a) => a.etapes.map((e) => e.id)));
  return objectifs.filter((o) => !etapes.has(o.id));
}

/** Ceux de `objectifs` que porte un héros de `heros`, hors étape d'Ambition (`objectifsHorsEtape`). PUR. MyEdO/game#5278 */
export const objectifsDesHeros = <O extends Objective>(s: LectureDesAmbitions, heros: readonly Pick<Combatant, 'id'>[], objectifs: readonly O[]): O[] =>
  objectifsHorsEtape(s, objectifs.filter(({ porteur }) => porteur && 'heros' in porteur && heros.some((h) => h.id === porteur.heros)));

/** Les objectifs en cours du porteur `porteur`, dans l'ordre de sa pile : chacun de ses objectifs, hors les étapes d'une
 *  Ambition qu'il porte (`ambitionsDuPorteur`) autres que la première encore à sa pile, chaque étape avec sa `conduite`.
 *  Lu par l'ordre de l'IA (`ordreDeLIA`). MyEdO/game#7020 ; MyEdO/game#7113 */
export function objectifsEnCours(s: LectureDesAmbitions, porteur: PorteurDObjectif | undefined) {
  const etapes = new Map(ambitionsDuPorteur(s, porteur).flatMap(({ enPile }) => enPile.map((e, i) => [e.id, i === 0 ? e : null] as const)));
  return s.objectives.filter(duPorteur(porteur)).flatMap((objectif) => {
    const etape = etapes.get(objectif.id);
    return etape === null ? [] : [{ objectif, ...(etape?.conduite ? { conduite: etape.conduite } : {}) }];
  });
}

/** La sorte de l'Ambition `ambition` pour `porteur` (absent : la partie) : celle sous laquelle il l'a prise
 *  (`Jeu.ambitionsPrises`), sinon la sienne. Lecture UNIQUE. HEPG 17 l.11 */
export const sorteDe = (ambition: Pick<Ambition, 'id' | 'sorte'>, s: Pick<Jeu, 'ambitionsPrises'> & Partial<CatalogueDeLaPartie>, porteur?: PorteurDObjectif): EntreeDuDataset<'sortesDAmbition'> => {
  const prise = s.ambitionsPrises.find((p) => p.ambition === ambition.id && p.sorte !== undefined && duPorteur(porteur)(p));
  return garanti(entreeDe('sortesDAmbition', prise?.sorte ?? ambition.sorte.id, catalogueDu(s)), ambition.id, 'sorte de l’Ambition');
};

/** L'id de la sorte dont la sorte `sorte` prend la place sous le cœur `coeur` : la sienne, ou celle qu'elle remplace. */
export const placeDe = (sorte: EntreeDuDataset<'sortesDAmbition'>, coeur: Coeur): string => sorte.coeurs[coeur]?.aLaPlaceDe?.id ?? sorte.id;

/** Une Ambition en cours de la place `p` empêche-t-elle celles de la place `q`, ou l'inverse, sous le cœur `coeur`
 *  (`exclusiveDe`) ? DPG 22 l.7 */
export const placesExclusives = (p: EntreeDuDataset<'sortesDAmbition'>, q: EntreeDuDataset<'sortesDAmbition'>, coeur: Coeur): boolean =>
  !!p.coeurs[coeur]?.exclusiveDe?.includes(q.id) || !!q.coeurs[coeur]?.exclusiveDe?.includes(p.id);

/** La sorte `sorte` est-elle ouverte, sous le cœur `coeur`, au porteur dont `cc` est le contexte de Condition : ce cœur la
 *  connaît, son `when` est vrai, et la sorte dont elle prend la place (`aLaPlaceDe`) lui est ouverte. DPG 22 l.7, l.31 */
export function sorteOuverte(sorte: EntreeDuDataset<'sortesDAmbition'>, coeur: Coeur, cc: ConditionCtx | undefined, cat: Catalogue): boolean {
  const regles = sorte.coeurs[coeur];
  if (!regles || (regles.when && !(cc && evalCondition(regles.when, cc, cat)))) return false;
  const place = entreeDe('sortesDAmbition', placeDe(sorte, coeur), cat);
  return !place || place.id === sorte.id || sorteOuverte(place, coeur, cc, cat);
}

/** Ce qu'une sorte d'Ambition vaut au héros `h` : sous le cœur de son édition, sinon sous celui de la partie ;
 *  `undefined` si aucun des deux ne la connaît. MyEdO/game#7318 */
export const sousLeCoeurDe = (sorte: EntreeDuDataset<'sortesDAmbition'>, h: Pick<Combatant, 'progression'>, cat: Catalogue) =>
  sorte.coeurs[cleDeProgression(h)] ?? sorte.coeurs[coeurDeLaPartie(cat)];

/** Rachat PX d'une prothèse (LDB 73) : les PALIERS sont DÉCLARÉS sur l'entrée de catalogue
 *  (`TrappingData.prosthesisTraining`) et joués dans l'ordre par `nextProsthesisTier` — ce flux ne nomme
 *  aucune prothèse (LDB 73 l.19, l.23). */
export function entrainerLaProthese(get: Get, set: Set, uid: string): void {
  const heroId = herosPorteur(get, set, uid);
  if (!heroId) return;
  let acquis: FaitDAcquis | null = null;
  let refus: RaisonDuRefus | null = null;
  if (!depenserPx(get, set, heroId, (h) => {
    const clone: Combatant = structuredClone(h);
    const it = (clone.items ?? []).find((i) => i.uid === uid);
    if (!it) { refus = { motif: 'prosthesisNotTrainable', qui: nomDe(clone) }; return h; }
    const tier = nextProsthesisTier(it);
    if (!tier) {
      // Prothèse non entraînable (aucun palier déclaré / non portée) vs. déjà entièrement maîtrisée.
      refus = it.equipped && (it.prosthesisTraining?.length ?? 0) > 0
        ? { motif: 'prosthesisTrained', qui: nomDe(clone), objet: dataLabel(it.label) }
        : { motif: 'prosthesisNotTrainable', qui: nomDe(clone) };
      return h;
    }
    refus = refusDePx(clone, tier.px);
    if (refus) return h;
    clone.xp = (clone.xp ?? 0) - tier.px;
    grantProsthesisTier(it, tier);
    acquis = faitDAcquis(clone, { quoi: 'palier', objet: objetTenu(it), palier: dataLabel(tier.label) }, false);
    return clone;
  }, undefined)) return;
  if (acquis) get().ecrireAuJournal(entreeDeFait(garanti(membreParId(get(), heroId), heroId, 'porteur de la prothèse'), acquis));
  if (refus) refuserGeste(get, set, refus);
}

/** Change la carrière de `heroId`, à l'entrée `alternatif` du niveau s'il est donné, à celle d'origine sinon ; dans l'interlude, par
 *  l'Activité qui porte le changement (`activiteDuChangement`). CRB 048 l.45, l.72 */
export function changerDeCarriere(get: Get, set: Set, heroId: string, newCareer: string, newLevel: number, alternatif?: string): void {
  const etat = get();
  const h = herosDeLInterlude(etat).find((x) => x.id === heroId);
  const activite = h && etat.interlude?.perHero[heroId] ? activiteDuChangement(h, newCareer, newLevel, etat.catalogue) : undefined;
  if (!h || !activite) return entrerDansLaCarriere(get, set, heroId, newCareer, newLevel, alternatif);
  pratiquerLeChangement(get, set, h, activite, { verbe: 'changerDeCarriere', args: [heroId, newCareer, newLevel, alternatif] }, { career: newCareer, level: newLevel, ...(alternatif === undefined ? {} : { alternatif }) });
}

/** Change la carrière de `heroId` pour le Niveau `newLevel` de `newCareer` par l'Activité facultative de son modèle
 *  (`activiteDuChangement`) ; refusé hors de l'interlude. LDB 23 l.106 */
export function changerDeCarriereParActivite(get: Get, set: Set, heroId: string, newCareer: string, newLevel: number): void {
  const etat = get();
  const h = herosDeLInterlude(etat).find((x) => x.id === heroId);
  const activite = h && activiteDuChangement(h, newCareer, newLevel, etat.catalogue, true);
  if (!h || !activite) return;
  pratiquerLeChangement(get, set, h, activite, { verbe: 'changerDeCarriereParActivite', args: [heroId, newCareer, newLevel] }, { career: newCareer, level: newLevel, parActivite: true });
}

/** `h` pratique l'Activité `activite`, qui le mène à `carriere` par l'achat `geste`, ou dit ce qui le lui refuse. */
function pratiquerLeChangement(get: Get, set: Set, h: Combatant, activite: ActivityDef, geste: GesteDAchatDeProgression, carriere: NonNullable<CompositionDActivite['carriere']>): void {
  const refus = refusDepensePx(get()) ?? simulerAchatsDeProgression(get(), h, [geste]).refus;
  if (refus) return void refuserGeste(get, set, refus);
  conclureLaPratique(get, set, h.id, { ...brouillonDe(undefined, activite.id), carriere });
}

/** `heroId` entre au Niveau `newLevel` de la Carrière `newCareer`, à l'entrée `alternatif` du niveau s'il est donné, à celle d'origine sinon.
 *  CRB 048 l.45, l.72 */
export function entrerDansLaCarriere(get: Get, set: Set, heroId: string, newCareer: string, newLevel: number, alternatif?: string, parActivite = false): void {
  jouerAchatDeProgression(get, set, parActivite ? { verbe: 'changerDeCarriereParActivite', args: [heroId, newCareer, newLevel] } : { verbe: 'changerDeCarriere', args: [heroId, newCareer, newLevel, alternatif] });
}

/** La première Carrière de `carrieres` propre à l'édition de la partie (`entreeDeLEdition`). */
function carriereDeLEdition(carrieres: readonly string[], cat: Catalogue): EntreeDuDataset<'careers'> | undefined {
  const careers = collectionDuCatalogue('careers', cat);
  return carrieres.flatMap((id) => entreeDe('careers', id, cat) ?? []).find((c) => entreeDeLEdition(c, careers, coeurDeLaPartie(cat), cat));
}

/** Le héros `heroId`, vivant, entre dans la Carrière de l'op `o` propre à l'édition de la partie, au premier Niveau ou, s'il
 *  en a les PX, à `plusHaut` : la dépense passe par `depenserPx`, dont le refus retient l'entrée. LSS 42 l.122-128 */
export function entrerEnCarriere(get: Get, set: Set, heroId: string, o: Extract<GameOp, { op: 'entrerEnCarriere' }>, source: SourceDuFait | undefined): EntreeDuJournal[] {
  const heros = membreParId(get(), heroId);
  if (!heros || heros.dead) return [];
  const cat = catalogueDu(get());
  const carriere = carriereDeLEdition(o.carrieres, cat);
  if (!carriere || heros.career === carriere.id) return [entreeSansObjet(heros, { op: 'entrerEnCarriere' })];
  const vise = o.plusHaut ? valeurSansTirage(o.plusHaut.niveau, heros, cat) : 1;
  const cout = vise > 1 ? o.plusHaut?.px ?? 0 : 0;
  const niveau = (heros.xp ?? 0) >= cout ? vise : 1;
  const entre = (h: Combatant): Combatant => {
    const clone = structuredClone(h);
    poserLaCarriere(clone, carriere.id, niveau, cat);
    if (voieSansProtection(clone, cat)) recomputeLoadout(clone, cat);
    return clone;
  };
  if (niveau > 1) {
    if (!depenserPx(get, set, heroId, (h) => entre({ ...h, xp: (h.xp ?? 0) - cout }), source)) return [];
  } else set((s) => ecrireActeur(s, heroId, entre));
  const apres = garanti(membreParId(get(), heroId), heroId, 'héros entré en Carrière');
  return [entreeDeFait(apres, faitDAcquis(apres, { quoi: 'carriere', carriere: { id: carriere.id, nom: careerLabelFor(apres, cat) }, niveau }, false), source)];
}

/** Le Niveau que l'op `o` reconnaît au héros `heroId`, vivant, s'ouvre à lui (`Combatant.passagesOuverts`) : le premier de la
 *  Carrière nommée, sinon le suivant de la sienne, au-delà du dernier ouvert. MyEdO/game#7827 */
export function ouvrirLePassage(get: Get, set: Set, heroId: string, o: Extract<GameOp, { op: 'ouvrirLePassage' }>, source: SourceDuFait | undefined): EntreeDuJournal[] {
  const heros = membreParId(get(), heroId);
  if (!heros || heros.dead) return [];
  const cat = catalogueDu(get());
  const siennes = entreeDe('careers', heros.career, cat);
  if (o.classes && !o.classes.some((classe) => classe === siennes?.class.id)) return [];
  const carriere = o.carrieres ? carriereDeLEdition(o.carrieres, cat) : siennes;
  const niveau = carriere && (o.carrieres ? premierNiveau(carriere.id, cat)?.niveau : Math.max(heros.careerLevel ?? 1, heros.passagesOuverts?.[carriere.id] ?? 0) + 1);
  const vise = carriere && niveau !== undefined ? niveauVise(carriere.id, niveau, undefined, cat) : undefined;
  if (!carriere || niveau === undefined || !vise || passageOuvert(heros, carriere.id, niveau)) return [entreeSansObjet(heros, { op: 'ouvrirLePassage' })];
  set((s) => ecrireActeur(s, heroId, (h) => ({ ...h, passagesOuverts: { ...h.passagesOuverts, [carriere.id]: niveau } })));
  return [entreeDeFait(heros, faitDAcquis(heros, { quoi: 'passage', carriere: { id: carriere.id, nom: displayLabelForSex(sexeDuPorteur(heros, cat), vise.label, vise.labelF) }, niveau }, false), source)];
}

/** Le changement de `heros` vers le niveau `newLevel` de `newCareer`, à l'entrée `alternatif` ou d'origine, avec ses PX et les refus de l'état `s` : le héros
 *  changé, son coût et son message, ou le refus. LDB 07 l.137, l.144-148 */
function resoudreChangementDeCarriere(s: EtatDAvancement, heros: Combatant, newCareer: string, newLevel: number, alternatif?: string, parActivite = false): ResolutionDAchat {
  const clone: Combatant = structuredClone(heros);
  const cat = catalogueDu(s);
  const completed = niveauAcheve(clone, clone.career ?? '', clone.careerLevel ?? 1, cat);
  const refus = refusDuChangementDeCarriere(s, clone, newCareer, newLevel, completed, alternatif, parActivite);
  if (refus) return { refus };
  const risque = niveauNeuf(clone, newCareer, newLevel) ? entreeDe('careers', newCareer, cat)?.mutationALEntreeDeNiveau : undefined;
  const r = engineChangeCareer(clone, newCareer, newLevel, contexteDeChangement(clone, newCareer, newLevel, completed, cat, alternatif, parActivite), cat, alternatif);
  if (!r.ok) return { refus: { motif: 'careerRefused', qui: nomDe(clone), raison: r.reason } };
  if (voieSansProtection(clone, cat)) recomputeLoadout(clone, cat);
  const carriere = { id: newCareer, nom: careerLabelFor({ career: newCareer, appearance: clone.appearance }, cat) };
  return { heros: clone, cout: r.cost, ...(risque ? { mutation: { carriere: newCareer, niveau: newLevel, risque } } : {}), acquis: faitDAcquis(clone, { quoi: 'carriere', carriere, niveau: newLevel }, false) };
}

/** Couture de la composition du groupe (ajout, retrait, remplacement, intentions coop comprises) : en
 *  combat, le groupe est la file de combat, et `finalizeBattle` y reporte chaque combattant
 *  (`REPORT_DE_COMBATTANT`, #2312) — la composition ne change pas. Dit le refus, rend `true` s'il tombe. */
function compositionRefusee(get: Get, set: Set, refus: RaisonDuRefus | null = refusComposition(get())): boolean {
  return refus !== null && refuserGesteDuSiege(get, set, refus);
}

/** Raison du refus de composition (`compositionRefusee`), ou `null` — lue par l'écran d'équipe. */
export function refusComposition(s: Pick<Jeu, 'battle'>): RaisonDuRefus | null {
  return s.battle ? { motif: 'partyInCombat' } : null;
}

/** Raison du refus d'un geste de compagnie tant qu'une cascade d'entretien attend (`suspendedCascades`), ou `null`. */
export function refusDEntretienDu(s: Pick<Jeu, 'suspendedCascades'>): RaisonDuRefus | null {
  return s.suspendedCascades.some((cascade) => cascade.purpose === 'upkeep') ? { motif: 'jetFerme', fermeture: 'etapesDues' } : null;
}

/** Raison du refus d'AJOUTER un héros au groupe pour `seat` : composition close (`refusComposition`),
 *  groupe plein (`tailleDuGroupe`), quota d'emplacements du siège épuisé (`seatSlotsRemaining`) ; `null` s'il entre.
 *  Le doublon se juge à part (`refusDejaPlace`). */
export function refusDAjoutAuGroupe(s: Pick<Jeu, 'battle' | 'party' | 'net' | 'tailleDuGroupe'>, seat: number): RaisonDuRefus | null {
  return refusComposition(s)
    ?? (s.party.length >= s.tailleDuGroupe ? { motif: 'partyFull', max: s.tailleDuGroupe } : null)
    ?? (seatSlotsRemaining(s, seat) <= 0 ? { motif: 'seatSlotsSpent' } : null);
}

/** Le refus que vaut chaque sortie sans retour d'un héros. */
const REFUS_DE_LA_SORTIE = { decede: 'herosDecede', damne: 'herosDamne', retraite: 'herosALaRetraite' } as const satisfies Record<(typeof SORTIES_DEFINITIVES)[number], RaisonDuRefus['motif']>;

/** Raison du refus de placer le héros `heroId` (un héros encore à bâtir s'il manque) sorti sans retour (`etatDuHerosRetire`),
 *  ou déjà placé (`herosPlaces`) sous cet id ou sous celui de son entrée de roster (`idDeRosterDuMembre`) ; `null` sinon.
 *  Verdict UNIQUE du doublon, au recrutement (`entreeDuRecrute`) et au remplacement (`remplacerLeHeros`).
 *  MyEdO/game#5251 ; #6079 */
function refusDejaPlace(s: Pick<Jeu, 'party' | 'compagnies' | 'detenus' | 'succession'>, heroId: string | undefined): RaisonDuRefus | null {
  if (heroId === undefined) return null;
  const retire = etatDuHerosRetire(s.succession, heroId);
  if (retire?.sortie) return { motif: REFUS_DE_LA_SORTIE[retire.sortie] };
  const present = herosPlaces(s).find((h) => h.id === heroId || idDeRosterDuMembre(h) === heroId);
  return present ? { motif: 'partyDuplicate', qui: nomDe(present) } : null;
}

/** Raison du refus de RETIRER, REMPLACER ou MODIFIER le héros `heroId` pour `seat` : composition close
 *  (`refusComposition`), héros d'un autre siège (`seatOwns`), ou dont un dé attend, de sa dotation
 *  (`ouvrirLesDesDeLEngage`) ou de son plan de carrière (`planSuivi`) ; `null` s'il se compose. Verdict UNIQUE de
 *  `renvoyerLeHeros`, `remplacerLeHeros`, de l'engagement en édition (`refusDEngagement`) et de l'écran d'équipe. */
export function refusDeComposerLeHeros(s: Pick<Jeu, 'battle' | 'net' | 'party' | 'compagnies' | 'detenus' | 'compagnieDuGroupe' | 'possessions'> & Partial<Pick<Jeu, 'pendingCascade'>>, heroId: string, seat: number): RaisonDuRefus | null {
  const { pendingCascade: c } = s;
  return refusComposition(s)
    ?? (seatOwns(s, seat, heroId) ? null : { motif: 'heroOfAnotherSeat' })
    ?? (c?.participants.slice(c.cursor).some((p) => (p.kind === DOTATION_DE_L_ENGAGE && p.actorId === heroId) || p.meta?.planSuivi?.[0].heros === heroId) ? { motif: 'mainTenue' } : null);
}

/** Ce que lit l'entrée d'un héros dans une compagnie. */
export type EtatDeLEntree = Pick<Jeu,
  'battle' | 'party' | 'net' | 'possessions' | 'tailleDuGroupe' | 'compagnies' | 'detenus' | 'compagnieDuGroupe' | 'succession' | 'gameTime'
> & Partial<CatalogueDeLaPartie>;

/** Ce que lit le refus de la faction d'une compagnie (`refusDeLAdmission`). */
type EtatDeLAdmission = Pick<Jeu, 'party' | 'compagnies' | 'compagnieDuGroupe'> & Partial<CatalogueDeLaPartie>;

/** Où entre un recruté : au groupe, ou à la réserve d'une compagnie. */
type EntreeDuRecrute = { ou: 'groupe' } | { ou: 'reserve'; compagnie: IdDeCompagnie };

/** Le refus de la faction de la compagnie `compagnie` d'admettre `entrant` parmi ses membres, le héros `sortant` parti
 *  (`refusDeLaBande`) ; `null` : elle l'admet. MyEdO/game#5215 */
const refusDeLAdmission = (s: EtatDeLAdmission, compagnie: IdDeCompagnie, entrant: Pick<Combatant, 'species' | 'dead' | 'creatureId'>, sortant?: string): RaisonDuRefus | null =>
  refusDeLaBande(compagnieParId(s, compagnie)?.faction, [...effectifDeLaCompagnie(s, compagnie).filter((h) => h.id !== sortant), entrant], catalogueDu(s));

/** Où entre le héros `heroId` (un héros encore à bâtir s'il manque), tel qu'il se connaît avant d'être bâti (`entrant` : son
 *  espèce, absente si elle est encore à choisir, et la créature dont il naît),
 *  recruté pour la compagnie `compagnie`, celle du
 *  groupe par défaut, par le siège `seat` : refusé si la faction de la compagnie ne l'admet pas (`refusDeLAdmission`) ; au groupe s'il y entre (`refusDAjoutAuGroupe`), sinon à la réserve de la
 *  compagnie du groupe quand `compagnie` la nomme ; à la réserve d'une autre compagnie ; ou le refus.
 *  MyEdO/game#5251 ; MyEdO/game#5474 */
function entreeDuRecrute(s: EtatDeLEntree, heroId: string | undefined, entrant: Pick<Combatant, 'species' | 'creatureId'>, compagnie: IdDeCompagnie | undefined, seat: number): EntreeDuRecrute | { refus: RaisonDuRefus } {
  const cible = compagnie ?? s.compagnieDuGroupe;
  if (!compagnieParId(s, cible)) return { refus: { motif: 'compagnieHorsDeLaPartie' } };
  const refus = refusComposition(s) ?? refusDejaPlace(s, heroId) ?? refusDeLAdmission(s, cible, entrant);
  if (refus) return { refus };
  if (cible !== s.compagnieDuGroupe) return { ou: 'reserve', compagnie: cible };
  const auGroupe = refusDAjoutAuGroupe(s, seat);
  if (!auGroupe) return { ou: 'groupe' };
  return compagnie === undefined ? { refus: auGroupe } : { ou: 'reserve', compagnie: cible };
}

/** Raison du refus de RECRUTER `heros` pour la compagnie `compagnie` (celle du groupe par défaut) par le siège qui
 *  décide (`decidingSeat`), selon `options` : le refus de son entrée (`entreeDuRecrute`) du héros qu'il bâtira, la raison
 *  qui refuse l'engagement lui-même (`verdictDEngagement`), puis celle de son avance (`avanceDesGages`) ; `null` s'il se
 *  recrute. Verdict UNIQUE de `recruterLeHeros`, de l'Effet `engagerAGages` et des écrans qui l'offrent. */
export function refusDeRecruter(s: EtatDeLEntree, heros: HerosEngage, compagnie?: IdDeCompagnie, options: OptionsDeRecrutement = {}): RaisonDuRefus | null {
  const recrue = recrutement(s, heros, compagnie, options);
  return 'refus' in recrue ? recrue.refus : null;
}

/** Le recrutement de `heros` pour la compagnie `compagnie` par le siège qui décide : son entrée (`entreeDuRecrute`) et
 *  le héros engagé (`verdictDEngagement`), son avance s'il entre à gages (`avanceDesGages`), à l'équipement qu'il apportera
 *  (`apercuDeLEngagement`, sur une fabrique jetable, #2907), ou le refus de l'entrée, celui
 *  de l'engagement, puis celui de l'avance. La résolution que `refusDeRecruter` et `recruterLeHeros` consomment.
 *  MyEdO/game#5251 ; MyEdO/game#7489 */
function recrutement(s: EtatDeLEntree, heros: HerosEngage | HerosABatir, compagnie: IdDeCompagnie | undefined, options: OptionsDeRecrutement): { entree: EntreeDuRecrute; seat: number; avance: AvanceDesGages | undefined } | { refus: RaisonDuRefus } {
  const verdict = verdictDEngagement(s, heros);
  const seat = decidingSeat(s);
  const { id, espece, creature }: { id?: string; espece?: string; creature?: string } = 'refus' in verdict ? {} : verdict;
  const entree = entreeDuRecrute(s, id, { species: espece, creatureId: creature }, compagnie, seat);
  if ('refus' in entree) return { refus: entree.refus };
  if ('refus' in verdict) return verdict;
  const cat = catalogueDu(s);
  const items = options.aGages && apercuDeLEngagement(heros, { catalogue: cat, prochainId: 0 }, fabriqueLocale('essai')).items;
  const avance = avanceDesGages(s, { creatureId: creature, ...(items && { items }) }, statutTenu(carriereDeLEngagement(heros, cat), cat), compagnieDeLEntree(s, entree), options);
  return avance?.refus ? { refus: avance.refus } : { entree, seat, avance };
}

/** Raison du refus d'entrée du héros `heroId` (un héros encore à bâtir s'il manque), de l'espèce `espece` (absente :
 *  encore à choisir), dans la compagnie `compagnie`,
 *  celle du groupe par défaut, pour le siège qui décide (`entreeDuRecrute`) ; `null` s'il entre. MyEdO/game#5251 */
export function refusDEntree(s: EtatDeLEntree, heroId: string | undefined, espece: string | undefined, compagnie?: IdDeCompagnie): RaisonDuRefus | null {
  const entree = entreeDuRecrute(s, heroId, { species: espece }, compagnie, decidingSeat(s));
  return 'refus' in entree ? entree.refus : null;
}

/** Raison du refus de RENVOYER le héros `heroId` pour le siège qui décide (`refusDeComposerLeHeros`), ou le corps
 *  d'un franc-tireur nommé (`nommesPlaces`), qu'un second ne remplace pas ; `null` s'il se renvoie. Verdict UNIQUE de
 *  `renvoyerLeHeros`, de `remplacerLeHeros` et des écrans qui l'offrent. MyEdO/game#5215 */
export function refusDeRenvoyer(s: Pick<Jeu, 'battle' | 'net' | 'party' | 'compagnies' | 'detenus' | 'compagnieDuGroupe' | 'possessions'> & Partial<CatalogueDeLaPartie>, heroId: string): RaisonDuRefus | null {
  const heros = placeDuHeros(s, heroId)?.heros;
  const celebre = heros?.dead && francTireur(heros, catalogueDu(s)) && nommesPlaces([heros], catalogueDu(s)).length > 0;
  return refusDeComposerLeHeros(s, heroId, decidingSeat(s)) ?? (celebre ? { motif: 'celebreMort' } : null);
}

/** Raison du refus de LANCER la partie avec ce groupe : un invité (l'hôte lance), un groupe vide, ou un siège invité
 *  qui a encore des emplacements à remplir (`seatSlotsRemaining`), ou une surface qui tient la main hors de l'écran d'équipe
 *  et du lieu où il s'ouvre (`surfaceTientLaMain`) ; `null` si elle se lance. Verdict UNIQUE
 *  du pont d'un hôte (`lancer`) et de l'écran d'équipe. */
export function refusDeLancer(s: ArbiterState & Pick<Jeu, 'net' | 'party' | 'tailleDuGroupe'>): RaisonDuRefus | null {
  if (s.net.mode === 'invite') return { motif: 'lancementParLHote' };
  if (s.party.length === 0) return { motif: 'groupeVide' };
  const invites = new Set(s.net.slots.filter((seat) => seat !== 0));
  return [...invites].some((seat) => seatSlotsRemaining(s, seat) > 0) ? { motif: 'guestPending' }
    : surfaceTientLaMain(s, 'ecranPlein', 'ecranDuLieu') ? { motif: 'mainTenue' } : null;
}

/** Une partie est-elle EN COURS (une scène vivante, hors lancement d'une campagne choisie) : l'écran d'équipe
 *  offre alors « Reprendre », et le choix de campagne se ferme. */
export function partieEnCours(s: Pick<Jeu, 'scene' | 'pendingCampaign'>): boolean {
  return s.scene != null && !s.pendingCampaign;
}

/** La recrue `h` de la compagnie `id` y sert-elle un chef sans gages : une compagnie de l'IA (`Compagnie.pilotage`) dont vit
 *  déjà un membre, et une recrue de métier, à carrière ou aux règles de Personnage (`followsCharacterRules`), jamais une
 *  créature. MyEdO/game#7472 (maison) */
const sertUnChef = (s: Parameters<typeof effectifDeLaCompagnie>[0], id: IdDeCompagnie, h: Combatant): boolean =>
  compagnieParId(s, id)?.pilotage !== undefined && effectifDeLaCompagnie(s, id).some((m) => !m.dead)
  && (h.career !== undefined || followsCharacterRules(h));

/** Ajoute un héros au groupe dans un emplacement du siège qui décide (`decidingSeat` : le siège local, ou celui
 *  du transport pour un intent), au rang `rangDAjout` — point d'entrée UNIQUE de la composition d'équipe (PartyScreen, HeroSelector,
 *  créateur), le héros bâti par le noyau de `heros` (`herosDeLEngagement`), refusé par `refusDAjoutAuGroupe` ou par
 *  le brouillon incomplet. Entré, il joue les dés de ses possessions, puis de sa Richesse de départ (`ouvrirLesDesDeLEngage`,
 *  LDB 06 l.262-267) ; sa Richesse crédite SA propre Bourse (SOCLE POSSESSIONS §8, #531), comme la richesse de départ de sa compagnie
 *  qu'il reçoit s'il est le premier qu'elle recrute (`richesseDeLaCompagnie`, MyEdO/game#5202) ; sa compagnie en reçoit
 *  l'offrande (`poserLOffrande`), et ses biens tiennent les établissements que la carte leur réserve
 *  (`poserLesBiensDuHeros`, MyEdO/game#5484), son Entreprise de départ posée (`poserLEntrepriseDeDepart`,
 *  MyEdO/game#5481), et ses Possessions de dotation semées (`seedStartingPossessions`,
 *  MyEdO/game#6407) ; la recrue d'une compagnie de l'IA qui sert un chef (`sertUnChef`) tire sa Conscience professionnelle
 *  (`tirerLaConscienceDuMembre`). Les dés de sa fiche de créature tombent d'abord (`ouvrirLesNaissancesPuis`), tenus par la
 *  compagnie où elle entre, le monde pour celle du groupe, qui l'attend tant qu'ils attendent un siège (clôture
 *  `accueillirLaRecrue`). Rend `true` s'il est recruté. */
export function recruterLeHeros(get: Get, set: Set, heros: HerosEngage, compagnie?: IdDeCompagnie, options: OptionsDeRecrutement = {}, nee?: { id: string; faces: FacesDeNaissance }): boolean {
  const s = get();
  // Tout refus se juge AVANT de bâtir : un geste refusé ne consomme aucun id (#2907).
  const recrue = recrutement(s, 'fiche' in heros && nee ? { ...heros, ...nee } : heros, compagnie, options);
  if ('refus' in recrue) {
    refuserGesteDuSiege(get, set, recrue.refus);
    return false;
  }
  const { entree, seat, avance } = recrue;
  if ('fiche' in heros && !nee) {
    const id = heros.id ?? s.forgerUnId(GENRE_DU_HEROS);
    const tenante = compagnieDeLEntree(s, entree);
    ouvrirLesNaissancesPuis(get, set, { individus: [{ id, engage: heros.fiche }], ...(tenante !== s.compagnieDuGroupe && { compagnie: tenante }) }, { verbe: 'accueillirLaRecrue', id, fiche: heros.fiche, compagnie, options, siege: seat });
    return true;
  }
  const aBatir = 'fiche' in heros ? { fiche: heros.fiche, ...garanti(nee, heros.fiche.ref, 'naissance de la recrue') } : heros;
  const neuf = ensureBourse(herosDeLEngagement(aBatir, s.forgerUnId, s.catalogue), s.forgerUnId, s.catalogue);
  const bati = options.aServi ? { ...neuf, gages: { payeeJusqua: semaineCourante(s) - 1 } } : neuf;
  const { heros: recrute, succession } = reprendreLeHeros(s.succession, bati);
  const ownership = { ...s.net.ownership, [recrute.id]: seat };
  if (entree.ou === 'groupe') {
    const premierJeu = s.campaignSceneId !== null ? premierJeuDuHeros({ ...s, succession }, recrute, seat) : null;
    set({
      succession,
      ...premierJeu?.etat,
      party: [...s.party, premierJeu?.heros ?? recrute],
      net: { ...(premierJeu?.etat.net ?? s.net), ownership, rangs: { ...rangsDuGroupe(s), [recrute.id]: rangDAjout(s, seat)! } },
    });
  } else {
    set({
      succession,
      compagnies: avecLaReserve(s.compagnies, entree.compagnie, (r) => [...r, { heros: recrute, lieu: null }]),
      net: { ...s.net, ownership },
    });
  }
  nommerALaFondation(get, set, recrute.id);
  poserLesBiensDuHeros(get, set, recrute);
  poserLesContactsDeDepart(get, set, recrute.id);
  poserLEntrepriseDeDepart(get, set, recrute);
  const dotation = richesseDeLEngagement(heros, s.catalogue);
  if (!('monnaie' in dotation)) get().ecrireAuJournal(verserLaRichesse(get, set, recrute, dotation));
  ouvrirLesDesDeLEngage(get, set, recrute, [...possessionsDeLEngagement(heros, s.catalogue), ...couchageDeLaRecrue(s, compagnieDeLEntree(s, entree), recrute, s.catalogue), ...('monnaie' in dotation ? [dotation] : [])]);
  if ('pretire' in heros) offrirUnSecret(get, set, recrute, heros.pretire);
  const richesse = richesseDeLaCompagnie(s, compagnieDeLEntree(s, entree));
  seedStartingPossessions(get, set, [recrute]);
  if (richesse) {
    const verse = verserLaRichesse(get, set, recrute, richesse.montant);
    set((etat) => ({ compagnies: avecLaCompagnie(etat.compagnies, richesse.compagnie, (c) => ({ ...c, richesseVersee: true as const })) }));
    get().ecrireAuJournal(verse);
  }
  if (avance) payerLAvanceDesGages(get, set, recrute, avance);
  poserLOffrande(get, set, effectifDeLaCompagnie(s, compagnieDeLEntree(s, entree)));
  if ('brouillon' in heros) ouvrirLesMutationsDeNaissance(get, set, recrute.id);
  if (sertUnChef(s, compagnieDeLEntree(s, entree), recrute)) tirerLaConscienceDuMembre(get, set, recrute);
  return true;
}

/** Verse `montant` à la Bourse de `heros`, richesse de départ, et en rend le fait. LDB 06 l.258 */
function verserLaRichesse(get: Get, set: Set, heros: Combatant, montant: Money): EntreeDuJournal {
  creditBourse(get, set, heros.id, montant);
  return entreeDeFait(heros, faitDArgent(heros, toBrass(montant)), { libelle: t('pf.richesseDeDepart') });
}

/** Le genre du dé d'une dotation d'un héros engagé. LDB 06 l.258 ; EDOC 145 l.376 ; #7589 */
const DOTATION_DE_L_ENGAGE = 'dotationDeLEngage';

/** Le genre du choix de l'allié qui disparaît (`perdreUnAllie`). Lustria 83 l.116 */
const ALLIE_PERDU = 'allieADesigner';

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = [ESSAYAGE, DOTATION_DE_L_ENGAGE, ALLIE_PERDU, SECRET_DU_PRETIRE] as const;

/** Les jets de la dotation `ref`, dans l'ordre où `resoudreLesDotations` les lit : une somme se jette dé par dé, comme la
 *  bourse de la création (`facesDeLaBourse`), un nombre d'objets d'un seul jet ; aucun d'une dotation fixe. LDB 06 l.258-264 */
function jetsDeLaDotation(ref: TrappingRef): DiceSpec[] {
  const des: DiceSpec[] = [];
  resoudreLesDotations([ref], (de) => des.push(de));
  return des.flatMap(({ n, sides }) => (estDotationDArgent(ref) ? Array.from({ length: n }, () => ({ n: 1, sides })) : [{ n, sides }]));
}

/** Donne à `heros` la dotation `ref`, ses jets tombés à `faces` (`jetsDeLaDotation`) : ses objets, nés pour lui, ses
 *  armures fondues (`armuresSousLesRegles`), ou sa somme versée (`verserLaRichesse`), prise à un compagnon si `volee` (`volerUnCompagnon`), dont il
 *  rend le fait. LDB 06 l.236, l.258 */
function donnerLaDotation(get: Get, set: Set, heros: Combatant, ref: TrappingRef, faces: readonly number[], volee = false): EntreeDuJournal[] {
  const { catalogue: cat, forgerUnId } = get();
  const restantes = [...faces];
  const { objets, sommes } = resoudreLesDotations([ref], (de) =>
    totalDuDe(de, restantes.splice(0, estDotationDArgent(ref) ? de.n : 1).reduce((a, f) => a + f, 0)));
  if (objets.length) set((etat) => ecrireActeur(etat, heros.id, (h) => {
    const porteur = structuredClone(h);
    porteur.items = armuresSousLesRegles([...(porteur.items ?? []), ...inventaireDesDotations(objets, forgerUnId, contexteDeNaissanceDObjet(porteur, cat), undefined, cat, porteur)], cat);
    recomputeLoadout(porteur, cat);
    return porteur;
  }));
  return sommes.flatMap((montant) => [...(volee ? volerUnCompagnon(get, set, heros, montant) : []), verserLaRichesse(get, set, heros, montant)]);
}

/** Ouvre à `heros`, entré, une étape par jet de ses `dotations` (`jetsDeLaDotation`), dans leur ordre, dont la somme se prend
 *  à un compagnon si `volee` (`volerUnCompagnon`) ; une dotation sans dé se donne aussitôt. LDB 06 l.236, l.258 ; #7589 */
function ouvrirLesDesDeLEngage(get: Get, set: Set, heros: Combatant, dotations: readonly TrappingRef[], volee = false): void {
  const cat = get().catalogue;
  const steps = dotations.flatMap((ref, d) => {
    const jets = jetsDeLaDotation(ref);
    if (!jets.length) {
      get().ecrireAuJournal(donnerLaDotation(get, set, heros, ref, [], volee));
      return [];
    }
    const grappe = idDansLaSequence(get, `${DOTATION_DE_L_ENGAGE}-${heros.id}-${d + 1}`, 'test');
    return jets.flatMap((spec, i) => dieStep({
      id: `${grappe}-${i + 1}`, kind: DOTATION_DE_L_ENGAGE, actorId: heros.id, spec,
      label: estDotationDArgent(ref) ? t('crea.etape.bourse', { rang: i + 1, n: jets.length }) : nomAuDeDeLaDotation(ref, cat),
      meta: { dotationDeLEngage: [structuredClone(ref)], ...(volee && { dotationVolee: true as const }), opsDeGroupe: grappe, opsDeCle: String(i + 1) },
    }) ?? []);
  });
  openSequence(get, set, { title: nomDe(heros), purpose: 'test', steps });
}

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    /** L'issue s'écrit sur l'armure, une seule fois par héros ; une armure qui lui va, même mal, se porte. ADE3 22 l.11-33 */
    [ESSAYAGE]: (get, set, step) => {
      const s = get();
      const c = resolveCarrier(s, garanti(step.actorId, step.id, 'héros qui essaie'));
      const it = c?.nature === 'heros' ? c.hero.items?.find((i) => i.uid === step.meta?.itemUid) : undefined;
      if (c?.nature !== 'heros' || !it || essaiPour(it, c.hero, s.catalogue) !== undefined) return;
      const { hero } = c;
      const issue = essaiDArmureSchema.parse(step.table?.result?.id);
      const mesures = { ...it.mesures, essais: { ...it.mesures?.essais, [hero.id]: issue } };
      set(ecrireLesPorteurs(s, { [hero.id]: (items) => items.map((i) => (i.uid === it.uid ? { ...i, mesures } : i)) }, s.catalogue));
      const applique = [entreeDeFait(hero, faitDeConnaissance(hero, objetTenu(it), { issue, valeur: 0 }))];
      get().ecrireAuJournal(applique);
      if (issue !== 'non') mettreEnUsage(get, set, garanti(step.meta?.passe, step.id, 'laissez-passer de l’essayage'), hero.id, it.uid);
      else retirerLesConsentements(get, set, hero.id);
      return { applique, dejaDites: true };
    },
    [ALLIE_PERDU]: (get, set, step) => ({ applique: perdreUnAllie(get, set, garanti(step.actorId, step.id, 'héros qui perd un allié'), step.chosen) }),
    /** Le dernier dé d'une dotation tombé (`desDeLaGrappe`), elle se donne (`donnerLaDotation`). LDB 06 l.236, l.258 */
    [DOTATION_DE_L_ENGAGE]: (get, set, step, _heros, ctx) => {
      const heros = placeDuHeros(get(), garanti(step.actorId, step.id, 'porteur de la dotation'))?.heros;
      const [ref] = garanti(step.meta?.dotationDeLEngage, step.id, 'dotation à dés');
      const faces = [...desDeLaGrappe(step, ctx).values()];
      if (!heros || faces.length < jetsDeLaDotation(ref).length) return;
      return { applique: donnerLaDotation(get, set, heros, ref, faces, step.meta?.dotationVolee) };
    },
    /** Le secret pris donne sa somme et joue ses effets, puis le suivant s'offre (`offrirUnSecret`). EDOC 145 l.508-518 */
    [SECRET_DU_PRETIRE]: (get, set, step) => {
      const pretire = garanti(step.meta?.secretDuPretire, step.id, 'prétiré dont on choisit un secret');
      const secrets = entreeDe('pregens', pretire, get().catalogue)?.secrets;
      const secret = secrets?.auChoix.find((x) => x.id === step.chosen);
      const heros = placeDuHeros(get(), garanti(step.actorId, step.id, 'héros au secret'))?.heros;
      if (!secrets || !secret || !heros) return;
      ouvrirLesDesDeLEngage(get, set, heros, [secrets.somme], secrets.volee === secret.id);
      offrirUnSecret(get, set, heros, pretire, [...(step.meta?.secretsPris ?? []), secret.id]);
      const [envers, siennes] = [true, false].map((v) => (secret.ops ?? []).filter((o) => visePersonneChoisie(o) === v));
      if (envers.length) runCombatFlow({ get, set, target: heros, caster: heros, label: dataLabel(secret.label), opsCtx: { label: dataLabel(secret.label), source: { kind: 'pretire', id: pretire } } }, { kind: 'effet', effet: { type: 'ops', on: 'target', ops: envers } });
      if (siennes.length) jouerFlowEntier(runFlow(get, set, { kind: 'effet', effet: { type: 'ops', on: 'heros', heroId: heros.id, ops: siennes, label: secret.label } }, secret.label, { heroId: heros.id }));
      return { applique: [{ sorte: 'secret', nom: nomDe(heros), secret: dataLabel(secret.label) }] };
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
  clotures: {
    accueillirLaRecrue: (get, set, { id, fiche, faces, compagnie, options, siege }) => { withActingSeat(siege, () => { recruterLeHeros(get, set, { fiche, id }, compagnie, options, { id, faces }); }); },
    persisterLeHeros: (get, _set, { heroId }) => {
      const hero = membreParId(get(), heroId);
      if (hero) persisterLeHeros(hero, get().catalogue);
    },
  },
  famillesTirables: [tablesDEssayage],
} satisfies FragmentDeTables;

/** L'offrande d'un acte qui la vaut, un recrutement (`recruterLeHeros`) ou une prise de lieu (`tourDeCampagne/`), posée
 *  au niveau courant de chaque héros vivant de `heros` dont la carrière courante porte l'ascension (`CareerData.ascension`,
 *  `Combatant.offrandeAuNiveau`). MSRC 61 l.177 */
export function poserLOffrande(get: Get, set: Set, heros: readonly Combatant[]): void {
  const cat = catalogueDu(get());
  const porteurs = heros.filter((h) => !h.dead && entreeDe('careers', h.career, cat)?.ascension === true).map((h) => h.id);
  if (porteurs.length) set((etat) => ecrireActeur(etat, porteurs, (h) => ({ ...h, offrandeAuNiveau: true })));
}

/** Ouvre, pour le héros `heroId` né de la création, le dé de mutation de chaque Niveau qu'il a atteint dans chaque
 *  carrière qui la déclare (`ouvrirLaMutationDEntreeDeNiveau`). EDOC 095 l.13 ; MSRC 60 l.29 */
function ouvrirLesMutationsDeNaissance(get: Get, set: Set, heroId: string): void {
  const hero = membreParId(get(), heroId);
  if (!hero) return;
  const cat = get().catalogue;
  for (const [carriere, atteint] of Object.entries(carrieresAtteintes(hero))) {
    const risque = entreeDe('careers', carriere, cat)?.mutationALEntreeDeNiveau;
    if (risque) for (const { niveau: level } of levelsForCareer(carriere, cat)) if (level <= atteint) ouvrirLaMutationDEntreeDeNiveau(get, set, hero, carriere, level, risque);
  }
}

/** Ce qu'un recrutement engage : à gages, sa première semaine payée d'avance par sa compagnie ; `promis` : les gages de la
 *  semaine que son affiche annonce, en sous de cuivre ; `dejaPaye` : l'effectif de départ d'une compagnie du monde, dont
 *  l'avance n'est pas due ; `aServi` : un homme prêté qui a déjà combattu, sous contrat jusqu'à la semaine d'avant, sans prime à
 *  payer (`rappelerLesPretes`). MyEdO/game#5222 ; MyEdO/game#5602 ; MyEdO/game#7875 ; MyEdO/game#5215 */
export interface OptionsDeRecrutement { aGages?: true; promis?: number; dejaPaye?: true; aServi?: true }

/** Les options d'un membre engagé dans la compagnie `compagnie` : à gages quand elle a déjà son chef. PUR. CRB 101 l.17 ; MyEdO/game#7875 */
export const optionsDuMembre = (s: Parameters<typeof effectifDeLaCompagnie>[0], compagnie: IdDeCompagnie): OptionsDeRecrutement =>
  (effectifDeLaCompagnie(s, compagnie).some((h) => h.patron === undefined && !h.dead) ? { aGages: true } : {});

/** L'avance d'un engagé : son montant, ce qu'il en garde en bourse (`recu`), les gages promis, la compagnie qui la paie et son refus. */
interface AvanceDesGages extends Pick<OptionsDeRecrutement, 'promis'> { montant: Money; recu: Money; compagnie: IdDeCompagnie; refus: RaisonDuRefus | null }

/** La première semaine de gages d'un engagé à gages `heros` au Statut `statut` (`contratDe` ; son id s'il est déjà bâti), et sa
 *  prime s'il n'était pas à gages, qu'un franc-tireur garde et qui paie l'équipement de tout autre, payées d'avance par la compagnie `compagnie` qu'il rejoint, refusée quand elle ne peut l'en payer
 *  (`refusDesGages`) ; rien sans gages, ni pour une semaine qu'il a déjà
 *  reçue (`Combatant.gages`) ; nulle pour l'effectif de départ (`OptionsDeRecrutement.dejaPaye`). LDB 75 l.5 ; CRB 101 l.13 ; MyEdO/game#7018 ; MyEdO/game#7875 */
function avanceDesGages(
  s: EtatDesCompagniesEtPlaces & Pick<Jeu, 'gameTime'> & Partial<CatalogueDeLaPartie>, heros: Parameters<typeof contratDe>[0] & Partial<Pick<Combatant, 'id'>>, statut: Status,
  compagnie: IdDeCompagnie, options: OptionsDeRecrutement,
): AvanceDesGages | undefined {
  if (!options.aGages || (heros.gages?.payeeJusqua ?? -Infinity) >= semaineCourante(s)) return undefined;
  const { promis } = options;
  if (options.dejaPaye) return { montant: fromBrass(0), recu: fromBrass(0), ...(promis !== undefined && { promis }), compagnie, refus: null };
  const { semaine, avance: montant } = contratDe(heros, statut, catalogueDu(s), promis);
  return { montant, recu: francTireur(heros, catalogueDu(s)) ? montant : semaine, ...(promis !== undefined && { promis }), compagnie, refus: refusDesGages(s, compagnie, heros.id, montant) };
}

/** Met `heros` à gages, sa semaine payée, puis lui paie l'avance `avance` par la compagnie qui le paie (`payerLesGagesDuHeros`), où il tient
 *  sa bourse (`tientSaBourse`) ; à son premier emploi, sa Conscience professionnelle se tire (`tirerLaConscienceDuMembre`) et son caractère se noue à la compagnie (`nouerLeCompagnon`).
 *  LDB 75 l.5 ; AA 74 l.190 ; MyEdO/game#5222 ; MyEdO/game#7018 */
function payerLAvanceDesGages(get: Get, set: Set, heros: Combatant, avance: AvanceDesGages): void {
  set((etat) => ecrireActeur(etat, heros.id, (h) => {
    const { dangereuse: _payee, promis: _avant, ...contrat } = h.gages ?? {};
    return { ...h, gages: { ...contrat, payeeJusqua: semaineCourante(etat), ...(avance.promis !== undefined && { promis: avance.promis }) } };
  }));
  const debits = garanti(payerLesGagesDuHeros(get, set, avance.compagnie, heros.id, avance.montant, avance.recu), heros.id, 'avance payable (`avanceDesGages`)');
  get().ecrireAuJournal(faitsDesGagesPayes(get(), debits, heros, avance.montant, avance.recu));
  tirerLaConscienceDuMembre(get, set, heros);
  nouerLeCompagnon(get, set, heros.id, avance.compagnie);
}

/** La compagnie que rejoint un recruté entré à `entree`. */
const compagnieDeLEntree = (s: Pick<Jeu, 'compagnieDuGroupe'>, entree: EntreeDuRecrute): IdDeCompagnie =>
  (entree.ou === 'groupe' ? s.compagnieDuGroupe : entree.compagnie);

/** La richesse de départ d'une compagnie de la faction `faction` : celle que le jeu déclare (`richesseDeDepartDeCompagnie`), à
 *  la variation de la faction (`richesseDeDepartPct`) ; `null` pour un jeu qui n'en déclare pas. MyEdO/game#5215 */
export function richesseDeDepartDe(s: Pick<Jeu, 'richesseDeDepartDeCompagnie'> & CatalogueDeLaPartie, faction: string | undefined): Money | null {
  const pct = entreeDe('factions', faction, s.catalogue)?.richesseDeDepartPct;
  return s.richesseDeDepartDeCompagnie && pct ? fromBrass(montantAuPct(toBrass(s.richesseDeDepartDeCompagnie), pct)) : s.richesseDeDepartDeCompagnie;
}

/** La richesse de départ (`richesseDeDepartDe`) que la compagnie `compagnie` verse à sa recrue, si elle la doit
 *  encore (`Compagnie.richesseVersee`) ; rien sinon, ni au groupe qu'une origine lance, parti avec la seule bourse de son héros.
 *  MyEdO/game#5202 ; MyEdO/game#7827 */
function richesseDeLaCompagnie(s: Pick<Jeu, 'compagnies' | 'compagnieDuGroupe' | 'campaignNarratif' | 'richesseDeDepartDeCompagnie'> & CatalogueDeLaPartie, compagnie: IdDeCompagnie): { montant: Money; compagnie: IdDeCompagnie } | undefined {
  const montant = richesseDeDepartDe(s, compagnieParId(s, compagnie)?.faction);
  if (compagnie === s.compagnieDuGroupe && s.campaignNarratif?.origines?.length) return undefined;
  return montant && !compagnieParId(s, compagnie)?.richesseVersee ? { montant, compagnie } : undefined;
}

/**
 * Lève de leur place TOUS les emplacements du groupe — PURE, rend la scène à écrire. Le groupe
 * ENTIER quitte le lieu (`quitterLaScene`) : une scène quittée ne garde pas un héros absent, et le
 * revisit ne rassoit personne.
 *
 * La RECOMPOSITION du groupe (retrait, remplacement, permutation) ne passe PAS par ici : elle est
 * réconciliée par la couture d'occupation du store, qui compare les corps rang par rang.
 * Rend la scène d'entrée, même référence, si personne n'était assis — aucun delta d'instance.
 */
export function releaseHeroSeats<S extends Scene | null>(scene: S): S {
  if (!scene?.seatAssignments) return scene;
  let next: Scene = scene;
  for (const parMeuble of Object.values(scene.seatAssignments)) {
    for (const assis of Object.values(parMeuble)) if (assis.kind === 'groupe') next = releaseSeat(next, assis);
  }
  return next as S;
}

/** Retire un héros de sa place, groupe ou réserve (écran d'équipe), refusé par `refusDeRenvoyer`, et nettoie sa
 *  possession réseau ; son rang (`net.rangs`) reste vide.
 *  SUCCESSION (§6/§19, décision №3, SOCLE POSSESSIONS #615) — jamais d'orphelin gelé : les
 *  Possessions du héros retiré ET sa Bourse passent à un héritier VIVANT de SA compagnie (`effectifDeLaCompagnie`,
 *  MyEdO/game#5251), défaut = le DOYEN (1er membre RESTANT qui n'est PAS mort — un héros mort reste dans `party`,
 *  idiome `party.filter(h => !h.dead)` du repo : un cadavre n'hérite pas). Une bête qui lui est liée (`estLieeAuMaitre`) part
 *  avec lui ; s'il est mort, celle qui lui survit (`partageLaVie`) passe à l'héritier sans ce lien (ADE3 70 l.49 ; VDM 83 l.15 ;
 *  MyEdO/game#7465). Aucun vivant restant
 *  (groupe vidé ou tout-morts) → repli : rien à hériter, la Bourse/les Possessions du partant
 *  restent SUR LUI (il quitte le groupe avec son bien, aucun héritier vivant à défausser dessus). */
export function renvoyerLeHeros(get: Get, set: Set, heroId: string): void {
  if (compositionRefusee(get, set, refusDeRenvoyer(get(), heroId))) return;
  const parti = quitterEnRendant(get, set, heroId);
  if (parti) subirLesConges(get, set, [parti.place], parti.compagnie);
}

/** Le héros `heroId` quitte sa compagnie et lui laisse ce qu'il portait pour elle (`patchDuRenvoi`) ; rend sa place d'avant, `null` sans place. */
function quitterEnRendant(get: Get, set: Set, heroId: string): { place: PlaceDuHeros; compagnie: IdDeCompagnie } | null {
  remettreLesBiens(get, set, [heroId]);
  const s = get();
  const place = placeDuHeros(s, heroId);
  if (!place) return null;
  const compagnie = compagnieDeLaPlace(s, place);
  set(patchDuRenvoi(s, s.forgerUnId, [place], compagnie));
  return { place, compagnie };
}

/** Ce que le renvoi des membres à gages de `places` vaut au premier vivant de la compagnie `compagnie` qui les employait
 *  (`subirUnConge`). AA 74 l.198 */
function subirLesConges(get: Get, set: Set, places: readonly PlaceDuHeros[], compagnie: IdDeCompagnie): void {
  const employeur = effectifDeLaCompagnie(get(), compagnie).find((h) => !h.dead && !h.gages);
  if (employeur) for (const { heros: parti } of places) if (!parti.dead) subirUnConge(get, set, employeur.id, parti.conscience, nomDe(parti));
}

/** MyEdO/game#5219 */
export type PorteeDeSuccession = PorteeDeCotisation | 'groupe';

export function renvoyerLesHeros(
  get: Get, set: SetDesClesReservees, ids: readonly string[], portee: PorteeDeSuccession,
): RaisonDuRefus | null {
  let s = get();
  const places: PlaceDuHeros[] = [];
  let compagnie: IdDeCompagnie | undefined;
  for (const id of new Set(ids)) {
    const refus = refusDeRenvoyer(s, id);
    if (refus) return refus;
    const place = placeDuHeros(s, id);
    if (!place) return { motif: 'horsDesPlaces' };
    const compagnieDuPartant = compagnieDeLaPlace(s, place);
    if (compagnie !== undefined && compagnie !== compagnieDuPartant) return { motif: 'jetFerme', fermeture: 'horsSiege' };
    compagnie = compagnieDuPartant;
    places.push(place);
  }
  if (compagnie !== undefined) {
    remettreLesBiens(get, set, places.map((place) => place.heros.id));
    s = get();
    set(patchAvecIdsNeufs(s, (idNeuf) => patchDuRenvoi(s, idNeuf, places, compagnie, portee)));
    subirLesConges(get, set, places, compagnie);
  }
  return null;
}

/** La possession `p` de `partant` passée à `heritier`, l'armure qu'elle porte restée faite pour son propriétaire d'avant ; `null` : liée à
 *  son maître (`estLieeAuMaitre`), elle ne survit pas à son départ. PUR. ADE3 22 l.11 ; ADE3 70 l.49 ; AA 70 l.21 */
export function leguerLaPossession(p: Possession, partant: Combatant, heritier: string, cat: Catalogue): Possession | null {
  if (estLieeAuMaitre(p, cat) && !(partant.dead && partageLaVie(p, cat))) return null;
  const leguee = estLieeAuMaitre(p, cat) ? sansLeLienDeVie(p, cat) : p;
  const fidele = p.nature === 'bete' && 'id' in p.ref && entreeDe('creatures', p.ref.id, cat)?.dompteurSeul
    && traitsDeDressage(profilDeLaBete(p, cat).traits.map((x) => x.id), cat).length > 0;
  return { ...leguee, ...(fidele ? { dompteurId: p.dompteurId ?? partant.id } : {}), ownerId: heritier, items: p.items.map((i) => quitterSonPorteur(i, partant, cat)) };
}

/** Le renvoi des héros des `places` de la compagnie `compagnie` : bourses et possessions à ses vivants (`renvoyerLeHeros`,
 *  `renvoyerLesHeros`), sauf celles d'un franc-tireur et de qui tient sa bourse (`tientSaBourse`), qu'il emporte ; hérite qui porte le pot (`porteursDuPot`). MyEdO/game#5215 ; MyEdO/game#7875 */
function patchDuRenvoi(
  s: Jeu & CatalogueDeLaPartie, idNeuf: FabriqueDId, places: readonly PlaceDuHeros[], compagnie: IdDeCompagnie, parTete?: PorteeDeSuccession,
) {
  const ids = new Set(places.map((place) => place.heros.id));
  const vivantsRestants = (heros: Combatant[]): Combatant[] => heros.filter((h) => !ids.has(h.id) && !h.dead);
  const heritiers = (heros: Combatant[]): Combatant[] => {
    const duPot = porteursDuPot(s, heros), relais = duPot.filter((h) => tientSaBourse(s, h));
    return relais.length ? relais : duPot;
  };
  const effectif = vivantsRestants(effectifDeLaCompagnie(s, compagnie));
  const engages = parTete === 'groupe' && compagnie === s.compagnieDuGroupe ? vivantsRestants(s.party) : [];
  const [doyen] = heritiers(effectif);
  const francs = new Set(places.filter((place) => francTireur(place.heros, s.catalogue) || tientSaBourse(s, place.heros)).map((place) => place.heros.id));
  const total = totalDesBourses(places.map((place) => place.heros).filter((h) => !francs.has(h.id)));
  const allocation = parTete ? perHead(heritiers(engages.length ? engages : effectif), total) : doyen ? soloPayer(doyen.id, total) : {};
  const credit = doyen && toBrass(total) > 0 ? patchDuCredit(s, idNeuf, allocation, undefined, s.catalogue) : undefined;
  const leve = patchDuRetrait(s, places, credit ?? s);
  // Le doyen d'une compagnie qui perd son dernier employeur en prend la tête. LDB 75 l.5
  const releve = doyen && places.some((place) => !place.heros.gages) && effectif.every((h) => h.gages);
  const retrait = releve ? { ...leve, ...ecrireActeur({ ...s, ...leve }, doyen.id, sansSesGages) } : leve;
  return {
    ...credit,
    ...retrait,
    // La compagnie du groupe qui perd son dernier vivant se refonde : sa richesse de départ lui est due à nouveau. MyEdO/game#5202
    ...(doyen || compagnie !== s.compagnieDuGroupe ? {} : { compagnies: avecLaCompagnie(retrait.compagnies, compagnie, ({ richesseVersee: _, ...c }) => c) }),
    possessions: s.possessions.flatMap((p) => {
      if (francs.has(p.ownerId)) return [];
      const partant = doyen && places.find((place) => place.heros.id === p.ownerId)?.heros;
      return partant ? leguerLaPossession(p, partant, doyen.id, s.catalogue) ?? [] : [p];
    }),
  };
}

/** Retire les héros des `places` du groupe, des réserves et des geôles de `apres`, leur possession réseau et leur rang
 *  levés, sans rien léguer : bourse et possessions restent les leurs. Le retrait commun du renvoi et du départ. MyEdO/game#5222 */
function patchDuRetrait(s: Jeu, places: readonly PlaceDuHeros[], apres: Pick<Jeu, 'party' | 'compagnies' | 'detenus'>) {
  const ids = new Set(places.map((place) => place.heros.id));
  const ownership = { ...s.net.ownership };
  const rangs = rangsDuGroupe(s);
  for (const id of ids) {
    delete ownership[id];
    delete rangs[id];
  }
  return {
    succession: places.reduce((succession, { heros }) => inscrireLeRetrait(succession, heros), s.succession),
    party: apres.party.filter((h) => !ids.has(h.id)),
    compagnies: places.some((place) => place.ou === 'reserve')
      ? apres.compagnies.map((c) => ({ ...c, reserve: c.reserve.filter((m) => !ids.has(m.heros.id)) }))
      : apres.compagnies,
    detenus: apres.detenus.filter((d) => !ids.has(d.heros.id)),
    net: { ...s.net, ownership, rangs },
  };
}

/** Le héros `heroId` quitte la partie sans succession ni refus de siège, avec sa bourse et ses possessions, hors le bateau qui porte
 *  les siens (`gardienDuBateau`). LDB 75 l.5 ;
 *  LDB 06 l.482 ; MyEdO/game#5222 */
export function laisserPartirLeHeros(get: Get, set: Set, heroId: string): void {
  remettreLesBiens(get, set, [heroId]);
  const s = get();
  const place = placeDuHeros(s, heroId);
  const garde = gardienDuBateau(s, heroId);
  const possessions = s.possessions.flatMap((p) => (p.ownerId !== heroId ? [p] : p.uid === garde?.uid ? [{ ...p, ownerId: garde.ownerId }] : []));
  if (place) set({ ...patchDuRetrait(s, [place], s), possessions });
}

/** Un allié du héros `heroId` (`alliesDuHeros`) quitte la partie avec sa bourse et ses biens (`laisserPartirLeHeros`) : son seul, ou
 *  celui que désigne `choisi` ; sinon le joueur le désigne. Rien sans allié. Lustria 83 l.116 ; MyEdO/game#7441 */
export function perdreUnAllie(get: Get, set: Set, heroId: string, choisi?: string): EntreeDuJournal[] {
  const allies = alliesDuHeros(get(), heroId);
  const perdu = allies.length > 1 ? allies.find((h) => h.id === choisi) : allies[0];
  if (perdu) {
    const heros = garanti(placeDuHeros(get(), heroId), heroId, 'héros qui perd un allié').heros;
    laisserPartirLeHeros(get, set, perdu.id);
    return [{ sorte: 'alliePerdu', nom: nomDe(heros), allie: nomDe(perdu) }];
  }
  if (allies.length) {
    pushStep(set, (i) => choiceStep({
      id: `${ALLIE_PERDU}-${heroId}-${i}`, kind: ALLIE_PERDU, actorId: heroId, label: t('step.choisirUnAllie'),
      options: allies.map((h) => ({ key: h.id, label: nomDe(h) })), defaultChoice: allies[0].id,
    }), purposeDeLaCascadeEnCours);
  }
  return [];
}

/** Le membre à gages `h` quitte la partie pour `cause` et laisse à sa compagnie ce qu'il portait pour elle (`quitterEnRendant`), sauf l'escroc, qui
 *  l'emporte (`laisserPartirLeHeros`) ; rend l'entrée du journal qui le dit. LDB 75 l.5 ; AA 74 l.197, l.201 ; MyEdO/game#7976 */
export function laisserPartirLeSalarie(get: Get, set: Set, h: Combatant, cause: CauseDuDepart): EntreeDuJournal {
  if (cause === 'escroc') laisserPartirLeHeros(get, set, h.id);
  else quitterEnRendant(get, set, h.id);
  return entreeDeFait(h, faitDeGages(h, 0, cause));
}

/** Les héros devenus PNJ quittent leur place, groupe ou réserve : la bourse et les possessions d'un damné passent à l'héritier
 *  du renvoi (`patchDuRenvoi`), un héros à la retraite, si `retraites`, garde les siennes (`laisserPartirLeHeros`) ; parmi d'autres
 *  bandes, les damnés d'un participant sans survivant (`sansSurvivant`) restent, sa bande à son terme. LDB 19 l.89 ;
 *  LDB 06 l.482-484, l.524 */
export function emporterLesSortants(get: Get, set: Set, retraites: boolean): void {
  for (const { id, damned } of herosPlaces(get()).filter((h) => h.damned || (retraites && h.retraite))) {
    if (!damned) { laisserPartirLeHeros(get, set, id); continue; }
    const s = get();
    const place = garanti(placeDuHeros(s, id), id, 'place du damné');
    const compagnie = compagnieDeLaPlace(s, place);
    if (!compagnieTenante(s, compagnie) && bandesDesJoueurs(s).length > 1 && sansSurvivant(s, participantDeLaCompagnie(s, compagnie))) continue;
    set(patchDuRenvoi(s, s.forgerUnId, [place], compagnie));
  }
}

/** Ce que la création d'une compagnie engage : levée sans richesse de départ (`Compagnie.richesseVersee`).
 *  MyEdO/game#5202 ; MyEdO/game#5236 */
export interface OptionsDeCreationDeCompagnie { sansRichesseDeDepart?: true }

/** Crée une compagnie `label` hors du groupe, réserve vide, au lieu où se tient le groupe (`positionDuGroupe`), pilotée
 *  par le profil `profil` depuis le moment présent, sans richesse de départ due selon `o`, sans profil au
 *  participant de la compagnie du groupe (`Compagnie.participant`, MyEdO/game#5325) ; refusé par `refusEnRoute` ou
 *  un profil que le jeu ne déclare pas (`EtatDeJeu.profilsDeCompagnie`). MyEdO/game#5251 ; MyEdO/game#5474 ;
 *  MyEdO/game#5214 */
export function creerLaCompagnie(get: Get, set: Set, label: string, profil?: IdDeProfil, o: OptionsDeCreationDeCompagnie = {}): void {
  const avant = get();
  const profilInconnu = profil !== undefined && !Object.keys(avant.profilsDeCompagnie).includes(profil);
  if (compositionRefusee(get, set, refusEnRoute(avant) ?? (profilInconnu ? { motif: 'profilInconnu' } : null))) return;
  const s = get();
  const id = s.forgerUnId('compagnie');
  const pilotage = profil === undefined ? {} : { pilotage: { profil, dernierTour: s.gameTime } };
  const richesse = o.sansRichesseDeDepart ? { richesseVersee: true as const } : {};
  const participant = profil === undefined ? compagnieParId(s, s.compagnieDuGroupe)?.participant : undefined;
  set({ compagnies: [...s.compagnies, { id, label, reserve: [], position: positionDuGroupe(s), ...pilotage, ...richesse, ...(participant === undefined ? {} : { participant }) }] });
}

/** Raison du refus d'ENGAGER au groupe le héros `heroId` de la réserve de la compagnie du groupe, pour le siège qui
 *  décide : composition close, héros hors de cette réserve, héros d'un autre siège, groupe plein ou emplacements du
 *  siège épuisés (`refusDAjoutAuGroupe`) ; `null` s'il s'engage. MyEdO/game#5251 */
export function refusDEngager(s: EtatDeLEntree & Pick<Jeu, 'possessions'>, heroId: string): RaisonDuRefus | null {
  const seat = decidingSeat(s);
  const place = placeDuHeros(s, heroId);
  const enReserve = place?.ou === 'reserve' && place.compagnie === s.compagnieDuGroupe;
  return refusComposition(s) ?? (enReserve ? null : { motif: 'horsDeLaReserve' }) ?? refusDeComposerLeHeros(s, heroId, seat) ?? refusDAjoutAuGroupe(s, seat);
}

/** Engage au groupe, au rang `rangDAjout`, le héros `heroId` de la réserve de la compagnie du groupe ; refusé par
 *  `refusDEngager`. MyEdO/game#5251 */
export function engagerLeHeros(get: Get, set: Set, heroId: string): void {
  if (compositionRefusee(get, set, refusDEngager(get(), heroId))) return;
  const s = get();
  const heros = garanti(placeDuHeros(s, heroId), heroId, 'héros en réserve').heros;
  const seat = decidingSeat(s);
  const premierJeu = s.campaignSceneId !== null ? premierJeuDuHeros(s, heros, seat) : null;
  set({
    ...premierJeu?.etat,
    party: [...s.party, premierJeu?.heros ?? heros],
    compagnies: avecLaReserve(s.compagnies, s.compagnieDuGroupe, (r) => r.filter((m) => m.heros.id !== heroId)),
    net: { ...(premierJeu?.etat.net ?? s.net), rangs: { ...rangsDuGroupe(s), [heroId]: rangDAjout(s, seat)! } },
  });
}

/** Raison du refus de METTRE EN RÉSERVE le héros engagé `heroId`, pour le siège qui décide : composition close, héros hors du groupe ou d'un autre siège (`refusDeComposerLeHeros`) ; `null` s'il
 *  y passe. MyEdO/game#5251 ; MyEdO/game#5474 */
export function refusDeMettreEnReserve(s: Pick<Jeu, 'battle' | 'net' | 'party' | 'compagnies' | 'detenus' | 'compagnieDuGroupe' | 'possessions'>, heroId: string): RaisonDuRefus | null {
  return refusComposition(s)
    ?? (s.party.some((h) => h.id === heroId) ? null : { motif: 'herosAbsentDuGroupe' })
    ?? refusDeComposerLeHeros(s, heroId, decidingSeat(s));
}

/** Passe le héros engagé `heroId` à la réserve de la compagnie du groupe, son rang (`net.rangs`) libéré ; refusé par
 *  `refusDeMettreEnReserve`. MyEdO/game#5251 */
export function mettreEnReserve(get: Get, set: Set, heroId: string): void {
  if (compositionRefusee(get, set, refusDeMettreEnReserve(get(), heroId))) return;
  set(patchDeLaMiseEnReserve(get(), [heroId]));
}

/** Le patch qui passe les héros engagés `ids` à la réserve de la compagnie du groupe, sans logement, leurs rangs
 *  (`net.rangs`) libérés, leurs passifs projetés retirés. MyEdO/game#5251 ; MyEdO/game#5474 */
export function patchDeLaMiseEnReserve(s: Jeu, ids: readonly string[]): Pick<Jeu, 'party' | 'compagnies' | 'net'> {
  const sortants = s.party.filter((h) => ids.includes(h.id));
  const rangs = rangsDuGroupe(s);
  for (const id of ids) delete rangs[id];
  return {
    party: s.party.filter((h) => !ids.includes(h.id)),
    compagnies: avecLaReserve(s.compagnies, s.compagnieDuGroupe, (r) => [...r, ...sortants.map(({ passifsProjetes: _p, ...heros }) => ({ heros, lieu: null }))]),
    net: { ...s.net, rangs },
  };
}

/** Joue la compagnie `compagnie` : le groupe engagé passe à la réserve de la compagnie jouée jusque-là
 *  (`patchDeLaMiseEnReserve`), `compagnie` devient la compagnie du groupe, hors de toute scène (`enSceneDepuis`), chacune
 *  à ses drapeaux (`drapeauxALaBascule`) et à ses jauges de campagne (`jaugesALaBascule`).
 *  MyEdO/game#5474 ; MyEdO/game#7122 */
export function jouerLaCompagnie(get: Get, set: Set, compagnie: IdDeCompagnie): void {
  const s = get();
  const mise = patchDeLaMiseEnReserve(s, s.party.map((h) => h.id));
  const drapeaux = drapeauxALaBascule({ ...s, ...mise }, compagnie);
  set({ ...mise, ...drapeaux, ...jaugesALaBascule({ ...s, ...drapeaux }, compagnie), compagnieDuGroupe: compagnie, enSceneDepuis: null });
}

/** Raison du refus de faire passer le héros `heroId` à la réserve de la compagnie `compagnie` : composition close,
 *  compagnie inconnue, héros hors
 *  de toute réserve (un engagé y passe d'abord, `mettreEnReserve`), déjà de cette compagnie, lié à un patron ou à des
 *  Hommes de main, qui partagent sa compagnie (`refusDAffecterAuPatron`), compagnie du groupe en route au départ ou à
 *  l'arrivée, ou compagnies à des lieux différents (deux compagnies hors de la carte se tiennent ensemble), ou les
 *  candidats d'un lieu qu'une autre bande joue (`refusDuLieuOccupe`) ; `null` s'il y passe. Le premier refus de `refusDeTransfererLeReserviste`. MyEdO/game#5303 ; MyEdO/game#5474 */
export function refusDeChangerDeCompagnie(
  s: Pick<Jeu, 'battle' | 'party' | 'compagnies' | 'detenus' | 'compagnieDuGroupe' | 'travelPlan'>, heroId: string, compagnie: IdDeCompagnie,
): RaisonDuRefus | null {
  const place = placeDuHeros(s, heroId);
  const enReserve = place?.ou === 'reserve' ? place : null;
  const cible = compagnieParId(s, compagnie);
  return refusComposition(s)
    ?? (cible ? null : { motif: 'compagnieHorsDeLaPartie' })
    ?? (enReserve ? null : { motif: 'horsDUneReserve' })
    ?? (enReserve?.compagnie === compagnie ? { motif: 'dejaDeLaCompagnie' } : null)
    ?? (enReserve?.heros.patron !== undefined || hommesDeMainDe(s, heroId).length ? { motif: 'lienDePatronage' } : null)
    ?? (enReserve?.compagnie === s.compagnieDuGroupe || compagnie === s.compagnieDuGroupe ? refusEnRoute(s) : null)
    ?? (enReserve ? refusAutreLieu(s, enReserve.compagnie, compagnie) : null)
    ?? ([enReserve?.compagnie, compagnie].some((id) => id !== undefined && compagnieParId(s, id)?.candidats) ? refusDuLieuOccupe(s, compagnie) : null);
}

/** Passe le héros `heroId` de sa réserve à celle de la compagnie `compagnie`, avec sa bourse et ses possessions, qu'il
 *  porte, sans logement (`installerLeMembre`) ; à gages (`options.aGages`), sa première semaine payée d'avance ; refusé
 *  par `refusDeTransfererLeReserviste`, puis, du groupe à une autre, par elle (`refusDeLaCompagnie`). MyEdO/game#5303 ;
 *  MyEdO/game#5236 ; MyEdO/game#7781 */
export function changerDeCompagnie(get: Get, set: Set, heroId: string, compagnie: IdDeCompagnie, options: OptionsDeRecrutement = {}): void {
  const s = get();
  const place = reserveDuHeros(s, heroId);
  const refus = refusDeTransfererLeReserviste(s, heroId, compagnie, options)
    ?? (place?.compagnie === s.compagnieDuGroupe ? refusDeLaCompagnie(s, compagnie, [place.membre.heros]) : null);
  compositionRefusee(get, set, refus ?? transfererLeReserviste(get, set, heroId, compagnie, false, options));
}

/** Le transfert du héros `heroId` de sa réserve à la compagnie `compagnie` : sa place, le héros tel qu'il y entre et, à
 *  gages, l'avance de sa première semaine (`avanceDesGages`), ou le refus de changer de compagnie
 *  (`refusDeChangerDeCompagnie`), celui de la faction rejointe (`refusDeLAdmission`), puis celui de l'avance. Le héros de la réserve de la compagnie du groupe qui n'était
 *  pas à gages s'y détache sans avance, sa semaine tenue pour payée (`Combatant.gages`) ; rentré à la compagnie d'où
 *  il est détaché, son contrat prend fin, et il n'y rentre pas à gages. La résolution que
 *  `refusDeTransfererLeReserviste` et `transfererLeReserviste` consomment. LDB 75 l.5 ; MyEdO/game#7018 (maison) */
function transfert(
  s: Parameters<typeof refusDeChangerDeCompagnie>[0] & Pick<Jeu, 'gameTime'> & Partial<CatalogueDeLaPartie>, heroId: string, compagnie: IdDeCompagnie, options: OptionsDeRecrutement,
): { place: { compagnie: IdDeCompagnie; membre: MembreDeLaReserve }; heros: Combatant; avance: AvanceDesGages | undefined } | { refus: RaisonDuRefus } {
  const refusDeChanger = refusDeChangerDeCompagnie(s, heroId, compagnie);
  if (refusDeChanger) return { refus: refusDeChanger };
  const place = garanti(reserveDuHeros(s, heroId), heroId, 'héros en réserve');
  const refus = refusDeLAdmission(s, compagnie, place.membre.heros);
  if (refus) return { refus };
  const { gages, ...heros } = place.membre.heros;
  if (compagnie === gages?.detacheDe) return options.aGages ? { refus: { motif: 'retourAGages' } } : { place, heros, avance: undefined };
  if (options.aGages && !gages && place.compagnie === s.compagnieDuGroupe) return { place, heros: { ...heros, gages: { payeeJusqua: semaineCourante(s), detacheDe: place.compagnie, ...(options.promis !== undefined && { promis: options.promis }) } }, avance: undefined };
  const avance = avanceDesGages(s, place.membre.heros, actorStatus(place.membre.heros, catalogueDu(s)), compagnie, options);
  return avance?.refus ? { refus: avance.refus } : { place, heros: place.membre.heros, avance };
}

/** Raison du refus de passer le héros `heroId` de sa réserve à la compagnie `compagnie`, à gages selon `options`
 *  (`transfert`) ; `null` s'il y passe. Verdict UNIQUE de `transfererLeReserviste` et des écrans qui l'offrent.
 *  MyEdO/game#5236 */
export function refusDeTransfererLeReserviste(
  s: Parameters<typeof transfert>[0], heroId: string, compagnie: IdDeCompagnie, options: OptionsDeRecrutement = {},
): RaisonDuRefus | null {
  const resolu = transfert(s, heroId, compagnie, options);
  return 'refus' in resolu ? resolu.refus : null;
}

/** Passe le héros `heroId` de sa réserve à celle de la compagnie `compagnie`, et dit au journal les griefs que ses objets
 *  et ses possessions emportent (`faitsDesGriefs`) ; à gages (`options.aGages`), sa première semaine se paie d'avance par
 *  la compagnie qu'il rejoint (`avanceDesGages`). Rend le refus. LDB 09 l.265 ; MyEdO/game#6501 */
export function transfererLeReserviste(get: Get, set: Set, heroId: string, compagnie: IdDeCompagnie, resterAuLieu: boolean, options: OptionsDeRecrutement = {}): RaisonDuRefus | null {
  const s = get();
  const resolu = transfert(s, heroId, compagnie, options);
  if ('refus' in resolu) return resolu.refus;
  const { place, heros, avance } = resolu;
  const membre = resterAuLieu ? { ...place.membre, heros } : { heros, lieu: null };
  const sans = avecLaReserve(s.compagnies, place.compagnie, (r) => r.filter((m) => m.heros.id !== heroId));
  set({ compagnies: avecLaReserve(sans, compagnie, (r) => [...r, membre]) });
  nommerALaFondation(get, set, heroId);
  const griefs = faitsDesGriefs(s, get());
  if (griefs.length) get().ecrireAuJournal(griefs);
  if (avance) payerLAvanceDesGages(get, set, heros, avance);
  return null;
}

/** Remplace ATOMIQUEMENT le héros `heroId` par celui que le noyau bâtit de `heros` (`herosDeLEngagement`) à SA position dans `party` (substitution en
 *  place → préserve l'index/ordre) et à SON rang (`net.rangs`) ; refusé par `refusDeComposerLeHeros`, la possession
 *  passe du siège qui décide (`decidingSeat`, qui possède `heroId`) au remplaçant (l'ancien id est libéré).
 *  Un autre héros porte la Bourse du remplacé, sauf celle d'un franc-tireur ou de qui tient la sienne (`tientSaBourse`), et l'argent de sa propre dotation ; un id déjà placé est refusé et dit
 *  (`refusDejaPlace`), comme un remplaçant que la faction n'admet pas (`refusDeLAdmission`). Le même héros, édité en place par la création, se refuse en partie
 *  (`refusDeLEntreeDeLEngagement`) ; il porte la Richesse de départ (`richesseDeLEngagement`) et l'Entreprise de départ de
 *  son brouillon, et garde son id, son rang, son siège et son patron. LDB 06 l.258 ; ADE3 06 l.20 ; #6079
 *  Les biens du remplaçant tiennent les établissements que la carte leur
 *  réserve (`poserLesBiensDuHeros`, MyEdO/game#5484), son Entreprise de départ posée (`poserLEntrepriseDeDepart`,
 *  MyEdO/game#5481), puis il joue les dés de ses dotations (`ouvrirLesDesDeLEngage`). Rend `true` s'il est remplacé. */
export function remplacerLeHeros(get: Get, set: Set, heroId: string, heros: RemplacantEngage): boolean {
  // Tout refus se juge AVANT de bâtir : un geste refusé ne consomme aucun id (#2907).
  const verdict = verdictDEngagement(get(), heros);
  if (compositionRefusee(get, set, refusDeRenvoyer(get(), heroId))) return false;
  if ('refus' in verdict) {
    refuserGesteDuSiege(get, set, verdict.refus);
    return false;
  }
  const s = get();
  const idx = s.party.findIndex((h) => h.id === heroId);
  if (idx < 0) return false;                                              // l'ancien n'est plus là
  const sortant = s.party[idx];
  const memeHeros = verdict.id === heroId;
  const refus = memeHeros ? refusDeLEntreeDeLEngagement(s, { heroId }) : refusDejaPlace(s, verdict.id);
  if (compositionRefusee(get, set, refus ?? refusDeLAdmission(s, s.compagnieDuGroupe, { species: verdict.espece, creatureId: verdict.creature }, heroId))) return false;
  const engage = herosDeLEngagement(heros, s.forgerUnId, s.catalogue);
  const richesse = memeHeros ? richesseDeLEngagement(heros, s.catalogue) : francTireur(sortant, s.catalogue) || tientSaBourse(s, sortant) ? fromBrass(0) : bourseOf(sortant);
  const bati = withBourseMoney(engage, 'monnaie' in richesse ? bourseOf(engage) : add(bourseOf(engage), richesse), s.forgerUnId, s.catalogue);
  const patron = memeHeros ? sortant.patron : undefined;
  const { heros: remplace, succession } = memeHeros
    ? { heros: { ...bati, patron }, succession: s.succession }
    : reprendreLeHeros(inscrireLeRetrait(s.succession, sortant), bati);
  const seat = decidingSeat(s);
  const ownership = { ...s.net.ownership };
  delete ownership[heroId];
  if (patron === undefined) ownership[remplace.id] = seat;
  const rangs = rangsDuGroupe(s);
  const rang = rangs[heroId];
  delete rangs[heroId];
  rangs[remplace.id] = rang;
  const premierJeu = !memeHeros && s.campaignSceneId !== null
    ? premierJeuDuHeros({ ...s, succession }, remplace, seat)
    : null;
  set({
    succession,
    ...premierJeu?.etat,
    party: s.party.map((h, i) => i === idx ? premierJeu?.heros ?? remplace : h),
    net: { ...(premierJeu?.etat.net ?? s.net), ownership, rangs },
  });
  poserLesBiensDuHeros(get, set, remplace);
  poserLesContactsDeDepart(get, set, remplace.id);
  poserLEntrepriseDeDepart(get, set, remplace);
  ouvrirLesDesDeLEngage(get, set, remplace, [...possessionsDeLEngagement(heros, s.catalogue), ...('monnaie' in richesse ? [richesse] : [])]);
  if ('pretire' in heros) offrirUnSecret(get, set, remplace, heros.pretire);
  if ('brouillon' in heros) ouvrirLesMutationsDeNaissance(get, set, remplace.id);
  return true;
}

/** Raison du refus de lier le héros `heroId` au patron `patronId` (`null` : l'en délier) : composition close, héros ou
 *  patron qui n'est pas placé (`placeDuHeros`), le héros lui-même, un patron mort, qui a lui-même un patron ou est un franc-tireur (`francTireur`), ou un héros qui a
 *  des Hommes de main (`hommesDeMainDe`), un patron d'une autre compagnie (`compagnieDeLaPlace`) ou d'un autre siège
 *  (`siegeDuHeros`), un héros mort qu'on lierait, un lien inchangé ; `null` s'il se lie. Verdict UNIQUE de
 *  `affecterAuPatron`. LDB 75 l.11, CRB 101 l.17 */
export function refusDAffecterAuPatron(s: Pick<Jeu, 'battle' | 'net' | 'party' | 'compagnies' | 'detenus' | 'compagnieDuGroupe'> & Partial<CatalogueDeLaPartie>, heroId: string, patronId: string | null): RaisonDuRefus | null {
  const place = placeDuHeros(s, heroId);
  if (!place) return refusComposition(s) ?? { motif: 'horsDesPlaces' };
  const { heros } = place;
  if (patronId === null) return refusComposition(s) ?? (heros.patron === undefined ? { motif: 'sansPatron' } : null);
  const duPatron = placeDuHeros(s, patronId);
  return refusComposition(s)
    ?? (duPatron ? null : { motif: 'horsDesPlaces' })
    ?? (patronId === heroId ? { motif: 'soiMeme' } : null)
    ?? (heros.patron === patronId ? { motif: 'dejaCePatron' } : null)
    ?? (duPatron!.heros.dead ? { motif: 'patronMort' } : null)
    ?? (duPatron!.heros.patron !== undefined ? { motif: 'patronLie' } : null)
    ?? (francTireur(duPatron!.heros, catalogueDu(s)) ? { motif: 'patronFrancTireur' } : null)
    ?? (hommesDeMainDe(s, heroId).length ? { motif: 'aDesHommesDeMain' } : null)
    ?? (compagnieDeLaPlace(s, duPatron!) !== compagnieDeLaPlace(s, place) ? { motif: 'autreCompagnie' } : null)
    ?? (siegeDuHeros(s.net, duPatron!.heros) !== siegeDuHeros(s.net, heros) ? { motif: 'autreSiege' } : null)
    ?? (heros.dead ? { motif: 'hommeDeMainMort' } : null);
}

/** Lie le héros `heroId` au patron `patronId` dont il devient l'Homme de main, ou l'en délie (`null`) ; refusé par
 *  `refusDAffecterAuPatron`. Le siège du patron le tient (`siegeDuHeros`) : le lier retire son siège propre
 *  (`net.ownership`), l'en délier lui rend celui de son patron. LDB 75 l.11, CRB 101 l.17 */
export function affecterAuPatron(get: Get, set: Set, heroId: string, patronId: string | null): void {
  if (compositionRefusee(get, set, refusDAffecterAuPatron(get(), heroId, patronId))) return;
  const s = get();
  const heros = garanti(placeDuHeros(s, heroId), heroId, 'héros placé').heros;
  const ownership = { ...s.net.ownership };
  if (patronId === null) ownership[heroId] = siegeDuHeros(s.net, heros);
  else delete ownership[heroId];
  set({
    ...ecrireActeur(s, heroId, ({ patron: _ancien, ...h }) => (patronId === null ? h : { ...h, patron: patronId })),
    net: { ...s.net, ownership },
  });
}

export function creerActionsDuGroupe(get: Get, set: Set) {
  return {
    recruterLeHeros: (heros, compagnie, options) => recruterLeHeros(get, set, heros, compagnie, options),
    renvoyerLeHeros: (heroId) => renvoyerLeHeros(get, set, heroId),
    creerLaCompagnie: (label, profil, o) => creerLaCompagnie(get, set, label, profil, o),
    changerDeCompagnie: (herosPlaceId, compagnie, options) => changerDeCompagnie(get, set, herosPlaceId, compagnie, options),
    affecterAuPatron: (herosPlaceId, patronId) => affecterAuPatron(get, set, herosPlaceId, patronId),
    engagerLeHeros: (heroId) => engagerLeHeros(get, set, heroId),
    mettreEnReserve: (heroId) => mettreEnReserve(get, set, heroId),
    installerLeMembre: (membreId, logement) => installerLeMembre(get, set, membreId, logement),
    remplacerLeHeros: (heroId, heros) => remplacerLeHeros(get, set, heroId, heros),
    equiperLObjet: (uid, porte) => equiperLObjet(get, set, uid, porte),
    rangerLObjet: (uid, containerUid) => rangerLObjet(get, set, uid, containerUid),
    verserLaDose: (uid, doseUid) => verserLaDose(get, set, uid, doseUid),
    creerLaPanoplie: (heroId) => creerLaPanoplie(get, set, heroId),
    supprimerLaPanoplie: (heroId, id) => supprimerLaPanoplie(get, set, heroId, id),
    garnirLaPanoplie: (heroId, id, slot, uid) => garnirLaPanoplie(get, set, heroId, id, slot, uid),
    transmettreLObjet: (uid, destinataireId, unites) => transmettreLObjet(get, set, uid, destinataireId, unites),
    poserLObjet: (uid, unites) => poserLObjet(get, set, uid, unites),
    poserLApparence: (uid, apparence) => poserLApparence(get, set, uid, apparence),
    poserLeRangement: (uid, emplacement) => poserLeRangement(get, set, uid, emplacement),
    acheterLaCaracteristique: (heroId, char) => acheterLaCaracteristique(get, set, heroId, char),
    acheterLaCompetence: (heroId, skill) => acheterLaCompetence(get, set, heroId, skill),
    acheterLeTalent: (heroId, talent) => acheterLeTalent(get, set, heroId, talent),
    acheterLeTrait: (acheteurId, trait) => acheterLeTrait(get, set, acheteurId, trait),
    donnerDesPx: (possessionUid, montant) => donnerDesPx(get, set, possessionUid, montant),
    designerLeCreneau: (heroId, slotKey, option) => designerLeCreneau(get, set, heroId, slotKey, option),
    quitterLeTalent: (heroId, talent) => void jouerAchatDeProgression(get, set, { verbe: 'quitterLeTalent', args: [heroId, talent] }),
    entrainerLaMainSecondaire: (heroId) => void jouerAchatDeProgression(get, set, { verbe: 'entrainerLaMainSecondaire', args: [heroId] }),
    acheterLeSort: (heroId, sort) => void jouerAchatDeProgression(get, set, { verbe: 'acheterLeSort', args: [heroId, sort] }),
    apprendreLeProdige: (heroId, prodige) => void jouerAchatDeProgression(get, set, { verbe: 'apprendreLeProdige', args: [heroId, prodige] }),
    acheterLaComposante: (heroId, spellId) => acheterLaComposante(get, set, heroId, spellId),
    nourrirLObjet: (uid, nourrir) => nourrirLObjet(get, set, uid, nourrir),
    libererLOccupant: (uid) => libererLOccupant(get, set, uid),
    designerLObjet: (uid, designe) => designerLObjet(get, set, uid, designe),
    ecrireLHistorique: (heroId, patch) => ecrireLHistorique(get, set, heroId, patch),
    tirerLaDestinee: (heroId) => tirerLaDestinee(get, set, heroId),
    tirerSurLaFiche: (heroId, generateur, avec) => tirerSurLaFiche(get, set, heroId, generateur, avec),
    fixerLaDestinee: (heroId, texteAttendu, accord) => fixerLaDestinee(get, set, heroId, texteAttendu, accord),
    entrainerLaProthese: (uid) => entrainerLaProthese(get, set, uid),
    changerDeCarriere: (heroId, newCareer, newLevel, alternatif) => changerDeCarriere(get, set, heroId, newCareer, newLevel, alternatif),
    changerDeCarriereParActivite: (heroId, newCareer, newLevel) => changerDeCarriereParActivite(get, set, heroId, newCareer, newLevel),
    fixerLeGroupe: (p) => {
      const { compagnies, compagnieDuGroupe, catalogue } = get();
      const sienne = garanti(compagnieParId({ compagnies }, compagnieDuGroupe), compagnieDuGroupe, 'compagnie du groupe');
      if (compositionRefusee(get, set, refusDeLaBande(sienne.faction, [...p, ...herosDeLaReserve(sienne)], catalogue))) return;
      get().marquerLesIdsPortes(p);
      const s = get();
      const party = p.map((porteur) => porteurALEquipementEffectif(porteur, s.catalogue));
      const groupe = s.campaignSceneId !== null ? premierJeuDuGroupe(s, party) : { party };
      set({ ...groupe, tailleDuGroupe: Math.max(s.tailleDuGroupe, p.length) });
    },
    // Longues Séances de Jeu (LDB 17 l.47) : réutilise l'Effet `restoreFortune` (NE DUPLIQUE PAS la
    // logique — même case que le début de session, qui appelle `engine/fortune.restoreFortune`).
    // Corps de BLOC, retour CONSOMMÉ (#1508) : une flèche à corps expression typée `() => void` avale le
    // signal en silence. `restoreFortune` est une donnée LITTÉRALE sans canal de dés — d'où le fail-fast.
    restaurerLaFortune: () => { nePeutPasDifferer(applyEffects(get, set, [{ type: 'restoreFortune' }]), 'partyFlow.restaurerLaFortune'); },
  } satisfies FabriqueDuNoyau;
}
