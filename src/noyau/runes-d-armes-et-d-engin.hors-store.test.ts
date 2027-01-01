/** Les runes naines d'arme et d'engin et les runes qui gênent un Sort, jouées par les gestes du noyau sur la donnée du catalogue.
 *  DPG 34 l.35-47, l.77-91, l.227-231, l.391-395, l.427-431 ; ACE 33 l.89 ; EER 084 l.453 ; LDB 10 l.761-769 ; CRB 021 l.232 ; CRB 036 l.209-215 ; MyEdO/game#7464 */
import { describe, expect, it } from 'vitest';
import { coupApplique, coupSansJet, resolveMelee } from '../engine/toucheResolue';
import { jetPourToucherDe } from '../engine/combat';
import { type AttackResult } from '../engine/modeDeCombat';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { deDeLaPartie, desEnSuite, desDe } from '../engine/dice.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { hydratePoste } from '../engine/items/postes';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { aRecharger } from '../engine/weaponLoad';
import { drFixe } from '../engine/tests.testkit';
import type { Combatant, HitLocation, ItemInstance, Weapon } from '../engine/types';
import { redigerLEntree } from '../hote/journal';
import { catalogueDuBanc, catalogueDuJeu5e, ditParLeGeste, ouvrirLeBanc, type Banc } from './banc.testkit';
import { poserBattleRng } from './battleRng';
import { bus, EVT, type ChargeDAttaque } from './bus';
import { draineCascade } from './cascade.testkit';
import { buildAiInput } from './combat/vueIA';
import { applyAttackResult } from './combat/toucheDuCoup';
import { castCommitZone } from './combat/lancement';
import { finalizeBattle } from './combat/victoire';
import { openAttackCascade } from './combat/attaque';
import { previewAttack, previewCast } from './combat/apercu';
import { armesDuCombattant } from './equipementDessine';
import type { BattleState } from './etatDeBataille';
import { fenetreDAttaque } from './fenetreDAttaque';
import { combatantLights } from './monde/vision';
import { poserLesSorts, sortDeTest } from './sortDeTest.testkit';
import { PASSE } from './laissezPasser.testkit';
import { attaqueEnCours } from './combat/attaqueEnCours';
import { idDeLAttaque, lancerLAttaque } from './attaque.testkit';
import { oppositionEnCours } from './oppositionAuSort.testkit';
import { incantationEnCours } from './etapeDIncantation';
import { incantationPosee, jeterLIncantation } from './incantation.testkit';
import { fixtureText } from '../i18n/fixtureText';
import { emptyScene } from './monde/sceneNeuve';

const FLECHE = sortDeTest('fleche-d-ombre-7464', { label: 'Flèche d’ombre', cn: 0, range: { kind: 'distance', value: 40, unite: 'm' },
  effects: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id: 'a-terre' }, value: 1 }] } } });
const BIENFAIT = sortDeTest('bienfait-7464', { label: 'Bienfait', cn: 0, range: { kind: 'distance', value: 40, unite: 'm' },
  effects: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'charMod', characteristic: 'force', mod: 30 }] } } });
const NUEE = sortDeTest('nuee-7464', { label: 'Nuée', cn: 0, range: FLECHE.range, effects: FLECHE.effects, target: { kind: 'area', span: 'radius', metres: 2 } });
const HANTISE = sortDeTest('hantise-7464', { label: 'Hantise', cn: 0, range: FLECHE.range, effects: FLECHE.effects, opposed: { characteristic: 'force-mentale' } });
poserLesSorts(FLECHE, BIENFAIT, NUEE, HANTISE);

