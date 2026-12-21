/**
 * Un refus de tentative est une raison typée (`RaisonDuRefus`) produite à sa source, portée au journal par l'entrée
 * `refus` et rédigée par la table unique `humanizeRefus`. LDB 09 l.30 ; #6719
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { refusNePeutTenter, refusPersonneNePeutTenter } from '../engine/skills';
import { entreeDeRefus, type RaisonDuRefus } from '../engine/journal';
import { humanizeRefus } from './codex/humanize';
import { redigerLEntree } from '../hote/journal';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { careerLabelFor, refLabel } from '../data/schemas/catalogue/libelles';
import { nomDe } from '../engine/nom';
import { t } from '../i18n';
import { dataLabel } from '../data/schemas/dataLabel';
import { runCascadeImmediate, startCascade } from './cascade';
import { spyApplier, TESTE_DE_TEST } from './cascade.testkit';
import { avecLesTables, cleDeFixture } from './noyau.testkit';
import { tablesDuJeu } from './tablesDuJeu';
import { bandStep, monoStep, rollStep } from './rollSeam';
import { combatStakeRef } from '../data';
import { CHAR_LABELS, type Combatant, type Weapon } from '../engine/types';
import { attackPlan, firedAttackBlock, heldGroundStanceBlock } from './combatFlow';
import { refusActionDepensee, refusEngage, refusSetDejaChange } from './refusDuTour';
import { refusDEmpoignade, refusDuPrixDeLEmpoignade, selectedAttackOption } from './combatManeuvers';
import { refusDAttaque } from './targetingModes';
import { setEngaged } from '../engine/engagement';
import { cleDeLaPriseResolue } from '../engine/grapple';
import { applyEffects } from './combatEffects';
import { amorcerLaBataille } from './massBattleFlow';
import { startGroundPursuit } from './pursuitFlow';
import { poser as poserLeCombat } from './combatDeTest.testkit';
import { emptyScene } from './monde/scene';
import { collectionDuCatalogue } from '../data/schemas/catalogue/catalogue';
import { premierOffert } from '../data/schemas/catalogue/semences';
import { refusDeLInterlude } from './interludeFlow';
import { refusDuReposClos } from './restFlow';
import { refusDeQuitterLaScene } from './entreeEnScene';
import { refusDeLaDesignation } from './campagne';
import { refusDuMarchand } from './merchantFlow';
import { initialNet, type Jeu } from './etat';
import { refusComposition, refusDeLancer, refusDeMettreEnReserve } from './partyFlow';
import { refusDuBudget } from './creation/engagement';
import { refusDeDecisionDeGroupe } from './netOwnership';
import { nomDuSiege, refusDAttribuerLeHeros, refusDuSiegeMJ } from './sieges';
import { ACTION_GATES, actionGate, etatDeLaBarre, refusDeFocalisation, refusDuGeste } from './actionRegistry';
import { nomEnVue } from './visionDuGroupe';
import type { GesteDuNoyau } from './actionsDuNoyau';
import { focusWindLabel, isArcaneSpell } from '../engine/magic';
import { garanti } from '../lib/garanti';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const INCONSCIENT = { conditions: [{ id: 'inconscient', value: 1 }] } satisfies Partial<Combatant>;
/** Une action authorée de la donnée, nommée comme `engine/activities.ts` nomme la sienne (`dataLabel(def.label)`). */
const ACTION_AUTHOREE = { label: 'Calfatage d’urgence' };
const CALFATAGE = dataLabel(ACTION_AUTHOREE.label);
const [HILDA, DAGUE, MULE, CHARRETTE] = [{ label: 'Hilda' }, { label: 'Dague' }, { label: 'Mule' }, { label: 'Charrette' }].map((e) => dataLabel(e.label));

