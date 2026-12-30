/**
 * Le corps poussé ou tiré par-dessus un bord tombe, par chacun des gestes qui le projettent, sous les cœurs 4e et 5e :
 * il est posé en bas, sa chute le blesse, et la suite du geste attend son dé. LDB 15 l.80, l.84 ; LDB 47 l.477 ;
 * LDB 62 l.270-272 ; LDB 85 l.213 ; CRB 021 l.592 ; CRB 021 l.109 ; LDB 14 l.177 ; #7682, #5841, #5842
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AttackResult, RollBreakdown } from '../engine/combat';
import { bouclierDeFixture, qualiteDeFixture, TALENT_SHIELDSMAN_FX } from '../engine/bouclierDuCrb.testkit';
import { blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { advantageCampOf, emptyPools } from '../engine/advantagePool';
import { poserLElan } from '../engine/elan';
import { isEngagedWith, setEngaged } from '../engine/engagement';
import { hasCondition, poserLEtat } from '../engine/conditions';
import { issueDuCoupDeTest } from '../engine/journal.testkit';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import type { Combatant } from '../engine/types';
import { mouvementDeVol } from '../engine/encumbrance';
import { bibliothequeDe, composer, livreAugmente, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { testScene } from '../scenes/test-fixture';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { bus, EVT } from './bus';
import { avanceEtapeCascade, draineCascade } from './cascade.testkit';
import { lesDesA } from './battleRng.testkit';
import { cliquerSurLeCombattant } from './combatOrParty';
import { spendableAdvantage } from './combat/advantagePool';
import { runCombatFlow } from './combat/triggeredTest';
import { MELEE, reluDans } from './combatDeTest.testkit';
import { applyAttackResult } from './combat/toucheDuCoup';
import { apprendre, avecLesConditions, catalogueDuDuel, combatDeLElan, herosDeLElan } from './elanDuDuel.testkit';
import { seChevauchent } from './monde/combatGeometry';
import { placeCombatant } from './monde/spawn';
import type { Pt } from './monde/path';
import type { Scene } from './monde/scene';
import { tablesPosees } from './tablesPosees';
import { PASSE } from './laissezPasser.testkit';
import { idDeLIncantation, jeterLIncantation } from './incantation.testkit';
import { incantationEnCours } from './etapeDIncantation';
import { poserLesBlessures } from '../engine/characteristics';

const PERTURBANTE = 'perturbante-de-fixture';
/** La réaction de Porte-bouclier aux deux cœurs. AA 86 l.79 ; CRB 021 l.592 */
const PORTE_BOUCLIER = { ...TALENT_SHIELDSMAN_FX, id: 'porte-bouclier-des-deux-coeurs', combat: { advantageDefenseReaction: { avantage: 1 } }, variants: [] };
const ajouts = { talents: [PORTE_BOUCLIER], qualities: [qualiteDeFixture(PERTURBANTE, { pushback: true }, {})] };
const SOURCE = { book: 'livre-de-base', page: 1 } as const;
/** Un Sort qui pousse de 4 m, à l'impact de 30 Dégâts, chaque cible de sa zone autour du lanceur. LDB 47 l.477 */
const SORT = {
  id: 'poussee-de-fixture', type: 'spells', label: 'Poussée de fixture', famille: 'arcane', ecole: 'Magie des Arcanes', subType: null, cn: 4,
  range: { kind: 'self' }, target: { kind: 'area', span: 'radius', metres: 4, excludesCaster: true }, duration: { kind: 'instant' }, desc: 'Texte.', source: SOURCE,
  effects: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'push', metres: 4, impact: { damage: 30 } }] } },
};
/** La Langue préhensile et le Trait qui la porte. LDB 85 l.213 */
const LANGUE = {
  id: 'langue-de-fixture', type: 'maneuvers', label: 'Langue de fixture', kind: 'langue', activation: 'free', coutEnAvantage: 1, stat: 'capacite-de-tir',
  defense: 'esquive', ciblage: 'distance', entraine: 'proie', source: SOURCE, rendu: null, stake: 'Langue', stakeForm: 'descripteur',
  effects: [{ trigger: 'onHit', on: 'victime', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id: 'empetre' }, value: 1 }] } } }],
};
const TRAIT_LANGUE = { id: 'trait-langue-de-fixture', type: 'traits', label: 'Langue de fixture', desc: 'Texte.', source: SOURCE, range: true, grantsManeuvers: [{ id: LANGUE.id }], attaque: true };
const avecLesGestes = (cat: Catalogue): Catalogue => {
  const livre = bibliothequeDe(cat);
  return composer({ ...livre, ...livreAugmente(livre, { 'spells.json': [SORT], 'maneuvers.json': [LANGUE], 'traits.json': [TRAIT_LANGUE] }) }, cat.composition);
};
const COEURS: [string, Catalogue, boolean][] = [
  ['4e', avecLesGestes(catalogueDuDuel({ regles: {} }, ajouts)), true],
  ['5e', avecLesGestes(avecLesConditions(catalogueDuDuel({ regles: {}, coeur: '5e' }, ajouts), ['empoisonne', 'sonne'])), false],
];
/** Le cœur 4e sous l'Avantage de groupe. AA 86 l.79, l.87-93 */
const AU_GROUPE = avecLesGestes(catalogueDuDuel({ regles: { 'combat-aa-avantage-groupe': true } }, ajouts));
/** Le bord de la falaise : les cases d'abscisse inférieure ou égale sont à 4 m, les autres à 0. */
const BORD = 11, HAUT_M = 4;
const BE = 3;
/** Blessures d'une chute de 4 m, `de` son dé éventuel. LDB 15 l.80 */
const chute = (de: number) => 3 * HAUT_M + de - BE;
/** La Blessure de la rangée 46-50 des Blessures critiques à la jambe, que la chute impose à qui rate son Test de Résistance. CRB 037 l.45 ; CRB 038 l.175 */
const ENTORSE = 1;

