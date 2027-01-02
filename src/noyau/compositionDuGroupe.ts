/** La composition du groupe : engager, renvoyer, échanger. */
import { runFlow } from './effets/effets';
import { jouerFlowEntier } from './effets/marche';
import { dataLabel } from '../data/schemas/dataLabel';
import { runCombatFlow } from './combat/triggeredTest';
import { visePersonneChoisie } from './personneChoisie';
import { offrirUnSecret, SECRET_DU_PRETIRE, volerUnCompagnon } from './secretsDuPretire';
import { gardienDuBateau } from './bateauDuVoyage';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { type EntreeDuJournal } from '../engine/journal';
import { type RaisonDuRefus } from '../engine/raisonsDuRefus';
import { Combatant } from '../engine/types';
import { actorStatus, statutTenu } from '../engine/social';
import { catalogueDu } from '../engine/catalogueDu';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { essaiDArmureSchema } from '../data/schemas/grammaire/valeurs/armure';
import { inventaireDesDotations } from '../engine/items/armesDuPorteur';
import { contexteDeNaissanceDObjet } from '../engine/items/naissance';
import { objetTenu } from '../engine/items/gabarit';
import { resoudreLesDotations } from '../engine/items/dotations';
import { essaiPour, quitterSonPorteur } from '../engine/items/charge';
import { profilDeLaBete, traitsDeDressage, estLieeAuMaitre, partageLaVie, sansLeLienDeVie, type Possession } from '../engine/possession';
import { resolveCarrier, ecrireLesPorteurs, patchDeLaRemise } from './monde/carrier';
import { faitsDesGriefs } from './griefs';
import { refuserGesteDuSiege } from './refusVisible';
import { retirerLesConsentements } from './infraction';
import { carrieresAtteintes } from '../engine/advancement';
import { add, fromBrass, montantAuPct, Money, toBrass, type Status } from '../engine/money';
import { nomAuDeDeLaDotation } from '../data/schemas/catalogue/libelles';
import { levelsForCareer } from '../data/schemas/catalogue/porteurs';
import { t } from '../i18n';
import { decidingSeat, seatSlotsRemaining, withActingSeat } from './netOwnership';
import { ouvrirLesNaissancesPuis } from './naissances';
import { bandesDesJoueurs, rangDAjout, rangsDuGroupe, seatOwns, siegeDuHeros } from './sieges';
import { ecrireActeur } from './monde/combatants';
import { releaseSeat } from './monde/seating';
import type { Scene } from './monde/scene';
import { persisterLeHeros } from './plateforme';
import { creditBourse, patchDuCredit, perHead, soloPayer, totalDesBourses, payerLesGagesDuHeros, refusDesGages } from './bourseFlow';
import {
  contratDe,
  francTireur,
  semaineCourante,
  sansSesGages,
  mutationsDuPlan,
  rationDe,
} from '../engine/gages';
import { refusDeLaBande } from '../engine/factions';
import { entreeDeFait, faitDeGages, type CauseDuDepart, faitDeConnaissance } from '../engine/faits';
import { ensureBourse, bourseOf, withBourseMoney } from '../engine/bourse';
import type { FabriqueDId } from '../engine/fabriqueDId';
import type { PorteeDeCotisation } from '../data/schemas/grammaire/mecanique/valeursDOp';
import { patchAvecIdsNeufs } from './idsDuMonde';
import type { Get, Set, SetDesClesReservees } from './flowTypes';
import { surfaceTientLaMain, type ArbiterState } from './modalArbiter';
import { purposeDeLaCascadeEnCours } from './sequenceOuverte';
import { pushStep } from './cascade';
import { choiceStep, idDansLaSequence, openSequence } from './rollSeam';
import { dieStep } from './etapesSansTest';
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
import { type Jeu } from './etat';
import { type MembreDeLaReserve } from './etatDesCompagnies';
import { ouvrirLaMutationDEntreeDeNiveau } from './corruptionFlow';
import { desDeLaGrappe } from './effets/ops';
import { jaugesALaBascule } from './jaugesDeCampagne';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { IdDeCompagnie, IdDeProfil } from './designations';
import {
  avecLaCompagnie,
  avecLaReserve,
  compagnieDeLaPlace,
  compagnieParId,
  drapeauxALaBascule,
  effectifDeLaCompagnie,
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
import { nommerALEngagement, porteursDuPot, tientSaBourse } from './lieutenants';
import { refusDeLaCompagnie } from './besoinsDeCompagnie';
import { seedStartingPossessions } from './possessionsFlow';
import { poserLEntrepriseDeDepart, poserLesBiensDuHeros } from './tenueFlow';
import { poserLesContactsDeDepart } from './contacts';
import { idDeRosterDuMembre } from './persistance/roster';
import { SORTIES_DEFINITIVES, etatDuHerosRetire, premierJeuDuHeros, reprendreLeHeros, inscrireLeRetrait } from './succession';
import { garanti } from '../lib/garanti';
import { GENRE_DU_HEROS } from '../lib/idDeHerosDuRoster';
import { followsCharacterRules } from '../engine/relations';
import { nomDe } from '../engine/nom';
import { subirUnConge, tirerLaConscienceDuMembre } from './conscience';
import { nouerLeCompagnon } from './caractereDesCompagnons';
import { remettreLesBiens } from './biensDEntreprise';
import {
  mettreEnUsage,
  tablesDEssayage,
} from './progressionDuHeros';
import { ESSAYAGE, DOTATION_DE_L_ENGAGE, ALLIE_PERDU } from './genresDuGroupe';

/** Couture de la composition du groupe (ajout, retrait, remplacement, intentions coop comprises) : en
 *  combat, le groupe est la file de combat, et `finalizeBattle` y reporte chaque combattant
 *  (`REPORT_DE_COMBATTANT`, #2312) — la composition ne change pas. Dit le refus, rend `true` s'il tombe. */
export function compositionRefusee(get: Get, set: Set, refus: RaisonDuRefus | null = refusComposition(get())): boolean {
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
 *  (`apercuDeLEngagement`), ou le refus de l'entrée, celui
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
  const { items, planDeCarriere, mutations }: Partial<Combatant> = options.aGages ? apercuDeLEngagement(heros, { catalogue: cat, prochainId: 0 }) : {};
  const avance = avanceDesGages(s, { creatureId: creature, items, planDeCarriere, mutations }, statutTenu(carriereDeLEngagement(heros, cat), cat), compagnieDeLEntree(s, entree), options);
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
  nommerALEngagement(get, set, recrute.id);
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
const verserLaRichesse = (get: Get, set: Set, heros: Combatant, montant: Money): EntreeDuJournal[] =>
  creditBourse(get, set, heros.id, montant, { libelle: t('pf.richesseDeDepart') });

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = [ESSAYAGE, DOTATION_DE_L_ENGAGE, ALLIE_PERDU, SECRET_DU_PRETIRE] as const;

/** Les jets de la dotation `ref`, dans l'ordre où `resoudreLesDotations` les lit : une somme se jette dé par dé, comme la
 *  bourse de la création (`facesDeLaBourse`), un nombre d'objets d'un seul jet ; aucun d'une dotation fixe. LDB 06 l.258-264 */
function jetsDeLaDotation(ref: TrappingRef): DiceSpec[] {
  const des: DiceSpec[] = [];
  resoudreLesDotations([ref], (de) => des.push(de));
  return des.flatMap(({ n, sides }) => (estDotationDArgent(ref) ? Array.from({ length: n }, () => ({ n: 1, sides })) : [{ n, sides }]));
}

/** Donne à `heros` la dotation `ref`, ses jets tombés à `faces` (`jetsDeLaDotation`) : ses objets, nés pour lui
 *  (`patchDeLaRemise`), ou sa somme versée (`verserLaRichesse`), prise à un compagnon si `volee` (`volerUnCompagnon`), dont il rend les faits. LDB 06 l.236, l.258 */
function donnerLaDotation(get: Get, set: Set, heros: Combatant, ref: TrappingRef, faces: readonly number[], volee = false): EntreeDuJournal[] {
  const { catalogue: cat, forgerUnId } = get();
  const restantes = [...faces];
  const { objets, sommes } = resoudreLesDotations([ref], (de) =>
    totalDuDe(de, restantes.splice(0, estDotationDArgent(ref) ? de.n : 1).reduce((a, f) => a + f, 0)));
  const { patch, faits } = patchDeLaRemise(get(), objets.length
    ? { [heros.id]: inventaireDesDotations(objets, forgerUnId, contexteDeNaissanceDObjet(heros, cat), undefined, cat, heros) } : {}, undefined, cat);
  set(patch);
  return [...faits, ...sommes.flatMap((montant) => [...(volee ? volerUnCompagnon(get, set, heros, montant) : []), ...verserLaRichesse(get, set, heros, montant)])];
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
 *  carrière qui la déclare (`ouvrirLaMutationDEntreeDeNiveau`), aucun quand il est né avec une de celles de son plan (`mutationsDuPlan`). EDOC 095 l.13 ; MSRC 60 l.29 */
function ouvrirLesMutationsDeNaissance(get: Get, set: Set, heroId: string): void {
  const hero = membreParId(get(), heroId);
  const cat = get().catalogue;
  if (!hero || mutationsDuPlan(hero, cat).length) return;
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
  return { montant, recu: francTireur(heros, catalogueDu(s)) ? montant : rationDe(heros, catalogueDu(s)) ? fromBrass(0) : semaine, ...(promis !== undefined && { promis }), compagnie, refus: refusDesGages(s, compagnie, heros.id, montant) };
}

/** Met `heros` à gages, sa semaine payée, puis lui paie l'avance `avance` par la compagnie qui le paie (`payerLesGagesDuHeros`), où il tient
 *  sa bourse (`tientSaBourse`) ; à son premier emploi, sa Conscience professionnelle se tire (`tirerLaConscienceDuMembre`) et son caractère se noue à la compagnie (`nouerLeCompagnon`).
 *  LDB 75 l.5 ; AA 74 l.190 ; MyEdO/game#5222 ; MyEdO/game#7018 */
function payerLAvanceDesGages(get: Get, set: Set, heros: Combatant, avance: AvanceDesGages): void {
  set((etat) => ecrireActeur(etat, heros.id, (h) => {
    const { dangereuse: _payee, promis: _avant, ...contrat } = h.gages ?? {};
    return { ...h, gages: { ...contrat, payeeJusqua: semaineCourante(etat), ...(avance.promis !== undefined && { promis: avance.promis }) } };
  }));
  get().ecrireAuJournal(garanti(payerLesGagesDuHeros(get, set, avance.compagnie, heros.id, avance.montant, avance.recu), heros.id, 'avance payable (`avanceDesGages`)'));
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
 *  avec lui ; s'il est mort, celle qui lui survit (`partageLaVie`) passe à l'héritier sans ce lien (ADE3 70 l.47 ; VDM 83 l.15 ;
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
 *  son maître (`estLieeAuMaitre`), elle ne survit pas à son départ. PUR. ADE3 22 l.11 ; ADE3 70 l.47 ; AA 70 l.21 */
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
  const credit = doyen && toBrass(total) > 0 ? patchDuCredit(s, idNeuf, allocation, s.catalogue) : undefined;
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

/** Joue la compagnie `compagnie` : le groupe engagé passe en tête de la réserve de la compagnie jouée jusque-là
 *  (`patchDeLaMiseEnReserve`), `compagnie` devient la compagnie du groupe, hors de toute scène (`enSceneDepuis`), chacune
 *  à ses drapeaux (`drapeauxALaBascule`) et à ses jauges de campagne (`jaugesALaBascule`) ; ses réservistes sans logement
 *  s'engagent, dans l'ordre de la réserve, chacun pour son siège, tant que `refusDEngager` les laisse entrer.
 *  MyEdO/game#5474 ; MyEdO/game#7122 ; MyEdO/game#5558 */
export function jouerLaCompagnie(get: Get, set: Set, compagnie: IdDeCompagnie): void {
  const s = get();
  const mise = patchDeLaMiseEnReserve(s, s.party.map((h) => h.id));
  mise.compagnies = avecLaReserve(mise.compagnies, s.compagnieDuGroupe, (r) => r.slice(-s.party.length).concat(r.slice(0, -s.party.length)));
  const drapeaux = drapeauxALaBascule({ ...s, ...mise }, compagnie);
  set({ ...mise, ...drapeaux, ...jaugesALaBascule({ ...s, ...drapeaux }, compagnie, s.catalogue), compagnieDuGroupe: compagnie, enSceneDepuis: null });
  for (const { heros, lieu } of garanti(compagnieParId(get(), compagnie), compagnie, 'compagnie jouée').reserve) {
    if (lieu === null) withActingSeat(siegeDuHeros(get().net, heros), () => { if (refusDEngager(get(), heros.id) === null) engagerLeHeros(get, set, heros.id); });
  }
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
  nommerALEngagement(get, set, heroId);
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

