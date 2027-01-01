/**
 * L'armure prise à autrui va, gêne ou ne va pas (#7468) : son essayage au premier port, sa table par matière, ses
 * mesures d'un porteur à l'autre. ADE3 22 l.11-33 ; ADE II 12 l.108
 */
import { describe, expect, it } from 'vitest';
import { catalogueDuBanc, catalogueDuJeu5e, ouvrirLeBanc } from './banc.testkit';
import { avanceEtapeCascade, draineCascade } from './cascade.testkit';
import { rollTableStep, tableStepDef } from './tableDEtape';
import { runFlow } from './effets/effets';
import { checkBattleOver } from './combat/finDeCombat';
import { gestesDeLObjet } from './gestesDeLObjet';
import { reserveDuHeros } from './compagnies';
import { battle as batailleDeTest } from './pionsEtages.testkit';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { withBourseMoney } from '../engine/bourse';
import { createHero } from '../engine/character';
import { zonesDeLaFiche } from '../hote/fiche';
import { t } from '../i18n';
import type { Effect } from '../data/schemas/defs-scenes/effets';
import { dataLabel } from '../data/schemas/dataLabel';
import { nomDe } from '../engine/nom';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { armuresSousLesRegles, recomputeLoadout } from '../engine/items/armesDuPorteur';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { tableDEssayage, totalEncumbrance } from '../engine/items/charge';
import type { Possession } from '../engine/possession';
import type { Combatant, ItemInstance } from '../engine/types';
import { garanti } from '../lib/garanti';
import { validerLeLotDeDes } from './cargaison.testkit';
import { emptyScene } from './monde/sceneNeuve';

const CAT = catalogueDuBanc();
const ADE3 = catalogueDuBanc({ 'armures-ade3': true });
const RAPIDES = catalogueDuBanc({ 'armure-regles-rapides': true });
const ETEINTE = catalogueDuBanc({ 'armure-recuperee': false });

type DonDObjet = Extract<Effect, { type: 'giveTrapping' }>;

const objet = (id: string, plus: Partial<ItemInstance> = {}, cat = CAT): ItemInstance =>
  ({ ...garanti(itemFromTrappingById(id, idsDeTest, undefined, undefined, cat), id, 'objet de test'), uid: id, ...plus });

/** Un banc aux héros `a`, `b` et `c`, `items` chez `a`, la mule de `a` à ses côtés. */
function groupe(items: ItemInstance[] = [], { catalogue = CAT, b = {} as Partial<Combatant> } = {}) {
  const banc = ouvrirLeBanc({ graine: 7, desFixes: true, catalogue });
  const heros = (id: string, porte: ItemInstance[] = [], plus: Partial<Combatant> = {}) => {
    const h = combattantDeTest({ id, camp: 'groupe', items: porte, ...plus });
    recomputeLoadout(h, catalogue);
    return h;
  };
  const scene = emptyScene('place', 4, 4);
  scene.entities.push({ id: 'armurier', kind: 'personnage', creature: { id: 'humain' }, pos: { x: 2, y: 1 }, merchant: { merchantArchetype: { id: 'armurier' }, settlement: 'ville' } });
  const mule = { uid: 'mule', ownerId: 'a', nature: 'bete', ref: { id: 'mule' }, location: { kind: 'avec-son-proprietaire' }, items: [] } as unknown as Possession;
  banc.setState({ party: [heros('a', items), heros('b', [], b), heros('c')], possessions: [mule], scene, partyPos: { x: 1, y: 1 } });
  const { getState: s } = banc;
  const chez = (id: string, uid: string) => (s().party.find((h) => h.id === id)?.items ?? s().possessions.find((p) => p.uid === id)?.items ?? []).find((i) => i.uid === uid);
  return {
    banc, s, chez,
    /** Le héros qui a l'objet le porte, l'essayage ouvert joué au dé `n` ; les genres d'étape joués. */
    porter: (uid: string, n?: number) => { s().equiperLObjet(uid, true); return draineCascade(s, 9, () => n); },
    enc: (id: string) => totalEncumbrance(s().party.find((h) => h.id === id)!, s().catalogue),
    refus: () => s().refus?.raison,
  };
}

