/**
 * L'Ambition en étapes que le jeu constate (MyEdO/game#7019) : l'Effet `poserAmbition` pose toutes les étapes d'une
 * Ambition personnelle du narratif au héros désigné, chacune un objectif de la pile porté par lui (`{ heros }`), soldé
 * quand son `quand`, jugé sur lui seul, devient vrai, échoué s'il meurt ; la fin de séance paie son progrès.
 * CRB 017 l.23, l.25. Une Ambition de groupe va au porteur du Flow du héros
 * désigné, la partie pour le groupe (MyEdO/game#7020). CRB 017 l.68. L'Ambition
 * accomplie se paie au solde de sa dernière étape, une fois, à chaque héros sous son édition ; la séance s'achève à l'Effet
 * `sessionEnd` et à l'ouverture d'un interlude ; le carnet fixe l'Ambition d'un emplacement (`fixerLAmbition`), un par place
 * des sortes d'Ambition sous le cœur de la partie (`sortesDAmbition.json`). LDB 06 l.416, l.477-523 ; CRB 017 l.13, l.25,
 * l.70 ; CRB 076 l.73 ; CRB 101 l.17 ; MyEdO/game#7315 ; MyEdO/game#7318
 */
import { describe, expect, it } from 'vitest';
import { capterLesEntrees, catalogueDuBanc, catalogueDuJeu5e, ouvrirLeBanc, type Banc } from './banc.testkit';
import { engage } from './creation/engagement.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { resetSceneRegistry } from './monde/registreDesScenes';
import { emptyNarratif } from './monde/campaignNarratif';
import { ecrireActeur } from './monde/combatants';
import { placeDuHeros } from './compagnies';
import { withBourseMoney } from '../engine/bourse';
import { fromBrass } from '../engine/money';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { applyOps } from '../engine/ops';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { applyEffects, relireLesConditionsDEtat } from './effets/effets';
import { avanceEtapeCascade, cascadeDeTest } from './cascade.testkit';
import { dropBattleSequences } from './cascade';
import { resumeSuspendedCascade } from './piloteDeCascade';
import { crediterLesPx } from './progressionDuHeros';
import { checkPartyWiped } from './partyWipe';
import { premierTour } from './tourDeCampagne/reglage';
import { lireSave, snapshotSave } from './persistance/save';
import { carnetEnVue, emplacementsDAmbition } from './campagne';
import { intentAllowedFor } from './netOwnership';
import { initialNet } from './etat';
import { type Objective } from './etatDeBataille';
import { garanti } from '../lib/garanti';
import { entreeDePiste } from '../engine/journal';
import type { Ambition } from '../data/schemas/defs-scenes/narratif';
import type { WorldMap } from './worldMap';
import { emptyScene } from './monde/sceneNeuve';

const BOURG = lieuDeTest('bourg');
const CARTE = { id: 'carte', label: 'Carte', routes: [], places: [{ id: BOURG, label: 'Bourg', pos: { x: 0, y: 0 }, scene: { id: 'scene-bourg' } }] } as WorldMap;

/** L'Ambition `vengeance` : l'étape `premier`, une bourse d'au moins 150 sous de cuivre, puis l'étape `second`, au
 *  drapeau `second`. */
const VENGEANCE: Ambition = {
  id: 'vengeance', titre: 'Venger les siens.', desc: 'Le récit.', sorte: { id: 'ambition-longue' },
  etapes: [
    { id: 'premier', desc: 'Réunir la prime.', when: { kind: 'money', atLeast: { brass: 150 } } },
    { id: 'second', desc: 'Abattre le dernier.', when: { kind: 'flag', expr: 'second' } },
  ],
};

/** L'Ambition de groupe `huatl`, à court terme : l'étape `carte`, au drapeau `carte` de son porteur. */
const HUATL: Ambition = {
  id: 'huatl', titre: 'Trouver une carte de Huatl.', desc: 'Le récit.', sorte: { id: 'ambition-de-groupe-courte' },
  etapes: [{ id: 'carte', desc: 'Tenir la carte.', when: { kind: 'flag', expr: 'carte' } }],
};
/** L'Ambition de groupe `tlaxtlan`, à long terme : l'étape `monuments`, au drapeau `monuments` de son porteur. */
const TLAXTLAN: Ambition = {
  id: 'tlaxtlan', titre: 'Abattre les monuments.', desc: 'Le récit.', sorte: { id: 'ambition-de-groupe-longue' },
  etapes: [{ id: 'monuments', desc: 'Abattre les monuments.', when: { kind: 'flag', expr: 'monuments' } }],
};
/** L'Ambition personnelle `dette`, à court terme : l'étape `dette-payee`, au drapeau `dette` de son héros. */
const DETTE: Ambition = {
  id: 'dette', titre: 'Payer sa dette.', desc: 'Le récit.', sorte: { id: 'ambition-courte' },
  etapes: [{ id: 'dette-payee', desc: 'Payer.', when: { kind: 'flag', expr: 'dette' } }],
};

/** Le banc au Bourg, le paquet portant `VENGEANCE`, `DETTE`, `HUATL` et `TLAXTLAN`, au cœur 4e, ou 5e sous `coeur5e` : les
 *  héros 5e `a1` et `a2`, chacun à 100 sous de cuivre. */
function ouvrir(coeur5e = false): Banc {
  resetSceneRegistry();
  const catalogue = coeur5e ? catalogueDuJeu5e() : catalogueDuBanc();
  const banc = ouvrirLeBanc({ catalogue });
  const g = banc.getState;
  const scene = emptyScene('scene-bourg', 6, 6);
  scene.entities.push({ id: 'hs', kind: 'heroStart', pos: { x: 0, y: 0 } });
  g().chargerLeProjet({ scenes: [scene], entryId: 'scene-bourg', worldMap: CARTE, narratif: { ...emptyNarratif(), ambitions: [VENGEANCE, DETTE, HUATL, TLAXTLAN] }, projet: null });
  for (const id of ['a1', 'a2']) g().recruterLeHeros(engage(id, undefined, catalogue));
  banc.setState((s) => ecrireActeur(s, ['a1', 'a2'], (h) => ({ ...withBourseMoney(h, fromBrass(100), idsDeTest), progression: '5e' as const, xp: 0 })));
  return banc;
}

