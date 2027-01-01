/**
 * #5474 — la faction d'une compagnie (`Compagnie.faction`), posée par l'op du monde `changerDeFaction` jouée depuis un Flow
 * de scène (`runFlow`) : ses membres, groupe engagé et réserve, en portent les Groupes (`groupesDe`, par le lecteur de
 * faction que pose le branchement, `factionDuMembre`), un PNJ garde la sienne ; la compagnie posée à un nœud y rend sa
 * faction présente (`factionsPresentes`, lue par la Condition `presente` et la tenue du lieu en vue) ; la save la garde, et
 * refuse une faction que le catalogue de la partie ne porte pas. Plan `docs/plans/2026-12-01-lieu-unique.md` § 3.2, § 3.4
 *
 * Carte FABRIQUÉE, factions de fixture posées par le seam du catalogue (`factionsDeTest.testkit.ts`) ; la seconde compagnie
 * est créée par la partie (`deuxCompagnies`), jouée par `jouerLaCompagnie`.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ouvrirLeBanc, surUnBancHorsTest, type Banc } from './banc.testkit';
import { refusDOuvrirLeFlow, runFlow } from './effets/effets';
import { engage } from './creation/engagement.testkit';
import { deuxCompagnies } from './compagnies.testkit';
import { avecLaPosition, compagnieParId, factionDuMembre, placeDuHeros } from './compagnies';
import { jouerLaCompagnie } from './compositionDuGroupe';
import { tenueDuLieu } from './carteEnVue';
import { chargerLaSave, lireSave } from './persistance/save';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { catalogueDu } from '../engine/catalogueDu';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { bibliothequeAvecLaConfrerie, CONFRERIE, factionDeTest, GROUPE_DE_LA_CONFRERIE, GUILDE, LIGUE } from '../engine/factionsDeTest.testkit';
import { groupesDe } from '../engine/groups';
import { brancherLeCatalogue } from '../engine/policy';
import { cleDuNoeud } from '../data/schemas/grammaire/lieu';
import type { Id } from '../data/schemas/grammaire/ref';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { Condition } from '../data/schemas/grammaire/mecanique/conditions';
import type { WorldMap } from './worldMap';
import type { IdDeCompagnie } from './designations';

const BOURG = lieuDeTest('bourg');
const INCONNUE = factionDeTest('inconnue');

const carte = (): WorldMap => ({
  id: 'carte', label: 'Carte', routes: [],
  places: [{ id: BOURG, label: 'Bourg', pos: { x: 0, y: 0 }, scene: { id: 'place' }, taille: 3, presences: [GUILDE] }],
});

let banc: Banc;
let bande: IdDeCompagnie;
let candidats: IdDeCompagnie;
const g = () => banc.getState();
const changerDeFaction = (faction: Id<'faction'> | null): GameOp => ({ op: 'changerDeFaction', faction: faction === null ? null : { id: faction } });

/** Joue `ops` par un Effet `ops` d'un Flow de scène. */
const jouer = (...ops: GameOp[]) => runFlow(g, banc.setState, { kind: 'effet', effet: { type: 'ops', ops } });

/** Le refus de l'Effet `ops` qui porte `ops`. */
const refusDe = (...ops: GameOp[]) => refusDOuvrirLeFlow(g(), { kind: 'effet', effet: { type: 'ops', ops } });

/** Le héros placé `id`. */
const heros = (id: string) => placeDuHeros(g(), id)!.heros;

/** Le groupe d'un jeu à réserve, au bourg : `b1` engagé, `b2` en réserve de la compagnie du groupe, `c1` en réserve des
 *  candidats. */
function ouvrir(): void {
  banc = ouvrirLeBanc({ catalogue: bibliothequeAvecLaConfrerie(), etat: { tailleDuGroupe: 1 } });
  banc.setState({ worldMap: carte(), ...avecLaPosition(g(), { lieu: BOURG }) });
  ({ bande, candidats } = deuxCompagnies(g));
  g().recruterLeHeros(engage('b1'));
  g().recruterLeHeros(engage('b2'), bande);
  g().recruterLeHeros(engage('c1'), candidats);
}

