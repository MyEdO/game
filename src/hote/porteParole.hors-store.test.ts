/**
 * TRAITER DANS LA SCÈNE (MyEdO/game#7712 ; MyEdO/game#7708) : qui y parle pour une faction ou pour une place, ce qu'on lui répond, ce que chaque réponse
 * coûte et ce qu'elle joue.
 */
import { describe, expect, it } from 'vitest';
import type { PartieAuGroupe } from './partie';
import { GUILDE, LIGUE, LIVRE_DES_FACTIONS } from '../engine/factionsDeTest.testkit';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { valeursDesAccords, type AccordConclu, type Pourparler } from '../engine/accords';
import { MINUTES_PER_DAY } from '../engine/clock';
import { deJours, fermer, garnison, groupeDe, partie, rouverteAuLieu, seigneurDeA, sousLesFactionsDeTest, tenantEn } from '../bancDeLaGarde.testkit';
import { lesDesA } from '../noyau/battleRng.testkit';
import { t } from '../i18n';
import { draineCascade } from '../noyau/cascade.testkit';
import type { Jeu } from '../noyau/etat';
import { heros } from '../noyau/herosDeRencontre.testkit';
import { interlocuteursEnScene } from '../noyau/interlocuteursEnScene';
import { A, D, jouerLesOps, poserSous } from '../noyau/tourDeCampagne.testkit';
import { withBourseMoney } from '../engine/bourse';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { fromBrass } from '../engine/money';
import { conversationParSujet, enScene, type ReponseEnScene } from './enScene';
import { auSiege } from './geste.testkit';
import { combattantDeLEcran, plateauEnVue } from './figurinesEnVue';

const [LA_GUILDE, LA_LIGUE] = LIVRE_DES_FACTIONS['factions.json'];
sousLesFactionsDeTest([{ ...LA_GUILDE, traite: 'accords', captifs: 'rancon' }, { ...LA_LIGUE, traite: 'accords', captifs: 'rancon' }]);

const JOUR = deJours(1);
const etat = (o: PartieAuGroupe) => o.partie.etat();
const meneur = () => withBourseMoney(heros('meneur', 40, []), fromBrass(24_000), idsDeTest);

/** Le groupe en A, que tient la guilde, 20 soldats à sa suite. */
function enA(patch: (s: Jeu, groupe: string) => Partial<Jeu> = () => ({})): PartieAuGroupe {
  const neuve = partie({ [A]: garnison(5), [D]: garnison(5) }, { sous: JOUR, tenants: { [D]: LIGUE }, party: [meneur()] });
  const groupe = groupeDe(neuve);
  jouerLesOps(neuve, { op: 'deplacerCompagnie', compagnie: { id: groupe }, vers: { lieu: { id: A } } } as never);
  return rouverteAuLieu(neuve, (s) => ({ compagnies: s.compagnies.map((c) => (c.id === groupe ? { ...c, effectif: garnison(20) as typeof c.effectif } : c)), ...patch(s, groupe) }), JOUR);
}
const presents = (o: PartieAuGroupe) => interlocuteursEnScene(etat(o)).map((x) => [x.id, x.parole.de]);
/** La conversation avec l'interlocuteur `id`. */
const face = (o: PartieAuGroupe, id: string) => {
  const x = interlocuteursEnScene(etat(o)).find((y) => y.id === id);
  return x ? enScene(etat(o), x.heros.id)!.conversation : null;
};
const reponses = (o: PartieAuGroupe, id: string) => Object.fromEntries((face(o, id)?.reponses ?? []).map((r) => [r.id, r]));
const genres = (r: ReponseEnScene) => r.marques.map((m) => m.genre);
/** Prend la réponse `r`, tous les dés à `d100`. */
const prendre = (o: PartieAuGroupe, r: ReponseEnScene, d100 = 1) => {
  const jeu = r.jeu as { type: string; args: unknown[] };
  lesDesA(5, d100, () => { auSiege(o, jeu.type as never, jeu.args as never); draineCascade(() => etat(o)); });
};

