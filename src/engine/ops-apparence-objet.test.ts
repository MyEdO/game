import { describe, expect, it } from 'vitest';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { jugerSousCatalogue } from '../data/schemas/catalogue/references';
import { idDe } from '../data/schemas/grammaire/ref';
import { combattantDeTest } from './combattantDeTest.testkit';
import { idsDeTest } from './idsDeTest.testkit';
import { cataloguesDApparenceDObjetDeTest } from './items-apparences-sous-catalogue.testkit';
import { apparencesCandidates } from './items/apparence';
import { applyOps } from './ops';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';

describe('naissance d’un objet sous le catalogue reçu', () => {
  const { a, b, attendu, candidats, refus, objet: OBJET, variante: VARIANTE, racine, racineEtrangere } =
    cataloguesDApparenceDObjetDeTest((apparences, trappings) => catalogueDeTest({
      'apparences.json': apparences,
      'trappings.json': trappings,
    }));

  it('conserve le premier objet après le refus puis donne une seconde instance sous le catalogue initial', () => {
    const objetSousB = entreeDe('trappings', OBJET, b);
    expect(objetSousB).toMatchObject({ id: OBJET, shape: { id: racine } });
    expect(objetSousB).toEqual(entreeDe('trappings', OBJET, a));
    expect(racineEtrangere).not.toBe(racine);
    expect(entreeDe('apparences', VARIANTE, a)).toMatchObject({ id: VARIANTE, shape: { id: racine } });
    expect(entreeDe('apparences', VARIANTE, b)).toMatchObject({ id: VARIANTE, shape: { id: racineEtrangere } });

    const op = jugerSousCatalogue<GameOp>(a, () => ({
      op: 'giveTrapping',
      objet: { id: idDe('trapping').parse(OBJET) },
      appearance: { id: idDe('apparence').parse(VARIANTE) },
    }));

    const porteur = combattantDeTest({ items: [] });
    const donner = (catalogue: Catalogue) =>
      applyOps(porteur, [op], { auteurId: null, catalogue, idNeuf: idsDeTest });

    donner(a);
    const etatAvantRefus = structuredClone(porteur);
    expect(porteur.items).toMatchObject([attendu]);
    expect(apparencesCandidates(porteur.items![0], a)).toEqual(candidats);

    expect(() => donner(b)).toThrow(refus);
    expect(porteur).toStrictEqual(etatAvantRefus);

    donner(a);
    expect(porteur.items).toHaveLength(2);
    const [premier, second] = porteur.items!;
    expect(premier).toStrictEqual(etatAvantRefus.items![0]);
    expect(second).toMatchObject(attendu);
    expect(second.uid).not.toBe(premier.uid);
    expect(apparencesCandidates(second, a)).toEqual(candidats);
  });
});
