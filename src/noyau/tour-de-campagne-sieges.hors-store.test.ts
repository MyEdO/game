/** Les compagnies tenues par un siège et leurs modes de voyage. MyEdO/game#5221, MyEdO/game#5894 */
import { describe, expect, it } from 'vitest';
import { rouvrirLaSauvegarde, type JeuOuvert, type PartieAuGroupe, type PartieOuverte } from '../hote/partie';
import { rouverteChangee } from '../hote/sauvegardes.testkit';
import { auSiege } from '../hote/geste.testkit';
import { GUILDE, LIGUE } from '../engine/factionsDeTest.testkit';
import { engage } from './creation/engagement.testkit';
import { heros } from './herosDeRencontre.testkit';
import { lireSave, snapshotSave } from './persistance/save';
import { fromBrass, toBrass } from '../engine/money';
import { devisDeTrajet } from './devisDeTrajet';
import { redigerLEntree } from '../hote/journal';
import { garanti } from '../lib/garanti';
import { tableTotale } from '../lib/tableTotale';
import { aiDriven, ownsLocal } from './netOwnership';
import { fermerLeSiege, jetSurfaced, nomDuSiege, seatOwns, siegeDe, siegeDuCombattant } from './sieges';
import { initialNet } from './etat';
import { actorIn } from './monde/combatants';
import { t } from '../i18n';
import type { Combatant } from '../engine/types';
import type { WorldMap } from './worldMap';
import { ordresDuSiege, siegesEnAttente } from './tourDeCampagne/sieges';
import { rencontresDuMonde } from './tourDeCampagne/croisements';
import type { OrdreDeCampagne } from './tourDeCampagne/etat';
import { B, C, D, ENTREES, JEU, JEU_D_UN_JOUR, REGLAGE, ordonnerAuSiege, poser, poserSous, sceneDu } from './tourDeCampagne.testkit';
import { avecSesReprises, draineLeTour, resoudreAuSiege } from '../tourAuSiege.testkit';
import {
  lancerSur,
  rouvertAvec,
  avecLesMouvements,
  sachant,
  membre,
  RIVALE,
  NEUTRE,
  choixDeLIA,
  marche,
  ou,
  ALLIEE,
  carteDuChemin,
  X,
  Y,
  P,
  parXY,
  XY,
  partieDuTour,
  refusAuSiege,
  marcheDe,
  COCHE,
  aSous,
  BATEAU,
  logementDe,
  ARRIERE,
  AMBIGUE,
  aTerre,
  DESTRIER,
  CARROSSE,
  poserLaBibliothequeDuTour,
} from '../tourDeCampagneAuBanc.testkit';

poserLaBibliothequeDuTour();

