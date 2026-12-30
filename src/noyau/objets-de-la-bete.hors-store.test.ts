/**
 * Une bête possédée garde ses objets, ses mutations et sa Corruption d'une rencontre à l'autre et hors d'elle, comme un
 * héros (`REPORT_DE_COMBATTANT`) : sa dotation naît dans son sac (`ouvrirLaNaissanceDeLaBete`), et son chargement n'entre
 * pas en rencontre (`objetsSurElle`). LDB 63 l.19 ; LDB 85 l.245 ; AA 70 l.46 ; MDG 54 l.37 ; #6267 ; #6268
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { fixtureText } from '../i18n/fixtureText';
import { catalogueDeTest, idDeFixtureSousCatalogue, livreDe, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { removeActiveEffects } from '../engine/conditions';
import { detachMutation } from '../engine/corruption';
import { effectiveArmourAt, poserLesBlessures } from '../engine/characteristics';
import { deFixe } from '../engine/dice.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { rapprocherDesMutations } from '../engine/items/usure';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { opsAuxDes } from '../engine/opsAuxDes.testkit';
import { ecrireLeCorpsDeLaBete, estVivante, objetsSurElle, possessionLoadEnc, type Possession } from '../engine/possession';
import { decharger, estCharge, type PouvoirRechargeable } from '../engine/recharge';
import type { Combatant, ItemInstance } from '../engine/types';
import { garanti } from '../lib/garanti';
import { tableTotale } from '../lib/tableTotale';
import { testScene } from '../scenes/test-fixture';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { avanceEtapeCascade } from './cascade.testkit';
import { finalizeBattle } from './combat/finDeCombat';
import { gestesDeLObjet } from './gestesDeLObjet';
import { lotDeLObjet, patchDuTransfert } from './monde/carrier';
import { ecrireLePorteur, inBattleId, laBeteEnJeu, porteurParId } from './monde/combatants';
import { projeterLaBete, spawnEnemy } from './monde/spawn';
import { possessionsEnVue } from './possessionsEnVue';
import { sourceDeLaGraine } from './rollSeam';
import { poserLInventaire } from '../engine/items/pose';

type Bete = Possession & { nature: 'bete' };

const source = { book: 'livre-de-base', page: 1 } as const;
type Creature = NonNullable<LivreDeTest['creatures.json']>[number];
type Trapping = NonNullable<LivreDeTest['trappings.json']>[number];
const creature = (id: string, champs: Partial<Creature>): Creature => ({
  id, type: 'creatures', label: `Bête ${id}`, titre: null, folder: null, source,
  char: { M: 4, 'capacite-de-combat': 25, force: 30, endurance: 30, initiative: 20, agilite: 30, 'force-mentale': 20, B: 12 },
  traits: [], optionals: [], skills: [], talents: [], trappings: [], spells: [], ...champs,
} as Creature);
const trapping = (id: string, champs: Partial<Trapping>): Trapping => ({
  id, type: 'trappings', label: `Objet ${id}`, accord: 'masculin', categorie: 'trapping', subType: null, enc: 2,
  availability: null, qualities: [], price: null, source, ...champs,
} as Trapping);

const vide = catalogueDeTest({});
const [BARDE, TRAITS_DE_JET, LAME, PLAQUE, BALLOT] = ['barde-de-la-fixture', 'traits-de-la-fixture', 'lame-de-la-fixture', 'plaque-de-la-fixture', 'ballot-de-la-fixture']
  .map((id) => idDeFixtureSousCatalogue('trapping', id, undefined, vide));
const DOTEE = 'dotee-de-la-fixture', AUX_DES = 'aux-des-de-la-fixture', MUTANTE = 'mutante-de-la-fixture', EN_ARMURE = 'en-armure-de-la-fixture';
const VEHICULE = 'charrette-de-la-fixture', CORPULENTE = 'corpulence-de-la-fixture', EMACIEE = 'maigreur-de-la-fixture', NEE_EMACIEE = 'nee-maigre-de-la-fixture';
const CORNES = 'cornes-de-la-fixture', TROIS_YEUX = 'yeux-de-la-fixture', TALENT = 'talent-de-la-fixture', TRAIT_MUTANT = 'mutante-nee-de-la-fixture';

const livre = livreDe(catalogueDuBanc());
const cat = catalogueDeTest({
  ...livre,
  'trappings.json': [...livre['trappings.json']!,
    trapping(BARDE, { categorie: 'armor', subType: { id: 'mailles' }, localisation: 'Corps', pa: 3, capabilities: { armureDeMonture: true } }),
    trapping(PLAQUE, { categorie: 'armor', subType: { id: 'mailles' }, localisation: 'Corps', pa: 2 }),
    trapping(TRAITS_DE_JET, { categorie: 'ammunition', subType: { id: 'arc' } }),
    trapping(LAME, { categorie: 'melee', subType: { id: 'base' }, damage: { plusBF: true, flat: 4 }, matiere: 'metal' }),
    trapping(BALLOT, {}),
  ],
  'vehicles.json': [...livre['vehicles.json']!, { id: VEHICULE, type: 'vehicles', label: 'Charrette de la fixture', source, enc: 100, chargement: 80, voies: [{ voie: { id: 'terrestre' } }] }],
  'talents.json': [...livre['talents.json']!, { id: TALENT, type: 'talents', label: 'Talent de la fixture', max: 1, desc: '', source } as never],
  'mutations.json': [...livre['mutations.json']!,
    { id: CORNES, type: 'mutations', label: 'Cornes de la fixture', kind: 'physique', source, passive: [{ op: 'ap', amount: 1 }, { op: 'grantNaturalWeapon', label: 'Cornes', damage: 2 }] },
    { id: TROIS_YEUX, type: 'mutations', label: 'Yeux de la fixture', kind: 'physique', source, passive: [{ op: 'grantTalent', talent: { id: TALENT } }] },
    { id: CORPULENTE, type: 'mutations', label: 'Corpulence de la fixture', kind: 'physique', source, passive: [{ op: 'charMod', characteristic: 'endurance', mod: 10 }] },
    { id: EMACIEE, type: 'mutations', label: 'Maigreur de la fixture', kind: 'physique', source, passive: [{ op: 'charMod', characteristic: 'endurance', mod: -10 }] },
  ] as never,
  'mutationTables.json': [...livre['mutationTables.json']!,
    { id: 'table-de-la-fixture', type: 'mutationTables', label: 'Table de la fixture', die: { n: 1, sides: 2 }, source, entries: [{ id: TROIS_YEUX, min: 1, max: 2 }] },
    { id: 'table-corpulente-de-la-fixture', type: 'mutationTables', label: 'Table corpulente de la fixture', die: { n: 1, sides: 2 }, source, entries: [{ id: CORPULENTE, min: 1, max: 2 }] },
    { id: 'table-maigre-de-la-fixture', type: 'mutationTables', label: 'Table maigre de la fixture', die: { n: 1, sides: 2 }, source, entries: [{ id: EMACIEE, min: 1, max: 2 }] },
  ] as never,
  'traits.json': [...livre['traits.json']!, { id: TRAIT_MUTANT, type: 'traits', label: 'Née mutante', specsSource: 'mutations', source, capabilities: { mutationAtSpawn: 'physique' } } as never],
  'creatures.json': [...livre['creatures.json']!,
    creature(DOTEE, { trappings: [{ id: BARDE }, { id: LAME }, { id: TRAITS_DE_JET, count: { fixed: 5 } }] }),
    creature(AUX_DES, { trappings: [{ id: BARDE }, { id: TRAITS_DE_JET, count: { roll: { n: 1, sides: 10 } } }] }),
    creature(EN_ARMURE, { trappings: [{ id: PLAQUE }] }),
    creature(MUTANTE, { traits: [{ id: TRAIT_MUTANT, arg: CORNES }], corruption: 2 }),
    creature(NEE_EMACIEE, { traits: [{ id: TRAIT_MUTANT, arg: EMACIEE }] }),
  ],
});

const objet = (id: string, etat: Partial<ItemInstance> = {}): ItemInstance =>
  ({ ...garanti(itemFromTrappingById(id, idsDeTest, undefined, undefined, cat), id, 'objet'), equipped: false, ...etat });

let banc: Banc;
let maitre: Combatant;
beforeEach(() => {
  banc = ouvrirLeBanc({ catalogue: cat });
  maitre = combattantDeTest({ id: 'maitre-de-la-fixture', camp: 'groupe', label: 'Maître' });
  banc.setState({ party: [maitre] });
  banc.getState().lancerLaScene(testScene());
});

/** La bête `id` acquise par le maître, née par la couture du jeu, avec `items` dans son sac ; rend son uid. */
const acquerir = (id: string, items: ItemInstance[] = []): string =>
  banc.getState().ajouterLaPossession({ nature: 'bete', ownerId: maitre.id, ref: { id }, location: { kind: 'avec-son-proprietaire' }, items, sansCavalier: true });
