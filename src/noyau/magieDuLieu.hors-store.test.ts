/** La magie du lieu : celle de la scène où se tient le groupe, sur celle de sa région. VDM 84 l.7-11, VDM 85 l.3-14 ; EER 084 l.7 ; LDB 23 l.5 */
import { applyEffects } from './effets/effets';
import { daysPerYear, MINUTES_PER_DAY, campaignStart, dayIndex, nuitsDePleineLune } from '../engine/clock';
import { carteEcrite, ouSeTient } from './worldMap';
import { beforeEach, describe, expect, it } from 'vitest';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import type { MagicEnvironment } from '../engine/magicEnvironment';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { draineCascade, avanceEtapeCascade } from './cascade.testkit';
import { herosDeScenario } from '../scenes/test-scenarios/_heros';
import { type Scene } from './monde/scene';
import type { MapRouteTrace, WorldMap, Region } from './worldMap';
import { magieDuLieu, phenomenesALaRonde } from './magieDuLieu';
import { chargerLaSave, exporterLaSauvegarde, lireSave, snapshotSave } from './persistance/save';
import { incantationEnCours } from './etapeDIncantation';
import { emptyScene } from './monde/sceneNeuve';
import { magieDeRegionSchema } from '../data/schemas/grammaire/etatMagique';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { castNearCorruption } from './combat/contagionsDeFin';
import { fireTriggers } from './declenchement';
import { isOutOfAction } from '../engine/poseDesEtats';
import { poserLesBlessures } from '../engine/characteristics';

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

    describe('sa corruption aux nuits de Morrslieb (VDM 85 l.29-35)', () => {
      /** Le premier soir de pleine lune après l'ouverture : Geheimnistag, à 22 h. */
      const soir = () => nuitsDePleineLune('morrslieb', get().gameTime, get().gameTime + daysPerYear(get().catalogue) * MINUTES_PER_DAY, get().catalogue)[0];
      const TOUJOURS = { astre: { id: 'morrslieb' }, chance: 100, nature: { id: 'corruption-chaotique' }, maison: 'fixture', source: { book: 'vents-de-la-magie', page: 191 } } as const;
      const chance = (n: number) => {
        const fichier = get().catalogue['arcane-phenomena.json'];
        banc.recomposer(catalogueDeTest({ ...livreDe(get().catalogue), coeur: '4e', regles: get().catalogue.composition.regles,
          'arcane-phenomena.json': { ...fichier, saturationLevels: fichier.saturationLevels.map((l) => (l.corruption ? { ...l, corruption: { ...TOUJOURS, chance: n } } : l)) } as never }));
      };
      const aLaMinute = (gameTime: number) => banc.setState({ gameTime, lastUpkeepDay: dayIndex(gameTime), lastNightDay: dayIndex(gameTime) });
      const passerLaNuit = () => {
        aLaMinute(soir() - 60);
        get().avancerLeTemps(120);
        draineCascade(get);
      };

      it('Extrême, elle se corrompt, tire deux effets et le demeure ; sa nature est celle qu’elle déclare', () => {
        ouvrirEnRegion({ saturationLevelId: 'extreme', corruption: { id: 'corruption-necromantique' } });
        chance(100);
        const avant = get().journal.length;
        passerLaNuit();
        expect(get().regionsCorrompues).toEqual({ comte: 'corruption-necromantique' });
        const dites = get().journal.slice(avant).flatMap((j) => (j.sorte === 'corruptionDeRegion' ? [[j.region, j.effet !== undefined]] : []));
        expect(dites, 'la corruption, puis ses deux effets').toEqual([['Le comté', false], ['Le comté', true], ['Le comté', true]]);
        expect(magieDuLieu(get(), LANCEUR)).toEqual({ saturationLevelId: 'corrompue', phenomena: [{ id: 'corruption-necromantique' }] });
        const lue = lireSave(exporterLaSauvegarde(snapshotSave(get(), '2026-12-22T00:00:00Z')), null, get().catalogue);
        if (typeof lue === 'string') throw new Error(`sauvegarde refusée : ${lue}`);
        expect(chargerLaSave(lue, get().catalogue).etat.regionsCorrompues).toEqual({ comte: 'corruption-necromantique' });
      });

      it('sans nature déclarée, elle prend celle du palier ; le dé manqué la laisse Extrême', () => {
        ouvrirEnRegion({ saturationLevelId: 'extreme' });
        chance(100);
        passerLaNuit();
        expect(get().regionsCorrompues).toEqual({ comte: 'corruption-chaotique' });
        ouvrirEnRegion({ saturationLevelId: 'extreme' });
        chance(0);
        passerLaNuit();
        expect([get().regionsCorrompues, magieDuLieu(get(), LANCEUR)]).toEqual([{}, { saturationLevelId: 'extreme' }]);
      });

      it('la nature d’une corruption est un phénomène de ce type (l.31)', () => {
        const cat = get().catalogue, une = (k: boolean) => cat['arcane-phenomena.json'].phenomena.find((p) => (p.kind === 'corruption') === k)!.id;
        const admise = (id: string) => parserSousCatalogue(magieDeRegionSchema, { saturationLevelId: 'extreme', corruption: { id } }, cat).success;
        expect([admise(une(true)), admise(une(false))]).toEqual([true, false]);
      });

      it('les jours suivants du pas attendent la corruption et ses effets', () => {
        ouvrirEnRegion({ saturationLevelId: 'extreme' });
        chance(100);
        const nuit = soir();
        aLaMinute(nuit - 60);
        get().avancerLeTemps(5 * MINUTES_PER_DAY);
        const heures: [string, number][] = [];
        while (get().pendingCascade) { const heure = get().gameTime, kind = avanceEtapeCascade(get); if (kind?.includes('orruption')) heures.push([kind, dayIndex(heure)]); }
        expect(heures).toEqual(['corruptionDeRegion', 'effetDeLaCorruption', 'effetDeLaCorruption'].map((kind) => [kind, heures[0][1]]));
        expect(get().gameTime).toBe(nuit - 60 + 5 * MINUTES_PER_DAY);
      });

      it('rien sous le palier Extrême, ni une autre nuit', () => {
        ouvrirEnRegion({ saturationLevelId: 'basse' });
        chance(100);
        passerLaNuit();
        expect(get().regionsCorrompues).toEqual({});
        ouvrirEnRegion({ saturationLevelId: 'extreme' });
        chance(100);
        aLaMinute(soir() + MINUTES_PER_DAY);
        get().avancerLeTemps(MINUTES_PER_DAY);
        draineCascade(get);
        expect(get().regionsCorrompues).toEqual({});
      });

      it('un pas qui passe deux de ces nuits les éprouve l’une après l’autre', () => {
        ouvrirEnRegion({ saturationLevelId: 'extreme' });
        chance(0);
        aLaMinute(soir() - 60);
        get().avancerLHorloge(daysPerYear(get().catalogue) * MINUTES_PER_DAY);
        expect(draineCascade(get).filter((kind) => kind === 'corruptionDeRegion')).toHaveLength(2);
      });
    });

    it('une jonction saturée est une réserve de *Dhar* ces nuits-là, et pour toujours au bout d’un an (VDM 87 l.57, l.75)', () => {
      ouvrirEnRegion({ saturationLevelId: 'basse' }, [scene('depart', { phenomena: [{ id: 'jonction-saturee', dr: 5 }] }), scene('arrivee')]);
      const an = daysPerYear(get().catalogue) * MINUTES_PER_DAY;
      const nuit = nuitsDePleineLune('morrslieb', get().gameTime, an, get().catalogue)[0];
      const a = (minute: number) => { banc.setState({ gameTime: minute }); return [magieDuLieu(get(), LANCEUR).phenomena, castNearCorruption(get, LANCEUR)]; };
      expect(a(nuit - 1)).toEqual([[{ id: 'jonction-saturee', dr: 5 }], false]);
      expect(a(nuit)).toEqual([[{ id: 'reserve-de-dhar' }], true]);
      expect(a(nuit + 7 * 60 - 1)).toEqual([[{ id: 'reserve-de-dhar' }], true]);
      expect(a(nuit + 7 * 60)).toEqual([[{ id: 'jonction-saturee', dr: 5 }], false]);
      expect(a(campaignStart(get().catalogue) + an)).toEqual([[{ id: 'reserve-de-dhar' }], true]);
    });

    it('le Trait qu’annule un phénomène du lieu ne déclenche rien et ne sort plus la créature à 0 Blessure (VDM 87 l.75)', () => {
      const source = { book: 'livre-de-base', page: 1 };
      const use = { trigger: 'onRoundEnd', on: 'soi', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'wounds', amount: 1, ignoreTB: true, ignoreAP: true }] } } };
      const perte = () => {
        banc.setState({ party: [combattantDeTest({ id: 'mort', traits: [{ id: 'trait-qui-use' }] })] });
        const [corps] = get().party, { current } = corps.wounds;
        fireTriggers(get, corps, 'onRoundEnd', {});
        const perdues = current - corps.wounds.current;
        poserLesBlessures(corps, { ...corps.wounds, current: 0 });
        return [perdues, isOutOfAction(corps, get().catalogue)];
      };
      const ouvrirSous = (magie?: MagicEnvironment) => {
        ouvrirEnRegion({ saturationLevelId: 'basse' }, [scene('depart', magie), scene('arrivee')]);
        const livre = livreDe(get().catalogue), fichier = get().catalogue['arcane-phenomena.json'];
        banc.recomposer(catalogueDeTest({ ...livre, coeur: '4e', regles: get().catalogue.composition.regles,
          'traits.json': [...get().catalogue['traits.json'], { id: 'trait-qui-use', type: 'traits', label: 'Usure', source, effects: [use], capabilities: { horsDeCombatAZero: true } }],
          'arcane-phenomena.json': { ...fichier, phenomena: [...fichier.phenomena, { id: 'apaisant', label: 'Apaisant', kind: 'site', source, cancelsTraitId: { id: 'trait-qui-use' } }] } } as never));
        return perte();
      };
      expect([ouvrirSous(), ouvrirSous({ phenomena: [{ id: 'apaisant' }] })]).toEqual([[1, true], [0, false]]);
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
