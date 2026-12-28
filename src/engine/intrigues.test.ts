/** L'intrigue jouée depuis ses tables : la méthode du livre, puis une seconde, de fixture, par la seule donnée.
 *  HEPG 51 ; HEPG 52 ; SWC 07 l.165-189 ; MyEdO/game#7489 */
import { describe, expect, it } from 'vitest';
import { methodesDIntrigue } from '../data';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import {
  appliquerLesEffets, intrigueRepond, issueDIntrigue, lignesDeLaTactique, ouvrirLIntrigue, refusDeLActe, reponseFavorable, rivauxEchus,
  type CadreDIntrigue, type MethodeDIntrigue,
} from './intrigues';
import type { DefinitionDIntrigue, EtatDIntrigue } from '../data/schemas/grammaire/intrigue';
import { RUMEUR } from './methodeDIntrigueDeTest.testkit';
import { findTableEntry } from './tables';
import { cibleDuTest, evaluateTest } from './tests';

const METHODE = methodesDIntrigue.find((m) => m.id === 'intrigue')!;
const acteDe = (m: MethodeDIntrigue, id: string) => m.actes.find((a) => a.id === id)!;
const [PERSUADER, OBSERVER, SE_RENSEIGNER, SONDER, CALOMNIER] = ['persuader', 'observer', 'se-renseigner', 'sonder', 'calomnier'].map((id) => acteDe(METHODE, id));

const neuve = (methode: MethodeDIntrigue, plus: Partial<DefinitionDIntrigue> = {}): EtatDIntrigue =>
  ouvrirLIntrigue({ methode: { id: methode.id }, target: { presetId: 'prince' }, complexite: { id: methode.complexites[0].id }, leviers: [], ...plus });
const CTX = { heros: 'A', maintenant: 1000 };
const jouer = (etat: EtatDIntrigue, m: MethodeDIntrigue, effets: Parameters<typeof appliquerLesEffets>[2] | undefined, ctx: Partial<Parameters<typeof appliquerLesEffets>[3]> = {}) =>
  (effets ? appliquerLesEffets(etat, m, effets, { ...CTX, ...ctx }) : etat);

type Verdict = 'adhesion' | 'vers' | 'demasque' | 'conclut';
type Case = Partial<Record<Verdict, string | true>> & { bonus?: number };
const D: Case = { demasque: true };
const SYMPATHIE = { adhesion: 'sympathie' };
/** La table, ligne par ligne ; `dr` : ses DR, le verdict du jet au DR 0. HEPG 51 l.199-208 */
const DEVELOPPEMENT: { dr: [number, boolean?][]; mineure: Case; moderee: Case; majeure: Case }[] = [
  { dr: [[6], [9]], mineure: { adhesion: 'priorite-durable', conclut: true }, moderee: { adhesion: 'interet-passager', vers: 'mineure' }, majeure: { ...SYMPATHIE, vers: 'moderee' } },
  { dr: [[4], [5]], mineure: { adhesion: 'engagement-solide', conclut: true }, moderee: { ...SYMPATHIE, vers: 'mineure' }, majeure: { vers: 'moderee' } },
  { dr: [[2], [3]], mineure: { adhesion: 'interet-passager', conclut: true }, moderee: { vers: 'mineure' }, majeure: { vers: 'moderee' } },
  { dr: [[0, true], [1]], mineure: SYMPATHIE, moderee: { vers: 'mineure' }, majeure: { bonus: 1 } },
  { dr: [[0, false], [-1]], mineure: {}, moderee: {}, majeure: {} },
  { dr: [[-2], [-3]], mineure: { vers: 'moderee' }, moderee: { vers: 'majeure' }, majeure: D },
  { dr: [[-4], [-5]], mineure: { vers: 'majeure' }, moderee: D, majeure: D },
  { dr: [[-6], [-11]], mineure: D, moderee: D, majeure: D },
];

