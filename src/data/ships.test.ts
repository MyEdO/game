import { describe, it, expect } from 'vitest';
import { findNavalTrait, findVehicleById, vehicles, voiesDeDeplacement } from './index';
import { schema as schemaDesVehicules } from './schemas/defs/vehicles';
import { vehicleCombatant } from '../engine/vehicle';
import { installCost, rigDuNavire } from '../engine/shipBuild';
import { critiquesDeLaTable } from './schemas/catalogue/shipCriticals';
import { collectionDuCatalogue, entreeDe } from './schemas/catalogue/catalogue';
import { garanti } from '../lib/garanti';
import { parserSousCatalogue } from './schemas/catalogue/references';
import { catalogueDuProcessus } from './catalogueDuProcessus';

/** MDG 12 l.86-103 */
const EXEMPLES_DE_BATEAUX = [
  'coracle', 'barque-fluviale', 'esquif', 'barge-fluviale', 'grande-barge', 'bateau-de-patrouille', 'knarr', 'langskip', 'cogue',
  'caraque', 'galere-de-guerre', 'loup-imperial', 'croiseur', 'galion-bretonnien', 'caravelle-tileenne',
  'chebec-arabien', 'boutre-d-inja', 'bateau-tresor-cathayen',
];
const ships = vehicles.filter((v) => v.ship && EXEMPLES_DE_BATEAUX.includes(v.id));

