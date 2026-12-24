/** Cinq villes des livres tranchent par la même lecture : `trancher` (MyEdO/game#7769). */
import { describe, expect, it } from 'vitest';
import { gouvernementSchema, type Gouvernement } from '../data/schemas/grammaire/gouvernement';
import { issuePreferee, positionsDesSieges, recettesDuJour, trancher, voixParIssue, type IssueProposee } from './gouvernement';

const POUR_CONTRE: IssueProposee[] = [{ id: 'pour' }, { id: 'contre' }];
const lire = (g: object): Gouvernement => gouvernementSchema.parse({ habitants: 1000, ...g });
const heros = ['bjorn', 'mira', 'aldric', 'greta'].map((id) => ({ id, label: id, pourvu: 'nomination' }));

/** EERC 100 l.63 ; EERC 102 */
const DIESDORF = lire({
  label: 'Conseil de Diesdorf', seigneur: { label: 'Le Baronnet', penchants: { defense: 2 }, absent: true }, departage: { id: 'hayek' },
  sieges: [
    { id: 'kurtz', label: 'Sœur Cordula Kurtz', corps: 'Culte de Shallya', penchants: { humbles: 2, foi: 1 } },
    { id: 'pielstock', label: 'Johann Pielstock', corps: 'Les artisans', penchants: { commerce: 1, humbles: 1 } },
    { id: 'hayek', label: 'Capitaine Hayek', corps: 'La garnison', sansVote: true, penchants: { defense: 2, ordre: 1 } },
  ],
});
/** PDT 05 l.122-134, l.140 */
const POUR_LES_TAXES = [['chancelier', 2], ['champion', 1], ['emmanuelle', 2], ['ar-ulric', 1], ['lois', 3]] as const;
const INDECIS = [['lafarel', 1], ['katarina', 3], ['zimperlich', 1], ['middenmarshalls', 1], ['sorciers', 1], ['pavarotti', 1]] as const;
const MIDDENHEIM = lire({
  label: 'La cour du Graf', seigneur: { label: 'Le Graf', seuil: 9 },
  sieges: [...POUR_LES_TAXES, ...INDECIS].map(([id, poids]) => ({ id, label: id, poids })),
});
/** EDO 10 l.27-34 */
const BOGENHAFEN = lire({
  label: 'Conseil municipal',
  sieges: [
    { id: 'marchands', label: 'La Guilde des Marchands', poids: 8, penchants: { commerce: 2 }, pourvu: 'fonction' },
    { id: 'guildes', label: 'Cinq autres guildes', poids: 5, penchants: { commerce: 1, humbles: 1 }, pourvu: 'fonction' },
    { id: 'artisans', label: 'Un artisan', penchants: { humbles: 1 }, pourvu: 'rotation' },
    { id: 'sigmar', label: 'Ludo Édel', corps: 'Culte de Sigmar', penchants: { foi: 2 }, pourvu: 'fonction' },
    { id: 'magistrat', label: 'Heinz Richter', sansVote: true, penchants: { ordre: 2 } },
  ],
});
/** MSR 04 l.303 */
const KEMPERBAD = lire({
  label: 'Conseil des treize',
  sieges: [{ id: 'guildes', label: 'Élus des guildes', poids: 7, pourvu: 'election' }, { id: 'familles', label: 'Élus des familles', poids: 6, pourvu: 'election' }],
});
/** A Guide to Ubersreik 03 l.205-223 */
const UBERSREIK = lire({
  label: 'Conseil municipal',
  sieges: [
    { id: 'maler', label: 'Ernst Maler', corps: 'Bourgmestre' }, { id: 'guildes', label: 'Six maîtres de guilde', poids: 6 },
    { id: 'nacht', label: 'Dame Nacht', corps: 'L’Empereur', sansVote: true, veto: true }, { id: 'dabernick', label: 'Général von Dabernick', corps: 'L’Empereur', sansVote: true },
  ],
});

