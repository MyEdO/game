/**
 * LE CRITIQUE D'UN NAVIRE À LA PORTE : sa Localisation, sa rangée, puis chaque dé que la rangée demande, une étape par
 * dé ; la rangée s'applique au dernier tombé, et le Critique suivant de la file s'ouvre derrière elle. Une chaîne pour la
 * bataille, la traversée et l'escale. MDG 13 l.568-584, l.656-702 ; MSRC 07 l.48-94 ; #6389
 */
import { combatStakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { jeuDeCritiquesParId, jeuxDesCritiquesDeNavire, type ShipCritKey } from '../data/schemas/catalogue/shipCriticals';
import { profilNavalDe } from '../engine/coque';
import type { Applique } from '../engine/faits';
import { entreeDeConsequencePerdue, entreeDeSansObjet } from '../engine/journal';
import { nomDe } from '../engine/nom';
import type { OpsCtx } from '../engine/ops';
import { rigDuNavire } from '../engine/shipBuild';
import {
  appliquerCritiqueDeNavire, DE_DES_CRITIQUES_DE_COQUE, demandesDuCritique, exposedCrew, lireCritiqueDeNavire,
  localisationDeNavire, optsDeCritiqueDeCoque, shipCritEntryCodexCategory, shipLocationLabel,
} from '../engine/shipCritical';
import { findTableEntry } from '../engine/tables';
import type { Combatant, HitLocation } from '../engine/types';
import type { OrigineCritique } from '../engine/critical';
import { t } from '../i18n';
import { garanti } from '../lib/garanti';
import { memoParIdentite } from '../lib/memoParIdentite';
import { battleRng } from './battleRng';
import { accueilDuMonde, pushStep, type TableStepDef } from './cascade';
import { bandeTriggeredTest } from './combat/triggeredTest';
import { drainPendingLog } from './combatEffects';
import { apresLeCritiqueDe, cloreLaReprise, frapperLeMarin } from './combatFlow';
import { touchActors } from './combatOrParty';
import type { Jeu } from './etat';
import type { Get, Set } from './flowTypes';
import { actorIn, coqueParId } from './monde/combatants';
import { estLeNavireDeCampagne } from './monde/coqueDeCampagne';
import { navireVise } from './navireOps';
import type { CascadeStep, CascadeStepMeta, DeviationCtx } from './pendings';
import { dieStep, stepPrecision, tableStep } from './rollSeam';
import type { BuiltCascadeStep } from './stepBrand';
import { noteSeaLine } from './seaVoyageFlow';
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
  /** La coque en bataille ou celle du trajet ; absente, le navire de campagne (`navireVise`). */
  coqueId?: string;
  auteurId?: string;
  file: readonly (ShipCritKey | 'aTirer')[];
  /** L'équipage n'encaisse rien de cette file. MDG 15 l.49-51 */
  equipageEpargne?: true;
  coup?: CoupSurLaCoque;
  /** De la tête : le coup à l'Équipage retombé sur elle, le dé de sa rangée, les dés que la rangée a demandés. */
  repliSansExpose?: true;
  de?: number;
  des?: Readonly<Record<string, number>>;
}

/** L'id de la table des Critiques du jeu `jeu` à la Localisation `lieu`. */
const tableDesCritiques = (jeu: string, lieu: string): string => `critique-de-navire-${jeu}-${lieu}`;

