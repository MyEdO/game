/**
 * LA RENCONTRE RÉSUMÉE (MyEdO/game#7010) : sous un réglage du tour qui résume ses rencontres (`ReglageDuTour.rencontres`),
 * une rencontre qu'aucun siège ne tient se résout sans combat : la Puissance de départ de ses deux camps, un Round de deux
 * Tests spectaculaires de Puissance à la porte des jets, les pertes, l'issue au journal avec sa règle pour cause, puis la
 * suite d'une rencontre jouée. ADE II 08 l.120-124.
 *
 * Carte et scènes CONSTRUITES (`tourDeCampagne.testkit.ts`) ; la table des Puissances de bataille est une fixture posée
 * par la bibliothèque de l'hôte : force égale 50 contre 50, écrasante 160 contre 30 (issue décidée, l.47).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ouvrirLeLancement, rouvrirLaSauvegarde, type JeuOuvert, type PartieAuGroupe } from '../hote/partie';
import { envoyerLIntention, gesteDuVerbe, intentionDuGeste, SANS_PISTE } from '../hote/geste';
import { bibliothequeDeLHote, remplacerLaBibliotheque } from '../hote/catalogue';
import { redigerLEntree } from '../hote/journal';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import { GUILDE, LIGUE, LIVRE_DES_FACTIONS } from '../engine/factionsDeTest.testkit';
import { poserLeModulateurDesJets, poserLObservateurDesJets, type ModulateurDesJets, type ObservateurDesJets } from '../engine/tests';
import { mightReduction, clampMight } from '../engine/massBattle';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { lancementDuProjet } from './lancementDeScenario';
import { emptyNarratif } from './monde/campaignNarratif';
import { lireSave, snapshotSave } from './persistance/save';
import { draineCascade } from './cascade.testkit';
import { effectifDeLaCompagnie } from './compagnies';
import { heros } from './herosDeRencontre.testkit';
import { t } from '../i18n';
import type { EntreeDuJournal, FaitDuTour } from '../engine/journal';
import type { WorldMap } from './worldMap';
import { A, B, E, ENTREES, LIEUX, REGLAGE, carte, jeu, jouerLesOps, poserSous, sceneDu } from './tourDeCampagne.testkit';

const REGLE = { kind: 'regle', id: 'escarmouche-hors-scene' } as const;
const RESUMEES = jeu({ ...REGLAGE, rencontres: 'resumees' });
const JOUEES = jeu(REGLAGE);

const source = { book: 'archives-de-l-empire-2', page: 82 };
/** ADE II 08 l.28-34 : la force égale, et l'écrasante, qui décide l'issue (l.47). */
const BATAILLE = {
  id: 'mass-battle', type: 'mass-battle', label: 'Puissances de fixture',
  puissanceDeBase: 50, provenanceDeLaBase: { source },
  powerEstimate: [
    { id: 'egale', label: 'Égale', allie: 50, ennemi: 50, seuil: 100, example: '', source },
    { id: 'ecrasante', label: 'Écrasante', allie: 160, ennemi: 30, seuil: 200, example: '', source },
  ],
  mightModifiers: [], warMachines: [], structures: [],
  hazards: { die: { n: 1, sides: 10 }, entries: Array.from({ length: 10 }, (_, i) => ({ id: `alea-${i + 1}`, min: i + 1, max: i + 1, label: `Aléa ${i + 1}`, desc: '', source })) },
};

let bibliotheque: ReturnType<typeof bibliothequeDeLHote>;
beforeAll(() => {
  bibliotheque = bibliothequeDeLHote();
  remplacerLaBibliotheque({ ...BIBLIOTHEQUE, 'factions.json': LIVRE_DES_FACTIONS['factions.json'], 'mass-battle.json': BATAILLE } as never);
});
afterAll(() => remplacerLaBibliotheque(bibliotheque));

/** Un jet de Puissance vu par l'observateur des jets : sa cible et son DR. */
interface JetDePuissance { cible: number; dr: number }

