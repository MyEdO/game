/** Les runes naines à usage compté et la dissipation par la Résistance à la Magie, jouées par les gestes du noyau sur la donnée
 *  du catalogue. DPG 34 l.219-225, l.361, l.383, l.437 ; LSS 09 l.59 ; MyEdO/game#7464 */
import { describe, expect, it } from 'vitest';
import { resolveRanged } from '../engine/combat';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { deDeLaPartie, deFixe, desEnSuite } from '../engine/dice.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { hydratePoste, itemFromTrappingById, recomputeLoadout } from '../engine/items';
import { castBlockedBy } from '../engine/magic';
import { testValue } from '../engine/skills';
import { estJete } from '../engine/tests';
import { drFixe } from '../engine/tests.testkit';
import type { Combatant, ItemInstance, TalentInstance, Weapon } from '../engine/types';
import { testScene } from '../scenes/test-fixture';
import { catalogueDuBanc, ditParLeGeste, ouvrirLeBanc, type Banc } from './banc.testkit';
import { poserBattleRng } from './battleRng';
import { draineCascade } from './cascade.testkit';
import { sortirDeLHote } from './cascade';
import { applyAttackResult, counterspellCandidates, openAttackCascade, openCastCascade, pousserLeContreSort } from './combatFlow';
import type { BattleState } from './etat';
import { fenetreDAttaque } from './fenetreDAttaque';
import { emptyScene } from './monde/scene';
import type { CascadeStep } from './pendings';
import { poserLesSorts, sortDeTest } from './sortDeTest.testkit';
import { utiliserLObjetPorte } from './triggeredEffects';
import { purgeAdventureEffects } from './upkeep';

const SORT = sortDeTest('sort-dissipe-par-resistance', { label: 'Fléchette de test', cn: 2 });
poserLesSorts(SORT);
const RUPTURE = 'rune-de-rupture-des-sorts';
const DEVORATION = 'rune-de-devoration-des-sorts';
const VALAYA = 'rune-maitresse-de-valaya';
const FORGE = 'rune-de-forge';
const EMBROCHEMENT = 'rune-maitresse-d-embrochement';
const EPOUVANTE = 'rune-maitresse-d-epouvante';
const RESISTANCE: TalentInstance = { talentId: 'resistance-a-la-magie', times: 1 };

/** L'objet `id` du catalogue, gravé des `runes`, porté. */
const grave = (id: string, ...runes: string[]): ItemInstance => {
  const o = itemFromTrappingById(id, idsDeTest)!;
  return { ...o, uid: id, equipped: true, qualities: [...o.qualities, ...runes.map((rune) => ({ id: rune }))] };
};
const enJeu = (banc: Banc, id: string): Combatant => banc.getState().battle!.combatants.find((c) => c.id === id)!;
const courante = (banc: Banc): CascadeStep => { const p = banc.getState().pendingCascade!; return p.participants[p.cursor]; };

function auCombat(combatants: Combatant[], banc = ouvrirLeBanc(), scene = testScene()): Banc {
  const order = combatants.map((c) => c.id);
  banc.setState({
    mode: 'battle', scene, party: combatants.filter((c) => c.kind === 'heros'), journal: [], pendingCascade: null, suspendedCascades: [],
    battle: { combatants, order, baseOrder: order, turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null } as unknown as BattleState,
  });
  return banc;
}

