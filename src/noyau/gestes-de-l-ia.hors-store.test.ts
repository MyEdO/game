/** Les gestes que l'IA note et joue, par le tour réel (`runEnemyAI`) : chaque offre ouverte de la barre concourt avec la
 *  décision (`gesteVoulu`). #5042 */
import { soinTenu } from './soin.testkit';
import { PASSE } from './laissezPasser.testkit';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import { catalogueAvec, remplacerLesEntrees } from '../data/catalogueAvec.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { lacherLaTenue } from '../engine/items/lacher';
import { loadWeapon, unloadWeapon } from '../engine/items/munitions';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { unitesDuTrapping } from '../engine/items/inventaire';
import { testScene } from '../scenes/scene.testkit';
import { scenario as duelNaval } from '../scenes/test-scenarios/duel-naval';
import { donnerUnTourNeuf, ouvrirLeCombat } from './combatDeTest.testkit';
import { draineCascade } from './cascade.testkit';
import { drFixe } from '../engine/tests.testkit';
import { applyShipPostes, rechargeDuTour } from './monde/shipPostes';
import { objetDuNarratif } from './monde/resolveursDuNarratif';
import type { Combatant, Weapon } from '../engine/types';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { stacks } from '../engine/pionsDEtat';
import { poserLEtat, retirerLEtat } from '../engine/poseDesEtats';
import { setEngaged } from '../engine/engagement';
import { echelleDe } from '../geometry/grid';
import { distanceEntre } from '../engine/grid';
import { placeCombatant, spawnEnemy } from './monde/spawn';
import { applyCast } from './combat/resolutionDuSort';
import { runEnemyAI } from './combat/tourDeLIA';
import { buildAiInput } from './combat/vueIA';
import { setCadence } from '../engine/cadence';
import { offresDeLActif } from './verbesDeLaBarre';
import { consumeAiRanking, setAiTrace } from './monde/ai/candidats';
import { decisionNotee } from './monde/ai';
import { BANDAGES } from '../engine/healing';
import { CLASSEMENT, gesteVoulu, offresNotees } from './gestesDeLIA';
import { entiteDeLaLigne } from './combatLog';
import { mountUp } from './mount';
import { crochetDuSol, lacherAuSol } from './objetsAuSol';
import { opValue } from './monde/aiSpellValue';
import { spellOps } from '../engine/flowCore';
import { poserLElan } from '../engine/elan';
import { spendResolveForPsychImmunity } from '../engine/psychology';
import { vehicleCombatant } from '../engine/vehicle';
import { garanti } from '../lib/garanti';
import { deDeCombat } from './ouvertureDuTour.testkit';
import { sourceDeLaGraine } from './rollSeam';
import { campGain } from './combat/advantagePool';
import type { ActionId, EtatData } from '../data';
import { collectionDuCatalogue, composer, entreeDe } from '../data/schemas/catalogue/catalogue';
import { defenseEnCours } from './combat/oppositionDuCoup';
import { poserLesBlessures } from '../engine/characteristics';
import { poserLInventaire } from '../engine/items/pose';
import { COND } from '../engine/etatsNommes';

const EPEE = { uid: 'epee', label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [], hands: 1, hand: 'main' } as unknown as Weapon;
const BATON = { uid: 'baton', label: 'Bâton', type: 'melee', damage: { plusBF: false, flat: 1 }, qualities: [], hands: 1, hand: 'main' } as unknown as Weapon;
const POTION = 'potion-de-test';
const RAYON = 'rayon-de-test';
const BOND = 'bond-de-test';
const CAT = catalogueAvec({
  'trappings.json': [{
    id: POTION, type: 'trappings', accord: 'masculin', availability: null, price: null, label: 'Potion de test', categorie: 'trapping', subType: null, qualities: [], source: { book: 'livre-de-base', page: 1 },
    consumable: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'heal', amount: 4 }] } },
  } as never],
  'maneuvers.json': [{
    id: RAYON, type: 'maneuvers', label: 'Rayon de test', kind: 'regard', activation: 'action', coutEnAvantage: 0, stat: 'capacite-de-tir', defense: 'init', ciblage: 'distance', modeDAvantage: 'fixe',
    effects: [{ trigger: 'onHit', on: 'victime', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'wounds', amount: 30, ignoreTB: true, ignoreAP: true }] } } }], source: { book: 'livre-de-base', page: 341 }, rendu: { id: 'regard-petrifiant' },
  } as never, {
    id: BOND, type: 'maneuvers', label: 'Bond de test', kind: 'technique', activation: 'action', coutEnAvantage: 0, ciblage: 'soi', stakeForm: 'descripteur',
    effects: [{ trigger: 'onHit', on: 'soi', flow: { kind: 'effet', effet: { type: 'ops', on: 'caster', ops: [{ op: 'teleport', metres: 12 }] } } }], source: { book: 'livre-de-base', page: 341 }, rendu: null,
  } as never],
  'traits.json': [{ id: RAYON, type: 'traits', label: 'Rayon de test', source: { book: 'livre-de-base', page: 341 }, grantsManeuvers: [{ id: RAYON }] } as never,
    { id: BOND, type: 'traits', label: 'Bond de test', source: { book: 'livre-de-base', page: 341 }, grantsManeuvers: [{ id: BOND }] } as never],
});
const ICI = { x: 10, y: 10 };
/** L'adversaire que l'Intimidation n'atteint plus. */
const DEJA_CRAINTIF: Partial<Combatant> = { psychState: [{ type: 'peur', sourceId: 'soigneur', indice: 1 }] as never };
/** L'adversaire que le Charme et l'Intimidation n'atteignent guère. */
const IMPASSIBLE: Partial<Combatant> = { skills: [{ id: 'calme', advances: 70 }] as never };

