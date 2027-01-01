/** CONTREFAIRE DES PAPIERS ENTRE DEUX AVENTURES : réussie ou ratée, la copie reste au faussaire. L'Activité se lit dans la donnée
 *  par sa FORME. DSLF 041 l.91 */
import { describe, expect, it } from 'vitest';
import { ACTIVITIES } from '../data';
import type { Flow } from '../data/schemas/defs-scenes/effets';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { createHero } from '../engine/character';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { garanti } from '../lib/garanti';
import { ouvrirLeBanc } from './banc.testkit';
import { draineCascade } from './cascade.testkit';
import { refusDuChoix } from './choixDeFenetre';
import { avecLaPosition } from './compagnies';
import { confirmerLeTestDuFlow, pratiquer, tirerSansEffet } from './interlude.testkit';

type TestDeFlux = Extract<Flow, { kind: 'test' }>;
const donne = (flow: Flow | undefined): string | undefined => /"giveTrapping","objet":\{"id":"([^"]+)"/.exec(JSON.stringify(flow))?.[1];
const COPIER = garanti(ACTIVITIES.find((a) => a.flow?.kind === 'test' && !!donne(a.flow.reussite) && !!donne(a.flow.echec)), 'copie', 'Activité qui rend un objet, réussie ou ratée');
const { test, reussite, echec } = COPIER.flow as TestDeFlux;
const LUI = 'lui';
const ICI = lieuDeTest('ici');

/** Un faussaire en interlude, dans une ville ou hors de tout bourg. */
function faussaire(enVille: boolean) {
  const banc = ouvrirLeBanc({ graine: 7, desFixes: true, etat: { party: [{ ...createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'artisan', label: LUI, seed: 41 }), id: LUI }], screen: 'interlude', bank: [] } });
  banc.setState((s) => ({
    worldMap: { id: 'w', label: 'W', routes: [], regions: [], places: [{ id: ICI, label: 'Ici', pos: { x: 0, y: 0 }, scene: { id: ICI }, ...(enVille ? { taille: 3 } : {}) }] } as never,
    ...avecLaPosition(s, { lieu: ICI }),
  }));
  banc.actions.ouvrirLInterlude(1);
  tirerSansEffet(banc.getState);
  return banc;
}

describe('contrefaire des papiers', () => {
  it('réussie et ratée donnent deux copies, par l’Art, à −10', () => {
    expect([test.skill?.id, test.difficulty]).toEqual(['art', 'complexe']);
    const copie = (reussi: boolean) => {
      const banc = faussaire(true);
      pratiquer(banc.getState, LUI, COPIER.id);
      confirmerLeTestDuFlow(banc, reussi, reussi ? 1 : -1);
      draineCascade(banc.getState);
      return (banc.getState().party[0].items ?? []).map((i) => i.trappingId).filter((id) => id === donne(reussite) || id === donne(echec));
    };
    expect([copie(true), copie(false)]).toEqual([[donne(reussite)], [donne(echec)]]);
    expect(donne(reussite)).not.toBe(donne(echec));
  });

  it('hors d’une agglomération, nul original à copier', () => {
    const refus = (enVille: boolean) => refusDuChoix(faussaire(enVille).getState(), 'interlude', 'activite', COPIER.id, LUI);
    expect([!!refus(true), !!refus(false)]).toEqual([false, true]);
  });
});
