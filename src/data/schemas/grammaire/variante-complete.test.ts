/**
 * Une variante COMPLÈTE (`document(…, { variantes: 'completes' })`) déclare chaque champ du def hors affichage neutre :
 * une variante qui en omet un ne se charge pas, et un champ déclaré `null` est absent de l'entrée effective ; une base à
 * `maison` exige de chaque variante qu'elle redéclare le sien. Une variante partielle ne retire par `null` qu'un champ
 * facultatif. #1816 ; #6165 ; #7047 ; #7362
 */
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { schema as talentsSchema } from '../defs/personnages/talents';
import { nommerChamps } from './meta';
import { variantOf } from './valeurs/variantes';
import { schema as etatsSchema, VARIANT_RESOLVED_FIELDS as CHAMPS_D_ETAT } from '../defs/combat/etats';
import { schema as psychologiesSchema, VARIANT_RESOLVED_FIELDS as CHAMPS_DE_PSYCHOLOGIE } from '../defs/sante/psychology';
import { parserSousCatalogue } from '../catalogue/references';
import { catalogueDuProcessus } from '../../catalogueDuProcessus';
import { entreeEffective } from '../../../engine/variantes';
import { tableTotale } from '../../../lib/tableTotale';

const cat = catalogueDuProcessus();
const ENVELOPPE = ['desc', 'descRef', 'source', 'alsoIn', 'maison'];
/** Chaque champ exigé d'une variante de `champs`, déclaré absent. */
const vide = (champs: readonly string[]) => tableTotale(champs.filter((k) => !ENVELOPPE.includes(k)), () => null);
const varianteDEtat: Record<string, unknown> = { when: { coeur: '5e' }, source: { book: 'core-rulebook-5e', page: 1 }, ...vide(CHAMPS_D_ETAT), nonCumulable: true };
const etat = (variante: Record<string, unknown>) => [{
  id: 'x', type: 'etats', label: 'X', desc: 'x', source: { book: 'livre-de-base', page: 1 }, marqueCouleur: '#ffffff', perStack: true,
  variants: [variante],
}];
const messages = (r: ReturnType<typeof parserSousCatalogue>) => (r.success ? '' : r.error.issues.map((i) => i.message).join('\n'));

describe('variante complète', () => {
  it('une variante d’État qui déclare chaque champ se charge', () => {
    expect(messages(parserSousCatalogue(etatsSchema, etat(varianteDEtat), cat))).toBe('');
  });

  it('une variante d’État privée d’un champ exigé ne se charge pas, et le refus le nomme', () => {
    const { gating: _gating, ...incomplete } = varianteDEtat;
    expect(messages(parserSousCatalogue(etatsSchema, etat(incomplete), cat))).toContain('variante incomplète : déclare gating');
  });

  it('une variante de Psychologie privée d’un champ exigé ne se charge pas', () => {
    const psy = (variante: Record<string, unknown>) => [{
      id: 'x', type: 'psychology', label: 'X', desc: 'x', source: { book: 'guide-frenchy', page: 1 }, marqueCouleur: '#ffffff', rendu: null,
      variants: [variante],
    }];
    const complete: Record<string, unknown> = { when: { coeur: '5e' }, source: { book: 'core-rulebook-5e', page: 1 }, ...vide(CHAMPS_DE_PSYCHOLOGIE), pasDeGainDElan: true };
    expect(messages(parserSousCatalogue(psychologiesSchema, psy(complete), cat))).toBe('');
    const { stake: _stake, ...incomplete } = complete;
    expect(messages(parserSousCatalogue(psychologiesSchema, psy(incomplete), cat))).toContain('variante incomplète : déclare stake');
  });

  it('un État à échéance qui se cumule ne se charge pas', () => {
    const echeance = (plus: object) => [{ id: 'x', type: 'etats', label: 'X', desc: 'x', source: { book: 'livre-de-base', page: 1 }, marqueCouleur: '#ffffff', aLEcheance: { kind: 'sequence', etapes: [] }, ...plus }];
    expect(messages(parserSousCatalogue(etatsSchema, echeance({ nonCumulable: true }), cat))).toBe('');
    expect(messages(parserSousCatalogue(etatsSchema, echeance({}), cat))).toContain('« nonCumulable » manque');
  });

  it('un modificateur de Test sans unité dans une variante d’État du cœur 5e ne se charge pas (CRB 042 l.13)', () => {
    const passive = (op: Record<string, unknown>) => etat({ ...varianteDEtat, passive: [{ op: 'testMod', amount: -1, ...op }] });
    expect(messages(parserSousCatalogue(etatsSchema, passive({ unite: 'dr' }), cat))).toBe('');
    expect(messages(parserSousCatalogue(etatsSchema, passive({}), cat))).toContain('« unite » manque');
  });

  it('un champ déclaré `null` est absent de l’entrée effective, un champ déclaré la remplace', () => {
    const [entree] = etat(varianteDEtat);
    const effective = entreeEffective(entree as unknown as { variants: [] } & Record<string, unknown>, () => undefined, '5e');
    expect('perStack' in effective).toBe(false);
    expect(effective.nonCumulable).toBe(true);
    expect(entreeEffective(entree as unknown as { variants: [] } & Record<string, unknown>, () => undefined, '4e').perStack).toBe(true);
  });

  it('une base à `maison` refuse la variante qui ne redéclare pas le sien ; `maison: null` le retire de l’entrée effective', () => {
    const maisonDe = (variante: Record<string, unknown>) => etat(variante).map((e) => ({ ...e, maison: 'Lecture maison du livre de base.' }));
    expect(messages(parserSousCatalogue(etatsSchema, maisonDe(varianteDEtat), cat))).toContain('déclare `maison`');
    const [entree] = maisonDe({ ...varianteDEtat, maison: null });
    expect(messages(parserSousCatalogue(etatsSchema, [entree], cat))).toBe('');
    const effective = entreeEffective(entree as unknown as { variants: [] } & Record<string, unknown>, () => undefined, '5e');
    expect('maison' in effective).toBe(false);
  });
});

