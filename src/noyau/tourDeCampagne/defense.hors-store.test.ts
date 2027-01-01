/**
 * RENTRER DÉFENDRE CE QU'ON TIENT (`ReglageDuTour.defense`, MyEdO/game#5215) : la bande sortie dont on envahit un lieu choisit de rentrer
 * ou de continuer. Banc de l'expédition (`bancDeLExpedition.testkit.ts`).
 */
import { describe, expect, it, onTestFinished } from 'vitest';
import { lancer, leFait, poserLeBancDeLExpedition, resoudreLeTour } from '../../bancDeLExpedition.testkit';
import type { CaractereDeChef } from '../../data/schemas/grammaire/jauge';
import type { GameOp } from '../../data/schemas/grammaire/mecanique/typesDesOps';
import { tenantDe } from '../../engine/factions';
import { GUILDE, LIGUE, factionDeTest } from '../../engine/factionsDeTest.testkit';
import { redigerLEntree } from '../../hote/journal';
import type { JeuOuvert, PartieAuGroupe } from '../../hote/partie';
import { rencontreEnScene } from '../../hote/rencontreEnScene';
import { garanti } from '../../lib/garanti';
import { draineLeTour, resoudreAuSiege } from '../../tourAuSiege.testkit';
import { jeuBranche } from '../branchement';
import { engage } from '../creation/engagement.testkit';
import type { TemperamentsAuCroisement } from '../croisement';
import { preferenceDef } from '../preferences';
import { COMPTOIR, RUINES, carteAuSite } from '../sites.testkit';
import { lieuDeTest } from '../../engine/lieuDeTest.testkit';
import { CONQUERANTS, REGLAGE, jeu, jouerLesOps, poserSous } from '../tourDeCampagne.testkit';
import { ecrireLaVie } from '../viesDesChefs';
import { type ReglageDuTour } from './etat';
import { ordresDuSiege, siegesEnAttente } from './sieges';

const EN_GUERRE = [GUILDE, LIGUE].map((id) => ({ faction: { id }, attitude: 'guerre' }));
const TIERCE = factionDeTest('tierce-de-fixture'), QUARTE = factionDeTest('quarte-de-fixture');
const SOURCE = { book: 'livre-de-base', page: 1 };
const LA_TIERCE = { type: 'factions', id: TIERCE, label: 'La tierce', source: SOURCE, relations: EN_GUERRE };
const LA_QUARTE = { type: 'factions', id: QUARTE, label: 'La quarte', source: SOURCE, relations: [...EN_GUERRE, { faction: { id: TIERCE }, attitude: 'guerre' }] };
poserLeBancDeLExpedition({}, { gardes: false, factions: [LA_TIERCE, LA_QUARTE] });
/** Un troisième lieu, que tient la tierce. */
const MOULIN = lieuDeTest('defense-moulin');
const CARTE_A_TROIS = ((carte) => ({ ...carte, places: [...carte.places, { id: MOULIN, label: 'Moulin', pos: { x: 5, y: 5 }, scene: { id: `scene-${MOULIN}` }, tenant: { faction: { id: TIERCE } } }] }))(carteAuSite());

const TEMPERAMENTS: TemperamentsAuCroisement = {
  orgueil: { rapport: 0.5 }, ambition: { rapport: 1, lieuAPrendre: true }, interet: { rapport: 1.5 }, devoir: { guerre: true, sien: true },
};
const DEFENDU = { ...REGLAGE, croisement: TEMPERAMENTS, defense: true } satisfies ReglageDuTour;
const { defense: _, ...SANS_DEFENSE } = DEFENDU;
const TENEURS = { ...CONQUERANTS, ordres: { buts: {}, portee: 10 } };

function lancee(reglage: ReglageDuTour = DEFENDU, carte = carteAuSite()): PartieAuGroupe {
  const o = lancer(carte, { ...jeu(reglage), profilsDeCompagnie: { teneurs: TENEURS } } as unknown as JeuOuvert);
  preferenceDef('combat-cadence')!.set('manuel');
  onTestFinished(() => { preferenceDef('combat-cadence')!.set('auto'); o.partie.fermer(); });
  return o;
}
const etat = (o: PartieAuGroupe) => o.partie.etat();
const bande = (o: PartieAuGroupe, faction: string, nom: string, lieu: string, hommes = 1) =>
  poserSous(o, nom, Array.from({ length: hommes }, (_, i) => `${nom.toLowerCase()}${i}`), lieu, faction, 'teneurs');