describe('la table de développement (HEPG 51 l.197-208)', () => {
  const cases = DEVELOPPEMENT.flatMap((ligne) => (['mineure', 'moderee', 'majeure'] as const).flatMap((complexite) =>
    ligne.dr.map(([sl, reussi]) => [`${complexite} ${sl}${reussi === undefined ? '' : reussi ? ' réussi' : ' manqué'}`, complexite, sl, reussi, ligne[complexite]] as const)));

  it.each(cases)('%s', (_, complexite, sl, reussi, attendu) => {
    for (const verdict of reussi === undefined ? [true, false] : [reussi]) {
      const { issue, rang } = issueDIntrigue(PERSUADER, complexite, 'charme', { sl, reussi: verdict });
      expect(PERSUADER.issues[rang]).toBe(issue);
      const suite = jouer(neuve(METHODE, { complexite: { id: complexite } }), METHODE, issue.effects);
      expect({
        adhesion: suite.adhesion?.id, vers: suite.complexite.id, conclut: issue.effects?.conclut, demasque: issue.effects?.demasque, bonus: suite.modificateurs.map((m) => m.dr),
      }).toEqual({
        adhesion: attendu.adhesion, vers: attendu.vers ?? complexite, conclut: attendu.conclut, demasque: attendu.demasque, bonus: attendu.bonus ? [attendu.bonus] : [],
      });
    }
  });

  it('un d100 manqué relevé d’un DR lit la ligne « +0 à +1 », un d100 réussi abaissé de 2 DR la ligne « −0 à −1 »', () => {
    const jet = (de: number, dr: number) => {
      const r = evaluateTest(de, cibleDuTest(50, undefined, 0, undefined, dr));
      expect(r.success).toBe(de <= 50);
      return issueDIntrigue(PERSUADER, 'mineure', 'charme', { sl: r.sl, reussi: r.success });
    };
    expect(jet(59, 1).issue.effects).toEqual({ adhesion: { id: 'sympathie' } });
    expect(jet(45, -2).issue).toMatchObject({ on: 'echec', drMin: -1, drMax: 0 });
  });
});

describe('découvrir un levier (HEPG 51 l.137-160)', () => {
  it.each([
    [6, { precision: 'degre', contrecoup: 0 }], [4, { precision: 'degre', contrecoup: 5 }], [5, { precision: 'degre', contrecoup: 5 }], [2, { precision: 'raison', contrecoup: 10 }],
    [3, { precision: 'raison', contrecoup: 10 }], [1, { precision: 'indice', contrecoup: 15 }], [-1, undefined], [-3, undefined], [-4, 'demasque'],
  ] as const)('à %s DR, observer et se renseigner lisent la même ligne', (sl, attendu) => {
    for (const acte of [OBSERVER, SE_RENSEIGNER]) {
      const { effects: effets } = issueDIntrigue(acte, 'mineure', undefined, { sl, reussi: sl > 0 }).issue;
      expect(attendu === 'demasque' ? effets?.demasque : effets?.revele, acte.id).toEqual(attendu === 'demasque' ? true : attendu);
    }
  });

  it('observer teste l’Intuition et la Perception à −20, se renseigner le Ragot à −10', () => {
    expect(OBSERVER).toMatchObject({ test: { skill: { id: 'intuition' }, second: { skill: { id: 'perception' } } }, difficulty: 'difficile' });
    expect(SE_RENSEIGNER).toMatchObject({ test: { skill: { id: 'ragot' } }, difficulty: 'complexe' });
  });

  it('une révélation n’abaisse ni la précision ni ne remonte le contrecoup', () => {
    const etat = neuve(METHODE, { leviers: [{ id: 'vaniteuse' }] });
    const su = jouer(etat, METHODE, { revele: { precision: 'raison', contrecoup: 10 } });
    expect(jouer(su, METHODE, { revele: { precision: 'indice', contrecoup: 15 } }).connus).toEqual({ vaniteuse: { precision: 'raison', contrecoup: 10 } });
    expect(jouer(su, METHODE, { revele: { precision: 'degre', contrecoup: 0 } }).connus).toEqual({ vaniteuse: { precision: 'degre', contrecoup: 0 } });
  });
});

describe('sonder la cible (HEPG 51 l.210-219)', () => {
  const avecReponse = { ...neuve(METHODE), reponse: { acte: { id: 'persuader' }, issue: 0, dr: 6, heros: 'A' } };
  it.each([[4, true, 'tout'], [3, true, 'humeur'], [0, true, 'humeur'], [0, false, undefined], [-3, false, undefined], [-4, false, undefined]] as const)('à %s DR (jet réussi : %s), il lit : %s', (sl, reussi, attendu) => {
    const { effects: effets } = issueDIntrigue(SONDER, 'mineure', undefined, { sl, reussi }).issue;
    const suite = jouer(avecReponse, METHODE, effets);
    expect(suite.reponse?.devinee).toBe(attendu);
    expect(suite.modificateurs).toEqual(sl === -4 ? [{ dr: -1, heros: 'A', label: expect.any(String) }] : []);
  });
  it('« tout » deviné ne retombe pas à l’humeur', () => {
    expect(jouer(jouer(avecReponse, METHODE, { devine: 'tout' }), METHODE, { devine: 'humeur' }).reponse?.devinee).toBe('tout');
  });
});