/** `a` reçoit le butin d'un vaincu de Taille `size` qui portait `piece`. */
function duVaincu(piece: ItemInstance, { size = undefined as Combatant['size'], catalogue = CAT } = {}) {
  const g = groupe([], { catalogue });
  const vaincu = combattantDeTest({ id: 'vaincu', camp: 'ennemis', items: [{ ...piece, equipped: true }], dead: true, ...(size ? { size } : {}) });
  g.banc.setState({ battle: { ...batailleDeTest([...g.s().party, vaincu]), order: [...g.s().party.map((h) => h.id), 'vaincu'], turn: 0, log: [], butinDesVaincus: true } });
  expect(checkBattleOver(g.s, g.banc.setState)).toBe(true);
  g.s().fenetreFermer('victoire');
  return g;
}

describe('la table d’essayage, par matière (ADE3 22 l.13-19)', () => {
  const TABLE: Record<string, Record<'bien' | 'mal' | 'non', [number, number]>> = {
    'veste-de-cuir': { bien: [1, 6], mal: [7, 8], non: [9, 10] },
    'plastron-de-cuir': { bien: [1, 6], mal: [7, 8], non: [9, 10] },
    doublure: { bien: [1, 6], mal: [7, 8], non: [9, 10] },
    'veste-de-brigandine': { bien: [1, 4], mal: [5, 8], non: [9, 10] },
    'cotte-de-mailles': { bien: [1, 4], mal: [5, 8], non: [9, 10] },
    plastron: { bien: [1, 2], mal: [3, 6], non: [7, 10] },
  };
  it.each(Object.entries(TABLE))('%s', (id, rangees) => {
    ouvrirLeBanc({ catalogue: ADE3 });
    const tableId = garanti(tableDEssayage(objet(id, {}, ADE3), ADE3), id, 'table d’essayage');
    expect(tableStepDef(tableId, ADE3)!.rows.map((r) => [r.id, [r.min, r.max]])).toEqual(Object.entries(rangees));
    const tire = Array.from({ length: 10 }, (_, i) => rollTableStep({ tableId }, { int: () => i + 1 } as never).id);
    expect(tire).toEqual(Object.entries(rangees).flatMap(([issue, [min, max]]) => Array.from({ length: max - min + 1 }, () => issue)));
  });

  it('ni la barde, ni l’Armure du Chaos, ni ce qui n’est pas une armure ne s’essaient', () => {
    expect([objet('barde'), objet('plastron', { subType: 'armure-du-chaos' }), objet('dague'), objet('sac-a-dos')].map((i) => tableDEssayage(i, CAT))).toEqual([undefined, undefined, undefined, undefined]);
  });
});

