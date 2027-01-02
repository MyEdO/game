/**
 * #7465 — le lien d'un familier partage l'EXPOSITION à la Corruption, jamais le gain : maître et bête liée font chacun leur
 * Test, une seule fois par source ; la bête la subit comme un humain et la garde. Joué par la porte d'une feuille
 * (`applyLeafOps`) et par la fin de rencontre (`openCombatEndCascade`). ADE3 70 l.45
 */
import { ciblesAuxDes } from '../engine/mutationsDeTest.testkit';
import { beforeEach, describe, expect, it } from 'vitest';
import { collectionDuCatalogue, entreeDe } from '../data/schemas/catalogue/catalogue';
import { mutationById, mutationTableRows, natureDeMutationDe } from '../data/schemas/catalogue/mutations';
import { createHero } from '../engine/character';
import { corruptionThreshold, recoitLaCorruption, tablesDeCiblesDe } from '../engine/corruption';
import { desDuTest } from '../engine/dice.testkit';
import { sourceDeLaGraine } from './rollSeam';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { faitsDe } from '../engine/faits';
import { attacherLaMutation } from '../engine/items/usure';
import type { EntreeDuJournal } from '../engine/journal';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { choixParDefaut, naitreEnPersonnage } from '../engine/naissanceDuFamilier';
import type { SourceDExposition } from '../engine/ops/contexte';
import { ecrireLeCorpsDeLaBete, type Possession, type PossessionVivante } from '../engine/possession';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import type { Combatant, EffectSource } from '../engine/types';
import { testScene } from '../scenes/scene.testkit';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { applyLeafOps } from './effets/ops';
import { expositionEnJeu } from './corruptionFlow';
import { openCombatEndCascade } from './combat/finDeCombat';
import { gainCorruption } from './corruptionFlow';
import { initialNet } from './etat';
import { jetsEnVue } from './jetsEnVue';
import { seatOwns } from './sieges';
import { porteurParId } from './monde/combatants';
import { projeterLaBete } from './monde/spawn';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { corruptionDue, corruptionsDues, poserLeDeDeCorruption } from './corruptionDue.testkit';

type Bete = Possession & { nature: 'bete' };

let banc: Banc;
let maitre: Combatant;
beforeEach(() => {
  banc = ouvrirLeBanc();
  g().ensemencerLeTirage(7);
  maitre = heros('Maître', 1);
});

const g = () => banc.getState();
const cat = () => g().catalogue;
const heros = (label: string, seed: number) => createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label, seed }, cat());
const lien = () => collectionDuCatalogue('traits', cat()).find((t) => t.capabilities?.corruptionPartagee)!.id;
const fiche = () => collectionDuCatalogue('creatures', cat()).find((c) => c.especeDeNaissance && c.specialisationDeDressage)!;

/** Un animal doué né en Personnage, lié à `ownerId` ; `traits: []` : sans lien. */
const familier = (uid: string, ownerId: string, plus: Partial<Bete> = {}): Bete => {
  const f = fiche();
  const bete: Bete = { uid, nature: 'bete', ownerId, location: { kind: 'avec-son-proprietaire' }, items: [], ref: { id: f.id }, learnedTraits: [lien()], ...plus };
  return naitreEnPersonnage(bete, choixParDefaut(entreeDe('species', f.especeDeNaissance!.id, cat())!, cat()), sourceDeLaGraine, cat());
};
const poser = (...possessions: PossessionVivante[]) => banc.setState({ party: [maitre, heros('Autre', 2)], possessions });
const porteur = (id: string) => porteurParId(g(), id)!;
const corps = (uid: string) => (g().possessions.find((p) => p.uid === uid) as Bete).corps!;

const MALEPIERRE: EffectSource = { kind: 'objet', id: 'malepierre-brute' } as EffectSource;
const exposer = (id: string, { source = MALEPIERRE, niveau = 'moderee' }: { source?: EffectSource; niveau?: SourceDExposition['niveau'] } = {}) =>
  applyLeafOps(banc.getState, banc.setState, porteur(id), { type: 'ops', on: 'target', ops: [{ op: 'corruptionExposure', niveau, nature: 'spirituelle', difficulty: 'difficile' }] },
    { idNeuf: idsDeTest, auteurId: null, source });
