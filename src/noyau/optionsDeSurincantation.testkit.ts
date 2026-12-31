/**
 * Le banc des options de Surincantation que les Sorts et Miracles du catalogue écrivent : un lanceur qui les connaît tous, son
 * jet réussi à 7 DR, ses réglages de fenêtre, et le plan du moteur sur le même Sort. LDB 47 l.17
 */
import { expect } from 'vitest';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import type { CastResult } from '../engine/magic';
import { drFixe } from '../engine/tests.testkit';
import type { Combatant } from '../engine/types';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { avanceEtapeCascade } from './cascade.testkit';
import { aiOvercastPlan } from './combat/incantation';
import { cliquerSurLeCombattant } from './combatOrParty.testkit';
import type { BattleState } from './etatDeBataille';
import { fenetreDIncantation, refusDesOptionsDeSurincantation } from './fenetreDIncantation';
import { type SceneEntity } from './monde/scene';
import { idDeLIncantation, jeterLIncantation } from './incantation.testkit';
import { incantationEnCours } from './etapeDIncantation';
import { emptyScene } from './monde/sceneNeuve';

export const CAT = catalogueDuProcessus();
/** Le Sort `id` du catalogue. */
export const sort = (id: string) => entreeDe('spells', id, CAT)!;
const cles = (id: string, ...options: string[]) => options.map((o) => `spells:${id}:${o}`);
export const MORT_VIVANT = { traits: [{ id: 'mort-vivant' }] } as Partial<Combatant>;

/** Un lanceur aux Bonus de 4 (3 en Force Mentale) en (2, 4) et les combattants `autres`, cases de 2 m. */
export function auCombat(...autres: { id: string; x: number; camp?: Combatant['camp']; plus?: Partial<Combatant> }[]) {
  const lanceur = combattantDeTest({
    id: 'l', label: 'L', camp: 'groupe', pos: { x: 2, y: 4 }, wounds: blessuresDeBase(40),
    characteristics: { intelligence: 40, 'force-mentale': 30, sociabilite: 40, initiative: 40 },
    skills: [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 45 }, { id: 'priere', characteristic: 'sociabilite', advances: 45 }, { id: 'corps-a-corps', spec: 'bagarre', characteristic: 'capacite-de-combat', advances: 60 }],
    talents: ['morr', 'sigmar', 'rhya', 'taal', 'ranald', 'shallya', 'handrich', 'solkan'].map((spec) => ({ talentId: 'invocation', spec, times: 1 })),
    spells: CAT['spells.json'].map((s) => s.id),
  } as Partial<Combatant>);
  const combatants = [lanceur, ...autres.map(({ id, x, camp = 'ennemis', plus }) =>
    combattantDeTest({ id, label: id, camp, pos: { x, y: 4 }, wounds: blessuresDeBase(60), ...plus }))];
  const order = combatants.map((c) => c.id);
  const battle: BattleState = {
    combatants, order, baseOrder: order, turn: 0, round: 1, action: null, selectedSpellId: null,
    reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
  };
  const banc = ouvrirLeBanc({ cadence: 'manuel', desFixes: true });
  banc.setState({ mode: 'battle', scene: { ...emptyScene('options'), metresPerTile: 2 }, battle, party: combatants.filter((c) => c.camp === 'groupe'), net: { ...banc.getState().net, gmSeat: 0 } });
  const qui = (id: string): Combatant => banc.getState().battle!.combatants.find((c) => c.id === id)!;
  return { banc, qui };
}

/** `lanceur` incante `id`, Focalisé, sur `cible`, l'`effet` au choix retenu : le jet tombe à `de` sous 85, 7 DR à 13. Rend le surplus à dépenser. */
export function incanter({ banc, qui }: ReturnType<typeof auCombat>, id: string, cible = 'l', effet?: string, de = 13, lanceur = 'l'): number {
  const jeu = banc.getState;
  const cn = sort(id).cn;
  if (cn) qui(lanceur).focus = { spell: id, dr: cn } as Combatant['focus'];
  jeu().incanterLeSort(lanceur, id);
  const decor = jeu().scene?.entities.find((e) => e.id === cible);
  if (decor) jeu().cliquerLaCase({ ...decor.pos }, undefined, { confirm: true });
  else if (!incantationEnCours(jeu())) cliquerSurLeCombattant(jeu, cible, { confirm: true });
  if (effet) {
    jeu().jetRegler('cascade', 'effetAuChoix', effet, idDeLIncantation(jeu()));
    expect(incantationEnCours(jeu())?.effetAuChoix, `${id} : effet au choix`).toBe(effet);
  }
  if (!incantationEnCours(jeu())) return 0;
  jeterLIncantation(jeu());
  jeu().jetImposerLeResultat('cascade', de, idDeLIncantation(jeu()));
  return fenetreDIncantation(jeu())?.surincantation?.option?.surplus ?? 0;
}

/** Un décor de la fiche `fiche`, posé en scène en (3, 5). */
export const poserUnDecor = (banc: Banc, id: string, fiche: string) =>
  banc.setState((s) => ({ scene: { ...s.scene!, entities: [...s.scene!.entities, { id, kind: 'prop', decor: { id: fiche }, pos: { x: 3, y: 5 } } as SceneEntity] } }));

/** `incanter` un Sort à options ou à échelle. */
export function jeter(combat: ReturnType<typeof auCombat>, id: string, cible = 'l', effet?: string): number {
  const surplus = incanter(combat, id, cible, effet);
  expect(surplus, `${id} : prémisse, des DR à dépenser`).toBeGreaterThanOrEqual(6);
  return surplus;
}

