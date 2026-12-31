/**
 * Un effet qui dépend de la cause se joue si et seulement si cette cause est ce Sort, lancé par ce lanceur.
 * EDOC 104 l.52, l.66, l.78, l.171 ; VDM 63 l.267 ; VDM 97 l.86 ; LDB 46 l.104 ; LDB 48 l.284 ; #6249, #7548
 */
import { describe, expect, it } from 'vitest';
import { composerLeJeu } from '../hote/catalogue';
import { blessuresDeBase, combattantDeTest, FICHE_DE_TEST } from '../engine/combattantDeTest.testkit';
import { constaterDeces } from '../engine/fortune';
import { loseWounds } from '../engine/conditions';
import { poserLEtat, retirerLEtat } from '../engine/poseDesEtats';
import { stacks } from '../engine/pionsDEtat';
import { chebyshev } from '../engine/grid';
import type { Combatant, EffectSource } from '../engine/types';
import type { SpellData } from '../data';
import type { EntreeVivante } from '../data/schemas/datasets';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { lesDesA } from './battleRng.testkit';
import { draineCascade, draineEtapes } from './cascade.testkit';
import { fireTurnStartTriggers } from './combat/turnHooks';
import { castCommitZone } from './combat/lancement';
import { castZoneSpell } from './combat/incantation';
import { constaterLesMisesHorsDeCombat } from './combat/finDeCombat';
import { runCombatHooks } from './combatHooks';
import { cliquerSurLeCombattant } from './combatOrParty.testkit';
import { applyZoneCrossings } from './combatPlacement';
import { type BattleState } from './etatDeBataille';
import { appliquerLIntentionDUnSiege } from './intentionsDeSiege';
import { actorIn } from './monde/combatants';
import { surLOccupant } from './monde/zones.testkit';
import { lireSave, snapshotSave } from './persistance/save';
import { netDuTest } from './contre-sort.testkit';
import { appliquerLInstantane, instantaneDeLaCoop } from './coop';
import { gainCorruption } from './corruptionFlow';
import { poserLesSorts, sortDeTest } from './sortDeTest.testkit';
import { corruptionDue, corruptionsDues, draineJusquALaCorruption } from './corruptionDue.testkit';
import { idDeLIncantation, jeterLIncantation } from './incantation.testkit';
import { incantationEnCours } from './etapeDIncantation';
import { etatInitialDuJeu } from './etatInitial';
import { emptyScene } from './monde/sceneNeuve';

const DR = 7;
const BFM = 4;
const BE = 3;
const PA_DU_BRAS = 2;
/** Le jet du lancer, 13 : renversé, 31 touche un bras. */
const JET = 13;
const ops = (on: 'target' | 'caster', ...liste: object[]) => ({ kind: 'effet', effet: { type: 'ops', on, ops: liste } });
const etat = (id: string) => ({ op: 'condition', id: { id } });
const si = (condition: object, alors: object) => ({ kind: 'si', condition, alors });
const PAR_CE_SORT = { kind: 'parCeSort' };
const sousLEtat = (id: string) => ({ kind: 'parCeSort', etat: { id } });
const PETITE = { kind: 'compare', subject: { who: 'target', field: 'size' }, op: '>=', value: 2 };
const sort = (nom: string, champs: object): EntreeVivante<SpellData> => sortDeTest(nom, {
  cn: 2, range: { kind: 'distance', value: 40, unite: 'm' }, target: { kind: 'count', n: 1 }, ...champs,
} as Partial<SpellData>);

