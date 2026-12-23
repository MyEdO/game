/**
 * LA GARDE D'UN LIEU (MyEdO/game#7672) : un lieu se défend par les hommes qu'il compte (`MapPlace.effectif`), sans
 * compagnie. Il ne se prend pas sans combat ; sa rencontre met ses hommes sur pied et les lui rend ; ses pertes durent ; un
 * homme mobilisé lui manque et lui revient ; aucun camp ne tue plus d'hommes qu'il n'en compte.
 *
 * Carte et scènes CONSTRUITES (`tourDeCampagne.testkit.ts`) : la chaîne A-B-C-D-E, A à D tenus par la guilde, hostile à la
 * ligue.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ouvrirLeLancement, rouvrirLaSauvegarde, type PartieAuGroupe } from '../hote/partie';
import { auSiege } from '../hote/geste.testkit';
import { bibliothequeDeLHote, remplacerLaBibliotheque } from '../hote/catalogue';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import { GUILDE, LIGUE, LIVRE_DES_FACTIONS } from '../engine/factionsDeTest.testkit';
import { tenantDe } from '../engine/factions';
import { poserLObservateurDesJets } from '../engine/tests';
import { nombreDHommes } from '../engine/effectifs';
import type { EffectifDuLieu } from '../data/schemas/grammaire/effectif';
import { currentSeason } from '../engine/travelStages';
import { MINUTES_PER_DAY } from '../engine/clock';
import { tableTotale } from '../lib/tableTotale';
import { lancementDuProjet } from './lancementDeScenario';
import { emptyNarratif } from './monde/campaignNarratif';
import { lireSave, snapshotSave } from './persistance/save';
import { draineCascade } from './cascade.testkit';
import { effectifDeLaCompagnie, membresDebout } from './compagnies';
import { heros } from './herosDeRencontre.testkit';
import { gardeDuLieu } from './garde';
import { buildScene } from './mapSpec';
import type { WorldMap } from './worldMap';
import type { FaitDuTour } from '../engine/journal';
import {
  A,
  B,
  CONQUERANTS,
  D,
  E,
  ENTREES,
  LIEUX,
  REGLAGE,
  RECRUTEURS,
  carte,
  jeu,
  jouerLesOps,
  ordonnerAuSiege,
  poser,
  poserSous,
  sceneDu,
} from './tourDeCampagne.testkit';

const SOLDAT = 'soldat' as NonNullable<EffectifDuLieu['garnison']>[number]['id'];
const RESUMEES = jeu({ ...REGLAGE, rencontres: 'resumees' });
const ENCEINTE = 'scene-enceinte';
type JeuDuBanc = ReturnType<typeof jeu>;

let bibliotheque: ReturnType<typeof bibliothequeDeLHote>;
beforeAll(() => {
  bibliotheque = bibliothequeDeLHote();
  remplacerLaBibliotheque({ ...BIBLIOTHEQUE, 'factions.json': LIVRE_DES_FACTIONS['factions.json'] } as never);
});
afterAll(() => remplacerLaBibliotheque(bibliotheque));

const garnison = (nombre: number): EffectifDuLieu => ({ garnison: [{ id: SOLDAT, nombre }] });

/** La partie du tour où chaque lieu de `effectifs` compte ses hommes, `enceintes` ceux qui sont clos, le groupe `party` en A. */
function partie(effectifs: Partial<Record<string, EffectifDuLieu>>, jeuOuvert: JeuDuBanc = RESUMEES, party: Parameters<typeof lancementDuProjet>[1] = [], enceintes: readonly string[] = [], tenants: Partial<Record<string, string>> = {}): PartieAuGroupe {
  const scenes = [...[...LIEUX, 'route'].map((l) => sceneDu(l)), buildScene({
    id: ENCEINTE, label: 'Enceinte', size: [8, 8], terrain: 'herbe', heroStart: [1, 1], ambientLight: 'jour', entryPoints: { adverse: [6, 6] },
    encounters: (['groupe', 'ennemis'] as const).map((siege) => ({ id: `assaut-${siege}`, siege, adversaire: { id: 'adverse' } })),
  })];
  const c = carte();
  const worldMap: WorldMap = { ...c, places: c.places.map((p) => ({
    ...p,
    ...(effectifs[p.id] ? { effectif: effectifs[p.id] } : {}),
    ...(tenants[p.id] ? { tenant: { faction: { id: tenants[p.id] as never } } } : {}),
    ...(enceintes.includes(p.id) ? { assaut: { id: ENCEINTE as never } } : {}),
  })) };
  return ouvrirLeLancement({ ...ENTREES }, jeuOuvert, () => lancementDuProjet({ scenes, worldMap, narratif: emptyNarratif() }, party, scenes[0].id, null), () => {});
}

