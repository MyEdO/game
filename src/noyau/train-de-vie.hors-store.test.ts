/**
 * Conserver les apparences (règle optionnelle `conserver-les-apparences`) : les vraies dépenses d'un héros tiennent son
 * rang, une semaine sous le seuil s'offre à compléter, une semaine manquée coûte un Point de Standing perçu, une
 * semaine tenue le rend. LDB 08 l.93-101 ; LDB 57 l.36 ; LDB 59 l.11 ; LDB 23 l.15-17 ; EDO 84 l.13-22 ; GMB 33 l.31-33
 */
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { draineCascade, draineEtapes } from './cascade.testkit';
import { brouillonAuxJets } from './creation/remplir.testkit';
import { auxDesDuPlan } from './creation/engagement';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { carriereAuStatut } from './carriereAuStatut.testkit';
import { MINUTES_PER_DAY } from '../engine/clock';
import { formatMoney, fromBrass, toBrass, type StatusTier } from '../engine/money';
import { bourseOf } from '../engine/bourse';
import { actorStatus } from '../engine/social';
import { coutDUnJour, effetsApresLaSemaine, pointsPerdus } from '../engine/trainDeVie';
import { poserLaCarriere } from '../engine/advancement';
import { debitBourse, payFromGroup, payWithAllocation, partyMoneyTotal } from './bourseFlow';
import { SOURCE_DE_TEST, verserEnBourse } from './bourse.testkit';
import { runDailyUpkeep } from './upkeep';
import { sleepParty } from './restFlow';
import { partsDuRepos } from './chambresDuRepos';
import { resumeSuspendedCascade } from './piloteDeCascade';
import { suspendActiveCascade } from './cascade';
import { fixtureText } from '../i18n/fixtureText';
import { snapshotSave, exporterLaSauvegarde, lireSave, chargerLaSave } from './persistance/save';
import type { JeuDeRegles } from '../engine/policy';
import type { CascadeStep } from './pendings/cascade';
import type { Combatant } from '../engine/types';
import type { Coeur } from '../engine/modeleDeProgression';
import { faitsDe } from '../engine/faits';
import { composerLeJeu } from '../hote/catalogue';
import { nomDe } from '../engine/nom';
import { emptyScene } from './monde/sceneNeuve';
import { newDraft, withCareer, withSpecies } from './creation/tiragesDuBrouillon';

const PISTOLE = 12;
const REGLE: JeuDeRegles = { 'conserver-les-apparences': true };

/** Une carrière et un niveau au Statut `tier` `standing`. */
const rations = (n: number) => Array.from({ length: n }, (_, i) => ({ ...itemFromTrappingById('ration', idsDeTest)!, uid: `r${i}`, enc: 0 }));

const heros = (id: string, tier: StatusTier, standing: number, over: Partial<Combatant> = {}): Combatant =>
  combattantDeTest({ id, label: id, camp: 'groupe', ...carriereAuStatut(tier, standing), items: rations(60), ...over });

/** Un banc à la règle `regles` sous le cœur `coeur`, le groupe `party` au jour 0 de la semaine 0, aucun jour encore
 *  entretenu. */
function banc(party: Combatant[], regles: JeuDeRegles = REGLE, coeur: Coeur = '4e'): Banc {
  const b = ouvrirLeBanc({ catalogue: composerLeJeu({ regles, coeur }) });
  b.setState({ party, battle: null, mode: 'exploration', gameTime: 0, lastUpkeepDay: -1, lastNightDay: 0, pendingCascade: null, suspendedCascades: [], travelPlan: null });
  return b;
}

const jours = (b: Banc, n: number) => b.getState().avancerLeTemps(n * MINUTES_PER_DAY);
const achat = (b: Banc, id: string, brass: number) => payWithAllocation(b.getState, b.setState, { debits: { [id]: fromBrass(brass) }, motif: 'achat', source: SOURCE_DE_TEST });
const offres = (b: Banc): CascadeStep[] => (b.getState().pendingCascade?.participants ?? []).filter((e) => e.kind === 'reglementDuTrainDeVie');
const heroDe = (b: Banc, id: string) => b.getState().party.find((h) => h.id === id)!;
const regler = (b: Banc, cle: 'completer' | 'renoncer') => draineEtapes(b.getState, 20, undefined, (e) => (e.kind === 'reglementDuTrainDeVie' ? cle : undefined));

