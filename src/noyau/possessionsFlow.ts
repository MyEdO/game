/**
 * Registre des POSSESSIONS (#615, SOCLE POSSESSIONS T1-c1) — plomberie pure `(get, set)`, même
 * patron que `merchantFlow`/`bourseFlow`. Le registre
 * `Jeu.possessions` est le SEUL foyer d'existence des possessions (bêtes/serviteurs/véhicules/
 * navires/engins) : aucun mirroir, aucune copie par kind.
 */
import { hoteDe, membreParId, possessionLaOuEstLeGroupe, positionDuGroupe } from './compagnies';
import { dotationsEchangeables } from '../data/schemas/catalogue/echanges';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { ligneDuHeros } from '../data/schemas/catalogue/porteurs';
import { dataLabel } from '../data/schemas/dataLabel';
import type { Possession, PossessionLocation, PossessionInput } from '../engine/possession';
import type { TrappingRef } from '../data/schemas/grammaire/reference';
import { profilDuPorteur } from '../engine/statblock';
import { findTraitById } from '../data';
import type { CauseDuDeces, Combatant } from '../engine/types';
import { estLieeAuMaitre, estVivante, idDuCatalogue, refusDEmbarquer, possessionLabel, possessionRideable, profilDeLaBete } from '../engine/possession';
import { betesQuiPeuventLePorter, heroCombatMount, tropPetitePourTirer } from '../engine/mountTravel';
import { sequellesDeLaBete } from '../engine/travelTables';
import { accepteUnCavalier } from '../engine/traits/dispatch';
import { possessionGrantsFromRefs } from '../engine/possessionGrants';
import { dotationsDeLaClasse, resolveTrappingChoices } from '../engine/trappingChoices';
import type { Get, Set } from './flowTypes';
import { betesAdmises, betesAttelees, resteSurPlace, vehiculesDeRoute, type VehiculePossede } from './attelage';
import { coquesAQuai, faitsDeCargaison, nomDuNavire, partyLandPossessions } from './carriers';
import type { IdDeCompagnie, IdDePossession } from './designations';
import { lieuDuFret } from './etatsDesLieux';
import { catalogueDu } from '../engine/catalogueDu';
import { cleDeDe, type DemandeDe } from '../engine/faitsDOp';
import { entreeDeDonnee, entreeDeGeste, type EntreeDuJournal, type SourceDuFait } from '../engine/journal';
import { type RaisonDuRefus } from '../engine/raisonsDuRefus';
import { entreeDeFait, faitDePossession, type Applique } from '../engine/faits';
import { hydratePoste } from '../engine/items/postes';
import { garanti } from '../lib/garanti';
import { actorIn, ecrireActeur, ecrireLePorteur, rencontreEngagee } from './monde/combatants';
import { estDotationDObjet } from '../data/schemas/catalogue/objets';
import { lotDeLObjet, patchDuTransfert } from './monde/carrier';
import { tireLaCoque } from '../engine/shipCritical';
import { cocherLaDotation } from '../engine/casesDeCarriere';
import { payerLePrixDuJour } from './journeeEnSelle';
import type { CampaignVessel, Jeu } from './etat';
import { refuserGeste } from './refusVisible';
import { ouvrirLaNaissanceDeLaBete } from './naissances';
import { t } from '../i18n';
import { nomDe } from '../engine/nom';
import { ouvrirLeLot, type ContextesDeLot, type EtatDeLEtal, type RenduDuLot, type TirerAuLot } from './etalLotFlow';
import type { FragmentDeTables } from './tablesPosees';
import type { CatalogueDeLaPartie, FabriqueDuNoyau } from './machinerieDuNoyau';
import type { TexteLibre } from '../data/schemas/grammaire/ref';
import type { GestesDe } from './classesDesActions';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';

/** Sème les Possessions de dotation (`{id, type}` des dotations de Classe et de Carrière, ou de la fiche dont il est né) des héros `heros` : la recrue à son entrée (`recruterLeHeros`, MyEdO/game#6407), le
 *  groupe à la scène lancée (`entreeEnScene.lancerLaScene`) ; celui qui en a déjà une au registre n'en reçoit pas. #617, #618 */
export function seedStartingPossessions(get: Get, set: Set, heros: readonly Combatant[]): void {
  ouvrirLeLot(get, set, { cible: 'dotations', heros: heros.map((h) => h.id) }, t('possession.dotationsDeDepart'));
}

/** Les dotations de Classe et des niveaux atteints de la Carrière du héros `hero`, ses choix résolus ; aucune sans Carrière. #2089 */
function dotationsDeCarriere(hero: Combatant, cat: Catalogue): TrappingRef[] {
  if (!hero.career) return [];
  const niveaux = ligneDuHeros(hero, hero.career, cat).filter((l) => l.niveau <= (hero.careerLevel ?? 1));
  return resolveTrappingChoices(dotationsEchangeables([...dotationsDeLaClasse(hero.career, cat), ...niveaux.flatMap((l) => l.trappings)], hero, cat), hero.choixDeDotation ?? {}, cat).map(({ ref }) => ref);
}

