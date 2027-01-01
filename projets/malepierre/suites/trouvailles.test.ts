/** CE QUE LA CITÉ DONNE À CHAQUE FACTION (MyEdO/game#5215) : le vieux cimetière et les galeries de la fouille, les recrues aguerries des Quais et des
 *  Jardins, les morts de Saint-Voller, les montures, le pèlerinage à la Fosse. */
import { noyauDe } from '../../../src/noyau/banc.testkit';
import { afterEach, describe, expect, it } from 'vitest';
import type { GameOp } from '../../../src/data/schemas/grammaire/mecanique/typesDesOps';
import { idDuMetier } from '../../../src/data/schemas/catalogue/libelles';
import { activityById } from '../../../src/engine/activities';
import { distanceDInfiltration } from '../../../src/engine/combatFeatures/dispatch';
import { fromBrass, priceToMoney } from '../../../src/engine/money';
import { heroCombatMount } from '../../../src/engine/mountTravel';
import { idsDeTest } from '../../../src/engine/idsDeTest.testkit';
import { bourseBrass, withBourseMoney } from '../../../src/engine/bourse';
import { groupesDe } from '../../../src/engine/groups';
import { effectivePsychTraits } from '../../../src/engine/psychology';
import { sousLaCadence } from '../../../src/hote/cadence.testkit';
import { composerLeJeu } from '../../../src/hote/catalogue';
import { auSiege } from '../../../src/hote/geste.testkit';
import type { PartieDeLHote } from '../../../src/hote/jouerLeJeu';
import { choisirSansJoueur, jouerLesGestesAttendus } from '../../../src/hote/rencontre';
import {
  auCoffre,
  candidatsOfferts,
  compagnieParId,
  contratDeLEngage,
  entreeDe,
  flowFromEffects,
  lieuEnVue,
  membresDeLaCompagnieDuGroupe,
  placeDuHeros,
  toBrass,
  type Combatant,
  type Jeu,
  type SaveGame,
} from '../../../src/noyau';
import { memoParValeur } from '../../../src/lib/memoParIdentite';
import { changer } from '../../../src/noyau/bandesDeJoueurs.testkit';
import { ouvrirLaMutationDEntreeDeNiveau } from '../../../src/noyau/corruptionFlow';
import { prendreUneMonture } from '../../../src/noyau/delegationDuPlan';
import { betesDuRayon } from '../../../src/noyau/dressageAuMarche';
import { refusDeLActivite } from '../../../src/noyau/verdictsDInterlude/apprentissage';
import { COMPOSITION, type Bande } from '../livre';
import { leverLaBande } from '../partie';
import { ouvrirLaCampagne, ouvrirLInterlude, recharger, sauver } from './bandes.testkit';

const JEU = composerLeJeu(COMPOSITION), ECLAT = 'malepierre-brute', PELERINAGE = 'pelerinage-a-la-fosse', FIL = 'fil-des-galeries';
let ouverte: PartieDeLHote | undefined;
const clore = () => { ouverte?.partie.fermer(); ouverte = undefined; };
afterEach(clore);
const etat = (o: PartieDeLHote): Jeu => o.partie.etat();
const jouerLesOps = (o: PartieDeLHote, ops: GameOp[], on: 'groupe' | 'heros' = 'heros') =>
  expect(o.partie.jouerLeFlowDeScene({ flow: flowFromEffects([{ type: 'ops', on, ops }]) }).issue).toBe('appliquee');
const auRepos = (o: PartieDeLHote) => jouerLesGestesAttendus(o, [], { choisir: choisirSansJoueur }, () => null);
function jouerLActivite(o: PartieDeLHote, id: string): void {
  expect(o.partie.jouerLeFlowDeScene({ flow: activityById(id, JEU)!.flow! }).issue).toBe('appliquee');
  auRepos(o);
}
const bourseDeLaBande = (o: PartieDeLHote) => membresDeLaCompagnieDuGroupe(etat(o)).reduce((n, h) => n + bourseBrass(h), 0);

