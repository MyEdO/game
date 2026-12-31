/**
 * Un nœud `choix` qui coûte de la Chance ou de l'Avantage : ce que le OUI débite, ce qui le ferme, la décision d'office, et
 * la dispense d'un Test contre un Point de Chance. Fixtures déclarées au seam des datasets. #7491 ; LDB 17 ; LDB 14 l.217
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { poserLeDataset } from '../../data/datasetDeTest.testkit';
import type { CoutDuChoix } from '../../data/schemas/grammaire/mecanique/valeursDOp';
import type { Flow } from '../../data/schemas/defs-scenes/effets';
import { blessuresDeBase } from '../../engine/combattantDeTest.testkit';
import { effectiveChar, poserLesBlessures } from '../../engine/characteristics';
import { elanDe, poserLElan } from '../../engine/elan';
import { idsDeTest } from '../../engine/idsDeTest.testkit';
import { applyOps } from '../../engine/ops';
import { traitsPortes } from '../../engine/talentEffects';
import type { Combatant } from '../../engine/types';
import { projeter } from '../../hote/projection';
import { testScene } from '../../scenes/scene.testkit';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc } from '../banc.testkit';
import { lesDesA } from '../battleRng.testkit';
import { heroFaceAUnEnnemi, reluDans } from '../combatDeTest.testkit';
import { jouerLaManoeuvre } from './passive';
import { humanizeRefus } from '../codex/refus';
import { humanizeFlow } from '../codex/mots/flux';
import { issuesDeLaManoeuvre } from '../monde/aiSpellValue';
import { setCadence } from '../../engine/cadence';
import { PASSE } from '../laissezPasser.testkit';

const SOURCE = { book: 'livre-de-base', page: 0 };
const MARQUE = 'don-invoque-de-test';
const ops = (...liste: object[]) => ({ kind: 'effet', effet: { type: 'ops', on: 'target', ops: liste } });
const etat = (id: string) => ops({ op: 'condition', id: { id } });
const choix = (cout: CoutDuChoix, oui: object, non: object) => ({ kind: 'choix', invite: 'Sans Test', options: [{ id: 'oui', label: 'Oui', cout, flow: oui }, { id: 'non', label: 'Non', flow: non }] });
const TEST = { kind: 'test', test: { characteristic: 'force-mentale' }, reussite: etat('empoisonne'), echec: etat('assourdi') };
const FORCE = ops({ op: 'charMod', characteristic: 'force', mod: 20, durationRounds: 3 });
const UNE_CHANCE = { en: 'fortune', points: 1 } as const;
const don = (id: string, flow: object, plus: object = {}) => ({
  id, type: 'maneuvers', label: id, kind: 'technique', activation: 'free', coutEnAvantage: 0, ciblage: 'soi',
  effects: [{ trigger: 'onHit', on: 'soi', flow }], rendu: null, source: SOURCE, ...plus,
});
const marque = (id: string) => don(id, { kind: 'sequence', etapes: [
  ops({ op: 'grantTrait', trait: { id: MARQUE }, durationRounds: 1 }), choix(UNE_CHANCE, etat('empoisonne'), TEST),
] }, { ouverte: { kind: 'not', of: { kind: 'has', who: 'caster', what: 'trait', ref: { id: MARQUE } } } });
const DONS = {
  khaine: marque('premier-don-de-test'),
  autre: marque('second-don-de-test'),
  double: don('don-a-deux-de-test', choix({ en: 'fortune', points: 2 }, etat('empoisonne'), TEST)),
  meilleur: don('don-qui-le-vaut-de-test', choix(UNE_CHANCE, FORCE, { ...TEST, reussite: FORCE })),
  pire: don('don-qui-ne-le-vaut-pas-de-test', choix(UNE_CHANCE, etat('empoisonne'), { ...TEST, reussite: FORCE, echec: etat('assourdi') })),
  avantage: don('don-a-avantage-de-test', choix({ en: 'avantage', points: 2 }, ops({ op: 'grantTrait', trait: { id: MARQUE }, durationRounds: 1 }), etat('assourdi'))),
};
poserLeDataset('maneuvers', (livre) => [...livre, ...Object.values(DONS)] as never);
poserLeDataset('traits', (livre) => [...livre, { id: MARQUE, type: 'traits', label: 'Don invoqué', source: SOURCE },
  ...Object.values(DONS).map((m) => ({ id: `trait-${m.id}`, type: 'traits', label: m.id, grantsManeuvers: [{ id: m.id }], source: SOURCE }))] as never);

let banc: Banc;
let H: Combatant;
let E: Combatant;
const g = () => banc.getState();
beforeEach(() => {
  banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE) });
  ({ H, E } = heroFaceAUnEnnemi(banc, testScene()));
  for (const c of [H, E]) {
    c.traits = Object.values(DONS).map((m) => ({ id: `trait-${m.id}` }));
    c.talents = [];
    poserLesBlessures(c, blessuresDeBase(100, 100, c));
    c.fortune = 2;
    poserLElan(c, 0);
  }
  banc.setState({ battle: { ...g().battle! } });
});

const etats = (c: Combatant): string[] => reluDans(g, c).conditions.map((x) => x.id);
const invoque = (c: Combatant): boolean => traitsPortes(reluDans(g, c), g().catalogue).some((x) => x.id === MARQUE);
const etape = () => g().pendingCascade!.participants[g().pendingCascade!.cursor]!;
const forceEnPlus = (c: Combatant): number => effectiveChar(reluDans(g, c), 'force', g().catalogue) - reluDans(g, c).characteristics.force;
const genres = () => (g().pendingCascade?.participants ?? []).map((s) => s.kind);
const refusDuOui = () => { const r = etape().options!.find((o) => o.key === 'oui')!.refus; return r && humanizeRefus(r, g().catalogue); };
function choisir(cle: 'oui' | 'non'): void {
  g().jetRegler('cascade', 'choix', cle, etape().id);
  g().jetValider('cascade');
}
const interdireLaChance = (c: Combatant) => applyOps(c, [{ op: 'chanceInterdite' }] as never, { auteurId: null, idNeuf: idsDeTest, label: 'x' });
const surSoi = () => (projeter(g(), 0, 0, { autres: 0, offres: 100, cibles: 0, gestes: 0, entites: 0 }).combat?.offres?.liste
  .find((o) => o.id === 'manoeuvre-sur-soi-gratuite')?.candidats ?? []).map((k) => [k.nom, k.refus ? 'fermée' : 'ouverte']);

describe('la dispense d’un Test contre un Point de Chance', () => {
  it('payée, elle joue la réussite sans jet, prend un Point et le journal le dit ; l’autre figure se ferme', () => {
    expect(surSoi().slice(0, 2)).toEqual([[DONS.khaine.id, 'ouverte'], [DONS.autre.id, 'ouverte']]);
    g().manoeuvrerSurSoi(DONS.khaine.id);
    expect([genres(), etape().options!.map((o) => String(o.label)), refusDuOui()]).toEqual([['choixDeclenche'], ['Oui (1 Chance)', expect.any(String)], undefined]);
    choisir('oui');
    expect([genres(), etats(H), reluDans(g, H).fortune]).toEqual([[], ['empoisonne'], 1]);
    expect(g().battle!.log.flatMap(({ entree: e }) => (e.sorte === 'fait' && e.fait.genre === 'reserve' ? [[e.fait.champ, e.fait.valeur]] : []))).toEqual([['fortune', -1]]);
    expect(surSoi().find(([nom]) => nom === DONS.autre.id)).toEqual([DONS.autre.id, 'fermée']);
  });

  it('refusée, le Test se jette et la Chance reste', () => {
    g().manoeuvrerSurSoi(DONS.khaine.id);
    choisir('non');
    expect([etape().kind, reluDans(g, H).fortune]).toEqual(['testDeclenche', 2]);
  });

  it.each([
    ['à sec', () => { H.fortune = 0; }, 'Plus de Point de Chance.', 0],
    ['interdite', () => interdireLaChance(H), 'Aucun Point de Chance à ce Test.', 2],
  ])('Chance %s : l’option est fermée et le dit, et le Test reste seul', (_nom, poser, raison, reste) => {
    poser();
    g().manoeuvrerSurSoi(DONS.khaine.id);
    expect(refusDuOui()).toBe(raison);
    choisir('oui');
    expect([etape().kind, etats(H), reluDans(g, H).fortune]).toEqual(['choixDeclenche', [], reste]);
    choisir('non');
    expect(etape().kind).toBe('testDeclenche');
  });

  it('elle prend tous ses Points, ou aucun', () => {
    g().manoeuvrerSurSoi(DONS.double.id);
    choisir('oui');
    expect([etats(H), reluDans(g, H).fortune]).toEqual([['empoisonne'], 0]);
    H.fortune = 1;
    donnerEncore();
    g().manoeuvrerSurSoi(DONS.double.id);
    expect(refusDuOui()).toBe('Plus de Point de Chance.');
  });

  it('reprise d’une sauvegarde, l’étape débite une fois', () => {
    g().manoeuvrerSurSoi(DONS.khaine.id);
    banc.setState({ pendingCascade: JSON.parse(JSON.stringify(g().pendingCascade)) });
    choisir('oui');
    expect([etats(H), reluDans(g, H).fortune]).toEqual([['empoisonne'], 1]);
  });

  const jouerPour = (c: Combatant, def: object) => lesDesA(5, 99, () => jouerLaManoeuvre(g, banc.setState, PASSE, c, { def: def as never, indice: 0 }, null, 0, c));
  const jouerPourE = (def: object) => jouerPour(E, def);

  it('d’office, un ennemi paie sa Chance quand le oui vaut mieux que le Test, et la garde sinon', () => {
    jouerPourE(DONS.pire);
    expect([etats(E), reluDans(g, E).fortune], 'le oui ne vaut pas mieux').toEqual([['assourdi'], 2]);
    jouerPourE(DONS.meilleur);
    expect([genres(), forceEnPlus(E), reluDans(g, E).fortune], 'le oui vaut mieux').toEqual([[], 20, 1]);
  });

  it.each([
    ['à sec', (): void => { E.fortune = 0; }, 0],
    ['interdite', (): void => { interdireLaChance(E); }, 2],
  ])('Chance %s : un ennemi joue le Test', (_nom, poser, reste) => {
    poser();
    jouerPourE(DONS.meilleur);
    expect([etats(E), forceEnPlus(E), reluDans(g, E).fortune]).toEqual([['assourdi'], 0, reste]);
  });

  it('d’office, un héros en cadence Auto joue le Test, sa Chance gardée à son joueur', () => {
    setCadence('auto');
    jouerPour(H, DONS.meilleur);
    expect([genres(), etats(H), forceEnPlus(H), reluDans(g, H).fortune]).toEqual([[], ['assourdi'], 0, 2]);
  });

  it('l’IA en attend ce qu’elle jouera : le oui qui mérite sa Chance, sinon le Test', () => {
    const etatsAttendus = (m: { effects: unknown }) => issuesDeLaManoeuvre(m as never, E, E, 5, g().catalogue).map((i) => i.ops.map(({ op }) => (op.op === 'condition' ? op.id.id : op.op)));
    expect(etatsAttendus(DONS.pire)).toEqual([['charMod'], ['assourdi']]);
    expect(etatsAttendus(DONS.meilleur)).toEqual([['charMod']]);
    expect(etatsAttendus(DONS.avantage), 'l’Avantage qu’elle a').toEqual([['grantTrait']]);
  });
});

describe('un choix à coût d’Avantage', () => {
  it('payé, il débite l’Avantage et laisse la Chance ; sous son prix, il est fermé et le dit', () => {
    poserLElan(H, 3);
    g().manoeuvrerSurSoi(DONS.avantage.id);
    choisir('oui');
    expect([invoque(H), elanDe(reluDans(g, H)), reluDans(g, H).fortune]).toEqual([true, 1, 2]);
    donnerEncore();
    g().manoeuvrerSurSoi(DONS.avantage.id);
    expect(refusDuOui()).toMatch(/Avantage/);
  });

  it('d’office, un ennemi le prend dès qu’il le paie', () => {
    const jouer = () => jouerLaManoeuvre(g, banc.setState, PASSE, E, { def: DONS.avantage as never, indice: 0 }, null, 0, E);
    jouer();
    expect([etats(E), invoque(E)]).toEqual([['assourdi'], false]);
    poserLElan(reluDans(g, E), 2);
    jouer();
    expect([etats(E), invoque(E), elanDe(reluDans(g, E))]).toEqual([['assourdi'], true, 0]);
  });
});

describe('le coût d’un choix, en toutes lettres', () => {
  it.each([[UNE_CHANCE, '1 Chance'], [{ en: 'avantage', points: '$indice' } as const, 'X Avantage']])('%j', (cout, dit) => {
    expect(humanizeFlow(choix(cout, etat('empoisonne'), etat('assourdi')) as unknown as Flow, [], g().catalogue)).toContain(`(${dit})`);
  });
});

/** Rend au héros les gratuites du tour. */
function donnerEncore(): void {
  reluDans(g, H).freeAttacksThisTurn = {};
  banc.setState({ battle: { ...g().battle! } });
}