/** Le GÉNÉRATEUR des Possessions de dotation : un dé par dotation dont la Carrière tire le nombre. #663 */
function genererLesDotations(s: EtatDeLEtal, lot: ContextesDeLot['dotations'], tirer: TirerAuLot): RenduDuLot {
  const { possessions, gameTime, catalogue } = s;
  const dotes = lot.heros.flatMap((id) => {
    const hero = membreParId(s, id);
    if (!hero || possessions.some((p) => p.ownerId === hero.id)) return [];
    const refs = hero.porteurDeFiche ? profilDuPorteur(hero.porteurDeFiche, catalogue)?.trappings ?? [] : dotationsDeCarriere(hero, catalogue);
    return [{ id, refs, possessions: possessionGrantsFromRefs(refs, hero.id, (spec, dotee) => tirer({
      id: `${hero.id}:${idDuCatalogue(dotee)}`, label: t('possession.deDeDotation', { dotation: possessionLabel(dotee, catalogue), name: nomDe(hero) }), spec,
    }), gameTime, catalogue) }];
  });
  return { poser: (get, set) => {
    for (const d of dotes) chargerSesBetes(get, set, d.id, d.refs, d.possessions.map((p) => ajouterLaPossession(get, set, p)));
  } };
}

/** Passe du sac du héros `heroId` à la bête que nomme sa `place`, l'une des possessions neuves `uids`, chaque objet des dotations
 *  `refs` rangé sur une bête : la première de ce nom sans objet de dotation. LDB 08 l.1099 */
function chargerSesBetes(get: Get, set: Set, heroId: string, refs: readonly TrappingRef[], uids: readonly string[]): void {
  for (const { id, spec, place } of refs.filter(estDotationDObjet)) {
    if (!place || !('type' in place)) continue;
    const { possessions, catalogue } = get();
    const bete = possessions.find((p) => uids.includes(p.uid) && p.nature === 'bete' && idDuCatalogue(p) === place.id && !p.items.some((i) => i.trappingId === id));
    const sac = membreParId(get(), heroId)?.items ?? [];
    const objet = sac.find((i) => i.trappingId === id && i.spec === spec);
    if (bete && objet) set(patchDuTransfert(get(), [{ de: heroId, vers: bete.uid, lot: lotDeLObjet(sac, objet.uid) }], catalogue, undefined).patch);
  }
}

/** La possession `p` née sous `uid` : un engin y reçoit son exemplaire (`hydratePoste`). MyEdO/game#7464 */
function naitreAuRegistre(p: PossessionInput, uid: string, cat: Catalogue): Possession {
  if (p.nature !== 'engin') return { ...p, uid };
  const { trappingId, ...commun } = p;
  return { ...commun, uid, exemplaire: hydratePoste({ engin: { id: trappingId } }, `${uid}-piece`, cat).item };
}

/** Ajoute `p` au registre (`inscrireLaPossession`) ; une bête ou un serviteur naît (`ouvrirLaNaissanceDeLaBete`). Renvoie l'uid. #7589 */
export function ajouterLaPossession(get: Get, set: Set, p: PossessionInput): string {
  const uid = inscrireLaPossession(get, set, p);
  if (estVivante(p)) ouvrirLaNaissanceDeLaBete(get, set, uid);
  return uid;
}

/** Inscrit `p` au registre sous un `uid` neuf (`forgerUnId`, #2907) et coche la dotation de carrière de son
 *  propriétaire (`cocherLaDotation`), sans faire naître une bête : celle qui naît en Personnage. Renvoie l'uid. CRB 018 l.25 */
export function inscrireLaPossession(get: Get, set: Set, p: PossessionInput): string {
  const etat = get();
  const uid = etat.forgerUnId('pos');
  const full = naitreAuRegistre(p, uid, etat.catalogue);
  set((s) => {
    const proprietaire = actorIn(s, p.ownerId);
    const coche = proprietaire && structuredClone(proprietaire);
    const id = idDuCatalogue(full);
    const acteurs = coche && id && cocherLaDotation(coche, { id }, etat.catalogue) ? ecrireActeur(s, p.ownerId, (c) => ({ ...c, casesDeCarriere: coche.casesDeCarriere })) : {};
    return { possessions: [...s.possessions, full], ...acteurs };
  });
  return uid;
}

/** Renomme l'instance (`label` — affichage pur, doctrine id/label), et la bête engagée dans la rencontre. */
export function renommerLaPossession(get: Get, set: Set, uid: string, label: string): void {
  const { catalogue } = get();
  set((s) => {
    const possessions = s.possessions.map((p) => (p.uid === uid ? { ...p, label } : p));
    const renommee = possessions.find((p) => p.uid === uid);
    return renommee ? { ...ecrireActeur(s, uid, (c) => ({ ...c, label: possessionLabel(renommee, catalogue) })), possessions } : {};
  });
}

/** Geste sur une possession (registre `PossessionsScreen`, hôte texte, invité) : sa localisation, la mise en selle d'une
 *  bête (`monter`, `descendre`, #4804) ou à l'attelage d'un véhicule possédé (`atteler`, `deteler`, #6875), ou l'ordre de la
 *  forcer malgré ses séquelles (`forcer`, `menager`). EDOC 043 l.24, l.32 */
export type GesteDePossession =
  | { kind: 'laisser' }
  | { kind: 'reprendre' }
  | { kind: 'debarquer' }
  | { kind: 'abandonner' }
  | { kind: 'embarquer'; hostUid: string }
  | { kind: 'monter' }
  | { kind: 'descendre' }
  | { kind: 'atteler'; vehiculeUid: string }
  | { kind: 'deteler' }
  | { kind: 'forcer' }
  | { kind: 'menager' };

