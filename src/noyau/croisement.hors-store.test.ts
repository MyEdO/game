/**
 * SE CROISER SANS SE BATTRE (MyEdO/game#7875) : sous `ReglageDuTour.croisement`, les bandes hostiles d'un même lieu choisissent
 * d'attaquer, de laisser passer ou de s'allier le temps d'une bataille, le siège ou le caractère du chef de l'IA. Banc de l'expédition
 * (`bancDeLExpedition.testkit.ts`).
 */
import { describe, expect, it, onTestFinished } from 'vitest';
import { lancer, leFait, objets, poserLeBancDeLExpedition, resoudreLeTour } from '../bancDeLExpedition.testkit';
import type { CaractereDeChef } from '../data/schemas/grammaire/jauge';
import { BELLIGERANTE, FACTIONS_DES_CRANS, GUILDE, LIGUE } from '../engine/factionsDeTest.testkit';
import type { JeuOuvert, PartieAuGroupe } from '../hote/partie';
import { redigerLEntree } from '../hote/journal';
import { rencontreEnScene } from '../hote/rencontreEnScene';
import { garanti } from '../lib/garanti';
import { avecSesReprises, draineLeTour, resoudreAuSiege } from '../tourAuSiege.testkit';
import { jeuBranche } from './branchement';
import { effectifDeLaCompagnie } from './compagnies';
import { engage } from './creation/engagement.testkit';
import { initialNet } from './etat';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { t } from '../i18n';
import { croisementAuLieu, type TemperamentsAuCroisement } from './croisement';
import { choixSansSiege } from './tourDeCampagne/deroule';
import { OBJETS, RANGEES, RUINES, carteAuSite } from './sites.testkit';
import { CONQUERANTS, GARDIENS, REGLAGE, faitsDuTour, jeu, jouerLesOps, poserSous } from './tourDeCampagne.testkit';
import { preferenceDef } from './preferences';
import { ordresDuSiege, siegesEnAttente } from './tourDeCampagne/sieges';
import { rapportDeLaRencontre } from './tourDeCampagne/rencontre';
import { type ReglageDuTour } from './tourDeCampagne/etat';
import { ecrireLaVie } from './viesDesChefs';
import type { WorldMap } from './worldMap';

/** La belligérante, en guerre avec la guilde et la ligue. */
const TIERCE = { ...FACTIONS_DES_CRANS[1], relations: [GUILDE, LIGUE].map((id) => ({ faction: { id }, attitude: 'guerre' })) };
poserLeBancDeLExpedition({}, { gardes: false, changer: (documents) => ({ ...documents, 'factions.json': [...(documents['factions.json'] as readonly unknown[]), TIERCE] }) });

const TEMPERAMENTS: TemperamentsAuCroisement = {
  orgueil: { rapport: 0.5 }, ambition: { rapport: 1, lieuAPrendre: true, front: true }, interet: { rapport: 1.5, allie: true }, devoir: { guerre: true, front: true },
};
const APRES_BATAILLE = { ...REGLAGE, fouille: { vainqueur: 10 } } satisfies ReglageDuTour;
const AU_CHOIX = { ...APRES_BATAILLE, croisement: TEMPERAMENTS } satisfies ReglageDuTour;
const TENEURS = { ...CONQUERANTS, ordres: { buts: {}, portee: 10 } };
const leJeu = (reglage: ReglageDuTour = AU_CHOIX) => ({ ...jeu(reglage), profilsDeCompagnie: { teneurs: TENEURS, gardiens: GARDIENS } } as unknown as JeuOuvert);

/** Les ruines, à la rangée profanée, que tient la faction `tenant`, si elle est donnée. */
const ruinesDe = (tenant?: string): WorldMap => {
  const c = carteAuSite({ rangee: RANGEES.profanee });
  return { ...c, places: c.places.map((p) => (p.id === RUINES && tenant ? { ...p, tenant: { faction: { id: tenant as never } } } : p)) };
};
const lancee = (reglage?: ReglageDuTour, tenant?: string): PartieAuGroupe => {
  const o = lancer(ruinesDe(tenant), leJeu(reglage));
  preferenceDef('combat-cadence')!.set('manuel');
  onTestFinished(() => { preferenceDef('combat-cadence')!.set('auto'); o.partie.fermer(); });
  return o;
};
const etat = (o: PartieAuGroupe) => o.partie.etat();
/** `hommes` hommes de la faction `faction` posés aux ruines sous le profil `profil`. */
const auxRuines = (o: PartieAuGroupe, faction: string, nom: string, hommes = 1, profil: string | undefined = 'teneurs') =>
  poserSous(o, nom, Array.from({ length: hommes }, (_, i) => `${nom.toLowerCase()}${i}`), RUINES, faction, profil);
