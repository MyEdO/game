import { describe, expect, it } from 'vitest';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { findEffectTableById } from '../data/schemas/catalogue/effectTables';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { gameOpSchema } from '../data/schemas/grammaire/mecanique/declarationsRecursives';
import type { Id } from '../data/schemas/grammaire/ref';
import { bourseOf, withBourseMoney } from '../engine/bourse';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { issueDeMarge } from '../engine/issueDeTest';
import { fromBrass, toBrass } from '../engine/money';
import { demandesDeDes } from '../engine/faitsDOp';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { ENTREES_DU_BANC, ouvrirLeBanc } from './banc.testkit';
import { initialNet } from './etat';
import { ficheDuPorteur } from './ficheDuPorteur';
import { creerPartie } from './partie';
import { tableStepDef } from './tableDEtape';
import { avanceEtapeCascade, draineEtapes, type PoseDe, poseSansEffet } from './cascade.testkit';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { etatInitialDuJeu } from './etatInitial';

const TALENT = 'destinee-5e';
const TABLE = 'tableau-des-destinees-5e';
const PRECEDENTE = { nature: 'convenue', texte: 'La cloche sonnera pour toi.' } as const;
const NOUVELLE = 'destinee-5e-98';

const poserLeDe: PoseDe = (e) => e.kind === 'evenementDInterlude' ? 52 : poseSansEffet(e);

function bancDeLaPredictrice(brass: number, avecDestinee = false) {
  const combattant = combattantDeTest({
    id: 'h', label: 'Héros de test', camp: 'groupe', progression: '5e',
    ...(avecDestinee ? { talents: [{ talentId: TALENT, times: 1 }], destinee: PRECEDENTE } : {}),
  });
  const h = withBourseMoney(combattant, fromBrass(brass), idsDeTest);
  const banc = ouvrirLeBanc({ graine: 7, desFixes: true, etat: { party: [h] } });
  const courant = () => {
    const cascade = banc.getState().pendingCascade;
    return cascade?.participants[cascade.cursor];
  };
  banc.actions.ouvrirLInterlude(1);
  for (let i = 0; i < 6 && courant() && courant()?.kind !== 'choixDeFlux'; i++) {
    avanceEtapeCascade(banc.getState, poserLeDe);
  }
  return { banc, courant, hero: () => banc.getState().party[0], bourse: () => toBrass(bourseOf(banc.getState().party[0])) };
}

