/**
 * LE CAMP D'UNE BANDE (`ReglageDuTour.depuisLeCamp`, MyEdO/game#7875) : elle vit à son camp, sort une fois par tour vers un lieu à
 * sa portée, s'y bat ou y fouille, et rentre ; elle guette les abords d'un lieu, piste plus loin que sa portée, porte son camp où on
 * l'accueille. Banc du tour, la chaîne A-B-C-D-E, A un camp, les autres des lieux à fouiller.
 */
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import { FACTIONS_DU_BANC, GUILDE, LIGUE } from '../engine/factionsDeTest.testkit';
import { catalogueDu } from '../engine/catalogueDu';
import { tenantDe } from '../engine/factions';
import type { IdDeLieu } from '../lib/idDeLieu';
import { bibliothequeDeLHote, remplacerLaBibliotheque } from '../hote/catalogue';
import { bilanDeLaSemaine } from '../hote/bilanDeLaSemaine';
import { redigerLEntree } from '../hote/journal';
import { ouvrirLeLancement, type JeuOuvert, type PartieAuGroupe } from '../hote/partie';
import { rouverteChangee } from '../hote/sauvegardes.testkit';
import { lesDesA } from './battleRng.testkit';
import { jeuBranche } from './branchement';
import { leveUneRecrue } from './besoinsDeCompagnie';
import { campDe } from './camps';
import { campEnVue } from './campEnVue';
import { compagnieParId } from './compagnies';
import { engage } from './creation/engagement.testkit';
import { lancementDuProjet } from './lancementDeScenario';
import { ecrireActeur } from './monde/combatants';
import { flowFromEffects } from './monde/flow';
import { emptyNarratif } from './monde/campaignNarratif';
import { lireSave, snapshotSave } from './persistance/save';
import {
  A,
  B,
  C,
  CONQUERANTS,
  D,
  E,
  ENTREES,
  GARDIENS,
  LIEUX,
  REGLAGE,
  carte,
  jeu,
  jouerLesOps,
  ordonnerAuSiege,
  poserSous,
  sceneDu,
} from './tourDeCampagne.testkit';
import { ordresDuSiege } from './tourDeCampagne/sieges';
import { rencontresDuMonde, seParlent } from './tourDeCampagne/croisements';
import { type OrdreDeCampagne, type ReglageDuTour } from './tourDeCampagne/etat';
import { hommesFaceA } from './tourDeCampagne/conduite';
import { ordreDeLIA } from './tourDeCampagne/forces';
import type { WorldMap } from './worldMap';
import { jouerLeTourDeCampagne } from '../hote/tour';
import { choisirSansJoueur } from '../hote/rencontre';
import { regardDe } from './vueDesBandes';
import { draineLeTour, resoudreAuSiege } from '../tourAuSiege.testkit';
import { refermer } from './stateFields';

let bibliotheque: ReturnType<typeof bibliothequeDeLHote>;
beforeAll(() => {
  bibliotheque = bibliothequeDeLHote();
  remplacerLaBibliotheque({ ...BIBLIOTHEQUE, 'factions.json': FACTIONS_DU_BANC });
});
afterAll(() => remplacerLaBibliotheque(bibliotheque));

const DU_CAMP = { ...REGLAGE, vue: 'voisins', pistage: true, depuisLeCamp: true } satisfies ReglageDuTour;

/** La chaîne du banc : A, un camp qui accueille les deux factions, `camps` d'autres camps, le reste des lieux à fouiller, `tenus` par faction. */
function chaine(tenus: Partial<Record<IdDeLieu, string>> = {}, camps: Partial<Record<IdDeLieu, readonly string[]>> = {}): WorldMap {
  const c = carte();
  const heberge: Partial<Record<string, readonly string[]>> = { [A]: [LIGUE, GUILDE], ...camps };
  return { ...c, places: c.places.map(({ tenant: _tenant, ...p }) => ({
    ...p, ...(p.id in heberge ? { heberge: heberge[p.id] } : { site: { table: { id: 'cite-temple' } } }), ...(tenus[p.id] ? { tenant: { faction: { id: tenus[p.id] } } } : {}),
  })) } as WorldMap;
}

