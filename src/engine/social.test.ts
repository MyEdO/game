import { idsDeTest } from './idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import { decalerLeStatut, ecartDAccueil, tirerLaReactionAuStatut } from './social';
import { modificateursDeStatut } from './skills';
import { auStatut } from './auStatut.testkit';
import { montantAffiche, type Combatant } from './types';
import type { Status } from './money';
import type { MondeEnLecture } from './factions';
import { createHero } from './character';
import { applyOps } from './ops';
import { deSelonLaPlage, desEnSuite } from './dice.testkit';
import { conditionCtx, evalCondition } from './flowCore';
import { catalogueDuBanc } from '../noyau/banc.testkit';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';

const documents = livreDe(catalogueDuBanc());
const sansOption = catalogueDeTest(documents);
const intra = catalogueDeTest({ ...documents, regles: { 'social-statut-meme-echelon': true } });
const mendicite = catalogueDeTest({ ...documents, regles: { 'social-mendicite-statut': true } });

const S = (tier: Status['tier'], standing: number): Status => ({ tier, standing });
type FaceAuStatut = Omit<Parameters<typeof modificateursDeStatut>[1], 'skill' | 'vsStatus'>;
const duStatut = (competence: string, actor: Status | Combatant, target: Status, options: Partial<FaceAuStatut> = {}, cat = sansOption) =>
  modificateursDeStatut('tier' in actor ? auStatut(actor, cat) : actor, { skill: { id: competence as 'charme' }, vsStatus: target, roundDeCombat: false, reaction: undefined, ...options }, cat);
const statusCharmMod = (actor: Status, target: Status, options?: Partial<FaceAuStatut>, cat = sansOption) => duStatut('charme', actor, target, options, cat).mods[0]?.value ?? 0;
const statusCharmLabel = (actor: Status, target: Status, options?: Partial<FaceAuStatut>, cat = sansOption) => duStatut('charme', actor, target, options, cat).mods[0]?.label;

describe('statusCharmMod — inter-Échelon (RAW de base, LDB 08 l.57)', () => {
  it('actor d’un Échelon SUPÉRIEUR → +10', () => {
    expect(statusCharmMod(S('or', 1), S('argent', 5))).toBe(10);
    expect(statusCharmMod(S('argent', 1), S('bronze', 5))).toBe(10);
    expect(statusCharmMod(S('or', 2), S('bronze', 3))).toBe(10);
  });
  it('actor d’un Échelon INFÉRIEUR → −10', () => {
    expect(statusCharmMod(S('bronze', 5), S('argent', 1))).toBe(-10);
    expect(statusCharmMod(S('argent', 5), S('or', 1))).toBe(-10);
  });
  it('même Échelon (toutes options off) → 0 même à Standing différent', () => {
    expect(statusCharmMod(S('argent', 5), S('argent', 1))).toBe(0);
    expect(statusCharmMod(S('bronze', 1), S('bronze', 3))).toBe(0);
  });
});

describe('statutDouble (ADE3 17 l.19)', () => {
  it('double la ligne du Statut, bonus comme malus', () => {
    const double: Combatant = { ...auStatut(S('argent', 3), sansOption), passifsProjetes: [{ op: { op: 'statutDouble' }, src: { category: 'lieuxServices', id: 'domaine' } }] };
    expect([S('bronze', 1), S('or', 1)].map((face) => duStatut('charme', double, face).mods[0]?.value)).toEqual([20, -20]);
  });
});

describe('statusCharmMod — intra-Échelon (option social-statut-meme-echelon, l.57)', () => {
  it('gaté par la règle : sans elle, 0', () => {
    expect(statusCharmMod(S('argent', 5), S('argent', 1))).toBe(0);
  });
  it('avec la règle : ±10 selon le Standing', () => {
    expect(statusCharmMod(S('argent', 5), S('argent', 1), undefined, intra)).toBe(10);
    expect(statusCharmMod(S('argent', 1), S('argent', 5), undefined, intra)).toBe(-10);
    expect(statusCharmMod(S('bronze', 3), S('bronze', 3), undefined, intra)).toBe(0); // Standing égal → 0
  });
  it('n’affecte pas l’inter-Échelon (qui reste ±10)', () => {
    expect(statusCharmMod(S('or', 1), S('bronze', 5), undefined, intra)).toBe(10);
  });
});