const FEU = sort('feu-aux-horreurs', {
  missile: true, damage: 3, effects: ops('target', etat('en-flammes')),
  declenches: [{ trigger: 'onZeroWounds', on: 'soi', flow: si({ kind: 'all', of: [PETITE, PAR_CE_SORT, sousLEtat('en-flammes')] }, ops('target', {
    op: 'rollTable', die: { n: 1, sides: 10 }, entries: [{ min: 1, max: 8, ops: [] }, { min: 10, max: 10, ops: [] }, { min: 9, max: 9, ops: [{ op: 'summon', creature: { id: 'horreur-bleue' }, count: 2, surLaCible: true, conduite: 'soi' }, { op: 'kill' }] }],
  })) }],
});
const ESPRIT = sort('feu-de-l-esprit', {
  effects: ops('target', { op: 'corruption', amount: 1, natureDeLaMutation: 'mentale' }),
  declenches: [{ trigger: 'onMutation', on: 'soi', flow: si(PAR_CE_SORT, ops('target', etat('en-flammes'))) }],
});
const EXPLOSE = sort('sang-qui-explose', {
  duration: { kind: 'rounds', value: 1 },
  effects: ops('target', { op: 'effetsDeclenches', jusquALaFinDuTourDuPorteur: true, effects: [{ trigger: 'onTurnStart', on: 'soi', flow: ops('target', { op: 'wounds', amount: 10, ignoreTB: true, ignoreAP: true }) }] }),
  declenches: [{ trigger: 'onDeath', on: { near: 'soi', radiusM: 2 }, flow: si(PAR_CE_SORT, ops('target', {
    op: 'wounds', amount: { sum: [1, { bonusOf: 'force-mentale' }] }, parDR: { every: 1, amount: 1, de: 'incantation' }, ignoreTB: false, ignoreAP: false,
  })) }],
});
const TANT_QUE = sort('tant-que-son-etat-tient', {
  duration: { kind: 'special', texte: 'Spéciale' },
  effects: ops('target', etat('empetre'), { op: 'effetsDeclenches', effet: 'bourbier-d-abattement', sansEcheance: true, effects: [
    { trigger: 'onRoundEnd', on: 'soi', flow: si({ kind: 'not', of: sousLEtat('empetre') }, ops('target', { op: 'leverLEffetDurable', effet: 'bourbier-d-abattement' })) },
  ] }),
});
const MUR = sort('mur-projectile', { missile: true, duration: { kind: 'rounds', value: 5 }, effects: ops('caster', {
  op: 'zone', shape: 'wall', longueurM: 4, onCross: surLOccupant({ op: 'wounds', amount: 10, ignoreTB: false, ignoreAP: false }),
}) });
const SORTS = [FEU, ESPRIT, EXPLOSE, TANT_QUE, MUR];

const lancePar = (parId: string, s: EntreeVivante<SpellData>): EffectSource => ({ kind: 'sort', id: s.id, lancer: { parId, dr: DR } });

