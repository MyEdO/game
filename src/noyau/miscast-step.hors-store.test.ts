import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { applyMiscast } from './combat/contrecoupDuSort';
import { seedBattleRng, battleRng } from './battleRng';
import { rollDice } from '../engine/dice';
import { createHero } from '../engine/character';
import { liveTableDecl, tableStepDef } from './cascade';
import { stepInteraction } from './interactionDEtape';
import { avanceEtapeCascade, draineCascade } from './cascade.testkit';
import { canFixDie } from './netOwnership';
import {
  miscastDie, miscastTableId, miscastRowAt, miscastTableRows, miscastTables, type MiscastSeverity,
} from '../engine/miscast';
import { tirerAuDe } from '../engine/miscast.testkit';
import { hasBookMarker } from '../data/bookMarker';
import { hasCondition, projeterLesEtats } from '../engine/conditions';
import { bonus, effectiveChar } from '../engine/characteristics';
import { blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { corruptionThresholdExceeded } from '../engine/corruption';
import { setDesFixes, resetDesFixes, desFixes } from '../engine/fixedDie';
import { brancherLeCatalogue } from '../engine/policy';
import type { Condition } from '../engine/flowCore';
import type { Combatant } from '../engine/types';
import type { CascadeStep } from './pendings/cascade';
import { texteRedige } from '../hote/journal.testkit';
import { faitsDe, type FaitApplique } from '../engine/faits';
import { corruptionDue } from './corruptionDue.testkit';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

// INCANTATION IMPARFAITE / COLÈRE DES DIEUX en étape à TABLE (#942 L6) — le d100 des Tableaux
// (LDB 46 l.34-80, LDB 40 l.52-89) passe par le résolveur d'étape UNIQUE (`rollTableStep`), et les
// RELANCES prescrites par une ligne sont des étapes INSÉRÉES, pilotables niveau par niveau :
//  - « 96-00 Chaos en cascade : effectuez un nouveau lancer sur le Tableau des Incantations
//    Imparfaites Majeures » (LDB 46 l.55) ;
//  - « 91-95 Multiplication d'infortune : effectuez deux lancers sur cette table, en relançant tous
//    les résultats entre 91-00 » (l.54).
// Le +10 par Point de Péché de la Colère (« ajoutez-y +10 pour chaque Point de Péché que vous avez
// déjà accumulé », LDB 40 l.46) est DÉCLARÉ en `mod` sur l'étape — le lookup se fait sur le dé
// EFFECTIF.
//
// L'étape est POUSSÉE INCONDITIONNELLEMENT (#1426) : ni l'option « Dés fixés » ni le siège n'entrent
// dans sa DÉCLARATION. Ce que le socle en fait est SA politique (`cascade.poserLeCurseur` : fenêtre
// pour qui tient le lanceur, résolution d'office sinon), et l'option n'ajoute que la POSE du dé. Les
// dés tirés restent ceux du moteur, dans le même ordre (sonde différentielle ci-dessous).

/** JOUE les étapes de la séquence en cours en retenant, POUR CHAQUE tirage d'Imparfaite, son dé
 *  EFFECTIF et la ligne atteinte — le kit de drainage ferme la cascade, ces faits seraient perdus. */
function joueEnRetenant(max = 30): { des: number[]; lignes: string[] } {
  const des: number[] = [];
  const lignes: string[] = [];
  const vus = new Set<string>(); // une étape ne se compte qu'UNE fois, même si le curseur y revient
  for (let i = 0; i < max && banc.getState().pendingCascade; i++) {
    const p = banc.getState().pendingCascade!;
    const cur = p.participants[p.cursor];
    if (!cur) break;
    if (cur.kind === 'tableDIncantationImparfaite' && !cur.table?.result) banc.getState().jetLancer('cascadeTirage', cur.id);
    const jouee = banc.getState().pendingCascade?.participants[p.cursor];
    if (jouee?.kind === 'tableDIncantationImparfaite' && jouee.table?.result && !vus.has(jouee.id)) {
      vus.add(jouee.id);
      des.push(jouee.table.result.die);
      lignes.push(jouee.table.result.id);
    }
    avanceEtapeCascade(banc.getState);
  }
  return { des, lignes };
}

function mageSolo(seed = 3): Combatant {
  const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'sorcier', label: 'Mage', seed });
  h.wounds = blessuresDeBase(200, 200, h);
  banc.setState({ battle: null, party: [h], pendingCascade: null, suspendedCascades: [], pendingLogQueue: [] });
  return banc.getState().party[0];
}

const steps = (): CascadeStep[] => (banc.getState().pendingCascade?.participants ?? []) as CascadeStep[];
const stepAt = (i: number) => steps()[i];
const poser = (id: string, roll: number) => banc.getState().jetImposerLeResultat('cascadeTirage', roll, id);
const suivant = () => banc.getState().jetValider('cascade');

/** Une Condition vraie sous le livre comme sous VDM. */
const JAMAIS_FAUSSE: Condition = { kind: 'any', of: [true, false].map((valeur) => ({ kind: 'regle' as const, rule: { id: 'magie-vdm-incantation' }, value: valeur })) };

