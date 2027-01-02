import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { describe, expect, it } from 'vitest';
import { findEffectTableById } from '../data/schemas/catalogue/effectTables';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { poserLEtat } from '../engine/poseDesEtats';
import { fortuneMax } from '../engine/talentEffects';
import { bourseOf, withBourseMoney } from '../engine/bourse';
import { createHero } from '../engine/character';
import { aubeApresNuits, dayIndex, joursParSemaine } from '../engine/clock';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { fromBrass, toBrass } from '../engine/money';
import { testScene } from '../scenes/scene.testkit';
import { ENTREES_DU_BANC, ouvrirLeBanc } from './banc.testkit';
import { runCascadeImmediate, toutResoudre } from './piloteDeCascade';
import { avanceEtapeCascade, draineEtapes, poseSurDeNonTombe } from './cascade.testkit';
import { fenetreDuJeu } from './combatAuto';
import { choisirSansJoueur } from '../hote/rencontre';
import { applyEffects } from './effets/effets';
import { emptyNarratif } from './monde/campaignNarratif';
import { type EtatDeJeu, type Jeu } from './etat';
import { type BattleState } from './etatDeBataille';
import { amorcerLaBataille } from './massBattleFlow';
import { creerPartie } from './partie';
import { WORLD_STEP_OWNER } from './pendings/cascade';
import { displayStep } from './etapesSansTest';
import { fixtureText } from '../i18n/fixtureText';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { lireSave } from './persistance/save';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { coutDUnJour } from '../engine/trainDeVie';
import { avecLaPosition, compagnieParId } from './compagnies';
import { nouveauxDossiersDeDestinee } from './instructionDeDestinee';
import { pointsDesEffets } from '../engine/auStatut.testkit';
import { poserLesBlessures } from '../engine/characteristics';
import { COND } from '../engine/etatsNommes';
import { etatInitialDuJeu } from './etatInitial';

const prediction = { nature: 'convenue', texte: 'La cloche sonnera pour toi.' } as const;

function etatDuDernierCoup(): EtatDeJeu {
  const victime = combattantDeTest({
    id: 'v', camp: 'groupe', progression: '5e', fate: 1,
    talents: [{ talentId: 'destinee-5e', times: 1 }], destinee: prediction,
  });
  const ennemi = combattantDeTest({ id: 'e', camp: 'ennemis' });
  const battle: BattleState = {
    combatants: [structuredClone(victime), ennemi], order: ['e', 'v'], baseOrder: ['e', 'v'], turn: 0, round: 1,
    action: null, selectedSpellId: null, reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
  };
  return {
    ...etatInitialDuJeu(), screen: 'campaign', mode: 'battle', scene: testScene(), party: [victime], battle,
    succession: { titulaireParHeros: { v: 0 }, droits: [] },
    pendingFateSave: { heroId: 'v', source: 'hit', avantLeCoup: structuredClone(victime), cause: { genre: 'coup', assaillantId: 'e' } },
  };
}

