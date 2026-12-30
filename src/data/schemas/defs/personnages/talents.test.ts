import { describe, expect, it } from 'vitest';
import { schema } from './talents';
import talentsJson from '../../../talents.json?raw';
import { talents } from '../../../index';
import { parserSousCatalogue } from '../../catalogue/references';
import { catalogueDuProcessus } from '../../../catalogueDuProcessus';

const TALENTS = JSON.parse(talentsJson) as { id: string }[];

/** Le document réel, avec le `test` d'UN talent porteur de spec fixe remplacé. */
const avec = (test: unknown) => TALENTS.map((t) => (t.id === 'combat-deloyal' ? { ...t, test } : t));

const RAW = 'Corps à corps (Bagarre)';
const SPEC_FIXE = { raw: RAW, matches: [{ skill: { id: 'corps-a-corps', spec: 'bagarre' } }] };

describe('talents.json — `TestMatch` : un seul régime de spécialisation', () => {
  it('la donnée réelle passe, et le témoin de ce fichier EST la donnée réelle', () => {
    expect(parserSousCatalogue(schema, TALENTS, catalogueDuProcessus()).success).toBe(true);
    expect(parserSousCatalogue(schema, avec(SPEC_FIXE), catalogueDuProcessus()).success).toBe(true);
    expect(talents.find((t) => t.id === 'combat-deloyal')?.test).toEqual(SPEC_FIXE);
  });

  it('admet la spécialisation de l’instance ou une spécialisation à exclure', () => {
    expect(parserSousCatalogue(schema, avec({ raw: RAW, matches: [{ skill: { id: 'corps-a-corps' }, specFromInstance: true }] }), catalogueDuProcessus()).success).toBe(true);
    expect(parserSousCatalogue(schema, avec({ raw: RAW, matches: [{ skill: { id: 'corps-a-corps', spec: 'bagarre' }, sauf: true }] }), catalogueDuProcessus()).success).toBe(true);
  });

  it.each([
    ['la spécialisation du Talent et celle de la Compétence sont renseignées', { ...SPEC_FIXE.matches[0], specFromInstance: true }, /corps-a-corps \(bagarre\).*specFromInstance/],
    ['le champ exclu ne désigne aucune spécialisation', { skill: { id: 'corps-a-corps' }, sauf: true }, /Choisir la spécialisation à exclure/],
    ['la compétence ne résout pas', { skill: { id: 'introuvable', spec: 'bagarre' }, sauf: true }, /introuvable/],
    ['une spécialisation existe pour une autre compétence', { skill: { id: 'langue', spec: 'bagarre' }, sauf: true }, /absente des spécialisations de « langue »/],
    ['la référence a une spécialisation déclarée à plat', { skill: { id: 'langue' }, exceptSpec: 'magick' }, /exceptSpec/],
  ])('refuse le test si %s', (_cas, match, message) => {
    const result = parserSousCatalogue(schema, avec({ raw: RAW, matches: [match] }), catalogueDuProcessus());
    expect(result.success).toBe(false);
    expect(result.error!.issues.map((issue) => issue.message).join('\n')).toMatch(message);
  });
});

describe('talents.json — la liste de spécialisations d’un Talent joué à celle d’une Compétence (#1598)', () => {
  it.each(['artiste', 'maitre-artisan', 'savant', 'travailleur-qualifie'])('« %s » qui recopie une liste est refusé', (id) => {
    const recopie = TALENTS.map((t) => (t.id === id ? { ...t, specsSource: undefined, specs: [{ id: 'copie', label: 'Copie', maison: 'Témoin' }] } : t));
    expect(JSON.stringify(parserSousCatalogue(schema, recopie, catalogueDuProcessus()).error?.issues)).toMatch(/« specsSource » en lit la liste/);
  });
});

describe('talents.json — le prix des Sorts (LDB 10 l.679-685, l.711)', () => {
  it.each(['magie-mineure', 'magie-des-arcanes'])('« %s » sans son prix est refusé', (id) => {
    const sansPrix = TALENTS.map((t) => (t.id === id ? { ...t, combat: { ...(t as { combat?: object }).combat, apprentissage: undefined } } : t));
    expect(JSON.stringify(parserSousCatalogue(schema, sansPrix, catalogueDuProcessus()).error?.issues)).toMatch(/donne le prix de ses Sorts/);
  });
});
