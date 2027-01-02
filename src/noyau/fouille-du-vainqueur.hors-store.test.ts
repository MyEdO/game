/**
 * LA FOUILLE D'APRÈS BATAILLE (MyEdO/game#5274, MyEdO/game#5215) : sous `ReglageDuTour.fouille`, le site d'un lieu ne se
 * fouille qu'après une bataille à ce lieu, chaque camp y ayant une fouille neuve, le vainqueur d'abord et au modificateur
 * du réglage, jouée d'office avant les affaires suivantes, qu'un siège tienne la compagnie ou non ; ce qui expose à la Corruption
 * demande au joueur qui le ramasse (MyEdO/game#7875). Banc de l'expédition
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
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { auSiege } from '../hote/geste.testkit';
import type { JeuOuvert, PartieAuGroupe } from '../hote/partie';
import { compagnieParId, effectifDeLaCompagnie } from './compagnies';
import type { Compagnie } from './etat';
import { engage } from './creation/engagement.testkit';
import { COMPTOIR, FOUILLES, OBJETS, RANGEES, ROUTE, RUINES, carteAuSite } from './sites.testkit';
import { siteDuLieuEnVue } from './sites';
import { REGLAGE, jeu, jouerLesOps, poserSous } from './tourDeCampagne.testkit';
import { rapportDeLaRencontre } from './tourDeCampagne/rencontre';
import { type IssuesDuTour, type OrdreDeCampagne, type ReglageDuTour } from './tourDeCampagne/etat';
import { avecSesReprises, draineLeTour } from '../tourAuSiege.testkit';

/** La belligérante, en guerre avec la guilde et la ligue. */
const TIERCE = { ...FACTIONS_DES_CRANS[1], relations: [GUILDE, LIGUE].map((id) => ({ faction: { id }, attitude: 'guerre' })) };
poserLeBancDeLExpedition({}, { gardes: false, changer: (documents) => ({ ...documents, 'factions.json': [...(documents['factions.json'] as readonly unknown[]), TIERCE],
  'trappings.json': (documents['trappings.json'] as readonly { id: string }[]).map((x) => (x.id === OBJETS.or ? { ...x, passive: [{ op: 'decalageDuDe', table: 'meteo', mod: 1 }] } : x)) }) });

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
/** Le refus que le siège de l'hôte reçoit du verbe `type`, dit à l'écran ; `null` : le verbe ne refuse rien. */
function geste(o: PartieAuGroupe, type: string, args: unknown[] = []): RaisonDuRefus | null {
  const { refus } = etat(o);
  avecSesReprises(o, auSiege(o, type, args));
  return etat(o).refus === refus ? null : etat(o).refus!.raison;
}
const ordonner = (o: PartieAuGroupe, id: string, ordre: OrdreDeCampagne) => expect(geste(o, 'ordonner', [id, ordre]), JSON.stringify(ordre)).toBeNull();

/** Rend l'issue `issue` de la première rencontre du tour, ou celles `issues` de ses camps, ses compagnies telles que `changer` les rend, la séquence
 *  ouverte drainée. */
function rendreLIssue(o: PartieAuGroupe, issue: 'victoire' | 'defaite' | 'impasse', changer: (c: Compagnie) => Compagnie = (c) => c, issues?: IssuesDuTour): void {
  const rapport = rapportDeLaRencontre(etat(o), issue);
  expect(avecSesReprises(o, o.partie.rendreLaRencontre({ ...rapport, ...(issues ? { issues } : {}), journal: [], compagnies: rapport.compagnies.map(changer) }))).toMatchObject({ issue: 'appliquee' });
  draineLeTour(o);
}

