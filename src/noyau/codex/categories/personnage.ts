/** Les catégories du Codex : le personnage : espèces, carrières, Compétences et talents. */

import { type Catalogue, type EntreeDuDataset, coeurDeLaPartie, collectionDuCatalogue, entreeDe } from '../../../data/schemas/catalogue/catalogue';
import {
  type CodexCategorySpec,
  type CodexFact,
  type CodexRow,
  type CodexSection,
  type CodexTab,
  ETATS_DU_CODEX,
  advancementRow,
  charRefRows,
  chips,
  depuisEnveloppe,
  fact,
  facts,
  idRefRow,
  join,
  possessionsRequisesDe,
  reverseSections,
  sections,
  trappingChips,
  trappingRefRows,
  valeurFR,
} from '../fiche';
import { t as tr } from '../../../i18n';
import { humanizeCondition } from '../mots/conditions';
import { humanizeDonneDuTest } from '../mots/flux';
import { charAbr, libelleOuAbsence, refLabel as refLabelAuCatalogue, specLabel } from '../../../data/schemas/catalogue/libelles';
import type { SpecsSource } from '../../../data/schemas/grammaire/valeurs/sources';
import { specCatalogOf } from '../../../data/schemas/catalogue/ids';
import { type NiveauDeCarriere, entreesDeNiveau, levelsForCareer } from '../../../data/schemas/catalogue/porteurs';
import { libelleDuStatut, memeStatut } from '../../../engine/money';
import { CHAR_KEYS, CHAR_LABELS, type CharKey } from '../../../engine/types';
import { BASE_HUMAINE, baseDEspece } from '../../../engine/character';
import { avecSigne } from '../../../lib/avecSigne';
import { catalogueDuProcessus } from '../../../data/catalogueDuProcessus';
import { type DiceSpec, formatDice } from '../../../engine/dice';
import { careersForSpecies } from '../../../data/schemas/catalogue/carrieresAleatoires';
import { type TableauDeCouleur, documentDeRace } from '../../../data/schemas/catalogue/creation';
import { file as fichierDetails } from '../../../data/schemas/defs/personnages/details';
import { rangeeDuSigne } from '../../../engine/creation';
import { careerGrantSection, effectsSection, passiveSection, surincantationSection } from '../describe';
import { sectionsDesFlows } from '../flowsDesChamps';
import { file as fichierTalents } from '../../../data/schemas/defs/personnages/talents';
import { file as fichierCarrieres } from '../../../data/schemas/defs/personnages/careers';
import { fourchette } from '../../../engine/tables';
import { opRows } from '../opRows';
import { file as fichierCompetences } from '../../../data/schemas/defs/personnages/skills';
import { talentMaxLabel } from '../../../engine/careerSlots';
import { ligneTestsEnVigueur } from '../../../engine/talentsPossedes';
import { equipementDuPlan, pasDuPlan } from '../../monde/planDuNiveau';
import type { CleCodex } from '../../../data/schemas/_cles-de-dataset.generated';


/** Le Test associé `test` d'un Talent, lié à sa Compétence quand il n'en désigne qu'une, sans condition à juger. */
const testDuTalent = (test: EntreeDuDataset<'talents'>['test'], cat: Catalogue): CodexFact | null => {
  const f = fact(tr('codex.fiche.test'), test?.raw ?? humanizeDonneDuTest(test ?? undefined, ETATS_DU_CODEX, cat));
  const [seule, autre] = test?.matches ?? [];
  return f && seule?.skill && !autre
    ? { ...f, kref: { category: 'skills', id: seule.skill.id, label: refLabelAuCatalogue('skills', { id: seule.skill.id }, undefined, cat) } } : f;
};

/** Fait « Spécialisations » d'une Compétence/Talent : catalogue ÉNUMÉRABLE (`specCatalogOf` — registre
 *  partagé si `specsSource`, sinon TOUTES les `specs[]`, hors-pool comprises : le Codex est un écran de
 *  RÉFÉRENCE) rendu en libellés FR via `specLabel`. Null si le domaine n'a aucune spec. */
const specsFact = (dataset: 'skills' | 'talents', def: { id: string; specsSource?: SpecsSource; specs?: readonly { readonly id: string }[] }, cat: Catalogue): string | null => {
  const ids = specCatalogOf(def, cat);
  return ids.length ? ids.map((id) => specLabel(dataset, def.id, id, cat)).join(', ') : null;
};

