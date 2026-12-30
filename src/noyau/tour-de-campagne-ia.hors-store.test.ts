/** Les buts de l'IA : pesée, défense, Ambition de groupe et objectifs. MyEdO/game#5956 */
import { describe, expect, it } from 'vitest';
import { ouvrirLeLancement, type JeuOuvert, type PartieAuGroupe } from '../hote/partie';
import { GUILDE, JALOUSE, LIGUE } from '../engine/factionsDeTest.testkit';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { bibliothequeDe } from '../data/schemas/catalogue/catalogue';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { lancementDuProjet } from './lancementDeScenario';
import { emptyNarratif } from './monde/campaignNarratif';
import { lireSave, snapshotSave } from './persistance/save';
import { jeuBranche } from './branchement';
import { compagnieParId } from './compagnies';
import { garanti } from '../lib/garanti';
import { tenantDe } from '../engine/factions';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { profilDeVoyageDeLaRoute, type WorldMap } from './worldMap';
import { saisonDeLaRoute } from './meteoDeLaRoute';
import type { Ambition } from '../data/schemas/defs-scenes/narratif';
import { ordreDeLIA } from './tourDeCampagne/forces';
import {
  A,
  B,
  C,
  COMBAT_DE_ROUTE,
  CONQUERANTS,
  D,
  E,
  ENTREES,
  JEU,
  LIEUX,
  carte,
  faitsDuTour,
  jouerLesOps,
  ordonnerAuSiege,
  poser,
  poserSous,
  sceneDu,
} from './tourDeCampagne.testkit';
import { resoudreAuSiege } from '../tourAuSiege.testkit';
import {
  lancerSur,
  rouvertAvec,
  RIVALE,
  NEUTRE,
  jeuAuxProfils,
  carteDesRefuges,
  choixDeLIA,
  marche,
  vise,
  ou,
  ALLIEE,
  partieDuTour,
  AUBERGE_PAYANTE,
  couchageAPrix,
  auxButs,
  ARRIERE,
  AMBIGUE,
  poserLaBibliothequeDuTour,
} from '../tourDeCampagneAuBanc.testkit';

poserLaBibliothequeDuTour();