/** La bande d'un joueur aux ruines, de `hommes` hommes de la faction `faction` : celle du groupe, au siège 0, puis celle d'Anna, au siège 1. */
function duJoueur(o: PartieAuGroupe, faction: string, nom: string, hommes = 1): string {
  if (etat(o).party.length) {
    o.partie.etat().creerLaCompagnie(nom, undefined);
    const { id } = etat(o).compagnies.slice(-1)[0];
    for (let i = 0; i < hommes; i++) etat(o).recruterLeHeros(engage(`${nom.toLowerCase()}${i}`), id);
    poseeAuxRuines(o, id, faction);
    etat(o).poserLeReseau({ ...initialNet(), mode: 'hote', roomCode: 'ABC234', seatNames: { 0: 'Marc', 1: 'Anna' }, presence: { 1: 'present' } });
    expect(o.partie.envoyer({ type: 'affecterLaCompagnieAuSiege', args: [id, 1] } as never).issue).toBe('appliquee');
    return id;
  }
  for (let i = 0; i < hommes; i++) etat(o).recruterLeHeros(engage(`${nom.toLowerCase()}${i}`));
  poseeAuxRuines(o, etat(o).compagnieDuGroupe, faction);
  return etat(o).compagnieDuGroupe;
}
const poseeAuxRuines = (o: PartieAuGroupe, id: string, faction: string) =>
  jouerLesOps(o, { op: 'deplacerCompagnie', compagnie: { id }, vers: { lieu: { id: RUINES } } } as GameOp, { op: 'changerDeFaction', compagnie: { id }, faction: { id: faction } } as GameOp);
/** Le tour résolu, chaque bande d'un joueur aux ruines, jusqu'à leurs choix. */
function jusquAuxChoix(o: PartieAuGroupe): void {
  etat(o).ouvrirLeLieu();
  for (const siege of siegesEnAttente(etat(o))) for (const { compagnie } of ordresDuSiege(etat(o), siege)) o.partie.envoyer({ type: 'ordonner', args: [compagnie, { verbe: 'tenir' }], siege } as never);
  const { refus } = etat(o);
  resoudreAuSiege(o);
  expect(etat(o).refus).toBe(refus);
}
/** Le chef de la compagnie `id` a le caractère `caractere`. */
const deCaractere = (id: string, caractere: CaractereDeChef) => {
  const { get, set } = garanti(jeuBranche(), 'jeu', 'partie branchée');
  ecrireLaVie(get, set, { compagnie: id }, (vie) => ({ ...vie, caractere }));
};
const batailles = (o: PartieAuGroupe) => etat(o).tourDeCampagne!.rencontres.flatMap((r) => ('camps' in r ? [r.camps.map((c) => [...c].sort())] : []));
const tenant = (o: PartieAuGroupe) => etat(o).worldMap!.places.find((p) => p.id === RUINES)!.tenant?.faction?.id;
const or = (o: PartieAuGroupe, id: string) => effectifDeLaCompagnie(etat(o), id).flatMap(objets).filter((x) => x === OBJETS.or).length;
/** Les offres de chaque choix ouvert, par la bande qui choisit. */
const offres = (o: PartieAuGroupe) => (etat(o).pendingCascade?.participants ?? []).flatMap((e) => (e.kind === 'croisement' ? [[e.meta!.compagnies![0], e.options!.map((x) => x.key)] as const] : []));

/** Chaque bande choisit ce que `choix` dit d'elle. */
const choisir = (o: PartieAuGroupe, choix: Readonly<Record<string, string>>) =>
  draineLeTour(o, 200, undefined, (etape) => (etape.kind === 'croisement' ? choix[etape.meta!.compagnies![0]] : undefined));
/** Rend la première bataille du tour à la victoire du camp de `id`, sans jouer ce qui suit. */
function gagner(o: PartieAuGroupe, id: string): void {
  const [camps] = batailles(o);
  const premier = etat(o).tourDeCampagne!.rencontres.find((r) => 'camps' in r) as { camps: readonly (readonly string[])[] };
  expect(camps.flat(), 'prémisse : elle se bat').toContain(id);
  const rapport = rapportDeLaRencontre(etat(o), premier.camps[0].includes(id) ? 'victoire' : 'defaite');
  expect(avecSesReprises(o, o.partie.rendreLaRencontre({ ...rapport, journal: [] })).issue).toBe('appliquee');
}

