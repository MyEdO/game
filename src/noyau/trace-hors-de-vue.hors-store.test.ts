/**
 * L'ENTRÉE D'UN DÉ NE NOMME PAS UN COMBATTANT HORS DE VUE (#4017) : `CampDuJet.nom` s'écrit par `nomDe`, comme
 * `OpposedFreeze.attackerName` ; le refus d'un geste après une Approche ratée nomme sa source par `nomDe`, celle d'un rechargement (entrée `recharge`) son porteur, celle d'une Peur surmontée sa source. `siege-enceinte` pose au départ des assaillants que la muraille cache au groupe, d'autres qu'il voit.
 */
import { describe, expect, it } from 'vitest';
import { ouvrirLeBanc } from './banc.testkit';
import { lancerLeScenario } from './lancementDeScenario';
import { caseEnVue, combattantEnVue } from './visionDuGroupe';
import { discTiles, sceneZonesToBattle } from './monde/zones';
import { isStructure } from '../engine/structures';
import { resolveActGates } from './combat/turnHooks';
import { resolveFlowTest, runCombatFlow } from './combat/triggeredTest';
import { jetsEnVue } from './jetsEnVue';
import { openAttackCascade, openRoundEndCascade, ouvrirLaRecharge, retenuParLaPeur } from './combatFlow';
import { avanceEtapeCascade, draineCascade, draineEtLit } from './cascade.testkit';
import { garanti } from '../lib/garanti';
import { texteRedige } from '../hote/journal.testkit';
import { EMPTY_FLOW, type Flow } from '../engine/flowCore';
import { lancementDuScenario } from '../scenes/test-scenarios/_shared';
import { testScenarios } from '../scenes/test-scenarios/index';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { t } from '../i18n';
import { nomDe } from '../engine/nom';
import type { Jeu } from './etat';
import { personneDuDecideurAuto, personnesCandidates } from './personneChoisie';
import { ciblePsy } from '../engine/psych/ciblage';
import { actorIn } from './monde/combatants';
import { emptyScene, type SceneEntity } from './monde/scene';
import { groupeDeScenario } from '../scenes/test-scenarios/_heros';
import type { Combatant } from '../engine/types';
import { fenetreDAttaque } from './fenetreDAttaque';
import { depotEnVue } from './interludeEnVue';
import { createHero } from '../engine/character';
import { fromBrass } from '../engine/money';
import { applyShipManeuver, rollShipManeuver } from './shipManeuver';
import { psychologiesEclipsees, type PsychAffliction } from '../engine/psychology';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { nomDIndividu } from './monde/sceneNpc';
import { applyZoneCrossings } from './combatPlacement';
import { fixtureText } from '../i18n/fixtureText';
import { enTeteDuPorteur, ficheDuPorteur } from './ficheDuPorteur';
import { texteOuNomDe } from '../engine/journal.testkit';
import type { EntreeDuJournal } from '../engine/journal';
import { drFixe } from '../engine/tests.testkit';

const INCONNU = t('vision.horsDeVue');

/** Le banc sur `siege-enceinte`, un assaillant hors de vue et un en vue. */
function siege() {
  const banc = ouvrirLeBanc();
  lancerLeScenario(banc.getState, banc.setState, lancementDuScenario(testScenarios.find((s) => s.id === 'siege-enceinte')!, idsDeTest, banc.getState().catalogue));
  const etat = banc.getState() as unknown as Jeu;
  const ennemis = etat.battle!.combatants.filter((c) => c.kind === 'ennemi');
  const cache = ennemis.find((c) => !combattantEnVue(etat, c));
  const vu = ennemis.find((c) => combattantEnVue(etat, c));
  expect(cache, 'un assaillant hors de vue').toBeDefined();
  expect(vu, 'un assaillant en vue').toBeDefined();
  return { banc, cache: cache!, vu: vu! };
}

/** L'entrée du Test d'agir (`resolveActGates`) que `c` jette sous un effet qui l'exige. */
function entreeDuTestDAgir(banc: ReturnType<typeof siege>['banc'], c: Combatant): EntreeDuJournal {
  c.activeEffects = [{ label: 'Racine de mandragore', bonus: 0, duration: { scale: 'clock', until: 99999 }, testDAgir: { characteristic: 'force-mentale' } }];
  return resolveActGates(banc.getState, banc.setState, c).lines[0]!;
}

