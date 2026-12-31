/**
 * CE QUI ARRIVE LOIN DU GROUPE (`ailleurs`, MyEdO/game#7574) : le puits du journal (`ecrireAuJournal`) marque l'entrée d'une
 * compagnie que l'IA mène sans le groupe et les tirages de sa recrue (`leverUneRecrue`), d'après leur porteur ; jamais une
 * nouvelle du tour d'une carte sans lieu caché (les secrets : `rumeurs.hors-store.test.ts`), ni ce que vit la compagnie qui emploie un héros du groupe. Carte et compagnie CONSTRUITES, banc de
 * l'expédition (`bancDeLExpedition.testkit.ts`).
 */
import { describe, expect, it } from 'vitest';
import { defricheurs, detacher, jeuAccompagne, lancer, poserLeBancDeLExpedition, resoudreLeTour } from '../bancDeLExpedition.testkit';
import type { PartieAuGroupe } from '../hote/partie';
import { createHero } from '../engine/character';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { ouvrirLeBanc } from './banc.testkit';
import { entreeDeFait, faitDArgent } from '../engine/faits';
import { entreeDeGeste, type EntreeDuJournal } from '../engine/journal';
import { dataLabel } from '../data/schemas/dataLabel';
import { garanti } from '../lib/garanti';
import { noyauDe } from './banc.testkit';
import { newDraft } from './creation/tiragesDuBrouillon';
import { engage } from './creation/engagement.testkit';
import { vueParLaCompagnie } from './journal';
import { porteurParId } from './monde/combatants';
import { recompenserLaCompagnie } from './piloteDesCompagnies';
import { RANGEES, carteAuSite } from './sites.testkit';

poserLeBancDeLExpedition();

const JEU = jeuAccompagne();

/** Une partie de l'expédition passée à `jouer`, puis fermée. */
function dansLaPartie(jouer: (o: PartieAuGroupe) => void): void {
  const o = lancer(carteAuSite({ rangee: RANGEES.profanee }), JEU);
  try { jouer(o); } finally { o.partie.fermer(); }
}

const heros = (id: string) => ({ ...createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: id, seed: 3 }), id });

/** L'entrée d'un dé de porteur inconnu du texte, et le fait d'argent du héros `id`. */
const de: EntreeDuJournal = { sorte: 'de', nom: null, roll: 5, total: 5 };
const argent = (o: PartieAuGroupe, id: string): EntreeDuJournal => {
  const h = garanti(porteurParId(o.partie.etat(), id), id, 'héros placé');
  return entreeDeFait(h, faitDArgent(h, 10));
};

/** Le geste du héros `id` qui prend une offre. */
const offre = (id: string): EntreeDuJournal => entreeDeGeste({ id, nom: dataLabel(id) }, { verbe: 'accepterLOffre', offre: dataLabel(id) });

/** La marque que le puits pose à `entree`, portée par `porteur`. */
const marque = (o: PartieAuGroupe, entree: EntreeDuJournal, porteur?: string): boolean => {
  noyauDe(o.partie).ecrireAuJournal(entree, porteur);
  return o.partie.etat().journal.slice(-1)[0]!.ailleurs === true;
};