describe('statusCharmMod — mendicité (option social-mendicite-statut, l.63)', () => {
  it('Bronze → Argent en mendiant : +10 au lieu de −10', () => {
    expect(statusCharmMod(S('bronze', 2), S('argent', 1), { contexte: 'mendicite' }, mendicite)).toBe(10);
  });
  it('hors de la mendicité, option active : reste −10', () => {
    expect(statusCharmMod(S('bronze', 2), S('argent', 1), undefined, mendicite)).toBe(-10);
  });
  it('« juste au-dessus » : Argent → Or gagne +10, Bronze → Or reste −10', () => {
    expect(statusCharmMod(S('argent', 2), S('or', 1), { contexte: 'mendicite' }, mendicite)).toBe(10);
    expect(statusCharmMod(S('bronze', 2), S('or', 1), { contexte: 'mendicite' }, mendicite)).toBe(-10);
  });
  it('option éteinte → −10', () => {
    expect(statusCharmMod(S('bronze', 2), S('argent', 1), { contexte: 'mendicite' })).toBe(-10);
  });
});

/** LDB 08 l.40-46 : « lancez 1d10 et consultez le tableau suivant : » | 1-2 Braver le Statut | 3-8
 *  Réactions classiques | 9-10 Opinions extrêmes |. */
describe('tirerLaReactionAuStatut — la table de Réaction au Statut (LDB 08 l.40-46)', () => {
  it.each([
    [1, 'braver-le-statut'], [2, 'braver-le-statut'],
    [3, 'reactions-classiques'], [8, 'reactions-classiques'],
    [9, 'opinions-extremes'], [10, 'opinions-extremes'],
  ] as const)('face %i → %s', (face, issue) => {
    expect(tirerLaReactionAuStatut(desEnSuite([face]), sansOption)).toBe(issue);
  });

  it('le tirage se fait au dé que porte la table', () => {
    const cat = catalogueDeTest({ 'reaction-au-statut.json': { ...sansOption['reaction-au-statut.json']!, die: { n: 1, sides: 4 } } });
    const plages: [number, number][] = [];
    tirerLaReactionAuStatut(deSelonLaPlage((min, max) => { plages.push([min, max]); return max; }), cat);
    expect(plages).toEqual([[1, 4]]);
  });
});

describe('statusCharmMod — issue de la Réaction au Statut (option social-reaction-au-statut)', () => {
  it('« Braver le Statut » → 0', () => {
    expect(statusCharmMod(S('or', 1), S('bronze', 1), { reaction: 'braver-le-statut' })).toBe(0);
  });
  it('« Réactions classiques » → mod inchangé', () => {
    expect(statusCharmMod(S('or', 1), S('bronze', 1), { reaction: 'reactions-classiques' })).toBe(10);
    expect(statusCharmMod(S('bronze', 1), S('or', 1), { reaction: 'reactions-classiques' })).toBe(-10);
  });
  it('« Opinions extrêmes » → mod inversé (Or>Bronze +10 → −10 ; Bronze<Or −10 → +10)', () => {
    expect(statusCharmMod(S('or', 1), S('bronze', 1), { reaction: 'opinions-extremes' })).toBe(-10);
    expect(statusCharmMod(S('bronze', 1), S('or', 1), { reaction: 'opinions-extremes' })).toBe(10);
  });
  it('enveloppe aussi un mod de 0 (rien à inverser)', () => {
    expect(statusCharmMod(S('argent', 3), S('argent', 1), { reaction: 'opinions-extremes' })).toBe(0);
  });
});

describe('Statut par Compétence (LDB 08 l.73/77/83)', () => {
  it.each([
    ['commandement', S('or', 1), S('bronze', 4), 20],
    ['commandement', S('argent', 1), S('bronze', 4), 10],
    ['commandement', S('bronze', 2), S('argent', 1), 0],
    ['commandement', S('argent', 2), S('argent', 1), 0],
    ['ragot', S('or', 1), S('bronze', 4), -10],
    ['ragot', S('bronze', 4), S('or', 1), -10],
    ['ragot', S('argent', 4), S('argent', 1), 0],
    ['intimidation', S('argent', 2), S('argent', 1), 10],
    ['intimidation', S('argent', 1), S('argent', 1), 0],
    ['intimidation', S('bronze', 2), S('argent', 1), 0],
  ] as const)('%s, acteur %j, interlocuteur %j : %i', (competence, actor, target, attendu) => {
    expect(duStatut(competence, actor, target).mods[0]?.value ?? 0).toBe(attendu);
  });

  it('Charme suit l’inversion du Standing et ignore l’avis explicite', () => {
    const options = { reaction: 'opinions-extremes', avisSurLeStatut: 'favorable' } as const;
    expect(statusCharmMod(S('argent', 3), S('argent', 2), options, intra)).toBe(-10);
    expect(statusCharmMod(S('argent', 1), S('argent', 2), options, intra)).toBe(10);
  });
});