describe('le capitaine de la garnison', () => {
  it('parle pour la faction qui tient le lieu : un accord se propose avec ses chances et ce qu’il engage, un présent à son prix', () => {
    const o = enA((s, groupe) => ({ reputations: { [groupe]: { [GUILDE]: { score: 45, depuis: s.gameTime } } } }) as Partial<Jeu>);
    fermer(o, () => {
      expect(presents(o)).toEqual([['capitaine', 'capitaine']]);
      const avant = reponses(o, 'capitaine');
      const dite = face(o, 'capitaine')!;
      const [premier, second, revenu] = [null, 'autre', 'place'].map((x) => conversationParSujet(dite, x as never).reponses.map((r) => r.id));
      expect(premier, 'les accords attendent derrière leur sujet').toEqual(['sujet/autre', 'laisser']);
      expect(second.slice(-1)).toEqual(['sujet/revenir']);
      expect(second.slice(0, -1)).toEqual(Object.keys(avant).filter((id) => id !== 'laisser'));
      expect(revenu, 'un sujet dont rien ne se dit rend le premier niveau').toEqual(premier);
      expect([genres(avant['proposer/alliance']), genres(avant.present), avant['proposer/tribut'].note]).toEqual([['test'], ['prix'], expect.stringMatching(/Vous leur devrez .*\.$/u)]);
      expect(Object.keys(avant)).not.toEqual(expect.arrayContaining(['trahir']));
      expect(Object.keys(avant).filter((id) => id.startsWith('sommer') || id === 'assaillir')).toEqual([]);
      prendre(o, avant['proposer/alliance']);
      expect(etat(o).accords.map((x) => x.nature.id)).toEqual(['alliance']);
      const apres = reponses(o, 'capitaine');
      expect([apres.denoncer.refus, apres.trahir.refus, apres['proposer/tribut']]).toEqual(['L’accord a moins de huit semaines.', null, undefined]);
    });
  });

  it('mal parlé, il refuse, et ne se laisse plus rien proposer, ce qui se dit une fois', () => {
    const o = enA((s, groupe) => ({ reputations: { [groupe]: { [GUILDE]: { score: 45, depuis: s.gameTime } } } }) as Partial<Jeu>);
    fermer(o, () => {
      prendre(o, reponses(o, 'capitaine')['proposer/alliance'], 96);
      expect(etat(o).accords).toEqual([]);
      const proposees = Object.values(reponses(o, 'capitaine')).filter((r) => r.id.startsWith('proposer'));
      expect(proposees.map((r) => [r.id, r.refus])).toEqual([['proposer', 'Un refus trop récent : laissez passer quatre semaines.']]);
    });
  });

  it('devant qui l’assiège, il se rend à ce qu’il a dit accepter, sans Test ; le reste se joue', () => {
    const neuve = partie({ [A]: garnison(10) }, { sous: JOUR, enceintes: [A], party: [meneur()] });
    const groupe = groupeDe(neuve);
    jouerLesOps(neuve, { op: 'changerDeFaction', compagnie: { id: groupe }, faction: { id: LIGUE } } as never, { op: 'deplacerCompagnie', compagnie: { id: groupe }, vers: { lieu: { id: A } } } as never);
    const o = rouverteAuLieu(neuve, (s) => ({
      compagnies: s.compagnies.map((c) => (c.id === groupe ? { ...c, effectif: garnison(11) as typeof c.effectif } : c)),
      postesDesLieux: { ...s.postesDesLieux, [A]: { ...s.postesDesLieux[A as never], vivres: { rations: 50, enfermee: true, offre: 'libreSortie' } } },
    }) as Partial<Jeu>, JOUR);
    fermer(o, () => {
      const r = reponses(o, 'capitaine');
      expect(face(o, 'capitaine')!.replique).toContain('repartir avec nos armes');
      expect([genres(r['sommer/libreSortie']), r['sommer/libreSortie'].note, genres(r['sommer/prisonniers']), r.assaillir.refus]).toEqual([[], 'Ils acceptent : la place est à vous, ils gardent leurs armes.', ['test'], null]);
      expect(Object.keys(r), 'il ne traite que de sa place, à ce qu’il pourrait accepter').toEqual(['sommer/libreSortie', 'sommer/prisonniers', 'assaillir', 'laisser']);
      expect(r.assaillir.note).toBe('À la fin du tour : 12 hommes à vous contre 10 derrière leurs murs. Puissance de bataille : 30 pour vous, 50 pour eux. Ils sont bien plus forts que vous. Vous avez toutes les chances d’y mourir.');
      expect(conversationParSujet(face(o, 'capitaine')!, null).reponses.map((x) => x.id), 'un sujet à une réponse la donne tout de suite').toEqual(['sommer/libreSortie', 'sommer/prisonniers', 'assaillir', 'laisser']);
      prendre(o, r['sommer/libreSortie']);
      expect([tenantEn(o, A), presents(o)]).toEqual([{ faction: { id: LIGUE } }, []]);
    });
  });
});

