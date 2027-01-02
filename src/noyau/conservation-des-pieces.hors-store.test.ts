/**
 * L'état d'une pièce de créature (MyEdO/game#738) : il court de sa récolte, module son prix, dit ce qu'on en prépare et
 * combien de temps la préparation se garde ; le geste qui la conserve. ZI 46 l.121-138, ZI 47 l.15-33
 */
import { describe, expect, it } from 'vitest';
import { bourseOf, withBourseMoney } from '../engine/bourse';
import { createHero } from '../engine/character';
import { MINUTES_PER_DAY } from '../engine/clock';
import { testsDeConservation, valeurDInstance } from '../engine/harvest';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { itemLabel } from '../engine/items/don';
import { fromBrass, toBrass } from '../engine/money';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { composantsDeLOuvrage, prisesDesComposants } from '../engine/activities';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { groupeDeScenario } from '../scenes/test-scenarios/_heros';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { Combatant, ItemInstance } from '../engine/types';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { depecer, outiller, piecesDe, pratiquer, tirerSansEffet, approcherLesOuvrages, issueDActivite, idDeLActivite } from './interlude.testkit';
import { avanceEtapeCascade, draineEtapes } from './cascade.testkit';
import { gestesDeLObjet } from './gestesDeLObjet';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { fixtureText } from '../i18n/fixtureText';
import { refusDeConsommer } from './verdictDeConsommation';
import { idDuTest, testAvec, testOuvert } from './testDeScene.testkit';
import { idDeLIncantation, jeterLIncantation } from './incantation.testkit';
import { incantationEnCours } from './etapeDIncantation';

const cat = catalogueDuProcessus();
function chasseur(...objets: string[]): Combatant {
  const h = withBourseMoney(createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'A', seed: 738 }), { gold: 5000, silver: 0, brass: 0 }, idsDeTest);
  const appris = (id: string, spec: string | undefined, characteristic: 'intelligence' | 'dexterite') => ({ id, ...(spec ? { spec } : {}), characteristic, advances: 129 - h.characteristics[characteristic] });
  return outiller({
    ...h, id: 'A', items: [...(h.items ?? []), ...objets.map((id) => itemFromTrappingById(id, idsDeTest)!)],
    skills: [...h.skills.filter((s) => !['metier', 'savoir', 'survie-en-exterieur'].includes(s.id)), appris('savoir', 'betes-sauvages', 'intelligence'), appris('survie-en-exterieur', undefined, 'intelligence'), appris('metier', 'alchimiste', 'dexterite')],
  });
}
const bancDe = (h: Combatant): Banc => ouvrirLeBanc({ graine: 738, desFixes: false, etat: { party: [h], gameTime: 1000 } });
const piece = (banc: Banc): ItemInstance => piecesDe(banc.getState, 'A')[0];
const passer = (banc: Banc, jours: number) => banc.setState((s) => ({ gameTime: s.gameTime + jours * MINUTES_PER_DAY }));