const poser = (banc: Banc, heroId: string) => applyEffects(banc.getState, banc.setState, [{ type: 'poserAmbition', ambitionId: 'vengeance', heroId }]);
const relire = (banc: Banc) => relireLesConditionsDEtat(banc.getState, banc.setState);
const vue = (o: Objective & { issue?: 'echoue' }) => [o.porteur && 'heros' in o.porteur ? o.porteur.heros : 'autre', o.id, o.issue ?? 'atteint'];
const pile = (banc: Banc) => banc.getState().objectives.map(vue);
const archive = (banc: Banc) => banc.getState().objectifsSoldes.map(vue);
const enBourse = (banc: Banc, id: string, brass: number) => banc.setState((s) => ecrireActeur(s, id, (h) => withBourseMoney(h, fromBrass(brass), idsDeTest)));
const px = (banc: Banc, id: string) => garanti(placeDuHeros(banc.getState(), id), id, 'héros placé').heros.xp ?? 0;
/** L'étape de la cascade ouverte, et le choix de retraite qu'y tranche son joueur. */
const etape = (banc: Banc) => { const c = banc.getState().pendingCascade; return c?.participants[c.cursor]; };
const choisir = (banc: Banc, choix: 'continuer' | 'retraite') => avanceEtapeCascade(banc.getState, undefined, () => choix);
/** La séance que le scénario termine (`sessionEnd`). */
const finDeSeance = (banc: Banc) => applyEffects(banc.getState, banc.setState, [{ type: 'sessionEnd' }]);

describe('la clé (porteur, id) distingue deux héros à la même étape', () => {
  it('deux entrées ; chacun la solde à son tour ; les deux soldes lus à la fin de séance', () => {
    const banc = ouvrir();
    poser(banc, 'a1');
    poser(banc, 'a2');
    expect(pile(banc)).toEqual([['a1', 'second', 'atteint'], ['a1', 'premier', 'atteint'], ['a2', 'second', 'atteint'], ['a2', 'premier', 'atteint']]);
    enBourse(banc, 'a1', 200);
    relire(banc);
    expect(archive(banc)).toEqual([['a1', 'premier', 'atteint']]);
    enBourse(banc, 'a2', 200);
    relire(banc);
    expect(archive(banc)).toEqual([['a1', 'premier', 'atteint'], ['a2', 'premier', 'atteint']]);
    finDeSeance(banc);
    expect([px(banc, 'a1'), px(banc, 'a2')]).toEqual([50, 50]);
  });

  it('`clearObjective { id }` d’un Flow de scène ne touche pas une étape de héros', () => {
    const banc = ouvrir();
    poser(banc, 'a1');
    applyEffects(banc.getState, banc.setState, [{ type: 'clearObjective', id: 'premier' }]);
    expect([pile(banc), archive(banc)]).toEqual([[['a1', 'second', 'atteint'], ['a1', 'premier', 'atteint']], []]);
  });
});

describe('le `quand` d’une étape se juge au héros seul ; l’étape échoue à sa mort', () => {
  it('seuil 150, héros à 100, groupe à 200 : non atteinte, et l’étape d’un héros vivant reste', () => {
    const banc = ouvrir();
    poser(banc, 'a1');
    relire(banc);
    expect([pile(banc), archive(banc)]).toEqual([[['a1', 'second', 'atteint'], ['a1', 'premier', 'atteint']], []]);
  });

  it('héros mort : ses étapes échouent, le fait du tour le nomme', () => {
    const banc = ouvrir();
    poser(banc, 'a1');
    banc.setState((s) => ({ reglageDuTour: { duree: 480, rencontre: 'rencontre', rencontres: 'jouees' }, tourDeCampagne: premierTour(s.gameTime, 1) }));
    banc.setState((s) => ecrireActeur(s, 'a1', (h) => ({ ...h, dead: true })));
    relire(banc);
    expect([pile(banc), archive(banc)]).toEqual([[], [['a1', 'second', 'echoue'], ['a1', 'premier', 'echoue']]]);
    expect(banc.getState().faitsDuTour.map((f) => f.fait)).toEqual([
      { genre: 'objectif-echoue', numero: 1, porteur: { id: 'a1', nom: 'Héros a1' }, objectif: { id: 'second', nom: 'Abattre le dernier.' } },
      { genre: 'objectif-echoue', numero: 1, porteur: { id: 'a1', nom: 'Héros a1' }, objectif: { id: 'premier', nom: 'Réunir la prime.' } },
    ]);
  });
});

describe('la frontière de sauvegarde', () => {
  it('une partie avec une étape de héros se relit ; un héros inconnu porteur la fait refuser', () => {
    const banc = ouvrir();
    poser(banc, 'a1');
    const ecrite = JSON.parse(JSON.stringify(snapshotSave(banc.getState(), '2026-12-16T00:00:00Z')));
    const lue = lireSave(JSON.stringify(ecrite), null);
    expect(typeof lue === 'string' ? lue : lue.data.objectives.map(vue)).toEqual([['a1', 'second', 'atteint'], ['a1', 'premier', 'atteint']]);
    ecrite.data.objectives[0].porteur = { heros: 'inconnu' };
    expect(lireSave(JSON.stringify(ecrite), null)).toBe('sceneInvalide');
  });
});

describe('la fin de séance paie le progrès d’un héros 5e à étapes (CRB 017 l.23, l.25)', () => {
  it('une étape soldée : progrès réel, 50 PX une fois ; la dernière : 250 au solde, 50 à la séance ; la suivante sans solde : rien', () => {
    const banc = ouvrir();
    poser(banc, 'a1');
    enBourse(banc, 'a1', 200);
    relire(banc);
    finDeSeance(banc);
    expect([px(banc, 'a1'), archive(banc)]).toEqual([50, []]);
    applyEffects(banc.getState, banc.setState, [{ type: 'setFlag', flag: 'second' }]);
    relire(banc);
    expect(px(banc, 'a1')).toBe(300);
    finDeSeance(banc);
    expect([px(banc, 'a1'), pile(banc), archive(banc)]).toEqual([350, [], []]);
    finDeSeance(banc);
    expect(px(banc, 'a1')).toBe(350);
  });

  it('une Ambition accomplie puis une autre avancée dans la même séance : le progrès ne se paie qu’une fois (CRB 017 l.23)', () => {
    const banc = ouvrir(true);
    banc.getState().fixerLAmbition('dette', 'a1');
    drapeau(banc, 'dette');
    banc.getState().fixerLAmbition('vengeance', 'a1');
    enBourse(banc, 'a1', 200);
    relire(banc);
    expect(px(banc, 'a1')).toBe(250);
    finDeSeance(banc);
    expect([px(banc, 'a1'), archive(banc)]).toEqual([300, []]);
  });
});

