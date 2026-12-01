import { describe, expect, it } from 'vitest';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { jugerSousCatalogue } from '../data/schemas/catalogue/references';
import { idDe } from '../data/schemas/grammaire/ref';
import { combattantDeTest } from './combattantDeTest.testkit';
import { makeRNG } from './dice';
import { idsDeTest } from './idsDeTest.testkit';
import { cataloguesDApparenceDObjetDeTest } from './items-apparences-sous-catalogue.testkit';
import { apparencesCandidates, gabaritDObjet, itemFromGive, itemFromTrappingById, objetAuHasard, objetAuProfilEffectif, objetLePlusPrecieux } from './items';

const SOURCE = { book: 'livre-de-base', page: 294 };
const SOURCE_REVISEE = { book: 'aux-armes', page: 89 };

it('sélectionne parmi les possessions du héros celle qui a un prix dans le catalogue reçu', () => {
  const ids = ['possession-privee-a', 'possession-privee-b'] as const;
  const catalogueAvecPrix = (objetAPrix: string) => catalogueDeTest({
    'trappings.json': ids.map<NonNullable<LivreDeTest['trappings.json']>[number]>((id) => ({
      id, type: 'trappings', label: id, categorie: 'trapping', subType: null, availability: null,
      qualities: [], price: id === objetAPrix ? { gold: 0, silver: 0, brass: 1 } : null, source: SOURCE,
    })),
  });
  const a = catalogueAvecPrix(ids[0]);
  const b = catalogueAvecPrix(ids[1]);
  const items = ids.map((id) => itemFromTrappingById(id, idsDeTest, undefined, undefined, a)!);
  const heros = combattantDeTest({ kind: 'heros', items });

  for (const [cat, objet] of [[a, items[0]], [b, items[1]], [a, items[0]]] as const) {
    expect(objetLePlusPrecieux(heros, cat)).toBe(objet);
    expect(objetAuHasard(heros, makeRNG(1), cat)).toBe(objet);
  }
});

describe('naissance d’un objet sous le catalogue reçu', () => {
  const { a, b, attendu, candidats, refus, objet: OBJET, variante: VARIANTE, racine: RACINE_ADMISE } =
    cataloguesDApparenceDObjetDeTest((apparences, trappings) => catalogueDeTest({
      'apparences.json': apparences,
      'trappings.json': trappings,
    }));

  it('admet la variante privée dans son livre et refuse sa racine étrangère dans l’autre', () => {
    const donner = (cat: Catalogue) =>
      itemFromGive({ trappingId: OBJET, apparence: { id: VARIANTE } }, idsDeTest, undefined, undefined, undefined, cat);

    const premier = donner(a);
    expect(premier).toMatchObject(attendu);
    expect(apparencesCandidates(premier, a)).toEqual(candidats);
    expect(() => donner(b)).toThrow(refus);
    expect(apparencesCandidates(premier, b)).toEqual([RACINE_ADMISE]);

    const dernier = donner(a);
    expect(dernier).toMatchObject(attendu);
    expect(apparencesCandidates(dernier, a)).toEqual(candidats);
  });
});

const ARME = 'arme-privee-a-profils';
const ARMEMENT_AA = 'combat-aa-armement';
const registre = catalogueDeTest({
  'reglesOptionnelles.json': [
    { id: ARMEMENT_AA, type: 'reglesOptionnelles', label: 'Armement de test', group: 'Combat', kind: 'flag', default: false, ref: 'AA 08 l.63-77', source: SOURCE_REVISEE },
  ],
  'qualities.json': ['imprimee-a', 'imprimee-b', 'revisee-a', 'revisee-b'].map<NonNullable<LivreDeTest['qualities.json']>[number]>((id) => ({
    id, type: 'qualities', label: id, polarite: 'atout', subType: 'arme', desc: 'Qualité de la fixture.', source: SOURCE,
  })),
});

