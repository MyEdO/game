/**
 * LE CRITIQUE D'UN NAVIRE À LA PORTE : sa Localisation, sa rangée, puis chaque dé que la rangée demande, une étape par
 * dé ; la rangée s'applique au dernier tombé, et le Critique suivant de la file s'ouvre derrière elle. Une chaîne pour la
 * bataille, la traversée et l'escale. MDG 13 l.568-584, l.656-702 ; MSRC 07 l.48-94 ; EER 014 l.49-103 ; #6389
 */
import { dataLabel } from '../data/schemas/dataLabel';
import { seDeplace } from '../engine/coque';
import { combatStakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { critiquesDeLaTable, documentsDeCritiques } from '../data/schemas/catalogue/shipCriticals';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { refCouvre, type RefDesignee } from '../data/schemas/grammaire/ref';
import { conditionLockCtx } from '../engine/actorView';
import { stacks } from '../engine/conditions';
import type { DerivationDeTouche } from '../engine/combat';
import type { Applique } from '../engine/faits';
import { evalCondition } from '../engine/flowCore';
import { entreeDeConsequencePerdue, entreeDeSansObjet } from '../engine/journal';
import { nomDe } from '../engine/nom';
import type { OpsCtx } from '../engine/ops';
import { propulsionsDuNavire, rigDuNavire, tableDeLaCoque } from '../engine/shipBuild';
import {
  appliquerCritiqueDeNavire, DE_DES_CRITIQUES_DE_COQUE, demandesDuCritique, lireCritiqueDeNavire, occupantsExposes,
} from '../engine/shipCritical';
import { findTableEntry } from '../engine/tables';
import { getTestPolicy } from '../engine/testPolicy';
import { isAstoundingFailure, isDoubleRoll } from '../engine/tests';
import type { Combatant, HitLocation } from '../engine/types';
import type { OrigineCritique } from '../engine/critical';
import { t } from '../i18n';
import { garanti } from '../lib/garanti';
import { memoParIdentite } from '../lib/memoParIdentite';
import { altitudePerdue, perdreDeLAltitude } from './airVoyageFlow';
import { accueilDuMonde, pushStep, type TableStepDef } from './cascade';
import { cloturer, drainPendingLog, emettreHorsSurete } from './combatEffects';
import { journaliser } from './combatLog';
import { apresLeCritiqueDe, cloreLaReprise, frapperLeMarin } from './combatFlow';
import { touchActors } from './combatOrParty';
import type { Jeu } from './etat';
import type { Get, Set } from './flowTypes';
import { actorIn, coqueParId, equipageApte } from './monde/combatants';
import { estLeNavireDeCampagne } from './monde/coqueDeCampagne';
import { brulerHorsDuRound } from './incendieDeCoque';
import { navireVise, viderLaCaleHorsBataille } from './navireOps';
import type { CascadeStep, CascadeStepMeta, DeviationCtx } from './pendings';
import { jouerLesVictimes, subirUnProbleme } from './problemeDeVehicule';
import { dieStep, stepPrecision, tableStep, testeurDOffice } from './rollSeam';
import type { BuiltCascadeStep } from './stepBrand';
import { holeBoat } from './riverVoyageFlow';
import { noteSeaLine, persistHullWounds, VOIE_D_EAU } from './seaVoyageFlow';
import { tableDeLocalisationDeNavire, tablesDeLocalisationDeNavire } from './tablesDeLocalisation';
import { crochetsDeBlessure } from './combat/perteHorsCoup';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = ['localisationDeNavire', 'critiqueDeNavire', 'deDuCritiqueDeNavire'] as const;

/** Le coup qui cause le premier Critique d'une file : son contexte, sa Localisation sur la cible, d'où naît la Blessure. */
export interface CoupSurLaCoque {
  ctx: DeviationCtx;
  lieu: HitLocation;
  origine: OrigineCritique;
}

/** LA FILE des Critiques d'un navire, et ce qui est déjà tombé pour sa tête. */
export interface FileDeCritiques {
  /** La coque en bataille ou du trajet ; absente, le navire de campagne (`navireVise`). */
  coqueId?: string;
  auteurId?: string;
  /** `parDefaut` : la localisation par défaut de la table de la coque, celle de tout Critique `aTirer` sans tirage. */
  file: readonly (NonNullable<DerivationDeTouche['emplacement']> | 'aTirer' | 'parDefaut')[];
  /** Le côté de la coque d'où vient l'attaque, quand l'auteur de la file le connaît. EER 014 l.49 */
  cote?: Parameters<typeof tableDeLocalisationDeNavire>[2];
  /** L'équipage n'encaisse rien de cette file. MDG 15 l.49-51 */
  equipageEpargne?: true;
  coup?: CoupSurLaCoque;
  /** De la tête : le coup à l'Équipage retombé sur elle, le dé de sa rangée, les dés que la rangée a demandés. */
  repliSansExpose?: true;
  de?: number;
  des?: Readonly<Record<string, number>>;
}

/** L'id tirable des Critiques du document `document`. */
const tableDesCritiques = (document: string): string => `critique-de-coque-${document}`;

/** Les tables de Critique de coque à dé, une par document. MDG 13 l.664, l.694-766 */
const tablesDesCritiques = memoParIdentite((cat: Catalogue) => new Map<string, TableStepDef>(
  documentsDeCritiques(cat).flatMap(({ document, tirage }): [string, TableStepDef][] => (tirage ? [[tableDesCritiques(document.id), {
    label: dataLabel(document.label),
    die: tirage.die,
    rows: [...tirage.rows],
    lines: (die) => [findTableEntry(tirage.rows, die).label],
    entryCategory: 'rangeesDeCritiqueDeCoque',
  }]] : [])),
));

/** La coque de la file et son équipage, relus à chaque étape ; `null` quand la coque a disparu. */
function coqueDeLaFile(get: Get, { coqueId }: FileDeCritiques): { coque: Combatant; equipage: Combatant[] } | null {
  const etat = get();
  if (coqueId === undefined) {
    const visee = navireVise(etat);
    return visee && { coque: visee.coque, equipage: etat.party };
  }
  const coque = coqueParId(etat, coqueId);
  if (!coque) return null;
  return { coque, equipage: enScene(etat, coqueId) ? (coque.crewIds ?? []).flatMap((id) => actorIn(etat, id) ?? []) : etat.party };
}

/** La coque `coqueId` tient-elle la scène ou la bataille ? Celle du trajet porte le groupe. */
const enScene = (etat: Jeu, coqueId: string | undefined): coqueId is string => coqueId !== undefined && !!actorIn(etat, coqueId);

type EtapeDeCoque = (commun: { meta: CascadeStepMeta; actorId?: string; worldOwner?: boolean }, index: number) => BuiltCascadeStep | undefined;

/** Met à la porte l'`etape` d'un dé de la coque `coqueId` : à elle quand elle tient la scène ou la bataille, au monde sinon. */
export function pousserPourLaCoque(get: Get, set: Set, coqueId: string | undefined, meta: CascadeStepMeta, etape: EtapeDeCoque): void {
  const porteur = enScene(get(), coqueId) ? { actorId: coqueId } : { worldOwner: true };
  pushStep(set, (index) => etape({ ...porteur, meta: { differeLaSuite: true, ...meta } }, index), accueilDuMonde);
}

function pousser(get: Get, set: Set, f: FileDeCritiques, etape: EtapeDeCoque): void {
  const critiquesDeNavire = { ...f, file: f.file.map((tete) => (typeof tete === 'string' ? tete : { id: tete.id, ...(tete.piece === undefined ? {} : { piece: tete.piece }) })) };
  pousserPourLaCoque(get, set, f.coqueId, { critiquesDeNavire }, etape);
}

/** OUVRE la file `f` à la porte : le premier dé que sa tête attend, ou, quand elle n'en attend aucun, son application puis
 *  la suite. Rend les entrées de ce qui s'est appliqué sans dé. */
export function ouvrirLesCritiques(get: Get, set: Set, f: FileDeCritiques): Applique {
  const [tete, ...reste] = f.file;
  if (!tete) return get().battle ? [] : brulerHorsDuRound(get, set);
  const visee = coqueDeLaFile(get, f);
  if (!visee) return [entreeDeConsequencePerdue({ libelle: t('step.critiqueNavire') }, 'navire')];
  const { coque, equipage } = visee;
  const { catalogue: cat } = get();
  const table = tableDeLaCoque(coque, cat);
  const sansTable = (): Applique => [
    entreeDeSansObjet(nomDe(coque), { motif: 'critiqueEcartee', cause: 'sansTable' }), ...ouvrirLesCritiques(get, set, suiteDeLaFile(f, reste)),
  ];
  if (tete === 'aTirer' && !table?.tirage && table?.parDefaut) return ouvrirLesCritiques(get, set, { ...f, file: ['parDefaut', ...reste] });
  if (tete === 'aTirer') {
    const vehicule = entreeDe('vehicles', coque.creatureId, cat);
    const tableId = tableDeLocalisationDeNavire(table, vehicule ? rigDuNavire(vehicule, cat) : null, f.cote);
    if (!tableId) return sansTable();
    pousser(get, set, f, (commun, index) => tableStep({
      ...commun, id: `localisation-de-navire-${index}`, kind: 'localisationDeNavire', icon: 'journal/critique',
      label: stepPrecision(t('step.critiqueNavire'), t('step.localisation')),
      table: { tableId },
      stake: combatStakeRef('navire-localisation', undefined, cat),
    }));
    return [];
  }
  if (tete === 'parDefaut') return table?.parDefaut ? ouvrirLesCritiques(get, set, { ...f, file: [table.parDefaut, ...reste] }) : sansTable();
  if (entreeDe('localisationsDeCoque', tete.id, cat)?.frappeEquipage) return critiqueSurLEquipage(get, set, f, tete.id);
  // EW 19 l.126-130
  const parDefaut = table?.parDefaut && critiquesDeLaTable(table.id, table.parDefaut.id, cat);
  const critiques = table && (critiquesDeLaTable(table.id, tete.id, cat)
    ?? (parDefaut?.document.entries.some((r) => r.siVise?.some((v) => v.localisation.id === tete.id)) ? parDefaut : undefined));
  if (!table || !critiques) return sansTable();
  if (critiques.tirage && f.de === undefined) {
    const { document } = critiques;
    pousser(get, set, f, (commun, index) => tableStep({
      ...commun, id: `critique-de-navire-${document.id}-${index}`, kind: 'critiqueDeNavire', icon: 'journal/critique',
      label: stepPrecision(t('step.critiqueNavire'), refLabel('localisationsDeCoque', document.localisation, undefined, cat)),
      table: { tableId: tableDesCritiques(document.id) },
      stake: combatStakeRef('navire-critique', undefined, cat),
    }));
    return [];
  }
  const lu = lireCritiqueDeNavire(critiques, f.de ?? null, cat, tete);
  const remplacee: Applique = f.des || !lu.remplacee ? [] : [entreeDeSansObjet(nomDe(coque), { motif: 'critiqueEcartee', cause: 'visee', rangee: lu.remplacee })];
  if (!f.des && lu.relanceSi && evalCondition(lu.relanceSi, conditionLockCtx(coque, cat), cat)) {
    const { de: _, ...relance } = f;
    return [...remplacee, entreeDeSansObjet(nomDe(coque), { motif: 'critiqueEcartee', cause: 'relance', rangee: lu.critique.rangee.id }), ...ouvrirLesCritiques(get, set, relance)];
  }
  const probleme = seDeplace(coque) ? lu.problemeEnMarche : undefined;
  const crit = probleme ? { ...lu, ops: [], crewHit: undefined } : lu;
  const auteurId = f.auteurId ?? null;
  const ctx: OpsCtx = { idNeuf: get().forgerUnId, crew: equipage, auteurId, catalogue: cat };
  const des = new Map(Object.entries(f.des ?? {}));
  const manque = demandesDuCritique(crit, coque, f.equipageEpargne, ctx).find((d) => !des.has(d.cle));
  if (manque) {
    pousser(get, set, f, ({ meta, ...commun }, index) => dieStep({
      ...commun, id: `de-du-critique-de-navire-${manque.cle}-${index}`, kind: 'deDuCritiqueDeNavire', icon: 'navigation/des',
      label: manque.libelle, spec: manque.spec, ...(manque.unite ? { unite: manque.unite } : {}),
      stake: combatStakeRef('navire-critique', { entryId: crit.critique.rangee.id, entryCategory: crit.critique.rangee.category }, cat),
      meta: { ...meta, opsDeCle: manque.cle },
    }));
    return remplacee;
  }
  const { vessel, travelPlan, battle } = get();
  const moteurAtteint = moteursDuNavire(coque, cat).some(({ moteur }) => moteur.id === tete.id);
  if (f.coqueId === undefined) coque.critEntriesSuffered = vessel?.criticals;
  const frappee = { ...coque, critEntriesSuffered: [...(coque.critEntriesSuffered ?? []), crit.critique.rangee.id] };
  if (!des.has('altitudePerdue') && altitudePerdue(get, frappee, { id: 'altitudePerdue', worldOwner: true })) {
    pousser(get, set, f, ({ meta, ...commun }, index) => altitudePerdue(get, frappee, {
      ...commun, id: `altitude-perdue-${crit.critique.rangee.id}-${index}`,
      stake: combatStakeRef('navire-critique', { entryId: crit.critique.rangee.id, entryCategory: crit.critique.rangee.category }, cat),
      meta: { ...meta, opsDeCle: 'altitudePerdue' },
    }));
    return [];
  }
  const deCampagne = f.coqueId === undefined || estLeNavireDeCampagne(coque, vessel);
  if (enScene(get(), f.coqueId)) coque.criticalWounds = (coque.criticalWounds ?? 0) + 1;
  const dejaSubis = coque.critEntriesSuffered?.length ?? 0;
  const voiesAvant = stacks(coque, VOIE_D_EAU, cat);
  const auMoteur = mecanicienDOffice(coque, equipage, tete.id, cat);
  const { conditions, jauges } = structuredClone({ conditions: coque.conditions, jauges: coque.jauges });
  const issue = appliquerCritiqueDeNavire(coque, equipage, crit, ctx.idNeuf, auteurId, { shrapnelHit: table.shrapnelHit, des, equipageEpargne: f.equipageEpargne, repliSansExpose: f.repliSansExpose, now: get().gameTime, crochets: crochetsDeBlessure(get, set) }, cat);
  const applique: Applique = [...remplacee, ...issue.lines];
  const neufs = coque.critEntriesSuffered?.slice(dejaSubis) ?? [];
  if (vessel && deCampagne && (neufs.length || issue.perdues.length)) {
    set({ vessel: {
      ...vessel, criticals: [...(vessel.criticals ?? []), ...neufs],
      ...(issue.perdues.length ? { upgrades: (vessel.upgrades ?? []).filter(({ id }) => !issue.perdues.some((p) => p.id === id)) } : {}),
    } });
    applique.push(...viderLaCaleHorsBataille(get, set, coque, neufs));
  }
  applique.push(...perdreDeLAltitude(get, set, coque, des.get('altitudePerdue') ?? 0));
  set(touchActors(get()));
  if (!enScene(get(), f.coqueId)) persistHullWounds(get, set, coque);
  const { crewHit } = issue;
  if (crewHit && !crewHit.victims.length && crit.crewHit && 'stations' in crit.crewHit.crewTarget && auMoteur) crewHit.victims.push(auMoteur.id);
  if (probleme) subirUnProbleme(get, set, coque, { op: 'subirUnProbleme', id: probleme });
  const { coup } = f.coup?.ctx ?? {};
  if (crewHit) {
    applique.push(...jouerLesVictimes(get, set, {
      id: `equipage-touche-${crit.critique.rangee.id}`, victimes: crewHit.victims.flatMap((id) => equipage.find((c) => c.id === id) ?? []),
      ops: crewHit.ops, ctx: { idNeuf: ctx.idNeuf, auteurId, ...(f.coqueId === undefined ? {} : { hull: coque }), ...(coup?.mode === 'melee' ? { degatsDuCoup: coup.res.damage } : {}) },
      testFlow: crewHit.testFlow, ctxDeLEpreuve: { idNeuf: ctx.idNeuf, auteurId, label: crit.label, hull: coque }, ...(moteurAtteint ? { horsOrdres: true as const } : {}),
    }));
  }
  emettreHorsSurete(get, set, coque, { etat: { conditions, jauges }, dUnServant: false });
  if (f.coup) {
    const auteur = f.auteurId === undefined ? undefined : actorIn(get(), f.auteurId);
    apresLeCritiqueDe({ get, set, auteur, cible: coque, lieu: f.coup.lieu, log: applique, ctx: f.coup.ctx })('subie', f.coup.origine);
  }
  applique.push(...drainPendingLog(get, set).map((e) => e.entree));
  if (stacks(coque, VOIE_D_EAU, cat) > voiesAvant) applique.push(...holeBoat(get, set, coque));
  const enPlus = Array.from({ length: des.get(DE_DES_CRITIQUES_DE_COQUE) ?? 0 }, () => 'parDefaut' as const);
  const ebranles = entreeDe('localisationsDeCoque', tete.id, cat)?.ebranleLeMoteur
    ? moteursDuNavire(coque, cat).map(({ moteur }) => ({ id: moteur.id })) : [];
  const suite = suiteDeLaFile(f, [...(crit.deuxFois ? [{ id: critiques.document.localisation.id }] : []), ...ebranles, ...(crit.critiquesA ?? []).map((id) => ({ id })), ...enPlus, ...reste]);
  applique.push(...ouvrirLesCritiques(get, set, crit.deuxFois ? { ...suite, de: f.de } : suite));
  // La panne passe avant le reste du jour : l'équipage du bord y répond dès sa rangée appliquée. MDG 12 l.329-348
  if (!battle && travelPlan?.vehicle === coque && moteurAtteint) cloturer(get, set, undefined, [{ verbe: 'secourirLaCoque', meta: { hullId: coque.id, urgence: true } }]);
  return applique;
}

/** Les moteurs des propulsions de `coque`, et la Compétence de chacune. MDG 12 l.311-313 ; MSRC 12 l.255 */
const moteursDuNavire = (coque: Combatant, cat: Catalogue) =>
  propulsionsDuNavire(coque.creatureId, coque.upgrades, undefined, cat).flatMap(({ propulsion: { moteur }, competence }) => (moteur ? [{ moteur, competence }] : []));

/** Qui s'occupe du moteur que `localisation` frappe quand nul n'en tient la station : le meilleur de l'équipage apte à la
 *  Compétence de sa propulsion. MDG 12 l.326 ; MDG 14 l.39 ; MSRC 12 l.261 */
function mecanicienDOffice(coque: Combatant, equipage: Combatant[], localisation: string, cat: Catalogue): Combatant | undefined {
  const moteur = moteursDuNavire(coque, cat).find((m) => m.moteur.id === localisation);
  const aptes = equipageApte(equipage);
  return moteur && (testeurDOffice({ membres: aptes, sansSoutien: true }, { skill: moteur.competence }, 'role', cat)?.actor ?? aptes[0]);
}

/** Le Test de la Compétence `teste` sur la coque `coqueId`, manqué sur un double ou un Échec Stupéfiant, tire un Critique au
 *  moteur de chaque propulsion qu'elle meut. MDG 12 l.313 ; MSRC 12 l.255 */
function eprouverLeMoteur(get: Get, set: Set, coqueId: string, teste: RefDesignee, { reussi, sl, roll }: { reussi: boolean; sl: number; roll: number }): Applique {
  const { catalogue: cat } = get();
  const coque = coqueParId(get(), coqueId);
  if (!coque || reussi || !(isDoubleRoll(roll) || isAstoundingFailure(reussi, sl, getTestPolicy(cat).paliers))) return [];
  return ouvrirLesCritiques(get, set, { coqueId, file: moteursDuNavire(coque, cat).flatMap(({ moteur, competence }) => (refCouvre(competence, teste) ? [{ id: moteur.id }] : [])) });
}

/** La file `f` dont la tête est appliquée : le coup qui l'a causée ne vaut que pour elle. */
const suiteDeLaFile = ({ coqueId, auteurId, cote, equipageEpargne }: FileDeCritiques, file: FileDeCritiques['file']): FileDeCritiques => ({
  file, ...(coqueId === undefined ? {} : { coqueId }), ...(auteurId === undefined ? {} : { auteurId }), ...(cote ? { cote } : {}), ...(equipageEpargne ? { equipageEpargne } : {}),
});

/** La tête de la file, tombée sur l'Équipage. MDG 13 l.584 ; MDG 15 l.49-51 ; MSRC 07 l.70 */
function critiqueSurLEquipage(get: Get, set: Set, f: FileDeCritiques, localisation: string): Applique {
  const reste = f.file.slice(1);
  const visee = coqueDeLaFile(get, f);
  if (!visee) return ouvrirLesCritiques(get, set, f);
  if (f.equipageEpargne) return [entreeDeSansObjet(nomDe(visee.coque), { motif: 'critiqueEcartee', cause: 'equipageEpargne' }), ...ouvrirLesCritiques(get, set, suiteDeLaFile(f, reste))];
  const marin: Combatant | undefined = occupantsExposes(visee.equipage, get().catalogue)[0];
  if (f.coup && marin) {
    const dit: Applique = [{ sorte: 'critiqueDeNavire', critique: { localisation, marin: nomDe(marin) } }];
    return [...dit, ...frapperLeMarin(get, set, f.coup.ctx, marin), ...ouvrirLesCritiques(get, set, suiteDeLaFile(f, reste))];
  }
  return ouvrirLesCritiques(get, set, { ...f, file: ['parDefaut', ...reste], repliSansExpose: true });
}

/** L'étape validée de la file, `suite` jouée : ses entrées au journal de la bataille ou du voyage. */
function poursuivre(get: Get, set: Set, step: CascadeStep, suite: (f: FileDeCritiques) => Applique): { applique: Applique; dejaDites?: true } | undefined {
  const f = garanti(step.meta?.critiquesDeNavire, step.id, 'file de Critiques de navire');
  const applique = suite(f);
  const coque = f.coqueId === undefined ? undefined : coqueParId(get(), f.coqueId);
  if (coque && get().battle) {
    cloreLaReprise(get, set, coque, applique, f.auteurId ?? '');
    return applique.length ? { applique, dejaDites: true } : undefined;
  }
  noteSeaLine(get, set, applique);
  return { applique };
}

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  clotures: {
    /** MDG 12 l.313 ; MSRC 12 l.255 */
    eprouverLeMoteur: (get, set, { coqueId, teste, reussi, sl, roll }) => {
      journaliser(get, set, eprouverLeMoteur(get, set, coqueId, teste, { reussi, sl, roll }), 'etat', { actorId: coqueId });
    },
  },
  appliers: {
    localisationDeNavire: (get, set, step) => poursuivre(get, set, step, (f) =>
      ouvrirLesCritiques(get, set, { ...f, file: [{ id: garanti(garanti(step.table?.result, step.id, 'Localisation tirée').id, step.id, 'Localisation tirée') }, ...f.file.slice(1)] })),
    critiqueDeNavire: (get, set, step) => poursuivre(get, set, step, (f) =>
      ouvrirLesCritiques(get, set, { ...f, de: garanti(step.table?.result, step.id, 'Critique tiré').die })),
    deDuCritiqueDeNavire: (get, set, step) => poursuivre(get, set, step, (f) =>
      ouvrirLesCritiques(get, set, { ...f, des: { ...f.des, [String(step.meta?.opsDeCle)]: garanti(step.de?.result, step.id, 'dé du Critique').total } })),
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
  famillesTirables: [tablesDeLocalisationDeNavire, tablesDesCritiques],
} satisfies FragmentDeTables;