/** La compagnie `Bande` de la réserve, son membre `m1`, sur le banc `banc`. */
function bande(banc: Banc): string {
  banc.getState().creerLaCompagnie('Bande');
  const { compagnies } = banc.getState();
  const id = compagnies[compagnies.length - 1]!.id;
  banc.getState().recruterLeHeros(engage('m1'), id);
  return id;
}
const porteurDe = (o: Objective) => (o.porteur === undefined ? 'partie' : 'compagnie' in o.porteur ? o.porteur.compagnie : o.porteur.heros);
const posees = (banc: Banc) => banc.getState().objectives.map((o) => [porteurDe(o), o.id]);
const poserAuFlowDe = (banc: Banc, ambitionId: string, heroId: string) => applyEffects(banc.getState, banc.setState, [{ type: 'poserAmbition', ambitionId }], undefined, undefined, { heroId });

describe('une Ambition de groupe va au porteur du Flow (MyEdO/game#7020)', () => {
  it('au Flow d’un membre de réserve, sa compagnie ; d’un héros du groupe, la partie ; la personnelle reste au héros', () => {
    const banc = ouvrir();
    const b = bande(banc);
    poserAuFlowDe(banc, 'huatl', 'm1');
    poserAuFlowDe(banc, 'tlaxtlan', 'a1');
    poserAuFlowDe(banc, 'vengeance', 'm1');
    expect(posees(banc)).toEqual([[b, 'carte'], ['partie', 'monuments'], ['m1', 'second'], ['m1', 'premier']]);
  });

  it('la piste de pose désigne la compagnie porteuse', () => {
    const banc = ouvrir();
    const b = bande(banc);
    const entrees = capterLesEntrees(banc);
    poserAuFlowDe(banc, 'huatl', 'm1');
    poserAuFlowDe(banc, 'tlaxtlan', 'a1');
    expect(entrees.filter((e) => e.sorte === 'piste')).toEqual([
      entreeDePiste({ genre: 'objectif', issue: 'pose', objectif: { id: 'carte', nom: 'Tenir la carte.' }, porteur: { id: b, nom: 'Bande' } }),
      entreeDePiste({ genre: 'objectif', issue: 'pose', objectif: { id: 'monuments', nom: 'Abattre les monuments.' } }),
    ]);
  });

  it('la pose et le solde d’un objectif d’une compagnie de l’IA sont marqués au journal, ceux de la partie non (MyEdO/game#7574)', () => {
    const banc = ouvrir();
    const b = bande(banc);
    banc.setState((s) => ({ compagnies: s.compagnies.map((c) => (c.id === b ? { ...c, pilotage: { profil: 'explorateurs' as never, dernierTour: 0 } } : c)) }));
    poserAuFlowDe(banc, 'huatl', 'm1');
    poserAuFlowDe(banc, 'huatl', 'a1');
    banc.setState((s) => ({ flags: { ...s.flags, carte: true }, compagnies: s.compagnies.map((c) => (c.id === b ? { ...c, flags: { ...c.flags, carte: true } } : c)) }));
    relire(banc);
    const marques = banc.getState().journal.flatMap((e) => (e.sorte === 'piste' && e.piste.genre === 'objectif' ? [[e.piste.issue, e.piste.porteur?.id ?? 'partie', !!e.ailleurs]] : []));
    expect(marques.sort()).toEqual([['accompli', b, true], ['accompli', 'partie', false], ['pose', b, true], ['pose', 'partie', false]].sort());
  });
});

const drapeau = (banc: Banc, flag: string) => { applyEffects(banc.getState, banc.setState, [{ type: 'setFlag', flag }]); relire(banc); };
/** Le Destin de chaque héros de `ids`. */
const destins = (banc: Banc, ids: readonly string[]) => ids.map((id) => garanti(placeDuHeros(banc.getState(), id), id, 'héros placé').heros.fate);
/** Les héros `a1` et `a2` rendus au modèle 4e, celui d'un héros sans `progression`. */
const au4e = (banc: Banc) => banc.setState((s) => ecrireActeur(s, ['a1', 'a2'], ({ progression: _progression, ...h }) => h));

