/**
 * LA FOUILLE DU VAINQUEUR (MyEdO/game#5274) : sous `ReglageDuTour.fouille`, le site d'un lieu ne se fouille que par le
 * vainqueur d'une bataille à ce lieu, chaque bataille y ouvrant une fouille neuve ; la compagnie de l'IA la joue hors
 * scène avant les affaires suivantes, celle du groupe y entre à son gré. Banc de l'expédition
 * (`bancDeLExpedition.testkit.ts`). Lustria 84 l.9-51.
 */
import { describe, expect, it } from 'vitest';
import {
  defricheurs,
  jeuAccompagne,
  jeuDeLExpedition,
  lancer,
  leFait,
  objets,
  poserLeBancDeLExpedition,
  resoudreLeTour,
  rouverte,
} from '../bancDeLExpedition.testkit';
import { BELLIGERANTE, FACTIONS_DES_CRANS, GUILDE, LIGUE } from '../engine/factionsDeTest.testkit';
import type { ClotureBlock } from '../data/schemas/defs-scenes/narratif';
import type { RaisonDuRefus } from '../engine/journal';
import type { GameOp } from '../engine/ops';
import { auSiege } from '../hote/geste.testkit';
import type { JeuOuvert, PartieAuGroupe } from '../hote/partie';
import { ouvrirLaRencontre, rendreLaRencontreJouee } from '../hote/tour';
import { draineCascade } from './cascade.testkit';
import { compagnieParId, effectifDeLaCompagnie } from './compagnies';
import type { Compagnie } from './etat';
import { engage } from './creation/engagement.testkit';
import { COMPTOIR, FOUILLES, OBJETS, RANGEES, ROUTE, RUINES, carteAuSite } from './sites.testkit';
import { siteDuLieuEnVue } from './sites';
import { REGLAGE, jeu, jouerLesOps, poserSous } from './tourDeCampagne.testkit';
import { rapportDeLaRencontre, type OrdreDeCampagne, type ReglageDuTour } from './tourDeCampagne';

/** La belligérante, en guerre avec la guilde et la ligue. */
const TIERCE = { ...FACTIONS_DES_CRANS[1], relations: [GUILDE, LIGUE].map((id) => ({ faction: { id }, attitude: 'guerre' })) };
poserLeBancDeLExpedition({}, { gardes: false, changer: (documents) => ({ ...documents, 'factions.json': [...(documents['factions.json'] as readonly unknown[]), TIERCE] }) });

const APRES_VICTOIRE = { ...REGLAGE, fouille: 'apresVictoire' } satisfies ReglageDuTour;
/** Le jeu des conquérants sous le réglage `reglage`. */
const conquete = (reglage: ReglageDuTour = APRES_VICTOIRE) => jeu(reglage) as JeuOuvert;
/** Le jeu où chaque compagnie de l'IA tient son lieu : ses explorateurs n'ont aucun site pour but. */
const garnison = () => jeuDeLExpedition(APRES_VICTOIRE);
const TENIR: OrdreDeCampagne = { verbe: 'tenir' };
const PROFANEE = { rangee: RANGEES.profanee };

/** Joue `agir` sur la partie `o`, fermée ensuite ; une partie rouverte par `agir` se rend pour être fermée. */
function avec(o: PartieAuGroupe, agir: (o: PartieAuGroupe) => PartieAuGroupe | void): void {
  let ouverte = o;
  try {
    ouverte = agir(o) ?? o;
  } finally {
    ouverte.partie.fermer();
  }
}

const etat = (o: PartieAuGroupe) => o.partie.etat();
const affaires = (o: PartieAuGroupe) => etat(o).tourDeCampagne!.rencontres;
/** L'or de fixture que portent les membres de la compagnie `id`. */
const or = (o: PartieAuGroupe, id: string) => effectifDeLaCompagnie(etat(o), id).flatMap(objets).filter((x) => x === OBJETS.or).length;
/** Le refus de l'entrée au site offerte à l'écran du lieu. */
const refusDEntrer = (o: PartieAuGroupe) => siteDuLieuEnVue(etat(o))?.refus ?? null;
/** Le refus que le siège de l'hôte reçoit du verbe `type`, dit à l'écran ; `null` : le verbe ne refuse rien. */
function geste(o: PartieAuGroupe, type: string, args: unknown[] = []): RaisonDuRefus | null {
  const { refus } = etat(o);
  auSiege(o, type, args);
  return etat(o).refus === refus ? null : etat(o).refus!.raison;
}
const ordonner = (o: PartieAuGroupe, id: string, ordre: OrdreDeCampagne) => expect(geste(o, 'ordonner', [id, ordre]), JSON.stringify(ordre)).toBeNull();