const bete = (uid: string) => banc.getState().possessions.find((p) => p.uid === uid) as Bete;
const rencontrer = (uid: string): Combatant => {
  banc.getState().lancerLeCombat('enc-mutants');
  return garanti(inBattleId(banc.getState().battle, uid), uid, 'bête en rencontre');
};
const finir = () => { finalizeBattle(banc.getState, banc.setState); banc.setState({ battle: null, mode: 'exploration' }); };
/** Les Blessures de la possession `uid` au dossier de son maître. */
const auDossier = (uid: string) => possessionsEnVue(banc.getState(), maitre.id).find((b) => b.uid === uid)?.blessures;
const auRepos = (uid: string): Combatant => laBeteEnJeu(banc.getState(), bete(uid));
const ids = (items: readonly ItemInstance[] | undefined) => (items ?? []).map((i) => i.trappingId);
const lUn = (uid: string, id: string) => garanti(bete(uid).items.find((i) => i.trappingId === id), id, 'objet du sac');
const appliquer = (c: Combatant, ops: GameOp[]) =>
  opsAuxDes(c, ops, { auteurId: null, idNeuf: idsDeTest, label: 'Effet de la fixture', defaultUntilTime: banc.getState().gameTime + 60, catalogue: cat }, deFixe(1));

describe('les objets d’une bête possédée (#6267)', () => {
  it('naît avec sa dotation dans son sac, et sa projection est celle de sa fiche', () => {
    const uid = acquerir(DOTEE);
    expect(ids(bete(uid).items)).toEqual([BARDE, LAME, TRAITS_DE_JET]);
    expect(bete(uid).items.every((i) => i.possessionDeDepart === uid)).toBe(true);
    const deLaFiche = spawnEnemy({ ref: DOTEE }, uid, undefined, sourceDeLaGraine, {}, cat);
    const { label: _l, camp: _k, ...c } = projeterLaBete(bete(uid), undefined, cat);
    const { label: _m, camp: _n, ...attendu } = deLaFiche;
    expect(c).toEqual(attendu);
    expect(ecrireLeCorpsDeLaBete(bete(uid), projeterLaBete(bete(uid), undefined, cat), cat)).toBe(bete(uid));
  });

  it('son armure usée le reste hors rencontre et à la suivante ; la pièce qu’elle perd ne revient pas', () => {
    const uid = acquerir(DOTEE);
    const pa = (c: Combatant) => effectiveArmourAt(c, 'corps', cat);
    const c = rencontrer(uid);
    expect(pa(c), 'prémisse : sa barde la protège').toBe(3);
    appliquer(c, [{ op: 'damageWornGear' }]);
    poserLInventaire(c, c.items!.filter((i) => i.trappingId !== LAME));
    finir();
    expect([pa(auRepos(uid)), ids(auRepos(uid).items)]).toEqual([2, [BARDE, TRAITS_DE_JET]]);
    const suivante = rencontrer(uid);
    expect([pa(suivante), ids(suivante.items), suivante.weapons.some((w) => w.trappingId === LAME)]).toEqual([2, [BARDE, TRAITS_DE_JET], false]);
  });

  it('l’arme et l’enchantement d’un Sort lui restent pour leur durée, et s’éteignent à l’échéance hors rencontre', () => {
    const uid = acquerir(DOTEE);
    const c = rencontrer(uid);
    const enMain = (x: Combatant) => x.weapons.filter((w) => w.label === 'Griffe invoquée').length;
    const enchantee = (x: Combatant) => x.items!.find((i) => i.trappingId === LAME)!.enchants?.length ?? 0;
    appliquer(c, [{ op: 'augmentWeapon', addQualities: ['magique'] } as GameOp]);
    appliquer(c, [{ op: 'grantWeapon', label: 'Griffe invoquée', damage: 5, subType: { id: 'base' } } as GameOp]);
    expect([enMain(c), enchantee(c)], 'prémisse').toEqual([1, 1]);
    finir();
    expect([enMain(auRepos(uid)), enchantee(auRepos(uid))]).toEqual([1, 1]);
    const suivante = rencontrer(uid);
    expect([enMain(suivante), enchantee(suivante)]).toEqual([1, 1]);
    finir();
    banc.getState().avancerLHorloge(61);
    expect([enMain(auRepos(uid)), enchantee(auRepos(uid))]).toEqual([0, 0]);
    expect(ids(bete(uid).items)).toEqual([BARDE, LAME, TRAITS_DE_JET]);
  });

  it('ses munitions la suivent en rencontre, son chargement non, qui en sort intact', () => {
    const sac = objet(BALLOT, { uid: 'sac', container: { capacity: 10 } });
    const uid = acquerir(DOTEE, [sac, objet(BALLOT, { uid: 'dedans', inside: 'sac' }), objet(PLAQUE, { uid: 'plaque' })]);
    const avant = structuredClone(bete(uid).items);
    const c = rencontrer(uid);
    expect(ids(c.items)).toEqual([BARDE, LAME, TRAITS_DE_JET]);
    finir();
    expect(bete(uid).items).toEqual(avant);
  });

  it('aux dés posés, la face remplace les seuls objets nés avec elle, et garde l’objet livré', () => {
    banc = ouvrirLeBanc({ catalogue: cat, desFixes: true, etat: { party: [maitre] } });
    const uid = acquerir(AUX_DES, [objet(BALLOT, { uid: 'livre', equipped: true })]);
    const { pendingCascade } = banc.getState();
    const graine = garanti(pendingCascade?.participants[0].de?.forcedRoll, uid, 'dé de la dotation');
    const fleches = () => lUn(uid, TRAITS_DE_JET).qty;
    expect(fleches(), 'née à sa graine').toBe(graine);
    const face = graine === 10 ? 1 : graine + 1;
    avanceEtapeCascade(banc.getState, () => face);
    expect([banc.getState().pendingCascade, fleches(), ids(bete(uid).items)]).toEqual([null, face, [BALLOT, BARDE, TRAITS_DE_JET]]);
  });

  it('un transfert en rencontre, d’un objet sur elle comme de son chargement : ni perte ni doublon', () => {
    const uid = acquerir(DOTEE, [objet(BALLOT, { uid: 'charge' }), objet(BALLOT, { uid: 'reste' })]);
    const duHeros = objet(BALLOT, { uid: 'du-heros' });
    banc.setState({ party: [{ ...maitre, items: [duHeros] }] });
    rencontrer(uid);
    const lame = lUn(uid, LAME).uid;
    const passer = (de: string, vers: string, objetUid: string) => {
      const s = banc.getState();
      const porteur = de === uid ? bete(uid).items : s.party[0].items!;
      banc.setState(patchDuTransfert(s, [{ de, vers, lot: lotDeLObjet(porteur, objetUid) }], cat, { libelle: fixtureText('essai') }).patch);
    };
    const ou = () => [bete(uid).items.map((i) => i.uid).filter((x) => !x.includes('-fiche-') || x === lame), banc.getState().party[0].items!.map((i) => i.uid)];
    passer(uid, maitre.id, 'charge');
    expect(ou()).toEqual([['reste', lame], ['du-heros', 'charge']]);
    passer(uid, maitre.id, lame);
    expect(porteurParId(banc.getState(), uid)!.items!.map((i) => i.trappingId)).toEqual([BARDE, TRAITS_DE_JET]);
    passer(maitre.id, uid, 'du-heros');
    expect(porteurParId(banc.getState(), uid)!.items!.map((i) => i.trappingId), 'l’objet reçu va au chargement').toEqual([BARDE, TRAITS_DE_JET]);
    finir();
    expect(ou()).toEqual([['reste', 'du-heros'], ['charge', lame]]);
  });

  it('l’arme invoquée avant un transfert en rencontre s’éteint avec son Sort, sans reste au chargement', () => {
    const uid = acquerir(DOTEE, [objet(BALLOT, { uid: 'charge' })]);
    appliquer(rencontrer(uid), [{ op: 'grantWeapon', label: 'Griffe invoquée', damage: 5, subType: { id: 'base' } } as GameOp]);
    banc.setState(patchDuTransfert(banc.getState(), [{ de: uid, vers: maitre.id, lot: lotDeLObjet(bete(uid).items, 'charge') }], cat, { libelle: fixtureText('essai') }).patch);
    expect(bete(uid).items.filter((i) => i.conjured), 'prémisse : sa possession tient l’arme invoquée').toHaveLength(1);
    removeActiveEffects(garanti(inBattleId(banc.getState().battle, uid), uid, 'bête en rencontre'), (e) => !!e.conjuredSet, [], cat);
    finir();
    expect(ids(bete(uid).items)).toEqual([BARDE, LAME, TRAITS_DE_JET]);
  });

  it('sa dotation ne pèse pas sur sa charge, un objet chargé si', () => {
    const charge = objet(BALLOT, { uid: 'charge' });
    const [vide, chargee] = [acquerir(DOTEE), acquerir(DOTEE, [charge])].map((uid) => possessionLoadEnc(bete(uid), [], cat));
    expect(lUn(banc.getState().possessions[0].uid, LAME).enc, 'prémisse : une pièce de sa dotation a un Encombrement').toBeGreaterThan(0);
    expect([vide, chargee]).toEqual([0, charge.enc]);
  });

  it('ne porte pas l’armure d’une personne ; l’armure de monture et la selle, si, et la première la protège', () => {
    const selle = objet(BALLOT, { uid: 'selle' });
    const uid = acquerir(MUTANTE, [objet(PLAQUE, { uid: 'plaque' }), objet(BARDE, { uid: 'barde' }), selle]);
    const nue = effectiveArmourAt(auRepos(uid), 'corps', cat);
    for (const x of ['plaque', 'barde', 'selle']) banc.getState().equiperLObjet(x, true);
    expect(banc.getState().refus?.raison).toMatchObject({ motif: 'armureNeVaPas' });
    expect(bete(uid).items.map((i) => [i.uid, i.equipped])).toEqual([['plaque', false], ['barde', true], ['selle', true]]);
    expect(effectiveArmourAt(rencontrer(uid), 'corps', cat)).toBe(nue + 3);
  });

  it.each([
    ['bete', { plaque: 'armureNeVaPas', lame: 'armureNeVaPas', barde: null, selle: null, nee: null }],
    ['serviteur', { plaque: null, lame: null, barde: null, selle: null, nee: null }],
  ] as const)('l’offre « porter » d’une possession (%s) rend le verdict du geste', (nature, attendu) => {
    const sac = [objet(PLAQUE, { uid: 'plaque' }), objet(LAME, { uid: 'lame' }), objet(BARDE, { uid: 'barde' }), objet(BALLOT, { uid: 'selle' })];
    const uid = banc.getState().ajouterLaPossession({ nature, ownerId: maitre.id, ref: { id: EN_ARMURE }, location: { kind: 'avec-son-proprietaire' }, items: sac });
    const items = () => garanti(banc.getState().possessions.find((p) => p.uid === uid), uid, 'possession').items;
    const nee = garanti(items().find((i) => i.possessionDeDepart === uid), uid, 'pièce née avec elle').uid;
    banc.getState().equiperLObjet(nee, false);
    const verdicts = tableTotale(Object.keys(attendu) as (keyof typeof attendu)[], (cle) => {
      const x = cle === 'nee' ? nee : cle;
      const offre = gestesDeLObjet(banc.getState(), uid, x)!.porter;
      banc.setState({ refus: null });
      banc.getState().equiperLObjet(x, true);
      const geste = banc.getState().refus?.raison ?? null;
      expect(items().find((i) => i.uid === x)?.equipped, cle).toBe(geste === null);
      banc.getState().equiperLObjet(x, false);
      if (offre) expect(offre.refus, cle).toEqual(geste);
      return geste?.motif ?? null;
    });
    expect(verdicts).toEqual(attendu);
  });

  it('l’armure de personne née avec elle, ôtée, se remet', () => {
    const uid = acquerir(EN_ARMURE);
    const plaque = lUn(uid, PLAQUE).uid;
    banc.getState().equiperLObjet(plaque, false);
    expect(effectiveArmourAt(auRepos(uid), 'corps', cat)).toBe(0);
    banc.getState().equiperLObjet(plaque, true);
    expect(effectiveArmourAt(auRepos(uid), 'corps', cat)).toBe(2);
  });
});