describe('une Ambition de groupe de la partie, accomplie (LDB 06 l.519, l.523 ; CRB 017 l.68, l.70)', () => {
  it('5e : +1 Destin à chaque héros au solde, réserve comprise, rien de plus à la séance, qui consomme son solde et garde l’objectif libre', () => {
    const banc = ouvrir();
    poserAuFlowDe(banc, 'huatl', 'a1');
    applyEffects(banc.getState, banc.setState, [{ type: 'setObjective', id: 'libre', titre: 'Un objectif libre.', desc: 'Un objectif libre.', when: { kind: 'flag', expr: 'carte' } }]);
    banc.getState().mettreEnReserve('a2');
    const avant = destins(banc, ['a1', 'a2']);
    applyEffects(banc.getState, banc.setState, [{ type: 'setFlag', flag: 'carte' }]);
    relire(banc);
    const apres = avant.map((d) => (d ?? 0) + 1);
    expect(destins(banc, ['a1', 'a2'])).toEqual(apres);
    finDeSeance(banc);
    expect(destins(banc, ['a1', 'a2'])).toEqual(apres);
    expect(archive(banc)).toEqual([['autre', 'libre', 'atteint']]);
  });

  it('4e : 50 PX pour la courte, 500 pour la longue, à chaque héros, au solde ; rien de plus à la séance', () => {
    const banc = ouvrir();
    au4e(banc);
    poserAuFlowDe(banc, 'huatl', 'a1');
    applyEffects(banc.getState, banc.setState, [{ type: 'setFlag', flag: 'carte' }]);
    relire(banc);
    expect([px(banc, 'a1'), px(banc, 'a2')]).toEqual([50, 50]);
    finDeSeance(banc);
    poserAuFlowDe(banc, 'tlaxtlan', 'a1');
    applyEffects(banc.getState, banc.setState, [{ type: 'setFlag', flag: 'monuments' }]);
    relire(banc);
    choisir(banc, 'continuer');
    choisir(banc, 'continuer');
    finDeSeance(banc);
    expect([px(banc, 'a1'), px(banc, 'a2'), archive(banc)]).toEqual([550, 550, []]);
  });

  it('un groupe des deux éditions : chaque héros payé sous la sienne, 500 PX ou 1 Destin', () => {
    const banc = ouvrir();
    banc.setState((s) => ecrireActeur(s, 'a1', ({ progression: _progression, ...h }) => h));
    const [destinDeA1, destinDeA2] = destins(banc, ['a1', 'a2']);
    poserAuFlowDe(banc, 'tlaxtlan', 'a1');
    drapeau(banc, 'monuments');
    choisir(banc, 'continuer');
    finDeSeance(banc);
    expect([px(banc, 'a1'), px(banc, 'a2'), ...destins(banc, ['a1', 'a2'])]).toEqual([500, 0, destinDeA1, (destinDeA2 ?? 0) + 1]);
  });

  it('un héros mort ne reçoit rien', () => {
    const banc = ouvrir();
    au4e(banc);
    poserAuFlowDe(banc, 'huatl', 'a1');
    banc.setState((s) => ecrireActeur(s, 'a2', (h) => ({ ...h, dead: true })));
    drapeau(banc, 'carte');
    expect([px(banc, 'a1'), px(banc, 'a2')]).toEqual([50, 0]);
  });
});

describe('l’Ambition personnelle d’un héros 4e, accomplie (LDB 06 l.477-481)', () => {
  it('la courte : 50 PX, la longue : 500 PX, au solde de la dernière étape ; le progrès d’une étape ne rapporte rien', () => {
    const banc = ouvrir();
    au4e(banc);
    banc.getState().fixerLAmbition('dette', 'a1');
    banc.getState().fixerLAmbition('vengeance', 'a1');
    drapeau(banc, 'dette');
    expect(px(banc, 'a1')).toBe(50);
    enBourse(banc, 'a1', 200);
    relire(banc);
    finDeSeance(banc);
    expect(px(banc, 'a1')).toBe(50);
    drapeau(banc, 'second');
    choisir(banc, 'continuer');
    expect(px(banc, 'a1')).toBe(550);
  });
});

/** Le carnet : ses emplacements d'Ambition, chacun à son porteur (`groupe` pour le groupe) et à sa place, l'Ambition qu'il
 *  tient et celles qu'il offre. */
const choix = (banc: Banc) => carnetEnVue(banc.getState()).choix.map((c) => [c.heros?.id ?? 'groupe', c.place.id, c.tenue, c.offertes.map((o) => o.ambition.id)]);