describe('conserver les apparences — règle éteinte, comptes tenus (LDB 59 l.11)', () => {
  it('règle éteinte : aucun compte, aucune offre, aucun effet', () => {
    const b = banc([heros('a', 'argent', 4)], {});
    verserEnBourse(b.getState, b.setState, 'a', fromBrass(100 * PISTOLE));
    achat(b, 'a', PISTOLE);
    jours(b, 9);
    expect(heroDe(b, 'a').trainDeVie).toBeUndefined();
    expect(offres(b)).toEqual([]);
    expect(pointsPerdus(heroDe(b, 'a'))).toBe(0);
  });

  it('`marche-tenir-comptes` actif : aucun compte, aucune offre', () => {
    const b = banc([heros('a', 'argent', 4)], { ...REGLE, 'marche-tenir-comptes': true });
    jours(b, 9);
    expect(heroDe(b, 'a').trainDeVie).toBeUndefined();
    expect(offres(b)).toEqual([]);
  });
});

describe('conserver les apparences — la semaine de 8 jours (LDB 57 l.36, EDO 84 l.13-22)', () => {
  it('Argent 4, 8 jours, 16 pistoles dépensées au marchand : semaine tenue, aucune offre', () => {
    const b = banc([heros('a', 'argent', 4)]);
    verserEnBourse(b.getState, b.setState, 'a', fromBrass(100 * PISTOLE));
    achat(b, 'a', 16 * PISTOLE);
    jours(b, 8);
    expect(offres(b)).toEqual([]);
    expect(heroDe(b, 'a').trainDeVie).toEqual({ semaine: 1, jours: 1, depense: 0 });
  });

  it('Argent 4, 5 pistoles : offre de 11 pistoles ; « Compléter » débite 11 et tient, sans compter pour la semaine suivante', () => {
    const b = banc([heros('a', 'argent', 4)]);
    verserEnBourse(b.getState, b.setState, 'a', fromBrass(100 * PISTOLE));
    achat(b, 'a', 5 * PISTOLE);
    jours(b, 8);
    const [offre] = offres(b);
    expect(offre.actorId).toBe('a');
    expect(offre.defaultChoice).toBeUndefined();
    expect(offre.options?.map((o) => o.key)).toEqual(['completer', 'renoncer']);
    expect(offre.options?.[0].label).toContain(formatMoney(fromBrass(11 * PISTOLE)));
    const avant = toBrass(bourseOf(heroDe(b, 'a')));
    regler(b, 'completer');
    expect(avant - toBrass(bourseOf(heroDe(b, 'a')))).toBe(11 * PISTOLE);
    expect(pointsPerdus(heroDe(b, 'a'))).toBe(0);
    expect(heroDe(b, 'a').trainDeVie).toEqual({ semaine: 1, jours: 1, depense: 0 });
  });

  it('« Renoncer » : Standing perçu −1 et son fait au journal', () => {
    const b = banc([heros('a', 'argent', 4)]);
    verserEnBourse(b.getState, b.setState, 'a', fromBrass(100 * PISTOLE));
    achat(b, 'a', 5 * PISTOLE);
    jours(b, 8);
    b.setState({ journal: [] });
    regler(b, 'renoncer');
    expect(actorStatus(heroDe(b, 'a'))).toEqual({ tier: 'argent', standing: 3 });
    expect(faitsDe(b.getState().journal)).toContainEqual({ genre: 'standing', cible: 'a', camp: 'groupe', valeur: -1, statut: { tier: 'argent', standing: 3 } });
    expect(heroDe(b, 'a').trainDeVie?.jugees).toBeUndefined();
  });

  it('bourse insuffisante : « Compléter » porte son refus, et la semaine reste à trancher', () => {
    const b = banc([heros('a', 'argent', 4)]);
    verserEnBourse(b.getState, b.setState, 'a', fromBrass(5 * PISTOLE));
    achat(b, 'a', 5 * PISTOLE);
    jours(b, 8);
    const [offre] = offres(b);
    expect(offre.options?.[0].refus).toEqual({ motif: 'bourseDuHerosInsuffisante', qui: nomDe(heroDe(b, 'a')), cout: fromBrass(11 * PISTOLE) });
    expect(offre.options?.[1].refus).toBeUndefined();
    expect(offre.chosen).toBeUndefined();
  });
});

