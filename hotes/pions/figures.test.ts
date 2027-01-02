import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { teteDessineePortee } from '../../src/hote/figurinesEnVue';
import { type CombattantProjete } from '../../src/hote/formesDeLaProjection';
import { apparences } from '../../src/data';
import { portDArmeSchema, priseEnMainSchema } from '../../src/data/schemas/grammaire/figurine';
import { poserLeDataset } from '../../src/data/datasetDeTest.testkit';
import type { Id } from '../../src/data/schemas/grammaire/ref';
import { buste, DEGRADES_DES_FIGURINES, figurine, hauteurDeLaFigurine, teteDeLaFigurine } from './figures';
import { dessinDroit } from './armes';
import { deFace, deTroisQuarts, TROIS_QUARTS } from './posture';
import { assombrir } from './trace';
import { tableTotale } from '../../src/lib/tableTotale';
import { catalogueDuProcessus } from '../../src/data/catalogueDuProcessus';
import { collectionDuCatalogue } from '../../src/data/schemas/catalogue/catalogue';
import {
  dessinDeLArme,
  dessinDeLaCoiffure,
  dessinDeLaTete,
  dessinDuCorps,
  gardeRobe,
  dessinDuBouclier,
} from '../../src/noyau/index';
import type { LigneDeGardeRobe } from '../../src/noyau/apparence/gardeRobe';

type Apparence = Pick<CombattantProjete, 'portee' | 'forme'>;
type Portee = NonNullable<Apparence['portee']>;
type Element = Portee['portees'][number];

/** Le document `svg` tel que la figurine l'imbrique dans la boîte de coin (`x`, `y`). */
const imbriquee = (svg: string, x: number, y: number, l: number, h: number) => svg.replace(/^<svg\b/, `<svg x="${x}" y="${y}" width="${l}" height="${h}"`);

const humain = (portees: Element[], autres: Partial<Portee> = {}): Apparence => ({
  portee: { portees, rapport: [], sex: 'M', facteurs: { sl: 1, st: 1, legs: 1, arms: 1, head: 1 }, ...autres },
  forme: { echelle: 1 },
});

/** Le début du contour d'une main, ouverte ou fermée, de chair puis d'os, et celui de ses griffes. */
const D_OS = ['M-4,0L-.6,-1.9', 'L-1.4,-2.9H'], OUVERTES = ['M-4.4,-1.8C', D_OS[0]!], MAIN = [...OUVERTES, 'Q-2.6,-3.8 .4,-4.1L', 'M-1.4,-3.7C', D_OS[1]!], GRIFFES = ['M4.4,-2.2Q', 'M3.3,-3.6Q'];
/** Chaque main de `svg`, dans l'ordre du dessin : où il commence, où il se tient, et s'il porte des griffes. */
const poingsDe = (svg: string) => [...svg.matchAll(new RegExp(`<g transform="translate\\((-?[\\d.]+),(-?[\\d.]+)\\) rotate\\((-?[\\d.]+)\\) scale\\(-?[\\d.]+,-?[\\d.]+\\)">((?:<path [^>]*>)+)</g>`, 'g'))]
  .filter((m) => MAIN.some((d) => m[4].includes(d)))
  .map((m) => ({ index: m.index, x: +m[1], y: +m[2], pente: +m[3], griffu: GRIFFES.some((d) => m[4].includes(`d="${d}`)), os: D_OS.some((d) => m[4].includes(d)), ferme: !OUVERTES.some((d) => m[4].includes(d)) }));
/** Le tracé de l'arme d'apparence `cle`, en main ou rangée, tel qu'une figurine le porte. */
const dessinDArme = (cle: { id: string; racine?: string }, tenue: Parameters<typeof dessinDeLArme>[1] = {}, quand: 'svg' | 'rangee' = 'svg') => dessinDroit(dessinDeLArme(cle, tenue)![quand]);
/** Où `svg` pose l'arme de dessin `dessin`, de combien elle penche, et à quelle échelle. */
const armePortee = (svg: string, dessin: string) => {
  const index = svg.indexOf(dessin);
  const [, x, y, pente, echelle] = /<g transform="translate\((-?[\d.]+),(-?[\d.]+)\) rotate\((-?[\d.]+)\) scale\(([\d.]+)\)">$/.exec(svg.slice(0, index)) ?? [];
  return { index, x: +x, y: +y, pente: +pente, echelle: +echelle };
};
/** Le tracé, une fois posé, de l'élément que `svg` tient du témoin `temoin`. */
const poseDuTemoin = (svg: string, temoin: string) => new RegExp(`<path d="([^"]*)" data-temoin="${temoin.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"`).exec(svg)?.[1];

