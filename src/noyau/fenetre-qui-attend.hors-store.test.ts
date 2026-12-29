/**
 * Ce qui attend le joueur appartient à la partie, pas à la scène (#4123) : un geste d'exploration ne passe pas devant une
 * fenêtre ouverte, un changement de scène la laisse où elle est, et la sauvegarde porte ce que le prochain bilan dira (#5159).
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { ciblePsy } from '../engine/psych/ciblage';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { fixtureText } from '../i18n/fixtureText';
import type { Effect, FlowDeScene } from '../data/schemas/defs-scenes/effets';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { avanceEtapeCascade } from './cascade.testkit';
import { applyEffects } from './effets/effets';
import { avecRencontres } from './monde/encounterAuthoring';
import { emptyScene, type Scene } from './monde/scene';
import type { PendingCascade } from './pendings/cascade';
import { checkBattleOver } from './combat/finDeCombat';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { gesteDuRepos } from './restFlow';
import { runDailyUpkeep } from './upkeep';
import type { WorldMap } from './worldMap';

let banc: Banc;
const get = () => banc.getState();
const ouvrir = (): void => { banc = ouvrirLeBanc({ catalogue: catalogueDuBanc({ 'priere-petites': true }) }); };
beforeEach(ouvrir);

const effet = (e: Effect): FlowDeScene => ({ kind: 'effet', effet: e });
const VERS_SB: Effect = { type: 'transition', scene: { id: 'sb' } };
const FROID: Effect = { type: 'exposureNight', kind: 'froid', count: 2, target: 'groupe' };
const COMBAT: Effect = { type: 'startCombat', encounter: { id: 'enc' } };
const POURSUITE: Effect = { type: 'startPursuit', partyRole: 'fleeing', distance: 4, skill: { id: 'athletisme' }, foes: [{ id: 'gobelin' }] };

const PRIERE: Effect = { type: 'petitePriere', heroId: 'h', reward: { kind: 'choix', invite: 'Prier encore', options: [{ id: 'oui', label: 'Oui', flow: { kind: 'sequence', etapes: [] } }, { id: 'non', label: 'Non', flow: { kind: 'sequence', etapes: [] } }] } };

const scene = (id: string, plus: Partial<Scene> = {}): Scene => ({
  ...avecRencontres(emptyScene('scene-test', 10, 10), [{ id: 'enc', enemies: [{ statblock: { type: 'statblock', label: 'Brigand', char: { 'capacite-de-combat': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, B: 8 } }, pos: { x: 5, y: 5 } }] }]),
  id, label: id, ...plus,
});

const carte = (perils: { label: string; chance: number; effects: Effect[] }[]): WorldMap => ({
  id: 'carte', label: 'Carte',
  places: [
    { id: lieuDeTest('pa'), label: 'A', pos: { x: 20, y: 50 }, scene: { id: 'sa' } },
    { id: lieuDeTest('pb'), label: 'B', pos: { x: 70, y: 40 }, scene: { id: 'sb' } },
  ],
  routes: [{ id: 'r1', a: { id: lieuDeTest('pa') }, b: { id: lieuDeTest('pb') }, km: 30, modes: ['pied'], perilDie: 0, perils }],
});

const poser = ({ sa = {}, sb = {}, perils = [] }: { sa?: Partial<Scene>; sb?: Partial<Scene>; perils?: Parameters<typeof carte>[0] } = {}): void => {
  banc.setState({ party: [combattantDeTest({ id: 'h', label: 'Hilda', kind: 'heros', skills: [{ id: 'priere', characteristic: 'sociabilite', advances: 200 }], items: [1, 2, 3].map((n) => ({ ...itemFromTrappingById('ration', idsDeTest)!, uid: `r${n}`, enc: 0 })) })] });
  get().chargerLeProjet({ scenes: [scene('sa', sa), scene('sb', sb)], entryId: 'sa', worldMap: carte(perils), projet: null });
  get().ensemencerLeTirage(1);
};
/** Part pour un jour de route dont le péril joue `effects`, jusqu'au bilan de sa journée. */
const auBilanDuJour = (effects: Effect[]): void => {
  poser({ perils: [{ label: 'Péril', chance: 100, effects }] });
  get().partirEnVoyage('r1', 'pied');
  get().jetLancer('cascade');
  banc.reprendreTout();
  expect(get().pendingCascade, 'prémisse : la journée est à son bilan').toMatchObject({ purpose: 'travelDay', cursor: 2 });
};
const validerEtFermer = (): void => { get().jetValider('cascade'); get().fenetreFermer('cascade'); };
const resume = (c: PendingCascade) => ({ titre: c.title, etapes: c.participants.map((p) => p.kind), curseur: c.cursor });
const slot = () => { const c = get().pendingCascade; return c && resume(c); };

