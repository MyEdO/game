/** La magie de Mordheim (MyEdO/game#7891) : qui lance des sorts dans les bandes, et dans une bataille jouée ; ce que les filons de malepierre et les lieux
 *  du Chaos donnent à la magie noire. EDOC 098 l.42-54 ; Lustria 78 l.51-100 */
import { describe, expect, it } from 'vitest';
import type { GameOp } from '../../../src/data/schemas/grammaire/mecanique/typesDesOps';
import { idDuMetier } from '../../../src/data/schemas/catalogue/libelles';
import { composerLeJeu } from '../../../src/hote/catalogue';
import { sousLaCadence } from '../../../src/hote/cadence.testkit';
import { combatParReprise } from '../../../src/hote/combat';
import { auSiege } from '../../../src/hote/geste.testkit';
import type { PartieDeLHote } from '../../../src/hote/jouerLeJeu';
import { choisirSansJoueur, jouerLesGestesAttendus } from '../../../src/hote/rencontre';
import { garanti } from '../../../src/lib/garanti';
import { entreeDe, fenetreDuJeu, flowFromEffects, paquetDuJeu, type Intention } from '../../../src/noyau';
import { effectifDeLaCompagnie } from '../../../src/noyau/compagnies';
import { malepierre, PROFILS, RENCONTRE_DE_LA_BATAILLE, sceneDuPaquet } from '../contenu';
import type { Bande } from '../livre';
import { JEU, leverLaBande } from '../partie';
import { MORDHEIM, ouvrirLaCampagne } from './bandes.testkit';

const CATALOGUE = composerLeJeu(JEU.composition);
const fiche = (id: string) => garanti(entreeDe('creatures', id, CATALOGUE), id, 'fiche du projet');
/** Les Sorts de chaque recrue que porte le profil `id`, sous le plan ou la fiche dont elle naît. */
const sortsDe = (id: string): [string, readonly string[]][] => PROFILS[id].recrues.map((r) => ('fiche' in r ? [r.fiche.ref, fiche(r.fiche.ref).spells ?? []]
  : [r.plan ?? String(r.carriere), Object.values(entreeDe('plansDeCarriere', r.plan, CATALOGUE)?.spells ?? {}).flatMap((x) => x.map((y) => y.id))]));

/** Donne à la bande du groupe de quoi solder tout ce que l'essai achète. */
const crediter = (o: PartieDeLHote): void => {
  o.partie.jouerLeFlowDeScene({ flow: flowFromEffects([{ type: 'ops', on: 'groupe', ops: [{ op: 'money', montant: { brass: 240_000 } }] }]) });
};

describe('les lanceurs des bandes', () => {
  it('le chaman des peaux-vertes a les sorts que son livre lui donne, tous joués', () => {
    const spells = new Map(sortsDe('peaux-vertes')).get('chamane-orc-sauvage')!;
    expect(spells).toEqual(expect.arrayContaining(['poings-de-gork', 'coup-d-boule', 'cognez-les-les-gars', 'mork-sauve-nous']));
    for (const id of spells) expect(entreeDe('spells', id, CATALOGUE)?.effects, id).toBeDefined();
  });

  it('chez les skavens, seuls l’Assassin, le Sorcier Eshin, le Coureur d’Égouts et Veskit en lancent, tous joués', () => {
    const lanceurs = new Map([...sortsDe('clan-eshin'), ...sortsDe('recrues-clan-eshin'), ...sortsDe('veskit')].filter(([, sorts]) => sorts.length));
    expect([...lanceurs.keys()].sort()).toEqual(['assassin', 'coureur-d-egouts', 'sorcier-eshin', 'veskit']);
    for (const id of [...lanceurs.values()].flat()) expect(entreeDe('spells', id, CATALOGUE)?.effects, id).toBeDefined();
  });
});

describe('les sources de Dhar', () => {
  const paquet = paquetDuJeu(malepierre);
  const dhar = (scene: string) => sceneDuPaquet(scene).magie?.phenomena?.find((p) => p.id === 'source-de-dhar')?.dr;

  it('chaque quartier qui rapporte de la malepierre en est une, le cratère la plus forte', () => {
    const filons = paquet.worldMap!.places.filter((p) => /malepierre-(brute|raffinee)/.test(JSON.stringify(p.rapporte ?? null))).map((p) => p.scene!.id);
    expect(filons.length).toBeGreaterThan(0);
    for (const id of filons) expect(dhar(id), id).toBeGreaterThanOrEqual(1);
    expect(dhar('quartier-fosse')).toBe(Math.max(...filons.map((id) => dhar(id)!)));
  });
});

