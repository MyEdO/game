/**
 * La cible `navire` d'un EffectOp (#1652) : la COQUE du navire de campagne — sa coque de trajet quand un
 * voyage la porte, sinon sa coque bâtie depuis `vessel` (l'escale). Les ops de NAVIRE (`OPS_DU_NAVIRE`,
 * `engine/ops.ts`) s'y résolvent ici, les autres passent par `applyLeafOps` sur cette coque, puis ses
 * Blessures sont persistées sur `vessel.wounds`. MDG 15 l.83-125, l.132-263
 */
import { entreeDeConsequencePerdue, entreeDeSansObjet, type EntreeDuJournal, type SourceDuFait } from '../engine/journal';
import { garanti } from '../lib/garanti';
import { meneurDuMonde } from './monde/combatants';
import type { PorteeDeCotisation } from '../data/schemas/grammaire/mecanique';
import { tirerSigne, type RNG } from '../engine/dice';
import { dureeEnJours, MINUTES_PER_DAY } from '../engine/clock';
import type { DureeEnJours } from '../data/schemas/grammaire/valeurs';
import type { CrewHireATerme } from '../engine/crewMorale';
import {
  estOpDuNavire,
  estTableDuNavire,
  entreeSansObjet,
  resolveFormula,
  tirerLaTable,
  type Formula,
  type GameOp,
  type OpDuNavire,
  type OpsCtx,
} from '../engine/ops';
import { entreeDeFait, faitDeChargement, faitDeJauge, faitDePossession, nomDeSource, sourceDuLot, type FaitDEffet, type OpAppliquee } from '../engine/faits';
import { campOf } from '../engine/relations';
import { faitsDeCargaison, lotsIllicites, nomDuNavire } from './carriers';
import { isRation, retirerLesUnites, unitesDeLObjet } from '../engine/items';
import { ecrireLesPorteurs } from './monde/carrier';
import { membreParId, porteurDuFlow } from './compagnies';
import { reecrireLesOps, tiragesDuFlow, type EffectOp } from '../engine/flowCore';
import type { Combatant } from '../engine/types';
import { surLeDRDuJeteur } from './combat/triggeredTest';
import { caracDuCombattant, type Referent } from '../engine/formule';
import { profilNavalDe } from '../engine/coque';
import { cargoBasePrice, cargoTotalEnc, spoilCargoByEnc, spoilCargoByPct, valeurDeLaCargaison } from '../engine/cargo';
import {
  meteosActives,
  modificateursActifs,
  rollRandomCargo,
  type ModificateurDuNavire,
} from '../engine/seaVoyage';
import { compterLeFacteur, etatDeLaJauge, jaugeDuCatalogue, type EtatDeJauge } from '../engine/jauges';
import { currentSeason } from '../engine/travelStages';
import { embarquerDesVivres, LITRES_PAR_TONNEAU, rationsDuVivre, retirerDuVivre, type LotDeVivres } from '../engine/provisions';
import { idDe, type Id } from '../data/schemas/grammaire/ref';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDu } from '../engine/catalogueDu';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';

import { rollShipCritical } from '../engine/shipCritical';
import { resoudreFlowTest } from '../engine/decisionDuTest';
import { dataLabel } from '../data/schemas/dataLabel';
import { refLabel } from '../data/schemas/catalogue/libelles';
import type { Flow } from '../data/schemas/defs-scenes/effets';
import { applyShipMoraleDelta, applyVesselCrewLoss, nombreDInscrits, roleParDefaut, shipboardSouls } from './shipCrew';
import { REGISTRES_DU_BORD, type CampaignVessel, type Jeu, type RegistreDuBord } from './etat';
import {
  applyVesselCritical,
  combattreEnMer,
  coqueDuNavireDeCampagne,
  entrerDansLeTourbillon,
  etapeDEquipage,
  heurterLePeril,
  localisationAleatoire,
  navireHostileEnVue,
  noteSeaLine,
  persistHullWounds,
  reparationTemporaireDuNavire,
  setVesselHull,
  voyageShip,
} from './seaVoyageFlow';
import { applyLeafOps, indiceDeMembreDuBord, MAIN_RENDUE, scheduleDelayedOps } from './combatEffects';
import { startCascade } from './cascade';
import { condCtx, porteursDeLaCotisation } from './bourseFlow';
import { autrePortAuHasard } from './portFlow';
import type { Get, Set } from './flowTypes';

