/**
 * Un effet que le livre place à un moment du Round se joue à ce moment, chaque fois qu'il revient, Test compris, avec le DR
 * du lancer qui l'a créé. VDM 63 l.29, l.267 ; VDM 69 l.24-42 ; VDM 97 l.86 ; LDB 48 l.106, l.284 ; PDTC 27 l.255 ; #7548
 */
import { describe, expect, it } from 'vitest';
import { composerLeJeu } from '../hote/catalogue';
import { blessuresDeBase, combattantDeTest, profilDeTest } from '../engine/combattantDeTest.testkit';
import { ecoulerLeTourDe } from '../engine/conditions';
import { poserLEtat, retirerLEtat } from '../engine/poseDesEtats';
import { stacks } from '../engine/pionsDEtat';
import { dissipateSpell } from '../engine/dispel';
import type { Formula } from '../engine/ops/formules';
import type { Combatant } from '../engine/types';
import type { SpellData } from '../data';
import type { EntreeVivante } from '../data/schemas/datasets';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { draineCascade, draineEtapes } from './cascade.testkit';
import { fireTurnStartTriggers } from './combat/turnHooks';
import { runCombatHooks } from './combatHooks';
import { cliquerSurLeCombattant } from './combatOrParty.testkit';
import { applyZoneCrossings } from './combatPlacement';
import type { BattleState } from './etatDeBataille';
import { castCommitZone } from './combat/lancement';
import { castZoneSpell } from './combat/incantation';
import type { CascadeStep } from './pendings/cascade';
import { surLOccupant } from './monde/zones.testkit';
import { poserLesSorts, sortDeTest } from './sortDeTest.testkit';
import { idDeLIncantation, jeterLIncantation } from './incantation.testkit';
import { incantationEnCours } from './etapeDIncantation';
import { emptyScene } from './monde/sceneNeuve';

const DR = 7;
const BFM = 4;
const BE = 3;
const PA_DU_BRAS = 2;
/** Le jet du lancer, 13 : renversé, 31 touche un bras. */
const JET = 13;
const ops = (on: 'target' | 'caster', ...liste: object[]) => ({ kind: 'effet', effet: { type: 'ops', on, ops: liste } });
const suite = (...etapes: object[]) => ({ kind: 'sequence', etapes });
const etat = (id: string) => ({ op: 'condition', id: { id } });
const PAR_DR = { parDR: { every: 1, amount: 1, de: 'incantation' } } as const;
const BRUT = { ignoreTB: true, ignoreAP: true };
const FRAPPE = { op: 'wounds', amount: 8, ...PAR_DR, ...BRUT };
/** Un Test dont les deux issues posent l'État. */
const testPuis = (id: string, gate?: object) => ({
  kind: 'test', test: { skill: { id: 'calme' }, difficulty: 'intermediaire', ...(gate ? { when: gate } : {}) }, reussite: ops('target', etat(id)), echec: ops('target', etat(id)),
});
const sort = (nom: string, effects: object, champs: object = {}): EntreeVivante<SpellData> => sortDeTest(nom, {
  cn: 2, range: { kind: 'distance', value: 40, unite: 'm' }, target: { kind: 'count', n: 1 }, duration: { kind: 'rounds', value: 5 }, effects, ...champs,
} as Partial<SpellData>);
const EMPETRE = { kind: 'compare', subject: { who: 'target', etat: 'empetre' }, op: '>=', value: 1 };
const DEUX_BFM: Formula = { sum: [{ bonusOf: 'force-mentale' }, { bonusOf: 'force-mentale' }] };

const ZONE = sort('zone-degats-puis-test', ops('caster', { op: 'zone', shape: 'disc', radiusM: 1, perRound: suite(ops('target', FRAPPE), testPuis('extenue')) }));
const AU_TOUR = sort('frappe-au-tour-de-la-cible', ops('target', { op: 'effetsDeclenches', jusquALaFinDuTourDuPorteur: true, effects: [{ trigger: 'onTurnStart', on: 'soi', flow: ops('target', FRAPPE) }] }));
const TANT_QUE = sort('tant-que-l-etat-tient', ops('target', etat('empetre'), {
  op: 'effetsDeclenches', effet: 'bourbier-d-abattement', sansEcheance: true, effects: [
    { trigger: 'onRoundEnd', on: 'soi', flow: testPuis('extenue', EMPETRE) },
    { trigger: 'onRoundEnd', on: 'soi', flow: { kind: 'si', condition: { kind: 'not', of: EMPETRE }, alors: ops('target', { op: 'leverLEffetDurable', effet: 'bourbier-d-abattement' }) } },
  ],
}), { duration: { kind: 'special', texte: 'Spéciale' } });
const A_CHAQUE_ROUND = sort('tirage-a-chaque-round', ops('target', {
  op: 'effetsDeclenches', sansEcheance: true, effects: [{ trigger: 'onRoundStart', on: 'soi', flow: ops('target', {
    op: 'rollTable', die: { n: 1, sides: 10 }, entries: [{ min: 1, max: 10, ops: [etat('extenue')] }],
  }) }],
}), { duration: { kind: 'instant' } });
const MUR = sort('mur-qui-frappe', ops('caster', { op: 'zone', shape: 'wall', longueurM: 4, onCross: surLOccupant({ op: 'wounds', amount: DEUX_BFM, ...PAR_DR, ignoreTB: false, ignoreAP: true }) }));
const DES_CIEUX = sort('eclair-des-cieux', ops('target', { op: 'wounds', amount: 1, ...BRUT }), { domain: { id: 'cieux' } });
const FOUET = sort('fouet', suite(
  ops('target', { op: 'wounds', amount: 5, ...BRUT, localisationAuHasard: true }),
  { ...testPuis('sonne'), test: { characteristic: 'force-mentale', difficulty: 'intermediaire', difficultyBy: [3, 2, 1].map((n) => ({ when: { kind: 'slThreshold', op: '>=', value: n, de: 'incantation' }, crans: -n })) } },
));
const SORTS = [ZONE, AU_TOUR, TANT_QUE, A_CHAQUE_ROUND, MUR, DES_CIEUX, FOUET];

