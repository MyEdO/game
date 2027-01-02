/**
 * #7465 — à 4 mètres au plus, chaque familier qui a le Talent Assistant animal soutient son maître lié sur les Tests que
 * nomme l'op `assistance`, Compétence sue ou non : un aidant du Soutien, nommé, retirable, sous le plafond, qui paie son
 * Action. ADE3 71 l.11 ; ADE3 70 l.25 ; LDB 12 l.189-198
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { collectionDuCatalogue, entreeDe } from '../data/schemas/catalogue/catalogue';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { gameOpSchema } from '../data/schemas/grammaire/mecanique/declarationsRecursives';
import { adresseDeCreation } from '../engine/adresseDeCreation';
import { createHero } from '../engine/character';
import { poserLEtat } from '../engine/poseDesEtats';
import { EMPTY_FLOW } from '../engine/flowCore';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { choixParDefaut, naitreEnPersonnage } from '../engine/naissanceDuFamilier';
import type { Possession } from '../engine/possession';
import { aidantsEligibles, assiste, soutienDe, type TestDesigne } from '../engine/skills';
import type { Combatant } from '../engine/types';
import { testScene } from '../scenes/scene.testkit';
import { catalogueDuJeu5e, ouvrirLeBanc, type Banc } from './banc.testkit';
import { categoryByKey } from './codex/registry';
import { adjacentAuMeneur } from './effets/environnement';
import { runFlow } from './effets/effets';
import { touchActors } from './combatOrParty';
import { fenetreDesParticipants } from './piloteDeCascade';
import { avanceEtapeCascade, draineEtapes } from './cascade.testkit';
import { castSpell } from './combat/incantation';
import { previewCast } from './combat/apercu';
import { fenetreDIncantation } from './fenetreDIncantation';
import { imposerLesD100 } from './battleRng.testkit';
import { inBattleId, porteurParId } from './monde/combatants';
import { testFlow } from './monde/flow';
import { openPartyTest, sourceDeLaGraine } from './rollSeam';
import { participantsDuJet } from './jetDeGroupe';
import { testOuvert } from './testDeScene.testkit';
import { idDeLIncantation, jeterLIncantation } from './incantation.testkit';
import { incantationEnCours } from './etapeDIncantation';
import { fixtureText } from '../i18n/fixtureText';
import { COND } from '../engine/etatsNommes';

type Bete = Possession & { nature: 'bete' };
const TALENT = 'assistant-animal';
const SURVIE: TestDesigne = { skill: { id: 'survie-en-exterieur' } };
const SORT = 'cauteriser';

let banc: Banc;
beforeEach(() => {
  banc = ouvrirLeBanc();
  g().ensemencerLeTirage(7);
});

const g = () => banc.getState();
const cat = () => g().catalogue;
/** Une sorcière du Feu, ses Caractéristiques testées à `valeur`. */
const heros = (label: string, seed: number, valeur: number): Combatant => {
  const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'sorcier', label, seed, careerTalent: { id: 'magie-mineure' }, specChoices: { [adresseDeCreation.carriereCompetence(3)]: 'feu' } }, cat());
  return {
    ...h, characteristics: { ...h.characteristics, intelligence: valeur, 'force-mentale': valeur, initiative: valeur }, spells: [SORT],
    talents: [{ talentId: 'magie-des-arcanes', spec: 'feu', times: 1 }],
    skills: [{ id: 'focalisation', spec: 'feu', characteristic: 'force-mentale', advances: 8 }] as Combatant['skills'],
  };
};
const familier = (ownerId: string, uid: string): Bete => {
  const [espece] = collectionDuCatalogue('traits', cat()).find((t) => t.species)!.species!;
  const f = collectionDuCatalogue('creatures', cat()).find((c) => c.especeDeNaissance?.id === espece)!;
  const lien = collectionDuCatalogue('traits', cat()).find((t) => t.capabilities?.lienDeVie)!.id;
  const bete: Bete = { uid, nature: 'bete', ownerId, location: { kind: 'avec-son-proprietaire' }, items: [], ref: { id: f.id }, learnedTraits: [lien] };
  const nee = naitreEnPersonnage(bete, choixParDefaut(entreeDe('species', espece, cat())!, cat()), sourceDeLaGraine, cat()) as Bete;
  return { ...nee, corps: { ...nee.corps, xp: 1000 } } as Bete;
};
/** Le maître, un autre héros qui ne sait rien de plus, et les familiers `uids`, qui achètent le Talent. */
const poser = (valeur: number, uids: readonly string[] = ['pos-a']): Combatant => {
  const maitre = heros('Maître', 1, valeur);
  banc.setState({ battle: null, party: [maitre, { ...heros('Autre', 2, 10), skills: [], spells: [] }] });
  banc.setState({ possessions: uids.map((uid) => familier(maitre.id, uid)) });
  for (const uid of uids) {
    g().acheterLeTalent(uid, { id: TALENT });
    expect(g().refus).toBeNull();
  }
  return maitre;
};
/** Engage le combat au tour du maître, la bête `uid` à `metres[uid]` mètres de lui. */
const engager = (maitre: Combatant, metres: Record<string, number>) => {
  const { possessions } = g();
  g().lancerLaScene({ ...testScene(), metresPerTile: 1 });
  banc.setState({ possessions });
  g().lancerLeCombat('enc-mutants');
  g().fenetreValider('debutDuRound');
  banc.abandonner();
  const battle = g().battle!;
  const { x, y } = inBattleId(battle, maitre.id)!.pos!;
  for (const [uid, m] of Object.entries(metres)) Object.assign(inBattleId(battle, uid)!.pos!, { x: x + m, y });
  banc.setState({ pendingCascade: null, pendingRoundStart: null, battle: { ...battle, order: [maitre.id, ...battle.order.filter((id) => id !== maitre.id)], turn: 0, acted: false } });
};
const lu = (id: string) => porteurParId(g(), id)!;
const bonusDuTest = (id: string, sujet: TestDesigne) => soutienDe(lu(id), sujet, aidantsEligibles([lu('pos-a')], lu(id), sujet, undefined, cat()).map((c) => c.id), cat()).bonus;
const etape = () => g().pendingCascade!.participants[g().pendingCascade!.cursor];
const focaliser = (maitre: Combatant) => {
  g().focaliserLeSort(maitre.id, SORT);
  expect(g().refus?.raison).toBeUndefined();
  return etape();
};