/** La coque que visent les ops du navire : celle du voyage en cours (`enVoyage`), sinon celle du navire de campagne
 *  bâtie (`voyageShip`) ; `null` sans navire. PUR. */
export function navireVise(s: Jeu): { coque: Combatant; enVoyage: boolean } | null {
  const enVoyage = coqueDuNavireDeCampagne(s.travelPlan, s.vessel);
  if (s.travelPlan && enVoyage) return { coque: enVoyage, enVoyage: true };
  const bati = voyageShip(() => s);
  return bati ? { coque: bati.hull, enVoyage: false } : null;
}

/** La coque visée par `navire`, et l'écriture qui la persiste ; `null` sans navire de campagne à coque. */
function coqueVisee(get: Get, set: Set): { coque: Combatant; persister: () => void } | null {
  const visee = navireVise(get());
  if (!visee) return null;
  const { coque } = visee;
  if (visee.enVoyage) {
    return { coque, persister: () => { const p = get().travelPlan; if (p) set({ travelPlan: { ...p } }); persistHullWounds(get, set); } };
  }
  return { coque, persister: () => setVesselHull(get, set, coque.wounds.current, coque.wounds.max) };
}

/** Le RÉFÉRENT des formules du navire de campagne : sa coque, sa Taille (longueur, MDG 12 l.54) et la valeur de
 *  sa cargaison (MDG 15 l.247) ; `null` sans navire de campagne à coque. PUR. */
export function referentDuNavire(s: Jeu & Partial<CatalogueDeLaPartie>): Referent | null {
  const visee = navireVise(s);
  return visee && referentDeLaCoque(() => s, visee.coque, catalogueDu(s));
}

/** Référent d'une valeur de scène sans combattant (valeur liée `combatEffects.lierLaSuite`, op de la bourse du groupe, prix d'un
 *  service) payée par la cotisation `portee` : le navire de campagne (Taille, valeur de la cargaison) quand il y en a un,
 *  sinon le meneur du groupe, sinon, à la cotisation de la compagnie, son premier membre vivant ; `undefined` sans
 *  personne. MDG 15 l.246-247 ; MyEdO/game#5251 ; PUR. */
export function referentDeScene(s: Jeu & Partial<CatalogueDeLaPartie>, portee?: PorteeDeCotisation): Referent | undefined {
  const porteur = meneurDuMonde(s) ?? (portee === 'compagnie' ? porteursDeLaCotisation(s, portee).find((h) => !h.dead) : undefined);
  return porteur && (referentDuNavire(s) ?? referentDuHeros(s, porteur));
}

/** La valeur au prix de base des lots illicites du groupe (`lotsIllicites`). Salzenmund 69 l.46 */
const valeurDesLotsIllicites = (s: Jeu, cat: Catalogue): number =>
  valeurDeLaCargaison(lotsIllicites(s, cat).map(({ lot }) => lot));

/** Le référent du combattant `heros` (`caracDuCombattant`), qui lit aussi la valeur des lots illicites du groupe ; aucune
 *  pour le héros d'une autre compagnie (`porteurDuFlow`). PUR. MyEdO/game#7473 */
export function referentDuHeros(s: Jeu & Partial<CatalogueDeLaPartie>, heros: Combatant): Referent {
  const cat = catalogueDu(s);
  return {
    ...caracDuCombattant(heros, cat),
    valeurCargaison: (lots) => (lots === 'illicite' && !porteurDuFlow(s, heros.id) ? valeurDesLotsIllicites(s, cat) : 0),
  };
}

const referentDeLaCoque = (lire: () => Jeu, coque: Combatant, cat: Catalogue): Referent => ({
  ...caracDuCombattant(coque, cat),
  tailleDuNavire: () => profilNavalDe(coque, cat)?.lengthM ?? 0,
  valeurCargaison: (lots) => (lots === 'illicite' ? valeurDesLotsIllicites(lire(), cat) : valeurDeLaCargaison(lire().vessel?.cargo ?? [])),
});

