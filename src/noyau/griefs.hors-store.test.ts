/**
 * LES GRIEFS DU MONDE (MyEdO/game#6501) : chaque prise à un site porte son grief sur l'instance de l'objet ; la puissance
 * lésée le réclame à la compagnie qui le détient, où qu'elle aille, lève sa réponse au site de la prise quand il mûrit, et
 * reprend l'objet à la compagnie qu'elle a vaincue. Lustria 85 l.23-51.
 *
 * Carte et scènes CONSTRUITES, table des sites de fixture (`sites.testkit.ts`) : le comptoir de la confrérie, les ruines
 * dans la jungle où la ligue est présente ; la confrérie et la ligue ne se sont rien.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ouvrirLeLancement, type JeuOuvert, type PartieAuGroupe } from '../hote/partie';
import { rouverteChangee } from '../hote/sauvegardes.testkit';
import { envoyerLIntention, gesteDuVerbe, intentionDuGeste, SANS_PISTE } from '../hote/geste';
import { bibliothequeDeLHote, remplacerLaBibliotheque } from '../hote/catalogue';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import { poserLeDataset } from '../data/datasetDeTest.testkit';
import { CONFRERIE, LIGUE, LIVRE_DES_FACTIONS } from '../engine/factionsDeTest.testkit';
import { lieuDeTest, regionDeTest } from '../engine/lieuDeTest.testkit';
import { MINUTES_PER_DAY } from '../engine/clock';
import { tableTotale } from '../lib/tableTotale';
import { garanti } from '../lib/garanti';
import type { FaitDuTour } from '../engine/journal';
import { lancementDuProjet } from './lancementDeScenario';
import { emptyNarratif } from './monde/campaignNarratif';
import { draineCascade } from './cascade.testkit';
import { compagnieParId } from './compagnies';
import { ciblesDuGrief, dansSaPortee, griefsDuMonde } from './griefs';
import { conditionCtxDe } from './bourseFlow';
import { evalCondition, type Condition } from '../engine/flowCore';
import { conditionCondCtxSchema } from '../data/schemas/grammaire/campagne';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { lireSave, snapshotSave } from './persistance/save';
import type { GameOp } from '../engine/ops';
import { FOUILLES, OBJETS, RANGEES, poserLaTableDesSites, rangeesDeFixture } from './sites.testkit';
import { COMBAT_DE_ROUTE, CONQUERANTS, ENTREES, jeu, jouerLesOps, poserSous, sceneDu } from './tourDeCampagne.testkit';
import type { ProfilDeCompagnie } from './profilsDeCompagnie';
import { ordreDeLIA, type ReglageDuTour } from './tourDeCampagne';
import type { WorldMap } from './worldMap';

poserLaTableDesSites(true);
poserLeDataset('citesTemples', (livre) => rangeesDeFixture(livre.map((r) => (r.id === RANGEES.profanee ? { ...r, fouilles: r.fouilles.filter((f: string) => f !== FOUILLES.defense) } : r))));
/** La poursuite de l'or s'arrête au territoire, la stèle se relève. Lustria 85 l.27, l.33, l.51 */
poserLeDataset('activities', (livre) => livre.map((a) => {
  if ((a.id as string) === FOUILLES.poursuite) return { ...a, poursuite: { ...a.poursuite!, territoire: true } };
  return (a.id as string) === FOUILLES.assaut ? { ...a, poursuite: { ...a.poursuite!, releve: true } } : a;
}) as typeof livre);

const source = { book: 'archives-de-l-empire-2', page: 82 };
/** ADE II 08 l.28-34 : la force égale, et la supérieure à deux contre un. */
const BATAILLE = {
  id: 'mass-battle', type: 'mass-battle', label: 'Puissances de fixture',
  puissanceDeBase: 50, provenanceDeLaBase: { source },
  powerEstimate: [
    { id: 'egale', label: 'Égale', allie: 50, ennemi: 50, seuil: 100, example: '', source },
    { id: 'superieure', label: 'Supérieure', allie: 50, ennemi: 10, seuil: 200, example: '', source },
  ],
  mightModifiers: [], warMachines: [], structures: [],
  hazards: { die: { n: 1, sides: 10 }, entries: Array.from({ length: 10 }, (_, i) => ({ id: `alea-${i + 1}`, min: i + 1, max: i + 1, label: `Aléa ${i + 1}`, desc: '', source })) },
};
const FACTIONS = [...LIVRE_DES_FACTIONS['factions.json'], { type: 'factions', id: CONFRERIE, label: 'La confrérie', source: { book: 'livre-de-base', page: 1 } }];

