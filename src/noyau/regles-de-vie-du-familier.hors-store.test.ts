/**
 * #7465 — les règles de vie du familier créé : l'Encombrement doublé et l'échange contre un objet magique, En flammes sous
 * Empreint d'Aqshy, les Traits qui manquent, le Rituel que joue un familier, les gestes de héros refusés à une bête, son
 * objet utilisé, et la purge de l'aventure. VDM 83 l.142-151 ; VDM 12 l.151-173
 */
import { describe, expect, it } from 'vitest';
import { fixtureText } from '../i18n/fixtureText';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { createHero } from '../engine/character';
import { effectiveMovement } from '../engine/encumbrance';
import { pionsQuiBlessent, retirerLEtat } from '../engine/poseDesEtats';
import { sourceDeLaGraine } from './rollSeam';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { itemsEncumbrance, totalEncumbrance } from '../engine/items/charge';
import { bourseInstanceOf, bourseOf } from '../engine/bourse';
import { toBrass } from '../engine/money';
import { castBlockedBy } from '../engine/canauxDeMagie';
import { choixProposes, naitreEnPersonnage } from '../engine/naissanceDuFamilier';
import { applyOps } from '../engine/ops';
import type { OpsCtx } from '../engine/ops/contexte';
import { possessionLoadEnc, type Possession } from '../engine/possession';
import { aidantsEligibles } from '../engine/skills';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import type { Combatant, ItemInstance } from '../engine/types';
import { garanti } from '../lib/garanti';
import { testScene } from '../scenes/scene.testkit';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { payerLePrix, refusDuPrix, resoudreLePrix } from './bourseFlow';
import { verserEnBourse } from './bourse.testkit';
import { ecrireLePorteur, laBeteEnJeu, porteurParId } from './monde/combatants';
import { projeterLaBete, spawnEnemy } from './monde/spawn';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { gesteDIncantation } from './combat/gestes/magie';
import { choixDuMarchand } from './inspectionDeLEtal';
import { type MerchantState } from './etalDuMarchand';
import { refusDuRituel } from './rituelFlow';
import { sourcesDEtats } from './triggeredEffects';
import { purgeAdventureEffects } from './entretien/horloge';
import { naitreDOffice } from './cascade.testkit';
import { devisDeTroc, type DemandeDeTroc } from './troc';

type Bete = Possession & { nature: 'bete' };

const cat = catalogueDuBanc();
const COMBAT = 'familier-de-combat';
const POUVOIR = 'familier-de-pouvoir';
const SORTS = 'familier-de-sorts';
const FEU = { domaine: 'feu' };

const objet = (id: string, uid = `sac-${id}`): ItemInstance => garanti(itemFromTrappingById(id, () => uid, undefined, undefined, cat), id, 'objet');
const beteDe = (id: string, plus: Partial<Bete> = {}): Bete =>
  ({ uid: 'pos-7', nature: 'bete', ownerId: 'maitre', location: { kind: 'avec-son-proprietaire' }, items: [], ref: { id }, ...plus }) as Bete;
const nee = (id: string, plus: Partial<Bete> = {}, armes?: string[], ne: { domaine: string } = FEU): Bete => {
  const p = beteDe(id, plus);
  return naitreEnPersonnage(p, { ...choixProposes(p, cat, ne), ...(armes ? { armes } : {}) }, sourceDeLaGraine, cat, ne);
};
const projete = (p: Bete) => projeterLaBete(p, undefined, cat);
/** Le groupe : un maître et ses bêtes. */
function ouvrir(...betes: Bete[]): { banc: Banc; maitre: string } {
  const maitre = { ...createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'Mage', seed: 1 }), items: [] as ItemInstance[], loadouts: [] };
  const banc = ouvrirLeBanc({ graine: 13, desFixes: true, etat: { party: [maitre] } });
  banc.actions.lancerLaScene(testScene());
  naitreDOffice(banc.getState);
  banc.setState({ possessions: betes.map((p) => ({ ...p, ownerId: maitre.id })) });
  return { banc, maitre: maitre.id };
}
const enJeu = (b: Banc, uid = 'pos-7'): Combatant => porteurParId(b.getState(), uid)!;
const motif = (b: Banc) => b.getState().refus?.raison.motif;