/** Rend l'issue `issue` de la première rencontre du tour, ses compagnies telles que `changer` les rend, la séquence
 *  ouverte drainée. */
function rendreLIssue(o: PartieAuGroupe, issue: 'victoire' | 'defaite' | 'impasse', changer: (c: Compagnie) => Compagnie = (c) => c): void {
  const rapport = rapportDeLaRencontre(etat(o), issue);
  expect(o.partie.rendreLaRencontre({ ...rapport, journal: [], compagnies: rapport.compagnies.map(changer) })).toMatchObject({ issue: 'appliquee' });
  draineCascade(() => etat(o));
}

/** Rend la première rencontre du tour à la victoire de la compagnie `id`. */
function gagner(o: PartieAuGroupe, id: string): void {
  const [r] = affaires(o);
  if (!r || 'visite' in r) throw new Error('une rencontre attend');
  rendreLIssue(o, r.camps[0].includes(id) ? 'victoire' : 'defaite');
}

/** La fin de campagne du drapeau `fini`, et le geste qui le lève. MyEdO/game#7432 */
const FIN: ClotureBlock = { id: 'fini', when: { kind: 'flag', expr: 'fini' }, titre: 'Fin' };
const finir = (o: PartieAuGroupe) =>
  expect(o.partie.jouerLeFlowDeScene({ flow: { kind: 'effet', effet: { type: 'setFlag', flag: FIN.id, value: true } } }).refus).toBeUndefined();
const recap = (o: PartieAuGroupe) => etat(o).pendingChapterRecap?.titre ?? null;

/** La compagnie du groupe et son héros `h1`, de la guilde, à `lieu`. */
function leGroupe(o: PartieAuGroupe, lieu: string): string {
  etat(o).recruterLeHeros(engage('h1'));
  const g = etat(o).compagnieDuGroupe;
  jouerLesOps(o, { op: 'deplacerCompagnie', compagnie: { id: g }, vers: { lieu: { id: lieu } } } as GameOp, { op: 'changerDeFaction', compagnie: { id: g }, faction: { id: GUILDE } } as GameOp);
  return g;
}

/** Pose la compagnie `id` à `lieu`, l'écran du lieu du groupe fermé. */
function deplacer(o: PartieAuGroupe, id: string, lieu: string): void {
  if (etat(o).lieuOuvert) etat(o).fenetreFermer('ecranDuLieu');
  jouerLesOps(o, { op: 'deplacerCompagnie', compagnie: { id }, vers: { lieu: { id: lieu } } } as GameOp);
}

/** Le tour où chaque compagnie de `ids`, tenue par le siège de l'hôte, tient son lieu, le groupe à l'écran du sien. */
function tourTenu(o: PartieAuGroupe, ...ids: string[]): void {
  if (!etat(o).lieuOuvert) etat(o).ouvrirLeLieu();
  for (const id of ids) ordonner(o, id, TENIR);
  resoudreLeTour(o);
}

