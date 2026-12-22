/** Les primes d'Ubersreik (MyEdO/game#7467) : un voyou du Baron que cherche le tribunal est affiché au tableau de la
 *  Marktplatz ; la compagnie du joueur prend l'avis, gagne son quartier, le somme et touche la prime ; livrés à
 *  eux-mêmes, les chasseurs de primes de la ville le devancent. DSLF 102 ; DSLF 104 l.15-29, l.43-65 */
import { describe, expect, it } from 'vitest';
import { bourseDeLaCompagnie, exporterLaSauvegarde, lireSave, placeDuHeros, toBrass, type SaveGame } from '../../../src/noyau';
import { poserLesDes } from '../../../src/engine/desDesTests.testkit';
import { contratsOuverts } from '../../../src/noyau/lieuFlow';
import type { PartieAuGroupe } from '../../../src/hote/partie';
import { jouerLeTour, ouvrir, recharger, sauver } from '../partie';

const DATE = '2026-01-01T00:00:00.000Z';
const TABLEAU = 'tableau-de-la-marktplatz';
const PRIME_D_UN_DELIT_GRAVE = 1920;
const LA_SOMMATION_REUSSIT = { intimidation: 1, calme: 99 };

const compagnieDe = (o: PartieAuGroupe, faction: string) => o.partie.etat().compagnies.find((c) => c.faction === faction)!;
const lieuDe = (o: PartieAuGroupe, id: string) => o.partie.etat().compagnies.find((c) => c.id === id)?.position?.lieu;
const bourse = (o: PartieAuGroupe, id: string) => toBrass(bourseDeLaCompagnie(o.partie.etat(), id));
const issues = (o: PartieAuGroupe) => o.partie.etat().faitsDuTour.flatMap(({ fait }) => (fait.genre === 'chasse' ? [{ issue: fait.issue, chasseur: fait.chasseur.id, cible: fait.cible.id }] : []));

/** La partie où un voyou du Baron, au poste pour un délit Grave, s'en échappe au premier jour : hors la loi, il est affiché
 *  à la Marktplatz (`avis-de-recherche`) ; les chasseurs de primes sont au joueur, si `auJoueur`. */
function unRecherche(auJoueur: boolean): { o: PartieAuGroupe; cible: string; chasseurs: string } {
  const neuve = ouvrir(1);
  const chasseurs = compagnieDe(neuve, 'chasseurs-de-primes').id;
  const save = JSON.parse(exporterLaSauvegarde(sauver(neuve, DATE))) as SaveGame;
  neuve.partie.fermer();
  const { gameTime, scheduledEffects } = save.data;
  const bande = save.data.compagnies!.find((c) => c.faction === 'gangs-du-baron')!;
  const [{ heros }, ...reserve] = bande.reserve;
  save.data.compagnies = save.data.compagnies!.map((c) => {
    if (!auJoueur || (c.id !== chasseurs && c.id !== bande.id)) return c.id === bande.id ? { ...c, reserve } : c;
    const { pilotage: _ia, ...tenue } = c;
    return { ...tenue, reserve: (c.id === bande.id ? reserve : c.reserve).map((m) => ({ ...m, lieu: null })) };
  });
  save.data.detenus = [{ heros: { ...heros, casier: { gravite: 'grave' } }, compagnie: bande.id, lieu: { lieu: 'bastion', etablissement: 'caserne-du-guet' } as never, depuis: gameTime, terme: gameTime + 1 }];
  save.data.scheduledEffects = [...scheduledEffects ?? [], { executeAt: gameTime + 1, detenu: heros.id, flow: { kind: 'effet', effet: { type: 'ops', on: 'heros', heroId: heros.id, ops: [
    { op: 'rangeeDeTable', table: { id: 'avis-de-recherche' }, valeur: 1 }, { op: 'delitSolde', issue: 'ignore' }, { op: 'horsLaLoi' }, { op: 'liberer' },
  ] } } }];
  const lue = lireSave(JSON.stringify(save), null);
  if (typeof lue === 'string') throw new Error(`sauvegarde refusée : ${lue}`);
  return { o: recharger(lue), cible: heros.id, chasseurs };
}

/** La compagnie `id` marche, quartier après quartier, jusqu'au lieu `vers`. */
function marcher(o: PartieAuGroupe, id: string, vers: string): void {
  const { routes } = o.partie.etat().worldMap!;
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
    jouerLeTour(o);
  }
}

describe('les primes d’Ubersreik (MyEdO/game#7467)', () => {
  it('le joueur prend l’avis au tableau de la Marktplatz, somme sa cible, qui répond de son délit, et touche huit couronnes', () => {
    const { o, cible, chasseurs } = unRecherche(true);
    try {
      jouerLeTour(o);
      marcher(o, chasseurs, 'marktplatz');
      expect(contratsOuverts(o.partie.etat(), 'marktplatz' as never, chasseurs).length, 'l’avis au tableau').toBe(1);
      o.partie.envoyer({ type: 'prendreLOffre', args: [TABLEAU, `mandat-marktplatz-${cible}`, chasseurs] } as never);
      expect(o.partie.etat().objectives.filter((x) => x.mandat)).toMatchObject([{ mandat: { cible, lieu: 'marktplatz' } }]);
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
      expect(bourse(o, chasseurs) - avant).toBe(PRIME_D_UN_DELIT_GRAVE);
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
});