/** Un lanceur ennemi (Langue 85, Force Mentale 40), une cible à 6 m et son voisin à 2 m d'elle, en combat. */
function ouvrirLeCombat(cible: Partial<Combatant> = {}, composition: Parameters<typeof composerLeJeu>[0] = { regles: {} }): Banc {
  const lanceur = combattantDeTest({
    id: 'lanceur', label: 'Lanceur', camp: 'groupe', pos: { x: 2, y: 4 }, characteristics: { intelligence: 50, 'force-mentale': 10 * BFM },
    skills: [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 35 }], spells: SORTS.map((s) => s.id),
  });
  const visee = combattantDeTest({ id: 'cible', label: 'Cible', camp: 'ennemis', pos: { x: 5, y: 4 }, wounds: blessuresDeBase(5), species: 'humains-reiklander', ...cible });
  const voisin = combattantDeTest({
    id: 'voisin', label: 'Voisin', camp: 'ennemis', pos: { x: 6, y: 4 }, wounds: blessuresDeBase(200), characteristics: { endurance: 10 * BE },
    armour: { tete: 0, corps: 0, brasG: PA_DU_BRAS, brasD: PA_DU_BRAS, jambeG: 0, jambeD: 0 },
  });
  const order = [lanceur.id, visee.id, voisin.id];
  const battle: BattleState = {
    combatants: [lanceur, visee, voisin], order, baseOrder: order, turn: 0, round: 1, action: null, selectedSpellId: null,
    reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
  };
  const banc = ouvrirLeBanc({ cadence: 'manuel', desFixes: true, catalogue: composerLeJeu(composition) });
  banc.setState({ mode: 'battle', scene: { ...emptyScene('a-la-suite-du-sort'), metresPerTile: 2 }, battle, party: [lanceur, ...(visee.camp === 'groupe' ? [visee] : [])] });
  return banc;
}
function armer({ getState: jeu }: Banc, s: EntreeVivante<SpellData>): void {
  jeu().incanterLeSort('lanceur', s.id);
  cliquerSurLeCombattant(jeu, 'cible', { confirm: true });
  jeterLIncantation(jeu());
  jeu().jetImposerLeResultat('cascade', JET, idDeLIncantation(jeu()));
  expect(incantationEnCours(jeu())?.result).toMatchObject({ cast: true, sl: DR });
}
function lancer(banc: Banc, s: EntreeVivante<SpellData>): void {
  armer(banc, s);
  banc.getState().jetValider('cascade');
}
const vivant = (banc: Banc, id: string) => actorIn(banc.getState(), id)!;
const horreurs = (banc: Banc) => banc.getState().battle!.combatants.filter((c) => c.id.startsWith('summon-'));
/** La cible perd ses Blessures sous `source`, le balayage constate, la table tombe sur `face`. */
function tomberSous(banc: Banc, source: EffectSource | undefined, face = 9): void {
  loseWounds(vivant(banc, 'cible'), 50, null, [], null, banc.getState().catalogue, undefined, source && { entite: source });
  lesDesA(face, 50, () => { constaterLesMisesHorsDeCombat(banc.getState, banc.setState); draineCascade(banc.getState); });
}

describe('Réduit à 0 Blessure par le Sort, sous l’État dû à ce Sort', () => {
  poserLesSorts(...SORTS);

  it('le Projectile du Sort fait tirer la table : sur 9, deux créatures du camp du lanceur, à l’IA, sortent de la victime qui meurt', () => {
    const banc = ouvrirLeCombat();
    lesDesA(9, 50, () => { lancer(banc, FEU); draineCascade(banc.getState); });
    expect(horreurs(banc).map((c) => [c.camp, c.aiControlled])).toEqual([['groupe', true], ['groupe', true]]);
    for (const h of horreurs(banc)) expect(chebyshev(h.pos!, { x: 5, y: 4 })).toBeLessThanOrEqual(2);
    expect(vivant(banc, 'cible').dead).toBe(true);
  });

  it.each([1, 8, 10])('sur %i, rien ne sort', (face) => {
    const banc = ouvrirLeCombat();
    lesDesA(face, 50, () => { lancer(banc, FEU); draineCascade(banc.getState); });
    expect(horreurs(banc)).toEqual([]);
  });

  it('sous En flammes dû à ce Sort, une autre cause ne fait rien sortir', () => {
    const banc = ouvrirLeCombat();
    poserLEtat(vivant(banc, 'cible'), 'en-flammes', 1, banc.getState().catalogue, { auteur: null, source: { entite: lancePar('lanceur', FEU) } });
    tomberSous(banc, undefined);
    expect(horreurs(banc)).toEqual([]);
  });

  it.each<[string, EffectSource | undefined]>([['un autre Sort', lancePar('lanceur', EXPLOSE)], ['aucun Sort', undefined]])('sous En flammes d’une autre cause et un autre État dû à ce Sort, %s ne fait rien sortir', (_nom, cause) => {
    const banc = ouvrirLeCombat();
    poserLEtat(vivant(banc, 'cible'), 'en-flammes', 1, banc.getState().catalogue, { auteur: null });
    poserLEtat(vivant(banc, 'cible'), 'aveugle', 1, banc.getState().catalogue, { source: { entite: lancePar('lanceur', FEU) } });
    tomberSous(banc, cause);
    expect(horreurs(banc)).toEqual([]);
  });

  it('une Taille sous Petite ne fait rien sortir', () => {
    const banc = ouvrirLeCombat({ size: 'tresPetite' });
    lesDesA(9, 50, () => { lancer(banc, FEU); draineCascade(banc.getState); });
    expect(horreurs(banc)).toEqual([]);
  });

  it('le Destin sauve la victime, les créatures sortent quand même', () => {
    const banc = ouvrirLeCombat({ camp: 'groupe', fate: 1, fortune: 0 });
    poserLEtat(vivant(banc, 'cible'), 'en-flammes', 1, banc.getState().catalogue, { auteur: null, source: { entite: lancePar('lanceur', FEU) } });
    lesDesA(9, 50, () => {
      tomberSous(banc, lancePar('lanceur', FEU));
      expect(banc.getState().pendingFateSave, 'le Destin s’offre').not.toBeNull();
      banc.getState().fenetreChoisir('destin', 'issue', 'survivre');
      draineCascade(banc.getState);
    });
    expect(horreurs(banc)).toHaveLength(2);
    expect(vivant(banc, 'cible').dead).toBeFalsy();
    expect(vivant(banc, 'cible').fate).toBe(0);
  });
});

