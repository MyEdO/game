/**
 * L'EXPÉDITION D'UNE COMPAGNIE DE L'IA (MyEdO/game#7014) : au but `explorer`, une compagnie pilotée part vers un lieu à
 * site (fait `expedition-partie`, origine son ordre), le visite par la machinerie du site du groupe (`visiterLeSite` :
 * découverte, défense, fouille), son butin chez un membre, chaque prise portant son grief (MyEdO/game#6501), sans rien
 * écrire au groupe (griefs, horloge, site ouvert), puis rentre à un lieu de sa faction (fait
 * `expedition-rentree`), ou se perd à sa dissolution (fait `expedition-perdue`). La durée d'une Étape est la règle maison
 * `voyage-etapes-duree`, lue par le devis commun (`devisDeTrajet`). Lustria 83 l.9-11 ; Lustria 84 l.9-51 ;
 * Lustria 85 l.27 ; EDOC 048 l.9.
 *
 * Carte et scènes CONSTRUITES, banc de l'expédition (`bancDeLExpedition.testkit.ts`) : la rangée profanée sans défense, dont la
 * fouille sans Test dure un jour et donne trois objets à conséquence, que des poursuites suivent.
 */
import { describe, expect, it } from 'vitest';
import { rouvrirLaSauvegarde, type JeuOuvert, type PartieAuGroupe } from '../hote/partie';
import { GUILDE, LIGUE } from '../engine/factionsDeTest.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { joursParSemaine, MINUTES_PER_DAY } from '../engine/clock';
import { tenantDe } from '../engine/factions';
import { createHero } from '../engine/character';
import { poserLesDes } from '../engine/desDesTests.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import type { FaitDuTour } from '../engine/journal';
import { lireSave, snapshotSave } from './persistance/save';
import { compagnieParId, effectifDeLaCompagnie } from './compagnies';
import { ordreDeLIA } from './tourDeCampagne/forces';
import { premierTour } from './tourDeCampagne/reglage';
import { placesOffertes } from './creation/engagement';
import { engage } from './creation/engagement.testkit';
import { visiterLeSite } from './sites';
import { griefsDuMonde } from './griefs';
import { ouvrirLeBanc } from './banc.testkit';
import { lesDesA } from './battleRng.testkit';
import { COMPTOIR, FOUILLES, OBJETS, RANGEES, RUINES, TABLE_DES_RUINES, carteAuSite } from './sites.testkit';
import { jeuAccompagne, jeuDeLExpedition, lancer, leFait, objets, poserLeBancDeLExpedition, resoudreLeTour, rouverte } from '../bancDeLExpedition.testkit';
import { REGLAGE, jeu, jouerLesOps, poserSous } from './tourDeCampagne.testkit';
import { resoudreAuSiege } from '../tourAuSiege.testkit';
import type { WorldMap } from './worldMap';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { Ambition } from '../data/schemas/defs-scenes/narratif';

poserLeBancDeLExpedition();

/** Les faits du tour archivés, à leur rang (`EtatDeJeu.faitsDuTour`). */
const archive = (o: PartieAuGroupe) => o.partie.etat().faitsDuTour;
/** La chaîne des genres de la cause du fait de rang `rang`, en remontant ses origines. */
function chaine(o: PartieAuGroupe, rang: number): FaitDuTour['genre'][] {
  const fait = archive(o).find((f) => f.rang === rang)!.fait;
  return [fait.genre, ...('origine' in fait ? chaine(o, fait.origine) : [])];
}

