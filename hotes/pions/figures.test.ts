import { describe, expect, it } from 'vitest';
import { teteDessineePortee, type CombattantProjete } from '../../src/hote/projection';
import { poserLeDataset } from '../../src/data/datasetDeTest.testkit';
import type { Id } from '../../src/data/schemas/grammaire/ref';
import { buste, figurine, hauteurDeLaFigurine, teteDeLaFigurine } from './figures';
import { catalogueDuProcessus } from '../../src/data/catalogueDuProcessus';
import { collectionDuCatalogue } from '../../src/data/schemas/catalogue/catalogue';
import { dessinDeLaCoiffure, dessinDeLaTete, dessinDuCorps, gardeRobe, type LigneDeGardeRobe } from '../../src/noyau/index';

type Apparence = Pick<CombattantProjete, 'portee' | 'forme'>;
type Portee = NonNullable<Apparence['portee']>;
type Element = Portee['portees'][number];

/** Le contenu d'un document SVG, sans sa balise ouvrante. */
const corpsDuDessin = (svg: string) => svg.slice(svg.indexOf('>') + 1);
/** Le document `svg` tel que la figurine l'imbrique dans la boîte de coin (`x`, `y`). */
const imbriquee = (svg: string, x: number, y: number, l: number, h: number) => svg.replace(/^<svg\b/, `<svg x="${x}" y="${y}" width="${l}" height="${h}"`);

const humain = (portees: Element[], autres: Partial<Portee> = {}): Apparence => ({
  portee: { portees, rapport: [], sex: 'M', facteurs: { sl: 1, st: 1, legs: 1, arms: 1, head: 1 }, ...autres },
  forme: { echelle: 1 },
});

