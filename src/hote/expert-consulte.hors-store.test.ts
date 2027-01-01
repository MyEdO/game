/**
 * L'EXPERT CONSULTÉ EST UNE PERSONNE (`Combatant.expertConnu`, table `experts`, Test `secret`, relance `trompeuse`) : qui
 * l'on trouve se tire à la taille du lieu ; il se consulte, se remplace, s'engage à gages ; et ce que montre l'hôte ne
 * distingue pas un beau parleur. LDB 23 l.108-124 ; CRB 048 l.86-96 ; LDB 75 l.5-7 ; CRB 101 l.5-13 ; LSS 41 l.85 ;
 * MyEdO/game#7489
 */
import { describe, expect, it, vi } from 'vitest';
import { battleRng } from '../noyau/battleRng';
import { catalogueDuBanc, catalogueDuJeu5e, ouvrirLeBanc, type Banc } from '../noyau/banc.testkit';
import { imposerLesD100, lesDesA } from '../noyau/battleRng.testkit';
import { chercherUnExpert, expertDeTest, interludeAuLieu, participant, pratiquer } from '../noyau/interlude.testkit';
import { draineEtapes } from '../noyau/cascade.testkit';
import { COUTS_DE_L_INTERLUDE, reglageDuChoixDeFenetre } from '../noyau/choixDeFenetre';
import { applyEffects } from '../noyau/effets/effets';
import { refusDeLActivite } from '../noyau/verdictsDInterlude/apprentissage';
import { lireSave } from '../noyau/persistance/save';
import { chargerSurLeBanc, sauverLeBanc } from '../noyau/persistance/save.testkit';
import { jouerLaRangee } from '../noyau/rangeesDeTable';
import { gagesDeLaPersonne, metierDeLaPersonne } from '../noyau/creation/engagement';
import { activityById } from '../engine/activities';
import { bourseOf, withBourseMoney } from '../engine/bourse';
import { createHero } from '../engine/character';
import { carriereSousLEdition } from '../data/schemas/catalogue/carrieresAleatoires';
import { findEffectTableById } from '../data/schemas/catalogue/effectTables';
import { sexeDuPorteur } from '../data/schemas/catalogue/libelles';
import { EMPTY_FLOW } from '../engine/flowCore';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { etablissementDeTest, lieuDeTest } from '../engine/lieuDeTest.testkit';
import { fromBrass, toBrass } from '../engine/money';
import { garanti } from '../lib/garanti';
import { nomDe } from '../engine/nom';
import { gagesHebdo } from '../engine/gages';
import { statutTenu } from '../engine/social';
import type { Combatant } from '../engine/types';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { zonesDeLEcran } from './ecran/ensemble';
import { fenetreADessiner } from './gestes';
import { texteRedige } from './journal.testkit';
import { projeter } from './projection';
import { PROJECTION_SANS_BORNE } from './formesDeLaProjection';
import { cascadeDuTest, idDuTest, testAvec, testOuvert } from '../noyau/testDeScene.testkit';

type Coeur = '4e' | '5e';
const EDITIONS = [
  { coeur: '4e', consulter: 'consulter-un-expert', chercher: 'chercher-un-autre-expert', engager: 'engager-votre-expert', libre: 0, faveurs: 0, etapes: 4 },
  { coeur: '5e', consulter: 'consulter-un-expert-5e', chercher: 'chercher-un-autre-expert-5e', engager: 'engager-votre-expert-5e', libre: 1, faveurs: 1, etapes: 3 },
] as const satisfies readonly { coeur: Coeur; [k: string]: unknown }[];
const VILLAGE = lieuDeTest('village');
const VILLE = lieuDeTest('ville');
const BOURSE = 100_000;
const [HERTA, BRUNO] = ['herta', 'bruno'];

/** Herta, puis Bruno, sous le cœur `coeur`, `brass` sous chacun. */
const deux = (coeur: Coeur, brass = BOURSE): Combatant[] => ([[HERTA, 11], [BRUNO, 12]] as const).map(([id, seed]) => ({
  ...withBourseMoney(createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: coeur === '5e' ? 'soldat-5e' : 'soldat', label: id, seed }), fromBrass(brass), idsDeTest),
  id, ...(coeur === '5e' ? { progression: '5e' as const } : {}),
}));
interface Montage { ici?: typeof VILLAGE; brass?: number; taille?: number; herta?: Partial<Combatant>; party?: Combatant[] }
/** Le groupe `party`, par défaut `deux`, en interlude à `ici` : un village (Taille 2) ou une grande ville (Taille 4), chacun
 *  à sa taverne. */