describe('le chef qui assiège la place du groupe', () => {
  it('reçoit sa reddition', () => {
    const neuve = seigneurDeA(GUILDE, { sous: JOUR });
    const ligue = poserSous(neuve, 'Ligue', ['l'], A, LIGUE, 'conquerants');
    const o = rouverteAuLieu(neuve, (s) => ({ compagnies: s.compagnies.map((c) => (c.id === ligue ? { ...c, effectif: garnison(20) as typeof c.effectif } : c)) }), JOUR);
    fermer(o, () => {
      expect(presents(o)).toEqual([[ligue, 'compagnie']]);
      prendre(o, reponses(o, ligue)['rendre/libreSortie']);
      expect(tenantEn(o, A)).toEqual({ faction: { id: LIGUE } });
    });
  });
});

describe('le chef d’une compagnie dont la faction a un accord avec le groupe', () => {
  it('le dit, et rappelle ce qui les lie, au lieu de ce qu’il est venu faire (MyEdO/game#7898)', () => {
    const neuve = seigneurDeA(GUILDE, { sous: JOUR });
    const ligue = poserSous(neuve, 'Ligue', ['l'], A, LIGUE, 'conquerants');
    const o = rouverteAuLieu(neuve, (s) => ({ accords: [{ nature: { id: 'contrat' as never }, entre: [{ faction: { id: LIGUE as never } }, { compagnie: { id: s.compagnieDuGroupe } }], depuis: s.gameTime, du: { echeance: s.gameTime + valeursDesAccords(catalogueDuProcessus()).echeanceSemaines, manques: 0 } }] }), JOUR);
    fermer(o, () => {
      const { replique } = face(o, ligue)!;
      expect(replique).toContain('Contrat d’épée. Vous combattez du même côté');
      expect(replique).toContain(t('ecran.enScene.lie'));
    });
  });
});

describe('l’envoyé d’une faction que nul ne représente au lieu', () => {
  const entre = (groupe: string): AccordConclu['entre'] => [{ compagnie: { id: groupe } }, { faction: { id: LIGUE as never } }];

  it('attend la réponse à ce qu’elle propose, et s’en va avec', () => {
    const o = enA((s, groupe) => ({ pourparlers: [{ nature: { id: 'treve' as never }, entre: [...entre(groupe)].reverse() as never, de: 0, le: s.gameTime } satisfies Pourparler], reputations: { [groupe]: { [LIGUE]: { score: 5, depuis: s.gameTime } } } }) as Partial<Jeu>);
    fermer(o, () => {
      const id = `envoye/${LIGUE}`;
      expect(presents(o)).toContainEqual([id, 'envoye']);
      expect(plateauEnVue(etat(o)).find((c) => c.id === id)?.nom, 'debout dans la scène, sous son nom').toBe(face(o, id)!.orateur!.nom);
      expect(combattantDeLEcran(etat(o), id)?.id, 'son portrait').toBe(id);
      const { accepter } = reponses(o, id);
      expect(accepter.note).toBe('Vous ne vous battez plus. L’accord dure 8 semaines.');
      prendre(o, accepter);
      expect([etat(o).accords.map((x) => x.nature.id), presents(o).some(([x]) => x === id)]).toEqual([['treve'], false]);
    });
  });

  it('vient chercher un dû la semaine de son échéance, et pas avant', () => {
    const du = (jours: number) => enA((s, groupe) => ({ accords: [{
      nature: { id: 'tribut' as never }, entre: entre(groupe), depuis: s.gameTime - valeursDesAccords(catalogueDuProcessus()).echeanceSemaines, du: { echeance: s.gameTime + jours * MINUTES_PER_DAY, manques: 0 },
    }] }));
    const [tot, attendu] = [du(20), du(3)];
    fermer(tot, () => fermer(attendu, () => {
      const id = `envoye/${LIGUE}`;
      expect([tot, attendu].map((o) => presents(o).some(([x]) => x === id))).toEqual([false, true]);
      const { verserEnArgent } = reponses(attendu, id);
      expect(genres(verserEnArgent)).toEqual(['prix']);
      prendre(attendu, verserEnArgent);
      expect([etat(attendu).accords[0].du?.regle, presents(attendu).some(([x]) => x === id)]).toEqual([true, false]);
    }));
  });
});