describe('figurines depuis l’apparence de l’hôte', () => {
  it('élargit un corps gros et amincit un corps décharné, à la même hauteur', () => {
    const largeur = (build: number) => {
      const svg = figurine(humain([], { build }), 'groupe'), i = svg.indexOf('data-piece="torse"');
      return Math.max(...[...svg.slice(i < 0 ? 0 : i).matchAll(/[ MCQL](-?[\d.]+),(-?[\d.]+)/g)].filter(([, , y]) => +y! < -34 && +y! > -42).map(([, x]) => Math.abs(+x!)));
    };
    expect(largeur(1)).toBeGreaterThan(largeur(0.5));
    expect(largeur(0)).toBeLessThan(largeur(0.5));
    const taille = (build: number) => hauteurDeLaFigurine(humain([], { build }));
    expect(taille(1)).toBeCloseTo(taille(0), 0);
  });

  it('donne un double menton à un gros, pas à un homme de carrure ordinaire', () => {
    const menton = (build: number) => figurine({ ...humain([{ cle: { champ: 'tete', id: 'humain' }, label: 'Tête' }], { build }), deFace: true }, 'groupe').includes('d="M-5.2,5Q');
    expect([0, 0.5, 1].map(menton)).toEqual([false, false, true]);
  });

  it('grandit un porteur de haute taille par les jambes plus que par la tête', () => {
    const [grand, petit] = [1.15, 0.85].map((stature) => humain([{ cle: { champ: 'tete', id: 'humain' }, label: 'Tête' }], { stature }));
    expect(hauteurDeLaFigurine(grand)).toBeGreaterThan(hauteurDeLaFigurine(petit));
    const part = (a: Apparence) => -teteDeLaFigurine(a, 'groupe')[1] / hauteurDeLaFigurine(a);
    expect(part(grand)).toBeGreaterThan(part(petit));
  });

  it('serre une arme à deux mains de ses deux poings, chacun sur elle, une arme à une main d’un seul', () => {
    const lance = (mains: 1 | 2): Element => ({ cle: { champ: 'apparence', id: 'hache_naine', racine: 'hache' }, label: 'Hache', point: 'main', mains });
    /** De combien chaque poing s'écarte de l'axe de l'arme. */
    const ecarts = (mains: 1 | 2) => {
      const svg = figurine(humain([lance(mains)]), 'groupe'), arme = armePortee(svg, dessinDArme({ id: 'hache_naine', racine: 'hache' }));
      const r = (arme.pente * Math.PI) / 180;
      return poingsDe(svg).map(({ x, y }) => Math.abs((x - arme.x) * Math.cos(r) + (y - arme.y) * Math.sin(r))).sort((a, b) => a - b);
    };
    expect(ecarts(2).map((d) => +d.toFixed(1))).toEqual([0, 0]);
    expect(ecarts(1)).toHaveLength(2);
    expect(ecarts(1)[0]).toBeCloseTo(0, 1);
    expect(ecarts(1)[1], 'l’autre poing, loin d’elle').toBeGreaterThan(4);
  });

  it.each(['fleau_armes', 'masse', 'demi_lance', 'couteau', 'arbalete_poing'])('dessine la forme %s portée en main', (id) => {
    const tenue: Element = { cle: { champ: 'apparence', id }, label: 'Objet', point: 'main', mains: 1 };
    const dessin = dessinDArme({ id });
    expect(figurine(humain([tenue]), 'groupe')).toContain(dessin);
    expect(figurine(humain([]), 'groupe')).not.toContain(dessin);
  });

  it('ne nomme l’id d’aucune arme ni d’aucun bouclier (#6442)', () => {
    const source = readFileSync(new URL('./figures.ts', import.meta.url), 'utf8');
    const gestes: ReadonlySet<string> = new Set([...Object.values(portDArmeSchema.enum), ...Object.values(priseEnMainSchema.enum)]);
    const ids = [...apparences.filter((a) => a.dessin).map((a) => a.id), ...gardeRobe.filter((l) => l.kind === 'arme' || l.kind === 'bouclier').map((l) => l.id)].filter((id) => !gestes.has(id));
    expect(ids.length).toBeGreaterThan(100);
    expect(ids.filter((id) => new RegExp(`['"\`]${id}['"\`]`).test(source))).toEqual([]);
  });

  it('porte au bras un bouclier tenu seul, sans arme', () => {
    const bouclier = (point: 'main' | 'secondaire'): Element => ({ cle: { champ: 'apparence', id: 'rond' }, label: 'Bouclier', point });
    const dessin = dessinDroit(dessinDuBouclier({ id: 'rond' })!.svg);
    expect(figurine(humain([bouclier('main')]), 'groupe')).toContain(dessin);
    expect(figurine(humain([bouclier('secondaire')]), 'groupe')).toContain(dessin);
  });

  it('dessine l’arme à la facture de la race de son porteur', () => {
    const epee: Element = { cle: { champ: 'apparence', id: 'epee' }, label: 'Épée', point: 'main', mains: 1 };
    const facture = teteDessineePortee(humain([{ cle: { champ: 'tete', id: 'orc' }, label: 'Tête' }]).portee)!.facture!;
    expect(facture, 'l’Orque a sa facture').toBeDefined();
    expect(figurine(humain([{ cle: { champ: 'tete', id: 'orc' }, label: 'Tête' }, epee]), 'groupe')).toContain(dessinDArme({ id: 'epee' }, { facture }));
  });

  it('dessine le marteau de Sigmar de son propre dessin, tenu comme un marteau d’une main', () => {
    const marteau: Element = { cle: { champ: 'apparence', id: 'marteau_de_sigmar', racine: 'marteau_guerre' }, label: 'Marteau de Sigmar', point: 'main', mains: 1 };
    const [sien, ordinaire] = ['marteau_de_sigmar', 'marteau_guerre'].map((modele) => dessinDArme({ id: modele, racine: 'marteau_guerre' }, { mains: 1 }));
    expect(sien).not.toBe(ordinaire);
    expect(figurine(humain([marteau]), 'groupe')).toContain(sien);
  });

  it('dessine chaque corps du plan de bestiaire de sa propre ligne de garde-robe, sans en nommer aucun (#6433)', () => {
    const corps = collectionDuCatalogue('planDeBestiaire', catalogueDuProcessus()).flatMap((e) => (e.corps ? [e.corps.id] : []));
    expect(corps.length, 'le plan porte des corps').toBeGreaterThan(0);
    for (const id of corps) {
      const { svg } = dessinDuCorps({ id });
      expect(figurine({ portee: null, forme: { echelle: 1, corps: { id } } }, 'groupe'), id).toContain(svg.slice(svg.indexOf('>') + 1));
    }
  });

  describe('le corps d’une créature (#6433)', () => {
    const trace = 'M-20,-10L20,-30';
    const id = 'corps-des-figures' as Id<'gardeRobe', 'corps'>;
    poserLeDataset('gardeRobe', (livre) => [...livre, {
      type: 'garde-robe', id, kind: 'corps', label: 'Corps de test', pointDeTete: { x: 10, y: -20 }, sommet: -70,
      svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-50 -130 100 150"><path d="${trace}" fill="var(--fourrure, #8a7660)"/></svg>`,
    }]);
    const creature: Apparence = { portee: null, forme: { echelle: 1.2, corps: { id, palette: { fourrure: '#446655' } } } };

    it('se peint de son dessin dans le repère de la figurine, sous les couleurs de sa palette', () => {
      const pion = figurine(creature, 'ennemis');
      expect(pion).toContain(`<svg x="-50" y="-130" width="100" height="150" overflow="visible" xmlns="http://www.w3.org/2000/svg" viewBox="-50 -130 100 150"><path d="${trace}"`);
      expect(pion).toContain('--fourrure:#446655;--fourrure-ombre:#30473c');
      expect(pion).toContain('scale(-1,1) scale(1.2)');
    });

    it('cadre son buste et place sa tête depuis son point de tête', () => {
      expect(buste(creature, 'groupe')).toContain(trace);
      expect(teteDeLaFigurine(creature, 'groupe')).toEqual([12, -24]);
      expect(teteDeLaFigurine(creature, 'ennemis')).toEqual([-12, -24]);
    });

    it('s’élève jusqu’au sommet de son dessin, à son échelle', () => {
      expect(hauteurDeLaFigurine(creature)).toBeCloseTo(84);
    });
  });

  describe('les races, de leur ligne de donnée (#6432)', () => {
    const tete = (id: string): Element => ({ cle: { champ: 'tete', id }, label: 'Tête' });
    const coiffure = (id: string): Element => ({ cle: { champ: 'coiffure', id }, label: 'Coiffure' });
    const dessinDe = (id: string) => deTroisQuarts(dessinDeLaCoiffure({ id }).svg!);

    it('dessine chaque tête de la garde-robe de sa propre ligne, sans en nommer aucune', () => {
      const tetes = gardeRobe.filter((e) => e.kind === 'tete');
      expect(tetes.length, 'la garde-robe porte des têtes').toBeGreaterThan(0);
      for (const { id } of tetes) expect(figurine(humain([tete(id)]), 'groupe'), id).toContain(deTroisQuarts(dessinDeLaTete({ id }).svg));
    });

    it('donne une barbe au nain qui n’en porte pas, garde celle de sa tenue, et coiffe la naine sans barbe', () => {
      const barbes = ['barbe-tressee', 'barbe-fourchue', 'barbe-en-cascade'].map(dessinDe), portees = (svg: string) => barbes.filter((d) => svg.includes(d));
      const nain = (...plus: Element[]) => figurine({ ...humain([tete('nain'), ...plus]), id: 'grim' }, 'groupe');
      expect(nain(coiffure('crete'))).toContain(dessinDe('crete'));
      expect(portees(nain(coiffure('crete'))), 'une barbe avec sa crête').toHaveLength(1);
      expect(nain(coiffure('barbe-longue'))).toContain(dessinDe('barbe-longue'));
      expect(portees(nain(coiffure('barbe-longue'))), 'la barbe de sa tenue, seule').toEqual([]);
      expect(portees(figurine({ ...humain([tete('nain')], { sex: 'F' }), id: 'grim' }, 'groupe'))).toEqual([]);
      expect(portees(figurine({ ...humain([tete('humain')]), id: 'grim' }, 'groupe'))).toEqual([]);
    });

    it('une coiffure rase ôte la couleur des cheveux de la tête, et d’elle seule', () => {
      const palette = { cheveux: '#aa5511' };
      const rasee = '<g style="--cheveux:initial;--cheveux-ombre:initial;--cheveux-contour:initial">';
      const tueur = figurine(humain([tete('humain'), coiffure('crete')], { palette }), 'groupe');
      expect(tueur).toContain(`${rasee}${deTroisQuarts(dessinDeLaTete({ id: 'humain' }).svg)}</g>`);
      expect(tueur).toContain('--cheveux:#aa5511');
      expect(figurine(humain([tete('humain'), coiffure('cheveux-longs')], { palette }), 'groupe')).not.toContain(rasee);
    });

    it('s’élève jusqu’au plus haut de sa tête et de ses coiffures dessinées, ou de sa coiffe, et cadre son buste dessus', () => {
      const coiffures = gardeRobe.filter((e) => e.kind === 'coiffure' && e.svg !== undefined);
      for (const { id } of gardeRobe.filter((e) => e.kind === 'tete')) {
        for (const c of [undefined, ...coiffures]) {
          const pion = humain([tete(id), ...(c ? [coiffure(c.id)] : [])]);
          const portee = teteDessineePortee(pion.portee)!;
          const sommet = Math.min(portee.sommet, ...portee.coiffures.flatMap(({ sommet: s }) => (s === undefined ? [] : [s])));
          expect(hauteurDeLaFigurine(pion), `${id} ${c?.id ?? 'nue'}`).toBeCloseTo(-(teteDeLaFigurine(pion, 'groupe')[1] + (portee.tailleDeLaTete ?? 0.94) * sommet));
          expect(Number(/viewBox="[-\d.]+ ([-\d.]+)/.exec(buste(pion, 'groupe'))![1]), `${id} ${c?.id ?? 'nue'}`).toBeLessThan(-hauteurDeLaFigurine(pion));
        }
      }
      const nue = humain([tete('humain')]);
      const coiffee = humain([tete('humain'), { cle: { champ: 'piece', id: 'chapeau-pointu' }, point: 'tete', label: 'Coiffe' }]);
      expect(hauteurDeLaFigurine(coiffee), 'la coiffe monte plus haut que la tête nue').toBeGreaterThan(hauteurDeLaFigurine(nue));
    });

    it('prend l’allure de sa race : un squelette a des bras d’os', () => {
      const brasDOs = (id: string) => [...figurine(humain([tete(id)]), 'groupe').matchAll(/stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none"/g)].length;
      expect([brasDOs('squelette'), brasDOs('humain')]).toEqual([4, 0]);
    });

    it('pose le haut du corps sur ses jambes, la tête à sa taille, le tout à sa stature', () => {
      const petit = humain([tete('humain')], { facteurs: { sl: 0.5, st: 1, legs: 0.5, arms: 1, head: 2 } });
      const [x, y] = teteDeLaFigurine(humain([tete('humain')]), 'groupe');
      expect(teteDeLaFigurine(petit, 'groupe')).toEqual([x * 0.5, (y + 18) * 0.5]);
      expect(hauteurDeLaFigurine(petit)).toBeCloseTo((-dessinDeLaTete({ id: 'humain' }).sommet * 2 * 0.94 - (y + 18)) * 0.5);
      const pion = figurine(petit, 'groupe');
      expect(pion).toContain('scale(0.5)');
      expect(pion).toContain('<g transform="scale(1,0.5)">');
      expect(pion).toContain('scale(1.88,1.88)');
    });

    it('allonge les bras depuis l’épaule, l’arme suivant le poing à sa taille', () => {
      const epee: Element = { cle: { champ: 'apparence', id: 'epee' }, label: 'Épée', point: 'main', mains: 1 };
      const bras = (arms: number) => {
        const svg = figurine(humain([epee], { facteurs: { sl: 1, st: 1, legs: 1, arms, head: 1 } }), 'groupe');
        const arme = armePortee(svg, dessinDArme({ id: 'epee' }));
        return { arme, poing: poingsDe(svg).find(({ x, y }) => x === arme.x && y === arme.y) };
      };
      const [un, deux, trois] = [bras(1), bras(2), bras(3)];
      expect([un.poing, deux.poing, trois.poing].map((p) => p !== undefined), 'l’arme au poing').toEqual([true, true, true]);
      expect(trois.arme.x - deux.arme.x).toBeCloseTo(deux.arme.x - un.arme.x, 2);
      expect(trois.arme.y - deux.arme.y).toBeCloseTo(deux.arme.y - un.arme.y, 2);
      expect(deux.arme.x, 'plus loin de l’épaule').toBeGreaterThan(un.arme.x + 4);
      expect([deux.arme.echelle, trois.arme.echelle], 'l’arme à sa taille').toEqual([un.arme.echelle, un.arme.echelle]);
    });
  });

  describe('toute allure porte ses pièces, à son squelette (#6464)', () => {
    const ALLURES = ['debout', 'voute', 'brute', 'os'] as const;
    const doc = (d: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-50 -130 100 150"><path d="${d}" data-temoin="${d}" fill="var(--vet1, #8a684d)"/></svg>`;
    const T = { torse: 'M1,-40L2,-41', jambes: 'M5,-10L6,-11', dos: 'M7,-50L8,-51', deRace: 'M11,-40L12,-41', parDefaut: 'M13,-40L14,-41' };
    const PEAU = { torse: 'M21,-40L22,-41', jambes: 'M25,-10L26,-11', dos: 'M27,-50L28,-51' };
    const corpsDeRace = (griffes: boolean) => ({
      type: 'garde-robe', id: `corps-${griffes ? 'griffu' : 'lisse'}-des-figures` as Id<'gardeRobe', 'corps-de-race'>, kind: 'corps-de-race', label: 'Corps de test',
      dessins: { torse: doc(PEAU.torse), jambes: doc(PEAU.jambes), dos: doc(PEAU.dos) }, flancs: { torse: { min: -15, max: 15 }, jambes: { min: -12, max: 12 } }, mains: 'peau', ...(griffes ? { griffes: true } : {}),
    }) as LigneDeGardeRobe<'corps-de-race'>;
    /** Les flancs de la peau unie de chaque allure, tronc et jambes. */
    const FLANCS = {
      debout: { torse: { min: -11.8, max: 11.9 }, jambes: { min: -9.4, max: 9.9 } }, voute: { torse: { min: -13, max: 14.9 }, jambes: { min: -10.2, max: 11.4 } },
      brute: { torse: { min: -18.6, max: 18.6 }, jambes: { min: -12.5, max: 12.3 } }, os: { torse: { min: -9.5, max: 9.5 }, jambes: { min: -6.9, max: 7 } },
    } as const;
    const SQUELETTE = { debout: { epaule: -52.5, hanche: -36 }, voute: { epaule: -48, hanche: -26 }, brute: { epaule: -51, hanche: -30 }, os: { epaule: -54, hanche: -32 } } as const;
    const CORPS_LARGE = { torse: { min: -24, max: 24 }, jambes: { min: -16, max: 16 } } as const, CORPS_VOUTE = { torse: { min: -12.5, max: 14.1 }, jambes: { min: -10.6, max: 9.8 } } as const;
    const COUPE = { voute: 'M31,-40L32,-41', brute: 'M33,-40L34,-41', bruteJambes: 'M35,-10L36,-11', epaules: 'M37,-50L38,-51', bruteEpaules: 'M39,-50L40,-51' };
    const COULEUR = 'couleur-des-figures' as Id<'material', 'couleur'>, TEINTE_FIXE = '#3c6e91';
    type FlancsDeTest = Readonly<Record<'torse' | 'jambes', Readonly<{ min: number; max: number }>>>;
    /** Le tracé qui va d'un flanc à l'autre du tronc, de l'épaule à la hanche au torse, de la hanche au pied aux jambes. */
    const diagonale = (allure: typeof ALLURES[number], flancs: FlancsDeTest, tronc: 'torse' | 'jambes') => {
      const { min, max } = flancs[tronc], { epaule, hanche } = SQUELETTE[allure];
      return tronc === 'torse' ? `M${min},${epaule}L${max},${hanche}` : `M${min},${hanche}L${max},0`;
    };
    const diagonales = (allure: typeof ALLURES[number], flancs: FlancsDeTest, marque: string) =>
      tableTotale(['torse', 'jambes'] as const, (tronc) => doc(diagonale(allure, flancs, tronc)).replace(/data-temoin="[^"]*"/, `data-temoin="${marque}-${tronc}"`));
    /** Les corps de race témoins, chacun à ses flancs : ceux de la peau unie de son allure, ou les siens. */
    const CORPS: readonly (readonly [nom: string, allure: typeof ALLURES[number], flancs: FlancsDeTest])[] = [
      ...ALLURES.map((allure) => [`au-gabarit-${allure}`, allure, FLANCS[allure]] as const), ['large', 'brute', CORPS_LARGE], ['voute-etroit', 'voute', CORPS_VOUTE],
    ];
    const raceDuCorps = (nom: string) => `race-du-corps-${nom}-des-figures`;
    const corpsAuxFlancs = ([nom, allure, flancs]: typeof CORPS[number]) =>
      ({ type: 'garde-robe', id: `corps-${nom}-des-figures` as Id<'gardeRobe', 'corps-de-race'>, kind: 'corps-de-race', label: 'Corps de test', dessins: diagonales(allure, flancs, 'peau'), flancs }) as LigneDeGardeRobe<'corps-de-race'>;
    const raceAuCorps = (allure: string, griffes: boolean) => `race-${allure}-${griffes ? 'griffue' : 'lisse'}-des-figures`;
    const race = (allure: string, nu = true) => `race-${allure}${nu ? '' : '-vetue'}-des-figures`;
    const tenueDeRace = 'tenue-de-race-des-figures' as Id<'gardeRobe', 'tenue'>, tenueParDefaut = 'tenue-par-defaut-des-figures' as Id<'gardeRobe', 'tenue'>;
    const piece = (nom: string) => `piece-${nom}-des-figures` as Id<'gardeRobe', 'piece'>;
    const lignePiece = (nom: keyof typeof T, partie: 'torse' | 'jambes' | 'dos') =>
      ({ type: 'garde-robe', id: piece(nom), kind: 'piece', label: nom, categorie: 'vetement', rang: 20, dessins: { [partie]: doc(T[nom]) } }) as LigneDeGardeRobe<'piece'>;
    const tete = (id: string) => ({ type: 'garde-robe', id: id as Id<'gardeRobe', 'tete'>, kind: 'tete', label: 'Tête de test', sommet: -20, svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-20 -30 40 40"><path d="M0 0"/></svg>' } as const);
    const ensemble = (tenue: Id<'gardeRobe', 'tenue'>, nom: keyof typeof T) =>
      ({ type: 'garde-robe', id: `ensemble-${tenue}` as Id<'gardeRobe', 'ensemble'>, kind: 'ensemble', label: 'Ensemble de test', habille: { type: 'tenue', id: tenue }, pieces: [piece(nom)] }) as LigneDeGardeRobe<'ensemble'>;
    poserLeDataset('gardeRobe', (livre) => [
      ...livre.map((e) => (e.kind === 'tenue' && e.parDefaut ? { ...e, parDefaut: undefined } : e)),
      ...ALLURES.flatMap((allure) => [tete(race(allure)), tete(race(allure, false)), tete(raceAuCorps(allure, true)), tete(raceAuCorps(allure, false))]), tete('race-de-tenue-des-figures'),
      corpsDeRace(true), corpsDeRace(false), ...CORPS.flatMap((c) => [corpsAuxFlancs(c), tete(raceDuCorps(c[0]))]),
      { ...lignePiece('torse', 'torse'), id: piece('etalon'), dessins: diagonales('debout', FLANCS.debout, 'etalon') } as LigneDeGardeRobe<'piece'>,
      { ...lignePiece('torse', 'torse'), id: piece('d-allure'), allures: tableTotale(['voute', 'brute', 'os'] as const, (allure) => ({ dessins: diagonales(allure, FLANCS[allure], 'allure') })) } as LigneDeGardeRobe<'piece'>,
      { type: 'garde-robe', id: 'embleme-des-figures', kind: 'embleme', label: 'Emblème de test', svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><path d="M0 0"/></svg>' },
      { ...lignePiece('torse', 'torse'), id: piece('coupee'), allures: {
        voute: { dessins: { torse: doc(COUPE.voute) } },
        brute: { dessins: { torse: doc(COUPE.brute), jambes: doc(COUPE.bruteJambes) }, points: { embleme: { x: 33, y: -40 } }, tailleDeLEmbleme: 6 },
      } } as LigneDeGardeRobe<'piece'>,
      lignePiece('torse', 'torse'), lignePiece('jambes', 'jambes'), lignePiece('dos', 'dos'), lignePiece('deRace', 'torse'), lignePiece('parDefaut', 'torse'),
      { type: 'garde-robe', id: piece('epaulieres'), kind: 'piece', label: 'Épaulières de test', categorie: 'armure', rang: 50, dessins: { epaules: doc(COUPE.epaules) },
        allures: { brute: { dessins: { epaules: doc(COUPE.bruteEpaules) } } } } as LigneDeGardeRobe<'piece'>,
      { type: 'garde-robe', id: piece('manches-fixes'), kind: 'piece', label: 'Manches fixes de test', categorie: 'armure', rang: 50, manches: { id: COULEUR } } as LigneDeGardeRobe<'piece'>,
      { type: 'garde-robe', id: tenueDeRace, kind: 'tenue', label: 'Tenue de race de test' }, ensemble(tenueDeRace, 'deRace'),
      { type: 'garde-robe', id: tenueParDefaut, kind: 'tenue', label: 'Tenue par défaut de test', parDefaut: true }, ensemble(tenueParDefaut, 'parDefaut'),
    ]);
    poserLeDataset('materials', (livre) => [...livre, { type: 'materials', id: COULEUR, label: 'Couleur de test', domain: 'couleur', couleur: TEINTE_FIXE }]);
    poserLeDataset('raceAppearance', (livre) => [...livre,
      ...ALLURES.flatMap((allure) => [true, false].map((nu) => ({ type: 'raceAppearance', id: race(allure, nu), label: 'Race de test', gabarit: { id: 'moyen' }, allure, ...(nu ? { nu } : {}) }) as const)),
      { type: 'raceAppearance', id: 'race-de-tenue-des-figures', label: 'Race vêtue de test', gabarit: { id: 'moyen' }, nu: true, tenue: { id: tenueDeRace } },
      ...ALLURES.flatMap((allure) => [true, false].map((griffes) =>
        ({ type: 'raceAppearance', id: raceAuCorps(allure, griffes), label: 'Race au corps de test', gabarit: { id: 'moyen' }, allure, nu: true, corps: { id: corpsDeRace(griffes).id } }) as const)),
      ...CORPS.map((c) => ({ type: 'raceAppearance', id: raceDuCorps(c[0]), label: 'Race au corps témoin', gabarit: { id: 'moyen' }, allure: c[1], nu: true, corps: { id: corpsAuxFlancs(c).id } }) as const),
    ]);
    const porte = (nom: string, par?: Element['par']): Element => ({ cle: { champ: 'piece', id: piece(nom) }, label: nom, ...(par ? { par } : {}) });
    const pion = (id: string, portees: Element[] = []) => figurine(humain([{ cle: { champ: 'tete', id }, label: 'Tête' }, ...portees], { palette: { peau: '#a0c8f0' } }), 'groupe');
    const avant = (svg: string, ...traces: string[]) => traces.map((t) => svg.indexOf(t)).every((i, k, l) => i >= 0 && (k === 0 || l[k - 1]! < i));

    it.each(ALLURES)('l’allure %s dessine le dos, les jambes, puis le torse, chacun de ses pièces', (allure) => {
      const svg = pion(race(allure), [porte('torse'), porte('jambes'), porte('dos')]);
      expect(avant(svg, T.dos, T.jambes, T.torse), 'le dos, les jambes, puis le torse').toBe(true);
    });

    const PEAU_DU_PION = '#a0c8f0';
    /** Combien de tracés de `svg` prennent la peau. */
    const aLaPeau = (svg: string) => svg.split(`="${PEAU_DU_PION}"`).length - 1;

    it.each(ALLURES)('l’allure %s va nue en peau unie, sans étoffe ni métal, le tronc peint de sa peau', (allure) => {
      const nu = pion(race(allure));
      expect([nu.includes('url(#f-'), nu.includes('var(--vet')], 'ni métal ni étoffe').toEqual([false, false]);
      expect(aLaPeau(nu), 'son tronc, en plus de ce que garde un corps dessiné').toBeGreaterThan(aLaPeau(pion(raceAuCorps(allure, false))));
    });

    const nombres = (d: string | undefined) => (d?.match(/-?[\d.]+/g) ?? []).map(Number);
    /** Le témoin `a` tombe, une fois posé, là où tombe le témoin `b`. */
    const auMemeEndroit = (svg: string, a: string, b: string) => {
      const [posee, attendue] = [nombres(poseDuTemoin(svg, a)), nombres(poseDuTemoin(svg, b))];
      expect(posee.length, `${a} dessiné`).toBeGreaterThan(3);
      expect(posee.length).toBe(attendue.length);
      posee.forEach((v, i) => expect(Math.abs(v - attendue[i]!), `${a}, nombre ${i}`).toBeLessThan(0.05));
    };

    it.each(CORPS)('sur le corps %s, d’allure %s, la coupe debout d’une pièce tombe aux flancs, à l’épaule, à la hanche et au pied de sa peau (#6485)', (nom) => {
      const svg = pion(raceDuCorps(nom), [porte('etalon')]);
      auMemeEndroit(svg, 'etalon-torse', 'peau-torse');
      auMemeEndroit(svg, 'etalon-jambes', 'peau-jambes');
    });

    it.each(CORPS.filter(([, allure]) => allure !== 'debout'))('sur le corps %s, la coupe de l’allure %s tombe aux flancs de sa peau (#6485)', (nom) => {
      const svg = pion(raceDuCorps(nom), [porte('d-allure')]);
      auMemeEndroit(svg, 'allure-torse', 'peau-torse');
      auMemeEndroit(svg, 'allure-jambes', 'peau-jambes');
    });

    it('une pièce prend la coupe de l’allure de son porteur, sa coupe debout sans elle (#6485)', () => {
      const coupee = porte('coupee');
      expect([COUPE.voute, T.torse].map((t) => pion(race('voute'), [coupee]).includes(t))).toEqual([true, false]);
      expect([COUPE.brute, T.torse].map((t) => pion(race('brute'), [coupee]).includes(t))).toEqual([true, false]);
      expect([COUPE.brute, T.torse].map((t) => pion(race('debout'), [coupee]).includes(t))).toEqual([false, true]);
    });

    it('le point emblème d’une coupe d’allure suit la pose de son dessin, l’emblème à sa taille (#6485)', () => {
      const svg = figurine(humain([{ cle: { champ: 'tete', id: raceDuCorps('large') }, label: 'Tête' }, porte('coupee')], { embleme: { id: 'embleme-des-figures' as Id<'gardeRobe', 'embleme'> } }), 'groupe');
      const [x, y] = nombres(poseDuTemoin(svg, COUPE.brute));
      const [, ex, ey] = /<svg x="(-?[\d.]+)" y="(-?[\d.]+)" width="6" height="6"[^>]*viewBox="0 0 10 10"/.exec(svg) ?? [];
      expect(+ex! + 3).toBeCloseTo(x!, 1);
      expect(+ey! + 3).toBeCloseTo(y!, 1);
    });

    it('une arme rangée au dos d’une brute s’accroche au dos de son corps, plus large, à la taille qu’elle a sur l’étalon (#6485)', () => {
      const auDos: Element = { cle: { champ: 'apparence', id: 'epee' }, label: 'Épée', point: 'dos' };
      const dessin = dessinDArme({ id: 'epee' }, {}, 'rangee');
      const rangee = (allure: string) => {
        const [, dx = '0', x, , echelle] = /(?:<g transform="translate\((-?[\d.]+),-?[\d.]+\)">)?<g transform="translate\((-?[\d.]+),(-?[\d.]+)\) rotate\(-?[\d.]+\) scale\(([\d.]+)\)">$/.exec(pion(race(allure), [auDos]).split(dessin)[0]!) ?? [];
        return { x: +dx + +x!, echelle: +echelle! };
      };
      expect(rangee('brute').echelle).toBe(rangee('debout').echelle);
      expect(rangee('brute').x, 'plus loin en arrière').toBeLessThan(rangee('debout').x - 3);
    });

    const ARMES_AU_COTE = ['epee', 'rapiere', 'sabre', 'dague', 'pique_armes', 'zweihander', 'hallebarde'] as const;
    it.each(ALLURES.flatMap((allure) => ARMES_AU_COTE.map((id) => [allure, id] as const)))(
      'l’allure %s porte au côté l’arme %s la poignée à la hanche, le bout en bas, au-dessus du sol (MyEdO/game#5215)', (allure, id) => {
        for (const point of ['ceinture_g', 'ceinture_d']) {
          const svg = pion(race(allure), [{ cle: { champ: 'apparence', id }, label: 'Arme', point }]);
          const [, dy = '0', y, pente, k] = /(?:<g transform="translate\(-?[\d.]+,(-?[\d.]+)\)">)?<g transform="translate\(-?[\d.]+,(-?[\d.]+)\) rotate\((-?[\d.]+)\) scale\(-?[\d.]+,-([\d.]+)\)" data-rigide="">/.exec(svg)!;
          const poignee = +dy + +y!, bout = poignee + +k! * dessinDeLArme({ id })!.longueur * Math.cos((+pente! * Math.PI) / 180);
          const { hanche } = SQUELETTE[allure];
          expect(Math.abs(poignee - hanche), 'la poignée à la hanche').toBeLessThan(5);
          expect(bout, 'le bout au-dessus du sol').toBeLessThan(0);
          expect(bout, 'le bout sous la hanche').toBeGreaterThan(hanche + 8);
        }
      });

    it.each(ALLURES)('l’allure %s passe à la ceinture le manche d’une hache, d’un marteau, d’une masse, la tête au-dessus (MyEdO/game#7875)', (allure) => {
      for (const id of ['hache', 'marteau_guerre', 'masse']) {
        const [, k, glisse] = /scale\(-?[\d.]+,(-?[\d.]+)\)" data-rigide=""><g transform="translate\(0,(-?[\d.]+)\)">/.exec(pion(race(allure), [{ cle: { champ: 'apparence', id }, label: 'Arme', point: 'ceinture_g' }]))!;
        expect([+k! > 0, +glisse! > 10], id).toEqual([true, true]);
      }
    });

    it('une dague rangée est au fourreau, sa lame cachée (MyEdO/game#7875)', () => {
      const [rangee, tiree] = (['rangee', 'svg'] as const).map((quand) => dessinDArme({ id: 'dague' }, {}, quand));
      expect(rangee).not.toBe(tiree);
      expect(pion(race('debout'), [{ cle: { champ: 'apparence', id: 'dague' }, label: 'Dague', point: 'ceinture_d' }])).toContain(rangee);
    });

    it.each(ALLURES)('l’allure %s, sans arme, porte des manches de la couleur du nuancier que déclare sa pièce (#6485)', (allure) => {
      expect(pion(race(allure), [porte('manches-fixes')])).toMatch(new RegExp(`(fill|stroke)="${TEINTE_FIXE}"`));
    });

    it('les mains d’un squelette sont d’os, celles des autres allures de chair', () => {
      const ossements = (allure: typeof ALLURES[number], portees: Element[]) => poingsDe(pion(race(allure), portees)).map(({ os }) => os);
      const arme: Element = { cle: { champ: 'apparence', id: 'epee' }, label: 'Épée', point: 'main', mains: 1 };
      expect(ALLURES.map((allure) => [...ossements(allure, []), ...ossements(allure, [arme])].every((os) => os === (allure === 'os')))).toEqual(ALLURES.map(() => true));
    });

    it('une brute porte la coupe brute des épaules d’une pièce d’armure, une allure sans coupe sa coupe debout (#6485)', () => {
      const epaulieres = porte('epaulieres');
      expect([COUPE.bruteEpaules, COUPE.epaules].map((t) => pion(race('brute'), [epaulieres]).includes(t)), 'la coupe brute, pas la coupe debout').toEqual([true, false]);
      expect([COUPE.bruteEpaules, COUPE.epaules].map((t) => pion(race('debout'), [epaulieres]).includes(t)), 'la coupe debout').toEqual([false, true]);
    });

    const tenue = (id: string, point: 'main' | 'secondaire', mains: 1 | 2 = 1, racine?: string): Element =>
      ({ cle: { champ: 'apparence', id, ...(racine ? { racine } : {}) }, label: 'Objet', point, mains });
    const LAME = dessinDArme({ id: 'hache_naine', racine: 'hache' }), RONDACHE = 'rx="10.6" ry="12.6"';
    it.each(ALLURES.flatMap((allure) => [
      [allure, 'sans arme', [], []],
      [allure, 'à une main', [tenue('hache_naine', 'main', 1, 'hache')], [LAME]],
      [allure, 'à deux mains', [tenue('hache_naine', 'main', 2, 'hache')], [LAME]],
      [allure, 'à une main et au bouclier', [tenue('hache_naine', 'main', 1, 'hache'), tenue('rond', 'secondaire')], [LAME, RONDACHE]],
    ] as const))('l’allure %s, %s, peint les épaules de ses pièces sur ses manches, sous son arme, son bouclier et ses poings (#6492, #6485)', (allure, _, portees, dessus) => {
      const svg = pion(race(allure), [porte('epaulieres'), porte('manches-fixes'), ...portees]);
      const epaule = svg.indexOf(allure === 'brute' ? COUPE.bruteEpaules : COUPE.epaules), manche = svg.lastIndexOf(`="${TEINTE_FIXE}"`);
      const poings = poingsDe(svg).map((m) => m.index);
      expect(manche >= 0 && manche < epaule, 'chaque manche sous l’épaulière').toBe(true);
      expect(poings.length > 0 && poings.every((i) => i > epaule), 'chaque poing sur l’épaulière').toBe(true);
      expect(dessus.map((t) => svg.indexOf(t) > epaule), 'l’arme et le bouclier sur l’épaulière').toEqual(dessus.map(() => true));
    });

    it.each(['rond', 'grand', 'pavois'])('un bouclier rangé au dos se peint derrière le corps, et nulle part sans lui : %s (#6425)', (id) => {
      const [vide, svg] = [[], [{ cle: { champ: 'apparence', id }, label: id, point: 'dos' } satisfies Element]].map((portees) => figurine({ ...humain([{ cle: { champ: 'tete', id: race('debout') }, label: 'Tête' }, ...portees]), deFace: true }, 'groupe'));
      const dos = (d: string) => d.slice(d.indexOf('data-piece="dos"'), d.indexOf('data-piece="buste"'));
      expect([dos(vide!).includes('rotate(-24 '), dos(svg!).includes('rotate(-24 '), svg!.includes('data-piece="bouclier"')]).toEqual([false, true, false]);
    });
    it.each(['rond', 'targe', 'grand', 'pavois'])('un bouclier porté se voit, peint d’une étoffe que la figurine définit : %s (#6425)', (id) => {
      const [vide, svg] = [[], [tenue(id, 'secondaire')]].map((portees) => figurine({ ...humain([{ cle: { champ: 'tete', id: race('debout') }, label: 'Tête' }, ...portees]), deFace: true }, 'groupe'));
      expect([vide, svg].map((d) => d!.includes('data-piece="bouclier"')), 'sans lui, puis avec lui').toEqual([false, true]);
      const definis = new Set([...(DEGRADES_DES_FIGURINES + svg).matchAll(/ id="([^"]+)"/g)].map(([, x]) => x));
      expect([...svg!.matchAll(/url\(#([^)]+)\)/g)].map(([, x]) => x).filter((x) => !definis.has(x))).toEqual([]);
    });

    it.each(ALLURES)('l’allure %s prend la peau de chaque partie au corps de sa race, sous les pièces de cette partie, à la place de sa peau unie', (allure) => {
      const svg = pion(raceAuCorps(allure, false), [porte('torse'), porte('jambes'), porte('dos')]);
      expect(avant(svg, PEAU.dos, T.dos, PEAU.jambes, T.jambes, PEAU.torse, T.torse), 'chaque partie : sa peau dessinée, puis ses pièces').toBe(true);
      expect(aLaPeau(svg), 'le tronc uni de l’allure cède au torse dessiné').toBeLessThan(aLaPeau(pion(race(allure))));
      if (allure !== 'os') expect(svg, 'les jambes unies de l’allure cèdent aux jambes dessinées').not.toContain(`fill="${assombrir(PEAU_DU_PION, allure === 'brute' ? 0.72 : 0.8)}"`);
    });

    const epee: Element = { cle: { champ: 'apparence', id: 'epee' }, label: 'Épée', point: 'main', mains: 1 };
    const hacheADeuxMains: Element = { cle: { champ: 'apparence', id: 'hache_naine', racine: 'hache' }, label: 'Hache', point: 'main', mains: 2 };
    const mainsGriffues = (svg: string) => poingsDe(svg).map(({ griffu }) => griffu);
    it.each(ALLURES.flatMap((allure) => [
      [allure, 'au repos', [], 2], [allure, 'à l’épée', [epee], 2], [allure, 'à la hache à deux mains', [hacheADeuxMains], 2],
    ] as const))('l’allure %s, %s, porte des griffes à chaque main sous un corps de race griffu, et sous lui seul', (allure, _, armes, mains) => {
      expect(mainsGriffues(pion(raceAuCorps(allure, true), [...armes])), 'griffu : chaque main griffue').toEqual(Array(mains).fill(true));
      expect(mainsGriffues(pion(raceAuCorps(allure, false), [...armes])), 'lisse : aucune griffe').toEqual(Array(mains).fill(false));
    });

    it.each(ALLURES.flatMap((allure) => [[allure, 1], [allure, 2]] as const))('l’allure %s, l’arme à %i main(s) passe devant la manche du bras qui la tient, sous son poing (#6492)', (allure, mains) => {
      const svg = pion(race(allure), [porte('manches-fixes'), { ...hacheADeuxMains, mains }]);
      const lame = svg.indexOf(LAME);
      expect(lame, 'la lame dessinée').toBeGreaterThan(0);
      expect(svg.lastIndexOf(`="${TEINTE_FIXE}"`) < lame, 'chaque manche sous la lame').toBe(true);
      expect(poingsDe(svg).filter(({ index }) => index > lame).length, 'le poing de chaque main qui la tient, sur elle').toBe(mains);
    });

    it('sans tenue de carrière, porte la tenue de sa race, sinon rien s’il va nu, sinon la tenue par défaut', () => {
      expect(pion('race-de-tenue-des-figures'), 'la tenue de sa race').toContain(T.deRace);
      expect(pion(race('voute')), 'nu, sans tenue de race : rien').not.toContain(T.parDefaut);
      expect(pion(race('voute', false)), 'vêtu, sans tenue de race : la tenue par défaut').toContain(T.parDefaut);
      expect(pion(race('voute', false), [porte('torse', { type: 'trapping', id: 'objet-des-figures', label: 'Objet' })]), 'une pièce d’objet n’est pas une tenue').toContain(T.parDefaut);
    });

    it('une tenue de carrière passe devant celle de sa race et la tenue par défaut', () => {
      const deCarriere = porte('torse', { type: 'tenue', id: 'tenue-des-figures', label: 'Tenue' });
      for (const id of ['race-de-tenue-des-figures', race('voute', false)]) {
        const svg = pion(id, [deCarriere]);
        expect(svg, id).toContain(T.torse);
        expect([svg.includes(T.deRace), svg.includes(T.parDefaut)], id).toEqual([false, false]);
      }
    });
  });

  describe('les pièces dessinées, chacune de sa ligne de garde-robe (#6455)', () => {
    const doc = (viewBox: string, d: string, fill = 'var(--vet1, #8a684d)') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}"><path d="${d}" data-temoin="${d}" fill="${fill}"/></svg>`;
    const fig = (d: string) => doc('-50 -130 100 150', d), tete = (d: string) => doc('-20 -30 40 60', d);
    const T = {
      dessous: 'M1,-40L2,-41', dessus: 'M3,-40L4,-41', jambes: 'M5,-10L6,-11', dos: 'M7,-50L8,-51', propre: 'M9,-40L10,-41',
      cape: 'M7,0L8,0', botte: 'M5,-3L6,-3', cimier: 'M0,-5L1,-6', plumet: 'M0,-10L1,-12', insigne: 'M-4,-46L-5,-47', crochet: 'M0,3L1,9', visage: 'M0,0L1,1', meche: 'M0,-8L2,-9',
    };
    const id = (nom: string) => `piece-${nom}-des-figures` as Id<'gardeRobe', 'piece'>;
    const ligne = (nom: string, champs: Omit<LigneDeGardeRobe<'piece'>, 'type' | 'id' | 'kind' | 'label' | 'categorie'>) =>
      ({ type: 'garde-robe', id: id(nom), kind: 'piece', label: nom, categorie: 'vetement', ...champs }) as LigneDeGardeRobe<'piece'>;
    poserLeDataset('gardeRobe', (livre) => [...livre,
      ligne('dessous', { rang: 10, dessins: { torse: fig(T.dessous) } }),
      ligne('dessus', { rang: 60, dessins: { torse: fig(T.dessus) } }),
      ligne('jambes', { rang: 5, dessins: { jambes: fig(T.jambes) } }),
      ligne('dos', { rang: 10, dessins: { dos: fig(T.dos) } }),
      ligne('cape', { rang: 10, dessins: { dos: fig(T.cape) } }),
      ligne('soleret', { rang: 10, dessins: { jambes: fig(T.botte) } }),
      ligne('cimier', { rang: 20, dessins: { tete: tete(T.cimier) }, sommet: -6, points: { cimier: { x: 2, y: -3 } } }),
      ligne('plumet', { rang: 30, pose: 'cimier' as const, dessins: { tete: tete(T.plumet) }, sommet: -20 }),
      ligne('manches', { rang: 40, couvreLeTorse: true, manches: 'vet2' }),
      ligne('couvre', { rang: 40, couvreLeTorse: true }),
      ligne('insigne', { rang: 70, dessins: { torse: fig(T.insigne) }, points: { embleme: { x: -4, y: -46 } }, tailleDeLEmbleme: 5.6 }),
      { type: 'garde-robe', id: 'tete-des-figures' as Id<'gardeRobe', 'tete'>, kind: 'tete', label: 'Tête de test', sommet: -20, svg: doc('-20 -30 40 40', T.visage) },
      { type: 'garde-robe', id: 'coiffure-des-figures' as Id<'gardeRobe', 'coiffure'>, kind: 'coiffure', label: 'Coiffure de test', sommet: -10, svg: tete(T.meche) },
      { type: 'garde-robe', id: 'variante-nue-des-figures' as Id<'gardeRobe', 'variante'>, kind: 'variante', label: 'Variante nue', piece: { id: id('dessus') } } as LigneDeGardeRobe<'variante'>,
      { type: 'garde-robe', id: 'variante-ferree-des-figures' as Id<'gardeRobe', 'variante'>, kind: 'variante', label: 'Variante ferrée', piece: { id: id('soleret') }, dessins: { jambes: fig(T.botte) }, cacheDuCorps: 'pieds' } as LigneDeGardeRobe<'variante'>,
      { type: 'garde-robe', id: 'variante-pilon-des-figures' as Id<'gardeRobe', 'variante'>, kind: 'variante', label: 'Variante au pilon', piece: { id: id('soleret') }, dessins: { jambes: fig(T.botte) }, cacheDuCorps: 'jambe-gauche' } as LigneDeGardeRobe<'variante'>,
      ligne('crochet', { rang: 90, emplacement: { id: 'main_libre' }, dessins: { main: fig(T.crochet) }, geste: 'bas', prise: 'moignon' }),
      ligne('gourdin', { rang: 90, emplacement: { id: 'main_libre' }, dessins: { main: fig(T.crochet) }, geste: 'bas', prise: 'poing' }),
      { type: 'garde-robe', id: 'variante-dessinee-des-figures' as Id<'gardeRobe', 'variante'>, kind: 'variante', label: 'Variante dessinée', piece: { id: id('dessus') }, dessins: { torse: fig(T.propre) } } as LigneDeGardeRobe<'variante'>,
    ]);
    poserLeDataset('raceAppearance', (livre) => [...livre, { type: 'raceAppearance', id: 'tete-des-figures', label: 'Race de test', gabarit: { id: 'moyen' } }]);
    const piece = (nom: string): Element => ({ cle: { champ: 'piece', id: id(nom) }, label: nom });
    const variante = (nom: string): Element => ({ cle: { champ: 'piece', id: `variante-${nom}-des-figures`, racine: id('dessus') }, label: nom });
    const epee: Element = { cle: { champ: 'apparence', id: 'epee' }, label: 'Épée', point: 'main', mains: 1 };
    const avant = (pion: string, ...traces: string[]) => traces.map((t) => pion.indexOf(t)).every((i, k, l) => i >= 0 && (k === 0 || l[k - 1]! < i));

    it('dessine chaque pièce dans sa partie, au repère de la figurine, de dessous à dessus selon son rang', () => {
      const pion = figurine(humain([piece('dessus'), piece('dessous'), piece('jambes'), piece('dos')]), 'groupe');
      expect(avant(pion, T.dos, T.jambes, T.dessous, T.dessus), 'le dos, les jambes, puis le torse de dessous à dessus').toBe(true);
    });

    it('montre une variante sans dessin par sa pièce, une variante dessinée par le sien', () => {
      expect(figurine(humain([variante('nue')]), 'groupe')).toContain(T.dessus);
      const dessinee = figurine(humain([variante('dessinee')]), 'groupe');
      expect(dessinee).toContain(T.propre);
      expect(dessinee).not.toContain(T.dessus);
    });

    it('une cape s’arrête à la même hauteur du sol sur des jambes courtes ou longues', () => {
      const bas = [0.5, 1, 1.4].map((legs) => {
        const porteur = { ...humain([piece('cape')], { facteurs: { sl: 1, st: 1, legs, arms: 1, head: 1 } }), deFace: true };
        const [, y] = poseDuTemoin(figurine(porteur, 'groupe'), T.cape)!.match(/-?[\d.]+/g)!.map(Number);
        return y! + teteDeLaFigurine(porteur, 'groupe')[1];
      });
      bas.forEach((y) => expect(Math.abs(y - bas[1]!), 'à une demi-unité près').toBeLessThan(0.5));
    });

    it('une chaussure de métal cache les pieds du corps, et elle seule', () => {
      const ferree: Element = { cle: { champ: 'piece', id: 'variante-ferree-des-figures', racine: id('soleret') }, label: 'ferrée' };
      expect([[ferree], [piece('soleret')]].map((p) => figurine(humain(p), 'groupe').includes('url(#f-sans-pieds)'))).toEqual([true, false]);
    });

    it('un pilon ôte la jambe gauche du corps sous le genou', () => {
      const pilon: Element = { cle: { champ: 'piece', id: 'variante-pilon-des-figures', racine: id('soleret') }, label: 'au pilon' };
      expect(figurine(humain([pilon]), 'groupe')).toContain('url(#f-sans-jambe-gauche)');
    });

    it('un crochet tient lieu de main, là où un objet au poing laisse les deux', () => {
      const mains = (nom: string) => { const svg = figurine({ ...humain([piece(nom)]), deFace: true }, 'groupe'); expect(svg).toContain(T.crochet); return poingsDe(svg).length; };
      expect([mains('crochet'), mains('gourdin')]).toEqual([1, 2]);
    });

    it('le socle grandit avec un porteur plus grand qu’un homme, et ne rétrécit pas sous un petit', () => {
      const socle = (sl: number) => /<g( transform="scale\([\d.]+\)")?><ellipse cx="7" cy="7"/.exec(figurine(humain([], { facteurs: { sl, st: 1, legs: 1, arms: 1, head: 1 } }), 'groupe'))?.[1];
      expect([socle(0.7), socle(1), socle(1.5)]).toEqual([undefined, undefined, ' transform="scale(1.5)"']);
    });

    it('dessine les pièces de la tête par-dessus la tête et ses coiffures', () => {
      const pion = figurine(humain([{ cle: { champ: 'tete', id: 'tete-des-figures' }, label: 'Tête' }, { cle: { champ: 'coiffure', id: 'coiffure-des-figures' }, label: 'Coiffure' }, piece('cimier')]), 'groupe');
      expect(avant(pion, T.visage, T.meche, T.cimier), 'la tête dessinée, ses coiffures, puis la pièce de tête').toBe(true);
    });

    it('pose le plumet au cimier qu’une pièce offre, et l’omet sans elle', () => {
      const coiffe = humain([piece('cimier'), piece('plumet')]);
      const pion = figurine(coiffe, 'groupe');
      const [x, y] = TROIS_QUARTS(2, -3);
      expect(pion).toMatch(new RegExp(`<g transform="translate\\(${+x.toFixed(3)},${y}\\)"><path d="[^"]*" data-temoin="${T.plumet}"`));
      expect(figurine({ ...coiffe, deFace: true }, 'groupe')).toContain('<g transform="translate(2,-3)">');
      expect(avant(pion, T.cimier, T.plumet)).toBe(true);
      const seul = humain([piece('plumet')]);
      expect(figurine(seul, 'groupe')).not.toContain(T.plumet);
      expect(hauteurDeLaFigurine(seul)).toBeCloseTo(-teteDeLaFigurine(seul, 'groupe')[1]);
      expect(hauteurDeLaFigurine(coiffe) - hauteurDeLaFigurine(seul), 'le sommet du plumet, posé au cimier').toBeCloseTo(23 * 0.94);
    });

    it('couvre le torse : les bras prennent l’étoffe, et non la peau', () => {
      const palette = { vet1: '#224466', peau: '#e0c0a0' };
      const enEtoffe = (svg: string) => svg.includes('fill="#224466"');
      expect([enEtoffe(figurine(humain([epee], { palette }), 'groupe')), enEtoffe(figurine(humain([piece('couvre'), epee], { palette }), 'groupe'))]).toEqual([false, true]);
    });

    it('peint les bras de l’emplacement de palette que nomment les manches de la pièce', () => {
      const pion = figurine(humain([piece('manches'), epee], { palette: { vet1: '#224466', vet2: '#663311' } }), 'groupe');
      expect([pion.includes('fill="#663311"'), pion.includes('fill="#224466"')]).toEqual([true, false]);
    });

    describe('l’emblème du porteur', () => {
      const trace = 'M1 2 L3 4';
      const embleme = 'embleme-des-figures' as Id<'gardeRobe', 'embleme'>;
      poserLeDataset('gardeRobe', (livre) => [...livre, { type: 'garde-robe', id: embleme, kind: 'embleme', label: 'Emblème de test', svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 8"><path d="${trace}"/></svg>` }]);

      it('se peint au point emblème de la pièce qui l’offre, et sur son bouclier', () => {
        const rondache: Element = { cle: { champ: 'apparence', id: 'rond' }, label: 'Rondache', point: 'secondaire' };
        const pretre = figurine(humain([piece('insigne'), rondache], { embleme: { id: embleme } }), 'groupe');
        const [x, y] = (poseDuTemoin(pretre, T.insigne)!.match(/-?[\d.]+/g) ?? []).map(Number);
        const [, ex, ey] = /<svg x="(-?[\d.]+)" y="(-?[\d.]+)" width="5.6" height="5.6"[^>]*viewBox="0 0 8 8"/.exec(pretre) ?? [];
        expect(+ex! + 2.8).toBeCloseTo(x!, 1);
        expect(+ey! + 2.8).toBeCloseTo(y!, 1);
        expect(avant(pretre, T.insigne, trace)).toBe(true);
        expect(pretre.split(trace)).toHaveLength(3);
      });
    });
  });
});

describe('les traits et la pose d’un porteur', () => {
  const epee: Element = { cle: { champ: 'apparence', id: 'epee' }, label: 'Épée', point: 'main', mains: 1 };
  const dague: Element = { cle: { champ: 'apparence', id: 'dague' }, label: 'Dague', point: 'secondaire', mains: 1 };
  const gens = (id: string, portees: Element[] = [], autres: { deFace?: boolean } = {}, espece = 'humain') =>
    ({ ...humain([{ cle: { champ: 'tete', id: espece }, label: 'Tête' }, ...portees], { palette: { cheveux: '#3a2a1a' } }), id: id as CombattantProjete['id'], ...autres });
  const IDS = Array.from({ length: 24 }, (_, i) => `porteur-${i}`);

  it('un porteur garde ses traits d’un dessin à l’autre, et tous ne se ressemblent pas', () => {
    const dessins = IDS.map((id) => figurine(gens(id, [epee]), 'groupe'));
    expect(IDS.map((id) => figurine(gens(id, [epee]), 'groupe'))).toEqual(dessins);
    expect(new Set(dessins).size).toBeGreaterThan(IDS.length * 0.8);
  });

  it('campé de face, chacun se tient d’aplomb : la tête à l’axe de son corps et droite, les épaules à la même hauteur', () => {
    for (const id of IDS) {
      expect(teteDeLaFigurine(gens(id, [epee], { deFace: true }), 'groupe')[0], id).toBe(0);
      const svg = figurine(gens(id, [], { deFace: true }), 'groupe');
      expect(svg, id).toMatch(/<g transform="translate\(0,-?[\d.]+\) rotate\(0\) scale/);
      const f = deFace({ ecart: 3, libre: 1 }, { hanche: -36, epaule: -52.5, largeur: 11.9 });
      for (const y of [-36, -44, -52.5]) expect([f(0, y)[0], f(-10, y)[0] + f(10, y)[0], f(-10, y)[1] - f(10, y)[1]].map((v) => +v.toFixed(6) + 0)).toEqual([0, 0, 0]);
    }
  });

  it.each(['hache', 'marteau_guerre', 'massue'])('campé de face, nul ne lève à bout de bras la tête d’une arme lourde : %s contre l’épaule, pendue, ou au sol sous les deux mains', (id) => {
    const tenues = IDS.map((porteur) => {
      const svg = figurine(gens(porteur, [{ cle: { champ: 'apparence', id }, label: id, point: 'main', mains: 1 }], { deFace: true }), 'groupe');
      const mains = poingsDe(svg), { x, pente } = armePortee(svg, dessinDArme({ id }, { mains: 1 }));
      expect(pente < 10 || pente > 120, `${porteur} : ${pente}`).toBe(true);
      return pente === 180 && mains.every((m) => Math.abs(m.x - x) < 3) ? 'plantee' : pente > 120 ? 'pendue' : 'epaulee';
    });
    expect(new Set(tenues)).toEqual(new Set(['plantee', 'pendue', 'epaulee']));
  });

  it('campé de face, une arme ne passe jamais sous le sol', () => {
    for (const id of IDS) {
      const arme = armePortee(figurine(gens(id, [epee], { deFace: true }), 'groupe'), dessinDArme({ id: 'epee' }));
      const bout = arme.y - Math.cos((arme.pente * Math.PI) / 180) * dessinDeLArme({ id: 'epee' })!.longueur * arme.echelle;
      expect(bout, id).toBeLessThan(6.5);
    }
  });

  it.each(['grande_hache', 'marteau_guerre', 'epee', 'zweihander', 'arbalete', 'arquebuse', 'demi_lance', 'hallebarde', 'baton'])(
    'campé de face, tient des deux poings l’arme à deux mains %s, le pied d’une hampe au sol', (id) => {
      const svg = figurine(gens('porteur', [{ cle: { champ: 'apparence', id }, label: id, point: 'main', mains: 2 }], { deFace: true }), 'groupe');
      const { x, y, pente, echelle } = armePortee(svg, dessinDArme({ id }, { mains: 2 })), r = (pente * Math.PI) / 180;
      const poings = poingsDe(svg);
      expect(poings).toHaveLength(2);
      for (const p of poings) expect((p.x - x) * Math.cos(r) + (p.y - y) * Math.sin(r), 'sur l’axe de l’arme').toBeCloseTo(0, 1);
      expect(Math.hypot(poings[0].x - poings[1].x, poings[0].y - poings[1].y)).toBeGreaterThan(5.5);
      /** Le bas de la garde d'une épée, depuis sa poignée ; un poing en couvre 3,6 au-dessus de son centre. */
      const garde = id === 'epee' ? 4 : id === 'zweihander' ? 11 : undefined;
      if (garde !== undefined) for (const p of poings) expect(((p.x - x) * Math.sin(r) - (p.y - y) * Math.cos(r)) / echelle, 'sous la garde').toBeLessThan(garde - 3);
      if (id === 'demi_lance' || id === 'hallebarde' || id === 'baton') {
        const leve = +(/data-piece="arme-droite"[^>]*><g transform="translate\(0,(-?[\d.]+)\)"/.exec(svg)?.[1] ?? 0);
        expect(y + leve + 40 * echelle * Math.cos(r)).toBeCloseTo(0, 0);
      }
    });

  it.each([['epee', 1], ['epee', 2], ['dague', 1], ['masse', 1], ['arc', 1], ['arbalete', 1], ['arbalete', 2], ['zweihander', 2], ['grande_hache', 2], ['hallebarde', 1], ['hallebarde', 2]] as const)('campé de face, chaque main serrée sur l’arme %s à %i main(s) la tient en travers de son avant-bras, son poignet du côté du coude, son pouce en haut', (id, mains) => {
    for (const espece of ['humain', 'orc', 'skaven']) for (const porteur of IDS.slice(0, 12)) {
      const svg = figurine(gens(porteur, [{ cle: { champ: 'apparence', id }, label: id, point: 'main', mains }], { deFace: true }, espece), 'groupe');
      const pivot = (piece: string) => (/data-pivot="(-?[\d.]+),(-?[\d.]+)"/.exec(svg.slice(svg.indexOf(`data-piece="${piece}"`)))!).slice(1).map(Number);
      for (const cote of poingsDe(svg).filter(({ ferme }) => ferme).length === 2 ? ['gauche', 'droite'] : ['droite']) {
        const [coude, main] = [pivot(`avant-bras-${cote}`), pivot(`main-${cote}`)];
        const dessin = svg.slice(svg.indexOf(`data-piece="main-${cote}"`)), ou = `${espece} ${porteur}, main ${cote}`;
        const [, pente, sx] = /rotate\((-?[\d.]+)\) scale\((-?[\d.]+),/.exec(dessin)!.map(Number);
        const [, ax, ay, bx, by] = /<path d="M(-?[\d.]+),(-?[\d.]+)Q-2\.6,-3\.[48][^"]*?(-?[\d.]+),(-?[\d.]+)Z"/.exec(dessin)!.map(Number);
        const r = (pente * Math.PI) / 180, [x, y] = [((ax + bx) / 2) * Math.sign(sx), (ay + by) / 2];
        const [vx, vy, cx, cy] = [x * Math.cos(r) - y * Math.sin(r), x * Math.sin(r) + y * Math.cos(r), coude[0] - main[0], coude[1] - main[1]];
        expect((vx * cx + vy * cy) / (Math.hypot(vx, vy) * Math.hypot(cx, cy)), ou).toBeGreaterThan(0.98);
        /** L'angle entre l'avant-bras et ce que serre la main, du côté du pouce. */
        const angle = (Math.acos((-cx * Math.sin(r) + cy * Math.cos(r)) / Math.hypot(cx, cy)) * 180) / Math.PI;
        expect(angle, ou).toBeGreaterThan(44);
        expect(angle, ou).toBeLessThan(122);
      }
    }
  });

  it('campé de face, une main vide a le pouce du côté du corps', () => {
    for (const porteur of IDS) {
      const svg = figurine(gens(porteur, [], { deFace: true }), 'groupe');
      for (const [cote, sens] of [['gauche', 1], ['droite', -1]] as const) {
        const [, axe, , sy] = /rotate\((-?[\d.]+)\) scale\((-?[\d.]+),(-?[\d.]+)\)/.exec(svg.slice(svg.indexOf(`data-piece="main-${cote}"`)))!.map(Number);
        const r = (axe * Math.PI) / 180;
        /** Le pouce est au-dessus de la main dans son repère : où il va à l'écran, et combien il monte. */
        const [x, y] = [Math.sign(sy) * Math.sin(r), -Math.sign(sy) * Math.cos(r)];
        expect(x * sens - y, `${porteur}, main ${cote}`).toBeGreaterThan(0);
      }
    }
  });

  it('un objet dans chaque main, la droite lâchant le sien pour une arme', () => {
    const objet = (id: string): Element => ({ cle: { champ: 'piece', id }, label: id });
    const trace = (id: string) => /<path d="([^"]+)"/.exec(gardeRobe.flatMap((l) => (l.kind === 'piece' && l.id === id && l.dessins?.main ? [l.dessins.main] : []))[0])![1];
    const tient = (portees: Element[], face: boolean) => ['sebile-en-main', 'bequille'].map((id) => figurine(gens('mendiant', [objet('sebile-en-main'), objet('bequille'), ...portees], { deFace: face }), 'groupe').includes(`d="${trace(id)}"`));
    for (const face of [true, false]) expect([tient([], face), tient([epee], face)]).toEqual([[true, true], [true, false]]);
  });

  it('campé de face, chaque pièce nomme celle qui la porte et le point où elle tourne ; un pion n’en a aucune', () => {
    const svg = figurine(gens('porteur', [epee], { deFace: true }), 'groupe');
    const pieces = new Map([...svg.matchAll(/data-piece="([^"]+)"(?: data-parent="([^"]+)")? data-pivot="(-?[\d.]+),(-?[\d.]+)"/g)].map(([, nom, parent, x, y]) => [nom, { parent, x: +x, y: +y }]));
    expect([...pieces.keys()].sort()).toEqual(['arme-droite', 'avant-bras-droite', 'avant-bras-gauche', 'bras-droite', 'bras-gauche', 'buste', 'jambe-droite', 'jambe-gauche', 'main-droite', 'main-gauche', 'tete']);
    for (const { parent } of pieces.values()) expect(parent === undefined || pieces.has(parent)).toBe(true);
    const [arme, main, coude, epaule] = ['arme-droite', 'main-droite', 'avant-bras-droite', 'bras-droite'].map((nom) => pieces.get(nom)!);
    expect([arme.x, arme.y]).toEqual([main.x, main.y]);
    expect(coude.x).toBeGreaterThan(epaule.x);
    expect(coude.y).toBeGreaterThan(epaule.y);
    expect(figurine(gens('porteur', [epee]), 'groupe')).not.toContain('data-piece');
  });

  it('un marteau à une main est plus court qu’un marteau à deux mains', () => {
    const [une, deux] = ([1, 2] as const).map((mains) => dessinDArme({ id: 'marteau_guerre' }, { mains }));
    const haut = (svg: string) => Math.min(...[...svg.matchAll(/V(-[\d.]+)/g)].map((m) => +m[1]));
    expect(haut(une)).toBeGreaterThan(haut(deux));
  });

  it('ne tient une arme en seconde main que s’il en porte une', () => {
    const dessin = dessinDArme({ id: 'dague' });
    expect([[epee], [epee, dague]].map((portees) => figurine(gens('porteur', portees, { deFace: true }), 'groupe').includes(dessin))).toEqual([false, true]);
  });
});

describe('la figurine d’un véhicule entier (MyEdO/game#6491)', () => {
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-180 -400 360 440"><path class="caisse-temoin" d="M0,0"/></svg>';
  const vehicule = (miroir: boolean): Apparence & Pick<CombattantProjete, 'vue'> => ({ portee: null, forme: null, vue: { svg, miroir, sommet: -150 } });

  it('montre son dessin au cap dans le cadre de son empreinte, retourné s’il le demande, haut jusqu’à son sommet', () => {
    expect(figurine(vehicule(false), 'groupe')).toContain(imbriquee(svg, -180, -400, 360, 440));
    expect(figurine(vehicule(false), 'groupe')).toContain('scale(1,1)');
    expect(figurine(vehicule(true), 'ennemis')).toContain('scale(-1,1)');
    expect(hauteurDeLaFigurine(vehicule(false))).toBe(150);
    expect(teteDeLaFigurine(vehicule(false), 'groupe')).toEqual([0, -150]);
  });

  it('se cadre en buste de son sommet au bas de son cadre', () => {
    expect(buste(vehicule(false), 'groupe')).toMatch(/viewBox="-180 -150 360 190"[^>]*>.*caisse-temoin/);
  });
});
