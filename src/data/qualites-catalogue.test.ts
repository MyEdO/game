import { describe, it, expect } from 'vitest';
import { parseQualityInstance } from './refFormatLivre';
import { findQualityById, findTrappingById, qualities, qualityRefLabel, trappings } from './index';
import { catalogueDuProcessus } from './catalogueDuProcessus';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items';
import { describeQuality } from '../engine/qualities/describe';
import { resolveQualities } from '../engine/qualities/dispatch';

describe('mécaniques déclarées dans le catalogue des qualités', () => {
  it('Taillade : sur Critique, Hémorragique AUTOMATIQUE puis choix d’un 2ᵉ au prix de l’Indice (AA 08 l.87)', () => {
    const eff = findQualityById('taillade')?.effects?.[0];
    expect(eff?.trigger).toBe('onCrit');
    const flow = eff?.flow;
    expect(flow?.kind, 'la séquence « État automatique puis offre » a disparu').toBe('sequence');
    const steps = flow?.kind === 'sequence' ? flow.etapes : [];
    const auto = steps[0]?.kind === 'effet' && steps[0].effet.type === 'ops' ? steps[0].effet.ops : undefined;
    expect(auto?.[0]).toMatchObject({ op: 'condition', id: { id: 'hemorragique' } });
    const choix = steps[1];
    expect(choix?.kind).toBe('choix');
    if (choix?.kind !== 'choix') throw new Error('nœud de choix absent');
    const [prise] = choix.options;
    expect(prise.cout).toEqual({ en: 'avantage', points: '$indice' });
    const sup = prise.flow?.kind === 'effet' && prise.flow.effet.type === 'ops' ? prise.flow.effet.ops : undefined;
    expect(sup?.[0]).toMatchObject({ op: 'condition', id: { id: 'hemorragique' } });
    expect(findQualityById('taillade')?.capabilities).toBeUndefined();
  });
  it('Déstabilisante : effet onHit data-driven — choix (2 Av) → Test opposé Force/Athlétisme → À Terre (effects, donnée)', () => {
    const eff = findQualityById('destabilisante')?.effects?.[0];
    expect(eff?.trigger).toBe('onHit');
    expect(eff?.on).toBe('victime');
    const choice = eff?.flow;
    expect(choice?.kind).toBe('choix');
    if (choice?.kind !== 'choix') throw new Error('flow doit être un choice');
    const [prise] = choice.options;
    expect(prise.cout).toEqual({ en: 'avantage', points: 2 });
    const test = prise.flow;
    expect(test?.kind).toBe('test');
    if (test?.kind !== 'test') throw new Error('yes doit être un test');
    expect(test.test.characteristic).toBe('force');
    expect(test.test.skill).toEqual({ id: 'athletisme' });
    expect(test.test.opposed?.attacker).toBe('force');
    expect(test.test.opposed?.attackerSkill).toEqual({ id: 'athletisme' });
    expect(test.echec.kind).toBe('effet');
    if (test.echec.kind !== 'effet' || test.echec.effet.type !== 'ops') throw new Error('fail doit poser un État');
    expect(test.echec.effet.ops[0]).toMatchObject({ op: 'condition', id: { id: 'a-terre' } });
  });
  it('Tir de zone : qualité de zone reconnue dans la donnée (capabilities.areaFire)', () => {
    expect(findQualityById('tir-de-zone')?.capabilities?.areaFire).toBe(true);
  });
});

describe('catalogue — entrées attendues', () => {
  it('contient les qualités d’arme implémentées', () => {
    for (const id of ['precise', 'perforante', 'pointue', 'empaleuse', 'defensive', 'a-enroulement', 'pistolet', 'incassable', 'inoffensive', 'devastatrice', 'percutante',
      'leger', 'pratique', 'raffine', 'solide', 'bacle', 'laid', 'peu-fiable', 'volumineux',
      'taillade', 'desequilibree', 'destabilisante',
      'arme-d-equipe', 'salve', 'tir-de-zone']) {
      expect(findQualityById(id), id).toBeTruthy();
    }
  });
});

describe('couture label→id — toute qualité d’arme/armure des données se résout par son LIBELLÉ', () => {
  const parSousType = (prefixe: string) => qualities.filter((q) => (q.subType ?? '').toLowerCase().startsWith(prefixe));
  const masquees = (entrees: { id: string; label: string }[]) =>
    entrees.filter((q) => findQualityById(parseQualityInstance(q.label)?.id ?? '')?.label.toLowerCase() !== q.label.toLowerCase()).map((q) => q.label);

  it('chaque Atout/Défaut d’ARME se résout sur une entrée du MÊME libellé', () => {
    const armes = parSousType('arme');
    expect(armes.length).toBeGreaterThan(0);
    expect(masquees(armes)).toEqual([]);
  });
  const ARMURE_HORS_CATALOGUE = new Set(['% en discretion', '% en perception']);
  it('chaque Atout/Défaut d’ARMURE se résout sur une entrée du MÊME libellé', () => {
    const armures = parSousType('armure').filter((q) => !ARMURE_HORS_CATALOGUE.has(q.label));
    expect(armures.length).toBeGreaterThan(0);
    expect(masquees(armures)).toEqual([]);
  });

  it('le doublon de libellé du catalogue est CONNU et borné à « Immobilisante »', () => {
    const parLabel = new Map<string, string[]>();
    for (const q of parSousType('')) parLabel.set(q.label.toLowerCase(), [...(parLabel.get(q.label.toLowerCase()) ?? []), q.id]);
    expect([...parLabel].filter(([, ids]) => ids.length > 1)).toEqual([['immobilisante', ['immobilisante', 'immobilisante-fixe']]]);
    expect(parseQualityInstance('Immobilisante')).toEqual({ id: 'immobilisante' });
  });
});

