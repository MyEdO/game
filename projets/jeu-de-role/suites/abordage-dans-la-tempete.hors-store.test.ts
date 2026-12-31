import { campagneDuJeu } from '../../../src/noyau/campagneLivree.testkit';
import { describe, expect, it } from 'vitest';
import { ouvrirLeBanc } from '../../../src/noyau/banc.testkit';
import { poserLaCampagne } from '../../../src/noyau/campagne.testkit';
import { jouerLInitiative, naitreDOffice } from '../../../src/noyau/cascade.testkit';
import { modificateursDeVisibiliteDuTir } from '../../../src/noyau/combat/environnement';
import { meteoDuLieu, tempeteDuLieu } from '../../../src/noyau/meteoDuLieu';
import { fxDuLieu } from '../../../src/noyau/monde/meteo';
import { idsDeTest } from '../../../src/noyau/moteur.testkit';
import { garanti } from '../../../src/lib/garanti';
import { groupeVitrineDeScenario } from '../../../src/scenes/test-scenarios/_heros';
import { campagnes } from '../campagnes';

describe('l’abordage d’Olg se livre sous la météo de mer de sa scène (#6383, MDG 63 l.3-87)', () => {
  it('hors de tout jour de mer, le combat a ses quatre axes, leurs effets et leur rendu', () => {
    const { getState: s } = ouvrirLeBanc({ desFixes: true });
    s().fixerLeGroupe(groupeVitrineDeScenario(idsDeTest));
    expect(poserLaCampagne(s, campagneDuJeu(garanti(campagnes.find((c) => c.id === 'loup-et-saumure'), 'loup-et-saumure', 'campagne livrée')), 'ls-abordage-olg')).toBeNull();
    naitreDOffice(s);
    s().lancerLeCombat(s().scene!.encounters[0].id, undefined, { noSurprise: true });
    jouerLInitiative(s);

    expect(s().travelPlan).toBeNull();
    const lieu = meteoDuLieu(s()), subi = { precipitations: 'tres-abondantes', vent: 'vent-violent' };
    expect(lieu).toEqual({ ...subi, temperature: 'froide', visibilite: 'brume', subi });
    const olg = garanti(s().battle!.combatants.find((c) => c.id === 'olg'), 'olg', 'combattant de la rencontre');
    expect(olg.ciel).toEqual(subi);
    expect([15, 30].map((m) => modificateursDeVisibiliteDuTir(s, olg, m).map((l) => l.dr))).toEqual([[], [-1]]);
    expect(tempeteDuLieu(s())).toMatchObject({ vent: 'vent-violent' });
    expect(fxDuLieu(lieu, s().catalogue)).toMatchObject({ temps: { son: { id: 'orage' } }, visibilite: { brume: {} } });
  });
});
