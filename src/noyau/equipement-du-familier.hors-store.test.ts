/**
 * #7465 — l'équipement du familier créé : ses Possessions de départ (son armure, sa dague, son grimoire, et jusqu'à deux
 * armes choisies) naissent dans son sac, leur seule maison ; il les tient en combat, à sa Force tirée, et ce qu'il y perd,
 * y abîme ou y cède ne revient pas. Une bête ordinaire garde ses armes de fiche, et son bât hors de la rencontre. VDM 83 l.136-146
 */
import { describe, expect, it } from 'vitest';
import { collectionDuCatalogue, entreeDe } from '../data/schemas/catalogue/catalogue';
import { bonus, effectiveChar } from '../engine/characteristics';
import { createHero } from '../engine/character';
import { resolveMelee } from '../engine/toucheResolue';
import { resolveCritique } from '../engine/critical';
import {
  deFixe,
  desDe,
} from '../engine/dice.testkit';
import { neAuxFaces } from './naissances.testkit';
import { sourceDeLaGraine } from './rollSeam';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { armuresSousLesRegles, recomputeLoadout } from '../engine/items/armesDuPorteur';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { loadoutCreate, loadoutSetSlot } from '../engine/items/lots';
import { AUCUNE_ARME, choixParDefaut, choixProposes, emplacementDeNaissance, naitreEnPersonnage } from '../engine/naissanceDuFamilier';
import { applyOps } from '../engine/ops';
import { ecrireLeCorpsDeLaBete, type Possession, type PossessionVivante } from '../engine/possession';
import type { Combatant, ItemInstance } from '../engine/types';
import { garanti } from '../lib/garanti';
import { composerLeJeu } from '../hote/catalogue';
import { testScene } from '../scenes/scene.testkit';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { avanceEtapeCascade, draineCascade, naitreDOffice } from './cascade.testkit';
import { applyLeafOps } from './effets/ops';
import { applyCriticalToTarget } from './combat/critique';
import { finalizeBattle } from './combat/victoire';
import { ecrireLesPorteurs } from './monde/carrier';
import { inBattleId } from './monde/combatants';
import { laBeteHorsRencontre, projeterLaBete } from './monde/spawn';
import type { CascadeStep } from './pendings/cascade';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';

type Bete = Possession & { nature: 'bete' };

const cat = catalogueDuBanc();
const COMBAT = 'familier-de-combat';
const FEU = { domaine: 'feu' };
/** VDM 83 l.138 */
const GROUPES = ['base', 'deux-mains', 'fleau', 'escrime', 'parade'];

const beteDe = (id: string, plus: Partial<Bete> = {}): Bete =>
  ({ uid: 'pos-7', nature: 'bete', ownerId: 'maitre', location: { kind: 'avec-son-proprietaire' }, items: [], ref: { id }, ...plus }) as Bete;
const objet = (id: string, uid = `sac-${id}`): ItemInstance => garanti(itemFromTrappingById(id, () => uid, undefined, undefined, cat), id, 'objet');
const nee = (id: string, armes: string[] | undefined, des = sourceDeLaGraine): Bete =>
  naitreEnPersonnage(beteDe(id), { ...choixProposes(beteDe(id), cat, FEU), ...(armes ? { armes } : {}) }, des, cat, FEU);
const projete = (p: PossessionVivante) => projeterLaBete(p, undefined, cat);
const sac = (p: Bete) => p.items.map((i) => i.trappingId);
/** Les armes du sac de `p`, dans l'ordre. */
const armesDuSac = (p: Bete) => p.items.filter((i) => i.kind === 'melee').map((i) => i.trappingId);
const portes = (c: Combatant) => (c.items ?? []).map((i) => i.trappingId).sort();
/** Les armes que tiennent les sets de `c`, chacune par son objet. */
const enPanoplie = (c: Combatant) => [...new Set((c.loadouts ?? []).flatMap((s) => [s.main, s.secondaire]))]
  .flatMap((uid) => c.items?.find((i) => i.uid === uid)?.trappingId ?? []).sort();
