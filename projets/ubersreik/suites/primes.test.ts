/** Les primes d'Ubersreik (MyEdO/game#7467) : un voyou du Baron que cherche le tribunal est affiché au tableau de la
 *  Marktplatz ; la compagnie du joueur prend l'avis, gagne son quartier, le somme et touche la prime ; livrés à
 *  eux-mêmes, les chasseurs de primes de la ville le devancent. Un recherché caché s'apprend au tribunal, se cherche, se piste
 *  à sa cachette, puis se livre, par le joueur comme par l'IA. DSLF 102 ; DSLF 104 l.7-29, l.43-90 */
import { describe, expect, it } from 'vitest';
import { bourseDeLaCompagnie, exporterLaSauvegarde, lireSave, placeDuHeros, toBrass, type SaveGame } from '../../../src/noyau';
import { poserLesDes, rendreLesDes } from '../../../src/engine/desDesTests.testkit';
import { lignee } from '../../../src/noyau/worldMap';
import { contratsOuverts, refusDeLOffreDuService } from '../../../src/noyau/lieuFlow';
import type { PartieAuGroupe } from '../../../src/hote/partie';
import type { Compagnie } from '../../../src/noyau/etat';
import { ouvrirAuDepartRetenu } from '../../../src/hote/departsRetenus.testkit';
import { jouerLeTour, partie, recharger, sauver } from '../partie';

const DATE = '2026-01-01T00:00:00.000Z';
const TABLEAU = 'tableau-de-la-marktplatz';
const TRIBUNAL = 'hotel-de-ville';
const PRIME_D_UN_EVADE_POUR_DELIT_GRAVE = 2400;
const LA_SOMMATION_REUSSIT = { intimidation: 1, calme: 99 };

const compagnieDe = (o: PartieAuGroupe, faction: string) => o.partie.etat().compagnies.find((c) => c.faction === faction)!;
const lieuDe = (o: PartieAuGroupe, id: string) => o.partie.etat().compagnies.find((c) => c.id === id)?.position?.lieu;
const bourse = (o: PartieAuGroupe, id: string) => toBrass(bourseDeLaCompagnie(o.partie.etat(), id));
const issues = (o: PartieAuGroupe) => o.partie.etat().faitsDuTour.flatMap(({ fait }) => (fait.genre === 'chasse' ? [{ issue: fait.issue, chasseur: fait.chasseur.id, cible: fait.cible.id }] : []));

/** La compagnie `c` rendue au joueur, ses membres logés nulle part. */
const tenueParLeJoueur = ({ pilotage: _ia, ...c }: Compagnie): Compagnie => ({ ...c, reserve: c.reserve.map((m) => ({ ...m, lieu: null })) });

/** La partie où un voyou du Baron, au poste pour un délit Grave, s'en échappe au premier jour : hors la loi, il est affiché
 *  à la Marktplatz (`evasion`) ; les chasseurs de primes sont au joueur, si `parLeJoueur`, sinon seuls en jeu avec sa bande. */
function unRecherche(parLeJoueur: boolean): { o: PartieAuGroupe; cible: string; chasseurs: string } {
  const neuve = ouvrirAuDepartRetenu(partie)(1);
  const chasseurs = compagnieDe(neuve, 'chasseurs-de-primes').id;
  const save = JSON.parse(exporterLaSauvegarde(sauver(neuve, DATE))) as SaveGame;
  neuve.partie.fermer();
  const { gameTime, scheduledEffects } = save.data;
  const bande = save.data.compagnies!.find((c) => c.faction === 'gangs-du-baron')!;
  const [{ heros }, ...reserve] = bande.reserve;
  const enScene = new Set([save.data.compagnieDuGroupe, chasseurs, bande.id]);
  save.data.compagnies = save.data.compagnies!.filter((c) => parLeJoueur || enScene.has(c.id)).map((c) => {
    const sienne = c.id === bande.id ? { ...c, reserve } : c;
    return parLeJoueur && (c.id === chasseurs || c.id === bande.id) ? tenueParLeJoueur(sienne) : sienne;
  });
  save.data.detenus = [{ heros, compagnie: bande.id, lieu: { lieu: 'bastion', etablissement: 'caserne-du-guet' } as never, geole: 'poste', gravite: 'grave', depuis: gameTime, terme: gameTime + 1 }];
  save.data.scheduledEffects = [...scheduledEffects ?? [], { executeAt: gameTime + 1, detenu: heros.id, flow: { kind: 'effet', effet: { type: 'ops', on: 'heros', heroId: heros.id, ops: [
    { op: 'rangeeDeTable', table: { id: 'evasion' }, value: 1 },
  ] } } }];
  const lue = lireSave(JSON.stringify(save), null);
  if (typeof lue === 'string') throw new Error(`sauvegarde refusée : ${lue}`);
  return { o: recharger(lue), cible: heros.id, chasseurs };
}