const fois = (rune: string, n: number): string[] => Array.from({ length: n }, () => rune);
/** L'objet `id` du catalogue, gravé des `runes`, sous l'uid `uid`. */
const grave = (id: string, runes: string[] = [], uid = id): ItemInstance => {
  const o = itemFromTrappingById(id, idsDeTest)!;
  return { ...o, uid, equipped: true, qualities: [...o.qualities, ...runes.map((rune) => ({ id: rune }))] };
};
const CARACS = { 'capacite-de-combat': 60, 'capacite-de-tir': 60, force: 40, endurance: 30, agilite: 30, 'force-mentale': 50, intelligence: 60 };
const LAME = [{ id: 'corps-a-corps', spec: 'base', advances: 5 }] as Combatant['skills'];
const corps = (id: string, x: number, items: ItemInstance[], reste: Partial<Combatant> = {}): Combatant => {
  const [main, autre] = items.filter((i) => i.kind === 'melee');
  const c = combattantDeTest({
    id, camp: id.startsWith('e') ? 'ennemis' : 'groupe', pos: { x, y: 0 }, characteristics: CARACS, wounds: blessuresDeBase(60), items, skills: LAME,
    loadouts: [{ id: 'main', main: main?.uid, secondaire: autre?.uid }] as Combatant['loadouts'], activeLoadoutId: 'main', ...reste,
  });
  recomputeLoadout(c);
  return c;
};
function auCombat(combatants: Combatant[], ...faces: number[]): Banc {
  return engager(ouvrirLeBanc(), combatants, ...faces);
}
function engager(banc: Banc, combatants: Combatant[], ...faces: number[]): Banc {
  const order = combatants.map((c) => c.id);
  banc.setState({
    mode: 'battle', scene: { ...emptyScene('forge', 60, 4), metresPerTile: 1 }, party: combatants.filter((c) => c.camp === 'groupe'), journal: [], pendingCascade: null, suspendedCascades: [], gameTime: 12 * 60,
    battle: { combatants, order, baseOrder: order, turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null } as unknown as BattleState,
  });
  poserBattleRng(deDeLaPartie(desEnSuite(faces, { ensuite: 50 })));
  return banc;
}
const enJeu = (banc: Banc, id: string): Combatant => banc.getState().battle!.combatants.find((c) => c.id === id)!;
const enFlammes = (c: Combatant): number => c.conditions.find((x) => x.id === 'en-flammes')?.value ?? 0;
/** L'attaque de `a` sur `c` à l'arme `arme`, déclarée, jetée au dé `de` et appliquée. */
function attaquer(banc: Banc, a: string, c: string, arme: Weapon, de: number, regler?: (banc: Banc) => void, location: HitLocation | null = 'corps'): AttackResult {
  openAttackCascade(banc.getState, banc.setState, { attackerId: a, targetId: c, weaponUid: arme.uid, location, result: null }, fixtureText('Attaque'), 'action/attaquer' as never);
  regler?.(banc);
  poserBattleRng(deDeLaPartie(desEnSuite([de], { ensuite: 50 })));
  lancerLAttaque(banc.getState());
  const res = attaqueEnCours(banc.getState())!.result!;
  banc.getState().jetValider('cascade');
  return res;
}
const profil = (c: Combatant, fin: string): Weapon | undefined => c.weapons.find((w) => w.uid!.endsWith(fin));

describe('Bris (DPG 34 l.85)', () => {
  const BRIS = 'rune-maitresse-de-bris';
  const MAGIE = 'rune-de-decoupe';
  /** Un coup de `a` sur `c`, qui se défend par `defense`, aux dés `atk` puis `def` : l'arme de chacun est-elle détruite ? */
  const echange = (a: string[], c: string[], [atk, def]: [number, number], defense: 'parade' | 'esquive' = 'parade', skills = LAME): [boolean, boolean] => {
    const attaquant = corps('h', 0, [grave('epee', a, 'sienne')]);
    const cible = corps('e', 1, [grave('epee', c, 'adverse')], { skills });
    const res = resolveMelee(attaquant, cible, attaquant.weapons[0], desDe(desEnSuite([atk, def], { ensuite: 50 })), { defense, location: 'corps' }, catalogueDuBanc());
    const banc = auCombat([attaquant, cible]);
    applyAttackResult(banc.getState, banc.setState, attaquant, cible, attaquant.weapons[0], res, { suite: { passe: PASSE } });
    draineCascade(banc.getState, 30, () => 5);
    return [!!enJeu(banc, 'h').items![0].destroyed, !!enJeu(banc, 'e').items![0].destroyed];
  };
  it('l’attaque réussie détruit l’arme magique qui a paré, et ses mains la perdent', () => {
    expect([echange([BRIS], [MAGIE], [5, 95]), echange([BRIS], [MAGIE], [5, 95], 'parade', [])], 'même maniée sans Augmentation').toEqual([[false, true], [false, true]]);
  });
  it('la parade réussie de cette arme détruit l’arme magique de l’attaquant', () => {
    expect(echange([MAGIE], [BRIS], [95, 5])).toEqual([true, false]);
  });
  it('ni une arme ordinaire, ni une Esquive, ni une attaque perdue, ni une égalité', () => {
    expect([echange([BRIS], [], [5, 95]), echange([BRIS], [MAGIE], [5, 95], 'esquive'), echange([BRIS], [MAGIE], [95, 5]), echange([BRIS], [BRIS], [12, 32])]).toEqual([[false, false], [false, false], [false, false], [false, false]]);
  });
  it('sans la rune, rien ne se brise', () => {
    expect(echange([MAGIE], [MAGIE], [5, 95])).toEqual([false, false]);
  });
});

