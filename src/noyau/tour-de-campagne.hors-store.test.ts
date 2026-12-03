/**
 * LE TOUR DE CAMPAGNE À ZÉRO SIÈGE (MyEdO/game#5753, #5695 ; plan `docs/plans/2026-12-03-tour-de-campagne.md` § 3) : une
 * partie d'un jeu qui déclare un réglage s'ouvre au tour 1 ; trois compagnies de l'IA de deux factions hostiles donnent
 * leurs ordres (`conquerir`), partent, arrivent, et se rencontrent au troisième tour, révélé en attente ; le siège de l'hôte
 * ordonne une compagnie non pilotée, jamais une pilotée ; la sauvegarde du tour révélé se rouvre à l'identique ; la même
 * graine rejoue les mêmes ordres.
 *
 * Carte et scènes CONSTRUITES ; factions de fixture posées par la bibliothèque de l'hôte (`factionsDeTest.testkit.ts`), la
 * guilde hostile à la ligue. Compagnies posées et ralliées par les ops du monde d'un Flow de scène (plan § 3.2).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ouvrirAuGroupe, ouvrirLeLancement, rouvrirLaSauvegarde, ErreurDeGeste, type JeuOuvert, type PartieOuverte } from '../hote/partie';
import { envoyerLIntention, gesteDuVerbe, intentionDuGeste, SANS_PISTE } from '../hote/geste';
import { bibliothequeDeLHote, remplacerLaBibliotheque } from '../hote/catalogue';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import { GUILDE, LIGUE, LIVRE_DES_FACTIONS } from '../engine/factionsDeTest.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { buildScene } from './mapSpec';
import { lancementDuProjet } from './lancementDeScenario';
import { engage } from './creation/engagement.testkit';
import { heros } from './herosDeRencontre.testkit';
import { emptyNarratif } from './monde/campaignNarratif';
import { lireSave, snapshotSave } from './persistance/save';
import { compagnieParId } from './compagnies';
import { intentAllowedFor } from './netOwnership';
import { t } from '../i18n';
import type { GameOp } from '../engine/ops';
import type { Combatant } from '../engine/types';
import type { FaitDuTour } from '../engine/journal';
import type { WorldMap } from './worldMap';
import type { Scene } from './monde/scene';
import type { OrdreDeCampagne, ReglageDuTour } from './tourDeCampagne';
import type { ProfilDeCompagnie } from './profilsDeCompagnie';
import type { Id } from '../data/schemas/grammaire/ref';

const [A, B, C, D, E] = ['a', 'b', 'c', 'd', 'e'].map((id) => lieuDeTest(`tour-${id}`));
const LIEUX = [A, B, C, D, E];
const REGLAGE: ReglageDuTour = { duree: 480, rencontre: 'rencontre' };
const ENTREES = { graine: 5753, regles: {}, cadence: 'auto', desFixes: false } as const;
/** Le profil des conquérants : la période passe la partie, le pilote ne recrute pas pendant les tours. */
const CONQUERANTS: ProfilDeCompagnie = {
  effectif: 1, recrues: [{ carriere: 'soldat' as Id<'career'>, budget: { px: 0, argent: { gold: 0, silver: 0, brass: 0 } } }],
  periode: 10_000_000, recompense: { bareme: 'seance/bonne' }, ordres: { cible: 'conquerir' },
};
const jeu = (reglageDuTour: ReglageDuTour | null): JeuOuvert => ({
  tailleDuGroupe: 4, formatDuContenu: null, successionDuPatron: null, tientUneReserve: false, richesseDeDepartDeCompagnie: null,
  profilsDeCompagnie: { conquerants: CONQUERANTS }, reglageDuTour, composition: { regles: {} },
});
const JEU = jeu(REGLAGE);

/** La scène du lieu `lieu` : la rencontre du réglage, son adversaire ancré au point d'entrée `adverse`, si `rencontre`. */
const sceneDu = (lieu: string, rencontre = true): Scene => buildScene({
  id: `scene-${lieu}`, label: lieu, size: [8, 8], terrain: 'herbe', heroStart: [1, 1], ambientLight: 'jour', entryPoints: { adverse: [6, 6] },
  encounters: rencontre ? [{ id: REGLAGE.rencontre, adversaire: { id: 'adverse' } }] : [],
});

