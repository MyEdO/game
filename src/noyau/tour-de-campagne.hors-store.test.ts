/**
 * LE TOUR DE CAMPAGNE À ZÉRO SIÈGE (MyEdO/game#5753, #5695, #5585 ; plan `docs/plans/2026-12-03-tour-de-campagne.md` § 3) :
 * une partie d'un jeu qui déclare un réglage s'ouvre au tour 1 ; trois compagnies de l'IA de deux factions hostiles donnent
 * leurs ordres (`conquerir`), partent, arrivent ; la ligue seule prend sans combat le lieu qu'elle doit conquérir, puis
 * rencontre la guilde au second tour, révélé en attente ; le siège de l'hôte ordonne une compagnie non pilotée, jamais une
 * pilotée ; la sauvegarde du tour révélé se rouvre à l'identique ; la même graine rejoue les mêmes ordres. Une partie neuve
 * pose les compagnies de départ de sa carte ; le temps ne passe qu'au tour (plan § 3.12). Deux compagnies hostiles qui se
 * croisent sur une route s'y rencontrent au tour du croisement selon la marche réelle, en une rencontre par route ; le
 * vaincu rebrousse chemin, sans prise ; une compagnie sans route à pied marche par la barge (plan § 3.13, § 3.14).
 *
 * Carte et scènes CONSTRUITES ; factions de fixture posées par la bibliothèque de l'hôte (`factionsDeTest.testkit.ts`), la
 * guilde hostile à la ligue. Compagnies posées et ralliées par les ops du monde d'un Flow de scène (plan § 3.2), ou
 * déclarées compagnies de départ de la carte (plan § 3.12).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ouvrirAuGroupe, ouvrirLeLancement, rouvrirLaSauvegarde, ErreurDeGeste, type JeuOuvert, type PartieAuGroupe, type PartieOuverte } from '../hote/partie';
import { envoyerLIntention, gesteDuVerbe, intentionDuGeste, SANS_PISTE } from '../hote/geste';
import { bibliothequeDeLHote, remplacerLaBibliotheque } from '../hote/catalogue';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import { GUILDE, LIGUE, LIVRE_DES_FACTIONS } from '../engine/factionsDeTest.testkit';
import { etablissementDeTest, lieuDeTest } from '../engine/lieuDeTest.testkit';
import { buildScene } from './mapSpec';
import { lancementDuProjet } from './lancementDeScenario';
import { engage } from './creation/engagement.testkit';
import { heros } from './herosDeRencontre.testkit';
import { emptyNarratif } from './monde/campaignNarratif';
import { lireSave, snapshotSave } from './persistance/save';
import { jeuBranche } from './branchement';
import { compagnieParId, herosPlaces } from './compagnies';
import { nomDe } from '../engine/nom';
import { stacks } from '../engine/conditions';
import { encumbrancePenalties } from '../engine/encumbrance';
import { garanti } from '../lib/garanti';
import { gesteDeLaisserPasserLeTemps } from './horloge';
import { tenantDe } from '../engine/factions';
import { intentAllowedFor } from './netOwnership';
import { t } from '../i18n';
import type { GameOp } from '../engine/ops';
import type { Combatant } from '../engine/types';
import type { FaitDuTour } from '../engine/journal';
import type { CompagnieDeDepart, WorldMap } from './worldMap';
import type { Scene } from './monde/scene';
import { partieDeLaRencontre, rapportDeLaRencontre, type OrdreDeCampagne, type ReglageDuTour } from './tourDeCampagne';
import { fluxDerive } from '../engine/dice';
import type { ProfilDeCompagnie } from './profilsDeCompagnie';
import type { Id } from '../data/schemas/grammaire/ref';

const [A, B, C, D, E] = ['a', 'b', 'c', 'd', 'e'].map((id) => lieuDeTest(`tour-${id}`));
const LIEUX = [A, B, C, D, E];
const REGLAGE: ReglageDuTour = { duree: 480, rencontre: 'rencontre', sceneDeRoute: 'scene-route' };
const ENTREES = { graine: 5753, regles: {}, cadence: 'auto', desFixes: false } as const;
/** Le profil des conquérants : la période passe la partie, le pilote ne recrute pas pendant les tours. */
const CONQUERANTS: ProfilDeCompagnie = {
  effectif: 1, recrues: [{ carriere: 'soldat' as Id<'career'>, budget: { px: 0, argent: { gold: 0, silver: 0, brass: 0 } } }],
  periode: 10_000_000, recompense: { bareme: 'seance/bonne' }, ordres: { cible: 'conquerir' },
};
/** Les conquérants qui marchent à 8 h de route par jour (plan § 3.17). */
const MARCHEURS: ProfilDeCompagnie = { ...CONQUERANTS, ordres: { cible: 'conquerir', heuresParJour: 8 } };
const jeu = (reglageDuTour: ReglageDuTour | null): JeuOuvert => ({
  tailleDuGroupe: 4, formatDuContenu: null, successionDuPatron: null, tientUneReserve: false, richesseDeDepartDeCompagnie: null,
  profilsDeCompagnie: { conquerants: CONQUERANTS, marcheurs: MARCHEURS }, reglageDuTour, composition: { regles: {} },
});
const JEU = jeu(REGLAGE);

/** La scène du lieu `lieu` : la rencontre du réglage, son adversaire ancré au point d'entrée `adverse`, si `rencontre` ;
 *  ses déclencheurs `triggers`. */
const sceneDu = (lieu: string, rencontre = true, triggers: Parameters<typeof buildScene>[0]['triggers'] = []): Scene => buildScene({
  id: `scene-${lieu}`, label: lieu, size: [8, 8], terrain: 'herbe', heroStart: [1, 1], ambientLight: 'jour', entryPoints: { adverse: [6, 6] },
  encounters: rencontre ? [{ id: REGLAGE.rencontre, adversaire: { id: 'adverse' } }] : [], triggers,
});

/** La chaîne A-B-C-D-E, 4 km à pied d'un lieu au suivant ; A à D tenus par la guilde, E par personne. */
const carte = (): WorldMap => ({
  id: 'carte-du-tour', label: 'Carte du tour',
  places: LIEUX.map((id, i) => ({ id, label: `Lieu ${i}`, pos: { x: i * 10, y: 0 }, scene: { id: `scene-${id}` }, ...(id === E ? {} : { tenant: { faction: { id: GUILDE } } }) })),
  routes: LIEUX.slice(1).map((id, i) => ({ id: `route-${i}`, a: { id: LIEUX[i] }, b: { id }, km: 4, modes: ['pied'] })),
});

/** La chaîne de `carte`, ses compagnies de départ déclarées sous le profil `profil` : deux de la guilde en B, une de la
 *  ligue en E. */
const carteDeDepart = (profil = 'conquerants'): WorldMap => {
  const depart = (label: string, faction: string): CompagnieDeDepart => ({ label, profil, faction: { id: faction as never } });
  const compagnies: Partial<Record<string, CompagnieDeDepart[]>> = { [B]: [depart('Guilde 1', GUILDE), depart('Guilde 2', GUILDE)], [E]: [depart('Ligue 1', LIGUE)] };
  return { ...carte(), places: carte().places.map((p) => (compagnies[p.id] ? { ...p, compagnies: compagnies[p.id] } : p)) };
};

