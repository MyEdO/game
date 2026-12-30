/**
 * Chapitre 3 (EDO 20 à EDO 28) sur le paquet RÉEL, joué de la descente de diligence au départ du Bérébéli : la place, la rue aux
 * Cent Tavernes, la soirée au Batelier dans ses issues, la filature. Aucune donnée de fixture : la campagne committée est le sujet. #687
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Combatant, Weapon } from '../../../src/engine/types';
import { effectiveTalents } from '../../../src/engine/talentsPossedes';
import { toBrass } from '../../../src/engine/money';
import { garanti } from '../../../src/lib/garanti';
import { documentDAuteur, ouvrirLeBanc, type Banc } from '../../../src/noyau/banc.testkit';
import { partyMoneyTotal } from '../../../src/noyau/bourseFlow';
import { poserLaCampagne } from '../../../src/noyau/campagne.testkit';
import { campagneDuJeu, paquetDuJeu } from '../../../src/noyau/campagneLivree';
import { avanceEtapeCascade, draineCascade, naitreDOffice } from '../../../src/noyau/cascade.testkit';
import { finishCombatEnd } from '../../../src/noyau/combat/finDeCombat';
import { MELEE } from '../../../src/noyau/combatDeTest.testkit';
import { frapper } from '../../../src/noyau/coupHorsBataille.testkit';
import { reponsesDuNoeud } from '../../../src/noyau/dialogue';
import { poserLeGroupe } from '../../../src/noyau/marcheDuGroupe';
import { createHero, idsDeTest } from '../../../src/noyau/moteur.testkit';
import { franchirLeRound, lancerLeRoundDu } from '../../../src/noyau/ouvertureDuTour.testkit';
import { diligenceCampaign } from '../campagnes';

const paquet = paquetDuJeu(diligenceCampaign);
const PLACE = 'altdorf-konigsplatz', RUE = 'altdorf-cent-tavernes', QUAIS = 'altdorf-quais';

let banc: Banc;
const get = () => banc.getState();
/** Un héros sans Sixième Sens, que la filature lit. */
const heros = (label: string, seed: number, careerId: string) => {
  const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId, label, seed });
  return { ...h, id: `h-${seed}`, talents: h.talents.filter((t) => t.talentId !== 'sixieme-sens') };
};
function arriver(scene: string, flags: Record<string, true> = {}, membres = [heros('Un', 1, 'voleur'), heros('Deux', 2, 'soldat')]): void {
  banc = ouvrirLeBanc({ desFixes: false });
  get().fixerLeGroupe(membres);
  expect(poserLaCampagne(banc.getState, campagneDuJeu(diligenceCampaign), paquet.scenes[0].id)).toBeNull();
  get().fenetreValider('ouverture');
  banc.setState({ flags: { ...get().flags, ...flags } });
  get().quitterLaScene(scene);
}
const aller = (x: number, y: number) => {
  expect(poserLeGroupe(banc.getState, banc.setState, { x, y }), `case ${x},${y}`).toBe(true);
};
const dialogue = () => get().dialogue?.dialogue.id;
const offertes = () => reponsesDuNoeud(get()).map((r) => r.id as string);
/** Choisit la réponse `id`, puis solde ce qu'elle ouvre : un Test, à l'issue voulue par son dé. */
function repondre(id: string, de = 1): void {
  expect(offertes(), `« ${dialogue()} »`).toContain(id);
  get().fenetreChoisir('dialogue', 'reponse', id);
  for (let i = 0; i < 40 && get().pendingCascade; i++) avanceEtapeCascade(banc.getState, () => de);
}
const suivre = (...ids: string[]) => ids.forEach((id) => repondre(id));
const parler = (id: string) => { get().interagirAvecLEntite(id); expect(get().dialogue, id).toBeTruthy(); };
const entite = (id: string) => get().scene!.entities.find((e) => e.id === id);
const cachee = (id: string) => !!entite(id)?.combat?.hiddenUntilCombat;
const combattant = (id: string): Combatant => garanti(get().battle!.combatants.find((c) => c.id === id), id, 'combattant');
const objectifs = () => get().objectives.map((o) => o.id);
const px = () => get().party.map((h) => h.xp ?? 0);
const gagnes = (avant: number[]) => px().map((n, i) => n - avant[i]);

