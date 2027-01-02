/**
 * LES CHOIX DE COMBAT SELON LA CADENCE (#7854) : en Rapide, chaque choix d'un porteur tenu par un siège attend le joueur ; en
 * Auto, aucun ne l'attend. LDB 10 l.249-253 ; LDB 14 l.159 ; LDB 47 l.309 ; LDB 71 l.35 ; LDB 85 l.213 ; VDM 39 l.186 ;
 * VDM 63 l.78 ; HEPG 30 ; SWC 05
 */
import { describe, expect, it } from 'vitest';
import type { ManeuverDef } from '../data';
import type { Cadence } from '../engine/cadence';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { poserLEtat } from '../engine/poseDesEtats';
import type { Flow } from '../engine/flowCore';
import { setGrapple } from '../engine/grapple';
import { ciblePsy } from '../engine/psych/ciblage';
import { PSY } from '../engine/psychology';
import type { Combatant } from '../engine/types';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { imposerLesD100 } from './battleRng.testkit';
import { acquerirLeTrait } from './cibleAcquise';
import { runCombatFlow } from './combat/triggeredTest';
import { resolveActGates } from './combat/turnHooks';
import { avanceEtapeCascade } from './cascade.testkit';
import { jouerLesClotures } from './effets/suites';
import { willAutoResolve } from './combatAuto';
import { MELEE } from './combatDeTest.testkit';
import { openRoundEndCascade } from './combat/passageDuTour';
import { poursuivreLesFrappes } from './combat/gratuites';
import { startGrapple } from './combat/incantation';
import { runCombatHooks } from './combatHooks';
import type { BattleState } from './etatDeBataille';
import type { CascadeStep } from './pendings/cascade';
import { tablesPosees } from './tablesPosees';
import { PASSE } from './laissezPasser.testkit';
import { attaqueEnCours } from './combat/attaqueEnCours';
import { emptyScene } from './monde/sceneNeuve';

interface Champ { banc: Banc; h: Combatant; a: Combatant; b: Combatant }
interface Cas { nom: string; kind: string; heros?: Partial<Combatant>; jouer: (c: Champ) => void }

const blesse = (amount: number): Flow => ({ kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'wounds', amount, ignoreTB: true, ignoreAP: true }] } }) as Flow;
const jouerLeFlow = ({ banc, h, a }: Champ, flow: object): void =>
  runCombatFlow({ get: banc.getState, set: banc.setState, target: a, caster: h, label: 'Fixture', opsCtx: { catalogue: banc.getState().catalogue, drDOption: 2, ciblesDesignables: ['a', 'b'], source: { kind: 'sort', id: 'geyser' } } as never }, flow as Flow);
const finirLeRound = ({ banc }: Champ): void => {
  runCombatHooks('onRoundEnd', { get: banc.getState, set: banc.setState, battle: banc.getState().battle!, sink: () => {} });
  openRoundEndCascade(banc.getState, banc.setState);
};
const gate = (effet: object): Partial<Combatant> => ({ activeEffects: [{ label: 'Entrave de fixture', duration: { scale: 'rounds', left: 3 }, ...effet }] }) as never;
const FRAPPE_OFFERTE = { kind: 'effet', effet: { type: 'ops', on: 'caster', ops: [{ op: 'grantFreeAttack', weapon: 'held', when: 'immediate' }] } } as Flow;
const LANGUE = { id: 'langue-de-fixture', type: 'maneuvers', label: 'Langue de fixture', kind: 'langue', activation: 'free', entraine: 'proie', effects: [] } as unknown as ManeuverDef;

