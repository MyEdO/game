/**
 * La cible `navire` d'un EffectOp (#1652) : la COQUE du navire de campagne — sa coque de trajet quand un
 * voyage la porte, sinon sa coque bâtie depuis `vessel` (l'escale). Les ops de NAVIRE (`FAMILLES_DU_NAVIRE`,
 * `engine/famillesDOps.ts`) s'y résolvent ici, les autres passent par `applyLeafOps` sur cette coque, puis ses
 * Blessures sont persistées sur `vessel.wounds`. MDG 79 l.5-46, l.52-181
 */
import { tiragesDuFlow } from '../engine/tiragesDeFlow';
import { deDesPostesPerdus, postesPerdus, nombreDInscrits, shipboardSouls } from './registresDuBord';
import {
  entreeDeConsequencePerdue,
  entreeDeSansObjet,
  type EntreeDuJournal,
  type SourceDuFait,
  entreeDeNarration,
} from '../engine/journal';
import { type RaisonDuRefus } from '../engine/raisonsDuRefus';
import { nomDe } from '../engine/nom';
import { garanti } from '../lib/garanti';
import { t } from '../i18n';
import {
  laBeteEnJeu,
  meneurDuMonde,
  actorIn,
  possessionEnJeu,
} from './monde/combatants';
import { estLeNavireDeCampagne, garderLaCoque } from './monde/coqueDeCampagne';
import type { PorteeDeCotisation } from '../data/schemas/grammaire/mecanique/valeursDOp';
import { poserLesDes, tablesDepliees, demandesDeDes, cleDeDe, surLesDesTombes, type DemandeDe } from '../engine/faitsDOp';
import { estOpABord, estTableDuNavire, type OpABord } from '../engine/famillesDOps';
import { dureeEnJours, MINUTES_PER_DAY } from '../engine/clock';
import type { DureeEnJours } from '../data/schemas/grammaire/valeurs/durees';
import type { CrewHireATerme } from '../engine/crewMorale';
import { entreeSansObjet } from '../engine/ops/sansObjet';
import type { Formula } from '../engine/ops/formules';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { OpsCtx } from '../engine/ops/contexte';
import { entreeDeFait, faitDeChargement, faitDePossession, nomDeSource, sourceDuLot, type FaitDEffet, type OpAppliquee } from '../engine/faits';
import { campOf } from '../engine/relations';
import { faitsDeCargaison, lotsIllicites, nomDuNavire } from './carriers';
import { isRation, retirerLesUnites, unitesDeLObjet } from '../engine/items/inventaire';
import { ecrireLesPorteurs } from './monde/carrier';
import { compagnieDeLaPossession, membreParId, porteurDuFlow, possessionLaOuEstLeGroupe } from './compagnies';
import { bateauDeLaCompagnie, coqueDuBateau, repareEnRoute, type BateauPossede } from './bateauDuVoyage';
import { voyageursDuHeros } from './voyageursDuTrajet';
import { detruireLaPossession } from './possessionsFlow';
import type { IdDeCompagnie } from './designations';
import { flowFromEffects, type EffectOp } from '../engine/flowCore';
import { reecrireLesOps } from '../engine/marcheDuFlux';
import type { Combatant } from '../engine/types';
import { surLeDRDuJeteur } from './combat/jetDuTestDeclenche';
import { caracDuCombattant, type Referent, resolveFormula } from '../engine/formule';
import { hasCondition } from '../engine/conditions';
import { retirerLEtat } from '../engine/poseDesEtats';
import { estNavire, profilNavalDe } from '../engine/coque';
import { exposedCrew } from '../engine/shipCritical';
import { cargoBasePrice, cargoTotalEnc, spoilCargoByEnc, spoilCargoByPct, lotQuiBrule, valeurDeLaCargaison, type CargoLot } from '../engine/cargo';
import {
  meteosActives,
  modificateursActifs,
  rollRandomCargo,
  type ModificateurDuNavire,
} from '../engine/seaVoyage';
import { jouerLOpDeJauge } from '../engine/faitsDeJauge';
import { litresParTonneau, tonneauxDuBord } from '../engine/seaNavigation';
import { currentSeason } from '../engine/saisons';
import { embarquerDesVivres, rationsDuVivre, retirerDuVivre, type LotDeVivres } from '../engine/provisions';
import { idDe, type Id } from '../data/schemas/grammaire/ref';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDu } from '../engine/catalogueDu';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';

import { navigationAerienne } from '../engine/airNavigation';
import { brulerAuCombat, tientLeVentDeTempete } from './airVoyageFlow';
import { tomberDuCiel } from './altitudeDuVol';
import { encPerduParRound } from '../engine/shipCritical';
import { ouvrirLesCritiques, tetesDeLOp } from './critiqueDeNavire';
import type { FragmentDeTables } from './tablesPosees';
import { resoudreFlowTest } from '../engine/decisionDuTest';
import { dataLabel } from '../data/schemas/dataLabel';
import { refLabel } from '../data/schemas/catalogue/libelles';
import type { Flow } from '../data/schemas/defs-scenes/effets';
import { applyVesselCrewLoss, resolveShipUnits, roleParDefaut } from './shipCrew';
import { REGISTRES_DU_BORD, type CampaignVessel, type EtatObserve, type Jeu, type RegistreDuBord } from './etat';
import { combattreEnMer } from './voyageEnMer/abordage';
import { coqueDuNavireDeCampagne, ecrireLesEffetsDuNavire, peserLaCoque, persistHullWounds, voyageShip } from './voyageEnMer/coque';
import { croiserLePeril } from './voyageEnMer/gestionDesPerils';
import { apaiserLeCourant, entrerDansLeTourbillon } from './voyageEnMer/perils';
import { etapeDEquipage } from './voyageEnMer/equipage';
import { navireHostileEnVue } from './voyageEnMer/poursuite';
import { noteSeaLine } from './voyageEnMer/journal';
import { reparationTemporaireDuNavire } from './voyageEnMer/reparationTemporaire';
import { applyLeafOps, jouerDesOps } from './effets/ops';
import { comptePorteursDeSuite, confierLaSuite } from './effets/suites';
import { MAIN_RENDUE } from './effets/marche';
import { scheduleDelayedOps } from './effets/echeances';
import { metaDeBranche } from './effets/branches';
import { startCascade } from './cascade';
import { journaliser } from './combatLog';
import type { PorteurDuFlow } from './pendings/dialogue';
import { condCtx, membresDeLaCotisation } from './bourseFlow';
import { autrePortAuHasard, refusAQuai } from './portFlow';
import type { Get, Set } from './flowTypes';