/** Résout UNE op de navire sur `coque` ; rend ses lignes. `ctx.label` = la source de l'état posé. */
function appliquerOpDuNavire(get: Get, set: Set, coque: Combatant, o: OpDuNavire, ctx: OpsCtx): EntreeDuJournal[] {
  const cat = catalogueDu(ctx);
  const ref = referentDeLaCoque(get, coque, cat);
  const quantite = (formule: Formula) => resolveFormula(formule, ref, ctx.rng, undefined, undefined, undefined, undefined, undefined, undefined, cat);
  const joursTires = (duree: Formula) => Math.max(0, Math.round(quantite(duree)));
  const source = sourceDuLot(ctx);
  const poser = (op: OpAppliquee, detail: Pick<FaitDEffet, 'lieu'> = {}): EntreeDuJournal[] =>
    [entreeDeFait(coque, { genre: 'effet', cible: coque.id, camp: campOf(coque), op, valeur: 1, ...detail }, source)];
  switch (o.op) {
    case 'shipMorale':
      return applyShipMoraleDelta(get, set, coque, tirerSigne(o.delta, ctx.rng), sourceDuLot(ctx));
    case 'jauge': {
      const vessel = garanti(get().vessel, o.op, 'navire de campagne de la coque visée');
      const jauge = jaugeDuCatalogue(o.jauge.id, get().catalogue);
      const avant = etatDeLaJauge(vessel.jauges, jauge);
      const ecrire = (etat: EtatDeJauge) => set({ vessel: { ...vessel, jauges: { ...vessel.jauges, [jauge.id]: etat } } });
      const nommee = { id: jauge.id, nom: jauge.label };
      if ('facteur' in o && o.facteur !== undefined) {
        const { id } = o.facteur;
        const facteur = garanti(jauge.facteurs.find((f) => f.id === id), id, `facteur de la jauge « ${jauge.id} »`);
        const compte = compterLeFacteur(avant, jauge, facteur, ctx.rng);
        ecrire(compte.etat);
        if ('sansObjet' in compte) return [entreeSansObjet(coque, { op: 'jauge', jauge: jauge.id, facteur: id, cause: compte.sansObjet })];
        return [entreeDeFait(coque, faitDeJauge(coque, nommee, compte.delta, compte.etat.score, { facteur: { id, nom: facteur.label } }), source)];
      }
      const delta = tirerSigne(o.delta, ctx.rng);
      if (!delta) return [];
      const score = avant.score + delta;
      ecrire({ ...avant, score });
      return [entreeDeFait(coque, faitDeJauge(coque, nommee, delta, score), source)];
    }
    case 'shipCritical': {
      const n = Math.max(0, Math.round(quantite(o.count)));
      for (let i = 0; i < n; i++) {
        const localisation = o.location === 'aleatoire' ? localisationAleatoire(ctx.rng) : o.location;
        applyVesselCritical(get, set, rollShipCritical(localisation, ctx.rng, undefined, undefined, cat), o.equipageEpargne, coque, ctx.rng);
      }
      return [];
    }
    case 'navireMod': {
      const vessel = garanti(get().vessel, o.op, 'navire de campagne de la coque visée');
      const now = get().gameTime;
      const jours = typeof o.jusqua === 'string' ? undefined : joursTires(o.jusqua.jours);
      const jusqua: ModificateurDuNavire['jusqua'] = typeof o.jusqua === 'string' ? o.jusqua : now + (jours ?? 0) * MINUTES_PER_DAY;
      const mod: ModificateurDuNavire = {
        label: nomDeSource(ctx), ...(o.m !== undefined ? { m: o.m } : {}), ...(o.manDR !== undefined ? { manDR: o.manDR } : {}), ...(o.evite ? { evite: [...o.evite] } : {}), jusqua,
      };
      set({ vessel: { ...vessel, modificateurs: [...modificateursActifs(vessel.modificateurs, now), mod] } });
      return poser(jours === undefined ? o : { ...o, jusqua: { jours } });
    }
    case 'meteoImposee': {
      const vessel = garanti(get().vessel, o.op, 'navire de campagne de la coque visée');
      const now = get().gameTime;
      const jours = joursTires(o.jours);
      const label = nomDeSource(ctx);
      const meteo = {
        label, jusqua: now + jours * MINUTES_PER_DAY,
        ...(o.meteo ? { meteo: { ...o.meteo } } : {}),
        ...(o.ventInverse ? { ventInverse: true as const } : {}),
        ...(o.aggravation ? { aggravation: structuredClone(o.aggravation) } : {}), // #2097
      };
      set({ vessel: { ...vessel, meteosImposees: [...meteosActives(vessel.meteosImposees, now), meteo] } });
      return poser({ ...o, jours });
    }
    case 'cargaison': {
      const vessel = garanti(get().vessel, o.op, 'navire de campagne de la coque visée');
      if (o.perteAuDechargement !== undefined) {
        const perte = Math.max(0, Math.round(quantite(o.perteAuDechargement)));
        set({ vessel: { ...vessel, perteAuDechargement: perte } });
        return poser({ ...o, perteAuDechargement: perte });
      }
      if (o.perduePct !== undefined || o.perdueEnc !== undefined) {
        const { lots, pertes } = o.perduePct !== undefined ? spoilCargoByPct(vessel.cargo ?? [], o.perduePct) : spoilCargoByEnc(vessel.cargo ?? [], quantite(o.perdueEnc));
        set({ vessel: { ...vessel, cargo: lots } });
        return faitsDeCargaison(get(), vessel.uid, pertes.map((p) => ({ ...p, enc: -p.enc })), cargoTotalEnc(lots), source);
      }
      const enc = Math.max(0, Math.round(quantite(o.enc)));
      if (!enc) return [];
      const { catalogue, gameTime } = get();
      const season = currentSeason(gameTime, cat);
      const cargo = rollRandomCargo(season, ctx.rng, catalogue);
      const cale = [...(vessel.cargo ?? []), { uid: get().forgerUnId('it'), cargoId: cargo.id, enc, basePriceGold: cargoBasePrice(cargo, season, ctx.rng, catalogue) }];
      set({ vessel: { ...vessel, cargo: cale } });
      return faitsDeCargaison(get(), vessel.uid, [{ cargoId: cargo.id, enc }], cargoTotalEnc(cale), source);
    }
    case 'provisions':
      if (o.gateesPct !== undefined) return gaterLesProvisions(get, set, coque, o.gateesPct, source, cat);
      if (o.rations !== undefined) return ajouterDesRations(get, set, joursTires(o.rations), o.vivre.id, source);
      if (o.eauTonneaux !== undefined) return ajouterDeLEau(get, set, joursTires(o.eauTonneaux), source);
      return ajouterDesRations(get, set, joursTires(o.jours) * shipboardSouls(get()).crew, o.vivre.id, source);
    case 'equipage':
      return o.perdusPct !== undefined
        ? changerLEquipage(get, set, coque, -Math.round(shipboardSouls(get()).crew * o.perdusPct / 100), undefined, undefined, ctx.rng, sourceDuLot(ctx), cat)
        : changerLEquipage(get, set, coque, Math.round(quantite(o.delta)), o.role?.id, o.sansSolde, ctx.rng, sourceDuLot(ctx), cat);
    case 'perilDeMer':
      return o.collision !== undefined ? heurterLePeril(get, set, coque, o.collision.id, ctx.rng) : entrerDansLeTourbillon(get, set, o.tourbillon.id, nomDeSource(ctx));
    case 'navireHostile':
      return navireHostileEnVue(get, set, coque, o, nomDeSource(ctx));
    case 'combatEnMer':
      return combattreEnMer(get, set, o, nomDeSource(ctx));
    case 'commission': {
      const vessel = garanti(get().vessel, o.op, 'navire de campagne de la coque visée');
      const label = nomDeSource(ctx);
      const port = autrePortAuHasard(get, ctx.rng);
      if (!port) return [entreeDeSansObjet(dataLabel(label), { op: 'commission' })];
      const brass = Math.max(0, Math.round(quantite(o.montant.brass)));
      set({ vessel: { ...vessel, commissions: [...(vessel.commissions ?? []), { label, placeId: port.id, brass }] } });
      return poser({ ...o, montant: { brass } }, { lieu: { id: port.id, nom: port.label } });
    }
    case 'constructeurDEscale': {
      const vessel = garanti(get().vessel, o.op, 'navire de campagne de la coque visée');
      set({ vessel: { ...vessel, constructeurDEscale: { competence: o.competence, duree: o.duree } } });
      return poser(o);
    }
    case 'rationsDEscale': {
      const vessel = garanti(get().vessel, o.op, 'navire de campagne de la coque visée');
      const brass = Math.max(0, Math.round(quantite(o.montant.brass)));
      set({ vessel: { ...vessel, rationsDEscale: brass } });
      return poser({ ...o, montant: { brass } });
    }
    case 'infestation': {
      const vessel = garanti(get().vessel, o.op, 'navire de campagne de la coque visée');
      const label = nomDeSource(ctx);
      set({ vessel: { ...vessel, infestation: { label, crewTestType: o.test.crewTestType, difficulty: o.test.difficulty, drCible: o.drCible, progres: 0, chaqueNuit: o.chaqueNuit, ...(o.surDRNegatif ? { surDRNegatif: o.surDRNegatif } : {}) } } });
      return poser(o);
    }
  }
}

