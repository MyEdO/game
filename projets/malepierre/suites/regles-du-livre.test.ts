import { issueAnnoncee } from '../../../src/engine/resolutionDActivite';
/** CE QUE LE LIVRE DE MALEPIERRE AJOUTE (MyEdO/game#5215) : ce que rend chaque trouvaille au plus bas et au plus haut de ses dés, ce qu'une
 *  faction n'achète pas, qui n'a jamais de rang ou commande dès son engagement, ce que mange un troll, la mutation que l'on choisit, et ce que la semaine propose. */
import { afterEach, describe, expect, it } from 'vitest';
import { fermeALaFaction, opsRetenues, propreAUneFaction } from '../../../src/engine/flowCore';
import { rationDe } from '../../../src/engine/gages';
import { bourseOf } from '../../../src/engine/bourse';
import { fromBrass, toBrass } from '../../../src/engine/money';
import { combattantDeTest } from '../../../src/engine/combattantDeTest.testkit';
import { idsDeTest } from '../../../src/engine/idsDeTest.testkit';
import { opsAuxFaces } from '../../../src/engine/opsAuxDes.testkit';
import type { Combatant } from '../../../src/engine/types';
import type { GameOp } from '../../../src/data/schemas/grammaire/mecanique/typesDesOps';
import type { Flow } from '../../../src/data/schemas/defs-scenes/effets';
import { collectionDuCatalogue } from '../../../src/data/schemas/catalogue/catalogue';
import { carriereSousLEdition } from '../../../src/data/schemas/catalogue/carrieresAleatoires';
import { garanti } from '../../../src/lib/garanti';
import type { PartieDeLHote } from '../../../src/hote/jouerLeJeu';
import { composerLeJeu } from '../../../src/hote/catalogue';
import { bilanDeLaSemaine } from '../../../src/hote/bilanDeLaSemaine';
import { entreeDe, horsDesRangs, peutCommander } from '../../../src/noyau';
import { ventesDesObjets } from '../../../src/noyau/achatsEnVue';
import { COMPOSITION, LIVRE, IDS_DES_BANDES, type Bande } from '../livre';
import { REGLAGES } from '../contenu';
import { ouvrirLaCampagne } from './bandes.testkit';

const catalogue = composerLeJeu(COMPOSITION);
const ouvertes: PartieDeLHote[] = [];
afterEach(() => { for (const o of ouvertes.splice(0)) o.partie.fermer(); });
const CTX = { idNeuf: idsDeTest, auteurId: null, catalogue } as never;
/** Les ops que joue à coup sûr le Flow `f`. */
const opsDe = (f: Flow): unknown[] => (f.kind === 'sequence' ? f.etapes.flatMap(opsDe) : f.kind === 'effet' && f.effet.type === 'ops' ? f.effet.ops : []);
/** Le membre qui a fait l'Activité `id`, tous ses dés au plus bas (`bas`) ou au plus haut. */
function rendre(id: string, bas: boolean): Combatant {
  const a = garanti(entreeDe('activities', id, catalogue), id, 'trouvaille'), c = { ...combattantDeTest(), fate: 0 };
  const ops = (a.flow ? opsDe(a.flow) : issueAnnoncee(a, catalogue).ops) as unknown as GameOp[];
  opsAuxFaces(c, ops, CTX, (d) => (bas ? d.n : d.n * d.sides) + (d.plus ?? 0));
  return c;
}
const objets = (c: Combatant, id: string) => (c.items ?? []).filter((i) => i.trappingId === id).reduce((n, i) => n + (i.qty ?? 1), 0);
const couronnes = (c: Combatant) => toBrass(bourseOf(c)) / 240;

