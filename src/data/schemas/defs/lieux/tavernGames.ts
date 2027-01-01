import { nommerChamps, nommerNoeud, metaDesChamps } from '../../grammaire/meta';
/** NADJ 54 l.11 */
import { z } from 'zod';
import { document } from '../../grammaire/document';
import { charKeySchema } from '../../grammaire/valeurs/profil';
import { deDeTirageSchema } from '../../grammaire/valeurs/des';
import { difficultySchema } from '../../grammaire/valeurs/difficulte';
import { ecartsDeCouverture } from '../../grammaire/ecarts-de-couverture';
import { enumNomme } from '../../grammaire/valeurs/enums';
import { maisonSchema } from '../../grammaire/valeurs/source';
import { plageOuverteSchema, plageSchema } from '../../grammaire/valeurs/plages';
import { conditionSchema } from '../../grammaire/mecanique/conditions';
import { executeesDe } from '../../grammaire/mecanique/opsRecursives';
import { testFixeSchema, porteurDeTestFixe } from '../../grammaire/mecanique/tests';
import { jetSchema, refuserLesDes, sujetDuJetSchema } from '../../grammaire/mecanique/valeursDOp';
import { specialSchema } from '../../grammaire/jeu-de-taverne';
import { idDe } from '../../grammaire/ref';
import { EFFETS_DE_POT, LANCERS, SCORES_DE_SEQUENCE, type DepartageDeSequence, type SequenceTableRow } from '../../../../engine/sequenceVocab';

export const file = 'tavernGames.json';
export const famille = 'entite';

const throwEffectSchema = z.enum(LANCERS);

/** Ce que chaque effet de Spécial exige du jeu, et le refus qui le dit : un Test dont il règle la Difficulté
 *  (NADJ 60 l.19), les dés d'un tour de mise (NADJ 55 l.9), un lancer noté aux chiffres du dé (NADJ 62 l.9). */
interface JeuASpeciaux { mode?: string; pot?: unknown; volley?: { gain?: string }; specials?: { effet: string }[] }
const JOUE_UN_TEST = { tenu: (jeu: JeuASpeciaux) => jeu.mode !== undefined, refus: 'Ce Spécial modifie un Test : le jeu doit se résoudre par un Test.' };
const EXIGENCES_DU_SPECIAL: Record<string, { tenu: (jeu: JeuASpeciaux) => boolean; refus: string }> = {
  cran: JOUE_UN_TEST,
  difficulte: JOUE_UN_TEST,
  des: { tenu: (jeu) => jeu.pot !== undefined, refus: 'Ce Spécial ajoute des dés au tour : le jeu doit se jouer à la mise.' },
  unites: { tenu: (jeu) => jeu.volley?.gain === 'chiffres-du-de', refus: 'Ce Spécial change le dé des unités : le lancer doit se noter aux chiffres du dé.' },
};