/** Tranche d'état que lit le verdict : le registre, le groupe (propriétaires), le lieu courant et la rencontre
 *  engagée (`rencontreEngagee`). */
export type EtatDesPossessions = Pick<Jeu, 'party' | 'possessions' | 'compagnies' | 'detenus' | 'compagnieDuGroupe' | 'battle' | 'serieSubie'> & Partial<CatalogueDeLaPartie>;

type Condition<G extends GesteDePossession> = (p: Possession, s: EtatDesPossessions, geste: G) => RaisonDuRefus | null;

/** Règle d'un geste : sa condition propre (forme de la localisation), et l'AUTRE BOUT du déplacement entre
 *  le groupe et une possession — la chose qui revient au groupe (`reprendre`), l'hôte qu'on quitte
 *  (`debarquer`) ou qu'on rejoint (`embarquer`). Cet autre bout doit être là où est le groupe (`refusDAcces`). */
interface RegleDeGeste<G extends GesteDePossession> {
  condition: Condition<G>;
  autreBout?: (p: Possession, s: EtatDesPossessions, geste: G) => Possession | undefined;
}

type EtatDAcces = Pick<EtatDesPossessions, 'party' | 'possessions' | 'compagnies' | 'detenus' | 'compagnieDuGroupe'>;

/** Une règle par geste. */
const REGLES: { [K in GesteDePossession['kind']]: RegleDeGeste<Extract<GesteDePossession, { kind: K }>> } = {
  laisser: {
    condition: (p, s) =>
      p.location.kind !== 'avec-son-proprietaire' ? { motif: 'pasAvecLeGroupe' } : positionDuGroupe(s) === null ? { motif: 'horsDesLieux' } : null,
  },
  reprendre: {
    condition: (p) => {
      if (p.location.kind === 'au-lieu') return p.nature === 'bete' && p.convalescente ? { motif: 'beteConvalescente' } : null;
      return p.location.kind === 'avec-son-proprietaire' ? { motif: 'dejaAvecLeGroupe' } : { motif: 'reprendreEmbarquee' };
    },
    autreBout: (p) => p,
  },
  debarquer: {
    condition: (p) =>
      p.location.kind === 'embarquee' ? null : p.location.kind === 'avec-son-proprietaire' ? { motif: 'dejaAvecLeGroupe' } : { motif: 'pasEmbarquee' },
    autreBout: hoteDe,
  },
  // ADE3 70 l.47 ; VDM 83 l.15 ; MyEdO/game#7465
  abandonner: { condition: (p, s) => (estLieeAuMaitre(p, catalogueDu(s)) && !proprietaire(p, s).dead ? { motif: 'lieeASonMaitre' } : null) },
  embarquer: {
    condition: (p, s, { hostUid }) => {
      if (p.location.kind !== 'avec-son-proprietaire') return { motif: 'pasAvecLeGroupe', geste: 'embarquer' };
      const host = s.possessions.find((h) => h.uid === hostUid && !h.destroyed);
      if (!host) return { motif: 'possessionIntrouvable' };
      return refusDEmbarquer(p, host, s.possessions, catalogueDu(s));
    },
    autreBout: (_p, s, { hostUid }) => s.possessions.find((h) => h.uid === hostUid && !h.destroyed),
  },
  monter: {
    condition: (p, s) => {
      if (rencontreEngagee(s)) return { motif: 'batailleEnCours' };
      if (p.location.kind !== 'avec-son-proprietaire') return { motif: 'pasAvecLeGroupe' };
      if (p.nature !== 'bete' || !possessionRideable(p, catalogueDu(s))) return { motif: 'pasMontable' };
      if (p.atteleeA !== undefined) return { motif: 'dejaAttelee' };
      return accepteUnCavalier(profilDeLaBete(p, catalogueDu(s)), proprietaire(p, s), catalogueDu(s)) ? null : { motif: 'refuseLeCavalier' };
    },
  },
  descendre: {
    condition: (p, s) => {
      if (rencontreEngagee(s)) return { motif: 'batailleEnCours' };
      return heroCombatMount(proprietaire(p, s), s.possessions, catalogueDu(s))?.uid === p.uid ? null : { motif: 'pasMontee' };
    },
  },
  // EDOC 043 l.24, EDOC 044 l.50-68 ; SWC 05 l.161
  atteler: {
    condition: (p, s, { vehiculeUid }) => {
      if (rencontreEngagee(s)) return { motif: 'batailleEnCours' };
      const cat = catalogueDu(s);
      const refus = refusDeTirer(p, s, cat);
      if (refus) return refus;
      const vehicule = s.possessions.find((v) => v.uid === vehiculeUid && !v.destroyed);
      if (!vehicule) return { motif: 'possessionIntrouvable' };
      const demandees = vehicule.nature === 'vehicule' ? betesAdmises(s, vehicule, cat) : undefined;
      const nom = dataLabel(possessionLabel(vehicule, cat));
      if (!demandees) return { motif: 'vehiculeSansAttelage', vehicule: nom };
      if (!vehiculesDeRoute(s, cat).some((v) => v.uid === vehiculeUid)) return { motif: 'possessionAilleurs', chose: nom };
      return betesAttelees(s, vehiculeUid).length < demandees.max ? null : { motif: 'attelageAuComplet', vehicule: nom, max: demandees.max };
    },
  },
  deteler: {
    condition: (p, s) => {
      if (rencontreEngagee(s)) return { motif: 'batailleEnCours' };
      return p.nature === 'bete' && p.atteleeA !== undefined ? null : { motif: 'pasAttelee' };
    },
  },
  forcer: {
    condition: (p, s) => {
      if (rencontreEngagee(s)) return { motif: 'batailleEnCours' };
      if (p.location.kind !== 'avec-son-proprietaire') return { motif: 'pasAvecLeGroupe' };
      if (p.nature !== 'bete' || !sequellesDeLaBete(p, catalogueDu(s)).some((i) => i.mount?.siForcee)) return { motif: 'rienAForcer' };
      return p.forcage?.ordre ? { motif: 'dejaForcee' } : null;
    },
  },
  menager: {
    condition: (p, s) => {
      if (rencontreEngagee(s)) return { motif: 'batailleEnCours' };
      return p.nature === 'bete' && p.forcage?.ordre ? null : { motif: 'pasForcee' };
    },
  },
};

