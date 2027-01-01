/**
 * LE COMPTE D'UNE FACTION ET LA VICTOIRE PAYÉE (MyEdO/game#7430) : les Conditions `lieuxTenus` et `membresVivants` lues sur
 * une partie, d'une faction quelconque (`conditionCtxDe`) ; les PX d'une victoire (`ReglageDuTour.victoire`) selon l'écart
 * de valeur des camps d'avant la rencontre, jouée ou résumée. LDB 51 l.234, l.242-249
 *
 * Carte, scènes et jeu CONSTRUITS (`tourDeCampagne.testkit.ts`) ; factions et table des Puissances de fixture.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ouvrirLeLancement, type PartieAuGroupe } from '../hote/partie';
import { jouerLeTourDeCampagne } from '../hote/tour';
import { bibliothequeDeLHote, remplacerLaBibliotheque } from '../hote/catalogue';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import { GUILDE, LIGUE, LIVRE_DES_FACTIONS } from '../engine/factionsDeTest.testkit';
import { evalCondition } from '../engine/conditionsDuFlux';
import type { Condition } from '../data/schemas/grammaire/mecanique/conditions';
import { garanti } from '../lib/garanti';
import { jeuBranche } from './branchement';
import { jouerFlowEntier } from './effets/marche';
import { runFlow } from './effets/effets';
import { lancementDuProjet } from './lancementDeScenario';
import { emptyNarratif } from './monde/campaignNarratif';
import { engage } from './creation/engagement.testkit';
import { conditionCtxDe } from './bourseFlow';
import { draineCascade } from './cascade.testkit';
import { effectifDeLaCompagnie } from './compagnies';
import { passerAuPreneur } from './priseDuLieu';
import { valeurDeLaBande } from './valeurDuCombattant';
import { rapportDeLaRencontre, refusDuReglageDuTour, type RapportDeRencontre } from './tourDeCampagne/rencontre';
import { type ReglageDuTour } from './tourDeCampagne/etat';
import {
  A,
  B,
  BATAILLE_DE_FIXTURE,
  C,
  D,
  ENTREES,
  LIEUX,
  REGLAGE,
  carte,
  faitsDuTour,
  jeu,
  jouerLesOps,
  ordonnerAuSiege,
  poserSous,
  sceneDu,
} from './tourDeCampagne.testkit';
import { avecSesReprises, draineLeTour, resoudreAuSiege } from '../tourAuSiege.testkit';

let bibliotheque: ReturnType<typeof bibliothequeDeLHote>;
beforeAll(() => {
  bibliotheque = bibliothequeDeLHote();
  remplacerLaBibliotheque({ ...BIBLIOTHEQUE, 'factions.json': LIVRE_DES_FACTIONS['factions.json'], 'mass-battle.json': BATAILLE_DE_FIXTURE } as never);
});
afterAll(() => remplacerLaBibliotheque(bibliotheque));

const VICTOIRE = [
  { rapport: 0, px: { bareme: 'seance/insuffisante' } },
  { rapport: 0.9, px: { bareme: 'seance/bonne' } },
  { rapport: 2, px: { bareme: 'seance/exceptionnelle' } },
] as const satisfies ReglageDuTour['victoire'];

/** Le jeu du tour sous le réglage `reglage`, à réserve. */
const jeuAReserve = (reglage: ReglageDuTour) => ({ ...jeu(reglage) });

/** Joue `corps` sur une partie du tour sous le réglage `reglage`, le groupe vide, aux dés de `graine`, puis la
 *  ferme. */
function surUnePartie(reglage: ReglageDuTour, corps: (o: PartieAuGroupe) => void, graine: number = ENTREES.graine): void {
  const scenes = [...LIEUX, 'route'].map((l) => sceneDu(l));
  const o = ouvrirLeLancement({ ...ENTREES, graine }, jeuAReserve(reglage), () => lancementDuProjet({ scenes, worldMap: carte(), narratif: emptyNarratif() }, [], scenes[0].id, null), () => {});
  try {
    corps(o);
  } finally {
    o.partie.fermer();
  }
}

const vraie = (o: PartieAuGroupe, c: Condition) => evalCondition(c, conditionCtxDe(o.partie.etat()), o.partie.etat().catalogue);
const tenir = (o: PartieAuGroupe, lieu: string, faction: typeof GUILDE | null) =>
  jouerLesOps(o, { op: 'changerDeTenant', lieu: { lieu: { id: lieu } }, tenant: faction && { faction: { id: faction } } } as never);