describe('calomnier (SWC 07 l.169-177)', () => {
  it.each([[0, true, 1, false], [3, true, 1, false], [0, false, -1, false], [-5, false, -1, false], [-6, false, -1, true]] as const)('à %s DR (jet réussi : %s) : %s DR ; réputation entachée : %s', (sl, reussi, dr, entache) => {
    const { issue } = issueDIntrigue(CALOMNIER, 'mineure', undefined, { sl, reussi });
    expect([issue.effects?.modificateur?.dr, issue.effects?.demasque, issue.ops]).toEqual([dr, undefined, entache ? METHODE.demasque : undefined]);
  });
});

describe('les lignes de DR d’une persuasion (HEPG 51 l.97-168)', () => {
  const charme = METHODE.leviers.find((l) => l.id === 'vaniteuse')!;
  const etat = neuve(METHODE, { leviers: [{ id: 'vaniteuse' }, { id: 'cherche-un-ami', inverse: true }, { id: 'avide' }] });
  const lues = (e: EtatDIntrigue, tactique: string, heros = 'A', cadres: CadreDIntrigue[] = []) => lignesDeLaTactique(e, METHODE, tactique, heros, cadres);
  const su = (precision: 'indice' | 'raison' | 'degre', contrecoup = 0) => jouer(etat, METHODE, { revele: { precision, contrecoup } });

  it('sans levier connu, chaque tactique perd 1 DR, sauf le Charme', () => {
    for (const { id } of METHODE.tactiques) expect(lues(etat, id).map((l) => l.dr), id).toEqual(id === 'charme' ? [] : [-1]);
    expect(lues(su('raison'), 'ragot')).toEqual([]);
  });

  it('un levier connu joue à sa tactique avec son contrecoup ; une résistance se retranche, sans contrecoup', () => {
    expect(lues(su('raison', 10), 'charme').map(({ dr, contrecoup }) => [dr, contrecoup])).toEqual([[4, 10], [-2, undefined]]);
    expect(lues(su('degre'), 'subornation').map(({ dr, contrecoup }) => [dr, contrecoup])).toEqual([[3, undefined]]);
  });

  it('un indice joue sa valeur sans dire la raison', () => {
    const [vu, senti] = [lues(su('raison'), 'charme')[0], lues(su('indice'), 'charme')[0]];
    expect([vu.dr, vu.label, senti.dr]).toEqual([charme.dr, charme.label, charme.dr]);
    expect(senti.label).not.toContain(charme.label);
  });

  it('une tactique sourde tait ses leviers, pas ses résistances', () => {
    const sourde = jouer(su('raison'), METHODE, { tactiqueSourde: { id: 'charme' } });
    expect(lues(sourde, 'charme').map((l) => l.dr)).toEqual([-2]);
    expect(lues(sourde, 'subornation').map((l) => l.dr)).toEqual([3]);
  });

  it('un cadre et un modificateur jouent à leurs tactiques et à leur héros', () => {
    const toujours = { kind: 'not', of: { kind: 'flag', flag: 'x' } } as unknown as CadreDIntrigue['when'];
    const cadres = [{ when: toujours, dr: 1, label: 'Fête' }, { when: toujours, dr: -2, tactiques: ['ragot'], label: 'Temple' }];
    const e = [{ dr: -3, lAuteur: true as const, label: 'Compromis' }, { dr: 1, tactique: { id: 'ragot' }, label: 'Ragots' }]
      .reduce((s, modificateur) => jouer(s, METHODE, { modificateur }), neuve(METHODE));
    expect(lues(e, 'charme', 'A', cadres).map((l) => l.dr)).toEqual([1, -3]);
    expect(lues(e, 'charme', 'B', cadres).map((l) => l.dr)).toEqual([1]);
    expect(lues(e, 'ragot', 'B', cadres).map((l) => l.dr)).toEqual([1, -2, 1, -1]);
  });
});