describe('le degré de conservation court avec l’horloge (ZI 46 l.119-130)', () => {
  /** L'état et le prix, en part du prix d'une pièce conservée, de `creature` après chaque âge de `jours`. */
  function suivre(creature: string, conservee: boolean, jours: readonly number[]) {
    const banc = bancDe(chasseur());
    depecer(banc, creature, 'A');
    if (conservee) banc.setState((s) => ({ party: s.party.map((h) => ({ ...h, items: h.items!.map((i) => (i.recolte ? { ...i, recolte: { ...i.recolte, conservee: true, etat: 'conserve' } } : i)) })) }) as never);
    const plein = toBrass(piece(banc).valeurDeMarche!);
    let age = 0;
    return jours.map((j) => { passer(banc, j - age); age = j; return [piece(banc).recolte!.etat, toBrass(valeurDInstance(piece(banc), cat)!) / plein]; });
  }
  it('non conservée : Fraîche, Faisandée à 2 jours, Pourrie à 5, sans valeur à 7', () => {
    expect(suivre('chimere', false, [0, 1.9, 2, 5, 7])).toEqual([['frais', 2], ['frais', 2], ['faisande', 0.5], ['pourri', 0.125], ['perdu', 0]]);
  });
  it('conservée : Faisandée à 6 jours, Pourrie à 9, sans valeur à 12', () => {
    expect(suivre('chimere', true, [0, 5.9, 6, 9, 12])).toEqual([['conserve', 1], ['conserve', 1], ['faisande', 0.5], ['pourri', 0.125], ['perdu', 0]]);
  });
  it('pourrie, une pièce Rare ne vaut plus rien (ZI 46 l.133)', () => {
    expect(suivre('griffon', false, [5])).toEqual([['pourri', 0]]);
  });
  it('son nom dit son état, et la sauvegarde garde sa date', () => {
    const banc = bancDe(chasseur());
    depecer(banc, 'griffon', 'A');
    passer(banc, 3);
    expect(itemLabel(piece(banc), cat)).toContain('Faisandé');
    const relu = ouvrirLeBanc({ desFixes: false });
    chargerSurLeBanc(relu, sauverLeBanc(banc));
    passer(relu, 2);
    expect(piece(relu).recolte!.etat).toBe('pourri');
  });
});

describe('conserver des pièces fraîches (ZI 46 l.126-128)', () => {
  const ALCOOL = 'spiritueux-pinte';
  /** Le dépeçage de `creature` avec dix pintes de spiritueux, le Test de conservation posé réussi ou raté, ou décliné. */
  function conserver(issue: 'reussi' | 'rate' | 'non') {
    const banc = bancDe(chasseur(...Array.from({ length: 20 }, () => ALCOOL)));
    const pintes = () => banc.getState().party[0].items!.filter((i) => i.trappingId === ALCOOL).reduce((n, i) => n + (i.qty ?? 1), 0);
    const avant = pintes();
    banc.setState({ screen: 'campaign', pendingVictory: { xp: 0, gold: { gold: 0, silver: 0, brass: 0 }, gear: [], defeated: [{ nom: fixtureText('griffon'), count: 1, creatureId: 'griffon', enVue: true }], harvested: [] } } as never);
    banc.actions.fenetreChoisir('victoire', 'depecer', 'griffon');
    banc.actions.jetLancer('cascade', idDuTest(banc.getState()));
    banc.setState((s) => ({ pendingCascade: testAvec(s, { roll: 1, success: verdictFixe(true), sl: drFixe(2) }) }));
    banc.actions.jetValider('cascade');
    avanceEtapeCascade(banc.getState, undefined, () => (issue === 'non' ? 'non' : 'oui'));
    if (issue !== 'non') {
      banc.actions.jetLancer('cascade', idDuTest(banc.getState()));
      banc.setState((s) => ({ pendingCascade: testAvec(s, { roll: issue === 'reussi' ? 1 : 99, success: verdictFixe(issue === 'reussi'), sl: drFixe(issue === 'reussi' ? 2 : -2) }) }));
      banc.actions.jetValider('cascade');
    }
    const lot = banc.getState().pendingLoot?.gear?.[0];
    if (lot) banc.actions.fenetreChoisir('butin', 'ligne', lot.uid, 'A');
    return { pris: avant - pintes(), piece: piecesDe(banc.getState, 'A')[0] };
  }
  it('réussi : une pinte de spiritueux par point d’Encombrement, et des pièces Conservées', () => {
    const { pris, piece: p } = conserver('reussi');
    expect([pris, p.qty, p.recolte]).toEqual([8, 8, { le: 1000, conservee: true, etat: 'conserve' }]);
  });
  it('raté : la chair est contaminée, il n’en reste rien', () => expect(conserver('rate')).toEqual({ pris: 8, piece: undefined }));
  it('décliné : des pièces fraîches, rien de consommé', () => {
    const { pris, piece: p } = conserver('non');
    expect([pris, p.recolte]).toEqual([0, { le: 1000, etat: 'frais' }]);
  });
  it('une créature venimeuse : Survie Complexe, ou Métier (Empoisonneur)', () => {
    const tests = (id: string) => testsDeConservation(entreeDe('creatures', id, cat)!, cat).map((x) => [x.skill?.id, x.difficulty]);
    expect([tests('griffon'), tests('vouivre')]).toEqual([[['survie-en-exterieur', 'intermediaire']], [['survie-en-exterieur', 'complexe'], ['metier', 'intermediaire']]]);
  });
});