describe('Indice d’un Atout — il atteint le COÛT du choix et le libellé IMPRIMÉ', () => {
  const flamberge = findTrappingById('zweihander-flamberge')!;
  const refsTaillade = () =>
    trappings.flatMap((t) => (t.qualities ?? []).filter((q) => q.id === 'taillade').map((q) => ({ id: t.id, q })));

  it('la donnée porte l’Indice, et `resolveQualities` le fait TRAVERSER jusqu’à `indice`', () => {
    expect(flamberge.qualities?.find((q) => q.id === 'taillade')?.value, 'le porteur de référence a perdu son Indice en donnée').toBe(2);
    const resolue = resolveQualities({ qualities: flamberge.qualities!, subType: flamberge.subType?.id }, catalogueDuProcessus())
      .find((r) => r.id === 'taillade')!;
    expect(resolue.indice).toBe(2);
    expect(qualityRefLabel({ id: resolue.id, value: resolue.indice })).toBe('Taillade (2A)');
  });

  it('l’UNITÉ vient de la donnée : avec unité → parenthèses, sans unité → valeur nue, sans Indice → rien', () => {
    expect(findQualityById('taillade')?.indice?.unite, 'l’unité imprimée par AA 08 l.87 a quitté la donnée').toBe('A');
    expect(findQualityById('solide')?.indice?.unite).toBeUndefined();
    expect(qualityRefLabel({ id: 'taillade', value: 1 })).toBe('Taillade (1A)');
    expect(qualityRefLabel({ id: 'solide', value: 3 })).toBe('Solide 3');
    expect(qualityRefLabel({ id: 'devastatrice' })).toBe('Dévastatrice');
  });

  it('l’Indice survit à la matérialisation en OBJET DE SAC et au round-trip JSON', () => {
    const item = itemFromTrappingById('zweihander-flamberge', idsDeTest)!;
    const porte = item.qualities.find((q) => q.id === 'taillade')!;
    expect(porte.value, 'l’Indice est perdu à la matérialisation (`qualityInstance`)').toBe(2);
    const relu = JSON.parse(JSON.stringify(item)) as typeof item;
    expect(relu.qualities.find((q) => q.id === 'taillade')?.value, 'l’Indice est perdu à la sauvegarde').toBe(2);
    expect(qualityRefLabel(relu.qualities.find((q) => q.id === 'taillade')!)).toBe('Taillade (2A)');
  });

  it('le libellé imprimé se REPARSE en Indice (aller-retour d’authoring)', () => {
    expect(parseQualityInstance('Taillade (1A)')).toEqual({ id: 'taillade', value: 1 });
    expect(parseQualityInstance('Solide 3')).toEqual({ id: 'solide', value: 3 });
  });

  it('les CINQ armes de Taillade du catalogue portent un Indice et rendent leur parenthèse (population mesurée)', () => {
    const refs = refsTaillade();
    expect(refs.length, 'la population des armes de Taillade a disparu : le test ne mesure plus rien.').toBe(5);
    expect(refs.map(({ q }) => q.value).sort()).toEqual([1, 1, 1, 2, 2]);
    for (const { id, q } of refs)
      expect(qualityRefLabel(q), `${id} : l’Indice ne se rend pas`).toBe(`Taillade (${q.value}A)`);
  });

  it('le COÛT du choix authoré est le TEMPLATE `$indice` (aucun coût figé en donnée)', () => {
    const flow = findQualityById('taillade')?.effects?.[0]?.flow;
    expect(flow?.kind).toBe('sequence');
    const choix = flow?.kind === 'sequence' ? flow.etapes.find((f) => f.kind === 'choix') : undefined;
    expect(choix, 'le nœud `choice` de Taillade a disparu : le coût en Avantages n’est plus offert').toBeDefined();
    expect(choix?.kind === 'choix' ? choix.options[0].cout : null).toEqual({ en: 'avantage', points: '$indice' });
  });
});

it('chaque qualité du catalogue rend sa description quand son id est lu', () => {
  const cat = catalogueDuProcessus();
  expect(qualities.length).toBeGreaterThan(0);
  expect(describeQuality({ id: 'precise' }, cat)?.desc).toContain('+10');
  expect(describeQuality({ id: 'peu-fiable' }, cat)?.polarite).toBe('defaut');
  for (const q of qualities) {
    expect(describeQuality({ id: q.id }, cat)?.desc, `description manquante pour « ${q.label} » (${q.id})`).toBeTruthy();
  }
});