describe('Vol (DPG 34 l.91)', () => {
  const VOL = 'rune-maitresse-de-vol';
  const lanceur = (...runes: string[]) => corps('h', 0, [grave('epee', runes)], { skills: [{ id: 'projectiles', spec: 'lancer', advances: 5 }] as Combatant['skills'] });
  it('l’arme se lance à BF × 3, avec +10 de Précise ; au Corps à corps rien ne change', () => {
    const banc = auCombat([lanceur(VOL), corps('e', 6, [])]);
    const h = enJeu(banc, 'h');
    const p = previewAttack(banc.getState, h, enJeu(banc, 'e'), undefined, { weaponUid: profil(h, '-lancee')!.uid });
    expect(p).toMatchObject({ kind: 'distance', inRange: true });
    expect(p.mods.find((m) => m.label === 'Précise')?.value).toBe(10);
    enJeu(banc, 'e').pos = { x: 40, y: 0 };
    expect(previewAttack(banc.getState, h, enJeu(banc, 'e'), undefined, { weaponUid: profil(h, '-lancee')!.uid }).inRange).toBe(false);
    expect(profil(lanceur(), '-lancee')).toBeUndefined();
    expect(armesDuCombattant(h).tenues.concat(armesDuCombattant(h).rangees as never)).toHaveLength(1);
  });
  it('elle revient en main après une touche, et tombe après un lancer manqué', () => {
    const lancer = (de: number) => {
      const banc = auCombat([lanceur(VOL), corps('e', 6, [])]);
      const res = attaquer(banc, 'h', 'e', profil(enJeu(banc, 'h'), '-lancee')!, de);
      draineCascade(banc.getState, 30, () => 5);
      return { hit: res.hit, blesse: enJeu(banc, 'e').wounds.current < 60, tenue: enJeu(banc, 'h').weapons.some((w) => w.uid === 'epee') };
    };
    expect([lancer(12), lancer(95)]).toEqual([{ hit: true, blesse: true, tenue: true }, { hit: false, blesse: false, tenue: false }]);
  });
});