describe('conserver les apparences — le temps qui passe', () => {
  it('semaine franchie dans `sleepParty` sur plusieurs nuits : toutes les nuits se jouent, puis l’offre s’ouvre, rien n’est tranché d’office', () => {
    const b = banc([heros('a', 'argent', 4)]);
    b.setState({ gameTime: 6 * MINUTES_PER_DAY, lastUpkeepDay: 5, lastNightDay: 5, party: [{ ...heros('a', 'argent', 4), trainDeVie: { semaine: 0, jours: 6, depense: 0 } }] });
    sleepParty(b.getState, b.setState, 4);
    expect(b.getState().lastUpkeepDay).toBe(9);
    const [offre] = offres(b);
    expect(offre.chosen).toBeUndefined();
    expect(heroDe(b, 'a').trainDeVie).toMatchObject({ semaine: 1, jugees: [{ semaine: 0, manque: 8 * 2 * PISTOLE }] });
  });

  it('arrivée de voyage qui franchit la semaine, achat avant l’entretien : la dépense entre dans la semaine jugée', () => {
    const b = banc([heros('a', 'argent', 4)]);
    verserEnBourse(b.getState, b.setState, 'a', fromBrass(100 * PISTOLE));
    b.getState().avancerLHorloge(8 * MINUTES_PER_DAY);
    achat(b, 'a', 16 * PISTOLE);
    runDailyUpkeep(b.getState, b.setState, { onDeferTest: () => {}, onContagion: () => {}, onCamp: () => {} });
    expect(heroDe(b, 'a').trainDeVie).toEqual({ semaine: 1, jours: 1, depense: 0 });
  });

  it('semaine mêlée (3 jours d’interlude puis 5 hors) : le seuil porte sur 5 jours ; semaine franchie dans l’interlude : non jugée', () => {
    const b = banc([heros('a', 'argent', 4)]);
    verserEnBourse(b.getState, b.setState, 'a', fromBrass(100 * PISTOLE));
    b.setState({ gameTime: 2 * MINUTES_PER_DAY });
    runDailyUpkeep(b.getState, b.setState, { fedDaily: 'offert', onDeferTest: () => {}, onContagion: () => {}, onCamp: () => {} });
    achat(b, 'a', 10 * PISTOLE);
    jours(b, 6);
    expect(offres(b)).toEqual([]);
    expect(heroDe(b, 'a').trainDeVie).toEqual({ semaine: 1, jours: 1, depense: 0 });

    b.setState({ gameTime: 16 * MINUTES_PER_DAY });
    runDailyUpkeep(b.getState, b.setState, { fedDaily: 'offert', onDeferTest: () => {}, onContagion: () => {}, onCamp: () => {} });
    expect(heroDe(b, 'a').trainDeVie).toEqual({ semaine: 2, jours: 0, depense: 0, veilleNourrie: true });
  });

  it('semaine vécue hors interlude, l’interlude commençant le jour qui la suit : la semaine est jugée sur son dernier jour', () => {
    const b = banc([heros('a', 'argent', 4)]);
    verserEnBourse(b.getState, b.setState, 'a', fromBrass(100 * PISTOLE));
    achat(b, 'a', 16 * PISTOLE);
    jours(b, 15);
    b.setState({ gameTime: 16 * MINUTES_PER_DAY });
    runDailyUpkeep(b.getState, b.setState, { fedDaily: 'offert', onDeferTest: () => {}, onContagion: () => {}, onCamp: () => {} });
    expect(heroDe(b, 'a').trainDeVie?.jugees).toEqual([{ semaine: 1, manque: 8 * 2 * PISTOLE }]);
  });

  it('semaine finie dans l’interlude, le jour qui la suit hors interlude : non jugée', () => {
    const b = banc([heros('a', 'argent', 4)]);
    verserEnBourse(b.getState, b.setState, 'a', fromBrass(100 * PISTOLE));
    achat(b, 'a', 16 * PISTOLE);
    jours(b, 12);
    b.setState({ gameTime: 15 * MINUTES_PER_DAY });
    runDailyUpkeep(b.getState, b.setState, { fedDaily: 'offert', onDeferTest: () => {}, onContagion: () => {}, onCamp: () => {} });
    jours(b, 1);
    expect(offres(b)).toEqual([]);
    expect(heroDe(b, 'a').trainDeVie).toEqual({ semaine: 2, jours: 1, depense: 0 });
  });

  it('jour de dette sans Test d’entretien : le bilan du jour est révélé, puis le règlement s’offre', () => {
    const b = banc([heros('a', 'argent', 4)]);
    jours(b, 7);
    draineEtapes(b.getState, 20);
    jours(b, 1);
    const etapes = b.getState().pendingCascade?.participants ?? [];
    expect(etapes.map((e) => e.kind === 'reglementDuTrainDeVie')).toEqual([false, true]);
    expect(etapes[0]!.reveal?.lines.length).toBeGreaterThan(0);
  });

  it('cascade de la dette suspendue puis temps qui passe : la dette n’est pas offerte deux fois', () => {
    const b = banc([heros('a', 'argent', 4)]);
    jours(b, 8);
    expect(offres(b)).toHaveLength(1);
    suspendActiveCascade(b.getState, b.setState);
    jours(b, 1);
    const ouvertes = [b.getState().pendingCascade, ...b.getState().suspendedCascades].flatMap((c) => c?.participants ?? []);
    expect(ouvertes.filter((e) => e.kind === 'reglementDuTrainDeVie')).toHaveLength(1);
  });
});