describe('la retraite, à la place des 500 PX (LDB 06 l.479-484, l.521-524)', () => {
  const VETERANS = ['a1', 'a2'];
  /** Le banc au cœur 4e, ses héros crédités de 300 PX puis dépouillés, `ambitionId` accomplie. */
  const accomplir = (ambitionId: string, qui: string, flags: readonly string[]): Banc => {
    const banc = ouvrir();
    au4e(banc);
    crediterLesPx(banc.getState, banc.setState, VETERANS, () => 301);
    banc.setState((s) => ecrireActeur(s, VETERANS, (h) => ({ ...h, xp: 0 })));
    poserAuFlowDe(banc, ambitionId, qui);
    if (ambitionId === 'vengeance') enBourse(banc, qui, 200);
    flags.forEach((flag) => drapeau(banc, flag));
    return banc;
  };

  it('accomplie, la longue propose au joueur de continuer, payé, ou de partir ; rien n’est payé avant son choix', () => {
    const banc = accomplir('vengeance', 'a1', ['second']);
    expect(etape(banc)).toMatchObject({ kind: 'choixDeRetraite', actorId: 'a1', options: [{ key: 'continuer', detail: '500 PX' }, { key: 'retraite' }] });
    expect(px(banc, 'a1')).toBe(0);
    choisir(banc, 'continuer');
    expect([px(banc, 'a1'), banc.getState().party.map((h) => h.id), banc.getState().succession.droits]).toEqual([500, VETERANS, []]);
  });

  it('accomplie en combat, son choix survit à la bataille qu’on quitte, seul de sa séquence', () => {
    const banc = accomplir('vengeance', 'a1', []);
    const duCombat = cascadeDeTest([{ id: 'attack-jet', kind: 'jetDAttaque', actorId: 'a1' }], { purpose: 'combat' });
    banc.setState({ battle: { combatants: [] } as never, pendingCascade: duCombat });
    drapeau(banc, 'second');
    expect(banc.getState().pendingCascade?.participants).toHaveLength(duCombat.participants.length + 1);
    dropBattleSequences(banc.getState, banc.setState);
    banc.setState({ battle: null });
    resumeSuspendedCascade(banc.getState, banc.setState);
    expect(banc.getState().pendingCascade).toMatchObject({ purpose: 'affichage', participants: [{ kind: 'choixDeRetraite', actorId: 'a1' }] });
    choisir(banc, 'continuer');
    expect(px(banc, 'a1')).toBe(500);
  });

  it('à la retraite, il quitte le groupe avec ses biens et ne revient pas ; la moitié de ses PX gagnés va au prochain héros de son joueur', () => {
    const banc = accomplir('vengeance', 'a1', ['second']);
    const entrees = capterLesEntrees(banc);
    choisir(banc, 'retraite');
    const s = banc.getState();
    expect([s.party.map((h) => h.id), s.succession.retires?.a1, s.succession.droits]).toEqual([['a2'], { sortie: 'retraite' }, [{ sortantId: 'a1', participantId: 0, don: 'px', px: 150 }]]);
    expect(entrees).toContainEqual(expect.objectContaining(entreeDePiste({ genre: 'succession', sortie: 'retraite', heros: { id: 'a1', nom: expect.any(String) as never }, px: 150 })));
    expect(s.possessions.filter((p) => p.ownerId === 'a1')).toEqual([]);
    s.recruterLeHeros(engage('a1'));
    expect(banc.getState().refus?.raison).toEqual({ motif: 'herosALaRetraite' });
    const seul = ouvrirLeBanc();
    seul.getState().recruterLeHeros(engage('neuf'));
    banc.getState().recruterLeHeros(engage('neuf'));
    expect(px(banc, 'neuf') - px(seul, 'neuf')).toBe(150);
  });

  it('celle du groupe le propose à chacun, qui choisit pour lui', () => {
    const banc = accomplir('tlaxtlan', 'a1', ['monuments']);
    choisir(banc, 'continuer');
    expect(etape(banc)).toMatchObject({ kind: 'choixDeRetraite', actorId: 'a2' });
    choisir(banc, 'retraite');
    expect([banc.getState().party.map((h) => h.id), px(banc, 'a1')]).toEqual([['a1'], 500]);
  });

  it('deux longues accomplies ensemble : un seul choix, qui vaut pour les deux', () => {
    const banc = accomplir('vengeance', 'a1', []);
    poserAuFlowDe(banc, 'tlaxtlan', 'a1');
    applyEffects(banc.getState, banc.setState, [{ type: 'setFlag', flag: 'second' }, { type: 'setFlag', flag: 'monuments' }]);
    relire(banc);
    expect(etape(banc)).toMatchObject({ actorId: 'a1', options: [{ detail: '500 PX · 500 PX' }, {}] });
    choisir(banc, 'continuer');
    choisir(banc, 'retraite');
    expect([etape(banc), px(banc, 'a1'), banc.getState().succession.droits.map((d) => d.sortantId)]).toEqual([undefined, 1000, ['a2']]);
  });

  it('tout le groupe à la retraite : chacun part, sans défaite', () => {
    const banc = accomplir('tlaxtlan', 'a1', ['monuments']);
    choisir(banc, 'retraite');
    choisir(banc, 'retraite');
    const s = banc.getState();
    expect([s.party, s.partyWiped, s.succession.droits.map((d) => d.sortantId)]).toEqual([[], false, VETERANS]);
  });

  it('un retraité reste tant que le compagnon qu’il quitte est à terre, et sa retraite se relit de la sauvegarde', () => {
    const banc = accomplir('vengeance', 'a1', ['second']);
    const a2 = (conditions: object[]) => banc.setState((s) => ecrireActeur(s, 'a2', (h) => ({ ...h, conditions } as typeof h)));
    a2([{ id: 'inconscient', value: 1 }]);
    choisir(banc, 'retraite');
    expect([banc.getState().party.map((h) => h.id), banc.getState().partyWiped]).toEqual([VETERANS, false]);
    const lue = lireSave(JSON.stringify(snapshotSave(banc.getState(), '2026-12-16T00:00:00Z')), null);
    expect(typeof lue === 'string' ? lue : lue.data.party.find((h) => h.id === 'a1')).toMatchObject({ retraite: true, xpGagnes: 301 });
    banc.getState().remplacerLeHeros('a1', engage('a1'));
    expect(banc.getState().refus?.raison, 'il ne se rejoue pas en place').toEqual({ motif: 'editionEnPartie' });
    a2([]);
    checkPartyWiped(banc.getState, banc.setState);
    expect(banc.getState().party.map((h) => h.id)).toEqual(['a2']);
  });

  it('un héros détenu part de sa geôle ; mort avant de trancher, il ne reçoit rien et ne lègue rien', () => {
    const banc = accomplir('vengeance', 'a1', ['second']);
    banc.setState((s) => ({ party: s.party.filter((h) => h.id !== 'a1'), detenus: [{ heros: s.party.find((h) => h.id === 'a1'), geole: 'prison', compagnie: s.compagnieDuGroupe }] as never }));
    choisir(banc, 'retraite');
    expect([placeDuHeros(banc.getState(), 'a1'), banc.getState().succession.retires?.a1]).toEqual([undefined, { sortie: 'retraite' }]);
    const mort = accomplir('vengeance', 'a1', ['second']);
    mort.setState((s) => ecrireActeur(s, 'a1', (h) => ({ ...h, dead: true })));
    choisir(mort, 'retraite');
    expect([px(mort, 'a1'), mort.getState().succession.droits]).toEqual([0, []]);
  });

  it('la courte paie sans rien proposer, un héros 5e aussi', () => {
    const courte = accomplir('dette', 'a1', ['dette']);
    expect([etape(courte), px(courte, 'a1')]).toEqual([undefined, 50]);
    const banc = ouvrir();
    poserAuFlowDe(banc, 'vengeance', 'a1');
    enBourse(banc, 'a1', 200);
    drapeau(banc, 'second');
    expect([etape(banc), px(banc, 'a1')]).toEqual([undefined, 250]);
  });
});

describe('une sorte d’Ambition qu’un effet ferme à son porteur (op `restriction`, EDOC 104 l.151)', () => {
  it('ne s’offre plus à lui, se refuse au geste, reste offerte à l’autre, et revient à l’échéance', () => {
    const banc = ouvrir();
    const fermee: GameOp = { op: 'restriction', gating: { ambitions: ['ambition-courte'] } };
    banc.setState((s) => ecrireActeur(s, 'a1', (h) => { const c = structuredClone(h); applyOps(c, [fermee], { auteurId: null, idNeuf: idsDeTest, label: 'Parole de fixture', catalogue: s.catalogue }); return c; }));
    const quiPeut = () => choix(banc).filter(([, , , offertes]) => (offertes as string[]).includes('dette')).map(([qui]) => qui);
    expect(quiPeut()).toEqual(['a2']);
    banc.getState().fixerLAmbition('dette', 'a1');
    expect([pile(banc), banc.getState().refus?.raison]).toEqual([[], { motif: 'sorteDAmbitionFermee', sorte: { id: 'ambition-courte' } }]);
    banc.getState().fixerLAmbition('vengeance', 'a1');
    expect(pile(banc).map(([qui]) => qui)).toContain('a1');
    banc.setState((s) => ecrireActeur(s, 'a1', (h) => ({ ...h, activeEffects: [] })));
    expect(quiPeut()).toEqual(['a1', 'a2']);
  });
});