let ouverte: PartieAuGroupe | undefined;
afterEach(() => { vi.restoreAllMocks(); ouverte?.partie.fermer(); ouverte = undefined; });
const etat = () => ouverte!.partie.etat();
const bande = (id: string) => compagnieParId(etat(), id)!;
const lieuDe = (id: string) => bande(id).position?.lieu;
const tenant = (lieu: IdDeLieu) => { const t = tenantDe(etat(), { lieu }); return t && 'faction' in t ? t.faction.id : null; };
const contenu = (reglage: ReglageDuTour) => ({ ...jeu(reglage), profilsDeCompagnie: { conquerants: CONQUERANTS, gardiens: GARDIENS } }) as unknown as JeuOuvert;

/** Le groupe (« meneur », « second »), de la ligue, au camp A de la carte `monde`, le meneur sachant pister. */
function groupe(monde = chaine(), reglage: ReglageDuTour = DU_CAMP): string {
  const scenes = [...LIEUX, 'route'].map((l) => sceneDu(l));
  ouverte = ouvrirLeLancement(ENTREES, contenu(reglage), () => lancementDuProjet({ scenes, worldMap: monde, narratif: emptyNarratif() }, [], scenes[0].id, null), () => {});
  for (const id of ['meneur', 'second']) etat().recruterLeHeros(engage(id));
  jeuBranche()!.set((s) => ecrireActeur(s, ['meneur'], (h) => ({ ...h, skills: [...h.skills.filter((x) => x.id !== 'pistage'), { id: 'pistage', characteristic: 'initiative', advances: 20 }] })));
  jouerLesOps(ouverte, { op: 'deplacerCompagnie', vers: { lieu: { id: A } } } as never, { op: 'changerDeFaction', faction: { id: LIGUE } } as never);
  return etat().compagnieDuGroupe;
}
/** Le tour résolu, le groupe à l'ordre `ordre`, chaque d10 et chaque d100 à 5. */
function tour(ordre: OrdreDeCampagne): void {
  if (!etat().lieuOuvert) etat().ouvrirLeLieu();
  expect(ordonnerAuSiege(ouverte!, etat().compagnieDuGroupe, ordre)).toMatchObject({ issue: 'appliquee' });
  expect(etat().refus ?? null).toBeNull();
  lesDesA(5, 5, () => { resoudreAuSiege(ouverte!); draineLeTour(ouverte!); });
}
const offre = () => ordresDuSiege(etat(), etat().net.mySeat)[0].offre;
const vers = (verbe: 'sortir' | 'camper' | 'embusquer') => offre().flatMap((o) => (o.verbe === verbe && 'lieu' in o ? [o.lieu] : []));
const arrivees = (id: string) => etat().faitsDuTour.flatMap(({ fait }) => (fait.genre === 'arrivee' && fait.compagnie.id === id ? [fait.lieu.id] : []));
const rencontres = () => etat().faitsDuTour.flatMap(({ fait }) => (fait.genre === 'rencontre' ? [fait.camps.flat().map((c) => c.id)] : []));