describe('le moteur rend la raison, la table la rédige', () => {
  it('`refusNePeutTenter` et `refusPersonneNePeutTenter` rendent la raison `nonTentable`, sans texte', () => {
    const c = combattantDeTest({ id: 'c', label: 'Hilda' });
    expect(refusNePeutTenter(c, { skill: { id: 'guerison' } })).toEqual({ motif: 'nonTentable', qui: nomDe(c), quoi: { skill: { id: 'guerison' } } });
    expect(refusPersonneNePeutTenter({ action: CALFATAGE })).toEqual({ motif: 'nonTentable', qui: null, quoi: { action: CALFATAGE } });
  });

  it('`humanizeRefus` rédige le porteur nommé et le groupe entier', () => {
    const c = combattantDeTest({ id: 'c', label: 'Hilda' });
    const guerison = refLabel('skills', { id: 'guerison' }, undefined, banc.getState().catalogue);
    expect(humanizeRefus(refusNePeutTenter(c, { skill: { id: 'guerison' } }))).toBe(`Hilda ne peut pas tenter le Test de ${guerison}.`);
    expect(humanizeRefus(refusPersonneNePeutTenter({ action: CALFATAGE }))).toBe('Personne dans le groupe ne peut tenter « Calfatage d’urgence ».');
  });

  it('la table rédige les refus des gestes de l’objet et du bien : chaque nom à sa place, le geste choisit la clé de « pas avec le groupe »', () => {
    const [qui, objet, porteur, destinataire] = [HILDA, DAGUE, MULE, CHARRETTE];
    expect([
      humanizeRefus({ motif: 'poserConjure', objet }),
      humanizeRefus({ motif: 'stowTooBig', qui, objet }),
      humanizeRefus({ motif: 'giveSelf', porteur, objet }),
      humanizeRefus({ motif: 'poserHorsDuGroupe', porteur, objet }),
      humanizeRefus({ motif: 'giveNotColocated', porteur, destinataire, objet }),
      humanizeRefus({ motif: 'ailleurs', chose: porteur }),
      humanizeRefus({ motif: 'pasAvecLeGroupe' }),
      humanizeRefus({ motif: 'pasAvecLeGroupe', geste: 'embarquer' }),
      humanizeRefus({ motif: 'embarquementNature', enfant: 'engin', hote: 'navire' }),
      humanizeRefus({ motif: 'embarquementCapacite', used: 320, capacity: 300 }),
    ]).toEqual([
      t('pf.poserConjure', { item: objet }),
      t('pf.stowTooBig', { name: qui, item: objet }),
      t('pf.giveSelf', { from: porteur, item: objet }),
      t('pf.poserHorsDuGroupe', { from: porteur, item: objet }),
      t('pf.giveNotColocated', { from: porteur, to: destinataire, item: objet }),
      t('pos.ailleurs', { chose: porteur }),
      t('pos.pasAvecLeGroupe'),
      t('pos.embarquerPasAvecLeGroupe'),
      t('pos.embarkNatureRefused', { childNature: 'engin', hostNature: 'navire' }),
      t('pos.embarkCapacityRefused', { used: 320, capacity: 300 }),
    ]);
  });

  it('la table rédige les refus de la dépense de PX : cibles d’avancement, nombres, enveloppes, composants', () => {
    const cat = banc.getState().catalogue;
    const [qui, objet] = [HILDA, DAGUE];
    const [savoir, lireEcrire, drain] = [refLabel('skills', { id: 'savoir' }, undefined, cat), refLabel('talents', { id: 'lire-ecrire' }, undefined, cat), refLabel('spells', { id: 'drain' }, undefined, cat)];
    const competence = { id: 'savoir' };
    expect([
      humanizeRefus({ motif: 'figee' }),
      humanizeRefus({ motif: 'texte', max: 200 }),
      humanizeRefus({ motif: 'unknownSlot', qui }),
      humanizeRefus({ motif: 'pxInsuffisantsDuHeros', qui, cout: 25 }),
      humanizeRefus({ motif: 'charNeedsMentor', qui, quoi: { kind: 'caracteristique', char: 'capacite-de-combat' } }),
      humanizeRefus({ motif: 'advancedSkillOutOfCareer', qui, competence }),
      humanizeRefus({ motif: 'skillNotAcquirable', qui, competence }),
      humanizeRefus({ motif: 'talentOutOfCareer', qui, talent: { id: 'lire-ecrire' } }),
      humanizeRefus({ motif: 'progressionRefusee', qui, quoi: { talent: { id: 'lire-ecrire' } }, raison: { motif: 'talentMax' } }),
      humanizeRefus({ motif: 'progressionRefusee', qui, quoi: { kind: 'competence', competence }, raison: { motif: 'pxInsuffisantsDuHeros', qui, cout: 10 } }),
      humanizeRefus({ motif: 'careerRefused', qui, raison: { motif: 'talentMax' } }),
      humanizeRefus({ motif: 'designateRefused', qui, raison: { motif: 'alreadyDesignated' } }),
      humanizeRefus({ motif: 'sortAbsent', id: 'drain-inexistant' }),
      humanizeRefus({ motif: 'spellUnknown', qui, sort: { id: 'drain' } }),
      humanizeRefus({ motif: 'componentArcaneOnly', sort: { id: 'drain' } }),
      humanizeRefus({ motif: 'componentNotAComponent', objet }),
      humanizeRefus({ motif: 'componentAlreadyBound', objet, sort: { id: 'drain' } }),
    ]).toEqual([
      t('pf.destinee.figee'),
      t('pf.destinee.texte', { max: 200 }),
      t('pf.unknownSlot', { name: qui }),
      t('pf.notEnoughXp', { name: qui, cost: 25 }),
      t('pf.charNeedsMentor', { name: qui, what: CHAR_LABELS['capacite-de-combat'] }),
      t('pf.advancedSkillOutOfCareer', { name: qui, what: savoir }),
      t('pf.skillNotAcquirable', { name: qui, what: savoir }),
      t('pf.talentOutOfCareer', { name: qui, label: lireEcrire }),
      t('pf.refused', { name: qui, what: lireEcrire, reason: t('adv.talentMax') }),
      t('pf.refused', { name: qui, what: savoir, reason: t('pf.notEnoughXp', { name: qui, cost: 10 }) }),
      t('pf.careerRefused', { name: qui, reason: t('adv.talentMax') }),
      t('pf.designateRefused', { name: qui, reason: humanizeRefus({ motif: 'alreadyDesignated' }) }),
      t('pf.spellNotFound', { id: 'drain-inexistant' }),
      t('pf.spellUnknown', { name: qui, spell: drain }),
      t('pf.componentArcaneOnly', { spell: drain }),
      t('pf.componentNotAComponent', { item: objet }),
      t('pf.componentAlreadyBound', { item: objet, spell: drain }),
    ]);
  });

  it('le grappin retenu rédige sa raison de pose par la même table', () => {
    const fait = { genre: 'retenue', coque: nomDe(combattantDeTest({ id: 'aigle', label: 'L’Aigle' })), refus: 'echouage' } as const;
    expect(redigerLEntree({ sorte: 'grappin', fait })).toBe('L’Aigle reste en place au bout de ses lignes de grappin : L’Aigle ne passe pas : sa coque s’échouerait.');
  });
});