describe('ce que rend chaque trouvaille', () => {
  it.each([
    ['forcer-la-caisse-du-preteur', 2, 12], ['monter-chez-le-marchand', 2, 0], ['ouvrir-le-coffre-cache', 5, 30], ['depouiller-la-bande-massacree', 3, 18],
  ])('« %s » : de %i à %i couronnes', (id, bas, haut) => { expect([couronnes(rendre(id, true)), couronnes(rendre(id, false))]).toEqual([bas, haut]); });

  it.each<[string, string, number, number]>([
    ['prendre-les-bijoux', 'joyau', 1, 6], ['fouiller-les-gravats', 'malepierre-brute', 1, 3], ['trouver-les-catacombes', 'plan-des-catacombes', 1, 1], ['emporter-le-manuel', 'manuel-de-l-arene', 1, 1],
    ['ouvrir-le-coffre-cache', 'malepierre-brute', 0, 3], ['ouvrir-le-coffre-cache', 'relique', 0, 1], ['depouiller-la-bande-massacree', 'dague', 1, 6], ['depouiller-la-bande-massacree', 'bouclier', 0, 3],
  ])('« %s » : %s, de %i à %i', (id, objet, bas, haut) => { expect([objets(rendre(id, true), objet), objets(rendre(id, false), objet)]).toEqual([bas, haut]); });

  it('la Fosse garde un homme une fois sur trois, et rend sinon de deux à sept éclats', () => {
    const { flow } = entreeDe('activities', 'descente-dans-la-fosse', catalogue)!;
    const [table] = [...opsRetenues((flow as { sinon: typeof flow }).sinon!, (n) => n.op === 'rollTable')] as unknown as GameOp[];
    const descendre = (face: number) => { const c = { ...combattantDeTest(), fate: 0 }; opsAuxFaces(c, [table], CTX, (d) => face + (d.plus ?? 0)); return c; };
    expect([1, 2].map((f) => !!descendre(f).dead)).toEqual([true, true]);
    expect([3, 6].map((f) => [!!descendre(f).dead, objets(descendre(f), 'malepierre-brute')])).toEqual([[false, 4], [false, 7]]);
  });
});

/** Ce qu'un homme peut faire de sa semaine, à toute faction, puis à la sienne seule. */
const DE_TOUS = [
  'avancement-de-carriere-5e', 'changement-de-carriere-5e', 'convalescence', 'cueillir-pour-la-magie-naturelle', 'cueillir-pour-la-sorcellerie', 'dernieres-nouvelles', 'dernieres-nouvelles-5e',
  'descente-dans-la-fosse', 'entrainement-au-combat', 'entrainement-au-combat-5e', 'evasion', 'faites-moi-une-faveur', 'faites-moi-une-faveur-5e', 'identify', 'passer-commande', 'passer-commande-5e',
];
const DE_CHACUNE: Readonly<Record<Bande, readonly string[]>> = {
  'bande-de-mordheim': ['escorter-un-marchand', 'soins-de-walburga'], 'clan-eshin': ['flairer-la-malepierre', 'soins-de-snikt'], 'culte-des-possedes': ['pelerinage-a-la-fosse', 'soins-de-brunhild'],
  'mercenaires-de-marienburg': ['ecrire-aux-princes-marchands', 'soins-de-cornelis'], 'morts-vivants': ['ouvrir-une-tombe', 'soins-d-elfriede'], 'peaux-vertes': ['bagarre-au-camp', 'soins-de-morvik'],
  repurgateurs: ['soins-de-volkmar', 'traquer-un-heretique'], 'soeurs-de-sigmar': ['soins-de-kunigunde', 'veiller-en-priere'],
};

it('la semaine ne propose que ce qui se fait à Mordheim, et à chaque faction une occupation qui n’est qu’à elle', () => {
  const offertes = collectionDuCatalogue('activities', catalogue).filter((a) => a.contexts.includes('interlude'));
  const aFaction = (a: (typeof offertes)[number], id: Bande) => !fermeALaFaction(a, { monde: { cat: catalogue, compagnies: [{ id: 'c', faction: id }], compagnieDuGroupe: 'c' } } as never);
  const propres = offertes.filter(propreAUneFaction);
  expect(offertes.filter((a) => !propres.includes(a)).map((a) => a.id).sort()).toEqual([...DE_TOUS, 'marche-noir'].sort());
  for (const id of IDS_DES_BANDES) expect(propres.filter((a) => aFaction(a, id)).map((a) => a.id).sort(), id).toEqual(DE_CHACUNE[id]);
  expect(IDS_DES_BANDES.filter((id) => !aFaction(garanti(entreeDe('activities', 'marche-noir', catalogue), 'marche-noir', 'activité'), id)), 'Marienburg a mieux que le marché noir').toEqual(['mercenaires-de-marienburg']);
});

it('le bilan dit ce que l’occupation d’une faction a donné, dans les mots de la semaine', () => {
  const o = ouvrirLaCampagne(1, ['soeurs-de-sigmar']);
  ouvertes.push(o);
  const soeur = combattantDeTest(), s = { ...o.partie.etat(), party: [soeur] }, cible = soeur.id;
  const veillee = { sorte: 'fait', fait: { genre: 'effet', cible, camp: 'groupe', valeur: 1 }, nom: {}, source: { entite: { kind: 'activite', id: 'veiller-en-priere' } } };
  const { meneurs, hommes } = bilanDeLaSemaine(s, { entrees: [veillee] as never, depart: 0 });
  expect([...meneurs, ...hommes].flatMap((c) => c.lignes)).toContain('Un point de Corruption en moins, et un jet de Calme raté à relancer à la prochaine bataille');
}, 60_000);

