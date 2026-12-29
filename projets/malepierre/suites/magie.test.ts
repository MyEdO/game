/** La magie de Mordheim (MyEdO/game#7891) : qui lance des sorts dans les bandes, et dans une bataille jouée ; ce que les filons de malepierre et les lieux
 *  du Chaos donnent à la magie noire. EDOC 13 l.211-223 ; Lustria 78 l.51-100 */
import { describe, expect, it } from 'vitest';
import type { GameOp } from '../../../src/data/schemas/grammaire/mecanique/typesDesOps';
import { composerLeJeu } from '../../../src/hote/catalogue';
import { sousLaCadence } from '../../../src/hote/cadence.testkit';
import { jouerLeCombat } from '../../../src/hote/combat';
import { auSiege } from '../../../src/hote/geste.testkit';
import type { PartieDeLHote } from '../../../src/hote/jouerLeJeu';
import { choisirSansJoueur, jouerLesGestesAttendus } from '../../../src/hote/rencontre';
import { garanti } from '../../../src/lib/garanti';
import { entreeDe, fenetreDuJeu, flowFromEffects, paquetDuJeu, type Intention } from '../../../src/noyau';
import { effectifDeLaCompagnie } from '../../../src/noyau/compagnies';
import { preparerLaSemaine } from '../../../src/hote/semaine';
import { malepierre, PROFILS, RENCONTRE_DE_LA_BATAILLE, sceneDuPaquet } from '../contenu';
import type { Bande } from '../livre';
import { JEU, leverLaBande, partie as campagne } from '../partie';
import { MORDHEIM, ouvrirLaCampagne } from './bandes.testkit';

const CATALOGUE = composerLeJeu(JEU.composition);
const fiche = (id: string) => garanti(entreeDe('creatures', id, CATALOGUE), id, 'fiche du projet');
/** Les fiches des recrues que porte le profil `id`. */
const fichesDe = (id: string): string[] => PROFILS[id].recrues.flatMap((r) => ('fiche' in r ? [r.fiche.ref] : 'creature' in r ? [String((r as { creature: unknown }).creature)] : []));

