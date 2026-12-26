/**
 * LA FOUILLE D'APRÈS BATAILLE (MyEdO/game#5274, MyEdO/game#5215) : sous `ReglageDuTour.fouille`, le site d'un lieu ne se
 * fouille qu'après une bataille à ce lieu, chaque camp y ayant une fouille neuve, le vainqueur d'abord et au modificateur
 * du réglage ; la compagnie de l'IA la joue hors scène avant les affaires suivantes, celle du groupe y entre à son gré. Banc de l'expédition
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
import { garanti } from '../lib/garanti';
import type { ClotureBlock } from '../data/schemas/defs-scenes/narratif';
import type { RaisonDuRefus } from '../engine/journal';
import type { GameOp } from '../engine/ops';
import { auSiege } from '../hote/geste.testkit';
import type { JeuOuvert, PartieAuGroupe } from '../hote/partie';
import { ouvrirLaRencontre, rendreLaRencontreJouee } from '../hote/tour';
import { humanizeRefus } from './codex/refus';
import { compagnieParId, effectifDeLaCompagnie } from './compagnies';
import type { Compagnie } from './etat';
import { engage } from './creation/engagement.testkit';
import { COMPTOIR, FOUILLES, OBJETS, RANGEES, ROUTE, RUINES, carteAuSite } from './sites.testkit';
import { siteDuLieuEnVue } from './sites';
import { REGLAGE, jeu, jouerLesOps, poserSous } from './tourDeCampagne.testkit';
import { rapportDeLaRencontre, type OrdreDeCampagne, type ReglageDuTour } from './tourDeCampagne';
import { avecSesReprises, draineLeTour } from '../tourAuSiege.testkit';

/** La belligérante, en guerre avec la guilde et la ligue. */
const TIERCE = { ...FACTIONS_DES_CRANS[1], relations: [GUILDE, LIGUE].map((id) => ({ faction: { id }, attitude: 'guerre' })) };
poserLeBancDeLExpedition({}, { gardes: false, changer: (documents) => ({ ...documents, 'factions.json': [...(documents['factions.json'] as readonly unknown[]), TIERCE] }) });

const APRES_BATAILLE = { ...REGLAGE, fouille: { vainqueur: 10 } } satisfies ReglageDuTour;
/** Le jeu des conquérants sous le réglage `reglage`. */
const conquete = (reglage: ReglageDuTour = APRES_BATAILLE) => jeu(reglage) as JeuOuvert;
/** Le jeu où chaque compagnie de l'IA tient son lieu : ses explorateurs n'ont aucun site pour but. */
const garnison = () => jeuDeLExpedition(APRES_BATAILLE);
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
  avecSesReprises(o, auSiege(o, type, args));
  return etat(o).refus === refus ? null : etat(o).refus!.raison;
}
const ordonner = (o: PartieAuGroupe, id: string, ordre: OrdreDeCampagne) => expect(geste(o, 'ordonner', [id, ordre]), JSON.stringify(ordre)).toBeNull();

/** Rend l'issue `issue` de la première rencontre du tour, ses compagnies telles que `changer` les rend, la séquence
 *  ouverte drainée. */
