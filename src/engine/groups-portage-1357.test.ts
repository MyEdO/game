import { describe, it, expect } from 'vitest';
import { collectionDuCatalogue, entreeDe } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { catalogueDuBanc } from '../noyau/banc.testkit';
import { groupesDe } from './groups';
import { norm } from '../lib/normalize';

const cat = catalogueDeTest(livreDe(catalogueDuBanc()));
const creatures = collectionDuCatalogue('creatures', cat);

/**
 * Garde ANTI-RÉGRESSION du portage #1357 : la dérivation des Groupes par MOT-CLÉ DE DOSSIER
 * (`FOLDER_RULES`) et par TABLE DE TRAIT (`TRAIT_RULES`) est morte — les Groupes sont désormais
 * DÉCLARÉS en donnée (`CreatureData.grantGroups`, `TraitData.capabilities.grantGroups`).
 *
 * Les deux tables sont GELÉES ci-dessous en fixture (recopiées de l'état d'avant le portage) et
 * rejouées sur tout le bestiaire : chaque Groupe qu'elles produisaient doit figurer parmi ceux que la
 * donnée déclare aujourd'hui. Une entrée ajoutée à un dossier « historique » sans porter son
 * `grantGroups`, ou un `grantGroups` amputé par un renommage, rougit ici en nommant la créature ; un
 * Groupe AJOUTÉ par la donnée (porteur neuf) n'est pas une perte.
 *
 * Ce n'est PAS un contrat pour l'avenir (un nouveau dossier n'a aucune obligation de mot-clé) : c'est
 * la preuve, rejouable, que la migration n'a rien perdu.
 */

/** GELÉ — `FOLDER_RULES` d'avant #1357 (ordonnées, la plus spécifique d'abord). */
const FOLDER_RULES_GELEES: { kw: string; group: string }[] = [
  { kw: 'peaux-vertes', group: 'peau-verte' },
  { kw: 'morts sans repos', group: 'mort-vivant' },
  { kw: 'hommes-betes', group: 'homme-bete' },
  { kw: 'hommes-rats', group: 'skaven' },
  { kw: 'demon', group: 'demon' },
  { kw: 'cultistes', group: 'cultiste' },
  { kw: 'betes', group: 'bete' },
];

/** GELÉ — `TRAIT_RULES` d'avant #1357. */
const TRAIT_RULES_GELEES: { traitId: string; group: string }[] = [
  { traitId: 'mort-vivant', group: 'mort-vivant' },
  { traitId: 'demoniaque', group: 'demon' },
];

const groupeDuDossier = (folder?: string | null): string | null => {
  if (!folder) return null;
  const n = norm(folder);
  return FOLDER_RULES_GELEES.find((r) => n.includes(r.kw))?.group ?? null;
};

/** Copie VERBATIM de `groupsFor` d'AVANT #1357 (tables vivantes, `folder` en entrée). */
function groupsForAvant(src: {
  folder?: string | null;
  traits?: { id: string }[];
  talents?: { talentId: string; spec?: string }[];
  extras?: string[];
}): string[] {
  const out: string[] = [];
  const push = (g?: string | null) => {
    if (g && !out.includes(g)) out.push(g);
  };
  const pushAll = (gs?: string[]) => {
    for (const g of gs ?? []) push(g);
  };
  if (src.folder) push(groupeDuDossier(src.folder));
  for (const t of src.traits ?? []) {
    const rule = TRAIT_RULES_GELEES.find((r) => r.traitId === t.id);
    if (rule) push(rule.group);
    // AVANT le portage, `mort-vivant`/`demoniaque` ne portaient PAS de `capabilities.grantGroups` :
    // on rejoue la lecture telle qu'elle était en neutralisant les deux entrées migrées.
    if (!rule) pushAll(entreeDe('traits', t.id, cat)?.capabilities?.grantGroups);
  }
  for (const t of src.talents ?? []) {
    if (!t.spec || !entreeDe('talents', t.talentId, cat)?.grantSpecGroups) continue;
    pushAll(entreeDe('gods', norm(t.spec), cat)?.grantGroups);
  }
  (src.extras ?? []).forEach(push);
  return out;
}

/** Groupes que la donnée retire VOLONTAIREMENT à ce que le mot-clé de dossier dérivait : les peuples doués de raison du
 *  chapitre « Les bêtes de Lustrie » du BNO ne sont pas des bêtes (#6147). */
const RETRAITS_CURES: Record<string, readonly string[]> = {
  saurus: ['bete'], skinks: ['bete'], cameleons: ['bete'], slann: ['bete'], kroxigor: ['bete'],
};

describe('#1357 — portage des Groupes vers la donnée : parité avec les tables mortes', () => {
  it('aucune entrée du bestiaire ne perd un Groupe que les tables produisaient', () => {
    const ecarts: string[] = [];
    for (const c of creatures) {
      const talents = c.talents.map((t) => ({ talentId: t.id, spec: t.spec }));
      // `grantGroups` d'AVANT la migration = ceux d'aujourd'hui moins la catégorie que le dossier dérivait.
      const categorie = groupeDuDossier(c.folder);
      const extrasAvant = (c.grantGroups ?? []).filter((g) => g !== categorie);
      const avant = groupsForAvant({ folder: c.folder, extras: extrasAvant, traits: c.traits, talents });
      const apres = groupesDe({ groups: c.grantGroups, traits: c.traits, talents }, cat);
      if (avant.some((g) => !apres.includes(g) && !RETRAITS_CURES[c.id]?.includes(g))) {
        ecarts.push(`${c.id} [${c.folder}] : tables [${avant}] ≠ donnée [${apres}]`);
      }
    }
    expect(ecarts, `Groupes perdus par le portage :\n${ecarts.join('\n')}`).toEqual([]);
    expect(creatures.length).toBeGreaterThan(0); // le corpus mesuré n'est pas vide
  });

  it('la mesure MORD : chaque règle gelée produit son Groupe sur au moins une entrée du corpus mesuré', () => {
    for (const r of FOLDER_RULES_GELEES) {
      expect(creatures.some((c) => groupeDuDossier(c.folder) === r.group), `dossier « ${r.kw} » absent du corpus`).toBe(true);
    }
    for (const r of TRAIT_RULES_GELEES) {
      expect(creatures.some((c) => (c.traits ?? []).some((t) => t.id === r.traitId)), `Trait « ${r.traitId} » absent du corpus`).toBe(true);
    }
  });

  it('les deux Traits migrés déclarent leur Groupe en donnée (le canal de remplacement EXISTE)', () => {
    expect(entreeDe('traits', 'mort-vivant', cat)?.capabilities?.grantGroups).toEqual(['mort-vivant']);
    expect(entreeDe('traits', 'demoniaque', cat)?.capabilities?.grantGroups).toEqual(['demon']);
    expect(entreeDe('careers', 'soldat', cat)?.grantGroups).toBeDefined(); // le canal carrière, lui, n'a pas bougé
    expect(entreeDe('classes', 'roublards', cat)?.grantGroups).toBeDefined();
  });
});
