/** Repli, recrutement, levées, hostilité et assaut d'un lieu clos. MyEdO/game#5959 */
import { describe, expect, it } from 'vitest';
import { ouvrirAuGroupe, ouvrirLeLancement, type JeuOuvert, type PartieAuGroupe, type PartieOuverte } from '../hote/partie';
import { rouverteChangee } from '../hote/sauvegardes.testkit';
import { BELLIGERANTE, GUILDE, JALOUSE, LIGUE } from '../engine/factionsDeTest.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { buildScene } from './mapSpec';
import { lancementDuProjet } from './lancementDeScenario';
import { emptyNarratif } from './monde/campaignNarratif';
import { jeuBranche } from './branchement';
import { compagnieParId, effectifDeLaCompagnie } from './compagnies';
import { joursParSemaine, minutesParSemaine, MINUTES_PER_DAY } from '../engine/clock';
import type { DureeEnJours } from '../data/schemas/grammaire/valeurs/durees';
import { nomDe } from '../engine/nom';
import { tenantDe } from '../engine/factions';
import { t } from '../i18n';
import { bourseOf } from '../engine/bourse';
import { hydratePoste } from '../engine/items/postes';
import { toBrass } from '../engine/money';
import type { Combatant } from '../engine/types';
import type { WorldMap } from './worldMap';
import type { Scene } from './monde/scene';
import { plateauDeLaRencontre } from './tourDeCampagne/rencontre';
import { rencontresDuMonde } from './tourDeCampagne/croisements';
import type { OrdreDeCampagne, ReglageDuTour } from './tourDeCampagne/etat';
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
  JEU_D_UN_JOUR,
  LIEUX,
  REGLAGE,
  RECRUTEURS,
  carte,
  enVilleSur,
  faitsDuTour,
  jeu,
  ordonnerAuSiege,
  poser,
  poserSous,
  sceneDu,
} from './tourDeCampagne.testkit';
import { resoudreAuSiege } from '../tourAuSiege.testkit';
import type { ProfilDeCompagnie } from './profilsDeCompagnie';
import {
  lancerSur,
  rouvertAvec,
  tues,
  avecLesMouvements,
  membre,
  RIVALE,
  NEUTRE,
  jeuAuxProfils,
  REPLIEURS,
  carteDesRefuges,
  choixDeLIA,
  marche,
  vise,
  ou,
  carteDuChemin,
  X,
  Y,
  parXY,
  XY,
  aSous,
  AUBERGE_PAYANTE,
  couchageAPrix,
  auxButs,
  aTerre,
  poserLaBibliothequeDuTour,
} from '../tourDeCampagneAuBanc.testkit';

poserLaBibliothequeDuTour();

/** La carte du tour, D à la guilde et clos d'une enceinte, les autres lieux à la ligue, et les scènes de son lancement : l'enceinte y porte l'assaut des camps `assauts`. MyEdO/game#7566 */
const ENCEINTE = 'scene-enceinte';

const carteALEnceinte = (clos: boolean | 'batie' = true): WorldMap => ({
  ...carte(), ...(clos === 'batie' ? { enceinteBatie: { id: ENCEINTE as never } } : {}), places: carte().places.map((p) => (p.id === D && clos ? { ...p, ...(clos === 'batie' ? { services: [{ id: 'palissade', kind: { id: 'fortification' }, niveau: 1 }] as never } : { assaut: { id: ENCEINTE as never } }) } : p.id === D ? p : { ...p, tenant: { faction: { id: LIGUE } } })),
});

const scenesALEnceinte = (assauts: readonly ('groupe' | 'ennemis')[]): Scene[] => [
  ...[...LIEUX, 'route'].map((l) => sceneDu(l)),
  buildScene({
    id: ENCEINTE, label: 'Enceinte', size: [8, 8], terrain: 'herbe', heroStart: [1, 1], ambientLight: 'jour', entryPoints: { adverse: [6, 6] },
    encounters: assauts.map((siege) => ({ id: `assaut-${siege}`, siege, adversaire: { id: 'adverse' } })),
  }),
];

const lancerALEnceinte = (assauts: readonly ('groupe' | 'ennemis')[] = ['groupe', 'ennemis'], jeuOuvert: JeuOuvert = JEU, clos: true | 'batie' = true) => {
  const scenes = scenesALEnceinte(assauts);
  return ouvrirLeLancement(ENTREES, jeuOuvert, () => lancementDuProjet({ scenes, worldMap: carteALEnceinte(clos), narratif: emptyNarratif() }, [], scenes[0].id, null), () => {});
};

