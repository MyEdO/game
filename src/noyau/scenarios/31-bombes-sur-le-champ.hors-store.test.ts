import { HEROS_DE_SCENARIO } from '../../scenes/test-scenarios/_heros';
import { beforeEach, describe, expect, it } from 'vitest';
import { idsDeTest } from '../../engine/idsDeTest.testkit';
import type { Combatant } from '../../engine/types';
import { lancementDuScenario } from '../../scenes/test-scenarios/_shared';
import { scenario } from '../../scenes/test-scenarios/31-bombes-sur-le-champ';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc } from '../banc.testkit';
import { lesDesA } from '../battleRng.testkit';
import { draineCascade } from '../cascade.testkit';
import { donnerUnTourNeuf } from '../combatDeTest.testkit';
import { availableAttacks } from '../effetsDeManoeuvre';
import { commitPlacedZone } from '../combat/lancement';
import { runEnemyAI } from '../combat/tourDeLIA';
import { lancerLeScenario } from '../lancementDeScenario';
import { lancerLeRoundDu } from '../ouvertureDuTour.testkit';
import { applyShipManeuver } from '../shipManeuver';
import { idDeLAttaque, lancerLAttaque } from '../attaque.testkit';

/** « Des bombes sur le champ », jusqu'au largage de chaque camp. DPG 27 l.109-117 ; DPG 29 l.52-58 */
const [BOMBARDIER, PILOTE_ENNEMI, GYROCOPTERE] = [0, 1, 2].map((i) => `enemy-bombardier-${i}`);
const PILOTE = HEROS_DE_SCENARIO['apothicaire'].id;
const AU_SOL = (['soldat', 'chasseur', 'repurgateur'] as const).map((cle) => HEROS_DE_SCENARIO[cle].id);
const PILLARDS = [3, 4].map((i) => `enemy-bombardier-${i}`);

let banc: Banc;
const g = () => banc.getState();
const lu = (id: string): Combatant => g().battle!.combatants.find((c) => c.id === id)!;
const bombes = (id: string) => lu(id).postes![0].ammo!.reduce((n, m) => n + m.qty!, 0);
const touches = (ids: readonly string[]) => ids.filter((id) => lu(id).wounds.current < lu(id).wounds.max).length;

describe('Scénario Des bombes sur le champ', () => {
  beforeEach(() => {
    banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE) });
    lancerLeScenario(g, banc.setState, lancementDuScenario(scenario, idsDeTest, g().catalogue));
    lancerLeRoundDu(banc);
    banc.abandonner();
  });

  it('s’ouvre sur deux appareils en vol, chacun à son pilote, les râteliers pleins', () => {
    expect([BOMBARDIER, PILOTE_ENNEMI, GYROCOPTERE, PILOTE, ...AU_SOL].map((id) => lu(id).altitude ?? 0)).toEqual([90, 90, 75, 75, 0, 0, 0]);
    expect([bombes(BOMBARDIER), bombes(GYROCOPTERE)]).toEqual([8, 4]);
    expect([lu(PILOTE).mannedPoste?.item.trappingId, lu(PILOTE_ENNEMI).mannedPoste?.item.trappingId]).toEqual(['canon-a-vapeur-nain', 'crepiteuse']);
  });

  it('en trois Rounds, le bombardier vient sur le groupe et largue', () => {
    for (let i = 0; i < 3 && bombes(BOMBARDIER) === 8; i++) {
      donnerUnTourNeuf(banc, PILOTE_ENNEMI, { crewActed: {}, survolees: {}, tourEnCours: undefined });
      lesDesA(1, 11, () => { runEnemyAI(banc.getState, banc.setState, PILOTE_ENNEMI); banc.jusquA(() => { draineCascade(g); return g().battle!.acted; }); draineCascade(g); });
      banc.abandonner();
    }
    expect([bombes(BOMBARDIER), touches(AU_SOL) > 0]).toEqual([7, true]);
  });

  it('le pilote du groupe passe au-dessus des pillards et les bombarde', () => {
    donnerUnTourNeuf(banc, PILOTE);
    const cible = lu(PILLARDS[0]).pos!;
    applyShipManeuver(banc.getState, banc.setState, GYROCOPTERE, { success: true, movement: 99, dr: 0 } as never, -1, 2 * (cible.y - lu(GYROCOPTERE).pos!.y));
    g().armerLAttaque(availableAttacks(g().scene, lu(PILOTE), g().battle!, g().catalogue).find((o) => o.weaponUid === lu(GYROCOPTERE).postes![0].item.uid)!.id);
    commitPlacedZone(banc.getState, banc.setState, cible);
    lancerLAttaque(g());
    g().jetImposerLeResultat('cascade', 1, idDeLAttaque(g()));
    g().jetValider('cascade');
    draineCascade(g);
    expect([bombes(GYROCOPTERE), touches(PILLARDS)]).toEqual([3, 2]);
  });
});
