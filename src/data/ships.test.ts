import { describe, it, expect } from 'vitest';
import { vehicles, voiesDeDeplacement } from './index';
import { schema as schemaDesTablesDeCoque } from './schemas/defs/mer/tables-de-coque';
import { schema as schemaDesVehicules } from './schemas/defs/voyage/vehicles';
import { vehicleCombatant } from '../engine/vehicle';
import { installCost, rigDuNavire, tableDeLaCoque } from '../engine/shipBuild';
import { effectiveMaxWounds } from '../engine/characteristics';
import { critiquesDeLaTable } from './schemas/catalogue/shipCriticals';
import { collectionDuCatalogue, entreeDe } from './schemas/catalogue/catalogue';
import { garanti } from '../lib/garanti';
import { parserSousCatalogue } from './schemas/catalogue/references';
import { catalogueDuProcessus } from './catalogueDuProcessus';
import { joursDeMer } from '../noyau/voyageEnMer/traversee';
import { mDeCroisiere, refusDAppareiller } from '../noyau/voyageEnMer/croisiere';

/** MDG 54 l.87-104 */
const EXEMPLES_DE_BATEAUX = [
  'coracle', 'barque-fluviale', 'esquif', 'barge-fluviale', 'grande-barge', 'bateau-de-patrouille', 'knarr', 'langskip', 'cogue',
  'caraque', 'galere-de-guerre', 'loup-imperial', 'croiseur', 'galion-bretonnien', 'caravelle-tileenne',
  'chebec-arabien', 'boutre-d-inja', 'bateau-tresor-cathayen',
];
const ships = vehicles.filter((v) => v.ship && EXEMPLES_DE_BATEAUX.includes(v.id));

