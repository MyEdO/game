/**
 * LES RUMEURS QUI VOYAGENT (MyEdO/game#7128) : une compagnie entend parler d'un site caché, ou de qui détient un objet à
 * grief ; la rumeur ouvre son brouillard et son choix d'expédition, passe à qui se tient au même lieu et lui parle, vieillit,
 * et peut mentir ; le groupe la lit au carnet, sans savoir si elle ment. Table des sites et carte CONSTRUITES
 * (`sites.testkit.ts`), les ruines cachées et le comptoir muni d'une auberge ; factions de fixture.
 * EDOC 053 l.23-27 ; Lustria 84 l.9-11.
 */
import { describe, expect, it } from 'vitest';
import { bibliothequeAvecLesFactions, GUILDE, LIGUE } from '../engine/factionsDeTest.testkit';
import { etablissementDeTest, lieuDeTest } from '../engine/lieuDeTest.testkit';
import { withBourseMoney } from '../engine/bourse';
import { createHero } from '../engine/character';
import { MINUTES_PER_DAY, dayIndex } from '../engine/clock';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { fromBrass, toBrass } from '../engine/money';
import { regle } from '../data/schemas/catalogue/catalogue';
import { garanti } from '../lib/garanti';
import type { IdDeLieu } from '../lib/idDeLieu';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { lesDesA } from './battleRng.testkit';
import { conditionCtxDe, totalDesBourses } from './bourseFlow';
import { carnetEnVue } from './campagne';
import { draineCascade } from './cascade.testkit';
import { cloturer } from './effets/suites';
import { avecLaPosition, effectifDeLaCompagnie } from './compagnies';
import { engage } from './creation/engagement.testkit';
import { draineLeTourDuBanc } from './equipes.testkit';
import type { Compagnie, Jeu } from './etat';
import type { Get, Set } from './flowTypes';
import { lieuEnVue } from './lieuEnVue';
import { porteurParId } from './monde/combatants';
import { chargerLaSave, lireSave, snapshotSave } from './persistance/save';
import { avecLaRumeur, type Rumeur, type RumeurDeSite } from './rumeurs';
import { entendreUneRumeur } from './rumeursFlow';
import { gestesDeRumeur, passerLesRumeurs } from './passageDesRumeurs';
import { COMPTOIR, OBJETS, RANGEES, ROUTE, RUINES, carteAuSite, poserLaTableDesSites } from './sites.testkit';
import { visiterLeSite } from './sites';
import { ordreDeLIA } from './tourDeCampagne/forces';
import { premierTour } from './tourDeCampagne/reglage';
import { CONQUERANTS, REGLAGE } from './tourDeCampagne.testkit';
import { visiblePlaces } from './routesDuPlan';
import { type WorldMap } from './worldMap';

poserLaTableDesSites();

/** Les ruines que rien ne révèle, et l'auberge du comptoir. */
const carteCachee = (site: { rangee?: string } = {}): WorldMap => {
  const c = carteAuSite(site);
  return { ...c, places: c.places.map((p) => (p.id === RUINES
    ? { ...p, when: { kind: 'not', of: { kind: 'always' } } }
    : { ...p, services: [{ id: etablissementDeTest('auberge'), kind: { id: 'auberge' } }] })) };
};

const [HEROS, DEFRICHEURS, AUTRES, LIGUEURS] = ['h1', 'defricheurs', 'autres', 'ligueurs'];
/** Une compagnie d'explorateurs de l'IA de la faction `faction`, son membre `m-<id>`, au lieu `lieu`. */
const explorateurs = (id: string, faction: string | null, lieu: IdDeLieu = COMPTOIR): Compagnie => ({
  id, label: id, position: { lieu }, ...(faction ? { faction } : {}), pilotage: { profil: 'explorateurs', dernierTour: 0 },
  reserve: [{ heros: { ...createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: `m-${id}`, seed: 5 }), id: `m-${id}` }, lieu: null }],
} as unknown as Compagnie);