describe('#5474 — `changerDeFaction`', () => {
  beforeEach(ouvrir);

  it('pose la faction de la compagnie du groupe seule, et `null` la retire', () => {
    const autre = compagnieParId(g(), candidats);
    jouer(changerDeFaction(CONFRERIE));
    expect(compagnieParId(g(), bande)?.faction).toBe(CONFRERIE);
    expect(compagnieParId(g(), candidats)).toEqual(autre);
    jouer(changerDeFaction(null));
    expect(Object.keys(compagnieParId(g(), bande)!)).not.toContain('faction');
    expect(compagnieParId(g(), candidats)).toEqual(autre);
  });

  it('refuse une faction inconnue du catalogue de la partie ; `null` se joue toujours', () => {
    expect(refusDe(changerDeFaction(INCONNUE))).toEqual({ motif: 'factionInconnue', id: INCONNUE });
    expect(refusDe(changerDeFaction(LIGUE))).toBeNull();
    expect(refusDe(changerDeFaction(null))).toBeNull();
  });
});

describe('#5753 — `changerDeFaction` désigne une compagnie de la partie (`compagnie`)', () => {
  beforeEach(ouvrir);
  const changerLaFaction = (compagnie: string, faction: Id<'faction'> | null): GameOp =>
    ({ op: 'changerDeFaction', compagnie: { id: compagnie }, faction: faction === null ? null : { id: faction } });

  it('pose la faction de la compagnie désignée seule, et `null` la retire ; celle du groupe intacte', () => {
    jouer(changerDeFaction(CONFRERIE));
    const duGroupe = compagnieParId(g(), bande);
    jouer(changerLaFaction(candidats, LIGUE));
    expect(compagnieParId(g(), candidats)?.faction).toBe(LIGUE);
    expect(factionDuMembre(g(), heros('c1'))).toBe(LIGUE);
    expect(compagnieParId(g(), bande)).toEqual(duGroupe);
    jouer(changerLaFaction(candidats, null));
    expect(Object.keys(compagnieParId(g(), candidats)!)).not.toContain('faction');
    expect(compagnieParId(g(), bande)).toEqual(duGroupe);
  });

  it('refuse une compagnie que la partie n’a pas ; jouée quand même, elle laisse les compagnies intactes', () => {
    const op = changerLaFaction('fantome', LIGUE);
    expect(refusDe(op)).toEqual({ motif: 'compagnieInconnue', id: 'fantome' });
    expect(refusDe(changerLaFaction('fantome', null))).toEqual({ motif: 'compagnieInconnue', id: 'fantome' });
    const { compagnies } = g();
    jouer(op);
    expect(g().compagnies).toEqual(compagnies);
  });
});

describe('#5474 — un membre d’une compagnie porte les Groupes de sa faction', () => {
  beforeEach(ouvrir);

  it('le groupe engagé et la réserve de la compagnie du groupe, membres par elle ; la réserve d’une autre, par la sienne', () => {
    jouer(changerDeFaction(CONFRERIE));
    expect(groupesDe(heros('b1'))).toContain(GROUPE_DE_LA_CONFRERIE);
    expect(groupesDe(heros('b2'))).toContain(GROUPE_DE_LA_CONFRERIE);
    expect(groupesDe(heros('c1'))).not.toContain(GROUPE_DE_LA_CONFRERIE);
    jouerLaCompagnie(g, banc.setState, candidats);
    jouer(changerDeFaction(LIGUE));
    expect([factionDuMembre(g(), heros('b1')), factionDuMembre(g(), heros('b2')), factionDuMembre(g(), heros('c1'))]).toEqual([CONFRERIE, CONFRERIE, LIGUE]);
    expect(groupesDe(heros('b1'))).toContain(GROUPE_DE_LA_CONFRERIE);
  });

  it('un héros placé est membre par sa compagnie, sa propre faction ignorée tant qu’elle en a une ; un PNJ, par la sienne', () => {
    jouer(changerDeFaction(CONFRERIE));
    const ligueur = { ...heros('b1'), faction: LIGUE };
    expect(factionDuMembre(g(), ligueur)).toBe(CONFRERIE);
    expect(groupesDe(ligueur)).toContain(GROUPE_DE_LA_CONFRERIE);
    jouer(changerDeFaction(null));
    expect([factionDuMembre(g(), ligueur), factionDuMembre(g(), heros('b1'))]).toEqual([LIGUE, undefined]);
    expect(factionDuMembre(g(), combattantDeTest({ id: 'pnj', faction: LIGUE }))).toBe(LIGUE);
  });
});