describe('une compagnie de l’IA en expédition (MyEdO/game#7014)', () => {
  it('part au but `explorer`, visite le site par sa machinerie sans rien écrire au groupe, ne le prend pas, rentre à son comptoir ; le groupe trouve ensuite les mêmes fouilles closes', () => {
    const o = lancer(carteAuSite({ rangee: RANGEES.profanee }), jeuDeLExpedition());
    try {
      const c = poserSous(o, 'Défricheurs', ['d1'], COMPTOIR, GUILDE, 'explorateurs');
      const debut = o.partie.etat().tourDeCampagne!.debut;
      resoudreLeTour(o);
      const [ordre] = leFait(o, 'ordre');
      expect(ordre.fait, 'l’ordre porte le but').toMatchObject({ but: 'explorer', cible: { id: RUINES } });
      const [partie] = leFait(o, 'expedition-partie');
      expect(partie?.fait, 'la partie, à l’origine de son ordre').toMatchObject({ compagnie: { id: c }, site: { id: RUINES }, origine: ordre.rang });
      let s = o.partie.etat();
      const explorateurs = compagnieParId(s, c)!;
      expect(explorateurs.pilotage?.expedition, 'l’expédition posée, visitée').toEqual({ site: RUINES, fait: partie.rang, visitee: true });
      expect(explorateurs.position?.lieu).toBe(RUINES);
      expect(objets(effectifDeLaCompagnie(s, c)[0]), 'le butin chez le membre').toEqual(expect.arrayContaining([OBJETS.or, OBJETS.stele, OBJETS.plaque]));
      expect(griefsDuMonde(s).map((g) => [g.compagnie, g.objet.trappingId, g.grief.poursuite, g.grief.site]), 'chaque prise porte son grief, chez la compagnie')
        .toEqual([[c, OBJETS.or, FOUILLES.poursuite, RUINES], [c, OBJETS.stele, FOUILLES.assaut, RUINES], [c, OBJETS.plaque, FOUILLES.expedition, RUINES]]);
      expect(s.gameTime, 'ni l’horloge du monde : le tour finit à sa durée').toBe(debut + REGLAGE.duree);
      expect(s.site, 'ni le site ouvert du groupe').toBeNull();
      expect(s.sitesVisites[RUINES], 'la rangée gardée au lieu').toEqual({ rangee: RANGEES.profanee, surPiste: false, closes: [FOUILLES.sansTest] });
      expect(tenantDe(s, { lieu: RUINES }), 'le site n’est pas pris sans combat').toBeNull();

      resoudreLeTour(o);
      s = o.partie.etat();
      const [rentree] = leFait(o, 'expedition-rentree');
      expect(rentree?.fait, 'la rentrée au comptoir, à l’origine de la partie').toMatchObject({ compagnie: { id: c }, site: { id: RUINES }, lieu: { id: COMPTOIR }, origine: partie.rang });
      expect(chaine(o, rentree.rang), 'chaque fait remonte à l’ordre').toEqual(['expedition-rentree', 'expedition-partie', 'ordre']);
      expect(compagnieParId(s, c)?.pilotage?.expedition, 'l’expédition retirée').toBeUndefined();
      expect(compagnieParId(s, c)?.position?.lieu).toBe(COMPTOIR);
      expect(ordreDeLIA(s, c), 'le site épuisé n’est plus à explorer').toEqual({ ordre: { verbe: 'tenir' } });

      jouerLesOps(o, { op: 'deplacerCompagnie', compagnie: { id: s.compagnieDuGroupe }, vers: { lieu: { id: RUINES } } } as GameOp);
      o.partie.etat().entrerAuSite();
      expect([o.partie.etat().site, o.partie.etat().sitesVisites[RUINES]], 'le groupe trouve la même rangée, ses fouilles closes').toEqual([{ lieu: RUINES }, s.sitesVisites[RUINES]]);
    } finally {
      o.partie.fermer();
    }
  }, 60_000);

  it('posée sur son site au but `explorer`, elle part et le visite au tour de son ordre `tenir`, sans repartir ni revisiter, puis rentre à son comptoir (MyEdO/game#7126)', () => {
    const o = lancer(carteAuSite({ rangee: RANGEES.profanee }), jeuDeLExpedition());
    try {
      const c = poserSous(o, 'Défricheurs', ['d1'], RUINES, GUILDE, 'explorateurs');
      expect(ordreDeLIA(o.partie.etat(), c), 'prémisse : elle tient sur son site').toEqual({ ordre: { verbe: 'tenir' }, motif: { but: 'explorer', cible: { lieu: RUINES } } });
      resoudreLeTour(o);
      const [ordre] = leFait(o, 'ordre');
      const [partie] = leFait(o, 'expedition-partie');
      expect(partie?.fait, 'la partie, à l’origine de son ordre').toMatchObject({ compagnie: { id: c }, site: { id: RUINES }, origine: ordre.rang });
      const s = o.partie.etat();
      expect(compagnieParId(s, c)?.pilotage?.expedition, 'l’expédition posée, visitée').toEqual({ site: RUINES, fait: partie.rang, visitee: true });
      expect(s.sitesVisites[RUINES], 'la rangée gardée au lieu').toEqual({ rangee: RANGEES.profanee, surPiste: false, closes: [FOUILLES.sansTest] });
      expect(objets(effectifDeLaCompagnie(s, c)[0]), 'le butin chez le membre').toEqual(expect.arrayContaining([OBJETS.or, OBJETS.stele, OBJETS.plaque]));

      resoudreLeTour(o);
      expect(leFait(o, 'expedition-partie').map(({ rang }) => rang), 'ni repartie').toEqual([partie.rang]);
      const [rentree] = leFait(o, 'expedition-rentree');
      expect(rentree?.fait, 'la rentrée au comptoir, à l’origine de la partie').toMatchObject({ compagnie: { id: c }, site: { id: RUINES }, lieu: { id: COMPTOIR }, origine: partie.rang });
      expect(chaine(o, rentree.rang)).toEqual(['expedition-rentree', 'expedition-partie', 'ordre']);
    } finally {
      o.partie.fermer();
    }
  }, 60_000);

  it('sur son site, son expédition déjà en cours et non visitée : elle tient sans repartir ni visiter (MyEdO/game#7126)', () => {
    let o = lancer(carteAuSite({ rangee: RANGEES.profanee }), jeuDeLExpedition());
    const c = poserSous(o, 'Défricheurs', ['d1'], RUINES, GUILDE, 'explorateurs');
    resoudreLeTour(o);
    const [partie] = leFait(o, 'expedition-partie');
    o = rouverte(o, jeuDeLExpedition(), (data) => ({
      ...data,
      sitesVisites: {},
      compagnies: data.compagnies!.map((x) => (x.id === c ? { ...x, pilotage: { ...x.pilotage!, expedition: { site: RUINES, fait: partie.rang } } } : x)),
    }));
    try {
      expect(ordreDeLIA(o.partie.etat(), c), 'prémisse : elle tient sur son site').toEqual({ ordre: { verbe: 'tenir' }, motif: { but: 'explorer', cible: { lieu: RUINES } } });
      resoudreLeTour(o);
      expect([leFait(o, 'expedition-partie').map(({ rang }) => rang), compagnieParId(o.partie.etat(), c)?.pilotage?.expedition, o.partie.etat().sitesVisites[RUINES]])
        .toEqual([[partie.rang], { site: RUINES, fait: partie.rang }, undefined]);
    } finally {
      o.partie.fermer();
    }
  }, 60_000);

  it('un site de rangée inconnue : la compagnie la tire au dé de la table, le groupe trouve ensuite la même', () => {
    const o = lancer(carteAuSite({}), jeuDeLExpedition());
    try {
      poserSous(o, 'Défricheurs', ['d1'], COMPTOIR, GUILDE, 'explorateurs');
      resoudreLeTour(o);
      const tiree = o.partie.etat().sitesVisites[RUINES];
      expect(Object.values(RANGEES), 'la rangée tirée, gardée au lieu').toContain(tiree?.rangee);
      jouerLesOps(o, { op: 'deplacerCompagnie', compagnie: { id: o.partie.etat().compagnieDuGroupe }, vers: { lieu: { id: RUINES } } } as GameOp);
      o.partie.etat().entrerAuSite();
      expect([o.partie.etat().site, o.partie.etat().sitesVisites[RUINES]]).toEqual([{ lieu: RUINES }, tiree]);
    } finally {
      o.partie.fermer();
    }
  }, 60_000);

  it('deux compagnies au même site inconnu à la même minute : une seule rangée tirée, la seconde visite la suit, ses fouilles closes restées closes (MyEdO/game#7201)', () => {
    const o = lancer(carteAuSite({}), jeuDeLExpedition(), {}, { graine: 7 });
    try {
      const c1 = poserSous(o, 'Défricheurs', ['d1'], COMPTOIR, GUILDE, 'explorateurs');
      const c2 = poserSous(o, 'Arpenteurs', ['d2'], COMPTOIR, GUILDE, 'explorateurs');
      resoudreLeTour(o);
      const s = o.partie.etat();
      const rangees: readonly string[] = Object.values(RANGEES);
      const fouillees = s.journal.flatMap((e) => (e.sorte === 'tour' && e.fait.genre === 'fouille' && rangees.includes(e.fait.rangee.id) ? [e.fait.rangee.id] : []));
      expect(fouillees, 'une rangée tirée au site, à la graine de la partie, que la seconde visite suit').toEqual([RANGEES.profanee, RANGEES.profanee]);
      expect([c1, c2].map((c) => compagnieParId(s, c)?.pilotage?.expedition?.visitee), 'les deux expéditions visitées').toEqual([true, true]);
      expect(s.sitesVisites[RUINES], 'la rangée tirée, la fouille close par la première visite restée close').toEqual({ rangee: RANGEES.profanee, surPiste: false, closes: [FOUILLES.sansTest] });
      const trouvailles: readonly (string | undefined)[] = Object.values(OBJETS);
      expect([c1, c2].map((c) => objets(effectifDeLaCompagnie(s, c)[0]).filter((o) => trouvailles.includes(o))), 'le butin chez la première ; la seconde trouve la fouille close')
        .toEqual([[OBJETS.or, OBJETS.stele, OBJETS.plaque], []]);
    } finally {
      o.partie.fermer();
    }
  }, 60_000);

  it('deux compagnies de l’IA posées sur le même site inconnu au but `explorer`, au même tour, le dé de la table à 10 : une seule rangée tirée d’office, la seconde visite la suit, ses fouilles closes restées closes (MyEdO/game#7138 ; MyEdO/game#7201)', () => {
    const o = lancer(carteAuSite({}), jeuDeLExpedition());
    try {
      const c1 = poserSous(o, 'Défricheurs', ['d1'], RUINES, GUILDE, 'explorateurs');
      const c2 = poserSous(o, 'Arpenteurs', ['d2'], RUINES, GUILDE, 'explorateurs');
      lesDesA(1, 10, () => resoudreAuSiege(o));
      const s = o.partie.etat();
      const rangees: readonly string[] = Object.values(RANGEES);
      const trouvailles: readonly (string | undefined)[] = Object.values(OBJETS);
      expect({
        fouillees: s.journal.flatMap((e) => (e.sorte === 'tour' && e.fait.genre === 'fouille' && rangees.includes(e.fait.rangee.id) ? [e.fait.rangee.id] : [])),
        site: s.sitesVisites[RUINES],
        visitees: [c1, c2].map((c) => compagnieParId(s, c)?.pilotage?.expedition?.visitee),
        butin: [c1, c2].map((c) => objets(effectifDeLaCompagnie(s, c)[0]).filter((x) => trouvailles.includes(x))),
        file: s.tourDeCampagne!.rencontres,
        montree: s.pendingCascade,
      }, 'une rangée tirée d’office, que la seconde visite suit, la fouille close par la première restée close, le butin chez elle seule, la file vidée, rien montré').toEqual({
        fouillees: [RANGEES.profanee, RANGEES.profanee],
        site: { rangee: RANGEES.profanee, surPiste: false, closes: [FOUILLES.sansTest] },
        visitees: [true, true],
        butin: [[OBJETS.or, OBJETS.stele, OBJETS.plaque], []],
        file: [],
        montree: null,
      });
    } finally {
      o.partie.fermer();
    }
  }, 60_000);

  it('trois compagnies de l’IA posées sur deux sites inconnus, au même tour, le dé de la table à 10 : une rangée tirée d’office par site, la seconde visite d’un site sur la rangée de la première, le butin jamais en double (MyEdO/game#7138 ; MyEdO/game#7201)', () => {
    const base = carteAuSite({});
    const autre = lieuDeTest('expedition-tertre');
    const o = lancer({ ...base, places: [...base.places, { id: autre, label: 'Tertre', pos: { x: 10, y: 10 }, scene: { id: `scene-${autre}` }, site: { table: { id: TABLE_DES_RUINES } } }] }, jeuDeLExpedition());
    try {
      const x = poserSous(o, 'Défricheurs', ['d1'], RUINES, GUILDE, 'explorateurs');
      const y = poserSous(o, 'Arpenteurs', ['d2'], autre, GUILDE, 'explorateurs');
      const z = poserSous(o, 'Fouisseurs', ['d3'], autre, GUILDE, 'explorateurs');
      lesDesA(1, 10, () => resoudreAuSiege(o));
      const s = o.partie.etat();
      const rangees: readonly string[] = Object.values(RANGEES);
      const trouvailles: readonly (string | undefined)[] = Object.values(OBJETS);
      expect({
        fouillees: s.journal.flatMap((e) => (e.sorte === 'tour' && e.fait.genre === 'fouille' && rangees.includes(e.fait.rangee.id) ? [e.fait.rangee.id] : [])),
        sites: [s.sitesVisites[RUINES], s.sitesVisites[autre]],
        visitees: [x, y, z].map((c) => compagnieParId(s, c)?.pilotage?.expedition?.visitee),
        butin: [x, y, z].map((c) => objets(effectifDeLaCompagnie(s, c)[0]).filter((v) => trouvailles.includes(v))),
        file: s.tourDeCampagne!.rencontres,
        montree: s.pendingCascade,
      }, 'une rangée par site tirée d’office, que chaque visite suit, chaque fouille close une fois, le butin chez la première visite de chaque site, la file vidée, rien montré').toEqual({
        fouillees: [RANGEES.profanee, RANGEES.profanee, RANGEES.profanee],
        sites: [RUINES, autre].map(() => ({ rangee: RANGEES.profanee, surPiste: false, closes: [FOUILLES.sansTest] })),
        visitees: [true, true, true],
        butin: [[OBJETS.or, OBJETS.stele, OBJETS.plaque], [OBJETS.or, OBJETS.stele, OBJETS.plaque], []],
        file: [],
        montree: null,
      });
    } finally {
      o.partie.fermer();
    }
  }, 60_000);

  it('les Étapes de la route se comptent au devis commun : sous `voyage-etapes-duree`, chacune dure ses semaines de marche ; la règle éteinte, la route dure sa distance', () => {
    const marche = (regles: Record<string, unknown>) => {
      const o = lancer(carteAuSite({ rangee: RANGEES.profanee }, 2), jeuDeLExpedition(), { 'voyage-etapes': true, ...regles });
      try {
        const c = poserSous(o, 'Défricheurs', ['d1'], COMPTOIR, GUILDE, 'explorateurs');
        const { debut } = o.partie.etat().tourDeCampagne!;
        resoudreLeTour(o);
        const s = o.partie.etat();
        const [depart] = leFait(o, 'depart');
        const fait = depart.fait as Extract<FaitDuTour, { genre: 'depart' }>;
        return { trajet: s.tourDeCampagne!.trajets[c], duree: fait.arrivee - debut, jours: joursParSemaine(s.catalogue) };
      } finally {
        o.partie.fermer();
      }
    };
    const eteinte = marche({});
    expect(eteinte.trajet, 'la règle éteinte, arrivé dans le tour').toBeUndefined();
    expect(eteinte.duree, 'sa distance à sa vitesse : moins d’un jour').toBeLessThan(MINUTES_PER_DAY);
    const allumee = marche({ 'voyage-etapes-duree': true });
    const { H } = allumee.trajet!;
    expect(allumee.trajet!.heures, 'deux Étapes d’une semaine de marche').toBe(2 * allumee.jours * H);
    expect(allumee.duree).toBe((2 * allumee.jours - 1) * MINUTES_PER_DAY + H * 60);
    const longue = marche({ 'voyage-etapes-duree': true, 'voyage-etapes-duree-semaines': 2 });
    expect(longue.trajet!.heures, 'la durée lue de la règle').toBe(4 * longue.jours * H);
  }, 60_000);

  it('la save en expédition se rouvre à l’identique ; une expédition au site inconnu ou au fait absent de l’archive est refusée', () => {
    const o = lancer(carteAuSite({ rangee: RANGEES.profanee }, 1), jeuDeLExpedition(), { 'voyage-etapes': true, 'voyage-etapes-duree': true });
    try {
      const c = poserSous(o, 'Défricheurs', ['d1'], COMPTOIR, GUILDE, 'explorateurs');
      resoudreLeTour(o);
      const expedition = compagnieParId(o.partie.etat(), c)?.pilotage?.expedition;
      expect(expedition, 'en route vers le site').toEqual({ site: RUINES, fait: leFait(o, 'expedition-partie')[0].rang });
      expect(o.partie.etat().tourDeCampagne!.trajets[c]?.vers.lieu).toBe(RUINES);
      const save = snapshotSave(o.partie.etat(), '2026-12-16T00:00:00.000Z');
      const avec = (changer: object) => JSON.stringify({ ...save, data: { ...save.data, compagnies: save.data.compagnies!.map((x) => (x.id === c ? { ...x, pilotage: { ...x.pilotage!, expedition: { ...expedition!, ...changer } } } : x)) } });
      expect(lireSave(avec({}), null), 'la même expédition').toEqual(JSON.parse(avec({})));
      expect(lireSave(avec({ site: 'lieu-inconnu' }), null), 'site inconnu').toBe('sceneInvalide');
      expect(lireSave(avec({ fait: save.data.lignesAuJournal + 10 }), null), 'fait absent de l’archive').toBe('sceneInvalide');
      const lue = lireSave(JSON.stringify(save), null);
      if (typeof lue === 'string') throw new Error(`save refusée : ${lue}`);
      const rouverte = rouvrirLaSauvegarde(lue, jeuDeLExpedition(), () => {});
      try {
        expect(compagnieParId(rouverte.partie.etat(), c)?.pilotage?.expedition).toEqual(expedition);
      } finally {
        rouverte.partie.fermer();
      }
    } finally {
      o.partie.fermer();
    }
  }, 60_000);

  it('son motif quitte le site avant la visite : l’expédition est retirée, sans fait de rentrée ni de perte', () => {
    const GUE = lieuDeTest('expedition-gue');
    const deux = carteAuSite({ rangee: RANGEES.profanee });
    const carteDuGue: WorldMap = {
      ...deux,
      places: [...deux.places.map((p) => (p.id === RUINES ? { ...p, pos: { x: 20, y: 0 } } : p)), { id: GUE, label: 'Gué', pos: { x: 10, y: 0 }, scene: { id: `scene-${GUE}` } }],
      routes: [{ ...deux.routes[0], id: 'route-du-gue', b: { id: GUE } }, { ...deux.routes[0], a: { id: GUE } }],
    };
    let o = lancer(carteDuGue, jeuDeLExpedition());
    const c = poserSous(o, 'Défricheurs', ['d1'], COMPTOIR, GUILDE, 'explorateurs');
    resoudreLeTour(o);
    const [partie] = leFait(o, 'expedition-partie');
    expect([compagnieParId(o.partie.etat(), c)?.position?.lieu, compagnieParId(o.partie.etat(), c)?.pilotage?.expedition], 'prémisse : au gué, en expédition').toEqual([GUE, { site: RUINES, fait: partie.rang }]);
    o = rouverte(o, jeuDeLExpedition(), (data) => ({ ...data, sitesVisites: { ...data.sitesVisites, [RUINES]: { rangee: RANGEES.profanee, surPiste: false, closes: [FOUILLES.sansTest] } } }));
    try {
      resoudreLeTour(o);
      const explorateurs = compagnieParId(o.partie.etat(), c)!;
      expect([explorateurs.pilotage?.motif, explorateurs.pilotage?.expedition], 'le motif quitte le site, l’expédition retirée').toEqual([undefined, undefined]);
      expect([...leFait(o, 'expedition-rentree'), ...leFait(o, 'expedition-perdue')], 'ni rentrée ni perte').toEqual([]);
      expect(leFait(o, 'expedition-partie').map(({ rang }) => rang), 'le départ reste au journal').toEqual([partie.rang]);
    } finally {
      o.partie.fermer();
    }
  }, 60_000);

  it('à quai au but `explorer`, elle offre ses places au héros de la réserve du groupe ; détaché chez elle par la voie de l’intention, il part avec elle (MyEdO/game#7018)', () => {
    const o = lancer(carteAuSite({ rangee: RANGEES.profanee }), jeuAccompagne());
    try {
      const c = poserSous(o, 'Défricheurs', ['d1'], COMPTOIR, GUILDE, 'explorateurs');
      o.partie.etat().recruterLeHeros(engage('r1'));
      o.partie.etat().mettreEnReserve('r1');
      expect(ordreDeLIA(o.partie.etat(), c).motif?.but, 'à quai, en partance').toBe('explorer');
      const [place, ...autres] = placesOffertes(o.partie.etat());
      expect([place?.id, place?.engagement.args[1], place?.refus, autres]).toEqual(['r1', c, null, []]);
      expect(o.partie.envoyer(place!.engagement).issue).toBe('appliquee');
      expect(effectifDeLaCompagnie(o.partie.etat(), c).map((h) => [h.id, h.gages?.detacheDe ?? null])).toEqual([['d1', null], ['r1', o.partie.etat().compagnieDuGroupe]]);
      resoudreLeTour(o);
      expect(compagnieParId(o.partie.etat(), c)?.position?.lieu, 'il marche avec elle').toBe(RUINES);
      expect(effectifDeLaCompagnie(o.partie.etat(), c).map((h) => h.id)).toEqual(['d1', 'r1']);
    } finally {
      o.partie.fermer();
    }
  }, 60_000);

  it('morte au site dans une rencontre résumée : `mort`, `dissolution`, puis `expedition-perdue` qui remonte à la partie', () => {
    let o = lancer(carteAuSite({ rangee: RANGEES.profanee }), jeuDeLExpedition({ ...REGLAGE, rencontres: 'resumees' }));
    const c = poserSous(o, 'Défricheurs', ['d1'], COMPTOIR, GUILDE, 'explorateurs');
    const l = poserSous(o, 'Ligue', ['l1', 'l2'], RUINES, LIGUE, undefined);
    o = sansDestin(o, c, jeuDeLExpedition({ ...REGLAGE, rencontres: 'resumees' }));
    try {
      expect(o.partie.envoyer({ type: 'ordonner', args: [l, { verbe: 'tenir' }], siege: o.partie.etat().net.mySeat } as never).issue).toBe('appliquee');
      resoudreLeTour(o);
      const [partie] = leFait(o, 'expedition-partie');
      const [perdue] = leFait(o, 'expedition-perdue');
      expect(leFait(o, 'mort').map(({ fait }) => fait.genre === 'mort' && fait.compagnie.id), 'le défricheur meurt').toEqual([c]);
      expect(leFait(o, 'dissolution').map(({ fait }) => fait.genre === 'dissolution' && fait.compagnie.id)).toEqual([c]);
      expect(perdue?.fait, 'la perte, à l’origine de la partie').toMatchObject({ compagnie: { id: c }, site: { id: RUINES }, origine: partie.rang });
      expect(chaine(o, perdue.rang)).toEqual(['expedition-perdue', 'expedition-partie', 'ordre']);
      expect(compagnieParId(o.partie.etat(), c), 'dissoute, son expédition avec elle').toBeUndefined();
    } finally {
      o.partie.fermer();
    }
  }, 60_000);
});