/** La compagnie `id` marche, de lieu en lieu et par les routes de terre, jusqu'au lieu `vers`. */
function marcher(o: PartieAuGroupe, id: string, vers: string): void {
  const routes = o.partie.etat().worldMap!.routes.filter((r) => r.modes.includes('pied'));
  const avant = new Map<string, string>([[lieuDe(o, id)!, '']]);
  for (const ici of avant.keys()) for (const r of routes) for (const [a, b] of [[r.a.id, r.b.id], [r.b.id, r.a.id]]) if (a === ici && !avant.has(b)) avant.set(b, r.id);
  const pas: { route: string; lieu: string }[] = [];
  for (let l: string = vers; avant.get(l); ) {
    const route = routes.find((r) => r.id === avant.get(l))!;
    pas.unshift({ route: route.id, lieu: l });
    l = route.a.id === l ? route.b.id : route.a.id;
  }
  for (const { route, lieu } of pas) {
    o.partie.envoyer({ type: 'ordonner', args: [id, { verbe: 'deplacer', route, vers: { lieu }, mode: 'pied' }], siege: o.partie.etat().net.mySeat } as never);
    do jouerLeTour(o); while (lieuDe(o, id) === undefined);
  }
}

/** La partie réduite à la ville (`enVille`) où les chasseurs de primes sont au joueur. */
function auJoueur(): { o: PartieAuGroupe; chasseurs: string } {
  const neuve = enVille();
  const chasseurs = compagnieDe(neuve, 'chasseurs-de-primes').id;
  const save = JSON.parse(exporterLaSauvegarde(sauver(neuve, DATE))) as SaveGame;
  neuve.partie.fermer();
  save.data.compagnies = save.data.compagnies!.map((c) => (c.id === chasseurs ? tenueParLeJoueur(c) : c));
  return { o: recharger(save), chasseurs };
}
/** La partie de graine 2 réduite à la ville, ses quartiers, ses rues et leurs compagnies : un recherché ne s'y cache pas au
 *  fond du duché. */
function enVille(): PartieAuGroupe {
  const neuve = ouvrirAuDepartRetenu(partie)(2);
  const save = JSON.parse(exporterLaSauvegarde(sauver(neuve, DATE))) as SaveGame;
  neuve.partie.fermer();
  const carte = save.data.worldMap!;
  const ville = carte.regions!.find((r) => r.plan)!;
  const places = carte.places.filter((p) => p.region?.id === ville.id);
  const quartiers = new Set<string>(places.map((p) => p.id));
  save.data.worldMap = { ...carte, places, routes: carte.routes.filter((r) => quartiers.has(r.a.id) && quartiers.has(r.b.id)), regions: lignee(carte, ville) };
  save.data.compagnies = save.data.compagnies!.filter((c) => !c.position || quartiers.has(c.position.lieu));
  return recharger(save);
}
/** La partie `o`, où aucun recherché n'est noble : un noble est relâché sans prison. DSLF 085 l.5-11 */
function sansNoble(o: PartieAuGroupe): PartieAuGroupe {
  const save = JSON.parse(exporterLaSauvegarde(sauver(o, DATE))) as SaveGame;
  o.partie.fermer();
  save.data.compagnies = save.data.compagnies!.map((c) => (c.faction !== 'recherches' ? c
    : { ...c, reserve: c.reserve.map((m) => ({ ...m, heros: { ...m.heros, talents: m.heros.talents?.filter((x) => x.talentId !== 'noblesse') } })) }));
  return recharger(save);
}
const LA_TRAQUE_REUSSIT = { ...LA_SOMMATION_REUSSIT, ragot: 1, perception: 1, pistage: 1 };
const recherchesDe = (o: PartieAuGroupe) => o.partie.etat().compagnies.filter((c) => c.faction === 'recherches');

