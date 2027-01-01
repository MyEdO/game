/** LE PLAN D'UN HOMME ET LES BESOINS DE SA BANDE (MyEdO/game#5215) : ce que ses PX lui apprennent, ce que l'argent lui achète et où, qui veut
 *  quoi, qui est prêt à passer de rang, et ce que l'échoppe en recommande. */
import { afterEach, describe, expect, it } from 'vitest';
import { auSiege } from '../../../src/hote/geste.testkit';
import type { PartieDeLHote } from '../../../src/hote/jouerLeJeu';
import { comptoirEnScene, RECOMMANDE, REGARD_NEUF, type RegardAuComptoir } from '../../../src/hote/comptoirEnScene';
import { ficheEnScene } from '../../../src/hote/ficheEnScene';
import { achatsEnScene, besoinsEnScene, pretPourSonRang, progressionEnScene, type AchatEnScene } from '../../../src/hote/planEnScene';
import {
  achatsEnVue, besoinsDeLaBande, bourseDeLaCompagnie, campEnVue, effectifDeLaCompagnie, entreeDe, planEnVue, tientSaBourse, toBrass, totalDesBourses, type Combatant, type SaveGame,
} from '../../../src/noyau';
import { changer } from '../../../src/noyau/bandesDeJoueurs.testkit';
import { casesDuNiveau } from '../../../src/engine/casesDeCarriere';
import { sEquiperDeSaBourse } from '../../../src/noyau/delegationDuPlan';
import type { Bande } from '../livre';
import { fonder, ouvrirLaCampagne, quitterLeLieu, recharger, sauver } from './bandes.testkit';
import { jouerPourLIA } from '../../../src/noyau/piloteDeCascade';

const ouvertes: PartieDeLHote[] = [];
afterEach(() => { for (const o of ouvertes.splice(0)) o.partie.fermer(); });
const etat = (o: PartieDeLHote) => o.partie.etat();
const membres = (o: PartieDeLHote) => effectifDeLaCompagnie(etat(o), etat(o).compagnieDuGroupe);
/** Change chaque membre du groupe de `o`. */
const retoucher = (o: PartieDeLHote, faire: (h: Combatant, i: number) => Partial<Combatant>) => changer(o.partie, (s) => ({ party: s.party.map((h, i) => ({ ...h, ...faire(h, i) })) }));

const fondees = new Map<Bande, SaveGame>();
/** Une bande de quatre, son chef et trois recrues de son camp, chacun riche de `px`. */
function bandeDe(faction: Bande, px = 0): PartieDeLHote {
  if (!fondees.has(faction)) {
    const neuve = ouvrirLaCampagne(1, [faction]);
    ouvertes.push(neuve);
    fonder(neuve, 4);
    quitterLeLieu(neuve);
    fondees.set(faction, sauver(neuve, '2026-12-31T00:00:00.000Z'));
  }
  const o = recharger(fondees.get(faction)!);
  ouvertes.push(o);
  retoucher(o, () => ({ xp: px }));
  return o;
}
/** Met `gold` couronnes à la bourse de chaque membre du groupe de `o`. */
const enBourse = (o: PartieDeLHote, gold: number) => retoucher(o, (h) => ({ items: h.items?.map((i) => (i.money ? { ...i, money: { gold, silver: 0, brass: 0 } } : i)) }));
/** Suit le plan du membre `id` jusqu'à ce qu'il ne lui reste que son rang à prendre. */
function acheverLeRang(o: PartieDeLHote, id: string): void {
  retoucher(o, (h) => (h.id === id ? { xp: 9000 } : {}));
  auSiege(o, 'suivreLePlanDuHeros', [id]);
}
/** Le premier membre de `o` à qui son camp vend une chose de son plan qui passe `garde`, et la clé de cette chose. */
function auCamp(o: PartieDeLHote, garde: (a: AchatEnScene, h: Combatant) => boolean): [string, string] {
  for (const h of membres(o)) for (const a of achatsEnScene(etat(o), h.id)?.rangs.flatMap((r) => r.achats) ?? []) if (a.ou?.nom === 'Votre camp' && !a.ou.surCommande && garde(a, h)) return [h.id, a.cle];
  throw new Error('rien au camp');
}
/** Ce que veut la bande de `o`, et qui le veut. */
const quiVeut = (o: PartieDeLHote) => new Map(besoinsDeLaBande(etat(o), etat(o).compagnieDuGroupe).map((b) => [b.id as string, b.qui]));
const enScene = (o: PartieDeLHote, objet: string | null = null) => besoinsEnScene(etat(o), membres(o).map((h) => ({ id: h.id, nom: h.label, rang: null })) as never, objet)!;

