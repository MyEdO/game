/**
 * LES RECRUES QU'UN LIEU OFFRE AU GROUPE (MyEdO/game#5215) : l'Effet `offrirDesRecrues` présente au lieu du groupe une
 * compagnie de candidats aux recrues d'un profil, une fois par lieu et par tour ; le groupe les engage à gages, aucun siège
 * ne les mène ; à la résolution du tour, ceux qu'il n'a pas engagés quittent la partie avant les ordres, et le lieu se
 * prend comme s'ils n'y étaient pas. Carte, scènes et factions de fixture (`tourDeCampagne.testkit.ts`).
 */
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import { tenantDe } from '../engine/factions';
import { CHAPITRE, LE_CHAPITRE, LIGUE, LIVRE_DES_FACTIONS } from '../engine/factionsDeTest.testkit';
import { faitsDe } from '../engine/faits';
import { gagesHebdo } from '../engine/gages';
import { actorStatus } from '../engine/social';
import { fromBrass, toBrass } from '../engine/money';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { withBourseMoney } from '../engine/bourse';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { etablissementDeTest } from '../engine/lieuDeTest.testkit';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { bibliothequeDeLHote, remplacerLaBibliotheque } from '../hote/catalogue';
import { auSiege } from '../hote/geste.testkit';
import { ouvrirLeLancement, rouvrirLaSauvegarde, type PartieAuGroupe } from '../hote/partie';
import { jouerLeTourDeCampagne } from '../hote/tour';
import { compagnieParId, employeurDuGroupe, effectifDeLaCompagnie, herosPlaces, placeDuHeros } from './compagnies';
import { candidatsOfferts, placesOffertes } from './creation/engagement';
import { engage } from './creation/engagement.testkit';
import { heros } from './herosDeRencontre.testkit';
import { lancementDuProjet } from './lancementDeScenario';
import { emptyNarratif } from './monde/campaignNarratif';
import { intentAllowedFor } from './netOwnership';
import { lireSave, snapshotSave } from './persistance/save';
import type { ProfilDeCompagnie } from './profilsDeCompagnie';
import type { ReglageDuTour } from './tourDeCampagne/etat';
import type { WorldMap } from './worldMap';
import { A, carte, CONQUERANTS, D, E, ENTREES, faitsDuTour, jeu, jouerLesOps, LIEUX, RECRUTEURS, REGLAGE, sceneDu } from './tourDeCampagne.testkit';
import { resoudreAuSiege } from '../tourAuSiege.testkit';

const EMPLOYEUR = 'employeur';
const RECRUTEUR = etablissementDeTest('recruteur');
const HEBDOMADAIRE: ReglageDuTour = { ...REGLAGE, duree: { semaines: 1 } };

let bibliotheque: ReturnType<typeof bibliothequeDeLHote>;
let ouvertes: PartieAuGroupe[] = [];
beforeAll(() => {
  bibliotheque = bibliothequeDeLHote();
  remplacerLaBibliotheque({ ...BIBLIOTHEQUE, 'factions.json': [...LIVRE_DES_FACTIONS['factions.json'], LE_CHAPITRE] } as never);
});
afterAll(() => remplacerLaBibliotheque(bibliotheque));
afterEach(() => {
  for (const o of ouvertes) o.partie.fermer();
  ouvertes = [];
});

const offre = (profil: string) => ({ id: profil, label: 'Recruter', flow: { kind: 'effet', effet: { type: 'offrirDesRecrues', profil, label: 'Candidats' } }, temps: { minutes: 0 } }) as const;
/** La carte du tour, chacun de ses lieux doté d'un recruteur, qui offre les recrues d'un profil du jeu et d'un inconnu. */
const carteAuxRecruteurs = (): WorldMap => ({
  ...carte(), places: carte().places.map((p) => ({ ...p, services: [{ id: RECRUTEUR, kind: { id: 'place' as const }, label: 'Place', offres: [offre('recruteurs'), offre('fantome'), offre('flagellants'), offre('creatures')] }] })),
});

/** La partie du tour, sans compagnie de l'IA, son groupe d'un employeur riche posé au lieu `lieu`, l'écran ouvert, sous
 *  la bannière de `faction`, la ligue par défaut ; `null` : en scène, hors de tout lieu. */
