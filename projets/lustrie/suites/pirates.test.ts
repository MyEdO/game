/** La course sur la mer de Skeggi (MyEdO/game#8024) : un équipage marchand porte les lances à Port Reaver sur son knarr, un équipage de
 *  pirates y guette la route. Lustria 23 l.7-9 ; Lustria 86 l.52, l.58 */
import { visiblePlaces } from '../../../src/noyau/routesDuPlan';
import { expect, it } from 'vitest';
import type { Possession } from '../../../src/engine/possession';
import { hasSkillAdvance } from '../../../src/engine/skills';
import type { Combatant } from '../../../src/engine/types';
import { garanti } from '../../../src/lib/garanti';
import { flowFromEffects, idDeLieuSchema, marchandEnVue, toBrass } from '../../../src/noyau';
import { effectifDeLaCompagnie } from '../../../src/noyau/compagnies';
import { conditionCtxDe } from '../../../src/noyau/bourseFlow';
import { drainerCeQuiArrete } from '../../../src/tourAuSiege.testkit';
import { partie } from '../skeggi';
import { avecLaCompagnieSauvee, deLaFaction, leGroupeALaTour, RATION, rechargerAvec, sauver, type Ouverte } from './skeggi.testkit';

const MARINS = 'marins-de-skeggi', PIRATES = 'pirates-de-port-reaver', KNARR = 'knarr', LANCE = 'lance';
const jouerUnTour = (x: Ouverte): void => drainerCeQuiArrete(x, () => partie.jouerLeTour(x));
const gensDe = (x: Ouverte, faction: string) => effectifDeLaCompagnie(x.partie.etat(), deLaFaction(sauver(x).data, faction).id);
const lancesDe = (x: Ouverte) => gensDe(x, MARINS).flatMap((h) => h.items ?? []).filter((i) => i.trappingId === LANCE).reduce((n, i) => n + (i.qty ?? 1), 0);

it('à l’ouverture, quatre marins à la Playa et quatre pirates à Port Reaver, un knarr à quai et de quoi le mener à la voile ; le journal du groupe ignore les pirates', () => {
  const x = leGroupeALaTour();
  try {
    for (const [faction, lieu, effectif] of [[MARINS, 'playa', 4], [PIRATES, 'port-reaver', 4]] as const) {
      const gens = gensDe(x, faction), s = x.partie.etat();
      expect(gens).toHaveLength(effectif);
      expect(s.possessions.filter((p) => gens.some((h) => h.id === p.ownerId))).toMatchObject([{ nature: 'navire', vehicleId: KNARR, location: { kind: 'au-lieu', ref: { lieu } } }]);
      expect(gens.filter((h) => hasSkillAdvance(h, { id: 'voile', spec: 'drakkar' }, s.catalogue)).length, 'la voile en demande deux').toBeGreaterThanOrEqual(2);
    }
    x.partie.envoyer({ type: 'ouvrirLeLieu', args: [] });
    jouerUnTour(x);
    const s = x.partie.etat(), nommeLesPirates = (e: unknown) => JSON.stringify(e).includes(deLaFaction(sauver(x).data, PIRATES).id);
    expect([s.journal.filter((e) => !e.ailleurs && nommeLesPirates(e)), s.faitsDuTour.some(nommeLesPirates)]).toEqual([[], true]);
  } finally {
    x.partie.fermer();
  }
}, 60_000);

it('une mer sans pirates : les marins prennent les lances d’Aldegonde, les livrent à Port Reaver et rentrent, sans rien montrer des ports à qui ne les connaît pas', () => {
  const x = rechargerAvec(leGroupeALaTour(2), (data) => {
    const pirates = deLaFaction(data, PIRATES);
    return { ...data, party: data.party.map((h) => ({ ...h, characteristics: { ...h.characteristics, endurance: 95 } })), compagnies: data.compagnies!.filter((c) => c.id !== pirates.id), possessions: data.possessions!.filter((p) => !pirates.reserve.some(({ heros }) => heros.id === p.ownerId)) };
  });
  try {
    x.partie.envoyer({ type: 'ouvrirLeLieu', args: [] });
    const lieux: (string | undefined)[] = [], lances: number[] = [];
    for (let i = 0; i < 3; i++) {
      jouerUnTour(x);
      lieux.push(deLaFaction(sauver(x).data, MARINS).position?.lieu);
      lances.push(lancesDe(x));
    }
    expect(lieux).toEqual(['playa', 'port-reaver', 'playa']);
    expect(lances).toEqual([10, 0, 0]);
    const s = x.partie.etat();
    expect(visiblePlaces(s.worldMap!, conditionCtxDe(s)).map((p) => p.id)).not.toContain('port-reaver');
  } finally {
    x.partie.fermer();
  }
}, 180_000);