describe('le puits du journal marque ce qui arrive loin du groupe (MyEdO/game#7574)', () => {
  it('une compagnie de l’IA : par son id, par son membre, par la cible d’un fait, par l’acteur d’un geste ; sans porteur, rien', () => dansLaPartie((o) => {
    const c = defricheurs(o, false);
    expect([marque(o, de, c), marque(o, de, 'd1'), marque(o, argent(o, 'd1')), marque(o, offre('d1')), marque(o, de)]).toEqual([true, true, true, true, false]);
  }));

  it('un héros du groupe, et la compagnie qui l’emploie, restent au journal du joueur', () => dansLaPartie((o) => {
    const c = defricheurs(o, false);
    detacher(o);
    expect([marque(o, de, 'r1'), marque(o, argent(o, 'r1')), marque(o, de, 'd1'), marque(o, de, c)]).toEqual([false, false, false, false]);
  }));

  it('ce qu’un héros du groupe fait subir au membre d’une compagnie de l’IA reste au journal du joueur', () => dansLaPartie((o) => {
    defricheurs(o, false);
    o.partie.etat().recruterLeHeros(engage('r1'));
    expect(marque(o, argent(o, 'd1'), 'r1')).toBe(false);
  }));

  it('le camp d’un fait est celui du groupe pour les siens seuls : la récompense d’une compagnie de l’IA y est neutre, et la sienne à son point de vue (MyEdO/game#5690)', () => {
    const b = ouvrirLeBanc({ etat: { party: [heros('h1')], flags: {} } });
    b.setState((s) => ({ compagnies: [...s.compagnies, { ...s.compagnies[0]!, id: 'c-ia', reserve: [{ heros: heros('d1'), lieu: null }] }] as never }));
    const camps = (entrees: readonly EntreeDuJournal[]) => [...new Set(entrees.flatMap((e) => (e.sorte === 'fait' && e.fait.genre === 'px' ? [e.fait.camp] : [])))];
    const recompense = (compagnie: string) => {
      const avant = b.getState().lignesAuJournal;
      recompenserLaCompagnie(b.getState, b.setState as never, compagnie, 10 as never);
      const { journal, lignesAuJournal } = b.getState();
      return journal.slice(avant - lignesAuJournal);
    };
    const delIA = recompense('c-ia');
    expect([camps(delIA), camps(recompense(b.getState().compagnieDuGroupe))]).toEqual([['neutre'], ['groupe']]);
    expect(camps(delIA.map((e) => vueParLaCompagnie(b.getState(), e, 'c-ia')))).toEqual(['groupe']);
  });

  it('un tour joué : les nouvelles du tour sans marque, tout le reste marqué', () => dansLaPartie((o) => {
    defricheurs(o, false);
    const avant = o.partie.etat().lignesAuJournal;
    resoudreLeTour(o);
    const { journal, lignesAuJournal } = o.partie.etat();
    const ecrites = journal.slice(-(lignesAuJournal - avant));
    expect(ecrites.filter((e) => e.sorte === 'tour').map((e) => e.ailleurs), 'des nouvelles, visibles').toEqual(expect.arrayContaining([undefined]));
    expect(ecrites.filter((e) => (e.sorte === 'tour') === (e.ailleurs === true)), 'aucune entrée mal marquée').toEqual([]);
    expect(ecrites.some((e) => e.ailleurs), 'la vie de la compagnie reste écrite').toBe(true);
  }));

  it('le journal garde ses 40 dernières entrées et, avant elles, les 160 dernières du groupe, chacune à son rang et à son heure (MyEdO/game#7160)', () => dansLaPartie((o) => {
    const c = defricheurs(o, false);
    const { lignesAuJournal: debut, gameTime: heure } = o.partie.etat();
    const duGroupe = Array.from({ length: 200 }, (_, i): EntreeDuJournal => ({ sorte: 'de', nom: null, roll: 5, total: i }));
    for (const entree of duGroupe) {
      noyauDe(o.partie).ecrireAuJournal(entree);
      noyauDe(o.partie).ecrireAuJournal(de, c);
    }
    const apres = o.partie.etat();
    const lisibles = apres.journal.filter((e) => !e.ailleurs);
    expect(apres.journal).toHaveLength(201);
    expect(lisibles).toEqual(duGroupe.slice(-180));
    expect(apres.reperesDuJournal.map(({ rang }) => rang).slice(-3)).toEqual([debut + 397, debut + 398, debut + 399]);
    expect(apres.reperesDuJournal[0]).toEqual({ rang: debut + 40, heure });
  }));

  it('un flot de nouvelles du monde ne chasse pas du journal ce que le groupe a vécu (MyEdO/game#7160)', () => dansLaPartie((o) => {
    defricheurs(o, false);
    resoudreLeTour(o);
    const nouvelle = o.partie.etat().journal.find((e) => e.sorte === 'tour')!;
    const vecu: EntreeDuJournal = { sorte: 'de', nom: null, roll: 5, total: 7777 };
    noyauDe(o.partie).ecrireAuJournal(vecu);
    for (let k = 0; k < 300; k++) noyauDe(o.partie).ecrireAuJournal(nouvelle);
    const { journal } = o.partie.etat();
    expect(journal.filter((e) => e.sorte === 'tour').length).toBe(160 + 41);
    expect(journal).toContainEqual(vecu);
  }));

  it('les dés d’une levée : loin quand la recrue rejoint une compagnie de l’IA, au journal du joueur sans destination, au groupe ou auprès de lui (MyEdO/game#7529)', () => dansLaPartie((o) => {
    const c = defricheurs(o, false);
    const levee = (compagnie?: string) => {
      const avant = o.partie.etat().lignesAuJournal;
      expect(o.partie.leverUneRecrue(() => o.partie.leverLeBrouillon(newDraft(7, o.partie.etat().catalogue), 'presentation'), compagnie)).not.toHaveProperty('refus');
      const { journal, lignesAuJournal } = o.partie.etat();
      return journal.slice(avant - lignesAuJournal).map((e) => [e.sorte, e.ailleurs === true]);
    };
    expect([levee(c), levee(), levee(o.partie.etat().compagnieDuGroupe)]).toEqual([[['tirages', true]], [['tirages', false]], [['tirages', false]]]);
    detacher(o);
    expect(levee(c), 'la compagnie qui emploie un héros du groupe').toEqual([['tirages', false]]);
  }));
});
