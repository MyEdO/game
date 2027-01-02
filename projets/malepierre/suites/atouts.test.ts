/** Les atouts propres aux bandes de Mordheim, lus sur deux camps en bataille (`talents.json` de la composition). MyEdO/game#5215 */
import { poserLesBlessures } from '../../../src/engine/characteristics';
import { poserLInventaire } from '../../../src/engine/items/pose';
import { beforeEach, describe, expect, it } from 'vitest';
import { attaquesNaturelles } from '../../../src/engine/creatureAttacks';
import { effectiveArmourAt } from '../../../src/engine/characteristics';
import { blessuresDeBase } from '../../../src/engine/combattantDeTest.testkit';
import { toursImposes } from '../../../src/engine/tourImpose';
import { severiteEnPlus } from '../../../src/engine/combatFeatures/dispatch';
import { baseTestModLines } from '../../../src/engine/modificateursDAttaque';
import { eviterLePremier } from '../../../src/engine/premierEvite';
import { qualitesGagnees, resolveQualities } from '../../../src/engine/qualities/dispatch';
import { passiveMods } from '../../../src/engine/trauma';
import { seuilsContreLeSort } from '../../../src/noyau/combat/hitModifiers';
import { entreeDe } from '../../../src/data/schemas/catalogue/catalogue';
import { idsDeTest } from '../../../src/engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../../../src/engine/items/gabarit';
import { recomputeLoadout } from '../../../src/engine/items/armesDuPorteur';
import { effectiveMovement } from '../../../src/engine/encumbrance';
import { testValue } from '../../../src/engine/skills';
import { careerSkillAdditions } from '../../../src/engine/talentEffects';
import { traitsPortes } from '../../../src/engine/talentsPossedes';
import type { Combatant } from '../../../src/engine/types';
import { composerLeJeu } from '../../../src/hote/catalogue';
import { ouvrirLeBanc, type Banc } from '../../../src/noyau/banc.testkit';
import { draineEtapes } from '../../../src/noyau/cascade.testkit';
import { fireTurnStartTriggers } from '../../../src/noyau/combat/turnHooks';
import { combatReduit, heroDuDuel } from '../../../src/noyau/combatDeTest.testkit';
import { testScene } from '../../../src/scenes/scene.testkit';
import { JEU } from '../partie';
import { poserLEtat } from '../../../src/engine/poseDesEtats';
import { stacks } from '../../../src/engine/pionsDEtat';

const CATALOGUE = composerLeJeu(JEU.composition);
let banc: Banc;
let ennemi: string;
const lu = (id: string): Combatant => banc.getState().battle!.combatants.find((c) => c.id === id)!;
/** Les Talents `talents` à `id`, et rien d'autre ; la bataille relue. */
const doter = (id: string, ...talents: string[]): void => {
  lu(id).talents = talents.map((talentId) => ({ id: talentId, times: 1 }) as Combatant['talents'][number]);
  recomputeLoadout(lu(id), CATALOGUE);
  relire();
};
const relire = (): void => banc.setState({ battle: { ...banc.getState().battle! } });
const poser = (id: string, x: number): void => { lu(id).pos = { x, y: 5 }; relire(); };
const calme = (id: string): number => testValue(lu(id), { skill: { id: 'calme' } }, undefined, CATALOGUE);
const traits = (id: string): string[] => traitsPortes(lu(id), CATALOGUE).map((t) => t.id);
const attaques = (id: string): string[] => attaquesNaturelles(traitsPortes(lu(id), CATALOGUE), CATALOGUE).map((a) => a.kind);

beforeEach(() => {
  banc = ouvrirLeBanc({ catalogue: CATALOGUE, cadence: 'manuel', desFixes: true });
  ennemi = combatReduit(banc, testScene(), ['h1', 'h2'].map((id) => ({ ...heroDuDuel(), id, label: id })), 1).E[0]!.id;
  for (const c of banc.getState().battle!.combatants) { poserLesBlessures(c, blessuresDeBase(200, 200, c)); c.talents = []; }
  poser('h1', 5); poser('h2', 6); poser(ennemi, 14);
});