/** Tue le héros `id`, son Destin épuisé, par l'op `kill` d'un Flow à son nom. */
function tuer(id: string): void {
  const { get, set } = garanti(jeuBranche(), id, 'partie branchée');
  jouerFlowEntier(runFlow(get, set, { kind: 'effet', effet: { type: 'ops', on: 'heros', ops: [{ op: 'gainResource', resource: 'fate', amount: -10 }, { op: 'kill' }] } }, 'Mort', { heroId: id }));
}
const membres = (o: PartieAuGroupe, id: string) => effectifDeLaCompagnie(o.partie.etat(), id);
const px = (o: PartieAuGroupe, id: string) => membres(o, id).map((h) => h.xp ?? 0);

describe('`membresVivants` et `lieuxTenus` lues sur la partie', () => {
  const vivants = (faction: typeof GUILDE, min: number): Condition => ({ kind: 'membresVivants', faction: { id: faction }, min });

  it('toutes les compagnies de la faction, celle du groupe et sa réserve comprises ; une autre faction, même alliée, et un mort n’y comptent pas', () => {
    surUnePartie(REGLAGE, (o) => {
      const groupe = o.partie.etat().compagnieDuGroupe;
      o.partie.etat().recruterLeHeros(engage('meneur'), groupe);
      o.partie.etat().recruterLeHeros(engage('reserviste'), groupe);
      o.partie.etat().mettreEnReserve('reserviste');
      expect([o.partie.etat().party.length, membres(o, groupe).length], 'témoin : un engagé, un en réserve').toEqual([1, 2]);
      jouerLesOps(o, { op: 'changerDeFaction', compagnie: { id: groupe }, faction: { id: GUILDE } } as never, { op: 'poserAttitude', faction: { id: LIGUE }, relation: { faction: { id: GUILDE }, attitude: 'allie' } } as never);
      const g = poserSous(o, 'Guilde', ['g1', 'g2'], A, GUILDE, undefined);
      poserSous(o, 'Ligue', ['l1'], B, LIGUE, undefined);
      expect([vraie(o, vivants(GUILDE, 4)), vraie(o, vivants(GUILDE, 5)), vraie(o, vivants(LIGUE, 1)), vraie(o, vivants(LIGUE, 2))]).toEqual([true, false, true, false]);
      const [mort] = membres(o, g);
      tuer(mort.id);
      expect([vraie(o, vivants(GUILDE, 3)), vraie(o, vivants(GUILDE, 4))]).toEqual([true, false]);
    });
  });

  it.each([['gardiens', false], ['conquerants', true], [undefined, true]] as const)('`rivales`, une compagnie d’une autre faction sous le profil %s : %s (MyEdO/game#5215)', (profil, attendu) => {
    surUnePartie(REGLAGE, (o) => {
      jouerLesOps(o, { op: 'changerDeFaction', faction: { id: GUILDE } } as never);
      poserSous(o, 'Ligue', ['l1'], D, LIGUE, profil);
      expect(vraie(o, { kind: 'membresVivants', rivales: true, min: 1 })).toBe(attendu);
    });
  });

  it('en tête à égalité de lieux : la bande de plus haute valeur, morts exclus ; à égalité de valeur, aucune', () => {
    surUnePartie(REGLAGE, (o) => {
      const enTete = () => [GUILDE, LIGUE].map((f) => vraie(o, { kind: 'lieuxTenus', faction: { id: f }, enTete: true }));
      expect(enTete(), 'la guilde seule tenante').toEqual([true, false]);
      tenir(o, C, LIGUE);
      tenir(o, D, LIGUE);
      expect(enTete(), 'deux lieux chacune, aucune bande').toEqual([false, false]);
      poserSous(o, 'Guilde', ['g1'], A, GUILDE, undefined);
      const l = poserSous(o, 'Ligue', ['l1', 'l2'], C, LIGUE, undefined);
      expect(enTete(), 'la ligue vaut plus').toEqual([false, true]);
      for (const h of membres(o, l)) tuer(h.id);
      expect(enTete(), 'ses morts ne valent rien').toEqual([true, false]);
    });
  });
});