let bibliotheque: ReturnType<typeof bibliothequeDeLHote>;
beforeAll(() => {
  bibliotheque = bibliothequeDeLHote();
  remplacerLaBibliotheque({ ...BIBLIOTHEQUE, 'factions.json': FACTIONS, 'mass-battle.json': BATAILLE } as never);
});
afterAll(() => remplacerLaBibliotheque(bibliotheque));

const [COMPTOIR, RUINES] = ['comptoir', 'ruines'].map((id) => lieuDeTest(`grief-${id}`));
const JUNGLE = regionDeTest('jungle-de-fixture');

/** Les ruines dans la jungle où la ligue est présente, le comptoir de la confrérie à 4 km. */
const CARTE: WorldMap = {
  id: 'carte-des-griefs', label: 'Carte des griefs',
  places: [
    { id: COMPTOIR, label: 'Comptoir', pos: { x: 0, y: 0 }, scene: { id: `scene-${COMPTOIR}` }, tenant: { faction: { id: CONFRERIE } } },
    { id: RUINES, label: 'Ruines', pos: { x: 10, y: 0 }, scene: { id: `scene-${RUINES}` }, site: { rangee: RANGEES.profanee }, region: { id: JUNGLE } },
  ],
  routes: [{ id: 'route-des-ruines', a: { id: COMPTOIR }, b: { id: RUINES }, km: 4, modes: ['pied'], ambush: COMBAT_DE_ROUTE }],
  regions: [{ id: JUNGLE, label: 'Jungle', presences: [LIGUE] }],
};

/** Les explorateurs de la confrérie ; les vengeurs de la ligue, qui chassent. */
const EXPLORATEURS: ProfilDeCompagnie = { ...CONQUERANTS, ordres: { buts: { explorer: 1 }, portee: 10 } };
const VENGEURS: ProfilDeCompagnie = { ...CONQUERANTS, ordres: { buts: { chasser: 1 }, portee: 10 } };
/** La réponse de la ligue à chaque poursuite de fixture : les vengeurs. */
const REPONSES = tableTotale([FOUILLES.poursuite, FOUILLES.assaut, FOUILLES.expedition], () => ({ profil: 'vengeurs', label: 'Vengeurs' }));
const REGLAGE: ReglageDuTour = { duree: MINUTES_PER_DAY, rencontre: 'rencontre', rencontres: 'resumees', reponses: REPONSES as never };
const JEU = { ...jeu(REGLAGE), profilsDeCompagnie: { explorateurs: EXPLORATEURS, vengeurs: VENGEURS } } as JeuOuvert;

/** Le jeu dont seule la poursuite de l'or a sa réponse, et qui oublie en un jour une compagnie qui ne tient rien
 *  (`ReglageDuTour.oubli`). MyEdO/game#7129 */
const JEU_DE_L_OUBLI = { ...JEU, reglageDuTour: { ...REGLAGE, reponses: { [FOUILLES.poursuite]: REPONSES[FOUILLES.poursuite] }, oubli: 1 } } as JeuOuvert;

/** La partie du jeu `jeuOuvert` lancée sur `carte` sous les règles maison `regles`, la réponse au pillage mûre en un jour,
 *  le groupe vide. */
function lancer(regles: Record<string, unknown> = {}, carte: WorldMap = CARTE, jeuOuvert: JeuOuvert = JEU): PartieAuGroupe {
  const scenes = [...carte.places.map((p) => p.id), 'route'].map((l) => sceneDu(l));
  return ouvrirLeLancement({ ...ENTREES, regles: { 'reponse-au-pillage-delai': 1, ...regles } } as typeof ENTREES, jeuOuvert, () => lancementDuProjet({ scenes, worldMap: carte, narratif: emptyNarratif() }, [], scenes[0].id, null), () => {});
}

