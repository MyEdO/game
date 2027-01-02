/** Le grand large : Santa Magritta, les Sargasses, la Nouvelle-Bechafen et la Pointe de la Lustrie s'atteignent, se quittent, donnent du travail,
 *  un marché et un toit ; le grain du gouverneur, le passage des algues, la fouille du port. Lustria 31 l.17-33 ; Lustria 33 l.65 ;
 *  Lustria 35 l.87-175 ; Lustria 86 l.62 ; MyEdO/game#8124 */
import { describe, expect, it } from 'vitest';
import { conditionCtxDe } from '../../../src/noyau/bourseFlow';
import { visiblePlaces } from '../../../src/noyau/routesDuPlan';
import { toBrass } from '../../../src/noyau';
import { marchandEnVue } from '../../../src/noyau/marchandEnVue';
import { lesDesA } from '../../../src/noyau/battleRng.testkit';
import { drainerCeQuiArrete } from '../../../src/tourAuSiege.testkit';
import { PAQUET } from './conteur.testkit';
import { auLarge, lieu } from './grandLarge.testkit';

const PLAYA = 'playa', MAGRITTA = 'santa-magritta', SARGASSES = 'les-sargasses', BECHAFEN = 'nouvelle-bechafen', POINTE = 'la-pointe-de-la-lustrie';
const VERS_BECHAFEN = 'mer-sargasses-nouvelle-bechafen';
const RATE = 95, REUSSI = 2, DE = 5;
const GRAIN = 'sac-de-grain', PLAQUE = 'plaque-sacree';