/** Les Tests en attente, la fenêtre ouverte d'abord. */
const fenetres = () => corruptionsDues(g());
const tests = () => fenetres().map((p) => p.heroId).sort();
/** Joue le Test ouvert à l'issue `reussi` et l'acquitte. */
const jouer = (reussi: boolean) => {
  poserLeDeDeCorruption(banc, { roll: reussi ? 1 : 99, target: 30, success: verdictFixe(reussi), sl: drFixe(reussi ? 3 : -6) });
  g().jetValider('cascade');
};
const rater = () => jouer(false);

describe('l’Exposition se partage, dans les deux sens (ADE3 70 l.45)', () => {
  it.each(['maitre', 'bete'] as const)('%s exposé : un Test chacun, au même niveau, à la même nature et Difficulté', (qui) => {
    poser(familier('pos-a', maitre.id));
    exposer(qui === 'maitre' ? maitre.id : 'pos-a');
    expect(tests()).toEqual([maitre.id, 'pos-a'].sort());
    for (const p of fenetres()) expect(p).toMatchObject({ niveau: 'moderee', nature: 'spirituelle', test: { difficulty: 'difficile' } });
  });

  it('une même source qui frappe les deux : un Test chacun ; deux coups, deux chacun', () => {
    poser(familier('pos-a', maitre.id));
    exposer(maitre.id);
    exposer('pos-a');
    expect(tests()).toEqual([maitre.id, 'pos-a'].sort());
    exposer(maitre.id);
    exposer('pos-a');
    expect(tests()).toEqual([maitre.id, maitre.id, 'pos-a', 'pos-a'].sort());
  });

  it('une même source une fois les Tests joués : aucun de plus ; une autre source expose de nouveau', () => {
    poser(familier('pos-a', maitre.id));
    exposer(maitre.id);
    jouer(true);
    expect(tests()).toEqual([]);
    exposer('pos-a');
    expect(tests()).toEqual([]);
    exposer('pos-a', { source: { kind: 'objet', id: 'malepierre-raffinee' } as EffectSource });
    expect(tests()).toHaveLength(2);
  });

  it('la même source à un autre instant expose de nouveau', () => {
    poser(familier('pos-a', maitre.id));
    exposer(maitre.id);
    banc.setState({ gameTime: g().gameTime + 1 });
    exposer('pos-a');
    expect(tests()).toEqual([maitre.id, maitre.id, 'pos-a', 'pos-a'].sort());
  });

  it.each([['A, B, maître', [0, 1, 2]], ['maître, A, B', [2, 0, 1]], ['A, maître, B', [0, 2, 1]]] as const)('deux familiers et leur maître sous la même source (%s) : un Test chacun', (_ordre, ordre) => {
    poser(familier('pos-a', maitre.id), familier('pos-b', maitre.id));
    const ids = ['pos-a', 'pos-b', maitre.id];
    for (const i of ordre) exposer(ids[i]);
    expect(tests()).toEqual([...ids].sort());
  });

  it('un familier exposé expose son maître, jamais l’autre familier', () => {
    poser(familier('pos-a', maitre.id), familier('pos-b', maitre.id));
    exposer('pos-a');
    expect(tests()).toEqual([maitre.id, 'pos-a'].sort());
  });

  it('l’abri du maître ne couvre que lui : la bête teste au niveau de la source', () => {
    maitre.activeEffects = [{ label: 'Abri', bonus: 0, duration: { scale: 'permanent' }, corruptionEase: 1 }];
    poser(familier('pos-a', maitre.id));
    exposer(maitre.id, { niveau: 'majeure' });
    expect(Object.fromEntries(fenetres().map((p) => [p.heroId, p.niveau]))).toEqual({ [maitre.id]: 'moderee', 'pos-a': 'majeure' });
  });

  describe.each(['maitre', 'bete'] as const)('l’abri total de l’exposé (%s) ne couvre que lui', (qui) => {
    it.each([['mineure', 1], ['moderee', 2], ['majeure', 3]] as const)('source %s, abri de %i cran(s) : le lié teste au niveau de la source, une fois', (niveau, crans) => {
      const nee = familier('pos-a', maitre.id);
      const abri = { activeEffects: [{ label: 'Abri', bonus: 0, duration: { scale: 'permanent' as const }, corruptionEase: crans }] };
      if (qui === 'maitre') Object.assign(maitre, abri);
      poser(qui === 'maitre' ? nee : { ...nee, corps: { ...nee.corps, ...abri } });
      const [expose, lie] = qui === 'maitre' ? [maitre.id, 'pos-a'] : ['pos-a', maitre.id];
      const protections = faitsDe(exposer(expose, { niveau }) as EntreeDuJournal[]);
      expect(protections).toEqual([expect.objectContaining({ genre: 'corruption', cible: expose, valeur: 0, contre: 'protection' })]);
      expect(fenetres().map((p) => [p.heroId, p.niveau])).toEqual([[lie, niveau]]);
      exposer(lie, { niveau });
      expect(tests(), 'la même source ne redemande rien').toEqual([lie]);
    });
  });

  it('une bête laissée à un lieu est exposée avec son maître, et garde ses Points', () => {
    poser(familier('pos-a', maitre.id, { location: { kind: 'au-lieu', ref: { lieu: lieuDeTest('ubersreik') } } }));
    exposer(maitre.id);
    expect(tests()).toEqual([maitre.id, 'pos-a'].sort());
    rater();
    expect(corps('pos-a').corruption).toBe(2);
  });

  it.each([
    ['une bête sans lien', () => familier('pos-a', maitre.id, { learnedTraits: [] })],
    ['la bête liée d’un autre', () => familier('pos-a', 'quelqu-un-d-autre')],
    ['une bête liée détruite', () => ({ ...familier('pos-a', maitre.id), destroyed: true })],
  ] as const)('%s ne change rien au maître', (_cas, bete) => {
    poser(bete());
    exposer(maitre.id);
    exposer(maitre.id);
    expect(tests()).toEqual([maitre.id, maitre.id]);
    expect(g().expositionsDesLies).toEqual([]);
  });

  it('un gain direct ne se partage pas', () => {
    poser(familier('pos-a', maitre.id));
    gainCorruption(banc.getState, banc.setState, maitre, 1);
    expect(maitre.corruption).toBe(1);
    expect(porteur('pos-a').corruption ?? 0).toBe(0);
    expect(tests()).toEqual([]);
  });
});

