/** Les francs-tireurs de Mordheim (MyEdO/game#5215) : leurs fiches et leurs primes, ce que chaque faction en engage, la
 *  recherche d'un personnage célèbre dans un camp (Test de Ragot, LDB 23 l.116 ; CRB 027 l.42), et l'IA qui les paie. */
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import {
  candidatsOfferts, catalogueDu, entreeDe, exporterLaSauvegarde, fenetreDuJeu, flowFromEffects, humanizeRefus, lieuEnVue, lireSave, MINUTES_PER_DAY, paquetDuJeu, placeDuHeros, toBrass, type SaveGame,
} from '../../../src/noyau';
import { minutesParSemaine } from '../../../src/engine/clock';
import type { Condition } from '../../../src/data/schemas/grammaire/mecanique/conditions';
import type { GameOp } from '../../../src/data/schemas/grammaire/mecanique/typesDesOps';
import { bourseOf, withBourseMoney } from '../../../src/engine/bourse';
import { fromBrass } from '../../../src/engine/money';
import { idsDeTest } from '../../../src/engine/idsDeTest.testkit';
import type { Combatant } from '../../../src/engine/types';
import { contratDe, francTireur } from '../../../src/engine/gages';
import { actorStatus } from '../../../src/engine/social';
import { refusDeLaRecrue } from '../../../src/noyau/profilsDeCompagnie';
import { battleRng } from '../../../src/noyau/battleRng';
import { compagnieParId, effectifDeLaCompagnie } from '../../../src/noyau/compagnies';
import { composerLeJeu } from '../../../src/hote/catalogue';
import { sousLaCadence } from '../../../src/hote/cadence.testkit';
import { auSiege } from '../../../src/hote/geste.testkit';
import type { PartieDeLHote } from '../../../src/hote/jouerLeJeu';
import { choisirSansJoueur, jouerLesGestesAttendus } from '../../../src/hote/rencontre';
import { malepierre, PROFILS } from '../contenu';
import { IDS_DES_BANDES, type Bande } from '../livre';
import { JEU, leverLaBande } from '../partie';
import { ouvrirLaCampagne, ouvrirLaSession, recharger, sauver } from './bandes.testkit';
import { draineLeTour, resoudreAuSiege } from '../../../src/tourAuSiege.testkit';