const ARMURE = ['brassards', 'heaume', 'jambieres-d-acier', 'plastron'];

function ouvrir(): Banc {
  const maitre = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'sorcier', label: 'Mage', seed: 1 });
  const banc = ouvrirLeBanc({ graine: 13, desFixes: true, etat: { party: [maitre] } });
  banc.actions.lancerLaScene(testScene());
  naitreDOffice(banc.getState);
  banc.setState({ possessions: [] });
  applyLeafOps(banc.getState, banc.setState, maitre, { type: 'ops', on: 'caster', ops: [{ op: 'naitreLeFamilier', creation: { creature: { id: COMBAT }, domain: { id: 'feu' }, traits: [] } }] },
    { idNeuf: idsDeTest, auteurId: maitre.id });
  return banc;
}
const etape = (b: Banc): CascadeStep | undefined => { const p = b.getState().pendingCascade; return p?.participants[p.cursor]; };
const choisir = (b: Banc, cle: string) => avanceEtapeCascade(b.getState, () => undefined, () => cle);
const familier = (b: Banc): Bete => garanti(b.getState().possessions.find((p): p is Bete => p.nature === 'bete'), 'familier', 'Possession');
/** Naît aux armes `armes`, une par étape d'arme, tout autre choix gardé à son défaut ; rend les étapes d'arme vues. */
function naitreAux(banc: Banc, armes: string[]): CascadeStep[] {
  choisir(banc, 'rien');
  choisir(banc, 'choisir');
  const vues: CascadeStep[] = [];
  while (etape(banc)?.kind === 'choixDeNaissance') {
    const e = etape(banc)!;
    if (e.options!.some((o) => o.key === AUCUNE_ARME)) vues.push(e);
    choisir(banc, e.options!.some((o) => o.key === AUCUNE_ARME) ? armes[vues.length - 1] : e.defaultChoice!);
  }
  draineCascade(banc.getState);
  return vues;
}

describe('jusqu’à deux armes à la naissance (VDM 83 l.138)', () => {
  it.each<[string, string[], string[]]>([
    ['aucune : une seule étape', [AUCUNE_ARME], []],
    ['une, puis rien de plus', ['fleau', AUCUNE_ARME], ['fleau']],
    ['deux', ['rapiere', 'main-gauche'], ['rapiere', 'main-gauche']],
    ['la même deux fois', ['dague', 'dague'], ['dague', 'dague']],
  ])('%s', (_cas, choisies, attendues) => {
    const banc = ouvrir();
    expect(naitreAux(banc, choisies)).toHaveLength(choisies.length);
    expect(armesDuSac(familier(banc))).toEqual(attendues);
    expect(sac(familier(banc)).sort()).toEqual([...ARMURE, ...attendues].sort());
    expect(new Set(familier(banc).items.map((i) => i.uid)).size).toBe(ARMURE.length + attendues.length);
    expect(familier(banc).items.filter((i) => !i.possessionDeDepart)).toEqual([]);
  });

  it('n’offre que des armes des cinq Groupes, chacun servi, non magiques et vendues ; chacune dit son Groupe et ses Dégâts', () => {
    const [{ options, label }] = naitreAux(ouvrir(), [AUCUNE_ARME]);
    const armes = options!.slice(1).map((o) => ({ ...o, fiche: entreeDe('trappings', o.key, cat)! }));
    expect(label).toBe('Familier de combat : arme');
    expect(new Set(armes.map((a) => a.fiche.subType?.id))).toEqual(new Set(GROUPES));
    const magiques = new Set<string>(collectionDuCatalogue('qualities', cat).filter((q) => q.capabilities?.objetMagique).map((q) => q.id));
    expect(armes.filter((a) => a.fiche.qualities.some((q) => magiques.has(q.id)) || a.fiche.sizeFor || a.fiche.reserveeA)).toEqual([]);
    expect(armes.filter((a) => a.fiche.availability === null || a.fiche.availability === 'exotique')).toEqual([]);
    expect(new Set(armes.map((a) => a.key)).size).toBe(armes.length);
    expect(armes.find((a) => a.key === 'zweihander')).toMatchObject({ label: 'Zweihänder', detail: 'Deux-mains, Dégâts +BF+5' });
  });

  it('garder les choix proposés : les armes que la fiche imprime, dites avant de choisir (VDM 82 l.66)', () => {
    const banc = ouvrir();
    choisir(banc, 'rien');
    expect(etape(banc)!.options![0].detail).toMatch(/Armes : Zweihänder, Dague$/);
    choisir(banc, 'garder');
    draineCascade(banc.getState);
    expect(armesDuSac(familier(banc))).toEqual(['zweihander', 'dague']);
  });

  it('refuse une troisième arme, une arme d’un autre Groupe, une magique, et toute arme à l’espèce qui n’en choisit pas', () => {
    for (const armes of [['dague', 'dague', 'dague'], ['arc'], ['hallebarde'], ['silence']]) expect(() => nee(COMBAT, armes), armes.join()).toThrow(/Naissance du familier/);
    expect(() => nee('familier-de-sorts', ['dague'])).toThrow(/Naissance du familier/);
    expect(emplacementDeNaissance(beteDe('familier-de-sorts'), [], cat, FEU)!.options).not.toContain(AUCUNE_ARME);
  });
});