describe('l’assaut d’un lieu clos (MyEdO/game#7566)', () => {
  it('le lancement refuse une enceinte où l’un des deux camps n’a pas de rencontre d’assaut', () => {
    for (const assauts of [[], ['groupe'], ['ennemis']] as const) {
      expect(() => lancerALEnceinte(assauts), assauts.join()).toThrow(JSON.stringify({ motif: 'enceinteSansAssaut', lieu: 'Lieu 3', scene: ENCEINTE }));
    }
    lancerALEnceinte().partie.fermer();
  });

  it('la rencontre d’un lieu clos se joue devant son enceinte, le camp sans place au lieu à l’assaut ; entre deux étrangers au lieu, et à un lieu ouvert, sur la scène du lieu', () => {
    const o = lancerALEnceinte();
    try {
      const garde = poser(o, 'Garde', 'g1', D, GUILDE, false);
      const ligue = poser(o, 'Ligue', 'l1', D, LIGUE, false);
      const rivale = poser(o, 'Rivale', 'r1', D, RIVALE, false);
      const plateau = (lieu: string, ...camps: [string, string]) => plateauDeLaRencontre(o.partie.etat(), { lieu: { lieu: lieu as never }, camps: camps.map((id) => [id]) as never, fait: 0 });
      expect(plateau(D, ligue, garde), 'le camp du groupe assaille').toEqual({ scene: ENCEINTE, rencontre: 'assaut-groupe' });
      expect(plateau(D, garde, ligue), 'le camp adverse assaille').toEqual({ scene: ENCEINTE, rencontre: 'assaut-ennemis' });
      expect(plateau(D, ligue, rivale), 'aucun n’y tient les murs').toEqual({ scene: `scene-${D}`, rencontre: REGLAGE.rencontre });
      expect(plateau(C, ligue, garde), 'lieu ouvert').toEqual({ scene: `scene-${C}`, rencontre: REGLAGE.rencontre });
      expect(plateauDeLaRencontre(o.partie.etat(), { lieu: { lieu: D as never }, visite: ligue } as never), 'une visite').toEqual({ scene: `scene-${D}` });
    } finally {
      o.partie.fermer();
    }
  });

  it('sous son `rapportMin`, une compagnie ne chasse ni ne conquiert un lieu clos à force égale, mais bien le même lieu ouvert ; à deux pour un, ou sans seuil, elle y va', () => {
    const profils = (but: 'chasser' | 'conquerir') => {
      const sage = auxButs({ [but]: 1 }, 12);
      return jeuAuxProfils({ sage: { ...sage, ordres: { ...sage.ordres!, rapportMin: 2 / 3 } }, waaagh: sage });
    };
    for (const but of ['chasser', 'conquerir'] as const) {
      const visee = (clos: boolean, profil: string, membres: readonly string[]) => {
        const o = clos ? lancerALEnceinte(undefined, profils(but)) : lancerSur(carteALEnceinte(false), profils(but));
        try {
          poser(o, 'Garde', 'g1', D, GUILDE, false);
          return choixDeLIA(o, poserSous(o, 'Ligue', membres, E, LIGUE, profil)).motif?.cible.lieu;
        } finally {
          o.partie.fermer();
        }
      };
      expect(visee(true, 'sage', ['l1']), `${but} : clos, un contre un`).not.toBe(D);
      expect(visee(false, 'sage', ['l1']), `${but} : ouvert, un contre un`).toBe(D);
      expect(visee(true, 'sage', ['l1', 'l2']), `${but} : clos, deux contre un`).toBe(D);
      expect(visee(true, 'waaagh', ['l1']), `${but} : clos, sans seuil`).toBe(D);
    }
  });

  it.each([{ enceinte: 'd’auteur', clos: true as const }, { enceinte: 'bâtie (MyEdO/game#6075)', clos: 'batie' as const }])('devant une enceinte $enceinte, une machine de siège que ses hommes servent ouvre le lieu à force égale ; sans la moitié de l’équipe, non (MyEdO/game#7632)', ({ clos }) => {
    const sage = auxButs({ conquerir: 1 }, 12);
    const profils = jeuAuxProfils({ sage: { ...sage, ordres: { ...sage.ordres!, rapportMin: 2 / 3 } } });
    const visee = (hommes: number) => {
      const o = lancerALEnceinte(undefined, profils, clos);
      try {
        for (let i = 0; i < hommes; i++) poser(o, `Garde ${i}`, `g${i}`, D, GUILDE, false);
        const membres = Array.from({ length: hommes }, (_, i) => `l${i}`);
        const c = poserSous(o, 'Ligue', membres, E, LIGUE, 'sage');
        const sans = choixDeLIA(o, c).motif?.cible.lieu;
        o.partie.etat().ajouterLaPossession({ nature: 'engin', trappingId: 'belier-ade2', ownerId: 'l0', location: { kind: 'avec-son-proprietaire' }, items: [] });
        return [sans, choixDeLIA(o, c).motif?.cible.lieu].map((l) => l === D);
      } finally {
        o.partie.fermer();
      }
    };
    expect([visee(2), visee(3)]).toEqual([[false, false], [false, true]]);
  });

  it('des ailes, des griffes de fouisseur ou l’état d’Éthéré lui valent une machine : ses murs n’arrêtent pas qui les passe. AA 77 l.7 ; MyEdO/game#6075', () => {
    const sage = auxButs({ conquerir: 1 }, 12);
    const profils = jeuAuxProfils({ sage: { ...sage, ordres: { ...sage.ordres!, rapportMin: 2 / 3 } } });
    const visee = (trait: string | null) => {
      const o = lancerALEnceinte(undefined, profils, 'batie');
      poser(o, 'Garde', 'g0', D, GUILDE, false);
      const c = poserSous(o, 'Ligue', ['l0'], E, LIGUE, 'sage');
      const r = rouvertAvec(o, (h) => (trait && h.id === 'l0' ? { ...h, traits: [...h.traits ?? [], { id: trait as never }] } : h), profils);
      try {
        return choixDeLIA(r, c).motif?.cible.lieu === D;
      } finally {
        r.partie.fermer();
      }
    };
    expect([null, 'bestial', 'vol', 'grimpant', 'fouissement', 'ethere'].map(visee)).toEqual([false, false, true, true, true, true]);
  });
});

/** Les recruteurs sans ordres, une recrue par jour, sous le tour d'un jour. */
const RECRUTEURS_D_UN_JOUR: JeuOuvert = (() => {
  const { ordres: _ordres, ...sedentaires } = RECRUTEURS;
  return { ...JEU_D_UN_JOUR, profilsDeCompagnie: { ...JEU_D_UN_JOUR.profilsDeCompagnie, recruteurs: { ...sedentaires, periode: MINUTES_PER_DAY } } };
})();

const [S, H, N, N2, I] = ['s', 'h', 'n', 'n2', 'i'].map((id) => lieuDeTest(`vivres-${id}`));