describe('l’Encombrement doublé (VDM 83 l.142-146)', () => {
  const jenken = nee(COMBAT, {}, ['zweihander', 'dague']);
  const charge = (...plus: ItemInstance[]) => {
    const p = { ...jenken, items: [...jenken.items, ...plus] };
    expect(possessionLoadEnc(p, [], cat)).toBe(totalEncumbrance(projete(p), cat));
    return possessionLoadEnc(p, [], cat);
  };

  it('Braun Jenken : 10 au départ, 16 d’une zweihänder de plus, 13 d’une magique', () => {
    expect([charge(), charge(objet('zweihander')), charge(objet('broyeur-d-os'))]).toEqual([10, 16, 13]);
  });

  it('né de sa fiche du Bestiaire, sans maître : 10 au départ, au Mouvement 3 ; ce que l’auteur lui ajoute pèse double', () => {
    const [seul, charge] = [{}, { 'grande-hache': { count: 1 } }].map((inventaire) => spawnEnemy({ ref: COMBAT }, 'pnj', undefined, sourceDeLaGraine, { inventaire }, cat));
    expect([totalEncumbrance(seul, cat), effectiveMovement(seul, cat)]).toEqual([10, 3]);
    expect(totalEncumbrance(charge, cat) - totalEncumbrance(seul, cat)).toBe(2 * itemsEncumbrance([objet('grande-hache')], cat));
  });

  it('le départ d’un autre familier pèse double chez lui, simple chez une bête ordinaire', () => {
    const arme = jenken.items.find((i) => i.trappingId === 'zweihander')!;
    const autre = { ...nee(COMBAT, { uid: 'pos-8' }, []) };
    expect(possessionLoadEnc({ ...autre, items: [...autre.items, arme] }, [], cat) - possessionLoadEnc(autre, [], cat)).toBe(6);
    expect(possessionLoadEnc(beteDe('cheval-de-monte', { uid: 'pos-9', items: [arme] }), [], cat)).toBe(3);
  });

  it('il échange sa zweihänder contre une magique par les gestes d’équipement, et la tient', () => {
    const { banc, maitre } = ouvrir(jenken);
    const donnee = objet('broyeur-d-os');
    banc.setState((s) => ({ party: s.party.map((h) => ({ ...h, items: [donnee] })) }));
    const sienne = jenken.items.find((i) => i.trappingId === 'zweihander')!.uid;
    banc.getState().transmettreLObjet(sienne, maitre);
    banc.getState().transmettreLObjet(donnee.uid, 'pos-7');
    expect(banc.getState().refus).toBeNull();
    const c = enJeu(banc);
    expect(totalEncumbrance(c, cat)).toBe(10);
    expect(c.weapons.map((w) => w.trappingId)).toContain('broyeur-d-os');
    expect(banc.getState().party[0].items!.map((i) => i.uid)).toEqual([sienne]);
  });
});