let bibliotheque: ReturnType<typeof bibliothequeDeLHote>;
beforeAll(() => {
  bibliotheque = bibliothequeDeLHote();
  remplacerLaBibliotheque({ ...BIBLIOTHEQUE, ...LIVRE_DES_FACTIONS });
});
afterAll(() => remplacerLaBibliotheque(bibliotheque));

/** Joue les ops du monde `ops` par un Flow de la scène courante. */
const jouerLesOps = (o: PartieOuverte, ...ops: GameOp[]) => o.partie.jouerLeFlowDeScene({ flow: { kind: 'effet', effet: { type: 'ops', ops } } });

/** Crée la compagnie `label` (pilotée sous les conquérants si `pilotee`), y recrute `membre`, la pose à `lieu` et la
 *  rallie à `faction`. */
const poser = (o: PartieOuverte, label: string, membre: string, lieu: string, faction: string | null, pilotee = true): string =>
  poserSous(o, label, [membre], lieu, faction, pilotee ? 'conquerants' : undefined);

/** Crée la compagnie `label` (pilotée sous le profil `profil`, s'il est donné), y recrute `membres`, la pose à `lieu` et
 *  la rallie à `faction`. */
function poserSous(o: PartieOuverte, label: string, membres: readonly string[], lieu: string, faction: string | null, profil: string | undefined): string {
  o.partie.etat().creerLaCompagnie(label, profil);
  const { compagnies } = o.partie.etat();
  const id = compagnies[compagnies.length - 1].id;
  for (const membre of membres) o.partie.etat().recruterLeHeros(engage(membre), id);
  jouerLesOps(o, { op: 'deplacerCompagnie', compagnie: { id }, vers: { lieu: { id: lieu } } } as GameOp, { op: 'changerDeFaction', compagnie: { id }, faction: faction && { id: faction } } as GameOp);
  return id;
}

/** La partie du tour lancée sur la carte, le groupe vide : G1 (guilde) en B, G2 (guilde) en A, L1 (ligue) en E, de l'IA ;
 *  H, sans faction ni pilote, en D. */
function partieDuTour(graine: number = ENTREES.graine, party: Combatant[] = []) {
  const scenes = [...LIEUX, 'route'].map((l) => sceneDu(l));
  const o = ouvrirLeLancement({ ...ENTREES, graine }, JEU, () => lancementDuProjet({ scenes, worldMap: carte(), narratif: emptyNarratif() }, party, scenes[0].id, null), () => {});
  const g1 = poser(o, 'Guilde 1', 'g1', B, GUILDE);
  const g2 = poser(o, 'Guilde 2', 'g2', A, GUILDE);
  const l1 = poser(o, 'Ligue 1', 'l1', E, LIGUE);
  const h = poser(o, 'Errants', 'h1', D, null, false);
  return { o, g1, g2, l1, h };
}

const ou = (o: PartieAuGroupe, id: string) => compagnieParId(o.partie.etat(), id)?.position?.lieu ?? null;
const faitsDuTour = (o: PartieAuGroupe): FaitDuTour[] => o.partie.etat().journal.flatMap((e) => (e.sorte === 'tour' ? [e.fait] : []));
const marche = (route: number, vers: string): OrdreDeCampagne => ({ verbe: 'deplacer', route: `route-${route}`, vers: { lieu: vers as never } });
/** Le siège de l'hôte (`net.mySeat`) joue le verbe `type` par la porte des gestes : son verbe contrôlé (`gesteDuVerbe`),
 *  son intention, son envoi (`envoyerLIntention`). */
function auSiege(o: PartieAuGroupe, type: string, args: unknown[] = []): void {
  const etat = o.partie.etat();
  envoyerLIntention(o.partie, intentionDuGeste(etat, gesteDuVerbe(etat, { type, args, siege: etat.net.mySeat }, SANS_PISTE)));
}
/** Le refus que le siège de l'hôte reçoit du verbe `type`, dit à son journal (`refuserGeste`), l'état du tour inchangé ;
 *  `null` : le verbe ne refuse rien. */
function refusAuSiege(o: PartieAuGroupe, type: string, args: unknown[] = []): string | null {
  const avant = o.partie.etat();
  auSiege(o, type, args);
  const apres = o.partie.etat();
  const derniere = apres.journal[apres.journal.length - 1];
  if (apres.lignesAuJournal === avant.lignesAuJournal || derniere?.sorte !== 'ligne') return null;
  expect(apres.tourDeCampagne, `${type} refusé change le tour`).toBe(avant.tourDeCampagne);
  return derniere.texte;
}
/** Le siège de l'hôte (`net.mySeat`) ordonne `ordre` à la compagnie `id`, par la porte des intentions d'un siège. */
const ordonnerAuSiege = (o: PartieAuGroupe, id: string, ordre: OrdreDeCampagne) =>
  o.partie.envoyer({ type: 'ordonner', args: [id, ordre], siege: o.partie.etat().net.mySeat } as never);