describe('les buts pesés de l’IA (MyEdO/game#5956)', () => {
  it('chaque but choisit sa cible : conquérir le lieu le plus proche que sa faction ne tient pas, chasser une compagnie hostile où elle se tient puis là où elle marche, défendre le lieu de sa faction vers lequel elle marche ; sans menace, tenir à sa place au but `defendre` ; le fait `ordre` porte le but et la cible (MyEdO/game#7129)', () => {
    const PROFILS = { conquerir: auxButs({ conquerir: 1 }), defendre: auxButs({ defendre: 1 }), chasser: auxButs({ chasser: 1 }) };
    const longue: WorldMap = { ...carte(), routes: carte().routes.map((r) => (r.id === 'route-3' ? { ...r, km: 100 } : r)) };
    const o = lancerSur(longue, jeuAuxProfils(PROFILS));
    try {
      const conquerant = poserSous(o, 'Conquérant', ['gc'], A, GUILDE, 'conquerir');
      const defenseur = poserSous(o, 'Défenseur', ['gd'], A, GUILDE, 'defendre');
      const chasseur = poserSous(o, 'Chasseur', ['gh'], A, GUILDE, 'chasser');
      const ligue = poser(o, 'Ligue', 'l1', E, LIGUE, false);
      expect([choixDeLIA(o, conquerant), choixDeLIA(o, defenseur), choixDeLIA(o, chasseur)], 'la ligue en E').toEqual([
        { ordre: marche(0, B), motif: vise('conquerir', E) },
        { ordre: { verbe: 'tenir' }, motif: vise('defendre', A) },
        { ordre: marche(0, B), motif: vise('chasser', E) },
      ]);
      expect(ordonnerAuSiege(o, ligue, marche(3, D)).issue).toBe('appliquee');
      resoudreAuSiege(o);
      expect(faitsDuTour(o).filter((f) => f.genre === 'ordre' && f.compagnie.id !== ligue), 'les ordres révélés et leurs motifs').toEqual([
        { genre: 'ordre', numero: 1, compagnie: { id: conquerant, nom: 'Conquérant' }, vers: { id: B, nom: 'Lieu 1' }, but: 'conquerir', cible: { id: E, nom: 'Lieu 4' } },
        { genre: 'ordre', numero: 1, compagnie: { id: defenseur, nom: 'Défenseur' }, vers: null, but: 'defendre', cible: { id: A, nom: 'Lieu 0' } },
        { genre: 'ordre', numero: 1, compagnie: { id: chasseur, nom: 'Chasseur' }, vers: { id: B, nom: 'Lieu 1' }, but: 'chasser', cible: { id: E, nom: 'Lieu 4' } },
      ]);
      expect(o.partie.etat().tourDeCampagne?.trajets[ligue]?.vers, 'la ligue marche vers D').toEqual({ lieu: D });
      expect([choixDeLIA(o, conquerant), choixDeLIA(o, defenseur), choixDeLIA(o, chasseur)], 'la ligue en marche vers D').toEqual([
        { ordre: marche(1, C), motif: vise('conquerir', E) },
        { ordre: marche(0, B), motif: vise('defendre', D) },
        { ordre: marche(1, C), motif: vise('chasser', D) },
      ]);
    } finally {
      o.partie.fermer();
    }
  });

  it('la conquête ne vise et ne prend que le lieu libre ou tenu par une faction hostile : ni l’alliée ni la neutre (MyEdO/game#5958)', () => {
    const tenants: Record<string, string | undefined> = { [A]: GUILDE, [C]: ALLIEE, [D]: LIGUE, [E]: NEUTRE };
    const tenue: WorldMap = { ...carte(), places: carte().places.map(({ tenant: _t, ...p }) => (tenants[p.id] ? { ...p, tenant: { faction: { id: tenants[p.id] as never } } } : p)) };
    const vise = lancerSur(tenue);
    try {
      const conquerant = poser(vise, 'Conquérant', 'lc', D, LIGUE);
      expect(choixDeLIA(vise, conquerant), 'de D, l’alliée en C et la neutre en E à 4 km passées, le libre B à 8 km').toEqual({ ordre: marche(2, C), motif: { but: 'conquerir', cible: { lieu: B } } });
    } finally {
      vise.partie.fermer();
    }
    const prend = lancerSur(tenue);
    try {
      for (const lieu of [A, B, C, E]) poser(prend, `Ligue ${lieu}`, `l-${lieu}`, lieu, LIGUE, false);
      resoudreAuSiege(prend);
      expect([A, B, C, E].map((lieu) => tenantDe(prend.partie.etat(), { lieu })), 'seuls l’hostile A et le libre B passent à la ligue').toEqual([
        { faction: { id: LIGUE } }, { faction: { id: LIGUE } }, { faction: { id: ALLIEE } }, { faction: { id: NEUTRE } },
      ]);
    } finally {
      prend.partie.fermer();
    }
  });

  it('l’utilité arbitre entre deux buts : le poids divisé par un plus les km sur la portée, la cible proche pondérée l’emporte ; sur sa cible, la compagnie tient et garde son motif', () => {
    const PROFILS = { egaux: auxButs({ conquerir: 1, chasser: 1 }), conquete: auxButs({ conquerir: 2, chasser: 1 }), veille: auxButs({ defendre: 1 }) };
    const o = lancerSur(carte(), jeuAuxProfils(PROFILS));
    try {
      poser(o, 'Ligue', 'l1', B, LIGUE, false);
      const egaux = poserSous(o, 'Égaux', ['ge'], C, GUILDE, 'egaux');
      const conquete = poserSous(o, 'Conquête', ['gq'], C, GUILDE, 'conquete');
      const veille = poserSous(o, 'Veille', ['gv'], B, GUILDE, 'veille');
      expect(choixDeLIA(o, egaux), 'chasser B à 4 km (1/2) passe conquérir E à 8 km (1/3)').toEqual({ ordre: marche(1, B), motif: vise('chasser', B) });
      expect(choixDeLIA(o, conquete), 'conquérir E à 8 km au poids 2 (2/3) passe chasser B (1/2)').toEqual({ ordre: marche(2, D), motif: vise('conquerir', E) });
      expect(choixDeLIA(o, veille), 'la ligue en B, que la guilde tient').toEqual({ ordre: { verbe: 'tenir' }, motif: vise('defendre', B) });
    } finally {
      o.partie.fermer();
    }
  });

  it('conquérir et chasser pèsent le rapport de forces : leurs membres debout sur la force hostile du lieu, borné à 1, multiplie l’utilité ; la cible forte cède à la faible plus lointaine', () => {
    const PROFILS = { conquiert: auxButs({ conquerir: 1 }), chasse: auxButs({ chasser: 1 }) };
    const eALaLigue: WorldMap = { ...carte(), places: carte().places.map((p) => (p.id === E ? { ...p, tenant: { faction: { id: LIGUE as never } } } : p)) };
    const o = lancerSur(eALaLigue, jeuAuxProfils(PROFILS));
    try {
      const conquerant = poserSous(o, 'Conquérant', ['lc'], E, LIGUE, 'conquiert');
      const garnison = poserSous(o, 'Garnison', ['g1', 'g2', 'g3'], D, GUILDE, undefined);
      expect(choixDeLIA(o, conquerant), 'D à 4 km sous trois gardes (1/3 ÷ 2 = 1/6) cède à C à 8 km, sans garde (1/3)').toEqual({ ordre: marche(3, D), motif: vise('conquerir', C) });
      jouerLesOps(o, { op: 'deplacerCompagnie', compagnie: { id: garnison }, vers: { lieu: { id: A } } } as GameOp);
      const sentinelle = poserSous(o, 'Sentinelle', ['g4'], D, GUILDE, undefined);
      expect(choixDeLIA(o, conquerant), 'à forces égales en D, le rapport vaut 1 : D à 4 km (1/2)').toEqual({ ordre: marche(3, D), motif: vise('conquerir', D) });
      jouerLesOps(o, { op: 'deplacerCompagnie', compagnie: { id: sentinelle }, vers: { lieu: { id: A } } } as GameOp);
      poserSous(o, 'Ligue forte', ['l1', 'l2', 'l3'], B, LIGUE, undefined);
      const chasseur = poserSous(o, 'Chasseur', ['gh'], C, GUILDE, 'chasse');
      expect(choixDeLIA(o, chasseur), 'B à 4 km sous trois ligueurs (1/6) cède à E à 8 km sous le seul conquérant (1/3)').toEqual({ ordre: marche(2, D), motif: vise('chasser', E) });
    } finally {
      o.partie.fermer();
    }
  });

  it('une compagnie alliée d’une force hostile pèse sur cette force à son lieu, jamais à un lieu sans force hostile (Lustria 18 l.13 ; MyEdO/game#7129)', () => {
    const o = lancerSur(carte(), jeuAuxProfils({ chasse: auxButs({ chasser: 1 }) }));
    try {
      poserSous(o, 'Ligue de B', ['l1', 'l2'], B, LIGUE, undefined);
      poser(o, 'Ligue de E', 'l3', E, LIGUE, false);
      const chasseur = poserSous(o, 'Chasseur', ['rh'], C, RIVALE, 'chasse');
      poser(o, 'Alliée seule', 'a1', D, ALLIEE, false);
      expect(choixDeLIA(o, chasseur), 'E à 8 km (1/3) passe B à 4 km (1/2 ÷ 2 = 1/4) ; l’alliée seule en D n’y fait aucune force à chasser').toEqual({ ordre: marche(2, D), motif: vise('chasser', E) });
      poserSous(o, 'Alliée de E', ['a2', 'a3'], E, ALLIEE, undefined);
      expect(choixDeLIA(o, chasseur), 'E sous la ligue et son alliée (1/3 ÷ 3 = 1/9) cède à B (1/4)').toEqual({ ordre: marche(1, B), motif: vise('chasser', B) });
    } finally {
      o.partie.fermer();
    }
  });

  it('la force hostile ne compte que l’alliée de la force hostile qui ne l’est pas du chasseur : ni l’alliée d’une alliée, ni l’alliée des deux, comme la rencontre (Lustria 18 l.17 ; MyEdO/game#7129)', () => {
    for (const [faction, cas] of [[ARRIERE, 'l’alliée de l’alliée'], [AMBIGUE, 'l’alliée de la ligue et de la rivale']] as const) {
      const o = lancerSur(carte(), jeuAuxProfils({ chasse: auxButs({ chasser: 1 }) }));
      try {
        poserSous(o, 'Ligue de B', ['l1', 'l2', 'l4', 'l5'], B, LIGUE, undefined);
        poser(o, 'Ligue de E', 'l3', E, LIGUE, false);
        poser(o, 'Alliée de E', 'a1', E, ALLIEE, false);
        poser(o, 'Tierce de E', 't1', E, faction, false);
        const chasseur = poserSous(o, 'Chasseur', ['rh'], C, RIVALE, 'chasse');
        expect(choixDeLIA(o, chasseur), `E sous la ligue et son alliée, sans ${cas} (1/2 ÷ 3 = 1/6), passe B sous quatre ligueurs (1/4 ÷ 2 = 1/8)`).toEqual({ ordre: marche(2, D), motif: vise('chasser', E) });
      } finally {
        o.partie.fermer();
      }
    }
  });

  it('à utilité égale, l’ordre des buts départage, puis l’id du lieu', () => {
    const PROFILS = { egaux: auxButs({ chasser: 1, conquerir: 1 }), chasse: auxButs({ chasser: 1 }) };
    const o = lancerSur(carte(), jeuAuxProfils(PROFILS));
    try {
      poser(o, 'Ligue 1', 'l1', A, LIGUE, false);
      poser(o, 'Ligue 2', 'l2', E, LIGUE, false);
      const egaux = poserSous(o, 'Égaux', ['ge'], C, GUILDE, 'egaux');
      const chasse = poserSous(o, 'Chasse', ['gh'], C, GUILDE, 'chasse');
      expect(choixDeLIA(o, egaux), 'conquérir E et chasser A ou E, à 8 km chacun').toEqual({ ordre: marche(2, D), motif: vise('conquerir', E) });
      expect(choixDeLIA(o, chasse), 'chasser A ou E, à 8 km chacun').toEqual({ ordre: marche(1, B), motif: vise('chasser', A) });
    } finally {
      o.partie.fermer();
    }
  });

  it('sous le seul but `conquerir`, à toute portée, l’IA marche vers le lieu à conquérir le plus proche par le premier pas du plus court chemin, les chemins égaux pris par l’id du lieu', () => {
    const [P, Q, R, S] = ['p', 'q', 'r', 's'].map((id) => lieuDeTest(`losange-${id}`));
    const losange: WorldMap = {
      id: 'losange', label: 'Losange',
      places: [P, Q, R, S].map((id, i) => ({ id, label: id, pos: { x: i * 10, y: 0 }, scene: { id: `scene-${id}` }, ...(id === S ? {} : { tenant: { faction: { id: GUILDE } } }) })),
      routes: [[P, R], [P, Q], [Q, S], [R, S]].map(([a, b]) => ({ id: `${a}-${b}`, a: { id: a }, b: { id: b }, km: 4, modes: ['pied'], ambush: COMBAT_DE_ROUTE })),
    };
    const o = lancerSur(losange, jeuAuxProfils({ proche: auxButs({ conquerir: 1 }, 1), loin: auxButs({ conquerir: 1 }, 1000) }));
    try {
      const proche = poserSous(o, 'Proche', ['gp'], P, GUILDE, 'proche');
      const loin = poserSous(o, 'Loin', ['gl'], P, GUILDE, 'loin');
      const parQ = { ordre: { verbe: 'deplacer', route: `${P}-${Q}`, vers: { lieu: Q }, mode: 'pied' }, motif: vise('conquerir', S) };
      expect([choixDeLIA(o, proche), choixDeLIA(o, loin)]).toEqual([parQ, parQ]);
    } finally {
      o.partie.fermer();
    }
  });

  it('la save refuse le motif gardé d’une compagnie à un lieu hors de la carte ou à un but inconnu (MyEdO/game#7013)', () => {
    const { o, g1 } = partieDuTour();
    try {
      const save = snapshotSave(o.partie.etat(), '2026-12-03T00:00:00.000Z');
      const lire = (motif: object) => lireSave(JSON.stringify({
        ...save, data: { ...save.data, compagnies: save.data.compagnies!.map((c) => (c.id === g1 ? { ...c, pilotage: { ...c.pilotage!, motif } } : c)) },
      }), null);
      expect(typeof lire(vise('conquerir', E)), 'un motif admis').toBe('object');
      expect(lire(vise('conquerir', 'lieu-fantome')), 'un lieu hors de la carte').toBe('sceneInvalide');
      expect(lire(vise('flaner', E)), 'un but inconnu').toBe('sceneInvalide');
    } finally {
      o.partie.fermer();
    }
  });

  it('le motif gardé mène la compagnie à sa cible d’un tour à l’autre, save comprise : le but plus lourd né derrière elle ne la fait pas rebrousser chemin ; à la cible, le choix revient à l’utilité (MyEdO/game#7013)', () => {
    const jeuDuGardien = jeuAuxProfils({ gardien: auxButs({ conquerir: 1, defendre: 2 }) });
    const o = lancerSur(carte(), jeuDuGardien);
    const g = poserSous(o, 'Gardien', ['gg'], C, GUILDE, 'gardien');
    resoudreAuSiege(o);
    poser(o, 'Ligue', 'l1', C, LIGUE, false);
    const r = rouvertAvec(o, (h) => h, jeuDuGardien);
    try {
      expect([ou(r, g), compagnieParId(r.partie.etat(), g)?.pilotage?.motif], 'de C, E à conquérir à 8 km : en D, le motif gardé par la save').toEqual([D, vise('conquerir', E)]);
      expect(choixDeLIA(r, g), 'défendre C derrière elle, à 4 km (2/2), passerait conquérir E à 4 km (1/2) : le motif gardé l’emporte').toEqual({ ordre: marche(3, E), motif: vise('conquerir', E) });
      resoudreAuSiege(r);
      expect(ou(r, g), 'à la cible').toBe(E);
      expect(choixDeLIA(r, g), 'à la cible, le motif gardé sort du choix : C, que la ligue a pris, à conquérir à 8 km').toEqual({ ordre: marche(3, D), motif: vise('conquerir', C) });
    } finally {
      r.partie.fermer();
    }
  });
});

