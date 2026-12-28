/**
 * L'armure mal ajustée reprise à la taille de qui la porte (#7468) : son ouvrage, son prix, ses heures, son Test étendu,
 * son Activité, et ce qui se perd quand elle le quitte. ADE3 22 l.27 ; ADE3 24 l.5-34 ; LDB 63 l.64-66
 */
import { describe, expect, it } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc } from './banc.testkit';
import { draineCascade } from './cascade.testkit';
import { reglageDuChoixDeFenetre } from './choixDeFenetre';
import { DESIGNATIONS } from './designations';
import { gestesDeLObjet } from './gestesDeLObjet';
import { pratiquer, tirerSansEffet, issueDActivite, idDeLActivite } from './interlude.testkit';
import { objetsAReparer } from './merchantFlow';
import { emptyScene } from './monde/scene';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { refusDeReparerParLeMetier } from './reparationFlow';
import { withBourseMoney, bourseOf } from '../engine/bourse';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { totalEncumbrance } from '../engine/items/charge';
import { trappingDuCatalogue } from '../engine/items/naissance';
import { fromBrass, toBrass } from '../engine/money';
import type { Possession } from '../engine/possession';
import { cleDuTravail, paARendre, repairCostBrass } from '../engine/repair';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import type { Combatant, ItemInstance } from '../engine/types';
import { zonesDeLEcran } from '../hote/ecran/ensemble';
import { gesteDuVerbe } from '../hote/geste';
import { fenetreADessiner } from '../hote/gestes';
import { zonesDeLaFiche } from '../hote/fiche';
import { redigerLEntree } from '../hote/journal';
import { PROJECTION_SANS_BORNE, projeter } from '../hote/projection';
import { garanti } from '../lib/garanti';
import { partagesDeLEtat } from '../scenes/partage.testkit';
import { validerLeLotDeDes } from './cargaison.testkit';

const LDB = catalogueDuBanc();
const ADE3 = catalogueDuBanc({ 'armures-ade3': true });
const HEURE = 60;
const COTTE = 'cotte-de-mailles';

const objet = (id: string, plus: Partial<ItemInstance> = {}, cat = LDB): ItemInstance =>
  ({ ...garanti(itemFromTrappingById(id, idsDeTest, undefined, undefined, cat), id, 'objet de test'), uid: id, ...plus });

/** `a` a pris la pièce faite pour `b`, forgeron outillé, et l'a essayée au dé `essai`. */
function apresEssai(piece: ItemInstance, { catalogue = LDB, essai = 5 } = {}) {
  const banc = ouvrirLeBanc({ graine: 7, desFixes: true, catalogue });
  const heros = (id: string, items: ItemInstance[], plus: Partial<Combatant> = {}): Combatant => {
    const h = combattantDeTest({ id, label: id, kind: 'heros', items, ...plus });
    recomputeLoadout(h, catalogue);
    return h;
  };
  const metier: Partial<Combatant> = { skills: [{ id: 'metier', spec: 'forgeron', characteristic: 'dexterite', advances: 20 }] };
  const scene = emptyScene('place', 4, 4);
  scene.entities.push({ id: 'armurier', kind: 'personnage', creature: { id: 'humain' }, pos: { x: 2, y: 1 }, merchant: { merchantArchetype: { id: 'armurier' }, settlement: 'ville' } });
  banc.setState({ party: [heros('a', [], metier), heros('b', [piece, objet('outils-professionnels-forgeron')], metier)], scene, partyPos: { x: 1, y: 1 } });
  const { getState: s } = banc;
  const chez = (id: string, uid = piece.uid) => s().party.find((h) => h.id === id)!.items!.find((i) => i.uid === uid);
  s().transmettreLObjet(piece.uid, 'a');
  s().equiperLObjet(piece.uid, true);
  draineCascade(s, 9, () => essai);
  return {
    banc, s, chez, refus: () => s().refus?.raison,
    enc: () => totalEncumbrance(s().party[0], s().catalogue),
    dits: () => s().journal.map((e) => redigerLEntree(e)).filter((l) => /ajuste/.test(l ?? '')),
  };
}