describe('les lanceurs des bandes', () => {
  it('le chaman des peaux-vertes a les sorts que son livre lui donne, tous joués', () => {
    const { spells = [] } = fiche('chamane-orc-sauvage');
    expect(spells).toEqual(expect.arrayContaining(['poings-de-gork', 'coup-d-boule', 'cognez-les-les-gars', 'mork-sauve-nous']));
    for (const id of spells) expect(entreeDe('spells', id, CATALOGUE)?.effects, id).toBeDefined();
  });

  it('chez les skavens, seuls l’Assassin, le Sorcier Eshin, le Coureur d’Égouts, le mage à louer et Veskit en lancent, tous joués', () => {
    const lanceurs = [...new Set([...fichesDe('clan-eshin'), ...fichesDe('recrues-clan-eshin'), ...fichesDe('veskit')])].filter((id) => fiche(id).spells?.length);
    expect(lanceurs.sort()).toEqual(['assassin', 'coureur-d-egouts', 'mage-a-louer', 'sorcier-eshin', 'veskit']);
    for (const id of lanceurs.flatMap((l) => fiche(l).spells!)) expect(entreeDe('spells', id, CATALOGUE)?.effects, id).toBeDefined();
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

describe('la pièce magique commandée au comptoir (MyEdO/game#7875)', () => {
  it('se paie à la forge, prend la semaine de qui la commande, et laisse une Faveur due', () => {
    const o = ouvrirLaCampagne(3, ['clan-eshin']);
    const etat = () => o.partie.etat();
    const choisir = (axe: string, valeur: unknown) => auSiege(o, 'fenetreChoisir', ['marchand', axe, valeur]);
    try {
      leverLaBande(o, 3);
      jouerLesGestesAttendus(o, [], {}, () => null);
      o.partie.jouerLeFlowDeScene({ flow: flowFromEffects([{ type: 'ops', on: 'groupe', ops: [{ op: 'money', montant: { brass: 240_000 } }] }]) });
      if (etat().pendingLoot) auSiege(o, 'fenetreFermer', ['butin']);
      auSiege(o, 'ouvrirLeLieu');
      auSiege(o, 'prendreLOffre', ['forge', 'entrer']);
      jouerLesGestesAttendus(o, [], { choisir: choisirSansJoueur }, (s) => (fenetreDuJeu(s)?.cle === 'marchand' ? true : null));
      const chef = etat().party[0].id;
      for (const [axe, valeur] of [['pieceOuvrage', 'arme-simple'], ['pieceCapacite', 'embrasee'], ['destinataire', chef], ['commanderLaPiece', true]] as const) choisir(axe, valeur);
      expect(etat().pendingOrders).toEqual([expect.objectContaining({ genre: 'ouvrage', heroId: chef, aSolder: 2 })]);
      expect(etat().favors).toEqual([expect.objectContaining({ heroId: chef, niveau: 'mineure', sens: 'due' })]);
      auSiege(o, 'fenetreFermer', ['marchand']);
      if (etat().lieuOuvert) auSiege(o, 'fenetreFermer', ['ecranDuLieu']);
      const semaine = preparerLaSemaine(o, campagne);
      const vue = semaine.enVue([chef]);
      expect(vue.meneurs.find((m) => m.id === chef)?.mission).toMatchObject({ nom: 'Suivre sa commande', effet: expect.stringContaining('Arme simple') });
      expect(vue.choix.missions).toEqual([]);
      semaine.fermer();
    } finally {
      o.partie.fermer();
    }
  });
});

describe('en bataille jouée', () => {
  sousLaCadence('auto');

  /** Les fiches qui ont lancé un sort quand le groupe, un mage à louer et `renforts` hommes dans ses rangs, affronte `bande` à la Fosse. */
  function lanceursAuCombat(graine: number, bande: Bande, renforts: number): Set<string> {
    const o: PartieDeLHote = ouvrirLaCampagne(graine, [MORDHEIM]);
    const etat = () => o.partie.etat();
    const solder = () => {
      jouerLesGestesAttendus(o, [], { choisir: choisirSansJoueur }, () => null);
      if (fenetreDuJeu(etat())?.cle === 'butin') auSiege(o, 'fenetreFermer', ['butin']);
    };
    try {
      leverLaBande(o, 3);
      solder();
      if (renforts) {
        o.partie.jouerLeFlowDeScene({ flow: flowFromEffects([{ type: 'ops', on: 'groupe', ops: [{ op: 'money', montant: { brass: 24_000 } }] }]) });
        solder();
        leverLaBande(o, renforts);
        solder();
      }
      const mage = Object.values(PROFILS).flatMap((p) => p.recrues).find((r) => 'fiche' in r && r.fiche.ref === 'mage-a-louer');
      o.partie.envoyer({ type: 'recruterLeHeros', args: [mage] } as never);
      solder();
      const { id } = garanti(etat().compagnies.find((c) => c.faction === bande), bande, 'bande de l’IA');
      const adverses = effectifDeLaCompagnie(etat(), id);
      o.partie.jouerLeFlowDeScene({ flow: flowFromEffects([{ type: 'ops', ops: [{ op: 'deplacerCompagnie', vers: { lieu: { id: garanti(etat().compagnies.find((c) => c.id === id)?.position?.lieu, bande, 'place de la bande') } } }] as GameOp[] }]) });
      solder();
      const fiches = new Map([...adverses, ...etat().party].map((h) => [h.id, h.creatureId]));
      const lanceurs = new Set<string>();
      const desabonner = o.partie.abonner((s) => {
        for (const { kind, actorId, entree } of s.battle?.log ?? []) {
          const lance = kind === 'sort' && (entree.sorte === 'coup' || (entree.sorte === 'incantation' && entree.issue.genre === 'lance'));
          if (lance && actorId && fiches.get(actorId)) lanceurs.add(fiches.get(actorId)!);
        }
      });
      const entree = o.partie.entrer({ scene: sceneDuPaquet('quartier-fosse'), combat: { rencontre: RENCONTRE_DE_LA_BATAILLE, camps: { adverses: [{ compagnie: id, membres: adverses.map((h) => h.id) }] } } });
      jouerLeCombat(o, [entree], { choisir: (f, s) => (f.cle === 'destin' ? { type: 'fenetreChoisir', args: ['destin', 'issue', 'accepter'] } as unknown as Intention : choisirSansJoueur(f, s)) });
      desabonner();
      return lanceurs;
    } finally {
      o.partie.fermer();
    }
  }

  it.each<[Bande, string[], number[], number]>([
    ['culte-des-possedes', ['sorcier-du-chaos'], [2, 1, 3], 0],
    ['clan-eshin', ['sorcier-eshin'], [4, 5, 6], 0],
    ['clan-eshin', ['mage-a-louer'], [1, 2, 3], 0],
    ['morts-vivants', ['necromancien'], [3, 4, 1], 2],
    ['peaux-vertes', ['chamane-orc-sauvage'], [1, 2, 3], 0],
  ])('contre %s : %j', (bande, lanceurs, graines, renforts) => {
    const vus = new Set<string>();
    for (const graine of graines) if (!lanceurs.every((l) => vus.has(l))) lanceursAuCombat(graine, bande, renforts).forEach((l) => vus.add(l));
    expect([...vus]).toEqual(expect.arrayContaining(lanceurs));
  }, 60_000);
});