describe('les compagnies tenues par un siège (MyEdO/game#5221, lot B1)', () => {
  /** La table de trois sièges de l'hôte, le siège 2 au rôle MJ si `gmSeat` est posé, par le verbe de l'hôte. */
  function asseoir(o: PartieAuGroupe, gmSeat: 2 | null): void {
    o.partie.etat().poserLeReseau({ ...initialNet(), mode: 'hote', seatNames: { 0: 'Hôte', 1: 'Anna', 2: 'Bruno' } });
    if (gmSeat !== null) o.partie.etat().affecterLeSiegeMJ(gmSeat);
  }
  /** Le siège `siege` joue le verbe `type` par la porte des intentions d'un siège. */
  const auSiegeN = (o: PartieAuGroupe, siege: number, type: string, args: unknown[] = []) => o.partie.envoyer({ type, args, siege } as never);

  /** La matrice de tenue : camp du membre au combat, compagnie attribuée au siège 1 ou non, `gmSeat` nul ou 2, porteur le
   *  membre ou sa possession. MyEdO/game#6358 */
  const MATRICE = (['groupe', 'ennemis'] as const).flatMap((camp) => [false, true].flatMap((attribuee) =>
    ([null, 2] as const).flatMap((gmSeat) => (['membre', 'possession'] as const).map((porteur) =>
      [`${camp}, ${attribuee ? 'au siège 1' : 'non attribuée'}, gmSeat ${gmSeat ?? 'nul'}, ${porteur}`, camp, attribuee, gmSeat, porteur] as const))));

  it.each(MATRICE)('tenue : %s', (_cas, camp: Combatant['camp'], attribuee, gmSeat, porteur) => {
    const { o, h } = partieDuTour();
    try {
      const rivaux = poser(o, 'Rivaux', 'r1', D, null, false);
      asseoir(o, gmSeat);
      if (attribuee) o.partie.etat().affecterLaCompagnieAuSiege(h, 1);
      const monture = o.partie.etat().ajouterLaPossession({ ownerId: 'h1', nature: 'vehicule', vehicleId: 'vehicule-de-test', location: { kind: 'avec-son-proprietaire' }, items: [] });
      const errants = { compagnie: h, membres: ['h1'] };
      const autres = { compagnie: rivaux, membres: ['r1'] };
      o.partie.entrer({ scene: sceneDu(D), combat: { rencontre: REGLAGE.rencontre, camps: camp === 'groupe' ? { groupe: [errants], adverses: [[autres]] } : { groupe: [autres], adverses: [[errants]] } } });
      const s = o.partie.etat();
      const membre = garanti(actorIn(s, 'h1'), 'h1', 'membre au combat');
      const id = porteur === 'membre' ? 'h1' : monture;
      const attendu = attribuee ? 1 : gmSeat ?? 0;
      expect({ camp: membre.camp, siegeDe: siegeDe(s, id), seatOwns: [0, 1, 2].filter((x) => seatOwns(s, x, id)), ownsLocal: ownsLocal(s, id), jetSurfaced: jetSurfaced(s, membre), aiDriven: aiDriven(s, membre) }).toEqual({
        camp, siegeDe: attendu, seatOwns: [attendu], ownsLocal: attendu === s.net.mySeat,
        jetSurfaced: camp === 'groupe' || attribuee || gmSeat !== null, aiDriven: camp === 'groupe' || attribuee || gmSeat === null,
      });
    } finally {
      o.partie.fermer();
    }
  });

  /** Camp × siège × présence : Anna et une alliée de l'IA contre Bruno et une alliée de l'IA. MyEdO/game#6358 */
  const PRESENCES = ['present', 'absent', 'parti'] as const;
  const DUELS = PRESENCES.flatMap((anna) => PRESENCES.flatMap((bruno) => ([null, 0] as const).map((gmSeat) => [anna, bruno, gmSeat] as const)));

  it.each(DUELS)('deux contre deux, Anna %s, Bruno %s, gmSeat %s : chaque joueur présent mène sa bande, l’IA les autres', (anna, bruno, gmSeat) => {
    const { o } = partieDuTour();
    try {
      const [a, ia, b, ib] = [poser(o, 'Bande d’Anna', 'a1', C, GUILDE, false), poser(o, 'Alliée d’Anna', 'a2', C, GUILDE), poser(o, 'Bande de Bruno', 'b1', C, RIVALE, false), poser(o, 'Alliée de Bruno', 'b2', C, RIVALE)];
      asseoir(o, null);
      o.partie.etat().affecterLaCompagnieAuSiege(a, 1);
      o.partie.etat().affecterLaCompagnieAuSiege(b, 2);
      expect(rencontresDuMonde(o.partie.etat())).toEqual([{ lieu: { lieu: C }, camps: [[a, ia], [b, ib]] }]);
      const engagee = (compagnie: string, membre: string) => ({ compagnie, membres: [membre] });
      o.partie.entrer({ scene: sceneDu(C), combat: { rencontre: REGLAGE.rencontre, camps: { groupe: [engagee(a, 'a1'), engagee(ia, 'a2')], adverses: [[engagee(b, 'b1'), engagee(ib, 'b2')]] } } });
      const { net } = o.partie.etat();
      let table = { ...net, gmSeat: gmSeat ?? undefined, presence: Object.fromEntries([[1, anna], [2, bruno]].filter(([, p]) => p !== 'parti')) } as typeof net;
      for (const [siege, p] of [[1, anna], [2, bruno]] as const) if (p === 'parti') table = fermerLeSiege(table, siege);
      o.partie.etat().poserLeReseau(table);
      const s = o.partie.etat();
      expect(tableTotale(['a1', 'a2', 'b1', 'b2'], (id) => siegeDuCombattant(s, garanti(actorIn(s, id), id, 'combattant')))).toEqual({
        a1: anna === 'present' ? 1 : null, a2: null, b1: bruno === 'present' ? 2 : gmSeat, b2: null,
      });
    } finally {
      o.partie.fermer();
    }
  });

  it('gmSeat posé : une compagnie non attribuée tient le siège du monde, seul le siège 2 l’ordonne, et elle ne bloque pas la résolution', () => {
    const { o, h } = partieDuTour();
    try {
      asseoir(o, 2);
      expect(siegesEnAttente(o.partie.etat())).toEqual([]);
      expect([0, 1].map((siege) => auSiegeN(o, siege, 'ordonner', [h, { verbe: 'tenir' }]).issue)).toEqual(['refusee', 'refusee']);
      expect(o.partie.etat().tourDeCampagne!.ordres[h]).toBeUndefined();
      expect(avecSesReprises(o, auSiegeN(o, 2, 'resoudreLeTour')).issue).toBe('appliquee');
      expect([o.partie.etat().tourDeCampagne!.numero, ou(o, h)], 'le tour clos, les Errants tiennent sans ordre').toEqual([2, D]);
      expect(auSiegeN(o, 2, 'ordonner', [h, { verbe: 'tenir' }]).issue).toBe('appliquee');
      expect(o.partie.etat().tourDeCampagne!.ordres[h]).toEqual({ verbe: 'tenir' });
    } finally {
      o.partie.fermer();
    }
  });

  it('une recrue engagée dans une compagnie du siège 1 est tenue par le siège 1, sans attribution de héros', () => {
    const { o, h } = partieDuTour();
    try {
      asseoir(o, null);
      o.partie.etat().affecterLaCompagnieAuSiege(h, 1);
      o.partie.etat().recruterLeHeros(engage('recrue'), h);
      expect(siegeDe(o.partie.etat(), 'recrue')).toBe(1);
    } finally {
      o.partie.fermer();
    }
  });

  it('le siège 1 ordonne sa compagnie et se voit refuser celle du siège du monde ; le tour attend le siège 1, nommé, jusqu’à son ordre', () => {
    const { o: neuve, h } = partieDuTour();
    let o: PartieAuGroupe = neuve;
    try {
      const anna = poser(o, 'Bande d’Anna', 'a1', C, null, false);
      o = avecLesMouvements(rouvertAvec(o, (m) => (m.id === 'a1' ? { ...m, wounds: { ...m.wounds, current: 1 } } : m)), {}, {}, ['a1'], JEU_D_UN_JOUR);
      asseoir(o, null);
      o.partie.etat().affecterLaCompagnieAuSiege(anna, 1);
      expect(siegesEnAttente(o.partie.etat())).toEqual([1]);
      expect(refusAuSiege(o, 'resoudreLeTour')).toEqual({ motif: 'ordresAttendus', sieges: [nomDuSiege(o.partie.etat().net, 1)] });
      expect([auSiegeN(o, 1, 'ordonner', [h, { verbe: 'tenir' }]).issue, auSiegeN(o, 0, 'ordonner', [anna, { verbe: 'tenir' }]).issue]).toEqual(['refusee', 'refusee']);
      expect(auSiegeN(o, 1, 'ordonner', [anna, marche(1, B)]).issue).toBe('appliquee');
      const [{ compagnie, offre, ordre }] = ordresDuSiege(o.partie.etat(), 1);
      expect([compagnie, ordre, offre.map((x) => (x.verbe === 'deplacer' ? x.vers.lieu : x.verbe))]).toEqual([anna, marche(1, B), ['tenir', 'embusquer', 'embusquer', B, D]]);
      expect(siegesEnAttente(o.partie.etat())).toEqual([]);
      expect(refusAuSiege(o, 'resoudreLeTour')).toBeNull();
      expect(o.partie.etat().pendingCascade, 'la récupération de sa blessée s’ouvre à l’écran (MyEdO/game#6356)').not.toBeNull();
      draineLeTour(o);
      expect(ou(o, anna)).toBe(B);
    } finally {
      o.partie.fermer();
    }
  });

  it('une compagnie du siège 1 hostile à une compagnie de l’IA au même lieu tient le premier camp, même venue après (lot B2, test 5)', () => {
    const { o } = partieDuTour();
    try {
      const ia = poser(o, 'Rivaux', 'r1', C, RIVALE);
      const anna = poser(o, 'Bande d’Anna', 'a1', C, GUILDE, false);
      asseoir(o, null);
      expect(rencontresDuMonde(o.partie.etat()), 'non attribuée, la bande d’Anna est au monde et suit l’ordre des compagnies').toEqual([{ lieu: { lieu: C }, camps: [[ia], [anna]] }]);
      o.partie.etat().affecterLaCompagnieAuSiege(anna, 1);
      expect(rencontresDuMonde(o.partie.etat())).toEqual([{ lieu: { lieu: C }, camps: [[anna], [ia]] }]);
    } finally {
      o.partie.fermer();
    }
  });

  it('une compagnie présente que nul camp n’admet se rallie à la fin du camp dont sa faction tient une compagnie pour alliée ; une neutre reste hors des camps (Lustria 18 l.13 ; MyEdO/game#7129)', () => {
    const { o } = partieDuTour();
    try {
      const alliee = poser(o, 'Alliée', 'a1', C, ALLIEE);
      const ia = poser(o, 'Rivaux', 'r1', C, RIVALE);
      poser(o, 'Neutres', 'n1', C, NEUTRE);
      const ligue = poser(o, 'Ligue', 'l9', C, LIGUE);
      expect(rencontresDuMonde(o.partie.etat())).toEqual([{ lieu: { lieu: C }, camps: [[ia], [ligue, alliee]] }]);
    } finally {
      o.partie.fermer();
    }
  });

  it('le ralliement se lit contre les camps du partage, quel que soit l’ordre des compagnies : l’alliée d’une ralliée et l’alliée des deux camps restent hors (Lustria 18 l.17 ; MyEdO/game#7129)', () => {
    for (const [tierce, ordre] of [[ARRIERE, 'avant'], [ARRIERE, 'apres'], [AMBIGUE, 'avant'], [AMBIGUE, 'apres']] as const) {
      const { o } = partieDuTour();
      try {
        const ia = poser(o, 'Rivaux', 'r1', C, RIVALE);
        const ligue = poser(o, 'Ligue', 'l9', C, LIGUE);
        const [alliee] = ordre === 'apres' ? [poser(o, 'Alliée', 'a1', C, ALLIEE), poser(o, 'Tierce', 't1', C, tierce)] : [poser(o, 'Tierce', 't1', C, tierce), poser(o, 'Alliée', 'a1', C, ALLIEE)].reverse();
        expect(rencontresDuMonde(o.partie.etat()), `${tierce}, posée ${ordre} l’alliée`).toEqual([{ lieu: { lieu: C }, camps: [[ia], [ligue, alliee]] }]);
      } finally {
        o.partie.fermer();
      }
    }
  });

  it('une compagnie tenue par un siège ne se rallie jamais au camp de ses alliés (Lustria 18 l.17 ; MyEdO/game#7129)', () => {
    const { o } = partieDuTour();
    try {
      const ia = poser(o, 'Rivaux', 'r1', C, RIVALE);
      const ligue = poser(o, 'Ligue', 'l9', C, LIGUE);
      const anna = poser(o, 'Bande d’Anna', 'a1', C, ALLIEE, false);
      asseoir(o, null);
      expect(rencontresDuMonde(o.partie.etat()), 'au monde, la bande d’Anna se rallie').toEqual([{ lieu: { lieu: C }, camps: [[ia], [ligue, anna]] }]);
      o.partie.etat().affecterLaCompagnieAuSiege(anna, 1);
      expect(rencontresDuMonde(o.partie.etat())).toEqual([{ lieu: { lieu: C }, camps: [[ia], [ligue]] }]);
    } finally {
      o.partie.fermer();
    }
  });

  it('trois bandes de joueurs hostiles au même lieu se rencontrent, chacune son camp ; la compagnie du groupe tient toujours le premier ; `lancerLeCombat` admet une compagnie de siège au camp adverse (MyEdO/game#6358 ; MyEdO/game#5210)', () => {
    const { o } = partieDuTour();
    try {
      const anna = poser(o, 'Bande d’Anna', 'a1', C, GUILDE, false);
      const bruno = poser(o, 'Bande de Bruno', 'b1', C, RIVALE, false);
      asseoir(o, null);
      o.partie.etat().affecterLaCompagnieAuSiege(anna, 1);
      o.partie.etat().affecterLaCompagnieAuSiege(bruno, 2);
      expect(rencontresDuMonde(o.partie.etat()), 'Anna contre Bruno').toEqual([{ lieu: { lieu: C }, camps: [[anna], [bruno]] }]);
      const carl = poser(o, 'Bande de Carl', 'c1', C, LIGUE, false);
      o.partie.etat().affecterLaCompagnieAuSiege(carl, 3);
      const [seule, ...autres] = rencontresDuMonde(o.partie.etat());
      expect([seule.camps, autres], 'Carl, hostile aux deux, fait un troisième camp').toEqual([[[anna], [bruno], [carl]], []]);
      const combat = { rencontre: REGLAGE.rencontre, camps: { groupe: [{ compagnie: anna, membres: ['a1'] }], adverses: [[{ compagnie: bruno, membres: ['b1'] }]] } };
      o.partie.entrer({ scene: sceneDu(C), combat });
      expect(o.partie.etat().battle!.combatants.map((c) => [c.id, c.camp])).toEqual([['a1', 'groupe'], ['b1', 'ennemis']]);
    } finally {
      o.partie.fermer();
    }
  });

  it('sous la carte ouverte sur l’écran du lieu, l’ordre se donne et le tour ne se résout pas ; sous une autre fenêtre, les deux sont refusés (plan du lot B, G11 ; MyEdO/game#7024)', () => {
    const { o, h } = partieDuTour(ENTREES.graine, [heros('meneur', 40, [])]);
    try {
      o.partie.etat().ouvrirLeLieu();
      o.partie.etat().ouvrirLaCarte();
      expect([o.partie.etat().lieuOuvert, o.partie.etat().worldMapOpen], 'l’écran du lieu sous la carte').toEqual([true, true]);
      expect(refusAuSiege(o, 'resoudreLeTour')).toEqual({ motif: 'mainTenue' });
      auSiege(o, 'ordonner', [h, { verbe: 'tenir' }]);
      expect(o.partie.etat().tourDeCampagne!.ordres[h]).toEqual({ verbe: 'tenir' });
      for (const fenetre of ['carteDuMonde', 'ecranDuLieu']) auSiege(o, 'fenetreFermer', [fenetre]);
      o.partie.jouerLeFlowDeScene({ flow: { kind: 'effet', effet: { type: 'interlude', semaines: 1 } } });
      expect(o.partie.etat().interlude, 'l’interlude ouvert').not.toBeNull();
      expect(refusAuSiege(o, 'ordonner', [h, { verbe: 'tenir' }])).toEqual({ motif: 'mainTenue' });
      expect(refusAuSiege(o, 'resoudreLeTour')).toEqual({ motif: 'mainTenue' });
    } finally {
      o.partie.fermer();
    }
  });
});

