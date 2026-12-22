/**
 * La création d'un artefact par l'Artisanat d'interlude (MyEdO/game#738) : un héros au Savoir (Magie) et au Métier, ou
 * deux, versent à chaque séance le DR le plus faible des deux Tests ; à la cible, les deux Tests du produit fini disent ce
 * que devient l'objet. ADE II 04 l.90-115
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { capterLesEntrees, catalogueDuJeu5e, ouvrirLeBanc, type Banc } from './banc.testkit';
import { clore, outiller, pratiquer, tirerSansEffet, type Composee } from './interlude.testkit';
import { faitsDe } from '../engine/faits';
import { avanceEtapeCascade, avanceJusquAuGenre, draineCascade, type ChoisitCle, type PoseDe } from './cascade.testkit';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { refusDuChoix, reglageDuChoixDeFenetre } from './choixDeFenetre';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { createHero } from '../engine/character';
import { bourseOf, withBourseMoney } from '../engine/bourse';
import { toBrass } from '../engine/money';
import { setDesFixes } from '../engine/fixedDie';
import type { Combatant } from '../engine/types';

const EPEE = 'arme-simple';
const PLAIES = 'de-plaies-atroces';
const ARTISANAT = 'craft';

interface Dons { savoir?: number; talent?: false; metier?: number }
/** Le héros `id` aux seules Compétences de `dons`, chacune portée à la valeur donnée, outillé pour son Métier. */
function createur(id: string, { savoir, talent, metier }: Dons): Combatant {
  const h = withBourseMoney(createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: id, seed: 738 }), { gold: 500, silver: 0, brass: 0 }, idsDeTest);
  const avances = (valeur: number, char: 'intelligence' | 'dexterite') => valeur - h.characteristics[char];
  const nu: Combatant = {
    ...h, id, activeEffects: [], items: (h.items ?? []).filter((i) => i.kind !== 'armor'),
    skills: [
      ...h.skills.filter((s) => s.id !== 'metier' && s.id !== 'savoir'),
      ...(savoir === undefined ? [] : [{ id: 'savoir', spec: 'magie', characteristic: 'intelligence' as const, advances: avances(savoir, 'intelligence') }]),
      ...(metier === undefined ? [] : [{ id: 'metier', spec: 'forgeron', characteristic: 'dexterite' as const, advances: avances(metier, 'dexterite') }]),
    ],
    talents: savoir === undefined || talent === false ? [] : [{ talentId: 'magie-des-arcanes', spec: 'feu', times: 1 }],
  };
  return metier === undefined ? nu : outiller(nu);
}
const MAITRE: Dons = { savoir: 129, metier: 129 };
/** À qui rate et réussit le produit fini de trois degrés. */
const MOYEN: Dons = { savoir: 60, metier: 60 };

/** Un interlude de trois semaines ouvert sur `party`, ses Événements sans effet. */
function interludeDe(...party: Combatant[]): Banc {
  const banc = ouvrirLeBanc({ graine: 738, desFixes: false, etat: { party, screen: 'interlude' } });
  banc.actions.ouvrirLInterlude(3);
  tirerSansEffet(banc.getState);
  return banc;
}

const heros = (banc: Banc, id: string): Combatant => banc.getState().party.find((h) => h.id === id)!;
const reste = (banc: Banc, id: string): number => banc.getState().interlude!.perHero[id].left;
const lame = (banc: Banc, id: string) => heros(banc, id).items!.find((i) => i.trappingId === EPEE && i.qualities?.some((q) => q.id === PLAIES));
/** Pose les Tests sur `tests` puis les dés nus sur `des`, dans l'ordre où ils s'ouvrent. */
function poser(tests: readonly number[], des: readonly number[] = []): PoseDe {
  const [resteT, resteD] = [[...tests], [...des]];
  return (e) => (e.de || e.table ? resteD.shift() : resteT.shift());
}
const engager = (banc: Banc, id: string, c: Composee = {}): void => pratiquer(banc.getState, id, ARTISANAT, { ouvrage: EPEE, qualites: [PLAIES], ...c });
/** Une séance de `id`, seul ou avec `associe`, ses dés posés. */
function seance(banc: Banc, id: string, pose: PoseDe, associe?: string, choisir?: ChoisitCle): string[] {
  pratiquer(banc.getState, id, ARTISANAT, associe === undefined ? {} : { associe });
  return draineCascade(banc.getState, 50, pose, choisir);
}
/** L'artefact de `A`, au Savoir et au Métier de 60, à un DR de sa cible. */
function presqueAcheve(): Banc {
  const banc = interludeDe(createur('A', MOYEN));
  engager(banc, 'A');
  const h = heros(banc, 'A');
  h.craft = { ...h.craft!, drDone: 19 };
  banc.setState({ party: [...banc.getState().party] });
  return banc;
}
const PRET = [11, 11] as const;