describe('l’ouverture de l’interlude rend leurs usages par aventure aux objets des possessions (DPG 34 l.219 ; #6267)', () => {
  const pouvoir: PouvoirRechargeable = { src: { kind: 'objet', id: BALLOT }, recharge: { aventure: true } };
  const depense = (uid: string, id = BALLOT): ItemInstance => {
    const it = objet(id, { uid });
    decharger(it, pouvoir, banc.getState().gameTime);
    return it;
  };

  it.each([
    ['le chargement d’une bête', () => acquerir(DOTEE, [depense('objet')])],
    ['une bête, sur elle', () => {
      const uid = acquerir(DOTEE, [depense('objet', BARDE)]);
      banc.getState().equiperLObjet('objet', true);
      return uid;
    }],
    ['un serviteur', () => banc.getState().ajouterLaPossession({ nature: 'serviteur', ownerId: maitre.id, ref: { id: DOTEE }, location: { kind: 'avec-son-proprietaire' }, items: [depense('objet')] })],
    ['un véhicule', () => banc.getState().ajouterLaPossession({ nature: 'vehicule', ownerId: maitre.id, vehicleId: VEHICULE, location: { kind: 'avec-son-proprietaire' }, items: [depense('objet')] })],
  ] as const)('%s', (cas, poser) => {
    const uid = poser();
    const { gameTime } = banc.getState();
    const porteur = () => garanti(banc.getState().possessions.find((p) => p.uid === uid), uid, 'possession');
    const range = () => garanti(porteur().items.find((i) => i.uid === 'objet'), cas, 'objet');
    const p = porteur();
    expect([estCharge(range(), pouvoir, gameTime), estVivante(p) && objetsSurElle(p, cat).includes(range())], 'prémisse').toEqual([false, cas === 'une bête, sur elle' || cas === 'un serviteur']);
    banc.getState().ouvrirLInterlude(1);
    expect(banc.getState().interlude, 'prémisse : l’interlude est ouvert').toBeTruthy();
    expect(estCharge(range(), pouvoir, gameTime)).toBe(true);
  });
});

