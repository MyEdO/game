import { Bone, Float32BufferAttribute, Group, Matrix4, Skeleton, SkinnedMesh } from 'three';
import { expect, it } from 'vitest';
import { empreinte } from '../../empreinte.ts';
import { ecrireGlb } from '../../glb.ts';
import { validerManifesteDeBase } from '../../manifesteDeBase.ts';
import { baseDeTest } from '../../modeles.testkit.ts';
import { suivreLesAppuis } from './locomotion.ts';

function suiviDeSurface(osDuFlanc: number, suspendu = false) {
  const base = baseDeTest('nageur');
  const scene = new Group();
  const os = ['root', 'axe', 'bout'].map(name => Object.assign(new Bone(), { name }));
  scene.add(os[0]);
  os[0].add(os[1]);
  os[1].add(os[2]);
  const peau = (name: string, index: number) => {
    const m = new SkinnedMesh();
    m.name = name;
    m.skeleton = new Skeleton(os);
    m.geometry.setAttribute('skinIndex', new Float32BufferAttribute([index, 0, 0, 0], 4));
    m.geometry.setAttribute('skinWeight', new Float32BufferAttribute([1, 0, 0, 0], 4));
    return m;
  };
  const flanc = peau('Flancs', osDuFlanc), tete = peau('Tete', 2);
  const glb = ecrireGlb({
    asset: { version: '2.0' }, animations: [{ name: 'walk' }],
    nodes: [{ name: 'root', children: [1] }, { name: 'axe', children: [2] }, { name: 'bout' },
      ...[flanc, tete].map(m => ({ name: m.name, mesh: 0, skin: 0, extras: { zone: m.name } }))],
    meshes: [{ primitives: [] }], skins: [{ joints: [0, 1, 2] }],
  }, null);
  const bornes = base.bornesArticulaires.root;
  const verdict = validerManifesteDeBase({
    ...base, glb: empreinte(glb), os: os.map(b => b.name), gabarit: undefined, prises: undefined,
    porteur: { espece: 'nageur', taille: 'moyenne', echelleDArt: 1 },
    bornesArticulaires: { root: bornes, axe: bornes, bout: bornes },
    zones: ['Tete', 'Flancs'], chaines: { caudale: ['axe', 'bout'] },
    appuis: { ...base.appuis, pieds: [], ...(suspendu ? { chaineDeSuspension: 'caudale' } : { chaineDeNage: 'caudale' }), vitesseAuSol: 1 },
  }, glb);
  if (!verdict.ok) throw new Error(JSON.stringify(verdict.ecarts));
  const suivi = suivreLesAppuis(verdict.manifeste, [flanc, tete], m => m.name, scene, 'root', 1, []);
  if (suspendu) {
    // Corps rigide tournant autour de sa racine. Le pan décrit 10 cm en coordonnées monde.
    for (const [t, angle] of [0, .1, 0].entries()) {
      const repere = new Matrix4().makeRotationY(angle).setPosition(0, 1, t);
      const bout = repere.clone().multiply(new Matrix4().makeTranslation(1, 0, 0));
      suivi.echantillon({
        t, clip: base.clips.marche,
        os: new Map([['root', repere], ['bout', bout]]),
        positions: new Map([flanc, tete].map(m => [m, new Float32Array(bout.elements.slice(12, 15))])),
      });
    }
    return suivi.mesurer(.8);
  }
  for (const [k, x] of [0, .08, 0, -.08, 0].entries()) {
    const t = k / 4;
    suivi.echantillon({
      t, clip: base.clips.marche,
      os: new Map([['root', new Matrix4().makeTranslation(0, 0, t)], ['bout', new Matrix4().makeTranslation(x, 0, t)]]),
      positions: new Map([[flanc, new Float32Array([osDuFlanc === 2 ? x : 0, 0, t])], [tete, new Float32Array([x, 0, t])]]),
    });
  }
  return suivi.mesurer();
}

it('exige un battement sur la surface des flancs quand le nageur n’a pas de nageoires', () => {
  expect(suiviDeSurface(0).ecarts.map(e => e.code)).toContain('nage-sans-surface');
  const conforme = suiviDeSurface(2);
  expect(conforme.ecarts).toEqual([]);
  expect(conforme.mesures[0].nage?.battement).toBe(.08);
});

it('refuse la suspension portée uniquement par le lacet de la racine', () => {
  expect(suiviDeSurface(2, true).ecarts.map(e => e.code)).toContain('suspension-rigide');
});
