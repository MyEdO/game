/**
 * Les sites à fouiller, sans store : l'entrée par rangée désignée et par le dé du site, les fouilles à Test et sans Test,
 * répétables ou closes, de piste, leurs trouvailles en faits de possession, les conséquences d'un objet reçu, chaque
 * refus, la sortie du site, le site gardé pendant le jet d'une fouille, et le site rendu par la sauvegarde.
 * Lustria 84 l.9-51 ; Lustria 85 l.27 ; #5274.
 */
import { idDeFixture } from '../data/idDeFixture.testkit';
import { describe, expect, it } from 'vitest';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { createHero } from '../engine/character';
import { joursParSemaine, MINUTES_PER_DAY } from '../engine/clock';
import type { EntreeDuJournal } from '../engine/journal';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { draineCascade, poseSurDeNonTombe } from './cascade.testkit';
import { chargerLaSave, lireSave, snapshotSave } from './persistance/save';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { avecLaPosition } from './compagnies';
import { refusDeDepart } from './travelFlow';
import type { CascadeRoll } from './pendings/cascade';
import { cibleDe, evaluateTest } from '../engine/tests';
import { refusDeFouillerLeSite, siteDuLieuEnVue } from './sites';
import { siteEnVue } from './siteEnVue';
import { CONSEQUENCES, FOUILLES, OBJETS, RANGEES, REGLE_DU_SITE, TABLE_DES_RUINES, poserLaTableDesSites } from './sites.testkit';

poserLaTableDesSites();

const HEROS = 'h1';
const groupe = () => [createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'A', seed: 3 }), createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'B', seed: 4 })]
  .map((h, i) => ({ ...h, id: `h${i + 1}` }));
const banc = (): Banc => ouvrirLeBanc({ etat: { party: groupe(), flags: {} } });

const journal = (b: Banc): EntreeDuJournal[] => b.getState().journal;
const objetsRecus = (b: Banc): string[] => journal(b).flatMap((e) => (e.sorte === 'fait' && e.fait.genre === 'possession' && e.fait.valeur > 0 && 'trapping' in e.fait.objet ? [e.fait.objet.trapping] : []));
const donnees = (b: Banc): string[] => journal(b).flatMap((e) => (e.sorte === 'donnee' ? [`${e.cible.category}:${e.cible.id}`] : []));
/** Le refus du dernier geste, dit à l'écran (`refuserGeste`). */
const dernierRefus = (b: Banc): RaisonDuRefus | undefined => b.getState().refus?.raison;
/** Le d100 `n` posé sur le Test de la fouille ouverte, puis la séquence drainée. */
const poser = (b: Banc, n: number) => draineCascade(b.getState, 10, () => n);

describe('entrer au site (Lustria 84 l.9-11)', () => {
  it('par rangée désignée : le site est posé, le journal désigne la rangée par id', () => {
    const b = banc();
    b.actions.entrerAuSite(RANGEES.ensevelie);
    expect(b.getState().site).toEqual({ horsCarte: { rangee: RANGEES.ensevelie, surPiste: false, closes: [] } });
    expect(donnees(b)).toEqual([`rangeesDeSite:${RANGEES.ensevelie}`]);
    expect(siteEnVue(b.getState())?.regles).toEqual([REGLE_DU_SITE]);
  });

  it('par le dé du site, plus son modificateur : la rangée ouverte prend le dé qui dépasse 100', () => {
    const b = banc();
    b.actions.entrerAuSite(undefined, 30, true, TABLE_DES_RUINES);
    expect(draineCascade(b.getState, 5, poseSurDeNonTombe(80))).toEqual(['entreeAuSite']);
    expect(b.getState().site).toEqual({ horsCarte: { rangee: RANGEES.vivante, surPiste: true, closes: [] } });
    expect(donnees(b)).toEqual([`rangeesDeSite:${RANGEES.vivante}`]);
  });

  it('par le dé du site : chaque source l’ajoute de son `decalageDuDe`, une fois quel que soit le nombre de ses porteurs, un mort n’y ajoute rien, ni un décalage de météo (Salzenmund 65 l.44)', () => {
    const tiree = (sources: readonly string[], dead = false) => {
      const b = banc();
      const flair = (id: string) => ({ label: 'Flair', bonus: 0, duration: { scale: 'permanent' as const }, source: { kind: 'talent' as const, id }, passive: [{ op: 'decalageDuDe' as const, table: 'site' as const, mod: 15 }, { op: 'decalageDuDe' as const, table: 'meteo' as const, mod: -60 }] });
      b.setState((s) => ({ party: s.party.map((h, i) => ({ ...h, activeEffects: [flair(sources[i])], ...(i && dead ? { dead } : {}) })) }));
      b.actions.entrerAuSite(undefined, undefined, undefined, TABLE_DES_RUINES);
      draineCascade(b.getState, 5, poseSurDeNonTombe(60));
      return b.getState().site?.horsCarte?.rangee;
    };
    const deux = ['seconde-vue', 'vigilance'];
    expect([tiree(deux), tiree(['seconde-vue', 'seconde-vue']), tiree(deux, true)]).toEqual([RANGEES.vivante, ...[0, 0].map(() => expect.not.stringMatching(RANGEES.vivante))]);
  });

  it.each<[[string?, number?, boolean?, string?], RaisonDuRefus]>([
    [['inconnue'], { motif: 'rangeeInconnue', id: 'inconnue' }],
    [[undefined, -5, false, TABLE_DES_RUINES], { motif: 'modificateurDuSite' }],
    [[], { motif: 'tableDeSitesInconnue' }],
    [[undefined, 0, false, 'inconnue'], { motif: 'tableDeSitesInconnue' }],
  ])('refus %j', (args, refus) => {
    const b = banc();
    b.actions.entrerAuSite(...args);
    expect(dernierRefus(b)).toEqual(refus);
    expect(b.getState().site).toBeNull();
  });
});