/** Les tables de Critique de coque à dé, une par jeu et par Localisation. MDG 13 l.664, l.696-765 */
const tablesDesCritiques = memoParIdentite((cat: Catalogue) => new Map<string, TableStepDef>(
  jeuxDesCritiquesDeNavire(cat).flatMap((jeu) => (Object.entries(jeu.tables) as [ShipCritKey, NonNullable<(typeof jeu.tables)[ShipCritKey]>][]).flatMap(([lieu, rows]): [string, TableStepDef][] => (jeu.die ? [[tableDesCritiques(jeu.id, lieu), {
    label: stepPrecision(t('step.critiqueNavire'), shipLocationLabel(lieu)),
    die: jeu.die,
    rows,
    lines: (die) => [findTableEntry(rows, die).label],
    entryCategory: shipCritEntryCodexCategory(jeu, lieu),
  }]] : []))),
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

/** Ce que lit chaque étape de la file `f` sur la coque `coque`. */
function regleDeLaCoque(get: Get, coque: Combatant) {
  const { travelPlan, catalogue: cat } = get();
  const tables = optsDeCritiqueDeCoque(coque, travelPlan, cat);
  return { cat, tables, jeu: jeuDeCritiquesParId(tables.criticalTable, cat) };
}

const porteurDeLEtape = (etat: Jeu, { coqueId }: FileDeCritiques) => (enScene(etat, coqueId) ? { actorId: coqueId } : { worldOwner: true });

function pousser(get: Get, set: Set, f: FileDeCritiques, etape: (commun: { meta: CascadeStepMeta; actorId?: string; worldOwner?: boolean }, index: number) => BuiltCascadeStep | undefined): void {
  pushStep(set, (index) => etape({ ...porteurDeLEtape(get(), f), meta: { differeLaSuite: true, critiquesDeNavire: f } }, index), accueilDuMonde);
}

/** OUVRE la file `f` à la porte : le premier dé que sa tête attend, ou, quand elle n'en attend aucun, son application puis
 *  la suite. Rend les entrées de ce qui s'est appliqué sans dé. */
export function ouvrirLesCritiques(get: Get, set: Set, f: FileDeCritiques): Applique {
  const [tete, ...reste] = f.file;
  if (!tete) return [];
  const visee = coqueDeLaFile(get, f);
  if (!visee) return [entreeDeConsequencePerdue({ libelle: t('step.critiqueNavire') }, 'navire')];
  const { coque, equipage } = visee;
  const { cat, tables, jeu } = regleDeLaCoque(get, coque);
  if (tete === 'aTirer') {
    const profil = garanti(profilNavalDe(coque, cat), coque.creatureId, 'profil naval du navire');
    const greement = garanti(rigDuNavire(profil), coque.creatureId, 'gréement du navire');
    pousser(get, set, f, (commun, index) => tableStep({
      ...commun, id: `localisation-de-navire-${index}`, kind: 'localisationDeNavire', icon: 'journal/critique',
      label: stepPrecision(t('step.critiqueNavire'), t('step.localisation')),
      table: { tableId: tableDeLocalisationDeNavire(tables.locationTable, greement) },
      stake: combatStakeRef('navire-localisation', undefined, cat),
    }));
    return [];
  }
  if (jeu.die && f.de === undefined) {
    pousser(get, set, f, (commun, index) => tableStep({
      ...commun, id: `critique-de-navire-${tete}-${index}`, kind: 'critiqueDeNavire', icon: 'journal/critique',
      label: stepPrecision(t('step.critiqueNavire'), shipLocationLabel(tete)),
      table: { tableId: tableDesCritiques(jeu.id, tete) },
      stake: combatStakeRef('navire-critique', undefined, cat),
    }));
    return [];
  }
  const crit = lireCritiqueDeNavire(tete, f.de ?? null, jeu, cat);
  const auteurId = f.auteurId ?? null;
  const ctx: OpsCtx = { rng: battleRng(), idNeuf: get().forgerUnId, crew: equipage, auteurId, catalogue: cat };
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
  const deCampagne = f.coqueId === undefined || estLeNavireDeCampagne(coque, vessel);
  if (f.coqueId === undefined) coque.critEntriesSuffered = vessel?.criticals;
  else if (enScene(get(), f.coqueId)) coque.criticalWounds = (coque.criticalWounds ?? 0) + 1;
  const dejaSubis = coque.critEntriesSuffered?.length ?? 0;
  const issue = appliquerCritiqueDeNavire(coque, equipage, crit, ctx.rng, ctx.idNeuf, auteurId, { set: jeu, des, equipageEpargne: f.equipageEpargne, repliSansExpose: f.repliSansExpose, crochets: crochetsDeBlessure(get, set) }, cat);
  const applique: Applique = [...issue.lines];
  const neufs = coque.critEntriesSuffered?.slice(dejaSubis) ?? [];
  if (vessel && deCampagne && neufs.length) set({ vessel: { ...vessel, criticals: [...(vessel.criticals ?? []), ...neufs] } });
  set(touchActors(get()));
  if (!enScene(get(), f.coqueId)) set((s) => (s.travelPlan ? { travelPlan: { ...s.travelPlan } } : {}));
  const { crewHit } = issue;
  if (crewHit?.testFlow) {
    const { testFlow } = crewHit;
    const victimes = crewHit.victims.flatMap((id) => equipage.find((c) => c.id === id) ?? []);
    pushStep(set, (index) => bandeTriggeredTest(
      get, set, victimes, testFlow, `equipage-touche-${crit.critique.rangee.id}-${index}`, { idNeuf: ctx.idNeuf, rng: ctx.rng, auteurId, label: crit.label, hull: coque },
    ), accueilDuMonde);
  }
  if (f.coup) {
    const auteur = f.auteurId === undefined ? undefined : actorIn(get(), f.auteurId);
    apresLeCritiqueDe({ get, set, auteur, cible: coque, lieu: f.coup.lieu, log: applique, ctx: f.coup.ctx })('subie', f.coup.origine);
  }
  applique.push(...drainPendingLog(get, set).map((e) => e.entree));
  const enPlus = Array.from({ length: des.get(DE_DES_CRITIQUES_DE_COQUE) ?? 0 }, () => 'coque' as const);
  return [...applique, ...ouvrirLesCritiques(get, set, suiteDeLaFile(f, [...enPlus, ...reste]))];
}

/** La file `f` dont la tête est appliquée : le coup qui l'a causée ne vaut que pour elle. */
const suiteDeLaFile = ({ coqueId, auteurId, equipageEpargne }: FileDeCritiques, file: FileDeCritiques['file']): FileDeCritiques => ({
  file, ...(coqueId === undefined ? {} : { coqueId }), ...(auteurId === undefined ? {} : { auteurId }), ...(equipageEpargne ? { equipageEpargne } : {}),
});

/** La tête de la file, tombée sur l'Équipage. MDG 13 l.584 ; MDG 15 l.49-51 ; MSRC 07 l.70 */
function critiqueSurLEquipage(get: Get, set: Set, f: FileDeCritiques): Applique {
  const reste = f.file.slice(1);
  const visee = coqueDeLaFile(get, f);
  if (!visee) return ouvrirLesCritiques(get, set, f);
  if (f.equipageEpargne) return [entreeDeSansObjet(nomDe(visee.coque), { motif: 'critiqueEcartee', cause: 'equipageEpargne' }), ...ouvrirLesCritiques(get, set, suiteDeLaFile(f, reste))];
  const marin: Combatant | undefined = exposedCrew(visee.equipage)[0];
  if (f.coup && marin) {
    const dit: Applique = [{ sorte: 'critiqueDeNavire', critique: { localisation: 'equipage', marin: nomDe(marin) } }];
    return [...dit, ...frapperLeMarin(get, set, f.coup.ctx, marin), ...ouvrirLesCritiques(get, set, suiteDeLaFile(f, reste))];
  }
  const { cible } = regleDeLaCoque(get, visee.coque).jeu.replisSansExpose;
  return ouvrirLesCritiques(get, set, { ...f, file: [cible, ...reste], repliSansExpose: true });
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
    localisationDeNavire: (get, set, step) => poursuivre(get, set, step, (f) => {
      const lieu = localisationDeNavire(garanti(step.table?.result, step.id, 'Localisation tirée').id);
      return lieu === 'equipage' ? critiqueSurLEquipage(get, set, f) : ouvrirLesCritiques(get, set, { ...f, file: [lieu, ...f.file.slice(1)] });
    }),
    critiqueDeNavire: (get, set, step) => poursuivre(get, set, step, (f) =>
      ouvrirLesCritiques(get, set, { ...f, de: garanti(step.table?.result, step.id, 'Critique tiré').die })),
    deDuCritiqueDeNavire: (get, set, step) => poursuivre(get, set, step, (f) =>
      ouvrirLesCritiques(get, set, { ...f, des: { ...f.des, [String(step.meta?.opsDeCle)]: garanti(step.de?.result, step.id, 'dé du Critique').total } })),
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
  famillesTirables: [tablesDeLocalisationDeNavire, tablesDesCritiques],
} satisfies FragmentDeTables;