describe('En flammes sous Empreint d’Aqshy (VDM 83 l.151)', () => {
  const enflammer = (c: Combatant, ctx: Partial<OpsCtx>) =>
    applyOps(c, [{ op: 'condition', id: { id: 'en-flammes' } }], { auteurId: null, idNeuf: idsDeTest, catalogue: cat, ...ctx });
  const sort = (id: string): Partial<OpsCtx> => ({ sourceSpellId: id, source: { kind: 'sort', id } });
  const brulures = (c: Combatant) => sourcesDEtats(c, cat).find((x) => x.key === 'cond:en-flammes')?.stacks ?? 0;

  it.each<[string, Partial<OpsCtx>, number]>([
    ['un feu ordinaire', {}, 0],
    ['un Sort du Domaine du Feu', sort('embrasement'), 0],
    ['le Domaine du Feu lui-même', { sourceSpellId: 'embrasement', source: { kind: 'domaine', id: 'feu' } }, 0],
    ['Feu rose de Tzeentch', sort('feu-rose-de-tzeentch'), 1],
    ['un Sort d’un autre Domaine', sort('comete-de-cassandora'), 1],
  ])('%s : l’État est posé, %#', (_cas, ctx, blessent) => {
    const c = projete(nee(COMBAT));
    enflammer(c, ctx);
    expect(c.conditions.find((e) => e.id === 'en-flammes')?.value).toBe(1);
    expect([pionsQuiBlessent(c, 'en-flammes', cat), brulures(c)]).toEqual([blessent, blessent]);
  });

  it('deux feux mêlés : seul celui de l’autre magie blesse, et l’éteindre l’éteint', () => {
    const c = projete(nee(COMBAT));
    enflammer(c, {});
    enflammer(c, sort('feu-rose-de-tzeentch'));
    expect([c.conditions.find((e) => e.id === 'en-flammes')?.value, brulures(c)]).toEqual([2, 1]);
    retirerLEtat(c, 'en-flammes', 2, cat);
    expect(brulures(c)).toBe(0);
  });

  it.each<[string, () => Combatant]>([
    ['un familier d’un autre Domaine', () => projete(nee(COMBAT, {}, undefined, { domaine: 'mort' }))],
    ['un Personnage qui a le Talent', () => ({ ...createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'T', seed: 1 }), talents: [{ talentId: 'empreint-d-aqshy', times: 1 }] })],
  ])('%s brûle de tout feu', (_cas, faire) => {
    const c = faire();
    enflammer(c, sort('embrasement'));
    expect(brulures(c)).toBe(1);
  });
});

describe('Sans bras, Sans odorat, Sans parole (VDM 12 l.160-173)', () => {
  it('sans bras : aucune arme tenue, sa dague au sac', () => {
    const p = nee(POUVOIR);
    const c = projete({ ...p, learnedTraits: ['sans-bras'] });
    expect([projete(p).weapons.map((w) => w.trappingId), c.weapons.map((w) => w.trappingId).filter(Boolean)]).toEqual([['dague'], []]);
    expect(c.items!.map((i) => i.trappingId)).toEqual(['dague']);
  });

  it('sans parole : il n’incante pas et ne soutient aucun Test de Langue', () => {
    const avec = projete(nee(POUVOIR));
    const sans = projete(nee(POUVOIR, { learnedTraits: ['sans-parole'] }));
    expect([castBlockedBy(avec, 'langue', cat), castBlockedBy(sans, 'langue', cat)]).toEqual([null, 'Sans parole']);
    const langue = { id: 'langue', spec: 'reikspiel', characteristic: 'intelligence' as const, advances: 10 };
    const meneur = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'M', seed: 1 });
    const aidants = (c: Combatant) => aidantsEligibles([meneur, { ...c, skills: [...c.skills, langue] }], meneur, { skill: { id: 'langue', spec: 'reikspiel' } }, undefined, cat).length;
    expect([aidants(avec), aidants(sans)]).toEqual([1, 0]);
  });

  it('sans odorat : l’animal qu’il est ne change en rien d’autre', () => {
    const p = nee(POUVOIR);
    const c = projete({ ...p, learnedTraits: ['sans-odorat'] });
    expect(c.traits!.map((t) => t.id)).toContain('sans-odorat');
    expect({ ...c, traits: [], liveTraits: undefined }).toEqual({ ...projete(p), traits: [], liveTraits: undefined });
  });
});

