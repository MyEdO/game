/**
 * LES GATES DU CATALOGUE D'ACTIVITÉS, sans store (#3059 S5) : une Activité hors du catalogue de ce lieu, dont la cible
 * manque, n'est pas choisie ou sort de sa liste (objet à tester, arme inhabituelle, sort, Trait psychologique), dont la
 * réussite n'aurait rien à changer (Pénitence sans Péché), un Entraînement sans option, une Faveur Importante,
 * une préparation de bataille déjà faite ou un retrait de Mécénat hors d'Altdorf sont refusés, ET le disent ;
 * aucune Activité consommée, aucun jet en attente. Aucune Activité d'interlude n'est MUETTE.
 * ACE 93 l.13-55, ADE II 34 l.11, LDB 23 l.145-149, ADE II 28 l.11
 */
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import { ditParLeGeste, ouvrirLeBanc, type Banc } from './banc.testkit';
import { createHero } from '../engine/character';
import { bourseBrass, withBourseMoney } from '../engine/bourse';
import { MINUTES_PER_DAY } from '../engine/clock';
import { deDeLaPartie, desEnSuite } from '../engine/dice.testkit';
import { poserBattleRng } from './battleRng';
import { etapeCourante } from './cargaison.testkit';
import { avanceJusquAuGenre, draineCascade } from './cascade.testkit';
import { ACTIVITIES } from '../data';
import { learnableSpells } from '../engine/grimoire';
import { spells } from '../data';
import { coutDeLActivite } from './verdictsDInterlude/offre';
import { refusDeLaComposition } from './verdictsDInterlude/composition';
import { refusDeRetrait } from './verdictsDInterlude/apprentissage';
import { testConfie } from './verdictsDInterlude/ouverture';
import { activityRolls } from '../engine/activities';
import { testsDActiviteDuFlow } from '../engine/testDActivite';
import { reglageDuChoixDeFenetre } from './choixDeFenetre';
import type { Combatant, ItemInstance } from '../engine/types';
import type { Favor } from '../engine/favor';
import type { PsychTrait } from '../engine/psychology';
import { ciblePsy, identiteDeCiblage } from '../engine/psych/ciblage';
import { applyOps } from '../engine/ops';
import { horsComposition, pratiquer, tirerSansEffet, activiteOuverte } from './interlude.testkit';
import { texteRedige } from '../hote/journal.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { avecLaPosition } from './compagnies';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import type { EntreeDuJournal } from '../engine/journal';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import { TEST_DE_SCENE } from './effets/testDuFlux';
import { idDuTest, testAvec, testOuvert } from './testDeScene.testkit';
import { poserLInventaire } from '../engine/items/pose';
import { etatInitialDuJeu } from './etatInitial';
import { emptyScene } from './monde/sceneNeuve';

const SCENE = { ...emptyScene('altdorf-centre', 2, 2), label: 'Altdorf', layers: [{ z: 0, tiles: ['sol', 'sol', 'sol', 'sol'] }] };

/** Une armure qui se dit « inhabituelle » : la donnée le permet à tout objet, la maîtrise ne vise que les armes. */
const ARMURE_INHABITUELLE = { uid: 'armure-1', trappingId: 'armure-etrange', label: 'Armure étrange', kind: 'armour', qualities: [], enc: 0, equipped: false, requiresMastery: true } as unknown as ItemInstance;
const COUTEAU_DE_HARALD = { uid: 'arme-1', trappingId: 'couteau-de-harald', label: 'Couteau de Harald', kind: 'melee', qualities: [], enc: 0, equipped: false, requiresMastery: true } as unknown as ItemInstance;
const FLAMME = 'passer-une-arme-a-la-flamme-eternelle';
const RECHERCHE = { id: 'recherche', characteristic: 'intelligence' as const, advances: 5 };
const AMULETTE = { uid: 'art-1', label: 'Amulette étrange', kind: 'trapping', qualities: [], enc: 0, equipped: false, identified: false } as unknown as ItemInstance;

interface Fiche { items?: ItemInstance[]; psychTraits?: PsychTrait[]; magie?: { talent: string; spec: string; sorts: string[] }; competences?: Combatant['skills'] }

