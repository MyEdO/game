/**
 * Le pouvoir qu'un objet laisse choisir à son porteur : la branche retenue confère son Talent jusqu'à la fin du Tour, l'usage
 * se paie, et le choix s'ouvre en combat comme hors combat. ADE II 21 l.464, l.501
 */
import { describe, expect, it } from 'vitest';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { idDeFixtureSousCatalogue, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import type { Flow } from '../data/schemas/defs-scenes/effets';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { hasCondition } from '../engine/conditions';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { ditParLeGeste, ouvrirLeBanc, type Banc } from './banc.testkit';
import { draineCascade } from './cascade.testkit';
import type { BattleState } from './etatDeBataille';
import { poserLInventaire } from '../engine/items/pose';
import { emptyScene } from './monde/sceneNeuve';

type Objet = NonNullable<LivreDeTest['trappings.json']>[number];
const source = { book: 'livre-du-banc', page: 1 };
const objet = (id: string, consumable: Flow): Objet => ({
  id, type: 'trappings', label: id, accord: 'masculin', categorie: 'trapping', subType: null, availability: null, qualities: [], price: null, source,
  consumable: consumable as never, recharge: { heures: 24 },
});
const TALENTS = catalogueAvec({ 'talents.json': [{ id: 'botte-secrete', type: 'talents', label: 'Botte secrète', max: 1, source }] as never });
const TALENT = idDeFixtureSousCatalogue('talent', 'botte-secrete', undefined, TALENTS);
const catalogue = catalogueAvec({
  'talents.json': [{ id: 'botte-secrete', type: 'talents', label: 'Botte secrète', max: 1, source }] as never,
  'trappings.json': [
    objet('anneau-de-guerre', { kind: 'si', condition: { kind: 'roundDeCombat' }, alors: {
      kind: 'choix', invite: 'Botte secrète ?',
      options: [
        { id: 'oui', label: 'Oui', flow: { kind: 'effet', effet: { type: 'ops', ops: [{ op: 'grantTalent', talent: { id: TALENT }, jusquALaFinDuTourDuPorteur: true }] } } },
        { id: 'non', label: 'Non', flow: { kind: 'effet', effet: { type: 'ops', ops: [{ op: 'condition', id: { id: 'a-terre' } }] } } },
      ],
    } }),
    objet('coupe', {
      kind: 'choix', invite: 'Boire cul sec ?',
      options: [
        { id: 'oui', label: 'Oui', flow: { kind: 'effet', effet: { type: 'ops', ops: [{ op: 'condition', id: { id: 'sonne' } }] } } },
        { id: 'non', label: 'Non', flow: { kind: 'effet', effet: { type: 'ops', ops: [{ op: 'condition', id: { id: 'a-terre' } }] } } },
      ],
    }),
  ],
});

/** Un héros porteur de `trappingId`, en combat à son Tour ou au repos. */
function monter(trappingId: string, enCombat: boolean): Banc {
  const h = combattantDeTest({ id: 'h', label: 'Hans', camp: 'groupe', pos: { x: 1, y: 0 } });
  poserLInventaire(h, [{ ...itemFromTrappingById(trappingId, idsDeTest, undefined, undefined, catalogue)!, uid: 'objet' }]);
  const banc = ouvrirLeBanc({ catalogue, etat: { party: [h], gameTime: 720 } });
  if (!enCombat) return banc;
  const ennemi = combattantDeTest({ id: 'e', label: 'Orque', camp: 'ennemis', pos: { x: 6, y: 0 } });
  const order = ['h', 'e'];
  banc.setState({ mode: 'battle', scene: emptyScene('scene-test'), battle: {
    combatants: [h, ennemi], order, baseOrder: order, turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(),
    movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
  } as unknown as BattleState });
  return banc;
}
const porteur = (banc: Banc) => (banc.getState().battle?.combatants ?? banc.getState().party).find((c) => c.id === 'h')!;
const user = (banc: Banc) => ditParLeGeste(banc, () => banc.actions.utiliserLObjet('objet')).refus;
/** Tranche par `cle` les choix offerts, et rend les genres d'étape parcourus. */
const trancher = (banc: Banc, cle: string): string[] => draineCascade(banc.getState, 20, undefined, () => cle);
const botte = (banc: Banc): boolean => !!porteur(banc).activeEffects?.some((e) => e.grantedTalent?.talentId === TALENT);

describe('le pouvoir au choix du porteur', () => {
  it('en combat, la branche retenue confère son Talent jusqu’à la fin du Tour du porteur, et le pouvoir se recharge', () => {
    const banc = monter('anneau-de-guerre', true);
    expect(user(banc)).toBeNull();
    expect(trancher(banc, 'oui')).toEqual(['choixDeclenche']);
    expect([botte(banc), hasCondition(porteur(banc), 'a-terre')]).toEqual([true, false]);
    expect(banc.getState().battle!.acted, 'le pouvoir ne coûte pas l’Action').toBe(false);
    expect(user(banc)).toMatchObject({ motif: 'objetEnRecharge', heures: 24 });
    banc.actions.terminerLeTour(); // l'Action intacte arme d'abord la fin du Tour
    banc.actions.terminerLeTour();
    expect(botte(banc)).toBe(false);
  });

  it('l’autre branche se joue quand la première est déclinée', () => {
    const banc = monter('anneau-de-guerre', true);
    user(banc);
    trancher(banc, 'non');
    expect([botte(banc), hasCondition(porteur(banc), 'a-terre')]).toEqual([false, true]);
  });

  it('hors combat, un pouvoir de combat se refuse sans se dépenser', () => {
    const banc = monter('anneau-de-guerre', false);
    expect(user(banc)).toMatchObject({ motif: 'consommableSansEffet' });
    expect(porteur(banc).items![0].usagesDePouvoir).toBeUndefined();
  });

  it.each([['oui', [true, false]], ['non', [false, true]]] as const)('hors combat, le choix s’ouvre au porteur : %s', (cle, etats) => {
    const banc = monter('coupe', false);
    expect(user(banc)).toBeNull();
    expect(trancher(banc, cle)).toHaveLength(1);
    expect([hasCondition(porteur(banc), 'sonne'), hasCondition(porteur(banc), 'a-terre')]).toEqual(etats);
  });
});
