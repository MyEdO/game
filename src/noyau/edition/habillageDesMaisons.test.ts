import { describe, expect, it } from 'vitest';
import { cat, maison, type Maison, rectangle, rep } from '../../bati.testkit';
import type { DecorPose } from '../../data/schemas/grammaire/entiteDeScene';
import type { Emprise } from '../monde/scene';
import { metierDe, metierDuNom } from '../monde/batiment/trainsDeVie';
import { decorsGenantLaRue, decorsSansRaison, decorsSurLesMarches, habillerLesMaisons, refaireLeDevant } from './habillageDesMaisons';
import { contourDuMeuble, poserLeMeuble } from './meublesDuTrace';
import { seGenent } from '../monde/batiment/mobilier';

const porte = (cote: number) => ({ type: 'porteDeFacade' as const, modele: 'cintree' as const, cote, x: 0, largeurM: 1, hauteurM: 2.1, z: 0.1, couleur: '#999183', teinte: '#70472f' });
/** Une maison de 8 m sur 6 au nord-ouest `x`, `y`, sa porte sur le côté `cote`, nommée `label`. */
const nommee = (id: string, label: string, x: number, y: number, cote: number, change: Partial<Maison> = {}): Emprise => {
  const e = maison(id, rectangle(x, y, x + 8, y + 6), [porte(cote)]);
  return { ...e, label, batisseur: { ...(e.batisseur as Maison), genre: 'artisan', ...change } };
};
const VIDE = { emprises: [], decors: [] };
const habiller = (emprises: Emprise[], dites: string[] = [], ville: { emprises: Emprise[]; decors: DecorPose[] } = VIDE) => {
  let n = 0;
  return habillerLesMaisons({ emprises, decors: [] as DecorPose[] }, ville, new Set(dites), rep, cat, (e, prop) => `${e}-${prop}-${++n}`);
};
const neufs = (e: Emprise) => (e.ajouts ?? []).slice(1), metier = (e: Emprise) => (e.batisseur as Maison).metier;

describe('metierDuNom', () => {
  it('lit le métier que dit le nom, au masculin comme au féminin, et un logis sinon', () => {
    expect(['Atelier de la vitrière', 'Forgeron Holz', 'Maison du fond de la cour', 'Logis d’un élégant', undefined].map((n) => metierDuNom(n, cat))).toEqual(['vitrier', 'forgeron', 'logis', 'logis', 'logis']);
  });
  it('tient pour logis la maison où l’on habite, et pour réserve celle où l’on range, quel que soit le métier de qui la tient', () => {
    expect(['Masure de la fileuse Adele', 'Maison du sellier Lothar', 'Hôtel des von Dorn', 'Réserve du tisserand Raban', 'Magasin du haleur Gero'].map((n) => metierDuNom(n, cat))).toEqual(['logis', 'logis', 'logis', 'remise', 'remise']);
    expect(['Maison de change', 'Logis des sergents du premier régiment', 'Atelier de l’horloger', 'Pension du tailleur Jörg'].map((n) => metierDuNom(n, cat))).toEqual(['orfevre', 'garde', 'horloger', 'logeur']);
  });
  it('lit les maisons publiques, avant le mot que leur nom porte en plus', () => {
    expect(['Musée d’armes', 'Bains publics', 'Tribunal des tanneurs', 'Chenil du guet', 'Hospice des bateliers', 'Vieux Grenier à Grains'].map((n) => metierDuNom(n, cat))).toEqual(['musee', 'bains', 'tribunal', 'chenil', 'dispensaire', 'grenier']);
  });
});