/** La chaîne A-B-C-D-E, 4 km à pied d'un lieu au suivant ; A à D tenus par la guilde, E par personne. */
const carte = (): WorldMap => ({
  id: 'carte-du-tour', label: 'Carte du tour',
  places: LIEUX.map((id, i) => ({ id, label: `Lieu ${i}`, pos: { x: i * 10, y: 0 }, scene: { id: `scene-${id}` }, ...(id === E ? {} : { tenant: { faction: { id: GUILDE } } }) })),
  routes: LIEUX.slice(1).map((id, i) => ({ id: `route-${i}`, a: { id: LIEUX[i] }, b: { id }, km: 4, modes: ['pied'] })),
});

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
function poser(o: PartieOuverte, label: string, membre: string, lieu: string, faction: string | null, pilotee = true): string {
  o.partie.etat().creerLaCompagnie(label, pilotee ? 'conquerants' : undefined);
  const { compagnies } = o.partie.etat();
  const id = compagnies[compagnies.length - 1].id;
  o.partie.etat().recruterLeHeros(engage(membre), id);
  jouerLesOps(o, { op: 'deplacerCompagnie', compagnie: { id }, vers: { lieu: { id: lieu } } } as GameOp, { op: 'changerDeFaction', compagnie: { id }, faction: faction && { id: faction } } as GameOp);
  return id;
}

/** La partie du tour lancée sur la carte, le groupe vide : G1 (guilde) en B, G2 (guilde) en A, L1 (ligue) en E, de l'IA ;
 *  H, sans faction ni pilote, en D. */
function partieDuTour(graine: number = ENTREES.graine, party: Combatant[] = []) {
  const scenes = LIEUX.map((l) => sceneDu(l));
  const o = ouvrirLeLancement({ ...ENTREES, graine }, JEU, () => lancementDuProjet({ scenes, worldMap: carte(), narratif: emptyNarratif() }, party, scenes[0].id, null), () => {});
  const g1 = poser(o, 'Guilde 1', 'g1', B, GUILDE);
  const g2 = poser(o, 'Guilde 2', 'g2', A, GUILDE);
  const l1 = poser(o, 'Ligue 1', 'l1', E, LIGUE);
  const h = poser(o, 'Errants', 'h1', D, null, false);
  return { o, g1, g2, l1, h };
}

const ou = (o: PartieOuverte, id: string) => compagnieParId(o.partie.etat(), id)?.position?.lieu ?? null;
const faitsDuTour = (o: PartieOuverte): FaitDuTour[] => o.partie.etat().journal.flatMap((e) => (e.sorte === 'tour' ? [e.fait] : []));
const marche = (route: number, vers: string): OrdreDeCampagne => ({ verbe: 'deplacer', route: `route-${route}`, vers: { lieu: vers as never } });
/** Le siège de l'hôte (`net.mySeat`) joue le verbe `type` par la porte des gestes : son verbe contrôlé (`gesteDuVerbe`),
 *  son intention, son envoi (`envoyerLIntention`). */
function auSiege(o: PartieOuverte, type: string, args: unknown[] = []): void {
  const etat = o.partie.etat();
  envoyerLIntention(o.partie, intentionDuGeste(etat, gesteDuVerbe(etat, { type, args, siege: etat.net.mySeat }, SANS_PISTE)));
}
/** Le refus que le siège de l'hôte reçoit du verbe `type`, dit à son journal (`refuserGeste`), l'état du tour inchangé ;
 *  `null` : le verbe ne refuse rien. */
function refusAuSiege(o: PartieOuverte, type: string, args: unknown[] = []): string | null {
  const avant = o.partie.etat();
  auSiege(o, type, args);
  const apres = o.partie.etat();
  const derniere = apres.journal[apres.journal.length - 1];
  if (apres.lignesAuJournal === avant.lignesAuJournal || derniere?.sorte !== 'ligne') return null;
  expect(apres.tourDeCampagne, `${type} refusé change le tour`).toBe(avant.tourDeCampagne);
  return derniere.texte;
}
/** Le siège de l'hôte (`net.mySeat`) ordonne `ordre` à la compagnie `id`, par la porte des intentions d'un siège. */
const ordonnerAuSiege = (o: PartieOuverte, id: string, ordre: OrdreDeCampagne) =>
  o.partie.envoyer({ type: 'ordonner', args: [id, ordre], siege: o.partie.etat().net.mySeat } as never);

