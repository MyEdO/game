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
import { buildScene } from '../../../src/noyau/mapSpec';
import type { Scene } from '../../../src/noyau/monde/scene';
import type { Combatant } from '../../../src/engine/types';
import { maxBy } from '../../../src/engine/pick';
import { semaineCourante } from '../../../src/engine/gages';
import { bourseOf } from '../../../src/engine/bourse';
import { toBrass } from '../../../src/engine/money';
import { testValue } from '../../../src/engine/skills';
import { ouvrir, recharger, sauver } from '../partie';
import { FOUILLES, RANGEES, poserLaTableDesSites } from '../../../src/noyau/sites.testkit';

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
  poserLaTableDesSites();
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

  it('deux bandes se recrutent par les gestes du noyau, chaque membre après le chef à gages payés d’avance par sa compagnie, la bande du joueur au groupe jusqu’à 15, la bande adverse dans sa compagnie, et reviennent de la sauvegarde', () => {
    const o = ouvrir(11);
    expect(o.partie.envoyer({ type: 'creerLaCompagnie', args: ['Bande adverse'] }).issue).toBe('appliquee');
    const adverse = o.partie.etat().compagnies.find((c) => c.id !== o.partie.etat().compagnieDuGroupe)!;
    const recruter = (i: number, chef: boolean, compagnie?: string) =>
      o.partie.envoyer({ type: 'recruterLeHeros', args: [{ brouillon: brouillonMene(brouillonDeLaPartie(11, i)) }, compagnie, chef ? {} : { aGages: true }] }).issue;
    for (let i = 0; i < 15; i++) expect(recruter(i, i === 0), `recrue ${i} de la bande du joueur`).toBe('appliquee');
    for (let i = 15; i < 20; i++) expect(recruter(i, i === 15, adverse.id), `recrue ${i} de la bande adverse`).toBe('appliquee');
    const s = o.partie.etat();
    const bandeAdverse = s.compagnies.find((c) => c.id === adverse.id)!.reserve.map((m) => m.heros);
    expect([s.party.length, bandeAdverse.length]).toEqual([15, 5]);
    for (const h of [...s.party, ...bandeAdverse]) {
      expect(h.progression, `${h.label} n’est pas créé en 5e`).toBe('5e');
      expect(h.items?.length, `${h.label} n’a reçu aucune dotation de carrière`).toBeGreaterThan(0);
    }
    for (const bande of [s.party, bandeAdverse]) {
      const [chef, ...membres] = bande;
      expect(chef!.gages, `${chef!.label}, le chef, n’est pas à gages`).toBeUndefined();
      for (const h of membres) expect(h.gages, `${h.label} n’a pas sa première semaine payée`).toEqual({ payeeJusqua: semaineCourante(s) });
    }
    const faits = s.journal.flatMap((e) => (e.sorte === 'fait' ? [e.fait] : []));
    const payes = faits.filter((f) => f.genre === 'gages');
    expect(payes.map((f) => f.cible)).toEqual([...s.party.slice(1), ...bandeAdverse.slice(1)].map((h) => h.id));
    const richesse = toBrass({ gold: 100, silver: 0, brass: 0 });
    expect(faits.filter((f) => f.genre === 'argent' && f.valeur === richesse).map((f) => f.cible), 'la richesse de départ va au chef de chaque bande').toEqual([s.party[0]!.id, bandeAdverse[0]!.id]);
    const entrees = faits.filter((f) => f.genre === 'argent').reduce((t, f) => t + f.valeur, 0);
    const sorties = payes.reduce((t, f) => t + f.valeur, 0);
    expect([...s.party, ...bandeAdverse].reduce((t, h) => t + toBrass(bourseOf(h)), 0), 'chaque bande paie ses gages sur ses bourses').toBe(entrees - sorties);
    const rechargee = recharger(relue(sauver(o, DATE))).partie.etat();
    expect([rechargee.party, rechargee.compagnies, rechargee.compagnieDuGroupe]).toEqual([s.party, s.compagnies, s.compagnieDuGroupe]);
    expect(rechargee.compagnies.map((c) => c.richesseVersee), 'chaque bande a reçu sa richesse de départ, une fois').toEqual([true, true]);
  });

  it('les membres d’une bande se lient à son patron ; mort, son meilleur Homme de main en Commandement lui succède, et la succession revient de la sauvegarde', () => {
    const o = ouvrir(12);
    for (let i = 0; i < 5; i++) {
      expect(o.partie.envoyer({ type: 'recruterLeHeros', args: [{ brouillon: brouillonMene(brouillonDeLaPartie(12, i)) }] }).issue, `recrue ${i}`).toBe('appliquee');
    }
    const [patron, ...membres] = o.partie.etat().party.map((h) => h.id);
    for (const id of membres) expect(o.partie.envoyer({ type: 'affecterAuPatron', args: [id, patron] }).issue, id).toBe('appliquee');
    const patrons = (party: readonly Pick<Combatant, 'id' | 'patron'>[]) => party.map((h) => h.patron);
    expect(patrons(o.partie.etat().party)).toEqual([undefined, patron, patron, patron, patron]);

    const scene = buildScene({ id: 'fosse', label: 'Fosse', size: [8, 8], terrain: 'herbe', heroStart: [2, 4], ambientLight: 'jour', encounters: [] });
    const kill = { op: 'kill' } as const;
    const autel = {
      id: 'autel', kind: 'prop', decor: { id: 'table' }, pos: { x: 3, y: 4 },
      usable: { actions: [{ id: 'frapper', label: 'Frapper', flow: { kind: 'effet', effet: { type: 'ops', on: 'heros', ops: [kill, kill, kill, kill, kill, kill] } } }] },
    } satisfies Scene['entities'][number];
    scene.entities.push(autel);
    expect(o.partie.lancer({ party: o.partie.etat().party, scene, projet: null }).issue).toBe('appliquee');
    const vivants = o.partie.etat().party.filter((h) => h.id !== patron);
    const successeur = maxBy(vivants, (h) => testValue(h, { skill: { id: 'commandement' } }))!.item.id;
    expect(o.partie.envoyer({ type: 'jouerAction', args: [autel.id, 'frapper'] }).issue).toBe('appliquee');

    const s = o.partie.etat();
    expect(s.party.find((h) => h.id === patron)?.dead).toBe(true);
    const attendus = s.party.map((h) => (h.id === patron || h.id === successeur ? undefined : successeur));
    expect(patrons(s.party)).toEqual(attendus);
    expect(patrons(s.party).filter((p) => p === successeur)).toHaveLength(3);
    expect(patrons(recharger(relue(sauver(o, DATE))).partie.etat().party)).toEqual(attendus);
  });

  it('la bande entre au site par le dé à graine fixe puis par sa rangée, fouille, reçoit le butin, et le site revient de la sauvegarde avec ses fouilles closes', () => {
    const o = ouvrir(13);
    for (let i = 0; i < 3; i++) {
      expect(o.partie.envoyer({ type: 'recruterLeHeros', args: [{ brouillon: brouillonMene(brouillonDeLaPartie(13, i)) }] }).issue, `recrue ${i}`).toBe('appliquee');
    }
    expect(o.partie.envoyer({ type: 'entrerAuSite', args: [] }).issue).toBe('appliquee');
    const etape = o.partie.etat().pendingCascade!.participants[0];
    expect(o.partie.envoyer({ type: 'jetLancer', args: ['cascadeTirage', etape.id] }).issue).toBe('appliquee');
    expect(o.partie.envoyer({ type: 'jetValider', args: ['cascade'] }).issue).toBe('appliquee');
    expect(o.partie.etat().site).toMatchObject({ surPiste: false, closes: [] });

    expect(o.partie.envoyer({ type: 'entrerAuSite', args: [RANGEES.profanee] }).issue).toBe('appliquee');
    const [heros] = o.partie.etat().party;
    expect(o.partie.envoyer({ type: 'fouillerLeSite', args: [heros.id, FOUILLES.sansTest] }).issue).toBe('appliquee');
    const recus = o.partie.etat().journal.filter((e) => e.sorte === 'fait' && e.fait.genre === 'acquisition' && e.fait.cible === heros.id);
    expect(recus.length, 'la fouille ne rapporte aucun objet').toBeGreaterThan(0);
    const site = o.partie.etat().site;
    expect(site?.closes).toEqual([FOUILLES.sansTest]);
    expect(recharger(relue(sauver(o, DATE))).partie.etat().site).toEqual(site);
  });
});
