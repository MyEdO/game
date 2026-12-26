/** Les gestes que l'IA note et joue, par le tour réel (`runEnemyAI`) : chaque offre ouverte de la barre concourt avec la
 *  décision (`gesteVoulu`). #5042 */
import { beforeEach, describe, expect, it } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items';
import { testScene } from '../scenes/test-fixture';
import type { Combatant, Weapon } from '../engine/types';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { COND, poserLEtat, stacks } from '../engine/conditions';
import { setEngaged } from '../engine/engagement';
import { echelleDe } from '../geometry/grid';
import { distanceEntre } from '../engine/grid';
import { spawnEnemy } from './monde/spawn';
import { buildAiInput, runEnemyAI } from './combatFlow';
import { offresDeLActif } from './actionRegistry';
import { decisionNotee } from './monde/ai';
import { CLASSEMENT, gesteVoulu } from './gestesDeLIA';
import { mountUp } from './mount';
import { deDeCombat } from './ouvertureDuTour.testkit';
import { sourceDeLaGraine } from './rollSeam';
import type { ActionId } from '../data';
import { collectionDuCatalogue } from '../data/schemas/catalogue/catalogue';

const EPEE = { uid: 'epee', label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [], hands: 1, hand: 'main' } as unknown as Weapon;
const BATON = { uid: 'baton', label: 'Bâton', type: 'melee', damage: { plusBF: false, flat: 1 }, qualities: [], hands: 1, hand: 'main' } as unknown as Weapon;
const POTION = 'potion-de-test';
const RAYON = 'rayon-de-test';
const CAT = catalogueAvec({
  'trappings.json': [{
    id: POTION, type: 'trappings', accord: 'masculin', availability: null, price: null, label: 'Potion de test', categorie: 'trapping', subType: null, qualities: [], source: { book: 'livre-de-base', page: 1 },
    consumable: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'heal', amount: 4 }] } },
  } as never],
  'maneuvers.json': [{
    id: RAYON, type: 'maneuvers', label: 'Rayon de test', kind: 'regard', activation: 'action', coutEnAvantage: 0, stat: 'capacite-de-tir', defense: 'init', ciblage: 'distance', modeDAvantage: 'fixe',
    effects: [{ trigger: 'onHit', on: 'victime', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'wounds', amount: 30, ignoreTB: true, ignoreAP: true }] } } }], source: { book: 'livre-de-base', page: 341 }, rendu: { id: 'regard-petrifiant' },
  } as never],
  'traits.json': [{ id: RAYON, type: 'traits', label: 'Rayon de test', source: { book: 'livre-de-base', page: 341 }, grantsManeuvers: [{ id: RAYON }] } as never],
});
const ICI = { x: 10, y: 10 };
/** L'adversaire que l'Intimidation n'atteint plus. */
const DEJA_CRAINTIF: Partial<Combatant> = { psychState: [{ type: 'peur', sourceId: 'soigneur', indice: 1 }] as never };