/** Change l'effectif de `delta` marins (`applyVesselCrewLoss`) ; un gain au rôle `roleId`, au rôle par défaut
 *  (`roleParDefaut`) sans lui, entre au roster `crew`, ou à `recueillisSansSolde` jusqu'au prochain port ou au terme
 *  de la durée `sansSolde` (`jusqua`) ; un gain que les places ne portent pas en entier le dit (`entreeSansObjet`).
 *  MDG 15 l.202-204, l.213-218, l.258 ; MDG 14 l.15, l.293-302 */
function changerLEquipage(get: Get, set: Set, coque: Combatant, delta: number, roleId: string | undefined, sansSolde: 'jusquAuPort' | DureeEnJours | undefined, rng: RNG, source: SourceDuFait | undefined, cat: Catalogue): EntreeDuJournal[] {
  const terme = sansSolde === undefined || sansSolde === 'jusquAuPort' ? {} : { jusqua: Math.round(get().gameTime + dureeEnJours(sansSolde, cat) * MINUTES_PER_DAY) };
  const { applique, variation } = applyVesselCrewLoss(get, set, -delta, delta <= 0 ? (postes) => indiceDeMembreDuBord(rng, postes) : {
    roleId: roleId ?? garanti(roleParDefaut(get().catalogue), 'parDefaut', 'rôle d’équipage par défaut').id, registre: sansSolde ? 'recueillisSansSolde' : 'crew', ...terme,
  }, delta <= 0 ? 'perte' : sansSolde ? 'recueilli' : 'recrue', source);
  if (delta <= 0 || -variation >= delta) return applique;
  return [...applique, entreeSansObjet(coque, { op: 'equipage', ...(roleId !== undefined ? { role: roleId } : {}) })];
}

