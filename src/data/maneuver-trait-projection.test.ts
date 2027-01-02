import { porteurDeLaManoeuvre } from './schemas/catalogue/references';
import { describe, it, expect } from 'vitest';
import { maneuvers, symptoms, traits } from './index';
import { catalogueDuProcessus } from './catalogueDuProcessus';
import { collectionDuCatalogue } from './schemas/catalogue/catalogue';

/**
 * Une manœuvre est la PROJECTION mécanique d'un Trait de créature (#1226), d'un symptôme (FOH 48 l.23), ou d'une pièce (EW 19 l.66) : son porteur porte la prose
 * VERBATIM (LDB 338-343 « TRAITS DE CRÉATURE », Middenheim 115-117) et l'ancrage `source` ; la manœuvre
 * ne porte QUE ses champs mécaniques (activation, coût d'Avantage, ciblage, défense, `effects`, `stake`).
 *
 * Le lien est déclaré UNE fois, chez le porteur (`grantsManeuvers`, `manoeuvre` d'une pièce) ; `porteurDeLaManoeuvre`
 * en est l'index inverse dérivé — aucune seconde source de vérité côté manœuvre. Cet index étant une
 * `Map`, une manœuvre revendiquée par DEUX traits y serait écrasée en silence : le contrat d'UNICITÉ
 * ci-dessous l'interdit nommément.
 *
 * La prose vit chez le TRAIT ; l'ancrage des deux se compare au FOLIO (`source.book`, `source.page`), leur réf de
 * ligne (`source.note`) restant propre à chacun.
 */

describe('manœuvre → Trait projetant : une entité, une prose (#1226)', () => {
  it('chaque manœuvre a un trait projetant RÉSOLUBLE, porteur d’une prose non vide (fail-fast, aucun repli)', () => {
    const orphelines = maneuvers
      .filter((m) => !(porteurDeLaManoeuvre(m.id, catalogueDuProcessus())?.desc ?? '').trim())
      .map((m) => m.id);
    expect(
      orphelines,
      'Manœuvre sans Trait projetant (ou trait sans prose) — déclarer `grantsManeuvers` sur le trait ' +
        `et y poser le verbatim du Source :\n${orphelines.join('\n')}`,
    ).toEqual([]);
  });

  it('chaque manœuvre est revendiquée par UN SEUL trait — l’index inverse n’écrase jamais en silence', () => {
    const parManoeuvre = new Map<string, string[]>();
    for (const t of [...traits, ...symptoms]) {
      for (const r of t.grantsManeuvers ?? []) parManoeuvre.set(r.id, [...(parManoeuvre.get(r.id) ?? []), t.id]);
    }
    for (const { id, manoeuvre } of collectionDuCatalogue('siegeEngines', catalogueDuProcessus())) if (manoeuvre) parManoeuvre.set(manoeuvre.id, [...(parManoeuvre.get(manoeuvre.id) ?? []), id]);
    const doubles = [...parManoeuvre.entries()]
      .filter(([, ids]) => ids.length > 1)
      .map(([man, ids]) => `${man} ← ${ids.join(' + ')}`);
    expect(
      doubles,
      'Manœuvre revendiquée par PLUSIEURS traits : `porteurDeLaManoeuvre` en perdrait tous sauf le ' +
        `dernier. Un trait projetant, une manœuvre :\n${doubles.join('\n')}`,
    ).toEqual([]);
  });

  it('aucune manœuvre ne porte de prose en propre — la desc vit chez le trait', () => {
    const avecProse = maneuvers.filter((m) => m.desc != null).map((m) => m.id);
    expect(
      avecProse,
      `Prose dupliquée dans maneuvers.json (règle 5) — la supprimer, le trait projetant la porte :\n${avecProse.join('\n')}`,
    ).toEqual([]);
  });

  it('le folio de la manœuvre est celui du trait projetant (aucune dérive entre les deux ancrages)', () => {
    // L'ancrage d'une variante d'édition est celui du catalogue en vigueur, comme celui du trait.
    const derives = collectionDuCatalogue('maneuvers', catalogueDuProcessus()).filter((m) => {
      const t = porteurDeLaManoeuvre(m.id, catalogueDuProcessus());
      return m.source?.book !== t?.source?.book || m.source?.page !== t?.source?.page;
    }).map((m) => `${m.id} : manœuvre ${JSON.stringify(m.source)} vs trait ${JSON.stringify(porteurDeLaManoeuvre(m.id, catalogueDuProcessus())?.source)}`);
    expect(derives, `Folio divergent du trait projetant :\n${derives.join('\n')}`).toEqual([]);
  });

  it('le Souffle projette UNE manœuvre, que la règle de chaque Type du verbatim compose (LDB 85 l.322-329)', () => {
    const souffle = traits.find((t) => t.id === 'souffle')!;
    const projetees = maneuvers.filter((m) => porteurDeLaManoeuvre(m.id, catalogueDuProcessus())?.id === 'souffle').map((m) => m.id);
    expect(projetees).toEqual(['souffle']);
    for (const mot of ['Froid', 'Corrosif', 'Feu', 'Électricité', 'Poison', 'Fumée']) {
      expect(souffle.desc, `le verbatim du trait Souffle couvre le Type ${mot}`).toContain(mot);
    }
  });
});