/** Le banc au premier tour : `HEROS` au groupe, qui se tient au lieu `du`, et les compagnies `compagnies`. */
function monter(compagnies: readonly Compagnie[] = [], { site, du = COMPTOIR }: { site?: { rangee?: string }; du?: IdDeLieu } = {}): Banc & { get: Get; set: Set } {
  const banc = ouvrirLeBanc({ catalogue: bibliothequeAvecLesFactions(), etat: {
    worldMap: carteCachee(site), lieuOuvert: true, reglageDuTour: REGLAGE,
    profilsDeCompagnie: { explorateurs: { ...CONQUERANTS, ordres: { buts: { explorer: 1 }, portee: 10 } } },
  } });
  banc.getState().recruterLeHeros(engage(HEROS));
  banc.setState((s) => ({ ...avecLaPosition(s, { lieu: du }), tourDeCampagne: premierTour(s.gameTime, 1) }));
  banc.setState((s) => ({ compagnies: [...s.compagnies, ...compagnies] }));
  return Object.assign(banc, { get: banc.getState as Get, set: banc.setState as unknown as Set });
}

/** Le tour se résout, le groupe tenant son lieu. */
const resoudre = (banc: Banc): void => {
  const { ordonner, compagnieDuGroupe } = banc.getState();
  ordonner(compagnieDuGroupe, { verbe: 'tenir' });
  banc.actions.resoudreLeTour();
  draineLeTourDuBanc(banc);
};
const connait = (s: Jeu, compagnie?: string): boolean => visiblePlaces(s.worldMap!, conditionCtxDe(s, compagnie)).some((p) => p.id === RUINES);
const duSite = (s: Jeu, porteur: string, plus: Partial<RumeurDeSite> = {}): RumeurDeSite => ({ genre: 'site', porteur, neeA: COMPTOIR, jour: dayIndex(s.gameTime), lieu: RUINES, ...plus });
const pose = ({ setState }: Pick<Banc, 'setState'>, r: RumeurDeSite): void => setState((s) => ({ rumeurs: avecLaRumeur(s, r) }));
const chez = (s: Jeu, porteur: string): Rumeur[] => s.rumeurs.filter((r) => r.porteur === porteur);

describe('une rumeur de site ouvre le brouillard de qui la tient (MyEdO/game#7128)', () => {
  it('le lieu caché n’est connu que d’elle, et devient sa destination d’exploration', () => {
    const b = monter([explorateurs(DEFRICHEURS, GUILDE)]);
    const destination = () => { const o = ordreDeLIA(b.get(), DEFRICHEURS)?.ordre; return o?.verbe === 'deplacer' ? o.route : null; };
    expect([connait(b.get()), connait(b.get(), DEFRICHEURS), destination()]).toEqual([false, false, null]);
    pose(b, duSite(b.get(), DEFRICHEURS));
    expect([connait(b.get()), connait(b.get(), DEFRICHEURS), destination()]).toEqual([false, true, ROUTE]);
  });

  it('entendue, elle s’oublie à sa durée ; vue, ou tant que la compagnie y va, non', () => {
    const b = monter([explorateurs(DEFRICHEURS, GUILDE)]);
    const duree = garanti(regle('rumeur-de-site-duree', b.get().catalogue), 'rumeur-de-site-duree', 'règle');
    pose(b, duSite(b.get(), DEFRICHEURS));
    const vieillir = (jours: number) => b.setState((s) => ({ gameTime: s.gameTime + jours * MINUTES_PER_DAY }));
    vieillir(duree - 1);
    expect(connait(b.get(), DEFRICHEURS), 'la veille').toBe(true);
    vieillir(1);
    expect(connait(b.get(), DEFRICHEURS), 'à sa durée').toBe(false);
    b.setState((s) => ({ compagnies: s.compagnies.map((c) => (c.id === DEFRICHEURS ? { ...c, pilotage: { ...c.pilotage!, expedition: { site: RUINES, fait: 0 } } } : c)) }));
    expect(connait(b.get(), DEFRICHEURS), 'en expédition vers lui').toBe(true);
    b.setState({ rumeurs: [duSite(b.get(), b.get().compagnieDuGroupe, { jour: 0, vue: true })] });
    expect(connait(b.get()), 'vu').toBe(true);
  });

  it('une compagnie que la mort a vidée emporte ses rumeurs', () => {
    const c = explorateurs(DEFRICHEURS, GUILDE);
    const b = monter([{ ...c, reserve: c.reserve.map((m) => ({ ...m, heros: { ...m.heros, dead: true } })) }]);
    pose(b, duSite(b.get(), DEFRICHEURS));
    pose(b, duSite(b.get(), b.get().compagnieDuGroupe));
    resoudre(b);
    expect(b.get().rumeurs.map((r) => r.porteur)).toEqual([b.get().compagnieDuGroupe]);
  });
});