/** Un banc au lieu `lieu` (Altdorf par défaut), dés d'Événement posés, dont le Vétéran porte `fiche` et doit `favors`. */
function auLieu(fiche: Fiche = {}, favors: (heroId: string) => Favor[] = () => [], lieu = 'altdorf'): { banc: Banc; heroId: string } {
  const h = withBourseMoney(createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'Vétéran', seed: 1601 }), { gold: 20, silver: 0, brass: 0 }, idsDeTest);
  poserLInventaire(h, [...(h.items ?? []), ...(fiche.items ?? [])]);
  if (fiche.psychTraits) h.psychTraits = fiche.psychTraits;
  h.skills.push(...(fiche.competences ?? []));
  if (fiche.magie) {
    h.talents.push({ talentId: fiche.magie.talent, spec: fiche.magie.spec, times: 1 } as never);
    h.spells = fiche.magie.sorts;
  }
  const banc = ouvrirLeBanc({ graine: 7, desFixes: false, etat: { party: [h], scene: SCENE, ...avecLaPosition(etatInitialDuJeu(), { lieu: lieuDeTest(lieu) }), favors: favors(h.id) } });
  banc.actions.ouvrirLInterlude(3);
  tirerSansEffet(banc.getState);
  expect(banc.getState().interlude?.phase, 'témoin : le tirage est dénoué').toBe('activities');
  expect(banc.getState().interlude?.perHero[h.id].left, 'témoin : une Activité reste').toBeGreaterThan(0);
  return { banc, heroId: h.id };
}

/** L'empreinte de ce qu'un geste refusé ne doit pas changer. */
const empreinte = (banc: Banc) => {
  const s = banc.getState();
  return JSON.stringify([horsComposition(s.interlude), activiteOuverte(s), s.favors, s.bank, s.massBattle?.activitiesDone, s.party.map((h) => [h.items, h.sinPoints, h.psychTraits])]);
};

/** Joue `geste`, vérifie que rien n'a changé ni n'attend : ce qu'il a dit, au journal et à l'écran (`ditParLeGeste`). */
function refuse(banc: Banc, geste: () => void): { journal: EntreeDuJournal[]; refus: RaisonDuRefus | null } {
  const avant = empreinte(banc);
  const dit = ditParLeGeste(banc, geste);
  expect(empreinte(banc), 'Activité consommée, jet en attente ou fiche changée').toBe(avant);
  expect(activiteOuverte(banc.getState())).toBeNull();
  return dit;
}

const heros = (banc: Banc, heroId: string): Combatant => banc.getState().party.find((h) => h.id === heroId)!;

/** Lance le Test que pose le Flow de l'Activité, le pose (`success`, `sl`), puis le confirme. */
function confirmerLeTest(banc: Banc, success: boolean, sl: number): void {
  banc.actions.jetLancer('cascade', idDuTest(banc.getState()));
  banc.setState((s) => ({ pendingCascade: testAvec(s, { roll: success ? 10 : 95, success: verdictFixe(success), sl: drFixe(sl) }) }));
  banc.actions.jetValider('cascade');
}


/** Le Flow mène-t-il à son Test par un choix, ou par l'op qui joue le Test d'une autre Activité ? */
const passeParUneEtape = (flow: NonNullable<(typeof ACTIVITIES)[number]['flow']>): boolean => flow.kind === 'choix' || testsDActiviteDuFlow(flow).length > 0;