describe('un champ de nom de la raison ne tient que le nom frappé par un minteur (`NomDeDonnee`, #6853)', () => {
  it('une phrase composée par `t()` ne compile ni dans `qui` ni dans `texte`', () => {
    // @ts-expect-error — une phrase composée n'est pas un nom de donnée
    const r1: RaisonDuRefus = { motif: 'sansMise', qui: t('pf.refused', { name: 'X', what: 'Y', reason: 'Z' }) };
    // @ts-expect-error — une phrase composée n'est pas un nom de donnée
    const r2: RaisonDuRefus = { motif: 'accesReserve', texte: t('tour.refus.mainTenue') };
    expect([r1.motif, r2.motif]).toEqual(['sansMise', 'accesReserve']);
  });
});

describe('la cascade sans fenêtre trace le refus d’une ligne non tentable en entrée `refus`', () => {
  const BANDE = cleDeFixture('bande-refus');
  const MONO = cleDeFixture('mono-refus');
  const journalApres = (avant: number) => banc.getState().journal.slice(avant);

  beforeEach(() => {
    avecLesTables({ appliers: { ...tablesDuJeu().appliers, [BANDE]: spyApplier([], () => null), [MONO]: spyApplier([], () => null) } });
  });

  it('bande : la rangée non tentable donne `refus`, la rangée tentable son `jet`, aucune `ligne`', () => {
    const ko = combattantDeTest({ id: 'ko', label: 'Otto', kind: 'heros', ...INCONSCIENT });
    const ok = combattantDeTest({ id: 'ok', label: 'Lise', kind: 'heros' });
    banc.setState({ party: [ko, ok], journal: [], pendingCascade: null, battle: null });
    const ligne = (c: Combatant, refus?: ReturnType<typeof refusNePeutTenter>) =>
      ({ difficulty: 'intermediaire' as const, teste: TESTE_DE_TEST, id: c.id, interactive: true, result: null, ...rollStep({ actor: c, test: TESTE_DE_TEST, difficulty: 'intermediaire', ...(refus ? { refus } : {}) }) });
    const refus = refusNePeutTenter(ko, TESTE_DE_TEST);
    const step = bandStep({ id: 'bande', kind: BANDE }, [ligne(ko, refus), ligne(ok)])!;
    const avant = banc.getState().journal.length;
    runCascadeImmediate(banc.getState, banc.setState, [step]);
    expect(journalApres(avant)).toEqual([
      { sorte: 'refus', raison: { motif: 'nonTentable', qui: nomDe(ko), quoi: TESTE_DE_TEST } },
      expect.objectContaining({ sorte: 'jet' }),
    ]);
  });

  it('mono : l’étape non tentable d’un porteur qu’aucun siège ne tient, validée d’office, donne son entrée `refus`', () => {
    const ko = combattantDeTest({ id: 'ko', label: 'Otto', kind: 'pnj', ...INCONSCIENT });
    banc.setState({ party: [], journal: [], pendingCascade: null, battle: null });
    const refus = refusNePeutTenter(ko, { skill: { id: 'ragot' } });
    const step = monoStep({
      id: 'mono', kind: MONO, label: t('mf.rechercheActive'), actor: ko, difficulty: 'intermediaire', stake: combatStakeRef('marchand-ragot'),
      ligne: { test: { skill: { id: 'ragot' } }, refus },
    })!;
    const avant = banc.getState().journal.length;
    startCascade(banc.getState, banc.setState, { title: 'X', purpose: 'test', steps: [step] });
    banc.getState().jetValider('cascade');
    expect(journalApres(avant)).toEqual([entreeDeRefus(refus)]);
  });
});

