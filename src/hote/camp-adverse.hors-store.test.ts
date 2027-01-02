/**
 * UNE COMPAGNIE DE HÉROS TIENT LE CAMP ADVERSE (#5252, D3 de #5199) : l'hôte fait entrer le groupe dans une scène dont la
 * rencontre déclare un adversaire ancré à un point d'entrée, et nomme la compagnie qui le tient et ses membres
 * (`Partie.entrer`). Ses membres combattent en camp ennemi, menés par l'IA, jusqu'à l'issue (`jouerLaRencontre`) ; chaque
 * héros revient à SA place, groupe ou réserve, héros, ses relevés reportés, et la sauvegarde rechargée les garde. Chaque
 * refus du verdict (`refusDeLancerLeCombat`) n'écrit rien. Un membre reste un Personnage (arbitrage du 2026-11-29 au
 * ticket) : il dépense son Destin et passe ses Tests de fin de combat.
 */
import type { EntreeDuJournal } from '../engine/journal';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import { refusDeLancerLeCombat } from '../noyau/effets/refus';
import { stepPrecision } from '../noyau/libellesDeJet';
import { dataLabel } from '../data/schemas/dataLabel';
import { describe, it, expect } from 'vitest';
import { compagnieParId } from '../noyau/compagnies';
import type { ProfilDeCompagnie } from '../noyau/profilsDeCompagnie';
import { ouvrirLeLancement, tenueDesJetons, type PartieOuverte } from './partie';
import { rouvrirParLeJeu } from './sauvegardes.testkit';
import { jouerLaRencontre } from './rencontre';
import { herosMefiant } from '../noyau/herosDeRencontre.testkit';
import { buildScene } from '../noyau/mapSpec';
import type { Combatant, Scene } from '../noyau/index';
import type { EntreeEnScene } from '../noyau/lancementDeScenario';
import { chargerLaSave, exporterLaSauvegarde, lireSave, snapshotSave } from '../noyau/persistance/save';
import { type SaveGame } from '../noyau/persistance/formeDeLaSave';
import { deuxCompagnies } from '../noyau/compagnies.testkit';
import { effectifDeLaCompagnie, herosPlaces, placeDuHeros } from '../noyau/compagnies';
import { actorIn } from '../noyau/monde/combatants';
import { SANS_DEROUTE } from '../noyau/banc.testkit';
import { engage } from '../noyau/creation/engagement.testkit';
import { nomDe } from '../engine/nom';
import { t } from '../i18n';
import { humanizeRefus } from '../noyau/codex/refus';
import { libelleDeSpecSource } from '../data/schemas/catalogue/libelles';
import { limiteDeCritiques } from '../engine/poseDesEtats';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { chebyshev } from '../engine/grid';
import { tableTotale } from '../lib/tableTotale';
import { lancementDuProjet } from '../noyau/lancementDeScenario';
import { emptyNarratif } from '../noyau/monde/campaignNarratif';
import type { WorldMap } from '../noyau/worldMap';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';

const ENTREES = { graine: 7, regles: SANS_DEROUTE, cadence: 'auto', desFixes: false } as const;
const TAILLE = 6;
/** Le jeu ouvert, qui écrit et relit ses sauvegardes : six héros au groupe, sans format de contenu. */
const JEU = { id: 'jeu-du-camp-adverse', tailleDuGroupe: TAILLE, formatDuContenu: null, successionDuPatron: null, offreLesPretires: true, richesseDeDepartDeCompagnie: null, profilsDeCompagnie: {}, reglageDuTour: null, composition: { regles: {} } } as const;
/** Le profil des compagnies que l'IA pilote, sans recrue pendant le test. */
const PILOTES: ProfilDeCompagnie = {
  effectif: 1, recrues: [{ carriere: 'soldat', budget: { px: 0, argent: { gold: 0, silver: 0, brass: 0 } } }],
  periode: 10_000_000, recompense: { bareme: 'seance/bonne' },
};
const ids = (n: number, prefixe: string) => Array.from({ length: n }, (_, i) => `${prefixe}${i + 1}`);

/** La lisière en plein jour : les rencontres `bataille` et `souillee`, dont l'adversaire s'ancre au point d'entrée
 *  `adverse`, la seconde avec un mutant corrompu qui tient plus d'un round, et la rencontre `gobelins`, sans adversaire. */
