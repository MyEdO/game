import { describe, expect, it } from 'vitest';
import { cat, maison, type Maison, rectangle, rep } from '../../bati.testkit';
import type { DecorPose } from '../../data/schemas/grammaire/entiteDeScene';
import type { Emprise } from '../monde/scene';
import { METIERS } from '../monde/batiment/metiers';
import { habillerLesMaisons, metierDuNom, refaireLeDevant } from './habillageDesMaisons';
import { contourDuMeuble } from './meublesDuTrace';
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
    expect(['Atelier de la vitrière', 'Forgeron Holz', 'Maison du fond de la cour', 'Logis d’un élégant', undefined].map((n) => metierDuNom(n))).toEqual(['vitrier', 'forgeron', 'logis', 'logis', 'logis']);
  });
  it('lit les maisons publiques, avant le mot que leur nom porte en plus', () => {
    expect(['Musée d’armes', 'Bains publics', 'Tribunal des tanneurs', 'Chenil du guet', 'Hospice des bateliers', 'Vieux Grenier à Grains'].map((n) => metierDuNom(n))).toEqual(['musee', 'bains', 'tribunal', 'chenil', 'dispensaire', 'grenier']);
  });
  it('ne nomme que des décors du catalogue', () => {
    const connus = new Set(cat['props.json'].map(({ id }) => id as string));
    expect(Object.values(METIERS).flatMap(({ devant, dedans }) => [...devant, ...dedans ?? []]).filter((id) => !connus.has(id))).toEqual([]);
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
  it('ne rejoue rien sur une maison qui a son métier, un dedans tracé, ou un train à elle', () => {
    const faite = habiller([nommee('a', 'Forgeron Holz', 0, 0, 2)]);
    expect(habiller([...faite.emprises])).toMatchObject({ decors: [] });
    const maisons = [nommee('b', 'Forgeron', 0, 0, 2), nommee('c', 'Forgeron', 20, 0, 2, { genre: 'taudis' }), nommee('d', 'Forgeron', 40, 0, 2, { genre: 'dawi' })];
    const intact = habiller(maisons, ['b']);
    expect(intact.emprises.every((e, i) => e === maisons[i])).toBe(true);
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
