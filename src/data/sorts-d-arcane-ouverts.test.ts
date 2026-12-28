/**
 * Garde de donnée : tout Sort d'Arcane ordinaire déclare ce qui l'ouvre — son Domaine (`domain`), un Domaine qui le
 * liste (`extraSpells`), ses Vents (`ventsDeMagie`) ou `commun` (LDB 47 l.309 ; VDM 02 l.268-270 ; LRCC 23 l.105, l.283) ; un Sort commun n'a ni Domaine
 * ni rubriques de Rituel, refusé au schéma. MyEdO/game#5868
 */
import { describe, expect, it } from 'vitest';
import { collectionDuCatalogue } from './schemas/catalogue/catalogue';
import { parserSousCatalogue } from './schemas/catalogue/references';
import { entree } from './schemas/defs/magie/spells';
import { catalogueDuProcessus } from './catalogueDuProcessus';

/** Sorts qu'aucune liste vérifiable au Source autorisé n'ouvre : seuls les profils qui les impriment les connaissent. */
const SANS_LISTE_VERIFIABLE: Readonly<Record<string, string>> = {
  'algues-cruelles': 'HCVM p.503, livre fan sans texte au dépôt : aucun Domaine imprimé',
  'carreau-de-la-mort-ardente': 'Salzenmund 56 l.71 : le Carreau que lance un sceptre, qui ne s’apprend pas',
  'vague-scelerate': 'HCVM p.503, livre fan sans texte au dépôt : aucun Domaine imprimé',
};

describe('Sorts d’Arcane : ce qui les ouvre se déclare', () => {
  const cat = catalogueDuProcessus();
  it('tout Sort d’Arcane ordinaire a un Domaine, est listé par un Domaine, est commun, a plusieurs Vents, ou est nommé sans liste vérifiable', () => {
    const listes = new Set(collectionDuCatalogue('domains', cat).flatMap((d) => d.extraSpells ?? []));
    const muets = collectionDuCatalogue('spells', cat)
      .filter((s) => s.famille === 'arcane' && !s.ritual && !s.domain && !s.commun && !s.ventsDeMagie && !listes.has(s.id) && !(s.id in SANS_LISTE_VERIFIABLE))
      .map((s) => s.id);
    expect(muets).toEqual([]);
  });

  it('un Sort commun à Domaine est refusé au schéma', () => {
    const sort = {
      id: 'sort-commun-de-test', type: 'spells', label: 'Sort commun de test', ecole: 'Magie des Arcanes', subType: null,
      famille: 'arcane', commun: true, cn: 1, range: null, target: null, duration: null, desc: 'Sort de test.',
      source: { book: 'guide-frenchy', page: 1 },
    };
    expect(parserSousCatalogue(entree, sort, cat).success).toBe(true);
    const r = parserSousCatalogue(entree, { ...sort, domain: { id: 'feu' } }, cat);
    expect(r.success).toBe(false);
    expect(r.success ? [] : r.error.issues.map((i) => i.path.join('.'))).toEqual(['commun']);
  });
});
