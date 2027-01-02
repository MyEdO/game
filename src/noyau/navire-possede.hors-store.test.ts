/**
 * Le navire qui s'achète, se vend, s'arme et se laisse à quai, et la pièce d'un poste qui s'y échange, joués au noyau.
 * MDG 54 l.21-37, MDG 57 l.21-59 ; DPG 27 l.96 ; DPG 29 l.38 ; MyEdO/game#7899
 */
import { describe, expect, it } from 'vitest';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { withBourseMoney } from '../engine/bourse';
import { lignesDuService } from '../engine/modificateursDAttaque';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { toBrass, toMoney } from '../engine/money';
import type { Possession, PossessionInput } from '../engine/possession';
import { mannedPosteWeapon } from '../engine/items/postes';
import { armeServie, serviceDeLaPiece } from '../engine/warMachineCrew';
import { garanti } from '../lib/garanti';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { partyMoneyTotal } from './bourseFlow';
import { encEmbarquable } from './carriers';
import { avecLaPosition } from './compagnies';
import { ouvrirLInterlude } from './interlude/ouverture';
import { orderCatalog } from '../engine/activities';
import { catalogEntryOf, unitIdsOfKind } from '../engine/articles';
import { rafistoler } from '../engine/critiquesAuRegistre';
import { prixDuCarenage } from '../engine/seaNavigation';
import { reparationsDeLaCoque } from '../engine/shipBuild';
import { refusDeLUniteAuLieu } from './commerceDesUnites';
import { postesAArmer, refusDeMonterLaPiece } from './echangeDePiece';
import { auSiege } from '../hote/geste.testkit';
import { creerPartie, etatInitialDuJeu, type EtatDeJeu } from './index';
import { devisDeVente, unitesDeLEtal } from './merchantFlow';
import { marchandEnVue } from './marchandEnVue';
import { acheterAuPanier } from './marchand.testkit';
import { objetDuNarratif } from './monde/resolveursDuNarratif';
import { piecesDeSerie, prendreLesPieces } from './monde/coqueDeCampagne';
import { postesDeLaCoque } from '../engine/vehicle';
import { refusDArmer, refusDeDesarmer } from './navireDeCampagne';
import { devisDAvitaillement } from './portFlow';
import { ajouterLaPossession } from './possessionsFlow';
import { resolvePortRef } from './worldMap';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { emptyScene } from './monde/sceneNeuve';

const CAT = catalogueDuBanc();
const [A, B] = [lieuDeTest('A'), lieuDeTest('B')];
const PORT = CAT['naval-ports.json'].find((p) => p.chantierNavalSpecialise)!.id;

let banc: Banc;
const get = () => banc.getState();
const prixDe = (id: string): number => toBrass(entreeDe('vehicles', id, CAT)!.purchase!.price!);
const possession = (uid: string): Possession => garanti(get().possessions.find((p) => p.uid === uid), uid, 'possession');
const bourse = (): number => toBrass(partyMoneyTotal(get));

/** Le groupe au port A, qu'une route de terre relie à B ; `etat` par-dessus. */
function auPort(etat: Partial<EtatDeJeu> = {}, port = true): void {
  banc = ouvrirLeBanc({ graine: 3, catalogue: CAT, cadence: 'manuel', etat: {
    ...etatInitialDuJeu(),
    screen: 'campaign',
    party: tousLesHerosDeScenario(idsDeTest).slice(0, 2).map((h) => withBourseMoney(h, { gold: 9000, silver: 0, brass: 0 }, idsDeTest)),
    scene: { ...emptyScene('port', 2, 2), label: 'Port' },
    gameTime: 8 * 60,
    worldMap: { id: 'm', label: 'Mer', places: [
      { id: A, label: 'Port', pos: { x: 0, y: 0 }, scene: { id: 'port' }, ...(port ? { port: resolvePortRef({ navalPort: { id: PORT } }) } : { services: [{ id: 'cale', kind: { id: 'chantier' } }] }) },
      { id: B, label: 'Bourg', pos: { x: 1, y: 0 } },
    ], routes: [{ id: 'r', a: { id: A }, b: { id: B }, modes: ['diligence'], km: 10 }] } as never,
    ...avecLaPosition(etatInitialDuJeu(), { lieu: A }),
    ...etat,
  } });
}
const donner = (p: Partial<PossessionInput> & { nature: Possession['nature'] }, avec = false): string =>
  ajouterLaPossession(get, banc.setState, { ownerId: get().party[0].id, location: avec ? { kind: 'avec-son-proprietaire' } : { kind: 'au-lieu', ref: { lieu: A } }, items: [], ...p } as PossessionInput);
