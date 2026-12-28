/**
 * QUI RAMASSE CE QUI CORROMPT (MyEdO/game#7875) : à la fouille d'office d'une compagnie qu'un joueur tient, ce qui expose à la
 * Corruption demande qui le ramasse, le plus résistant d'abord, un autre, ou personne ; l'IA envoie le plus résistant. Banc de
 * l'expédition (`bancDeLExpedition.testkit.ts`). LDB 19 l.29
 */
import { describe, expect, it } from 'vitest';
import { jeuDeLExpedition, lancer, objets, poserLeBancDeLExpedition, resoudreLeTour, rouverte } from '../bancDeLExpedition.testkit';
import { GUILDE, LIGUE } from '../engine/factionsDeTest.testkit';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { auSiege } from '../hote/geste.testkit';
import { decorDuLieu } from '../hote/rencontreEnScene';
import type { PartieAuGroupe } from '../hote/partie';
import { poserLeDataset } from '../data/datasetDeTest.testkit';
import { avecSesReprises, draineLeTour } from '../tourAuSiege.testkit';
import { effectifDeLaCompagnie } from './compagnies';
import { engage } from './creation/engagement.testkit';
import { FOUILLES, OBJETS, RANGEES, RUINES, carteAuSite } from './sites.testkit';
import { REGLAGE, jouerLesOps, poserSous } from './tourDeCampagne.testkit';
import { rapportDeLaRencontre } from './tourDeCampagne/rencontre';
import { corruptionDue } from './corruptionDue.testkit';

poserLeBancDeLExpedition({}, { gardes: false });
poserLeDataset('activities', (toutes) => toutes.map((a) => ((a.id as string) === FOUILLES.sansTest
  ? { ...a, stake: 'Une trouvaille.', stakeForm: 'descripteur', reussite: [...a.reussite ?? [], { op: 'corruptionExposure', niveau: 'mineure', nature: 'physique' }] } as typeof a : a)));

const JEU = jeuDeLExpedition({ ...REGLAGE, fouille: { vainqueur: 10 } });
const etat = (o: PartieAuGroupe) => o.partie.etat();
/** Qui, de la compagnie `id`, porte l'or de fixture. */
const porteurs = (o: PartieAuGroupe, id: string) => effectifDeLaCompagnie(etat(o), id).filter((h) => objets(h).includes(OBJETS.or)).map((h) => h.id);
const question = (o: PartieAuGroupe) => etat(o).pendingCascade?.participants[etat(o).pendingCascade!.cursor];

/** Pose l'Endurance du héros `id`. */
function aguerrir(o: PartieAuGroupe, id: string, endurance: number): void {
  const h = etat(o).compagnies.flatMap((c) => effectifDeLaCompagnie(etat(o), c.id)).find((x) => x.id === id)!;
  Object.assign(h.characteristics, { endurance });
}

/** Le groupe de `faible` et de `fort` aux ruines, sa bataille contre la Ligue gagnée. */
function victorieux(): { o: PartieAuGroupe; g: string; l: string; numero: number } {
  const o = lancer(carteAuSite({ rangee: RANGEES.profanee }), JEU);
  for (const [id, endurance] of [['faible', 20], ['fort', 60]] as const) {
    etat(o).recruterLeHeros(engage(id));
    aguerrir(o, id, endurance);
  }
  const g = etat(o).compagnieDuGroupe;
  jouerLesOps(o, { op: 'deplacerCompagnie', compagnie: { id: g }, vers: { lieu: { id: RUINES } } } as GameOp, { op: 'changerDeFaction', compagnie: { id: g }, faction: { id: GUILDE } } as GameOp);
  const l = poserSous(o, 'Ligue', ['l1', 'l2'], RUINES, LIGUE, 'explorateurs');
  etat(o).ouvrirLeLieu();
  avecSesReprises(o, auSiege(o, 'ordonner', [g, { verbe: 'tenir' }]));
  resoudreLeTour(o);
  const { numero, rencontres: [r] } = etat(o).tourDeCampagne!;
  const rapport = rapportDeLaRencontre(etat(o), 'camps' in r && r.camps[0].includes(g) ? 'victoire' : 'defaite');
  avecSesReprises(o, o.partie.rendreLaRencontre({ ...rapport, journal: [] }));
  return { o, g, l, numero };
}

