// La tenue d'une portée et ses GLB locaux (#4338), sur les modèles commités et une composition de fixture, et les règles
// du montage sur une base de test.
import { lireComposition } from '../../../src/noyau/apparence/composition';
import { copyFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it, beforeAll } from 'vitest';
import { cataloguesDeComposition, emplacementsDeRangement, findTeinteById, porteeDeComposition } from '../../../src/noyau/index';
import { listage } from '../listage.mjs';
import { empreinte } from './empreinte.ts';
import { fichiersDuModele } from './modeles.ts';
import { baseDeTest, elementSchema3, glbDElement } from './modeles.testkit.ts';
import { poserLesModelesCommites } from './modelesCommites.testkit.ts';
import { lireLocales, montageDesElements, tenueDesGlb } from './posesDesRanges.mjs';
import { verdictsDuDossier } from './release.ts';
import { baseMontee, monterSurLaBase, porteeDuPreset, tenueDeLaPortee } from './tenue';

/** Une tête, une coiffure, une pièce sous sa variante, un objet tenu et un objet rangé, lue au schéma (`lireComposition`). */
const COMPOSITION = (() => {
  const lue = lireComposition({
    race: { id: 'humain' },
    sex: 'M',
    tete: { id: 'humain' },
    coiffure: { id: 'barbe-courte' },
    pieces: ['bottes'],
    variantesPieces: { bottes: { id: 'bottes-a-revers' } },
    prises: { main: { id: 'grande-hache' } },
    objets: ['dague'],
  });
  if (!lue.ok) throw new Error(`composition de fixture refusée : ${JSON.stringify(lue.fautes)}`);
  return lue.valeur;
})();

/** Les éléments publiés que monte `COMPOSITION`, dans l'ordre des lignes : tête, coiffure, pièces, objet tenu, objets
 *  rangés (`porteeDeComposition`). */
const TENUE = [
  'humanoide--tete--humain',
  'humanoide--pilosite--barbe-courte',
  'humanoide--vetement--bottes-a-revers',
  'humanoide--rigide--grande_hache',
  'humanoide--rigide--dague',
];

const temporaires: string[] = [];
afterAll(() => { for (const d of temporaires) rmSync(d, { recursive: true, force: true }); });

/** Le GLB publié `id` de `dossier` copié en élément local sous un dossier de production, à côté de son `<id>.element.json`. */
function copieLocale(dossier: string, id: string): string {
  const production = join(mkdtempSync(join(tmpdir(), 'tenue-locale-')), id);
  temporaires.push(production);
  mkdirSync(production);
  copyFileSync(join(dossier, `${id}.glb`), join(production, `${id}.glb`));
  copyFileSync(join(dossier, `${id}.manifeste.json`), join(production, `${id}.element.json`));
  return join(production, `${id}.glb`);
}

