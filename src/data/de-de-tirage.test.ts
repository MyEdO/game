/**
 * Le DÉ DE TIRAGE d'un document-table (`options.deDeTirage`, `grammaire/document.ts`) : il vit dans le
 * document, et le lecteur le tire de là (`deDeTirageDe`, `src/data/schemas/rangees.ts`). #1667
 */
import { deDuCiel } from '../engine/ciel';
import { collectionDuCatalogue } from './schemas/catalogue/catalogue';
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { DEFS_DE_DOCUMENT, validateDataset } from './schemas/validate';
import { z } from 'zod';
import { META_CHARGE, tableTiree } from './schemas/grammaire/document';
import { deDeTirageDe } from './schemas/rangees';
import type { DiceSpec } from '../engine/dice';
import { estObjet } from '../lib/objet.mjs';
import { type Season } from '../engine/travelStages';
import { massBattleHazardsDie, starSubDie, weather } from './index';
import type * as obsessions from './schemas/defs/personnages/obsessions';
import type * as miscast from './schemas/defs/magie/miscast';
import { catalogueDuProcessus } from './catalogueDuProcessus';
import { BIBLIOTHEQUE } from './_racines-vivantes.generated';
import { catalogueDeTest } from './schemas/catalogue/catalogueDeTest.testkit';
import { deDuTableauDeCouleur } from './schemas/catalogue/creation';

