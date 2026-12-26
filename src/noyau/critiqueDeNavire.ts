/**
 * LE CRITIQUE D'UN NAVIRE À LA PORTE : sa Localisation, sa rangée, puis chaque dé que la rangée demande, une étape par
 * dé ; la rangée s'applique au dernier tombé, et le Critique suivant de la file s'ouvre derrière elle. Une chaîne pour la
 * bataille, la traversée et l'escale. MDG 13 l.568-584, l.656-702 ; MSRC 07 l.48-94 ; EER 014 l.49-103 ; #6389
 */
import { dataLabel } from '../data/schemas/dataLabel';
import { combatStakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { critiquesDeLaTable, documentsDeCritiques } from '../data/schemas/catalogue/shipCriticals';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { stacks } from '../engine/conditions';
import type { Applique } from '../engine/faits';
import { entreeDeConsequencePerdue, entreeDeSansObjet } from '../engine/journal';
import { nomDe } from '../engine/nom';
import type { OpsCtx } from '../engine/ops';
import { rigDuNavire, tableDeLaCoque } from '../engine/shipBuild';
import {
  appliquerCritiqueDeNavire, DE_DES_CRITIQUES_DE_COQUE, demandesDuCritique, exposedCrew, lireCritiqueDeNavire,
} from '../engine/shipCritical';
import { findTableEntry } from '../engine/tables';
import type { Combatant, HitLocation } from '../engine/types';
import type { OrigineCritique } from '../engine/critical';
import { t } from '../i18n';
import { garanti } from '../lib/garanti';
import { memoParIdentite } from '../lib/memoParIdentite';
import { altitudePerdue, perdreDeLAltitude } from './airVoyageFlow';
import { accueilDuMonde, pushStep, type TableStepDef } from './cascade';
import { bandeTriggeredTest } from './combat/triggeredTest';
import { applyLeafOps, drainPendingLog, MAIN_RENDUE } from './combatEffects';
import { apresLeCritiqueDe, cloreLaReprise, frapperLeMarin, instantaneAvantLeCoup } from './combatFlow';
import { touchActors } from './combatOrParty';
import type { Jeu } from './etat';
import type { Get, Set } from './flowTypes';
import { actorIn, coqueParId } from './monde/combatants';
import { estLeNavireDeCampagne } from './monde/coqueDeCampagne';
import { brulerHorsDuRound } from './incendieDeCoque';
import { navireVise, viderLaCaleHorsBataille } from './navireOps';
import type { CascadeStep, CascadeStepMeta, DeviationCtx } from './pendings';
import { dieStep, stepPrecision, tableStep } from './rollSeam';
import type { BuiltCascadeStep } from './stepBrand';
import { stationsDOffice } from './stationABord';
import { holeBoat } from './riverVoyageFlow';
import { noteSeaLine, VOIE_D_EAU } from './seaVoyageFlow';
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
  /** `parDefaut` : la localisation par défaut de la table de la coque. */
  file: readonly ({ readonly id: string } | 'aTirer' | 'parDefaut')[];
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
  const critiquesDeNavire = { ...f, file: f.file.map((tete) => (typeof tete === 'string' ? tete : { id: tete.id })) };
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
  const critiques = table && critiquesDeLaTable(table.id, tete.id, cat);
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
  const crit = lireCritiqueDeNavire(critiques, f.de ?? null, cat);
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
    return [];
  }
  const { vessel } = get();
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
  const offices = !enScene(get(), f.coqueId) && get().travelPlan?.air?.altitude ? stationsDOffice(equipage, coque, cat) : undefined;
  const issue = appliquerCritiqueDeNavire(coque, equipage, crit, ctx.idNeuf, auteurId, { stationDe: (c) => offices?.get(c.id)?.id ?? c.station, shrapnelHit: table.shrapnelHit, des, equipageEpargne: f.equipageEpargne, repliSansExpose: f.repliSansExpose, crochets: crochetsDeBlessure(get, set) }, cat);
  const applique: Applique = [...issue.lines];
  const neufs = coque.critEntriesSuffered?.slice(dejaSubis) ?? [];
  if (vessel && deCampagne && neufs.length) {
    set({ vessel: { ...vessel, criticals: [...(vessel.criticals ?? []), ...neufs] } });
    applique.push(...viderLaCaleHorsBataille(get, set, coque, neufs));
  }
  applique.push(...perdreDeLAltitude(get, set, coque, des.get('altitudePerdue') ?? 0));
  set(touchActors(get()));
  if (!enScene(get(), f.coqueId)) set((s) => (s.travelPlan ? { travelPlan: { ...s.travelPlan } } : {}));
  const { crewHit } = issue;
  if (crewHit?.testFlow) {
    const { testFlow } = crewHit;
    const victimes = crewHit.victims.flatMap((id) => equipage.find((c) => c.id === id) ?? []);
    pushStep(set, (index) => {
      const bande = bandeTriggeredTest(get, set, victimes, testFlow, `equipage-touche-${crit.critique.rangee.id}-${index}`, { idNeuf: ctx.idNeuf, auteurId, label: crit.label, hull: coque });
      return bande && { ...bande, meta: { ...bande.meta, differeLaSuite: true } };
    }, accueilDuMonde);
  }
  const { coup } = f.coup?.ctx ?? {};
  for (const victime of crewHit?.ops.length ? crewHit.victims : []) {
    const corps = garanti(equipage.find((c) => c.id === victime), victime, 'membre d’équipage touché');
    const lignes = applyLeafOps(get, set, corps, { type: 'ops', on: 'target', ops: [...garanti(crewHit, victime, 'coup à l’équipage').ops] }, {
      idNeuf: ctx.idNeuf, auteurId, ...(f.coqueId === undefined ? {} : { hull: coque }), ...(coup?.mode === 'melee' ? { degatsDuCoup: coup.res.damage } : {}),
    });
    if (lignes !== MAIN_RENDUE) applique.push(...lignes);
  }
  if (f.coup) {
    const auteur = f.auteurId === undefined ? undefined : actorIn(get(), f.auteurId);
    apresLeCritiqueDe({ get, set, auteur, cible: coque, lieu: f.coup.lieu, log: applique, ctx: f.coup.ctx, avantLeCoup: instantaneAvantLeCoup(coque) })('subie', f.coup.origine);
  }
  applique.push(...drainPendingLog(get, set).map((e) => e.entree));
  if (stacks(coque, VOIE_D_EAU, cat) > voiesAvant) applique.push(...holeBoat(get, set, coque));
  const enPlus = Array.from({ length: des.get(DE_DES_CRITIQUES_DE_COQUE) ?? 0 }, () => 'parDefaut' as const);
  return [...applique, ...ouvrirLesCritiques(get, set, suiteDeLaFile(f, [...enPlus, ...reste]))];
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
  const marin: Combatant | undefined = exposedCrew(visee.equipage)[0];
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