describe('ce qu’on prépare d’une pièce, et combien de temps (ZI 47 l.16-34)', () => {
  const recoltee = (etat: NonNullable<ItemInstance['recolte']>['etat'], spec = 'arachnarok'): ItemInstance => ({ ...itemFromTrappingById('pieces-de-creature', idsDeTest)!, spec, qty: 4, recolte: { le: 0, etat } });
  const sert = (ouvrage: string, etat: Parameters<typeof recoltee>[0], spec: string) =>
    'prises' in prisesDesComposants({ id: 'A', items: [recoltee(etat, spec)] }, composantsDeLOuvrage(entreeDe('trappings', ouvrage, cat)!, [], cat), cat);
  it('une pièce pourrie ne fait plus de potion, mais encore une lame ; perdue, plus rien', () => {
    expect([sert('boursoufleur', 'faisande', 'arachnarok'), sert('boursoufleur', 'pourri', 'arachnarok'), sert('surin-de-l-aigle', 'pourri', 'grand-aigle'), sert('surin-de-l-aigle', 'perdu', 'grand-aigle')])
      .toEqual([true, false, true, false]);
  });

  type Etat = NonNullable<ItemInstance['preparee']>['etat'];
  /** Le motif du refus de prendre un Boursoufleur préparé d'un composant `etat` il y a `jours`, sous `forme`. */
  function motif(forme: 'potion' | 'onguent' | 'cru', etat: Etat | undefined, jours: number) {
    const flacon: ItemInstance = { ...itemFromTrappingById('boursoufleur', idsDeTest)!, uid: 'flacon', ...(etat ? { preparee: { le: 0, etat } } : {}) };
    const h = { ...chasseur(), items: [flacon] };
    const banc = ouvrirLeBanc({ desFixes: false, etat: { party: [h], gameTime: jours * MINUTES_PER_DAY } });
    return refusDeConsommer(banc.getState(), banc.getState().party[0], flacon, { kind: 'effet', effet: { type: 'ops', ops: [{ op: 'wounds', amount: 1 }] } }, forme)?.motif === 'preparationPerimee';
  }
  it.each<[string, Parameters<typeof motif>[0], Etat, number]>([
    ['une potion fraîche, un an', 'potion', 'frais', 400], ['conservée, six mois', 'potion', 'conserve', 200], ['faisandée, un mois', 'potion', 'faisande', 33],
    ['un onguent frais, un mois', 'onguent', 'frais', 33], ['conservé, un mois', 'onguent', 'conserve', 33], ['faisandé, une semaine', 'onguent', 'faisande', 8],
    ['une préparation crue, deux jours', 'cru', 'frais', 2],
  ])('%s', (_cas, forme, etat, jours) => {
    expect([motif(forme, etat, jours - 0.5), motif(forme, etat, jours)]).toEqual([false, true]);
  });
  it('une préparation crue exige un composant frais, et ne s’achète pas ; la potion achetée se prend', () => {
    expect([motif('cru', 'conserve', 0), motif('cru', undefined, 0), motif('potion', undefined, 9999)]).toEqual([true, true, false]);
  });

  it('la préparation née de l’Artisanat porte sa date et l’état de son composant', () => {
    const banc = bancDe(chasseur());
    depecer(banc, 'arachnarok', 'A');
    banc.setState({ screen: 'interlude' });
    banc.actions.ouvrirLInterlude(3);
    tirerSansEffet(banc.getState);
    const etat = piece(banc).recolte!.etat;
    pratiquer(banc.getState, 'A', 'craft', { ouvrage: 'boursoufleur' });
    approcherLesOuvrages(banc);
    pratiquer(banc.getState, 'A', 'craft');
    banc.actions.jetLancer('cascade', idDeLActivite(banc.getState()));
    banc.setState((s) => issueDActivite(s, { roll: 1, success: verdictFixe(true), sl: drFixe(2) }));
    banc.actions.jetValider('cascade');
    expect(banc.getState().party[0].items!.find((i) => i.trappingId === 'boursoufleur')?.preparee).toEqual({ le: banc.getState().gameTime, etat });
    expect(toBrass(bourseOf(banc.getState().party[0]))).toBeLessThan(5000 * 240);
  });
});