/** Le Test du groupe en scène, par ses deux portes : le monteur de jet sans état, et le Flow de scène. */
const PORTES = [
  ['le monteur de jet', (skill: string) => {
    openPartyTest(g, banc.setState, { skill: { id: skill }, actionLabel: fixtureText('Test'), difficulty: 'intermediaire', stake: { category: 'regles', id: 'soutien' } as never }, 'marchandage' as never);
    return etape();
  }],
  ['le Flow de scène', (skill: string) => {
    runFlow(g, banc.setState, testFlow({ skill: { id: skill }, drRequis: 0 }, EMPTY_FLOW, EMPTY_FLOW));
    return testOuvert(g())!;
  }],
] as const;

describe.each(PORTES)('en scène, par %s', (_porte, ouvrir) => {
  it.each([[35, ['pos-a', 'pos-b'], 20], [25, ['pos-a', 'pos-b'], 20], [15, ['pos-a', 'pos-b'], 10], [35, ['pos-a'], 10], [35, [], 0]] as const)(
    'maître à %i, familiers %j : +%i, chacun une fois, sous son Bonus', (valeur, uids, bonus) => {
      const maitre = poser(valeur, uids);
      const jet = ouvrir('survie-en-exterieur');
      expect(jet.actorId).toBe(maitre.id);
      expect(jet.support?.bonus ?? 0).toBe(bonus);
      expect(jet.support?.ids ?? []).toEqual(uids.slice(0, bonus / 10));
      expect([jet.base, jet.target], 'la cible annoncée').toEqual([valeur, valeur + bonus]);
    });

  it('un Test hors de la liste ne gagne rien d’une bête plus forte que son maître, qui n’est jamais candidate', () => {
    poser(35);
    const jet = ouvrir('perception');
    expect(jet.support?.ids ?? []).toEqual([]);
    expect(jet.target).toBe(35);
    expect(fenetreDesParticipants(g())?.participants?.options.filter((o) => o.refus === null).flatMap((o) => o.valeur) ?? []).not.toContain('pos-a');
  });
});

