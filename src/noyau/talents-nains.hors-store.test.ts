/** Les Talents du Guide du joueur nain, par la donnée du dépôt : ce que chacun change au jet, à la touche, aux États, au
 *  verre et au tour. DPG 21 l.47-205 */
import { handleConditionGained } from './combat/etatGagne';
import { afterEach, describe, expect, it } from 'vitest';
import { findTrappingById } from '../data';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { attackModifiers } from '../engine/modificateursDAttaque';
import { couvertSelonLesCapacites, prixDuTourbillon, severiteEnPlus } from '../engine/combatFeatures/dispatch';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { hasCondition, projeterLesEtats } from '../engine/conditions';
import { stacks } from '../engine/pionsDEtat';
import { effectiveChar, poserLesBlessures } from '../engine/characteristics';
import { engage } from '../engine/engagement';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { weaponFromItem } from '../engine/items/lots';
import { applyOps } from '../engine/ops';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { passiveMoveMod } from '../engine/trauma';
import { qualityIndice } from '../engine/qualities/dispatch';
import { testValue } from '../engine/skills';
import type { Combatant, Weapon } from '../engine/types';
import { effectiveWeapon } from '../engine/weaponDamage';
import { testScene } from '../scenes/scene.testkit';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { seedBattleRng } from './battleRng';
import { avanceEtapeCascade } from './cascade.testkit';
import { heroFaceAUnEnnemi } from './combatDeTest.testkit';
import { openAttackCascade } from './combat/attaque';
import { previewAttack } from './combat/apercu';
import { fenetreDAttaque } from './fenetreDAttaque';
import { aurasDuCombat } from './monde/auras';
import { faitsDeLArmeAdverse } from './triggeredEffects';
import { fireBoisson, applyTriggeredEffects } from './declenchement';
import { attaqueEnCours } from './combat/attaqueEnCours';
import { idDeLAttaque, lancerLAttaque } from './attaque.testkit';
import { fixtureText } from '../i18n/fixtureText';

const cat = catalogueDuProcessus();
const arme = (id: string): Weapon => weaponFromItem(itemFromTrappingById(id, idsDeTest)!, 'main');
const porteur = (talentId: string | null, times = 1, over: Partial<Combatant> = {}): Combatant =>
  combattantDeTest({ talents: talentId ? [{ id: talentId, times }] : [], ...over });

describe('Les États d’un porteur', () => {
  it('Inépuisable : ses pénalités d’Exténué tombent d’un pion, et d’un de plus par niveau (DPG 21 l.187)', () => {
    const malus = (talentId: string | null, n: number) => {
      const c = porteur(talentId, 2, { conditions: [{ id: 'extenue', value: n }] });
      return testValue(c, { characteristic: 'force' }, undefined, cat) - testValue(porteur(talentId, 2), { characteristic: 'force' }, undefined, cat);
    };
    expect([malus(null, 4), malus('inepuisable', 4), malus('inepuisable', 2)]).toEqual([-40, -10, 0]);
  });
  it('Harponneur : chaque carreau logé coûte 1 de Mouvement, jamais sous 1 (DPG 21 l.109)', () => {
    const mouvement = (n: number, movement: number) => { const c = porteur(null, 1, { movement, conditions: [{ id: 'carreau-de-harponneur', value: n }] }); return movement + passiveMoveMod(c, cat); };
    expect([mouvement(1, 4), mouvement(2, 4), mouvement(6, 4), mouvement(2, 1)]).toEqual([3, 2, 1, 1]);
  });
  it('Harponneur : le Coup Critique d’une arbalète loge son carreau, celui d’un arc une munition (DPG 21 l.109)', () => {
    const loge = (talentId: string | null, armeId: string) => {
      const banc = ouvrirLeBanc();
      const tireur = porteur(talentId, 2, { id: 'tireur', camp: 'groupe' });
      const cible = porteur(null, 1, { id: 'cible' });
      banc.setState({ party: [tireur, cible], battle: null });
      const w = arme(armeId);
      const effets = entreeDe('qualities', 'empaleuse', cat)!.effects ?? [];
      applyTriggeredEffects(banc.getState, tireur, effets, 'onCrit', { victim: cible, ...faitsDeLArmeAdverse(w, cat), origine: 'coup-critique' });
      return [stacks(cible, 'carreau-de-harponneur', cat), stacks(cible, 'munition-logee', cat), severiteEnPlus(tireur, w, cat)];
    };
    expect([loge('harponneur', 'arbalete'), loge('harponneur', 'arc'), loge(null, 'arbalete')]).toEqual([[1, 0, 20], [0, 1, 0], [0, 1, 0]]);
  });
  it.each([['cogneur', 'sonne', 'assommante'], ['crache-dragon', 'brise', 'a-poudre-noire']])('%s : l’État que pose l’Atout compte un pion de plus par niveau (DPG 21 l.55, l.79)', (talentId, etat, atout) => {
    const ops: GameOp[] = [];
    const lire = (o: unknown): void => {
      if (!o || typeof o !== 'object') return;
      if ('op' in o && o.op === 'condition') ops.push(o as GameOp);
      Object.values(o).forEach(lire);
    };
    lire(entreeDe('qualities', atout, cat)!.effects);
    const pions = (t: string | null) => {
      const cible = porteur(null, 1, { id: 'cible' });
      applyOps(cible, ops, { idNeuf: idsDeTest, caster: porteur(t, 2), auteurId: null, catalogue: cat });
      return stacks(cible, etat, cat);
    };
    expect([pions(null), pions(talentId)]).toEqual([1, 3]);
  });
});