const [imprimeeA, imprimeeB, reviseeA, reviseeB] = jugerSousCatalogue(registre, () => {
  const qualite = idDe('quality');
  return [qualite.parse('imprimee-a'), qualite.parse('imprimee-b'), qualite.parse('revisee-a'), qualite.parse('revisee-b')] as const;
});

function profil(flat: number, id: typeof imprimeeA) {
  return { damage: { plusBF: false as const, flat }, qualities: [{ id }] };
}

function ficheArme(base: ReturnType<typeof profil>, variante: ReturnType<typeof profil>): NonNullable<LivreDeTest['trappings.json']>[number] {
  return {
    id: ARME, type: 'trappings', label: 'Arme de la fixture', categorie: 'melee', subType: null,
    availability: null, price: null, source: SOURCE, ...base,
    variants: [{ when: { rule: ARMEMENT_AA }, ...variante }],
  };
}

describe('profil brut et profil effectif sous le même catalogue', () => {
  const baseA = profil(3, imprimeeA);
  const baseB = profil(5, imprimeeB);
  const varianteA = profil(7, reviseeA);
  const varianteB = profil(11, reviseeB);
  const ficheA = ficheArme(baseA, varianteA);
  const ficheB = ficheArme(baseB, varianteB);
  const a = catalogueDeTest({ ...registre, 'trappings.json': [ficheA], regles: { [ARMEMENT_AA]: true } });
  const b = catalogueDeTest({ ...registre, 'trappings.json': [ficheB], regles: { [ARMEMENT_AA]: true } });

  it('copie le profil brut et conserve l’occurrence attachée à chaque reprojection', () => {
    function naissanceEtProjection(
      cat: Catalogue,
      base: ReturnType<typeof profil>,
      variante: ReturnType<typeof profil>,
    ) {
      expect(gabaritDObjet(ARME, undefined, undefined, cat)).toMatchObject(base);
      const portee = itemFromTrappingById(ARME, idsDeTest, undefined, undefined, cat)!;
      expect(portee).toMatchObject(base);
      const ajoutee = { ...base.qualities[0] };
      portee.qualities.push(ajoutee);

      function verifierProjection() {
        const projection = objetAuProfilEffectif(portee, cat);
        expect(projection).not.toBe(portee);
        expect(projection.uid).toBe(portee.uid);
        expect(projection.damage).toEqual(variante.damage);
        expect(projection.qualities).toEqual([...variante.qualities, ajoutee]);
        expect(projection.qualities[1]).toBe(ajoutee);
        expect(portee.damage).toEqual(base.damage);
        expect(portee.qualities).toEqual([...base.qualities, ajoutee]);
        expect(entreeDe('trappings', ARME, cat)).toMatchObject(variante);
      }

      verifierProjection();
      return { portee, verifierProjection };
    }

    const premier = naissanceEtProjection(a, baseA, varianteA);
    naissanceEtProjection(b, baseB, varianteB);
    premier.verifierProjection();
    expect(ficheA.qualities).toEqual(baseA.qualities);
    expect(ficheB.qualities).toEqual(baseB.qualities);

    const aSansVariante = catalogueDeTest({ ...registre, 'trappings.json': [ficheA] });
    expect(objetAuProfilEffectif(premier.portee, aSansVariante)).toBe(premier.portee);
  });

  it('ramène la fiche effective à son brut et respecte la réponse d’un résolveur injecté', () => {
    const effectif = (id: string) => entreeDe('trappings', id, a);
    expect(gabaritDObjet(ARME, effectif, undefined, a)).toMatchObject(baseA);

    const locale = { ...ficheA, ...profil(19, imprimeeB) };
    expect(gabaritDObjet(ARME, () => locale, undefined, a)).toMatchObject(profil(19, imprimeeB));
    expect(gabaritDObjet(ARME, () => undefined, undefined, a)).toBeNull();
  });
});