/** La partie `o` rouverte, les membres de la compagnie `c` sans Destin ni Résilience ; `o` fermée. */
const sansDestin = (o: PartieAuGroupe, c: string, jeuOuvert: JeuOuvert): PartieAuGroupe => rouverte(o, jeuOuvert, (data) => ({
  ...data, compagnies: data.compagnies!.map((x) => (x.id === c ? { ...x, reserve: x.reserve.map((m) => ({ ...m, heros: { ...m.heros, fate: 0, resilience: 0 } })) } : x)),
}));

describe('la visite d’une compagnie, sur le banc du noyau (MyEdO/game#7014)', () => {
  it('la fouille d’un membre de compagnie de l’IA pose ses griefs chez lui, jamais chez le groupe', () => {
    const membre = { ...createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'r1', seed: 5 }), id: 'r1' };
    const b = ouvrirLeBanc({
      etat: {
        flags: {},
        tourDeCampagne: premierTour(0, 1),
        worldMap: carteAuSite({ rangee: RANGEES.profanee }),
        compagnies: [{ id: 'c-ia', label: 'Défricheurs', reserve: [{ heros: membre, lieu: null }], position: { lieu: RUINES }, pilotage: { profil: 'explorateurs', dernierTour: 0, expedition: { site: RUINES, fait: 0 } } }],
      },
    });
    const avant = b.getState().gameTime;
    visiterLeSite(b.getState, b.setState as never, 'c-ia');
    const s = b.getState();
    const compagnie = compagnieParId(s, 'c-ia')!;
    expect({
      griefsDuGroupe: griefsDuMonde(s).filter((g) => g.compagnie === s.compagnieDuGroupe),
      griefsDeLaCompagnie: griefsDuMonde(s).map((g) => [g.compagnie, g.objet.trappingId]),
      siteDuGroupe: s.site,
      horloge: s.gameTime - avant,
      expedition: compagnie.pilotage?.expedition,
    }).toEqual({
      griefsDuGroupe: [],
      griefsDeLaCompagnie: [['c-ia', OBJETS.or], ['c-ia', OBJETS.stele], ['c-ia', OBJETS.plaque]],
      siteDuGroupe: null,
      horloge: 0,
      expedition: { site: RUINES, fait: 0, visitee: true },
    });
    expect(objets(compagnie.reserve[0].heros), 'le butin chez le membre').toEqual(expect.arrayContaining([OBJETS.or, OBJETS.stele]));
  });

  it('la garde franchie par le groupe reste devant une compagnie de l’IA', () => {
    const heros = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'r1', seed: 5 });
    const membre = { ...heros, id: 'r1', characteristics: { ...heros.characteristics, initiative: 60 } };
    poserLesDes({ perception: 99 });
    const b = ouvrirLeBanc({
      etat: {
        site: { lieu: RUINES, voieLibre: true, vague: 1 },
        sitesVisites: { [RUINES]: { rangee: RANGEES.ensevelie, surPiste: false, closes: [] } },
        tourDeCampagne: premierTour(0, 1),
        worldMap: carteAuSite({ rangee: RANGEES.ensevelie }),
        compagnies: [{ id: 'c-ia', label: 'Défricheurs', reserve: [{ heros: membre, lieu: null }], position: { lieu: RUINES }, pilotage: { profil: 'explorateurs', dernierTour: 0, expedition: { site: RUINES, fait: 0 } } }],
      },
    });
    visiterLeSite(b.getState, b.setState as never, 'c-ia');
    const s = b.getState();
    const jets = s.journal.filter((e) => e.sorte === 'jet' && 'difficulte' in e.camp.sujet);
    expect(jets.length, 'elle se présente à la défense').toBeGreaterThan(0);
    expect(jets[0], 'la défense, manquée').toMatchObject({ reussi: false, camp: { sujet: { difficulte: 'complexe' } } });
    expect(s.compagnies[0].reserve[0].heros.conditions, 'la défense manquée épuise le membre').toContainEqual(expect.objectContaining({ id: 'extenue' }));
  });
});