/** Ce qui empêche `p` de se mettre à l'attelage d'aucun véhicule : elle n'est pas avec le groupe, n'est pas une bête en état de tirer, est
 *  trop petite, déjà attelée ou montée. EDOC 043 l.24, EDOC 044 l.50-68 */
function refusDeTirer(p: Possession, s: EtatDesPossessions, cat: Catalogue): RaisonDuRefus | null {
  if (p.location.kind !== 'avec-son-proprietaire') return { motif: 'pasAvecLeGroupe' };
  if (p.nature !== 'bete' || !possessionRideable(p, cat)) return { motif: 'pasAttelable' };
  if (tropPetitePourTirer(p, cat)) return { motif: 'tropPetitePourTirer' };
  if (p.atteleeA !== undefined || tireLaCoque({ station: p.corps?.station }, cat)) return { motif: 'dejaAttelee' };
  return heroCombatMount(proprietaire(p, s), s.possessions, cat)?.uid === p.uid ? { motif: 'beteEnSelle' } : null;
}

/** Le héros propriétaire de `p`, que `refusDeDetention` a trouvé au groupe. */
const proprietaire = (p: Possession, s: EtatDesPossessions): Combatant => s.party.find((h) => h.id === p.ownerId)!;

/** La possession `chose` est-elle là où est le groupe (`possessionLaOuEstLeGroupe`) ? `null` = oui ; sinon la raison,
 *  dite au bout de sa chaîne d'hôtes. Condition PARTAGÉE de tout geste qui déplace une possession entre le groupe et un
 *  autre endroit. */
export function refusDAcces(s: EtatDAcces, chose: Possession | undefined, vus: ReadonlySet<string> = new Set(), cat: Catalogue = catalogueDuProcessus()): RaisonDuRefus | null {
  if (!chose) return { motif: 'possessionIntrouvable' };
  if (possessionLaOuEstLeGroupe(s, chose)) return null;
  if (chose.location.kind === 'embarquee' && !vus.has(chose.uid)) {
    const hote = hoteDe(chose, s);
    return hote ? refusDAcces(s, hote, new Set([...vus, chose.uid]), cat) : { motif: 'possessionIntrouvable' };
  }
  return { motif: 'possessionAilleurs', chose: dataLabel(possessionLabel(chose, cat)) };
}

/** Refus d'un geste de localisation sur la possession `uid` : la raison affichée, ou `null`. Verdict
 *  UNIQUE des gestes ci-dessous et du registre `PossessionsScreen`. */
export function refusGestePossession(s: EtatDesPossessions, uid: string, geste: GesteDePossession): RaisonDuRefus | null {
  const p = s.possessions.find((x) => x.uid === uid);
  const regle = REGLES[geste.kind] as RegleDeGeste<GesteDePossession>;
  return refusDeDetention(s, p)
    ?? regle.condition(p!, s, geste)
    ?? (regle.autreBout ? refusDAcces(s, regle.autreBout(p!, s, geste), undefined, catalogueDu(s)) : null);
}

/** Refus commun à tout geste : la possession existe, n'est pas abandonnée, et appartient au groupe. */
export function refusDeDetention(s: EtatDesPossessions, p: Possession | undefined): RaisonDuRefus | null {
  if (!p) return { motif: 'possessionIntrouvable' };
  if (p.destroyed) return { motif: p.nature === 'bete' && p.corps?.dead ? 'beteMorte' : 'dejaAbandonnee' };
  return s.party.some((h) => h.id === p.ownerId) ? null : { motif: 'possessionHorsDuGroupe' };
}

/** Navires qui accueillent `uid` MAINTENANT (le joueur CHOISIT sa cale), et la raison quand il n'y en a
 *  aucun. */
