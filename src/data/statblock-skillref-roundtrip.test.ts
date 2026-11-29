/**
 * CONTRAT POSITIF (L2 #1548, commit 4bis) — l'éditeur de statbloc de SCÈNE fait un round-trip TEXTE
 * des `SkillRef` (`skillRefLabel` → textarea → `parseSkillRef`). Il ne doit jamais en ressortir le
 * littéral « Au choix » posé en `spec`, ni perdre le bornage d'un choix, ni stocker un LIBELLÉ FR là
 * où la forme demande un id.
 *
 * CE QUI REFUSE LA SENTINELLE, ET OÙ : `ref.ts#SENTINELLE_DE_SPEC`, un refus NOMINATIF du schéma
 * dans `noeudASpecialisation`, posé AVANT le court-circuit des entrées à spécialisation ouverte.
 * `savoir` est l'une d'elles (`catalogue/marqueurs.ts#entreeOuverte`), donc le garde-fou « spéc hors catalogue » ne
 * l'atteint PAS : sans ce refus propre, `{ id: 'savoir', spec: 'au choix' }` parse.
 * Le refus est verrouillé par `src/data/spec-pool-contrat.test.ts` ; ici on garde la porte TEXTE.
 * `LDB 09 l.40`.
 */
import { describe, it, expect } from 'vitest';
import { parseSkillRef, parseTalentRef, parseTraitInstance } from './refFormatLivre';
import { skillRefLabel, talentRefLabel, type SkillRef, type TalentRef } from '.';
import { formatTrait } from '../engine/traits/dispatch';
import type { TraitPose } from './schemas/grammaire/reference';
import { traitInstanceSchema } from './schemas/grammaire/reference';
import { parserSousCatalogue } from './schemas/catalogue/references';
import { catalogueDuProcessus } from './catalogueDuProcessus';

const CAS: SkillRef[] = [
  { id: 'savoir', spec: 'loi', value: 80 },
  { id: 'corps-a-corps', spec: 'base', value: 52 },
  { id: 'savoir', choix: true, value: 65 },
  { id: 'metier', choix: ['armurier', 'forgeron'], value: 50 },
  { id: 'esquive', value: 48 },
];

/** Le MEME format livre porte le Talent : sa spécialisation ET son NIVEAU (`times` ≥2, LDB 44). */
const CAS_TALENT: TalentRef[] = [
  { id: 'lire-ecrire' },
  { id: 'magie-des-arcanes', spec: 'bete' },
  { id: 'maitrise-du-combat', times: 3 },
  // Spéc PAR ID, rendue « Savoir-vivre (Mercenaires) » et relue à l'id : `mercenaires` est au catalogue
  // (AA 04 l.119). Sans entrée de catalogue, le round-trip porterait du texte libre, pas l'id que
  // l'en-tête exige.
  { id: 'savoir-vivre', spec: 'mercenaires' },
];

describe('Format livre — round-trip texte d’une SkillRef (L2 #1548)', () => {
  for (const ref of CAS) {
    it(`« ${skillRefLabel(ref)} » revient à l'identique`, () => {
      const rendu = parseSkillRef(skillRefLabel(ref));
      expect(rendu).toEqual(ref);
      expect(JSON.stringify(rendu)).not.toMatch(/au choix/i); // jamais le littéral en donnée
    });
  }
});

describe('Format livre — round-trip texte d’une TalentRef (L2 #1548)', () => {
  for (const ref of CAS_TALENT) {
    it(`« ${talentRefLabel(ref)} » revient à l'identique`, () => {
      expect(parseTalentRef(talentRefLabel(ref))).toEqual(ref);
    });
  }
});

/** Le MÊME format livre porte le Trait (LDB 85) : « Nom (Argument) Indice », l'argument d'un Trait à
 *  registre rendu à ses ids. */
