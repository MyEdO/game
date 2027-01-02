import { describe, it, expect, beforeEach } from 'vitest';
import { porteEnJeu, porteMasquee, type Scene, type WallSeg } from './monde/scene';
import { porteTentee, setDoorRevealed, setDoorTentee } from './monde/gestesDePorte';
import { buildScene, type WallSpec } from './mapSpec';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { evalCondition } from '../engine/conditionsDuFlux';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { brancherLeCatalogue } from '../engine/policy';
import { placeCombatant } from './monde/spawn';
import { testScene } from '../scenes/scene.testkit';
import { setDoorSchema } from '../data/schemas/defs-scenes/variantesDEffet';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { idDeTriggerDePorte, triggersDePortesSecretes } from './monde/decouvertePorteSecrete';
import { t } from '../i18n';
import { poserLeGroupe } from './marcheDuGroupe';
import { texteRedige } from '../hote/journal.testkit';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { draineEtapes } from './cascade.testkit';
import { testAvec, testOuvert } from './testDeScene.testkit';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

// DÉCOUVRIR une porte secrète à l'APPROCHE (#700) — `EDO 58 l.239`, `EDO 51 l.106`, `LDB 09 l.397`,
// `LDB 12 l.189` : zone de la face découvrable, en vue du groupe, une tentative par porte, hors combat.

/** 10×5 de plain-pied, cloison E de x=5 ; porte secrète E de (5,2), découvrable côté porteur (ouest). */
const PLAN = [
  '..........',
  '..........',
  '..........',
  '..........',
  '..........',
].join('\n');
const PORTE = { x: 5, y: 2, side: 'E', door: true, secret: { difficulty: 'complexe', face: 'porteuse' } } as const;

function plan(opts: { id?: string; face?: 'porteuse' | 'voisine' | 'les-deux'; lateral?: boolean } = {}): Scene {
  const cloison: WallSpec[] = [0, 1, 3, 4].map((y) => ({ x: 5, y, side: 'E' }));
  // Mur LATÉRAL : arête N de (2..5,1) — coupe la vue de la rangée y=0 vers la porte.
  const lateral: WallSpec[] = opts.lateral ? [2, 3, 4, 5].map((x) => ({ x, y: 1, side: 'N' })) : [];
  return buildScene({
    id: opts.id ?? 'cave', label: 'Cave', size: [10, 5], terrain: 'pierre', ambiance: 'interieur', levels: { z0: PLAN },
    walls: [...cloison, ...lateral, { ...PORTE, secret: { ...PORTE.secret, face: opts.face ?? 'porteuse' } }],
  });
}

const seg = (): WallSeg => banc.getState().scene!.walls!.find((w) => w.x === 5 && w.y === 2)!;
/** LDB 12 l.195 */
const heros = () => ['A', 'B'].map((label) => combattantDeTest({
  id: label.toLowerCase(), label, camp: 'groupe',
  skills: [{ id: 'perception', characteristic: 'initiative', advances: 5 }],
}));

/** Exploration sur `scene`, groupe en `pos`, lumière pleine (ou noire, sans lumière portée). */
function explorer(scene: Scene, pos: { x: number; y: number }, lightLevel = 1) {
  banc.setState({ party: heros() });
  banc.getState().lancerLaScene(scene);
  banc.setState({ partyPos: pos, lightLevel });
}
const marcher = (x: number, y: number) => poserLeGroupe(banc.getState, banc.setState, { x, y });

