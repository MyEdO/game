/**
 * La création d'un artefact par l'Artisanat d'interlude (MyEdO/game#738) : un héros au Savoir (Magie) et au Métier, ou
 * deux, versent à chaque séance le DR le plus faible des deux Tests ; à la cible, les deux Tests du produit fini disent ce
 * que devient l'objet. ADE II 21 l.90-115
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { capterLesEntrees, catalogueDuBanc, catalogueDuJeu5e, ouvrirLeBanc, type Banc } from './banc.testkit';
import { catalogueDeTest, livreDe, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import {
  clore,
  depecer,
  outiller,
  piecesDe,
  pratiquer,
  tirerSansEffet,
  type Composee,
  ouvrageDe,
  approcherLesOuvrages,
  activiteOuverte,
} from './interlude.testkit';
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
import { totalEncumbrance } from '../engine/items/charge';
import { NOUVEAU_CHANTIER } from './verdictsDInterlude/ouvrages';
import { ID_DE_LA_COMPAGNIE_DU_GROUPE } from './compagnies';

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
  approcherLesOuvrages(banc);
  return banc;
}
const PRET = [11, 11] as const;

beforeEach(() => setDesFixes(true));
afterEach(() => setDesFixes(false));

describe('composer l’artefact (ADE II 21 l.25-36, l.92-94)', () => {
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
    expect(ouvrageDe(heros(banc, 'A'))).toMatchObject({ objet: { id: EPEE, atouts: [PLAIES, 'magique'] }, fait: 0, cible: 20 });
    expect([avant[0] - toBrass(bourseOf(heros(banc, 'A'))), reste(banc, 'A')]).toEqual([(240 * 50 * 2) / 4, avant[1]]);
  });

  it('un Atout ordinaire ajoute ses 5 DR à la cible de l’artefact', () => {
    const banc = interludeDe(createur('A', MAITRE));
    engager(banc, 'A', { qualites: [PLAIES, 'raffine'] });
    expect(ouvrageDe(heros(banc, 'A'))!.cible).toBe(25);
  });

  it('l’Artisanat ordinaire garde sa cible, son prix et son jet unique', () => {
    const banc = interludeDe(createur('A', { metier: 60 }));
    const avant = toBrass(bourseOf(heros(banc, 'A')));
    engager(banc, 'A', { qualites: [] });
    expect([avant - toBrass(bourseOf(heros(banc, 'A'))), ouvrageDe(heros(banc, 'A'))!.cible]).toEqual([60, 15]);
    expect(reglageDuChoixDeFenetre(banc.getState(), 'interlude', 'associe', 'A').valeurs).toEqual([]);
    pratiquer(banc.getState, 'A', ARTISANAT);
    expect([banc.getState().pendingCascade?.participants.length, activiteOuverte(banc.getState())?.heroId]).toEqual([1, 'A']);
  });
});

describe('qui fabrique (ADE II 21 l.92, l.98)', () => {
  const refusDePratiquer = (banc: Banc, id: string) => refusDuChoix(banc.getState(), 'interlude', 'pratiquer', true, id);
  it.each<[string, Dons, object]>([
    ['sans le Talent', { ...MAITRE, talent: false }, { motif: 'talentManquant', talent: { id: 'magie-des-arcanes' } }],
    ['sans Savoir (Magie)', { metier: 60 }, { motif: 'noSavoirMagie' }],
    ['sans Métier', { savoir: 60 }, { motif: 'craftNoSkill' }],
  ])('%s, un héros seul est refusé', (_cas, dons, refus) => {
    const banc = interludeDe(createur('A', dons));
    engager(banc, 'A');
    expect(refusDePratiquer(banc, 'A')).toMatchObject(refus);
    expect(ouvrageDe(heros(banc, 'A'))).toBeUndefined();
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
    expect(ouvrageDe(heros(banc, 'A'))).toMatchObject({ cible: 20 });
    const avant = [reste(banc, 'A'), reste(banc, 'B')];
    expect(seance(banc, 'A', poser([11, 41]), 'B')).toEqual(['seanceDArtefact', 'seanceDArtefact']);
    expect(ouvrageDe(heros(banc, 'A'))!.fait).toBe(5);
    expect([reste(banc, 'A'), reste(banc, 'B')]).toEqual([avant[0] - 1, avant[1] - 1]);
    expect(ouvrageDe(heros(banc, 'B'))).toBeUndefined();
  });

  it('l’artisan mène aussi le projet, le sorcier associé', () => {
    const banc = interludeDe(createur('B', { metier: 79 }), createur('A', { savoir: 129 }));
    engager(banc, 'B', { associe: 'A' });
    seance(banc, 'B', poser([61, 11]), 'A');
    expect(ouvrageDe(heros(banc, 'B'))!.fait).toBe(3);
  });

  it('l’associé sans Activité ferme la séance', () => {
    const banc = interludeDe(createur('A', { savoir: 129 }), createur('B', { metier: 129 }));
    engager(banc, 'A', { associe: 'B' });
    const itl = banc.getState().interlude!;
    banc.setState({ interlude: { ...itl, perHero: { ...itl.perHero, B: { ...itl.perHero.B, left: 0 } } } });
    expect(refusDePratiquer(banc, 'A')).toMatchObject({ motif: 'noActivityLeft', qui: 'B' });
  });
});

describe('mener l’ouvrage à 20 DR (ADE II 21 l.94-104)', () => {
  it('un sorcier-artisan seul, trois séances, une Activité chacune, puis l’épée naît chez lui', () => {
    const banc = interludeDe(createur('A', MAITRE));
    engager(banc, 'A');
    const avant = reste(banc, 'A');
    seance(banc, 'A', poser([11, 21]));
    expect(ouvrageDe(heros(banc, 'A'))!.fait).toBe(7);
    seance(banc, 'A', poser([31, 11]));
    expect(ouvrageDe(heros(banc, 'A'))!.fait).toBe(13);
    expect(seance(banc, 'A', poser([11, 21, 71, 91]))).toEqual(['seanceDArtefact', 'seanceDArtefact', 'produitFini', 'produitFini']);
    expect(avant - reste(banc, 'A')).toBe(3);
    expect(ouvrageDe(heros(banc, 'A'))).toBeUndefined();
    expect(lame(banc, 'A')!.qualities).toEqual([{ id: PLAIES }]);
  });

  it('pendant sa séance, lui seul ne s’abandonne pas', () => {
    const banc = interludeDe(createur('A', MAITRE));
    engager(banc, 'A');
    engager(banc, 'A', { chantier: NOUVEAU_CHANTIER });
    const [premier, second] = heros(banc, 'A').ouvrages!;
    pratiquer(banc.getState, 'A', ARTISANAT, { chantier: premier.uid });
    expect(banc.getState().pendingCascade).not.toBeNull();
    expect(reglageDuChoixDeFenetre(banc.getState(), 'interlude', 'abandonner', 'A').valeurs!.map((v) => [v.valeur, v.refus?.motif])).toEqual([[premier.uid, 'deEnAttente'], [second.uid, undefined]]);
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

describe('ce que sa donnée ajoute à une séance qui n’achève pas (DPG 33 l.49)', () => {
  const livre = livreDe(catalogueDuBanc());
  const catalogue = catalogueDeTest({ ...livre, 'activities.json': livre['activities.json']!.map((a) => (a.id === ARTISANAT ? { ...a, resolution: { ...a.resolution, reussite: {
    kind: 'choix', invite: 'Tout donner ?', options: [
      { id: 'oui', label: 'Oui', flow: { kind: 'effet', effet: { type: 'ops', on: 'heros', ops: [{ op: 'condition', id: { id: 'extenue' }, value: 1 }] } } }, { id: 'non', label: 'Non' },
    ],
  } } } : a)) as LivreDeTest['activities.json'] });
  /** Une séance de `A` aux dés `des`, à `manque` DR de la cible s'il est donné ; rend les questions posées, l'ouvrage et l'état de `A`. */
  const jouee = (cle: 'oui' | 'non', des: readonly number[] = [11, 11], manque?: number) => {
    const banc = ouvrirLeBanc({ graine: 738, desFixes: false, catalogue, etat: { party: [createur('A', MOYEN)], screen: 'interlude' } });
    banc.actions.ouvrirLInterlude(3);
    tirerSansEffet(banc.getState);
    engager(banc, 'A');
    if (manque !== undefined) approcherLesOuvrages(banc, manque);
    let questions = 0;
    seance(banc, 'A', poser([...des, 41, 41]), undefined, (e) => { if (e.kind !== 'choixDeFlux') return undefined; questions += 1; return cle; });
    return { questions, fait: ouvrageDe(heros(banc, 'A'))?.fait, extenue: heros(banc, 'A').conditions.some((c) => c.id === 'extenue') };
  };
  it('la conséquence de la bande de son issue se joue une fois, au héros du projet', () => {
    expect([jouee('oui'), jouee('non')]).toEqual([{ questions: 1, fait: 2, extenue: true }, { questions: 1, fait: 2, extenue: false }]);
    expect(jouee('oui', [11, 98]), 'une séance ratée n’ouvre pas la bande').toMatchObject({ questions: 0, extenue: false });
  });
  it('la séance qui achève l’artefact n’en joue aucune', () => {
    expect(jouee('oui', [11, 11], 1)).toEqual({ questions: 0, fait: undefined, extenue: false });
  });
});