describe('les primes d’Ubersreik (MyEdO/game#7467)', () => {
  it('le joueur prend l’avis au tableau de la Marktplatz, somme sa cible, qui répond de son délit, et touche dix couronnes', () => {
    const { o, cible, chasseurs } = unRecherche(true);
    try {
      jouerLeTour(o);
      marcher(o, chasseurs, 'marktplatz');
      expect(contratsOuverts(o.partie.etat(), 'marktplatz' as never, chasseurs).map((c) => c.offre.id), 'l’avis au tableau').toContain(`mandat-marktplatz-${cible}`);
      o.partie.envoyer({ type: 'prendreLOffre', args: [TABLEAU, `mandat-marktplatz-${cible}`, chasseurs] } as never);
      expect(o.partie.etat().objectives.filter((x) => x.mandat)).toMatchObject([{ mandat: { target: cible, lieu: 'marktplatz' } }]);
      poserLesDes(LA_SOMMATION_REUSSIT);
      for (let jour = 0; jour < 10 && !issues(o).some((i) => i.cible === cible); jour++) {
        const place = placeDuHeros(o.partie.etat(), cible)!;
        const la = 'compagnie' in place ? lieuDe(o, place.compagnie) : undefined;
        if (la) marcher(o, chasseurs, la);
        jouerLeTour(o);
      }
      expect(issues(o)).toEqual([{ issue: 'pris', chasseur: chasseurs, cible }]);
      expect(placeDuHeros(o.partie.etat(), cible)?.ou, 'sous les verrous').toBe('geole');
      const avant = bourse(o, chasseurs);
      marcher(o, chasseurs, 'marktplatz');
      jouerLeTour(o);
      expect(bourse(o, chasseurs) - avant).toBe(PRIME_D_UN_EVADE_POUR_DELIT_GRAVE);
    } finally {
      o.partie.fermer();
    }
  }, 180_000);

  it('les chasseurs de primes de l’IA prennent les avis, capturent un recherché et touchent la prime sans le joueur', () => {
    const { o, chasseurs } = unRecherche(false);
    try {
      poserLesDes(LA_SOMMATION_REUSSIT);
      const soldes: string[] = [];
      for (let jour = 0; jour < 14 && !soldes.length; jour++) {
        jouerLeTour(o);
        soldes.push(...o.partie.etat().faitsDuTour.flatMap(({ fait }) => (fait.genre === 'objectif-rempli' && fait.porteur?.id === chasseurs && fait.paye > 0 ? [fait.genre] : [])));
      }
      const pris = issues(o).filter((i) => i.issue === 'pris');
      expect(pris.map((i) => i.chasseur)).toContain(chasseurs);
      expect(soldes).toEqual(['objectif-rempli']);
      for (const { cible } of pris) expect(placeDuHeros(o.partie.etat(), cible)?.heros.casier?.mandats, 'plus recherché').toBeUndefined();
    } finally {
      o.partie.fermer();
    }
  }, 240_000);

  it('le joueur traîne au tribunal, prend l’avis d’un recherché caché, se renseigne, le débusque et le livre ; sa compagnie sort du jeu', () => {
    const { o: neuve, chasseurs } = auJoueur();
    let o = neuve;
    try {
      marcher(o, chasseurs, 'marktplatz');
      const { gameTime } = o.partie.etat();
      expect(refusDeLOffreDuService(o.partie.etat(), TRIBUNAL, 'trainer-au-tribunal', chasseurs as never)).toBeNull();
      poserLesDes(LA_TRAQUE_REUSSIT);
      o.partie.envoyer({ type: 'prendreLOffre', args: [TRIBUNAL, 'trainer-au-tribunal', chasseurs] } as never);
      expect([o.partie.etat().gameTime, o.partie.etat().tourDeCampagne!.ordres[chasseurs as never]], 'le tour pris, l’horloge commune en place').toEqual([gameTime, { verbe: 'tenir', occupee: true }]);
      expect(refusDeLOffreDuService(o.partie.etat(), TRIBUNAL, 'trainer-au-tribunal', chasseurs as never), 'une prise par tour').toMatchObject({ motif: 'compagnieOccupee' });
      jouerLeTour(o);
      rendreLesDes();
      o = sansNoble(o);
      poserLesDes(LA_TRAQUE_REUSSIT);
      const [recherche] = recherchesDe(o);
      expect(recherche).toMatchObject({ cachee: true });
      const cible = recherche.reserve[0].heros.id;
      o.partie.envoyer({ type: 'prendreLOffre', args: [TABLEAU, `mandat-marktplatz-${cible}`, chasseurs] } as never);
      expect(o.partie.etat().objectives.filter((x) => x.mandat)).toMatchObject([{ mandat: { target: cible, lieu: 'marktplatz' } }]);
      jouerLeTour(o);
      marcher(o, chasseurs, recherche.position!.lieu);
      for (let jour = 0; jour < 12 && !issues(o).some((i) => i.issue === 'pris'); jour++) jouerLeTour(o);
      expect(issues(o).map((i) => i.issue).filter((i) => i !== 'refus'), 'sommé, il se rend ou se bat').toEqual(['piste', 'debusque', 'pris']);
      jouerLeTour(o);
      expect([o.partie.etat().compagnies.some((c) => c.id === recherche.id), placeDuHeros(o.partie.etat(), cible)]).toEqual([false, undefined]);
      marcher(o, chasseurs, 'marktplatz');
      jouerLeTour(o);
      const payes = o.partie.etat().faitsDuTour.flatMap(({ fait }) => (fait.genre === 'objectif-rempli' && fait.porteur?.id === chasseurs ? [fait.paye] : []));
      expect(payes, 'la prime, touchée une fois').toHaveLength(1);
      expect(payes[0]).toBeGreaterThan(1000);
    } finally {
      o.partie.fermer();
    }
  }, 180_000);

  it('les chasseurs de primes de l’IA se renseignent, débusquent un recherché du tribunal en ville et touchent la prime sans le joueur', () => {
    const o = enVille();
    try {
      poserLesDes(LA_TRAQUE_REUSSIT);
      const chasseurs = compagnieDe(o, 'chasseurs-de-primes').id;
      const vues = new Set<string>();
      const actes: string[] = [];
      const pris = new Set<string>();
      const soldes: number[] = [];
      for (let jour = 0; jour < 30 && !soldes.length; jour++) {
        jouerLeTour(o);
        for (const c of recherchesDe(o)) for (const m of c.reserve) vues.add(m.heros.id);
        const caches = new Set(recherchesDe(o).filter((c) => c.cachee).map((c) => c.id));
        expect(o.partie.etat().faitsDuTour.filter(({ fait }) => 'compagnie' in fait && caches.has(fait.compagnie.id as never)).map(({ fait }) => fait.genre), 'rien ne se dit d’un recherché caché').toEqual([]);
        const { numero } = o.partie.etat().tourDeCampagne!;
        for (const { fait } of o.partie.etat().faitsDuTour) {
          if (fait.genre !== 'chasse' || fait.numero !== numero - 1 || fait.chasseur.id !== chasseurs || !vues.has(fait.cible.id)) continue;
          actes.push(fait.issue);
          if (fait.issue === 'pris') pris.add(`mandat-marktplatz-${fait.cible.id}`);
        }
        soldes.push(...o.partie.etat().faitsDuTour.flatMap(({ fait }) => (fait.genre === 'objectif-rempli' && fait.porteur?.id === chasseurs && fait.paye > 0 && pris.has(fait.objectif.id) ? [fait.paye] : [])));
      }
      expect(actes.filter((a) => a !== 'refus'), 'sommé, il se rend ou se bat').toEqual(['piste', 'debusque', 'pris']);
      expect(soldes, 'la prime du pris, une seule fois').toHaveLength(1);
      expect(recherchesDe(o).length).toBeLessThanOrEqual(4);
    } finally {
      o.partie.fermer();
    }
  }, 240_000);
});