describe('Les couverts et les armes', () => {
  it('Démolisseur : une arme à Taille abaisse d’un cran le couvert de sa cible (DPG 21 l.71)', () => {
    const vu = (w: Weapon) => (['totale', 'moyenne', 'imparfaite'] as const).map((c) => couvertSelonLesCapacites(c, porteur('demolisseur'), porteur(null), w, cat));
    expect([vu(arme('hache-naine')), vu(arme('epee'))]).toEqual([['moyenne', 'imparfaite', 'none'], ['totale', 'moyenne', 'imparfaite']]);
  });
  it('Retranchement : le couvert léger et le moyen de son porteur montent d’un cran (DPG 21 l.85)', () => {
    expect((['none', 'imparfaite', 'moyenne', 'totale'] as const).map((c) => couvertSelonLesCapacites(c, porteur(null), porteur('retranchement', 2), arme('arc'), cat))).toEqual(['none', 'moyenne', 'totale', 'totale']);
  });
  it('Mèche courte : l’Indice d’Explosion d’un Explosif monte d’un par niveau (DPG 21 l.179)', () => {
    const bombe = arme('bombe');
    const indice = (n: number) => qualityIndice(effectiveWeapon(bombe, n ? { atoutsReleves: [{ id: 'a-explosion', value: (qualityIndice(bombe, 'a-explosion', cat) ?? 0) + n }] } : undefined, cat), 'a-explosion', cat)!;
    expect(indice(2) - indice(0)).toBe(2);
  });
});

describe('Courage liquide (DPG 21 l.127)', () => {
  it('le verre donne +10 en Force et en Endurance pour une heure ; le suivant prolonge sans s’ajouter', () => {
    const banc = ouvrirLeBanc();
    const c = porteur('courage-liquide', 1, { id: 'buveur', camp: 'groupe' });
    banc.setState({ party: [c], battle: null, gameTime: 600 });
    const lu = () => [effectiveChar(c, 'force', cat), effectiveChar(c, 'endurance', cat), c.activeEffects?.map((e) => (e.duration.scale === 'clock' ? e.duration.until : null))];
    const [force, endurance] = lu() as number[];
    fireBoisson(banc.getState, c);
    expect(lu()).toEqual([force + 10, endurance + 10, [660, 660]]);
    banc.setState({ gameTime: 630 });
    fireBoisson(banc.getState, c);
    expect(lu()).toEqual([force + 10, endurance + 10, [690, 690]]);
  });
});

/** Le duel au contact, le héros (`H`) porteur des Talents `talents`, son arme `armeId` en main. */
function duel(talents: string[], armeId = 'hache-naine'): { banc: Banc; H: Combatant; E: Combatant; autres: Combatant[] } {
  const banc = ouvrirLeBanc();
  const { H, E } = heroFaceAUnEnnemi(banc, { ...testScene(), metresPerTile: 1 });
  H.talents = talents.map((talentId) => ({ id: talentId, times: 1 }));
  H.weapons = [arme(armeId)];
  H.characteristics = { ...H.characteristics, 'capacite-de-combat': 95 };
  return { banc, H, E, autres: banc.getState().battle!.combatants.filter((c) => c.camp === 'ennemis' && c.id !== E.id) };
}
const vif = (banc: Banc, id: string): Combatant => banc.getState().battle!.combatants.find((c) => c.id === id)!;