function monter(coeur: Coeur, { ici = VILLAGE, brass, taille = 4, herta = {}, party = deux(coeur, brass) }: Montage = {}): Banc {
  const banc = ouvrirLeBanc({ graine: 7489, desFixes: false, catalogue: coeur === '5e' ? catalogueDuJeu5e() : catalogueDuBanc(), etat: { tailleDuGroupe: taille, party: structuredClone(party).map((h) => (h.id === HERTA ? { ...h, ...herta } : h)), bank: [] } });
  const lieu = (id: typeof VILLAGE, cran: number) => ({ id, label: id, pos: { x: 0, y: 0 }, scene: { id }, taille: cran, services: [{ id: etablissementDeTest(`taverne-${id}`), kind: { id: 'taverne' } }] });
  banc.setState({ worldMap: { id: 'w', label: 'W', routes: [], places: [lieu(VILLAGE, 2), lieu(VILLE, 4)] } as never });
  interludeAuLieu(banc, ici, 3);
  expect(banc.getState().interlude?.phase, 'témoin : l’interlude est à ses Activités').toBe('activities');
  return banc;
}
/** Ce que répond l'offre de l'Activité `id` à Herta. */
const refus = (s: ReturnType<Banc['getState']>, id: string) => refusDeLActivite(s, HERTA, garanti(activityById(id, s.catalogue), id, 'Activité'));
const lui = (banc: Banc, id = HERTA): Combatant => banc.getState().party.find((h) => h.id === id)!;
const connu = (banc: Banc) => lui(banc).expertConnu;
const reste = (banc: Banc) => participant(banc, HERTA).left;
const bourse = (banc: Banc) => banc.getState().party.filter((h) => !h.gages).reduce((n, h) => n + toBrass(bourseOf(h)), 0);
const textes = (banc: Banc) => banc.getState().journal.map((e) => texteRedige(e));

describe('qui l’on trouve se tire à la taille du lieu (LDB 23 l.116-120)', () => {
  it.each(EDITIONS)('cœur $coeur : l’herboriste au village, l’apothicaire ou l’érudit en grande ville, de troisième Niveau, sous un nom et un sexe', ({ coeur, consulter, etapes: attendues }) => {
    const trouves = ([[VILLAGE, 1], [VILLAGE, 2], [VILLAGE, 3], [VILLE, 1], [VILLE, 2], [VILLE, 3], [VILLE, 4]] as const).map(([ici, de]) => {
      const banc = monter(coeur, { ici });
      const etapes = chercherUnExpert(banc, HERTA, consulter, true, de);
      expect(etapes, 'le dé de la table, les deux du nom, et en 4e le Test qui le convainc').toHaveLength(attendues);
      const e = connu(banc)!;
      expect(e).toMatchObject({ profil: { id: 'humain' }, niveau: 3, sex: 'M' });
      expect(e.nom.length).toBeGreaterThan(0);
      return e.carriere.id;
    });
    expect(trouves).toEqual(['herboriste', 'herboriste', 'apothicaire', 'apothicaire', 'apothicaire', 'erudit', 'erudit']);
  });

  it('le nom se tire à la porte des dés : deux faces, deux noms', () => {
    const banc = monter('4e');
    for (const [id, de] of [[HERTA, 1], [BRUNO, 2]] as const) chercherUnExpert(banc, id, 'consulter-un-expert', true, de);
    expect(lui(banc, BRUNO).expertConnu?.nom).not.toBe(connu(banc)?.nom);
  });

  it('l’ancien nain de LSS 41 l.85 est une personne fixe, qui ne chasse pas un expert connu', () => {
    const rangee = findEffectTableById('evenements-de-karak', catalogueDuBanc()).entries.find((e) => e.id === 'karak-respect-aux-anciens')!;
    const apres = (herta: Partial<Combatant>, des: number) => {
      const banc = monter('4e', { herta });
      jouerLaRangee(banc.getState, banc.setState, rangee, [lui(banc)], 'chaqueHeros');
      expect(draineEtapes(banc.getState, 10), 'les dés de son nom').toHaveLength(des);
      return connu(banc);
    };
    expect(apres({}, 3)).toMatchObject({ profil: { id: 'nain' }, carriere: { id: 'erudit' }, niveau: 3 });
    expect(apres({ expertConnu: expertDeTest() }, 0)).toEqual(expertDeTest());
  });
});