describe('deux bandes hostiles au même lieu (MyEdO/game#7875)', () => {
  it('de l’IA, toutes deux laissent passer : aucune bataille, le tenant garde son lieu, les deux fouillent, et le journal le dit', () => {
    const o = lancee(AU_CHOIX, BELLIGERANTE);
    const ids = [auxRuines(o, GUILDE, 'Guilde'), auxRuines(o, LIGUE, 'Ligue')];
    for (const id of ids) deCaractere(id, 'devoir');
    const { numero } = etat(o).tourDeCampagne!;
    resoudreLeTour(o);
    expect([leFait(o, 'rencontre').length, tenant(o), ids.map((id) => or(o, id)), etat(o).sitesVisites, etat(o).tourDeCampagne!.numero]).toEqual([0, BELLIGERANTE, [1, 1], {}, numero + 1]);
    const [croise] = etat(o).journal.filter((e) => e.sorte === 'tour' && e.fait.genre === 'croisement');
    expect(redigerLEntree(croise)).toContain('À Ruines, Guilde et Ligue se croisent sans se battre, et chacune fouille de son côté.');
  }, 60_000);

  it('au siège, chaque bande choisit entre attaquer et laisser passer ; aucune n’attaque, chacune a sa fouille', () => {
    const o = lancee(AU_CHOIX, BELLIGERANTE);
    const [g, l] = [duJoueur(o, GUILDE, 'Guilde'), duJoueur(o, LIGUE, 'Ligue')];
    jusquAuxChoix(o);
    expect([offres(o), batailles(o)]).toEqual([[[g, ['attaquer', 'laisserPasser']], [l, ['attaquer', 'laisserPasser']]], []]);
    choisir(o, { [g]: 'laisserPasser', [l]: 'laisserPasser' });
    const [{ fait }] = leFait(o, 'croisement');
    expect([batailles(o), tenant(o), or(o, g), or(o, l)], 'chacune a fouillé d’office').toEqual([[], BELLIGERANTE, 1, 1]);
    expect(fait).toMatchObject({ fouilles: [{ id: g }, { id: l }] });
  }, 60_000);

  it.each<[string, string | undefined, string]>([
    ['venue fouiller comme lui', undefined, 'Vient fouiller'],
    ['dont la faction tient le lieu', LIGUE, 'Tient ce lieu'],
  ])('l’écran du groupe dit qui il a en face, %s, combien, son chef, et combien ils sont eux-mêmes ; chaque choix, ce qu’il entraîne', (_cas, tenant, presence) => {
    const o = lancee(AU_CHOIX, tenant);
    duJoueur(o, GUILDE, 'Guilde', 2);
    const l = auxRuines(o, LIGUE, 'Ligue', 3);
    expect(rencontreEnScene(etat(o)), 'hors d’elle').toBeNull();
    jusquAuxChoix(o);
    const [chef] = effectifDeLaCompagnie(etat(o), l);
    const siens = effectifDeLaCompagnie(etat(o), etat(o).compagnieDuGroupe).map((h) => h.id), membres = effectifDeLaCompagnie(etat(o), l).map((h) => h.id);
    expect(rencontreEnScene(etat(o))).toEqual({
      lieu: 'Ruines', reponse: null, combien: { icone: 'nautique/equipage', nom: '2', dit: 'Vous êtes 2.' }, siens,
      bandes: [{ id: l, nom: 'Ligue', membres, neutre: false, signes: [{ icone: 'nautique/equipage', nom: '3', dit: `3 combattants, avec ${chef.label} à leur tête` }, expect.objectContaining({ nom: presence })] }],
    });
    const [etape] = etat(o).pendingCascade!.participants;
    expect(etape.options!.every((x) => !!x.detail)).toBe(true);
  }, 60_000);

  it.each<[number, number, string]>([
    [2, 1, 'Puissance de bataille : 50 pour vous, 10 pour eux. Vous avez largement le dessus.'],
    [1, 2, 'Puissance de bataille : 10 pour vous, 50 pour eux. Ils sont bien plus forts que vous. Vous avez toutes les chances d’y mourir.'],
    [1, 1, 'Puissance de bataille : 50 pour vous, 50 pour eux. Ils sont au moins aussi forts que vous.'],
  ])(
    'à %i contre %i, « Attaquer » dit d’avance les deux Puissances de bataille et ce qu’elles valent (ADE II 08 ; MyEdO/game#8041)', (nous, eux, prevision) => {
      const o = lancee();
      duJoueur(o, GUILDE, 'Guilde', nous);
      auxRuines(o, LIGUE, 'Ligue', eux);
      jusquAuxChoix(o);
      const [etape] = etat(o).pendingCascade!.participants;
      expect(etape.options!.map(({ key, detail }) => [key, detail!.includes('Puissance')])).toEqual([['attaquer', true], ['laisserPasser', false]]);
      expect(etape.options![0].detail).toBe(`${t('opt.croisement.attaquer.detail')} ${prevision}`);
    }, 60_000);

  it('l’écran du groupe distingue la bande qui garde les lieux, celle qui y fouille, et celle qui n’en a pas après lui', () => {
    const o = lancee();
    duJoueur(o, GUILDE, 'Guilde');
    const [l, x] = [auxRuines(o, LIGUE, 'Ligue'), auxRuines(o, BELLIGERANTE, 'Tierce', 1, 'gardiens')];
    const amie = auxRuines(o, GUILDE, 'Amie');
    jusquAuxChoix(o);
    expect(Object.fromEntries(rencontreEnScene(etat(o))!.bandes.map((b) => [b.id, b.signes[1].nom]))).toEqual({ [l]: 'Vient fouiller', [x]: 'Garde les lieux', [amie]: 'Ne vous attaque pas' });
  }, 60_000);

  it('une seule qui attaque suffit à la bataille', () => {
    const o = lancee();
    const [g, l] = [duJoueur(o, GUILDE, 'Guilde'), duJoueur(o, LIGUE, 'Ligue')];
    jusquAuxChoix(o);
    choisir(o, { [g]: 'laisserPasser', [l]: 'attaquer' });
    expect([batailles(o).map((c) => c.sort()), leFait(o, 'croisement')]).toEqual([[[[g], [l]].sort()], []]);
  }, 60_000);

  it('celle qui garde son lieu ne choisit pas, et l’autre s’y bat', () => {
    const o = lancee();
    duJoueur(o, GUILDE, 'Guilde');
    auxRuines(o, LIGUE, 'Ligue', 1, 'gardiens');
    jusquAuxChoix(o);
    expect([offres(o), batailles(o).length]).toEqual([[], 1]);
  }, 60_000);

  it('sans le réglage, la rencontre se pose d’office, et rien du croisement ni de la vue n’entre au monde', () => {
    const o = lancee(APRES_BATAILLE);
    const ids = [auxRuines(o, GUILDE, 'Guilde'), auxRuines(o, LIGUE, 'Ligue')];
    for (const id of ids) deCaractere(id, 'devoir');
    resoudreLeTour(o);
    expect([batailles(o).length, leFait(o, 'croisement'), etat(o).compagnies.filter((c) => 'aVu' in c)]).toEqual([1, [], []]);
  }, 60_000);
});