describe('Garde du roi (DPG 21 l.117)', () => {
  const autourDe = (gardes: number, niveau: number, over: Partial<Combatant> = {}) => {
    const scene = { ...testScene(), metresPerTile: 1 };
    const allie = porteur(null, 1, { id: 'seigneur', camp: 'groupe', pos: { x: 10, y: 10 } });
    const garde = (i: number) => porteur('garde-du-roi', niveau, { id: `garde-${i}`, camp: 'groupe', pos: { x: 11 + i, y: 10 }, ...over });
    const roster = [allie, ...Array.from({ length: gardes }, (_, i) => garde(i))];
    return { allie, auras: aurasDuCombat(scene, roster, [], [], cat) };
  };
  const malus = (gardes: number, over: Partial<Combatant> = {}) => {
    const { auras } = autourDe(gardes, 2, over);
    return ['seigneur', 'garde-0'].map((id) => (auras.get(id) ?? []).map((m) => ('amount' in m.op ? m.op.amount : null)));
  };
  it('protège l’allié à 2 m, pas lui-même, et se tait dès qu’un État le frappe', () => {
    expect(malus(1)).toEqual([[-20], []]);
    expect(malus(1, { pos: { x: 14, y: 10 } })).toEqual([[], []]);
    expect(malus(1, { conditions: [{ id: 'sonne', value: 1 }] })).toEqual([[], []]);
  });
  it.each([[0, []], [1, [-10]], [2, [-10]]])('%i garde(s) à portée : le jet de qui frappe l’allié prend %j', (gardes, attendu) => {
    const { allie, auras } = autourDe(gardes, 1);
    const lignes = attackModifiers(porteur(null, 1, { id: 'e', camp: 'ennemis' }), { ...allie, passifsProjetes: auras.get(allie.id) }, arme('epee'), { kind: 'melee' }, cat).mods;
    expect(lignes.map((l) => ('value' in l ? l.value : l))).toEqual(attendu);
  });
});

describe('Sapeur (DPG 21 l.195)', () => {
  const mods = (talentId: string | null, h: number, surpris: boolean) => {
    const { banc, H, E } = duel(talentId ? [talentId] : []);
    E.pos = { ...E.pos!, h };
    H.characteristics['capacite-de-combat'] = 30;
    if (surpris) projeterLesEtats(E, [{ id: 'surpris', value: 1 }]);
    return previewAttack(banc.getState, H, E, undefined, { weapon: H.weapons[0] })!.target;
  };
  /** Le seuil de l'ennemi qui vise son porteur À Terre. */
  const vise = (talentId: string | null) => {
    const { banc, H, E } = duel(talentId ? [talentId] : []);
    projeterLesEtats(H, [{ id: 'a-terre', value: 1 }]);
    return previewAttack(banc.getState, E, H, undefined, { weapon: E.weapons[0] })!.target;
  };
  it('n’est ni gêné par une cible plus haute, ni plus facile à toucher À Terre ; surprend d’en dessous à +20', () => {
    const plain = mods(null, 0, false);
    expect(mods('sapeur', 0, false)).toBe(plain);
    expect([mods('sapeur', 2, false), vise('sapeur')]).toEqual([plain, vise(null) - 20]);
    expect(mods(null, 2, false)).toBeLessThan(plain);
    expect(mods('sapeur', 2, true)).toBe(mods('sapeur', 0, true) + 20);
    expect(mods('sapeur', 0, true)).toBe(mods(null, 0, true));
  });
});

describe('Fin glorieuse (DPG 21 l.99-101)', () => {
  const gagner = (etat: string, fortune: number) => {
    const { banc, H, E } = duel(['fin-glorieuse']);
    H.fortune = fortune;
    engage(H, E);
    const lignes = applyOps(H, [{ op: 'condition', id: { id: etat } }] as GameOp[], { idNeuf: idsDeTest, auteurId: E.id, catalogue: cat });
    expect(lignes.length, 'l’État est posé').toBeGreaterThan(0);
    handleConditionGained(banc.getState, banc.setState, H, etat, { elanEnJeu: false });
    const offre = banc.getState().pendingCascade?.participants.find((p) => p.kind === 'choixDeclenche');
    if (!offre) return { offre: false, frappes: 0, fortune: vif(banc, H.id).fortune };
    for (let i = 0; i < 12 && banc.getState().pendingCascade; i++) avanceEtapeCascade(banc.getState, undefined, () => 'oui');
    return { offre: true, frappes: vif(banc, H.id).freeAttacksThisRound?.['fin-glorieuse'] ?? 0, fortune: vif(banc, H.id).fortune };
  };
  it('Inconscient ouvre une attaque immédiate, sans prix', () => {
    expect(gagner('inconscient', 0)).toEqual({ offre: true, frappes: 1, fortune: 0 });
  });
  it('Sonné l’ouvre contre un Point de Chance, et rien sans lui', () => {
    expect(gagner('sonne', 2)).toEqual({ offre: true, frappes: 1, fortune: 1 });
    expect(gagner('sonne', 0)).toEqual({ offre: false, frappes: 0, fortune: 0 });
  });
});

