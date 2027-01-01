/**
 * LES FRANCS-TIREURS (MyEdO/game#5215) : une créature dont la fiche porte une prime (`francTireur`, `engine/gages.ts`)
 * s'engage à sa prime et sa première semaine, hors de l'effectif et des espèces de la faction, sauf celles qu'elle refuse ;
 * son équipement et sa bourse restent les siens ; il ne commande jamais ; un personnage nommé n'est qu'un seul au monde.
 * Carte et factions de fixture (`tourDeCampagne.testkit.ts`).
 */
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { refusDeLaBande } from '../engine/factions';
import { CHAPITRE, LE_CHAPITRE, LIGUE, LIVRE_DES_FACTIONS } from '../engine/factionsDeTest.testkit';
import { faitsDe } from '../engine/faits';
import { francTireur } from '../engine/gages';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { bourseOf, withBourseMoney } from '../engine/bourse';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { etablissementDeTest } from '../engine/lieuDeTest.testkit';
import { fromBrass, toBrass } from '../engine/money';
import { bourseDeLaCompagnie, partyMoneyTotal } from './bourseFlow';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { Combatant, ItemInstance } from '../engine/types';
import { bibliothequeDeLHote, remplacerLaBibliotheque } from '../hote/catalogue';
import { auSiege } from '../hote/geste.testkit';
import { ouvrirLeLancement, rouvrirLaSauvegarde, type PartieAuGroupe } from '../hote/partie';
import { jouerLeTourDeCampagne } from '../hote/tour';
import { objetDuNarratif } from './monde/resolveursDuNarratif';
import { draineCascade } from './cascade.testkit';
import { effectifDeLaCompagnie, herosPlaces, placeDuHeros } from './compagnies';
import { candidatsOfferts } from './creation/engagement';
import { engage } from './creation/engagement.testkit';
import { chefDe } from './deroute';
import { gestesDeLObjet } from './gestesDeLObjet';
import { heros } from './herosDeRencontre.testkit';
import { lancementDuProjet } from './lancementDeScenario';
import { sellRefusal } from './merchantFlow';
import { type MerchantState } from './etalDuMarchand';
import { emptyNarratif } from './monde/campaignNarratif';
import { lireSave, snapshotSave } from './persistance/save';
import type { ProfilDeCompagnie } from './profilsDeCompagnie';
import { rapportDeLaRencontre } from './tourDeCampagne/rencontre';
import { retirerLaCompagnie } from './tourDeCampagne/compagnies';
import { type ReglageDuTour } from './tourDeCampagne/etat';
import { jeuBranche } from './branchement';
import { garanti } from '../lib/garanti';
import type { WorldMap } from './worldMap';
import { GUILDE } from '../engine/factionsDeTest.testkit';
import { D, E, carte, ENTREES, jeu, jouerLesOps, poserSous, LIEUX, RECRUTEURS, REGLAGE, sceneDu } from './tourDeCampagne.testkit';
import { avecSesReprises, resoudreAuSiege } from '../tourAuSiege.testkit';
import { poserLInventaire } from '../engine/items/pose';
import { optionsDeTroc } from './troc';

const EMPLOYEUR = 'employeur';
const RECRUTEUR = etablissementDeTest('recruteur');
const HEBDOMADAIRE: ReglageDuTour = { ...REGLAGE, duree: { semaines: 1 } };
const PRIME = 2400;
const SEMAINE = 480;
const FRANC = 'franc-de-test';
const JUMEAU = 'autre-franc-de-test';
const CELEBRE = 'celebre-de-test';

let bibliotheque: ReturnType<typeof bibliothequeDeLHote>;
let ouvertes: PartieAuGroupe[] = [];
beforeAll(() => {
  bibliotheque = bibliothequeDeLHote();
  const { descRef: _d, alsoIn: _a, ...chevalier } = structuredClone(entreeDe('creatures', 'chevalier', catalogueDuProcessus())!) as Record<string, unknown>;
  const franc = (id: string, embauche: object, plus = {}) => ({ ...chevalier, id, label: id, trappings: [{ id: 'arme-simple' }, { id: 'lance-de-cavalerie' }], maison: 'Fixture MyEdO/game#5215', embauche: { semaines: PRIME / SEMAINE, refuse: [CHAPITRE], weekly: fromBrass(SEMAINE), ...embauche }, ...plus });
  remplacerLaBibliotheque({
    ...BIBLIOTHEQUE,
    'factions.json': [...LIVRE_DES_FACTIONS['factions.json'], LE_CHAPITRE, { ...LE_CHAPITRE, id: 'cercle', label: 'Le cercle', effectifMax: 2 }],
    'creatures.json': [...BIBLIOTHEQUE['creatures.json'] as object[], franc(FRANC, {}), franc(JUMEAU, {}), franc(CELEBRE, { sansRenouvellement: true }, { named: true })],
  } as never);
});
afterAll(() => remplacerLaBibliotheque(bibliotheque));
afterEach(() => {
  for (const o of ouvertes) o.partie.fermer();
  ouvertes = [];
});

