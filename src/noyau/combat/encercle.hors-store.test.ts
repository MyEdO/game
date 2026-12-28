import { describe, it, expect } from 'vitest';
import { attackEnv } from './environnement';
import { resolveAttack } from './resolution';
import { battleRng, poserBattleRng } from '../battleRng';
import { initialNet } from '../etat';
import type { JeuDuNoyau } from '../machinerieDuNoyau';
import type { Get } from '../flowTypes';
import type { Scene } from '../monde/scene';
import { ouvrirLeBanc, type Banc } from '../banc.testkit';
import { combatReduit, reluDans } from '../combatDeTest.testkit';
import { offresDeLActif } from '../actionRegistry';
import { voieDeDepartLibre, adversairesCouverts, voieDAvantage, refusDEsquiveDeDesengagement } from './desengagement';
import { testScene } from '../../scenes/test-fixture';
import { combattantDeTest, blessuresDeBase } from '../../engine/combattantDeTest.testkit';
import { desEnSuite } from '../../engine/dice.testkit';
import { attackModifiers } from '../../engine/combat';
import { setEngaged } from '../../engine/engagement';
import { poserLElan } from '../../engine/elan';
import { ligneDeRegle } from '../../engine/reglesChiffrees';
import { regle, type Catalogue, type Composition } from '../../data/schemas/catalogue/catalogue';
import { catalogueAvec } from '../../data/catalogueAvec.testkit';
import { terrainDeTest } from '../monde/sceneCatalogue.testkit';
import type { Combatant, LigneDeModificateur, Weapon } from '../../engine/types';
import { jeterLeD100 } from '../battleRng.testkit';

/**
 * L'Encerclé (#6163) par la production, aux deux cœurs : la ligne de l'attaque (`attackEnv` → `attackModifiers` → jet),
 * le Désengagement (`rompreLEngagement` → `startDisengage`, l'offre `desengagement`). Seuils et DR lus de leurs règles.
 * CRB 036 l.167, l.195 ; CRB 035 l.49, l.55 ; CRB 021 l.228 ; CRB 115 l.238, l.308 ; arbitrage #4202
 */
const source = { book: 'livre-de-base', page: 1 };
const ID_DRILL = 'coude-a-coude-du-temoin';
const avecPorteurs = (composition: Composition): Catalogue => catalogueAvec({
  'terrains.json': [terrainDeTest('muraille-de-l-encercle', { walkable: false, opaque: true }), terrainDeTest('dalle-de-l-encercle')],
  'talents.json': [{ id: ID_DRILL, type: 'talents', label: ID_DRILL, source, max: 1, test: null, specs: [], combat: { couvreLeDesengagement: true } }],
}, composition);
const CAT_4E = avecPorteurs({ regles: {} });
const CAT_5E = avecPorteurs({ regles: {}, coeur: '5e' });
const SUPERIORITE = 'superiorite-numerique';
const EPEE = { label: 'epee', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [], uid: 'epee', hand: 'main', hands: 1, reach: 'Moyenne' } as Weapon;
let numero = 0;
const etre = (kind: Combatant['kind'], x: number, y: number, over: Parameters<typeof combattantDeTest>[0] = {}): Combatant =>
  combattantDeTest({ id: `${kind}-${numero++}`, label: kind, kind, pos: { x, y }, wounds: blessuresDeBase(12), weapons: [EPEE], characteristics: { 'capacite-de-combat': 40, agilite: 40 }, ...over });

/** Les huit cases voisines de (`x`, `y`), les orthogonales d'abord : de quoi entourer jusqu'au seuil maximal du réglage. */
const voisines = (x: number, y: number): [number, number][] =>
  [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]].map(([dx, dy]) => [x + dx, y + dy]);

/** Une scène tracée par lignes : `#` mur, `.` dalle. */
const plan = (...lignes: string[]): Scene => {
  const sol: Record<string, string> = { '#': 'muraille-de-l-encercle', '.': 'dalle-de-l-encercle' };
  return ({ id: 's', name: 's', dimensions: { w: lignes[0].length, h: lignes.length }, ambiance: 'interieur', metresPerTile: 2, ambientLight: 'jour',
    layers: [{ z: 0, tiles: lignes.join('').split('').map((c) => sol[c]) }], entities: [], dialogues: [], triggers: [], encounters: [] }) as unknown as Scene;
};
const PLAINE = plan('.....', '.....', '.....');
/** Un couloir d'une case de large, de (0, 1) à (4, 1). */
const COULOIR = plan('#####', '.....', '#####');
const etat = (cat: Catalogue, combattants: Combatant[], sc: Scene) =>
  (() => ({ scene: sc, battle: { combatants: combattants, movementUsed: 0 }, facing: {}, gameTime: 720, catalogue: cat, net: initialNet(), ecrireAuJournal: () => {} })) as unknown as Get & (() => JeuDuNoyau);