describe('un Effet ou un flux refusé écrit au journal sa raison typée, jamais une chaîne', () => {
  const MIRA = combattantDeTest({ id: 'mira', label: 'Mira', kind: 'heros' });
  const poserLeGroupe = () =>
    banc.setState({ party: [MIRA], journal: [], battle: null, scene: emptyScene('vide', 6, 6, banc.getState().catalogue), pendingCascade: null });

  it('`learnSpell` sur un héros absent du groupe : `herosInconnu`', () => {
    poserLeGroupe();
    const sort = premierOffert(collectionDuCatalogue('spells', banc.getState().catalogue), 'sort de l’apprentissage');
    applyEffects(banc.getState, banc.setState, [{ type: 'learnSpell', sort: { id: sort }, heroId: 'absent' }]);
    expect(banc.getState().journal).toEqual([entreeDeRefus({ motif: 'herosInconnu', id: 'absent' })]);
  });

  it('`castSpell` d’un lanceur absent : `lanceurAbsent`', () => {
    poserLeGroupe();
    applyEffects(banc.getState, banc.setState, [{ type: 'castSpell', casterId: 'absent', sort: { id: 'sort-absent' }, mode: 'jet' }]);
    expect(banc.getState().journal).toEqual([entreeDeRefus({ motif: 'lanceurAbsent', id: 'absent' })]);
  });

  it('`medicalAid` d’un médecin absent de la scène : `medecinAbsent`', () => {
    poserLeGroupe();
    applyEffects(banc.getState, banc.setState, [{ type: 'medicalAid', acts: [{ act: 'blessures' }], entityId: { id: 'absent' } }]);
    expect(banc.getState().journal).toEqual([entreeDeRefus({ motif: 'medecinAbsent', id: 'absent' })]);
  });

  it('bataille de masse amorcée en plein combat tactique : `enCombat` de l’effet `startMassBattle`', () => {
    poserLeCombat(banc, [MIRA], MIRA.id);
    banc.setState({ journal: [] });
    amorcerLaBataille(banc.getState, banc.setState, { puissanceAlliee: 50, puissanceEnnemie: 50 });
    expect(banc.getState().journal).toEqual([entreeDeRefus({ motif: 'enCombat', effet: 'startMassBattle' })]);
  });

  it('interlude en plein combat : `enCombat` de l’effet `interlude`, seul refus que l’ouverture dit au journal', () => {
    banc.recomposer(catalogueDuBanc({ 'interlude-actif': true }));
    poserLeCombat(banc, [MIRA], MIRA.id);
    banc.setState({ journal: [] });
    applyEffects(banc.getState, banc.setState, [{ type: 'interlude', weeks: 1 }]);
    expect(banc.getState().journal).toEqual([entreeDeRefus({ motif: 'enCombat', effet: 'interlude' })]);

    banc.recomposer(catalogueDuBanc({ 'interlude-actif': false }));
    poserLeGroupe();
    applyEffects(banc.getState, banc.setState, [{ type: 'interlude', weeks: 1 }]);
    expect([banc.getState().journal, banc.getState().interlude]).toEqual([[], null]);
  });

  it('poursuite sans adversaire : `poursuiteSansParticipant`', () => {
    poserLeGroupe();
    startGroundPursuit(banc.getState, banc.setState, { foes: [], distance: 3, skill: 'athletisme' });
    expect(banc.getState().journal).toEqual([entreeDeRefus({ motif: 'poursuiteSansParticipant' })]);
  });
});

describe('le verdict d’ouverture d’un Effet rend sa raison typée', () => {
  const MORT = combattantDeTest({ id: 'mort', label: 'Otto', kind: 'heros', dead: true });
  const etat = () => banc.getState();

  it('`refusDeLInterlude` : règle éteinte, combat, interlude ouvert, aucun héros vivant', () => {
    banc.recomposer(catalogueDuBanc({ 'interlude-actif': false }));
    expect(refusDeLInterlude(etat())).toEqual({ motif: 'regleEteinte', regle: { id: 'interlude-actif' } });
    banc.recomposer(catalogueDuBanc({ 'interlude-actif': true }));
    expect([
      refusDeLInterlude({ ...etat(), battle: {} as Jeu['battle'] }),
      refusDeLInterlude({ ...etat(), interlude: {} as Jeu['interlude'] }),
      refusDeLInterlude({ ...etat(), party: [MORT] }),
    ]).toEqual([{ motif: 'enCombat', effet: 'interlude' }, { motif: 'interludeDejaOuvert' }, { motif: 'sansHerosVivant' }]);
  });

  it('`refusDuReposClos` : combat, nuit à régler', () => {
    expect([
      refusDuReposClos({ battle: {} as Jeu['battle'], pendingRest: null }),
      refusDuReposClos({ battle: null, pendingRest: {} as Jeu['pendingRest'] }),
      refusDuReposClos({ battle: null, pendingRest: null }),
    ]).toEqual([{ motif: 'enCombat', effet: 'rest' }, { motif: 'nuitARegler' }, null]);
  });

  it('`refusDeQuitterLaScene`, `refusDeLaDesignation`, `refusDuMarchand` : scène, héros vivant, marchand', () => {
    banc.setState({ scene: emptyScene('vide', 6, 6, etat().catalogue) });
    expect([
      refusDeQuitterLaScene('nulle-part'),
      refusDeLaDesignation({ party: [MORT] }),
      refusDuMarchand(etat(), 'absent'),
    ]).toEqual([{ motif: 'sceneInconnue', id: 'nulle-part' }, { motif: 'sansHerosVivant' }, { motif: 'marchandAbsent', id: 'absent' }]);
  });
});

