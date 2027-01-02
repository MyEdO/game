/**
 * #5892 — une race qu'un livre ajoute par ses documents (la race, sa nature de mutation, ses espèces et leurs tableaux
 * de tirage) donne un héros complet sous `creation-5e`, sans ligne de code : son groupe, son nom et son nom d'emprunt,
 * son âge, sa taille, ses yeux (autant de tirages que son document en porte) et ses cheveux. LDB 04 l.91 ;
 * LDB 06 l.385-452 ; LDB 19 l.76-81 ; ADE II 08 l.226
 */
import { describe, expect, it } from 'vitest';
import { documentDeRaceDeTest } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { idsDeTest } from '../../engine/idsDeTest.testkit';
import { catalogueDuBanc } from '../banc.testkit';
import { bibliothequeDe, collectionDuCatalogue } from '../../data/schemas/catalogue/catalogue';
import { composerLaComposition, texteDuRefus, type Livre } from '../../data/schemas/catalogue/composition';
import { buildHero, withSexe } from './choixDuBrouillon';
import { newDraft, withCareer, withSpecies, type CreatorDraft } from './tiragesDuBrouillon';
import { avecLePhysique } from './remplir.testkit';
import { apresLeGeste, type RubriqueDeCreation } from './pagesDeLaCreation';
import { rubriquesDeLaPage, type PageDeCreation } from './vueDeLaCreation';

const SOURCE = { book: 'livre-de-base', page: 1 };
const RACE = 'race-du-livre-de-test';
const PRETEUSE = 'race-preteuse-de-test';
const ESPECE = 'espece-du-livre-de-test';

type Entree = Readonly<Record<string, unknown>> & { readonly id: string };
type Rangee = { readonly id: string; readonly min: number; readonly max: number };

const base = catalogueDuBanc();
const bibliotheque = bibliothequeDe(base);
const documents = (fichier: string) => bibliotheque[fichier] as readonly Entree[];
const race = documentDeRaceDeTest(RACE, SOURCE);
const natureDe = (r: string) => ({ ...documents('mutation-nature.json')[0], id: `mutation-nature-${r}`, race: { id: r } });
const livre: Livre = {
  'races.json': [
    { ...race, nomDEmprunt: { id: PRETEUSE }, yeux: { ...race.yeux, tirages: 2 } },
    { ...documentDeRaceDeTest(PRETEUSE, SOURCE), maleFirstNames: ['Emprunt-m'], femaleFirstNames: ['Emprunt-f'], lastNames: ['Emprunte'] },
  ],
  'mutation-nature.json': [natureDe(RACE), natureDe(PRETEUSE)],
  'species.json': [{ ...documents('species.json')[0], id: ESPECE, refChar: { id: RACE } }],
  'especesCrb.json': [{ ...documents('especesCrb.json')[0], id: ESPECE }],
  'especes-aleatoires.json': documents('especes-aleatoires.json').map((d) => ({
    ...d,
    id: `${d.id}-${RACE}`,
    entries: (d.entries as readonly Rangee[]).flatMap((r, i) => (i === 0 ? [{ ...r, max: r.max - 1 }, { id: ESPECE, min: r.max, max: r.max }] : [r])),
  })),
};
const composition = composerLaComposition(bibliotheque, { regles: { ...base.composition.regles, 'creation-5e': true }, livre });
if (!composition.ok) throw new Error(composition.refus.map(texteDuRefus).join('\n'));
const cat = composition.catalogue;

const page = (d: CreatorDraft, p: PageDeCreation) => rubriquesDeLaPage(d, p, undefined, cat);
const rubrique = (rubriques: RubriqueDeCreation[], id: string) => rubriques.find((r) => r.id === id);
const geste = (d: CreatorDraft, id: string) => {
  const r = rubrique(page(d, 'details'), id);
  if (r?.genre !== 'geste') throw new Error(`Le geste « ${id} » doit s’offrir`);
  return r;
};

describe('#5892 — une race ajoutée par un livre donne un héros complet sous `creation-5e`', () => {
  const brouillon = withSexe(withSpecies(newDraft(4242, cat), ESPECE), 'F');

  it('le livre est accepté par la composition, nom d’emprunt et tirages des yeux compris, et la création suit la 5e', () => {
    expect(composition.ok).toBe(true);
    expect(brouillon.procedure).toBe('5e');
  });

  it('ses espèces s’offrent sous le libellé de groupe de son document', () => {
    const famille = rubrique(page(brouillon, 'species'), 'famille');
    if (famille?.genre !== 'choix') throw new Error('La page de l’espèce doit offrir la race');
    expect(famille.options.find((o) => o.choisie)).toMatchObject({ genre: 'nom', nom: `Groupe ${RACE}` });
  });

  it('elle offre son nom et son nom d’emprunt, chacun à sa race et tiré à sa banque', () => {
    expect(geste(brouillon, 'nom').donnees).toEqual({ genre: 'nom', race: `Individu ${RACE}` });
    expect(geste(brouillon, 'nom-d-emprunt').donnees).toEqual({ genre: 'nom', race: `Individu ${PRETEUSE}` });
    expect(apresLeGeste(brouillon, geste(brouillon, 'nom').geste, cat).label).toBe('Prenom-f Nom');
    expect(apresLeGeste(brouillon, geste(brouillon, 'nom-d-emprunt').geste, cat).label).toBe('Emprunt-f Emprunte');
  });

  it('le héros bâti porte son nom, son âge, sa taille, ses deux couleurs d’yeux et ses cheveux, tirés au document', () => {
    const carriere = collectionDuCatalogue('careers', cat)[0].id;
    const d = avecLePhysique(apresLeGeste(withCareer(brouillon, carriere), geste(brouillon, 'nom').geste, cat), cat);
    const heros = buildHero(d, idsDeTest, undefined, cat);
    const yeux = { id: 'yeux-de-test', colonne: RACE };
    expect(heros.label).toBe('Prenom-f Nom');
    expect(heros.details).toMatchObject({ yeux: [yeux, yeux], cheveux: { id: 'cheveux-de-test', colonne: RACE } });
    expect(heros.details?.age).toBeGreaterThanOrEqual(21);
    expect(heros.details?.age).toBeLessThanOrEqual(30);
    expect(heros.details?.height).toBeGreaterThanOrEqual(151);
    expect(heros.details?.height).toBeLessThanOrEqual(160);
  });
});
