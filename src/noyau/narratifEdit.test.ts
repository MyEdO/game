/**
 * #3059 — écrivains du narratif qui lisent le projet : unicité (inter-registres, règle globale, dans
 * l'entrée), propagation d'un renommage à toute référence, retrait refusé tant qu'une référence désigne.
 * Chaque résultat : aucune référence pendante (`fautesDeSites`), un narratif qui parse.
 */
import { describe, it, expect, vi } from 'vitest';
import { type Scene, type SceneEntity } from './monde/scene';
import { emptyNarratif } from './monde/campaignNarratif';
import { libelleDeLigne, porteurDeLId, refusDeRenommage, refusDeRetrait, renommeAuProjet, retireDuProjet, type ProjetEdite } from './narratifEdit';
import { narratifSchema, type NarratifBlock } from '../data/schemas/defs-scenes/narratif';
import { fautesDeSites, sitesDuProjet } from '../data/schemas/defs-scenes/refs-narratives';
import { catalogueDeTest, documentDeRaceDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { lignesNeuves } from '../data/schemas/defs-scenes/ecritures-du-narratif';
import { idDeFixture } from '../data/idDeFixture.testkit';
import * as collectionCle from '../data/schemas/grammaire/collection-cle';
import { objetDeCampagne } from '../scenes/fixtures/objetDeCampagne.testkit';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { catalogueDuBanc } from './banc.testkit';
import { emptyScene } from './monde/sceneNeuve';

const narratif = (): NarratifBlock => ({
  ...emptyNarratif(),
  affaires: [{ id: 'aff', titre: 'La route' }],
  indices: [
    { id: 'ind-lettre', affaireId: 'aff', kind: 'indice', titre: 'La lettre', stades: [{ id: 'lue', prose: 'a' }, { id: 'dechiffree', prose: 'b' }] },
    { id: 'ind-sceau', affaireId: 'aff', kind: 'indice', titre: 'Le sceau', refs: ['ind-lettre'], stades: [{ id: 'vu', prose: 'c' }] },
  ],
  documents: [{ id: 'doc-affiche', titre: 'L’affiche', prose: 'VOYAGEURS' }],
  etats: [{ id: 'humeur', label: 'Humeur', maison: 'fixture', forme: { kind: 'enum', valeurs: [{ id: 'calme', label: 'Calme' }, { id: 'furieux', label: 'Furieux' }] } } as NarratifBlock['etats'][number]],
});
const salle = (): Scene => ({
  ...emptyScene('scene-test', 4, 4),
  id: 'salle', label: 'Le relais',
  triggers: [{
    id: 't0', rect: { x: 0, y: 0, w: 1, h: 1 }, once: true,
    flow: { kind: 'sequence', etapes: [
      { kind: 'effet', effet: { type: 'document', documentId: 'doc-affiche' } },
      { kind: 'effet', effet: { type: 'revealClue', indiceId: 'ind-lettre', stade: 'dechiffree' } },
    ] },
  }],
});
const projet = (): ProjetEdite => ({ scenes: [salle()], worldMap: null, narratif: narratif() });
const CREATURE = idDeFixture('creature', 'creature-de-la-suite');
const POSSESSION = idDeFixture('trapping', 'possession-de-la-suite');
/** Le catalogue de la suite : la seule créature et la seule possession qu'elle déclare. */
const CAT = catalogueDeTest({
  'creatures.json': [{
    id: CREATURE, type: 'creatures', label: 'Créature de la suite', source: { book: 'LDB', page: 1 }, titre: null, folder: null,
    char: { B: 10 }, traits: [], optionals: [], skills: [], talents: [], trappings: [], spells: [], appearance: { species: 'humain' },
  }],
  'trappings.json': [{ id: POSSESSION, type: 'trappings', label: 'Possession de la suite', accord: 'feminin', categorie: 'trapping', subType: null, availability: null, qualities: [], price: null, source: { book: 'LDB', page: 1 } }],
});
const effets = (p: ProjetEdite) => (p.scenes[0].triggers[0].flow as { etapes: { effet: unknown }[] }).etapes.map((s) => s.effet);
const sain = (p: ProjetEdite) => {
  expect(fautesDeSites(sitesDuProjet(p), p.narratif), 'référence pendante').toEqual([]);
  expect(parserSousCatalogue(narratifSchema, p.narratif, CAT).success, 'le narratif ne parse pas').toBe(true);
};

describe('unicité d’un id', () => {
  it('nomme le porteur d’un autre registre, la règle globale, une sous-entrée sœur', () => {
    const n = narratif();
    expect(porteurDeLId(n, { registre: 'affaires', id: 'aff' }, 'ind-sceau', CAT)).toBe('l\'indice « Le sceau »');
    expect(porteurDeLId(n, { registre: 'affaires', id: 'aff' }, CREATURE, CAT)).toBe('la règle globale (créature, possession, véhicule ou structure)');
    expect(porteurDeLId(n, { registre: 'indices', id: 'ind-lettre', sous: 'lue' }, 'dechiffree', CAT)).toBe('le stade 2');
    expect(porteurDeLId(n, { registre: 'etats', id: 'humeur', sous: 'calme' }, 'furieux', CAT)).toBe('la valeur 2');
    expect(porteurDeLId(n, { registre: 'affaires', id: 'aff' }, 'aff', CAT)).toBeNull();
  });

  it('refusDeRenommage : vide, déjà porté ; inchangé et libre retenus', () => {
    const n = narratif();
    expect(refusDeRenommage(n, { registre: 'affaires', id: 'aff' }, '  ', CAT)).toBe('Identifiant vide');
    expect(refusDeRenommage(n, { registre: 'affaires', id: 'aff' }, 'doc-affiche', CAT)).toBe('Identifiant « doc-affiche » déjà porté par le document « L’affiche »');
    expect(refusDeRenommage(n, { registre: 'affaires', id: 'aff' }, 'aff', CAT)).toBeNull();
    expect(refusDeRenommage(n, { registre: 'affaires', id: 'aff' }, 'aff-neuve', CAT)).toBeNull();
  });
});

describe('renommeAuProjet', () => {
  it('une entrée : propage aux scènes, aux indices rattachés et aux recoupements', () => {
    const p = renommeAuProjet(projet(), { registre: 'indices', id: 'ind-lettre' }, ' ind-missive ', CAT);
    expect(p.narratif.indices.map((i) => i.id)).toEqual(['ind-missive', 'ind-sceau']);
    expect(p.narratif.indices[1].refs).toEqual(['ind-missive']);
    expect(effets(p)[1]).toEqual({ type: 'revealClue', indiceId: 'ind-missive', stade: 'dechiffree' });
    sain(p);
    const a = renommeAuProjet(projet(), { registre: 'affaires', id: 'aff' }, 'aff-route', CAT);
    expect(a.narratif.indices.map((i) => i.affaireId)).toEqual(['aff-route', 'aff-route']);
    sain(a);
  });

  it('une sous-entrée : stade et valeur, propagés', () => {
    const p = renommeAuProjet(projet(), { registre: 'indices', id: 'ind-lettre', sous: 'dechiffree' }, 'traduite', CAT);
    expect(p.narratif.indices[0].stades.map((s) => s.id)).toEqual(['lue', 'traduite']);
    expect(effets(p)[1]).toEqual({ type: 'revealClue', indiceId: 'ind-lettre', stade: 'traduite' });
    sain(p);
    const v = renommeAuProjet(projet(), { registre: 'etats', id: 'humeur', sous: 'calme' }, 'serein', CAT);
    expect((v.narratif.etats[0].forme as { valeurs: { id: string }[] }).valeurs.map((x) => x.id)).toEqual(['serein', 'furieux']);
    sain(v);
  });

  it('refusé : projet inchangé (doublon inter-registres, id global, stade sœur, vide)', () => {
    const p = projet();
    expect(renommeAuProjet(p, { registre: 'affaires', id: 'aff' }, 'doc-affiche', CAT)).toBe(p);
    expect(renommeAuProjet(p, { registre: 'affaires', id: 'aff' }, CREATURE, CAT)).toBe(p);
    expect(renommeAuProjet(p, { registre: 'indices', id: 'ind-lettre', sous: 'lue' }, 'dechiffree', CAT)).toBe(p);
    expect(renommeAuProjet(p, { registre: 'documents', id: 'doc-affiche' }, '', CAT)).toBe(p);
  });
});

describe('retireDuProjet', () => {
  it('une entrée désignée : refusé, la raison nomme le lieu ; projet inchangé', () => {
    const p = projet();
    expect(refusDeRetrait(p, { registre: 'documents', id: 'doc-affiche' }, CAT)).toBe('Encore désigné par : scène « Le relais » — changez ou retirez ces références d\'abord.');
    expect(retireDuProjet(p, { registre: 'documents', id: 'doc-affiche' }, CAT)).toBe(p);
    expect(retireDuProjet(p, { registre: 'affaires', id: 'aff' }, CAT)).toBe(p);
  });

  it('un indice libre : retiré, et ses recoupements avec lui', () => {
    const p = { ...projet(), scenes: [] };
    const out = retireDuProjet(p, { registre: 'indices', id: 'ind-lettre' }, CAT);
    expect(out.narratif.indices.map((i) => i.id)).toEqual(['ind-sceau']);
    expect(out.narratif.indices[0].refs).toBeUndefined();
    sain(out);
  });

  it('une sous-entrée : la dernière se garde, une désignée se refuse, une libre se retire', () => {
    const p = projet();
    expect(refusDeRetrait(p, { registre: 'indices', id: 'ind-sceau', sous: 'vu' }, CAT)).toBe('Un indice garde au moins un stade.');
    expect(retireDuProjet(p, { registre: 'indices', id: 'ind-lettre', sous: 'dechiffree' }, CAT)).toBe(p);
    const out = retireDuProjet(p, { registre: 'indices', id: 'ind-lettre', sous: 'lue' }, CAT);
    expect(out.narratif.indices[0].stades.map((s) => s.id)).toEqual(['dechiffree']);
    sain(out);
    const v = retireDuProjet(p, { registre: 'etats', id: 'humeur', sous: 'furieux' }, CAT);
    expect((v.narratif.etats[0].forme as { valeurs: { id: string }[] }).valeurs.map((x) => x.id)).toEqual(['calme']);
    expect(refusDeRetrait(v, { registre: 'etats', id: 'humeur', sous: 'calme' }, CAT)).toBe('Un état énuméré garde au moins une valeur.');
    sain(v);
  });
});

describe('objets du narratif : sites par clé ∪ sites de la portée ouverte sur leur registre (#4171)', () => {
  const objet = objetDeCampagne({}, catalogueDuBanc());
  const autre = objetDeCampagne({ id: 'hache-de-campagne', label: 'Hache de campagne' }, catalogueDuBanc());
  /** Le projet aux deux objets de campagne, le premier donné par un déclencheur de la salle. */
  const avecObjets = (): ProjetEdite => {
    const p = projet();
    p.narratif = { ...p.narratif, objets: [objet, autre] };
    p.scenes[0].triggers.push({ id: 'don', rect: { x: 1, y: 1, w: 1, h: 1 }, flow: { kind: 'effet', effet: { type: 'giveTrapping', objet: { id: objet.id } } } });
    return p;
  };
  const cible = { registre: 'objets', id: objet.id } as const;

  it('renommer vers un id déjà pris : un autre objet de campagne, une possession du catalogue, une créature ; refusé, dit, projet inchangé', () => {
    const p = avecObjets();
    const pris = [autre.id, POSSESSION, CREATURE];
    expect(pris.map((id) => refusDeRenommage(p.narratif, cible, id, CAT))).toEqual([
      'Identifiant « hache-de-campagne » déjà porté par l\'objet « Hache de campagne »',
      `Identifiant « ${POSSESSION} » déjà porté par la règle globale (créature, possession, véhicule ou structure)`,
      `Identifiant « ${CREATURE} » déjà porté par la règle globale (créature, possession, véhicule ou structure)`,
    ]);
    expect(pris.map((id) => renommeAuProjet(p, cible, id, CAT))).toEqual(pris.map(() => p));
  });

  it('la clé d’apparence d’un porteur se lit sous le catalogue passé : site de l’objet de campagne sous un catalogue sans l’id, référence du catalogue qui le porte', () => {
    const p = projet();
    p.narratif = { ...p.narratif, objets: [objetDeCampagne({ id: POSSESSION, label: 'Possession de campagne' }, catalogueDuBanc())] };
    p.scenes[0].entities = [{ id: 'porteur', kind: 'prop', decor: { id: 'coffre' }, pos: { x: 1, y: 1 }, appearance: { apparencesObjets: { [POSSESSION]: { id: 'epee' } } } } as SceneEntity];
    const retrait = { registre: 'objets', id: POSSESSION } as const;
    expect(refusDeRetrait(p, retrait, catalogueDeTest({}))).toBe('Encore désigné par : scène « Le relais » — changez ou retirez ces références d\'abord.');
    expect(refusDeRetrait(p, retrait, CAT)).toBeUndefined();
  });

  it('un objet que rien ne désigne se retire ; celui que donne un déclencheur se refuse, la salle nommée', () => {
    const p = avecObjets();
    expect(refusDeRetrait(p, { registre: 'objets', id: autre.id }, CAT)).toBeUndefined();
    expect(retireDuProjet(p, { registre: 'objets', id: autre.id }, CAT).narratif.objets.map((o) => o.id)).toEqual([objet.id]);
    expect(refusDeRetrait(p, cible, CAT)).toBe('Encore désigné par : scène « Le relais » — changez ou retirez ces références d\'abord.');
  });

  it('un registre sans portée (`documents`) : ses sites sont ceux par clé, sans co-descente (`sitesDeLaPortee` jamais lu) ; un objet la paie', () => {
    /** Les co-descentes d'une portée (`sitesDeLaPortee`, espionnée sur son namespace) pendant `f`. */
    const coDescentes = (f: () => void): number => {
      let n = 0;
      const ns = collectionCle as unknown as Record<string, unknown>;
      const vrai = ns.sitesDeLaPortee as (...a: unknown[]) => unknown;
      vi.spyOn(ns, 'sitesDeLaPortee', 'get').mockReturnValue((...a: unknown[]) => (n++, vrai(...a)));
      f();
      vi.restoreAllMocks();
      return n;
    };
    const p = avecObjets();
    expect(coDescentes(() => {
      expect(refusDeRetrait(p, { registre: 'documents', id: 'doc-affiche' }, CAT)).toBe('Encore désigné par : scène « Le relais » — changez ou retirez ces références d\'abord.');
      expect(effets(renommeAuProjet(p, { registre: 'documents', id: 'doc-affiche' }, 'doc-placard', CAT))[0]).toEqual({ type: 'document', documentId: 'doc-placard' });
    })).toBe(0);
    expect(coDescentes(() => refusDeRetrait(p, cible, CAT))).toBe(1);
  });
});

describe('libelleDeLigne — une ligne d’identité se libelle de l’individu de sa race (#5892)', () => {
  it('une race ajoutée par un livre se lit au libellé d’individu de son document, jamais à son id', () => {
    const race = { ...documentDeRaceDeTest('race-du-livre-de-test', { book: 'livre-de-base', page: 1 }), individu: 'Ressortissant du livre' };
    const cat = catalogueDeTest({ 'races.json': [race] });
    const libelles = lignesNeuves({ ancres: ['ancre'], reperes: [], lignes: [] }, [race.id]).map((l) => libelleDeLigne(l, cat));
    expect(libelles).toEqual(['Ressortissant du livre masculin', 'Ressortissant du livre féminin']);
  });
});