/** Le dé IMPRIMÉ par le livre pour chaque document-table, à sa réf. */
const LIVRE: Record<string, { die: DiceSpec; ref: string }> = {
  'artillery-misfire': { die: { n: 1, sides: 10 }, ref: 'AA 10 l.272' },
  dispersion: { die: { n: 1, sides: 10 }, ref: 'LDB 14 l.144' },
  'reaction-au-statut': { die: { n: 1, sides: 10 }, ref: 'LDB 08 l.40' },
  'tableau-capricieux': { die: { n: 1, sides: 10 }, ref: 'MSRC 15 l.162' },
  'incidents-monte': { die: { n: 1, sides: 100 }, ref: 'EDOC 07 l.150' },
  'problemes-vehicule': { die: { n: 1, sides: 100 }, ref: 'EDOC 07 l.259' },
  'structure-criticals': { die: { n: 1, sides: 100 }, ref: 'AA 10 l.118' },
  obsessions: { die: { n: 2, sides: 10 }, ref: 'EDOC 12 l.172' },
  'talents-aleatoires': { die: { n: 1, sides: 100 }, ref: 'LDB 05 l.514' },
  'races-ldb': { die: { n: 1, sides: 100 }, ref: 'LDB 04 l.95' },
  'races-gnome': { die: { n: 1, sides: 100 }, ref: 'NADJ 14 l.68' },
  'races-ogre': { die: { n: 1, sides: 100 }, ref: 'ADE II 02 l.110' },
  'races-gnome-et-ogre': { die: { n: 1, sides: 100 }, ref: 'maison, NADJ 14 l.68, ADE II 02 l.110' },
  'mutation-nature-humain': { die: { n: 1, sides: 100 }, ref: 'LDB 19 l.76' },
  'mutation-nature-halfling': { die: { n: 1, sides: 100 }, ref: 'LDB 19 l.76' },
  'mutation-nature-nain': { die: { n: 1, sides: 100 }, ref: 'LDB 19 l.76' },
  'mutation-nature-haut-elfe': { die: { n: 1, sides: 100 }, ref: 'LDB 19 l.76' },
  'mutation-nature-elfe-sylvain': { die: { n: 1, sides: 100 }, ref: 'LDB 19 l.76' },
  'mutation-nature-ogre': { die: { n: 1, sides: 100 }, ref: 'ADE II 02 l.172, LDB 19 l.76' },
  'mutation-nature-gnome': { die: { n: 1, sides: 100 }, ref: 'NADJ 15 l.174, LDB 19 l.76' },
  'cargaisons-mer-printemps': { die: { n: 1, sides: 100 }, ref: 'MDG 15 l.403, l.405' },
  'cargaisons-mer-ete': { die: { n: 1, sides: 100 }, ref: 'MDG 15 l.403, l.405' },
  'cargaisons-mer-automne': { die: { n: 1, sides: 100 }, ref: 'MDG 15 l.403, l.405' },
  'cargaisons-mer-hiver': { die: { n: 1, sides: 100 }, ref: 'MDG 15 l.403, l.405' },
  'cargaisons-terre-printemps': { die: { n: 1, sides: 100 }, ref: 'MSRC 13 l.69, l.75' },
  'cargaisons-terre-ete': { die: { n: 1, sides: 100 }, ref: 'MSRC 13 l.69, l.76' },
  'cargaisons-terre-automne': { die: { n: 1, sides: 100 }, ref: 'MSRC 13 l.69, l.77' },
  'cargaisons-terre-hiver': { die: { n: 1, sides: 100 }, ref: 'MSRC 13 l.69, l.78' },
  humain: { die: { n: 1, sides: 100 }, ref: 'LDB 05 l.210' },
  halfling: { die: { n: 1, sides: 100 }, ref: 'LDB 05 l.210' },
  nain: { die: { n: 1, sides: 100 }, ref: 'LDB 05 l.210' },
  'haut-elfe': { die: { n: 1, sides: 100 }, ref: 'LDB 05 l.210' },
  'elfe-sylvain': { die: { n: 1, sides: 100 }, ref: 'LDB 05 l.210' },
  gnome: { die: { n: 1, sides: 100 }, ref: 'NADJ 14 l.79, LDB 05 l.210' },
  ogre: { die: { n: 1, sides: 100 }, ref: 'ADE II 02 l.126, LDB 05 l.210' },
  middenheim: { die: { n: 1, sides: 100 }, ref: 'Middenheim 09 l.13, LDB 05 l.210' },
  middenland: { die: { n: 1, sides: 100 }, ref: 'Middenheim 09 l.13, LDB 05 l.210' },
  nordland: { die: { n: 1, sides: 100 }, ref: 'Middenheim 09 l.13, LDB 05 l.210' },
  norse: { die: { n: 1, sides: 100 }, ref: 'MDG 07 l.271' },
  'variantes-cavalier': { die: { n: 1, sides: 100 }, ref: 'AA 02 l.117-128' },
  'variantes-chevalier': { die: { n: 1, sides: 100 }, ref: 'AA 02 l.117-128' },
  'variantes-pretre-guerrier': { die: { n: 1, sides: 100 }, ref: 'AA 02 l.117-128' },
  'variantes-soldat': { die: { n: 1, sides: 100 }, ref: 'AA 02 l.117-128' },
  'variantes-colporteur': { die: { n: 1, sides: 100 }, ref: 'AA 02 l.117-128' },
  'variantes-erudit': { die: { n: 1, sides: 100 }, ref: 'AA 02 l.117-128' },
  'variantes-ingenieur': { die: { n: 1, sides: 100 }, ref: 'AA 02 l.117-128' },
  'variantes-apothicaire': { die: { n: 1, sides: 100 }, ref: 'VDM 03 l.23-31' },
  'variantes-sorcier': { die: { n: 1, sides: 100 }, ref: 'VDM 03 l.23-31' },
  'variantes-garde': { die: { n: 1, sides: 100 }, ref: 'VDM 03 l.23-31' },
  'variantes-mystique': { die: { n: 1, sides: 100 }, ref: 'VDM 03 l.23-31' },
  ivresse: { die: { n: 1, sides: 10 }, ref: 'LDB 09 l.477' },
  'accidents-conduite-attelage': { die: { n: 1, sides: 10 }, ref: 'LDB 09 l.142' },
  'force-des-vents': { die: { n: 1, sides: 10 }, ref: 'LDB 46 l.183' },
  'miscast-mineure': { die: { n: 1, sides: 100 }, ref: 'LDB 46 l.34' },
  'miscast-majeure': { die: { n: 1, sides: 100 }, ref: 'LDB 46 l.58' },
  'miscast-mineure-vdm': { die: { n: 1, sides: 100 }, ref: 'VDM 02 l.218' },
  'miscast-majeure-vdm': { die: { n: 1, sides: 100 }, ref: 'VDM 02 l.243' },
  'miscast-mineure-crb': { die: { n: 1, sides: 100 }, ref: 'CRB 070 l.161' },
  'miscast-majeure-crb': { die: { n: 1, sides: 100 }, ref: 'CRB 070 l.186' },
  'miscast-waaagh': { die: { n: 1, sides: 100 }, ref: 'TT 11 l.59' },
  'miscast-colere': { die: { n: 1, sides: 100 }, ref: 'LDB 40 l.54' },
  'mendier-ennuis': { die: { n: 1, sides: 10 }, ref: 'maison, LDB 09 l.97' },
  'expedition-lustrienne': { die: { n: 1, sides: 100 }, ref: 'Lustria 88 l.78' },
  'allure-demoniaque-nurgle': { die: { n: 1, sides: 10 }, ref: 'EDOC 13 l.276' },
  'allure-demoniaque-slaanesh': { die: { n: 1, sides: 10 }, ref: 'EDOC 13 l.276' },
  'allure-demoniaque-tzeentch': { die: { n: 1, sides: 10 }, ref: 'EDOC 13 l.276' },
  'allure-demoniaque-indivisible': { die: { n: 1, sides: 10 }, ref: 'EDOC 13 l.276' },
  'contremaitre-lieu': { die: { n: 1, sides: 100 }, ref: 'AA 12 l.70' },
  'contremaitre-objectif': { die: { n: 1, sides: 100 }, ref: 'AA 12 l.95' },
  'contremaitre-personnalite': { die: { n: 1, sides: 100 }, ref: 'AA 12 l.123' },
  'vdm-incantateur-hasardeux-domaine': { die: { n: 1, sides: 100 }, ref: 'VDM 15 l.196' },
  'vdm-siphonnage-de-sort': { die: { n: 1, sides: 10 }, ref: 'VDM 15 l.216' },
  'magie-sauvage-eerc': { die: { n: 1, sides: 100 }, ref: 'EERC 022 l.48' },
  'visions-amanite-mauve-eerc': { die: { n: 1, sides: 100 }, ref: 'EERC 033 l.13' },
  'vdm-marques-arcaniques-lumiere': { die: { n: 1, sides: 10 }, ref: 'VDM 04 l.156' },
  'vdm-marques-arcaniques-metal': { die: { n: 1, sides: 10 }, ref: 'VDM 05 l.142' },
  'vdm-marques-arcaniques-vie': { die: { n: 1, sides: 10 }, ref: 'VDM 06 l.141' },
  'vdm-marques-arcaniques-cieux': { die: { n: 1, sides: 10 }, ref: 'VDM 07 l.142' },
  'vdm-marques-arcaniques-ombres': { die: { n: 1, sides: 10 }, ref: 'VDM 08 l.136' },
  'vdm-marques-arcaniques-mort': { die: { n: 1, sides: 10 }, ref: 'VDM 09 l.134' },
  'vdm-marques-arcaniques-feu': { die: { n: 1, sides: 10 }, ref: 'VDM 10 l.134' },
  'vdm-marques-arcaniques-bete': { die: { n: 1, sides: 10 }, ref: 'VDM 11 l.142' },
  'vdm-maladie-coups-de-poing-maudits': { die: { n: 1, sides: 10 }, ref: 'VDM 12 l.918' },
  'vdm-catastrophes-de-brassage': { die: { n: 1, sides: 10 }, ref: 'VDM 12 l.421' },
  'vdm-symboles-augure': { die: { n: 1, sides: 10 }, ref: 'VDM 03 l.502' },
  'vdm-symboles-augure-inverses': { die: { n: 1, sides: 10 }, ref: 'VDM 03 l.502' },
  physique: { die: { n: 1, sides: 100 }, ref: 'LDB 19 l.116' },
  mentale: { die: { n: 1, sides: 100 }, ref: 'LDB 19 l.144' },
  'edoc-phys-toute': { die: { n: 1, sides: 100 }, ref: 'EDOC 12 l.65' },
  'edoc-phys-khorne': { die: { n: 1, sides: 100 }, ref: 'EDOC 12 l.65' },
  'edoc-phys-nurgle': { die: { n: 1, sides: 100 }, ref: 'EDOC 12 l.65' },
  'edoc-phys-slaanesh': { die: { n: 1, sides: 100 }, ref: 'EDOC 12 l.65' },
  'edoc-phys-tzeentch': { die: { n: 1, sides: 100 }, ref: 'EDOC 12 l.65' },
  'edoc-tete-bestiale-toute': { die: { n: 1, sides: 100 }, ref: 'EDOC 12 l.152' },
  'edoc-tete-bestiale-khorne': { die: { n: 1, sides: 100 }, ref: 'EDOC 12 l.152' },
  'edoc-tete-bestiale-nurgle': { die: { n: 1, sides: 100 }, ref: 'EDOC 12 l.152' },
  'edoc-tete-bestiale-slaanesh': { die: { n: 1, sides: 100 }, ref: 'EDOC 12 l.152' },
  'edoc-tete-bestiale-tzeentch': { die: { n: 1, sides: 100 }, ref: 'EDOC 12 l.152' },
  'edoc-mental-toute': { die: { n: 1, sides: 100 }, ref: 'EDOC 12 l.204' },
  'edoc-mental-khorne': { die: { n: 1, sides: 100 }, ref: 'EDOC 12 l.204' },
  'edoc-mental-nurgle': { die: { n: 1, sides: 100 }, ref: 'EDOC 12 l.204' },
  'edoc-mental-slaanesh': { die: { n: 1, sides: 100 }, ref: 'EDOC 12 l.204' },
  'edoc-mental-tzeentch': { die: { n: 1, sides: 100 }, ref: 'EDOC 12 l.204' },
  'criticals-ldb-tete': { die: { n: 1, sides: 100 }, ref: 'LDB 18 l.53' },
  'criticals-ldb-bras': { die: { n: 1, sides: 100 }, ref: 'LDB 18 l.53' },
  'criticals-ldb-corps': { die: { n: 1, sides: 100 }, ref: 'LDB 18 l.53' },
  'criticals-ldb-jambe': { die: { n: 1, sides: 100 }, ref: 'LDB 18 l.53' },
  'criticals-aa-tete': { die: { n: 1, sides: 100 }, ref: 'AA 07 l.32' },
  'criticals-aa-bras': { die: { n: 1, sides: 100 }, ref: 'AA 07 l.32' },
  'criticals-aa-corps': { die: { n: 1, sides: 100 }, ref: 'AA 07 l.32' },
  'criticals-aa-jambe': { die: { n: 1, sides: 100 }, ref: 'AA 07 l.32' },
  'criticals-crb-tete': { die: { n: 1, sides: 100 }, ref: 'CRB 038 l.45' },
  'criticals-crb-bras': { die: { n: 1, sides: 100 }, ref: 'CRB 038 l.45' },
  'criticals-crb-corps': { die: { n: 1, sides: 100 }, ref: 'CRB 038 l.45' },
  'criticals-crb-jambe': { die: { n: 1, sides: 100 }, ref: 'CRB 038 l.45' },
  'tableau-des-oups': { die: { n: 1, sides: 100 }, ref: 'LDB 14 l.23-30 (« bandes 01-00 »)' },
  'tableau-des-evenements': { die: { n: 1, sides: 100 }, ref: 'LDB 22 l.5' },
  'signes-astrologiques': { die: { n: 1, sides: 100 }, ref: 'ADE II 03 l.42' },
  peripeties: { die: { n: 1, sides: 10 }, ref: 'LDB 51 l.210' },
  'rencontres-positives': { die: { n: 1, sides: 100 }, ref: 'EDOC 08 l.190' },
  'rencontres-fortuites': { die: { n: 1, sides: 100 }, ref: 'EDOC 08 l.190' },
  'rencontres-dangereuses': { die: { n: 1, sides: 100 }, ref: 'EDOC 08 l.190' },
  'rencontres-de-route': { die: { n: 1, sides: 10 }, ref: 'CRB 076 l.160' },
  'rencontres-de-riviere': { die: { n: 1, sides: 10 }, ref: 'CRB 076 l.187' },
  'compagnons-de-route': { die: { n: 1, sides: 10 }, ref: 'CRB 076 l.202' },
  'vie-urbaine': { die: { n: 1, sides: 10 }, ref: 'CRB 076 l.217' },
  'rencontres-de-jungle': { die: { n: 1, sides: 100 }, ref: 'Lustria 83 l.112' },
  'rencontres-de-riviere-lustrie': { die: { n: 1, sides: 10 }, ref: 'Lustria 83 l.137' },
};