function rendreLIssue(o: PartieAuGroupe, issue: 'victoire' | 'defaite' | 'impasse', changer: (c: Compagnie) => Compagnie = (c) => c): void {
  const rapport = rapportDeLaRencontre(etat(o), issue);
  expect(avecSesReprises(o, o.partie.rendreLaRencontre({ ...rapport, journal: [], compagnies: rapport.compagnies.map(changer) }))).toMatchObject({ issue: 'appliquee' });
  draineLeTour(o);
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

describe('la compagnie de l’IA fouille après sa bataille (MyEdO/game#5274)', () => {
  const face = (reglage?: ReglageDuTour, site: Parameters<typeof carteAuSite>[0] = PROFANEE, graine?: number) => {
    const o = lancer(carteAuSite(site), conquete(reglage), {}, { graine });
    const g = poserSous(o, 'Guilde', ['g1'], RUINES, GUILDE, 'conquerants');
    const l = poserSous(o, 'Ligue', ['l1'], RUINES, LIGUE, 'conquerants');
    resoudreLeTour(o);
    expect(affaires(o), 'prémisse : la rencontre des ruines').toHaveLength(1);
    return { o, g, l };
  };

  it('le vainqueur, premier ou second camp, puis le vaincu ont chacun leur fouille neuve, le lieu oublié après chacune ; le tour se clôt', () => {
    for (const vainqueur of ['g', 'l'] as const) {
      const { o, ...ids } = face();
      avec(o, () => {
        const { numero } = etat(o).tourDeCampagne!;
        gagner(o, ids[vainqueur]);
        expect([or(o, ids[vainqueur]), or(o, ids[vainqueur === 'g' ? 'l' : 'g']), etat(o).sitesVisites], vainqueur).toEqual([1, 1, {}]);
        expect([affaires(o), etat(o).tourDeCampagne!.numero, etat(o).site], 'clos, le site du groupe fermé').toEqual([[], numero + 1, null]);
      });
    }
  }, 120_000);

  it('sans le réglage, une victoire n’ouvre aucune fouille ; sous lui, une impasse en ouvre une à chaque camp', () => {
    const sans = face(REGLAGE);
    avec(sans.o, (o) => {
      gagner(o, sans.g);
      expect([or(o, sans.g), or(o, sans.l), etat(o).sitesVisites]).toEqual([0, 0, {}]);
    });
    const impasse = face();
    avec(impasse.o, (o) => {
      rendreLIssue(o, 'impasse');
      expect([or(o, impasse.g), or(o, impasse.l), etat(o).sitesVisites, affaires(o)]).toEqual([1, 1, {}, []]);
    });
  }, 120_000);

  /** Les rangées de site dites au journal de la partie `o`, dans leur ordre. */
  const tirees = (o: PartieAuGroupe) => etat(o).journal.flatMap((e) => (e.sorte === 'donnee' && e.cible.category === 'rangeesDeSite' ? [e.cible.id] : []));

  it('la fouille repart de zéro : la visite passée effacée, une rangée tirée neuve à chaque camp', () => {
    const { o, g } = face(undefined, {});
    avec(rouverte(o, conquete(), (data) => ({ ...data, sitesVisites: { [RUINES]: { lieu: RUINES, rangee: RANGEES.profanee, surPiste: false, closes: [FOUILLES.sansTest] } } })), (relue) => {
      gagner(relue, g);
      expect([tirees(relue).length, etat(relue).sitesVisites]).toEqual([2, {}]);
    });
  }, 120_000);

  it('le dé de la table reçoit le modificateur du réglage à la fouille du vainqueur seul ; à l’impasse, personne ne le reçoit', () => {
    const rangees = (issue: 'g' | 'l' | 'impasse', vainqueur: number, graine: number) => {
      const { o, ...ids } = face({ ...APRES_BATAILLE, fouille: { vainqueur } }, {}, graine);
      let lues: string[] = [];
      avec(o, () => {
        if (issue === 'impasse') rendreLIssue(o, 'impasse');
        else gagner(o, ids[issue]);
        lues = tirees(o);
      });
      return lues;
    };
    const graine = garanti([1, 2, 3, 4, 5, 6, 7, 8].find((n) => (['g', 'l'] as const).every((issue) => !rangees(issue, 0, n).includes(RANGEES.vivante))), 'dernière rangée', 'graine où nul ne la tire sans modificateur');
    expect(rangees('g', 100, graine)).toEqual([RANGEES.vivante, expect.not.stringMatching(RANGEES.vivante)]);
    expect(rangees('l', 100, graine)).toEqual([RANGEES.vivante, expect.not.stringMatching(RANGEES.vivante)]);
    expect(rangees('impasse', 100, graine)).toEqual(rangees('impasse', 0, graine));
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

  it('à plusieurs vainqueurs, la première compagnie à membre debout fouille ; un camp sans membre debout ne fouille pas', () => {
    const o = lancer(carteAuSite(PROFANEE), garnison());
    avec(o, () => {
      const g1 = poserSous(o, 'Guilde 1', ['g1'], RUINES, GUILDE, 'explorateurs');
      const g2 = poserSous(o, 'Guilde 2', ['g2'], RUINES, GUILDE, 'explorateurs');
      const l = poserSous(o, 'Ligue', ['l1'], RUINES, LIGUE, 'explorateurs');
      resoudreLeTour(o);
      const [r] = affaires(o);
      if ('visite' in r) throw new Error('une rencontre attend');
      const camp = r.camps.findIndex((c) => c.includes(g1));
      expect(r.camps[camp], 'prémisse : deux compagnies au camp').toEqual([g1, g2]);
      rendreLIssue(o, camp === 0 ? 'victoire' : 'defaite', (c) => (c.id === g1 || c.id === l ? { ...c, reserve: c.reserve.map((m) => ({ ...m, heros: { ...m.heros, dead: true } })) } : c));
      expect([or(o, g1), or(o, g2), or(o, l)]).toEqual([0, 1, 0]);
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

  it('à trois camps, chaque bataille ouvre une fouille neuve à ses deux camps, jamais au troisième', () => {
    const o = lancer(carteAuSite(PROFANEE), garnison());
    avec(o, () => {
      const g = poserSous(o, 'Guilde', ['g1'], RUINES, GUILDE, 'explorateurs');
      const l = poserSous(o, 'Ligue', ['l1'], RUINES, LIGUE, 'explorateurs');
      const x = poserSous(o, 'Tierce', ['x1'], RUINES, BELLIGERANTE, 'explorateurs');
      resoudreLeTour(o);
      const fouilles = () => [g, l, x].map((id) => or(o, id));
      const attendues: Record<string, number> = { [g]: 0, [l]: 0, [x]: 0 };
      for (const vainqueur of [l, x]) {
        while (!affaires(o).length) resoudreLeTour(o);
        const [r] = affaires(o);
        const engagees = 'camps' in r ? r.camps.flat() : [];
        expect([engagees.length, engagees.includes(vainqueur)], 'prémisse : deux camps, le vainqueur se bat').toEqual([2, true]);
        for (const id of engagees) attendues[id]++;
        gagner(o, vainqueur);
        expect(fouilles()).toEqual([g, l, x].map((id) => attendues[id]));
      }
    });
  }, 120_000);

  it('un détaché du siège, vainqueur ou vaincu : sa visite attend le rendu, l’autre camp joue la sienne, sauvegarde relue entre combat et visite, puis le tour se clôt sans révéler de nouveau l’impasse du comptoir', () => {
    for (const vainqueur of ['c', 'ligue'] as const) {
      const jeuATenir = jeuAccompagne(APRES_BATAILLE);
      const o = lancer(carteAuSite(PROFANEE), jeuATenir);
      const c = defricheurs(o);
      deplacer(o, c, RUINES);
      const ligue = poserSous(o, 'Ligue aux ruines', ['l2'], RUINES, LIGUE, 'explorateurs');
      poserSous(o, 'Guilde au comptoir', ['g1'], COMPTOIR, GUILDE, undefined);
      poserSous(o, 'Ligue au comptoir', ['l1'], COMPTOIR, LIGUE, 'explorateurs');
      resoudreLeTour(o);
      for (let i = 0; i < 2; i++) {
        const [r] = affaires(o);
        if ('camps' in r && r.camps.flat().includes(c)) gagner(o, vainqueur === 'c' ? c : ligue);
        else rendreLIssue(o, 'impasse');
      }
      expect(affaires(o).map((r) => 'visite' in r && r.visite), 'la visite attend le siège').toEqual(vainqueur === 'c' ? [c, ligue] : [c]);
      avec(rouverte(o, jeuATenir, (data) => data), (relue) => {
        const { numero } = etat(relue).tourDeCampagne!;
        const derivee = ouvrirLaRencontre(relue, jeuATenir);
        expect([geste(derivee, 'entrerAuSite'), geste(derivee, 'fouillerLeSite', ['r1', FOUILLES.sansTest])], 'en scène, le détaché fouille').toEqual([null, null]);
        rendreLaRencontreJouee(relue, derivee);
        draineLeTour(relue);
        expect([affaires(relue), etat(relue).tourDeCampagne!.numero, leFait(relue, 'rencontre').length, etat(relue).sitesVisites, or(relue, c), or(relue, ligue)]).toEqual([[], numero + 1, 2, {}, 1, 1]);
      });
    }
  }, 120_000);

  it('une fin de campagne due pendant que la visite du vainqueur attend le siège se pose une fois la visite rendue (MyEdO/game#7432)', () => {
    const jeuATenir = jeuAccompagne(APRES_BATAILLE);
    const o = lancer(carteAuSite(PROFANEE), jeuATenir, {}, { clotures: [FIN] });
    avec(o, () => {
      const c = defricheurs(o);
      deplacer(o, c, RUINES);
      const l = poserSous(o, 'Ligue', ['l1'], RUINES, LIGUE, 'explorateurs');
      resoudreLeTour(o);
      gagner(o, c);
      expect(affaires(o).map((r) => 'visite' in r && r.visite), 'prémisse : la visite attend').toEqual([c, l]);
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
      expect([or(relue, g), etat(relue).sitesVisites, affaires(relue), etat(relue).site]).toEqual([1, {}, [], null]);
    });
  }, 120_000);

  it('une rencontre résumée au Test de Puissance : ses deux camps fouillent une fois sa séquence jouée, et le tour se clôt une fois', () => {
    const o = lancer(carteAuSite(PROFANEE), jeuDeLExpedition({ ...APRES_BATAILLE, rencontres: 'resumees' }));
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
        .toEqual([ids.map(() => 1), [], tours + 1, tours]);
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
    const parties = [APRES_BATAILLE, REGLAGE].map((reglage) => {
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

describe('la compagnie du groupe fouille après sa bataille (MyEdO/game#5274)', () => {
  /** Le groupe aux ruines, tenu par le siège, face à la Ligue de l'IA. */
  const face = (reglage: ReglageDuTour = APRES_BATAILLE, clotures: readonly ClotureBlock[] = []) => {
    const o = lancer(carteAuSite(PROFANEE), jeuDeLExpedition(reglage), {}, { clotures });
    const g = leGroupe(o, RUINES);
    const l = poserSous(o, 'Ligue', ['l1'], RUINES, LIGUE, 'explorateurs');
    return { o, g, l };
  };

  it('en quartier libre, l’entrée au site est refusée, à l’écran comme au verbe ; sans le réglage, elle est ouverte', () => {
    const { o } = face();
    avec(o, () => {
      expect(refusDEntrer(o)).toEqual({ motif: 'siteSansBataille' });
      etat(o).entrerAuSite();
      expect([etat(o).refus?.raison, etat(o).site]).toEqual([{ motif: 'siteSansBataille' }, null]);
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
    tourTenu(o, g);
    gagner(o, g);
    expect([affaires(o), etat(o).site, or(o, g)], 'le groupe n’a rien joué d’office').toEqual([[], null, 0]);
    avec(rouverte(o, jeuDeLExpedition(APRES_BATAILLE), (data) => data), (relue) => {
      const heros = etat(relue).party[0].id;
      const fouiller = () => {
        if (!etat(relue).lieuOuvert) etat(relue).ouvrirLeLieu();
        expect(refusDEntrer(relue)).toBeNull();
        etat(relue).entrerAuSite();
        etat(relue).fouillerLeSite(heros, FOUILLES.sansTest);
        draineLeTour(relue);
      };
      fouiller();
      expect([or(relue, g), etat(relue).site?.closes]).toEqual([1, [FOUILLES.sansTest]]);
      expect([geste(relue, 'ordonner', [g, TENIR]), geste(relue, 'resoudreLeTour')]).toEqual([{ motif: 'siteDejaOuvert' }, { motif: 'siteDejaOuvert' }]);
      etat(relue).quitterLeSite();
      etat(relue).entrerAuSite();
      expect(etat(relue).site?.closes, 'aucune fouille neuve sans bataille').toEqual([FOUILLES.sansTest]);
      etat(relue).quitterLeSite();

      deplacer(relue, l, RUINES);
      tourTenu(relue, g);
      gagner(relue, g);
      fouiller();
      expect(or(relue, g), 'une seconde trouvaille').toBe(2);
      etat(relue).quitterLeSite();

      deplacer(relue, l, COMPTOIR);
      tourTenu(relue, g);
      expect(refusDEntrer(relue), 'un tour sans bataille referme le site').toEqual({ motif: 'siteSansBataille' });
      return relue;
    });
  }, 120_000);

  it('une fin de campagne due pendant sa fouille : le récap se pose, le tour se refuse par la fin, et il quitte le site, le récap ajourné comme validé (MyEdO/game#7432)', () => {
    for (const sortie of ['fenetreFermer', 'fenetreValider']) {
      const { o, g } = face(APRES_BATAILLE, [FIN]);
      avec(o, () => {
        tourTenu(o, g);
        gagner(o, g);
        expect([geste(o, 'entrerAuSite'), geste(o, 'fouillerLeSite', [etat(o).party[0].id, FOUILLES.sansTest])]).toEqual([null, null]);
        draineLeTour(o);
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

  it('vaincu, ou à l’impasse, il fouille aussi à son gré, sans le modificateur ; vainqueur, il l’a, quoi que demande l’hôte ; l’IA a eu sa propre rangée, et sortir puis rentrer ne relance pas le dé', () => {
    const reglage = { ...APRES_BATAILLE, fouille: { vainqueur: 100 } };
    const rangee = (issue: 'victoire' | 'defaite' | 'impasse') => {
      const o = lancer(carteAuSite(), jeuDeLExpedition(reglage));
      let lue = '';
      avec(o, () => {
        const g = leGroupe(o, RUINES);
        const l = poserSous(o, 'Ligue', ['l1'], RUINES, LIGUE, 'explorateurs');
        tourTenu(o, g);
        if (issue === 'impasse') rendreLIssue(o, 'impasse');
        else gagner(o, issue === 'victoire' ? g : l);
        const tirees = () => etat(o).journal.flatMap((e) => (e.sorte === 'donnee' && e.cible.category === 'rangeesDeSite' ? [e.cible.id] : []));
        expect([tirees().length, affaires(o), etat(o).sitesVisites], 'l’IA seule a fouillé').toEqual([1, [], {}]);
        if (!etat(o).lieuOuvert) etat(o).ouvrirLeLieu();
        expect(refusDEntrer(o)).toBeNull();
        etat(o).entrerAuSite(undefined, issue === 'victoire' ? 0 : 100);
        const mod = etat(o).pendingCascade?.participants.find((x) => x.table)?.table?.mod;
        draineLeTour(o);
        lue = etat(o).site!.rangee;
        expect([tirees().length, mod], issue).toEqual([2, issue === 'victoire' ? 100 : undefined]);
        etat(o).quitterLeSite();
        etat(o).entrerAuSite();
        expect([etat(o).site?.rangee, tirees().length]).toEqual([lue, 3]);
      });
      return lue;
    };
    expect(rangee('victoire')).toBe(RANGEES.vivante);
    rangee('defaite');
    rangee('impasse');
  }, 120_000);

  it('un camp sans membre debout à l’issue ne fouille pas, groupe comme IA, même relevé ensuite', () => {
    for (const qui of ['groupe', 'ia'] as const) {
      const { o, g, l } = face();
      avec(o, () => {
        const perdant = qui === 'groupe' ? g : l;
        tourTenu(o, g);
        const [r] = affaires(o);
        const vises = new Set(effectifDeLaCompagnie(etat(o), perdant).map((h) => h.id));
        const rapport = structuredClone(rapportDeLaRencontre(etat(o), 'camps' in r && r.camps[0].includes(perdant) ? 'defaite' : 'victoire'));
        for (const h of [...rapport.party, ...rapport.compagnies.flatMap((c) => c.reserve.map((m) => m.heros))]) if (vises.has(h.id)) Object.assign(h, { wounds: { ...h.wounds, current: 0 }, conditions: [{ id: 'inconscient', value: 1 }] });
        expect(avecSesReprises(o, o.partie.rendreLaRencontre({ ...rapport, journal: [] }))).toMatchObject({ issue: 'appliquee' });
        draineLeTour(o);
        for (const h of effectifDeLaCompagnie(etat(o), perdant)) Object.assign(h, { wounds: { ...h.wounds, current: h.wounds.max }, conditions: [] });
        expect([or(o, perdant), refusDEntrer(o)], qui).toEqual([0, qui === 'groupe' ? { motif: 'siteSansBataille' } : null]);
      });
    }
    expect(humanizeRefus({ motif: 'siteSansBataille' }), 'vrai sans bataille, sans membre debout, et derrière une alliée').toMatch(/bataille livrée ici.*première bande de chaque camp encore debout/);
  }, 120_000);

  it('refusée après la bataille d’une autre au même lieu, derrière une compagnie de son camp qui a fouillé, et après la sienne ailleurs', () => {
    const autre = lancer(carteAuSite(PROFANEE), jeuDeLExpedition(APRES_BATAILLE));
    avec(autre, () => {
      const g = leGroupe(autre, COMPTOIR);
      const a = poserSous(autre, 'Alliée', ['a1'], RUINES, GUILDE, 'explorateurs');
      poserSous(autre, 'Ligue', ['l1'], RUINES, LIGUE, 'explorateurs');
      tourTenu(autre, g);
      gagner(autre, a);
      deplacer(autre, g, RUINES);
      expect(refusDEntrer(autre), 'la bataille d’une autre').toEqual({ motif: 'siteSansBataille' });
    });

    const { o: partage, g: groupe } = face();
    avec(partage, () => {
      poserSous(partage, 'Alliée', ['a1'], RUINES, GUILDE, 'explorateurs');
      tourTenu(partage, groupe);
      const [r] = affaires(partage);
      const camp = 'camps' in r ? r.camps.find((c) => c.includes(groupe))! : [];
      expect(camp, 'prémisse : deux compagnies au camp').toHaveLength(2);
      gagner(partage, groupe);
      expect(camp.map((id) => or(partage, id) + (id === groupe && refusDEntrer(partage) === null ? 1 : 0)), 'un seul fouilleur au camp').toEqual([1, 0]);
    });

    const ailleurs = lancer(carteAuSite(PROFANEE), jeuDeLExpedition(APRES_BATAILLE));
    avec(ailleurs, () => {
      const g = leGroupe(ailleurs, COMPTOIR);
      poserSous(ailleurs, 'Ligue', ['l1'], COMPTOIR, LIGUE, 'explorateurs');
      tourTenu(ailleurs, g);
      gagner(ailleurs, g);
      deplacer(ailleurs, g, RUINES);
      expect(refusDEntrer(ailleurs), 'sa victoire à un autre lieu').toEqual({ motif: 'siteSansBataille' });
    });
  }, 120_000);

  it('arrivé par la marche et vainqueur au lieu, le groupe y entre', () => {
    const o = lancer(carteAuSite(PROFANEE), jeuDeLExpedition(APRES_BATAILLE));
    avec(o, () => {
      const g = leGroupe(o, COMPTOIR);
      poserSous(o, 'Ligue', ['l1'], RUINES, LIGUE, 'explorateurs');
      etat(o).ouvrirLeLieu();
      ordonner(o, g, { verbe: 'deplacer', route: ROUTE, vers: { lieu: RUINES }, mode: 'pied' });
      resoudreLeTour(o);
      gagner(o, g);
      expect([siteDuLieuEnVue(etat(o))?.geste.verbe, refusDEntrer(o)]).toEqual(['entrerAuSite', null]);
    });
  }, 120_000);
});