/** La carte des vivres : S, sans Taille ni établissement ; H, agglomération que tient la guilde, à 4 km de S ; N,
 *  agglomération libre, à 8 km de S ; N2, agglomération libre, à 6 km de N ; I, l'auberge payante sans Taille, à 4 km de N. */
const carteDesVivres = (): WorldMap => {
  const auberge = { id: AUBERGE_PAYANTE, kind: { id: 'auberge' as never }, rest: { couchages: [couchageAPrix('commune', 8), couchageAPrix('repas', 3)] } };
  const lieu = (id: string, x: number, champs: object = {}) => ({ id, label: id, pos: { x, y: 0 }, scene: { id: `scene-${id}` }, ...champs });
  const route = (id: string, a: string, b: string, km: number) => ({ id, a: { id: a }, b: { id: b }, km, modes: ['pied'], ambush: COMBAT_DE_ROUTE });
  return {
    id: 'carte-des-vivres', label: 'Carte des vivres',
    places: [lieu(S, 0), lieu(H, 10, { taille: 2, tenant: { faction: { id: GUILDE } } }), lieu(N, 20, { taille: 2 }), lieu(N2, 30, { taille: 2 }), lieu(I, 40, { services: [auberge] })],
    routes: [route('s-h', S, H, 4), route('s-n', S, N, 8), route('n-n2', N, N2, 6), route('i-n', I, N, 4)],
  } as WorldMap;
};

/** Le membre affamé d'un jour. LDB 18 l.336 */
const affame = (h: Combatant): Combatant => ({ ...h, hunger: { days: 1, tests: 0, failures: 0 } });

/** La ligue des conquérants, `debout` et `tombe`, posée à `lieu` sur la carte `vivres` (la carte des vivres), rouverte,
 *  `tombe` changé par `changer` et chaque membre à `brass` sous de cuivre (`aSous`). */
function ligueAuxVivres(lieu: string, changer: (h: Combatant) => Combatant, brass = 0, vivres = carteDesVivres()): { r: PartieAuGroupe; ligue: string } {
  const o = lancerSur(vivres);
  const ligue = poserSous(o, 'Ligue', ['debout', 'tombe'], lieu, LIGUE, 'conquerants');
  return { r: rouvertAvec(o, (h) => aSous(brass)(h.id === 'tombe' ? changer(h) : h)), ligue };
}

const versParRoute = (route: string, vers: string): OrdreDeCampagne => ({ verbe: 'deplacer', route, vers: { lieu: vers as never }, mode: 'pied' });

