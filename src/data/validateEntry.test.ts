import { describe, it, expect } from 'vitest';
import { entreesDeLaCategorie, validateEntry } from './schemas/catalogue/atelier';
import { entryKey } from './schemas/catalogue/libelles';
import { CATEGORY_DATASET_DERIVE } from './schemas/exposition-derivee';
import { bibliothequeDe } from './schemas/catalogue/catalogue';
import { catalogueDuProcessus } from './catalogueDuProcessus';


describe('validateEntry — porte d’`enregistrerEntree` (Enregistrer bloqué tant que non vide)', () => {
  const cat = catalogueDuProcessus();
  const traitEntries = entreesDeLaCategorie('traits', bibliothequeDe(cat));

  it('entrée réelle saine → aucune erreur', () => {
    expect(validateEntry('traits', traitEntries[0], 0, cat)).toEqual([]);
  });

  it('id vide → bloquant', () => {
    const errs = validateEntry('traits', { ...traitEntries[0], id: '' }, 0, cat);
    expect(errs.some((e) => /id vide/.test(e))).toBe(true);
  });

  it('id dupliqué → bloquant (édition ET création)', () => {
    // Édition : reprendre l'id d'une AUTRE entrée.
    const errs = validateEntry('traits', { ...traitEntries[0], id: traitEntries[1].id }, 0, cat);
    expect(errs.some((e) => /déjà pris/.test(e))).toBe(true);
    // Création (selfIndex −1) : reprendre un id existant.
    const errsNew = validateEntry('traits', { id: traitEntries[0].id, label: 'X' }, -1, cat);
    expect(errsNew.some((e) => /déjà pris/.test(e))).toBe(true);
    // Garder SON id en éditant sa propre entrée n'est pas un doublon.
    expect(validateEntry('traits', traitEntries[0], 0, cat).some((e) => /déjà pris/.test(e))).toBe(false);
  });

  it('libellé vide → bloquant', () => {
    const errs = validateEntry('traits', { ...traitEntries[0], label: '' }, 0, cat);
    expect(errs.some((e) => /libellé vide/.test(e))).toBe(true);
  });
});

/**
 * #173 — garde de CLASSE : un éditeur de ref (datalist ou sélecteur) ne doit JAMAIS écrire un LIBELLÉ
 * dans un champ que le lecteur résout par ID. Ces cas couvrent une réf NICHÉE sous un sous-objet/sous-tableau
 * (`NESTED_REF_FIELDS`, ex. `domains.castBonus.compte.etat`) ; un
 * champ typé par la grammaire se refuse au parse (`atelierDuCodex.test.ts`). Le dernier test balaie TOUTE
 * la donnée committée : round-trip = déjà résolvable.
 */
describe('validateEntry — #173 : réf par ID écrasée par un LIBELLÉ (datalist/sélecteur) → bloquant', () => {
  it('domains.castBonus.compte.etat (réf NICHÉE) : id d’État résolvable → OK ; libellé → bloquant', () => {
    const cat = catalogueDuProcessus();
    const base = entreesDeLaCategorie('domains', bibliothequeDe(cat))[0];
    expect(validateEntry('domains', { ...base, castBonus: { compte: { etat: 'en-flammes' }, radiusM: { bonusOf: 'force-mentale' }, mod: 10 } }, 0, cat)).toEqual([]);
    const errs = validateEntry('domains', { ...base, castBonus: { compte: { etat: 'En flammes' }, radiusM: { bonusOf: 'force-mentale' }, mod: 10 } }, 0, cat);
    expect(errs.some((e) => /castBonus\.compte\.etat.*introuvable/.test(e))).toBe(true);
  });

  it('sweep GÉNÉRAL — TOUTE la donnée committée (tous les datasets éditables) résout déjà : round-trip = préserve la résolvabilité', () => {
    // Round-trip de TOUTE la donnée éditable : chaque réf résout déjà (aucun orphelin toléré) —
    // les dotations véhicules (barque/charrette/diligence) sont des références typées `{id, type: 'vehicle'}` (#610, #3012).
    const cat = catalogueDuProcessus();
    for (const key of Object.keys(CATEGORY_DATASET_DERIVE)) {
      entreesDeLaCategorie(key, bibliothequeDe(cat)).forEach((entry, i) => {
        const errs = validateEntry(key, entry, i, cat);
        expect(errs, `${key}[${i}] (${entryKey(entry, catalogueDuProcessus())}) : ${errs.join('; ')}`).toEqual([]);
      });
    }
  });
});
