/**
 * PISTER UNE BANDE (`ReglageDuTour.pistage`, MyEdO/game#7875) : l'ordre qui suit une proie en vue là où son ordre la mène, son Test et
 * celui d'une proie avertie, et la bande de l'IA qui a un grief. Banc du tour, la chaîne A-B-C-D-E. DSLF 118 l.65
 */
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import type { TestResult } from '../engine/tests';
import { withBourseMoney } from '../engine/bourse';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { toBrass } from '../engine/money';
import { FACTIONS_DU_BANC, GUILDE, LIGUE } from '../engine/factionsDeTest.testkit';
import { bibliothequeDeLHote, remplacerLaBibliotheque } from '../hote/catalogue';
import { ouvrirLeLancement, type JeuOuvert, type PartieAuGroupe } from '../hote/partie';
import { imposerLesD100, lesDesA } from './battleRng.testkit';
import { jeuBranche } from './branchement';
import { mondeEnVue } from './carteEnVue';
import { quitterLaPartie } from './bandesDeJoueurs';
import { bourseDeLaCompagnie } from './bourseFlow';
import { compagnieParId } from './compagnies';
import { engage } from './creation/engagement.testkit';
import { lancementDuProjet } from './lancementDeScenario';
import { ecrireActeur } from './monde/combatants';
import { emptyNarratif } from './monde/campaignNarratif';
import { lireSave, snapshotSave } from './persistance/save';
import { jugerLaPiste, ouvrirLaPiste } from './pistage';
import { A, B, C, CONQUERANTS, D, ENTREES, LIEUX, REGLAGE, carte, jeu, jouerLesOps, ordonnerAuSiege, poserSous, sceneDu } from './tourDeCampagne.testkit';
import { horsDeSaVue } from './vueDesBandes';
import { gesteDePister } from './tourDeCampagne/gestes';
import { type OrdreDeCampagne, type ReglageDuTour, type TrajetDuTour } from './tourDeCampagne/etat';
import { draineLeTour, resoudreAuSiege } from '../tourAuSiege.testkit';
import { avanceJusquAuGenre, jeteursAuChoix, retenirLesParticipants } from './cascade.testkit';
import { setCadence } from '../engine/cadence';

let bibliotheque: ReturnType<typeof bibliothequeDeLHote>;
beforeAll(() => {
  bibliotheque = bibliothequeDeLHote();
  remplacerLaBibliotheque({ ...BIBLIOTHEQUE, 'factions.json': FACTIONS_DU_BANC });
});
afterAll(() => remplacerLaBibliotheque(bibliotheque));

const VOILE = { ...REGLAGE, vue: 'voisins' } satisfies ReglageDuTour;
const PISTE = { ...VOILE, pistage: true } satisfies ReglageDuTour;

let ouverte: PartieAuGroupe | undefined;
afterEach(() => { vi.restoreAllMocks(); ouverte?.partie.fermer(); ouverte = undefined; });
const etat = () => ouverte!.partie.etat();
const lieuDe = (id: string) => compagnieParId(etat(), id)?.position?.lieu;
/** Le groupe (« meneur », « second »), de la ligue, au lieu A, sous le réglage `reglage`, les membres `pisteurs` sachant pister. */
function groupe(reglage: ReglageDuTour = PISTE, pisteurs: readonly string[] = ['meneur'], monde = carte()): string {
  const scenes = [...LIEUX, 'route'].map((l) => sceneDu(l));
  const contenu = { ...jeu(reglage), profilsDeCompagnie: { conquerants: CONQUERANTS } } as unknown as JeuOuvert;
  ouverte = ouvrirLeLancement(ENTREES, contenu, () => lancementDuProjet({ scenes, worldMap: monde, narratif: emptyNarratif() }, [], scenes[0].id, null), () => {});
  for (const id of ['meneur', 'second']) etat().recruterLeHeros(engage(id));
  jeuBranche()!.set((s) => ecrireActeur(s, pisteurs, (h) => ({ ...h, skills: [...h.skills.filter((x) => x.id !== 'pistage'), { id: 'pistage', characteristic: 'initiative', advances: 20 }] })));
  jouerLesOps(ouverte, { op: 'deplacerCompagnie', vers: { lieu: { id: A } } } as never, { op: 'changerDeFaction', faction: { id: LIGUE } } as never);
  return etat().compagnieDuGroupe;
}
/** Une bande de l'IA en B, qui part vers E, seul lieu sans tenant : son premier pas la mène en C. */
const proieEnB = () => poserSous(ouverte!, 'Proie', ['p1', 'p2'], B, GUILDE, 'conquerants');
const pistes = (id: string) => etat().compagnies.flatMap((x) => (gesteDePister(etat(), id, x) ? [x.id] : []));
/** Le tour résolu, le groupe à l'ordre `ordre`, chaque d10 et chaque d100 à `de`. */
function tour(ordre: OrdreDeCampagne, de: number): void {
  if (!etat().lieuOuvert) etat().ouvrirLeLieu();
  expect(ordonnerAuSiege(ouverte!, etat().compagnieDuGroupe, ordre).issue).toBe('appliquee');
  lesDesA(5, de, () => { resoudreAuSiege(ouverte!); draineLeTour(ouverte!); });
}
const issues = () => etat().faitsDuTour.flatMap(({ fait }) => (fait.genre === 'piste' ? [fait.issue] : []));
const arrivees = () => etat().faitsDuTour.flatMap(({ fait }) => (fait.genre === 'arrivee' ? [fait.compagnie.id] : []));