const donnerLeNavire = (vehicleId: string): string => donner({ nature: 'navire', vehicleId, jauges: {} } as never);
const donnerLEngin = (trappingId: string): string => donner({ nature: 'engin', trappingId } as never, true);

/** La boutique du port ouverte, `stock` en rayon. */
function ouvrirLeChantier(stock: string[] = [], service = 'port'): void {
  banc.setState({ merchantStocks: { [`lieu:${A}:${service}`]: { stock: stock.map((id) => ({ id, qty: 1 })), rolledAt: get().gameTime } } });
  get().ouvrirLaBoutique(service);
}
const vente = () => devisDeVente(get().merchant!, get(), objetDuNarratif(get().campaignNarratif, CAT), CAT);

describe('acheter un navire au port', () => {
  it('la coque achetée se paie à son prix et devient le navire de campagne, à quai, au nom de son acheteur', () => {
    auPort();
    ouvrirLeChantier(['knarr']);
    const avant = bourse();
    acheterAuPanier(get, 'knarr');
    expect(avant - bourse()).toBe(prixDe('knarr'));
    expect(get().vessel).toMatchObject({ vehicleId: 'knarr', escale: A, titre: { ownerId: get().party[0].id } });
    expect(get().possessions).toEqual([]);
  });

  it('un groupe qui mène déjà un navire reçoit la coque au registre, à quai', () => {
    auPort();
    get().armerLeNavire(donnerLeNavire('cogue'));
    ouvrirLeChantier(['knarr']);
    acheterAuPanier(get, 'knarr');
    expect(get().vessel?.vehicleId).toBe('cogue');
    expect(get().possessions).toMatchObject([{ nature: 'navire', vehicleId: 'knarr', location: { kind: 'au-lieu', ref: { lieu: A } } }]);
  });

  it('un navire exotique se commande, et arrive à quai au prochain interlude (LDB 23 l.176-182)', () => {
    auPort();
    expect(orderCatalog(CAT).map((o) => o.id)).toContain('nautilus');
    banc.setState({ pendingOrders: [{ genre: 'commande', heroId: get().party[0].id, articleId: 'nautilus' }] as never });
    ouvrirLInterlude(get, banc.setState);
    expect(get().pendingOrders).toEqual([]);
    expect(get().vessel).toMatchObject({ vehicleId: 'nautilus', escale: A, titre: { ownerId: get().party[0].id } });
  });

  it('l’étal range d’abord les navires, à part des engins et des munitions', () => {
    auPort();
    ouvrirLeChantier(['canon-petit', 'boulet-et-poudre', 'knarr']);
    expect(marchandEnVue(get(), CAT)!.etal.map((f) => [f.id, f.articles.map((a) => a.id)])).toEqual([['navires', ['knarr']], ['ammo', ['boulet-et-poudre']], ['engins', ['canon-petit']]]);
  });

  it('le port ne met en rayon que les coques de ses eaux, et le chantier d’un lieu sans eau aucune', () => {
    auPort();
    const coques = () => get().merchant!.stock.flatMap(({ id }) => (entreeDe('vehicles', id, CAT)?.ship ? [id] : []));
    const vus = new Set<string>();
    for (let jour = 0; jour < 40; jour++) {
      banc.setState({ gameTime: get().gameTime + 30 * 24 * 60 });
      get().ouvrirLaBoutique('port');
      coques().forEach((id) => vus.add(id));
    }
    expect(vus.size).toBeGreaterThan(3);
    for (const id of vus) expect(entreeDe('vehicles', id, CAT)!.voies!.some((v) => ['maritime', 'aerien'].includes(v.voie.id)), id).toBe(true);
    expect([...vus].some((id) => entreeDe('vehicles', id, CAT)!.purchase!.horsCommerce)).toBe(false);
  });

  it('un lieu sans Port, au bout d’une route de mer, ne vend aucun navire de mer : nul n’y embarquerait', () => {
    auPort({}, false);
    banc.setState((s) => ({ worldMap: { ...s.worldMap!, routes: s.worldMap!.routes.map((r) => ({ ...r, modes: ['mer'] })) } }) as never);
    expect(refusDeLUniteAuLieu(get(), 'cogue')).toMatchObject({ motif: 'coqueSansEaux' });
    expect(refusDeLUniteAuLieu(get(), 'dirigeable-petit')).toBeNull();
  });
});