describe('quitter le site (#5274)', () => {
  it('le groupe quitte le site où il se tient : le site est nul ; hors de tout site, refusé', () => {
    const b = banc();
    b.actions.quitterLeSite();
    expect(dernierRefus(b)).toEqual({ motif: 'horsSite' });
    b.actions.entrerAuSite(RANGEES.ensevelie);
    b.actions.quitterLeSite();
    expect(b.getState().site).toBeNull();
    expect(siteEnVue(b.getState())).toBeNull();
  });

  it.each<[string, (b: Banc) => void]>([
    ['entrerAuSite', (b) => b.actions.entrerAuSite(RANGEES.vivante)],
    ['quitterLeSite', (b) => b.actions.quitterLeSite()],
  ])('%s est refusé tant que le jet d’une fouille est pendant ; la fouille se résout ensuite sous sa rangée', (verbe, changer) => {
    const b = banc();
    b.actions.entrerAuSite(RANGEES.ensevelie);
    b.actions.fouillerLeSite(HEROS, FOUILLES.aTest);
    changer(b);
    expect(dernierRefus(b)).toEqual({ motif: 'fouilleEnCours' });
    expect(poser(b, 1)[0]).toBe('fouilleDuSite');
    expect(b.getState().site).toEqual({ horsCarte: { rangee: RANGEES.ensevelie, surPiste: false, closes: [FOUILLES.aTest] } });
    expect(objetsRecus(b)).toEqual([OBJETS.or, OBJETS.stele]);
    changer(b);
    expect(b.getState().site?.horsCarte?.rangee ?? null).toBe(verbe === 'quitterLeSite' ? null : RANGEES.vivante);
  });
});