describe('conserver les apparences — qui dépense pour qui (LDB 57 l.30-36)', () => {
  it('auberge payée par un seul héros pour le groupe : chaque héros compte sa part (`partsDuRepos`)', () => {
    const b = banc([heros('a', 'argent', 4), heros('b', 'argent', 4)]);
    b.setState({ scene: emptyScene('scene-test', 10, 10), pendingRest: null });
    verserEnBourse(b.getState, b.setState, 'a', fromBrass(100 * PISTOLE));
    b.getState().offrirLeRepos({ lieu: { nom: fixtureText('Ici') }, places: { auberge: true, camp: true } });
    const parts = partsDuRepos(b.getState().pendingRest!, b.getState().party);
    const avant = toBrass(partyMoneyTotal(b.getState));
    b.getState().fenetreValider('repos');
    const paye = avant - toBrass(partyMoneyTotal(b.getState));
    expect(paye).toBeGreaterThan(0);
    expect(toBrass(bourseOf(heroDe(b, 'b')))).toBe(0);
    for (const id of ['a', 'b']) expect(heroDe(b, id).trainDeVie?.depense).toBe(toBrass(parts[id]!));
  });

  it('soins : la dépense compte au patient, pas au payeur', () => {
    const b = banc([heros('a', 'argent', 4), heros('b', 'argent', 4)]);
    verserEnBourse(b.getState, b.setState, 'a', fromBrass(100 * PISTOLE));
    const soins = { motif: 'soins' as const, source: SOURCE_DE_TEST, beneficiaires: { b: fromBrass(3 * PISTOLE) } };
    payFromGroup(b.getState, b.setState, fromBrass(3 * PISTOLE), soins);
    expect(heroDe(b, 'b').trainDeVie?.depense).toBe(3 * PISTOLE);
    expect(heroDe(b, 'a').trainDeVie).toBeUndefined();
  });

  it('motifs hors train de vie (cargaison, mise de jeu, service) : ne comptent pas', () => {
    const b = banc([heros('a', 'argent', 4)]);
    verserEnBourse(b.getState, b.setState, 'a', fromBrass(100 * PISTOLE));
    payFromGroup(b.getState, b.setState, fromBrass(PISTOLE), { motif: 'cargaison', source: SOURCE_DE_TEST });
    debitBourse(b.getState, b.setState, 'a', fromBrass(PISTOLE), { motif: 'jeuDeTaverne', source: SOURCE_DE_TEST });
    payFromGroup(b.getState, b.setState, fromBrass(PISTOLE), { motif: 'service', source: SOURCE_DE_TEST });
    expect(heroDe(b, 'a').trainDeVie).toBeUndefined();
  });
});

