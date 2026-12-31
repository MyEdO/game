/**
 * PRÉPARER LE DÉPART (MyEdO/game#5602) : avant une route qui passe la nuit dehors, le groupe lit ce qu'il lui manque,
 * l'achète à l'étal du lieu sans toucher à l'argent gardé, engage ou affiche pour un poste que nul ne tient, puis part.
 * La carte est DÉCLARÉE par la suite ; l'étal, l'auberge et les Activités se lisent au catalogue.
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { bourseOf, withBourseMoney } from '../engine/bourse';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { etablissementDeTest, lieuDeTest, regionDeTest } from '../engine/lieuDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { fromBrass, toBrass } from '../engine/money';
import { collectionDuCatalogue } from '../data/schemas/catalogue/catalogue';
import { garanti } from '../lib/garanti';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { engage } from './creation/engagement.testkit';
import { departEnVue, epargneDuGroupe, idsAAcheter, TOUT } from './preparerLeDepart';
import { previsionsDeTrajet, sePrepare } from './previsionsDeTrajet';
import type { WorldMap } from './worldMap';

const [BOURG, FORT] = [lieuDeTest('bourg'), lieuDeTest('fort')];
const ROUTE = 'route-du-fort';
const sortes = collectionDuCatalogue('lieuxServices', catalogueDuBanc());
const PROFILS = collectionDuCatalogue('profilsDeVoyage', catalogueDuBanc()).map((x) => x.id);
const HEBERGEMENT = garanti(sortes.find((x) => x.hebergement), 'hebergement', 'service d’hébergement').id;
const services = (lieu: string, kinds: readonly string[]) => kinds.map((id, i) => ({ id: etablissementDeTest(`${lieu}-${i}`), label: id, kind: { id } }));
/** Le Bourg, ses services de sorte `kinds`, et le Fort, ceux de sorte `auFort`, à trois Étapes sans auberge, sous le profil de voyage `profil`. */
const carte = (kinds: readonly string[], profil: string, auFort: readonly string[] = []): WorldMap => ({
  id: 'carte', label: 'Carte', regions: [{ id: regionDeTest('pays'), label: 'Pays', profilDeVoyage: { id: profil } }],
  places: [
    { id: BOURG, label: 'Bourg', pos: { x: 0, y: 0 }, taille: 3, scene: { id: 'scene-bourg' }, services: services('bourg', kinds) },
    { id: FORT, label: 'Fort', pos: { x: 10, y: 0 }, taille: 3, scene: { id: 'scene-fort' }, services: services('fort', auFort) },
  ],
  routes: [{ id: ROUTE, a: { id: BOURG }, b: { id: FORT }, km: 100, modes: ['pied'], etapes: 3, region: { id: regionDeTest('pays') } }],
}) as never;