describe('un geste d’exploration ne passe pas devant la fenêtre qui attend (#4123)', () => {
  const GESTES: { geste: string; jouer: () => void }[] = [
    { geste: 'ouvrirLeRepos', jouer: () => get().ouvrirLeRepos() },
    { geste: 'reprendreLeVoyage', jouer: () => get().reprendreLeVoyage() },
  ];
  for (const { geste, jouer } of GESTES) it(`\`${geste}\` au bilan d’un jour de route : refusé, le jour compté et la halte ouverte à sa clôture, une fois`, () => {
    auBilanDuJour([{ type: 'journal', desc: fixtureText('péril') }]);
    jouer();
    expect(get().refus?.raison).toEqual({ motif: 'mainTenue' });
    expect([get().pendingRest, get().travelPlan?.log]).toEqual([null, undefined]);
    validerEtFermer();
    expect(get().pendingCascade).toBeNull();
    expect(get().travelPlan?.log).toHaveLength(1);
    expect(get().pendingRest?.travelHalt).toBe(true);
  });

  it('l’offre du repos dit le même refus que son verbe', () => {
    auBilanDuJour([{ type: 'journal', desc: fixtureText('péril') }]);
    expect(gesteDuRepos(get()).refus).toEqual({ motif: 'mainTenue' });
  });

  it('le groupe marche, puis attend sous une séquence ouverte', () => {
    poser();
    const depart = get().partyPos;
    get().avancerDUnPas('avant');
    const apres = get().partyPos;
    expect(apres, 'prémisse : le pas est ouvert').not.toEqual(depart);
    applyEffects(banc.getState, banc.setState, [FROID]);
    get().avancerDUnPas('avant');
    expect(get().partyPos).toEqual(apres);
  });

  it('une nuit qu’un péril a ouverte devient la halte du jour : le jour compté, ses lits et ses jours gardés', () => {
    auBilanDuJour([{ type: 'rest', lodging: 'maison', jours: 2 }]);
    const nuit = get().pendingRest!;
    validerEtFermer();
    expect(get().travelPlan?.log).toHaveLength(1);
    expect(get().pendingRest).toEqual({ ...nuit, travelHalt: true, travelMarch: get().pendingRest!.travelMarch });
  });
});

it('ni la porte, ni la fouille, ni le clic d’une case ne passent devant une séquence ouverte, et aucun geste ne reste armé (#4123)', () => {
  poser({ sa: { entities: [{ id: 'coffre', kind: 'prop', label: 'Coffre', decor: { id: 'coffre' }, pos: { x: 6, y: 6 }, usable: { actions: [{ id: 'ouvrir', label: 'Ouvrir', flow: effet({ type: 'setFlag', flag: 'ouvert' }) }] } }] } });
  applyEffects(banc.getState, banc.setState, [FROID]);
  const [lieu, heure] = [get().partyPos, get().gameTime];
  for (const jouer of [() => get().actionnerLaPorte('porte' as never), () => get().fouillerLaPiece(), () => get().cliquerLaCase({ x: 6, y: 6 }, 'coffre')]) {
    banc.setState({ refus: null });
    jouer();
    expect(get().refus?.raison).toEqual({ motif: 'mainTenue' });
  }
  expect([get().partyPos, get().gameTime, get().pendingInteract, get().suspendedCascades]).toEqual([lieu, heure, null, []]);
});