/** Une rencontre à D de la guilde de `n` membres et de la ligue de `m`, sans pilote ; en attente sous `jouees`. */
function rencontreEnD(o: PartieAuGroupe, n: number, m: number) {
  const noms = (p: string, k: number) => Array.from({ length: k }, (_, i) => `${p}${i + 1}`);
  const g = poserSous(o, 'Guilde', noms('g', n), D, GUILDE, undefined);
  const l = poserSous(o, 'Ligue', noms('l', m), D, LIGUE, undefined);
  for (const id of [g, l]) expect(ordonnerAuSiege(o, id, { verbe: 'tenir' }).issue).toBe('appliquee');
  return { g, l };
}
/** Rend au monde la rencontre en attente à l'issue `issue`, ses membres `morts` morts, ceux que `auteurs` nomme ayant mis
 *  hors de combat leurs victimes. */
function rendre(o: PartieAuGroupe, issue: Extract<RapportDeRencontre, { issues: unknown }>['issues'][number], morts: readonly string[] = [], auteurs: Readonly<Record<string, string[]>> = {}) {
  const { journal: _, ...rapport } = structuredClone(rapportDeLaRencontre(o.partie.etat(), issue));
  for (const { heros } of rapport.compagnies.flatMap((c) => c.reserve)) {
    if (morts.includes(heros.id)) heros.dead = true;
    if (auteurs[heros.id]) heros.misHorsDeCombat = auteurs[heros.id];
  }
  expect(avecSesReprises(o, o.partie.rendreLaRencontre({ ...rapport, journal: [] })).issue).toBe('appliquee');
}
const faitsPx = (o: PartieAuGroupe) => o.partie.etat().journal.filter((e) => e.sorte === 'fait' && e.fait.genre === 'px').length;

