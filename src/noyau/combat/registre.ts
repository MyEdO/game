/**
 * Flux de combat (tour par tour) — module à part du store.
 * Fonctions (get,set) : combat, magie, IA, desengagement, effets. RNG via ./battleRng.
 */
import { nomDe } from '../../engine/nom';
import type { Jeu } from '../etat';
import type { PendingDeviation } from '../pendings/critique';
import type { CascadeStep } from '../pendings/cascade';
import { CATEGORY_BY_SOURCE_KIND, type Combatant } from '../../engine/types';
import { journaliser } from '../combatLog';
import { t as tr } from '../../i18n';
import { critTableSchema } from '../../data/schemas/grammaire/valeurs/plages';
import { ouvrirLInvocation } from '../summonFlow';
import { findArcaneTableById } from '../../data/schemas/catalogue/arcanePhenomena';
import { deDesVents, documentDesVents } from '../../data/schemas/catalogue/vents-tourbillonnants';
import { libelleDeValeur } from '../../data/schemas/grammaire/meta';
import { critiqueDie } from '../../data/schemas/catalogue/criticals';
import { miscastTableRows, miscastDie, miscastTables } from '../../engine/miscast';
import { estJete } from '../../engine/tests';
import { dataLabel } from '../../data/schemas/dataLabel';
import { CATEGORIE_DES_CRITIQUES_DE_STRUCTURE } from '../../engine/structureCritical';
import { STRUCTURE_CRIT_TABLE } from './critiqueDeStructure';
import { structureCriticalsDie, tableDesCritiquesDeStructure } from '../../data/schemas/catalogue/structureCriticals';
import { porteurParId } from '../monde/combatants';
import { touchActors } from '../combatOrParty';
import { sansReactionAuxEtats } from '../../engine/pionsDEtat';
import { resolveCritique, jeuDeCritique, critEntryCodexCategory, critTableRows } from '../../engine/critical';
import { deDeLaTableTiree, findTableEntry } from '../../engine/tables';
import { documentDesOups, oupsDie, oupsTable, tablesDIncidentDeTir } from '../../data/schemas/catalogue/oups';
import { TABLE_SALVE_MISFIRE } from '../../engine/artilleryMisfire';
import { artilleryMisfireDie } from '../../data/schemas/catalogue/artilleryMisfire';
import { collectionDuCatalogue } from '../../data/schemas/catalogue/catalogue';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { documentDesCritiquesDeStructure, porteLesIncidentsDeSalve, documentsDesCritiques } from '../../data/schemas/catalogue/documentsDeCombat';
import { memoParIdentite } from '../../lib/memoParIdentite';
import { toBrass, fromBrass } from '../../engine/money';
import { partyMoneyTotal } from '../bourseFlow';
import { bus, EVT } from '../bus';
import { ctxRepris } from '../effets/ops';
import { jouerFlowEntier, MAIN_RENDUE } from '../effets/marche';
import { runCombatFlow } from './triggeredTest';
import { pushStep } from '../cascade';
import { accueilDuMonde } from '../sequenceOuverte';
import type { TableStepDef } from '../tableDEtape';
import { plusBas } from '../etapesATable';
import { stepDetail } from '../libellesDeJet';
import type { FragmentDeTables, PartDeTable } from '../tablesPosees';
import { entreeDeConsequencePerdue, entreeDeGeste } from '../../engine/journal';
import type { EntreeDuJournal } from '../../engine/journal';
import { herosPlaces } from '../compagnies';
import { faitsPrevusDeLOups } from './oups';
import { jouerLApresCoup } from './apresLeCoup';
import { lancerLeSortGaranti } from './lancement';
import { commencerLaSerieSubie } from './porterLeCoup';
import { denouerLeContrecoup, jouerLaColereDuTest } from './contrecoupDuSort';
import { FOCALISATION_KIND, critiqueDeLaFocalisation, FRENESIE_KIND } from './etapes';
import { laFuite, poserLeBrise, DONS_TUS } from './deplacement';
import { coutureDeLEquipage } from './equipage';
import { sortirDeLaSerieSubie } from './attaque';
import { castSpell } from './incantation';
import { completeFlee } from './finDeCombat';
import { poursuivreLesFrappes, acheverLaTraction, jouerLApresToucheDeManoeuvre } from './gratuites';
import { tableDeSeverite } from './deroulementDesCritiques';
import { previewCritEntry, finirLeCritique } from './critique';
import { pecheDuTirage } from './imparfaite';
import { APPLIERS_DU_DUEL, type GENRES_D_ETAPE as GENRES_DU_DUEL } from './etapesDuDuel';
import { APPLIERS_DES_SUITES, type GENRES_D_ETAPE as GENRES_DES_SUITES } from './etapesDesSuites';