describe('une Ambition que l’Effet `ambitionLost` nomme (ADE II 33 l.7)', () => {
  const perdre = (banc: Banc, ambitionId: string, heroId: string) => applyEffects(banc.getState, banc.setState, [{ type: 'ambitionLost', ambitionId, heroId }]);

  it('échoue, rend sa place et ne s’offre plus à lui, mais encore à l’autre', () => {
    const banc = ouvrir();
    banc.getState().fixerLAmbition('vengeance', 'a1');
    perdre(banc, 'vengeance', 'a1');
    expect([pile(banc), archive(banc)]).toEqual([[], [['a1', 'second', 'echoue'], ['a1', 'premier', 'echoue']]]);
    expect(choix(banc).filter(([, , , offertes]) => (offertes as string[]).includes('vengeance')).map(([qui]) => qui)).toEqual(['a2']);
    banc.getState().fixerLAmbition('vengeance', 'a1');
    expect(banc.getState().refus?.raison).toEqual({ motif: 'ambitionNonOfferte' });
  });

  it('celle du groupe échoue pour la partie ; une qu’il ne porte pas ne change rien', () => {
    const banc = ouvrir();
    poserAuFlowDe(banc, 'huatl', 'a1');
    perdre(banc, 'vengeance', 'a1');
    expect([pile(banc), archive(banc)]).toEqual([[['autre', 'carte', 'atteint']], []]);
    perdre(banc, 'huatl', 'a1');
    expect([pile(banc), archive(banc)]).toEqual([[], [['autre', 'carte', 'echoue']]]);
  });
});

describe('une étape franchie se consigne et ne se repaie jamais (MyEdO/game#7315)', () => {
  it('l’Ambition accomplie, reposée, ne pose ni ne rapporte plus rien ; le carnet la dit accomplie', () => {
    const banc = ouvrir(true);
    poser(banc, 'a1');
    enBourse(banc, 'a1', 200);
    drapeau(banc, 'second');
    expect(px(banc, 'a1')).toBe(250);
    poser(banc, 'a1');
    relire(banc);
    expect([px(banc, 'a1'), pile(banc)]).toEqual([250, []]);
    expect(carnetEnVue(banc.getState()).objectifs).toMatchObject([{ nature: 'ambition', ambition: { id: 'vengeance' }, accomplie: true }]);
  });

  it('le héros détaché aux gages d’une autre compagnie y accomplit son Ambition : payé au solde, où qu’il soit', () => {
    const banc = ouvrir(true);
    const g = banc.getState;
    g().creerLaCompagnie('Autre');
    const autre = g().compagnies[g().compagnies.length - 1]!.id;
    poser(banc, 'a1');
    g().mettreEnReserve('a1');
    g().changerDeCompagnie('a1', autre, { aGages: true });
    expect(garanti(placeDuHeros(g(), 'a1'), 'a1', 'héros placé')).toMatchObject({ ou: 'reserve', compagnie: autre });
    enBourse(banc, 'a1', 200);
    applyEffects(g, banc.setState, [{ type: 'setFlag', flag: 'second' }], undefined, undefined, { heroId: 'a1' });
    relire(banc);
    expect(px(banc, 'a1')).toBe(250);
  });

  it('le paiement précède l’`auSolde` du même passage : son `sessionEnd` ajoute le progrès', () => {
    const banc = ouvrir(true);
    poser(banc, 'a1');
    applyEffects(banc.getState, banc.setState, [{ type: 'setObjective', id: 'contrat', titre: 'Le contrat', desc: 'Le contrat.', when: { kind: 'flag', expr: 'second' }, auSolde: { kind: 'effet', effet: { type: 'sessionEnd' } } }]);
    enBourse(banc, 'a1', 200);
    drapeau(banc, 'second');
    expect(px(banc, 'a1')).toBe(300);
  });
});

describe('la séance s’achève (LDB 17 l.41 ; CRB 076 l.73)', () => {
  it('l’Effet `sessionEnd` : le progrès payé et la Chance rendue', () => {
    const banc = ouvrir(true);
    poser(banc, 'a1');
    enBourse(banc, 'a1', 200);
    relire(banc);
    banc.setState((s) => ecrireActeur(s, 'a1', (h) => ({ ...h, fortune: 0, fortuneDeBase: 2 })));
    applyEffects(banc.getState, banc.setState, [{ type: 'sessionEnd' }]);
    const a1 = garanti(placeDuHeros(banc.getState(), 'a1'), 'a1', 'héros placé').heros;
    expect([a1.xp, (a1.fortune ?? 0) > 0]).toEqual([50, true]);
  });

  it('la réserve de la compagnie du groupe regagne aussi sa Chance', () => {
    const banc = ouvrir(true);
    banc.getState().mettreEnReserve('a2');
    banc.setState((s) => ecrireActeur(s, 'a2', (h) => ({ ...h, fortune: 0, fortuneDeBase: 2 })));
    applyEffects(banc.getState, banc.setState, [{ type: 'sessionEnd' }]);
    expect(garanti(placeDuHeros(banc.getState(), 'a2'), 'a2', 'héros placé').heros.fortune).toBeGreaterThan(0);
  });

  it('portée par un membre d’une autre compagnie, l’Effet `sessionEnd` n’achève rien (MyEdO/game#7093)', () => {
    const banc = ouvrir();
    bande(banc);
    poser(banc, 'a1');
    enBourse(banc, 'a1', 200);
    relire(banc);
    applyEffects(banc.getState, banc.setState, [{ type: 'sessionEnd' }], undefined, undefined, { heroId: 'm1' });
    expect(px(banc, 'a1')).toBe(0);
    applyEffects(banc.getState, banc.setState, [{ type: 'sessionEnd' }], undefined, undefined, { heroId: 'a1' });
    expect(px(banc, 'a1')).toBe(50);
  });

  it.each([['5e', true], ['4e', false]] as const)('l’ouverture d’un interlude passe la séance, au cœur %s', (_coeur, coeur5e) => {
    const banc = ouvrir(coeur5e);
    poser(banc, 'a1');
    enBourse(banc, 'a1', 200);
    relire(banc);
    banc.actions.ouvrirLInterlude(1);
    expect(banc.getState().interlude).not.toBeNull();
    expect(px(banc, 'a1')).toBe(50);
  });
});