describe('la composition du groupe, la table et l’engagement rendent leur raison typée', () => {
  const etat = () => banc.getState();
  const HEROS = combattantDeTest({ id: 'hilda', label: 'Hilda', kind: 'heros' });

  it('`refusDeLancer` : invité, groupe vide ; `refusComposition` : combat ; `refusDeMettreEnReserve` : héros hors du groupe', () => {
    expect([
      refusDeLancer({ ...etat(), net: { ...initialNet(), mode: 'invite' } }),
      refusDeLancer({ ...etat(), party: [] }),
      refusComposition({ battle: {} as Jeu['battle'] }),
      refusDeMettreEnReserve({ ...etat(), party: [HEROS], tientUneReserve: true }, 'absent'),
    ]).toEqual([{ motif: 'waiting' }, { motif: 'empty' }, { motif: 'partyInCombat' }, { motif: 'herosInconnu', id: 'absent' }]);
  });

  it('`refusDeDecisionDeGroupe` nomme le siège qui décide ; `refusDAttribuerLeHeros`, `refusDuSiegeMJ` : héros absent, siège hors de la table', () => {
    const net = { ...initialNet(), mode: 'hote' as const, seatNames: { 0: 'Hôte', 1: 'Invité' }, slots: [0, 0, 0, 1] };
    banc.setState({ net });
    expect([
      refusDeDecisionDeGroupe({ ...etat(), net: { ...net, mySeat: 1 } }),
      refusAttribution(net),
      refusDuSiegeMJ(net, 7),
    ]).toEqual([{ motif: 'siege', siege: nomDuSiege(net, 0) }, { motif: 'herosAbsentDuGroupe' }, { motif: 'siegeHorsDeLaTable' }]);
  });

  it('`refusDuBudget` : un budget non entier ou négatif', () => {
    const argent = { gold: 0, silver: -1, brass: 0 };
    expect(refusDuBudget({ px: 1.5, argent })).toEqual({ motif: 'budgetInvalide', px: 1.5, argent });
  });

  it('la table rédige les raisons de la composition, de la table et de l’engagement, chaque nom à sa place', () => {
    const cat = etat().catalogue;
    expect([
      humanizeRefus({ motif: 'partyFull', max: 4 }),
      humanizeRefus({ motif: 'partyDuplicate', qui: HILDA }),
      humanizeRefus({ motif: 'prosthesisTrained', qui: HILDA, objet: DAGUE }),
      humanizeRefus({ motif: 'tenueParLIA', compagnie: MULE }),
      humanizeRefus({ motif: 'siege', siege: CHARRETTE }),
      humanizeRefus({ motif: 'creationDejaOuverte', siege: CHARRETTE }),
      humanizeRefus({ motif: 'budgetInvalide', px: 1.5, argent: { gold: 2, silver: 3, brass: 4 } }),
      humanizeRefus({ motif: 'editionHorsCoeur', edition: '5e', coeur: '4e' }),
      humanizeRefus({ motif: 'niveauHorsCarriere', carriere: { id: 'chasseur' }, niveau: 9 }, cat),
      humanizeRefus({ motif: 'repartitionDesPoints', raison: { motif: 'partyInCombat' } }),
      humanizeRefus({ motif: 'ficheInconnue', id: 'gobelin' }),
    ]).toEqual([
      t('pf.partyFull', { max: 4 }),
      t('pf.partyDuplicate', { name: HILDA }),
      t('pf.prosthesisTrained', { name: HILDA, item: DAGUE }),
      t('compagnie.tenueParLIA', { compagnie: MULE }),
      t('groupe.refus.siege', { siege: CHARRETTE }),
      t('creation.refus.ouverte', { siege: CHARRETTE }),
      t('party.budgetInvalide', { px: 1.5, or: 2, argent: 3, cuivre: 4 }),
      t('party.editionHorsCoeur', { edition: '5e', coeur: '4e' }),
      t('parcours.refus.niveau', { carriere: careerLabelFor({ career: 'chasseur' }, cat), niveau: 9 }),
      t('crea.repartitionDesPoints', { raison: t('pf.partyInCombat') }),
      t('party.ficheInconnue', { id: 'gobelin' }),
    ]);
  });
});

const refusAttribution = (net: Jeu['net']) => refusDAttribuerLeHeros(net, [], 'absent', 0);

