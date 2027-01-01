import { describe, it, expect } from 'vitest';
import { attackEnv, defenseEnv } from './environnement';
import { previewDefense } from './apercu';
import { resolveAttack } from './resolution';
import { battleRng, poserBattleRng } from '../battleRng';
import { initialNet } from '../etat';
import type { JeuDuNoyau } from '../machinerieDuNoyau';
import type { Get } from '../flowTypes';
import type { Scene } from '../monde/scene';
import { combattantDeTest, blessuresDeBase } from '../../engine/combattantDeTest.testkit';
import { desEnSuite } from '../../engine/dice.testkit';
import { attackModifiers, weaponReachPenalty } from '../../engine/modificateursDAttaque';
import { type AttackResult } from '../../engine/modeDeCombat';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { catalogueAvec } from '../../data/catalogueAvec.testkit';
import type { Combatant, LigneDeModificateur, Weapon } from '../../engine/types';
import { jeterLeD100 } from '../battleRng.testkit';

/**
 * La Parade contre un adversaire plus grand (`defense-contre-les-grosses-creatures`, posée par `defenseEnv`) et
 * l'Allonge en défense (`allonge-longueur-d-arme`, lue par `defenseTargetMods`), par la production, aux deux cœurs.
 * LDB 85 l.253, l.370 ; LDB 62 l.170 ; CRB 115 l.230, l.308 ; CRB 086 l.47 ; CRB 036 l.144
 */
const CAT_4E = catalogueAvec({}, { regles: {} });
const CAT_5E = catalogueAvec({}, { regles: {}, coeur: '5e' });
const CAT_4E_LONGUEUR = catalogueAvec({}, { regles: { 'combat-longueur-arme': true } });
const TAILLE = 'defense-contre-les-grosses-creatures';
const ALLONGE = 'allonge-longueur-d-arme';
const arme = (uid: string, reach: string): Weapon =>
  ({ label: uid, type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [], uid, hand: 'main', hands: 1, reach }) as Weapon;
const EPEE = arme('epee', 'Moyenne');
const LANCE = arme('lance', 'Longue');
const DAGUE = arme('dague', 'Très courte');
const IMPROVISEE = arme('improvisee', 'Variable');
const mk = (id: string, x: number, over: Parameters<typeof combattantDeTest>[0] = {}): Combatant =>
  combattantDeTest({ id, label: id, camp: 'ennemis', pos: { x, y: 1 }, wounds: blessuresDeBase(30), characteristics: { 'capacite-de-combat': 40 }, ...over });
/** Un pareur en (2, 1) : son Corps à corps passe son Esquive, sa meilleure défense est la Parade. */
const pareur = (over: Parameters<typeof combattantDeTest>[0] = {}) =>
  mk('d', 2, { weapons: [EPEE], characteristics: { 'capacite-de-combat': 50, agilite: 10 }, ...over });
const PLAINE = ({ id: 's', name: 's', dimensions: { w: 5, h: 3 }, ambiance: 'interieur', metresPerTile: 2, ambientLight: 'jour',
  layers: [{ z: 0, tiles: Array(15).fill('dalle') }], entities: [], dialogues: [], triggers: [], encounters: [] }) as unknown as Scene;
const etat = (cat: Catalogue, combattants: Combatant[]) =>
  (() => ({ scene: PLAINE, battle: { combatants: combattants, movementUsed: 0 }, facing: {}, gameTime: 720, catalogue: cat, net: initialNet(), suspendedCascades: [], ecrireAuJournal: () => {} })) as unknown as Get & (() => JeuDuNoyau);
const montants = (l: readonly LigneDeModificateur[]) => l.map((x) => ('value' in x ? x.value : 'dr' in x ? `DR ${x.dr}` : x.sens));
const de = (regle: string, l: readonly LigneDeModificateur[] | undefined) => montants((l ?? []).filter((x) => x.ref?.id === regle));
/** Les lignes de Taille de chaque mode de défense de `defenseur` contre `attaquant`. */
const parMode = (cat: Catalogue, attaquant: Combatant, defenseur: Combatant) => {
  const { parade, esquive } = defenseEnv(etat(cat, [attaquant, defenseur])(), defenseur, attaquant, defenseur.weapons[0]);
  return { parade: de(TAILLE, parade), esquive: de(TAILLE, esquive) };
};
/** Une attaque de mêlée résolue par la production (`resolveAttack`), dés posés (attaque, puis défense). */
const resoudre = (cat: Catalogue, attaquant: Combatant, cible: Combatant, w: Weapon, des: number[]): AttackResult => {
  const rng = battleRng();
  poserBattleRng({ ...desEnSuite(des, { borne: true, ensuite: 1 }), graine: () => 0 });
  try {
    return resolveAttack(etat(cat, [attaquant, cible]), attaquant, cible, w, jeterLeD100)!.res;
  } finally { poserBattleRng(rng); }
};
/** Les lignes d'Allonge de l'aperçu de défense `mode` de `defenseur`, parant de `parade` contre `contre`. */
const allongeEnDefense = (cat: Catalogue, mode: 'parade' | 'esquive', parade: Weapon, contre: Weapon) => {
  const d = pareur({ weapons: [parade] });
  return de(ALLONGE, previewDefense(d, { mode, parryWeapon: parade, vsWeapon: contre }, cat).modsDR);
};