describe('Navires MDG (ch.12) — profils en donnée', () => {
  it('table EXEMPLES DE BATEAUX complète (MDG 54 l.87-104), chaque navire avec coque (E/B) + facette ship complète', () => {
    expect(EXEMPLES_DE_BATEAUX.filter((id) => !ships.some((s) => s.id === id)), 'navire de la table absent').toEqual([]);
    for (const s of ships) {
      expect(s.hull?.char.endurance).toBeGreaterThan(0);
      expect(s.hull?.char.B).toBeGreaterThan(0);
      expect(['fluvial', 'maritime']).toContain(s.voies[0].voie.id);
      expect(s.ship!.crew).toBeGreaterThan(0);
      expect(s.propulsions!.length).toBeGreaterThan(0);
    }
  });

  // MDG 54 l.88, l.90
  it.each([
    ['barque-fluviale', { manoeuvre: 2, ship: { crew: 2 } }],
    ['barge-fluviale', { manoeuvre: 0, ship: { crew: 4 } }],
  ] as const)('profil naval de %s', (id, profil) => {
    expect(entreeDe('vehicles', id, catalogueDuProcessus())).toMatchObject(profil);
  });

  // MSRC 32 l.23-27 ; MDG 54 l.88-92
  it.each([
    ['barque-fluviale', 10, 5, 4, 25],
    ['esquif', 15, 10, 6, 35],
    ['barge-fluviale', 20, 15, 8, 100],
    ['grande-barge', 30, 25, 6, 180],
    ['bateau-de-patrouille', 25, 20, 9, 420],
  ] as const)('gabarits sourcés de %s', (id, longueurM, longueurFluviale, m, enc) => {
    const bateau = entreeDe('vehicles', id, catalogueDuProcessus())!;
    expect([bateau.ship!.longueurM, bateau.enc, bateau.voies]).toEqual([longueurM, enc, expect.arrayContaining([{ voie: { id: 'fluvial' }, m, longueurM: longueurFluviale }])]);
  });

  it.each([null, 0])('le schéma refuse à une voie un Mouvement de %s', (m) => {
    const barque = entreeDe('vehicles', 'barque-fluviale', catalogueDuProcessus())!;
    expect(parserSousCatalogue(schemaDesVehicules, [{ ...barque, voies: [{ voie: { id: 'fluvial' }, m }] }], catalogueDuProcessus()).success).toBe(false);
  });

  it('le schéma accepte une coque maritime sans autre voie que la mer', () => {
    expect(parserSousCatalogue(schemaDesVehicules, [entreeDe('vehicles', 'cogue', catalogueDuProcessus())], catalogueDuProcessus()).success).toBe(true);
  });

  it('les bateaux de la table n’occupent qu’une fiche par type', () => {
    expect(entreeDe('vehicles', 'barge', catalogueDuProcessus())).toBeUndefined();
    expect(entreeDe('vehicles', 'chaloupe', catalogueDuProcessus())).toBeUndefined();
  });

  it('gréement dérivé de la propulsion (avirons/voile/mixte)', () => {
    const by = (id: string) => ships.find((s) => s.id === id)!;
    expect(rigDuNavire(by('coracle'), catalogueDuProcessus())).toBe('avirons'); // avirons seuls
    expect(rigDuNavire(by('caraque'), catalogueDuProcessus())).toBe('voile'); // voiles seules
    expect(rigDuNavire(by('langskip'), catalogueDuProcessus())).toBe('mixte'); // voiles + avirons
  });

  it('valeurs verbatim (Caraque E55/B90, Croiseur B275)', () => {
    expect(ships.find((s) => s.id === 'caraque')!.hull!.char).toEqual({ endurance: 55, B: 90 });
    expect(ships.find((s) => s.id === 'croiseur')!.hull!.char.B).toBe(275);
  });

  it('Bateau-trésor cathayen : ligne verbatim de la table (MDG 54 l.104)', () => {
    const bt = ships.find((s) => s.id === 'bateau-tresor-cathayen')!;
    expect(bt.purchase!.price!.gold).toBe(10000);
    expect(bt.hull!.char).toEqual({ endurance: 50, B: 400 });
    expect(rigDuNavire(bt, catalogueDuProcessus())).toBe('voile');
    expect(bt).toMatchObject({ manoeuvre: 0, ship: { crew: 220, longueurM: 130, capacity: 4000 } });
    expect(bt.propulsions).toEqual([{ propulsion: { id: 'voile' }, m: 9, crew: 200, spec: expect.any(String) }]);
  });

  it("un navire devient un Combattant à coque, frappé via la localisation de son gréement", () => {
    const cogue = vehicles.find((v) => v.id === 'cogue')!; // voile, E45/B50
    const c = vehicleCombatant(cogue)!;
    expect(c.bodyShape).toBe('vehicule');
    expect(c.wounds.max).toBe(50);
    expect(c.characteristics.endurance).toBe(45);
  });
});