describe('format livre — Trait', () => {
  it('parseTraitInstance normalise Indice/argument/casse', () => {
    expect(parseTraitInstance('Démoniaque 8+')).toEqual({ id: 'demoniaque', value: 8 });
    expect(parseTraitInstance('Toile 40')).toEqual({ id: 'toile', value: 40 });
    expect(parseTraitInstance('Immunité (Poison)')).toEqual({ id: 'immunite', arg: 'poison' });
    expect(parseTraitInstance('À Sang-froid').id).toBe('a-sang-froid'); // casse de la donnée ≠ id canonique
    expect(parseTraitInstance('Vol 100')).toEqual({ id: 'vol', value: 100 });
    expect(parseTraitInstance('Nuée').id).toBe('nuee');
    expect(parseTraitInstance('Taille (Énorme)')).toEqual({ id: 'taille', arg: 'enorme' });
    expect(parseTraitInstance('Armure 4')).toEqual({ id: 'armure', value: 4 });
  });

  it('va-et-vient formatTrait → parseTraitInstance : l’argument d’un Trait à registre revient à son id, un texte libre reste', () => {
    const allerRetour = (t: TraitPose) => parseTraitInstance(formatTrait(t));
    for (const t of [
      { id: 'corruption', arg: 'moderee' }, // LDB 85 l.85
      { id: 'venin', arg: 'difficile' }, // LDB 85 l.423
      { id: 'souffle', value: 12, arg: 'feu' },
      { id: 'haine', arg: 'noble' },
      { id: 'haine', arg: 'homme-bete' },
      { id: 'venin', arg: 'de Très Facile à Très Difficile' },
    ] as TraitPose[])
      expect(allerRetour(t), JSON.stringify(t)).toEqual(t);
    expect(formatTrait({ id: 'venin', arg: 'difficile' })).toBe('Venin (Difficile)');
    expect(formatTrait({ id: 'corruption', arg: 'moderee' })).toBe('Corruption (Modérée)');
    expect(parseTraitInstance('Corruption (mineure)'), 'casse de saisie ignorée').toEqual({ id: 'corruption', arg: 'mineure' });
    expect(parseTraitInstance('Venin (TRÈS DIFFICILE)'), 'casse de saisie ignorée').toEqual({ id: 'venin', arg: 'tresDifficile' });
  });

  it('fourchette, Indice par Localisation, Aspect et Indice : la saisie se classe par la table partagée et revient à l’identique', () => {
    expect(parseTraitInstance('Armure 1-3')).toEqual({ id: 'armure', plage: { min: 1, max: 3 } });
    expect(parseTraitInstance('Protection (7-9)')).toEqual({ id: 'protection', plage: { min: 7, max: 9 } });
    expect(parseTraitInstance('Armure (Peau 1)')).toEqual({ id: 'armure', arg: 'Peau', value: 1, matiere: 'peau' });
    expect(parseTraitInstance('Armure (Pattes arrières 1, Tête, Corps et Pattes avant 3)'))
      .toEqual({ id: 'armure', parLocalisation: { tete: 3, brasG: 3, brasD: 3, corps: 3, jambeG: 1, jambeD: 1 } });
    const restreinte = (locs: Partial<Record<'tete' | 'brasG' | 'brasD' | 'corps' | 'jambeG' | 'jambeD', number>>, matiere?: 'metal' | 'leather') =>
      ({ id: 'armure', parLocalisation: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0, ...locs }, ...(matiere ? { matiere } : {}) });
    expect(parseTraitInstance('Armure (Plastron et heaume) 2'), 'pièces de la table, MCLB 02 l.101').toEqual(restreinte({ tete: 2, corps: 2 }, 'metal'));
    expect(parseTraitInstance('Armure (Veste et jambières de cuir) 1'), 'pièces de la table, ADE II 06 l.108').toEqual(restreinte({ brasG: 1, brasD: 1, corps: 1, jambeG: 1, jambeD: 1 }, 'leather'));
    expect(parseTraitInstance('Armure (Casque, Chemise de mailles, Chausses de mailles) 2'), 'pièces de la table, MSR 09 l.1504').toEqual(restreinte({ tete: 2, corps: 2, jambeG: 2, jambeD: 2 }, 'metal'));
    expect(parseTraitInstance('Armure (Veste de cuir et cotte de mailles) 2'), 'deux matières, EDOC 10 l.130').toEqual(restreinte({ brasG: 2, brasD: 2, corps: 2 }, 'metal'));
    expect(parseTraitInstance('Armure (Poitrine) 3'), 'Localisations nommées, ACE 05 l.2043').toEqual(restreinte({ corps: 3 }));
    expect(parseTraitInstance('Armure (Corps 2, Bras 4, Tête 2)'), 'Indice par zone, PDT 09 l.52').toEqual(restreinte({ tete: 2, brasG: 4, brasD: 4, corps: 2 }));
    for (const [texte, aspect, indice, matiere] of [['Armure (Cuir) 1', 'Cuir', 1, 'leather'], ['Armure (Légère) 1', 'Légère', 1, 'leather'], ['Armure (Fourrure) 2', 'Fourrure', 2, 'peau']] as const)
      expect(parseTraitInstance(texte), `Aspect à toutes les Localisations : ${texte}`).toEqual({ id: 'armure', arg: aspect, value: indice, matiere });
    expect(parseTraitInstance('Immunité (Poison 2)'), 'un Trait sans Indice garde sa parenthèse').toEqual({ id: 'immunite', arg: 'Poison 2' });
    for (const t of [
      { id: 'peur', plage: { min: 1, max: 2 } },
      { id: 'protection', plage: { min: 7, max: 9 } },
      { id: 'armure', arg: 'Peau', value: 1, matiere: 'peau' },
      { id: 'armure', parLocalisation: { tete: 2, brasG: 3, brasD: 3, corps: 3, jambeG: 3, jambeD: 3 } },
      { id: 'armure', parLocalisation: { tete: 2, brasG: 0, brasD: 0, corps: 2, jambeG: 0, jambeD: 0 } },
      { id: 'armure', parLocalisation: { tete: 0, brasG: 1, brasD: 2, corps: 0, jambeG: 0, jambeD: 0 } },
    ] as TraitPose[]) {
      expect(parseTraitInstance(formatTrait(t)), JSON.stringify(t)).toEqual(t);
      expect(parserSousCatalogue(traitInstanceSchema, t, catalogueDuProcessus()).success, JSON.stringify(t)).toBe(true);
    }
  });

  it('le schéma refuse deux clés de valeur, une fourchette décroissante, un Aspect avec l’Indice par Localisation, une matière hors du Trait Armure', () => {
    expect(parserSousCatalogue(traitInstanceSchema, { id: 'peur', value: 2, matiere: 'metal' }, catalogueDuProcessus()).success).toBe(false);
    expect(parserSousCatalogue(traitInstanceSchema, { id: 'armure', value: 2, matiere: 'metal' }, catalogueDuProcessus()).success).toBe(true);
    expect(parserSousCatalogue(traitInstanceSchema, { id: 'peur', value: 2, plage: { min: 1, max: 2 } }, catalogueDuProcessus()).success).toBe(false);
    expect(parserSousCatalogue(traitInstanceSchema, { id: 'peur', plage: { min: 2, max: 1 } }, catalogueDuProcessus()).success).toBe(false);
    expect(parserSousCatalogue(traitInstanceSchema, { id: 'armure', arg: 'Peau', parLocalisation: { tete: 1, brasG: 1, brasD: 1, corps: 1, jambeG: 1, jambeD: 1 } }, catalogueDuProcessus()).success).toBe(false);
  });

  it('Indice relatif, Difficulté et Traits conférés se lisent à la saisie et reviennent à l’identique', () => {
    const lus: [string, TraitPose][] = [
      ['Arme (BF +4)', { id: 'arme', value: { sum: [{ bonusOf: 'force' }, 4] } }], // Middenheim 04 l.29
      ['Morsure (BF)', { id: 'morsure', value: { bonusOf: 'force' } }],
      ['Attaque caudale +12 (Venin)', { id: 'attaque-caudale', value: 12, confere: [{ id: 'venin' }] }], // ZI 03 l.77
      ['Arme (Crocs) +10 (Infecté)', { id: 'arme', value: 10, arg: 'Crocs', confere: [{ id: 'infecte' }] }], // ZI 03 l.75
      ['Morsure +11 (Venin (Complexe))', { id: 'morsure', value: 11, confere: [{ id: 'venin', arg: 'complexe' }] }], // ZI 13 l.61
      ['Souffle +10 (Poison, Difficulté Difficile (–20))', { id: 'souffle', value: 10, arg: 'poison', difficulte: 'difficile' }], // MDG 16 l.226
    ];
    for (const [texte, pose] of lus) {
      expect(parseTraitInstance(texte), texte).toEqual(pose);
      expect(parseTraitInstance(formatTrait(pose)), JSON.stringify(pose)).toEqual(pose);
      expect(parserSousCatalogue(traitInstanceSchema, pose, catalogueDuProcessus()).success, JSON.stringify(pose)).toBe(true);
    }
  });

  it('seul un Trait d’attaque confère, seul le Souffle porte une Difficulté, un Indice posé ne tire aucun dé', () => {
    expect(parserSousCatalogue(traitInstanceSchema, { id: 'vol', value: 60, confere: [{ id: 'venin' }] }, catalogueDuProcessus()).success).toBe(false);
    expect(parserSousCatalogue(traitInstanceSchema, { id: 'morsure', value: 6, difficulte: 'difficile' }, catalogueDuProcessus()).success).toBe(false);
    expect(parserSousCatalogue(traitInstanceSchema, { id: 'arme', value: { dice: { n: 1, sides: 10 } } }, catalogueDuProcessus()).success).toBe(false);
  });

  it('une saisie qui joint plusieurs specs n’est pas découpée : une instance, refusée au parse sur un registre fermé', () => {
    const saisie = parseTraitInstance('Haine (Noble, Homme-bête)');
    expect(saisie).toEqual({ id: 'haine', arg: 'Noble, Homme-bête' });
    expect(parserSousCatalogue(traitInstanceSchema, saisie, catalogueDuProcessus()).success).toBe(false);
    expect(parserSousCatalogue(traitInstanceSchema, parseTraitInstance('Haine (Noble)'), catalogueDuProcessus()).success).toBe(true);
  });
});