describe('la bête subit la Corruption comme un humain (ADE3 70 l.45)', () => {
  it('son Test s’ouvre au siège de son maître, sa fenêtre et son jet le nomment', () => {
    poser(familier('pos-a', maitre.id));
    banc.setState({ net: { ...initialNet(), mode: 'hote', mySeat: 0, ownership: { [maitre.id]: 1 }, slots: [0, 1, 0, 0] } });
    applyLeafOps(banc.getState, banc.setState, porteur('pos-a'), { type: 'ops', on: 'target', ops: [{ op: 'corruptionExposure', niveau: 'mineure', nature: 'physique' }] }, { idNeuf: idsDeTest, auteurId: null });
    expect(tests()).toEqual([maitre.id, 'pos-a'].sort());
    expect([0, 1].map((siege) => seatOwns(g(), siege, 'pos-a')), 'sa rangée est au siège du maître').toEqual([false, true]);
    expect(expositionEnJeu(g())?.issues[0]).toMatchObject({ reussi: false, points: 1 });
    poserLeDeDeCorruption(banc, { roll: 99, target: 30, success: verdictFixe(false), sl: drFixe(-6) });
    expect(jetsEnVue(g()).find((j) => j.flux === 'cascadeEnBande')?.lignes[0].consequences, 'le gain prévu').toMatchObject([{ qui: 'pos-a', valeur: 1 }]);
  });

  it('passe son seuil, tire la nature d’un humain et mute', () => {
    const bete = familier('pos-a', maitre.id);
    const seuil = corruptionThreshold(projeterLaBete(bete, undefined, cat()), cat());
    poser({ ...bete, corps: { ...bete.corps, corruption: seuil, resilience: 0 } });
    expect(recoitLaCorruption(porteur('pos-a'), cat())).toBe(true);
    exposer('pos-a');
    while (corruptionDue(g()) && corruptionDue(g())!.kind !== 'seuil') rater();
    expect(corruptionDue(g())).toMatchObject({ heroId: 'pos-a', kind: 'seuil' });
    rater();
    const etape = g().pendingCascade?.participants.find((e) => e.kind === 'mutationNature');
    expect(etape).toMatchObject({ actorId: 'pos-a', table: { tableId: natureDeMutationDe('humains-reiklander', cat()).id } });
  });

  it('toute espèce du catalogue a un tableau de nature de mutation', () => {
    for (const e of collectionDuCatalogue('species', cat())) expect(natureDeMutationDe(e.id, cat()).entries.length, e.id).toBeGreaterThan(0);
  });

  it('garde chaque mutation, ses Traits et ses Cibles tirées d’une projection à l’autre et en sauvegarde', () => {
    const ids = ['physique', 'mentale', ...collectionDuCatalogue('mutationTables', cat()).map((t) => t.id)].flatMap((t) => mutationTableRows(t, cat()).map((r) => r.id));
    const accordent = [...new Set(ids)].map((id) => mutationById(id, cat())!).filter((m) => m.passive?.some((op) => op.op === 'grantTrait' || op.op === 'grantPsychTrait'));
    expect(accordent.length).toBeGreaterThan(0);
    for (const m of accordent) {
      const nee = familier('pos-a', maitre.id);
      const c = projeterLaBete(nee, undefined, cat());
      attacherLaMutation(c, m, ciblesAuxDes(m, desDuTest, cat()), [], cat());
      const mutee = ecrireLeCorpsDeLaBete(nee, c);
      const reprise = projeterLaBete(mutee, undefined, cat());
      const etat = (x: Combatant) => ({ traits: x.traits, psy: x.psychTraits, armes: x.weapons.map((w) => w.label), armure: x.armour, mutations: x.mutations });
      expect(etat(reprise), m.id).toEqual(etat(c));
      const octrois = (m.passive ?? []).filter((op) => op.op === 'grantTrait' && !op.target).length + tablesDeCiblesDe(m).length;
      expect(reprise.traits!.filter((x) => x.src?.kind === 'mutation' && x.src.id === m.id), m.id).toHaveLength(octrois);
      expect(ecrireLeCorpsDeLaBete(mutee, reprise), m.id).toBe(mutee);
    }
    const nee = familier('pos-a', maitre.id);
    const c = projeterLaBete(nee, undefined, cat());
    attacherLaMutation(c, accordent[0], ciblesAuxDes(accordent[0], desDuTest, cat()), [], cat());
    const mutee = ecrireLeCorpsDeLaBete(nee, c);
    poser(mutee);
    chargerSurLeBanc(banc, sauverLeBanc(banc));
    expect(g().possessions[0]).toEqual(mutee);
    expect(porteur('pos-a').traits).toEqual(c.traits);
  });
});