/** Un lot de `qty` pièces de `creature` dans l'état `etat`, récolté à la minute `le`, à `sous` l'unité. */
const lot = (uid: string, creature: string, qty: number, sous: number, etat: NonNullable<ItemInstance['recolte']>['etat'], le = 1000): ItemInstance =>
  ({ ...itemFromTrappingById('pieces-de-creature', idsDeTest)!, uid, spec: creature, qty, valeurDeMarche: fromBrass(qty * sous), recolte: { le, etat } });

describe('une pièce fraîche se prend telle quelle (ZI 47 l.28-31)', () => {
  const porter = (piece: ItemInstance, catalogue?: Catalogue) => ouvrirLeBanc({ desFixes: false, etat: { party: [{ ...chasseur(), items: [piece] }], gameTime: 1000 }, ...(catalogue ? { catalogue } : {}) });
  const offre = (piece: ItemInstance, catalogue?: Catalogue) => gestesDeLObjet(porter(piece, catalogue).getState(), 'A', piece.uid)!.utiliser;
  it('s’offre fraîche, sous l’objet qu’on en fait, et sous aucun autre état', () => {
    expect((['frais', 'conserve', 'faisande', 'pourri', 'perdu'] as const).map((etat) => offre(lot('p', 'arachnarok', 3, 10, etat))?.refus)).toEqual([null, undefined, undefined, undefined, undefined]);
    expect(offre(lot('p', 'griffon', 3, 10, 'frais'))).toBeNull();
  });
  it('se prend sans Compétence, pour les unités du composant, sous l’objet et la forme dont elle tient lieu', () => {
    const banc = porter(lot('p', 'arachnarok', 3, 10, 'frais'));
    banc.actions.utiliserLObjet('p');
    expect(banc.getState().party[0].items!.map((i) => [i.qty, toBrass(i.valeurDeMarche!)])).toEqual([[2, 20]]);
    expect(testOuvert(banc.getState())).toMatchObject({ actorId: 'A', difficulty: 'difficile' });
    expect(JSON.stringify(testOuvert(banc.getState()))).toContain('"id":"boursoufleur","preparation":"cru"');
  });
  it('utile à deux objets, elle offre l’un et l’autre, chacun aux unités de sa fiche', () => {
    const { id: _id, ...fiche } = entreeDe('trappings', 'boursoufleur', cat)!;
    const objet = (id: string, label: string, unites: number) => ({ ...fiche, id, label, fabrication: { composant: { creatures: ['griffon'], unites } } });
    const catalogue = catalogueAvec({ 'trappings.json': [objet('plume-de-fixture', 'Plume', 2), objet('poudre-de-fixture', 'Poudre', 1)] } as never, catalogueDuProcessus().composition); // ids de fixture hors de l'index des ids
    const banc = porter(lot('p', 'griffon', 1, 10, 'frais'), catalogue);
    const u = gestesDeLObjet(banc.getState(), 'A', 'p')!.utiliser!;
    expect('choix' in u && u.choix.map((c) => [c.cible, c.libelle, c.refus?.motif])).toEqual([['plume-de-fixture', 'Plume', 'composantManquant'], ['poudre-de-fixture', 'Poudre', undefined]]);
    banc.actions.utiliserLObjet('p', 'poudre-de-fixture');
    expect(banc.getState().party[0].items).toEqual([]);
    expect(JSON.stringify(testOuvert(banc.getState()))).toContain('"id":"poudre-de-fixture","preparation":"cru"');
  });
  it('un objet de fixture fait de griffon la donne aussi, aux unités de sa fiche', () => {
    const fiche = entreeDe('trappings', 'boursoufleur', cat) as object;
    const catalogue = catalogueAvec({ 'trappings.json': [{ ...fiche, id: 'plume-de-fixture', label: 'Plume', fabrication: { composant: { creatures: ['griffon'], unites: 2 } } }] } as never, catalogueDuProcessus().composition); // id de fixture hors de l'index des ids
    expect(offre(lot('p', 'griffon', 2, 10, 'frais'), catalogue)?.refus).toBeNull();
    expect(offre(lot('p', 'griffon', 1, 10, 'frais'), catalogue)?.refus?.motif).toBe('composantManquant');
  });
});