describe('le but `defendre` lit les places de la compagnie (MyEdO/game#7129)', () => {
  const jeuDesGardiens = jeuAuxProfils({ defendre: auxButs({ defendre: 1 }), gardien: auxButs({ defendre: 1, chasser: 0.8 }) });

  it('sans motif de son profil, elle rentre à sa place : un établissement que tient sa faction, ou le lieu qui la déclare présente ; jamais le lieu d’une alliée', () => {
    const sansTenant = carteDesRefuges().places.map(({ presences: _p, ...p }) => p);
    const aLEtablissement: WorldMap = { ...carte(), places: sansTenant.map((p) => (p.id === D ? { ...p, services: [{ id: AUBERGE_PAYANTE, kind: { id: 'auberge' as never }, rest: { couchages: [couchageAPrix('commune', 8)] }, tenant: { faction: { id: LIGUE as never } } }] } : p)) } as never;
    const allieeSeule: WorldMap = { ...carte(), places: sansTenant };
    for (const [carteDuCas, attendu, cas] of [
      [aLEtablissement, { ordre: marche(1, C), motif: vise('defendre', D) }, 'l’établissement que tient la ligue en D'],
      [carteDesRefuges(), { ordre: marche(0, A), motif: vise('defendre', A) }, 'la présence déclarée en A, l’alliée en B passée'],
      [allieeSeule, { ordre: { verbe: 'tenir' } }, 'l’alliée en B seule : aucune place'],
    ] as const) {
      const o = lancerSur(carteDuCas, jeuDesGardiens);
      try {
        const ligue = poserSous(o, 'Ligue', ['l1'], B, LIGUE, 'defendre');
        expect(choixDeLIA(o, ligue), cas).toEqual(attendu);
      } finally {
        o.partie.fermer();
      }
    }
  });

  it('chez elle, un hostile dans sa portée, la compagnie qui défend et chasse chasse : sa place sans menace n’est qu’un dernier recours', () => {
    const o = lancerSur(carte(), jeuDesGardiens);
    try {
      const gardien = poserSous(o, 'Gardien', ['gg'], A, GUILDE, 'gardien');
      poser(o, 'Ligue', 'l1', E, LIGUE, false);
      expect(choixDeLIA(o, gardien)).toEqual({ ordre: marche(0, B), motif: vise('chasser', E) });
    } finally {
      o.partie.fermer();
    }
  });
});

