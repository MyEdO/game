/**
 * UNE COMPAGNIE DE HÉROS TIENT LE CAMP ADVERSE (#5252, D3 de #5199) : l'hôte fait entrer le groupe dans une scène dont la
 * rencontre déclare un adversaire ancré à un point d'entrée, et nomme la compagnie qui le tient et ses membres
 * (`Partie.entrer`). Ses membres combattent en camp ennemi, menés par l'IA, jusqu'à l'issue (`jouerLaRencontre`) ; chaque
 * héros revient à SA place, groupe ou réserve, héros, ses relevés reportés, et la sauvegarde rechargée les garde. Chaque
 * refus du verdict (`refusDeLancerLeCombat`) n'écrit rien. Un membre reste un Personnage (arbitrage du 2026-11-29 au
 * ticket) : il dépense son Destin et passe ses Tests de fin de combat.
 */
import { describe, it, expect } from 'vitest';
import { ouvrirAuGroupe, ouvrirLeLancement, type PartieOuverte } from './partie';
import { jouerLaRencontre } from './rencontre';
import { heros } from '../noyau/herosDeRencontre.testkit';
import { buildScene } from '../noyau/mapSpec';
import type { Combatant, Scene } from '../noyau/index';
import type { EntreeEnScene } from '../noyau/lancementDeScenario';
import { chargerLaSave, exporterLaSauvegarde, lireSave, snapshotSave, type SaveGame } from '../noyau/persistance/save';
import { deuxCompagnies } from '../noyau/compagnies.testkit';
import { effectifDeLaCompagnie, herosPlaces, placeDuHeros } from '../noyau/compagnies';
import { actorIn } from '../noyau/monde/combatants';
import { engage } from '../noyau/creation/engagement.testkit';
import { nomDe } from '../engine/nom';
import { t } from '../i18n';
import { SPEC_SOURCES } from '../data';
import { limiteDeCritiques } from '../engine/conditions';

const ENTREES = { graine: 5252, regles: {}, cadence: 'auto', desFixes: false } as const;
const TAILLE = 12;
/** Le jeu ouvert : douze héros au groupe, sans format de contenu. */
const JEU = { tailleDuGroupe: TAILLE, formatDuContenu: null, successionDuPatron: null, tientUneReserve: false, richesseDeDepartDeCompagnie: null } as const;
const ids = (n: number, prefixe: string) => Array.from({ length: n }, (_, i) => `${prefixe}${i + 1}`);

/** La lisière en plein jour : les rencontres `bataille` et `souillee`, dont l'adversaire s'ancre au point d'entrée
 *  `adverse`, la seconde avec un mutant corrompu, et la rencontre `gobelins`, sans adversaire. */
function lisiere(): Scene {
  const s = buildScene({
    id: 'lisiere', label: 'Lisière', size: [24, 16], terrain: 'herbe', heroStart: [3, 2], ambientLight: 'jour',
    entryPoints: { adverse: [20, 2] },
    encounters: [
      { id: 'bataille' },
      { id: 'gobelins', enemies: [{ creature: { id: 'jeune-gobelin' }, pos: { x: 22, y: 14 } }] },
      { id: 'souillee', enemies: [{ statblock: { type: 'statblock', char: {}, label: 'Mutant', traits: [{ id: 'corruption', arg: 'mineure' }] }, pos: { x: 22, y: 14 } }] },
    ],
  });
  return { ...s, encounters: s.encounters.map((e) => (e.id === 'gobelins' ? e : { ...e, adversaire: { id: 'adverse' } })) };
}

/** La partie lancée au départ : la Bande, douze héros au groupe, et les Candidats, douze héros en réserve. */
function composee(): PartieOuverte & { bande: string; candidats: string } {
  const depart = buildScene({ id: 'depart', label: 'Départ', size: [8, 8], terrain: 'herbe', heroStart: [2, 2], ambientLight: 'jour' });
  const o = ouvrirLeLancement(ENTREES, JEU, () => ({ party: ids(TAILLE, 'b').map((id) => heros(id, 45, ['epee-batarde'])), scene: depart, projet: null }), () => {});
  const { bande, candidats } = deuxCompagnies(o.partie.etat);
  for (const id of ids(TAILLE, 'c')) o.partie.etat().recruterLeHeros(engage(id), candidats);
  return { ...o, bande, candidats };
}

/** Les Blessures et la mort de chacun des `heros`, par id. */
const releves = (heros: readonly Combatant[]) => Object.fromEntries(heros.map((h) => [h.id, [h.wounds.current, !!h.dead]]));