const CATALOGUE = composerLeJeu(JEU.composition);
/** Chaque franc-tireur, sa prime en semaines de ses gages, une semaine de ses gages en couronnes, et les bandes qui l'engagent. */
const FRANCS = {
  'gladiateur-a-louer': [1, 3, ['bande-de-mordheim', 'mercenaires-de-marienburg', 'soeurs-de-sigmar', 'repurgateurs', 'culte-des-possedes', 'peaux-vertes']],
  'ogre-a-louer': [2, 6, ['bande-de-mordheim', 'mercenaires-de-marienburg', 'soeurs-de-sigmar', 'repurgateurs', 'culte-des-possedes', 'morts-vivants', 'peaux-vertes']],
  'halfling-a-louer': [2, 1, ['bande-de-mordheim', 'mercenaires-de-marienburg', 'soeurs-de-sigmar', 'repurgateurs']],
  'mage-a-louer': [1, 3, ['bande-de-mordheim', 'mercenaires-de-marienburg', 'culte-des-possedes', 'clan-eshin', 'morts-vivants', 'peaux-vertes']],
  'chevalier-solitaire': [1, 4, ['bande-de-mordheim', 'mercenaires-de-marienburg', 'repurgateurs']],
  'eclaireur-elfe': [1, 4, ['bande-de-mordheim', 'mercenaires-de-marienburg', 'repurgateurs']],
  'tueur-de-trolls-a-louer': [1, 2, ['bande-de-mordheim', 'mercenaires-de-marienburg', 'repurgateurs']],
  aenur: [9, 3, ['bande-de-mordheim', 'mercenaires-de-marienburg', 'soeurs-de-sigmar', 'repurgateurs']],
  'johann-le-surin': [1, 6, ['bande-de-mordheim', 'mercenaires-de-marienburg', 'soeurs-de-sigmar', 'repurgateurs']],
  'bertha-bestraufrung': [undefined, 0, ['soeurs-de-sigmar']],
  veskit: [1, 7, ['clan-eshin']],
  'geolier-a-louer': [1, 3, ['repurgateurs']],
  'tireur-au-jezail': [4, 4, ['clan-eshin']],
  luthor: [1, 4, ['bande-de-mordheim', 'mercenaires-de-marienburg', 'repurgateurs']],
  'vieux-prospecteur': [1, 2, ['bande-de-mordheim', 'mercenaires-de-marienburg', 'soeurs-de-sigmar', 'repurgateurs', 'culte-des-possedes', 'clan-eshin', 'morts-vivants']],
  'pilleur-de-tombes-a-louer': [1, 3, ['morts-vivants']],
  'garde-noir-a-louer': [1, 4, ['bande-de-mordheim', 'mercenaires-de-marienburg', 'soeurs-de-sigmar', 'repurgateurs']],
  'barde-a-louer': [1, 2, ['bande-de-mordheim', 'mercenaires-de-marienburg', 'soeurs-de-sigmar', 'repurgateurs']],
  'tireur-d-elite-tileen': [1, 3, ['bande-de-mordheim', 'mercenaires-de-marienburg', 'soeurs-de-sigmar', 'repurgateurs', 'culte-des-possedes']],
  'voleur-a-louer': [1, 3, ['bande-de-mordheim', 'mercenaires-de-marienburg', 'soeurs-de-sigmar', 'repurgateurs', 'culte-des-possedes', 'clan-eshin']],
  'pyromane-a-louer': [1, 3, ['bande-de-mordheim', 'mercenaires-de-marienburg']],
  marquand: [9, 3, ['bande-de-mordheim', 'mercenaires-de-marienburg', 'culte-des-possedes', 'clan-eshin', 'morts-vivants', 'peaux-vertes']],
  ulli: [9, 3, ['bande-de-mordheim', 'mercenaires-de-marienburg', 'culte-des-possedes', 'clan-eshin', 'morts-vivants', 'peaux-vertes']],
  nicodemus: [1, 6, ['bande-de-mordheim', 'mercenaires-de-marienburg', 'soeurs-de-sigmar', 'peaux-vertes']],
  'comtesse-marianna': [9, 3, ['bande-de-mordheim', 'mercenaires-de-marienburg', 'culte-des-possedes', 'clan-eshin', 'peaux-vertes']],
} as const;

const SEMAINE = minutesParSemaine(CATALOGUE);
const ouvertes: PartieDeLHote[] = [];
let base: SaveGame;
beforeAll(() => {
  const o = ouvrirLaCampagne(1, ['bande-de-mordheim']);
  leverLaBande(o, 1);
  jouerLesGestesAttendus(o, [], {}, () => null);
  base = sauver(o, '2026-01-01T00:00:00.000Z');
  o.partie.fermer();
}, 60_000);
afterEach(() => {
  for (const o of ouvertes.splice(0)) o.partie.fermer();
});
const jouerLesOps = (o: PartieDeLHote, ops: GameOp[]) =>
  expect(o.partie.jouerLeFlowDeScene({ flow: flowFromEffects([{ type: 'ops', on: 'groupe', ops }]) }).issue).toBe('appliquee');