const CAS: readonly Cas[] = [
  { nom: 'la Cible d’un Trait acquis', kind: 'cibleAcquise',
    jouer: ({ banc, h }) => { const [x, y] = [ciblePsy.groupe('peau-verte'), ciblePsy.groupe('skaven')]; acquerirLeTrait(banc.getState, banc.setState, h, PSY.animosite, { candidats: [x, y], parDefaut: x }); } },
  { nom: 'l’adversaire que l’auteur désigne', kind: 'cibleChoisie', jouer: (c) => jouerLeFlow(c, { kind: 'pourChaque', who: { auChoix: { count: 1 } }, faire: blesse(1) }) },
  { nom: 'l’option d’un effet', kind: 'choixDeclenche',
    jouer: (c) => jouerLeFlow(c, { kind: 'choix', invite: 'Frapper ?', options: [{ id: 'oui', label: 'Oui', flow: blesse(1) }, { id: 'non', label: 'Non' }] }) },
  { nom: 'la personne d’un Trait', kind: 'personneChoisie', jouer: (c) => jouerLeFlow(c, { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'grantPsychTrait', psychType: { id: 'prejuge' }, envers: 'personneChoisie' }] } }) },
  { nom: 'la cible d’une répartition', kind: 'cibleRepartie', jouer: (c) => jouerLeFlow(c, { kind: 'repartition', count: 1, effects: blesse(1) }) },
  { nom: 'le corps à frapper', kind: 'corpsAFrapper',
    jouer: ({ banc }) => poursuivreLesFrappes(banc.getState, banc.setState, { fin: [], frappes: [{ frappeurId: 'h', cibles: ['a', 'b'], cle: 'fixture', label: 'Fixture',
      flow: FRAPPE_OFFERTE }] }) },
  { nom: 'la suite de la Langue', kind: 'suiteDeLaLangue', jouer: ({ banc, h, a }) => { poserLEtat(a, 'empetre', 1, banc.getState().catalogue); tablesPosees().apresToucheDeManoeuvre(banc.getState, banc.setState, h, LANGUE, a, 0); } },
  { nom: 'l’Action ou le Mouvement', kind: 'choixDAgir', heros: gate({ mouvementOuAction: true }), jouer: ({ banc, h }) => { resolveActGates(banc.getState, banc.setState, h); } },
  { nom: 'l’Action ou le Mouvement, le Test d’agir réussi', kind: 'choixDAgir', heros: gate({ testDAgir: { test: { characteristic: 'force-mentale', difficulty: 'intermediaire' } } }),
    jouer: ({ banc, h }) => { imposerLesD100(1); resolveActGates(banc.getState, banc.setState, h); } },
  { nom: 'la fin de la Frénésie', kind: 'choixDeclenche', heros: { talents: [{ talentId: 'controle-de-la-frenesie', times: 1 }], psychState: [{ type: 'frenesie' }] }, jouer: finirLeRound },
  { nom: 'la prolongation d’un Sort', kind: 'sortProlongeChoix',
    heros: { activeEffects: [{ label: 'Ailes de l’aigle', sourceSpellId: 'ailes-de-l-aigle', awaitingExtension: true, duration: { scale: 'rounds', left: 0 } }] } as never, jouer: finirLeRound },
];

/** `h`, tenu par le siège local, au contact de `a` et `b`, sous la `cadence`. */
function champ(cadence: Cadence, heros: Partial<Combatant> = {}): Champ {
  const banc = ouvrirLeBanc({ cadence });
  const de = (id: string, camp: 'groupe' | 'ennemis', x: number, over: Partial<Combatant> = {}): Combatant => {
    const c = combattantDeTest({ id, label: id, camp, pos: { x, y: 5 }, characteristics: { 'capacite-de-combat': 60, force: 60, endurance: 30, 'force-mentale': 30 }, wounds: blessuresDeBase(60), ...over });
    c.weapons = [{ ...MELEE, uid: `epee-${id}`, hand: 'main' }];
    return c;
  };
  const combatants = [de('h', 'groupe', 5, structuredClone(heros)), de('a', 'ennemis', 4), de('b', 'ennemis', 6)];
  const order = combatants.map((c) => c.id);
  const battle: BattleState = { combatants, order, baseOrder: order, turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null };
  banc.setState({ mode: 'battle', scene: { ...emptyScene('champ', 12, 12), metresPerTile: 2 }, battle, party: [combatants[0]], pendingCascade: null });
  const [h, a, b] = combatants;
  return { banc, h, a, b };
}

const courante = (banc: Banc): CascadeStep | undefined => { const p = banc.getState().pendingCascade; return p?.participants[p.cursor]; };

/** L'étape `kind` attend le joueur, et le pilote de cadence ne la tranche pas. */
function attend(banc: Banc, kind: string): void {
  const etape = courante(banc);
  expect([etape?.kind, etape?.chosen, willAutoResolve(banc.getState())]).toEqual([kind, undefined, false]);
  banc.jusquA(() => false);
  expect(courante(banc)?.id, 'le pilote ne l’a pas tranchée').toBe(etape!.id);
}