/** La chaîne X-Y de `carteDuChemin` (`km` km), sa route aux modes `modes`, au fil d'un fleuve si `fleuve`. */
const carteAuxModes = (km: number, modes: readonly string[], fleuve = false): WorldMap =>
  ({ ...carteDuChemin(km), routes: carteDuChemin(km).routes.map((r) => ({ ...r, modes: [...modes], ...(fleuve ? { voie: { id: 'fluvial' }, sansCourant: true as const, provenances: { ...r.provenances, courant: { maison: 'Eau morte de fixture.' } } } : {}) })) });

/** Chaque membre de compagnie changé par la fonction que `parId` nomme pour son id, les autres tels quels. */
const parMembre = (parId: Record<string, (h: Combatant) => Combatant>) => (h: Combatant): Combatant => (parId[h.id] ?? ((x: Combatant) => x))(h);

/** Le membre `h` sans aucune avance de Voile ni de Ramer. */
const sansMarine = (h: Combatant): Combatant => ({ ...h, skills: h.skills.filter((x) => x.id !== 'voile' && x.id !== 'ramer') });

/** Les ordres de marche de l'offre du siège de l'hôte à la compagnie `c` : leur mode. */
const modesOfferts = (o: PartieAuGroupe, c: string): string[] => {
  const etat = o.partie.etat();
  return (ordresDuSiege(etat, etat.net.mySeat).find((x) => x.compagnie === c)?.offre ?? []).flatMap((x) => (x.verbe === 'deplacer' ? [x.mode] : []));
};