describe('Tables d’une COQUE — chaque voie cite la sienne, chaque localisation tirée a ses Critiques', () => {
  const cat = catalogueDuProcessus();
  const tables = collectionDuCatalogue('tablesDeCoque', cat);
  /** Les localisations que `table` tire. */
  const tirees = ({ tirage }: (typeof tables)[number]): string[] =>
    [...new Set((tirage?.entries ?? []).flatMap(({ min: _min, max: _max, ...lieux }) => Object.values(lieux).map((lieu) => lieu.id)))];
  const frappeEquipage = (id: string) => entreeDe('localisationsDeCoque', id, cat)?.frappeEquipage === true;

  it('chaque voie cite sa table (MDG 68 l.4-18, MDG 70 l.5 ; MSRC 29 l.7-51 ; EDOC 044 l.19 ; EER 014 l.49-58 ; DPG 30 l.107)', () => {
    expect(voiesDeDeplacement.map((v) => [v.id, v.tableDeCoque?.id])).toEqual(expect.arrayContaining([['terrestre', 'vehicule-a-quatre-roues'], ['fluvial', 'navire-fluvial'], ['maritime', 'navire'], ['aerien', 'dirigeable'], ['sous-marin', 'navire']]));
  });

  it('la table du dirigeable, verbatim ; celle d’un appareil sans enveloppe lit la Coque à la place du Ballon (EER 014 l.53-62)', () => {
    const lue = (id: string) => {
      const { tirage, critiqueAZero } = garanti(entreeDe('tablesDeCoque', id, cat), id, 'table de coque');
      return [critiqueAZero, tirage?.selon === 'cote' && tirage.entries.map((r) => [r.min, r.max, r.avant.id, r.cote.id, r.arriere.id])];
    };
    const imprimee = [
      [1, 50, 'coque', 'ballon', 'moteur'],
      [51, 60, 'pont', 'pont', 'pont'],
      [61, 70, 'moteur', 'moteur', 'coque'],
      [71, 100, 'ballon', 'coque', 'ballon'],
    ];
    expect(lue('dirigeable')).toEqual(['toutCoup', imprimee]);
    expect(lue('gyrocoptere')).toEqual(['toutCoup', imprimee.map((r) => r.map((v) => (v === 'ballon' ? 'coque' : v)))]);
  });

  it('chaque aéronef lit sa table, sans gréement ; en l’air, une barge et une diligence gardent la leur (DPG 28 l.27 ; DPG 29 l.29-36)', () => {
    const aeronefs = vehicles.filter((v) => v.voies.some(({ voie }) => voie.id === 'aerien'));
    expect(aeronefs.map((v) => [v.id, rigDuNavire(v, cat), tableDeLaCoque(vehicleCombatant(v)!, cat)?.id])).toEqual([
      ['char-fend-ciel', null, 'vehicule-a-deux-roues'], ['gyrocoptere', null, 'gyrocoptere'], ['gyrobombardier', null, 'gyrocoptere'],
      ...['gyrocoptere-au-canon-a-soufre', 'gyrocoptere-sans-canon', 'gyrocoptere-rapide', 'gyrocoptere-de-bat', 'gyrocoptere-de-bat-arme', 'gyrobombardier-de-ravitaillement'].map((id) => [id, null, 'gyrocoptere']), ['ballon-de-guerre', null, 'dirigeable'],
      ['dirigeable-petit', null, 'dirigeable'], ['dirigeable-moyen', null, 'dirigeable'], ['dirigeable-grand', null, 'dirigeable'],
    ]);
    const enLAir = (id: string) => tableDeLaCoque(vehicleCombatant(garanti(entreeDe('vehicles', id, catalogueDuProcessus()), id, 'véhicule'), undefined, 'aerien')!, cat)?.id;
    expect([enLAir('barge-fluviale'), enLAir('diligence')]).toEqual(['navire-fluvial', 'vehicule-a-quatre-roues']);
  });

  it('toute localisation d’un tirage a son document, l’Équipage aucun (MDG 68 l.20)', () => {
    const sansDocument = tables.flatMap((table) => tirees(table).filter((l) => !critiquesDeLaTable(table.id, l, cat)).map((l) => [table.id, l, frappeEquipage(l)]));
    expect(sansDocument).toEqual([['navire', 'equipage', true], ['navire-fluvial', 'equipage', true]]);
  });

  it('un véhicule sans propulsion à colonne ne cite pas une table lue selon la propulsion (MDG 68 l.9-18)', () => {
    const { desc: _prose, ...diligence } = garanti(entreeDe('vehicles', 'diligence', catalogueDuProcessus()), 'diligence', 'véhicule');
    const sous = (table?: string) => parserSousCatalogue(schemaDesVehicules, [{ ...diligence, ...(table ? { tableDeCoque: { id: table } } : {}) }], cat);
    expect(sous().success).toBe(true);
    expect(sous('navire').error?.issues.map((i) => i.message)).toEqual([expect.stringContaining('aucune des siennes n\'a de colonne')]);
  });

  it('un tirage ne nomme pas une localisation sans Critique pour sa table (MDG 68 l.9-20)', () => {
    const { desc: _prose, ...navire } = garanti(tables.find((x) => x.id === 'navire'), 'navire', 'table de coque') as { desc?: unknown; tirage: { entries: object[] } };
    const sous = (voile: string) => parserSousCatalogue(schemaDesTablesDeCoque, [{ ...navire, tirage: { ...navire.tirage, entries: navire.tirage.entries.map((r, i) => (i === 1 ? { ...r, voile: { id: voile } } : r)) } }], cat);
    expect(sous('greement').success).toBe(true);
    expect(sous('gouvernail').error?.issues.map((i) => i.message)).toEqual([expect.stringContaining('aucun Critique de « gouvernail »')]);
  });

  it('la localisation par défaut d’une table a son document (MDG 68 l.20 ; MSRC 29 l.27 ; EW 19 l.124)', () => {
    expect(tables.flatMap(({ id, parDefaut }) => (parDefaut ? [[id, critiquesDeLaTable(id, parDefaut.id, cat)?.document.id]] : [])))
      .toEqual([['navire', 'navire-coque'], ['navire-fluvial', 'navire-fluvial-coque'], ['engin-a-vapeur', 'engin-a-vapeur-rouages'], ['dirigeable', 'aeronef-coque'], ['gyrocoptere', 'aeronef-coque']]);
  });
});

