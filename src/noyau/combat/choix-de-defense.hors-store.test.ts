/**
 * La défense retenue, sa valeur et la posture défensive, par la production : la fenêtre de Défense (`maybeOpenDefense`),
 * la résolution (`resolveAttack`), la manœuvre (`resolveManeuver`), l'offre et le geste « Sur la défensive ».
 * LDB 13 l.108-110, l.135 ; LDB 14 l.44, l.82 ; LDB 62 l.294 ; CRB 034 l.43-45
 */
import { describe, expect, it } from 'vitest';
import { ouvrirLeBanc, type Banc } from '../banc.testkit';
import { advanceTurn } from './passageDuTour';
import { resolveAttack } from './resolution';
import { defenseEnCours } from './oppositionDuCoup';
import { ouvrirLaDefense, reglerLaReaction } from '../defenseReactive.testkit';
import { faitsDuLieu } from '../faitsDuLieu';
import { PASSE } from '../laissezPasser.testkit';
import { jeterLeD100 } from '../battleRng.testkit';
import { reactionDe, resolveManeuver, valeurDeLaZone } from '../combatManeuvers';
import { competencesDeDefense } from './choixDeDefense';
import { fenetreDeDefense } from '../fenetreDeDefense';
import { poserBattleRng } from '../battleRng';
import type { Scene } from '../monde/scene';
import { terrainDeTest } from '../monde/sceneCatalogue.testkit';
import { rollLine, type RollLineParts } from '../ligneDeJet';
import { catalogueAvec, sourceDuCoeur } from '../../data/catalogueAvec.testkit';
import { entreeDe, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { blessuresDeBase, combattantDeTest } from '../../engine/combattantDeTest.testkit';
import { desEnSuite } from '../../engine/dice.testkit';
import { ligneDe } from '../../engine/modLine.testkit';
import type { Coeur } from '../../engine/modeleDeProgression';
import { ligneDeRegle, refDeRegle } from '../../engine/reglesChiffrees';
import { evaluateTest, cibleDuTest } from '../../engine/tests';
import type { Combatant, LigneDeModificateur, LigneDeSource, Weapon } from '../../engine/types';
import { offresDeLActif } from '../verbesDeLaBarre';
import type { BattleState } from '../etatDeBataille';

const COEURS: readonly Coeur[] = ['4e', '5e'];
const NEIGE = refDeRegle('neige-eau-terrain-difficile');
const NOIR = refDeRegle('cible-dissimulee');
type Terrain = 'pre-du-banc' | 'neige-du-banc';
type Lumiere = 'jour' | 'tenebres';
const POSTURE = refDeRegle('sur-la-defensive');
const SOUFFLE_PARE = 'souffle-pare-du-banc';
const catalogue = (coeur: Coeur, regles: Record<string, boolean> = {}): Catalogue => catalogueAvec({
  'terrains.json': [terrainDeTest('pre-du-banc'), terrainDeTest('neige-du-banc', { terrainDifficile: 'profond' })],
  'maneuvers.json': [{
    id: SOUFFLE_PARE, type: 'maneuvers', label: 'Souffle du banc', kind: 'souffle', activation: 'free', coutEnAvantage: 0, stat: 'capacite-de-tir', defense: 'parade',
    ciblage: 'zone', range: { plus: 20 }, blast: { plus: 2 }, source: sourceDuCoeur(coeur), rendu: { id: 'souffle' },
    effects: [{ trigger: 'onHit', on: 'victime', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'wounds', amount: { indiceOf: true }, ignoreTB: false, ignoreAP: false }] } } }],
  }],
} as never, { regles, coeur });

const EPEE = { label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [], uid: 'epee', hand: 'main', hands: 1, reach: 'Moyenne' } as Weapon;
const BOUCLIER_EN_MAIN = { label: 'Bouclier', type: 'melee', damage: { plusBF: true, flat: 0 }, qualities: [{ id: 'protectrice', value: 2 }], uid: 'bouclier', hand: 'main', hands: 1, reach: 'Moyenne' } as Weapon;
const ARC = { label: 'Arc', type: 'distance', damage: { plusBF: false, flat: 4 }, range: 60, qualities: [], uid: 'arc' } as Weapon;
/** Il esquive un peu mieux qu'il ne pare : une circonstance de l'Esquive renverse le choix. */
const VIF = { characteristics: { 'capacite-de-combat': 40, agilite: 45, initiative: 30, endurance: 30, force: 30, sociabilite: 30, intelligence: 30, 'force-mentale': 30, dexterite: 30, 'capacite-de-tir': 40 } };
const pion = (id: string, camp: Combatant['camp'], x: number, over: Parameters<typeof combattantDeTest>[0] = {}): Combatant =>
  combattantDeTest({ id, label: id, camp, pos: { x, y: 1 }, movement: 4, weapons: [EPEE], wounds: blessuresDeBase(40), ...VIF, ...over });

