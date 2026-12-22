/** Le tirage d'un générateur composé et le PNJ de scène qu'il rend, sur les générateurs de fixture et sur chacun des
 *  générateurs livrés. MyEdO/game#7489 */
import { beforeEach, describe, expect, it } from 'vitest';
import { catalogueDuBanc, catalogueDuJeu5e, ouvrirLeBanc } from './banc.testkit';
import { avecLePnj, relancer, tirer } from './generateur';
import { tableStepDef } from './cascade';
import type { SceneEntity } from './monde/scene';
import { makeRNG } from '../engine/dice';
import { collectionDuCatalogue, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { sceneEntitySchema, refusDeLEntite } from '../data/schemas/defs-scenes/scene';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import {
  AFFAIRE,
  AUTRE_ESPECE,
  AUTRE_PROFIL,
  CARRIERE,
  CARRIERE_5E,
  ESPECE,
  LIVRE_DU_GENERATEUR,
  PNJ,
  PROFIL,
  SANS_JUMELLE,
} from '../data/schemas/defs/generateurDeTest.testkit';

const CAT = catalogueAvec(LIVRE_DU_GENERATEUR);
const CAT_5E = catalogueAvec(LIVRE_DU_GENERATEUR, { regles: {}, coeur: '5e' });
const GRAINES = [1, 2, 3, 4, 5, 6, 7, 8];
const jamais = () => { throw new Error('un dé posé ne se jette pas'); };
const SANS_DE = { ...makeRNG(0), int: jamais };

beforeEach(() => { ouvrirLeBanc(); });

describe('le tirage d’un générateur', () => {
  it('la même graine rend le même tirage, et ses dés seuls en rendent les rangées', () => {
    const tirages = GRAINES.map((g) => tirer(AFFAIRE, makeRNG(g), CAT));
    expect(GRAINES.map((g) => tirer(AFFAIRE, makeRNG(g), CAT))).toEqual(tirages);
    expect(new Set(tirages.map((t) => JSON.stringify(t.des))).size).toBeGreaterThan(1);
    expect(tirages.map((t) => tirer(AFFAIRE, SANS_DE, CAT, t.des))).toEqual(tirages);
  });

  it('une étape lit l’étape antérieure pour sa table, et pour son dé, gardé naturel et ramené aux bornes de la table', () => {
    const des = { endroit: 4, ecart: 5, temoin: 1 };
    expect(tirer(AFFAIRE, SANS_DE, CAT, { lieu: 1, ...des })).toEqual({
      des: { lieu: 1, ...des }, rangees: { lieu: 'ville', endroit: 'taverne', ecart: 'fort', temoin: 'rue' },
    });
    expect(tirer(AFFAIRE, SANS_DE, CAT, { lieu: 3, ...des })).toEqual({
      des: { lieu: 3, ...des }, rangees: { lieu: 'foret', endroit: 'grotte', ecart: 'fort', temoin: 'rue' },
    });
    expect(tirer(AFFAIRE, SANS_DE, CAT, { lieu: 1, ...des, ecart: 1 }).rangees.ecart).toBe('faible');
    expect(tirer(AFFAIRE, SANS_DE, CAT, { lieu: 3, ...des, ecart: 1 }).rangees.ecart).toBe('fort');
  });

  it('relancer une étape garde le dé des autres, et relit la table qui en dépend', () => {
    const depart = tirer(AFFAIRE, SANS_DE, CAT, { lieu: 1, endroit: 4, ecart: 1, temoin: 1 });
    const relances = GRAINES.map((g) => relancer(AFFAIRE, depart.des, 'lieu', makeRNG(g), CAT));
    expect(relances.map(({ des: { lieu: _, ...autres } }) => autres)).toEqual(GRAINES.map(() => ({ endroit: 4, ecart: 1, temoin: 1 })));
    expect(new Set(relances.map((r) => `${r.rangees.lieu}/${r.rangees.endroit}/${r.rangees.ecart}`))).toEqual(new Set(['ville/taverne/faible', 'foret/grotte/fort']));
  });

  it('les tables se lisent au catalogue passé, que celui du processus ne porte pas', () => {
    expect(tableStepDef('lieu-de-fixture')).toBeUndefined();
    expect(tirer(AFFAIRE, makeRNG(1), CAT).rangees.lieu).toMatch(/^(ville|foret)$/);
    expect(() => tirer(AFFAIRE, makeRNG(1), catalogueDuBanc())).toThrow('lieu-de-fixture');
  });
});

describe('le PNJ que rend un générateur', () => {
  const aubergiste = (porte: Partial<SceneEntity>): SceneEntity => ({ id: 'aubergiste', kind: 'personnage', pos: { x: 2, y: 3 }, z: 1, ...porte });
  const GARDES = {
    label: 'Greta', dialogueId: { id: 'accueil' }, faction: { id: 'faction-de-fixture' as never }, merchant: { archetype: { id: 'armurier' as never } },
    combat: { hiddenUntilCombat: true },
  } satisfies Partial<SceneEntity>;
  const tirage = (espece: number, lieu = 1) => ({ generateur: { id: PNJ.id }, des: { espece, carriere: 1, lieu } });
  const rendu = (ent: SceneEntity, espece: number, cat: Catalogue, lieu?: number): SceneEntity => {
    const r = avecLePnj(ent, PNJ, tirage(espece, lieu), cat);
    if ('fautes' in r) throw new Error(JSON.stringify(r.fautes));
    return r.ent;
  };

  it('porte le profil standard de son espèce, sa carrière au Niveau tiré, son sexe et son tirage', () => {
    const ent = aubergiste({ creature: { id: AUTRE_PROFIL } });
    expect(rendu(ent, 1, CAT, 3)).toEqual(aubergiste({ creature: { id: PROFIL }, appearance: { species: ESPECE, sex: 'F' }, carrieres: { [CARRIERE]: 4 }, tirage: tirage(1, 3) }));
    expect(rendu(ent, 2, CAT)).toEqual(aubergiste({ creature: { id: AUTRE_PROFIL }, appearance: { species: AUTRE_ESPECE, sex: 'M' }, carrieres: { [SANS_JUMELLE]: 1 }, tirage: tirage(2) }));
  });

  it('sous le cœur 5e, sa carrière est la jumelle de la tirée, elle-même si elle n’en a pas', () => {
    const ent = aubergiste({ creature: { id: PROFIL } });
    expect([1, 2].map((face) => rendu(ent, face, CAT_5E).carrieres)).toEqual([{ [CARRIERE_5E]: 1 }, { [SANS_JUMELLE]: 1 }]);
  });

  it('une carrière que la partie n’offre pas est refusée', () => {
    const careers = LIVRE_DU_GENERATEUR['careers.json']!.map((c) => (c.id === SANS_JUMELLE ? { ...c, gatedByRule: { id: 'carrieres-crb' as const } } : c));
    const cat = catalogueAvec({ ...LIVRE_DU_GENERATEUR, 'careers.json': careers });
    expect(avecLePnj(aubergiste({ creature: { id: PROFIL } }), PNJ, tirage(2), cat)).toEqual({ fautes: [{ chemin: ['carrieres'], message: `carrière « ${SANS_JUMELLE} » hors de l’édition de la partie` }] });
  });

  it('un tirage à qui manque un dé est refusé, l’étape nommée', () => {
    expect(avecLePnj(aubergiste({ creature: { id: PROFIL } }), PNJ, { generateur: { id: PNJ.id }, des: { espece: 1, lieu: 1 } }, CAT)).toEqual({
      fautes: [{ chemin: ['tirage', 'des', 'carriere'], message: 'étape « Carrière » sans dé' }],
    });
  });

  it('ce que la scène refuse d’une entité, il le refuse', () => {
    const objetsLibres = [{ text: 'clous', count: { roll: { n: 1, sides: 6 } } }] as never;
    expect(avecLePnj(aubergiste({ creature: { id: PROFIL }, objetsLibres }), PNJ, tirage(1), CAT)).toMatchObject({ fautes: [{ chemin: ['objetsLibres', 0, 'count'] }] });
  });

  it.each<[string, Partial<SceneEntity>]>([
    ['un profil personnalisé', { statblock: { type: 'statblock' } as never }],
    ['un preset', { presetId: 'preset' }],
    ['une fiche de héros', { heros: {} as never }],
    ['une coque', { vehicule: { id: 'coque' } }],
    ['un engin', { engin: { id: 'engin' } }],
    ['des gabarits', { creature: { id: AUTRE_PROFIL }, combat: { gabarits: [{ id: 'gabarit' }] as never, hiddenUntilCombat: true } }],
    ['une tenue', { creature: { id: AUTRE_PROFIL }, appearance: { tenue: 'nu', armurePortee: true } }],
    ['des choix de carrière', { creature: { id: AUTRE_PROFIL }, carrieres: { [SANS_JUMELLE]: 2 }, talentsDeCarriere: {}, competencesDeCarriere: {}, dotationsDeCarriere: { a: 1 } }],
  ])('d’une entité à %s, il ne garde que ce que l’auteur a écrit d’autre, et la scène l’admet', (_cas, corps) => {
    const pnj = rendu(aubergiste({ ...GARDES, ...corps }), 1, CAT);
    expect(pnj).toEqual(aubergiste({
      ...GARDES, creature: { id: PROFIL }, carrieres: { [CARRIERE]: 1 }, tirage: tirage(1),
      appearance: { ...(corps.appearance ? { armurePortee: true } : {}), species: ESPECE, sex: 'M' },
    }));
    expect(refusDeLEntite(pnj, CAT)).toEqual([]);
  });

  it.each([['4e', catalogueDuBanc], ['5e', catalogueDuJeu5e]] as const)('sous le cœur %s, chaque générateur livré rend, à 3 000 graines, un PNJ que le schéma de scène admet', (_coeur, catalogue) => {
    const cat = catalogue();
    const ecarts: string[] = [];
    for (const gen of collectionDuCatalogue('generateurs', cat)) {
      const { sortie } = gen;
      if (sortie.genre !== 'pnj') continue;
      const tirages = Array.from({ length: 3000 }, (_, graine) => tirer(gen, makeRNG(graine), cat));
      for (const { des, rangees } of new Map(tirages.map((t) => [JSON.stringify(t.rangees), t])).values()) {
        const r = avecLePnj(aubergiste({ creature: { id: PROFIL } }), { ...gen, sortie }, { generateur: { id: gen.id }, des }, cat);
        const lu = 'fautes' in r ? undefined : parserSousCatalogue(sceneEntitySchema, r.ent, cat);
        if (!lu?.success) ecarts.push(`${gen.id} ${Object.values(rangees).join('/')} : ${JSON.stringify('fautes' in r ? r.fautes : lu?.error)}`);
      }
    }
    expect(ecarts).toEqual([]);
  });
});