describe('Catalogue — aucune Activité d’interlude n’est muette', () => {
  const INTERLUDE = ACTIVITIES.filter((d) => d.contexts.includes('interlude'));
  it.each(INTERLUDE.map((d) => [d.id, d] as const))('%s : composée et pratiquée comme ses verdicts le disent, ou refusée par sa raison, sans Activité consommée', (_id, def) => {
    const { banc, heroId } = auLieu();
    const offerte = reglageDuChoixDeFenetre(banc.getState(), 'interlude', 'activite', heroId).valeurs?.find((v) => v.valeur === def.id);
    const verdict = offerte ? offerte.refus ?? refusDeLaComposition(banc.getState(), heroId, { activite: def.id, cibles: {}, atouts: [], defauts: [] }) : { motif: 'choixFerme' };
    const left = banc.getState().interlude!.perHero[heroId].left;
    const journal = banc.getState().journal.length;
    pratiquer(banc.getState, heroId, def.id);
    const s = banc.getState();
    if (verdict == null && def.flow) {
      expect(s.interlude!.perHero[heroId].left, 'l’entrée d’offre prise dépense son temps').toBe(left - coutDeLActivite(s, heroId, def));
      if (testConfie(def.flow)?.test.secret) expect([testOuvert(s), s.journal.some((e) => e.sorte === 'jetCache')], 'le Test secret se tire sans fenêtre').toEqual([null, true]);
      else if (def.flow.kind === 'choix') expect(etapeCourante(banc.getState), 'les verdicts ouvrent, le Flow pose son choix, porté par le héros').toMatchObject({ kind: 'choixDeFlux', actorId: heroId });
      else if (activityRolls(def) && passeParUneEtape(def.flow)) expect(s.pendingCascade?.participants[s.pendingCascade.cursor]?.actorId, 'le Flow ouvre l’étape qui mène à son Test').toBe(heroId);
      else if (activityRolls(def)) {
        avanceJusquAuGenre(banc.getState, TEST_DE_SCENE);
        expect(testOuvert(banc.getState())?.porteur, 'les verdicts ouvrent, le Flow pose son Test, porté par le héros').toMatchObject({ heroId, activite: def.id });
      }
    } else if (verdict == null) {
      expect(s.interlude!.perHero[heroId].left, 'ouvrir ne consomme rien').toBe(left);
      expect(activiteOuverte(s)?.activityId, 'les verdicts ouvrent, le geste ouvre').toBe(def.id);
    } else {
      expect(s.interlude!.perHero[heroId].left, 'un refus ne consomme rien').toBe(left);
      expect(activiteOuverte(s), 'un verdict refuse, le geste refuse').toBeNull();
      expect([s.journal.map((e) => texteRedige(e)).slice(journal), s.refus?.raison]).toEqual([[], verdict]);
    }
  });
});