describe('les effets (HEPG 51 l.197-208 ; HEPG 52 l.21-41)', () => {
  it('la complexité reste entre le premier et le dernier rang', () => {
    expect(jouer(neuve(METHODE), METHODE, { complexite: { crans: -1 } }).complexite.id).toBe('mineure');
    expect(jouer(neuve(METHODE), METHODE, { complexite: { crans: 1 } }).complexite.id).toBe('moderee');
    expect(jouer(neuve(METHODE), METHODE, { complexite: { crans: 9 } }).complexite.id).toBe('majeure');
  });

  it('l’adhésion ne baisse pas ; démasquée, la cible sait qui l’intriguait', () => {
    const acquise = jouer(neuve(METHODE), METHODE, { adhesion: { id: 'interet-passager' } });
    expect(jouer(acquise, METHODE, { adhesion: { id: 'sympathie' } }).adhesion).toEqual({ id: 'interet-passager' });
    expect(jouer(acquise, METHODE, { demasque: true }, { heros: 'B' }).demasquee).toEqual({ heros: 'B' });
  });

  it('un levier neuf est la rangée tirée, inconnue, une seule fois', () => {
    const un = jouer(neuve(METHODE), METHODE, { levierNeuf: true }, { tirages: { levier: 42 } });
    expect([un.leviers, un.connus]).toEqual([[{ id: 'poltronne' }], {}]);
    expect(jouer(un, METHODE, { levierNeuf: true }, { tirages: { levier: 43 } }).leviers).toEqual(un.leviers);
    expect(() => jouer(un, METHODE, { levierNeuf: true })).toThrow();
  });

  it('un rival joue dès maintenant, ses Tests écrits ou tirés ; un seul effet les écarte tous', () => {
    const complication = (jet: number) => findTableEntry(METHODE.complications, jet).effects;
    const deux = jouer(jouer(neuve(METHODE), METHODE, complication(93)), METHODE, complication(100), { tirages: { rival: 7 } });
    expect(deux.rivaux).toEqual([{ tests: 1, prochain: 1000 }, { tests: 7, prochain: 1000 }]);
    expect(complication(100)?.rival?.tests).toEqual({ n: 1, sides: 10, plus: 1 });
    expect(jouer(deux, METHODE, issueDIntrigue(OBSERVER, 'mineure', undefined, { sl: 4, reussi: true }).issue.effects).rivaux).toEqual([]);
  });

  it('41 donne un levier de Ragot, 42 d’Intimidation', () => {
    expect([41, 42].map((d) => findTableEntry(METHODE.leviers, d).tactique.id)).toEqual(['ragot', 'intimidation']);
  });
});

describe('ce qui refuse un acte (HEPG 51 l.170, l.187, l.210 ; SWC 07 l.177)', () => {
  const H = 60;
  const refus = (e: Partial<EtatDIntrigue>, acte: typeof PERSUADER, maintenant = 0, contexte: 'jeu' | 'interlude' = 'jeu') => refusDeLActe({ ...neuve(METHODE), ...e }, acte, { maintenant, contexte });
  const reponse = { acte: { id: 'persuader' }, issue: 0, dr: 1, heros: 'A' };

  it('persuader se rouvre 48 heures après, à la minute près ; l’interlude n’attend pas', () => {
    const faits = { persuader: 100 };
    expect(refus({}, PERSUADER)).toBeNull();
    expect(refus({ faits }, PERSUADER, 100 + 48 * H - 1)).toEqual({ motif: 'tropTot', a: 100 + 48 * H });
    expect(refus({ faits }, PERSUADER, 100 + 48 * H)).toBeNull();
    expect(refus({ faits }, PERSUADER, 101, 'interlude')).toBeNull();
  });

  it('une réponse attendue ferme la persuasion et ouvre le sondage, jusqu’à ce que tout soit deviné', () => {
    expect(refus({ reponse }, PERSUADER)).toEqual({ motif: 'reponseAttendue' });
    expect(refus({}, SONDER)).toEqual({ motif: 'rienASonder' });
    expect(refus({ reponse }, SONDER)).toBeNull();
    expect(refus({ reponse: { ...reponse, devinee: 'tout' } }, SONDER)).toEqual({ motif: 'rienASonder' });
  });

  it('calomnier : à l’interlude seul, une fois', () => {
    expect(refus({}, CALOMNIER)).toEqual({ motif: 'contexte' });
    expect(refus({}, CALOMNIER, 0, 'interlude')).toBeNull();
    expect(refus({ faitsALInterlude: { calomnier: 1 } }, CALOMNIER, 0, 'interlude')).toEqual({ motif: 'dejaALInterlude' });
  });
});

