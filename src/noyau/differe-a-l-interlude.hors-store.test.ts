/**
 * L'effet différé à l'interlude suivant (MyEdO/game#7489) : `delayedEffect` `auProchainInterlude` attend dans
 * `pendingOrders`, se joue une fois à l'ouverture sous le héros qui a payé, et y pose l'aide d'un mercenaire. LDB 75 l.5 ;
 * LDB 23 l.5, l.228-234
 */
import { describe, expect, it } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { draineCascade } from './cascade.testkit';
import {
  BOURSE,
  MERCENAIRE,
  PRIX,
  auMercenaire,
  bourse,
  differe,
  drapeau,
  jouer,
  ops,
  participant,
  pratiquer,
  tirerSansEffet,
  faireConnaitreUnLieu,
  activiteOuverte,
  idDeLActivite,
} from './interlude.testkit';
import { applyEffects } from './effets/effets';
import { ecrireActeur } from './monde/combatants';
import { coutDeReputation } from './verdictsDInterlude/periode';
import { humanizeOp } from './codex/humanize';
import { dataLabel } from '../data/schemas/dataLabel';
import { entreeDeConsequencePerdue } from '../engine/journal';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { withBourseMoney } from '../engine/bourse';
import { fromBrass } from '../engine/money';
import { garanti } from '../lib/garanti';
import { t } from '../i18n';
import { delayedEffectSchema, type FlowDeScene } from '../data/schemas/defs-scenes/effets';
import { testOuvert } from './testDeScene.testkit';

const ACTIVITE = 'observer-une-cible';
const aide: FlowDeScene = ops({ op: 'modificateurDActivite', activites: [ACTIVITE], mod: 20, uneFois: true });
const ouvrir = (banc: Banc): void => banc.actions.ouvrirLInterlude(3);

describe('l’offre d’un mercenaire de scène', () => {
  it('le meneur paie, l’aide l’attend, et vaut une fois à l’Activité qu’il prend', () => {
    const banc = auMercenaire(differe(aide));
    banc.getState().jouerAction('mercenaire', 'engager');
    expect([bourse(banc, 'a'), bourse(banc, 'b')]).toEqual([BOURSE, BOURSE - PRIX]);
    expect(banc.getState().pendingOrders).toEqual([{ genre: 'differe', heroId: 'b', label: MERCENAIRE, flow: aide }]);

    ouvrir(banc);
    expect(banc.getState().pendingOrders).toEqual([]);
    tirerSansEffet(banc.getState);
    expect([participant(banc, 'a').modificateurs, participant(banc, 'b').modificateurs?.length]).toEqual([undefined, 1]);
    const { left } = participant(banc, 'b');
    pratiquer(banc.getState, 'b', ACTIVITE, { cible: faireConnaitreUnLieu(banc) });
    expect(testOuvert(banc.getState())).toMatchObject({ actorId: 'b', mods: [{ label: MERCENAIRE, value: 20 }] });
    expect([left - participant(banc, 'b').left, participant(banc, 'b').modificateurs]).toEqual([1, []]);
  });

  it('la dépense de Réputation tombe à moitié, à son refus comme à son débit', () => {
    const banc = auMercenaire(differe(ops({ op: 'modificateurDActivite', activites: ['reputation'], mod: 10, pctDuCout: -50, uneFois: true })));
    banc.getState().jouerAction('mercenaire', 'engager');
    ouvrir(banc);
    tirerSansEffet(banc.getState);
    const cout = (id: string) => coutDeReputation(banc.getState(), garanti(banc.getState().party.find((h) => h.id === id), id, 'héros'), 'reputation');
    expect(cout('a')).toBeGreaterThan(1);
    const moitie = Math.floor(cout('a') / 2);
    expect(cout('b')).toBe(moitie);
    banc.setState((s) => ecrireActeur(s, 'b', (h) => withBourseMoney(h, fromBrass(moitie), idsDeTest)));
    pratiquer(banc.getState, 'b', 'reputation');
    expect(activiteOuverte(banc.getState())).toMatchObject({ heroId: 'b', costBrass: moitie });
    banc.actions.jetLancer('cascade', idDeLActivite(banc.getState()));
    banc.actions.jetValider('cascade');
    expect(bourse(banc, 'b')).toBe(0);
  });
});

