/**
 * LES ÉCLAIREURS (`ReglageDuTour.eclaireurs`, MyEdO/game#7875) : un membre part à un lieu hors de vue, manque la bataille, et son
 * rapport, vrai ou faux, s'écrit au souvenir de sa bande ; un Échec Stupéfiant le livre à l'ennemi. Banc du tour, la chaîne A-B-C-D-E.
 * ADE II 08 l.102
 */
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import { FACTIONS_DU_BANC, GUILDE, LIGUE } from '../engine/factionsDeTest.testkit';
import type { IdDeLieu } from '../lib/idDeLieu';
import { bibliothequeDeLHote, remplacerLaBibliotheque } from '../hote/catalogue';
import { ouvrirLeLancement, type JeuOuvert, type PartieAuGroupe } from '../hote/partie';
import { imposerLesD100, lesDesA } from './battleRng.testkit';
import { mondeEnVue } from './carteEnVue';
import { compagnieParId, enLice, membresDebout } from './compagnies';
import { engage } from './creation/engagement.testkit';
import { partirEnEclaireur, rentrerLesEclaireurs } from './eclaireurs';
import { jeuBranche } from './branchement';
import { lancementDuProjet } from './lancementDeScenario';
import { emptyNarratif } from './monde/campaignNarratif';
import { fenetreDeLaBande } from './partieDeLaBande';
import { A, B, C, CONQUERANTS, D, ENTREES, LIEUX, REGLAGE, carte, jeu, jouerLesOps, ordonnerAuSiege, poserSous, sceneDu } from './tourDeCampagne.testkit';
import { refusDEnvoyerUnEclaireur } from './tourDeCampagne/cloture';
import { type ReglageDuTour } from './tourDeCampagne/etat';
import { draineLeTour, resoudreAuSiege } from '../tourAuSiege.testkit';

let bibliotheque: ReturnType<typeof bibliothequeDeLHote>;
beforeAll(() => {
  bibliotheque = bibliothequeDeLHote();
  remplacerLaBibliotheque({ ...BIBLIOTHEQUE, 'factions.json': FACTIONS_DU_BANC.map((f) => (f.id === GUILDE ? { ...f, captifs: 'rancon' } : f)) } as never);
});
afterAll(() => remplacerLaBibliotheque(bibliotheque));

const VOILE = { ...REGLAGE, vue: 'voisins' } satisfies ReglageDuTour;
const ECLAIRE = { ...VOILE, eclaireurs: true } satisfies ReglageDuTour;
const TENEURS = { ...CONQUERANTS, ordres: { buts: {}, portee: 10 } };

let ouverte: PartieAuGroupe | undefined;
afterEach(() => { vi.restoreAllMocks(); ouverte?.partie.fermer(); ouverte = undefined; });
const etat = () => ouverte!.partie.etat();
const bande = (id: string) => compagnieParId(etat(), id)!;
/** Le groupe (« meneur », « second »), de la ligue, au lieu A, sous le réglage `reglage`. */
function groupe(reglage: ReglageDuTour = ECLAIRE): string {
  const scenes = [...LIEUX, 'route'].map((l) => sceneDu(l));
  const contenu = { ...jeu(reglage), profilsDeCompagnie: { conquerants: CONQUERANTS, teneurs: TENEURS } } as unknown as JeuOuvert;
  ouverte = ouvrirLeLancement(ENTREES, contenu, () => lancementDuProjet({ scenes, worldMap: carte(), narratif: emptyNarratif() }, [], scenes[0].id, null), () => {});
  for (const id of ['meneur', 'second']) etat().recruterLeHeros(engage(id));
  jouerLesOps(ouverte, { op: 'deplacerCompagnie', vers: { lieu: { id: A } } } as never, { op: 'changerDeFaction', faction: { id: LIGUE } } as never);
  return etat().compagnieDuGroupe;
}
const refus = (lieu: IdDeLieu) => refusDEnvoyerUnEclaireur(etat(), etat().compagnieDuGroupe, lieu)?.motif;
const envoyer = (lieu: IdDeLieu, bande = etat().compagnieDuGroupe) => jeuBranche()!.get().envoyerUnEclaireur(bande, lieu);
/** Le tour résolu, le groupe tenant, chaque d10 à `d10` et chaque d100 à `d100`. */
function tour(d10: number, d100: number): void {
  if (!etat().lieuOuvert) etat().ouvrirLeLieu();
  expect(ordonnerAuSiege(ouverte!, etat().compagnieDuGroupe, { verbe: 'tenir' }).issue).toBe('appliquee');
  lesDesA(d10, d100, () => { resoudreAuSiege(ouverte!); draineLeTour(ouverte!); });
}
const auPlan = (id: string) => mondeEnVue(etat())!.compagnies.find((c) => c.id === id);
const dits = () => etat().faitsDuTour.map(({ fait }) => fait).filter((f) => f.genre === 'eclaireur' || f.genre === 'prisonniers');