describe('le tour de campagne à zéro siège (MyEdO/game#5753, #5695)', () => {
  it('deux tours : l’IA ordonne, ses compagnies partent et arrivent, le siège de l’hôte ordonne la compagnie non pilotée ; la ligue seule prend E sans combat au premier, le second révèle sa rencontre avec la guilde en D, que nul ne prend', () => {
    const { o, g1, g2, l1, h } = partieDuTour();
    try {
      expect(o.partie.etat().tourDeCampagne).toMatchObject({ numero: 1, ordres: {}, trajets: {}, rencontres: [] });
      // Tour 1 : l'hôte fait marcher H de D sur C.
      expect(ordonnerAuSiege(o, h, marche(2, C)).issue).toBe('appliquee');
      auSiege(o, 'resoudreLeTour');
      expect([ou(o, g1), ou(o, g2), ou(o, l1), ou(o, h)], 'tour 1').toEqual([C, B, E, C]);
      expect(tenantDe(o.partie.etat(), { lieu: E }), 'la ligue, seule en E, le prend').toEqual({ faction: { id: LIGUE } });
      expect(tenantDe(o.partie.etat(), { lieu: C }), 'C, où les Errants sans faction côtoient la guilde, reste à la guilde').toEqual({ faction: { id: GUILDE } });
      expect(o.partie.etat().tourDeCampagne).toMatchObject({ numero: 2, ordres: {}, trajets: {}, rencontres: [] });
      // Tour 2 : H tient ; la ligue marche sur D, que la guilde atteint.
      expect(ordonnerAuSiege(o, h, { verbe: 'tenir' }).issue).toBe('appliquee');
      auSiege(o, 'resoudreLeTour');
      expect([ou(o, g1), ou(o, g2), ou(o, l1), ou(o, h)], 'tour 2').toEqual([D, C, D, C]);
      expect(o.partie.etat().tourDeCampagne).toMatchObject({ numero: 2, rencontres: [{ lieu: { lieu: D }, camps: [[g1], [l1]] }] });
      expect(tenantDe(o.partie.etat(), { lieu: D }), 'D, que deux factions se disputent, ne se prend pas sans combat').toEqual({ faction: { id: GUILDE } });
      const faits = faitsDuTour(o);
      expect(faits.filter((f) => f.genre === 'ordre').map((f) => [f.numero, f.compagnie.id, f.genre === 'ordre' ? f.vers?.id ?? null : undefined]), 'les ordres révélés').toEqual([
        [1, g1, C], [1, g2, B], [1, l1, null], [1, h, C],
        [2, g1, D], [2, g2, C], [2, l1, D], [2, h, null],
      ]);
      expect(faits.map((f) => f.genre).filter((g) => g === 'rencontre' || g === 'cloture' || g === 'prise')).toEqual(['prise', 'cloture', 'rencontre']);
      expect(faits.find((f) => f.genre === 'prise'), 'la prise de E').toMatchObject({ numero: 1, lieu: { id: E }, tenant: { id: LIGUE } });
      expect(refusAuSiege(o, 'resoudreLeTour'), 'le tour révélé attend ses rencontres').toBe(t('tour.refus.revele'));
    } finally {
      o.partie.fermer();
    }
  });

  it('un siège qui ordonne une compagnie de l’IA est refusé, l’état inchangé', () => {
    const { o, g1 } = partieDuTour();
    try {
      const avant = o.partie.etat().tourDeCampagne;
      expect(intentAllowedFor(o.partie.etat(), o.partie.etat().net.mySeat, 'ordonner', [g1, { verbe: 'tenir' }])).toBe(false);
      expect(ordonnerAuSiege(o, g1, { verbe: 'tenir' }).issue).toBe('refusee');
      expect(o.partie.etat().tourDeCampagne).toBe(avant);
    } finally {
      o.partie.fermer();
    }
  });

  it('la sauvegarde du tour révélé se rouvre à l’identique, et la même graine rejoue les mêmes ordres', () => {
    const jouer = (graine: number) => {
      const { o } = partieDuTour(graine);
      for (let i = 0; i < 2; i++) auSiege(o, 'resoudreLeTour');
      return o;
    };
    const o = jouer(ENTREES.graine);
    const autre = jouer(ENTREES.graine);
    try {
      expect(faitsDuTour(autre)).toEqual(faitsDuTour(o));
      const save = lireSave(JSON.stringify(snapshotSave(o.partie.etat(), '2026-12-03T00:00:00.000Z')), null);
      if (typeof save === 'string') throw new Error(`save refusée : ${save}`);
      const rouverte = rouvrirLaSauvegarde(save, JEU, () => {});
      try {
        const { tourDeCampagne, compagnies } = rouverte.partie.etat();
        expect([tourDeCampagne, compagnies]).toEqual([o.partie.etat().tourDeCampagne, o.partie.etat().compagnies]);
      } finally {
        rouverte.partie.fermer();
      }
    } finally {
      o.partie.fermer();
      autre.partie.fermer();
    }
  });

  it('une save dont le tour nomme une compagnie absente est refusée', () => {
    const { o } = partieDuTour();
    try {
      const save = snapshotSave(o.partie.etat(), '2026-12-03T00:00:00.000Z');
      const tour = { ...save.data.tourDeCampagne!, ordres: { fantome: { verbe: 'tenir' } } };
      expect(lireSave(JSON.stringify({ ...save, data: { ...save.data, tourDeCampagne: tour } }), null)).toBe('sceneInvalide');
    } finally {
      o.partie.fermer();
    }
  });

  it('`resoudreLeTour` est refusé sans tour déclaré, et tant que la compagnie du groupe est sur la carte avec un membre vivant ; `partirEnVoyage` est refusé sous tour', () => {
    const scenes = [...LIEUX, 'route'].map((l) => sceneDu(l));
    const sansTour = ouvrirLeLancement(ENTREES, jeu(null), () => lancementDuProjet({ scenes, worldMap: carte(), narratif: emptyNarratif() }, [], scenes[0].id, null), () => {});
    try {
      expect(sansTour.partie.etat().tourDeCampagne).toBeNull();
      expect(refusAuSiege(sansTour, 'resoudreLeTour')).toBe(t('tour.refus.aucunTour'));
    } finally {
      sansTour.partie.fermer();
    }
    const { o } = partieDuTour(ENTREES.graine, [heros('meneur', 40, [])]);
    try {
      expect(refusAuSiege(o, 'resoudreLeTour')).toBe(t('tour.refus.groupeSurLaCarte'));
      expect(refusAuSiege(o, 'partirEnVoyage', ['route-0', 'pied'])).toBe(t('tour.refus.voyage'));
    } finally {
      o.partie.fermer();
    }
  });

  it('`resoudreLeTour` est refusé quand la marche ordonnée par un siège n’a plus de plan, en nommant la compagnie', () => {
    const { o, h } = partieDuTour();
    try {
      expect(ordonnerAuSiege(o, h, marche(2, C)).issue).toBe('appliquee');
      o.partie.etat().renvoyerLeHeros('h1');
      expect(refusAuSiege(o, 'resoudreLeTour')).toBe(t('tour.refus.ordreSansPlan', { compagnie: 'Errants' }));
    } finally {
      o.partie.fermer();
    }
  });

  it('l’ouverture et le lancement d’un projet refusent un réglage d’une durée nulle, dont la scène d’un lieu ne porte pas la rencontre, ou dont la scène de route manque ou ne la porte pas', () => {
    const ouvrir = (reglage: ReglageDuTour, scenes: Scene[]) => ouvrirAuGroupe(ENTREES, jeu(reglage), () => {}, 0, {
      campaignDoc: { scenes, startSceneId: scenes[0].id, narratif: emptyNarratif(), projet: { id: 'tour' } }, worldMap: carte(), screen: 'campaign',
    });
    const scenes = [...LIEUX, 'route'].map((l) => sceneDu(l));
    expect(() => ouvrir({ ...REGLAGE, duree: 0 }, scenes)).toThrow(ErreurDeGeste);
    expect(() => ouvrir(REGLAGE, scenes.map((s, i) => (i === 2 ? sceneDu(C, false) : s)))).toThrow(t('tour.reglage.sansRencontre', { lieu: 'Lieu 2', scene: `scene-${C}`, rencontre: REGLAGE.rencontre }));
    expect(() => ouvrir({ ...REGLAGE, sceneDeRoute: 'scene-absente' }, scenes)).toThrow(t('tour.reglage.sceneDeRouteAbsente', { scene: 'scene-absente' }));
    expect(() => ouvrir(REGLAGE, scenes.map((s) => (s.id === REGLAGE.sceneDeRoute ? sceneDu('route', false) : s)))).toThrow(t('tour.reglage.routeSansRencontre', { scene: REGLAGE.sceneDeRoute, rencontre: REGLAGE.rencontre }));
    const lancer = (reglage: ReglageDuTour) => ouvrirLeLancement(ENTREES, jeu(reglage), () => lancementDuProjet({ scenes, worldMap: carte(), narratif: emptyNarratif() }, [], scenes[0].id, null), () => {});
    expect(() => lancer({ ...REGLAGE, sceneDeRoute: 'scene-absente' }), 'jugé sur la carte et les scènes du projet lancé').toThrow(t('tour.reglage.sceneDeRouteAbsente', { scene: 'scene-absente' }));
    expect(jeuBranche(), 'la partie refusée au lancement est fermée').toBeNull();
    const o = ouvrir(REGLAGE, scenes);
    try {
      expect(o.partie.etat().tourDeCampagne).toMatchObject({ numero: 1, ordres: {}, trajets: {}, rencontres: [] });
    } finally {
      o.partie.fermer();
    }
  });
  it('une compagnie sans membre vivant ne prend pas le lieu où elle se tient seule', () => {
    const { o: posee } = partieDuTour();
    let lue: ReturnType<typeof lireSave>;
    try {
      const save = snapshotSave(posee.partie.etat(), '2026-12-03T00:00:00.000Z');
      const mort = { ...save.data, compagnies: save.data.compagnies!.map((c) => ({ ...c, reserve: c.reserve.map((m) => (m.heros.id === 'l1' ? { ...m, heros: { ...m.heros, dead: true } } : m)) })) };
      lue = lireSave(JSON.stringify({ ...save, data: mort }), null);
    } finally {
      posee.partie.fermer();
    }
    if (typeof lue === 'string') throw new Error(`save refusée : ${lue}`);
    const o = rouvrirLaSauvegarde(lue, JEU, () => {});
    try {
      auSiege(o, 'resoudreLeTour');
      expect(o.partie.etat().tourDeCampagne?.numero, 'le tour est clos').toBe(2);
      expect(tenantDe(o.partie.etat(), { lieu: E }), 'E reste sans tenant').toBeNull();
      expect(faitsDuTour(o).filter((f) => f.genre === 'prise')).toEqual([]);
    } finally {
      o.partie.fermer();
    }
  });

  it('`laisserPasserLeTemps` est refusé sous un tour déclaré, son offre comprise, l’horloge inchangée', () => {
    const { o } = partieDuTour();
    try {
      const avant = o.partie.etat().gameTime;
      expect(gesteDeLaisserPasserLeTemps(o.partie.etat(), 60).refus).toBe(t('temps.refus.sousTour'));
      expect(refusAuSiege(o, 'laisserPasserLeTemps', [60])).toBe(t('temps.refus.sousTour'));
      expect(o.partie.etat().gameTime).toBe(avant);
    } finally {
      o.partie.fermer();
    }
  });

  it('une partie neuve pose les compagnies de départ de sa carte, posées, ralliées et pilotées, aux mêmes ids à même graine ; une save rouverte ne les recrée pas', () => {
    const scenes = [...LIEUX, 'route'].map((l) => sceneDu(l));
    const lancer = () => ouvrirLeLancement(ENTREES, JEU, () => lancementDuProjet({ scenes, worldMap: carteDeDepart(), narratif: emptyNarratif() }, [], scenes[0].id, null), () => {});
    const ouvrir = () => ouvrirAuGroupe(ENTREES, JEU, () => {}, 0, {
      campaignDoc: { scenes, startSceneId: scenes[0].id, narratif: emptyNarratif(), projet: { id: 'tour' } }, worldMap: carteDeDepart(), screen: 'campaign',
    });
    const departs = (o: { partie: { etat: () => { compagnies: readonly { id: string; label: string; position: unknown; faction?: string; pilotage?: { profil: string } }[]; compagnieDuGroupe: string } } }) => {
      const { compagnies, compagnieDuGroupe } = o.partie.etat();
      return compagnies.filter((c) => c.id !== compagnieDuGroupe).map(({ label, position, faction, pilotage }) => ({ label, position, faction, profil: pilotage?.profil }));
    };
    const attendues = [
      { label: 'Guilde 1', position: { lieu: B }, faction: GUILDE, profil: 'conquerants' },
      { label: 'Guilde 2', position: { lieu: B }, faction: GUILDE, profil: 'conquerants' },
      { label: 'Ligue 1', position: { lieu: E }, faction: LIGUE, profil: 'conquerants' },
    ];
    const [o, autre, parLaCarte] = [lancer(), lancer(), ouvrir()];
    let rouverte: ReturnType<typeof rouvrirLaSauvegarde> | null = null;
    try {
      expect(departs(o), 'au lancement du projet').toEqual(attendues);
      expect(departs(parLaCarte), 'à l’ouverture sur la carte').toEqual(attendues);
      expect(autre.partie.etat().compagnies, 'les mêmes ids à même graine').toEqual(o.partie.etat().compagnies);
      const save = lireSave(JSON.stringify(snapshotSave(o.partie.etat(), '2026-12-03T00:00:00.000Z')), null);
      if (typeof save === 'string') throw new Error(`save refusée : ${save}`);
      rouverte = rouvrirLaSauvegarde(save, JEU, () => {});
      expect(rouverte.partie.etat().compagnies, 'la save rouverte garde ses compagnies, sans les recréer').toEqual(o.partie.etat().compagnies);
    } finally {
      for (const p of [o, autre, parLaCarte]) p.partie.fermer();
      rouverte?.partie.fermer();
    }
  });

  it('l’ouverture refuse une compagnie de départ d’un profil que le jeu ne déclare pas, en nommant le lieu et le profil', () => {
    const scenes = [...LIEUX, 'route'].map((l) => sceneDu(l));
    const refus = t('tour.depart.profilInconnu', { lieu: 'Lieu 1', compagnie: 'Guilde 1', profil: 'inconnu' });
    expect(() => ouvrirAuGroupe(ENTREES, JEU, () => {}, 0, {
      campaignDoc: { scenes, startSceneId: scenes[0].id, narratif: emptyNarratif(), projet: { id: 'tour' } }, worldMap: carteDeDepart('inconnu'), screen: 'campaign',
    })).toThrow(refus);
    expect(jeuBranche(), 'la partie refusée à l’ouverture est fermée').toBeNull();
    expect(() => ouvrirLeLancement(ENTREES, JEU, () => lancementDuProjet({ scenes, worldMap: carteDeDepart('inconnu'), narratif: emptyNarratif() }, [], scenes[0].id, null), () => {})).toThrow(refus);
    expect(jeuBranche(), 'la partie refusée au lancement est fermée').toBeNull();
  });

  it('une scène dont un déclencheur met une compagnie en route (`deplacerCompagnie` vers `null`) se lance', () => {
    const sortie = [{ id: 'sortie', rect: { x: 5, y: 5, w: 1, h: 1 }, once: true, flow: { kind: 'effet', effet: { type: 'ops', ops: [{ op: 'deplacerCompagnie', vers: null }] } } }] as Parameters<typeof buildScene>[0]['triggers'];
    const scenes = [...LIEUX, 'route'].map((l) => sceneDu(l, true, l === A ? sortie : []));
    const o = ouvrirLeLancement(ENTREES, JEU, () => lancementDuProjet({ scenes, worldMap: carte(), narratif: emptyNarratif() }, [], scenes[0].id, null), () => {});
    try {
      expect(o.lancement.issue).toBe('appliquee');
    } finally {
      o.partie.fermer();
    }
  });
});