/** La campagne posée au lieu `lieu`, le premier de sa bande riche, trente jours de vivres, à son écran ; `tirages` dés jetés avant. */
function auLieu(lieu: string, tirages = 0): PartieDeLHote {
  const lue = lireSave(exporterLaSauvegarde(structuredClone(base)), null, CATALOGUE);
  if (typeof lue === 'string') throw new Error(`sauvegarde refusée : ${lue}`);
  const o = recharger(lue);
  ouvertes.push(o);
  jouerLesOps(o, [{ op: 'deplacerCompagnie', vers: { lieu: { id: lieu } } }, { op: 'giveTrapping', objet: { id: 'ration' }, count: 30 }] as GameOp[]);
  enrichir(o.partie.etat().party[0]!, 400);
  for (let i = 0; i < tirages; i++) battleRng().int(1, 100);
  auSiege(o, 'ouvrirLeLieu');
  return o;
}
/** Écrit `couronnes` à la bourse de `h`. */
const enrichir = (h: Combatant, couronnes: number) => Object.assign(h, withBourseMoney(h, fromBrass(240 * couronnes), idsDeTest, CATALOGUE));
/** Passe `minutes` minutes, l'entretien de chaque nuit joué. */
const avancer = (o: PartieDeLHote, minutes: number) => {
  o.partie.etat().avancerLeTemps(minutes);
  draineLeTour(o);
  jouerLesGestesAttendus(o, [], { choisir: choisirSansJoueur }, () => null);
};
const refusDeLaRecherche = (o: PartieDeLHote) => Object.fromEntries(lieuEnVue(o.partie.etat())!.services.find((s) => s.id === 'recherche')!.gestes.map((g) => [g.geste.args[1], g.refus && humanizeRefus(g.refus, catalogueDu(o.partie.etat()))]));
/** Cherche `qui` au lieu où se tient la bande ; vrai s'il se présente. */
function chercher(o: PartieDeLHote, qui: string): boolean {
  auSiege(o, 'prendreLOffre', ['recherche', `chercher-${qui}`]);
  jouerLesGestesAttendus(o, [], { choisir: choisirSansJoueur }, (s) => (fenetreDuJeu(s) ? null : true));
  return candidatsOfferts(o.partie.etat()).some((c) => placeDuHeros(o.partie.etat(), c.id)!.heros.creatureId === qui);
}