describe('les PA de l’ouvrage (ADE3 22 l.27)', () => {
  const pour = { id: 'a' };
  it('chaque Localisation de la table compte une fois, à ses PA ; une doublure, 1 PA par Localisation', () => {
    expect([objet(COTTE), objet('heaume'), objet('doublure', {}, ADE3), objet('plastron', {}, ADE3)].map((i) => paARendre(i, ADE3, pour))).toEqual([4, 2, 3, 3]);
  });

  it('une armure en gromril compte le PA que sa matière ajoute (ADE II 04 l.343)', () => {
    const plastron = objet('plastron', {}, LDB);
    const gromril = { ...plastron, qualities: [...plastron.qualities, { id: 'armure-en-gromril' }] };
    expect([plastron, gromril].map((i) => paARendre(i, LDB, pour))).toEqual([2, 3]);
  });

  it('la cotte de mailles, 2 PA aux Bras et au Corps : 40 % de son prix, sans compter ses Dégâts ; ses Dégâts à part, 20 %', () => {
    const abimee = objet(COTTE, { usure: { corps: 1, brasG: 1 } });
    expect([repairCostBrass(abimee, 720, ADE3, pour), repairCostBrass(abimee, 720)]).toEqual([288, 144]);
  });

  it('l’ouvrage déjà fait se déduit, sans jamais l’achever avant son dernier PA', () => {
    const cotte = (ouvrage: number) => paARendre(objet(COTTE, { mesures: { essais: { a: 'mal' }, ouvrage } }), ADE3, pour);
    expect([cotte(3), cotte(4)]).toEqual([1, 1]);
  });
});

describe('par un héros, sans la règle des armures d’ADE3 (LDB 63 l.66)', () => {
  it('la cotte s’ajuste en huit heures, pèse de nouveau moins portée et garde ses Dégâts', () => {
    const g = apresEssai(objet(COTTE, { usure: { corps: 1 } }));
    const avant = g.s().gameTime;
    expect([g.chez('a')!.equipped, g.enc()]).toEqual([true, 3]);
    g.s().reparerParLeMetier(COTTE, true);
    expect(g.refus()).toBeUndefined();
    expect([g.chez('a')!.mesures, g.chez('a')!.usure]).toEqual([undefined, { corps: 1 }]);
    expect([g.enc(), g.s().gameTime - avant]).toEqual([2, 8 * HEURE]);
    expect(g.dits()).toEqual(['a ajuste Cotte de mailles à sa taille.']);
  });

  it('réparée, elle reste mal ajustée : ce sont deux travaux', () => {
    const g = apresEssai(objet(COTTE, { usure: { corps: 1 } }));
    g.s().reparerParLeMetier(COTTE);
    expect(g.chez('a')!.usure).toBeUndefined();
    expect(g.chez('a')!.mesures!.essais).toEqual({ a: 'mal' });
  });

  it.each([1, 9])('au dé %i, qui lui va ou ne lui va pas, rien ne s’ajuste : aucun geste, et le verbe le dit', (essai) => {
    const g = apresEssai(objet(COTTE), { essai });
    const mesures = g.chez('a')!.mesures;
    expect(gestesDeLObjet(g.s(), 'a', COTTE)!.ajuster).toBeNull();
    g.s().reparerParLeMetier(COTTE, true);
    expect(g.refus()).toEqual({ motif: 'inajustable', objet: 'Cotte de mailles' });
    expect(g.chez('a')!.mesures).toEqual(mesures);
  });

  it('la fiche offre « Ajuster » à part de « Réparer », son refus dit', () => {
    const g = apresEssai(objet(COTTE));
    const { ajuster, reparer } = gestesDeLObjet(g.s(), 'a', COTTE)!;
    expect([ajuster, reparer]).toEqual([{ geste: { verbe: 'reparerParLeMetier', args: [COTTE, true] }, refus: null }, null]);
    const boutons = zonesDeLaFiche(g.s(), { porteur: 'a', objet: COTTE })['fiche.objet'][0].elements.map((e) => e.id);
    expect([boutons.includes('ajuster'), boutons.includes('reparer')]).toEqual([true, false]);
    g.s().transmettreLObjet('outils-professionnels-forgeron', 'a');
    g.s().poserLObjet('outils-professionnels-forgeron');
    expect(refusDeReparerParLeMetier(g.s(), COTTE, true)).toMatchObject({ motif: 'accesReserve' });
  });

  it('sans la règle `armure-recuperee`, rien ne s’ajuste', () => {
    const eteinte = catalogueDuBanc({ 'armure-recuperee': false });
    const g = apresEssai(objet(COTTE, { mesures: { essais: { a: 'mal' } } }), { catalogue: eteinte });
    expect(gestesDeLObjet(g.s(), 'a', COTTE)!.ajuster).toBeNull();
    g.s().ouvrirLeMarchand('armurier');
    validerLeLotDeDes(g.s);
    expect(objetsAReparer(g.s(), g.s().merchant!, trappingDuCatalogue(eteinte), eteinte)).toEqual([]);
  });
});