describe('la compagnie de l’IA fouille après sa victoire (MyEdO/game#5274)', () => {
  const face = (reglage?: ReglageDuTour, site: Parameters<typeof carteAuSite>[0] = PROFANEE) => {
    const o = lancer(carteAuSite(site), conquete(reglage));
    const g = poserSous(o, 'Guilde', ['g1'], RUINES, GUILDE, 'conquerants');
    const l = poserSous(o, 'Ligue', ['l1'], RUINES, LIGUE, 'conquerants');
    resoudreLeTour(o);
    expect(affaires(o), 'prémisse : la rencontre des ruines').toHaveLength(1);
    return { o, g, l };
  };

  it('le vainqueur, premier ou second camp, visite le site du lieu ; le vaincu jamais ; le tour se clôt', () => {
    for (const vainqueur of ['g', 'l'] as const) {
      const { o, ...ids } = face();
      avec(o, () => {
        const { numero } = etat(o).tourDeCampagne!;
        gagner(o, ids[vainqueur]);
        expect([or(o, ids[vainqueur]), or(o, ids[vainqueur === 'g' ? 'l' : 'g'])], vainqueur).toEqual([1, 0]);
        expect(etat(o).sitesVisites[RUINES]).toMatchObject({ rangee: RANGEES.profanee, closes: [FOUILLES.sansTest] });
        expect([affaires(o), etat(o).tourDeCampagne!.numero, etat(o).site], 'clos, le site du groupe fermé').toEqual([[], numero + 1, null]);
      });
    }
  }, 120_000);

  it('sans le réglage, une victoire n’ouvre aucune fouille ; sous lui, une impasse non plus', () => {
    const sans = face(REGLAGE);
    avec(sans.o, (o) => {
      gagner(o, sans.g);
      expect([or(o, sans.g), or(o, sans.l), etat(o).sitesVisites]).toEqual([0, 0, {}]);
    });
    const impasse = face();
    avec(impasse.o, (o) => {
      rendreLIssue(o, 'impasse');
      expect([or(o, impasse.g), or(o, impasse.l), etat(o).sitesVisites, affaires(o)]).toEqual([0, 0, {}, []]);
    });
  }, 120_000);

  it('la fouille repart de zéro : la visite passée effacée, la rangée d’un lieu sans rangée fixée retirée au dé de sa table', () => {
    const { o, g } = face(undefined, {});
    avec(rouverte(o, conquete(), (data) => ({ ...data, sitesVisites: { [RUINES]: { lieu: RUINES, rangee: RANGEES.profanee, surPiste: false, closes: [FOUILLES.sansTest] } } })), (relue) => {
      gagner(relue, g);
      const tirees = etat(relue).journal.flatMap((e) => (e.sorte === 'donnee' && e.cible.category === 'rangeesDeSite' ? [e.cible.id] : []));
      expect(tirees, 'une rangée tirée').toHaveLength(1);
      expect(etat(relue).sitesVisites[RUINES]?.rangee).toBe(tirees[0]);
    });
  }, 120_000);

  it('au lieu sans site, rien ne s’ouvre', () => {
    const o = lancer(carteAuSite(PROFANEE), garnison());
    avec(o, () => {
      const g = poserSous(o, 'Guilde', ['g1'], COMPTOIR, GUILDE, 'explorateurs');
      poserSous(o, 'Ligue', ['l1'], COMPTOIR, LIGUE, 'explorateurs');
      resoudreLeTour(o);
      gagner(o, g);
      expect([etat(o).sitesVisites, or(o, g), affaires(o)]).toEqual([{}, 0, []]);
    });
  }, 120_000);

  it('à plusieurs vainqueurs, la première compagnie à membre debout fouille', () => {
    const o = lancer(carteAuSite(PROFANEE), garnison());
    avec(o, () => {
      const g1 = poserSous(o, 'Guilde 1', ['g1'], RUINES, GUILDE, 'explorateurs');
      const g2 = poserSous(o, 'Guilde 2', ['g2'], RUINES, GUILDE, 'explorateurs');
      poserSous(o, 'Ligue', ['l1'], RUINES, LIGUE, 'explorateurs');
      resoudreLeTour(o);
      const [r] = affaires(o);
      if ('visite' in r) throw new Error('une rencontre attend');
      const camp = r.camps.findIndex((c) => c.includes(g1));
      expect(r.camps[camp], 'prémisse : deux compagnies au camp').toEqual([g1, g2]);
      rendreLIssue(o, camp === 0 ? 'victoire' : 'defaite', (c) => (c.id === g1 ? { ...c, reserve: c.reserve.map((m) => ({ ...m, heros: { ...m.heros, dead: true } })) } : c));
      expect([or(o, g1), or(o, g2)]).toEqual([0, 1]);
    });
  }, 120_000);

  it('une impasse à un autre lieu n’est révélée qu’une fois, la fouille jouée après elle', () => {
    const o = lancer(carteAuSite(PROFANEE), garnison());
    avec(o, () => {
      poserSous(o, 'Guilde au comptoir', ['g1'], COMPTOIR, GUILDE, 'explorateurs');
      poserSous(o, 'Ligue au comptoir', ['l1'], COMPTOIR, LIGUE, 'explorateurs');
      const g = poserSous(o, 'Guilde aux ruines', ['g2'], RUINES, GUILDE, 'explorateurs');
      poserSous(o, 'Ligue aux ruines', ['l2'], RUINES, LIGUE, 'explorateurs');
      resoudreLeTour(o);
      const { numero } = etat(o).tourDeCampagne!;
      expect(affaires(o).map((r) => 'lieu' in r && r.lieu.lieu).sort(), 'prémisse : deux rencontres').toEqual([COMPTOIR, RUINES]);
      for (let i = 0; i < 2; i++) {
        const [r] = affaires(o);
        if ('lieu' in r && r.lieu.lieu === RUINES) gagner(o, g);
        else rendreLIssue(o, 'impasse');
      }
      expect([affaires(o), etat(o).tourDeCampagne!.numero, leFait(o, 'rencontre').length, or(o, g)]).toEqual([[], numero + 1, 2, 1]);
    });
  }, 120_000);

  it('à trois camps, chaque victoire ouvre une fouille neuve à son seul vainqueur', () => {
    const o = lancer(carteAuSite(PROFANEE), garnison());
    avec(o, () => {
      const g = poserSous(o, 'Guilde', ['g1'], RUINES, GUILDE, 'explorateurs');
      const l = poserSous(o, 'Ligue', ['l1'], RUINES, LIGUE, 'explorateurs');
      const x = poserSous(o, 'Tierce', ['x1'], RUINES, BELLIGERANTE, 'explorateurs');
      resoudreLeTour(o);
      const fouilles = () => [g, l, x].map((id) => or(o, id));
      for (const [attendues, vainqueur] of [[[0, 1, 0], l], [[0, 1, 1], x]] as const) {
        while (!affaires(o).length) resoudreLeTour(o);
        const [r] = affaires(o);
        expect('camps' in r && r.camps.flat(), 'prémisse : le vainqueur se bat').toContain(vainqueur);
        gagner(o, vainqueur);
        expect(fouilles()).toEqual(attendues);
      }
    });
  }, 120_000);

  it('un détaché du siège chez le vainqueur : la visite attend le rendu, sauvegarde relue entre combat et visite, puis le tour se clôt sans révéler de nouveau l’impasse du comptoir', () => {
    const jeuATenir = jeuAccompagne(APRES_VICTOIRE);
    const o = lancer(carteAuSite(PROFANEE), jeuATenir);
    const c = defricheurs(o);
    deplacer(o, c, RUINES);
    poserSous(o, 'Ligue aux ruines', ['l2'], RUINES, LIGUE, 'explorateurs');
    poserSous(o, 'Guilde au comptoir', ['g1'], COMPTOIR, GUILDE, 'explorateurs');
    poserSous(o, 'Ligue au comptoir', ['l1'], COMPTOIR, LIGUE, 'explorateurs');
    resoudreLeTour(o);
    for (let i = 0; i < 2; i++) {
      const [r] = affaires(o);
      if ('camps' in r && r.camps.flat().includes(c)) gagner(o, c);
      else rendreLIssue(o, 'impasse');
    }
    expect(affaires(o).map((r) => 'visite' in r && r.visite), 'la visite attend le siège').toEqual([c]);
    avec(rouverte(o, jeuATenir, (data) => data), (relue) => {
      const { numero } = etat(relue).tourDeCampagne!;
      const derivee = ouvrirLaRencontre(relue, jeuATenir);
      expect([geste(derivee, 'entrerAuSite'), geste(derivee, 'fouillerLeSite', ['r1', FOUILLES.sansTest])], 'en scène, le détaché fouille').toEqual([null, null]);
      rendreLaRencontreJouee(relue, derivee);
      draineCascade(() => etat(relue));
      expect([affaires(relue), etat(relue).tourDeCampagne!.numero, leFait(relue, 'rencontre').length, etat(relue).sitesVisites[RUINES]?.closes, or(relue, c)]).toEqual([[], numero + 1, 2, [FOUILLES.sansTest], 1]);
    });
  }, 120_000);

  it('une fin de campagne due pendant que la visite du vainqueur attend le siège se pose une fois la visite rendue (MyEdO/game#7432)', () => {
    const jeuATenir = jeuAccompagne(APRES_VICTOIRE);
    const o = lancer(carteAuSite(PROFANEE), jeuATenir, {}, { clotures: [FIN] });
    avec(o, () => {
      const c = defricheurs(o);
      deplacer(o, c, RUINES);
      poserSous(o, 'Ligue', ['l1'], RUINES, LIGUE, 'explorateurs');
      resoudreLeTour(o);
      gagner(o, c);
      expect(affaires(o).map((r) => 'visite' in r && r.visite), 'prémisse : la visite attend').toEqual([c]);
      finir(o);
      expect(recap(o), 'la visite attend').toBeNull();
      const { numero } = etat(o).tourDeCampagne!;
      const derivee = ouvrirLaRencontre(o, jeuATenir);
      expect([geste(derivee, 'entrerAuSite'), geste(derivee, 'fouillerLeSite', ['r1', FOUILLES.sansTest])]).toEqual([null, null]);
      rendreLaRencontreJouee(o, derivee);
      expect([or(o, c), affaires(o), etat(o).tourDeCampagne!.numero, recap(o)]).toEqual([1, [], numero + 1, 'Fin']);
    });
  }, 120_000);

  it('la compagnie du groupe que l’IA mène fouille comme une autre', () => {
    const o = lancer(carteAuSite(PROFANEE), garnison());
    const g = leGroupe(o, RUINES);
    poserSous(o, 'Ligue', ['l1'], RUINES, LIGUE, 'explorateurs');
    avec(rouverte(o, garnison(), (data) => ({ ...data, compagnies: data.compagnies.map((c) => (c.id === g ? { ...c, pilotage: { profil: 'explorateurs' } } : c)) }) as typeof data), (relue) => {
      etat(relue).ouvrirLeLieu();
      resoudreLeTour(relue);
      gagner(relue, g);
      expect([or(relue, g), etat(relue).sitesVisites[RUINES]?.closes, affaires(relue), etat(relue).site]).toEqual([1, [FOUILLES.sansTest], [], null]);
    });
  }, 120_000);

  it('une rencontre résumée au Test de Puissance : son vainqueur fouille une fois sa séquence jouée, et le tour se clôt une fois', () => {
    const o = lancer(carteAuSite(PROFANEE), jeuDeLExpedition({ ...APRES_VICTOIRE, rencontres: 'resumees' }));
    avec(o, () => {
      const ids = [['Guilde', 'g1', GUILDE], ['Ligue', 'l1', LIGUE]].map(([label, membre, faction]) => poserSous(o, label, [membre], RUINES, faction, 'explorateurs'));
      const vainqueurs = () => leFait(o, 'issue').flatMap(({ fait }) => (fait.genre === 'issue' ? (fait.vainqueurs ?? []).map((c) => c.id) : []));
      let tours = 0;
      while (!vainqueurs().length && tours < 12) {
        resoudreLeTour(o);
        tours++;
      }
      expect(vainqueurs(), 'prémisse : une issue tranchée').toHaveLength(1);
      expect([ids.map((id) => or(o, id)), affaires(o), etat(o).tourDeCampagne!.numero, leFait(o, 'cloture').length])
        .toEqual([ids.map((id) => (vainqueurs().includes(id) ? 1 : 0)), [], tours + 1, tours]);
    });
  }, 120_000);

  it('l’expédition en cours vers un autre site ne se dit pas visitée par la fouille du lieu gagné', () => {
    const { o, g } = face();
    const expedition = (p: PartieAuGroupe) => compagnieParId(etat(p), g)?.pilotage?.expedition;
    avec(rouverte(o, conquete(), (data) => ({ ...data, compagnies: data.compagnies.map((c) => (c.id === g ? { ...c, pilotage: { ...c.pilotage!, expedition: { site: COMPTOIR, fait: data.tourDeCampagne!.rencontres[0].fait } } } : c)) }) as typeof data), (relue) => {
      gagner(relue, g);
      expect([or(relue, g), expedition(relue)?.visitee]).toEqual([1, undefined]);
    });
  }, 120_000);

  it('les explorateurs n’ont aucun site pour but sous le réglage ; sans lui, ils partent en expédition', () => {
    const parties = [APRES_VICTOIRE, REGLAGE].map((reglage) => {
      const o = lancer(carteAuSite(PROFANEE), jeuDeLExpedition(reglage));
      let departs = 0;
      avec(o, () => {
        poserSous(o, 'Défricheurs', ['d1'], COMPTOIR, GUILDE, 'explorateurs');
        resoudreLeTour(o);
        departs = leFait(o, 'expedition-partie').length;
      });
      return departs;
    });
    expect(parties).toEqual([0, 1]);
  }, 120_000);
});