/** Les genres d'étape à pli que ce module déclare (table `plis`). */
export const PLIS = ['deviation'] as const satisfies readonly (typeof GENRES_DES_SUITES)[number][];
/** Les genres d'étape que ce module déclare à la table `critiques` (le jet peut être critique) et à la table `tempsForts` (la conséquence en est un). */
export const CRITIQUES = [FOCALISATION_KIND] as const satisfies readonly (typeof GENRES_DU_DUEL)[number][];
export const TEMPS_FORTS = [FOCALISATION_KIND, FRENESIE_KIND] as const satisfies readonly (typeof GENRES_DU_DUEL)[number][];
/** Les genres d'étape que ce module produit SANS applier : l'hôte ou le jet les traite (`GenreHote`). */
export const GENRES_HOTES = ['incantation'] as const;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    ...APPLIERS_DU_DUEL,
    ...APPLIERS_DES_SUITES,
  },
  plis: {
    /**
     * PLI POST-DÉ de l'étape « Blessure critique » (#1426) : le dé de l'étape EST le dé naturel du Critique, dont le
     * moteur fait la ligne (`resolveCritique`), et le résultat est POSÉ sur l'étape. La révélation riche n'est portée
     * par l'étape QUE si une décision y est offerte (le Critique s'y lit pour choisir) ; sans options, elle reste due au
     * chemin normal, après application.
     */
    deviation: (step, get) => {
      const p = step.critSeverity;
      const rolled = step.table?.result;
      if (!p || !rolled) return step;
      const s = get();
      const target = porteurParId(s, p.targetId);
      if (!target) return step;
      const { location, overkill, origine, ctx, ...coup } = p;
      const crit = resolveCritique(jeuDeCritique(!!ctx.critTwice, s.catalogue), target, location, { overkill, severite: ctx.severite, forcedRoll: rolled.roll }, s.catalogue);
      const reveal = previewCritEntry(target, crit, origine, ctx);
      const dev: PendingDeviation = coup.mode === 'self'
        ? { ...coup, location, overkill, origine, ctx, crit, reveal, resumeAfter: true }
        : { ...coup, crit, reveal, resumeAfter: true };
      return { ...step, deviation: dev, ...(step.options ? { reveal } : {}) };
    },
  } satisfies PartDeTable<'plis', typeof PLIS>,
  critiques: {
    [FOCALISATION_KIND]: (s, step, cat) => estJete(step.result) && critiqueDeLaFocalisation(s, { ...step, result: step.result }, cat).isCritical,
  } satisfies PartDeTable<'critiques', typeof CRITIQUES>,
  tempsForts: { [FOCALISATION_KIND]: 'focalisation', [FRENESIE_KIND]: 'frenesie' } satisfies PartDeTable<'tempsForts', typeof TEMPS_FORTS>,
  annonces: {
    /** La reprise de la Fuite, puis les États Brisés qu'elle pose (`completeFlee`), joués sur une copie du fuyard. */
    mouvementDeFuite: (s, step, cat) => {
      const f = step.fuite;
      const fuite = f && laFuite(s, f.moverId, f.foeId);
      if (!fuite) return [];
      const brise = sansReactionAuxEtats(() => poserLeBrise(structuredClone(fuite.mover), f.broken, cat));
      return [entreeDeGeste({ id: fuite.mover.id, nom: nomDe(fuite.mover) }, { verbe: 'seDesengager', voie: 'fuite', cible: { id: fuite.foe.id, nom: nomDe(fuite.foe) } }), ...brise];
    },
    jetDeMaladresse: faitsPrevusDeLOups,
  } satisfies PartDeTable<'annonces', readonly ['mouvementDeFuite', 'jetDeMaladresse']>,
  tablesTirables: {},
  famillesTirables: [
    memoParIdentite((cat: Catalogue) => new Map<string, TableStepDef>(
      documentsDesCritiques(cat).map(({ localisation: key, jeu }) => {
        const rows = critTableRows(jeu, key, cat);
        return [tableDeSeverite(jeu, key, cat), {
          label: stepDetail(tr('step.blessuresCritiques'), dataLabel(libelleDeValeur(critTableSchema, key))),
          get die() { return critiqueDie(jeu, key, cat); },
          rows,
          lines: (die) => [findTableEntry(rows, die).label],
          entryCategory: critEntryCodexCategory(key, jeu, cat),
        }];
      }),
    )),
    memoParIdentite((cat: Catalogue) => {
      const tables = new Map<string, TableStepDef>();
      const structure = documentDesCritiquesDeStructure(cat);
      if (structure) {
        const rows = tableDesCritiquesDeStructure(cat);
        tables.set(STRUCTURE_CRIT_TABLE, {
          label: dataLabel(structure.label),
          die: structureCriticalsDie(cat),
          rows,
          lines: (die) => [findTableEntry(rows, die).label],
          entryCategory: CATEGORIE_DES_CRITIQUES_DE_STRUCTURE,
        });
      }
      if (porteLesIncidentsDeSalve(cat)) {
        const rows = collectionDuCatalogue('artilleryMisfire', cat);
        tables.set(TABLE_SALVE_MISFIRE, {
          label: tr('step.salveMisfire'),
          get die() { return artilleryMisfireDie(cat); },
          rows,
          lines: (die) => [findTableEntry(rows, die).label],
          entryCategory: 'artilleryMisfire',
        });
      }
      if (cat['oups.json']) {
        const rows = oupsTable(cat);
        tables.set('oups', { label: dataLabel(documentDesOups(cat).label), die: oupsDie(cat), rows, lines: (jet) => [findTableEntry(rows, jet).label], entryCategory: 'oups', seLit: true });
      }
      for (const [id, table] of tablesDIncidentDeTir(cat)) {
        const rows = [...table.entries];
        tables.set(id, { label: tr('step.incidentDeTir'), die: deDeLaTableTiree(table), rows, lines: (jet) => [findTableEntry(rows, jet).label], entryCategory: 'issuesDIncidentDeTir', seLit: true });
      }
      return tables;
    }),
    memoParIdentite((cat: Catalogue) => {
      const vents = documentDesVents(cat);
      if (!vents) return new Map<string, TableStepDef>();
      const { id, label } = vents;
      const rows = collectionDuCatalogue('ventsTourbillonnants', cat);
      return new Map<string, TableStepDef>([[id, {
        label: dataLabel(label), die: deDesVents(cat), rows, lines: (die) => [findTableEntry(rows, die).label], entryCategory: 'ventsTourbillonnants',
      }]]);
    }),
    memoParIdentite((cat: Catalogue) => new Map<string, TableStepDef>(
      (cat['arcane-phenomena.json']?.phenomena ?? []).flatMap(({ fluxTableId }) => {
        if (!fluxTableId) return [];
        const table = findArcaneTableById(fluxTableId.id, cat), { id, label, entries } = table;
        const rows = entries.map(({ min, max, label: rangee }) => ({ min, max, id: `${id}-${min}`, label: rangee }));
        return [[id, { label: dataLabel(label), die: deDeLaTableTiree(table), rows, lines: (de: number) => [findTableEntry(rows, de).label] }] as const];
      }),
    )),
    memoParIdentite((cat: Catalogue) => new Map<string, TableStepDef>(
      miscastTables(cat).map((table) => {
        const rows = miscastTableRows(table.id, cat);
        return [table.id, {
          label: table.label,
          die: miscastDie(table.id, cat),
          rows,
          lines: (die) => [findTableEntry(rows, die).label],
          ...(table.gravite === 'colere' ? { modVivant: (_s: Jeu, lanceur: Combatant, { incantationImparfaite }: CascadeStep) => pecheDuTirage(lanceur, { severity: 'colere', peche: incantationImparfaite?.peche }) * 10 } : {}),
          entryCategory: CATEGORY_BY_SOURCE_KIND.imparfaite,
        }];
      }),
    )),
  ],
  clotures: {
    /** La manche de l'équipage du navire en voyage (`mancheDeLEquipage`). MDG 70 l.21-25 ; MDG 56 l.135-154 */
    secourirLaCoque: (get, set, { meta }) => pushStep(set, coutureDeLEquipage(get, meta), accueilDuMonde),
    apresCoup: (get, set, c) => { jouerFlowEntier(jouerLApresCoup(get, set, c.queue) ? MAIN_RENDUE : undefined); },
    commencerLaSerieSubie: (get, set, c) => jouerFlowEntier(commencerLaSerieSubie(get, set, c)),
    poursuivreLesFrappes: (get, set, c) => poursuivreLesFrappes(get, set, c.file),
    denouerLeContrecoup: (get, set, c) => { denouerLeContrecoup(get, set, c); },
    rendreLesDons: (get, set, { frappeurs }) => {
      for (const id of frappeurs) {
        const c = porteurParId(get(), id);
        if (c) c.activeEffects = (c.activeEffects ?? []).filter((e) => !e.effectId?.startsWith(DONS_TUS));
      }
      set(touchActors(get()));
    },
    completerLaFuite: (get, set, c) => { completeFlee(get, set, c.moverId, c.foeId, c.brises); },
    acheverLaTraction: (get, set, { attackerId, cibleId, def }) => {
      const attacker = porteurParId(get(), attackerId), cible = porteurParId(get(), cibleId);
      if (!attacker || !cible) { journaliser(get, set, [entreeDeConsequencePerdue({ libelle: dataLabel(def.label) }, 'cible')], 'information'); return; }
      journaliser(get, set, acheverLaTraction(get, set, attacker, def, cible), 'attaque', { actorId: attacker.id });
      set(touchActors(get()));
      bus.emit(EVT.SCENE_DIRTY);
    },
    ouvrirLInvocation,
    // Clôture `reprendreFlowDeCombat` (#2689) : `effets/` ne peut pas importer `combat/triggeredTest`
    // (cycle) ; elle s'enregistre donc ICI, où `effets/` est entièrement initialisé.
    reprendreFlowDeCombat: (get, set, c) => {
      const { label } = c;
      // Cible ou coque disparue : CE maillon est perdu et se DIT (applier `operationsDe`) ; les suivants jouent.
      const cible = porteurParId(get(), c.cibleId);
      if (!cible) { journaliser(get, set, [entreeDeConsequencePerdue({ libelle: dataLabel(label) }, 'cible')], 'information'); return; }
      const opsCtx = ctxRepris(get, set, c.ctx);
      if (!opsCtx) { journaliser(get, set, [entreeDeConsequencePerdue({ libelle: dataLabel(label) }, 'navire')], 'information'); return; }
      runCombatFlow({ get, set, target: cible, caster: opsCtx.caster ?? cible, label, opsCtx, ...(c.freeAttack ? { freeAttack: c.freeAttack } : {}) }, c.flow);
    },
    sortirDeLaSerieSubie: (get, set) => sortirDeLaSerieSubie(get, set),
    cloreLeCritique: (get, set, c) => {
      const cible = porteurParId(get(), c.cibleId);
      if (!cible) { journaliser(get, set, [entreeDeConsequencePerdue({ libelle: dataLabel(c.label) }, 'cible')], 'information'); return; }
      const log: EntreeDuJournal[] = [];
      finirLeCritique(get, set, cible, c, log);
      journaliser(get, set, log, 'information');
      set(touchActors(get()));
    },
    ouvrirEcranDeVictoire: (get, set, c) => {
      set({
        pendingVictory: {
          ...c.ecran,
          xp: Object.fromEntries(herosPlaces(get()).flatMap((h) => {
            const avant = c.xpAvant[h.id];
            const gain = avant === undefined ? 0 : (h.xp ?? 0) - avant;
            return gain > 0 ? [[h.id, gain]] : [];
          })),
          gold: fromBrass(Math.max(0, toBrass(partyMoneyTotal(get)) - c.laitonAvant)),
        },
      });
    },
  },
  // Effet d'auteur `castSpell` (#98, scene.ts) : EN COMBAT, route par CE flux standard — enregistré ici
  // (pas dans effets/, module FEUILLE qui n'importe rien de combat/incantation).
  lancerLeSort: (get, set, caster, target, spellId) => castSpell(get, set, caster, target, spellId, null),
  lancerLeSortGaranti,
  jouerLaColereDuTest,
  // Câble la conséquence POST-TOUCHE (entraînement de la Langue) dans le résolveur feuille (inversion de
  // dépendance : combatManeuvers reste sans import de combat/gratuites). Enregistré à l'import, comme les appliers.
  apresToucheDeManoeuvre: jouerLApresToucheDeManoeuvre,
  politiquesDeGarde: {
    /** CRB 021 l.17 */
    tableDIncantationImparfaite: plusBas,
  } satisfies PartDeTable<'politiquesDeGarde', readonly ['tableDIncantationImparfaite']>,
} satisfies FragmentDeTables;
