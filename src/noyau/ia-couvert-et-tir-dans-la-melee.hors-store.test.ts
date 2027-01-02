/**
 * L'estimation de l'IA lit le coup comme sa résolution (`attackEnv`) : le couvert de la cible, au tir et au contact (#4211),
 * et le tir égaré dans la mêlée, qui risque les siens (#4906). LDB 14 l.72, l.86, l.110-114 ; AA 76 l.15, l.39
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { catalogueDuJeu5e, ouvrirLeBanc, type Banc } from './banc.testkit';
import { MELEE, donnerUnTourNeuf, heroDuDuel, ouvrirLeDuel, poser } from './combatDeTest.testkit';
import { reglerLaPartie } from './reglesDeLaPartie.testkit';
import { buildAiInput, contexteDesCoups } from './combat/vueIA';
import { chooseEnemyAction } from './monde/ai';
import { arsenalDe, moyensDe, situationDe } from './monde/ai/montee';
import { dangerAt } from './monde/ai/valeurs';
import type { EnemyAction } from './monde/ai/contrat';
import { degatsDeLaFrappe } from './monde/ai/frappe';
import { COUR, courDeFerme } from '../scenes/fixtures/plans.testkit';
import { buildScene } from './mapSpec';
import { combattantDeTest, blessuresDeBase, type SurchargeDeCombattant } from '../engine/combattantDeTest.testkit';
import type { Combatant, Weapon } from '../engine/types';

const ARC: Weapon = { label: 'Arc', type: 'distance', damage: { plusBF: false, flat: 7 }, range: 48, qualities: [], uid: 'arc', loaded: true };
const EPEE: Weapon = { ...MELEE, uid: 'epee' };

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });
const choix = (c: Combatant): EnemyAction => {
  donnerUnTourNeuf(banc, c.id);
  return chooseEnemyAction(buildAiInput(banc.getState().battle!.combatants.find((x) => x.id === c.id)!, banc.getState));
};

describe('le couvert de la cible (#4211)', () => {
  /** L'ennemi à l'`arme` en `depuis`, deux héros à la même fiche, désarmés : l'un à l'abri du muret, l'autre à découvert. */
  const laquelle = (arme: Weapon, depuis: { x: number; y: number }, abri: { x: number; y: number }, decouvert: { x: number; y: number }, premierAbrite: boolean): string => {
    const { H, E, T, poser: placer } = ouvrirLeDuel(banc, { scene: courDeFerme(banc.getState().catalogue), party: [heroDuDuel(), heroDuDuel()] }, COUR.rencontre, 'groupe');
    E.weapons = [arme];
    for (const c of [H, T!]) c.weapons = [];
    placer(E, depuis);
    placer(H, premierAbrite ? abri : decouvert);
    placer(T!, premierAbrite ? decouvert : abri);
    const action = choix(E);
    const visee = action.kind === 'tir' || action.kind === 'melee' ? action.targetId : action.kind === 'deplacement' ? action.thenTargetId : undefined;
    expect([H.id, T!.id]).toContain(visee);
    return `${action.kind} : ${(visee === H.id) === premierAbrite ? 'à l’abri' : 'à découvert'}`;
  };

  it.each([true, false])('au contact, entre deux cibles égales, frappe celle que le muret n’abrite pas (la première à l’abri : %s)', (premier) => {
    expect(laquelle(EPEE, COUR.dehors, COUR.dedans, { x: COUR.dehors.x - 1, y: COUR.dehors.y }, premier)).toBe('melee : à découvert');
  });

  it.each([true, false])('à deux pas de l’une comme de l’autre, marche sur celle que le muret n’abrite pas (la première à l’abri : %s)', (premier) => {
    expect(laquelle(EPEE, { x: 1, y: COUR.dehors.y - 2 }, COUR.dedans, { x: 0, y: COUR.dehors.y - 5 }, premier)).toBe('deplacement : à découvert');
  });

  it.each([true, false])('au tir, entre deux cibles égales, vise celle que le muret n’abrite pas (la première à l’abri : %s)', (premier) => {
    const tireur = { x: 0, y: COUR.dehors.y };
    expect(laquelle(ARC, tireur, COUR.dedans, { x: tireur.x, y: tireur.y - 4 }, premier)).toBe('tir : à découvert');
  });

  it.each([['abritée', COUR.dehors, true], ['à découvert', { ...COUR.dedans, y: COUR.dedans.y - 1 }, false]] as const)(
    'd’une place où il irait, un cavalier compte la cible %s comme s’il y était, sa monture avec lui', (_, place, abritee) => {
      const loin = { x: 1, y: 14, z: 0 };
      const monture = combattantDeTest({ id: 'monture', camp: 'ennemis', pos: loin });
      const cavalier = combattantDeTest({ id: 'cavalier', camp: 'ennemis', pos: loin, mountId: 'monture', weapons: [EPEE] });
      const cible = combattantDeTest({ id: 'cible', camp: 'groupe', pos: COUR.dedans });
      poser(banc, [cavalier, monture, cible], 'cavalier');
      banc.setState({ scene: courDeFerme(banc.getState().catalogue) });
      const { env } = contexteDesCoups(banc.getState).environ({ ...cavalier, pos: place }, cible, EPEE);
      expect(env.some((l) => l.ref?.id === 'cible-sous-couverture')).toBe(abritee);
    });
});