/** Retient la forme `forme` du Sort en attente. */
export const prendreLaForme = (banc: Banc, forme: string) => {
  banc.getState().jetRegler('cascade', 'formeConjuree', forme, idDeLIncantation(banc.getState()));
  expect(incantationEnCours(banc.getState())?.formeChoisie).toBe(forme);
};

/** Règle les options prises de `id`, toutes retenues. */
export const prendre = (banc: Banc, id: string, ...options: string[]) => {
  banc.getState().jetRegler('cascade', 'optionsDeSurincantation', cles(id, ...options), idDeLIncantation(banc.getState()));
  expect(incantationEnCours(banc.getState())?.optionsDeSurincantation ?? []).toHaveLength(options.length);
};
/** Le côté en mètres du gabarit de la fenêtre. */
export const cote = (banc: Banc) => (fenetreDIncantation(banc.getState())!.zone!.forme as { cote: number }).cote;
export const capacite = (banc: Banc) => fenetreDIncantation(banc.getState())!.surincantation!.cibles?.capacite ?? 0;
/** Touche la cible d'un Sort de contact et jette les dés de ses effets, tant que ces étapes tiennent la main. LDB 46 l.108 */
function jeterLesDes(banc: Banc): void {
  for (let c = banc.getState().pendingCascade; c && ['contactDuSort', 'operationsDe'].includes(c.participants[c.cursor].kind); c = banc.getState().pendingCascade)
    avanceEtapeCascade(banc.getState, (e) => (e.target != null ? 1 : undefined));
}
export function valider(banc: Banc): void {
  banc.getState().jetValider('cascade');
  const suite = banc.getState().pendingCascade;
  if (suite?.participants[suite.cursor].kind === 'deDuSort') { // VDM 33 l.72
    avanceEtapeCascade(banc.getState);
    banc.getState().jetValider('cascade');
  }
  jeterLesDes(banc);
}
/** Les étapes de choix qui s'ouvrent l'une après l'autre, répondues par `reponses`. */
export function repondre(banc: Banc, ...reponses: string[]): void {
  for (const r of reponses) {
    const c = banc.getState().pendingCascade;
    expect(c?.participants[c.cursor]?.options?.map((o) => o.key)).toContain(r);
    avanceEtapeCascade(banc.getState, undefined, () => r);
    jeterLesDes(banc);
  }
}
/** Tout ce que le journal a dit. */
export const dits = (banc: Banc) => JSON.stringify([banc.getState().battle?.log, banc.getState().pendingLogQueue]);

/** La fenêtre de `id` offre les `options` du texte à leur prix (`[option, dr, max?]`), et aucune échelle à côté. */
export function verifierLOffre(id: string, options: readonly [string, number, number?][], { plus, decor }: { plus?: Partial<Combatant>; decor?: string } = {}): void {
  const combat = auCombat({ id: 'c', x: 3, ...(plus ? { plus } : {}) });
  if (decor) poserUnDecor(combat.banc, 'decor', decor);
  const surplus = jeter(combat, id, sort(id).target?.kind === 'decor' ? 'decor' : sort(id).range?.kind === 'self' ? 'l' : 'c');
  const { options: offre } = fenetreDIncantation(combat.banc.getState())!;
  expect(offre?.options.map((o) => [o.valeur, o.refus?.motif ?? null])).toEqual(options.map(([o]) => [cles(id, o), null]));
  for (const [o, dr, max = Infinity] of options) {
    const auPlus = Math.min(Math.floor(surplus / dr), max);
    const refus = (n: number) => refusDesOptionsDeSurincantation(combat.banc.getState(), cles(id, ...Array.from({ length: n }, () => o)))?.motif ?? null;
    expect([refus(auPlus), refus(auPlus + 1)], o).toEqual([null, auPlus === max ? 'choixHorsBornes' : 'surincantationEpuisee']);
  }
  expect(fenetreDIncantation(combat.banc.getState())!.surincantation!.axes.map((a) => a.axe), 'plus aucune échelle à côté des options').not.toContain('option');
}

const jet: CastResult = { cast: true, sl: drFixe(4), niRequired: 0, roll: 10, target: 85, isCritical: false, isFumble: false };
/** Un combattant posé en (`x`, 0). */
export const pose = (id: string, camp: Combatant['camp'], x: number, plus: Partial<Combatant> = {}) => combattantDeTest({ id, label: id, camp, pos: { x, y: 0 }, wounds: blessuresDeBase(20), ...plus });
/** Le lanceur du moteur, en (0, 0). */
export const IA = () => pose('ia', 'ennemis', 0, { characteristics: { sociabilite: 20, 'force-mentale': 40, intelligence: 40 } } as Partial<Combatant>);
/** Le plan de Surincantation du moteur `ia` pour `id`, à 4 DR. */
export const plan = (id: string, cibleId: string, pool: Combatant[], enZone?: { x: number; y: number }, ia = IA()) => {
  return aiOvercastPlan(null, ia, { targetId: cibleId, ...(enZone ? { zone: { center: null, autoCenter: enZone } } : {}) }, sort(id), jet, [ia, ...pool]);
};
/** Les prises de chaque option du plan. */
export const compte = (p: ReturnType<typeof plan>) => Object.fromEntries([...new Set(p.optionsDeSurincantation ?? [])].map((k) => [k.split(':')[2], p.optionsDeSurincantation!.filter((x) => x === k).length]));