describe('l’Ambition d’un emplacement se fixe au carnet (LDB 06 l.416, l.494 ; CRB 017 l.13, l.68)', () => {
  it('sous le cœur 5e, un emplacement par héros, réserve comprise, et un du groupe ; sous le cœur 4e, un à court et un à long terme pour chacun', () => {
    const banc = ouvrir(true);
    banc.getState().mettreEnReserve('a2');
    expect(choix(banc)).toEqual([
      ['a1', 'ambition-longue', null, ['vengeance', 'dette']], ['a2', 'ambition-longue', null, ['vengeance', 'dette']], ['groupe', 'ambition-de-groupe-longue', null, ['huatl', 'tlaxtlan']],
    ]);
    expect(choix(ouvrir())).toEqual([
      ...['a1', 'a2'].flatMap((id) => [[id, 'ambition-courte', null, ['dette']], [id, 'ambition-longue', null, ['vengeance']]]),
      ['groupe', 'ambition-de-groupe-courte', null, ['huatl']], ['groupe', 'ambition-de-groupe-longue', null, ['tlaxtlan']],
    ]);
  });

  it('4e : une Ambition accomplie garde sa place jusqu’à la fin de la séance, puis la rend (LDB 06 l.477, l.519)', () => {
    const banc = ouvrir();
    au4e(banc);
    banc.getState().fixerLAmbition('dette', 'a1');
    banc.getState().fixerLAmbition('huatl');
    drapeau(banc, 'dette');
    drapeau(banc, 'carte');
    const tenue = (qui: string, place: string) => carnetEnVue(banc.getState()).choix.filter((c) => (c.heros?.id ?? 'groupe') === qui && c.place.id === place).map((c) => [c.tenue, c.refus]);
    expect([tenue('a1', 'ambition-courte'), tenue('groupe', 'ambition-de-groupe-courte')]).toEqual([[['dette', { motif: 'ambitionEntamee' }]], [['huatl', { motif: 'ambitionEntamee' }]]]);
    finDeSeance(banc);
    expect([tenue('a1', 'ambition-courte'), tenue('groupe', 'ambition-de-groupe-courte')], 'rendue, sans autre Ambition à offrir').toEqual([[], []]);
  });

  it('ce que rapporte une Ambition offerte se lit sur sa sorte, sous l’édition du héros (MyEdO/game#7318)', () => {
    const banc = ouvrir(true);
    banc.setState((s) => ecrireActeur(s, 'a1', ({ progression: _progression, ...h }) => h));
    const offertes = (id: string) => carnetEnVue(banc.getState()).choix.find((c) => c.heros?.id === id)!.offertes.map((o) => [o.ambition.id, o.recompenses]);
    expect(offertes('a1')).toEqual([['vengeance', { progres: [], accomplissement: [{ px: 500 }] }], ['dette', { progres: [], accomplissement: [{ px: 50 }] }]]);
    expect(offertes('a2')).toEqual(['vengeance', 'dette'].map((id) => [id, { progres: [{ px: 50 }], accomplissement: [{ px: 250 }] }]));
    banc.getState().fixerLAmbition('dette', 'a1');
    drapeau(banc, 'dette');
    expect(px(banc, 'a1')).toBe(50);
  });

  it('un Homme de main n’a pas d’emplacement, et se voit refuser (CRB 101 l.17)', () => {
    const banc = ouvrir(true);
    banc.getState().fixerLAmbition('huatl');
    banc.getState().affecterAuPatron('a2', 'a1');
    expect(choix(banc).map(([qui]) => qui)).toEqual(['a1', 'groupe']);
    banc.getState().fixerLAmbition('vengeance', 'a2');
    expect([posees(banc), banc.getState().refus?.raison]).toEqual([[['partie', 'carte']], { motif: 'ambitionNonOfferte' }]);
    const avant = destins(banc, ['a1', 'a2']);
    drapeau(banc, 'carte');
    expect(destins(banc, ['a1', 'a2']), 'ni Destin de l’Ambition du groupe').toEqual([(avant[0] ?? 0) + 1, avant[1]]);
  });

  it('un héros seul n’a pas d’Ambition de groupe à choisir, et garde celle que le groupe tenait (CRB 017 l.68)', () => {
    const banc = ouvrir(true);
    banc.setState((s) => ecrireActeur(s, 'a2', (h) => ({ ...h, dead: true })));
    expect(choix(banc).map(([qui]) => qui)).toEqual(['a1']);
    banc.getState().fixerLAmbition('huatl');
    expect([posees(banc), banc.getState().refus?.raison]).toEqual([[], { motif: 'ambitionNonOfferte' }]);
    const tenue = ouvrir(true);
    tenue.getState().fixerLAmbition('huatl');
    tenue.setState((s) => ecrireActeur(s, 'a2', (h) => ({ ...h, dead: true })));
    expect(choix(tenue).map(([qui, , ambition]) => [qui, ambition])).toEqual([['a1', null], ['groupe', 'huatl']]);
  });

  it('une Ambition dont une étape est déjà vraie n’est pas offerte (CRB 017 l.23)', () => {
    const banc = ouvrir(true);
    enBourse(banc, 'a1', 200);
    expect(choix(banc)[0]).toEqual(['a1', 'ambition-longue', null, ['dette']]);
  });

  it('fixée, elle pose ses étapes et quitte la liste ; changée, l’ancienne quitte la pile ; avancée, elle attend la séance suivante', () => {
    const banc = ouvrir(true);
    banc.getState().fixerLAmbition('huatl');
    expect([posees(banc), choix(banc)[2]]).toEqual([[['partie', 'carte']], ['groupe', 'ambition-de-groupe-longue', 'huatl', ['tlaxtlan']]]);
    banc.getState().fixerLAmbition('tlaxtlan');
    expect(posees(banc)).toEqual([['partie', 'monuments']]);
    drapeau(banc, 'monuments');
    expect(choix(banc)[2], 'accomplie, elle libère son emplacement').toEqual(['groupe', 'ambition-de-groupe-longue', null, ['huatl']]);

    banc.getState().fixerLAmbition('vengeance', 'a1');
    enBourse(banc, 'a1', 200);
    relire(banc);
    const refus = () => carnetEnVue(banc.getState()).choix.find((c) => c.heros?.id === 'a1')?.refus ?? null;
    expect(refus()).toEqual({ motif: 'ambitionEntamee' });
    applyEffects(banc.getState, banc.setState, [{ type: 'sessionEnd' }]);
    expect(refus()).toBeNull();
  });

  const meteoRadieuse = [{ type: 'ops' as const, on: 'heros' as const, heroId: 'a1', ops: [{ op: 'accorderUneAmbition' as const, sortes: ['ambition-courte' as const, 'ambition-longue' as const, 'rancune' as const] }] }];
  it('Météo radieuse : le héros ajoute une Ambition à celle qu’il tient, une fois ; ensuite, une autre prend la place d’une seule des deux (LDB 22 l.60)', () => {
    const banc = ouvrir();
    au4e(banc);
    const narratif = garanti(banc.getState().campaignNarratif, 'narratif', 'campagne');
    const courte = (id: string): Ambition => ({ id, titre: id, desc: 'Le récit.', sorte: { id: 'ambition-courte' }, etapes: [{ id: `${id}-faite`, desc: 'Faire.', when: { kind: 'flag', expr: id } }] });
    banc.setState({ campaignNarratif: { ...narratif, ambitions: [...narratif.ambitions, courte('livre'), courte('cheval')] } });
    const deA1 = () => [pile(banc).map(([, id]) => id), choix(banc).filter(([qui, place]) => qui === 'a1' && place === 'ambition-courte').map((c) => c.slice(2))];
    banc.getState().fixerLAmbition('dette', 'a1');
    applyEffects(banc.getState, banc.setState, meteoRadieuse);
    expect(deA1()).toEqual([['dette-payee'], [['dette', ['livre', 'cheval']], [null, ['livre', 'cheval']]]]);
    banc.getState().fixerLAmbition('livre', 'a1');
    expect(deA1()).toEqual([['dette-payee', 'livre-faite'], [['dette', ['cheval']], ['livre', ['cheval']]]]);
    const { choisir: changerLivre } = carnetEnVue(banc.getState()).choix.find((c) => c.tenue === 'livre')!.offertes[0];
    expect(changerLivre).toEqual({ verbe: 'fixerLAmbition', args: ['cheval', 'a1', 'ambition-courte', 'livre'] });
    banc.getState().fixerLAmbition('cheval', 'a1', 'ambition-courte', 'livre');
    expect(deA1()).toEqual([['dette-payee', 'cheval-faite'], [['dette', ['livre']], ['cheval', ['livre']]]]);
  });

  it('Météo radieuse, l’Ambition tenue accomplie dans la séance : celle de plus attend la suivante, et la place reste prise jusqu’à la fin de la séance (LDB 06 l.477)', () => {
    const banc = ouvrir();
    au4e(banc);
    banc.getState().fixerLAmbition('dette', 'a1');
    applyEffects(banc.getState, banc.setState, meteoRadieuse);
    drapeau(banc, 'dette');
    expect(emplacementsDAmbition(banc.getState()).filter((e) => e.heros?.id === 'a1' && e.place.id === 'ambition-courte').map((e) => [e.refus?.motif, !!e.recue])).toEqual([['ambitionEntamee', false]]);
    finDeSeance(banc);
    expect(banc.getState().placesDAmbition).toHaveLength(1);
  });

  it('Météo radieuse sans Ambition tenue : la première prend sa place, celle de plus attend', () => {
    const banc = ouvrir();
    au4e(banc);
    applyEffects(banc.getState, banc.setState, meteoRadieuse);
    banc.getState().fixerLAmbition('dette', 'a1');
    expect(banc.getState().placesDAmbition).toHaveLength(1);
  });

  it('une Ambition qu’un indice révèle n’est offerte qu’une fois l’indice révélé (MyEdO/game#7312)', () => {
    const banc = ouvrir(true);
    const narratif = garanti(banc.getState().campaignNarratif, 'narratif', 'campagne');
    banc.setState({ campaignNarratif: { ...narratif, affaires: [{ id: 'cite', titre: 'La cité' }], indices: [{ id: 'rumeur', affaireId: 'cite', kind: 'rumeur', titre: 'La rumeur', ambitionId: 'huatl', stades: [{ id: 's1', prose: 'On en parle.' }] }] } });
    expect(choix(banc)[2]).toEqual(['groupe', 'ambition-de-groupe-longue', null, ['tlaxtlan']]);
    applyEffects(banc.getState, banc.setState, [{ type: 'revealClue', indiceId: 'rumeur' }]);
    expect(choix(banc)[2]).toEqual(['groupe', 'ambition-de-groupe-longue', null, ['huatl', 'tlaxtlan']]);
  });

  it('en combat, le geste se refuse', () => {
    const banc = ouvrir(true);
    banc.setState({ battle: { combatants: [] } as never });
    banc.getState().fixerLAmbition('huatl');
    expect(banc.getState().objectives).toEqual([]);
  });

  it('en coop, l’Ambition d’un héros se fixe au siège qui le tient, celle du groupe au siège du monde', () => {
    const banc = ouvrir(true);
    banc.setState({ net: { ...initialNet(), mode: 'hote', mySeat: 0, seatNames: { 0: 'Hôte', 1: 'Invité' }, slots: [0, 1], ownership: { a1: 0, a2: 1 } } });
    const sieges = (...args: string[]) => [0, 1].filter((x) => intentAllowedFor(banc.getState(), x, 'fixerLAmbition', args));
    expect([sieges('vengeance', 'a2'), sieges('huatl')]).toEqual([[1], [0]]);
  });
});