/** Les lignes de supériorité numérique de l'attaque d'`attaquant` sur `cible`, de l'environnement au Test. */
const superiorite = (cat: Catalogue, sc: Scene, combattants: Combatant[], attaquant: Combatant, cible: Combatant): LigneDeModificateur[] => {
  const { env } = attackEnv(etat(cat, combattants, sc), attaquant, cible, EPEE);
  const m = attackModifiers(attaquant, cible, EPEE, { kind: 'melee', env }, cat);
  return [...m.mods, ...m.modsDR, ...m.sources].filter((l) => l.ref?.id === SUPERIORITE);
};
const ENCERCLE = (cat: Catalogue) => [ligneDeRegle(SUPERIORITE, 'encercle', undefined, cat)];
const SURNOMBRE = (cat: Catalogue) => [ligneDeRegle(SUPERIORITE, 'deux-contre-un', undefined, cat)];

/** `cible` en (2, 1) Engagée avec `n` adversaires posés autour d'elle ; l'attaquant est le premier. */
function autour(n: number, over: Parameters<typeof combattantDeTest>[0] = {}): { cible: Combatant; adversaires: Combatant[] } {
  const cible = etre('ennemi', 2, 1);
  const adversaires = voisines(2, 1).slice(0, n).map(([x, y]) => etre('heros', x, y, over));
  for (const a of adversaires) setEngaged(cible, a);
  return { cible, adversaires };
}

describe('l’Encerclé à l’attaque : la rangée `encercle` à la place du Surnombre (CRB 036 l.167, l.195)', () => {
  it('trois unités Engagées au 5e : la ligne `encercle`, sans ligne de Surnombre ; au jet aussi', () => {
    const { cible, adversaires } = autour(regle('encercle-seuil', CAT_5E));
    const combattants = [cible, ...adversaires];
    expect(superiorite(CAT_5E, PLAINE, combattants, adversaires[0], cible)).toEqual(ENCERCLE(CAT_5E));
    const rng = battleRng();
    poserBattleRng({ ...desEnSuite([1, 99], { borne: true, ensuite: 1 }), graine: () => 0 });
    try {
      const { res } = resolveAttack(etat(CAT_5E, combattants, PLAINE), adversaires[0], cible, EPEE, jeterLeD100)!;
      const detail = res.attackerDetail!;
      expect([...(detail.mods ?? []), ...(detail.modsDR ?? []), ...(detail.sources ?? [])].filter((l) => l.ref?.id === SUPERIORITE)).toEqual(ENCERCLE(CAT_5E));
    } finally { poserBattleRng(rng); }
  });

  it('deux unités en couloir (espace clos) : Encerclé ; deux en plaine : le Surnombre seul', () => {
    const cat = avecPorteurs({ regles: { 'encercle-seuil': 3, 'encercle-seuil-espace-clos': 2 }, coeur: '5e' });
    const { cible, adversaires } = autour(2);
    const combattants = [cible, ...adversaires];
    expect(superiorite(cat, COULOIR, combattants, adversaires[0], cible)).toEqual(ENCERCLE(cat));
    expect(superiorite(cat, PLAINE, combattants, adversaires[0], cible)).toEqual(SURNOMBRE(cat));
  });

  it('un cavalier et sa monture comptent pour une unité (arbitrage #4202)', () => {
    const n = regle('encercle-seuil', CAT_5E) - 1;
    const { cible, adversaires } = autour(n);
    const [x, y] = voisines(2, 1)[n];
    const cavalier = etre('heros', x, y);
    const monture = etre('heros', x, y, { riderId: cavalier.id });
    setEngaged(cible, cavalier);
    setEngaged(cible, monture);
    const seuls = superiorite(CAT_5E, PLAINE, [cible, ...adversaires], adversaires[0], cible);
    expect(seuls, 'un cran sous le seuil : pas d’Encerclé').not.toEqual(ENCERCLE(CAT_5E));
    expect(superiorite(CAT_5E, PLAINE, [cible, ...adversaires.slice(0, -1), cavalier, monture], adversaires[0], cible), 'le couple remplace une unité').toEqual(seuls);
    expect(superiorite(CAT_5E, PLAINE, [cible, ...adversaires, cavalier, monture], adversaires[0], cible), 'le couple complète le seuil').toEqual(ENCERCLE(CAT_5E));
  });

  it('au 4e, même situation à trois : aucune ligne `encercle`, le Surnombre du LDB (LDB 14 l.110)', () => {
    const { cible, adversaires } = autour(3);
    expect(superiorite(CAT_4E, PLAINE, [cible, ...adversaires], adversaires[0], cible)).toEqual([ligneDeRegle(SUPERIORITE, 'trois-contre-un', undefined, CAT_4E)]);
  });
});