describe('Taille et Dégâts des véhicules (DPG 28 l.23)', () => {
  it('seules les tables de bateau portent la comparaison des Tailles (MDG 68 l.39-72)', () => {
    const cat = catalogueDuProcessus();
    expect(collectionDuCatalogue('tablesDeCoque', cat).filter((t) => t.comparaisonDesTailles).map((t) => t.id)).toEqual(['navire', 'navire-fluvial']);
    const lues = vehicles.filter((v) => v.hull).map((v) => [v.voies[0].voie.id, tableDeLaCoque(vehicleCombatant(v)!, cat)?.comparaisonDesTailles ?? false]);
    expect([...new Set(lues.map((l) => l.join(' ')))].sort()).toEqual(['aerien false', 'fluvial true', 'maritime false', 'maritime true', 'terrestre false']);
  });

  it('les aéronefs, les chars, les chariots et les tanks seuls ont une Taille, sur leur combattant aussi, sans toucher à leurs Blessures', () => {
    const tailles = vehicles.flatMap((v) => (v.hull?.size ? [[v.id, vehicleCombatant(v)!.size]] : []));
    expect(Object.fromEntries(tailles)).toEqual({
      diligence: 'grande', carrosse: 'grande', charrette: 'grande', 'chariot-leger': 'grande', 'chariot-moyen': 'grande', 'chariot-lourd': 'grande', 'char-leger': 'grande', 'char-moyen': 'grande',
      'char-de-tiranoc': 'grande', 'char-des-lions-blancs': 'grande', 'char-lourd': 'grande', 'char-scourgerunner': 'grande', 'char-de-sang-froid': 'grande', 'char-fend-ciel': 'grande', 'char-fend-maree': 'grande',
      gyrocoptere: 'enorme', gyrobombardier: 'enorme', 'gyrocoptere-au-canon-a-soufre': 'enorme', 'gyrocoptere-sans-canon': 'enorme', 'gyrocoptere-rapide': 'enorme',
      'gyrocoptere-de-bat': 'enorme', 'gyrocoptere-de-bat-arme': 'enorme', 'gyrobombardier-de-ravitaillement': 'enorme', 'ballon-de-guerre': 'enorme',
      'dirigeable-petit': 'monstrueuse', 'dirigeable-moyen': 'monstrueuse', 'dirigeable-grand': 'monstrueuse',
      'tank-a-vapeur-au-triple-canon': 'enorme', 'tank-a-vapeur-au-canon-a-vapeur': 'enorme',
      'tank-deliverance': 'enorme', 'tank-implacable': 'enorme', 'tank-von-zeppel': 'enorme', 'tank-miragliano': 'enorme',
    });
    for (const v of vehicles.filter((w) => w.hull)) {
      const c = vehicleCombatant(v)!;
      expect(c.size, v.id).toBe(v.hull!.size);
      expect([c.wounds.current, c.wounds.max, effectiveMaxWounds(c)], v.id).toEqual(Array(3).fill(v.hull!.char.B));
    }
  });
});