/** Fourchette de Statut social d'une carrière (LDB 05) : `status` du 1er échelon → celui du dernier
 *  (« Bronze 1 → Or 1 »). Un seul échelon ⇒ statut simple ; aucune donnée ⇒ null (fait omis). */
const careerStatusRange = (levels: readonly NiveauDeCarriere[]): string | null => {
  if (!levels.length) return null;
  const first = levels[0].statut;
  const last = levels[levels.length - 1].statut;
  return memeStatut(first, last) ? libelleDuStatut(first) : `${libelleDuStatut(first)} → ${libelleDuStatut(last)}`;
};

// SOURCE UNIQUE du contenu structuré d'une fiche de race — onglets Profil / Carrières / Détails.
// Consommée par le Codex (`registry.especes`) ET l'étape Race du créateur (`SpeciesRaceScreen`) : ses
// sections Compétences/Talents, et ses Caractéristiques par `caracteristiqueDEspece` — Carrières/Détails
// restent au Codex —, pour qu'elles ne puissent pas diverger. Données tirées des MÊMES tables que le
// créateur (`careersForSpecies`, le document de la race). Les faits-clés (M/Destin/Résilience)
// restent en en-tête (méta), pas ici ; le tirage aléatoire (création) est ajouté PAR le créateur.

/** Base d'espèce d'une Caractéristique (`null` : inexistante) et son écart à la colonne Humain, signé (`undefined` sans
 *  écart, ou pour la variation propre d'une espèce hors de la création). Lue par `raceCharSection` et l'étape Race du créateur. LDB 06 l.35-53 ; LDB 77 l.107 */
export function caracteristiqueDEspece(s: Pick<EntreeDuDataset<'species'>, 'baseChar'>, k: CharKey): { base: number | null; ecart: string | undefined } {
  const base = baseDEspece(s, k);
  const diff = base === null || typeof s.baseChar[k] === 'object' ? 0 : base - BASE_HUMAINE;
  return { base, ecart: diff !== 0 ? avecSigne(diff) : undefined };
}

/** Section « Caractéristiques de base » d'une race — chaque carac affiche son écart racial (±). */
export function raceCharSection(s: Pick<EntreeDuDataset<'species'>, 'baseChar'>, cat: Catalogue = catalogueDuProcessus()): CodexSection {
  const rows: CodexRow[] = CHAR_KEYS.map((k) => {
    const { base, ecart } = caracteristiqueDEspece(s, k);
    const variation = s.baseChar[k];
    return {
      t: 'kv',
      k: charAbr(k, cat),
      v: base === null ? '–' : typeof variation === 'object' && variation ? `${formatDice({ n: variation.des, sides: 10 })} ${avecSigne(variation.fixe)}` : ecart ? `${base} (${ecart})` : String(base),
      kref: { category: 'characteristics', id: k, label: CHAR_LABELS[k] },
    };
  });
  return { title: tr('codex.fiche.caracteristiquesDeBase'), layout: 'grid', rows };
}

/** Section « Compétences de race » — chips cliquables, « A ou B » éclaté en choix. */
export function raceSkillSection(s: Pick<EntreeDuDataset<'species'>, 'skills'>, cat: Catalogue): CodexSection | null {
  const rows = s.skills.map((a) => advancementRow('skills', a, cat));
  return rows.length ? { title: tr('codex.fiche.competencesDeRace'), layout: 'chips', rows } : null;
}

/** Section « Talents de race » — chips cliquables, « A ou B » éclaté en choix. Note d'atelier finale
 *  (#393 P2, verdict juge vision P1 item 8) : les choix/tirages (« au d100 ») ne se tranchent pas ici,
 *  mais à l'étape 5 (Compétences & Talents) du créateur. */
export function raceTalentSection(s: Pick<EntreeDuDataset<'species'>, 'talents'>, cat: Catalogue = catalogueDuProcessus()): CodexSection | null {
  const rows = s.talents.map((a) => advancementRow('talents', a, cat));
  if (!rows.length) return null;
  return { title: tr('codex.fiche.talentsDeRace'), layout: 'chips', rows: [...rows, { t: 'nb', text: tr('codex.fiche.seTranchentALEtape5') }] };
}

/** Section « Carrières accessibles » d'une race — groupées par classe, cliquables (→ fiche carrière). */
export function raceCareerSection(s: EntreeDuDataset<'species'>, cat: Catalogue): CodexSection | null {
  const accessible = careersForSpecies(s, false, cat);
  const rows: CodexRow[] = [];
  for (const cl of collectionDuCatalogue('classes', cat)) {
    const list = accessible.filter((c) => c.class.id === cl.id);
    if (list.length) rows.push({ t: 'sub', label: cl.label }, ...list.map((c) => idRefRow('careers', c.id, undefined, undefined, cat)));
  }
  return rows.length ? { title: tr('codex.fiche.carrieresAccessibles'), layout: 'chips', rows } : null;
}