const MASSUE: Weapon = { ...MELEE, damage: { plusBF: false, flat: 60 } };
/** Un coup décisif sur chacun de `ids`, puis les Rounds passent jusqu'à la victoire, dont l'écran se ferme. */
function abattre(...ids: string[]): void {
  naitreDOffice(banc.getState);
  lancerLeRoundDu(banc);
  for (const id of ids) { frapper(banc, combattant(get().party[1].id), combattant(id), [1, 99], MASSUE); draineCascade(banc.getState); vi.restoreAllMocks(); }
  for (let round = 0; round < 15 && !get().battle!.over; round++) { franchirLeRound(banc, []); lancerLeRoundDu(banc); }
  expect(get().battle!.over?.groupe).toBe('victoire');
  get().fenetreFermer('victoire');
}
/** Le groupe tombe jusqu'au dernier, et l'écran de sa défaite se ferme. */
function tomber(): void {
  naitreDOffice(banc.getState);
  for (const h of get().party) combattant(h.id).wounds.current = 0;
  finishCombatEnd(banc.getState, banc.setState, { groupe: 'defaite', ennemis: 'victoire' });
  get().fenetreFermer('defaite');
  draineCascade(banc.getState);
}

describe('la Königsplatz (EDO 20 à EDO 24)', () => {
  const descendre = () => { aller(18, 7); suivre('suite', 'suite', 'fin'); };
  const cortege = () => { aller(20, 12); expect(dialogue()).toBe('edo-ch3-cortege'); suivre('regarder', 'fin', 'fin'); };

  it('le soir tombe sur l’arrivée ; le chapitre 1 se clôt et ses objectifs s’effacent (21 l.17)', () => {
    arriver(PLACE);
    aller(18, 7);
    expect([dialogue(), get().flags['edo-ch1-clos'], objectifs()]).toEqual(['edo-ch3-altdorf', true, []]);
    expect(Math.floor((get().gameTime / 60) % 24)).toBe(20);
    expect([entite('gunnar-a-altdorf'), entite('dame-isolde-a-altdorf')].map(Boolean)).toEqual([true, false]);
  });

  it('qui a pris une place aux Quatre Saisons descend avec Dame Isolde', () => {
    arriver(PLACE, { 'edo-ch2-places-aux-quatre-saisons': true });
    aller(18, 7);
    expect([entite('gunnar-a-altdorf'), entite('dame-isolde-a-altdorf')].map(Boolean)).toEqual([false, true]);
  });

  it('le Sixième Sens se tait dans la ville, sauf pour un lanceur de sorts (21 l.27)', () => {
    const avec = (h: ReturnType<typeof heros>) => ({ ...h, talents: [...h.talents, { talentId: 'sixieme-sens', times: 1 }] });
    arriver(PLACE, {}, [avec(heros('Un', 1, 'voleur')), avec(heros('Deux', 2, 'sorcier'))] as never);
    aller(18, 7);
    get().avancerLeTemps(5);
    draineCascade(banc.getState);
    expect(get().party.map((h) => effectiveTalents(h).some((t) => t.talentId === 'sixieme-sens'))).toEqual([false, true]);
  });

  it('l’Empereur passe, le cortège s’en va, un sac disparaît (22 l.17-25)', () => {
    arriver(PLACE);
    descendre();
    aller(20, 12);
    expect([cachee('double-de-l-empereur'), get().flags['edo-ch3-double-de-l-empereur-vu']]).toEqual([false, true]);
    suivre('regarder', 'fin', 'fin');
    expect([entite('double-de-l-empereur'), entite('soldat-du-1er-1'), dialogue()]).toEqual([undefined, undefined, 'edo-ch3-vol']);
  });

  it('trois Tests réussis rattrapent le voleur ; intimidé, il lâche le sac : 5 PX (22 l.25, 27 l.9)', () => {
    arriver(PLACE);
    descendre(); cortege();
    const avant = px();
    repondre('courir');
    expect(dialogue()).toBe('edo-ch3-voleur-rattrape');
    repondre('intimider');
    expect([dialogue(), gagnes(avant), entite('voleur-de-bagage')]).toEqual(['edo-ch3-voleur-lache', [5, 5], undefined]);
  });

  it('le voleur lâche le sac à la première blessure', () => {
    arriver(PLACE);
    descendre(); cortege();
    repondre('courir');
    repondre('frapper');
    abattre('voleur-de-bagage');
    expect([dialogue(), get().flags['edo-ch3-sac-rendu']]).toEqual(['edo-ch3-voleur-lache', true]);
  });

  it('un faux pas, et la foule se referme', () => {
    arriver(PLACE);
    descendre(); cortege();
    repondre('courir', 100);
    expect([dialogue(), get().flags['edo-ch3-sac-rendu'], entite('voleur-de-bagage')]).toEqual(['edo-ch3-voleur-perdu', undefined, undefined]);
  });

  it('le signe reste sans réponse, l’homme trapu emmène les deux inconnus, puis Josef hèle le Riverain (23 l.5-15, 24 l.5-25)', () => {
    arriver(PLACE);
    descendre(); cortege();
    repondre('laisser');
    aller(20, 20);
    suivre('rien', 'gratter', 'rien', 'fin', 'observer');
    repondre('fin');
    expect([get().flags['edo-ch3-adolphus-vu'], entite('homme-trapu'), entite('homme-a-l-oreille')]).toEqual([true, undefined, undefined]);
    aller(20, 25);
    get().fenetreChoisir('designationHeros', 'heros', get().party[1].id);
    expect(documentDAuteur(get())?.documentId).toBe('edo-document-5-josef-quartjin');
    get().fenetreFermer('document');
    suivre('suite', 'hommes', 'retour', 'auberge', 'venir');
    expect([get().scene!.id, objectifs()]).toEqual([RUE, ['edo-ch3-batelier']]);
  });

  it('explorer la ville tourne court : trois rues, six morts (21 l.9)', () => {
    arriver(PLACE, { 'edo-ch3-adolphus-vu': true, 'edo-ch3-vol-fini': true });
    descendre();
    for (const suite of [['suite', 'toits', 'fin'], ['fin'], ['fin'], ['fin']]) {
      banc.setState({ dialogue: null });
      aller(5, 16); aller(2, 16);
      expect(dialogue()).toBe('edo-ch3-rues');
      suivre(...suite);
    }
    expect(get().flags['edo-ch3-ville-3']).toBe(true);
  });
});