describe('Les gestes de l’IA (#5042)', () => {
  let banc: Banc;
  const cat: Catalogue = CAT;

  beforeEach(() => {
    banc = ouvrirLeBanc({ catalogue: cat });
  });
  afterEach(() => setCadence('manuel'));

  const fiche = (id: string, camp: 'groupe' | 'ennemis', x: number, aussi: Partial<Combatant> = {}, blessures?: number, ref = 'humain'): Combatant => {
    const c = Object.assign(spawnEnemy({ ref }, id, { x, y: ICI.y }, sourceDeLaGraine, undefined, cat), { camp, weapons: [EPEE], talents: [], pos: { x, y: ICI.y } }, aussi);
    if (blessures !== undefined) poserLesBlessures(c, { ...c.wounds, current: blessures });
    return c;
  };
  const soigneur = (aussi: Partial<Combatant> = {}): Combatant =>
    fiche('soigneur', 'ennemis', ICI.x, { weapons: [BATON], skills: [{ id: 'guerison', advances: 60 }] as never, ...aussi });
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

  /** Le geste que l'IA joue avant ou à la place de la décision de `id`. */
  const voulu = (id: string) => {
    const moi = vif(id);
    const input = buildAiInput(moi, banc.getState);
    return gesteVoulu({ get: banc.getState, moi, input, decision: decisionNotee(input) })?.actionId;
  };

  it('toute action du registre a son classement', () => {
    expect(collectionDuCatalogue('actions', cat).filter((a) => !CLASSEMENT[a.id as ActionId]).map((a) => a.id)).toEqual([]);
  });

  it('au contact d’un allié à 3 Blessures sur 12, face à un adversaire que son bâton n’entame guère, il soigne', () => {
    const blesse = fiche('blesse', 'ennemis', ICI.x - 1, {}, 3);
    bataille(soigneur(), blesse, fiche('heros', 'groupe', ICI.x + 1));
    setEngaged(vif('soigneur'), vif('heros'));
    deDeCombat(5);
    jouer('soigneur');
    expect(vif('blesse').wounds.current).toBeGreaterThan(3);
  });

  it('un allié tombé à 0 Blessure passe avant l’allié entamé : il rend sa force d’attaque', () => {
    const tombe = fiche('tombe', 'ennemis', ICI.x - 1, {}, 0);
    const entame = fiche('entame', 'ennemis', ICI.x, { pos: { x: ICI.x, y: ICI.y + 1 } }, 3);
    bataille(soigneur(), entame, tombe, fiche('heros', 'groupe', ICI.x + 8));
    deDeCombat(5);
    jouer('soigneur');
    expect([vif('tombe').wounds.current > 0, vif('entame').wounds.current]).toEqual([true, 3]);
  });

  it('le blessé hors de contact mais à portée de Mouvement : il marche jusqu’à lui, puis le soigne', () => {
    const blesse = fiche('blesse', 'ennemis', ICI.x - 4, {}, 3);
    bataille(soigneur(), blesse, fiche('heros', 'groupe', ICI.x + 11));
    deDeCombat(5);
    jouer('soigneur');
    expect(distanceEntre(echelleDe(banc.getState().scene), vif('soigneur').pos!, vif('blesse').pos!)).toBe(1);
    expect(vif('blesse').wounds.current).toBeGreaterThan(3);
  });

  const unitesDe = (id: string): number => unitesDuTrapping([vif(id)], BANDAGES);
  const auxDoigtsSurs = (camp: 'groupe' | 'ennemis'): Combatant => {
    const c = soigneur({ skills: [], camp, aiControlled: true });
    c.characteristics.dexterite = 90;
    return c;
  };
  const saignant = (camp: 'groupe' | 'ennemis'): Combatant =>
    fiche('saignant', camp, ICI.x - 1, { conditions: [{ id: 'hemorragique', value: 3 }], items: [0, 1].map((n) => ({ ...itemFromTrappingById(BANDAGES, idsDeTest, undefined, undefined, cat)!, uid: `bandages-${n}` })) });

  it('sans Compétence ni Bandages, il panse l’allié avec les Bandages que celui-ci porte', () => {
    bataille(auxDoigtsSurs('ennemis'), saignant('ennemis'), fiche('heros', 'groupe', ICI.x + 11));
    deDeCombat(5);
    jouer('soigneur');
    expect(aJoue('soins', 'soigneur')).toBe(true);
    expect(soinTenu(banc.getState())).toBeNull();
    expect(unitesDe('saignant')).toBe(1);
  });

  it('les Bandages d’un héros que son joueur conduit ne sont pas à l’IA : elle n’ouvre pas le soin', () => {
    bataille(auxDoigtsSurs('groupe'), saignant('groupe'), fiche('adverse', 'ennemis', ICI.x + 11));
    deDeCombat(5);
    jouer('soigneur');
    expect(soinTenu(banc.getState())).toBeNull();
    expect(unitesDe('saignant')).toBe(2);
  });

  it('l’allié à peine égratigné, le même soigneur frappe', () => {
    bataille(soigneur({ weapons: [EPEE] }), fiche('allie', 'ennemis', ICI.x - 1), fiche('heros', 'groupe', ICI.x + 1, { ...DEJA_CRAINTIF, ...IMPASSIBLE }));
    poserLesBlessures(vif('allie'), { ...vif('allie').wounds, current: vif('allie').wounds.current - 1 });
    setEngaged(vif('soigneur'), vif('heros'));
    deDeCombat(5);
    jouer('soigneur');
    expect(aJoue('soins', 'soigneur')).toBe(false);
    expect(defenseEnCours(banc.getState())?.attackerId, 'il frappe').toBe('soigneur');
  });

  function enSelle(brise: number, ecart: number, aussi: Partial<Combatant> = {}): void {
    const cavalier = fiche('cavalier', 'ennemis', ICI.x, { skills: [{ id: 'chevaucher', spec: 'cheval', advances: 30 }] as never, ...aussi });
    const monture = fiche('monture', 'ennemis', ICI.x, { weapons: [], mountable: true, traits: [{ id: 'taille', arg: 'grande' }, { id: 'dresse-monture' }, { id: 'nerveux' }] as never }, undefined, 'destrier-cheval-de-guerre-lourd');
    bataille(cavalier, monture, fiche('heros', 'groupe', ICI.x + ecart));
    mountUp(vif('cavalier'), vif('monture'), [], cat);
    if (brise) poserLEtat(vif('monture'), COND.brise, brise, cat);
  }

  it('la monture Brisée au plus profond : il met pied à terre et combat, sans la calmer Round après Round (AA 67 l.48)', () => {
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

  const FRENETIQUE: Partial<Combatant> = { psychState: [{ type: 'frenesie' }] as never };
  const PROVOQUE: Partial<Combatant> = { activeEffects: [{ label: 'Provocation', bonus: 0, duration: { scale: 'rounds', left: 3 }, passive: [{ op: 'tourImpose', geste: 'attaquer', parmi: 'adversaires' }] }] as never };

  it.each([['en Frénésie', '4e', FRENETIQUE, 'frenesie'], ['en Frénésie', '5e', FRENETIQUE, 'frenesie'], ['provoqué', '4e', PROVOQUE, 'cibleImposee']] as const)('le cavalier %s au cœur %s charge en selle : mettre pied à terre ne lève pas ce qui l’y force (LDB 21 l.33)', (_cas, coeur, aussi, cause) => {
    banc.recomposer(composer(BIBLIOTHEQUE, { regles: {}, coeur }));
    enSelle(0, 6, aussi);
    expect(decisionNotee(buildAiInput(vif('cavalier'), banc.getState)).imposee, 'prémisse : la cause').toBe(cause);
    deDeCombat(50);
    jouer('cavalier');
    draineCascade(banc.getState);
    expect([vif('cavalier').mountId, aJoue('attaque', 'cavalier')]).toEqual(['monture', true]);
  });

  it('le cavalier en Frénésie au contact frappe et reste en selle : son Action prise n’est pas une impasse', () => {
    enSelle(0, 2, FRENETIQUE);
    deDeCombat(50);
    jouer('cavalier');
    draineCascade(banc.getState);
    expect([vif('cavalier').mountId, aJoue('attaque', 'cavalier')]).toEqual(['monture', true]);
  });

  it.each([['sans Frénésie, la fuite lui est imposée', {}, 'montureEmportee'], ['en Frénésie, il ne peut ni fuir ni charger', FRENETIQUE, undefined]] as const)('sur une monture Brisée qui l’emporte, %s : il met pied à terre (AA 67 l.48 ; LDB 21 l.33)', (_cas, aussi, cause) => {
    enSelle(9, 5, aussi);
    expect(decisionNotee(buildAiInput(vif('cavalier'), banc.getState)).imposee, 'prémisse : la cause').toBe(cause);
    deDeCombat(50);
    jouer('cavalier');
    expect(vif('cavalier').mountId).toBeUndefined();
  });

  it.each([['que son joueur mène, en cadence automatique', false, 3], ['que l’IA mène', true, 2]] as const)('le héros Brisé %s : sa Détermination (LDB 17 l.59-61)', (_cas, aiControlled, reste) => {
    setCadence('auto');
    bataille(fiche('brise', 'groupe', ICI.x, { resolve: 3, aiControlled, conditions: [{ id: COND.brise, value: 1 }] }), fiche('adverse', 'ennemis', ICI.x + 1));
    setEngaged(vif('brise'), vif('adverse'));
    deDeCombat(50);
    jouer('brise');
    expect(vif('brise').resolve).toBe(reste);
  });

  it.each([
    ['au bord de tomber, un des siens agit : il se défend', 1, 1, {}, true],
    ['au bord de tomber, seul : il frappe', 1, 1, undefined, false],
    ['au bord de tomber, le sien Inconscient : il frappe', 1, 1, { conditions: [{ id: COND.inconscient, value: 1 }] }, false],
    ['loin de tomber, un des siens agit : il frappe', 1, 12, {}, false],
    ['au bord de tomber mais loin de tout : il approche', 6, 1, {}, false],
  ] as const)('au bâton face à l’épée, %s (LDB 13 l.118)', (_cas, ecart, blessures, sien, garde) => {
    const heros = fiche('heros', 'groupe', ICI.x + ecart, { ...DEJA_CRAINTIF, ...IMPASSIBLE });
    bataille(fiche('soigneur', 'ennemis', ICI.x, { weapons: [BATON], skills: [] }, blessures), ...(sien ? [fiche('allie', 'ennemis', ICI.x + ecart + 1, sien as Partial<Combatant>)] : []), heros);
    if (ecart === 1) setEngaged(vif('soigneur'), vif('heros'));
    expect(voulu('soigneur') === 'defensive').toBe(garde);
  });

  it.each([['au bord de tomber', 1, true], ['loin de tomber', 12, false]] as const)('au cœur 5e, %s, un des siens agit : il prend la Défensive ou frappe (CRB 034 l.43)', (_cas, blessures, garde) => {
    banc.recomposer(composer(BIBLIOTHEQUE, { regles: {}, coeur: '5e' }));
    bataille(fiche('soigneur', 'ennemis', ICI.x, { weapons: [BATON], skills: [] }, blessures), fiche('allie', 'ennemis', ICI.x + 2), fiche('heros', 'groupe', ICI.x + 1, { ...DEJA_CRAINTIF, ...IMPASSIBLE }));
    setEngaged(vif('soigneur'), vif('heros'));
    expect(voulu('soigneur') === 'defensive').toBe(garde);
  });

  it('en selle, sa monture sans tour à elle n’est pas un des siens qui agit : aucune défensive (LDB 14 l.180)', () => {
    enSelle(0, 1);
    Object.assign(vif('cavalier'), { weapons: [BATON], wounds: { ...vif('cavalier').wounds, current: 1 } });
    Object.assign(vif('heros'), { psychState: [{ type: 'peur', sourceId: 'cavalier', indice: 1 }], ...IMPASSIBLE });
    setEngaged(vif('cavalier'), vif('heros'));
    expect(voulu('cavalier')).not.toBe('defensive');
  });

  it.each([['seul', false], ['un des siens avec lui', true]])('face à plus fort que lui, %s, le Charme ne vaut que l’Avantage gagné et ne remplace pas la frappe (LDB 09 l.108)', (_cas, accompagne) => {
    const { characteristics } = fiche('modele', 'groupe', ICI.x);
    bataille(fiche('charmeur', 'ennemis', ICI.x, { skills: [{ id: 'charme', advances: 60 }] as never }), ...(accompagne ? [fiche('allie', 'ennemis', ICI.x + 2)] : []),
      fiche('heros', 'groupe', ICI.x + 1, { characteristics: { ...characteristics, 'capacite-de-combat': 70, force: 80 } }));
    setEngaged(vif('charmeur'), vif('heros'));
    const s = banc.getState();
    expect(offresDeLActif({ active: vif('charmeur'), battle: s.battle!, scene: s.scene, netMode: s.net.mode, gameTime: s.gameTime, state: s }).find((o) => o.actionId === 'charmer')?.gate.ok, 'prémisse : la barre l’offre').toBe(true);
    expect(voulu('charmeur')).not.toBe('charmer');
  });

  it('au tir presque impossible, il vise (LDB 14 l.61)', () => {
    const { characteristics } = fiche('modele', 'groupe', ICI.x);
    const ARC = { uid: 'arc', label: 'Arc', type: 'distance', damage: { plusBF: false, flat: 9 }, range: 22, qualities: [], hands: 2, hand: 'main' } as unknown as Weapon;
    bataille(fiche('tireur', 'ennemis', ICI.x, { weapons: [ARC], characteristics: { ...characteristics, 'capacite-de-tir': 12 } }), fiche('heros', 'groupe', ICI.x + 11, { ...IMPASSIBLE, weapons: [], psychState: [{ type: 'peur', sourceId: 'tireur', indice: 1 }] as never }));
    deDeCombat(5);
    jouer('tireur');
    expect(aJoue('visee', 'tireur')).toBe(true);
  });

  it.each([['Brisée, il reste à pied', 1, false], ['calme, il l’enfourche', 0, true]] as const)('à côté d’une monture libre %s (LDB 16 l.52)', (_cas, brise, monte) => {
    const cavalier = fiche('cavalier', 'ennemis', ICI.x, { skills: [{ id: 'chevaucher', spec: 'cheval', advances: 30 }] as never });
    bataille(cavalier, fiche('monture', 'ennemis', ICI.x - 1, { weapons: [], mountable: true, traits: [{ id: 'taille', arg: 'grande' }, { id: 'dresse-monture' }] as never }, undefined, 'destrier-cheval-de-guerre-lourd'), fiche('heros', 'groupe', ICI.x + 11));
    if (brise) poserLEtat(vif('monture'), COND.brise, brise, cat);
    deDeCombat(50);
    jouer('cavalier');
    expect(vif('cavalier').mountId === 'monture').toBe(monte);
  });

  it.each([['à sa dernière Blessure, il l’asperge', 1, true], ['encore vaillante, il frappe', undefined, false]] as const)('la Créature marine hors de l’eau, %s (MDG 82 l.19 ; LDB 18 l.344)', (_cas, blessures, asperge) => {
    const porteur = fiche('porteur', 'ennemis', ICI.x);
    poserLInventaire(porteur, [{ ...itemFromTrappingById('outre-a-eau', idsDeTest, undefined, undefined, cat)!, uid: 'outre' }]);
    bataille(porteur, fiche('anguille', 'ennemis', ICI.x - 1, {}, blessures, 'anguille-macheprise'), fiche('heros', 'groupe', ICI.x + 1, { psychState: [{ type: 'peur', sourceId: 'porteur', indice: 1 }] as never }));
    placeCombatant(vif('anguille'), banc.getState().scene!, { x: ICI.x - 1, y: ICI.y }, cat);
    setEngaged(vif('porteur'), vif('heros'));
    deDeCombat(5);
    jouer('porteur');
    expect([aJoue('aspersion', 'porteur'), defenseEnCours(banc.getState())?.attackerId === 'porteur']).toEqual([asperge, !asperge]);
  });

  it('un geste ne se rejoue pas dans le tour, refusé ou non, et le tour frappe encore', () => {
    bataille(soigneur({ weapons: [EPEE] }), fiche('blesse', 'ennemis', ICI.x - 1, {}, 1), fiche('heros', 'groupe', ICI.x + 1, DEJA_CRAINTIF));
    setEngaged(vif('soigneur'), vif('heros'));
    // Le geste refusé au jeu, l'offre encore ouverte.
    const vrai = banc.getState().ouvrirLaGuerison;
    let refus = 0;
    const sourd: typeof vrai = (id, soin) => { if (id === 'blesse' && refus < 3) refus++; else vrai(id, soin); };
    banc.setState({ ouvrirLaGuerison: sourd });
    deDeCombat(5);
    jouer('soigneur');
    expect([refus, defenseEnCours(banc.getState())?.attackerId]).toEqual([1, 'soigneur']);
  });

  it('la manœuvre à distance qui vaut plus que l’approche se joue à sa place', () => {
    bataille(fiche('basilic', 'ennemis', ICI.x, { traits: [{ id: RAYON }] as never }), fiche('heros', 'groupe', ICI.x + 4));
    deDeCombat(5);
    jouer('basilic');
    expect(banc.getState().battle!.tourEnCours?.gestesJoues, 'le Rayon, sur le héros').toEqual([JSON.stringify(['armerLAttaque', RAYON, 'heros'])]);
    expect(vif('basilic').pos).toMatchObject(ICI);
  });

  it.each([['dresser', 'emprise-sur-les-animaux'], ['emprise-sur-les-animaux', 'dresser']])('face au chien que son bâton n’entame guère, il choisit %s quand %s est fermé (LDB 09 l.204, l.217-219)', (action, ferme) => {
    const { characteristics } = fiche('modele', 'groupe', ICI.x);
    bataille(soigneur({ skills: [action === 'dresser' ? { id: 'dressage', spec: 'chien', advances: 60 } : { id: action, advances: 60 }] as never, influencesDeRencontre: { [ferme]: 'sansIncidence', charmer: 'sansIncidence' } }),
      fiche('chien', 'groupe', ICI.x + 1, { characteristics: { ...characteristics, 'capacite-de-combat': 70, force: 70, endurance: 60, 'force-mentale': 10 }, aiControlled: true, ...(action === 'dresser' ? {} : DEJA_CRAINTIF) }, undefined, 'chien'));
    setEngaged(vif('soigneur'), vif('chien'));
    deDeCombat(5);
    jouer('soigneur');
    expect(banc.getState().battle!.tourEnCours?.gestesJoues).toEqual([JSON.stringify(['tenterDIntimider', action, 'chien', null])]);
  });

  it('un geste gratuit refusé ne perd pas le tour : il frappe', () => {
    const buveur = fiche('buveur', 'ennemis', ICI.x, {}, 3);
    poserLInventaire(buveur, [{ ...itemFromTrappingById(POTION, idsDeTest, undefined, undefined, cat)!, uid: 'potion' }]);
    bataille(buveur, fiche('heros', 'groupe', ICI.x + 1, { psychState: [{ type: 'peur', sourceId: 'buveur', indice: 1 }] as never }));
    setEngaged(vif('buveur'), vif('heros'));
    let refus = 0;
    banc.setState({ utiliserLObjet: () => { refus++; } });
    deDeCombat(5);
    jouer('buveur');
    expect([refus, defenseEnCours(banc.getState())?.attackerId]).toEqual([1, 'buveur']);
  });

  it('en Frénésie, il ne soigne pas : l’attaque lui est imposée (LDB 21 l.33)', () => {
    bataille(soigneur({ psychState: [{ type: 'frenesie' }] as never }), fiche('blesse', 'ennemis', ICI.x - 1, {}, 3), fiche('heros', 'groupe', ICI.x + 1));
    setEngaged(vif('soigneur'), vif('heros'));
    expect(voulu('soigneur')).toBeUndefined();
    deDeCombat(5);
    jouer('soigneur');
    expect(vif('blesse').wounds.current).toBe(3);
  });

  it('sous une Prière due, seul ce que la barre ouvre (LDB 40 l.71)', () => {
    bataille(soigneur({ activeEffects: [{ label: 'Prière due', bonus: 0, duration: { scale: 'rounds', left: 2 }, prayerForAction: true }] as never }),
      fiche('blesse', 'ennemis', ICI.x - 1, {}, 3), fiche('heros', 'groupe', ICI.x + 8));
    deDeCombat(5);
    const s = banc.getState();
    expect(offresDeLActif({ active: vif('soigneur'), battle: s.battle!, scene: s.scene, netMode: s.net.mode, gameTime: s.gameTime, state: s }).find((o) => o.actionId === 'soins')?.gate.ok, 'prémisse : la barre ferme le soin').toBe(false);
    expect(voulu('soigneur')).toBeUndefined();
    jouer('soigneur');
    expect(vif('blesse').wounds.current).toBe(3);
  });

  describe('se remettre d’un État (LDB 16 l.66, l.84)', () => {
    const GEL = 'gel-de-test';
    /** `roulade` retire un État de fixture, qui blesse chaque Round. */
    const autreEtat = (): Catalogue => {
      const etats = BIBLIOTHEQUE['etats.json'] as readonly EtatData[];
      const [feu, roulade] = [etats.find((e) => e.id === COND.enFlammes)!, entreeDe('actions', 'roulade', cat)!];
      return composer({
        ...BIBLIOTHEQUE, 'etats.json': [...etats, { ...feu, id: GEL, label: 'Gel de test' }],
        ...remplacerLesEntrees(BIBLIOTHEQUE, 'actions', [{ ...roulade, rule: { id: GEL, type: 'etat' } } as never]),
      }, cat.composition);
    };
    const joues = () => banc.getState().battle!.log.flatMap((l) => (l.actorId === 'porteur' ? [entiteDeLaLigne(l)?.id] : []));
    const porteur = (aussi: Partial<Combatant>, ecart: number, blessures?: number): void => {
      bataille(fiche('porteur', 'ennemis', ICI.x, { skills: [{ id: 'athletisme', advances: 40 }] as never, ...aussi }, blessures), fiche('heros', 'groupe', ICI.x + ecart, { psychState: [{ type: 'peur', sourceId: 'porteur', indice: 1 }] as never }));
      if (ecart === 1) setEngaged(vif('porteur'), vif('heros'));
      deDeCombat(5);
      jouer('porteur');
    };

    it('en feu, loin de tout, il se roule au sol avant d’approcher', () => {
      porteur({ conditions: [{ id: COND.enFlammes, value: 1 }] }, 8);
      expect([stacks(vif('porteur'), COND.enFlammes, cat), vif('porteur').pos!.x > ICI.x]).toEqual([0, true]);
    });

    it('en feu au contact, il se roule au sol avant de frapper : le feu brûlerait un Round de plus', () => {
      porteur({ conditions: [{ id: COND.enFlammes, value: 1 }] }, 1);
      expect(joues()).toContain('roulade');
    });

    it('insensible au feu, il frappe (LDB 85 l.174)', () => {
      porteur({ conditions: [{ id: COND.enFlammes, value: 1 }], traits: [{ id: 'immunite', arg: 'feu' }] as never }, 1, 4);
      expect([joues().includes('roulade'), defenseEnCours(banc.getState())?.attackerId]).toEqual([false, 'porteur']);
    });

    it.each([['loin, il se libère', 8, true], ['au contact, il frappe : l’État n’ôte pas l’Action', 1, false]])('Empêtré %s', (_cas, ecart, libere) => {
      porteur({ conditions: [{ id: COND.empetre, value: 1, pionsLies: [{ rang: 1, entrave: { escapeStrength: 20 } }] }] }, ecart);
      expect(joues().includes('liberation')).toBe(libere);
    });

    it('un autre État que la donnée déclare récupérable se retire de même', () => {
      banc.recomposer(autreEtat());
      porteur({ conditions: [{ id: GEL as never, value: 1 }] }, 8);
      expect(joues()).toContain('roulade');
    });
  });

  /** Les gestes que l'IA note au-dessus de 0 pour `id`, qu'ils l'emportent ou non. */
  const notes = (id: string): ReturnType<typeof offresNotees> => {
    const moi = vif(id);
    const input = buildAiInput(moi, banc.getState);
    return offresNotees({ get: banc.getState, moi, input, decision: decisionNotee(input) });
  };
  const gestesNotes = (id: string): string[] => notes(id).map(({ offre: o }) => o.actionId);
  const offre = (id: string, actionId: ActionId): boolean | undefined => {
    const s = banc.getState();
    return offresDeLActif({ active: vif(id), battle: s.battle!, scene: s.scene, netMode: s.net.mode, gameTime: s.gameTime, state: s }).find((o) => o.actionId === actionId)?.gate.ok;
  };

  it('À Terre au contact, il se relève avant de frapper (LDB 16 l.35)', () => {
    bataille(soigneur({ weapons: [EPEE], conditions: [{ id: COND.aTerre, value: 1 }] }), fiche('heros', 'groupe', ICI.x + 1));
    setEngaged(vif('soigneur'), vif('heros'));
    deDeCombat(50);
    jouer('soigneur');
    expect([stacks(vif('soigneur'), COND.aTerre, cat), defenseEnCours(banc.getState())?.attackerId]).toEqual([0, 'soigneur']);
  });

  it.each([['ouverte, elle se ferme', true], ['fermée, elle le reste', false]])('la visière %s devant l’épée (ADE3 25 l.34)', (_cas, ouverte) => {
    const casque = collectionDuCatalogue('trappings', cat).find((o) => o.categorie === 'armor' && o.qualities?.some((q) => q.id === 'visiere'))!;
    const porteur = soigneur({ weapons: [EPEE] });
    poserLInventaire(porteur, [{ ...itemFromTrappingById(casque.id, idsDeTest, undefined, undefined, cat)!, equipped: true, ...(ouverte ? { visiereOuverte: true as const } : {}) }]);
    recomputeLoadout(porteur, cat);
    bataille(porteur, fiche('heros', 'groupe', ICI.x + 1));
    setEngaged(vif('soigneur'), vif('heros'));
    expect(offre('soigneur', 'visiere'), 'prémisse : la barre l’offre').toBe(true);
    expect(gestesNotes('soigneur').includes('visiere')).toBe(ouverte);
  });

  it.each([['intact', undefined, true], ['sans incidence', 'sansIncidence', false]] as const)('l’essai d’Intimider %s : la barre l’offre, l’IA le note, ou aucun des deux (LDB 12 l.160)', (_cas, essai, ouvert) => {
    bataille(soigneur({ weapons: [EPEE], ...(essai ? { influencesDeRencontre: { intimider: essai } } : {}) }), fiche('heros', 'groupe', ICI.x + 1), fiche('allie', 'ennemis', ICI.x + 2));
    setEngaged(vif('soigneur'), vif('heros'));
    expect(offre('soigneur', 'intimider')).toBe(ouvert);
    expect(gestesNotes('soigneur').includes('intimider')).toBe(ouvert);
  });

  it('désarmé sur sa monture sans tour à elle, il la fait attaquer (AA 67 l.29-38)', () => {
    const cavalier = soigneur({ weapons: [], skills: [] });
    const monture = fiche('monture', 'ennemis', ICI.x, { mountable: true, traits: [{ id: 'nerveux' }] as never });
    bataille(cavalier, monture, fiche('heros', 'groupe', ICI.x + 1, { ...DEJA_CRAINTIF, ...IMPASSIBLE }));
    mountUp(vif('soigneur'), vif('monture'), [], cat);
    for (const id of ['soigneur', 'monture']) setEngaged(vif(id), vif('heros'));
    expect(offre('soigneur', 'diriger-la-monture'), 'prémisse : la barre l’offre').toBe(true);
    expect(voulu('soigneur')).toBe('diriger-la-monture');
  });

  it('le navire que mène l’IA recharge ses pièces par leurs chefs sans tour propre, puis manœuvre (MDG 72 l.32)', () => {
    const { party, scene } = duelNaval.construire(idsDeTest, cat);
    ouvrirLeCombat(banc, scene, party, duelNaval.autoCombat!);
    const [piece] = vif('cogue-duel').postes!;
    piece.crewIds = ['cogue-gun'];
    applyShipPostes(banc.getState().battle!.combatants, cat);
    unloadWeapon(vif('cogue-gun'), vif('cogue-gun').weapons.find((w) => w.uid === piece.item.uid), piece);
    const { order } = banc.getState().battle!;
    banc.setState((s) => ({ battle: { ...s.battle!, turn: order.indexOf('cogue-duel') }, facing: { ...s.facing, 'cogue-duel': 'E' } })); // la cible à la poupe : aucun bord ne porte
    expect(rechargeDuTour(objetDuNarratif(null, cat), vif('cogue-duel'), banc.getState().battle!, banc.getState().scene, undefined, cat), 'prémisse : une pièce est vide').toBeDefined();
    const depuis = { ...vif('cogue-duel').pos! };
    deDeCombat(5);
    jouer('cogue-duel');
    expect(banc.getState().battle!.log.some((l) => entiteDeLaLigne(l)?.id === 'rechargement-piece')).toBe(true);
    expect(vif('cogue-duel').pos).not.toEqual(depuis);
  });

  it('la recharge que jette un chef tenu par un joueur suspend le tour de la coque : close, la coque manœuvre et passe la main (MDG 72 l.32)', () => {
    const { party, scene } = duelNaval.construire(idsDeTest, cat);
    ouvrirLeCombat(banc, scene, party, duelNaval.autoCombat!);
    const chef = banc.getState().battle!.combatants.find((c) => party.some((h) => h.id === c.id))!;
    const grimm = vif('grimm-duel');
    grimm.aiControlled = true;
    const [piece] = grimm.postes!;
    piece.crewIds = [chef.id];
    applyShipPostes(banc.getState().battle!.combatants, cat);
    unloadWeapon(chef, chef.weapons.find((w) => w.uid === piece.item.uid), piece);
    const { order } = banc.getState().battle!;
    banc.setState((s) => ({ battle: { ...s.battle!, turn: order.indexOf('grimm-duel') }, facing: { ...s.facing, 'grimm-duel': 'O' } })); // la cible à la poupe : aucun bord ne porte
    const depuis = { ...grimm.pos! };
    deDeCombat(5);
    runEnemyAI(banc.getState, banc.setState, 'grimm-duel');
    expect([banc.getState().pendingCascade !== null, vif('grimm-duel').pos], 'prémisse : la fenêtre du chef est ouverte').toEqual([true, depuis]);
    draineCascade(banc.getState);
    banc.jusquA((s) => !!s.battle && s.battle.order[s.battle.turn] !== 'grimm-duel');
    expect(vif('grimm-duel').pos).not.toEqual(depuis);
  });

  it('le geste qu’offre un Sort vaut le mal fait aux cibles de ce Sort (LDB 49 l.43)', () => {
    bataille(soigneur(), fiche('heros', 'groupe', ICI.x + 5));
    applyCast(banc.getState, banc.setState, PASSE, vif('soigneur'), [vif('heros')], entreeDe('spells', 'malediction-de-douleur-paralysante', cat)!, { cast: true, roll: 44, target: 60, sl: drFixe(2), isCritical: false, isFumble: false }, false, undefined, {});
    draineCascade(banc.getState);
    donnerUnTourNeuf(banc, 'soigneur');
    for (const { id } of [...vif('heros').conditions]) retirerLEtat(vif('heros'), id, 'tous', cat);
    setAiTrace(true);
    try {
      decisionNotee(buildAiInput(vif('soigneur'), banc.getState));
      expect(consumeAiRanking().filter((c) => c.kind === 'gesteOffert' && c.utility > 0)).toHaveLength(1);
    } finally { setAiTrace(false); }
  });

  it('la Détermination contre la Peur vaut ce que la décision y gagne, à son échelle, quelle que soit la doctrine (LDB 17 l.59-61)', () => {
    bataille(soigneur({ weapons: [EPEE], aiDoctrine: 'soldats', resolve: 1, psychState: [{ type: 'peur', sourceId: 'heros', indice: 1 }] as never }), fiche('heros', 'groupe', ICI.x + 1, {}, 60));
    setEngaged(vif('soigneur'), vif('heros'));
    const decision = () => decisionNotee(buildAiInput(vif('soigneur'), banc.getState));
    const [avant, gain] = [decision(), notes('soigneur').find(({ offre: o }) => o.actionId === 'determination-psychologie')!.gain];
    expect(avant.poids, 'prémisse : la doctrine pèse les Dégâts').not.toBe(1);
    spendResolveForPsychImmunity(vif('soigneur'), [], cat);
    expect(gain).toBeCloseTo(decision().utilite - avant.utilite);
    expect(gain).toBeGreaterThan(0);
  });

  it('viser le Désarmement vaut moins contre qui esquive bien : ses 4 DR s’éloignent (CRB 021 l.195)', () => {
    banc.recomposer(composer(BIBLIOTHEQUE, { regles: {}, coeur: '5e' }));
    const agile = { characteristics: { ...fiche('modele', 'groupe', ICI.x).characteristics, 'capacite-de-combat': 10, agilite: 10 } };
    const contre = (esquive: number): number => {
      bataille(soigneur({ skills: [], talents: [{ talentId: 'desarmer', times: 1 }] }), fiche('heros', 'groupe', ICI.x + 1, { ...agile, skills: [{ id: 'esquive', advances: esquive }] as never }));
      setEngaged(vif('soigneur'), vif('heros'));
      return notes('soigneur').find(({ offre: o }) => o.actionId === 'desarmement')!.gain;
    };
    expect(contre(60)).toBeLessThan(contre(0));
  });

  /** Le héros aux rênes d'une charrette à l'allure `allure`, bon cocher et piètre bretteur, au contact du soigneur `moi` ; ce que l'IA note de `action`. */
  function contreLeCocher(allure: number, action: string, moi: Partial<Combatant>): number | undefined {
    const { characteristics } = fiche('modele', 'groupe', ICI.x);
    const char = garanti(vehicleCombatant(entreeDe('vehicles', 'charrette', cat)!, 'char', undefined, cat), 'char', 'coque');
    bataille(soigneur(moi), fiche('heros', 'groupe', ICI.x + 1, { station: 'conduite', weapons: [EPEE], skills: [{ id: 'conduite-d-attelage', characteristic: 'agilite', advances: 60 }], characteristics: { ...characteristics, 'capacite-de-combat': 20, agilite: 20 } }));
    banc.getState().battle!.combatants.push(Object.assign(char, { camp: 'groupe', pos: { ...vif('heros').pos! }, crewIds: ['heros'], conduite: { allure } }));
    setEngaged(vif('soigneur'), vif('heros'));
    return notes('soigneur').find(({ offre: o }) => o.actionId === action)?.gain;
  }

  it('viser le Désarmement vaut moins contre un cocher aux rênes, qui oppose sa Conduite (CRB 021 l.195 ; EDOC 047 l.5)', () => {
    banc.recomposer(composer(BIBLIOTHEQUE, { regles: {}, coeur: '5e' }));
    const [lance, arret] = [4, 0].map((allure) => contreLeCocher(allure, 'desarmement', { skills: [], talents: [{ talentId: 'desarmer', times: 1 }] })!);
    expect(arret).toBeGreaterThan(0);
    expect(lance).toBeLessThan(arret);
  });

  it('à valeur égale, le Rayon va à celui qu’il met à terre', () => {
    bataille(fiche('basilic', 'ennemis', ICI.x, { traits: [{ id: RAYON }] as never, weapons: [] }), fiche('intact', 'groupe', ICI.x + 3, IMPASSIBLE, 40), fiche('presque-tombe', 'groupe', ICI.x - 3, { ...IMPASSIBLE, weapons: [BATON] }, 10));
    const [intact, presque] = notes('basilic').filter(({ offre: o }) => o.args.attackId === RAYON);
    expect(presque.gain, 'prémisse : même valeur').toBe(intact.gain);
    deDeCombat(5);
    jouer('basilic');
    expect(banc.getState().battle!.tourEnCours?.gestesJoues).toEqual([JSON.stringify(['armerLAttaque', RAYON, 'presque-tombe'])]);
  });

  it.each([['intact', undefined, true], ['sans incidence', 'sansIncidence', false]] as const)('l’essai de Dresser %s : la barre l’offre, l’IA le note, ou aucun des deux (LDB 09 l.204)', (_cas, essai, ouvert) => {
    const { characteristics } = fiche('modele', 'groupe', ICI.x);
    bataille(soigneur({ skills: [{ id: 'dressage', spec: 'chien', advances: 60 }] as never, ...(essai ? { influencesDeRencontre: { dresser: essai } } : {}) }),
      fiche('chien', 'groupe', ICI.x + 1, { characteristics: { ...characteristics, 'capacite-de-combat': 70, force: 70, 'force-mentale': 10 } }, undefined, 'chien'));
    setEngaged(vif('soigneur'), vif('chien'));
    expect(offre('soigneur', 'dresser')).toBe(ouvert);
    expect(gestesNotes('soigneur').includes('dresser')).toBe(ouvert);
  });

  it('le Battement prend à la réserve du camp adverse, vide au combattant visé (LDB 10 l.103 ; LDB 14 l.213)', () => {
    banc.recomposer(composer(BIBLIOTHEQUE, { regles: { 'combat-aa-avantage-groupe': true }, coeur: '4e' }));
    const battement = (groupe: number): number | undefined => {
      bataille(soigneur({ weapons: [EPEE], talents: [{ talentId: 'battement', times: 1 }] }), fiche('heros', 'groupe', ICI.x + 1));
      setEngaged(vif('soigneur'), vif('heros'));
      banc.setState((s) => ({ battle: { ...s.battle!, advantagePools: { groupe, ennemis: 0 } } }));
      return notes('soigneur').find(({ offre: o }) => o.actionId === 'battement')?.gain;
    };
    expect(battement(0)).toBeUndefined();
    expect(battement(5)).toBeGreaterThan(0);
  });

  it('l’archer prend la meilleure flèche, et ne décharge pas l’arbalète prête (LDB 62 l.333)', () => {
    const tireur = (arme: string, traits: readonly string[]): void => {
      const c = fiche('tireur', 'groupe', ICI.x, { aiControlled: true });
      poserLInventaire(c, [arme, ...traits].map((id) => ({ ...itemFromTrappingById(id, idsDeTest, undefined, undefined, cat)!, uid: id, equipped: true })));
      c.loadouts = [{ id: 'set', main: arme }];
      c.activeLoadoutId = 'set';
      recomputeLoadout(c, cat);
      bataille(c, fiche('cible', 'ennemis', ICI.x + 6));
    };
    tireur('arc', ['fleche', 'fleche-elfique']);
    expect(gestesNotes('tireur')).toContain('munition');
    tireur('arbalete', ['carreau']);
    poserLInventaire(vif('tireur'), [...vif('tireur').items!, { ...vif('tireur').items!.find((o) => o.uid === 'carreau')!, uid: 'carreau-lourd', damage: { plusBF: false, flat: 4 } }]);
    expect(gestesNotes('tireur'), 'prémisse : vide, elle prend un meilleur carreau').toContain('munition');
    loadWeapon((id) => entreeDe('trappings', id, cat), vif('tireur'), vif('tireur').weapons[0], undefined, cat);
    expect(gestesNotes('tireur')).not.toContain('munition');
  });

  it.each([['Empêtré, il n’y revient pas', [{ id: COND.empetre, value: 1 }], true], ['libre, il y revient', [], false]] as const)('repousser le fort au contact : %s (LDB 62 l.270-272)', (_cas, conditions, repousse) => {
    const { characteristics } = fiche('modele', 'groupe', ICI.x);
    const perturbante = { ...EPEE, qualities: [{ id: 'perturbante' }] };
    bataille(soigneur({ weapons: [perturbante] }), fiche('heros', 'groupe', ICI.x + 1, { ...IMPASSIBLE, characteristics: { ...characteristics, force: 90, 'capacite-de-combat': 60 }, conditions: [...conditions] }, 40));
    setEngaged(vif('soigneur'), vif('heros'));
    expect(offre('soigneur', 'repousse'), 'prémisse : la barre l’offre').toBe(true);
    expect(gestesNotes('soigneur').includes('repousse')).toBe(repousse);
  });

  it('guider ses épées vaut le Tour qu’elles perdraient (VDM 63 l.151)', () => {
    bataille(soigneur(), fiche('heros', 'groupe', ICI.x + 5));
    applyCast(banc.getState, banc.setState, PASSE, vif('soigneur'), [vif('soigneur')], entreeDe('spells', 'epees-sanguines', cat)!, { cast: true, roll: 44, target: 60, sl: drFixe(2), isCritical: false, isFumble: false }, false, undefined, {});
    draineCascade(banc.getState);
    donnerUnTourNeuf(banc, 'soigneur');
    const guide = (): number => {
      setAiTrace(true);
      try { decisionNotee(buildAiInput(vif('soigneur'), banc.getState)); return consumeAiRanking().filter((c) => c.kind === 'gesteOffert' && c.utility > 0).length; } finally { setAiTrace(false); }
    };
    expect(guide()).toBe(1);
    for (const c of banc.getState().battle!.combatants) if (c.summon) c.dead = true;
    expect(guide()).toBe(0);
  });

  it('devant le boyau où sa monture n’entre pas, il met pied à terre ; la voie libre, il reste en selle (LDB 14 l.173)', () => {
    const aCheval = (boyau: boolean): string[] => {
      bataille(fiche('cavalier', 'ennemis', ICI.x, { size: 'petite' }), fiche('monture', 'ennemis', ICI.x, { weapons: [], mountable: true, traits: [{ id: 'taille', arg: 'grande' }, { id: 'dresse-monture' }] as never }, undefined, 'destrier-cheval-de-guerre-lourd'), fiche('heros', 'groupe', ICI.x + 7));
      if (boyau) banc.setState((s) => ({ scene: { ...s.scene!, layers: [{ ...s.scene!.layers[0], tiles: s.scene!.layers[0].tiles.map((t, i) => (i % 24 === ICI.x + 2 ? 'boyau' : t)) }] } }));
      mountUp(vif('cavalier'), vif('monture'), [], cat);
      return gestesNotes('cavalier');
    };
    expect(aCheval(true)).toContain('pied-a-terre');
    expect(aCheval(false)).not.toContain('pied-a-terre');
  });

  it('désarmé, au contact ou avant d’approcher, il reprend l’arme tombée à ses pieds et la tient ; armé d’aussi bien, il l’y laisse (CRB 036 l.80)', () => {
    const lachee = (reste: readonly string[], ecart = 1): void => {
      const c = fiche('desarme', 'ennemis', ICI.x, { traits: [] });
      poserLInventaire(c, ['epee', ...reste].map((id, i) => ({ ...itemFromTrappingById(id, idsDeTest, undefined, undefined, cat)!, uid: `arme-${i}`, equipped: true })));
      c.loadouts = [{ id: 'set', main: 'arme-0' }];
      c.activeLoadoutId = 'set';
      recomputeLoadout(c, cat);
      bataille(c, fiche('heros', 'groupe', ICI.x + ecart));
      if (ecart === 1) setEngaged(vif('desarme'), vif('heros'));
      const moi = vif('desarme');
      lacherLaTenue(moi, moi.weapons.find((w) => w.uid === 'arme-0')!, idsDeTest, crochetDuSol(banc.getState, banc.setState).onLacher, [], cat);
      if (reste.length) { moi.loadouts = [{ id: 'set', main: 'arme-1' }]; recomputeLoadout(moi, cat); }
    };
    lachee(['epee']);
    expect(offre('desarme', 'ramassage'), 'prémisse : la barre l’offre').toBe(true);
    expect(voulu('desarme')).not.toBe('ramassage');
    // Le couteau de lancer ne porte pas jusqu'à l'adversaire : il approche, son Action libre.
    for (const [ecart, reste] of [[1, []], [13, ['couteau-de-lancer']]] as const) {
      banc.setState({ objetsAuSol: {} });
      lachee(reste, ecart);
      jouer('desarme');
      expect([vif('desarme').weapons.some((w) => w.uid === 'arme-0'), banc.getState().objetsAuSol]).toEqual([true, {}]);
    }
  });

  it('l’arme projetée hors de portée, il va la reprendre et la tient ; le choix d’aussi bien en main, il approche (LDB 10 l.304)', () => {
    const projetee = (reste: readonly string[]): void => {
      const c = fiche('desarme', 'ennemis', ICI.x, { traits: [] });
      poserLInventaire(c, ['epee', ...reste].map((id, i) => ({ ...itemFromTrappingById(id, idsDeTest, undefined, undefined, cat)!, uid: `arme-${i}`, equipped: true })));
      c.loadouts = [{ id: 'set', main: 'arme-0' }];
      c.activeLoadoutId = 'set';
      recomputeLoadout(c, cat);
      bataille(c, fiche('heros', 'groupe', ICI.x + 9));
      const moi = vif('desarme');
      lacherLaTenue(moi, moi.weapons.find((w) => w.uid === 'arme-0')!, idsDeTest, (_c, objet) => lacherAuSol(banc.getState, banc.setState, objet, { x: ICI.x - 3, y: ICI.y }), [], cat);
      if (reste.length) { moi.loadouts = [{ id: 'set', main: 'arme-1' }]; recomputeLoadout(moi, cat); }
    };
    projetee(['epee']);
    expect(gestesNotes('desarme')).not.toContain('mouvement');
    banc.setState({ objetsAuSol: {} });
    projetee([]);
    expect(offre('desarme', 'ramassage'), 'prémisse : hors de portée').toBeFalsy();
    deDeCombat(50);
    jouer('desarme');
    expect([vif('desarme').weapons.some((w) => w.uid === 'arme-0'), banc.getState().objetsAuSol]).toEqual([true, {}]);
  });

  it.each([['un chanteur à bord', true], ['aucun', false]])('le navire que mène l’IA entonne la chanson qui sert son équipage, %s (MDG 39 l.32-40)', (_cas, sait) => {
    const { party, scene } = duelNaval.construire(idsDeTest, cat);
    ouvrirLeCombat(banc, scene, party, duelNaval.autoCombat!);
    const [chanteur] = vif('cogue-duel').crewIds!.map(vif);
    if (sait) chanteur.talents = [...chanteur.talents, ...collectionDuCatalogue('seaShanties', cat).map(({ id }) => ({ talentId: 'chanson-de-marin', spec: id, times: 1 }))];
    chanteur.skills = [...chanteur.skills ?? [], { id: 'divertissement', spec: 'chant', characteristic: 'sociabilite', advances: 60 }];
    deDeCombat(5);
    const { order } = banc.getState().battle!;
    banc.setState((s) => ({ battle: { ...s.battle!, turn: order.indexOf('cogue-duel') } }));
    jouer('cogue-duel');
    expect(vif(chanteur.id).singingShanty !== undefined).toBe(sait);
  });

  it('l’attaque gratuite d’un Trait que son Avantage paie vaut le mal qu’elle fait, et se joue avant de frapper (LDB 85)', () => {
    const langue = (avantage: number) => {
      bataille(fiche('bete', 'ennemis', ICI.x, { traits: [{ id: 'langue-prehensile', value: 9 }] as never }), fiche('heros', 'groupe', ICI.x + 1, IMPASSIBLE, 40));
      poserLElan(vif('bete'), avantage);
      return notes('bete').find(({ offre: o }) => o.args.attackId === 'langue-prehensile');
    };
    expect(langue(0)).toBeUndefined();
    const notee = langue(2);
    expect(notee?.gain).toBeGreaterThan(0);
    deDeCombat(5);
    jouer('bete');
    expect(banc.getState().battle!.tourEnCours?.gestesJoues).toEqual([JSON.stringify(['armerLAttaque', 'langue-prehensile', 'heros'])]);
  });

  describe.each([['hurlement-fantomatique', '4e', 4], ['hurlement-fantomatique', '5e', 1], ['souffle', '4e', 2], ['souffle', '5e', 1], ['vomissement', '4e', 3]] as const)('%s au cœur %s, attaque gratuite de zone (LDB 85 l.170, l.318, l.443 ; CRB 115 l.41, l.118)', (attaque, coeur, avantage) => {
    /** La bête, sa zone payée, l'arme `arme` en main, face aux `autres` ; tout se joue d'office. */
    const face = (arme: Weapon, ...autres: Combatant[]): void => {
      setCadence('auto');
      banc.recomposer(composer(BIBLIOTHEQUE, { regles: {}, coeur }));
      bataille(fiche('bete', 'ennemis', ICI.x, { weapons: [arme], traits: [{ id: attaque, value: 9 }] as never }), ...autres);
      poserLElan(vif('bete'), avantage);
      setEngaged(vif('bete'), vif('a'));
      deDeCombat(5);
    };
    const pres = (id: string, camp: 'groupe' | 'ennemis', dy: number, blessures?: number): Combatant =>
      fiche(id, camp, ICI.x + 1, { ...IMPASSIBLE, aiControlled: true, pos: { x: ICI.x + 1, y: ICI.y + dy } }, blessures);
    /** L'attaque et la frappe de la bête, dans l'ordre du journal. */
    const actes = (): string[] => banc.getState().battle!.log.flatMap((l) => (l.actorId !== 'bete' ? [] : l.entree.sorte === 'coup' ? ['frappe'] : l.entree.sorte === 'geste' && entiteDeLaLigne(l)?.id === attaque ? [attaque] : []));
    const enJeu = (id: string): boolean => notes(id).some(({ offre: o }) => o.args.attackId === attaque);

    it('trois adversaires à 1 Blessure : elle part avant la frappe', () => {
      face(EPEE, pres('a', 'groupe', 0, 1), pres('b', 'groupe', 1, 1), pres('c', 'groupe', -1, 1));
      jouer('bete');
      expect(actes()[0]).toBe(attaque);
    });

    it('elle ne part qu’une fois par Tour, puis il frappe', () => {
      face(EPEE, pres('a', 'groupe', 0, 60), pres('b', 'groupe', 1, 60), pres('c', 'groupe', -1, 60));
      poserLElan(vif('bete'), 2 * avantage);
      jouer('bete');
      expect(actes()).toEqual([attaque, 'frappe']);
    });

    it('un des siens dans la zone : elle s’abstient, avant comme après la frappe', () => {
      face(EPEE, pres('a', 'groupe', 0, 60), pres('b', 'groupe', 2, 60), pres('ami', 'ennemis', 1));
      expect(enJeu('bete')).toBe(false);
      jouer('bete');
      expect(actes()).toEqual(['frappe']);
    });

    // Au cœur 5e, le Souffle ne prend aucun Avantage.
    it.runIf(attaque !== 'souffle' || coeur === '4e')('un seul adversaire solide : au bâton elle part, à l’arme lourde il garde l’Avantage', () => {
      face(BATON, pres('a', 'groupe', 0, 60));
      expect(enJeu('bete'), 'prémisse : la frappe faible ne vaut pas l’Avantage').toBe(true);
      face({ ...EPEE, damage: { plusBF: true, flat: 25 } }, pres('a', 'groupe', 0, 60));
      expect(enJeu('bete')).toBe(false);
      jouer('bete');
      expect(actes()).toEqual(['frappe']);
    });
  });

  describe('la fumée et le hurlement, sans une Blessure', () => {
    /** Les actes de la bête au Trait `trait`, `elan` en main, au contact de trois adversaires dont `aussi` change le dernier. */
    const tour = (trait: { id: string; value?: number; arg?: string }, coeur: '4e' | '5e', elan: number, dernier: 'groupe' | 'ennemis', blessures = 60): string[] => {
      setCadence('auto');
      banc.recomposer(composer(BIBLIOTHEQUE, { regles: {}, coeur }));
      const pres = (id: string, camp: 'groupe' | 'ennemis', dy: number): Combatant => fiche(id, camp, ICI.x + 1, { ...IMPASSIBLE, aiControlled: true, pos: { x: ICI.x + 1, y: ICI.y + dy } }, blessures);
      bataille(fiche('bete', 'ennemis', ICI.x, { weapons: [BATON], traits: [trait] as never }), pres('a', 'groupe', 0), pres('b', 'groupe', 1), pres('c', dernier, -1));
      poserLElan(vif('bete'), elan);
      setEngaged(vif('bete'), vif('a'));
      deDeCombat(5);
      jouer('bete');
      return banc.getState().battle!.log.flatMap((l) => (l.actorId !== 'bete' ? [] : l.entree.sorte === 'coup' ? ['frappe'] : l.entree.sorte === 'geste' && entiteDeLaLigne(l)?.id === trait.id ? [trait.id] : []));
    };
    it.each([['4e', 2], ['5e', 0]] as const)('la fumée, cœur %s : posée avant la frappe, jamais sur un des siens (LDB 85 l.329 ; CRB 115 l.48)', (coeur, elan) => {
      const fumee = { id: 'souffle', value: 9, arg: 'fumee' };
      expect(tour(fumee, coeur, elan, 'groupe')).toEqual(['souffle', 'frappe']);
      expect(tour(fumee, coeur, elan, 'ennemis')).toEqual(['frappe']);
    });
    it('le hurlement de la Bête indomptable brise ses adversaires avant qu’elle frappe, et épargne les siens (Middenheim 38 l.22)', () => {
      const bete = { id: 'hurlement-de-la-bete-indomptable' };
      expect(tour(bete, '4e', 1, 'groupe')).toEqual([bete.id, 'frappe']);
      expect(tour(bete, '4e', 1, 'ennemis')).toEqual([bete.id, 'frappe']);
      expect(tour(bete, '4e', 0, 'groupe')).toEqual(['frappe']);
    });
  });

  it('l’Avantage du camp se compte : au bâton elle souffle, à l’arme lourde elle garde la réserve de l’Action supplémentaire (AA 84 l.11, l.29, l.37)', () => {
    const souffle = (arme: Weapon): boolean => {
      banc.recomposer(composer(BIBLIOTHEQUE, { regles: { 'combat-aa-avantage-groupe': true }, coeur: '4e' }));
      bataille(fiche('bete', 'ennemis', ICI.x, { weapons: [arme], traits: [{ id: 'souffle', value: 9 }] as never }), fiche('a', 'groupe', ICI.x + 1, IMPASSIBLE, 60), fiche('meute', 'ennemis', ICI.x - 8));
      setEngaged(vif('bete'), vif('a'));
      campGain(banc.getState, vif('meute'), 4, 'contenu');
      return notes('bete').some(({ offre: o }) => o.args.attackId === 'souffle');
    };
    expect(souffle(BATON)).toBe(true);
    expect(souffle({ ...EPEE, damage: { plusBF: true, flat: 25 } })).toBe(false);
  });

  it.each([['un des siens au contact', true], ['seul', false]])('armer le Battement de lame, %s : il ne vaut que par qui en profite (CRB 021 l.63)', (_cas, accompagne) => {
    banc.recomposer(composer(BIBLIOTHEQUE, { regles: {}, coeur: '5e' }));
    const { characteristics } = fiche('modele', 'groupe', ICI.x);
    bataille(soigneur({ weapons: [BATON], skills: [], talents: [{ talentId: 'battement', times: 1 }] }), ...(accompagne ? [fiche('allie', 'ennemis', ICI.x + 2, { characteristics: { ...characteristics, force: 80 } })] : []),
      fiche('heros', 'groupe', ICI.x + 1, { ...IMPASSIBLE, characteristics: { ...characteristics, 'capacite-de-combat': 60, agilite: 10 } }, 40));
    setEngaged(vif('soigneur'), vif('heros'));
    if (accompagne) setEngaged(vif('allie'), vif('heros'));
    expect(offre('soigneur', 'battement-de-lame'), 'prémisse : la barre l’offre').toBe(true);
    expect(gestesNotes('soigneur').includes('battement-de-lame')).toBe(accompagne);
  });

  it('la Malice de Ranald vaut au prêtre les Caractéristiques qu’il copie : moins face à qui n’a rien de mieux (DSLF 022 l.29)', () => {
    const { characteristics } = fiche('modele', 'groupe', ICI.x);
    const face = (cc: number): number => {
      const sort = entreeDe('spells', 'malice-de-ranald', cat)!;
      const egal = { ...characteristics, 'capacite-de-combat': cc };
      bataille(soigneur({ weapons: [EPEE], characteristics: { ...characteristics, 'capacite-de-combat': 30 } }), fiche('heros', 'groupe', ICI.x + 1, { characteristics: egal }));
      return spellOps(sort.effects, 'caster').reduce((n, op) => n + opValue(op, vif('soigneur'), vif('soigneur'), { refEnemy: vif('heros'), horizon: 3, catalogue: cat, combatants: banc.getState().battle!.combatants, scene: banc.getState().scene }), 0);
    };
    expect(face(70)).toBeGreaterThan(face(30));
  });

  it.each([['de l’adversaire', 'heros', true], ['du sien', 'allie', false]])('le Sort %s qui sert son lanceur : le magicien le dissipe, ou le laisse (LDB 46 l.161-165)', (_cas, lanceur, dissipe) => {
    const magicien = fiche('magicien', 'ennemis', ICI.x, { weapons: [BATON], talents: [{ talentId: 'magie-des-arcanes', spec: 'feu', times: 1 }], skills: [{ id: 'langue', spec: 'magick', advances: 60 }] as never });
    bataille(magicien, fiche('allie', 'ennemis', ICI.x + 2), fiche('heros', 'groupe', ICI.x + 8));
    applyCast(banc.getState, banc.setState, PASSE, vif(lanceur), [vif(lanceur)], entreeDe('spells', 'armure-aethyrique', cat)!, { cast: true, roll: 44, target: 60, sl: drFixe(2), isCritical: false, isFumble: false }, false, undefined, {});
    draineCascade(banc.getState);
    donnerUnTourNeuf(banc, 'magicien');
    expect(offre('magicien', 'dissipation-sort'), 'prémisse : la barre l’offre').toBe(true);
    expect(gestesNotes('magicien').includes('dissipation-sort')).toBe(dissipe);
  });

  it('la manœuvre qui le téléporte vaut les coups que son arrivée lui épargne : rien loin de tout, davantage au contact', () => {
    const face = (ecart: number): number | undefined => {
      const danseur = fiche('danseur', 'ennemis', ICI.x, { traits: [{ id: BOND }] as never });
      bataille(danseur, fiche('heros', 'groupe', ICI.x + ecart));
      return buildAiInput(vif('danseur'), banc.getState).arriveesDesManoeuvres?.[BOND];
    };
    expect(face(6)).toBe(0);
    expect(face(1)).toBeGreaterThan(0);
  });

  it('la décision ne change rien à l’état et ne tire aucun dé', () => {
    bataille(soigneur(), fiche('blesse', 'ennemis', ICI.x - 1, {}, 3), fiche('heros', 'groupe', ICI.x + 1));
    const avant = structuredClone(banc.getState().battle);
    expect(voulu('soigneur')).toBe('soins');
    expect(banc.getState().battle).toEqual(avant);
  });
});