it('nul marchand ne vend à une faction ce qu’elle n’achète pas, et les autres le trouvent', () => {
  const interdits = (id: Bande) => (entreeDe('factions', id, catalogue)!.nAchetePas ?? []).map((x): string => (typeof x === 'string' ? x : (x as { id: string }).id));
  const avec = IDS_DES_BANDES.filter((id) => interdits(id).length);
  expect([...avec].sort()).toEqual(['culte-des-possedes', 'morts-vivants', 'repurgateurs', 'soeurs-de-sigmar']);
  const o = ouvrirLaCampagne(1, ['bande-de-mordheim']);
  ouvertes.push(o);
  const s = o.partie.etat(), tous = new Set(avec.flatMap(interdits));
  const vendus = (faction: Bande) => [...ventesDesObjets(s, s.compagnies.find((c) => c.faction === faction)!.id, tous)].filter(([, v]) => v.length).map(([id]) => id);
  for (const id of avec) expect(vendus(id).filter((x) => interdits(id).includes(x)), id).toEqual([]);
  const ailleurs = new Set(vendus('bande-de-mordheim'));
  expect(ailleurs.has('eau-benite') || ailleurs.has('symbole-religieux')).toBe(true);
}, 60_000);

it('un plan sans commandement n’a jamais de rang ; un plan qui commande à l’engagement en a un dès le premier niveau', () => {
  const regle = REGLAGES.tour.lieutenants!, plans = LIVRE['plans-de-carriere.json'] as unknown as { id: string; commandement?: string; carriere: { id: string } }[];
  const homme = (p: (typeof plans)[number]): Combatant => ({ ...combattantDeTest(), career: carriereSousLEdition(p.carriere.id as never, catalogue), careerLevel: 1, planDeCarriere: p.id as never });
  const de = (c?: string) => plans.filter((p) => p.commandement === c);
  expect(de('jamais').length * de('engagement').length).toBeGreaterThan(0);
  for (const p of de('jamais')) expect([horsDesRangs(homme(p), catalogue), peutCommander({ ...homme(p), careerLevel: 4 }, regle, catalogue)], p.id).toEqual([true, false]);
  for (const p of de('engagement')) expect(peutCommander(homme(p), regle, catalogue), p.id).toBe(true);
  for (const p of de().slice(0, 5)) expect(peutCommander(homme(p), regle, catalogue), p.id).toBe(false);
});

it('un troll mange pour trois couronnes par semaine ; un rat géant, rien de plus que les siens', () => {
  expect([rationDe({ creatureId: 'troll' as never }, catalogue), rationDe({ creatureId: 'rat-geant' as never }, catalogue)]).toEqual([fromBrass(720), undefined]);
});

it('la mutation au choix se demande au joueur ; sans lui, la première de la liste', () => {
  const op = { op: 'rollMutation', parmi: ['griffes', 'sang-acide'], duration: 'permanent' } as unknown as GameOp;
  const c = combattantDeTest(), demandees: unknown[] = [];
  opsAuxFaces(c, [op], { idNeuf: idsDeTest, auteurId: null, catalogue, onMutationAuChoix: (_: unknown, parmi: unknown) => demandees.push(parmi) } as never, () => 1);
  expect([demandees, c.mutations ?? []]).toEqual([[['griffes', 'sang-acide']], []]);
  opsAuxFaces(c, [op], CTX, () => 1);
  expect(c.mutations!.map((m) => m.id)).toEqual(['griffes']);
});

it('le Sorcier de Tzeentch apprend les sorts de son dieu, et nul autre Domaine du Chaos', () => {
  const sorts = Object.values(entreeDe('plansDeCarriere', 'sorcier-du-chaos-tzeentch', catalogue)!.spells ?? {}).flat().map((x) => entreeDe('spells', (x as { id: string }).id, catalogue)!);
  expect(sorts.every((s) => s.effects !== undefined || s.missile !== undefined), 'tous joués').toBe(true);
  expect(sorts.filter((s) => /tzeentch|changement/.test(s.id)).length).toBeGreaterThanOrEqual(8);
  expect(sorts.filter((s) => /nurgle|slaanesh/.test(s.id))).toEqual([]);
});