describe('CampDuJet.nom — l’entrée d’un Test jeté sans fenêtre', () => {
  it('hors de vue : « Inconnu »', () => {
    const { banc, cache } = siege();
    const e = entreeDuTestDAgir(banc, cache);
    expect(e, JSON.stringify(e)).toMatchObject({ sorte: 'jet', camp: { nom: INCONNU } });
    expect(texteOuNomDe(e).includes(cache.label), JSON.stringify(e)).toBe(false);
  });

  it('en vue : son nom', () => {
    const { banc, vu } = siege();
    expect(entreeDuTestDAgir(banc, vu)).toMatchObject({ sorte: 'jet', camp: { nom: vu.label } });
  });
});

describe('CampDuJet.nom — l’entrée d’un Test opposé jeté sans fenêtre', () => {
  it('l’attaquant hors de vue se dit « Inconnu », le défenseur en vue par son nom', () => {
    const { banc, cache, vu } = siege();
    const noeud = { kind: 'test', test: { characteristic: 'force', opposed: { attacker: 'force' } }, reussite: EMPTY_FLOW, echec: EMPTY_FLOW } as Extract<Flow, { kind: 'test' }>;
    resolveFlowTest({ get: banc.getState, set: banc.setState, target: vu, caster: cache, label: 'Test opposé' }, noeud, EMPTY_FLOW);
    const entrees = banc.getState().pendingLogQueue.map((l) => l.entree);
    const dit = JSON.stringify(entrees);
    expect(entrees.filter((e) => e.sorte === 'opposition'), dit).toEqual([expect.objectContaining({ attaquant: expect.objectContaining({ nom: INCONNU }), defenseur: expect.objectContaining({ nom: vu.label }) })]);
    expect(entrees.some((e) => texteOuNomDe(e).includes(cache.label)), dit).toBe(false);
  });
});

describe('OpposedFreeze.attackerName — la ligne du jet figé d’un Test opposé en fenêtre', () => {
  /** Les libellés des lignes de jet de la fenêtre ouverte quand `attaquant` oppose sa Force à un héros. */
  function lignesDeLaFenetre(attaquant: 'cache' | 'vu'): { tests: string[]; nom: string } {
    const s = siege();
    const etat = s.banc.getState() as unknown as Jeu;
    const heros = etat.battle!.combatants.find((c) => c.kind === 'heros')!;
    const noeud = { kind: 'test', test: { characteristic: 'force', opposed: { attacker: 'force' }, stake: { key: { dataset: 'combat', kind: 'mutation' } } }, reussite: EMPTY_FLOW, echec: EMPTY_FLOW } as Extract<Flow, { kind: 'test' }>;
    resolveFlowTest({ get: s.banc.getState, set: s.banc.setState, target: heros, caster: s[attaquant], label: 'Test opposé' }, noeud, EMPTY_FLOW);
    const tests = jetsEnVue(s.banc.getState() as unknown as Jeu).flatMap((j) => j.lignes).flatMap((l) => (l.genre === 'test' ? [l.test] : []));
    return { tests, nom: s[attaquant].label };
  }

  it('hors de vue : « Inconnu »', () => {
    const { tests, nom } = lignesDeLaFenetre('cache');
    expect(tests.some((l) => l.startsWith(`${INCONNU} — `)), tests.join('\n')).toBe(true);
    expect(tests.some((l) => l.includes(nom)), tests.join('\n')).toBe(false);
  });

  it('en vue : son nom', () => {
    const { tests, nom } = lignesDeLaFenetre('vu');
    expect(tests.some((l) => l.startsWith(`${nom} — `)), tests.join('\n')).toBe(true);
  });
});