describe('l’Encerclé au Désengagement : « you cannot Disengage at all », la Fuite ouverte (CRB 035 l.49, l.55)', () => {
  let banc: Banc;
  const vif = (c: Combatant): Combatant => reluDans(banc.getState, c);
  /** Le combat de fixture sous `cat`, réduit aux combattants déclarés, au Turn du premier héros, en (10, 10). */
  function combat(cat: Catalogue, heros: Combatant[], ennemis: Combatant[]): void {
    banc = ouvrirLeBanc({ catalogue: cat });
    banc.getState().ensemencerLeTirage(3);
    combatReduit(banc, testScene(), heros, 0);
    const b = banc.getState().battle!;
    const order = [...heros, ...ennemis].map((c) => c.id);
    banc.setState({ battle: { ...b, combatants: [...b.combatants.filter((c) => c.kind === 'heros'), ...ennemis], order, baseOrder: order, turn: 0, bandes: {}, action: null, acted: false, movementUsed: 0 } });
  }
  /** L'acteur `H` en (10, 10) Engagé avec `n` adversaires posés autour de lui. */
  function encercle(cat: Catalogue, n: number, H: Combatant = etre('heros', 10, 10), allies: Combatant[] = []): { H: Combatant; E: Combatant[] } {
    const E = voisines(10, 10).slice(0, n).map(([x, y]) => etre('ennemi', x, y));
    combat(cat, [H, ...allies], E);
    for (const e of E) setEngaged(vif(H), vif(e));
    return { H, E };
  }
  const offre = (c: Combatant) => {
    const s = banc.getState();
    return offresDeLActif({ scene: s.scene, active: vif(c), battle: s.battle!, netMode: s.net.mode, gameTime: s.gameTime, state: s }).find((o) => o.actionId === 'desengagement');
  };
  const menu = () => {
    const p = banc.getState().pendingDisengage;
    return p && { canSacrifice: p.canSacrifice, refusEsquive: p.refusEsquive, canFuir: p.canFuir };
  };

  it('trois adversaires au 5e : l’Avantage (Momentum) et l’Esquive/Acrobaties refusés par l’Encerclé, la Fuite offerte', () => {
    const { H } = encercle(CAT_5E, regle('encercle-seuil', CAT_5E));
    poserLElan(vif(H), 1);
    expect(offre(H)?.gate.ok, 'l’offre reste ouverte par la Fuite').toBe(true);
    banc.getState().rompreLEngagement();
    expect(menu()).toEqual({ canSacrifice: false, refusEsquive: { motif: 'encercle' }, canFuir: true });
  });

  it('la retraite couverte du Drilled est refusée à l’Encerclé (CRB 021 l.228)', () => {
    const D = etre('heros', 10, 12, { talents: [{ talentId: ID_DRILL, times: 1 }] });
    const { H, E } = encercle(CAT_5E, regle('encercle-seuil', CAT_5E), undefined, [D]);
    for (const e of E) setEngaged(vif(D), vif(e));
    banc.getState().rompreLEngagement();
    expect([menu(), vif(H).engagedWith?.length]).toEqual([{ canSacrifice: false, refusEsquive: { motif: 'encercle' }, canFuir: true }, E.length]);
  });

  it('le refus vient de l’Encerclé : seuil relevé d’un cran, le Drilled couvre tous ses adversaires, Avantage et Esquive rouverts ; au seuil, tout fermé', () => {
    const seuil = regle('encercle-seuil', CAT_5E);
    const releve = avecPorteurs({ regles: { 'encercle-seuil': seuil + 1 }, coeur: '5e' });
    for (const [cat, ouvert] of [[releve, true], [CAT_5E, false]] as const) {
      const D = etre('heros', 12, 12, { talents: [{ talentId: ID_DRILL, times: 1 }] });
      const { H, E } = encercle(cat, seuil, undefined, [D]);
      for (const e of E) setEngaged(vif(D), vif(e));
      poserLElan(vif(H), 1);
      const s = banc.getState();
      const ctx = { active: vif(H), battle: s.battle!, scene: s.scene };
      expect({ voie: voieDeDepartLibre(ctx, cat), couverts: adversairesCouverts(ctx, cat).length, avantage: voieDAvantage(ctx, cat), esquive: refusDEsquiveDeDesengagement(ctx, cat) }, ouvert ? 'seuil relevé' : 'seuil atteint')
        .toEqual(ouvert
          ? { voie: 'retraite-couverte', couverts: E.length, avantage: 'momentum', esquive: null }
          : { voie: null, couverts: 0, avantage: null, esquive: { motif: 'encercle' } });
    }
  });

  it.each([['un Ogre (Grand)', { size: 'grande' as const }], ['une Nuée', { swarm: true }]])('%s encerclé par trois humains garde son départ libre (CRB 115 l.238, l.308)', (_, over) => {
    const { H } = encercle(CAT_5E, regle('encercle-seuil', CAT_5E), etre('heros', 10, 10, over));
    banc.getState().rompreLEngagement();
    expect([banc.getState().pendingDisengage, vif(H).engagedWith ?? []]).toEqual([null, []]);
  });

  it('au 4e, même situation à trois : ni refus d’Esquive ni d’Avantage', () => {
    const { H } = encercle(CAT_4E, 3);
    poserLElan(vif(H), 1);
    banc.getState().rompreLEngagement();
    expect(menu()).toMatchObject({ canSacrifice: true, refusEsquive: undefined, canFuir: true });
  });
});