describe('habillerLesMaisons', () => {
  it('pend l’enseigne du métier et pose devant la porte des objets qui ne la barrent pas', () => {
    const { emprises: [e], decors } = habiller([nommee('a', 'Forgeron Holz', 0, 0, 2)]);
    expect(metier(e)).toBe('forgeron');
    expect(neufs(e).filter((a) => a.type === 'enseigneSuspendue')).toMatchObject([{ image: 'metier-fer-a-cheval.svg', cote: 2 }]);
    expect(decors.length).toBeGreaterThan(0);
    const seuil = [{ x: 3.5, y: 6 }, { x: 4.5, y: 6 }, { x: 4.5, y: 7.5 }, { x: 3.5, y: 7.5 }];
    for (const d of decors) {
      const pied = contourDuMeuble(d, rep, cat);
      expect(seGenent(pied, seuil, 0)).toBe(false);
      expect(pied.every(({ x, y }) => y > 6 && x > 0 && x < 8)).toBe(true);
    }
  });
  it('ne tient devant une maison que ce que son métier y a, deux objets au plus, et devant un logis un seul siège ou des fleurs', () => {
    const rang = (label: string) => Array.from({ length: 12 }, (_, i) => nommee(`m${i}`, label, i * 20, 0, 2)), types = (d: DecorPose[]) => new Set(d.map((x) => x.decor!.id as string));
    const aLaForge: readonly string[] = metierDe('forgeron', cat).devant!, forges = habiller(rang('Forgeron')), logis = habiller(rang('Maison du fond')), parMaison = (d: DecorPose[]) => [...new Set(d.map((x) => x.id.split('-')[0]))].map((m) => d.filter((x) => x.id.startsWith(`${m}-`)).length);
    expect([...types(forges.decors)].filter((t) => !aLaForge.includes(t))).toEqual([]);
    expect(new Set(parMaison(forges.decors))).toEqual(new Set([1, 2]));
    expect(parMaison(forges.decors)).toHaveLength(12);
    expect([...types(logis.decors)].filter((t) => t !== 'banc' && t !== 'jardiniere-de-simples')).toEqual([]);
    expect(new Set(parMaison(logis.decors))).toEqual(new Set([1]));
    expect(logis.decors.length).toBeLessThan(12);
    for (const suite of [forges, logis]) expect(decorsSansRaison(suite, VIDE, rep, cat)).toEqual([]);
  });
  it('ne rejoue rien sur une maison qui a son métier, un dedans tracé, ou un train à elle', () => {
    const faite = habiller([nommee('a', 'Forgeron Holz', 0, 0, 2)]);
    expect(habiller([...faite.emprises])).toMatchObject({ decors: [] });
    const maisons = [nommee('b', 'Forgeron', 0, 0, 2), nommee('c', 'Forgeron', 20, 0, 2, { genre: 'taudis' }), nommee('d', 'Forgeron', 40, 0, 2, { genre: 'dawi' })];
    const intact = habiller(maisons, ['b']);
    expect(intact.emprises.every((e, i) => e === maisons[i])).toBe(true);
  });
  it('rend à son nom la maison qui portait un autre métier : ni l’enseigne ni l’étal de l’ancien ne restent', () => {
    const { emprises: [forge], decors } = habiller([nommee('a', 'Forgeron Holz', 0, 0, 2)]);
    expect(neufs(forge).some((a) => a.type === 'enseigneSuspendue') && decors.some((d) => d.decor?.id === 'enclume')).toBe(true);
    let n = 0;
    const { emprises: [logis], decors: devant } = habillerLesMaisons({ emprises: [{ ...forge, label: 'Logis du forgeron Holz' }], decors }, VIDE, new Set(), rep, cat, (e, prop) => `${e}-${prop}-n${++n}`);
    expect(metier(logis)).toBe('logis');
    expect(neufs(logis).filter((a) => a.type === 'enseigneSuspendue')).toEqual([]);
    expect(devant.filter((d) => decors.includes(d))).toEqual([]);
  });
  it('laisse passer entre deux maisons : rien ne se pose devant une porte qui ouvre sur une venelle, et l’enseigne s’applique au mur', () => {
    const [a, enFace] = [nommee('a', 'Forgeron', 0, 0, 2), nommee('b', 'Logis', 0, 7.4, 0)];
    const { emprises: [e], decors } = habiller([a], [], { emprises: [enFace], decors: [] });
    expect(metier(e)).toBe('forgeron');
    expect(neufs(e)).toMatchObject([{ type: 'enseigneSuspendue', montage: 'applique' }]);
    expect(decors).toEqual([]);
  });
});

describe('refaireLeDevant', () => {
  it('ôte ce que l’habillage avait posé et tient dehors la pièce maîtresse du métier', () => {
    const { emprises: [e], decors } = habiller([nommee('a', 'Tanneur Holz', 0, 0, 2)]);
    const [vieux, garde] = [{ ...decors[0], id: 'a-banc-9', decor: { id: 'banc' as const } }, { ...decors[0], id: 'a-b-banc-1', decor: { id: 'banc' as const }, pos: { x: 40, y: 40 } }];
    let n = 0;
    const suite = refaireLeDevant({ emprises: [e], decors: [vieux, garde] }, { emprises: [nommee('a-b', 'Logis', 40, 30, 2)], decors: [] }, 'a', rep, cat, (id, prop) => `${id}-${prop}-n${++n}`);
    expect(suite.decors.map((d) => d.id)).toEqual(expect.arrayContaining(['a-b-banc-1', 'a-cadre-a-peau-n1']));
    expect(suite.decors).not.toContain(vieux);
    expect(suite.emprises[0].ajouts).toEqual(e.ajouts);
  });
  it('laisse telle quelle une maison sans métier', () => {
    const secteur = { emprises: [nommee('a', 'Tanneur', 0, 0, 2)], decors: [] };
    expect(refaireLeDevant(secteur, VIDE, 'a', rep, cat, () => 'x')).toBe(secteur);
  });
});