export function ciblesDEmbarquement(s: EtatDesPossessions, uid: string): { cibles: Possession[]; refus: RaisonDuRefus | null } {
  const navires = s.possessions.filter((h) => h.nature === 'navire' && !h.destroyed && refusDAcces(s, h, undefined, catalogueDu(s)) == null);
  const cibles = navires.filter((h) => refusGestePossession(s, uid, { kind: 'embarquer', hostUid: h.uid }) == null);
  if (cibles.length) return { cibles, refus: null };
  const p = s.possessions.find((x) => x.uid === uid);
  const refus = refusDeDetention(s, p)
    ?? (p!.location.kind !== 'avec-son-proprietaire' ? { motif: 'pasAvecLeGroupe', geste: 'embarquer' } : navires.length === 0 ? { motif: 'aucunNavire' } : { motif: 'calesPleines' });
  return { cibles, refus };
}

/** Les véhicules du groupe où la bête `uid` s'attelle MAINTENANT, et la raison quand il n'y en a aucun. */
export function ciblesDAttelage(s: EtatDesPossessions, uid: string): { cibles: Possession[]; refus: RaisonDuRefus | null } {
  const cat = catalogueDu(s);
  const atteles = vehiculesDeRoute(s, cat).filter((v) => betesAdmises(s, v, cat));
  const refus = atteles.map((v) => refusGestePossession(s, uid, { kind: 'atteler', vehiculeUid: v.uid }));
  const cibles = atteles.filter((_, i) => refus[i] === null);
  if (cibles.length) return { cibles, refus: null };
  const p = s.possessions.find((x) => x.uid === uid);
  return { cibles, refus: refus[0] ?? refusDeDetention(s, p) ?? refusDeTirer(p!, s, cat) ?? { motif: 'aucunVehiculeAAtteler' } };
}

/** Réécriture de chaque possession du registre, dérivée de l'état du geste accepté. */
type Patch = (s: EtatDesPossessions) => (p: Possession) => Possession;

/** Applique `geste` s'il n'est pas refusé — sinon le refus se DIT (`refuserGeste`) ; rend s'il s'est appliqué. */
function gesteDePossession(get: Get, set: Set, uid: string, geste: GesteDePossession, patch: Patch): boolean {
  const refus = refusGestePossession(get(), uid, geste);
  if (refus) {
    refuserGeste(get, set, refus);
    return false;
  }
  const ecrire = patch(get());
  set((s) => ({ possessions: s.possessions.map(ecrire) }));
  return true;
}

/** `p` dételée, si elle l'était. */
function sansAttelage(p: Possession): Possession {
  if (p.nature !== 'bete' || p.atteleeA === undefined) return p;
  const { atteleeA: _retire, ...reste } = p;
  return reste;
}

/** `p` dételée quand la possession `uid`, elle ou le véhicule qu'elle tire, change de lieu ou se perd. */
const sansSonAttelage = (p: Possession, uid: string): Possession =>
  (p.uid === uid || (p.nature === 'bete' && p.atteleeA === uid) ? sansAttelage(p) : p);

/** Patch qui pose `location` sur la possession `uid`, et la dételle. */
const deplacer = (uid: string, location: (s: EtatDesPossessions) => PossessionLocation): Patch => (s) => {
  const l = location(s);
  return (p) => (p.uid === uid ? { ...sansSonAttelage(p, uid), location: l } : sansSonAttelage(p, uid));
};

/** Dépose la possession au lieu courant du groupe (auberge, écurie…). */
export function remiserLaPossession(get: Get, set: Set, uid: string): void {
  gesteDePossession(get, set, uid, { kind: 'laisser' }, deplacer(uid, (s) => ({ kind: 'au-lieu', ref: { lieu: positionDuGroupe(s)!.lieu } })));
}

/** Le groupe part par la route : ses véhicules cassés que rien ne remorque restent au lieu qu'il quitte. EDOC 044 l.93, EDOC 047 l.34 ; EW 19 l.139 */
export function laisserLesVehiculesCasses(get: Get, set: Set): void {
  const casses = partyLandPossessions(get()).filter((p): p is VehiculePossede => p.nature === 'vehicule' && resteSurPlace(get(), p, get().catalogue));
  for (const p of casses) {
    remiserLaPossession(get, set, p.uid);
    get().ecrireAuJournal([entreeDeGeste(null, { verbe: 'laisserLeVehicule', vehicule: { id: p.uid, nom: dataLabel(possessionLabel(p, get().catalogue)) } })]);
  }
}

/** Reprend une possession déposée — elle suit de nouveau son propriétaire. */
export function recupererLaPossession(get: Get, set: Set, uid: string): void {
  gesteDePossession(get, set, uid, { kind: 'reprendre' }, deplacer(uid, () => ({ kind: 'avec-son-proprietaire' })));
}

/** Embarque la possession sur un hôte (navire — `hostUid` d'une autre possession du registre) : nature ET
 *  capacité libre (`refusDEmbarquer`), hôte avec le groupe. */
export function embarquer(get: Get, set: Set, uid: string, hostUid: string): void {
  gesteDePossession(get, set, uid, { kind: 'embarquer', hostUid }, deplacer(uid, () => ({ kind: 'embarquee', hostUid })));
}

/** Débarque — la possession suit de nouveau son propriétaire. */
export function debarquer(get: Get, set: Set, uid: string): void {
  gesteDePossession(get, set, uid, { kind: 'debarquer' }, deplacer(uid, () => ({ kind: 'avec-son-proprietaire' })));
}

