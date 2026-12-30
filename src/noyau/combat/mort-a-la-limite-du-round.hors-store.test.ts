/**
 * La mort qu'un crochet de fin de Round inflige à un héros à Destin tient la limite de Round jusqu'à son choix, puis la
 * rend : une seule fenêtre, un seul Point, le Round suivant ouvert et ses décomptes joués une fois. LDB 17 l.29-32
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { catalogueAvec } from '../../data/catalogueAvec.testkit';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { blessuresDeBase, combattantDeTest } from '../../engine/combattantDeTest.testkit';
import { hasCondition } from '../../engine/conditions';
import { poserLEtat } from '../../engine/poseDesEtats';
import { engage } from '../../engine/engagement';
import type { Combatant } from '../../engine/types';
import { ouvrirLeBanc, type Banc } from '../banc.testkit';
import { lesDesA } from '../battleRng.testkit';
import { avanceEtapeCascade } from '../cascade.testkit';
import { advanceTurn } from './passageDuTour';
import { etatDeTourNeuf } from './tour';
import { emptyScene } from '../monde/sceneNeuve';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ graine: 1, desFixes: true }); });

const lu = (id: string): Combatant => banc.getState().battle!.combatants.find((c) => c.id === id)!;

/** Le dernier tour du Round 1 : le héros à 0 Blessure et 2 Points de Destin, au Bonus d'Endurance de 1 (LDB 18 l.23), son compagnon, deux adversaires. */
function auDernierTour(preparer: (h: Combatant, adverse: Combatant, cat: Catalogue) => void): void {
  const cat = catalogueAvec({}, { regles: {}, coeur: '4e' });
  banc.recomposer(cat);
  const [h, a, e, f] = [['heros', 'groupe'], ['compagnon', 'groupe'], ['adverse', 'ennemis'], ['second', 'ennemis']]
    .map(([id, camp]) => combattantDeTest({ id, camp: camp as Combatant['camp'], fate: 2, characteristics: { endurance: 10 }, wounds: blessuresDeBase(30, id === 'heros' ? 0 : 30) }));
  preparer(h, e, cat);
  const order = [e.id, f.id, a.id, h.id];
  banc.setState({
    party: [h, a], mode: 'battle', scene: emptyScene('limite'),
    battle: { ...etatDeTourNeuf(), acted: true, movementUsed: 3, combatants: [h, a, e, f], order, baseOrder: [...order], turn: 3, round: 1, log: [], over: null },
  });
}

/** Franchit le Round, chaque dé à 100, et tranche chaque Destin par `survivre` ; rend les fenêtres de Destin vues. */
function franchir(): { source: string; cause: string }[] {
  const fenetres: { source: string; cause: string }[] = [];
  lesDesA(10, 100, () => advanceTurn(banc.getState, banc.setState));
  for (let i = 0; i < 40; i++) {
    const { pendingCascade, pendingFateSave } = banc.getState();
    if (pendingFateSave) {
      fenetres.push({ source: pendingFateSave.source, cause: pendingFateSave.cause!.genre });
      banc.getState().fenetreChoisir('destin', 'issue', 'survivre');
    } else if (pendingCascade) avanceEtapeCascade(banc.getState, () => 100);
    else break;
  }
  return fenetres;
}

const empoisonner = (h: Combatant, _e: Combatant, cat: Catalogue) => { poserLEtat(h, 'empoisonne', 1, cat, { auteur: null }); };

function leRoundSuivantEstOuvert(): void {
  const { battle, pendingFateSave, pendingCascade, pendingRoundStart } = banc.getState();
  expect({ round: battle!.round, turn: battle!.turn, acted: battle!.acted, bouge: battle!.movementUsed, limite: battle!.limiteDuRound, over: battle!.over, pendingFateSave, pendingCascade, pause: !!pendingRoundStart })
    .toEqual({ round: 2, turn: -1, acted: false, bouge: 0, limite: undefined, over: null, pendingFateSave: null, pendingCascade: null, pause: true });
}

describe('au cœur 4e, une Blessure critique létale en fin de Round', () => {
  it.each([['l’Empoisonné', empoisonner], ['la Nuée', (h: Combatant, e: Combatant) => { e.swarm = true; engage(h, e); }]] as const)(
    'par %s : le Destin choisi, le Round suivant s’ouvre', (_nom, preparer) => {
      auDernierTour(preparer);
      expect(franchir()).toEqual([{ source: 'hit', cause: 'coup' }]);
      expect([lu('heros').fate, lu('heros').outOfRencontre, !!lu('heros').dead]).toEqual([1, true, false]);
      expect([lu('heros').wounds.current, hasCondition(lu('heros'), 'empoisonne')], 'hors de danger').toEqual([1, false]);
      leRoundSuivantEstOuvert();
    });

  it('un héros déjà mourant n’en reçoit pas une seconde : un seul Point', () => {
    auDernierTour((h, e, cat) => { empoisonner(h, e, cat); poserLEtat(h, 'inconscient', 1, cat, { auteur: null }); h.criticalWounds = 9; });
    expect(franchir()).toHaveLength(1);
    expect(lu('heros').fate).toBe(1);
    leRoundSuivantEstOuvert();
  });
});

it('au cœur 4e, la mort lente choisie, le Round suivant s’ouvre', () => {
  auDernierTour((h, _e, cat) => { poserLEtat(h, 'inconscient', 1, cat, { auteur: null }); h.criticalWounds = 9; });
  expect(franchir()).toEqual([{ source: 'slow', cause: 'agonie' }]);
  expect(lu('heros').fate).toBe(1);
  leRoundSuivantEstOuvert();
});
