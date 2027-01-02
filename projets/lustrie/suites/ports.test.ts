/** Les ports du sud de Skeggi : le patron du knarr les fait connaître et y mène, Port Reaver ne s'ouvre qu'au péage de son capitaine en
 *  chef, une cargaison s'achète à Skeggi et se revend à Port Reaver. Lustria 23 l.7-13 ; Lustria 86 l.52-62 ; MyEdO/game#7984 */
import { seulsAuPays } from '../../../src/noyau/bandesDeJoueurs.testkit';
import { describe, expect, it } from 'vitest';
import { bourseOf } from '../../../src/engine/bourse';
import { toBrass } from '../../../src/engine/money';
import { enScene } from '../../../src/hote/enScene';
import { flowFromEffects } from '../../../src/noyau';
import { marcheEnVue } from '../../../src/noyau/marcheEnVue';
import { refusDuPort } from '../../../src/noyau/portFlow';
import { trajetsDepuis } from '../../../src/noyau/carteEnVue';
import { lieuDuGroupe } from '../../../src/noyau/worldMap';
import { visiblePlaces } from '../../../src/noyau/routesDuPlan';
import { refusDOrdonner } from '../../../src/noyau/tourDeCampagne/ordres';
import { conditionCtxDe } from '../../../src/noyau/bourseFlow';
import { draineLeTour, drainerCeQuiArrete } from '../../../src/tourAuSiege.testkit';
import { partie } from '../skeggi';
import { avec, conteur, PAQUET } from './conteur.testkit';
import { avecLaCompagnieSauvee, leGroupeALaTour, rechargerAvec, verserAuGroupe } from './skeggi.testkit';

const PLAYA = PAQUET.worldMap!.places.find((p) => p.id === 'playa')!;
const VERS_PORT_REAVER = 'mer-playa-port-reaver', KNARR = 'knarr';
const QUAI = 'port-reaver-quai';
const COMMANDE = 'armer-port-reaver', [OFFRE] = PLAYA.services!.flatMap((x) => x.offres ?? []).filter((x) => x.id === COMMANDE);
const CAUTION = OFFRE.price!.montant.brass!;
const SOLDE = (OFFRE.flow.kind === 'sequence' ? OFFRE.flow.etapes : []).flatMap((e) => (e.kind === 'effet' && e.effet.type === 'setObjective' ? [Number(e.effet.montantAuSolde!.brass)] : []))[0];

describe('les ports du sud', () => {
  it('Torgeir les fait connaître, son knarr y mène en cinq jours, et la ville s’ouvre au péage payé, pour huit jours', () => avec(partie.prets[0].id, (j, s) => {
    const { flow, parler, clore } = conteur(j, s, 'envie_riche');
    flow({ type: 'ops', on: 'groupe', ops: [{ op: 'giveTrapping', objet: { id: 'ration' }, count: 30 }] } as never);
    const connus = () => visiblePlaces(s().worldMap!, conditionCtxDe(s())).map((p) => p.id);
    const sabineVend = () => { parler(QUAI, 'sabine'); return enScene(s())!.conversation!.reponses.length > 1; };
    expect(connus()).not.toContain('port-reaver');

    parler('skeggi-playa', 'torgeir', 'r1');
    clore();
    expect(connus()).toEqual(expect.arrayContaining(['port-reaver', 'swamp-town']));
    const trajet = trajetsDepuis(s(), s().worldMap!, PLAYA).find((t) => t.route === VERS_PORT_REAVER)!;
    expect(trajet.modes.find((m) => m.mode.id === KNARR)).toMatchObject({ refus: null, jours: 5, prix: { gold: 2, silver: 13, brass: 4 } });

    seulsAuPays(j.o.partie);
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
  }, 4), 90_000);

  it('Torgeir vend un knarr : deux aventuriers le chargent au quai de la Playa, y prennent les lances d’Aldegonde, livrent et vendent à Port Reaver, sans passage à payer (MyEdO/game#8024)', () => {
    let x = verserAuGroupe(rechargerAvec(leGroupeALaTour(2), (data) => avecLaCompagnieSauvee(data, data.compagnieDuGroupe!, (c) => ({ ...c, position: { lieu: 'playa' as never } }))), 200);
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
      const lances = () => s().party.flatMap((h) => h.items ?? []).filter((i) => i.trappingId === 'lance').reduce((n, i) => n + (i.qty ?? 1), 0);
      const commander = () => {
        jouer('prendreLOffre', 'comptoir-du-negociant', COMMANDE);
        for (const [i, { uid }] of (s().pendingLoot?.gear ?? []).entries()) jouer('fenetreChoisir', 'butin', 'ligne', uid, s().party[i % s().party.length].id);
        if (s().pendingLoot) jouer('fenetreFermer', 'butin');
      };
      expect(refusDuPort(s())).toEqual({ motif: 'sansNavire' });
      commander();
      expect(lances(), 'sans navire, aucune commande').toBe(0);
      parler('skeggi-playa', 'torgeir', 'r1', 'r3');
      parler('skeggi-playa', 'torgeir', 'r4', 'r1', 'r1');
      const [navire] = s().possessions.filter((p) => p.nature === 'navire' && s().party.some((h) => h.id === p.ownerId));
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
      const avantLaCaution = or();
      commander();
      expect([lances(), avantLaCaution - or()]).toEqual([10, CAUTION]);
      const avant = or();
      jouer('ordonner', groupe, { verbe: 'deplacer', route: VERS_PORT_REAVER, vers: { lieu: 'port-reaver' }, mode: KNARR, bateau: navire.uid });
      expect(s().tourDeCampagne!.ordres[groupe]).toMatchObject({ bateau: navire.uid });
      jouer('ouvrirLeLieu');
      seulsAuPays(x.partie);
      for (let n = 0; n < 2; n++) drainerCeQuiArrete(x, () => partie.jouerLeTour(x));
      expect(lieuDuGroupe(s())?.id, 'à deux, on ne vogue pas la nuit : deux semaines de mer').toBe('port-reaver');
      expect([lances(), s().objectives.some((o) => o.id === 'livraison-de-port-reaver')], 'livrées').toEqual([0, false]);
      expect(or(), 'la commande payée, aucun passage').toBeGreaterThanOrEqual(avant + SOLDE - 24);
      expect(s().possessions.find((p) => p.uid === navire.uid)).toMatchObject({ location: { kind: 'au-lieu', ref: { lieu: 'port-reaver' } }, lastVoyageMilles: 320 });

      jouer('ouvrirLePort');
      expect(marcheEnVue(s())!.cargaison.flatMap((c) => c.lots).map((l) => l.vendre.refus)).toEqual([null]);
      jouer('fenetreFermer', 'port');
      const guet = (o: typeof x) => refusDOrdonner(o.partie.etat(), groupe, { verbe: 'embusquer', route: VERS_PORT_REAVER } as never);
      expect(guet(x), 'deux rameurs ne mènent pas un knarr en chasse').toMatchObject({ motif: 'ordreNonOffert' });
      x = rechargerAvec(x, (data) => ({ ...data, party: data.party.map((h) => ({ ...h, skills: [...h.skills, { id: 'voile', spec: 'drakkar', characteristic: 'agilite', advances: 5 }] })) }) as never);
      expect(guet(x), 'deux marins de drakkar').toBeNull();
    } finally {
      x.partie.fermer();
    }
  }, 90_000);
});