describe('l’assistant est un aidant', () => {
  it('plus fort que son maître, il le soutient encore', () => {
    const maitre = poser(35);
    const [p] = g().possessions as Bete[];
    banc.setState({ possessions: [{ ...p, corps: { ...p.corps, characteristics: { ...lu('pos-a').characteristics, intelligence: 60 } } } as Bete] });
    expect(lu('pos-a').characteristics.intelligence).toBe(60);
    const jet = PORTES[1][1]('survie-en-exterieur');
    expect([jet.actorId, jet.support?.ids]).toEqual([maitre.id, ['pos-a']]);
  });

  it('nommé et proposé, le joueur le retire : la cible redescend', () => {
    const maitre = poser(35);
    PORTES[0][1]('survie-en-exterieur');
    const option = fenetreDesParticipants(g())!.participants!.options.find((o) => !o.valeur.includes('pos-a'))!;
    expect([option.libelle, option.refus]).toEqual([lu('pos-a').label, null]);
    g().jetRegler('cascade', 'participants', [maitre.id], etape().id);
    expect([etape().target, participantsDuJet(etape())]).toEqual([35, [maitre.id]]);
  });

  it('Inconscient, il ne soutient plus', () => {
    poser(35);
    poserLEtat(lu('pos-a'), COND.inconscient, 1, cat(), { auteur: null });
    banc.setState(touchActors(g()));
    expect(PORTES[1][1]('survie-en-exterieur').support?.ids ?? []).toEqual([]);
  });

  it('la spécialisation de Langue est lue, celle de Focalisation non', () => {
    const maitre = poser(35);
    const sur = (id: string, spec: string) => assiste(lu(maitre.id), lu('pos-a'), { skill: { id, spec } });
    expect([sur('langue', 'magick'), sur('langue', 'khazalid'), sur('focalisation', 'feu'), sur('focalisation', 'mort')]).toEqual([true, false, true, true]);
    expect(assiste(g().party[1], lu('pos-a'), SURVIE), 'le voisin du maître').toBe(false);
  });

  it('au 5e, son aide est un Avantage, sans bonus', () => {
    banc = ouvrirLeBanc({ catalogue: catalogueDuJeu5e() });
    const maitre = poser(35);
    expect(bonusDuTest(maitre.id, { skill: { id: 'focalisation', spec: 'feu' } })).toBe(0);
    const { support } = focaliser(maitre);
    expect(support).toMatchObject({ bonus: 0, ids: ['pos-a'] });
    expect(support!.avantage).toHaveLength(1);
  });
});