describe('trancher', () => {
  it('Diesdorf : le Baronnet présent décide seul, quoi que vote son conseil', () => {
    expect(trancher(DIESDORF, POUR_CONTRE, { kurtz: 'contre', pielstock: 'contre' }, { sinon: 'contre', seigneurPresent: true, duSeigneur: 'pour' })).toEqual({ issue: 'pour', par: 'seigneur' });
  });
  it('Diesdorf : sans lui, la majorité des présents, héros compris', () => {
    const g = lire({ ...DIESDORF, sieges: [...DIESDORF.sieges, ...heros] });
    const positions = { kurtz: 'pour', pielstock: 'contre', bjorn: 'pour', mira: 'pour', aldric: 'pour', greta: 'contre' };
    expect(trancher(g, POUR_CONTRE, positions, { sinon: 'contre', seigneurPresent: false })).toEqual({ issue: 'pour', par: 'majorite' });
  });
  it('Diesdorf : à égalité, et là seulement, le capitaine Hayek départage', () => {
    const egales = { kurtz: 'pour', pielstock: 'contre', hayek: 'contre' };
    expect(trancher(DIESDORF, POUR_CONTRE, egales, { sinon: 'contre', seigneurPresent: false })).toEqual({ issue: 'contre', par: 'departage' });
    expect(trancher(DIESDORF, POUR_CONTRE, { ...egales, pielstock: 'pour' }, { sinon: 'contre', seigneurPresent: false })).toEqual({ issue: 'pour', par: 'majorite' });
    expect(trancher(DIESDORF, POUR_CONTRE, { kurtz: 'pour', pielstock: 'contre' }, { sinon: 'contre', seigneurPresent: false })).toEqual({ issue: 'contre', par: 'sinon' });
  });
  it('Middenheim : neuf voix sur dix-sept emportent le Graf, huit le laissent à lui-même', () => {
    const pour = Object.fromEntries(POUR_LES_TAXES.map(([id]) => [id, 'pour'])), contre = Object.fromEntries(INDECIS.map(([id]) => [id, 'contre']));
    const positions = { ...pour, ...contre };
    expect(voixParIssue(MIDDENHEIM, POUR_CONTRE, positions)).toEqual({ pour: 9, contre: 8 });
    expect(trancher(MIDDENHEIM, POUR_CONTRE, positions, { sinon: 'contre', seigneurPresent: true })).toEqual({ issue: 'pour', par: 'influence' });
    const champion = { ...positions, champion: undefined };
    expect(trancher(MIDDENHEIM, POUR_CONTRE, champion, { sinon: 'contre', seigneurPresent: true, duSeigneur: 'contre' })).toEqual({ issue: 'contre', par: 'seigneur' });
    expect(trancher(MIDDENHEIM, POUR_CONTRE, champion, { sinon: 'contre', seigneurPresent: true })).toEqual({ issue: 'contre', par: 'sinon' });
  });
  it('Bögenhafen : les huit sièges des marchands font la majorité des quinze ; le Premier magistrat ne vote pas', () => {
    const issues: IssueProposee[] = [{ id: 'foire', themes: { commerce: 1 } }, { id: 'temple', themes: { foi: 1 } }];
    const positions = positionsDesSieges(BOGENHAFEN, issues);
    expect(positions).toMatchObject({ marchands: 'foire', sigmar: 'temple', artisans: undefined });
    expect(voixParIssue(BOGENHAFEN, issues, positions)).toEqual({ foire: 13, temple: 1 });
    expect(trancher(BOGENHAFEN, issues, { marchands: 'foire', guildes: 'temple', artisans: 'temple', sigmar: 'temple', magistrat: 'temple' }, { sinon: 'temple', seigneurPresent: false }))
      .toEqual({ issue: 'foire', par: 'majorite' });
  });
  it('Kemperbad : sept des treize l’emportent', () => {
    expect(trancher(KEMPERBAD, POUR_CONTRE, { guildes: 'pour', familles: 'contre' }, { sinon: 'contre', seigneurPresent: false })).toEqual({ issue: 'pour', par: 'majorite' });
  });
  it('Ubersreik : la représentante de l’Empereur arrête une issue votée, ou la laisse passer', () => {
    const votes = { maler: 'pour', guildes: 'pour' };
    expect(trancher(UBERSREIK, POUR_CONTRE, votes, { sinon: 'contre', seigneurPresent: false })).toEqual({ issue: 'pour', par: 'majorite' });
    expect(trancher(UBERSREIK, POUR_CONTRE, { ...votes, nacht: 'contre' }, { sinon: 'contre', seigneurPresent: false })).toEqual({ issue: 'contre', par: 'sinon' });
  });
  it('Ubersreik : elle ne s’oppose qu’à ce qui dessert ce qu’elle défend, et l’issue sans décision n’y échappe pas', () => {
    const g = lire({ ...UBERSREIK, sieges: UBERSREIK.sieges.map((s) => (s.id === 'nacht' ? { ...s, penchants: { ordre: 2, defense: 1 } } : s)) });
    const issues: IssueProposee[] = [{ id: 'fete', themes: { commerce: 1 } }, { id: 'licencier', themes: { ordre: -2 } }, { id: 'hausser', themes: { ordre: 1 } }];
    const vote = (issue: string, sinon: string) => trancher(g, issues, { maler: issue, guildes: issue }, { seigneurPresent: false, sinon });
    expect(vote('fete', 'licencier')).toEqual({ issue: 'fete', par: 'majorite' });
    expect(vote('licencier', 'fete')).toEqual({ issue: 'fete', par: 'sinon' });
    expect(vote('licencier', 'licencier')).toEqual({ issue: 'hausser', par: 'veto' });
  });
  it('la majorité se compte sur les seuls présents', () => {
    expect(trancher(DIESDORF, POUR_CONTRE, { kurtz: 'pour', pielstock: 'contre' }, { sinon: 'contre', seigneurPresent: false, presents: new Set(['kurtz']) })).toEqual({ issue: 'pour', par: 'majorite' });
  });
});