beforeEach(() => setDesFixes(true));
afterEach(() => setDesFixes(false));

describe('composer l’artefact (ADE II 04 l.25-36, l.92-94)', () => {
  it('les capacités magiques s’offrent à l’ouvrage de leur genre, et un autre ouvrage les perd', () => {
    const banc = interludeDe(createur('A', MAITRE));
    const offertes = () => reglageDuChoixDeFenetre(banc.getState(), 'interlude', 'ajouterLaQualite', 'A').valeurs!.map((v) => v.valeur);
    const choisir = banc.actions.fenetreChoisir;
    choisir('interlude', 'activite', ARTISANAT, 'A');
    expect(offertes()).not.toContain(PLAIES);
    choisir('interlude', 'ouvrage', EPEE, 'A');
    expect(offertes()).toEqual(expect.arrayContaining([PLAIES, 'magique', 'deroutante']));
    choisir('interlude', 'ajouterLaQualite', PLAIES, 'A');
    choisir('interlude', 'ajouterLaQualite', 'raffine', 'A');
    choisir('interlude', 'ouvrage', 'bouclier', 'A');
    expect(offertes()).not.toContain(PLAIES);
    expect(banc.getState().interlude!.perHero.A.composition!.atouts).toEqual(['raffine']);
  });

  it('l’engagement vise 20 DR et coûte le quart de cinquante fois le prix, une fois par capacité, sans Activité', () => {
    const banc = interludeDe(createur('A', MAITRE));
    const avant = [toBrass(bourseOf(heros(banc, 'A'))), reste(banc, 'A')];
    engager(banc, 'A', { qualites: [PLAIES, 'magique'] });
    expect(heros(banc, 'A').craft).toMatchObject({ trappingId: EPEE, atouts: [PLAIES, 'magique'], drDone: 0, drTarget: 20 });
    expect([avant[0] - toBrass(bourseOf(heros(banc, 'A'))), reste(banc, 'A')]).toEqual([(240 * 50 * 2) / 4, avant[1]]);
  });

  it('un Atout ordinaire ajoute ses 5 DR à la cible de l’artefact', () => {
    const banc = interludeDe(createur('A', MAITRE));
    engager(banc, 'A', { qualites: [PLAIES, 'raffine'] });
    expect(heros(banc, 'A').craft!.drTarget).toBe(25);
  });

  it('l’Artisanat ordinaire garde sa cible, son prix et son jet unique', () => {
    const banc = interludeDe(createur('A', { metier: 60 }));
    const avant = toBrass(bourseOf(heros(banc, 'A')));
    engager(banc, 'A', { qualites: [] });
    expect([avant - toBrass(bourseOf(heros(banc, 'A'))), heros(banc, 'A').craft!.drTarget]).toEqual([60, 15]);
    expect(reglageDuChoixDeFenetre(banc.getState(), 'interlude', 'associe', 'A').valeurs).toEqual([]);
    pratiquer(banc.getState, 'A', ARTISANAT);
    expect([banc.getState().pendingCascade, banc.getState().pendingActivity?.heroId]).toEqual([null, 'A']);
  });
});