const idDeRoleABord = idDe('crewRole');
const estRetourLie = (o: GameOp, cle: string): boolean =>
  o.op === 'equipage' && typeof o.delta === 'object' && 'tire' in o.delta && o.delta.tire === cle && o.delta.de === undefined;

function verifierLeRetourDesMarins(suite: Flow, cle: string): void {
  let retour = false;
  const apres = reecrireLesOps(suite, (o) => {
    if (!estRetourLie(o, cle)) return o;
    retour = true;
    return null;
  });
  if (!retour) throw new Error(`Liaison d’équipage « ${cle} » : aucun retour dans cet événement.`);
  const { nonLies } = tiragesDuFlow(apres);
  if (nonLies.length) throw new Error(`Liaison d’équipage « ${cle} » : valeurs sans définition (${nonLies.join(', ')}).`);
}

/** Ce que le retour des marins lit du navire : ses registres. */
type RegistresDuRetour = Pick<CampaignVessel, RegistreDuBord>;

/** SCINDE un événement à liaison d'équipage `cle` : le `retrait` (première étape, qui définit les marins enlevés) et
 *  la `suite`, dont les retours relisent `cle`. Refuse, avant que rien ne s'applique, une forme que les retours ne
 *  sauraient pas lier. PUR. MDG 15 l.245 */