describe('consulter, puis en chercher un autre (LDB 23 l.124 ; CRB 048 l.90)', () => {
  it.each(EDITIONS)('cœur $coeur : connu, il se consulte sans Test ni dé ; un autre se cherche au prix d’une recherche et le remplace', ({ coeur, consulter, chercher, libre, faveurs, etapes }) => {
    const banc = monter(coeur);
    const { catalogue } = banc.getState();
    expect(refus(banc.getState(), chercher), 'sans expert, aucun autre à chercher').not.toBeNull();
    banc.setState((s) => ({ party: s.party.map((h) => (h.id === BRUNO ? { ...h, expertConnu: expertDeTest() } : h)) }));
    expect(refus(banc.getState(), chercher), 'l’expert d’un compagnon n’est pas le sien').not.toBeNull();
    chercherUnExpert(banc, HERTA, consulter, true);
    const [premier, avant] = [connu(banc)!, reste(banc)];
    expect(chercherUnExpert(banc, HERTA, consulter, true)).toEqual([]);
    expect([connu(banc), avant - reste(banc), (banc.getState().favors ?? []).length]).toEqual([premier, libre, 2 * faveurs]);
    if (coeur === '5e') banc.setState((s) => ({ interlude: { ...s.interlude!, perHero: { ...s.interlude!.perHero, [HERTA]: { ...s.interlude!.perHero[HERTA], left: 2 } } } }));
    const ensuite = reste(banc);
    expect(chercherUnExpert(banc, HERTA, chercher, false, 3)).toHaveLength(etapes);
    expect([connu(banc)?.carriere.id, connu(banc)?.nom === premier.nom, ensuite - reste(banc), (banc.getState().favors ?? []).length]).toEqual(['apothicaire', false, 1, 3 * faveurs]);
    expect(textes(banc).some((x) => x.includes(connu(banc)!.nom) && x.includes(metierDeLaPersonne(connu(banc)!, 'M', catalogue))), 'le journal dit son nom et son métier').toBe(true);
  });
});

describe('le convaincre de nous recevoir (LDB 23 l.118)', () => {
  it.each([[true, []], [false, ['mineure']]])('convaincu %s : les Faveurs dues sont %j, l’expert consulté dans les deux cas', (convaincu, dues) => {
    const banc = monter('4e');
    chercherUnExpert(banc, HERTA, 'consulter-un-expert', true, 1, convaincu);
    expect((banc.getState().favors ?? []).map((f) => f.niveau)).toEqual(dues);
    expect(connu(banc)?.carriere.id).toBe('herboriste');
  });
});

describe('engager son expert (LDB 75 l.5-7 ; CRB 101 l.5-13)', () => {
  it.each(EDITIONS)('cœur $coeur : il entre au groupe sous son nom, son sexe et sa fiche, aux gages montrés, sans dépenser d’Activité ; renvoyé, il se réengage', ({ coeur, engager }) => {
    const banc = monter(coeur, { herta: { expertConnu: expertDeTest({ carriere: { id: 'apothicaire' } }) } });
    const { catalogue } = banc.getState();
    expect(refus(banc.getState(), engager)).toBeNull();
    const [avant, activites] = [bourse(banc), reste(banc)];
    const prix = gagesDeLaPersonne(connu(banc)!, catalogue);
    expect(COUTS_DE_L_INTERLUDE.activite!(banc.getState(), HERTA).get(engager)).toEqual({ prix });
    pratiquer(banc.getState, HERTA, engager);
    expect(new Set(draineEtapes(banc.getState, 20).map((e) => e.kind)), 'les dés de sa richesse').toEqual(new Set(['dotationDeLEngage']));
    const recrue = () => banc.getState().party.find((h) => h.gages);
    const { id, career, careerLevel } = recrue()!;
    expect([nomDe(recrue()!), sexeDuPorteur(recrue()!, catalogue), career, careerLevel]).toEqual(['Ilse Kessler', 'F', carriereSousLEdition('apothicaire', catalogue), 3]);
    expect([avant - bourse(banc), activites - reste(banc)]).toEqual([toBrass(prix), 0]);
    expect(toBrass(prix)).toBe(toBrass(gagesHebdo(statutTenu(recrue()!, catalogue), catalogue)));
    expect(connu(banc)?.engage).toBe(id);
    expect(refus(banc.getState(), engager), 'engagé, il ne s’engage plus').toMatchObject({ motif: 'partyDuplicate' });
    banc.actions.mettreEnReserve(id);
    expect(recrue(), 'témoin : à la réserve').toBeUndefined();
    expect(refus(banc.getState(), engager), 'en réserve non plus').not.toBeNull();
    banc.actions.engagerLeHeros(id);
    banc.actions.renvoyerLeHeros(id);
    expect(refus(banc.getState(), engager)).toBeNull();
    pratiquer(banc.getState, HERTA, engager);
    expect([recrue()?.id, nomDe(recrue()!)]).toEqual([id, 'Ilse Kessler']);
  });

  it.each([
    ['sans expert', {}, { motif: 'sansExpert', qui: HERTA }],
    ['groupe plein', { taille: 2, herta: { expertConnu: expertDeTest() } }, { motif: 'partyFull', max: 2 }],
    ['bourse trop courte', { brass: 1, herta: { expertConnu: expertDeTest() } }, { motif: 'bourseInsuffisante' }],
  ] satisfies [string, Montage, object][])('%s : l’offre dit pourquoi, rien ne se débite', (_cas, montage, attendu) => {
    for (const { coeur, engager } of EDITIONS) {
      const banc = monter(coeur, montage);
      const avant = bourse(banc);
      expect(refus(banc.getState(), engager)).toMatchObject(attendu);
      pratiquer(banc.getState, HERTA, engager);
      expect([bourse(banc), banc.getState().party.length]).toEqual([avant, 2]);
    }
  });

  it('deux personnes engagées le même jour au même lieu portent deux noms', () => {
    const banc = monter('4e');
    const personne = { profil: { id: 'humain' }, carriere: { id: 'erudit' }, niveau: 1 } as const;
    applyEffects(banc.getState, banc.setState, [{ type: 'engagerAGages', personne }, { type: 'engagerAGages', personne }]);
    const noms = banc.getState().party.filter((h) => h.gages).map((h) => nomDe(h));
    expect(noms).toHaveLength(2);
    expect(new Set(noms).size).toBe(2);
  });
});