/** La chaîne de `carte`, tenue par les tenants `tenants` s'ils sont donnés, des sites aux lieux `sites`, la ligue de départ
 *  en E sous le profil `profil`, à l'Ambition `ambitionId` si elle est donnée. MyEdO/game#7020 ; MyEdO/game#7113 */
const carteDeLAmbition = (ambitionId: string | undefined, profil = 'conquerants', tenants: Record<string, string> = {}, sites: readonly string[] = []): WorldMap => ({
  ...carte(),
  places: carte().places.map((p) => ({
    ...p,
    ...(tenants[p.id] ? { tenant: { faction: { id: tenants[p.id] as never } } } : {}),
    ...(sites.includes(p.id) ? { site: { table: { id: 'cite-temple' } } } : {}),
    ...(p.id === E ? { compagnies: [{ label: 'Ligue 1', profil, faction: { id: LIGUE as never }, ...(ambitionId ? { ambitionId } : {}) }] } : {}),
  })),
});

/** L'Ambition de groupe `id`, à long terme, à ses étapes `etapes`. */
const deGroupe = (id: string, etapes: Ambition['etapes']): Ambition => ({ id, titre: `Ambition ${id}`, desc: `Ambition ${id}.`, sorte: { id: 'ambition-de-groupe-longue' }, etapes });