describe('les fiches des francs-tireurs', () => {
  it.each(Object.entries(FRANCS))('« %s » : sa prime, et les seules bandes qu’il sert', (ref, [semaines, gages, servies]) => {
    const engage = (f: Bande) => refusDeLaRecrue(recrue, CATALOGUE, f as never) === null;
    const franc = francTireur({ creatureId: ref }, CATALOGUE)!;
    expect([franc.semaines, toBrass(franc.weekly!)]).toEqual([semaines, 240 * gages]);
    const recrue = { fiche: { ref } } as Parameters<typeof refusDeLaRecrue>[0];
    expect(IDS_DES_BANDES.filter(engage)).toEqual(IDS_DES_BANDES.filter((f) => (servies as readonly string[]).includes(f)));
  });

  it('chacun se bâtit, sans monture, sa carrière et ses sorts en main, sa semaine et sa prime à payer', () => {
    // Bertha, Veskit, le geôlier, le tireur au jezaïl et le pilleur de tombes refusent la bande.
    const engages = (refs: readonly string[]) => {
      const o = auLieu('bourg');
      for (const ref of refs) o.partie.envoyer({ type: 'recruterLeHeros', args: [Object.values(PROFILS).flatMap((p) => p.recrues).find((r) => 'fiche' in r && r.fiche.ref === ref)] } as never);
      const s = o.partie.etat();
      const francs = effectifDeLaCompagnie(s, s.compagnieDuGroupe).filter((h) => h.creatureId && h.creatureId in FRANCS);
      expect(s.possessions.filter((p) => p.nature === 'bete' && francs.some((h) => h.id === p.ownerId))).toEqual([]);
      return francs;
    };
    const refs = Object.keys(FRANCS), venus = [...engages(refs.slice(0, 12)), ...engages(refs.slice(12))];
    expect(venus.map((h) => [h.creatureId, h.career])).toEqual([
      ['gladiateur-a-louer', 'gladiateur'], ['ogre-a-louer', 'mangeur-d-hommes'], ['halfling-a-louer', 'chasseur'], ['mage-a-louer', 'sorcier-dissident'], ['chevalier-solitaire', 'chevalier'],
      ['eclaireur-elfe', 'eclaireur'], ['tueur-de-trolls-a-louer', 'tueur'], ['aenur', 'duelliste'], ['johann-le-surin', 'ranconneur'], ['luthor', 'duelliste'],
      ['vieux-prospecteur', 'mineur'], ['garde-noir-a-louer', 'garde'], ['barde-a-louer', 'artiste'], ['tireur-d-elite-tileen', 'archer'], ['voleur-a-louer', 'voleur'], ['pyromane-a-louer', 'ingenieur'],
      ['marquand', 'spadassin'], ['ulli', 'soldat'], ['nicodemus', 'sorcier-dissident'], ['comtesse-marianna', 'spadassin'],
    ]);
    expect(venus.find((h) => h.creatureId === 'mage-a-louer')!.spells).toEqual(['choc', 'flechette']);
    // Livre des règles de Mordheim, Hired Swords et Dramatis Personae, « Weapons/Armour ».
    const EN_MAIN: Partial<Record<keyof typeof FRANCS, readonly string[]>> = {
      'gladiateur-a-louer': ['fleau', 'gantelet-a-pointes'], 'ogre-a-louer': ['massue-ogre', 'massue-ogre'], 'halfling-a-louer': ['arme-simple'], 'mage-a-louer': ['baton-de-combat'],
      'eclaireur-elfe': ['arme-simple'], 'tueur-de-trolls-a-louer': ['hache-naine', 'hache-naine'], aenur: ['zweihander'],
    };
    const SUR_LUI: Partial<Record<keyof typeof FRANCS, readonly string[]>> = {
      'gladiateur-a-louer': ['heaume'], 'ogre-a-louer': ['veste-de-cuir'], 'halfling-a-louer': ['arc', 'dague', 'casserole-en-casque'], 'eclaireur-elfe': ['arc-elfique', 'cape-elfique'],
      'chevalier-solitaire': ['lance-de-cavalerie', 'arme-simple', 'bouclier'], aenur: ['plastron-en-ithilmar', 'cape-elfique'],
      // Son premier rang de Duelliste tire une arme de plus, qui peut passer en main.
      luthor: ['epee', 'dague'],
      'vieux-prospecteur': ['tromblon', 'pioche-a-deux-mains'], 'garde-noir-a-louer': ['hallebarde', 'arbalete', 'plastron'], 'barde-a-louer': ['epee', 'instrument'], 'tireur-d-elite-tileen': ['epee', 'arbalete'],
      'voleur-a-louer': ['dague'], 'pyromane-a-louer': ['bombe-incendiaire'], marquand: ['epee', 'couteau-de-lancer'], ulli: ['marteau-de-guerre'], nicodemus: ['baton-de-combat'], 'comtesse-marianna': ['rapiere', 'arbalete-de-poing', 'noctu'],
    };
    const portes = (qui: string) => venus.find((h) => h.creatureId === qui)!;
    for (const [qui, armes] of Object.entries(EN_MAIN)) expect(portes(qui).weapons.map((w) => w.trappingId), qui).toEqual(expect.arrayContaining([...armes]));
    for (const [qui, objets] of Object.entries(SUR_LUI)) expect(portes(qui).items!.map((i) => i.trappingId), qui).toEqual(expect.arrayContaining([...objets]));
    expect(portes('mage-a-louer').items!.map((i) => i.trappingId), 'il n’est d’aucun collège').not.toContain('licence-magique');
    for (const h of venus) {
      const { semaine, prime } = contratDe(h, actorStatus(h, CATALOGUE), CATALOGUE);
      expect(toBrass(semaine), h.creatureId).toBe(240 * FRANCS[h.creatureId as keyof typeof FRANCS][1]);
      expect(toBrass(prime!), h.creatureId).toBe(FRANCS[h.creatureId as keyof typeof FRANCS][0]! * toBrass(semaine));
    }
  });

  // Livre des règles de Mordheim, Dramatis Personae, « Weapons/Armour ».
  it.each<[string, Bande, string[], string[]]>([
    ['bertha-bestraufrung', 'soeurs-de-sigmar', ['marteau-de-sigmar', 'marteau-de-sigmar'], ['plastron-en-gromril', 'brassards-en-gromril', 'jambieres-en-gromril', 'relique']],
    ['geolier-a-louer', 'repurgateurs', ['fleau'], []],
    ['tireur-au-jezail', 'clan-eshin', ['jezail-a-malepierre'], ['poudre-et-balles-pour-jezail']],
    ['veskit', 'clan-eshin', ['griffes-de-poing'], ['pistolet-a-malepierre', 'poudre-et-balles-en-malepierre']],
  ])('« %s » se bâtit chez « %s », ses armes en main', (ref, bande, armes, objets) => {
    const o = ouvrirLaCampagne(1, [bande]);
    ouvertes.push(o);
    leverLaBande(o, 1);
    jouerLesGestesAttendus(o, [], {}, () => null);
    o.partie.envoyer({ type: 'recruterLeHeros', args: [Object.values(PROFILS).flatMap((p) => p.recrues).find((r) => 'fiche' in r && r.fiche.ref === ref)] } as never);
    const s = o.partie.etat(), venu = effectifDeLaCompagnie(s, s.compagnieDuGroupe).find((h) => h.creatureId === ref)!;
    expect(venu.weapons.map((w) => w.trappingId)).toEqual(expect.arrayContaining(armes));
    expect(venu.items!.map((i) => i.trappingId)).toEqual(expect.arrayContaining(objets));
  }, 60_000);
});

