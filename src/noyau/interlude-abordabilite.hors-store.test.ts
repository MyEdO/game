/**
 * L'ABORDABILITÉ DES ACTIVITÉS D'INTERLUDE, sans store (#3059 S4) : Apprentissage particulier, Entraînement
 * et Réputation sont refusés, ET le disent, quand les PX ou la bourse PERSONNELLE du héros ne suivent pas :
 * avant le dé du tuteur si la bourse est sous son prix le plus bas (le dé ne s'ouvre pas), après sa pose
 * sinon. Rien n'est débité, aucune Activité consommée ; pris, le prix se paie à l'ouverture du Test.
 * LDB 23 l.64-70, l.130-134, l.226-232
 */
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import { ditParLeGeste, ouvrirLeBanc, type Banc } from './banc.testkit';
import { debitBourse } from './bourseFlow';
import { SOURCE_DE_TEST } from './bourse.testkit';
import { createHero } from '../engine/character';
import { bourseOf, withBourseMoney } from '../engine/bourse';
import { cleDEntrainement, entrainementOptions, learnableTalents } from '../engine/apprentissage';
import { fromBrass, toBrass, type Money } from '../engine/money';
import { actorStatus } from '../engine/social';
import { conditionCtx } from '../engine/flowCore';
import { evalCondition } from '../engine/conditionsDuFlux';
import { tomberLesDes } from './cascade.testkit';
import { horsComposition, pratiquer, tirerSansEffet, activiteOuverte, issueDActivite, idDeLActivite } from './interlude.testkit';
import { FIN } from '../engine/journal.testkit';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import type { EntreeDuJournal } from '../engine/journal';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';

/** Le Talent appris : 100 PX à la première acquisition, tuteur de 2 à 20 pa. */
const TALENT = 'chanceux';
const GRAINE_DU_GESTE = 42;
/** Revenus réussis d'un Argent 1 sous `GRAINE_DU_GESTE` (oracle figé). */
const REVENUS_ARGENT_1 = 60;
/** Un Talent que le héros du banc porte déjà au Maxi : hors de la liste d'Apprentissage. */
const TALENT_AU_MAXI = 'affable';

/** Un banc sur un interlude d'une semaine, dés d'Événement posés, dont le héros a `xp` PX et `bourse`. */
function apresLeTirage(xp: number, bourse: Money): { banc: Banc; heroId: string } {
  const h = withBourseMoney(createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'Vétéran', seed: 1601 }), bourse, idsDeTest);
  h.xp = xp;
  const banc = ouvrirLeBanc({ graine: 7, desFixes: false, etat: { party: [h] } });
  banc.actions.ouvrirLInterlude(1);
  tirerSansEffet(banc.getState);
  expect(banc.getState().interlude?.phase, 'témoin : le tirage est dénoué').toBe('activities');
  expect(banc.getState().interlude?.perHero[h.id].left, 'témoin : une Activité reste').toBeGreaterThan(0);
  return { banc, heroId: h.id };
}

/** L'empreinte de ce qu'un geste d'Activité refusé ne doit pas changer. */
const empreinte = (banc: Banc) => {
  const s = banc.getState();
  return JSON.stringify([horsComposition(s.interlude), activiteOuverte(s), s.party.map((h) => [h.xp, h.talents, h.skills, h.charAdvances, h.activeEffects, bourseOf(h)])]);
};

/** Joue `geste` sur un RNG réensemencé : les lignes qu'il ajoute au journal, le refus qu'il dit, et si un dé s'est ouvert
 *  à la porte. */
function jouer(banc: Banc, geste: () => void): { journal: EntreeDuJournal[]; refus: RaisonDuRefus | null; deOuvert: boolean } {
  banc.actions.ensemencerLeTirage(GRAINE_DU_GESTE);
  return { ...ditParLeGeste(banc, geste), deOuvert: banc.getState().pendingCascade !== null };
}

/** Le refus d'un prix de `sous` sous de cuivre (`refusDuPrix`). */
const refusDuMontant = (sous: number): RaisonDuRefus => ({ motif: 'bourseInsuffisante', cout: fromBrass(sous) });

/** La bourse du seul héros du banc, en sous. */
const sousDe = (banc: Banc): number => toBrass(bourseOf(banc.getState().party[0]));

