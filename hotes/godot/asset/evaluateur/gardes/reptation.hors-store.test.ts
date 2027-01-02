import { Bone, Group } from 'three';
import { describe, expect, it } from 'vitest';
import { tableTotale } from '../../../../../src/lib/tableTotale.ts';
import { empreinte } from '../../empreinte.ts';
import { ecrireGlb } from '../../glb.ts';
import { validerManifesteDeBase } from '../../manifesteDeBase.ts';
import { baseDeTest } from '../../modeles.testkit.ts';
import type { PoseDuPied } from './appuis.ts';
import { mesurerReptation, sectionsVentrales } from './reptation.ts';

const chaine = ['a', 'b', 'c', 'd', 'e'];
function cycle(dephasage = Math.PI / 3): PoseDuPied[] {
  return Array.from({ length: 25 }, (_, k) => chaine.slice(1, 4).map((pied, i): PoseDuPied => {
    const t = k / 24;
    const z = .08 * Math.sin(t * 2 * Math.PI + i * dephasage);
    const x = t - i / 3;
    return { clip: 'walk', pied, t, os: [x, .1, z], racine: [t, 0, 0], sommets: [[x, 0, z], [x, .2, z]] };
  })).flat();
}
const codes = (poses: PoseDuPied[]) => mesurerReptation(poses, 1).ecarts.map(e => e.code);

describe('reptation sur la peau abdominale', () => {
  it('suit trois sections intérieures distinctes dans l’ordre de la colonne', () => {
    const scene = new Group();
    const os = chaine.map(name => Object.assign(new Bone(), { name }));
    scene.add(os[0]);
    os.slice(1).forEach((b, i) => os[i].add(b));
    const ecarts: Parameters<typeof sectionsVentrales>[2] = [];
    expect(sectionsVentrales(chaine, scene, ecarts)).toEqual(['b', 'c', 'd']);
    expect(ecarts).toEqual([]);
    scene.add(os[3]);
    sectionsVentrales(chaine, scene, ecarts);
    expect(ecarts.map(e => e.code)).toEqual(['colonne-interrompue']);
  });
  it('mesure une onde qui avance et boucle au contact du sol', () => {
    const bilan = mesurerReptation(cycle(), 1);
    expect(bilan.ecarts).toEqual([]);
    expect(bilan.mesures[0]).toMatchObject({ vitesseAuSol: 1, direction: [1, 0], pieds: [],
      reptation: { vertebres: ['b', 'c', 'd'], contactMax: 0, derive: 0 } });
  });
  it('écarte le glissement en bloc, la peau immobile et les os immobiles', () => {
    for (const phase of [0, Math.PI]) expect(codes(cycle(phase))).toEqual(['colonne-sans-onde', 'abdomen-sans-onde']);
    expect(codes(cycle().map(p => ({ ...p, sommets: [[p.os[0], 0, 0]] })))).toEqual(['abdomen-sans-onde']);
    expect(codes(cycle().map(p => ({ ...p, os: [p.os[0], .1, 0] })))).toEqual(['colonne-sans-onde']);
  });
  it('écarte le balancement rigide même si le lacet est déphasé par rapport à la translation', () => {
    const poses = cycle().map((p, k): PoseDuPied => {
      const i = k % 3, angle = 2 * Math.PI * p.t;
      const sinus = .24 * Math.cos(angle);
      const x = p.t - i * Math.sqrt(1 - sinus ** 2) / 3;
      const z = .08 * Math.sin(angle) + i * sinus / 3;
      return { ...p, os: [x, .1, z], sommets: [[x, 0, z]] };
    });
    expect(codes(poses)).toEqual(['colonne-sans-onde', 'abdomen-sans-onde']);
  });
  it('refuse la perte d’un appui, la pénétration, une section absente ou un saut entre cycles', () => {
    const poses = cycle();
    for (const y of [.01, -.01]) expect(codes(poses.map((p, i) => i === 13 ? { ...p, sommets: [[0, y, 0], [1, .2, 0]] } : p))).toContain('ventre-hors-sol');
    expect(codes(poses.slice(1))).toEqual(['reptation-sans-surface']);
    expect(codes(poses.map(p => p.pied === 'd' ? { ...p, sommets: [] } : p))).toEqual(['reptation-sans-surface']);
    expect(codes(poses.map((p, i) => i === 0 ? { ...p, sommets: [[0, 0, .2], [0, .2, 0]] } : p))).toContain('reptation-discontinue');
  });
  it('contrôle vitesse et dérive du déplacement natif', () => {
    const poses = cycle();
    expect(codes(poses.map(p => ({ ...p, racine: [0, 0, 0] })))).toEqual(['reptation-indetectable']);
    expect(codes(poses.map(p => p.t === .5 ? { ...p, racine: [.5, 0, .02] } : p))).toEqual(['derive-de-reptation']);
    expect(mesurerReptation(poses, 2).ecarts.map(e => e.code)).toEqual(['vitesse-declaree']);
  });
});

