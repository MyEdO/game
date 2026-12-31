/**
 * Le Test opposé d'un acteur que l'IA mène contre un héros qu'un siège tient : le héros jette dans sa fenêtre, puis l'acteur
 * contre ce jet ; l'adversaire que nul ne tient garde son jet figé à l'ouverture. LDB 12 l.160 ; LDB 14 l.159 ;
 * LDB 16 l.66 ; LDB 17 l.17 ; #3005
 */
import { describe, expect, it } from 'vitest';
import { catalogueAvec } from '../../data/catalogueAvec.testkit';
import { idDeFixture } from '../../data/idDeFixture.testkit';
import { combattantDeTest, blessuresDeBase } from '../../engine/combattantDeTest.testkit';
import { stacks } from '../../engine/conditions';
import { elanFixe } from '../../engine/elan.testkit';
import { engage } from '../../engine/engagement';
import { setGrapple } from '../../engine/grapple';
import type { Combatant } from '../../engine/types';
import { ouvrirLeBanc, SANS_DEROUTE, type Banc } from '../banc.testkit';
import { imposerLesD100 } from '../battleRng.testkit';
import { MELEE, reluDans } from '../combatDeTest.testkit';
import { startDesarmer, startDistraire } from '../combatManeuvers';
import { PASSE } from '../laissezPasser.testkit';
import { emptyScene } from '../monde/scene';
import type { CascadeStep } from '../pendings/cascade';
import { startDisengage } from '../rompreLeContact';
import { ouvrirLeCoup } from './coupsDAvantage';
import { startAuContact } from './deplacement';
import { ouvrirLaRecuperation } from './gestes/offerts';
import { startGrapple } from './incantation';

const TALENT = 'temoin-du-test-oppose';
const FIXTURES = {
  'talents.json': [{
    id: TALENT, type: 'talents', label: 'Témoin de fixture', max: 1, test: null, desc: '', specs: [], source: { book: 'livre-de-base', page: 1 },
    combat: { distraire: { tests: [{ id: 'athletisme' }], contre: { id: 'calme' } } },
    effects: [{ trigger: 'onOwnTestPassed', on: 'soi', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id: 'hemorragique' }, value: 1 }] } } }],
  }],
} as never;
const CAT = {
  '4e': catalogueAvec(FIXTURES, { coeur: '4e', regles: { ...SANS_DEROUTE, 'combat-longueur-arme': true } }),
  '5e': catalogueAvec(FIXTURES, { coeur: '5e', regles: { ...SANS_DEROUTE } }),
};

let banc: Banc;
const g = () => banc.getState();
const etapes = (): CascadeStep[] => g().pendingCascade?.participants ?? [];

/** Le héros `h`, porteur du Talent témoin, au contact de l'ennemi `e` ; `actif` tient le tour. */
function duel(coeur: keyof typeof CAT, actif: 'h' | 'e', { h: duHeros, e: deLEnnemi }: { h?: Partial<Combatant>; e?: Partial<Combatant> } = {}): { h: Combatant; e: Combatant } {
  banc = ouvrirLeBanc({ catalogue: CAT[coeur], desFixes: true });
  const de = (id: string, camp: Combatant['camp'], x: number, over?: Partial<Combatant>): Combatant => combattantDeTest({
    id, label: id, camp, pos: { x, y: 2 }, weapons: [MELEE], wounds: blessuresDeBase(20), characteristics: { 'capacite-de-combat': 40, force: 40, agilite: 40, 'force-mentale': 40 },
    talents: [{ talentId: idDeFixture('talent', TALENT), times: 1 }], ...over,
  });
  const h = de('h', 'groupe', 2, duHeros), e = de('e', 'ennemis', 3, { talents: [], ...deLEnnemi });
  engage(h, e);
  const order = ['h', 'e'];
  banc.setState({
    mode: 'battle', party: [h], scene: emptyScene('test-oppose'), pendingCascade: null,
    battle: { combatants: [h, e], order, baseOrder: order, turn: order.indexOf(actif), round: 1, action: null, selectedSpellId: null, reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null } as never,
  });
  return { h, e };
}
const empetrePar = (sourceId: string): Partial<Combatant> => ({ conditions: [{ id: 'empetre', value: 1, pionsLies: [{ rang: 1, entrave: { sourceId } }] }] });

/** Joue la fenêtre du héros au résultat `deDuHeros`, l'acteur jetant `deDeLActeur` ; rend l'étape `kind` de l'acteur, jouée. */
function jouer(kind: string, deDuHeros: number, deDeLActeur: number): CascadeStep | undefined {
  const { id } = etapes()[0];
  g().jetLancer('cascade', id);
  g().jetImposerLeResultat('cascade', deDuHeros, id);
  let jouee: CascadeStep | undefined;
  const fin = banc.subscribe((s) => { jouee = s.pendingCascade?.participants.find((x) => x.kind === kind && x.result) ?? jouee; });
  imposerLesD100(deDeLActeur);
  g().jetValider('cascade');
  fin();
  return jouee;
}

