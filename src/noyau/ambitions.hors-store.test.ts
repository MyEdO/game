/**
 * L'Ambition en étapes que le jeu constate (MyEdO/game#7019) : l'Effet `poserAmbition` pose toutes les étapes d'une
 * Ambition personnelle du narratif au héros désigné, chacune un objectif de la pile porté par lui (`{ heros }`), soldé
 * quand son `quand`, jugé sur lui seul, devient vrai, échoué s'il meurt ; la fin de séance lit son progrès au solde
 * (`casesConstatees`) au lieu de la coche. CRB 017 l.23, l.25. Une Ambition de groupe va au porteur du Flow du héros
 * désigné, la partie pour le groupe (MyEdO/game#7020). LDB 05 l.816, l.837, l.841 ; CRB 017 l.68, l.70. Sous le modèle 5e,
 * l'Ambition accomplie se paie au solde de sa dernière étape, une fois ; une partie du cœur 5e passe ses séances sans
 * fenêtre, à l'Effet `sessionEnd` et à l'ouverture d'un interlude ; le carnet fixe l'Ambition d'un emplacement
 * (`fixerLAmbition`). CRB 017 l.13, l.25, l.70 ; CRB 076 l.73 ; CRB 101 l.17 ; MyEdO/game#7315
 */
import { describe, expect, it } from 'vitest';
import { capterLesEntrees, catalogueDuBanc, catalogueDuJeu5e, ouvrirLeBanc, type Banc } from './banc.testkit';
import { engage } from './creation/engagement.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { resetSceneRegistry } from './monde/registreDesScenes';
import { emptyScene } from './monde/scene';
import { emptyNarratif } from './monde/campaignNarratif';
import { ecrireActeur } from './monde/combatants';
import { placeDuHeros } from './compagnies';
import { withBourseMoney } from '../engine/bourse';
import { fromBrass } from '../engine/money';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { applyEffects, relireLesConditionsDEtat } from './combatEffects';
import { premierTour } from './tourDeCampagne';
import { lireSave, snapshotSave } from './persistance/save';
import { reglageDuChoixDeFenetre } from './choixDeFenetre';
import { carnetEnVue } from './campagne';
import { intentAllowedFor } from './netOwnership';
import { initialNet, type Objective } from './etat';
import { garanti } from '../lib/garanti';
import { entreeDePiste } from '../engine/journal';
import type { Ambition } from '../data/schemas/defs-scenes/narratif';
import type { WorldMap } from './worldMap';

const BOURG = lieuDeTest('bourg');
const CARTE = { id: 'carte', label: 'Carte', routes: [], places: [{ id: BOURG, label: 'Bourg', pos: { x: 0, y: 0 }, scene: { id: 'scene-bourg' } }] } as WorldMap;

/** L'Ambition `vengeance` : l'étape `premier`, une bourse d'au moins 150 sous de cuivre, puis l'étape `second`, au
 *  drapeau `second`. */
const VENGEANCE: Ambition = {
  id: 'vengeance', titre: 'Venger les siens.', desc: 'Le récit.',
  etapes: [
    { id: 'premier', desc: 'Réunir la prime.', quand: { kind: 'money', atLeast: { brass: 150 } } },
    { id: 'second', desc: 'Abattre le dernier.', quand: { kind: 'flag', expr: 'second' } },
  ],
};

/** L'Ambition de groupe `huatl`, à court terme : l'étape `carte`, au drapeau `carte` de son porteur. */
const HUATL: Ambition = {
  id: 'huatl', titre: 'Trouver une carte de Huatl.', desc: 'Le récit.', groupe: 'ambitionCourte',
  etapes: [{ id: 'carte', desc: 'Tenir la carte.', quand: { kind: 'flag', expr: 'carte' } }],
};
/** L'Ambition de groupe `tlaxtlan`, à long terme : l'étape `monuments`, au drapeau `monuments` de son porteur. */
const TLAXTLAN: Ambition = {
  id: 'tlaxtlan', titre: 'Abattre les monuments.', desc: 'Le récit.', groupe: 'ambitionLongue',
  etapes: [{ id: 'monuments', desc: 'Abattre les monuments.', quand: { kind: 'flag', expr: 'monuments' } }],
};

