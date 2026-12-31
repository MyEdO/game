// @vitest-environment jsdom
/** Un combat vivant au déplacement libre, joué au clic devant une porte de la rue du nᵒ 48 : la porte s'offre à qui la
 *  touche, s'ouvre et se referme dans la ville 3D, et se refuse quand un corps tient sa course. MyEdO/game#7456 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { catalogueDuProcessus } from '../../src/data/catalogueDuProcessus';
import { nouvelEntete, ouvrirLaPartie } from '../../src/hote/partieDeTest';
import { espaceDeLaScene, porteBatieOuverte, type Pt } from '../../src/noyau/index';
import { contenu } from '../../src/scenes/fixtures/contenuDuCommun';
import ubersreik from '../../src/scenes/villes/ubersreik.json';
import { lireVille, scenarioDeVille } from '../../src/scenes/villes/ville';
import type { DessinsDeLHote } from '../kit/elements';
import { fermerLeCombat, ouvrirLeCombat } from './ecranDeCombat';
import { cliquer, PLAQUE_DE_LA_FENETRE } from './ecranDeCombat.testkit';
import { poserLEcranDeJsdom } from './ecranDeJsdom.testkit';
import { RUE_SERVIE, poserLaPageDeLImmersion, suivreLesMontees } from './immersion.testkit';
import { VIE_DE_LA_PAGE } from './page';

const DESSINS: DessinsDeLHote = {
  icone: () => ({ trace: '' }), fond: () => '', paysage: () => '', portrait: () => '',
  motifs: { largeur: 100, hauteur: 100, dessins: {} }, decor: { largeur: 100, hauteur: 64 },
};
/** Le départ du soldat devant la porte du greffe, et le même plus loin dans la rue. */
const AU_SEUIL = { x: 30.4, y: 39.9 }, AU_LARGE = { x: 31, y: 42 };
/** La course du battant, derrière la porte. */
const DANS_LA_COURSE = { x: 29.93, y: 38.9 };

const RUE = scenarioDeVille(lireVille(ubersreik, catalogueDuProcessus()), 'rue-du-48');

/** La rue du nᵒ 48, un soldat parti de `depart` contre un ogre, un passant en `passant`. */
function combat(depart: Pt, passant?: Pt) {
  const scenario = {
    ...RUE, autoCombat: 'enc',
    construire: (...a: Parameters<typeof RUE.construire>) => {
      const { scene, ...reste } = RUE.construire(...a);
      return { ...reste, scene: {
        ...scene,
        entities: [
          ...scene.entities.map((e) => (e.kind === 'heroStart' ? { ...e, pos: depart } : e)),
          { id: 'ogre', kind: 'personnage' as const, pos: { x: 33, y: 42 }, creature: { id: 'ogre' } },
          ...(passant ? [{ id: 'passant', kind: 'personnage' as const, pos: passant, creature: { id: 'humain' } }] : []),
        ],
        encounters: [{ id: 'enc', members: [{ entityId: { id: 'ogre' } }] }],
      } };
    },
  };
  return ouvrirLaPartie([scenario], contenu, nouvelEntete([scenario], scenario.id, { graine: 1, cadence: 'manuel' }), () => {});
}