describe('la carte de danger (#4211)', () => {
  it.each([['au tir', ARC, { x: 0, y: COUR.dehors.y }, { x: 4, y: 12 }], ['au contact', EPEE, COUR.dehors, { x: COUR.dehors.x - 1, y: COUR.dehors.y }]] as const)(
    '%s, l’acteur craint moins le coup d’un héros derrière le muret qu’à découvert', (_, arme, depuis, decouvert) => {
      const { H, E, poser: placer } = ouvrirLeDuel(banc, { scene: courDeFerme(banc.getState().catalogue), party: [heroDuDuel()] }, COUR.rencontre);
      H.weapons = [arme];
      placer(H, depuis);
      placer(E, { x: 1, y: 12 });
      donnerUnTourNeuf(banc, E.id);
      const ia = moyensDe(arsenalDe(situationDe(buildAiInput(E, banc.getState))));
      expect(dangerAt(ia, COUR.dedans)).toBeGreaterThan(0);
      expect(dangerAt(ia, COUR.dedans)).toBeLessThan(dangerAt(ia, decouvert));
    });

  it('à la pièce d’une coque qui l’abrite, l’acteur craint moins le tir d’un héros', () => {
    const danger = (cover?: 'totale'): number => {
      const archer = combattantDeTest({ id: 'archer', camp: 'groupe', pos: { x: 1, y: 5 }, weapons: [ARC], characteristics: { 'capacite-de-tir': 50 } });
      const servant = combattantDeTest({ id: 'servant', camp: 'ennemis', pos: { x: 6, y: 5 }, weapons: [EPEE] });
      const coque = combattantDeTest({ id: 'coque', camp: 'ennemis', pos: { x: 8, y: 5 }, postes: [{ item: { uid: 'piece', qualities: [] } as never, crewIds: ['servant'], cover }] });
      poser(banc, [servant, archer, coque], 'servant');
      donnerUnTourNeuf(banc, 'servant');
      return dangerAt(moyensDe(arsenalDe(situationDe(buildAiInput(servant, banc.getState)))), servant.pos!);
    };
    expect(danger('totale')).toBeGreaterThan(0);
    expect(danger('totale')).toBeLessThan(danger());
  });
});