const [X, Y, P, Q] = ['x', 'y', 'p', 'q'].map((id) => lieuDeTest(`chemin-${id}`));
const XY = 'route-xy';

/** X, tenu par la guilde, et Y, tenu par la ligue, reliés par la route `XY` de `km` km à pied ; 8 h de route par jour. */
const carteDuChemin = (km: number): WorldMap => ({
  id: 'carte-du-chemin', label: 'Carte du chemin', params: { hoursPerDay: 8 },
  places: [
    { id: X, label: 'Lieu X', pos: { x: 0, y: 0 }, scene: { id: `scene-${X}` }, tenant: { faction: { id: GUILDE } } },
    { id: Y, label: 'Lieu Y', pos: { x: 10, y: 0 }, scene: { id: `scene-${Y}` }, tenant: { faction: { id: LIGUE } } },
  ],
  routes: [{ id: XY, a: { id: X }, b: { id: Y }, km, modes: ['pied'] }],
});

/** La partie lancée sur la carte `carte`, le groupe vide. */
const lancerSur = (carte: WorldMap) => {
  const scenes = [...carte.places.map((p) => p.id), 'route'].map((l) => sceneDu(l));
  return ouvrirLeLancement(ENTREES, JEU, () => lancementDuProjet({ scenes, worldMap: carte, narratif: emptyNarratif() }, [], scenes[0].id, null), () => {});
};