function partieAu(lieu: string | null, reglage: ReglageDuTour = REGLAGE, faction: typeof LIGUE = LIGUE) {
  const scenes = [...LIEUX, 'route'].map((l) => sceneDu(l));
  const riche = withBourseMoney(heros(EMPLOYEUR, 40, []), fromBrass(100_000), idsDeTest);
  const flagellants: ProfilDeCompagnie = { ...RECRUTEURS, effectif: 1, recrues: [{ ...CONQUERANTS.recrues[0]!, carriere: 'flagellant' }] };
  const creatures: ProfilDeCompagnie = { ...RECRUTEURS, recrues: [{ fiche: { ref: 'gobelin' } }, { fiche: { ref: 'zombie' } }] };
  const lancement = { ...jeu(reglage), profilsDeCompagnie: { ...jeu(reglage).profilsDeCompagnie, flagellants, creatures } };
  const o = ouvrirLeLancement(ENTREES, lancement, () => lancementDuProjet({ scenes, worldMap: carteAuxRecruteurs(), narratif: emptyNarratif() }, [riche], scenes[0].id, null), () => {});
  ouvertes.push(o);
  jouerLesOps(o, { op: 'changerDeFaction', faction: { id: faction } } as GameOp, { op: 'deplacerCompagnie', vers: lieu && { lieu: { id: lieu } } } as GameOp);
  if (lieu) auSiege(o, 'ouvrirLeLieu');
  return { o, lancement, groupe: o.partie.etat().compagnieDuGroupe };
}
const offrir = (o: PartieAuGroupe, profil = 'recruteurs') => auSiege(o, 'prendreLOffre', [RECRUTEUR, profil]);
const deCandidats = (o: PartieAuGroupe) => o.partie.etat().compagnies.filter((c) => c.candidats);
const refusDuJeu = (o: PartieAuGroupe) => o.partie.etat().refus?.raison ?? null;
const engager = (o: PartieAuGroupe, rang = 0) => {
  const { type, args } = candidatsOfferts(o.partie.etat())[rang]!.engagement;
  auSiege(o, type, [...args]);
};