describe('la tenue d’une portée (#4338)', () => {
  let modeles: Awaited<ReturnType<typeof poserLesModelesCommites>>;
  beforeAll(async () => { modeles = await poserLesModelesCommites({ ids: ['humanoide', ...TENUE, 'humanoide--rigide--baton'] }); }, 180_000);
  afterAll(() => modeles?.retirer());

  it('rend les éléments de la composition dans l’ordre de ses lignes : tête, coiffure, pièces, objet tenu, objets rangés', async () => {
    const { manifestes, osDesRigides } = await listage(modeles.dossier, async () => ({ fichiersDuModele, verdictsDuDossier }));
    expect(tenueDeLaPortee(porteeDeComposition(COMPOSITION), 'humanoide', manifestes, osDesRigides)).toEqual(TENUE);
    expect(() => porteeDuPreset('inconnu')).toThrow(/« inconnu » n’en est aucun/);
  }, 180_000);

  it('substitue une pièce locale à sa place, ajoute à la fin celle que la portée ne monte pas, refuse un id en double ou hors du nom du GLB', async () => {
    const { dossier } = modeles;
    const hache = copieLocale(dossier, 'humanoide--rigide--grande_hache');
    const baton = copieLocale(dossier, 'humanoide--rigide--baton');
    const locales = lireLocales([`humanoide--rigide--grande_hache=${hache}`, `humanoide--rigide--baton=${baton}`]);
    const attendus = TENUE.map((id) => (id === 'humanoide--rigide--grande_hache' ? hache : join(dossier, `${id}.glb`)));
    expect(await tenueDesGlb({ manifeste: join(dossier, 'humanoide.manifeste.json'), portee: porteeDeComposition(COMPOSITION), locales })).toEqual([...attendus, baton]);
    expect(() => lireLocales([`humanoide--rigide--baton=${baton}`, `humanoide--rigide--baton=${baton}`])).toThrow(/une fois par id/);
    expect(() => lireLocales([`humanoide--rigide--epee=${baton}`])).toThrow(/attendu humanoide--rigide--epee\.glb à côté/);
  }, 180_000);

  it('donne à chaque GLB monté la palette de la teinte de sa ligne, vide sans teinte', async () => {
    const { dossier } = modeles;
    const portee = porteeDeComposition(COMPOSITION);
    const teinte = 'aethyrique';
    const teintee = { ...portee, portees: portee.portees.map((p) => (p.cle.id === 'grande_hache' ? { ...p, teinte } : p)) };
    const manifeste = join(dossier, 'humanoide.manifeste.json');
    const elements = await tenueDesGlb({ manifeste, portee });
    const { palettes } = await montageDesElements({ base: join(dossier, 'humanoide.glb'), manifeste, elements, portee: teintee });
    expect(palettes).toEqual(TENUE.map((id) => (id === 'humanoide--rigide--grande_hache' ? findTeinteById(teinte)?.palette : {})));
  }, 180_000);

  it('refuse une paire --local sans GLB', () => {
    expect(() => lireLocales(['humanoide--rigide--epee'])).toThrow(/attendu <id>=<glb>/);
    expect(() => lireLocales(['humanoide--rigide--epee=/nulle/part/humanoide--rigide--epee.glb'])).toThrow(/attendu humanoide--rigide--epee\.glb à côté/);
  });
});

