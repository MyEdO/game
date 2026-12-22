/** Le PNJ que l'éditeur tire d'un générateur du catalogue de sa session, sur le personnage sélectionné : le tirer, en
 *  relancer une étape, le figer ; aucune partie n'est ouverte. MyEdO/game#7489 */
import { describe, expect, it } from 'vitest';
import { emptyNarratif } from '../noyau/monde/campaignNarratif';
import { emptyScene, type SceneEntity } from '../noyau/monde/scene';
import { editer, entiteDeLaSelection, ouvrirLEdition, sceneEditee, type GesteDEdition, type SessionDEdition } from '../noyau/index';
import { refusDuTirage } from '../noyau/edition/session';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { AFFAIRE, AUTRE_ESPECE, CARRIERE, ESPECE, LIVRE_DU_GENERATEUR, PNJ, PROFIL, SANS_JUMELLE } from '../data/schemas/defs/generateurDeTest.testkit';
import { jouerDansLEdition, zonesDeLEditeur } from './editeur';

/** Le livre du générateur et ses générateurs, ses espèces d'une race qui a un plan de bestiaire. */
const LIVRE = {
  ...LIVRE_DU_GENERATEUR, 'generateurs.json': [PNJ, AFFAIRE],
  'species.json': LIVRE_DU_GENERATEUR['species.json']!.map((sp) => ({ ...sp, refChar: 'humain' as const })),
};
const CAT = catalogueAvec(LIVRE);
const TIRER = { geste: 'tirer', generateur: PNJ.id } as const;
const relancer = (etape: string) => ({ geste: 'relancer', etape }) as const;
const FIGER = { geste: 'entite', patch: { tirage: null } } as const;
const DES = { espece: 1, carriere: 1, lieu: 1 };
const tirage = (des: Record<string, number> = DES) => ({ generateur: { id: PNJ.id }, des });

/** La session d'une scène à la seule entité `ent`, sélectionnée, sous le catalogue `catalogue`. */
function surLEntite(ent: Partial<SceneEntity>, catalogue: Catalogue = CAT): SessionDEdition {
  const scene = { ...emptyScene('atelier', 8, 8), entities: [{ id: 'aubergiste', kind: 'personnage', pos: { x: 2, y: 3 }, creature: { id: PROFIL }, ...ent } as SceneEntity] };
  return editer(ouvrirLEdition({ scenes: [scene], narratif: emptyNarratif() } as unknown as Parameters<typeof ouvrirLEdition>[0], { duDepot: false }, catalogue), { geste: 'selectionner', porteur: { sorte: 'entite', id: 'aubergiste' } });
}
const jouer = (s: SessionDEdition, ...gestes: GesteDEdition[]): SessionDEdition => gestes.reduce((x, edition) => jouerDansLEdition(x, { edition }), s);
const choisie = (s: SessionDEdition): SceneEntity => entiteDeLaSelection(sceneEditee(s), s.sel)!;
/** Les éléments du tirage à l'inspecteur : l'id de chacun, et le texte de ses lignes. */
const elements = (s: SessionDEdition) => zonesDeLEditeur(s)['editeur.inspecteur'].filter((e) => e.id.startsWith('tirage/')).map((e) => (e.type === 'ligne' ? `${e.id} = ${e.texte}` : e.id));
const TIRABLES = ['tirage/tirer/pnj-de-l-empire', `tirage/tirer/${PNJ.id}`];
/** Le refus que lève le geste `edition`, joué par l'hôte. */
function refusDe(s: SessionDEdition, edition: GesteDEdition): unknown {
  try { jouer(s, edition); } catch (e) { return e; }
  throw new Error('le geste ne se refuse pas');
}

describe('tirer', () => {
  it('chaque générateur du catalogue de la session à sortie « PNJ » s’offre à un personnage, et le sien écrit le PNJ et son tirage d’un cran', () => {
    const avant = surLEntite({ label: 'Greta' });
    expect(elements(avant)).toEqual(TIRABLES);
    const s = jouer(avant, TIRER);
    const { tirage: garde, carrieres, appearance } = choisie(s);
    expect(garde).toEqual({ generateur: { id: PNJ.id }, des: { espece: expect.any(Number), carriere: expect.any(Number), lieu: expect.any(Number) } });
    expect({ label: choisie(s).label, espece: appearance?.species, carriere: Object.keys(carrieres ?? {}) })
      .toEqual({ label: 'Greta', ...(garde!.des.espece === 1 ? { espece: ESPECE, carriere: [CARRIERE] } : { espece: AUTRE_ESPECE, carriere: [SANS_JUMELLE] }) });
    expect(s.historique.passe).toHaveLength(avant.historique.passe.length + 1);
  });

  it('deux fois de suite donne un autre PNJ, et la même suite de gestes le même', () => {
    const suite = (): SceneEntity[] => {
      const pnj: SceneEntity[] = [];
      let s = surLEntite({});
      for (let i = 0; i < 12; i++) { s = jouer(s, TIRER); const { tirage: _, ...e } = choisie(s); pnj.push(e as SceneEntity); }
      return pnj;
    };
    const tires = suite();
    for (const [i, pnj] of tires.entries()) if (i) expect(pnj, `tirage ${i}`).not.toEqual(tires[i - 1]);
    expect(suite()).toEqual(tires);
  });

  it('un tirage que l’édition refuse se passe ; une entité que la scène refuse toujours se dit, et rien ne s’écrit', () => {
    const careers = LIVRE['careers.json']!.map((c) => (c.id === SANS_JUMELLE ? { ...c, gatedByRule: { id: 'carrieres-crb' as const } } : c));
    let s = surLEntite({}, catalogueAvec({ ...LIVRE, 'careers.json': careers }));
    for (let i = 0; i < 8; i++) { s = jouer(s, TIRER); expect(choisie(s).carrieres).toHaveProperty(CARRIERE); }
    const fautive = surLEntite({ objetsLibres: [{ text: 'clous', count: { roll: { n: 1, sides: 6 } } }] as never });
    expect(refusDe(fautive, TIRER)).toMatchObject({ categorie: 'regle', message: expect.stringContaining('tirage') });
    expect(editer(fautive, TIRER)).toBe(fautive);
  });
});