describe('prendre la mer et laisser le navire à quai', () => {
  it('le navire laissé à quai garde sa coque, ses pièces et sa cale, et les retrouve une fois armé et la partie rechargée', () => {
    auPort();
    const uid = donnerLeNavire('cogue');
    get().armerLeNavire(uid);
    banc.setState({ vessel: { ...get().vessel!, wounds: { current: 5, max: 60 }, cargo: [{ uid: 'l', cargoId: 'vin', enc: 10, basePriceGold: 1 }] as never } });
    const { escale: _e, titre: _t, ...corps } = get().vessel!;
    get().desarmerLeNavire();
    expect(get().vessel).toBeNull();
    expect(possession(uid)).toMatchObject({ ...corps, nature: 'navire', location: { kind: 'au-lieu', ref: { lieu: A } } });
    get().armerLeNavire(uid);
    chargerSurLeBanc(banc, sauverLeBanc(banc));
    expect(get().vessel).toMatchObject({ ...corps, escale: A, titre: { ownerId: get().party[0].id } });
  });

  it('armer un second navire laisse le premier à quai', () => {
    auPort();
    const [premier, second] = [donnerLeNavire('cogue'), donnerLeNavire('knarr')];
    get().armerLeNavire(premier);
    get().armerLeNavire(second);
    expect(get().vessel?.uid).toBe(second);
    expect(get().possessions.map((p) => p.uid)).toEqual([premier]);
  });

  it('un équipage à bord, un navire resté ailleurs, un groupe loin du quai : refusé, rien ne bouge', () => {
    auPort();
    const [mien, loin] = [donnerLeNavire('cogue'), donner({ nature: 'navire', vehicleId: 'knarr', jauges: {}, location: { kind: 'au-lieu', ref: { lieu: B } } } as never)];
    expect(refusDArmer(get(), loin)).toMatchObject({ motif: 'possessionAilleurs' });
    get().armerLeNavire(mien);
    banc.setState({ vessel: { ...get().vessel!, crew: [{ role: 'marin', count: 2 }] as never } });
    expect(refusDeDesarmer(get())).toEqual({ motif: 'equipageABord' });
    get().desarmerLeNavire();
    expect(get().vessel?.uid).toBe(mien);
    banc.setState({ vessel: { ...get().vessel!, crew: undefined }, ...avecLaPosition(get(), { lieu: B }) });
    expect(refusDeDesarmer(get())).toEqual({ motif: 'pasAQuai' });
  });
});