describe('le repli, le recrutement au lieu de la faction et la dissolution (MyEdO/game#5959)', () => {
  it('sous son seuil, la compagnie se replie vers le plus proche lieu de sa faction, au même calcul d’utilité ; sans refuge, elle garde ses buts', () => {
    const jeuOuvert = jeuAuxProfils({ replieurs: REPLIEURS });
    const o = lancerSur(carteDesRefuges(), jeuOuvert);
    const ligue = poserSous(o, 'Ligue', ['r1', 'r2', 'r3'], D, LIGUE, 'replieurs');
    const neutre = poserSous(o, 'Neutre', ['n1', 'n2', 'n3'], D, NEUTRE, 'replieurs');
    const r = tues(o, ['r1', 'r2', 'n1', 'n2'], jeuOuvert);
    try {
      expect(choixDeLIA(r, ligue), 'un vivant sur trois, sous ⌈3 × 1/2⌉ : l’alliée en B à 8 km passe la présence en A à 12 km').toEqual({ ordre: marche(2, C), motif: vise('replier', B) });
      expect(choixDeLIA(r, neutre), 'la neutre, sans lieu de sa faction, ne conquiert pas D où se tient la ligue, qui ne lui est pas hostile : elle vise C').toEqual({ ordre: marche(2, C), motif: vise('conquerir', C) });
      resoudreAuSiege(r);
      expect(faitsDuTour(r).find((f) => f.genre === 'ordre' && f.compagnie.id === ligue)).toMatchObject({ vers: { id: C }, but: 'replier', cible: { id: B } });
    } finally {
      r.partie.fermer();
    }
  });

  it('au seuil, deux vivants sur trois, la compagnie poursuit ses buts', () => {
    const jeuOuvert = jeuAuxProfils({ replieurs: REPLIEURS });
    const o = lancerSur(carteDesRefuges(), jeuOuvert);
    const ligue = poserSous(o, 'Ligue', ['r1', 'r2', 'r3'], D, LIGUE, 'replieurs');
    const r = tues(o, ['r1'], jeuOuvert);
    try {
      expect(choixDeLIA(r, ligue)).toEqual({ ordre: { verbe: 'tenir' }, motif: vise('conquerir', D) });
    } finally {
      r.partie.fermer();
    }
  });

  it('une compagnie d’une faction posée sur la carte ne recrute qu’à un lieu de sa faction : où elle est présente, où son alliée tient ; une compagnie sans faction, partout', () => {
    const o = lancerSur(carteDesRefuges(), RECRUTEURS_D_UN_JOUR);
    try {
      const ailleurs = poserSous(o, 'Ligue en C', ['lc'], C, LIGUE, 'recruteurs');
      const presente = poserSous(o, 'Ligue en A', ['la'], A, LIGUE, 'recruteurs');
      const alliee = poserSous(o, 'Ligue en B', ['lb'], B, LIGUE, 'recruteurs');
      const errante = poserSous(o, 'Errants en C', ['ec'], C, null, 'recruteurs');
      resoudreAuSiege(o);
      expect([ailleurs, presente, alliee, errante].map((c) => effectifDeLaCompagnie(o.partie.etat(), c).length)).toEqual([1, 2, 2, 2]);
    } finally {
      o.partie.fermer();
    }
  });

  it('à la clôture du tour, la compagnie pilotée que la mort a vidée se dissout : elle sort de l’état, sa dissolution dite au journal où elle se tenait', () => {
    const o = lancerSur(carteDesRefuges());
    const videe = poser(o, 'Ligue', 'l1', E, LIGUE);
    const vivante = poser(o, 'Guilde', 'g1', A, GUILDE);
    const r = tues(o, ['l1'], JEU);
    try {
      resoudreAuSiege(r);
      expect(r.partie.etat().compagnies.map((c) => c.id)).toEqual([r.partie.etat().compagnieDuGroupe, vivante]);
      expect(faitsDuTour(r).filter((f) => f.genre === 'dissolution')).toEqual([{ genre: 'dissolution', numero: 1, compagnie: { id: videe, nom: 'Ligue' }, lieu: { id: E, nom: 'Lieu 4' } }]);
      expect(r.partie.etat().tourDeCampagne?.numero, 'le tour est clos').toBe(2);
    } finally {
      r.partie.fermer();
    }
  });

  it('ce que portaient la compagnie dissoute et son mort échoue à la clôture, chacun dit par son nom (MyEdO/game#7128)', () => {
    const o = lancerSur(carteDesRefuges());
    const videe = poser(o, 'Ligue', 'l1', E, LIGUE);
    const porte = (id: string, porteur: object) => ({ id, titre: id, texte: id, porteur });
    const r = tues(rouverteChangee(o, (data) => ({ ...data, objectives: [porte('du-mort', { heros: 'l1' }), porte('de-la-ligue', { compagnie: videe })] as never }), JEU), ['l1'], JEU);
    try {
      const nom = nomDe(membre(r, 'l1'));
      resoudreAuSiege(r);
      expect(r.partie.etat().compagnies.some((c) => c.id === videe), 'dissoute').toBe(false);
      expect(faitsDuTour(r).flatMap((f) => (f.genre === 'objectif-echoue' ? [[f.objectif.id, f.porteur?.nom]] : []))).toEqual([['du-mort', nom], ['de-la-ligue', 'Ligue']]);
    } finally {
      r.partie.fermer();
    }
  });

  it('dissoute la dernière compagnie de sa faction, le lieu que tient sa faction perd son tenant, sauf si une levée du réglage la nomme ; l’établissement garde le sien (MyEdO/game#7129)', () => {
    const comptoir = { lieu: E, etablissement: AUBERGE_PAYANTE };
    const aLaLigue: WorldMap = {
      ...carte(),
      places: carte().places.map((p) => (p.id === E ? { ...p, tenant: { faction: { id: LIGUE as never } }, services: [{ id: AUBERGE_PAYANTE, kind: { id: 'auberge' as never }, rest: { couchages: [couchageAPrix('commune', 8)] }, tenant: { faction: { id: LIGUE as never } } }] } : p)),
    } as never;
    for (const [jeuOuvert, tenantDuLieu, cas] of [
      [JEU, null, 'sans levée : le lieu libéré'],
      [jeuDeLevee(REGLAGE, 1_000, 10), { faction: { id: LIGUE } }, 'la ligue levée au réglage : le lieu gardé'],
    ] as const) {
      const o = lancerSur(aLaLigue, jeuOuvert);
      poser(o, 'Ligue', 'l1', E, LIGUE);
      const r = tues(o, ['l1'], jeuOuvert);
      try {
        resoudreAuSiege(r);
        expect(r.partie.etat().compagnies.some((c) => c.faction === LIGUE), `${cas} : la ligue dissoute`).toBe(false);
        expect([tenantDe(r.partie.etat(), { lieu: E }), tenantDe(r.partie.etat(), comptoir)], cas).toEqual([tenantDuLieu, { faction: { id: LIGUE } }]);
      } finally {
        r.partie.fermer();
      }
    }
  });

  it('à un lieu, la compagnie de l’IA laisse ses morts, leur bourse et leur monture prises ; un recherché mort reste (MyEdO/game#7825, MyEdO/game#6407)', () => {
    const mandat = { lieu: N, vivant: 240, poseur: GUILDE };
    for (const [casier, restent] of [[undefined, ['debout']], [{ mandats: [mandat] }, ['debout', 'tombe']]] as const) {
      const { r: sansBiens, ligue } = ligueAuxVivres(N, (h) => ({ ...h, dead: true, ...(casier && { casier: casier as never }) }), 500);
      const aLui = { ownerId: 'tombe', location: { kind: 'avec-son-proprietaire' }, items: [] };
      const biens = [{ uid: 'monture', nature: 'bete', ref: { id: 'cheval-de-monte' }, ...aLui }, { uid: 'belier', nature: 'engin', exemplaire: hydratePoste({ engin: { id: 'belier-ade2' } }, 'piece').item, ...aLui }];
      const r = rouverteChangee(sansBiens, (data) => ({ ...data, possessions: biens as unknown as typeof data.possessions }), JEU);
      try {
        resoudreAuSiege(r);
        const membres = effectifDeLaCompagnie(r.partie.etat(), ligue as never);
        expect(membres.map((h) => h.id).sort()).toEqual(restent);
        expect(toBrass(bourseOf(membres.find((h) => h.id === 'debout')!)), 'la bourse du mort avec la sienne').toBeGreaterThan(500);
        expect(r.partie.etat().possessions.map((p) => [p.uid, p.ownerId]), 'sa monture et son engin au survivant').toEqual([['monture', 'debout'], ['belier', 'debout']]);
      } finally {
        r.partie.fermer();
      }
    }
  });

  it('le mort que la compagnie laisse, venu de la garnison d’un lieu de sa faction, y est à remplacer (MyEdO/game#8019)', () => {
    const SOLDAT = 'soldat' as never;
    const carte = carteDesVivres();
    const vivres = { ...carte, places: carte.places.map((p) => (p.id === N ? { ...p, tenant: { faction: { id: LIGUE } }, effectif: { garnison: [{ id: SOLDAT, count: 3 }] } } : p)) } as WorldMap;
    for (const homme of [{ poste: 'garnison', id: SOLDAT }, undefined] as const) {
      const { r, ligue } = ligueAuxVivres(N, (h) => ({ ...h, dead: true }), 500, vivres);
      const o = rouverteChangee(r, (data) => ({ ...data, compagnies: data.compagnies!.map((c) => (c.id === ligue
        ? { ...c, reserve: c.reserve.map((m) => (m.heros.id === 'tombe' && homme ? { ...m, homme } : m)) } : c)) }), JEU);
      try {
        resoudreAuSiege(o);
        const s = o.partie.etat();
        expect(effectifDeLaCompagnie(s, ligue as never).map((h) => h.id)).toEqual(['debout']);
        const garnison = s.worldMap!.places.find((p) => p.id === N)!.effectif!.garnison!.reduce((n, { count }) => n + count, 0);
        expect(garnison + (s.postesDesLieux[N as never]?.manquants?.garnison?.[0]?.count ?? 0)).toBe(homme ? 4 : 3);
      } finally {
        o.partie.fermer();
      }
    }
  });

  it('au-dessus de son seuil, la compagnie sans le sou dont un membre hors de combat est privé travaille sur l’agglomération où elle se tient, motif replier (MyEdO/game#6112, MyEdO/game#7147)', () => {
    const { r, ligue } = ligueAuxVivres(N, (h) => affame(aTerre(h)));
    try {
      expect(choixDeLIA(r, ligue)).toEqual({ ordre: { verbe: 'travailler' }, motif: vise('replier', N) });
    } finally {
      r.partie.fermer();
    }
  });

  it('sur un lieu qui ne la nourrit pas, elle marche vers le plus proche lieu à l’abri qui la nourrit, et passe le lieu plus proche que tient un hostile, en ville comme hors de la ville (MyEdO/game#6112 ; MyEdO/game#7191)', () => {
    for (const [vivres, cas] of [[carteDesVivres(), 'hors de la ville'], [enVilleSur(carteDesVivres(), [H, N, N2]), 'en ville']] as const) {
      const { r, ligue } = ligueAuxVivres(S, (h) => affame(aTerre(h)), 0, vivres);
      try {
        expect(choixDeLIA(r, ligue), `${cas}, H, à 4 km, tenu par la guilde : N, à 8 km`).toEqual({ ordre: versParRoute('s-n', N), motif: vise('replier', N) });
      } finally {
        r.partie.fermer();
      }
    }
  });

  it('nourri, le membre hors de combat ne la retient pas : elle reprend ses buts, et sans le sou travaille où elle se tient (MyEdO/game#6112, MyEdO/game#7147)', () => {
    const { r, ligue } = ligueAuxVivres(N, aTerre);
    try {
      expect(choixDeLIA(r, ligue), 'elle conquiert N, libre, où elle se tient').toEqual({ ordre: { verbe: 'travailler' }, motif: vise('conquerir', N) });
    } finally {
      r.partie.fermer();
    }
  });

  it('vaincue, elle quitte son lieu même s’il la nourrit (MyEdO/game#6112)', () => {
    const { r: posee, ligue } = ligueAuxVivres(N, (h) => affame(aTerre(h)));
    const r = rouverteChangee(posee, (data) => ({ ...data, compagnies: data.compagnies!.map((c) => (c.id === ligue ? { ...c, vaincue: true as const } : c)) }), JEU);
    try {
      expect(choixDeLIA(r, ligue), 'N exclu : N2, à 6 km').toEqual({ ordre: versParRoute('n-n2', N2), motif: vise('replier', N2) });
    } finally {
      r.partie.fermer();
    }
  });

  it('sur un lieu à auberge sans Taille, la compagnie sans le sou n’y tient pas : elle gagne le lieu habité le plus proche ; sa bourse couvrant la note, elle y tient (MyEdO/game#6112)', () => {
    const sansLeSou = ligueAuxVivres(I, (h) => affame(aTerre(h)), 0);
    try {
      expect(choixDeLIA(sansLeSou.r, sansLeSou.ligue)).toEqual({ ordre: versParRoute('i-n', N), motif: vise('replier', N) });
    } finally {
      sansLeSou.r.partie.fermer();
    }
    const couverte = ligueAuxVivres(I, (h) => affame(aTerre(h)), 100);
    try {
      expect(choixDeLIA(couverte.r, couverte.ligue)).toEqual({ ordre: { verbe: 'tenir' }, motif: vise('replier', I) });
    } finally {
      couverte.r.partie.fermer();
    }
  });
});