export function scinderLeRetourDesMarins(flow: Flow, cle: string): { retrait: Flow; suite: Flow } {
  const [premier, ...etapes] = flow.kind === 'sequence' ? flow.etapes : [];
  const effet = premier?.kind === 'effet' ? premier.effet : undefined;
  const retrait = effet?.type === 'ops' && effet.on === 'navire' && effet.ops.length === 1 ? effet.ops[0] : undefined;
  const delta = retrait?.op === 'equipage' ? retrait.delta : undefined;
  const produit = typeof delta === 'object' && 'times' in delta ? delta.times : undefined;
  const lie = produit?.of;
  if (!premier || produit?.factor !== -1 || typeof lie !== 'object'
    || !('tire' in lie) || lie.tire !== cle || lie.de === undefined) {
    throw new Error(`Liaison d’équipage « ${cle} » : la première étape doit déclarer le retrait lié.`);
  }
  const { nonLies } = tiragesDuFlow(flow);
  if (nonLies.length) throw new Error(`Liaison d’équipage « ${cle} » : valeurs sans définition (${nonLies.join(', ')}).`);
  const suite: Flow = { kind: 'sequence', etapes };
  verifierLeRetourDesMarins(suite, cle);
  return { retrait: { kind: 'sequence', etapes: [premier] }, suite };
}

/** Les retours `{tire: cle}` de `suite` liés aux postes perdus entre les registres `avant` et `apres` le retrait, à la
 *  minute `maintenant`. Immuable. MDG 15 l.245 */
export function lierLesRetoursDesMarins(suite: Flow, cle: string, avant: RegistresDuRetour, apres: RegistresDuRetour | null, maintenant: number, cat: Catalogue): Flow {
  const pertes = Math.max(0, nombreDInscrits(avant) - (apres ? nombreDInscrits(apres) : 0));
  const retours = opsDeRetourDEquipage(avant, apres, pertes, maintenant, cat);
  return reecrireLesOps(suite, (o) => estRetourLie(o, cle) ? retours : o);
}

/** Les postes (rôle, terme) débités entre les deux registres, puis les marins génériques, à hauteur du retour, chaque
 *  rôle jugé sous `cat` ; un recueilli à terme revient pour les jours qui lui restent à `maintenant`. MDG 15 l.204, l.245 */
export function opsDeRetourDEquipage(avant: RegistresDuRetour | null, apres: RegistresDuRetour | null, nombre: number, maintenant: number, cat: Catalogue): GameOp[] {
  const retours: GameOp[] = [];
  let restants = nombre;
  for (const registre of REGISTRES_DU_BORD) {
    const pertes = new Map<string, Omit<CrewHireATerme, 'count'> & { perdus: number }>();
    for (const [lignes, signe] of [[avant?.[registre], 1], [apres?.[registre], -1]] as const) {
      for (const { roleId, jusqua, count } of (lignes ?? []) as readonly CrewHireATerme[]) {
        const cle = `${roleId}@${jusqua ?? ''}`;
        pertes.set(cle, { roleId, jusqua, perdus: (pertes.get(cle)?.perdus ?? 0) + signe * count });
      }
    }
    for (const { roleId, jusqua, perdus } of pertes.values()) {
      const id = parserSousCatalogue(idDeRoleABord, roleId, cat);
      if (!id.success) continue;
      const delta = Math.min(restants, perdus);
      if (delta <= 0) continue;
      const sansSolde = registre !== 'recueillisSansSolde' ? undefined
        : jusqua === undefined ? 'jusquAuPort' as const : jusqua > maintenant ? (jusqua - maintenant) / MINUTES_PER_DAY : undefined;
      retours.push({ op: 'equipage', delta, role: { id: id.data }, ...(sansSolde === undefined ? {} : { sansSolde }) });
      restants -= delta;
    }
  }
  if (restants > 0) retours.push({ op: 'equipage', delta: restants });
  return retours;
}