describe('le plan d’un membre', () => {
  it('Progression : ses étapes dans l’ordre du plan, celles que ses PX ne paient pas au loin, puis le rang suivant, tout ce qui le précède compté, et sa semaine au camp', () => {
    const o = bandeDe('bande-de-mordheim', 100), [, homme] = membres(o);
    const { xp, etapes, faites, toutes, passage } = progressionEnScene(etat(o), homme.id)!;
    const plan = planEnVue(etat(o), homme.id)!.etapes.filter((e) => e.genre !== 'niveau');
    expect([xp, etapes.map((e) => e.px), toutes - faites]).toEqual([100, plan.map((e) => e.cout), etapes.length]);
    expect(etapes.map((e) => e.loin)).toEqual(etapes.map((e) => e.px > xp));
    expect(etapes.reduce((n, e) => n + e.px, passage!.px), 'le rang, après ses étapes').toBeGreaterThan(100);
    expect(etapes.some((e) => !e.loin) && etapes.some((e) => e.loin)).toBe(true);
    expect(passage).toMatchObject({ niveau: (homme.careerLevel ?? 1) + 1, semaines: 1, loin: true });
    expect(ficheEnScene(etat(o), { porteur: homme.id }, 'progression')?.plan?.progression?.etapes[0], 'la même à sa fiche').toEqual(etapes[0]);
  }, 60_000);

  it('ce qu’il achètera : son rang d’abord, puis le suivant, chaque objet au quartier qui le vend, le camp avant les autres', () => {
    const o = bandeDe('bande-de-mordheim'), [, homme] = membres(o), camp = campEnVue(o.partie.etat())?.camp;
    const rangs = achatsEnVue(etat(o), homme.id);
    expect(rangs.map((r) => r.niveau)).toEqual([...rangs.map((r) => r.niveau)].sort((a, b) => a - b));
    expect(rangs.every((r) => r.objets.length > 0)).toBe(true);
    const ids = rangs.flatMap((r) => r.objets.map((x) => x.id));
    expect(new Set(ids).size, 'aucun objet deux fois').toBe(ids.length);
    for (const { id, ventes } of rangs.flatMap((r) => r.objets)) {
      const portee = ventes.map((v) => (v.ouverte ? (v.camp ? 0 : 1) : 2));
      expect(portee, id).toEqual([...portee].sort());
      expect(ventes.filter((v) => v.camp).every((v) => camp === undefined || v.lieu === camp), id).toBe(true);
    }
    const vue = achatsEnScene(etat(o), homme.id)!;
    const coches = vue.rangs.flatMap((r) => r.achats.filter((a) => a.coche).map((a) => a.cle));
    expect(vue.rangs.flatMap((r) => r.achats.map((a) => [a.cle, a.plusTard]))).toEqual(rangs.flatMap((r) => r.objets.map((x) => [`achat/${x.id}`, r.niveau > (homme.careerLevel ?? 1) && !coches.includes(`achat/${x.id}`)])));
    const autre = vue.rangs.flatMap((r) => r.achats)[1].cle;
    expect(achatsEnScene(etat(o), homme.id, autre)!.choisi!.cle).toBe(autre);
    expect(achatsEnScene(etat(o), homme.id, 'achat/rien-de-tel')!.choisi!.cle, 'une chose qu’il n’attend pas').toBe(vue.choisi!.cle);
  }, 60_000);
});

describe('l’équipement qui coche une case', () => {
  it('ce qui, du rang suivant, l’avance se marque, et l’acquérir coche la case : une étape de moins avant son rang', () => {
    const o = bandeDe('bande-de-mordheim', 9000), [id, objet] = auCamp(o, (a) => a.coche), lui = () => membres(o).find((h) => h.id === id)!;
    const vu = () => achatsEnScene(etat(o), id)!.rangs.flatMap((r) => r.achats.filter((a) => a.coche)), prog = () => progressionEnScene(etat(o), id)!;
    enBourse(o, 500);
    const { career, careerLevel } = lui(), cases = () => casesDuNiveau(lui(), career!, careerLevel ?? 1), avant = [cases(), prog().etapes.length], { geste } = achatsEnScene(etat(o), id, objet)!.choisi!;
    if (geste) for (const { type, args } of (geste.jeu as { suite: { type: string; args: unknown[] }[] }).suite) o.partie.envoyer({ type, args } as never);
    else jouerPourLIA(o.partie.etat as never, id, (actions) => sEquiperDeSaBourse(actions, o.partie.etat as never, id));
    expect([cases() > avant[0], vu().some((a) => a.cle === objet), prog().etapes.length < avant[1], prog().passage!.niveau]).toEqual([true, false, true, (careerLevel ?? 1) + 1]);
  }, 60_000);
});