describe('les PX d’une victoire (`ReglageDuTour.victoire`)', () => {
  const JOUEES: ReglageDuTour = { ...REGLAGE, victoire: VICTOIRE };

  it('la même rencontre, jouée en combat puis résumée, à issue égale, verse les mêmes PX à la bande de l’IA victorieuse, et rien au vaincu', () => {
    const verser = (reglage: ReglageDuTour) => {
      let versement: number[][] = [];
      surUnePartie(reglage, (o) => {
        const { g, l } = rencontreEnD(o, 4, 1);
        const avant = [px(o, g), px(o, l)];
        const rencontres = jouerLeTourDeCampagne(o, jeuAReserve(reglage)).rencontres;
        expect(rencontres.map((r) => r.combat.issue), 'jouée, la guilde l’emporte ; résumée, aucun combat').toEqual(reglage.rencontres === 'jouees' ? ['victoire'] : []);
        expect(membres(o, g).every((h) => !h.dead), 'témoin : aucun mort au camp vainqueur').toBe(true);
        versement = [g, l].map((id, i) => px(o, id).map((x, j) => x - avant[i][j]));
        expect(faitsPx(o), 'un fait de PX par vainqueur').toBe(4);
      });
      return versement;
    };
    const jouee = verser(JOUEES);
    expect(jouee[0]).toEqual([75, 75, 75, 75]);
    expect(jouee[1].every((x) => x === 0)).toBe(true);
    expect(verser({ ...JOUEES, rencontres: 'resumees' })[0]).toEqual(jouee[0]);
  });

  it.each([
    ['à forces égales, le deuxième palier', 2, 2, 100],
    ['contre deux fois sa valeur et plus, le troisième', 1, 3, 125],
    ['contre plus faible, le premier', 3, 1, 75],
  ])('%s', (_, n, m, attendu) => {
    surUnePartie(JOUEES, (o) => {
      const { g, l } = rencontreEnD(o, n, m);
      const avant = px(o, g);
      resoudreAuSiege(o);
      rendre(o, 'victoire', membres(o, l).map((h) => h.id));
      expect(px(o, g).map((x, i) => x - avant[i])).toEqual(avant.map(() => attendu));
    });
  });

  it.each([
    ['victoire', [100, 100, 100], [0, 0, 0]],
    ['defaite', [0, 0, 0], [100, 100, 100]],
  ] as const)('le groupe du joueur, réserve comprise, est payé comme l’IA et rien ne va au vaincu : %s', (issue, auGroupe, aLaGuilde) => {
    surUnePartie(JOUEES, (o) => {
      const groupe = o.partie.etat().compagnieDuGroupe;
      for (const nom of ['p1', 'p2', 'p3']) o.partie.etat().recruterLeHeros(engage(nom), groupe);
      o.partie.etat().mettreEnReserve('p3');
      expect([o.partie.etat().party.length, membres(o, groupe).length], 'témoin : deux engagés, un en réserve').toEqual([2, 3]);
      jouerLesOps(o, { op: 'changerDeFaction', compagnie: { id: groupe }, faction: { id: LIGUE } } as never, { op: 'deplacerCompagnie', compagnie: { id: groupe }, vers: { lieu: { id: D } } } as never);
      const g = poserSous(o, 'Guilde', ['g1', 'g2', 'g3'], D, GUILDE, undefined);
      o.partie.etat().ouvrirLeLieu();
      for (const id of [g, groupe]) expect(ordonnerAuSiege(o, id, { verbe: 'tenir' }).issue).toBe('appliquee');
      resoudreAuSiege(o);
      draineCascade(o.partie.etat); // LDB 09 l.552 : le camp de la réserve
      expect(o.partie.etat().tourDeCampagne!.rencontres, 'témoin : le groupe au camp 0').toMatchObject([{ camps: [[groupe], [g]] }]);
      const avant = [groupe, g].map((id) => px(o, id));
      rendre(o, issue);
      expect([groupe, g].map((id, i) => px(o, id).map((x, j) => x - avant[i][j]))).toEqual([auGroupe, aLaGuilde]);
    });
  });

  it.each([
    ['victoire', [75, 75], [0]],
    ['defaite', [0, 0], [125]],
  ] as const)('une rencontre en chemin paie son vainqueur au palier de l’écart : %s', (issue, aLaGuilde, aLaLigue) => {
    surUnePartie(JOUEES, (o) => {
      const g = poserSous(o, 'Guilde', ['g1', 'g2'], A, GUILDE, undefined);
      const l = poserSous(o, 'Ligue', ['l1'], B, LIGUE, undefined);
      for (const [id, vers] of [[g, B], [l, A]] as const) {
        expect(ordonnerAuSiege(o, id, { verbe: 'deplacer', route: 'route-0', vers: { lieu: vers }, mode: 'pied' }).issue).toBe('appliquee');
      }
      resoudreAuSiege(o);
      expect(o.partie.etat().tourDeCampagne!.rencontres, 'témoin : la rencontre est sur la route').toMatchObject([{ route: 'route-0', camps: [[g], [l]] }]);
      const avant = [g, l].map((id) => px(o, id));
      rendre(o, issue);
      expect([g, l].map((id, i) => px(o, id).map((x, j) => x - avant[i][j]))).toEqual([aLaGuilde, aLaLigue]);
    });
  });

  it('les valeurs sont celles d’avant la rencontre, et le mort du camp vainqueur n’est pas payé', () => {
    surUnePartie(JOUEES, (o) => {
      const { g, l } = rencontreEnD(o, 3, 1);
      resoudreAuSiege(o);
      const valeur = (ids: readonly string[]) => valeurDeLaBande(membres(o, g).concat(membres(o, l)).filter((h) => ids.includes(h.id)), o.partie.etat().catalogue);
      expect(valeur(['l1']) / valeur(['g3']), 'témoin : aux valeurs d’après, le deuxième palier').toBeGreaterThanOrEqual(0.9);
      const avant = px(o, g);
      rendre(o, 'victoire', ['g1', 'g2']);
      expect(px(o, g).map((x, i) => x - avant[i])).toEqual([0, 0, 75]);
    });
  });

  it('résumée aux dés, ses pertes comptées après : les valeurs restent celles d’avant', () => {
    surUnePartie({ ...JOUEES, rencontres: 'resumees' }, (o) => {
      const { g, l } = rencontreEnD(o, 6, 6);
      const { get, set } = garanti(jeuBranche(), 'partie', 'partie branchée');
      set({ compagnies: get().compagnies.map((c) => ({ ...c, reserve: c.reserve.map((m) => ({ ...m, heros: { ...m.heros, fate: 0 } })) })) });
      const effectifs = new Map([g, l].map((id) => [id, membres(o, id)]));
      const avant = new Map([...effectifs.values()].flat().map((h) => [h.id, h.xp ?? 0]));
      resoudreAuSiege(o);
      draineCascade(() => o.partie.etat());
      const issue = faitsDuTour(o).find((f) => f.genre === 'issue');
      const vainqueur = garanti(issue?.genre === 'issue' ? issue.vainqueurs?.[0]?.id : undefined, 'issue', 'vainqueur à cette graine');
      const vaincu = vainqueur === g ? l : g;
      const vivants = (id: string) => membres(o, id).filter((h) => !h.dead).length;
      expect(vivants(vaincu) / vivants(vainqueur), 'témoin : aux valeurs d’après, le premier palier').toBeLessThan(0.9);
      expect(membres(o, vainqueur).map((h) => (h.xp ?? 0) - avant.get(h.id)!)).toEqual(membres(o, vainqueur).map((h) => (h.dead ? 0 : 100)));
    }, 1);
  });

  it('une impasse ne verse rien ; sans `victoire`, une victoire non plus', () => {
    for (const [reglage, issue] of [[JOUEES, 'impasse'], [REGLAGE, 'victoire']] as const) {
      surUnePartie(reglage, (o) => {
        rencontreEnD(o, 2, 2);
        resoudreAuSiege(o);
        rendre(o, issue);
        expect(faitsPx(o), `${issue}`).toBe(0);
      });
    }
  });

  it('le réglage refuse des paliers vides, sans rapport 0, non croissants, ou un terme de barème refusé', () => {
    const refus = (victoire: ReglageDuTour['victoire']) => refusDuReglageDuTour({ ...REGLAGE, victoire }, { worldMap: null, profilsDeCompagnie: {} }, () => undefined);
    const [bas, milieu] = VICTOIRE;
    expect(refus(VICTOIRE)).toBeNull();
    for (const paliers of [[], [milieu], [bas, bas], [bas, { ...milieu, rapport: NaN }]]) {
      expect(refus(paliers)).toEqual({ motif: 'paliersDeVictoireNonCroissants', rapports: paliers.map((p) => p.rapport) });
    }
    expect(refus([{ rapport: 0, px: { bareme: 'bonus' } }])).toEqual({ motif: 'baremeHorsFourchette', poste: 'bonus', min: 25, max: 50 });
  });
});