describe('l’agonie des vaincus (MyEdO/game#7875)', () => {
  /** La bande de deux du groupe, vaincue par la Ligue, `tombes` des siens à terre et se vidant de leur sang ; ses morts dits avant la clôture du tour. */
  function vaincue(tombes: number): number {
    const o = lancee();
    const g = duJoueur(o, GUILDE, 'Guilde', 2);
    auxRuines(o, LIGUE, 'Ligue');
    jusquAuxChoix(o);
    choisir(o, { [g]: 'attaquer' });
    const { numero } = etat(o).tourDeCampagne!;
    const premier = etat(o).tourDeCampagne!.rencontres.find((r) => 'camps' in r) as { camps: readonly (readonly string[])[] };
    const rapport = rapportDeLaRencontre(etat(o), premier.camps[0].includes(g) ? 'defaite' : 'victoire');
    const party = rapport.party.map((h, i) => (i < tombes ? { ...h, fate: 0, wounds: { ...h.wounds, current: 0 }, conditions: [{ id: 'inconscient', value: 1 }, { id: 'hemorragique', value: 3 }] as never } : h));
    expect(avecSesReprises(o, o.partie.rendreLaRencontre({ ...rapport, journal: [], party })).issue).toBe('appliquee');
    draineLeTour(o, 400);
    const faits = etat(o).faitsDuTour.map(({ fait }) => fait), fin = faits.findIndex((f) => f.genre === 'cloture' && f.numero === numero);
    expect(fin, 'le tour est clos').toBeGreaterThan(-1);
    return faits.slice(0, fin).filter((f) => f.genre === 'mort').length;
  }

  it('sans personne debout pour les panser, elle se joue avant la clôture du tour, et ses morts s’y disent', () => {
    expect(vaincue(2)).toBe(2);
  }, 60_000);

  it('un des leurs debout, elle attend : la bande rentrée peut encore le soigner', () => {
    expect(vaincue(1)).toBe(0);
  }, 60_000);
});