describe('un changement de scène laisse au joueur ce qui l’attend (#4123)', () => {
  const FENETRES: { nom: string; ouvre: Effect }[] = [
    { nom: 'une nuit de froid', ouvre: FROID },
    { nom: 'une eau souillée', ouvre: { type: 'waterExposure', mode: 'ingestion', target: 'heros' } },
    { nom: 'une poursuite', ouvre: POURSUITE },
    { nom: 'une prière au choix, tenue par le pilote immédiat,', ouvre: PRIERE },
  ];
  for (const { nom, ouvre } of FENETRES) it(`${nom} ouverte juste avant : la même séquence tient le slot dans la scène d’arrivée`, () => {
    poser();
    applyEffects(banc.getState, banc.setState, [ouvre]);
    const [sansSortie, etat] = [slot(), get().sequence];
    expect(sansSortie, 'prémisse : la fenêtre s’ouvre').not.toBeNull();
    ouvrir();
    poser();
    for (const e of [ouvre, VERS_SB]) applyEffects(banc.getState, banc.setState, [e]);
    expect(get().scene?.id).toBe('sb');
    expect(slot()).toEqual(sansSortie);
    expect(get().sequence?.definition).toBe(etat?.definition);
    expect(get().suspendedCascades).toEqual([]);
  });

  it('par une réplique de dialogue', () => {
    poser({ sa: { dialogues: [{ id: 'd', start: { id: 'n' }, nodes: [{ id: 'n', desc: fixtureText('Au bord de l’eau'), choix: [{ id: 'partir', label: 'Partir', flow: { kind: 'sequence', etapes: [effet(FROID), effet(VERS_SB)] } }] }] }] } });
    applyEffects(banc.getState, banc.setState, [{ type: 'startDialogue', dialogue: { id: 'd' } }]);
    get().fenetreChoisir('dialogue', 'reponse', 'partir');
    expect([get().scene?.id, slot()?.etapes, get().suspendedCascades]).toEqual(['sb', ['exposition-nocturne'], []]);
  });

  it('la carte d’entrée de la scène d’arrivée passe devant, puis rend la séquence, une fois', () => {
    poser({ sb: { startMessage: { texte: fixtureText('La grange') } } });
    applyEffects(banc.getState, banc.setState, [FROID, VERS_SB]);
    expect([slot()?.etapes, get().suspendedCascades.length]).toEqual([['entreeEnScene'], 1]);
    avanceEtapeCascade(banc.getState);
    expect([slot()?.etapes, get().suspendedCascades]).toEqual([['exposition-nocturne'], []]);
  });

  it('la carte d’entrée d’une scène quittée part avec elle, au slot', () => {
    poser({ sb: { startMessage: { texte: fixtureText('La grange') } } });
    applyEffects(banc.getState, banc.setState, [VERS_SB]);
    expect(slot()?.etapes, 'prémisse : la carte de `sb` attend').toEqual(['entreeEnScene']);
    get().quitterLaScene('sa');
    expect([get().scene?.id, slot(), get().suspendedCascades]).toEqual(['sa', null, []]);
  });

  it('deux sorties de suite : la carte de la première part, la séquence revient', () => {
    poser({ sb: { startMessage: { texte: fixtureText('La grange') } } });
    applyEffects(banc.getState, banc.setState, [FROID, VERS_SB, { type: 'transition', scene: { id: 'sa' } }]);
    expect([get().scene?.id, slot()?.etapes, get().suspendedCascades]).toEqual(['sa', ['exposition-nocturne'], []]);
  });

  it('les Tests de Sang-froid de la scène d’arrivée se jouent devant elle, puis elle revient', () => {
    poser({ sb: { entities: [{ id: 'arai', kind: 'personnage', pos: { x: 3, y: 3 }, statblock: { type: 'statblock', label: 'Araignée', char: { B: 10 }, groupes: ['bete'] } as never }] } });
    banc.setState((s) => ({ party: s.party.map((h) => ({ ...h, psychTraits: [{ type: 'phobie', cible: ciblePsy.groupe('bete'), indice: 1 }] })) }));
    applyEffects(banc.getState, banc.setState, [FROID, VERS_SB]);
    expect([slot()?.etapes, get().suspendedCascades.map((c) => c.participants.map((p) => p.kind))]).toEqual([['psychologieDeRencontre'], [['exposition-nocturne']]]);
    avanceEtapeCascade(banc.getState);
    if (get().pendingCascade?.participants[0]?.kind === 'psychologieDeRencontre') get().fenetreFermer('cascade');
    expect([slot()?.etapes, get().suspendedCascades]).toEqual([['exposition-nocturne'], []]);
  });

  for (const { nom, ouvre } of FENETRES) it(`${nom} ouverte avant une sortie que suit un combat : elle attend sous lui, dans la scène d’arrivée`, () => {
    poser();
    applyEffects(banc.getState, banc.setState, [ouvre]);
    const seule = slot();
    ouvrir();
    poser();
    for (const suite of [[ouvre], [VERS_SB, COMBAT]]) applyEffects(banc.getState, banc.setState, suite);
    expect([get().scene?.id, get().mode]).toEqual(['sb', 'battle']);
    expect(get().suspendedCascades.map(resume)).toContainEqual(seule);
    expect(get().suspendedCascades).toHaveLength(1);
  });

  for (const { nom, suite, arrivee } of [
    { nom: 'change de scène puis relance un combat', suite: [VERS_SB, COMBAT], arrivee: 'sb' },
    { nom: 'relance un combat', suite: [COMBAT], arrivee: 'sa' },
  ]) it(`une victoire qui ${nom} : le jour de route attend sous le second combat, et se clôt après lui`, () => {
    const jouerLeSlot = (): void => { for (let k = 0; k < 6 && get().pendingCascade; k++) { get().jetLancer('cascade'); validerEtFermer(); } };
    const gagner = (): void => {
      jouerLeSlot();
      banc.setState((s) => ({ pendingRoundStart: null, battle: { ...s.battle!, combatants: s.battle!.combatants.map((c) => c.kind === 'heros' ? c : { ...c, dead: true, wounds: { ...c.wounds, current: 0 } }) } }));
      checkBattleOver(banc.getState, banc.setState);
      jouerLeSlot();
      expect(get().pendingVictory, 'prémisse : le combat est gagné').not.toBeNull();
      get().fenetreFermer('victoire');
    };
    const { encounters } = scene('sa');
    poser({ sa: { encounters: encounters!.map((e) => ({ ...e, onVictory: { kind: 'sequence', etapes: suite.map(effet) } })) }, perils: [{ label: 'Péril', chance: 100, effects: [COMBAT] }] });
    get().partirEnVoyage('r1', 'pied');
    get().jetLancer('cascade');
    banc.reprendreTout();
    const jour = get().suspendedCascades.map(resume);
    expect([jour.length, get().mode], 'prémisse : le jour attend sous le combat du péril').toEqual([1, 'battle']);
    gagner();
    expect([get().scene?.id, get().mode, get().suspendedCascades.map(resume), get().travelRecap]).toEqual([arrivee, 'battle', jour, null]);
    banc.setState((s) => ({ battle: { ...s.battle!, onVictory: undefined } }) as never);
    gagner();
    expect([get().battle, get().suspendedCascades]).toEqual([null, []]);
    expect(get().travelPlan?.land).toBeUndefined();
  });

  it('un effet programmé qui change de scène au franchissement d’un Round quitte le combat, clos sans issue', () => {
    poser();
    get().lancerLeCombat('enc');
    banc.setState((s) => ({ scheduledEffects: [{ executeAt: s.gameTime + 1, flow: effet(VERS_SB) }] }) as never);
    get().avancerLHorloge(1);
    expect([get().scene?.id, get().battle, get().mode, get().scheduledEffects]).toEqual(['sb', null, 'exploration', []]);
    expect([get().pendingRoundStart, get().suspendedCascades]).toEqual([null, []]);
  });
});