describe('#5474 — la faction d’une compagnie posée est présente à son nœud', () => {
  beforeEach(ouvrir);

  /** Joue `si condition alors drapeau` et rend le drapeau. */
  const vraie = (condition: Condition): boolean => {
    banc.setState({ flags: {} });
    runFlow(g, banc.setState, { kind: 'si', condition, alors: { kind: 'effet', effet: { type: 'setFlag', flag: 'vu' } } });
    return !!g().flags.vu;
  };
  const confrerieAuBourg: Condition = { kind: 'presente', lieu: { lieu: { id: BOURG } }, faction: { id: CONFRERIE } };

  it('`presente` d’un Flow joué (`conditionCtxDe`) : vraie après `changerDeFaction`, fausse la compagnie sortie des lieux', () => {
    expect(vraie(confrerieAuBourg)).toBe(false);
    jouer(changerDeFaction(CONFRERIE));
    expect(vraie(confrerieAuBourg)).toBe(true);
    jouer({ op: 'deplacerCompagnie', vers: null });
    expect(vraie(confrerieAuBourg)).toBe(false);
  });

  it('la tenue du lieu en vue nomme les présences déclarées, puis la faction de la compagnie posée', () => {
    jouer(changerDeFaction(CONFRERIE));
    expect(tenueDuLieu(g(), BOURG).presentes).toEqual([{ id: GUILDE, nom: 'La guilde' }, { id: CONFRERIE, nom: 'La confrérie' }]);
  });
});