describe('Une Mutation à la suite du Sort', () => {
  poserLesSorts(...SORTS);
  /** Le seuil raté, chaque dé de table sur 1 : les genres d'étape joués. */
  const jouerLeSeuil = (banc: Banc): string[] => {
    const jeu = banc.getState;
    expect(corruptionDue(jeu())).toMatchObject({ kind: 'seuil' });
    jeu().jetLancer('cascadeEnBande', corruptionDue(jeu())!.heroId);
    jeu().jetImposerLeResultat('cascadeEnBande', 99, corruptionDue(jeu())!.heroId);
    jeu().jetValider('cascade');
    return draineEtapes(jeu).map((e) => e.kind);
  };

  const attendreLaSuite = (banc: Banc): void => {
    expect(vivant(banc, 'cible').mutations?.map((m) => m.kind)).toEqual(['mentale']);
    expect(stacks(vivant(banc, 'cible'), 'en-flammes')).toBe(1);
  };

  it('saute le jet corps ou esprit, tire au tableau mental, et enflamme', () => {
    const banc = ouvrirLeCombat({ camp: 'groupe', corruption: 40, wounds: blessuresDeBase(20) });
    lancer(banc, ESPRIT);
    draineJusquALaCorruption(banc.getState);
    const etapes = jouerLeSeuil(banc);
    expect(etapes).not.toContain('mutationNature');
    attendreLaSuite(banc);
  });

  it('la partie sauvée après la rencontre, au Test de seuil, reprend avec la suite du Sort', () => {
    const banc = ouvrirLeCombat({ camp: 'groupe', corruption: 40, wounds: blessuresDeBase(20) });
    lancer(banc, ESPRIT);
    draineJusquALaCorruption(banc.getState);
    banc.setState({ battle: null, party: banc.getState().battle!.combatants.filter((c) => c.camp === 'groupe') });
    const save = lireSave(JSON.stringify(snapshotSave(banc.getState(), '2026-12-23T00:00:00.000Z')), null, banc.getState().catalogue);
    if (typeof save === 'string') throw new Error(`save refusée : ${save}`);
    const reprise = ouvrirLeBanc({ cadence: 'manuel', desFixes: true, catalogue: banc.getState().catalogue });
    reprise.setState(save.data);
    expect(jouerLeSeuil(reprise)).not.toContain('mutationNature');
    attendreLaSuite(reprise);
  });

  it('le Test de seuil d’un autre attend son rang derrière celui du Sort, qui garde sa suite', () => {
    const banc = ouvrirLeCombat({ camp: 'groupe', corruption: 40, wounds: blessuresDeBase(20) });
    vivant(banc, 'lanceur').corruption = 40;
    vivant(banc, 'lanceur').species = 'humains-reiklander';
    armer(banc, ESPRIT);
    gainCorruption(banc.getState, banc.setState, vivant(banc, 'lanceur'), 1);
    banc.getState().jetValider('cascade');
    draineJusquALaCorruption(banc.getState);
    expect(corruptionsDues(banc.getState()).map((p) => p?.heroId)).toEqual(['cible', 'lanceur']);
    banc.getState().jetLancer('cascadeEnBande', 'cible');
    banc.getState().jetImposerLeResultat('cascadeEnBande', 99, 'cible');
    banc.getState().jetValider('cascade');
    draineJusquALaCorruption(banc.getState);
    expect(corruptionDue(banc.getState())?.heroId).toBe('lanceur');
    banc.getState().jetLancer('cascadeEnBande', 'lanceur');
    banc.getState().jetImposerLeResultat('cascadeEnBande', 1, 'lanceur');
    banc.getState().jetValider('cascade');
    expect(draineEtapes(banc.getState).map((e) => e.kind)).not.toContain('mutationNature');
    attendreLaSuite(banc);
    expect(vivant(banc, 'lanceur').mutations ?? []).toEqual([]);
  });

  it('la mutation reçue en bataille se lit aussi au journal de la partie, une fois (MyEdO/game#7875)', () => {
    const banc = ouvrirLeCombat({ camp: 'groupe', corruption: 40, wounds: blessuresDeBase(20) });
    lancer(banc, ESPRIT);
    draineJusquALaCorruption(banc.getState);
    banc.getState().jetLancer('cascadeEnBande', 'cible');
    banc.getState().jetImposerLeResultat('cascadeEnBande', 99, 'cible');
    banc.getState().jetValider('cascade');
    draineCascade(banc.getState);
    attendreLaSuite(banc);
    expect(vivant(banc, 'cible').mutations).toHaveLength(1);
    expect(banc.getState().battle, 'prémisse : la bataille dure').not.toBeNull();
    expect(banc.getState().journal.flatMap((e) => (e.sorte === 'fait' && e.fait.genre === 'mutation' ? [e.fait.cible] : []))).toEqual(['cible']);
  });

  it('le siège distant qui tient la victime voit et joue son seuil, puis sa table mentale', () => {
    const banc = ouvrirLeCombat({ camp: 'groupe', corruption: 40, wounds: blessuresDeBase(20) });
    lancer(banc, ESPRIT);
    draineJusquALaCorruption(banc.getState);
    banc.setState({ net: netDuTest('hote', 0, 'cible') });
    const chezLInvite = () => appliquerLInstantane(JSON.parse(JSON.stringify(instantaneDeLaCoop(banc.getState()))), { ...etatInitialDuJeu(), net: netDuTest('invite', 1, 'cible') }).etat;
    const joue = (action: string, ...args: unknown[]) => expect(appliquerLIntentionDUnSiege(banc.getState, 1, action, args)).toBe('appliquee');
    expect(corruptionDue(chezLInvite())).toMatchObject({ heroId: 'cible', kind: 'seuil', natureDeLaMutation: 'mentale', source: lancePar('lanceur', ESPRIT) });
    joue('jetLancer', 'cascadeEnBande', 'cible');
    joue('jetImposerLeResultat', 'cascadeEnBande', 99, 'cible');
    joue('jetValider', 'cascade');
    const { participants, cursor } = chezLInvite().pendingCascade!;
    expect(participants[cursor]).toMatchObject({ kind: 'mutationTable', actorId: 'cible', mutation: { heroId: 'cible', natureDeLaMutation: 'mentale', source: lancePar('lanceur', ESPRIT) } });
    joue('jetLancer', 'cascadeTirage', participants[cursor].id);
    joue('jetValider', 'cascade');
    draineCascade(banc.getState);
    attendreLaSuite(banc);
  });
});

