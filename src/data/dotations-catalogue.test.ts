/**
 * CONTRAT POSITIF (#1463 L-ref-1, étendu au bestiaire par L-ref-1bis) — une dotation qui NOMME une possession du catalogue est une
 * RÉFÉRENCE, jamais du texte. L'index label → ids est construit sur `trappings.json` SEUL : c'est le
 * catalogue DU SITE, et la résolvabilité vers n'importe quel autre dataset n'y vaut rien (« Assistant »,
 * « Bureau », « Écuyer », « Munitions » sont des ids AILLEURS — ce ne sont pas des possessions).
 *
 * TROIS PORTES, dont la troisième est la seule à voir un pluriel du livre : le libellé ENTIER, la
 * TÊTE DE PARENTHÈSE (« Atelier (Magie) »), et le SINGULIER mot à mot (« Haches de lancer » ↔
 * `hache-de-lancer`, « Cartes » ↔ `carte`). Sans la troisième, une dotation au pluriel reste du texte
 * en silence — c'est cet angle mort qui avait laissé passer `tueur-3`.
 *
 * PÉRIMÈTRE : les TROIS datasets qui portent des dotations — `careerLevels.json` et `classes.json`
 * (dotations de PERSONNAGE), `creatures.json` (les Possessions d'un statbloc, MDG `85 - Bestiaire.md`
 * l.407 pour `long-drong-silver`). Le catalogue et les trois portes sont les mêmes pour les trois :
 * une possession NOMMÉE est une référence, quel que soit son porteur. Une carrière propre au 5e ne donne que des objets
 * que le 5e offre (`entreeDeLEdition`).
 */
import type { BrancheDeDotation } from './schemas/catalogue/objets';
import { trappingRefLabel } from './schemas/catalogue/libelles';
import { estMention } from './schemas/catalogue/objets';
import { levelsForCareer } from './schemas/catalogue/porteurs';
import { describe, expect, it } from 'vitest';
import { catalogueDuBanc } from '../noyau/banc.testkit';
import { careerLevels, careers, classes, creatures, trappings, type TrappingRef } from './index';
import { replier } from '../lib/ordre.mjs';
import { catalogueDuProcessus } from './catalogueDuProcessus';
import {
  bibliothequeDe, coeurDeLEntree, collectionDuCatalogue, composer, entreeDe, entreeDeLEdition,
} from './schemas/catalogue/catalogue';
import type { JokerDArme } from './schemas/catalogue/objets';
import { adresseDeCreation } from '../engine/adresseDeCreation';
import { auxDes, desDuTest } from '../engine/dice.testkit';
import { possessionLabel } from '../engine/possession';
import { possessionGrantsFromRefs } from '../engine/possessionGrants';
import { dotationsDuPnj, emplacementsDeDotation, libelleDeLaValeur, resolveTrappingChoices, valeursDeLEmplacement } from '../engine/trappingChoices';

/** Normalisation de libellé — `replier`, puis la ponctuation en espace, comme le scan de structures. */
const normaliser = (s: string) => replier(s).replace(/[^a-z0-9]+/g, ' ').trim();

/** SINGULIER mot à mot d'un libellé normalisé : « haches de lancer » → « hache de lancer ». */
const singulier = (s: string) =>
  normaliser(s)
    .split(' ')
    .map((mot) => mot.replace(/aux$/, 'al').replace(/[sx]$/, ''))
    .join(' ');

/** Tête de parenthèse : « Atelier (Magie) » → « Atelier ». */
const teteDeParenthese = (texte: string): string | undefined => {
  const m = /^(.*?)\s*\(([^()]*(?:\([^()]*\)[^()]*)*)\)\s*$/.exec(texte);
  return m ? m[1] : undefined;
};

const PAR_LABEL = new Map<string, string[]>();
const PAR_SINGULIER = new Map<string, string[]>();
for (const t of trappings) {
  const k = normaliser(t.label);
  PAR_LABEL.set(k, [...(PAR_LABEL.get(k) ?? []), t.id]);
  const s = singulier(t.label);
  PAR_SINGULIER.set(s, [...(PAR_SINGULIER.get(s) ?? []), t.id]);
}

