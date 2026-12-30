/** Les ports du sud de Skeggi : le patron du knarr les fait connaître et y mène, Port Reaver ne s'ouvre qu'au péage de son capitaine en
 *  chef, une cargaison s'achète à Skeggi et se revend à Port Reaver. Lustria 23 l.7-13 ; Lustria 86 l.52-62 ; MyEdO/game#7984 */
import { describe, expect, it } from 'vitest';
import { bourseOf } from '../../../src/engine/bourse';
import { toBrass } from '../../../src/engine/money';
import { enScene } from '../../../src/hote/enScene';
import { flowFromEffects } from '../../../src/noyau';
import { marcheEnVue } from '../../../src/noyau/marcheEnVue';
import { refusDuPort } from '../../../src/noyau/portFlow';
import { trajetsDepuis } from '../../../src/noyau/carteEnVue';
import { lieuDuGroupe, visiblePlaces } from '../../../src/noyau/worldMap';
import { conditionCtxDe } from '../../../src/noyau/bourseFlow';
import { draineLeTour, drainerCeQuiArrete } from '../../../src/tourAuSiege.testkit';
import { partie } from '../skeggi';
import { avec, conteur, PAQUET } from './conteur.testkit';
import { avecLaCompagnieSauvee, leGroupeALaTour, rechargerAvec, verserAuGroupe } from './skeggi.testkit';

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

  it('Torgeir vend un knarr : deux aventuriers le chargent au quai de la Playa et vont vendre à Port Reaver, sans passage à payer (MyEdO/game#8024)', () => {
    const x = verserAuGroupe(rechargerAvec(leGroupeALaTour(2), (data) => avecLaCompagnieSauvee(data, data.compagnieDuGroupe!, (c) => ({ ...c, position: { lieu: 'playa' as never } }))), 200);
    const s = x.partie.etat;
    const jouer = (type: string, ...args: unknown[]) => void x.partie.envoyer({ type, args } as never);
    const repondre = (...reponses: string[]) => { for (const r of reponses) jouer('fenetreChoisir', 'dialogue', 'reponse', r); };
    const parler = (scene: string, dialogue: string, ...reponses: string[]) => {
      x.partie.entrer({ scene: PAQUET.scenes.find((d) => d.id === scene)! });
      x.partie.jouerLeFlowDeScene({ flow: flowFromEffects([{ type: 'startDialogue', dialogue: { id: dialogue } }]) });
      repondre(...reponses);
    };
    try {
      const { compagnieDuGroupe: groupe } = s();
      expect(refusDuPort(s())).toEqual({ motif: 'sansNavire' });
      parler('skeggi-playa', 'torgeir', 'r1', 'r3');
      parler('skeggi-playa', 'torgeir', 'r4', 'r1', 'r1');
      const [navire] = s().possessions.filter((p) => p.nature === 'navire');
      expect(navire).toMatchObject({ vehicleId: KNARR, location: { kind: 'au-lieu', ref: { lieu: 'playa' } } });
      expect(refusDuPort(s())).toBeNull();

      jouer('ouvrirLePort');
      const marche = marcheEnVue(s())!;
      expect(marche.porteurs.map((p) => p.id)).toEqual([navire.uid]);
      const [offre] = marche.offres;
      jouer('fenetreChoisir', 'port', 'offre', offre.id);
      jouer('fenetreChoisir', 'port', 'encombrement', 20);
      jouer('fenetreChoisir', 'port', 'acheter', true);
      draineLeTour(x, 200, undefined, (etape) => (etape.kind === 'port-achat-choix' ? 'acheter' : undefined));
      const cale = () => s().possessions.find((p) => p.uid === navire.uid)!.cargo ?? [];
      expect(cale()).toMatchObject([{ cargoId: offre.id, enc: 20 }]);
      jouer('fenetreFermer', 'port');

      const or = () => s().party.reduce((n, h) => n + toBrass(bourseOf(h)), 0);
      const avant = or();
      jouer('ordonner', groupe, { verbe: 'deplacer', route: VERS_PORT_REAVER, vers: { lieu: 'port-reaver' }, mode: KNARR, bateau: navire.uid });
      expect(s().tourDeCampagne!.ordres[groupe]).toMatchObject({ bateau: navire.uid });
      jouer('ouvrirLeLieu');
      drainerCeQuiArrete(x, () => partie.jouerLeTour(x));
      expect(lieuDuGroupe(s())?.id).toBe('port-reaver');
      expect(or(), 'aucun passage payé').toBeGreaterThanOrEqual(avant - 24);
      expect(s().possessions.find((p) => p.uid === navire.uid)).toMatchObject({ location: { kind: 'au-lieu', ref: { lieu: 'port-reaver' } }, lastVoyageMilles: 320 });

      jouer('ouvrirLePort');
      expect(marcheEnVue(s())!.cargaison.flatMap((c) => c.lots).map((l) => l.vendre.refus)).toEqual([null]);
    } finally {
      x.partie.fermer();
    }
  }, 90_000);
});