describe('un choix de combat selon la cadence (#7854)', () => {
  /** MUTATION : `surfaceDuChoix` égal à `surfaceOf` (`noyau/rollSeam.ts`) — rouge. */
  it.each(CAS)('Rapide : $nom attend le joueur', ({ kind, heros, jouer }) => {
    const c = champ('rapide', heros);
    jouer(c);
    attend(c.banc, kind);
  });

  it.each(CAS)('Auto : $nom se tranche sans étape', ({ kind, heros, jouer }) => {
    const c = champ('auto', heros);
    const vues = new Set<string>();
    c.banc.subscribe((s) => s.pendingCascade?.participants.forEach((e) => vues.add(e.kind)));
    jouer(c);
    expect([...vues]).not.toContain(kind);
  });

  it.each(CAS)('Rapide, porteur que personne ne tient : $nom se tranche sans étape', ({ kind, heros, jouer }) => {
    const c = champ('rapide', { ...heros, aiControlled: true });
    jouer(c);
    expect(c.banc.getState().pendingCascade?.participants.map((e) => e.kind) ?? []).not.toContain(kind);
  });

  /** MUTATION : `ouvrirLEtape` sans `arret: 'vraisChoix'` (`noyau/rollSeam.ts`) — rouge en Rapide. */
  it.each(['rapide', 'auto'] as const)('%s : l’issue d’une Empoignade gagnée d’office', (cadence) => {
    const { banc, h, a } = champ(cadence);
    setGrapple(h, a);
    imposerLesD100(99, 5);
    startGrapple(banc.getState, banc.setState, PASSE, h, a);
    const oppositions = () => banc.getState().battle!.log.flatMap((l) => (l.entree.sorte === 'opposition' ? [l.entree.vainqueur] : []));
    if (cadence === 'rapide') { attend(banc, 'issueDEmpoignade'); return; }
    banc.jusquA((x) => !x.pendingCascade);
    expect([banc.getState().pendingCascade, banc.getState().battle!.acted, oppositions()]).toEqual([null, true, ['defenseur']]);
    expect(banc.getState().battle!.combatants.find((c) => c.id === 'a')!.wounds.current, 'le défaut, les dégâts').toBeLessThan(60);
  });

  /** MUTATION : le choix inséré à chaque `testDAgir` réussi (`noyau/combat/turnHooks.ts`) — rouge. */
  it.each([[1, 1, ['choixDAgir'], 0], [99, 1, [], 1], [1, 99, [], 1]] as const)('Manuel : deux Tests d’agir (%i, %i) n’ouvrent un choix que réussis tous deux (LDB 71 l.35)', (premier, second, choix, mouvementsPerdus) => {
    const des = [premier, second];
    const { banc, h } = champ('manuel', { activeEffects: (['force-mentale', 'endurance'] as const).map((characteristic) => ({ label: characteristic, source: { kind: 'objet', id: 'racine-de-mandragore' }, duration: { scale: 'rounds', left: 3 }, testDAgir: { test: { characteristic, difficulty: 'intermediaire' } } })) } as never);
    resolveActGates(banc.getState, banc.setState, h);
    const vues: string[] = [];
    for (let i = 0; i < 9 && courante(banc); i++) {
      const etape = courante(banc)!;
      vues.push(etape.kind);
      avanceEtapeCascade(banc.getState, etape.kind === 'testDAgir' ? () => des[vues.length - 1] : undefined, () => 'mouvement');
    }
    expect(vues).toEqual(['testDAgir', 'testDAgir', ...choix]);
    expect([banc.getState().battle!.acted, banc.getState().battle!.movementUsed > 0]).toEqual([true, mouvementsPerdus > 0]);
  });
});

describe('Une clôture qui ouvre un jet d’attaque garde la main : la suivante attend le coup (#1474)', () => {
  it('la frappe accordée d’abord, l’horloge après elle', () => {
    const { banc } = champ('manuel');
    const minutes = () => banc.getState().gameTime;
    const avant = minutes();
    const frappe = { frappeurId: 'h', cibles: ['a'], cle: 'fixture', label: 'Fixture', flow: FRAPPE_OFFERTE };
    jouerLesClotures(banc.getState, banc.setState, [{ verbe: 'poursuivreLesFrappes', file: { fin: [], frappes: [frappe] } }, { verbe: 'avancerHorloge', minutes: 5 }]);
    expect({ attaque: !!attaqueEnCours(banc.getState()), ecoulees: minutes() - avant }).toEqual({ attaque: true, ecoulees: 0 });
    for (let i = 0; i < 20 && banc.getState().pendingCascade; i++) avanceEtapeCascade(banc.getState);
    expect(minutes() - avant).toBe(5);
  });
});