/** Un lanceur (Langue 85, Force Mentale 40), une cible à 6 m et son voisin à 2 m d'elle, en combat. */
function ouvrirLeCombat(cible: Partial<Combatant> = {}, regles: Record<string, boolean> = {}): Banc {
  const lanceur = combattantDeTest({
    id: 'lanceur', label: 'Lanceur', camp: 'groupe', pos: { x: 2, y: 4 }, characteristics: { intelligence: 50, 'force-mentale': 10 * BFM },
    skills: [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 35 }], spells: SORTS.map((s) => s.id),
  });
  const visee = combattantDeTest({ id: 'cible', label: 'Cible', camp: 'ennemis', pos: { x: 5, y: 4 }, wounds: blessuresDeBase(200), ...cible });
  const voisin = combattantDeTest({
    id: 'voisin', label: 'Voisin', camp: 'ennemis', pos: { x: 6, y: 4 }, wounds: blessuresDeBase(200), characteristics: { endurance: 10 * BE },
    armour: { tete: 0, corps: 0, brasG: PA_DU_BRAS, brasD: PA_DU_BRAS, jambeG: 0, jambeD: 0 },
  });
  const order = [lanceur.id, visee.id, voisin.id];
  const battle: BattleState = {
    combatants: [lanceur, visee, voisin], order, baseOrder: order, turn: 0, round: 1, action: null, selectedSpellId: null,
    reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
  };
  const banc = ouvrirLeBanc({ cadence: 'manuel', desFixes: true, catalogue: composerLeJeu({ regles }) });
  banc.setState({ mode: 'battle', scene: { ...emptyScene('effets-de-round'), metresPerTile: 2 }, battle, party: [lanceur, ...(visee.camp === 'groupe' ? [visee] : [])] });
  return banc;
}
/** Lance `s` sur la cible à 7 DR (13 sous 85), ses étapes à jouer. */
function lancerLeSort({ getState: jeu }: Banc, s: EntreeVivante<SpellData>): void {
  jeu().incanterLeSort('lanceur', s.id);
  cliquerSurLeCombattant(jeu, 'cible', { confirm: true });
  jeterLIncantation(jeu());
  jeu().jetImposerLeResultat('cascade', JET, idDeLIncantation(jeu()));
  expect(incantationEnCours(jeu())?.result).toMatchObject({ cast: true, sl: DR });
  jeu().jetValider('cascade');
}
function incanter(banc: Banc, s: EntreeVivante<SpellData>): void {
  lancerLeSort(banc, s);
  draineCascade(banc.getState);
}
const vivant = (banc: Banc, id: string) => banc.getState().battle!.combatants.find((c) => c.id === id)!;
const perte = (banc: Banc, id: string, geste: () => void): number => {
  const avant = vivant(banc, id).wounds.current;
  geste();
  return avant - vivant(banc, id).wounds.current;
};
const finDeRound = (banc: Banc) => runCombatHooks('onRoundEnd', { get: banc.getState, set: banc.setState, battle: banc.getState().battle!, sink: () => {} });
const debutDuTour = (banc: Banc) => fireTurnStartTriggers(banc.getState, banc.setState, vivant(banc, 'cible'));

