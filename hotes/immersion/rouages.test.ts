import { Group, Mesh, MeshStandardMaterial, ShaderLib } from 'three';
import { describe, expect, it } from 'vitest';
import { estTournant, faireTourner } from './rouages';

describe('ce qui tourne d’un décor', () => {
  it('est ce que porte le nœud `tourne` du modèle, ses primitives comprises', () => {
    const modele = new Group(), noeud = new Group(), anneau = new Mesh(), pied = new Mesh();
    noeud.name = 'tourne';
    pied.name = 'laiton';
    modele.add(noeud.add(anneau), pied);
    expect([noeud, anneau, pied, modele].map(estTournant)).toEqual([true, true, false, false]);
  });

  it('tourne ses sommets et ses normales à l’horloge partagée', () => {
    const matiere = new MeshStandardMaterial(), clock = { value: 3 };
    faireTourner(matiere, { clock });
    const s = { uniforms: {}, vertexShader: ShaderLib.standard.vertexShader, fragmentShader: '' };
    matiere.onBeforeCompile(s as never, undefined as never);
    expect((s.uniforms as { clock: unknown }).clock).toBe(clock);
    expect(s.vertexShader).toContain('* transformed.xz');
    expect(s.vertexShader).toContain('* objectNormal.xz');
  });
});