/** Une étape `id` qui ne se solde pas, à la conduite `conduite`. */
const etape = (id: string, conduite?: Ambition['etapes'][number]['conduite']): Ambition['etapes'][number] =>
  ({ id, desc: `Étape ${id}.`, when: { kind: 'flag', expr: 'jamais' }, ...(conduite ? { conduite } : {}) });

/** La partie lancée sur la carte `worldMap` sous le jeu `jeuOuvert`, son narratif portant les Ambitions `ambitions`. */
function lancerAuNarratif(worldMap: WorldMap, ambitions: readonly Ambition[], jeuOuvert: JeuOuvert = JEU): PartieAuGroupe {
  const scenes = [...LIEUX, 'route'].map((l) => sceneDu(l));
  return ouvrirLeLancement(ENTREES, jeuOuvert, () => lancementDuProjet({ scenes, worldMap, narratif: { ...emptyNarratif(), ambitions: [...ambitions] } }, [], scenes[0].id, null), () => {});
}

const laLigue = (o: PartieAuGroupe): string => garanti(o.partie.etat().compagnies.find((c) => c.label === 'Ligue 1'), 'Ligue 1', 'ligue de départ').id;

describe('l’Ambition de groupe d’une compagnie de l’IA fixe son but (MyEdO/game#7020)', () => {
  it('la compagnie de départ reçoit son Ambition au lancement : ses étapes à sa pile, son ordre vers la cible de l’étape', () => {
    const o = lancerAuNarratif(carteDeLAmbition('prendre-c'), [deGroupe('prendre-c', [etape('c-pris', { but: 'conquerir', lieu: { id: C } })])]);
    try {
      const ligue = laLigue(o);
      expect(o.partie.etat().objectives.map(({ id, porteur }) => [id, porteur])).toEqual([['c-pris', { compagnie: ligue }]]);
      expect(choixDeLIA(o, ligue), 'C plutôt que E, son lieu').toEqual({ ordre: marche(3, D), motif: vise('conquerir', C) });
    } finally {
      o.partie.fermer();
    }
  });

  it('l’ouverture refuse une Ambition de départ inconnue, personnelle, ou donnée sous un profil sans ordres', () => {
    const { ordres: _ordres, ...sansOrdres } = CONQUERANTS;
    const personnelle: Ambition = { id: 'perso', titre: 'Ambition perso', desc: 'Ambition perso.', sorte: { id: 'ambition-longue' }, etapes: [etape('perso-1')] };
    const groupe = deGroupe('groupe', [etape('groupe-1', { but: 'explorer' })]);
    const refus = (motif: string, ambition: string) => ({ motif, lieu: 'Lieu 4', compagnie: 'Ligue 1', ambition });
    for (const [carteDuCas, attendu, jeuOuvert] of [
      [carteDeLAmbition('inconnue'), refus('ambitionInconnue', 'inconnue'), JEU],
      [carteDeLAmbition('perso'), refus('ambitionPersonnelle', 'perso'), JEU],
      [carteDeLAmbition('groupe', 'sans-ordres'), { ...refus('ambitionSansOrdres', 'groupe'), profil: 'sans-ordres' }, jeuAuxProfils({ 'sans-ordres': sansOrdres })],
    ] as const) {
      expect(() => lancerAuNarratif(carteDuCas, [personnelle, groupe], jeuOuvert)).toThrow(JSON.stringify(attendu));
      expect(jeuBranche(), 'la partie refusée est fermée').toBeNull();
    }
  });

  it('deux étapes de même but, à cibles C puis B : la première soldée en marche, le motif gardé suit B', () => {
    const o = lancerAuNarratif(carteDeLAmbition('deux-lieux'), [deGroupe('deux-lieux', [
      { ...etape('vers-c', { but: 'conquerir', lieu: { id: C } }), when: { kind: 'position', lieu: { lieu: { id: D } } } },
      etape('vers-b', { but: 'conquerir', lieu: { id: B } }),
    ])]);
    try {
      const ligue = laLigue(o);
      resoudreAuSiege(o);
      const s = o.partie.etat();
      expect([ou(o, ligue), compagnieParId(s, ligue)?.pilotage?.motif], 'prémisse : en D, son motif gardé vers C').toEqual([D, vise('conquerir', C)]);
      expect([s.objectives.map(({ id }) => id), s.objectifsSoldes.map(({ id }) => id)], 'la première étape soldée en D').toEqual([['vers-b'], ['vers-c']]);
      resoudreAuSiege(o);
      expect(faitsDuTour(o).filter((f) => f.genre === 'ordre' && f.numero === 2 && f.compagnie.id === ligue)).toEqual([
        { genre: 'ordre', numero: 2, compagnie: { id: ligue, nom: 'Ligue 1' }, vers: { id: C, nom: 'Lieu 2' }, but: 'conquerir', cible: { id: B, nom: 'Lieu 1' } },
      ]);
    } finally {
      o.partie.fermer();
    }
  });

  it('l’étape qui ne rend aucun motif, sa cible non candidate ou son but sans candidat, rend l’ordre aux poids du profil', () => {
    for (const conduite of [{ but: 'conquerir', lieu: { id: C } }, { but: 'explorer' }] as const) {
      const o = lancerAuNarratif(carteDeLAmbition('vaine', 'conquerants', { [C]: LIGUE }), [deGroupe('vaine', [etape('vaine-1', conduite)])]);
      try {
        expect(choixDeLIA(o, laLigue(o)), `${conduite.but} : conquérir E, son lieu`).toEqual({ ordre: { verbe: 'tenir' }, motif: vise('conquerir', E) });
      } finally {
        o.partie.fermer();
      }
    }
  });
});