describe('Approche — le geste refusé après une Approche ratée nomme sa source par `nomDe`', () => {
  /** Le refus du pas que rejoue un héros vers `source` après avoir raté son Approche, ouverte par le même pas. LDB 21 l.27 */
  function refusApresLApproche(source: 'cache' | 'vu'): { refus: string | undefined; heros: Combatant; nom: string } {
    const s = siege();
    const etat = s.banc.getState() as unknown as Jeu;
    const heros = etat.battle!.combatants.find((c) => c.kind === 'heros')!;
    heros.psychState = [{ type: 'peur', sourceId: s[source].id, indice: 1, calmeDR: 0 }];
    const [h, src] = [heros.pos!, s[source].pos!];
    const pas = { x: h.x + Math.sign(src.x - h.x), y: h.y + Math.sign(src.y - h.y) };
    retenuParLaPeur(s.banc.getState, s.banc.setState, heros, pas, { kind: 'tile', pt: pas });
    avanceEtapeCascade(s.banc.getState, () => 95);
    expect(s.banc.getState().battle!.fearGate).toBe('failed');
    retenuParLaPeur(s.banc.getState, s.banc.setState, heros, pas, { kind: 'tile', pt: pas });
    return { refus: s.banc.getState().refus?.texte, heros, nom: s[source].label };
  }

  it('hors de vue : « Inconnu »', () => {
    const { refus, heros } = refusApresLApproche('cache');
    expect(refus).toBe(t('cs.fearNoApproach', { name: nomDe(heros), feared: INCONNU }));
  });

  it('en vue : son nom', () => {
    const { refus, heros, nom } = refusApresLApproche('vu');
    expect(refus).toBe(t('cs.fearNoApproach', { name: nomDe(heros), feared: nom }));
  });
});

describe('porteur — le rechargement nomme son porteur par `nomDe`', () => {
  /** La ligne de journal du Rechargement, par `qui`, d'une arme d'assaillant (`ouvrirLaRecharge`, le tour de l'IA). */
  function ligneDeRecharge(qui: 'cache' | 'vu'): { ligne: string; nom: string } {
    const s = siege();
    const c = s[qui];
    const arme = [s.cache, s.vu].flatMap((x) => x.weapons)[0]; // l'assaillant en vue peut n'en porter aucune
    if (!c.weapons.some((w) => w.uid === arme.uid)) c.weapons.push(arme);
    ouvrirLaRecharge(s.banc.getState, s.banc.setState, c, arme);
    draineCascade(s.banc.getState);
    const recharge = (s.banc.getState() as unknown as Jeu).battle!.log.filter((x) => x.entree.sorte === 'recharge').pop();
    return { ligne: texteOuNomDe(garanti(recharge, c.id, 'entrée de recharge').entree), nom: c.label };
  }

  it('hors de vue : « Inconnu »', () => {
    const { ligne, nom } = ligneDeRecharge('cache');
    expect(ligne.includes(INCONNU), ligne).toBe(true);
    expect(ligne.includes(nom), ligne).toBe(false);
  });

  it('en vue : son nom', () => {
    const { ligne, nom } = ligneDeRecharge('vu');
    expect(ligne.includes(nom), ligne).toBe(true);
  });
});

describe('sourceName de la psychologie — la Peur surmontée nomme sa source par `nomDe`', () => {
  /** La ligne de journal de la Peur de `source` qu'un héros surmonte au Test étendu de fin de Round (LDB 21 l.25). */
  function ligneDeLaPeur(source: 'cache' | 'vu'): { lignes: string[]; nom: string } {
    const s = siege();
    const etat = s.banc.getState() as unknown as Jeu;
    const heros = etat.battle!.combatants.find((c) => c.kind === 'heros')!;
    heros.characteristics['force-mentale'] = 200; // le Test de Calme réussit, la Peur d'Indice 1 tombe
    heros.psychState = [{ type: 'peur', sourceId: s[source].id, indice: 1, calmeDR: 0 }];
    s.banc.setState({ battle: { ...etat.battle!, round: etat.battle!.round + 1 }, pendingCascade: null });
    openRoundEndCascade(s.banc.getState, s.banc.setState);
    const lues = draineEtLit(s.banc.getState, texteRedige);
    return { lignes: lues.filter((l) => l.includes(heros.label)), nom: s[source].label };
  }

  it('hors de vue : « Inconnu »', () => {
    const { lignes, nom } = ligneDeLaPeur('cache');
    expect(lignes.some((l) => l.includes(INCONNU)), lignes.join('\n')).toBe(true);
    expect(lignes.some((l) => l.includes(nom)), lignes.join('\n')).toBe(false);
  });

  it('en vue : son nom', () => {
    const { lignes, nom } = ligneDeLaPeur('vu');
    expect(lignes.some((l) => l.includes(nom)), lignes.join('\n')).toBe(true);
  });
});

