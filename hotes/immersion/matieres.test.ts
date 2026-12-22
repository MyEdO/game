import { MeshStandardMaterial, Texture } from 'three';
import { describe, expect, it } from 'vitest';
import { atmosphere } from './atmosphere';
import { imagesDuKit, imagesDuVolume, matiereDuKit, matiereDuVolume } from './matieres';

describe('images d’une matière', () => {
  it('volume : la neutre teinte par les sommets, sinon la texture non teinte, sinon les sommets seuls ; le relief et la carte ARM servis', () => {
    const presents = new Set(['a.neutre.jpg', 'a.jpg', 'a.normale.jpg', 'b.jpg', 'v.jpg', 'v.normale.jpg', 'v.arm.jpg', 'c.arm.jpg']);
    expect(imagesDuVolume('a', presents)).toEqual({ albedo: 'a.neutre.jpg', teinte: true, relief: 'a.normale.jpg', arm: null });
    expect(imagesDuVolume('b', presents)).toEqual({ albedo: 'b.jpg', teinte: false, relief: null, arm: null });
    expect(imagesDuVolume('v', presents)).toEqual({ albedo: 'v.jpg', teinte: false, relief: 'v.normale.jpg', arm: 'v.arm.jpg' });
    expect(imagesDuVolume('c', presents)).toEqual({ albedo: null, teinte: true, relief: null, arm: null });
  });

  it('kit : texturé si sa texture est servie, la neutre sous une couleur de palette', () => {
    const presents = new Set(['a.neutre.jpg', 'a.jpg', 'a.normale.jpg', 'a.arm.jpg', 'n.neutre.jpg', 'n.arm.jpg']);
    expect(imagesDuKit('a', true, presents)).toEqual({ albedo: 'a.neutre.jpg', teinte: true, relief: 'a.normale.jpg', arm: 'a.arm.jpg' });
    expect(imagesDuKit('a', false, presents)).toEqual({ albedo: 'a.jpg', teinte: false, relief: 'a.normale.jpg', arm: 'a.arm.jpg' });
    expect(imagesDuKit('n', true, presents)).toEqual({ albedo: null, teinte: true, relief: null, arm: null });
  });
});

describe('carte ARM d’une matière', () => {
  const lues = new Map<string, Texture>();
  const lire = async (fichier: string) => lues.get(fichier) ?? lues.set(fichier, new Texture()).get(fichier)!;
  const images = (arm: string | null) => ({ albedo: 'v.jpg', teinte: false, relief: null, arm });
  const volume = async (arm: string | null) => {
    const m = await matiereDuVolume('v', images(arm), lire, { atmosphere: atmosphere(), origine: { x: 0, z: 0 }, contours: [], emblemes: async () => new Texture() });
    expect(m).toBeInstanceOf(MeshStandardMaterial);
    return m as MeshStandardMaterial;
  };

  it('lit l’occlusion, la rugosité et le métal de la carte telle quelle, sur le volume et sur un kit', async () => {
    const carte = await lire('v.arm.jpg');
    for (const m of [await volume('v.arm.jpg'), await matiereDuKit(new MeshStandardMaterial({ roughness: 0.4 }), undefined, images('v.arm.jpg'), lire)]) {
      expect([m.aoMap, m.roughnessMap, m.metalnessMap]).toEqual([carte, carte, carte]);
      expect([m.roughness, m.metalness]).toEqual([1, 1]);
    }
  });

  it('sans carte, le volume garde sa rugosité et le kit la sienne, sans métal', async () => {
    const sans = await volume(null);
    const kit = await matiereDuKit(new MeshStandardMaterial({ roughness: 0.4 }), undefined, images(null), lire);
    expect([sans.aoMap, sans.roughnessMap, sans.metalnessMap, sans.metalness]).toEqual([null, null, null, 0]);
    expect([kit.roughness, kit.metalness, kit.roughnessMap]).toEqual([0.4, 0, null]);
  });
});
