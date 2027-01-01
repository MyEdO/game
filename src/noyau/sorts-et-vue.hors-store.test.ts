/**
 * Ce que les sorts changent à la vue : qui regarde (`regarde`), la lumière et les ténèbres d'une zone (`zone.lumiere`), la
 * lumière à rayon de formule (`light`), les feux du décor (`feuDuDecor`), le regard prêté (`regardDepuis`).
 * LDB 48 l.333-363 ; LDB 47 l.148-160 ; VDM 51 l.127-136 ; VDM 45 l.108 ; VDM 63 l.13-21 ; ISS 12 l.10-28 ; VDM 69 l.285-295
 */
import { describe, expect, it } from 'vitest';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { gameOpSchema } from '../data/schemas/grammaire/mecanique/declarationsRecursives';
import type { SpellData } from '../data';
import { effectiveChar } from '../engine/characteristics';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import type { Condition } from '../engine/flowCore';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { applyOps } from '../engine/ops';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { drFixe } from '../engine/tests.testkit';
import type { Combatant } from '../engine/types';
import type { Dir8 } from '../geometry/dir8';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { applyCast } from './combat/resolutionDuSort';
import { castCommitZone } from './combat/lancement';
import { castTargetBlock } from './combat/incantation';
import { castTargetSightBlocked } from './combat/deplacement';
import type { EtatDeJeu } from './etat';
import { faitsDuLieu } from './faitsDuLieu';
import { actorIn } from './monde/combatants';
import { type Scene, type SceneEntity } from './monde/scene';
import { eclairageDeLaCase } from './monde/vision';
import type { BattleZone } from './monde/zones';
import { chargerLaSave, exporterLaSauvegarde, lireSave, snapshotSave } from './persistance/save';
import { computeStateVisible, perceivedTiles, sceneLightField, sceneLightSources, yeuxDe } from './visionState';
import { PASSE } from './laissezPasser.testkit';
import { incantationPosee } from './incantation.testkit';
import { emptyScene } from './monde/sceneNeuve';

const SORT = 'sort-de-la-vue-de-fixture';
const FORCE: GameOp = { op: 'charMod', characteristic: 'force', mod: 30 };
const sort = (champs: object) => catalogueAvec({
  'spells.json': [{
    id: SORT, type: 'spells', label: 'Sort de la vue', famille: 'arcane', ecole: 'Magie des Arcanes', subType: null, cn: 0,
    range: { kind: 'distance', value: 40, unite: 'm' }, target: { kind: 'count', n: 1 }, duration: { kind: 'rounds', value: 3 }, desc: 'Sort de fixture.', source: { book: 'livre-de-base', page: 1 },
    ...champs,
  }],
} as never);
const feuille = (on: 'target' | 'caster', ...ops: GameOp[]) => ({ kind: 'effet', effet: { type: 'ops', on, ops } });

const bataille = (...combatants: Combatant[]): EtatDeJeu['battle'] => {
  const order = combatants.map((c) => c.id);
  return { combatants, order, baseOrder: order, turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null } as unknown as EtatDeJeu['battle'];
};
const corps = (id: string, x: number, champs: Partial<Combatant> = {}, camp: Combatant['camp'] = 'groupe', y = 5): Combatant =>
  combattantDeTest({ id, label: id, camp, pos: { x, y }, ...champs } as never);
/** Un mur du nord au sud, sur le bord ouest de la colonne `x`. */
const mur = (x: number): Scene['walls'] => Array.from({ length: 16 }, (_, y) => ({ x: x - 1, y, side: 'E' as const }));
const dehors = (champs: Partial<Scene> = {}): Scene => ({ ...emptyScene('scene-de-la-vue'), ambiance: 'exterieur', ...champs });
const lu = (banc: Banc, id: string): Combatant => actorIn(banc.getState(), id)!;
const decor = (id: string, props: string, x: number): SceneEntity => ({ id, kind: 'prop', pos: { x, y: 5 }, decor: { id: props } }) as SceneEntity;

function enCombat(etat: Partial<EtatDeJeu>, combattants: Combatant[], catalogue = catalogueDuProcessus()): Banc {
  const banc = ouvrirLeBanc({ catalogue });
  banc.setState({ mode: 'battle', scene: dehors(), gameTime: 12 * 60, lightLevel: 1, party: [], journal: [], battle: bataille(...combattants), ...etat });
  return banc;
}
const lancer = (banc: Banc, extras?: Parameters<typeof applyCast>[9]): void => {
  const spell = entreeDe('spells', SORT, banc.getState().catalogue)! as SpellData;
  applyCast(banc.getState, banc.setState, PASSE, lu(banc, 'mage'), [lu(banc, 'cible')], spell, { cast: true, roll: 30, target: 70, sl: drFixe(0), base: 40, isCritical: false, isFumble: false } as never, false, undefined, extras);
};
const poser = (banc: Banc, id: string, op: GameOp, casterId?: string): void => {
  const s = banc.getState();
  applyOps(lu(banc, id), [op], { idNeuf: idsDeTest, auteurId: null, catalogue: s.catalogue, label: 'sort', defaultDurationRounds: 5, source: { kind: 'sort', id: SORT, ...(casterId ? { lancer: { parId: casterId, dr: 0 } } : {}) } as never });
  banc.setState({ battle: { ...s.battle! } });
};
const eclairage = (banc: Banc, x: number, y = 5) => eclairageDeLaCase({ x, y }, sceneLightField(banc.getState()).light, null, banc.getState().catalogue);