afterEach(() => { vi.restoreAllMocks(); });

describe.each(COEURS)('le corps projeté par-dessus un bord, au cœur %s', (_coeur, cat, aUnDe) => {
  let banc: Banc;
  const relu = (c: Combatant): Combatant => reluDans(banc.getState, c);
  const DE = 5, attendu = chute(aUnDe ? DE : 0), auTotal = attendu + (aUnDe ? 0 : ENTORSE);
  /** Joue `corps` sous le dé de chute `DE` ; `finir` valide ce qui attend, `d100` les autres dés. */
  const sousLesDes = (corps: () => void, d100 = 50) => lesDesA(DE, d100, corps);
  const finir = (d100?: number) => sousLesDes(() => { draineCascade(banc.getState, 40); }, d100);
  const perdues = (c: Combatant) => relu(c).wounds.max - relu(c).wounds.current;

  /** H en (10,10) et E en (11,10), Engagés, au bord d'une falaise que `terrain` peut border d'eau. */
  function auBord({ ennemis = 1, enBas = 'herbe', catalogue = cat }: { ennemis?: number; enBas?: string; catalogue?: Catalogue } = {}): { H: Combatant; E: Combatant; T: Combatant } {
    banc = ouvrirLeBanc({ catalogue, cadence: 'manuel', desFixes: true });
    banc.getState().ensemencerLeTirage(3);
    const { H: [H], E: [E, T] } = combatDeLElan(banc, testScene(), [herosDeLElan()], ennemis);
    const s = banc.getState().scene!, { w, h } = s.dimensions, haut = (i: number) => i % w <= BORD;
    const scene = { ...s, walls: [], entities: [], layers: [{ z: 0, tiles: Array.from({ length: w * h }, (_, i) => (haut(i) ? 'herbe' : enBas)), height: Array.from({ length: w * h }, (_, i) => (haut(i) ? HAUT_M : 0)) }] } as Scene;
    banc.setState({ scene });
    poserEn(H, { x: BORD - 1, y: 10 });
    poserEn(E, { x: BORD, y: 10 });
    if (T) poserEn(T, { x: 3, y: 3 });
    poserLesBlessures(relu(E), blessuresDeBase(40, 40, relu(E)));
    setEngaged(relu(H), relu(E));
    return { H, E, T };
  }
  const poserEn = (c: Combatant, p: Pt) => placeCombatant(relu(c), banc.getState().scene, p, cat);

  const jet = (success: boolean, roll: number): RollBreakdown => ({ roll, success: verdictFixe(success), sl: drFixe(success ? 1 : -1) }) as RollBreakdown;
  /** Un Test opposé de Corps à corps gagné par l'attaquant (`touche`) ou par le défenseur, de `netSL`. */
  const coup = (touche: boolean, netSL = touche ? 2 : -2): AttackResult => ({
    hit: touche, attackerRoll: 21, defenderRoll: 87, defenderDetail: jet(!touche, 87), netSL, location: 'corps',
    damage: touche ? 9 : 0, woundsLost: touche ? 1 : 0, critical: false, advantageTo: touche ? 'attaquant' : 'defenseur', defenderDefeated: false,
    issue: issueDuCoupDeTest(touche), attackerDetail: jet(touche, 21),
  });
  const porteBouclier = (c: Combatant) => {
    apprendre(relu(c), PORTE_BOUCLIER.id);
    relu(c).weapons = [MELEE, bouclierDeFixture(2)];
    poserLElan(relu(c), 4);
  };
  const POUSSE = { op: 'push', metres: 4 } as const;

  /** Chaque geste qui projette E de H, et l'arme par laquelle il part. */
  const GESTES: Record<string, (H: Combatant, E: Combatant) => void> = {
    'le bouclier en attaque': (H, E) => {
      porteBouclier(H);
      relu(H).modeDeTouche = 'repousse';
      applyAttackResult(banc.getState, banc.setState, relu(H), relu(E), MELEE, coup(true), { suite: { passe: PASSE } });
    },
    'le bouclier en défense': (H, E) => {
      porteBouclier(H);
      applyAttackResult(banc.getState, banc.setState, relu(E), relu(H), MELEE, { ...coup(false), parryWeapon: bouclierDeFixture(2) }, { suite: { passe: PASSE, reaction: 'repousser' } });
    },
    'l’arme Perturbante': (H, E) => {
      relu(H).modeDeTouche = 'repousse';
      applyAttackResult(banc.getState, banc.setState, relu(H), relu(E), { ...MELEE, qualities: [{ id: PERTURBANTE as never }] }, coup(true), { suite: { passe: PASSE } });
    },
    'l’op `push`': (H, E) => runCombatFlow(
      { get: banc.getState, set: banc.setState, target: relu(E), caster: relu(H), label: 'Poussée' },
      { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [POUSSE] } },
    ),
    'la Langue': (H, E) => {
      poserEn(H, { x: 15, y: 10 });
      relu(H).engagedWith = []; relu(E).engagedWith = [];
      Object.assign(relu(H), { size: 'grande' });
      poserLEtat(relu(E), 'empetre', 1, cat);
      tablesPosees().apresToucheDeManoeuvre(banc.getState, banc.setState, relu(H), { kind: 'langue', label: 'Langue', entraine: 'proie' } as never, relu(E), 0);
    },
  };
  /** Le lancement du Sort de poussée par H à son tour. */
  const lancerLeSort = (H: Combatant) => {
    Object.assign(relu(H), { spells: [SORT.id], skills: [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 60 }] });
    const jeu = banc.getState;
    jeu().incanterLeSort(H.id, SORT.id);
    jeterLIncantation(jeu());
    jeu().jetImposerLeResultat('cascade', 13, idDeLIncantation(jeu()));
    expect(incantationEnCours(jeu())?.result, 'le Sort est lancé').toMatchObject({ cast: true });
    jeu().jetValider('cascade');
  };
  /** La manœuvre de Langue de H, en contrebas, jouée à son tour sur E. */
  const tirerLaLangue = (H: Combatant, E: Combatant) => {
    poserEn(H, { x: 15, y: 10 });
    relu(H).engagedWith = []; relu(E).engagedWith = [];
    Object.assign(relu(H), { size: 'grande', traits: [{ id: TRAIT_LANGUE.id, value: 3, range: 20 }] });
    poserLElan(relu(H), 1);
    banc.getState().armerLAttaque(LANGUE.id);
    cliquerSurLeCombattant(banc.getState, E.id);
    expect(banc.getState().pendingCascade?.participants.map((s) => s.kind), 'la manœuvre est ouverte').toEqual(['manoeuvre']);
    avanceEtapeCascade(banc.getState, () => 5);
  };
  /** La poussée au bouclier en attaque est du CRB. CRB 021 l.592 */
  const gestes = Object.entries(GESTES).filter(([nom]) => !aUnDe || nom !== 'le bouclier en attaque');

  it.each(gestes)('%s : posé au pied, où sa chute le blesse une fois', (_nom, geste) => {
    const { H, E } = auBord();
    sousLesDes(() => geste(H, E));
    expect(relu(E).pos, 'posé avant le dé').toMatchObject({ x: BORD + 1, y: 10 });
    expect(perdues(E), aUnDe ? 'la chute attend son dé' : 'aucun dé : la chute est jouée').toBe(aUnDe ? 0 : attendu);
    finir();
    expect(perdues(E)).toBe(auTotal);
    expect(hasCondition(relu(E), 'a-terre'), 'au-delà du BE').toBe(true);
  });

  it.each(gestes)('%s : le pied occupé, il reste au bord sans tomber', (_nom, geste) => {
    const { H, E, T } = auBord({ ennemis: 2 });
    poserEn(T, { x: BORD + 1, y: 10 });
    sousLesDes(() => geste(H, E));
    finir();
    expect([relu(E).pos, perdues(E), perdues(T)]).toMatchObject([{ x: BORD, y: 10 }, 0, 0]);
  });

  it.each(gestes.flatMap(([nom, geste]) => ([['moyenne', 'petite'], ['petite', 'minuscule']] as const).map(([pousse, auPied]) => [nom, pousse, auPied, geste] as const)))(
    '%s : une %s n’atterrit pas sur une %s au pied', (_nom, pousse, auPied, geste) => {
      const { H, E, T } = auBord({ ennemis: 2 });
      relu(E).size = pousse;
      relu(T).size = auPied;
      poserEn(T, { x: BORD + 1, y: 10 });
      sousLesDes(() => geste(H, E));
      finir();
      expect([relu(E).pos, relu(T).pos, perdues(E), perdues(T)]).toMatchObject([{ x: BORD, y: 10 }, { x: BORD + 1, y: 10 }, 0, 0]);
    });

  it.each(gestes.filter(([nom]) => nom !== 'la Langue').flatMap(([nom, geste]) => (['moyenne', 'petite'] as const).map((auPied) => [nom, auPied, geste] as const)))(
    '%s : une grande tombe où se tenait une %s, qui se dégage au pied (LDB 85 l.373-374)', (_nom, auPied, geste) => {
      const { H, E, T } = auBord({ ennemis: 2 });
      relu(E).size = 'grande';
      relu(T).size = auPied;
      poserEn(H, { x: BORD - 2, y: 10 });
      poserEn(E, { x: BORD - 1, y: 10 });
      poserEn(T, { x: BORD + 1, y: 10 });
      setEngaged(relu(H), relu(E));
      sousLesDes(() => geste(H, E));
      finir();
      expect(relu(E).pos, 'la grande au pied').toMatchObject({ x: BORD + 1, y: 10 });
      expect(seChevauchent(banc.getState().scene!, relu(E), relu(T), cat), 'aucun corps sous elle').toBe(false);
      expect([relu(T).pos!.h ?? 0, perdues(T), perdues(E)], 'la dégagée reste en bas').toEqual([0, 0, auTotal]);
    });

  /** Le Vol du corps que l'on projette. LDB 85 l.431-435 */
  const VOL = { traits: [{ id: 'vol', value: 80 }] } as unknown as Partial<Combatant>;
  const voler = (c: Combatant) => { Object.assign(relu(c), VOL); expect(mouvementDeVol({ ...relu(c), conditions: [] }, cat), 'il vole').not.toBeNull(); };

  it.each(gestes.filter(([nom]) => nom !== 'la Langue'))('%s : qui vole se pose au pied sans Dégâts (LDB 85 l.433-435 ; CRB 115 l.108)', (_nom, geste) => {
    const { H, E } = auBord();
    voler(E);
    sousLesDes(() => geste(H, E));
    expect(banc.getState().pendingCascade?.participants.some((s) => s.kind === 'chuteDe') ?? false).toBe(false);
    finir();
    expect([relu(E).pos, perdues(E), hasCondition(relu(E), 'a-terre')]).toMatchObject([{ x: BORD + 1, y: 10 }, 0, false]);
  });

  it.each(gestes)('%s : Empêtré, il ne vole plus et tombe', (_nom, geste) => {
    const { H, E } = auBord();
    voler(E);
    poserLEtat(relu(E), 'empetre', 1, cat);
    sousLesDes(() => geste(H, E));
    finir();
    expect([relu(E).pos, perdues(E)]).toMatchObject([{ x: BORD + 1, y: 10 }, auTotal]);
  });

  it.each(gestes)('%s : le cavalier d’une monture qui vole se pose avec elle', (nom, geste) => {
    const { H, E, T } = auBord({ ennemis: 2 });
    poserEn(T, { x: BORD, y: 10 });
    relu(E).mountId = T.id;
    relu(T).riderId = E.id;
    voler(T);
    sousLesDes(() => geste(H, E));
    finir();
    expect([nom, relu(E).pos, relu(T).pos, perdues(E), perdues(T)]).toMatchObject([nom, { x: BORD + 1, y: 10 }, { x: BORD + 1, y: 10 }, 0, 0]);
  });

  it.each(gestes)('%s : un corps que la scène porte ne bouge ni ne tombe, sans animation', (_nom, geste) => {
    const { H, E } = auBord();
    relu(E).bodyShape = 'structure';
    const anims: string[] = [], cesser = bus.on(EVT.ANIM_MOVE, ({ id }) => anims.push(id));
    sousLesDes(() => geste(H, E));
    cesser();
    expect(banc.getState().pendingCascade?.participants.some((s) => s.kind === 'chuteDe') ?? false).toBe(false);
    finir();
    expect([relu(E).pos, perdues(E), anims.filter((id) => id === E.id)]).toMatchObject([{ x: BORD, y: 10 }, 0, []]);
  });

  it('la Langue : une proie que la scène porte n’est pas dite entraînée', () => {
    const { H, E } = auBord();
    relu(E).bodyShape = 'structure';
    poserEn(H, { x: 15, y: 10 });
    relu(H).engagedWith = []; relu(E).engagedWith = [];
    Object.assign(relu(H), { size: 'grande' });
    poserLEtat(relu(E), 'empetre', 1, cat);
    const lignes = tablesPosees().apresToucheDeManoeuvre(banc.getState, banc.setState, relu(H), { kind: 'langue', label: 'Langue', entraine: 'proie' } as never, relu(E), 0);
    expect(JSON.stringify(lignes)).not.toContain('entrainer');
  });

  it('l’op `push` : l’occupant au pied du bord n’est pas heurté', () => {
    const { H, E, T } = auBord({ ennemis: 2 });
    poserEn(T, { x: BORD + 1, y: 10 });
    sousLesDes(() => runCombatFlow({ get: banc.getState, set: banc.setState, target: relu(E), caster: relu(H), label: 'Poussée' },
      { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ ...POUSSE, impact: { damage: 30, personnages: true } }] } }));
    finir();
    expect([relu(E).pos, perdues(E), perdues(T)]).toMatchObject([{ x: BORD, y: 10 }, 0, 0]);
  });

  // L'opposé perdu ne coûte rien à la réserve du groupe. AA 86 l.79, l.87-93
  if (aUnDe) it('la réaction au bouclier qui fait tomber l’attaquant laisse jouer son arme Perturbante, une fois chacune', () => {
    const { H, E } = auBord({ catalogue: AU_GROUPE });
    porteBouclier(H);
    poserLesBlessures(relu(H), blessuresDeBase(40, 40, relu(H)));
    relu(E).modeDeTouche = 'repousse';
    banc.setState((s) => ({ battle: { ...s.battle!, advantagePools: { ...emptyPools(), [advantageCampOf(H)]: 4 } } }));
    const reserve = () => spendableAdvantage(banc.getState().battle, relu(H));
    const elan = reserve(), anims: string[] = [], cesser = bus.on(EVT.ANIM_MOVE, ({ id }) => anims.push(id));
    sousLesDes(() => applyAttackResult(banc.getState, banc.setState, relu(E), relu(H), { ...MELEE, qualities: [{ id: PERTURBANTE as never }] }, { ...coup(true, 6), parryWeapon: bouclierDeFixture(2) }, { suite: { passe: PASSE, reaction: 'repousser' } }));
    expect(banc.getState().pendingCascade?.participants.find((s) => s.kind === 'chuteDe')?.meta?.apresSuite, 'la suite reprend à la réaction').toMatchObject([{ verbe: 'apresCoup', queue: { depuis: 'reaction' } }]);
    const paye = reserve();
    finir();
    cesser();
    expect([relu(E).pos!.x, perdues(E)], 'l’attaquant au pied').toEqual([BORD + 1, attendu]);
    expect(relu(H).pos!.x, 'le défenseur recule à son tour').toBeLessThan(BORD - 1);
    expect(anims).toEqual([E.id, H.id]);
    expect([paye, reserve()], 'la réaction ne se paie qu’une fois').toEqual([elan - 1, elan - 1]);
  });

  it.each(gestes)('%s : le bord d’une eau le retient, sans chute ni impact', (_nom, geste) => {
    const { H, E } = auBord({ enBas: 'eau' });
    sousLesDes(() => geste(H, E));
    finir();
    expect([relu(E).pos, perdues(E)]).toMatchObject([{ x: BORD, y: 10 }, 0]);
  });

  // Le cavalier À Terre se relève à côté de sa monture, au pied du bord, sans tomber encore de sa selle. AA 69 l.19
  it.each(gestes)('%s : la monture et son cavalier tombent ensemble, chacun sa chute', (_nom, geste) => {
    const { H, E, T } = auBord({ ennemis: 2 });
    poserEn(T, { x: BORD, y: 10 });
    poserLesBlessures(relu(T), blessuresDeBase(40, 40, relu(T)));
    relu(E).mountId = T.id;
    relu(T).riderId = E.id;
    sousLesDes(() => geste(H, E));
    finir();
    expect(relu(T).pos).toMatchObject({ x: BORD + 1, y: 10 });
    expect(relu(E).pos!.x, 'au pied du bord').toBeGreaterThan(BORD);
    expect(relu(E).mountId).toBeUndefined();
    expect([perdues(E), perdues(T)]).toEqual([auTotal, auTotal]);
  });

  const CONCLUANTS: typeof gestes = [
    ...gestes.filter(([nom]) => nom !== 'l’op `push`' && nom !== 'la Langue'), ['le lancement du Sort', lancerLeSort], ['la manœuvre de Langue', tirerLaLangue],
  ];
  it.each(CONCLUANTS)('%s : la chute mortelle du dernier ennemi conclut le combat', (_nom, geste) => {
    const { H, E } = auBord();
    poserLesBlessures(relu(E), { ...relu(E).wounds, current: 1 });
    sousLesDes(() => geste(H, E), 100);
    finir(100);
    expect(relu(E).pos, 'tombé du bord').toMatchObject({ x: BORD + 1, y: 10 });
    expect(banc.getState().battle!.over).toBe('victoire');
  });

  it('le lancement du Sort : le bord d’une eau retient la cible, sans Dégât d’impact', () => {
    const { H, E } = auBord({ enBas: 'eau' });
    sousLesDes(() => lancerLeSort(H));
    finir();
    expect([relu(E).pos, perdues(E)]).toMatchObject([{ x: BORD, y: 10 }, 0]);
  });

  it('l’op `push` : l’impact ne frappe que l’obstacle, et l’op qui la suit attend les dés de la chute', () => {
    const { H, E } = auBord();
    sousLesDes(() => runCombatFlow({ get: banc.getState, set: banc.setState, target: relu(E), caster: relu(H), label: 'Poussée' }, { kind: 'sequence', etapes: [
      { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ ...POUSSE, impact: { damage: 30 } }] } },
      { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id: 'aveugle' }, value: 1 }] } },
    ] } as never));
    expect(hasCondition(relu(E), 'aveugle'), 'la suite attend').toBe(false);
    finir();
    expect([hasCondition(relu(E), 'aveugle'), perdues(E)]).toEqual([true, auTotal]);
  });

  it('la Langue : la suite de la touche se joue sur la proie tombée, après son dé', () => {
    const { H, E } = auBord();
    sousLesDes(() => GESTES['la Langue'](H, E));
    const attend = !!banc.getState().pendingCascade?.participants.some((s) => s.kind === 'suiteDeLaLangue');
    finir();
    expect([attend, relu(H).grapplingWith]).toEqual([false, [E.id]]);
  });

  it.each(gestes.filter(([nom]) => nom !== 'l’op `push`' && nom !== 'la Langue'))('%s : l’après-coup reprend après le dé de la chute', (_nom, geste) => {
    const { H, E } = auBord();
    sousLesDes(() => geste(H, E));
    const enAttente = banc.getState().pendingCascade?.participants.find((s) => s.kind === 'chuteDe')?.meta?.apresSuite?.map((s) => s.verbe);
    expect(enAttente).toEqual(aUnDe ? ['apresCoup'] : undefined);
    finir();
    expect(banc.getState().pendingCascade).toBeNull();
  });

  it.each(gestes.filter(([nom]) => nom.startsWith('le bouclier')))('%s : le couple est dégagé quand la chute s’ouvre', (_nom, geste) => {
    const { H, E } = auBord();
    const engagesEnBas: boolean[] = [];
    const cesser = banc.subscribe(() => { if (relu(E).pos?.x === BORD + 1) engagesEnBas.push(isEngagedWith(relu(H), relu(E))); });
    sousLesDes(() => geste(H, E));
    cesser();
    expect(engagesEnBas[0]).toBe(false);
  });
});