const doc = document(
  'tavernGames',
  famille,
  {
    /** NADJ 61 l.9, NADJ 63 l.7, NADJ 66 l.7, NADJ 69 l.7 */
    ...jetSchema.shape,
    /** NADJ 54 l.11 */
    fastSkill: nommerChamps(z.strictObject({
      ...sujetDuJetSchema.shape,
      /** Tag MAISON obligatoire : cet override n'est pas dans la source. */
      maison: maisonSchema,
    }), {
      skill: { label: 'Compétence' },
      characteristic: { label: 'Caractéristique' },
      maison: { label: 'Arbitrage maison' },
    }).optional(),
    /** Absent quand le jeu ne se résout pas au Test : l'Al-zahr est un jeu de MISE (`pot`). */
    mode: z.enum(['oppose', 'etendu']).optional(),
    drCible: z.number().optional(),
    drCap: z.number().optional(),
    /** Id du départage d'égalité résolu par le socle de séquence (`units-lowest` Dominos NADJ 63 l.7,
     *  `nul` Boules NADJ 59 l.7, `remise` L'Impératrice écarlate NADJ 68 l.7) — consommé par `src/noyau/sequenceCore.ts` (`resolveSequenceTie`). */
    tieBreak: enumNomme({
      'units-lowest': 'Dé des unités le plus bas', nul: 'Égalité maintenue', remise: 'Nouvelle mise ou abandon, puis nouvelle manche',
    } satisfies Record<DepartageDeSequence, string>).optional(),
    /** Ce qui s'ajoute au DR de chaque manche : un Bonus de Caractéristique (Bras de fer NADJ 57 l.7 : Force), ou le
     *  Mouvement (EDO 43 l.155) — consommé
     *  par `SequenceParams.drBonus` (`src/noyau/sequenceCore.ts`). */
    drBonus: z.union([charKeySchema, enumNomme({ mouvement: 'Mouvement' })]).optional(),
    /** L'Avantage est en jeu, aux règles habituelles (NADJ 57 l.7, NADJ 65 l.9) — `options[].combatTest` dit
     *  quel Test d'un jeu à options admet le +10 (LDB 14 l.213). */
    avantage: z.boolean().optional(),
    /** Un jeu d'esprit, ni de pur hasard ni d'adresse du corps : ses Tests sont au contexte `jeuDEsprit`. DSLF 019 l.43 */
    esprit: z.literal(true).optional(),
    /** Un jeu de cartes. NADJ 61 l.5 ; NADJ 68 l.5 */
    cartes: z.literal(true).optional(),
    /** Effets PAR MANCHE en `GameOp[]` (Bras de fer l.34 : +1 Avantage au vainqueur du tour,
     *  +1 Exténué tous les (Bonus d'Endurance) tours) — `SequenceParams.rounds`. */
    roundOps: nommerChamps(z.strictObject({
      winner: executeesDe().optional(),
      attrition: executeesDe().optional(),
      /** EDO 43 l.156 */
      echec: nommerChamps(z.strictObject({ dr: z.number().int().max(0), ops: executeesDe() }), { dr: { label: 'DR, ou pire' }, ops: { label: 'Effets' } }).optional(),
      attritionEvery: z.union([nommerNoeud(z.number(), { label: 'nombre' }), nommerChamps(z.strictObject({ charBonus: charKeySchema }), { charBonus: { label: 'Bonus de Caractéristique' } })]).optional(),
      /** Le porteur qui la remplit après une manche s'effondre et perd. EDO 43 l.156 ; MyEdO/game#2876 */
      effondrement: conditionSchema.optional(),
    }), {
      winner: { label: 'Vainqueur' },
      attrition: { label: 'Attrition' },
      echec: { label: 'Échec', hint: 'Effets sur qui rate le Test de la manche à ce DR, ou pire' },
      attritionEvery: { label: 'Fréquence d’attrition' },
      effondrement: { label: 'S’effondre et perd', hint: 'Jugé après chaque manche, sur chaque joueur' },
    }).superRefine((v, ctx) => refuserLesDes(v.winner, ctx, 'winner')).optional(),
    /** Effectif RAW d'un camp d'un jeu d'ÉQUIPE (Middenball l.119 : 11 par équipe) — le groupe le
     *  complète de figurants (`src/noyau/tavernFlow.ts`). */
    team: nommerChamps(z.strictObject({ size: z.number() }), { size: { label: 'Taille' } }).optional(),
    /** FORME d'un tour (capacité DÉCLARÉE, jamais déduite d'un effectif) : `team` = tous testent et on
     *  somme par équipe (Middenball l.119) ; `thrower` = un tour, un lanceur (Torchon l.111). */
    roundShape: z.enum(['team', 'thrower', 'pot', 'volley']).optional(),
    /** Options de Test d'une manche (Middenball l.119 : Bagarre (+20) OU Athlétisme (+0)) — le choix
     *  va au joueur ; la 1ʳᵉ option est celle que suivent les porteurs sans siège et les figurants. */
    options: z.array(nommerChamps(porteurDeTestFixe(z.strictObject({
      test: testFixeSchema,
      /** LDB 14 l.213 */
      combatTest: z.boolean().optional(),
    }), 'difficulty'), {
      test: { label: 'Test' },
      combatTest: { label: 'Test de combat' },
    })).min(2).optional(),
    /** Formule de score d'un CAMP (table `scoresDeSequence` : `sum` pour une équipe, l.117). */
    campScore: z.enum(SCORES_DE_SEQUENCE).optional(),
    /** Seuil d'un acquis de manche (Middenball l.117 : but à 25 DR d'équipe). */
    scoreThreshold: z.number().optional(),
    /** Mi-temps (Middenball l.117 : deux mi-temps de trois tours). */
    phases: nommerChamps(z.strictObject({ count: z.number(), rounds: z.number() }), { count: { label: 'Nombre' }, rounds: { label: 'Rounds' } }).optional(),
    /** Effectif du cercle qui esquive (Torchon l.107-109 : 11 danseurs, cible tirée au sort). */
    dancers: z.number().optional(),
    /** Table de score par plage de DR (Torchon l.109) — lue par `findTableEntry` via le socle. */
    table: z.array(nommerChamps(z.strictObject({
      ...plageOuverteSchema.shape, points: z.number(), label: z.string(),
    }), { ...metaDesChamps(plageOuverteSchema, { exigees: true }), points: { label: 'Points' }, label: { label: 'Libellé' } })).optional(),
    /** VOLÉE de lancers (famille 7 du socle) : Bête l.42, Arène l.70, Fléchettes l.95, Boules l.57.
     *  `gain`/`critique`/`maladresse`/`depassement` nomment un effet de lancer ENREGISTRÉ
     *  (table `lancers`, `src/noyau/sequenceCore.ts`), jamais un id de jeu. */
    volley: nommerChamps(z.strictObject({
      throws: z.number(),
      reserve: z.number().optional(),
      pick: z.enum(['reserve', 'choix']).optional(),
      rows: z.array(nommerChamps(z.strictObject({
        ...plageSchema.partial().shape,
        difficulty: difficultySchema.optional(),
        points: z.number().optional(),
        label: z.string(),
      }), {
        ...metaDesChamps(plageSchema, { exigees: true }),
        difficulty: { label: 'Difficulté' },
        points: { label: 'Points' },
        label: { label: 'Libellé' },
      })).optional(),
      gain: throwEffectSchema,
      critique: throwEffectSchema.optional(),
      maladresse: throwEffectSchema.optional(),
      depassement: throwEffectSchema.optional(),
      libre: plageSchema.optional(),
      exact: z.number().optional(),
      manches: z.number().optional(),
      ordre: z.enum(['declare', 'tirage']).optional(),
      /** Unité de borne de la famille quand la règle ne fixe aucun terme (anti-boucle, pas une règle). */
      manchesBorne: z.number().optional(),
      /** NADJ 59 l.7 */
      ecartage: z.literal(true).optional(),
      auxPoints: nommerChamps(z.strictObject({ manches: z.number() }), { manches: { label: 'Manches' } }).optional(),
    }), {
      throws: { label: 'Lancers' },
      reserve: { label: 'Réserve' },
      pick: { label: 'Sélection' },
      rows: { label: 'Rangées' },
      gain: { label: 'Gain' },
      critique: { label: 'Critique' },
      maladresse: { label: 'Maladresse' },
      depassement: { label: 'Dépassement' },
      libre: { label: 'Libre' },
      exact: { label: 'Résultat exact' },
      manches: { label: 'Manches' },
      ordre: { label: 'Ordre' },
      manchesBorne: { label: 'Limite de manches' },
      ecartage: { label: 'Écartage', hint: 'Un lancer dépense ses DR pour réduire d’autant un lancer adverse qui ne le dépasse pas' },
      auxPoints: { label: 'Partie aux points', hint: 'Formule au choix du joueur : un point par lancer au-dessus du meilleur adverse, sur ces manches' },
    }).optional(),
    /** NADJ 61 l.9 */
    combined: nommerChamps(z.strictObject({
      second: sujetDuJetSchema,
      echecsParEcheance: z.number().optional(),
      effacementsParEcheance: z.number().optional(),
      test: testFixeSchema.optional(),
      ops: executeesDe().optional(),
      opsSurReussite: executeesDe().optional(),
      markLoser: z.boolean().optional(),
      /** NADJ 61 l.7 */
      stopCondition: idDe('etat').optional(),
      tours: z.number().optional(),
    }).superRefine(({ test, ops, opsSurReussite }, ctx) => {
      if (test !== undefined) return;
      if (ops !== undefined) ctx.addIssue({ code: 'custom', path: ['ops'], message: 'Les opérations d’échec exigent un Test à échéance.' });
      if (opsSurReussite !== undefined) ctx.addIssue({ code: 'custom', path: ['opsSurReussite'], message: 'Les opérations de réussite exigent un Test à échéance.' });
    }), {
      second: { label: 'Second Test' },
      echecsParEcheance: { label: 'Fréquence d’échec' },
      effacementsParEcheance: { label: 'Fréquence d’effacement' },
      test: { label: 'Test à échéance' },
      ops: { label: 'Opérations en cas d’échec' },
      opsSurReussite: { label: 'Opérations en cas de réussite' },
      markLoser: { label: 'Marquer le perdant' },
      stopCondition: { label: 'Condition d’arrêt' },
      tours: { label: 'Tours' },
    }).optional(),
    /** SANCTION DU LANCEUR QUI MANQUE (famille 10 du socle) — Torchon NADJ 64 l.7 : le Test que le raté
     *  impose, ce que son échec coûte au camp (`points`) et applique au lanceur (`ops`), ce que sa réussite lui applique
     *  (`opsSurReussite`), et le prix
     *  du balayage final des trop sobres (`sobrietyPoints`). Consommée par
     *  `SequenceParams.throwerPenalty` (`src/noyau/sequenceCore.ts`). */
    throwerPenalty: nommerChamps(porteurDeTestFixe(z.strictObject({
      test: testFixeSchema,
      label: z.string().optional(),
      points: z.number().optional(),
      ops: executeesDe().optional(),
      opsSurReussite: executeesDe().optional(),
      sobrietyPoints: z.number().optional(),
    }), 'difficulty'), {
      test: { label: 'Test' },
      label: { label: 'Libellé' },
      points: { label: 'Points' },
      ops: { label: 'Opérations en cas d’échec' },
      opsSurReussite: { label: 'Opérations en cas de réussite' },
      sobrietyPoints: { label: 'Points de sobriété' },
    }).optional(),
    /** Unité de ce que le jeu compte, au pluriel (affichage : « quilles », « points »…). */
    scoreUnit: z.string().optional(),
    /** La même unité au singulier (« quille », « point »…), accordée au compte du dénouement. */
    scoreUnitSingular: z.string().optional(),
    /** CAMPS ASYMÉTRIQUES (famille 8 du socle) — Alvatafl NADJ 56 l.7-10 : chaque camp convertit son total en
     *  prises sur l'adversaire (`div`), et sa victoire au Critique se lit au dé des unités (`facteur`). */
    sides: z.array(nommerChamps(z.strictObject({
      id: z.string(),
      label: z.string(),
      pieces: z.number(),
      div: z.number(),
      facteur: z.number(),
    }), {
      id: { label: 'Identifiant' },
      label: { label: 'Libellé' },
      pieces: { label: 'Pièces' },
      div: { label: 'Diviseur' },
      facteur: { label: 'Multiplicateur' },
    })).optional(),
    /** NADJ 60 l.19 */
    specials: z.array(specialSchema).optional(),
    /** MISE / POT / ABANDON / ÉLIMINATION (Al-zahr NADJ 55 l.7) — famille (5) du socle de séquence,
     *  consommée par `SequenceParams.pot` (`src/noyau/sequenceCore.ts`). `potEffectId` est le nom d'un
     *  effet de pot DÉCLARÉ (table `effetsDePot`), jamais un id de jeu — la clé nomme donc
     *  ce qu'elle porte : une CLÉ DE REGISTRE, ni de la prose ni l'issue du tour. */
    pot: nommerChamps(z.strictObject({
      /** NADJ 55 l.7 */
      die: deDeTirageSchema,
      targetRange: plageSchema.optional(),
      manchesPerPlayer: z.number().optional(),
      /** Unité de borne de la famille : tours qu'une manche peut prendre (anti-boucle, pas une règle). */
      roundsPerManche: z.number().optional(),
      /** NADJ 55 l.9 */
      relanceParChance: z.literal(true).optional(),
      rows: z.array(nommerChamps(z.strictObject({
        ...plageSchema.shape,
        potEffectId: z.enum(EFFETS_DE_POT),
        /** Paramètre de l'effet : combien de mises il déplace (défaut 1). */
        mises: z.number().optional(),
        label: z.string(),
      }), {
        ...metaDesChamps(plageSchema, { exigees: true }),
        potEffectId: { label: 'Effet sur le pot' },
        mises: { label: 'Mises' },
        label: { label: 'Libellé' },
      })),
    }), {
      die: { label: 'Dé de tirage', hint: 'Expression du dé lancé à chaque tour (ex. « 2d10 »)' },
      targetRange: { label: 'Plage cible' },
      manchesPerPlayer: { label: 'Manches par joueur' },
      roundsPerManche: { label: 'Rounds par manche' },
      relanceParChance: { label: 'Relance par la Chance', hint: 'Un Point de Chance relance les dés du tour' },
      rows: { label: 'Rangées' },
    }).optional(),
  },
  {
    ...metaDesChamps(jetSchema, { exigees: true }),
    difficulty: { label: 'Difficulté du Test', hint: 'Difficulté des Tests du jeu ; absente : Intermédiaire (LDB 12 l.166)' },
    skill: {
      label: 'Compétence testée',
      hint: 'Compétence testée (+ spécialisation si le jeu en exige une), prise au catalogue ; absente, le jeu joue sa Caractéristique, et à défaut Pari (NADJ 54 l.11)',
    },
    characteristic: {
      label: 'Caractéristique testée',
      hint: 'Caractéristique du Test : celle qui porte la Compétence quand les deux sont déclarées (Alvatafl : Savoir sur Int), ou la Caractéristique jouée seule (Bras de fer : Force)',
    },
    fastSkill: {
      label: 'Test rapide (option)',
      hint: 'Test de remplacement joué en régime rapide (règle optionnelle), écart maison tagué',
    },
    mode: { label: 'Mode de résolution', hint: 'Test opposé ou étendu ; absent si le jeu se résout par mise' },
    drCible: { label: 'Objectif de DR', hint: 'DR cumulé à atteindre pour clore la partie (Test étendu)' },
    drCap: { label: 'Plafond de DR', hint: 'DR de manche plafonné à cette valeur sur une réussite, avant tout bonus' },
    tieBreak: {
      label: 'Départage d’égalité',
      hint: 'Règle appliquée à une égalité de DR : dé des unités le plus bas, égalité maintenue, ou nouvelle mise à chaque égalité',
    },
    drBonus: { label: 'Bonus au DR', hint: 'Bonus de Caractéristique, ou Mouvement, ajouté au DR de chaque manche' },
    avantage: { label: 'Avantage en jeu', hint: 'L’Avantage se gagne et se perd par manche, aux règles habituelles' },
    esprit: { label: 'Jeu d’esprit', hint: 'Ni de pur hasard, ni d’adresse du corps' },
    cartes: { label: 'Jeu de cartes' },
    roundOps: { label: 'Effets par manche', hint: 'Effets mécaniques appliqués au vainqueur de la manche, et par usure' },
    team: { label: 'Effectif d’équipe', hint: 'Effectif requis par camp, complété de figurants si incomplet' },
    roundShape: { label: 'Forme du tour', hint: 'Structure d’un tour : équipe, lanceur unique, mise ou volée' },
    options: {
      label: 'Options de Test',
      hint: 'Compétences/Caractéristiques proposées au choix du joueur pour la manche',
    },
    campScore: { label: 'Calcul du score', hint: 'Formule qui agrège les résultats d’un camp en un score' },
    scoreThreshold: {
      label: 'Seuil de score',
      hint: 'Score de camp qui marque un acquis dans la manche (un but au Middenball) ; la partie se juge au compte des acquis',
    },
    phases: { label: 'Mi-temps', hint: 'Découpage de la partie en mi-temps de plusieurs tours' },
    dancers: { label: 'Effectif du cercle', hint: 'Participants au cercle, dont un tiré au sort est visé' },
    table: { label: 'Table de score', hint: 'Barème de points par plage de DR obtenu ; au Test étendu, ce qu’une réussite ajoute au cumul' },
    volley: { label: 'Volée de lancers', hint: 'Série de lancers notée par manche (Bête, Fléchettes, Boules…)' },
    combined: { label: 'Test combiné', hint: 'Un seul jet lu deux fois : conséquence principale et secondaire' },
    throwerPenalty: { label: 'Sanction du lanceur', hint: 'Test et coût imposés au lanceur qui manque son lancer' },
    scoreUnit: { label: 'Unité de score', hint: 'Nom au pluriel de ce que le jeu compte (quilles, points…)' },
    scoreUnitSingular: { label: 'Unité de score (singulier)', hint: 'La même unité au singulier (quille, point…)' },
    sides: { label: 'Camps asymétriques', hint: 'Conversion du score de chaque camp en prises sur l’adversaire' },
    specials: {
      label: 'Spéciaux',
      hint: 'Effets d’un Talent sur les Tests ou les dés du jeu, pour le seul joueur qui le possède',
    },
    pot: { label: 'Mise et pot', hint: 'Mise, pot, et abandon/élimination d’une partie à mise' },
  },
  {
    codex: { keys: ['tavernGames'] },
    edit: { dataset: 'tavernGames' },
  },
  {
    exiges: ['desc', 'source'],
    affinerEntree: (entree) =>
      entree.superRefine((v, ctx) => {
        const jeu = v as unknown as JeuASpeciaux & { id: string; roundShape?: string; table?: SequenceTableRow[] };
        for (const { effet } of jeu.specials ?? []) {
          const { tenu, refus } = EXIGENCES_DU_SPECIAL[effet];
          if (!tenu(jeu)) ctx.addIssue({ code: 'custom', path: ['specials'], message: refus });
        }
        if (jeu.roundShape === 'thrower' || jeu.table) {
          const table = jeu.table ?? [];
          // NADJ 64 l.7 ; LDB 12 l.160.
          const ecarts = ecartsDeCouverture(table, 0, 'ouverte', (ligne) => `la rangée ${table.indexOf(ligne) + 1}`);
          if (ecarts.length) {
            ctx.addIssue({ code: 'custom', path: ['table'], message: `« ${jeu.id} » : ${ecarts.join(' ; ')}.` });
          }
        }
      }),
  },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