describe('l’armure d’un vaincu (ADE3 22 l.11-31)', () => {
  it('ne se porte pas d’office : la porter ouvre l’essayage du héros, qui se dit et se porte', () => {
    const g = duVaincu(objet('cotte-de-mailles'));
    expect(g.chez('a', 'cotte-de-mailles')).toMatchObject({ equipped: false, mesures: { pour: { id: 'vaincu', taille: 'moyenne' }, essais: {} } });
    g.s().equiperLObjet('cotte-de-mailles', true);
    expect(g.chez('a', 'cotte-de-mailles')!.equipped, 'rien avant le dé').toBe(false);
    expect(g.s().pendingCascade!.participants).toMatchObject([{ kind: 'essayageDArmure', actorId: 'a', table: { tableId: 'essayage-mailles' } }]);
    avanceEtapeCascade(g.s, () => 4);
    expect(g.s().pendingCascade).toBeNull();
    expect(g.chez('a', 'cotte-de-mailles')).toMatchObject({ equipped: true, mesures: { essais: { a: 'bien' } } });
    expect(g.enc('a')).toBe(2);
    expect(g.s().journal.flatMap((e) => (e.sorte === 'fait' && e.fait.genre === 'objet' ? [e.fait.issue] : []))).toEqual(['bien']);
  });

  it('mal ajustée, elle se porte et pèse tout son Encombrement ; ôtée puis remise, aucun second tirage', () => {
    const g = duVaincu(objet('cotte-de-mailles'));
    expect(g.porter('cotte-de-mailles', 5)).toEqual(['essayageDArmure']);
    expect([g.chez('a', 'cotte-de-mailles')!.equipped, g.enc('a')]).toEqual([true, 3]);
    g.s().equiperLObjet('cotte-de-mailles', false);
    expect(g.porter('cotte-de-mailles')).toEqual([]);
    expect([g.chez('a', 'cotte-de-mailles')!.equipped, g.enc('a')]).toEqual([true, 3]);
  });

  it('demandé deux fois avant le dé, l’essayage ne vaut qu’une fois', () => {
    const g = duVaincu(objet('cotte-de-mailles'));
    g.s().equiperLObjet('cotte-de-mailles', true);
    g.s().equiperLObjet('cotte-de-mailles', true);
    let n = 0;
    draineCascade(g.s, 9, () => [5, 1][n++]);
    expect(g.chez('a', 'cotte-de-mailles')!.mesures!.essais).toEqual({ a: 'mal' });
  });

  it('un héros en réserve l’essaie aussi', () => {
    const g = duVaincu(objet('cotte-de-mailles'));
    const [a, ...autres] = g.s().party;
    g.banc.setState((s) => ({ party: autres, compagnies: s.compagnies.map((c) => (c.id === s.compagnieDuGroupe ? { ...c, reserve: [{ heros: a, lieu: null }] } : c)) }));
    g.s().equiperLObjet('cotte-de-mailles', true);
    draineCascade(g.s, 9, () => 5);
    expect(reserveDuHeros(g.s(), 'a')!.membre.heros.items!.find((i) => i.uid === 'cotte-de-mailles')).toMatchObject({ equipped: true, mesures: { essais: { a: 'mal' } } });
  });

  it('qui ne va pas se refuse, à l’offre comme au geste, sans second tirage', () => {
    const g = duVaincu(objet('cotte-de-mailles'));
    g.porter('cotte-de-mailles', 9);
    const refus = { motif: 'armureNeVaPas', qui: nomDe(g.s().party[0]), objet: dataLabel(objet('cotte-de-mailles').label) };
    expect(g.chez('a', 'cotte-de-mailles')).toMatchObject({ equipped: false, mesures: { essais: { a: 'non' } } });
    expect(gestesDeLObjet(g.s(), 'a', 'cotte-de-mailles')!.porter!.refus).toEqual(refus);
    expect(g.porter('cotte-de-mailles')).toEqual([]);
    expect([g.refus(), g.chez('a', 'cotte-de-mailles')!.equipped]).toEqual([refus, false]);
  });

  it('chaque héros l’essaie pour lui ; revenue au premier, son essai vaut toujours', () => {
    const g = duVaincu(objet('cotte-de-mailles'));
    g.porter('cotte-de-mailles', 9);
    g.s().transmettreLObjet('cotte-de-mailles', 'b');
    expect(g.porter('cotte-de-mailles', 1)).toEqual(['essayageDArmure']);
    expect(g.chez('b', 'cotte-de-mailles')).toMatchObject({ equipped: true, mesures: { pour: { id: 'vaincu' }, essais: { a: 'non', b: 'bien' } } });
    g.s().transmettreLObjet('cotte-de-mailles', 'a');
    expect(g.porter('cotte-de-mailles')).toEqual([]);
    expect(g.refus()).toMatchObject({ motif: 'armureNeVaPas' });
  });

  it('d’une autre Taille, elle ne va pas, sans tirage', () => {
    const g = duVaincu(objet('cotte-de-mailles'), { size: 'grande' });
    expect(g.porter('cotte-de-mailles')).toEqual([]);
    expect([g.refus(), g.chez('a', 'cotte-de-mailles')]).toMatchObject([{ motif: 'armureNeVaPas' }, { equipped: false, mesures: { essais: {} } }]);
  });

  it('de naissance à la Taille d’un autre, elle joue sa pénalité, sans essayage (ADE II 12 l.108)', () => {
    const g = duVaincu(objet('cotte-de-mailles', { sizeFor: 'grande' }), { size: 'grande' });
    expect(g.porter('cotte-de-mailles')).toEqual([]);
    expect(g.chez('a', 'cotte-de-mailles')!.equipped).toBe(true);
  });

  it('ses mesures passent par la sauvegarde ; une issue inconnue la refuse', () => {
    const g = duVaincu(objet('cotte-de-mailles'));
    g.porter('cotte-de-mailles', 5);
    const { mesures } = g.chez('a', 'cotte-de-mailles')!;
    const save = sauverLeBanc(g.banc);
    chargerSurLeBanc(g.banc, save);
    expect(g.chez('a', 'cotte-de-mailles')!.mesures).toEqual(mesures);
    expect(() => chargerSurLeBanc(g.banc, save.replace(/("a":\s*)"mal"/, '$1"presque"'))).toThrow('save refusée');
  });

  it('au sol aussi : la save se charge, une issue inconnue la refuse', () => {
    const g = duVaincu(objet('cotte-de-mailles'));
    g.porter('cotte-de-mailles', 5);
    g.s().poserLObjet('cotte-de-mailles');
    const auSol = () => Object.values(g.s().objetsAuSol).flat().map((i) => [i.uid, i.mesures]);
    const pose = auSol();
    expect(pose).toMatchObject([['cotte-de-mailles', { essais: { a: 'mal' } }]]);
    const save = sauverLeBanc(g.banc);
    chargerSurLeBanc(g.banc, save);
    expect(auSol()).toEqual(pose);
    expect(() => chargerSurLeBanc(g.banc, save.replace(/("a":\s*)"mal"/, '$1"presque"'))).toThrow('save refusée');
  });
});