describe('Les gestes de l’IA (#5042)', () => {
  let banc: Banc;
  const cat: Catalogue = CAT;

  beforeEach(() => {
    banc = ouvrirLeBanc({ catalogue: cat });
  });

  const fiche = (id: string, kind: 'heros' | 'ennemi', x: number, aussi: Partial<Combatant> = {}, blessures?: number, ref = 'humain'): Combatant => {
    const c = Object.assign(spawnEnemy({ ref }, id, { x, y: ICI.y }, sourceDeLaGraine, undefined, cat), { kind, weapons: [EPEE], talents: [], pos: { x, y: ICI.y } }, aussi);
    if (blessures !== undefined) c.wounds.current = blessures;
    return c;
  };
  const soigneur = (aussi: Partial<Combatant> = {}): Combatant =>
    fiche('soigneur', 'ennemi', ICI.x, { weapons: [BATON], skills: [{ id: 'guerison', advances: 60 }] as never, ...aussi });
  const vif = (id: string): Combatant => banc.getState().battle!.combatants.find((c) => c.id === id)!;

  function bataille(...combatants: Combatant[]): void {
    const order = combatants.filter((c) => !c.mountable).map((c) => c.id);
    const scene = testScene();
    banc.setState({
      scene: { ...scene, entities: [], dimensions: { w: 24, h: 24 }, layers: [{ ...scene.layers[0], tiles: Array.from({ length: 576 }, () => 'herbe') }] } as never,
      party: [],
      battle: {
        combatants, order, baseOrder: [...order], turn: 0, round: 1, action: null, selectedSpellId: null,
        reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
      } as never,
    });
  }

  /** Le tour de `id` par l'IA, ses suites jouées tant qu'il tient la main. */
  function jouer(id: string): void {
    runEnemyAI(banc.getState, banc.setState, id);
    banc.jusquA((s) => !!s.battle && s.battle.order[s.battle.turn] !== id);
  }
  const aJoue = (action: string, id: string): boolean => banc.getState().battle!.log.some((l) => l.actorId === id && JSON.stringify(l).includes(`"${action}"`));

  it('toute action du registre a son classement', () => {
    expect(collectionDuCatalogue('actions', cat).filter((a) => !CLASSEMENT[a.id as ActionId]).map((a) => a.id)).toEqual([]);
  });

  it('au contact d’un allié à 3 Blessures sur 12, face à un adversaire que son bâton n’entame guère, il soigne', () => {
    const blesse = fiche('blesse', 'ennemi', ICI.x - 1, {}, 3);
    bataille(soigneur(), blesse, fiche('heros', 'heros', ICI.x + 1));
    setEngaged(vif('soigneur'), vif('heros'));
    deDeCombat(5);
    jouer('soigneur');
    expect(vif('blesse').wounds.current).toBeGreaterThan(3);
  });

  it('un allié tombé à 0 Blessure passe avant l’allié entamé : il rend sa force d’attaque', () => {
    const tombe = fiche('tombe', 'ennemi', ICI.x - 1, {}, 0);
    const entame = fiche('entame', 'ennemi', ICI.x, { pos: { x: ICI.x, y: ICI.y + 1 } }, 3);
    bataille(soigneur(), entame, tombe, fiche('heros', 'heros', ICI.x + 8));
    deDeCombat(5);
    jouer('soigneur');
    expect([vif('tombe').wounds.current > 0, vif('entame').wounds.current]).toEqual([true, 3]);
  });

  it('le blessé hors de contact mais à portée de Mouvement : il marche jusqu’à lui, puis le soigne', () => {
    const blesse = fiche('blesse', 'ennemi', ICI.x - 4, {}, 3);
    bataille(soigneur(), blesse, fiche('heros', 'heros', ICI.x + 11));
    deDeCombat(5);
    jouer('soigneur');
    expect(distanceEntre(echelleDe(banc.getState().scene), vif('soigneur').pos!, vif('blesse').pos!)).toBe(1);
    expect(vif('blesse').wounds.current).toBeGreaterThan(3);
  });

  it('sans blessé, le même soigneur frappe', () => {
    bataille(soigneur(), fiche('allie', 'ennemi', ICI.x - 1), fiche('heros', 'heros', ICI.x + 1, DEJA_CRAINTIF));
    setEngaged(vif('soigneur'), vif('heros'));
    deDeCombat(5);
    jouer('soigneur');
    expect(aJoue('soins', 'soigneur')).toBe(false);
    expect(banc.getState().pendingDefense?.attackerId, 'il frappe').toBe('soigneur');
  });

  function enSelle(brise: number, ecart: number): void {
    const cavalier = fiche('cavalier', 'ennemi', ICI.x, { skills: [{ id: 'chevaucher', spec: 'cheval', advances: 30 }] as never });
    const monture = fiche('monture', 'ennemi', ICI.x, { weapons: [], mountable: true, traits: [{ id: 'taille', arg: 'grande' }, { id: 'dresse-monture' }, { id: 'nerveux' }] as never }, undefined, 'destrier-cheval-de-guerre-lourd');
    bataille(cavalier, monture, fiche('heros', 'heros', ICI.x + ecart));
    mountUp(vif('cavalier'), vif('monture'), [], cat);
    poserLEtat(vif('monture'), COND.brise, brise, cat);
  }

  it('la monture Brisée au plus profond : il met pied à terre et combat, sans la calmer Round après Round (AA 09 l.63)', () => {
    enSelle(9, 2);
    deDeCombat(50);
    jouer('cavalier');
    expect(aJoue('calmer-la-monture', 'cavalier')).toBe(false);
    expect(vif('cavalier').mountId).toBeUndefined();
  });

  it('la monture Brisée d’un seul pion se calme', () => {
    enSelle(1, 8);
    deDeCombat(5);
    jouer('cavalier');
    expect(aJoue('calmer-la-monture', 'cavalier')).toBe(true);
    expect(stacks(vif('monture'), COND.brise, cat)).toBe(0);
  });

  it('un geste ne se rejoue pas dans le tour, refusé ou non, et le tour frappe encore', () => {
    bataille(soigneur(), fiche('blesse', 'ennemi', ICI.x - 1, {}, 3), fiche('heros', 'heros', ICI.x + 1, DEJA_CRAINTIF));
    setEngaged(vif('soigneur'), vif('heros'));
    // Le geste refusé au jeu, l'offre encore ouverte.
    const vrai = banc.getState().cliquerLaCase;
    const sourd: typeof vrai = (pos, id, opts) => { if (id !== 'blesse') vrai(pos, id, opts); };
    banc.setState({ cliquerLaCase: sourd });
    deDeCombat(5);
    jouer('soigneur');
    expect(vif('blesse').wounds.current).toBe(3);
    expect(banc.getState().pendingDefense?.attackerId, 'il frappe').toBe('soigneur');
  });

  it('la manœuvre à distance qui vaut plus que l’approche se joue à sa place', () => {
    bataille(fiche('basilic', 'ennemi', ICI.x, { traits: [{ id: RAYON }] as never }), fiche('heros', 'heros', ICI.x + 4));
    deDeCombat(5);
    jouer('basilic');
    expect(banc.getState().battle!.tourEnCours?.gestesJoues, 'le Rayon, sur le héros').toEqual([JSON.stringify(['armerLAttaque', RAYON, 'heros'])]);
    expect(vif('basilic').pos).toMatchObject(ICI);
  });

  it.each([['dresser', 'emprise-sur-les-animaux'], ['emprise-sur-les-animaux', 'dresser']])('face au chien que son bâton n’entame guère, il choisit %s quand %s est fermé (LDB 09 l.204, l.217-219)', (action, ferme) => {
    const { characteristics } = fiche('modele', 'heros', ICI.x);
    bataille(soigneur({ skills: action === 'dresser' ? [{ id: 'dressage', spec: 'chien', advances: 60 }] as never : [], influencesDeRencontre: { [ferme]: 'sansIncidence', charmer: 'sansIncidence' } }),
      fiche('chien', 'heros', ICI.x + 1, { characteristics: { ...characteristics, 'capacite-de-combat': 70, force: 70, endurance: 60, 'force-mentale': 10 }, aiControlled: true }, undefined, 'chien'));
    setEngaged(vif('soigneur'), vif('chien'));
    deDeCombat(5);
    jouer('soigneur');
    expect(banc.getState().battle!.tourEnCours?.gestesJoues).toEqual([JSON.stringify(['tenterDIntimider', action, 'chien', null])]);
  });

  it('un geste gratuit refusé ne perd pas le tour : il frappe', () => {
    const buveur = fiche('buveur', 'ennemi', ICI.x, {}, 3);
    buveur.items = [{ ...itemFromTrappingById(POTION, idsDeTest, undefined, undefined, cat)!, uid: 'potion' }];
    bataille(buveur, fiche('heros', 'heros', ICI.x + 1, { psychState: [{ type: 'peur', sourceId: 'buveur', indice: 1 }] as never }));
    setEngaged(vif('buveur'), vif('heros'));
    let refus = 0;
    banc.setState({ utiliserLObjet: () => { refus++; } });
    deDeCombat(5);
    jouer('buveur');
    expect([refus, banc.getState().pendingDefense?.attackerId]).toEqual([1, 'buveur']);
  });

  it('en Frénésie, il ne soigne pas : l’attaque lui est imposée (LDB 21 l.33)', () => {
    bataille(soigneur({ psychState: [{ type: 'frenesie' }] as never }), fiche('blesse', 'ennemi', ICI.x - 1, {}, 3), fiche('heros', 'heros', ICI.x + 1));
    setEngaged(vif('soigneur'), vif('heros'));
    deDeCombat(5);
    jouer('soigneur');
    expect(vif('blesse').wounds.current).toBe(3);
  });

  it('sous une Prière due, seul ce que la barre ouvre (LDB 40 l.74)', () => {
    bataille(soigneur({ activeEffects: [{ label: 'Prière due', bonus: 0, duration: { scale: 'rounds', left: 2 }, prayerForAction: true }] as never }),
      fiche('blesse', 'ennemi', ICI.x - 1, {}, 3), fiche('heros', 'heros', ICI.x + 8));
    deDeCombat(5);
    const s = banc.getState();
    expect(offresDeLActif({ active: vif('soigneur'), battle: s.battle!, scene: s.scene, netMode: s.net.mode, gameTime: s.gameTime, state: s }).find((o) => o.actionId === 'soins')?.gate.ok, 'prémisse : la barre ferme le soin').toBe(false);
    jouer('soigneur');
    expect(vif('blesse').wounds.current).toBe(3);
  });

  it('la décision ne change rien à l’état et ne tire aucun dé', () => {
    bataille(soigneur(), fiche('blesse', 'ennemi', ICI.x - 1, {}, 3), fiche('heros', 'heros', ICI.x + 1));
    const avant = structuredClone(banc.getState().battle);
    const moi = vif('soigneur');
    const input = buildAiInput(moi, banc.getState);
    const voulu = gesteVoulu({ get: banc.getState, moi, input, decision: decisionNotee(input) });
    expect(voulu?.actionId).toBe('soins');
    expect(banc.getState().battle).toEqual(avant);
  });
});
