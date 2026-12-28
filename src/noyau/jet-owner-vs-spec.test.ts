/**
 * CONFRONTATION table⇄spec (#1015) : pour CHAQUE flux `kind:'mono'` de `FLOW_VERBS`, le couple
 * `jetOwner.{pending,field}` déclaré en DONNÉE désigne-t-il bien l'acteur que le flux DÉBITE ?
 *
 * Pourquoi elle est nécessaire : `netOwnership` et `rollFlowSpecs` portent la même information deux
 * fois (la dérivation directe est impossible — cycle d'initialisation `rollFlowSpecs`→`combat/`→
 * `netOwnership`), et la garde nominative voisine (`cast-intent-ownership.test.ts`) POSE sa fixture
 * d'après la table elle-même : inverser `field` y reste VERT. Ici les deux côtés sont INDÉPENDANTS —
 *  - GAUCHE : `FLOWS[flux].actorOf(get)`, qui traverse `spec.actor`, l'entrée exacte de `opReroll`/
 *    `opBonusSL`/`opForceSuccess`/`opDarkPact` (le site qui dépense la Chance/la Résilience/la Corruption) ;
 *  - DROITE : `s[jetOwner.pending][jetOwner.field]`, ce que lit `intentAllowedFor`.
 *
 * Discriminant par CONSTRUCTION : le pending est un Proxy qui rend une SENTINELLE DISTINCTE pour
 * CHAQUE champ lu (`§<nom du champ>`), et le groupe reçoit un combattant par sentinelle observée. Un
 * `field` échangé pour un autre id du même pending (`moverId`→`foeId`) donne donc deux sentinelles
 * différentes → ROUGE (mutation mesurée).
 *
 * ANGLE MORT ÉNONCÉ : la confrontation prouve l'ACCORD des deux sources, pas leur justesse RAW — si
 * `spec.actor` lui-même désignait le mauvais combattant, les deux côtés mentiraient de concert et ce
 * test serait vert. C'est l'échantillonnage de flux RÉEL (`jet-owner-real-flows.hors-store.test.ts`, plus
 * `attack-intent-ownership.hors-store.test.ts`) qui couvre ce plan-là.
 */
import { describe, it, expect } from 'vitest';
import { FLOW_VERBS, type JetOwnerRef } from './flowVerbs';
import { FLOWS } from './rollFlowSpecs';
import { etatInitialDuJeu, type Jeu } from './etat';
import type { Get } from './flowTypes';

const { compagnies, compagnieDuGroupe, detenus } = etatInitialDuJeu();

const MONO = (Object.entries(FLOW_VERBS) as [string, { kind: string; jetOwner?: JetOwnerRef }][])
  .filter(([, w]) => w.kind === 'mono');

/** Sentinelle d'un champ du pending — un id de combattant DISTINCT par nom de champ. */
const sentinel = (field: string) => `§${field}`;

/** Pending FANTÔME : tout champ lu rend sa sentinelle, et le nom du champ est ENREGISTRÉ (1ʳᵉ passe →
 *  on sait quels combattants créer ; 2ᵈᵉ passe → `spec.actor` les retrouve dans le groupe). */
const ghostPending = (seen: Set<string>) =>
  new Proxy({} as Record<string, unknown>, {
    get(_t, prop) {
      if (typeof prop !== 'string') return undefined;
      seen.add(prop);
      return sentinel(prop);
    },
  });

const stateWith = (pendingKey: string, pending: unknown, ids: string[]): Jeu =>
  ({
    battle: null, // hors combat : `actorIn` résout dans le GROUPE
    party: ids.map((id) => ({ id, kind: 'heros' })),
    possessions: [],
    compagnies, compagnieDuGroupe, detenus,
    [pendingKey]: pending,
  }) as unknown as Jeu;