/** Le dé IMPRIMÉ par le livre pour chaque table tirée NICHÉE (`tableTiree`, `grammaire/document.ts`),
 *  par `fichier › chemin` (une table d'une liste à clé s'y nomme par son `id`). */
const TABLES_NICHEES_LIVRE: Record<string, { die: DiceSpec; ref: string }> = {
  'arcane-phenomena.json › tables.vdm-corruption-chaotique': { die: { n: 1, sides: 100 }, ref: 'VDM 14 l.49-58 (« bandes 1–00 »)' },
  'arcane-phenomena.json › tables.vdm-corruption-necromantique': { die: { n: 1, sides: 100 }, ref: 'VDM 14 l.66-75 (« bandes 1–00 »)' },
  'arcane-phenomena.json › tables.vdm-flux-magique': { die: { n: 1, sides: 10 }, ref: 'VDM 14 l.96' },
  'contrebande.json › generateur': { die: { n: 1, sides: 100 }, ref: 'Salzenmund 71 l.73' },
  'contrebande.json › rumeurs': { die: { n: 1, sides: 10 }, ref: 'Salzenmund 71 l.102' },
  'land-cargo.json › rumeurs': { die: { n: 1, sides: 100 }, ref: 'MSRC 13 l.283' },
  'land-cargo.json › qualiteDuVin': { die: { n: 1, sides: 10 }, ref: 'MSRC 13 l.97' },
  'mass-battle.json › hazards': { die: { n: 1, sides: 10 }, ref: 'ADE II 08 l.311' },
  'river-navigation.json › windDirections': { die: { n: 1, sides: 10 }, ref: 'MSRC 7 l.25' },
  'river-navigation.json › windForces': { die: { n: 1, sides: 10 }, ref: 'MSRC 7 l.27' },
  'sea-events.json › boardEvents': { die: { n: 1, sides: 100 }, ref: 'MDG 15 l.133' },
  'sea-events.json › fastVoyage': { die: { n: 1, sides: 10 }, ref: 'MDG 15 l.32' },
  'sea-events.json › portEvents': { die: { n: 2, sides: 10 }, ref: 'MDG 15 l.242' },
  'sea-navigation.json › orientation.changementDeCap': { die: { n: 1, sides: 10 }, ref: 'MDG 13 l.325' },
  'sea-navigation.json › vent.roseDesVents': { die: { n: 1, sides: 10 }, ref: 'MDG 13 l.251' },
  'weather.json › saisons.mer-des-griffes': { die: { n: 1, sides: 10 }, ref: 'MDG 13 l.170' },
  'water-exposure.json › diseases': { die: { n: 1, sides: 100 }, ref: 'MSRC 16 l.53' },
  'weather.json › saisons.printemps': { die: { n: 1, sides: 100 }, ref: 'EDOC 8 l.52-59' },
  'weather.json › saisons.ete': { die: { n: 1, sides: 100 }, ref: 'EDOC 8 l.52-59' },
  'weather.json › saisons.automne': { die: { n: 1, sides: 100 }, ref: 'EDOC 8 l.52-59' },
  'weather.json › saisons.hiver': { die: { n: 1, sides: 100 }, ref: 'EDOC 8 l.52-59' },
  'weather.json › saisons.lustrie-seche': { die: { n: 1, sides: 10 }, ref: 'Lustria 83 l.25' },
  'weather.json › saisons.lustrie-inondee': { die: { n: 1, sides: 10 }, ref: 'Lustria 83 l.25' },
  'weather.json › saisons.tunnels-ungdrin-ankor': { die: { n: 1, sides: 10 }, ref: 'LSS 35 l.17-23' },
  'weather.json › saisons.tunnels-frontiere-naine': { die: { n: 1, sides: 10 }, ref: 'LSS 35 l.17-23' },
  'weather.json › saisons.terriers-redoutes': { die: { n: 1, sides: 10 }, ref: 'LSS 35 l.17-23' },
};