describe('fouiller le site (Lustria 84 l.44-51)', () => {
  it('sans Test, 0 jour : les objets sont des faits de possession, la fouille se close, les conséquences se disent une fois', () => {
    const b = banc();
    b.actions.entrerAuSite(RANGEES.profanee);
    const avant = b.getState().gameTime;
    b.actions.fouillerLeSite(HEROS, FOUILLES.sansTest);
    expect(objetsRecus(b)).toEqual([OBJETS.or, OBJETS.stele, OBJETS.plaque]);
    expect(b.getState().site?.horsCarte?.closes).toEqual([FOUILLES.sansTest]);
    expect(b.getState().gameTime).toBe(avant);
    expect(donnees(b)).toEqual([`rangeesDeSite:${RANGEES.profanee}`, `regles:${CONSEQUENCES.or}`, `regles:${CONSEQUENCES.stele}`, `regles:${CONSEQUENCES.plaque}`]);
    b.actions.fouillerLeSite(HEROS, FOUILLES.sansTest);
    expect(dernierRefus(b)).toEqual({ motif: 'fouilleClose' });
  });

  it('à Test, non répétable : un échec coûte son jour sans clore ; le 01 donne aussi la bande `jet` ; la réussite close', () => {
    const b = banc();
    b.actions.entrerAuSite(RANGEES.ensevelie);
    const t0 = b.getState().gameTime;
    b.actions.fouillerLeSite(HEROS, FOUILLES.aTest);
    expect(poser(b, 99)[0]).toBe('fouilleDuSite');
    expect(objetsRecus(b)).toEqual([]);
    expect(b.getState().site?.horsCarte?.closes).toEqual([]);
    expect(b.getState().gameTime).toBe(t0 + MINUTES_PER_DAY);
    b.actions.fouillerLeSite(HEROS, FOUILLES.aTest);
    poser(b, 1);
    expect(objetsRecus(b)).toEqual([OBJETS.or, OBJETS.stele]);
    expect(b.getState().site?.horsCarte?.closes).toEqual([FOUILLES.aTest]);
    expect(b.getState().gameTime).toBe(t0 + 2 * MINUTES_PER_DAY);
  });

  it('à une fouille, les compagnons debout soutiennent le fouilleur, et ses chances à l’écran le disent ; à une défense, il est seul (LDB 12 l.187-195)', () => {
    const chances = (compagnonDebout: boolean, rangee: string, fouille: string) => {
      const b = banc();
      b.setState((s) => ({ party: s.party.map((h) => (h.id === HEROS || compagnonDebout ? { ...h, skills: [{ id: 'perception', characteristic: 'initiative' as const, advances: 10 }, { id: 'discretion', characteristic: 'agilite' as const, advances: 10 }] } : { ...h, conditions: [{ id: 'inconscient', value: 1 }] })) }));
      b.actions.entrerAuSite(rangee);
      const dites = siteEnVue(b.getState())!.fouilles.find((f) => f.activite === fouille)!.gestes[0].test!.chances;
      b.actions.fouillerLeSite(HEROS, fouille);
      return { dites, aides: b.getState().pendingCascade!.participants[0].support?.ids ?? [] };
    };
    const seul = chances(false, RANGEES.ensevelie, FOUILLES.aTest), soutenu = chances(true, RANGEES.ensevelie, FOUILLES.aTest);
    expect([seul.aides, soutenu.aides]).toEqual([[], ['h2']]);
    expect(soutenu.dites).toBeGreaterThan(seul.dites);
    expect(chances(true, RANGEES.vivante, FOUILLES.defense)).toEqual(chances(false, RANGEES.vivante, FOUILLES.defense));
  });

  it('à Test : les DR qu’un effet donne à sa Compétence comptent à la réussite', () => {
    const b = banc();
    b.setState((s) => ({ party: s.party.map((h) => (h.id === HEROS ? { ...h, activeEffects: [{ label: 'Œil vif', bonus: 0, duration: { scale: 'adventure' }, drBonus: [{ skill: { id: 'perception' }, bonus: 2 }] }] as never } : h)) }));
    b.actions.entrerAuSite(RANGEES.ensevelie);
    b.actions.fouillerLeSite(HEROS, FOUILLES.aTest);
    const etape = () => b.getState().pendingCascade!.participants[0];
    b.actions.jetLancer('cascade', etape().id);
    b.actions.jetImposerLeResultat('cascade', 1, etape().id);
    const { result, ...ligne } = etape();
    expect((result as CascadeRoll).sl - evaluateTest(1, cibleDe({ ...ligne, target: ligne.target! })).sl).toBe(2);
  });

  it('à Test, répétable : chaque réussite, derrière sa défense franchie, rapporte et dit la conséquence de sa prise, la fouille reste ouverte', () => {
    const b = banc();
    b.actions.entrerAuSite(RANGEES.vivante);
    for (let i = 0; i < 2; i++) {
      for (const fouille of [FOUILLES.defense, FOUILLES.aTestRepetable]) {
        b.actions.fouillerLeSite(HEROS, fouille);
        poser(b, 2);
      }
    }
    expect(objetsRecus(b)).toEqual([OBJETS.or, OBJETS.or]);
    expect(b.getState().site?.horsCarte?.closes).toEqual([]);
    expect(donnees(b).filter((d) => d === `regles:${CONSEQUENCES.or}`)).toHaveLength(2);
  });

  it('la défense manquée coûte sa journée, sans libérer la voie', () => {
    const b = banc();
    b.actions.entrerAuSite(RANGEES.vivante);
    const debut = b.getState().gameTime;
    b.actions.fouillerLeSite(HEROS, FOUILLES.defense);
    poser(b, 99);
    expect(b.getState().gameTime - debut).toBe(MINUTES_PER_DAY);
    expect(b.getState().site?.voieLibre).toBeUndefined();
  });

  it('la visite du tour dure une semaine : passée, le site ne se fouille plus ; hors du tour, il reste ouvert', () => {
    const b = banc();
    b.actions.entrerAuSite(RANGEES.vivante);
    const s = b.getState();
    const semaine = joursParSemaine(s.catalogue) * MINUTES_PER_DAY;
    const refus = (tourDeCampagne: unknown) => refusDeFouillerLeSite({ ...s, tourDeCampagne: tourDeCampagne as never }, HEROS, FOUILLES.defense);
    const visite = (ecoulees: number) => refus({ debut: s.gameTime - 2 * semaine, rencontres: [{ visite: s.compagnieDuGroupe, lieu: { lieu: 'ruines' }, minute: s.gameTime - ecoulees, fait: 0 }] });
    expect([visite(semaine - 1), visite(semaine)], 'depuis le début de la visite').toEqual([null, { motif: 'semaineDeVisitePassee' }]);
    const deSonChef = (ecoulees: number) => refus({ debut: s.gameTime - ecoulees, rencontres: [] });
    expect([deSonChef(semaine - 1), deSonChef(semaine)], 'le groupe venu de lui-même, depuis le début du tour').toEqual([null, { motif: 'semaineDeVisitePassee' }]);
    expect(refus(null), 'hors du tour').toBeNull();
  });

  it('de piste : refusée hors piste, offerte au groupe entré sur la piste, sa trouvaille d’argent la close', () => {
    const b = banc();
    b.actions.entrerAuSite(RANGEES.piste);
    b.actions.fouillerLeSite(HEROS, FOUILLES.dePiste);
    expect(dernierRefus(b)).toEqual({ motif: 'horsPiste' });
    b.actions.entrerAuSite(RANGEES.piste, 0, true);
    b.actions.fouillerLeSite(HEROS, FOUILLES.dePiste);
    poser(b, 2);
    expect(journal(b).some((e) => e.sorte === 'fait' && e.fait.genre === 'argent' && e.fait.valeur > 0)).toBe(true);
    expect(b.getState().site?.horsCarte?.closes).toEqual([FOUILLES.dePiste]);
  });

  it('à Test sans jour, non répétable : l’échec la close, sans trouvaille ni jour (MyEdO/game#5274)', () => {
    const b = banc();
    b.actions.entrerAuSite(RANGEES.piste, 0, true);
    const avant = b.getState().gameTime;
    b.actions.fouillerLeSite(HEROS, FOUILLES.dePiste);
    poser(b, 99);
    expect([journal(b).some((e) => e.sorte === 'fait' && e.fait.genre === 'argent'), b.getState().gameTime, b.getState().site?.horsCarte?.closes]).toEqual([false, avant, [FOUILLES.dePiste]]);
    b.actions.fouillerLeSite(HEROS, FOUILLES.dePiste);
    expect(dernierRefus(b)).toEqual({ motif: 'fouilleClose' });
  });

  it('refus : hors site, fouille absente de la rangée, héros hors du groupe, héros mort ou Inconscient', () => {
    const b = banc();
    b.actions.fouillerLeSite(HEROS, FOUILLES.aTestRepetable);
    expect(dernierRefus(b)).toEqual({ motif: 'horsSite' });
    b.actions.entrerAuSite(RANGEES.vivante);
    b.actions.fouillerLeSite(HEROS, FOUILLES.sansTest);
    expect(dernierRefus(b)).toEqual({ motif: 'fouilleAbsente', rangee: 'Vivante' });
    b.actions.fouillerLeSite('inconnu', FOUILLES.defense);
    expect(dernierRefus(b)).toEqual({ motif: 'herosAbsentDuGroupe' });
    const groupe = b.getState().party;
    for (const etat of [{ conditions: [{ id: 'inconscient', value: 1 }] }, { dead: true }]) {
      b.setState({ party: groupe.map((h) => (h.id === HEROS ? { ...h, ...etat } : h)) });
      b.actions.fouillerLeSite(HEROS, FOUILLES.defense);
      expect(dernierRefus(b)).toEqual({ motif: 'horsDEtat', qui: 'A' });
    }
    expect(siteEnVue(b.getState())?.fouilles[0].gestes.map((g) => g.refus)).toEqual([{ motif: 'horsDEtat', qui: 'A' }, null]);
  });

  it('un compagnon que l’IA tient ne reçoit pas de fouille : son geste dit la raison du refus que rendrait le verbe (MyEdO/game#7781)', () => {
    const b = banc();
    b.setState((s) => ({
      party: s.party.map((h) => (h.id === HEROS ? h : { ...h, gages: { laiton: 0, detacheDe: 'pilotee' } })),
      compagnies: [...s.compagnies, { ...s.compagnies[0], id: 'pilotee', label: 'Pilotée', reserve: [], pilotage: { profil: 'pillards' } }],
    }) as never);
    b.actions.entrerAuSite(RANGEES.vivante);
    expect(siteEnVue(b.getState())?.fouilles[0].gestes.map((g) => g.refus)).toEqual([null, { motif: 'tenueParLIA', compagnie: 'Pilotée' }]);
  });

  it('la sauvegarde rend le site et ses fouilles closes', () => {
    const b = banc();
    b.actions.entrerAuSite(RANGEES.profanee);
    b.actions.fouillerLeSite(HEROS, FOUILLES.sansTest);
    expect(snapshotSave(b.getState(), 'maintenant').data.site).toEqual({ horsCarte: { rangee: RANGEES.profanee, surPiste: false, closes: [FOUILLES.sansTest] } });
  });
});