/** La campagne de la bande `faction`, son chef levé, à cent couronnes, ouverte une fois. */
const fondee = memoParValeur((faction: Bande): SaveGame => {
  const o = ouvrirLaCampagne(1, [faction]);
  leverLaBande(o, 1);
  auRepos(o);
  Object.assign(chef(o), withBourseMoney(chef(o), fromBrass(240 * 100), idsDeTest, JEU));
  const save = sauver(o, '2026-01-01T00:00:00.000Z');
  o.partie.fermer();
  return save;
});
const campagne = (faction: Bande): PartieDeLHote => (ouverte = recharger(structuredClone(fondee(faction))));
const chef = (o: PartieDeLHote): Combatant => etat(o).party[0]!;
const hait = (h: Combatant, autre: Combatant) => effectivePsychTraits(h, JEU).some((p) => p.type === 'haine' && p.cible !== undefined && groupesDe(autre, JEU).includes(p.cible));
/** La bande au quartier `lieu`, qu'elle tient ou non, son écran ouvert. */
function auQuartier(faction: Bande, lieu: string, tenu = true): PartieDeLHote {
  const o = campagne(faction), ici = { lieu: { id: lieu } };
  jouerLesOps(o, [{ op: 'deplacerCompagnie', vers: ici }, { op: 'changerDeTenant', lieu: ici, tenant: tenu ? { faction: { id: faction } } : null }] as GameOp[], 'groupe');
  auSiege(o, 'ouvrirLeLieu');
  return o;
}

describe('la fouille du vieux cimetière et des galeries', () => {
  sousLaCadence('auto');

  it('qui pille les tombes se fait haïr des Sœurs et des Répurgateurs, deux semaines, et d’elles seules', () => {
    const o = campagne('clan-eshin'), or = bourseBrass(chef(o));
    jouerLActivite(o, 'piller-les-tombes');
    expect(groupesDe(chef(o), JEU)).toContain('pilleurs-de-tombes');
    expect(bourseBrass(chef(o)) - or).toBeGreaterThanOrEqual(120);
    for (const [faction, dit] of [['soeurs-de-sigmar', true], ['repurgateurs', true], ['bande-de-mordheim', false]] as const) {
      expect([faction, hait(fondee(faction).data.party[0]!, chef(o))]).toEqual([faction, dit]);
    }
  }, 60_000);

  it('l’escalier rend trois fils, cinq à qui s’oriente, et qui en suit un s’infiltre à la bataille de la semaine', () => {
    const o = campagne('bande-de-mordheim');
    jouerLActivite(o, 'descendre-aux-galeries');
    const fils = () => chef(o).items!.filter((i) => i.trappingId === FIL).reduce((n, i) => n + (i.qty ?? 1), 0);
    const rendus = fils();
    expect([[3, 5].includes(rendus), distanceDInfiltration(chef(o), JEU)], `${rendus} fils, selon son Test d’Orientation`).toEqual([true, undefined]);
    auSiege(o, 'utiliserLObjet', [chef(o).items!.find((i) => i.trappingId === FIL)!.uid]);
    auRepos(o);
    expect([fils(), distanceDInfiltration(chef(o), JEU)]).toEqual([rendus - 1, 20]);
  });
});

describe('les recrues des quartiers', () => {
  sousLaCadence('auto');

  it.each<[Bande, string, string]>([['bande-de-mordheim', 'quais', 'homme-d-armes'], ['soeurs-de-sigmar', 'quais', 'nonne-de-sigmar'], ['clan-eshin', 'jardins', 'skaven'], ['peaux-vertes', 'jardins', 'guerrier-orc']])(
    '« %s » engage aux %s des siens, au rang 2', (faction, lieu, plan) => {
      const o = auQuartier(faction, lieu);
      auSiege(o, 'prendreLOffre', ['aguerris', 'recruter']);
      const offerts = candidatsOfferts(etat(o)).map(({ id }) => placeDuHeros(etat(o), id)!.heros);
      expect(offerts.map((h) => idDuMetier(h, JEU))).toContain(plan);
      expect(new Set(offerts.map((h) => h.careerLevel))).toEqual(new Set([2]));
      for (const h of offerts) expect(toBrass(contratDeLEngage(h, JEU).avance)).toBeGreaterThan(0);
    }, 60_000);

  it('les morts de Saint-Voller se lèvent pour une couronne, et pour les leurs seuls', () => {
    const o = auQuartier('morts-vivants', 'cimetiere'), or = bourseDeLaBande(o), avant = membresDeLaCompagnieDuGroupe(etat(o)).length;
    auSiege(o, 'prendreLOffre', ['fosses', 'relever']);
    auRepos(o);
    const membres = membresDeLaCompagnieDuGroupe(etat(o));
    expect(membres).toHaveLength(avant + 1);
    expect(membres[avant].creatureId).toBe('zombie');
    expect(or - bourseDeLaBande(o)).toBe(240);
  }, 60_000);
});