describe('#5474 — la save garde la faction d’une compagnie', () => {
  beforeEach(ouvrir);

  /** Le texte de la save du banc, son `data` passé par `forger`. */
  const forgee = (forger: (data: Record<string, unknown> & { compagnies: { faction?: string }[] }) => void): string => {
    const save = JSON.parse(sauverLeBanc(banc)) as { data: Record<string, unknown> & { compagnies: { faction?: string }[] } };
    forger(save.data);
    return JSON.stringify(save);
  };
  const lue = (texte: string) => lireSave(texte, null, catalogueDu(g()));

  it('sauvée puis rechargée, la compagnie garde sa faction et ses membres ses Groupes, sous le catalogue de la fixture recomposé', () => {
    jouer(changerDeFaction(CONFRERIE));
    const texte = sauverLeBanc(banc);
    jouer(changerDeFaction(null));
    chargerSurLeBanc(banc, texte);
    expect(compagnieParId(g(), bande)?.faction).toBe(CONFRERIE);
    banc.recomposer(bibliothequeAvecLaConfrerie());
    expect(groupesDe(heros('b2'))).toContain(GROUPE_DE_LA_CONFRERIE);
  });

  it('refuse une save dont une compagnie, un tenant posé ou une attitude posée désigne une faction inconnue', () => {
    const tenant = (faction: string) => ({ [cleDuNoeud({ lieu: BOURG })]: { faction: { id: faction } } });
    expect(typeof lue(forgee((d) => { d.compagnies[0].faction = LIGUE; d.tenants = tenant(LIGUE); d.ententes = { [GUILDE]: { [LIGUE]: { score: 88 } } }; }))).toBe('object');
    expect(lue(forgee((d) => { d.compagnies[0].faction = INCONNUE; }))).toBe('sceneInvalide');
    expect(lue(forgee((d) => { d.tenants = tenant(INCONNUE); }))).toBe('sceneInvalide');
    expect(lue(forgee((d) => { d.ententes = { [INCONNUE]: { [GUILDE]: { score: 88 } } }; }))).toBe('sceneInvalide');
    expect(lue(forgee((d) => { d.ententes = { [GUILDE]: { [INCONNUE]: { score: 88 } } }; }))).toBe('sceneInvalide');
  });

  /** Le premier lieu de la carte de la save forgée `d`. */
  const lieuSauve = (d: Record<string, unknown>) => (d.worldMap as WorldMap).places[0];

  it('#5587 — refuse une save dont un nœud de la carte (tenant, présences, compagnie de départ) désigne une faction inconnue', () => {
    const auberge = (presences: string[]) => [{ id: 'auberge', kind: { id: 'auberge' }, presences, tenant: { faction: { id: GUILDE } } }];
    const depart = (faction: string) => [{ label: 'Les rôdeurs', profil: 'bande', faction: { id: faction } }];
    expect(typeof lue(forgee((d) => {
      Object.assign(lieuSauve(d), { tenant: { faction: { id: LIGUE } }, presences: [GUILDE, LIGUE], services: auberge([LIGUE]), compagnies: depart(LIGUE) });
    }))).toBe('object');
    expect(lue(forgee((d) => { lieuSauve(d).presences = [GUILDE, INCONNUE]; }))).toBe('sceneInvalide');
    expect(lue(forgee((d) => { Object.assign(lieuSauve(d), { tenant: { faction: { id: INCONNUE } } }); }))).toBe('sceneInvalide');
    expect(lue(forgee((d) => { Object.assign(lieuSauve(d), { services: auberge([INCONNUE]) }); }))).toBe('sceneInvalide');
    expect(lue(forgee((d) => { Object.assign(lieuSauve(d), { services: [{ ...auberge([])[0], tenant: { faction: { id: INCONNUE } } }] }); }))).toBe('sceneInvalide');
    expect(lue(forgee((d) => { Object.assign(lieuSauve(d), { compagnies: depart(INCONNUE) }); }))).toBe('sceneInvalide');
  });

  it('#5587 — refuse, sans lever, une save dont la tenue d’un nœud de la carte n’a pas sa forme', () => {
    expect(lue(forgee((d) => { Object.assign(lieuSauve(d), { tenant: {} }); }))).toBe('sceneInvalide');
    expect(lue(forgee((d) => { Object.assign(lieuSauve(d), { compagnies: [{ label: 'Les rôdeurs', profil: 'bande' }] }); }))).toBe('sceneInvalide');
    expect(lue(forgee((d) => { Object.assign(lieuSauve(d), { services: [{ id: 'auberge', kind: { id: 'auberge' }, presences: GUILDE }] }); }))).toBe('sceneInvalide');
  });

  it('#5587 — élague la faction inconnue d’un combattant de l’état, à tout chemin, et la nomme au joueur', () => {
    const pnj = (id: string, faction: string) => combattantDeTest({ id, camp: 'ennemis', faction: faction as Id<'faction'> });
    const texte = forgee((d) => {
      d.fichesDesPnj = [{ sceneId: 'place', fiche: pnj('garde', INCONNUE) }];
      d.travelPlan = { vehicle: pnj('coche', INCONNUE), diseasesAtStart: [] };
      d.pnjsHeberges = [{ sceneId: 'place', fiche: pnj('sbire', GUILDE) }];
    });
    const lu = lue(texte);
    if (typeof lu !== 'object') throw new Error(`save refusée : ${lu}`);
    const { etat, retraits } = chargerLaSave(lu, catalogueDu(g()));
    expect(etat.fichesDesPnj[0].fiche.faction).toBeUndefined();
    expect(etat.travelPlan?.vehicle?.faction).toBeUndefined();
    expect(etat.pnjsHeberges[0].fiche.faction).toBe(GUILDE);
    expect(retraits?.entrees).toEqual({ factions: [INCONNUE] });
  });
});

describe('#5474 — débranché, le jeu ne dit plus de quelle faction un porteur est membre', () => {
  afterEach(() => brancherLeCatalogue(null));

  it('le porteur qui a l’id d’un héros de la partie fermée lit sa propre faction', () => {
    surUnBancHorsTest((b) => {
      b.recomposer(bibliothequeAvecLaConfrerie());
      b.getState().recruterLeHeros(engage('b1'));
      runFlow(b.getState, b.setState, { kind: 'effet', effet: { type: 'ops', ops: [changerDeFaction(LIGUE)] } });
      expect(factionDuMembre(b.getState(), b.getState().party[0])).toBe(LIGUE);
    });
    const cat = bibliothequeAvecLaConfrerie();
    brancherLeCatalogue(() => cat);
    expect(groupesDe(combattantDeTest({ id: 'b1', faction: CONFRERIE }))).toContain(GROUPE_DE_LA_CONFRERIE);
  });
});