describe('depotEnVue — un dépôt nomme son héros par `nomEnVue` sur l’état qu’il reçoit', () => {
  it('l’état reçu fait foi, pas l’état publié que lit le nommeur', () => {
    const banc = ouvrirLeBanc();
    const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'Gunnar', seed: 7 });
    banc.setState({ party: [h], battle: null, interlude: null, bank: [], journal: [] });
    const recu = { ...banc.getState(), party: [{ ...h, label: 'Hilde' }] } as unknown as Jeu;
    const depot = { uid: 'd1', heroId: h.id, kind: 'planque', brass: 240, rate: 0 } as const;
    expect(depotEnVue(recu, depot)).toMatchObject({ heros: { id: h.id, nom: 'Hilde' }, genre: 'planque', montant: fromBrass(240), investissement: null });
  });
});

describe('fenetreDAttaque.attente — l’attente de la Défense nomme sa cible par `nomEnVue`', () => {
  /** L'attente de la fenêtre d'attaque quand un assaillant, piloté au siège MJ, frappe au contact un autre assaillant
   *  `en vue` ou non : la Défense de la cible, ennemie, se joue au siège MJ. */
  function attenteDeLaDefense(enVue: boolean): { attente: string | null; nom: string } {
    const s = siege();
    s.banc.getState().fenetreValider('debutDuRound');
    draineEtLit(s.banc.getState);
    const etat = s.banc.getState() as unknown as Jeu;
    const b = etat.battle!;
    const armes = b.combatants.filter((c) => c.kind === 'ennemi' && !isStructure(c) && c.weapons.some((w) => w.type === 'melee'));
    const cible = armes.find((c) => combattantEnVue(etat, c) === enVue)!;
    const frappeur = armes.find((c) => c.id !== cible.id)!;
    const arme = frappeur.weapons.find((w) => w.type === 'melee')!;
    const voisine = discTiles(cible.pos!, 1, cible.pos!.z).find((p) => (p.x !== cible.pos!.x || p.y !== cible.pos!.y) && !b.combatants.some((c) => c.pos?.x === p.x && c.pos?.y === p.y) && caseEnVue(etat, p) === enVue)!;
    frappeur.pos = { ...voisine, z: cible.pos!.z };
    s.banc.setState({ net: { ...s.banc.getState().net, gmSeat: 0 }, battle: { ...b, turn: b.order.indexOf(frappeur.id), movementUsed: 0, movedPreAction: false, acted: false } });
    expect(combattantEnVue(s.banc.getState() as unknown as Jeu, cible), 'la cible garde sa vue').toBe(enVue);
    openAttackCascade(s.banc.getState, s.banc.setState, { attackerId: frappeur.id, targetId: cible.id, location: null, result: null, weaponUid: arme.uid }, 'Attaque', 'action/attaquer');
    s.banc.getState().jetLancer('attaque');
    return { attente: fenetreDAttaque(s.banc.getState() as unknown as Jeu)!.attente, nom: cible.label };
  }

  it('hors de vue : « Inconnu »', () => {
    const { attente, nom } = attenteDeLaDefense(false);
    expect(attente).toBe(t('defense.awaiting', { cible: INCONNU }));
    expect(attente!.includes(nom), attente!).toBe(false);
  });

  it('en vue : son nom', () => {
    const { attente, nom } = attenteDeLaDefense(true);
    expect(attente).toBe(t('defense.awaiting', { cible: nom }));
  });
});

