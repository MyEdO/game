/**
 * Le composant essentiel d'un ouvrage (MyEdO/game#738) : les pièces de la créature que nomme sa fiche, prises au sac de
 * qui l'engage ou le commande ; les DR des objets magiques et les Métiers des préparations du Zoo impérial.
 * ZI 13 l.437-468, l.761, l.864-884
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { capterLesEntrees, ouvrirLeBanc, type Banc } from './banc.testkit';
import { clore, depecer, outiller, piecesDe, pratiquer, tirerSansEffet, type Composee, expertDeTest } from './interlude.testkit';
import { draineCascade } from './cascade.testkit';
import { chargerLaSave, exporterLaSauvegarde, lireSave, snapshotSave } from './persistance/save';
import { refusDuChoix, reglageDuChoixDeFenetre } from './choixDeFenetre';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { createHero } from '../engine/character';
import { bourseOf, withBourseMoney } from '../engine/bourse';
import { priceToMoney, toBrass } from '../engine/money';
import { setDesFixes } from '../engine/fixedDie';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { faitsDe } from '../engine/faits';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { Combatant } from '../engine/types';

const ARTISANAT = 'craft';
const SUR_MESURE = 'equipement-sur-mesure';
const COMMANDE = 'commande';
const VALEUR = 129;

/** Le héros `id`, chasseur et sorcier, aux seuls Métiers `metiers`, chacun à `valeur`, et leurs outils. */
function artisan(id: string, metiers: readonly string[], valeur = VALEUR): Combatant {
  const h = withBourseMoney(createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: id, seed: 738 }), { gold: 5000, silver: 0, brass: 0 }, idsDeTest);
  const savoir = (spec: string) => ({ id: 'savoir', spec, characteristic: 'intelligence' as const, advances: VALEUR - h.characteristics.intelligence });
  return outiller({
    ...h, id, expertConnu: expertDeTest(), items: (h.items ?? []).filter((i) => i.kind !== 'armor'),
    skills: [
      ...h.skills.filter((s) => s.id !== 'metier' && s.id !== 'savoir'), savoir('magie'), savoir('betes-sauvages'),
      ...metiers.map((spec) => ({ id: 'metier', spec, characteristic: 'dexterite' as const, advances: valeur - h.characteristics.dexterite })),
    ],
    talents: [{ talentId: 'magie-des-arcanes', spec: 'feu', times: 1 }],
  });
}

/** Un interlude de trois semaines sur `party`, après le dépeçage de `butin` (créature, receveur). */
function interludeApres(party: Combatant[], butin: readonly (readonly [string, string])[] = []): Banc {
  const banc = ouvrirLeBanc({ graine: 738, desFixes: false, etat: { party } });
  for (const [creature, pour] of butin) depecer(banc, creature, pour);
  banc.setState({ screen: 'interlude' });
  banc.actions.ouvrirLInterlude(3);
  tirerSansEffet(banc.getState);
  return banc;
}
const heros = (banc: Banc, id = 'A'): Combatant => banc.getState().party.find((h) => h.id === id)!;
const bourse = (banc: Banc): number => toBrass(bourseOf(heros(banc)));
const unites = (banc: Banc, id = 'A'): number => piecesDe(banc.getState, id).reduce((n, p) => n + (p.qty ?? 1), 0);
const porte = (banc: Banc, trappingId: string) => heros(banc).items!.filter((i) => i.trappingId === trappingId);
const prixDe = (id: string): number => toBrass(priceToMoney(entreeDe('trappings', id, catalogueDuProcessus())!.price));
/** Le refus de l'ouvrage `ouvrage` dans l'offre de l'Activité. */
function refusDeLOuvrage(banc: Banc, activite: string, ouvrage: string) {
  banc.actions.fenetreChoisir('interlude', 'activite', activite, 'A');
  return refusDuChoix(banc.getState(), 'interlude', 'ouvrage', ouvrage, 'A');
}
const engager = (banc: Banc, ouvrage: string, c: Composee = {}): void => pratiquer(banc.getState, 'A', ARTISANAT, { ouvrage, ...c });
const manque = (objet: string, creatures: readonly string[], n: number) =>
  ({ motif: 'composantManquant', qui: 'A', objet: { id: objet }, creatures, unites: n });