describe('les positions', () => {
  const issues: IssueProposee[] = [{ id: 'baisser', themes: { humbles: 1, impot: -1 } }, { id: 'hausser', themes: { humbles: -1, impot: 1 } }];
  it('suivent les penchants, et restent indécises à égalité', () => {
    expect(issuePreferee({ humbles: 2 }, issues)).toBe('baisser');
    expect(issuePreferee({ impot: 1 }, issues)).toBe('hausser');
    expect(issuePreferee({ foi: 2 }, issues)).toBeUndefined();
  });
  it('cèdent à ce qui a été dit, même à une indécision', () => {
    expect(positionsDesSieges(DIESDORF, issues, { kurtz: 'hausser', pielstock: undefined })).toMatchObject({ kurtz: 'hausser', pielstock: undefined });
  });
});

describe('recettesDuJour', () => {
  it('dix pistoles par an et par habitant imposé, au niveau de l’impôt (EDOC 05 l.240)', () => {
    const lever = (impot: 'bas' | 'ordinaire' | 'haut') => recettesDuJour(1000, { pistoles: 10, imposes: 40, joursParAn: 400, impot });
    expect([lever('bas'), lever('ordinaire'), lever('haut')]).toEqual([90, 120, 150]);
  });
});

describe('gouvernementSchema', () => {
  it('refuse un seuil hors d’atteinte, un conseil sans voix et un départage qui vote', () => {
    const sieges = [{ id: 'a', label: 'A' }];
    expect(gouvernementSchema.safeParse({ label: 'X', habitants: 1000, sieges, seigneur: { label: 'S', seuil: 2 } }).success).toBe(false);
    expect(gouvernementSchema.safeParse({ label: 'X', habitants: 1000, sieges: [] }).success).toBe(false);
    expect(gouvernementSchema.safeParse({ label: 'X', habitants: 1000, sieges, departage: { id: 'a' } }).success).toBe(false);
  });
});