/** Les faits `possession` des vivres de la cale entre ses lots `avant` et `apres`, un par vivre dont les rations varient,
 *  sur la coque `coque`, chacun au total de ce vivre après lui, sous `source`. MDG 14 l.238 */
export function faitsDesVivres(coque: Combatant, avant: readonly LotDeVivres[], apres: readonly LotDeVivres[], source: SourceDuFait | undefined, cat: Catalogue): EntreeDuJournal[] {
  return [...new Set([...avant, ...apres].map((l) => l.vivre))].flatMap((vivre) => {
    const total = rationsDuVivre(apres, vivre);
    const valeur = total - rationsDuVivre(avant, vivre);
    return valeur ? [entreeDeFait(coque, faitDePossession(coque, { trapping: vivre, nom: refLabel('trappings', { id: vivre }, undefined, cat) }, valeur, total), source)] : [];
  });
}

/** Gâte `pct` % des provisions à bord : les rations de chaque héros (`retirerLesUnites`), puis chaque vivre de la cale
 *  (`vessel.provisions`, du lot le plus vieux au plus jeune) sur la coque `coque`, arrondi à l'entier inférieur par vivre
 *  et par héros, leurs faits dits sous `source`. MDG 15 l.169-170 */
function gaterLesProvisions(get: Get, set: Set, coque: Combatant, pct: number, source: SourceDuFait | undefined, cat: Catalogue): EntreeDuJournal[] {
  const lignes: EntreeDuJournal[] = [];
  const restes = Object.fromEntries(get().party.flatMap((h) => {
    const rations = (h.items ?? []).filter(isRation);
    const gatees = rations.slice(0, Math.floor(rations.length * pct / 100));
    if (!gatees.length) return [];
    const porteur = structuredClone(membreParId(get(), h.id) ?? h);
    retirerLesUnites(porteur, Object.fromEntries(gatees.map((i) => [i.uid, unitesDeLObjet(i)])), lignes, source, cat);
    return [[h.id, () => structuredClone(porteur.items ?? [])]];
  }));
  set(ecrireLesPorteurs(get(), restes, cat));
  const vessel = garanti(get().vessel, 'provisions', 'navire de campagne de la coque visée');
  if (vessel.provisions == null) return lignes;
  let provisions = vessel.provisions;
  for (const id of new Set(vessel.provisions.map((l) => l.vivre))) {
    provisions = retirerDuVivre(provisions, id, Math.floor(rationsDuVivre(vessel.provisions, id) * pct / 100));
  }
  set({ vessel: { ...vessel, provisions } });
  return [...lignes, ...faitsDesVivres(coque, vessel.provisions, provisions, source, cat)];
}

/** Ajoute `n` rations (jours-homme) de `vivre` à la cale, leur fait dit sous `source`. MDG 15 l.194, l.223, l.235-236 ;
 *  MDG 14 l.238, l.245-252 */
export function ajouterDesRations(get: Get, set: Set, n: number, vivre: Id<'trapping'>, source: SourceDuFait | undefined): EntreeDuJournal[] {
  const vessel = garanti(get().vessel, 'provisions', 'navire de campagne de la coque visée');
  if (vessel.provisions == null) return [entreeDeSansObjet(nomDuNavire(vessel, get().catalogue), { op: 'provisions', suivi: 'vivres' })];
  const provisions = embarquerDesVivres(vessel.provisions, vivre, n, get().gameTime);
  set({ vessel: { ...vessel, provisions } });
  return faitsDesVivres(garanti(navireVise(get()), vessel.uid, 'coque du navire de campagne').coque, vessel.provisions, provisions, source, get().catalogue);
}

/** Embarque `n` tonneaux d'eau douce, leur fait dit sous `source`. MDG 15 l.194 ; MDG 14 l.242 */
export function ajouterDeLEau(get: Get, set: Set, n: number, source: SourceDuFait | undefined): EntreeDuJournal[] {
  const vessel = garanti(get().vessel, 'provisions', 'navire de campagne de la coque visée');
  if (vessel.waterLitres == null) return [entreeDeSansObjet(nomDuNavire(vessel, get().catalogue), { op: 'provisions', suivi: 'eauDouce' })];
  const litres = n * LITRES_PAR_TONNEAU;
  set({ vessel: { ...vessel, waterLitres: vessel.waterLitres + litres } });
  const coque = garanti(navireVise(get()), vessel.uid, 'coque du navire de campagne').coque;
  return litres ? [entreeDeFait(coque, faitDeChargement(coque, 'eauDouce', litres, vessel.waterLitres + litres), source)] : [];
}