describe('la Condition `regarde`', () => {
  const VERS: Condition = { kind: 'regarde', vers: 'caster' };
  /** Le sort à `affects` touche-t-il la cible, posée à l'est du mage au cap `cap` ? */
  function touche(affects: Condition, cap: Dir8, scene = dehors(), champs: Partial<Combatant> = {}): boolean {
    const banc = enCombat({ scene, facing: { cible: cap } }, [corps('mage', 5), corps('cible', 8, champs, 'ennemis')],
      sort({ target: { kind: 'area', span: 'radius', metres: 20, affects }, effects: feuille('target', FORCE) }));
    const force = () => effectiveChar(lu(banc, 'cible'), 'force', banc.getState().catalogue);
    const avant = force();
    banc.setState({
      battle: { ...banc.getState().battle!, action: 'incantation', selectedSpellId: SORT },
      ...incantationPosee({ casterId: 'mage', targetId: 'mage', spellId: SORT, missile: false, zone: { center: null, placing: true }, result: { cast: true, roll: 11, target: 80, sl: drFixe(4), isCritical: false, isFumble: false } } as never),
    });
    castCommitZone(banc.getState, banc.setState, { x: 7, y: 5 });
    return force() === avant + 30;
  }
  it('tient de face, tombe de dos, derrière un mur, et vers qui n’est pas aperçu', () => {
    expect([touche(VERS, 'O'), touche(VERS, 'E'), touche(VERS, 'O', dehors({ walls: mur(7) }))]).toEqual([true, false, false]);
  });
  it('un Talent exempte qui regarde', () => {
    const sauf: Condition = { kind: 'all', of: [VERS, { kind: 'not', of: { kind: 'has', who: 'target', what: 'talent', ref: { id: 'vision-nocturne' } } }] };
    expect([touche(sauf, 'O'), touche(sauf, 'O', dehors(), { talents: [{ talentId: 'vision-nocturne', times: 1 }] as never })]).toEqual([true, false]);
  });
  it('ne regarde pas vers un lanceur invisible, ni vers un point dans son dos', () => {
    const banc = enCombat({ facing: { cible: 'O' } }, [corps('mage', 5), corps('cible', 8, {}, 'ennemis')]);
    const regarde = (point?: { x: number; y: number }) => {
      const faits = faitsDuLieu(banc.getState).duCorps(lu(banc, 'cible'), { lanceur: lu(banc, 'mage'), point });
      return [faits.regarde({ vers: 'caster' }), faits.regarde({ vers: 'point' })];
    };
    expect([regarde({ x: 6, y: 5 }), regarde({ x: 12, y: 5 }), regarde()]).toEqual([[true, true], [true, false], [true, false]]);
    poser(banc, 'mage', { op: 'inapercu', forme: 'invisible' });
    expect(regarde({ x: 6, y: 5 })).toEqual([false, true]);
  });
});

