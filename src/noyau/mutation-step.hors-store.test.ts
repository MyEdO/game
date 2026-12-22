import { describe, it, expect, beforeEach } from 'vitest';
import { capterLesEntrees, ouvrirLeBanc, type Banc } from './banc.testkit';
import { applyMutation, gainCorruption, mutationTableIdFor } from './corruptionFlow';
import { bonus, effectiveChar } from '../engine/characteristics';
import { stepInteraction, rollTableStep, tableStepDef } from './cascade';
import { seedBattleRng, battleRng } from './battleRng';
import { makeRNG, d100 } from '../engine/dice';
import { deDeLaTableTiree } from '../engine/tables';
import {
  mutationKindFor, attachMutation, mutationLimitExceeded, corruptionThresholdExceeded,
} from '../engine/corruption';
import {
  mutationTableIds, mutationAt, mutationSubTableFor, mutationTableDie, mutationTableRows, rollMutation, natureDeMutationDe,
} from '../data/schemas/catalogue/mutations';
import { catalogueDeCorruption, LIVRE_DE_CORRUPTION } from './corruption.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { setDesFixes, desFixes } from '../engine/fixedDie';
import { canFixDie } from './netOwnership';
import { draineCascade } from './cascade.testkit';
import type { Combatant } from '../engine/types';
import { desEnSuite } from '../engine/dice.testkit';
import { entreeDeFait } from '../engine/faits';
import { campOf } from '../engine/relations';
import { applyOps } from '../engine/ops';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { brancherLeCatalogue, catalogueBranche } from '../engine/policy';
import { redigerLEntree } from '../hote/journal';

let banc: Banc;
beforeEach(() => {
  banc = ouvrirLeBanc();
  banc.setState({ catalogue: catalogueDeCorruption() });
});
const cat = () => banc.getState().catalogue;

/**
 * MUTATION de Corruption en étapes à TABLE (#942 L5) — les TROIS tirages de la dissolution
 * (LDB 19 l.73-83 : « effectuez un lancer de pourcentage et reportez-vous au tableau qui suit pour définir si
 * c'est votre corps ou votre esprit qui va renaître », puis le Tableau de Corruption, puis la
 * sous-table « Tête bestiale » EDOC 12) passent par le résolveur d'étape UNIQUE (`rollTableStep`) et
 * se CHAÎNENT par insertion. Le lookup mécanique reste au moteur (`mutationKindFor` / `mutationAt`).
 *
 * Les étapes sont POUSSÉES INCONDITIONNELLEMENT (#1426) : ni l'option « Dés fixés » ni le siège
 * n'entrent dans leur DÉCLARATION. Ce que le socle en fait est SA politique (`cascade.poserLeCurseur` :
 * fenêtre pour qui tient la victime, résolution d'office sinon), et l'option n'ajoute que la POSE du
 * dé. Le flux d'aléa, lui, ne bouge pas (sonde différentielle ci-dessous).
 */

const HUMAIN = 'humains-reiklander';

function heroSolo(speciesId = HUMAIN): Combatant {
  const h = combattantDeTest({ id: 'heros', kind: 'heros', species: speciesId, label: 'H' });
  h.corruption = 6;
  banc.setState({ battle: null, party: [h], pendingCascade: null, suspendedCascades: [] });
  return banc.getState().party[0];
}

/** Le chemin d'AVANT (référence de la sonde) : d100 de nature, puis `rollMutation` (qui tire son d100
 *  et redescend seul dans la sous-table), puis l'attache. */
function cheminAvant(hero: Combatant, seed: number) {
  seedBattleRng(seed);
  const rng = battleRng();
  const kindRoll = d100(rng);
  const kind = mutationKindFor(hero.species, kindRoll, cat());
  const m = rollMutation(mutationTableIdFor(kind, undefined, cat()), rng, undefined, cat());
  const clone = structuredClone(hero);
  attachMutation(clone, m, rng, cat());
  return { kindRoll, kind, m, suivant: d100(rng), clone };
}