describe('partir en éclaireur (MyEdO/game#7875)', () => {
  it('vers un lieu hors de vue, un seul par semaine, jamais le chef ; sans le réglage, personne', () => {
    const g = groupe();
    expect([refus(B), refus(D)]).toEqual(['lieuEnVue', undefined]);
    envoyer(D);
    expect([bande(g).eclaireur, refus(D)]).toEqual([{ membre: 'second', lieu: D }, 'eclaireurEnRoute']);
    ouverte!.partie.fermer();
    groupe(VOILE);
    expect(refus(D)).toBe('aucunTour');
  });

  it('parti, il n’est plus de ceux par qui sa bande agit et se bat ; rentré, il en est', () => {
    const g = groupe();
    envoyer(D);
    expect(membresDebout(etat(), g).map((h) => h.id)).toEqual(['meneur']);
    expect(refus(D)).toBe('eclaireurEnRoute');
    tour(5, 5);
    expect([membresDebout(etat(), g).map((h) => h.id), bande(g).eclaireur, enLice(etat(), bande(g))]).toEqual([['meneur', 'second'], undefined, true]);
  }, 60_000);

  it('réussi : la bande du lieu, son effectif et ses carrières', () => {
    const g = groupe();
    const x = poserSous(ouverte!, 'Cachés', ['c1', 'c2', 'c3', 'c4'], D, GUILDE, 'teneurs');
    expect(auPlan(x)).toBeUndefined();
    envoyer(D);
    tour(1, 5);
    expect(bande(g).aVu![x]).toMatchObject({ lieu: D, effectif: 4, minute: etat().gameTime });
    expect(bande(g).aVu![x].composition).toHaveLength(4);
    expect(auPlan(x)).toMatchObject({ effectif: 4, membres: [], ou: { lieu: D } });
    expect(auPlan(x)!.composition).toHaveLength(4);
    expect(dits()).toMatchObject([{ genre: 'eclaireur', heros: { id: 'second' }, vues: [{ bande: { id: x }, effectif: 4 }] }]);
  }, 60_000);

  it.each([[1, 2], [10, 6]])('raté, d10 à %i : %i hommes au lieu de quatre, sous la même forme, rien au récit ne le dit ; le vrai ne part chez aucun invité', (d10, faux) => {
    const g = groupe();
    const x = poserSous(ouverte!, 'Cachés', ['c1', 'c2', 'c3', 'c4'], D, GUILDE, 'teneurs');
    envoyer(D);
    tour(d10, 60);
    expect(bande(g).aVu![x]).toMatchObject({ lieu: D, effectif: faux });
    expect(bande(g).aVu![x].composition).toHaveLength(faux);
    expect(Object.keys(bande(g).aVu![x]).sort()).toEqual(['composition', 'effectif', 'lieu', 'minute']);
    expect(dits()).toMatchObject([{ vues: [{ bande: { id: x }, effectif: faux }] }]);
    const { data } = fenetreDeLaBande(etat(), g);
    const recue = data.compagnies!.find((c) => c.id === x)!;
    expect([recue.position, recue.reserve, recue.effectif, data.compagnies!.find((c) => c.id === g)!.aVu![x].effectif]).toEqual([null, [], undefined, faux]);
  }, 60_000);

  it('Échec Stupéfiant : pris par la bande du lieu, il est son captif', () => {
    const g = groupe();
    const x = poserSous(ouverte!, 'Geôliers', ['c1', 'c2'], D, GUILDE, 'teneurs');
    envoyer(D);
    tour(5, 96);
    expect(etat().detenus.flatMap((d) => ('captif' in d ? [[d.heros.id, d.compagnie, d.captif?.gardien, d.lieu.lieu]] : []))).toEqual([['second', g, x, D]]);
    expect(bande(g).aVu?.[x]).toBeUndefined();
  }, 60_000);

  it('Échec Stupéfiant : il sème ses poursuivants, ou nul ne le poursuit : bredouille', () => {
    const g = groupe();
    envoyer(D);
    tour(5, 96);
    expect([etat().detenus, dits()]).toMatchObject([[], [{ genre: 'eclaireur', vues: null }]]);
    const x = poserSous(ouverte!, 'Geôliers', ['c1', 'c2'], D, GUILDE, 'teneurs');
    envoyer(D);
    imposerLesD100(96, 1);
    const branche = jeuBranche()!;
    rentrerLesEclaireurs(branche.get, branche.set);
    expect([etat().detenus, bande(g).aVu?.[x]]).toEqual([[], undefined]);
  }, 60_000);

  it('le récit d’une autre bande ne dit rien de l’éclaireur', () => {
    groupe();
    const x = poserSous(ouverte!, 'Voisins', ['c1', 'c2', 'c3'], B, GUILDE, 'teneurs');
    partirEnEclaireur(jeuBranche()!.get, jeuBranche()!.set, x, D);
    expect(bande(x).eclaireur).toMatchObject({ lieu: D });
    tour(5, 5);
    const lignes = etat().journal.filter((e) => e.sorte === 'tour' && e.fait.genre === 'eclaireur');
    expect(lignes).toHaveLength(1);
    expect(lignes[0].ailleurs).toBe(true);
  }, 60_000);
});

describe('l’IA (MyEdO/game#7875)', () => {
  const partis = (membres: string[], reglage: ReglageDuTour = ECLAIRE) => {
    groupe(reglage);
    const x = poserSous(ouverte!, 'Conquérants', membres, C, GUILDE, 'conquerants');
    if (!etat().lieuOuvert) etat().ouvrirLeLieu();
    ordonnerAuSiege(ouverte!, etat().compagnieDuGroupe, { verbe: 'tenir' });
    resoudreAuSiege(ouverte!);
    draineLeTour(ouverte!);
    return etat().faitsDuTour.some(({ fait }) => fait.genre === 'eclaireur' && fait.compagnie.id === x);
  };
  it('envoie un éclaireur au lieu qu’elle vise sans en connaître les défenseurs ; ni à deux, ni sans le réglage', () => {
    expect(partis(['h1', 'h2', 'h3'])).toBe(true);
    ouverte!.partie.fermer();
    expect(partis(['h1', 'h2'])).toBe(false);
    ouverte!.partie.fermer();
    expect(partis(['h1', 'h2', 'h3'], VOILE)).toBe(false);
  }, 90_000);
});