/** La partie `o` rouverte par sa sauvegarde, le Mouvement de chaque membre nommé par `mouvements` posé, et un lest de
 *  l'Encombrement que nomme `lests` porté par chaque membre qu'il nomme ; `o` fermée. */
function avecLesMouvements(o: PartieOuverte, mouvements: Record<string, number>, lests: Record<string, number> = {}): PartieAuGroupe {
  let lue: ReturnType<typeof lireSave>;
  try {
    const save = snapshotSave(o.partie.etat(), '2026-12-03T00:00:00.000Z');
    const lester = (h: Combatant): Combatant => (h.id in lests ? { ...h, items: [...h.items ?? [], { uid: 'lest', label: 'lest', kind: 'misc', qualities: [], enc: lests[h.id], equipped: false }] } : h);
    const compagnies = save.data.compagnies!.map((c) => ({ ...c, reserve: c.reserve.map((m) => ({ ...m, heros: lester(m.heros.id in mouvements ? { ...m.heros, movement: mouvements[m.heros.id] } : m.heros) })) }));
    lue = lireSave(JSON.stringify({ ...save, data: { ...save.data, compagnies } }), null);
  } finally {
    o.partie.fermer();
  }
  if (typeof lue === 'string') throw new Error(`save refusée : ${lue}`);
  return rouvrirLaSauvegarde(lue, JEU, () => {});
}

/** L'ordre de marcher par `XY` vers `vers`, à l'allure `heuresParJour` si elle est donnée. */
const parXY = (vers: string, heuresParJour?: number): OrdreDeCampagne =>
  ({ verbe: 'deplacer', route: XY, vers: { lieu: vers as never }, ...(heuresParJour === undefined ? {} : { heuresParJour }) });