/** Les marchands, qui commercent d'abord et explorent ensuite. */
const MARCHANDS = auxButs({ commercer: 1, explorer: 0.5 }, 10);

/** La Condition d'un objet grevé au profit de la faction jalouse, détenu par la compagnie. */
const GRIEF_DETENU = { kind: 'grief', lese: { id: JALOUSE as never }, detenu: true } as const;

describe('un objectif en cours d’une compagnie de l’IA fixe son but (MyEdO/game#7113)', () => {
  it('un objectif à sa pile sans conduite, d’un objet grevé détenu : explorer le site lointain que lèse la prise, pas le proche d’une autre faction', () => {
    const o = lancerAuNarratif(carteDeLAmbition(undefined, 'marchands', { [A]: JALOUSE }, [A, C]), [], jeuAuxProfils({ marchands: MARCHANDS }));
    try {
      const ligue = laLigue(o);
      const s = o.partie.etat();
      expect(ordreDeLIA(s, ligue), 'sans objectif, son profil : explorer le site le plus proche').toEqual({ ordre: marche(3, D), motif: vise('explorer', C) });
      const objectif = { id: 'reprendre', titre: 'L’idole', texte: 'Reprendre l’idole.', porteur: { compagnie: ligue as never }, when: GRIEF_DETENU };
      expect(ordreDeLIA({ ...s, objectives: [...s.objectives, objectif] }, ligue), 'A, que lèse la prise, plutôt que C').toEqual({ ordre: marche(3, D), motif: vise('explorer', A) });
    } finally {
      o.partie.fermer();
    }
  });

  it('explorer attend la saison propice du profil de voyage de sa route. Lustria 83 l.21', () => {
    const o = lancerAuNarratif(carteDeLAmbition(undefined, 'marchands', { [A]: JALOUSE }, [A, C]), [], jeuAuxProfils({ marchands: MARCHANDS }));
    try {
      const ligue = laLigue(o);
      const s = o.partie.etat();
      const profil = profilDeVoyageDeLaRoute(s.worldMap, 'route-3', s.catalogue);
      const profils = bibliothequeDe(s.catalogue)['profils-de-voyage.json'] as (typeof profil)[];
      const estCourante = (id: string) => id === saisonDeLaRoute(s, 'route-3', s.catalogue).id;
      const but = (saisonsPropices: typeof profil.saisons) => ordreDeLIA({
        ...s, catalogue: catalogueDeTest({ ...livreDe(s.catalogue), 'profils-de-voyage.json': profils.map((p) => (p.id === profil.id ? { ...p, saisonsPropices } : p)) }),
      }, ligue).motif?.but;
      expect(but(profil.saisons.filter(estCourante)), 'en saison').toBe('explorer');
      expect(but(profil.saisons.filter((id) => !estCourante(id))), 'hors saison').not.toBe('explorer');
    } finally {
      o.partie.fermer();
    }
  });

  it('une Ambition à deux étapes : l’étape en cours, à sa conduite, fixe le but ; la suivante, d’un objet grevé, ne pèse pas', () => {
    const ambition = deGroupe('reprendre', [etape('e1', { but: 'conquerir', lieu: { id: A } }), { id: 'e2', desc: 'Étape e2.', when: GRIEF_DETENU }]);
    const o = lancerAuNarratif(carteDeLAmbition('reprendre', 'marchands', { [C]: JALOUSE }, [A, C]), [ambition], jeuAuxProfils({ marchands: MARCHANDS }));
    try {
      const ligue = laLigue(o);
      expect(o.partie.etat().objectives.map(({ id }) => id).sort(), 'prémisse : les deux étapes à sa pile').toEqual(['e1', 'e2']);
      expect(choixDeLIA(o, ligue), 'conquérir A, pas explorer C').toEqual({ ordre: marche(3, D), motif: vise('conquerir', A) });
    } finally {
      o.partie.fermer();
    }
  });
});