/** Le propriétaire monte la bête `uid` hors combat : elle devient sa monture (`heroCombatMount`), toute autre bête qui
 *  peut le porter, où qu'elle soit, reste sans cavalier (#4804, LDB 85 l.112). */
export function monterLaBete(get: Get, set: Set, uid: string): void {
  gesteDePossession(get, set, uid, { kind: 'monter' }, (s) => {
    const p = s.possessions.find((x) => x.uid === uid)!;
    const autres = new Set(betesQuiPeuventLePorter(proprietaire(p, s), s.possessions, get().catalogue).map((b) => b.uid));
    return (b) => {
      if (b.nature !== 'bete') return b;
      if (b.uid === uid) return sansLeDrapeau(b);
      return autres.has(b.uid) ? { ...b, sansCavalier: true } : b;
    };
  });
}

/** Le propriétaire descend de sa monture `uid` hors combat : elle reste sans cavalier (#4804). */
export function quitterLaSelle(get: Get, set: Set, uid: string): void {
  gesteDePossession(get, set, uid, { kind: 'descendre' }, () => (b) =>
    b.uid === uid && b.nature === 'bete' ? { ...b, sansCavalier: true } : b);
}

/** Met la bête `uid` à l'attelage du véhicule `vehiculeUid`. EDOC 044 l.50-68 ; #6875 */
export function attelerLaBete(get: Get, set: Set, uid: string, vehiculeUid: string): void {
  gesteDePossession(get, set, uid, { kind: 'atteler', vehiculeUid }, () => (b) => (b.uid === uid && b.nature === 'bete' ? { ...b, atteleeA: vehiculeUid } : b));
}

/** Retire la bête `uid` de l'attelage. */
export function detelerLaBete(get: Get, set: Set, uid: string): void {
  gesteDePossession(get, set, uid, { kind: 'deteler' }, () => (b) => (b.uid === uid ? sansAttelage(b) : b));
}

/** Le propriétaire force la bête `uid` malgré ses séquelles ; hors voyage, elle en paie aussitôt le prix du jour, en voyage
 *  sur la route (`etapeDesBetesMenees`). EDOC 043 l.24, l.32 ; MyEdO/game#7478 */
export function forcerLaBete(get: Get, set: Set, uid: string): void {
  if (!gesteDePossession(get, set, uid, { kind: 'forcer' }, () => (b) =>
    b.uid === uid && b.nature === 'bete' ? { ...b, forcage: { ...b.forcage, ordre: true } } : b)) return;
  if (!get().travelPlan) payerLePrixDuJour(get, set, uid);
}

/** Le propriétaire ménage la bête `uid` : ses séquelles lui interdisent de nouveau ce qu'elles interdisent. EDOC 043 l.24, l.32 */
export function menagerLaBete(get: Get, set: Set, uid: string): void {
  gesteDePossession(get, set, uid, { kind: 'menager' }, () => (b) =>
    b.uid === uid && b.nature === 'bete' ? { ...b, forcage: sansLOrdre(b.forcage) } : b);
}

/** Ce qui reste du forçage quand l'ordre tombe : le jour de son dernier prix. EDOC 043 l.24 */
export const sansLOrdre = (f: (Possession & { nature: 'bete' })['forcage']): typeof f => (f?.paye === undefined ? undefined : { paye: f.paye });

const sansLeDrapeau = (b: Possession & { nature: 'bete' }): Possession => {
  const { sansCavalier: _retire, ...reste } = b;
  return reste;
};

/** Abandon (§6, décision №4) — pose `destroyed`, la CONFIRMATION reste côté appelant/UI ; ce qu'elle embarquait reste
 *  où elle se trouvait. */
export function cederLaPossession(get: Get, set: Set, uid: string): void {
  const refus = refusGestePossession(get(), uid, { kind: 'abandonner' });
  if (refus) return void refuserGeste(get, set, refus);
  const hote = garanti(get().possessions.find((p) => p.uid === uid), uid, 'possession cédée');
  set((s) => ({ possessions: s.possessions.map((p) => (!p.destroyed && p.location.kind === 'embarquee' && p.location.hostUid === uid ? { ...p, location: hote.location } : p)) }));
  get().ecrireAuJournal(detruireLaPossession(get, set, uid, { libelle: t('ecran.bien.abandonner') }));
}

/** La possession `uid` définitivement perdue, après verdict du geste ou de l'événement : marquée `destroyed`, et le fait de
 *  sa perte sur son propriétaire, sous `source`. `deces` : la cause dont la bête ou le serviteur meurt (`dead`), ce que constate
 *  `constaterLesMisesHorsDeCombat` ; une chose inanimée l'ignore. Porte UNIQUE de la perte d'une possession du registre hors
 *  de ses Blessures. */
export function detruireLaPossession(get: Get, set: Set, uid: string, source: SourceDuFait | undefined, deces?: CauseDuDeces): Applique {
  const perdue = garanti(get().possessions.find((p) => p.uid === uid), uid, 'possession détruite');
  set((s) => ({ possessions: s.possessions.map((x) => sansSonAttelage(x, uid)).map((p) => (p.uid !== uid ? p : deces && estVivante(p) ? { ...p, destroyed: true, corps: { ...p.corps, dead: true, deces } } : { ...p, destroyed: true })) }));
  const proprietaire = garanti(membreParId(get(), perdue.ownerId), perdue.ownerId, 'propriétaire de la possession détruite');
  const nom = possessionLabel(perdue, catalogueDu(get()));
  return [entreeDeFait(proprietaire, faitDePossession(proprietaire, { possession: { id: uid, nom } }, -1), source)];
}