describe('Fureur (DPG 34 l.45 ; LDB 10 l.761-769)', () => {
  const FUREUR = 'rune-de-fureur';
  const duel = (items: ItemInstance[], reste: Partial<Combatant> = {}) => auCombat([corps('h', 1, items, reste), corps('e', 2, []), corps('e2', 0, [])]);
  it('l’arme seule donne les deux frappes, la seconde de la main secondaire, contre une autre cible', () => {
    const banc = duel([grave('epee', [FUREUR])]);
    const premiere = attaquer(banc, 'h', 'e', enJeu(banc, 'h').weapons[0], 12, (b) => {
      expect(fenetreDAttaque(b.getState())!.deuxArmes).toMatchObject({ active: false });
      b.getState().jetRegler('cascade', 'deuxArmes', true, idDeLAttaque(b.getState()));
    }, null);
    draineCascade(banc.getState, 30, () => 5);
    expect(banc.getState().pendingDualStrike).toMatchObject({ offWeaponUid: 'epee' });
    banc.getState().frapperDeLaSecondeArme('e2');
    const seconde = attaqueEnCours(banc.getState())!.result!;
    expect(premiere.attackerDetail!.target - seconde.attackerDetail!.target).toBe(20);
  });
  it('l’IA pèse la seconde frappe de l’arme seule, et sans la rune ne la pèse pas', () => {
    const paire = (runes: string[]) => {
      const banc = duel([grave('epee', runes)]);
      return buildAiInput(enJeu(banc, 'h'), banc.getState).paireDesDeuxArmes;
    };
    expect(paire([FUREUR])).toMatchObject({ principale: { uid: 'epee' }, secondaire: { uid: 'epee' } });
    expect(paire([])).toBeUndefined();
  });
  it('sans la rune, une arme seule n’offre pas les deux frappes', () => {
    const banc = duel([grave('epee')], { talents: [{ talentId: 'maniement-de-deux-armes', times: 1 }] });
    openAttackCascade(banc.getState, banc.setState, { attackerId: 'h', targetId: 'e', weaponUid: 'epee', location: null, result: null }, fixtureText('Attaque'), 'action/attaquer' as never);
    expect(fenetreDAttaque(banc.getState())!.deuxArmes).toBeNull();
  });
  it('la ligne « Tests » du Talent compte aux deux armes, un DR par Niveau, et là seulement', () => {
    const dr = (n: number, deux: boolean) => {
      const banc = duel([grave('epee', fois(FUREUR, n))]);
      return attaquer(banc, 'h', 'e', enJeu(banc, 'h').weapons[0], 12, (b) => { if (deux) b.getState().jetRegler('cascade', 'deuxArmes', true, idDeLAttaque(b.getState())); }).netSL;
    };
    const nu = dr(1, false);
    expect([dr(3, false), dr(1, true), dr(3, true)].map((x) => x - nu)).toEqual([0, 1, 3]);
  });
  describe('au cœur 5e (CRB 021 l.232 ; CRB 036 l.214-215)', () => {
    /** Les coups de `h`, armé des `items`, qui touche de son épée puis prend toute offre : l'arme, la main, les DR comptés. */
    const coups = (items: ItemInstance[], reste: Partial<Combatant> = {}) => {
      const banc = engager(ouvrirLeBanc({ catalogue: catalogueDuJeu5e() }), [corps('h', 1, items, reste), corps('e', 2, [])]);
      const vus: [string | undefined, string | undefined, number | undefined][] = [];
      const opposees: boolean[] = [];
      const lache = bus.on(EVT.ANIM_ATTACK, (c: ChargeDAttaque) => {
        if (c.kind !== 'melee') return;
        vus.push([c.weapon.uid, c.weapon.hand, c.result.attackerDetail?.drComptes]);
        opposees.push(!!c.result.defenderDetail);
      });
      attaquer(banc, 'h', 'e', enJeu(banc, 'h').weapons.find((w) => w.uid === 'epee')!, 12, undefined, null);
      const offres = draineCascade(banc.getState, 20, undefined, (etape) => (etape.kind === 'choixDeclenche' ? 'oui' : undefined)).filter((genre) => genre === 'choixDeclenche').length;
      lache();
      return { vus, offres, opposees, achetee: enJeu(banc, 'h').freeAttacksThisTurn?.momentum };
    };
    it('un coup de l’arme offre une fois la seconde frappe, de la main secondaire, à −2 DR et sans Momentum', () => {
      expect(coups([grave('epee', [FUREUR])])).toMatchObject({ vus: [['epee', 'main', undefined], ['epee', 'secondaire', -2]], offres: 1, opposees: [true, true], achetee: undefined });
    });
    it('la dague qui en vaut deux pare par le Talent : sa seconde frappe est sans opposition (CRB 086 l.246)', () => {
      expect(coups([grave('dague', [FUREUR], 'epee')])).toMatchObject({ offres: 1, opposees: [true, false] });
    });
    it('sans la rune, le Talent n’offre rien à une arme seule', () => {
      expect(coups([grave('epee')], { talents: [{ talentId: 'maniement-de-deux-armes', times: 1 }] })).toMatchObject({ vus: [['epee', 'main', undefined]], offres: 0 });
    });
    it('la vraie paire passe avant', () => {
      expect(coups([grave('epee', [FUREUR]), grave('dague')])).toMatchObject({ vus: [['epee', 'main', undefined], ['dague', 'secondaire', -2]], offres: 1 });
    });
  });
});