describe('revendre ses unités', () => {
  it('le bouton de l’étal met au lot et en retire le navire de campagne comme l’unité du registre', () => {
    auPort();
    get().armerLeNavire(donnerLeNavire('cogue'));
    const engin = donnerLEngin('canon-moyen');
    ouvrirLeChantier();
    const partie = creerPartie(get(), { graine: 4, catalogue: CAT, cadence: 'manuel', desFixes: false, persisterLeHeros: () => {} });
    try {
      const bouton = (uid: string) => garanti(marchandEnVue(partie.etat(), CAT)!.vente.heros.flatMap((h) => h.possessions).find((x) => x.uid === uid), uid, 'bien à vendre').basculer;
      const auLot = () => (partie.etat().merchant!.sellCart ?? []).map((c) => c.uid);
      for (const uid of [get().vessel!.uid, engin]) {
        for (const lot of [[uid], []]) {
          const { verbe, args } = bouton(uid);
          auSiege({ partie }, verbe, [...args]);
          expect(auLot()).toEqual(lot);
        }
      }
    } finally {
      partie.fermer();
    }
  });
  it('le chantier reprend la coque à son taux, moins la remise en état de ses Blessures', () => {
    auPort();
    const uid = donnerLeNavire('cogue');
    ouvrirLeChantier();
    get().fenetreChoisir('marchand', 'ajouterALaVente', uid);
    const entiere = toBrass(vente().total);
    expect(entiere, 'le quart du prix, sans Marchandage').toBe(prixDe('cogue') / 4);
    const max = entreeDe('vehicles', 'cogue', CAT)!.hull!.char.B;
    banc.setState((s) => ({ possessions: s.possessions.map((p) => ({ ...p, wounds: { current: max - 20, max } }) as Possession) }));
    const abimee = toBrass(vente().total);
    expect(abimee).toBeLessThan(entiere);
    const avant = bourse();
    get().fenetreChoisir('marchand', 'vendre', true);
    expect(bourse() - avant).toBe(abimee);
    expect(get().possessions.filter((p) => !p.destroyed)).toEqual([]);
  });

  it('un navire pris à l’ennemi se vend la part de l’équipage ôtée, s’il en est à bord qui l’attendent (MDG 77 l.9, l.15-20)', () => {
    auPort();
    get().armerLeNavire(donnerLeNavire('cogue'));
    const uid = donnerLeNavire('cogue');
    const poserLeBord = (prise: boolean, role?: string) => banc.setState((s) => ({
      possessions: s.possessions.map((p) => ({ ...p, prise: prise || undefined }) as Possession),
      vessel: { ...s.vessel!, crew: role ? [{ role, count: 3 }] : [] },
    }));
    ouvrirLeChantier();
    get().fenetreChoisir('marchand', 'ajouterALaVente', uid);
    const gain = (prise: boolean, role?: string) => { poserLeBord(prise, role); return toBrass(vente().total); };
    const entier = prixDe('cogue') / 4;
    expect([gain(false, 'vigie'), gain(true), gain(true, 'navigateur'), gain(true, 'chirurgien')], 'un navire acheté, nul à bord, un officier, un médecin').toEqual([entier, entier, entier, entier]);
    expect([gain(true, 'mousse'), gain(true, 'vigie'), gain(true, 'artilleur')], 'un mousse, un marin, un mercenaire').toEqual([0.6 * entier, 0.6 * entier, 0.6 * entier]);
    const avant = bourse();
    get().fenetreChoisir('marchand', 'vendre', true);
    expect(bourse() - avant).toBe(0.6 * entier);
  });

  it('un navire pris le reste une fois armé, puis rendu au quai', () => {
    auPort();
    const uid = donner({ nature: 'navire', vehicleId: 'cogue', jauges: {}, prise: true } as never);
    get().armerLeNavire(uid);
    expect(get().vessel).toMatchObject({ uid, titre: { prise: true } });
    get().desarmerLeNavire();
    expect(possession(uid)).toMatchObject({ nature: 'navire', prise: true });
  });

  it('un navire se reprend moins ses Blessures rafistolées, son carénage et ce que ses pièces ont perdu', () => {
    auPort();
    const uid = donnerLeNavire('dirigeable-petit');
    ouvrirLeChantier();
    get().fenetreChoisir('marchand', 'ajouterALaVente', uid);
    const taux = 4, brasse = (gold: number) => toBrass({ gold, silver: 0, brass: 0 }), prixDuCanon = (id: string) => toBrass(toMoney(entreeDe('siegeEngines', id, CAT)!.price));
    const entier = toBrass(vente().total);
    const perte = (etat: object): number => {
      banc.setState((s) => ({ possessions: s.possessions.map((p) => ({ ...p, blessuresRafistolees: undefined, pieces: undefined, fouling: undefined, ...etat }) as Possession) }));
      return (entier - toBrass(vente().total)) * taux;
    };
    const { piece, serie } = piecesDeSerie(possession(uid) as never, CAT)[0];
    const tarif = reparationsDeLaCoque({ creatureId: 'dirigeable-petit', voie: undefined }, CAT)!.chantier.tarif;
    expect(perte({})).toBe(0);
    expect(perte({ blessuresRafistolees: 4 })).toBe(brasse(4 * tarif));
    expect(perte({ fouling: { niveau: 2 } })).toBe(brasse(prixDuCarenage('dirigeable-petit', 2, CAT)));
    expect(perte({ pieces: [{ item: { ...piece.item, destroyed: true } }] })).toBe(prixDuCanon(serie));
    expect(perte({ pieces: [{ item: { ...piece.item, trappingId: 'canon-petit' } }] })).toBe(prixDuCanon(serie) - prixDuCanon('canon-petit'));
  });

  it('le navire que le groupe mène se revend depuis son quai, sans l’y laisser d’abord', () => {
    auPort();
    const uid = donnerLeNavire('knarr');
    get().armerLeNavire(uid);
    ouvrirLeChantier();
    expect(unitesDeLEtal(get(), get().merchant!, CAT)).toMatchObject([{ bien: { uid }, refus: null }]);
    const avant = bourse();
    get().fenetreChoisir('marchand', 'ajouterALaVente', uid);
    get().fenetreChoisir('marchand', 'vendre', true);
    expect(bourse() - avant).toBe(prixDe('knarr') / 4);
    expect([get().vessel, get().possessions.filter((p) => !p.destroyed)]).toEqual([null, []]);
  });

  it('ce qu’un étal ne vend pas, il ne le reprend pas ; ce qui est chargé ou bien d’une Entreprise se refuse', () => {
    auPort();
    const bete = donner({ nature: 'bete', ref: { id: 'destrier' } } as never, true);
    const chargee = donnerLeNavire('cogue'), bien = donnerLeNavire('knarr');
    banc.setState((s) => ({ possessions: s.possessions.map((p) => (p.uid === chargee ? { ...p, cargo: [{ uid: 'l', cargoId: 'vin', enc: 1, basePriceGold: 1 }] as never } : p.uid === bien ? { ...p, bien: { etablissement: 'x' } } : p)) }));
    ouvrirLeChantier();
    const unites = new Map(unitesDeLEtal(get(), get().merchant!, CAT).map((u) => [u.bien.uid, u.refus]));
    expect(unites.has(bete)).toBe(false);
    expect(unites.get(chargee)).toMatchObject({ motif: 'possessionChargee' });
    expect(unites.get(bien)).toMatchObject({ motif: 'possessionDEntreprise' });
    get().fenetreChoisir('marchand', 'ajouterALaVente', chargee);
    get().fenetreChoisir('marchand', 'vendre', true);
    expect(possession(chargee).destroyed).toBeFalsy();
  });
});