describe('`zone.lumiere`', () => {
  const zoneDe = (lumiere: BattleZone['lumiere'] | object) => sort({
    target: { kind: 'area', span: 'radius', metres: 4 }, effects: feuille('caster', { op: 'zone', shape: 'disc', lumiere } as GameOp),
  });
  it('éclaire de son centre, sans porteur, le rayon résolu sur le lanceur', () => {
    const banc = enCombat({ lightLevel: 0 }, [corps('mage', 2), corps('cible', 3, {}, 'ennemis')], zoneDe({ radiusM: { bonusOf: 'force-mentale' }, tone: { id: 'chandelle' } }));
    expect(eclairage(banc, 12)).toBe('noir');
    lancer(banc, { pose: { centre: { x: 12, y: 5 }, cases: [{ x: 12, y: 5 }] } } as never);
    const rayon = Math.floor(lu(banc, 'mage').characteristics['force-mentale'] / 10);
    expect(banc.getState().battle!.zones![0].lumiere).toEqual({ centre: { x: 12, y: 5 }, radiusM: rayon, tone: 'chandelle' });
    expect(sceneLightSources(banc.getState())).toMatchObject([{ pos: { x: 12, y: 5 }, tone: 'chandelle' }]);
    expect([eclairage(banc, 12), eclairage(banc, 12 + rayon + 1)]).toEqual(['plein', 'noir']);
    banc.setState({ battle: { ...banc.getState().battle!, zones: [] } });
    expect(eclairage(banc, 12)).toBe('noir');
  });
  const LANTERNE = { activeEffects: [{ label: 'lanterne', bonus: 0, duration: { scale: 'permanent' }, light: { radiusM: 20 } }] } as unknown as Partial<Combatant>;
  const TENEBRES: Partial<BattleZone> = { label: 'Ténèbres', duration: { scale: 'rounds', left: 3 }, lumiere: 'tenebres' };
  it('des ténèbres noircissent leurs cases, au grand jour et sous une lanterne, sauf pour qui voit dans le noir', () => {
    const cases = [7, 8, 9].map((x) => ({ x, y: 5 }));
    for (const lightLevel of [0, 1]) {
      const banc = enCombat({ lightLevel }, [corps('h', 6, LANTERNE), corps('nyctalope', 5, { traits: [{ id: 'infravision' }] } as never), corps('e', 8, {}, 'ennemis')]);
      const vues = (id: string) => ['8,5,0', '10,5,0'].map((k) => perceivedTiles(banc.getState(), lu(banc, id)).has(k));
      expect([eclairage(banc, 8), vues('h')]).toEqual(['plein', [true, true]]);
      banc.setState({ battle: { ...banc.getState().battle!, zones: [{ ...TENEBRES, tiles: cases } as BattleZone] } });
      expect([eclairage(banc, 8), eclairage(banc, 10), vues('h'), vues('nyctalope')], `ambiant ${lightLevel}`).toEqual(['noir', 'plein', [false, true], [true, true]]);
      expect(sceneLightField(banc.getState()).light.at(8, 5)).toBe(0);
    }
  });
  it('au déplacement libre, elles noircissent leur disque', () => {
    const banc = enCombat({ scene: dehors({ deplacement: 'libre' }) }, [corps('h', 6)]);
    const voit = (x: number) => perceivedTiles(banc.getState(), lu(banc, 'h')).has(`${x},5,0`);
    expect([voit(11), voit(13)]).toEqual([true, true]);
    banc.setState({ battle: { ...banc.getState().battle!, zones: [{ ...TENEBRES, tiles: [{ x: 10, y: 5, forme: { kind: 'disque', rayon: 2 } }] } as BattleZone] } });
    expect([eclairage(banc, 11), eclairage(banc, 13)]).toEqual(['noir', 'plein']);
    expect([voit(11), voit(13)]).toEqual([false, true]);
  });
});

describe('`light` au rayon de formule', () => {
  it('se résout à la pose, un passif le porte en nombre', () => {
    const banc = enCombat({ lightLevel: 0 }, [corps('c', 5)]);
    poser(banc, 'c', { op: 'light', radiusM: { charOf: 'force-mentale' } } as GameOp);
    const fm = lu(banc, 'c').characteristics['force-mentale'];
    lu(banc, 'c').characteristics = { ...lu(banc, 'c').characteristics, 'force-mentale': 1 };
    expect(lu(banc, 'c').activeEffects?.map((e) => e.light)).toEqual([{ radiusM: fm }]);
    expect(gameOpSchema.safeParse({ op: 'tantQue', when: { kind: 'pleinAir' }, passive: [{ op: 'light', radiusM: { charOf: 'force-mentale' } }] }).success).toBe(false);
  });
});