describe('Focalisation en combat', () => {
  it.each([[4, ['pos-a'], 10], [5, [], 0]] as const)('à %i mètres : aidants %j, +%i', (metres, ids, bonus) => {
    const maitre = poser(35);
    engager(maitre, { 'pos-a': metres });
    expect(adjacentAuMeneur(g(), lu(maitre.id), { skill: { id: 'focalisation', spec: 'feu' } }, cat())!(lu('pos-a'))).toBe(metres === 4);
    const e = focaliser(maitre);
    expect(e.support?.ids ?? []).toEqual(ids);
    expect([e.actorId, e.base, e.target]).toEqual([maitre.id, 43, 43 + bonus]);
  });

  it('deux familiers : +20 ; chacun paie son Action au jet, qui garde la cible annoncée', () => {
    const maitre = poser(35, ['pos-a', 'pos-b']);
    engager(maitre, { 'pos-a': 1, 'pos-b': 4 });
    const e = focaliser(maitre);
    expect([e.support?.ids, e.target]).toEqual([['pos-a', 'pos-b'], 63]);
    g().jetLancer('cascade', e.id);
    expect(etape().result).toMatchObject({ target: 63 });
    avanceEtapeCascade(g);
    expect(g().battle!.acted).toBe(true);
    expect([lu('pos-a'), lu('pos-b')].map((b) => !!b.loseNextAction)).toEqual([true, true]);
  });

  it('retiré, il garde son Action', () => {
    const maitre = poser(35);
    engager(maitre, { 'pos-a': 1 });
    const e = focaliser(maitre);
    g().jetRegler('cascade', 'participants', [maitre.id], e.id);
    expect(etape().target).toBe(43);
    g().jetLancer('cascade', e.id);
    avanceEtapeCascade(g);
    expect([g().battle!.acted, lu('pos-a').loseNextAction]).toEqual([true, undefined]);
  });

  it('sans Action à donner, il ne se propose pas', () => {
    const maitre = poser(35);
    engager(maitre, { 'pos-a': 1 });
    const { battle } = g();
    // Il a déjà joué son tour ce Round.
    banc.setState({ battle: { ...battle!, order: ['pos-a', ...battle!.order.filter((id) => id !== 'pos-a')], turn: 1 } });
    expect(focaliser(maitre).support?.ids ?? []).toEqual([]);
  });

  it('un héros qui sait focaliser n’y aide pas, un allié adjacent non plus', () => {
    const maitre = poser(35);
    banc.setState({ party: g().party.map((h) => (h.id === maitre.id ? h : { ...h, skills: maitre.skills })) });
    expect(focaliser(maitre).support?.ids).toEqual(['pos-a']);
    expect(etape().candidats?.map((c) => [c.id, c.eligibles.map((a) => a.id)])).toEqual([[maitre.id, ['pos-a']]]);
  });
});

/** Le maître à `valeur`, qui sait Langue (Magick), et ses familiers `uids`. */
const poserLeMage = (valeur: number, uids?: readonly string[]): Combatant => {
  const maitre = poser(valeur, uids);
  const mage = { ...maitre, skills: [...maitre.skills, { id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 10 }] as Combatant['skills'] };
  banc.setState({ party: g().party.map((h) => (h.id === maitre.id ? { ...h, skills: mage.skills } : h)) });
  return mage;
};
/** Le familier `uid` a déjà joué son tour ce Round. */
const aJoue = (uid: string) => {
  const battle = g().battle!;
  banc.setState({ battle: { ...battle, order: [uid, ...battle.order.filter((id) => id !== uid)], turn: 1 } });
};
const MALEFICE = { label: 'Malédiction', characteristic: 'agilite', bonus: -10, duration: { scale: 'rounds', left: 9 }, spell: { spellId: 'malefice', ni: 9, casterId: 'x', label: 'Maléfice' } };