describe('les verdicts d’offre du registre rendent leur raison typée', () => {
  const LANCEUR = { id: 'mage', label: 'Hilda', kind: 'heros' as const };
  const FOCALISATION = { id: 'focalisation', advances: 10, characteristic: 'force-mentale' as const };

  it('`refusDeFocalisation` : sort non focalisable, Focalisation non maîtrisée, Focalisation bloquée, sinon rien', () => {
    const cat = banc.getState().catalogue;
    const sorts = collectionDuCatalogue('spells', cat);
    const mineur = garanti(sorts.find((s) => !isArcaneSpell(s)), 'mineur', 'sort hors Arcane');
    const commun = garanti(sorts.find((s) => isArcaneSpell(s) && !focusWindLabel(s, cat)), 'commun', 'sort d’Arcane commun');
    const profane = combattantDeTest(LANCEUR);
    const mage = combattantDeTest({ ...LANCEUR, skills: [FOCALISATION] });
    const vue = { label: 'Vue assombrie', skill: 'focalisation', blocked: true, roundsLeft: 3 };
    const aveugle = combattantDeTest({ ...LANCEUR, skills: [FOCALISATION], castPenalties: [vue] });
    expect([
      refusDeFocalisation(mage, mineur, cat),
      refusDeFocalisation(profane, commun, cat),
      refusDeFocalisation(aveugle, commun, cat),
      refusDeFocalisation(mage, commun, cat),
    ]).toEqual([
      { motif: 'spellNotFocusable' },
      { motif: 'noFocusSkill', qui: nomDe(profane), sort: { id: commun.id } },
      { motif: 'focusBlocked', par: dataLabel(vue.label) },
      null,
    ]);
  });

  it('la gate `navire-action` dit l’Action déjà dépensée', () => {
    const navire = combattantDeTest({ id: 'navire', label: 'Charrette' });
    poserLeCombat(banc, [navire], navire.id);
    const battle = { ...banc.getState().battle!, acted: true };
    expect(ACTION_GATES['navire-action']({ active: navire, battle, scene: null, gameTime: 0 }))
      .toEqual({ ok: false, reason: humanizeRefus({ motif: 'actionSpent' }) });
  });

  it('la table rédige les raisons du registre, la clé de Focalisation choisie par le Vent du sort', () => {
    const cat = banc.getState().catalogue;
    const sorts = collectionDuCatalogue('spells', cat).filter((s) => isArcaneSpell(s));
    const venteux = garanti(sorts.find((s) => focusWindLabel(s, cat)), 'venteux', 'sort d’Arcane à Vent');
    const commun = garanti(sorts.find((s) => !focusWindLabel(s, cat)), 'commun', 'sort d’Arcane commun');
    const action = garanti(collectionDuCatalogue('actions', cat)[0], 'action', 'action');
    expect([
      humanizeRefus({ motif: 'noFocusSkill', qui: HILDA, sort: { id: venteux.id } }, cat),
      humanizeRefus({ motif: 'noFocusSkill', qui: HILDA, sort: { id: commun.id } }, cat),
      humanizeRefus({ motif: 'focusBlocked', par: DAGUE }),
      humanizeRefus({ motif: 'reserveDUnAutreVent', vent: MULE }),
      humanizeRefus({ motif: 'offreAbsente', action: { id: action.id } }, cat),
      humanizeRefus({ motif: 'actionSpent' }),
      humanizeRefus({ motif: 'mouvementEpuise', qui: HILDA }),
      humanizeRefus({ motif: 'mouvementEntrelace', qui: HILDA }),
      humanizeRefus({ motif: 'noTrample' }),
    ]).toEqual([
      t('agate.noFocusSkillWind', { name: HILDA, wind: focusWindLabel(venteux, cat)! }),
      t('agate.noFocusSkill', { name: HILDA }),
      t('agate.focusBlocked', { reason: DAGUE }),
      t('agate.reserveDUnAutreVent', { wind: MULE }),
      t('jouerAction.refus.offreAbsente', { action: action.label }),
      t('agate.actionSpent'),
      t('geste.refus.mouvementEpuise', { name: HILDA }),
      t('geste.refus.mouvementEntrelace', { name: HILDA }),
      t('agate.noTrample'),
    ]);
  });
});

describe('la barre et les offres du registre rendent leur raison typée', () => {
  const HEROS = { id: 'h', label: 'Hilda', kind: 'heros' as const };
  const ENNEMI = { id: 'e', label: 'Gorbad', kind: 'ennemi' as const };

  it('`etatDeLaBarre` : personne n’agit, l’actif n’est pas piloté, une fenêtre tient la main', () => {
    const [heros, ennemi] = [combattantDeTest(HEROS), combattantDeTest(ENNEMI)];
    const barre = () => etatDeLaBarre(banc.getState());
    const formes = [barre()];
    poserLeCombat(banc, [ennemi, heros], ennemi.id);
    formes.push(barre());
    const qui = garanti(nomEnVue(banc.getState(), ennemi.id), ennemi.id, 'nom de l’ennemi');
    poserLeCombat(banc, [heros, ennemi], heros.id);
    banc.setState({ pendingDualStrike: { attackerId: heros.id } as never });
    formes.push(barre());
    expect(formes).toEqual([
      { forme: 'spectatrice', raison: humanizeRefus({ motif: 'personneNAgit' }) },
      { forme: 'spectatrice', raison: humanizeRefus({ motif: 'nonPilote', qui }) },
      { forme: 'tenue', raison: humanizeRefus({ motif: 'mainTenue' }) },
    ]);
  });

  it('une action inconnue, un geste qu’aucune offre ne déclare, et les gates de la barre', () => {
    const heros = combattantDeTest(HEROS);
    poserLeCombat(banc, [heros, combattantDeTest(ENNEMI)], heros.id);
    const battle = banc.getState().battle!;
    const ctx = { active: heros, battle, scene: null, gameTime: 0 };
    expect([
      actionGate('action-inexistante', ctx),
      refusDuGeste(banc.getState(), { verbe: 'verbe-inexistant', args: [] } as unknown as GesteDuNoyau),
      ACTION_GATES.monte(ctx),
      ACTION_GATES['pause-de-round'](ctx),
      ACTION_GATES['reaction-de-bouclier-disponible']({ ...ctx, active: { ...heros, usedShieldReactionRound: true } }),
    ]).toEqual([
      { ok: false, reason: humanizeRefus({ motif: 'actionInconnue', id: 'action-inexistante' }) },
      { refus: humanizeRefus({ motif: 'sansEntree' }) },
      { ok: false, reason: humanizeRefus({ motif: 'notMounted' }) },
      { ok: false, reason: humanizeRefus({ motif: 'notRoundStart' }) },
      { ok: false, reason: humanizeRefus({ motif: 'bouclierUtilise' }) },
    ]);
  });

  it('la table rédige les raisons de la barre et des offres', () => {
    expect([
      humanizeRefus({ motif: 'nonPilote', qui: HILDA }),
      humanizeRefus({ motif: 'actionInconnue', id: 'action-inexistante' }),
      humanizeRefus({ motif: 'mainTenue' }),
      humanizeRefus({ motif: 'sansCandidatDuContexte' }),
    ]).toEqual([
      t('barre.nonPilote', { name: HILDA }),
      t('agate.actionInconnue', { id: 'action-inexistante' }),
      t('barre.mainTenue'),
      t('offre.sansCandidatDuContexte'),
    ]);
  });
});