describe('dissiper par la Résistance à la Magie (DPG 21 l.139 ; DPG 34 l.219-225, l.361)', () => {
  const nain = (runes: string[], talents = [RESISTANCE], reste: Partial<Combatant> = {}): Combatant =>
    combattantDeTest({ id: 'nain', kind: 'heros', pos: { x: 0, y: 0 }, characteristics: { 'force-mentale': 40, endurance: 30 }, talents, items: [grave('amulette', ...runes)], ...reste });
  const chamane = (): Combatant => combattantDeTest({ id: 'chamane', kind: 'ennemi', pos: { x: 3, y: 0 }, skills: [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 40 }] });

  /** Le chamane a incanté sur `cible`, son Test figé au DR `sl` ; qui peut contrer déclare. */
  function contrer(h: Combatant, sl: number, banc = ouvrirLeBanc()): Banc {
    const lanceur = chamane();
    auCombat([lanceur, h], banc);
    banc.setState({ pendingCast: { casterId: lanceur.id, targetId: h.id, spellId: SORT.id, missile: false, result: null } });
    openCastCascade(banc.getState, banc.setState, lanceur);
    banc.setState({ pendingCast: { ...banc.getState().pendingCast!, result: { cast: true, roll: 50, target: 50, sl: drFixe(sl), isCritical: false, isFumble: false } } });
    const { battle, scene, catalogue } = banc.getState();
    const candidats = counterspellCandidates(battle, scene, enJeu(banc, 'chamane'), enJeu(banc, 'nain'), catalogue);
    if (candidats.length) sortirDeLHote(banc.getState, banc.setState, { pendingCast: { ...banc.getState().pendingCast! } }, () => pousserLeContreSort(banc.getState, banc.setState, candidats));
    return banc;
  }
  const options = (banc: Banc): string[] => courante(banc).options?.map((o) => o.key) ?? [];
  /** Déclare `choix`, jette la bande au dé `de` et la valide ; la rangée du nain. */
  function declarer(banc: Banc, choix: string, de: number) {
    banc.getState().jetRegler('cascade', 'choix', choix, courante(banc).id);
    banc.getState().jetValider('cascade');
    poserBattleRng(deDeLaPartie(deFixe(de)));
    banc.getState().jetLancer('cascadeEnBande', 'nain');
    const rangee = courante(banc).participants![0];
    banc.getState().jetValider('cascade');
    return rangee;
  }

  it('le Talent donne la Force Mentale, Défi à la magie son DR ; sans lui ni la règle maison, pas de Contre-sort', () => {
    const banc = contrer(nain([], [RESISTANCE, { talentId: 'defi-a-la-magie', times: 2 }]), 1);
    expect(options(banc)).toEqual(['solo', 'soutenu', 'passer']);
    const rangee = declarer(banc, 'solo', 21);
    expect(rangee).toMatchObject({ teste: { characteristic: 'force-mentale' }, base: 40 });
    expect(estJete(rangee.result) && rangee.result.sl).toBe(2 + 2);
    expect(banc.getState().pendingCast?.result?.dispelled).toBe(true);
    expect(contrer(nain([], []), 1).getState().pendingCascade!.participants.map((e) => e.kind)).toEqual(['incantation']);
    const sansRegle = ouvrirLeBanc({ catalogue: catalogueDuBanc({ 'resistance-a-la-magie-dissipe': false }) });
    expect(contrer(nain([]), 1, sansRegle).getState().pendingCascade!.participants.map((e) => e.kind)).toEqual(['incantation']);
  });

  it('Rupture : le dé compte comme 01, une fois par aventure et par exemplaire', () => {
    const banc = contrer(nain([RUPTURE, RUPTURE]), 3);
    expect(options(banc)).toEqual(['solo', 'imposer', 'soutenu', 'passer']);
    const rangee = declarer(banc, 'imposer', 97);
    expect(rangee.result).toMatchObject({ roll: 1, success: true });
    expect(banc.getState().pendingCast?.result?.dispelled).toBe(true);
    const h = enJeu(banc, 'nain');
    /** Les options du nain à un nouveau Contre-sort, son objet gardé. */
    const encore = () => { const b = contrer(nain([], [RESISTANCE], { items: h.items }), 3); return { b, options: options(b) }; };
    const second = encore();
    expect(second.options).toContain('imposer');
    declarer(second.b, 'imposer', 97);
    expect(encore().options).not.toContain('imposer');
    const auRepos = ouvrirLeBanc();
    auRepos.setState({ party: [h] });
    purgeAdventureEffects(auRepos.getState, auRepos.setState);
    expect(encore().options).toContain('imposer');
  });

  it('Dévoration : le lanceur ne peut plus tenter ce seul Sort, un nombre de Rounds égal au Bonus de Force Mentale', () => {
    const contrecoups = (runes: string[], de: number) => { const banc = contrer(nain(runes), 0); declarer(banc, 'solo', de); return enJeu(banc, 'chamane'); };
    const devore = contrecoups([DEVORATION], 5);
    const { catalogue } = ouvrirLeBanc().getState();
    expect(devore.castPenalties).toMatchObject([{ sort: { id: SORT.id }, blocked: true, roundsLeft: 4 }]);
    expect([castBlockedBy(devore, 'langue', catalogue, SORT.id) !== null, castBlockedBy(devore, 'langue', catalogue, 'autre-sort'), castBlockedBy(devore, 'langue', catalogue)]).toEqual([true, null, null]);
    expect([contrecoups([], 5), contrecoups([DEVORATION], 95)].map((c) => c.castPenalties ?? [])).toEqual([[], []]);
  });

  it('Valaya : le porteur contre au-delà de sa portée, et dissipe un Sort persistant', () => {
    const jouer = (runes: string[]) => {
      const persistant = { label: SORT.label, bonus: 0, duration: { scale: 'rounds' as const, left: 5 }, spell: { spellId: SORT.id, ni: 0, casterId: 'chamane', label: SORT.label } };
      const allie = combattantDeTest({ id: 'allie', kind: 'heros', pos: { x: 30, y: 0 }, activeEffects: [persistant] as Combatant['activeEffects'] });
      const h = nain(runes);
      const banc = auCombat([h, { ...chamane(), pos: { x: 31, y: 0 } }, allie], undefined, emptyScene('plaine', 40, 4));
      const { battle, scene, catalogue } = banc.getState();
      const candidats = counterspellCandidates(battle, scene, enJeu(banc, 'chamane'), enJeu(banc, 'allie'), catalogue).map((c) => c.id);
      const { refus } = ditParLeGeste(banc, () => banc.actions.dissiperLeSort('nain', SORT.id, 'chamane'));
      return { candidats, refus, teste: refus ? null : courante(banc).teste };
    };
    expect(jouer([])).toMatchObject({ candidats: [], refus: { motif: expect.any(String) }, teste: null });
    expect(jouer([VALAYA])).toEqual({ candidats: ['nain'], refus: null, teste: { characteristic: 'force-mentale' } });
  });
});