/** Les conquérants sans ordres : ils tiennent leur lieu. */
const SEDENTAIRES: ProfilDeCompagnie = (({ ordres: _ordres, ...p }) => p)(CONQUERANTS);

/** Le jeu des sédentaires dont le réglage `reglage` lève la ligue sous les sédentaires, au rythme `rythme` et au plafond
 *  `plafond`. */
const jeuDeLevee = (reglage: ReglageDuTour, rythme: DureeEnJours, plafond: number): JeuOuvert => ({
  ...jeuAuxProfils({ sedentaires: SEDENTAIRES }),
  reglageDuTour: { ...reglage, levees: { [LIGUE]: { profil: 'sedentaires', label: 'Levée de la ligue', rythme, plafond } } },
});

const leveesDuTour = (o: PartieAuGroupe, numero: number) => faitsDuTour(o).filter((f) => f.genre === 'levee' && f.numero === numero);

describe('les levées (MyEdO/game#5959)', () => {
  it('la levée est échue au tour dont la fenêtre franchit un multiple de son rythme, et pas avant', () => {
    const o = lancerSur(carteDesRefuges(), jeuDeLevee(REGLAGE, 1, 10));
    try {
      const fenetres: { franchit: boolean; levees: number }[] = [];
      for (let numero = 1; numero <= 4; numero++) {
        const debut = o.partie.etat().tourDeCampagne!.debut;
        resoudreAuSiege(o);
        const fin = o.partie.etat().gameTime;
        fenetres.push({ franchit: Math.floor(fin / MINUTES_PER_DAY) > Math.floor(debut / MINUTES_PER_DAY), levees: leveesDuTour(o, numero).length });
      }
      expect(fenetres.map((f) => f.levees), 'une levée au seul tour qui franchit minuit').toEqual(fenetres.map((f) => (f.franchit ? 1 : 0)));
      expect(new Set(fenetres.map((f) => f.franchit)), 'quatre tours de 8 h : des fenêtres qui franchissent minuit et d’autres non').toEqual(new Set([true, false]));
    } finally {
      o.partie.fermer();
    }
  });

  it('chaque compagnie levée porte un nom à elle, le premier nu, les suivants numérotés à partir de 2 (MyEdO/game#7576)', () => {
    const o = lancerSur(carteDesRefuges(), jeuDeLevee(JEU_D_UN_JOUR.reglageDuTour!, 1, 3));
    try {
      for (let numero = 1; numero <= 3; numero++) resoudreAuSiege(o);
      expect(o.partie.etat().compagnies.filter((c) => c.faction === LIGUE && c.label.startsWith('Levée')).map((c) => c.label))
        .toEqual(['Levée de la ligue', 'Levée de la ligue 2', 'Levée de la ligue 3']);
    } finally {
      o.partie.fermer();
    }
  });

  it('au complet du jeu (`compagniesAuPlus`), la faction sous son plafond ne lève plus (MyEdO/game#8005)', () => {
    const pilotees = (o: PartieAuGroupe) => o.partie.etat().compagnies.filter((c) => c.pilotage);
    const ouvrir = (compagniesAuPlus?: number) => {
      const jeu = jeuDeLevee(JEU_D_UN_JOUR.reglageDuTour!, 1, 10);
      return lancerSur(carteDesRefuges(), { ...jeu, reglageDuTour: { ...jeu.reglageDuTour!, ...(compagniesAuPlus === undefined ? {} : { compagniesAuPlus }) } });
    };
    const compter = (compagniesAuPlus?: number) => {
      const o = ouvrir(compagniesAuPlus);
      try {
        const depart = pilotees(o).length;
        for (let numero = 1; numero <= 3; numero++) resoudreAuSiege(o);
        return { depart, fin: pilotees(o).length, levees: [1, 2, 3].map((numero) => leveesDuTour(o, numero).length) };
      } finally {
        o.partie.fermer();
      }
    };
    const { depart, fin, levees } = compter();
    expect({ fin, levees }, 'sans borne, une levée par jour').toEqual({ fin: depart + 3, levees: [1, 1, 1] });
    expect(compter(depart + 1), 'une place de plus que le départ').toEqual({ depart, fin: depart + 1, levees: [1, 0, 0] });
  });

  it('les véhicules du profil vont au premier membre : le chariot le suit, le navire l’attend à quai, et seul un port le lève (MyEdO/game#8024)', () => {
    const { reglageDuTour } = jeuDeLevee(JEU_D_UN_JOUR.reglageDuTour!, 1, 1);
    const refuges = carteDesRefuges();
    const aUnPort = { ...refuges, places: refuges.places.map((p) => (p.id === B ? { ...p, port: { taille: 3, richesse: 3, production: [] } } : p)) } as WorldMap;
    const o = lancerSur(aUnPort, { ...jeuAuxProfils({ sedentaires: { ...SEDENTAIRES, vehicules: ['charrette', 'cogue'] } }), reglageDuTour });
    try {
      resoudreAuSiege(o);
      const s = o.partie.etat();
      const levee = s.compagnies.find((c) => c.label === 'Levée de la ligue')!;
      const [chef] = effectifDeLaCompagnie(s, levee.id);
      expect(s.possessions.filter((p) => p.ownerId === chef.id).map((p) => [p.nature, p.location])).toEqual([
        ['vehicule', { kind: 'avec-son-proprietaire' }],
        ['navire', { kind: 'au-lieu', ref: { lieu: B } }],
      ]);
      expect(levee.position?.lieu, 'A, premier à la carte, n’est pas un port').toBe(B);
    } finally {
      o.partie.fermer();
    }
  });

  it('un rythme d’une semaine compte la semaine du calendrier : sur `joursParSemaine` tours d’un jour, la levée tombe au seul tour qui franchit un multiple de `minutesParSemaine` (MyEdO/game#7091)', () => {
    const o = lancerSur(carteDesRefuges(), jeuDeLevee(JEU_D_UN_JOUR.reglageDuTour!, { semaines: 1 }, 100));
    try {
      const { catalogue } = o.partie.etat();
      const semaine = minutesParSemaine(catalogue);
      const fenetres: { franchit: boolean; levees: number }[] = [];
      for (let numero = 1; numero <= joursParSemaine(catalogue); numero++) {
        const debut = o.partie.etat().tourDeCampagne!.debut;
        resoudreAuSiege(o);
        const fin = o.partie.etat().gameTime;
        fenetres.push({ franchit: Math.floor(fin / semaine) > Math.floor(debut / semaine), levees: leveesDuTour(o, numero).length });
      }
      expect(fenetres.map((f) => f.levees), 'une levée au seul tour qui franchit une semaine').toEqual(fenetres.map((f) => (f.franchit ? 1 : 0)));
      expect(fenetres.filter((f) => f.franchit), 'une semaine de tours d’un jour en franchit une').toHaveLength(1);
    } finally {
      o.partie.fermer();
    }
  });

  it('sous son plafond seulement, la faction lève une compagnie par échéance, chacune sous un id neuf', () => {
    const o = lancerSur(carteDesRefuges(), jeuDeLevee(JEU_D_UN_JOUR.reglageDuTour!, 1, 3));
    try {
      poserSous(o, 'Ligue', ['l1'], C, LIGUE, 'sedentaires');
      // Lues au journal tour par tour : les dés de chaque levée y entrent aussi, et il ne garde que ses dernières lignes.
      const parTour = [1, 2, 3].map((n) => {
        resoudreAuSiege(o);
        return leveesDuTour(o, n).length;
      });
      expect(parTour, 'une compagnie posée, plafond 3 : deux levées, puis rien').toEqual([1, 1, 0]);
      const levees = o.partie.etat().compagnies.filter((c) => c.label.startsWith('Levée de la ligue'));
      expect(new Set(levees.map((c) => c.id)).size).toBe(2);
      expect(o.partie.etat().compagnies.filter((c) => c.faction === LIGUE)).toHaveLength(3);
    } finally {
      o.partie.fermer();
    }
  });

  it('un tour d’une semaine lève autant de compagnies que `joursParSemaine` tours d’un jour, chacune sous le plafond (MyEdO/game#7009)', () => {
    /** Les compagnies de la ligue levées par les tours de `jours` jours chacun joués jusqu'à une semaine, au rythme d'un
     *  jour et au plafond `plafond`, et les compagnies que nomme un fait `levee`, relevées à chaque écriture : le journal ne
     *  garde que ses dernières lignes. */
    const leveesAuxTours = (jours: (J: number) => number, plafond: number) => {
      const o = lancerSur(carteDesRefuges(), jeuDeLevee(JEU_D_UN_JOUR.reglageDuTour!, 1, plafond));
      const J = joursParSemaine(o.partie.etat().catalogue);
      const r = rouvertAvec(o, (h) => h, jeuDeLevee({ ...REGLAGE, duree: jours(J) * MINUTES_PER_DAY }, 1, plafond));
      const faits = new Set<string>();
      const desabonner = r.partie.abonner((e) => {
        for (const x of e.journal) if (x.sorte === 'tour' && x.fait.genre === 'levee') faits.add(x.fait.compagnie.id);
      });
      try {
        for (let n = 0; n < J / jours(J); n++) resoudreAuSiege(r);
        return { J, compagnies: r.partie.etat().compagnies.filter((c) => c.faction === LIGUE).length, faits: faits.size };
      } finally {
        desabonner();
        r.partie.fermer();
      }
    };
    const semaine = leveesAuxTours((J) => J, 100);
    expect(semaine.compagnies, 'un tour d’une semaine au rythme d’un jour : une levée par jour franchi').toBe(semaine.J);
    expect(semaine.faits, 'chacune son fait `levee`').toBe(semaine.J);
    expect(leveesAuxTours(() => 1, 100).faits, 'autant que ses tours d’un jour').toBe(semaine.compagnies);
    expect(leveesAuxTours((J) => J, 3).compagnies, 'sous un plafond de 3 : trois, puis rien').toBe(3);
  });

  it('la levée se tient au lieu de la faction où elle compte le moins de compagnies, sans hostile vivant, égalité par l’ordre de la carte ; fait `levee` au journal', () => {
    const leveeSur = (poser: (o: PartieOuverte) => void) => {
      const o = lancerSur(carteDesRefuges(), jeuDeLevee(JEU_D_UN_JOUR.reglageDuTour!, 1, 10));
      try {
        poser(o);
        resoudreAuSiege(o);
        const [fait] = leveesDuTour(o, 1);
        const c = fait?.genre === 'levee' ? compagnieParId(o.partie.etat(), fait.compagnie.id) : undefined;
        return { fait, c: c && { faction: c.faction, lieu: c.position?.lieu, profil: c.pilotage?.profil, effectif: effectifDeLaCompagnie(o.partie.etat(), c.id).length } };
      } finally {
        o.partie.fermer();
      }
    };
    const egalite = leveeSur(() => {});
    expect(egalite.fait, 'A et B à zéro compagnie de la ligue : A, premier à la carte').toMatchObject({ genre: 'levee', numero: 1, compagnie: { nom: 'Levée de la ligue' }, lieu: { id: A, nom: 'Lieu 0' } });
    expect(egalite.c, 'posée à son lieu, ralliée, pilotée sous son profil et engagée à son effectif').toEqual({ faction: LIGUE, lieu: A, profil: 'sedentaires', effectif: 1 });
    expect(leveeSur((o) => void poserSous(o, 'Ligue', ['l1'], A, LIGUE, 'sedentaires')).fait, 'la ligue compte une compagnie en A : B').toMatchObject({ lieu: { id: B } });
    expect(leveeSur((o) => {
      poserSous(o, 'Ligue', ['l1'], A, LIGUE, 'sedentaires');
      poserSous(o, 'Guilde', ['g1'], B, GUILDE, 'sedentaires');
    }).fait, 'la guilde hostile vivante en B l’exclut : A').toMatchObject({ lieu: { id: A } });
  });

  it('l’ouverture et le lancement d’un projet refusent une levée d’une faction hors catalogue, d’un profil non déclaré, d’un rythme ou d’un plafond non entier ou nul', () => {
    const scenes = [...LIEUX, 'route'].map((l) => sceneDu(l));
    const levee = { profil: 'conquerants', label: 'Levée', rythme: { semaines: 1 }, plafond: 2 };
    const ouvrir = (levees: ReglageDuTour['levees']) => ouvrirAuGroupe(ENTREES, jeu({ ...REGLAGE, levees }), () => {}, 0, {
      campaignDoc: { scenes, startSceneId: scenes[0].id, narratif: emptyNarratif(), projet: { id: 'tour' } }, worldMap: carte(), screen: 'campaign',
    });
    const absente = 'faction-absente' as typeof LIGUE;
    expect(() => ouvrir({ [absente]: levee })).toThrow(t('refus.leveeFactionInconnue', { faction: absente }));
    expect(() => ouvrir({ [LIGUE]: { ...levee, profil: 'inconnu' } })).toThrow(t('refus.leveeProfilInconnu', { faction: LIGUE, profil: 'inconnu' }));
    expect(() => ouvrir({ [LIGUE]: { ...levee, rythme: 0 } })).toThrow(t('refus.leveeRythmeNonEntier', { faction: LIGUE, rythme: 0 }));
    expect(() => ouvrir({ [LIGUE]: { ...levee, plafond: 1.5 } })).toThrow(t('refus.leveePlafondNonEntier', { faction: LIGUE, plafond: 1.5 }));
    expect(() => ouvrir({ [LIGUE]: { ...levee, when: { kind: 'membresVivants', faction: { id: 'personne' }, min: 1 } as never } })).toThrow(t('refus.leveeCondition', { faction: LIGUE }));
    const lancer = () => ouvrirLeLancement(ENTREES, jeu({ ...REGLAGE, levees: { [LIGUE]: { ...levee, rythme: -7 } } }), () => lancementDuProjet({ scenes, worldMap: carte(), narratif: emptyNarratif() }, [], scenes[0].id, null), () => {});
    expect(lancer, 'jugé au lancement du projet').toThrow(t('refus.leveeRythmeNonEntier', { faction: LIGUE, rythme: -7 }));
    expect(jeuBranche()).toBeNull();
    ouvrir({ [LIGUE]: levee }).partie.fermer();
  });
});