describe('le tir, l’attaque et les postures de tir rendent leur raison typée', () => {
  const ARC = { uid: 'arc', label: 'Arc court', type: 'distance', damage: { plusBF: false, flat: 7 }, range: 50, qualities: [] } as unknown as Weapon;
  const EPEE = { uid: 'epee', label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [] } as unknown as Weapon;

  it('`heldGroundStanceBlock` : l’arme qui ne tire pas, l’arsenal sans tir, le Mouvement entamé, rien à céder', () => {
    const heros = combattantDeTest({ id: 'h', label: 'Hilda', kind: 'heros', weapons: [ARC] });
    poserLeCombat(banc, [heros, combattantDeTest({ id: 'e', kind: 'ennemi' })], heros.id);
    const battle = banc.getState().battle!;
    expect([
      heldGroundStanceBlock(battle, heros, 2, EPEE),
      heldGroundStanceBlock(battle, { ...heros, weapons: [EPEE] }, 2),
      heldGroundStanceBlock({ ...battle, movementUsed: 1 }, heros, 2, ARC),
      heldGroundStanceBlock(battle, { ...heros, movement: 0 }, 2, ARC),
    ]).toEqual([{ motif: 'stanceNotAShot' }, { motif: 'noRangedWeapon' }, { motif: 'movementStarted' }, { motif: 'stanceNoMovementToYield' }]);
  });

  it('`firedAttackBlock` : l’arme à Recharge vide, puis les armes à distance bannies de la rencontre', () => {
    const heros = combattantDeTest({ id: 'h', label: 'Hilda', kind: 'heros', pos: { x: 0, y: 0 }, weapons: [{ ...ARC, reload: 1 } as Weapon] });
    const cible = combattantDeTest({ id: 'e', kind: 'ennemi', pos: { x: 4, y: 0 } });
    poserLeCombat(banc, [heros, cible], heros.id);
    const vide = firedAttackBlock(banc.getState, heros, cible, ARC.uid);
    banc.setState({ battle: { ...banc.getState().battle!, banRanged: true } });
    expect([vide, firedAttackBlock(banc.getState, heros, cible, ARC.uid)]).toEqual([
      { motif: 'refusARecharger', qui: nomDe(heros), arme: dataLabel(ARC.label) },
      { motif: 'armesADistanceBannies', arme: dataLabel(ARC.label) },
    ]);
  });

  it('la table rédige chaque forme de raison du tir et de l’attaque', () => {
    const arme = dataLabel(ARC.label);
    const [bande, munition] = [{ label: 'Bout portant' }, { label: 'Flèches' }].map((e) => dataLabel(e.label));
    const sort = collectionDuCatalogue('spells', catalogueDuBanc())[0]!;
    expect([
      humanizeRefus({ motif: 'refusARecharger', qui: HILDA, arme }),
      humanizeRefus({ motif: 'tirTropProche', arme, bande }),
      humanizeRefus({ motif: 'tirHorsArc', arme, cote: 'tribord' }),
      humanizeRefus({ motif: 'armesADistanceBannies', arme }),
      humanizeRefus({ motif: 'tirEmpecheParLeTemps', arme }),
      humanizeRefus({ motif: 'sansMunition', arme, munition }),
      humanizeRefus({ motif: 'fearNoApproach', qui: HILDA, source: DAGUE }),
      humanizeRefus({ motif: 'zoneHorsDePortee', sort: { id: sort.id }, portee: 6 }),
      humanizeRefus({ motif: 'sansLigneDeVue' }),
      humanizeRefus({ motif: 'stanceNoCrowd' }),
    ]).toEqual([
      t('cf.refusARecharger', { name: HILDA, arme }),
      t('cf.refusPorteeMin', { arme, bande }),
      t('cf.refusArc', { arme, cote: 'tribord' }),
      t('cf.refusArmeBannie', { arme }),
      t('cf.tirEmpecheParLeTemps', { arme }),
      t('cf.refusSansMunition', { munition, arme }),
      t('cs.fearNoApproach', { name: HILDA, feared: DAGUE }),
      t('cf.zoneHorsDePortee', { spell: refLabel('spells', { id: sort.id }, undefined, catalogueDuBanc()), range: 6 }),
      t('cf.ligneDeVueMasquee'),
      t('agate.stanceNoCrowd'),
    ]);
  });
});