/** Les bêtes qui tiraient le navire de campagne lâchent ses traits. */
export function lacherLesTraitsDuNavire(get: Get, set: Set): void {
  const { catalogue } = get();
  set((s) => ecrireLePorteur(s, s.possessions.flatMap((p) => (p.nature === 'bete' && tireLaCoque({ station: p.corps?.station }, catalogue) ? [p.uid] : [])), (b) => ({ ...b, station: undefined })));
}

/** Le navire de campagne `vessel` perdu : chaque lot de sa cale dit perdu sur sa coque sous `source`, puis le navire levé
 *  de l'état ; rend les faits de ces pertes. L'appelant lâche ses traits (`lacherLesTraitsDuNavire`), le naufrage à sa clôture. MDG 70 l.23 ; Lustria 87 l.35 ; #6877 */
export function perdreLeNavireDeCampagne(get: Get, set: Set, vessel: CampaignVessel, source: SourceDuFait | undefined): Applique {
  const cale = vessel.cargo ?? [];
  const cargaison = faitsDeCargaison(get(), vessel.uid, cale.filter((l) => l.enc > 0).map((l) => ({ cargoId: l.cargoId, enc: -l.enc })), 0, source);
  set({ vessel: null });
  return cargaison;
}

/** Ajoute un trait appris (`learnedTraits`, nature `bete` uniquement — LDB 23 → LDB 85, dresse-*). */
export function apprendreLeTrait(_get: Get, set: Set, uid: string, traitId: string, valeur?: number, cat: Catalogue = catalogueDuProcessus()): void {
  const tire = findTraitById(traitId)?.bonusDeCaracteristiqueAppris !== undefined;
  if (tire && valeur === undefined) return;
  set((s) => ({
    possessions: s.possessions.map((p) => {
      if (p.uid !== uid || p.nature !== 'bete' || p.destroyed || profilDeLaBete(p, cat).traits.some((t) => t.id === traitId)) return p;
      return {
        ...p,
        learnedTraits: [...(p.learnedTraits ?? []), traitId],
        ...(tire && valeur !== undefined && { valeursDesTraitsAppris: { ...p.valeursDesTraitsAppris, [traitId]: valeur } }),
      };
    }),
  }));
}

/** La bête `uid` perd le Trait appris `traitId` ; celui que l'harmonie apprend (`harmonie` du Trait) la remet à son premier
 *  jour. ADE3 70 l.7, l.17 */
export function desapprendreLeTrait(get: Get, set: Set, uid: string, traitId: string): void {
  const parHarmonie = entreeDe('traits', traitId, get().catalogue)?.harmonie !== undefined;
  set((s) => ({
    possessions: s.possessions.map((p) => {
      if (p.uid !== uid || p.nature !== 'bete' || !p.learnedTraits?.includes(traitId)) return p;
      const { harmonie, valeursDesTraitsAppris, ...reste } = p;
      const { [traitId]: _perdue, ...valeurs } = valeursDesTraitsAppris ?? {};
      return {
        ...reste,
        learnedTraits: p.learnedTraits.filter((id) => id !== traitId),
        ...(Object.keys(valeurs).length ? { valeursDesTraitsAppris: valeurs } : {}),
        ...(harmonie && !parHarmonie ? { harmonie } : {}),
      };
    }),
  }));
}

/** Possessions d'un propriétaire — inclut les détruites (l'appelant filtre s'il veut un journal). */
export const ownedPossessions = (possessions: Possession[], ownerId: string): Possession[] =>
  possessions.filter((p) => p.ownerId === ownerId);

/** Les actions que `creerActionsDesPossessions` joue. */
export interface ActionsDesPossessions {
  /** Renomme l'instance (`label`). */
  renommerLaPossession: (possessionUid: IdDePossession, label: TexteLibre) => void;
  /** Dépose la possession au lieu courant du groupe. */
  remiserLaPossession: (possessionUid: IdDePossession) => void;
  /** Reprend une possession déposée. */
  recupererLaPossession: (possessionUid: IdDePossession) => void;
  /** Embarque la possession sur un hôte (véhicule/navire). */
  embarquer: (possessionUid: IdDePossession, hostUid: IdDePossession) => void;
  /** Débarque une possession embarquée. */
  debarquer: (possessionUid: IdDePossession) => void;
  /** Monte la bête hors combat : elle devient la monture de son propriétaire (#4804). */
  monterLaBete: (possessionUid: IdDePossession) => void;
  /** Descend de la monture hors combat : elle reste sans cavalier (#4804). */
  quitterLaSelle: (possessionUid: IdDePossession) => void;
  /** Met la bête à l'attelage d'un véhicule possédé du groupe (#6875). */
  attelerLaBete: (possessionUid: IdDePossession, vehiculeUid: IdDePossession) => void;
  /** Retire la bête de l'attelage de son véhicule (#6875). */
  detelerLaBete: (possessionUid: IdDePossession) => void;
  /** Force la bête malgré ses séquelles : elle se monte, porte et suit l'allure du groupe, à leur prix. EDOC 043 l.24, l.32 */
  forcerLaBete: (possessionUid: IdDePossession) => void;
  /** Cesse de forcer la bête. EDOC 043 l.24, l.32 */
  menagerLaBete: (possessionUid: IdDePossession) => void;
  /** Abandon (§6, décision №4) — pose `destroyed`, confirmation côté appelant. */
  cederLaPossession: (possessionUid: IdDePossession) => void;
}

