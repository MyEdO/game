/**
 * LE CRITIQUE D'UN NAVIRE À LA PORTE : sa Localisation, sa rangée, puis chaque dé que la rangée demande, une étape par
 * dé ; la rangée s'applique au dernier tombé, et le Critique suivant de la file s'ouvre derrière elle. Une chaîne pour la
 * bataille, la traversée et l'escale. MDG 68 l.4-20, MDG 70 l.5-51 ; MSRC 29 l.7-51 ; EER 014 l.49-103 ; #6389
 */
import { dataLabel } from '../data/schemas/dataLabel';
import { seDeplace } from '../engine/coque';
import { combatStakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { critiquesDeLaTable, documentsDeCritiques } from '../data/schemas/catalogue/shipCriticals';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { refCouvre, type RefDesignee } from '../data/schemas/grammaire/ref';
import { conditionLockCtx } from '../engine/actorView';
import { stacks } from '../engine/pionsDEtat';
import type { DerivationDeTouche } from '../engine/modeDeCombat';
import { cargoTotalEnc, spoilCargoByEnc } from '../engine/cargo';
import { entreeDeFait, faitDObjet, type Applique } from '../engine/faits';
import { objetTenu } from '../engine/items/gabarit';
import { degatSansRempart } from '../engine/items/usure';
import { evalCondition } from '../engine/conditionsDuFlux';
import { entreeDeConsequencePerdue, entreeDeSansObjet, type SourceDuFait } from '../engine/journal';
import { nomDe } from '../engine/nom';
import { critiquesEnVigueur, entreeDuCritiqueDeNavire } from '../engine/critiquesAuRegistre';
import { estOpABord } from '../engine/famillesDOps';
import { poserLesDes } from '../engine/faitsDOp';
import { applyOps } from '../engine/ops';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { formuleDuCtx, type OpsCtx } from '../engine/ops/contexte';
import { cargaisonExposeeDe } from '../engine/navalTraits';
import { rigDuNavire, tableDeLaCoque } from '../engine/shipBuild';
import {
  appliquerCritiqueDeNavire, coupALaMontee, DE_DES_CRITIQUES_DE_COQUE, DE_DES_ECLATS, demandesDuCritique, lireCritiqueDeNavire, localisationApplicable,
  moteursDuNavire, occupantsExposes, rangeeQuiJoue,
} from '../engine/shipCritical';
import { findTableEntry } from '../engine/tables';
import { getTestPolicy } from '../engine/testPolicy';
import { isAstoundingFailure } from '../engine/paliersDeTest';
import { isDoubleRoll } from '../engine/tests';
import type { Combatant, HitLocation } from '../engine/types';
import type { OrigineCritique } from '../engine/critical';
import { t } from '../i18n';
import { garanti } from '../lib/garanti';
import { memoParIdentite } from '../lib/memoParIdentite';
import { altitudePerdue, perdreDeLAltitude } from './altitudeDuVol';
import { accueilDuMonde } from './sequenceOuverte';
import { pushStep } from './cascade';
import { type TableStepDef } from './tableDEtape';
import { cloturer } from './effets/suites';
import { drainPendingLog } from './effets/journal';
import { emettreHorsSurete } from './effets/ops';
import { jouerSurUnMembreDuBord } from './effets/equipage';
import { journaliser } from './combatLog';
import { apresLeCritiqueDe } from './combat/critiquesDuCoup';
import { frapperLeMarin } from './combat/toucheSansJet';
import { cloreLaReprise } from './combat/finDeCombat';
import { degatsRecus, instantaneAvantLeCoup } from './combat/critique';
import { touchActors } from './combatOrParty';
import type { Jeu } from './etat';
import type { Get, Set } from './flowTypes';
import { faitsDeCargaison } from './carriers';
import { actorIn, coqueParId, equipageApte, possessionEnJeu } from './monde/combatants';
import { estLeNavireDeCampagne, exposesALEquipage, perdreLesPieces, piecesABord } from './monde/coqueDeCampagne';
import { brulerHorsDuRound, fixerLUsureDuMateriel } from './incendieDeCoque';
import { appliquerOpDuNavire, navireVise, viderLaCaleHorsBataille } from './navireOps';
import type { CascadeStep } from './pendings/cascade';
import type { CascadeStepMeta } from './pendings/metaDEtape';
import type { DeviationCtx } from './pendings/critique';
import { jouerLesVictimes, subirUnProbleme } from './problemeDeVehicule';
import { anonymesDuNavire } from './shipCrew';
import { dieStep } from './etapesSansTest';
import { stepPrecision } from './libellesDeJet';
import { tableStep } from './etapesATable';
import { testeurPrevu } from './jetDeGroupe';
import { facesDesVictimes } from './visionDuGroupe';
import { membresExposes, rangsTires, type MembreEmbarque } from './registresDuBord';
import type { BuiltCascadeStep } from './stepBrand';
import { stationsDOffice } from './stationABord';
import { holeBoat } from './perilsDuFleuve';
import { COQUE_PERCEE, fixerLesCritiquesDeLaCoque, persistHullWounds, VOIE_D_EAU } from './voyageEnMer/coque';
import { noteSeaLine } from './voyageEnMer/journal';
import { tableDeLocalisationDeNavire, tablesDeLocalisationDeNavire } from './tablesDeLocalisation';
import { crochetsDeBlessure } from './combat/perteHorsCoup';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = ['localisationDeNavire', 'critiqueDeNavire', 'deDuCritiqueDeNavire', 'risqueDeChute'] as const;

/** Le coup qui cause le premier Critique d'une file : son contexte, sa Localisation sur la cible, d'où naît la Blessure. */
export interface CoupSurLaCoque {
  ctx: DeviationCtx;
  lieu: HitLocation;
  origine: OrigineCritique;
}

type TeteDeCritique = (NonNullable<DerivationDeTouche['emplacement']> & Pick<OpDeCritique, 'rangee'>) | 'aTirer' | 'parDefaut';
type OpDeCritique = Extract<GameOp, { op: 'shipCritical' }>;

/** Les `n` têtes de file qu'ouvre l'op `op`. MDG 79 l.63 ; MDG 70 l.64 */
export const tetesDeLOp = ({ localisation: location, rangee }: OpDeCritique, n: number): TeteDeCritique[] =>
  Array.from({ length: Math.round(n) }, () => (location === 'aleatoire' ? 'aTirer' as const : { id: location.id, ...(rangee ? { rangee } : {}) }));

/** LA FILE des Critiques d'un navire, et ce qui est déjà tombé pour sa tête. */
export interface FileDeCritiques {
  /** La coque en bataille ou du trajet ; absente, le navire de campagne (`navireVise`). */
  coqueId?: string;
  auteurId?: string;
  /** `parDefaut` : la localisation par défaut de la table de la coque, celle de tout Critique `aTirer` sans tirage ; `rangee` : celle que
   *  l'op désigne, sans dé. */
  file: readonly TeteDeCritique[];
  /** Le côté de la coque d'où vient l'attaque, quand l'auteur de la file le connaît. EER 014 l.49 */
  cote?: Parameters<typeof tableDeLocalisationDeNavire>[2];
  /** L'équipage n'encaisse rien de cette file. MDG 78 l.48-50 */
  equipageEpargne?: true;
  coup?: CoupSurLaCoque;
  /** De la tête : le coup à l'Équipage retombé sur elle, le dé de sa rangée, les dés que la rangée a demandés. */
  repliSansExpose?: true;
  de?: number;
  des?: Readonly<Record<string, number>>;
}

/** L'id tirable des Critiques du document `document`. */
const tableDesCritiques = (document: string): string => `critique-de-coque-${document}`;

/** Les tables de Critique de coque à dé, une par document. MDG 70 l.13, l.43-112 */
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

/** Ceux que les Éclats peuvent atteindre à bord de `coque` sans fiche en jeu : sur le navire de campagne ses inscrits et la troupe
 *  du groupe, à leur poste, sur un autre des marins que nul registre ne tient. MDG 68 l.20, MDG 70 l.17 */
const aBordSansFiche = (etat: ReturnType<Get>, coque: Combatant, deCampagne: boolean, equipage: readonly Combatant[]): (MembreEmbarque | undefined)[] =>
  (deCampagne ? membresExposes(etat) : Array.from({ length: anonymesDuNavire(coque, equipage, etat.catalogue) }, () => undefined));

/** Les Éclats de la rangée `rangee` atteignent le `membre` du bord (`jouerSurUnMembreDuBord`). MDG 70 l.17 */
const eclatsSurUnMembre = (get: Get, set: Set, membre: MembreEmbarque, eclats: GameOp[], auteurId: string | null, rangee: string): Applique =>
  jouerSurUnMembreDuBord(get, set, membre, (c) =>
    applyOps(c, eclats, { idNeuf: get().forgerUnId, auteurId, effectId: rangee, catalogue: get().catalogue, now: get().gameTime, ...crochetsDeBlessure(get, set) }));

/** La coque `coqueId` tient-elle la scène ou la bataille ? Celle du trajet porte le groupe. */
const enScene = (etat: Jeu, coqueId: string | undefined): coqueId is string => coqueId !== undefined && !!actorIn(etat, coqueId);

type EtapeDeCoque = (commun: { meta: CascadeStepMeta; actorId?: string; worldOwner?: boolean }, index: number) => BuiltCascadeStep | undefined;

/** Met à la porte l'`etape` d'un dé de la coque `coqueId` : à elle quand elle tient la scène ou la bataille, au monde sinon. */
export function pousserPourLaCoque(get: Get, set: Set, coqueId: string | undefined, meta: CascadeStepMeta, etape: EtapeDeCoque): void {
  const porteur = enScene(get(), coqueId) ? { actorId: coqueId } : { worldOwner: true };
  pushStep(set, (index) => etape({ ...porteur, meta: { differeLaSuite: true, ...meta } }, index), accueilDuMonde);
}

function pousser(get: Get, set: Set, f: FileDeCritiques, etape: EtapeDeCoque): void {
  const critiquesDeNavire = { ...f, file: f.file.map((tete) => (typeof tete === 'string' ? tete : { id: tete.id, ...(tete.piece === undefined ? {} : { piece: tete.piece }), ...(tete.rangee ? { rangee: tete.rangee } : {}) })) };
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
  const { catalogue: cat, vessel } = get();
  const deCampagne = f.coqueId === undefined || estLeNavireDeCampagne(coque, vessel);
  if (f.coqueId === undefined) coque.critEntriesSuffered = vessel?.criticals;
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
  const parDefautAilleurs = table?.parDefaut && table.parDefaut.id !== tete.id ? table.parDefaut : undefined;
  const ailleurs = (vers: NonNullable<typeof parDefautAilleurs>, de?: number): Applique => {
    const { de: _, ...reprise } = f;
    return [
      entreeDeSansObjet(nomDe(coque), { motif: 'critiqueEcartee', cause: 'inapplicable', localisation: tete.id, vers: vers.id }),
      ...ouvrirLesCritiques(get, set, { ...reprise, file: [vers, ...reste], ...(de === undefined ? {} : { de }) }),
    ];
  };
  if (!localisationApplicable(coque, tete.id, cat)) return parDefautAilleurs ? ailleurs(parDefautAilleurs) : sansTable();
  // EW 19 l.126-130
  const parDefaut = table?.parDefaut && critiquesDeLaTable(table.id, table.parDefaut.id, cat);
  const critiques = table && (critiquesDeLaTable(table.id, tete.id, cat)
    ?? (parDefaut?.document.entries.some((r) => r.siVise?.some((v) => v.localisation.id === tete.id)) ? parDefaut : undefined));
  if (!table || !critiques) return parDefautAilleurs ? ailleurs(parDefautAilleurs) : sansTable();
  if (critiques.tirage && f.de === undefined && !tete.rangee) {
    const { document } = critiques;
    pousser(get, set, f, (commun, index) => tableStep({
      ...commun, id: `critique-de-navire-${document.id}-${index}`, kind: 'critiqueDeNavire', icon: 'journal/critique',
      label: stepPrecision(t('step.critiqueNavire'), refLabel('localisationsDeCoque', document.localisation, undefined, cat)),
      table: { tableId: tableDesCritiques(document.id) },
      stake: combatStakeRef('navire-critique', undefined, cat),
    }));
    return [];
  }
  const designee = lireCritiqueDeNavire(critiques, f.de ?? null, cat, tete, tete.rangee?.par);
  const remplacee: Applique = f.des || !designee.remplacee ? [] : [entreeDeSansObjet(nomDe(coque), { motif: 'critiqueEcartee', cause: 'visee', rangee: designee.remplacee })];
  if (!f.des && designee.relanceSi && evalCondition(designee.relanceSi, conditionLockCtx(coque, cat), cat)) {
    const { de: _, ...relance } = f;
    return [...remplacee, entreeDeSansObjet(nomDe(coque), { motif: 'critiqueEcartee', cause: 'relance', rangee: designee.critique.rangee.id }), ...ouvrirLesCritiques(get, set, relance)];
  }
  const pieces = vessel && deCampagne && !enScene(get(), f.coqueId) ? piecesABord(vessel, cat) : undefined;
  const armee = pieces ? { ...coque, postes: pieces } : coque;
  const { id: lue } = designee.critique.rangee;
  const jouee = tete.rangee ? lue : rangeeQuiJoue(critiques.document.entries, lue, armee, cat);
  if (jouee === undefined) return parDefautAilleurs ? ailleurs(parDefautAilleurs, f.de) : sansTable();
  const lu = jouee === lue ? designee : lireCritiqueDeNavire(critiques, f.de ?? null, cat, tete, jouee);
  if (!f.des && jouee !== lue) remplacee.push(entreeDeSansObjet(nomDe(coque), { motif: 'critiqueEcartee', cause: 'inapplicable', rangee: lue, par: jouee }));
  const probleme = seDeplace(coque) ? lu.problemeEnMarche : undefined;
  const crit = probleme ? { ...lu, ops: lu.ops.filter(estOpABord), crewHit: undefined } : lu;
  const auteurId = f.auteurId ?? null;
  const ctx: OpsCtx = { idNeuf: get().forgerUnId, crew: equipage, auteurId, catalogue: cat };
  const des = new Map(Object.entries(f.des ?? {}));
  const exposes = f.equipageEpargne ? [] : occupantsExposes(equipage, cat);
  const sansFiche = f.equipageEpargne || !crit.shrapnel ? [] : aBordSansFiche(get(), coque, deCampagne, equipage);
  const aBord = exposes.length + sansFiche.length;
  const chargement = elementsDuChargement(get(), coque.id);
  const manque = demandesDuCritique(crit, armee, f.equipageEpargne, ctx, aBord, chargement.length).find((d) => !des.has(d.cle));
  if (manque) {
    pousser(get, set, f, ({ meta, ...commun }, index) => dieStep({
      ...commun, id: `de-du-critique-de-navire-${manque.cle}-${index}`, kind: 'deDuCritiqueDeNavire', icon: 'navigation/des',
      label: manque.libelle, spec: manque.spec, ...(manque.unite ? { unite: manque.unite } : {}),
      stake: combatStakeRef('navire-critique', { entryId: crit.critique.rangee.id, entryCategory: crit.critique.rangee.category }, cat),
      meta: { ...meta, opsDeCle: manque.cle },
    }));
    return remplacee;
  }
  const { travelPlan, battle } = get();
  const moteurAtteint = moteursDuNavire(coque, cat).some(({ id }) => id === tete.id);
  const frappee = { ...coque, critEntriesSuffered: [...(coque.critEntriesSuffered ?? []), crit.critique.rangee.id] };
  if (!des.has('altitudePerdue') && altitudePerdue(get, frappee, { id: 'altitudePerdue', worldOwner: true })) {
    pousser(get, set, f, ({ meta, ...commun }, index) => altitudePerdue(get, frappee, {
      ...commun, id: `altitude-perdue-${crit.critique.rangee.id}-${index}`,
      stake: combatStakeRef('navire-critique', { entryId: crit.critique.rangee.id, entryCategory: crit.critique.rangee.category }, cat),
      meta: { ...meta, opsDeCle: 'altitudePerdue' },
    }));
    return remplacee;
  }
  if (enScene(get(), f.coqueId)) coque.criticalWounds = (coque.criticalWounds ?? 0) + 1;
  const dejaSubis = coque.critEntriesSuffered?.length ?? 0;
  const breches = () => stacks(coque, VOIE_D_EAU, cat) + stacks(coque, COQUE_PERCEE, cat);
  const brechesAvant = breches();
  const auMoteur = mecanicienDOffice(coque, equipage, tete.id, cat);
  const { conditions, jauges } = structuredClone({ conditions: coque.conditions, jauges: coque.jauges });
  const touches = crit.shrapnel && !f.equipageEpargne ? rangsTires(aBord, crit.shrapnel, des.get(DE_DES_ECLATS)) : undefined;
  const membres = touches?.filter((i) => i >= exposes.length).map((i) => sansFiche[i - exposes.length]) ?? [];
  if (pieces) coque.postes = pieces;
  const offices = !enScene(get(), f.coqueId) && get().travelPlan?.air?.altitude ? stationsDOffice(equipage, coque, cat) : undefined;
  const issue = appliquerCritiqueDeNavire(coque, equipage, crit, ctx.idNeuf, auteurId, { stationDe: (c) => offices?.get(c.id)?.id ?? c.station, shrapnelHit: table.shrapnelHit, des,
    ...(touches ? { eclates: touches.flatMap((i) => exposes[i] ?? []) } : {}), anonymes: membres.filter((m) => !m).length,
    equipageEpargne: f.equipageEpargne, repliSansExpose: f.repliSansExpose, now: get().gameTime, crochets: crochetsDeBlessure(get, set), chargement: chargement.length }, cat);
  if (vessel && pieces) {
    const restent = coque.postes ?? [];
    if (restent.length < pieces.length || restent.some((p) => p.horsService)) fixerLUsureDuMateriel(get, set, { pieces: perdreLesPieces(vessel, pieces, restent) });
    coque.postes = undefined;
  }
  const applique: Applique = [...remplacee, ...issue.lines];
  const neufs = coque.critEntriesSuffered?.slice(dejaSubis) ?? [];
  if (vessel && deCampagne && (neufs.length || issue.perdues.length)) {
    set({ vessel: {
      ...garanti(get().vessel, vessel.uid, 'navire de campagne'), criticals: [...(vessel.criticals ?? []), ...neufs],
      ...(issue.perdues.length ? { upgrades: (vessel.upgrades ?? []).filter(({ id }) => !issue.perdues.some((p) => p.id === id)) } : {}),
    } });
    applique.push(...viderLaCaleHorsBataille(get, set, coque, neufs));
  }
  // MDG 70 l.47-51 ; EDOC 047 l.34
  if ((vessel && deCampagne) || chargement.length) {
    const ops = structuredClone(crit.ops);
    poserLesDes(ops, des);
    applique.push(...ops.flatMap((o) => (estOpABord(o) ? appliquerOpDuNavire(get, set, coque, o, { ...ctx, label: dataLabel(crit.label) }, undefined, undefined) : [])));
  }
  applique.push(...membres.flatMap((membre) => (membre ? eclatsSurUnMembre(get, set, membre, garanti(table.shrapnelHit, table.id, 'effet d’Éclats de la table de coque'), auteurId, crit.critique.rangee.id) : [])));
  applique.push(...perdreDeLAltitude(get, set, coque, des.get('altitudePerdue') ?? 0));
  set(touchActors(get()));
  if (!enScene(get(), f.coqueId)) persistHullWounds(get, set, coque);
  const remplace = tete.rangee?.remplace;
  const cles = coque.critEntriesSuffered ?? [];
  const cede = remplace === undefined ? -1 : cles.findIndex((cle) => entreeDuCritiqueDeNavire(cle, cat).entree.id === remplace);
  if (cede >= 0) applique.push(...fixerLesCritiquesDeLaCoque(get, set, coque, cles.filter((_, i) => i !== cede)));
  const { crewHit } = issue;
  if (crewHit && !crewHit.victims.length && crit.crewHit && 'stations' in crit.crewHit.crewTarget && auMoteur) crewHit.victims.push(auMoteur.id);
  if (probleme) subirUnProbleme(get, set, coque, { op: 'subirUnProbleme', id: probleme });
  const { coup } = f.coup?.ctx ?? {};
  const degatsDuCoup = coup && degatsRecus(coup);
  if (crewHit?.element !== undefined) {
    const degats = crewHit.ops.reduce((n, o) => n + (o.op === 'wounds' ? Math.floor(formuleDuCtx(o.amount, { ref: coque, cible: coque }, { ...ctx, degatsDuCoup })) : 0), 0);
    applique.push(...toucherLeChargement(get, set, coque, chargement[crewHit.element], degats, { libelle: dataLabel(crit.label) }));
  } else if (crewHit) {
    applique.push(...jouerLesVictimes(get, set, {
      id: `equipage-touche-${crit.critique.rangee.id}`, victimes: crewHit.victims.flatMap((id) => equipage.find((c) => c.id === id) ?? []),
      ops: crewHit.ops, ctx: { idNeuf: ctx.idNeuf, auteurId, ...(f.coqueId === undefined ? {} : { hull: coque }), ...(degatsDuCoup === undefined ? {} : { degatsDuCoup }) },
      testFlow: crewHit.testFlow, ctxDeLEpreuve: { idNeuf: ctx.idNeuf, auteurId, label: crit.label, hull: coque }, ...(moteurAtteint ? { horsOrdres: true as const } : {}),
    }));
  }
  emettreHorsSurete(get, set, coque, { etat: { conditions, jauges }, dUnServant: false });
  if (f.coup) {
    const auteur = f.auteurId === undefined ? undefined : actorIn(get(), f.auteurId);
    apresLeCritiqueDe({ get, set, auteur, cible: coque, lieu: f.coup.lieu, log: applique, ctx: f.coup.ctx, avantLeCoup: instantaneAvantLeCoup(coque) })('subie', f.coup.origine);
  }
  applique.push(...drainPendingLog(get, set).map((e) => e.entree));
  if (breches() > brechesAvant) applique.push(...holeBoat(get, set, coque));
  const enPlus = Array.from({ length: des.get(DE_DES_CRITIQUES_DE_COQUE) ?? 0 }, () => 'parDefaut' as const);
  const ebranles = entreeDe('localisationsDeCoque', tete.id, cat)?.ebranleLeMoteur
    ? moteursDuNavire(coque, cat).map(({ id }) => ({ id })) : [];
  const suite = suiteDeLaFile(f, [...(crit.deuxFois ? [{ id: critiques.document.localisation.id }] : []), ...ebranles, ...(crit.critiquesA ?? []).map((id) => ({ id })), ...enPlus, ...reste]);
  applique.push(...ouvrirLesCritiques(get, set, crit.deuxFois ? { ...suite, de: f.de } : suite));
  // La panne passe avant le reste du jour : l'équipage du bord y répond dès sa rangée appliquée. MDG 56 l.135-154
  if (!battle && travelPlan?.vehicle === coque && moteurAtteint) cloturer(get, set, undefined, [{ verbe: 'secourirLaCoque', meta: { hullId: coque.id, urgence: true } }]);
  return applique;
}

/** Un élément du chargement : un lot de cargaison, ou un objet, par son uid. */
type ElementDuChargement = { lot: string } | { objet: string };

/** Les éléments que porte le véhicule possédé `uid` ; aucun pour une autre coque. EDOC 047 l.38. PUR. */
function elementsDuChargement(s: Pick<Jeu, 'possessions'>, uid: string): ElementDuChargement[] {
  const p = possessionEnJeu(s, uid);
  return p?.nature !== 'vehicule' ? [] : [
    ...(p.cargo ?? []).map((l) => ({ lot: l.uid })), ...p.items.filter((i) => !i.destroyed && i.inside === undefined).map((i) => ({ objet: i.uid })),
  ];
}

/** `degats` Dégâts à l'`element` du chargement de `coque` : un lot perd autant d'Encombrement, un objet s'use d'un Dégât. EDOC 047 l.38 */
function toucherLeChargement(get: Get, set: Set, coque: Combatant, element: ElementDuChargement, degats: number, source: SourceDuFait): Applique {
  const { catalogue: cat, possessions } = get();
  if (degats <= 0) return [];
  const p = garanti(possessionEnJeu({ possessions }, coque.id), coque.id, 'véhicule au chargement touché');
  if ('lot' in element) {
    const lots = p.cargo ?? [];
    const { lots: cargo, pertes } = spoilCargoByEnc(lots, degats, (l) => l.uid === element.lot);
    set({ possessions: possessions.map((x) => (x === p ? { ...x, cargo } : x)) });
    return faitsDeCargaison(get(), coque.id, pertes.map((l) => ({ cargoId: l.cargoId, enc: -l.enc })), cargoTotalEnc(cargo), source);
  }
  const items = structuredClone(p.items);
  const objet = garanti(items.find((i) => i.uid === element.objet), element.objet, 'objet touché');
  const issue = degatSansRempart(items, objet, cat);
  set({ possessions: possessions.map((x) => (x === p ? { ...x, items } : x)) });
  return [entreeDeFait(coque, faitDObjet(coque, objetTenu(objet), issue), source)];
}

/** Le Test d'équipage `testType` manqué brise ce qu'un Critique de `coque` a fragilisé, quand il l'est d'autant de DR que sa rangée le
 *  dit (`rupture`) ; déjà brisé, il ne rompt plus. MDG 70 l.74 */
export function rompreAuTestManque(get: Get, set: Set, coque: Combatant, testType: string, { success, sl }: { success: boolean; sl: number }): Applique {
  const { catalogue: cat, forgerUnId, gameTime } = get();
  if (success) return [];
  const rompu = (ops: readonly GameOp[]) => ops.some((op) => op.op === 'condition' && stacks(coque, op.id.id, cat) > 0);
  const applique = critiquesEnVigueur(coque.critEntriesSuffered).flatMap((cle) => {
    const { entree: { id, rupture, label }, deFortune } = entreeDuCritiqueDeNavire(cle, cat);
    return !rupture || deFortune || rupture.crewTestType.id !== testType || sl > -rupture.drDEchec || rompu(rupture.ops) ? []
      : applyOps(coque, structuredClone(rupture.ops), { idNeuf: forgerUnId, auteurId: null, effectId: id, catalogue: cat, now: gameTime, label: dataLabel(label) });
  });
  if (!applique.length) return [];
  set(touchActors(get()));
  if (!enScene(get(), coque.id)) persistHullWounds(get, set, coque);
  return applique;
}

/** Qui grimpe à la station `station` de `coque` court le risque que ses Critiques y mettent (`aLaMontee`), un dé à la porte. MDG 70 l.57 */
export function risquerLaMontee(get: Get, set: Set, coque: Combatant, marin: Combatant, station: string): void {
  const { catalogue: cat } = get();
  for (const cle of new Set(critiquesEnVigueur(coque.critEntriesSuffered))) {
    const { entree: { aLaMontee, label } } = entreeDuCritiqueDeNavire(cle, cat);
    const cible = aLaMontee?.coup.crewTarget;
    if (!aLaMontee || !cible || !('stations' in cible) || !cible.stations.some((s) => s === station)) continue;
    pushStep(set, (index) => dieStep({
      id: `risque-de-chute-${index}`, kind: 'risqueDeChute', icon: 'journal/critique', actorId: marin.id, label: dataLabel(label), spec: { n: 1, sides: 100 },
      stake: combatStakeRef('navire-critique', { entryId: entreeDuCritiqueDeNavire(cle, cat).entree.id, entryCategory: 'rangeesDeCritiqueDeCoque' }, cat),
      meta: { hullId: coque.id, critiqueDeLaMontee: cle },
    }), accueilDuMonde);
  }
}

/** Qui s'occupe du moteur que `localisation` frappe quand nul n'en tient la station : le meilleur de l'équipage apte à la
 *  Compétence que ce moteur demande. MDG 56 l.132 ; MDG 72 l.34 ; MSRC 39 l.254 */
function mecanicienDOffice(coque: Combatant, equipage: Combatant[], localisation: string, cat: Catalogue): Combatant | undefined {
  const moteur = moteursDuNavire(coque, cat).find((m) => m.id === localisation);
  const aptes = equipageApte(equipage, cat);
  const prevu = moteur && testeurPrevu({ membres: aptes, sansSoutien: true }, { skill: moteur.skill }, cat);
  return moteur && (aptes.find((c) => c.id === prevu?.id) ?? aptes[0]);
}

/** Le Test de la Compétence `teste` sur la coque `coqueId`, manqué sur un double ou un Échec Stupéfiant, tire un Critique à
 *  chaque moteur qui la demande. MDG 56 l.117 ; MSRC 39 l.248 */
function eprouverLeMoteur(get: Get, set: Set, coqueId: string, teste: RefDesignee, { reussi, sl, roll }: { reussi: boolean; sl: number; roll: number }): Applique {
  const { catalogue: cat } = get();
  const coque = coqueParId(get(), coqueId);
  if (!coque || reussi || !(isDoubleRoll(roll) || isAstoundingFailure(reussi, sl, getTestPolicy(cat).paliers))) return [];
  return ouvrirLesCritiques(get, set, { coqueId, file: moteursDuNavire(coque, cat).flatMap(({ id, skill: competence }) => (refCouvre(competence, teste) ? [{ id }] : [])) });
}

/** La file `f` dont la tête est appliquée : le coup qui l'a causée ne vaut que pour elle. */
const suiteDeLaFile = ({ coqueId, auteurId, cote, equipageEpargne }: FileDeCritiques, file: FileDeCritiques['file']): FileDeCritiques => ({
  file, ...(coqueId === undefined ? {} : { coqueId }), ...(auteurId === undefined ? {} : { auteurId }), ...(cote ? { cote } : {}), ...(equipageEpargne ? { equipageEpargne } : {}),
});

/** La tête de la file, tombée sur l'Équipage. MDG 68 l.20 ; MDG 78 l.48-50 ; MSRC 29 l.27 */
function critiqueSurLEquipage(get: Get, set: Set, f: FileDeCritiques, localisation: string): Applique {
  const reste = f.file.slice(1);
  const visee = coqueDeLaFile(get, f);
  if (!visee) return ouvrirLesCritiques(get, set, f);
  if (f.equipageEpargne) return [entreeDeSansObjet(nomDe(visee.coque), { motif: 'critiqueEcartee', cause: 'equipageEpargne' }), ...ouvrirLesCritiques(get, set, suiteDeLaFile(f, reste))];
  const exposes = exposesALEquipage(get(), visee.coque, visee.equipage, get().catalogue);
  if (f.coup && exposes.length > 1 && f.des?.marin === undefined) {
    pousser(get, set, f, ({ meta, ...commun }, index) => dieStep({
      ...commun, id: `marin-du-critique-${index}`, kind: 'deDuCritiqueDeNavire', icon: 'navigation/des',
      label: t('step.victimeDuTir', { victimes: facesDesVictimes(get(), exposes, visee.coque) }),
      spec: { n: 1, sides: exposes.length },
      stake: combatStakeRef('navire-localisation', undefined, get().catalogue),
      meta: { ...meta, opsDeCle: 'marin' },
    }));
    return [];
  }
  const marin: Combatant | undefined = exposes[(f.des?.marin ?? 1) - 1];
  const ailleurs = marin?.id === visee.coque.id && cargaisonExposeeDe(visee.coque, get().catalogue)?.localisation;
  if (f.coup && ailleurs) return ouvrirLesCritiques(get, set, { ...f, file: [{ ...ailleurs }, ...reste], des: undefined });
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
    /** MDG 56 l.117 ; MSRC 39 l.248 */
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
      ouvrirLesCritiques(get, set, { ...f, des: { ...f.des, [garanti(step.meta?.opsDeCle, step.id, 'clé du dé')]: garanti(step.de?.result, step.id, 'dé du Critique').total } })),
    /** MDG 70 l.27-37, l.57 */
    risqueDeChute: (get, set, step) => {
      const { catalogue, forgerUnId } = get();
      const marin = actorIn(get(), step.actorId ?? '');
      const coque = coqueParId(get(), garanti(step.meta?.hullId, step.id, 'coque de l’étape'));
      const { entree } = entreeDuCritiqueDeNavire(garanti(step.meta?.critiqueDeLaMontee, step.id, 'Critique de la montée'), catalogue);
      const chance = garanti(entree.aLaMontee, step.id, 'risque de la montée').chance, coup = garanti(coupALaMontee(entree, catalogue), step.id, 'coup de la montée');
      if (!marin || !coque || garanti(step.de?.result, step.id, 'dé de la montée').total > chance) return;
      const ctx: OpsCtx = { idNeuf: forgerUnId, auteurId: null, hull: coque };
      return { applique: jouerLesVictimes(get, set, { id: step.id, victimes: [marin], ops: structuredClone(coup.ops ?? []), ctx, testFlow: structuredClone(coup.test), ctxDeLEpreuve: { ...ctx, label: entree.label } }) };
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
  famillesTirables: [tablesDeLocalisationDeNavire, tablesDesCritiques],
} satisfies FragmentDeTables;
