/**
 * Les formes de Flow réservées à un Sort, jouées par `runCombatFlow` sur des Flows de fixture : `repeter`, l'opposition à
 * `drDeLAttaquant` et à `drCible`, le choix `par: 'cible'`. #6231 ; LDB 49 l.72 ; LDB 12 l.160-174 ; PDTC 27 l.303 ; ADE II 13 l.52
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { idsDeTest } from '../../engine/idsDeTest.testkit';
import { catalogueDuBanc, catalogueDuJeu5e, ouvrirLeBanc, SANS_DEROUTE, type Banc } from '../banc.testkit';
import { imposerLesD100 } from '../battleRng.testkit';
import { jouerLesClotures } from '../effets/suites';
import { runCombatFlow } from './triggeredTest';
import './registre';
import { createHero } from '../../engine/character';
import { testScene } from '../../scenes/scene.testkit';
import { blessuresDeBase } from '../../engine/combattantDeTest.testkit';
import { drFixe } from '../../engine/tests.testkit';
import { stacks } from '../../engine/pionsDEtat';
import { setCadence } from '../../engine/cadence';
import { chargerLaSave, snapshotSave } from '../persistance/save';
import { initialNet } from '../etat';
import { intentAllowedFor } from '../netOwnership';
import { parserSousCatalogue } from '../../data/schemas/catalogue/references';
import { effetsDeSortSchema } from '../../data/schemas/grammaire/sort';
import type { Flow } from '../../data/schemas/defs-scenes/effets';
import type { Combatant } from '../../engine/types';
import type { CascadeStep } from '../pendings/cascade';
import { poserLesBlessures } from '../../engine/characteristics';

let banc: Banc;
const get = () => banc.getState();
const ouvrir = (catalogue = catalogueDuBanc(SANS_DEROUTE)) => { banc = ouvrirLeBanc({ catalogue }); };
beforeEach(() => ouvrir());
afterEach(() => { vi.restoreAllMocks(); });

function table(): { lanceur: Combatant; heros: Combatant; ennemi: Combatant } {
  const [W, H] = [3, 4].map((seed) => createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: seed === 3 ? 'W' : 'H', seed }, get().catalogue));
  banc.setState({ party: [W, H] });
  get().lancerLaScene(testScene());
  get().lancerLeCombat('enc-mutants');
  get().fenetreValider('debutDuRound');
  banc.abandonner();
  const b = get().battle!;
  const [lanceur, heros] = ['W', 'H'].map((l) => b.combatants.find((c) => c.label === l)!);
  const [ennemi, ...autres] = b.combatants.filter((c) => c.camp === 'ennemis');
  autres.forEach((e) => { e.dead = true; });
  for (const c of [lanceur, heros, ennemi]) {
    c.talents = [];
    c.characteristics['force-mentale'] = 40;
    poserLesBlessures(c, blessuresDeBase(200, 200, c));
  }
  banc.setState({ battle: { ...b }, pendingCascade: null, pendingLogQueue: [] });
  return { lanceur, heros, ennemi };
}

const feuille = (...ops: object[]) => ({ kind: 'effet', effet: { type: 'ops', on: 'target', ops } });
const etat = (id: string, value: unknown = 1) => feuille({ op: 'condition', id: { id }, value });
/** Joue sur `cible` le Flow que le schéma d'un Sort a lu, au DR d'Incantation `dr`. */
function jouer(caster: Combatant, target: Combatant, flow: object, dr = 2): void {
  const lu = parserSousCatalogue(effetsDeSortSchema, flow, get().catalogue);
  expect(lu.error?.issues).toBeUndefined();
  runCombatFlow({ get, set: banc.setState, target, caster, label: 'Sort de fixture', opsCtx: { source: { kind: 'sort', id: get().catalogue['spells.json'][0].id }, drDIncantation: drFixe(dr) } }, lu.data as Flow);
}
const relu = (c: Combatant): Combatant => get().battle!.combatants.find((x) => x.id === c.id)!;
const pions = (c: Combatant, id: string) => stacks(relu(c), id, get().catalogue);
const courante = (): CascadeStep => { const p = get().pendingCascade!; return p.participants[p.cursor]; };
const reprendre = () => banc.setState(chargerLaSave(JSON.parse(JSON.stringify(snapshotSave(get(), 'x')))).etat);
function repondre(cle: string): void {
  get().jetRegler('cascade', 'choix', cle, courante().id);
  get().jetValider('cascade');
}
const chute = (valeur: number) => { get().jetImposerLeResultat('cascadeTirage', valeur, courante().id); get().jetValider('cascade'); };
const ouiNon = (oui: object, non: object) => [{ id: 'oui', label: 'Oui', flow: oui }, { id: 'non', label: 'Non', flow: non }];
const repeter = (fois: unknown, faire: object) => ({ kind: 'repeter', fois, faire });
const DR = { dr: 'incantation' };