describe('Feu (DPG 34 l.39)', () => {
  const FEU = 'rune-de-feu';
  it('l’arme tenue éclaire à 20 mètres, rangée non', () => {
    const rayon = (runes: string[], tenue = true) => {
      const h = corps('h', 0, [{ ...grave('epee', runes), equipped: tenue }], tenue ? {} : { loadouts: [{ id: 'main' }, { id: 'sac', main: 'epee' }] as Combatant['loadouts'] });
      return combatantLights(h, 1, catalogueDuBanc())[0]?.radiusTiles;
    };
    expect([rayon([FEU]), rayon([]), rayon([FEU], false)]).toEqual([20, undefined, undefined]);
  });
  it('deux ou trois runes tirent : un État En flammes par rune à 4 mètres de la cible, sans Dégâts', () => {
    const tir = (n: number) => {
      const banc = auCombat([corps('h', 0, [grave('epee', fois(FEU, n))]), corps('e', 5, []), corps('e2', 8, []), corps('e3', 12, [])]);
      const arme = profil(enJeu(banc, 'h'), '-tir');
      if (!arme) return null;
      attaquer(banc, 'h', 'e', arme, 12);
      draineCascade(banc.getState, 30, () => 5);
      return ['e', 'e2', 'e3'].map((id) => [enFlammes(enJeu(banc, id)), enJeu(banc, id).wounds.current]);
    };
    expect([tir(1), tir(2), tir(3)]).toEqual([null, [[2, 60], [2, 60], [0, 60]], [[3, 60], [3, 60], [0, 60]]]);
  });
  it('sa Portée est le Bonus de Force Mentale, son Test la Capacité de Tir', () => {
    const banc = auCombat([corps('h', 0, [grave('epee', fois(FEU, 2))]), corps('e', 5, [])]);
    const vise = (x: number) => {
      enJeu(banc, 'e').pos = { x, y: 0 };
      return previewAttack(banc.getState, enJeu(banc, 'h'), enJeu(banc, 'e'), undefined, { weaponUid: profil(enJeu(banc, 'h'), '-tir')!.uid });
    };
    expect([vise(5).inRange, vise(5).base, vise(16).inRange]).toEqual([true, 60, false]);
  });
});

describe('Alaric (ACE 33 l.89)', () => {
  it('le Bonus d’Endurance ne se soustrait pas des Dégâts, ni les PA', () => {
    const pertes = (runes: string[]) => {
      const a = corps('h', 0, [grave('epee', runes)]);
      const blinde = corps('e', 1, []);
      blinde.armour.corps = 2;
      const res = resolveMelee(a, blinde, a.weapons[0], desDe(desEnSuite([12], { ensuite: 50 })), { defense: 'aucune', location: 'corps' }, catalogueDuBanc());
      return res.damage! - res.woundsLost!;
    };
    expect([pertes([]), pertes(['rune-maitresse-d-alaric-le-fou'])]).toEqual([5, 0]);
  });
  it('le journal ne dit déduits ni le Bonus d’Endurance ni les PA, sur un Test comme sans jet', () => {
    const dits = (runes: string[]) => {
      const a = corps('h', 0, [grave('epee', runes)]), blinde = corps('e', 1, []);
      blinde.armour.corps = 2;
      const res = resolveMelee(a, blinde, a.weapons[0], desDe(desEnSuite([12], { ensuite: 50 })), { defense: 'aucune', location: 'corps' }, catalogueDuBanc());
      const { entree } = coupSansJet(a.weapons[0], a, blinde, 'corps', 8, jetPourToucherDe(res), catalogueDuBanc());
      const appliquee = coupApplique(res);
      return [redigerLEntree(appliquee)?.match(/\((rien|Endurance[^)]*)\)/)?.[1], ...[appliquee, entree].map((e) => (e.issue.genre === 'touche' ? e.issue.mitigation : null))];
    };
    const deduits = { pa: 'touches', be: 'deduit' }, ignores = { pa: 'ignores', be: 'ignore' };
    expect([dits([]), dits(['rune-maitresse-d-alaric-le-fou'])]).toEqual([['Endurance et armure', deduits, deduits], ['rien', ignores, ignores]]);
  });
});