/** La bande du groupe, de la guilde qui tient le comptoir, sortie aux ruines. */
function groupeSorti(o: PartieAuGroupe): string {
  etat(o).recruterLeHeros(engage('guilde0'));
  const id = etat(o).compagnieDuGroupe;
  jouerLesOps(o, { op: 'deplacerCompagnie', compagnie: { id }, vers: { lieu: { id: RUINES } } } as GameOp, { op: 'changerDeFaction', compagnie: { id }, faction: { id: GUILDE } } as GameOp);
  return id;
}
/** Le tour résolu, la bande du groupe restée où elle est, jusqu'au premier choix. */
function jusquAuChoix(o: PartieAuGroupe): void {
  etat(o).ouvrirLeLieu();
  for (const siege of siegesEnAttente(etat(o))) for (const { compagnie } of ordresDuSiege(etat(o), siege)) o.partie.envoyer({ type: 'ordonner', args: [compagnie, { verbe: 'tenir' }], siege } as never);
  resoudreAuSiege(o);
}
const deCaractere = (id: string, caractere: CaractereDeChef) => {
  const { get, set } = garanti(jeuBranche(), 'jeu', 'partie branchée');
  ecrireLaVie(get, set, { compagnie: id }, (vie) => ({ ...vie, caractere }));
};
const choixDeDefense = (o: PartieAuGroupe) => (etat(o).pendingCascade?.participants ?? []).filter((e) => e.kind === 'defenseDuLieu');
const ouEst = (o: PartieAuGroupe, id: string) => etat(o).compagnies.find((c) => c.id === id)!.position?.lieu;
const tenant = (o: PartieAuGroupe) => tenantDe(etat(o), { lieu: COMPTOIR as never });
const batailles = (o: PartieAuGroupe) => etat(o).tourDeCampagne!.rencontres.flatMap((r) => ('camps' in r && 'lieu' in r ? [[r.lieu.lieu, r.camps.flat().sort()]] : []));
const repondre = (o: PartieAuGroupe, cle: string) => draineLeTour(o, 200, undefined, (etape) => (etape.kind === 'defenseDuLieu' ? cle : undefined));

describe('une rivale entre au lieu que tient la bande du groupe, elle sortie (MyEdO/game#5215)', () => {
  it('elle l’apprend, et choisit de rentrer ou de rester', () => {
    const o = lancee();
    const g = groupeSorti(o);
    bande(o, LIGUE, 'Ligue', COMPTOIR, 2);
    jusquAuChoix(o);
    const [etape] = choixDeDefense(o);
    expect([etape.meta!.compagnies, etape.options!.map((x) => x.key), etape.defaultChoice, etape.label]).toEqual([[g], [`defendre:${COMPTOIR}`, 'continuer'], 'continuer', 'On entre chez vous pendant votre absence. Comptoir : Ligue (2).']);
    const vue = rencontreEnScene(etat(o))!;
    expect(vue).toMatchObject({ combien: { nom: '1' }, bandes: [{ nom: 'Ligue', signes: [{}, { nom: 'Comptoir', dit: 'Elle entre à Comptoir, que vous tenez.' }] }] });
    expect(vue.lieu, 'sa bande dit déjà où').toBeUndefined();
  }, 60_000);

  it('rentrée, elle se bat aussitôt au lieu envahi, sans qu’aucune ait à choisir encore, et le journal le dit', () => {
    const o = lancee();
    const g = groupeSorti(o), l = bande(o, LIGUE, 'Ligue', COMPTOIR);
    jusquAuChoix(o);
    repondre(o, `defendre:${COMPTOIR}`);
    expect([ouEst(o, g), batailles(o), rencontreEnScene(etat(o))]).toEqual([COMPTOIR, [[COMPTOIR, [g, l].sort()]], null]);
    const [ecrit] = etat(o).journal.filter((e) => e.sorte === 'tour' && e.fait.genre === 'defense');
    expect(redigerLEntree(ecrit)).toContain('défendre Comptoir.');
  }, 60_000);

  it('restée, elle perd le lieu sans combat', () => {
    const o = lancee();
    const g = groupeSorti(o);
    bande(o, LIGUE, 'Ligue', COMPTOIR);
    jusquAuChoix(o);
    repondre(o, 'continuer');
    expect([ouEst(o, g), batailles(o), tenant(o), leFait(o, 'defense')]).toEqual([RUINES, [], { faction: { id: LIGUE } }, []]);
  }, 60_000);

  it('l’envahisseuse dont elle envahit elle-même le lieu rentre d’abord chez elle : nul choix, elles s’y battent', () => {
    const o = lancee();
    const g = groupeSorti(o), l = bande(o, LIGUE, 'Ligue', COMPTOIR);
    jouerLesOps(o, { op: 'changerDeTenant', lieu: { lieu: { id: RUINES } }, tenant: { faction: { id: LIGUE } } } as GameOp);
    deCaractere(l, 'devoir');
    jusquAuChoix(o);
    expect([choixDeDefense(o), batailles(o)]).toEqual([[], [[RUINES, [g, l].sort()]]]);
  }, 60_000);

  it('sans le réglage, elle n’a rien à choisir et le perd', () => {
    const o = lancee(SANS_DEFENSE);
    groupeSorti(o);
    bande(o, LIGUE, 'Ligue', COMPTOIR);
    jusquAuChoix(o);
    expect([choixDeDefense(o), tenant(o)]).toEqual([[], { faction: { id: LIGUE } }]);
  }, 60_000);
});