/** La partie lancée sur `carteDuTour` sous le jeu `jeuOuvert` et la cadence `cadence`, le groupe `party`, l'observateur
 *  des jets qui relève, en plus de celui du jeu, chaque jet de Puissance dans `jets`, et le modulateur du jeu, dont la
 *  réponse à chaque jet de Puissance va à `modules`. */
function partie(jeuOuvert: JeuOuvert, cadence: 'auto' | 'manuel' = 'auto', party: Parameters<typeof lancementDuProjet>[1] = [], carteDuTour: WorldMap = carte()) {
  const scenes = [...LIEUX, 'route'].map((l) => sceneDu(l));
  const o = ouvrirLeLancement({ ...ENTREES, cadence }, jeuOuvert, () => lancementDuProjet({ scenes, worldMap: carteDuTour, narratif: emptyNarratif() }, party, scenes[0].id, null), () => {});
  const jets: JetDePuissance[] = [];
  const modules: ReturnType<ModulateurDesJets>[] = [];
  const precedent: ObservateurDesJets | undefined = poserLObservateurDesJets((jet, resultat, origine) => {
    if ('puissance' in jet.teste) jets.push({ cible: resultat.target, dr: resultat.sl });
    precedent?.(jet, resultat, origine);
  });
  const moduleur: ModulateurDesJets | undefined = poserLeModulateurDesJets((jet, roll, cible) => {
    const rendu = moduleur?.(jet, roll, cible);
    if ('puissance' in jet.teste) modules.push(rendu);
    return rendu;
  });
  return { o, jets, modules, fermer: () => { poserLObservateurDesJets(precedent); poserLeModulateurDesJets(moduleur); o.partie.fermer(); } };
}

/** Le siège de l'hôte joue le verbe `type` par la porte des gestes. */
function auSiege(o: PartieAuGroupe, type: string, args: unknown[] = []): void {
  const etat = o.partie.etat();
  envoyerLIntention(o.partie, intentionDuGeste(etat, gesteDuVerbe(etat, { type, args, siege: etat.net.mySeat }, SANS_PISTE)));
}
const ordonner = (o: PartieAuGroupe, id: string, ordre: unknown) => o.partie.envoyer({ type: 'ordonner', args: [id, ordre], siege: o.partie.etat().net.mySeat } as never);
const faitsDuTour = (journal: readonly EntreeDuJournal[]): FaitDuTour[] => journal.flatMap((e) => (e.sorte === 'tour' ? [e.fait] : []));
const issues = (o: PartieAuGroupe) => faitsDuTour(o.partie.etat().journal).filter((f) => f.genre === 'issue');

/** Les membres de la compagnie `id` frappés par l'escarmouche : morts, ou sauvés par le Destin, qu'ils ont dépensé. */
function frappes(o: PartieAuGroupe, id: string, destinAvant: ReadonlyMap<string, number>): string[] {
  return effectifDeLaCompagnie(o.partie.etat(), id).filter((h) => h.dead || (h.fate ?? 0) < destinAvant.get(h.id)!).map((h) => h.id);
}
const destins = (o: PartieAuGroupe, ids: readonly string[]) =>
  new Map(ids.flatMap((id) => effectifDeLaCompagnie(o.partie.etat(), id).map((h) => [h.id, h.fate ?? 0] as const)));

/** Les membres frappés attendus d'un camp de `n` membres debout, au Test `soi` et au Test adverse `autre` : la part de sa
 *  Puissance perdue, arrondie au plus proche (règle maison de la fiche). ADE II 08 l.120 */
const attendus = (n: number, soi: JetDePuissance, autre: JetDePuissance): number =>
  Math.round((n * (soi.cible - clampMight(soi.cible - mightReduction(autre.dr)))) / soi.cible);

/** La Puissance restante de `soi` après le Test adverse `autre`. ADE II 08 l.120 */
const restante = (soi: JetDePuissance, autre: JetDePuissance): number => clampMight(soi.cible - mightReduction(autre.dr));