describe('figurines depuis l’apparence de l’hôte', () => {
  it('dessine la forme de l’objet et place une arme à deux mains entre ses deux poings', () => {
    const hache = (mains: 1 | 2): Element => ({
      cle: { champ: 'apparence', id: 'hache_naine', racine: 'hache' }, label: 'Épée', point: 'main', mains,
    });
    const uneMain = figurine(humain([hache(1)]), 'heros');
    const deuxMains = figurine(humain([hache(2)]), 'heros');
    expect(uneMain).toContain('M17.6,-67C25,-72.4');
    expect(deuxMains).toContain('M17.6,-67C25,-72.4');
    expect(uneMain).toContain('translate(6.5,-20.0) rotate(-0.8,12.5,-30)');
    expect(deuxMains).toContain('translate(-4.5,-7.0) rotate(13.2,12.5,-30)');
  });

  it.each([
    ['fleau_armes', 'M17,-52Q23,-60 27,-51'],
    ['masse', 'M11.6,-24L15.6,-23L24.6,-55'],
    ['demi_lance', 'M19.2,-83.4L15.6,-88.4'],
    ['couteau', 'M13.4,-38.4L15.8,-37.6'],
    ['arbalete_poing', 'translate(8,-36.6) scale(.7) translate(-8,36.6)'],
  ])('dessine la forme %s portée en main', (id, trace) => {
    const tenue: Element = { cle: { champ: 'apparence', id }, label: 'Objet', point: 'main', mains: 1 };
    expect(figurine(humain([tenue]), 'heros')).toContain(trace);
    expect(figurine(humain([]), 'heros')).not.toContain(trace);
  });

  it('dessine chaque corps du plan de bestiaire de sa propre ligne de garde-robe, sans en nommer aucun (#6433)', () => {
    const corps = collectionDuCatalogue('planDeBestiaire', catalogueDuProcessus()).flatMap((e) => (e.corps ? [e.corps.id] : []));
    expect(corps.length, 'le plan porte des corps').toBeGreaterThan(0);
    for (const id of corps) {
      const { svg } = dessinDuCorps({ id });
      expect(figurine({ portee: null, forme: { echelle: 1, corps: { id } } }, 'heros'), id).toContain(svg.slice(svg.indexOf('>') + 1));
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
      const pion = figurine(creature, 'ennemi');
      expect(pion).toContain(`<svg x="-50" y="-130" width="100" height="150" xmlns="http://www.w3.org/2000/svg" viewBox="-50 -130 100 150"><path d="${trace}"`);
      expect(pion).toContain('--fourrure:#446655;--fourrure-ombre:#30473c');
      expect(pion).toContain('scale(-1,1) scale(1.2)');
    });

    it('cadre son buste et place sa tête depuis son point de tête', () => {
      expect(buste(creature, 'heros')).toContain(trace);
      expect(teteDeLaFigurine(creature, 'heros')).toEqual([12, -24]);
      expect(teteDeLaFigurine(creature, 'ennemi')).toEqual([-12, -24]);
    });

    it('s’élève jusqu’au sommet de son dessin, à son échelle', () => {
      expect(hauteurDeLaFigurine(creature)).toBeCloseTo(84);
    });
  });

  describe('les races, de leur ligne de donnée (#6432)', () => {
    const tete = (id: string): Element => ({ cle: { champ: 'tete', id }, label: 'Tête' });
    const coiffure = (id: string): Element => ({ cle: { champ: 'coiffure', id }, label: 'Coiffure' });
    const dessinDe = (id: string) => corpsDuDessin(dessinDeLaCoiffure({ id }).svg!);

    it('dessine chaque tête de la garde-robe de sa propre ligne, sans en nommer aucune', () => {
      const tetes = gardeRobe.filter((e) => e.kind === 'tete');
      expect(tetes.length, 'la garde-robe porte des têtes').toBeGreaterThan(0);
      for (const { id } of tetes) expect(figurine(humain([tete(id)]), 'heros'), id).toContain(corpsDuDessin(dessinDeLaTete({ id }).svg));
    });

    it('coiffe chaque sexe de la coiffure de sa race, et de celle de sa tenue', () => {
      const barbe = dessinDe('barbe-longue');
      const nain = figurine(humain([tete('nain'), coiffure('crete')]), 'heros');
      expect(nain).toContain(barbe);
      expect(nain).toContain(dessinDe('crete'));
      expect(figurine(humain([tete('nain'), coiffure('crete')], { sex: 'F' }), 'heros')).not.toContain(barbe);
      expect(figurine(humain([tete('humain')]), 'heros')).not.toContain(barbe);
    });

    it('une coiffure rase ôte la couleur des cheveux de la tête, et d’elle seule', () => {
      const palette = { cheveux: '#aa5511' };
      const rasee = '<g style="--cheveux:initial;--cheveux-ombre:initial">';
      const tueur = figurine(humain([tete('humain'), coiffure('crete')], { palette }), 'heros');
      expect(tueur).toContain(`${rasee}${imbriquee(dessinDeLaTete({ id: 'humain' }).svg, -20, -30, 40, 40)}</g>`);
      expect(tueur).toContain('--cheveux:#aa5511');
      expect(figurine(humain([tete('humain'), coiffure('cheveux-longs')], { palette }), 'heros')).not.toContain(rasee);
    });

    it('s’élève jusqu’au plus haut de sa tête et de ses coiffures dessinées, ou de sa coiffe, et cadre son buste dessus', () => {
      const coiffures = gardeRobe.filter((e) => e.kind === 'coiffure' && e.svg !== undefined);
      for (const { id } of gardeRobe.filter((e) => e.kind === 'tete')) {
        for (const c of [undefined, ...coiffures]) {
          const pion = humain([tete(id), ...(c ? [coiffure(c.id)] : [])]);
          const portee = teteDessineePortee(pion.portee)!;
          const sommet = Math.min(portee.sommet, ...portee.coiffures.flatMap(({ sommet: s }) => (s === undefined ? [] : [s])));
          expect(hauteurDeLaFigurine(pion), `${id} ${c?.id ?? 'nue'}`).toBeCloseTo(-(teteDeLaFigurine(pion, 'heros')[1] + sommet));
          expect(Number(/viewBox="[-\d.]+ ([-\d.]+)/.exec(buste(pion, 'heros'))![1]), `${id} ${c?.id ?? 'nue'}`).toBeLessThan(-hauteurDeLaFigurine(pion));
        }
      }
      const nue = humain([tete('humain')]);
      const coiffee = humain([tete('humain'), { cle: { champ: 'piece', id: 'chapeau-pointu' }, point: 'tete', label: 'Coiffe' }]);
      expect(hauteurDeLaFigurine(coiffee), 'la coiffe monte plus haut que la tête nue').toBeGreaterThan(hauteurDeLaFigurine(nue));
    });

    it('prend l’allure de sa race', () => {
      const os = 'M-9,-54.4H9';
      expect(figurine(humain([tete('squelette')]), 'heros')).toContain(os);
      expect(figurine(humain([tete('humain')]), 'heros')).not.toContain(os);
    });

    it('pose le haut du corps sur ses jambes, la tête à sa taille, le tout à sa stature', () => {
      const facteurs = { sl: 0.5, st: 1, legs: 0.5, arms: 1, head: 2 };
      const petit = humain([tete('humain')], { facteurs });
      expect(teteDeLaFigurine(petit, 'heros')).toEqual([0, (-62 + 18) * 0.5]);
      expect(hauteurDeLaFigurine(petit)).toBeCloseTo((-dessinDeLaTete({ id: 'humain' }).sommet * 2 + 44) * 0.5);
      const pion = figurine(petit, 'heros');
      expect(pion).toContain('scale(0.5)');
      expect(pion).toContain('<g transform="scale(1,0.5)">');
      expect(pion).toContain('<g transform="translate(0,-44) scale(2)">');
    });

    it('allonge les bras depuis l’épaule, le poing au bout sans se déformer, l’arme suivant le poing à sa taille', () => {
      const epee: Element = { cle: { champ: 'apparence', id: 'epee' }, label: 'Épée', point: 'main', mains: 1 };
      const bras = (arms: number) => ({ facteurs: { sl: 1, st: 1, legs: 1, arms, head: 1 } });
      const long = figurine(humain([epee], bras(2)), 'heros');
      expect(long).toContain('cx="27.5" cy="-47.5" r="2.5"');
      expect(long).toContain('<g transform="translate(14.0,-12.5) rotate(-5.0,13.5,-35)"><path d="M13.2,-38.6L16,-37.6');
      expect(figurine(humain([epee]), 'heros')).toContain('cx="19" cy="-50" r="2.5"');
      const auRepos = figurine(humain([], bras(2)), 'heros');
      expect(auRepos, 'le bras au repos, allongé depuis l’épaule').toContain('<g transform="translate(10.5,-52.5) scale(1,2) translate(-10.5,52.5)"><path d="M9.6,-54.6C15,-52.6 17,-45 15.8,-37L11.6,-37C11.6,-43 10.6,-48.6 8,-51Z" fill="#d6b596" stroke="#15100c" stroke-width=".8" stroke-linejoin="round"/></g>');
      expect(auRepos, 'son poing, rond, au bout du bras allongé').toContain('<circle cx="13.6" cy="-17.5" r="2.4"');
    });

    it('tient la hallebarde du troll à sa taille, la hampe à la hauteur que lui donnent des bras sans allonge', () => {
      const hallebarde: Element = { cle: { champ: 'apparence', id: 'hallebarde' }, label: 'Hallebarde', point: 'main', mains: 2 };
      const troll = (arms: number) => figurine(humain([{ cle: { champ: 'tete', id: 'troll' }, label: 'Tête' }, hallebarde], { facteurs: { sl: 1.45, st: 1.55, legs: 0.7, arms, head: 1 } }), 'heros');
      const pose = /<g transform="translate\([-\d.]+,([-\d.]+)\) rotate\(([-\d.]+),13.9,-37\)">(<[^>]*>)/;
      const [, dy, pente, trace] = pose.exec(troll(1.6)) ?? [];
      expect(trace, 'l’arme dessinée sans mise à l’échelle').toContain('d="M9.6,1L19.4,-86"');
      expect([dy, pente], 'la hampe à la hauteur qu’elle a au bout de bras sans allonge').toEqual(pose.exec(troll(1))!.slice(1, 3));
    });
  });

  describe('toute allure porte ses pièces, à son squelette (#6464)', () => {
    const ALLURES = ['debout', 'voute', 'brute', 'os'] as const;
    const doc = (d: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-50 -130 100 150"><path d="${d}" fill="var(--vet1, #8a684d)"/></svg>`;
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
    const corpsAuxFlancs = (nom: string, flancs: typeof CORPS_LARGE | typeof CORPS_VOUTE) =>
      ({ type: 'garde-robe', id: `corps-${nom}-des-figures` as Id<'gardeRobe', 'corps-de-race'>, kind: 'corps-de-race', label: 'Corps de test', dessins: { torse: doc(PEAU.torse) }, flancs }) as LigneDeGardeRobe<'corps-de-race'>;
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
      corpsDeRace(true), corpsDeRace(false), corpsAuxFlancs('large', CORPS_LARGE), corpsAuxFlancs('voute', CORPS_VOUTE),
      tete('race-large-des-figures'), tete('race-voutee-au-corps-des-figures'),
      { type: 'garde-robe', id: 'embleme-des-figures', kind: 'embleme', label: 'Emblème de test', svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><path d="M0 0"/></svg>' },
      { ...lignePiece('torse', 'torse'), id: piece('coupee'), allures: {
        voute: { dessins: { torse: doc(COUPE.voute) } },
        brute: { dessins: { torse: doc(COUPE.brute), jambes: doc(COUPE.bruteJambes) }, points: { embleme: { x: 2, y: -40 } }, tailleDeLEmbleme: 6 },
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
      { type: 'raceAppearance', id: 'race-large-des-figures', label: 'Race large de test', gabarit: { id: 'moyen' }, allure: 'brute', nu: true, corps: { id: corpsAuxFlancs('large', CORPS_LARGE).id } },
      { type: 'raceAppearance', id: 'race-voutee-au-corps-des-figures', label: 'Race voûtée de test', gabarit: { id: 'moyen' }, allure: 'voute', nu: true, corps: { id: corpsAuxFlancs('voute', CORPS_VOUTE).id } },
    ]);
    const porte = (nom: string, par?: Element['par']): Element => ({ cle: { champ: 'piece', id: piece(nom) }, label: nom, ...(par ? { par } : {}) });
    const pion = (id: string, portees: Element[] = []) => figurine(humain([{ cle: { champ: 'tete', id }, label: 'Tête' }, ...portees], { palette: { peau: '#a0c8f0' } }), 'heros');
    const avant = (svg: string, ...traces: string[]) => traces.map((t) => svg.indexOf(t)).every((i, k, l) => i >= 0 && (k === 0 || l[k - 1]! < i));

    it.each(ALLURES)('l’allure %s dessine le dos, les jambes, puis le torse, chacun de ses pièces', (allure) => {
      const svg = pion(race(allure), [porte('torse'), porte('jambes'), porte('dos')]);
      expect(avant(svg, T.dos, T.jambes, T.torse), 'le dos, les jambes, puis le torse').toBe(true);
    });

    const TRONC = { debout: 'M-10,-55C-12.6,-48', voute: 'M-11,-27C-15.6,-37', brute: 'M-17,-53C-21,-45', os: 'M0,-55V-35' } as const;
    const JAMBES_UNIES = { debout: 'M-8.4,-36L-9.6,-9', voute: 'M-9,-26L-11,-3', brute: 'M-11.6,-30L-13,-3', os: 'M-4,-32L-5,-16' } as const;
    const echappe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

    it.each(ALLURES)('l’allure %s va nue en peau unie, sans étoffe ni métal, le tronc peint de sa peau', (allure) => {
      const nu = pion(race(allure));
      expect([nu.includes('url(#f-'), nu.includes('var(--vet')], 'ni métal ni étoffe').toEqual([false, false]);
      expect(nu, 'le tronc peint de la peau').toMatch(new RegExp(`d="${echappe(TRONC[allure])}[^"]*" (fill|stroke)="#a0c8f0"`));
    });

    /** La pose `matrix(sx 0 0 sy tx ty)` qui précède la première trace `trace` de `svg` que suit `suite`, l'identité sans
     *  elle, appliquée à (`x`, `y`). */
    const poseDe = (svg: string, trace: string, suite = '') => {
      const [, sx = '1', sy = '1', tx = '0', ty = '0'] = new RegExp(`(?:<g transform="matrix\\((-?[\\d.]+) 0 0 (-?[\\d.]+) (-?[\\d.]+) (-?[\\d.]+)\\)">)?(?:<svg [^>]*>)?<path d="${echappe(trace)}${suite}`).exec(svg) ?? [];
      return (x: number, y: number) => [+(+sx * x + +tx).toFixed(1), +(+sy * y + +ty).toFixed(1)];
    };

    it.each([
      ['debout', [10.5, -52.5], -36], ['voute', [10, -48], -26], ['brute', [15, -51], -30], ['os', [9, -54], -32],
    ] as const)('l’allure %s pose la coupe debout du torse et des jambes de ses flancs à son épaule, sa hanche et son pied, et le bras armé à son épaule (#6485)', (allure, [ex, ey], hanche) => {
      const hache: Element = { cle: { champ: 'apparence', id: 'hache_naine', racine: 'hache' }, label: 'Hache', point: 'main', mains: 1 };
      const svg = pion(race(allure), [porte('torse'), porte('jambes'), hache]);
      const { torse, jambes } = FLANCS[allure], etalon = FLANCS.debout;
      const auTorse = poseDe(svg, T.torse);
      expect([...auTorse(etalon.torse.min, -52.5), ...auTorse(etalon.torse.max, -36)], 'les flancs, l’épaule et la hanche de l’étalon, sur ceux de l’allure').toEqual([torse.min, ey, torse.max, hanche]);
      const [, dy = '0', bx, by] = /(?:<g transform="translate\(0,(-?[\d.]+)\)">)?<path d="M(-?[\d.]+),(-?[\d.]+)L[^"]*" stroke="#15100c" stroke-width="6"/.exec(svg) ?? [];
      expect([+bx!, +(+by! + +dy).toFixed(1)], 'le bras gauche part de son épaule').toEqual([-ex, ey]);
      const auxJambes = poseDe(svg, T.jambes);
      expect([...auxJambes(etalon.jambes.min, -36), ...auxJambes(etalon.jambes.max, 0)], 'des flancs de ses jambes, de sa hanche à son pied').toEqual([jambes.min, hanche, jambes.max, 0]);
    });

    const coupee: Element = { cle: { champ: 'piece', id: piece('coupee') }, label: 'Pièce coupée' };

    it('une race voûtée au corps dessiné porte la coupe voûtée de sa pièce, ajustée de ses flancs à ceux de son corps (#6485)', () => {
      const svg = pion('race-voutee-au-corps-des-figures', [coupee]);
      expect([svg.includes(COUPE.voute), svg.includes(T.torse)], 'la coupe voûtée, pas la coupe debout').toEqual([true, false]);
      const pose = poseDe(svg, COUPE.voute);
      expect([...pose(FLANCS.voute.torse.min, -48), ...pose(FLANCS.voute.torse.max, -26)]).toEqual([CORPS_VOUTE.torse.min, -48, CORPS_VOUTE.torse.max, -26]);
    });

    it('une brute au corps dessiné porte la coupe debout d’une pièce sans coupe brute, posée à son squelette et à ses flancs (#6485)', () => {
      const svg = pion('race-large-des-figures', [porte('torse'), porte('jambes')]);
      const torse = poseDe(svg, T.torse), jambes = poseDe(svg, T.jambes);
      expect([...torse(FLANCS.debout.torse.min, -52.5), ...torse(FLANCS.debout.torse.max, -36)], 'au torse : flancs, épaule et hanche').toEqual([CORPS_LARGE.torse.min, -51, CORPS_LARGE.torse.max, -30]);
      expect([...jambes(FLANCS.debout.jambes.min, -36), ...jambes(FLANCS.debout.jambes.max, 0)], 'aux jambes : flancs, hanche et pied').toEqual([CORPS_LARGE.jambes.min, -30, CORPS_LARGE.jambes.max, 0]);
    });

    it('une coupe brute s’élargit aux flancs d’un corps plus large que la peau unie de son allure, sans changer de hauteur (#6485)', () => {
      const svg = pion('race-large-des-figures', [coupee]);
      const torse = poseDe(svg, COUPE.brute), jambes = poseDe(svg, COUPE.bruteJambes);
      expect([...torse(FLANCS.brute.torse.min, -51), ...torse(FLANCS.brute.torse.max, -30)]).toEqual([CORPS_LARGE.torse.min, -51, CORPS_LARGE.torse.max, -30]);
      expect([...jambes(FLANCS.brute.jambes.min, -30), ...jambes(FLANCS.brute.jambes.max, 0)]).toEqual([CORPS_LARGE.jambes.min, -30, CORPS_LARGE.jambes.max, 0]);
    });

    it('le point emblème d’une coupe d’allure suit la pose de son dessin, l’emblème à sa taille (#6485)', () => {
      const svg = figurine(humain([{ cle: { champ: 'tete', id: 'race-large-des-figures' }, label: 'Tête' }, coupee], { embleme: { id: 'embleme-des-figures' as Id<'gardeRobe', 'embleme'> } }), 'heros');
      const [x, y] = poseDe(svg, COUPE.brute)(2, -40);
      const [, ex, ey] = /<svg x="(-?[\d.]+)" y="(-?[\d.]+)" width="6" height="6"[^>]*viewBox="0 0 10 10"/.exec(svg) ?? [];
      expect(+ex! + 3).toBeCloseTo(x!, 1);
      expect(+ey! + 3).toBeCloseTo(y!, 1);
    });

    it('une arme rangée au dos d’une brute s’accroche au dos de son corps, à la taille qu’elle a sur l’étalon (#6485)', () => {
      const auDos: Element = { cle: { champ: 'apparence', id: 'epee' }, label: 'Épée', point: 'dos' };
      const RANGEE = '<g transform="translate(-18,-4) scale(.8)">';
      expect(pion(race('debout'), [auDos])).toContain(RANGEE);
      const [ex, hx] = [SQUELETTE.debout.epaule, SQUELETTE.debout.hanche], [eb, hb] = [SQUELETTE.brute.epaule, SQUELETTE.brute.hanche];
      const [a0, b0, ay] = [FLANCS.debout.torse.min, FLANCS.brute.torse.min, (ex + hx) / 2];
      const [, dx, dy] = new RegExp(`<g transform="translate\\((-?[\\d.]+),(-?[\\d.]+)\\)">${echappe(RANGEE)}`).exec(pion(race('brute'), [auDos])) ?? [];
      expect(+dx!, 'au flanc arrière de son torse').toBeCloseTo(b0 - a0, 2);
      expect(+dy!, 'à mi-hauteur de son torse').toBeCloseTo(eb + ((hb - eb) / (hx - ex)) * (ay - ex) - ay, 2);
    });

    it.each(ALLURES.flatMap((allure) => ['epee', 'rapiere', 'sabre', 'dague', 'hache', 'marteau_guerre', 'pique_armes', 'zweihander', 'hallebarde'].map((id) => [allure, id] as const)))(
      'l’allure %s porte au côté l’arme %s la poignée à la hanche, le bout en bas, au-dessus du sol (MyEdO/game#5215)', (allure, id) => {
        for (const point of ['ceinture_g', 'ceinture_d']) {
          const svg = pion(race(allure), [{ cle: { champ: 'apparence', id }, label: 'Arme', point }]);
          const [, dy = '0', y, k, dessin] = /(?:<g transform="translate\(-?[\d.]+,(-?[\d.]+)\)">)?<g transform="translate\(-?[\d.]+,(-?[\d.]+)\) scale\(-?[\d.]+,-([\d.]+)\)">(.*?)<\/g>/.exec(svg)!;
          const hauteurs = [...dessin!.matchAll(/ d="([^"]*)"/g)].flatMap(([, d]) => [...d!.matchAll(/-?[\d.]+,(-?[\d.]+)/g)].map((m) => +dy + +y! - +k! * +m[1]!));
          const { hanche } = SQUELETTE[allure];
          expect(Math.max(...hauteurs), 'le bout au-dessus du sol').toBeLessThan(0);
          expect(Math.max(...hauteurs), 'le bout sous la hanche').toBeGreaterThan(hanche + 8);
          expect(Math.min(...hauteurs), 'la poignée à la hanche').toBeGreaterThan(hanche - 28);
        }
      });

    it.each(ALLURES)('l’allure %s, sans arme, porte des manches de la couleur du nuancier que déclare sa pièce (#6485)', (allure) => {
      expect(pion(race(allure), [porte('manches-fixes')])).toMatch(new RegExp(`(fill|stroke)="${TEINTE_FIXE}"`));
    });

    it('une brute porte la coupe brute des épaules d’une pièce d’armure, une allure sans coupe sa coupe debout (#6485)', () => {
      const epaulieres = porte('epaulieres');
      expect([COUPE.bruteEpaules, COUPE.epaules].map((t) => pion(race('brute'), [epaulieres]).includes(t)), 'la coupe brute, pas la coupe debout').toEqual([true, false]);
      expect([COUPE.bruteEpaules, COUPE.epaules].map((t) => pion(race('debout'), [epaulieres]).includes(t)), 'la coupe debout').toEqual([false, true]);
    });

    const tenue = (id: string, point: 'main' | 'secondaire', mains: 1 | 2 = 1, racine?: string): Element =>
      ({ cle: { champ: 'apparence', id, ...(racine ? { racine } : {}) }, label: 'Objet', point, mains });
    const LAME = 'M17.6,-67C25,-72.4', RONDACHE = 'rx="10.6" ry="12.6"';
    it.each(ALLURES.flatMap((allure) => [
      [allure, 'sans arme', [], []],
      [allure, 'à une main', [tenue('hache_naine', 'main', 1, 'hache')], [LAME]],
      [allure, 'à deux mains', [tenue('hache_naine', 'main', 2, 'hache')], [LAME]],
      [allure, 'à une main et au bouclier', [tenue('hache_naine', 'main', 1, 'hache'), tenue('rond', 'secondaire')], [LAME, RONDACHE]],
    ] as const))('l’allure %s, %s, peint les épaules de ses pièces sur ses manches, sous son arme, son bouclier et ses poings (#6492, #6485)', (allure, _, portees, dessus) => {
      const svg = pion(race(allure), [porte('epaulieres'), porte('manches-fixes'), ...portees]);
      const epaule = svg.indexOf(allure === 'brute' ? COUPE.bruteEpaules : COUPE.epaules), manche = svg.lastIndexOf(`="${TEINTE_FIXE}"`);
      const poings = [...svg.matchAll(/<circle [^>]*fill="#a0c8f0" stroke="#15100c"/g)].map((m) => m.index);
      expect(manche >= 0 && manche < epaule, 'chaque manche sous l’épaulière').toBe(true);
      expect(poings.length > 0 && poings.every((i) => i > epaule), 'chaque poing sur l’épaulière').toBe(true);
      expect(dessus.map((t) => svg.indexOf(t) > epaule), 'l’arme et le bouclier sur l’épaulière').toEqual(dessus.map(() => true));
    });

    it.each(ALLURES)('l’allure %s prend la peau de chaque partie au corps de sa race, sous les pièces de cette partie, à la place de sa peau unie', (allure) => {
      const svg = pion(raceAuCorps(allure, false), [porte('torse'), porte('jambes'), porte('dos')]);
      expect(avant(svg, PEAU.dos, T.dos, PEAU.jambes, T.jambes, PEAU.torse, T.torse), 'chaque partie : sa peau dessinée, puis ses pièces').toBe(true);
      expect(svg, 'le tronc uni de l’allure cède au torse dessiné').not.toContain(`d="${TRONC[allure]}`);
      expect(svg, 'les jambes unies de l’allure cèdent aux jambes dessinées').not.toContain(`d="${JAMBES_UNIES[allure]}`);
    });

    const epee: Element = { cle: { champ: 'apparence', id: 'epee' }, label: 'Épée', point: 'main', mains: 1 };
    const hacheADeuxMains: Element = { cle: { champ: 'apparence', id: 'hache_naine', racine: 'hache' }, label: 'Hache', point: 'main', mains: 2 };
    /** Chaque main peinte de la peau, et si des griffes d'encre la suivent. */
    const mainsGriffues = (svg: string) => [...svg.matchAll(/<circle [^>]*fill="#a0c8f0" stroke="#15100c"[^>]*\/>(<path d="[^"]*" stroke="#15100c" stroke-width="1")?/g)].map((m) => m[1] !== undefined);
    it.each(ALLURES.flatMap((allure) => [
      [allure, 'au repos', [], allure === 'voute' ? 1 : 2], [allure, 'à l’épée', [epee], 2], [allure, 'à la hache à deux mains', [hacheADeuxMains], 2],
    ] as const))('l’allure %s, %s, porte des griffes à chaque main sous un corps de race griffu, et sous lui seul', (allure, _, armes, mains) => {
      expect(mainsGriffues(pion(raceAuCorps(allure, true), [...armes])), 'griffu : chaque main griffue').toEqual(Array(mains).fill(true));
      expect(mainsGriffues(pion(raceAuCorps(allure, false), [...armes])), 'lisse : aucune griffe').toEqual(Array(mains).fill(false));
    });

    it.each(ALLURES.flatMap((allure) => [[allure, 1], [allure, 2]] as const))('l’allure %s, l’arme à %i main(s) passe devant la manche du bras qui la tient, sous son poing (#6492)', (allure, mains) => {
      const svg = pion(race(allure), [{ ...hacheADeuxMains, mains }]);
      const lame = svg.indexOf('M17.6,-67C25,-72.4');
      const poings = [...svg.matchAll(/<circle [^>]*fill="#a0c8f0" stroke="#15100c"/g)].map((m) => m.index);
      expect(lame, 'la lame dessinée').toBeGreaterThan(0);
      expect(svg.lastIndexOf('stroke="#15100c" stroke-width="6"') < lame, 'chaque manche sous la lame').toBe(true);
      expect(poings.filter((i) => i > lame).length, 'le poing de chaque main qui la tient, sur elle').toBe(mains);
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
    const doc = (viewBox: string, d: string, fill = 'var(--vet1, #8a684d)') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}"><path d="${d}" fill="${fill}"/></svg>`;
    const fig = (d: string) => doc('-50 -130 100 150', d), tete = (d: string) => doc('-20 -30 40 60', d);
    const T = {
      dessous: 'M1,-40L2,-41', dessus: 'M3,-40L4,-41', jambes: 'M5,-10L6,-11', dos: 'M7,-50L8,-51', propre: 'M9,-40L10,-41',
      cimier: 'M0,-5L1,-6', plumet: 'M0,-10L1,-12', insigne: 'M-4,-46L-5,-47', visage: 'M0,0L1,1', meche: 'M0,-8L2,-9',
    };
    const id = (nom: string) => `piece-${nom}-des-figures` as Id<'gardeRobe', 'piece'>;
    const ligne = (nom: string, champs: Omit<LigneDeGardeRobe<'piece'>, 'type' | 'id' | 'kind' | 'label' | 'categorie'>) =>
      ({ type: 'garde-robe', id: id(nom), kind: 'piece', label: nom, categorie: 'vetement', ...champs }) as LigneDeGardeRobe<'piece'>;
    poserLeDataset('gardeRobe', (livre) => [...livre,
      ligne('dessous', { rang: 10, dessins: { torse: fig(T.dessous) } }),
      ligne('dessus', { rang: 60, dessins: { torse: fig(T.dessus) } }),
      ligne('jambes', { rang: 5, dessins: { jambes: fig(T.jambes) } }),
      ligne('dos', { rang: 10, dessins: { dos: fig(T.dos) } }),
      ligne('cimier', { rang: 20, dessins: { tete: tete(T.cimier) }, sommet: -6, points: { cimier: { x: 2, y: -3 } } }),
      ligne('plumet', { rang: 30, pose: 'cimier' as const, dessins: { tete: tete(T.plumet) }, sommet: -20 }),
      ligne('manches', { rang: 40, couvreLeTorse: true, manches: 'vet2' }),
      ligne('couvre', { rang: 40, couvreLeTorse: true }),
      ligne('insigne', { rang: 70, dessins: { torse: fig(T.insigne) }, points: { embleme: { x: -4.6, y: -46.8 } }, tailleDeLEmbleme: 5.6 }),
      { type: 'garde-robe', id: 'tete-des-figures' as Id<'gardeRobe', 'tete'>, kind: 'tete', label: 'Tête de test', sommet: -20, svg: doc('-20 -30 40 40', T.visage) },
      { type: 'garde-robe', id: 'coiffure-des-figures' as Id<'gardeRobe', 'coiffure'>, kind: 'coiffure', label: 'Coiffure de test', sommet: -10, svg: tete(T.meche) },
      { type: 'garde-robe', id: 'variante-nue-des-figures' as Id<'gardeRobe', 'variante'>, kind: 'variante', label: 'Variante nue', piece: { id: id('dessus') } } as LigneDeGardeRobe<'variante'>,
      { type: 'garde-robe', id: 'variante-dessinee-des-figures' as Id<'gardeRobe', 'variante'>, kind: 'variante', label: 'Variante dessinée', piece: { id: id('dessus') }, dessins: { torse: fig(T.propre) } } as LigneDeGardeRobe<'variante'>,
    ]);
    poserLeDataset('raceAppearance', (livre) => [...livre, { type: 'raceAppearance', id: 'tete-des-figures', label: 'Race de test', gabarit: { id: 'moyen' } }]);
    const piece = (nom: string): Element => ({ cle: { champ: 'piece', id: id(nom) }, label: nom });
    const variante = (nom: string): Element => ({ cle: { champ: 'piece', id: `variante-${nom}-des-figures`, racine: id('dessus') }, label: nom });
    const epee: Element = { cle: { champ: 'apparence', id: 'epee' }, label: 'Épée', point: 'main', mains: 1 };
    const avant = (pion: string, ...traces: string[]) => traces.map((t) => pion.indexOf(t)).every((i, k, l) => i >= 0 && (k === 0 || l[k - 1]! < i));

    it('dessine chaque pièce dans sa partie, au repère de la figurine, de dessous à dessus selon son rang', () => {
      const pion = figurine(humain([piece('dessus'), piece('dessous'), piece('jambes'), piece('dos')]), 'heros');
      expect(pion).toContain(`<svg x="-50" y="-130" width="100" height="150" xmlns="http://www.w3.org/2000/svg" viewBox="-50 -130 100 150"><path d="${T.dessous}"`);
      expect(avant(pion, T.dos, T.jambes, T.dessous, T.dessus), 'le dos, les jambes, puis le torse de dessous à dessus').toBe(true);
    });

    it('montre une variante sans dessin par sa pièce, une variante dessinée par le sien', () => {
      expect(figurine(humain([variante('nue')]), 'heros')).toContain(T.dessus);
      const dessinee = figurine(humain([variante('dessinee')]), 'heros');
      expect(dessinee).toContain(T.propre);
      expect(dessinee).not.toContain(T.dessus);
    });

    it('dessine les pièces de la tête par-dessus la tête et ses coiffures', () => {
      const pion = figurine(humain([{ cle: { champ: 'tete', id: 'tete-des-figures' }, label: 'Tête' }, { cle: { champ: 'coiffure', id: 'coiffure-des-figures' }, label: 'Coiffure' }, piece('cimier')]), 'heros');
      expect(avant(pion, T.visage, T.meche, T.cimier), 'la tête dessinée, ses coiffures, puis la pièce de tête').toBe(true);
    });

    it('pose le plumet au cimier qu’une pièce offre, et l’omet sans elle', () => {
      const coiffe = humain([piece('cimier'), piece('plumet')]);
      const pion = figurine(coiffe, 'heros');
      expect(pion).toContain(`<g transform="translate(2,-3)"><svg x="-20" y="-30" width="40" height="60" xmlns="http://www.w3.org/2000/svg" viewBox="-20 -30 40 60"><path d="${T.plumet}"`);
      expect(avant(pion, T.cimier, T.plumet)).toBe(true);
      expect(hauteurDeLaFigurine(coiffe), 'le sommet du plumet, posé au cimier').toBeCloseTo(62 + 23);
      const seul = humain([piece('plumet')]);
      expect(figurine(seul, 'heros')).not.toContain(T.plumet);
      expect(hauteurDeLaFigurine(seul)).toBeCloseTo(62);
    });

    it('couvre le torse : les bras prennent l’étoffe, et non la peau', () => {
      const palette = { vet1: '#224466', peau: '#e0c0a0' };
      expect(figurine(humain([epee], { palette }), 'heros')).toMatch(/stroke="#e0c0a0" stroke-width="4.4"/);
      expect(figurine(humain([piece('couvre'), epee], { palette }), 'heros')).toMatch(/stroke="#224466" stroke-width="4.4"/);
    });

    it('peint les bras de l’emplacement de palette que nomment les manches de la pièce', () => {
      const pion = figurine(humain([piece('manches'), epee], { palette: { vet1: '#224466', vet2: '#663311' } }), 'heros');
      expect(pion).toMatch(/stroke="#663311" stroke-width="4.4"/);
    });

    describe('l’emblème du porteur', () => {
      const trace = 'M1 2 L3 4';
      const embleme = 'embleme-des-figures' as Id<'gardeRobe', 'embleme'>;
      poserLeDataset('gardeRobe', (livre) => [...livre, { type: 'garde-robe', id: embleme, kind: 'embleme', label: 'Emblème de test', svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 8"><path d="${trace}"/></svg>` }]);

      it('se peint au point emblème de la pièce qui l’offre, et sur son bouclier', () => {
        const rondache: Element = { cle: { champ: 'apparence', id: 'rond' }, label: 'Rondache', point: 'secondaire' };
        const pretre = figurine(humain([piece('insigne'), rondache], { embleme: { id: embleme } }), 'heros');
        expect(pretre).toContain(`<svg x="-7.4" y="-49.6" width="5.6" height="5.6" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 8"><path d="${trace}"/></svg>`);
        expect(avant(pretre, T.insigne, trace)).toBe(true);
        expect(pretre.split(trace)).toHaveLength(3);
      });
    });
  });
});

describe('la figurine d’un véhicule entier (MyEdO/game#6491)', () => {
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-180 -400 360 440"><path class="caisse-temoin" d="M0,0"/></svg>';
  const vehicule = (miroir: boolean): Apparence & Pick<CombattantProjete, 'vue'> => ({ portee: null, forme: null, vue: { svg, miroir, sommet: -150 } });

  it('montre son dessin au cap dans le cadre de son empreinte, retourné s’il le demande, haut jusqu’à son sommet', () => {
    expect(figurine(vehicule(false), 'heros')).toContain(imbriquee(svg, -180, -400, 360, 440));
    expect(figurine(vehicule(false), 'heros')).toContain('scale(1,1)');
    expect(figurine(vehicule(true), 'ennemi')).toContain('scale(-1,1)');
    expect(hauteurDeLaFigurine(vehicule(false))).toBe(150);
    expect(teteDeLaFigurine(vehicule(false), 'heros')).toEqual([0, -150]);
  });

  it('se cadre en buste de son sommet au bas de son cadre', () => {
    expect(buste(vehicule(false), 'heros')).toMatch(/viewBox="-180 -150 360 190"[^>]*>.*caisse-temoin/);
  });
});
