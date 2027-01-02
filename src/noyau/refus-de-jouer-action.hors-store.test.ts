/**
 * Le refus de `jouerAction` (#5122, #5148) : UN verdict pur (`refusDeJouerAction`), lu par l'offre d'exploration
 * (`gestesDExploration`) et par le verbe AVANT le Flow et ses clôtures. Une action refusée se dit, et ne coûte ni
 * horloge ni usage. Le refus d'ouverture d'un Flow est celui de son premier effet joué (`refusDOuverture`).
 *
 * Scènes FABRIQUÉES (doctrine : jamais une scène de campagne utilisée comme fixture).
 */
import { lancerLeSoin, soinTenu } from './soin.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { catalogueDuBanc, catalogueDuJeu5e, ENTREES_DU_BANC, ouvrirLeBanc, type Banc } from './banc.testkit';
import { type ActionAuthoree, type SceneEntity } from './monde/scene';

type Flow = ActionAuthoree['flow'];
import { gestesDExploration } from './gestesDExploration';
import { estOperation } from './acteDeSoin';
import type { ActeDuCorps } from '../engine/healing';
import { EFFECT_HANDLERS, applyEffects, refusDOuvrirLeFlow } from './effets/effets';
import { type EffectHandler } from './effets/contratDesEffets';
import { creerPartie } from './partie';
import { emptyNarratif } from './monde/campaignNarratif';
import { draineCascade } from './cascade.testkit';
import { partyMoneyTotal } from './bourseFlow';
import { toBrass } from '../engine/money';
import { reglerLaPartie } from './reglesDeLaPartie.testkit';
import { dechirureFractureFicheId } from '../engine/evolutionDesTraumas';
import { avecSequelles } from '../engine/trauma';
import { traumaAuxDes } from '../engine/trauma.testkit';
import { combattantDeTest, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { refusPersonneNePeutTenter } from '../engine/skills';
import { fixtureText } from '../i18n/fixtureText';
import { dataLabel } from '../data/schemas/dataLabel';
import type { Combatant } from '../engine/types';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import { nomDe } from '../engine/nom';
import { avecLesMaladiesASoigner, maladieDeclareeDeTest, PESTE_DE_TEST, PLAIE_DE_TEST } from '../engine/maladieASoigner.testkit';
import type { Effect } from '../data/schemas/defs-scenes/effets';
import type { Jeu } from './etat';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { GUILDE } from '../engine/factionsDeTest.testkit';
import { catalogueDeTest, idDeFixtureSousCatalogue } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { emptyScene } from './monde/sceneNeuve';
import { MALADIES_DE_TEST } from '../engine/maladie.testkit';
import { poserLeDataset } from '../data/datasetDeTest.testkit';

poserLeDataset('maladies', (livre) => [...livre, ...MALADIES_DE_TEST]);

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const SOEUR = 'soeur';
/** La sœur soignante : Guérison sur sa fiche, et le Talent Chirurgie s'il est demandé. */
const soeur = (chirurgienne: boolean): SceneEntity => ({
  id: SOEUR, kind: 'personnage', pos: { x: 2, y: 1 }, label: 'Sœur',
  statblock: { type: 'statblock', label: 'Sœur', char: { intelligence: 40 }, skills: [{ id: 'guerison', value: 80 }], ...(chirurgienne ? { talents: [{ id: 'chirurgie' }] } : {}) },
}) as SceneEntity;

const heros = (over: Partial<Combatant> = {}): Combatant =>
  combattantDeTest({ id: 'h', label: 'Héros', camp: 'groupe', wounds: blessuresDeBase(12), conditions: [], ...over });

/** La sœur offre l'action « Se faire soigner », `unique` par défaut, qui joue `flow`, au groupe posé à son contact. */
function poser(flow: Flow, party: Combatant[], porteur: SceneEntity = soeur(true), etat: Partial<Jeu> = {}, unique = true): void {
  const sc = emptyScene('hospice', 8, 8, banc.getState().catalogue);
  const action: ActionAuthoree = { id: 'soigner', label: 'Se faire soigner', unique, flow };
  sc.entities = [{ ...porteur, usable: { actions: [action] } } as SceneEntity];
  banc.setState({ scene: sc, mode: 'exploration', partyPos: { x: 1, y: 1 }, dialogue: null, flags: {}, party, medic: null, pendingCascade: null, journal: [], ...etat });
}

const effet = (e: Effect): Flow => ({ kind: 'effet', effet: e });
/** Une sorte d'établissement qu'aucun catalogue ne déclare : elle n'a aucun niveau à bâtir. */
const SANS_NIVEAU = idDeFixtureSousCatalogue('serviceDeLieu', 'sans-niveau-de-fixture', undefined, catalogueDeTest({}));
const offreDuPorteur = (porteur = SOEUR) =>
  gestesDExploration(banc.getState()).find((g) => g.gestes[0]?.verbe === 'jouerAction' && g.gestes[0].args[0] === porteur);
/** Le refus du dernier geste, dit à l’écran (`refuserGeste`). */
const derniereLigne = () => banc.getState().refus?.raison;

/** Joue l'offre du porteur ; rend son refus à l'offre, la ligne que le verbe a dite et ce que le refus a laissé. */
function jouerLOffre(porteur = SOEUR, actionId = 'soigner') {
  const refus = offreDuPorteur(porteur)?.refus;
  const avant = banc.getState().gameTime;
  banc.getState().jouerAction(porteur, actionId);
  return { refus, dit: derniereLigne(), minutes: banc.getState().gameTime - avant, toujoursOfferte: !!offreDuPorteur(porteur) };
}

/** Le patient qui porte ce que l'acte traite (`besoinDuMode`). LDB 09 l.256 ; LDB 18 */
type ActePayant = Exclude<ActeDuCorps, 'bandage' | 'remede'> | 'hemorragique' | 'munition-logee';
const PATIENTS: Record<ActePayant, () => Combatant> = {
  infection: () => heros({ infectionsDePlaie: 1 }), // CRB 038 l.31
  maladie: () => heros({ diseases: [maladieDeclareeDeTest(PLAIE_DE_TEST, banc.getState().catalogue)] }), // CRB 039 l.67
  incision: () => heros({ diseases: [maladieDeclareeDeTest(PESTE_DE_TEST, banc.getState().catalogue)] }), // CRB 039 l.153
  aideMedicale: () => heros({ traumas: [{ uid: 'luxation', id: 'epaule-luxee', label: 'Épaule luxée', location: 'brasG', drCible: 6, awaitingMedicalAid: true } as never] }), // LDB 18 l.304-309
  blessures: () => heros({ wounds: blessuresDeBase(12, 6) }),
  hemorragique: () => heros({ conditions: [{ id: 'hemorragique', value: 1 }] }),
  traumatisme: () => heros({ traumas: avecSequelles([], [traumaAuxDes(dechirureFractureFicheId('dechirure', 'mineur', 'brasG'), { be: 3, d10: 5 }, 'brasG', banc.getState().catalogue)]) }),
  chirurgie: () => heros({ conditions: [{ id: 'hemorragique', value: 1, unlockBy: 'surgery' }] }),
  'munition-logee': () => heros({ conditions: [{ id: 'munition-logee', value: 1 }] }),
  reeducation: () => heros({ traumas: [{ uid: 'luxation', id: 'epaule-luxee', label: 'Épaule luxée', location: 'brasG', drCible: 6 } as never] }),
};
const ACTES = Object.keys(PATIENTS) as (keyof typeof PATIENTS)[];

describe('chaque soin `medicalAid` offert : le refus de l’offre est celui que le verbe dit', () => {
  it.each(ACTES)('%s : soigné quand le patient en porte le besoin, refusé sinon, sans horloge ni usage', (acte) => {
    if (acte === 'infection' || acte === 'maladie' || acte === 'incision') banc.recomposer(avecLesMaladiesASoigner(catalogueDuJeu5e()));
    const flow = effet({ type: 'medicalAid', entityId: { id: SOEUR }, acts: [{ act: acte }] });
    poser(flow, [PATIENTS[acte]()]);
    const offerte = jouerLOffre();
    expect(offerte.refus, 'l’offre s’ouvre').toBeUndefined();
    expect(banc.getState().medic?.npc?.acts.map((a) => a.act)).toEqual([acte]);
    expect(soinTenu(banc.getState())?.mode, 'le soin de l’acte offert').toBe(acte);
    lancerLeSoin(banc);
    expect(estOperation(acte) ? soinTenu(banc.getState()) : soinTenu(banc.getState())?.roll, 'l’acte se joue').toBeTruthy();

    // Le contre-exemple doit lui aussi avoir accès aux soins de son édition.
    const autre = acte === 'blessures' ? 'hemorragique' : 'blessures';
    poser(flow, [PATIENTS[autre]()]);
    const refusee = jouerLOffre();
    expect(refusee.refus, 'un patient que l’acte ne traite pas').toEqual({ motif: 'acteNonPropose', qui: 'Sœur' });
    expect(refusee.dit, 'le verbe dit le refus de l’offre').toEqual(refusee.refus);
    expect(refusee.minutes, 'un soin refusé ne coûte pas d’horloge').toBe(0);
    expect(refusee.toujoursOfferte, 'une action `unique` refusée reste offerte').toBe(true);
    expect(banc.getState().medic).toBeNull();
  });

  it('un groupe sans blessure : « personne à soigner », dit par l’offre et par le verbe', () => {
    poser(effet({ type: 'medicalAid', entityId: { id: SOEUR }, acts: [{ act: 'blessures' }] }), [heros()]);
    const r = jouerLOffre();
    expect(r).toEqual({ refus: { motif: 'personneASoigner' }, dit: { motif: 'personneASoigner' }, minutes: 0, toujoursOfferte: true });
  });
});

describe('le Talent Chirurgie d’un PNJ (LDB 10 l.182)', () => {
  it('sans le Talent, la sœur ne propose pas l’acte `chirurgie`, à l’offre comme aux `refs`', () => {
    const flow = effet({ type: 'medicalAid', entityId: { id: SOEUR }, acts: [{ act: 'chirurgie' }] });
    poser(flow, [PATIENTS.chirurgie()], soeur(false));
    expect(EFFECT_HANDLERS.medicalAid.refusDOuverture({ type: 'medicalAid', entityId: { id: SOEUR }, acts: [{ act: 'chirurgie' }] }, banc.getState())).toEqual({ motif: 'sansActeDeSoin', qui: fixtureText('Sœur') });
    const r = jouerLOffre();
    expect(r.refus).toEqual({ motif: 'sansActeDeSoin', qui: 'Sœur' });
    expect(r.dit).toEqual(r.refus);

    poser(effet({ type: 'medicalAid', entityId: { id: SOEUR }, acts: [{ act: 'blessures' }, { act: 'chirurgie' }] }), [PATIENTS.chirurgie()], soeur(false));
    expect(jouerLOffre().refus, 'elle soigne les Blessures, n’opère pas').toEqual({ motif: 'acteNonPropose', qui: 'Sœur' });

    const ctx = { catalogue: banc.getState().catalogue, sceneIds: new Set<string>(), entityIds: new Set([SOEUR]), npcSheet: () => combattantDeTest({ skills: [{ id: 'guerison', advances: 10, characteristic: 'intelligence' }] }), within: () => true, walkable: () => true };
    expect(EFFECT_HANDLERS.medicalAid.refs!({ type: 'medicalAid', entityId: { id: SOEUR }, acts: [{ act: 'chirurgie' }] }, ctx).map((i) => i.level)).toEqual(['error']);
  });
});

describe('la Guérison d’un PNJ soigneur (LDB 09 l.30)', () => {
  it('sans Guérison sur sa fiche, la sœur ne soigne pas, au registre comme à l’offre', () => {
    const sansGuerison = { ...soeur(false), statblock: { ...soeur(false).statblock, skills: [] } } as SceneEntity;
    const e: Effect = { type: 'medicalAid', entityId: { id: SOEUR }, acts: [{ act: 'blessures' }] };
    poser(effet(e), [PATIENTS.blessures()], sansGuerison);
    expect(EFFECT_HANDLERS.medicalAid.refusDOuverture(e as Extract<Effect, { type: 'medicalAid' }>, banc.getState())).toEqual({ motif: 'sansCompetenceDeSoin', qui: fixtureText('Sœur') });
    expect(jouerLOffre().refus).toEqual({ motif: 'sansCompetenceDeSoin', qui: 'Sœur' });
  });
});

describe('l’accès réservé d’une action authorée (`champsDAcces`, #5476)', () => {
  const RAISON = 'La sœur ne reçoit que les fidèles du temple.';
  it('à `when` faux, refusée par la raison de l’auteur, à l’offre et au verbe, sans horloge ni Flow ; vrai, elle se joue', () => {
    poser(effet({ type: 'setFlag', flag: 'recu', value: true }), [heros()], soeur(false));
    const sc = banc.getState().scene!;
    const reservee = (a: ActionAuthoree): ActionAuthoree => ({ ...a, when: { kind: 'flag', expr: 'fidele' }, refus: { texte: RAISON } });
    banc.setState({ scene: { ...sc, entities: sc.entities.map((e) => ({ ...e, usable: { actions: (e.usable?.actions ?? []).map(reservee) } })) } });
    const ferme = jouerLOffre();
    expect([ferme.refus, ferme.dit, ferme.minutes, banc.getState().flags.recu]).toEqual([{ motif: 'accesReserve', texte: RAISON }, { motif: 'accesReserve', texte: RAISON }, 0, undefined]);
    banc.setState({ flags: { fidele: true } });
    const ouvert = jouerLOffre();
    expect([ouvert.refus, banc.getState().flags.recu]).toEqual([undefined, true]);
  });
});

describe('`jouerAction` d’une action que le porteur n’offre pas (#6853)', () => {
  it('la nomme par son libellé, d’auteur ou du catalogue ; celle que rien ne nomme se refuse sans dire son id', () => {
    poser(effet({ type: 'setFlag', flag: 'recu', value: true }), [heros()], soeur(false));
    jouerLOffre();
    const dits = ['soigner', 'fouiller', 'inconnue'].map((id) => { banc.getState().jouerAction(SOEUR, id); return derniereLigne(); });
    expect(dits).toEqual([
      { motif: 'offreAbsente', action: 'Se faire soigner' }, { motif: 'offreAbsente', action: 'Fouiller' }, { motif: 'offreAbsente', action: null },
    ]);
  });
});

describe('`jouerAction` sous une fenêtre qui tient la main', () => {
  it('l’état est inchangé, et le refus dit est celui de l’offre', () => {
    poser(effet({ type: 'medicalAid', entityId: { id: SOEUR }, acts: [{ act: 'blessures' }] }), [PATIENTS.blessures()], soeur(true), {}, false);
    banc.getState().jouerAction(SOEUR, 'soigner');
    expect(banc.getState().medic, 'l’infirmerie tient la main').not.toBeNull();
    const photo = () => { const s = banc.getState(); return structuredClone({ gameTime: s.gameTime, flags: s.flags, medic: s.medic, pendingCascade: s.pendingCascade, party: s.party }); };
    const avant = photo();
    const r = jouerLOffre();
    expect(r.refus).toEqual({ motif: 'mainTenue' });
    expect(r.dit).toEqual(r.refus);
    expect(photo()).toEqual(avant);
  });
});

describe('le refus d’ouverture de chaque effet à fenêtre, lu par l’offre et dit par le verbe', () => {
  const mort = () => heros({ dead: true });
  /** effet, état posé, raison attendue */
  const FERME = { type: 'extendedTest', characteristic: 'force', difficulty: 'intermediaire', label: 'Pousser', drCible: 5, flag: 'pousse', when: { kind: 'flag', expr: 'jamais' } } as const satisfies Effect;
  const CAS: [string, Effect, () => Partial<Jeu>, RaisonDuRefus][] = [
    ['castSpell', { type: 'castSpell', caster: { kind: 'entite', entityId: { id: 'absent' } }, spell: { id: 'fleche-aethyrique' }, mode: 'jet' }, () => ({}), { motif: 'lanceurAbsent', id: 'absent' }],
    ['castSpell (cible absente)', { type: 'castSpell', caster: { kind: 'entite', entityId: { id: SOEUR } }, spell: { id: 'fleche-aethyrique' }, target: { kind: 'entite', entityId: { id: 'absent' } }, mode: 'jet' }, () => ({}), { motif: 'cibleAbsente', id: 'absent' }],
    ['castSpell (Projectile hors combat)', { type: 'castSpell', caster: { kind: 'entite', entityId: { id: SOEUR } }, spell: { id: 'flechette' }, mode: 'jet' }, () => ({}), { motif: 'projectileSansCible', sort: { id: 'flechette' } }],
    ['openWorldMap', { type: 'openWorldMap' }, () => ({ worldMap: null }), { motif: 'sansCarte' }],
    ['startCombat', { type: 'startCombat', encounter: { id: 'embuscade' } }, () => ({}), { motif: 'rencontreInconnue', id: 'embuscade' }],
    ['openPort', { type: 'openPort', lieu: { id: lieuDeTest('altdorf') } }, () => ({ worldMap: null }), { motif: 'lieuInconnu', id: lieuDeTest('altdorf') }],
    ['openTavernGames', { type: 'openTavernGames' }, () => { banc.recomposer(catalogueDuBanc({ 'jeux-de-taverne': false })); return {}; }, { motif: 'regleEteinte', regle: { id: 'jeux-de-taverne' } }],
    ['extendedTest', { type: 'extendedTest', skill: { id: 'crochetage' }, difficulty: 'intermediaire', label: 'Crocheter', drCible: 5, flag: 'ouvert' }, () => ({}), refusPersonneNePeutTenter({ skill: { id: 'crochetage' } })],
    ['forceDoor', { type: 'forceDoor', label: 'Porte', BE: 3, B: 10, flag: 'enfoncee' }, () => ({ party: [mort()] }), { motif: 'sansHerosVivant' }],
    ['openMerchant', { type: 'openMerchant', entityId: { id: SOEUR } }, () => ({}), { motif: 'marchandAbsent', id: SOEUR }],
    ['interlude', { type: 'interlude', semaines: 1 }, () => { banc.recomposer(catalogueDuBanc({ 'interlude-actif': false })); return {}; }, { motif: 'regleEteinte', regle: { id: 'interlude-actif' } }],
    ['startPursuit', { type: 'startPursuit', partyRole: 'fleeing', distance: 4, skill: { id: 'athletisme' }, foes: [] }, () => ({}), { motif: 'poursuiteSansParticipant' }],
    ['petitePriere', { type: 'petitePriere', reward: { kind: 'sequence', etapes: [] } }, () => { reglerLaPartie('priere-petites', false); return {}; }, { motif: 'regleEteinte', regle: { id: 'priere-petites' } }],
    ['document', { type: 'document', documentId: 'lettre-perdue' }, () => ({}), { motif: 'documentInconnu', id: 'lettre-perdue' }],
    ['designerHeros', { type: 'designerHeros', etat: 'elu' }, () => ({ party: [mort()] }), { motif: 'sansHerosVivant' }],
    ['transition', { type: 'transition', scene: { id: 'nulle-part' } }, () => ({}), { motif: 'sceneInconnue', id: 'nulle-part' }],
    ['transitionBack', { type: 'transitionBack' }, () => ({ previousScene: null }), { motif: 'aucuneSceneDOrigine' }],
    ['fall', { type: 'fall', target: 'groupe', metres: 3, to: { x: 40, y: 40 } }, () => ({}), { motif: 'atterrissageImpossible' }],
    ['setObjective', { type: 'setObjective', id: 'contrat', titre: 'Contrat', desc: 'Livrer', poseur: { faction: { id: GUILDE } } }, () => ({ worldMap: null }), { motif: 'poseurAbsent', faction: { id: GUILDE } }],
    ['ouvrirLEtablissement', { type: 'ouvrirLEtablissement', ecran: 'repos' }, () => ({}), { motif: 'etablissementNonDesigne' }],
    ['offrirDesRecrues', { type: 'offrirDesRecrues', profil: 'recrues', label: 'Candidats' }, () => ({ worldMap: null }), { motif: 'horsDesLieux' }],
    ['developper', { type: 'developper', target: { lieu: { id: lieuDeTest('altdorf') } } }, () => ({ worldMap: null }), { motif: 'lieuInconnu', id: lieuDeTest('altdorf') }],
    ['batir', { type: 'batir', sortes: [SANS_NIVEAU], sorte: { id: SANS_NIVEAU } }, () => ({}), { motif: 'sansNiveau', sorte: { id: SANS_NIVEAU } }],
    ['medicalAid', { type: 'medicalAid', entityId: { id: 'absent' }, acts: [{ act: 'blessures' }] }, () => ({}), { motif: 'medecinAbsent', id: 'absent' }],
    ['extendedTest (fermé)', FERME, () => ({}), { motif: 'testFerme', qui: dataLabel(FERME.label) }],
    ['petitePriere (sans priant)', { type: 'petitePriere', reward: { kind: 'sequence', etapes: [] } }, () => { reglerLaPartie('priere-petites', true); return { party: [mort()] }; }, { motif: 'sansPriant' }],
  ];
  /** La raison du handler de l'effet `e`, lue au registre sur l'état posé. */
  const raisonDuHandler = (e: Effect) => (EFFECT_HANDLERS[e.type] as EffectHandler).refusDOuverture(e, banc.getState());
  it.each(CAS)('%s', (_type, e, etat, raison) => {
    const pose = etat();
    poser(effet(e), [heros()], soeur(true), pose);
    expect(raisonDuHandler(e), 'la raison du handler').toEqual(raison);
    const r = jouerLOffre();
    expect([r.refus, r.dit], 'l’offre la porte, le verbe la dit').toEqual([raison, raison]);
    expect(r.minutes).toBe(0);
  });

  const LETTRE = { id: 'lettre', affaireId: 'aff', kind: 'indice', titre: 'La lettre', stades: [{ id: 'lue', prose: 'a' }] } as const;
  const NARRATIF = { ...emptyNarratif(), indices: [LETTRE] } as unknown as Jeu['campaignNarratif'];
  const revelee: Effect = { type: 'revealClue', indiceId: 'lettre' };
  const ecartee: Effect = { type: 'discreditClue', indiceId: 'lettre' };
  /** effet, état posé, geste du jeu joué avant l'offre, raison attendue : l'effet qui ne ferait RIEN dans cet état. */
  const SANS_EFFET: [string, Effect, () => Partial<Jeu>, (() => void) | null, RaisonDuRefus][] = [
    ['corruptionExposure', { type: 'corruptionExposure', niveau: 'mineure', nature: 'physique' }, () => ({ party: [mort()] }), null, { motif: 'aucuneCible' }],
    ['learnSpell', { type: 'learnSpell', spell: { id: 'arme-aethyrique' } }, () => ({}), null, { motif: 'sansApprenti', sort: { id: 'arme-aethyrique' } }],
    ['adjustVessel', { type: 'adjustVessel', morale: 5 }, () => ({ vessel: null }), null, { motif: 'sansNavire' }],
    ['leaveVessel', { type: 'leaveVessel', devenir: 'perdu' }, () => ({ vessel: null }), null, { motif: 'sansNavire' }],
    ['grantFavor', { type: 'grantFavor', niveau: 'mineure', owedTo: 'x', desc: 'y' }, () => ({ party: [mort()] }), null, { motif: 'aucuneCible' }],
    ['ops (rôle sans titulaire)', { type: 'ops', on: { role: { id: 'navigateur' } }, ops: [{ op: 'wounds', amount: 1 }] }, () => ({}), null, { motif: 'roleSansTitulaire', role: { id: 'navigateur' } }],
    ['ops (navire absent)', { type: 'ops', on: 'navire', ops: [{ op: 'wounds', amount: 1 }] }, () => ({ vessel: null }), null, { motif: 'sansNavire' }],
    ['ops (groupe sans vivant)', { type: 'ops', on: 'groupe', ops: [{ op: 'wounds', amount: 1 }] }, () => ({ party: [mort()] }), null, { motif: 'aucuneCible' }],
    ['zoneBlast', { type: 'zoneBlast', center: { x: 7, y: 7 }, radius: 0, ops: [{ op: 'wounds', amount: 1 }] }, () => ({}), null, { motif: 'aucuneCible' }],
    ['inflictDisease', { type: 'inflictDisease', disease: 'infection-de-test' }, () => ({}), () => { banc.getState().jouerAction(SOEUR, 'soigner'); draineCascade(banc.getState); }, { motif: 'maladieDejaPortee', qui: nomDe(heros()), maladie: { id: 'infection-de-test' } }],
    ['inflictHunger', { type: 'inflictHunger', jours: 1, target: 'groupe' }, () => ({ party: [mort()] }), null, { motif: 'aucuneCible' }],
    ['inflictThirst', { type: 'inflictThirst', jours: 1, target: 'groupe' }, () => ({ party: [mort()] }), null, { motif: 'aucuneCible' }],
    ['exposureNight', { type: 'exposureNight', kind: 'froid', count: 1, target: 'groupe' }, () => ({ party: [mort()] }), null, { motif: 'aucuneCible' }],
    ['waterExposure', { type: 'waterExposure', mode: 'ingestion', target: 'groupe' }, () => ({ party: [mort()] }), null, { motif: 'aucuneCible' }],
    ['inflictPsychology', { type: 'inflictPsychology', kind: 'peur', indice: 1, label: 'Vision', target: 'groupe' }, () => ({ party: [mort()] }), null, { motif: 'aucuneCible' }],
    ['ambitionLost', { type: 'ambitionLost' }, () => { banc.recomposer(catalogueDuBanc({ 'psycho-acquisition-optionnelle': false })); return {}; }, null, { motif: 'regleEteinte', regle: { id: 'psycho-acquisition-optionnelle' } }],
    ['revealClue', revelee, () => ({ campaignNarratif: NARRATIF }), () => applyEffects(banc.getState, banc.setState, [revelee]), { motif: 'indiceSansNouveau', qui: dataLabel(LETTRE.titre) }],
    ['discreditClue', ecartee, () => ({ campaignNarratif: NARRATIF }), () => applyEffects(banc.getState, banc.setState, [ecartee]), { motif: 'indiceSansNouveau', qui: dataLabel(LETTRE.titre) }],
    ['moveEntity', { type: 'moveEntity', id: { id: 'statue' }, to: { x: 3, y: 3 } }, () => ({}), null, { motif: 'entiteAbsente', id: 'statue' }],
    ['endDialogue', { type: 'endDialogue' }, () => ({}), null, { motif: 'aucunDialogue' }],
    ['inflictDisease (héros absent)', { type: 'inflictDisease', disease: 'infection-de-test', heroId: 'absent' }, () => ({}), null, { motif: 'aucuneCible' }],
    ['ambitionLost (héros absent)', { type: 'ambitionLost', heroId: 'absent' }, () => { banc.recomposer(catalogueDuBanc({ 'psycho-acquisition-optionnelle': true })); return {}; }, null, { motif: 'aucuneCible' }],
    ['inflictTrauma', { type: 'inflictTrauma', trauma: { id: 'fracture-bras-mineure' }, localisation: 'brasD', heroId: 'absent' }, () => ({}), null, { motif: 'aucuneCible' }],
    ['giveSin', { type: 'giveSin', amount: 1, heroId: 'absent' }, () => ({}), null, { motif: 'aucuneCible' }],
    ['givePossession', { type: 'givePossession', nature: 'bete', possession: { id: 'cheval', type: 'creature' }, heroId: 'absent' }, () => ({}), null, { motif: 'aucuneCible' }],
    ['inflictNightmares', { type: 'inflictNightmares', heroId: 'absent' }, () => ({}), null, { motif: 'aucuneCible' }],
    ['giveTrapping', { type: 'giveTrapping', custom: 'Fiole', heroId: 'absent' }, () => ({}), null, { motif: 'aucuneCible' }],
    ['poserAmbition', { type: 'poserAmbition', ambitionId: 'inconnue', heroId: 'absent' }, () => ({}), null, { motif: 'aucuneCible' }],
    ['ops (péril du bateau hors descente)', { type: 'ops', on: 'groupe', ops: [{ op: 'perilDuBateau', peril: { id: 'encrassement' } }] }, () => ({}), null, { motif: 'horsDeLaDescente' }],
    ['ops (activité hors Étape)', { type: 'ops', on: 'groupe', ops: [{ op: 'activiteDeVoyageSupplementaire' }] }, () => ({}), null, { motif: 'horsDEtape' }],
    ['ops (bête perdue sans fuite)', { type: 'ops', on: 'groupe', ops: [{ op: 'finDeLaFuite', issue: 'perdue' }] }, () => ({}), null, { motif: 'sansBeteEnFuite' }],
  ];
  it.each(SANS_EFFET)('%s : l’effet qui ne ferait rien est refusé, sans horloge ni usage', (_type, e, etat, avant, raison) => {
    poser(effet(e), [heros()], soeur(true), etat(), avant === null);
    avant?.();
    banc.setState({ journal: [] });
    expect(raisonDuHandler(e), 'la raison du handler').toEqual(raison);
    const r = jouerLOffre();
    expect([r.refus, r.dit], 'l’offre la porte, le verbe la dit').toEqual([raison, raison]);
    expect(r.minutes).toBe(0);
    expect(r.toujoursOfferte).toBe(true);
  });

  it('les refus que le verdict de `jouerAction` couvre avant eux (combat, nuit à régler) : lus au registre', () => {
    const s = banc.getState();
    expect(EFFECT_HANDLERS.startMassBattle.refusDOuverture({ type: 'startMassBattle', battle: { puissanceAlliee: 50, puissanceEnnemie: 50, plannedRounds: 3 } }, { ...s, battle: {} as Jeu['battle'] })).toEqual({ motif: 'enCombat', effet: 'startMassBattle' });
    expect(EFFECT_HANDLERS.rest.refusDOuverture({ type: 'rest', jours: 1 }, { ...s, battle: {} as Jeu['battle'] })).toEqual({ motif: 'enCombat', effet: 'rest' });
    expect(EFFECT_HANDLERS.rest.refusDOuverture({ type: 'rest', jours: 1 }, { ...s, pendingRest: {} as Jeu['pendingRest'] })).toEqual({ motif: 'nuitARegler' });
  });

  it('une `transition` refusée hors de l’offre (déclencheur) ne retient aucune scène d’où revenir', () => {
    poser(effet({ type: 'journal' }), [heros()], soeur(true), { previousScene: null });
    applyEffects(banc.getState, banc.setState, [{ type: 'transition', scene: { id: 'nulle-part' } }]);
    expect(banc.getState().previousScene).toBeNull();
  });

  it('une `sequence` dont une étape agit s’ouvre, et l’action joue cette étape', () => {
    poser({ kind: 'sequence', etapes: [effet({ type: 'transitionBack' }), effet({ type: 'setFlag', flag: 'tire' })] }, [heros()], soeur(true), { previousScene: null });
    const r = jouerLOffre();
    expect(r.refus).toBeUndefined();
    expect(banc.getState().flags.tire).toBe(true);
  });

  it('une `sequence` dont CHAQUE étape est refusée est refusée, et dit le refus de la première', () => {
    poser({ kind: 'sequence', etapes: [effet({ type: 'transitionBack' }), effet({ type: 'endDialogue' })] }, [heros()], soeur(true), { previousScene: null });
    const r = jouerLOffre();
    expect(r.refus).toEqual({ motif: 'aucuneSceneDOrigine' });
    expect(r.dit).toEqual(r.refus);
    expect(r.minutes).toBe(0);
  });

  it('le verdict d’une `sequence` : la raison de sa première étape quand chacune est refusée, aucune sinon', () => {
    const seq: Flow = { kind: 'sequence', etapes: [effet({ type: 'endDialogue' }), effet({ type: 'transitionBack' })] };
    poser(effet({ type: 'journal' }), [heros()], soeur(true), { previousScene: null });
    expect(refusDOuvrirLeFlow(banc.getState(), seq)).toEqual({ motif: 'aucunDialogue' });
    banc.setState({ previousScene: { id: 'hospice', pos: { x: 1, y: 1 } } });
    expect(refusDOuvrirLeFlow(banc.getState(), seq)).toBeNull();
  });

  it('le Flow que l’hôte joue (`jouerLeFlowDeScene`) rédige la raison de son refus d’ouverture', () => {
    poser(effet({ type: 'journal' }), [heros()]);
    const partie = creerPartie(banc.getState(), ENTREES_DU_BANC);
    try {
      const resultat = partie.jouerLeFlowDeScene({ flow: effet({ type: 'endDialogue' }) });
      expect([resultat.issue, resultat.refus]).toEqual(['refusee', { motif: 'aucunDialogue' }]);
    } finally {
      partie.fermer();
    }
  });

  it('`ops` : une op du monde que le meneur joue ouvre la feuille, même quand son rôle n’a pas de titulaire', () => {
    poser(effet({ type: 'ops', on: { role: { id: 'navigateur' } }, ops: [{ op: 'money', montant: { brass: 240 }, groupe: true }, { op: 'wounds', amount: 1 }] }), [heros()]);
    const avant = toBrass(partyMoneyTotal(banc.getState));
    const r = jouerLOffre();
    expect(r.refus).toBeUndefined();
    expect(toBrass(partyMoneyTotal(banc.getState)) - avant).toBe(240);
  });
});