describe('Destinée (CRB 021 l.203)', () => {
  it('le propriétaire propose, le monde refuse ou approuve et le texte reste stable jusqu’à sa décision', () => {
    const heros = combattantDeTest({ id: 'h', camp: 'groupe', progression: '5e', talents: [{ talentId: TALENT, times: 1 }] });
    const partie = creerPartie({
      ...etatInitialDuJeu(),
      party: [heros],
      net: { ...initialNet(), mode: 'hote', ownership: { h: 1 }, gmSeat: 2, seatNames: { 0: 'Hôte', 1: 'Joueur', 2: 'Monde' } },
    }, ENTREES_DU_BANC);
    try {
      const proposer = (destinee: string, siege: number) => partie.envoyer({ type: 'ecrireLHistorique', args: ['h', { destinee }], siege });
      const decider = (texte: string, accord: boolean, siege: number) => partie.envoyer({ type: 'fixerLaDestinee', args: ['h', texte, accord], siege });
      const prediction = () => partie.etat().party[0].destinee;

      expect(proposer('La cloche sonnera.', 2).issue).toBe('refusee');
      expect(prediction()).toBeUndefined();
      proposer('   ', 1);
      expect(prediction()).toBeUndefined();
      proposer('  La cloche sonnera.  ', 1);
      expect(prediction()).toEqual({ nature: 'proposee', texte: 'La cloche sonnera.' });
      proposer('Le fleuve débordera.', 1);
      expect(prediction()).toEqual({ nature: 'proposee', texte: 'La cloche sonnera.' });
      expect(decider('La cloche sonnera.', true, 1).issue).toBe('refusee');
      expect(prediction()?.nature).toBe('proposee');
      const ancienAccord = ficheDuPorteur(partie.etat(), 'h')?.destinee?.decision?.accepter.geste;
      expect(ancienAccord?.args).toEqual(['h', 'La cloche sonnera.', true]);

      decider('La cloche sonnera.', false, 2);
      expect(prediction()).toBeUndefined();
      proposer('Le fleuve débordera.', 1);
      const texteAttendu = ancienAccord?.args[1];
      if (typeof texteAttendu !== 'string') throw new Error('Un accord doit porter le texte de la prédiction affichée.');
      expect(decider(texteAttendu, true, 2).refus).toEqual({ motif: 'jetFerme', fermeture: 'choixAReprendre' });
      expect(prediction()).toEqual({ nature: 'proposee', texte: 'Le fleuve débordera.' });
      decider('  Le fleuve de\u0301bordera. ', true, 2);
      expect(prediction()).toEqual({ nature: 'convenue', texte: 'Le fleuve débordera.' });
      proposer('La cloche sonnera.', 1);
      expect(prediction()).toEqual({ nature: 'convenue', texte: 'Le fleuve débordera.' });
    } finally {
      partie.fermer();
    }
  });

  it('en solo, la proposition et son accord traversent séparément la sauvegarde', () => {
    const h = combattantDeTest({ id: 'h', camp: 'groupe', progression: '5e', talents: [{ talentId: TALENT, times: 1 }] });
    const banc = ouvrirLeBanc({ etat: { party: [h] } });
    banc.actions.ecrireLHistorique('h', { destinee: PRECEDENTE.texte });
    chargerSurLeBanc(banc, sauverLeBanc(banc));
    expect(banc.getState().party[0].destinee).toEqual({ ...PRECEDENTE, nature: 'proposee' });
    banc.actions.fixerLaDestinee('h', PRECEDENTE.texte, true);
    chargerSurLeBanc(banc, sauverLeBanc(banc));
    expect(banc.getState().party[0].destinee).toEqual(PRECEDENTE);
  });
});

describe('tirer sa prédiction (LDB 10 l.313 ; CRB 021 l.203)', () => {
  it.each([
    [undefined, 'destinee', 'tableau-des-destinees'],
    ['5e', TALENT, TABLE],
  ] as const)('un héros au cœur %s tire à la table de son Talent, la garde sur sa fiche et ne retire pas', (progression, talentId, tableId) => {
    const h = combattantDeTest({ id: 'h', camp: 'groupe', progression, talents: [{ talentId, times: 1 }] });
    const banc = ouvrirLeBanc({ etat: { party: [h] } });
    const tirer = () => ficheDuPorteur(banc.getState(), 'h')?.destinee?.tirer;
    expect(tirer()).toEqual({ geste: { verbe: 'tirerLaDestinee', args: ['h'] }, refus: null });
    banc.actions.tirerLaDestinee('h');
    const etapes = draineEtapes(banc.getState, 5, () => 7);
    expect(etapes.map((e) => e.table?.tableId)).toEqual([tableId]);
    const rangee = findEffectTableById(tableId, catalogueDuProcessus()).entries.find((r) => r.min <= 7 && 7 <= r.max)!;
    expect(banc.getState().party[0].destinee).toEqual({ nature: 'table', rangee: rangee.id });
    expect(ficheDuPorteur(banc.getState(), 'h')?.destinee?.prediction?.texte).toBe(rangee.desc);
    expect(tirer()).toBeNull();
    banc.actions.tirerLaDestinee('h');
    expect([banc.getState().refus?.raison, banc.getState().pendingCascade]).toEqual([{ motif: 'destineeFixee' }, null]);
  });

  it('un second tirage demandé avant que le premier ne tombe est refusé ; la Destinée tirée va au roster de l’hôte', () => {
    const persistes: unknown[] = [];
    const h = combattantDeTest({ id: 'h', camp: 'groupe', talents: [{ talentId: 'destinee', times: 1 }] });
    const banc = ouvrirLeBanc({ etat: { party: [h] }, persisterLeHeros: ({ id, destinee }) => persistes.push([id, destinee]) });
    banc.actions.tirerLaDestinee('h');
    expect(ficheDuPorteur(banc.getState(), 'h')?.destinee?.tirer?.refus).toEqual({ motif: 'mainTenue' });
    banc.actions.tirerLaDestinee('h');
    expect(banc.getState().refus?.raison).toEqual({ motif: 'mainTenue' });
    expect(draineEtapes(banc.getState, 5, () => 7)).toHaveLength(1);
    expect(persistes).toEqual([['h', banc.getState().party[0].destinee]]);
  });

  it('la Destinée convenue est déjà la sienne ; sans le Talent, rien ne se tire', () => {
    const nomme = combattantDeTest({ id: 'h', camp: 'groupe', talents: [{ talentId: 'destinee', times: 1 }], destinee: PRECEDENTE });
    const sans = combattantDeTest({ id: 's', camp: 'groupe' });
    const banc = ouvrirLeBanc({ etat: { party: [nomme, sans] } });
    expect(ficheDuPorteur(banc.getState(), 'h')?.destinee).toMatchObject({ prediction: PRECEDENTE, tirer: null, proposer: null });
    expect(ficheDuPorteur(banc.getState(), 's')?.destinee).toBeUndefined();
    banc.actions.tirerLaDestinee('s');
    expect(banc.getState().refus?.raison).toEqual({ motif: 'inapteALaDestinee' });
  });
});