function lisiere(): Scene {
  const adversaire = { id: 'adverse' };
  return buildScene({
    id: 'lisiere', label: 'Lisière', size: [24, 16], terrain: 'herbe', heroStart: [3, 2], ambientLight: 'jour',
    entryPoints: { adverse: [20, 2] },
    encounters: [
      { id: 'bataille', adversaire },
      { id: 'gobelins', enemies: [{ creature: { id: 'jeune-gobelin' }, pos: { x: 22, y: 14 } }] },
      { id: 'souillee', adversaire, enemies: [{ statblock: { type: 'statblock', char: { B: 200 }, label: 'Mutant', traits: [{ id: 'corruption', arg: 'mineure' }] }, pos: { x: 22, y: 14 } }] },
    ],
  });
}

/** La partie lancée au départ : la Bande, six héros au groupe, et les Candidats, six héros en réserve. */
function composee(): PartieOuverte & { bande: string; candidats: string } {
  const depart = buildScene({ id: 'depart', label: 'Départ', size: [8, 8], terrain: 'herbe', heroStart: [2, 2], ambientLight: 'jour' });
  const o = ouvrirLeLancement(ENTREES, JEU, () => ({ party: ids(TAILLE, 'b').map((id) => herosMefiant(id, 45, ['epee-batarde'])), scene: depart, projet: null }), () => {});
  const { bande, candidats } = deuxCompagnies(o.partie.etat);
  for (const id of ids(TAILLE, 'c')) o.partie.etat().recruterLeHeros(engage(id), candidats);
  return { ...o, bande, candidats };
}

/** Les Blessures et la mort de chacun des `heros`, par id. */
const releves = (heros: readonly Combatant[]) => Object.fromEntries(heros.map((h) => [h.id, [h.wounds.current, !!h.dead]]));

