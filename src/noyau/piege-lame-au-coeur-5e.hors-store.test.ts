/**
 * Piège-lame sous le cœur 5e, joué depuis le Critique de parade : proposé seulement à Taille au moins égale ; piéger
 * arrache la lame sans Test, qui tombe au sol ou passe dans la main libre du défenseur qui la saisit au vol (Disarm,
 * Momentum) ; le Test de Force Très difficile, DR de la parade ajouté, la brise sauf Incassable ; l'IA défenseur piège.
 * Témoin 4e : le Test opposé, sans condition de Taille. CRB 086 l.270-272 ; CRB 021 l.195 ; LDB 62 l.276-278 ; #6968
 */
import { describe, it, expect, afterEach, vi } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { draineEtapes } from './cascade.testkit';
import { reluDans } from './combatDeTest.testkit';
import { testScene } from '../scenes/scene.testkit';
import { apprendre, catalogueDuDuel, combatDeLElan, herosDeLElan, DESARMER } from './elanDuDuel.testkit';
import { applyAttackResult } from './combat/toucheDuCoup';
import { imposerLesD100 } from './battleRng.testkit';
import { qualiteDeFixture } from '../engine/bouclierDuCrb.testkit';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { setEngaged } from '../engine/engagement';
import { elanDe, poserLElan } from '../engine/elan';
import { verdictFixe, drFixe } from '../engine/tests.testkit';
import { issueDuCoupDeTest } from '../engine/journal.testkit';
import type { AttackResult, RollBreakdown } from '../engine/modeDeCombat';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { Combatant } from '../engine/types';
import type { SizeCategory } from '../engine/size';
import type { CascadeStep } from './pendings/cascade';
import { PASSE } from './laissezPasser.testkit';

const PIEGE = 'piege-lame-du-duel';
const INCASSABLE = 'incassable-du-duel';
const qualites = [
  qualiteDeFixture(PIEGE, { piegeALame: 'opposeDeForce' }, { capabilities: { piegeALame: 'arrachement', brisureDeLaLame: { characteristic: 'force', difficulty: 'difficile' } } }),
  qualiteDeFixture(INCASSABLE, { unbreakable: true }, { capabilities: { unbreakable: true } }),
];
const CAT_4E = catalogueDuDuel({ regles: {} }, { qualities: qualites });
const CAT_5E = catalogueDuDuel({ regles: {}, coeur: '5e' }, { qualities: qualites });
/** Le DR du Test de Corps à corps de la parade critique (double 22). */
const DR_DE_PARADE = 2;

afterEach(() => { vi.restoreAllMocks(); });