describe('#1015 — le porteur déclaré (`FLOW_VERBS.jetOwner`) EST l’acteur que le flux débite', () => {
  it('tout flux mono déclare son porteur (le variant l’exige à la compilation — mesuré ici aussi)', () => {
    // 29 → 28 (#700, 2026-09-30) : `fall` passe MULTI (une rangée par tombant, EDO 01 l.231).
    // 28 → 27 (#1765, 2026-10-13) : `trample` devient l’option canonique `pietinement` des attaques gratuites (LDB 85 l.387).
    // 27 → 25 (#6586, 2026-12-09) : `marchandage` et `evaluation` deviennent des étapes de groupe de la cascade (LDB 12 l.187-200).
    // 25 → 23 (#6586, 2026-12-10) : `rechargement` et `dissipation` deviennent des étapes de groupe de la cascade (LDB 12 l.187-200).
    // 23 → 22 (#6586, 2026-12-10) : `fuiteDeVapeur` devient une étape de la cascade tenue par le mécanicien (MDG 12 l.328-330).
    // 22 → 21 (#6639, 2026-12-11) : `frenesie` devient une étape de la cascade (LDB 21 l.31).
    // 21 → 20 (#6639, 2026-12-11) : `recuperation` devient l’étape `liberation` de la cascade (LDB 16 l.66, l.84).
    // 20 → 19 (#6639, 2026-12-11) : `distraire` devient une étape de la cascade (LDB 10 l.364 ; CRB 021 l.199).
    // 19 → 17 (#6639, 2026-12-11) : `battement` et `protection` deviennent des étapes de la cascade (LDB 10 l.103 ; LDB 41 l.142).
    // 17 → 16 (#6639, 2026-12-11) : `manoeuvre` devient une étape de la cascade (LDB 85 l.290, l.318).
    // 16 → 15 (#6639, 2026-12-11) : `auContact` devient une étape de la cascade (LDB 62 l.176).
    // 15 → 14 (#6639, 2026-12-11) : `empoignade` devient une étape de la cascade (LDB 14 l.161).
    // 14 → 13 (#6639, 2026-12-12) : `focalisation` devient une étape de la cascade (LDB 46 l.128-132).
    // 13 → 12 (#6639, 2026-12-12) : `approche` devient une étape de la cascade (LDB 21 l.27).
    // 12 → 11 (#6639, 2026-12-12) : `course` devient une étape de la cascade (LDB 15 l.41).
    // 11 → 10 (#7317, 2026-12-22) : `mainEnsanglantee` devient une étape de la cascade (AA 07 l.117).
    // 10 → 9 (#6639, 2026-12-27) : `corruption` devient une étape de la cascade (LDB 19 l.35, l.48, l.58).
    expect(MONO.length).toBeGreaterThanOrEqual(9);
    expect(MONO.filter(([, w]) => !w.jetOwner).map(([k]) => k)).toEqual([]);
  });

  for (const [prefix, w] of MONO) {
    it(`${prefix} : \`${w.jetOwner!.pending}.${w.jetOwner!.field}\` = l’acteur de \`spec.actor\``, () => {
      const jet = w.jetOwner!;
      const flow = FLOWS[prefix as keyof typeof FLOWS];
      const seen = new Set<string>();
      const pending = ghostPending(seen);
      // 1ʳᵉ passe : aucun combattant — on RELÈVE les champs que `spec.actor` consulte.
      const probe = stateWith(jet.pending, pending, []);
      flow.actorOf((() => probe) as Get);
      expect(seen.size, `${prefix} : \`spec.actor\` ne lit AUCUN champ du pending`).toBeGreaterThan(0);
      // 2ᵈᵉ passe : un combattant PAR champ lu → l'acteur résolu NOMME le champ dont il provient.
      const ids = [...seen].map(sentinel);
      const s = stateWith(jet.pending, pending, ids);
      const actor = flow.actorOf((() => s) as Get);
      expect(actor, `${prefix} : \`spec.actor\` ne résout aucun acteur (clé de pending fautive ?)`).toBeDefined();
      const declared = (s as unknown as Record<string, Record<string, unknown>>)[jet.pending][jet.field];
      expect(declared, `${prefix} : \`${jet.field}\` n’est pas un champ du pending`).toBe(sentinel(jet.field));
      expect(actor!.id, `${prefix} : la table dit \`${jet.field}\`, le flux débite un AUTRE champ`).toBe(declared);
    });
  }
});