describe('ManeuverResult.helmsman — l’échec de manœuvre d’un navire ennemi (l’IA navale, `maneuverShip`)', () => {
  /** Le journal d’une barre qu’un navire ennemi, mis à l’eau à la case de `c` et imposé à sa propre barre, ne peut pas tenir. */
  function journalDeLaBarre(c: Combatant, banc: ReturnType<typeof siege>['banc']): { lignes: string[]; navire: Combatant } {
    const navire = combattantDeTest({ id: 'navire', label: 'Barge', kind: 'ennemi', bodyShape: 'vehicule', creatureId: 'bateau-de-patrouille', pos: { ...c.pos! }, conditions: [], weapons: [] });
    const b = banc.getState().battle!;
    banc.setState({ battle: { ...b, combatants: [...b.combatants, navire] } });
    expect(combattantEnVue(banc.getState() as unknown as Jeu, navire), 'le navire garde la vue de sa case').toBe(combattantEnVue(banc.getState() as unknown as Jeu, c));
    const avant = banc.getState().journal.length;
    applyShipManeuver(banc.getState, banc.setState, navire.id, rollShipManeuver(banc.getState, navire.id, navire.id)!, 2);
    return { lignes: banc.getState().journal.slice(avant).map((e) => texteOuNomDe(e)), navire };
  }
  const tete = (nom: string) => t('shipManv.failLine', { helmsman: nom, ship: nom, dr: 0 }).split(' (DR')[0];

  it('hors de vue : le barreur et le navire se disent « Inconnu »', () => {
    const { banc, cache } = siege();
    const { lignes, navire } = journalDeLaBarre(cache, banc);
    expect(lignes.some((l) => l.startsWith(tete(INCONNU))), lignes.join('\n')).toBe(true);
    expect(lignes.some((l) => l.includes(navire.label)), lignes.join('\n')).toBe(false);
  });

  it('en vue : leur nom', () => {
    const { banc } = siege();
    const etat = banc.getState() as unknown as Jeu;
    const vu = etat.battle!.combatants.find((c) => c.kind === 'heros' && c.pos)!;
    const { lignes, navire } = journalDeLaBarre(vu, banc);
    expect(lignes.some((l) => l.startsWith(tete(navire.label))), lignes.join('\n')).toBe(true);
  });
});

describe('psychologiesEclipsees — le porteur de l’affliction qu’un effet plus fort éclipse', () => {
  /** Le nom que porte le fait de l’Animosité de `c` que sa Peur éclipse. */
  function porteurEclipse(c: Combatant): string {
    c.psychState = [{ type: 'animosite', active: true }, { type: 'peur', sourceId: 'source', indice: 1, calmeDR: 0 }] as PsychAffliction[];
    return texteOuNomDe(psychologiesEclipsees(c)[0]);
  }

  it('hors de vue : « Inconnu »', () => {
    const { cache } = siege();
    expect(porteurEclipse(cache)).toBe(INCONNU);
  });

  it('en vue : son nom', () => {
    const { vu } = siege();
    expect(porteurEclipse(vu)).toBe(vu.label);
  });
});

describe('nomDIndividu — le nom d’un individu ciblé (libellé d’un Test de Psychologie en combat)', () => {
  it('hors de vue : « Inconnu »', () => {
    const { banc, cache } = siege();
    expect(nomDIndividu(banc.getState() as unknown as Jeu)(cache.id)).toBe(INCONNU);
  });

  it('en vue : son nom', () => {
    const { banc, vu } = siege();
    expect(nomDIndividu(banc.getState() as unknown as Jeu)(vu.id)).toBe(vu.label);
  });
});

describe('cf.traverseeDeZone — la traversée d’une zone par un combattant (`applyZoneCrossings`)', () => {
  /** La ligne de journal de `c` traversant une flaque acide posée sous ses pieds. */
  function ligneDeTraversee(banc: ReturnType<typeof siege>['banc'], c: Combatant): string {
    const [flaque] = sceneZonesToBattle([{ id: 'acide', label: 'Flaque acide', area: { kind: 'disc', cx: c.pos!.x, cy: c.pos!.y, radius: 0 }, onCross: [{ op: 'wounds', amount: 0, ignoreTB: false, ignoreAP: true }] }]);
    const b = banc.getState().battle!;
    banc.setState({ battle: { ...b, zones: [...(b.zones ?? []), flaque] } });
    const avant = banc.getState().battle!.log.length;
    applyZoneCrossings(banc.getState, banc.setState, c, [{ ...c.pos! }]);
    return banc.getState().battle!.log.slice(avant).map((l) => texteOuNomDe(l.entree)).join('\n');
  }

  it('hors de vue : « Inconnu »', () => {
    const { banc, cache } = siege();
    expect(ligneDeTraversee(banc, cache)).toContain(t('cf.traverseeDeZone', { name: INCONNU, zone: 'Flaque acide' }));
  });

  it('en vue : son nom', () => {
    const { banc, vu } = siege();
    expect(ligneDeTraversee(banc, vu)).toContain(t('cf.traverseeDeZone', { name: fixtureText(vu.label), zone: 'Flaque acide' }));
  });
});