it('le meneur de bande : Commandement entre dans sa carrière et ses ordres dans sa barre, sa voix contre la Peur gardée', () => {
  const ranges = () => { fireTurnStartTriggers(banc.getState as never, banc.setState as never, lu('h1')); return Object.values(lu('h1').barre!.rangs).map((e) => e?.actionId); };
  lu('h1').skills = [];
  expect(ranges()).not.toContain('encourager');
  doter('h1', 'seigneur-de-guerre');
  delete lu('h1').barre;
  expect(entreeDe('talents', 'seigneur-de-guerre', CATALOGUE)).toMatchObject({ label: 'Meneur de bande', chefDeGuerre: { resiste: { id: 'peur' } } });
  expect(careerSkillAdditions(lu('h1'), CATALOGUE).map((s) => s.id)).toEqual(['commandement']);
  expect(ranges()).toEqual(expect.arrayContaining(['encourager', 'transmettre-le-momentum']));
});

describe('la voix du chef', () => {
  it.each([['voix-du-chef', 12], ['voix-de-sergent', 24]] as const)('« %s » donne +10 en Calme aux siens à %i mètres, et rien au-delà ni à l’adversaire', (talent, portee) => {
    const nu = [calme('h1'), calme('h2'), calme(ennemi)];
    doter('h2', talent);
    expect([calme('h1'), calme('h2'), calme(ennemi)]).toEqual([nu[0]! + 10, nu[1]! + 10, nu[2]]);
    poser('h1', 6 + portee / 2);
    expect(calme('h1')).toBe(nu[0]! + 10);
    poser('h1', 6 + portee / 2 + 2);
    expect(calme('h1')).toBe(nu[0]);
  });
});