/** Le banc au Bourg, le paquet portant `VENGEANCE`, `HUATL` et `TLAXTLAN`, au cœur 4e, ou 5e sous `coeur5e` : les
 *  héros 5e `a1` et `a2`, chacun à 100 sous de cuivre. */
function ouvrir(coeur5e = false): Banc {
  resetSceneRegistry();
  const catalogue = coeur5e ? catalogueDuJeu5e() : catalogueDuBanc();
  const banc = ouvrirLeBanc({ etat: { tientUneReserve: true }, catalogue });
  const g = banc.getState;
  const scene = emptyScene('scene-bourg', 6, 6);
  scene.entities.push({ id: 'hs', kind: 'heroStart', pos: { x: 0, y: 0 } });
  g().chargerLeProjet({ scenes: [scene], entryId: 'scene-bourg', worldMap: CARTE, narratif: { ...emptyNarratif(), ambitions: [VENGEANCE, HUATL, TLAXTLAN] }, projet: null });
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
/** La fin de séance ouverte par le scénario (`sessionEnd`), puis terminée. */
const finDeSeance = (banc: Banc) => {
  applyEffects(banc.getState, banc.setState, [{ type: 'sessionEnd' }]);
  banc.getState().fenetreValider('finDeSeance');
};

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

describe('la fin de séance constate les cases d’un héros à étapes (CRB 017 l.23, l.25)', () => {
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

  it('un héros à étapes ne coche pas : la case vaut le constat ; un héros sans étape coche toujours', () => {
    const banc = ouvrir();
    poser(banc, 'a1');
    enBourse(banc, 'a1', 200);
    relire(banc);
    banc.setState({ net: { ...initialNet(), gmSeat: 0 } });
    applyEffects(banc.getState, banc.setState, [{ type: 'sessionEnd' }]);
    const reglage = (pid: string) => reglageDuChoixDeFenetre(banc.getState(), 'finDeSeance', 'ambitionPersonnelleProgres', pid);
    expect([reglage('a1').courant, (reglage('a1').valeurs ?? []).map((v) => v.refus)]).toEqual([true, [{ motif: 'caseConstateeParLeScenario' }, { motif: 'caseConstateeParLeScenario' }]]);
    expect([reglage('a2').courant, (reglage('a2').valeurs ?? []).map((v) => v.refus)]).toEqual([false, [null, null]]);
    banc.getState().fenetreChoisir('finDeSeance', 'ambitionPersonnelleProgres', true, 'a2');
    banc.getState().fenetreValider('finDeSeance');
    expect([px(banc, 'a1'), px(banc, 'a2')]).toEqual([50, 50]);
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

/** Le Destin de chaque héros de `ids`. */
const destins = (banc: Banc, ids: readonly string[]) => ids.map((id) => garanti(placeDuHeros(banc.getState(), id), id, 'héros placé').heros.fate);
/** Les héros `a1` et `a2` rendus au modèle 4e, celui d'un héros sans `progression`. */
const au4e = (banc: Banc) => banc.setState((s) => ecrireActeur(s, ['a1', 'a2'], ({ progression: _progression, ...h }) => h));

describe('une Ambition de groupe de la partie, accomplie (LDB 05 l.837, l.841 ; CRB 017 l.68, l.70)', () => {
  it('5e : +1 Destin à chaque héros au solde, réserve comprise, rien de plus à la séance, qui consomme son solde et garde l’objectif libre', () => {
    const banc = ouvrir();
    poserAuFlowDe(banc, 'huatl', 'a1');
    applyEffects(banc.getState, banc.setState, [{ type: 'setObjective', id: 'libre', titre: 'Un objectif libre.', desc: 'Un objectif libre.', quand: { kind: 'flag', expr: 'carte' } }]);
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

  it('4e : la courte remplit la case courte, la longue la case longue, à chaque héros', () => {
    const banc = ouvrir();
    au4e(banc);
    poserAuFlowDe(banc, 'huatl', 'a1');
    applyEffects(banc.getState, banc.setState, [{ type: 'setFlag', flag: 'carte' }]);
    relire(banc);
    finDeSeance(banc);
    expect([px(banc, 'a1'), px(banc, 'a2')]).toEqual([50, 50]);
    poserAuFlowDe(banc, 'tlaxtlan', 'a1');
    applyEffects(banc.getState, banc.setState, [{ type: 'setFlag', flag: 'monuments' }]);
    relire(banc);
    finDeSeance(banc);
    expect([px(banc, 'a1'), px(banc, 'a2'), archive(banc)]).toEqual([550, 550, []]);
  });
});

/** Le carnet : ses emplacements d'Ambition, chacun à son id, l'Ambition qu'il tient et celles qu'il offre. */
const choix = (banc: Banc) => carnetEnVue(banc.getState()).choix.map((c) => [c.id, c.tenue, c.offertes.map((o) => o.ambition.id)]);
const drapeau = (banc: Banc, flag: string) => { applyEffects(banc.getState, banc.setState, [{ type: 'setFlag', flag }]); relire(banc); };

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
    applyEffects(banc.getState, banc.setState, [{ type: 'setObjective', id: 'contrat', titre: 'Le contrat', desc: 'Le contrat.', quand: { kind: 'flag', expr: 'second' }, auSolde: { kind: 'effet', effet: { type: 'sessionEnd' } } }]);
    enBourse(banc, 'a1', 200);
    drapeau(banc, 'second');
    expect([px(banc, 'a1'), banc.getState().finDeSeance]).toEqual([300, null]);
  });
});

describe('une partie du cœur 5e passe ses séances sans fenêtre (CRB 076 l.73)', () => {
  it('l’Effet `sessionEnd` : le progrès payé et la Chance rendue, sans fenêtre', () => {
    const banc = ouvrir(true);
    poser(banc, 'a1');
    enBourse(banc, 'a1', 200);
    relire(banc);
    banc.setState((s) => ecrireActeur(s, 'a1', (h) => ({ ...h, fortune: 0, fortuneDeBase: 2 })));
    applyEffects(banc.getState, banc.setState, [{ type: 'sessionEnd' }]);
    const a1 = garanti(placeDuHeros(banc.getState(), 'a1'), 'a1', 'héros placé').heros;
    expect([a1.xp, (a1.fortune ?? 0) > 0, banc.getState().finDeSeance]).toEqual([50, true, null]);
  });

  it('la réserve de la compagnie du groupe regagne aussi sa Chance', () => {
    const banc = ouvrir(true);
    banc.getState().mettreEnReserve('a2');
    banc.setState((s) => ecrireActeur(s, 'a2', (h) => ({ ...h, fortune: 0, fortuneDeBase: 2 })));
    applyEffects(banc.getState, banc.setState, [{ type: 'sessionEnd' }]);
    expect(garanti(placeDuHeros(banc.getState(), 'a2'), 'a2', 'héros placé').heros.fortune).toBeGreaterThan(0);
  });

  it('l’ouverture d’un interlude passe la séance ; sous une partie du cœur 4e, non', () => {
    for (const [coeur5e, attendu] of [[true, 50], [false, 0]] as const) {
      const banc = ouvrir(coeur5e);
      poser(banc, 'a1');
      enBourse(banc, 'a1', 200);
      relire(banc);
      banc.actions.ouvrirLInterlude(1);
      expect(banc.getState().interlude).not.toBeNull();
      expect(px(banc, 'a1')).toBe(attendu);
    }
  });
});

describe('l’Ambition d’un emplacement se fixe au carnet (CRB 017 l.13, l.68)', () => {
  it('un emplacement par héros, réserve comprise, et un du groupe sous le cœur 5e, deux sous le cœur 4e', () => {
    const banc = ouvrir(true);
    banc.getState().mettreEnReserve('a2');
    expect(choix(banc)).toEqual([['a1', null, ['vengeance']], ['a2', null, ['vengeance']], ['ambitionLongue', null, ['huatl', 'tlaxtlan']]]);
    expect(choix(ouvrir())).toEqual([['a1', null, ['vengeance']], ['a2', null, ['vengeance']], ['ambitionCourte', null, ['huatl']], ['ambitionLongue', null, ['tlaxtlan']]]);
  });

  it('un Homme de main n’a pas d’emplacement, et se voit refuser (CRB 101 l.17)', () => {
    const banc = ouvrir(true);
    banc.getState().affecterAuPatron('a2', 'a1');
    expect(choix(banc).map(([id]) => id)).toEqual(['a1', 'ambitionLongue']);
    banc.getState().fixerLAmbition('vengeance', 'a2');
    expect([pile(banc), banc.getState().refus?.raison]).toEqual([[], { motif: 'ambitionNonOfferte' }]);
    const avant = destins(banc, ['a1', 'a2']);
    banc.getState().fixerLAmbition('huatl');
    drapeau(banc, 'carte');
    expect(destins(banc, ['a1', 'a2']), 'ni Destin de l’Ambition du groupe').toEqual([(avant[0] ?? 0) + 1, avant[1]]);
  });

  it('une Ambition dont une étape est déjà vraie n’est pas offerte (CRB 017 l.23)', () => {
    const banc = ouvrir(true);
    enBourse(banc, 'a1', 200);
    expect(choix(banc)[0]).toEqual(['a2', null, ['vengeance']]);
  });

  it('fixée, elle pose ses étapes et quitte la liste ; changée, l’ancienne quitte la pile ; avancée, elle attend la séance suivante', () => {
    const banc = ouvrir(true);
    banc.getState().fixerLAmbition('huatl');
    expect([posees(banc), choix(banc)[2]]).toEqual([[['partie', 'carte']], ['ambitionLongue', 'huatl', ['tlaxtlan']]]);
    banc.getState().fixerLAmbition('tlaxtlan');
    expect(posees(banc)).toEqual([['partie', 'monuments']]);
    drapeau(banc, 'monuments');
    expect(choix(banc)[2], 'accomplie, elle libère son emplacement').toEqual(['ambitionLongue', null, ['huatl']]);

    banc.getState().fixerLAmbition('vengeance', 'a1');
    enBourse(banc, 'a1', 200);
    relire(banc);
    const refus = () => carnetEnVue(banc.getState()).choix.find((c) => c.id === 'a1')?.refus ?? null;
    expect(refus()).toEqual({ motif: 'ambitionEntamee' });
    applyEffects(banc.getState, banc.setState, [{ type: 'sessionEnd' }]);
    expect(refus()).toBeNull();
  });

  it('une Ambition qu’un indice révèle n’est offerte qu’une fois l’indice révélé (MyEdO/game#7312)', () => {
    const banc = ouvrir(true);
    const narratif = garanti(banc.getState().campaignNarratif, 'narratif', 'campagne');
    banc.setState({ campaignNarratif: { ...narratif, affaires: [{ id: 'cite', titre: 'La cité' }], indices: [{ id: 'rumeur', affaireId: 'cite', kind: 'rumeur', titre: 'La rumeur', ambitionId: 'huatl', stades: [{ id: 's1', prose: 'On en parle.' }] }] } });
    expect(choix(banc)[2]).toEqual(['ambitionLongue', null, ['tlaxtlan']]);
    applyEffects(banc.getState, banc.setState, [{ type: 'revealClue', indiceId: 'rumeur' }]);
    expect(choix(banc)[2]).toEqual(['ambitionLongue', null, ['huatl', 'tlaxtlan']]);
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
