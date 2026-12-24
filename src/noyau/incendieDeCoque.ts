/**
 * LE FEU D'UNE COQUE, foyer par foyer : ce qu'il gâte dans la cale, puis le dé qui dit s'il faiblit, tient, forcit ou gagne
 * une autre partie, chaque dé à la porte. MDG 13 l.586-601 ; EER 014 l.68-77, l.95, l.99, l.105 ; #7421
 */
import { combatStakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { findEffectTableById } from '../data/schemas/catalogue/effectTables';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { isOutOfAction, poserLEtat, retirerLesPions, retirerLEtat } from '../engine/conditions';
import type { Applique } from '../engine/faits';
import { demandesDeDes, type OpsCtx } from '../engine/ops';
import { rigDuNavire, tableDeLaCoque } from '../engine/shipBuild';
import { lotQuiBrule } from '../engine/cargo';
import type { Combatant } from '../engine/types';
import { t } from '../i18n';
import { garanti } from '../lib/garanti';
import { pousserPourLaCoque } from './critiqueDeNavire';
import { tientSonCamp } from './combatFlow';
import { touchActors } from './combatOrParty';
import type { Get, Set } from './flowTypes';
import { coqueParId, inBattleId } from './monde/combatants';
import { estLeNavireDeCampagne } from './monde/coqueDeCampagne';
import { appliquerOpDuNavire } from './navireOps';
import { tablesTirees } from './partyFlow';
import type { CascadeStep } from './pendings';
import { dieStep, stepPrecision, tableStep } from './rollSeam';
import { tableDeLocalisationDeNavire } from './tablesDeLocalisation';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';
import { applyTriggeredEffects, sourcesDEtats } from './triggeredEffects';

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = ['cargaisonDuFeu', 'evolutionDuFeu', 'localisationDuFeu', 'deDuFeu'] as const;

const FEU = 'en-flammes-navire';
const INTENSITE = 'intensite-du-feu';

/** Les foyers d'une coque dont le dé reste à jeter ce Round, le premier en cours. */
export interface Incendie {
  coqueId: string;
  foyers: readonly string[];
  /** La bataille est finie : un Round du feu en appelle un autre. */
  apresLaBataille?: true;
  /** Le dé en cours fait varier l'intensité à cette partie. */
  variation?: { lieu: string; signe: 1 | -1 };
}

/** La partie de la coque de chaque pion de feu. MDG 13 l.588 */
const lieuxEnFeu = (coque: Combatant): string[] => coque.conditions.flatMap((c) => c.pionsLies?.flatMap((p) => p.emplacement ?? []) ?? []);

/** L'intensité du foyer `lieu` : ses pions. MDG 13 l.590 */
const intensite = (coque: Combatant, lieu: string): number => lieuxEnFeu(coque).filter((l) => l === lieu).length;

const foyersDe = (coque: Combatant): string[] => [...new Set(lieuxEnFeu(coque))];

const contexte = (get: Get): OpsCtx => ({ idNeuf: get().forgerUnId, auteurId: null, source: { kind: 'etat', id: FEU }, catalogue: get().catalogue });
const feuDe = (get: Get, coque: Combatant) => tableDeLaCoque(coque, get().catalogue)?.feu;
const foyerDe = (get: Get, coque: Combatant, lieu: string) => feuDe(get, coque)?.foyers?.find((f) => f.localisation.id === lieu);
const nomDuLieu = (get: Get, lieu: string) => refLabel('localisationsDeCoque', { id: lieu }, undefined, get().catalogue);
const rangeeDuFeu = (get: Get, id: string) => garanti(findEffectTableById(INTENSITE, get().catalogue).entries.find((r) => r.id === id), id, 'rangée de l’intensité du feu');

/** Le Round du feu à bord de `coque` : la cale, puis le dé de chaque foyer. MDG 13 l.590-601 ; EER 014 l.68-77 */
export function jouerLeFeu(get: Get, set: Set, coque: Combatant, apresLaBataille?: true): Applique {
  const incendie: Incendie = { coqueId: coque.id, foyers: foyersDe(coque), ...(apresLaBataille ? { apresLaBataille } : {}) };
  return incendie.foyers.length ? jouerLeFoyer(get, set, incendie) : [];
}

/** LE FEU APRÈS LA BATAILLE sur le navire du groupe : un Round de plus tant qu'on est debout à bord d'une coque qui a encore
 *  des Blessures, puis il est éteint. `tables.json › intensite-du-feu.maison` */
export function brulerApresLaBataille(get: Get, set: Set): Applique {
  const { battle, vessel, catalogue } = get();
  const coque = battle?.combatants.find((c) => estLeNavireDeCampagne(c, vessel));
  if (!battle || !coque || !foyersDe(coque).length) return [];
  const debout = !isOutOfAction(coque, catalogue) && coque.wounds.current > 0
    && (coque.crewIds ?? []).some((id) => { const c = inBattleId(battle, id); return !!c && tientSonCamp(get(), c, 'groupe', catalogue); });
  const applique = debout ? [...brulures(get, set, coque), ...jouerLeFeu(get, set, coque, true)] : eteindreLeFeu(get, coque);
  set(touchActors(get()));
  return applique;
}

/** Plus rien ne brûle à bord de `coque`. */
export const eteindreLeFeu = (get: Get, coque: Combatant): Applique => retirerLEtat(coque, FEU, 'tous', get().catalogue);

/** Les Blessures d'un Round de feu, hors du Round de bataille. MDG 13 l.588 */
const brulures = (get: Get, set: Set, coque: Combatant): Applique =>
  sourcesDEtats(coque, get().catalogue).filter(({ key }) => key === `cond:${FEU}`)
    .flatMap(({ effects, stacks }) => applyTriggeredEffects(get, coque, effects, 'onRoundEnd', { set, stacks }));

/** Le foyer en tête : ce qu'il gâte dans la cale du groupe, puis son dé. MDG 13 l.592 ; EER 014 l.68 */
function jouerLeFoyer(get: Get, set: Set, i: Incendie): Applique {
  const { vessel, catalogue } = get();
  const [lieu] = i.foyers;
  if (lieu === undefined) return i.apresLaBataille ? brulerApresLaBataille(get, set) : [];
  const coque = coqueParId(get(), i.coqueId);
  if (!coque) return [];
  const gate = foyerDe(get, coque, lieu)?.gate;
  const n = intensite(coque, lieu);
  if (!gate || !estLeNavireDeCampagne(coque, vessel) || !vessel?.cargo?.some((l) => lotQuiBrule(l, gate.bien?.id, catalogue))) return eprouver(get, set, i, coque);
  const { parPion } = gate;
  if (typeof parPion === 'number') return [...gaterLaCale(get, set, coque, lieu, n * parPion), ...eprouver(get, set, i, coque)];
  pousserPourLaCoque(get, set, i.coqueId, { incendie: i }, (commun, index) => dieStep({
    ...commun, id: `cargaison-du-feu-${index}`, kind: 'cargaisonDuFeu', icon: 'navigation/des',
    label: stepPrecision(t('step.feuABord'), nomDuLieu(get, lieu)), spec: { ...parPion.dice, n: parPion.dice.n * n }, unite: 'Enc',
    stake: combatStakeRef('feu-a-bord', undefined, catalogue),
  }));
  return [];
}

function gaterLaCale(get: Get, set: Set, coque: Combatant, lieu: string, perdueEnc: number): Applique {
  const bien = foyerDe(get, coque, lieu)?.gate?.bien;
  return appliquerOpDuNavire(get, set, coque, { op: 'cargaison', perdueEnc, auFeu: bien ? { bien } : {} }, contexte(get), undefined);
}

/** Le dé d'intensité du foyer en tête. MDG 13 l.594-601 ; EER 014 l.70-77, l.95, l.105 */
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

/** Le dé tombé sur la rangée `id` : rien, l'intensité qui varie, ou le feu qui gagne une autre partie. MDG 13 l.594-601 */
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

/** Le feu gagne `lieu`, ou s'attise où il est quand `lieu` brûle déjà ou ne brûle pas. MDG 13 l.601 */
function prendre(get: Get, set: Set, i: Incendie, coque: Combatant, lieu: string): Applique {
  const refuse = intensite(coque, lieu) > 0 || feuDe(get, coque)?.ignifuges.some((l) => l.id === lieu);
  return refuse ? varier(get, set, i, coque, i.foyers[0], 'intense') : varier(get, set, i, coque, lieu, 'grandissant');
}

/** Le dé que la rangée `id` fait jeter à `lieu`, ou le foyer suivant. MDG 13 l.594-601 */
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

const suivant = (get: Get, set: Set, { coqueId, foyers, apresLaBataille }: Incendie): Applique =>
  jouerLeFoyer(get, set, { coqueId, foyers: foyers.slice(1), ...(apresLaBataille ? { apresLaBataille } : {}) });

/** L'étape validée du feu, `suite` jouée sur la coque relue. */
function poursuivre(get: Get, set: Set, step: CascadeStep, suite: (i: Incendie, coque: Combatant) => Applique): { applique: Applique } | undefined {
  const i = garanti(step.meta?.incendie, step.id, 'feu de la coque');
  const coque = coqueParId(get(), i.coqueId);
  if (!coque) return undefined;
  const applique = suite(i, coque);
  set(touchActors(get()));
  return { applique };
}
const tombe = (step: CascadeStep): number => garanti(step.de?.result, step.id, 'dé du feu').total;
const rangeeTiree = (step: CascadeStep): string => garanti(step.table?.result?.id, step.id, 'rangée tirée');

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    cargaisonDuFeu: (get, set, step) => poursuivre(get, set, step, (i, coque) => [...gaterLaCale(get, set, coque, i.foyers[0], tombe(step)), ...eprouver(get, set, i, coque)]),
    evolutionDuFeu: (get, set, step) => poursuivre(get, set, step, (i, coque) => evoluer(get, set, i, coque, rangeeTiree(step))),
    localisationDuFeu: (get, set, step) => poursuivre(get, set, step, (i, coque) => prendre(get, set, i, coque, rangeeTiree(step))),
    deDuFeu: (get, set, step) => poursuivre(get, set, step, (i, coque) => {
      const { lieu, signe } = garanti(i.variation, step.id, 'foyer du dé');
      return [...(signe < 0 ? etouffer : attiser)(get, coque, lieu, tombe(step)), ...suivant(get, set, i)];
    }),
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
  famillesTirables: [(cat) => tablesTirees(entreeDe('effectTables', INTENSITE, cat) ? [INTENSITE] : [], cat)],
  crochetsDeCombat: [{
    /** MDG 13 l.590 ; EER 014 l.68 */
    id: 'feu-a-bord',
    phase: 'onRoundEnd',
    order: 23,
    run: ({ get, set, battle, sink }) => {
      for (const coque of battle.combatants) if (!isOutOfAction(coque, get().catalogue)) for (const e of jouerLeFeu(get, set, coque)) sink(e, coque);
    },
  }],
} satisfies FragmentDeTables;