describe('Instruction de la Destinée (CRB 021 l.203)', () => {
  it.each([
    { choix: 'conforme', participantId: 0, droit: [{ sortantId: 'v', participantId: 0, don: 'destin' }] },
    { choix: 'ecartee', participantId: 0, droit: [] },
    { choix: 'conforme', participantId: undefined, droit: [] },
  ])('une mort réelle, sauvegarde et verdict $choix pour le participant $participantId', ({ choix, participantId, droit }) => {
    const victime = combattantDeTest({
      id: 'v', camp: 'groupe', progression: '5e', fate: 0,
      talents: [{ talentId: 'destinee-5e', times: 1 }], destinee: prediction,
    });
    const allie = combattantDeTest({
      id: 'a', camp: 'groupe', progression: '5e', fortune: 0, fortuneDeBase: 2, usagesDeSeance: { 'resistance|maladie': 1 },
    });
    poserLEtat(allie, COND.inconscient, 1, catalogueDuProcessus(), { auteur: null });
    const temoin = combattantDeTest({ id: 't', camp: 'neutre', progression: '5e', fortune: 0, fortuneDeBase: 3 });
    const banc = ouvrirLeBanc({ etat: {
      party: [victime, allie, temoin],
      succession: { titulaireParHeros: participantId === undefined ? {} : { v: participantId }, droits: [] },
    } });
    const { getState, setState } = banc;
    applyEffects(getState, setState, [
      { type: 'ops', on: 'heros', heroId: 'v', ops: [{ op: 'kill' }] },
      { type: 'setFlag', flag: 'apres-instruction' },
    ]);

    expect(getState().party[0]).toMatchObject({ dead: true, deces: { genre: 'effet' } });
    expect(getState().dossiersDeDestinee.v).toMatchObject({
      issue: 'attente', prophetie: prediction, cause: { genre: 'effet' }, allies: ['a'],
    });
    expect(getState().dossiersDeDestinee.v.participantId).toBe(participantId);
    expect(getState().party[1].fortune).toBe(0);
    expect(getState().flags['apres-instruction']).toBeUndefined();
    toutResoudre(getState, setState);
    expect(getState().dossiersDeDestinee.v.issue).toBe('attente');
    chargerSurLeBanc(banc, sauverLeBanc(banc));
    const suite = getState().pendingCascade;
    expect(suite?.participants[suite.cursor]).toMatchObject({ kind: 'choixDeDestinee', actorId: WORLD_STEP_OWNER });
    expect(suite?.participants.filter((e) => e.kind === 'choixDeDestinee')).toHaveLength(1);
    avanceEtapeCascade(getState, undefined, () => choix);

    expect(getState().dossiersDeDestinee.v.issue).toBe(choix);
    expect(getState().party[1]).toMatchObject({
      fortune: choix === 'conforme' ? fortuneMax(allie) : 0, usagesDeSeance: allie.usagesDeSeance,
    });
    expect(getState().party[2].fortune).toBe(0);
    expect(getState().succession.droits).toEqual(droit);
    expect(getState().flags['apres-instruction']).toBe(true);
    setState({});
    expect(getState().pendingCascade?.participants.filter((e) => !e.committed && e.kind === 'choixDeDestinee') ?? []).toHaveLength(0);
    expect(getState().succession.droits).toEqual(droit);
  });

  it('en 4e, une mort conforme laisse au joueur la moitié des PX du défunt, sans rendre de Chance aux alliés (LDB 10 l.313)', () => {
    const victime = combattantDeTest({ id: 'v', camp: 'groupe', fate: 0, xpGagnes: 705, talents: [{ talentId: 'destinee', times: 1 }], destinee: prediction });
    const allie = combattantDeTest({ id: 'a', camp: 'groupe', fate: 2, fortune: 0 });
    for (const [choix, droits] of [['conforme', [{ sortantId: 'v', participantId: 0, don: 'px', px: 352 }]], ['ecartee', []]] as const) {
      const banc = ouvrirLeBanc({ etat: { party: structuredClone([victime, allie]), succession: { titulaireParHeros: { v: 0 }, droits: [] } } });
      applyEffects(banc.getState, banc.setState, [{ type: 'ops', on: 'heros', heroId: 'v', ops: [{ op: 'kill' }] }]);
      expect(banc.getState().dossiersDeDestinee.v).toMatchObject({ prophetie: prediction, talent: { id: 'destinee' }, px: 352, allies: [] });
      chargerSurLeBanc(banc, sauverLeBanc(banc));
      avanceEtapeCascade(banc.getState, undefined, () => choix);
      expect([banc.getState().succession.droits, banc.getState().party[1].fortune]).toEqual([droits, 0]);
    }
  });

  it('sans joueur, la mort s’écarte de la prédiction et la cascade se ferme', () => {
    const victime = combattantDeTest({ id: 'v', camp: 'groupe', progression: '5e', fate: 0, talents: [{ talentId: 'destinee-5e', times: 1 }], destinee: prediction });
    const { getState, setState, actions } = ouvrirLeBanc({ etat: { party: [victime, combattantDeTest({ id: 'a', camp: 'groupe' })] } });
    applyEffects(getState, setState, [{ type: 'ops', on: 'heros', heroId: 'v', ops: [{ op: 'kill' }] }]);
    expect(fenetreDuJeu(getState())?.etape?.kind).toBe('choixDeDestinee');
    for (let n = 0; n < 4 && getState().pendingCascade; n++) {
      const { type, args } = choisirSansJoueur(fenetreDuJeu(getState())!, getState())!;
      (actions[type as 'jetValider'] as (...a: unknown[]) => void)(...args);
    }
    expect([getState().pendingCascade, getState().dossiersDeDestinee.v.issue]).toEqual([null, 'ecartee']);
  });

  it('le pilote immédiat conserve l’action suivante derrière le verdict apposé par la première', () => {
    const victime = combattantDeTest({
      id: 'v', camp: 'groupe', progression: '5e', fate: 0,
      talents: [{ talentId: 'destinee-5e', times: 1 }], destinee: prediction,
    });
    const allie = combattantDeTest({ id: 'a', camp: 'groupe', progression: '5e', fortune: 0, fortuneDeBase: 2 });
    const { getState, setState } = ouvrirLeBanc({ etat: { party: [victime, allie] } });
    const mort = displayStep({
      id: 'coup-fatal', kind: 'effet', label: fixtureText('Coup fatal'), actorId: WORLD_STEP_OWNER,
      meta: { apresSuite: [{
        verbe: 'reprendreFlow', flow: { kind: 'effet', effet: { type: 'ops', on: 'heros', heroId: 'v', ops: [{ op: 'kill' }] } },
      }] },
    });
    const suivante = displayStep({
      id: 'apres', kind: 'effet', label: fixtureText('Après'), actorId: WORLD_STEP_OWNER,
      meta: { apresSuite: [{ verbe: 'reprendreFlow', flow: { kind: 'effet', effet: { type: 'setFlag', flag: 'apres-verdict' } } }] },
    });

    expect(runCascadeImmediate(getState, setState, [mort, suivante])).toBeUndefined();
    expect(getState().party[0].dead).toBe(true);
    expect(fenetreDuJeu(getState())?.etape?.kind).toBe('choixDeDestinee');
    expect(getState().flags['apres-verdict']).toBeUndefined();
    expect(getState().party[1].fortune).toBe(0);
    avanceEtapeCascade(getState, undefined, () => 'conforme');
    expect(getState().flags['apres-verdict']).toBe(true);
    expect(getState().party[1].fortune).toBe(2);
  });

  it('un décès à la première aube garde les nuits et la clôture de l’interlude après rechargement', () => {
    const [bourseDeDepart, revenus] = [500, 145];
    const victime = combattantDeTest({
      id: 'v', camp: 'groupe', progression: '5e', fate: 0,
      talents: [{ talentId: 'destinee-5e', times: 1 }], destinee: prediction,
    });
    const allie = withBourseMoney({
      ...createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'tueur-5e', label: 'Allié', seed: 5277 }),
      careerLevel: 4, progression: '5e', fortune: 0, fortuneDeBase: 2,
    }, fromBrass(bourseDeDepart), idsDeTest);
    const depart = 12 * 60;
    const premiereAube = aubeApresNuits(depart, 1);
    const banc = ouvrirLeBanc({ graine: 5277, etat: {
      screen: 'interlude', ...avecLaPosition(etatInitialDuJeu(), { lieu: lieuDeTest('altdorf') }), party: [victime, allie], gameTime: depart,
      worldMap: { id: 'w', label: 'Monde', places: [{ id: lieuDeTest('altdorf'), label: 'Altdorf', pos: { x: 50, y: 50 }, scene: { id: testScene().id } }], routes: [] },
      lastUpkeepDay: dayIndex(depart), lastNightDay: dayIndex(depart),
      interlude: { phase: 'activities', semaines: 3 / joursParSemaine(), perHero: {
        v: { left: 0, granted: 0, revenueBrass: 0 },
        [allie.id]: {
          left: 0, granted: 0, revenueBrass: revenus,
          closeOps: [{ ops: [{ op: 'statusMod', amount: 1, pourLaProchaineAventure: 'pendant' }], ctx: { auteurId: null } }],
        },
      } },
      scheduledEffects: [{
        executeAt: premiereAube,
        flow: { kind: 'effet', effet: { type: 'ops', on: 'heros', heroId: 'v', ops: [{ op: 'kill' }] } },
      }],
    } });
    const { getState, setState } = banc;
    amorcerLaBataille(getState, setState, { puissanceAlliee: 60, puissanceEnnemie: 40 });
    const survivant = () => getState().party.find((h) => h.id === allie.id)!;
    const lotsPoses = () => pointsDesEffets(survivant()).filter((n) => n === 1).length;
    const etape = () => fenetreDuJeu(getState())?.etape;
    /** La bourse sans la règle `argent-a-gaspiller` : la sienne et ses Revenus, moins chaque jour de repos de clôture déjà
     *  entretenu, payé par sa compagnie au coût d'un jour de son Statut d'avant les lots. LDB 58 l.36 ; MyEdO/game#7129 */
    const coutDuJour = coutDUnJour(survivant(), getState().catalogue);
    const bourseAttendue = () => bourseDeDepart + revenus - (getState().lastUpkeepDay - dayIndex(depart)) * coutDuJour;

    banc.actions.fenetreValider('interlude');
    expect(getState().scheduledEffects).toHaveLength(0);
    expect(getState().dossiersDeDestinee.v.issue).toBe('attente');
    expect(getState().gameTime).toBe(premiereAube);
    expect(etape()?.meta?.apresSuite).toContainEqual(expect.objectContaining({ verbe: 'reprendreLeRepos' }));
    expect(toBrass(bourseOf(survivant()))).toBe(bourseAttendue());
    expect(lotsPoses()).toBe(0);
    expect(getState().massBattle?.phase).toBe('prep');

    chargerSurLeBanc(banc, sauverLeBanc(banc));
    expect(etape()?.kind).toBe('choixDeDestinee');
    avanceEtapeCascade(getState, undefined, () => 'conforme');
    expect(getState().dossiersDeDestinee.v.issue).toBe('conforme');
    expect(getState().gameTime).toBe(aubeApresNuits(depart, 3));
    expect(getState().lastNightDay).toBe(dayIndex(getState().gameTime));
    expect(getState().lastUpkeepDay).toBe(getState().lastNightDay);
    expect(toBrass(bourseOf(survivant()))).toBe(bourseAttendue());
    expect(lotsPoses()).toBe(1);
    expect(getState().pendingCascade?.participants.map((e) => e.kind)).toContain('chargesDuPouvoir');
    expect(getState().massBattle?.phase).toBe('round');
    expect(getState().journal.filter((e) => e.sorte === 'jalon' && e.jalon.flux === 'repos')).toEqual([{ sorte: 'jalon', jalon: { flux: 'repos', moment: 'ouverture', jours: 3 } }]);
  });

  it.each([true, false])('un décès à l’auberge garde la nuit réglée après rechargement (allié : %s)', (avecAllie) => {
    const victime = combattantDeTest({
      id: 'v', camp: 'groupe', progression: '5e', fate: 0,
      talents: [{ talentId: 'destinee-5e', times: 1 }], destinee: prediction,
    });
    const allie = combattantDeTest({ id: 'a', camp: 'groupe', progression: '5e', fortune: 0, fortuneDeBase: 2 });
    poserLesBlessures(allie, { ...allie.wounds, current: allie.wounds.current - 3 });
    const blessuresAvant = allie.wounds.current;
    const payeur = avecAllie ? allie : victime;
    const finance = withBourseMoney(payeur, fromBrass(500), idsDeTest);
    const depart = 12 * 60;
    const premiereAube = aubeApresNuits(depart, 1);
    const banc = ouvrirLeBanc({ graine: 5277, etat: {
      party: avecAllie ? [victime, finance] : [finance], gameTime: depart,
      lastUpkeepDay: dayIndex(depart), lastNightDay: dayIndex(depart),
      scheduledEffects: [{
        executeAt: premiereAube,
        flow: { kind: 'effet', effet: { type: 'ops', on: 'heros', heroId: 'v', ops: [{ op: 'kill' }] } },
      }],
    } });
    const { getState } = banc;
    const etape = () => fenetreDuJeu(getState())?.etape;
    const blessuresDuSurvivant = () => getState().party.find((h) => h.id === allie.id)?.wounds.current;
    const bourse = () => toBrass(bourseOf(getState().party.find((h) => h.id === payeur.id)!));

    banc.actions.offrirLeRepos({ lieu: { nom: fixtureText('Auberge') }, places: { auberge: true }, jours: 3 });
    banc.actions.fenetreValider('repos');
    const soldePaye = bourse();
    expect(soldePaye).toBeLessThan(500);
    expect(getState().gameTime).toBe(premiereAube);
    expect(getState().lastNightDay).toBe(dayIndex(depart));
    expect(getState().lastUpkeepDay).toBe(dayIndex(depart));
    expect(getState().partyWiped).toBe(false);
    expect(etape()?.kind).toBe('choixDeDestinee');
    expect(etape()?.meta?.apresSuite).toContainEqual(expect.objectContaining({ verbe: 'reprendreLaNuit', nightsLeft: 3 }));

    chargerSurLeBanc(banc, sauverLeBanc(banc));
    expect(etape()?.kind).toBe('choixDeDestinee');
    expect(blessuresDuSurvivant()).toBe(avecAllie ? blessuresAvant : undefined);
    expect(getState().gameTime).toBe(premiereAube);
    avanceEtapeCascade(getState, undefined, () => 'conforme');
    expect(getState().dossiersDeDestinee.v.issue).toBe('conforme');
    if (avecAllie) {
      expect(etape()?.kind).toBe('recuperation');
      expect(blessuresDuSurvivant()).toBe(blessuresAvant);
      draineEtapes(getState);
      expect(getState().gameTime).toBe(aubeApresNuits(depart, 3));
    } else {
      expect(getState().gameTime).toBe(premiereAube);
      expect(getState().partyWiped).toBe(true);
    }
    expect(bourse()).toBe(soldePaye);
  });

  it('la rangée tirée porte sa prédiction dans la décision de concordance', () => {
    const victime = combattantDeTest({
      id: 'v', camp: 'groupe', progression: '5e', fate: 0, talents: [{ talentId: 'destinee-5e', times: 1 }],
    });
    const allie = combattantDeTest({ id: 'a', camp: 'groupe' });
    const { getState, setState } = ouvrirLeBanc({ desFixes: true, etat: { party: [victime, allie] } });
    const table = findEffectTableById('tableau-des-destinees-5e', catalogueDuProcessus());
    const rangee = table?.entries.find((r) => r.id === 'destinee-5e-01');
    if (!table || !rangee?.desc) throw new Error('prophétie de la première rangée absente');
    applyEffects(getState, setState, [{
      type: 'ops', on: 'heros', heroId: 'v', ops: [{ op: 'rollTable', table: { id: 'tableau-des-destinees-5e' }, memoriser: 'destinee' }],
    }]);
    draineEtapes(getState, 12, poseSurDeNonTombe(1));
    expect(getState().party[0].destinee).toEqual({ nature: 'table', rangee: rangee.id });

    applyEffects(getState, setState, [{ type: 'ops', on: 'heros', heroId: 'v', ops: [{ op: 'kill' }] }]);
    const decision = fenetreDuJeu(getState())?.etape;
    expect(decision?.outcome?.[0]?.entree).toMatchObject({
      sorte: 'donnee', cible: { category: 'talents', id: 'destinee-5e' },
      detail: { nature: 'prophetieDeDestinee', rangee: rangee.id },
    });
  });

  it('le récit que la campagne donne à la rangée prend la place de sa désignation', () => {
    const victime = combattantDeTest({
      id: 'v', camp: 'groupe', progression: '5e', fate: 0, talents: [{ talentId: 'destinee-5e', times: 1 }],
      destinee: { nature: 'table', rangee: 'destinee-5e-01' },
    });
    const { getState, setState } = ouvrirLeBanc({
      desFixes: true, etat: { party: [victime], campaignNarratif: { ...emptyNarratif(), recits: [{ rangee: 'destinee-5e-01', prose: 'La tour te prendra.' }] } },
    });
    applyEffects(getState, setState, [{ type: 'ops', on: 'heros', heroId: 'v', ops: [{ op: 'kill' }] }]);
    expect(fenetreDuJeu(getState())?.etape?.outcome?.[0]?.entree).toMatchObject({
      detail: { nature: 'prophetieDeDestinee', prediction: 'La tour te prendra.' },
    });
  });

  it('la décision reste jouable quand le coup fatal a déjà posé la défaite du combat', () => {
    const partie = creerPartie(etatDuDernierCoup(), ENTREES_DU_BANC);
    try {
      expect(partie.envoyer({ type: 'fenetreChoisir', args: ['destin', 'issue', 'accepter'] }).issue).toBe('appliquee');
      expect(partie.etat().battle?.over?.groupe).toBe('defaite');
      expect(fenetreDuJeu(partie.etat())?.cle).toBe('cascade');
      const id = fenetreDuJeu(partie.etat())?.etape?.id;
      expect(id).toBe('instruction-destinee-v');
      expect(partie.envoyer({ type: 'jetRegler', args: ['cascade', 'choix', 'conforme', id] }).issue).toBe('appliquee');
      expect(partie.envoyer({ type: 'jetValider', args: ['cascade'] }).issue).toBe('appliquee');
      expect(partie.etat().dossiersDeDestinee.v.issue).toBe('conforme');
      expect(partie.etat().succession.droits).toEqual([{ sortantId: 'v', participantId: 0, don: 'destin' }]);
      if (fenetreDuJeu(partie.etat())?.cle === 'cascade') {
        expect(partie.envoyer({ type: 'fenetreFermer', args: ['cascade'] }).issue).toBe('appliquee');
      }
      expect(fenetreDuJeu(partie.etat())?.cle).toBe('defaite');
    } finally {
      partie.fermer();
    }
  });

  it('le repli en bataille de masse rend vivant le personnage sans ouvrir d’instruction', () => {
    const etat = etatDuDernierCoup();
    const banc = ouvrirLeBanc({ etat: { party: etat.party } });
    banc.getState().amorcerLaBataille({ puissanceAlliee: 50, puissanceEnnemie: 55, plannedRounds: 3, situations: [['duel']] });
    const batailleDeMasse = banc.getState().massBattle;
    if (!batailleDeMasse) throw new Error('bataille de masse absente');
    const massBattle = { ...batailleDeMasse, combatScene: { sceneId: 'duel', hits: 1, hitters: ['v'] } };
    const partie = creerPartie({ ...etat, massBattle }, ENTREES_DU_BANC);
    try {
      expect(partie.envoyer({ type: 'fenetreChoisir', args: ['destin', 'issue', 'accepter'] }).issue).toBe('appliquee');
      expect(partie.etat().battle?.over?.groupe).toBe('defaite');
      expect(fenetreDuJeu(partie.etat())?.cle).toBe('repli');
      expect(partie.envoyer({ type: 'fenetreFermer', args: ['repli'] }).issue).toBe('appliquee');
      expect(partie.etat().party[0].dead).toBeFalsy();
      expect(partie.etat().party[0].deces).toBeUndefined();
      expect(partie.etat().dossiersDeDestinee).toEqual({});
      expect(partie.etat().succession.droits).toEqual([]);
    } finally {
      partie.fermer();
    }
  });

  it('la sauvegarde refuse un dossier malformé ou attribué au mauvais participant', () => {
    const victime = combattantDeTest({
      id: 'v', camp: 'groupe', progression: '5e', fate: 0,
      talents: [{ talentId: 'destinee-5e', times: 1 }], destinee: prediction,
    });
    const banc = ouvrirLeBanc({ etat: {
      party: [victime, combattantDeTest({ id: 'a', camp: 'groupe' })],
      participantsDeCampagne: [{ id: 1, nom: 'Autre participant' }],
      succession: { titulaireParHeros: { v: 0 }, droits: [] },
    } });
    applyEffects(banc.getState, banc.setState, [{ type: 'ops', on: 'heros', heroId: 'v', ops: [{ op: 'kill' }] }]);
    const texte = sauverLeBanc(banc);
    expect(typeof lireSave(texte, null)).toBe('object');
    const save = JSON.parse(texte);
    const dossier = save.data.dossiersDeDestinee.v;
    const cassures = [
      null,
      { '': dossier },
      { v: { ...dossier, participantId: 1 } },
      { v: { ...dossier, allies: ['v'] } },
      { v: { ...dossier, prophetie: { nature: 'proposee', texte: 'En attente' } } },
      { v: { ...dossier, cause: { genre: 'effet', source: { kind: 'inconnu', id: 'cause' } } } },
    ];
    for (const dossiersDeDestinee of cassures) {
      expect(lireSave(JSON.stringify({ ...save, data: { ...save.data, dossiersDeDestinee } }), null)).toBe('autreFormat');
    }
  });

  it('un sauvetage et une prédiction encore proposée n’ouvrent aucun dossier', () => {
    const talents = [{ talentId: 'destinee-5e', times: 1 }];
    const sauve = combattantDeTest({ id: 's', fate: 1, camp: 'groupe', progression: '5e', talents, destinee: prediction });
    const propose = combattantDeTest({
      id: 'p', fate: 0, camp: 'groupe', progression: '5e', talents, destinee: { ...prediction, nature: 'proposee' },
    });
    const banc = ouvrirLeBanc({ etat: { party: [sauve, propose] } });
    for (const heroId of ['s', 'p']) {
      applyEffects(banc.getState, banc.setState, [{ type: 'ops', on: 'heros', heroId, ops: [{ op: 'kill' }] }]);
    }
    expect(banc.getState().party[0].deces).toBeUndefined();
    expect(banc.getState().party[1].deces).toEqual({ genre: 'effet' });
    expect(banc.getState().dossiersDeDestinee).toEqual({});
    expect(banc.getState().pendingCascade).toBeNull();
  });

  it('la mort d’un héros que tient l’IA n’ouvre aucun dossier ; au groupe, elle en ouvre un (MyEdO/game#7827)', () => {
    const mort = combattantDeTest({
      id: 'v', camp: 'groupe', progression: '5e', fate: 0, dead: true, deces: { genre: 'effet' },
      talents: [{ talentId: 'destinee-5e', times: 1 }], destinee: prediction,
    });
    const ouvrir = (pose: (s: Jeu) => Partial<Jeu>) => {
      const s = ouvrirLeBanc({ etat: { party: [] } }).getState();
      return Object.keys(nouveauxDossiersDeDestinee({ ...s, ...pose(s) }));
    };
    expect(ouvrir(() => ({ party: [mort] }))).toEqual(['v']);
    expect(ouvrir((s) => ({ compagnies: [...s.compagnies, { ...compagnieParId(s, s.compagnieDuGroupe)!, id: 'c2', label: 'C2', reserve: [{ heros: mort, lieu: null }] }] }))).toEqual([]);
  });

  it('la mort datée ouvre un dossier que la sauvegarde relit, sa cause sans la minute', () => {
    const mort = combattantDeTest({
      id: 'v', camp: 'groupe', progression: '5e', fate: 0, dead: true, deces: { genre: 'hemorragie', a: 120 },
      talents: [{ talentId: 'destinee-5e', times: 1 }], destinee: prediction,
    });
    const banc = ouvrirLeBanc({ etat: { party: [mort] } });
    banc.setState({ dossiersDeDestinee: nouveauxDossiersDeDestinee(banc.getState()) });
    expect(banc.getState().dossiersDeDestinee.v.cause).toEqual({ genre: 'hemorragie' });
    expect(typeof lireSave(sauverLeBanc(banc), null)).toBe('object');
  });
});