describe('le site du lieu et sa mémoire (#6500, Lustria 84 l.9-11, l.44)', () => {
  const ici = lieuDeTest('ruines');
  const ailleurs = lieuDeTest('pyramides');
  function surPlace(rangee?: string) {
    const b = banc();
    b.setState((s) => ({
      worldMap: {
        id: 'm', label: 'Carte', routes: [],
        places: [ici, ailleurs].map((id) => ({ id, label: id, scene: { id }, pos: { x: 1, y: 1 }, site: rangee === undefined ? { table: { id: TABLE_DES_RUINES } } : { rangee } })),
      },
      ...avecLaPosition(s, { lieu: ici }),
    }));
    return b;
  }

  it('sur un site connu, la première trouvaille clôt sa fouille sur ce lieu seul, sans réouverture sur place', () => {
    const b = surPlace(RANGEES.profanee);
    expect(siteDuLieuEnVue(b.getState())?.geste).toEqual({ verbe: 'entrerAuSite', args: [] });
    b.actions.entrerAuSite();
    expect(refusDeDepart(b.getState(), 'route', 'pied')).toEqual({ motif: 'siteDejaOuvert' });
    b.actions.fouillerLeSite(HEROS, FOUILLES.sansTest);
    b.actions.entrerAuSite();
    expect(dernierRefus(b)).toEqual({ motif: 'siteDejaOuvert' });
    expect(siteDuLieuEnVue(b.getState())?.geste).toEqual({ verbe: 'quitterLeSite', args: [] });
    b.actions.quitterLeSite();
    b.actions.entrerAuSite();
    expect(siteEnVue(b.getState())?.fouilles[0].gestes[0].refus).toEqual({ motif: 'fouilleClose' });
    b.actions.quitterLeSite();
    b.setState((s) => avecLaPosition(s, { lieu: ailleurs }));
    b.actions.entrerAuSite();
    expect(siteEnVue(b.getState())?.fouilles[0].gestes[0].refus).toBeNull();
  });

  it('le dé désigne la rangée une seule fois, la sauvegarde la rend avec la trouvaille, une autre rangée est refusée', () => {
    const b = surPlace();
    b.actions.entrerAuSite();
    expect(draineCascade(b.getState, 5, poseSurDeNonTombe(12))).toEqual(['entreeAuSite']);
    b.actions.fouillerLeSite(HEROS, FOUILLES.sansTest);
    b.actions.quitterLeSite();
    const sauvegarde = snapshotSave(b.getState(), 'maintenant');
    const cat = b.getState().catalogue;
    const relue = lireSave(JSON.stringify(sauvegarde), null, cat);
    if (typeof relue === 'string') throw new Error(relue);
    b.setState(chargerLaSave(relue, cat).etat);
    b.actions.entrerAuSite(RANGEES.vivante);
    expect(dernierRefus(b)).toEqual({ motif: 'autreRangee' });
    b.actions.entrerAuSite(undefined, 0, false, idDeFixture('tableDeSites', 'table-d-un-autre-site'));
    expect([dernierRefus(b), b.getState().site], 'une autre table que celle du lieu').toEqual([{ motif: 'autreRangee' }, null]);
    b.actions.entrerAuSite(undefined, 0, false, TABLE_DES_RUINES);
    expect([b.getState().site, b.getState().sitesVisites[ici]]).toEqual([{ lieu: ici }, { rangee: RANGEES.profanee, surPiste: false, closes: [FOUILLES.sansTest] }]);
    expect(b.getState().pendingCascade).toBeNull();
    const { [ici]: _visite, ...sansLui } = sauvegarde.data.sitesVisites;
    expect(lireSave(JSON.stringify({ ...sauvegarde, data: { ...sauvegarde.data, site: { lieu: ici }, sitesVisites: sansLui } }), null, cat), 'un site ouvert que son lieu ne connaît pas').toBe('sceneInvalide');
    sauvegarde.data.sitesVisites[ici].closes = [FOUILLES.dePiste];
    expect(lireSave(JSON.stringify(sauvegarde), null, cat)).toBe('sceneInvalide');
  });
});