describe('la prime', () => {
  it('ce qui manque à un homme à gages se verse d’un geste, à sa Progression comme aux besoins : il a l’objet, la bande a payé', () => {
    const o = bandeDe('bande-de-mordheim');
    const [id, vise] = auCamp(o, (_, h) => tientSaBourse(etat(o), h)), homme = () => membres(o).find((h) => h.id === id)!, sesSous = (gold: number, siens: number) => retoucher(o, (h) => ({ items: h.items?.map((i) => (i.money ? { ...i, money: { gold: h.id === id ? siens : gold, silver: 0, brass: 0 } } : i)) }));
    sesSous(0, 0);
    expect(achatsEnScene(etat(o), id, vise)!.choisi!.geste!.refus).toBeTruthy();
    sesSous(300, 0);
    const { geste } = achatsEnScene(etat(o), id, vise)!.choisi!, objet = vise.replace('achat/', '');
    expect(geste).toMatchObject({ nom: 'Verser une prime', refus: null, jeu: { type: 'verserUnePrime', args: [id, objet] } });
    const pot = () => toBrass(bourseDeLaCompagnie(etat(o), etat(o).compagnieDuGroupe)), avant = pot();
    o.partie.envoyer(geste!.jeu as never);
    expect([homme().items!.some((i) => i.trappingId === objet), avant - pot()]).toEqual([true, toBrass(geste!.prix!)]);
  }, 60_000);
});

describe('ce dont la bande a besoin', () => {
  it('chaque objet une fois, avec tous ceux qui le veulent au premier rang où il leur en manque, le camp en tête', () => {
    const o = bandeDe('bande-de-mordheim'), s = etat(o), qui = quiVeut(o);
    for (const h of membres(o)) {
      const [premier] = achatsEnVue(s, h.id);
      expect([...qui].filter(([, eux]) => eux.includes(h.id)).map(([id]) => id).sort(), h.label).toEqual((premier?.objets ?? []).map((x) => x.id).sort());
    }
    const vue = enScene(o), besoins = vue.lieux.flatMap((l) => l.besoins);
    expect(besoins.map((b) => b.cle).sort()).toEqual(besoinsDeLaBande(s, s.compagnieDuGroupe).map((b) => b.id).sort());
    expect(new Set(vue.lieux.map((l) => l.nom)).size).toBe(vue.lieux.length);
    expect(vue.choisi!.cle, 'le premier s’ouvre d’office').toBe(besoins[0].cle);
    const autre = besoins[besoins.length - 1];
    expect(enScene(o, autre.cle).choisi!.qui.map((q) => q.id).sort()).toEqual([...autre.qui].sort());
  }, 60_000);

  it('dit qui peut payer : la bourse de la bande pour ceux qu’elle équipe, et ce qui manque sinon', () => {
    const o = bandeDe('bande-de-mordheim');
    const payables = (gold: number) => { enBourse(o, gold); return enScene(o).choisi!.qui.map((q) => q.manque); };
    expect(payables(500).every((m) => !m)).toBe(true);
    expect(payables(0).every(Boolean)).toBe(true);
    expect(enScene(o).choisi!.qui[0].dit).toMatch(/manque/);
  }, 60_000);

  it('un membre n’est prêt à passer de rang que son rang achevé et ses PX en main ; la bande le met en tête, une semaine au camp', () => {
    const o = bandeDe('bande-de-mordheim'), [, second] = membres(o), lui = () => membres(o)[1];
    expect([pretPourSonRang(etat(o), second), enScene(o).prets]).toEqual([false, []]);
    acheverLeRang(o, second.id);
    expect(progressionEnScene(etat(o), second.id)!.etapes).toEqual([]);
    expect(pretPourSonRang(etat(o), lui())).toBe(true);
    expect(enScene(o).prets).toEqual([expect.objectContaining({ id: second.id, niveau: (second.careerLevel ?? 1) + 1, semaines: 1 })]);
    retoucher(o, () => ({ xp: 0 }));
    expect(pretPourSonRang(etat(o), lui()), 'sans les PX du rang').toBe(false);
  }, 60_000);
});