describe('conserver les apparences — chaque dépense datée de son jour (LDB 57 l.36 ; MyEdO/game#7129)', () => {
  /** `a`, Argent 4, au jour 0 à midi, sa bourse à `jours` jours de son Statut, au repos de 12 nuits payé par sa compagnie. */
  function douzeNuitsPayees(jours: number) {
    const b = banc([heros('a', 'argent', 4)]);
    b.setState({ gameTime: 12 * 60, lastUpkeepDay: 0, lastNightDay: 0 });
    const cout = coutDUnJour(heroDe(b, 'a'), b.getState().catalogue);
    verserEnBourse(b.getState, b.setState, 'a', fromBrass(jours * cout));
    sleepParty(b.getState, b.setState, 12, { fedDaily: 'paye' });
    return { b, cout };
  }

  it('12 jours payés : la semaine 0 tenue, la semaine 1 porte la dépense de ses seuls jours', () => {
    const { b, cout } = douzeNuitsPayees(12);
    expect(offres(b)).toEqual([]);
    expect(heroDe(b, 'a').trainDeVie).toEqual({ semaine: 1, jours: 5, depense: 5 * cout });
  });

  it('4 jours payés sur 12 : la semaine 0 jugée sur ses 3 jours impayés, la semaine 1 sans dépense', () => {
    const { b, cout } = douzeNuitsPayees(4);
    expect(heroDe(b, 'a').trainDeVie).toEqual({ semaine: 1, jours: 5, depense: 0, jugees: [{ semaine: 0, manque: 3 * cout }] });
  });

  it.each(['4e', '5e'] as const)('[%s] 3 nuits d’auberge payées d’avance depuis le jour 6 : chaque nuit compte au jour qu’elle ouvre, une fois', (coeur) => {
    const b = banc([{ ...heros('a', 'argent', 4), trainDeVie: { semaine: 0, jours: 6, depense: 0 } }], REGLE, coeur);
    b.setState({ scene: emptyScene('scene-test', 10, 10), pendingRest: null, gameTime: 6 * MINUTES_PER_DAY + 20 * 60, lastUpkeepDay: 6, lastNightDay: 6 });
    verserEnBourse(b.getState, b.setState, 'a', fromBrass(100 * PISTOLE));
    b.getState().offrirLeRepos({ lieu: { nom: fixtureText('Ici') }, places: { auberge: true, camp: true } });
    b.setState({ pendingRest: { ...b.getState().pendingRest!, jours: 3 } });
    const nuit = toBrass(partsDuRepos({ ...b.getState().pendingRest!, jours: 1 }, b.getState().party).a!);
    b.getState().fenetreValider('repos');
    const offertes: unknown[] = [];
    draineEtapes(b.getState, 40, undefined, (e) => {
      if (e.kind !== 'reglementDuTrainDeVie') return undefined;
      offertes.push(heroDe(b, 'a').trainDeVie?.jugees);
      return 'completer';
    });
    expect(nuit).toBeGreaterThan(0);
    expect(offertes).toEqual([[{ semaine: 0, manque: 7 * coutDUnJour(heroDe(b, 'a'), b.getState().catalogue) - nuit }]]);
    expect(heroDe(b, 'a').trainDeVie).toMatchObject({ semaine: 1, jours: 2, depense: 2 * nuit });
  });

  it('nuit d’auberge commencée à 2 h du jour 7, sans jour franchi : elle compte à la semaine ouverte', () => {
    const b = banc([{ ...heros('a', 'argent', 4), trainDeVie: { semaine: 0, jours: 7, depense: 0 } }]);
    b.setState({ scene: emptyScene('scene-test', 10, 10), pendingRest: null, gameTime: 7 * MINUTES_PER_DAY + 2 * 60, lastUpkeepDay: 7, lastNightDay: 6 });
    verserEnBourse(b.getState, b.setState, 'a', fromBrass(100 * PISTOLE));
    b.getState().offrirLeRepos({ lieu: { nom: fixtureText('Ici') }, places: { auberge: true, camp: true } });
    const nuit = toBrass(partsDuRepos(b.getState().pendingRest!, b.getState().party).a!);
    b.getState().fenetreValider('repos');
    draineEtapes(b.getState, 40);
    expect(nuit).toBeGreaterThan(0);
    expect(b.getState().lastUpkeepDay).toBe(7);
    expect(heroDe(b, 'a').trainDeVie).toEqual({ semaine: 0, jours: 7, depense: nuit });
  });
});