type Meneur = Parameters<Parameters<typeof auLarge>[0]>[0];
const visibles = (s: Meneur['s']) => visiblePlaces(s().worldMap!, conditionCtxDe(s())).map((p) => p.id as string);
describe('le grand large', () => {
  it('Torgeir annonce Santa Magritta, Nuno la Pointe et les Sargasses ; la Playa garde Port Reaver à cinq jours, et ouvre Santa Magritta à neuf', () => auLarge(({ parler, clore, s, trajet, poser }) => {
    expect([MAGRITTA, SARGASSES, BECHAFEN, POINTE].filter((id) => visibles(s).includes(id))).toEqual([]);
    parler('skeggi-playa', 'torgeir', 'r1', 'r-loin');
    clore();
    expect(visibles(s)).toContain(MAGRITTA);
    const jours = (de: string, route: string) => trajet(de, route)!.modes.find((m) => m.mode.id === 'knarr')!.jours;
    expect([jours(PLAYA, 'mer-playa-port-reaver'), jours(PLAYA, 'mer-playa-santa-magritta')]).toEqual([5, 9]);
    poser(MAGRITTA);
    parler('santa-magritta-place', 'nuno', 'r1', 'r1');
    clore();
    expect(visibles(s)).toEqual(expect.arrayContaining([SARGASSES, BECHAFEN, POINTE]));
    expect([jours(MAGRITTA, 'mer-santa-magritta-sargasses'), jours(MAGRITTA, 'mer-santa-magritta-pointe')]).toEqual([5, 14]);
  }));

  it('un groupe à pied embarque à la Playa, passe par Santa Magritta à la Pointe, et en revient, ses vivres au sac, sans avoir eu faim', () => auLarge(({ jouer, recevoir, poser, aller, ici, s }) => {
    jouer(...['santa_magritta_connue', 'pointe_connue'].map((flag) => ({ type: 'setFlag', flag })));
    recevoir('ration', 46);
    poser(PLAYA);
    for (const [route, vers] of [['mer-playa-santa-magritta', MAGRITTA], ['mer-santa-magritta-pointe', POINTE], ['mer-santa-magritta-pointe', MAGRITTA], ['mer-playa-santa-magritta', PLAYA]]) {
      aller(drainerCeQuiArrete, route, vers);
      expect(ici(), route).toBe(vers);
    }
    expect(s().party[0].hunger?.days ?? 0).toBe(0);
  }), 60_000);

  it('les Sargasses ne laissent entrer à la Nouvelle-Bechafen qu’un passage ouvert, et l’on en repart toujours', () => auLarge(({ jouer, poser, aller, ici, trajet }) => {
    jouer({ type: 'setFlag', flag: 'nouvelle_bechafen_connue' }, { type: 'setFlag', flag: 'santa_magritta_connue' });
    poser(SARGASSES);
    const refus = () => trajet(SARGASSES, VERS_BECHAFEN)!.modes.find((m) => m.mode.id === 'knarr')!.refus;
    expect(refus()).not.toBeNull();
    jouer({ type: 'poserEtat', etat: 'passage-des-sargasses', value: 'ouvert' });
    expect(refus()).toBeNull();
    aller(drainerCeQuiArrete, VERS_BECHAFEN, BECHAFEN);
    expect(ici()).toBe(BECHAFEN);
    jouer({ type: 'poserEtat', etat: 'passage-des-sargasses', value: 'ferme' });
    aller(drainerCeQuiArrete, VERS_BECHAFEN, SARGASSES);
    expect(ici(), 'le retour').toBe(SARGASSES);
  }), 60_000);

  it('pris dans les algues, on ne repart pas non plus pour Santa Magritta', () => auLarge(({ jouer, poser, trajet }) => {
    jouer(...['santa_magritta_connue', 'nouvelle_bechafen_connue'].map((flag) => ({ type: 'setFlag', flag })));
    poser(SARGASSES);
    const refus = () => trajet(SARGASSES, 'mer-santa-magritta-sargasses')!.modes.find((m) => m.mode.id === 'knarr')!.refus;
    expect(refus()).toBeNull();
    jouer({ type: 'setFlag', flag: 'pris_dans_les_algues' });
    expect(refus()).not.toBeNull();
  }), 60_000);

  describe('on sort des algues de quatre façons', () => {
    const prendre = ({ parler }: Meneur) => lesDesA(DE, RATE, () => parler('les-sargasses', 'timonier', 'r1'));
    const ouvert = ({ s }: Meneur) => s().etats?.['passage-des-sargasses'] ?? null;
    it('la barre tenue', () => auLarge((x) => {
      x.poser(SARGASSES);
      lesDesA(DE, REUSSI, () => x.parler('les-sargasses', 'timonier', 'r1'));
      expect([x.s().dialogue?.dialogue.id, JSON.stringify(ouvert(x))]).toEqual(['timonier-passe', expect.stringContaining('ouvert')]);
    }));
    it('cinq couronnes d’or', () => auLarge((x) => {
      x.poser(SARGASSES);
      prendre(x);
      expect(x.gain(() => x.repondre('r1')), 'pris, la goule se paie').toBe(0);
      expect(x.gain(() => x.repondre('r1'))).toBe(-1200);
      expect(JSON.stringify(ouvert(x))).toContain('ouvert');
    }));
    it('un mort frais, que le bord ne donne qu’une fois', () => auLarge((x) => {
      x.poser(SARGASSES);
      prendre(x);
      x.repondre('r1');
      expect(x.gain(() => x.repondre('r2'))).toBe(0);
      expect(JSON.stringify(ouvert(x))).toContain('ouvert');
      x.clore();
      x.jouer({ type: 'poserEtat', etat: 'passage-des-sargasses', value: 'ferme' }, { type: 'setFlag', flag: 'pris_dans_les_algues' });
      x.parler('les-sargasses', 'pilote-des-algues');
      expect(x.reponses()).toEqual(['r1', 'r3']);
    }));
    it('l’abordage : deux noyés montent à bord, et qui les repousse passe', () => {
      auLarge((x) => {
        x.poser(SARGASSES);
        prendre(x);
        for (const reponse of ['r1', 'r3', 'r1']) x.repondre(reponse);
        expect(x.s().battle?.combatants.map((c) => c.id)).toEqual(expect.arrayContaining(['mort-a-l-abordage-1', 'mort-a-l-abordage-2'].map((id) => expect.stringContaining(id))));
      });
      auLarge((x) => {
        x.poser(SARGASSES);
        x.j.o.partie.jouerLeFlowDeScene({ flow: PAQUET.scenes.find((d) => d.id === SARGASSES)!.encounters!.find((e) => e.id === 'abordage-des-noyes')!.onVictory! });
        expect([x.s().dialogue?.dialogue.id, JSON.stringify(ouvert(x))]).toEqual(['abordage-repousse', expect.stringContaining('ouvert')]);
      });
    });
  });

  it('Tenebrel garde la plaque sacrée, ou la laisse passer pour vingt couronnes d’or ou à qui la cache ; Saelith en donne trois cents', () => auLarge((x) => {
    const { recevoir, parler, repondre, clore, poser, porte, gain, s } = x;
    x.jouer({ type: 'ops', on: 'groupe', ops: [{ op: 'money', montant: { brass: 9600 }, groupe: true }] });
    poser(POINTE);
    const passer = (geste: () => void) => {
      x.jouer({ type: 'poserEtat', etat: 'fouille-de-la-pointe', value: 'due' });
      geste();
      clore();
      return porte(PLAQUE);
    };
    const port = 'la-pointe-de-la-lustrie-port';
    expect(passer(() => { recevoir(PLAQUE, 2); parler(port, 'tenebrel', 'r1', 'r2'); }), 'refuser de payer').toBe(0);
    recevoir(PLAQUE);
    expect(gain(() => expect(passer(() => { parler(port, 'tenebrel', 'r1'); repondre('r1'); }), 'payer').toBe(1))).toBe(-4800);
    expect(passer(() => lesDesA(DE, REUSSI, () => parler(port, 'tenebrel', 'r2'))), 'cacher').toBe(1);
    expect(passer(() => { lesDesA(DE, RATE, () => parler(port, 'tenebrel', 'r2')); repondre('r1'); }), 'mal cacher, puis payer').toBe(1);
    parler(port, 'saelith', 'r1');
    const plaque = marchandEnVue(s())!.vente.heros.flatMap((h) => h.possessions).find((p) => p.objet === PLAQUE)!;
    expect([toBrass(plaque.gain), plaque.refus]).toEqual([300 * 240, null]);
  }), 60_000);

  it('vingt sacs de grain se paient cinq couronnes à la Playa et quinze à Santa Magritta, une fois par commande', () => auLarge((x) => {
    const { aller, parler, clore, poser, porte, gain, s, reponses, jouer, recevoir, trajet } = x;
    const duGrain = () => s().objectives.some((o) => o.id === 'le-grain-de-santa-magritta');
    poser(MAGRITTA);
    parler('santa-magritta-place', 'elcano', 'r1', 'r1');
    clore();
    expect(duGrain()).toBe(true);
    poser(PLAYA);
    expect(gain(() => { parler('comptoir-du-negociant', 'aldegonde', 'r2', 'r-grain'); clore(); })).toBe(-1200);
    expect(porte(GRAIN)).toBe(20);
    jouer({ type: 'setFlag', flag: 'santa_magritta_connue' });
    recevoir('ration', 30);
    const passage = toBrass(trajet(PLAYA, 'mer-playa-santa-magritta')!.modes.find((m) => m.mode.id === 'knarr')!.prix!);
    expect(gain(() => aller(drainerCeQuiArrete, 'mer-playa-santa-magritta', MAGRITTA)), 'porté par mer et livré, le passage payé').toBe(3600 - passage);
    expect([porte(GRAIN), duGrain()]).toEqual([0, false]);
    parler('santa-magritta-place', 'elcano');
    expect(reponses(), 'la commande est faite').not.toContain('r1');
  }), 60_000);

  it('chaque port donne du travail à un héros sans le sou', () => auLarge(({ poser, parler, clore, gain }) => {
    const travaux: [string, string, string, string[], number, number][] = [
      [MAGRITTA, 'santa-magritta-place', 'nuno', ['r3', 'r1'], REUSSI, 48],
      [MAGRITTA, 'santa-magritta-place', 'ines', ['r1', 'r1'], REUSSI, 144],
      [BECHAFEN, 'nouvelle-bechafen-quai', 'black-jens', ['r1', 'r1'], REUSSI, 240],
      [BECHAFEN, 'nouvelle-bechafen-quai', 'black-jens', ['r1', 'r1'], RATE, 120],
      [POINTE, 'la-pointe-de-la-lustrie-port', 'tenebrel', ['r1', 'r1'], REUSSI, 144],
      [POINTE, 'la-pointe-de-la-lustrie-port', 'tenebrel', ['r1', 'r1'], RATE, 72],
    ];
    poser(POINTE);
    parler('la-pointe-de-la-lustrie-port', 'tenebrel', 'r1');
    clore();
    for (const [ou, scene, qui, reponses, de, solde] of travaux) {
      poser(ou);
      expect(gain(() => { lesDesA(DE, de, () => parler(scene, qui, ...reponses)); clore(); }), `${qui}, à ${de}`).toBe(solde);
    }
  }), 60_000);

  it('Inés et Renzo se disputent le même secret : qui sert l’un se ferme l’autre', () => {
    const place = 'santa-magritta-place';
    auLarge(({ parler, clore, reponses, gain }) => {
      expect(gain(() => { lesDesA(DE, REUSSI, () => parler(place, 'renzo', 'r1', 'r1')); clore(); })).toBe(180);
      parler(place, 'ines');
      expect(reponses()).toEqual(['r1']);
    });
    auLarge(({ parler, clore, reponses }) => {
      lesDesA(DE, REUSSI, () => parler(place, 'ines', 'r1', 'r1'));
      clore();
      parler(place, 'renzo');
      expect(reponses()).toEqual(['r1']);
    });
    auLarge(({ parler, clore, s }) => {
      lesDesA(DE, RATE, () => parler(place, 'renzo', 'r1', 'r1'));
      clore();
      parler(place, 'renzo');
      expect(s().dialogue?.nodeId, 'le sac pris par la garde').toBe('perdu');
    });
  });

  it('sans le sou, on travaille à bord : Nuno pose le groupe à la Playa, Wout à Santa Magritta, nourri', () => auLarge(({ jouer, poser, parler, ici, s, bourse }) => {
    jouer({ type: 'ops', on: 'groupe', ops: [{ op: 'money', montant: { brass: -9600 }, groupe: true }] });
    const avant = bourse();
    poser(POINTE);
    parler('la-pointe-de-la-lustrie-port', 'wout', 'r1', 'r1');
    expect(ici()).toBe(MAGRITTA);
    parler('santa-magritta-place', 'nuno', 'r4', 'r1');
    expect([ici(), s().scene?.id]).toEqual([PLAYA, lieu(PLAYA).scene.id]);
    expect([bourse(), s().party[0].hunger?.days ?? 0]).toEqual([avant, 0]);
  }), 60_000);

  it('chaque port a une auberge et un marché', () => {
    for (const id of [MAGRITTA, BECHAFEN, POINTE]) {
      expect(lieu(id).services!.map((x) => x.kind.id), id).toContain('auberge');
      expect(lieu(id).market, id).toBeDefined();
    }
  });
});