describe('la rue aux Cent Tavernes (EDO 24, EDO 25)', () => {
  it.each([['silence', 'spectacle', undefined], ['presser', 'mort', true]] as const)('le prédicateur, qu’on réponde %s (25 l.5-9)', (geste, noeud, mort) => {
    arriver(RUE);
    aller(9, 20);
    suivre('ecouter', 'reculer', geste);
    expect(get().dialogue?.nodeId).toBe(noeud);
    repondre('fin');
    expect([get().flags['edo-ch3-predicateur-mort'], !!entite('predicateur')]).toEqual([mort, !mort]);
  });

  it('les gardes au taureau ne parlent du prince qu’à qui a lu l’affiche (22 l.29-35)', () => {
    arriver(RUE);
    aller(11, 32);
    parler('garde-au-taureau-1');
    expect(offertes()).toEqual(['fin']);
    arriver(RUE, { 'edo-ch1-affiche-lue': true });
    aller(11, 32);
    parler('garde-au-taureau-1');
    suivre('annonce', 'fin');
    expect(get().flags['edo-ch3-prince-parti']).toBe(true);
  });

  it('le bas de la rue mène aux quais', () => {
    arriver(RUE);
    aller(9, 39);
    expect(get().scene!.id).toBe(QUAIS);
  });
});