const offre = (profil: string) => ({ id: profil, label: 'Recruter', flow: { kind: 'effet', effet: { type: 'offrirDesRecrues', profil, label: 'Candidats' } }, temps: { minutes: 0 } }) as const;
const carteAuRecruteur = (): WorldMap => ({ ...carte(), places: carte().places.map((p) => ({ ...p, services: [{ id: RECRUTEUR, kind: { id: 'place' as const }, label: 'Place', offres: [offre('francs'), offre('jumeaux'), offre('celebres')] }] })) });
const fiche = (...refs: string[]): ProfilDeCompagnie => ({ ...RECRUTEURS, effectif: refs.length, recrues: refs.map((ref) => ({ fiche: { ref } })) }) as ProfilDeCompagnie;

/** La partie du tour, son groupe de la ligue mené au lieu E par un employeur à la bourse `brass`, l'écran ouvert. */
function partieA(brass: number, faction: typeof LIGUE = LIGUE) {
  const scenes = [...LIEUX, 'route'].map((l) => sceneDu(l));
  const riche = withBourseMoney(heros(EMPLOYEUR, 40, []), fromBrass(brass), idsDeTest);
  const lancement = { ...jeu(HEBDOMADAIRE), successionDuPatron: { skill: { id: 'commandement' as const } }, profilsDeCompagnie: { ...jeu(HEBDOMADAIRE).profilsDeCompagnie, francs: fiche(FRANC), jumeaux: fiche(FRANC, JUMEAU), celebres: fiche(CELEBRE) } };
  const o = ouvrirLeLancement(ENTREES, lancement, () => lancementDuProjet({ scenes, worldMap: carteAuRecruteur(), narratif: emptyNarratif() }, [riche], scenes[0].id, null), () => {});
  ouvertes.push(o);
  jouerLesOps(o, { op: 'changerDeFaction', faction: { id: faction } } as GameOp, { op: 'deplacerCompagnie', vers: { lieu: { id: E } } } as GameOp);
  auSiege(o, 'ouvrirLeLieu');
  return { o, lancement, s: () => o.partie.etat() };
}
const offrir = (o: PartieAuGroupe, profil = 'francs') => auSiege(o, 'prendreLOffre', [RECRUTEUR, profil]);
const refusDuJeu = (o: PartieAuGroupe) => o.partie.etat().refus?.raison ?? null;
/** Le franc-tireur du profil `profil` présenté puis engagé par le groupe : son id. */
function engager(o: PartieAuGroupe, profil = 'francs'): string {
  offrir(o, profil);
  const [c] = candidatsOfferts(o.partie.etat());
  auSiege(o, c!.engagement.type, [...c!.engagement.args]);
  return c!.id;
}
const bourse = (h: Combatant) => toBrass(bourseOf(h));
const objet = (h: Combatant, id: string) => h.items!.find((i) => i.trappingId === id)!;
const etalGeneral = (compagnie: MerchantState['compagnie']): MerchantState => ({ entityId: 'etal', compagnie, archetype: 'general', settlement: 'ville', resaleRate: 0.5, stock: [], cart: [], bargainLocked: false });