/** Rend la première rencontre du tour à la victoire de la compagnie `id`. */
function gagner(o: PartieAuGroupe, id: string): void {
  const [r] = affaires(o);
  if (!r || 'visite' in r) throw new Error('une rencontre attend');
  rendreLIssue(o, 'victoire', undefined, r.camps.map((camp) => (camp.includes(id) ? 'victoire' : 'defaite')));
}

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
        expect([ids.g, ids.l].flatMap((id) => effectifDeLaCompagnie(etat(o), id)).flatMap((h) => h.items ?? []).filter((i) => i.trappingId === OBJETS.or).map((i) => i.equipped), 'la trouvaille qui sert à son porteur, en usage').toEqual([true, true]);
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

  it('une fouille à trouvaille vaut ses PX à la bande qui la fait (MyEdO/game#5215)', () => {
    for (const [trouvaille, attendu] of [[undefined, 0], [{ bareme: 'seance/bonne' }, 100]] as const) {
      const { o, g, l } = face({ ...APRES_BATAILLE, fouille: { vainqueur: 10, ...(trouvaille && { trouvaille }) } });
      avec(o, () => {
        const px = () => [g, l].map((id) => effectifDeLaCompagnie(etat(o), id)[0].xp ?? 0), avant = px();
        rendreLIssue(o, 'impasse');
        expect([or(o, g), or(o, l)], 'prémisse : chacune trouve').toEqual([1, 1]);
        expect(px().map((x, i) => x - avant[i])).toEqual([attendu, attendu]);
      });
    }
  }, 120_000);

  /** Les rangées de site dites au journal de la partie `o`, dans leur ordre. */
  const tirees = (o: PartieAuGroupe) => etat(o).journal.flatMap((e) => (e.sorte === 'tour' && e.fait.genre === 'fouille' ? [e.fait.rangee.id] : []));

  it('la fouille repart de zéro : la visite passée effacée, une rangée tirée neuve à chaque camp', () => {
    const { o, g } = face(undefined, {});
    avec(rouverte(o, conquete(), (data) => ({ ...data, sitesVisites: { [RUINES]: { rangee: RANGEES.profanee, surPiste: false, closes: [FOUILLES.sansTest] } } })), (relue) => {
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
    const graine = garanti([1, 2, 3, 4, 5, 6, 7, 8].find((n) => (['g', 'l'] as const).every((issue) => ![...rangees(issue, 0, n), rangees(issue, 100, n)[1]].includes(RANGEES.vivante))), 'dernière rangée', 'graine où nul ne la tire sans modificateur');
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

  it('à trois camps, la bataille ouvre une fouille à chacun, une seule, quel que soit le vainqueur', () => {
    for (const rang of [1, 2]) {
      const o = lancer(carteAuSite(PROFANEE), garnison());
      avec(o, () => {
        const g = poserSous(o, 'Guilde', ['g1'], RUINES, GUILDE, 'explorateurs');
        const l = poserSous(o, 'Ligue', ['l1'], RUINES, LIGUE, 'explorateurs');
        const x = poserSous(o, 'Tierce', ['x1'], RUINES, BELLIGERANTE, 'explorateurs');
        resoudreLeTour(o);
        expect(affaires(o).map((r) => 'camps' in r && r.camps), 'prémisse : une rencontre à trois camps').toEqual([[[g], [l], [x]]]);
        gagner(o, [g, l, x][rang]);
        expect([affaires(o), ...[g, l, x].map((id) => or(o, id))]).toEqual([[], 1, 1, 1]);
      });
    }
  }, 120_000);

  it('la compagnie où sert un détaché du siège, victorieuse ou vaincue, fouille d’office elle aussi, puis le tour se clôt sans révéler de nouveau l’impasse du comptoir', () => {
    for (const vainqueur of ['c', 'ligue'] as const) {
      const o = lancer(carteAuSite(PROFANEE), jeuAccompagne(APRES_BATAILLE));
      avec(o, () => {
        const c = defricheurs(o);
        deplacer(o, c, RUINES);
        const ligue = poserSous(o, 'Ligue aux ruines', ['l2'], RUINES, LIGUE, 'explorateurs');
        poserSous(o, 'Guilde au comptoir', ['g1'], COMPTOIR, GUILDE, undefined);
        poserSous(o, 'Ligue au comptoir', ['l1'], COMPTOIR, LIGUE, 'explorateurs');
        resoudreLeTour(o);
        const { numero } = etat(o).tourDeCampagne!;
        for (let i = 0; i < 2; i++) {
          const [r] = affaires(o);
          if ('camps' in r && r.camps.flat().includes(c)) gagner(o, vainqueur === 'c' ? c : ligue);
          else rendreLIssue(o, 'impasse');
        }
        expect([affaires(o), etat(o).tourDeCampagne!.numero, leFait(o, 'rencontre').length, etat(o).sitesVisites, or(o, c), or(o, ligue)]).toEqual([[], numero + 1, 2, {}, 1, 1]);
      });
    }
  }, 120_000);

  it('la compagnie du groupe que l’IA mène fouille comme une autre', () => {
    const o = lancer(carteAuSite(PROFANEE), garnison());
    const g = leGroupe(o, RUINES);
    poserSous(o, 'Ligue', ['l1'], RUINES, LIGUE, 'explorateurs');
    avec(rouverte(o, garnison(), (data) => ({ ...data, compagnies: data.compagnies.map((c) => (c.id === g ? { ...c, pilotage: { profil: 'explorateurs', dernierTour: data.gameTime } } : c)) }) as typeof data), (relue) => {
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
  const face = (reglage: ReglageDuTour = APRES_BATAILLE) => {
    const o = lancer(carteAuSite(PROFANEE), jeuDeLExpedition(reglage));
    const g = leGroupe(o, RUINES);
    const l = poserSous(o, 'Ligue', ['l1'], RUINES, LIGUE, 'explorateurs');
    return { o, g, l };
  };

  it('l’entrée au site ne s’offre pas et le verbe la refuse, bataille livrée ou non ; sans le réglage, elle est ouverte', () => {
    const { o, g } = face();
    avec(o, () => {
      const fermee = () => {
        expect(siteDuLieuEnVue(etat(o))).toBeNull();
        expect([geste(o, 'entrerAuSite'), etat(o).site]).toEqual([{ motif: 'siteSansBataille' }, null]);
      };
      fermee();
      tourTenu(o, g);
      gagner(o, g);
      fermee();
    });
    const libre = face(REGLAGE);
    avec(libre.o, () => {
      expect(siteDuLieuEnVue(etat(libre.o))).toMatchObject({ geste: { verbe: 'entrerAuSite' }, refus: null });
      etat(libre.o).entrerAuSite();
      expect(etat(libre.o).site?.lieu).toBe(RUINES);
    });
  }, 120_000);

  it('victorieuse, elle fouille d’office au modificateur du réglage, la première, et le tour se clôt ; vaincue ou à l’impasse, elle fouille aussi ; une seconde bataille rouvre le site', () => {
    const fouillees = (o: PartieAuGroupe) => leFait(o, 'fouille').flatMap(({ fait }) => (fait.genre === 'fouille' ? [[fait.compagnie.id, fait.rangee.id]] : []));
    const { o, g, l } = face();
    avec(o, () => {
      const { numero } = etat(o).tourDeCampagne!;
      tourTenu(o, g);
      gagner(o, g);
      expect([fouillees(o), or(o, g), affaires(o), etat(o).site, etat(o).sitesVisites, etat(o).tourDeCampagne!.numero])
        .toEqual([[[g, RANGEES.profanee], [l, RANGEES.profanee]], 1, [], null, {}, numero + 1]);
      deplacer(o, l, RUINES);
      tourTenu(o, g);
      gagner(o, l);
      for (const id of [g, l]) deplacer(o, id, RUINES);
      tourTenu(o, g);
      rendreLIssue(o, 'impasse');
      expect([fouillees(o).filter(([id]) => id === g).length, or(o, g)]).toEqual([3, 3]);
    });

    const inconnu = lancer(carteAuSite(), jeuDeLExpedition({ ...APRES_BATAILLE, fouille: { vainqueur: 100 } }));
    avec(inconnu, () => {
      const groupe = leGroupe(inconnu, RUINES);
      poserSous(inconnu, 'Ligue', ['l1'], RUINES, LIGUE, 'explorateurs');
      tourTenu(inconnu, groupe);
      gagner(inconnu, groupe);
      expect([fouillees(inconnu)[0], etat(inconnu).pendingCascade], 'son Test tombe sans fenêtre').toEqual([[groupe, RANGEES.vivante], null]);
    });
  }, 120_000);

  it('sans membre debout à l’issue, elle ne fouille pas, ni l’IA', () => {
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
        expect([or(o, perdant), or(o, qui === 'groupe' ? l : g)], qui).toEqual([0, 1]);
      });
    }
  }, 120_000);

  it('elle ne fouille ni après la bataille d’une autre, ni derrière une alliée de son camp qui fouille, et fouille au lieu qu’elle gagne en marchant', () => {
    const autre = lancer(carteAuSite(PROFANEE), jeuDeLExpedition(APRES_BATAILLE));
    avec(autre, () => {
      const g = leGroupe(autre, COMPTOIR);
      const a = poserSous(autre, 'Alliée', ['a1'], RUINES, GUILDE, 'explorateurs');
      poserSous(autre, 'Ligue', ['l1'], RUINES, LIGUE, 'explorateurs');
      tourTenu(autre, g);
      gagner(autre, a);
      expect([or(autre, g), or(autre, a)]).toEqual([0, 1]);
    });

    const { o: partage, g: groupe } = face();
    avec(partage, () => {
      poserSous(partage, 'Alliée', ['a1'], RUINES, GUILDE, 'explorateurs');
      tourTenu(partage, groupe);
      const [r] = affaires(partage);
      const camp = 'camps' in r ? r.camps.find((c) => c.includes(groupe))! : [];
      expect(camp, 'prémisse : deux compagnies au camp').toHaveLength(2);
      gagner(partage, groupe);
      expect(camp.map((id) => or(partage, id)), 'un seul fouilleur au camp').toEqual([1, 0]);
    });

    const o = lancer(carteAuSite(PROFANEE), jeuDeLExpedition(APRES_BATAILLE));
    avec(o, () => {
      const g = leGroupe(o, COMPTOIR);
      poserSous(o, 'Ligue', ['l1'], RUINES, LIGUE, 'explorateurs');
      etat(o).ouvrirLeLieu();
      ordonner(o, g, { verbe: 'deplacer', route: ROUTE, vers: { lieu: RUINES }, mode: 'pied' });
      resoudreLeTour(o);
      gagner(o, g);
      expect(or(o, g)).toBe(1);
    });
  }, 120_000);
});