describe('op `feuDuDecor`', () => {
  const FEU = decor('feu', 'feu-camp', 10), LANTERNE = decor('lampadaire', 'lampadaire', 12);
  const gestes = (geste: 'allumer' | 'eteindre', max?: number) => sort({
    target: { kind: 'area', span: 'radius', metres: 10 }, effects: feuille('caster', { op: 'feuDuDecor', geste, ...(max ? { max } : {}) }),
  });
  const POSE = { pose: { centre: { x: 11, y: 5 }, cases: [9, 10, 11, 12].map((x) => ({ x, y: 5 })) } } as never;
  const ouvrir = (entities: SceneEntity[], cat = gestes('eteindre')) => enCombat({ lightLevel: 0, scene: dehors({ entities }) }, [corps('mage', 2), corps('cible', 3, {}, 'ennemis')], cat);
  it('éteindre un feu de camp change la vue et survit à la sauvegarde ; il se rallume', () => {
    const banc = ouvrir([FEU]);
    const vu = () => [eclairage(banc, 10), computeStateVisible(banc.getState()).has('10,5,0')];
    expect(vu()).toEqual(['plein', true]);
    lancer(banc, POSE);
    expect(vu()).toEqual(['noir', false]);
    const cat = banc.getState().catalogue;
    const relue = lireSave(exporterLaSauvegarde(snapshotSave(banc.getState(), '2026-12-25T00:00:00Z')), null, cat);
    if (typeof relue === 'string') throw new Error(relue);
    const { etat } = chargerLaSave(relue, cat);
    expect(sceneLightSources({ ...banc.getState(), scene: etat.scene!, battle: null, party: [] })).toEqual([]);
    const rallume = ouvrir([FEU], gestes('allumer'));
    rallume.setState({ scene: banc.getState().scene });
    lancer(rallume, POSE);
    expect(eclairage(rallume, 10)).toBe('plein');
  });
  it('dit au journal les feux qui ont changé, et rien quand aucun ne change', () => {
    const banc = ouvrir([FEU, decor('petit', 'brasero', 9), LANTERNE]);
    const dits = () => banc.getState().battle!.log.flatMap(({ entree: e }) => (e.sorte === 'narration' && e.nombre !== undefined ? [[e.texte, e.nombre]] : []));
    lancer(banc, POSE);
    expect(dits()).toEqual([['Feux éteints', 2]]);
    lancer(banc, POSE);
    expect(dits()).toEqual([['Feux éteints', 2]]);
  });
  it('la lanterne close reste allumée, comme le feu hors des cases ou plus fort que `max`', () => {
    const restent = (entities: SceneEntity[], cat?: ReturnType<typeof gestes>) => { const banc = ouvrir(entities, cat); lancer(banc, POSE); return sceneLightSources(banc.getState()).map((s) => s.srcId); };
    expect(restent([FEU, LANTERNE, decor('loin', 'feu-camp', 15)])).toEqual(['lampadaire', 'loin']);
    expect(restent([FEU, decor('petit', 'brasero', 9)], gestes('eteindre', 8))).toEqual(['feu']);
  });
});

describe('op `regardDepuis`', () => {
  /** `h` est muré à l'ouest ; `œil`, à l'est du mur, voit `e`. */
  const scene = dehors({ walls: mur(6) });
  const vues = (banc: Banc) => ['3,5,0', '9,5,0'].map((k) => perceivedTiles(banc.getState(), lu(banc, 'h')).has(k));
  const ouvrir = (oeil: Partial<Combatant> = {}) => enCombat({ scene }, [corps('h', 4), corps('oeil', 8, oeil, 'ennemis'), corps('e', 10, {}, 'ennemis')]);
  it('voit par les yeux du lanceur, et vise un sort par eux, sans s’y tenir', () => {
    const banc = ouvrir();
    const FLECHE = entreeDe('spells', 'carreau', banc.getState().catalogue)! as SpellData;
    expect([vues(banc), castTargetSightBlocked(banc.getState, lu(banc, 'h'), lu(banc, 'e')), computeStateVisible(banc.getState()).has('9,5,0')]).toEqual([[true, false], true, false]);
    poser(banc, 'h', { op: 'regardDepuis', corps: 'lanceur' }, 'oeil');
    expect([vues(banc), castTargetSightBlocked(banc.getState, lu(banc, 'h'), lu(banc, 'e')), computeStateVisible(banc.getState()).has('9,5,0')]).toEqual([[true, true], false, true]);
    expect(castTargetBlock(banc.getState, lu(banc, 'h'), FLECHE, lu(banc, 'e'))?.reason).not.toBe('los');
    lu(banc, 'oeil').dead = true;
    expect(vues(banc)).toEqual([true, false]);
  });
  it('sous un `tantQue`, prête ses yeux tant que la Condition est tenue', () => {
    const banc = ouvrir();
    poser(banc, 'h', { op: 'tantQue', when: { kind: 'compare', subject: { who: 'target', etat: 'sonne' }, op: '>=', value: 1 }, passive: [{ op: 'regardDepuis', corps: 'lanceur' }] } as unknown as GameOp, 'oeil');
    const sonner = (value: number) => { Object.assign(lu(banc, 'h'), { conditions: value ? [{ id: 'sonne', value }] : [] }); banc.setState({ battle: { ...banc.getState().battle! } }); return vues(banc); };
    expect([sonner(0), sonner(1), sonner(0)]).toEqual([[true, false], [true, true], [true, false]]);
  });
  it('`exclusif` ferme ses propres yeux, tant que le corps prêté est là', () => {
    const banc = ouvrir({ summon: { byId: 'h', spellId: SORT } });
    poser(banc, 'h', { op: 'regardDepuis', corps: 'invocation', exclusif: true }, 'h');
    expect(yeuxDe(banc.getState(), lu(banc, 'h'), banc.getState().catalogue).map((c) => c.id)).toEqual(['oeil']);
    expect(vues(banc)).toEqual([false, true]);
    lu(banc, 'oeil').summon = { byId: 'h', spellId: 'autre' };
    expect(vues(banc)).toEqual([true, false]);
  });
});