/** La coque que visent les ops du navire : celle du voyage en cours (`enVoyage`), sinon celle du navire de campagne
 *  bâtie (`voyageShip`) ; `null` sans navire. PUR. */
export function navireVise(s: EtatObserve): { coque: Combatant; enVoyage: boolean } | null {
  const enVoyage = coqueDuNavireDeCampagne(s.travelPlan, s.vessel);
  if (s.travelPlan && enVoyage) return { coque: enVoyage, enVoyage: true };
  const bati = voyageShip(() => s);
  return bati ? { coque: bati.hull, enVoyage: false } : null;
}

/** La coque que vise une feuille, et l'écriture qui la persiste avec les lignes que ses ops ont dites. */
interface CoqueVisee { coque: Combatant; persister: (lignes: EntreeDuJournal[]) => void }

/** Le bateau que vise, au tour de campagne, une feuille `on: 'navire'` portée par le héros `porteurId`, du groupe sans porteur : celui de
 *  sa compagnie (`bateauDeLaCompagnie`) ; `undefined` sans lui. PUR. Lustria 83 l.131-146 */
export function bateauVise(s: Jeu & Partial<CatalogueDeLaPartie>, porteurId: string | undefined): { compagnie: IdDeCompagnie; bateau: BateauPossede } | undefined {
  const voyageurs = porteurId === undefined ? 'groupe' : voyageursDuHeros(s, porteurId);
  const compagnie = voyageurs === 'groupe' ? s.compagnieDuGroupe : voyageurs.compagnie;
  const bateau = s.tourDeCampagne ? bateauDeLaCompagnie(s, compagnie) : undefined;
  return bateau && { compagnie, bateau };
}

/** La coque du bateau possédé `bateau` de la compagnie `compagnie`, gardée au registre (`garderLaCoque`) ; sans Blessure, il coule
 *  (`detruireLaPossession`). Lustria 83 l.133 */
function coqueDuBateauVise(get: Get, set: Set, compagnie: IdDeCompagnie, bateau: BateauPossede): CoqueVisee {
  const coque = coqueDuBateau(bateau, get().catalogue);
  const persister = (): void => {
    const enRoute = get().tourDeCampagne?.trajets[compagnie]?.bateau === bateau.uid;
    set((s) => ({ possessions: s.possessions.map((p) => {
      if (p.uid !== bateau.uid || p.nature !== 'navire') return p;
      const garde = garderLaCoque(p, coque, get().catalogue);
      return enRoute ? repareEnRoute(p, garde) : garde;
    }) }));
    if (coque.wounds.current > 0 || get().possessions.find((p) => p.uid === bateau.uid)?.destroyed) return;
    const nom = nomDe(coque);
    get().ecrireAuJournal(entreeDeNarration(t(enRoute ? 'fleuve.bateauCoule.enRoute' : 'fleuve.bateauCoule', { nom })));
    get().ecrireAuJournal(detruireLaPossession(get, set, bateau.uid, { libelle: nom }));
  };
  return { coque, persister };
}

/** La coque visée par `navire`, au nom du héros `porteurId` : celle du bateau de sa compagnie (`bateauVise`), sinon celle du navire de
 *  campagne, avec au recap du jour en mer les lignes que ses ops ont dites ; `null` sans l'un ni l'autre. */
export function coqueVisee(get: Get, set: Set, porteurId?: string): CoqueVisee | null {
  const sien = bateauVise(get(), porteurId);
  if (sien) return coqueDuBateauVise(get, set, sien.compagnie, sien.bateau);
  const visee = navireVise(get());
  if (!visee) return null;
  const { coque } = visee;
  return { coque, persister: (lignes) => { persistHullWounds(get, set, coque); ecrireLesEffetsDuNavire(get, set, coque); noteSeaLine(get, set, lignes); } };
}

/** La coque en bataille que vise une feuille `on: 'navire'` : `cible` quand elle est un navire, sinon celle du navire de
 *  campagne. HEPG 46 l.137, l.175 */
export function coqueEnBataille(s: Jeu & Partial<CatalogueDeLaPartie>, cible: Combatant | undefined): Combatant | undefined {
  if (!s.battle) return undefined;
  return cible && estNavire(cible, catalogueDu(s)) ? cible : s.battle.combatants.find((c) => estLeNavireDeCampagne(c, s.vessel));
}

/** Le refus d'un geste sur le navire de campagne hors bataille : ni voyage à son bord ni escale où il est à quai
 *  (`refusAQuai`). PUR. HEPG 46 l.137, l.175 */
export const refusDuNavireVise = (s: Jeu): RaisonDuRefus | null => (navireVise(s)?.enVoyage ? null : refusAQuai(s));

/** La coque `id` que vise un dé tombé, et l'écriture qui la persiste : celle d'un bateau possédé, celle du navire de campagne
 *  (`coqueVisee`), sinon le véhicule du trajet ; `null` quand elle n'est plus là. EDOC 044 l.87-105 ; Lustria 83 l.133 */