describe('Soothsayer (CRB 047 l.53)', () => {
  it('un héros qui refuse garde sa bourse et son talent inchangés', () => {
    const { banc, courant, hero, bourse } = bancDeLaPredictrice(12);
    expect(courant()?.kind).toBe('choixDeFlux');
    const etapes = draineEtapes(banc.getState, 20, poserLeDe, () => 'non');
    expect(etapes.some((e) => e.kind === 'operationsDe')).toBe(false);
    expect(bourse()).toBe(12);
    expect(hero().talents).toEqual([]);
    expect(hero().destinee).toBeUndefined();
  });

  it('la bourse personnelle insuffisante ne donne ni choix ni talent', () => {
    const { banc, hero, bourse } = bancDeLaPredictrice(11);
    const etapes = draineEtapes(banc.getState, 20, poserLeDe);
    expect(etapes.some((e) => e.kind === 'operationsDe' || e.kind === 'choixDeFlux')).toBe(false);
    expect(bourse()).toBe(11);
    expect(hero().talents).toEqual([]);
  });

  it('une pistole achète le talent 5e à un héros sans ce talent, sans jet de table', () => {
    const { banc, courant, hero, bourse } = bancDeLaPredictrice(12);
    expect(courant()?.kind).toBe('choixDeFlux');
    const etapes = draineEtapes(banc.getState, 20, poserLeDe, () => 'oui');
    expect(etapes.some((e) => e.kind === 'operationsDe')).toBe(false);
    expect(bourse()).toBe(0);
    expect(hero().talents?.map((t) => t.talentId)).toEqual([TALENT]);
    expect(hero().destinee).toBeUndefined();
  });

  it('la rangée posée à la fenêtre remplace la précédente et traverse la sauvegarde', () => {
    const { banc, courant, hero, bourse } = bancDeLaPredictrice(24, true);
    expect(courant()?.kind).toBe('choixDeFlux');
    avanceEtapeCascade(banc.getState, poserLeDe, () => 'oui');
    const etape = courant();
    expect(etape).toMatchObject({ kind: 'operationsDe', actorId: 'h', table: { tableId: TABLE } });
    expect(hero().destinee).toEqual(PRECEDENTE);

    banc.actions.jetImposerLeResultat('cascadeTirage', 100, etape!.id);
    expect(courant()).toMatchObject({
      table: { result: { id: NOUVELLE, roll: 100, lines: [] } },
      stake: { key: { entryCategory: 'effectTableRows', entryId: NOUVELLE } },
    });
    expect(hero().destinee).toEqual(PRECEDENTE);
    banc.actions.jetValider('cascade');
    draineEtapes(banc.getState, 20, poserLeDe);
    expect(bourse()).toBe(12);
    expect(hero().talents?.map((t) => t.talentId)).toEqual([TALENT]);
    expect(hero().destinee).toEqual({ nature: 'table', rangee: NOUVELLE });
    expect(banc.getState().journal).toContainEqual(expect.objectContaining({
      sorte: 'donnee', cible: { category: 'effectTableRows', id: NOUVELLE }, detail: { nature: 'destinee', nom: 'Héros de test' },
    }));

    chargerSurLeBanc(banc, sauverLeBanc(banc));
    expect(hero().destinee).toEqual({ nature: 'table', rangee: NOUVELLE });
  });
});

