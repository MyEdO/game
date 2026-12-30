import { describe, expect, it } from 'vitest';
import { pionDeCarriere } from '../../src/hote/galerieDesPions';
import type { Id } from '../../src/data/schemas/grammaire/ref';
import { figurine } from './figures';
import { figureTournee } from './tourner';

type Apparence = Parameters<typeof figurine>[0];
const soldat = pionDeCarriere('soldat').apparence!;
const face = (autres: Partial<Apparence> = {}) => figurine({ ...soldat, ...autres, id: 'porteur', deFace: true }, 'groupe');
const pieces = (svg: string) => [...svg.matchAll(/data-piece="([^"]+)"/g)].map(([, nom]) => nom);
const pivot = (svg: string, nom: string) => new RegExp(`data-piece="${nom}"[^>]*data-pivot="([^"]+)"`).exec(svg)![1]!.split(',').map(Number);
const couleurs = (svg: string) => [...svg.matchAll(/ (?:fill|stroke)="([^"]+)"/g)].map(([, c]) => c).sort();

describe('la face tournée', () => {
  const devant = face(), tournee = figureTournee(devant);

  it('garde chaque pièce et chaque couleur de la face, une fois', () => {
    expect(pieces(tournee).sort()).toEqual(pieces(devant).sort());
    expect(couleurs(tournee)).toEqual(couleurs(devant));
    expect(tournee.match(/<g\b/g)!.length).toBe(tournee.match(/<\/g>/g)!.length);
  });

  it('passe le bras du fond derrière le buste et laisse l’autre devant', () => {
    const noms = pieces(tournee);
    expect(noms.lastIndexOf('bras-droite')).toBeLessThan(noms.indexOf('buste'));
    expect(noms.indexOf('bras-gauche')).toBeGreaterThan(noms.indexOf('buste'));
  });

  it('avance la tête et le buste vers la droite, et donne à chaque pièce son nouveau pivot', () => {
    for (const nom of ['tete', 'buste']) expect(pivot(tournee, nom)[0]).toBeGreaterThan(pivot(devant, nom)[0] + 2);
    expect(pivot(tournee, 'main-droite')[1]).toBeLessThan(pivot(tournee, 'main-gauche')[1]);
  });

  it('déplace d’un bloc une arme rangée à la ceinture', () => {
    const armee = face({ portee: { ...soldat.portee!, portees: [{ cle: { champ: 'apparence', id: 'epee' as Id<'gardeRobe', 'apparence'> }, label: 'Épée', point: 'ceinture_g' } as never] } });
    expect(armee).toContain(' data-rigide="">');
    expect(figureTournee(armee)).not.toContain('data-rigide');
  });

  it('laisse telle quelle une bête, déjà vue de côté', () => {
    const loup = figurine({ id: 'loup', portee: undefined, forme: { corps: { id: 'loup' }, echelle: 1 }, deFace: true } as never, 'groupe');
    expect(figureTournee(loup)).toBe(loup);
  });

  it('tourne un corps dessiné d’un seul tenant, chaque membre à sa place', () => {
    const possede = figurine({ id: 'possede', portee: undefined, forme: { corps: { id: 'possede' }, echelle: 1 }, deFace: true } as never, 'groupe'), noms = pieces(figureTournee(possede));
    expect([...noms].sort()).toEqual(pieces(possede).sort());
    for (const nom of ['bras-droit', 'pince']) expect(noms.indexOf(nom), nom).toBeLessThan(noms.indexOf('buste'));
    expect(pivot(figureTournee(possede), 'tete')[0]).toBeGreaterThan(pivot(possede, 'tete')[0]! + 2);
  });
});