export function coqueReprise(get: Get, set: Set, id: string): CoqueVisee | null {
  const bateau = get().possessions.find((p): p is BateauPossede => p.uid === id && p.nature === 'navire' && !p.destroyed);
  const compagnie = bateau && compagnieDeLaPossession(get(), bateau);
  if (bateau && compagnie) return coqueDuBateauVise(get, set, compagnie, bateau);
  const visee = coqueVisee(get, set);
  if (visee?.coque.id === id) return visee;
  const vehicule = get().travelPlan?.vehicle;
  if (vehicule?.id !== id) return null;
  return { coque: vehicule, persister: () => { const plan = get().travelPlan; if (plan) set({ travelPlan: { ...plan } }); } };
}

/** L'État d'un navire que ses bêtes ne mènent plus. TOS 24 l.11 */
const BETES_PERDUES = 'betes-perdues';

/** Les attelages qui mènent sur l'eau le véhicule `vehicleId` : le profil à Mouvement propre et la station de ses bêtes. */
const attelagesDuNavire = (vehicleId: string | undefined, cat: Catalogue) =>
  (entreeDe('vehicles', vehicleId, cat)?.propulsions ?? []).flatMap((profil) => {
    const station = entreeDe('propulsions', profil.propulsion.id, cat)?.station?.id;
    return 'betes' in profil && profil.m !== undefined && station ? [{ profil, station }] : [];
  });

/** Le SEUL écrivain de l'État des bêtes perdues : chaque navire mené par des bêtes le porte tant qu'aucun de ses attelages
 *  n'a son minimum en état, et le perd dès qu'un l'a ; en l'air, il tombe (`tomberDuCiel`). Une de `mortes` qui laisse son attelage incomplet joue sa `perte`.
 *  Au navire de campagne, les bêtes du groupe ; à toute autre coque engagée, son bord. TOS 24 l.11, l.19 */
export function tenirLesBetesDuNavire(get: Get, set: Set, mortes: readonly Combatant[]): void {
  const { battle, vessel, possessions, catalogue: cat, forgerUnId: idNeuf } = get();
  const duGroupe = () => possessions.flatMap((p) => (p.nature === 'bete' && (!p.destroyed || p.corps?.dead) && possessionLaOuEstLeGroupe(get(), { ...p, destroyed: undefined }) ? [laBeteEnJeu(get(), p)] : []));
  const tenir = (coque: Combatant): EntreeDuJournal[] => {
    const attelages = attelagesDuNavire(coque.creatureId, cat);
    if (!attelages.length) return [];
    const bord = estLeNavireDeCampagne(coque, vessel) ? duGroupe() : (battle?.combatants ?? []).filter((c) => coque.crewIds?.includes(c.id));
    const incomplets = attelages.filter(({ profil, station }) => exposedCrew(bord.filter((c) => c.station === station)).length < profil.betes.min);
    const arrete = incomplets.length === attelages.length;
    const jouer = (ops: readonly GameOp[]) => jouerDesOps(get, set, coque, ops, { idNeuf, auteurId: null, catalogue: cat });
    const tombe = arrete && !hasCondition(coque, BETES_PERDUES, cat);
    return [
      ...(arrete === hasCondition(coque, BETES_PERDUES, cat) ? []
        : arrete ? jouer([{ op: 'condition', id: { id: BETES_PERDUES }, value: 1 }]) : retirerLEtat(coque, BETES_PERDUES, 'tous', cat)),
      ...incomplets.flatMap(({ profil, station }) => (mortes.some((c) => c.station === station && bord.some((b) => b.id === c.id)) ? jouer(profil.perte ?? []) : [])),
      ...(tombe ? tomberDuCiel(get, set, coque).flatMap((l) => l) : []),
    ];
  };
  if (battle) {
    const lignes = battle.combatants.filter((c) => estNavire(c, cat)).flatMap(tenir);
    if (lignes.length) journaliser(get, set, [...lignes, ...resolveShipUnits(battle.combatants, cat)], 'etat');
    return;
  }
  const visee = vessel && attelagesDuNavire(vessel.vehicleId, cat).length ? coqueVisee(get, set) : null;
  const lignes = visee ? tenir(visee.coque) : [];
  if (!visee || !lignes.length) return;
  visee.persister(lignes);
  journaliser(get, set, lignes, 'etat');
}

/** Le RÉFÉRENT des formules du navire de campagne : sa coque, sa Taille (longueur, MDG 54 l.55) et la valeur de
 *  sa cargaison (MDG 79 l.166) ; `null` sans navire de campagne à coque. PUR. */
export function referentDuNavire(s: Jeu & Partial<CatalogueDeLaPartie>): Referent | null {
  const visee = navireVise(s);
  return visee && referentDeLaCoque(() => s, visee.coque, catalogueDu(s));
}

/** Référent d'une valeur de scène sans combattant (valeur liée `effets/ops.lierLaSuite`, op de la bourse du groupe, prix d'un
 *  service) payée par la cotisation `portee` : le navire de campagne (Taille, valeur de la cargaison) quand il y en a un,
 *  sinon le meneur du groupe, sinon, à la cotisation de la compagnie, son premier membre vivant ; `undefined` sans
 *  personne. MDG 79 l.165-166 ; MyEdO/game#5251 ; PUR. */
export function referentDeScene(s: Jeu & Partial<CatalogueDeLaPartie>, portee?: PorteeDeCotisation): Referent | undefined {
  const porteur = meneurDuMonde(s, catalogueDu(s)) ?? (portee === 'compagnie' ? membresDeLaCotisation(s, portee).find((h) => !h.dead) : undefined);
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
  tailleDuNavire: () => profilNavalDe(coque, cat)?.longueurM ?? 0,
  valeurCargaison: (lots) => (lots === 'illicite' ? valeurDesLotsIllicites(lire(), cat) : valeurDeLaCargaison(lire().vessel?.cargo ?? [])),
});