describe('les compagnies en chemin (MyEdO/game#5585 ; plan § 3.13, § 3.14)', () => {
  it('deux compagnies hostiles en sens inverse se rencontrent sur la route au tour où elles se croisent en marche réelle : 40 km à 4 et 2 km/h, 8 h par jour, tour de 480 min, croisement au tour 1 (la lecture linéaire le mettrait au tour 3)', () => {
    const o = lancerSur(carteDuChemin(40));
    const a = poser(o, 'Guilde', 'ga', X, GUILDE, false);
    const b = poser(o, 'Ligue', 'lb', Y, LIGUE, false);
    const r = avecLesMouvements(o, { ga: 4, lb: 2 });
    try {
      const { debut } = r.partie.etat().tourDeCampagne!;
      expect(ordonnerAuSiege(r, a, parXY(Y)).issue).toBe('appliquee');
      expect(ordonnerAuSiege(r, b, parXY(X)).issue).toBe('appliquee');
      auSiege(r, 'resoudreLeTour');
      const tour = r.partie.etat().tourDeCampagne!;
      expect(tour.trajets, 'la marche lue au devis du départ').toEqual({
        [a]: { route: XY, depuis: { lieu: X }, vers: { lieu: Y }, depart: debut, heures: 10, H: 8, arrivee: debut + 1440 + 120, aConfronterDepuis: debut },
        [b]: { route: XY, depuis: { lieu: Y }, vers: { lieu: X }, depart: debut, heures: 20, H: 8, arrivee: debut + 2 * 1440 + 240, aConfronterDepuis: debut },
      });
      expect(tour).toMatchObject({ numero: 1, rencontres: [{ route: XY, camps: [[a], [b]] }] });
      expect(faitsDuTour(r).find((f) => f.genre === 'rencontre'), 'la rencontre désigne la route par ses deux lieux')
        .toEqual({ genre: 'rencontre', numero: 1, route: [{ id: X, nom: 'Lieu X' }, { id: Y, nom: 'Lieu Y' }], camps: [[{ id: a, nom: 'Guilde' }], [{ id: b, nom: 'Ligue' }]] });
    } finally {
      r.partie.fermer();
    }
  });

  it('trois compagnies sur une route, deux de la guilde et une de la ligue en sens inverse : une rencontre, deux camps, le croisement plus tardif de la guilde lente compris', () => {
    const o = lancerSur(carteDuChemin(8));
    const g1 = poser(o, 'Guilde 1', 'ga', X, GUILDE, false);
    const g2 = poser(o, 'Guilde 2', 'gb', X, GUILDE, false);
    const l = poser(o, 'Ligue', 'lc', Y, LIGUE, false);
    const r = avecLesMouvements(o, { ga: 4, gb: 2, lc: 4 });
    try {
      for (const [id, vers] of [[g1, Y], [g2, Y], [l, X]] as const) expect(ordonnerAuSiege(r, id, parXY(vers)).issue).toBe('appliquee');
      auSiege(r, 'resoudreLeTour');
      expect(r.partie.etat().tourDeCampagne!.rencontres).toEqual([{ route: XY, camps: [[g1, g2], [l]] }]);
      expect([ou(r, g1), ou(r, g2), ou(r, l)], 'qui se bat en chemin n’arrive pas ce tour').toEqual([null, null, null]);
    } finally {
      r.partie.fermer();
    }
  });

  it('le vaincu rebrousse chemin, sans prise : il arrive où ses heures marchées doublent, le vainqueur au tour suivant, et la collision de lieu le range avec sa faction postée là contre le vainqueur ; la graine de la rencontre de route lui est propre', () => {
    const o = lancerSur(carteDuChemin(8));
    const a = poser(o, 'Guilde', 'ga', X, GUILDE, false);
    const b = poser(o, 'Ligue', 'lb', Y, LIGUE, false);
    const posee = poser(o, 'Ligue postée', 'lc', Y, LIGUE, false);
    const r = avecLesMouvements(o, { ga: 4, lb: 2 });
    try {
      const { debut } = r.partie.etat().tourDeCampagne!;
      expect(ordonnerAuSiege(r, a, parXY(Y)).issue).toBe('appliquee');
      expect(ordonnerAuSiege(r, b, parXY(X)).issue).toBe('appliquee');
      auSiege(r, 'resoudreLeTour');
      const { graine, numero, rencontres } = r.partie.etat().tourDeCampagne!;
      expect(rencontres).toEqual([{ route: XY, camps: [[a], [b]] }]);
      const derivee = partieDeLaRencontre(snapshotSave(r.partie.etat(), '2026-12-03T00:00:00.000Z'));
      expect(derivee.tirage, 'la graine de la route').toBe(fluxDerive(graine, numero, 'en-chemin', XY).graine());
      expect(derivee.tirage, 'distincte de celle d’un lieu de même id').not.toBe(fluxDerive(graine, numero, XY).graine());
      const tenants = [tenantDe(r.partie.etat(), { lieu: X }), tenantDe(r.partie.etat(), { lieu: Y })];
      expect(r.partie.rendreLaRencontre(rapportDeLaRencontre(r.partie.etat(), 'victoire')).issue).toBe('appliquee');
      const tour = r.partie.etat().tourDeCampagne!;
      // Croisement à la 80e minute (2 h et 4 h de marche) : la Ligue a marché 4/3 h, elle arrive quand elle en a marché 8/3.
      expect(tour.trajets[b], 'le vaincu rebrousse chemin, à confronter depuis la rencontre').toEqual({ route: XY, depuis: { lieu: X }, vers: { lieu: Y }, depart: debut, heures: 4, H: 8, arrivee: debut + 160, aConfronterDepuis: debut + 80 });
      expect(tour.trajets[a], 'le vainqueur poursuit sa marche, à confronter depuis la fin du tour').toEqual({ route: XY, depuis: { lieu: X }, vers: { lieu: Y }, depart: debut, heures: 2, H: 8, arrivee: debut + 120, aConfronterDepuis: debut + REGLAGE.duree });
      expect(tour.numero, 'le tour est clos').toBe(2);
      expect([tenantDe(r.partie.etat(), { lieu: X }), tenantDe(r.partie.etat(), { lieu: Y })], 'aucune prise sur une route').toEqual(tenants);
      expect(faitsDuTour(r).filter((f) => f.genre === 'prise')).toEqual([]);
      expect(faitsDuTour(r).find((f) => f.genre === 'issue')).toEqual({ genre: 'issue', numero: 1, route: [{ id: X, nom: 'Lieu X' }, { id: Y, nom: 'Lieu Y' }], vainqueurs: [{ id: a, nom: 'Guilde' }] });
      auSiege(r, 'resoudreLeTour');
      expect([ou(r, a), ou(r, b)], 'au tour suivant, tous deux à Y').toEqual([Y, Y]);
      expect(r.partie.etat().tourDeCampagne!.rencontres).toEqual([{ lieu: { lieu: Y }, camps: [[a], [b, posee]] }]);
    } finally {
      r.partie.fermer();
    }
  });

  it('un croisement né d’une retraite se confronte à la clôture suivante, à sa minute : 12 km, la guilde A à 4 km/h bat la ligue B à 2 km/h à la 120e minute ; B rebrousse et croise à la 160e la guilde C, partie de Y à 1 km/h ; B et C se rencontrent au tour 2', () => {
    const o = lancerSur(carteDuChemin(12));
    const a = poser(o, 'Guilde A', 'ga', X, GUILDE, false);
    const b = poser(o, 'Ligue B', 'lb', Y, LIGUE, false);
    const c = poser(o, 'Guilde C', 'gc', Y, GUILDE, false);
    const r = avecLesMouvements(o, { ga: 4, lb: 2, gc: 1 });
    try {
      const { debut } = r.partie.etat().tourDeCampagne!;
      for (const [id, vers] of [[a, Y], [b, X], [c, X]] as const) expect(ordonnerAuSiege(r, id, parXY(vers)).issue).toBe('appliquee');
      auSiege(r, 'resoudreLeTour');
      expect(r.partie.etat().tourDeCampagne!.rencontres).toEqual([{ route: XY, camps: [[a], [b]] }]);
      expect(r.partie.rendreLaRencontre(rapportDeLaRencontre(r.partie.etat(), 'victoire')).issue).toBe('appliquee');
      expect(r.partie.etat().tourDeCampagne!.trajets[b], 'B rebrousse, à confronter depuis la 120e minute')
        .toEqual({ route: XY, depuis: { lieu: X }, vers: { lieu: Y }, depart: debut, heures: 6, H: 8, arrivee: debut + 240, aConfronterDepuis: debut + 120 });
      auSiege(r, 'resoudreLeTour');
      expect(r.partie.etat().tourDeCampagne).toMatchObject({ numero: 2, rencontres: [{ route: XY, camps: [[b], [c]] }] });
      expect(ou(r, b), 'B se bat en chemin au lieu d’arriver').toBeNull();
    } finally {
      r.partie.fermer();
    }
  });

  it('deux compagnies hostiles parties du même lieu, l’une de son auberge, marchent dans le même sens : aucun croisement, elles arrivent et se rencontrent au lieu', () => {
    const auberge = etablissementDeTest('auberge-du-chemin');
    const carte = carteDuChemin(12);
    const o = lancerSur({ ...carte, places: carte.places.map((p) => (p.id === X ? { ...p, services: [{ id: auberge, kind: { id: 'auberge' as never } }] } : p)) });
    const a = poser(o, 'Guilde', 'ga', X, GUILDE, false);
    jouerLesOps(o, { op: 'deplacerCompagnie', compagnie: { id: a }, vers: { lieu: { id: X }, etablissement: { id: auberge } } } as GameOp);
    const b = poser(o, 'Ligue', 'lb', X, LIGUE, false);
    const r = avecLesMouvements(o, { ga: 4, lb: 4 });
    try {
      expect(compagnieParId(r.partie.etat(), a)?.position).toEqual({ lieu: X, etablissement: auberge });
      for (const id of [a, b]) expect(ordonnerAuSiege(r, id, parXY(Y)).issue).toBe('appliquee');
      auSiege(r, 'resoudreLeTour');
      expect(r.partie.etat().tourDeCampagne!.rencontres).toEqual([{ lieu: { lieu: Y }, camps: [[a], [b]] }]);
    } finally {
      r.partie.fermer();
    }
  });

  it('les rencontres de route précèdent celles de lieu, dans `rencontres` comme au journal', () => {
    const o = lancerSur(carteDuChemin(40));
    const a = poser(o, 'Guilde', 'ga', X, GUILDE, false);
    const b = poser(o, 'Ligue', 'lb', Y, LIGUE, false);
    const g = poser(o, 'Guilde postée', 'gc', Y, GUILDE, false);
    const l = poser(o, 'Ligue postée', 'ld', Y, LIGUE, false);
    const r = avecLesMouvements(o, { ga: 4, lb: 2 });
    try {
      expect(ordonnerAuSiege(r, a, parXY(Y)).issue).toBe('appliquee');
      expect(ordonnerAuSiege(r, b, parXY(X)).issue).toBe('appliquee');
      auSiege(r, 'resoudreLeTour');
      expect(r.partie.etat().tourDeCampagne!.rencontres).toEqual([{ route: XY, camps: [[a], [b]] }, { lieu: { lieu: Y }, camps: [[g], [l]] }]);
      expect(faitsDuTour(r).flatMap((f) => (f.genre === 'rencontre' ? ['route' in f ? 'route' : 'lieu'] : []))).toEqual(['route', 'lieu']);
    } finally {
      r.partie.fermer();
    }
  });

  it('la save d’une rencontre en chemin se relit et se rouvre à l’identique ; elle refuse une route inconnue, un trajet qui arrive avant son départ, parti après le début du tour, à confronter d’avant son départ, ou hors des bouts de sa route', () => {
    const o = lancerSur(carteDuChemin(8));
    const a = poser(o, 'Guilde', 'ga', X, GUILDE, false);
    const b = poser(o, 'Ligue', 'lb', Y, LIGUE, false);
    const r = avecLesMouvements(o, { ga: 4, lb: 2 });
    let rouverte: PartieAuGroupe | null = null;
    try {
      expect(ordonnerAuSiege(r, a, parXY(Y)).issue).toBe('appliquee');
      expect(ordonnerAuSiege(r, b, parXY(X)).issue).toBe('appliquee');
      auSiege(r, 'resoudreLeTour');
      const save = snapshotSave(r.partie.etat(), '2026-12-03T00:00:00.000Z');
      const tour = save.data.tourDeCampagne!;
      expect(tour.rencontres).toEqual([{ route: XY, camps: [[a], [b]] }]);
      const lire = (t: unknown) => lireSave(JSON.stringify({ ...save, data: { ...save.data, tourDeCampagne: t } }), null);
      const lue = lire(tour);
      if (typeof lue === 'string') throw new Error(`save refusée : ${lue}`);
      rouverte = rouvrirLaSauvegarde(lue, JEU, () => {});
      expect(rouverte.partie.etat().tourDeCampagne).toEqual(r.partie.etat().tourDeCampagne);
      const trajet = tour.trajets[a]!;
      const avecLeTrajet = (change: Partial<typeof trajet>) => lire({ ...tour, trajets: { ...tour.trajets, [a]: { ...trajet, ...change } } });
      expect(lire({ ...tour, rencontres: [{ route: 'route-fantome', camps: tour.rencontres[0].camps }] }), 'route inconnue').toBe('sceneInvalide');
      expect(avecLeTrajet({ arrivee: trajet.depart }), 'arrivée au départ').toBe('sceneInvalide');
      expect(avecLeTrajet({ depart: tour.debut + 1 }), 'parti après le début du tour').toBe('sceneInvalide');
      expect(avecLeTrajet({ aConfronterDepuis: trajet.depart - 1 }), 'à confronter d’avant son départ').toBe('sceneInvalide');
      expect(avecLeTrajet({ depuis: { lieu: Y } }), 'hors des bouts de sa route').toBe('sceneInvalide');
    } finally {
      r.partie.fermer();
      rouverte?.partie.fermer();
    }
  });

  it('la save refuse un ordre de marche à une allure au-delà du plafond de la carte de la save (MyEdO/game#5803)', () => {
    const o = lancerSur(carteDuChemin(8));
    const a = poser(o, 'Guilde', 'ga', X, GUILDE, false);
    const r = avecLesMouvements(o, { ga: 4 });
    try {
      expect(ordonnerAuSiege(r, a, parXY(Y, 10)).issue).toBe('appliquee');
      const save = snapshotSave(r.partie.etat(), '2026-12-03T00:00:00.000Z');
      const tour = save.data.tourDeCampagne!;
      const avecLAllure = (heuresParJour: number) =>
        lireSave(JSON.stringify({ ...save, data: { ...save.data, tourDeCampagne: { ...tour, ordres: { ...tour.ordres, [a]: { ...tour.ordres[a], heuresParJour } } } } }), null);
      expect(typeof avecLAllure(10), 'au plafond de la carte').toBe('object');
      expect(avecLAllure(11), 'au-delà du plafond de la carte').toBe('sceneInvalide');
    } finally {
      r.partie.fermer();
    }
  });

  it('une compagnie de l’IA d’un lieu sans route à pied reçoit son ordre par la route de la barge et arrive', () => {
    const carte: WorldMap = {
      id: 'carte-du-fleuve', label: 'Carte du fleuve',
      places: [
        { id: P, label: 'Lieu P', pos: { x: 0, y: 0 }, scene: { id: `scene-${P}` }, tenant: { faction: { id: GUILDE } } },
        { id: Q, label: 'Lieu Q', pos: { x: 10, y: 0 }, scene: { id: `scene-${Q}` } },
      ],
      routes: [{ id: 'route-pq', a: { id: P }, b: { id: Q }, km: 12, modes: ['barge-fluviale'], river: true }],
    };
    const o = lancerSur(carte);
    try {
      const c = poser(o, 'Guilde', 'ga', P, GUILDE);
      for (let i = 0; i < 10 && ou(o, c) !== Q; i++) auSiege(o, 'resoudreLeTour');
      expect(faitsDuTour(o).find((f) => f.genre === 'ordre'), 'l’ordre de l’IA par la barge').toMatchObject({ numero: 1, compagnie: { id: c }, vers: { id: Q } });
      expect(ou(o, c), 'arrivée').toBe(Q);
    } finally {
      o.partie.fermer();
    }
  });
});

