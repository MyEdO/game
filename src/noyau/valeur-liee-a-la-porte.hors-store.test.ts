/**
 * #5488 — LES VALEURS LIÉES D'UN FLOW PASSENT PAR LA PORTE DES DÉS DE MONDE. Chaque terme `{dice}` d'une définition
 * `{tire, de}` est un dé de monde (`valeurLieeDe`), appendu à la séquence en vol, posable sous « Dés fixés » ; le Flow se
 * joue lié à la chute du dernier dé de sa grappe, et la suite de l'appelant attend derrière. Une définition sans dé
 * se lie sans étape. MDG 79 l.164-166
 *
 * Même cas que le dé d'une op du MONDE (`operationsDuMondeDe`), dont le dé fait aussi attendre la suite (S2).
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { cloturer } from './effets/suites';
import { MAIN_RENDUE } from './effets/marche';
import { runFlow } from './effets/effets';
import { WORLD_STEP_OWNER, type CascadeStep } from './pendings/cascade';
import { partyMoneyTotal } from './bourseFlow';
import { verserEnBourse } from './bourse.testkit';
import { toBrass } from '../engine/money';
import { faitsDe } from '../engine/faits';
import { cleDeDe } from '../engine/faitsDOp';
import { canFixDie } from './netOwnership';
import { modalOwnerOf } from './modalArbiter';
import { chargerLaSave, snapshotSave } from './persistance/save';
import { cleDeFixture } from './noyau.testkit';
import { t } from '../i18n';
import type { Flow } from '../engine/flowCore';

let banc: Banc;
const get = () => banc.getState();
const set: Banc['setState'] = (e) => banc.setState(e);

const BOURSE = 20 * 240;
function ouvrir(desFixes = false): void {
  banc = ouvrirLeBanc({ desFixes });
  set({ party: tousLesHerosDeScenario(idsDeTest).slice(0, 2), battle: null, pendingCascade: null, suspendedCascades: [], journal: [], flags: {} });
  verserEnBourse(get, set, get().party[0].id, { gold: 20, silver: 0, brass: 0 });
}
beforeEach(() => ouvrir());

const enSous = () => toBrass(partyMoneyTotal(get));
const mouvements = () => faitsDe(get().journal).flatMap((f) => (f.genre === 'argent' ? [f.valeur] : []));
const somme = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

/** Une feuille d'op `money` sur la bourse du groupe, au montant `brass`. */
const bourse = (brass: unknown): Flow => ({ kind: 'effet', effet: { type: 'ops', on: 'groupe', ops: [{ op: 'money', montant: { brass }, groupe: true }] } } as never);
const sequence = (...etapes: Flow[]): Flow => ({ kind: 'sequence', etapes });
const debit = (f: unknown) => ({ times: { of: f, facteur: -1 } });
const dice = (n: number, sides: number) => ({ dice: { n, sides } });

/** L'étape au curseur de la séquence en vol. */
const courante = (): CascadeStep => { const p = get().pendingCascade!; return p.participants[p.cursor]; };
/** Pose `valeur` sur le dé au curseur, puis le valide. */
const pose = (valeur: number): CascadeStep => {
  const st = courante();
  get().jetImposerLeResultat('cascadeTirage', valeur, st.id);
  get().jetValider('cascade');
  return st;
};

/** La rançon : 2d10 CO débitées, puis recréditées par sa relecture. */
const rancon = () => sequence(bourse(debit({ tire: 'r', de: { times: { of: dice(2, 10), facteur: 240 } } })), bourse({ tire: 'r' }));

describe('T1 — le dé d’une définition s’ouvre à la porte, le Flow attend sa chute', () => {
  it('rend la main sur une étape `valeurLieeDe` 2d10 du monde ; posé à 7 : −1680 puis +1680', () => {
    expect(runFlow(get, set, rancon())).toBe(MAIN_RENDUE);
    const st = courante();
    expect([st.kind, st.de?.spec, st.worldOwner, st.actorId]).toEqual(['valeurLieeDe', { n: 2, sides: 10 }, true, undefined]);
    expect(enSous(), 'rien du Flow ne s’applique avant le dé').toBe(BOURSE);
    pose(7);
    const m = mouvements();
    expect(somme(m.filter((v) => v < 0))).toBe(-7 * 240);
    expect(somme(m.filter((v) => v > 0)), 'la relecture vaut la MÊME valeur').toBe(7 * 240);
    expect(enSous()).toBe(BOURSE);
  });
});