describe('Mutation — les trois tirages en étapes à table (#942 L5)', () => {
  beforeEach(() => {
    banc.setState({ battle: null, pendingCascade: null, suspendedCascades: [] });
  });

  it('SENTINELLE : le fichier démarre option « Dés fixés » ÉTEINTE (aucune fuite d’un autre fichier)', () => {
    expect(desFixes()).toBe(false);
  });

  it('registre : une entrée par table du catalogue, lignes projetées de la DONNÉE (par référence)', () => {
    expect(mutationTableIds(cat()).length).toBeGreaterThan(0);
    for (const id of mutationTableIds(cat())) {
      const def = tableStepDef(id, cat())!;
      expect(def, `table « ${id} » non enregistrée`).toBeDefined();
      expect(def.rows).toBe(mutationTableRows(id, cat())); // par RÉFÉRENCE : zéro duplication de fourchettes
      expect(def.die).toEqual(mutationTableDie(id, cat())); // le dé de la DONNÉE (`die`)
      // La ligne d'affichage est le libellé de la mutation atteinte par le dé (lookup moteur).
      const row = def.rows[0];
      expect(def.lines(row.min)[0]).toBe(mutationAt(id, row.min, cat()).label);
    }
  });

  it('registre : une table « corps ou esprit » par document de mutation-nature.json, à son dé, et son dé concorde avec le lookup moteur (LDB 19 l.76-81)', () => {
    for (const doc of LIVRE_DE_CORRUPTION['mutation-nature.json']) {
      const def = tableStepDef(doc.id, cat())!;
      expect(def, `document « ${doc.id} » sans table de nature`).toBeDefined();
      expect(def.rows).toBe(doc.entries); // les lignes du tableau sont celles de la DONNÉE, par référence
      expect(def.die).toEqual(deDeLaTableTiree(doc));
    }
    // Chaque espèce tire au document de sa race (`refChar`).
    for (const sp of LIVRE_DE_CORRUPTION['species.json']) expect(natureDeMutationDe(sp.id, cat()).race, sp.id).toBe(sp.refChar);
    // Sur TOUT le dé et pour chaque race, l'id de ligne EST la nature du moteur.
    for (const sp of ['hauts-elfes', 'nains', 'halflings', 'ogres', 'gnomes', HUMAIN]) {
      const doc = natureDeMutationDe(sp, cat());
      const decl = { tableId: doc.id };
      for (let die = 1; die <= 100; die++) {
        expect(rollTableStep({ ...decl, forcedRoll: die }, makeRNG(1), { get: banc.getState }).id, `${sp} @${die}`).toBe(mutationKindFor(sp, die, cat()));
      }
    }
  });

  it('le dé de l’étape de nature est celui du document passé au flux (#1667)', () => {
    const hero = heroSolo('nains');
    const doc = natureDeMutationDe(hero.species, cat());
    const d10 = { ...doc, die: { n: 1, sides: 10 }, entries: [{ id: 'mentale' as const, min: 1, max: 10 }] };
    banc.setState({ catalogue: catalogueDeCorruption({ 'mutation-nature.json': [d10] }) });
    applyMutation(banc.getState, banc.setState, hero);
    const nature = banc.getState().pendingCascade!.participants[0];
    expect(nature.table).toMatchObject({ tableId: doc.id });
    const naturels = Array.from({ length: 40 }, (_, s) => rollTableStep(nature.table!, makeRNG(s + 1), { get: banc.getState }).roll);
    expect(Math.max(...naturels)).toBeLessThanOrEqual(10);
    expect(Math.min(...naturels)).toBeGreaterThanOrEqual(1);
  });

  it('la famille relit le dé et l’identité du document du nouveau catalogue (#1667)', () => {
    const doc = natureDeMutationDe('nains', cat());
    const avant = tableStepDef(doc.id, cat())!.die;
    const d10 = { ...doc, id: 'nature-neuve', die: { n: 1, sides: 10 }, entries: [{ id: 'mentale' as const, min: 1, max: 10 }] };
    banc.setState({ catalogue: catalogueDeCorruption({ 'mutation-nature.json': [d10] }) });
    expect([avant, tableStepDef(d10.id, cat())?.die]).toEqual([{ n: 1, sides: 100 }, { n: 1, sides: 10 }]);
    expect(tableStepDef(doc.id, cat())).toBeUndefined();
  });

  it('`rollMutation` : le dé INJECTÉ résout la table de PREMIER niveau et s’ARRÊTE avant la sous-table', () => {
    // « Tête bestiale » (EDOC 12) : la ligne PORTE une sous-table alignée.
    const ligne = mutationTableRows('edoc-phys-khorne', cat()).find((r) => r.id === 'tete-bestiale')!;
    const premier = makeRNG(9).int(1, 100); // le flux reste INTACT : aucun dé consommé par un dé posé
    const rng = makeRNG(9);
    const m = rollMutation('edoc-phys-khorne', rng, ligne.min, cat());
    expect(m.id).toBe('tete-bestiale'); // ARRÊT : la sous-table n'a PAS été ré-tirée d'office
    expect(m.roll).toBe(ligne.min);
    expect(d100(rng), 'un dé a été consommé malgré le dé posé').toBe(premier);
    // Le SECOND tirage est injectable à son tour → la descente est pilotable niveau par niveau.
    const sub = mutationSubTableFor('edoc-phys-khorne', m, cat())!;
    expect(sub).toBe('edoc-tete-bestiale-khorne');
    const feuille = rollMutation(sub, makeRNG(3), 1, cat());
    expect(feuille.id).toBe(mutationAt(sub, 1, cat()).id);
    expect(mutationSubTableFor(sub, feuille, cat())).toBeNull();
    // Sans dé posé, la descente automatique reste celle d'avant (sous-table ré-tirée dans la foulée).
    expect(rollMutation('edoc-phys-khorne', scripted([ligne.min, 1]), undefined, cat()).id).toBe(mutationAt(sub, 1, cat()).id);
  });

  it('SONDE DIFFÉRENTIELLE (option ÉTEINTE) : même mutation, mêmes effets ET même flux RNG qu’avant', () => {
    for (const sp of [HUMAIN, 'nains', 'hauts-elfes']) {
      for (let seed = 1; seed <= 12; seed++) {
        const hero = heroSolo(sp);
        const ref = cheminAvant(hero, seed);
        seedBattleRng(seed);
        applyMutation(banc.getState, banc.setState, hero);
        draineCascade(banc.getState); // les trois dés tombent au RANG de leur étape, dans le même ordre
        const apres = d100(battleRng()); // dé SUIVANT → mesure la consommation exacte du flux
        expect(hero.mutations?.length, `${sp}/${seed}`).toBe(1);
        expect(hero.mutations![0].id, `${sp}/${seed} : mutation différente`).toBe(ref.m.id);
        expect(hero.mutations![0].roll, `${sp}/${seed} : dé de table différent`).toBe(ref.m.roll);
        expect(apres, `${sp}/${seed} : le flux RNG a été décalé`).toBe(ref.suivant);
        expect(hero.traits?.length ?? 0).toBe(ref.clone.traits?.length ?? 0);
      }
    }
  });

  it('option ÉTEINTE : les étapes sont LÀ quand même — aucun dé posable, et la mutation tombe en les jouant', () => {
    const hero = heroSolo();
    seedBattleRng(5);
    const lines = applyMutation(banc.getState, banc.setState, hero);
    expect(lines.map((e) => (e.sorte === 'fait' ? e.fait.genre : e.sorte)), 'seul le débit se dit avant que le dernier dé ne tombe').toEqual(['corruption']);
    const nature = banc.getState().pendingCascade!.participants[0];
    expect(nature.kind).toBe('mutationNature');
    expect(stepInteraction(nature)).toBe('table');
    expect(canFixDie(banc.getState(), hero.id), 'option ÉTEINTE : la pose n’est pas offerte').toBe(false);
    expect(hero.mutations ?? []).toHaveLength(0);
    // La séquence jouée dénoue : nature → table → mutation attachée + révélation (#942 L8 : la
    // révélation n'est pas une file parallèle, c'est une étape d'AFFICHAGE de la même séquence).
    const j0 = banc.getState().journal.length;
    const kinds = draineCascade(banc.getState);
    expect(kinds.slice(0, 2)).toEqual(['mutationNature', 'mutationTable']);
    expect(banc.getState().party[0].mutations?.length).toBe(1);
    expect(kinds).toContain('mutation');
    // LDB 19 l.76 : la mutation acquise se dit par son seul fait, aucune ligne ne la nomme.
    const journal = banc.getState().journal.slice(j0);
    const mutation = banc.getState().party[0].mutations![0];
    expect(journal.flatMap((e) => (e.sorte === 'fait' && e.fait.genre === 'mutation' ? [e.fait] : []))).toEqual([{ genre: 'mutation', cible: hero.id, camp: 'groupe', id: mutation.id, valeur: 1 }]);
    expect(journal.filter((e) => e.sorte === 'ligne' && e.texte.includes(mutation.label))).toEqual([]);
  });

  it('une race sans document est refusée avant le débit de Corruption', () => {
    const hero = heroSolo();
    hero.species = 'race-sans-tableau';
    expect(() => applyMutation(banc.getState, banc.setState, hero)).toThrow(
      '[document de la nature de la mutation pour la race] « race-sans-tableau »',
    );
    expect(hero.corruption).toBe(6);
    expect(banc.getState().pendingCascade).toBeNull();
  });

  it('option ACTIVE + victime contrôlée : étape de NATURE non résolue, AUCUNE mutation attachée', () => {
    const hero = heroSolo();
    setDesFixes(true);
    const lines = applyMutation(banc.getState, banc.setState, hero);
    expect(lines.map((e) => (e.sorte === 'fait' ? e.fait.genre : e.sorte)), 'seul le débit se dit').toEqual(['corruption']);
    const step = banc.getState().pendingCascade!.participants[0];
    expect(step.kind).toBe('mutationNature');
    expect(stepInteraction(step)).toBe('table'); // dé À POSER → les deux affordances de la modale
    expect(step.table).toMatchObject({ tableId: natureDeMutationDe(hero.species, cat()).id });
    expect(step.table!.result).toBeUndefined();
    expect(hero.mutations ?? []).toHaveLength(0);
  });

  it('LDB 19 l.76 « D’ABORD, vous perdez… ENSUITE, effectuez un lancer » : les Points sont débités À L’ENTRÉE, fenêtre comprise', () => {
    const hero = heroSolo();
    const bfm = bonus(effectiveChar(hero, 'force-mentale', cat()));
    expect(bfm, 'fixture sans perte mesurable').toBeGreaterThan(0);
    setDesFixes(true);
    const avant = hero.corruption!;
    applyMutation(banc.getState, banc.setState, hero);
    expect(hero.corruption, 'les Points ne sont pas débités avant les tirages').toBe(Math.max(0, avant - bfm));
    // CONSÉQUENCE mesurée du débit : pendant la fenêtre de pose, le seuil est relu sur la Corruption
    // DÉJÀ amputée → un nouveau gain n'ouvre PAS un second Test de seuil (donc pas de 2ᵉ mutation).
    expect(corruptionThresholdExceeded(hero, cat())).toBe(false);
    gainCorruption(banc.getState, banc.setState, hero, 1);
    expect(banc.getState().pendingCorruption, 'un 2ᵉ Test de seuil s’est rouvert pendant la fenêtre').toBeNull();
  });

  it('POSER les dés : nature → table → la mutation posée est celle appliquée', () => {
    const hero = heroSolo();
    setDesFixes(true);
    applyMutation(banc.getState, banc.setState, hero);
    // Dé de NATURE posé sur « Corps » (Humain : 01-50) → la table PHYSIQUE est insérée.
    const nature = banc.getState().pendingCascade!.participants[0];
    banc.getState().jetImposerLeResultat('cascadeTirage', 12, nature.id);
    expect(banc.getState().pendingCascade!.participants[0].fixed).toBe(true);
    banc.getState().jetValider('cascade');
    const table = banc.getState().pendingCascade!.participants[1];
    expect(table.kind).toBe('mutationTable');
    expect(table.table!.tableId).toBe('physique');
    expect(table.table!.result).toBeUndefined();
    expect(hero.mutations ?? []).toHaveLength(0); // toujours rien appliqué
    // LIGNE choisie dans la donnée, posée par son dé.
    const ligne = mutationTableRows('physique', cat())[3];
    banc.getState().jetImposerLeResultat('cascadeTirage', ligne.min, table.id);
    banc.getState().jetValider('cascade');
    const victime = banc.getState().party[0];
    expect(victime.mutations!.map((m) => m.id), 'la ligne posée n’est pas celle appliquée').toEqual([ligne.id]);
    expect(victime.mutations![0].roll).toBe(ligne.min);
    expect(banc.getState().pendingCascade?.participants.some((s) => s.kind === 'mutation' && !!s.reveal)).toBe(true);
  });

  it('l’applier CONSOMME la ligne tirée (`result.id`) : un `mod` sur l’étape ne désynchronise pas affiché/appliqué', () => {
    const hero = heroSolo(); // Humain : Corps 01-50, Esprit 51-100
    setDesFixes(true);
    applyMutation(banc.getState, banc.setState, hero);
    // Un modificateur PORTÉ par la déclaration (ce que toute table d'étape peut déclarer, cf. la
    // réduction d'overkill des Critiques) : le lookup se fait sur le dé EFFECTIF. Un applier qui
    // referait SON lookup sur le dé NATUREL appliquerait une autre ligne que celle montrée.
    const p = banc.getState().pendingCascade!;
    banc.setState({
      pendingCascade: { ...p, participants: p.participants.map((s, i) => (i === 0 ? { ...s, table: { ...s.table!, mod: 30 } } : s)) },
    });
    const nature = banc.getState().pendingCascade!.participants[0];
    banc.getState().jetImposerLeResultat('cascadeTirage', 30, nature.id); // naturel 30 (Corps) → effectif 60 (Esprit)
    const posee = banc.getState().pendingCascade!.participants[0];
    expect(posee.table!.result).toMatchObject({ roll: 30, die: 60, id: 'mentale' });
    banc.getState().jetValider('cascade');
    const table = banc.getState().pendingCascade!.participants[1];
    expect(table.table!.tableId, 'la table insérée n’est pas celle de la ligne AFFICHÉE').toBe('mentale');
  });

  it('POSER les dés, ligne à SOUS-TABLE : une TROISIÈME étape est insérée et pilotée', () => {
    banc.setState({ catalogue: catalogueDeCorruption({ regles: { 'corruption-tables-edoc': 'khorne' } }) });
    const hero = heroSolo();
    setDesFixes(true);
    applyMutation(banc.getState, banc.setState, hero);
    const nature = banc.getState().pendingCascade!.participants[0];
    banc.getState().jetImposerLeResultat('cascadeTirage', 12, nature.id); // Corps
    banc.getState().jetValider('cascade');
    const table = banc.getState().pendingCascade!.participants[1];
    expect(table.table!.tableId).toBe('edoc-phys-khorne');
    const bestiale = mutationTableRows('edoc-phys-khorne', cat()).find((r) => r.id === 'tete-bestiale')!;
    banc.getState().jetImposerLeResultat('cascadeTirage', bestiale.min, table.id);
    banc.getState().jetValider('cascade');
    // Sous-table INSÉRÉE (pas appliquée d'office) : le 3e dé reste à poser.
    const sous = banc.getState().pendingCascade!.participants[2];
    expect(sous.kind).toBe('mutationTable');
    expect(sous.table!.tableId).toBe('edoc-tete-bestiale-khorne');
    expect(sous.table!.result).toBeUndefined();
    expect(banc.getState().party[0].mutations ?? []).toHaveLength(0);
    const animal = mutationTableRows('edoc-tete-bestiale-khorne', cat())[2];
    banc.getState().jetImposerLeResultat('cascadeTirage', animal.min, sous.id);
    banc.getState().jetValider('cascade');
    const victime = banc.getState().party[0];
    expect(victime.mutations!.map((m) => m.id)).toEqual([animal.id]);
    expect(victime.corruption, 'les Points de Corruption ne sont pas perdus (l.76)').toBeLessThan(6);
  });

  it('LIMITES de Corruption (l.87) : la damnation tombe aussi par le chemin des dés posés', () => {
    const hero = heroSolo();
    hero.characteristics.endurance = 1; // BE 0 → une seule mutation physique suffit
    hero.characteristics['force-mentale'] = 1;
    setDesFixes(true);
    applyMutation(banc.getState, banc.setState, hero);
    const nature = banc.getState().pendingCascade!.participants[0];
    banc.getState().jetImposerLeResultat('cascadeTirage', 12, nature.id);
    banc.getState().jetValider('cascade');
    const table = banc.getState().pendingCascade!.participants[1];
    banc.getState().jetImposerLeResultat('cascadeTirage', mutationTableRows('physique', cat())[0].min, table.id);
    banc.getState().jetValider('cascade');
    const victime = banc.getState().party[0];
    expect(mutationLimitExceeded(victime, cat())).toBe(true);
    expect([victime.damned, victime.dead, banc.getState().partyWiped], 'le dernier héros damné : défaite, sans mort (LDB 19 l.89)').toEqual([true, undefined, true]);
  });

  it('victime sans siège : la table propre au catalogue de la partie est tirée et appliquée d’office', () => {
    const hero = heroSolo();
    setDesFixes(true);
    const npc = { ...structuredClone(hero), id: 'npc-1', kind: 'ennemi', followsCharacterRules: true } as Combatant;
    npc.mutations = [];
    // Le PNJ est ATTEIGNABLE par `actorIn` (sinon la fenêtre se fermerait pour une simple cible
    // introuvable, pas pour la bonne raison) : sans siège MJ pris, il n'est contrôlé par personne.
    const id = 'nature-inconnue-du-processus-5074';
    expect(tableStepDef(id, cat())).toBeUndefined();
    const personnage = natureDeMutationDe(npc.species, cat());
    const natureDeFixture = { ...personnage, id, die: { n: 1, sides: 6 }, entries: [{ id: 'physique' as const, min: 1, max: 6 }] };
    const mutationDeFixture = { id: 'corpulent', type: 'mutations' as const, label: 'Source propre à la partie', kind: 'physique' as const, desc: '' };
    const tableDeFixture = {
      id: 'physique', type: 'mutationTables' as const, label: 'Table propre à la partie', die: { n: 1, sides: 6 },
      entries: [{ id: 'corpulent' as const, min: 1, max: 6 }],
    };
    banc.setState({
      party: [hero, npc],
      catalogue: catalogueDeCorruption({
        'mutation-nature.json': [natureDeFixture], 'mutationTables.json': [tableDeFixture], 'mutations.json': [mutationDeFixture],
      }),
    });
    seedBattleRng(2);
    applyMutation(banc.getState, banc.setState, npc);
    // Le porteur n'est tenu par AUCUN siège : le socle a déjà tiré l'étape sous le curseur, elle naît
    // résolue (`cascade.poserLeCurseur`). Aucune branche de flux n'a décidé ça : c'est la politique.
    const nature = banc.getState().pendingCascade!.participants[0];
    expect(nature.kind).toBe('mutationNature');
    expect(nature.table).toMatchObject({ tableId: id, result: { id: 'physique' } });
    expect(nature.table!.result!.roll).toBeLessThanOrEqual(6);
    expect(nature.stake).toMatchObject({ key: { entryId: 'physique', entryCategory: 'mutationTables' } });
    draineCascade(banc.getState);
    expect(banc.getState().party[1].mutations).toEqual([expect.objectContaining({ id: 'corpulent', label: 'Source propre à la partie' })]);
  });
});