/** Vide la bourse du héros par la couture de débit. */
function viderLaBourse(banc: Banc, heroId: string): void {
  const h = banc.getState().party.find((x) => x.id === heroId)!;
  expect(debitBourse(banc.getState, banc.setState, heroId, bourseOf(h), { motif: 'perte', source: SOURCE_DE_TEST }), 'témoin : la bourse est vidée').not.toBeNull();
}

/** Lance le jet d'Activité ouvert, le pose réussi, puis le confirme. */
function confirmerReussi(banc: Banc): void {
  banc.actions.jetLancer('cascade', idDeLActivite(banc.getState()));
  banc.setState((s) => issueDActivite(s, { roll: 10, success: verdictFixe(true), sl: drFixe(3) }));
  banc.actions.jetValider('cascade');
  tomberLesDes(banc.getState);
}

describe('Apprentissage particulier — PX et tuteur', () => {
  it('PX insuffisants : refusé et dit, avant le tirage, rien consommé', () => {
    const { banc, heroId } = apresLeTirage(50, { gold: 20, silver: 0, brass: 0 });
    const avant = empreinte(banc);
    const r = jouer(banc, () => pratiquer(banc.getState, heroId, 'learn', { talentId: TALENT }));
    expect([r.journal, r.refus]).toEqual([[], { motif: 'pxInsuffisantsDuHeros', qui: 'Vétéran', cout: 100 }]);
    expect(r.deOuvert, 'le dé du tuteur s’est ouvert').toBe(false);
    expect(empreinte(banc)).toBe(avant);
  });

  it('bourse sous le tuteur le moins cher : refusé et dit AVANT le dé, qui ne s’ouvre pas', () => {
    const { banc, heroId } = apresLeTirage(300, fromBrass(23));
    const avant = empreinte(banc);
    const r = jouer(banc, () => pratiquer(banc.getState, heroId, 'learn', { talentId: TALENT }));
    expect([r.journal, r.refus]).toEqual([[], refusDuMontant(24)]);
    expect(r.deOuvert, 'le dé du tuteur s’est ouvert').toBe(false);
    expect(empreinte(banc)).toBe(avant);
  });

  it('bourse entre le minimum et le tuteur tiré : refusé et dit APRÈS la pose du dé, rien débité', () => {
    const { banc, heroId } = apresLeTirage(300, fromBrass(24));
    const avant = empreinte(banc);
    const r = jouer(banc, () => pratiquer(banc.getState, heroId, 'learn', { talentId: TALENT, tuteur: 7 }));
    expect(r.refus, 'dit après la pose du dé').toEqual(refusDuMontant(84));
    expect(empreinte(banc)).toBe(avant);
  });

  it('le tuteur est payé à l’ouverture du Test, l’Activité prise : la bourse vidée ensuite n’y change rien', () => {
    const { banc, heroId } = apresLeTirage(300, { gold: 20, silver: 0, brass: 0 });
    const avant = sousDe(banc);
    const { left } = banc.getState().interlude!.perHero[heroId];
    pratiquer(banc.getState, heroId, 'learn', { talentId: TALENT, tuteur: 2 });
    expect([avant - sousDe(banc), left - banc.getState().interlude!.perHero[heroId].left], 'le tuteur tiré (2 pa), une Activité').toEqual([24, 1]);
    viderLaBourse(banc, heroId);
    confirmerReussi(banc);
    expect([banc.getState().refus, banc.getState().party[0].xp, sousDe(banc)]).toEqual([null, 200, 0]);
    expect(banc.getState().party[0].talents.some((x) => x.talentId === TALENT)).toBe(true);
  });

  it('PX dépensés entre l’ouverture et un succès : le Talent est refusé, et le refus se dit', () => {
    const { banc, heroId } = apresLeTirage(300, { gold: 20, silver: 0, brass: 0 });
    pratiquer(banc.getState, heroId, 'learn', { talentId: TALENT, tuteur: 2 });
    banc.setState((s) => ({ party: s.party.map((h) => (h.id === heroId ? { ...h, xp: 0 } : h)) }));
    confirmerReussi(banc);
    expect(banc.getState().refus?.raison).toEqual({ motif: 'progressionRefusee', qui: 'Vétéran', quoi: { talent: { id: TALENT } }, raison: { motif: 'pxInsuffisants' } });
    expect(banc.getState().party[0].talents.some((x) => x.talentId === TALENT)).toBe(false);
  });
});