describe('la recherche d’un personnage célèbre', () => {
  const seule = (c: Condition, id: Bande) => c.kind === 'factionDuGroupe' && c.faction?.id === id;
  sousLaCadence('auto');

  it('chaque recherche dure un jour, sous un Test de Ragot Intermédiaire, Difficile pour Johann, Nicodemus et la comtesse ; Luthor se présente à qui tient une porte', () => {
    const offres = paquetDuJeu(malepierre).worldMap!.places.flatMap((p) => (p.services ?? []).flatMap((x) => (x.offres ?? []).filter((f) => f.id.startsWith('chercher-')).map((f) => [p.id, f] as const)));
    expect(offres.map(([lieu, f]) => [lieu, f.id, f.temps!.minutes, JSON.stringify(f.flow).match(/"id":"ragot"\},"difficulty":"(\w+)"/)?.[1]])).toEqual([
      ['porte-sud', 'chercher-luthor', 0, undefined],
      ['brigandsburg', 'chercher-johann-le-surin', MINUTES_PER_DAY, 'difficile'], ['brigandsburg', 'chercher-bertha-bestraufrung', MINUTES_PER_DAY, 'intermediaire'],
      ['brigandsburg', 'chercher-ulli-et-marquand', MINUTES_PER_DAY, 'intermediaire'],
      ['havre', 'chercher-aenur', MINUTES_PER_DAY, 'intermediaire'], ['havre', 'chercher-nicodemus', MINUTES_PER_DAY, 'difficile'],
      ['coupe-gorges', 'chercher-veskit', MINUTES_PER_DAY, 'intermediaire'], ['coupe-gorges', 'chercher-la-comtesse', MINUTES_PER_DAY, 'difficile'],
      ['porte-riviere', 'chercher-luthor', 0, undefined], ['porte-est', 'chercher-luthor', 0, undefined], ['porte-ouest', 'chercher-luthor', 0, undefined],
    ]);
    // Une journée ne se perd pas à chercher qui refuse sa bande.
    for (const [, f] of offres.filter(([, x]) => x.temps!.minutes)) {
      const { profil } = JSON.stringify(f.flow).match(/"profil":"(?<profil>[^"]+)"/)!.groups!;
      const ouverte = (id: Bande) => (f.when as { of: Condition[] }).of.every((c) => c.kind === 'flag' || (c.kind === 'not' ? !seule(c.of as Condition, id) : seule(c, id)));
      expect(IDS_DES_BANDES.filter(ouverte), f.id).toEqual(IDS_DES_BANDES.filter((id) => refusDeLaRecrue(PROFILS[profil!]!.recrues[0]!, CATALOGUE, id as never) === null));
    }
  });

  /** Le Havre est-il interrogé cette semaine par la bande du groupe ? */
  const faite = (o: PartieDeLHote) => o.partie.etat().flags['recherche-au-havre'] === true;
  /** Un tour sans bataille, l'écran du lieu rouvert. */
  const uneSemaine = (o: PartieDeLHote) => {
    if (o.partie.etat().lieuOuvert) auSiege(o, 'fenetreFermer', ['ecranDuLieu']);
    avancer(o, SEMAINE);
    avancer(o, 1);
    if (!o.partie.etat().lieuOuvert) auSiege(o, 'ouvrirLeLieu');
  };

  /** La recherche d'Aenur au Havre, dont le Test finit par `trouve` : au premier nombre de dés jetés avant elle qui l'amène. */
  const aenurCherche = (trouve: boolean, preparer: (o: PartieDeLHote) => void): PartieDeLHote => {
    for (let tirages = 0; tirages < 20; tirages++) {
      const o = auLieu('havre', tirages);
      preparer(o);
      if (chercher(o, 'aenur') === trouve) return o;
    }
    throw new Error(`aucun Test en vingt n'amène « trouvé : ${trouve} »`);
  };

  it.each([[false], [true]])('trouvé : %s ; la recherche ferme le camp pour la semaine', (trouve) => {
    const o = aenurCherche(trouve, (x) =>
      expect(refusDeLaRecherche(x)).toEqual({ 'chercher-aenur': null, 'chercher-nicodemus': null }));
    expect([faite(o), refusDeLaRecherche(o)['chercher-aenur']]).toEqual([true, expect.stringContaining('déjà')]);
    if (trouve) {
      const c = candidatsOfferts(o.partie.etat()).find((x) => x.nom.startsWith('Aenur'))!;
      expect([toBrass(c.prime!), c.refus]).toEqual([FRANCS.aenur[0] * toBrass(c.gages), null]);
      auSiege(o, c.engagement.type, [...c.engagement.args]);
      expect(placeDuHeros(o.partie.etat(), c.id)!.heros.gages).toBeDefined();
    }
    uneSemaine(o);
    expect([faite(o), refusDeLaRecherche(o)['chercher-aenur']], 'la semaine suivante').toEqual([false, null]);
  }, 60_000);

  it('trouvé et non payé, il reste à retrouver', () => {
    const o = aenurCherche(true, (x) => {
      for (const h of x.partie.etat().party) enrichir(h, 1);
    });
    expect(candidatsOfferts(o.partie.etat())[0]!.refus).toMatchObject({ motif: 'bourseInsuffisante' });
    auSiege(o, 'ordonner', [o.partie.etat().compagnieDuGroupe, { verbe: 'tenir' }]);
    resoudreAuSiege(o);
    jouerLesGestesAttendus(o, [], { choisir: choisirSansJoueur }, () => null);
    uneSemaine(o);
    expect([candidatsOfferts(o.partie.etat()), refusDeLaRecherche(o)['chercher-aenur']]).toEqual([[], null]);
  }, 60_000);

  it('la recherche de Marc ne ferme pas le Havre à la bande d’Anna, et se rouvre à la sienne', () => {
    const o = ouvrirLaCampagne(1, ['bande-de-mordheim', 'mercenaires-de-marienburg']);
    ouvertes.push(o);
    leverLaBande(o, 1);
    jouerLesGestesAttendus(o, [], {}, () => null);
    const s = () => o.partie.etat();
    const marc = s().compagnieDuGroupe, anna = s().compagnies.find((c) => (c.faction as string) === 'mercenaires-de-marienburg')!.id;
    leverLaBande(o, 1, anna);
    ouvrirLaSession(o, anna);
    jouerLesOps(o, [marc, anna].map((id) => ({ op: 'deplacerCompagnie', compagnie: { id }, vers: { lieu: { id: 'havre' } } })) as GameOp[]);
    auSiege(o, 'ouvrirLeLieu');
    const chezAnna = () => compagnieParId(s(), anna)!.flags?.['recherche-au-havre'] === true;
    chercher(o, 'aenur');
    expect([s().compagnieDuGroupe, faite(o), chezAnna()]).toEqual([marc, true, false]);
    uneSemaine(o);
    expect([s().compagnieDuGroupe, faite(o), chezAnna()], 'la semaine suivante').toEqual([marc, false, false]);
  }, 90_000);
});