describe('l’engagement d’un franc-tireur', () => {
  it('se montre à sa prime et à sa semaine, et les paie ensemble, une fois', () => {
    const { o, s } = partieA(10_000);
    offrir(o);
    expect(candidatsOfferts(s())[0]).toMatchObject({ gages: fromBrass(SEMAINE), prime: fromBrass(PRIME), refus: null });
    const avant = bourse(s().party[0]!);
    const { id, engagement } = candidatsOfferts(s())[0]!;
    auSiege(o, engagement.type, [...engagement.args]);
    expect(avant - bourse(placeDuHeros(s(), EMPLOYEUR)!.heros)).toBe(PRIME + SEMAINE);
    expect(effectifDeLaCompagnie(s(), s().compagnieDuGroupe).find((h) => h.id === id)).toMatchObject({ gages: {} });
  });

  it('se refuse à une bourse qui ne couvre que la semaine : rien n’est payé', () => {
    const { o, s } = partieA(PRIME + SEMAINE - 1);
    const id = engager(o);
    expect(refusDuJeu(o)).toMatchObject({ motif: 'bourseInsuffisante' });
    expect([bourse(s().party[0]!), effectifDeLaCompagnie(s(), s().compagnieDuGroupe).map((h) => h.id).includes(id)]).toEqual([PRIME + SEMAINE - 1, false]);
  });

  it('chaque semaine ne coûte que la solde, et l’impayé part avec ses biens', () => {
    const { o, lancement, s } = partieA(PRIME + 2 * SEMAINE);
    const id = engager(o);
    const paye = faitsDe(jouerLeTourDeCampagne(o, lancement).journal).filter((f) => f.genre === 'gages');
    expect(paye).toEqual([expect.objectContaining({ cible: id, valeur: SEMAINE })]);
    const reste = bourse(placeDuHeros(s(), EMPLOYEUR)!.heros);
    jouerLeTourDeCampagne(o, lancement);
    expect([placeDuHeros(s(), id), bourse(placeDuHeros(s(), EMPLOYEUR)!.heros)]).toEqual([undefined, reste]);
  });

  it('sa bourse ne paie ni le franc-tireur suivant, ni un prix du groupe, et ne prend pas part à ses gains', () => {
    const { o, s } = partieA(PRIME + SEMAINE + 100);
    const id = engager(o, 'jumeaux');
    if (!s().party.some((h) => h.id === id)) auSiege(o, 'engagerLeHeros', [id]);
    const caisses = () => [undefined, 'compagnie' as const].map((portee) => toBrass(partyMoneyTotal(s, portee)));
    expect([...caisses(), toBrass(bourseDeLaCompagnie(s(), s().compagnieDuGroupe)), bourse(placeDuHeros(s(), id)!.heros)]).toEqual([100, 100, 100, PRIME + SEMAINE]);
    const [{ id: second, engagement, refus }] = candidatsOfferts(s());
    expect(refus).toMatchObject({ motif: 'bourseInsuffisante' });
    auSiege(o, engagement.type, [...engagement.args]);
    expect([refusDuJeu(o)?.motif, effectifDeLaCompagnie(s(), s().compagnieDuGroupe).some((h) => h.id === second)]).toEqual(['bourseInsuffisante', false]);
    auSiege(o, 'fenetreFermer', ['ecranDuLieu']);
    jouerLesOps(o, { op: 'money', groupe: 'compagnie', montant: { brass: 40 } } as never, { op: 'money', groupe: 'compagnie', montant: { brass: -200 } } as never);
    expect([...caisses(), bourse(placeDuHeros(s(), id)!.heros)]).toEqual([0, 0, PRIME + SEMAINE]);
  });

  it('sans renouvellement, il attend la bataille de sa compagnie, payé chaque semaine, et part au règlement qui la suit, sa solde non débitée', () => {
    const { o, lancement, s } = partieA(20_000);
    const caisse = () => bourse(placeDuHeros(s(), EMPLOYEUR)!.heros);
    /** Joue `geste` l'écran du lieu fermé, puis le rouvre. */
    const horsDeLEcran = <T,>(geste: () => T): T => {
      if (s().lieuOuvert) auSiege(o, 'fenetreFermer', ['ecranDuLieu']);
      const rendu = geste();
      auSiege(o, 'ouvrirLeLieu');
      return rendu;
    };
    const poser = (label: string, membre: string) => horsDeLEcran(() => poserSous(o, label, [membre], E, GUILDE, 'francs'));
    const apaiser = (id: string) => horsDeLEcran(() => jouerLesOps(o, { op: 'changerDeFaction', compagnie: { id }, faction: null } as GameOp));
    /** L'employeur remis des nuits sans vivres. */
    const retablir = () => {
      const employeur = placeDuHeros(s(), EMPLOYEUR)!.heros;
      Object.assign(employeur, { wounds: { ...employeur.wounds, current: employeur.wounds.max }, conditions: [] });
    };
    /** Le tour de sa compagnie, qui tient, et l'impasse de la bataille qui l'y attend. */
    const seBattre = () => {
      retablir();
      auSiege(o, 'ordonner', [s().compagnieDuGroupe, { verbe: 'tenir' }]);
      resoudreAuSiege(o);
      for (let n = 0; n < 20 && s().pendingCascade; n++) draineCascade(s);
      expect(s().tourDeCampagne!.rencontres, 'une bataille l’attend').toHaveLength(1);
      expect(avecSesReprises(o, o.partie.rendreLaRencontre({ ...rapportDeLaRencontre(s(), 'impasse'), journal: [] }))).toMatchObject({ issue: 'appliquee' });
      draineCascade(s);
    };
    const premiere = poser('Première', 'g1');
    seBattre();
    apaiser(premiere);
    const id = engager(o, 'celebres');
    const engagee = caisse();
    expect(jouerLeTourDeCampagne(o, lancement).rencontres).toEqual([]);
    expect([!!placeDuHeros(s(), id), engagee - caisse()], 'une semaine sans bataille').toEqual([true, SEMAINE]);
    const seconde = poser('Seconde', 'g2');
    seBattre();
    expect(!!placeDuHeros(s(), id), 'présent à l’issue').toBe(true);
    const reste = caisse();
    apaiser(seconde);
    retablir();
    jouerLeTourDeCampagne(o, lancement);
    expect([placeDuHeros(s(), id), caisse()]).toEqual([undefined, reste]);
  }, 60_000);

  it('le renvoyer ne rend rien : ni la prime, ni sa bourse, ni ses biens', () => {
    const { o, s } = partieA(10_000);
    const id = engager(o);
    const reste = bourse(placeDuHeros(s(), EMPLOYEUR)!.heros);
    auSiege(o, 'renvoyerLeHeros', [id]);
    expect([placeDuHeros(s(), id), bourse(placeDuHeros(s(), EMPLOYEUR)!.heros)]).toEqual([undefined, reste]);
  });
});