describe('revendre une bête, un véhicule ou un engin', () => {
  /** Le groupe au lieu A, qui tient un marché aux bestiaux et un armurier. */
  const auMarche = (kind: string): void => {
    auPort();
    banc.setState((s) => ({ worldMap: { ...s.worldMap!, places: s.worldMap!.places.map((p) => (p.id === A ? { ...p, services: [{ id: 'etal', kind: { id: kind } }] } : p)) } }) as never);
  };
  const etal = (kind: string) => garanti(CAT['lieux-services.json'].find((s) => s.merchantArchetype?.id === kind), kind, 'service de l’archétype').id;
  it.each([
    ['maquignon', { nature: 'bete', ref: { id: 'cheval-de-trait' } }],
    ['maquignon', { nature: 'vehicule', vehicleId: 'charrette' }],
    ['armurier', { nature: 'engin', trappingId: 'canon-petit' }],
  ] as const)('l’étal %s la reprend à son taux, et son propriétaire en touche le prix', (archetype, bien) => {
    auMarche(etal(archetype));
    const uid = donner(bien as never, true);
    ouvrirLeChantier([], 'etal');
    get().fenetreChoisir('marchand', 'ajouterALaVente', uid);
    const gain = toBrass(vente().total);
    expect(gain).toBeGreaterThan(0);
    const avant = bourse();
    get().fenetreChoisir('marchand', 'vendre', true);
    expect(bourse() - avant).toBe(gain);
    expect(get().possessions.filter((p) => !p.destroyed)).toEqual([]);
  });

  it('un véhicule abîmé se reprend moins ce que ses Blessures, rafistolées comprises, et ses Critiques coûtent chez l’artisan', () => {
    auMarche(etal('maquignon'));
    const uid = donner({ nature: 'vehicule', vehicleId: 'diligence' } as never, true);
    ouvrirLeChantier([], 'etal');
    get().fenetreChoisir('marchand', 'ajouterALaVente', uid);
    const entier = toBrass(vente().total);
    const { B: max } = entreeDe('vehicles', 'diligence', CAT)!.hull!.char;
    const perte = (etat: object): number => {
      banc.setState((s) => ({ possessions: s.possessions.map((p) => ({ ...p, wounds: { current: max, max }, criticals: undefined, blessuresRafistolees: undefined, ...etat }) as Possession) }));
      return entier - toBrass(vente().total);
    };
    const couronne = entier / 150;
    expect(perte({})).toBe(0);
    expect(perte({ wounds: { current: max - 2, max } })).toBe(2 * couronne);
    expect(perte({ blessuresRafistolees: 3 })).toBe(3 * couronne);
    expect(perte({ criticals: ['roue-cassee'] })).toBe(couronne);
    expect(perte({ criticals: ['roue-cassee', 'roue-cassee'] })).toBe(2 * couronne);
    expect(perte({ criticals: [rafistoler('roue-cassee')] }), 'rafistolé, il reste à réparer').toBe(couronne);
    expect(perte({ conditions: [{ id: 'vehicule-hors-d-usage', value: 1 }] }), 'un État sans Critique').toBe(((entreeDe('etats', 'vehicule-hors-d-usage', CAT)!.reparation as { minutes: number }).minutes / 60) * couronne);
  });
});