describe('la fin de rencontre partage l’Exposition (LDB 19 l.27 ; ADE3 70 l.45)', () => {
  const finDuCombat = (bete: Bete) => {
    banc.setState({ party: [maitre] });
    g().lancerLaScene(testScene());
    banc.setState({ possessions: [bete] });
    g().lancerLeCombat('enc-mutants');
    g().fenetreValider('debutDuRound');
    banc.abandonner();
    const ennemis = g().battle!.combatants.filter((c) => c.camp === 'ennemis');
    ennemis[0].traits = [{ id: 'corruption', arg: 'mineure' }];
    openCombatEndCascade(banc.getState, banc.setState, { groupe: 'victoire', ennemis: 'defaite' });
    return (g().pendingCascade?.participants ?? []).filter((e) => e.kind === 'expositionALaCorruption')
      .flatMap((e) => e.participants?.map((r) => r.id) ?? [e.actorId]).sort();
  };

  it('la bête liée restée hors de la rencontre a sa rangée ; sans lien, elle n’en a pas', () => {
    const auLieu = { location: { kind: 'au-lieu', ref: { lieu: lieuDeTest('ubersreik') } } } as const;
    expect(finDuCombat(familier('pos-a', maitre.id, auLieu))).toEqual([maitre.id, 'pos-a'].sort());
    banc = ouvrirLeBanc();
    expect(finDuCombat(familier('pos-a', maitre.id, { ...auLieu, learnedTraits: [] }))).toEqual([maitre.id]);
  });
});