describe('le sort Conservation (ZI 46 l.140 ; LDB 47 l.89-97)', () => {
  /** Les lots de la cible après `lancers` incantations réussies : [uid d'origine ou neuf, unités, maintenue]. */
  function lancer(items: ItemInstance[], lancers = 1) {
    const [mage] = groupeDeScenario(idsDeTest, ['sorcier']);
    mage.spells = [...(mage.spells ?? []), 'conservation'];
    const banc = ouvrirLeBanc({ graine: 7, etat: { party: [{ ...mage, items: [...(mage.items ?? []), ...items] }], gameTime: 1000 } });
    for (let n = 0; n < lancers; n++) {
      banc.actions.incanterLeSort(mage.id, 'conservation', mage.id);
      jeterLIncantation(banc.getState());
      if (!incantationEnCours(banc.getState())!.result!.cast) {
        banc.setState((s) => ({ party: s.party.map((h) => ({ ...h, resilience: (h.resilience ?? 0) + 1 })) }));
        banc.actions.jetForcerLaReussite('cascade', idDeLIncantation(banc.getState()));
      }
      banc.actions.jetValider('cascade');
      draineEtapes(banc.getState);
    }
    return banc;
  }
  const pieces = (banc: Banc) => banc.getState().party[0].items!.filter((i) => i.recolte).map((i) => [i.spec, i.qty, i.recolte!.etat, i.recolte!.maintenue === true, toBrass(i.valeurDeMarche!)]);
  it('garde deux points des pièces intactes les plus précieuses, sans limite de temps, et laisse le reste pourrir', () => {
    const banc = lancer([lot('a', 'griffon', 3, 10, 'frais'), lot('b', 'chimere', 1, 50, 'frais'), lot('c', 'arachnarok', 1, 900, 'faisande', 1000 - 3 * MINUTES_PER_DAY)]);
    expect(pieces(banc)).toEqual([['griffon', 2, 'frais', false, 20], ['griffon', 1, 'conserve', true, 10], ['chimere', 1, 'conserve', true, 50], ['arachnarok', 1, 'faisande', false, 900]]);
    passer(banc, 400);
    expect(pieces(banc).map(([, , etat]) => etat)).toEqual(['perdu', 'conserve', 'conserve', 'perdu']);
  });
  it('relancé, il n’en garde pas davantage', () => {
    expect(pieces(lancer([lot('a', 'griffon', 5, 10, 'frais')], 2)).filter((p) => p[3])).toEqual([['griffon', 2, 'conserve', true, 20]]);
  });
  it('il préserve toujours les vivres', () => {
    expect(JSON.stringify(entreeDe('spells', 'conservation', cat)!.effects)).toContain('"op":"poserLEtatDeLObjet","etat":{"id":"conserve"},"count":1');
  });
});
