/**
 * LE FEU D'UNE COQUE, foyer par foyer : le coup qui l'allume, ce qu'il gâte dans la cale, le dé qui dit s'il faiblit, tient,
 * forcit ou gagne une autre partie, et les gestes qui l'éteignent, chaque dé à la porte. Hors du Round de bataille (la
 * bataille finie, un Critique du voyage), le feu enchaîne ses Rounds (`brulerHorsDuRound`).
 * MDG 68 l.22-37 ; EER 014 l.68-79, l.95, l.99, l.105 ; #7421
 */
import { combatStakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { coeurDeLaPartie, entreeDe } from '../data/schemas/catalogue/catalogue';
import { findEffectTableById } from '../data/schemas/catalogue/effectTables';
import { refLabel, testSkillLabel } from '../data/schemas/catalogue/libelles';
import { critiquesDeLaTable } from '../data/schemas/catalogue/shipCriticals';
import { isOutOfAction, poserLEtat, retirerLesPions, retirerLEtat } from '../engine/poseDesEtats';
import { recoveredStacks } from '../engine/pionsDEtat';
import type { Applique } from '../engine/faits';
import type { CampaignVessel } from './etat';
import { feuDeLaCoque, foyersDeLaCoque, gestesDExtinction, intensiteDuFoyer, particularitesDuFoyer, type GesteDExtinction } from '../engine/feuDeCoque';
import { entreeDeSansObjet } from '../engine/journal';
import { nomDe } from '../engine/nom';
import { demandesDeDes } from '../engine/faitsDOp';
import type { OpsCtx } from '../engine/ops/contexte';
import { rigDuNavire, tableDeLaCoque } from '../engine/shipBuild';
import { lotQuiBrule } from '../engine/cargo';
import { estJete } from '../engine/tests';
import { DIFFICULTE_PAR_DEFAUT, libelleDeDifficulte, type Combatant } from '../engine/types';
import { t } from '../i18n';
import { garanti } from '../lib/garanti';
import { accueilDuMonde } from './sequenceOuverte';
import { pushStep } from './cascade';
import { pousserPourLaCoque } from './critiqueDeNavire';
import { payerLesActions } from './combat/etapes';
import { tientSonCamp } from './objectifDeBataille';
import { touchActors } from './combatOrParty';
import type { Get, Set } from './flowTypes';
import { actorIn, coqueParId, equipageApte, inBattleId } from './monde/combatants';
import { estLeNavireDeCampagne } from './monde/coqueDeCampagne';
import { appliquerOpDuNavire, coqueReprise } from './navireOps';
import { tablesTirees } from './progressionDuHeros';
import type { CascadeStep } from './pendings/cascade';
import type { CascadeStepMeta } from './pendings/etape';
import { choiceStep, idDansLaSequence, monoStep } from './rollSeam';
import { dieStep } from './etapesSansTest';
import { participantsDuJet } from './jetDeGroupe';
import { stepPrecision } from './libellesDeJet';
import { tableStep } from './etapesATable';
import type { BuiltCascadeStep } from './stepBrand';
import { tableDeLocalisationDeNavire } from './tablesDeLocalisation';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';
import { applyTriggeredEffects } from './declenchement';
import { sourcesDEtats } from './triggeredEffects';

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = ['cargaisonDuFeu', 'evolutionDuFeu', 'localisationDuFeu', 'deDuFeu', 'choixDExtinction', 'accesAuFeu', 'extinctionDuFeu', 'deDExtinction'] as const;

const FEU = 'en-flammes-navire';
const INTENSITE = 'intensite-du-feu';
/** Le choix de ne rien tenter contre le feu ce Round. */
const RENONCER = 'renoncer';

/** Les foyers d'une coque dont le dé reste à jeter ce Round, le premier en cours. */
export interface Incendie {
  coqueId: string;
  foyers: readonly string[];
  /** Hors du Round de bataille : un Round du feu en appelle un autre. */
  horsBataille?: true;
  /** Hors du Round de bataille : les héros à qui ce Round offre encore d'éteindre. */
  bras?: readonly string[];
  /** Le geste en cours contre le feu. */
  geste?: GesteDExtinction;
  /** Le dé en cours fait varier l'intensité à cette partie. */
  variation?: { lieu: string; signe: 1 | -1 };
}

const contexte = (get: Get): OpsCtx => ({ idNeuf: get().forgerUnId, auteurId: null, source: { kind: 'etat', id: FEU }, catalogue: get().catalogue });
const foyerDe = (get: Get, coque: Combatant, lieu: string) => particularitesDuFoyer(coque, lieu, get().catalogue);
const nomDuLieu = (get: Get, lieu: string) => refLabel('localisationsDeCoque', { id: lieu }, undefined, get().catalogue);
const rangeeDuFeu = (get: Get, id: string) => garanti(findEffectTableById(INTENSITE, get().catalogue).entries.find((r) => r.id === id), id, 'rangée de l’intensité du feu');

/** LE COUP QUI ENFLAMME met le feu à la partie touchée de `coque`, `n` États ou autant que de Blessures infligées selon sa
 *  table (`feu.intensiteDuCoup`) ; rien sur ce qui ne brûle pas. MDG 68 l.24 ; EER 014 l.68, l.95, l.99, l.105 */
export function prendreFeu(get: Get, coque: Combatant, n: number, ctx: Pick<OpsCtx, 'emplacement' | 'woundsDealt'>): Applique {
  const { catalogue } = get();
  const table = tableDeLaCoque(coque, catalogue);
  const lieu = ctx.emplacement ?? table?.parDefaut?.id;
  if (!table?.feu || lieu === undefined || table.feu.ignifuges.some((l) => l.id === lieu) || !peutPrendre(get, coque, table.id, lieu)) {
    return [entreeDeSansObjet(nomDe(coque), { op: 'condition', etat: FEU })];
  }
  const intensite = table.feu.intensiteDuCoup ? ctx.woundsDealt ?? n : n;
  return intensite > 0 ? attiser(get, coque, lieu, intensite) : [];
}

/** Ce qu'exige le foyer `lieu` pour prendre (`prendSi`) : ce que son feu gâte est à bord, supposé quand la cale n'est pas
 *  celle du groupe, ou un Critique y est déjà tombé. EER 014 l.68, l.105 */
function peutPrendre(get: Get, coque: Combatant, table: string, lieu: string): boolean {
  const { vessel, catalogue } = get();
  const foyer = foyerDe(get, coque, lieu);
  if (foyer?.prendSi === 'cargaison') return !estLeNavireDeCampagne(coque, vessel) || !!vessel?.cargo?.some((l) => lotQuiBrule(l, catalogue));
  if (foyer?.prendSi === 'critique') return !!critiquesDeLaTable(table, lieu, catalogue)?.document.entries.some((r) => coque.critEntriesSuffered?.includes(r.id));
  return true;
}

/** Le Round du feu à bord de `coque` : la cale, puis le dé de chaque foyer. MDG 68 l.26-37 ; EER 014 l.68-77 */
function jouerLeFeu(get: Get, set: Set, coque: Combatant, horsBataille?: true): Applique {
  const incendie: Incendie = { coqueId: coque.id, foyers: foyersDeLaCoque(coque), ...(horsBataille ? { horsBataille } : {}) };
  return incendie.foyers.length ? jouerLeFoyer(get, set, incendie) : [];
}

/** La coque du groupe hors du Round de bataille, et qui est debout à bord : l'équipage de la bataille finie, ou les membres
 *  aptes du groupe en voyage. */
function bordHorsDuRound(get: Get): { coque: Combatant; debout: Combatant[] } | undefined {
  const { battle, vessel, travelPlan, party, catalogue } = get();
  if (!battle) return travelPlan?.vehicle && { coque: travelPlan.vehicle, debout: equipageApte(party) };
  const coque = battle.combatants.find((c) => estLeNavireDeCampagne(c, vessel));
  return coque && {
    coque, debout: (coque.crewIds ?? []).flatMap((id) => { const c = inBattleId(battle, id); return c && tientSonCamp(get(), c, 'groupe', catalogue) ? [c] : []; }),
  };
}

/** Un Round de feu hors bataille reste-t-il à jouer pour la coque `coqueId` ? */
const brulerSeJoueDeja = (get: Get, coqueId: string): boolean => {
  const { pendingCascade: p } = get();
  return !!p?.participants.slice(p.cursor + 1).some(({ meta }) => meta?.incendie?.horsBataille && meta.incendie.coqueId === coqueId);
};

/** LE FEU HORS DU ROUND DE BATAILLE à bord de la coque du groupe : la bataille finie, ou né d'un Critique du voyage. Un Round
 *  de plus tant qu'on est debout à bord d'une coque qui a encore des Blessures, chaque héros à bord pouvant d'abord
 *  éteindre ; puis il est éteint. `tables.json › intensite-du-feu.maison` */
export function brulerHorsDuRound(get: Get, set: Set): Applique {
  const bord = bordHorsDuRound(get);
  if (!bord || !foyersDeLaCoque(bord.coque).length || brulerSeJoueDeja(get, bord.coque.id)) return [];
  const { coque, debout } = bord;
  const { party } = get();
  const applique = debout.length && coque.wounds.current > 0 && !isOutOfAction(coque, get().catalogue)
    ? solliciter(get, set, { coqueId: coque.id, foyers: [], horsBataille: true, bras: debout.flatMap(({ id }) => (party.some((h) => h.id === id) ? [id] : [])) }, coque)
    : eteindreLeFeu(get, coque);
  ecrire(get, set, coque);
  return applique;
}

/** L'état de `coque` rendu à qui le garde : la bataille, ou la coque du voyage et le navire de campagne. */
function ecrire(get: Get, set: Set, coque: Combatant): void {
  if (get().battle) set(touchActors(get()));
  else coqueReprise(get, set, coque.id)?.persister([]);
}

/** Le Round hors bataille : le prochain héros qui a un geste contre le feu en décide, puis la coque brûle.
 *  EER 014 l.79, l.105 ; MDG 68 l.24 */
function solliciter(get: Get, set: Set, i: Incendie, coque: Combatant): Applique {
  const [id, ...bras] = i.bras ?? [];
  if (id === undefined) return foyersDeLaCoque(coque).length ? [...brulures(get, set, coque), ...jouerLeFeu(get, set, coque, true)] : [];
  const suite: Incendie = { ...i, bras, geste: undefined };
  const acteur = actorIn(get(), id);
  const etape = acteur && etapeDExtinction(get, acteur, coque, undefined, suite);
  if (!etape) return solliciter(get, set, suite, coque);
  pushStep(set, () => etape, accueilDuMonde);
  return [];
}

/** LE CHOIX D'ÉTEINDRE de `acteur` à bord de `coque` (`gestesDExtinction`) : le foyer et le moyen ; hors du Round de bataille
 *  (`hors`), il peut laisser brûler. `undefined` sans geste. EER 014 l.79, l.105 ; MDG 68 l.24 */
export function etapeDExtinction(get: Get, acteur: Combatant, coque: Combatant, source: CascadeStepMeta['source'], hors?: Incendie): BuiltCascadeStep | undefined {
  const { catalogue } = get();
  const coeur = coeurDeLaPartie(catalogue);
  const gestes = gestesDExtinction(coque, acteur, catalogue);
  if (!gestes.length) return undefined;
  const dit = (test: GesteDExtinction['test']) => t('extinction.test', { test: testSkillLabel(test, catalogue) ?? '', difficulte: libelleDeDifficulte(test.difficulty ?? DIFFICULTE_PAR_DEFAUT, coeur) });
  return choiceStep({
    id: idDansLaSequence(get, `choix-d-extinction-${acteur.id}`), kind: 'choixDExtinction', label: t('step.extinction'), actorId: acteur.id,
    options: [
      ...gestes.map(({ cle, lieu, objet, test, acces }) => ({
        key: cle,
        label: t('extinction.geste', { lieu: nomDuLieu(get, lieu), moyen: objet ? refLabel('trappings', { id: objet }, undefined, catalogue) : t('extinction.sansMateriel') }),
        detail: acces ? t('extinction.detailAcces', { n: intensiteDuFoyer(coque, lieu), acces: dit(acces), test: dit(test) }) : t('extinction.detail', { n: intensiteDuFoyer(coque, lieu), test: dit(test) }),
      })),
      ...(hors ? [{ key: RENONCER, label: t('extinction.renoncer') }] : []),
    ],
    defaultChoice: gestes[0].cle, stake: combatStakeRef('extinction-du-feu', undefined, catalogue),
    meta: { differeLaSuite: true, incendie: hors ?? { coqueId: coque.id, foyers: [] }, ...(source ? { source } : {}) }, ...(hors ? {} : { annulable: {} }),
  });
}

/** Met à la porte le Test du geste en cours : celui qui mène au feu (`acces`), ou celui qui l'éteint. EER 014 l.79, l.105 */
function eprouverLeGeste(get: Get, set: Set, step: CascadeStep, i: Incendie & { geste: GesteDExtinction }, kind: 'accesAuFeu' | 'extinctionDuFeu'): Applique {
  const { geste } = i;
  const { catalogue } = get();
  const { difficulty = DIFFICULTE_PAR_DEFAUT, ...test } = garanti(kind === 'accesAuFeu' ? geste.acces : geste.test, step.id, 'Test du geste contre le feu');
  pushStep(set, () => monoStep({
    id: idDansLaSequence(get, `${kind}-${step.actorId}`), kind, actor: acteurDe(get, step), difficulty, ligne: { test },
    label: stepPrecision(kind === 'accesAuFeu' ? t('step.accesAuFeu') : t('step.extinction'), nomDuLieu(get, geste.lieu)),
    stake: combatStakeRef('extinction-du-feu', undefined, catalogue), meta: { ...step.meta, incendie: i },
  }, catalogue), accueilDuMonde);
  return [];
}

const acteurDe = (get: Get, step: CascadeStep): Combatant => garanti(actorIn(get(), step.actorId ?? ''), step.id, 'qui éteint le feu');

/** Le Round hors bataille suit son cours après un geste ; en bataille, l'Action est finie. */
const apresLeGeste = (get: Get, set: Set, i: Incendie, coque: Combatant): Applique => (i.horsBataille ? solliciter(get, set, i, coque) : []);

/** Le Test qui éteint, réussi ou non : l'objet de bord y perd un usage et jette son dé, les mains nues retirent un État et un
 *  par DR. EER 014 l.79 ; LDB 16 l.84 */
function eteindre(get: Get, set: Set, step: CascadeStep, i: Incendie & { geste: GesteDExtinction }, coque: Combatant): Applique {
  const { lieu, objet } = i.geste;
  const { success, sl } = garanti(step.result, step.id, 'Test d’extinction');
  const { catalogue } = get();
  const extinction = entreeDe('trappings', objet, catalogue)?.extinction;
  if (!objet || !extinction || !success) {
    return [...(objet ? [] : etouffer(get, coque, lieu, recoveredStacks(sl, intensiteDuFoyer(coque, lieu), success))), ...apresLeGeste(get, set, i, coque)];
  }
  coque.materielUse = { ...coque.materielUse, [objet]: (coque.materielUse?.[objet] ?? 0) + 1 };
  if (estLeNavireDeCampagne(coque, get().vessel)) fixerLUsureDuMateriel(get, set, { materielUse: coque.materielUse });
  pushStep(set, () => dieStep({
    id: idDansLaSequence(get, `de-d-extinction-${step.actorId}`), kind: 'deDExtinction', icon: 'navigation/des', actorId: step.actorId,
    label: stepPrecision(t('step.extinction'), nomDuLieu(get, lieu)), spec: extinction.remove.dice,
    stake: combatStakeRef('extinction-du-feu', undefined, catalogue), meta: step.meta,
  }), accueilDuMonde);
  return [];
}

/** L'`usure` du matériel de bord, des pièces ou de la coque, écrite au navire de campagne. EER 014 l.79 ; MDG 57 l.45-59 ; MDG 70 l.41 */
export function fixerLUsureDuMateriel(get: Get, set: Set, usure: Pick<CampaignVessel, 'materielUse' | 'pieces' | 'criticals' | 'reparationsEnCours'>): void {
  const { vessel } = get();
  if (vessel) set({ vessel: { ...vessel, ...usure } });
}

/** Plus rien ne brûle à bord de `coque`. */
export const eteindreLeFeu = (get: Get, coque: Combatant): Applique => retirerLEtat(coque, FEU, 'tous', get().catalogue);

/** Les Blessures d'un Round de feu, hors du Round de bataille. MDG 68 l.24 */
const brulures = (get: Get, set: Set, coque: Combatant): Applique =>
  sourcesDEtats(coque, get().catalogue).filter(({ key }) => key === `cond:${FEU}`)
    .flatMap(({ effects, stacks }) => applyTriggeredEffects(get, coque, effects, 'onRoundEnd', { set, stacks }));

/** Le foyer en tête : ce qu'il gâte dans la cale du groupe, puis son dé. MDG 68 l.28 ; EER 014 l.68 */
function jouerLeFoyer(get: Get, set: Set, i: Incendie): Applique {
  const { vessel, catalogue } = get();
  const [lieu] = i.foyers;
  if (lieu === undefined) return i.horsBataille ? brulerHorsDuRound(get, set) : [];
  const coque = coqueParId(get(), i.coqueId);
  if (!coque) return [];
  const gate = foyerDe(get, coque, lieu)?.gate;
  const n = intensiteDuFoyer(coque, lieu);
  if (!gate || !estLeNavireDeCampagne(coque, vessel) || !vessel?.cargo?.some((l) => lotQuiBrule(l, catalogue))) return eprouver(get, set, i, coque);
  const { parPion } = gate;
  if (typeof parPion === 'number') return [...gaterLaCale(get, set, coque, n * parPion), ...eprouver(get, set, i, coque)];
  pousserPourLaCoque(get, set, i.coqueId, { incendie: i }, (commun, index) => dieStep({
    ...commun, id: `cargaison-du-feu-${index}`, kind: 'cargaisonDuFeu', icon: 'navigation/des',
    label: stepPrecision(t('step.feuABord'), nomDuLieu(get, lieu)), spec: { ...parPion.dice, n: parPion.dice.n * n }, unite: 'Enc',
    stake: combatStakeRef('feu-a-bord', undefined, catalogue),
  }));
  return [];
}

const gaterLaCale = (get: Get, set: Set, coque: Combatant, perdueEnc: number): Applique =>
  appliquerOpDuNavire(get, set, coque, { op: 'cargaison', perdueEnc, auFeu: true }, contexte(get), undefined, undefined);

/** Le dé d'intensité du foyer en tête. MDG 68 l.30-37 ; EER 014 l.70-77, l.95, l.105 */
function eprouver(get: Get, set: Set, i: Incendie, coque: Combatant): Applique {
  const [lieu] = i.foyers;
  const mod = foyerDe(get, coque, lieu)?.auDe;
  pousserPourLaCoque(get, set, i.coqueId, { incendie: i }, (commun, index) => tableStep({
    ...commun, id: `evolution-du-feu-${index}`, kind: 'evolutionDuFeu', icon: 'navigation/des',
    label: stepPrecision(t('step.feuABord'), nomDuLieu(get, lieu)),
    table: { tableId: INTENSITE, clamp: 'plage', ...(mod ? { mod } : {}) },
    stake: combatStakeRef('feu-a-bord', undefined, get().catalogue),
  }));
  return [];
}

/** Le dé tombé sur la rangée `id` : rien, l'intensité qui varie, ou le feu qui gagne une autre partie. MDG 68 l.30-37 */
function evoluer(get: Get, set: Set, i: Incendie, coque: Combatant, id: string): Applique {
  const [lieu] = i.foyers;
  if (!rangeeDuFeu(get, id).gagne) return varier(get, set, i, coque, lieu, id);
  const gagne = foyerDe(get, coque, lieu)?.gagne;
  if (gagne?.pions) return [...attiser(get, coque, gagne.localisation.id, gagne.pions), ...suivant(get, set, i)];
  if (gagne) return prendre(get, set, i, coque, gagne.localisation.id);
  const { catalogue } = get();
  const vehicule = entreeDe('vehicles', coque.creatureId, catalogue);
  const tableId = tableDeLocalisationDeNavire(tableDeLaCoque(coque, catalogue), vehicule ? rigDuNavire(vehicule, catalogue) : null);
  if (!tableId) return varier(get, set, i, coque, lieu, 'intense');
  pousserPourLaCoque(get, set, i.coqueId, { incendie: i }, (commun, index) => tableStep({
    ...commun, id: `localisation-du-feu-${index}`, kind: 'localisationDuFeu', icon: 'navigation/des',
    label: stepPrecision(t('step.feuABord'), t('step.localisation')), table: { tableId },
    stake: combatStakeRef('feu-a-bord', undefined, catalogue),
  }));
  return [];
}

/** Le feu gagne `lieu`, ou s'attise où il est quand `lieu` brûle déjà ou ne brûle pas. MDG 68 l.37 */
function prendre(get: Get, set: Set, i: Incendie, coque: Combatant, lieu: string): Applique {
  const refuse = intensiteDuFoyer(coque, lieu) > 0 || feuDeLaCoque(coque, get().catalogue)?.ignifuges.some((l) => l.id === lieu);
  return refuse ? varier(get, set, i, coque, i.foyers[0], 'intense') : varier(get, set, i, coque, lieu, 'grandissant');
}

/** Le dé que la rangée `id` fait jeter à `lieu`, ou le foyer suivant. MDG 68 l.30-37 */
function varier(get: Get, set: Set, i: Incendie, coque: Combatant, lieu: string, id: string): Applique {
  const { ops } = rangeeDuFeu(get, id);
  const [de] = demandesDeDes(ops, coque, contexte(get));
  if (!de) return suivant(get, set, i);
  const signe = ops[0].op === 'removeCondition' ? -1 : 1;
  pousserPourLaCoque(get, set, i.coqueId, { incendie: { ...i, variation: { lieu, signe } } }, (commun, index) => dieStep({
    ...commun, id: `de-du-feu-${index}`, kind: 'deDuFeu', icon: 'navigation/des',
    label: stepPrecision(t('step.feuABord'), nomDuLieu(get, lieu)), spec: de.spec, ...(de.unite ? { unite: de.unite } : {}),
    stake: combatStakeRef('feu-a-bord', undefined, get().catalogue),
  }));
  return [];
}

const attiser = (get: Get, coque: Combatant, emplacement: string, n: number): Applique =>
  poserLEtat(coque, FEU, n, get().catalogue, { auteur: null, pose: { emplacement } });

function etouffer(get: Get, coque: Combatant, lieu: string, n: number): Applique {
  const applique: Applique = [];
  let reste = n;
  retirerLesPions(coque, (p) => p.emplacement === lieu && reste-- > 0, applique, get().catalogue);
  return applique;
}

const suivant = (get: Get, set: Set, { coqueId, foyers, horsBataille }: Incendie): Applique =>
  jouerLeFoyer(get, set, { coqueId, foyers: foyers.slice(1), ...(horsBataille ? { horsBataille } : {}) });

/** L'étape validée du feu, `suite` jouée sur la coque relue. */
function poursuivre(get: Get, set: Set, step: CascadeStep, suite: (i: Incendie, coque: Combatant) => Applique): { applique: Applique } | undefined {
  const i = garanti(step.meta?.incendie, step.id, 'feu de la coque');
  const coque = coqueParId(get(), i.coqueId);
  if (!coque) return undefined;
  const applique = suite(i, coque);
  ecrire(get, set, coque);
  return { applique };
}
/** L'étape validée d'un geste contre le feu ; hors du Round, son Action ne se paie pas. LDB 13 l.23 */
const poursuivreLeGeste = (get: Get, set: Set, step: CascadeStep, payeurs: readonly string[], suite: (i: Incendie & { geste: GesteDExtinction }, coque: Combatant) => Applique) =>
  poursuivre(get, set, step, (i, coque) => {
    const geste = garanti(i.geste, step.id, 'geste contre le feu');
    const paye = i.horsBataille || !payeurs.length ? [] : payerLesActions(get, set, payeurs, step.meta?.source);
    return [...suite({ ...i, geste }, coque), ...paye];
  });
const tombe = (step: CascadeStep): number => garanti(step.de?.result, step.id, 'dé du feu').total;
const rangeeTiree = (step: CascadeStep): string => garanti(step.table?.result?.id, step.id, 'rangée tirée');

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    cargaisonDuFeu: (get, set, step) => poursuivre(get, set, step, (i, coque) => [...gaterLaCale(get, set, coque, tombe(step)), ...eprouver(get, set, i, coque)]),
    evolutionDuFeu: (get, set, step) => poursuivre(get, set, step, (i, coque) => evoluer(get, set, i, coque, rangeeTiree(step))),
    localisationDuFeu: (get, set, step) => poursuivre(get, set, step, (i, coque) => prendre(get, set, i, coque, rangeeTiree(step))),
    deDuFeu: (get, set, step) => poursuivre(get, set, step, (i, coque) => {
      const { lieu, signe } = garanti(i.variation, step.id, 'foyer du dé');
      return [...(signe < 0 ? etouffer : attiser)(get, coque, lieu, tombe(step)), ...suivant(get, set, i)];
    }),
    choixDExtinction: (get, set, step) => poursuivre(get, set, step, (i, coque) => {
      const geste = gestesDExtinction(coque, acteurDe(get, step), get().catalogue).find(({ cle }) => cle === step.chosen);
      return geste ? eprouverLeGeste(get, set, step, { ...i, geste: structuredClone(geste) }, geste.acces ? 'accesAuFeu' : 'extinctionDuFeu') : apresLeGeste(get, set, i, coque);
    }),
    accesAuFeu: (get, set, step) => (estJete(step.result)
      ? poursuivreLeGeste(get, set, step, [step.actorId ?? '', ...participantsDuJet(step)], (i, coque) => (step.result?.success ? eprouverLeGeste(get, set, step, i, 'extinctionDuFeu') : apresLeGeste(get, set, i, coque)))
      : {}),
    extinctionDuFeu: (get, set, step) => (estJete(step.result)
      ? poursuivreLeGeste(get, set, step, [...(step.meta?.incendie?.geste?.acces ? [] : [step.actorId ?? '']), ...participantsDuJet(step)], (i, coque) => eteindre(get, set, step, i, coque))
      : {}),
    deDExtinction: (get, set, step) => poursuivreLeGeste(get, set, step, [], (i, coque) => [...etouffer(get, coque, i.geste.lieu, tombe(step)), ...apresLeGeste(get, set, i, coque)]),
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
  famillesTirables: [(cat) => tablesTirees(entreeDe('effectTables', INTENSITE, cat) ? [INTENSITE] : [], cat)],
  crochetsDeCombat: [{
    /** MDG 68 l.26 ; EER 014 l.68 */
    id: 'feu-a-bord',
    phase: 'onRoundEnd',
    order: 23,
    run: ({ get, set, battle, sink }) => {
      for (const coque of battle.combatants) if (!isOutOfAction(coque, get().catalogue)) for (const e of jouerLeFeu(get, set, coque)) sink(e, coque);
    },
  }],
} satisfies FragmentDeTables;