/** La chaîne X-Y de `carteDuChemin`, à la base de 6 h de route par jour et au plafond de 10 de marche forcée du jeu. */
const carteDeBase = (km: number): WorldMap => ({ ...carteDuChemin(km), params: {} });

/** Les lignes de fatigue de marche du journal de `o` pour le héros `h` : sa Fatigue d'Encombrement et son Test de marche
 *  forcée, sans les lignes du camp de sa compagnie (plan § 3.17, « Le camp »). */
const lignesDe = (o: PartieAuGroupe, h: Combatant): string[] => {
  const deMarche = new Set([ligneDeMarche(h, null), ...[1, 2].map((n) => ligneDeMarche(h, n)),
    ...Array.from({ length: 10 }, (_, i) => t('trv.fatigue', { name: nomDe(h), n: i + 1 }))]);
  return o.partie.etat().journal.flatMap((e) => (e.sorte === 'ligne' && deMarche.has(e.texte) ? [e.texte] : []));
};
/** Les Exténué que le camp de sa compagnie a posés au héros `h` dans la partie `o`, faits de l'échec au Test de
 *  Résistance du campement. */
const extenueDuCamp = (o: PartieAuGroupe, h: Combatant): number =>
  o.partie.etat().journal.reduce((n, e) => n + (e.sorte === 'fait' && e.fait.genre === 'etat' && e.fait.cible === h.id && e.fait.id === 'extenue' ? e.fait.valeur : 0), 0);
/** Les Exténué que la marche forcée a donnés au héros `h`, lus à sa ligne de Test parmi `lignes` (`ligneDeMarche`). */
const extenueDeMarche = (h: Combatant, lignes: readonly string[]): number => [1, 2].find((n) => lignes.includes(ligneDeMarche(h, n))) ?? 0;
/** Le membre `id` de la partie `o`. */
const membre = (o: PartieAuGroupe, id: string): Combatant => garanti(herosPlaces(o.partie.etat()).find((h) => h.id === id), id, 'membre');
/** Ce que la fatigue de marche doit au héros `h` avant la marche : sa Fatigue d'Encombrement, ses Exténué, s'il est
 *  Surchargé. */
const avantLaMarche = (h: Combatant) => ({ fatigue: encumbrancePenalties(h).travelFatigue, extenue: stacks(h, 'extenue'), surcharge: encumbrancePenalties(h).tier > 0 });
/** La ligne de marche forcée du héros `h` : son succès (`n` nul), ou son échec qui lui donne `n` Exténué. */
const ligneDeMarche = (h: Combatant, n: number | null): string => (n === null ? t('trv.forcedMarchOk', { name: nomDe(h) })
  : t('trv.forcedMarchFail', { name: nomDe(h), n, over: n > 1 ? t('trv.fragOverloaded') : '' }));

