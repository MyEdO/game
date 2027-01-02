import { describe, expect, it } from 'vitest';
import { cat, maison, type Maison, rectangle, sceneDe } from '../../../bati.testkit';
import { batimentSchema } from '../../../data/schemas/grammaire/batiment';
import { releverLeBati } from '../bati/atelierDuMonde';
import type { Emprise } from '../scene';
import { decorsDuBati } from '../volume/passagesDuCorps';
import { logementsDe } from './logements';
import { trainDeVie } from './trainsDeVie';
import { signalementsDuBatiment } from './verifications';

const porte = { type: 'porteDeFacade' as const, modele: 'cintree' as const, cote: 2, x: 0, largeurM: 1, hauteurM: 2.1, z: 0.1, couleur: '#999183', teinte: '#70472f' };
/** La maison d'une rue de taudis, large et profonde de `taille`, et ses logements. */
const lire = (change: Partial<Maison>, [large, profond]: [number, number]) => {
  const e = maison('a', rectangle(0, 0, large, profond), [porte] as Emprise['ajouts']), batisseur: Maison = { ...(e.batisseur as Maison), genre: 'taudis', ...change };
  const scene = sceneDe(40, [{ ...e, batisseur: { ...batisseur, h: batisseur.floors * batisseur.story } }]), [b] = releverLeBati(scene, decorsDuBati(scene, cat)).batiments;
  return { b, logements: logementsDe(b, batisseur, cat) };
};
const immeuble = () => lire({ floors: 3 }, [12, 9]);

describe('logementsDe', () => {
  it('partage un immeuble de trois niveaux autour d’une cage commune à chaque niveau, aucun logement traversé', () => {
    const { b, logements } = immeuble(), { plan, ...dit } = b, communes = b.pieces!.filter((p) => p.commune);
    expect(communes.map(({ niveau, label }) => [niveau, label])).toEqual([[0, 'Entrée'], [1, 'Escalier'], [2, 'Escalier']]);
    expect(signalementsDuBatiment(b, plan)).toEqual([]);
    expect(batimentSchema.shape.locaux.safeParse(dit.locaux).success).toBe(true);
    expect([...new Set(logements.flatMap(({ niveaux }) => niveaux))]).toEqual([0, 1, 2]);
    expect(logements.every(({ niveaux, id, personnes }) => niveaux.length === 1 && id.startsWith('a|logement-') && personnes > 0)).toBe(true);
    expect(logements.flatMap(({ pieces }) => pieces).sort()).toEqual(b.pieces!.filter((p) => !p.commune).map(({ id }) => id).sort());
    expect(logements.map(({ label }) => label)).toEqual(expect.arrayContaining(['Logement du rez-de-chaussée', 'Logement du premier', 'Logement du deuxième']));
  });
  it('ferme d’un battant la porte de chaque logement sur l’escalier', () => {
    const { b } = immeuble(), cages = b.pieces!.filter((p) => p.commune);
    const auBord = ({ x, z }: { x: number; z: number }, contour: { x: number; z: number }[]) => contour.some((p, i) => {
      const q = contour[(i + 1) % contour.length], l = Math.hypot(q.x - p.x, q.z - p.z), t = ((x - p.x) * (q.x - p.x) + (z - p.z) * (q.z - p.z)) / l ** 2;
      return t > 0 && t < 1 && Math.abs((x - p.x) * (q.z - p.z) - (z - p.z) * (q.x - p.x)) / l < 0.02;
    });
    const paliers = b.passages!.flatMap((p) => (p.type === 'baie' && cages.some((c) => c.niveau === p.niveau && auBord(p, c.contour)) ? [p] : []));
    expect([cages.length, paliers.length >= cages.length]).toEqual([3, true]);
    expect(paliers.every((p) => p.battant === 'ferme')).toBe(true);
  });
  it('laisse d’un seul foyer une maison à métier et une petite maison', () => {
    for (const { b, logements } of [lire({ floors: 3, metier: 'cordonnier' }, [14, 10]), lire({ floors: 1 }, [14, 10]), lire({ floors: 2, genre: 'marchand' }, [6, 5])]) {
      expect([b.locaux, b.pieces?.some((p) => p.commune) ?? false]).toEqual([undefined, false]);
      expect(logements.map(({ id }) => id)).toEqual(['a']);
    }
  });
  it('compte les personnes d’après le sol et le train de vie, hors de l’atelier, et personne dans une remise', () => {
    for (const { aireM2, personnes } of immeuble().logements) expect(personnes).toBe(Math.max(1, Math.floor(aireM2 / trainDeVie('misere', cat).parTeteM2!)));
    const [[pauvre], [aisee], [savetier], [echoppe], [remise]] = ([{ floors: 1 }, { floors: 1, genre: 'marchand' }, { floors: 2, metier: 'cordonnier' }, { floors: 1, metier: 'cordonnier' }, { floors: 2, metier: 'remise' }] as Partial<Maison>[]).map((change) => lire(change, [8, 7]).logements);
    expect([pauvre, aisee, echoppe, remise].map(({ personnes }) => personnes)).toEqual([12, 4, 6, 0]);
    expect(savetier.personnes).toBeGreaterThanOrEqual(12);
    expect(savetier.personnes).toBeLessThan(Math.floor(savetier.aireM2 / trainDeVie('misere', cat).parTeteM2!));
  });
  it('rend les mêmes logements à chaque lecture', () => {
    expect(immeuble().logements).toEqual(immeuble().logements);
  });
});
