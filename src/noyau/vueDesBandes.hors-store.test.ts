/**
 * CE QU'UNE BANDE VOIT DES AUTRES (`ReglageDuTour.vue`, MyEdO/game#7875) : la carte à l'écran, l'IA et la partie envoyée à un joueur
 * lisent les bandes d'un même lieu ou d'un lieu voisin, et le dernier lieu connu des autres. Banc du tour, la chaîne A-B-C-D-E.
 */
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import { FACTIONS_DU_BANC, GUILDE, LIGUE } from '../engine/factionsDeTest.testkit';
import { bibliothequeDeLHote, remplacerLaBibliotheque } from '../hote/catalogue';
import { ouvrirLeLancement, type JeuOuvert, type PartieAuGroupe } from '../hote/partie';
import { mondeEnVue } from './carteEnVue';
import { compagnieParId } from './compagnies';
import { engage } from './creation/engagement.testkit';
import { refusDEclairer } from './eclaireurs';
import { lancementDuProjet } from './lancementDeScenario';
import { emptyNarratif } from './monde/campaignNarratif';
import { fenetreDeLaBande } from './partieDeLaBande';
import { A, B, C, CONQUERANTS, D, E, ENTREES, LIEUX, REGLAGE, carte, jeu, jouerLesOps, ordonnerAuSiege, poserSous, sceneDu } from './tourDeCampagne.testkit';
import { ordreDeLIA } from './tourDeCampagne/forces';
import { type ReglageDuTour } from './tourDeCampagne/etat';
import { draineLeTour, resoudreAuSiege } from '../tourAuSiege.testkit';

let bibliotheque: ReturnType<typeof bibliothequeDeLHote>;
beforeAll(() => {
  bibliotheque = bibliothequeDeLHote();
  remplacerLaBibliotheque({ ...BIBLIOTHEQUE, 'factions.json': FACTIONS_DU_BANC });
});
afterAll(() => remplacerLaBibliotheque(bibliotheque));

const VOILE = { ...REGLAGE, vue: 'voisins' } satisfies ReglageDuTour;
const CHASSEURS = { ...CONQUERANTS, ordres: { buts: { chasser: 1 }, portee: 10 } };
const TENEURS = { ...CONQUERANTS, ordres: { buts: {}, portee: 10 } };
const TENIR = { verbe: 'tenir' } as const;
/** L'ordre de marcher par la route `n` (`carte`) vers `lieu`. */
const marcher = (n: number, lieu: string) => ({ verbe: 'deplacer', route: `route-${n}`, vers: { lieu }, mode: 'pied' }) as never;

let ouverte: PartieAuGroupe | undefined;
afterEach(() => { ouverte?.partie.fermer(); ouverte = undefined; });
const etat = () => ouverte!.partie.etat();
/** Le groupe (« meneur »), de la ligue, au lieu `lieu`, sous le réglage `reglage`. */
function groupeEn(lieu: string, reglage: ReglageDuTour = VOILE): string {
  const scenes = [...LIEUX, 'route'].map((l) => sceneDu(l));
  const contenu = { ...jeu(reglage), profilsDeCompagnie: { chasseurs: CHASSEURS, teneurs: TENEURS } } as unknown as JeuOuvert;
  ouverte = ouvrirLeLancement(ENTREES, contenu, () => lancementDuProjet({ scenes, worldMap: carte(), narratif: emptyNarratif() }, [], scenes[0].id, null), () => {});
  etat().recruterLeHeros(engage('meneur'));
  jouerLesOps(ouverte, { op: 'deplacerCompagnie', vers: { lieu: { id: lieu } } } as never, { op: 'changerDeFaction', faction: { id: LIGUE } } as never);
  return etat().compagnieDuGroupe;
}
/** Le tour résolu, les ordres `ordres` donnés au siège de l'hôte. */
function tour(ordres: Readonly<Record<string, Parameters<typeof ordonnerAuSiege>[2]>>): void {
  if (!etat().lieuOuvert) etat().ouvrirLeLieu();
  for (const [id, ordre] of Object.entries(ordres)) expect(ordonnerAuSiege(ouverte!, id, ordre).issue).toBe('appliquee');
  resoudreAuSiege(ouverte!);
  draineLeTour(ouverte!);
}
/** La compagnie `id` posée à `vers`, l'écran du lieu fermé. */
function deplacer(id: string, vers: string): void {
  if (etat().lieuOuvert) etat().fenetreFermer('ecranDuLieu');
  jouerLesOps(ouverte!, { op: 'deplacerCompagnie', compagnie: { id }, vers: { lieu: { id: vers } } } as never);
}
const lieu = (id: string) => compagnieParId(etat(), id)!.position?.lieu;
/** Ce que le plan montre de la compagnie `id`. */
const auPlan = (id: string) => mondeEnVue(etat())!.compagnies.find((c) => c.id === id);