describe('le montage sur une base (#3086)', () => {
  const attache = (os: string) => ({ os, position: [0, 0, 0], rotation: [0, 0, 0] });
  const dos = attache('spine');
  const humanoide = { ...baseDeTest('humanoide'), os: ['root', 'spine', 'main_d', 'main_g'], emplacements: { dos, epaule_d: attache('root') }, prises: { main: attache('main_d'), secondaire: attache('main_g') } };
  const piece = (cle: string, categorie: string, reste: object = {}) => ({
    schema: 3, base: 'humanoide', categorie, cle: { piece: cle }, liaison: { mode: 'squelette' }, couche: 'tenue', couvre: ['torse'],
    surfaces: [{ nom: 'tissu', palette: 'tissu' }], glb: empreinte(glbDElement('root', ['tissu'])), ...reste,
  });
  const objet = (apparence: string, reste: object = {}) => ({ ...elementSchema3('humanoide'), cle: { apparence }, ...reste });
  const accessoire = (cle: string) => ({ ...elementSchema3('humanoide'), categorie: 'accessoire', cle: { piece: cle }, liaison: { mode: 'surface' }, couvre: [] });
  const montee = (elements: Record<string, unknown>, os: Record<string, string[]> = {}) => baseMontee({ humanoide, ...elements }, os, 'humanoide');
  const elementsDesPoints = (elements: Record<string, unknown>, os: Record<string, string[]>) => Object.fromEntries(montee(elements, os).points.map((p) => [p.id, p.elements]));
  const soldat = cataloguesDeComposition().presets.find((p) => p.id === 'soldat')!.composition;
  const monter = (elements: Record<string, unknown>, brut: unknown, os: Record<string, string[]> = {}) => {
    const lue = lireComposition(brut);
    if (!lue.ok) throw new Error(JSON.stringify(lue.fautes));
    return Object.fromEntries(monterSurLaBase(montee(elements, os), elements, porteeDeComposition(lue.valeur)).map((m) => [m.ligne, m.element]));
  };

  it('un objet tenu va à chaque prise et aux emplacements où sa forme se range, un objet porté à ceux de son os (#3319)', () => {
    expect(emplacementsDeRangement('epee')).toContain('dos');
    expect(emplacementsDeRangement('epee')).not.toContain('epaule_d');
    expect(elementsDesPoints({ epee: objet('epee'), bouclier: objet('rond') }, { epee: ['main_d'], bouclier: ['spine'] }))
      .toEqual({ dos: ['epee', 'bouclier'], epaule_d: [], main: ['epee'], secondaire: ['epee'] });
  });

  it('un emplacement que des pièces offrent porte le repère de chacune (#3844) ; une pièce et un accessoire ne vont à aucun point', () => {
    const casque = piece('casque', 'armure', { couche: 'armure', emplacements: { cimier: dos } });
    const base = montee({ casque, baudrier: accessoire('baudrier') }, { casque: [], baudrier: ['root'] });
    expect(base.points.find((p) => p.id === 'cimier')).toEqual({ id: 'cimier', genre: 'emplacement', attache: dos, elements: [], offertPar: { casque: dos } });
    expect(base.points.flatMap((p) => p.elements)).toEqual([]);
    expect(base.pieces).toEqual(['casque', 'baudrier']);
  });

  it('chaque élément à seconde prise donne le maniement de sa forme, nul si sa racine n’en déclare pas', () => {
    const liaison = { mode: 'rigide', secondePrise: { position: [0, -0.4, 0], rotation: [0, Math.PI, 0] } };
    const base = montee({ epee: objet('epee'), hallebarde: objet('hallebarde', { liaison }), estoc: objet('epee_soldat', { liaison }) }, { hallebarde: ['main_d'], estoc: ['main_d'] });
    expect([...base.secondesPrises]).toEqual([['hallebarde', 'hampe'], ['estoc', null]]);
  });

  it('une variante monte son élément à la ligne de sa pièce, à défaut celui de sa racine (#3446)', () => {
    const { variantesPieces: _variantes, ...sansVariantes } = soldat;
    const varie = { ...sansVariantes, variantesPieces: { bas: { id: 'bas-de-chausses' } } };
    const [bas, chausses] = [piece('bas', 'vetement'), piece('bas-de-chausses', 'vetement')];
    expect(monter({ bas, chausses }, sansVariantes)).toMatchObject({ 'piece/bas': 'bas' });
    expect(monter({ bas, chausses }, varie)).toMatchObject({ 'piece/bas': 'chausses' });
    expect(monter({ bas }, varie)).toMatchObject({ 'piece/bas': 'bas', 'piece/plastron': null });
  });

  it('un accessoire va à la ligne de son emplacement, et le deuxième objet d’un point à la ligne `<point>#2`', () => {
    expect(monter({ broche: accessoire('baudrier-sur-armure') }, soldat)).toMatchObject({ 'emplacement/epaule_d': 'broche' });
    const objets = { ...soldat, prises: {}, objets: ['arme-simple', 'besace'], rangementsObjets: { 'arme-simple': { id: 'epaule_d' }, besace: { id: 'epaule_d' } } };
    expect(monter({ besace: objet('besace'), epee: objet('epee') }, objets, { besace: ['root'], epee: ['root'] })).toMatchObject({ epaule_d: 'epee', 'epaule_d#2': 'besace' });
  });

  it('lève sur un refus de l’index et sur une base absente', () => {
    expect(() => montee({ orpheline: { ...objet('hache'), base: 'nain' } })).toThrow(/\[base-absente\] orpheline : nain/);
    expect(() => baseMontee({ humanoide }, {}, 'nain')).toThrow(/base « nain » absente/);
  });
});