describe('les mutations et la Corruption d’une bête possédée (#6268)', () => {
  const mutations = (c: Combatant) => (c.mutations ?? []).map((m) => m.id);
  const talents = (c: Combatant) => c.talents.filter((x) => x.talentId === TALENT).map((x) => x.times);
  const MUTER = { op: 'rollMutation', table: { id: 'table-de-la-fixture' } } as unknown as GameOp;

  it('la mutation permanente gagnée en rencontre, son Talent et sa Corruption lui restent', () => {
    const uid = acquerir(DOTEE);
    const c = rencontrer(uid);
    appliquer(c, [{ ...MUTER, duration: 'permanent' } as GameOp]);
    c.corruption = 1;
    expect([mutations(c), talents(c)], 'prémisse').toEqual([[TROIS_YEUX], [1]]);
    finir();
    for (const x of [auRepos(uid), rencontrer(uid)]) expect([mutations(x), talents(x), x.corruption]).toEqual([[TROIS_YEUX], [1], 1]);
  });

  it.each([
    ['monte', CORPULENTE, 'table-corpulente-de-la-fixture', 1],
    ['baisse', EMACIEE, 'table-maigre-de-la-fixture', -1],
  ] as const)('la mutation qui %s son maximum de Blessures, gagnée blessée en rencontre, garde ses Blessures et leur maximum', (_sens, mutation, table, signe) => {
    const uid = acquerir(DOTEE);
    const c = rencontrer(uid);
    const avant = c.wounds.max;
    poserLesBlessures(c, { ...c.wounds, current: 5 });
    appliquer(c, [{ op: 'rollMutation', table: { id: table }, duration: 'permanent' } as unknown as GameOp]);
    const { current, max } = c.wounds;
    expect(mutations(c), 'prémisse').toEqual([mutation]);
    expect(Math.sign(max - avant), 'prémisse : le sens du maximum').toBe(signe);
    expect(current, 'prémisse : elle est blessée').toBeLessThan(max);
    finir();
    expect(auDossier(uid)).toMatchObject({ current, max });
    for (const x of [auRepos(uid), rencontrer(uid)]) {
      expect(mutations(x)).toEqual([mutation]);
      expect(x.wounds).toMatchObject({ current, max });
    }
  });

  it.each(['bete', 'serviteur'] as const)('née (%s) d’une fiche dont la mutation baisse son maximum de Blessures, elle se lit à ce maximum', (nature) => {
    const naitre = (id: string) => banc.getState().ajouterLaPossession({ nature, ownerId: maitre.id, ref: { id }, location: { kind: 'avec-son-proprietaire' }, items: [] });
    const [uid, saine] = [naitre(NEE_EMACIEE), naitre(EN_ARMURE)];
    const lue = garanti(porteurParId(banc.getState(), uid), uid, 'porteur');
    const { current, max } = lue.wounds;
    expect(mutations(lue)).toEqual([EMACIEE]);
    expect(max).toBeLessThan(garanti(auDossier(saine), saine, 'Blessures en vue').max);
    expect([current, auDossier(uid)]).toEqual([max, expect.objectContaining({ current: max, max })]);
  });

  it('née mutante : une fois sa mutation, à sa Corruption de fiche ; détachée, elle ne revient pas', () => {
    const uid = acquerir(MUTANTE);
    const etat = (c: Combatant) => [mutations(c), effectiveArmourAt(c, 'corps', cat), c.weapons.filter((w) => w.label === 'Cornes').length, c.corruption, c.wounds];
    const c = rencontrer(uid);
    const nee = structuredClone(etat(c));
    expect(nee.slice(0, 4), 'prémisse').toEqual([[CORNES], 1, 1, 2]);
    finir();
    expect(etat(auRepos(uid))).toEqual(nee);
    banc.setState(ecrireLePorteur(banc.getState(), uid, (h) => {
      const x = { ...structuredClone(h), corruption: 0 };
      rapprocherDesMutations(x, () => detachMutation(x, x.mutations![0]), [], cat);
      return x;
    }));
    for (const x of [auRepos(uid), rencontrer(uid)]) expect(etat(x).slice(0, 4)).toEqual([[], 0, 0, 0]);
  });

  it('la mutation d’un Sort dure le temps du Sort, une fois, et se détache à l’échéance hors rencontre', () => {
    const uid = acquerir(DOTEE);
    appliquer(rencontrer(uid), [MUTER]);
    finir();
    expect([mutations(auRepos(uid)), talents(auRepos(uid))]).toEqual([[TROIS_YEUX], [1]]);
    banc.getState().avancerLHorloge(61);
    expect([mutations(auRepos(uid)), talents(auRepos(uid))]).toEqual([[], []]);
    expect(mutations(rencontrer(uid))).toEqual([]);
  });
});