describe('conserver les apparences — le Standing perçu (LDB 08 l.97-101)', () => {
  it('semaine tenue après une perte : le Standing est rendu', () => {
    const b = banc([heros('a', 'argent', 4)]);
    verserEnBourse(b.getState, b.setState, 'a', fromBrass(100 * PISTOLE));
    jours(b, 8);
    regler(b, 'renoncer');
    expect(actorStatus(heroDe(b, 'a'))).toEqual({ tier: 'argent', standing: 3 });
    achat(b, 'a', 16 * PISTOLE);
    b.setState({ journal: [] });
    jours(b, 8);
    expect(offres(b)).toEqual([]);
    expect(actorStatus(heroDe(b, 'a'))).toEqual({ tier: 'argent', standing: 4 });
    expect(heroDe(b, 'a').activeEffects?.some((e) => e.effectId === 'apparences')).toBe(false);
    expect(faitsDe(b.getState().journal)).toContainEqual({ genre: 'standing', cible: 'a', camp: 'groupe', valeur: 1, statut: { tier: 'argent', standing: 4 } });
  });

  it('semaine manquée en attente, semaine suivante tenue, puis « Renoncer » : la perte s’applique avant le regain', () => {
    const b = banc([heros('a', 'argent', 4)]);
    verserEnBourse(b.getState, b.setState, 'a', fromBrass(100 * PISTOLE));
    jours(b, 8);
    suspendActiveCascade(b.getState, b.setState);
    achat(b, 'a', 16 * PISTOLE);
    jours(b, 8);
    expect(heroDe(b, 'a').trainDeVie?.jugees).toEqual([{ semaine: 0, manque: 8 * 2 * PISTOLE }, { semaine: 1 }]);
    draineEtapes(b.getState, 20);
    resumeSuspendedCascade(b.getState, b.setState);
    regler(b, 'renoncer');
    expect(pointsPerdus(heroDe(b, 'a'))).toBe(0);
    expect(actorStatus(heroDe(b, 'a'))).toEqual({ tier: 'argent', standing: 4 });
    expect(heroDe(b, 'a').trainDeVie?.jugees).toBeUndefined();
  });

  it('plancher Bronze 0 : Bronze 2, 5 semaines manquées, 2 Points perdus au plus', () => {
    const b = banc([heros('a', 'bronze', 2)]);
    for (let semaine = 0; semaine < 5; semaine++) {
      jours(b, 8);
      regler(b, 'renoncer');
    }
    expect(pointsPerdus(heroDe(b, 'a'))).toBe(2);
    expect(actorStatus(heroDe(b, 'a'))).toEqual({ tier: 'bronze', standing: 0 });
  });

  it('Standing 1 : l’Échelon baisse de 1, Standing 5', () => {
    const b = banc([heros('a', 'argent', 1)]);
    jours(b, 8);
    regler(b, 'renoncer');
    expect(actorStatus(heroDe(b, 'a'))).toEqual({ tier: 'bronze', standing: 5 });
  });

  it('héros 5e dans un groupe 4e : jamais d’offre', () => {
    const b = banc([heros('a', 'argent', 4), heros('e', 'argent', 4, { progression: '5e' })]);
    jours(b, 8);
    expect(offres(b).map((e) => e.actorId)).toEqual(['a']);
    expect(heroDe(b, 'e').trainDeVie).toBeUndefined();
  });
});