describe('les PX du combat (`ReglageDuTour.combat`, MyEdO/game#5204)', () => {
  const COMBAT: ReglageDuTour = { ...REGLAGE, combat: { antagoniste: { bareme: 'seance/bonne' } } };
  /** Les PX que rapporte à la guilde (g1, g2, g3, ce dernier homme de main de g1) et à la ligue (l1, l2) la rencontre `corps`. */
  const gains = (reglage: ReglageDuTour, corps: (o: PartieAuGroupe) => void): number[][] => {
    let versement: number[][] = [];
    surUnePartie(reglage, (o) => {
      const { g, l } = rencontreEnD(o, 3, 2);
      const { get, set } = garanti(jeuBranche(), 'partie', 'partie branchée');
      set({ compagnies: get().compagnies.map((c) => ({ ...c, reserve: c.reserve.map((m) => (m.heros.id === 'g3' ? { ...m, heros: { ...m.heros, patron: 'g1' } } : m)) })) });
      const avant = [px(o, g), px(o, l)];
      resoudreAuSiege(o);
      corps(o);
      versement = [g, l].map((id, i) => px(o, id).map((x, j) => x - avant[i][j]));
    });
    return versement;
  };

  it.each([
    ['le chef de la ligue mis hors de combat par l’homme de main', { g3: ['l1'] }, [[100, 100, 50], [0, 0]]],
    ['par deux membres : payé une fois', { g1: ['l1'], g3: ['l1'] }, [[100, 100, 50], [0, 0]]],
    ['un membre de la ligue, qui n’en est pas le chef', { g1: ['l2'] }, [[0, 0, 0], [0, 0]]],
    ['le chef de la guilde, par la ligue vaincue', { l2: ['g1'] }, [[0, 0, 0], [100, 100]]],
  ] as const)('l’antagoniste : %s', (_, auteurs, attendus) => {
    expect(gains(COMBAT, (o) => rendre(o, 'victoire', [], auteurs as unknown as Record<string, string[]>))).toEqual(attendus);
  });

  it('résumée sans combat, la rencontre ne paie aucun antagoniste, un compte d’une rencontre passée n’y valant rien', () => {
    surUnePartie({ ...COMBAT, rencontres: 'resumees' }, (o) => {
      const { g } = rencontreEnD(o, 4, 1);
      const { get, set } = garanti(jeuBranche(), 'partie', 'partie branchée');
      set({ compagnies: get().compagnies.map((c) => ({ ...c, reserve: c.reserve.map((m) => (m.heros.id === 'g1' ? { ...m, heros: { ...m.heros, misHorsDeCombat: ['l1'] } } : m)) })) });
      const avant = px(o, g);
      resoudreAuSiege(o);
      draineLeTour(o);
      expect(faitsDuTour(o).some((f) => f.genre === 'issue'), 'témoin : la rencontre résolue').toBe(true);
      expect(px(o, g).map((x, i) => x - avant[i])).toEqual([0, 0, 0, 0]);
    });
  });

  it('le réglage refuse un terme hors du barème', () => {
    const refus = (termes: Pick<ReglageDuTour, 'survie' | 'prise' | 'combat'>) => refusDuReglageDuTour({ ...REGLAGE, ...termes }, { worldMap: null, profilsDeCompagnie: {} }, () => undefined);
    expect(refus(COMBAT)).toBeNull();
    expect(refus({ survie: { bareme: 'bonus' } })).toEqual({ motif: 'baremeHorsFourchette', poste: 'bonus', min: 25, max: 50 });
    expect(refus({ prise: { bareme: 'bonus' } })).toEqual({ motif: 'baremeHorsFourchette', poste: 'bonus', min: 25, max: 50 });
    expect(refus({ combat: { antagoniste: { bareme: 'bonus' } } })).toEqual({ motif: 'baremeHorsFourchette', poste: 'bonus', min: 25, max: 50 });
  });
});