describe('Catalogue — cible absente ou hors de sa liste', () => {
  it('Entraînement sans option choisie : refusé et dit', () => {
    const { banc, heroId } = auLieu();
    expect(refuse(banc, () => pratiquer(banc.getState, heroId, 'entrainement'))).toEqual({ journal: [], refus: { motif: 'choixAFaire', choix: 'entrainement' } });
  });

  it('Tester des objets magiques sans objet non identifié : refusé et dit', () => {
    const { banc, heroId } = auLieu({ competences: [RECHERCHE] });
    expect(refuse(banc, () => pratiquer(banc.getState, heroId, 'tester-objets-magiques'))).toEqual({ journal: [], refus: { motif: 'noArtefact', qui: 'Vétéran' } });
  });

  it('Tester des objets magiques sur un objet hors de la liste : refusé et dit', () => {
    const { banc, heroId } = auLieu({ items: [AMULETTE, COUTEAU_DE_HARALD], competences: [RECHERCHE] });
    expect(refuse(banc, () => pratiquer(banc.getState, heroId, 'tester-objets-magiques', { itemUid: 'arme-1' }))).toEqual({ journal: [], refus: { motif: 'choixFerme' } });
    expect(refuse(banc, () => pratiquer(banc.getState, heroId, 'tester-objets-magiques'))).toEqual({ journal: [], refus: { motif: 'artefactNotTarget', qui: 'Vétéran' } });
  });

  it('maîtrise d’un objet qui n’est pas une arme : aucune arme à maîtriser, refusé et dit', () => {
    const { banc, heroId } = auLieu({ items: [ARMURE_INHABITUELLE] });
    expect(refuse(banc, () => pratiquer(banc.getState, heroId, 'entrainement-arme-inhabituelle', { itemUid: 'armure-1' })))
      .toEqual({ journal: [], refus: { motif: 'noWeaponToMaster', qui: 'Vétéran' } });
  });

  it('maîtrise visant l’armure quand une arme est à maîtriser : refusé et dit', () => {
    const { banc, heroId } = auLieu({ items: [COUTEAU_DE_HARALD, ARMURE_INHABITUELLE] });
    expect(refuse(banc, () => pratiquer(banc.getState, heroId, 'entrainement-arme-inhabituelle', { itemUid: 'armure-1' }))).toEqual({ journal: [], refus: { motif: 'choixFerme' } });
    expect(refuse(banc, () => pratiquer(banc.getState, heroId, 'entrainement-arme-inhabituelle'))).toEqual({ journal: [], refus: { motif: 'weaponNotTarget', qui: 'Vétéran' } });
  });

  it('Recherche universitaire sans sort payant à mémoriser : refusé et dit', () => {
    const { banc, heroId } = auLieu({ competences: [RECHERCHE] });
    expect(refuse(banc, () => pratiquer(banc.getState, heroId, 'recherche-universitaire')))
      .toEqual({ journal: [], refus: { motif: 'noSpellToMemorize', qui: 'Vétéran' } });
  });

  it('Recherche universitaire sur un sort hors de la liste : refusé et dit', () => {
    const feu = spells.filter((sp) => sp.domain?.id === 'feu').map((sp) => sp.id);
    const { banc, heroId } = auLieu({ magie: { talent: 'magie-des-arcanes', spec: 'feu', sorts: feu.slice(0, 4) }, competences: [RECHERCHE] });
    expect(learnableSpells(heros(banc, heroId)).some((x) => x.cost > 0), 'témoin : un sort payant est à mémoriser').toBe(true);
    expect(refuse(banc, () => pratiquer(banc.getState, heroId, 'recherche-universitaire', { spellId: 'sort-inexistant' }))).toEqual({ journal: [], refus: { motif: 'choixFerme' } });
    expect(refuse(banc, () => pratiquer(banc.getState, heroId, 'recherche-universitaire'))).toEqual({ journal: [], refus: { motif: 'spellNotTarget', qui: 'Vétéran' } });
  });
});

describe('Catalogue — la Flamme éternelle (ADE II 21 l.289-295)', () => {
  const HACHE = { ...COUTEAU_DE_HARALD, uid: 'hache', trappingId: 'arme-simple', label: 'Hache', requiresMastery: undefined } as ItemInstance;
  it('l’arme choisie, et elle seule, reçoit la capacité du dé divisé par deux, pour 1d100 jours ; le temple prend 4 CO et une Activité', () => {
    const { banc, heroId } = auLieu({ items: [HACHE, { ...HACHE, uid: 'autre' }] }, () => [], 'middenheim');
    const avant = { bourse: bourseBrass(heros(banc, heroId)), left: banc.getState().interlude!.perHero[heroId].left };
    poserBattleRng(deDeLaPartie(desEnSuite([16, 82])));
    pratiquer(banc.getState, heroId, FLAMME, { itemUid: 'hache' });
    draineCascade(banc.getState);
    const { gameTime } = banc.getState();
    const qualites = (uid: string) => heros(banc, heroId).items!.find((i) => i.uid === uid)!.qualities;
    expect(qualites('hache')).toEqual([{ id: 'robuste-de-ghyran', jusquA: gameTime + 16 * MINUTES_PER_DAY }]);
    expect(qualites('autre')).toEqual([]);
    expect(avant.bourse - bourseBrass(heros(banc, heroId))).toBe(960);
    expect(banc.getState().interlude!.perHero[heroId].left).toBe(avant.left - 1);
  });

  it('sans arme choisie, sans arme, sur une armure, ou hors de Middenheim : refusée et dite', () => {
    const { banc, heroId } = auLieu({ items: [HACHE, ARMURE_INHABITUELLE] }, () => [], 'middenheim');
    expect(refuse(banc, () => pratiquer(banc.getState, heroId, FLAMME))).toEqual({ journal: [], refus: { motif: 'choixAFaire', choix: 'arme' } });
    expect(refuse(banc, () => pratiquer(banc.getState, heroId, FLAMME, { itemUid: 'armure-1' }))).toEqual({ journal: [], refus: { motif: 'choixFerme' } });
    banc.setState({ party: banc.getState().party.map((h) => ({ ...h, items: h.items!.filter((i) => i.kind !== 'melee' && i.kind !== 'distance') })) });
    expect(refuse(banc, () => pratiquer(banc.getState, heroId, FLAMME))).toEqual({ journal: [], refus: { motif: 'sansArme', qui: 'Vétéran' } });
    const altdorf = auLieu({ items: [HACHE] });
    expect(refuse(altdorf.banc, () => pratiquer(altdorf.banc.getState, altdorf.heroId, FLAMME, { itemUid: 'hache' })).refus).toBeTruthy();
  });
});

