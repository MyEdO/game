/**
 * L'OUBLI D'UNE COMPAGNIE DE L'IA QUI NE TIENT PLUS RIEN (MyEdO/game#7022) : sous un délai d'oubli au réglage du tour
 * (`ReglageDuTour.oubli`), une compagnie pilotée qui ne tient ni place, ni poste, ni objectif porté ou posé, ni grief, ni
 * membre détaché reçoit sa date à la clôture du tour (`Compagnie.pilotage.libreDepuis`), la perd quand elle tient de
 * nouveau, et sort de l'état, hors expédition, à la clôture qui atteint le délai, par le chemin de la dissolution, sous un
 * fait `oubli` qui porte son nom et ses membres vivants, relisible rédigé à l'archive après la fenêtre du journal et un
 * rechargement. Sans délai au réglage, rien ne change. La compagnie qui tient un nœud est celle de la contrepartie d'un
 * étal (`compagnieQuiTientLeNoeud`, `contrepartieDeLEtal`).
 *
 * Carte, scènes, Ambition et factions DÉCLARÉES ; compagnies et membres posés par leurs verbes et les ops du monde d'un
 * Flow de scène (`poserSous`), le héros détaché par la place offerte (`detacher`), objectifs posés et soldés par les Effets
 * `setObjective`, `clearObjective` et `poserAmbition`, le tour résolu par la porte des gestes.
 */
import { describe, expect, it } from 'vitest';
import { GUILDE, LIGUE } from '../engine/factionsDeTest.testkit';
import { etablissementDeTest, lieuDeTest } from '../engine/lieuDeTest.testkit';
import { MINUTES_PER_DAY } from '../engine/clock';
import { nomDe } from '../engine/nom';
import { withBourseMoney } from '../engine/bourse';
import { fromBrass } from '../engine/money';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { cleDuNoeud, type RefDeLieu } from '../data/schemas/grammaire/lieu';
import type { DureeEnJours } from '../data/schemas/grammaire/valeurs/durees';
import type { Ambition } from '../data/schemas/defs-scenes/narratif';
import type { FaitDuTour } from '../engine/journal';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { Tenant } from '../data/schemas/grammaire/faction';
import type { JeuOuvert, PartieAuGroupe } from '../hote/partie';
import { rouverteChangee } from '../hote/sauvegardes.testkit';
import { redigerLEntree } from '../hote/journal';
import { t } from '../i18n';
import { lireSave, snapshotSave } from './persistance/save';
import { compagnieParId, compagnieQuiTientLeNoeud, effectifDeLaCompagnie } from './compagnies';
import { contrepartieDeLEtal } from './etalDuMarchand';
import { placeServiceMerchantId, type WorldMap } from './worldMap';
import { CONQUERANTS, REGLAGE, jeu, jouerLesOps, poserSous } from './tourDeCampagne.testkit';
import { COMPTOIR, RANGEES, carteAuSite } from './sites.testkit';
import { detacher, enManque, jeuDeLExpedition, lancer, leFait, poserLeBancDeLExpedition, resoudreLeTour } from '../bancDeLExpedition.testkit';
import type { ProfilDeCompagnie } from './profilsDeCompagnie';
import type { ReglageDuTour } from './tourDeCampagne/etat';

const [MARCHE, FORT, LANDE, BOURG] = ['marche', 'fort', 'lande', 'bourg'].map((id) => lieuDeTest(`oubli-${id}`));
const AUBERGE = etablissementDeTest('auberge-de-l-oubli');
const COMPTOIR_DU_BOURG = etablissementDeTest('comptoir-de-l-oubli');
const HALLE = etablissementDeTest('halle-de-l-oubli');
const SOURCE_DES_PRIX = { book: 'livre-de-base', page: 302 } as const;

/** Le Marché, où se tient le groupe ; le Fort, tenu par la guilde ; la Lande, à personne ; le Bourg,
 *  agglomération à personne, son auberge payante (LDB 66 l.12-16), son comptoir et sa halle. Sans route. */