describe('les montures', () => {
  sousLaCadence('auto');
  /** Les bêtes au rayon de la fenêtre du marchand, et le geste `verbe` qu'elle joue. */
  const betes = (o: PartieDeLHote) => betesDuRayon(etat(o).merchant!, JEU);
  const auMarchand = (o: PartieDeLHote, ...args: unknown[]) => auSiege(o, 'fenetreChoisir', ['marchand', ...args]);

  it.each<[Bande, string, string[]]>([['soeurs-de-sigmar', 'porte-est', ['cheval-de-guerre-leger', 'cheval-de-monte']], ['morts-vivants', 'cimetiere', ['cauchemar']],
    ['peaux-vertes', 'jardins', ['sanglier-de-guerre']], ['culte-des-possedes', 'amphitheatre', ['destrier-du-chaos']]])(
    '« %s », maîtres de « %s », y achètent leur monture, qui porte son acheteur à la bataille', (faction, lieu, vendues) => {
      const o = auQuartier(faction, lieu);
      auSiege(o, 'prendreLOffre', ['montures', 'entrer']);
      jouerLesGestesAttendus(o, [], { choisir: choisirSansJoueur }, (s) => (s.merchant ? true : null));
      expect([...betes(o)].sort()).toEqual(vendues);
      const [bete] = vendues, or = bourseDeLaBande(o), avant = new Set(etat(o).possessions.map((p) => p.uid));
      auMarchand(o, 'destinataire', chef(o).id);
      auMarchand(o, 'ajouterAuPanier', bete);
      auMarchand(o, 'payer', true);
      jouerLesGestesAttendus(o, [], { choisir: choisirSansJoueur }, () => null);
      expect(or - bourseDeLaBande(o)).toBe(toBrass(priceToMoney(entreeDe('creatures', bete, JEU)!.purchase!.price)));
      expect(heroCombatMount(chef(o), etat(o).possessions.filter((p) => !avant.has(p.uid)), JEU)).toMatchObject({ nature: 'bete', ref: { id: bete } });
    }, 60_000);

  it('un chef que l’ordinateur mène y prend de sa bourse la bête la plus chère qui le porte, une seule', () => {
    const o = auQuartier('soeurs-de-sigmar', 'porte-est'), or = bourseDeLaBande(o);
    changer(o.partie, { possessions: [] });
    const prendre = () => { prendreUneMonture(etat(o), () => noyauDe(o.partie), chef(o).id); auRepos(o); return heroCombatMount(chef(o), etat(o).possessions, JEU)?.ref; };
    expect([prendre(), or - bourseDeLaBande(o)]).toEqual([{ id: 'cheval-de-guerre-leger' }, toBrass(priceToMoney(entreeDe('creatures', 'cheval-de-guerre-leger', JEU)!.purchase!.price))]);
    const reste = bourseDeLaBande(o);
    expect([prendre(), bourseDeLaBande(o)]).toEqual([{ id: 'cheval-de-guerre-leger' }, reste]);
  }, 60_000);

  it.each<[Bande, string]>([['morts-vivants', 'porte-est'], ['bande-de-mordheim', 'cimetiere'], ['clan-eshin', 'jardins']])('« %s » n’a pas de monture à « %s »', (faction, lieu) => {
    const [offre] = lieuEnVue(etat(auQuartier(faction, lieu)))!.services.find((s) => s.id === 'montures')!.gestes;
    expect(offre!.refus).not.toBeNull();
  }, 60_000);
});

