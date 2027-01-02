/**
 * LA MARCHE DANS UNE VILLE AU TOUR DE CAMPAGNE (MyEdO/game#7024) : d'un lieu à l'autre d'une même ville à plan
 * (`Region.plan`), l'ordre de marcher se fait sur-le-champ et le tour reste à la compagnie, au joueur comme à l'IA ; hors
 * d'elle, il attend le tour. Le départ que la carte offre (`trajetsDepuis`) est cet ordre, donné ou retiré.
 *
 * Carte et scènes CONSTRUITES (`tourDeCampagne.testkit.ts`) : la chaîne A-B-C-D-E, C, D et E dans la ville.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { LIGUE, LIVRE_DES_FACTIONS } from '../engine/factionsDeTest.testkit';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import { bibliothequeDeLHote, remplacerLaBibliotheque } from '../hote/catalogue';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { Combatant } from '../engine/types';
import { auSiege } from '../hote/geste.testkit';
import { ouvrirLeLancement, type PartieAuGroupe } from '../hote/partie';
import { trajetsDepuis } from './carteEnVue';
import { compagnieParId } from './compagnies';
import { heros } from './herosDeRencontre.testkit';
import { lancementDuProjet } from './lancementDeScenario';
import { emptyNarratif } from './monde/campaignNarratif';
import type { OrdreDeCampagne } from './tourDeCampagne/etat';
import { B, C, D, E, ENTREES, JEU, LIEUX, carte, enVilleSur, faitsDuTour, jouerLesOps, ordonnerAuSiege, poser, sceneDu } from './tourDeCampagne.testkit';
import { resoudreAuSiege } from '../tourAuSiege.testkit';
import { placeById, type WorldMap } from './worldMap';

let bibliotheque: ReturnType<typeof bibliothequeDeLHote>;
beforeAll(() => {
  bibliotheque = bibliothequeDeLHote();
  remplacerLaBibliotheque({ ...BIBLIOTHEQUE, ...LIVRE_DES_FACTIONS } as never);
});
afterAll(() => remplacerLaBibliotheque(bibliotheque));

/** La chaîne du tour, C, D et E dans la ville à plan que tient la ligue, B hors d'elle, à la guilde. */
const chaineEnVille = (): WorldMap => {
  const c = enVilleSur(carte(), [C, D, E]);
  return {
    ...c,
    regions: c.regions!.map((r) => ({ ...r, plan: { pos: { x: 30, y: 0 } } })),
    places: c.places.map((p) => ([C, D, E].includes(p.id) ? { ...p, tenant: { faction: { id: LIGUE } } } : p)),
  };
};

/** Joue `jouer` sur la partie du tour lancée sur `chaineEnVille`, passée par `changer`, le groupe `party`, fermée ensuite. */
function dansLaPartie(jouer: (o: PartieAuGroupe) => void, party: Combatant[] = [], changer: (c: WorldMap) => WorldMap = (c) => c): void {
  const scenes = [...LIEUX, 'route'].map((l) => sceneDu(l));
  const o = ouvrirLeLancement({ ...ENTREES }, JEU, () => lancementDuProjet({ scenes, worldMap: changer(chaineEnVille()), narratif: emptyNarratif() }, party, scenes[0].id, null), () => {});
  try {
    jouer(o);
  } finally {
    o.partie.fermer();
  }
}

const ou = (o: PartieAuGroupe, id: string) => compagnieParId(o.partie.etat(), id)?.position?.lieu;
const ordreDe = (o: PartieAuGroupe, id: string) => o.partie.etat().tourDeCampagne!.ordres[id];
const vers = (de: (typeof LIEUX)[number], a: (typeof LIEUX)[number]): OrdreDeCampagne =>
  ({ verbe: 'deplacer', route: `route-${Math.min(LIEUX.indexOf(de), LIEUX.indexOf(a))}`, vers: { lieu: a }, mode: 'pied' });