/** Toute table tirée NICHÉE d'un document, lue au disque : un objet sous le document qui porte un `die` et
 *  des `entries`, hors table INLINE d'une op `rollTable` (`grammaire/mecanique/`). */
function tablesNichees(): { ou: string; die: DiceSpec }[] {
  const vues: { ou: string; die: DiceSpec }[] = [];
  const visite = (v: unknown, fichier: string, chemin: string[], document: boolean) => {
    if (Array.isArray(v)) return v.forEach((x, i) => visite(x, fichier, [...chemin, (x as { id?: string } | null)?.id ?? String(i)], document && !chemin.length));
    if (!v || typeof v !== 'object') return;
    const o = v as Record<string, unknown>;
    if (!document && !('op' in o) && estObjet(o.die) && Array.isArray(o.entries)) vues.push({ ou: `${fichier} › ${chemin.join('.')}`, die: o.die as unknown as DiceSpec });
    for (const [k, x] of Object.entries(o)) visite(x, fichier, [...chemin, k], false);
  };
  for (const d of DEFS_DE_DOCUMENT) visite(JSON.parse(readFileSync(join(process.cwd(), d.root, d.file), 'utf8')), d.file, [], true);
  return vues;
}

/** Tout document dont la FABRIQUE pose `die` (elle en publie la méta, `META_CHARGE`), lu au disque. */
function documentsADe(): { id: string; die: DiceSpec }[] {
  return DEFS_DE_DOCUMENT.filter((d) => d.meta?.die === META_CHARGE.die).flatMap((d) => {
    const doc = JSON.parse(readFileSync(join(process.cwd(), d.root, d.file), 'utf8')) as { id: string; die: DiceSpec } | { id: string; die: DiceSpec }[];
    return Array.isArray(doc) ? doc : [doc];
  });
}

