/**
 * Le formulaire tiré du schéma juge chaque saisie sous le catalogue que l'appelant passe (#5070, plan
 * `docs/plans/2026-11-25-composition-d-un-jeu.md`) : la valeur d'une liste d'ids saisie entière et son refus
 * (`avecLaValeur`), la clé d'un record d'ids (`recordDIds`), et l'écriture d'un porteur de l'éditeur sous le catalogue
 * de son cadre (`avecLaValeurDuPorteur`, `CadreDuPorteur.catalogue`). Fixtures : une créature et une cargaison maritime
 * présentes SEULEMENT dans le catalogue de la suite.
 */
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { avecLaValeur } from './formulaire';
import { avecLaValeurDuPorteur } from '../sceneEdit/porteurs';
import type { CadreDuPorteur, ProjetDEdition } from '../sceneEditLecture';
import { emptyNarratif } from '../monde/campaignNarratif';
import { emptyWorldMap, type MapPlace } from '../worldMap';
import { idDe, recordDIds } from '../../data/schemas/grammaire/ref';
import { catalogueDeTest, type LivreDeTest } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { lieuDeTest } from '../../engine/lieuDeTest.testkit';
import { emptyScene } from '../monde/sceneNeuve';

const CREATURE = 'creature-du-livre-de-test';
const CARGAISON = 'cargaison-du-livre-de-test';

/** La créature que seule la suite déclare. */
const creature: NonNullable<LivreDeTest['creatures.json']>[number] = {
  id: CREATURE, type: 'creatures', label: CREATURE, source: { book: 'LDB', page: 1 }, titre: null, folder: null,
  char: { B: 10 }, traits: [], optionals: [], skills: [], talents: [], trappings: [], spells: [], appearance: { species: 'humain' },
};
/** La cargaison maritime que seule la suite déclare. */
const cargaison: NonNullable<LivreDeTest['cargoes.json']>[number] = { id: CARGAISON, type: 'cargoes', label: CARGAISON, voie: 'mer', price: { printemps: 1, ete: 1, automne: 1, hiver: 1 }, source: { book: 'MDG', page: 1 } };

/** Le catalogue qui porte la créature et la cargaison de la suite ; celui qui ne porte aucune entrée. */
const AVEC = catalogueDeTest({ 'creatures.json': [creature], 'cargoes.json': [cargaison] });
const SANS = catalogueDeTest({});

describe('le formulaire juge chaque saisie sous le catalogue passé', () => {
  const schema = z.strictObject({ l: z.array(idDe('creature')).optional(), r: recordDIds('creature', z.number()).optional() });

  it('une liste d’ids saisie entière s’écrit sous le catalogue qui porte son entrée, et se refuse par le message de son parse sous un catalogue sans elle', () => {
    expect(avecLaValeur(schema, {}, ['l'], [CREATURE], () => undefined, AVEC)).toEqual({ ok: true, valeur: { l: [CREATURE] } });
    const refus = avecLaValeur(schema, {}, ['l'], [CREATURE], () => undefined, SANS);
    expect(refus).toEqual({ ok: false, refus: { regle: expect.stringContaining(CREATURE) } });
  });

  it('la clé d’un record d’ids s’offre sous le catalogue qui porte son entrée, et non sous un catalogue sans elle', () => {
    expect(avecLaValeur(schema, { r: {} }, ['r', CREATURE], 1, () => undefined, AVEC)).toEqual({ ok: true, valeur: { r: { [CREATURE]: 1 } } });
    expect(avecLaValeur(schema, { r: {} }, ['r', CREATURE], 1, () => undefined, SANS)).toEqual({ ok: false, refus: 'nonOffert' });
  });
});

describe('l’éditeur écrit la donnée d’un porteur sous le catalogue de son cadre', () => {
  const lieu: MapPlace = { id: lieuDeTest('x'), label: 'X', pos: { x: 20, y: 20 }, scene: { id: 's' }, port: { taille: 1, richesse: 1, production: [], surplus: {} } };
  const projet = { scenes: [emptyScene('s', 4, 4)], narratif: emptyNarratif(), worldMap: { ...emptyWorldMap('monde'), places: [lieu] } } as ProjetDEdition;
  const cadre = (catalogue: CadreDuPorteur['catalogue']): CadreDuPorteur => ({ scene: projet.scenes[0], projet, source: { manifeste: null, chapitres: {} }, catalogue });

  it('le surplus d’un port prend la cargaison sous le catalogue du cadre qui la porte, et non sous un catalogue sans elle', () => {
    expect(avecLaValeurDuPorteur('lieu', lieu, ['port', 'surplus', CARGAISON], 2, cadre(AVEC))).toEqual({ ok: true, valeur: { ...lieu, port: { ...lieu.port, surplus: { [CARGAISON]: 2 } } } });
    expect(avecLaValeurDuPorteur('lieu', lieu, ['port', 'surplus', CARGAISON], 2, cadre(SANS))).toEqual({ ok: false, refus: 'nonOffert' });
  });
});
