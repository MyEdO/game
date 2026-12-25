/**
 * Psychologie DATA-DRIVEN (LDB 21/85) — `parsePsychTraits` lit la sémantique psy directement dans la
 * DONNÉE : `TraitData.capabilities` (`psychType`/`psychImmune`/`psychIndice` de `traits.json`) + le
 * `TraitInstance` structuré (`value` = Indice de Peur/Terreur ; `arg` = Cible d'un trait ciblé, un id
 * STABLE de `groups.json` ou `@id` d'un individu posé par une scène — jamais une chaîne FR). Ajouter/éditer
 * un trait psy = la DONNÉE (au Codex), zéro code par trait.
 */
import type { PsychParse } from './types';
import type { PsychTrait } from '../psychology';
import type { TraitList } from '../statEntry';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { entreeDe, entreeOfferteDe, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import type { IdsParEspace } from '../../data/schemas/_ids.generated';
import { choixDeLArg } from '../../data/schemas/grammaire/reference';
import { cibleDeLArg, ciblePsyLue, estCibleType, type CiblePsy } from './ciblage';

export type { PsychParse } from './types';

/** Les Traits psy que le moteur NOMME, par `id` STABLE de `psychology.json` (LDB 21) : chaque valeur est typée
 *  par l'espace `psychology.json` d'`IdsParEspace`, un id hors catalogue ne compile pas. Le type d'un Trait
 *  porté reste OUVERT (`string`, #1692) : le Codex en crée d'autres. */
export const PSY = {
  frenesie: 'frenesie', peur: 'peur', terreur: 'terreur', animosite: 'animosite', haine: 'haine', prejuge: 'prejuge', phobie: 'phobie',
} as const satisfies Record<string, IdsParEspace['psychology.json']>;

/** La Psychologie `type` est-elle offerte au cœur de la partie (`entreeOfferteDe`) : seul
 *  prédicat d'offre, lu par chaque pose et chaque lecture de Trait psy ; un type que le catalogue ne connaît pas
 *  passe. CRB 116 l.3-35 ; #1816 */
export function psychologieOfferte(type: string, cat: Catalogue = catalogueDuProcessus()): boolean {
  return !entreeDe('psychologies', type, cat) || !!entreeOfferteDe('psychologies', type, cat);
}

/** Cibles d'UNE instance : son `arg` est une seule Cible — plusieurs Cibles sont plusieurs instances,
 *  agrégées par `parsePsychTraits`. « (un/une/deux) au choix » = wildcard(s) — Cible `undefined`
 *  (inerte tant que non désignée par l'éditeur ; « deux au choix » émet 2 entrées wildcard). Un `arg`
 *  qu'aucune Cible ne lit (`cibleDeLArg`) → `undefined` (inerte), jamais une chaîne FR résiduelle. Sans
 *  `arg`, la Cible fixe de la def (`capabilities.psychCible`). */
function ciblesDeLInstance(x: { id: string; arg?: string }, psychCible: string | undefined, cat: Catalogue): (CiblePsy | undefined)[] {
  if (x.arg === undefined) return [psychCible === undefined ? undefined : ciblePsyLue(psychCible, cat)];
  const id = x.arg.trim();
  if (!id) return [undefined];
  const choix = choixDeLArg(id);
  if (choix) return Array.from({ length: choix }, () => undefined);
  return [cibleDeLArg(x.id, id, cat)];
}

/** Propriétés psy d'un combattant, dérivées de ses `TraitInstance` via les capacités de la donnée. */
export function parsePsychTraits(traits: TraitList, cat: Catalogue = catalogueDuProcessus()): PsychParse {
  const out: PsychParse = {};
  for (const x of traits) {
    const caps = entreeDe('traits', x.id, cat)?.capabilities;
    if (!caps) continue;
    if (caps.psychImmune || caps.swarm) out.psychImmune = true; // Nuée LDB 85 l.253
    const pt = caps.psychType;
    if (pt && !psychologieOfferte(pt, cat)) continue;
    // CRB 115 l.104
    const indice = x.value ?? caps.psychIndice;
    if (pt === PSY.peur) {
      if (indice != null && !x.sAjoute) out.causesPeur = Math.max(out.causesPeur ?? 0, indice);
    } else if (pt === PSY.terreur) {
      if (indice != null) out.causesTerreur = Math.max(out.causesTerreur ?? 0, indice);
    } else if (pt && estCibleType(pt, cat)) {
      for (const cible of ciblesDeLInstance(x, caps.psychCible, cat)) {
        const trait: PsychTrait = { type: pt, cible };
        if (caps.psychIndice != null) trait.indice = caps.psychIndice;
        (out.psychTraits ??= []).push(trait);
      }
    }
  }
  return out;
}
