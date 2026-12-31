/** La magie du lieu : celle de la scène où se tient le groupe, sur celle de sa région. VDM 84 l.7-11, VDM 85 l.3-14 ; EER 084 l.7 ; LDB 23 l.5 */
import { applyEffects } from './effets/effets';
import { daysPerYear, MINUTES_PER_DAY, campaignStart } from '../engine/clock';
import { carteEcrite, ouSeTient } from './worldMap';
import { beforeEach, describe, expect, it } from 'vitest';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import type { MagicEnvironment } from '../engine/magicEnvironment';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { draineCascade } from './cascade.testkit';
import { herosDeScenario } from '../scenes/test-scenarios/_heros';
import { type Scene } from './monde/scene';
import type { MapRouteTrace, WorldMap, Region } from './worldMap';
import { magieDuLieu, phenomenesALaRonde } from './magieDuLieu';
import { chargerLaSave, exporterLaSauvegarde, lireSave, snapshotSave } from './persistance/save';
import { incantationEnCours } from './etapeDIncantation';
import { emptyScene } from './monde/sceneNeuve';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });
const get = () => banc.getState();
const LANCEUR = combattantDeTest({ id: 'lanceur' });

/** Un état magique où chaque axe est posé, sur des entrées du catalogue du banc. */
const etatMagique = (rang: number): MagicEnvironment => {
  const { saturationLevels, phenomena } = get().catalogue['arcane-phenomena.json'];
  return { saturationLevelId: saturationLevels[rang].id, dominantWinds: ['feu'], phenomena: [{ id: phenomena[rang].id, dr: 1, ventsDeMagie: ['feu'] }] };
};
const scene = (id: string, magie?: MagicEnvironment): Scene => ({ ...emptyScene(id, 10, 10), label: id, ...(magie && { magie }) });

const carte = (route: Partial<MapRouteTrace> = {}): WorldMap => ({
  id: 'carte-test', label: 'Carte de test',
  places: [
    { id: lieuDeTest('pa'), label: 'Départ', pos: { x: 20, y: 50 }, scene: { id: 'depart' } },
    { id: lieuDeTest('pb'), label: 'Arrivée', pos: { x: 70, y: 40 }, scene: { id: 'arrivee' } },
  ],
  routes: [{ id: 'r1', a: { id: lieuDeTest('pa') }, b: { id: lieuDeTest('pb') }, km: 12, modes: ['pied'], perilDie: 0, ...route }],
});

/** La partie s'ouvre au départ, un sorcier pour groupe ; chaque scène déclare un état magique qui lui est propre. */
const ouvrir = (route?: Partial<MapRouteTrace>) => {
  const sorcier = herosDeScenario(idsDeTest, 'sorcier');
  sorcier.spells = ['arme-aethyrique'];
  banc.setState({ party: [sorcier] });
  get().chargerLeProjet({ scenes: [scene('depart', etatMagique(0)), scene('arrivee', etatMagique(1)), scene('halte', etatMagique(2))], entryId: 'depart', worldMap: carte(route), projet: null });
  return sorcier;
};