describe('une rumeur s’entend (EDOC 053 l.23-27 ; MyEdO/game#7128)', () => {
  /** Le groupe entend une rumeur au comptoir, le dé du monde à `d100`. */
  const entendre = (b: { get: Get; set: Set }, d100: number) => lesDesA(5, d100, () => {
    const lignes = entendreUneRumeur(b.get, b.set, { auteur: garanti(porteurParId(b.get(), HEROS), HEROS, 'héros'), porteur: b.get().compagnieDuGroupe }, COMPTOIR);
    draineCascade(b.get);
    return lignes;
  });

  it('le site caché s’apprend, vrai ou faux à la chance de la règle, et le carnet ne dit jamais qu’il ment', () => {
    const [fausse, vraie] = [10, 11].map((d100) => { const b = monter(); entendre(b, d100); return { rumeurs: b.get().rumeurs, carnet: carnetEnVue(b.get())?.rumeurs }; });
    expect(fausse.rumeurs).toEqual([expect.objectContaining({ genre: 'site', lieu: RUINES, neeA: COMPTOIR, fausse: true })]);
    expect(vraie.rumeurs).toEqual([expect.objectContaining({ genre: 'site', lieu: RUINES, neeA: COMPTOIR })]);
    expect(vraie.rumeurs[0]).not.toHaveProperty('fausse');
    expect(vraie.carnet).toHaveLength(1);
    expect(fausse.carnet).toEqual(vraie.carnet);
  });

  it('un site déjà ouvert ne ment pas, et une rumeur neuve a la vérité de celle qui court', () => {
    const ouvert = monter([], { site: { rangee: RANGEES.ensevelie } });
    entendre(ouvert, 1);
    expect(ouvert.get().rumeurs[0]).toMatchObject({ lieu: RUINES });
    expect(ouvert.get().rumeurs[0]).not.toHaveProperty('fausse');
    const quiCourt = monter([explorateurs(DEFRICHEURS, GUILDE)]);
    pose(quiCourt, duSite(quiCourt.get(), DEFRICHEURS, { fausse: true }));
    entendre(quiCourt, 100);
    expect(chez(quiCourt.get(), quiCourt.get().compagnieDuGroupe)).toEqual([expect.objectContaining({ lieu: RUINES, fausse: true })]);
  });

  it('le détenteur d’un objet à grief s’apprend ; fausse, la rumeur en nomme un autre', () => {
    const nommes = [100, 1].map((d100) => {
      const detenteur = explorateurs(DEFRICHEURS, GUILDE);
      const or = { uid: 'or-1', trappingId: OBJETS.or, label: 'L’or', qty: 1, qualities: [], grief: { poursuite: 'fouille-fixture-poursuite', depuis: 0 } };
      const b = monter([{ ...detenteur, reserve: detenteur.reserve.map((m) => ({ ...m, heros: { ...m.heros, items: [or] } })) } as unknown as Compagnie, explorateurs(AUTRES, null)]);
      pose(b, duSite(b.get(), b.get().compagnieDuGroupe));
      entendre(b, d100);
      return b.get().rumeurs.filter((r) => r.genre === 'detenteur');
    });
    expect(nommes).toMatchObject([[{ objet: { id: 'or-1' }, compagnie: { id: DEFRICHEURS }, lieu: COMPTOIR }], [{ objet: { id: 'or-1' }, compagnie: { id: AUTRES }, lieu: COMPTOIR }]]);
  });

  it('une compagnie de l’IA qui explore va aux nouvelles à la clôture du tour de son arrivée à une auberge, sans que le groupe, ailleurs, le sache', () => {
    const b = monter([explorateurs(DEFRICHEURS, GUILDE)], { du: RUINES });
    b.get().ecrireAuJournal({ sorte: 'tour', fait: { genre: 'arrivee', numero: 1, compagnie: { id: DEFRICHEURS, nom: DEFRICHEURS }, lieu: { id: COMPTOIR, nom: 'Comptoir' }, origine: 0 } });
    lesDesA(5, 1, () => resoudre(b));
    expect(b.get().rumeurs).toEqual([expect.objectContaining({ porteur: DEFRICHEURS, genre: 'site', lieu: RUINES, neeA: COMPTOIR })]);
    expect(b.get().faitsDuTour.map(({ fait }) => fait).filter((f) => f.genre === 'rumeur')).toMatchObject([{ compagnie: { id: DEFRICHEURS }, sujet: { site: { id: RUINES } } }]);
    expect(b.get().journal.filter((e) => e.sorte === 'tour' && e.fait.genre === 'rumeur').map((e) => e.ailleurs)).toEqual([true]);
  });

  it('une nouvelle du monde qui nomme un lieu caché ne se lit qu’à qui le connaît', () => {
    const b = monter([explorateurs(DEFRICHEURS, GUILDE)]);
    const ailleurs = () => {
      b.get().ecrireAuJournal({ sorte: 'tour', fait: { genre: 'arrivee', numero: 1, compagnie: { id: DEFRICHEURS, nom: DEFRICHEURS }, lieu: { id: RUINES, nom: 'Ruines' }, origine: 0 } });
      return garanti(b.get().journal[b.get().journal.length - 1], 'journal', 'entrée').ailleurs === true;
    };
    expect(ailleurs()).toBe(true);
    pose(b, duSite(b.get(), b.get().compagnieDuGroupe));
    expect(ailleurs()).toBe(false);
  });
});