describe('les portes d’un combat en ville', () => {
  let ecran: HTMLElement;
  let instant = 0;
  poserLEcranDeJsdom();
  const page = poserLaPageDeLImmersion();
  const montees = suivreLesMontees();
  beforeEach(() => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    for (const cote of ['clientWidth', 'clientHeight'] as const) vi.spyOn(Element.prototype, cote, 'get').mockReturnValue(600);
    page.servir(RUE_SERVIE);
    ecran = document.createElement('section');
    document.body.append(ecran);
  });
  afterEach(() => {
    fermerLeCombat();
    fermerLeCombat();
  });

  const porteOfferte = () => ecran.querySelector<HTMLElement>('.porte-du-tour');
  const main = () => ecran.querySelector<HTMLElement>('.main')!;
  /** Attend la main du joueur à son tour, ses fenêtres pressées. */
  const auTour = () => vi.waitFor(() => {
    const plaque = ecran.querySelector(PLAQUE_DE_LA_FENETRE);
    if (plaque) cliquer(plaque);
    expect(ecran.querySelector('[data-id="fin-de-tour"]')).not.toBeNull();
  }, { timeout: 60_000, interval: 20 });
  async function ouvrir(depart: Pt, passant?: Pt) {
    const ouverte = combat(depart, passant);
    ouvrirLeCombat(ecran, { vie: VIE_DE_LA_PAGE, partie: { ...ouverte, lignes: 0, jour: null }, recus: [ouverte.lancement], dessins: DESSINS, stockage: null, fin: () => {} });
    await vi.waitFor(() => expect(montees).toHaveLength(1), { timeout: 60_000, interval: 5 });
    await auTour();
    const etat = () => ouverte.partie.etat();
    const greffe = espaceDeLaScene(etat().scene!, etat().catalogue).bati.portes.find((p) => p.id.startsWith('emprise|greffe-sud|'))!;
    return { ouverteAuNoyau: () => porteBatieOuverte(etat().scene!, greffe) };
  }
  /** Les poses des décors de la ville, ses battants compris, les animations finies. */
  function battants() {
    for (let i = 0; i < 40; i++) page.image(instant += 100);
    const tables = new Set<ArrayLike<number>>();
    montees[0].scene.traverse((o) => { if ('_matricesTexture' in o) tables.add((o._matricesTexture as { image: { data: Float32Array } }).image.data); });
    return [...tables].map((table) => Array.from(table));
  }

  it('au contact, elle s’ouvre et se referme au clic, dans la partie et dans la ville, sans remonter celle-ci', async () => {
    const { ouverteAuNoyau } = await ouvrir(AU_SEUIL);
    const close = battants();
    expect([ouverteAuNoyau(), porteOfferte()?.title]).toEqual([false, 'Porte fermée']);
    cliquer(porteOfferte()!);
    await auTour();
    expect([ouverteAuNoyau(), porteOfferte()?.title]).toEqual([true, 'Porte ouverte']);
    expect(battants()).not.toEqual(close);
    cliquer(porteOfferte()!);
    await auTour();
    expect([ouverteAuNoyau(), porteOfferte()?.title]).toEqual([false, 'Porte fermée']);
    expect(battants()).toEqual(close);
    expect(montees).toHaveLength(1);
  }, 120_000);

  it('un corps sur la course du battant la refuse, et l’écran le dit', async () => {
    const { ouverteAuNoyau } = await ouvrir(AU_SEUIL, DANS_LA_COURSE);
    cliquer(porteOfferte()!);
    await auTour();
    expect(ouverteAuNoyau()).toBe(false);
    expect(main().textContent).toContain('quelqu’un se tient sur la course du battant');
  }, 120_000);

  it('hors du contact, aucune ne s’offre', async () => {
    await ouvrir(AU_LARGE);
    expect(porteOfferte()).toBeNull();
  }, 120_000);

  it('le Mouvement se lit en mètres, et le socle d’un ogre a le rayon de son corps', async () => {
    await ouvrir(AU_LARGE);
    expect(ecran.querySelector('.chrome-du-combat')!.textContent! + main().textContent!).toMatch(/\d\sm \/ \d+\sm/);
    expect(ecran.textContent).not.toMatch(/\bcases?\b/);
    const echelle = (camp: string) => Number(ecran.querySelector<HTMLElement>(`.pion${camp}`)!.style.getPropertyValue('--s'));
    expect(echelle(':not(.camp-groupe)') / echelle('.camp-groupe')).toBeCloseTo(0.8 / 0.36, 6);
  }, 120_000);
});