describe('la carte d’une bande (MyEdO/game#7875)', () => {
  it('voit celle du lieu voisin, son effectif sans ses membres ; pas celle à deux lieux ; sans le réglage, elle voit tout', () => {
    groupeEn(A);
    const voisine = poserSous(ouverte!, 'Voisine', ['v1', 'v2'], B, GUILDE, 'teneurs');
    const loin = poserSous(ouverte!, 'Lointaine', ['l1'], C, GUILDE, 'teneurs');
    expect([auPlan(voisine), auPlan(loin)]).toMatchObject([{ effectif: 2, membres: [], ou: { lieu: B } }, undefined]);
    expect(auPlan(voisine)).not.toHaveProperty('vueLe');
    ouverte!.partie.fermer();
    groupeEn(A, REGLAGE);
    const claire = poserSous(ouverte!, 'Lointaine', ['l1'], C, GUILDE, 'teneurs');
    expect(auPlan(claire)).toMatchObject({ effectif: 1, membres: [{ id: 'l1' }] });
  });

  it('sur place, ne voit que celle de son lieu ; un éclaireur part au lieu voisin, pas au-delà (MyEdO/game#7801)', () => {
    const g = groupeEn(A, { ...REGLAGE, vue: 'sur-place', eclaireurs: true });
    etat().recruterLeHeros(engage('second'));
    const [ici, voisine] = [A, B].map((l, k) => poserSous(ouverte!, `Bande ${l}`, [`x${k}`], l, GUILDE, 'teneurs'));
    expect([auPlan(ici), auPlan(voisine)]).toMatchObject([{ effectif: 1, ou: { lieu: A } }, undefined]);
    expect([A, B, C].map((l) => refusDEclairer(etat(), g, l)?.motif ?? null)).toEqual(['lieuEnVue', null, 'ordreNonOffert']);
  });

  it('sans un héros au groupe, qui observe voit toutes les bandes (MyEdO/game#7801)', () => {
    groupeEn(A, { ...REGLAGE, vue: 'sur-place' });
    const loin = poserSous(ouverte!, 'Lointaine', ['l1'], C, GUILDE, 'teneurs');
    expect(mondeEnVue({ ...etat(), party: [] })!.compagnies.find((c) => c.id === loin)).toMatchObject({ effectif: 1, membres: [{ id: 'l1' }], ou: { lieu: C } });
  });

  it('voit toujours celles de son joueur, où qu’elles soient', () => {
    groupeEn(A);
    const sienne = poserSous(ouverte!, 'Seconde', ['s1'], E, LIGUE, undefined);
    expect(auPlan(sienne)).toMatchObject({ effectif: 1, membres: [{ id: 's1' }] });
  });

  it('vue puis partie, elle garde son dernier lieu connu, sa date et son effectif d’alors', () => {
    const g = groupeEn(A);
    const x = poserSous(ouverte!, 'Coureuse', ['c1', 'c2'], B, GUILDE, 'teneurs');
    tour({ [g]: TENIR });
    const vue = compagnieParId(etat(), g)!.aVu![x];
    expect(vue).toMatchObject({ lieu: B, effectif: 2, minute: etat().gameTime });
    deplacer(x, D);
    tour({ [g]: TENIR });
    expect([lieu(x), etat().gameTime > vue.minute], 'prémisse').toEqual([D, true]);
    expect(auPlan(x)).toMatchObject({ effectif: 2, membres: [], vueLe: vue.minute, ou: { lieu: B } });
  }, 60_000);

  it('une bande qui arrive note qui elle y voit', () => {
    const g = groupeEn(A);
    const x = poserSous(ouverte!, 'Guetteuse', ['c1'], C, GUILDE, 'teneurs');
    tour({ [g]: marcher(0, B) });
    expect([lieu(g), compagnieParId(etat(), g)!.aVu?.[x], compagnieParId(etat(), x)!.aVu?.[g]]).toMatchObject([B, { lieu: C, effectif: 1 }, { lieu: B, effectif: 1 }]);
  }, 60_000);
});