describe('un familier devant un Rituel de familier (VDM 12 l.151-153)', () => {
  it.each(['creer-un-familier', 'lien-spirituel'])('« %s » lui est refusé, pas à son maître', (id) => {
    const { banc, maitre } = ouvrir(nee(SORTS));
    for (const c of ['pos-7', maitre]) banc.setState((s) => ecrireLePorteur(s, c, (x) => ({ ...x, spells: [id] })));
    const s = banc.getState();
    const sort = garanti(entreeDe('spells', id, s.catalogue), id, 'Rituel');
    expect(refusDuRituel(s, enJeu(banc), sort)).toMatchObject({ motif: 'rituelDUnFamilier' });
    expect(refusDuRituel(s, enJeu(banc, maitre), sort)?.motif).not.toBe('rituelDUnFamilier');
  });

  it('un Rituel à lui se commence sur lui : son maître en paie le composant, sa réserve de Focalisation se vide', () => {
    const { banc } = ouvrir(nee(SORTS));
    banc.setState((s) => ecrireLePorteur(s, 'pos-7', (c) => ({
      ...c, spells: ['impregner-un-baton'], focus: { spell: 'embrasement', dr: 3 }, fortune: 2,
      talents: [...c.talents, { talentId: 'magie-des-arcanes', spec: 'feu', times: 1 }],
      skills: [...c.skills, { id: 'focalisation', spec: 'feu', characteristic: 'force-mentale', advances: 35 }, { id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 35 }],
    })));
    banc.setState((s) => ({ party: s.party.map((h) => ({ ...h, items: [objet('baton-de-combat', 'baton')] })) }));
    expect(enJeu(banc).focus).toBeDefined();
    banc.getState().incanterLeSort('pos-7', 'impregner-un-baton', 'pos-7');
    expect(banc.getState().refus).toBeNull();
    const etape = banc.getState().pendingCascade!;
    expect(etape.participants[etape.cursor]).toMatchObject({ actorId: 'pos-7' });
    chargerSurLeBanc(banc, sauverLeBanc(banc));
    expect([enJeu(banc).focus, banc.getState().party[0].items!.some((i) => i.uid === 'baton')]).toEqual([undefined, false]);
  });

  it.each<[string, string, string[], string[], string[], string[]]>([
    ['le sien d’abord, celui de son maître reste', SORTS, ['baton-du-sac'], ['baton-du-maitre'], [], ['baton-du-maitre']],
    ['le sien seul, son maître n’en a pas', SORTS, ['baton-du-sac'], [], [], []],
    ['celui de son maître, quand son sac n’en a pas', SORTS, [], ['baton-du-maitre'], [], []],
  ])('le composant : %s', (_cas, fiche, dansLeSac, chezLeMaitre, resteAuSac, resteAuMaitre) => {
    const batons = (uids: string[]) => uids.map((uid) => objet('baton-de-combat', uid));
    const p = nee(fiche);
    const { banc } = ouvrir({ ...p, items: [...p.items, ...batons(dansLeSac)] });
    banc.setState((s) => ({
      party: s.party.map((h) => ({ ...h, items: batons(chezLeMaitre) })),
      ...ecrireLePorteur(s, 'pos-7', (c) => ({
        ...c, spells: ['impregner-un-baton'], fortune: 2,
        talents: [...c.talents, { talentId: 'magie-des-arcanes', spec: 'feu', times: 1 }],
        skills: [...c.skills, { id: 'focalisation', spec: 'feu', characteristic: 'force-mentale' as const, advances: 35 }, { id: 'langue', spec: 'magick', characteristic: 'intelligence' as const, advances: 35 }],
      })),
    }));
    banc.getState().incanterLeSort('pos-7', 'impregner-un-baton', 'pos-7');
    expect(banc.getState().refus).toBeNull();
    chargerSurLeBanc(banc, sauverLeBanc(banc));
    const restes = (items: readonly ItemInstance[] | undefined) => (items ?? []).filter((i) => i.trappingId === 'baton-de-combat').map((i) => i.uid);
    expect([restes(banc.getState().possessions[0].items), restes(enJeu(banc).items), restes(banc.getState().party[0].items)]).toEqual([resteAuSac, resteAuSac, resteAuMaitre]);
  });

  it('le composant : ni au sac ni chez son maître, refusé ; au bât d’une bête ordinaire du même maître, refusé', () => {
    const p = nee(SORTS);
    const mulet = beteDe('cheval-de-monte', { uid: 'pos-9', items: [objet('baton-de-combat', 'bat')] });
    const { banc } = ouvrir(p, mulet);
    const s = banc.getState();
    const prix = (payeur: string) => refusDuPrix(s, resoudreLePrix(s, { montant: { brass: 0 }, objets: [{ objet: { id: 'baton-de-combat' }, count: 1 }], payeur: 'heros' }, payeur));
    expect([prix('pos-7'), prix('pos-9')]).toEqual(Array(2).fill(expect.objectContaining({ motif: 'paiementEnObjetsRefuse', stock: 0 })));
  });

  it('en rencontre, il paie de son sac ; la dotation d’une bête qui ne tient pas le sien ne paie rien', () => {
    const { banc, maitre } = ouvrir(nee(COMBAT, {}, ['dague']));
    const nue = banc.getState().ajouterLaPossession({ nature: 'bete', ownerId: maitre, location: { kind: 'avec-son-proprietaire' }, items: [], ref: { id: COMBAT } });
    naitreDOffice(banc.getState);
    banc.setState((s) => ({ battle: { combatants: [...s.party, ...s.possessions.map((p) => projete(p as Bete))], order: [], turn: 0, log: [] } as unknown as typeof s.battle }));
    const s = banc.getState();
    expect(['pos-7', nue].map((id) => s.battle!.combatants.find((c) => c.id === id)!.items!.some((i) => i.trappingId === 'dague'))).toEqual([true, true]);
    const prix = (payeur: string) => refusDuPrix(s, resoudreLePrix(s, { montant: { brass: 0 }, objets: [{ objet: { id: 'dague' }, count: 1 }], payeur: 'heros' }, payeur));
    expect([prix('pos-7'), prix(nue)]).toEqual([null, expect.objectContaining({ motif: 'paiementEnObjetsRefuse', stock: 0 })]);
  });

  it('un prix de deux objets se partage entre son sac et son maître ; l’argent reste à la bourse du maître', () => {
    const p = nee(SORTS);
    const { banc } = ouvrir({ ...p, items: [...p.items, objet('baton-de-combat', 'sien')] });
    banc.setState((s) => ({ party: s.party.map((h) => ({ ...h, items: [objet('baton-de-combat', 'du-maitre')] })) }));
    verserEnBourse(banc.getState, banc.setState, 'pos-7', { gold: 0, silver: 0, brass: 10 });
    const prix = () => resoudreLePrix(banc.getState(), { montant: { brass: 4 }, objets: [{ objet: { id: 'baton-de-combat' }, count: 2 }], payeur: 'heros' }, 'pos-7');
    expect(payerLePrix(banc.getState, banc.setState, prix(), { libelle: fixtureText('essai') })).toBeNull();
    const maitre = banc.getState().party[0];
    expect([toBrass(bourseOf(maitre)), maitre.items!.some((i) => i.uid === 'du-maitre'), banc.getState().possessions[0].items.some((i) => i.uid === 'sien')]).toEqual([6, false, false]);
    expect(refusDuPrix(banc.getState(), prix())).toMatchObject({ motif: 'paiementEnObjetsRefuse', stock: 0 });
  });

  it('le geste d’incanter le dit', () => {
    const p = nee(SORTS);
    const { banc } = ouvrir({ ...p, corps: { ...p.corps, spells: ['creer-un-familier'] } } as Bete);
    expect(gesteDIncantation(banc.getState(), 'pos-7', 'creer-un-familier')?.refus).toMatchObject({ motif: 'rituelDUnFamilier' });
  });
});