describe('la faction d’un franc-tireur', () => {
  const membre = (creatureId?: string) => ({ species: 'nains', creatureId });
  it('ne compte pas à l’effectif maximal, échappe aux espèces, et refuse les factions que sa fiche nomme', () => {
    const cat = partieA(100).s().catalogue;
    const cercle = (n: number, ...plus: { species: string; creatureId?: string }[]) => refusDeLaBande('cercle', [...Array.from({ length: n }, () => membre()), ...plus], cat);
    expect(cercle(2, { species: 'humains-reiklander', creatureId: FRANC })).toBeNull();
    expect(cercle(3)).toMatchObject({ motif: 'effectifComplet' });
    expect(refusDeLaBande(CHAPITRE, [membre(), membre(FRANC)], cat)).toEqual({ motif: 'francTireurRefuse', faction: { id: CHAPITRE }, creature: { id: FRANC } });
  });

  it('le recrutement direct, le changement de faction et le groupe fixé le refusent tous trois', () => {
    const { o, s } = partieA(10_000, CHAPITRE);
    offrir(o);
    expect(refusDuJeu(o)).toEqual({ motif: 'recruesNonAdmises' });
    const REFUS = { motif: 'francTireurRefuse', faction: { id: CHAPITRE }, creature: { id: FRANC } };
    s().recruterLeHeros({ fiche: { ref: FRANC } });
    expect([refusDuJeu(o), s().party.length]).toEqual([REFUS, 1]);
    const autre = partieA(10_000);
    engager(autre.o);
    const membres = [...effectifDeLaCompagnie(autre.s(), autre.s().compagnieDuGroupe)];
    auSiege(autre.o, 'fenetreFermer', ['ecranDuLieu']);
    expect(autre.o.partie.jouerLeFlowDeScene({ flow: { kind: 'effet', effet: { type: 'ops', ops: [{ op: 'changerDeFaction', faction: { id: CHAPITRE } }] } } as never })).toMatchObject({ issue: 'refusee', refus: REFUS });
    s().fixerLeGroupe(membres);
    expect(refusDuJeu(o)).toEqual(REFUS);
  });
});