describe('#5252 — une compagnie de héros tient le camp adverse', () => {
  it('deux compagnies de douze : toute la réserve adverse engagée en camp ennemi, puis chacun héros à sa place, ses relevés reportés et gardés par la sauvegarde', () => {
    const o = composee();
    const { partie } = o;
    const membres = ids(TAILLE, 'c');
    let texte: string;
    let fin: Record<string, unknown> = {};
    let attendus: Record<string, unknown> = {};
    try {
      const s0 = partie.etat();
      expect([s0.party.map((h) => h.id), effectifDeLaCompagnie(s0, o.bande).map((h) => h.id), effectifDeLaCompagnie(s0, o.candidats).map((h) => h.id)])
        .toEqual([ids(TAILLE, 'b'), ids(TAILLE, 'b'), ids(TAILLE, 'c')]);
      const avant = releves(herosPlaces(s0));
      const entree = partie.entrer({ scene: lisiere(), combat: { rencontre: 'bataille', adversaire: { compagnie: o.candidats, membres } } });
      const combattants = partie.etat().battle!.combatants;
      expect(membres.map((id) => combattants.find((c) => c.id === id)?.kind), 'un membre n’entre pas en camp ennemi').toEqual(membres.map(() => 'ennemi'));
      let acteursDeFin: (Combatant | undefined)[][] = [];
      const issue = jouerLaRencontre(o, [o.lancement, entree], { ecouter: () => {
        const e = partie.etat();
        if (!e.battle?.over) return;
        fin = releves(e.battle.combatants.filter((c) => c.id in avant));
        acteursDeFin = membres.map((id) => [actorIn(e, id), placeDuHeros(e, id)?.heros]);
      } });
      expect(issue.issue, 'la rencontre ne va pas à son issue').not.toBe('impasse');
      expect(acteursDeFin.length && acteursDeFin.every(([acteur, place]) => acteur !== undefined && acteur === place), 'après le report, un membre se lit ailleurs qu’à sa place (#4860)').toBe(true);
      const apres = partie.etat();
      expect(apres.battle).toBeNull();
      expect(Object.keys(fin).sort()).toEqual([...ids(TAILLE, 'b'), ...membres].sort());
      for (const prefixe of ['b', 'c'])
        expect(ids(TAILLE, prefixe).some((id) => JSON.stringify(fin[id]) !== JSON.stringify(avant[id])), `aucun relevé ne change chez « ${prefixe} »`).toBe(true);
      attendus = { ...avant, ...fin };
      expect(releves(herosPlaces(apres)), 'un relevé de combat ne revient pas à la place du héros').toEqual(attendus);
      texte = exporterLaSauvegarde(snapshotSave(apres, '2026-11-29T00:00:00.000Z', apres.catalogue.regles));
    } finally {
      partie.fermer();
    }
    const lue = lireSave(texte, JEU.formatDuContenu);
    if (typeof lue === 'string') throw new Error(`save refusée : ${lue}`);
    const { etat } = chargerLaSave(lue);
    expect([etat.party.map((h) => h.id), effectifDeLaCompagnie(etat, o.bande).map((h) => h.id), effectifDeLaCompagnie(etat, o.candidats).map((h) => h.id)])
      .toEqual([ids(TAILLE, 'b'), ids(TAILLE, 'b'), ids(TAILLE, 'c')]);
    const places = herosPlaces(etat);
    expect(places.map((h) => h.kind), 'un héros revient dans son camp de rencontre').toEqual(places.map(() => 'heros'));
    expect(new Set(places.map((h) => h.id)).size, 'un héros a deux places').toBe(2 * TAILLE);
    expect(releves(places)).toEqual(attendus);
  }, 60_000); // banc : vingt-quatre combattants en cadence auto, 9 s en local, plus de 15 s en CI (#5252)

  it('un héros adverse reste un Personnage : mourant, il dépense son Destin et revient vivant à sa réserve ; il passe ses Tests de fin de combat', () => {
    const o = composee();
    let save: SaveGame;
    try {
      save = snapshotSave(o.partie.etat(), '2026-11-29T00:00:00.000Z', o.partie.etat().catalogue.regles);
    } finally {
      o.partie.fermer();
    }
    // LDB 18 l.34 : Inconscient, 0 Blessure, plus de Blessures critiques que son Bonus d'Endurance.
    const mourant = { ...save.data, compagnies: save.data.compagnies!.map((c) => ({ ...c, reserve: c.reserve.map((m) => (m.heros.id === 'c1'
      ? { ...m, heros: { ...m.heros, wounds: { ...m.heros.wounds, current: 0 }, criticalWounds: limiteDeCritiques(m.heros) + 1, conditions: [...m.heros.conditions, { id: 'inconscient', value: 1 }] } } : m)) })) };
    const lue = lireSave(JSON.stringify({ ...save, data: mourant }), JEU.formatDuContenu);
    if (typeof lue === 'string') throw new Error(`save refusée : ${lue}`);
    const rouverte = ouvrirAuGroupe(ENTREES, JEU, () => {}, 0, chargerLaSave(lue).etat);
    const { partie } = rouverte;
    try {
      const destinAvant = effectifDeLaCompagnie(partie.etat(), o.candidats).find((h) => h.id === 'c1')!.fate!;
      expect(destinAvant, 'le membre n’a pas de Destin à dépenser').toBeGreaterThan(0);
      const entree = partie.entrer({ scene: lisiere(), combat: { rencontre: 'souillee', adversaire: { compagnie: o.candidats, membres: ['c1', 'c2'] } } });
      const issue = jouerLaRencontre(rouverte, [entree]);
      expect(issue.issue, 'la rencontre ne va pas à son issue').not.toBe('impasse');
      const c1 = effectifDeLaCompagnie(partie.etat(), o.candidats).find((h) => h.id === 'c1')!;
      expect([c1.fate, !!c1.dead], 'le membre mourant n’a pas joué son Destin').toEqual([destinAvant - 1, false]);
      // LDB 19 l.29 : chaque membre, Personnage, passe le Test d'exposition au mutant corrompu.
      const textes = partie.etat().journal.map((e) => (e.sorte === 'ligne' ? e.texte : null));
      const label = SPEC_SOURCES.exposureLevels.label('mineure');
      for (const id of ['c1', 'c2']) {
        const name = nomDe(effectifDeLaCompagnie(partie.etat(), o.candidats).find((h) => h.id === id)!);
        expect(textes.filter((x) => x === t('out.corruptExposureResist', { name, label }) || x === t('out.corruptExposureFail', { name, label })), `${id} ne passe pas son Test de fin de combat`).toHaveLength(1);
      }
    } finally {
      partie.fermer();
    }
  });

  it('chaque refus du verdict lève avant toute écriture', () => {
    const o = composee();
    const { partie } = o;
    const refuse = (combat: NonNullable<EntreeEnScene['combat']>, message: string) => {
      const avant = partie.etat();
      expect(() => partie.entrer({ scene: lisiere(), combat }), message).toThrow(message);
      expect(partie.etat(), `« ${message} » a écrit`).toBe(avant);
    };
    try {
      const nom = (id: string) => nomDe(effectifDeLaCompagnie(partie.etat(), o.candidats).find((h) => h.id === id)!);
      refuse({ rencontre: 'bataille' }, t('combat.refus.adversaireAttendu', { id: 'bataille' }));
      refuse({ rencontre: 'gobelins', adversaire: { compagnie: o.candidats, membres: ['c1'] } }, t('combat.refus.adversaireSansEmplacement', { id: 'gobelins' }));
      refuse({ rencontre: 'bataille', adversaire: { compagnie: 'inconnue', membres: ['c1'] } }, t('combat.refus.compagnieInconnue', { id: 'inconnue' }));
      refuse({ rencontre: 'bataille', adversaire: { compagnie: o.bande, membres: ['b1'] } }, t('combat.refus.compagnieDuGroupe', { nom: t('compagnie.duGroupe') }));
      refuse({ rencontre: 'bataille', adversaire: { compagnie: o.candidats, membres: [] } }, t('combat.refus.adversaireVide'));
      refuse({ rencontre: 'bataille', adversaire: { compagnie: o.candidats, membres: [...ids(TAILLE, 'c'), 'b1'] } }, t('combat.refus.adversaireTropNombreux', { n: TAILLE + 1, max: TAILLE }));
      refuse({ rencontre: 'bataille', adversaire: { compagnie: o.candidats, membres: ['b1'] } }, t('combat.refus.membreHorsReserve', { id: 'b1', compagnie: o.candidats }));
      refuse({ rencontre: 'bataille', adversaire: { compagnie: o.candidats, membres: ['c1', 'c1'] } }, t('combat.refus.membreEnDouble', { name: nom('c1') }));
    } finally {
      partie.fermer();
    }
  });

  it('un membre mort ne combat pas : la sauvegarde rechargée qui le porte, le refus lève avant toute écriture', () => {
    const o = composee();
    let save: SaveGame;
    try {
      save = snapshotSave(o.partie.etat(), '2026-11-29T00:00:00.000Z', o.partie.etat().catalogue.regles);
    } finally {
      o.partie.fermer();
    }
    const mort = { ...save.data, compagnies: save.data.compagnies!.map((c) => ({ ...c, reserve: c.reserve.map((m) => (m.heros.id === 'c1' ? { ...m, heros: { ...m.heros, dead: true } } : m)) })) };
    const lue = lireSave(JSON.stringify({ ...save, data: mort }), JEU.formatDuContenu);
    if (typeof lue === 'string') throw new Error(`save refusée : ${lue}`);
    const { partie } = ouvrirAuGroupe(ENTREES, JEU, () => {}, 0, chargerLaSave(lue).etat);
    try {
      const avant = partie.etat();
      const message = t('combat.refus.membreMort', { name: nomDe(effectifDeLaCompagnie(avant, o.candidats).find((h) => h.id === 'c1')!) });
      expect(() => partie.entrer({ scene: lisiere(), combat: { rencontre: 'bataille', adversaire: { compagnie: o.candidats, membres: ['c1', 'c2'] } } })).toThrow(message);
      expect(partie.etat()).toBe(avant);
    } finally {
      partie.fermer();
    }
  });
});
