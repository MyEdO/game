/**
 * La réaction de Porte-Bouclier dans la fenêtre de Défense (`AA 86 l.79`, variante « Avantage de groupe ») : une fois
 * par Round, 2 Avantages, Dégâts ou poussée ; ses refus se lisent par `fenetreDeDefense(...).porteBouclier`.
 */
import { elanFixe } from '../engine/elan.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { initialNet } from './etat';
import { type BattleState } from './etatDeBataille';
import { openAttackCascade } from './combat/attaque';
import { seedBattleRng } from './battleRng';
import { fenetreDeDefense } from './fenetreDeDefense';
import { fenetreADessiner } from '../hote/gestes';
import { testScene } from '../scenes/scene.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { weaponFromItem } from '../engine/items/lots';
import type { Combatant, Weapon } from '../engine/types';
import { blessuresSurLeProfil, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { defenseEnCours } from './combat/oppositionDuCoup';
import { idDeLaDefense } from './defenseReactive.testkit';
import { lancerLAttaque } from './attaque.testkit';
import { fixtureText } from '../i18n/fixtureText';

const CATALOGUE = catalogueDeTest(livreDe(catalogueDuBanc({ 'combat-aa-avantage-groupe': true })));
let banc: Banc;
beforeEach(() => {
  banc = ouvrirLeBanc({ catalogue: CATALOGUE });
});
const g = () => banc.getState();

const chars = { 'capacite-de-combat': 45, 'capacite-de-tir': 50, force: 35, endurance: 35, initiative: 30, agilite: 40, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 40 };
const mk = (id: string, camp: 'groupe' | 'ennemis', pos: { x: number; y: number }, weapons: Weapon[], over: Partial<Combatant> = {}): Combatant =>
  (blessuresSurLeProfil({ id, name: id, label: id, camp, characteristics: { ...chars }, conditions: [], engagedWith: [], skills: [], talents: [],
    weapons, advantage: elanFixe(0), size: 'moyenne', pos, wounds: blessuresDeBase(18),
    armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 }, movement: 4, ...over }) as unknown as Combatant);
const epee: Weapon = { name: 'Épée', label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 0, bare: true }, uid: 'ep', qualities: [] } as unknown as Weapon;
const bouclier: Weapon = { ...weaponFromItem(itemFromTrappingById('bouclier', idsDeTest, undefined, undefined, CATALOGUE)!, undefined, undefined, undefined, CATALOGUE), uid: 'sh', hand: 'secondaire' };

/** L'ennemi frappe le héros Porte-Bouclier qui pare au bouclier ; `avantage` dans la réserve des alliés, `projete`
 *  sur le héros (la même valeur hors de la fenêtre où une op a écrit la projection avant `reconcileAdvantageToPool`). */
function ouvrirLaDefense(avantage: number, dejaUtilise = false, projete = avantage, { times = 1, parade = 'sh' } = {}): void {
  seedBattleRng(7);
  const ennemi = mk('e', 'ennemis', { x: 1, y: 0 }, [epee]);
  const heros = mk('h', 'groupe', { x: 0, y: 0 }, [epee, bouclier], {
    talents: [{ talentId: 'porte-bouclier', times }], advantage: elanFixe(projete), usedShieldReactionRound: dejaUtilise,
  } as Partial<Combatant>);
  const battle = {
    combatants: [ennemi, heros], order: [ennemi.id, heros.id], baseOrder: [ennemi.id, heros.id],
    turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(),
    movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
    advantagePools: { groupe: avantage, ennemis: 0 },
  } as unknown as BattleState;
  banc.setState({ battle, mode: 'battle', scene: testScene(), pendingCascade: null, net: { ...initialNet(), mode: 'local', mySeat: 0, gmSeat: 0, ownership: {} } });
  openAttackCascade(g, banc.setState, { attackerId: ennemi.id, targetId: heros.id, location: null, result: null, weaponUid: 'ep' }, fixtureText('Attaque'), 'action/attaquer');
  lancerLAttaque(g());
  g().jetValider('cascade');
  expect(defenseEnCours(g()), 'chemin : la Défense du héros s’ouvre').toBeTruthy();
  g().jetRegler('cascade', 'reaction', 'parade', idDeLaDefense(g()));
  g().jetRegler('cascade', 'armeDeParade', parade, idDeLaDefense(g()));
}