describe('qui fabrique (ADE II 04 l.92, l.98)', () => {
  const refusDePratiquer = (banc: Banc, id: string) => refusDuChoix(banc.getState(), 'interlude', 'pratiquer', true, id);
  it.each<[string, Dons, object]>([
    ['sans le Talent', { ...MAITRE, talent: false }, { motif: 'talentManquant', talent: { id: 'magie-des-arcanes' } }],
    ['sans Savoir (Magie)', { metier: 60 }, { motif: 'noSavoirMagie' }],
    ['sans Métier', { savoir: 60 }, { motif: 'craftNoSkill' }],
  ])('%s, un héros seul est refusé', (_cas, dons, refus) => {
    const banc = interludeDe(createur('A', dons));
    engager(banc, 'A');
    expect(refusDePratiquer(banc, 'A')).toMatchObject(refus);
    expect(heros(banc, 'A').craft).toBeUndefined();
  });

  it('l’associé qui n’apporte pas le rôle manquant est fermé par le refus de ce rôle', () => {
    const banc = interludeDe(createur('A', { savoir: 60 }), createur('B', { metier: 60 }), createur('C', { savoir: 60 }));
    engager(banc, 'A');
    const { valeurs } = reglageDuChoixDeFenetre(banc.getState(), 'interlude', 'associe', 'A');
    expect(valeurs!.map((v) => [v.valeur, v.refus?.motif ?? null])).toEqual([['A', 'craftNoSkill'], ['B', null], ['C', 'craftNoSkill']]);
  });

  it('un sorcier et un artisan : les deux dépensent leur Activité, et le DR le plus faible est versé à l’ouvrage du sorcier', () => {
    const banc = interludeDe(createur('A', { savoir: 129 }), createur('B', { metier: 79 }));
    engager(banc, 'A', { associe: 'B' });
    expect(heros(banc, 'A').craft).toMatchObject({ drTarget: 20 });
    const avant = [reste(banc, 'A'), reste(banc, 'B')];
    expect(seance(banc, 'A', poser([11, 41]), 'B')).toEqual(['seanceDArtefact', 'seanceDArtefact']);
    expect(heros(banc, 'A').craft!.drDone).toBe(5);
    expect([reste(banc, 'A'), reste(banc, 'B')]).toEqual([avant[0] - 1, avant[1] - 1]);
    expect(heros(banc, 'B').craft).toBeUndefined();
  });

  it('l’artisan mène aussi le projet, le sorcier associé', () => {
    const banc = interludeDe(createur('B', { metier: 79 }), createur('A', { savoir: 129 }));
    engager(banc, 'B', { associe: 'A' });
    seance(banc, 'B', poser([61, 11]), 'A');
    expect(heros(banc, 'B').craft!.drDone).toBe(3);
  });

  it('l’associé sans Activité ferme la séance', () => {
    const banc = interludeDe(createur('A', { savoir: 129 }), createur('B', { metier: 129 }));
    engager(banc, 'A', { associe: 'B' });
    const itl = banc.getState().interlude!;
    banc.setState({ interlude: { ...itl, perHero: { ...itl.perHero, B: { ...itl.perHero.B, left: 0 } } } });
    expect(refusDePratiquer(banc, 'A')).toMatchObject({ motif: 'noActivityLeft', qui: 'B' });
  });
});

describe('mener l’ouvrage à 20 DR (ADE II 04 l.94-104)', () => {
  it('un sorcier-artisan seul, trois séances, une Activité chacune, puis l’épée naît chez lui', () => {
    const banc = interludeDe(createur('A', MAITRE));
    engager(banc, 'A');
    const avant = reste(banc, 'A');
    seance(banc, 'A', poser([11, 21]));
    expect(heros(banc, 'A').craft!.drDone).toBe(7);
    seance(banc, 'A', poser([31, 11]));
    expect(heros(banc, 'A').craft!.drDone).toBe(13);
    expect(seance(banc, 'A', poser([11, 21, 71, 91]))).toEqual(['seanceDArtefact', 'seanceDArtefact', 'produitFini', 'produitFini']);
    expect(avant - reste(banc, 'A')).toBe(3);
    expect(heros(banc, 'A').craft).toBeUndefined();
    expect(lame(banc, 'A')!.qualities).toEqual([{ id: PLAIES }]);
  });

  it('à deux, l’épée naît chez le héros du projet', () => {
    const banc = interludeDe(createur('A', { savoir: 129 }), createur('B', { metier: 129 }));
    engager(banc, 'A', { associe: 'B' });
    seance(banc, 'A', poser([11, 11]), 'B');
    seance(banc, 'A', poser([11, 11]), 'B');
    seance(banc, 'A', poser([11, 11, 71, 91]), 'B');
    expect([lame(banc, 'A')?.qualities, lame(banc, 'B')]).toEqual([[{ id: PLAIES }], undefined]);
  });
});

describe('au cœur 5e', () => {
  it('un cumul sous zéro fait repartir l’épée de zéro, et l’ouvrage reste en cours (CRB 076 l.113)', () => {
    const banc = ouvrirLeBanc({ graine: 738, desFixes: false, catalogue: catalogueDuJeu5e(), etat: { party: [{ ...createur('A', MOYEN), progression: '5e' }], screen: 'interlude' } });
    banc.actions.ouvrirLInterlude(3);
    tirerSansEffet(banc.getState);
    pratiquer(banc.getState, 'A', 'craft-5e', { ouvrage: 'epee', qualites: [PLAIES] });
    pratiquer(banc.getState, 'A', 'craft-5e');
    draineCascade(banc.getState, 50, poser([11, 11]));
    const { drDone } = heros(banc, 'A').craft!;
    expect(drDone).toBeGreaterThan(0);
    pratiquer(banc.getState, 'A', 'craft-5e');
    draineCascade(banc.getState, 50, poser([98, 11]));
    expect(heros(banc, 'A').craft).toMatchObject({ trappingId: 'epee', drDone: 0, drTarget: 20 });
  });
});