describe('Entraînement — PX et tuteur', () => {
  it('bourse sous le tuteur le moins cher : refusé et dit AVANT le dé, qui ne s’ouvre pas', () => {
    const { banc, heroId } = apresLeTirage(2000, fromBrass(0));
    const opt = entrainementOptions(banc.getState().party[0]).find((o) => o.kind === 'caracteristique')!;
    const avant = empreinte(banc);
    const r = jouer(banc, () => pratiquer(banc.getState, heroId, 'entrainement', { entrainement: cleDEntrainement(opt) }));
    expect([r.journal, r.refus]).toEqual([[], refusDuMontant(opt.xpCost + 1)]);
    expect(r.deOuvert, 'le dé du tuteur s’est ouvert').toBe(false);
    expect(empreinte(banc)).toBe(avant);
  });

  it('PX insuffisants : refusé et dit par le verdict des PX, avant le tirage', () => {
    const { banc, heroId } = apresLeTirage(0, { gold: 20, silver: 0, brass: 0 });
    const opt = entrainementOptions(banc.getState().party[0]).find((o) => o.kind === 'caracteristique')!;
    const avant = empreinte(banc);
    const r = jouer(banc, () => pratiquer(banc.getState, heroId, 'entrainement', { entrainement: cleDEntrainement(opt) }));
    expect([r.journal, r.refus]).toEqual([[], { motif: 'pxInsuffisantsDuHeros', qui: 'Vétéran', cout: 50 }]);
    expect(r.deOuvert, 'le dé du tuteur s’est ouvert').toBe(false);
    expect(empreinte(banc)).toBe(avant);
  });
});

describe('Réputation — la dépense débitée à l’ouverture (LDB 23 l.226-232)', () => {
  it('bourse sous le maximum de ses Revenus : refusé et dit, ni Statut ni Activité', () => {
    const { banc, heroId } = apresLeTirage(0, fromBrass(119));
    const avant = empreinte(banc);
    const r = jouer(banc, () => pratiquer(banc.getState, heroId, 'reputation'));
    expect([r.journal, r.refus, r.deOuvert]).toEqual([[], refusDuMontant(120), false]);
    expect(empreinte(banc)).toBe(avant);
  });
});

describe('Apprentissage particulier — seul un Talent de la liste du volet s’apprend', () => {
  it('Talent au Maxi : hors des Talents offerts, refusé et dit, ni tuteur tiré ni Activité', () => {
    const { banc, heroId } = apresLeTirage(5000, { gold: 20, silver: 0, brass: 0 });
    expect(learnableTalents(banc.getState().party[0]).some((o) => o.id === TALENT_AU_MAXI), 'témoin : hors de la liste').toBe(false);
    const avant = empreinte(banc);
    const r = jouer(banc, () => pratiquer(banc.getState, heroId, 'learn', { talentId: TALENT_AU_MAXI }));
    expect([r.journal, r.refus]).toEqual([[], { motif: 'choixFerme' }]);
    expect(r.deOuvert, 'le dé du tuteur s’est ouvert').toBe(false);
    expect(empreinte(banc)).toBe(avant);
  });
});

describe('Mécénat — hors de son lieu', () => {
  it('refusé et dit, rien débité ni déposé, aucune Activité', () => {
    const { banc, heroId } = apresLeTirage(0, { gold: 20, silver: 0, brass: 0 });
    const avant = JSON.stringify([empreinte(banc), banc.getState().bank]);
    const r = jouer(banc, () => banc.actions.deposerALaBanque(heroId, 'mecenat', 1200));
    expect([r.journal, r.refus]).toEqual([[], { motif: 'mecenatHorsLieu' }]);
    expect(JSON.stringify([empreinte(banc), banc.getState().bank])).toBe(avant);
  });
});