/** Le siège de l'hôte résout le tour par la porte des gestes, puis la séquence ouverte se draine. */
function resoudreLeTour(o: PartieAuGroupe): void {
  const etat = o.partie.etat();
  envoyerLIntention(o.partie, intentionDuGeste(etat, gesteDuVerbe(etat, { type: 'resoudreLeTour', args: [], siege: etat.net.mySeat }, SANS_PISTE)));
  draineCascade(() => o.partie.etat());
}

/** Les faits du tour archivés du genre `genre`. */
const leFait = (o: PartieAuGroupe, genre: FaitDuTour['genre']) => o.partie.etat().faitsDuTour.filter(({ fait }) => fait.genre === genre).map(({ fait }) => fait);

/** Les griefs du monde de `o` : compagnie qui détient, objet, puissance lésée, poursuite, site, réponses levées. */
const griefs = (o: PartieAuGroupe) => griefsDuMonde(o.partie.etat()).map((g) => [g.compagnie, g.objet.trappingId, g.grief.lese, g.grief.poursuite, g.grief.site, g.grief.levees]);
/** Les levées au journal : l'objet du grief et le lieu. */
const levees = (o: PartieAuGroupe) => leFait(o, 'levee').map((f) => f.genre === 'levee' && [f.grief?.objet.nom, f.lieu.id]);

