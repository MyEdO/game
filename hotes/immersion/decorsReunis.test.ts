import { BoxGeometry, BufferGeometry, type Camera, Group, Matrix4, type Mesh, MeshBasicMaterial, MeshStandardMaterial, ShaderLib, Vector3 } from 'three';
import { describe, expect, it, vi } from 'vitest';
import { oeilAuDessusDe, renduDePapier } from './carte.testkit';
import { tracerLesCellules } from './cellules';
import { DECORS, type DessinDuDecor, reunirLesDecors } from './decorsReunis';
import { reglerLaPartDuCiel } from './matieres';

const poses = (...xs: number[]) => xs.flatMap((x) => new Matrix4().makeTranslation(x, 0, 0).toArray());
const dessin = (deM = 0, aM = Infinity, matiere: DessinDuDecor['matiere'] = new MeshBasicMaterial()): DessinDuDecor => ({ geometrie: new BoxGeometry(1, 1, 1), matiere, peint: true, ombre: true, deM, aM });
interface Multiple extends Mesh { _multiDrawCount: number; _multiDrawCounts: Int32Array; _matricesTexture: { image: { data: Float32Array } }; _indirectTexture: { image: { data: Uint32Array } } }
function decors() {
  const groupe = new Group(), cellules = tracerLesCellules(), reunis = reunirLesDecors(renduDePapier().rendu, cellules, groupe), suivre = (x: number, dedansM?: number) => reunis.suivre(new Vector3(x, 0, 0), dedansM);
  const maillages = (ombre: boolean) => (groupe.children as Multiple[]).filter((m) => m.castShadow === ombre);
  const poseesDe = (m: Multiple) => Array.from(m._indirectTexture.image.data.subarray(0, m._multiDrawCount), (rang) => m._matricesTexture.image.data[16 * rang + 12]);
  /** Où sont les poses que chaque maillage dessine, vu de `vue`. */
  const vus = (vue: Camera = oeilAuDessusDe(0, 0, 5000)) => maillages(false).map((m) => {
    (m.onBeforeRender as (...a: unknown[]) => void)(null, null, vue);
    return poseesDe(m);
  });
  /** Où sont celles dont chaque ombre se dessine, puis se peint. */
  const ombres = (vue: Camera = oeilAuDessusDe(0, 0, 5000)) => maillages(true).map((m) => {
    (m.onBeforeShadow as (...a: unknown[]) => void)(null, null, null, vue);
    const portees = poseesDe(m);
    (m.onBeforeRender as (...a: unknown[]) => void)(null, null, vue);
    return [portees, poseesDe(m)];
  });
  return { cellules, reunis, suivre, vus, ombres, peints: () => maillages(false) };
}