/** Tout ce que l'hôte montre : le journal rédigé et ses entrées, la projection, l'écran sur chaque page de la fiche, les
 *  offres de l'interlude et leurs refus. */
function vu(banc: Banc) {
  const s = banc.getState();
  const p = projeter(s, 0, 0, PROJECTION_SANS_BORNE);
  const f = fenetreADessiner(s);
  const pages = [{ porteur: HERTA }, { porteur: BRUNO }, { porteur: HERTA, objet: 'expert' }].map((fiche) => zonesDeLEcran(s, p, f, { fiche }, null, []));
  const offres = s.interlude && reglageDuChoixDeFenetre(s, 'interlude', 'activite', HERTA);
  return structuredClone({
    projection: p, pages,
    journal: s.journal, textes: textes(banc), offres, favors: s.favors, expert: connu(banc)?.nom, reste: s.interlude && reste(banc),
  });
}
/** Ouvre le Test de Savoir de Herta, son premier dé posé à un échec, 99. */
function rater(banc: Banc): void {
  banc.setState({ pendingCascade: cascadeDuTest({
    sujet: { skill: { id: 'savoir', spec: 'histoire' } }, actorId: HERTA, label: 'Savoir', skillValue: 50, difficulty: 'intermediaire', requireSL: 0, target: 50, roll: null,
    success: verdictFixe(false), sl: drFixe(0), onSuccess: EMPTY_FLOW, onFailure: EMPTY_FLOW,
  }) });
  banc.getState().jetLancer('cascade', idDuTest(banc.getState()));
  banc.setState((s) => ({ pendingCascade: testAvec(s, { roll: 99, success: verdictFixe(false), sl: drFixe(-5) }) }));
}
/** Relance le Test ouvert, les d100 que tire le noyau tombant à `des` ; rend le dé montré et le nombre de dés tirés. */
function relancer(banc: Banc, des: readonly number[]): { montre: number | null | undefined; tires: number } {
  imposerLesD100(...des);
  banc.getState().jetRelancer('cascade', idDuTest(banc.getState()));
  const tires = vi.mocked(battleRng().int).mock.calls.length;
  vi.restoreAllMocks();
  return { montre: testOuvert(banc.getState())?.roll, tires };
}