describe('porte secrète — découverte à l’approche', () => {
  it('entrer dans la zone de la face → Test de Perception avec l’enjeu de la partie, Soutien et marque avant le dé', () => {
    explorer(plan(), { x: 2, y: 2 });
    const catalogue = banc.getState().catalogue;
    const repli = catalogueDeTest({
      ...livreDe(catalogue),
      'stakes.json': catalogue['stakes.json'].filter((enjeu) => enjeu.id !== 'perception-detecter'),
    });
    brancherLeCatalogue(() => repli);
    try {
      marcher(3, 2); // hors zone (2 cases à 2 m : x 4..5)
      expect(testOuvert(banc.getState())).toBeNull();
      marcher(4, 2);
    } finally {
      brancherLeCatalogue(() => banc.getState().catalogue);
    }
    const pt = testOuvert(banc.getState())!;
    expect(pt.sujet?.skill?.id).toBe('perception');
    expect(pt.difficulty).toBe('complexe');
    expect(pt.contexte, 'la fouille d’un détail (LDB 67 l.7)').toBe('detailsPrecis');
    expect(pt.label).toBe(t('eff.porteSecreteTest'));
    expect(pt.support?.bonus).toBeGreaterThan(0); // LDB 12 l.189
    expect(pt.roll).toBeNull();
    expect(banc.getState().pendingCascade!.participants[0].stake).toHaveProperty('key', { dataset: 'flux', kind: 'perception-detecter' });
    expect(porteTentee(banc.getState().scene!, seg())).toBe(true);
  });

  it('les bésicles portées bonifient cette recherche de +20 (LDB 67 l.7)', () => {
    const cible = (equipped: boolean): number => {
      explorer(plan(), { x: 3, y: 2 });
      const items = [{ ...itemFromTrappingById('besicles', idsDeTest)!, equipped }];
      banc.setState({ party: heros().map((h) => ({ ...h, items })) });
      marcher(4, 2);
      return testOuvert(banc.getState())!.target;
    };
    expect(cible(true) - cible(false)).toBe(20);
  });

  it('réussite → porte révélée (`porteEnJeu`) et ligne de journal neutre', () => {
    explorer(plan(), { x: 3, y: 2 });
    marcher(4, 2);
    expect(testOuvert(banc.getState())?.sujet?.skill?.id).toBe('perception');
    banc.setState({ pendingCascade: testAvec(banc.getState(), { roll: 1, success: verdictFixe(true), sl: drFixe(3) }) });
    banc.getState().jetValider('cascade');
    expect(porteEnJeu(banc.getState().scene!, seg())).toBe(true);
    expect(banc.getState().journal.map((e) => texteRedige(e))).toContain(t('eff.porteSecreteTrouvee'));
  });

  it('échec → porte masquée ; ressortir et revenir ne relance rien (une tentative par porte)', () => {
    explorer(plan(), { x: 3, y: 2 });
    marcher(4, 2);
    expect(testOuvert(banc.getState())?.sujet?.skill?.id).toBe('perception');
    banc.setState({ pendingCascade: testAvec(banc.getState(), { roll: 99, success: verdictFixe(false), sl: drFixe(-3) }) });
    banc.getState().jetValider('cascade');
    expect(porteMasquee(banc.getState().scene!, seg())).toBe(true);
    expect(testOuvert(banc.getState())).toBeNull();
    marcher(3, 2);
    marcher(4, 2);
    expect(testOuvert(banc.getState())).toBeNull();
  });

  it('face opposée → rien ; la même approche lance le Test quand la face est `voisine`', () => {
    explorer(plan({ face: 'porteuse' }), { x: 8, y: 2 });
    marcher(7, 2);
    marcher(6, 2);
    expect(testOuvert(banc.getState())).toBeNull();
    expect(porteTentee(banc.getState().scene!, seg())).toBe(false);
    explorer(plan({ face: 'voisine' }), { x: 8, y: 2 });
    marcher(7, 2);
    marcher(6, 2);
    expect(testOuvert(banc.getState())?.sujet?.skill?.id).toBe('perception');
  });

  it('zone hors vue : le noir, ou un mur latéral → rien ; la même case vue lance le Test', () => {
    explorer(plan(), { x: 3, y: 2 }, 0);
    marcher(4, 2);
    expect(testOuvert(banc.getState())).toBeNull();
    expect(porteTentee(banc.getState().scene!, seg())).toBe(false);

    const repli = banc.getState().catalogue;
    banc.recomposer(catalogueDeTest({ ...livreDe(repli), regles: { ...repli.composition.regles, 'porte-secrete-rayon-m': 8 } }));
    brancherLeCatalogue(() => repli);
    try {
      explorer(plan({ lateral: true }), { x: 1, y: 0 });
      marcher(2, 0);
      expect(testOuvert(banc.getState())).toBeNull();
      explorer(plan(), { x: 1, y: 0 });
      marcher(2, 0);
      expect(testOuvert(banc.getState())?.sujet?.skill?.id).toBe('perception');
    } finally {
      brancherLeCatalogue(() => banc.getState().catalogue);
    }
  });

  it('entrée de scène DANS la zone, sans premier pas → pas de Test', () => {
    const s = plan();
    s.entities.push({ id: 'depart', kind: 'heroStart', pos: { x: 4, y: 2 } } as Scene['entities'][number]);
    banc.setState({ party: heros() });
    banc.getState().lancerLaScene(s);
    banc.setState({ lightLevel: 1 });
    expect(banc.getState().partyPos).toMatchObject({ x: 4, y: 2 });
    expect(testOuvert(banc.getState())).toBeNull();
    expect(porteTentee(banc.getState().scene!, seg())).toBe(false);
  });
});

