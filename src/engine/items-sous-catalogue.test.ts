import { describe, expect, it } from 'vitest';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, type LivreDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { jugerSousCatalogue } from '../data/schemas/catalogue/references';
import { idDe } from '../data/schemas/grammaire/ref';
import { combattantDeTest } from './combattantDeTest.testkit';
import { idsDeTest } from './idsDeTest.testkit';
import { cataloguesDApparenceDObjetDeTest } from './items-apparences-sous-catalogue.testkit';
import { apparencesCandidates } from './items/apparence';
import { gabaritDObjet, itemFromTrappingById } from './items/gabarit';
import { itemFromGive } from './items/don';
import { objetAuProfilEffectif } from './items/profilEffectif';
import { objetLePlusPrecieux, objetsAPrix } from './items/inventaire';

const SOURCE = { book: 'livre-de-base', page: 294 };
const SOURCE_REVISEE = { book: 'aux-armes', page: 89 };

it('sélectionne parmi les possessions du héros celle qui a un prix dans le catalogue reçu', () => {
  const ids = ['possession-privee-a', 'possession-privee-b'] as const;
  const catalogueAvecPrix = (objetAPrix: string) => catalogueDeTest({
    'trappings.json': ids.map<NonNullable<LivreDeTest['trappings.json']>[number]>((id) => ({
      id, type: 'trappings', label: id, accord: 'masculin', categorie: 'trapping', subType: null, availability: null,
      qualities: [], price: id === objetAPrix ? { gold: 0, silver: 0, brass: 1 } : null, source: SOURCE,
    })),
  });
  const a = catalogueAvecPrix(ids[0]);
  const b = catalogueAvecPrix(ids[1]);
  const items = ids.map((id) => itemFromTrappingById(id, idsDeTest, undefined, undefined, a)!);
  const heros = combattantDeTest({ camp: 'groupe', items });

  for (const [cat, objet] of [[a, items[0]], [b, items[1]], [a, items[0]]] as const) {
    expect(objetLePlusPrecieux(heros, cat)).toBe(objet);
    expect(objetsAPrix(heros, cat)).toEqual([objet]);
  }
});

describe('la valeur qui classe l’objet le plus précieux (LDB 22 l.107)', () => {
  type Prix = { gold: number; silver: number; brass: number };
  const fiche = (id: string, categorie: string, price: Prix | null, extra: Record<string, unknown> = {}) => ({
    id, type: 'trappings', label: id, accord: 'masculin', categorie, subType: null, availability: null, qualities: [], price, source: SOURCE, ...extra,
  }) as NonNullable<LivreDeTest['trappings.json']>[number];
  const QUALITE = { id: 'atout-d-objet-de-fixture', type: 'qualities', label: 'Atout d’objet de fixture', polarite: 'atout', subType: 'objet', desc: 'Qualité de fixture.', source: SOURCE } as NonNullable<LivreDeTest['qualities.json']>[number];
  const cat = catalogueDeTest({
    'trappings.json': [
      fiche('possession-sans-prix-de-fixture', 'trapping', null),
      fiche('possession-a-une-couronne', 'trapping', { gold: 1, silver: 0, brass: 0 }),
      fiche('munition-par-douze-de-fixture', 'ammunition', { gold: 0, silver: 5, brass: 0 }, { packSize: 12 }),
      fiche('lot-de-six-hors-munition', 'trapping', { gold: 0, silver: 10, brass: 0 }, { packSize: 6 }),
      fiche('possession-a-huit-sous', 'trapping', { gold: 0, silver: 8, brass: 0 }),
      fiche('possession-a-douze-sous', 'trapping', { gold: 0, silver: 1, brass: 0 }),
      fiche('possession-a-vingt-cuivres', 'trapping', { gold: 0, silver: 0, brass: 20 }),
    ],
    'qualities.json': [QUALITE],
  });
  const objet = (id: string) => itemFromTrappingById(id, idsDeTest, undefined, undefined, cat)!;
  const plusPrecieux = (items: ReturnType<typeof objet>[]) => objetLePlusPrecieux(combattantDeTest({ camp: 'groupe', items }), cat);

  it('le prix d’instance compte : une possession sans prix de fiche, valuée à sa naissance, est retenue', () => {
    const bijou = { ...objet('possession-sans-prix-de-fixture'), valeurDeMarche: { gold: 2, silver: 0, brass: 0 } };
    const couronne = objet('possession-a-une-couronne');
    expect(plusPrecieux([couronne, bijou])).toBe(bijou);
  });

  it('une munition née de son paquet vaut le prix du lot, pas celui du lot par unité (LDB 62 l.113)', () => {
    const paquet = objet('munition-par-douze-de-fixture');
    expect(paquet.qty).toBe(12);
    const couronne = objet('possession-a-une-couronne');
    expect(plusPrecieux([paquet, couronne])).toBe(couronne);
  });

  it('un lot hors munition, né d’un seul achat, vaut son lot (LDB 65 l.19)', () => {
    const lot = objet('lot-de-six-hors-munition');
    const huit = objet('possession-a-huit-sous');
    expect(plusPrecieux([huit, lot])).toBe(lot);
  });

  it('une pile compte pour un seul de ses achats : soixante objets à huit sous valent moins qu’une couronne (MyEdO/game#7967)', () => {
    const pile = { ...objet('possession-a-huit-sous'), qty: 60 };
    const couronne = objet('possession-a-une-couronne');
    expect(plusPrecieux([pile, couronne])).toBe(couronne);
  });

  it('la Fabrication compte : un Atout d’objet double le prix de la fiche (LDB 60 l.11)', () => {
    const simple = objet('possession-a-douze-sous');
    const deQualite = { ...objet('possession-a-douze-sous'), uid: 'objet-de-qualite', qualities: [{ id: QUALITE.id }] };
    const autre = objet('possession-a-vingt-cuivres');
    expect(plusPrecieux([simple, autre])).toBe(autre);
    expect(plusPrecieux([simple, autre, deQualite])).toBe(deQualite);
  });
});