describe('le beau parleur ne se distingue pas (LDB 23 l.116 ; CRB 048 l.90)', () => {
  it.each(EDITIONS)('cœur $coeur : à même tirage, tout ce que l’hôte montre est le même, avant et après la relance', ({ coeur, consulter }) => {
    const party = deux(coeur);
    const montrer = (reussi: boolean) => {
      const banc = monter(coeur, { ici: VILLE, party });
      const pendant: unknown[] = [];
      lesDesA(1, reussi ? 1 : 99, () => pratiquer(banc.getState, HERTA, consulter));
      expect([testOuvert(banc.getState()), banc.getState().pendingCascade?.participants.length], 'aucune fenêtre de Test').toEqual([null, 1]);
      pendant.push(vu(banc));
      while (banc.getState().pendingCascade) lesDesA(1, 90, () => draineEtapes(banc.getState, 1));
      pendant.push(vu(banc));
      const agissants = lui(banc).activeEffects ?? [];
      expect(agissants.some((e) => e.relanceTrompeuse), 'témoin : la relance trompe à l’échec seulement').toBe(!reussi);
      rater(banc);
      pendant.push(vu(banc));
      expect(relancer(banc, [30, 30]).montre).toBe(30);
      pendant.push(vu(banc));
      banc.getState().jetValider('cascade');
      expect((lui(banc).activeEffects ?? []).some((e) => e.freeReroll), 'témoin : la première relance est dépensée').toBe(false);
      pratiquer(banc.getState, HERTA, consulter);
      expect((lui(banc).activeEffects ?? []).filter((e) => e.freeReroll).map((e) => !!e.relanceTrompeuse), 'reconsulté, il trompe encore').toEqual([!reussi]);
      pendant.push(vu(banc));
      rater(banc);
      expect(relancer(banc, [30, 30])).toEqual({ montre: 30, tires: reussi ? 1 : 2 });
      pendant.push(vu(banc));
      return { banc, pendant };
    };
    const vrai = montrer(true), faux = montrer(false);
    for (const [i, moment] of ['le dé de la table à jeter', 'l’expert trouvé', 'le Test raté', 'le Test relancé', 'l’expert reconsulté', 'son conseil relancé'].entries()) expect(faux.pendant[i], moment).toEqual(vrai.pendant[i]);
    const caches = textes(faux.banc).filter((x) => x.includes('jet caché'));
    expect(caches, 'une seule ligne « jet caché », sans dé').toHaveLength(1);
    expect(caches[0]).not.toMatch(/\d/);
  });

  it.each(EDITIONS)('cœur $coeur : le beau parleur est celui que l’échec a fait trouver ; un vrai expert trouvé ensuite n’en hérite rien', ({ coeur, consulter, chercher }) => {
    const banc = monter(coeur);
    chercherUnExpert(banc, HERTA, consulter, false);
    expect(connu(banc)?.trompeur).toBe(true);
    chercherUnExpert(banc, HERTA, chercher, true);
    expect(connu(banc)).not.toHaveProperty('trompeur');
    banc.setState((s) => ({ interlude: { ...s.interlude!, perHero: { ...s.interlude!.perHero, [HERTA]: { ...s.interlude!.perHero[HERTA], left: 1 } } } }));
    chercherUnExpert(banc, HERTA, chercher, false);
    expect(connu(banc)?.trompeur).toBe(true);
  });

  it('sa relance tire deux dés et montre le pire, celle d’un expert le seul qu’elle tire', () => {
    const jouer = (reussi: boolean, des: readonly number[]) => {
      const banc = monter('4e');
      chercherUnExpert(banc, HERTA, 'consulter-un-expert', reussi);
      rater(banc);
      return relancer(banc, des);
    };
    expect([jouer(true, [20, 80]), jouer(false, [20, 80]), jouer(false, [80, 20]), jouer(false, [20, 40])])
      .toEqual([{ montre: 20, tires: 1 }, { montre: 80, tires: 2 }, { montre: 80, tires: 2 }, { montre: 40, tires: 2 }]);
  });
});

describe('la sauvegarde', () => {
  it('relue, elle garde la personne, le conseil et l’engagement ; une forme fausse se refuse', () => {
    const banc = monter('4e');
    chercherUnExpert(banc, HERTA, 'consulter-un-expert', false);
    pratiquer(banc.getState, HERTA, 'engager-votre-expert');
    const texte = sauverLeBanc(banc);
    const avant = structuredClone(connu(banc));
    expect(avant?.engage).toBeDefined();
    const relu = ouvrirLeBanc({ desFixes: false });
    chargerSurLeBanc(relu, texte);
    expect(connu(relu)).toEqual(avant);
    expect(lui(relu).activeEffects?.some((e) => e.relanceTrompeuse)).toBe(true);
    expect(refus(relu.getState(), 'engager-votre-expert')).toMatchObject({ motif: 'partyDuplicate' });
    for (const faux of [true, { ...avant, nom: undefined }, { ...avant, carriere: { id: 'inconnue' } }, { ...avant, niveau: 5 }]) {
      const save = JSON.parse(texte) as { data: { party: Combatant[] } };
      save.data.party.find((h) => h.id === HERTA)!.expertConnu = faux as never;
      expect(typeof lireSave(JSON.stringify(save), null, relu.getState().catalogue), JSON.stringify(faux)).toBe('string');
    }
  });
});