it('le joueur guette de Port Reaver sur son knarr, dépouille les marins et vend leurs lances', () => {
  const x = rechargerAvec(leGroupeALaTour(4), (data) => {
    const guette = avecLaCompagnieSauvee(data, data.compagnieDuGroupe!, (c) => ({ ...c, position: { lieu: idDeLieuSchema.parse('port-reaver') } }));
    const gauche = (h: Combatant): Combatant => ({ ...h, characteristics: { ...h.characteristics, agilite: 5, initiative: 5 } });
    const d = avecLaCompagnieSauvee(guette, deLaFaction(data, MARINS).id, (c) => ({ ...c, reserve: c.reserve.map((r) => ({ ...r, heros: gauche(r.heros) })) }));
    const pirate = (h: Combatant): Combatant => ({ ...h, characteristics: { ...h.characteristics, force: 95, agilite: 95 }, skills: [...h.skills.filter((k) => k.id !== 'intimidation'),
      { id: 'voile', spec: 'drakkar', characteristic: 'agilite', advances: 5 }, { id: 'intimidation', characteristic: 'force', advances: 5 }] });
    const knarr = { uid: 'mon-knarr', nature: 'navire', vehicleId: KNARR, ownerId: d.party[0].id, location: { kind: 'au-lieu', ref: { lieu: idDeLieuSchema.parse('port-reaver') } }, items: [], jauges: {} } as Possession;
    return { ...d, flags: { ...d.flags, ports_du_sud_connus: true }, party: d.party.map(pirate), possessions: [...(d.possessions ?? []), knarr] };
  });
  try {
    const s = x.partie.etat;
    const groupe = s().compagnieDuGroupe;
    const lances = () => s().party.flatMap((h) => h.items ?? []).filter((i) => i.trappingId === LANCE).reduce((n, i) => n + (i.qty ?? 1), 0);
    const detroussees = () => s().faitsDuTour.filter(({ fait }) => fait.genre === 'embuscade' && fait.bande.id === groupe && fait.issue === 'detroussement');
    x.partie.jouerLeFlowDeScene({ flow: flowFromEffects([{ type: 'ops', on: 'groupe', ops: [{ op: 'giveTrapping', objet: { id: RATION }, count: 45 }] }]) });
    x.partie.envoyer({ type: 'ouvrirLeLieu', args: [] });
    for (let i = 0; i < 6 && !detroussees().length; i++) {
      x.partie.envoyer({ type: 'ordonner', args: [groupe, { verbe: 'embusquer', route: 'mer-playa-port-reaver' }] } as never);
      jouerUnTour(x);
    }
    const prises = lances();
    expect([detroussees().length, prises >= 10]).toEqual([1, true]);

    x.partie.envoyer({ type: 'prendreLOffre', args: ['mules-de-port-reaver', 'entrer'] } as never);
    const vente = () => garanti(marchandEnVue(s(), s().catalogue), 'mules-de-port-reaver', 'étal').vente;
    const jouer = ({ verbe, args }: { verbe: string; args: readonly unknown[] }) => x.partie.envoyer({ type: verbe, args: [...args] } as never);
    for (const { basculer } of vente().heros.flatMap((h) => h.possessions).filter((p) => p.objet === LANCE && !p.refus)) jouer(basculer);
    const { vendre, total } = vente();
    expect([vendre.refus, toBrass(total) > 0]).toEqual([null, true]);
    jouer(vendre.geste);
    expect(lances()).toBeLessThan(prises);
  } finally {
    x.partie.fermer();
  }
}, 180_000);