describe('la marche dans une ville, au tour de campagne (MyEdO/game#7024)', () => {
  it('au siège : un lieu de sa ville, elle y est, à la même minute, sans ordre pris ; un lieu hors d’elle, l’ordre attend le tour', () => dansLaPartie((o) => {
    const id = poser(o, 'Errants', 'h1', E, null, false);
    const minute = o.partie.etat().gameTime;

    ordonnerAuSiege(o, id, vers(E, D));
    expect([ou(o, id), ordreDe(o, id), o.partie.etat().gameTime]).toEqual([D, undefined, minute]);
    ordonnerAuSiege(o, id, { verbe: 'tenir' });
    ordonnerAuSiege(o, id, vers(D, C));
    expect([ou(o, id), ordreDe(o, id), o.partie.etat().gameTime], 'l’ordre reçu avant la marche est retiré').toEqual([C, undefined, minute]);
    expect(faitsDuTour(o).filter((f) => f.genre === 'arrivee').map((f) => f.lieu.id)).toEqual([D, C]);

    ordonnerAuSiege(o, id, vers(C, B));
    expect([ou(o, id), ordreDe(o, id)]).toEqual([C, vers(C, B)]);
  }));

  it('dans une contrée à plan, qui n’est pas une ville, l’ordre attend le tour', () => dansLaPartie((o) => {
    const id = poser(o, 'Errants', 'h1', E, null, false);
    ordonnerAuSiege(o, id, vers(E, D));
    expect([ou(o, id), ordreDe(o, id)]).toEqual([E, vers(E, D)]);
  }, [], (c) => ({ ...c, regions: c.regions!.map(({ milieux: _, provenanceDesMilieux: __, ...r }) => r) })));

  it('dans une contrée à plan aux milieux de ville, plus large qu’une localité, l’ordre attend le tour (#8124)', () => dansLaPartie((o) => {
    const id = poser(o, 'Errants', 'h1', E, null, false);
    ordonnerAuSiege(o, id, vers(E, D));
    expect([ou(o, id), ordreDe(o, id)]).toEqual([E, vers(E, D)]);
  }, [], (c) => ({ ...c, regions: c.regions!.map((r) => ({ ...r, etendue: 'province' as const, provenanceDeLEtendue: { maison: 'contrée de la fixture' } })) })));

  it('au groupe en scène, la carte ouverte : il sort de sa scène, la carte se ferme et l’écran du lieu où il entre s’ouvre', () => dansLaPartie((o) => {
    const { compagnieDuGroupe } = o.partie.etat();
    jouerLesOps(o, { op: 'deplacerCompagnie', compagnie: { id: compagnieDuGroupe! }, vers: { lieu: { id: E } } } as GameOp);
    const enScene = o.partie.etat();
    expect([enScene.lieuOuvert, enScene.enSceneDepuis !== null], 'en scène').toEqual([false, true]);
    enScene.ouvrirLaCarte();
    ordonnerAuSiege(o, compagnieDuGroupe!, vers(E, D));
    const { lieuOuvert, enSceneDepuis, worldMapOpen } = o.partie.etat();
    expect({ ou: ou(o, compagnieDuGroupe!), lieuOuvert, enSceneDepuis, worldMapOpen }).toEqual({ ou: D, lieuOuvert: true, enSceneDepuis: null, worldMapOpen: false });
  }, [heros('meneur', 40, [])]));

  it('à l’IA : la compagnie traverse sa ville et en sort par la route dans le même tour', () => dansLaPartie((o) => {
    const id = poser(o, 'Ligue', 'l1', E, LIGUE);
    resoudreAuSiege(o);
    expect(faitsDuTour(o).flatMap((f) => (f.genre === 'arrivee' && f.compagnie.id === id ? [f.lieu.id] : []))).toEqual([D, C, B]);
    expect(ou(o, id)).toBe(B);
  }));
});

describe('le départ qu’offre la carte, au tour de campagne (`trajetsDepuis`, MyEdO/game#7024)', () => {
  /** L'offre du groupe de `o` de partir de son lieu par la route `route`. */
  const offre = (o: PartieAuGroupe, route: string) => {
    const s = o.partie.etat();
    const [mode] = trajetsDepuis(s, s.worldMap!, placeById(s.worldMap!, ou(o, s.compagnieDuGroupe!)!)!).find((x) => x.route === route)!.modes;
    return mode;
  };
  const presser = (o: PartieAuGroupe, route: string) => {
    const { geste } = offre(o, route);
    auSiege(o, geste.verbe, [...geste.args]);
  };

  it('est l’ordre de marcher de la compagnie du groupe, sous la carte ouverte aussi : donné, il s’offre à retirer ; sa durée hors de la ville, aucune dedans', () => dansLaPartie((o) => {
    const { compagnieDuGroupe } = o.partie.etat();
    ordonnerAuSiege(o, compagnieDuGroupe!, vers(LIEUX[0], B));
    expect(ordreDe(o, compagnieDuGroupe!)).toEqual(vers(LIEUX[0], B));
    expect(offre(o, 'route-0')).toMatchObject({ donne: true, refus: null });
    presser(o, 'route-0');
    expect([ordreDe(o, compagnieDuGroupe!), offre(o, 'route-0').donne]).toEqual([{ verbe: 'tenir' }, false]);
    o.partie.etat().ouvrirLaCarte();
    presser(o, 'route-0');
    expect(ordreDe(o, compagnieDuGroupe!)).toEqual(vers(LIEUX[0], B));
    expect(offre(o, 'route-0').jours, 'hors de la ville, sa durée').toBeGreaterThan(0);

    auSiege(o, 'fenetreFermer', ['carteDuMonde']);
    jouerLesOps(o, { op: 'deplacerCompagnie', compagnie: { id: compagnieDuGroupe! }, vers: { lieu: { id: E } } } as GameOp);
    expect(offre(o, 'route-3')).toMatchObject({ donne: false, jours: null });
    presser(o, 'route-3');
    expect([ou(o, compagnieDuGroupe!), ordreDe(o, compagnieDuGroupe!)]).toEqual([D, undefined]);
  }, [heros('meneur', 40, [])]));

  it('un ordre donné, devenu refusé, se retire encore', () => dansLaPartie((o) => {
    const { compagnieDuGroupe } = o.partie.etat();
    presser(o, 'route-0');
    o.partie.jouerLeFlowDeScene({ flow: { kind: 'effet', effet: { type: 'ops', on: 'groupe', ops: [{ op: 'condition', id: { id: 'inconscient' }, value: 1 }] } } } as never);
    expect(offre(o, 'route-0')).toMatchObject({ donne: true, refus: null });
    presser(o, 'route-0');
    expect(ordreDe(o, compagnieDuGroupe!)).toEqual({ verbe: 'tenir' });
    expect(offre(o, 'route-0')).toMatchObject({ donne: false, refus: { motif: 'sansMembreDebout' } });
  }, [heros('meneur', 40, [])]));
});
