/**
 * Gardes GÉNÉRIQUES du catalogue d'Activités livré (`activities.json`), jouées sur toutes ses entrées.
 *
 * Une Activité consomme un créneau du budget d'Activités (LDB 23 l.5). Une entrée sans issue mécanique — ni
 * `resolver`, ni ouvrage à faire, ni `reussite`, ni bande d'`issues`, ni effet d'Étape/de Scène, ni effet dans le Flow d'une entrée
 * d'offre — dépense donc ce créneau contre rien : ou l'entrée porte son issue, ou elle porte sa dette `blocked`, que
 * `activitiesFor` retire de tous les catalogues jouables (#735).
 */
import { entreeDe } from './schemas/catalogue/catalogue';
import { profilsDeVoyage } from './collections';
import { STAGE_OUTCOME_AGG } from '../engine/postesDEtape';
import { describe, it, expect } from 'vitest';
import { activitiesFor, type ActivityContext } from '../engine/activities';
import { type ActivityDef, voiesDeclarees } from '../engine/equipageDEtape';
import { walkFlow } from '../engine/flowCore';
import type { SLTier } from '../engine/tests';
import { ACTIVITIES, regles } from './index';
import { rangeesDesSites } from './schemas/catalogue/sites';
import { catalogueDuProcessus } from './catalogueDuProcessus';

const CONTEXTS: ActivityContext[] = ['interlude', 'voyage', 'mer', 'bataille', 'bataille-round', 'auberge', 'convoi'];

/** Les Activités qui sont un acte de pénitence de tout culte. LDB 40 l.50 */
const ACTES_DE_PENITENCE = new Set<string>(regles.flatMap((r) => r.actesDeFoi?.penitencesDeTousLesCultes ?? []).flatMap((p) => p.activites ?? []));

/** Les Activités dont l'issue est le sort d'un PNJ, que leur enjeu dit issue par issue. LSS 41 l.13 */
const SORTS_D_UN_PNJ = new Set(['deblayer-l-eboulement']);

/** L'Activité porte-t-elle une issue que le moteur sait jouer ? (issue de Personnage, d'Étape ou de
 *  Scène de bataille — `sceneKind`/`grantsFlag` sont résolus par `massBattleFlow` ; effet du Flow d'une entrée d'offre ;
 *  part d'un convoi, lue par `besoinsDeLaCargaison` ; acte de pénitence que tout dieu reconnaît, LDB 40 l.50.) */
function produitQuelqueChose(def: ActivityDef): boolean {
  if (ACTES_DE_PENITENCE.has(def.id)) return true;
  if (SORTS_D_UN_PNJ.has(def.id)) {
    const dits = new Set(Array.isArray(def.stake) ? def.stake.map(({ genre }) => genre) : []);
    return dits.has('reussite') && dits.has('echec');
  }
  if (def.flow) return !walkFlow(def.flow, (n) => (n.kind === 'effet' ? 'stop' : undefined));
  return !!(def.ouvrage || def.resolver || def.fourrage || def.reussite?.length || def.issues?.length || def.stageOutcome || def.sceneKind || def.grantsFlag || def.convoi);
}

describe('catalogue d’Activités livré', () => {
  it('toute Activité proposée par `activitiesFor` porte une issue (#735)', () => {
    const muettes = CONTEXTS.flatMap((ctx) => activitiesFor(ctx).filter((d) => !produitQuelqueChose(d)).map((d) => `${ctx}/${d.id}`));
    expect(muettes).toEqual([]);
  });

  it('chaque dette `blocked` nomme son ticket et sa raison', () => {
    for (const def of ACTIVITIES.filter((a) => a.blocked)) {
      expect(def.blocked!.ticket, def.id).toMatch(/^#\d+$/);
      expect(def.blocked!.raison.trim().length, def.id).toBeGreaterThan(20);
    }
  });

  it('ids uniques ; une Activité sans contexte d’offre est une fouille que désigne une rangée de site, ou l’issue que désigne une règle (ADE II 21 l.102-115)', () => {
    const ids = ACTIVITIES.map((a) => a.id);
    expect(new Set(ids).size).toBe(ids.length);
    const fouilles = new Set(rangeesDesSites(catalogueDuProcessus()).flatMap(({ rangee }) => rangee.fouilles));
    const issues = regles.flatMap((r) => (r.creationDArtefact ? [r.creationDArtefact.produitFini.id] : []));
    expect(ACTIVITIES.filter((a) => !a.contexts.length).map((a) => a.id).sort()).toEqual([...fouilles, ...issues].sort());
  });

  it('toute compétence référencée (`tests[].skill.id`) résout dans le catalogue de Compétences', () => {
    for (const a of ACTIVITIES) {
      for (const o of voiesDeclarees(a).map((v) => v.test)) if (o.skill) expect(entreeDe('skills', o.skill.id, catalogueDuProcessus()), `${a.id} → ${o.skill.id}`).toBeTruthy();
    }
  });

  it('chaque Activité de voyage à Test inflige un État à chaque palier d’échec, par `failExtenue` ou par ses bandes, hors celles de la pleine nature ; une Activité sans Test, aucun ; EDOC 053 l.7 ; Lustria 83 l.66, l.76', () => {
    const paliers = ['minime', 'normal', 'impressionnant', 'stupefiant'] satisfies SLTier[];
    const horsDesRoutes = new Set<string>(profilsDeVoyage.flatMap((p) => [...(p.enPleineNature?.activites?.route ?? []), ...(p.enPleineNature?.activites?.camp ?? [])]));
    for (const a of activitiesFor('voyage').filter(({ id }) => !horsDesRoutes.has(id))) {
      const hasTest = !!a.test || (a.freeSkill?.length ?? 0) > 0;
      if (!hasTest) expect(a.failExtenue, a.id).toBeUndefined();
      else if (!a.failExtenue) expect(paliers.filter((p) => !a.issues?.some((o) => o.on === 'echec' && o.palier === p && o.ops?.some((op) => op.op === 'condition'))), a.id).toEqual([]);
    }
  });

  it('toute issue d’Activité de voyage a une classification d’agrégation (EDOC 053 l.5)', () => {
    for (const a of activitiesFor('voyage')) {
      if (a.stageOutcome) expect(STAGE_OUTCOME_AGG[a.stageOutcome], `${a.id} → ${a.stageOutcome}`).toBeDefined();
    }
  });
});
