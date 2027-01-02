/**
 * Les sorts et les Prières que les Talents d'un lanceur lui donnent au choix : création, achat, PNJ. Vieille Foi :
 * ADE3 53 l.13-15 ; barèmes : LDB 10 l.623, l.681-719 ; CRB 021 l.35-43, l.117-129, l.346-358, l.468-480.
 */
import { describe, expect, it } from 'vitest';
import { BIBLIOTHEQUE } from '../../data/_racines-vivantes.generated';
import { collectionDuCatalogue, composer, entreeDe, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { spellCost, verdictApprentissage } from '../../engine/grimoire';
import { choixDeSorts, sortsDuPnj } from '../../engine/sortsDuPnj';
import { appliquerAcquisitions } from '../../engine/talentEffects';
import { combattantDeTest } from '../../engine/combattantDeTest.testkit';
import { idsDeTest } from '../../engine/idsDeTest.testkit';
import type { Combatant, TalentInstance } from '../../engine/types';
import { refusDAchatDuSort } from '../depenseDePx';
import { sourceDeLaGraine } from '../rollSeam';
import { divinitesABatir } from '../verdictsDInterlude/benedictions';
import { buildHero, refusDuSousEcran } from './choixDuBrouillon';
import { choixDeSortsDuBrouillon, withCareerTalent, withSortChoisi } from './brouillon';
import { newDraft, withCareer, withSpecies, type CreatorDraft } from './tiragesDuBrouillon';
import { brouillonAuxJets } from './remplir.testkit';
import { apresLeGeste } from './pagesDeLaCreation';
import { rubriquesDeLaPage } from './vueDeLaCreation';

const QUATRE = composer(BIBLIOTHEQUE, { regles: {}, coeur: '4e' });
const CINQ = composer(BIBLIOTHEQUE, { regles: {}, coeur: '5e' });
const CULTE = 'vieille-foi';
const ORDINAIRE = 'solkan';
const PRIERES = entreeDe('gods', CULTE, QUATRE)!.blessings;
const BENI: TalentInstance = { talentId: 'beni', spec: CULTE, times: 1 };
const INVOCATION: TalentInstance = { talentId: 'invocation', spec: CULTE, times: 1 };

const sp = (id: string, cat: Catalogue) => entreeDe('spells', id, cat)!;
const lanceur = (talents: TalentInstance[], spells: readonly string[]): Combatant =>
  combattantDeTest({ id: 'h', camp: 'groupe', talents, spells: [...spells], xp: 1000 });
/** Ce que coûte la Prière qui suit les `n` premières de la liste. */
const prixApres = (n: number, talents: TalentInstance[], cat: Catalogue) => spellCost(lanceur(talents, PRIERES.slice(0, n)), sp(PRIERES[n], cat), cat);

describe('un prêtre de la Vieille Foi à la création (ADE3 53 l.13)', () => {
  const cat = QUATRE;
  const pretre = (): CreatorDraft => {
    const d = brouillonAuxJets(withCareerTalent(withCareer(withSpecies(newDraft(11, cat), 'humains-reiklander'), 'pretre'), { id: 'beni', spec: CULTE }), 'presentation', cat);
    return { ...d, sortsChoisis: [] };
  };
  const choisir = (d: CreatorDraft, ids: readonly string[]) => ids.reduce((x, id) => withSortChoisi(x, id, cat), d);

  it('six Bénédictions à choisir dans les dix-neuf, aucune d’office ; cinq se refusent, une septième n’entre pas', () => {
    const [liste, ...autres] = choixDeSortsDuBrouillon(pretre(), cat);
    expect(autres).toEqual([]);
    expect([liste.libelle, liste.quota, liste.retenus, liste.offerts]).toEqual(['Béni (Vieille Foi)', 6, [], PRIERES]);
    expect(PRIERES).toHaveLength(19);
    const cinq = choisir(pretre(), PRIERES.slice(3, 8));
    expect(refusDuSousEcran(cinq, 'talents', cat)).toEqual({ motif: 'sortsAChoisir', liste: 'Béni (Vieille Foi)', n: 6, actuel: 5 });
    const six = choisir(cinq, [PRIERES[18]]);
    expect(refusDuSousEcran(six, 'talents', cat)).toBeNull();
    expect(withSortChoisi(six, PRIERES[0], cat)).toBe(six);
    const hero = buildHero(six, idsDeTest, 'h', cat);
    expect(hero.spells).toEqual([...PRIERES.slice(3, 8), PRIERES[18]]);
  });

  it('les défauts en retiennent six, que le joueur change toutes à l’écran', () => {
    const d = brouillonAuxJets(pretre(), 'presentation', cat);
    expect(d.sortsChoisis).toEqual(PRIERES.slice(0, 6));
    const sorts = (x: CreatorDraft) => rubriquesDeLaPage(x, 'skills.talents', undefined, cat).flatMap((r) => (r.genre === 'choix' && r.id === 'sorts' ? [r] : []))[0];
    expect(sorts(d).sujet).toEqual({ genre: 'sorts', liste: 'Béni (Vieille Foi)', prieres: true, quota: 6 });
    const vide = sorts(d).options.slice(0, 6).reduce((x, o) => apresLeGeste(x, o.geste, cat), d);
    expect(vide.sortsChoisis).toEqual([]);
  });

  it('avec Invocation, une septième, sur sa propre liste ; un choix d’une liste ne s’offre plus à l’autre', () => {
    const listes = choixDeSorts(lanceur([BENI, INVOCATION], []), PRIERES.slice(0, 7), cat);
    expect(listes.map((l) => [l.libelle, l.quota, l.retenus])).toEqual([
      ['Béni (Vieille Foi)', 6, PRIERES.slice(0, 6)], ['Invocation (Vieille Foi)', 1, [PRIERES[6]]],
    ]);
    expect(listes[1].offerts).toEqual(PRIERES.slice(6));
  });

  it('un prêtre d’un autre culte reçoit les siennes d’office, sans liste où choisir (LDB 10 l.109)', () => {
    const d = withCareerTalent(pretre(), { id: 'beni', spec: ORDINAIRE });
    expect(choixDeSortsDuBrouillon(d, cat)).toEqual([]);
    expect(buildHero(d, idsDeTest, 'h', cat).spells).toEqual(entreeDe('gods', ORDINAIRE, cat)!.blessings);
  });
});

describe('le prix d’une Bénédiction de la Vieille Foi (ADE3 53 l.13-15)', () => {
  it.each([['4e', QUATRE], ['5e', CINQ]] as const)('%s : gratuite sous les six de Béni, puis refusée sans Invocation', (_, cat) => {
    expect([0, 5].map((n) => prixApres(n, [BENI], cat))).toEqual([0, 0]);
    const plein = lanceur([BENI], PRIERES.slice(0, 6));
    expect(prixApres(6, [BENI], cat)).toBeNull();
    expect(verdictApprentissage(plein, sp(PRIERES[6], cat), cat)).toBe('nonEligible');
    expect(refusDAchatDuSort(plein, PRIERES[6], undefined, cat)).toMatchObject({ motif: 'sortInapprenable' });
  });
  it('4e : avec Invocation, la septième gratuite, la huitième 100, la neuvième 200 (LDB 10 l.623)', () => {
    expect([5, 6, 7, 8].map((n) => prixApres(n, [BENI, INVOCATION], QUATRE))).toEqual([0, 0, 100, 200]);
    expect([6, 7].map((n) => prixApres(n, [INVOCATION, BENI], QUATRE))).toEqual([0, 100]);
  });
  it('5e : avec Invocation, la septième gratuite, puis 100 jusqu’à cinq au-delà des six et 200 ensuite (CRB 021 l.346-358)', () => {
    expect([6, 7, 11, 12].map((n) => prixApres(n, [BENI, INVOCATION], CINQ))).toEqual([0, 100, 100, 200]);
  });
});

describe('le barème de chaque Talent de lanceur, par cœur', () => {
  /** Le prix du sort qui suit les `n` premiers que le Talent ouvre. */
  const prix = (talent: TalentInstance, famille: string, cat: Catalogue, domaine?: string) => (n: number) => {
    const ids = collectionDuCatalogue('spells', cat).filter((s) => s.famille === famille && !s.ritual && (!domaine || s.commun || s.domain?.id === domaine)
      && spellCost(lanceur([talent], []), s, cat) !== null).map((s) => s.id);
    expect(ids.length).toBeGreaterThan(n);
    return spellCost(lanceur([talent], ids.slice(0, n)), sp(ids[n], cat), cat);
  };
  const mineure: TalentInstance = { talentId: 'magie-mineure', times: 1 };
  const feu: TalentInstance = { talentId: 'magie-des-arcanes', spec: 'feu', times: 1 };
  const miracles: TalentInstance = { talentId: 'invocation', spec: 'myrmidia', times: 1 };
  const chaos: TalentInstance = { talentId: 'magie-du-chaos', spec: 'tzeentch', times: 1 };

  it('5e, Miracles : 100 à cinq connus, 200 à six, 300 à onze (CRB 021 l.352-358)', () => {
    expect([0, 1, 5, 6, 10, 11].map(prix(miracles, 'invocation', CINQ))).toEqual([0, 100, 100, 200, 200, 300]);
  });
  it('5e, Magie mineure : trois Sorts offerts quel que soit le Bonus de Force Mentale, puis 50, 100, 150, 200 et 250 sans fin (CRB 021 l.468-480)', () => {
    expect([2, 3, 5, 6, 11, 16, 21].map(prix(mineure, 'mineure', CINQ))).toEqual([0, 50, 50, 100, 150, 200, 250]);
    const tetu = { ...lanceur([mineure], []), characteristics: { ...lanceur([], []).characteristics, 'force-mentale': 58 } };
    expect(choixDeSorts(tetu, [], CINQ).map((l) => l.quota)).toEqual([3]);
    expect(choixDeSorts(tetu, [], QUATRE).map((l) => l.quota)).toEqual([5]);
  });
  it('5e, Arcanes : un Sort offert, puis 100 à cinq connus, 200 à six, 500 au-delà de vingt sans fin (CRB 021 l.33-43)', () => {
    expect([0, 1, 5, 6, 21, 26].map(prix(feu, 'arcane', CINQ, 'feu'))).toEqual([0, 100, 100, 200, 500, 500]);
    expect(prix(feu, 'arcane', QUATRE, 'feu')(0)).toBe(100);
  });
  it('5e, Chaos : un Sort offert puis les bandes, sans reprendre le Talent ; 4e, 100 PX et une prise de plus (CRB 021 l.117-129 ; LDB 10 l.705)', () => {
    expect([0, 1].map(prix(chaos, 'chaos', CINQ))).toEqual([0, 100]);
    expect(entreeDe('talents', 'magie-du-chaos', CINQ)!.max).toBe(1);
    const connus = entreeDe('gods', 'tzeentch', CINQ)!.chaosSpells!;
    const c = lanceur([chaos], connus.slice(0, 1));
    expect(refusDAchatDuSort(c, connus[1], undefined, CINQ)).toBeNull();
  });
});

describe('un PNJ prêtre et les temples', () => {
  it('le PNJ prêtre de la Vieille Foi porte six Bénédictions, celles de son auteur comprises, sept avec Invocation (ADE3 53 l.13-15)', () => {
    const pnj = (talents: TalentInstance[]) => {
      const c = combattantDeTest({ id: 'pnj', talents, porteurDeFiche: { ref: 'humain' } });
      appliquerAcquisitions(c, QUATRE);
      return c;
    };
    const sorts = sortsDuPnj(pnj([BENI]), [PRIERES[18]], sourceDeLaGraine, QUATRE);
    expect(sorts).toHaveLength(6);
    expect(sorts[0]).toBe(PRIERES[18]);
    expect(new Set(sorts).size).toBe(6);
    expect(sorts.every((id) => PRIERES.some((p) => p === id))).toBe(true);
    expect(sortsDuPnj(pnj([BENI, INVOCATION]), [], sourceDeLaGraine, QUATRE)).toHaveLength(7);
  });
  it('la Vieille Foi n’est pas des divinités d’un temple à bâtir (ADE3 53 l.11)', () => {
    expect(divinitesABatir(QUATRE)).toContain(ORDINAIRE);
    expect(divinitesABatir(QUATRE)).not.toContain(CULTE);
  });
});