/** Le combat de `tous` sur un sol `terrain` sous `lumiere`, au tour du premier. */
function ouvrir(cat: Catalogue, { terrain = 'pre-du-banc', lumiere = 'jour' }: { terrain?: Terrain; lumiere?: Lumiere }, ...tous: Combatant[]) {
  const banc = ouvrirLeBanc({ catalogue: cat });
  const order = tous.map((c) => c.id);
  const scene = { id: 's', name: 's', dimensions: { w: 30, h: 3 }, ambiance: 'exterieur', metresPerTile: 2, ambientLight: lumiere,
    layers: [{ z: 0, tiles: Array<string>(90).fill(terrain) }], entities: [], dialogues: [], triggers: [], encounters: [] } as unknown as Scene;
  banc.setState({ scene, mode: 'battle', gameTime: 720, party: tous.filter((c) => c.camp === 'groupe'), pendingCascade: null, battle: {
    combatants: tous, order, baseOrder: order, turn: 0, round: 1, acted: false, action: null, movementUsed: 0, movedPreAction: false, reachable: new Map(), log: [], over: null, zones: [],
  } as unknown as BattleState });
  return { banc, de: (id: string) => banc.getState().battle!.combatants.find((c) => c.id === id)! };
}
/** Toutes les lignes d'un jet monté, celles que sa Difficulté composée porte comprises. */
const lignes = (m: Partial<Pick<RollLineParts, 'mods' | 'modsDR' | 'difficultyParts'>> & { sources?: readonly LigneDeSource[] }): LigneDeModificateur[] =>
  [...(m.mods ?? []), ...(m.modsDR ?? []), ...(m.difficultyParts ?? []), ...(m.sources ?? [])];
/** La fenêtre de Défense que l'attaque de `e` à l'arme `arme` ouvre à `h`. */
const fenetre = (cat: Catalogue, terrain: Terrain, arme: Weapon, h: Combatant, lumiere?: Lumiere) => {
  const duel = ouvrir(cat, { terrain, lumiere }, pion('e', 'ennemis', 3, { weapons: [arme], engagedWith: [h.id] }), { ...h, engagedWith: ['e'] });
  poserBattleRng({ ...desEnSuite([40], { borne: true, ensuite: 1 }), graine: () => 0 });
  ouvrirLaDefense(duel.banc.getState, duel.banc.setState, duel.de('e'), duel.de('h'), arme, { passe: PASSE });
  return { ...duel, pd: () => defenseEnCours(duel.banc.getState())! };
};
const jeuDActif = (banc: Banc) => { const s = banc.getState(); const battle = s.battle!; return { active: battle.combatants.find((c) => c.id === battle.order[battle.turn])!, battle, scene: s.scene, gameTime: s.gameTime, state: s }; };
const offresDePosture = (banc: Banc) => offresDeLActif(jeuDActif(banc)).filter((o) => o.actionId === 'defensive');