beforeEach(() => setDesFixes(true));
afterEach(() => setDesFixes(false));

describe('fabriquer un objet magique du Zoo impérial (ZI 13 l.864-884)', () => {
  it.each([
    ['vision-de-vie', 'chevalier-mort-vivant-revenant', 2, 14, 'forgeron'],
    ['silence', 'sirene', 1, 15, 'forgeron'],
    ['cape-du-loup', 'chimere', 2, 15, 'tailleur'],
    ['broyeur-d-os', 'stegadon', 3, 18, 'forgeron'],
    ['gants-de-l-etrangleur', 'geant', 1, 19, 'tailleur'],
  ])('%s : les pièces de %s dépecées en paient %i, et %i DR l’achèvent', (ouvrage, creature, n, dr, metier) => {
    const banc = interludeApres([artisan('A', [metier])], [[creature, 'A']]);
    const avant = unites(banc);
    const ecrites = capterLesEntrees(banc);
    engager(banc, ouvrage);
    expect(heros(banc).ouvrages?.[0]).toMatchObject({ objet: { trappingId: ouvrage }, fait: 0, cible: dr });
    expect(avant - unites(banc)).toBe(n);
    expect(faitsDe(ecrites)).toContainEqual(expect.objectContaining({ genre: 'possession', cible: 'A', valeur: -n }));
    for (let i = 0; heros(banc).ouvrages?.[0] && i < 5; i++) {
      pratiquer(banc.getState, 'A', ARTISANAT);
      draineCascade(banc.getState, 50, (e) => (e.kind === 'produitFini' ? 81 : 11));
    }
    expect([heros(banc).ouvrages?.[0], porte(banc, ouvrage).length, unites(banc)]).toEqual([undefined, 1, avant - n]);
  });

  it('la sauvegarde rend l’ouvrage engagé à l’identique, son composant compris', () => {
    const banc = interludeApres([artisan('A', ['tailleur'])], [['chimere', 'A']]);
    engager(banc, 'cape-du-loup');
    const lue = lireSave(exporterLaSauvegarde(snapshotSave(banc.getState(), 'x')), null, banc.getState().catalogue);
    if (typeof lue === 'string') throw new Error(lue);
    const { ouvrages } = heros(banc);
    expect(ouvrages).toMatchObject([{ activite: ARTISANAT, composant: { prisDeForce: true } }]);
    expect(chargerLaSave(lue, banc.getState().catalogue).etat.party[0].ouvrages).toEqual(ouvrages);
  });

  it.each([['silence', 'sirene', prixDe('arme-simple') * 50, 'forgeron'], ['gants-de-l-etrangleur', 'geant', toBrass(priceToMoney({ gold: 1000, silver: 0, brass: 0 })), 'tailleur']])(
    '%s : ses matériaux se paient cinquante fois le prix de son arme ordinaire, ou le coût maison de l’objet insolite (ADE II 04 l.27, l.36, l.71)', (ouvrage, creature, cout, metier) => {
      const banc = interludeApres([artisan('A', [metier])], [[creature, 'A']]);
      const avant = bourse(banc);
      engager(banc, ouvrage);
      expect(avant - bourse(banc)).toBe(cout / 4);
    });

  it('les pièces qui restent allègent encore ses séances', () => {
    const banc = interludeApres([artisan('A', ['tailleur'])], [['chimere', 'A']]);
    engager(banc, 'cape-du-loup');
    const [{ uid }] = piecesDe(banc.getState, 'A');
    const reste = unites(banc);
    pratiquer(banc.getState, 'A', ARTISANAT, { ingredient: uid });
    expect([banc.getState().pendingCascade!.participants[0].difficulty, unites(banc)]).toEqual(['intermediaire', reste - 1]);
  });
});