describe('l’IA sous le même regard (MyEdO/game#7875)', () => {
  const vise = (id: string) => ordreDeLIA(etat() as never, id).motif;

  it('ne vise pas une bande jamais vue, que sans le réglage elle chasserait', () => {
    groupeEn(A, REGLAGE);
    let chasseur = poserSous(ouverte!, 'Chasseurs', ['h1'], C, GUILDE, 'chasseurs');
    expect(vise(chasseur)).toMatchObject({ but: 'chasser', cible: { lieu: A } });
    ouverte!.partie.fermer();
    groupeEn(A);
    chasseur = poserSous(ouverte!, 'Chasseurs', ['h1'], C, GUILDE, 'chasseurs');
    expect(vise(chasseur)).toBeUndefined();
  });

  it('sur place, elle voit tout, comme sans le réglage (MyEdO/game#7801)', () => {
    groupeEn(A, { ...REGLAGE, vue: 'sur-place' });
    const chasseur = poserSous(ouverte!, 'Chasseurs', ['h1'], C, GUILDE, 'chasseurs');
    expect(auPlan(chasseur), 'prémisse : le groupe ne la voit pas').toBeUndefined();
    expect(vise(chasseur)).toMatchObject({ but: 'chasser', cible: { lieu: A } });
  });

  it('vise celle qu’elle a vue où elle l’a vue ; le lieu revu vide, elle l’oublie', () => {
    const g = groupeEn(B);
    const chasseur = poserSous(ouverte!, 'Chasseurs', ['h1'], D, GUILDE, 'chasseurs');
    deplacer(g, C);
    tour({ [g]: marcher(1, B) });
    const souvenir = compagnieParId(etat(), chasseur)!.aVu?.[g];
    expect(souvenir, 'prémisse : vue').toBeDefined();
    deplacer(chasseur, E);
    deplacer(g, A);
    expect(vise(chasseur)).toMatchObject({ but: 'chasser', cible: { lieu: souvenir!.lieu } });
    deplacer(chasseur, C);
    expect(vise(chasseur)).toBeUndefined();
  }, 60_000);
});

describe('la partie qu’un joueur reçoit (MyEdO/game#7875)', () => {
  it('ne porte ni la place ni l’ordre d’une bande qu’il ne voit pas, ni ses souvenirs', () => {
    groupeEn(A);
    const sienne = poserSous(ouverte!, 'Bande', ['b1'], A, LIGUE, undefined);
    const x = poserSous(ouverte!, 'Cachottière', ['c1'], D, GUILDE, 'teneurs');
    const voisine = poserSous(ouverte!, 'Voisine', ['v1'], B, GUILDE, 'teneurs');
    const { data } = fenetreDeLaBande(etat(), sienne);
    const recue = (id: string) => data.compagnies!.find((c) => c.id === id)!;
    expect([recue(x).position, recue(x).reserve, recue(voisine).position?.lieu, recue(voisine).aVu]).toEqual([null, [], B, undefined]);
  });
});
