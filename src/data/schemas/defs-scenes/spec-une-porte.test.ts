/**
 * UNE porte pour la validité d'une spécialisation (#3081) — `refusDeSpec` (`grammaire/ref.ts`). Un même
 * couple (entrée, spécialisation) reçoit le même verdict partout où une donnée le porte : la Compétence
 * au statbloc de `creatures.json`, au statbloc de scène, au profil de PNJ embarqué et à la fiche de héros ; le Talent aux
 * mêmes trois sites (`talentRefSchema`) et à la grammaire (`refOuSpec('talent')`). Le statbloc de
 * Talent admet aussi le texte d'instance d'un Talent sans catalogue (#1621).
 * `LDB 09 l.40` ; `LDB 08 l.140`.
 */
import { describe, it, expect } from 'vitest';
import type { z } from 'zod';
import { narratifSchema } from './narratif';
import { customStatblockSchema } from './communs';
import { entreePartielle } from '../defs/creatures/creatures';
import { emptyNarratif } from '../../../noyau/monde/campaignNarratif';
import { refOuSpec } from '../grammaire/ref';
import { ficheDeHerosSchema } from '../grammaire/ficheDeHeros';
import { refusDeSpec as refusSousCat } from '../catalogue/ids';
import { parserSousCatalogue } from '../catalogue/references';
import { CATALOGUE_DES_SPECS as CAT, CREEE, FERMEE, LIBELLE, OUVERTE, SANS, SPEC } from '../../specs.testkit';

const SENTINELLE = 'Au choix';

/** Les fautes d'un parse rendues sous `chemin`. */
const fautesSous = (r: z.ZodSafeParseResult<unknown>, chemin: readonly PropertyKey[]) =>
  (r.error?.issues ?? []).filter((i) => chemin.every((k, n) => i.path[n] === k));

/** Le parse de `valeur` par `schema` sous le catalogue de la fixture. */
const parse = <S extends z.ZodType>(schema: S, valeur: unknown) => parserSousCatalogue(schema, valeur, CAT);

/** Le verdict de `refusDeSpec` sous le catalogue de la fixture. */
const refusDeSpec = (type: 'skill' | 'talent', id: string, spec: string) => refusSousCat(type, id, spec, CAT);

/** Les trois sites qui portent une Compétence ou un Talent de statbloc, chacun par son document. */
const SITES = {
  'statbloc de créature': (champ: 'skills' | 'talents', ref: object) => fautesSous(parse(entreePartielle, { [champ]: [ref] }), [champ, 0]),
  'statbloc de scène': (champ: 'skills' | 'talents', ref: object) => fautesSous(parse(customStatblockSchema, { type: 'statblock', label: 'Profil', char: {}, [champ]: [ref] }), [champ, 0]),
  'profil de PNJ': (champ: 'skills' | 'talents', ref: object) =>
    fautesSous(parse(narratifSchema, { ...emptyNarratif(), presetsPnj: [{ id: 'pnj-fixture', profil: { [champ]: [ref] } }] }), ['presetsPnj', 0, 'profil', champ, 0]),
};

const CAS = [
  { entree: OUVERTE, spec: SPEC },
  { entree: OUVERTE, spec: CREEE },
  { entree: OUVERTE, spec: LIBELLE },
  { entree: FERMEE, spec: SPEC },
  { entree: FERMEE, spec: CREEE },
  { entree: FERMEE, spec: SENTINELLE },
  { entree: SANS, spec: CREEE },
] as const;

describe('#3081 — une seule porte juge la spécialisation, ouverte, fermée ou sans catalogue', () => {
  for (const { entree, spec } of CAS) {
    it(`Compétence « ${entree} » (${spec}) : le verdict de \`refusDeSpec\` à chaque site, une faute au plus`, () => {
      const attendu = refusDeSpec('skill', entree, spec) === null ? 0 : 1;
      for (const [site, fautes] of Object.entries(SITES)) expect(fautes('skills', { id: entree, spec, value: 40 }), site).toHaveLength(attendu);
      expect(fautesSous(parse(ficheDeHerosSchema, { skills: [{ id: entree, spec, advances: 5 }] }), ['skills', 0]), 'fiche de héros').toHaveLength(attendu);
    });

    it(`Talent « ${entree} » (${spec}) : le verdict de \`refusDeSpec\` à la grammaire, et aux statblocs avec le texte d’instance`, () => {
      const refus = refusDeSpec('talent', entree, spec);
      const ref = { id: entree, spec };
      expect(fautesSous(parse(refOuSpec('talent'), ref), []), 'grammaire').toHaveLength(refus === null ? 0 : 1);
      const auStatbloc = refus === null || refus === 'nonSpecialisable' ? 0 : 1;
      for (const [site, fautes] of Object.entries(SITES)) expect(fautes('talents', ref), site).toHaveLength(auStatbloc);
    });
  }

  it('les cas couvrent chaque verdict : admise, libellé, hors catalogue, non spécialisable et sentinelle', () => {
    const verdicts = CAS.map(({ entree, spec }) => String(refusDeSpec('talent', entree, spec)));
    expect([...new Set(verdicts)].sort()).toEqual(['horsCatalogue', 'libelle', 'nonSpecialisable', 'null', 'sentinelle']);
  });

  it.each([
    { id: 'magie-des-arcanes', spec: 'feu' },
    { id: 'destinee', spec: 'Un pont brisé' },
  ])('chaque statbloc refuse « Au choix » dans la référence de Talent $id', ({ id, spec }) => {
    for (const [site, fautes] of Object.entries(SITES)) {
      expect(fautes('talents', { id, spec }), site).toHaveLength(0);
      const issues = fautes('talents', { id, spec: SENTINELLE });
      expect(issues, site).toHaveLength(1);
      const { path } = issues[0];
      expect(path[path.length - 1], site).toBe('spec');
      expect(issues[0].message, site).toContain('EMPLACEMENT');
    }
  });

  it('un Talent inconnu porteur d’une spécialisation est refusé à chaque statbloc', () => {
    for (const [site, fautes] of Object.entries(SITES)) expect(fautes('talents', { id: 'fixture-3081-inconnu', spec: CREEE }), site).toHaveLength(1);
  });
});
