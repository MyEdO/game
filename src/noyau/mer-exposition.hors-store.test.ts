/** L'exposition aux intempéries en mer. MDG 13 l.185-200 */
import { describe, it, expect, beforeEach } from 'vitest';
import { catalogueDuBanc } from './banc.testkit';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { continueSeaDayAfterCascade, continuerLeTempsEnMer } from './voyageEnMer/journee';
import { lotsDeCale } from '../engine/caleDeTest.testkit';
import type { CascadeStep } from './pendings/cascade';
import { MINUTES_PER_DAY } from '../engine/clock';
import type { MeteoImposee } from '../data/schemas/grammaire/valeurs/meteo';
import { avanceEtapeCascade, draineCascade, type PoseDe } from './cascade.testkit';
import { stepPrecision } from './rollSeam';
import { t } from '../i18n';
import { hasCoat } from '../engine/exposure';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { carteDeMer } from './carteDeMer.testkit';
import { planEnMer } from './aubeDeVoyage.testkit';
import { freshState, get, set, banc, stepCascade, mjAuSiege1, poserLeBancDeMer } from '../voyageEnMer.testkit';

poserLeBancDeMer();

/**
 * #1104(b) — EXPOSITION du jour de mer (MDG 13 l.202-224) : chaque Test de la Période de travail est
 * une ÉTAPE influençable (héros × Tests de la bande), toutes dans UNE cascade du jour — plus de
 * résolution synchrone dont le journal était la seule surface. Même applier que la nuit (`EXPOSURE_BAND_KINDS`). LDB 18 l.330
 */