describe('relancer, figer', () => {
  it('chaque étape se lit à sa rangée tirée ; la relancer change sa rangée et garde les autres dés', () => {
    const s = surLEntite({ tirage: tirage() });
    expect(elements(s)).toEqual([
      ...TIRABLES,
      `tirage/etape/espece = Espèce : ${ESPECE}`, 'tirage/etape/espece/relancer',
      `tirage/etape/carriere = Carrière : ${CARRIERE}`, 'tirage/etape/carriere/relancer',
      'tirage/etape/lieu = Lieu : Rangée 0', 'tirage/etape/lieu/relancer',
      'tirage/figer',
    ]);
    const relance = jouer(s, relancer('espece'));
    expect(choisie(relance)).toMatchObject({ tirage: tirage({ ...DES, espece: 2 }), appearance: { species: AUTRE_ESPECE }, carrieres: { [SANS_JUMELLE]: 1 } });
    const lieux = [1, 2].reduce<SessionDEdition[]>((suite) => [...suite, jouer(suite[suite.length - 1], relancer('lieu'))], [s]).map((x) => choisie(x).appearance?.sex);
    expect(lieux).toEqual([undefined, 'F', 'M']);
  });

  it('relancer une étape passe par chacune de ses rangées', () => {
    let s = surLEntite({ creature: { id: 'humain' } });
    s = jouer(s, { geste: 'tirer', generateur: 'pnj-de-l-empire' as never });
    const niveaux = new Set<number>();
    for (let i = 0; i < 6; i++) { s = jouer(s, relancer('niveau')); niveaux.add(Object.values(choisie(s).carrieres!)[0]); }
    expect([...niveaux].sort()).toEqual([1, 2, 3, 4]);
  });

  it('figer retire le tirage et garde le PNJ ; chaque geste s’annule d’un cran et se rétablit', () => {
    const depart = surLEntite({});
    const tire = jouer(depart, TIRER);
    const relance = jouer(tire, relancer('lieu'));
    const fige = jouer(relance, FIGER);
    const { tirage: _, ...pnj } = choisie(relance);
    expect(choisie(fige)).toStrictEqual(pnj);
    expect(elements(fige)).toEqual(TIRABLES);
    const etats = [fige, relance, tire, depart].map((s) => sceneEditee(s).entities);
    const annules = [1, 2, 3].reduce<SessionDEdition[]>((suite) => [...suite, jouer(suite[suite.length - 1], { geste: 'annuler' })], [fige]);
    expect(annules.map((s) => sceneEditee(s).entities)).toEqual(etats);
    const retablis = [1, 2, 3].reduce<SessionDEdition[]>((suite) => [...suite, jouer(suite[suite.length - 1], { geste: 'retablir' })], [annules[3]]);
    expect(retablis.map((s) => sceneEditee(s).entities)).toEqual([...etats].reverse());
  });
});

describe('ce qui ne s’offre pas', () => {
  it.each<[string, Partial<SceneEntity>, GesteDEdition]>([
    ['tirer un décor', { kind: 'prop', creature: undefined, prop: { id: 'brasero' } } as never, TIRER],
    ['tirer d’un générateur d’une autre sortie', {}, { geste: 'tirer', generateur: AFFAIRE.id }],
    ['tirer d’un générateur absent', {}, { geste: 'tirer', generateur: 'absent' }],
    ['relancer sans tirage', {}, relancer('lieu')],
    ['relancer une étape inconnue', { tirage: tirage() }, relancer('absente')],
  ])('%s se refuse, et la session reste telle quelle', (_cas, ent, geste) => {
    const s = surLEntite(ent);
    expect(refusDe(s, geste)).toMatchObject({ categorie: 'validation' });
    expect(refusDuTirage(s, geste as typeof TIRER)).toBe('nonOffert');
    expect(editer(s, geste)).toBe(s);
  });

  it.each<[string, Record<string, unknown>]>([
    ['d’un générateur disparu du catalogue', { generateur: { id: 'disparu' }, des: DES }],
    ['à qui manque le dé d’une étape', tirage({ espece: 1, lieu: 1 })],
  ])('un tirage %s n’offre que tirer et figer', (_cas, orphelin) => {
    const s = surLEntite({ tirage: orphelin as never });
    expect(elements(s)).toEqual([...TIRABLES, 'tirage/figer']);
    expect(choisie(jouer(s, FIGER))).not.toHaveProperty('tirage');
    expect(choisie(jouer(s, TIRER)).tirage?.generateur).toEqual({ id: PNJ.id });
  });
});
