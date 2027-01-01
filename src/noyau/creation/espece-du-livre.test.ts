/**
 * #5216 — une espèce qu'un livre ajoute avec une liste de Compétences plus courte que les quotas de sa procédure : les
 * quotas se plafonnent à sa liste, les +5 d'abord (`quotasDEspece`), et ses Traits suivent sa procédure, ceux
 * d'`especesCrb.json` sous `creation-5e`, ceux de `species.json` sous la 4e (`especeDuModele`). LDB 06 l.168 ;
 * CRB 008 l.59 ; CRB 102 l.13
 */
import { describe, expect, it } from 'vitest';
import { idsDeTest } from '../../engine/idsDeTest.testkit';
import { catalogueDuBanc } from '../banc.testkit';
import { bibliothequeDe, collectionDuCatalogue } from '../../data/schemas/catalogue/catalogue';
import { composerLaComposition, texteDuRefus, type Livre } from '../../data/schemas/catalogue/composition';
import { buildHero } from './choixDuBrouillon';
import { newDraft, quotasDEspece, withCareer, withSpecies } from './tiragesDuBrouillon';
import { withSpeciesSkillDefaults } from './brouillon';

const SOURCE = { book: 'livre-de-base', page: 1 };
const A_DEUX = 'espece-a-deux-competences-de-test';
const A_QUATRE = 'espece-a-quatre-competences-de-test';
const DEUX = [{ id: 'esquive' }, { id: 'perception' }];
const QUATRE = [...DEUX, { id: 'athletisme' }, { id: 'escalade' }];
const TRAITS_LDB = [{ id: 'infecte' }];
const TRAITS_CRB = [{ id: 'belliqueux' }];

type Entree = Readonly<Record<string, unknown>> & { readonly id: string };

const base = catalogueDuBanc();
const bibliotheque = bibliothequeDe(base);
const premier = (fichier: string) => (bibliotheque[fichier] as readonly Entree[])[0];
const espece = (id: string, skills: readonly object[]) => ({ ...premier('species.json'), id, source: SOURCE, skills, traits: TRAITS_LDB });
const especeCrb = (id: string, skills: readonly object[]) => ({ ...premier('especesCrb.json'), id, source: SOURCE, skills, traits: TRAITS_CRB });
const livre: Livre = {
  'species.json': [espece(A_DEUX, DEUX), espece(A_QUATRE, QUATRE)],
  'especesCrb.json': [especeCrb(A_DEUX, DEUX), especeCrb(A_QUATRE, QUATRE)],
};
const catalogue = (creation5e: boolean) => {
  const c = composerLaComposition(bibliotheque, { regles: { ...base.composition.regles, 'creation-5e': creation5e }, livre });
  if (!c.ok) throw new Error(c.refus.map(texteDuRefus).join('\n'));
  return c.catalogue;
};
const cat5e = catalogue(true);
const cat4e = catalogue(false);
const brouillon = (id: string, cat: typeof cat5e) => withSpecies(newDraft(4242, cat), id);
const quotas = (id: string, cat: typeof cat5e) => {
  const q = quotasDEspece(brouillon(id, cat), cat);
  return { 5: q.plus5, 3: q.plus3 };
};
const traitsDuHeros = (cat: typeof cat5e) => {
  const d = withCareer(withSpeciesSkillDefaults(brouillon(A_DEUX, cat), cat), collectionDuCatalogue('careers', cat)[0].id);
  return buildHero(d, idsDeTest, undefined, cat).traits!.map((t) => t.id);
};

describe('#5216 — une espèce du livre à liste de Compétences courte', () => {
  it('ses quotas se plafonnent à sa liste, les +5 d’abord : sous la 5e, et sous la 4e à 2 comme à 4 Compétences', () => {
    expect([quotas(A_DEUX, cat5e), quotas(A_DEUX, cat4e), quotas(A_QUATRE, cat4e)]).toEqual([{ 5: 2, 3: 0 }, { 5: 2, 3: 0 }, { 5: 3, 3: 1 }]);
  });

  it('le héros bâti porte les Traits d’`especesCrb.json` sous `creation-5e`, ceux de `species.json` sous la 4e', () => {
    expect([traitsDuHeros(cat5e), traitsDuHeros(cat4e)]).toEqual([TRAITS_CRB.map((t) => t.id), TRAITS_LDB.map((t) => t.id)]);
  });
});