describe('le tour de campagne à zéro siège (MyEdO/game#5753, #5695)', () => {
  it('trois tours : l’IA ordonne, ses compagnies partent et arrivent, le siège de l’hôte ordonne la compagnie non pilotée ; le troisième révèle la rencontre de la guilde et de la ligue en E', () => {
    const { o, g1, g2, l1, h } = partieDuTour();
    try {
      expect(o.partie.etat().tourDeCampagne).toMatchObject({ numero: 1, ordres: {}, trajets: {}, rencontres: [] });
      // Tour 1 : l'hôte fait marcher H de D sur C.
      expect(ordonnerAuSiege(o, h, marche(2, C)).issue).toBe('appliquee');
      auSiege(o, 'resoudreLeTour');
      expect([ou(o, g1), ou(o, g2), ou(o, l1), ou(o, h)], 'tour 1').toEqual([C, B, E, C]);
      expect(o.partie.etat().tourDeCampagne).toMatchObject({ numero: 2, ordres: {}, trajets: {}, rencontres: [] });
      // Tour 2 : H tient.
      expect(ordonnerAuSiege(o, h, { verbe: 'tenir' }).issue).toBe('appliquee');
      auSiege(o, 'resoudreLeTour');
      expect([ou(o, g1), ou(o, g2), ou(o, l1), ou(o, h)], 'tour 2').toEqual([D, C, E, C]);
      // Tour 3 : H marche de C sur B.
      expect(ordonnerAuSiege(o, h, marche(1, B)).issue).toBe('appliquee');
      auSiege(o, 'resoudreLeTour');
      expect([ou(o, g1), ou(o, g2), ou(o, l1), ou(o, h)], 'tour 3').toEqual([E, D, E, B]);
      expect(o.partie.etat().tourDeCampagne).toMatchObject({ numero: 3, rencontres: [{ lieu: { lieu: E }, camps: [[g1], [l1]] }] });
      const faits = faitsDuTour(o);
      expect(faits.filter((f) => f.genre === 'ordre').map((f) => [f.numero, f.compagnie.id, f.genre === 'ordre' ? f.vers?.id ?? null : undefined]), 'les ordres révélés').toEqual([
        [1, g1, C], [1, g2, B], [1, l1, null], [1, h, C],
        [2, g1, D], [2, g2, C], [2, l1, null], [2, h, null],
        [3, g1, E], [3, g2, D], [3, l1, null], [3, h, B],
      ]);
      expect(faits.map((f) => f.genre).filter((g) => g === 'rencontre' || g === 'cloture')).toEqual(['cloture', 'cloture', 'rencontre']);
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
      for (let i = 0; i < 3; i++) auSiege(o, 'resoudreLeTour');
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
    const scenes = LIEUX.map((l) => sceneDu(l));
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

  it('l’ouverture refuse un réglage d’une durée nulle, ou dont la scène d’un lieu ne porte pas la rencontre', () => {
    const ouvrir = (reglage: ReglageDuTour, scenes: Scene[]) => ouvrirAuGroupe(ENTREES, jeu(reglage), () => {}, 0, {
      campaignDoc: { scenes, startSceneId: scenes[0].id, narratif: emptyNarratif(), projet: { id: 'tour' } }, worldMap: carte(), screen: 'campaign',
    });
    const scenes = LIEUX.map((l) => sceneDu(l));
    expect(() => ouvrir({ ...REGLAGE, duree: 0 }, scenes)).toThrow(ErreurDeGeste);
    expect(() => ouvrir(REGLAGE, scenes.map((s, i) => (i === 2 ? sceneDu(C, false) : s)))).toThrow(t('tour.reglage.sansRencontre', { lieu: 'Lieu 2', scene: `scene-${C}`, rencontre: REGLAGE.rencontre }));
    const o = ouvrir(REGLAGE, scenes);
    try {
      expect(o.partie.etat().tourDeCampagne).toMatchObject({ numero: 1, ordres: {}, trajets: {}, rencontres: [] });
    } finally {
      o.partie.fermer();
    }
  });
});