describe('la soirée au Batelier (EDO 26)', () => {
  const NOBLES = ['jacob-von-katzenreik', 'georges-von-ostbrun', 'arwin', 'franka', 'gorrof', 'miltrud'];
  /** Du seuil de l'auberge au verre que Georges rend sur l'un des héros. */
  function jusquAuVaEtVient(choix = 'passagers'): void {
    arriver(QUAIS);
    aller(10, 12);
    repondre('fin');
    aller(13, 10);
    parler('josef-au-batelier');
    suivre('noblesse', 'retour', 'universite', 'retour', 'batelier', 'retour', 'offre', 'lire');
    get().fenetreFermer('document');
    repondre(choix);
    suivre('finir', 'fin');
    expect(cachee('max-ernst')).toBe(false);
    parler('josef-au-batelier');
    repondre('bouteille');
    expect(NOBLES.filter(cachee)).toEqual([]);
    suivre('suite', 'suite');
    expect(dialogue()).toBe('edo-ch3-henri-suite');
  }
  const etat = () => ['edo-ch3-max-battu', 'edo-ch3-max-vainqueur', 'edo-ch3-max-evite', 'edo-ch3-soiree-finie'].filter((f) => get().flags[f]);
  beforeEach(() => jusquAuVaEtVient());

  it('qui a dormi en ville retrouve Josef au soir du lendemain (24 l.19, 26 l.9)', () => {
    arriver(QUAIS, { 'edo-ch3-lendemain': true });
    aller(10, 12);
    expect([dialogue(), Math.floor((get().gameTime / 60) % 24)]).toEqual(['edo-ch3-salle', 20]);
  });

  it('un héros au hasard est trempé (26 l.57)', () => {
    expect(get().party.filter((h) => h.activeEffects?.some((e) => e.effectId === 'asperge-d-alcool'))).toHaveLength(1);
  });

  it('rester assis finit la soirée sans un coup (26 l.65)', () => {
    repondre('asseoir');
    expect([dialogue(), etat(), get().battle]).toEqual(['edo-ch3-apres-evite', ['edo-ch3-max-evite', 'edo-ch3-soiree-finie'], null]);
  });

  it('qui lit la salle voit Max surveiller les gardes, et peut le lui dire (26 l.59)', () => {
    repondre('salle');
    expect(dialogue()).toBe('edo-ch3-intuition');
    suivre('fin', 'lever', 'engage', 'asseoir', 'taire');
    expect(etat()).toEqual(['edo-ch3-max-evite', 'edo-ch3-soiree-finie']);
  });

  it('Max battu à la rixe se relève et s’en va : 10 PX, et l’on ne paie plus à boire (26 l.67, 27 l.12)', () => {
    const avant = px();
    suivre('lever', 'frapper');
    expect(get().battle?.coupsRetenus).toBe(true);
    abattre('max-ernst');
    expect([dialogue(), etat(), gagnes(avant), entite('max-ernst')]).toEqual(['edo-ch3-apres-victoire', ['edo-ch3-max-battu', 'edo-ch3-soiree-finie'], [10, 10], undefined]);
    repondre('fin');
    aller(10, 5);
    parler('una-muhlmauer');
    expect(offertes()).toEqual(['verre-offert', 'fin']);
  });

  it('battu, le groupe se relève parmi ceux que Max a eus avant lui (26 l.67)', () => {
    suivre('lever', 'frapper');
    tomber();
    expect([dialogue(), etat(), get().battle]).toEqual(['edo-ch3-apres-defaite', ['edo-ch3-max-vainqueur', 'edo-ch3-soiree-finie'], null]);
    expect(get().party.every((h) => h.wounds.current > 0 && !h.dead)).toBe(true);
  });

  it('qui dégaine se retrouve sur le quai avec tous les étrangers (28 l.93-95)', () => {
    suivre('lever', 'degainer', 'fin');
    expect([get().scene!.id, get().partyPos.y, etat()]).toMatchObject([QUAIS, 15, ['edo-ch3-soiree-finie']]);
  });

  it('dehors, les nobles se paient par leurs gardes, et Max se tue sans gloire (26 l.65-69)', () => {
    suivre('asseoir', 'fin');
    aller(19, 17);
    parler('jacob-von-katzenreik');
    repondre('attaquer');
    abattre('arwin', 'franka', 'gorrof', 'miltrud');
    expect([dialogue(), NOBLES.filter((id) => entite(id))]).toEqual(['edo-ch3-nobles-en-fuite', []]);
    repondre('fin');
    const avant = px();
    aller(5, 18);
    parler('max-ernst');
    repondre('tuer');
    abattre('max-ernst');
    expect([dialogue(), gagnes(avant)]).toEqual(['edo-ch3-max-mort', [5, 5]]);
  });

  it('s’engager ouvre la carrière de Batelier sans PX et vaut 2/- par jour (26 l.11-13)', () => {
    arriver(QUAIS);
    aller(10, 12);
    repondre('fin');
    aller(13, 10);
    parler('josef-au-batelier');
    suivre('offre', 'suite');
    const avant = px(), bourse = () => toBrass(partyMoneyTotal(get)), riche = bourse();
    get().fenetreChoisir('dialogue', 'reponse', 'embarquer');
    draineCascade(banc.getState, 50, undefined, (e) => (e.kind === 'volontaireDeFlux' ? (e.actorId === 'h-1' ? 'oui' : 'non') : undefined));
    expect([dialogue(), get().party.map((h) => h.career), gagnes(avant)]).toEqual(['edo-ch3-josef-topela', ['batelier', 'soldat'], [10, 10]]);
    banc.setState({ dialogue: null });
    get().avancerLeTemps(2 * 24 * 60);
    draineCascade(banc.getState);
    expect(bourse() - riche, 'deux jours de gages, un seul engagé').toBe(48);
  });

  it('au Sixième Sens, la filature se dit sans un jet (26 l.73)', () => {
    get().party.forEach((h, i) => { if (!i) banc.setState({ party: get().party.map((m) => (m.id === h.id ? { ...m, talents: [...m.talents, { talentId: 'sixieme-sens', times: 1 }] } : m)) as never }); });
    suivre('asseoir', 'fin');
    aller(13, 10);
    parler('josef-au-batelier');
    suivre('partir', 'suite');
    expect(dialogue()).toBe('edo-ch3-malaise');
  });

  describe('des projectiles dans la nuit (26 l.73-87)', () => {
    const rentrer = (de = 1) => { suivre('asseoir', 'fin'); aller(13, 10); parler('josef-au-batelier'); repondre('partir'); repondre('suite', de); };

    it.each([['attendre', 'edo-ch3-abattus-sous-vos-yeux'], ['semer', 'edo-ch3-abattus-sur-la-passerelle'], ['ignorer', 'edo-ch3-abattus-au-bateau']] as const)('suivi, %s : les deux hommes meurent (%s)', (geste, suite) => {
      rentrer();
      expect(dialogue()).toBe('edo-ch3-pas');
      suivre('suite', geste);
      expect([dialogue(), cachee('cadavre-poursuivant-1')]).toEqual([suite, false]);
    });

    it('qui n’entend rien les découvre en montant à bord', () => {
      rentrer(100);
      expect(dialogue()).toBe('edo-ch3-abattus-au-bateau');
    });

    it.each([['attendre', 'carreaux', 'n'], ['semer', 'plaies', 'repris']] as const)('les carreaux, %s : vus tomber, ils se nomment sans un jet ; semés, le tireur les a repris (26 l.81-83)', (geste, reponse, noeud) => {
      rentrer();
      suivre('suite', geste, 'fin');
      const corps = entite('cadavre-poursuivant-1')!.pos;
      aller(corps.x, corps.y + 1);
      get().jouerAction('cadavre-poursuivant-1', 'fouiller');
      expect(offertes()).not.toContain(reponse === 'plaies' ? 'carreaux' : 'plaies');
      repondre(reponse);
      expect([dialogue(), get().dialogue?.nodeId]).toEqual(['edo-ch3-carreaux', noeud]);
    });

    it('leurs poches, leurs plaies, leur tatouage ; puis le Bérébéli part à l’aube (26 l.83-87, 27 l.10-13)', () => {
      rentrer();
      suivre('suite', 'ignorer', 'fin');
      aller(28, 20);
      const bourse = () => JSON.stringify(partyMoneyTotal(get)), avant = bourse();
      get().jouerAction('cadavre-poursuivant-1', 'fouiller');
      repondre('plaies');
      expect(dialogue()).toBe('edo-ch3-carreaux');
      repondre('fin');
      get().jouerAction('cadavre-poursuivant-1', 'fouiller');
      suivre('fouiller');
      get().fenetreFermer('butin');
      expect(bourse()).not.toBe(avant);
      if (get().dialogue) suivre('retour', 'fond', 'retour', 'fin');
      const avantPx = px();
      aller(29, 20);
      parler('josef-au-batelier');
      repondre('dormir');
      draineCascade(banc.getState);
      expect([dialogue(), get().flags['edo-ch3-clos'], objectifs()]).toEqual(['edo-ch3-aube', true, ['edo-ch3-weissbruck']]);
      expect(gagnes(avantPx), 'nobles non attaqués et départ').toEqual([15, 15]);
    });
  });
});