describe('personnesCandidates — la personne désignable d’un Trait psy accordé en combat (`personneChoisie`)', () => {
  /** Le nom sous lequel la personne `id` est offerte au héros qui reçoit le Trait. */
  function nomOffert(banc: ReturnType<typeof siege>['banc'], id: string): string | undefined {
    const etat = banc.getState() as unknown as Jeu;
    return personnesCandidates(etat, etat.party[0]).find((p) => p.id === id)?.label;
  }

  it('hors de vue : « Inconnu »', () => {
    const { banc, cache } = siege();
    expect(nomOffert(banc, cache.id)).toBe(INCONNU);
  });

  it('en vue : son nom', () => {
    const { banc, vu } = siege();
    expect(nomOffert(banc, vu.id)).toBe(vu.label);
  });
});

describe('enTeteDuPorteur et ficheDuPorteur — l’en-tête de la fiche qu’un hôte sert pour un combattant', () => {
  it('hors de vue : « Inconnu »', () => {
    const { banc, cache } = siege();
    const etat = banc.getState() as unknown as Jeu;
    expect(enTeteDuPorteur(etat, cache.id)?.nom).toBe(INCONNU);
    expect(ficheDuPorteur(etat, cache.id)?.nom).toBe(INCONNU);
  });

  it('en vue : son nom', () => {
    const { banc } = siege();
    const etat = banc.getState() as unknown as Jeu;
    const vu = etat.battle!.combatants.find((c) => c.kind === 'ennemi' && combattantEnVue(etat, c) && enTeteDuPorteur(etat, c.id));
    expect(vu, 'un assaillant en vue qui a une fiche').toBeDefined();
    expect(enTeteDuPorteur(etat, vu!.id)?.nom).toBe(vu!.label);
    expect(ficheDuPorteur(etat, vu!.id)?.nom).toBe(vu!.label);
  });
});

/** Le Préjugé de Colérique envers la personne que le décideur désigne (VDM 10 l.327). */
const PREJUGE_ENVERS: Flow = { kind: 'effet', effet: { type: 'ops', ops: [{ op: 'grantPsychTrait', psychType: { id: 'prejuge' }, envers: 'personneChoisie' }] } };

/** Les ids des personnes envers qui `id` a reçu un Trait psy. */
const enversDe = (banc: ReturnType<typeof siege>['banc'], id: string): string[] =>
  (actorIn(banc.getState() as unknown as Jeu, id)?.psychTraits ?? []).flatMap((p) => (p.cible ? [JSON.stringify(p.cible)] : []));

describe('designerLaPersonne — en combat, le décideur surfacé désigne parmi les personnes connues', () => {
  /** La fenêtre du choix ouverte quand un héros, surfacé, accorde le Préjugé à l'assaillant en vue. */
  function fenetreDuChoix() {
    const s = siege();
    const etat = s.banc.getState() as unknown as Jeu;
    const heros = etat.battle!.combatants.find((c) => c.kind === 'heros')!;
    runCombatFlow({ get: s.banc.getState, set: s.banc.setState, target: s.vu, caster: heros, label: 'Colérique' }, PREJUGE_ENVERS);
    const etape = s.banc.getState().pendingCascade?.participants.find((e) => e.kind === 'personneChoisie');
    expect(etape, 'la fenêtre du choix d’une personne').toBeDefined();
    return { ...s, etape: etape! };
  }

  it('un assaillant jamais vu n’est pas offert ; le défaut est une personne offerte', () => {
    const { cache, etape } = fenetreDuChoix();
    const offertes = etape.options!.map((o) => o.key);
    expect(etape.options!.map((o) => o.label)).not.toContain(cache.label);
    expect(offertes).not.toContain(cache.id);
    expect(offertes).toContain(etape.defaultChoice);
  });

  it('un choix forcé de son id est refusé : le Trait reste sans effet', () => {
    const { banc, cache, vu, etape } = fenetreDuChoix();
    const p = banc.getState().pendingCascade!;
    banc.setState({ pendingCascade: { ...p, participants: p.participants.map((e) => (e.id === etape.id ? { ...e, chosen: cache.id } : e)) } });
    banc.getState().jetValider('cascade');
    expect(enversDe(banc, vu.id)).not.toContain(JSON.stringify(ciblePsy.individu(cache.id)));
  });
});