describe('les runes d’ingénierie', () => {
  const NAIN: Partial<Combatant> = { groups: ['nain'] };
  /** Une baliste gravée des `runes`, servie par `h` et `h2`. */
  const batterie = (runes: string[], servants: Partial<Combatant> = NAIN, qualites: ItemInstance['qualities'] = []) => {
    const poste = { ...hydratePoste({ engin: { id: 'baliste' }, side: 'tribord' }, 'piece', catalogueDuBanc()), crewIds: ['h', 'h2'] };
    poste.item = { ...poste.item, qualities: [...poste.item.qualities, ...qualites, ...runes.map((id) => ({ id }))] };
    const affut = combattantDeTest({ id: 'affut', camp: 'neutre', pos: { x: 10, y: 0 }, inert: true, wounds: blessuresDeBase(0), postes: [poste] });
    const chef = corps('h', 9, [], { ...servants, mannedPoste: poste });
    return [chef, corps('h2', 11, [], servants), affut];
  };
  const recharge = (runes: string[], qualites?: ItemInstance['qualities']): number => batterie(runes, NAIN, qualites)[0].weapons.find((w) => w.uid === 'piece')!.reload ?? 0;
  it('Rechargement : −2 par rune, à 0 le Défaut tombe, jamais sous 1 avec Salve (DPG 34 l.395)', () => {
    const nue = recharge([]);
    const R = 'rune-de-rechargement';
    expect(nue).toBeGreaterThan(2);
    expect([recharge(fois(R, 1)), recharge(fois(R, 3)), recharge(fois(R, 3), [{ id: 'salve', value: 2 }])]).toEqual([nue - 2, Math.max(0, nue - 6), Math.max(1, nue - 6)]);
    const chef = batterie(fois(R, 3))[0];
    expect(aRecharger(chef, chef.weapons.find((w) => w.uid === 'piece')!)).toBe(nue > 6);
  });

  const IMMOLATION = 'rune-maitresse-d-immolation';
  const immoler = (servants?: Partial<Combatant>, actif = 'h') => {
    const [chef, second, affut] = batterie([IMMOLATION], servants);
    const equipage = actif === 'h' ? [chef, second] : [second, chef];
    const banc = auCombat([...equipage, affut, corps('e', 16, []), corps('e2', 17, []), corps('e3', 12, [], { wounds: blessuresDeBase(3) })]);
    const { refus } = ditParLeGeste(banc, () => banc.actions.utiliserLObjet('piece'));
    draineCascade(banc.getState, 60, () => 5);
    return { banc, refus };
  };
  it.each(['h', 'h2'])('Immolation : le servant nain %s la déclenche ; 15 Dégâts moins le BE à 6 mètres, En flammes, la pièce détruite (DPG 34 l.431)', (actif) => {
    const { banc, refus } = immoler(undefined, actif);
    expect(refus).toBeNull();
    const etat = (id: string) => [60 - enJeu(banc, id).wounds.current, enFlammes(enJeu(banc, id))];
    expect({ h: etat('h'), h2: etat('h2'), e: etat('e'), e2: etat('e2') }).toEqual({ h: [12, 1], h2: [12, 1], e: [12, 1], e2: [0, 0] });
    expect(enJeu(banc, 'affut').postes).toEqual([]);
    expect([enJeu(banc, 'h').mannedPoste, enJeu(banc, 'h').weapons.some((w) => w.uid === 'piece')]).toEqual([undefined, false]);
    expect(banc.getState().battle!.acted, 'Action gratuite').toBe(false);
  });
  it('Immolation : l’engin détruit quitte la Scène à la fin du combat, l’engin intact y reste', () => {
    const apres = (servants?: Partial<Combatant>) => {
      const { banc } = immoler(servants);
      banc.setState({ scene: { ...banc.getState().scene!, entities: [{ id: 'affut', kind: 'personnage', engin: { id: 'baliste' }, pos: { x: 10, y: 0 } }] } });
      finalizeBattle(banc.getState, banc.setState);
      return banc.getState().scene!.entities.map((e) => e.id);
    };
    expect([apres(), apres({ groups: ['humain'] })]).toEqual([[], ['affut']]);
  });
  it('Immolation : un servant qui n’est pas un nain essuie un refus', () => {
    const { banc, refus } = immoler({ groups: ['humain'] });
    expect(refus).toMatchObject({ motif: 'objetReserveAuxGroupes' });
    expect(enJeu(banc, 'affut').postes).toHaveLength(1);
  });
});

