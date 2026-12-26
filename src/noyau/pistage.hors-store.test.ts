/**
 * PISTER UNE BANDE (`ReglageDuTour.pistage`, MyEdO/game#7875) : l'ordre qui suit une proie en vue là où son ordre la mène, son Test et
 * celui d'une proie avertie, et la bande de l'IA qui a un grief. Banc du tour, la chaîne A-B-C-D-E. DSLF 118 l.66
 */
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import type { TestResult } from '../engine/tests';
import { FACTIONS_DU_BANC, GUILDE, LIGUE } from '../engine/factionsDeTest.testkit';
import { bibliothequeDeLHote, remplacerLaBibliotheque } from '../hote/catalogue';
import { ouvrirLeLancement, type JeuOuvert, type PartieAuGroupe } from '../hote/partie';
import { imposerLesD100, lesDesA } from './battleRng.testkit';
import { jeuBranche } from './branchement';
import { mondeEnVue } from './carteEnVue';
import { compagnieParId } from './compagnies';
import { engage } from './creation/engagement.testkit';
import { lancementDuProjet } from './lancementDeScenario';
import { ecrireActeur } from './monde/combatants';
import { emptyNarratif } from './monde/campaignNarratif';
import { jugerLaPiste } from './pistage';
import { A, B, C, CONQUERANTS, D, ENTREES, LIEUX, REGLAGE, carte, jeu, jouerLesOps, ordonnerAuSiege, poserSous, sceneDu } from './tourDeCampagne.testkit';
import { gesteDePister, type OrdreDeCampagne, type ReglageDuTour } from './tourDeCampagne';
import { draineLeTour, resoudreAuSiege } from '../tourAuSiege.testkit';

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
function groupe(reglage: ReglageDuTour = PISTE, pisteurs: readonly string[] = ['meneur']): string {
  const scenes = [...LIEUX, 'route'].map((l) => sceneDu(l));
  const contenu = { ...jeu(reglage), profilsDeCompagnie: { conquerants: CONQUERANTS } } as unknown as JeuOuvert;
  ouverte = ouvrirLeLancement(ENTREES, contenu, () => lancementDuProjet({ scenes, worldMap: carte(), narratif: emptyNarratif() }, [], scenes[0].id, null), () => {});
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

  it('réussi : elle suit la proie jusqu’où son ordre la mène, et y arrive après elle', () => {
    const g = groupe();
    const x = proieEnB();
    tour({ verbe: 'pister', proie: x }, 5);
    expect([issues(), lieuDe(x), lieuDe(g)]).toEqual([['suivie'], C, C]);
    expect(arrivees()).toEqual([x, g]);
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

  it('la proie n’en apprend rien : ni ordre ni piste dans son récit', () => {
    const g = groupe();
    const x = proieEnB();
    tour({ verbe: 'pister', proie: x }, 95);
    const lignes = etat().faitsDuTour.map(({ fait }) => fait).filter((f) => 'compagnie' in f && (f.compagnie as { id: string }).id === g);
    expect(lignes.map((f) => f.genre)).toContain('ordre');
    expect(JSON.stringify(lignes.filter((f) => f.genre === 'ordre'))).not.toContain(x);
  }, 60_000);
});