describe('une rumeur passe à qui se tient au même lieu et parle à qui la tient (MyEdO/game#7128)', () => {
  it('à la clôture du tour, pour rien à qui est de sa faction, à son jour et sous sa vérité ; ni au groupe étranger, ni à une hostile', () => {
    const b = monter([explorateurs(DEFRICHEURS, GUILDE), explorateurs(AUTRES, GUILDE), explorateurs(LIGUEURS, LIGUE)]);
    pose(b, duSite(b.get(), DEFRICHEURS, { jour: 0, fausse: true }));
    cloturer(b.get, b.set, undefined, [{ verbe: 'prendreLesNouvelles' }]);
    draineCascade(b.get);
    expect(chez(b.get(), AUTRES)).toEqual([duSite(b.get(), AUTRES, { jour: 0, fausse: true })]);
    for (const id of [LIGUEURS, b.get().compagnieDuGroupe]) expect(chez(b.get(), id), id).toEqual([]);
  });

  it('le groupe écoute et ne dit rien', () => {
    const b = monter([explorateurs(DEFRICHEURS, GUILDE)]);
    pose(b, duSite(b.get(), b.get().compagnieDuGroupe));
    passerLesRumeurs(b.get, b.set);
    expect(chez(b.get(), DEFRICHEURS)).toEqual([]);
  });

  it('un site vu se raconte comme une nouvelle du jour, née où on la raconte', () => {
    const b = monter([explorateurs(DEFRICHEURS, GUILDE), explorateurs(AUTRES, GUILDE)]);
    pose(b, duSite(b.get(), DEFRICHEURS, { jour: 0, neeA: RUINES, vue: true }));
    b.setState((s) => ({ gameTime: s.gameTime + 5 * MINUTES_PER_DAY }));
    passerLesRumeurs(b.get, b.set);
    expect(chez(b.get(), AUTRES)).toEqual([duSite(b.get(), AUTRES)]);
  });

  it('une rumeur qui n’aurait plus cours chez qui l’entendrait ne passe pas', () => {
    const b = monter([explorateurs(DEFRICHEURS, GUILDE), explorateurs(AUTRES, GUILDE)]);
    const duree = garanti(regle('rumeur-de-site-duree', b.get().catalogue), 'rumeur-de-site-duree', 'règle');
    b.setState((s) => ({ gameTime: s.gameTime + duree * MINUTES_PER_DAY, compagnies: s.compagnies.map((c) => (c.id === DEFRICHEURS ? { ...c, pilotage: { ...c.pilotage!, expedition: { site: RUINES, fait: 0 } } } : c)) }));
    b.setState({ rumeurs: [duSite(b.get(), DEFRICHEURS, { jour: 0 })] });
    passerLesRumeurs(b.get, b.set);
    expect(chez(b.get(), AUTRES)).toEqual([]);
  });
});

