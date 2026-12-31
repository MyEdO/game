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
const couleurs = (svg: string) => new Set([...svg.matchAll(/ (?:fill|stroke)="([^"]+)"/g)].map(([, c]) => c).filter((c) => c !== 'none'));

const creature = (id: string) => figurine({ id, portee: undefined, forme: { corps: { id }, echelle: 1 }, deFace: true } as never, 'groupe');
const sansPerte = (svg: string) => { const tournee = figureTournee(svg); expect(tournee).not.toBe(svg); expect(pieces(tournee).sort()).toEqual(pieces(svg).sort()); return tournee; };

describe('la face tournée', () => {
  const devant = face(), tournee = figureTournee(devant);

  it('garde chaque pièce de la face une fois, et toutes ses couleurs', () => {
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
    for (const id of ['loup', 'furie-du-chaos']) expect(figureTournee(creature(id)), id).toBe(creature(id));
  });

  it('tourne un corps dessiné d’un seul tenant, chaque membre à sa place', () => {
    const possede = creature('possede'), noms = pieces(sansPerte(possede));
    for (const nom of ['bras-droit', 'pince']) expect(noms.indexOf(nom), nom).toBeLessThan(noms.indexOf('buste'));
    expect(pivot(figureTournee(possede), 'tete')[0]).toBeGreaterThan(pivot(possede, 'tete')[0]! + 2);
  });

  it('tourne une troupe figure par figure, sans perdre ce qui n’est à aucune', () => {
    const charrette = creature('charrette-a-cadavres'), tournee = sansPerte(charrette);
    expect(pivot(tournee, 'roue')).toEqual(pivot(charrette, 'roue'));
    for (const nom of ['tete-1', 'tete-2']) expect(pivot(tournee, nom)[0], nom).toBeGreaterThan(pivot(charrette, nom)[0] + 2);
  });

  it('laisse derrière le bras du fond les ailes, et devant le corps l’arme qui le barre', () => {
    const ailes = pieces(sansPerte(creature('seigneur-du-changement-exalte-de-tzeentch')));
    expect(ailes.indexOf('aile-droite')).toBeLessThan(ailes.indexOf('bras-droite'));
    const hough = pieces(sansPerte(creature('fr-hough-mournbreath')));
    expect(hough.indexOf('main-droite')).toBeGreaterThan(hough.lastIndexOf('buste'));
  });

  it('laisse devant une figure la petite créature dessinée devant elle, et sa jupe devant ses jambes', () => {
    const grand = pieces(sansPerte(creature('grand-immonde-exalte-de-nurgle')));
    expect(grand.indexOf('corps-3')).toBeGreaterThan(grand.lastIndexOf('buste'));
    const sirene = pieces(sansPerte(creature('sirene')));
    expect(sirene.indexOf('jupe')).toBeGreaterThan(sirene.indexOf('jambe-droite'));
  });

  it('passe devant l’épaulière l’arme que lève le bras du fond, et devant la coiffe le nez qui en sort', () => {
    const thane = pieces(figureTournee(figurine({ ...pionDeCarriere('thane').apparence!, id: 'porteur', deFace: true }, 'groupe')));
    expect(thane.indexOf('arme-droite')).toBeGreaterThan(thane.indexOf('epaules'));
    const tete = (svg: string) => svg.slice(svg.indexOf('data-piece="tete"')), gobelin = tete(sansPerte(face({ portee: { ...soldat.portee!, portees: [{ cle: { champ: 'tete', id: 'gobelin' as Id<'gardeRobe', 'tete'> }, label: 'Tête de gobelin' } as never] } })));
    expect(gobelin.lastIndexOf('data-visage="nez"')).toBeGreaterThan(gobelin.lastIndexOf('data-visage="oeil"'));
  });

  it('laisse de côté la monture d’un cavalier et le corps d’un centaure', () => {
    const cavalier = figurine({ ...pionDeCarriere('chevaucheur-de-blaireau').apparence!, id: 'porteur', deFace: true }, 'groupe'), noms = pieces(sansPerte(cavalier));
    const monture = (svg: string) => /data-piece="monture"[^>]*>(.*?)<g data-piece/s.exec(svg)![1];
    expect(monture(figureTournee(cavalier))).toBe(monture(cavalier));
    expect(noms.indexOf('bras-droite')).toBeGreaterThan(noms.indexOf('monture'));
    expect(noms.filter((nom) => nom.startsWith('jambe') || nom === 'bassin'), 'la monture dessine les jambes de son cavalier').toEqual([]);
    const centaure = creature('centigor');
    expect(pivot(sansPerte(centaure), 'corps')).toEqual(pivot(centaure, 'corps'));
  });
});