describe('au cœur 5e', () => {
  it.each([['au Savoir, le plus faible', [11, 12], 5], ['au Métier, le plus fort', [12, 11], 2]])('un double %s : le critique ne compte qu’au DR retenu', (_ou, des, fait) => {
    const banc = ouvrirLeBanc({ graine: 738, desFixes: false, catalogue: catalogueDuJeu5e(), etat: { party: [{ ...createur('A', MOYEN), progression: '5e' }], screen: 'interlude' } });
    banc.actions.ouvrirLInterlude(3);
    tirerSansEffet(banc.getState);
    pratiquer(banc.getState, 'A', 'craft-5e', { ouvrage: 'epee', qualites: [PLAIES] });
    pratiquer(banc.getState, 'A', 'craft-5e');
    draineCascade(banc.getState, 50, poser(des));
    expect(ouvrageDe(heros(banc, 'A'))!.fait).toBe(fait);
  });

  it('un cumul sous zéro fait repartir l’épée de zéro, et l’ouvrage reste en cours (CRB 076 l.113)', () => {
    const banc = ouvrirLeBanc({ graine: 738, desFixes: false, catalogue: catalogueDuJeu5e(), etat: { party: [{ ...createur('A', MOYEN), progression: '5e' }], screen: 'interlude' } });
    banc.actions.ouvrirLInterlude(3);
    tirerSansEffet(banc.getState);
    pratiquer(banc.getState, 'A', 'craft-5e', { ouvrage: 'epee', qualites: [PLAIES] });
    pratiquer(banc.getState, 'A', 'craft-5e');
    draineCascade(banc.getState, 50, poser([11, 11]));
    expect(ouvrageDe(heros(banc, 'A'))!.fait).toBeGreaterThan(0);
    pratiquer(banc.getState, 'A', 'craft-5e');
    draineCascade(banc.getState, 50, poser([98, 11]));
    expect(ouvrageDe(heros(banc, 'A'))).toMatchObject({ objet: { id: 'epee' }, fait: 0, cible: 20 });
  });
});