describe('designerLaPersonne — le décideur surfacé sans personne connue ne désigne personne', () => {
  it('aucune fenêtre, aucun Trait envers une personne, et le journal le dit', () => {
    const { banc, cache } = siege();
    const b = banc.getState().battle!;
    const heros = b.combatants.find((c) => c.kind === 'heros')!;
    const etat = banc.getState() as unknown as Jeu;
    banc.setState({ battle: { ...b, combatants: b.combatants.map((c) => (c.id !== cache.id && combattantEnVue(etat, c) ? { ...c, outOfRencontre: true } : c)) } });
    const apres = banc.getState() as unknown as Jeu;
    expect(personneDuDecideurAuto(cache, personnesCandidates(apres, cache)), 'un allié hors de vue que la désignation d’office retiendrait').toBeDefined();
    runCombatFlow({ get: banc.getState, set: banc.setState, target: cache, caster: heros, label: 'Colérique' }, PREJUGE_ENVERS);
    expect(banc.getState().pendingCascade?.participants.find((e) => e.kind === 'personneChoisie')).toBeUndefined();
    expect(enversDe(banc, cache.id)).toEqual([]);
    expect(banc.getState().pendingLogQueue.map((q) => q.entree)).toEqual([{ sorte: 'sansObjet', nom: t('op.nature.effet'), raison: { motif: 'sansPersonneADesigner' } }]);
  });
});

describe('designerLaPersonne — la désignation d’office lit toutes les personnes (#3045)', () => {
  it('un assaillant non surfacé peut désigner une personne hors de vue', () => {
    const { banc, vu } = siege();
    const etat = banc.getState() as unknown as Jeu;
    const cas = etat.battle!.combatants
      .filter((c) => c.kind === 'ennemi' && c.id !== vu.id)
      .map((cible) => ({ cible, attendue: personneDuDecideurAuto(cible, personnesCandidates(etat, cible)) }))
      .find(({ attendue }) => attendue && !combattantEnVue(etat, actorIn(etat, attendue.id)!));
    expect(cas, 'une cible dont l’allié le plus proche est hors de vue').toBeDefined();
    runCombatFlow({ get: banc.getState, set: banc.setState, target: cas!.cible, caster: vu, label: 'Colérique' }, PREJUGE_ENVERS);
    expect(enversDe(banc, cas!.cible.id)).toContain(JSON.stringify(ciblePsy.individu(cas!.attendue!.id)));
  });
});

describe('designerLaPersonne — hors combat, le groupe et les personnages de scène connus', () => {
  const personnage = (id: string, x: number, y: number, embusque = false): SceneEntity => ({
    id, kind: 'personnage', creature: { id: 'humain' }, label: `Personnage ${id}`, pos: { x, y }, ...(embusque ? { combat: { hiddenUntilCombat: true } } : {}),
  });

  it('un personnage embusqué n’est pas offert', () => {
    const [w, s, p] = groupeDeScenario(idsDeTest, 'sorcier', 'soldat', 'pretre');
    w.spells = [...(w.spells ?? []), 'colerique'];
    const banc = ouvrirLeBanc({ graine: 7, etat: { party: [w, s, p] } });
    const scene = emptyScene('scene-personnes', 12, 12);
    scene.entities = [personnage('pnj-vu', 3, 2), personnage('pnj-embusque', 2, 3, true)];
    banc.setState({ scene, partyPos: { x: 2, y: 2 }, mode: 'exploration', battle: null });
    banc.getState().incanterLeSort(w.id, 'colerique', s.id);
    if (!banc.getState().pendingCast!.result) banc.getState().jetLancer('incantation');
    const pc = banc.getState().pendingCast!;
    banc.setState({ pendingCast: { ...pc, result: { ...pc.result!, cast: true, sl: drFixe(2), isCritical: false, isFumble: false } } });
    banc.getState().jetValider('incantation');
    const etape = banc.getState().pendingCascade?.participants.find((e) => e.kind === 'personneChoisie');
    expect(etape, 'la fenêtre du choix d’une personne').toBeDefined();
    expect(etape!.options!.map((o) => o.label)).toEqual([w.label, p.label, 'Personnage pnj-vu']);
  });
});