describe('les biens d’un franc-tireur', () => {
  it('ne se vendent, ne se troquent, ne se donnent ni ne se posent ; ce qu’il ramasse, si', () => {
    const { o, s } = partieA(10_000);
    const id = engager(o);
    if (!s().party.some((h) => h.id === id)) auSiege(o, 'engagerLeHeros', [id]);
    const cat = s().catalogue;
    const franc = () => placeDuHeros(s(), id)!.heros;
    expect(francTireur(franc(), cat)).toBeDefined();
    const lance = objet(franc(), 'lance-de-cavalerie');
    const REFUS = { motif: 'objetIncessible' };
    const visite = { s: s(), m: etalGeneral(s().compagnieDuGroupe) };
    expect(sellRefusal(lance, objetDuNarratif(s().campaignNarratif, cat), visite, cat)).toMatchObject(REFUS);
    expect(optionsDeTroc(s(), visite.m, objetDuNarratif(s().campaignNarratif, cat), cat).filter((x) => x.heroId === id && x.article.startsWith('lance'))).toEqual([]);
    expect(gestesDeLObjet(s(), id, lance.uid)).toMatchObject({ donner: { refus: REFUS }, poser: { refus: REFUS } });
    s().transmettreLObjet(lance.uid, EMPLOYEUR);
    expect([refusDuJeu(o), objet(franc(), 'lance-de-cavalerie').uid]).toMatchObject([REFUS, lance.uid]);
    const corde = itemFromTrappingById('corde', idsDeTest, undefined, undefined, cat)!;
    poserLInventaire(franc(), [...franc().items!, corde]);
    s().transmettreLObjet(corde.uid, EMPLOYEUR);
    expect(placeDuHeros(s(), EMPLOYEUR)!.heros.items!.map((i) => i.uid)).toContain(corde.uid);
  });

  it('une lance confiée, semblable à la sienne, se reprend, se vend et se troque ; la sienne, ramassée par un autre, lui revient et ne se vend pas', () => {
    const { o, s } = partieA(10_000);
    const id = engager(o);
    if (!s().party.some((h) => h.id === id)) auSiege(o, 'engagerLeHeros', [id]);
    const cat = s().catalogue;
    const de = (heros: string) => placeDuHeros(s(), heros)!.heros.items!;
    const donner = (heros: string, it: ItemInstance) => poserLInventaire(placeDuHeros(s(), heros)!.heros, [...de(heros), it]);
    const visite = { s: s(), m: etalGeneral(s().compagnieDuGroupe) };
    const vente = (uid: string, heros: string) => sellRefusal(de(heros).find((i) => i.uid === uid)!, objetDuNarratif(s().campaignNarratif, cat), { ...visite, s: s() }, cat);
    const sienne = de(id).find((i) => i.trappingId === 'lance-de-cavalerie')!;
    const confiee = itemFromTrappingById('lance-de-cavalerie', idsDeTest, undefined, undefined, cat)!;
    donner(EMPLOYEUR, confiee);
    s().transmettreLObjet(confiee.uid, id);
    expect([vente(confiee.uid, id), vente(sienne.uid, id)]).toMatchObject([null, { motif: 'objetIncessible' }]);
    expect(optionsDeTroc(s(), visite.m, objetDuNarratif(s().campaignNarratif, cat), cat).filter((x) => x.heroId === id && x.article.startsWith('lance')).map((x) => x.count)).toEqual([1]);
    s().transmettreLObjet(confiee.uid, EMPLOYEUR);
    expect(de(EMPLOYEUR).map((i) => i.uid)).toContain(confiee.uid);
    poserLInventaire(placeDuHeros(s(), id)!.heros, de(id).filter((i) => i !== sienne));
    donner(EMPLOYEUR, sienne);
    expect(vente(sienne.uid, EMPLOYEUR)).toMatchObject({ motif: 'objetIncessible' });
    s().transmettreLObjet(sienne.uid, id);
    expect(de(id).map((i) => i.uid)).toContain(sienne.uid);
  });
});