describe('les gestes de héros devant une bête', () => {
  it('panoplie, historique et composante : refusés, sans rien écrire', () => {
    const { banc } = ouvrir(nee(COMBAT, {}, ['dague']));
    const set = enJeu(banc).loadouts![0];
    const avant = structuredClone(banc.getState().possessions);
    const g = banc.getState();
    for (const geste of [
      () => g.creerLaPanoplie('pos-7'),
      () => g.garnirLaPanoplie('pos-7', set.id, 'main', null),
      () => g.supprimerLaPanoplie('pos-7', set.id),
      () => g.ecrireLHistorique('pos-7', {}),
      () => g.acheterLaComposante('pos-7', 'embrasement'),
    ]) {
      banc.setState({ refus: null });
      geste();
      expect([motif(banc), geste.toString()]).toEqual(['horsDesPlaces', geste.toString()]);
    }
    expect(banc.getState().possessions).toEqual(avant);
  });

  it('troc et évaluation : l’objet de son sac n’est pas celui d’un héros', () => {
    const p = nee(COMBAT);
    const { banc, maitre } = ouvrir({ ...p, items: [...p.items, objet('bandages', 'du-sac')] });
    banc.setState((s) => ({ party: s.party.map((h) => ({ ...h, items: [objet('bandages', 'du-maitre')] })) }));
    const etal = { entityId: 'etal', stock: [{ id: 'bandages', qty: 1 }], compagnie: banc.getState().compagnieDuGroupe } as unknown as MerchantState;
    const devis = (giveHeroId: string) => devisDeTroc(etal, banc.getState(), { giveHeroId, giveArticle: 'bandages' as DemandeDeTroc['giveArticle'], getStockId: 'bandages' }, (id) => entreeDe('trappings', id, cat), cat).refus;
    expect([devis('pos-7'), devis(maitre)]).toEqual([expect.objectContaining({ motif: 'trocExige', dispo: 0 }), null]);
    const evaluer = (uid: string) => {
      banc.setState({ refus: null });
      banc.getState().evaluerLObjet(uid);
      return motif(banc);
    };
    expect([evaluer('du-sac'), evaluer('du-maitre')]).toEqual(['objetHorsDesHeros', 'nonTentable']);
    banc.setState({ merchant: etal });
    const { marchand } = choixDuMarchand(banc.getState, banc.setState);
    expect(() => marchand.trocCeder('du-sac' as never)).toThrow(/bien cédé/);
    expect(banc.getState().merchant!.troc).toBeUndefined();
    marchand.trocCeder('du-maitre' as never);
    expect(banc.getState().merchant!.troc!.cede).toEqual({ heroId: maitre, article: 'bandages' });
  });

  it('ce qu’elle gagne va à la Bourse de son propriétaire', () => {
    const { banc } = ouvrir(nee(COMBAT));
    verserEnBourse(banc.getState, banc.setState, 'pos-7', { gold: 3, silver: 0, brass: 0 });
    expect(bourseInstanceOf(banc.getState().party[0])?.money).toMatchObject({ gold: 3 });
  });

  it('elle utilise l’objet de son sac : consommé, son effet sur elle, sauvegarde relue', () => {
    const p = nee(COMBAT);
    const { banc } = ouvrir({ ...p, items: [...p.items, objet('delice-de-ranald', 'dose')] });
    banc.getState().utiliserLObjet('dose');
    expect(banc.getState().refus).toBeNull();
    const effets = () => enJeu(banc).activeEffects?.length ?? 0;
    expect([banc.getState().possessions[0].items.some((i) => i.uid === 'dose'), effets() > 0]).toEqual([false, true]);
    const n = effets();
    chargerSurLeBanc(banc, sauverLeBanc(banc));
    expect(effets()).toBe(n);
  });

  it('le bât d’une bête ordinaire n’est pas à elle : l’objet se refuse', () => {
    const { banc } = ouvrir(beteDe('cheval-de-monte', { items: [objet('delice-de-ranald', 'dose')] }));
    banc.getState().utiliserLObjet('dose');
    expect(motif(banc)).toBe('objetHorsDesHeros');
    expect(banc.getState().possessions[0].items.map((i) => i.uid)).toEqual(['dose']);
  });
});

describe('la purge de l’aventure (LDB 23 l.207)', () => {
  it.each<[string, Partial<Bete>]>([
    ['avec le groupe', {}],
    ['laissée à un lieu', { location: { kind: 'au-lieu', ref: { lieu: lieuDeTest('ubersreik') } } }],
  ])('la bête possédée %s y perd les siens', (_cas, plus) => {
    const { banc } = ouvrir(nee(COMBAT, plus));
    const bete = () => laBeteEnJeu(banc.getState(), banc.getState().possessions[0] as Bete);
    const effet = { label: 'Présage (fixture)', bonus: 0, duration: { scale: 'adventure' as const } };
    banc.setState((s) => ecrireLePorteur(s, 'pos-7', (c) => ({ ...c, activeEffects: [effet, { ...effet, label: 'Durable (fixture)', duration: { scale: 'permanent' } }] })));
    expect(bete().activeEffects).toHaveLength(2);
    expect(purgeAdventureEffects(banc.getState, banc.setState)).toHaveLength(1);
    chargerSurLeBanc(banc, sauverLeBanc(banc));
    expect(bete().activeEffects!.map((e) => e.label)).toEqual(['Durable (fixture)']);
  });
});