describe('une seconde méthode, par la seule donnée', () => {
  const [repandre, ecouter] = RUMEUR.actes;
  it('lit ses issues par tactique, ses rangs, ses leviers, son délai et ses passages', () => {
    const etat = neuve(RUMEUR, { complexite: { id: 'palais' }, leviers: [{ id: 'curieuse' }] });
    expect(lignesDeLaTactique(etat, RUMEUR, 'murmure', 'A', []).map((l) => l.dr)).toEqual([-2]);
    const su = jouer(etat, RUMEUR, issueDIntrigue(ecouter, 'palais', undefined, { sl: 2, reussi: true }).issue.effects);
    expect(lignesDeLaTactique(su, RUMEUR, 'murmure', 'A', []).map(({ dr, contrecoup }) => [dr, contrecoup])).toEqual([[2, 20]]);
    const parFracas = jouer(su, RUMEUR, issueDIntrigue(repandre, 'palais', 'fracas', { sl: 1, reussi: true }).issue.effects);
    expect([parFracas.complexite.id, parFracas.adhesion]).toEqual(['rue', undefined]);
    expect(jouer(su, RUMEUR, issueDIntrigue(repandre, 'palais', 'murmure', { sl: 1, reussi: true }).issue.effects).adhesion).toEqual({ id: 'vive' });
    expect(refusDeLActe({ ...su, faits: { repandre: 0 } }, repandre, { maintenant: 0, contexte: 'jeu' })).toEqual({ motif: 'tropTot', a: 360 });
    expect([1, 2].map((n) => refusDeLActe({ ...su, faitsALInterlude: { ecouter: n } }, ecouter, { maintenant: 0, contexte: 'interlude' })?.motif)).toEqual([undefined, 'dejaALInterlude']);
  });
});

describe('les Tests dus aux rivaux (HEPG 52 l.40-41)', () => {
  const SEMAINE = 100;
  const avec = (...rivaux: EtatDIntrigue['rivaux']) => ({ ...neuve(METHODE), rivaux });
  it.each([
    [999, 'jeu', 0, [{ tests: 3, prochain: 1000 }]],
    [1000, 'jeu', 1, [{ tests: 2, prochain: 1100 }]],
    [1199, 'jeu', 2, [{ tests: 1, prochain: 1200 }]],
    [9999, 'jeu', 3, []],
    [0, 'interlude', 1, [{ tests: 2, prochain: 1000 }]],
  ] as const)('minute %i, %s : %i dus', (maintenant, contexte, dus, rivaux) => {
    expect(rivauxEchus(avec({ tests: 3, prochain: 1000 }), { maintenant, contexte, semaine: SEMAINE })).toEqual({ dus, rivaux });
  });

  it('chacun le sien : celui à bout de Tests s’en va, l’autre reste', () => {
    expect(rivauxEchus(avec({ tests: 1, prochain: 0 }, { tests: 2, prochain: 0 }), { maintenant: 0, contexte: 'jeu', semaine: SEMAINE })).toEqual({ dus: 2, rivaux: [{ tests: 1, prochain: SEMAINE }] });
  });
});

describe('ce que lisent la devination et la Condition `intrigue`', () => {
  it('au DR 0, l’issue seule départage la réponse favorable', () => {
    const favorable = (sl: number, reussi: boolean) => reponseFavorable({ acte: { id: 'persuader' }, issue: issueDIntrigue(PERSUADER, 'mineure', 'charme', { sl, reussi }).rang, dr: sl, heros: 'A' }, METHODE);
    expect([favorable(0, true), favorable(0, false), favorable(3, true), favorable(-3, false)]).toEqual([true, false, true, false]);
  });

  it('au moins, dans l’ordre de la méthode ; l’acte que rien ne refuse ; l’objectif nommé', () => {
    const cat = catalogueAvec({ 'methodes-d-intrigue.json': [RUMEUR] } as never);
    const etat = { ...neuve(METHODE, { complexite: { id: 'moderee' } }), adhesion: { id: 'interet-passager' }, faits: { persuader: 0 } };
    const repond = (cond: Omit<Parameters<typeof intrigueRepond>[1], 'kind'>, maintenant = 0) =>
      intrigueRepond([{ objectif: 'pacte', etat }], { kind: 'intrigue', ...cond }, { maintenant, contexte: 'jeu' }, cat);
    expect([{}, { objectif: 'pacte' }, { objectif: 'autre' }].map((c) => repond(c))).toEqual([true, true, false]);
    expect(['sympathie', 'interet-passager', 'engagement-solide', 'vive'].map((id) => repond({ adhesion: { id } }))).toEqual([true, true, false, false]);
    expect(['mineure', 'moderee', 'majeure'].map((id) => repond({ complexite: { id } }))).toEqual([true, true, false]);
    expect([repond({ acte: { id: 'persuader' } }), repond({ acte: { id: 'persuader' } }, 48 * 60), repond({ acte: { id: 'calomnier' } })]).toEqual([false, true, false]);
  });
});