/** La carte au site profané, les Défricheurs de départ de la guilde au comptoir sous le profil `profil`, à l'Ambition
 *  `ambitionId`. MyEdO/game#7020 */
const carteDesDefricheurs = (profil: string, ambitionId: string): WorldMap => {
  const base = carteAuSite({ rangee: RANGEES.profanee });
  return { ...base, places: base.places.map((p) => (p.id === COMPTOIR ? { ...p, compagnies: [{ label: 'Défricheurs', profil, faction: { id: GUILDE as never }, ambitionId }] } : p)) };
};
/** L'Ambition de groupe `id`, à court terme, à ses étapes `etapes`. */
const deGroupe = (id: string, etapes: Ambition['etapes']): Ambition => ({ id, titre: `Ambition ${id}`, desc: `Ambition ${id}.`, sorte: { id: 'ambition-de-groupe-courte' }, etapes });
/** L'étape « une carte en main » : la plaque des fouilles chez un membre, le but `explorer`. */
const CARTE_EN_MAIN: Ambition['etapes'][number] = { id: 'carte-en-main', desc: 'Tenir la carte.', when: { kind: 'hasItem', objet: { id: OBJETS.plaque } }, conduite: { but: 'explorer' } };
/** Le jeu du tour, ses conquérants et ses explorateurs. */
const jeuDeLAmbition = (): JeuOuvert => {
  const j = jeuDeLExpedition();
  return { ...j, profilsDeCompagnie: { ...jeu(REGLAGE).profilsDeCompagnie, ...j.profilsDeCompagnie } } as JeuOuvert;
};
const lesDefricheurs = (o: PartieAuGroupe): string => o.partie.etat().compagnies.find((c) => c.label === 'Défricheurs')!.id;
const porteesPar = (o: PartieAuGroupe, c: string) => o.partie.etat().objectives.filter((x) => x.porteur && 'compagnie' in x.porteur && x.porteur.compagnie === c).map(({ id }) => id);
const solderPar = (o: PartieAuGroupe, c: string) => o.partie.etat().objectifsSoldes.filter((x) => x.porteur && 'compagnie' in x.porteur && x.porteur.compagnie === c).map(({ id }) => id);

