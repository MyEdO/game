import { describe, it, expect } from 'vitest';
import { lumiereDeLaScene } from './lumiereDeLaScene';
import { catalogueDuBanc } from './banc.testkit';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { sceneLightField } from './visionState';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { emptyScene, type Scene } from './monde/scene';
import { MISSING_TONE } from './monde/volume/missing';
import { couleurDeMatiere } from './monde/volume/matieres';
import { posesDesDecors } from './monde/volume/volume';
import type { Combatant } from '../engine/types';

const cat = catalogueDeTest(livreDe(catalogueDuBanc()));
const ambiance = cat['ambiance.json'];
const MIDI = 12 * 60;
const MINUIT = 0;

function etat(scene: Scene, gameTime: number, lightLevel: number | null = null) {
  return { scene, battle: null, party: [], meneurChoisi: null, partyPos: { x: 0, y: 0 }, gameTime, lightLevel, explored: {} };
}

describe('lumiereDeLaScene', () => {
  it('la même vue reçoit le fond tactique du catalogue fourni', () => {
    const scene = emptyScene('lumiere-privee', 4, 4);
    const autre = catalogueDeTest({ ...livreDe(cat), 'ambiance.json': { ...ambiance, iso: { ...ambiance.iso, stageBg: '#173647' } } });
    expect(lumiereDeLaScene(etat(scene, MIDI), 'tactique', cat).brume.couleur).toBe(ambiance.iso.stageBg);
    expect(lumiereDeLaScene(etat(scene, MIDI), 'tactique', autre).brume.couleur).toBe('#173647');
  });
  it('le lever du soleil suit l’aube du catalogue de la scène', () => {
    const livre = livreDe(cat);
    const aubeTardive = catalogueDeTest({ ...livre, 'calendarPhases.json': cat['calendarPhases.json'].map((phase) =>
      phase.id === 'aube' ? { ...phase, seuil: 7 * 60 } : phase,
    ) });
    const scene = emptyScene('aube-privee', 4, 4);
    const vue = etat(scene, 6 * 60);
    expect(lumiereDeLaScene(vue, 'immersion', cat).soleil?.vers.y).toBeGreaterThan(0);
    expect(lumiereDeLaScene(vue, 'immersion', aubeTardive).soleil).toBeNull();
  });

  it('le même luminaire privé éclaire le rendu et le champ du jeu sous le catalogue qui le définit', () => {
    const feu = { ...entreeDe('props', 'feu-camp', cat)!, id: 'feu-prive-de-la-scene' };
    const livre = livreDe(cat);
    const avec = catalogueDeTest({ ...livre, 'props.json': [feu] });
    const sans = catalogueDeTest({ ...livre, 'props.json': [{ ...feu, light: undefined }] });
    const scene = emptyScene('luminaire-prive', 4, 4);
    scene.entities = [{ id: 'lampe', kind: 'prop', pos: { x: 1, y: 1 }, decor: { id: feu.id } }];
    const vue = etat(scene, MINUIT, 0);
    expect(lumiereDeLaScene(vue, 'tactique', avec).sources.map((source) => source.cle)).toEqual(['posee/lampe']);
    expect(sceneLightField({ ...vue, catalogue: avec }).light.at(1, 1)).toBeGreaterThan(0);
    expect(posesDesDecors(scene, avec).find((pose) => pose.entId === 'lampe')?.luminaire).toBe(true);
    expect(lumiereDeLaScene(vue, 'tactique', sans).sources).toEqual([]);
    expect(sceneLightField({ ...vue, catalogue: sans }).light.at(1, 1)).toBe(0);
    expect(posesDesDecors(scene, sans).find((pose) => pose.entId === 'lampe')?.luminaire).toBeUndefined();
    expect(lumiereDeLaScene(vue, 'tactique', avec).sources).toHaveLength(1);
  });

  it('un extérieur à midi : un soleil au-dessus de l’horizon, un ciel en immersion, une ambiante de jour', () => {
    const s = emptyScene('scene-test', 4, 4);
    const l = lumiereDeLaScene(etat(s, MIDI), 'immersion');
    expect(l.soleil?.vers.y).toBeGreaterThan(0.5);
    expect(l.soleil!.energie).toBeGreaterThan(0);
    expect(l.ciel).not.toBeNull();
    expect(l.ambiante.energie).toBeGreaterThan(lumiereDeLaScene(etat(s, MINUIT), 'tactique').ambiante.energie);
  });

  it('un extérieur à minuit : aucun soleil, un ciel plus sombre qu’à midi', () => {
    const s = emptyScene('scene-test', 4, 4);
    const nuit = lumiereDeLaScene(etat(s, MINUIT), 'immersion');
    expect(nuit.soleil).toBeNull();
    const clarte = (hex: string) => parseInt(hex.slice(1, 3), 16) + parseInt(hex.slice(3, 5), 16) + parseInt(hex.slice(5, 7), 16);
    expect(clarte(nuit.ciel!.zenith)).toBeLessThan(clarte(lumiereDeLaScene(etat(s, MIDI), 'immersion').ciel!.zenith));
  });

  it('un intérieur : ni soleil ni ciel, la brume d’intérieur', () => {
    const s: Scene = { ...emptyScene('scene-test', 4, 4), ambiance: 'interieur' };
    const l = lumiereDeLaScene(etat(s, MIDI), 'immersion');
    expect(l.soleil).toBeNull();
    expect(l.ciel).toBeNull();
    expect(l.brume.finCases).toBeLessThan(lumiereDeLaScene(etat(emptyScene('scene-test', 4, 4), MIDI), 'immersion').brume.finCases);
  });

  it('la brume s’épaissit à la courbe de la profondeur du lieu, dehors comme dedans', () => {
    const dehors = lumiereDeLaScene(etat(emptyScene('scene-test', 4, 4), MIDI), 'immersion');
    const dedans = lumiereDeLaScene(etat({ ...emptyScene('scene-test', 4, 4), ambiance: 'interieur' }, MIDI), 'immersion');
    expect([dehors.brume.courbe, dedans.brume.courbe]).toEqual([ambiance.pov.depth.outdoor.fogGamma, ambiance.pov.depth.indoor.fogGamma]);
  });

  it('dehors, l’ambiante est la moyenne du ciel, de son zénith à son horizon', () => {
    const { ambiante, ciel } = lumiereDeLaScene(etat(emptyScene('scene-test', 4, 4), MIDI), 'immersion');
    const canaux = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    const [z, h] = [canaux(ciel!.zenith), canaux(ciel!.horizon)];
    canaux(ambiante.couleur).forEach((c, i) => expect(Math.abs(c - (z[i] + h[i]) / 2)).toBeLessThanOrEqual(1));
  });

  it('en plein jour, le soleil et l’ambiante ensemble ne dépassent pas le blanc de l’écran', () => {
    const { soleil, ambiante, blanc } = lumiereDeLaScene(etat(emptyScene('scene-test', 4, 4), MIDI), 'immersion');
    expect(soleil!.energie + ambiante.energie).toBeLessThanOrEqual(blanc);
    expect(soleil!.energie + ambiante.energie).toBeGreaterThan(0.9 * blanc);
  });

  it('la pluie voile le soleil et teinte le ciel', () => {
    const clair = lumiereDeLaScene(etat(emptyScene('scene-test', 4, 4), MIDI), 'immersion');
    const pluie = lumiereDeLaScene(etat({ ...emptyScene('scene-test', 4, 4), weather: 'pluie' }, MIDI), 'immersion');
    expect(pluie.soleil!.energie).toBeLessThan(clair.soleil!.energie);
    expect(pluie.ciel!.zenith).not.toBe(clair.ciel!.zenith);
  });

  it('une mise en scène de ténèbres éteint le soleil et ramène l’ambiante à son plancher', () => {
    const s = emptyScene('scene-test', 4, 4);
    const l = lumiereDeLaScene(etat(s, MIDI, 0), 'tactique');
    expect(l.soleil!.energie).toBe(0);
    expect(l.ambiante.energie).toBeLessThan(lumiereDeLaScene(etat(s, MIDI), 'tactique').ambiante.energie);
  });

  it('en immersion, la brume part de l’œil et la brume de la météo la resserre', () => {
    const clair = emptyScene('scene-test', 4, 4);
    const brouillard: Scene = { ...clair, weather: 'brouillard' };
    const tactique = lumiereDeLaScene(etat(brouillard, MIDI), 'tactique');
    const immersion = lumiereDeLaScene(etat(brouillard, MIDI), 'immersion');
    expect(tactique.brume.depuisLOeil).toBe(false);
    expect(immersion.brume.depuisLOeil).toBe(true);
    expect(immersion.brume.finCases).toBeLessThan(tactique.brume.finCases);
    expect(immersion.brume.debutCases).toBeLessThan(tactique.brume.debutCases);
    expect(lumiereDeLaScene(etat(clair, MIDI), 'immersion').brume.finCases).toBe(lumiereDeLaScene(etat(clair, MIDI), 'tactique').brume.finCases);
  });

  it('en immersion sous un toit, la brume d’intérieur, que la météo ne resserre pas', () => {
    const s: Scene = { ...emptyScene('scene-test', 8, 8), weather: 'brouillard' };
    s.architecture = [{ id: 'maison', label: 'Maison', style: { id: 'maison' }, storeys: [], facades: [], masses: [{ id: 'toit', z: 0, footprint: [{ x: 2, y: 2, w: 3, h: 3 }], levels: 1, profile: 'gable', ridge: 'x', pitchDeg: 45, material: { id: 'tuile' } }] }];
    const dessous = lumiereDeLaScene({ ...etat(s, MIDI), partyPos: { x: 3, y: 3 } }, 'immersion');
    const dehors = lumiereDeLaScene({ ...etat(s, MIDI), partyPos: { x: 6, y: 6 } }, 'immersion');
    const salle = lumiereDeLaScene(etat({ ...emptyScene('scene-test', 4, 4), ambiance: 'interieur' }, MIDI), 'immersion');
    expect([dessous.brume.couleur, dessous.brume.finCases]).toEqual([salle.brume.couleur, salle.brume.finCases]);
    expect(dehors.brume.couleur).not.toBe(salle.brume.couleur);
  });

  it('un ton de lumière hors catalogue se voit au ton d’alarme, sans emprunter la flamme', () => {
    const s = emptyScene('scene-test', 4, 4);
    s.entities = [{ id: 'lampe', kind: 'prop', pos: { x: 1, y: 1 }, light: { radiusM: 4, tone: 'forge-de-neant' } }];
    const [source] = lumiereDeLaScene(etat(s, MIDI), 'tactique').sources;
    expect(source.couleur).toBe(MISSING_TONE);
    expect(source.scintillement).toBeNull();
  });

  it('chaque source posée porte la clé de son décor, la même quand le groupe a marché (#3947)', () => {
    const s = emptyScene('scene-test', 6, 4);
    s.entities = [
      { id: 'lampe', kind: 'prop', pos: { x: 1, y: 1 }, light: { radiusM: 4 } },
      { id: 'brasero', kind: 'prop', pos: { x: 4, y: 2 }, light: { radiusM: 4 } },
    ];
    const cles = (partyPos: { x: number; y: number }) => lumiereDeLaScene({ ...etat(s, MIDI), partyPos }, 'tactique').sources.map((source) => source.cle);
    expect(cles({ x: 0, y: 0 })).toEqual(['posee/lampe', 'posee/brasero']);
    expect(cles({ x: 3, y: 3 })).toEqual(['posee/lampe', 'posee/brasero']);
  });

  it('une source portée porte la clé de son porteur, `portee/<id>` (#3811)', () => {
    const porteur = { id: 'mage', kind: 'heros', pos: { x: 1, y: 1 }, wounds: { current: 10, max: 10 }, conditions: [], traits: [], talents: [], activeEffects: [{ light: { radiusM: 6 } }] } as unknown as Combatant;
    const { sources } = lumiereDeLaScene({ ...etat(emptyScene('scene-test', 4, 4), MIDI), party: [porteur] }, 'tactique');
    expect(sources.map((source) => source.cle)).toEqual(['portee/mage']);
  });

  it('hors de l’immersion, ni ciel ni brume du lieu : le fond et la brume sont la pénombre du hors-carte (#4392)', () => {
    const tactique = lumiereDeLaScene(etat(emptyScene('scene-test', 4, 4), MIDI), 'tactique');
    expect(tactique.ciel).toBeNull();
    expect(tactique.brume.couleur).toBe(ambiance.iso.stageBg);
    expect(lumiereDeLaScene(etat(emptyScene('scene-test', 4, 4), MIDI), 'plateau').brume.couleur).toBe(ambiance.iso.stageBg);
  });

  it('le hors-carte prolonge le terrain marchable le plus fréquent du bord, fondu hors de l’immersion seule (#4392)', () => {
    const s = emptyScene('scene-test', 5, 4);
    const pose = (x: number, y: number, terrain: string) => { s.layers[0].tiles[y * 5 + x] = terrain; };
    for (let x = 0; x < 5; x++) pose(x, 0, 'route');
    pose(0, 1, 'route');
    for (let x = 1; x < 4; x++) pose(x, 3, 'eau');
    for (let x = 1; x < 4; x++) for (let y = 1; y < 3; y++) pose(x, y, 'pave');
    const tactique = lumiereDeLaScene(etat(s, MIDI), 'tactique');
    expect(tactique.horsCarte.sol).toEqual({ matiere: 'terrain--route', couleur: couleurDeMatiere({ domain: 'terrain', id: 'route' }) });
    expect(tactique.horsCarte.fonduCases).toBeGreaterThan(0);
    expect(lumiereDeLaScene(etat(s, MIDI), 'immersion').horsCarte.fonduCases).toBeNull();
  });

  it('le vantail d’une porte au bord n’est pas le sol du hors-carte (#4392)', () => {
    const enceinte = emptyScene('scene-test', 4, 4);
    enceinte.layers[0].tiles = enceinte.layers[0].tiles.map((_, i) => (i === 4 ? 'porte' : i % 4 === 0 || i % 4 === 3 || i < 4 || i > 11 ? 'mur' : 'sable'));
    expect(lumiereDeLaScene(etat(enceinte, MIDI), 'tactique').horsCarte.sol).toBeNull();
  });

  it('le hors-carte n’a pas de sol en intérieur, ni sans case marchable au bord (#4392)', () => {
    const salle: Scene = { ...emptyScene('scene-test', 4, 4), ambiance: 'interieur' };
    expect(lumiereDeLaScene(etat(salle, MIDI), 'tactique').horsCarte.sol).toBeNull();
    const ile = emptyScene('scene-test', 3, 3);
    ile.layers[0].tiles = ile.layers[0].tiles.map((_, i) => (i === 4 ? 'herbe' : 'eau'));
    expect(lumiereDeLaScene(etat(ile, MIDI), 'tactique').horsCarte.sol).toBeNull();
  });
});