describe('naissance d’un objet sous le catalogue reçu', () => {
  const { a, b, attendu, candidats, refus, objet: OBJET, variante: VARIANTE, racine: RACINE_ADMISE } =
    cataloguesDApparenceDObjetDeTest((apparences, trappings) => catalogueDeTest({
      'apparences.json': apparences,
      'trappings.json': trappings,
    }));

  it('admet la variante privée dans son livre et refuse sa racine étrangère dans l’autre', () => {
    const donner = (cat: Catalogue) =>
      itemFromGive({ trappingId: OBJET, appearance: { id: VARIANTE } }, idsDeTest, undefined, undefined, undefined, cat);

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
    { id: ARMEMENT_AA, type: 'reglesOptionnelles', label: 'Armement de test', group: 'Combat', kind: 'flag', default: false, citation: 'AA 48 l.53-67', source: SOURCE_REVISEE },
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
    id: ARME, type: 'trappings', label: 'Arme de la fixture', accord: 'feminin', categorie: 'melee', subType: null,
    availability: null, price: null, source: SOURCE, ...base,
    variants: [{ when: { rule: ARMEMENT_AA }, ...variante }],
  };
}

describe('profil du cœur et profil effectif sous le même catalogue', () => {
  const baseA = profil(3, imprimeeA);
  const baseB = profil(5, imprimeeB);
  const varianteA = profil(7, reviseeA);
  const varianteB = profil(11, reviseeB);
  const ficheA = ficheArme(baseA, varianteA);
  const ficheB = ficheArme(baseB, varianteB);
  const a = catalogueDeTest({ ...livreDe(registre), 'trappings.json': [ficheA], regles: { [ARMEMENT_AA]: true } });
  const b = catalogueDeTest({ ...livreDe(registre), 'trappings.json': [ficheB], regles: { [ARMEMENT_AA]: true } });

  it('copie le profil du cœur et conserve l’occurrence attachée à chaque reprojection', () => {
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
        if (projection.damage) expect(projection.damage, 'une copie, jamais l’objet du catalogue').not.toBe(entreeDe('trappings', portee.trappingId!, cat)?.damage);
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

    const aSansVariante = catalogueDeTest({ ...livreDe(registre), 'trappings.json': [ficheA] });
    expect(objetAuProfilEffectif(premier.portee, aSansVariante)).toBe(premier.portee);
  });

  it('ramène la fiche effective à celle du cœur et respecte la réponse d’un résolveur injecté', () => {
    const effectif = (id: string) => entreeDe('trappings', id, a);
    expect(gabaritDObjet(ARME, effectif, undefined, a)).toMatchObject(baseA);

    const locale = { ...ficheA, ...profil(19, imprimeeB) };
    expect(gabaritDObjet(ARME, () => locale, undefined, a)).toMatchObject(profil(19, imprimeeB));
    expect(gabaritDObjet(ARME, () => undefined, undefined, a)).toBeNull();
  });
});