describe('une rumeur se vend, ou se doit d’une Faveur, à qui n’est pas du même bord (LRC 036 l.75 ; DSLF 066 l.13 ; LDB 23 l.137-145)', () => {
  /** La bourse de `sous` sous de cuivre au premier membre de chaque compagnie de l'IA. */
  const riches = (c: Compagnie, sous: number): Compagnie => ({ ...c, reserve: c.reserve.map((m) => ({ ...m, heros: withBourseMoney(m.heros, fromBrass(sous), idsDeTest) })) });
  const avoir = (s: Jeu, id: string): number => toBrass(totalDesBourses(effectifDeLaCompagnie(s, id)));
  const prix = (s: ReturnType<Banc['getState']>): number => garanti(regle('rumeur-prix', s.catalogue), 'rumeur-prix', 'règle');
  const refusDe = (b: Banc, axe: string) => gestesDeRumeur(b.getState()).filter((g) => g.axe === axe).map((g) => g.refus?.motif ?? null);
  const doter = (b: Banc, sous: number) => b.setState((s) => ({ party: s.party.map((h) => withBourseMoney(h, fromBrass(sous), idsDeTest)) }));

  it('entre compagnies de l’IA, l’étrangère qui explore la paie, sa réserve gardée ; trop pauvre, elle n’apprend rien', () => {
    const [cedee, gardee] = [240, 60].map((sous) => {
      const b = monter([explorateurs(DEFRICHEURS, GUILDE), riches(explorateurs(AUTRES, null), sous)]);
      b.setState((s) => ({ profilsDeCompagnie: { explorateurs: { ...s.profilsDeCompagnie.explorateurs, ordres: { ...s.profilsDeCompagnie.explorateurs.ordres!, reserve: 100 } } } }));
      pose(b, duSite(b.get(), DEFRICHEURS));
      const avant = avoir(b.get(), DEFRICHEURS);
      passerLesRumeurs(b.get, b.set);
      return { sait: chez(b.get(), AUTRES).length, reste: avoir(b.get(), AUTRES), touche: avoir(b.get(), DEFRICHEURS) - avant, prix: prix(b.get()) };
    });
    expect(cedee).toMatchObject({ sait: 1, reste: 240 - cedee.prix, touche: cedee.prix });
    expect(gardee).toMatchObject({ sait: 0, reste: 60, touche: 0 });
  });

  it('le groupe l’achète : son prix passe d’une bourse à l’autre, le carnet et les pistes la gardent, son sujet ne se dit qu’après', () => {
    const b = monter([explorateurs(DEFRICHEURS, GUILDE)]);
    doter(b, 500);
    pose(b, duSite(b.get(), DEFRICHEURS, { fausse: true }));
    const gestes = garanti(lieuEnVue(b.get()), 'lieu', 'lieu en vue').compagnies.find((c) => c.id === DEFRICHEURS)!.gestes;
    expect(JSON.stringify(gestes), 'ni son nom, ni son id').not.toMatch(new RegExp(`Ruines|${RUINES}`));
    const [avantGroupe, avantEux] = [avoir(b.get(), b.get().compagnieDuGroupe), avoir(b.get(), DEFRICHEURS)];
    b.get().fenetreChoisir('ecranDuLieu', 'acheterLaRumeur', DEFRICHEURS);
    expect([avantGroupe - avoir(b.get(), b.get().compagnieDuGroupe), avoir(b.get(), DEFRICHEURS) - avantEux]).toEqual([prix(b.get()), prix(b.get())]);
    expect(chez(b.get(), b.get().compagnieDuGroupe)).toEqual([duSite(b.get(), b.get().compagnieDuGroupe, { fausse: true })]);
    expect(b.get().journal.filter((e) => e.sorte === 'piste')).toEqual([expect.objectContaining({ piste: expect.objectContaining({ genre: 'oui-dire', sujet: { site: { id: RUINES, nom: 'Ruines' } } }) })]);
    expect(b.get().faitsDuTour.map(({ fait }) => fait)).toEqual([expect.objectContaining({ genre: 'rumeur', de: expect.objectContaining({ id: DEFRICHEURS }), contre: 'paiement' })]);
    expect(gestesDeRumeur(b.get())).toEqual([expect.objectContaining({ axe: 'cederLaRumeur', refus: { motif: 'rumeurConnue', qui: expect.anything() } })]);
  });

  it('sans l’argent, un héros en doit une Faveur mineure à la compagnie ; une seule à la fois', () => {
    const b = monter([explorateurs(DEFRICHEURS, GUILDE)]);
    doter(b, 0);
    pose(b, duSite(b.get(), DEFRICHEURS));
    expect([refusDe(b, 'acheterLaRumeur'), refusDe(b, 'payerDUneFaveur')]).toEqual([['bourseInsuffisante'], [null]]);
    b.get().fenetreChoisir('ecranDuLieu', 'payerDUneFaveur', DEFRICHEURS, HEROS);
    expect(b.get().favors).toEqual([expect.objectContaining({ heroId: HEROS, niveau: 'mineure', sens: 'due', creancier: DEFRICHEURS })]);
    expect(chez(b.get(), b.get().compagnieDuGroupe)).toHaveLength(1);
    const objet = { id: 'or-1', nom: 'L’or' };
    b.setState((s) => ({ rumeurs: [...s.rumeurs, { genre: 'detenteur', porteur: DEFRICHEURS, jour: dayIndex(s.gameTime), objet, compagnie: { id: 'x', nom: 'X' }, lieu: COMPTOIR }] }));
    expect(refusDe(b, 'payerDUneFaveur')).toEqual(['faveurDejaDue']);
  });

  it('le groupe la vend à qui explore et peut payer, et la garde ; refusé quand elle le sait ou qu’il a vu qu’il n’y reste rien', () => {
    const b = monter([riches(explorateurs(DEFRICHEURS, GUILDE), 240)]);
    const groupe = b.get().compagnieDuGroupe;
    pose(b, duSite(b.get(), groupe));
    const [geste] = gestesDeRumeur(b.get());
    b.get().fenetreChoisir('ecranDuLieu', 'cederLaRumeur', geste.valeur);
    expect([chez(b.get(), DEFRICHEURS).length, chez(b.get(), groupe).length, avoir(b.get(), DEFRICHEURS)]).toEqual([1, 1, 240 - prix(b.get())]);
    expect(refusDe(b, 'cederLaRumeur')).toEqual(['rumeurConnue']);
    b.setState((s) => ({ sitesVisites: { ...s.sitesVisites, [RUINES]: { rangee: RANGEES.piste, surPiste: false, closes: [] } }, rumeurs: [duSite(s, groupe)] }));
    expect(refusDe(b, 'cederLaRumeur'), 'il ne sait pas qu’il n’y reste rien').toEqual([null]);
    b.setState((s) => ({ rumeurs: [duSite(s, groupe, { vue: true })] }));
    expect(refusDe(b, 'cederLaRumeur')).toEqual(['siteFouille']);
  });

  it('rien ne s’offre auprès d’une compagnie hostile, ailleurs, ou hors d’un tour', () => {
    const gestes = ([[LIGUE, COMPTOIR], [GUILDE, RUINES]] as const).map(([faction, lieu]) => {
      const b = monter([explorateurs(DEFRICHEURS, faction, lieu)]);
      b.setState((s) => ({ compagnies: s.compagnies.map((c) => (c.id === s.compagnieDuGroupe ? { ...c, faction: GUILDE } : c)) }));
      pose(b, duSite(b.get(), b.get().compagnieDuGroupe));
      return gestesDeRumeur(b.get());
    });
    const b = monter([explorateurs(DEFRICHEURS, GUILDE)]);
    pose(b, duSite(b.get(), DEFRICHEURS));
    b.setState({ tourDeCampagne: null });
    expect([...gestes, gestesDeRumeur(b.get())]).toEqual([[], [], []]);
  });
});