describe('`repeter` : le corps se rejoue sur la même cible', () => {
  it.each([[-1, 0], [0, 0], [1, 1], [3, 3], [25, 20]])('au DR d’Incantation %i, %i passages', (dr, passages) => {
    const { lanceur, ennemi } = table();
    jouer(lanceur, ennemi, repeter(DR, etat('sonne')), dr);
    expect(pions(ennemi, 'sonne')).toBe(passages);
  });

  it('la suite du Flow attend le dernier passage ; sauvegardée au deuxième, elle reprend', () => {
    const { lanceur, ennemi } = table();
    jouer(lanceur, ennemi, { kind: 'sequence', etapes: [
      repeter(DR, { kind: 'choix', invite: 'Encore', options: ouiNon(etat('sonne'), etat('extenue')) }), etat('assourdi'),
    ] }, 3);
    expect(courante().label).toBe('Encore (1 sur 3)');
    repondre('oui');
    expect(courante().label).toBe('Encore (2 sur 3)');
    reprendre();
    repondre('non');
    expect([courante().label, pions(ennemi, 'assourdi')]).toEqual(['Encore (3 sur 3)', 0]);
    repondre('oui');
    expect(['sonne', 'extenue', 'assourdi'].map((e) => pions(ennemi, e))).toEqual([2, 1, 1]);
  });

  it('chaque passage tire ses propres valeurs liées', () => {
    const { lanceur, ennemi } = table();
    jouer(lanceur, ennemi, repeter(2, { kind: 'sequence', etapes: [
      etat('sonne', { tire: 'n', de: { dice: { n: 1, sides: 10 } } }), etat('extenue', { tire: 'n' }),
    ] }));
    chute(3);
    expect(courante().kind).toBe('valeurLieeDe');
    chute(5);
    expect([pions(ennemi, 'sonne'), pions(ennemi, 'extenue')]).toEqual([8, 8]);
    expect(get().pendingCascade?.participants.some((s) => !s.committed) ?? false).toBe(false);
  });

  it('`fois` lit les Blessures que le même Flow vient d’infliger', () => {
    const { lanceur, ennemi } = table();
    jouer(lanceur, ennemi, { kind: 'sequence', etapes: [feuille({ op: 'wounds', amount: 3 }), repeter({ woundsDealt: true }, etat('sonne'))] });
    expect(200 - relu(ennemi).wounds.current).toBe(3);
    expect(pions(ennemi, 'sonne')).toBe(3);
  });

  it('dans la branche d’un Test, le corps se rejoue aussi', () => {
    const { lanceur, ennemi } = table();
    imposerLesD100(99);
    jouer(lanceur, ennemi, { kind: 'test', test: { characteristic: 'force-mentale' }, reussite: etat('extenue'), echec: repeter(2, etat('sonne')) });
    expect([pions(ennemi, 'extenue'), pions(ennemi, 'sonne')]).toEqual([0, 2]);
  });
});

const oppose = (plus: object) => ({
  kind: 'test', test: { characteristic: 'force-mentale', stake: { authored: 'La cible résiste.' }, opposed: { attacker: 'force-mentale', ...plus } }, reussite: etat('extenue'), echec: etat('sonne'),
});
const gele = () => courante().meta!.opposed!;
/** Joue la fenêtre du lanceur, qui jette `de` avant celui qui lui résiste. LDB 12 l.160 */
function jeterLeLanceur(de: number, lanceur: Combatant, ...ensuite: number[]): void {
  expect(courante()).toMatchObject({ kind: 'adverseDuTestOppose', actorId: lanceur.id, result: null });
  imposerLesD100(de, ...ensuite);
  get().jetLancer('cascade', courante().id);
  get().jetValider('cascade');
}