describe('la Parade contre un adversaire plus grand', () => {
  const geant = mk('a', 1, { size: 'enorme', weapons: [EPEE] });

  it('un Moyen pare un Énorme : −4 DR au 4e, −2 DR au 5e ; l’Esquive, rien (LDB 85 l.370 ; CRB 115 l.230)', () => {
    expect(parMode(CAT_4E, geant, pareur())).toEqual({ parade: ['DR -4'], esquive: [] });
    expect(parMode(CAT_5E, geant, pareur())).toEqual({ parade: ['DR -2'], esquive: [] });
  });

  it('contre plus petit ou de même Taille, rien (LDB 85 l.370)', () => {
    expect([parMode(CAT_4E, mk('a', 1, { weapons: [EPEE] }), pareur()), parMode(CAT_4E, mk('a', 1, { size: 'petite', weapons: [EPEE] }), pareur())])
      .toEqual([{ parade: [], esquive: [] }, { parade: [], esquive: [] }]);
  });

  it('une Nuée, à l’attaque comme à la défense, ignore la règle (LDB 85 l.253 ; CRB 115 l.308)', () => {
    const nuee = mk('a', 1, { size: 'enorme', swarm: true, weapons: [EPEE] });
    expect([parMode(CAT_4E, nuee, pareur()), parMode(CAT_5E, nuee, pareur())]).toEqual([{ parade: [], esquive: [] }, { parade: [], esquive: [] }]);
    expect(parMode(CAT_4E, geant, pareur({ swarm: true }))).toEqual({ parade: [], esquive: [] });
  });

  it('le jet : la ligne paraît au détail résolu de la Parade, et à son aperçu (LDB 85 l.370 ; CRB 115 l.230)', () => {
    for (const [cat, attendu] of [[CAT_4E, ['DR -4']], [CAT_5E, ['DR -2']]] as const) {
      const d = resoudre(cat, geant, pareur(), EPEE, [1, 10]).defenderDetail!;
      expect([d.mode, ...de(TAILLE, d.modsDR)]).toEqual(['parade', ...attendu]);
      const lignes = defenseEnv(etat(cat, [geant, pareur()])(), pareur(), geant, EPEE);
      expect(de(TAILLE, previewDefense(pareur(), { mode: 'parade', parryWeapon: EPEE, vsWeapon: EPEE, defenseEnv: lignes }, cat).modsDR)).toEqual(attendu);
    }
  });

  it('témoin 4e de 6ae370e904 : vainqueur, DR net et dégâts inchangés, la Parade affiche son DR compté (LDB 85 l.370)', () => {
    const r = resoudre(CAT_4E, geant, pareur(), EPEE, [1, 10]);
    expect({ hit: r.hit, netSL: r.netSL, woundsLost: r.woundsLost, atk: r.attackerDetail!.sl }).toEqual({ hit: true, netSL: 2, woundsLost: 17, atk: 2 });
    const r2 = resoudre(CAT_4E, geant, pareur(), EPEE, [1, 20]);
    expect({ hit: r2.hit, netSL: r2.netSL, woundsLost: r2.woundsLost }).toEqual({ hit: true, netSL: 3, woundsLost: 19 });
    expect([r.defenderDetail!.sl, r2.defenderDetail!.sl], 'le DR affiché est celui qui s’oppose').toEqual([r.attackerDetail!.sl - r.netSL, r2.attackerDetail!.sl - r2.netSL]);
  });
});

describe('l’Allonge en défense', () => {
  it('au 5e, la lance qui pare une dague gagne +1 DR ; en Esquive, rien (CRB 086 l.47 ; CRB 036 l.144)', () => {
    expect([allongeEnDefense(CAT_5E, 'parade', LANCE, DAGUE), allongeEnDefense(CAT_5E, 'esquive', LANCE, DAGUE)]).toEqual([['DR 1'], []]);
  });

  it('au 4e, rien, l’option Longueur d’arme comprise (LDB 62 l.170)', () => {
    expect([allongeEnDefense(CAT_4E, 'parade', LANCE, DAGUE), allongeEnDefense(CAT_4E_LONGUEUR, 'parade', LANCE, DAGUE)]).toEqual([[], []]);
  });

  it('la dague qui pare une lance, ou une longueur inconnue, n’affirme rien (CRB 086 l.47)', () => {
    expect([allongeEnDefense(CAT_5E, 'parade', DAGUE, LANCE), allongeEnDefense(CAT_5E, 'parade', IMPROVISEE, DAGUE), allongeEnDefense(CAT_5E, 'parade', LANCE, IMPROVISEE)])
      .toEqual([[], [], []]);
  });

  it('le jet au 5e : la Parade à la lance contre la dague porte +1 DR au détail résolu (CRB 086 l.47)', () => {
    const d = resoudre(CAT_5E, mk('a', 1, { weapons: [DAGUE] }), pareur({ weapons: [LANCE] }), DAGUE, [50, 50]).defenderDetail!;
    expect([d.mode, ...de(ALLONGE, d.modsDR)]).toEqual(['parade', 'DR 1']);
  });

  it('au 5e, l’option Longueur d’arme ne joue pas : la dague qui attaque une lance ne perd rien ; au 4e, −10 (LDB 62 l.170 ; CRB 086 l.47)', () => {
    const malus = (cat: Catalogue) => {
      const attaquant = mk('a', 1, { weapons: [DAGUE] });
      const cible = pareur({ weapons: [LANCE] });
      const { env } = attackEnv(etat(cat, [attaquant, cible]), attaquant, cible, DAGUE);
      const m = attackModifiers(attaquant, cible, DAGUE, { kind: 'melee', env }, cat);
      return de(ALLONGE, [...m.mods, ...m.modsDR]);
    };
    const cat5eLongueur = catalogueAvec({}, { regles: { 'combat-longueur-arme': true }, coeur: '5e' });
    expect([malus(CAT_4E_LONGUEUR), malus(cat5eLongueur), weaponReachPenalty(DAGUE, LANCE, cat5eLongueur)]).toEqual([[-10], [], null]);
  });
});
