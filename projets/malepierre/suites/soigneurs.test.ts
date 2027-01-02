/** LES SOIGNEURS DES CAMPS (MyEdO/game#5215) : un par faction, réservé aux siens, une fois par semaine ; ce que donne chaque face de leur dé, et
 *  la semaine au camp qu'un membre prêt à passer de rang se voit proposer. */
import { afterEach, describe, expect, it } from 'vitest';
import { opsRetenues } from '../../../src/engine/flowCore';
import { idsDeTest } from '../../../src/engine/idsDeTest.testkit';
import { combattantDeTest } from '../../../src/engine/combattantDeTest.testkit';
import { opsAuxFaces } from '../../../src/engine/opsAuxDes.testkit';
import { avecSequelles } from '../../../src/engine/trauma';
import type { Combatant } from '../../../src/engine/types';
import { garanti } from '../../../src/lib/garanti';
import { sousLaCadence } from '../../../src/hote/cadence.testkit';
import { composerLeJeu } from '../../../src/hote/catalogue';
import { auSiege } from '../../../src/hote/geste.testkit';
import type { PartieDeLHote } from '../../../src/hote/jouerLeJeu';
import { choisirSansJoueur, jouerLesGestesAttendus } from '../../../src/hote/rencontre';
import { preparerLaSemaine, type SemaineAPreparer, type SemaineEnVue } from '../../../src/hote/semaine';
import { entreeDe, pretAPasserDeNiveau } from '../../../src/noyau';
import { soinAuCamp } from '../../../src/noyau/affairesDuCamp';
import { changer } from '../../../src/noyau/bandesDeJoueurs.testkit';
import { COMPOSITION, IDS_DES_BANDES, type Bande } from '../livre';
import { partie } from '../partie';
import { fonder, ouvrirLaCampagne, quitterLeLieu } from './bandes.testkit';
import { traumaAvecConvalescence } from '../../../src/engine/evolutionDesTraumas';

const SOIGNEURS: Record<Bande, string> = {
  'bande-de-mordheim': 'soins-de-walburga', 'mercenaires-de-marienburg': 'soins-de-cornelis', repurgateurs: 'soins-de-volkmar', 'clan-eshin': 'soins-de-snikt',
  'culte-des-possedes': 'soins-de-brunhild', 'morts-vivants': 'soins-d-elfriede', 'soeurs-de-sigmar': 'soins-de-kunigunde', 'peaux-vertes': 'soins-de-morvik',
};
const catalogue = composerLeJeu(COMPOSITION);
const PLAIES = [
  { label: 'Déchirure mineure', traumaId: 'dechirure-jambe-mineure', location: 'jambeD', kind: 'dechirure', severity: 'mineur' },
  { label: 'Fracture majeure', traumaId: 'fracture-bras-majeure', location: 'brasG', kind: 'fracture', severity: 'majeur', needsSurgery: true },
  { label: 'Déchirure majeure', traumaId: 'dechirure-bras-majeure', location: 'brasD', kind: 'dechirure', severity: 'majeur' },
] as const;
const blesse = (over: Partial<Combatant> = {}): Combatant => ({ ...combattantDeTest(), criticalWounds: PLAIES.length, traumas: avecSequelles([], PLAIES.map((p) => ({ ...p }))), ...over });
const CTX = { idNeuf: idsDeTest, auteurId: null, catalogue, onCorruptionExposure: () => {} };
/** Un borgne, son œil perdu par le critique `crit-1`. */
function borgne(): Combatant {
  const c = blesse({ criticalWounds: 0, traumas: [], corruption: 3 });
  opsAuxFaces(c, [{ op: 'poserLaSequelle', trauma: { id: 'oeil-perdu' } }] as never, CTX as never, () => 1);
  expect(c.traumas?.[0]?.prosthesis, 'prémisse : une prothèse existe').toBeDefined();
  c.traumas = c.traumas!.map((x) => ({ ...x, regenerable: 'crit-1' }));
  return c;
}
/** Le blessé `c` aux mains du soigneur `soin`, chaque dé à la face `face`. */
function soigner(soin: string, face: number, c = blesse()): Combatant {
  const { flow } = garanti(entreeDe('activities', soin, catalogue), soin, 'soigneur');
  const branche = flow!.kind === 'si' ? flow!.sinon! : flow!;
  if (branche.kind !== 'effet' || branche.effet.type !== 'ops') throw new Error(soin);
  opsAuxFaces(c, branche.effet.ops as never, { ...CTX, source: { kind: 'activite', id: soin } } as never, () => face);
  return c;
}
const gueries = (soin: string, face: number) => PLAIES.length - soigner(soin, face).traumas!.length;