describe('porte secrète — combat : aucune découverte', () => {
  it('un pas de combat dans la zone ne lance rien', () => {
    banc.setState({ party: [heros()[0]] });
    banc.getState().lancerLaScene(testScene());
    banc.getState().lancerLeCombat('enc-mutants');
    draineEtapes(banc.getState);
    banc.getState().fenetreValider('debutDuRound');
    banc.abandonner();
    const sc = plan();
    const b = banc.getState().battle!;
    const H = b.combatants.find((c) => c.camp === 'groupe')!;
    b.combatants.filter((c) => c.camp === 'ennemis').forEach((e) => (e.dead = true));
    H.engagedWith = [];
    placeCombatant(H, sc, { x: 3, y: 2 });
    banc.setState({
      scene: sc, lightLevel: 1,
      battle: { ...b, turn: b.order.indexOf(H.id), action: null, movementUsed: 0, acted: false, movedPreAction: false, reachable: new Map(), preview: null },
    });
    banc.getState().cliquerLaCase({ x: 4, y: 2 }, undefined, { confirm: true });
    expect(banc.getState().battle!.combatants.find((c) => c.id === H.id)!.pos).toMatchObject({ x: 4, y: 2 });
    expect(testOuvert(banc.getState())).toBeNull();
    expect(porteTentee(banc.getState().scene!, seg())).toBe(false);
  });
});

describe('porte secrète — Triggers dérivés (pur)', () => {
  const tout = () => new Set(Array.from({ length: 50 }, (_, i) => `${i % 10},${Math.floor(i / 10)},0`));

  it('un Trigger par porte à découvrir, zone = face découvrable à ≤ 2 cases, étage de l’arête', () => {
    const cat = banc.getState().catalogue;
    expect(triggersDePortesSecretes(plan(), tout, cat).map((x) => x.rect)).toEqual([{ x: 4, y: 1, w: 2, h: 3, z: 0 }]);
    expect(triggersDePortesSecretes(plan({ face: 'voisine' }), tout, cat).map((x) => x.rect)).toEqual([{ x: 6, y: 1, w: 2, h: 3, z: 0 }]);
    expect(triggersDePortesSecretes(plan({ face: 'les-deux' }), tout, cat).map((x) => x.rect)).toEqual([{ x: 4, y: 1, w: 4, h: 3, z: 0 }]);
  });

  it('porte révélée ou tentée → plus de Trigger dérivé', () => {
    const cat = catalogueDeTest({});
    expect(triggersDePortesSecretes(setDoorRevealed(plan(), 5, 2, 'E', 0, true), tout, cat)).toEqual([]);
    expect(triggersDePortesSecretes(setDoorTentee(plan(), 5, 2, 'E', 0, true), tout, cat)).toEqual([]);
  });

  it('id stable SANS virgule pour une `scene.id` arbitraire ; sa garde de drapeau se lit en UN terme', () => {
    const id = idDeTriggerDePorte({ id: 'cave, nord !x' }, { x: 5, y: 2, side: 'E' });
    expect(id).not.toContain(',');
    expect(id).toBe(idDeTriggerDePorte({ id: 'cave, nord !x' }, { x: 5, y: 2, side: 'E' }));
    expect(evalCondition({ kind: 'flag', expr: `!__trigger_${id}` }, { flags: {} } as never)).toBe(true);
    expect(evalCondition({ kind: 'flag', expr: `!__trigger_${id}` }, { flags: { [`__trigger_${id}`]: true } } as never)).toBe(false);
    const cat = banc.getState().catalogue;
    expect(triggersDePortesSecretes(plan({ id: 'cave, nord' }), tout, cat)[0].id).toBe(idDeTriggerDePorte({ id: 'cave, nord' }, { x: 5, y: 2, side: 'E' }));
  });

  it('`setDoor` : `attempted` seul est un Effet valide ; aucun champ → refusé', () => {
    expect(setDoorSchema.safeParse({ type: 'setDoor', x: 0, y: 0, side: 'N', attempted: true }).success).toBe(true);
    expect(setDoorSchema.safeParse({ type: 'setDoor', x: 0, y: 0, side: 'N' }).success).toBe(false);
  });
});