describe('ce que l’atout ajoute à qui le porte', () => {
  it('l’œil du tireur : +5 aux projectiles seuls', () => {
    const [tir, corps] = [['projectiles', 'arc'], ['corps-a-corps', 'base']].map(([id, spec]) => () => testValue(lu('h1'), { skill: { id: id!, spec } }, undefined, CATALOGUE));
    const nu = [tir!(), corps!()];
    doter('h1', 'oeil-de-mordheim');
    expect([tir!(), corps!()]).toEqual([nu[0]! + 5, nu[1]]);
  });

  it('peau de cuir : un point d’armure partout ; Waaagh ! : un de Mouvement', () => {
    const lire = () => [effectiveArmourAt(lu('h1'), 'corps', CATALOGUE), effectiveArmourAt(lu('h1'), 'tete', CATALOGUE), effectiveMovement(lu('h1'), CATALOGUE)];
    const nu = lire();
    doter('h1', 'peau-de-cuir', 'waaagh');
    expect(lire()).toEqual(nu.map((n) => n + 1));
  });

  it('tête dure : un pion de Sonné de moins', () => {
    const sonner = (id: string) => { poserLEtat(lu(id), 'sonne', 3, CATALOGUE); return stacks(lu(id), 'sonne', CATALOGUE); };
    doter('h1', 'tete-dure');
    expect([sonner('h1'), sonner('h2')]).toEqual([2, 3]);
  });

  it('protection de Sigmar : un Sort hostile échoue une fois sur deux', () => {
    const sort = entreeDe('spells', 'carreau', CATALOGUE)!;
    const seuils = () => seuilsContreLeSort(lu('h1'), sort, CATALOGUE).map((x) => x.indice);
    expect(seuils()).toEqual([]);
    doter('h1', 'protection-de-sigmar');
    expect(seuils()).toEqual([50]);
  });

  it('cogneur de têtes : son arme de mêlée est Assommante ; art de la mort silencieuse : ses mains nues blessent, et leurs Critiques gagnent 20', () => {
    const c = lu('h1');
    const gagnees = () => qualitesGagnees(c.weapons.find((w) => w.type === 'melee')!, passiveMods(lu('h1'), CATALOGUE), { attaquant: c, cible: lu(ennemi) }, CATALOGUE).map((q) => q.id);
    expect(gagnees()).not.toContain('assommante');
    doter('h1', 'cogneur-de-tetes');
    expect(gagnees()).toContain('assommante');
    poserLInventaire(c, []); c.loadouts = [];
    doter('h1', 'mort-silencieuse');
    const nues = lu('h1').weapons.find((w) => w.uid === undefined || w.subType === 'bagarre')!;
    const vives = resolveQualities(nues, CATALOGUE).map((q) => q.id);
    expect([vives.includes('precise'), vives.includes('inoffensive')]).toEqual([true, false]);
    expect(severiteEnPlus(lu('h1'), nues, CATALOGUE)).toBe(20);
  });

  it('et c’est parti ! : le premier Test de Peur de la bataille lui est épargné, pas le deuxième', () => {
    const evite = () => eviterLePremier(lu('h1'), { quoi: 'testDePsy', id: 'peur' }, CATALOGUE);
    expect(evite()).toBe(false);
    doter('h1', 'et-c-est-parti');
    expect([evite(), evite()]).toEqual([true, false]);
  });

  it('signe de Sigmar : les morts-vivants Engagés avec elle ont −20 à leurs attaques de mêlée, pas les vivants', () => {
    const attaque = () => baseTestModLines(lu('h1'), 'capacite-de-combat', { attaque: 'melee' }, CATALOGUE).reduce((n, l) => n + l.value, 0);
    const nu = attaque();
    poser(ennemi, 6); poser('h2', 12);
    lu('h1').engagedWith = [ennemi]; lu(ennemi).engagedWith = ['h1'];
    doter(ennemi, 'signe-de-sigmar');
    expect(attaque(), 'un vivant').toBe(nu);
    lu('h1').groups = ['mort-vivant'] as Combatant['groups'];
    relire();
    expect(attaque(), 'un mort-vivant').toBe(nu - 20);
  });

  it.each([['combat-de-queue', ['attaque-caudale']], ['court-les-murs', ['grimpant']], ['juste-fureur', ['haine']], ['faim-noire', ['frenesie']]] as const)('« %s » donne %j', (talent, donnes) => {
    const nu = traits('h1');
    expect(nu).not.toEqual(expect.arrayContaining([...donnes]));
    doter('h1', talent);
    expect(traits('h1')).toEqual(expect.arrayContaining([...donnes]));
  });

  it('la queue porte une attaque de plus, et la perdre la retire', () => {
    const nu = attaques('h1').length;
    doter('h1', 'combat-de-queue');
    expect(attaques('h1')).toHaveLength(nu + 1);
    doter('h1');
    expect(attaques('h1')).toHaveLength(nu);
  });
});

describe('le squig et son gobelin', () => {
  const seul = (): boolean => {
    lu('h1').activeEffects = [];
    fireTurnStartTriggers(banc.getState, banc.setState, lu('h1'));
    draineEtapes(banc.getState, 20, () => 50);
    return toursImposes(lu('h1'), CATALOGUE).some(({ op }) => op.geste === 'errer');
  };
  beforeEach(() => {
    lu('h1').groups = ['squigs'] as Combatant['groups'];
    lu('h1').traits = [{ id: 'sans-dresseur' }] as Combatant['traits'];
    relire();
  });

  it('sans gobelin près de lui il va au hasard ; un gobelin à douze mètres le tient, plus loin non', () => {
    expect(seul()).toBe(true);
    doter('h2', 'chair-a-canon');
    expect(seul()).toBe(false);
    poser('h2', 12);
    expect(seul()).toBe(true);
  });

  it('un gobelin à l’aiguillon le tient à vingt-quatre mètres', () => {
    poser('h2', 16);
    doter('h2', 'chair-a-canon');
    expect(seul()).toBe(true);
    poserLInventaire(lu('h2'), [{ ...itemFromTrappingById('aiguillon-a-squigs', idsDeTest, undefined, undefined, CATALOGUE)!, equipped: true }]);
    recomputeLoadout(lu('h2'), CATALOGUE);
    relire();
    expect(seul()).toBe(false);
  });
});