describe('Les effets de Round d’un Sort', () => {
  poserLesSorts(...SORTS);

  it('la zone frappe puis éprouve chaque occupant à chaque fin de Round, sans fenêtre pour qui aucun siège ne tient', () => {
    const banc = ouvrirLeCombat();
    incanter(banc, ZONE);
    for (const round of [1, 2]) {
      expect(perte(banc, 'cible', () => finDeRound(banc))).toBe(8 + DR);
      expect(stacks(vivant(banc, 'cible'), 'extenue')).toBe(round);
    }
    expect(banc.getState().pendingCascade).toBeNull();
  });

  it('un héros tenu par un siège subit les Dégâts, puis son Test s’ouvre en étape influençable', () => {
    const banc = ouvrirLeCombat({ camp: 'groupe' });
    incanter(banc, ZONE);
    expect(perte(banc, 'cible', () => finDeRound(banc))).toBe(8 + DR);
    expect(banc.getState().pendingCascade?.participants.map((s) => [s.kind, s.actorId])).toEqual([['testDeclenche', 'cible']]);
    expect(stacks(vivant(banc, 'cible'), 'extenue')).toBe(0);
    draineCascade(banc.getState);
    expect(stacks(vivant(banc, 'cible'), 'extenue')).toBe(1);
  });

  it('la frappe au tour de la cible ne tombe qu’une fois, à son début, au DR du lancer', () => {
    const banc = ouvrirLeCombat();
    expect(perte(banc, 'cible', () => { incanter(banc, AU_TOUR); finDeRound(banc); })).toBe(0);
    expect(perte(banc, 'cible', () => debutDuTour(banc))).toBe(8 + DR);
    ecoulerLeTourDe(vivant(banc, 'cible'), 'cible', 'fin', banc.getState().catalogue);
    expect(perte(banc, 'cible', () => debutDuTour(banc))).toBe(0);
  });

  it('le Test se refait à chaque fin de Round tant que l’État tient, et l’effet finit avec lui', () => {
    const banc = ouvrirLeCombat();
    incanter(banc, TANT_QUE);
    finDeRound(banc); finDeRound(banc);
    expect(stacks(vivant(banc, 'cible'), 'extenue')).toBe(2);
    retirerLEtat(vivant(banc, 'cible'), 'empetre', 1, banc.getState().catalogue);
    finDeRound(banc);
    expect(vivant(banc, 'cible').activeEffects ?? []).toEqual([]);
    poserLEtat(vivant(banc, 'cible'), 'empetre', 1, banc.getState().catalogue);
    finDeRound(banc);
    expect(stacks(vivant(banc, 'cible'), 'extenue')).toBe(2);
  });

  it('un Sort Instantané tire sa table à chaque Round jusqu’à sa dissipation', () => {
    const banc = ouvrirLeCombat();
    incanter(banc, A_CHAQUE_ROUND);
    expect(stacks(vivant(banc, 'cible'), 'extenue')).toBe(0);
    for (const round of [1, 2, 3]) { finDeRound(banc); draineCascade(banc.getState); expect(stacks(vivant(banc, 'cible'), 'extenue')).toBe(round); }
    dissipateSpell(banc.getState().battle!.combatants, A_CHAQUE_ROUND.id, 'lanceur', [], banc.getState().catalogue);
    finDeRound(banc);
    expect(stacks(vivant(banc, 'cible'), 'extenue')).toBe(3);
  });
});

describe('Les Dégâts nés du DR du lancer', () => {
  poserLesSorts(...SORTS);

  it('la traversée du mur : Dégâts du Sort, Bonus de Force Mentale et DR, réduits par le Bonus d’Endurance', () => {
    const banc = ouvrirLeCombat();
    castZoneSpell(banc.getState, banc.setState, vivant(banc, 'lanceur'), MUR.id, null);
    jeterLIncantation(banc.getState());
    banc.getState().jetImposerLeResultat('cascade', JET, idDeLIncantation(banc.getState()));
    castCommitZone(banc.getState, banc.setState, { x: 5, y: 4 });
    const [mur] = banc.getState().battle!.zones!;
    expect(perte(banc, 'voisin', () => applyZoneCrossings(banc.getState, banc.setState, vivant(banc, 'voisin'), vivant(banc, 'voisin').pos!, mur.tiles))).toBe(2 * BFM + DR - BE);
  });

  it.each([['Livre de base', {}, 2 * BFM + DR], ['Vents de la magie', { 'magie-vdm-incantation': true }, 2 * BFM]])('l’arc des Cieux (%s) frappe le voisin à la Localisation du lancer', (_livre, regles, total) => {
    const banc = ouvrirLeCombat({}, regles);
    expect(perte(banc, 'voisin', () => incanter(banc, DES_CIEUX))).toBe(total - BE - PA_DU_BRAS);
  });

  it('le fouet : 5 Dégâts sans DR, et un Test durci d’un cran par DR jusqu’à −30', () => {
    const banc = ouvrirLeCombat({ camp: 'groupe', characteristics: { ...profilDeTest(), 'force-mentale': 50 } });
    let etapes: CascadeStep[] = [];
    expect(perte(banc, 'cible', () => {
      lancerLeSort(banc, FOUET);
      etapes = draineEtapes(banc.getState);
    })).toBe(5);
    expect(etapes.filter((e) => e.kind === 'testDeclenche').map((e) => [e.actorId, e.target])).toEqual([['cible', 20]]);
    expect(stacks(vivant(banc, 'cible'), 'sonne')).toBe(1);
  });
});