describe('Tuée par le Sort', () => {
  poserLesSorts(...SORTS);

  it.each<[string, EffectSource | undefined, number]>([['ce Sort', lancePar('lanceur', EXPLOSE), 1 + BFM + DR - BE], ['un autre Sort', lancePar('lanceur', FEU), 0], ['aucun Sort', undefined, 0]])('sous l’État dû à ce Sort, tuée par %s, le voisin à 2 mètres perd ses Blessures', (_nom, source, perte) => {
    const banc = ouvrirLeCombat();
    poserLEtat(vivant(banc, 'cible'), 'aveugle', 1, banc.getState().catalogue, { source: { entite: lancePar('lanceur', EXPLOSE) } });
    constaterDeces(vivant(banc, 'cible'), { genre: 'coup', source }, null, [], banc.getState().catalogue);
    constaterLesMisesHorsDeCombat(banc.getState, banc.setState);
    expect(200 - vivant(banc, 'voisin').wounds.current).toBe(perte);
  });

  it('les Dégâts du début de son tour ont le Sort pour cause', () => {
    const banc = ouvrirLeCombat({ porteurDeFiche: FICHE_DE_TEST }, { regles: { 'combat-mort-subite': 'tous', 'combat-mort-subite-deces': true }, coeur: '5e' });
    lancer(banc, EXPLOSE);
    draineCascade(banc.getState);
    fireTurnStartTriggers(banc.getState, banc.setState, vivant(banc, 'cible'));
    constaterLesMisesHorsDeCombat(banc.getState, banc.setState);
    draineCascade(banc.getState);
    expect(200 - vivant(banc, 'voisin').wounds.current).toBe(1 + BFM + DR - BE);
  });
});

