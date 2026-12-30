import { beforeEach, describe, expect, it } from 'vitest';
import {
  AUX_ARMES_DE_TEST,
  catalogueDeTest,
  idDeFixtureSousCatalogue,
  REGLES_DES_FLUX,
  type LivreDeTest,
} from '../data/schemas/catalogue/catalogueDeTest.testkit';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { blessuresPosees, effectiveChar, poserLesBlessures } from './characteristics';
import { blessuresDeBase, combattantDeTest, FICHE_DE_TEST } from './combattantDeTest.testkit';
import { tickDurations } from './conditions';
import { CHUTE_DE_TEST } from './chute.testkit';
import { faitsDe } from './faits';
import { grantTrait } from './grantedTraits';
import { idsDeTest } from './idsDeTest.testkit';
import { applyOps } from './ops';
import { opSansObjet } from './ops/sansObjet';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { OpsCtx } from './ops/contexte';
import { brancherLeCatalogue, catalogueBranche } from './policy';
import { liveMorphRef } from './formeDEmprunt';
import type { EffectSource } from './types';
import { opsAuxDes } from './opsAuxDes.testkit';
import { deFixe } from './dice.testkit';

const source = { book: 'livre-de-base', page: 1 } as const;
const sort: EffectSource = { kind: 'sort', id: 'mue-du-temoin' };
const etat = (id: string): NonNullable<LivreDeTest['etats.json']>[number] =>
  ({ id, type: 'etats', label: id, source, marqueCouleur: '#ffffff', ...(id === 'munition-logee' && { blessureRetenueParPion: true as const }) });

const vide = catalogueDeTest({});
const mordant = idDeFixtureSousCatalogue('trait', 'mordant-prive', undefined, vide);
const intransmissible = idDeFixtureSousCatalogue('trait', 'non-transferable', undefined, vide);
const ciblePrivee = idDeFixtureSousCatalogue('trait', 'cible-privee', undefined, vide);
const formePrivee = idDeFixtureSousCatalogue('creature', 'forme-privee', undefined, vide);
const formeEtrangere = idDeFixtureSousCatalogue('creature', 'forme-etrangere', undefined, vide);
const profil = { id: 'profil-prive' };
const forme = (id: string, force: number): NonNullable<LivreDeTest['creatures.json']>[number] => ({
  id, type: 'creatures', label: id, titre: null, folder: 'Bêtes de test', source,
  char: { M: 4, 'capacite-de-combat': 35, 'capacite-de-tir': null, force, endurance: 30, initiative: 20, agilite: 30,
    dexterite: null, intelligence: 10, 'force-mentale': 15, sociabilite: null, B: 10 },
  traits: [{ id: mordant, value: 3 }, { id: intransmissible }],
  optionals: [], skills: [], talents: [], trappings: [], spells: [], appearance: { species: 'humain' },
});

function catalogue(variante: boolean, ambiant = false): Catalogue {
  return catalogueDeTest({
    'reglesOptionnelles.json': [...REGLES_DES_FLUX, {
      type: 'reglesOptionnelles', id: 'structure-soin-magique', label: 'Soin magique d’une Structure', citation: 'AA 77 l.41',
      group: 'Combat', kind: 'flag', default: false,
    }],
    ...AUX_ARMES_DE_TEST,
    regles: { 'structure-soin-magique': variante, 'combat-aa-blessures': 'aa', 'combat-mort-subite': variante ? 'tous' : 'off' },
    'regles.json': [CHUTE_DE_TEST],
    'etats.json': ['a-terre', 'inconscient', 'hemorragique', 'extenue', ...(ambiant ? [] : ['munition-logee'])].map(etat),
    'psychology.json': (['haine', 'animosite'] as const).map((id) => ({
      id, type: 'psychology', label: id, marqueCouleur: '#ff0000', rendu: null, targets: ['groupe'], source,
    })),
    'traits.json': [
      { id: profil.id, type: 'traits', label: 'Profil', source, passive: [
        { op: 'charMod', characteristic: 'force', mod: variante ? 12 : 4 },
        { op: 'charMod', characteristic: 'endurance', mod: variante ? 20 : 0 },
      ] },
      { id: mordant, type: 'traits', label: 'Mordant', source, capabilities: { psychType: variante ? 'terreur' : 'peur' } },
      { id: ciblePrivee, type: 'traits', label: 'Cible', source, capabilities: { psychType: variante ? 'animosite' : 'haine' } },
      { id: 'signe-frenesie', type: 'traits', label: 'Signe de frénésie', source, capabilities: { frenzyCapable: variante } },
      { id: intransmissible, type: 'traits', label: 'Non transférable', source },
    ],
    'creatures.json': [ambiant ? forme(formeEtrangere, 70) : forme(formePrivee, variante ? 61 : 51)],
  });
}

const metamorphose = (forme: Extract<GameOp, { op: 'polymorph' }>['creatures'][number]): GameOp => ({ op: 'polymorph', creatures: [forme], remplace: ['force', 'endurance', 'agilite', 'dexterite'], sansTraits: [{ id: intransmissible }] });
const a = catalogue(false);
const b = catalogue(true);
const c = catalogue(false, true);
const catalogues = [a, b, a] as const;
const contexte = (catalogue: Catalogue): OpsCtx => ({
  catalogue, auteurId: 'auteur', idNeuf: idsDeTest, defaultDurationRounds: 1, source: sort, sourceSpellId: sort.id,
});
const soin: GameOp = { op: 'heal', amount: 3 };
const mur = () => combattantDeTest({ bodyShape: 'structure', wounds: blessuresDeBase(40, 5) });