describe('Réputation — le Standing gagné vaut pour la PROCHAINE aventure, pas pour l’interlude (LDB 23 l.232)', () => {
  it('Réputation réussie puis Revenus et seconde Réputation dans le même interlude : Standing de carrière', () => {
    const h = withBourseMoney(createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'Vétéran', seed: 1601 }), { gold: 20, silver: 0, brass: 0 }, idsDeTest);
    const banc = ouvrirLeBanc({ graine: 7, desFixes: false, etat: { party: [h] } });
    banc.actions.ouvrirLInterlude(3);
    tirerSansEffet(banc.getState);
    expect(banc.getState().interlude?.perHero[h.id].left, 'témoin : trois Activités').toBe(3);
    const avantLaPremiere = sousDe(banc);
    pratiquer(banc.getState, h.id, 'reputation');
    const coutDeCarriere = avantLaPremiere - sousDe(banc);
    confirmerReussi(banc);
    expect(banc.getState().interlude?.perHero[h.id].closeOps?.flatMap((l) => l.ops), 'témoin : +1 Standing retenu pour la clôture').toEqual([{ op: 'statusMod', amount: 1, pourLaProchaineAventure: 'pendant' }]);
    const avantLaSeconde = sousDe(banc);
    pratiquer(banc.getState, h.id, 'reputation');
    expect(avantLaSeconde - sousDe(banc), 'la seconde Réputation coûte le Standing de carrière').toBe(coutDeCarriere);
    banc.setState({ pendingCascade: null });
    banc.actions.ensemencerLeTirage(GRAINE_DU_GESTE);
    pratiquer(banc.getState, h.id, 'revenus');
    confirmerReussi(banc);
    expect(banc.getState().interlude?.perHero[h.id].revenueBrass, 'Revenus au Standing de carrière (Argent 1)').toBe(REVENUS_ARGENT_1);
  });
});

/** Un banc sur un interlude de trois semaines, dés posés, dont le Soldat (Argent 1) a tenté une Réputation
 *  posée à `roll`/`sl`. */
function apresUneReputation(success: boolean, sl: number): { banc: Banc; heroId: string } {
  const h = withBourseMoney(createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'Vétéran', seed: 1601 }), { gold: 20, silver: 0, brass: 0 }, idsDeTest);
  const banc = ouvrirLeBanc({ graine: 7, desFixes: false, etat: { party: [h] } });
  banc.actions.ouvrirLInterlude(3);
  tirerSansEffet(banc.getState);
  pratiquer(banc.getState, h.id, 'reputation');
  banc.actions.jetLancer('cascade', idDeLActivite(banc.getState()));
  banc.setState((s) => issueDActivite(s, { roll: success ? 10 : 99, success: verdictFixe(success), sl: drFixe(sl) }));
  banc.actions.jetValider('cascade');
  expect(actorStatus(banc.getState().party[0]), 'témoin : Argent 1 pendant l’interlude').toEqual({ tier: 'argent', standing: 1 });
  return { banc, heroId: h.id };
}

describe('Réputation — le Standing se pose à la clôture, pour l’aventure qui suit (LDB 23 l.232)', () => {
  it('succès : après la clôture, le Statut effectif porte +1 et la Condition « au moins Argent 2 » le voit', () => {
    const { banc } = apresUneReputation(true, 3);
    banc.actions.fenetreValider('interlude');
    const h = banc.getState().party[0];
    expect(actorStatus(h)).toEqual({ tier: 'argent', standing: 2 });
    expect(evalCondition({ kind: 'status', atLeast: { tier: 'argent', standing: 2 } }, conditionCtx({ flags: {}, gameTime: 0, party: [h] }))).toBe(true);
  });

  it('l’effet posé à la clôture porte le libellé de l’Activité, et se dissipe sous ce libellé à l’interlude suivant', () => {
    const { banc } = apresUneReputation(true, 3);
    banc.actions.fenetreValider('interlude');
    const reputation = banc.getState().party[0].activeEffects?.filter((e) => e.passive?.some((o) => o.op === 'statusMod')) ?? [];
    expect(reputation.map((e) => e.label)).toEqual(['Réputation']);
    const journal = banc.getState().journal.length;
    banc.actions.ouvrirLInterlude(1);
    expect(banc.getState().journal.slice(journal)).toContainEqual(FIN(banc.getState().party[0], 'Réputation', reputation[0].source));
  });

  it('Échec Stupéfiant : après la clôture, Argent 1 devient Bronze 5 pendant l’aventure (LDB 08 l.101)', () => {
    const { banc } = apresUneReputation(false, -6);
    banc.actions.fenetreValider('interlude');
    expect(actorStatus(banc.getState().party[0])).toEqual({ tier: 'bronze', standing: 5 });
  });
});