describe('déclaration de la reptation', () => {
  const os = ['root', ...chaine];
  const avecZone = (zone: string) => ecrireGlb({
    asset: { version: '2.0' }, animations: [{ name: 'walk' }],
    nodes: [...os.map((name, i) => ({ name, children: i === os.length - 1 ? [] : [i + 1] })),
      { name: 'ventre', mesh: 0, skin: 0, extras: { zone } }],
    meshes: [{ primitives: [] }], skins: [{ joints: os.map((_, i) => i) }],
  }, null);
  const glb = avecZone('Abdomen');
  const base = baseDeTest('rampant');
  const appuis = { ...base.appuis, pieds: [], chaineDeReptation: 'colonne' };
  const rampant = {
    ...base, gabarit: undefined, prises: undefined, porteur: { espece: 'rampant', taille: 'moyenne', echelleDArt: 1 },
    os, bornesArticulaires: tableTotale(os, () => base.bornesArticulaires.root),
    zones: ['Abdomen'], chaines: { colonne: chaine }, glb: empreinte(glb), appuis,
  };
  it('réserve la vitesse nulle à un ancrage sans autre mode de locomotion', () => {
    const fixe = { ...base.appuis, pieds: [], chaineFixe: 'colonne', vitesseAuSol: 0 };
    const lire = (declaration: object) => validerManifesteDeBase({ ...rampant, appuis: declaration }, glb).ok;
    expect(lire(fixe)).toBe(true);
    const souche = avecZone('Ancrage');
    const ancre = { ...rampant, zones: ['Ancrage'], glb: empreinte(souche) };
    expect(validerManifesteDeBase({ ...ancre, appuis: fixe }, souche).ok).toBe(true);
    expect(validerManifesteDeBase(ancre, souche).ok).toBe(false);
    for (const autre of [{ vitesseAuSol: 1 }, { vitesseAuSol: -1 }, { pieds: ['root'] },
      { chaineDeSuspension: 'colonne' }, { chaineDeNage: 'colonne' }, { chaineDeReptation: 'colonne' }, { chaineFixe: 'inconnue' }]) {
      expect(lire({ ...fixe, ...autre })).toBe(false);
    }
    expect(lire({ ...appuis, vitesseAuSol: 0 })).toBe(false);
    expect(lire({ ...base.appuis, vitesseAuSol: 0 })).toBe(false);
  });
  it('accepte le mode explicite et refuse modes mixtes ou chaînes incomplètes', () => {
    expect(validerManifesteDeBase(rampant, glb)).toMatchObject({ ok: true, manifeste: { appuis } });
    for (const modif of [{ zones: ['Pieds', 'Abdomen'] }, { zones: [] }, { gabarit: base.gabarit }, { chaines: {} },
      { appuis: { ...appuis, pieds: ['root'] } }, { appuis: { ...appuis, chaineDeNage: 'colonne' } },
      { chaines: { colonne: chaine.slice(1) } }, { chaines: { colonne: [...chaine, 'c'] } }]) {
      expect(validerManifesteDeBase({ ...rampant, ...modif }, glb)).toMatchObject({
        ok: false, ecarts: expect.arrayContaining([expect.objectContaining({ ou: 'appuis.chaineDeReptation' })]),
      });
    }
  });
});