/**
 * Ouvre le TEST D'ÉQUIPAGE d'un nœud `test` de Flow (`crewTestType`) : l'étape à participants du voyage
 * (`etapeDEquipage`), dont l'applier `testDEquipage` (`seaVoyageFlow.ts`) joue la branche du verdict
 * puis `after`. Son enjeu est celui que le Test nomme (`flowTestSchema`). `false` : aucun marin
 * apte à bord, l'appelant joue l'échec. MDG 14 l.39 ; MDG 15 l.144-145
 */
export function ouvrirLeTestDEquipage(get: Get, set: Set, node: Extract<Flow, { kind: 'test' }>, label: string, sl?: number): boolean {
  const { crewTestType, stake } = node.test;
  const type = garanti(crewTestType, label, 'type de Test d’équipage');
  const { difficulty } = resoudreFlowTest(node.test, { cc: condCtx(get) });
  const st = etapeDEquipage(get, type, 'testDEquipage', garanti(stake, label, 'enjeu du Test d’équipage'), { difficulty, ...surLeDRDuJeteur(node.test) });
  if (!st) return false;
  // MDG 13 l.651
  const reparation = entreeDe('crewTestTypes', type, get().catalogue)?.steering ? reparationTemporaireDuNavire(get, get().travelPlan?.vehicle, st.id) : undefined;
  startCascade(get, set, {
    title: label, icon: 'voyage/ancre', purpose: 'test',
    steps: [{ ...st, ...(node.test.requireSL ? { requireSL: node.test.requireSL } : {}), meta: { ...st.meta, differeLaSuite: true, onSuccess: node.reussite, onFail: node.echec, flowLabel: label, ...(sl !== undefined ? { flowSl: sl } : {}) } }, ...(reparation ? [reparation] : [])],
  });
  return true;
}

/** Applique la feuille `e` (`on: 'navire'`) au navire de campagne, ops dans l'ordre authoré ; rend les
 *  lignes du journal (aussi posées au recap du jour en mer). */
export function appliquerAuNavire(get: Get, set: Set, e: EffectOp, base: OpsCtx): EntreeDuJournal[] {
  const visee = coqueVisee(get, set);
  if (!visee) return [entreeDeConsequencePerdue(sourceDuLot(base) ?? { libelle: dataLabel(nomDeSource(base)) }, 'navire')];
  const { coque, persister } = visee;
  const ctx: OpsCtx = { ...base, hull: coque, catalogue: get().catalogue };
  const lignes: EntreeDuJournal[] = [];
  let pures: GameOp[] = [];
  const viderLesPures = (): void => {
    if (!pures.length) return;
    const issue = applyLeafOps(get, set, coque, { ...e, ops: pures }, ctx);
    if (issue === MAIN_RENDUE) throw new Error(`#1652 — une op à dé ouvert à la porte vise le navire (${pures.map((o) => o.op).join(', ')}) : son applier ne retrouverait pas la coque.`);
    lignes.push(...issue);
    pures = [];
    persister();
  };
  const file = [...e.ops];
  while (file.length) {
    const o = file.shift()!;
    if (estTableDuNavire(o)) { file.unshift(...[...tirerLaTable(o, ctx, ctx.rng)].flatMap((r) => r.ops)); continue; }
    if (o.op === 'delayed') { scheduleDelayedOps(get, set, coque, o, { now: get().gameTime, label: nomDeSource(ctx), source: ctx.source }, { on: 'navire' }); continue; }
    if (!estOpDuNavire(o)) { pures.push(o); continue; }
    viderLesPures();
    lignes.push(...appliquerOpDuNavire(get, set, coque, o, ctx));
  }
  viderLesPures();
  noteSeaLine(get, set, lignes);
  return lignes;
}