describe('l’IA et les francs-tireurs', () => {
  it('chaque bande qu’elle mène paie la solde de tous ses membres, son chef excepté, comme celle d’un joueur (CRB 101 l.17)', () => {
    const s = auLieu('bourg').partie.etat();
    const bandes = s.compagnies.filter((c) => c.pilotage && IDS_DES_BANDES.some((id) => (c.faction as string) === id));
    expect(bandes.length).toBeGreaterThan(0);
    for (const c of bandes) expect(effectifDeLaCompagnie(s, c.id).map((h) => !!h.gages), c.label).toEqual(effectifDeLaCompagnie(s, c.id).map((_, i) => i > 0));
  });

  it('à l’effectif, elle engage dans l’ordre ceux de sa liste que ses moyens permettent, à leur prime et à leur semaine, jamais un célèbre', () => {
    for (const id of IDS_DES_BANDES) expect(PROFILS[id]!.recrues.filter((r) => 'fiche' in r && entreeDe('creatures', r.fiche.ref, CATALOGUE)?.named)).toEqual([]);
    for (const [couronnes, attendus] of [[0, []], [200, ['eclaireur-elfe', 'tueur-de-trolls-a-louer']]] as const) {
      const o = auLieu('bourg');
      const bande = o.partie.etat().compagnies.find((c) => (c.faction as string) === 'mercenaires-de-marienburg')!.id;
      const membres = () => effectifDeLaCompagnie(o.partie.etat(), bande);
      const francs = () => membres().filter((h) => francTireur(h, CATALOGUE));
      expect(francs(), 'aucun à l’ouverture').toEqual([]);
      membres().forEach((h, i) => enrichir(h, i ? 0 : couronnes));
      auSiege(o, 'fenetreFermer', ['ecranDuLieu']);
      // Une recrue par tour, un départ d'abord remplacé ; l'entretien des nuits tient la main : le tour dû se joue à l'avance suivante (`tourJouable`).
      for (let n = 0; n < 4 && (!n || francs().length < attendus.length); n++) {
        avancer(o, SEMAINE);
        avancer(o, 1);
      }
      expect(francs().map((h) => [h.creatureId, !!h.gages])).toEqual(attendus.map((id) => [id, true]));
      if (couronnes) expect(toBrass(bourseOf(francs()[0]!)), 'la prime et la semaine').toBeGreaterThanOrEqual((FRANCS['eclaireur-elfe'][0] + 1) * 240 * FRANCS['eclaireur-elfe'][1]);
      o.partie.fermer();
      ouvertes.pop();
    }
  }, 60_000);
});