describe('le nom sous une édition (#7361)', () => {
  const effectiveDe = (entree: object, coeur: '4e' | '5e') => entreeEffective(entree as { variants: [] } & Record<string, unknown>, () => undefined, coeur);

  it('toute variante, complète ou partielle, republie le nom de son entrée ; l’id ne se republie pas', () => {
    const complete = etat({ ...varianteDEtat, label: 'Y', accord: 'feminin' });
    const partielle = [{ id: 'x', type: 'talents', label: 'X', source: { book: 'livre-de-base', page: 1 }, max: 1,
      variants: [{ when: { coeur: '5e' }, source: { book: 'core-rulebook-5e', page: 1 }, label: 'Y', accord: 'feminin' }] }];
    for (const [fiche, [entree]] of [[etatsSchema, complete], [talentsSchema, partielle]] as const) {
      expect(messages(parserSousCatalogue(fiche, [entree], cat))).toBe('');
      expect(effectiveDe(entree, '5e')).toMatchObject({ id: 'x', label: 'Y', accord: 'feminin' });
      expect(effectiveDe(entree, '4e').label).toBe('X');
      const [variante] = entree.variants;
      expect(messages(parserSousCatalogue(fiche, [{ ...entree, variants: [{ ...variante, id: 'y' }] }], cat))).not.toBe('');
    }
  });
});

describe('`null` dans une variante partielle', () => {
  const source = { book: 'livre-de-base', page: 1 };
  const talent = (variante: Record<string, unknown>) => [{
    id: 'x', type: 'talents', label: 'X', source, max: 1, test: { raw: 'Esquive', matches: [{ skill: { id: 'esquive' } }] },
    variants: [{ when: { coeur: '5e' }, source: { book: 'core-rulebook-5e', page: 1 }, ...variante }],
  }];
  const talents = (variante: Record<string, unknown>) => messages(parserSousCatalogue(talentsSchema, talent(variante), cat));

  it('retire de l’entrée effective un champ facultatif que la fiche nomme', () => {
    expect(talents({ test: null })).toBe('');
    const [entree] = talent({ test: null });
    expect('test' in entreeEffective(entree as unknown as { variants: [] } & Record<string, unknown>, () => undefined, '5e')).toBe(false);
  });

  it('est refusé sur un champ que l’entrée exige, nullable compris', () => {
    expect(talents({ max: 2 })).toBe('');
    expect(talents({ max: null })).not.toBe('');
  });

  it('une fiche ne déclare retirable un champ que l’entrée exige que s’il a un état nul', () => {
    const entree = nommerChamps(z.strictObject({ duree: z.number(), titre: z.string().nullable(), note: z.string().optional() }), { duree: { label: 'Durée' }, titre: { label: 'Titre' }, note: { label: 'Note' } });
    expect(() => variantOf(entree, ['duree', 'titre', 'note'], [], ['duree'])).toThrow('duree');
    const variante = variantOf(entree, ['duree', 'titre', 'note'], [], ['titre']);
    expect(variante.safeParse({ when: { coeur: '5e' }, titre: null }).success).toBe(true);
    expect(variantOf(entree, ['duree', 'titre', 'note']).safeParse({ when: { coeur: '5e' }, titre: null }).success, 'sans être nommé').toBe(false);
  });
});