describe.each(COEURS)('la meilleure défense lit les lignes de son jet, cœur %s (LDB 14 l.82, l.182 ; CRB 036 l.151)', (coeur) => {
  const cat = catalogue(coeur);
  /** Il pare un peu mieux qu'il n'esquive : l'obscurité, qui pèse sur la seule Parade, renverse le choix. */
  const PAREUR = { characteristics: { ...VIF.characteristics, 'capacite-de-combat': 45, agilite: 40 } };
  const ligneDuNoir = (['combat-rapproche-dans-le-noir', 'obscurite'] as const).map((cle) => ligneDeRegle('cible-dissimulee', cle, { canal: 'melee' }, cat)).find((l) => l !== null)!;
  const CAS = [['jour', 'parade'], ['tenebres', 'esquive']] as const;

  it('contre une attaque de mêlée : la Parade au jour, l’Esquive dans le noir, à la fenêtre du héros comme au jet de la machine', () => {
    for (const [lumiere, mode] of CAS) {
      const f = fenetre(cat, 'pre-du-banc', EPEE, pion('h', 'groupe', 4, PAREUR), lumiere);
      expect(f.pd().mode, lumiere).toBe(mode);
      const machine = ouvrir(cat, { lumiere }, pion('h', 'groupe', 3), pion('e', 'ennemis', 4, { aiControlled: true, ...PAREUR }));
      poserBattleRng({ ...desEnSuite([30, 60], { borne: true, ensuite: 1 }), graine: () => 0 });
      expect(resolveAttack(machine.banc.getState, machine.de('h'), machine.de('e'), EPEE, jeterLeD100)!.res.defenderDetail!.base, lumiere).toBe(PAREUR.characteristics[mode === 'esquive' ? 'agilite' : 'capacite-de-combat']);
    }
  });

  it('contre un tir : même choix, et l’arme qui s’y oppose est rendue l’Esquive fût-elle retenue (LDB 62 l.294 ; LDB 14 l.44 ; CRB 087 l.34-36)', () => {
    for (const [lumiere, mode] of CAS) {
      const f = fenetre(cat, 'pre-du-banc', ARC, pion('h', 'groupe', 4, { weapons: [BOUCLIER_EN_MAIN], ...PAREUR }), lumiere);
      expect([f.pd().mode, f.pd().parryWeaponUid], lumiere).toEqual([mode, BOUCLIER_EN_MAIN.uid]);
    }
  });

  it('contre une manœuvre : l’étape du héros porte la ligne de l’obscurité, et la machine estime plus haut qui s’y tient', () => {
    const jouer = (lumiere: Lumiere) => {
      const { banc, de } = ouvrir(cat, { lumiere }, pion('e', 'ennemis', 3), pion('h', 'groupe', 6));
      const def = entreeDe('maneuvers', SOUFFLE_PARE, cat)!;
      const valeur = valeurDeLaZone(banc.getState(), de('e'), def, 8, de('h'), faitsDuLieu(banc.getState))!;
      resolveManeuver(banc.getState, banc.setState, PASSE, de('e'), def, 8, evaluateTest(20, cibleDuTest(40)), 0, de('h'));
      const etape = banc.getState().pendingCascade!.participants.find((x) => x.kind === 'defenseDeManoeuvre')!;
      return { valeur, noir: ligneDe(lignes(etape), NOIR) };
    };
    const [jour, noir] = [jouer('jour'), jouer('tenebres')];
    expect(jour.noir).toBeUndefined();
    expect(noir.noir).toMatchObject(ligneDuNoir);
    expect(noir.valeur).toBeGreaterThan(jour.valeur);
  });
});

it.each([['4e', -10], ['5e', 0]] as const)('cœur %s : la réaction d’Initiative porte les États de qui résiste, sa base nue départage (LDB 16 l.13 ; LDB 12 l.160)', (coeur, malus) => {
  const { banc, de } = ouvrir(catalogue(coeur), {}, pion('e', 'ennemis', 3), pion('h', 'groupe', 6));
  const ligneDuJet = (h: Combatant) => reactionDe(banc.getState(), de('e'), h, 'init')!.ligne;
  const sain = ligneDuJet(de('h')), sonne = ligneDuJet({ ...de('h'), conditions: [{ id: 'sonne', value: 1 }] });
  expect([sonne.target - sain.target, sonne.base - sain.base]).toEqual([malus, 0]);
});

it('au cœur 4e, le sol profond pèse sur l’Esquive opposée à une manœuvre (LDB 14 l.82)', () => {
  const cat = catalogue('4e');
  const neige = (terrain: Terrain) => {
    const { banc, de } = ouvrir(cat, { terrain }, pion('e', 'ennemis', 3), pion('h', 'groupe', 6));
    return ligneDe(lignes(reactionDe(banc.getState(), de('e'), de('h'), 'esquive')!.ligne), NEIGE);
  };
  expect(neige('pre-du-banc')).toBeUndefined();
  expect(neige('neige-du-banc')).toMatchObject(ligneDeRegle('neige-eau-terrain-difficile', 'esquive-en-terrain-profond', undefined, cat)!);
});