describe('runes d’ingénierie à usage compté (DPG 34 l.383, l.437)', () => {
  /** Le chef de pièce d'une baliste gravée des `runes`, sa cible à quatre cases. */
  const piece = (...runes: string[]): { chef: Combatant; cible: Combatant; arme: Weapon; objet: ItemInstance } => {
    const poste = hydratePoste({ engin: { id: 'baliste' }, side: 'tribord', crewIds: ['h'] }, 'poste', catalogueDuBanc());
    const objet = { ...poste.item, qualities: [...poste.item.qualities, ...runes.map((id) => ({ id }))] };
    const chef = combattantDeTest({ id: 'h', kind: 'heros', pos: { x: 0, y: 0 }, characteristics: { 'capacite-de-tir': 30 }, wounds: blessuresDeBase(20), mannedPoste: { ...poste, item: objet } });
    recomputeLoadout(chef);
    const cible = combattantDeTest({ id: 'e', kind: 'ennemi', pos: { x: 4, y: 0 }, wounds: blessuresDeBase(200) });
    return { chef, cible, arme: chef.weapons.find((w) => w.uid === 'poste')!, objet };
  };

  it('Embrochement : le tir compte comme 01, Critique à la Localisation choisie, une fois par aventure', () => {
    const { chef, cible } = piece(EMBROCHEMENT);
    const ouvrir = (): Banc => {
      const banc = auCombat([chef, cible]);
      openAttackCascade(banc.getState, banc.setState, { attackerId: 'h', targetId: 'e', weaponUid: 'poste', location: null, result: null }, 'Attaque', 'action/attaquer' as never);
      return banc;
    };
    const banc = ouvrir();
    banc.getState().jetRegler('attaque', 'imposerLeDe', true);
    banc.getState().jetRegler('attaque', 'localisation', 'tete');
    const fenetre = fenetreDAttaque(banc.getState())!;
    expect(fenetre.imposerLeDe).toMatchObject({ active: true });
    expect(fenetre.localisation!.options.find((o) => o.valeur === 'tete')!.libelle).toBe('Tête');
    poserBattleRng(deDeLaPartie(deFixe(97)));
    banc.getState().jetLancer('attaque');
    expect(banc.getState().pendingAttack!.result).toMatchObject({ hit: true, attackerRoll: 1, critical: true, location: 'tete', critLocation: 'tete' });
    const apres = ouvrir();
    expect(ditParLeGeste(apres, () => apres.actions.jetRegler('attaque', 'imposerLeDe', true)).refus).toMatchObject({ motif: 'jetFerme', fermeture: 'nonOffert' });
    expect(fenetreDAttaque(apres.getState())!.imposerLeDe).toBeNull();
  });

  it('Forge : la Maladresse s’annule contre la charge, ou se subit sans la dépenser', () => {
    const tirer = (p: ReturnType<typeof piece>, choix: string): string[] => {
      const banc = auCombat([p.chef, p.cible]);
      const res = resolveRanged(() => undefined, p.chef, p.cible, p.arme, desEnSuite([99], { ensuite: 50 }), 4, 'corps', undefined, undefined, 2, false, undefined, undefined, banc.getState().catalogue);
      applyAttackResult(banc.getState, banc.setState, p.chef, p.cible, p.arme, res);
      return draineCascade(banc.getState, 30, () => 5, (e) => (e.kind === 'maladresseAAnnuler' ? choix : undefined)).filter((k) => k !== 'sauvegarde');
    };
    const p = piece(FORGE);
    expect(tirer(p, 'subir')).toEqual(['maladresseAAnnuler', 'jetDeMaladresse']);
    expect(tirer(p, 'annuler')).toEqual(['maladresseAAnnuler']);
    expect(tirer(p, 'annuler')).toEqual(['jetDeMaladresse']);
    expect(tirer(piece(), 'annuler')).toEqual(['jetDeMaladresse']);
  });
});