const carte = (): WorldMap => {
  const prix = (id: 'commune' | 'repas', brass: number) => ({ id, price: { gold: 0, silver: 0, brass }, source: SOURCE_DES_PRIX });
  const etablissement = (id: string) => ({ id, kind: { id: 'auberge' as never }, rest: { couchages: [prix('commune', 8), prix('repas', 3)] } });
  const lieu = (id: string, x: number, champs: object = {}) => ({ id, label: id.replace('oubli-', ''), pos: { x, y: 0 }, scene: { id: `scene-${id}` }, ...champs });
  return {
    id: 'carte-de-l-oubli', label: 'Carte de l’oubli', routes: [],
    places: [
      lieu(MARCHE, 0),
      lieu(FORT, 10, { tenant: { faction: { id: GUILDE } } }),
      lieu(LANDE, 20),
      lieu(BOURG, 30, { taille: 2, services: [etablissement(AUBERGE), etablissement(COMPTOIR_DU_BOURG), etablissement(HALLE)] }),
    ],
  } as never;
};

/** Les sédentaires : les conquérants sans ordres, que l'IA tient à leur lieu. */
const { ordres: _ordres, ...SEDENTAIRES } = CONQUERANTS;
/** Les gardiens : un seul but, `defendre` ; la carte de l'oubli ne porte aucune place de la ligue
 *  (`estUnePlaceDeLaCompagnie`) : la rivale n'y a aucun candidat. MyEdO/game#7129 */
const GARDIENS: ProfilDeCompagnie = { ...CONQUERANTS, ordres: { buts: { defendre: 1 }, portee: 10 } };
/** Le tour d'un jour, au délai d'oubli `oubli` s'il est donné. */
const reglage = (oubli?: DureeEnJours): ReglageDuTour => ({ ...REGLAGE, duree: MINUTES_PER_DAY, ...(oubli === undefined ? {} : { oubli }) });
/** Le jeu du tour d'un jour au délai d'oubli `oubli`, ses sédentaires, ses employeurs à qui manque un homme et ses gardiens. */
const jeuDeLOubli = (oubli?: DureeEnJours): JeuOuvert => ({ ...jeu(reglage(oubli)), profilsDeCompagnie: { sedentaires: SEDENTAIRES, employeurs: enManque(SEDENTAIRES), gardiens: GARDIENS } } as JeuOuvert);

/** Le jeu de l'expédition au tour de `REGLAGE`, au délai d'oubli `oubli`, ses explorateurs et ses sédentaires. */
const jeuDuSite = (oubli: DureeEnJours): JeuOuvert => {
  const j = jeuDeLExpedition({ ...REGLAGE, oubli });
  return { ...j, profilsDeCompagnie: { ...j.profilsDeCompagnie, sedentaires: SEDENTAIRES } } as JeuOuvert;
};

/** L'Ambition de groupe à une étape qui ne se solde pas. */
const AMBITION: Ambition = { id: 'tenir-bon', titre: 'Tenir bon.', desc: 'Le récit.', sorte: { id: 'ambition-de-groupe-longue' }, etapes: [{ id: 'tenir-bon-1', desc: 'Tenir.', when: { kind: 'flag', expr: 'jamais' } }] };
/** Le contrat que pose la guilde au lieu du groupe, porté par la partie. */
const CONTRAT = { kind: 'effet', effet: { type: 'setObjective', id: 'livraison', titre: 'Livrer', desc: 'Livrer', when: { kind: 'flag', expr: 'livre' }, poseur: { faction: { id: GUILDE } } } } as const;

/** La partie lancée sur `carteDuTour` sous le jeu de l'oubli au délai `oubli`, son narratif portant les Ambitions
 *  `ambitions`, le Marché tenu par un PNJ (op `changerDeTenant`) : nulle compagnie ne le tient ni ne le prend. */
function lancerLOubli(carteDuTour: WorldMap, oubli?: DureeEnJours, ambitions: readonly Ambition[] = []): PartieAuGroupe {
  const o = lancer(carteDuTour, jeuDeLOubli(oubli), {}, { ambitions });
  jouerLesOps(o, { op: 'changerDeTenant', lieu: { lieu: { id: MARCHE } }, tenant: { pnj: { id: 'bourgmestre' } } } as GameOp);
  return o;
}