describe('Tarifs de pose des améliorations (MDG 56 l.3-170)', () => {
  it('Ancre : 10 CO / 50 Enc jusqu’à 35 m (borne « moyenne »), 20 CO / 75 Enc au-delà (MDG 56 l.13-15)', () => {
    const ancre = entreeDe('navalTraits', 'ancre', catalogueDuProcessus())!.install!;
    expect(installCost(ancre, 25)).toEqual({ gold: 10, enc: 50 });
    expect(installCost(ancre, 60)).toEqual({ gold: 20, enc: 75 });
  });

  it('#277 — transcription MDG à l’IDENTIQUE : palier de longueur ⟺ ancienne bande de Taille (aucune valeur ne change)', () => {
    // Bélier (MDG 56 l.29) : la bande [min:petite, max:moyenne] devient maxLengthM:35 (borne « moyenne »).
    const belier = entreeDe('navalTraits', 'belier', catalogueDuProcessus())!.install!;
    expect(installCost(belier, 20)).toEqual({ gold: 30, enc: 60 }); // 20 m = Petite (avant) = ≤35 m (après)
    expect(installCost(belier, 35)).toEqual({ gold: 30, enc: 60 }); // 35 m = Moyenne (avant) = ≤35 m (après)
    expect(installCost(belier, 36)).toEqual({ gold: 60, enc: 120 }); // 36 m = Grande (avant) = palier suivant (après)
  });

  it('Blindage (fer) : « par tranche de 5 mètres de Taille » (MDG 56 l.33) — caraque 35 m = 7 tranches × 330 CO', () => {
    const fer = entreeDe('navalTraits', 'blindage-fer', catalogueDuProcessus())!.install!;
    expect(installCost(fer, 35)).toEqual({ gold: 2310, enc: 1120 }); // 7 × 330 / 7 × 160
  });

  it('Cabine de luxe : « par cabine » (MDG 56 l.47) — 2 cabines = 310 CO / 80 Enc', () => {
    const cab = entreeDe('navalTraits', 'cabine-de-luxe', catalogueDuProcessus())!.install!;
    expect(installCost(cab, 35, 2)).toEqual({ gold: 310, enc: 80 });
  });

  it('Embarcation de bord : coût « du modèle » → null (résolu par l’appelant, MDG 56 l.73)', () => {
    const emb = entreeDe('navalTraits', 'embarcation-de-bord', catalogueDuProcessus())!.install!;
    expect(installCost(emb, 35).gold).toBeNull();
  });
});

describe('Navires des Hauts elfes (HEPG 11 l.37-44 ; HEPG 13 l.11-15)', () => {
  it.each([
    // [navire, équipage, M, hommes à la voile, Manœuvre, longueur, Endurance, Blessures, contenance, jours pour 1 000 milles]
    ['navire-dragon', 80, 12, 30, 2, 55, 75, 260, 600, 5],
    ['navire-aigle', 45, 12, 15, 2, 45, 75, 175, 350, 5],
    ['navire-epervier', 20, 10, 10, 3, 35, 65, 110, 100, 6],
    ['faucon-sanglant', 18, 11, 8, 3, 30, 60, 90, 75, 6],
    ['navire-faucon', 15, 9, 8, 2, 25, 55, 80, 50, 7],
    ['albatros', 75, 10, 30, 1, 50, 65, 200, 700, 6],
    ['aigle-royal', 20, 8, 10, 1, 40, 65, 150, 450, 7],
    ['torda', 4, 6, 2, 1, 20, 40, 65, 50, 10],
  ] as const)('%s : profil imprimé, appareille et tient sa vitesse', (id, crew, m, voiliers, manoeuvre, longueurM, endurance, B, capacity, jours) => {
    const navire = entreeDe('vehicles', id, catalogueDuProcessus())!;
    expect(navire.ship).toMatchObject({ crew, longueurM, capacity });
    expect(navire.manoeuvre).toBe(manoeuvre);
    expect(navire.hull!.char).toEqual({ endurance, B });
    expect(navire.propulsions).toEqual([expect.objectContaining({ m, crew: voiliers })]);
    const enRoute = { vehicleId: id };
    expect(refusDAppareiller(enRoute, capacity)).toBeNull();
    expect(mDeCroisiere(enRoute)).toBe(m);
    expect(joursDeMer(1000, mDeCroisiere(enRoute), true)).toBe(jours);
  });
});
