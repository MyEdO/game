/** LES PEUPLES DE SKEGGI SOUS LE CŒUR 5E (MyEdO/game#7827) : ceux que ses débuts et ses héros prêts demandent et que le
 *  livre de base 5e laisse à leurs suppléments, compatibles avec lui (CRB 116 l.9). */

const humain = {
  type: 'especesCrb', movement: 4, fate: 4, fortune: 3,
  baseChar: {
    'capacite-de-combat': 20, 'capacite-de-tir': 20, force: 20, endurance: 20, initiative: 20, agilite: 20, dexterite: 20,
    intelligence: 20, 'force-mentale': 20, sociabilite: 20,
  },
  maison: 'Peuple d’un supplément 4e joué sous le livre de base 5e : Caractéristiques, Mouvement, Destin, Fortune et langue maternelle courante à la forme des Reiklanders, Compétences et Talents de son supplément.',
} as const;

const nain = {
  type: 'especesCrb', movement: 3, fate: 2, fortune: 2,
  baseChar: {
    'capacite-de-combat': 30, 'capacite-de-tir': 20, force: 20, endurance: 30, initiative: 10, agilite: 10, dexterite: 30,
    intelligence: 20, 'force-mentale': 40, sociabilite: 10,
  },
  maison: 'Peuple d’un supplément 4e joué sous le livre de base 5e : Caractéristiques, Mouvement, Destin et Fortune des Nains, Compétences, Talents et langues de son supplément.',
} as const;

const auHasard = (pick: number) => ({ pick, table: { id: 'talents-aleatoires-crb' } }) as const;
const lUnDe = <const A extends object, const B extends object>(a: A, b: B) => ({ pick: 1, of: [a, b] as (A | B)[] });
const DESTINEE = { id: 'destinee-5e' } as const;
const REIKSPIEL = { id: 'langue', spec: 'reikspiel' } as const;
const NORSE = { id: 'langue', spec: 'norse' } as const;

