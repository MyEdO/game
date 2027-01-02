import { describe, expect, it } from 'vitest';
import { emblemeDuPorteur } from './apparence/gardeRobe';
import { emblemeDe } from './equipementDessine';
import { ficheDEntite } from './monde/sceneNpc';
import { sceneEntitySchema } from '../data/schemas/defs-scenes/scene';
import { entityAppearanceSchema } from '../data/schemas/grammaire/valeurs/apparence';
import { creatures } from '../data';
import { setDataset } from '../data/overrides';
import { jugerSousCatalogue } from '../data/schemas/catalogue/references';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { composer } from '../data/schemas/catalogue/catalogue';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import { poserLeLecteurDeFaction } from '../engine/groups';
import { GUILDE, LIGUE } from '../engine/factionsDeTest.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { sourceDeLaGraine } from './rollSeam';

describe('emblème des porteurs (#3155)', () => {
  const taureau = { id: 'taureau-rouge' } as const;
  const crane = { id: 'tete-de-mort-rouge' } as const;

  it('la fiche conserve l’emblème de l’entité malgré une apparence de preset', () => {
    const ent = jugerSousCatalogue(catalogueDuProcessus(), () => sceneEntitySchema.parse({ id: 'e', kind: 'personnage', presetId: 'p', pos: { x: 1, y: 1 }, appearance: { embleme: taureau } }));
    const preset = { id: 'p', label: 'P', base: { id: 'humain' }, profil: {}, appearance: jugerSousCatalogue(catalogueDuProcessus(), () => entityAppearanceSchema.parse({ sex: 'F', embleme: crane })) };
    const ficheDeLue = (lue: ReturnType<typeof sceneEntitySchema.parse>) => ficheDEntite({ id: lue.id, kind: lue.kind, pos: lue.pos, presetId: lue.presetId, appearance: lue.appearance }, () => preset, sourceDeLaGraine);
    const fiche = ficheDeLue(ent);
    expect(emblemeDe(fiche)).toEqual(taureau);
    expect(fiche.appearanceOverride?.sex).toBe('F');
    const sansEmbleme = jugerSousCatalogue(catalogueDuProcessus(), () => sceneEntitySchema.parse({ ...ent, appearance: undefined }));
    const ficheSansEmbleme = ficheDeLue(sansEmbleme);
    expect(emblemeDe(ficheSansEmbleme)).toEqual(crane);
  });

  it('l’emblème prend la créature en repli et l’apparence du porteur en priorité', () => {
    const originales = creatures.slice();
    try {
      setDataset('creatures', originales.map(c => c.id === 'humain' ? { ...c, appearance: { ...c.appearance, embleme: taureau } } : c));
      expect(emblemeDe(combattantDeTest({ id: 'porteur', creatureId: 'humain' }))).toEqual(taureau);
      expect(emblemeDe(combattantDeTest({ id: 'porteur', creatureId: 'humain', appearanceOverride: { embleme: crane } }))).toEqual(crane);
    } finally {
      setDataset('creatures', originales);
    }
  });

  it('un membre d’une faction à emblème le porte, après l’emblème de son apparence et de sa créature (#5638)', () => {
    const cat = composer({ ...BIBLIOTHEQUE, 'factions.json': [
      { type: 'factions', id: GUILDE, label: 'La guilde', source: { book: 'livre-de-base', page: 1 }, embleme: taureau },
      { type: 'factions', id: LIGUE, label: 'La ligue', source: { book: 'livre-de-base', page: 1 } },
    ] }, { regles: {} });
    expect(emblemeDe(combattantDeTest({ id: 'pnj', faction: GUILDE }), cat)).toEqual(taureau);
    expect(emblemeDe(combattantDeTest({ id: 'pnj', faction: GUILDE, appearanceOverride: { embleme: crane } }), cat)).toEqual(crane);
    expect(emblemeDe(combattantDeTest({ id: 'pnj', faction: LIGUE }), cat)).toBeUndefined();
    const precedent = poserLeLecteurDeFaction((c) => (c.id === 'heros' ? GUILDE : c.faction));
    try {
      expect(emblemeDe(combattantDeTest({ id: 'heros' }), cat)).toEqual(taureau);
    } finally {
      poserLeLecteurDeFaction(precedent);
    }
  });

  it('un prêtre porte le symbole de son culte, après l’emblème de sa faction (#6427)', () => {
    const cat = composer({ ...BIBLIOTHEQUE, 'factions.json': [
      { type: 'factions', id: GUILDE, label: 'La guilde', source: { book: 'livre-de-base', page: 1 }, embleme: taureau },
    ], 'gods.json': [...BIBLIOTHEQUE['gods.json'] as object[],
      { type: 'gods', id: 'culte-de-test', label: 'Culte de test', source: { book: 'livre-de-base', page: 1 }, blessings: [], miracles: [], associatedSkills: ['priere'], embleme: crane },
    ] }, { regles: {} });
    const pretre = combattantDeTest({ id: 'pretre', talents: [{ talentId: 'beni', spec: 'culte-de-test', times: 1 }] });
    expect(emblemeDe(pretre, cat)).toEqual(crane);
    expect(emblemeDe({ ...pretre, faction: GUILDE }, cat)).toEqual(taureau);
    expect(emblemeDe(combattantDeTest({ id: 'laic' }), cat)).toBeUndefined();
  });

  it('un id périmé ne projette aucun emblème', () => {
    expect(emblemeDuPorteur({ id: 'embleme-perime' })).toBeUndefined();
    expect(emblemeDe(combattantDeTest({ id: 'porteur', appearanceOverride: { embleme: { id: 'embleme-perime' } } }))).toBeUndefined();
  });
});