describe('Tourbillon de mort (DPG 21 l.203-205)', () => {
  let fin: (() => void) | undefined;
  afterEach(() => { fin?.(); fin = undefined; });
  function tourbillonner(on: boolean, fortune = 2, talents = ['tourbillon-de-mort']) {
    const { banc, H, E, autres } = duel(talents);
    H.fortune = fortune;
    const second = autres[0];
    second.dead = undefined; projeterLesEtats(second, []); second.pos = { x: 10, y: 11 };
    for (const f of [E, second]) { poserLesBlessures(f, { ...f.wounds, current: f.wounds.max }); engage(H, f); }
    const avant = [E, second].map((c) => c.wounds.current);
    openAttackCascade(banc.getState, banc.setState, { attackerId: H.id, targetId: E.id, location: null, result: null }, fixtureText('Attaque'), 'action/attaquer');
    const offert = !!fenetreDAttaque(banc.getState())?.tourbillon;
    if (on) banc.getState().jetRegler('cascade', 'tourbillon', true, idDeLAttaque(banc.getState()));
    seedBattleRng(4);
    lancerLAttaque(banc.getState());
    const res = attaqueEnCours(banc.getState())!.result!;
    const paye = fortune - (vif(banc, H.id).fortune ?? 0);
    banc.getState().jetValider('cascade');
    for (let i = 0; i < 12 && banc.getState().pendingCascade; i++) avanceEtapeCascade(banc.getState);
    return { offert, paye, touche: res.hit, critique: res.critical, blesses: [E, second].map((c, i) => avant[i] > vif(banc, c.id).wounds.current), combattants: { E, second } };
  }
  it('contre un Point de Chance, la touche blesse tous les adversaires Engagés ; sans lui, le seul visé', () => {
    expect(tourbillonner(true)).toMatchObject({ offert: true, paye: 1, touche: true, blesses: [true, true] });
    expect(tourbillonner(false)).toMatchObject({ offert: true, paye: 0, touche: true, blesses: [true, false] });
  });
  it('sans Chance ou sans le Talent, il n’est pas offert', () => {
    expect([tourbillonner(true, 0).offert, tourbillonner(true, 2, []).offert]).toEqual([false, false]);
    expect([prixDuTourbillon(porteur('tourbillon-de-mort'), cat), prixDuTourbillon(porteur(null), cat)]).toEqual([1, undefined]);
  });
  it('il exclut les autres options de l’attaque, et elles l’excluent', () => {
    const { banc, H, E } = duel(['tourbillon-de-mort']);
    H.fortune = 1;
    openAttackCascade(banc.getState, banc.setState, { attackerId: H.id, targetId: E.id, location: null, result: null }, fixtureText('Attaque'), 'action/attaquer');
    banc.getState().jetRegler('cascade', 'retenirSesCoups', true, idDeLAttaque(banc.getState()));
    banc.getState().jetRegler('cascade', 'tourbillon', true, idDeLAttaque(banc.getState()));
    expect(attaqueEnCours(banc.getState())).toMatchObject({ tourbillon: true, withhold: false });
    banc.getState().jetRegler('cascade', 'retenirSesCoups', true, idDeLAttaque(banc.getState()));
    expect(attaqueEnCours(banc.getState())).toMatchObject({ tourbillon: false, withhold: true });
  });
});

it('chaque objet des bancs existe au catalogue', () => {
  expect(['hache-naine', 'epee', 'arc', 'arbalete', 'bombe'].filter((id) => !findTrappingById(id))).toEqual([]);
  expect(hasCondition(porteur(null), 'sonne', cat)).toBe(false);
});