const refus = () => Object.fromEntries(fenetreDeDefense(g())!.porteBouclier!.options.map((o) => [String(o.valeur), o.refus]));

describe('fenêtre de Défense — Porte-Bouclier (AA 86 l.79)', () => {
  it('2 Avantages, bouclier en parade : Dégâts et poussée s’offrent avant le jet, au coût annoncé', () => {
    ouvrirLaDefense(2);
    const f = fenetreDeDefense(g())!;
    expect(f.porteBouclier, 'la parade au bouclier ouvre la réaction').not.toBeNull();
    const geste = fenetreADessiner(g())!.gestes.find((x) => x.cle === 'jetRegler@cascade#porteBouclier')!;
    expect([f.porteBouclier!.libelle, geste.libelle], 'l’écran dit le coût').toEqual(['Porte-bouclier (2 Av.)', 'Porte-bouclier (2 Av.)']);
    expect(refus()).toEqual({ null: null, degats: null, repousser: null });
  });

  it('moins de 2 Avantages : la réaction se refuse, et dit le coût', () => {
    ouvrirLaDefense(1);
    expect(refus()).toMatchObject({ degats: { motif: 'elanInsuffisant', qui: 'h', cout: 2, avantage: 1 }, repousser: { motif: 'elanInsuffisant', qui: 'h', cout: 2, avantage: 1 } });
  });

  it('la réserve du camp fait foi (AA 84 l.29), pas la projection du héros : celle que dépense la réaction', () => {
    ouvrirLaDefense(2, false, 0);
    expect(refus()).toEqual({ null: null, degats: null, repousser: null });
    ouvrirLaDefense(1, false, 3);
    expect(refus().repousser).toEqual({ motif: 'elanInsuffisant', qui: 'h', cout: 2, avantage: 1 });
  });

  it('une fois par Round : déjà jouée ce Round, elle se refuse', () => {
    ouvrirLaDefense(2, true);
    expect(refus()).toMatchObject({ degats: { motif: 'bouclierUtilise' }, repousser: { motif: 'bouclierUtilise' } });
  });

  it.each([['au bouclier', 'sh', 1], ['à l’épée', 'ep', 0]] as const)('la parade %s réussie compte %s : %i DR par niveau du Talent (LDB 10 l.34)', (_nom, parade, parNiveau) => {
    const dr = (times: number): number => {
      ouvrirLaDefense(0, false, 0, { times, parade });
      g().jetLancer('cascade', idDeLaDefense(g()));
      g().jetImposerLeResultat('cascade', 11, idDeLaDefense(g()));
      const result = defenseEnCours(g())!.result!.defenderDetail!;
      expect(result.success, 'prémisse : la parade est réussie').toBe(true);
      return result.sl;
    };
    expect(dr(3) - dr(1)).toBe(2 * parNiveau);
  });

  it('après le jet : la poussée ne se règle plus, les Dégâts exigent une Défense gagnée', () => {
    ouvrirLaDefense(2);
    g().jetLancer('cascade', idDeLaDefense(g()));
    g().jetImposerLeResultat('cascade', 99, idDeLaDefense(g()));
    const r = refus();
    expect([r.repousser, r.degats, r.null]).toEqual([
      { motif: 'jetFerme', fermeture: 'jetLance' }, { motif: 'defenseNonGagnee', geste: 'degats' }, { motif: 'jetFerme', fermeture: 'jetLance' },
    ]);
  });
});
