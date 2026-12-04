/**
 * Banc du combat automatique à 15 contre 15 (#5098, #5203).
 * Rejouer depuis la racine avec `npx tsx scripts/test/banc-rencontre-auto.ts`.
 */
import { deepEqual, equal, ok } from 'node:assert/strict';
import { combattantDeTest } from '../../src/engine/combattantDeTest.testkit';
import { estUneVraieArme, recomputeLoadout } from '../../src/engine/items';
import type { CustomStatblock } from '../../src/engine/statblock';
import { ouvrirLeLancement } from '../../src/hote/partie';
import { jouerLaRencontre } from '../../src/hote/rencontre';
import { PLAFOND_DE_REPRISES } from '../../src/noyau/horlogeVirtuelle';
import { footprintN } from '../../src/noyau/index';
import { buildScene, type EncounterSpec } from '../../src/noyau/mapSpec';

const EFFECTIF = 15;

function mesurerLaBataille(graine: number): void {
  const groupe = Array.from({ length: EFFECTIF }, (_, i) => {
    const id = `h${i + 1}`;
    const combattant = combattantDeTest({
      id, label: id, kind: 'heros',
      characteristics: { 'capacite-de-combat': 60, 'capacite-de-tir': 60, endurance: 40, force: 40 },
      fate: 2,
      items: [{
        uid: `arme-${id}`, label: 'Épée de la bande', kind: 'melee', damage: { plusBF: true, flat: 5 },
        qualities: [], enc: 1, equipped: true,
      }],
    });
    recomputeLoadout(combattant);
    return combattant;
  });
  // Les adversaires utilisent le camp ennemi des rencontres et un statbloc humain. La compagnie relève de #5199.
  const statblock: CustomStatblock = {
    type: 'statblock',
    label: 'Brigand',
    char: { 'capacite-de-combat': 40, force: 40, endurance: 40, initiative: 30, agilite: 30, 'force-mentale': 30, M: 4, B: 12 },
    traits: [{ id: 'arme', value: 8 }],
  };
  const adversaires: EncounterSpec = {
    id: 'bataille',
    enemies: Array.from({ length: EFFECTIF }, (_, i) => ({ statblock, pos: { x: 7, y: i + 1 } })),
  };
  const o = ouvrirLeLancement({ graine, regles: {}, cadence: 'auto', desFixes: false }, { tailleDuGroupe: groupe.length, formatDuContenu: null, successionDuPatron: null, offreLesPretires: true, tientUneReserve: false, richesseDeDepartDeCompagnie: null, profilsDeCompagnie: {}, reglageDuTour: null, composition: { regles: {} } }, () => ({
    party: groupe,
    projet: null,
    combatDirect: adversaires.id,
    scene: buildScene({
      id: 'arene-bataille',
      label: 'Arène de bataille',
      size: [18, 18],
      terrain: 'herbe',
      heroStart: [2, 1],
      ambientLight: 'jour',
      encounters: [adversaires],
    }),
  }), () => {});
  try {
    const combattants = o.partie.etat().battle?.combatants ?? [];
    equal(combattants.length, 2 * EFFECTIF, 'effectif total');
    equal(combattants.filter((c) => c.kind === 'heros').length, EFFECTIF, 'effectif des héros');
    equal(combattants.filter((c) => c.kind === 'ennemi').length, EFFECTIF, 'effectif des ennemis');
    deepEqual(combattants.filter((c) => footprintN(c) !== 1).map((c) => c.id), [], 'empreintes hors d’une case');
    deepEqual(combattants.filter((c) => !c.weapons.some(estUneVraieArme)).map((c) => c.id), [], 'combattants sans arme');
    const places = combattants.flatMap(({ pos }) => pos ? [`${pos.x},${pos.y},${pos.z ?? 0}`] : []);
    equal(new Set(places).size, 2 * EFFECTIF, 'positions distinctes');

    let total = 0;
    let maximum = 0;
    const debut = performance.now();
    const resultat = jouerLaRencontre(o, [o.lancement], { surVidage: (reprises) => {
      total += reprises;
      maximum = Math.max(maximum, reprises);
    } });
    const duree = performance.now() - debut;
    ok(resultat.issue !== 'impasse', `graine ${graine} en impasse sur ${resultat.issue === 'impasse' ? resultat.fenetre : ''}`);
    const apres = o.partie.etat();
    deepEqual([apres.battle, apres.mode, apres.pendingVictory], [null, 'exploration', null], 'rencontre close');
    ok(maximum > 0 && maximum < PLAFOND_DE_REPRISES, `graine ${graine}, maximum par jouer ${maximum}/${PLAFOND_DE_REPRISES}`);
    console.info(`[banc 15 contre 15] graine ${graine} · ${resultat.issue} · ${duree.toFixed(0)} ms · ${total} reprises · maximum par jouer ${maximum}/${PLAFOND_DE_REPRISES}`);
  } finally {
    o.partie.fermer();
  }
}

for (const graine of [1, 2, 3]) mesurerLaBataille(graine);