/** L'âge, la taille et les couleurs `p` d'une race ou d'une espèce, chaque trait chiffré suivi de son texte d'aide `aide`. */
const rangeesDuPhysique = (p: { age: DiceSpec; taille: DiceSpec } & Record<TableauDeCouleur, readonly { label: string }[]>, aide: (cle: 'age' | 'taille') => CodexRow[]): CodexRow[] => [
  { t: 'sub', label: tr('codex.fiche.age') }, { t: 'text', text: tr('codex.fiche.ans', { v: formatDice(p.age) }) }, ...aide('age'),
  { t: 'sub', label: tr('codex.fiche.taille') }, { t: 'text', text: `${formatDice(p.taille)} cm` }, ...aide('taille'),
  ...([['yeux', tr('codex.fiche.yeux')], ['cheveux', tr('codex.fiche.cheveux')]] as const).flatMap(([tableau, label]): CodexRow[] => (p[tableau].length
    ? [{ t: 'sub', label }, { t: 'text', text: [...new Set(p[tableau].map((r) => r.label))].join(', ') }] : [])),
];

/** Section « Détails » d'une race — âge, taille, yeux & cheveux (document de la race), noms. */
export function raceDetailSection(s: EntreeDuDataset<'species'>, cat: Catalogue): CodexSection {
  const race = documentDeRace(s.refChar.id, cat);
  const ref = race.id;
  const details = cat[fichierDetails];
  /** La rangée du texte d'aide `cle` de la race : sa surcharge, sinon le texte de toutes les races ; aucune sans texte. */
  const aide = (cle: 'age' | 'taille' | 'nom'): CodexRow[] => {
    const surcharge = details?.texts[cle].bySpecies[ref];
    const text = surcharge ?? details?.texts[cle].all;
    const chemin = surcharge ? `texts.${cle}.bySpecies.${ref}` : `texts.${cle}.all`;
    return text ? [{ t: 'text', text, porteur: { type: 'details', id: 'details', chemin } }] : [];
  };
  const rows = rangeesDuPhysique({ age: race.age.dice, taille: race.taille.dice, yeux: race.yeux.entries, cheveux: race.cheveux.entries }, aide);
  const nom = aide('nom');
  if (nom.length) rows.push({ t: 'sub', label: tr('codex.fiche.noms') }, ...nom);
  return { title: tr('codex.fiche.ageTailleApparence'), layout: 'list', rows };
}

export function raceFicheTabs(s: EntreeDuDataset<'species'>, cat: Catalogue): CodexTab[] {
  const career = raceCareerSection(s, cat);
  return [
    { title: tr('codex.fiche.profil'), sections: sections(raceCharSection(s, cat), raceSkillSection(s, cat), raceTalentSection(s, cat)) },
    ...(career ? [{ title: tr('codex.fiche.carrieres'), sections: [career] }] : []),
    ...(s.horsDeLaCreation ? [] : [{ title: tr('codex.fiche.details'), sections: [raceDetailSection(s, cat)] }]),
  ];
}

/**
 * CORPS AFFICHÉ d'une dépense de ressource (`characteristics.options`), sa prose matérialisée (`desc`). La DONNÉE reste
 * le VERBATIM recollable de la Source, puce de liste comprise (« - **Je te renie ! :** … », règle 5) : c'est
 * l'AFFICHAGE qui retire ce que le sous-en-tête dit DÉJÀ — la puce orpheline et le libellé répété.
 * Retrait STRUCTUREL (le préfixe est reconnu depuis le `label` de l'option, jamais réécrit) : une
 * option dont le verbatim ne commence pas par son nom est rendue telle quelle.
 */
export function optionBody(o: { label: string; desc?: string }): string {
  const sansPuce = (o.desc ?? '').replace(/^\s*[-*]\s+/, '');
  const echappe = o.label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return sansPuce.replace(new RegExp(`^\\*\\*${echappe}\\s*:\\*\\*\\s*`), '');
}