describe('la dissipation d’un Sort permanent', () => {
  const dissiper = (maitre: Combatant) => {
    Object.assign(lu(maitre.id), { activeEffects: [MALEFICE] });
    banc.setState(touchActors(g()));
    g().dissiperLeSort(maitre.id, 'malefice', 'x');
    expect(g().refus?.raison).toBeUndefined();
    return etape();
  };

  it('hors combat : proposé d’emblée, retirable', () => {
    const maitre = poserLeMage(35);
    const e = dissiper(maitre);
    expect([e.actorId, e.support?.ids, e.target]).toEqual([maitre.id, ['pos-a'], 55]);
    g().jetRegler('cascade', 'participants', [maitre.id], e.id);
    expect([etape().target, participantsDuJet(etape())]).toEqual([45, [maitre.id]]);
  });

  it.each([[4, ['pos-a'], 55], [5, [], 45]] as const)('en combat, à %i mètres : %j, cible %i', (metres, ids, cible) => {
    const maitre = poserLeMage(35);
    engager(maitre, { 'pos-a': metres });
    const e = dissiper(maitre);
    expect([e.support?.ids ?? [], e.target]).toEqual([ids, cible]);
  });

  it('deux familiers : +20 sous le Bonus du maître, chacun paie son Action au jet', () => {
    const maitre = poserLeMage(35, ['pos-a', 'pos-b']);
    engager(maitre, { 'pos-a': 1, 'pos-b': 4 });
    const e = dissiper(maitre);
    expect(e.target).toBe(65);
    g().jetLancer('cascade', e.id);
    expect(etape().result).toMatchObject({ target: 65 });
    avanceEtapeCascade(g);
    expect([lu('pos-a'), lu('pos-b')].map((b) => !!b.loseNextAction)).toEqual([true, true]);
  });

  it('au-delà du Bonus du maître, un seul est proposé', () => {
    expect(dissiper(poserLeMage(15, ['pos-a', 'pos-b'])).support?.ids).toEqual(['pos-a']);
  });

  it('sans Action à donner, il ne se propose pas', () => {
    const maitre = poserLeMage(35);
    engager(maitre, { 'pos-a': 1 });
    aJoue('pos-a');
    expect(dissiper(maitre).support?.ids ?? []).toEqual([]);
  });

  it('un lanceur du même Domaine reste possible et non proposé', () => {
    const maitre = poserLeMage(35);
    const autre = g().party[1];
    banc.setState({ party: [g().party[0], { ...autre, skills: g().party[0].skills }] });
    const e = dissiper(maitre);
    expect(e.support?.ids).toEqual(['pos-a']);
    expect(e.candidats?.map((c) => [c.id, c.eligibles.map((a) => a.id)])).toEqual([[maitre.id, [autre.id, 'pos-a']], [autre.id, [maitre.id]]]);
  });
});

describe('le Contre-sort', () => {
  /** Un ennemi lance Carreau sur le maître ; le jet tombé, l'hôte cède la main au Contre-sort. */
  const subirLeCarreau = (maitre: Combatant) => {
    const { battle } = g();
    const ennemi = battle!.combatants.find((c) => c.camp === 'ennemis')!;
    Object.assign(ennemi, { skills: [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 30 }], spells: ['carreau'], pos: { ...lu(maitre.id).pos!, y: lu(maitre.id).pos!.y + 2 } });
    ennemi.characteristics.intelligence = 40;
    imposerLesD100(31);
    castSpell(g, banc.setState, ennemi, lu(maitre.id), 'carreau', null);
    if (!incantationEnCours(g())!.result) jeterLIncantation(g());
    if (etape().kind === 'incantation') g().jetValider('cascade');
  };
  const declarer = (choix: string) => {
    g().jetRegler('cascade', 'choix', choix, etape().id);
    g().jetValider('cascade');
  };
  const rangees = () => etape().participants!.map((p) => [p.id, p.target]);

  it('le maître contre, son familier se déclare ensuite, proposé pour s’unir', () => {
    const maitre = poserLeMage(35);
    engager(maitre, { 'pos-a': 4 });
    subirLeCarreau(maitre);
    expect([etape().actorId, etape().defaultChoice]).toEqual([maitre.id, 'solo']);
    declarer('solo');
    expect([etape().actorId, etape().defaultChoice, etape().options!.map((o) => o.key)]).toEqual(['pos-a', 'soutenu', ['soutenu', 'passer']]);
    declarer('soutenu');
    expect(rangees()).toEqual([[maitre.id, 55]]);
    expect(etape().participants![0].mods).toContainEqual(expect.objectContaining({ value: 10, by: [{ id: 'pos-a' }] }));
    expect([!!lu('pos-a').loseNextAction, lu(maitre.id).loseNextAction, lu('pos-a').dispelledThisRound]).toEqual([true, undefined, undefined]);
    g().jetLancer('cascadeEnBande', maitre.id);
    expect(etape().participants![0].result).toMatchObject({ target: 55 });
  });

  it('il passe : la cible redescend et il garde son Action', () => {
    const maitre = poserLeMage(35);
    engager(maitre, { 'pos-a': 4 });
    subirLeCarreau(maitre);
    declarer('solo');
    declarer('passer');
    expect([rangees(), lu('pos-a').loseNextAction]).toEqual([[[maitre.id, 45]], undefined]);
  });

  it('le maître passe : son familier n’est pas demandé', () => {
    const maitre = poserLeMage(35);
    engager(maitre, { 'pos-a': 4 });
    subirLeCarreau(maitre);
    declarer('passer');
    expect(g().pendingCascade?.participants.some((e) => e.actorId === 'pos-a') ?? false).toBe(false);
  });

  it('deux familiers : +20', () => {
    const maitre = poserLeMage(35, ['pos-a', 'pos-b']);
    engager(maitre, { 'pos-a': 1, 'pos-b': 4 });
    subirLeCarreau(maitre);
    for (const choix of ['solo', 'soutenu', 'soutenu']) declarer(choix);
    expect(rangees()).toEqual([[maitre.id, 65]]);
  });

  it.each([['à 5 mètres', 5, false], ['sans Action à donner', 4, true]] as const)('%s, il ne se propose pas', (_cas, metres, joue) => {
    const maitre = poserLeMage(35);
    engager(maitre, { 'pos-a': metres });
    if (joue) aJoue('pos-a');
    subirLeCarreau(maitre);
    declarer('solo');
    expect(rangees()).toEqual([[maitre.id, 45]]);
  });
});