describe('en bataille jouée', () => {
  sousLaCadence('auto');

  const ESCORTE = 3;
  /** Les métiers et les fiches qui ont incanté, contrés ou non, quand le groupe, un mage à louer dans ses rangs, affronte à la Fosse les lanceurs de `bande` et ses `ESCORTE` premiers membres ; la bataille s'arrête dès que `vus` et elle ont fait incanter tous les `attendus`. */
  function lanceursAuCombat(graine: number, bande: Bande, attendus: readonly string[], vus: ReadonlySet<string>): Set<string> {
    const o: PartieDeLHote = ouvrirLaCampagne(graine, [MORDHEIM]);
    const etat = () => o.partie.etat();
    const solder = () => {
      jouerLesGestesAttendus(o, [], { choisir: choisirSansJoueur }, () => null);
      if (fenetreDuJeu(etat())?.cle === 'butin') auSiege(o, 'fenetreFermer', ['butin']);
    };
    try {
      leverLaBande(o, 1);
      crediter(o);
      leverLaBande(o, 2);
      solder();
      const mage = Object.values(PROFILS).flatMap((p) => p.recrues).find((r) => 'fiche' in r && r.fiche.ref === 'mage-a-louer');
      o.partie.envoyer({ type: 'recruterLeHeros', args: [mage] } as never);
      solder();
      const { id } = garanti(etat().compagnies.find((c) => c.faction === bande), bande, 'bande de l’IA');
      const adverses = effectifDeLaCompagnie(etat(), id).filter((h, i) => i < ESCORTE || h.spells?.length);
      o.partie.jouerLeFlowDeScene({ flow: flowFromEffects([{ type: 'ops', ops: [{ op: 'deplacerCompagnie', vers: { lieu: { id: garanti(etat().compagnies.find((c) => c.id === id)?.position?.lieu, bande, 'place de la bande') } } }] as GameOp[] }]) });
      solder();
      const fiches = new Map([...adverses, ...etat().party].map((h) => [h.id, h.creatureId ?? idDuMetier(h, etat().catalogue)]));
      const lanceurs = new Set<string>(vus);
      const desabonner = o.partie.abonner((s) => {
        for (const { kind, actorId, entree } of s.battle?.log ?? []) {
          const lance = kind === 'sort' && (entree.sorte === 'coup' || entree.sorte === 'incantation');
          if (lance && actorId && fiches.get(actorId)) lanceurs.add(fiches.get(actorId)!);
        }
      });
      const entree = o.partie.entrer({ scene: sceneDuPaquet('quartier-fosse'), combat: { rencontre: RENCONTRE_DE_LA_BATAILLE, camps: { adverses: [[{ compagnie: id, membres: adverses.map((h) => h.id) }]] } } });
      const bataille = combatParReprise(o, [entree], { choisir: (f, s) => (f.cle === 'destin' ? { type: 'fenetreChoisir', args: ['destin', 'issue', 'accepter'] } as unknown as Intention : choisirSansJoueur(f, s)) });
      while (!attendus.every((l) => lanceurs.has(l)) && !bataille.next().done);
      desabonner();
      return lanceurs;
    } finally {
      o.partie.fermer();
    }
  }

  it.each<[Bande, string[], number]>([
    ['culte-des-possedes', ['sorcier-du-chaos', 'mage-a-louer'], 4],
    ['clan-eshin', ['sorcier-eshin'], 11],
    ['morts-vivants', ['necromancien'], 1],
    ['peaux-vertes', ['chamane-orc-sauvage', 'mage-a-louer'], 4],
  ])('contre %s, en quatre batailles au plus : %j', (bande, lanceurs, graine) => {
    let vus = new Set<string>();
    for (let g = graine; g < graine + 4 && !lanceurs.every((l) => vus.has(l)); g++) vus = lanceursAuCombat(g, bande, lanceurs, vus);
    expect([...vus]).toEqual(expect.arrayContaining(lanceurs));
  }, 120_000);
});