export const CATEGORIES_PERSONNAGE = {

  especes: {
    label: 'codex.fiche.especes', genre: 'codex.genre.especes', group: 'personnage',
    build: (_bibliotheque, cat) => collectionDuCatalogue('species', cat).map((s) => depuisEnveloppe(s, {
      group: s.horsDeLaCreation ? collectionDuCatalogue('creatures', cat).find((c) => c.especeDeNaissance?.id === s.id)?.folder ?? undefined : documentDeRace(s.refChar.id, cat).groupe,
      meta: facts(fact(tr('codex.fiche.mouvement'), s.movement), fact(tr('codex.fiche.destin'), s.fate?.fate), fact(tr('codex.fiche.resilience'), s.fate?.resilience)),
      tabs: () => raceFicheTabs(s, cat),
    }, cat)),
  },
  especesCrb: {
    label: 'codex.fiche.especesCrb', genre: 'codex.genre.especesCrb', group: 'personnage',
    build: (_bibliotheque, cat) => collectionDuCatalogue('especesCrb', cat).map((e) => depuisEnveloppe(e, {
      meta: facts(fact(tr('codex.fiche.mouvement'), e.movement), fact(tr('codex.fiche.destin'), e.fate), fact(tr('codex.fiche.fortune'), e.fortune)),
      sections: () => sections(
        raceCharSection(e, cat),
        { title: tr('codex.fiche.languesCourantes'), layout: 'chips', rows: e.langues.map((a) => advancementRow('skills', a, cat)) },
        raceSkillSection(e, cat),
        raceTalentSection(e, cat),
        e.physique ? { title: tr('codex.fiche.ageTailleApparence'), layout: 'list', rows: rangeesDuPhysique({ ...e.physique, age: e.physique.age.dice, taille: e.physique.taille.dice }, () => []) } : null,
      ),
    }, cat)),
  },
  careers: {
    // Les desc de Carrière (LDB 2) suivent la convention d'épigraphe WFRP : leurs couples
    // citation+attribution se rendent en carte-parchemin, à LEUR place dans le corps.
    label: 'codex.fiche.carrieres', genre: 'codex.genre.carrieres', group: 'personnage',
    build: (bibliotheque, cat) => collectionDuCatalogue('careers', cat).map((c) => {
      const levels = levelsForCareer(c.id, cat);
      const className = libelleOuAbsence(entreeDe('classes', c.class.id, cat), 'classe', c.class.id);
      // Les échelons réunis en UN onglet « Progression », chacun suivi de ses alternatifs.
      const levelSections: CodexSection[] = entreesDeNiveau(c.id, cat).map((lv) => ({
        title: tr('codex.fiche.niveau', { level: lv.niveau, label: lv.label, status: libelleDuStatut(lv.statut) }),
        layout: 'chips' as const,
        rows: [
          // Les Caractéristiques avancées sont des IDS (`CharKey` = id de `characteristics.json`) :
          // elles sortent en rangées de référence, jamais en phrase jointe re-appariée par libellé.
          ...(lv.characteristics.length ? [{ t: 'sub', label: tr('codex.fiche.caracteristiquesAvancees') } as CodexRow, ...charRefRows(lv.characteristics)] : []),
          ...(lv.skills.length ? [{ t: 'sub', label: tr('codex.fiche.competences') } as CodexRow, ...lv.skills.map((a) => advancementRow('skills', a, cat))] : []),
          ...(lv.talents.length ? [{ t: 'sub', label: tr('codex.fiche.talents') } as CodexRow, ...lv.talents.map((a) => advancementRow('talents', a, cat))] : []),
          ...(lv.traits?.length ? [{ t: 'sub', label: tr('codex.fiche.traits') } as CodexRow, ...lv.traits.map((id) => idRefRow('traits', id, undefined, undefined, cat))] : []),
          ...(lv.trappings.length ? [{ t: 'sub', label: tr('codex.fiche.possessions') } as CodexRow, ...trappingRefRows(lv.trappings, cat)] : []),
          ...(lv.possessionsRequises ? [{ t: 'sub', label: tr('codex.fiche.possessionsRequises') } as CodexRow, ...trappingRefRows(possessionsRequisesDe(lv), cat)] : []),
        ],
      }));
      return depuisEnveloppe(c, {
        sub: className, group: className,
        // Faits-clés en en-tête (comme les Races portent M/Destin/Résilience) : Classe + fourchette de Statut social.
        meta: facts(fact(tr('codex.fiche.classe'), className), fact(tr('codex.fiche.statut'), careerStatusRange(levels))),
        tabs: () => [
          ...(levelSections.length ? [{ title: tr('codex.fiche.progression'), sections: levelSections }] : []),
          ...sections(chips(tr('codex.fiche.sortsPermis'), (c.talentsBornes ?? []).flatMap(({ talent, spells }): CodexRow[] => [
            { t: 'sub', label: refLabelAuCatalogue('talents', talent, undefined, cat) }, ...spells.map((id) => idRefRow('spells', id, undefined, undefined, cat)),
          ])), ...sectionsDesFlows(fichierCarrieres, c, ['avantLesRevenus', 'suiteDesRevenus'], cat)).map((s) => ({ title: s.title, sections: [s] })),
          ...reverseSections('careers', c.id, bibliotheque, cat).map((s) => ({ title: s.title, sections: [s] })), // Races y accédant
        ],
      }, cat);
    }),
  },
  characteristics: {
    ordre: 'livre', label: 'codex.fiche.caracteristiques', genre: 'codex.genre.caracteristiques', group: 'personnage',
    build: (bibliotheque, cat) => collectionDuCatalogue('characteristics', cat).map((c) => depuisEnveloppe(c, {
      sub: c.nature === 'roll' || c.nature === 'mv' ? tr('codex.fiche.caracteristique') : undefined,
      // LDB 06 l.90
      meta: c.nature === 'roll' ? facts(fact(tr('codex.fiche.bonus'), tr('codex.fiche.chiffreDesDizaines'))) : undefined,
      sections: () => sections(
        c.options?.length
          ? {
            title: tr('codex.fiche.depenses'), layout: 'list' as const,
            // Les dépenses qui adressent le même passage (`descRef`) le rendent une fois, sous le dernier de leurs libellés.
            rows: c.options.flatMap((o, i, toutes) => [{ t: 'sub', label: o.label } as CodexRow,
              ...(toutes[i + 1]?.desc === o.desc ? [] : [{ t: 'text', text: optionBody(o), porteur: { chemin: `options[${i}].desc` } } as CodexRow])]),
          }
          : null,
        ...reverseSections('characteristics', c.id, bibliotheque, cat),
      ),
    }, cat)),
  },
  classes: {
    label: 'codex.fiche.classes', genre: 'codex.genre.classes', group: 'personnage',
    build: (bibliotheque, cat) => collectionDuCatalogue('classes', cat).map((c) => depuisEnveloppe(c, {
      sections: () => sections(trappingChips(tr('codex.fiche.possessionsDeDepart'), c.trappings, cat), ...reverseSections('classes', c.id, bibliotheque, cat)),
    }, cat)),
  },
  stars: {
    label: 'codex.fiche.etoiles', genre: 'codex.genre.etoiles', group: 'personnage',
    build: (_bibliotheque, cat) => collectionDuCatalogue('stars', cat).map((s) => {
      const r = rangeeDuSigne(s, cat);
      return depuisEnveloppe({ ...s, desc: r.desc }, {
        sub: r.signe,
        meta: facts(fact(tr('codex.fiche.dates'), r.dates), fact(tr('codex.fiche.dieu'), r.dieux), fact(tr('codex.fiche.ascendant'), r.ascendant)),
        sections: () => sections(passiveSection(s.ops, tr('codex.fiche.effetDuSigne'), cat)),
      }, cat);
    }),
  },
  optionsDeCreation: {
    label: 'codex.fiche.optionsDeCreation', genre: 'codex.genre.optionsDeCreation', group: 'personnage',
    build: (_bibliotheque, cat) => collectionDuCatalogue('optionsDeCreation', cat).map((o) => {
      const condition = (when: Parameters<typeof humanizeCondition>[0] | undefined) => (when ? humanizeCondition(when, ETATS_DU_CODEX, false, cat) : tr('codex.fiche.sinon'));
      const { augmentations, acces } = o;
      return depuisEnveloppe(o, {
        sub: condition(o.when),
        meta: facts(
          fact(tr('codex.fiche.regleRequise'), o.gatedByRule ? refLabelAuCatalogue('reglesOptionnelles', o.gatedByRule, undefined, cat) : null),
          fact(tr('codex.fiche.augmentationsParRangee'), augmentations ? tr('codex.fiche.augmentationsParRangee.v', augmentations) : null),
          fact(tr('codex.fiche.priseEnJeu'), o.enJeu ? tr('codex.fiche.priseEnJeu.v') : null),
        ),
        sections: () => sections(
          acces && {
            title: tr('codex.fiche.jetDAcces'), layout: 'list',
            rows: [
              ...acces.chances.map((c): CodexRow => ({ t: 'kv', k: condition(c.when), v: tr('codex.fiche.pourcentage', { pct: c.pct }) })),
              ...(acces.libreSous ? [{ t: 'kv', k: tr('codex.fiche.libreSous'), v: refLabelAuCatalogue('reglesOptionnelles', acces.libreSous, undefined, cat) } as CodexRow] : []),
            ],
          },
          ...o.rangees.map((r): CodexSection => ({
            title: r.label, layout: 'list',
            rows: [
              ...(r.age ? [{ t: 'kv', k: tr('codex.fiche.age'), v: join(fourchette(r.age.min, r.age.max), r.age.de ? formatDice(r.age.de) : null) } as CodexRow] : []),
              ...opRows([...(r.ops ?? [])], undefined, cat),
              ...(r.aLaCreation ?? []).flatMap((b, i): CodexRow[] => [{ t: 'sub', label: b.when || i ? condition(b.when) : tr('codex.fiche.aLaCreation') }, ...opRows([...b.ops], undefined, cat)]),
              ...(r.reserves?.supplementairesAuPlus === undefined ? [] : [{ t: 'kv', k: tr('codex.fiche.pointsSupplementairesAuPlus'), v: String(r.reserves.supplementairesAuPlus) } as CodexRow]),
              ...(r.reserves?.sansSupplementaire ? [{ t: 'sub', label: tr('codex.fiche.sansPointsSupplementaires') } as CodexRow, ...opRows([...r.reserves.sansSupplementaire], undefined, cat)] : []),
              ...(r.reserves?.plafond === undefined ? [] : [{ t: 'kv', k: tr('codex.fiche.plafondDesReserves'), v: String(r.reserves.plafond) } as CodexRow]),
            ],
          })),
        ),
      }, cat);
    }),
  },
  motivations: {
    label: 'codex.fiche.motivations', genre: 'codex.genre.motivations', group: 'personnage',
    // Les actes où le jeu la reconnaît et ce que chacun rend (la règle `motivation`), puis ce qui la nomme. LDB 17 l.79-83
    build: (bibliotheque, cat) => {
      const regle = entreeDe('regles', 'motivation', cat)?.acteReconnu;
      return collectionDuCatalogue('motivations', cat).map((m) => depuisEnveloppe(m, {
        sections: () => sections({
          title: tr('codex.fiche.actesReconnus'),
          rows: regle ? [
            ...m.reconnue.map((acte) => ({ t: 'kv' as const, k: acte.label, v: tr(acte.parLieu ? 'codex.fiche.acteReconnuParLieu' : 'codex.fiche.acteReconnu', { n: regle.determination }) })),
            idRefRow('regles', 'motivation', undefined, undefined, cat),
          ] : [],
        }, ...reverseSections('motivations', m.id, bibliotheque, cat)),
      }, cat));
    },
  },
  sortesDAmbition: {
    label: 'codex.fiche.sortesDAmbition', genre: 'codex.genre.sortesDAmbition', group: 'personnage',
    // Qui la porte, sa place, son Trait et ce qu'elle rapporte sous le cœur de la partie. LDB 06 l.475-523 ;
    // CRB 017 l.13-25, l.68-70 ; DPG 22 l.7-73 ; DPG 21 l.39-49
    build: (bibliotheque, cat) => collectionDuCatalogue('sortesDAmbition', cat).map((s) => {
      const c = s.coeurs[coeurDeLaPartie(cat)];
      return depuisEnveloppe(s, {
        meta: facts(
          fact(tr('codex.fiche.ambition.porteur'), c?.when && humanizeCondition(c.when, ETATS_DU_CODEX, false, cat)),
          fact(tr('codex.fiche.ambition.auDepart'), c?.places?.auDepart),
          fact(tr('codex.fiche.ambition.parSeance'), c?.places?.parSeance),
          fact(tr('codex.fiche.ambition.auDela'), c?.places?.auDela === undefined ? undefined : tr('carnet.cout.chance', { n: c.places.auDela })),
          fact(tr('codex.fiche.ambition.tenace'), c?.tenace && tr('codex.fiche.ambition.tenace.valeur')),
          fact(tr('codex.fiche.ambition.retraite'), c?.retraite && tr('codex.fiche.ambition.retraite.valeur')),
          fact(tr('codex.fiche.ambition.retenueAuDeces'), c?.retenueAuDeces === undefined ? undefined : tr('codex.fiche.ambition.retenueAuDeces.valeur', { px: c.retenueAuDeces })),
          fact(tr('codex.fiche.ambition.commune'), c?.commune && tr('codex.fiche.ambition.commune.valeur')),
          fact(tr('codex.fiche.ambition.reprise'), c?.repriseParUnParent && tr('codex.fiche.ambition.reprise.valeur')),
        ),
        sections: () => sections({
          title: tr('codex.fiche.rapporte'),
          rows: c ? [
            ...(c.auProgres ? [{ t: 'sub' as const, label: tr('carnet.progres') }, ...opRows(c.auProgres, undefined, cat)] : []),
            { t: 'sub' as const, label: tr('carnet.accomplissement') }, ...opRows(c.auSolde, undefined, cat),
          ] : [],
        }, {
          title: tr('codex.fiche.ambition.tantQuElleCourt'),
          rows: c ? [
            ...(c.tantQuElleCourt ? [idRefRow(entreeDe('psychologies', c.tantQuElleCourt.trait.id, cat) ? 'psychologies' : 'traits', c.tantQuElleCourt.trait.id, undefined, undefined, cat)] : []),
            ...(c.aLaPlaceDe ? [{ t: 'sub' as const, label: tr('codex.fiche.aLaPlaceDe') }, idRefRow('sortesDAmbition', c.aLaPlaceDe.id, undefined, undefined, cat)] : []),
            ...(c.deLaSorte ? [{ t: 'sub' as const, label: tr('codex.fiche.ambition.deLaSorte') }, idRefRow('sortesDAmbition', c.deLaSorte.id, undefined, undefined, cat)] : []),
            ...(c.talents ? [{ t: 'sub' as const, label: tr('codex.fiche.ambition.talents') }, ...c.talents.map(({ talent, victoire: { px, pxSurUneTribu } }) => idRefRow('talents', talent.id, undefined,
              pxSurUneTribu === undefined ? tr('codex.fiche.ambition.talents.victoire', { px }) : tr('codex.fiche.ambition.talents.victoireSurUneTribu', { px, tribu: pxSurUneTribu }), cat))] : []),
            ...(c.exclusiveDe ? [{ t: 'sub' as const, label: tr('codex.fiche.ambition.jamaisAvec') }, ...c.exclusiveDe.map((id) => idRefRow('sortesDAmbition', id, undefined, undefined, cat))] : []),
          ] : [],
        }, {
          title: tr('codex.fiche.ambition.exemples'),
          rows: (s.exemples ?? []).map((e) => ({ t: 'kv' as const, k: e.titre, v: e.etapes.map((x) => x.desc).join(' ') })),
        }, ...reverseSections('sortesDAmbition', s.id, bibliotheque, cat)),
      }, cat);
    }),
  },
  skills: {
    label: 'codex.fiche.competences', genre: 'codex.genre.competences', group: 'competences',
    build: (bibliotheque, cat) => collectionDuCatalogue('skills', cat).map((s) => depuisEnveloppe(s, {
      sub: join(CHAR_LABELS[s.characteristic], valeurFR(fichierCompetences, 'acces', s.acces)),
      meta: facts(fact(tr('codex.fiche.caracteristique'), CHAR_LABELS[s.characteristic]), fact(tr('codex.fiche.acces'), valeurFR(fichierCompetences, 'acces', s.acces)), fact(tr('codex.fiche.specialisations'), specsFact('skills', s, cat))),
      sections: () => sections(passiveSection(s.passive, undefined, cat), ...reverseSections('skills', s.id, bibliotheque, cat)),
    }, cat)),
  },
  talents: {
    label: 'codex.fiche.talents', genre: 'codex.genre.talents', group: 'competences',
    build: (bibliotheque, cat) => collectionDuCatalogue('talents', cat).map((e) => depuisEnveloppe(e, {
      meta: facts(fact(tr('codex.fiche.max'), talentMaxLabel(e.max)), testDuTalent(ligneTestsEnVigueur(e, cat), cat), fact(tr('codex.fiche.specialisations'), specsFact('talents', e, cat))),
      sections: () => sections(
        careerGrantSection(e.passive, undefined, cat),
        // `talentPassiveMods` répète les ops par niveau ; celle qui n'a aucun paramètre n'a rien à cumuler.
        passiveSection(e.passive, e.max !== 1 && e.passive?.some((o) => Object.keys(o).length > 1) ? tr('codex.describe.modificateursPassifsParNiveau') : undefined, cat),
        ...(e.passiveParSpec ?? []).map((p) => passiveSection(p.passive, p.specs.map((s) => specLabel('talents', e.id, s, cat)).join(', '), cat)),
        passiveSection(e.aura && [{ op: 'aura', ...e.aura }], tr('codex.fiche.aura'), cat),
        effectsSection(e.effects, ETATS_DU_CODEX, tr('codex.fiche.effetsDeclenches'), cat),
        surincantationSection(e.surincantation?.groupes, ETATS_DU_CODEX, cat),
        ...sectionsDesFlows(fichierTalents, e, ['offres'], cat),
        ...reverseSections('talents', e.id, bibliotheque, cat),
      ),
    }, cat)),
  },
  axes: {
    label: 'codex.fiche.axesDeForces', genre: 'codex.genre.axesDeForces', group: 'competences',
    build: (_bibliotheque, cat) => collectionDuCatalogue('axes', cat).map((a) => depuisEnveloppe(a, {
      meta: facts(fact(tr('codex.fiche.portee'), a.core ? tr('codex.fiche.socleDeBase') : tr('codex.fiche.axeDeScenario'))),
      sections: () => sections(
        a.skills?.length ? { title: tr('codex.fiche.competences'), layout: 'chips', rows: a.skills.map((r) => idRefRow('skills', r.id, r.spec, undefined, cat)) } : null,
        a.talents?.length ? { title: tr('codex.fiche.talents'), layout: 'chips', rows: a.talents.map((r) => idRefRow('talents', r.id, r.spec, undefined, cat)) } : null,
      ),
    }, cat)),
  },
  plansDeCarriere: {
    label: 'codex.fiche.plansDeCarriere', genre: 'codex.genre.plansDeCarriere', group: 'competences',
    // Une section par niveau, les pas dans l'ordre du plan (`pasDuPlan`), chacun à sa fiche, le badge disant sa cible ;
    // puis l'équipement du niveau (`equipementDuPlan`), chaque objet à sa fiche. #5600 #5601
    build: (_bibliotheque, cat) => collectionDuCatalogue('plansDeCarriere', cat).map((p) => {
      const rangees = new Map<number, CodexRow[]>();
      const ajouter = (niveau: number, rows: CodexRow[]) => rangees.set(niveau, [...(rangees.get(niveau) ?? []), ...rows]);
      for (const { niveau, achat, cible } of pasDuPlan(p)) {
        const rangee = ((): CodexRow => {
          switch (achat.genre) {
            case 'talent': return { ...idRefRow('talents', achat.ref.id, achat.ref.spec, undefined, cat), badge: tr('codex.plan.rangVise', { rang: cible }) } as CodexRow;
            case 'sort': return idRefRow('spells', achat.id, undefined, undefined, cat);
            case 'competence': return { ...idRefRow('skills', achat.ref.id, achat.ref.spec, undefined, cat), badge: tr('codex.plan.augmentationsVisees', { avances: cible }) } as CodexRow;
            case 'carac': return { ...idRefRow('characteristics', achat.id, undefined, undefined, cat), badge: tr('codex.plan.augmentationsVisees', { avances: cible }) } as CodexRow;
          }
        })();
        ajouter(niveau, [rangee]);
      }
      const equipement = equipementDuPlan(p, undefined, cat);
      for (const niveau of new Set(equipement.map((o) => o.niveau))) {
        ajouter(niveau, [
          { t: 'sub', label: tr('codex.plan.equipement') } as CodexRow,
          ...equipement.filter((o) => o.niveau === niveau).map((o) => idRefRow('trappings', o.ref.id, o.ref.spec, undefined, cat)),
        ]);
      }
      return depuisEnveloppe(p, {
        meta: facts(fact(tr('codex.fiche.carriere'), entreeDe('careers', p.carriere.id, cat)?.label), fact(tr('codex.plan.titre'), p.titre)),
        sections: () => sections(p.aLEngagement ? { title: tr('codex.plan.aLEngagement'), rows: opRows(p.aLEngagement, undefined, cat) } : null, ...[...rangees].sort(([a], [b]) => a - b).map(([niveau, rows]) => ({ title: tr('codex.plan.niveau', { niveau: String(niveau) }), rows }))),
      }, cat);
    }),
  },
  celestialHouses: {
    ordre: 'livre', label: 'codex.fiche.demeuresAstrologiques', genre: 'codex.genre.demeuresAstrologiques', group: 'personnage',
    // ADE II 20 l.98-106, l.108
    build: (_bibliotheque, cat) => collectionDuCatalogue('celestialHouses', cat).map((h) => depuisEnveloppe(h, { sub: fourchette(h.min, h.max) }, cat)),
  },
} satisfies Partial<Record<CleCodex, CodexCategorySpec>>;