describe('l’armure d’un héros, faite pour lui (ADE3 22 l.11)', () => {
  it('prêtée, le compagnon l’essaie ; rendue, elle lui va sans tirer', () => {
    const g = groupe([objet('cotte-de-mailles', { equipped: true })]);
    g.s().transmettreLObjet('cotte-de-mailles', 'b');
    expect(g.chez('b', 'cotte-de-mailles')!.mesures).toEqual({ pour: { id: 'a', taille: 'moyenne' }, essais: {} });
    expect(g.porter('cotte-de-mailles', 5)).toEqual(['essayageDArmure']);
    g.s().transmettreLObjet('cotte-de-mailles', 'a');
    expect(g.porter('cotte-de-mailles')).toEqual([]);
    expect([g.chez('a', 'cotte-de-mailles')!.equipped, g.enc('a')]).toEqual([true, 2]);
  });

  it('sur sa mule et retour, elle reste la sienne, sans mesures ; donnée depuis la mule, elle est faite pour lui', () => {
    const g = groupe([objet('cotte-de-mailles')]);
    g.s().transmettreLObjet('cotte-de-mailles', 'mule');
    g.s().transmettreLObjet('cotte-de-mailles', 'a');
    expect(g.chez('a', 'cotte-de-mailles')!.mesures).toBeUndefined();
    g.s().transmettreLObjet('cotte-de-mailles', 'mule');
    g.s().transmettreLObjet('cotte-de-mailles', 'b');
    expect(g.chez('b', 'cotte-de-mailles')!.mesures).toEqual({ pour: { id: 'a', taille: 'moyenne' }, essais: {} });
  });

  it('sur la mule que `a` lègue à `b` en partant, elle reste faite pour lui', () => {
    const g = groupe([objet('cotte-de-mailles')]);
    g.s().transmettreLObjet('cotte-de-mailles', 'mule');
    g.s().renvoyerLeHeros('a');
    g.s().transmettreLObjet('cotte-de-mailles', 'b');
    expect(g.chez('b', 'cotte-de-mailles')!.mesures).toEqual({ pour: { id: 'a', taille: 'moyenne' }, essais: {} });
  });

  it('posée au sol, un autre qui la ramasse l’essaie, lui non', () => {
    const g = groupe([objet('cotte-de-mailles')]);
    const auSol = () => Object.keys(g.s().objetsAuSol)[0];
    g.s().poserLObjet('cotte-de-mailles');
    g.s().ramasserLObjet(auSol() as never, 'cotte-de-mailles' as never, 'b' as never);
    expect(g.porter('cotte-de-mailles', 1)).toEqual(['essayageDArmure']);
    g.s().poserLObjet('cotte-de-mailles');
    g.s().ramasserLObjet(auSol() as never, 'cotte-de-mailles' as never, 'a' as never);
    expect(g.porter('cotte-de-mailles')).toEqual([]);
    expect(g.chez('a', 'cotte-de-mailles')!.equipped).toBe(true);
  });

  it('un compagnon d’une autre Taille ne la porte pas', () => {
    const g = groupe([objet('cotte-de-mailles')], { b: { size: 'petite' } });
    g.s().transmettreLObjet('cotte-de-mailles', 'b');
    expect(g.porter('cotte-de-mailles')).toEqual([]);
    expect(g.refus()).toMatchObject({ motif: 'armureNeVaPas' });
  });
});