describe('Navires MDG (ch.12) — profils en donnée', () => {
  it('table EXEMPLES DE BATEAUX complète (MDG 12 l.86-103), chaque navire avec coque (E/B) + facette ship complète', () => {
    expect(EXEMPLES_DE_BATEAUX.filter((id) => !ships.some((s) => s.id === id)), 'navire de la table absent').toEqual([]);
    for (const s of ships) {
      expect(s.hull?.char.endurance).toBeGreaterThan(0);
      expect(s.hull?.char.B).toBeGreaterThan(0);
      expect(['fluvial', 'maritime']).toContain(s.voies[0].voie.id);
      expect(s.ship!.crew).toBeGreaterThan(0);
      expect(s.propulsions!.length).toBeGreaterThan(0);
    }
  });

  // MDG 12 l.87, l.89
  it.each([
    ['barque-fluviale', { manoeuvre: 2, ship: { crew: 2 } }],
    ['barge-fluviale', { manoeuvre: 0, ship: { crew: 4 } }],
  ] as const)('profil naval de %s', (id, profil) => {
    expect(findVehicleById(id)).toMatchObject(profil);
  });

  // MSRC 07 l.174-178 ; MDG 12 l.87-91
  it.each([
    ['barque-fluviale', 10, 5, 4, 25],
    ['esquif', 15, 10, 6, 35],
    ['barge-fluviale', 20, 15, 8, 100],
    ['grande-barge', 30, 25, 6, 180],
    ['bateau-de-patrouille', 25, 20, 9, 420],
  ] as const)('gabarits sourcés de %s', (id, lengthM, longueurFluviale, m, enc) => {
    const bateau = findVehicleById(id)!;
    expect([bateau.ship!.lengthM, bateau.enc, bateau.voies]).toEqual([lengthM, enc, expect.arrayContaining([{ voie: { id: 'fluvial' }, m, lengthM: longueurFluviale }])]);
  });

  it.each([null, 0])('le schéma refuse à une voie un Mouvement de %s', (m) => {
    const barque = findVehicleById('barque-fluviale')!;
    expect(parserSousCatalogue(schemaDesVehicules, [{ ...barque, voies: [{ voie: { id: 'fluvial' }, m }] }], catalogueDuProcessus()).success).toBe(false);
  });

  it('le schéma accepte une coque maritime sans autre voie que la mer', () => {
    expect(parserSousCatalogue(schemaDesVehicules, [findVehicleById('cogue')], catalogueDuProcessus()).success).toBe(true);
  });

  it('les bateaux de la table n’occupent qu’une fiche par type', () => {
    expect(findVehicleById('barge')).toBeUndefined();
    expect(findVehicleById('chaloupe')).toBeUndefined();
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

  it('Bateau-trésor cathayen : ligne verbatim de la table (MDG 12 l.103)', () => {
    const bt = ships.find((s) => s.id === 'bateau-tresor-cathayen')!;
    expect(bt.purchase!.price!.gold).toBe(10000);
    expect(bt.hull!.char).toEqual({ endurance: 50, B: 400 });
    expect(rigDuNavire(bt, catalogueDuProcessus())).toBe('voile');
    expect(bt).toMatchObject({ manoeuvre: 0, ship: { crew: 220, lengthM: 130, capacity: 4000 } });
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
  const tirees = ({ tirage }: (typeof tables)[number]): string[] => (tirage
    ? [...new Set(tirage.selon === 'aucun' ? tirage.entries.map((r) => r.localisation.id) : tirage.entries.flatMap((r) => [r.avirons.id, r.voile.id, r.mixte.id]))]
    : []);
  const frappeEquipage = (id: string) => entreeDe('localisationsDeCoque', id, cat)?.frappeEquipage === true;

  it('chaque voie cite sa table (MDG 13 l.568-582, l.656 ; MSRC 07 l.48-94 ; EDOC 07 l.200)', () => {
    expect(voiesDeDeplacement.map((v) => [v.id, v.tableDeCoque?.id])).toEqual([['terrestre', 'vehicule-a-quatre-roues'], ['fluvial', 'navire-fluvial'], ['maritime', 'navire']]);
  });

  it('toute localisation d’un tirage a son document, l’Équipage aucun (MDG 13 l.584)', () => {
    const sansDocument = tables.flatMap((table) => tirees(table).filter((l) => !critiquesDeLaTable(table.id, l, cat)).map((l) => [table.id, l, frappeEquipage(l)]));
    expect(sansDocument).toEqual([['navire', 'equipage', true], ['navire-fluvial', 'equipage', true]]);
  });

  it('un véhicule sans propulsion à colonne ne cite pas une table lue selon la propulsion (MDG 13 l.573-582)', () => {
    const { desc: _prose, ...diligence } = garanti(findVehicleById('diligence'), 'diligence', 'véhicule');
    const sous = (table?: string) => parserSousCatalogue(schemaDesVehicules, [{ ...diligence, ...(table ? { tableDeCoque: { id: table } } : {}) }], cat);
    expect(sous().success).toBe(true);
    expect(sous('navire').error?.issues.map((i) => i.message)).toEqual([expect.stringContaining('aucune des siennes n\'a de colonne')]);
  });

  it('la localisation par défaut d’une table a son document (MDG 13 l.584 ; MSRC 07 l.70 ; EW 19 l.124)', () => {
    expect(tables.flatMap(({ id, parDefaut }) => (parDefaut ? [[id, critiquesDeLaTable(id, parDefaut.id, cat)?.document.id]] : [])))
      .toEqual([['navire', 'navire-coque'], ['navire-fluvial', 'navire-fluvial-coque'], ['engin-a-vapeur', 'engin-a-vapeur-rouages']]);
  });
});

describe('Tarifs de pose des améliorations (MDG 12 l.195-364)', () => {
  it('Ancre : 10 CO / 50 Enc jusqu’à 35 m (borne « moyenne »), 20 CO / 75 Enc au-delà (l.207-209)', () => {
    const ancre = findNavalTrait('ancre')!.install!;
    expect(installCost(ancre, 25)).toEqual({ gold: 10, enc: 50 });
    expect(installCost(ancre, 60)).toEqual({ gold: 20, enc: 75 });
  });

  it('#277 — transcription MDG à l’IDENTIQUE : palier de longueur ⟺ ancienne bande de Taille (aucune valeur ne change)', () => {
    // Bélier (MDG 12 l.221) : la bande [min:petite, max:moyenne] devient maxLengthM:35 (borne « moyenne »).
    const belier = findNavalTrait('belier')!.install!;
    expect(installCost(belier, 20)).toEqual({ gold: 30, enc: 60 }); // 20 m = Petite (avant) = ≤35 m (après)
    expect(installCost(belier, 35)).toEqual({ gold: 30, enc: 60 }); // 35 m = Moyenne (avant) = ≤35 m (après)
    expect(installCost(belier, 36)).toEqual({ gold: 60, enc: 120 }); // 36 m = Grande (avant) = palier suivant (après)
  });

  it('Blindage (fer) : « par tranche de 5 mètres de Taille » (l.225) — caraque 35 m = 7 tranches × 330 CO', () => {
    const fer = findNavalTrait('blindage-fer')!.install!;
    expect(installCost(fer, 35)).toEqual({ gold: 2310, enc: 1120 }); // 7 × 330 / 7 × 160
  });

  it('Cabine de luxe : « par cabine » (l.240) — 2 cabines = 310 CO / 80 Enc', () => {
    const cab = findNavalTrait('cabine-de-luxe')!.install!;
    expect(installCost(cab, 35, 2)).toEqual({ gold: 310, enc: 80 });
  });

  it('Embarcation de bord : coût « du modèle » → null (résolu par l’appelant, l.268)', () => {
    const emb = findNavalTrait('embarcation-de-bord')!.install!;
    expect(installCost(emb, 35).gold).toBeNull();
  });
});