describe('`opposed.drDeLAttaquant` : les DR que l’attaquant ajoute au sien', () => {
  it.each([['4e', () => catalogueDuBanc(SANS_DEROUTE)], ['5e', catalogueDuJeu5e]] as const)('au cœur %s, le DR d’Incantation s’ajoute au jet figé de l’attaquant', (_, catalogue) => {
    const jetDeLAttaquant = (plus: object) => {
      ouvrir(catalogue());
      const { lanceur, heros } = table();
      jouer(lanceur, heros, oppose(plus), 3);
      jeterLeLanceur(31, lanceur);
      return gele().aT;
    };
    const [nu, accru] = [jetDeLAttaquant({}), jetDeLAttaquant({ drDeLAttaquant: DR })];
    expect(accru.roll).toBe(nu.roll);
    expect(accru.sl - nu.sl).toBe(3);
  });
});

/** Joue le Round ouvert : le jet du défenseur, puis celui du `lanceur` au Round suivant. */
function round(defenseur: number, suivant?: { de: number; lanceur: Combatant }): void {
  imposerLesD100(defenseur);
  get().jetLancer('cascade', courante().id);
  get().jetValider('cascade');
  if (suivant) jeterLeLanceur(suivant.de, suivant.lanceur);
}
const cumuls = () => gele().etendu!.cumuls;
const enAttente = () => get().pendingCascade?.participants.some((s) => !s.committed) ?? false;

describe('`opposed.drCible` : l’opposition se rejoue jusqu’au but', () => {
  function ouvrirLOpposition(attaquant: number, drCible = 4) {
    const t = table();
    jouer(t.lanceur, t.heros, oppose({ drCible }));
    jeterLeLanceur(attaquant, t.lanceur);
    return t;
  }

  it('l’écart s’ajoute au vainqueur, se retranche à l’autre sans passer sous 0, et le camp au but clôt', () => {
    const { lanceur, heros } = ouvrirLOpposition(41);
    expect(courante().label).toContain('4 DR à atteindre');
    round(21, { de: 11, lanceur });
    expect([cumuls(), pions(heros, 'sonne'), pions(heros, 'extenue')]).toEqual([{ attaquant: 0, defenseur: 2 }, 0, 0]);
    reprendre();
    round(41, { de: 21, lanceur });
    expect(cumuls()).toEqual({ attaquant: 3, defenseur: 0 });
    round(41);
    expect([enAttente(), pions(heros, 'sonne'), pions(heros, 'extenue')]).toEqual([false, 1, 0]);
  });

  it('le défenseur au but joue la branche `reussite`', () => {
    const { heros } = ouvrirLOpposition(41, 2);
    round(21);
    expect([enAttente(), pions(heros, 'sonne'), pions(heros, 'extenue')]).toEqual([false, 0, 1]);
  });

  it('au cœur 5e aussi, le but reste à atteindre quand un camp retombe à 0 (PDTC 27 l.303)', () => {
    ouvrir(catalogueDuJeu5e());
    const { heros } = ouvrirLOpposition(41, 6);
    round(21);
    expect([enAttente(), pions(heros, 'sonne'), pions(heros, 'extenue')]).toEqual([true, 0, 0]);
  });

  it('l’attaquant sorti du jeu entre deux Rounds : la conséquence se perd, le Flow continue', () => {
    const t = table();
    jouer(t.lanceur, t.heros, { kind: 'sequence', etapes: [oppose({ drCible: 4 }), etat('assourdi')] });
    jeterLeLanceur(41, t.lanceur);
    relu(t.lanceur).dead = true;
    round(21);
    expect([enAttente(), pions(t.heros, 'sonne'), pions(t.heros, 'extenue'), pions(t.heros, 'assourdi')]).toEqual([false, 0, 0, 1]);
  });

  it('ce qui suit le Flow attend les deux jets du Test, celui du lanceur puis celui de la cible', () => {
    const { lanceur, heros } = table();
    const suite = [oppose({}), etat('assourdi')].map((flow) => ({ verbe: 'reprendreFlowDeCombat', cibleId: heros.id, label: 'Sort de fixture', ctx: { gele: { auteurId: lanceur.id }, casterId: lanceur.id }, flow }));
    jouerLesClotures(get, banc.setState, suite as never);
    jeterLeLanceur(41, lanceur);
    expect([courante().kind, pions(heros, 'assourdi')]).toEqual(['testDeclenche', 0]);
    round(21);
    expect([enAttente(), pions(heros, 'extenue'), pions(heros, 'assourdi')]).toEqual([false, 1, 1]);
  });

  it('une cible qu’aucun siège ne tient joue ses Rounds d’elle-même', () => {
    const { lanceur, ennemi } = table();
    jouer(lanceur, ennemi, oppose({ drCible: 4 }));
    jeterLeLanceur(41, lanceur, 21);
    jeterLeLanceur(41, lanceur, 21);
    expect([enAttente(), pions(ennemi, 'extenue'), pions(ennemi, 'sonne')]).toEqual([false, 1, 0]);
  });
});