describe('l’alliance le temps d’une bataille (MyEdO/game#7875)', () => {
  /** La guilde du groupe et la ligue d'Anna, la tierce de l'IA, à un contre deux, qui laisserait passer. */
  const aTrois = () => {
    const o = lancee();
    const [g, l, x] = [duJoueur(o, GUILDE, 'Guilde'), duJoueur(o, LIGUE, 'Ligue'), auxRuines(o, BELLIGERANTE, 'Tierce')];
    deCaractere(x, 'orgueil');
    jusquAuxChoix(o);
    expect(offres(o), 'chacune peut la proposer à chaque autre').toEqual([
      [g, ['attaquer', 'laisserPasser', `alliance:${l}`, `alliance:${x}`]], [l, ['attaquer', 'laisserPasser', `alliance:${g}`, `alliance:${x}`]],
    ]);
    return { o, g, l, x };
  };

  it('proposée l’une à l’autre, elles se battent du même camp et partagent la victoire ; après, chacune rechoisit', () => {
    const { o, g, l, x } = aTrois();
    choisir(o, { [g]: `alliance:${l}`, [l]: `alliance:${g}` });
    const [camps] = batailles(o);
    expect(camps).toEqual(expect.arrayContaining([[g, l].sort(), [x]]));
    gagner(o, g);
    const issue = faitsDuTour(o).find((f) => f.genre === 'issue') as { vainqueurs?: readonly { id: string }[] };
    expect(issue.vainqueurs?.map((c) => c.id).sort()).toEqual([g, l].sort());
    expect(offres(o), 'l’alliance rompue').toEqual([[g, ['attaquer', 'laisserPasser']], [l, ['attaquer', 'laisserPasser']]]);
    choisir(o, { [g]: 'laisserPasser', [l]: 'laisserPasser' });
    expect([batailles(o), leFait(o, 'croisement')]).toEqual([[], []]);
  }, 60_000);

  it('rompue, l’une attaque l’autre : une seconde bataille, entre elles deux', () => {
    const { o, g, l } = aTrois();
    choisir(o, { [g]: `alliance:${l}`, [l]: `alliance:${g}` });
    gagner(o, g);
    choisir(o, { [g]: 'attaquer', [l]: 'laisserPasser' });
    expect(batailles(o).map((c) => c.sort())).toEqual([[[g], [l]].sort()]);
  }, 60_000);

  it('proposée sans retour, elle ne lie personne', () => {
    const { o, g, l } = aTrois();
    choisir(o, { [g]: `alliance:${l}`, [l]: 'laisserPasser' });
    expect([batailles(o), leFait(o, 'croisement').length]).toEqual([[], 1]);
  }, 60_000);

  it('qui la propose lit ce que l’autre répond, et n’y choisit plus rien', () => {
    const { o, g, l } = aTrois();
    const lues: unknown[] = [];
    draineLeTour(o, 200, undefined, (etape) => {
      if (etape.kind !== 'croisement') return undefined;
      const [qui] = etape.meta!.compagnies!;
      if (etape.options!.length === 1) lues.push([qui, etape.label]);
      return etape.options!.length === 1 ? undefined : ({ [g]: `alliance:${l}`, [l]: 'attaquer' } as Record<string, string>)[qui];
    });
    expect(lues).toEqual([[g, t('step.croisement.reponse.attaque', { bande: 'Ligue' })]]);
  }, 60_000);
});

