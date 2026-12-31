/** Un aéronef posé en un lieu, et le carburant que tout navire y embarque : EER 014 l.43 ; DPG 29 l.21 ; MSRC 30 l.5-7 */
import { lotOuvert } from './cargaison.testkit';
import { describe, expect, it } from 'vitest';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import type { LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import type { Id } from '../data/schemas/grammaire/ref';
import { MINUTES_PER_DAY } from '../engine/clock';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { cargoTotalEnc } from '../engine/cargo';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import type { ShipPoste } from '../engine/types';
import { postesDeLaCoque } from '../engine/vehicle';
import { formatMoney, fromBrass, toBrass, toMoney } from '../engine/money';
import { PREPARER, preparerAQuai, zonesDuCommerce } from '../hote/commerce';
import { avitaillement } from '../hote/escale';
import { zonesDeLEcran } from '../hote/ecran/ensemble';
import type { Element, Entite, Formulaire } from '../hote/elements';
import { fenetreADessiner } from '../hote/gestes';
import { projeter } from '../hote/projection';
import { PROJECTION_SANS_BORNE } from '../hote/formesDeLaProjection';
import { fixtureText } from '../i18n/fixtureText';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { conditionCtxDe, partyMoneyTotal } from './bourseFlow';
import { verserEnBourse } from './bourse.testkit';
import { bulkCarriers, encEmbarquable } from './carriers';
import { avecLaPosition } from './compagnies';
import { avitaillementEnVue } from './escaleEnVue';
import { prendreLesPieces, rendreLesPieces } from './monde/coqueDeCampagne';
import { avitaillerLeNavire, devisDAvitaillement, refusDeGesteAQuai } from './portFlow';
import { quaiDuGroupe } from './worldMap';
import { emptyScene } from './monde/sceneNeuve';

const source = { book: 'empire-en-ruine', page: 38 };
const TOURBE = 'tourbe-de-fixture' as Id<'cargo'>;
const RHUM = 'rhum-de-fixture' as Id<'cargo'>;
const [ZEPPELIN, CHALAND, COGUE] = ['zeppelin-de-fixture', 'chaland-de-fixture', 'cogue-de-fixture'];
const DRAPEAU = 'port-ouvert';
const [ICI, AILLEURS] = ['clairiere', 'bourg'].map(lieuDeTest);

const coque = (id: string, voie: string, cargaisons: Id<'cargo'>[]) => ({
  id, type: 'vehicles', label: id, source, enc: 1, voies: [{ voie: { id: voie } }],
  hull: { char: { endurance: 30, B: 20 }, bodyShape: 'vehicule' }, ...(voie === 'aerien' ? { plafond: 800 } : {}),
  manoeuvre: 0, ship: { crew: 2, longueurM: 10, capacity: 100, traits: [] },
  propulsions: cargaisons.length
    ? cargaisons.map((id) => ({ propulsion: { id: 'turbine-aeronautique' }, m: 5, crew: 1, carburant: { heures: 4, cargo: { cargo: { id }, enc: 3 } } }))
    : [{ propulsion: { id: 'avirons' }, m: 3, crew: 1 }],
});
const saisons = (prix: number) => ({ printemps: prix, ete: prix, automne: prix, hiver: prix });
const CAT = catalogueAvec({
  'cargoes.json': [
    { id: TOURBE, type: 'cargoes', label: 'Tourbe de fixture', voie: 'terre', price: saisons(5), source },
    { id: RHUM, type: 'cargoes', label: 'Rhum de fixture', voie: 'terre', price: { dice: { n: 1, sides: 10 } }, source },
  ],
  'vehicles.json': [coque(ZEPPELIN, 'aerien', [TOURBE, TOURBE, RHUM]), coque(CHALAND, 'fluvial', [TOURBE]), coque(COGUE, 'maritime', [])],
  'croissances.json': [{ id: 'colonie-de-fixture', type: 'croissances', label: 'Colonie', source, commerce: { kind: 'flag', expr: DRAPEAU }, paliers: [] }],
} as unknown as LivreDeTest);

/** Le groupe et son navire `vehicleId` dans une clairière sans port. */
function pose(vehicleId: string, { escale = ICI, croissance = false, halle = false, cargo = [] as { uid: string; cargoId: string; enc: number; basePriceGold: number }[] } = {}): Banc {
  const banc = ouvrirLeBanc();
  banc.recomposer(CAT);
  const { getState, setState } = banc;
  setState({ party: [combattantDeTest({ id: 'pilote', camp: 'groupe' })], scene: emptyScene('halte', 2, 2), mode: 'exploration', battle: null });
  setState({
    worldMap: {
      id: 'carte', label: 'Carte', routes: [],
      places: [
        { id: ICI, label: 'Clairière', pos: { x: 0, y: 0 }, scene: { id: 'halte' }, ...(croissance ? { croissance: { id: 'colonie-de-fixture' } } : {}), ...(halle ? { taille: 3, richesse: 3, market: { produits: [] } } : {}) },
        { id: AILLEURS, label: 'Bourg', pos: { x: 9, y: 0 }, scene: { id: 'halte' } },
      ],
    } as never,
  });
  setState(avecLaPosition(getState(), { lieu: ICI }));
  setState({ vessel: { uid: 'navire-1', vehicleId, escale, jauges: {}, cargo } });
  verserEnBourse(getState, setState, 'pilote', { gold: 20, silver: 0, brass: 0 });
  return banc;
}
const plein = (enc: number) => ({ [TOURBE]: enc });

describe('l’aéronef se pose en tout lieu', () => {
  it('le quai du groupe : l’aéronef et le bateau fluvial sans port, le navire de mer non', () => {
    const s = pose(ZEPPELIN).getState();
    expect([ZEPPELIN, CHALAND, COGUE].map((vehicleId) => quaiDuGroupe(s, { vehicleId }, conditionCtxDe(s), CAT))).toEqual([{ escale: ICI }, { escale: ICI }, {}]);
  });

  it('posé ailleurs, sa cale n’est pas avec le groupe', () => {
    const aBord = (escale: typeof ICI) => bulkCarriers(pose(ZEPPELIN, { escale }).getState(), CAT).map((c) => c.id);
    expect([aBord(ICI), aBord(AILLEURS)]).toEqual([['navire-1'], []]);
  });

  it('le chantier, l’équipage et les vivres du navire de mer lui restent refusés', () => {
    const s = pose(ZEPPELIN).getState();
    expect([refusDeGesteAQuai(s), devisDAvitaillement(s, {}, 1).refus, devisDAvitaillement(s, {}, 1, plein(1)).refus])
      .toEqual(Array(3).fill({ motif: 'gesteMaritimeIndisponible' }));
  });
});

describe('l’équipage à l’escale (MDG 75 l.29-31)', () => {
  it.each([[COGUE, 0], [CHALAND, 5], [ZEPPELIN, 5]])('%s : après un jour, %i jours sans vivre frais', (vehicleId, jours) => {
    const { getState, setState } = pose(vehicleId);
    setState({ vessel: { ...getState().vessel!, crew: [{ role: 'marin', count: 1 }], porteurDeLEquipage: { regimeDeBord: { joursSansVivreFrais: 5, joursDeSoupe: 0 } } } });
    getState().avancerLHorloge(MINUTES_PER_DAY);
    expect(getState().vessel!.porteurDeLEquipage?.regimeDeBord?.joursSansVivreFrais).toBe(jours);
  });
});

describe('le carburant s’embarque à l’escale', () => {
  it.each([ZEPPELIN, CHALAND])('%s : au prix de la saison, débité au groupe, en cale à ce prix, dit au journal', (vehicleId) => {
    const { getState, setState } = pose(vehicleId);
    const bourse = toBrass(partyMoneyTotal(getState));
    const devis = devisDAvitaillement(getState(), {}, 0, plein(12));
    expect([devis.carburants, devis.total, devis.refus]).toEqual([[{ id: TOURBE, prixGold: 0.5 }], toMoney({ gold: 6 }), null]);
    const lignes = avitaillerLeNavire(getState, setState, {}, 0, plein(12));
    expect(getState().vessel!.cargo).toEqual([{ uid: expect.any(String), cargoId: TOURBE, enc: 12, basePriceGold: 0.5 }]);
    expect(bourse - toBrass(partyMoneyTotal(getState))).toBe(toBrass({ gold: 6, silver: 0, brass: 0 }));
    expect(lignes.map((e) => (e.sorte === 'fait' ? e.fait.genre : e.sorte))).toEqual(['chargement', 'argent']);
  });

  it('refuse sans rien changer : cale, bourse, marchandise que le navire ne brûle pas ou au prix tiré aux dés, quantité, quai, commerce', () => {
    const refus = (banc: Banc, carburants: Partial<Record<Id<'cargo'>, number>>) => {
      const { getState, setState } = banc;
      const { vessel, party } = getState();
      const raison = devisDAvitaillement(getState(), {}, 0, carburants).refus;
      expect(avitaillerLeNavire(getState, setState, {}, 0, carburants)).toEqual([]);
      expect([getState().vessel, getState().party]).toEqual([vessel, party]);
      return raison;
    };
    const place = encEmbarquable(pose(ZEPPELIN).getState(), CAT);
    expect(place).toBeGreaterThan(0);
    expect([
      refus(pose(ZEPPELIN), plein(place + 1)), refus(pose(ZEPPELIN), plein(41)), refus(pose(COGUE), plein(1)), refus(pose(ZEPPELIN), { [RHUM]: 1 }),
      refus(pose(ZEPPELIN), plein(-1)), refus(pose(ZEPPELIN), plein(1.5)), refus(pose(ZEPPELIN), plein(0)),
      refus(pose(ZEPPELIN, { escale: AILLEURS }), plein(1)), refus(pose(ZEPPELIN, { croissance: true }), plein(1)),
    ]).toEqual([
      { motif: 'calePleine' }, { motif: 'bourseInsuffisante', cout: fromBrass(41 * 120) }, { motif: 'carburantHorsVente', cargaison: { id: TOURBE } }, { motif: 'carburantHorsVente', cargaison: { id: RHUM } },
      { motif: 'avitaillementVide' }, { motif: 'avitaillementVide' }, { motif: 'gesteMaritimeIndisponible' },
      { motif: 'pasAQuai' }, { motif: 'sansCommerce', qui: fixtureText('Clairière') },
    ]);
  });
});

describe('le matériel de bord se remplace là où l’on commerce (EER 014 l.79)', () => {
  const BIDON = 'bidon-d-eau-pressurise' as Id<'trapping'>;
  const BACHE = 'bache-humide' as Id<'trapping'>;
  /** Le ballon posé, deux bidons vides et une bâche entamée. */
  const use = (options?: Parameters<typeof pose>[1]) => {
    const banc = pose('ballon-de-guerre', options);
    banc.setState({ vessel: { ...banc.getState().vessel!, materielUse: { [BIDON]: 2, [BACHE]: 2 } } });
    return banc;
  };

  it('chaque pièce rend ses usages, au prix du catalogue, sans toucher aux vivres', () => {
    const { getState, setState } = use();
    const avant = toBrass(partyMoneyTotal(getState));
    expect(devisDAvitaillement(getState(), {}, 0).materiel).toEqual([{ categorie: 'trappings', id: BIDON, max: 2, prix: fromBrass(240) }, { categorie: 'trappings', id: BACHE, max: 1, prix: fromBrass(192) }]);
    expect(avitaillerLeNavire(getState, setState, { [BIDON]: 1, [BACHE]: 1 }, 0)).not.toEqual([]);
    expect([getState().vessel!.materielUse, getState().vessel!.provisions, avant - toBrass(partyMoneyTotal(getState))]).toEqual([expect.objectContaining({ [BIDON]: 1, [BACHE]: 0 }), undefined, 432]);
  });

  describe('l’armement du navire (MDG 57 l.45-59)', () => {
    const BOULET = 'boulet-et-poudre' as Id<'trapping'>;
    const [BRISEUR, ORGUE] = ['canon-briseur', 'canon-orgue-nain'] as Id<'engin'>[];
    /** Le navire `vehicleId` après une bataille de sa coque, où `bataille` a joué de ses pièces de série. */
    const arme = (vehicleId: string, bataille: (postes: ShipPoste[]) => void) => {
      const banc = pose(vehicleId);
      const { vessel, catalogue } = banc.getState();
      const serie = postesDeLaCoque(undefined, entreeDe('vehicles', vehicleId, catalogue))!;
      const coque = combattantDeTest({ id: 'coque' });
      prendreLesPieces(coque, vessel!, serie, catalogue);
      bataille(coque.postes!);
      banc.setState({ vessel: { ...vessel!, pieces: rendreLesPieces(coque, vessel!, serie, catalogue) } });
      verserEnBourse(banc.getState, banc.setState, 'pilote', { gold: 300, silver: 0, brass: 0 });
      const avant = toBrass(partyMoneyTotal(banc.getState));
      /** Les pièces à bord à la bataille suivante : l'engin, son bord, son coffre. */
      const aBord = () => {
        prendreLesPieces(coque, banc.getState().vessel!, serie, catalogue);
        return coque.postes!.map(({ item, side, ammo }) => [item.trappingId, side, ammo?.map((m) => m.qty)]);
      };
      return { ...banc, aBord, depense: () => avant - toBrass(partyMoneyTotal(banc.getState)) };
    };

    it('la bataille finie, une torpille dont la minuterie court est éjectée, une torpille calée reste au tube (DPG 30 l.165-167)', () => {
      const { aBord } = arme('nautilus', ([, , a, b]) => { a.minuterie = { rounds: 2, explosion: { dr: 9 } }; b.minuterie = { rounds: 1 }; });
      expect(aBord().slice(2).map(([, , coffre]) => coffre)).toEqual([[1], [2]]);
    });

    it('les munitions tirées se rachètent, au prix du catalogue ; les coffres pleins n’en prennent pas', () => {
      const { getState, setState, depense, aBord } = arme('dirigeable-petit', ([a, b]) => { a.ammo![0].qty = 9; b.ammo![0].qty = 8; });
      expect(devisDAvitaillement(getState(), {}, 0).materiel).toEqual([{ categorie: 'trappings', id: BOULET, max: 3, prix: fromBrass(96) }]);
      avitaillerLeNavire(getState, setState, { [BOULET]: 2 }, 0);
      expect([aBord(), depense()]).toEqual([[[BRISEUR, 'proue', [10]], [BRISEUR, 'proue', [9]]], 192]);
      expect(devisDAvitaillement(getState(), { [BOULET]: 2 }, 0).refus).toMatchObject({ motif: 'vivreHorsVente' });
    });

    it('la pièce perdue se rachète et reprend son bord, à son rang', () => {
      const { getState, setState, depense, aBord } = arme('dirigeable-grand', ([a]) => { a.item.destroyed = true; });
      const prix = entreeDe('siegeEngines', ORGUE, catalogueDuProcessus())!.price;
      expect(aBord()).toEqual([[ORGUE, 'tribord', undefined]]);
      expect(devisDAvitaillement(getState(), {}, 0).materiel).toEqual([{ categorie: 'siegeEngines', id: ORGUE, max: 1, prix }]);
      expect(avitaillementEnVue(getState(), getState().vessel!).materiel.map((m) => m.nom)).toEqual([entreeDe('siegeEngines', ORGUE, catalogueDuProcessus())!.label]);
      avitaillerLeNavire(getState, setState, { [ORGUE]: 1 }, 0);
      expect([aBord().map((p) => p.slice(0, 2)), depense()]).toEqual([[[ORGUE, 'babord'], [ORGUE, 'tribord']], toBrass(prix)]);
      expect(devisDAvitaillement(getState(), {}, 0).materiel).toEqual([]);
    });

    it('elle revient neuve, coffre vide ; ses munitions s’achètent avec elle, ou plus tard', () => {
      const perdue = () => arme('dirigeable-petit', ([, b]) => { b.item.qualities.push({ id: 'precise' }); b.item.destroyed = true; });
      const { getState, setState, aBord } = perdue();
      const enVente = (quantites: object) => devisDAvitaillement(getState(), quantites, 0).materiel.map(({ id, max }) => [id, max]);
      expect([enVente({}), enVente({ [BRISEUR]: 1 })]).toEqual([[[BRISEUR, 1]], [[BRISEUR, 1], [BOULET, 10]]]);
      avitaillerLeNavire(getState, setState, { [BRISEUR]: 1, [BOULET]: 4 }, 0);
      expect(aBord()).toEqual([[BRISEUR, 'proue', [10]], [BRISEUR, 'proue', [4]]]);
      expect(getState().vessel!.pieces![1].item.qualities).toEqual(getState().vessel!.pieces![0].item.qualities);
      const vide = perdue();
      avitaillerLeNavire(vide.getState, vide.setState, { [BRISEUR]: 1 }, 0);
      expect([vide.aBord()[1], devisDAvitaillement(vide.getState(), {}, 0).materiel.map(({ id, max }) => [id, max])]).toEqual([[BRISEUR, 'proue', []], [[BOULET, 10]]]);
    });
  });

  it('refusé au-delà de ce qui manque, et là où nul ne commerce', () => {
    const refus = (banc: Banc, n: number) => devisDAvitaillement(banc.getState(), { [BIDON]: n }, 0).refus;
    expect([refus(use(), 2), refus(use(), 3), refus(use({ croissance: true }), 1)])
      .toEqual([null, { motif: 'vivreHorsVente', vivre: { id: BIDON } }, { motif: 'sansCommerce', qui: fixtureText('Clairière') }]);
  });

  it('à l’écran, chaque pièce usée a sa saisie, bornée à ce qui manque', () => {
    const [groupe] = avitaillement(use().getState());
    const f = groupe.elements.find((e): e is Formulaire => e.type === 'formulaire')!;
    expect(f.champs[0]).toMatchObject({ nom: 'quantites', champs: [{ nom: BIDON, max: 2 }, { nom: BACHE, max: 1 }] });
  });
});

describe('l’avitaillement à l’écran', () => {
  const formulaire = (elements: readonly Element[]) => (elements.find((e): e is Entite => e.type === 'entite' && e.id === 'escale/avitaillement'))?.elements.find((e): e is Formulaire => e.type === 'formulaire');

  it('la saisie du carburant porte son prix et la place de la cale ; l’eau et les vivres du navire de mer n’y sont pas', () => {
    const { getState } = pose(ZEPPELIN, { cargo: [{ uid: 'lot', cargoId: TOURBE, enc: 7, basePriceGold: 0.5 }] });
    const [groupe] = avitaillement(getState());
    const f = formulaire([groupe])!;
    expect(groupe.elements[0]).toMatchObject({ type: 'puce', id: 'carburant/' + TOURBE, valeur: '7' });
    expect([f.verbe, f.refus, f.champs.map((c) => c.nom)]).toEqual(['avitaillerLeNavire', null, ['quantites', 'tonneaux', 'carburants']]);
    expect(f.champs).toMatchObject([
      { champs: [] }, { type: 'fixe', valeur: 0 },
      { champs: [{ nom: TOURBE, libelle: expect.stringContaining('Tourbe de fixture · 10/– '), min: 0, max: encEmbarquable(getState(), CAT) }] },
    ]);
    expect(getState().vessel!.cargo && cargoTotalEnc(getState().vessel!.cargo!, TOURBE)).toBe(7);
  });

  it.each([[ZEPPELIN, true], [COGUE, false]])('à la halle d’un lieu sans port, %s : %s', (vehicleId, offert) => {
    const banc = pose(vehicleId, { halle: true });
    banc.actions.ouvrirLeMarche();
    if (lotOuvert(banc.getState())) banc.actions.jetValider('cascade');
    banc.setState({ pendingCascade: null });
    const etat = banc.getState();
    expect(etat.landMarket).not.toBeNull();
    const p = projeter(etat, 0, 0, PROJECTION_SANS_BORNE), fenetre = fenetreADessiner(etat);
    const zones = zonesDeLEcran(etat, p, fenetre, null, null, []);
    expect(formulaire(zones['fenetre.corps']) !== undefined).toBe(offert);
    const tenue = preparerAQuai({}, { type: PREPARER, args: ['carburants', TOURBE, 3] })!;
    const service = zonesDuCommerce(etat, p, fenetre, zones, tenue)!['commerce.services']!.find((x) => x.id === 'avitaillement');
    expect(service !== undefined).toBe(offert);
    if (!service) return;
    const dit = (id: string) => service.page!.elements.find((e) => e.id === id);
    expect([dit(TOURBE), dit('total'), dit('avitailler')]).toMatchObject([
      { valeur: formatMoney(fromBrass(3 * 120)) }, { valeur: formatMoney(fromBrass(3 * 120)) }, { refus: null, jeu: { args: [{}, 0, { [TOURBE]: 3 }] } },
    ]);
  });
});