/** Résout un tour où les compagnies `tiennent` tiennent leur place, dés compris. */
function tour(o: PartieAuGroupe, ...tiennent: string[]): void {
  for (const id of tiennent) expect(ordonnerAuSiege(o, id, { verbe: 'tenir' }).issue).toBe('appliquee');
  auSiege(o, 'resoudreLeTour');
  draineCascade(() => o.partie.etat());
}

const noms = (n: number, prefixe: string) => Array.from({ length: n }, (_, i) => `${prefixe}${i}`);
const auLieu = (o: PartieAuGroupe, lieu: string) => nombreDHommes(o.partie.etat().worldMap!.places.find((p) => p.id === lieu)?.effectif);
const tenantEn = (o: PartieAuGroupe, lieu: string) => tenantDe(o.partie.etat(), { lieu: lieu as never });
const gardes = (o: PartieAuGroupe) => o.partie.etat().compagnies.filter((c) => c.garde);
/** Les faits de genre `genre` de l'archive du tour, que la fenêtre du journal ne tronque pas. */
const faits = <G extends FaitDuTour['genre']>(o: PartieAuGroupe, genre: G) =>
  o.partie.etat().faitsDuTour.map(({ fait }) => fait).filter((f): f is Extract<FaitDuTour, { genre: G }> => f.genre === genre);