/** La partie `o` du jeu `jeuOuvert` rouverte par sa sauvegarde, une bête de selle de la fixture (`DESTRIER`) avec chaque
 *  membre de `cavaliers` ; `o` fermée. */
function rouvertAvecLesBetes(o: PartieOuverte, cavaliers: readonly string[], jeuOuvert: JeuOuvert): PartieAuGroupe {
  const betes = cavaliers.map((id) => ({ uid: `bete-${id}`, ownerId: id, nature: 'bete', ref: { id: DESTRIER }, location: { kind: 'avec-son-proprietaire' }, items: [] }));
  return rouverteChangee(o, (data) => ({ ...data, possessions: [...data.possessions ?? [], ...betes] as NonNullable<typeof data.possessions> }), jeuOuvert);
}

/** Le prix en sous de cuivre du passage de la compagnie `c` en bateau par `XY` depuis X (`devisDeTrajet`). */
const passageDe = (o: PartieAuGroupe, c: string): number | null => {
  const etat = o.partie.etat();
  const cost = devisDeTrajet(etat, { compagnie: c as never }, etat.worldMap!.routes[0], X, BATEAU).passage?.cost;
  return cost ? toBrass(cost) : null;
};

describe('les modes de voyage des compagnies (MyEdO/game#5894 ; plan § 3.18 ; LDB 51 l.172, l.178)', () => {
  it('T1 : une compagnie solvable sur une route à pied et en coche a deux ordres de marche ; sans le sou, la marche seule, et `ordonner` le coche est refusé par le montant', () => {
    const o = lancerSur(carteAuxModes(12, ['pied', COCHE]));
    const c = poser(o, 'Guilde', 'ga', X, GUILDE, false);
    const r = rouvertAvec(o, aSous(1000));
    expect(modesOfferts(r, c), 'solvable').toEqual(['pied', COCHE]);
    const p = rouvertAvec(r, aSous(0));
    try {
      expect(modesOfferts(p, c), 'sans le sou').toEqual(['pied']);
      expect(refusAuSiege(p, 'ordonner', [c, parXY(Y, undefined, COCHE)]), '12 km à 1 sou de cuivre')
        .toEqual({ motif: 'bourseInsuffisante', cout: fromBrass(12) });
    } finally {
      p.partie.fermer();
    }
  });

  it('T2 : sans personne qui sait, la compagnie paie la classe la moins chère × km × vivants, l’Inconscient porté compris, sans jamais lire la coque du groupe ; au départ ses bourses baissent d’autant, un fait d’argent au journal, et le départ nomme son mode (T9)', () => {
    const o = lancerSur(carteAuxModes(12, [BATEAU], true));
    const c = poserSous(o, 'Passeurs', ['p1', 'p2'], X, GUILDE, undefined);
    const r = rouvertAvec(o, parMembre({ p1: (h) => aSous(100)(sansMarine(h)), p2: (h) => aTerre(aSous(0)(sansMarine(h))) }));
    try {
      const etat = r.partie.etat();
      const route = etat.worldMap!.routes[0];
      const avecUnBatelier = { ...etat, party: [sachant('voile', 'chaland')(membre(r, 'p1'))] };
      expect(devisDeTrajet(avecUnBatelier, 'groupe', route, X, BATEAU).coqueFluviale, 'le groupe et son batelier ont leur coque').toMatchObject({ creatureId: BATEAU });
      expect(devisDeTrajet(avecUnBatelier, { compagnie: c as never }, route, X, BATEAU), 'la compagnie, passagère, au pont').toMatchObject({ coqueFluviale: null, passage: { cost: fromBrass(12 * 2 * 2) } });
      expect(ordonnerAuSiege(r, c, parXY(Y, undefined, BATEAU)).issue).toBe('appliquee');
      resoudreAuSiege(r);
      expect([logementDe(r, 'p1').bourse, logementDe(r, 'p2').bourse], 'le passage payé par la cotisation').toEqual([100 - 48, 0]);
      const argent = r.partie.etat().journal.flatMap((e) => (e.sorte === 'fait' && e.fait.genre === 'argent' && e.source?.libelle !== t('pf.richesseDeDepart') ? [{ cible: e.fait.cible, valeur: e.fait.valeur, source: e.source }] : []));
      expect(argent, 'un fait d’argent par porteur débité').toEqual([{ cible: 'p1', valeur: -48, source: { libelle: t('tour.journal.passage') } }]);
      const depart = r.partie.etat().journal.find((e) => e.sorte === 'tour' && e.fait.genre === 'depart');
      expect(depart?.sorte === 'tour' && depart.fait, 'le départ nomme son mode').toMatchObject({ compagnie: { id: c }, mode: { id: BATEAU, nom: 'Bateau de fixture' } });
      expect(redigerLEntree(depart!)).toContain('(bateau de fixture)');
    } finally {
      r.partie.fermer();
    }
  });

  it('T4 : en selle (`voyage-allures`, chaque membre debout monté), M × 1,5 km/h au pas, et le Test de marche dû au-delà de 6 h comme à pied (LDB 51 l.195) ; règle éteinte, ou un membre sans bête, la selle hors de l’offre (EDOC 043 l.5-7)', () => {
    const enSelle = { 'voyage-allures': true };
    const carte = { ...carteAuxModes(168, ['pied']), params: { perilDie: 0 } };
    const o = lancerSur(carte, JEU_D_UN_JOUR, enSelle);
    const c = poserSous(o, 'Cavaliers', ['ca', 'cb'], X, GUILDE, undefined);
    const r = rouvertAvecLesBetes(o, ['ca', 'cb'], JEU_D_UN_JOUR);
    try {
      expect(modesOfferts(r, c), 'tous montés').toEqual(['pied', 'monture']);
      expect(ordonnerAuSiege(r, c, parXY(Y, 8, 'monture')).issue).toBe('appliquee');
      resoudreAuSiege(r);
      const trajet = r.partie.etat().tourDeCampagne!.trajets[c];
      expect(trajet ? { mode: trajet.mode, H: trajet.H, heures: trajet.heures } : ou(r, c), '168 km à 7 × 1,5 km/h').toEqual({ mode: 'monture', H: 8, heures: 16 });
      expect([marcheDe(r, membre(r, 'ca')), marcheDe(r, membre(r, 'cb'))], '8 h de selle fatiguent comme 8 h de marche').toEqual([['test de marche', 'marche +1'], ['test de marche', 'marche +1']]);
    } finally {
      r.partie.fermer();
    }
    const e = rouvertAvecLesBetes(lancerAvec(carte, {}, ['ca', 'cb']), ['ca', 'cb'], JEU_D_UN_JOUR);
    try {
      expect(modesOfferts(e, e.partie.etat().compagnies.find((x) => x.label === 'Cavaliers')!.id), 'règle éteinte').toEqual(['pied']);
    } finally {
      e.partie.fermer();
    }
    const u = rouvertAvecLesBetes(lancerAvec(carte, enSelle, ['ca', 'cb']), ['ca'], JEU_D_UN_JOUR);
    try {
      expect(modesOfferts(u, u.partie.etat().compagnies.find((x) => x.label === 'Cavaliers')!.id), 'un membre debout sans bête').toEqual(['pied']);
    } finally {
      u.partie.fermer();
    }
  });

  it('T5 : l’IA prend le mode qui arrive le plus tôt, puis le moins cher ; sans le sou, la marche ; rejouable', () => {
    const o = lancerSur(carteAuxModes(12, ['pied', CARROSSE, COCHE]));
    const c = poser(o, 'Guilde', 'ga', X, GUILDE);
    const r = rouvertAvec(o, aSous(1000));
    const choix = choixDeLIA(r, c);
    expect(choix.ordre, 'le coche, aussi rapide que le carrosse et moins cher').toEqual({ verbe: 'deplacer', route: XY, vers: { lieu: Y }, mode: COCHE });
    expect(choixDeLIA(r, c), 'rejouable').toEqual(choix);
    const p = rouvertAvec(r, aSous(0));
    try {
      expect(choixDeLIA(p, c).ordre, 'sans le sou').toMatchObject({ mode: 'pied' });
    } finally {
      p.partie.fermer();
    }
  });

  it('T6 : la save refuse un ordre ou un trajet sans mode, ou à un mode que sa route ne dessert pas ; l’aller-retour rend l’identique', () => {
    const o = lancerSur(carteAuxModes(120, ['pied', COCHE]));
    const c = poser(o, 'Guilde', 'ga', X, GUILDE, false);
    const r = rouvertAvec(o, aSous(1000));
    let rouverte: PartieAuGroupe | undefined;
    try {
      expect(ordonnerAuSiege(r, c, parXY(Y, undefined, COCHE)).issue).toBe('appliquee');
      const avecLOrdre = snapshotSave(r.partie.etat(), '2026-12-06T00:00:00.000Z');
      const lireLOrdre = (ordre: unknown) => {
        const tour = avecLOrdre.data.tourDeCampagne!;
        return lireSave(JSON.stringify({ ...avecLOrdre, data: { ...avecLOrdre.data, tourDeCampagne: { ...tour, ordres: { ...tour.ordres, [c]: ordre } } } }), null);
      };
      const { mode: _sansMode, ...sansMode } = avecLOrdre.data.tourDeCampagne!.ordres[c] as Extract<OrdreDeCampagne, { verbe: 'deplacer' }>;
      expect(lireLOrdre(sansMode), 'ordre sans mode').toBe('sceneInvalide');
      expect(lireLOrdre({ ...sansMode, mode: BATEAU }), 'ordre à un mode que la route ne dessert pas').toBe('sceneInvalide');
      expect(typeof lireLOrdre({ ...sansMode, mode: 'monture' }), 'la selle sur une route à pied').toBe('object');
      resoudreAuSiege(r);
      const save = snapshotSave(r.partie.etat(), '2026-12-06T00:00:00.000Z');
      const tour = save.data.tourDeCampagne!;
      const lire = (trajet: unknown) => lireSave(JSON.stringify({ ...save, data: { ...save.data, tourDeCampagne: { ...tour, trajets: { ...tour.trajets, [c]: trajet } } } }), null);
      const { mode: _m, ...sansModeDuTrajet } = tour.trajets[c]!;
      expect(lire(sansModeDuTrajet), 'trajet sans mode').toBe('sceneInvalide');
      expect(lire({ ...sansModeDuTrajet, mode: BATEAU }), 'trajet à un mode que la route ne dessert pas').toBe('sceneInvalide');
      const lue = lire(tour.trajets[c]);
      if (typeof lue === 'string') throw new Error(`save refusée : ${lue}`);
      rouverte = rouvrirLaSauvegarde(lue, JEU, () => {});
      expect(rouverte.partie.etat().tourDeCampagne, 'aller-retour').toEqual(r.partie.etat().tourDeCampagne);
    } finally {
      r.partie.fermer();
      rouverte?.partie.fermer();
    }
  });

  it('T7 : une compagnie paie un billet d’auteur à suite une fois, et en parcourt la suite tour après tour ; une autre route, ou un autre mode, l’abandonne ; il passe la sauvegarde (EDO 09 l.67 ; MyEdO/game#6406)', () => {
    const YP = 'route-yp';
    const carte = carteAuxModes(12, ['pied', COCHE]);
    const [xy] = carte.routes;
    const aSuite: WorldMap = {
      ...carte,
      places: [...carte.places, { id: P, label: 'Lieu P', pos: { x: 20, y: 0 }, scene: { id: `scene-${P}` }, tenant: { faction: { id: GUILDE } } }],
      routes: [
        { ...xy, billets: { [COCHE]: { price: { [`place-de-${COCHE}`]: 10 }, suite: [YP], depuis: { id: X }, maison: 'fixture' } } },
        { ...xy, id: YP, a: { id: Y }, b: { id: P } },
      ],
    };
    const parYP = (vers: typeof P, mode: string): OrdreDeCampagne => ({ verbe: 'deplacer', route: YP, vers: { lieu: vers }, mode: mode as never });
    const o = lancerSur({ ...aSuite, places: aSuite.places.map((p) => ({ ...p, tenant: { faction: { id: GUILDE } } })) });
    const c = poser(o, 'Guilde', 'ga', X, GUILDE, false);
    const r = rouvertAvec(o, aSous(100));
    const billet = (p: PartieAuGroupe) => p.partie.etat().compagnies.find((x) => x.id === c)!.billet;
    const cout = (p: PartieAuGroupe) => devisDeTrajet(p.partie.etat(), { compagnie: c as never }, p.partie.etat().worldMap!.routes[1], Y, COCHE).passage?.cost ?? null;
    expect(ordonnerAuSiege(r, c, parXY(Y, undefined, COCHE)).issue).toBe('appliquee');
    resoudreAuSiege(r);
    expect([logementDe(r, 'ga').bourse, ou(r, c)], 'le forfait, une fois').toEqual([90, Y]);
    expect(billet(r)).toEqual({ routeId: XY, vehicule: COCHE, classeId: `place-de-${COCHE}`, routesRestantes: [YP] });
    expect(cout(r), 'la suite est payée').toBeNull();
    const apied = rouverteChangee(r, (data) => data, JEU);
    try {
      expect(billet(apied), 'le billet passe la sauvegarde').toEqual({ routeId: XY, vehicule: COCHE, classeId: `place-de-${COCHE}`, routesRestantes: [YP] });
      expect(ordonnerAuSiege(apied, c, parYP(P, COCHE)).issue).toBe('appliquee');
      const avant = logementDe(apied, 'ga').bourse;
      resoudreAuSiege(apied);
      expect([logementDe(apied, 'ga').bourse, ou(apied, c), billet(apied)], 'rien à payer, le dernier tronçon consommé').toEqual([avant, P, undefined]);
      expect(apied.partie.etat().journal.filter((e) => e.sorte === 'geste' && e.geste.verbe === 'presenterLeBillet').map((e) => redigerLEntree(e))).toHaveLength(1);
    } finally {
      apied.partie.fermer();
    }
  });

  it('T10 : passage contre travail, passager par passager : quatre qui savent la Voile, gratuit ; un seul à Ramer, sa part (0, ou 50 % réglée), les trois autres le plein tarif ; personne, le plein tarif ; règle éteinte, le plein tarif ; le groupe sans coque suit la même loi (LDB 51 l.172 ; LDB 09 l.440, l.567-569)', () => {
    const quatre = ['b1', 'b2', 'b3', 'b4'];
    const plein = 10 * 2;
    const prix = (regles: Record<string, unknown>, sait: (id: string) => ((h: Combatant) => Combatant) | undefined): number | null => {
      const o = lancerSur(carteAuxModes(10, [BATEAU], true), JEU, regles);
      const c = poserSous(o, 'Bateliers', quatre, X, GUILDE, undefined);
      const r = rouvertAvec(o, (h) => (sait(h.id) ?? ((x: Combatant) => x))(sansMarine(h)));
      try {
        return passageDe(r, c);
      } finally {
        r.partie.fermer();
      }
    };
    const voile = sachant('voile', 'chaland');
    const ramer = sachant('ramer');
    expect(prix({}, () => voile), 'quatre à la Voile').toBe(0);
    expect(prix({}, (id) => (id === 'b1' ? ramer : undefined)), 'un seul à Ramer, sa part par défaut').toBe(3 * plein);
    expect(prix({ 'passage-contre-travail-part': 50 }, (id) => (id === 'b1' ? ramer : undefined)), 'un seul à Ramer, la moitié').toBe(plein / 2 + 3 * plein);
    expect(prix({}, () => undefined), 'personne ne sait').toBe(4 * plein);
    expect(prix({ 'passage-contre-travail': false }, () => voile), 'règle éteinte').toBe(4 * plein);
    const o = lancerSur(carteAuxModes(10, [BATEAU], true));
    const c = poserSous(o, 'Bateliers', ['g1', 'g2'], X, GUILDE, undefined);
    const r = rouvertAvec(o, sansMarine);
    try {
      const etat = r.partie.etat();
      const groupe = { ...etat, party: [ramer(membre(r, 'g1')), membre(r, 'g2')] };
      expect(devisDeTrajet(groupe, 'groupe', etat.worldMap!.routes[0], X, BATEAU), 'Ramer ne pilote pas un bateau à voile : passager, sa part')
        .toMatchObject({ coqueFluviale: null, passage: { cost: fromBrass(plein) } });
      expect(passageDe(r, c), 'la compagnie des mêmes sans savoir').toBe(2 * plein);
    } finally {
      r.partie.fermer();
    }
  });

  it('T11 : un siège ordonne un passage payable, puis une recrue rejoint la compagnie sans le sou : `resoudreLeTour` est refusé en nommant la compagnie et le nouveau montant, l’état inchangé (G2)', () => {
    const o = lancerSur(carteAuxModes(12, [BATEAU], true));
    const c = poserSous(o, 'Bateliers', ['m1', 'm2'], X, GUILDE, undefined);
    const r = rouvertAvec(o, (h) => aSous(h.id === 'm1' ? 50 : 0)(sansMarine(h)));
    try {
      expect(ordonnerAuSiege(r, c, parXY(Y, undefined, BATEAU)).issue, 'deux passagers, 48 sous de cuivre').toBe('appliquee');
      r.partie.etat().recruterLeHeros(engage('m3'), c);
      expect(refusAuSiege(r, 'resoudreLeTour'), 'trois passagers')
        .toEqual({ motif: 'ordreRefuse', compagnie: 'Bateliers', raison: { motif: 'bourseInsuffisante', cout: { gold: 0, silver: 6, brass: 0 } } });
    } finally {
      r.partie.fermer();
    }
  });
});

/** La partie d'un jour lancée sur la carte `carte` sous les règles maison `regles`, la compagnie « Cavaliers » de la
 *  guilde, non pilotée, aux membres `membres`, posée en X. */
function lancerAvec(carte: WorldMap, regles: Record<string, unknown>, membres: readonly string[]): PartieOuverte {
  const o = lancerSur(carte, JEU_D_UN_JOUR, regles);
  poserSous(o, 'Cavaliers', membres, X, GUILDE, undefined);
  return o;
}