describe('l’étape en cours d’une Ambition de groupe donne son but à la compagnie (MyEdO/game#7020)', () => {
  it('aux poids `{ conquerir: 1 }`, l’étape `explorer` la fait partir au site ; la carte prise, l’étape se solde dans le tour, et sans autre étape elle revient à conquérir', () => {
    const o = lancer(carteDesDefricheurs('conquerants', 'huatl'), jeuDeLAmbition(), {}, { ambitions: [deGroupe('huatl', [CARTE_EN_MAIN])] });
    try {
      const c = lesDefricheurs(o);
      resoudreLeTour(o);
      const [ordre] = leFait(o, 'ordre');
      expect(ordre?.fait, 'l’ordre porte le but de l’étape').toMatchObject({ compagnie: { id: c }, but: 'explorer', cible: { id: RUINES } });
      expect(leFait(o, 'expedition-partie').map(({ fait }) => fait.genre === 'expedition-partie' && fait.compagnie.id)).toEqual([c]);
      expect([porteesPar(o, c), solderPar(o, c)], 'l’étape soldée dans le tour de la prise').toEqual([[], ['carte-en-main']]);
      resoudreLeTour(o);
      expect(compagnieParId(o.partie.etat(), c)?.position?.lieu, 'rentrée au comptoir').toBe(COMPTOIR);
      expect(ordreDeLIA(o.partie.etat(), c).motif, 'sans étape, les poids du profil').toEqual({ but: 'conquerir', cible: { lieu: RUINES } });
    } finally {
      o.partie.fermer();
    }
  }, 60_000);

  it('l’étape soldée dans le tour où la compagnie prend l’objet : l’ordre suivant lit l’étape suivante', () => {
    const conquerirLeSite = { id: 'prendre-le-site', desc: 'Prendre le site.', when: { kind: 'flag', expr: 'jamais' }, conduite: { but: 'conquerir', lieu: { id: RUINES } } } as const;
    const o = lancer(carteDesDefricheurs('explorateurs', 'huatl'), jeuDeLAmbition(), {}, { ambitions: [deGroupe('huatl', [CARTE_EN_MAIN, conquerirLeSite])] });
    try {
      const c = lesDefricheurs(o);
      resoudreLeTour(o);
      expect([porteesPar(o, c), solderPar(o, c)], 'la première soldée dans le tour de la prise').toEqual([['prendre-le-site'], ['carte-en-main']]);
      resoudreLeTour(o);
      resoudreLeTour(o);
      expect(leFait(o, 'ordre').filter(({ fait }) => fait.numero === 3).map(({ fait }) => fait), 'le troisième ordre suit la seconde étape').toEqual([
        { genre: 'ordre', numero: 3, compagnie: { id: c, nom: 'Défricheurs' }, vers: { id: RUINES, nom: 'Ruines' }, but: 'conquerir', cible: { id: RUINES, nom: 'Ruines' } },
      ]);
    } finally {
      o.partie.fermer();
    }
  }, 60_000);

  it('deux Ambitions en cours : leurs buts s’unissent, l’une par la compagnie de départ, l’autre par le Flow d’un membre', () => {
    const o = lancer(carteDesDefricheurs('conquerants', 'garde'), jeuDeLAmbition(), {}, {
      ambitions: [
        deGroupe('garde', [{ id: 'tenir-le-comptoir', desc: 'Tenir le comptoir.', when: { kind: 'flag', expr: 'jamais' }, conduite: { but: 'defendre' } }]),
        deGroupe('huatl', [CARTE_EN_MAIN]),
      ],
    });
    try {
      const c = lesDefricheurs(o);
      const [membre] = effectifDeLaCompagnie(o.partie.etat(), c);
      expect(ordreDeLIA(o.partie.etat(), c).motif, 'prémisse : `defendre` sans candidat, les poids du profil').toEqual({ but: 'conquerir', cible: { lieu: RUINES } });
      expect(o.partie.jouerLeFlowDeScene({ flow: { kind: 'effet', effet: { type: 'poserAmbition', ambitionId: 'huatl', heroId: membre!.id } } }).issue).toBe('appliquee');
      expect(porteesPar(o, c)).toEqual(['tenir-le-comptoir', 'carte-en-main']);
      expect(ordreDeLIA(o.partie.etat(), c).motif).toEqual({ but: 'explorer', cible: { lieu: RUINES } });
    } finally {
      o.partie.fermer();
    }
  }, 60_000);
});