describe('Piège-lame au cœur 5e (CRB 086 l.270-272)', () => {
  let banc: Banc;
  const vif = (c: Combatant): Combatant => reluDans(banc.getState, c);

  /** Le défenseur D pare de sa lame Piège-lame tenue en main secondaire, la principale libre ; l'attaquant A tient une
   *  lame (`bladed`) de son inventaire. `defenseurHeros` : D est le héros, tenu par un siège humain ; sinon D est l'ennemi
   *  que l'IA pilote. */
  function duel(cat: Catalogue, defenseurHeros = true, lameAttaquant: string[] = []): { D: Combatant; A: Combatant } {
    banc = ouvrirLeBanc({ catalogue: cat });
    banc.getState().ensemencerLeTirage(3);
    const { H: [H], E: [E] } = combatDeLElan(banc, testScene(), [herosDeLElan()], 1);
    setEngaged(vif(H), vif(E));
    const [D, A] = defenseurHeros ? [H, E] : [E, H];
    const parade = vif(D).items![0];
    parade.qualities = [{ id: PIEGE }];
    Object.assign(vif(D), { loadouts: [{ id: 'set-d', secondaire: parade.uid }], activeLoadoutId: 'set-d' });
    const lame = vif(A).items![0];
    Object.assign(lame, { uid: 'lame-a', bladed: true, qualities: lameAttaquant.map((id) => ({ id })) });
    Object.assign(vif(A), { loadouts: [{ id: 'set-a', main: lame.uid }], activeLoadoutId: 'set-a' });
    for (const c of [D, A]) { recomputeLoadout(vif(c), cat); vif(c).size = 'moyenne'; poserLElan(vif(c), 0); }
    vif(D).characteristics.force = 40;
    return { D, A };
  }
  const jet = (success: boolean, roll: number, sl: number): RollBreakdown => ({ roll, success: verdictFixe(success), sl: drFixe(sl) }) as RollBreakdown;
  /** L'attaque de A que D pare d'un Critique (double 22, DR `DR_DE_PARADE`) avec sa lame Piège-lame. */
  function parerDUnCritique(D: Combatant, A: Combatant): void {
    const arme = vif(A).weapons.find((w) => w.uid === 'lame-a')!;
    const res: AttackResult = {
      hit: false, attackerRoll: 87, defenderRoll: 22, netSL: -3, location: 'corps', damage: 0, woundsLost: 0, critical: false,
      advantageTo: 'defenseur', defenderDefeated: false, issue: issueDuCoupDeTest(false),
      attackerDetail: jet(false, 87, -1), defenderDetail: jet(true, 22, DR_DE_PARADE),
      parryWeapon: vif(D).weapons.find((w) => w.uid !== 'lame-a' && w.qualities?.some((q) => q.id === PIEGE))!,
    };
    applyAttackResult(banc.getState, banc.setState, vif(A), vif(D), arme, res, { suite: { passe: PASSE } });
  }
  const etapeDuPiege = (): CascadeStep | undefined => banc.getState().pendingCascade?.participants.find((s) => s.kind === 'piegeALame');
  const optionsDuPiege = () => etapeDuPiege()?.options?.map((o) => o.key);
  const tient = (c: Combatant, uid: string): boolean => vif(c).weapons.some((w) => w.uid === uid);
  const auSol = (): string[] => Object.values(banc.getState().objetsAuSol).flatMap((lot) => lot.map((i) => i.uid));
  /** Draine la séquence, `choix` tranché à l'étape du Piège-lame (le défaut sans lui) ; rend les étapes parcourues. */
  const trancher = (choix?: string): CascadeStep[] => draineEtapes(banc.getState, 40, undefined, (e) => (e.kind === 'piegeALame' ? choix : undefined));
  const kinds = (etapes: CascadeStep[]): string[] => etapes.map((e) => e.kind);
  /** Les issues de la lame que dit l'étape d'affichage du Piège-lame. */
  const issuesDeLaLame = (etapes: CascadeStep[]): string[] => (etapes.find((e) => e.kind === 'issueDuPiegeALame')?.faits ?? [])
    .flatMap((f) => (f.genre === 'objet' ? [f.issue] : []));

  it.each<[SizeCategory, boolean]>([['moyenne', true], ['petite', true], ['grande', false]])(
    'attaquant de Taille %s : le piège offert = %s', (taille, offert) => {
      const { D, A } = duel(CAT_5E);
      vif(A).size = taille;
      parerDUnCritique(D, A);
      expect(!!etapeDuPiege()).toBe(offert);
    });

  it('témoin 4e : contre un attaquant plus grand, le Test opposé de Force reste offert', () => {
    const { D, A } = duel(CAT_4E);
    vif(A).size = 'grande';
    parerDUnCritique(D, A);
    expect([optionsDuPiege(), etapeDuPiege()?.defaultChoice]).toEqual([['piege', 'critique'], 'piege']);
  });

  it('piéger sans tenter la brisure : la lame est arrachée sans Test et tombe au sol', () => {
    const { D, A } = duel(CAT_5E);
    parerDUnCritique(D, A);
    expect([optionsDuPiege(), etapeDuPiege()?.defaultChoice]).toEqual([['briser', 'piege', 'critique'], 'briser']);
    const etapes = trancher('piege');
    expect(kinds(etapes).filter((k) => k === 'testDeclenche'), 'aucun Test').toEqual([]);
    expect([tient(A, 'lame-a'), auSol(), issuesDeLaLame(etapes)]).toEqual([false, ['lame-a'], ['lachee']]);
  });

  describe('saisie au vol (CRB 021 l.195)', () => {
    /** D a le Talent Désarmement et le Momentum. */
    const armerLaSaisie = (D: Combatant): void => { apprendre(vif(D), DESARMER); poserLElan(vif(D), 1); };

    it('avec le Talent, le Momentum et une main libre : la lame passe dans la main du défenseur, rien ne tombe, le Momentum est perdu', () => {
      const { D, A } = duel(CAT_5E);
      armerLaSaisie(D);
      parerDUnCritique(D, A);
      expect([optionsDuPiege(), etapeDuPiege()?.defaultChoice]).toEqual([['saisirEtBriser', 'saisir', 'briser', 'piege', 'critique'], 'saisirEtBriser']);
      trancher('saisir');
      expect([tient(A, 'lame-a'), vif(D).items!.some((i) => i.uid === 'lame-a'), auSol(), elanDe(vif(D))]).toEqual([false, true, [], 0]);
    });

    it('la prêtresse de Shallya : « saisir » annonce l’infraction et n’est plus le défaut ; prise, elle la paie (LDB 31 l.39)', () => {
      const { D, A } = duel(CAT_5E);
      armerLaSaisie(D);
      vif(D).talents!.push({ talentId: 'beni', spec: 'shallya', times: 1 } as never);
      parerDUnCritique(D, A);
      const averties = etapeDuPiege()!.options!.filter((o) => o.detail?.startsWith('Infraction (Shallya)')).map((o) => o.key);
      expect([averties, etapeDuPiege()!.defaultChoice]).toEqual([['saisirEtBriser', 'saisir'], 'briser']);
      trancher('saisir');
      expect([tient(D, 'lame-a'), vif(D).sinPoints]).toEqual([true, 2]);
    });

    it.each<[string, (D: Combatant) => void]>([
      ['sans le Talent', (D) => { vif(D).talents = []; }],
      ['sans Momentum', (D) => { poserLElan(vif(D), 0); }],
      ['sans main libre', (D) => { vif(D).loadouts![0].main = vif(D).items![0].uid; recomputeLoadout(vif(D), CAT_5E); }],
    ])('%s : la saisie n’est pas offerte et la lame tombe', (_nom, retirer) => {
      const { D, A } = duel(CAT_5E);
      armerLaSaisie(D);
      retirer(D);
      parerDUnCritique(D, A);
      expect(optionsDuPiege()).toEqual(['briser', 'piege', 'critique']);
      trancher('piege');
      expect([tient(A, 'lame-a'), auSol()]).toEqual([false, ['lame-a']]);
    });
  });

  describe('Test de brisure : la Force et la Difficulté de l’Atout, DR de la parade ajouté', () => {
    // Force 40, Difficile (−2 DR), +2 DR de la parade : un 35 réussit à DR 1 (4 − 3 − 2 + 2), sans les DR de la parade il
    // échoue à −1 ; un 90 échoue.
    it.each<[string, number, string[], string[]]>([
      ['réussi grâce au DR de la parade : brisée, puis tombée', 35, [], ['brisee', 'lachee']],
      ['raté : entière, tombée', 90, [], ['lachee']],
      ['réussi sur une lame Incassable : intacte, tombée', 35, [INCASSABLE], ['intacte', 'lachee']],
    ])('%s', (_nom, d100, lame, issues) => {
      const { D, A } = duel(CAT_5E, true, lame);
      parerDUnCritique(D, A);
      imposerLesD100(d100);
      const etapes = trancher('briser');
      expect([etapes.find((e) => e.kind === 'testDeclenche')?.difficulty, tient(A, 'lame-a'), issuesDeLaLame(etapes)]).toEqual(['difficile', false, issues]);
    });
  });

  it('IA défenseur : elle piège et tente la brisure, la lame de l’attaquant quitte sa main', () => {
    const { D, A } = duel(CAT_5E, false);
    parerDUnCritique(D, A);
    expect(etapeDuPiege()?.defaultChoice).toBe('briser');
    const etapes = trancher();
    expect([tient(A, 'lame-a'), issuesDeLaLame(etapes).slice(-1)[0]]).toEqual([false, 'lachee']);
  });
});