describe('conserver les apparences — sauvegarde', () => {
  it('au milieu d’une semaine, et avec une dette en attente : le compte et la dette survivent', () => {
    const b = banc([heros('a', 'argent', 4)]);
    verserEnBourse(b.getState, b.setState, 'a', fromBrass(100 * PISTOLE));
    jours(b, 8);
    achat(b, 'a', 3 * PISTOLE);
    const compte = heroDe(b, 'a').trainDeVie;
    expect(compte).toMatchObject({ semaine: 1, depense: 3 * PISTOLE, jugees: [{ semaine: 0 }] });
    const lue = lireSave(exporterLaSauvegarde(snapshotSave(b.getState(), 'x')), null);
    if (typeof lue === 'string') throw new Error(lue);
    expect(chargerLaSave(lue).etat.party[0].trainDeVie).toEqual(compte);
  });
});

describe('un nouveau Statut, peu à peu (GMB 33 l.31-33)', () => {
  const PEU_A_PEU: JeuDeRegles = { ...REGLE, 'statut-peu-a-peu': true };
  /** Le héros au Statut `de`, entré dans une Carrière au Statut `vers` sous les règles `regles`. */
  function entre(de: [StatusTier, number], vers: [StatusTier, number], regles: JeuDeRegles, coeur: Coeur = '4e') {
    const cat = composerLeJeu({ regles, coeur }), h = heros('a', ...de), { career, careerLevel } = carriereAuStatut(...vers);
    poserLaCarriere(h, career, careerLevel, cat);
    return { h, cat, statut: () => actorStatus(h, cat) };
  }

  it('le héros garde son Statut, et monte d’un Point par semaine tenue jusqu’à celui de sa Carrière', () => {
    const { h, cat, statut } = entre(['argent', 4], ['or', 1], PEU_A_PEU);
    const vus = [statut()];
    for (let i = 0; i < 3; i++) { h.activeEffects = effetsApresLaSemaine(h, true, cat) ?? h.activeEffects; vus.push(statut()); }
    expect(vus).toEqual([{ tier: 'argent', standing: 4 }, { tier: 'argent', standing: 5 }, { tier: 'or', standing: 1 }, { tier: 'or', standing: 1 }]);
  });

  it('une Carrière de moindre Statut le borne aussitôt', () => {
    expect(entre(['or', 1], ['argent', 2], PEU_A_PEU).statut()).toEqual({ tier: 'argent', standing: 2 });
  });

  it('la redescente faute de Revenus ne reprend que ce qui dépasse le Niveau rendu', () => {
    const cat = composerLeJeu({ regles: PEU_A_PEU, coeur: '4e' }), h = combattantDeTest({ id: 'a', label: 'a', camp: 'groupe', career: 'noble', careerLevel: 2 });
    poserLaCarriere(h, 'noble', 3, cat);
    const b = ouvrirLeBanc({ catalogue: cat }), avant = actorStatus(h, cat);
    b.setState({ party: [h] });
    b.getState().ouvrirLInterlude(1);
    draineCascade(b.getState);
    b.getState().fenetreValider('interlude');
    expect(heroDe(b, 'a').careerLevel).toBe(2);
    expect(actorStatus(heroDe(b, 'a'), cat)).toEqual(avant);
  });

  it('un héros recruté au Niveau 3 entre au Statut de ce Niveau', () => {
    const b = ouvrirLeBanc({ catalogue: composerLeJeu({ regles: PEU_A_PEU, coeur: '4e' }) }), cat = b.getState().catalogue;
    const brouillon = brouillonAuxJets(withCareer(withSpecies({ ...newDraft(4242, cat), procedure: '4e' }, 'humains-reiklander'), 'noble'), 'presentation', cat);
    b.getState().recruterLeHeros(auxDesDuPlan({ brouillon, id: 'n3', niveau: 3 }, 'n3', b.getState().leverLeTirage, cat));
    const h = heroDe(b, 'n3');
    expect(h.careerLevel).toBe(3);
    expect(pointsPerdus(h)).toBe(0);
  });

  it.each([['règle éteinte', REGLE, '4e'], ['« Conserver les apparences » éteinte', { 'statut-peu-a-peu': true }, '4e'], ['règle absente du cœur 5e', REGLE, '5e']] as const)('%s : le Statut de la Carrière vaut dès le changement', (_, regles, coeur) => {
    expect(entre(['argent', 4], ['or', 1], regles, coeur).statut()).toEqual({ tier: 'or', standing: 1 });
  });
});