it('une réplique qui mène à un autre nœud laisse la conversation que son Effet a ouverte (#4123)', () => {
  const noeud = (id: string, choix: Scene['dialogues'][number]['nodes'][number]['choix'] = []) => ({ id, desc: fixtureText(id), choix });
  poser({ sa: { dialogues: [
    { id: 'd', start: { id: 'n' }, nodes: [noeud('n', [{ id: 'suivre', label: 'Suivre', next: { id: 'fin' }, flow: effet({ type: 'startDialogue', dialogue: { id: 'autre' } }) }]), noeud('fin')] },
    { id: 'autre', start: { id: 'n' }, nodes: [noeud('n')] },
  ] } });
  applyEffects(banc.getState, banc.setState, [{ type: 'startDialogue', dialogue: { id: 'd' } }]);
  get().fenetreChoisir('dialogue', 'reponse', 'suivre');
  expect([get().dialogue?.dialogue.id, get().dialogue?.nodeId]).toEqual(['autre', 'n']);
});

describe('la sauvegarde porte les lignes que le prochain bilan dira (#5159)', () => {
  it('un effet dissipé par l’horloge avant la sauvegarde se lit au bilan de la partie rechargée', () => {
    poser();
    const bilan = () => runDailyUpkeep(banc.getState, banc.setState, { onDeferTest: () => {}, onContagion: () => {}, onCamp: () => {} });
    banc.setState((x) => ({ party: x.party.map((h) => ({ ...h, activeEffects: [{ label: 'Onguent', bonus: 0, duration: { scale: 'clock', until: x.gameTime + 60 } }] })) }));
    get().avancerLHorloge(120);
    const lignes = get().dissipationsDHorloge;
    expect(lignes, 'prémisse : une ligne attend son bilan').not.toEqual([]);
    const save = sauverLeBanc(banc);
    ouvrir();
    chargerSurLeBanc(banc, save);
    expect(get().dissipationsDHorloge).toEqual(lignes);
    get().avancerLHorloge(24 * 60);
    expect(bilan()).toEqual(expect.arrayContaining(lignes));
    expect(get().dissipationsDHorloge).toEqual([]);
  });
});