describe('#5252 — une compagnie de héros tient le camp adverse', () => {
  it('deux compagnies de six : toute la réserve adverse engagée en camp ennemi, puis chacun héros à sa place, ses relevés reportés et gardés par la sauvegarde', () => {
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
      const entree = partie.entrer({ scene: lisiere(), combat: { rencontre: 'bataille', camps: { adverses: [[{ compagnie: o.candidats, membres }]] } } });
      const combattants = partie.etat().battle!.combatants;
      expect(membres.map((id) => combattants.find((c) => c.id === id)?.camp), 'un membre n’entre pas en camp ennemi').toEqual(membres.map(() => 'ennemis'));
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
      texte = exporterLaSauvegarde(snapshotSave(apres, '2026-11-29T00:00:00.000Z'));
    } finally {
      partie.fermer();
    }
    const lue = lireSave(texte, JEU.formatDuContenu);
    if (typeof lue === 'string') throw new Error(`save refusée : ${lue}`);
    const { etat } = chargerLaSave(lue);
    expect([etat.party.map((h) => h.id), effectifDeLaCompagnie(etat, o.bande).map((h) => h.id), effectifDeLaCompagnie(etat, o.candidats).map((h) => h.id)])
      .toEqual([ids(TAILLE, 'b'), ids(TAILLE, 'b'), ids(TAILLE, 'c')]);
    const places = herosPlaces(etat);
    expect(places.map((h) => h.camp), 'un héros revient dans son camp de rencontre').toEqual(places.map(() => 'groupe'));
    expect(new Set(places.map((h) => h.id)).size, 'un héros a deux places').toBe(2 * TAILLE);
    expect(releves(places)).toEqual(attendus);
  }, 60_000);

  it('un héros adverse reste un Personnage : mourant, il dépense son Destin et revient vivant à sa réserve ; il passe ses Tests de fin de combat', () => {
    const o = composee();
    let save: SaveGame;
    try {
      save = snapshotSave(o.partie.etat(), '2026-11-29T00:00:00.000Z');
    } finally {
      o.partie.fermer();
    }
    // LDB 18 l.34 : Inconscient, 0 Blessure, plus de Blessures critiques que son Bonus d'Endurance.
    const mourant = { ...save.data, compagnies: save.data.compagnies!.map((c) => ({ ...c, reserve: c.reserve.map((m) => (m.heros.id === 'c1'
      ? { ...m, heros: { ...m.heros, wounds: { ...m.heros.wounds, current: 0 }, criticalWounds: limiteDeCritiques(m.heros) + 1, conditions: [...m.heros.conditions, { id: 'inconscient', value: 1 }] } } : m)) })) };
    const rouverte = rouvrirParLeJeu(JEU, { ...save, data: mourant }, ENTREES);
    const { partie } = rouverte;
    try {
      const destinAvant = effectifDeLaCompagnie(partie.etat(), o.candidats).find((h) => h.id === 'c1')!.fate!;
      expect(destinAvant, 'le membre n’a pas de Destin à dépenser').toBeGreaterThan(0);
      const entree = partie.entrer({ scene: lisiere(), combat: { rencontre: 'souillee', camps: { adverses: [[{ compagnie: o.candidats, membres: ['c1', 'c2', 'c3', 'c4', 'c5'] }]] } } });
      // Le journal de combat, seule surface de la bande de fin de combat jouée d'office, se lit tant que le combat est ouvert.
      const journalDeCombat = new Map<string, EntreeDuJournal>();
      const issue = jouerLaRencontre(rouverte, [entree], { ecouter: () => { for (const e of partie.etat().battle?.log ?? []) journalDeCombat.set(JSON.stringify(e.entree), e.entree); } });
      expect(issue.issue, 'la rencontre ne va pas à son issue').not.toBe('impasse');
      const c1 = effectifDeLaCompagnie(partie.etat(), o.candidats).find((h) => h.id === 'c1')!;
      expect([c1.fate, !!c1.dead], 'le membre mourant n’a pas joué son Destin').toEqual([destinAvant - 1, false]);
      // LDB 19 l.29 : chaque membre, Personnage, passe le Test d'exposition au mutant corrompu.
      const label = libelleDeSpecSource('exposureLevels', 'mineure', partie.etat().catalogue);
      const tests = [...journalDeCombat.values()].flatMap((e) => (e.sorte === 'jet' && 'teste' in e.camp.sujet && e.camp.sujet.precision?.libelle === stepPrecision(t('step.expoCorruption'), dataLabel(label)) ? [e.camp.nom] : []));
      // Le journal tait le nom d'un adversaire hors de vue : chacun des cinq se compte hors des noms de la bande.
      const bande = new Set<unknown>(effectifDeLaCompagnie(partie.etat(), o.bande).map(nomDe));
      expect(tests.filter((nom) => !bande.has(nom)), 'un membre adverse ne passe pas son Test d’exposition de fin de combat').toHaveLength(5);
    } finally {
      partie.fermer();
    }
  });

  it('chaque refus du verdict lève avant toute écriture', () => {
    const o = composee();
    const { partie } = o;
    const refuse = (combat: NonNullable<EntreeEnScene['combat']>, raison: RaisonDuRefus) => {
      const avant = partie.etat();
      expect(refusDeLancerLeCombat({ ...avant, scene: lisiere() }, combat.rencontre, combat.camps), raison.motif).toEqual(raison);
      expect(() => partie.entrer({ scene: lisiere(), combat }), raison.motif).toThrow(humanizeRefus(raison));
      expect(partie.etat(), `« ${raison.motif} » a écrit`).toBe(avant);
    };
    try {
      const nom = (id: string) => nomDe(effectifDeLaCompagnie(partie.etat(), o.candidats).find((h) => h.id === id)!);
      const nomDeLaCompagnie = (id: string) => dataLabel(compagnieParId(partie.etat(), id)!.label);
      refuse({ rencontre: 'absente' }, { motif: 'rencontreInconnue', id: 'absente' });
      refuse({ rencontre: 'bataille' }, { motif: 'adversaireAttendu', id: 'bataille' });
      refuse({ rencontre: 'gobelins', camps: { adverses: [[{ compagnie: o.candidats, membres: ['c1'] }]] } }, { motif: 'adversaireSansEmplacement', id: 'gobelins' });
      refuse({ rencontre: 'bataille', camps: { adverses: [[{ compagnie: 'inconnue', membres: ['c1'] }]] } }, { motif: 'compagnieInconnue', id: 'inconnue' });
      refuse({ rencontre: 'bataille', camps: { adverses: [[{ compagnie: o.bande, membres: ['b1'] }]] } }, { motif: 'compagnieEnDouble', qui: nomDeLaCompagnie(o.bande) });
      refuse({ rencontre: 'bataille', camps: { adverses: [[{ compagnie: o.candidats, membres: [] }]] } }, { motif: 'compagnieSansMembre', qui: nomDeLaCompagnie(o.candidats) });
      refuse({ rencontre: 'bataille', camps: { adverses: [[]] } }, { motif: 'campSansCompagnie' });
      refuse({ rencontre: 'bataille', camps: { groupe: [{ compagnie: o.candidats, membres: ['c1'] }], adverses: [[{ compagnie: o.candidats, membres: ['c2'] }]] } }, { motif: 'groupeEngage' });
      refuse({ rencontre: 'bataille', camps: { adverses: [[{ compagnie: o.candidats, membres: ['c1'] }, { compagnie: o.candidats, membres: ['c2'] }]] } }, { motif: 'compagnieEnDouble', qui: nomDeLaCompagnie(o.candidats) });
      refuse({ rencontre: 'bataille', camps: { adverses: [[{ compagnie: o.candidats, membres: [...ids(TAILLE, 'c'), 'b1'] }]] } }, { motif: 'adversaireTropNombreux', engages: TAILLE + 1, max: TAILLE });
      refuse({ rencontre: 'bataille', camps: { adverses: [[{ compagnie: o.candidats, membres: ['b1'] }]] } }, { motif: 'membreHorsReserve', id: 'b1', compagnie: o.candidats });
      refuse({ rencontre: 'bataille', camps: { adverses: [[{ compagnie: o.candidats, membres: ['c1', 'c1'] }]] } }, { motif: 'membreEnDouble', qui: nom('c1') });
    } finally {
      partie.fermer();
    }
  });

  it('un membre mort ne combat pas : la sauvegarde rechargée qui le porte, le refus lève avant toute écriture', () => {
    const o = composee();
    let save: SaveGame;
    try {
      save = snapshotSave(o.partie.etat(), '2026-11-29T00:00:00.000Z');
    } finally {
      o.partie.fermer();
    }
    const mort = { ...save.data, compagnies: save.data.compagnies!.map((c) => ({ ...c, reserve: c.reserve.map((m) => (m.heros.id === 'c1' ? { ...m, heros: { ...m.heros, dead: true } } : m)) })) };
    const { partie } = rouvrirParLeJeu(JEU, { ...save, data: mort }, ENTREES);
    try {
      const avant = partie.etat();
      const combat = { rencontre: 'bataille', camps: { adverses: [[{ compagnie: o.candidats, membres: ['c1', 'c2'] }]] } };
      const raison: RaisonDuRefus = { motif: 'membreMort', qui: nomDe(effectifDeLaCompagnie(avant, o.candidats).find((h) => h.id === 'c1')!) };
      expect(refusDeLancerLeCombat({ ...avant, scene: lisiere() }, combat.rencontre, combat.camps)).toEqual(raison);
      expect(() => partie.entrer({ scene: lisiere(), combat })).toThrow(humanizeRefus(raison));
      expect(partie.etat()).toBe(avant);
    } finally {
      partie.fermer();
    }
  });
  it('deux camps de compagnies que l’IA pilote, le groupe engagé vide : chacun formé de sa réserve, l’issue lue au camp du groupe, aucun butin distribué', () => {
    const depart = buildScene({ id: 'depart', label: 'Départ', size: [8, 8], terrain: 'herbe', heroStart: [2, 2], ambientLight: 'jour' });
    const { partie } = ouvrirLeLancement(ENTREES, { ...JEU, profilsDeCompagnie: { pilotes: PILOTES } }, () => ({ party: [], scene: depart, projet: null }), () => {});
    try {
      const creer = (label: string, membres: string[]) => {
        partie.etat().creerLaCompagnie(label, 'pilotes');
        const { compagnies } = partie.etat();
        const id = compagnies[compagnies.length - 1].id;
        for (const m of membres) partie.etat().recruterLeHeros(engage(m), id);
        return { compagnie: id, membres };
      };
      const fort = creer('Forts', ids(5, 'f'));
      const faible = creer('Faibles', ids(1, 'x'));
      const objets = (id: string) => structuredClone(placeDuHeros(partie.etat(), id)!.heros.items);
      const avant = objets('x1');
      const entree = partie.entrer({ scene: lisiere(), combat: { rencontre: 'bataille', camps: { groupe: [fort], adverses: [[faible]] } } });
      const camps = Object.fromEntries(partie.etat().battle!.combatants.map((c) => [c.id, c.camp]));
      expect(camps, 'chaque camp de sa réserve').toEqual({ ...tableTotale(fort.membres, () => 'groupe'), x1: 'ennemis' });
      const issue = jouerLaRencontre({ partie, jetons: tenueDesJetons(partie) }, [entree]);
      expect(issue.issue, 'l’issue au camp du groupe').toBe('victoire');
      const apres = partie.etat();
      expect([apres.party, apres.battle, apres.pendingVictory], 'sans groupe engagé, rien ne lui va').toEqual([[], null, null]);
      expect(objets('x1'), 'le vaincu garde ce qu’il porte').toEqual(avant);
      expect(compagnieParId(apres, faible.compagnie)!.reserve.map((m) => m.heros.id), 'chacun revient à sa réserve').toEqual(faible.membres);
    } finally {
      partie.fermer();
    }
  });

  it('sous un camp du groupe nommé : chaque compagnie au lieu de la première nommée, celle du groupe refusée au camp adverse (MyEdO/game#5221), aucune dans les deux camps ; le groupe formé au départ de la scène, l’adverse à l’ancre', () => {
    const [ICI, AILLEURS] = ['ici', 'ailleurs'].map((id) => lieuDeTest(`camps-${id}`));
    const scene = lisiere();
    const carte: WorldMap = { id: 'carte-des-camps', label: 'Carte des camps', routes: [], places: [ICI, AILLEURS].map((id, i) => ({ id, label: id, pos: { x: i * 10, y: 0 }, scene: { id: scene.id } })) };
    const { partie } = ouvrirLeLancement(ENTREES, { ...JEU, profilsDeCompagnie: { pilotes: PILOTES } }, () => lancementDuProjet({ scenes: [scene], worldMap: carte, narratif: emptyNarratif() }, [], scene.id, null), () => {});
    try {
      const creer = (label: string, membres: string[], lieu: string) => {
        partie.etat().creerLaCompagnie(label, 'pilotes');
        const { compagnies } = partie.etat();
        const id = compagnies[compagnies.length - 1].id;
        for (const m of membres) partie.etat().recruterLeHeros(engage(m), id);
        partie.jouerLeFlowDeScene({ flow: { kind: 'effet', effet: { type: 'ops', ops: [{ op: 'deplacerCompagnie', compagnie: { id }, vers: { lieu: { id: lieu } } } as GameOp] } } });
        return { compagnie: id, membres };
      };
      const fort = creer('Forts', ids(2, 'f'), ICI);
      const faible = creer('Faibles', ids(1, 'x'), ICI);
      const loin = creer('Lointains', ids(1, 'l'), AILLEURS);
      const refuse = (camps: NonNullable<EntreeEnScene['combat']>['camps'], raison: RaisonDuRefus) => {
        const avant = partie.etat();
        expect(refusDeLancerLeCombat({ ...avant, scene: lisiere() }, 'bataille', camps), raison.motif).toEqual(raison);
        expect(() => partie.entrer({ scene: lisiere(), combat: { rencontre: 'bataille', camps } }), raison.motif).toThrow(humanizeRefus(raison));
        expect(partie.etat(), `« ${raison.motif} » a écrit`).toBe(avant);
      };
      const nomDeLaCompagnie = (id: string) => dataLabel(compagnieParId(partie.etat(), id)!.label);
      refuse({ groupe: [fort], adverses: [[loin]] }, { motif: 'compagnieAilleurs', qui: nomDeLaCompagnie(loin.compagnie) });
      refuse({ groupe: [loin], adverses: [[fort]] }, { motif: 'compagnieAilleurs', qui: nomDeLaCompagnie(fort.compagnie) });
      refuse({ groupe: [{ compagnie: fort.compagnie, membres: ['f1'] }], adverses: [[{ compagnie: fort.compagnie, membres: ['f2'] }]] }, { motif: 'compagnieEnDouble', qui: nomDeLaCompagnie(fort.compagnie) });
      const groupe = partie.etat().compagnieDuGroupe;
      refuse({ groupe: [fort], adverses: [[{ compagnie: groupe, membres: [] }]] }, { motif: 'compagnieSansMembre', qui: nomDeLaCompagnie(groupe) });
      partie.entrer({ scene: lisiere(), combat: { rencontre: 'bataille', camps: { groupe: [fort], adverses: [[faible]] } } });
      const { battle, partyPos } = partie.etat();
      const ancre = scene.entryPoints!.adverse;
      const formes = battle!.combatants.map((c) => [c.id, c.camp, chebyshev(c.pos!, partyPos) < chebyshev(c.pos!, ancre) ? 'depart' : 'ancre']);
      expect(formes, 'le camp du groupe au départ de la scène, l’adverse à l’ancre').toEqual([['f1', 'groupe', 'depart'], ['f2', 'groupe', 'depart'], ['x1', 'ennemis', 'ancre']]);
    } finally {
      partie.fermer();
    }
  });
});