describe('les griefs (MyEdO/game#6501)', () => {
  it('pris au site, chaque objet porte son grief ; mûr, la ligue lève sa réponse au site, qui chasse le détenteur sans hostilité de faction, le vainc et reprend l’objet', () => {
    const o = lancer();
    try {
      const c = poserSous(o, 'Défricheurs', ['d1'], COMPTOIR, CONFRERIE, 'explorateurs');
      resoudreLeTour(o);
      const depuis = griefsDuMonde(o.partie.etat())[0]?.grief.depuis;
      expect(griefs(o), 'un grief par objet pris, la ligue lésée par sa présence dans la région').toEqual([
        [c, OBJETS.or, LIGUE, FOUILLES.poursuite, RUINES, undefined],
        [c, OBJETS.stele, LIGUE, FOUILLES.assaut, RUINES, undefined],
        [c, OBJETS.plaque, LIGUE, FOUILLES.expedition, RUINES, undefined],
      ]);
      expect(levees(o), 'aucune levée avant que le grief mûrisse').toEqual([]);

      resoudreLeTour(o);
      expect(o.partie.etat().gameTime, 'prémisse : le délai d’un jour est passé').toBeGreaterThanOrEqual(depuis! + MINUTES_PER_DAY);
      expect(levees(o), 'une levée au site par grief dans sa portée ; l’or, hors de son territoire, dort').toEqual([[OBJETS.stele, RUINES], [OBJETS.plaque, RUINES]]);
      const vengeurs = o.partie.etat().compagnies.filter((x) => x.pilotage?.grief);
      expect(vengeurs.map((x) => [x.faction, x.pilotage?.profil, x.position?.lieu]), 'au profil du réglage, de la faction lésée').toEqual([[LIGUE, 'vengeurs', RUINES], [LIGUE, 'vengeurs', RUINES]]);

      resoudreLeTour(o);
      const [rencontre] = leFait(o, 'rencontre');
      expect(rencontre, 'la réclamation fait la rencontre entre la confrérie et la ligue qui ne se sont rien').toMatchObject({ lieu: { id: COMPTOIR }, camps: [[{ id: c }], vengeurs.map(({ id }) => ({ id }))] });
      expect(leFait(o, 'issue')[0], 'prémisse : la ligue l’emporte').toMatchObject({ vainqueurs: vengeurs.map(({ id }) => ({ id })) });
      expect(leFait(o, 'grief-eteint').map((f) => f.genre === 'grief-eteint' && [f.objet.nom, f.compagnie.id]), 'chaque objet réclamé rendu, son grief éteint').toEqual([[OBJETS.or, vengeurs[0].id], [OBJETS.stele, vengeurs[0].id], [OBJETS.plaque, vengeurs[0].id]]);
      expect(griefs(o)).toEqual([]);

      resoudreLeTour(o);
      expect(vengeurs.map(({ id }) => compagnieParId(o.partie.etat(), id)?.pilotage?.grief), 'le motif tombe avec le grief').toEqual([undefined, undefined]);
    } finally {
      o.partie.fermer();
    }
  }, 60_000);

  it('la Condition `grief` (MyEdO/game#7115) : fausse sans grief ; un objet grevé détenu la rend vraie à tout contexte, `detenu` à celui de la seule compagnie qui le détient, de l’IA comprise', () => {
    const o = lancer();
    try {
      const pose: Condition = { kind: 'grief', lese: { id: LIGUE } };
      const detenu: Condition = { ...pose, detenu: true };
      const lire = (compagnie?: string) => {
        const s = o.partie.etat();
        return [pose, detenu].map((cond) => evalCondition(cond, conditionCtxDe(s, compagnie), s.catalogue));
      };
      const c = poserSous(o, 'Défricheurs', ['d1'], COMPTOIR, CONFRERIE, 'explorateurs');
      expect(parserSousCatalogue(conditionCondCtxSchema, detenu, o.partie.etat().catalogue).success, 'évaluable hors combat').toBe(true);
      expect([lire(), lire(c)], 'sans grief').toEqual([[false, false], [false, false]]);
      resoudreLeTour(o);
      expect(compagnieParId(o.partie.etat(), c)?.pilotage, 'prémisse : la compagnie de l’IA détient le butin').toBeDefined();
      expect([lire(), lire(c)]).toEqual([[true, false], [true, true]]);
    } finally {
      o.partie.fermer();
    }
  }, 60_000);

  it('l’objet change de compagnie : `grief-deplace`, et la réponse vise le nouveau détenteur où il se tient', () => {
    const o = lancer();
    try {
      const c = poserSous(o, 'Défricheurs', ['d1'], COMPTOIR, CONFRERIE, 'explorateurs');
      resoudreLeTour(o);
      resoudreLeTour(o);
      const r = poserSous(o, 'Receleurs', ['r1'], COMPTOIR, CONFRERIE, undefined);
      o.partie.etat().changerDeCompagnie('d1', r);
      expect(leFait(o, 'grief-deplace').map((f) => f.genre === 'grief-deplace' && [f.objet.nom, f.de.id, f.a.id])).toEqual([[OBJETS.or, c, r], [OBJETS.stele, c, r], [OBJETS.plaque, c, r]]);
      jouerLesOps(o, { op: 'deplacerCompagnie', compagnie: { id: r }, vers: { lieu: { id: RUINES } } } as GameOp);
      resoudreLeTour(o);
      const [rencontre] = leFait(o, 'rencontre');
      const camps = rencontre?.genre === 'rencontre' ? rencontre.camps.map((camp) => camp.map(({ id }) => compagnieParId(o.partie.etat(), id)?.label ?? id)) : [];
      expect([rencontre && 'lieu' in rencontre && rencontre.lieu.id, camps], 'la ligue trouve les receleurs aux ruines ; les défricheurs, sans membre, hors de lice').toEqual([RUINES, [['Vengeurs', 'Vengeurs'], ['Receleurs']]]);
    } finally {
      o.partie.fermer();
    }
  }, 60_000);

  it('hors de son territoire, le grief de l’or dort ; revenu dans la jungle, il réclame', () => {
    const o = lancer();
    try {
      const c = poserSous(o, 'Défricheurs', ['d1'], COMPTOIR, CONFRERIE, 'explorateurs');
      resoudreLeTour(o);
      resoudreLeTour(o);
      const or = () => griefsDuMonde(o.partie.etat()).find((g) => g.objet.trappingId === OBJETS.or)!;
      expect([compagnieParId(o.partie.etat(), c)?.position?.lieu, dansSaPortee(o.partie.etat(), or().grief, c), or().grief.levees], 'au comptoir, hors de la jungle').toEqual([COMPTOIR, false, undefined]);
      jouerLesOps(o, { op: 'deplacerCompagnie', compagnie: { id: c }, vers: { lieu: { id: RUINES } } } as GameOp);
      expect(dansSaPortee(o.partie.etat(), or().grief, c), 'aux ruines, dans la jungle').toBe(true);
    } finally {
      o.partie.fermer();
    }
  }, 60_000);

  it('l’auteur qui ne détient plus l’objet est poursuivi dans sa portée, pas hors d’elle ; dissous, il n’est réclamé en aucun lieu (MyEdO/game#7023)', () => {
    let o = lancer();
    try {
      const c = poserSous(o, 'Défricheurs', ['d1', 'd2'], COMPTOIR, CONFRERIE, 'explorateurs');
      resoudreLeTour(o);
      const r = poserSous(o, 'Receleurs', ['r1'], compagnieParId(o.partie.etat(), c)!.position!.lieu, CONFRERIE, undefined);
      for (const porteur of new Set(griefsDuMonde(o.partie.etat()).map((g) => g.porteur))) o.partie.etat().changerDeCompagnie(porteur, r);
      const grief = (objet: string) => griefsDuMonde(o.partie.etat()).find((g) => g.objet.trappingId === objet)!;
      expect([OBJETS.or, OBJETS.stele].map((objet) => [grief(objet).compagnie, grief(objet).grief.auteur]), 'détenus par les receleurs, pris par les défricheurs').toEqual([[r, c], [r, c]]);
      const placer = (compagnie: string, lieu: string) => jouerLesOps(o, { op: 'deplacerCompagnie', compagnie: { id: compagnie }, vers: { lieu: { id: lieu } } } as GameOp);
      placer(r, COMPTOIR);
      placer(c, RUINES);
      o = rouverteChangee(o, (data) => ({ ...data, compagnies: data.compagnies!.map((x) => (x.id === c ? { ...x, pilotage: undefined } : x)) }), JEU);
      resoudreLeTour(o);
      expect(grief(OBJETS.or).grief.levees, 'les receleurs hors de la jungle, l’auteur dedans : la réponse à l’or se lève').toBe(1);
      const vengeur = (objet: string) => o.partie.etat().compagnies.find((x) => x.pilotage?.grief?.objet === grief(objet).objet.uid)!.id;
      expect([ciblesDuGrief(o.partie.etat(), grief(OBJETS.or)), ciblesDuGrief(o.partie.etat(), grief(OBJETS.stele))], 'l’or ne poursuit que l’auteur, resté dans la jungle ; la stèle, sans territoire, les deux').toEqual([[c], [r, c]]);
      expect(ordreDeLIA(o.partie.etat(), vengeur(OBJETS.or)).motif, 'la réponse à l’or chasse l’auteur aux ruines').toEqual({ but: 'chasser', cible: { lieu: RUINES } });
      placer(c, COMPTOIR);
      expect(ciblesDuGrief(o.partie.etat(), grief(OBJETS.or)), 'hors de la jungle, l’auteur n’est plus poursuivi pour l’or').toEqual([]);
      placer(c, RUINES);
      expect(ordreDeLIA(o.partie.etat(), vengeur(OBJETS.stele)).motif, 'la réponse à la stèle chasse l’auteur où elle se tient').toEqual({ but: 'chasser', cible: { lieu: RUINES } });

      const steleVengeur = vengeur(OBJETS.stele);
      o = rouverteChangee(o, (data) => ({ ...data, compagnies: data.compagnies!.filter((x) => x.id !== c) }), JEU);
      expect(grief(OBJETS.stele).grief.auteur, 'l’auteur dissous reste nommé').toBe(c);
      expect(ordreDeLIA(o.partie.etat(), steleVengeur).motif, 'dissous, il ne donne aucun lieu : la réponse chasse les receleurs').toEqual({ but: 'chasser', cible: { lieu: COMPTOIR } });
    } finally {
      o.partie.fermer();
    }
  }, 60_000);

  it('la réponse dont la cible a quitté sa portée ne tient plus par son grief : libre, elle est oubliée au délai (MyEdO/game#7129)', () => {
    let o = lancer({}, CARTE, JEU_DE_L_OUBLI);
    try {
      const c = poserSous(o, 'Défricheurs', ['d1'], COMPTOIR, CONFRERIE, 'explorateurs');
      resoudreLeTour(o);
      const placer = (lieu: string) => jouerLesOps(o, { op: 'deplacerCompagnie', compagnie: { id: c }, vers: { lieu: { id: lieu } } } as GameOp);
      placer(RUINES);
      o = rouverteChangee(o, (data) => ({ ...data, compagnies: data.compagnies!.map((x) => (x.id === c ? { ...x, pilotage: undefined } : x)) }), JEU_DE_L_OUBLI);
      resoudreLeTour(o);
      const or = () => griefsDuMonde(o.partie.etat()).find((g) => g.objet.trappingId === OBJETS.or)!;
      const vengeur = garanti(o.partie.etat().compagnies.find((x) => x.pilotage?.grief?.objet === or().objet.uid), OBJETS.or, 'réponse à l’or').id;
      expect(levees(o), 'prémisse : dans la jungle, la réponse à l’or se lève aux ruines').toEqual([[OBJETS.or, RUINES]]);
      placer(COMPTOIR);
      expect(ciblesDuGrief(o.partie.etat(), or()), 'prémisse : au comptoir, hors de la jungle, l’or ne poursuit personne').toEqual([]);
      resoudreLeTour(o);
      expect(compagnieParId(o.partie.etat(), vengeur)?.pilotage?.libreDepuis, 'son grief sans cible, elle est libre').toBe(o.partie.etat().gameTime);
      resoudreLeTour(o);
      expect([compagnieParId(o.partie.etat(), vengeur), leFait(o, 'oubli').map((f) => f.genre === 'oubli' && f.compagnie.id)], 'oubliée au délai').toEqual([undefined, [vengeur]]);
    } finally {
      o.partie.fermer();
    }
  }, 60_000);

  it('vaincue, la réponse à la stèle (`releve`) est relevée une fois ; à 0 relève, ni l’or ni la stèle ne relèvent', () => {
    const relevees = (regles: Record<string, unknown>) => {
      const o = lancer(regles);
      try {
        poserSous(o, 'Défricheurs', ['d1', 'd2', 'd3', 'd4', 'd5', 'd6'], COMPTOIR, CONFRERIE, 'explorateurs');
        for (let i = 0; i < 3; i++) resoudreLeTour(o);
        expect(leFait(o, 'issue')[0], 'prémisse : les défricheurs l’emportent').toMatchObject({ vainqueurs: [{ nom: 'Défricheurs' }] });
        for (let i = 0; i < 2; i++) resoudreLeTour(o);
        return levees(o);
      } finally {
        o.partie.fermer();
      }
    };
    expect(relevees({}), 'la relève de la stèle, au site').toEqual([[OBJETS.stele, RUINES], [OBJETS.plaque, RUINES], [OBJETS.stele, RUINES]]);
    expect(relevees({ 'reponse-au-pillage-releves': 0 })).toEqual([[OBJETS.stele, RUINES], [OBJETS.plaque, RUINES]]);
  }, 60_000);

  it('un site que nulle puissance ne tient ni n’occupe : le grief naît sans lésée, rien ne se lève', () => {
    const o = lancer({}, { ...CARTE, regions: [{ id: JUNGLE, label: 'Jungle' }] });
    try {
      const c = poserSous(o, 'Défricheurs', ['d1'], COMPTOIR, CONFRERIE, 'explorateurs');
      resoudreLeTour(o);
      resoudreLeTour(o);
      expect(griefs(o).map(([detenteur, objet, lese]) => [detenteur, objet, lese])).toEqual([[c, OBJETS.or, undefined], [c, OBJETS.stele, undefined], [c, OBJETS.plaque, undefined]]);
      expect(levees(o)).toEqual([]);
    } finally {
      o.partie.fermer();
    }
  }, 60_000);

  it('la sauvegarde garde les griefs ; une faction lésée inconnue ou une activité sans poursuite est refusée', () => {
    const o = lancer();
    try {
      const c = poserSous(o, 'Défricheurs', ['d1'], COMPTOIR, CONFRERIE, 'explorateurs');
      resoudreLeTour(o);
      const save = snapshotSave(o.partie.etat(), '2026-12-16T00:00:00.000Z');
      const avec = (changer: object) => JSON.stringify({ ...save, data: { ...save.data, compagnies: save.data.compagnies!.map((x) => (x.id !== c ? x : {
        ...x, reserve: x.reserve.map((m) => ({ ...m, heros: { ...m.heros, items: m.heros.items?.map((i) => (!i.grief ? i : { ...i, grief: { ...i.grief, ...changer } })) } })),
      })) } });
      expect(lireSave(avec({}), null), 'les mêmes griefs').toEqual(JSON.parse(avec({})));
      expect(lireSave(avec({ lese: 'faction-inconnue' }), null), 'faction inconnue').toBe('sceneInvalide');
      expect(lireSave(avec({ poursuite: FOUILLES.sansTest }), null), 'activité sans poursuite').toBe('sceneInvalide');
    } finally {
      o.partie.fermer();
    }
  }, 60_000);
});