/** Toutes les dotations des deux datasets, branches de `pick` et membres de lot compris, avec leur porteur. */
const dotations = (): { porteur: string; ref: TrappingRef }[] => {
  const out: { porteur: string; ref: TrappingRef }[] = [];
  const pousser = (porteur: string, refs: readonly BrancheDeDotation[]) => {
    for (const ref of refs) {
      if ('lot' in ref) pousser(porteur, ref.lot);
      else out.push({ porteur, ref });
      if ('pick' in ref) pousser(porteur, ref.of);
    }
  };
  for (const c of classes) pousser(`classes.json › ${c.id}`, c.trappings);
  for (const l of careerLevels) pousser(`careerLevels.json › ${l.id}`, l.trappings);
  for (const c of creatures) pousser(`creatures.json › ${c.id}`, c.trappings);
  return out;
};

describe('dotations : ce que le catalogue NOMME est une référence (#1463 L-ref-1)', () => {
  it('le périmètre n’est pas vide — les trois datasets portent bien des dotations', () => {
    expect(dotations().length).toBeGreaterThan(700);
    expect(
      dotations().filter((d) => d.porteur.startsWith('creatures.json')).length,
      'le bestiaire doit être DANS le périmètre — sans lui, ses `{text}` ne sont vus par aucune porte',
    ).toBeGreaterThan(100);
  });

  it('les trois portes MORDENT — libellé entier, singulier, tête de parenthèse (contre-épreuve)', () => {
    expect(PAR_LABEL.get(normaliser('Dague')), '« Dague » doit être au catalogue').toEqual(['dague']);
    expect(
      PAR_SINGULIER.get(singulier('Haches de lancer')),
      'la porte SINGULIER doit ramener `hache-de-lancer` — c’est la seule qui voyait ce pluriel',
    ).toContain('hache-de-lancer');
    expect(teteDeParenthese('Atelier (Magie)')).toBe('Atelier');
    expect(PAR_SINGULIER.get(singulier('Sa Honte')), '« Sa Honte » ne nomme aucune possession').toBeUndefined();
  });

  it('aucun libellé libre de dotation (`label` d’une mention) ne nomme une possession du catalogue', () => {
    const aLier: string[] = [];
    for (const { porteur, ref } of dotations()) {
      const libre = estMention(ref) ? ref.label : undefined;
      if (libre === undefined) continue;
      const exact = PAR_LABEL.get(normaliser(libre));
      if (exact) {
        aLier.push(`${porteur} : « ${libre} » EST le libellé de ${exact.join('/')} — s’écrit {id}`);
        continue;
      }
      const pluriel = PAR_SINGULIER.get(singulier(libre));
      if (pluriel) {
        aLier.push(`${porteur} : « ${libre} » est la graphie au PLURIEL de ${pluriel.join('/')} — s’écrit {id}`);
        continue;
      }
      const tete = teteDeParenthese(libre);
      const cible = tete == null ? undefined : (PAR_LABEL.get(normaliser(tete)) ?? PAR_SINGULIER.get(singulier(tete)));
      if (cible)
        aLier.push(`${porteur} : « ${libre} » nomme ${cible.join('/')} + une spécialisation — s’écrit {id, spec}`);
    }
    expect(aLier, `dotation(s) à lier au catalogue :\n${aLier.join('\n')}`).toEqual([]);
  });

  /**
   * ARBITRAGE ÉPINGLÉ : deux entrées du catalogue portent le MÊME libellé « Carreau » — `carreau`
   * (munition d'arbalète) et `carreau-de-baliste` (munition de siège). Les dotations que le livre
   * écrit « arbalète (de poing) et dix carreaux » (`LDB 08 l.1467, l.1577, l.2860, l.3277, l.3440 ;
   * `MDG 43 l.59 ; `MDG 77 l.57) visent l'arbalète — distinction que `MDG 57 l.13 pose explicitement. L'index
   * libellé → ids n'est donc PAS injectif : sans cet arbitrage, un appariement par libellé peut poser
   * la mauvaise munition en silence.
   */
  it('« Carreaux » vise `carreau`, jamais `carreau-de-baliste` (homonymie de libellé au catalogue)', () => {
    expect(
      PAR_LABEL.get(normaliser('Carreau'))?.slice().sort(),
      'l’homonymie a disparu du catalogue — l’arbitrage perd son objet',
    ).toEqual(['carreau', 'carreau-de-baliste']);
    const munitions = dotations().filter(({ ref }) => 'id' in ref && (ref.id === 'carreau' || ref.id === 'carreau-de-baliste'));
    expect(
      munitions.filter(({ ref }) => 'id' in ref && ref.id === 'carreau-de-baliste').map((m) => m.porteur),
      'aucune dotation de carrière ne prend la munition de SIÈGE',
    ).toEqual([]);
    const porteurs = munitions.map((m) => m.porteur);
    expect(porteurs, `les porteurs de carreaux : ${porteurs.join(', ')}`).toEqual(expect.arrayContaining([
      'careerLevels.json › patrouilleur-routier-1',
      'careerLevels.json › specialiste-de-siege-1',
      'creatures.json › mercenaire-experimente',
    ]));
  });

  it('chaque forme de dotation a son libellé : somme, objet valant sa somme, mention et son nombre, choix de mentions', () => {
    const libelles = ([
      { monnaie: 'gold', count: { fixed: 20 } },
      { monnaie: 'silver', count: { roll: { n: 3, sides: 10 } } },
      { id: 'bijoux', value: { monnaie: 'gold', count: { roll: { n: 3, sides: 10 } } } },
      { label: 'Pamphlétaires', nature: 'personne', count: { fixed: 3 } },
      { pick: 1, of: [{ label: 'Ferme', nature: 'immeuble' }, { label: 'Droits de pâturage', nature: 'titre' }] },
    ] satisfies TrappingRef[]).map((ref) => trappingRefLabel(ref, catalogueDuProcessus()));
    expect(libelles).toEqual(['20 couronnes d\'or', '3d10 pistoles d\'argent', 'Bijoux valant 3d10 couronnes d\'or', 'Pamphlétaires (3)', 'Ferme ou Droits de pâturage']);
  });

  it('la `spec` d’une dotation s’AFFICHE — sur la donnée réelle, jamais une réf forgée', () => {
    const site = dotations().find(({ ref }) => 'spec' in ref && ref.id === 'outils-professionnels' && ref.spec === 'marechal-ferrant');
    expect(site, 'aucune dotation `outils-professionnels (Maréchal-ferrant)` en donnée — le témoin a disparu').toBeTruthy();
    expect(trappingRefLabel(site!.ref, catalogueDuProcessus())).toBe('Outils professionnels (Maréchal-ferrant)');
    const choix = dotations().find(({ ref }) => 'pick' in ref && ref.of.some((b) => 'spec' in b && b.id === 'atelier' && b.spec != null));
    expect(choix, 'aucun choix de dotation `atelier` spécialisé en donnée — le témoin a disparu').toBeTruthy();
    expect(trappingRefLabel(choix!.ref, catalogueDuProcessus())).toBe('Atelier (Ingénierie) ou Atelier (Magie)');
    const compte = dotations().find(({ ref }) => 'id' in ref && ref.id === 'carreau' && ref.count != null);
    expect(trappingRefLabel(compte!.ref, catalogueDuProcessus())).toBe('Carreau (10)');
  });
});