describe('Catalogue — réussite sans objet', () => {
  it('Pénitence sans Point de Péché : refusée et dite', () => {
    const { banc, heroId } = auLieu({ competences: [{ id: 'priere', characteristic: 'sociabilite', advances: 5 }] as Combatant['skills'] });
    expect(refuse(banc, () => pratiquer(banc.getState, heroId, 'penitence')))
      .toEqual({ journal: [], refus: { motif: 'reussiteSansObjet', qui: 'Vétéran', activite: 'Pénitence', sansObjet: { op: 'sinMod' } } });
  });
});

describe('Convalescence — le Trait psychologique est une cible choisie (ADE II 34 l.11)', () => {
  const TRAITS: PsychTrait[] = [{ type: 'frenesie' }, { type: 'peur' }];

  it('sans Trait psychologique : refusée et dite', () => {
    const { banc, heroId } = auLieu();
    expect(refuse(banc, () => pratiquer(banc.getState, heroId, 'convalescence'))).toEqual({ journal: [], refus: { motif: 'noPsychTrait', qui: 'Vétéran' } });
  });

  it('Trait non porté : refusée et dite', () => {
    const { banc, heroId } = auLieu({ psychTraits: TRAITS });
    expect(refuse(banc, () => pratiquer(banc.getState, heroId, 'convalescence', { traitPsy: 'haine' }))).toEqual({ journal: [], refus: { motif: 'choixFerme' } });
    expect(refuse(banc, () => pratiquer(banc.getState, heroId, 'convalescence'))).toEqual({ journal: [], refus: { motif: 'psychTraitNotTarget', qui: 'Vétéran' } });
  });

  it('réussite : élimine le Trait CHOISI, pas le premier porté', () => {
    const { banc, heroId } = auLieu({ psychTraits: TRAITS });
    pratiquer(banc.getState, heroId, 'convalescence', { traitPsy: 'peur' });
    expect(testOuvert(banc.getState())?.actorId, 'témoin : le héros qui pratique jette le Test').toBe(heroId);
    confirmerLeTest(banc, true, 1);
    expect(heros(banc, heroId).psychTraits).toEqual([{ type: 'frenesie' }]);
    expect((heros(banc, heroId).activeEffects ?? []).filter((e) => e.reverseToken), 'la réussite ne pose aucun jeton').toEqual([]);
  });

  it('deux Haines à Cibles différentes : le joueur choisit l’INSTANCE, la Haine (Elfe) part, la Haine (Nain) reste', () => {
    const haines: PsychTrait[] = [{ type: 'haine', cible: ciblePsy.groupe('nain') }, { type: 'haine', cible: ciblePsy.groupe('elfe') }];
    const { banc, heroId } = auLieu({ psychTraits: haines });
    pratiquer(banc.getState, heroId, 'convalescence', { traitPsy: identiteDeCiblage('haine', ciblePsy.groupe('elfe')) });
    expect(testOuvert(banc.getState())?.actorId, 'témoin : le héros qui pratique jette le Test').toBe(heroId);
    confirmerLeTest(banc, true, 1);
    expect(heros(banc, heroId).psychTraits).toEqual([{ type: 'haine', cible: 'nain' }]);
  });

  it('Trait choisi disparu avant la confirmation : la réussite ne retire AUCUN autre Trait', () => {
    const { banc, heroId } = auLieu({ psychTraits: TRAITS });
    pratiquer(banc.getState, heroId, 'convalescence', { traitPsy: 'peur' });
    expect(testOuvert(banc.getState())?.actorId, 'témoin : le héros qui pratique jette le Test').toBe(heroId);
    const h = heros(banc, heroId);
    applyOps(h, [{ op: 'removePsychTrait', psychType: { id: 'peur' } }], { auteurId: null, idNeuf: idsDeTest }); // la Peur part entre l'ouverture et la confirmation
    banc.setState((s) => ({ party: [...s.party] }));
    confirmerLeTest(banc, true, 1);
    expect(heros(banc, heroId).psychTraits, 'la Frénésie, non choisie, reste').toEqual([{ type: 'frenesie' }]);
  });

  it('échec : les Traits restent, un jeton inverse UN Test de Calme qui résiste à un Trait Psychologique, l’Activité est consommée', () => {
    const { banc, heroId } = auLieu({ psychTraits: TRAITS });
    const left = banc.getState().interlude!.perHero[heroId].left;
    pratiquer(banc.getState, heroId, 'convalescence', { traitPsy: 'peur' });
    confirmerLeTest(banc, false, -2);
    const h = heros(banc, heroId);
    expect(h.psychTraits).toEqual(TRAITS);
    const jetons = (h.activeEffects ?? []).filter((e) => e.reverseToken);
    expect(jetons.map((e) => [e.reverseToken, e.duration])).toEqual([[{ skill: { id: 'calme' }, contexte: 'psych' }, { scale: 'adventure' }]]);
    expect(banc.getState().interlude!.perHero[heroId].left).toBe(left - 1);
  });
});