describe('pister une bande (MyEdO/game#7875)', () => {
  it('s’offre contre une bande en vue, ou où sa trace se perd ; jamais contre une qu’on n’a pas vue, ni sans le réglage', () => {
    const g = groupe();
    const [vue, loin] = [proieEnB(), poserSous(ouverte!, 'Lointains', ['l1'], D, GUILDE, 'conquerants')];
    expect(pistes(g)).toEqual([vue]);
    expect(mondeEnVue(etat())!.compagnies.find((c) => c.id === vue)!.piste).toMatchObject({ refus: null, donne: false });
    jeuBranche()!.set((s) => ({ compagnies: s.compagnies.map((c) => (c.id === g ? { ...c, aVu: { [loin]: { lieu: A, minute: s.gameTime, effectif: 1 } } } : c)) }));
    expect(pistes(g)).toEqual([vue, loin]);
    ouverte!.partie.fermer();
    const sans = groupe(VOILE);
    const x = proieEnB();
    expect([pistes(sans), mondeEnVue(etat())!.compagnies.find((c) => c.id === x)!.piste]).toEqual([[], undefined]);
  });

  it('refusé et dit quand aucun membre debout ne sait pister', () => {
    const g = groupe(PISTE, []);
    const x = proieEnB();
    expect(gesteDePister(etat(), g, compagnieParId(etat(), x)!)!.refus).toMatchObject({ motif: 'nonTentable', qui: null });
  });

  it('deux pisteurs : la compagnie désigne qui jette, un des siens étant proposé (LDB 12 l.189)', () => {
    groupe(PISTE, ['meneur', 'second']);
    const x = proieEnB();
    setCadence('manuel');
    if (!etat().lieuOuvert) etat().ouvrirLeLieu();
    ordonnerAuSiege(ouverte!, etat().compagnieDuGroupe, { verbe: 'pister', proie: x });
    resoudreAuSiege(ouverte!);
    avanceJusquAuGenre(etat, 'pistage');
    const { retenu, candidats } = jeteursAuChoix(etat);
    expect(candidats).toEqual(['meneur', 'second']);
    const autre = candidats.find((id) => id !== retenu)!;
    retenirLesParticipants(etat, [autre]);
    expect(jeteursAuChoix(etat).retenu).toBe(autre);
  }, 60_000);

  it('réussi : elle suit la proie jusqu’où son ordre la mène, et y arrive après elle', () => {
    const g = groupe();
    const x = proieEnB();
    tour({ verbe: 'pister', proie: x }, 5);
    expect([issues(), lieuDe(x), lieuDe(g)]).toEqual([['suivie'], C, C]);
    expect(arrivees(), 'elle traverse le lieu d’où la proie part').toEqual([g, x, g]);
    expect(etat().faitsDuTour.some(({ fait }) => fait.genre === 'ordre' && fait.compagnie.id === g), 'sa piste dit son tour, pas « tient sa position »').toBe(false);
  }, 60_000);

  it('une route après l’autre : chacune s’écrit et se paie à son départ, et une save prise en chemin se relit', () => {
    const monde = carte();
    monde.places[2] = { ...monde.places[2], octroi: { id: 'droit-d-entree' } } as never;
    const g = groupe(PISTE, ['meneur'], monde);
    jeuBranche()!.set((s) => ecrireActeur(s, ['meneur', 'second'], (h) => withBourseMoney(h, { gold: 20, silver: 0, brass: 0 }, idsDeTest)));
    const x = proieEnB();
    const vus: { trajet: TrajetDuTour; bourse: number; relue: boolean }[] = [];
    const { get } = jeuBranche()!;
    const noter = () => {
      const s = get();
      const trajet = s.tourDeCampagne?.trajets[g];
      if (!trajet || vus.some((v) => v.trajet.route === trajet.route)) return;
      vus.push({ trajet, bourse: toBrass(bourseDeLaCompagnie(s, g)), relue: typeof lireSave(JSON.stringify(snapshotSave(s, '2026-12-26T00:00:00Z')), null) === 'object' });
    };
    const ecrire = get().ecrireAuJournal;
    jeuBranche()!.set({ ecrireAuJournal: (...x: Parameters<typeof ecrire>) => { const ecrites = ecrire(...x); noter(); return ecrites; } } as never);
    tour({ verbe: 'pister', proie: x }, 5);
    expect(vus.map(({ trajet: { route, depuis, vers, piste } }) => [route, depuis.lieu, vers.lieu, piste?.routes])).toEqual([['route-0', A, B, ['route-1']], ['route-1', B, C, undefined]]);
    expect(vus[1].trajet.depart).toBe(vus[0].trajet.arrivee);
    expect(vus[1].bourse, 'le passage de la seconde route').toBeLessThan(vus[0].bourse);
    expect(vus.map((v) => v.relue)).toEqual([true, true]);
  }, 60_000);

  it('la proie qui quitte la partie emporte l’ordre de la pister ; la save écrite alors se relit', () => {
    const g = groupe();
    const x = proieEnB();
    if (!etat().lieuOuvert) etat().ouvrirLeLieu();
    expect(ordonnerAuSiege(ouverte!, g, { verbe: 'pister', proie: x }).issue).toBe('appliquee');
    const { get, set } = jeuBranche()!;
    set((s) => ({ compagnies: s.compagnies.map((c) => (c.id === x ? { ...c, pilotage: undefined, participant: 1 } : c)) }));
    quitterLaPartie(get, set, { participant: 1, siege: 1, compagnie: x });
    expect([compagnieParId(etat(), x), etat().tourDeCampagne!.ordres[g]]).toEqual([undefined, undefined]);
    expect(lireSave(JSON.stringify(snapshotSave(etat(), '2026-12-26T00:00:00Z')), null)).toBeTypeOf('object');
  }, 60_000);

  it('raté : elle reste où elle est ; la proie, elle, est partie', () => {
    const g = groupe();
    const x = proieEnB();
    jeuBranche()!.set((s) => ecrireActeur(s, ['p1', 'p2'], (h) => ({ ...h, skills: [{ id: 'discretion', spec: 'urbaine', characteristic: 'agilite', advances: 60 }] })));
    tour({ verbe: 'pister', proie: x }, 95);
    expect([issues(), lieuDe(x), lieuDe(g)]).toEqual([['perdue'], C, A]);
  }, 60_000);

  it('une proie avertie oppose sa Discrétion ; celle qui n’a pas vu la bande, non', () => {
    const g = groupe();
    const x = proieEnB();
    const { get } = jeuBranche()!;
    if (!etat().lieuOuvert) etat().ouvrirLeLieu();
    ordonnerAuSiege(ouverte!, g, { verbe: 'tenir' });
    const jet = { success: true, sl: 0, roll: 40, target: 40, base: 20 } as TestResult;
    const juge = () => { imposerLesD100(1); try { return jugerLaPiste(get, g, x, jet); } finally { vi.restoreAllMocks(); } };
    expect(juge(), 'avertie : le 01 de sa Discrétion l’emporte').toBe(false);
    jeuBranche()!.set((s) => ({ compagnies: s.compagnies.map((c) => (c.id === g ? { ...c, cachee: true as const } : c)) }));
    expect(juge(), 'la bande cachée ne se voit pas').toBe(true);
  });

  it('à l’odorat, une bande tout inodore se piste au moins à Difficile ; à la vue, ou suivie sur l’odeur d’un autre membre, non (VDM 07 l.153)', () => {
    const difficulte = (inodores: readonly string[], spec: string | undefined, op: object = { op: 'incomingTestMod', skills: [{ id: 'pistage' }], sense: 'odorat', auMoins: 'difficile' }) => {
      groupe();
      const x = proieEnB();
      const { get, set } = jeuBranche()!;
      set((s) => ecrireActeur(s, inodores, (h) => ({ ...h, activeEffects: [{ label: 'Inodore', bonus: 0, duration: { scale: 'permanent' }, passive: [op] } as never] })));
      set((s) => ecrireActeur(s, ['meneur'], (h) => ({ ...h, skills: [...h.skills, ...(spec ? [{ id: 'perception', spec, characteristic: 'initiative', advances: 5 } as never] : [])] })));
      ouvrirLaPiste(get, set, etat().compagnieDuGroupe, x);
      const vue = etat().pendingCascade!.participants[0].difficulty;
      ouverte!.partie.fermer();
      ouverte = undefined;
      return vue;
    };
    expect([difficulte(['p1', 'p2'], 'odorat'), difficulte(['p1', 'p2'], 'vue'), difficulte(['p1'], 'odorat'), difficulte([], 'odorat')]).toEqual(['difficile', 'accessible', 'accessible', 'accessible']);
    // Une rangée fictive, d'autres valeurs : aucun code.
    expect([difficulte(['p1', 'p2'], undefined, { op: 'incomingTestMod', auMoins: 'impossible' }), difficulte(['p1', 'p2'], 'odorat', { op: 'incomingTestMod', auMoins: 'facile' })]).toEqual(['impossible', 'accessible']);
  });

  it('la proie n’en apprend rien : ni ordre ni piste dans son récit', () => {
    const g = groupe();
    const x = proieEnB();
    tour({ verbe: 'pister', proie: x }, 95);
    const lignes = etat().faitsDuTour.map(({ fait }) => fait).filter((f) => 'compagnie' in f && (f.compagnie as { id: string }).id === g);
    const deLaPiste = lignes.filter((f) => JSON.stringify(f).includes(x));
    expect(deLaPiste.map((f) => [f.genre, horsDeSaVue(etat(), x, f)])).toEqual([['piste', true]]);
    expect(lignes.map((f) => f.genre)).not.toContain('ordre');
  }, 60_000);
});