describe('l’Incantation', () => {
  const incanter = (maitre: Combatant, sort = SORT) => {
    castSpell(g, banc.setState, lu(maitre.id), lu(maitre.id), sort, null);
    expect(g().refus?.raison).toBeUndefined();
    const { ligne, ...fenetre } = fenetreDIncantation(g())!;
    return { ...fenetre, ligne: ligne! };
  };
  const apercu = (maitre: Combatant, sort = SORT) => previewCast(g(), { missile: false }, lu(maitre.id), lu(maitre.id), entreeDe('spells', sort, cat())!, null, cat()).target;
  const retirer = (maitre: Combatant) => g().jetRegler('cascade', 'participants', [maitre.id], idDeLIncantation(g()));

  it('hors combat : +10, la même valeur au survol, à la fenêtre et au jet', () => {
    const maitre = poserLeMage(35);
    expect(apercu(maitre)).toBe(55);
    const { ligne } = incanter(maitre);
    expect([ligne.base, ligne.target]).toEqual([45, 55]);
    expect(ligne.mods).toContainEqual(expect.objectContaining({ value: 10, by: [{ id: 'pos-a' }] }));
    jeterLIncantation(g());
    expect(incantationEnCours(g())!.result).toMatchObject({ target: 55, base: 45 });
  });

  it.each([[4, 55], [5, 45]] as const)('en combat, à %i mètres : cible %i', (metres, cible) => {
    const maitre = poserLeMage(35);
    engager(maitre, { 'pos-a': metres });
    expect([apercu(maitre), incanter(maitre).ligne.target]).toEqual([cible, cible]);
  });

  it('deux familiers : +20, un seul sous un Bonus de 1', () => {
    expect(incanter(poserLeMage(35, ['pos-a', 'pos-b'])).ligne.target).toBe(65);
    g().jetAnnuler('cascade');
    expect(incanter(poserLeMage(15, ['pos-a', 'pos-b'])).ligne.target).toBe(35);
  });

  it('nommé et retirable : la cible redescend, et il garde son Action', () => {
    const maitre = poserLeMage(35);
    engager(maitre, { 'pos-a': 1 });
    incanter(maitre);
    const { participants } = fenetreDesParticipants(g())!;
    expect([participants!.choisies, participants!.options.map((o) => o.libelle)]).toEqual([[maitre.id, 'pos-a'], [lu(maitre.id).label, lu('pos-a').label]]);
    retirer(maitre);
    expect(fenetreDIncantation(g())!.ligne!.target).toBe(45);
    jeterLIncantation(g());
    expect(incantationEnCours(g())!.result!.target).toBe(45);
    draineLIncantation();
    expect([g().battle!.acted, lu('pos-a').loseNextAction]).toEqual([true, undefined]);
  });

  /** Ferme l'incantation jetée et ses suites. */
  const draineLIncantation = () => {
    if (incantationEnCours(g())?.result?.isCritical) g().jetRegler('cascade', 'effetCritique', 'puissance', idDeLIncantation(g()));
    g().jetValider('cascade');
    draineEtapes(g);
  };

  it('retenu, il paie son Action une fois le Sort résolu ; la relance garde la cible', () => {
    const maitre = poserLeMage(35);
    engager(maitre, { 'pos-a': 1 });
    lu(maitre.id).fortune = 1;
    incanter(maitre);
    imposerLesD100(98, 42);
    jeterLIncantation(g());
    g().jetRelancer('cascade', idDeLIncantation(g()));
    expect(incantationEnCours(g())!.result).toMatchObject({ roll: 42, target: 55 });
    expect(lu('pos-a').loseNextAction).toBeUndefined();
    draineLIncantation();
    expect(lu('pos-a').loseNextAction).toMatchObject({ kind: 'action', id: 'incantation' });
  });

  it('sans Action à donner, il ne se propose pas', () => {
    const maitre = poserLeMage(35);
    engager(maitre, { 'pos-a': 1 });
    aJoue('pos-a');
    expect(incanter(maitre).ligne.target).toBe(45);
  });

  it('une Prière se teste à Prière : elle ne gagne rien', () => {
    const maitre = poserLeMage(35);
    banc.setState({ party: g().party.map((h) => (h.id === maitre.id ? { ...h, skills: [...h.skills, { id: 'priere', characteristic: 'sociabilite', advances: 10 }] as Combatant['skills'], talents: [...h.talents, { talentId: 'beni', spec: 'sigmar', times: 1 }] } : h)) });
    const { ligne } = incanter(maitre, 'benediction-de-courage');
    expect(ligne.target).toBe(ligne.base);
    expect([incantationEnCours(g())!.soutien, etape().candidats]).toEqual([undefined, undefined]);
  });

  it('au 5e, son aide est un Avantage du jet', () => {
    banc = ouvrirLeBanc({ catalogue: catalogueDuJeu5e() });
    const maitre = poserLeMage(35);
    incanter(maitre);
    const { avantage } = incantationEnCours(g())!.soutien!;
    expect(fenetreDIncantation(g())!.ligne!.sources, 'annoncé avant le jet').toEqual(avantage);
    jeterLIncantation(g());
    expect(incantationEnCours(g())!.result!.sources).toEqual(avantage);
    expect(avantage).toHaveLength(1);
  });
});

describe('la donnée', () => {
  it('le Codex dit l’aura du Talent', () => {
    const rangees = categoryByKey('talents')!.items.find((i) => i.id === TALENT)!.sections!.flatMap((s) => s.rows ?? []);
    expect(rangees).toContainEqual({ t: 'text', text: 'projette une aura à 4 mètres à la ronde sur son maître : reçoit son Soutien aux Tests de Focalisation, Langue (Magick), Survie en extérieur, même sans la Compétence' });
  });

  it.each([[[], false], [['survie-en-exterieur'], false], [[{ characteristic: 'intelligence' }], false], [[SURVIE], true]] as [unknown[], boolean][])('tests %j : admis %s', (tests, admis) => {
    const passive = [{ op: 'assistance', tests }];
    expect(parserSousCatalogue(gameOpSchema, { op: 'aura', rangeM: 4, affects: 'maitre', passive }, cat()).success).toBe(admis);
  });
});
