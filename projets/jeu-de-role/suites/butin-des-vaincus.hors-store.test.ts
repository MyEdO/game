import { describe, expect, it } from 'vitest';
import { ouvrirLeBanc } from '../../../src/noyau/banc.testkit';
import { poserLaCampagneLivree } from '../../../src/noyau/campagne.testkit';
import { avanceEtapeCascade, naitreDOffice } from '../../../src/noyau/cascade.testkit';
import { subirLesCritiques } from '../../../src/noyau/critiqueDeNavire.testkit';
import { poserLeGroupe } from '../../../src/noyau/marcheDuGroupe';
import { idsDeTest } from '../../../src/noyau/moteur.testkit';
import { franchirLeRound, lancerLeRoundDu } from '../../../src/noyau/ouvertureDuTour.testkit';
import { voieSansProtection } from '../../../src/engine/advancement';
import { isOutOfAction } from '../../../src/engine/poseDesEtats';
import { campOf } from '../../../src/engine/relations';
import { garanti } from '../../../src/lib/garanti';
import { groupeVitrineDeScenario } from '../../../src/scenes/test-scenarios/_heros';
import { areneCampaign, campagnes } from '../campagnes';

/** Les rencontres livrées dont un vaincu laisse une armure : la campagne, sa scène, l'adversaire, l'armure qu'il porte. */
const ARMURES = [
  ['loup-et-saumure', 'ls-abordage-cogue', 'chef-cogue', 'plastron'],
  ['loup-et-saumure', 'ls-abordage-olg', 'olg', 'chemise-de-mailles'],
  ['barge-du-sel', 'barge-du-sel-embuscade', 'chef-pirate-1', 'plastron'],
] as const;

describe('le butin des vaincus des rencontres livrées (#7468)', () => {
  it('l’Arène : le groupe qui entre au camp de Bella ouvre une rencontre dont les armes et les vestes de cuir des vaincus font le butin', () => {
    const banc = ouvrirLeBanc();
    const { getState: s } = banc;
    s().fixerLeGroupe(groupeVitrineDeScenario(idsDeTest));
    expect(poserLaCampagneLivree(s, areneCampaign, 'arene-exp-foret')).toBeNull();
    poserLeGroupe(s, banc.setState, { x: 26, y: 10 });
    const { combatants, butinDesVaincus } = s().battle!;
    expect(butinDesVaincus).toBe(true);
    expect(combatants.filter((c) => campOf(c) === 'ennemis').flatMap((c) => (c.items ?? []).map((i) => i.trappingId))).toEqual(['arc', 'veste-de-cuir', 'epee-batarde', 'veste-de-cuir']);
  });

  it.each(ARMURES)('%s, %s : l’armure de %s s’attribue à la victoire, puis s’essaie au premier port', (campagne, sceneId, porteur, armure) => {
    const banc = ouvrirLeBanc({ desFixes: true });
    const { getState: s } = banc;
    s().fixerLeGroupe(groupeVitrineDeScenario(idsDeTest));
    expect(poserLaCampagneLivree(s, garanti(campagnes.find((c) => c.id === campagne), campagne, 'campagne livrée'), sceneId)).toBeNull();
    naitreDOffice(s);
    s().lancerLeCombat(s().scene!.encounters[0].id, undefined, { noSurprise: true });

    const combattant = (id: string) => garanti(s().battle!.combatants.find((c) => c.id === id), id, 'combattant de la rencontre');
    const receveur = garanti(s().party.find((h) => !voieSansProtection(h, s().catalogue)), 'groupe', 'héros à qui sa voie laisse porter une armure').id;
    const coque = garanti(s().battle!.combatants.find((c) => c.crewIds?.includes(porteur)), porteur, 'navire du porteur');
    // Mât brisé, Éclats 10 : 9 Dégâts à chaque marin exposé, par le Critique de coque d'une bordée. MDG 70 l.13-17
    for (let coups = 0; coups < 90 && combattant(porteur).wounds.current > 0; coups++) {
      subirLesCritiques(banc, { coqueId: coque.id, file: [{ id: 'greement' }] }, { critique: 10 });
    }
    // À 0 Blessure, l'équipage tombe Inconscient au fil des Rounds ; le navire est alors pris. LDB 18 l.15 ; MDG 79 l.62
    for (let rounds = 0; rounds < 12 && !s().battle!.over; rounds++) {
      franchirLeRound(banc, []);
      lancerLeRoundDu(banc);
    }
    expect([isOutOfAction(combattant(porteur)), s().battle!.over?.groupe]).toEqual([true, 'victoire']);
    // Le navire pris revient au groupe tel que le combat le laisse, les pièces qu'il sert encore comprises. MDG 77 l.9
    const prise = combattant(coque.id);
    const [navire, ...autres] = s().possessions.flatMap((p) => (p.nature === 'navire' && p.prise ? [p] : []));
    expect([autres, navire?.vehicleId, navire?.label, navire?.location.kind]).toEqual([[], prise.creatureId, prise.label, 'avec-son-proprietaire']);
    expect([navire?.wounds?.current ?? prise.wounds.max, navire?.criticals ?? []]).toEqual([prise.wounds.current, prise.critEntriesSuffered ?? []]);
    expect((navire?.pieces ?? []).filter(({ item }) => !item.destroyed).map(({ item }) => item.trappingId)).toEqual((prise.postes ?? []).map(({ item }) => item.trappingId));
    const ligne = garanti(s().pendingVictory?.gear?.find((g) => g.transfert?.porteur === porteur && g.transfert.lot[0].trappingId === armure), armure, 'ligne de butin');
    s().fenetreChoisir('victoire', 'ligne', ligne.uid, receveur);
    s().fenetreFermer('victoire');

    const recue = () => garanti(s().party.find((h) => h.id === receveur)!.items!.find((i) => i.uid === ligne.transfert!.lot[0].uid), armure, 'armure reçue');
    expect(recue()).toMatchObject({ equipped: false, mesures: { pour: { id: porteur }, essais: {} } });
    s().equiperLObjet(recue().uid, true);
    expect(s().pendingCascade?.participants).toMatchObject([{ kind: 'essayageDArmure', actorId: receveur }]);
    avanceEtapeCascade(s, () => 1);
    expect(recue()).toMatchObject({ equipped: true, mesures: { essais: { [receveur]: 'bien' } } });
  });
});