describe('le commandement', () => {
  it('ni patron ni chef de déroute, sauf quand il ne reste que des francs-tireurs debout', () => {
    const { o, s } = partieA(10_000);
    const id = engager(o);
    s().recruterLeHeros(engage('homme'), s().compagnieDuGroupe);
    s().affecterAuPatron('homme', id);
    expect(refusDuJeu(o)).toEqual({ motif: 'patronFrancTireur' });
    const franc: Combatant = { ...placeDuHeros(s(), id)!.heros, skills: [{ id: 'commandement', characteristic: 'sociabilite', advances: 90 }] };
    const patron = placeDuHeros(s(), EMPLOYEUR)!.heros;
    expect(chefDe({ ...s(), party: [franc, patron], meneurChoisi: id }, 'groupe', [franc, patron])?.id).toBe(EMPLOYEUR);
    expect(chefDe({ ...s(), party: [franc] }, 'groupe', [franc])?.id).toBe(id);
  });

  it('ne succède jamais à son patron mort : l’autre Homme de main, moins capable, le remplace', () => {
    const { o, s } = partieA(10_000);
    const id = engager(o);
    s().recruterLeHeros(engage('homme'), s().compagnieDuGroupe);
    for (const h of [id, 'homme']) s().affecterAuPatron(h, EMPLOYEUR);
    placeDuHeros(s(), id)!.heros.skills = [{ id: 'commandement', characteristic: 'sociabilite', advances: 90 }];
    auSiege(o, 'fenetreFermer', ['ecranDuLieu']);
    const mort = [{ op: 'gainResource', resource: 'fate', amount: -10 }, { op: 'kill' }] as const;
    o.partie.jouerLeFlowDeScene({ flow: { kind: 'effet', effet: { type: 'ops', on: 'heros', heroId: EMPLOYEUR, ops: mort } } as never });
    expect(placeDuHeros(s(), EMPLOYEUR)!.heros.dead).toBe(true);
    expect([id, 'homme'].map((h) => placeDuHeros(s(), h)!.heros.patron)).toEqual(['homme', undefined]);
  });
});

describe('un personnage nommé', () => {
  it('mort, il ne se renvoie ni ne se remplace : il reste placé, et ne revient jamais', () => {
    const { o, s } = partieA(20_000);
    const id = engager(o, 'celebres');
    placeDuHeros(s(), id)!.heros.dead = true;
    auSiege(o, 'renvoyerLeHeros', [id]);
    expect([refusDuJeu(o), !!placeDuHeros(s(), id)]).toMatchObject([{ motif: 'celebreMort' }, true]);
    placeDuHeros(s(), id)!.heros.dead = false;
    auSiege(o, 'renvoyerLeHeros', [id]);
    expect(placeDuHeros(s(), id), 'vivant, il part').toBeUndefined();
  });

  it('ne se présente plus tant qu’un exemplaire est placé, vivant ou mort, et la sauvegarde le garde', () => {
    const { o, lancement, s } = partieA(20_000);
    const id = engager(o, 'celebres');
    placeDuHeros(s(), id)!.heros.dead = true;
    const lue = lireSave(JSON.stringify(snapshotSave(s(), '2026-12-23T00:00:00.000Z')), null);
    if (typeof lue === 'string') throw new Error(`save refusée : ${lue}`);
    const r = rouvrirLaSauvegarde(lue, lancement, () => {});
    ouvertes.push(r);
    auSiege(r, 'fenetreFermer', ['ecranDuLieu']);
    jouerLesOps(r, { op: 'deplacerCompagnie', vers: { lieu: { id: D } } } as GameOp);
    auSiege(r, 'ouvrirLeLieu');
    offrir(r, 'celebres');
    expect(refusDuJeu(r)).toEqual({ motif: 'recruesDejaEngagees' });
    expect(herosPlaces(r.partie.etat()).filter((h) => h.creatureId === CELEBRE)).toHaveLength(1);
  });

  it.each([[true, { motif: 'recruesDejaEngagees' }], [false, undefined]])('sa compagnie quitte la partie, lui mort : %s ; il ne revient que vivant', (mort, refus) => {
    const { o, s } = partieA(20_000);
    const id = poserSous(o, 'Partants', ['p1'], E, LIGUE, undefined);
    const partant = effectifDeLaCompagnie(s(), id)[0]!;
    Object.assign(partant, { creatureId: CELEBRE, dead: mort });
    const { get, set } = garanti(jeuBranche(), 'jeu', 'partie branchée');
    retirerLaCompagnie(get, set, id, 'quittee');
    offrir(o, 'celebres');
    expect(refusDuJeu(o) ?? undefined).toEqual(refus);
  });
});