describe('la mutation tombée se dit par son fait, la note lue à l’entrée (#7082)', () => {
  const OEIL = { id: 'oeil-fixture', type: 'mutations', label: 'Œil (fixture)', kind: 'physique', desc: '', note: 'Note (fixture).' } as const;
  const catalogueDeLOeil = () => catalogueDeCorruption({
    'mutation-nature.json': [{ ...natureDeMutationDe(HUMAIN, catalogueDeCorruption()), entries: [{ id: 'physique', min: 1, max: 100 }] }],
    'mutationTables.json': [{ id: 'physique', type: 'mutationTables', label: 'Table (fixture)', die: { n: 1, sides: 100 }, entries: [{ id: OEIL.id as 'corpulent', min: 1, max: 100 }] }],
    'mutations.json': [OEIL as unknown as Omit<typeof OEIL, 'id'> & { id: 'corpulent' }],
  });
  const fait = (h: Combatant) => entreeDeFait(h, { genre: 'mutation', cible: h.id, camp: campOf(h), id: OEIL.id, valeur: 1 });
  const TEXTE = 'Siège zéro mute : Œil (fixture). Note (fixture).';

  it('au dernier dé de la séquence de Corruption', () => {
    const h = combattantDeTest({ id: 's0', kind: 'heros', species: HUMAIN, label: 'Siège zéro' });
    h.corruption = 6;
    banc.setState({ battle: null, party: [h], pendingCascade: null, suspendedCascades: [], catalogue: catalogueDeLOeil() });
    const ambiant = catalogueBranche();
    brancherLeCatalogue(() => cat());
    try {
      const entrees = capterLesEntrees(banc);
      applyMutation(banc.getState, banc.setState, banc.getState().party[0]);
      draineCascade(banc.getState);
      expect(entrees).toEqual([fait(h)]);
      expect(redigerLEntree(entrees[0])).toBe(TEXTE);
    } finally {
      brancherLeCatalogue(ambiant === null ? null : () => ambiant);
    }
  });

  it('par l’op `rollMutation`', () => {
    const h = combattantDeTest({ id: 's0', kind: 'heros', species: HUMAIN, label: 'Siège zéro' });
    const catalogue = catalogueDeLOeil();
    const ambiant = catalogueBranche();
    brancherLeCatalogue(() => catalogue);
    try {
      const entrees = applyOps(h, [{ op: 'rollMutation', table: { id: 'physique' }, duration: 'permanent' }], { catalogue, auteurId: null, idNeuf: idsDeTest, rng: scripted([7]) });
      expect(entrees).toEqual([fait(h)]);
      expect(redigerLEntree(entrees[0])).toBe(TEXTE);
    } finally {
      brancherLeCatalogue(ambiant === null ? null : () => ambiant);
    }
  });
});

/** RNG scripté (dés imposés dans l'ordre) — même utilitaire que `data/mutationTables.test.ts`. */
function scripted(values: number[]) {
  return desEnSuite(values, { ensuite: 1 });
}