describe('la bande rentrée d’une bataille (MyEdO/game#7875)', () => {
  it('n’est plus Brisée, et garde ses autres États', () => {
    const o = lancee();
    const g = duJoueur(o, GUILDE, 'Guilde', 2);
    auxRuines(o, LIGUE, 'Ligue');
    jusquAuxChoix(o);
    choisir(o, { [g]: 'attaquer' });
    const rapport = rapportDeLaRencontre(etat(o), 'defaite');
    const party = rapport.party.map((h) => ({ ...h, conditions: [{ id: 'brise', value: 2 }, { id: 'extenue', value: 1 }] as never }));
    expect(avecSesReprises(o, o.partie.rendreLaRencontre({ ...rapport, journal: [], party })).issue).toBe('appliquee');
    const siens = effectifDeLaCompagnie(etat(o), g).map((h) => (h.conditions ?? []).map((c) => c.id));
    expect([siens.length, siens.flat().includes('brise' as never), siens.every((c) => c.includes('extenue' as never))]).toEqual([2, false, true]);
  }, 60_000);
});

describe('le tempérament du chef de l’IA (MyEdO/game#7875)', () => {
  /** La bataille s'ouvre-t-elle, une bande de la guilde de `hommes` hommes, au chef `caractere`, face à une bande au siège qui laisse passer. */
  const attaque = (caractere: CaractereDeChef, hommes: number, enFace: number, { faction = LIGUE as string, tenuPar = GUILDE as string } = {}): boolean => {
    const o = lancee(AU_CHOIX, tenuPar);
    const ia = auxRuines(o, GUILDE, 'Guilde', hommes);
    const face = duJoueur(o, faction, 'Face', enFace);
    deCaractere(ia, caractere);
    jusquAuxChoix(o);
    choisir(o, { [face]: 'laisserPasser' });
    return batailles(o).length > 0;
  };

  it.each([
    ['l’orgueil attaque plus fort que lui', 'orgueil', 2, 3, {}, true],
    ['l’orgueil recule à un contre deux', 'orgueil', 1, 2, {}, false],
    ['l’ambition attaque plus faible qu’elle', 'ambition', 2, 1, {}, true],
    ['l’ambition défend son propre lieu contre plus fort', 'ambition', 1, 3, {}, true],
    ['l’ambition attaque pour un lieu à prendre', 'ambition', 1, 1, { tenuPar: LIGUE }, true],
    ['l’intérêt attaque une proie nettement plus faible', 'interet', 2, 1, {}, true],
    ['l’intérêt laisse passer à peine plus faible', 'interet', 3, 2, {}, false],
    ['le devoir laisse passer l’hostile', 'devoir', 3, 1, {}, false],
    ['le devoir attaque l’ennemie en guerre', 'devoir', 1, 3, { faction: BELLIGERANTE }, true],
  ] as const)('%s', (_cas, caractere, hommes, enFace, ou, attendu) => {
    expect(attaque(caractere, hommes, enFace, ou)).toBe(attendu);
  }, 60_000);

  it('l’intérêt propose l’alliance contre la plus forte des trois', () => {
    const o = lancee();
    const [g, l] = [auxRuines(o, GUILDE, 'Guilde'), duJoueur(o, LIGUE, 'Ligue')];
    const x = auxRuines(o, BELLIGERANTE, 'Tierce', 3);
    for (const id of [g, x]) deCaractere(id, 'interet');
    jusquAuxChoix(o);
    choisir(o, { [l]: `alliance:${g}` });
    expect(batailles(o)[0]).toEqual(expect.arrayContaining([[g, l].sort(), [x]]));
  }, 60_000);

  it.each<[CaractereDeChef, number, 'alliance' | 'attaquer' | 'laisserPasser']>([['devoir', 3, 'alliance'], ['ambition', 3, 'alliance'], ['orgueil', 3, 'laisserPasser'], ['devoir', 1, 'attaquer']])(
    'le chef de caractère %s, contre %i gardiens du lieu : %s', (caractere, gardiens, attendu) => {
      const o = lancee();
      const [g, l] = [auxRuines(o, GUILDE, 'Guilde'), duJoueur(o, LIGUE, 'Ligue')];
      auxRuines(o, BELLIGERANTE, 'Garde', gardiens, 'gardiens');
      deCaractere(g, caractere);
      const { get, set } = garanti(jeuBranche(), 'jeu', 'partie branchée');
      const x = garanti(croisementAuLieu(etat(o), RUINES), RUINES, 'croisement');
      expect(choixSansSiege(get, set, x, x.bandes.find((c) => c.id === g)!, false)).toEqual(attendu === 'alliance' ? { allie: l } : attendu);
    }, 60_000);
});