describe('Ce que le lancer laisse', () => {
  poserLesSorts(...SORTS);

  it('le mur frappe chaque traversant à la Localisation du Test d’Incantation inversé', () => {
    const banc = ouvrirLeCombat({ wounds: blessuresDeBase(200) });
    castZoneSpell(banc.getState, banc.setState, vivant(banc, 'lanceur'), MUR.id, null);
    jeterLIncantation(banc.getState());
    banc.getState().jetImposerLeResultat('cascade', JET, idDeLIncantation(banc.getState()));
    castCommitZone(banc.getState, banc.setState, { x: 5, y: 4 });
    draineCascade(banc.getState);
    const [mur] = banc.getState().battle!.zones!;
    for (const _ of [1, 2]) {
      const avant = vivant(banc, 'voisin').wounds.current;
      applyZoneCrossings(banc.getState, banc.setState, vivant(banc, 'voisin'), vivant(banc, 'voisin').pos!, mur.tiles);
      expect(avant - vivant(banc, 'voisin').wounds.current).toBe(10 - BE - PA_DU_BRAS);
    }
  });

  it.each<[string, EffectSource | undefined]>([['aucun Sort', undefined], ['le même Sort d’un autre lanceur', lancePar('voisin', TANT_QUE)]])('le Sort s’achève avec son État, même si %s en tient un', (_nom, autre) => {
    const banc = ouvrirLeCombat({ wounds: blessuresDeBase(200) });
    lancer(banc, TANT_QUE);
    draineCascade(banc.getState);
    const cat = banc.getState().catalogue;
    const finDeRound = () => runCombatHooks('onRoundEnd', { get: banc.getState, set: banc.setState, battle: banc.getState().battle!, sink: () => {} });
    finDeRound();
    expect(vivant(banc, 'cible').activeEffects).toHaveLength(1);
    retirerLEtat(vivant(banc, 'cible'), 'empetre', 1, cat);
    poserLEtat(vivant(banc, 'cible'), 'empetre', 1, cat, { source: autre && { entite: autre } });
    finDeRound();
    expect(stacks(vivant(banc, 'cible'), 'empetre')).toBe(1);
    expect(vivant(banc, 'cible').activeEffects ?? []).toEqual([]);
  });
});