describe('choix de dotation dans le corpus', () => {
  const cat = catalogueDuProcessus();

  it('le Maître artilleur choisit sa pièce d’artillerie parmi les douze engins d’AA, résolue en engin possédé (AA 10 l.234 ; AA 78 l.41-59 ; #4053)', () => {
    const dotations = dotationsDuPnj('artilleur', 4, cat);
    const piece = emplacementsDeDotation(dotations, cat).find((e) => e.sorte === 'branches' && e.ref.of.every((b) => 'type' in b && b.type === 'engin'))!;
    expect(valeursDeLEmplacement(piece, { size: 'moyenne' }, cat).map((v) => libelleDeLaValeur(piece, v, cat))).toEqual([
      'Baliste', 'Catapulte (petite)', 'Catapulte (moyenne)', 'Catapulte (grande)', 'Batterie tonnerre de feu', 'Canon à répétition',
      'Canon à répétition feu d\'enfer', 'Canon (petit)', 'Canon (moyen)', 'Canon (grand)', 'Mortier', 'Pierrier',
    ]);
    const choixAA = collectionDuCatalogue('siegeEngines', catalogueDuProcessus()).filter((engin) => engin.source.book === 'aux-armes').map((engin) => engin.id);
    const octroyes = valeursDeLEmplacement(piece, { size: 'moyenne' }, cat).map((index) => {
      const resolues = resolveTrappingChoices(dotations, { [piece.adresse]: index }, cat).map(({ ref }) => ref);
      expect(resolues).toContainEqual({ label: 'Affût', nature: 'vehicule' });
      const possessions = possessionGrantsFromRefs(resolues, 'artilleur', auxDes(desDuTest), 0, catalogueDuBanc()).filter((p) => p.nature === 'engin');
      expect(possessions).toHaveLength(1);
      const [p] = possessions;
      expect(p).toMatchObject({ ownerId: 'artilleur', items: [] });
      expect(possessionLabel(p)).toBe(entreeDe('siegeEngines', p.trappingId, catalogueDuProcessus())?.label);
      return p.trappingId;
    });
    expect(octroyes).toEqual(choixAA);
  });

  it('chaque Groupe d’armes nommé par un joker de la donnée offre au moins une arme', () => {
    const groupes = new Set<NonNullable<JokerDArme['groupe']>['id']>();
    const lire = (refs: readonly BrancheDeDotation[]): void => refs.forEach((r) => ('pick' in r ? lire(r.of) : 'wildcard' in r && r.wildcard === 'arme' && r.groupe && groupes.add(r.groupe.id)));
    careerLevels.forEach((l) => lire(l.trappings));
    expect(groupes.size).toBeGreaterThan(0);
    for (const g of groupes) expect(valeursDeLEmplacement({ adresse: adresseDeCreation.dotation([0]), chemin: [0], sorte: 'joker', ref: { wildcard: 'arme', groupe: { id: g } } }, { size: 'moyenne' }, cat).length, g).toBeGreaterThan(0);
  });
});

describe('les dotations d’une carrière propre au 5e ne donnent que des objets du 5e (CRB 116 l.3-35 ; #6981)', () => {
  const SOUS_5E = composer(bibliothequeDe(catalogueDuProcessus()), { ...catalogueDuProcessus().composition, coeur: '5e' });
  const objets = collectionDuCatalogue('trappings', SOUS_5E);
  const ids = (refs: readonly BrancheDeDotation[]): string[] =>
    refs.flatMap((r) => [...('lot' in r ? ids(r.lot) : []), ...('pick' in r ? ids(r.of) : []), ...('id' in r && r.id ? [r.id] : [])]);
  const niveaux = careers.filter((c) => coeurDeLEntree(c, SOUS_5E) === '5e').flatMap((c) => levelsForCareer(c.id, catalogueDuProcessus()));

  it.each(niveaux.map((l) => l.id))('%s', (niveau) => {
    const l = niveaux.find((x) => x.id === niveau)!;
    const horsEdition = ids(l.trappings).filter((id) => {
      const objet = entreeDe('trappings', id, SOUS_5E);
      return objet !== undefined && !entreeDeLEdition(objet, objets, '5e', SOUS_5E);
    });
    expect(horsEdition).toEqual([]);
  });
});
