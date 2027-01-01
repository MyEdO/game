import { describe, expect, it, onTestFinished, vi } from 'vitest';
import { renduDePapier } from './carte.testkit';
import { creuserDesReserves, envoisDuBati, partage } from './reserves';

describe('partage', () => {
  it('rend une plage à qui la reprend, et recolle celles qui se touchent', () => {
    const p = partage(10);
    expect([p.prendre(4), p.prendre(4), p.prendre(4)]).toEqual([0, 4, undefined]);
    p.rendre(0, 4);
    expect(p.prendre(6)).toBeUndefined();
    p.rendre(4, 4);
    expect(p.prendre(10)).toBe(0);
  });
});

describe('creuserDesReserves', () => {
  const versement = (sommets: number) => ({ sommets, valeurs: [new Float32Array(3 * sommets)], indices: Uint32Array.of(0, 1, 2) });
  const reserves = () => creuserDesReserves(renduDePapier().rendu, [{ nom: 'position', par: 3, genre: 0, octets: 4, normalise: false }], 2, (reserve) => reserve);

  it('verse à la suite, et n’ouvre une réserve que si aucune n’a la place', () => {
    const r = reserves(), [a, b, c] = [50_000, 15_000, 50_000].map((n) => r.verser(versement(n)));
    expect([a.occupe.sommet, b.occupe.sommet, c.occupe.sommet]).toEqual([0, 50_000, 0]);
    expect([b.dessin === a.dessin, c.dessin === a.dessin]).toEqual([true, false]);
    a.rendre();
    expect(r.verser(versement(40_000)).dessin).toBe(a.dessin);
  });

  it('réserve des sommets entiers après une première allocation impaire', () => {
    const r = reserves();
    r.verser(versement(150_001));
    expect(r.verser(versement(3)).dessin.geometrie.getAttribute('position').count).toBe(75_001);
  });

  it('fait une réserve à la mesure de ce qui passe les autres', () => {
    expect(reserves().verser(versement(3_000_000)).dessin.geometrie.getAttribute('position').count).toBe(3_000_000);
  });

  it.each([Uint16Array, Uint32Array])('réunit les petits lots par tampon avec les indices décalés (%s)', (Indices) => {
    const horloge = vi.spyOn(performance, 'now').mockReturnValue(0);
    onTestFinished(() => { horloge.mockRestore(); });
    const appels: { octet: number; octets: Uint8Array<ArrayBuffer> }[] = [];
    const { rendu } = renduDePapier({
      bufferSubData(_: GLenum, octet: number, vue: ArrayBufferView) {
        appels.push({ octet, octets: new Uint8Array(vue.buffer, vue.byteOffset, vue.byteLength).slice() });
      },
    });
    const envois = envoisDuBati(rendu.getContext() as WebGL2RenderingContext);
    const r = creuserDesReserves(rendu, [{ nom: 'position', par: 3, genre: 0, octets: 4, normalise: false }], 2, (reserve) => reserve, envois);
    if (Indices === Uint32Array) r.verser(versement(70_000)).rendre();
    appels.length = 0;
    const a = r.verser(versement(3));
    const b = versement(3);
    b.valeurs[0] = Float32Array.from({ length: 10 }, (_, i) => i).subarray(1);
    r.verser(b);
    expect(appels).toHaveLength(0);
    a.rendre();
    expect(appels).toHaveLength(2);
    expect(new Float32Array(appels[0].octets.buffer)).toEqual(Float32Array.of(...new Float32Array(9), 1, 2, 3, 4, 5, 6, 7, 8, 9));
    expect(new Indices(appels[1].octets.buffer)).toEqual(Indices.of(0, 1, 2, 3, 4, 5));
    r.verser(versement(3));
    envois.vider();
    expect(appels.map((v) => v.octet)).toEqual([0, 0, 0, 0]);
    expect(new Indices(appels[3].octets.buffer)).toEqual(Indices.of(0, 1, 2));
  });

  it('sépare les plages disjointes, borne les envois et laisse passer les grands tableaux sans les copier', () => {
    const appels: ArrayBufferView[] = [];
    const { rendu } = renduDePapier({ bufferSubData(_: GLenum, __: number, v: ArrayBufferView) { appels.push(v); } });
    const file = envoisDuBati(rendu.getContext() as WebGL2RenderingContext), tampon = {};
    const petite = new Uint8Array(100_000), grande = new Uint8Array(600_000);
    const horloge = vi.spyOn(performance, 'now').mockReturnValue(0);
    try {
      for (let i = 0; i < 6; i++) file.verser(tampon, i * petite.length, petite);
      expect(appels.map((v) => v.byteLength)).toEqual([500_000]);
      file.verser(tampon, 0, petite);
      expect(appels).toHaveLength(2);
      horloge.mockReturnValue(20);
      file.verser(tampon, petite.length, petite);
      expect(appels).toHaveLength(3);
      file.verser(tampon, 2 * petite.length, grande);
      expect(appels).toHaveLength(5);
      expect(appels[4]).toBe(grande);
    } finally { horloge.mockRestore(); }
  });
});
