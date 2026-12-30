/** Les ports du sud de Skeggi : le patron du knarr les fait connaître et y mène, Port Reaver ne s'ouvre qu'au péage de son capitaine en
 *  chef, une cargaison s'achète à Skeggi et se revend à Port Reaver. Lustria 23 l.7-13 ; Lustria 86 l.52-62 ; MyEdO/game#7984 */
import { describe, expect, it } from 'vitest';
import { enScene } from '../../../src/hote/enScene';
import { trajetsDepuis } from '../../../src/noyau/carteEnVue';
import { lieuDuGroupe } from '../../../src/noyau/worldMap';
import { visiblePlaces } from '../../../src/noyau/routesDuPlan';
import { conditionCtxDe } from '../../../src/noyau/bourseFlow';
import { drainerCeQuiArrete } from '../../../src/tourAuSiege.testkit';
import { partie } from '../skeggi';
import { avec, conteur, PAQUET } from './conteur.testkit';

const PLAYA = PAQUET.worldMap!.places.find((p) => p.id === 'playa')!;
const VERS_PORT_REAVER = 'mer-playa-port-reaver', KNARR = 'knarr';
const QUAI = 'port-reaver-quai';

describe('les ports du sud', () => {
  it('Torgeir les fait connaître, son knarr y mène en cinq jours, et la ville s’ouvre au péage payé, pour huit jours', () => avec(partie.prets[0].id, (j, s) => {
    const { parler, clore } = conteur(j, s, 'envie_riche');
    const connus = () => visiblePlaces(s().worldMap!, conditionCtxDe(s())).map((p) => p.id);
    const sabineVend = () => { parler(QUAI, 'sabine'); return enScene(s())!.conversation!.reponses.length > 1; };
    expect(connus()).not.toContain('port-reaver');

    parler('skeggi-playa', 'torgeir', 'r1');
    clore();
    expect(connus()).toEqual(expect.arrayContaining(['port-reaver', 'swamp-town']));
    const trajet = trajetsDepuis(s(), s().worldMap!, PLAYA).find((t) => t.route === VERS_PORT_REAVER)!;
    expect(trajet.modes.find((m) => m.mode.id === KNARR)).toMatchObject({ refus: null, jours: 5, prix: { gold: 2, silver: 13, brass: 4 } });

    const etat = s().party[0].conditions;
    j.o.partie.envoyer({ type: 'ordonner', args: [s().compagnieDuGroupe, { verbe: 'deplacer', route: VERS_PORT_REAVER, vers: { lieu: 'port-reaver' }, mode: KNARR }] } as never);
    j.o.partie.envoyer({ type: 'ouvrirLeLieu', args: [] } as never);
    drainerCeQuiArrete(j.o, () => partie.jouerLeTour(j.o));
    expect(lieuDuGroupe(s())?.id).toBe('port-reaver');
    expect(s().party[0].conditions, 'un passager ne marche pas').toEqual(etat);

    j.o.partie.envoyer({ type: 'fenetreFermer', args: ['ecranDuLieu'] } as never);
    expect(s().scene?.id, 'explorer Port Reaver').toBe(QUAI);

    expect(sabineVend(), 'la halle, sans péage').toBe(false);
    parler(QUAI, 'nielsa', 'r1');
    clore();
    expect(sabineVend(), 'la halle, péage payé').toBe(true);
    clore();
    j.o.partie.envoyer({ type: 'ouvrirLeLieu', args: [] } as never);
    for (let semaine = 0; semaine < 2; semaine++) drainerCeQuiArrete(j.o, () => partie.jouerLeTour(j.o));
    j.o.partie.envoyer({ type: 'fenetreFermer', args: ['ecranDuLieu'] } as never);
    expect(sabineVend(), 'deux semaines plus tard').toBe(false);
  }), 90_000);
});