describe('une rumeur fausse mène à rien (Lustria 84 l.11 ; MyEdO/game#7128)', () => {
  it('la compagnie en visite y trouve la première rangée de la table', () => {
    const c = explorateurs(DEFRICHEURS, GUILDE, RUINES);
    const b = monter([{ ...c, pilotage: { ...c.pilotage!, expedition: { site: RUINES, fait: 0 } } }]);
    pose(b, duSite(b.get(), DEFRICHEURS, { fausse: true }));
    lesDesA(5, 90, () => visiterLeSite(b.get, b.set, DEFRICHEURS));
    expect(b.get().sitesVisites[RUINES]?.rangee).toBe(RANGEES.profanee);
    expect(b.get().journal).toContainEqual(expect.objectContaining({ sorte: 'piste', piste: { genre: 'rumeur-dementie', site: { id: RUINES, nom: 'Ruines' } } }));
  });
});

describe('les rumeurs à la sauvegarde (MyEdO/game#7128)', () => {
  it('relues telles quelles ; un lieu sans site, un lieu absent ou un jour à venir est refusé', () => {
    const b = monter([explorateurs(DEFRICHEURS, GUILDE)]);
    const rumeurs: Rumeur[] = [duSite(b.get(), DEFRICHEURS, { fausse: true }), { genre: 'detenteur', porteur: DEFRICHEURS, jour: 0, objet: { id: 'or-1', nom: 'L’or' }, compagnie: { id: 'x', nom: 'X' }, lieu: COMPTOIR }];
    b.setState({ rumeurs });
    const save = snapshotSave(b.get(), '2026-12-24');
    const lue = (r: Partial<RumeurDeSite> = {}) => lireSave(JSON.stringify({ ...save, data: { ...save.data, rumeurs: [{ ...rumeurs[0], ...r }, rumeurs[1]] } }), null, b.get().catalogue);
    expect([{ lieu: COMPTOIR }, { lieu: lieuDeTest('absent') }, { jour: 9999 }].map((r) => typeof lue(r))).toEqual(['string', 'string', 'string']);
    const intacte = lue();
    if (typeof intacte === 'string') throw new Error(`save refusée : ${intacte}`);
    expect(chargerLaSave(intacte, b.get().catalogue).etat.rumeurs).toEqual(rumeurs);
  });
});