describe('Exposition en mer — une étape influençable par Test, une cascade par jour (#1104b)', () => {
  beforeEach(freshState);

  /** Plan de mer par temps GLACIAL (bande à 2 h → 4 Tests par héros, Difficulté Intermédiaire). */
  function glacialDay() {
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0], { cadence: 'jourParJour' })!;
    set({ travelPlan: { ...plan, sea: { ...plan.sea!, daysAtSea: 1, milesToday: 50, weather: { ...plan.sea!.weather, temperature: 'glaciale' } } } });
  }

  it('à l’échéance, le catalogue de mer fixe les vagues, la ligne de Résistance et son enjeu', () => {
    const origine = get().catalogue;
    const source = { book: 'livre-exposition-de-test', page: 1 };
    const meteo = origine['weather.json'];
    const sousExposition = (second: boolean) => catalogueDeTest({
      ...livreDe(origine),
      'books.json': [...origine['books.json'], { id: source.book, type: 'books', label: 'Exposition de test', abbr: 'TEST', langue: 'VF', folder: null }],
      'propulsions.json': origine['propulsions.json'].map((p) => (p.id === 'voile' ? { ...p, periodeDeTravail: second ? 4 : 8, source } : p)),
      'weather.json': { ...meteo, temperatures: meteo.temperatures.map((temp) => temp.id === 'chaude'
        ? { ...temp, label: second ? 'Chaleur témoin' : 'Chaude', testEveryHours: 2, difficulty: 'intermediaire' as const, source } : temp) },
      'skills.json': origine['skills.json'].map((skill) => second && skill.id === 'resistance'
        ? { ...skill, label: 'Résistance témoin', tool: { capability: 'lockpicks' as const, withoutMod: -11 }, source } : skill),
    });
    const a = sousExposition(false);
    const b = sousExposition(true);
    const sansEnjeu = catalogueDeTest({
      ...livreDe(b), 'stakes.json': b['stakes.json'].filter((st) => !(st.cascade === 'voyage' && st.id === 'voyage-exposition')),
    });
    const porteur = combattantDeTest({
      id: get().party[0].id, camp: 'groupe', characteristics: { endurance: 40 },
    });
    const ouvrir = (cat: typeof a) => {
      banc.abandonner();
      freshState();
      set({ party: [structuredClone(porteur)], net: mjAuSiege1(get().net) });
      const getDuVoyage = () => ({ ...get(), catalogue: cat });
      expect(get().catalogue).toBe(origine);
      const plan = planEnMer(getDuVoyage, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0], { cadence: 'jourParJour' })!;
      set({ travelPlan: { ...plan, sea: {
        ...plan.sea!, tempsEnMer: { fin: get().gameTime },
        weather: { ...plan.sea!.weather, temperature: 'chaude', precipitations: 'aucune' },
      } } });
      continuerLeTempsEnMer(getDuVoyage, set);
      return get().pendingCascade;
    };
    for (const cat of [a, b, a]) {
      const second = cat === b;
      const cascade = ouvrir(cat)!;
      expect(cascade.purpose).toBe('seaExposure');
      expect(cascade.participants).toHaveLength(1);
      const bande = cascade.participants[0];
      expect(bande).toMatchObject({
        kind: 'merExposition', meta: { kind: 'chaleur', waves: second ? 2 : 4 },
        stake: { key: { dataset: 'voyage', kind: 'voyage-exposition' } },
      });
      expect(bande.label, 'l’étape nomme son volet').toBe(stepPrecision(t('step.exposition'), t('step.chaleur')));
      expect(bande.participants).toHaveLength(1);
      const rangee = bande.participants![0];
      expect(rangee).toMatchObject({
        id: porteur.id, label: second ? 'Résistance témoin' : 'Résistance', difficulty: 'intermediaire',
        base: 40, target: second ? 29 : 40,
      });
      expect(rangee.mods ?? []).toEqual(second ? [{ label: 'Sans outil', value: -11, famille: 'jet', ref: { category: 'skills', id: 'resistance' } }] : []);
    }
    expect(() => ouvrir(sansEnjeu)).toThrow("stakeRef('voyage/voyage-exposition')");
  });

  it('AVEC siège MJ : UNE cascade `seaExposure`, une BANDE par VAGUE (héros en rangées), chaque ligne DIT sa Difficulté', () => {
    set({ net: mjAuSiege1(get().net) });
    glacialDay();
    continueSeaDayAfterCascade(get, set);
    const casc = get().pendingCascade!;
    expect(casc.purpose).toBe('seaExposure');
    const living = get().party.filter((h) => !h.dead).length;
    // 4 Tests/jour (`seaExposureTestsPerDay('glaciale')`) = 4 VAGUES ; la 1ʳᵉ s'ouvre, les suivantes se
    // construisent après elle (#1117 L3) — une RANGÉE par héros vivant dans la fenêtre.
    expect(casc.participants).toHaveLength(1);
    expect(casc.participants[0].kind).toBe('merExposition'); // applier d'escalade PARTAGÉ
    expect(casc.participants[0].meta?.waves).toBe(4);
    expect(casc.participants[0].participants).toHaveLength(living);
    expect(casc.participants[0].participants!.every((r) => r.difficulty === 'intermediaire')).toBe(true);
    expect(casc.participants[0].participants!.every((r) => r.interactive)).toBe(true); // aucun jet hors de portée du joueur
    let guard = 0;
    while (get().pendingCascade && !get().pendingRest && guard++ < 60) stepCascade(); // une Blessure critique du froid s’ouvre par-dessus
    expect(get().pendingRest).toBeTruthy(); // la journée reprend jusqu'à la halte
  });

  /** La traversée de `r1` jour par jour sous un froid glacial imposé (MDG 15 l.152), jouée comme le joueur, haltes et
   *  nuits à bord comprises, jusqu'au bout du `jours`-ième jour d'Exposition : chaque héros échoue la première vague du
   *  jour et tient les suivantes. Rend le nombre de jours d'Exposition joués. */
  function joursGlaciaux(jours: number): number {
    const t0 = get().gameTime;
    const glace: MeteoImposee = { precipitations: { id: 'aucune' }, temperature: { id: 'glaciale' }, visibilite: { id: 'degage' }, vent: { id: 'vent-modere' } };
    set({ vessel: {
      ...get().vessel!, daysToEvent: 99, meteosImposees: [{ label: 'Glace de fixture', jusqua: t0 + 400 * MINUTES_PER_DAY, meteo: glace }],
      waterLitres: 100_000, provisions: lotsDeCale({ 'ration-nourriture-preservee': 10_000 }, t0),
    } });
    const premiereVague = (etape?: CascadeStep) => etape?.kind === 'merExposition' && Number(etape.meta?.wave) === 0;
    const poser: PoseDe = (etape, rangee) => (etape.kind === 'merExposition' && rangee ? (premiereVague(etape) ? 100 : 1) : undefined);
    let jour = 0;
    get().partirEnVoyage('r1', 'mer', { cadence: 'jourParJour' });
    for (let i = 0; i < 3000 && get().travelPlan; i++) {
      const p = get().pendingCascade;
      if (p && premiereVague(p.participants[p.cursor]) && ++jour > jours) return jours;
      if (p) avanceEtapeCascade(get, poser);
      else if (get().pendingSeaActivities) get().fenetreValider('activitesEnMer');
      else if (get().pendingRest) get().fenetreValider('repos');
      else break;
      banc.reprendreTout();
    }
    return jour;
  }

  it('deux jours glaciaux par la traversée, nuit à bord comprise, un échec chaque jour : le second est de rang 2 (LDB 18 l.334)', () => {
    const id = get().party[0].id;
    expect(joursGlaciaux(2)).toBe(2);
    const froid = () => (get().party.find((h) => h.id === id)!.activeEffects ?? []).filter((e) => e.effectId === 'exposition-froid');
    expect(froid(), 'second échec : −10 aux autres Caractéristiques').toHaveLength(3 + 7);
  });

  it('trois jours glaciaux, trois échecs : le troisième fait des Dégâts, jamais −20 (LDB 18 l.334)', () => {
    const id = get().party[0].id;
    const heros = () => get().party.find((h) => h.id === id)!;
    const blessuresDeDepart = heros().wounds.current;
    expect(joursGlaciaux(3)).toBe(3);
    const froid = (heros().activeEffects ?? []).filter((e) => e.effectId === 'exposition-froid');
    expect(froid).toHaveLength(3 + 7);
    expect(froid.map((e) => e.bonus)).toEqual(froid.map(() => -10));
    expect(heros().wounds.current).toBeLessThan(blessuresDeDepart);
  });

  it('sans manteau, la rangée porte la ligne « Sans manteau » ; avec, aucune (LDB 65 l.44)', () => {
    set({ net: mjAuSiege1(get().net) });
    glacialDay();
    continueSeaDayAfterCascade(get, set);
    const p = get().pendingCascade!;
    const bande = p.participants[p.cursor];
    expect(bande.kind).toBe('merExposition');
    expect(bande.participants!.filter((r) => !hasCoat(get().party.find((h) => h.id === r.id)!)).length, 'un porteur sans manteau au moins').toBeGreaterThan(0);
    for (const r of bande.participants!) {
      const lignes = (r.mods ?? []).filter((m) => m.label === t('exp.noCoatMod'));
      expect(lignes, r.id).toHaveLength(hasCoat(get().party.find((h) => h.id === r.id)!) ? 0 : 1);
    }
  });

  it('SANS siège MJ : la vague s’ouvre quand même (M — les porteurs sont tenus), et la journée va jusqu’à la halte', () => {
    glacialDay();
    continueSeaDayAfterCascade(get, set);
    expect(get().pendingCascade!.purpose).toBe('seaExposure');
    draineCascade(get);
    expect(get().pendingRest).toBeTruthy();
  });

  it('sous ORDRES COMMANDÉS : aucune fenêtre d’Exposition — la journée va d’un trait jusqu’à la halte', () => {
    set({ party: get().party.map((h) => ({ ...h, wounds: blessuresDeBase(200) })) });
    glacialDay();
    set({ travelPlan: { ...get().travelPlan!, orders: { cadence: 'commande' } } });
    continueSeaDayAfterCascade(get, set);
    expect(get().pendingCascade).toBeNull();
    expect(get().pendingRest).toBeTruthy();
  });

  it('un héros sous protection magique ne reçoit AUCUNE étape (le Test n’a pas lieu)', () => {
    set({ net: mjAuSiege1(get().net) });
    const party = get().party.map((h, i) => (i === 0 ? { ...h, activeEffects: [...(h.activeEffects ?? []), { label: 'Abri', weatherImmune: true, duration: { scale: 'permanent' as const } }] } : h));
    set({ party } as never);
    glacialDay();
    continueSeaDayAfterCascade(get, set);
    const casc = get().pendingCascade!;
    const rows = casc.participants[0].participants!;
    expect(rows.some((r) => r.id === party[0].id)).toBe(false);
    expect(rows).toHaveLength(party.length - 1);
    expect(casc.participants[0].meta?.waves).toBe(4); // les 4 Tests du jour restent dus aux autres
  });
});