describe('le Sort gêné par une rune', () => {
  /** Le Test d'Incantation du mage sur `h` porteur des `runes`, au dé 11. */
  const incanter = (sort: string, items: ItemInstance[]) => {
    const mage = corps('e', 4, [], { spells: [sort], skills: [{ id: 'langue', spec: 'magick', advances: 10 }] as Combatant['skills'] });
    const banc = auCombat([mage, corps('h', 0, items)], 11);
    banc.setState({ ...incantationPosee({ casterId: 'e', targetId: 'h', spellId: sort, missile: false, result: null }) });
    jeterLIncantation(banc.getState());
    const { target, sl } = incantationEnCours(banc.getState())!.result!;
    return { target: target!, sl: Number(sl) };
  };
  it('Garde : −10 par rune au Test d’Incantation d’un Sort nuisible qui vise le porteur, non d’un bienfait (DPG 34 l.231)', () => {
    const amulette = (n: number) => [grave('amulette', fois('rune-de-garde', n))];
    const cible = (sort: string, n: number) => incanter(sort, amulette(n)).target;
    expect([1, 3].map((n) => cible(FLECHE.id, n) - cible(FLECHE.id, 0))).toEqual([-10, -30]);
    expect(cible(BIENFAIT.id, 2) - cible(BIENFAIT.id, 0)).toBe(0);
  });
  it('Brise-Sort : −2 DR au Test d’un Sort nuisible qui vise le porteur, non d’un bienfait (EER 084 l.453)', () => {
    const epee = (n: number) => [grave('epee', fois('rune-de-brise-sort', n))];
    const dr = (sort: string, n: number) => incanter(sort, epee(n)).sl;
    expect([dr(FLECHE.id, 1) - dr(FLECHE.id, 0), dr(BIENFAIT.id, 1) - dr(BIENFAIT.id, 0)]).toEqual([-2, 0]);
  });
  it('Brise-Sort : la Zone d’Effet qui inclut le porteur perd 2 DR à la pose, et n’a pas lieu sous son NI (EER 084 l.453)', () => {
    const poser = (runes: string[], sl: number) => {
      const mage = corps('e', 8, [], { spells: [NUEE.id] });
      const banc = auCombat([mage, corps('h', 0, [grave('epee', runes)]), corps('h2', 1, [])]);
      banc.setState({ ...incantationPosee({ casterId: 'e', targetId: 'e', spellId: NUEE.id, missile: false, zone: { center: null, placing: true }, result: { cast: true, roll: 11, target: 60, sl: drFixe(sl), isCritical: false, isFumble: false } } as never) });
      castCommitZone(banc.getState, banc.setState, { x: 0, y: 0 });
      draineCascade(banc.getState, 30, () => 5);
      return enJeu(banc, 'h2').conditions.some((c) => c.id === 'a-terre');
    };
    expect([poser([], 1), poser(['rune-de-brise-sort'], 1), poser(['rune-de-brise-sort'], 2)]).toEqual([true, false, true]);
  });
  it('Brise-Sort : la cible supplémentaire qui le porte retire 2 DR au lancement validé, opposé ou non (EER 084 l.453)', () => {
    const valider = (sort: string, runes: string[], sl: number) => {
      const mage = corps('e', 8, [], { spells: [sort] });
      const banc = auCombat([mage, corps('h', 0, [grave('epee', runes)]), corps('h2', 1, [])]);
      banc.setState({ ...incantationPosee({ casterId: 'e', targetId: 'h2', extraTargetIds: ['h'], spellId: sort, missile: false, result: { cast: true, roll: 11, target: 60, sl: drFixe(sl), isCritical: false, isFumble: false } } as never) });
      banc.getState().jetValider('cascade');
      const oppose = !!oppositionEnCours(banc.getState());
      if (!oppose) draineCascade(banc.getState, 30, () => 5);
      return oppose || enJeu(banc, 'h2').conditions.some((c) => c.id === 'a-terre');
    };
    for (const sort of [FLECHE.id, HANTISE.id]) {
      expect([valider(sort, [], 1), valider(sort, ['rune-de-brise-sort'], 1), valider(sort, ['rune-de-brise-sort'], 2)], sort).toEqual([true, false, true]);
    }
  });
  it('Brise-Sort : l’aperçu du lancement montre son DR, au nom de la rune (EER 084 l.453)', () => {
    const mage = corps('e', 4, [], { spells: [FLECHE.id], skills: [{ id: 'langue', spec: 'magick', advances: 10 }] as Combatant['skills'] });
    const banc = auCombat([mage, corps('h', 0, [grave('epee', ['rune-de-brise-sort'])])]);
    const cat = banc.getState().catalogue;
    const { modsDR } = previewCast(banc.getState(), { missile: false }, enJeu(banc, 'e'), enJeu(banc, 'h'), FLECHE, null, cat);
    expect(modsDR?.filter((l) => l.ref?.id === 'rune-de-brise-sort').map(({ dr }) => dr)).toEqual([-2]);
  });
});