describe('une bande vit à son camp (MyEdO/game#7875)', () => {
  it('elle sort au voisin de son camp, le prend, et rentre la même semaine ; elle le tient sans y rester', () => {
    const g = groupe();
    tour({ verbe: 'sortir', lieu: B });
    expect([arrivees(g), lieuDe(g), bande(g).camp, tenant(B)]).toEqual([[B], A, A, LIGUE]);
    expect([etat().tourDeCampagne!.numero, etat().tourDeCampagne!.trajets, etat().lieuOuvert]).toEqual([2, {}, true]);
  }, 60_000);

  it('à portée : les voisins de son camp, les lieux qu’elle tient et leurs voisins ; ni route à prendre, ni route à guetter', () => {
    groupe();
    expect([vers('sortir'), vers('embusquer')]).toEqual([[B], [B]]);
    expect(new Set(offre().map((o) => o.verbe))).toEqual(new Set(['tenir', 'sortir', 'embusquer']));
    ordonnerAuSiege(ouverte!, etat().compagnieDuGroupe, { verbe: 'sortir', lieu: C });
    expect([etat().refus?.raison.motif, etat().tourDeCampagne!.ordres]).toEqual(['ordreNonOffert', {}]);
    ouverte!.partie.fermer();
    groupe(chaine({ [C]: LIGUE }));
    expect(vers('sortir')).toEqual([B, C, D]);
  });

  it('elle sort plus loin que ses voisins d’un trait, route après route, et une save prise en chemin se relit', () => {
    const g = groupe(chaine({ [C]: LIGUE }));
    const { get, set } = jeuBranche()!;
    const relues: boolean[] = [];
    const ecrire = get().ecrireAuJournal;
    set({ ecrireAuJournal: (...x: Parameters<typeof ecrire>) => {
      const ecrites = ecrire(...x);
      if (get().tourDeCampagne?.trajets[g]) relues.push(typeof lireSave(JSON.stringify(snapshotSave(get(), '2026-12-26T00:00:00Z')), null) === 'object');
      return ecrites;
    } } as never);
    tour({ verbe: 'sortir', lieu: D });
    expect([arrivees(g), lieuDe(g), tenant(D), tenant(B)], 'elle prend où elle sort, pas où elle passe').toEqual([[B, C, D], A, LIGUE, null]);
    expect(relues.length).toBeGreaterThan(0);
    expect(relues.every(Boolean)).toBe(true);
  }, 60_000);

  it('elle porte son camp où on l’accueille, à portée, et y vit ensuite', () => {
    const g = groupe(chaine({}, { [B]: [LIGUE] }));
    expect([vers('sortir'), vers('camper')], 'un camp ne se fouille pas').toEqual([[], [B]]);
    tour({ verbe: 'camper', lieu: B });
    expect([bande(g).camp, lieuDe(g), tenant(B)]).toEqual([B, B, null]);
    expect([vers('sortir'), vers('camper')]).toEqual([[C], [A]]);
  }, 60_000);

  it('nul camp ne l’accueille s’il ne nomme pas sa faction', () => {
    groupe(chaine({}, { [B]: [GUILDE] }));
    expect(vers('camper')).toEqual([]);
  });

  it('son repaire perdu, elle se replie à la fin de la semaine sur le camp le plus proche qui l’accueille, et le récit le dit ; la carte le nomme perdu', () => {
    const c = chaine({ [A]: LIGUE }, { [C]: [LIGUE], [D]: [GUILDE], [E]: [LIGUE] });
    const g = groupe({ ...c, places: c.places.map((p) => (p.id === A ? { ...p, heberge: [LIGUE], site: { table: { id: 'cite-temple' } } } : p)) } as WorldMap);
    tour({ verbe: 'tenir' });
    expect([bande(g).camp, lieuDe(g)], 'tenu, il reste son camp').toEqual([A, A]);
    jeuBranche()!.set((s) => ({ tenants: { ...s.tenants, [A]: { faction: { id: GUILDE } } } }));
    tour({ verbe: 'sortir', lieu: B });
    expect([bande(g).camp, lieuDe(g)]).toEqual([C, C]);
    const dit = etat().journal.flatMap((e) => (e.sorte === 'tour' && e.fait.genre === 'repli' ? [redigerLEntree(e)] : []));
    expect(dit).toHaveLength(1);
    expect(dit[0]).toMatch(/Lieu 0.*Lieu 2/s);
    const vue = campEnVue({ ...etat(), catalogue: catalogueDu(etat()) })!;
    expect(vue.lieux.map((l) => [l.id, l.perdu, l.ferme])).toEqual([[A, true, false], [B, false, false], [D, false, true], [E, false, false]]);
    expect(typeof lireSave(JSON.stringify(snapshotSave(etat(), '2026-12-26T00:00:00Z')), null), 'la save se relit').toBe('object');
  }, 60_000);

  it('deux bandes ennemies vivent au même camp sans se battre, et se battent dans la cité', () => {
    const g = groupe();
    const x = poserSous(ouverte!, 'Voisins', ['v1', 'v2'], A, GUILDE, 'gardiens');
    expect([rencontresDuMonde(etat()), seParlent(etat())(bande(g), bande(x), A)]).toEqual([[], false]);
    jeuBranche()!.set((s) => ({ compagnies: s.compagnies.map((c) => ({ ...c, position: { lieu: B } })) }));
    expect(rencontresDuMonde(etat()).map((r) => r.camps.flat().sort())).toEqual([[g, x].sort()]);
  });

  it('elle voit son camp et tout ce qui est à sa portée', () => {
    const g = groupe(chaine({ [C]: LIGUE }));
    const [pres, loin] = [D, E].map((lieu, i) => poserSous(ouverte!, `Bande ${i}`, [`b${i}`], lieu, GUILDE, 'gardiens'));
    const regard = regardDe(etat(), bande(g));
    expect([pres, loin].map((id) => regard(bande(id)).vue)).toEqual([true, false]);
  });

  it.each([[DU_CAMP, true], [REGLAGE, false]] as const)('une bande de l’IA recrute à son camp, qu’il soit ou non à sa faction, et sortie comme rentrée (cas %#)', (reglage, recrute) => {
    groupe(chaine(), reglage);
    const voisins = poserSous(ouverte!, 'Voisins', ['v1'], A, GUILDE, 'gardiens');
    const leve = () => leveUneRecrue(etat(), voisins);
    const rentree = leve();
    jeuBranche()!.set((s) => ({ compagnies: s.compagnies.map((c) => (c.id === voisins ? { ...c, position: { lieu: B } } : c)) }));
    expect([rentree, leve()]).toEqual([recrute, recrute]);
  });

  it('une menace est connue de toute la cité, et compte pour sa valeur, non pour son nombre (MyEdO/game#5215)', () => {
    const g = groupe(chaine({}, { [E]: [GUILDE] }));
    jeuBranche()!.set((s) => ({ profilsDeCompagnie: { ...s.profilsDeCompagnie, bete: { ...GARDIENS, menace: 3 } } }));
    const m = poserSous(ouverte!, 'La Bête', ['bete'], E, GUILDE, 'bete');
    const force = () => hommesFaceA({ ...etat(), catalogue: catalogueDu(etat()) }, bande(g), bande(m));
    expect([regardDe(etat(), bande(g))(bande(m)).vue, force()]).toEqual([true, expect.closeTo(1, 0)]);
    jeuBranche()!.set((s) => ecrireActeur(s, ['bete'], (h) => ({ ...h, characteristics: { ...h.characteristics, 'capacite-de-combat': 90, force: 90, endurance: 90 } })));
    expect(force()).toBeGreaterThan(2);
  });

  it('elle guette les abords d’un lieu : la proie est la bande qui y sort ; personne ne vient, la semaine est perdue', () => {
    const g = groupe();
    const x = poserSous(ouverte!, 'Proie', ['p1'], A, GUILDE, 'conquerants');
    tour({ verbe: 'embusquer', lieu: B });
    expect(etat().faitsDuTour.flatMap(({ fait }) => (fait.genre === 'embuscade' ? [[fait.bande.id, fait.proie.id]] : []))).toEqual([[g, x]]);
    expect(redigerLEntree(etat().journal.find((e) => e.sorte === 'tour' && e.fait.genre === 'ordre' && e.fait.compagnie.id === g)!)).toContain('guette les abords de Lieu 1');
    ouverte!.partie.fermer();
    const seule = groupe();
    tour({ verbe: 'embusquer', lieu: B });
    expect([lieuDe(seule), etat().faitsDuTour.some(({ fait }) => fait.genre === 'embuscade'), etat().tourDeCampagne!.numero]).toEqual([A, false, 2]);
  }, 60_000);

  it('elle suit une bande où elle sort, même hors de sa portée, et rentre', () => {
    const g = groupe();
    // La première graine, mesurée de 1 à 16, où le groupe gagne : vaincu, il peut être anéanti.
    jeuBranche()!.set((s) => ({ tourDeCampagne: { ...s.tourDeCampagne!, graine: 3 } }));
    const x = poserSous(ouverte!, 'Proie', ['p1', 'p2'], B, GUILDE, 'conquerants');
    // La proie ne sait plus se battre : vaincu, le groupe pourrait être anéanti.
    jeuBranche()!.set((s) => ecrireActeur(s, ['p1', 'p2'], (h) => ({ ...h, wounds: { ...h.wounds, current: 1 }, characteristics: { ...h.characteristics, 'capacite-de-combat': 5, 'capacite-de-tir': 5, agilite: 5 } })));
    jeuBranche()!.set((s) => ({ tenants: { ...s.tenants, [B]: { faction: { id: GUILDE } } } }));
    expect(vers('sortir')).toEqual([B]);
    tour({ verbe: 'pister', proie: x });
    expect([arrivees(x), arrivees(g)]).toEqual([[C], [B, C]]);
    expect([rencontres(), lieuDe(g), bande(g).camp], 'la rencontre attend son joueur, sur place').toEqual([[[g, x]], C, A]);
    jouerLeTourDeCampagne(ouverte as never, contenu(DU_CAMP) as never, { choisir: (f, vue) => (f.cle === 'destin' ? { type: 'fenetreChoisir', args: ['destin', 'issue', 'accepter'] } as never : choisirSansJoueur(f, vue)) });
    expect([etat().tourDeCampagne!.numero, lieuDe(g), lieuDe(x)]).toEqual([2, A, B]);
  }, 60_000);

  it('une bande de l’IA sort et rentre chaque semaine, et tient ce qu’elle a pris', () => {
    groupe(chaine({}, { [E]: [GUILDE] }));
    const x = poserSous(ouverte!, 'Conquérants', ['q1', 'q2'], E, GUILDE, 'conquerants');
    tour({ verbe: 'tenir' });
    expect([arrivees(x), lieuDe(x), tenant(D)]).toEqual([[D], E, GUILDE]);
    tour({ verbe: 'tenir' });
    expect([arrivees(x), lieuDe(x), tenant(C)]).toEqual([[D, D, C], E, GUILDE]);
  }, 60_000);

  it('sortie où nul ne se bat, elle fouille les lieux, si le jeu les ouvre à la bataille', () => {
    groupe(chaine({}, { [E]: [GUILDE] }), { ...DU_CAMP, fouille: { vainqueur: 10 } });
    const x = poserSous(ouverte!, 'Fouilleurs', ['f1', 'f2'], E, GUILDE, 'conquerants');
    tour({ verbe: 'tenir' });
    const seule = etat().journal.find((e) => e.sorte === 'tour' && e.fait.genre === 'croisement')!;
    expect(seule).toMatchObject({ fait: { lieu: { id: D }, compagnies: [{ id: x }], fouilles: [{ id: x }] } });
    expect(redigerLEntree(seule)).toBe('Fouilleurs ne trouve personne à Lieu 3.');
  }, 60_000);

  it.each<[string, readonly string[], string]>([
    ['nul hostile en vue', [], 'explorer'],
    ['une bande ennemie au seul quartier à sa portée', ['g1', 'g2'], 'conquerir'],
  ])('sous son seuil de repli, une bande de l’IA sort fouiller où nul hostile ne se voit, et suit ses autres buts sinon : %s', (_cas, ennemis, but) => {
    groupe(chaine({}, { [E]: [GUILDE] }), { ...DU_CAMP, fouille: { vainqueur: 10 } });
    const pesee = { ...CONQUERANTS, effectif: 4, ordres: { ...CONQUERANTS.ordres!, buts: { conquerir: 1, explorer: 0.2 }, seuilDeRepli: 0.8 } };
    jeuBranche()!.set((s) => ({ profilsDeCompagnie: { ...s.profilsDeCompagnie, conquerants: pesee } }));
    const x = poserSous(ouverte!, 'Rescapés', ['q1', 'q2'], E, GUILDE, 'conquerants');
    if (ennemis.length) poserSous(ouverte!, 'Gardes', ennemis, D, LIGUE, 'gardiens');
    const { ordre, motif } = ordreDeLIA({ ...etat(), catalogue: catalogueDu(etat()) }, x);
    expect([ordre, motif?.but]).toEqual([{ verbe: 'sortir', lieu: D }, but]);
  });

  it('la partie rouverte garde le camp et l’ordre de la semaine ; une save sans camp le prend où sa bande se tient', () => {
    const g = groupe(chaine({}, { [B]: [LIGUE] }));
    tour({ verbe: 'camper', lieu: B });
    expect(ordonnerAuSiege(ouverte!, g, { verbe: 'sortir', lieu: C })).toMatchObject({ issue: 'appliquee' });
    ouverte = rouverteChangee(ouverte!, (data) => data, contenu(DU_CAMP));
    expect([bande(g).camp, etat().tourDeCampagne!.ordres[g]]).toEqual([B, { verbe: 'sortir', lieu: C }]);
    ouverte = rouverteChangee(ouverte, (data) => ({ ...data, compagnies: data.compagnies.map(({ camp: _camp, ...c }) => c) }), contenu(DU_CAMP));
    expect([bande(g).camp, campDe(etat(), bande(g))]).toEqual([undefined, B]);
    resoudreAuSiege(ouverte);
    draineLeTour(ouverte);
    expect([bande(g).camp, lieuDe(g), tenant(C)]).toEqual([B, B, LIGUE]);
  }, 60_000);

  it('elle passe chez elle sans y perdre la semaine : à un lieu qu’elle tient, puis à son camp ; ni ailleurs, ni une fois le lieu perdu ; le tour la ramène', () => {
    const g = groupe(chaine({ [C]: LIGUE }));
    const passer = (lieu: IdDeLieu) => { jeuBranche()!.set({ ...refermer('refus'), lieuOuvert: false }); etat().passerChezSoi(g, lieu); return [lieuDe(g), etat().refus?.raison.motif ?? null]; };
    expect(passer(D), 'ni à elle, ni son camp').toEqual([A, 'ordreNonOffert']);
    expect([passer(C), etat().lieuOuvert], 'elle y arrive comme à tout lieu').toEqual([[C, null], true]);
    expect([etat().tourDeCampagne!.numero, bande(g).camp, new Set(offre().map((o) => o.verbe))]).toEqual([1, A, new Set(['tenir'])]);
    expect(passer(A)).toEqual([A, null]);
    passer(C);
    tour({ verbe: 'tenir' });
    expect([etat().tourDeCampagne!.numero, lieuDe(g), bande(g).camp]).toEqual([2, A, A]);
    jeuBranche()!.set((s) => ({ tenants: { ...s.tenants, [C]: { faction: { id: GUILDE } } } }));
    expect(passer(C), 'perdu').toEqual([A, 'ordreNonOffert']);
  }, 60_000);

  it('la carte vue du camp dit ce qu’un lieu rapporte à qui le tient, ce qu’il lui ouvre et ce qui s’y ordonne', () => {
    const rapporte = flowFromEffects([{ type: 'ops', on: 'heros', ops: [{ op: 'money', montant: { brass: 480 } }, { op: 'giveTrapping', objet: { id: 'malepierre-brute' }, count: 2 }, { op: 'corruptionExposure', niveau: 'moderee', nature: 'physique' }] }] as never);
    const auTenant = { kind: 'tenant', lieu: { lieu: { id: B } }, tenant: { factionDuGroupe: true } };
    const service = (id: string, plus: object) => ({ id, kind: { id: 'place' }, label: id, offres: [{ id: 'offre', label: 'Offre', flow: rapporte, temps: { minutes: 0 } }], ...plus });
    const c = chaine();
    const g = groupe({ ...c, places: c.places.map((p) => (p.id === B ? { ...p, rapporte, services: [service('recruteur', { when: auTenant, refus: { texte: 'Fermé.' } }), service('auberge', {}), service('chasse', { when: { kind: 'not', of: auTenant }, refus: { texte: 'Fermé.' } })] } : p)) } as WorldMap);
    const vue = () => campEnVue({ ...etat(), catalogue: catalogueDu(etat()) })!;
    const lieu = (id: IdDeLieu) => vue().lieux.find((l) => l.id === id)!;
    expect([vue().camp, vue().revenir, vue().lieux.map((l) => [l.id, l.aPortee])]).toEqual([A, null, [[B, true], [C, false], [D, false], [E, false]]]);
    expect(lieu(B)).toMatchObject({
      sien: false, treve: false, passer: null, ouvertures: ['recruteur', 'auberge'].map((id) => ({ id, nom: id, recrute: false })),
      apports: [{ genre: 'bourse', sous: 480 }, { genre: 'objet', objet: 'malepierre-brute', n: 2 }, { genre: 'exposition', niveau: 'moderee' }],
    });
    expect([lieu(B).gestes.map((x) => [x.ordre, x.refus]), lieu(C).gestes]).toEqual([[['sortir', null], ['embusquer', null]], []]);
    jeuBranche()!.set((s) => ({ tenants: { ...s.tenants, [B]: { faction: { id: LIGUE } } } }));
    expect([lieu(B).sien, lieu(C).aPortee, lieu(B).passer]).toEqual([true, true, { geste: { verbe: 'passerChezSoi', args: [g, B] }, refus: null }]);
  });

  it('le bilan dit qui lui a pris un lieu et ce qui s’y ferme, sauf s’il est repris', () => {
    const auTenant = { kind: 'tenant', lieu: { lieu: { id: D } }, tenant: { factionDuGroupe: true } };
    const service = { id: 'recruteur', kind: { id: 'place' }, label: 'Le recruteur', offres: [{ id: 'offre', label: 'Offre', flow: flowFromEffects([]), temps: { minutes: 0 } }], when: auTenant, refus: { texte: 'Fermé.' } };
    const c = chaine({ [D]: LIGUE }, { [E]: [GUILDE] });
    groupe({ ...c, places: c.places.map((p) => (p.id === D ? { ...p, services: [service] } : p)) } as unknown as WorldMap);
    poserSous(ouverte!, 'Conquérants', ['q1', 'q2'], E, GUILDE, 'conquerants');
    tour({ verbe: 'tenir' });
    expect(tenant(D)).toBe(GUILDE);
    expect(etat().faitsDuTour.flatMap(({ fait }) => (fait.genre === 'prise' ? [[fait.lieu.id, fait.tenant.id, fait.ancien?.id]] : []))).toEqual([[D, GUILDE, LIGUE]]);
    const bilan = () => bilanDeLaSemaine(etat(), { entrees: etat().journal, depart: 0 }).bande;
    expect(bilan()).toEqual([
      { icone: 'creature/cornes', nom: 'Lieu 3', valeur: 'perdu', dit: 'Nouveau tenant : La guilde', mal: true },
      { icone: 'interface/verrou', nom: 'Lieu 3', valeur: 'fermé pour vous : Le recruteur', mal: true },
    ]);
    jeuBranche()!.set((s) => ({ tenants: { ...s.tenants, [D]: { faction: { id: LIGUE } } } }));
    expect(bilan()).toHaveLength(1);
  }, 60_000);

  it('sans le réglage, une bande reste où elle marche et ne reçoit aucun ordre de camp', () => {
    const g = groupe(chaine(), { ...DU_CAMP, depuisLeCamp: undefined });
    expect(new Set(offre().map((o) => o.verbe))).toEqual(new Set(['tenir', 'embusquer', 'deplacer']));
    tour({ verbe: 'deplacer', route: 'route-0', vers: { lieu: B }, mode: 'pied' as never });
    expect([lieuDe(g), bande(g).camp]).toEqual([B, undefined]);
  }, 60_000);
});