/** Pose dans `o` la compagnie sédentaire `label`, ses membres `membres`, à `lieu`, ralliée à `faction` (`poserSous`). */
const poser = (o: PartieAuGroupe, label: string, membres: readonly string[], lieu: string, faction: string | null = null) =>
  poserSous(o, label, membres, lieu, faction, 'sedentaires');
/** La compagnie `id` de `o`, ou `undefined` sortie de l'état. */
const compagnie = (o: PartieAuGroupe, id: string) => compagnieParId(o.partie.etat(), id);
/** La présence de chaque compagnie `ids` de `o` et sa date de liberté (`libreDepuis`). */
const tenues = (o: PartieAuGroupe, ids: Readonly<Record<string, string>>) =>
  Object.entries(ids).map(([label, id]) => [label, compagnie(o, id) !== undefined, compagnie(o, id)?.pilotage?.libreDepuis]);
/** Les faits `oubli` archivés de `o`. */
const oublis = (o: PartieAuGroupe) => leFait(o, 'oubli').map(({ fait }) => fait);
/** Joue le Flow de scène `flow` dans `o` ; il s'applique. */
const jouer = (o: PartieAuGroupe, flow: unknown) => expect(o.partie.jouerLeFlowDeScene({ flow: flow as never }).issue).toBe('appliquee');
/** Les membres vivants de la compagnie `compagnieId` de `o`, désignés au journal tels que le jeu les nomme (`nomDe`). */
const designes = (o: PartieAuGroupe, compagnieId: string) => effectifDeLaCompagnie(o.partie.etat(), compagnieId).filter((h) => !h.dead).map((h) => ({ id: h.id, nom: nomDe(h) }));