/** La rangée de tête que la graine `seed` tire sur la table Mineure en vigueur : le dé authoré de la table, sur
 *  `battleRng`, comme l'étape le tire. */
function rangeeDeTete(seed: number) {
  seedBattleRng(seed);
  const cat = banc.getState().catalogue;
  const table = miscastTableId('mineure', cat);
  return miscastRowAt(table, rollDice(miscastDie(table, cat), battleRng()), cat);
}

describe('Imparfaite/Colère — le tirage en étape à table (#942 L6)', () => {
  it('SENTINELLE : le fichier démarre option « Dés fixés » ÉTEINTE (aucune fuite d’un autre fichier)', () => {
    expect(desFixes()).toBe(false);
  });

  it('registre : une entrée par table RÉELLE de miscast.json, lignes lues de la DONNÉE (`miscastTableRows`)', () => {
    const cat = banc.getState().catalogue;
    for (const { id, label, entries: rows } of miscastTables(cat)) {
      const def = tableStepDef(id, cat)!;
      expect(def, `table « ${id} » non enregistrée`).toBeDefined();
      expect(def.rows).toBe(miscastTableRows(id, cat));
      expect(def.rows.map((r) => r.id)).toEqual(rows.map((r) => r.id));
      expect(def.die).toEqual({ n: 1, sides: 100 });
      expect(def.label).toBe(label);
      // Surface JOUEUR : aucun libellé ne porte de référence de livre (`src/book-ref-guard.test.ts`).
      expect(hasBookMarker(def.label), `provenance dans « ${def.label} »`).toBe(false);
      const row = def.rows[0];
      expect(def.lines(row.min)[0]).toBe(miscastRowAt(id, row.min, cat).label);
    }
  });

  it('Colère des dieux « 151+ » (LDB 40 l.89) : la dernière bande est OUVERTE en donnée et au tirage', () => {
    const cat = banc.getState().catalogue;
    const colere = miscastTables(cat).find((t) => t.id === 'miscast-colere')!;
    expect(colere.entries[colere.entries.length - 1].max).toBeNull();
    for (const de of [151, 260, 1000]) expect(miscastRowAt('miscast-colere', de, cat).id).toBe('colere-appele-a-rendre-des-comptes');
    expect(miscastRowAt('miscast-colere', 150, cat).id).toBe('colere-je-te-chasse');
    const etape = tableStepDef('miscast-colere', cat)!;
    expect(etape.rows[etape.rows.length - 1].max).toBe(Number.POSITIVE_INFINITY);
    expect(etape.lines(1000)[0]).toBe('Appelé à rendre des comptes');
  });

  it('la table déclarée SUIT le jeu de tables en vigueur (LDB, ou VDM sous la règle optionnelle)', () => {
    const ldb = banc.getState().catalogue;
    const vdm = catalogueDeTest({ ...livreDe(ldb), regles: { ...ldb.composition.regles, 'magie-vdm-incantation': true } });
    expect(miscastTableId('mineure', ldb)).toBe('miscast-mineure');
    expect(miscastTableId('colere', ldb)).toBe('miscast-colere');
    expect(miscastTableId('mineure', vdm)).toBe('miscast-mineure-vdm');
    expect(miscastTableId('majeure', vdm)).toBe('miscast-majeure-vdm');
    expect(miscastTableId('colere', vdm), 'la Colère des dieux n’est pas révisée par VDM').toBe('miscast-colere');
  });

  it('une table à `remplace` vrai est tirée à la place des quatre, dans les deux ordres du document ; levée, la table en vigueur revient', () => {
    const cat = banc.getState().catalogue;
    const [mineure] = miscastTables(cat);
    const remplacante = {
      ...mineure, id: 'table-de-remplacement', gravite: undefined,
      remplace: { tables: miscastTables(cat).filter((t) => t.gravite !== 'colere').map((t) => t.id), when: JAMAIS_FAUSSE },
    };
    for (const vdm of [false, true]) {
      for (const tables of [[...miscastTables(cat), remplacante], [remplacante, ...miscastTables(cat)], [...miscastTables(cat), remplacante].reverse()]) {
        const compose = catalogueDeTest({ ...livreDe(cat), 'miscast.json': tables, regles: { ...cat.composition.regles, 'magie-vdm-incantation': vdm } });
        expect((['mineure', 'majeure', 'colere'] as const).map((g) => miscastTableId(g, compose))).toEqual([remplacante.id, remplacante.id, 'miscast-colere']);
        expect((['mineure', 'majeure'] as const).map((g) => miscastTableId(g, compose, [remplacante.id])), 'seul SON remplacement est levé')
          .toEqual(vdm ? ['miscast-mineure-vdm', 'miscast-majeure-vdm'] : ['miscast-mineure', 'miscast-majeure']);
      }
    }
  });

  it('`fois: 2, sansRemplacement` : deux étapes sur la table normale de la gravité en cours, et leur cascade lit la Majeure normale', () => {
    setDesFixes(true);
    try {
      const lanceur = mageSolo();
      const cat = banc.getState().catalogue;
      const remplacante = 'miscast-majeure-vdm';
      const tables = miscastTables(cat).map((t) => t.id === remplacante ? {
        ...t, gravite: undefined, remplace: { tables: ['miscast-mineure' as const, 'miscast-majeure' as const], when: JAMAIS_FAUSSE },
        entries: [{ id: 'relance-normale', label: 'Relance normale', min: 1, max: 100, relance: { fois: 2, sansRemplacement: true as const } }],
      } : t);
      banc.recomposer(catalogueDeTest({ ...livreDe(cat), 'miscast.json': tables }));
      applyMiscast(banc.getState, banc.setState, lanceur, 'mineure');
      expect(stepAt(0).table!.tableId).toBe(remplacante);
      poser(stepAt(0).id, 80);
      suivant();
      expect(steps().slice(1).map((s) => s.table?.tableId)).toEqual(['miscast-mineure', 'miscast-mineure']);
      poser(stepAt(1).id, 96);
      suivant();
      expect(stepAt(2).incantationImparfaite).toMatchObject({ severity: 'majeure', sansRemplacement: [remplacante] });
      expect(stepAt(2).table!.tableId, 'le remplacement est revenu dans la descendance').toBe('miscast-majeure');
      poser(stepAt(2).id, 26);
      suivant();
      const seconde = steps().find((s) => s.kind === 'tableDIncantationImparfaite' && !s.table!.result)!;
      expect(seconde.table!.tableId).toBe('miscast-mineure');
    } finally {
      resetDesFixes();
    }
  });

  it('le dé affiché et son application lisent la table déclarée dans le catalogue de la partie', () => {
    setDesFixes(true);
    const lanceur = mageSolo();
    const repli = banc.getState().catalogue;
    const livre = livreDe(repli);
    const tableId = 'miscast-mineure-vdm';
    const rowId = 'mineure-vdm-catalogue-du-groupe';
    const label = 'Contrecoup du catalogue du groupe';
    const tables = miscastTables(repli).map((table) => table.id === tableId ? {
      ...table,
      die: { n: 2, sides: 50 },
      entries: table.entries.map((row, i) => i === 0 ? { ...row, id: rowId, label } : row),
    } : table);
    banc.recomposer(catalogueDeTest({ ...livre, 'miscast.json': tables, regles: { ...livre.regles, 'magie-vdm-incantation': true } }));
    brancherLeCatalogue(() => repli);
    try {
      applyMiscast(banc.getState, banc.setState, lanceur, 'mineure');
      expect(stepAt(0).table?.tableId).toBe(tableId);
      expect(tableStepDef(tableId, banc.getState().catalogue)?.die).toEqual({ n: 2, sides: 50 });

      banc.recomposer(catalogueDeTest({ ...livre, 'miscast.json': tables, regles: { ...livre.regles, 'magie-vdm-incantation': false } }));
      poser(stepAt(0).id, 2);
      expect(stepAt(0).table?.result).toMatchObject({ id: rowId, lines: [label] });
      suivant();
      expect(banc.getState().journal, 'le journal désigne la rangée de la table du jet').toContainEqual(expect.objectContaining({ sorte: 'fiasco', tirage: expect.objectContaining({ rangee: { category: 'imparfaiteRows', id: rowId } }) }));
    } finally {
      brancherLeCatalogue(() => banc.getState().catalogue);
      resetDesFixes();
    }
  });

  it('`rollMiscast` : le dé POSÉ résout la ligne et s’ARRÊTE avant la relance', () => {
    const casc = tirerAuDe('mineure', 96);
    expect(casc.relance, 'la relance a été jouée d’office au lieu d’être rendue').toEqual({ gravite: 'majeure' });
    expect(casc.tirage, 'le tirage arrêté ne porte que sa rangée').toEqual({ gravite: 'mineure', jet: 96, rangee: { category: 'imparfaiteRows', id: 'mineure-chaos-en-cascade' } });
    expect(casc.ops, 'une ligne à relance n’applique RIEN').toEqual([]);
    // 91-95 : la MULTIPLICATION est rendue de la même façon (deux lancers à piloter).
    expect(tirerAuDe('mineure', 91).relance).toEqual({ fois: 2, relancerDes: 91 });
    // Ligne TERMINALE : le dé posé donne son contrecoup, sans relance.
    const feu = tirerAuDe('majeure', 26);
    expect(feu.tirage.rangee.id).toBe('majeure-feu-de-l-ame');
    expect(feu.relance).toBeUndefined();
    expect(feu.ops.length).toBeGreaterThan(0);
  });

  it('SONDE DIFFÉRENTIELLE (option ÉTEINTE) : le dé de TÊTE et sa ligne sont ceux du dé authoré de la table — le tirage n’est pas décalé', () => {
    // Ce qui se compare est le dé d'ENTRÉE, tiré au `die` de la table sur `battleRng` : les relances,
    // elles, sont des étapes — chaque relance a SON étape, aucune n'est jouée d'office (vérifié ligne à
    // ligne ci-dessous).
    for (const sev of ['mineure', 'majeure', 'colere'] as MiscastSeverity[]) {
      for (let seed = 1; seed <= 12; seed++) {
        const hero = mageSolo(seed);
        seedBattleRng(seed);
        const table = miscastTableId(sev, banc.getState().catalogue);
        const ref = rollDice(miscastDie(table, banc.getState().catalogue), battleRng());
        seedBattleRng(seed);
        applyMiscast(banc.getState, banc.setState, hero, sev);
        const { des, lignes } = joueEnRetenant();
        expect(des[0], `${sev}/${seed} : le dé de tête du flux a été décalé`).toBe(ref);
        expect(lignes[0], `${sev}/${seed} : la ligne du dé de tête n’est pas celle du moteur`)
          .toBe(miscastRowAt(miscastTableId(sev, banc.getState().catalogue), des[0], banc.getState().catalogue).id);
        // Une ligne de tête qui PRESCRIT une relance a bien reçu une étape de plus — et une ligne
        // terminale n'en a pas reçu : les relances se pilotent, elles ne se jouent pas d'office.
        const prescrit = !!tirerAuDe(sev, des[0]).relance;
        expect(lignes.length > 1, `${sev}/${seed} : la relance de la ligne de tête`).toBe(prescrit);
      }
    }
  });

  it('option ÉTEINTE : l’étape est LÀ quand même — aucun dé posable, et le contrecoup tombe en la jouant', () => {
    const hero = mageSolo();
    seedBattleRng(5);
    const lines = applyMiscast(banc.getState, banc.setState, hero, 'majeure');
    expect(lines, 'la ligne du Tableau se dit à son étape, pas à l’appel').not.toContain(undefined);
    const st = stepAt(0);
    expect(st.kind).toBe('tableDIncantationImparfaite');
    expect(stepInteraction(st)).toBe('table');
    expect(st.table!.result, 'un siège tient le lanceur : le socle ne tire pas à sa place').toBeUndefined();
    expect(canFixDie(banc.getState(), hero.id), 'option ÉTEINTE : la pose n’est pas offerte').toBe(false);
    draineCascade(banc.getState);
    expect(banc.getState().party[0].conditions?.length ?? 0, 'aucun effet du contrecoup appliqué').toBeGreaterThan(0);
  });

  it('option ACTIVE + siège qui contrôle le LANCEUR : étape à TABLE non résolue, AUCUN effet appliqué', () => {
    const hero = mageSolo();
    setDesFixes(true);
    const lines = applyMiscast(banc.getState, banc.setState, hero, 'majeure');
    expect(lines).toEqual([]);
    const st = stepAt(0);
    expect(st.kind).toBe('tableDIncantationImparfaite');
    expect(stepInteraction(st)).toBe('table'); // dé À POSER → les deux affordances de la modale
    expect(st.table).toMatchObject({ tableId: 'miscast-majeure' });
    expect(st.table!.mod, 'aucun modificateur hors Colère').toBeUndefined();
    expect(st.table!.result).toBeUndefined();
    expect(hero.conditions).toEqual([]);
    expect(steps().some((s) => s.kind === 'incantationImparfaite'), 'une révélation avant le dé').toBe(false);
  });

  it('96-00 « Chaos en cascade » : l’étape MAJEURE est INSÉRÉE, et rien n’est appliqué avant son dé', () => {
    const hero = mageSolo();
    setDesFixes(true);
    applyMiscast(banc.getState, banc.setState, hero, 'mineure');
    poser(stepAt(0).id, 96);
    expect(stepAt(0).table!.result).toMatchObject({ roll: 96, die: 96, id: 'mineure-chaos-en-cascade' });
    expect(stepAt(0).fixed).toBe(true);
    suivant();
    const majeure = stepAt(1);
    expect(majeure.kind).toBe('tableDIncantationImparfaite');
    expect(majeure.incantationImparfaite!.severity).toBe('majeure');
    expect(majeure.table!.tableId).toBe('miscast-majeure');
    expect(majeure.table!.result, 'la relance a été tirée d’office au lieu d’être posée').toBeUndefined();
    expect(hero.conditions, 'un effet appliqué avant le dernier dé').toEqual([]);
    // Dé de la MAJEURE posé sur « Feu de l'âme » (26-30) : c'est CETTE ligne qui s'applique.
    poser(majeure.id, 26);
    suivant();
    expect(hasCondition(hero, 'en-flammes'), 'la ligne posée n’est pas celle appliquée').toBe(true);
    expect(steps().some((s) => s.kind === 'incantationImparfaite')).toBe(true);
  });

  it('#4787 — Imparfaite AFFICHÉE : le journal reçoit le dénouement que montre sa révélation, une fois', () => {
    const hero = mageSolo();
    hero.corruption = 0;
    hero.resilience = 0;
    banc.setState({ journal: [] });
    setDesFixes(true);
    applyMiscast(banc.getState, banc.setState, hero, 'mineure', { corruptionParTirage: 1 });
    poser(stepAt(0).id, 96);
    suivant();
    poser(steps().find((s) => s.id.endsWith('-majeure'))!.id, 26); // « Feu de l'âme »
    suivant();
    const revelation = steps().find((s) => s.kind === 'incantationImparfaite')!;
    expect(revelation, 'le lanceur héros voit la révélation').toBeDefined();
    const journal = banc.getState().journal.map((e) => texteRedige(e));
    const faits = faitsDe(banc.getState().journal);
    expect(faits.filter((f) => f.genre === 'etat' && f.id === 'en-flammes'), 'l’État posé par la rangée est au journal, une fois').toHaveLength(1);
    expect(journal.filter((l) => l.includes(texteRedige(revelation.reveal!.lines[0]))), 'la ligne de table du dénouement, une fois').toHaveLength(1);
    expect(faits.filter((f) => f.genre === 'corruption' && f.valeur === 1), 'le Point de la relance ET celui du dénouement').toHaveLength(2);
    expect(hero.corruption).toBe(2);
  });

  it('91-95 « Multiplication d’infortune » : DEUX étapes insérées, et un 91-00 d’une fille se RELANCE', () => {
    const hero = mageSolo();
    setDesFixes(true);
    applyMiscast(banc.getState, banc.setState, hero, 'mineure');
    poser(stepAt(0).id, 91);
    suivant();
    const filles = steps().slice(1, 3);
    expect(filles.map((s) => s.kind)).toEqual(['tableDIncantationImparfaite', 'tableDIncantationImparfaite']);
    expect(filles.every((s) => s.incantationImparfaite!.severity === 'mineure' && s.incantationImparfaite!.relancerDes === 91)).toBe(true);
    expect(new Set(filles.map((s) => s.id)).size, 'deux étapes au même id').toBe(2);
    // « en relançant tous les résultats entre 91-00 » : la fille qui retombe haut insère UNE relance.
    poser(filles[0].id, 96);
    suivant();
    const relance = steps()[2];
    expect(relance.incantationImparfaite!, 'un 96 d’une relance bornée a basculé sur la Majeure').toMatchObject({ severity: 'mineure', relancerDes: 91 });
    expect(relance.table!.tableId).toBe('miscast-mineure');
    expect(relance.table!.result).toBeUndefined();
    // Dé terminal : le contrecoup de CETTE ligne s'applique (36-40 « Secousse spirituelle » → À Terre).
    poser(relance.id, 36);
    suivant();
    expect(hasCondition(hero, 'a-terre')).toBe(true);
  });

  it('COLÈRE : le +10 par Point de Péché résout la ligne au TIRAGE, puis le Péché expire', () => {
    const hero = mageSolo();
    hero.sinPoints = 1;
    setDesFixes(true);
    applyMiscast(banc.getState, banc.setState, hero, 'colere');
    const st = stepAt(0);
    // Le modificateur est DÉCLARÉ vivant (compteur de l'acteur), pas figé à l'ouverture.
    expect(st.table).toMatchObject({ tableId: 'miscast-colere' });
    expect(hero.sinPoints, 'le Péché expire AVANT le lancer').toBe(1);
    // 95 naturel + 10 = 105 → « Châtiment » (101-105), une ligne INATTEIGNABLE sans Point de Péché.
    poser(st.id, 95);
    expect(stepAt(0).table!.result).toMatchObject({ roll: 95, die: 105, id: 'colere-chatiment' });
    expect(stepAt(0).table!.mod, 'le mod RÉELLEMENT appliqué reste lisible sur l’étape').toBe(10);
    expect(miscastRowAt('miscast-colere', 95, banc.getState().catalogue).id, 'sans le mod, 95 tombe ailleurs').toBe('colere-redoutez-ma-colere');
    suivant();
    // « Après le lancer et avoir appliqué le résultat, réduisez vos Points de Péché de 1 » (LDB 40 l.46).
    expect(hero.sinPoints).toBe(0);
    expect(hero.wounds.current, '« Châtiment » : total de Blessures réduit à 0').toBe(0);
  });

  it('COLÈRE : le Péché expié est un fait `peche` −1, au journal comme à la révélation, sans ligne ; à 0 Péché, rien (LDB 40 l.46)', () => {
    /** La Colère d'un mage à `avant` Péché, ligne 36 posée et jouée par le kit : ses faits `peche` au journal et à la
     *  révélation, et les lignes du journal qui nomment le Péché. */
    const colere = (avant: number) => {
      const hero = mageSolo();
      hero.sinPoints = avant;
      setDesFixes(true);
      banc.setState({ journal: [] });
      applyMiscast(banc.getState, banc.setState, hero, 'colere');
      poser(stepAt(0).id, 36);
      const revelees = new Set<FaitApplique>();
      for (let i = 0; i < 10 && banc.getState().pendingCascade; i++) {
        for (const st of steps()) for (const f of st.faits ?? []) revelees.add(f);
        avanceEtapeCascade(banc.getState);
      }
      resetDesFixes();
      const peche = (faits: Iterable<FaitApplique>) => [...faits].filter((f) => f.genre === 'peche');
      return {
        hero,
        journal: peche(faitsDe(banc.getState().journal)),
        revelation: peche(revelees),
      };
    };
    const un = colere(1);
    const attendu = [{ genre: 'peche', cible: un.hero.id, camp: 'groupe', valeur: -1, total: 0 }];
    expect([un.journal, un.revelation]).toEqual([attendu, attendu]);
    const zero = colere(0);
    expect([zero.journal, zero.revelation]).toEqual([[], []]);
  });

  it('SONDE B — un Péché GAGNÉ pendant la fenêtre de pose n’est pas écrasé : l’expiation DÉCRÉMENTE le vivant', () => {
    const hero = mageSolo();
    hero.sinPoints = 3;
    setDesFixes(true);
    applyMiscast(banc.getState, banc.setState, hero, 'colere');
    const st = stepAt(0);
    poser(st.id, 1); // naturel 1 + 3×10 = 31
    expect(stepAt(0).table!.result).toMatchObject({ roll: 1, die: 31 });
    suivant();
    expect(hero.sinPoints, 'une expiation ré-écrite depuis l’instantané ramènerait 3 à 2').toBe(2);
    // Le même gain PENDANT la fenêtre : le total vivant est 4 au dénouement → 3, jamais 2.
    const autre = mageSolo();
    autre.sinPoints = 3;
    applyMiscast(banc.getState, banc.setState, autre, 'colere');
    autre.sinPoints = 4; // Péché gagné entre l'ouverture de l'étape et le dé
    poser(stepAt(0).id, 1);
    expect(stepAt(0).table!.result!.die, 'le mod a été figé à l’ouverture (30 au lieu de 40)').toBe(41);
    suivant();
    expect(autre.sinPoints, 'le Péché gagné pendant la fenêtre a été écrasé par l’instantané').toBe(3);
  });

  it('SONDE E — RAFALE de deux Colères : la 2ᵉ tire au total EXPIÉ, et expie à son tour', () => {
    const hero = mageSolo();
    hero.sinPoints = 2;
    setDesFixes(true);
    // Les DEUX étapes sont poussées avant que l'une ne soit résolue (rafale d'un même round).
    applyMiscast(banc.getState, banc.setState, hero, 'colere');
    applyMiscast(banc.getState, banc.setState, hero, 'colere');
    // Les deux Colères se DÉSIGNENT par leur nature, jamais par leur position : la conséquence d'une
    // étape s'INSÈRE derrière elle (#1508, `cascade.poseDansLaSequence`), donc la 2ᵉ Colère n'est pas
    // forcément la 2ᵉ du tableau — et ce qui se joue ici est « la Colère suivante », pas « l'index 1 ».
    const coleres = () => steps().filter((s) => s.kind === 'tableDIncantationImparfaite');
    expect(coleres()).toHaveLength(2);
    poser(coleres()[0].id, 1);
    expect(coleres()[0].table!.result!.die, '1 + 2×10').toBe(21);
    suivant();
    expect(hero.sinPoints).toBe(1);
    // La CONSÉQUENCE de la 1ʳᵉ Colère se glisse DERRIÈRE elle (#1508) au lieu d'aller en fin de
    // séquence : c'est une disposition d'INGÉNIERIE (une étape poussée par un applier est sa suite
    // immédiate), pas une règle — aucun passage source ne prescrit l'ordre entre deux Colères.
    // Ce que le RAW tient ici est ailleurs, et reste vérifié plus bas : la 2ᵉ se tire au total EXPIÉ.
    expect(steps().map((s) => s.kind)).toEqual(['tableDIncantationImparfaite', 'incantationImparfaite', 'operationsDe', 'tableDIncantationImparfaite']);
    suivant();
    avanceEtapeCascade(banc.getState);
    // 2ᵉ étape : son modificateur est relu MAINTENANT (1 Péché), pas celui de son ouverture (2).
    poser(coleres()[1].id, 1);
    expect(coleres()[1].table!.result!.die, 'la 2ᵉ Colère a tiré au total PÉRIMÉ').toBe(11);
    suivant();
    // La durée de la rangée tombe à la porte des dés avant son dénouement.
    avanceEtapeCascade(banc.getState);
    expect(hero.sinPoints, 'la 2ᵉ expiation n’a pas eu lieu').toBe(0);
  });

  it('SONDE E bis — « Tout lancer » sur la rafale : le mod vivant tient HORS modale, la garde de ligne reste muette', () => {
    // Le pilote AUTOMATIQUE (`jetLancer('cascade')`) doit composer la déclaration comme la modale :
    // sinon la 2ᵉ Colère se résoudrait au total périmé, sans personne pour le voir.
    const hero = mageSolo();
    hero.sinPoints = 2;
    setDesFixes(true);
    applyMiscast(banc.getState, banc.setState, hero, 'colere');
    applyMiscast(banc.getState, banc.setState, hero, 'colere');
    const avant = steps().filter((s) => s.kind === 'tableDIncantationImparfaite').map((s) => s.id);
    expect(() => banc.getState().jetLancer('cascade'), 'la garde de ligne a levé sur un chemin légitime').not.toThrow();
    // « Tout lancer » laisse la séquence en BILAN (curseur en fin) : les étapes tirées s'y relisent.
    const tirees = avant.map((id) => steps().find((s) => s.id === id)!);
    expect(tirees.every(Boolean), 'une étape de la rafale a disparu du bilan').toBe(true);
    const mods = tirees.map((s) => s.table!.mod);
    expect(mods, '2 Péchés puis 1 après la 1ʳᵉ expiation').toEqual([20, 10]);
    for (const s of tirees) expect(s.table!.result!.die).toBe(s.table!.result!.roll + s.table!.mod!);
    expect(hero.sinPoints, 'les deux expiations : 2 → 1 → 0').toBe(0);
  });

  it('SONDE A bis — les Points de Sorcellerie tombent UN PAR UN : le Test de seuil s’ouvre AU gain qui franchit', () => {
    // LDB 19 l.70 : le Test `corrompu` se joue à chaque gain — `corruptionParTirage` appelle
    // `gainCorruption(…, 1)` N fois.
    const seuilDe = (c: Combatant) => bonus(effectiveChar(c, 'force-mentale')) + bonus(effectiveChar(c, 'endurance'));

    // (a) LOIN du seuil : les deux jets versent DEUX Points, chacun sa ligne « +1 » (jamais un « +2 »).
    const loin = mageSolo();
    loin.resilience = 0;
    loin.corruption = 0;
    setDesFixes(true);
    applyMiscast(banc.getState, banc.setState, loin, 'mineure', { corruptionParTirage: 1 });
    poser(stepAt(0).id, 96); // Chaos en cascade → une relance : 2 jets, donc 2 Points
    suivant();
    expect(loin.corruption, 'le 1ᵉʳ jet n’a pas versé SON Point à SON étape').toBe(1);
    poser(steps().find((s) => s.id.endsWith('-majeure'))!.id, 26); // ligne terminale
    suivant();
    expect(loin.corruption, 'le jet de la relance n’a pas versé le sien').toBe(2);
    expect(corruptionDue(banc.getState()), 'un Test de seuil loin du seuil').toBeNull();
    const gains = banc.getState().pendingCascade!.participants
      .flatMap((s) => s.faits ?? [])
      .filter((f) => f.genre === 'corruption');
    expect(gains.map((f) => f.valeur), 'un fait de Corruption de +1 par jet, jamais un gain groupé').toEqual([1, 1]);

    // (a bis) OPTION ÉTEINTE : le chemin est LE MÊME (les dés se tirent à leur étape au lieu de s'y
    // poser), donc l'exigence « un par un » tient sans qu'AUCUN dénouement ne porte deux jets — c'est
    // ce qu'on mesure : autant de Points que d'étapes jouées, et jamais un gain groupé « +2 ».
    resetDesFixes();
    banc.setState({ pendingCascade: null, suspendedCascades: [] });
    const graine = [...Array(80)].map((_, i) => i + 1).find((s) => !!rangeeDeTete(s).relance)!;
    expect(graine, 'aucune graine à DEUX jets : le cas multi-jets n’est pas exercé').toBeDefined();
    const inline = mageSolo();
    inline.resilience = 0;
    inline.corruption = 0;
    seedBattleRng(graine);
    applyMiscast(banc.getState, banc.setState, inline, 'mineure', { corruptionParTirage: 1 });
    const jets = joueEnRetenant().des.length;
    expect(jets, 'la relance n’a pas reçu SON étape').toBeGreaterThan(1);
    expect(inline.corruption, 'un Point par JET (LDB 49 l.5)').toBe(jets);
    const points = faitsDe(banc.getState().journal).filter((f) => f.genre === 'corruption' && f.cible === inline.id);
    expect(points.map((f) => f.valeur), 'un gain groupé « +2 » au lieu de gains « +1 »').toEqual(Array.from({ length: jets }, () => 1));

    // (b) JUSTE sous le seuil : c'est le gain QUI FRANCHIT qui ouvre le Test `corrompu` — donc dès
    // le PREMIER jet. Un gain groupé de 2 ne l'aurait joué qu'une fois, après coup.
    banc.setState({ pendingCascade: null, suspendedCascades: [] });
    const bord = mageSolo();
    bord.resilience = 0;
    bord.corruption = seuilDe(bord);
    expect(corruptionThresholdExceeded(bord), 'fixture déjà au-delà du seuil').toBe(false);
    applyMiscast(banc.getState, banc.setState, bord, 'mineure', { corruptionParTirage: 1 });
    poser(stepAt(0).id, 96);
    suivant();
    expect(bord.corruption).toBe(seuilDe(bord) + 1);
    expect(corruptionDue(banc.getState()), 'aucun Test de seuil ouvert AU gain qui franchit').not.toBeNull();
    expect(corruptionDue(banc.getState())!.heroId).toBe(bord.id);
  });

  it('SONDE F — hors Colère, AUCUN modificateur n’est déclaré (le moteur n’en applique aucun)', () => {
    for (const sev of ['mineure', 'majeure'] as MiscastSeverity[]) {
      const hero = mageSolo();
      hero.sinPoints = 4; // des Péchés QUI NE COMPTENT PAS pour une Imparfaite
      setDesFixes(true);
      applyMiscast(banc.getState, banc.setState, hero, sev);
      expect(liveTableDecl(banc.getState(), stepAt(0)).mod, `${sev} : un modificateur de Péché compté hors Colère`).toBeUndefined();
      poser(stepAt(0).id, 40);
      // Ligne AFFICHÉE == ligne APPLIQUÉE : le dé effectif est le naturel, sans glissement.
      expect(stepAt(0).table!.result).toMatchObject({ roll: 40, die: 40 });
      expect(hero.sinPoints, 'un Péché expié hors Colère').toBe(4);
      banc.setState({ pendingCascade: null, suspendedCascades: [] });
    }
  });

  it('SONDE A — Corruption de Sorcellerie : 1 Point PAR JET, MÊME compte option allumée ou éteinte', () => {
    // LDB 49 l.5 : « À chaque fois qu'un pratiquant de la Sorcellerie fait un jet sur le Tableau des
    // Incantations Imparfaites, il gagne 1 Point de Corruption. » Un 96-00 = DEUX jets (la ligne + sa
    // relance sur la Majeure) → 2 Points, que les dés soient posés ou tirés.
    const poseSonPoint = () => {
      const hero = mageSolo();
      hero.corruption = 0;
      hero.resilience = 0; // « Je te renie ! » n'ouvre pas de modale de choix pendant la sonde
      setDesFixes(true);
      applyMiscast(banc.getState, banc.setState, hero, 'mineure', { corruptionParTirage: 1 });
      poser(stepAt(0).id, 96); // Chaos en cascade → relance
      suivant();
      poser(steps().find((s) => s.id.endsWith('-majeure'))!.id, 26); // ligne terminale
      suivant();
      return hero.corruption ?? 0;
    };
    expect(poseSonPoint(), 'le jet de la relance ne compte pas').toBe(2);
    // OPTION ÉTEINTE (les dés tombent à leur étape) : sur la MÊME graine, l'écart avec/sans
    // Sorcellerie vaut exactement le nombre d'ÉTAPES jouées — une valeur mécanique ne dépend pas de
    // l'option de confort, et le compte de jets se lit sur la séquence RÉELLE, pas sur un second chemin.
    resetDesFixes();
    // Graines RETENUES : celles dont le flux CASCADE réellement (sinon la sonde ne mesurerait que le
    // cas à un seul jet et laisserait passer un agrégat) + une graine mono comme témoin.
    const toutes = [...Array(80)].map((_, i) => i + 1);
    const multi = toutes.filter((s) => !!rangeeDeTete(s).relance).slice(0, 3);
    const mono = toutes.find((s) => !rangeeDeTete(s).relance)!;
    expect(multi.length, 'aucune graine ne cascade : le cas multi-jets n’est pas exercé').toBeGreaterThan(0);
    for (const seed of [...multi, mono]) {
      const sans = mageSolo(); sans.corruption = 0; sans.resilience = 0;
      seedBattleRng(seed);
      applyMiscast(banc.getState, banc.setState, sans, 'mineure');
      const etapesSans = joueEnRetenant().des.length;
      const avec = mageSolo(); avec.corruption = 0; avec.resilience = 0;
      seedBattleRng(seed);
      applyMiscast(banc.getState, banc.setState, avec, 'mineure', { corruptionParTirage: 1 });
      const etapes = joueEnRetenant().des.length;
      expect(etapes, `graine ${seed} : la Sorcellerie a changé le nombre de jets`).toBe(etapesSans);
      expect((avec.corruption ?? 0) - (sans.corruption ?? 0), `graine ${seed} : ${etapes} étape(s) de Tableau`).toBe(etapes);
    }
  });

  it('SONDE G — la ligne APPLIQUÉE est celle AFFICHÉE : un modificateur qui bouge après le dé lève', () => {
    const hero = mageSolo();
    hero.sinPoints = 1;
    setDesFixes(true);
    applyMiscast(banc.getState, banc.setState, hero, 'colere');
    poser(stepAt(0).id, 95); // effectif 105 → « Châtiment »
    hero.sinPoints = 4; // sabotage : le compteur bouge entre le dé et la validation
    expect(() => suivant()).toThrow(/n'est pas celle affichée/);
  });

  it('lanceur NON contrôlé par le siège local (ennemi sans siège MJ) : l’étape est POUSSÉE et le socle la résout D’OFFICE', () => {
    const hero = mageSolo();
    setDesFixes(true);
    const npc = { ...structuredClone(hero), id: 'npc-1', kind: 'ennemi' } as Combatant;
    projeterLesEtats(npc, []);
    banc.setState({ party: [hero, npc] });
    seedBattleRng(2);
    applyMiscast(banc.getState, banc.setState, npc, 'majeure');
    // Aucun siège ne tient ce porteur : l'étape sous le curseur naît RÉSOLUE (`cascade.poserLeCurseur`).
    const st = stepAt(0);
    expect(st.kind).toBe('tableDIncantationImparfaite');
    const tire = st.table!.result;
    expect(tire, 'une table sans siège est restée non tirée').toBeTruthy();
    expect(tire!.id, 'le dé tiré d’office ne désigne pas la ligne du Tableau')
      .toBe(miscastRowAt('miscast-majeure', tire!.die, banc.getState().catalogue).id);
    expect(draineCascade(banc.getState)).toContain('tableDIncantationImparfaite');
    expect(banc.getState().pendingCascade, 'la séquence résolue d’office ne se ferme pas').toBeNull();
  });
});
