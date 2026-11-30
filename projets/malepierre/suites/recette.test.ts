import { describe, expect, it } from 'vitest';
import {
  apresLeGeste,
  brouillonDeLaPartie,
  exporterLaSauvegarde,
  lireSave,
  pagesDeCreation,
  refusDeLaPage,
  rubriquesDeLaPage,
  type CreatorDraft,
  type GesteDuBrouillon,
  type PageDeCreation,
  type SaveGame,
} from '../../../src/noyau';
import { ouvrir, recharger, sauver } from '../partie';

const DATE = '2026-01-01T00:00:00.000Z';

/** La sauvegarde `save` exportée puis relue, comme l'hôte la garde. */
function relue(save: SaveGame): SaveGame {
  const lue = lireSave(exporterLaSauvegarde(save), null);
  if (typeof lue === 'string') throw new Error(`sauvegarde refusée : ${lue}`);
  return lue;
}

/** Les gestes que la page `p` du brouillon `d` offre : ses boutons non refusés et non pressés, puis les options non
 *  refusées et non choisies de ses choix. */
function gestesOfferts(d: CreatorDraft, p: PageDeCreation): GesteDuBrouillon[] {
  const rubriques = rubriquesDeLaPage(d, p);
  return [
    ...rubriques.flatMap((r) => (r.genre === 'geste' && !r.refus && !r.presse ? [r.geste] : [])),
    ...rubriques.flatMap((r) => (r.genre === 'choix' ? r.options.filter((o) => !o.refus && !o.choisie).map((o) => o.geste) : [])),
  ];
}

/** Le brouillon `d` mené page après page, chacune par le premier geste offert qu'elle n'a pas encore joué, jusqu'à ce
 *  qu'elle se quitte. */
function brouillonMene(d: CreatorDraft): CreatorDraft {
  let mene = d;
  for (const p of pagesDeCreation(mene)) {
    const joues = new Set<string>();
    while (refusDeLaPage(mene, p) !== null) {
      const geste = gestesOfferts(mene, p).find((g) => !joues.has(JSON.stringify(g)));
      if (!geste) throw new Error(`page ${p} : ${refusDeLaPage(mene, p)}`);
      joues.add(JSON.stringify(geste));
      mene = apresLeGeste(mene, geste);
    }
  }
  return mene;
}

describe('recette du projet malepierre', () => {
  it('la partie jouée, sauvée puis rechargée par son point d’entrée garde son état par sa seule sauvegarde', () => {
    const o = ouvrir(1);
    expect(o.partie.envoyer({ type: 'laisserPasserLeTemps', args: [60] }).issue).toBe('appliquee');
    const avant = sauver(o, DATE);
    const rechargee = recharger(relue(avant));
    expect(rechargee.partie.etat().tailleDuGroupe).toBe(o.partie.etat().tailleDuGroupe);
    expect(sauver(rechargee, DATE).data).toEqual({ ...avant.data, screen: 'campaign' });
  });

  it('un héros créé par la porte suit la création de la 5e, porte le barème de la 5e, et revient de la sauvegarde sous ses règles', () => {
    const o = ouvrir(7);
    const brouillon = brouillonDeLaPartie(7, 0);
    expect(brouillon.procedure).toBe('5e');
    expect(o.partie.envoyer({ type: 'recruterLeHeros', args: [{ brouillon: brouillonMene(brouillon) }] }).issue).toBe('appliquee');
    const [heros] = o.partie.etat().party;
    expect(heros.progression).toBe('5e');
    const rechargee = recharger(relue(sauver(o, DATE)));
    expect(rechargee.partie.etat().party).toEqual([heros]);
    expect(brouillonDeLaPartie(7, 1).procedure).toBe('5e');
  });

  it('deux bandes se recrutent par les gestes du noyau, la bande du joueur au groupe jusqu’à 15, la bande adverse dans sa compagnie, et reviennent de la sauvegarde', () => {
    const o = ouvrir(11);
    for (const label of ['Bande du joueur', 'Bande adverse']) expect(o.partie.envoyer({ type: 'creerLaCompagnie', args: [label] }).issue).toBe('appliquee');
    const [joueur, adverse] = o.partie.etat().compagnies;
    expect(o.partie.etat().compagnieDuGroupe).toBe(joueur.id);
    const recruter = (i: number, compagnie?: string) =>
      o.partie.envoyer({ type: 'recruterLeHeros', args: [{ brouillon: brouillonMene(brouillonDeLaPartie(11, i)) }, compagnie] }).issue;
    for (let i = 0; i < 15; i++) expect(recruter(i), `recrue ${i} de la bande du joueur`).toBe('appliquee');
    for (let i = 15; i < 20; i++) expect(recruter(i, adverse.id), `recrue ${i} de la bande adverse`).toBe('appliquee');
    const s = o.partie.etat();
    const bandeAdverse = s.compagnies.find((c) => c.id === adverse.id)!.reserve.map((m) => m.heros);
    expect([s.party.length, bandeAdverse.length]).toEqual([15, 5]);
    for (const h of [...s.party, ...bandeAdverse]) {
      expect(h.progression, `${h.label} n’est pas créé en 5e`).toBe('5e');
      expect(h.items?.length, `${h.label} n’a reçu aucune dotation de carrière`).toBeGreaterThan(0);
    }
    const rechargee = recharger(relue(sauver(o, DATE))).partie.etat();
    expect([rechargee.party, rechargee.compagnies, rechargee.compagnieDuGroupe]).toEqual([s.party, s.compagnies, s.compagnieDuGroupe]);
  });

  it('les membres d’une bande se lient à son chef, dont ils deviennent les Hommes de main, et le lien revient de la sauvegarde', () => {
    const o = ouvrir(12);
    expect(o.partie.envoyer({ type: 'creerLaCompagnie', args: ['Bande du joueur'] }).issue).toBe('appliquee');
    for (let i = 0; i < 5; i++) {
      expect(o.partie.envoyer({ type: 'recruterLeHeros', args: [{ brouillon: brouillonMene(brouillonDeLaPartie(12, i)) }] }).issue, `recrue ${i}`).toBe('appliquee');
    }
    const [chef, ...membres] = o.partie.etat().party.map((h) => h.id);
    for (const id of membres) expect(o.partie.envoyer({ type: 'affecterAuPatron', args: [id, chef] }).issue, id).toBe('appliquee');
    const patrons = (party: readonly { patron?: string }[]) => party.map((h) => h.patron);
    expect(patrons(o.partie.etat().party)).toEqual([undefined, chef, chef, chef, chef]);
    expect(patrons(recharger(relue(sauver(o, DATE))).partie.etat().party)).toEqual([undefined, chef, chef, chef, chef]);
  });
});