describe('les PX de la semaine d’une bande de joueur (`ReglageDuTour.survie`, `prise`, MyEdO/game#5215)', () => {
  const SEMAINE: ReglageDuTour = { ...REGLAGE, survie: { bareme: 'seance/insuffisante' }, prise: { bareme: 'seance/bonne' } };
  /** Le groupe de deux membres et d'un mort, à D, sous la ligue, face à une guilde tenue par l'IA à A. */
  const auGroupe = (o: PartieAuGroupe) => {
    const groupe = o.partie.etat().compagnieDuGroupe;
    for (const nom of ['p1', 'p2', 'p3']) o.partie.etat().recruterLeHeros(engage(nom), groupe);
    tuer('p3');
    draineLeTour(o);
    jouerLesOps(o, { op: 'changerDeFaction', compagnie: { id: groupe }, faction: { id: LIGUE } } as never, { op: 'deplacerCompagnie', compagnie: { id: groupe }, vers: { lieu: { id: D } } } as never);
    const g = poserSous(o, 'Guilde', ['g1', 'g2'], A, GUILDE, 'conquerants');
    o.partie.etat().ouvrirLeLieu();
    return { groupe, g };
  };
  const vivants = (o: PartieAuGroupe, id: string) => membres(o, id).filter((h) => !h.dead).map((h) => h.xp ?? 0);

  it('la survie, sans bataille, à la bande du joueur seule', () => {
    const reglage = { ...SEMAINE, prise: undefined };
    surUnePartie(reglage, (o) => {
      const { groupe, g } = auGroupe(o);
      const avant = [groupe, g].map((id) => vivants(o, id)), { numero } = o.partie.etat().tourDeCampagne!;
      expect(ordonnerAuSiege(o, groupe, { verbe: 'tenir' }).issue).toBe('appliquee');
      jouerLeTourDeCampagne(o, jeuAReserve(reglage));
      expect(o.partie.etat().tourDeCampagne!.numero, 'témoin : le tour clos').toBe(numero + 1);
      expect([groupe, g].map((id, i) => vivants(o, id).map((x, j) => x - avant[i][j]))).toEqual([[75, 75], [0, 0]]);
    });
  });

  it('la prise d’un lieu, à la bande qui le prend', () => {
    surUnePartie(SEMAINE, (o) => {
      const { groupe, g } = auGroupe(o);
      const avant = [groupe, g].map((id) => vivants(o, id));
      const { get, set } = garanti(jeuBranche(), 'partie', 'partie branchée');
      passerAuPreneur(get, set, { lieu: D } as never, { faction: { id: LIGUE } }, [groupe] as never);
      expect([groupe, g].map((id, i) => vivants(o, id).map((x, j) => x - avant[i][j]))).toEqual([[100, 100], [0, 0]]);
    });
  });
});