describe('un objectif de position d’une compagnie de l’IA la fait tenir son lieu (MyEdO/game#7216)', () => {
  it('sans conduite d’auteur, à un lieu sans place ni force : elle y marche pour le défendre, puis y reste', () => {
    const o = lancerAuNarratif(carteDeLAmbition(undefined, 'marchands'), [], jeuAuxProfils({ marchands: MARCHANDS }));
    try {
      const ligue = laLigue(o);
      const s = o.partie.etat();
      expect(ordreDeLIA(s, ligue), 'sans objectif, rien à commercer ni explorer').toEqual({ ordre: { verbe: 'tenir' } });
      const objectif = { id: 'tenir-c', titre: 'C', texte: 'Tenir C.', porteur: { compagnie: ligue as never }, when: { kind: 'position', lieu: { lieu: { id: C as never } } } } as const;
      const avecLObjectif = { ...s, objectives: [...s.objectives, objectif] };
      expect(ordreDeLIA(avecLObjectif, ligue), 'vers C').toEqual({ ordre: marche(3, D), motif: vise('defendre', C) });
      const enC = { ...avecLObjectif, compagnies: avecLObjectif.compagnies.map((c) => (c.id === ligue ? { ...c, position: { lieu: C as never } } : c)) };
      expect(ordreDeLIA(enC, ligue), 'en C, elle y reste').toEqual({ ordre: { verbe: 'tenir' }, motif: vise('defendre', C) });
    } finally {
      o.partie.fermer();
    }
  });
});