describe('La porte d’une table d’effets à rangées identifiées', () => {
  it('autorise la mémorisation sur une référence à rangées identifiées et enjeu', () => {
    const id = 'fx-table-identifiee' as Id<'table'>;
    const idSansIdentite = 'fx-table-anonyme' as Id<'table'>;
    const idSansEnjeu = 'fx-table-sans-enjeu' as Id<'table'>;
    const rang = { min: 1, max: 6, label: 'Issue unique', ops: [] };
    const table = {
      type: 'tables' as const, kind: 'tiree' as const, id, label: 'Table nommée',
      stake: { key: { dataset: 'combat', kind: 'interlude-evenement' } } as const,
      die: { n: 1, sides: 6 }, entries: [{ ...rang, id: 'fx-table-identifiee-unique' }],
    };
    const catalogue = catalogueAvec({ 'tables.json': [
      table,
      { ...table, id: idSansIdentite, entries: [rang] },
      { ...table, id: idSansEnjeu, stake: undefined },
    ] });
    const lire = (donnee: unknown) => parserSousCatalogue(gameOpSchema, donnee, catalogue);
    const memoriser = (idDeTable: Id<'table'>) => ({ op: 'rollTable', table: { id: idDeTable }, memoriser: 'destinee' });
    expect(lire(memoriser(id)).success).toBe(true);
    expect(lire(memoriser(idSansIdentite)).success).toBe(false);
    expect(lire(memoriser(idSansEnjeu)).success).toBe(false);
    expect(lire({ op: 'rollTable', die: { n: 1, sides: 6 }, entries: [{ min: 1, max: 6, ops: [] }], memoriser: 'destinee' }).success).toBe(false);
  });

  it('reprend le dé, l’enjeu et le résultat nommés par un autre document', () => {
    const id = 'fx-table-d-issues' as Id<'table', 'tiree'>;
    const enjeu = { key: { dataset: 'combat', kind: 'interlude-evenement' } } as const;
    const catalogue = catalogueAvec({ 'tables.json': [{
      type: 'tables', kind: 'tiree', id, label: 'Table de test', stake: enjeu, die: { n: 1, sides: 6 },
      entries: [{ id: 'fx-table-d-issues-unique', min: 1, max: 6, label: 'Issue unique', ops: [] }],
    }] });
    const op: GameOp = { op: 'rollTable', table: { id }, mod: 1, drAjoute: 'negatif', extraRollsPerStep: 1 };
    const ctx = { idNeuf: idsDeTest, auteurId: null, catalogue, issue: issueDeMarge(-2), overcastDurationSteps: 3, chosenTableRolls: 1 };
    const demandes = demandesDeDes([op], combattantDeTest(), ctx);
    expect(demandes.map((d) => d.table)).toEqual(Array.from({ length: 2 }, () => ({ tableId: id, mod: 3, enjeu })));
    expect(new Set(demandes.map((d) => d.cle)).size).toBe(2);
    const banc = ouvrirLeBanc({ catalogue });
    expect(tableStepDef(id, banc.getState().catalogue)).toMatchObject({
      die: { n: 1, sides: 6 },
      rows: [{ id: 'fx-table-d-issues-unique' }],
      entryCategory: 'effectTableRows',
    });
  });
});