describe('la compagnie du groupe fouille après sa victoire (MyEdO/game#5274)', () => {
  /** Le groupe aux ruines face à la Ligue, toutes deux tenues par le siège. */
  const face = (reglage: ReglageDuTour = APRES_VICTOIRE, clotures: readonly ClotureBlock[] = []) => {
    const o = lancer(carteAuSite(PROFANEE), jeuDeLExpedition(reglage), {}, { clotures });
    const g = leGroupe(o, RUINES);
    const l = poserSous(o, 'Ligue', ['l1'], RUINES, LIGUE, undefined);
    return { o, g, l };
  };

  it('en quartier libre, l’entrée au site est refusée, à l’écran comme au verbe ; sans le réglage, elle est ouverte', () => {
    const { o } = face();
    avec(o, () => {
      expect(refusDEntrer(o)).toEqual({ motif: 'siteSansVictoire' });
      etat(o).entrerAuSite();
      expect([etat(o).refus?.raison, etat(o).site]).toEqual([{ motif: 'siteSansVictoire' }, null]);
    });
    const libre = face(REGLAGE);
    avec(libre.o, () => {
      expect(refusDEntrer(libre.o)).toBeNull();
      libre.o.partie.etat().entrerAuSite();
      expect(etat(libre.o).site?.lieu).toBe(RUINES);
    });
  }, 120_000);

  it('après sa victoire, sauvegarde relue, il entre et fouille à son gré ; l’ordre et le tour attendent qu’il quitte le site ; la fouille close le reste, une seconde victoire la rouvre', () => {
    const { o, g, l } = face();
    tourTenu(o, g, l);
    gagner(o, g);
    expect([affaires(o), etat(o).site, or(o, g)], 'le groupe n’a rien joué d’office').toEqual([[], null, 0]);
    avec(rouverte(o, jeuDeLExpedition(APRES_VICTOIRE), (data) => data), (relue) => {
      const heros = etat(relue).party[0].id;
      const fouiller = () => {
        if (!etat(relue).lieuOuvert) etat(relue).ouvrirLeLieu();
        expect(refusDEntrer(relue)).toBeNull();
        etat(relue).entrerAuSite();
        etat(relue).fouillerLeSite(heros, FOUILLES.sansTest);
        draineCascade(() => etat(relue));
      };
      fouiller();
      expect([or(relue, g), etat(relue).site?.closes]).toEqual([1, [FOUILLES.sansTest]]);
      expect([geste(relue, 'ordonner', [g, TENIR]), geste(relue, 'resoudreLeTour')]).toEqual([{ motif: 'siteDejaOuvert' }, { motif: 'siteDejaOuvert' }]);
      etat(relue).quitterLeSite();
      etat(relue).entrerAuSite();
      expect(etat(relue).site?.closes, 'aucune fouille neuve sans bataille').toEqual([FOUILLES.sansTest]);
      etat(relue).quitterLeSite();

      deplacer(relue, l, RUINES);
      tourTenu(relue, g, l);
      gagner(relue, g);
      fouiller();
      expect(or(relue, g), 'une seconde trouvaille').toBe(2);
      etat(relue).quitterLeSite();

      deplacer(relue, l, COMPTOIR);
      tourTenu(relue, g, l);
      expect(refusDEntrer(relue), 'un tour sans bataille referme le site').toEqual({ motif: 'siteSansVictoire' });
      return relue;
    });
  }, 120_000);

  it('une fin de campagne due pendant sa fouille : le récap se pose, le tour se refuse par la fin, et il quitte le site, le récap ajourné comme validé (MyEdO/game#7432)', () => {
    for (const sortie of ['fenetreFermer', 'fenetreValider']) {
      const { o, g, l } = face(APRES_VICTOIRE, [FIN]);
      avec(o, () => {
        tourTenu(o, g, l);
        gagner(o, g);
        expect([geste(o, 'entrerAuSite'), geste(o, 'fouillerLeSite', [etat(o).party[0].id, FOUILLES.sansTest])]).toEqual([null, null]);
        draineCascade(() => etat(o));
        expect([etat(o).site?.lieu, recap(o)], 'prémisse : au site, sans fin due').toEqual([RUINES, null]);
        etat(o).fenetreFermer('ecranDuLieu');
        finir(o);
        expect([etat(o).site?.lieu, recap(o), geste(o, 'resoudreLeTour')], sortie).toEqual([RUINES, 'Fin', { motif: 'campagneFinie' }]);
        expect(geste(o, sortie, ['finDeChapitre'])).toBeNull();
        expect([geste(o, 'quitterLeSite'), etat(o).site, etat(o).sitesVisites[RUINES]?.closes], sortie).toEqual([null, null, [FOUILLES.sansTest]]);
        expect([recap(o), etat(o).clotureConsommee], sortie).toEqual(sortie === 'fenetreFermer' ? ['Fin', false] : [null, true]);
        expect(geste(o, 'resoudreLeTour')).toEqual({ motif: 'campagneFinie' });
      });
    }
  }, 120_000);

  it('refusée après l’impasse, après la victoire d’un autre au même lieu, et après la sienne ailleurs', () => {
    const impasse = face();
    avec(impasse.o, () => {
      tourTenu(impasse.o, impasse.g, impasse.l);
      rendreLIssue(impasse.o, 'impasse');
      expect(refusDEntrer(impasse.o)).toEqual({ motif: 'siteSansVictoire' });
    });

    const autre = lancer(carteAuSite(PROFANEE), jeuDeLExpedition(APRES_VICTOIRE));
    avec(autre, () => {
      const g = leGroupe(autre, COMPTOIR);
      const a = poserSous(autre, 'Alliée', ['a1'], RUINES, GUILDE, undefined);
      const l = poserSous(autre, 'Ligue', ['l1'], RUINES, LIGUE, undefined);
      tourTenu(autre, g, a, l);
      gagner(autre, a);
      deplacer(autre, g, RUINES);
      expect(refusDEntrer(autre), 'la victoire d’une autre').toEqual({ motif: 'siteSansVictoire' });
    });

    const ailleurs = lancer(carteAuSite(PROFANEE), jeuDeLExpedition(APRES_VICTOIRE));
    avec(ailleurs, () => {
      const g = leGroupe(ailleurs, COMPTOIR);
      const l = poserSous(ailleurs, 'Ligue', ['l1'], COMPTOIR, LIGUE, undefined);
      tourTenu(ailleurs, g, l);
      gagner(ailleurs, g);
      deplacer(ailleurs, g, RUINES);
      expect(refusDEntrer(ailleurs), 'sa victoire à un autre lieu').toEqual({ motif: 'siteSansVictoire' });
    });
  }, 120_000);

  it('arrivé par la marche et vainqueur au lieu, le groupe y entre', () => {
    const o = lancer(carteAuSite(PROFANEE), jeuDeLExpedition(APRES_VICTOIRE));
    avec(o, () => {
      const g = leGroupe(o, COMPTOIR);
      const l = poserSous(o, 'Ligue', ['l1'], RUINES, LIGUE, undefined);
      etat(o).ouvrirLeLieu();
      ordonner(o, g, { verbe: 'deplacer', route: ROUTE, vers: { lieu: RUINES }, mode: 'pied' });
      ordonner(o, l, TENIR);
      resoudreLeTour(o);
      gagner(o, g);
      expect([siteDuLieuEnVue(etat(o))?.geste.verbe, refusDEntrer(o)]).toEqual(['entrerAuSite', null]);
    });
  }, 120_000);
});
