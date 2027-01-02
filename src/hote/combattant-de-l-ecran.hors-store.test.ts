/**
 * LE COMBATTANT QU'UNE ZONE DE L'ÉCRAN MONTRE (MyEdO/game#5236, lot B1.7e) : `combattantDeLEcran` trouve un membre du
 * groupe, un réserviste de la compagnie du groupe et un candidat d'une autre compagnie, que l'univers des jets
 * (`porteurParId`) ne compte pas, et le pré-tiré que la nouvelle partie offre, dont la page de la carte porte le
 * portrait (MyEdO/game#7160).
 */
import { describe, expect, it } from 'vitest';
import { ouvrirLeBanc } from '../noyau/banc.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { lancerLeScenario } from '../noyau/lancementDeScenario';
import { lancementDuScenario } from '../scenes/test-scenarios/_shared';
import { testScenarios } from '../scenes/test-scenarios/index';
import { deuxCompagnies } from '../noyau/compagnies.testkit';
import { engage } from '../noyau/creation/engagement.testkit';
import { placeDuHeros } from '../noyau/compagnies';
import { porteurParId, pretiresOfferts } from '../noyau/index';
import { combattantDeLEcran } from './figurinesEnVue';
import { zonesDeLaPartie } from './groupe';
import type { Ligne, Portrait } from './elements';
import { PRETIRE_DE_TEST, poserLesPretires } from '../noyau/creation/pretireDeTest.testkit';
import { idDuPretire } from '../lib/idDeHerosDuRoster';
import type { SceneEntity } from '../noyau/monde/scene';

/** Une partie dont la Bande, compagnie du groupe d'une place, tient `b1` au groupe et `r` en réserve, et dont la
 *  compagnie Candidats a `m` en réserve, au même lieu. */
function partie() {
  const banc = ouvrirLeBanc({ etat: { tailleDuGroupe: 1, gameTime: 0, lastUpkeepDay: 0 } });
  const { bande, candidats } = deuxCompagnies(banc.getState);
  banc.getState().recruterLeHeros(engage('b1'));
  banc.getState().recruterLeHeros(engage('r'), bande);
  banc.getState().recruterLeHeros(engage('m'), candidats);
  return { etat: banc.getState(), bande, candidats };
}

describe('le combattant qu’une zone de l’écran montre', () => {
  it('trouve le membre du groupe, le réserviste de la compagnie du groupe et le candidat', () => {
    const { etat, bande, candidats } = partie();
    expect([placeDuHeros(etat, 'b1'), placeDuHeros(etat, 'r'), placeDuHeros(etat, 'm')]).toMatchObject([
      { ou: 'groupe' }, { ou: 'reserve', compagnie: bande }, { ou: 'reserve', compagnie: candidats },
    ]);
    expect(['b1', 'r', 'm'].map((id) => combattantDeLEcran(etat, id)?.id)).toEqual(['b1', 'r', 'm']);
  });

  it('le candidat, porteur des dés de ses dotations, s’y trouve par sa réserve', () => {
    const { etat } = partie();
    expect(porteurParId(etat, 'm')).toBe(placeDuHeros(etat, 'm')!.heros);
    expect(combattantDeLEcran(etat, 'm')).toBe(placeDuHeros(etat, 'm')!.heros);
  });

  it('le pré-tiré offert, hors de la partie, se résout du catalogue : la page de sa carte porte son portrait et sa carrière', () => {
    poserLesPretires();
    const etat = ouvrirLeBanc({ etat: { offreLesPretires: true } }).getState();
    const carte = zonesDeLaPartie(etat, null, [])['groupe.pretires'].find((e) => e.id === `pretire/${PRETIRE_DE_TEST.id}`);
    const portrait = carte?.page?.elements.find((x): x is Portrait => x.type === 'portrait');
    const carriere = carte?.page?.elements.find((x): x is Ligne => x.type === 'ligne' && x.id === 'carriere');
    expect([carte?.page?.id, portrait?.combattant]).toEqual([`heros/${idDuPretire(PRETIRE_DE_TEST.id)}`, idDuPretire(PRETIRE_DE_TEST.id)]);
    expect(carriere?.texte, 'la carrière seule, sans l’espèce').toBe(pretiresOfferts(etat).find((p) => p.id === PRETIRE_DE_TEST.id)?.carriere);
    expect(porteurParId(etat, portrait!.combattant), 'le pré-tiré n’est porteur d’aucun jet').toBeUndefined();
    const heros = combattantDeLEcran(etat, portrait!.combattant);
    expect(heros?.label).toBe(PRETIRE_DE_TEST.label);
    expect(combattantDeLEcran(etat, portrait!.combattant), 'bâti une fois par catalogue').toBe(heros);
  });

  it('l’interlocuteur du dialogue se montre même hors de la vue du groupe, le temps qu’il parle', () => {
    const habitue = { id: 'cache', kind: 'personnage', label: 'Habitué', pos: { x: 0, y: 33 }, creature: { id: 'humain' } } as unknown as SceneEntity;
    const banc = ouvrirLeBanc();
    lancerLeScenario(banc.getState, banc.setState, lancementDuScenario(testScenarios.find((x) => x.id === 'siege-enceinte')!, idsDeTest, banc.getState().catalogue));
    const etat = banc.getState();
    const loin = { ...etat, battle: null, scene: { ...etat.scene!, entities: [...etat.scene!.entities, habitue] } } as typeof etat;
    const dialogue = { dialogue: { id: 'd', start: 'n', nodes: [{ id: 'n', desc: '« Venez. »', choix: [] }] }, nodeId: 'n', speakerId: 'cache' } as unknown as typeof etat.dialogue;
    expect(combattantDeLEcran({ ...loin, dialogue: null } as typeof etat, 'cache'), 'témoin : hors de vue, inconnu').toBeUndefined();
    expect(combattantDeLEcran({ ...loin, dialogue } as typeof etat, 'cache')?.label).toBe('Habitué');
  });
});