describe('la patrouille entre les lieux de sa faction (MyEdO/game#6335)', () => {
  const JEU_DES_PATROUILLES = jeuAuxProfils({ patrouille: auxButs({ defendre: 1, chasser: 0.8, patrouiller: 0.1 }, 10) });

  it('elle marche jusqu’à chaque lieu où elle n’est pas encore passée, le plus proche d’abord, puis jusqu’à celui qu’elle a quitté depuis le plus longtemps, sans rebrousser chemin', () => {
    const o = lancerSur(carte(), JEU_DES_PATROUILLES);
    try {
      const patrouille = poserSous(o, 'Patrouille', ['gp'], B, GUILDE, 'patrouille');
      const pas = Array.from({ length: 7 }, () => {
        const { motif } = choixDeLIA(o, patrouille);
        resoudreAuSiege(o);
        return [motif?.but, motif?.cible.lieu, ou(o, patrouille)];
      });
      expect(pas).toEqual([[A, A], [B, B], [C, C], [D, D], [A, C], [A, B], [A, A]].map(([cible, lieu]) => ['patrouiller', cible, lieu]));
    } finally {
      o.partie.fermer();
    }
  });

  it('en chemin, elle ne se détourne pas pour une autre patrouille, et cède à une place menacée ; seule place de sa faction, elle la garde', () => {
    const o = lancerSur(carte(), JEU_DES_PATROUILLES);
    try {
      const patrouille = poserSous(o, 'Patrouille', ['gp'], B, GUILDE, 'patrouille');
      for (let i = 0; i < 4; i++) resoudreAuSiege(o);
      resoudreAuSiege(o);
      expect([ou(o, patrouille), choixDeLIA(o, patrouille).motif], 'prémisse : en C, vers A').toEqual([C, vise('patrouiller', A)]);
      jouerLesOps(o, { op: 'changerDeTenant', lieu: { lieu: { id: E } }, tenant: { faction: { id: GUILDE } } } as GameOp);
      expect(choixDeLIA(o, patrouille), 'E, prise dans son dos, ne la détourne pas de A').toEqual({ ordre: marche(1, B), motif: vise('patrouiller', A) });
      poser(o, 'Ligue', 'l1', D, LIGUE, false);
      expect(choixDeLIA(o, patrouille), 'D menacé').toEqual({ ordre: marche(2, D), motif: vise('defendre', D) });
    } finally {
      o.partie.fermer();
    }
    const seule = lancerSur({ ...carte(), places: carte().places.map(({ tenant, ...p }) => (p.id === B ? { ...p, tenant } : p)) }, JEU_DES_PATROUILLES);
    try {
      const patrouille = poserSous(seule, 'Patrouille', ['gp'], B, GUILDE, 'patrouille');
      expect(choixDeLIA(seule, patrouille)).toEqual({ ordre: { verbe: 'tenir' }, motif: vise('defendre', B) });
    } finally {
      seule.partie.fermer();
    }
  });
});