describe('l’échoppe recommande', () => {
  /** La bande à l'échoppe de son camp, riche, deux de ses hommes sans solde, patron ni équipement, au même métier, et ce qu'elle regarde. */
  function auComptoir(): { o: PartieDeLHote; vue: (r?: Partial<RegardAuComptoir>) => NonNullable<ReturnType<typeof comptoirEnScene>> } {
    const o = bandeDe('bande-de-mordheim'), [, , modele] = membres(o);
    enBourse(o, 300);
    retoucher(o, (h, i) => (i < 2 ? {} : { gages: undefined, patron: undefined, career: modele.career, careerLevel: modele.careerLevel, planDeCarriere: modele.planDeCarriere, items: h.items?.filter((x) => x.money) }));
    auSiege(o, 'ouvrirLaBoutique', [besoinsDeLaBande(etat(o), etat(o).compagnieDuGroupe).find((b) => b.qui.length > 1 && b.ventes[0]?.camp)!.ventes[0].echoppe]);
    return { o, vue: (r = {}) => comptoirEnScene(etat(o), { ...REGARD_NEUF, ...r })! };
  }

  it('s’ouvre sur ce que la bande veut, cases cochées pour ceux qui en veulent, et l’achète à chacun d’un geste', () => {
    const { o, vue } = auComptoir(), qui = quiVeut(o);
    const [onglet] = vue().onglets, tuiles = vue().rayons.liste.flatMap((r) => r.tuiles);
    expect(onglet).toMatchObject({ regard: { onglet: RECOMMANDE }, tenue: true, combien: tuiles.length });
    for (const x of tuiles) expect(x.qui!.every((id) => [...qui].some(([objet, eux]) => x.id.startsWith(objet) && eux.includes(id))), x.nom).toBe(true);
    const partagee = tuiles.find((x) => x.qui!.length > 1)!;
    const page = vue({ choisi: partagee.id }), coches = page.choisi!.membres!.liste.filter((m) => m.coche).map((m) => m.id);
    expect(coches.length).toBeGreaterThan(1);
    expect(coches.every((id) => partagee.qui!.includes(id))).toBe(true);
    expect([page.suite!.nom, page.suite!.refus]).toEqual([`Acheter ${coches.length}`, null]);
    const objets = (id: string) => (membres(o).find((h) => h.id === id)!.items ?? []).filter((i) => i.trappingId === partagee.id).length;
    const avant = coches.map(objets), or = toBrass(totalDesBourses(membres(o)));
    for (const { type, args } of (page.suite!.jeu as { suite: { type: string; args: unknown[] }[] }).suite) o.partie.envoyer({ type, args } as never);
    expect(coches.map(objets)).toEqual(avant.map((n) => n + 1));
    expect(or - toBrass(totalDesBourses(membres(o)))).toBe(toBrass(page.suite!.prix!));
  }, 60_000);

  it('décocher ôte un homme du prix ; plus personne de coché, rien ne s’achète', () => {
    const { vue } = auComptoir(), partagee = vue().rayons.liste.flatMap((r) => r.tuiles).find((x) => x.qui!.length > 1)!;
    const liste = (r: Partial<RegardAuComptoir>) => vue({ choisi: partagee.id, ...r }).choisi!.membres!.liste;
    let regard: Partial<RegardAuComptoir> = {};
    const plein = toBrass(vue({ choisi: partagee.id }).suite!.prix!), n = liste({}).filter((m) => m.coche).length;
    regard = liste(regard).find((m) => m.coche)!.regard!;
    expect(toBrass(vue({ choisi: partagee.id, ...regard }).suite!.prix!)).toBe((plein / n) * (n - 1));
    while (liste(regard).some((m) => m.coche)) regard = liste(regard).find((m) => m.coche)!.regard!;
    expect(vue({ choisi: partagee.id, ...regard }).suite!.refus).toBeTruthy();
  }, 60_000);

  it('laisse l’étal entier aux autres onglets, sans case à cocher', () => {
    const { vue } = auComptoir(), autre = vue().onglets[1];
    const page = vue(autre.regard);
    expect(page.onglets[0].tenue).toBe(false);
    expect((page.choisi?.membres?.liste ?? []).every((m) => m.coche === undefined)).toBe(true);
  }, 60_000);
});

it('chaque objet d’un plan existe au jeu', () => {
  const o = bandeDe('clan-eshin'), s = etat(o);
  for (const h of membres(o)) for (const { id } of achatsEnVue(s, h.id).flatMap((r) => r.objets)) expect(entreeDe('trappings', id, s.catalogue), id).toBeDefined();
}, 60_000);