describe('la garde d’un lieu (MyEdO/game#7672)', () => {
  it('un lieu sans homme ni compagnie se prend sans combat ; le même, gardé par deux cents hommes, tient contre six, et n’en perd pas plus de six', () => {
    for (const [effectifs, prise] of [[{}, true], [{ [D]: garnison(200) }, false]] as const) {
      const o = partie(effectifs);
      try {
        const l = poserSous(o, 'Ligue', noms(6, 'l'), D, LIGUE, undefined);
        tour(o, l);
        expect(faits(o, 'prise').some((f) => f.lieu.id === D), 'prise').toBe(prise);
        expect(tenantEn(o, D)).toEqual({ faction: { id: prise ? LIGUE : GUILDE } });
        expect(faits(o, 'rencontre'), 'une rencontre par défense').toHaveLength(prise ? 0 : 1);
        if (prise) continue;
        expect(faits(o, 'issue')[0].vainqueurs?.map((v) => v.nom), 'la garde l’emporte').toEqual([gardeDuLieu(o.partie.etat(), D)!.label]);
        expect(gardes(o), 'la garde est rentrée').toEqual([]);
        expect(auLieu(o, D), 'au plus six morts').toBeGreaterThanOrEqual(194);
        expect(auLieu(o, D) + faits(o, 'pertes').reduce((n, f) => n + f.hommes, 0), 'chaque homme perdu est dit').toBe(200);
      } finally {
        o.partie.fermer();
      }
    }
  });

  it('un lieu gardé pris par plus fort : le tenant change, la garnison chassée se replie au plus proche lieu des siens qui compte ses hommes', () => {
    const o = partie({ [A]: garnison(10), [D]: garnison(4) });
    try {
      const l = poserSous(o, 'Ligue', noms(12, 'l'), D, LIGUE, undefined);
      tour(o, l);
      expect(tenantEn(o, D)).toEqual({ faction: { id: LIGUE } });
      const morts = faits(o, 'pertes').reduce((n, f) => n + f.hommes, 0);
      expect([auLieu(o, D), auLieu(o, A)], 'les survivants sont en A').toEqual([0, 14 - morts]);
      expect(faits(o, 'garnison-repliee')).toMatchObject(morts === 4 ? [] : [{ lieu: { id: D }, hommes: 4 - morts, refuge: { id: A } }]);
      expect(morts, 'quelqu’un a survécu à cette graine').toBeLessThan(4);
    } finally {
      o.partie.fermer();
    }
  });

  it('la milice défend l’été, reste au lieu pris, et n’est pas en armes aux moissons', () => {
    const o = partie({ [D]: { milice: [{ id: SOLDAT, nombre: 30 }] } });
    try {
      const s = o.partie.etat();
      const jours = Array.from({ length: 400 }, (_, j) => s.gameTime + j * MINUTES_PER_DAY);
      const enArmes = (saison: string) => nombreDHommes(gardeDuLieu({ ...s, gameTime: jours.find((m) => currentSeason(m, s.catalogue) === saison)! }, D)?.effectif);
      expect(['printemps', 'ete', 'automne', 'hiver'].map(enArmes)).toEqual([0, 30, 0, 30]);
    } finally {
      o.partie.fermer();
    }
  });

  it('un siège : chaque défenseur compte pour deux derrière une enceinte que l’assaillant ne force pas, et dure jusqu’à cinq Rounds ; en plaine, un seul', () => {
    const rounds = (enceintes: readonly string[]) => {
      const o = partie({ [D]: garnison(6) }, RESUMEES, [], enceintes);
      const cibles: number[] = [];
      const precedent = poserLObservateurDesJets((jet, resultat, origine) => {
        if ('puissance' in jet.teste) cibles.push(resultat.target);
        precedent?.(jet, resultat, origine);
      });
      try {
        tour(o, poserSous(o, 'Ligue', noms(12, 'l'), D, LIGUE, undefined));
        expect(gardes(o), 'la garde est rentrée').toEqual([]);
        expect(faits(o, 'issue')).toHaveLength(1);
        const lue = lireSave(JSON.stringify(snapshotSave(o.partie.etat(), '2026-12-23T00:00:00.000Z')), null);
        if (typeof lue === 'string') throw new Error(`save refusée : ${lue}`);
        const rouverte = rouvrirLaSauvegarde(lue, RESUMEES, () => {});
        expect(rouverte.partie.etat().worldMap!.places, 'l’effectif entamé se rouvre').toEqual(o.partie.etat().worldMap!.places);
        rouverte.partie.fermer();
        return cibles;
      } finally {
        poserLObservateurDesJets(precedent);
        o.partie.fermer();
      }
    };
    const [siege, plaine] = [rounds([D]), rounds([])];
    expect([plaine[0] - siege[0], siege[1] - plaine[1]], 'six derrière un mur valent douze : la force relative passe d’écrasante à égale (ADE II 08 l.24-34)').toEqual([20, 20]);
    expect(siege.length / 2, 'plus d’un Round').toBeGreaterThan(1);
    expect(siege.length / 2).toBeLessThanOrEqual(5);
    expect(plaine.length / 2, 'un Round au plus').toBeLessThanOrEqual(1);
  });

  it('contre un joueur, une petite garde se bat au plateau, en fiches ; la sauvegarde de sa rencontre en attente se rouvre', () => {
    const o = partie({ [A]: garnison(5) }, RESUMEES, [heros('meneur', 40, [])]);
    try {
      const groupe = o.partie.etat().compagnieDuGroupe;
      jouerLesOps(o, { op: 'changerDeFaction', compagnie: { id: groupe }, faction: { id: LIGUE } } as never);
      o.partie.etat().ouvrirLeLieu();
      tour(o, groupe);
      const [garde] = gardes(o);
      expect([membresDebout(o.partie.etat(), garde.id).length, nombreDHommes(garde.effectif), auLieu(o, A)], 'cinq fiches, plus un homme en nombre').toEqual([5, 0, 0]);
      expect(o.partie.etat().tourDeCampagne!.rencontres, 'le combat attend').toMatchObject([{ lieu: { lieu: A } }]);
      const lue = lireSave(JSON.stringify(snapshotSave(o.partie.etat(), '2026-12-23T00:00:00.000Z')), null);
      if (typeof lue === 'string') throw new Error(`save refusée : ${lue}`);
      const rouverte = rouvrirLaSauvegarde(lue, RESUMEES, () => {});
      expect(rouverte.partie.etat().compagnies).toEqual(o.partie.etat().compagnies);
      rouverte.partie.fermer();
    } finally {
      o.partie.fermer();
    }
  });

  it('contre un joueur, une grande garde se résout en Puissance ; ses héros vaincus vivent', () => {
    const o = partie({ [A]: garnison(200) }, RESUMEES, [heros('meneur', 40, [])]);
    try {
      const groupe = o.partie.etat().compagnieDuGroupe;
      jouerLesOps(o, { op: 'changerDeFaction', compagnie: { id: groupe }, faction: { id: LIGUE } } as never);
      o.partie.etat().ouvrirLeLieu();
      tour(o, groupe);
      expect(faits(o, 'issue'), 'le tour a rendu l’issue').toHaveLength(1);
      expect(o.partie.etat().tourDeCampagne!.rencontres).toEqual([]);
      expect(effectifDeLaCompagnie(o.partie.etat(), groupe).map((h) => !!h.dead)).toEqual([false]);
      expect(tenantEn(o, A)).toEqual({ faction: { id: GUILDE } });
    } finally {
      o.partie.fermer();
    }
  });

  it('une levée prend ses hommes à la garnison de son lieu, ne la vide jamais, et la dissolution les lui rend', () => {
    const levees = { [GUILDE]: { profil: 'recruteurs', label: 'Levée', rythme: { semaines: 1 }, plafond: 3 } };
    const avecLevee = { ...jeu({ ...REGLAGE, duree: 7 * MINUTES_PER_DAY, rencontres: 'resumees', levees: levees as never }), profilsDeCompagnie: { conquerants: CONQUERANTS, recruteurs: { ...RECRUTEURS, recrues: [CONQUERANTS.recrues[0], CONQUERANTS.recrues[0]] } } };
    const o = partie({ [A]: garnison(5) }, avecLevee as never);
    try {
      for (let i = 0; i < 6; i++) tour(o);
      const { compagnies } = o.partie.etat();
      const mobilises = compagnies.flatMap((c) => c.reserve).filter((m) => m.homme && !m.heros.dead).length;
      expect(faits(o, 'levee').length, 'elle lève').toBeGreaterThan(0);
      expect(auLieu(o, A) + mobilises, 'nul homme ne naît ni ne se perd').toBe(5);
      expect(auLieu(o, A), 'il en reste au lieu').toBeGreaterThan(0);
    } finally {
      o.partie.fermer();
    }
  });

  it('l’IA ne marche pas sur un lieu dont la garde la surpasse sous le rapport de son profil', () => {
    const prudents = { ...RESUMEES, profilsDeCompagnie: { ...RESUMEES.profilsDeCompagnie, conquerants: { ...CONQUERANTS, ordres: { ...CONQUERANTS.ordres!, rapportMin: 0.5 } } } };
    for (const [n, but] of [[200, null], [0, D]] as const) {
      const o = partie(n ? tableTotale([A, B, LIEUX[2], D], () => garnison(n)) : {}, prudents as never, [], [], { [E]: LIGUE });
      try {
        const l = poser(o, 'Ligue', 'l0', E, LIGUE);
        tour(o);
        expect(faits(o, 'ordre').find((f) => f.compagnie.id === l)?.vers?.id ?? null, `${n} hommes par lieu`).toBe(but);
      } finally {
        o.partie.fermer();
      }
    }
  });
});