describe('decorsSansRaison', () => {
  const pose = (id: string, prop: Parameters<typeof poserLeMeuble>[2], x: number, z = 6.5) => poserLeMeuble([], id, prop, { x, z, lacet: 180, niveau: 0 }, rep, cat)[0];
  const ids = (emprises: Emprise[], decors: DecorPose[], ville: { emprises: Emprise[] } = VIDE) => decorsSansRaison({ emprises, decors }, ville, rep, cat).map((d) => d.id);
  const forge = nommee('a', 'Forgeron', 0, 0, 2, { metier: 'forgeron' }), logis = nommee('a', 'Logis', 0, 0, 2, { metier: 'logis' });
  it('dit ce que le métier n’admet pas, puis ce qui est en trop, sa pièce maîtresse gardée', () => {
    expect(ids([forge], [pose('a-tonneau-1', 'tonneau', 1), pose('a-tas-de-charbon-1', 'tas-de-charbon', 2.5), pose('a-abreuvoir-1', 'abreuvoir', 4.5), pose('a-enclume-1', 'enclume', 7)])).toEqual(['a-tonneau-1', 'a-abreuvoir-1']);
  });
  it('ne laisse à un logis qu’un siège ou des fleurs, et la paire de buis d’une villa', () => {
    expect(ids([logis], [pose('a-tonneau-1', 'tonneau', 1), pose('a-jardiniere-de-simples-1', 'jardiniere-de-simples', 3), pose('a-banc-1', 'banc', 6)])).toEqual(['a-tonneau-1', 'a-banc-1']);
    const buis = [pose('a-buis-en-pot-1', 'buis-en-pot', 3), pose('a-buis-en-pot-2', 'buis-en-pot', 5), pose('a-banc-de-pierre-1', 'banc-de-pierre', 7)];
    expect(ids([nommee('a', 'Logis', 0, 0, 2, { metier: 'logis', genre: 'villas' })], buis)).toEqual([]);
    expect(ids([logis], buis)).toEqual(['a-buis-en-pot-1', 'a-buis-en-pot-2', 'a-banc-de-pierre-1']);
  });
  it('tient pour posé par l’habillage un décor dont le type a changé sous son nom', () => {
    expect(ids([logis], [pose('a-tas-de-bois-1', 'caisse', 2)])).toEqual(['a-tas-de-bois-1']);
  });
  it('laisse la place, le dedans, la maison voisine, ce qui porte un autre nom et la maison sans métier', () => {
    const voisine = nommee('a-b', 'Tonnelier', 20, 0, 2, { metier: 'charron' });
    expect(ids([logis], [pose('a-tonneau-1', 'tonneau', 4, 9), pose('a-tonneau-2', 'tonneau', 4, 3), pose('a-b-charrette-1', 'charrette', 24, 7.5), pose('fret-tonneau-1', 'tonneau', 4), pose('a-marche-tonneau-1', 'tonneau', 2)], { emprises: [voisine] })).toEqual([]);
    expect(ids([nommee('a', 'Logis', 0, 0, 2)], [pose('a-tonneau-1', 'tonneau', 4)])).toEqual([]);
  });
});

describe('decorsGenantLaRue', () => {
  /** Une rue de `large` m entre deux rangs de trois maisons. */
  const rue = (large: number) => [0, 1, 2, 3, 4].flatMap((i) => [nommee(`n${i}`, 'Logis', 8 * i, 0, 2), nommee(`s${i}`, 'Logis', 8 * i, 6 + large, 0)]);
  const pose = (id: string, prop: Parameters<typeof poserLeMeuble>[2], x: number, z: number) => poserLeMeuble([], id, prop, { x, z, lacet: 180, niveau: 0 }, rep, cat)[0];
  const dits = (emprises: Emprise[], decors: DecorPose[]) => decorsGenantLaRue(decors, emprises, rep, cat).map(({ decor, faute }) => [decor.id, faute]);
  it('dit l’objet de métier loin des murs d’une rue, et laisse le lampadaire, le puits et le devant d’une porte', () => {
    expect(dits(rue(8), [pose('a', 'tonneau', 20, 10), pose('b', 'tonneau', 20, 6.6), pose('c', 'lampadaire', 22, 10), pose('d', 'puits', 17, 10)])).toEqual([['a', 'loin']]);
  });
  it('le laisse sur une place et dans une cour', () => {
    expect(dits(rue(14), [pose('a', 'tonneau', 20, 13)])).toEqual([]);
    expect(dits([...rue(8), nommee('o', 'Logis', 6, 7, 0), nommee('e', 'Logis', 26, 7, 0)], [pose('a', 'tonneau', 20, 10)])).toEqual([]);
  });
  it('dit ce qui ne laisse à un homme aucun côté d’une venelle où passer', () => {
    expect(dits(rue(1.6), [pose('a', 'caisse', 20, 6.8)])).toEqual([['a', 'travers']]);
    expect(dits(rue(2.4), [pose('a', 'caisse', 20, 6.6)])).toEqual([]);
  });
});

it('decorsSurLesMarches dit ce qui couvre les marches, et laisse le pied de l’escalier et la rampe', () => {
  const pose = (id: string, x: number) => poserLeMeuble([], id, 'caisse', { x, z: 5, lacet: 0, niveau: 0 }, rep, cat)[0];
  const montee = (marches: boolean) => [{ id: 'm', ...(marches && { marches }), contour: nommee('m', 'Logis', 0, 0, 2).contour }];
  const ids = (marches: boolean) => decorsSurLesMarches([pose('dessus', 5), pose('au-pied', 12)], montee(marches), rep, cat).map((d) => d.id);
  expect([ids(true), ids(false)]).toEqual([['dessus'], []]);
});