describe('la bande de l’ordinateur rentre selon le caractère de son chef (MyEdO/game#5215)', () => {
  it.each<[CaractereDeChef, number, boolean]>([['devoir', 3, true], ['ambition', 1, true], ['ambition', 3, true], ['orgueil', 1, true], ['orgueil', 3, false], ['interet', 1, false]])('%s, contre %i : %s', (caractere, hommes, rentre) => {
    const o = lancee();
    const g = bande(o, GUILDE, 'Guilde', RUINES), l = bande(o, LIGUE, 'Ligue', COMPTOIR, hommes);
    for (const id of [g, l]) deCaractere(id, caractere);
    resoudreLeTour(o);
    const defenses = leFait(o, 'defense').map(({ fait }) => fait);
    expect(defenses).toMatchObject(rentre ? [{ lieu: { id: COMPTOIR }, compagnie: { id: g } }] : []);
    expect(batailles(o)).toEqual(rentre ? [[COMPTOIR, [g, l].sort()]] : []);
  }, 60_000);

  it('deux bandes parties l’une chez l’autre : une seule rentre, elles se battent', () => {
    const o = lancee();
    const g = bande(o, GUILDE, 'Guilde', RUINES), l = bande(o, LIGUE, 'Ligue', COMPTOIR);
    jouerLesOps(o, { op: 'changerDeTenant', lieu: { lieu: { id: RUINES } }, tenant: { faction: { id: LIGUE } } } as GameOp);
    for (const id of [g, l]) deCaractere(id, 'devoir');
    resoudreLeTour(o);
    expect([leFait(o, 'defense').length, batailles(o)]).toEqual([1, [[COMPTOIR, [g, l].sort()]]]);
  }, 60_000);

  it('deux bandes parties l’une chez l’autre, chacune son lieu envahi par une troisième : chacune rentre, et se bat contre celle qui y est restée', () => {
    const o = lancee();
    const [g, l] = [bande(o, GUILDE, 'Guilde', RUINES), bande(o, LIGUE, 'Ligue', COMPTOIR)];
    const [d, c] = [bande(o, TIERCE, 'Tierce', RUINES), bande(o, QUARTE, 'Quarte', COMPTOIR)];
    jouerLesOps(o, { op: 'changerDeTenant', lieu: { lieu: { id: RUINES } }, tenant: { faction: { id: LIGUE } } } as GameOp);
    for (const id of [g, l, c, d]) deCaractere(id, 'devoir');
    resoudreLeTour(o);
    expect(batailles(o).sort()).toEqual([[COMPTOIR, [g, c].sort()], [RUINES, [l, d].sort()]].sort());
  }, 60_000);

  it('trois bandes parties en rond l’une chez l’autre, une quatrième chez la première : nul lieu envahi dont la bande soit restée ailleurs, chacune en une seule bataille', () => {
    const o = lancee(DEFENDU, CARTE_A_TROIS);
    jouerLesOps(o, { op: 'changerDeTenant', lieu: { lieu: { id: RUINES } }, tenant: { faction: { id: LIGUE } } } as GameOp);
    const tenues = [[bande(o, GUILDE, 'Guilde', RUINES), COMPTOIR], [bande(o, LIGUE, 'Ligue', MOULIN), RUINES], [bande(o, TIERCE, 'Tierce', COMPTOIR), MOULIN]];
    const quarte = bande(o, QUARTE, 'Quarte', COMPTOIR);
    for (const id of [...tenues.map(([b]) => b), quarte]) deCaractere(id, 'devoir');
    resoudreLeTour(o);
    const rentrees = leFait(o, 'defense').map(({ fait }) => (fait as { compagnie: { id: string } }).compagnie.id);
    expect(rentrees).toContain(tenues[0][0]);
    for (const [b, lieu] of tenues) expect([rentrees.includes(b), batailles(o).some(([l, camps]) => l === lieu && camps.includes(b))], b).toEqual(Array(2).fill(rentrees.includes(b)));
    expect(new Set(batailles(o).flatMap(([, camps]) => camps)).size).toBe(batailles(o).flatMap(([, camps]) => camps).length);
  }, 60_000);
});