/** La guilde (3 membres) et la ligue (3 membres), sans pilote, tenant toutes deux à D, la guilde tenante. */
function deuxCampsAuLieu(o: PartieAuGroupe, lieu = LIEUX[3], prefixe = '') {
  const g = poserSous(o, `Guilde${prefixe}`, ['g1', 'g2', 'g3'].map((m) => `${m}${prefixe}`), lieu, GUILDE, undefined);
  const l = poserSous(o, `Ligue${prefixe}`, ['l1', 'l2', 'l3'].map((m) => `${m}${prefixe}`), lieu, LIGUE, undefined);
  for (const id of [g, l]) expect(ordonner(o, id, { verbe: 'tenir' }).issue).toBe('appliquee');
  return { g, l };
}

describe('la rencontre résumée (MyEdO/game#7010, ADE II 08 l.120-124)', () => {
  it('une rencontre de lieu aux dés du monde sous `resumees` : aucun combat, deux Tests de Puissance à la porte, des frappés proportionnels à la Puissance perdue, l’issue avec sa règle, la prise et le repli d’une rencontre jouée ; la sauvegarde rouverte relit l’issue', () => {
    const { o, jets, modules, fermer } = partie(RESUMEES);
    let rouverte: PartieAuGroupe | undefined;
    try {
      const { g, l } = deuxCampsAuLieu(o);
      const avant = destins(o, [g, l]);
      auSiege(o, 'resoudreLeTour');
      draineCascade(() => o.partie.etat());
      const etat = o.partie.etat();
      expect(etat.battle, 'aucun combat').toBeNull();
      expect(etat.tourDeCampagne!.rencontres, 'la rencontre rendue').toEqual([]);
      expect(etat.tourDeCampagne!.numero, 'le tour clos').toBe(2);
      expect(jets.map((j) => j.cible), 'deux Tests, chacun à la Puissance de départ de son camp, force égale').toEqual([50, 50]);
      expect(modules, 'le modulateur du jeu voit chaque Test de Puissance, sans fiche à moduler').toEqual([undefined, undefined]);
      const [jg, jl] = jets;
      expect(attendus(3, jg, jl) + attendus(3, jl, jg), 'à cette graine, le Round frappe').toBeGreaterThan(0);
      expect([frappes(o, g, avant).length, frappes(o, l, avant).length], 'la part de Puissance perdue frappe la même part des membres debout').toEqual([attendus(3, jg, jl), attendus(3, jl, jg)]);
      const [rg, rl] = [restante(jg, jl), restante(jl, jg)];
      const issue = rg === rl ? null : rg > rl ? 'Guilde' : 'Ligue';
      const [fait] = issues(o);
      expect(fait, 'l’issue, à la plus haute Puissance restante, a la règle pour cause').toMatchObject({ lieu: { id: LIEUX[3] }, vainqueurs: issue && [{ nom: issue }], cause: { entite: REGLE } });
      const compagnie = (id: string) => etat.compagnies.find((c) => c.id === id);
      if (issue === 'Ligue') expect(etat.journal.some((e) => e.sorte === 'tour' && e.fait.genre === 'prise' && e.fait.lieu.id === LIEUX[3]), 'la ligue prend D').toBe(true);
      const vaincu = issue && (issue === 'Ligue' ? g : l);
      if (vaincu) expect(compagnie(vaincu)?.vaincue ?? 'dissoute', 'le vaincu, vaincu au lieu, ou dissous sans vivant').toSatisfy((v: unknown) => v === true || v === 'dissoute');
      const libelle = t('tour.journal.issueParLaRegle', {
        issue: issue ? t('tour.journal.victoire', { lieu: 'Lieu 3', camp: issue }) : t('tour.journal.impasse', { lieu: 'Lieu 3' }),
        regle: entreeDe('regles', REGLE.id, etat.catalogue)!.label,
      });
      const lue = lireSave(JSON.stringify(snapshotSave(etat, '2026-12-16T00:00:00.000Z')), null);
      if (typeof lue === 'string') throw new Error(`save refusée : ${lue}`);
      rouverte = rouvrirLaSauvegarde(lue, RESUMEES, () => {});
      const entree = rouverte.partie.etat().journal.find((e) => e.sorte === 'tour' && e.fait.genre === 'issue')!;
      expect(rouverte.partie.etat().faitsDuTour.find((f) => f.fait.genre === 'issue')?.fait, 'l’archive rouverte relit l’issue et sa cause').toEqual(fait);
      expect(redigerLEntree(entree), 'le journal dit l’issue et sa règle').toBe(libelle);
    } finally {
      fermer();
      rouverte?.partie.fermer();
    }
  });

  it('la même rencontre sous `jouees` reste en attente, sans dé', () => {
    const { o, jets, fermer } = partie(JOUEES);
    try {
      const { g, l } = deuxCampsAuLieu(o);
      auSiege(o, 'resoudreLeTour');
      expect(o.partie.etat().tourDeCampagne).toMatchObject({ numero: 1, rencontres: [{ lieu: { lieu: LIEUX[3] }, camps: [[g], [l]] }] });
      expect(jets, 'aucun Test de Puissance').toEqual([]);
    } finally {
      fermer();
    }
  });

  it('une issue déjà décidée (deux contre un, écrasante : 160 contre 30) se passe de dé ; le plus fort l’emporte', () => {
    const { o, jets, fermer } = partie(RESUMEES);
    try {
      const g = poserSous(o, 'Guilde', ['g1', 'g2'], LIEUX[3], GUILDE, undefined);
      const l = poserSous(o, 'Ligue', ['l1'], LIEUX[3], LIGUE, undefined);
      for (const id of [g, l]) expect(ordonner(o, id, { verbe: 'tenir' }).issue).toBe('appliquee');
      auSiege(o, 'resoudreLeTour');
      expect(o.partie.etat().pendingCascade, 'aucune fenêtre').toBeNull();
      expect(jets, 'aucun dé').toEqual([]);
      expect(issues(o), 'la guilde l’emporte').toMatchObject([{ vainqueurs: [{ id: g }], cause: { entite: REGLE } }]);
      expect(o.partie.etat().tourDeCampagne!.numero).toBe(2);
    } finally {
      fermer();
    }
  });

  it('une rencontre de la compagnie du groupe sous `resumees` se joue : elle reste en attente, sans dé', () => {
    const { o, jets, fermer } = partie(RESUMEES, 'auto', [heros('meneur', 40, [])]);
    try {
      const groupe = o.partie.etat().compagnieDuGroupe;
      jouerLesOps(o, { op: 'changerDeFaction', compagnie: { id: groupe }, faction: { id: LIGUE } } as never);
      const g = poserSous(o, 'Guilde', ['g1'], A, GUILDE, undefined);
      for (const id of [groupe, g]) expect(ordonner(o, id, { verbe: 'tenir' }).issue).toBe('appliquee');
      o.partie.etat().ouvrirLeLieu();
      auSiege(o, 'resoudreLeTour');
      expect(o.partie.etat().tourDeCampagne!.rencontres, 'la rencontre du groupe attend son combat').toMatchObject([{ lieu: { lieu: A } }]);
      expect(jets).toEqual([]);
    } finally {
      fermer();
    }
  });

  it('une rencontre en chemin résumée : le vaincu rebrousse chemin, le pas reprend jusqu’à la clôture, une rencontre de lieu qui en naît résumée de même', () => {
    const { o, jets, fermer } = partie(RESUMEES);
    try {
      const g = poserSous(o, 'Guilde', ['g1', 'g2', 'g3'], A, GUILDE, undefined);
      const l = poserSous(o, 'Ligue', ['l1', 'l2', 'l3'], B, LIGUE, undefined);
      expect(ordonner(o, g, { verbe: 'deplacer', route: 'route-0', vers: { lieu: B }, mode: 'pied' }).issue).toBe('appliquee');
      expect(ordonner(o, l, { verbe: 'deplacer', route: 'route-0', vers: { lieu: A }, mode: 'pied' }).issue).toBe('appliquee');
      auSiege(o, 'resoudreLeTour');
      draineCascade(() => o.partie.etat());
      expect(jets.slice(0, 2).map((j) => j.cible), 'le Round de la rencontre en chemin, force égale').toEqual([50, 50]);
      const [fait, ...suivantes] = issues(o);
      expect(fait, 'l’issue sur la route, la règle pour cause').toMatchObject({ route: [{ id: A }, { id: B }], cause: { entite: REGLE } });
      expect(suivantes, 'le vainqueur qui rejoint le vaincu rentré à son lieu l’y rencontre, résumé de même').toEqual(suivantes.map(() => expect.objectContaining({ cause: { entite: REGLE } })));
      expect(o.partie.etat().tourDeCampagne, 'le pas repris jusqu’à la clôture').toMatchObject({ numero: 2, rencontres: [], trajets: {} });
      const ou = (id: string) => o.partie.etat().compagnies.find((c) => c.id === id)?.position?.lieu;
      const vainqueur = fait.genre === 'issue' ? fait.vainqueurs?.[0]?.id : undefined;
      const attendu = vainqueur === g ? [B, B] : vainqueur === l ? [A, A] : [B, A];
      const vivantes = [g, l].map((id) => (effectifDeLaCompagnie(o.partie.etat(), id).some((h) => !h.dead) ? ou(id) : attendu[[g, l].indexOf(id)]));
      expect(vivantes, 'le vaincu rentre d’où il venait, le vainqueur arrive').toEqual(attendu);
    } finally {
      fermer();
    }
  });

  it('deux rencontres résumables à la suite, cadence manuelle (les dés jetés à la fenêtre) : chacune frappe selon ses deux Tests', () => {
    deuxRencontresALaSuite('manuel');
  });

  it('deux rencontres résumables à la suite, cadence auto (les dés posés au montage) : chacune frappe selon ses deux Tests', () => {
    deuxRencontresALaSuite('auto');
  });
});

