import { describe, expect, it } from 'vitest';
import { emblemeDuPorteur } from './index';
import { emblemeDe } from './equipementDessine';
import { ficheDEntite } from './monde/sceneNpc';
import { sceneEntitySchema } from '../data/schemas/defs-scenes/scene';
import { entityAppearanceSchema } from '../data/schemas/grammaire/valeurs';
import { creatures } from '../data';
import { setDataset } from '../data/overrides';
import { jugerSousCatalogue } from '../data/schemas/catalogue/references';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { composer } from '../data/schemas/catalogue/catalogue';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import { poserLeLecteurDeFaction } from '../engine/groups';
import { GUILDE, LIGUE } from '../engine/factionsDeTest.testkit';

describe('emblème des porteurs (#3155)', () => {
  const taureau = { id: 'taureau-rouge' } as const;
  const crane = { id: 'tete-de-mort-rouge' } as const;

  it('la fiche conserve l’emblème de l’entité malgré une apparence de preset', () => {
    const ent = jugerSousCatalogue(catalogueDuProcessus(), () => sceneEntitySchema.parse({ id: 'e', kind: 'personnage', presetId: 'p', pos: { x: 1, y: 1 }, appearance: { embleme: taureau } }));
    const preset = { id: 'p', label: 'P', base: { id: 'humain' }, profil: {}, apparence: jugerSousCatalogue(catalogueDuProcessus(), () => entityAppearanceSchema.parse({ sex: 'F', embleme: crane })) };
    const ficheDeLue = (lue: ReturnType<typeof sceneEntitySchema.parse>) => ficheDEntite({ id: lue.id, kind: lue.kind, pos: lue.pos, presetId: lue.presetId, appearance: lue.appearance }, () => preset);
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
      expect(emblemeDe({ id: 'porteur', creatureId: 'humain' })).toEqual(taureau);
      expect(emblemeDe({ id: 'porteur', creatureId: 'humain', appearanceOverride: { embleme: crane } })).toEqual(crane);
    } finally {
      setDataset('creatures', originales);
    }
  });

  it('un membre d’une faction à emblème le porte, après l’emblème de son apparence et de sa créature (#5638)', () => {
    const cat = composer({ ...BIBLIOTHEQUE, 'factions.json': [
      { type: 'factions', id: GUILDE, label: 'La guilde', source: { book: 'livre-de-base', page: 1 }, embleme: taureau },
      { type: 'factions', id: LIGUE, label: 'La ligue', source: { book: 'livre-de-base', page: 1 } },
    ] }, { regles: {} });
    expect(emblemeDe({ id: 'pnj', faction: GUILDE }, cat)).toEqual(taureau);
    expect(emblemeDe({ id: 'pnj', faction: GUILDE, appearanceOverride: { embleme: crane } }, cat)).toEqual(crane);
    expect(emblemeDe({ id: 'pnj', faction: LIGUE }, cat)).toBeUndefined();
    const precedent = poserLeLecteurDeFaction((c) => (c.id === 'heros' ? GUILDE : c.faction));
    try {
      expect(emblemeDe({ id: 'heros' }, cat)).toEqual(taureau);
    } finally {
      poserLeLecteurDeFaction(precedent);
    }
  });

  it('un id périmé ne projette aucun emblème', () => {
    expect(emblemeDuPorteur({ id: 'embleme-perime' })).toBeUndefined();
    expect(emblemeDe({ id: 'porteur', appearanceOverride: { embleme: { id: 'embleme-perime' } } })).toBeUndefined();
  });
});