const ENNEMI_QUI_AGIT: [string, string, (e: Combatant, h: Combatant) => void, { h?: Partial<Combatant>; e?: Partial<Combatant> }?][] = [
  ['Empoignade', 'empoignade', (e, h) => { setGrapple(h, e); startGrapple(g, banc.setState, PASSE, e, h); }],
  ['se libérer', 'liberation', (e) => ouvrirLaRecuperation(g, banc.setState, e, 'empetre', false), { e: empetrePar('h') }],
  ['Au contact', 'auContact', (e, h) => startAuContact(g, banc.setState, PASSE, e, h)],
  ['Distraire', 'distraire', (e, h) => startDistraire(g, banc.setState, e, [h]), { e: { talents: [{ talentId: idDeFixture('talent', TALENT), times: 1 }] } }],
  ['Désarmer', 'desarmer', (e, h) => startDesarmer(g, banc.setState, e, [h])],
  ['Battre', 'coupDAvantage', (e, h) => ouvrirLeCoup(g, banc.setState, 'battre', e, [h])],
  ['se désengager', 'esquiveDuDesengagement', (e) => startDisengage(g, banc.setState, e), { h: { advantage: elanFixe(1) } }],
];

describe.each(['4e', '5e'] as const)('au cœur %s, l’adversaire que l’IA mène contre le héros', (coeur) => {
  it.each(ENNEMI_QUI_AGIT)('%s : le héros jette d’abord, dans sa fenêtre', (_nom, _kind, ouvrir, fiches) => {
    const { h, e } = duel(coeur, 'e', fiches);
    ouvrir(e, h);
    const [premiere, ...suite] = etapes().filter((x) => !x.committed);
    expect([premiere.kind, premiere.actorId, premiere.result, premiere.annulable, premiere.meta?.opposeEnAttente?.etape.annulable, suite]).toEqual(['adverseDuTestOppose', 'h', null, undefined, undefined, []]);
  });

  it('Empoignade : le dé choisi du héros est celui de l’opposition, et l’issue suit', () => {
    for (const [duHeros, deLEnnemi, reussi] of [[5, 95, false], [95, 5, true]] as const) {
      const { h, e } = duel(coeur, 'e');
      setGrapple(h, e);
      startGrapple(g, banc.setState, PASSE, e, h);
      expect(jouer('empoignade', duHeros, deLEnnemi)).toMatchObject({ actorId: 'e', meta: { opposed: { attackerId: 'h', aT: { roll: duHeros } } }, result: { roll: deLEnnemi, success: reussi } });
    }
  });

  it('se libérer : le dé choisi du héros est celui de l’entrave, et l’issue suit', () => {
    for (const [duHeros, deLEnnemi, reste] of [[5, 95, 1], [95, 5, 0]] as const) {
      const { e } = duel(coeur, 'e', { e: empetrePar('h') });
      ouvrirLaRecuperation(g, banc.setState, e, 'empetre', false);
      expect(jouer('liberation', duHeros, deLEnnemi)).toMatchObject({ actorId: 'e', meta: { opposed: { attackerId: 'h', aT: { roll: duHeros } } } });
      expect(stacks(reluDans(g, e), 'empetre', CAT[coeur])).toBe(reste);
    }
  });

  it.each([[5, 95, 1], [95, 5, 0]])('l’issue du jet du héros se joue une fois, à la clôture de l’opposition (%i contre %i)', (duHeros, deLEnnemi, attendues) => {
    const { h, e } = duel(coeur, 'e', { e: empetrePar('h') });
    ouvrirLaRecuperation(g, banc.setState, e, 'empetre', false);
    jouer('liberation', duHeros, deLEnnemi);
    expect(stacks(reluDans(g, h), 'hemorragique', CAT[coeur])).toBe(attendues);
  });

  it('la fenêtre du héros traverse une sauvegarde et se reprend', () => {
    const { h, e } = duel(coeur, 'e');
    setGrapple(h, e);
    startGrapple(g, banc.setState, PASSE, e, h);
    const avant = g().pendingCascade;
    const relu = JSON.parse(JSON.stringify(avant));
    expect(relu).toEqual(avant);
    banc.setState({ pendingCascade: relu });
    expect(jouer('empoignade', 95, 5)).toMatchObject({ meta: { opposed: { aT: { roll: 95 } } }, result: { success: true } });
  });

  it('le héros qui empoigne l’ennemi : le jet de celui-ci est figé à l’ouverture, et le héros peut y renoncer', () => {
    const { h, e } = duel(coeur, 'h');
    setGrapple(h, e);
    imposerLesD100(37);
    startGrapple(g, banc.setState, PASSE, h, e);
    expect(etapes()).toHaveLength(1);
    expect(etapes()[0]).toMatchObject({ kind: 'empoignade', actorId: 'h', result: null, annulable: {}, meta: { opposed: { attackerId: 'e', aT: { roll: 37 } } } });
  });
});