/** Deux rencontres de lieu résumables, à D et à E, sous la cadence `cadence` : la fenêtre vidée, chacune frappe selon SES
 *  deux Tests de Puissance, relevés dans l'ordre de leur rencontre. */
function deuxRencontresALaSuite(cadence: 'auto' | 'manuel'): void {
  const { o, jets, fermer } = partie(RESUMEES, cadence);
  try {
    const d = deuxCampsAuLieu(o, LIEUX[3], 'd');
    const e = deuxCampsAuLieu(o, E, 'e');
    const avant = destins(o, [d.g, d.l, e.g, e.l]);
    auSiege(o, 'resoudreLeTour');
    draineCascade(() => o.partie.etat());
    expect(o.partie.etat().tourDeCampagne, 'les deux rencontres rendues, le tour clos').toMatchObject({ numero: 2, rencontres: [] });
    expect(jets, 'deux Tests par rencontre').toHaveLength(4);
    const [dg, dl, eg, el] = jets;
    expect(Math.min(attendus(3, dg, dl) + attendus(3, dl, dg), attendus(3, eg, el) + attendus(3, el, eg)), 'à cette graine, chaque Round frappe').toBeGreaterThan(0);
    expect([d.g, d.l, e.g, e.l].map((id) => frappes(o, id, avant).length), 'chaque camp frappé selon ses deux Tests')
      .toEqual([attendus(3, dg, dl), attendus(3, dl, dg), attendus(3, eg, el), attendus(3, el, eg)]);
    expect(issues(o).map((f) => f.genre === 'issue' && 'lieu' in f && f.lieu.id), 'deux issues, dans l’ordre des rencontres').toEqual([LIEUX[3], E]);
  } finally {
    fermer();
  }
}