describe('ce que le groupe reçoit d’un auteur ou d’un marchand', () => {
  const don = (plus: Partial<DonDObjet> = {}): DonDObjet => ({ type: 'giveTrapping', objet: { id: 'cotte-de-mailles' }, ...plus });
  const recue = (g: ReturnType<typeof groupe>, id: string) => garanti(g.s().party.find((h) => h.id === id)!.items!.find((i) => i.trappingId === 'cotte-de-mailles'), id, 'armure reçue');

  it('un butin d’auteur est à essayer ; une récompense à un héros nommé est faite pour lui', () => {
    const trouvee = groupe();
    runFlow(trouvee.s, trouvee.banc.setState as never, { kind: 'effet', effet: don() });
    trouvee.s().fenetreFermer('butin');
    expect(recue(trouvee, 'a').mesures).toEqual({ essais: {} });
    expect(trouvee.porter(recue(trouvee, 'a').uid, 9)).toEqual(['essayageDArmure']);

    const nommee = groupe();
    runFlow(nommee.s, nommee.banc.setState as never, { kind: 'effet', effet: don({ heroId: 'b' }) });
    expect(recue(nommee, 'b').mesures).toBeUndefined();
    expect(nommee.porter(recue(nommee, 'b').uid)).toEqual([]);
    expect(recue(nommee, 'b').equipped).toBe(true);
  });
});