function porteurDuProfil(cat: Catalogue, points?: number) {
  const porteur = combattantDeTest();
  porteur.traits = [profil];
  porteur.liveTraits = [profil];
  poserLesBlessures(porteur, blessuresPosees(porteur, points, points, cat));
  return porteur;
}

beforeEach(() => {
  const avant = catalogueBranche();
  brancherLeCatalogue(() => c);
  return () => brancherLeCatalogue(avant ? () => avant : null);
});

describe('opérations sous le catalogue de leur partie', () => {
  it('décide si le soin magique a un objet pour une Structure', () => {
    expect(catalogues.map((cat) => opSansObjet(mur(), soin, contexte(cat)))).toEqual([{ op: 'heal' }, null, { op: 'heal' }]);
  });

  it('applique le soin magique à une Structure selon la règle de la partie', () => {
    const resultats = catalogues.map((cat) => {
      const cible = mur();
      applyOps(cible, [soin], contexte(cat));
      return cible.wounds.current;
    });
    expect(resultats).toEqual([5, 8, 5]);
  });

  it('borne le soin par la munition logée connue de la partie', () => {
    for (const cat of catalogues) {
      const cible = combattantDeTest({ conditions: [{ id: 'munition-logee', value: 1 }], wounds: blessuresDeBase(12, 10) });
      expect(opSansObjet(cible, soin, contexte(cat))).toBeNull();
      applyOps(cible, [soin], contexte(cat));
      expect(cible.wounds.current).toBe(11);
    }
  });

  it('pose la contribution psychologique du Trait accordé par le sort', () => {
    const resultats = catalogues.map((cat) => {
      const cible = combattantDeTest();
      applyOps(cible, [{ op: 'grantTrait', trait: { id: mordant, value: 3 } }], contexte(cat));
      expect(cible.activeEffects?.[0]?.grantedTrait?.src).toEqual(sort);
      return [cible.causesPeur ?? null, cible.causesTerreur ?? null];
    });
    expect(resultats).toEqual([[3, null], [null, 3], [3, null]]);
  });

  it('retire la contribution du Trait permanent de la source et conserve le Trait natif', () => {
    const resultats = catalogues.map((cat) => {
      const cible = combattantDeTest();
      const natif = grantTrait(cible, { id: ciblePrivee }, undefined, cat);
      grantTrait(cible, { id: ciblePrivee, src: sort }, undefined, cat);
      expect(cible.psychTraits).toHaveLength(2);
      expect(cible.activeEffects).toEqual([]);

      applyOps(cible, [{ op: 'removeTrait', trait: { id: ciblePrivee } }], contexte(cat));

      expect(cible.traits).toEqual([natif]);
      expect(cible.psychTraits?.every((t) => t.src === undefined)).toBe(true);
      return cible.psychTraits?.map((t) => t.type);
    });
    expect(resultats).toEqual([['haine'], ['animosite'], ['haine']]);
  });

  it('attribue le bannissement selon la Mort Subite déjà subie par la cible', () => {
    const auteurs = catalogues.map((cat) => {
      const cible = combattantDeTest({ porteurDeFiche: FICHE_DE_TEST, wounds: blessuresDeBase(12, 0) });
      applyOps(cible, [{ op: 'banish' }], contexte(cat));
      expect(cible.dead).toBe(true);
      expect(cible.deces).toMatchObject({ genre: 'bannissement' });
      return cible.misHorsDeCombatPar;
    });
    expect(auteurs).toEqual(['auteur', undefined, 'auteur']);
  });

  it('offre une suppression quand le Trait privé permet la Frénésie', () => {
    const effets = catalogues.map((cat) => {
      const cible = combattantDeTest({ traits: [{ id: 'signe-frenesie' }] });
      applyOps(cible, [{ op: 'suppressPsych' }], contexte(cat));
      return cible.activeEffects?.some((e) => e.suppressedPsych !== undefined);
    });
    expect(effets).toEqual([false, true, false]);
  });

  it('lit le Bonus d’Endurance pour les blessures et l’État de chute', () => {
    const resultats = catalogues.map((cat) => {
      const cible = porteurDuProfil(cat, 12);
      const journal = opsAuxDes(cible, [{ op: 'fall', hauteur: { metres: 1 } }], contexte(cat), deFixe(4));
      return [faitsDe(journal).find((f) => f.genre === 'blessures')?.valeur, cible.conditions.some((e) => e.id === 'a-terre')];
    });
    expect(resultats).toEqual([[-4, true], [-2, false], [-4, true]]);
  });

  it('applique le profil privé de la forme puis rétablit les caractéristiques et les Traits', () => {
    const resultats = catalogues.map((cat) => {
      const cible = porteurDuProfil(cat);
      applyOps(cible, [metamorphose(formePrivee)], contexte(cat));
      expect(liveMorphRef(cible)).toBe(formePrivee);
      expect(cible.traits?.map((t) => t.id)).toEqual([profil.id, mordant]);

      const forceSousLaForme = effectiveChar(cible, 'force', cat);
      tickDurations(cible, cat);

      expect(liveMorphRef(cible)).toBeUndefined();
      expect(cible.traits).toEqual([profil]);
      return [forceSousLaForme, effectiveChar(cible, 'force', cat)];
    });
    expect(resultats).toEqual([[51, 34], [61, 42], [51, 34]]);
  });

  it('refuse la forme absente de la partie même quand le catalogue ambiant la connaît', () => {
    for (const cat of catalogues) {
      const cible = combattantDeTest();
      expect(() => applyOps(cible, [metamorphose(formeEtrangere)], contexte(cat)))
        .toThrow(`[créature de la métamorphose] « ${formeEtrangere} » introuvable`);
      expect(cible.traits).toEqual([]);
      expect(liveMorphRef(cible)).toBeUndefined();
    }
  });
});