describe('le tir dans la mêlée (#4906)', () => {
  const VIVANT: SurchargeDeCombattant = { wounds: blessuresDeBase(20) };
  /** Un archer qui tire à `tir` sur l'ennemi qu'un compagnon tient au corps à corps, à cinq cases. */
  const melee = (tir: number, armes: Weapon[], ...autres: Combatant[]) => {
    const archer = combattantDeTest({ ...VIVANT, id: 'archer', camp: 'groupe', aiControlled: true, pos: { x: 1, y: 5 }, weapons: armes, characteristics: { 'capacite-de-tir': tir, 'capacite-de-combat': 40 } });
    const compagnon = combattantDeTest({ ...VIVANT, id: 'compagnon', camp: 'groupe', pos: { x: 6, y: 6 }, weapons: [EPEE], engagedWith: ['ennemi'] });
    const ennemi = combattantDeTest({ ...VIVANT, id: 'ennemi', camp: 'ennemis', pos: { x: 6, y: 5 }, weapons: [EPEE], engagedWith: ['compagnon'] });
    poser(banc, [archer, compagnon, ennemi, ...autres], 'archer');
    return { archer, compagnon, ennemi };
  };

  it('un piètre tireur ne tire pas sur l’ennemi que tient son compagnon : l’épée au côté, il va au contact', () => {
    const { archer } = melee(30, [ARC, EPEE]);
    expect(choix(archer)).toMatchObject({ kind: 'deplacement', thenTargetId: 'ennemi' });
  });

  it('l’arc pour seule arme, il ne tire pas davantage ; déchargé, il recharge', () => {
    expect(choix(melee(5, [ARC]).archer)).toEqual({ kind: 'fin' });
    const lent: Weapon = { ...ARC, reload: 1, loaded: false };
    expect(choix(melee(5, [lent]).archer)).toEqual({ kind: 'rechargement' });
  });

  it('l’arc pour seule arme, il s’approche jusqu’où son tir vaut son risque, et tire', () => {
    const { archer } = melee(30, [ARC]);
    const pas = choix(archer);
    expect(pas).toMatchObject({ kind: 'deplacement', thenTargetId: 'ennemi' });
    archer.pos = (pas as Extract<EnemyAction, { kind: 'deplacement' }>).to;
    expect(choix(archer)).toMatchObject({ kind: 'tir', targetId: 'ennemi' });
  });

  it('un bois l’abrite d’un archer ennemi : il en sort pour s’approcher, n’y revient pas, et finit par tirer', () => {
    const { archer, compagnon, ennemi } = melee(35, [ARC]);
    const scene = buildScene({ id: 'lisiere', label: 'Lisière', size: [26, 12], terrain: 'herbe', heroStart: [1, 1], ambientLight: 'jour', encounters: [] });
    scene.layers[0].tiles[5 * 26 + 2] = 'bois';
    banc.setState({ scene });
    [compagnon.pos, ennemi.pos, ennemi.weapons] = [{ x: 21, y: 6 }, { x: 21, y: 5 }, [ARC, EPEE]];
    const cases = [archer.pos!.x];
    let action = choix(archer);
    while (action.kind === 'deplacement' && cases.length < 8) {
      archer.pos = action.to;
      cases.push(archer.pos.x);
      action = choix(archer);
    }
    expect(cases.length).toBeGreaterThan(2);
    expect(cases).toEqual([...cases].sort((a, b) => a - b));
    expect(action).toMatchObject({ kind: 'tir', targetId: 'ennemi' });
  });

  it('le tir de son arme prête retenu, il recharge celle dont le tir vaut son risque', () => {
    const pistolet = (uid: string, hand: 'main' | 'secondaire', over: Partial<Weapon>): Weapon => ({ ...ARC, uid, hand, reload: 1, ...over });
    const { archer } = melee(75, [pistolet('droite', 'main', { range: 6 }), pistolet('gauche', 'secondaire', { loaded: false })]);
    expect(choix(archer)).toEqual({ kind: 'rechargement' });
  });

  it.each([
    ['prête et tirable, elle tire', undefined, { kind: 'tir', targetId: 'ennemi', weaponUid: 'gauche' }],
    ['prête, d’un Groupe dont il n’a pas la Spécialisation, il recharge l’autre', 'arc', { kind: 'rechargement' }],
  ])('l’arme de la main principale vide, celle de l’autre main %s', (_, subType, attendu) => {
    const archer = combattantDeTest({ ...VIVANT, id: 'archer', camp: 'groupe', pos: { x: 1, y: 5 }, weapons: [{ ...ARC, uid: 'droite', hand: 'main', reload: 1, loaded: false }, { ...ARC, uid: 'gauche', hand: 'secondaire', reload: 1, subType }] });
    poser(banc, [archer, combattantDeTest({ ...VIVANT, id: 'ennemi', camp: 'ennemis', pos: { x: 6, y: 5 }, weapons: [EPEE] })], 'archer');
    expect(choix(archer)).toEqual(attendu);
  });

  it('il vise l’ennemi que nul des siens ne tient plutôt que celui de la mêlée', () => {
    const libre = combattantDeTest({ ...VIVANT, id: 'libre', camp: 'ennemis', pos: { x: 6, y: 1 }, weapons: [EPEE] });
    expect(choix(melee(30, [ARC], libre).archer)).toMatchObject({ kind: 'tir', targetId: 'libre' });
  });

  it('un tireur sûr tire dans la mêlée : il y blesse bien plus l’ennemi qu’il n’y risque son compagnon', () => {
    expect(choix(melee(90, [ARC, EPEE]).archer)).toMatchObject({ kind: 'tir', targetId: 'ennemi' });
  });

  it('l’option éteinte, aucun tir ne s’égare : le piètre tireur tire', () => {
    reglerLaPartie('combat-tir-dans-la-melee', false);
    expect(choix(melee(30, [ARC, EPEE]).archer)).toMatchObject({ kind: 'tir', targetId: 'ennemi' });
  });

  it.each(['4e', '5e'])('le tir égaré pèse deux fois la perte du compagnon, à la chance que lui ôte la seule ligne de la mêlée (%s)', (edition) => {
    if (edition === '5e') banc = ouvrirLeBanc({ catalogue: catalogueDuJeu5e() });
    const { archer, ennemi } = melee(50, [ARC]);
    const ctx = contexteDesCoups(banc.getState), cat = banc.getState().catalogue;
    const environ = ctx.environ(archer, ennemi, ARC);
    const nette = degatsDeLaFrappe(ctx, archer, ennemi, ARC, { dist: 2 }, cat);
    const { tirDansLaMelee: { ligne } = garde(), ...sansMelee } = environ;
    const estime = (env: typeof environ.env): number => degatsDeLaFrappe({ ...ctx, environ: () => ({ ...sansMelee, env }) }, archer, ennemi, ARC, { dist: 2 }, cat);
    const avec = estime(environ.env), sans = estime(environ.env.filter((l) => l !== ligne));
    // Même fiche, même perte à la touche : l'égarement vaut la chance perdue sur la cible.
    expect(nette).toBeCloseTo(avec - 2 * (sans - avec));
  });
  const garde = (): never => { throw new Error('prémisse : un tir dans la mêlée'); };
});