describe('portées en combat, à la place de celles de la fiche (VDM 83 l.138-140)', () => {
  it.each([[[]], [['fleau']], [['rapiere', 'main-gauche']], [['grande-hache', 'dague']], [['dague', 'dague']]])('%j : elles seules, et l’armure de plates une fois', (armes) => {
    const c = projete(nee(COMBAT, armes));
    expect(portes(c)).toEqual([...ARMURE, ...armes].sort());
    expect(enPanoplie(c)).toEqual([...new Set(armes)].sort().flatMap((a) => armes.filter((x) => x === a)));
    expect(c.traits!.filter((t) => t.id === 'arme' || t.id === 'armure')).toEqual([]);
    expect([c.armour.tete, c.armour.corps, c.armour.brasG, c.armour.jambeD]).toEqual([2, 2, 2, 2]);
    if (!armes.length) expect(c.weapons.map((w) => w.label)).toEqual(['Mains nues']);
  });

  it.each([['à la Force la plus basse', () => 1], ['à la plus haute', (sides: number) => sides]])('le coup joué porte ses Dégâts, %s', (_cas, face) => {
    const c = projete(neAuxFaces(face, (des) => nee(COMBAT, ['fleau'], des)));
    const [arme] = c.weapons;
    expect(arme).toMatchObject({ trappingId: 'fleau', damage: { plusBF: true, flat: 5 } });
    const cible = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'Cible', seed: 1 });
    const coup = resolveMelee(c, cible, arme, desDe(deFixe(5)), { defense: 'aucune' }, cat);
    expect(coup.hit).toBe(true);
    expect(coup.damage).toBe(bonus(effectiveChar(c, 'force', cat)) + 5 + coup.netSL!);
  });

  it.each([['familier-de-sorts', ['dague', 'grimoire']], ['familier-de-pouvoir', ['dague']]])('%s : ce que donne sa fiche naît dans son sac, sa dague à sa Force tirée (VDM 83 l.138-140)', (id, attendus) => {
    for (const face of [() => 1, (sides: number) => sides]) {
      const p = neAuxFaces(face, (des) => nee(id, undefined, des));
      const c = projete(p);
      expect([sac(p).sort(), portes(c), enPanoplie(c)]).toEqual([attendus, attendus, ['dague']]);
      expect(p.items.every((i) => i.possessionDeDepart)).toBe(true);
      expect(c.weapons).toHaveLength(1);
      expect(c.weapons[0].damage).toMatchObject({ plusBF: true, flat: 2 });
    }
  });

  it('une arme quitte son sac, une autre y entre : il ne tient que la seconde, magique comprise (VDM 83 l.146)', () => {
    const p = nee(COMBAT, ['dague']);
    for (const q of [p, ecrireLeCorpsDeLaBete(p, projete(p), cat)]) {
      const c = projete({ ...q, items: [...q.items.filter((i) => i.trappingId !== 'dague'), objet('silence')] });
      expect([enPanoplie(c), c.weapons.map((w) => w.trappingId)]).toEqual([['silence'], ['silence']]);
    }
  });

  it.each([COMBAT, 'familier-de-pouvoir', 'familier-de-sorts'])('%s au sac vide : mains nues, sans armure', (id) => {
    const c = projete({ ...nee(id, undefined), items: [] });
    expect([c.items ?? [], c.weapons.map((w) => w.label), Object.values(c.armour).filter(Boolean)]).toEqual([[], ['Mains nues'], []]);
    expect(c.traits!.filter((t) => t.id === 'arme' || t.id === 'armure')).toEqual([]);
  });

  it('fondue en une armure d’une pièce, son armure reste de départ ; mêlée d’une pièce acquise, non (LDB 63 l.93-101)', () => {
    const regle = composerLeJeu({ regles: { 'armure-regles-rapides': true } });
    const pieces = nee(COMBAT, []).items;
    const fonte = (items: readonly ItemInstance[]) => armuresSousLesRegles(items, regle).map((i) => [i.trappingId, i.possessionDeDepart]);
    expect(fonte(pieces)).toEqual([['armure-lourde', 'pos-7']]);
    expect(fonte([...pieces.slice(1), objet(pieces[0].trappingId!)])).toEqual([['armure-lourde', undefined]]);
  });

  it('entre en rencontre avec elles, et une sauvegarde relue les garde', () => {
    const banc = ouvrir();
    naitreAux(banc, ['rapiere', 'main-gauche']);
    const avant = structuredClone(familier(banc));
    chargerSurLeBanc(banc, sauverLeBanc(banc));
    expect(familier(banc)).toEqual(avant);
    expect(enPanoplie(laBeteHorsRencontre(familier(banc), banc.getState().catalogue))).toEqual(['main-gauche', 'rapiere']);
    banc.getState().lancerLeCombat('enc-mutants');
    expect(enPanoplie(inBattleId(banc.getState().battle!, familier(banc).uid)!)).toEqual(['main-gauche', 'rapiere']);
  });
});