/** Répond `cle` à la question ouverte. */
function repondre(o: PartieAuGroupe, cle: string): void {
  avecSesReprises(o, auSiege(o, 'jetRegler', ['cascade', 'choix', cle, question(o)!.id]));
  avecSesReprises(o, auSiege(o, 'jetValider', ['cascade']));
}

describe('la question de ce qui corrompt', () => {
  it('attend le joueur, le plus résistant en tête, survit à la sauvegarde, et le tour ne se clôt qu’à sa réponse', () => {
    const { o, g, l, numero } = victorieux();
    const relue = rouverte(o, JEU, (data) => data);
    try {
      expect(question(relue)).toMatchObject({ kind: 'ramassage', actorId: 'fort' });
      expect(question(relue)!.options!.map((x) => x.key)).toEqual(['fort', 'autre', 'laisser']);
      expect([porteurs(relue, g), porteurs(relue, l), etat(relue).tourDeCampagne!.numero], 'rien pris, ni l’IA').toEqual([[], [], numero]);
      repondre(relue, 'fort');
      expect(etat(relue).pendingCascade!.participants.slice(-1)[0], 'son Exposition').toMatchObject({ kind: 'expositionALaCorruption', actorId: 'fort', meta: { niveau: 'mineure' } });
      draineLeTour(relue);
      expect([porteurs(relue, g), porteurs(relue, l).length, etat(relue).tourDeCampagne!.numero, etat(relue).tourDeCampagne!.rencontres]).toEqual([['fort'], 1, numero + 1, []]);
    } finally {
      relue.partie.fermer();
    }
  }, 120_000);

  it('envoyer un autre nomme chacun, et celui qu’on désigne ramasse', () => {
    const { o, g } = victorieux();
    try {
      repondre(o, 'autre');
      expect(question(o)!.options!.map((x) => x.key)).toEqual(['fort', 'faible', 'laisser']);
      repondre(o, 'faible');
      expect([porteurs(o, g), corruptionDue(etat(o))?.heroId]).toEqual([['faible'], 'faible']);
    } finally {
      o.partie.fermer();
    }
  }, 120_000);

  it('laissé là, rien n’est pris ni risqué, et le tour se clôt', () => {
    const { o, g, numero } = victorieux();
    try {
      repondre(o, 'laisser');
      draineLeTour(o);
      expect([porteurs(o, g), corruptionDue(etat(o)), etat(o).tourDeCampagne!.numero]).toEqual([[], null, numero + 1]);
    } finally {
      o.partie.fermer();
    }
  }, 120_000);

  it('se montre au décor du lieu où elle se pose, quand la scène jouée en est une autre', () => {
    const { o } = victorieux();
    try {
      const s = etat(o), lieu = s.worldMap!.places.find((p) => p.id === RUINES)!;
      expect(decorDuLieu({ ...s, scene: { ...s.scene!, id: 'ailleurs' } })?.id).toBe(lieu.scene.id);
      expect(decorDuLieu({ ...s, pendingCascade: null, scene: { ...s.scene!, id: 'ailleurs' } }), 'hors d’elle, la scène jouée').toBeNull();
      expect(decorDuLieu({ ...s, scene: { ...s.scene!, id: lieu.scene.id } }), 'la sienne').toBeNull();
    } finally {
      o.partie.fermer();
    }
  }, 120_000);

  it('l’IA envoie le plus résistant des siens', () => {
    const { o, l } = victorieux();
    try {
      aguerrir(o, 'l2', 90);
      repondre(o, 'laisser');
      draineLeTour(o);
      expect(porteurs(o, l)).toEqual(['l2']);
    } finally {
      o.partie.fermer();
    }
  }, 120_000);
});