describe('le composant exigé (ZI 13 l.761)', () => {
  it.each<[string, readonly (readonly [string, string])[]]>([
    ['sans pièce', []],
    ['aux pièces d’une autre créature', [['griffon', 'A']]],
    ['aux pièces que porte un compagnon', [['geant', 'B']]],
  ])('%s, l’ouvrage ne s’engage pas, et rien ne se paie', (_cas, butin) => {
    const banc = interludeApres([artisan('A', ['tailleur']), artisan('B', ['tailleur'])], butin);
    const avant = [bourse(banc), unites(banc), unites(banc, 'B')];
    expect(refusDeLOuvrage(banc, ARTISANAT, 'gants-de-l-etrangleur')).toEqual(manque('gants-de-l-etrangleur', ['geant'], 1));
    engager(banc, 'gants-de-l-etrangleur');
    expect([heros(banc).ouvrages?.[0], bourse(banc), unites(banc), unites(banc, 'B')]).toEqual([undefined, ...avant]);
  });

  it('trop peu d’unités ne suffisent pas', () => {
    const banc = interludeApres([artisan('A', ['forgeron'])], [['stegadon', 'A']]);
    banc.setState((s) => ({ party: s.party.map((h) => ({ ...h, items: h.items!.map((i) => (i.spec === 'stegadon' ? { ...i, qty: 2 } : i)) })) }));
    expect(refusDeLOuvrage(banc, ARTISANAT, 'broyeur-d-os')).toEqual(manque('broyeur-d-os', ['stegadon'], 3));
  });

  it.each(['raukos', 'grand-loup', 'rhinox'])('le Remède de Lurek, de rhinox ou de loup, se fait d’une pièce de %s', (creature) => {
    const banc = interludeApres([artisan('A', ['apothicaire'])], [[creature, 'A']]);
    const avant = unites(banc);
    engager(banc, 'remede-de-lurek');
    expect([heros(banc).ouvrages?.[0]?.objet.trappingId, avant - unites(banc)]).toEqual(['remede-de-lurek', 1]);
  });

  it('l’Artisanat d’un objet ordinaire n’en demande aucun', () => {
    const banc = interludeApres([artisan('A', ['forgeron'])], [['griffon', 'A']]);
    const avant = unites(banc);
    engager(banc, 'arme-simple');
    expect([!!heros(banc).ouvrages?.[0], unites(banc)]).toEqual([true, avant]);
  });
});

describe('fabriquer un lot de munitions (ZI 13 l.761)', () => {
  it.each([['empennage-de-griffon', 'griffon', 12], ['pointes-barbelees', 'dragon-barbele', 12], ['seve-de-tregara', 'tregara', 6]])(
    '%s : une unité de %s pour %i munitions', (ouvrage, creature, lot) => {
      const banc = interludeApres([artisan('A', ['fabricant-d-arcs'])], [[creature, 'A']]);
      const avant = unites(banc);
      engager(banc, ouvrage);
      expect(avant - unites(banc)).toBe(1);
      banc.setState((s) => ({ party: s.party.map((h) => ({ ...h, ouvrages: h.ouvrages!.map((o) => ({ ...o, fait: o.cible - 1 })) })) }));
      pratiquer(banc.getState, 'A', ARTISANAT);
      banc.actions.jetLancer('activite');
      banc.setState((s) => ({ pendingActivity: { ...s.pendingActivity!, roll: 1, success: verdictFixe(true), sl: drFixe(2) } }));
      banc.actions.jetValider('activite');
      expect([heros(banc).ouvrages?.[0], porte(banc, ouvrage).map((i) => i.qty)]).toEqual([undefined, [lot]]);
    });
});