describe('l’oubli d’une compagnie de l’IA qui ne tient plus rien (MyEdO/game#7022)', () => {
  poserLeBancDeLExpedition();

  it('libre depuis la première clôture, elle est là à la clôture d’avant le délai et oubliée à celle qui l’atteint ; son fait porte son nom, ses membres vivants et son lieu, se relit rédigé après la fenêtre du journal et un rechargement', () => {
    const o = lancerLOubli(carte(), 2);
    const errants = poser(o, 'Errants', ['e1', 'e2'], LANDE);
    poser(o, 'Garnison', ['g1'], FORT, GUILDE);
    const r = rouverteChangee(o, (data) => ({ ...data, compagnies: data.compagnies!.map((c) => ({ ...c, reserve: c.reserve.map((m) => (m.heros.id === 'e2' ? { ...m, heros: { ...m.heros, dead: true } } : m)) })) }), jeuDeLOubli(2));
    let relue: PartieAuGroupe | undefined;
    try {
      const vivants = designes(r, errants);
      const debut = r.partie.etat().tourDeCampagne!.debut;
      resoudreLeTour(r);
      expect(compagnie(r, errants)?.pilotage?.libreDepuis, 'datée à la première clôture').toBe(debut + MINUTES_PER_DAY);
      resoudreLeTour(r);
      expect([compagnie(r, errants) !== undefined, oublis(r)], 'au jour d’avant le délai, elle est là').toEqual([true, []]);
      resoudreLeTour(r);
      const fait: FaitDuTour = { genre: 'oubli', numero: 3, compagnie: { id: errants, nom: 'Errants' }, membres: vivants, lieu: { id: LANDE, nom: 'lande' } };
      expect([compagnie(r, errants), oublis(r)], 'à la clôture qui atteint le délai, oubliée').toEqual([undefined, [fait]]);
      expect(vivants.map((m) => m.id), 'ses seuls membres vivants').toEqual(['e1']);
      expect(leFait(r, 'dissolution'), 'aucune dissolution').toEqual([]);
      for (let n = 0; n < 300 && r.partie.etat().journal.some((e) => e.sorte === 'tour' && e.fait.genre === 'oubli'); n++) resoudreLeTour(r);
      expect(r.partie.etat().journal.some((e) => e.sorte === 'tour' && e.fait.genre === 'oubli'), 'le fait est sorti de la fenêtre du journal').toBe(false);
      relue = rouverteChangee(r, (data) => data, jeuDeLOubli(2));
      const [archive] = oublis(relue);
      expect(archive, 'l’archive le garde au rechargement').toEqual(fait);
      expect(redigerLEntree({ sorte: 'tour', fait: archive }), 'rédigé à l’archive').toBe(t('tour.journal.oubliDesMembres', {
        oubli: t('tour.journal.oubli', { compagnie: 'Errants', lieu: 'lande' }), membres: vivants[0].nom,
      }));
    } finally {
      (relue ?? r).partie.fermer();
    }
  }, 120_000);

  it('un équipage qui n’a plus le navire de son profil, ou l’a laissé à un autre port, est oublié à la clôture du tour ; qui l’a à quai, ou l’attend à terre, non (MyEdO/game#8024)', () => {
    const jeuDesEquipages = { ...jeuDeLOubli(99), profilsDeCompagnie: { equipage: { ...SEDENTAIRES, vehicules: ['cogue'] } } } as JeuOuvert;
    const terre = carte();
    const cote = { ...terre, places: terre.places.map((p) => (p.id === MARCHE ? { ...p, port: { taille: 3, richesse: 3, production: [] } } : p)) } as WorldMap;
    const o = lancer(cote, jeuDesEquipages, {});
    const [naufrages, aQuai, sansQuai, aTerre] = ([['Naufragés', 'n1', LANDE], ['À quai', 'q1', MARCHE], ['Sans quai', 's1', MARCHE], ['À terre', 't1', LANDE]] as const)
      .map(([label, membre, lieu]) => poserSous(o, label, [membre], lieu, null, 'equipage'));
    const cogue = (ownerId: string, lieu: string) => ({ uid: `cogue-${ownerId}`, nature: 'navire', vehicleId: 'cogue', ownerId, location: { kind: 'au-lieu', ref: { lieu } }, items: [], jauges: {} });
    const r = rouverteChangee(o, (data) => ({ ...data, possessions: [...(data.possessions ?? []), cogue('q1', MARCHE), cogue('s1', FORT), cogue('t1', MARCHE)] as never }), jeuDesEquipages);
    try {
      resoudreLeTour(r);
      expect([naufrages, aQuai, sansQuai, aTerre].map((id) => compagnie(r, id) !== undefined)).toEqual([false, true, false, true]);
      expect(oublis(r)).toEqual(['Naufragés', 'Sans quai'].map((nom) => expect.objectContaining({ compagnie: expect.objectContaining({ nom }) })));
    } finally {
      r.partie.fermer();
    }
  });

  it('un équipage sans navire qui emploie un héros détaché n’est pas oublié, et le héros reste en jeu (MyEdO/game#8024)', () => {
    const base = jeuDeLOubli(99);
    const employeurs = { ...base.profilsDeCompagnie!.employeurs, vehicules: ['cogue'] };
    const o = lancer(carte(), { ...base, profilsDeCompagnie: { ...base.profilsDeCompagnie, employeurs } } as JeuOuvert, {}, { ambitions: [] });
    try {
      const c = poserSous(o, 'Commanditaires', ['c1'], MARCHE, GUILDE, 'employeurs');
      detacher(o);
      resoudreLeTour(o);
      expect(effectifDeLaCompagnie(o.partie.etat(), c).map((h) => h.id)).toEqual(['c1', 'r1']);
    } finally {
      o.partie.fermer();
    }
  });

  it('elle n’est pas oubliée tant qu’elle tient : une place de sa faction, un poste, un objectif qu’elle porte, un objectif qu’elle pose, puis, son contrat soldé, un héros détaché qu’elle emploie', () => {
    const o = lancerLOubli(carte(), 2, [AMBITION]);
    const ids = {
      garnison: poser(o, 'Garnison', ['g1'], FORT, GUILDE),
      ouvriers: poser(o, 'Ouvriers', ['o1'], BOURG),
      ambitieux: poser(o, 'Ambitieux', ['a1'], LANDE),
      commanditaires: poserSous(o, 'Commanditaires', ['c1'], MARCHE, GUILDE, 'employeurs'),
      errants: poser(o, 'Errants', ['e1'], LANDE),
    };
    const r = rouverteChangee(o, (data) => ({
      ...data, compagnies: data.compagnies!.map((c) => (c.id === ids.ouvriers ? { ...c, reserve: c.reserve.map((m) => ({ ...m, heros: withBourseMoney(m.heros, fromBrass(0), idsDeTest) })) } : c)),
    }), jeuDeLOubli(2));
    try {
      jouer(r, { kind: 'effet', effet: { type: 'poserAmbition', ambitionId: AMBITION.id, heroId: 'a1' } });
      jouer(r, CONTRAT);
      expect(r.partie.etat().objectives.map(({ id, porteur, poseur }) => [id, porteur, poseur]), 'prémisse : l’étape portée, le contrat posé').toEqual([
        ['tenir-bon-1', { compagnie: ids.ambitieux }, undefined], ['livraison', undefined, ids.commanditaires],
      ]);
      resoudreLeTour(r);
      expect(compagnie(r, ids.ouvriers)?.travail, 'prémisse : les ouvriers au travail').toBeDefined();
      for (let n = 0; n < 2; n++) resoudreLeTour(r);
      expect(tenues(r, ids), 'au délai, seuls les errants sont oubliés').toEqual([
        ['garnison', true, undefined], ['ouvriers', true, undefined], ['ambitieux', true, undefined], ['commanditaires', true, undefined], ['errants', false, undefined],
      ]);
      detacher(r);
      expect(effectifDeLaCompagnie(r.partie.etat(), ids.commanditaires).map((h) => [h.id, h.gages?.detacheDe]), 'prémisse : r1 détaché chez les commanditaires')
        .toEqual([['c1', undefined], ['r1', r.partie.etat().compagnieDuGroupe]]);
      jouer(r, { kind: 'effet', effet: { type: 'clearObjective', id: 'livraison' } });
      expect(r.partie.etat().objectives.map(({ id }) => id), 'prémisse : le contrat soldé').toEqual(['tenir-bon-1']);
      for (let n = 0; n < 3; n++) resoudreLeTour(r);
      expect(tenues(r, { commanditaires: ids.commanditaires }), 'son contrat soldé, elle emploie r1 : elle tient').toEqual([['commanditaires', true, undefined]]);
    } finally {
      r.partie.fermer();
    }
  }, 120_000);

  it('la date se pose et se retire : la compagnie qui tient de nouveau repart de zéro ; la save refuse une date à venir', () => {
    const o = lancerLOubli(carte(), 2);
    const c = poserSous(o, 'Commanditaires', ['c1'], MARCHE, GUILDE, 'employeurs');
    try {
      const debut = o.partie.etat().tourDeCampagne!.debut;
      resoudreLeTour(o);
      expect(compagnie(o, c)?.pilotage?.libreDepuis, 'datée').toBe(debut + MINUTES_PER_DAY);
      jouer(o, CONTRAT);
      resoudreLeTour(o);
      expect(compagnie(o, c)?.pilotage?.libreDepuis, 'elle pose un contrat : sa date retirée').toBeUndefined();
      jouer(o, { kind: 'effet', effet: { type: 'clearObjective', id: 'livraison' } });
      resoudreLeTour(o);
      expect(compagnie(o, c)?.pilotage?.libreDepuis, 'libre de nouveau : datée à cette clôture').toBe(debut + 3 * MINUTES_PER_DAY);
      resoudreLeTour(o);
      expect(compagnie(o, c), 'un jour après, elle est là').toBeDefined();
      const save = snapshotSave(o.partie.etat(), '2026-12-17T00:00:00.000Z');
      const compagnies = save.data.compagnies!.map((x) => (x.id === c ? { ...x, pilotage: { ...x.pilotage!, libreDepuis: save.data.gameTime + 1 } } : x));
      expect(lireSave(JSON.stringify({ ...save, data: { ...save.data, compagnies } }), null), 'une date à venir refusée').toBe('sceneInvalide');
      resoudreLeTour(o);
      expect([compagnie(o, c), oublis(o).map((f) => f.numero)], 'deux jours après sa nouvelle date, oubliée').toEqual([undefined, [5]]);
    } finally {
      o.partie.fermer();
    }
  }, 120_000);

  it('une compagnie hors de la carte et une compagnie vide sont oubliées : hors de la carte, son fait est sans lieu ; vide, sans membre', () => {
    const o = lancerLOubli(carte(), 2);
    const chassee = poser(o, 'Chassés', ['h1'], LANDE);
    const vide = poser(o, 'Vide', [], LANDE);
    try {
      const vivants = designes(o, chassee);
      jouerLesOps(o, { op: 'deplacerCompagnie', compagnie: { id: chassee }, vers: null } as GameOp);
      expect([compagnie(o, chassee)?.position, o.partie.etat().tourDeCampagne!.trajets[chassee]], 'prémisse : hors de la carte, sans trajet').toEqual([null, undefined]);
      for (let n = 0; n < 3; n++) resoudreLeTour(o);
      expect([compagnie(o, chassee), compagnie(o, vide), oublis(o)]).toEqual([undefined, undefined, [
        { genre: 'oubli', numero: 3, compagnie: { id: chassee, nom: 'Chassés' }, membres: vivants },
        { genre: 'oubli', numero: 3, compagnie: { id: vide, nom: 'Vide' }, membres: [], lieu: { id: LANDE, nom: 'lande' } },
      ]]);
    } finally {
      o.partie.fermer();
    }
  }, 120_000);

  it('sans délai au réglage, aucune date ni aucun oubli ; un délai nul ou non entier est refusé', () => {
    const o = lancerLOubli(carte());
    const errants = poser(o, 'Errants', ['e1'], LANDE);
    try {
      for (let n = 0; n < 4; n++) resoudreLeTour(o);
      expect([compagnie(o, errants) !== undefined, compagnie(o, errants)?.pilotage?.libreDepuis, oublis(o)]).toEqual([true, undefined, []]);
    } finally {
      o.partie.fermer();
    }
    for (const oubli of [0, 1.5, { semaines: 0 }]) {
      expect(() => lancerLOubli(carte(), oubli), `oubli ${JSON.stringify(oubli)}`).toThrow(t('refus.delaiDOubliNonEntier', { oubli: typeof oubli === 'number' ? oubli : 0 }));
    }
  });

  it('la rivale de départ à l’Ambition de groupe ouverte n’est pas oubliée (MyEdO/game#7020)', () => {
    const depart = { ...carte(), places: carte().places.map((p) => (p.id === MARCHE ? { ...p, compagnies: [{ label: 'Rivale', profil: 'gardiens', faction: { id: LIGUE as never }, ambitionId: AMBITION.id }] } : p)) };
    const o = lancerLOubli(depart, 2, [AMBITION]);
    const errants = poser(o, 'Errants', ['e1'], LANDE);
    try {
      const rivale = o.partie.etat().compagnies.find((c) => c.label === 'Rivale')!.id;
      expect(o.partie.etat().objectives.map(({ porteur }) => porteur), 'prémisse : son Ambition ouverte').toEqual([{ compagnie: rivale }]);
      for (let n = 0; n < 3; n++) resoudreLeTour(o);
      expect(tenues(o, { rivale, errants })).toEqual([['rivale', true, undefined], ['errants', false, undefined]]);
    } finally {
      o.partie.fermer();
    }
  }, 120_000);

  it('la compagnie qui tient un étal est celle de sa contrepartie, pour chaque étal et chaque sorte de tenant', () => {
    const o = lancerLOubli(carte(), 2);
    try {
      const guilde = poser(o, 'Guilde', ['g1'], BOURG, GUILDE);
      const tenante = poser(o, 'Tenante', ['t1'], FORT);
      const visiteuse = poser(o, 'Visiteuse', ['v1'], BOURG);
      const s = o.partie.etat();
      const sortes: [Tenant, string | undefined][] = [
        [{ compagnie: { id: tenante } }, tenante],
        [{ heros: { id: 't1' } }, tenante],
        [{ faction: { id: GUILDE } }, guilde],
        [{ faction: { id: LIGUE } }, undefined],
      ];
      for (const etablissement of [AUBERGE, COMPTOIR_DU_BOURG, HALLE]) {
        const ref: Required<RefDeLieu> = { lieu: BOURG, etablissement };
        for (const [tenant, attendue] of sortes) {
          const tenu = { ...s, tenants: { ...s.tenants, [cleDuNoeud(ref)]: tenant } };
          const vue = [compagnieQuiTientLeNoeud(tenu, ref), contrepartieDeLEtal(tenu, { entityId: placeServiceMerchantId(ref), compagnie: visiteuse })?.compagnie.id];
          expect(vue, `${etablissement} ${JSON.stringify(tenant)}`).toEqual([attendue, attendue]);
        }
      }
    } finally {
      o.partie.fermer();
    }
  });

  it('le tenant passe avant une présence, quel que soit l’ordre des compagnies (MyEdO/game#7129)', () => {
    const fort = { ...carte(), places: carte().places.map((p) => (p.id === FORT ? { ...p, presences: [LIGUE] } : p)) };
    const compagnie = (id: string, faction: string) => ({ id, label: id, reserve: [], position: { lieu: FORT }, faction }) as never;
    const [guilde, ligue] = [compagnie('guilde', GUILDE), compagnie('ligue', LIGUE)];
    const tient = (compagnies: never[]) => compagnieQuiTientLeNoeud({ worldMap: fort, tenants: {}, party: [], compagnies, compagnieDuGroupe: 'groupe' as never, detenus: [] }, { lieu: FORT });
    expect([tient([guilde, ligue]), tient([ligue, guilde]), tient([ligue])]).toEqual(['guilde', 'guilde', 'ligue']);
  });
});