describe('l’Effet `offrirDesRecrues` (MyEdO/game#5215)', () => {
  it('présente au lieu du groupe les recrues du profil, sans faction, pilotage ni richesse à verser, hors du groupe', () => {
    const { o, groupe } = partieAu(E);
    offrir(o);
    expect(refusDuJeu(o)).toBeNull();
    const [c, ...autres] = deCandidats(o);
    expect(autres).toEqual([]);
    expect(c).toMatchObject({ label: 'Candidats', position: { lieu: E }, candidats: true, richesseVersee: true });
    expect([c!.faction, c!.pilotage]).toEqual([undefined, undefined]);
    expect(effectifDeLaCompagnie(o.partie.etat(), c!.id).map((h) => h.career)).toEqual(['soldat', 'chasseur']);
    expect(effectifDeLaCompagnie(o.partie.etat(), groupe).map((h) => h.id)).toEqual([EMPLOYEUR]);
  });

  it('ne présente que les recrues que la compagnie n’a pas parmi ses vivants à gages, et se refuse quand elle les a toutes (MyEdO/game#5215)', () => {
    const { o, groupe } = partieAu(E);
    o.partie.etat().recruterLeHeros(engage('ancien'), groupe, { aGages: true });
    const carriere = (id: string, career: string, dead = false) => placeDuHeros(o.partie.etat(), id) && Object.assign(placeDuHeros(o.partie.etat(), id)!.heros, { career, dead });
    carriere('ancien', 'soldat');
    offrir(o);
    expect(effectifDeLaCompagnie(o.partie.etat(), deCandidats(o)[0]!.id).map((h) => h.career)).toEqual(['chasseur']);
    const { o: complet, groupe: g2 } = partieAu(E);
    for (const [id, c] of [['x', 'soldat'], ['y', 'chasseur']] as const) {
      complet.partie.etat().recruterLeHeros(engage(id), g2, { aGages: true });
      placeDuHeros(complet.partie.etat(), id)!.heros.career = c;
    }
    offrir(complet);
    expect([refusDuJeu(complet), deCandidats(complet)]).toEqual([{ motif: 'recruesDejaEngagees' }, []]);
    placeDuHeros(complet.partie.etat(), 'y')!.heros.dead = true;
    offrir(complet);
    expect(effectifDeLaCompagnie(complet.partie.etat(), deCandidats(complet)[0]!.id).map((h) => h.career), 'un mort libère sa place').toEqual(['chasseur']);
  });

  it('le chef du métier d’une recrue, sans gages, ne la compte pas engagée (MyEdO/game#5215)', () => {
    const { o } = partieAu(E);
    placeDuHeros(o.partie.etat(), EMPLOYEUR)!.heros.career = 'soldat';
    offrir(o);
    expect(effectifDeLaCompagnie(o.partie.etat(), deCandidats(o)[0]!.id).map((h) => h.career)).toEqual(['soldat', 'chasseur']);
  });

  it('au groupe sans vivant, l’offre se refuse et ne lève personne (MyEdO/game#5215)', () => {
    const { o } = partieAu(E);
    placeDuHeros(o.partie.etat(), EMPLOYEUR)!.heros.dead = true;
    offrir(o);
    expect([refusDuJeu(o), deCandidats(o)]).toEqual([{ motif: 'groupeVide' }, []]);
  });

  it('ne présente que des recrues de la faction du groupe, tirées dans ses espèces, et se refuse quand elle n’en admet aucune (MyEdO/game#5215)', () => {
    const { o } = partieAu(E, REGLAGE, CHAPITRE);
    offrir(o);
    const c = deCandidats(o)[0]!;
    const { catalogue } = o.partie.etat();
    expect(effectifDeLaCompagnie(o.partie.etat(), c.id).map((h) => entreeDe('species', h.species, catalogue)?.refChar.id)).toEqual(['nain', 'nain']);
    const { o: autre } = partieAu(E, REGLAGE, CHAPITRE);
    offrir(autre, 'flagellants');
    expect([refusDuJeu(autre), deCandidats(autre)]).toEqual([{ motif: 'recruesNonAdmises' }, []]);
  });

  it('un candidat créature montre son nom et son espèce ; engagé, il est du groupe (MyEdO/game#5215)', () => {
    const { o, groupe } = partieAu(E);
    offrir(o, 'creatures');
    expect(candidatsOfferts(o.partie.etat()).map((c) => [c.nom, c.espece, c.carriere])).toEqual([[expect.any(String), 'Gobelin', null], ['Zombie', 'Zombie', null]]);
    engager(o);
    expect(effectifDeLaCompagnie(o.partie.etat(), groupe).map((h) => h.camp)).toEqual(['groupe', 'groupe']);
  });

  it('se refuse hors des lieux, sous un profil que le jeu ne déclare pas, et au lieu déjà servi ce tour-ci, même vidé ; un autre lieu sert les siennes', () => {
    const enRoute = partieAu(null).o;
    expect(enRoute.partie.jouerLeFlowDeScene({ flow: offre('recruteurs').flow })).toMatchObject({ issue: 'refusee', refus: { motif: 'horsDesLieux' } });
    const { o } = partieAu(E);
    offrir(o, 'fantome');
    expect([refusDuJeu(o), deCandidats(o)]).toEqual([{ motif: 'profilInconnu' }, []]);
    offrir(o);
    engager(o);
    engager(o);
    expect(candidatsOfferts(o.partie.etat())).toEqual([]);
    offrir(o);
    expect([refusDuJeu(o), deCandidats(o).length]).toEqual([{ motif: 'candidatsDejaLa' }, 1]);
    auSiege(o, 'fenetreFermer', ['ecranDuLieu']);
    jouerLesOps(o, { op: 'deplacerCompagnie', vers: { lieu: { id: D } } } as GameOp);
    auSiege(o, 'ouvrirLeLieu');
    offrir(o, 'creatures');
    expect(deCandidats(o).map((c) => c.position!.lieu)).toEqual([E, D]);
  });

  it('le groupe engage un candidat à gages ; aucun siège n’ordonne, ne joue ni ne rejoint leur compagnie', () => {
    const { o, groupe } = partieAu(E);
    offrir(o);
    const [offre] = candidatsOfferts(o.partie.etat());
    expect(offre!.refus).toBeNull();
    engager(o);
    expect(placeDuHeros(o.partie.etat(), offre!.id)).toMatchObject({ compagnie: groupe, heros: { gages: {} } });
    const [c] = deCandidats(o);
    const s = o.partie.etat();
    expect(intentAllowedFor(s, s.net.mySeat, 'ordonner', [c!.id, { verbe: 'tenir' }])).toBe(false);
    for (const geste of ['jouer', 'rejoindre']) {
      auSiege(o, 'fenetreChoisir', ['ecranDuLieu', geste, c!.id]);
      expect([o.partie.etat().compagnieDuGroupe, employeurDuGroupe(o.partie.etat())], geste).toEqual([groupe, undefined]);
    }
    s.recruterLeHeros(engage('reserviste'), groupe);
    o.partie.etat().mettreEnReserve('reserviste');
    const place = placesOffertes(o.partie.etat()).find((p) => p.id === 'reserviste');
    expect(place!.refus).toEqual({ motif: 'tenueParLIA', compagnie: 'Candidats' });
    expect(intentAllowedFor(o.partie.etat(), s.net.mySeat, 'changerDeCompagnie', ['reserviste', c!.id, { aGages: true }])).toBe(false);
  });

  it('le tour où le groupe prend leur lieu les renvoie avant les ordres : ni ordre, ni rencontre, ni prise à leur nom, le lieu pris, l’engagé resté', () => {
    const { o, groupe } = partieAu(E);
    offrir(o);
    const [engage_, renvoye] = candidatsOfferts(o.partie.etat()).map((c) => c.id);
    engager(o);
    const [{ id }] = deCandidats(o);
    auSiege(o, 'ordonner', [groupe, { verbe: 'tenir' }]);
    resoudreAuSiege(o);
    const s = o.partie.etat();
    expect(s.tourDeCampagne).toMatchObject({ numero: 2, rencontres: [] });
    expect(tenantDe(s, { lieu: E })).toEqual({ faction: { id: LIGUE } });
    expect(compagnieParId(s, id)).toBeUndefined();
    expect(herosPlaces(s).map((h) => h.id)).toEqual([EMPLOYEUR, engage_]);
    expect(placeDuHeros(s, renvoye!)).toBeUndefined();
    expect(JSON.stringify(faitsDuTour(o))).not.toContain(id);
    expect(faitsDuTour(o).filter((f) => f.genre === 'ordre').map((f) => f.compagnie.id)).toEqual([groupe]);
    offrir(o);
    expect(deCandidats(o), 'au tour suivant, d’autres viennent').toHaveLength(1);
  });

  it('l’engagé est payé à chaque semaine du tour de campagne', () => {
    const { o, lancement } = partieAu(A, HEBDOMADAIRE);
    offrir(o);
    const { id } = candidatsOfferts(o.partie.etat())[0]!;
    engager(o);
    const brass = toBrass(gagesHebdo(actorStatus(placeDuHeros(o.partie.etat(), id)!.heros)));
    expect(brass).toBeGreaterThan(0);
    for (const tour of [1, 2]) {
      const { journal } = jouerLeTourDeCampagne(o, lancement);
      expect(o.partie.etat().tourDeCampagne!.numero).toBe(tour + 1);
      expect(faitsDe(journal).filter((f) => f.genre === 'gages'), `semaine ${tour}`).toEqual([expect.objectContaining({ cible: id, valeur: brass })]);
    }
  });

  it('la sauvegarde rend les candidats présents, qui s’engagent et partent au tour ; une marque hors de sa forme la refuse', () => {
    const { o, lancement } = partieAu(E);
    offrir(o);
    const save = JSON.stringify(snapshotSave(o.partie.etat(), '2026-12-23T00:00:00.000Z'));
    const lue = lireSave(save, null);
    if (typeof lue === 'string') throw new Error(`save refusée : ${lue}`);
    const r = rouvrirLaSauvegarde(lue, lancement, () => {});
    ouvertes.push(r);
    expect(r.partie.etat().compagnies).toEqual(o.partie.etat().compagnies);
    offrir(r);
    expect(refusDuJeu(r)).toEqual({ motif: 'candidatsDejaLa' });
    engager(r);
    resoudreAuSiege(r);
    expect([deCandidats(r), herosPlaces(r.partie.etat()).length]).toEqual([[], 2]);
    expect(lireSave(save.replace('"candidats":true', '"candidats":false'), null)).toBe('sceneInvalide');
  });
});