describe('par un héros, sous la règle des armures d’ADE3 : un Test étendu (ADE3 24 l.17-24)', () => {
  type G = ReturnType<typeof apresEssai>;
  const round = (g: G, dr: number): void => {
    const p = g.s().pendingExtendedTest!;
    const courant = p.rounds[p.rounds.length - 1];
    g.banc.setState({ pendingExtendedTest: { ...p, rounds: [...p.rounds.slice(0, -1), { ...courant, result: { target: 50, roll: 13, sl: drFixe(dr), success: verdictFixe(true) } }] } });
    g.s().jetValider('testEtendu');
  };
  /** Le chantier de la cotte, arrêté à 25 DR sur 40. */
  const aMiOuvrage = () => {
    const g = apresEssai(objet(COTTE), { catalogue: ADE3 });
    g.s().reparerParLeMetier(COTTE, true);
    expect(g.s().pendingExtendedTest).toMatchObject({ drCible: 40, label: 'Ajuster Cotte de mailles' });
    round(g, 25);
    g.s().jetAnnuler('testEtendu');
    return g;
  };

  it.each([['réparer', false], ['ajuster', true]])('%s : l’écran dit l’heure, la tranche de DR et ce que l’arrêt garde ; le Test ouvert ne partage rien du catalogue', (_nom, ajuster) => {
    const g = apresEssai(objet(COTTE, { usure: { corps: 1 } }), { catalogue: ADE3 });
    g.s().reparerParLeMetier(COTTE, ajuster);
    const s = g.s();
    const zones = zonesDeLEcran(s, projeter(s, 0, 0, PROJECTION_SANS_BORNE), fenetreADessiner(s), null, null, []);
    const enjeux = Object.values(zones).flat().flatMap((e) => (e.id === 'cascade/enjeu' && 'texte' in e ? [e.texte] : []));
    expect(enjeux).toEqual([expect.stringMatching(/une heure.*à l’arrêt, chaque tranche entière du DR.*rendu.*ajustement.*heures passées comptent/)]);
    expect(s.pendingExtendedTest!.skill).toEqual({ id: 'metier', spec: 'forgeron' });
    expect(partagesDeLEtat(s)).toEqual([]); // #2097
  });

  it('arrêté à 25 DR sur 40, 2 PA d’ouvrage restent ; repris à 20 DR, il s’achève', () => {
    const g = aMiOuvrage();
    expect(g.chez('a')!.mesures).toMatchObject({ essais: { a: 'mal' }, ouvrage: 2 });
    expect([g.enc(), g.dits()]).toEqual([4, ['a avance l’ajustement de Cotte de mailles : 2 PA d’ouvrage fait(s), 2 à faire.']]);
    g.s().reparerParLeMetier(COTTE, true);
    expect(g.s().pendingExtendedTest).toMatchObject({ drCible: 20 });
    round(g, 20);
    expect([g.chez('a')!.mesures, g.enc()]).toEqual([undefined, 3]);
  });

  it('l’ouvrage passe par la sauvegarde ; un ouvrage nul la refuse', () => {
    const g = aMiOuvrage();
    const save = sauverLeBanc(g.banc);
    chargerSurLeBanc(g.banc, save);
    expect(g.chez('a')!.mesures!.ouvrage).toBe(2);
    expect(() => chargerSurLeBanc(g.banc, save.replace(/("ouvrage":\s*)2/, '$10'))).toThrow('save refusée');
  });

  it('donnée à un autre, l’ouvrage est perdu, l’essai reste', () => {
    const g = aMiOuvrage();
    g.s().transmettreLObjet(COTTE, 'b');
    g.s().transmettreLObjet(COTTE, 'a');
    expect(g.chez('a')!.mesures).toEqual({ pour: { id: 'b', taille: 'moyenne' }, essais: { a: 'mal' } });
  });

  it('ajustée à `a`, `b` pour qui elle était faite doit l’essayer', () => {
    const g = apresEssai(objet(COTTE));
    g.s().reparerParLeMetier(COTTE, true);
    g.s().transmettreLObjet(COTTE, 'b');
    expect(g.chez('b')!.mesures).toEqual({ pour: { id: 'a', taille: 'moyenne' }, essais: {} });
    g.s().equiperLObjet(COTTE, true);
    expect(draineCascade(g.s, 9, () => 1)).toEqual(['essayageDArmure']);
  });
});