describe('le pèlerinage à la Fosse', () => {
  sousLaCadence('auto');
  /** La campagne du Culte, son chef Magister, sans Destin. */
  function campagneDuMagister(): PartieDeLHote {
    const o = campagne('culte-des-possedes');
    Object.assign(chef(o), { career: 'sorcier-du-chaos', careerLevel: 2, fate: 0 });
    return o;
  }
  /** Le refus que le pèlerinage oppose au chef de `o` à l'interlude, pour chacun des nombres `eclats` d'éclats à sa réserve. */
  const lePelerin = (o: PartieDeLHote, ...eclats: number[]) => {
    expect(ouvrirLInterlude(o).issue).toBe('appliquee');
    auRepos(o);
    o.partie.envoyer({ type: 'fenetreValider', args: ['interlude'] });
    return eclats.map((n) => {
      changer(o.partie, (s) => ({ compagnies: s.compagnies.map((c) => (c.id === s.compagnieDuGroupe ? { ...c, coffre: { [ECLAT]: n } } : c)) }));
      return refusDeLActivite(etat(o), chef(o).id, activityById(PELERINAGE, JEU)!);
    });
  };

  it('le Magister y va, trois éclats en main ; nul autre', () => {
    expect(lePelerin(campagneDuMagister(), 3, 2)).toEqual([null, expect.anything()]);
    clore();
    expect(lePelerin(campagne('bande-de-mordheim'), 3)).toEqual([expect.anything()]);
  }, 60_000);

  it('coûte trois éclats, et chaque issue de la table s’applique', () => {
    const table = entreeDe('effectTables', 'recompenses-de-l-ombre', JEU)!;
    const pelerin = campagneDuMagister();
    /** L'issue `id`, sur le même pèlerin. */
    const issue = (id: string) => {
      jouerLesOps(pelerin, table.entries.find((e) => e.id === id)!.ops as GameOp[]);
      auRepos(pelerin);
      const h = etat(pelerin).party[0] ?? membresDeLaCompagnieDuGroupe(etat(pelerin))[0];
      return { mort: !h || !!h.dead, mutations: h?.mutations?.length ?? 0, objets: (h?.items ?? []).map((i) => i.trappingId), effets: (h?.activeEffects ?? []).map((e) => e.effectId) };
    };
    expect(issue('ombre-mutation')).toMatchObject({ mort: false, mutations: 1 });
    expect(issue('ombre-armure').objets).toContain('armure-du-chaos');
    expect(issue('ombre-arme').objets).toContain('epee-runique-du-chaos');
    expect(issue('ombre-possession').effets).toContain('possession-de-l-ombre');
    expect(issue('ombre-colere').mort).toBe(true);
    clore();
    const o = campagneDuMagister();
    o.partie.jouerLeFlowDeScene({ flow: flowFromEffects([{ type: 'changerLeCoffre', objet: { id: ECLAT }, count: 4 }]) });
    jouerLActivite(o, PELERINAGE);
    expect(auCoffre(compagnieParId(etat(o), etat(o).compagnieDuGroupe), ECLAT)).toBe(1);
  }, 120_000);
});

it('un Mutant qui monte de rang choisit sa mutation parmi celles de son plan, hors celles qu’il porte', () => {
  const o = campagne('culte-des-possedes');
  Object.assign(chef(o), { planDeCarriere: 'mutant', mutations: [] });
  const duPlan = entreeDe('plansDeCarriere', 'mutant', JEU)!.mutations!.map((m): string => m.mutation.id);
  ouvrirLaMutationDEntreeDeNiveau(() => noyauDe(o.partie), (p) => changer(o.partie, (s) => (typeof p === 'function' ? p(s) : p)), chef(o), 'mutant', 2, { chance: 100 });
  const choix = () => etat(o).pendingCascade?.participants.find((e) => e.kind === 'choixDeLaMutation');
  jouerLesGestesAttendus(o, [], { choisir: choisirSansJoueur }, () => (choix() ? true : null));
  expect(choix()?.options?.map((x) => x.key), 'hors celles qui franchiraient ses Limites').toEqual(duPlan.filter((id) => choix()!.options!.some((x) => x.key === id)));
  expect(choix()!.options!.length).toBeGreaterThan(1);
  auRepos(o);
  expect(chef(o).mutations!.map((m) => duPlan.includes(m.id))).toEqual([true]);
}, 60_000);