describe('ce que fait chaque soigneur', () => {
  it.each([
    ['soins-de-walburga', 75, 1], ['soins-de-walburga', 76, 0], ['soins-de-cornelis', 70, 1], ['soins-de-cornelis', 71, 0], ['soins-de-volkmar', 70, 1], ['soins-de-volkmar', 71, 0],
    ['soins-de-snikt', 1, 1], ['soins-d-elfriede', 70, 1], ['soins-d-elfriede', 71, 0], ['soins-de-kunigunde', 15, 3], ['soins-de-kunigunde', 35, 3], ['soins-de-kunigunde', 55, 2],
    ['soins-de-kunigunde', 75, 1], ['soins-de-kunigunde', 76, 0], ['soins-de-morvik', 2, 0], ['soins-de-morvik', 3, 1], ['soins-de-morvik', 6, 1],
  ])('%s au dé %i guérit %i Blessure critique', (soin, face, n) => { expect(gueries(soin, face)).toBe(n); });

  it('celle qui s’opère part la première', () => {
    expect(soigner('soins-de-walburga', 1).traumas!.map((x) => x.traumaId)).toEqual(['dechirure-jambe-mineure', 'dechirure-bras-majeure']);
  });

  it('Cornelis pose sa prothèse à qui a perdu un membre, même quand l’opération échoue', () => {
    const c = soigner('soins-de-cornelis', 100, borgne());
    expect((c.items ?? []).filter((i) => i.prosthesisTrained && i.equipped)).toHaveLength(1);
  });

  it('Volkmar brûle un point de Corruption, et Morvik laisse une fois sur six une plaque : Endurance +5, une seule fois', () => {
    expect(soigner('soins-de-volkmar', 100, blesse({ corruption: 3 })).corruption).toBe(2);
    const endurance = (c: Combatant) => (c.activeEffects ?? []).length;
    const plaque = soigner('soins-de-morvik', 6), avant = endurance(plaque);
    expect(avant).toBeGreaterThan(0);
    expect(endurance(soigner('soins-de-morvik', 6, plaque))).toBe(avant);
  });

  it('Mère Brunhild fait repousser même un membre perdu ; une fois sur six, une mutation là où était la plaie', () => {
    const saine = soigner('soins-de-brunhild', 2, borgne());
    expect([saine.traumas, saine.mutations ?? []]).toEqual([[], []]);
    const mutee = soigner('soins-de-brunhild', 1, borgne());
    expect(mutee.traumas).toEqual([]);
    const oeil = entreeDe('mutationTables', 'chair-de-l-oeil', catalogue)!;
    expect(mutee.mutations).toHaveLength(1);
    expect(JSON.stringify(oeil)).toContain(JSON.stringify(mutee.mutations![0].id));
  });
});

const ouvertes: { o: PartieDeLHote; semaine: SemaineAPreparer }[] = [];
afterEach(() => { for (const { o, semaine } of ouvertes.splice(0)) { semaine.fermer(); o.partie.fermer(); } });
/** La semaine d'une bande de trois de `faction`, son dernier membre changé par `faire`. */
function semaineDe(faction: Bande, faire: (o: PartieDeLHote, id: string) => void) {
  const o = ouvrirLaCampagne(1, [faction]);
  fonder(o, 3);
  quitterLeLieu(o);
  jouerLesGestesAttendus(o, [], { choisir: choisirSansJoueur }, () => null);
  const { id } = o.partie.etat().party[2];
  faire(o, id);
  const semaine = preparerLaSemaine(o, partie);
  ouvertes.push({ o, semaine });
  return { o, id, semaine, vue: () => semaine.enVue([id]) };
}
const retoucher = (o: PartieDeLHote, id: string, patch: Partial<Combatant>) => changer(o.partie, (s) => ({ party: s.party.map((h) => (h.id === id ? { ...h, ...patch } : h)) }));
const missionDe = (v: SemaineEnVue, id: string) => [...v.meneurs, ...v.groupes.flat()].find((m) => m.id === id)!.mission;
const blesser = (o: PartieDeLHote, id: string) => retoucher(o, id, { criticalWounds: 1, traumas: avecSequelles([], [traumaAvecConvalescence('dechirure-jambe-majeure', 3, 'jambeD', catalogue)]) });

describe('la semaine au camp', () => {
  sousLaCadence('auto');

  it('chaque bande a son soigneur, et lui seul l’opère', () => {
    expect(Object.keys(SOIGNEURS).sort()).toEqual([...IDS_DES_BANDES].sort());
    for (const [faction, soin] of Object.entries(SOIGNEURS)) {
      const def = entreeDe('activities', soin, catalogue)!;
      expect([def.when, def.once], soin).toEqual([{ kind: 'factionDuGroupe', faction: { id: faction } }, true]);
      expect([...opsRetenues(def.flow!, (n) => n.op === 'cureCriticalWound')].length, soin).toBeGreaterThan(0);
    }
  });

  it.each<Bande>(['bande-de-mordheim', 'soeurs-de-sigmar', 'morts-vivants'])('un blessé de « %s » va d’office au soigneur de son camp, et à nul autre', (faction) => {
    const { o, id, vue } = semaineDe(faction, blesser), soin = SOIGNEURS[faction];
    expect(missionDe(vue(), id)?.id).toBe(soin);
    const offertes = [...vue().choix.missions, ...vue().choix.familles.flatMap((f) => f.missions)].filter((m) => m.refus === null).map((m) => m.id);
    expect(Object.values(SOIGNEURS).filter((x) => offertes.includes(x))).toEqual([soin]);
    const s = o.partie.etat();
    expect(soinAuCamp(s, s.compagnieDuGroupe, s.party[2])?.id).toBe(soin);
    expect(soinAuCamp(s, s.compagnieDuGroupe, s.party[0]), 'rien à guérir').toBeUndefined();
  }, 60_000);

  it('qui est prêt à passer de rang s’y voit d’office ; blessé, il se soigne d’abord', () => {
    const pret = (o: PartieDeLHote, id: string) => { retoucher(o, id, { xp: 9000 }); auSiege(o, 'suivreLePlanDuHeros', [id]); };
    const sain = semaineDe('bande-de-mordheim', pret);
    expect(pretAPasserDeNiveau(sain.o.partie.etat(), sain.o.partie.etat().party[2])).toBe(true);
    expect(missionDe(sain.vue(), sain.id)?.id).toContain('changerDeCarriere');
    const atteint = semaineDe('bande-de-mordheim', (o, id) => { pret(o, id); blesser(o, id); });
    expect(missionDe(atteint.vue(), atteint.id)?.id).toBe(SOIGNEURS['bande-de-mordheim']);
  }, 60_000);
});