describe('reunirLesDecors', () => {
  it('prépare une seule fois les tirages peints partagés, sans déplacer les poses', async () => {
    const { reunis, suivre, vus, peints } = decors(), premier = reunis.decor([dessin()], false), second = reunis.decor([dessin()], false);
    premier.placer(poses(4));
    const compiler = vi.fn(async () => {});
    await Promise.all([premier.preparer(compiler), second.preparer(compiler)]);
    await second.preparer(compiler);
    expect(compiler.mock.calls).toEqual([[peints()[0]]]);
    suivre(0);
    expect(vus()).toEqual([[4]]);
  });

  it('reprend le tirage rejeté sans recompiler ceux déjà prêts', async () => {
    const { reunis, peints } = decors(), decor = reunis.decor([dessin(), dessin(0, 10, new MeshBasicMaterial({ alphaTest: 0.5 }))], true);
    const compiler = vi.fn(async () => {}).mockRejectedValueOnce(new Error('interrompu'));
    await expect(decor.preparer(compiler)).rejects.toThrow('interrompu');
    await decor.preparer(compiler);
    expect(compiler).toHaveBeenCalledTimes(3);
    expect(compiler).toHaveBeenLastCalledWith(peints()[0]);
  });

  it('garde les décors que l’œil distingue, et ne dit un changement que s’il y en a un', () => {
    const { reunis, suivre, vus } = decors();
    reunis.decor([dessin(0, 300)], false).placer(poses(0, 20, 1000));
    expect([[suivre(0), vus()], [suivre(1), vus()], [suivre(5), vus()], [suivre(1000), vus()], [suivre(320), vus()]])
      .toEqual([[true, [[0, 20]]], [false, [[0, 20]]], [false, [[0, 20]]], [true, [[1000]]], [true, [[]]]]);
  });

  it('montre de près ce qui est sous un toit, et de haut ce qu’ouvre une coupe', () => {
    const { reunis, suivre, vus } = decors();
    reunis.decor([dessin()], true).placer(poses(0, 20));
    suivre(DECORS.dedansM + 1);
    expect(vus()).toEqual([[20]]);
    suivre(DECORS.dedansM + 1, 60);
    expect(vus()).toEqual([[0, 20]]);
  });

  it('dessine au loin l’ébauche d’un modèle, et le modèle de près, chaque pose une fois, sur les mêmes sommets', () => {
    const { reunis, suivre, vus, peints } = decors(), pres = dessin(0, 14), ebauche = new BufferGeometry();
    for (const [nom, a] of Object.entries(pres.geometrie.attributes)) ebauche.setAttribute(nom, a);
    ebauche.setIndex([0, 1, 2]);
    reunis.decor([pres, { ...pres, geometrie: ebauche, deM: 14, aM: 300 }], false).placer(poses(0, 19));
    const indices = (x: number) => { suivre(x); vus(); return peints().map((m) => { const { _multiDrawCounts: n, _multiDrawCount: combien } = m; return [...n.subarray(0, combien)]; }); };
    expect([indices(0), indices(9.5), indices(19)]).toEqual([[[36, 3]], [[36, 36]], [[3, 36]]]);
  });

  it('réunit les décors d’une même matière, même refaite, sépare ceux d’une autre, et n’en fait qu’une ombre', () => {
    const { reunis, suivre, vus, ombres } = decors();
    for (const [i, couleur] of [0xff0000, 0xff0000, 0x00ff00].entries()) reunis.decor([dessin(0, Infinity, new MeshBasicMaterial({ color: couleur }))], false).placer(poses(i));
    suivre(0);
    expect([vus(), ombres()]).toEqual([[[0, 1], [2]], [[[0, 1, 2], []]]]);
  });

  it('partage le programme du ciel sans réunir la lumière de la rue et celle des intérieurs', () => {
    const { reunis, suivre, vus, ombres } = decors(), auDedans = { value: 1 };
    const programmes = [true, true, false].map((abrite, i) => {
      const m = new MeshStandardMaterial();
      reglerLaPartDuCiel(m, { auDedans }, abrite);
      reunis.decor([dessin(0, Infinity, m)], false).placer(poses(i));
      const s = { uniforms: {} as Record<string, { value: number }>, fragmentShader: ShaderLib.standard.fragmentShader };
      m.onBeforeCompile(s as never, undefined as never);
      return { cle: m.customProgramCacheKey(), code: s.fragmentShader, part: s.uniforms.auDedans };
    });
    suivre(0);
    expect([vus(), ombres()]).toEqual([[[0, 1], [2]], [[[0, 1, 2], []]]]);
    expect(new Set(programmes.map((p) => p.cle)).size).toBe(1);
    expect(new Set(programmes.map((p) => p.code)).size).toBe(1);
    expect(programmes[0].code).toContain('reflectedLight.indirectDiffuse*=auDedans');
    expect(programmes[0].code).toContain('reflectedLight.indirectSpecular*=auDedans');
    auDedans.value = 0.4;
    expect(programmes.map((p) => p.part.value)).toEqual([0.4, 0.4, 1]);
  });

  it('laisse au reflet de l’eau ce que ses rides ne brouillent pas', () => {
    const { cellules, reunis, suivre, vus } = decors(), [pres, loin] = [-1, 1].map((m) => Math.round(Math.sqrt(0.75) / DECORS.dansLeReflet) + m);
    let reflet: number[][] = [];
    reunis.decor([dessin()], false).placer(poses(0, pres, loin));
    suivre(0);
    cellules.refleter(() => { reflet = vus(); });
    expect([reflet, vus()]).toEqual([[[0, pres]], [[0, pres, loin]]]);
  });

  it('ne dessine que devant l’œil, là où un décor a été porté, et plus rien d’un décor oublié', () => {
    const { reunis, suivre, vus } = decors(), porte = reunis.decor([dessin()], false), ici = oeilAuDessusDe(0, 0, 40);
    porte.placer(poses(0, 500));
    suivre(0);
    expect(vus(ici)).toEqual([[0]]);
    porte.placer(poses(500, 3));
    suivre(0);
    expect(vus(ici)).toEqual([[3]]);
    porte.oublier();
    suivre(0);
    expect(vus()).toEqual([[]]);
  });
});