describe('l’allure et la fatigue de marche des compagnies (MyEdO/game#5803 ; plan § 3.17)', () => {
  it('à 8 h par jour (profil de l’IA) sur une carte à 6 h de base, la première tranche de 40 km à pied donne à chaque membre la Fatigue d’Encombrement s’il est Encombré et un Test de marche forcée, une fois', () => {
    const o = lancerSur(carteDeBase(40));
    const c = poserSous(o, 'Marcheurs', ['ma', 'mb'], X, GUILDE, 'marcheurs');
    const r = avecLesMouvements(o, { ma: 4, mb: 4 }, { ma: 10 });
    try {
      const avant = { ma: avantLaMarche(membre(r, 'ma')), mb: avantLaMarche(membre(r, 'mb')) };
      expect([avant.ma.fatigue > 0, avant.mb.fatigue], 'ma est Encombré, mb ne l’est pas').toEqual([true, 0]);
      auSiege(r, 'resoudreLeTour');
      expect(r.partie.etat().tourDeCampagne!.trajets[c]?.H, 'l’allure du profil').toBe(8);
      for (const id of ['ma', 'mb'] as const) {
        const h = membre(r, id);
        const fatigue = avant[id].fatigue > 0 ? [t('trv.fatigue', { name: nomDe(h), n: avant[id].fatigue })] : [];
        const gagnes = extenueDeMarche(h, lignesDe(r, h));
        expect([0, avant[id].surcharge ? 2 : 1], `${id} : Exténué de la marche forcée`).toContain(gagnes);
        expect(lignesDe(r, h), `${id} : sa fatigue, puis son Test`).toEqual([...fatigue, ligneDeMarche(h, gagnes || null)]);
        expect(stacks(h, 'extenue'), `${id} : la marche et le camp, rien d'autre`).toBe(avant[id].extenue + avant[id].fatigue + gagnes + extenueDuCamp(r, h));
      }
      const lignes = lignesDe(r, membre(r, 'mb'));
      auSiege(r, 'resoudreLeTour');
      expect(lignesDe(r, membre(r, 'mb')), 'la tranche n’est jugée qu’une fois').toEqual(lignes);
    } finally {
      r.partie.fermer();
    }
  });

  it('à l’allure de base (profil sans allure), la tranche de 6 h donne la Fatigue d’Encombrement, sans Test', () => {
    const o = lancerSur(carteDeBase(40));
    const c = poserSous(o, 'Conquérants', ['ma', 'mb'], X, GUILDE, 'conquerants');
    const r = avecLesMouvements(o, { ma: 4, mb: 4 }, { ma: 10 });
    try {
      const avant = avantLaMarche(membre(r, 'ma'));
      auSiege(r, 'resoudreLeTour');
      expect(r.partie.etat().tourDeCampagne!.trajets[c]?.H).toBe(6);
      const ma = membre(r, 'ma');
      expect(lignesDe(r, ma)).toEqual([t('trv.fatigue', { name: nomDe(ma), n: avant.fatigue })]);
      expect(stacks(ma, 'extenue')).toBe(avant.extenue + avant.fatigue + extenueDuCamp(r, ma));
      expect(lignesDe(r, membre(r, 'mb'))).toEqual([]);
    } finally {
      r.partie.fermer();
    }
  });

  it('le vaincu qui rebrousse chemin est jugé sur ses heures réellement marchées, une fois, après la rencontre : 18 km à 8 h par jour, croisement à la 3e heure, 6 h marchées, la Fatigue d’Encombrement sans Test', () => {
    const o = lancerSur(carteDeBase(18));
    const a = poser(o, 'Guilde', 'ga', X, GUILDE, false);
    const b = poser(o, 'Ligue', 'lb', Y, LIGUE, false);
    const r = avecLesMouvements(o, { ga: 4, lb: 2 }, { lb: 10 });
    try {
      const { debut } = r.partie.etat().tourDeCampagne!;
      const avant = avantLaMarche(membre(r, 'lb'));
      expect(avant.fatigue).toBeGreaterThan(0);
      expect(ordonnerAuSiege(r, a, parXY(Y, 8)).issue).toBe('appliquee');
      expect(ordonnerAuSiege(r, b, parXY(X, 8)).issue).toBe('appliquee');
      auSiege(r, 'resoudreLeTour');
      const lb = membre(r, 'lb');
      expect(lignesDe(r, lb), 'retenu par la rencontre, il n’est pas jugé à la clôture').toEqual([]);
      expect(r.partie.rendreLaRencontre(rapportDeLaRencontre(r.partie.etat(), 'victoire')).issue).toBe('appliquee');
      expect(r.partie.etat().tourDeCampagne!.trajets[b]).toMatchObject({ H: 8, arrivee: debut + 360 });
      const fatigue = [t('trv.fatigue', { name: nomDe(lb), n: avant.fatigue })];
      expect(lignesDe(r, lb), '6 h marchées : la base atteinte, non passée').toEqual(fatigue);
      auSiege(r, 'resoudreLeTour');
      expect(lignesDe(r, lb), 'à son arrivée, rien ne se rejuge').toEqual(fatigue);
    } finally {
      r.partie.fermer();
    }
  });

  it('l’allure d’un ordre est un entier de 1 au plafond de marche forcée de la carte : 11 h refusées sous 10, 8 h admises et portées par le trajet', () => {
    const o = lancerSur(carteDeBase(40));
    const a = poser(o, 'Guilde', 'ga', X, GUILDE, false);
    const r = avecLesMouvements(o, { ga: 4 });
    try {
      for (const heuresParJour of [11, 0, 7.5]) {
        expect(refusAuSiege(r, 'ordonner', [a, parXY(Y, heuresParJour)]), `${heuresParJour} h`).toBe(t('tour.refus.allure', { heures: heuresParJour, max: 10 }));
      }
      expect(ordonnerAuSiege(r, a, parXY(Y, 8)).issue).toBe('appliquee');
      auSiege(r, 'resoudreLeTour');
      expect(r.partie.etat().tourDeCampagne!.trajets[a]?.H).toBe(8);
    } finally {
      r.partie.fermer();
    }
  });

  it('en barge, aucune fatigue de marche : l’allure de l’ordre est ignorée, le trajet va à la cadence du véhicule', () => {
    const carte: WorldMap = {
      id: 'carte-du-fleuve', label: 'Carte du fleuve',
      places: [
        { id: P, label: 'Lieu P', pos: { x: 0, y: 0 }, scene: { id: `scene-${P}` }, tenant: { faction: { id: GUILDE } } },
        { id: Q, label: 'Lieu Q', pos: { x: 10, y: 0 }, scene: { id: `scene-${Q}` } },
      ],
      routes: [{ id: 'route-pq', a: { id: P }, b: { id: Q }, km: 120, modes: ['barge-fluviale'], river: true }],
    };
    const o = lancerSur(carte);
    const c = poser(o, 'Guilde', 'ga', P, GUILDE, false);
    const r = avecLesMouvements(o, {}, { ga: 10 });
    try {
      const avant = avantLaMarche(membre(r, 'ga'));
      expect(avant.fatigue).toBeGreaterThan(0);
      expect(ordonnerAuSiege(r, c, { verbe: 'deplacer', route: 'route-pq', vers: { lieu: Q as never }, heuresParJour: 8 }).issue).toBe('appliquee');
      auSiege(r, 'resoudreLeTour');
      expect(r.partie.etat().tourDeCampagne!.trajets[c]?.H).toBe(6);
      expect(lignesDe(r, membre(r, 'ga'))).toEqual([]);
      expect(stacks(membre(r, 'ga'), 'extenue')).toBe(avant.extenue + extenueDuCamp(r, membre(r, 'ga')));
    } finally {
      r.partie.fermer();
    }
  });
});