describe('le Métier d’une préparation (ZI 13 l.447, l.457, l.468)', () => {
  /** Le Métier et le modificateur du Test d'`ouvrage`, engagé par qui tient `metiers`. */
  const jet = (metiers: readonly string[], ouvrage: string, creature: string) => {
    const banc = interludeApres([artisan('A', metiers, 60)], [[creature, 'A']]);
    engager(banc, ouvrage);
    if (!heros(banc).ouvrages?.[0]) return refusDuChoix(banc.getState(), 'interlude', 'pratiquer', true, 'A')?.motif;
    pratiquer(banc.getState, 'A', ARTISANAT);
    const { skillLabel, ligne } = banc.getState().pendingActivity!;
    return [skillLabel, [...ligne.mods, ...ligne.difficultyParts ?? []].filter((m) => m.ref?.id === 'preparation-alchimique').map((m) => m.value)];
  };
  it.each<[string, readonly string[], string, string, unknown]>([
    ['une potion, par l’Alchimiste, sans malus', ['alchimiste'], 'protection-du-cerf', 'grand-cerf', ['Métier (Alchimiste)', []]],
    ['une potion, par l’Apothicaire, à -20', ['apothicaire'], 'protection-du-cerf', 'grand-cerf', ['Métier (Apothicaire)', [-20]]],
    ['un onguent, par l’Herboriste, à -20', ['herboriste'], 'bouclier-de-la-forge', 'gueule-d-effroi', ['Métier (Herboriste)', [-20]]],
    ['à deux Métiers, celui sans malus', ['apothicaire', 'alchimiste'], 'protection-du-cerf', 'grand-cerf', ['Métier (Alchimiste)', []]],
    ['un poison, par l’Apothicaire, sans malus', ['apothicaire'], 'sibilance', 'rhinox', ['Métier (Apothicaire)', []]],
    ['un poison, par l’Empoisonneur', ['empoisonneur'], 'sibilance', 'rhinox', ['Métier (Empoisonneur)', []]],
    ['une potion ne se fait pas au Métier d’Herboriste', ['herboriste'], 'protection-du-cerf', 'grand-cerf', 'metierHorsDeLOuvrage'],
    ['ni un poison à celui de Forgeron', ['forgeron'], 'sibilance', 'rhinox', 'metierHorsDeLOuvrage'],
  ])('%s', (_cas, metiers, ouvrage, creature, attendu) => expect(jet(metiers, ouvrage, creature)).toEqual(attendu));
});

describe('commander un ouvrage à composant (ZI 13 l.761)', () => {
  const offerts = (banc: Banc) => reglageDuChoixDeFenetre(banc.getState(), 'interlude', 'ouvrage', 'A').valeurs!.map((v) => v.valeur);

  it('la lame à poignée en bois de cerf se commande contre une pièce de grand cerf et son prix, et se reçoit', () => {
    const LAME = 'lame-a-poignee-en-bois-de-cerf';
    const banc = interludeApres([artisan('A', ['forgeron'])], [['grand-cerf', 'A']]);
    const avant = [unites(banc), bourse(banc)];
    banc.actions.commanderLObjet('A', LAME);
    expect([avant[0] - unites(banc), avant[1] - bourse(banc)]).toEqual([1, prixDe(LAME)]);
    expect(banc.getState().pendingOrders).toMatchObject([{ genre: COMMANDE, heroId: 'A', articleId: LAME }]);
  });

  it('sans la pièce, la commande est refusée et rien ne se paie', () => {
    const banc = interludeApres([artisan('A', ['forgeron'])]);
    const avant = bourse(banc);
    banc.actions.commanderLObjet('A', 'surin-de-l-aigle');
    expect([bourse(banc), banc.getState().pendingOrders]).toEqual([avant, []]);
  });

  it('une potion se commande toute faite : aucune pièce n’est demandée', () => {
    const banc = interludeApres([artisan('A', ['forgeron'])], [['vouivre', 'A']]);
    const avant = unites(banc);
    banc.actions.commanderLObjet('A', 'baiser-de-la-vouivre');
    expect([unites(banc), banc.getState().pendingOrders]).toEqual([avant, [expect.objectContaining({ articleId: 'baiser-de-la-vouivre' })]]);
  });

  it('une arme magique du Zoo impérial se commande sans capacité ajoutée, ses pièces fournies', () => {
    const banc = interludeApres([artisan('A', ['forgeron'])], [['stegadon', 'A']]);
    banc.actions.fenetreChoisir('interlude', 'activite', SUR_MESURE, 'A');
    expect(offerts(banc)).toEqual(expect.arrayContaining(['broyeur-d-os', 'silence', 'vision-de-vie']));
    expect(refusDeLOuvrage(banc, SUR_MESURE, 'silence')).toEqual(manque('silence', ['sirene'], 1));
    const avant = unites(banc);
    pratiquer(banc.getState, 'A', SUR_MESURE, { ouvrage: 'broyeur-d-os' });
    expect([avant - unites(banc), banc.getState().pendingOrders]).toEqual([3, [expect.objectContaining({ genre: 'ouvrage', heroId: 'A', objet: expect.objectContaining({ trappingId: 'broyeur-d-os' }) })]]);
    clore(banc);
  });
});