describe('ses objets n’ont qu’une maison, son sac', () => {
  /** Le familier de combat aux armes `armes`, en rencontre et au Turn, à côté de son maître. */
  function enCombat(armes = ['fleau']): Banc {
    const banc = ouvrir();
    naitreAux(banc, armes.length < 2 ? [...armes, AUCUNE_ARME] : armes);
    rencontrer(banc);
    return banc;
  }
  function rencontrer(banc: Banc): void {
    banc.getState().lancerLeCombat('enc-mutants');
    const b = banc.getState().battle!;
    banc.setState({ mode: 'battle', pendingRoundStart: null, battle: { ...b, action: null, turn: b.order.indexOf(familier(banc).uid) } });
  }
  const copie = (b: Banc) => garanti(inBattleId(b.getState().battle!, familier(b).uid), 'familier', 'copie de combat');
  const finir = (b: Banc) => { finalizeBattle(b.getState, b.setState); b.setState({ battle: null, mode: 'exploration' }); };
  const auSol = (b: Banc) => Object.entries(b.getState().objetsAuSol);
  /** Où est l'objet `uid` : au sol, chez son familier, chez son maître. */
  const ouEst = (b: Banc, uid: string) => [
    ...auSol(b).flatMap(([, lot]) => lot).filter((i) => i.uid === uid).map(() => 'sol'),
    ...familier(b).items.filter((i) => i.uid === uid).map(() => 'familier'),
    ...b.getState().party.flatMap((h) => h.items ?? []).filter((i) => i.uid === uid).map(() => 'maître'),
  ];
  const armeDe = (b: Banc, id: string) => garanti(familier(b).items.find((i) => i.trappingId === id), id, 'arme').uid;
  /** Un Choc au bras lui fait lâcher son arme (LDB 18). */
  const desarmer = (b: Banc) => {
    applyCriticalToTarget(copie(b), 'brasD', 0, [], b.setState, { prerolled: resolveCritique('ldb', copie(b), 'brasD', { forcedRoll: 5 }), get: b.getState });
    draineCascade(b.getState);
  };

  it('désarmé en combat : après lui, l’arme gît au sol et là seulement, et se ramasse', () => {
    const banc = enCombat();
    const uid = armeDe(banc, 'fleau');
    desarmer(banc);
    expect(copie(banc).items!.some((i) => i.uid === uid)).toBe(false);
    finir(banc);
    expect(ouEst(banc, uid)).toEqual(['sol']);
    expect(enPanoplie(laBeteHorsRencontre(familier(banc), cat))).toEqual([]);
    banc.setState({ partyPos: { ...banc.getState().scene!.entities.find((e) => e.id === auSol(banc)[0][0])!.pos! } });
    banc.getState().ramasserLObjet(auSol(banc)[0][0], uid);
    expect(ouEst(banc, uid)).toEqual(['maître']);
  });

  it('désarmé puis tué en combat : l’arme gît au sol et là seulement', () => {
    const banc = enCombat();
    const uid = armeDe(banc, 'fleau');
    desarmer(banc);
    copie(banc).dead = true;
    finir(banc);
    expect([ouEst(banc, uid), familier(banc).destroyed]).toEqual([['sol'], true]);
  });

  it('désarmé, il la reprend en combat : chez lui une fois, dans sa copie comme dans son sac', () => {
    const banc = enCombat();
    const uid = armeDe(banc, 'fleau');
    desarmer(banc);
    banc.setState({ battle: { ...banc.getState().battle!, turn: banc.getState().battle!.order.indexOf(familier(banc).uid), acted: false } });
    banc.getState().ramasserLObjet(auSol(banc)[0][0], uid);
    expect([ouEst(banc, uid), copie(banc).items!.filter((i) => i.uid === uid)]).toEqual([['familier'], [expect.objectContaining({ trappingId: 'fleau', possessionDeDepart: familier(banc).uid })]]);
    finir(banc);
    expect(ouEst(banc, uid)).toEqual(['familier']);
  });

  it('posée par lui à son Turn : au sol aussitôt, partout, et encore après le combat', () => {
    const banc = enCombat();
    const uid = armeDe(banc, 'fleau');
    banc.jouerLaCase('depot', { itemUid: uid });
    expect([ouEst(banc, uid), copie(banc).items!.some((i) => i.uid === uid), enPanoplie(copie(banc))]).toEqual([['sol'], false, []]);
    finir(banc);
    expect(ouEst(banc, uid)).toEqual(['sol']);
    rencontrer(banc);
    expect(copie(banc).items!.some((i) => i.uid === uid)).toBe(false);
  });

  it('un geste d’objet en combat n’écrit que ses objets : la Focalisation de sa copie n’entre pas dans son corps', () => {
    const banc = enCombat();
    copie(banc).focus = { spellId: 'projectile', dr: 3 } as never;
    banc.setState(ecrireLesPorteurs(banc.getState(), { [familier(banc).uid]: (items) => items.slice(1) }, cat));
    expect(familier(banc).corps!.focus).toBeUndefined();
    expect(familier(banc).items).toEqual(copie(banc).items);
  });

  it('le set qu’il a en main le reste, d’un combat à l’autre et sauvegarde relue, comme un héros (LDB 14 l.136)', () => {
    const banc = enCombat(['fleau', 'dague']);
    const enMain = (c: Combatant) => c.weapons.map((w) => w.trappingId);
    expect(enMain(copie(banc))).toEqual(['fleau']);
    const autre = { id: loadoutCreate(copie(banc)) };
    loadoutSetSlot(copie(banc), autre.id, 'main', armeDe(banc, 'dague'), cat);
    recomputeLoadout(copie(banc), cat);
    const sets = structuredClone(copie(banc).loadouts);
    finir(banc);
    chargerSurLeBanc(banc, sauverLeBanc(banc));
    const c = laBeteHorsRencontre(familier(banc), banc.getState().catalogue);
    expect([enMain(c), c.loadouts, c.activeLoadoutId]).toEqual([['dague'], sets, autre.id]);
    rencontrer(banc);
    expect(enMain(copie(banc))).toEqual(['dague']);
  });

  it('sa dague cédée à son maître n’est plus chez lui, ni au combat suivant', () => {
    const banc = enCombat(['fleau', 'dague']);
    finir(banc);
    const uid = armeDe(banc, 'dague');
    banc.getState().transmettreLObjet(uid, banc.getState().party[0].id);
    expect(ouEst(banc, uid)).toEqual(['maître']);
    rencontrer(banc);
    expect([enPanoplie(copie(banc)), copie(banc).items!.some((i) => i.uid === uid)]).toEqual([['fleau'], false]);
  });

  it('son armure abîmée en combat le reste au combat suivant, et une sauvegarde relue la garde', () => {
    const banc = enCombat();
    applyOps(copie(banc), [{ op: 'damageWornGear' }], { idNeuf: idsDeTest, auteurId: null, catalogue: cat });
    const usee = Object.values(copie(banc).armour).reduce((n, pa) => n + pa, 0);
    const abimes = (items: readonly ItemInstance[]) => items.filter((i) => i.usure || i.damageTaken).map((i) => [i.uid, i.usure, i.damageTaken]);
    const attendus = structuredClone(abimes(copie(banc).items!));
    expect(attendus.some(([, usure]) => usure)).toBe(true);
    finir(banc);
    chargerSurLeBanc(banc, sauverLeBanc(banc));
    expect(abimes(familier(banc).items)).toEqual(attendus);
    rencontrer(banc);
    expect(Object.values(copie(banc).armour).reduce((n, pa) => n + pa, 0)).toBe(usee);
  });

  it.each([COMBAT, 'familier-de-pouvoir', 'familier-de-sorts'])('%s : projeté sans rien vivre, il n’écrit que ses sets d’armes, et se réécrit ensuite à l’identique', (id) => {
    const p = nee(id, undefined);
    const { loadouts, activeLoadoutId } = projete(p);
    const ecrite = ecrireLeCorpsDeLaBete(p, projete(p), cat);
    expect(ecrite).toEqual({ ...p, corps: { ...p.corps, loadouts, activeLoadoutId } });
    expect(projete(ecrite)).toEqual(projete(p));
    expect(ecrireLeCorpsDeLaBete(ecrite, projete(ecrite), cat)).toBe(ecrite);
  });
});

describe('une bête ordinaire porte son sac en charge', () => {
  const BAT = [objet('epee-batarde'), objet('dague'), { ...objet('plastron'), equipped: false }];
  const animal = collectionDuCatalogue('creatures', cat).find((c) => c.especeDeNaissance && c.specialisationDeDressage)!;
  const lie = (items: ItemInstance[]) => neAuxFaces(() => 5, (des) => naitreEnPersonnage(beteDe(animal.id, { items }), choixParDefaut(entreeDe('species', animal.especeDeNaissance!.id, cat)!, cat), des, cat));

  it.each<[string, (items: ItemInstance[]) => Bete]>([
    ['un cheval', (items) => beteDe('cheval-de-monte', { items })],
    ['un animal lié', lie],
  ])('%s : les armes et l’armure de sa fiche, rien du bât', (_cas, bete) => {
    const c = projete(bete(BAT));
    expect(c).toEqual(projete(bete([])));
    expect(c.items ?? []).toEqual([]);
    expect(c.weapons.length).toBeGreaterThan(0);
    expect(bete(BAT).items).toEqual(BAT);
    const p = bete(BAT);
    expect(ecrireLeCorpsDeLaBete(p, c, cat).items).toEqual(BAT);
  });
});