describe('Statut et Tests sociaux en 5e (CRB 028 l.74-82)', () => {
  const crb = catalogueDeTest({ ...documents, coeur: '5e' });
  const sauvage = { cat: crb, environnement: 'sauvage' } as MondeEnLecture;
  const montants = (competence: string, actor: Status | Combatant, target: Status, options?: Partial<FaceAuStatut>) => {
    const { mods, modsDR, sources } = duStatut(competence, actor, target, options, crb);
    return [...mods, ...modsDR, ...sources].map(montantAffiche);
  };

  it.each([
    ['charme', S('argent', 3), S('bronze', 1), ['−1 DR']],
    ['charme', S('bronze', 1), S('or', 1), ['−2 DR']],
    ['ragot', S('or', 1), S('bronze', 1), ['−2 DR']],
    ['charme', S('argent', 1), S('argent', 5), []],
    ['divertissement', S('bronze', 1), S('or', 1), []],
    ['commandement', S('argent', 1), S('bronze', 5), ['Avantage']],
    ['commandement', S('bronze', 1), S('argent', 1), []],
    ['intimidation', S('or', 1), S('bronze', 1), ['Avantage']],
    ['intimidation', S('argent', 1), S('bronze', 1), []],
  ])('%s, %o face à %o : %j', (competence, actor, target, attendu) => {
    expect(montants(competence, actor, target)).toEqual(attendu);
  });

  it('l’Intimidation d’un Or perd son Avantage pendant un Round de combat et dans une scène sauvage', () => {
    expect(montants('intimidation', S('or', 1), S('bronze', 1), { roundDeCombat: true })).toEqual([]);
    expect(montants('intimidation', S('or', 1), S('bronze', 1), { monde: sauvage })).toEqual([]);
    expect(montants('intimidation', S('or', 1), S('bronze', 1), { monde: { ...sauvage, environnement: 'rural' } })).toEqual(['Avantage']);
  });

  it('les pénalités de Statut ignorées annulent aussi le DR négatif (ADE3 17 l.33)', () => {
    const noble = auStatut(S('or', 1), crb);
    const charitable = { ...noble, activeEffects: [...noble.activeEffects!, { label: 'banc', bonus: 0, duration: { scale: 'adventure' as const }, penalitesDeStatutIgnorees: true as const }] };
    expect(duStatut('charme', charitable, S('bronze', 1), {}, crb).modsDR.map((l) => l.dr)).toEqual([0]);
  });
});

describe('statusCharmMod — défaut (toutes règles off)', () => {
  it('seul le ±10 inter-Échelon RAW s’applique ; aucune option ne change un Test', () => {
    expect(statusCharmMod(S('or', 1), S('bronze', 5))).toBe(10);
    expect(statusCharmMod(S('bronze', 5), S('or', 1))).toBe(-10);
    expect(statusCharmMod(S('argent', 1), S('argent', 5))).toBe(0); // intra off
    expect(statusCharmMod(S('bronze', 2), S('argent', 1), { contexte: 'mendicite' })).toBe(-10); // option éteinte
  });
});

describe('statusCharmLabel', () => {
  it('inter-Échelon : libellé orienté', () => {
    expect(statusCharmLabel(S('argent', 3), S('bronze', 2))).toBe('Échelon supérieur (Argent>Bronze)');
    expect(statusCharmLabel(S('bronze', 2), S('or', 1))).toBe('Échelon inférieur (Bronze<Or)');
  });
  it('même Échelon sans mod → undefined', () => {
    expect(statusCharmLabel(S('argent', 3), S('argent', 1))).toBeUndefined();
  });
  it('intra-Échelon (option) compare le Standing', () => {
    expect(statusCharmLabel(S('argent', 5), S('argent', 1), undefined, intra)).toBe('Standing supérieur (Argent 5>1)');
  });
  it('mendicité : la rangée nomme le mode', () => {
    expect(statusCharmLabel(S('bronze', 2), S('argent', 1), { contexte: 'mendicite' }, mendicite)).toBe('Mendicité auprès de l’Échelon supérieur (Bronze<Argent)');
  });
});