describe('la file à l’ouverture de l’interlude', () => {
  it('une sauvegarde relue garde l’entrée, jouée une seule fois sous son héros', () => {
    const banc = auMercenaire(differe(aide));
    jouer(banc, differe(aide), 'a');
    const relu = ouvrirLeBanc({ desFixes: false });
    chargerSurLeBanc(relu, sauverLeBanc(banc));
    expect(relu.getState().pendingOrders).toEqual([{ genre: 'differe', heroId: 'a', label: MERCENAIRE, flow: aide }]);
    ouvrir(relu);
    const auMilieu = ouvrirLeBanc({ desFixes: false });
    chargerSurLeBanc(auMilieu, sauverLeBanc(relu));
    tirerSansEffet(auMilieu.getState);
    expect([participant(auMilieu, 'a').modificateurs?.length, participant(auMilieu, 'b').modificateurs]).toEqual([1, undefined]);
  });

  it('un Test et un choix de héros se jouent jusqu’au bout, l’un après l’autre, et l’interlude arrive à ses Activités', () => {
    const test: FlowDeScene = { kind: 'sequence', etapes: [
      { kind: 'test', test: { characteristic: 'force', difficulty: 'intermediaire' }, reussite: drapeau('jete'), echec: drapeau('jete') },
      drapeau('apres-le-test'),
    ] };
    const choix: FlowDeScene = { kind: 'sequence', etapes: [{ kind: 'choix', invite: 'Suivre l’espion', options: [{ id: 'oui', label: 'Oui', flow: drapeau('suivi') }, { id: 'non', label: 'Non', flow: drapeau('renonce') }] }, drapeau('apres-le-choix')] };
    const banc = auMercenaire(differe(aide));
    jouer(banc, differe(test), 'a');
    jouer(banc, differe(test), 'b');
    jouer(banc, differe(choix), 'a');
    ouvrir(banc);
    const etapes = draineCascade(banc.getState, 200, undefined, (e) => (e.kind === 'choixDeFlux' ? 'non' : undefined));
    expect(etapes.filter((k) => k === 'testDeScene' || k === 'choixDeFlux' || k === 'evenementDInterlude'))
      .toEqual(['testDeScene', 'testDeScene', 'choixDeFlux', 'evenementDInterlude', 'evenementDInterlude']);
    const { flags, interlude, pendingCascade, suspendedCascades } = banc.getState();
    expect(flags).toMatchObject({ jete: true, 'apres-le-test': true, renonce: true, 'apres-le-choix': true });
    expect(flags.suivi).toBeUndefined();
    expect([interlude?.phase, pendingCascade, suspendedCascades]).toEqual(['activities', null, []]);
  });

  it('le drapeau d’annulation posé avant l’ouverture consomme l’entrée sans la jouer', () => {
    const banc = auMercenaire(differe(aide));
    jouer(banc, differe(drapeau('joue'), 'trahi'), 'a');
    jouer(banc, drapeau('trahi'), 'a');
    ouvrir(banc);
    tirerSansEffet(banc.getState);
    expect([banc.getState().pendingOrders, banc.getState().flags.joue]).toEqual([[], undefined]);
  });

  it.each<[string, (banc: Banc) => void, string]>([
    ['mort', (banc) => banc.setState((s) => ecrireActeur(s, 'a', (h) => ({ ...h, dead: true }))), 'a'],
    ['parti', (banc) => banc.setState((s) => ({ party: s.party.filter((h) => h.id !== 'a') })), ''],
  ])('un héros %s perd son entrée, et le journal le dit', (_cas, perdre) => {
    const banc = auMercenaire(differe(aide));
    jouer(banc, differe(drapeau('joue')), 'a');
    perdre(banc);
    ouvrir(banc);
    tirerSansEffet(banc.getState);
    expect([banc.getState().pendingOrders, banc.getState().flags.joue]).toEqual([[], undefined]);
    expect(banc.getState().journal).toContainEqual(entreeDeConsequencePerdue({ libelle: dataLabel(MERCENAIRE) }, 'cible'));
  });

  it('un héros en réserve garde son entrée jusqu’à l’interlude où il est', () => {
    const banc = auMercenaire(differe(aide));
    jouer(banc, differe(aide), 'a');
    banc.getState().mettreEnReserve('a');
    const attendue = banc.getState().pendingOrders;
    ouvrir(banc);
    tirerSansEffet(banc.getState);
    expect(banc.getState().pendingOrders).toEqual(attendue);
    banc.setState({ interlude: null });
    banc.getState().engagerLeHeros('a');
    ouvrir(banc);
    tirerSansEffet(banc.getState);
    expect([banc.getState().pendingOrders, participant(banc, 'a').modificateurs?.length]).toEqual([[], 1]);
  });
});

describe('les deux échéances de `delayedEffect`', () => {
  it('l’échéance d’horloge programme `scheduledEffects`, et laisse la file de l’interlude vide', () => {
    const banc = auMercenaire(differe(aide));
    const { gameTime } = banc.getState();
    applyEffects(banc.getState, banc.setState, [{ type: 'delayedEffect', afterMinutes: 60, flow: drapeau('joue') }]);
    expect([banc.getState().scheduledEffects, banc.getState().pendingOrders]).toEqual([[{ executeAt: gameTime + 60, flow: drapeau('joue'), cancelFlag: undefined }], []]);
    banc.actions.avancerLeTemps(60);
    expect(banc.getState().flags.joue).toBe(true);
  });

  it('les deux à la fois se refusent', () => {
    const base = { type: 'delayedEffect', flow: drapeau('joue') };
    expect(delayedEffectSchema.safeParse({ ...base, auProchainInterlude: true }).success).toBe(true);
    expect(delayedEffectSchema.safeParse({ ...base, afterDays: 2, atHour: 8 }).success).toBe(true);
    expect(delayedEffectSchema.safeParse({ ...base, auProchainInterlude: true, atHour: 8 }).error?.issues).toMatchObject([{ path: ['auProchainInterlude'] }]);
  });
});

it('le Codex dit la variation de la dépense de Réputation', () => {
  expect(humanizeOp({ op: 'modificateurDActivite', activites: ['reputation'], pctDuCout: -50 })).toContain(t('codex.op.modificateurDActivite.cout', { pct: '−50' }));
});