describe('ce qui naît pour son porteur', () => {
  it('la dotation d’un héros créé, ni l’achat au marchand, ne portent de mesures ni ne s’essaient', () => {
    const cree = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'Créé', seed: 1 });
    const dotees = cree.items!.filter((i) => tableDEssayage(i, CAT));
    expect(dotees.length).toBeGreaterThan(0);
    expect(dotees.map((i) => i.mesures)).toEqual(dotees.map(() => undefined));

    const g = groupe();
    const [a, ...autres] = g.s().party;
    g.banc.setState({ party: [withBourseMoney(a, { gold: 500, silver: 0, brass: 0 }, idsDeTest), ...autres] });
    g.s().ouvrirLeMarchand('armurier');
    validerLeLotDeDes(g.s);
    const { id } = garanti(g.s().merchant!.stock.find((l) => l.qty > 0 && tableDEssayage(objet(l.id), CAT)), 'armurier', 'armure en vente');
    g.s().fenetreChoisir('marchand', 'ajouterAuPanier', id);
    g.s().fenetreChoisir('marchand', 'payer', true);
    g.s().fenetreChoisir('marchand', 'repartition', g.s().merchant!.pendingDistribution![0].uid, 'b');
    g.s().fenetreValider('marchand');
    const achetee = garanti(g.s().party[1].items!.find((i) => i.trappingId === id), id, 'armure achetée');
    expect(achetee.mesures).toBeUndefined();
    g.s().fenetreFermer('marchand');
    expect(g.porter(achetee.uid)).toEqual([]);
    expect(g.chez('b', achetee.uid)!.equipped).toBe(true);
  });
});

describe('ce que lit le joueur', () => {
  it('la fiche dit l’armure non essayée, mal ajustée ou qui ne va pas, et rien d’une armure faite pour lui', () => {
    const lignes = (plus: Partial<ItemInstance>) => {
      const g = groupe([objet('cotte-de-mailles', plus)]);
      return zonesDeLaFiche(g.s(), { porteur: 'a', objet: 'cotte-de-mailles' })['fiche.objet'][0].elements.flatMap((e) => (e.id === 'mesures' && 'texte' in e ? [e.texte] : []));
    };
    expect([{}, { mesures: { essais: {} } }, { mesures: { essais: { a: 'mal' } } }, { mesures: { essais: { a: 'non' } } }].map((x) => lignes(x as Partial<ItemInstance>)))
      .toEqual([[], [t('ecran.objet.mesures.aEssayer')], [t('ecran.objet.mesures.mal')], [t('ecran.objet.mesures.non')]]);
  });
});

describe('sans la règle, et sous le cœur 5e', () => {
  it.each([['éteinte', ETEINTE], ['5e', catalogueDuJeu5e()]] as const)('%s : ni mesures, ni essayage, ni effet d’un essai déjà fait', (_nom, catalogue) => {
    const vaincu = duVaincu(objet('cotte-de-mailles', {}, catalogue), { catalogue });
    expect(vaincu.chez('a', 'cotte-de-mailles')!.mesures).toBeUndefined();
    const pese = (essai?: 'mal' | 'non') => {
      const g = groupe([objet('cotte-de-mailles', essai ? { mesures: { essais: { a: essai } } } : {}, catalogue)], { catalogue });
      expect(g.porter('cotte-de-mailles')).toEqual([]);
      expect(g.chez('a', 'cotte-de-mailles')!.equipped).toBe(true);
      return g.enc('a');
    };
    expect([pese('mal'), pese('non')]).toEqual([pese(), pese()]);
  });
});

describe('la fonte des règles rapides (LDB 63 l.93-101)', () => {
  it('deux pièces ne fondent que sous les mêmes mesures, que garde l’armure d’une pièce', () => {
    const piece = (id: string, mesures?: ItemInstance['mesures']) => ({ ...objet(id), ...(mesures ? { mesures } : {}) });
    const mesures = { pour: { id: 'vaincu', taille: 'moyenne' as const }, essais: {} };
    const fonte = (l: ItemInstance[]) => armuresSousLesRegles(l, RAPIDES).map((i) => [i.trappingId, i.mesures]);
    expect(fonte([piece('plastron', mesures), piece('heaume', { essais: {}, pour: { taille: 'moyenne', id: 'vaincu' } })])).toEqual([['armure-lourde', mesures]]);
    expect(fonte([piece('plastron', mesures), piece('heaume')])).toEqual([['armure-lourde', mesures], ['armure-lourde', undefined]]);
  });
});