describe('Statut EFFECTIF — le Standing temporaire de Réputation compte pendant l’aventure (LDB 23 l.234)', () => {
  it('un héros Argent 1 passe la Condition « au moins Argent 2 » une fois son Standing monté de +1', () => {
    const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'Vétéran', seed: 1601 }, sansOption);
    const cond = { kind: 'status' as const, atLeast: { tier: 'argent' as const, standing: 2 } };
    const ctx = () => conditionCtx({ flags: {}, gameTime: 0, party: [h] });
    expect(evalCondition(cond, ctx(), sansOption), 'témoin : Argent 1 de carrière').toBe(false);
    applyOps(h, [{ op: 'statusMod', amount: 1, pourLaProchaineAventure: 'pendant' }], { auteurId: null, idNeuf: idsDeTest, label: 'Réputation', catalogue: sansOption });
    expect(evalCondition(cond, ctx(), sansOption)).toBe(true);
  });
});

describe('decalerLeStatut — le Standing qui atteint 0 fait descendre l’Échelon (LDB 08 l.101)', () => {
  it.each([
    [S('bronze', 1), -1, S('bronze', 0)],
    [S('argent', 1), -1, S('bronze', 5)],
    [S('or', 1), -1, S('argent', 5)],
    [S('bronze', 0), -1, S('bronze', 0)],
    [S('bronze', 2), -1, S('bronze', 1)],
    [S('bronze', 0), 1, S('bronze', 1)],
    [S('or', 5), 2, S('or', 7)],
  ])('%o décalé de %i → %o', (statut, delta, attendu) => {
    expect(decalerLeStatut(statut, delta)).toEqual(attendu);
  });
});

describe('une identité d’emprunt au Test social : la ligne la plus favorable (LDB 10 l.570)', () => {
  const crb = catalogueDeTest({ ...documents, coeur: '5e' });
  const sous = (competence: string, sien: Status, emprunts: Status[], face: Status, cat = sansOption) => {
    const { mods, modsDR, sources } = modificateursDeStatut(auStatut(sien, cat), { skill: { id: competence as 'charme' }, vsStatus: face, roundDeCombat: false, reaction: undefined }, cat, emprunts);
    return [...mods, ...modsDR, ...sources].map(montantAffiche);
  };
  it.each([
    ['charme', S('bronze', 1), [S('or', 1)], S('argent', 1), ['+10']],
    ['charme', S('bronze', 1), [S('argent', 1)], S('argent', 1), []],
    ['charme', S('or', 1), [S('bronze', 1)], S('argent', 1), ['+10']],
    ['ragot', S('bronze', 1), [S('or', 1), S('argent', 1)], S('argent', 1), []],
  ] as const)('4e, %s : %o sous %o face à %o', (competence, sien, emprunts, face, attendu) => {
    expect(sous(competence, sien, [...emprunts], face)).toEqual(attendu);
  });
  it('5e : le DR perdu à un ou deux Échelons disparaît sous une identité du même', () => {
    const face = S('or', 1);
    expect([[], [S('argent', 1)], [S('or', 1)]].map((emprunts) => sous('charme', S('bronze', 1), emprunts, face, crb).length)).toEqual([1, 1, 0]);
    expect(modificateursDeStatut(auStatut(S('bronze', 1), crb), { skill: { id: 'charme' }, vsStatus: face, roundDeCombat: false, reaction: undefined }, crb, [S('argent', 1)]).modsDR.map((l) => l.dr)).toEqual([-1]);
  });
});

describe('ecartDAccueil : les crans d’un visiteur au lieu (GMB 33 l.23-25, l.39-43 ; #7489)', () => {
  it.each([
    ['or', 'or', 0], ['argent', 'or', 1], ['bronze', 'or', 2], ['or', 'argent', 1], ['or', 'bronze', 2], ['argent', 'argent', 0],
  ] as const)('%s chez des gens d’%s : %i, un de plus sans leur étiquette', (visiteur, lieu, crans) => {
    for (const standing of [1, 5]) expect([ecartDAccueil(S(visiteur, standing), lieu, false), ecartDAccueil(S(visiteur, standing), lieu, true)]).toEqual([crans, crans + 1]);
  });
});