const CHOIX = {
  kind: 'choix', par: 'cible', invite: 'Résister', options: ouiNon({ kind: 'test', test: { characteristic: 'force-mentale' }, reussite: etat('extenue'), echec: etat('assourdi') }, etat('sonne')),
};

describe('`choix.par: cible` : la cible du Sort répond', () => {
  it('au siège qui tient la cible, le lanceur restant l’auteur de la branche', () => {
    const { lanceur, heros } = table();
    banc.setState({ net: { ...initialNet(), mode: 'hote', mySeat: 0, ownership: { [lanceur.id]: 0, [heros.id]: 1 }, slots: [0, 1, 0, 0] } });
    jouer(lanceur, heros, { ...CHOIX, options: ouiNon(oppose({}), etat('sonne')) });
    const args = ['cascade', 'choix', 'oui', courante().id];
    expect(courante()).toMatchObject({ kind: 'choixDeclenche', actorId: heros.id });
    expect([0, 1].map((siege) => intentAllowedFor(get(), siege, 'jetRegler', args))).toEqual([false, true]);
    banc.setState({ net: { ...get().net, mySeat: 1 } });
    repondre('oui');
    banc.setState({ net: { ...get().net, mySeat: 0 } });
    jeterLeLanceur(50, lanceur);
    expect(courante()).toMatchObject({ kind: 'testDeclenche', actorId: heros.id });
    expect(gele().attackerId).toBe(lanceur.id);
  });

  it.each([['allié', 'non'], ['adverse', 'oui']] as const)('la réponse présélectionnée face à un lanceur %s est « %s »', (camp, cle) => {
    const { lanceur, heros, ennemi } = table();
    jouer(camp === 'allié' ? lanceur : ennemi, heros, CHOIX);
    expect(courante().defaultChoice).toBe(cle);
  });

  it('une cible adverse sans siège résiste, une cible alliée sans siège se laisse faire', () => {
    const { lanceur, heros, ennemi } = table();
    imposerLesD100(99);
    jouer(lanceur, ennemi, CHOIX);
    expect([pions(ennemi, 'assourdi'), pions(ennemi, 'sonne')]).toEqual([1, 0]);
    setCadence('auto');
    jouer(lanceur, heros, CHOIX);
    expect([pions(heros, 'assourdi'), pions(heros, 'sonne')]).toEqual([0, 1]);
  });
});

describe('ce que le schéma d’un Sort refuse', () => {
  const lire = (flow: object) => parserSousCatalogue(effetsDeSortSchema, flow, get().catalogue).success;
  it.each([
    ['un dé dans `fois`', repeter({ dice: { n: 1, sides: 10 } }, etat('sonne'))],
    ['plus de 20 passages', repeter(21, etat('sonne'))],
    ['aucun passage', repeter(0, etat('sonne'))],
    ['un but sous 1', oppose({ drCible: 0 })],
    ['un coût payé par la cible', { ...CHOIX, options: [{ ...CHOIX.options[0], cout: { en: 'fortune', points: 1 } }, CHOIX.options[1]] }],
    ['une perte parmi les objets magiques au tirage qui ne les lit pas', feuille({ op: 'objetPerdu', tirage: 'plusLourds', encGarde: 1, magiques: true })],
  ])('%s', (_, flow) => { expect(lire(flow)).toBe(false); });

  it('20 passages, un but de 1 et une perte au hasard parmi les objets magiques se lisent', () => {
    expect([repeter(20, etat('sonne')), oppose({ drCible: 1 }), feuille({ op: 'objetPerdu', tirage: 'auHasard', magiques: true })].map(lire)).toEqual([true, true, true]);
  });
});