describe('le produit fini (ADE II 04 l.102-115)', () => {
  /** Achève l'artefact de `A` sur les deux Tests posés à `tests` et les dés à `des`. */
  const achever = (tests: readonly number[], des: readonly number[] = [], choisir?: ChoisitCle) => {
    const banc = presqueAcheve();
    seance(banc, 'A', poser([...PRET, ...tests], des), undefined, choisir);
    return banc;
  };
  const qualites = (banc: Banc) => lame(banc, 'A')?.qualities?.map((q) => q.id);

  it('+6 : Incassable', () => expect(qualites(achever([31, 31]))).toEqual([PLAIES, 'incassable']));
  it('+4 : un Atout que choisit le joueur', () => expect(qualites(achever([41, 41], [], (e) => (e.kind === 'choixDeQualite' ? 'raffine' : undefined)))).toEqual([PLAIES, 'raffine']));
  it('+3 : l’objet comme prévu', () => expect(qualites(achever([41, 51]))).toEqual([PLAIES]));
  it.each([['+1', [51, 60]], ['0 des deux Tests réussis', [60, 60]]])('%s : l’ouvrage attend quatre semaines de plus', (_dr, tests) => {
    const banc = achever(tests);
    expect(qualites(banc)).toBeUndefined();
    expect(banc.getState().pendingOrders).toMatchObject([{ genre: 'ouvrage', heroId: 'A', objet: { trappingId: EPEE, qualities: [{ id: PLAIES }] } }]);
  });
  it.each([['0 d’un Test raté', [51, 71]], ['-1', [60, 71]]])('%s : une Particularité, un dé nul ou nain relancé à +40', (_dr, tests) => {
    expect(qualites(achever(tests, [72]))).toEqual([PLAIES, 'laid']);
    expect(qualites(achever(tests, [10, 32]))).toEqual([PLAIES, 'laid']);
  });
  it('-3 : deux Particularités à +40 et un Défaut que choisit le joueur', () => {
    const banc = achever([71, 81], [32, 45], (e) => (e.kind === 'choixDeQualite' ? 'volumineux' : undefined));
    expect(qualites(banc)).toEqual([PLAIES, 'laid', 'vitalite-puisee', 'volumineux']);
  });
  it('-4 : l’ouvrage est perdu', () => {
    const banc = achever([81, 81]);
    expect([qualites(banc), heros(banc, 'A').craft, banc.getState().pendingOrders]).toEqual([undefined, undefined, []]);
  });
  it('-6 : perdu, et l’explosion blesse chaque créateur, moins son Bonus d’Endurance', () => {
    const banc = achever([91, 91], [15]);
    const h = heros(banc, 'A');
    expect(qualites(banc)).toBeUndefined();
    expect(h.wounds.current).toBe(Math.max(0, h.wounds.max - (12 - Math.floor(h.characteristics.endurance / 10))));
  });

  it('le choix d’un Atout en vol survit à la sauvegarde', () => {
    const banc = presqueAcheve();
    pratiquer(banc.getState, 'A', ARTISANAT);
    avanceJusquAuGenre(banc.getState, 'choixDeQualite', poser([...PRET, 41, 41]));
    const texte = sauverLeBanc(banc);
    const relu = ouvrirLeBanc({ desFixes: false });
    chargerSurLeBanc(relu, texte);
    avanceEtapeCascade(relu.getState, undefined, () => 'raffine');
    expect(qualites(relu)).toEqual([PLAIES, 'raffine']);
  });

  it('l’ouvrage en retard se livre à l’interlude qui suit son échéance, pas avant, sauvegarde comprise', () => {
    const banc = achever([51, 60]);
    clore(banc);
    const relu = ouvrirLeBanc({ desFixes: false });
    chargerSurLeBanc(relu, sauverLeBanc(banc));
    relu.setState({ screen: 'interlude' });
    relu.actions.ouvrirLInterlude(1);
    tirerSansEffet(relu.getState);
    expect([qualites(relu), relu.getState().pendingOrders.length]).toEqual([undefined, 1]);
    clore(relu);
    relu.setState({ screen: 'interlude' });
    const ecrites = capterLesEntrees(relu);
    relu.actions.ouvrirLInterlude(1);
    tirerSansEffet(relu.getState);
    expect([qualites(relu), relu.getState().pendingOrders]).toEqual([[PLAIES], []]);
    expect(faitsDe(ecrites)).toContainEqual(expect.objectContaining({ genre: 'possession', cible: 'A' }));
  });
});