export const PEUPLES_DE_SKEGGI = [
  {
    ...humain, id: 'humains-bjornling-norse', label: 'Humains (Bjornling Norse)', source: { book: 'mer-des-griffes', page: 56, note: 'Chapitre 07, ligne 224' }, // MDG 07 l.224
    langues: [NORSE],
    skills: [
      { id: 'corps-a-corps', spec: 'base' }, REIKSPIEL, { id: 'langue', spec: 'wastelander' }, { id: 'marchandage' }, { id: 'metier', choix: true },
      { id: 'natation' }, { id: 'ragot' }, { id: 'ramer' }, { id: 'resistance-a-l-alcool' }, { id: 'savoir', spec: 'norsca' }, { id: 'voile', choix: true }, { id: 'evaluation' },
    ],
    talents: [lUnDe({ id: 'guerrier-ne' }, { id: 'pied-marin' }), lUnDe({ id: 'pecheur' }, { id: 'seigneur-de-guerre' }), { id: 'resistance', spec: 'chaos' }, auHasard(2)],
  },
  {
    ...humain, id: 'humains-sarl-norse', label: 'Humains (Sarl Norse)', source: { book: 'mer-des-griffes', page: 56, note: 'Chapitre 07, ligne 224' }, // MDG 07 l.224
    langues: [NORSE],
    skills: [
      { id: 'chevaucher', spec: 'cheval' }, { id: 'corps-a-corps', spec: 'base' }, { id: 'langue', spec: 'gospodarin' }, REIKSPIEL, { id: 'metier', choix: true },
      { id: 'natation' }, { id: 'ragot' }, { id: 'ramer' }, { id: 'resistance-a-l-alcool' }, { id: 'savoir', spec: 'norsca' }, { id: 'soin-aux-animaux' }, { id: 'voile', choix: true },
    ],
    talents: [lUnDe({ id: 'cavalier-emerite' }, { id: 'pied-marin' }), lUnDe({ id: 'claquer-le-fouet' }, { id: 'loup-de-mer' }), { id: 'resistance', spec: 'corruption' }, auHasard(2)],
  },
  {
    ...humain, id: 'humains-skaeling-norse', label: 'Humains (Skaeling Norse)', source: { book: 'mer-des-griffes', page: 56, note: 'Chapitre 07, ligne 224' }, // MDG 07 l.224
    langues: [NORSE],
    skills: [
      { id: 'calme' }, { id: 'corps-a-corps', spec: 'base' }, { id: 'corps-a-corps', spec: 'deux-mains' }, { id: 'divertissement', spec: 'narration' }, { id: 'savoir', spec: 'khorne' },
      REIKSPIEL, { id: 'langue', spec: 'wastelander' }, { id: 'natation' }, { id: 'ramer' }, { id: 'resistance' }, { id: 'resistance-a-l-alcool' }, { id: 'voile', choix: true },
    ],
    talents: [lUnDe({ id: 'charge-berserk' }, { id: 'fuite' }), lUnDe({ id: 'determine' }, { id: 'insignifiant' }), { id: 'resistance', spec: 'chaos' }, auHasard(2)],
  },
  {
    ...humain, id: 'humains-tileens', label: 'Humains (Tiléens)', source: { book: 'aux-armes', page: 55, note: 'Chapitre 05, lignes 122 à 124' }, // AA 05 l.122-124
    langues: [{ id: 'langue', spec: 'tileen' }],
    skills: [
      { id: 'calme' }, { id: 'charme' }, { id: 'corps-a-corps', spec: 'base' }, { id: 'evaluation' }, { id: 'langue', spec: 'arabien' }, { id: 'langue', spec: 'estalien' },
      REIKSPIEL, { id: 'marchandage' }, { id: 'projectiles', spec: 'arbalete' }, { id: 'ragot' }, { id: 'voile', choix: true },
    ],
    talents: [lUnDe({ id: 'ergoteur' }, { id: 'pecheur' }), lUnDe({ id: 'affable' }, { id: 'imperturbable' }), auHasard(3)],
  },
  {
    ...humain, id: 'humains-nordland', label: 'Humains (Nordland)', source: { book: 'middenheim', page: 153 },
    langues: [REIKSPIEL],
    skills: [
      { id: 'corps-a-corps', spec: 'base' }, { id: 'evaluation' }, NORSE, { id: 'langue', spec: 'wastelander' }, { id: 'marchandage' }, { id: 'metier', choix: true },
      { id: 'natation' }, { id: 'projectiles', spec: 'arc' }, { id: 'ragot' }, { id: 'resistance-a-l-alcool' }, { id: 'savoir', spec: 'nordland' }, { id: 'voile', choix: true },
    ],
    talents: [lUnDe({ id: 'pecheur' }, { id: 'nomade' }), lUnDe({ id: 'coeur-vaillant' }, { id: 'tres-resistant' }), lUnDe(DESTINEE, auHasard(1)), auHasard(2)],
  },
  {
    ...humain, id: 'humains-middenheim', label: 'Humains (Middenheim)', source: { book: 'middenheim', page: 151 },
    langues: [REIKSPIEL],
    skills: [
      { id: 'calme' }, { id: 'charme' }, { id: 'commandement' }, { id: 'corps-a-corps', spec: 'base' }, { id: 'divertissement', choix: true }, { id: 'evaluation' },
      { id: 'marchandage' }, { id: 'metier', choix: true }, { id: 'projectiles', spec: 'arc' }, { id: 'ragot' }, { id: 'savoir', spec: 'middenheim' }, { id: 'subornation' },
    ],
    talents: [DESTINEE, lUnDe({ id: 'savoir-vivre', choix: true }, { id: 'infatigable' }), auHasard(3)],
  },
  {
    ...humain, id: 'humains-altdorf-docks', label: 'Humains (Altdorf — Docks)', source: { book: 'archives-de-l-empire-3', page: 84, note: 'Chapitre 76, ligne 17' }, // ADE3 76 l.17
    langues: [REIKSPIEL],
    skills: [
      { id: 'resistance-a-l-alcool' }, { id: 'evaluation' }, { id: 'ragot' }, { id: 'marchandage' }, { id: 'intimidation' }, { id: 'intuition' }, { id: 'langue', spec: 'voleur' },
      { id: 'savoir', spec: 'reikland' }, { id: 'corps-a-corps', spec: 'bagarre' }, { id: 'ramer' }, { id: 'voile', spec: 'chaland' }, { id: 'escamotage' },
    ],
    talents: [
      lUnDe({ id: 'criminel' }, { id: 'savoir-vivre', spec: 'marchands' }), lUnDe({ id: 'negociateur' }, { id: 'menacant' }), DESTINEE,
      lUnDe({ id: 'perspicace' }, { id: 'affable' }), auHasard(1),
    ],
  },
  {
    ...humain, id: 'humains-altdorf-rive-sud', label: 'Humains (Altdorf — Rive Sud)', source: { book: 'archives-de-l-empire-3', page: 83, note: 'Chapitre 74, ligne 7' }, // ADE3 74 l.7
    langues: [REIKSPIEL],
    skills: [
      { id: 'soin-aux-animaux' }, { id: 'charme' }, { id: 'calme' }, { id: 'ragot' }, { id: 'langue', choix: true }, { id: 'commandement' }, { id: 'savoir', choix: true },
      { id: 'corps-a-corps', spec: 'base' }, { id: 'corps-a-corps', spec: 'escrime' }, { id: 'projectiles', spec: 'poudre-noire' }, { id: 'projectiles', spec: 'arc' }, { id: 'chevaucher', spec: 'cheval' },
    ],
    talents: [
      DESTINEE, { id: 'savoir-vivre', choix: true }, lUnDe({ id: 'noblesse' }, { id: 'ame-pure' }), lUnDe({ id: 'lire-ecrire' }, { id: 'cooperatif' }), lUnDe({ id: 'perspicace' }, { id: 'affable' }),
    ],
  },
  {
    ...nain, id: 'nains-norse', label: 'Nains (Norse)', source: { book: 'mer-des-griffes', page: 41, note: 'Chapitre 06, ligne 50' }, // MDG 06 l.50
    langues: [{ id: 'langue', spec: 'khazalid' }, NORSE],
    skills: [
      { id: 'calme' }, { id: 'corps-a-corps', spec: 'base' }, { id: 'divertissement', spec: 'narration' }, { id: 'escalade' }, { id: 'metier', choix: true }, { id: 'resistance' },
      { id: 'resistance-a-l-alcool' }, { id: 'savoir', spec: 'nains' }, { id: 'voile', choix: true }, { id: 'evaluation' },
    ],
    talents: [
      { id: 'costaud' }, lUnDe({ id: 'impitoyable' }, { id: 'lire-ecrire' }), lUnDe({ id: 'noctambule' }, { id: 'obstine' }), { id: 'resistance-a-la-magie' }, { id: 'vision-nocturne' },
    ],
  },
];