describe('T2 — une définition sans dé se lie sans étape (la forme vient de la requête)', () => {
  it('constante : aucune étape, le Flow joue aussitôt', () => {
    expect(runFlow(get, set, sequence(bourse(debit({ tire: 'd', de: 480 }))))).toBeUndefined();
    expect(get().pendingCascade).toBeNull();
    expect(enSous()).toBe(BOURSE - 480);
  });
});

describe('T3 — une grappe : un dé par terme, la valeur relue sur les étapes sœurs', () => {
  it('a = 1d10 + 1d6, b = 1d4 : trois étapes de la même grappe, chaque valeur sur ses dés posés', () => {
    const flow = sequence(
      bourse(debit({ tire: 'a', de: { sum: [dice(1, 10), dice(1, 6)] } })),
      bourse(debit({ tire: 'b', de: dice(1, 4) })),
    );
    runFlow(get, set, flow);
    const etapes = [pose(3), pose(5), pose(2)];
    expect(etapes.map((e) => e.meta?.opsDeCle)).toEqual([cleDeDe(0, 'a'), cleDeDe(1, 'a'), cleDeDe(0, 'b')]);
    expect(etapes.slice(1).map((e) => e.meta?.opsDeGroupe), 'la grappe a pour identité sa première étape').toEqual([etapes[0].id, etapes[0].id]);
    expect(mouvements()).toEqual([-(3 + 5), -2]);
  });
});

describe('T4 — sauvegardée pendant que le dé attend, la partie reprend le Flow lié', () => {
  it('chargée puis posée à 4 : −960 puis +960', () => {
    runFlow(get, set, rancon());
    set(chargerLaSave(JSON.parse(JSON.stringify(snapshotSave(get(), 'x')))).etat);
    expect(courante().kind).toBe('valeurLieeDe');
    pose(4);
    expect(mouvements()).toContain(-4 * 240);
    expect(enSous()).toBe(BOURSE);
  });
});

describe('T5 — la suite de l’appelant se joue après la conséquence du dé', () => {
  it('la clôture témoin lit la bourse débitée', () => {
    const temoin = { kind: 'si', condition: { kind: 'money', atLeast: { brass: BOURSE } }, alors: sequence(), sinon: { kind: 'effet', effet: { type: 'setFlag', flag: 'apresLeDebit', value: true } } } as never;
    cloturer(get, set, runFlow(get, set, sequence(bourse(debit({ tire: 'r', de: dice(1, 10) })))), [{ verbe: 'reprendreFlow', flow: temoin }]);
    expect(get().flags.apresLeDebit, 'la suite attend le dé').toBeUndefined();
    pose(6);
    expect(enSous()).toBe(BOURSE - 6);
    expect(get().flags.apresLeDebit).toBe(true);
  });
});

describe('T6 — le dé appartient au monde', () => {
  it('l’arbitre route au monde ; le siège qui tient le monde le pose, un invité non', () => {
    ouvrir(true);
    runFlow(get, set, rancon());
    expect(modalOwnerOf(get() as never)).toBe(WORLD_STEP_OWNER);
    expect(canFixDie(get(), WORLD_STEP_OWNER)).toBe(true);
    set({ net: { ...get().net, mode: 'invite', mySeat: 1 } });
    expect(canFixDie(get(), WORLD_STEP_OWNER)).toBe(false);
  });
});

describe('T7 — l’étape porte le libellé du Flow', () => {
  it('« Rançon — valeur tirée »', () => {
    runFlow(get, set, rancon(), 'Rançon');
    expect(courante().label).toBe(t('eff.valeurLiee.de', { label: 'Rançon' }));
  });
});

describe('S2 — le dé d’une op du MONDE fait attendre la suite du Flow', () => {
  it('[tirageDeDivinite, +240] : la bourse attend le dé, +240 ensuite', () => {
    const tirage: Flow = { kind: 'effet', effet: { type: 'ops', on: 'groupe', ops: [{ op: 'tirageDeDivinite', dieux: [cleDeFixture('dieu-a'), cleDeFixture('dieu-b')], ops: [] }] } } as never;
    expect(runFlow(get, set, sequence(tirage, bourse(240)))).toBe(MAIN_RENDUE);
    expect(courante().kind).toBe('operationsDuMondeDe');
    expect(enSous(), 'le crédit attend le dé').toBe(BOURSE);
    pose(1);
    expect(enSous()).toBe(BOURSE + 240);
  });
});