describe('le produit fini (ADE II 21 l.102-115)', () => {
  /** Achève l'artefact de `A` sur les deux Tests posés à `tests` et les dés à `des`. */
  const achever = (tests: readonly number[], des: readonly number[] = [], choisir?: ChoisitCle) => {
    const banc = presqueAcheve();
    seance(banc, 'A', poser([...PRET, ...tests], des), undefined, choisir);
    return banc;
  };
  const qualites = (banc: Banc) => lame(banc, 'A')?.qualities?.map((q) => q.id);

  it('+6 : Incassable', () => expect(qualites(achever([31, 31]))).toEqual([PLAIES, 'incassable']));
  it('+4 : un Atout que choisit le joueur', () => expect(qualites(achever([41, 41], [], (e) => (e.kind === 'choixDOp' ? 'raffine' : undefined)))).toEqual([PLAIES, 'raffine']));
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
    const banc = achever([71, 81], [32, 45], (e) => (e.kind === 'choixDOp' ? 'volumineux' : undefined));
    expect(qualites(banc)).toEqual([PLAIES, 'laid', 'vitalite-puisee', 'volumineux']);
  });
  it('-4 : l’ouvrage est perdu', () => {
    const banc = achever([81, 81]);
    expect([qualites(banc), ouvrageDe(heros(banc, 'A')), banc.getState().pendingOrders]).toEqual([undefined, undefined, []]);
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
    avanceJusquAuGenre(banc.getState, 'choixDOp', poser([...PRET, 41, 41]));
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

describe('l’ingrédient exotique d’une séance (ADE II 21 l.98 ; ZI 46 l.25-58)', () => {
  const PIECES = 'pieces-de-creature';
  const CHASSEUR = { id: 'savoir', spec: 'betes-sauvages', characteristic: 'intelligence' as const, advances: 90 };
  const chasseur = (id: string, dons: Dons = MAITRE): Combatant => { const h = createur(id, dons); return { ...h, skills: [...h.skills, CHASSEUR] }; };
  const pieces = (banc: Banc, id: string) => piecesDe(banc.getState, id);

  /** Un interlude où `A` poursuit un artefact, seul ou avec `associe`, après les dépeçages `butin` (créature, receveur). */
  function chantier(party: Combatant[], butin: readonly (readonly [string, string])[], associe?: string): Banc {
    const banc = ouvrirLeBanc({ graine: 738, desFixes: false, etat: { party } });
    for (const [creature, pour] of butin) depecer(banc, creature, pour);
    banc.setState({ screen: 'interlude' });
    banc.actions.ouvrirLInterlude(3);
    tirerSansEffet(banc.getState);
    engager(banc, 'A', associe === undefined ? {} : { associe });
    banc.actions.fenetreChoisir('interlude', 'activite', ARTISANAT, 'A');
    return banc;
  }
  const offerts = (banc: Banc) => reglageDuChoixDeFenetre(banc.getState(), 'interlude', 'ingredient', 'A').valeurs!.map((v) => v.valeur);
  const difficultes = (banc: Banc) => banc.getState().pendingCascade!.participants.map((p) => p.difficulty);

  it('le dépeçage donne une Possession du catalogue qui garde sa créature, sa quantité, sa valeur, et ne pèse rien de plus', () => {
    const banc = chantier([chasseur('A')], [['griffon', 'A']]);
    expect(pieces(banc, 'A')).toMatchObject([{ spec: 'griffon', qty: 8, valeurDeMarche: { gold: 8, silver: 0, brass: 0 }, recolte: { etat: 'frais' } }]);
    const sans = { ...heros(banc, 'A'), items: heros(banc, 'A').items!.filter((i) => i.trappingId !== PIECES) };
    expect(totalEncumbrance(heros(banc, 'A'))).toBe(totalEncumbrance(sans));
  });

  it.each([['razorgor', 'Limitée', 'difficile', 'Difficile (−20)'], ['griffon', 'Rare', 'complexe', 'Complexe (−10)'], ['chimere', 'Exotique', 'intermediaire', 'Intermédiaire (+0)'], ['raukos', 'Unique', 'intermediaire', 'Intermédiaire (+0)']])(
    'le Savoir à -30 s’allège selon la rareté : %s, %s, le porte à %s, et le choix le dit', (creature, _rarete, difficulte, libelle) => {
      const banc = chantier([chasseur('A')], [[creature, 'A']]);
      const metier = ouvrageDe(heros(banc, 'A'))!.objet!.difficulty;
      const [{ uid }] = pieces(banc, 'A');
      const choix = reglageDuChoixDeFenetre(banc.getState(), 'interlude', 'ingredient', 'A').valeurs!.find((v) => v.valeur === uid)!;
      expect(choix.libelle.endsWith(`Difficulté : ${libelle}`), choix.libelle).toBe(true);
      pratiquer(banc.getState, 'A', ARTISANAT, { ingredient: uid });
      expect(difficultes(banc)).toEqual([difficulte, metier]);
    });

  it('l’unité est perdue même quand la séance échoue', () => {
    const banc = chantier([chasseur('A')], [['griffon', 'A']]);
    const [piece] = pieces(banc, 'A');
    const ecrites = capterLesEntrees(banc);
    pratiquer(banc.getState, 'A', ARTISANAT, { ingredient: piece.uid });
    expect(pieces(banc, 'A')).toMatchObject([{ qty: 7, valeurDeMarche: { gold: 7, silver: 0, brass: 0 } }]);
    expect(faitsDe(ecrites)).toContainEqual(expect.objectContaining({ genre: 'possession', cible: 'A', valeur: -1, objet: { trapping: PIECES, nom: 'Pièces de créature (Griffon)' } }));
    draineCascade(banc.getState, 50, poser([98, 98]));
    expect(pieces(banc, 'A')[0].qty).toBe(7);
  });

  it('un seul par séance : la séance suivante n’en verse aucun sans nouveau choix, et garde sa Difficulté', () => {
    const banc = chantier([chasseur('A')], [['griffon', 'A']]);
    const metier = ouvrageDe(heros(banc, 'A'))!.objet!.difficulty;
    pratiquer(banc.getState, 'A', ARTISANAT, { ingredient: pieces(banc, 'A')[0].uid });
    draineCascade(banc.getState, 50, poser([98, 98]));
    expect(reglageDuChoixDeFenetre(banc.getState(), 'interlude', 'ingredient', 'A').courant).toBeNull();
    pratiquer(banc.getState, 'A', ARTISANAT);
    expect([difficultes(banc), pieces(banc, 'A')[0].qty]).toEqual([['tresDifficile', metier], 7]);
  });

  it('la pièce d’une créature commune ne s’offre pas, et son choix est refusé', () => {
    const banc = chantier([chasseur('A')], [['chat-sauvage', 'A']]);
    const [piece] = pieces(banc, 'A');
    expect(piece.spec).toBe('chat-sauvage');
    expect(offerts(banc)).toEqual([]);
    expect(refusDuChoix(banc.getState(), 'interlude', 'ingredient', piece.uid, 'A')).not.toBeNull();
  });

  it('chacun ne verse que ses propres pièces : celle de l’associé ne s’offre pas', () => {
    const banc = chantier([chasseur('A'), createur('B', { metier: 129 })], [['griffon', 'B']], 'B');
    const [{ uid }] = pieces(banc, 'B');
    banc.actions.fenetreChoisir('interlude', 'associe', 'B', 'A');
    expect(offerts(banc)).toEqual([]);
    expect(refusDuChoix(banc.getState(), 'interlude', 'ingredient', uid, 'A')).not.toBeNull();
  });

  it('ni l’engagement de l’artefact ni l’Artisanat ordinaire n’offrent d’ingrédient', () => {
    const banc = ouvrirLeBanc({ graine: 738, desFixes: false, etat: { party: [chasseur('A')] } });
    depecer(banc, 'griffon', 'A');
    banc.setState({ screen: 'interlude' });
    banc.actions.ouvrirLInterlude(3);
    tirerSansEffet(banc.getState);
    const choisir = banc.actions.fenetreChoisir;
    choisir('interlude', 'activite', ARTISANAT, 'A');
    choisir('interlude', 'ouvrage', EPEE, 'A');
    expect(offerts(banc)).toEqual([]);
    choisir('interlude', 'ajouterLaQualite', PLAIES, 'A');
    expect(offerts(banc)).toEqual([]);
    choisir('interlude', 'retirerLaQualite', PLAIES, 'A');
    engager(banc, 'A', { qualites: [] });
    choisir('interlude', 'activite', ARTISANAT, 'A');
    expect([ouvrageDe(heros(banc, 'A'))?.objet?.atouts, offerts(banc)]).toEqual([[], []]);
  });

  it('les pièces se vendent en entier à leur valeur, au nom de leur créature', () => {
    const banc = chantier([chasseur('A')], [['griffon', 'A']]);
    const [piece] = pieces(banc, 'A');
    banc.setState({ interlude: null, screen: 'campaign', merchant: { entityId: 'm', compagnie: ID_DE_LA_COMPAGNIE_DU_GROUPE, archetype: 'armurier', settlement: 'ville', resaleRate: 0.5, stock: [], cart: [], bargainLocked: false, sellCart: [] } });
    const { valeurs } = reglageDuChoixDeFenetre(banc.getState(), 'marchand', 'ajouterALaVente', 'A');
    expect(valeurs!.find((v) => v.valeur === piece.uid)).toMatchObject({ libelle: 'Pièces de créature (Griffon), état : Frais', refus: null });
    const avant = toBrass(bourseOf(heros(banc, 'A')));
    banc.actions.fenetreChoisir('marchand', 'ajouterALaVente', piece.uid);
    banc.actions.fenetreChoisir('marchand', 'vendre', true);
    expect([toBrass(bourseOf(heros(banc, 'A'))) - avant, pieces(banc, 'A')]).toEqual([16 * 240, []]);
  });

  it('la pièce et l’ingrédient choisi survivent à la sauvegarde', () => {
    const banc = chantier([chasseur('A')], [['griffon', 'A']]);
    const [{ uid }] = pieces(banc, 'A');
    banc.actions.fenetreChoisir('interlude', 'ingredient', uid, 'A');
    const relu = ouvrirLeBanc({ desFixes: false });
    chargerSurLeBanc(relu, sauverLeBanc(banc));
    expect(pieces(relu, 'A')).toEqual(pieces(banc, 'A'));
    expect([offerts(relu), reglageDuChoixDeFenetre(relu.getState(), 'interlude', 'ingredient', 'A').courant]).toEqual([[null, uid], uid]);
    relu.actions.fenetreChoisir('interlude', 'pratiquer', true, 'A');
    expect([difficultes(relu)[0], pieces(relu, 'A')[0].qty]).toEqual(['complexe', 7]);
  });
});