describe('les refus du tour, de l’Empoignade et de l’attaque rendent leur raison typée', () => {
  const EPEE = { uid: 'epee', label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [] } as unknown as Weapon;

  it('le tour : l’Action dépensée, le set changé, déjà Engagé ; l’Empoignade : hors de prise, puis la prise déjà résolue', () => {
    const heros = combattantDeTest({ id: 'h', label: 'Hilda', kind: 'heros', pos: { x: 0, y: 0 }, weapons: [EPEE] });
    const ennemi = combattantDeTest({ id: 'e', kind: 'ennemi', pos: { x: 1, y: 0 } });
    poserLeCombat(banc, [heros, ennemi], heros.id);
    const battle = banc.getState().battle!;
    const libre = [refusActionDepensee(battle), refusSetDejaChange(battle), refusEngage(battle.combatants, heros), refusDEmpoignade(battle, heros, ennemi, undefined)];
    setEngaged(heros, ennemi);
    heros.freeAttacksThisTurn = { [cleDeLaPriseResolue(ennemi)]: 1 };
    expect([libre, [
      refusActionDepensee({ acted: true }), refusSetDejaChange({ loadoutSwapped: true }), refusEngage(battle.combatants, heros),
      refusDEmpoignade(battle, heros, ennemi, undefined), refusDuPrixDeLEmpoignade(battle, heros, ennemi, undefined),
    ]]).toEqual([[null, null, null, { motif: 'sansCandidatDuContexte' }], [
      { motif: 'actionSpent' }, { motif: 'loadoutSwapped' }, { motif: 'alreadyEngaged' }, { motif: 'sansCandidatDuContexte' }, { motif: 'grappleResolved' },
    ]]);
  });

  it('`refusDAttaque` : la cible hors d’Allonge sans Charge armée, nommée ; la Charge armée l’ouvre', () => {
    const heros = combattantDeTest({ id: 'h', label: 'Hilda', kind: 'heros', pos: { x: 0, y: 0 }, weapons: [EPEE] });
    const ennemi = combattantDeTest({ id: 'e', label: 'Gobelin', kind: 'ennemi', pos: { x: 3, y: 0 } });
    poserLeCombat(banc, [heros, ennemi], heros.id);
    const s = banc.getState();
    const option = garanti(selectedAttackOption(s.scene, heros, s.battle!, s.catalogue), heros.id, 'attaque d’arme');
    const plan = attackPlan(banc.getState, heros, ennemi);
    expect([refusDAttaque(banc.getState, heros, ennemi, option, plan, { approche: false }), refusDAttaque(banc.getState, heros, ennemi, option, plan, { approche: true })])
      .toEqual([{ reason: 'approche-non-armee', raison: { motif: 'refusApprocheNonArmee', qui: nomDe(ennemi) } }, null]);
  });

  it('la table rédige chaque forme de raison du tour, de l’attaque et de la Défense', () => {
    const navire = CHARRETTE;
    expect([
      humanizeRefus({ motif: 'montureEmportee', qui: HILDA }),
      humanizeRefus({ motif: 'frenzyMustAttack', qui: HILDA, cible: MULE }),
      humanizeRefus({ motif: 'refusEngageAilleurs', qui: HILDA, cible: MULE }),
      humanizeRefus({ motif: 'refusCibleGratuite', qui: MULE, attaque: DAGUE }),
      humanizeRefus({ motif: 'refusCibleNonVivante', qui: MULE, attaque: DAGUE }),
      humanizeRefus({ motif: 'binomeAuBouclier', bouclier: DAGUE, tientLeBouclier: true }),
      humanizeRefus({ motif: 'binomeAuBouclier', bouclier: DAGUE, tientLeBouclier: false }),
      humanizeRefus({ motif: 'bordeeNoArc', navire, cote: 'tribord' }),
      humanizeRefus({ motif: 'refusBordeeHorsPortee', navire }),
      humanizeRefus({ motif: 'defenseNonGagnee', geste: 'riposte' }),
      humanizeRefus({ motif: 'defenseNonGagnee', geste: 'degats' }),
      humanizeRefus({ motif: 'defenseNonGagnee', geste: 'repousser' }),
      humanizeRefus({ motif: 'ripostesPortees', n: 2, plafond: 2 }),
      humanizeRefus({ motif: 'encercle' }),
      humanizeRefus({ motif: 'elanInsuffisant', qui: HILDA, cout: 2, avantage: 1 }),
    ]).toEqual([
      t('agate.montureEmportee', { name: HILDA }),
      t('cs.frenzyMustAttack', { name: HILDA, foe: MULE }),
      t('cs.refusEngageAilleurs', { name: HILDA, foe: MULE }),
      t('cs.refusCibleGratuite', { name: MULE, attaque: DAGUE }),
      t('cs.refusCibleNonVivante', { name: MULE, attaque: DAGUE }),
      t('agate.binomeTientLeBouclier', { bouclier: DAGUE }),
      t('agate.binomeCouvert', { bouclier: DAGUE }),
      t('cs.bordeeNoArc', { ship: navire, side: 'tribord' }),
      t('cs.refusBordeeHorsPortee', { ship: navire }),
      t('defense.refus.riposteSansDefenseGagnee'),
      t('defense.refus.degatsSansDefenseGagnee'),
      t('defense.refus.pousseeSansDefenseGagnee'),
      t('defense.refus.ripostesPortees', { n: 2, plafond: 2 }),
      t('agate.encercle'),
      t('defense.refus.avantages', { cout: 2, nom: HILDA, avantage: 1 }),
    ]);
  });
});