describe('Préparer le départ (MyEdO/game#5602)', () => {
  let banc: Banc;
  const s = () => banc.getState();
  const depart = () => garanti(departEnVue(s()), ROUTE, 'départ en vue');
  const poser = (kinds: readonly string[], profil = PROFILS[0], brass = 24_000) => {
    banc = ouvrirLeBanc();
    s().recruterLeHeros(engage('h1'));
    banc.setState({ worldMap: carte(kinds, profil), party: s().party.map((h) => withBourseMoney(h, fromBrass(brass), idsDeTest)), compagnies: s().compagnies.map((c) => ({ ...c, position: { lieu: BOURG } })) });
    s().ouvrirLesPreparatifs(ROUTE, 'pied');
  };
  /** La première sorte de service dont l'étal vend de quoi partir. */
  const etal = () => garanti(sortes.map((x) => x.id).find((id) => { poser([id]); return idsAAcheter(s()).length > 0; }), 'etal', 'étal qui équipe');

  beforeEach(() => poser([HEBERGEMENT]));

  it('dit où l’on va, combien de jours, ce qui manque et l’argent gardé ; renoncer ferme la fenêtre', () => {
    const d = depart();
    expect([d.vers, d.bouches, d.preparatifs.some((p) => p.sorte === 'vivres' && p.present < p.requis)]).toEqual(['Fort', 1, true]);
    expect(d.jours).toBeGreaterThanOrEqual(3);
    expect(toBrass(d.argent.epargne)).toBe(epargneDuGroupe(s()));
    s().fenetreFermer('preparatifs');
    expect(departEnVue(s())).toBeNull();
  });

  it('« Tout acheter » prend ce que l’étal vend, sans entamer l’argent gardé', () => {
    poser([etal()]);
    const { min, max } = { min: epargneDuGroupe(s()), max: 24_000 };
    const vises = depart().preparatifs.filter((p) => p.achat);
    expect(depart().tout !== null, 'un seul achat a déjà son bouton').toBe(vises.length > 1);
    s().fenetreChoisir('preparatifs', 'acheter', TOUT);
    for (const p of vises) expect(depart().preparatifs.find((x) => x.id === p.id)!.present, p.id).toBeGreaterThan(p.present);
    const reste = toBrass(bourseOf(s().party[0]));
    expect([reste < max, reste >= min]).toEqual([true, true]);
    expect(depart().tout, 'plus rien à prendre').toBeNull();
  });

  it('ce qui ne se vend pas au lieu dit où il se vend, et « introuvable » quand nul étal ne le tient (MyEdO/game#7939)', () => {
    const sorte = etal();
    const vises = depart().preparatifs.filter((p) => p.achat).map((p) => p.id);
    poser([HEBERGEMENT]);
    const refus = () => depart().preparatifs.filter((p) => vises.includes(p.id)).map((p) => p.refus);
    expect(refus()).toEqual(vises.map(() => ({ motif: 'absentDesEtals' })));
    banc.setState({ worldMap: carte([HEBERGEMENT], PROFILS[0], [sorte]) });
    expect(refus()).toEqual(vises.map(() => ({ motif: 'enVenteAilleurs', lieu: 'Fort' })));
  });

  it('le retour ne se prépare pas quand le bout, ou un lieu du chemin à moins d’un jour de lui, vend des vivres', () => {
    const vend = etal();
    const CHATEAU = lieuDeTest('chateau');
    const allerRetour = (auFort: readonly string[], jours: number) => {
      const { places, routes, ...reste } = carte([HEBERGEMENT], PROFILS[0], auFort);
      const montee = { ...routes[0], id: 'montee', a: { id: FORT }, b: { id: CHATEAU }, km: 1 };
      banc.setState({ worldMap: { ...reste, places: [...places, { ...places[1], id: CHATEAU, label: 'Château', services: [] }], routes: [...routes, montee] } });
      const troncon = (route: (typeof routes)[number], vers: typeof BOURG, n: number) => ({ route, mode: 'pied' as const, vers, jours: n, passage: 0, peages: 0, etapes: undefined });
      return previsionsDeTrajet(s() as never, 'groupe', {
        aller: [troncon(routes[0], FORT, 3), troncon(montee, CHATEAU, jours)], sejour: 7, retour: [troncon(montee, FORT, jours), troncon(routes[0], BOURG, 3)],
      }).allerRetour;
    };
    expect([allerRetour([vend], 0), allerRetour([vend], 1), allerRetour([], 0)]).toEqual([false, true, true]);
  });

  it('toute la bourse gardée, rien ne s’achète', () => {
    poser([etal()]);
    s().fenetreChoisir('preparatifs', 'epargne', 24_000);
    expect([depart().tout, idsAAcheter(s())]).toEqual([null, []]);
  });

  it('un poste que nul ne tient se cherche à l’auberge : qui s’y trouve s’engage à gages, l’affiche se pose et se retire', () => {
    garanti(PROFILS.find((id) => { poser([HEBERGEMENT], id); return depart().postes.some((p) => p.recruter); }), 'profil', 'profil de voyage à poste réservé');
    const cherche = garanti(depart().postes.find((p) => p.recruter), 'poste', 'poste à pourvoir').activite!.id;
    s().fenetreChoisir('preparatifs', 'poste', cherche);
    const { affiche } = garanti(depart().recrutement, cherche, 'recrutement en vue');
    expect(affiche?.posee).toBe(false);
    s().fenetreChoisir('preparatifs', 'epingler', true);
    expect([depart().recrutement?.affiche?.posee, s().affiches.length]).toEqual([true, 1]);
    s().fenetreChoisir('preparatifs', 'epingler', false);
    expect(s().affiches).toEqual([]);
    const [candidat] = depart().recrutement!.candidats;
    if (candidat) {
      s().fenetreChoisir('preparatifs', 'engager', candidat.id);
      expect([depart().recrutement, depart().bouches]).toEqual([null, 2]);
    }
    s().fenetreChoisir('preparatifs', 'poste', null);
    expect(depart().recrutement).toBeNull();
  });

  it('un convoi à livrer montre sa cargaison, et combien de gardes sa valeur demande (LDB 75 l.17-22)', () => {
    expect([depart().cargaison, depart().postes.some((p) => p.requis !== undefined)]).toEqual([null, false]);
    const when = { kind: 'all', of: [{ kind: 'hasItem', objet: { id: 'marchandises' } }, { kind: 'position', lieu: { lieu: { id: FORT } } }] };
    const ballot = { ...itemFromTrappingById('marchandises', idsDeTest)!, valeurDeMarche: fromBrass(12_000) };
    banc.setState({
      objectives: [{ id: 'livraison', titre: 'Livrer.', texte: 'Livrer.', when } as never],
      party: s().party.map((h) => ({ ...h, items: [...(h.items ?? []), ballot] })),
    });
    const { cargaison, postes } = depart();
    expect([cargaison?.vers, toBrass(cargaison!.valeur)]).toEqual([['Fort'], 12_000]);
    const garde = garanti(postes.find((p) => p.requis !== undefined), 'garde', 'poste de convoi');
    expect(garde.requis).toBeGreaterThan(garde.qui.length);
  });

  it('une route à auberges ne se prépare qu’avec une cargaison, par mer jamais', () => {
    const route = { ...s().worldMap!.routes[0], inns: true };
    const ouvre = (mode: 'pied' | 'mer', jours: number | null) => sePrepare(s(), route, mode, jours);
    expect(ouvre('pied', 3)).toBe(false);
    banc.setState({
      objectives: [{ id: 'livraison', titre: 'Livrer.', texte: 'Livrer.', when: { kind: 'all', of: [{ kind: 'hasItem', objet: { id: 'marchandises' } }, { kind: 'position', lieu: { lieu: { id: FORT } } }] } } as never],
      party: s().party.map((h) => ({ ...h, items: [...(h.items ?? []), itemFromTrappingById('marchandises', idsDeTest)!] })),
    });
    expect([ouvre('pied', 3), ouvre('pied', 1), ouvre('pied', 0), ouvre('pied', null), ouvre('mer', 3)]).toEqual([true, true, false, false, false]);
  });

  it('sans auberge ni tableau, aucun poste ne se recrute', () => {
    for (const id of PROFILS) {
      poser([], id);
      expect(depart().postes.filter((p) => p.recruter), id).toEqual([]);
    }
  });
});