/** Résout UNE op de navire sur `coque`, ses dés posés, `faceDuPoste` celui des postes perdus ; rend ses lignes.
 *  `ctx.label` = la source de l'état posé, `jusqua` la minute où finit la feuille. */
export function appliquerOpDuNavire(get: Get, set: Set, coque: Combatant, o: OpABord, ctx: OpsCtx, faceDuPoste: number | undefined, jusqua: number | undefined): EntreeDuJournal[] {
  const cat = catalogueDu(ctx);
  const ref = referentDeLaCoque(get, coque, cat);
  const quantite = (formule: Formula) => resolveFormula(formule, ref, undefined, undefined, undefined, undefined, undefined, ctx, cat);
  const joursTires = (duree: Formula) => Math.max(0, Math.round(quantite(duree)));
  const source = sourceDuLot(ctx);
  const poser = (op: OpAppliquee, detail: Pick<FaitDEffet, 'lieu'> = {}): EntreeDuJournal[] =>
    [entreeDeFait(coque, { genre: 'effet', cible: coque.id, camp: campOf(coque), op, valeur: 1, ...detail }, source)];
  switch (o.op) {
    case 'jauge': {
      const vessel = garanti(get().vessel, o.op, 'navire de campagne de la coque visée');
      const { portees, entrees, sansObjet } = jouerLOpDeJauge(coque, vessel.jauges, o, { now: get().gameTime, jusqua, valeurDe: quantite, lancer: () => garanti(ctx.des?.get(cleDeDe(0, o.op)), o.op, 'dé de la jauge'), source, cat });
      set({ vessel: { ...vessel, jauges: portees } });
      return sansObjet ? [entreeSansObjet(coque, sansObjet)] : entrees;
    }
    case 'shipCritical': {
      const n = Math.max(0, Math.round(quantite(o.count)));
      return ouvrirLesCritiques(get, set, { ...(actorIn(get(), coque.id) ? { coqueId: coque.id } : {}), file: tetesDeLOp(o, n), ...(o.equipageEpargne ? { equipageEpargne: true } : {}) });
    }
    case 'navireMod': {
      const vessel = garanti(get().vessel, o.op, 'navire de campagne de la coque visée');
      const now = get().gameTime;
      const jours = typeof o.jusqua === 'string' ? undefined : joursTires(o.jusqua.jours);
      const echeance: ModificateurDuNavire['jusqua'] = o.jusqua === 'duree' ? garanti(jusqua, o.op, 'durée du Sort') : typeof o.jusqua === 'string' ? o.jusqua : now + (jours ?? 0) * MINUTES_PER_DAY;
      const mod: ModificateurDuNavire = {
        label: nomDeSource(ctx), ...(o.m !== undefined ? { m: o.m } : {}), ...(o.manDR !== undefined ? { manDR: o.manDR } : {}), ...(o.evite ? { evite: [...o.evite] } : {}), ...(o.intact ? { intact: true } : {}), jusqua: echeance,
      };
      set({ vessel: { ...vessel, modificateurs: [...modificateursActifs(vessel.modificateurs, now), mod] } });
      return poser(jours === undefined ? o : { ...o, jusqua: { jours } });
    }
    case 'meteoImposee': {
      const vessel = garanti(get().vessel, o.op, 'navire de campagne de la coque visée');
      const now = get().gameTime;
      const minutes = o.minutes !== undefined ? Math.max(0, Math.round(quantite(o.minutes))) : o.heures !== undefined ? Math.max(0, Math.round(quantite(o.heures))) * 60 : joursTires(garanti(o.jours, o.op, 'durée')) * MINUTES_PER_DAY;
      const label = nomDeSource(ctx);
      const meteo = {
        label, jusqua: now + minutes,
        ...(o.meteo ? { meteo: { ...o.meteo } } : {}),
        ...(o.ventInverse ? { ventInverse: true as const } : {}),
        ...(o.aggravation ? { aggravation: structuredClone(o.aggravation) } : {}), // #2097
      };
      set({ vessel: { ...vessel, meteosImposees: [...meteosActives(vessel.meteosImposees, now), meteo] } });
      const { minutes: enMinutes, heures, jours: _jours, ...posee } = o;
      return poser({ ...posee, ...(enMinutes !== undefined ? { minutes } : heures !== undefined ? { heures: minutes / 60 } : { jours: minutes / MINUTES_PER_DAY }) });
    }
    case 'cargaison': {
      if (o.perduePct !== undefined || o.perdueEnc !== undefined) {
        const { auFeu } = 'auFeu' in o ? o : {};
        const { vessel, possessions } = get();
        const vehicule = possessionEnJeu({ possessions }, coque.id);
        const porteur = vehicule?.nature === 'vehicule' ? vehicule : garanti(vessel, o.op, 'navire de campagne de la coque visée');
        const { lots, pertes } = o.perduePct !== undefined ? spoilCargoByPct(porteur.cargo ?? [], o.perduePct) : spoilCargoByEnc(porteur.cargo ?? [], quantite(o.perdueEnc), auFeu && ((l) => lotQuiBrule(l, cat)));
        if (porteur === vehicule) set({ possessions: possessions.map((p) => (p === vehicule ? { ...vehicule, cargo: lots } : p)) });
        else set({ vessel: vessel && { ...vessel, cargo: lots } });
        peserLaCoque(get);
        return faitsDeCargaison(get(), porteur.uid, pertes.map((p) => ({ ...p, enc: -p.enc })), cargoTotalEnc(lots), source);
      }
      const vessel = garanti(get().vessel, o.op, 'navire de campagne de la coque visée');
      if (o.perteAuDechargement !== undefined) {
        const perte = Math.max(0, Math.round(quantite(o.perteAuDechargement)));
        set({ vessel: { ...vessel, perteAuDechargement: perte } });
        return poser({ ...o, perteAuDechargement: perte });
      }
      const enc = Math.max(0, Math.round(quantite(o.enc)));
      if (!enc) return [];
      return embarquerLaCargaison(get, set, { ...tombe(cargaisonTrouvee(get(), ctx.des), o.op), enc }, source);
    }
    case 'provisions':
      if (o.gateesPct !== undefined) return gaterLesProvisions(get, set, coque, o.gateesPct, source, cat);
      if (o.rations !== undefined) return ajouterDesRations(get, set, joursTires(o.rations), o.vivre.id, source);
      if (o.eauTonneaux !== undefined) return ajouterDeLEau(get, set, o.eauTonneaux === 'pleins' ? 'pleins' : joursTires(o.eauTonneaux), source);
      return ajouterDesRations(get, set, joursTires(o.jours) * (shipboardSouls(get()).crew + shipboardSouls(get()).troupe), o.vivre.id, source);
    case 'equipage':
      return changerLEquipage(get, set, coque, variationDEquipage(get(), coque, o, cat), 'role' in o ? o.role?.id : undefined, 'sansSolde' in o ? o.sansSolde : undefined, faceDuPoste, sourceDuLot(ctx), cat);
    case 'perilDeMer':
      if (o.apaise) return apaiserLeCourant(get, set) ? poser(o) : [entreeDeSansObjet(dataLabel(nomDeSource(ctx)), { motif: 'zoneSansCible' })];
      return o.collision !== undefined ? croiserLePeril(get, set, coque, o.collision.id) : entrerDansLeTourbillon(get, set, o.tourbillon.id, nomDeSource(ctx));
    case 'navireHostile':
      return navireHostileEnVue(get, set, coque, o, nomDeSource(ctx));
    case 'combatEnMer':
      return combattreEnMer(get, set, o, nomDeSource(ctx));
    case 'commission': {
      const vessel = garanti(get().vessel, o.op, 'navire de campagne de la coque visée');
      const label = nomDeSource(ctx);
      const port = tombe(portDeLaCommission(get(), ctx.des), o.op);
      if (!port) return [entreeDeSansObjet(dataLabel(label), { op: 'commission' })];
      const brass = Math.max(0, Math.round(quantite(o.montant.brass)));
      set({ vessel: { ...vessel, commissions: [...(vessel.commissions ?? []), { label, placeId: port.id, brass }] } });
      return poser({ ...o, montant: { brass } }, { lieu: { id: port.id, nom: port.label } });
    }
    case 'constructeurDEscale': {
      const vessel = garanti(get().vessel, o.op, 'navire de campagne de la coque visée');
      set({ vessel: { ...vessel, constructeurDEscale: { value: o.value, duration: o.duration } } });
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

/** La cale du navire de campagne, de coque `coque`, perd `perdueEnc` par ses brèches. EER 014 l.66 */
function fuiteDeLaCale(get: Get, set: Set, coque: Combatant, perdueEnc: number): EntreeDuJournal[] {
  if (!perdueEnc) return [];
  const { forgerUnId: idNeuf, catalogue } = get();
  return appliquerOpDuNavire(get, set, coque, { op: 'cargaison', perdueEnc }, { idNeuf, auteurId: null, label: t('codex.fiche.rangeesDeCritiqueDeCoque'), catalogue }, undefined, undefined);
}

/** Ce que les Critiques `cles`, reçus hors bataille par le navire de campagne, vident d'un coup de sa cale. EER 014 l.66 */
export function viderLaCaleHorsBataille(get: Get, set: Set, coque: Combatant, cles: readonly string[]): EntreeDuJournal[] {
  const { battle, catalogue } = get();
  const parRound = battle ? 0 : encPerduParRound(cles, catalogue);
  return parRound ? fuiteDeLaCale(get, set, coque, parRound * navigationAerienne(catalogue).brecheHorsBataille.rounds) : [];
}

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  crochetsDeCombat: [{
    /** EER 014 l.66 */
    id: 'fuite-de-cargaison',
    phase: 'onRoundEnd',
    order: 22,
    run: ({ get, set, battle, sink }) => {
      const coque = battle.combatants.find((c) => estLeNavireDeCampagne(c, get().vessel));
      if (coque) for (const e of fuiteDeLaCale(get, set, coque, encPerduParRound(coque.critEntriesSuffered, get().catalogue))) sink(e, coque);
    },
  }, {
    /** EER 014 l.43 */
    id: 'charbon-du-vent',
    phase: 'onRoundEnd',
    order: 23,
    run: ({ get, set, battle, sink }) => {
      const coque = battle.combatants.find((c) => estLeNavireDeCampagne(c, get().vessel));
      if (coque && tientLeVentDeTempete(get(), coque)) for (const e of brulerAuCombat(get, set, coque)) sink(e, coque);
    },
  }],
} satisfies FragmentDeTables;

type DesTombes = ReadonlyMap<string, number> | undefined;

/** Le lot trouvé en mer : sa marchandise de saison et son prix de base. MDG 79 l.83, l.89, MDG 81 l.96-128 */
const cargaisonTrouvee = (s: Jeu & CatalogueDeLaPartie, des: DesTombes) => surLesDesTombes(des, (tirer) => {
  const { gameTime, catalogue } = s;
  const saison = currentSeason(gameTime, catalogue);
  const cargo = rollRandomCargo(saison, tirer('marchandise', t('op.marche.deMarchandise')), catalogue);
  return { cargoId: cargo.id, basePriceGold: cargoBasePrice(cargo, saison, tirer('prix', t('lm.de.prix', { cargaison: cargo.label })), catalogue) };
});

/** Le port où se touche une commission. MDG 79 l.179 */
const portDeLaCommission = (s: Jeu & CatalogueDeLaPartie, des: DesTombes) => surLesDesTombes(des, (tirer) => autrePortAuHasard(s, tirer('port', t('op.marche.dePort'))));

/** Ce que rendent des dés que la porte a tous fait tomber (`deQuiManque`). */
function tombe<T>(tire: { manque: DemandeDe } | { manque?: undefined; rendu: T }, op: string): T {
  if (tire.manque) throw new Error(`Op de navire « ${op} » jouée sans son dé « ${tire.manque.cle} ».`);
  return tire.rendu;
}

/** La variation d'effectif que porte l'op `o`, ses dés posés. MDG 79 l.81-85, l.164 ; MDG 77 l.11-20 */
const variationDEquipage = (s: Jeu, coque: Combatant, o: Extract<OpABord, { op: 'equipage' }>, cat: Catalogue): number =>
  (o.perdusPct !== undefined ? -Math.round(shipboardSouls(s).crew * o.perdusPct / 100)
    : Math.round(resolveFormula(o.delta, referentDeLaCoque(() => s, coque, cat), undefined, undefined, undefined, undefined, undefined, undefined, cat)));

/** Change l'effectif de `delta` marins (`applyVesselCrewLoss`), une perte aux postes que désigne la face `faceDuPoste` ; un gain au rôle `roleId`, au rôle par défaut
 *  (`roleParDefaut`) sans lui, entre au roster `crew`, ou à `recueillisSansSolde` jusqu'au prochain port ou au terme
 *  de la durée `sansSolde` (`jusqua`) ; un gain que les places ne portent pas en entier le dit (`entreeSansObjet`).
 *  MDG 79 l.81, l.85, l.176 ; MDG 72 l.11, MDG 77 l.11-20 */
function changerLEquipage(get: Get, set: Set, coque: Combatant, delta: number, roleId: string | undefined, sansSolde: 'jusquAuPort' | DureeEnJours | undefined, faceDuPoste: number | undefined, source: SourceDuFait | undefined, cat: Catalogue): EntreeDuJournal[] {
  const terme = sansSolde === undefined || sansSolde === 'jusquAuPort' ? {} : { jusqua: Math.round(get().gameTime + dureeEnJours(sansSolde, cat) * MINUTES_PER_DAY) };
  const { applique, variation } = applyVesselCrewLoss(get, set, -delta, delta <= 0 ? { postes: postesPerdus(get(), -delta, faceDuPoste) } : {
    role: roleId ?? garanti(roleParDefaut(get().catalogue), 'parDefaut', 'rôle d’équipage par défaut').id, registre: sansSolde ? 'recueillisSansSolde' : 'crew', ...terme,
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
 *  sauraient pas lier. PUR. MDG 79 l.164 */
export function scinderLeRetourDesMarins(flow: Flow, cle: string): { retrait: Flow; suite: Flow } {
  const [premier, ...etapes] = flow.kind === 'sequence' ? flow.etapes : [];
  const effet = premier?.kind === 'effet' ? premier.effet : undefined;
  const retrait = effet?.type === 'ops' && effet.on === 'navire' && effet.ops.length === 1 ? effet.ops[0] : undefined;
  const delta = retrait?.op === 'equipage' ? retrait.delta : undefined;
  const produit = typeof delta === 'object' && 'times' in delta ? delta.times : undefined;
  const lie = produit?.of;
  if (!premier || produit?.facteur !== -1 || typeof lie !== 'object'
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
 *  minute `maintenant`. Immuable. MDG 79 l.164 */
export function lierLesRetoursDesMarins(suite: Flow, cle: string, avant: RegistresDuRetour, apres: RegistresDuRetour | null, maintenant: number, cat: Catalogue): Flow {
  const pertes = Math.max(0, nombreDInscrits(avant) - (apres ? nombreDInscrits(apres) : 0));
  const retours = opsDeRetourDEquipage(avant, apres, pertes, maintenant, cat);
  return reecrireLesOps(suite, (o) => estRetourLie(o, cle) ? retours : o);
}

/** Les postes (rôle, terme) débités entre les deux registres, puis les marins génériques, à hauteur du retour, chaque
 *  rôle jugé sous `cat` ; un recueilli à terme revient pour les jours qui lui restent à `maintenant`. MDG 79 l.81, l.164 */
export function opsDeRetourDEquipage(avant: RegistresDuRetour | null, apres: RegistresDuRetour | null, nombre: number, maintenant: number, cat: Catalogue): GameOp[] {
  const retours: GameOp[] = [];
  let restants = nombre;
  for (const registre of REGISTRES_DU_BORD) {
    const pertes = new Map<string, Omit<CrewHireATerme, 'count'> & { perdus: number }>();
    for (const [lignes, signe] of [[avant?.[registre], 1], [apres?.[registre], -1]] as const) {
      for (const { role: roleId, jusqua, count } of (lignes ?? []) as readonly CrewHireATerme[]) {
        const cle = `${roleId}@${jusqua ?? ''}`;
        pertes.set(cle, { role: roleId, jusqua, perdus: (pertes.get(cle)?.perdus ?? 0) + signe * count });
      }
    }
    for (const { role: roleId, jusqua, perdus } of pertes.values()) {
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
 *  sur la coque `coque`, chacun au total de ce vivre après lui, sous `source`. MDG 76 l.5 */
export function faitsDesVivres(coque: Combatant, avant: readonly LotDeVivres[], apres: readonly LotDeVivres[], source: SourceDuFait | undefined, cat: Catalogue): EntreeDuJournal[] {
  return [...new Set([...avant, ...apres].map((l) => l.vivre))].flatMap((vivre) => {
    const total = rationsDuVivre(apres, vivre);
    const valeur = total - rationsDuVivre(avant, vivre);
    return valeur ? [entreeDeFait(coque, faitDePossession(coque, { trapping: vivre, nom: refLabel('trappings', { id: vivre }, undefined, cat) }, valeur, total), source)] : [];
  });
}

/** Gâte `pct` % des provisions à bord : les rations de chaque héros (`retirerLesUnites`), puis chaque vivre de la cale
 *  (`vessel.provisions`, du lot le plus vieux au plus jeune) sur la coque `coque`, arrondi à l'entier inférieur par vivre
 *  et par héros, leurs faits dits sous `source`. MDG 79 l.67 */
function gaterLesProvisions(get: Get, set: Set, coque: Combatant, pct: number, source: SourceDuFait | undefined, cat: Catalogue): EntreeDuJournal[] {
  const lignes: EntreeDuJournal[] = [];
  const restes = Object.fromEntries(get().party.flatMap((h) => {
    const rations = (h.items ?? []).filter((i) => isRation(i, cat));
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

/** Ajoute `n` rations (jours-homme) de `vivre` à la cale, leur fait dit sous `source`. MDG 79 l.75, l.88, l.95 ;
 *  MDG 76 l.5, l.11-18 */
export function ajouterDesRations(get: Get, set: Set, n: number, vivre: Id<'trapping'>, source: SourceDuFait | undefined): EntreeDuJournal[] {
  const vessel = garanti(get().vessel, 'provisions', 'navire de campagne de la coque visée');
  if (vessel.provisions == null) return [entreeDeSansObjet(nomDuNavire(vessel, get().catalogue), { op: 'provisions', suivi: 'vivres' })];
  const provisions = embarquerDesVivres(vessel.provisions, vivre, n, get().gameTime);
  set({ vessel: { ...vessel, provisions } });
  return faitsDesVivres(garanti(navireVise(get()), vessel.uid, 'coque du navire de campagne').coque, vessel.provisions, provisions, source, get().catalogue);
}

/** Embarque le lot `lot` à la cale, son fait dit sous `source`. MDG 81 l.13-25 */
export function embarquerLaCargaison(get: Get, set: Set, lot: Omit<CargoLot, 'uid'>, source: SourceDuFait | undefined): EntreeDuJournal[] {
  const vessel = garanti(get().vessel, 'cargo', 'navire de campagne de la coque visée');
  const cale = [...(vessel.cargo ?? []), { uid: get().forgerUnId('it'), ...lot }];
  set({ vessel: { ...vessel, cargo: cale } });
  return faitsDeCargaison(get(), vessel.uid, [{ cargoId: lot.cargoId, enc: lot.enc }], cargoTotalEnc(cale), source);
}

/** Embarque `n` tonneaux d'eau douce, ou remplit ceux du bord (`tonneauxDuBord`), leur fait dit sous `source`. MDG 79 l.75 ; MDG 76 l.9 ;
 *  MDG 11 l.39 */
export function ajouterDeLEau(get: Get, set: Set, n: number | 'pleins', source: SourceDuFait | undefined): EntreeDuJournal[] {
  const vessel = garanti(get().vessel, 'provisions', 'navire de campagne de la coque visée');
  if (vessel.waterLitres == null) return [entreeDeSansObjet(nomDuNavire(vessel, get().catalogue), { op: 'provisions', suivi: 'eauDouce' })];
  const cat = get().catalogue, litres = (n === 'pleins' ? tonneauxDuBord(vessel, cat) : n) * litresParTonneau(cat) - (n === 'pleins' ? vessel.waterLitres : 0);
  set({ vessel: { ...vessel, waterLitres: vessel.waterLitres + litres } });
  const coque = garanti(navireVise(get()), vessel.uid, 'coque du navire de campagne').coque;
  return litres ? [entreeDeFait(coque, faitDeChargement(coque, 'eauDouce', litres, vessel.waterLitres + litres), source)] : [];
}

/**
 * Ouvre le TEST D'ÉQUIPAGE d'un nœud `test` de Flow (`crewTestType`) : l'étape à participants du voyage
 * (`etapeDEquipage`), dont l'applier `testDEquipage` (`voyageEnMer/equipage.ts`) joue la branche du verdict
 * puis `after`. Son enjeu est celui que le Test nomme (`flowTestSchema`). `false` : aucun marin
 * apte à bord, l'appelant joue l'échec. MDG 72 l.34 ; MDG 79 l.59
 */
export function ouvrirLeTestDEquipage(get: Get, set: Set, node: Extract<Flow, { kind: 'test' }>, label: string, porteur?: PorteurDuFlow): boolean {
  const { crewTestType, stake } = node.test;
  const type = garanti(crewTestType, label, 'type de Test d’équipage');
  const cc = condCtx(get);
  const { difficulty } = resoudreFlowTest(node.test, { cc });
  const st = etapeDEquipage(get, type, 'testDEquipage', garanti(stake, label, 'enjeu du Test d’équipage'), { difficulty, ...surLeDRDuJeteur(node.test, cc, get().catalogue) });
  if (!st) return false;
  // MDG 69 l.15
  const reparation = entreeDe('crewTestTypes', type, get().catalogue)?.steering ? reparationTemporaireDuNavire(get, get().travelPlan?.vehicle, st.id) : undefined;
  startCascade(get, set, {
    title: dataLabel(label), icon: 'voyage/ancre', purpose: 'test',
    steps: [{ ...st, ...(node.test.drRequis ? { requireSL: node.test.drRequis } : {}), meta: { ...st.meta, ...metaDeBranche(node, label, porteur) } }, ...(reparation ? [reparation] : [])],
  });
  return true;
}

/** Les dés tombés pour la première op d'une feuille du navire, et l'ouverture de celui qui lui manque : la feuille `reste` se
 *  rejoue quand il tombe, dans la grappe des dés déjà tombés (`suite`) ou dans une neuve, sous le Flow de `porteur`. #7587 */
export interface PorteDuNavire {
  porteur?: PorteurDuFlow;
  des: ReadonlyMap<string, number>;
  ouvrir: (demande: DemandeDe, reste: EffectOp, suite: boolean) => void;
}

/** La clé du dé qui désigne les postes que perd l'équipage. MDG 79 l.81, l.164 */
const CLE_DES_POSTES = 'postes';

/** Le premier dé que l'op `o` attend encore de la porte, `posee` la même op aux dés tombés `des` : ceux de ses champs, puis ceux
 *  que dit l'état du monde. */
function deQuiManque(get: Get, coque: Combatant, o: GameOp, posee: GameOp, ctx: OpsCtx, des: ReadonlyMap<string, number>): DemandeDe | undefined {
  const { vessel } = get();
  const manque = demandesDeDes([o], { ...coque, ...(vessel ? { jauges: vessel.jauges } : {}) }, ctx).find((d) => !des.has(d.cle));
  if (manque) return manque;
  if (posee.op === 'cargaison') return posee.enc === 0 || posee.enc === undefined ? undefined : cargaisonTrouvee(get(), des).manque;
  if (posee.op === 'commission') return portDeLaCommission(get(), des).manque;
  if (posee.op !== 'equipage' || des.has(CLE_DES_POSTES)) return undefined;
  const spec = deDesPostesPerdus(get(), -variationDEquipage(get(), coque, posee, catalogueDu(ctx)));
  return spec && { cle: CLE_DES_POSTES, spec, libelle: t('op.equipage.dePostes') };
}

/** Applique la feuille `e` (`on: 'navire'`) au navire de campagne, ou à la coque `enBataille` (`coqueEnBataille`), que la fin
 *  de la bataille persiste ; ses ops dans l'ordre authoré, ses dés à la `porte` ; rend les lignes du journal (aussi posées
 *  au recap du jour en mer). */
export function appliquerAuNavire(get: Get, set: Set, e: EffectOp, base: OpsCtx, porte?: PorteDuNavire, enBataille?: Combatant): EntreeDuJournal[] {
  const visee = enBataille ? { coque: enBataille, persister: () => {} } : coqueVisee(get, set, porte?.porteur?.heroId);
  if (!visee) return [entreeDeConsequencePerdue(sourceDuLot(base) ?? { libelle: dataLabel(nomDeSource(base)) }, 'navire')];
  const { coque, persister } = visee;
  const ctx: OpsCtx = { ...base, hull: coque, catalogue: get().catalogue };
  const lignes: EntreeDuJournal[] = [];
  let des: ReadonlyMap<string, number> = porte?.des ?? new Map();
  let pures: GameOp[] = [];
  const file = [...e.ops];
  const confierLeReste = (): void => {
    if (file.length) confierLaSuite(set, [{ verbe: 'reprendreFlow', flow: flowFromEffects([{ ...e, ops: file.splice(0) }]), label: nomDeSource(ctx), ...(porte?.porteur ? { porteur: porte.porteur } : {}), ...(ctx.issue === undefined ? {} : { issue: ctx.issue }) }]);
  };
  /** `false` : leurs dés sont à la porte, le reste de la file leur est confié. */
  const jouerLesPures = (): boolean => {
    if (!pures.length) return true;
    const issue = applyLeafOps(get, set, get().battle?.combatants.find((c) => estLeNavireDeCampagne(c, get().vessel)) ?? coque, { ...e, ops: pures }, ctx);
    if (issue === MAIN_RENDUE) { persister([]); confierLeReste(); return false; }
    persister(issue);
    lignes.push(...issue);
    pures = [];
    return true;
  };
  while (file.length) {
    const o = file[0];
    const table = estTableDuNavire(o);
    if (!table && !estOpABord(o) && o.op !== 'delayed') { pures.push(o); file.shift(); continue; }
    if (!jouerLesPures()) return lignes;
    if (o.op === 'jauge' && enBataille && !estLeNavireDeCampagne(enBataille, get().vessel)) {
      lignes.push(entreeDeConsequencePerdue(sourceDuLot(base) ?? { libelle: dataLabel(nomDeSource(base)) }, 'navire'));
      file.shift();
      continue;
    }
    const posee = structuredClone(o);
    poserLesDes([posee], des);
    const depliee = table ? tablesDepliees([o], ctx, des) : undefined;
    const manque = depliee ? depliee.manque : deQuiManque(get, coque, o, posee, ctx, des);
    if (manque) {
      garanti(porte, o.op, 'porte des dés du navire').ouvrir(manque, { ...e, ops: [...file] }, des.size > 0);
      return lignes;
    }
    const tombes = des;
    des = new Map();
    file.shift();
    if (depliee && !depliee.manque) { file.unshift(...depliee.ops); continue; }
    if (posee.op === 'delayed') { scheduleDelayedOps(get, set, coque, posee, { now: get().gameTime, label: nomDeSource(ctx), source: ctx.source, drs: ctx }, { on: 'navire' }); continue; }
    if (!estOpABord(posee)) continue;
    const avant = comptePorteursDeSuite(get());
    const dites = appliquerOpDuNavire(get, set, coque, posee, { ...ctx, des: tombes }, tombes.get(CLE_DES_POSTES), e.untilTime ?? ctx.defaultUntilTime);
    noteSeaLine(get, set, dites);
    lignes.push(...dites);
    if (comptePorteursDeSuite(get()) > avant) { confierLeReste(); return lignes; }
  }
  jouerLesPures();
  return lignes;
}