describe('l’oubli d’une compagnie qui détient un grief (MyEdO/game#7022)', () => {
  poserLeBancDeLExpedition();

  it('les défricheurs rentrés avec leurs prises, chacune à son grief, ne sont pas oubliés', () => {
    const o = lancer(carteAuSite({ rangee: RANGEES.profanee }), jeuDuSite(1));
    const garnison = poser(o, 'Garnison', ['g1'], COMPTOIR, GUILDE);
    const defricheurs = poserSous(o, 'Défricheurs', ['d1'], COMPTOIR, GUILDE, 'explorateurs');
    const errants = poser(o, 'Errants', ['e1'], COMPTOIR);
    try {
      for (let n = 0; n < 5; n++) resoudreLeTour(o);
      expect(leFait(o, 'expedition-rentree').length, 'prémisse : rentrés').toBe(1);
      expect(tenues(o, { garnison, defricheurs, errants })).toEqual([['garnison', true, undefined], ['defricheurs', true, undefined], ['errants', false, undefined]]);
    } finally {
      o.partie.fermer();
    }
  }, 120_000);
});

describe('l’oubli d’une compagnie en expédition (MyEdO/game#7022)', () => {
  poserLeBancDeLExpedition({}, { gardes: false });

  it('en expédition au-delà du délai, elle n’est pas oubliée ; elle l’est à la clôture qui suit sa rentrée, sans fait d’expédition', () => {
    const loin = { ...carteAuSite({ rangee: RANGEES.profanee }), routes: carteAuSite({ rangee: RANGEES.profanee }).routes.map((x) => ({ ...x, km: 40 })) };
    const o = lancer(loin, jeuDuSite(1));
    poser(o, 'Garnison', ['g1'], COMPTOIR, GUILDE);
    const defricheurs = poserSous(o, 'Défricheurs', ['d1'], COMPTOIR, GUILDE, 'explorateurs');
    try {
      const membres = designes(o, defricheurs);
      const enExpedition: boolean[] = [];
      for (let n = 0; n < 12 && compagnie(o, defricheurs); n++) {
        resoudreLeTour(o);
        const c = compagnie(o, defricheurs);
        const depuis = c?.pilotage?.libreDepuis;
        if (c?.pilotage?.expedition && depuis !== undefined) enExpedition.push(o.partie.etat().gameTime - depuis >= MINUTES_PER_DAY);
      }
      expect(enExpedition.filter(Boolean).length, 'des clôtures au-delà du délai la trouvent en expédition, et là').toBeGreaterThan(0);
      const [rentree] = leFait(o, 'expedition-rentree');
      expect([compagnie(o, defricheurs), oublis(o)], 'oubliée à la clôture du tour de sa rentrée').toEqual([undefined, [
        { genre: 'oubli', numero: rentree.fait.numero, compagnie: { id: defricheurs, nom: 'Défricheurs' }, membres, lieu: { id: COMPTOIR, nom: 'Comptoir' } },
      ]]);
      expect([leFait(o, 'expedition-perdue'), leFait(o, 'dissolution')], 'ni perte ni dissolution').toEqual([[], []]);
    } finally {
      o.partie.fermer();
    }
  }, 120_000);
});