describe('chez l’artisan (ADE3 24 l.32-34 ; LDB 63 l.64)', () => {
  /** L'étal ouvert, `a` riche de `sous`. */
  function etal(sous: number) {
    const g = apresEssai(objet(COTTE, { usure: { corps: 1 } }));
    g.banc.setState((s) => ({ party: s.party.map((h) => (h.id === 'a' ? withBourseMoney(h, fromBrass(sous), idsDeTest) : h)) }));
    g.s().ouvrirLeMarchand('armurier');
    validerLeLotDeDes(g.s);
    return { ...g, lignes: () => reglageDuChoixDeFenetre(g.s(), 'marchand', 'reparer').valeurs!.map((v) => ({ valeur: v.valeur as string, libelle: v.libelle, refus: v.refus })) };
  }

  it('une ligne par travail ; ajuster coûte 40 % du prix et laisse les Dégâts', () => {
    const g = etal(1000);
    const [reparer, ajuster] = g.lignes();
    expect([reparer.valeur, reparer.libelle, ajuster.libelle, ajuster.refus]).toEqual([COTTE, 'Cotte de mailles · réparer pour a · 6/–', 'Cotte de mailles · ajuster à a · 1 CO 4/–', null]);
    g.s().fenetreChoisir('marchand', 'reparer', ajuster.valeur);
    expect(toBrass(bourseOf(g.s().party[0]))).toBe(1000 - 288);
    expect([g.chez('a')!.mesures, g.chez('a')!.usure]).toEqual([undefined, { corps: 1 }]);
    expect(g.lignes().map((l) => l.valeur)).toEqual([COTTE]);
    expect(g.dits()).toContain('a fait ajuster Cotte de mailles à sa taille.');
  });

  it('l’hôte lit la clé de chaque travail offert, au marchand comme à l’Activité, et refuse une clé d’ailleurs', () => {
    const g = etal(1000);
    const lue = (args: unknown[]) => gesteDuVerbe(g.s(), { type: 'fenetreChoisir', args }, { vue: '', verbe: () => '' }).args;
    for (const { valeur } of g.lignes()) for (const args of [['marchand', 'reparer', valeur], ['interlude', 'objet', valeur, 'a']]) expect(lue(args)).toEqual(args);
    expect(g.lignes().map((l) => DESIGNATIONS.IdDeTravail.nom(g.s())(l.valeur))).toEqual(['Cotte de mailles', 'Ajuster Cotte de mailles']);
    expect(() => lue(['marchand', 'reparer', `${COTTE}|autre`])).toThrow('id de travail');
  });

  it('sous les règles rapides, l’armure ajustée absorbe de nouveau les pièces de son porteur', () => {
    const rapides = catalogueDuBanc({ 'armure-regles-rapides': true });
    const g = apresEssai(objet('armure-lourde', {}, rapides), { catalogue: rapides });
    g.banc.setState((s) => ({ possessions: [{ uid: 'mule', ownerId: 'a', nature: 'bete', ref: { id: 'mule' }, location: { kind: 'avec-son-proprietaire' }, items: [objet('heaume')] } as unknown as Possession], party: s.party.map((h) => (h.id === 'a' ? withBourseMoney(h, fromBrass(100000), idsDeTest) : h)) }));
    g.s().ouvrirLeMarchand('armurier');
    validerLeLotDeDes(g.s);
    g.s().fenetreChoisir('marchand', 'reparer', cleDuTravail('armure-lourde', true));
    g.s().fenetreFermer('marchand');
    g.s().transmettreLObjet('heaume', 'a');
    expect(g.s().party[0].items!.filter((i) => i.kind === 'armor').map((i) => [i.uid, i.mesures])).toEqual([['armure-lourde', undefined]]);
  });

  it('une bourse trop courte refuse l’ajustement, pas la réparation, moins chère', () => {
    const g = etal(287);
    const [reparer, ajuster] = g.lignes();
    expect([reparer.refus, ajuster.refus]).toEqual([null, { motif: 'bourseInsuffisantePourLAjustement', objet: 'Cotte de mailles' }]);
    g.s().fenetreChoisir('marchand', 'reparer', ajuster.valeur);
    expect([toBrass(bourseOf(g.s().party[0])), g.chez('a')!.mesures!.essais]).toEqual([287, { a: 'mal' }]);
  });
});

it('en Activité, 1 PA d’ouvrage par DR, reporté d’un Test à l’autre (ADE3 24 l.26-30)', () => {
  const g = apresEssai(objet(COTTE, { usure: { corps: 1 } }), { catalogue: ADE3 });
  g.s().ouvrirLInterlude(3);
  tirerSansEffet(g.s);
  g.s().fenetreValider('interlude');
  const jouer = (dr: number) => {
    g.s().fenetreChoisir('interlude', 'activite', 'reparer-une-armure', 'a');
    const offre = reglageDuChoixDeFenetre(g.s(), 'interlude', 'objet', 'a').valeurs!;
    expect(offre.map((v) => v.libelle)).toEqual(['Cotte de mailles', 'Ajuster Cotte de mailles']);
    pratiquer(g.s, 'a', 'reparer-une-armure', { itemUid: offre[1].valeur as string });
    g.s().jetLancer('cascade', idDeLActivite(g.s()));
    g.banc.setState((s) => issueDActivite(s, { roll: 12, success: verdictFixe(true), sl: drFixe(dr) }));
    g.s().jetValider('cascade');
    return g.chez('a')!;
  };
  expect(jouer(3)).toMatchObject({ mesures: { essais: { a: 'mal' }, ouvrage: 3 }, usure: { corps: 1 } });
  const finie = jouer(1);
  expect([finie.mesures, finie.usure]).toEqual([undefined, { corps: 1 }]);
});