/**
 * #1104(b) — DISSIPATION des pénalités d'Exposition en mer : le Test fixe leur échéance, d'un bloc, à plus de
 * `exposition-dissipation-heures` heures ; le temps sans Test les dissipe. LDB 18 l.330, l.334
 */
describe('Exposition en mer — le Test fixe l’échéance des pénalités, le temps sans Test les dissipe (#1104b)', () => {
  beforeEach(freshState);

  /** Chaque héros rate la première vague d'Exposition du jour et tient les suivantes. */
  const premiereVagueRatee: PoseDe = (etape, rangee) =>
    (etape.kind === 'merExposition' && rangee ? (Number(etape.meta?.wave) === 0 ? 100 : 1) : undefined);

  /** Joue UN jour de mer de température `temperature` (clôture comprise), sans siège MJ (résolution I). */
  function seaDay(temperature: 'glaciale' | 'mediane'): void {
    const plan = get().travelPlan ?? planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0])!;
    set({ travelPlan: { ...plan, sea: { ...plan.sea!, daysAtSea: 1, milesToday: 50, weather: { ...plan.sea!.weather!, temperature } } } });
    set({ pendingRest: null });
    continueSeaDayAfterCascade(get, set);
    draineCascade(get, 200, premiereVagueRatee); // les fenêtres du jour se jouent (#1479) — le drainage EST le geste du joueur
  }

  /** Les échéances distinctes des pénalités d'Exposition portées par le groupe. */
  const echeances = (): number[] => [...new Set(get().party
    .flatMap((h) => (h.activeEffects ?? []).filter((e) => e.expiresOnRespite))
    .map((e) => (e.duration.scale === 'clock' ? e.duration.until : Number.NaN)))];
  const froidDe = (id: string) => (get().party.find((h) => h.id === id)!.activeEffects ?? []).filter((e) => e.effectId === 'exposition-froid');

  it('un jour GLACIAL raté fixe une seule échéance d’horloge à toutes les pénalités du groupe', () => {
    seaDay('glaciale');
    expect(froidDe(get().party[0].id)).toHaveLength(3);
    expect(echeances()).toHaveLength(1);
    expect(Number.isFinite(echeances()[0])).toBe(true);
  });

  it('la règle ÉDITABLE `exposition-dissipation-heures` gouverne AUSSI l’échéance en MER (48 h la recule de 24 h)', () => {
    seaDay('glaciale');
    const [sous24] = echeances();
    freshState();
    banc.recomposer(catalogueDuBanc({ 'exposition-dissipation-heures': 48 }));
    seaDay('glaciale');
    expect(echeances()).toEqual([sous24 + 24 * 60]);
  });

  it('un jour glacial raté, dix jours à terre sans Test, un nouveau jour glacial raté : rang 1', () => {
    const id = get().party[0].id;
    seaDay('glaciale');
    expect(froidDe(id)).toHaveLength(3);
    set({ travelPlan: null, pendingRest: null });
    get().laisserPasserLeTemps(10 * MINUTES_PER_DAY);
    draineCascade(get);
    expect(froidDe(id)).toHaveLength(0);
    seaDay('glaciale');
    expect(froidDe(id), 'premier échec après la dissipation').toHaveLength(3);
  });
});