describe('magieDuLieu — l’état magique du lieu où se tient le groupe', () => {
  it('rend celui de la scène, vide quand elle n’en déclare pas, vide sans scène', () => {
    expect(magieDuLieu(get(), LANCEUR), 'aucune scène ouverte').toEqual({});
    ouvrir();
    expect(magieDuLieu(get(), LANCEUR)).toEqual(etatMagique(0));
    get().entrerDansLaScene(scene('nue'));
    expect(magieDuLieu(get(), LANCEUR)).toEqual({});
  });

  it('en intermède, le groupe n’est pas dans la scène : vide', () => {
    ouvrir();
    get().ouvrirLInterlude(1);
    expect(get().interlude).not.toBeNull();
    expect(get().scene?.magie, 'la scène reste en état').toEqual(etatMagique(0));
    expect(magieDuLieu(get(), LANCEUR)).toEqual({});
  });

  it('en route, un sort se lance et la scène quittée reste en état : sa magie n’y vaut pas', () => {
    const sorcier = ouvrir({ km: 60 });
    get().partirEnVoyage('r1', 'pied');
    draineCascade(get);
    expect([get().travelPlan?.interrupted, get().scene?.id]).toEqual([false, 'depart']);
    get().incanterLeSort(sorcier.id, 'arme-aethyrique');
    expect(incantationEnCours(get())?.casterId, 'l’Incantation s’ouvre en route').toBe(sorcier.id);
    expect(magieDuLieu(get(), LANCEUR)).toEqual({});
  });

  it('une péripétie mène à une scène : la sienne, une fois le récit acquitté ; la route reprise, aucune ; l’arrivée, celle du lieu exploré', () => {
    ouvrir({ perils: [{ label: 'Halte forcée', chance: 100, effects: [{ type: 'transition', scene: { id: 'halte' } }] }] });
    get().partirEnVoyage('r1', 'pied');
    draineCascade(get);
    expect([get().travelPlan?.interrupted, get().scene?.id], 'le récit attend, la scène quittée est encore en état').toEqual([true, 'depart']);
    expect(magieDuLieu(get(), LANCEUR)).toEqual({});
    get().fenetreFermer('recitDeVoyage');
    expect(get().scene?.id).toBe('halte');
    expect(magieDuLieu(get(), LANCEUR)).toEqual(etatMagique(2));
    get().reprendreLeVoyage();
    expect([get().travelPlan, get().scene?.id], 'arrivé, la scène de la halte est encore en état').toEqual([null, 'halte']);
    expect(magieDuLieu(get(), LANCEUR)).toEqual({});
    get().fenetreFermer('recitDeVoyage');
    get().fenetreFermer('ecranDuLieu');
    expect(get().scene?.id).toBe('arrivee');
    expect(magieDuLieu(get(), LANCEUR)).toEqual(etatMagique(1));
  });

  describe('la magie de la région (VDM 85 l.3-14, l.101)', () => {
    const ouvrirEnRegion = (magie: Region['magie'], scenes: Scene[] = [scene('depart'), scene('arrivee')]) => {
      const c = carte({ km: 60 });
      banc.recomposer(catalogueDeTest({ ...livreDe(get().catalogue), coeur: '4e', regles: { ...get().catalogue.composition.regles, 'magie-vdm-environnementale': true } }));
      banc.setState({ party: [herosDeScenario(idsDeTest, 'sorcier')] });
      get().chargerLeProjet({ scenes, entryId: 'depart', projet: null, worldMap: carteEcrite({
        ...c, places: c.places.map((p) => ({ ...p, region: { id: 'fief' } })), routes: c.routes.map((r) => ({ ...r, region: { id: 'fief' } })),
        regions: [{ id: 'comte', label: 'Le comté', magie, provenanceDeLaMagie: { maison: 'fixture' } }, { id: 'fief', label: 'Le fief', parent: { id: 'comte' } }],
      }) });
    };

    it('vaut en route comme au lieu, et monte avec les années', () => {
      ouvrirEnRegion({ saturationLevelId: 'normale', dominantWinds: ['feu'] });
      expect(magieDuLieu(get(), LANCEUR)).toEqual({ saturationLevelId: 'normale', dominantWinds: ['feu'] });
      get().partirEnVoyage('r1', 'pied');
      draineCascade(get);
      expect(ouSeTient(get()), 'en route').toEqual({ route: 'r1' });
      banc.setState({ gameTime: campaignStart(get().catalogue) + daysPerYear(get().catalogue) * MINUTES_PER_DAY });
      expect(magieDuLieu(get(), LANCEUR)).toEqual({ saturationLevelId: 'elevee', dominantWinds: ['feu'] });
    });

    it('la scène où l’on se tient l’emporte sur l’axe qu’elle pose', () => {
      ouvrirEnRegion({ saturationLevelId: 'elevee', dominantWinds: ['feu'] }, [scene('depart', { dominantWinds: ['vie'] }), scene('arrivee')]);
      banc.setState({ gameTime: 0 });
      expect(magieDuLieu(get(), LANCEUR)).toEqual({ saturationLevelId: 'elevee', dominantWinds: ['vie'] });
    });

    it('une Tempête de Magie sur un autre lieu de la région élève la Saturation de toute la région', () => {
      ouvrirEnRegion({ saturationLevelId: 'normale' }, [scene('depart'), scene('arrivee', { phenomena: [{ id: 'tempete-de-magie' }] })]);
      expect(magieDuLieu(get(), LANCEUR)).toEqual({ saturationLevelId: 'elevee' });
    });
  });

  describe('un phénomène à rayon (TT 11 l.444)', () => {
    const PHENOMENE = { id: 'borne-de-test', label: 'Borne', kind: 'site', source: { book: 'livre-de-base', page: 1 }, radiusM: 6, testMods: [] };
    const borne: MagicEnvironment = { phenomena: [{ id: PHENOMENE.id, case: { x: 2, y: 2 } }] };
    const ids = (c = LANCEUR) => (magieDuLieu(get(), c).phenomena ?? []).map((o) => o.id);
    beforeEach(() => {
      ouvrir();
      const livre = livreDe(get().catalogue), fichier = get().catalogue['arcane-phenomena.json'];
      banc.recomposer(catalogueDeTest({ ...livre, coeur: '4e', 'arcane-phenomena.json': { ...fichier, phenomena: [...fichier.phenomena, PHENOMENE] } as never }));
    });

    it('ne vaut, en combat, que pour le lanceur à portée de sa case', () => {
      get().entrerDansLaScene(scene('plaine', borne));
      const pres = combattantDeTest({ id: 'pres', pos: { x: 4, y: 2 } }), loin = combattantDeTest({ id: 'loin', pos: { x: 9, y: 9 } });
      banc.setState({ battle: { combatants: [pres, loin], order: ['pres', 'loin'], turn: 0, round: 1, log: [], over: null } as never });
      expect([ids(pres), ids(loin)]).toEqual([[PHENOMENE.id], []]);
    });

    it('hors combat, se mesure du groupe ; sans case, il n’est nulle part', () => {
      get().entrerDansLaScene(scene('plaine', borne));
      banc.setState({ partyPos: { x: 3, y: 2 } });
      expect(ids()).toEqual([PHENOMENE.id]);
      banc.setState({ partyPos: { x: 9, y: 9 } });
      expect(ids()).toEqual([]);
      get().entrerDansLaScene(scene('nue', { phenomena: [{ id: PHENOMENE.id }] }));
      expect(ids()).toEqual([]);
    });
  });

  describe('à demeure, l’op `phenomene` change le lieu (VDM 12 l.56-68)', () => {
    const DHAR = 'reserve-de-dhar';
    const poser = (plus: object = {}) => applyEffects(banc.getState, banc.setState, [{ type: 'ops', on: 'groupe', ops: [{ op: 'phenomene', aDemeure: true, pose: { id: DHAR }, ...plus }] }] as never);
    const ici = () => (magieDuLieu(get(), LANCEUR).phenomena ?? []).map((o) => o.id);
    const lointains = () => phenomenesALaRonde(get(), 100);

    it('lu de loin comme sur place, né à son jour, gardé au retour et par la sauvegarde', () => {
      ouvrir();
      poser({ dansJours: 2 });
      get().quitterLaScene('arrivee');
      expect(lointains()).not.toContain(DHAR);
      banc.setState((s) => ({ gameTime: s.gameTime + 2 * MINUTES_PER_DAY }));
      expect(lointains()).toContain(DHAR);
      expect(ici()).not.toContain(DHAR);
      const lue = lireSave(exporterLaSauvegarde(snapshotSave(get(), '2026-12-22T00:00:00Z')), null, get().catalogue);
      if (typeof lue === 'string') throw new Error(`sauvegarde refusée : ${lue}`);
      expect(chargerLaSave(lue, get().catalogue).etat.sceneInstances.depart.magie?.phenomena?.map((o) => o.id)).toContain(DHAR);
      get().quitterLaScene('depart');
      expect(ici()).toContain(DHAR);
    });

    it('en intermède, écrit la scène du lieu où le groupe séjourne ; en route, il n’en est aucune', () => {
      ouvrir({ km: 60 });
      get().ouvrirLInterlude(1);
      poser();
      expect(get().scene?.magie?.phenomena?.map((o) => o.id)).toContain(DHAR);
      banc.setState({ interlude: null });
      get().partirEnVoyage('r1', 'pied');
      draineCascade(get);
      poser({ pose: { id: 'faille-du-warp' } });
      expect(get().scene?.magie?.phenomena?.map((o) => o.id)).not.toContain('faille-du-warp');
    });
  });

  it('une partie sauvegardée dans la scène la retrouve à la reprise', () => {
    ouvrir();
    const lue = lireSave(exporterLaSauvegarde(snapshotSave(get(), '2026-12-22T00:00:00Z')), null, get().catalogue);
    if (typeof lue === 'string') throw new Error(`sauvegarde refusée : ${lue}`);
    expect(magieDuLieu(chargerLaSave(lue, get().catalogue).etat, LANCEUR)).toEqual(etatMagique(0));
  });
});