describe('Épouvante : une fois par jour (LSS 09 l.59)', () => {
  it('-10 aux Tests des ennemis à deux fois l’Endurance, ni aux alliés, ni à qui est immunisé à la Psychologie', () => {
    const a = (id: string, kind: Combatant['kind'], x: number, reste: Partial<Combatant> = {}) => combattantDeTest({ id, kind, pos: { x, y: 0 }, characteristics: { endurance: 5 }, ...reste });
    const h = a('h', 'heros', 0, { items: [grave('amulette', EPOUVANTE)] });
    const banc = auCombat([h, a('allie', 'heros', 1), a('pres', 'ennemi', 5), a('loin', 'ennemi', 6), a('immunise', 'ennemi', 3, { psychImmune: true })], undefined, emptyScene('plaine', 12, 4));
    const malus = () => ['allie', 'pres', 'loin', 'immunise'].map((id) => testValue(enJeu(banc, id), { characteristic: 'endurance' }, undefined, banc.getState().catalogue) - 5);
    utiliserLObjetPorte(banc.getState, banc.setState, enJeu(banc, 'h'), enJeu(banc, 'h').items![0]);
    expect(malus(), 'le combat n’use pas la rune').toEqual([0, 0, 0, 0]);
    expect(ditParLeGeste(banc, () => banc.actions.utiliserLObjet('amulette')).refus).toBeNull();
    expect(malus()).toEqual([0, -10, 0, 0]);
    expect(ditParLeGeste(banc, () => banc.actions.utiliserLObjet('amulette')).refus).toMatchObject({ motif: 'objetEnRecharge', heures: 24 });
    banc.setState({ gameTime: banc.getState().gameTime + 24 * 60 });
    expect(ditParLeGeste(banc, () => banc.actions.utiliserLObjet('amulette')).refus).toBeNull();
  });
});