describe('échanger la pièce d’un poste', () => {
  const armer = (vehicleId: string): string => { const uid = donnerLeNavire(vehicleId); get().armerLeNavire(uid); return uid; };
  const poste = (i = 0) => postesAArmer(get(), CAT)[i];
  const engins = () => get().possessions.flatMap((p) => (p.nature === 'engin' ? [p.exemplaire.trappingId] : []));
  const coque = () => {
    const c = { id: 'coque', items: [], weapons: [], conditions: [], characteristics: {} } as never as Parameters<typeof prendreLesPieces>[0];
    prendreLesPieces(c, get().vessel!, postesDeLaCoque(undefined, entreeDe('vehicles', get().vessel!.vehicleId, CAT))!, CAT);
    return c;
  };

  it('la pièce montée tient le poste, l’ancienne devient un engin du groupe, les munitions communes restent au coffre', () => {
    auPort();
    armer('dirigeable-petit');
    const engin = donnerLEngin('canon-petit');
    const { piece } = poste();
    get().monterLaPiece(engin, piece.item.uid);
    expect(poste().piece.item).toMatchObject({ uid: piece.item.uid, trappingId: 'canon-petit' });
    expect(poste().piece.ammo).toEqual(piece.ammo);
    expect(engins()).toEqual(['canon-briseur']);
    get().monterLaPiece(garanti(get().possessions.find((p) => p.nature === 'engin'), 'engin', 'engin').uid, piece.item.uid);
    expect([poste().piece.item.trappingId, ...engins()]).toEqual(['canon-briseur', 'canon-petit']);
  });

  it('les munitions que la neuve ne charge pas vont au propriétaire, et l’avitaillement lui en vend de siennes', () => {
    auPort();
    armer('dirigeable-petit');
    const { piece } = poste();
    get().monterLaPiece(donnerLEngin('baliste'), piece.item.uid);
    expect(get().party[0].items!.filter((i) => i.trappingId === 'boulet-et-poudre').reduce((n, i) => n + (i.qty ?? 1), 0)).toBe(piece.ammo![0].qty);
    expect(devisDAvitaillement(get(), {}, 0).materiel).toMatchObject([{ id: 'carreau-de-baliste', max: 12 }, { id: 'carreau-nain-norse' }].slice(0, 1));
  });

  it('une pièce plus lourde que celle de série rend la nacelle instable : −10 à chaque tir du bord ; une plus légère, non', () => {
    auPort();
    armer('dirigeable-petit');
    const { piece } = poste();
    const tempete = donnerLEngin('canon-tempete');
    const avant = encEmbarquable(get(), CAT);
    get().monterLaPiece(tempete, piece.item.uid);
    expect(encEmbarquable(get(), CAT), 'l’engin passe de la cale au poste, la pièce de série du poste à la cale').toBe(avant);
    banc.setState({ possessions: [] });
    const lourde = entreeDe('siegeEngines', 'canon-tempete', CAT)!.enc as number, serie = entreeDe('siegeEngines', 'canon-briseur', CAT)!.enc as number;
    expect(encEmbarquable(get(), CAT) - avant, 'l’ancienne débarquée').toBe(serie);
    expect(lourde).toBeGreaterThan(serie);
    const servie = (c = coque()) => armeServie(mannedPosteWeapon(c, c.postes![1], CAT)!, serviceDeLaPiece(c.postes![1], c, [], CAT), CAT);
    const instables = () => lignesDuService(servie(), CAT).filter((l) => JSON.stringify(l).includes('nacelle-instable'));
    expect(instables(), 'la pièce de série de l’autre poste en souffre aussi').toMatchObject([{ value: -10 }]);
    get().monterLaPiece(donnerLEngin('canon-petit'), piece.item.uid);
    expect(instables()).toEqual([]);
  });

  it('un bélier, une pièce hors service, un navire loin de son quai, un poids que la cale d’un navire du registre ne porte pas : refusé', () => {
    auPort();
    armer('dirigeable-petit');
    const refus = (engin: string, x = poste()) => refusDeMonterLaPiece(get(), engin, x);
    const [belier, canon] = [donnerLEngin('belier-ade2'), donnerLEngin('canon-tempete')];
    const uid = poste().piece.item.uid;
    expect(refus(belier)).toMatchObject({ motif: 'pieceSansAffut' });
    const duTank = CAT['siege-engines.json'].filter((e) => e.surSonVehicule).map((e) => e.id);
    expect(duTank).not.toHaveLength(0);
    for (const id of duTank) {
      expect(refus(donnerLEngin(id)), id).toMatchObject({ motif: 'pieceSansAffut' });
      expect([unitIdsOfKind('engin', CAT).includes(id), catalogEntryOf(id, CAT)], id).toEqual([false, undefined]);
    }
    banc.setState({ vessel: { ...get().vessel!, pieces: [{ item: poste().piece.item, horsService: true }] } });
    expect(refus(canon)).toMatchObject({ motif: 'pieceHorsService' });
    banc.setState({ vessel: { ...get().vessel!, pieces: undefined, escale: undefined } });
    expect(refus(canon)).toEqual({ motif: 'pasAQuai' });
    get().monterLaPiece(canon, uid);
    expect(poste().piece.item.trappingId).toBe('canon-briseur');
    banc.setState({ vessel: { ...get().vessel!, escale: A } });
    get().desarmerLeNavire();
    expect(refus(canon)).toBeNull();
    const plein = entreeDe('vehicles', 'dirigeable-petit', CAT)!.ship!.capacity;
    banc.setState((s) => ({ possessions: s.possessions.map((p) => (p.nature === 'navire' ? { ...p, cargo: [{ uid: 'l', cargoId: 'vin', enc: plein, basePriceGold: 1 }] as never } : p)) }));
    expect(refus(canon)).toEqual({ motif: 'calePleine' });
    expect(refusDeMonterLaPiece(get(), canon, undefined)).toEqual({ motif: 'aucunPosteAArmer' });
  });
});