describe('les crans d’hostilité et la ville (DSLF 060 l.49-51 ; Lustria 18 l.11-17 ; Lustria 20 l.9 ; MyEdO/game#7191)', () => {
  it('au lieu, la rivale ne se bat jamais ; l’hostile se bat hors de la ville, jamais en ville ; celle en guerre se bat partout', () => {
    const rencontres = (c: WorldMap, autre: string, faction: string) => {
      const o = lancerSur(c);
      try {
        const x = poser(o, 'X', 'x1', C, faction, false);
        const y = poser(o, 'Y', 'y1', C, autre, false);
        const rs = rencontresDuMonde(o.partie.etat());
        return rs.length === 0 ? 'aucune' : JSON.stringify(rs) === JSON.stringify([{ lieu: { lieu: C }, camps: [[x], [y]] }]) ? 'combat' : rs;
      } finally {
        o.partie.fermer();
      }
    };
    const releve = [carte(), enVilleSur(carte())].map((c) => [rencontres(c, GUILDE, JALOUSE), rencontres(c, LIGUE, RIVALE), rencontres(c, GUILDE, BELLIGERANTE)]);
    expect(releve, '[hors de la ville, en ville] × [rivale, hostile, en guerre]').toEqual([['aucune', 'combat', 'combat'], ['aucune', 'aucune', 'combat']]);
  });

  it('sur une route de la cité entre deux lieux hors de la ville, l’hostile croise sans se battre et gagne son bout ; celle en guerre s’y bat au croisement', () => {
    const croise = (faction: string) => {
      const o = lancerSur(enVilleSur(carteDuChemin(8), [XY]));
      const a = poser(o, 'Guilde', 'ga', X, GUILDE, false);
      const b = poser(o, 'Autre', 'ob', Y, faction, false);
      const r = avecLesMouvements(o, { ga: 4, ob: 4 });
      try {
        const { debut } = r.partie.etat().tourDeCampagne!;
        expect(ordonnerAuSiege(r, a, parXY(Y)).issue).toBe('appliquee');
        expect(ordonnerAuSiege(r, b, parXY(X)).issue).toBe('appliquee');
        resoudreAuSiege(r);
        return { rencontres: r.partie.etat().tourDeCampagne!.rencontres.map(({ fait: _f, ...x }) => x), lieux: [ou(r, a), ou(r, b)], debut, a, b };
      } finally {
        r.partie.fermer();
      }
    };
    expect(croise(LIGUE), 'l’hostile').toMatchObject({ rencontres: [], lieux: [Y, X] });
    const guerre = croise(BELLIGERANTE);
    expect(guerre.rencontres, 'en guerre').toEqual([{ route: XY, minute: guerre.debut + 60, camps: [[guerre.a], [guerre.b]] }]);
  });

  it('en ville, le lieu que tient une faction hostile reste à prendre pour la conquête et la prise sans combat ; une compagnie de cette faction qui s’y tient, sans se battre, l’en garde', () => {
    const cite = enVilleSur(carte());
    const vise = lancerSur(cite);
    try {
      const conquerant = poser(vise, 'Conquérant', 'lc', D, LIGUE);
      expect(choixDeLIA(vise, conquerant), 'D, que tient la guilde, où elle se tient').toEqual({ ordre: { verbe: 'tenir' }, motif: { but: 'conquerir', cible: { lieu: D } } });
    } finally {
      vise.partie.fermer();
    }
    const prend = lancerSur(cite);
    try {
      poser(prend, 'Ligue en A', 'la', A, LIGUE, false);
      poser(prend, 'Ligue en B', 'lb', B, LIGUE, false);
      poser(prend, 'Guilde en B', 'gb', B, GUILDE, false);
      resoudreAuSiege(prend);
      expect(prend.partie.etat().tourDeCampagne!.rencontres, 'aucune rencontre en ville').toEqual([]);
      expect([A, B].map((lieu) => tenantDe(prend.partie.etat(), { lieu })), 'A passe à la ligue ; B, où se tient la guilde, lui reste').toEqual([{ faction: { id: LIGUE } }, { faction: { id: GUILDE } }]);
    } finally {
      prend.partie.fermer();
    }
  });
});