describe('Faveur Importante', () => {
  it('ne s’acquitte pas par une Activité : refusée et dite, Faveur et Activité intactes', () => {
    const { banc, heroId } = auLieu({}, (id) => [{ id: 'favor-1', heroId: id, niveau: 'importante', sens: 'due' as const, owedTo: 'Un comte', desc: 'Un service', progress: 0 }]);
    expect(refuse(banc, () => banc.actions.solderLaFaveur(heroId, 'favor-1')))
      .toEqual({ journal: [], refus: { motif: 'faveurImportanteHorsActivite' } });
  });
});

describe('Préparation de bataille', () => {
  it('déjà faite : refusée et dite, rien en attente', () => {
    const { banc, heroId } = auLieu();
    banc.actions.amorcerLaBataille({ puissanceAlliee: 50, puissanceEnnemie: 55, plannedRounds: 3 });
    banc.actions.menerLActionDeBataille(heroId, 'inspire');
    const etape = banc.getState().pendingCascade?.participants[0];
    expect(etape?.meta?.activite, 'témoin : le Discours s’ouvre').toBe('inspire');
    banc.actions.jetLancer('cascade', etape!.id);
    banc.actions.jetValider('cascade');
    expect(banc.getState().massBattle?.activitiesDone, 'témoin : le Discours est fait').toContain('inspire');
    expect(refuse(banc, () => banc.actions.menerLActionDeBataille(heroId, 'inspire'))).toEqual({ journal: [], refus: { motif: 'prepDone' } });
  });
});

describe('Mécénat — le retrait s’ouvre comme son Activité (ACE 93 l.47-49)', () => {
  it('hors d’Altdorf : l’écran et le geste disent le même refus, rien n’est soldé', () => {
    const { banc, heroId } = auLieu();
    banc.actions.deposerALaBanque(heroId, 'mecenat', 1200);
    expect(banc.getState().bank.map((d) => d.kind), 'témoin : le dépôt de Mécénat est fait à Altdorf').toEqual(['mecenat']);
    banc.setState(() => avecLaPosition(banc.getState(), { lieu: lieuDeTest('ubersreik') }));
    const depot = banc.getState().bank[0].uid;
    const ecran = refusDeRetrait(banc.getState(), depot);
    expect(ecran).toEqual({ motif: 'activiteDUnAutreLieu', activite: 'Mécénat' });
    expect(refuse(banc, () => banc.actions.retirerDeLaBanque(depot))).toEqual({ journal: [], refus: ecran });
  });
});