/** La classe coop de chacun, le siège qui le joue et ce qu'il touche. */
export const gestes = {
  renommerLaPossession: { classe: 'invité', qui: 'arg0' },
  remiserLaPossession: { classe: 'invité', qui: 'arg0' },
  recupererLaPossession: { classe: 'invité', qui: 'arg0' },
  embarquer: { classe: 'invité', qui: 'arg0', sujets: [0, 1] },
  debarquer: { classe: 'invité', qui: 'arg0' },
  monterLaBete: { classe: 'invité', qui: 'arg0' },
  quitterLaSelle: { classe: 'invité', qui: 'arg0' },
  attelerLaBete: { classe: 'invité', qui: 'arg0', sujets: [0, 1] },
  detelerLaBete: { classe: 'invité', qui: 'arg0' },
  forcerLaBete: { classe: 'invité', qui: 'arg0' },
  menagerLaBete: { classe: 'invité', qui: 'arg0' },
  cederLaPossession: { classe: 'invité', qui: 'arg0' },
} as const satisfies GestesDe<ActionsDesPossessions>;

export function creerActionsDesPossessions(get: Get, set: Set) {
  return {
    ajouterLaPossession: (p) => ajouterLaPossession(get, set, p),
    renommerLaPossession: (possessionUid, label) => renommerLaPossession(get, set, possessionUid, label),
    remiserLaPossession: (possessionUid) => remiserLaPossession(get, set, possessionUid),
    recupererLaPossession: (possessionUid) => recupererLaPossession(get, set, possessionUid),
    embarquer: (possessionUid, hostUid) => embarquer(get, set, possessionUid, hostUid),
    debarquer: (possessionUid) => debarquer(get, set, possessionUid),
    monterLaBete: (possessionUid) => monterLaBete(get, set, possessionUid),
    quitterLaSelle: (possessionUid) => quitterLaSelle(get, set, possessionUid),
    attelerLaBete: (possessionUid, vehiculeUid) => attelerLaBete(get, set, possessionUid, vehiculeUid),
    detelerLaBete: (possessionUid) => detelerLaBete(get, set, possessionUid),
    forcerLaBete: (possessionUid) => forcerLaBete(get, set, possessionUid),
    menagerLaBete: (possessionUid) => menagerLaBete(get, set, possessionUid),
    cederLaPossession: (possessionUid) => cederLaPossession(get, set, possessionUid),
    apprendreLeTrait: (uid, traitId, valeur) => apprendreLeTrait(get, set, uid, traitId, valeur, get().catalogue),
  } satisfies FabriqueDuNoyau;
}

/** Joue le sinistre des coques au lieu du groupe (`coquesAQuai`) : chaque coque détruite sur son d100 (clé
 *  `cleDeDe(i, 'coque')`, posé dans `des`) ≤ `chance` (`perdreLeNavireDeCampagne` ; une Possession navire avec ce qu'elle
 *  embarque, `detruireLaPossession`) ; ou la demande du premier dé manquant. Sans position, rien. Lustria 87 l.35 ; #6877 */
export function sinistrerLesCoques(
  get: Get, set: Set, chance: number, des: ReadonlyMap<string, number> | undefined, source: SourceDuFait | undefined, compagnie?: IdDeCompagnie,
): EntreeDuJournal[] | DemandeDe {
  const lieu = lieuDuFret(get(), compagnie);
  if (lieu === undefined) return [];
  const cat = catalogueDu(get());
  const coques = coquesAQuai(get(), lieu).map((c) => ({ c, nom: 'vessel' in c ? nomDuNavire(c.vessel, cat) : dataLabel(possessionLabel(c.possession, cat)) }));
  const jets: number[] = [];
  for (const [i, { nom }] of coques.entries()) {
    const cle = cleDeDe(i, 'coque');
    const jet = des?.get(cle);
    if (jet === undefined) return { cle, spec: { n: 1, sides: 100 }, libelle: t('op.sinistreDesCoques.de', { nom }) };
    jets.push(jet);
  }
  return coques.filter((_, i) => jets[i] <= chance).flatMap(({ c, nom }) => {
    if (!('vessel' in c)) {
      const coque = c.possession.uid;
      const coulees = get().possessions.filter((p) => !p.destroyed
        && (p.uid === coque || (p.location.kind === 'embarquee' && p.location.hostUid === coque)));
      return coulees.flatMap((p) => detruireLaPossession(get, set, p.uid, source, { genre: 'noyade' }));
    }
    const applique = perdreLeNavireDeCampagne(get, set, c.vessel, source);
    lacherLesTraitsDuNavire(get, set);
    return applique.length ? applique : [entreeDeDonnee({ category: 'vehicles', id: c.vessel.vehicleId }, { nature: 'coqueSinistree', nom })];
  });
}

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = { generateursDEtal: { dotations: { gen: genererLesDotations } } } satisfies FragmentDeTables;