describe('dé de tirage — en donnée, lu par le lecteur (#1667)', () => {
  it('chaque document-table nommé porte le dé imprimé par le livre', () => {
    const docs = documentsADe();
    for (const [id, livre] of Object.entries(LIVRE)) {
      expect(deDeTirageDe<typeof miscast>(docs, id), `${id} (${livre.ref})`).toEqual(livre.die);
    }
  });

  it('chaque saison de `weather.json` porte le dé imprimé par le livre, lu par le moteur', () => {
    for (const s of weather) {
      const livre = TABLES_NICHEES_LIVRE[`weather.json › saisons.${s.id}`];
      expect(deDuCiel(s.id as Season), `${s.id} (${livre.ref})`).toEqual(livre.die);
    }
  });

  it('chaque table tirée nichée nommée porte le dé imprimé par le livre', () => {
    const vues = new Map(tablesNichees().map((t) => [t.ou, t]));
    for (const [ou, livre] of Object.entries(TABLES_NICHEES_LIVRE)) {
      const t = vues.get(ou);
      expect(t, `${ou} : table tirée nichée absente de la donnée`).toBeDefined();
      expect(t!.die, `${ou} (${livre.ref})`).toEqual(livre.die);
    }
  });

  it('les tables à dé hors fabrique portent le dé imprimé par le livre, tel que leur lecteur le tire', () => {
    expect(collectionDuCatalogue('critiquesDeCoque', catalogueDuProcessus()).flatMap((d) => (d.die ? [d.die] : [])), 'critiques-de-coque (MDG 13 l.690 ; MDG 12 l.325 ; MSRC 12 l.259 ; EW 17 l.9)').toEqual([...Array(5).fill({ n: 1, sides: 10 }), ...Array(3).fill({ n: 1, sides: 100 })]);
    expect(starSubDie(), 'stars.json › sub (ADE II 03 l.63)').toEqual({ n: 1, sides: 10 });
    expect(massBattleHazardsDie(), 'mass-battle.json › hazards (ADE II 08 l.311)').toEqual({ n: 1, sides: 10 });
    expect(deDuTableauDeCouleur('yeux', catalogueDeTest(BIBLIOTHEQUE)), 'eyes.json › tirage (LDB 05 l.744)').toEqual({ n: 2, sides: 10 });
    expect(deDuTableauDeCouleur('cheveux', catalogueDeTest(BIBLIOTHEQUE)), 'hairs.json › tirage (LDB 05 l.758)').toEqual({ n: 2, sides: 10 });
  });

  it('un sous-tirage n’a qu’une forme, `{ die }` : le `Tirage` (`{ dice }`) est refusé à la porte du Codex', () => {
    for (const [fichier, cle] of [['stars.json', 'sub']] as const) {
      const doc = JSON.parse(readFileSync(join(process.cwd(), 'src/data', fichier), 'utf8')) as Record<string, unknown>;
      expect(validateDataset(fichier, { ...doc, [cle]: { die: { n: 1, sides: 10 } } }, catalogueDuProcessus()), `${fichier} › ${cle} en \`{ die }\``).toBeNull();
      expect(validateDataset(fichier, { ...doc, [cle]: { dice: { n: 1, sides: 10 } } }, catalogueDuProcessus()), `${fichier} › ${cle} en \`Tirage\``).toContain('"dice"');
    }
  });

  it('le dé se lit VIVANT sur le document, à l’appel', () => {
    const doc = { id: 'fixture', type: 'obsessions', label: 'Fixture', die: { n: 2, sides: 10 }, entries: [] };
    expect(deDeTirageDe<typeof obsessions>(doc)).toEqual({ n: 2, sides: 10 });
    doc.die = { n: 1, sides: 100 };
    expect(deDeTirageDe<typeof obsessions>(doc)).toEqual({ n: 1, sides: 100 });
  });

  it('une table tirée sans rangée est refusée', () => {
    const table = tableTiree(z.strictObject({ min: z.number(), max: z.number() }));
    expect(table.safeParse({ die: { n: 1, sides: 10 }, entries: [{ min: 1, max: 10 }] }).success).toBe(true);
    expect(table.safeParse({ die: { n: 1, sides: 10 }, entries: [] }).success, 'table tirée vide').toBe(false);
  });

  it('un document sans dé est refusé, jamais tiré à un dé par défaut', () => {
    expect(() => deDeTirageDe<typeof obsessions>({ id: 'fixture', type: 'obsessions', label: 'Fixture', entries: [] })).toThrow(/aucun dé de tirage/);
  });
});