describe.each(COEURS)('la posture défensive, cœur %s (LDB 13 l.108-110 ; CRB 034 l.43-45)', (coeur) => {
  const cat = catalogue(coeur);
  const ligneDePosture = ligneDeRegle('sur-la-defensive', 'sur-la-defensive', undefined, cat)!;
  const MAGE = { skills: [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 10 }] } as Partial<Combatant>;

  it('s’offre une fois par Compétence de défense, le Charme du 4e compris (LDB 09 l.103-108), et l’offre jouée est celle que le porteur tient', () => {
    const { banc, de } = ouvrir(cat, {}, pion('h', 'groupe', 3), pion('e', 'ennemis', 4));
    const offres = offresDePosture(banc);
    expect(offres.map((o) => o.args.competenceDeDefense)).toEqual(['corps-a-corps', 'esquive', ...(coeur === '4e' ? ['charme'] : [])]);
    expect(offres.every((o) => o.gate.ok)).toBe(true);
    banc.getState().prendreLaDefensive('esquive');
    expect([de('h').defensiveStance, banc.getState().battle!.acted]).toEqual([{ id: 'esquive' }, true]);
  });

  it('une Compétence dont il ne se défend pas ne paie rien', () => {
    const { banc, de } = ouvrir(cat, {}, pion('h', 'groupe', 3), pion('e', 'ennemis', 4));
    banc.getState().prendreLaDefensive('ragot' as never);
    expect([de('h').defensiveStance, banc.getState().battle!.acted]).toEqual([undefined, false]);
  });

  it('ne compte qu’aux défenses de la Compétence choisie, et change la meilleure défense', () => {
    const [sans, enParade, enEsquive] = [undefined, { id: 'corps-a-corps' }, { id: 'esquive' }].map((defensiveStance) => {
      const f = fenetre(cat, 'pre-du-banc', EPEE, pion('h', 'groupe', 4, defensiveStance ? { defensiveStance } : {}));
      const lire = (mode: 'parade' | 'esquive') => { reglerLaReaction(f.banc.getState, mode); return ligneDe(lignes(fenetreDeDefense(f.banc.getState())!.jet!), POSTURE); };
      return { mode: f.pd().mode, parade: lire('parade'), esquive: lire('esquive') };
    });
    expect(ligneDePosture).toMatchObject(coeur === '4e' ? { value: 20 } : { dr: 2 });
    expect(sans).toEqual({ mode: 'esquive', parade: undefined, esquive: undefined });
    expect(enParade).toMatchObject({ mode: 'parade', parade: ligneDePosture, esquive: undefined });
    expect(enEsquive).toMatchObject({ mode: 'esquive', parade: undefined, esquive: ligneDePosture });
  });

  it('compte au jet d’une manœuvre et au Contre-sort de sa Compétence, jamais à un Test qui n’est pas défensif', () => {
    const { banc, de } = ouvrir(cat, {}, pion('e', 'ennemis', 3), pion('h', 'groupe', 6, { ...MAGE, defensiveStance: { id: 'esquive' } }));
    expect(ligneDe(lignes(reactionDe(banc.getState(), de('e'), de('h'), 'esquive')!.ligne), POSTURE)).toMatchObject(ligneDePosture);
    const langue = competencesDeDefense(banc.getState().battle!, de('h'), cat).find((r) => r.id === 'langue')!;
    de('h').defensiveStance = langue;
    const jet = (enDefense?: true) => rollLine({ actor: de('h'), test: { skill: langue, ...(enDefense ? { enDefense } : {}) }, difficulty: 'intermediaire' }, cat);
    expect(ligneDe(lignes(jet(true)), POSTURE)).toMatchObject(ligneDePosture);
    expect(ligneDe(lignes(jet()), POSTURE)).toBeUndefined();
  });

  it('tient jusqu’au début du tour suivant de son porteur', () => {
    const { banc, de } = ouvrir(cat, {}, pion('h', 'groupe', 3), pion('e', 'ennemis', 20));
    banc.getState().prendreLaDefensive();
    expect(de('h').defensiveStance, 'sans argument : la Compétence de sa meilleure défense').toEqual({ id: 'esquive' });
    advanceTurn(banc.getState, banc.setState);
    expect([banc.getState().battle!.turn, de('h').defensiveStance], 'le tour de l’adversaire').toEqual([1, { id: 'esquive' }]);
    advanceTurn(banc.getState, banc.setState);
    banc.getState().fenetreValider('debutDuRound');
    expect([banc.getState().battle!.round, banc.getState().battle!.turn, de('h').defensiveStance], 'son tour suivant').toEqual([2, 0, undefined]);
  });

  it('règle optionnelle éteinte : aucune offre, et le geste ne paie rien', () => {
    const { banc, de } = ouvrir(catalogue(coeur, { 'combat-sur-la-defensive': false }), {}, pion('h', 'groupe', 3), pion('e', 'ennemis', 4));
    expect(offresDePosture(banc)).toEqual([]);
    banc.getState().prendreLaDefensive('esquive');
    expect([de('h').defensiveStance, banc.getState().battle!.acted]).toEqual([undefined, false]);
  });
});
