/**
 * La nuit (#4411) : un seul écran pour l'auberge et la halte du soir. À l'auberge, l'aubergiste et ses offres, les postes
 * de la soirée, la table de jeu de la maison ; à la halte, le campement. Un seul panneau dit qui dort où : les lits d'une
 * chambre ou les places sous une tente, ceux qui restent dehors à part (`../../lieux-et-nuit.md`, section `nuit`).
 * L'auberge, un état par qualité de l'établissement : prix LDB 66 l.5, l.12-16, l.28 ; voleurs LDB 66 l.26 ; quartiers
 * EDO 10 l.179, l.293, l.515-517.
 */
import type { Element, Entite, Puce } from '../../../../../../src/hote/elements.ts';
import { groupeAuBandeau, type Id } from './compagnie.ts';
import { bouton, choix, entite, ligne, portrait, puce } from './elements.ts';
import type { Ecran, Nuit } from './maquette.ts';

const HEROS: Id[] = ['bjorn', 'mira', 'aldric', 'greta'];
const AVOIR: Record<Id, string> = { bjorn: '14/–', mira: '9/– 4 sc', aldric: '2 CO 6/–', greta: '1 CO 3/–' };
const NOM: Record<Id, string> = { bjorn: 'Bjorn', mira: 'Mira', aldric: 'Aldric', greta: 'Greta' };
const choisir = (axe: string, valeur: string, id: Id) => ({ type: 'fenetreChoisir', args: ['repos', axe, valeur, id] });

/** Une offre de la maison : son prix, `prise` si le groupe la tient. */
const offre = (id: string, dessin: string, libelle: string, prix: string, prise = false): Puce => ({ ...puce(`repos/offre/${id}`, libelle, prix), dessin, ...(prise ? { prise } : {}) });
/** Les avis de la maison : les voleurs de la chambre commune, la Courante galopante de la piètre qualité. */
const voleurs = ligne('repos/avis/voleurs', 'Chambre commune : méfiez-vous des voleurs', 'alerte');
const courante = ligne('repos/avis/courante', 'Repas, boisson : 10 % de Courante galopante', 'alerte');
/** L'hôte de la maison : son nom, ce qu'il est, ce qu'il dit. */
const hote = (qualite: string, nom: string, sous: string, dit: string): Element[] => [ligne(`repos/qualite/${qualite}`, nom, 'neutre', sous), ligne('scene/moment', dit)];

/** Une occupation de la soirée : ce qu'elle demande, qui s'y tient. */
const occupation = (id: string, icone: string, nom: string, sous: string, tenants: string[] = []): Entite => ({ ...entite(`soiree/${id}`, nom, [ligne('sous', sous), ...tenants.map(portrait)]), icone });
/** La soirée ; `boire` : ce qu'on boit et son prix ; `soigner` : le barbier de la maison. */
const soiree = (boire: string, soigner: boolean): Entite[] => [
  occupation('boire', 'repos/chope', 'Boire', boire, ['bjorn']),
  occupation('rumeurs', 'journal/dialogue', 'Écouter les rumeurs', 'Ragot', ['mira']),
  occupation('jouer', 'navigation/des', 'Jouer', 'Pari · une mise'),
  occupation('dormir', 'navigation/repos', 'Dormir', 'Une bonne nuit', soigner ? ['aldric'] : ['aldric', 'greta']),
  ...(soigner ? [occupation('soigner', 'journal/soin', 'Se faire soigner', 'Guérison · la visite · 5/–', ['greta'])] : []),
];
/** Ce que fait un héros, dit à sa case du bandeau. */
const dit = (id: Id, icone: string, texte: string): Puce => ({ ...puce(`maison/dit/${id}`, texte, null), icone });
/** Le groupe à la soirée : Greta au barbier quand la maison en a un, sinon couchée. */
const faits = (boit: string, soigner: boolean): Puce[] => [
  dit('bjorn', 'repos/chope', boit), dit('mira', 'journal/dialogue', 'tend l’oreille près de l’âtre'), dit('aldric', 'navigation/repos', 'monte se coucher tôt'),
  soigner ? dit('greta', 'journal/soin', 'montre sa cuisse au barbier') : dit('greta', 'navigation/repos', 'garde sa bourse sous sa tête'),
];
/** Ce que chacun paie de la note, et leur total. */
const parts = (part: string, total: string): Puce[] => [...HEROS.map((id) => puce(`part/${id}`, NOM[id], part, AVOIR[id])), puce('part/total', 'Total', total)];

/** Le groupe et les couchages qu'il règle : par rangée, ses places (`null` : sans compte), ceux qui la tiennent. */
const dormeurs = (rangs: { id: string; nom: string; places: number | null; tenants: Id[]; ferme?: string }[], reste: (id: Id) => Element[] = () => []): Entite[] => groupeAuBandeau().map((h, k) => {
  const id = HEROS[k];
  return { ...h, elements: [...h.elements, choix('couchage', 'Logement', rangs.map((r) => ({
    ...bouton(r.id, r.nom, choisir('couchage', r.id, id), r.tenants.includes(id), r.tenants.includes(id) ? null : r.ferme ?? null),
    ...(r.places === null ? {} : { jauge: { type: 'jauge' as const, id: 'lits', ton: 'neutre' as const, libelle: r.nom, courant: r.tenants.length, max: r.places, texte: `${r.tenants.length} sur ${r.places}` } }),
  }))), ...reste(id)] };
});
/** Ce que mange un héros à la halte : une ration, sauf Greta. */
const pitance = (id: Id) => [choix('pitance', 'Nourriture', [
  bouton('ration', 'Ration', choisir('pitance', 'ration', id), id !== 'greta'), bouton('rien', 'Rien', choisir('pitance', 'rien', id), id === 'greta')])];

const passer = bouton('fenetreValider@repos', 'Passer la nuit', { type: 'fenetreValider', args: ['repos'] });
const quitter = (libelle: string, icone = 'interface/sortir') => ({ ...bouton('fenetreFermer@repos', libelle, { type: 'fenetreFermer', args: ['repos'] }), icone });

/** Une nuit à l'auberge : les quatre dans la chambre `chambre`. */
const auberge = (qualite: 'pietre' | 'normale' | 'grande', titre: string, sous: string, corps: Element[], chambre: string, retour: string): Nuit => ({
  nom: `nuit-a-l-auberge-${qualite}`, gabarit: 'lieu-et-voyage', decor: 'auberge', qualite, kit: 'nuit',
  zones: {
    'fenetre.titre': [ligne('titre', titre)], 'fenetre.etape': [], 'fenetre.reglages': [], 'groupe.gestes': [],
    'fenetre.corps': [ligne('scene/date', sous), ...corps],
    'groupe.heros': dormeurs([{ id: 'chambre', nom: chambre, places: 4, tenants: HEROS }]),
    'fenetre.gestes': [quitter(retour), passer],
  },
});

const siege = (id: string, nom: string, role: string): Entite => entite(`siege/${id}`, nom, [portrait(id), ligne('role', role)]);
const jeu = (id: string, icone: string, nom: string, elements: Element[] = []): Entite => ({ ...entite(`taverne/jeu/${id}`, nom, elements), icone });

export default {
  etats: [
    auberge('pietre', 'Une taverne d’Altstadt', 'Piètre qualité · Altstadt · le soir', [
      ...hote('pietre', 'Le tenancier', 'Le patron', 'Une paillasse et la soupe. Gardez la main sur votre bourse.'),
      offre('commune', 'repos/lit', 'Chambre commune · par tête', '5 sc', true), offre('repas', 'repos/ragout', 'Repas · par tête', '6 sc', true),
      voleurs, courante, ...soiree('Bière, la pinte · 3 sc', false), ...parts('11 sc', '3/– 8 sc'), ...faits('vide sa pinte au comptoir', false),
    ], 'Chambre commune', 'Quitter la taverne'),
    auberge('normale', 'La Fin du Voyage', 'Auberge · Teuerberg, Bögenhafen · le soir', [
      ...hote('normale', 'Odelina Landau', 'L’aubergiste', 'Un lit chaud, un bon repas et pas de questions.'),
      offre('commune', 'repos/lit', 'Chambre commune · par tête', '10 sc'), offre('chambre', 'interface/cle', 'Chambre privée · 2 lits', '10/–'),
      offre('grande', 'interface/cle', 'Grande chambre · 4 lits', '1 CO', true), offre('repas', 'repos/ragout', 'Repas · par tête', '1/–', true),
      offre('ecurie', 'voyage/fer-a-cheval', 'Écurie · par cheval', '10 sc'),
      voleurs, ...soiree('Bière, la pinte · 3 sc', true), ...parts('6/–', '1 CO 4/–'), ...faits('vide sa pinte au comptoir', true),
    ], 'Grande chambre', 'Quitter l’auberge'),
    auberge('grande', 'Une auberge de la Dreieckeplatz', 'Grande qualité · Dreieckeplatz · le soir', [
      ...hote('grande', 'Le maître d’hôtel', 'Le patron', 'Vos chambres sont prêtes, et le souper vous attend.'),
      offre('chambre', 'interface/cle', 'Chambre privée · 2 lits', '1 CO'), offre('grande', 'interface/cle', 'Grande chambre · 4 lits', '2 CO', true),
      offre('repas', 'repos/ragout', 'Repas · par tête', '2/–', true),
      ...soiree('Vin, bouteille · 10 sc', false), ...parts('12/–', '2 CO 8/–'), ...faits('débouche une bouteille de vin', false),
    ], 'Grande chambre', 'Quitter l’auberge'),
    {
      nom: 'jeux-de-taverne', gabarit: 'lieu-et-voyage', decor: 'taverne', kit: 'nuit',
      zones: {
        'fenetre.titre': [ligne('titre', 'La Fin du Voyage')], 'fenetre.etape': [], 'fenetre.reglages': [], 'groupe.gestes': [],
        'fenetre.corps': [
          ligne('scene/date', 'Auberge · Teuerberg, Bögenhafen · le soir'),
          choix('maison/services', 'Services de la maison', ([['nuit', 'La nuit et le repas', 'repos/lit'], ['salle', 'La salle commune', 'journal/dialogue'], ['jeux', 'Les jeux', 'navigation/des'], ['barbier', 'Le barbier', 'journal/soin'], ['ecurie', 'L’écurie', 'voyage/en-selle']] as const)
            .map(([id, nom, icone]) => ({ ...bouton(id, nom, { type: 'frequenterLeService', args: ['auberge', id] }, id === 'jeux'), icone }))),
          ligne('maison/pied', 'Odelina Landau, l’aubergiste'),
          occupation('brasseur', 'navigation/des', 'Le brasseur', 'Tient les dés', ['brasseur']), occupation('batelier', 'navigation/des', 'Un batelier du Reik', 'A misé', ['batelier']),
          occupation('cocher', 'navigation/des', 'Un cocher', 'A misé', ['cocher']), occupation('flechettes', 'action/viser', 'Les fléchettes', 'Projectiles (Lancer)'),
          occupation('bras-de-fer', 'melee/poing', 'Le bras de fer', 'Force'),
          { ...occupation('al-zahr', 'navigation/des', 'L’Al-zahr', 'La place de Bjorn'), elements: [ligne('sous', 'La place de Bjorn'), bouton('asseoir', 'L’Al-zahr', { type: 'jouerALaTaverne', args: [] }, true)] },
          jeu('al-zahr', 'navigation/des', 'L’Al-zahr', [
            ligne('sous', 'Jeu de dés · chacun met au pot'), ligne('regle', 'Deux dés pour toucher le nombre cible. Le premier qui l’atteint emporte le pot.'),
            siege('bjorn', 'Bjorn', 'Votre héros'), siege('brasseur', 'Le brasseur', 'La maison'), siege('batelier', 'Un batelier', 'Habitué'), siege('cocher', 'Un cocher', 'De passage'),
            puce('pot', 'Le pot, à 4', '2/–'), puce('bourse', 'Bourse de Bjorn', '14/–'),
            { type: 'formulaire', verbe: 'jouerALaTaverne', id: 'taverne/al-zahr/bjorn', libelle: 'S’asseoir et lancer les dés', refus: null, focus: false, champs: [
              { type: 'fixe', id: 'heroId', nom: 'heroId', optionnel: false, valeur: 'bjorn' },
              { type: 'saisieObjet', id: 'partie', nom: 'partie', optionnel: false, ton: 'neutre', libelle: '', champs: [
                { type: 'fixe', id: 'gameId', nom: 'gameId', optionnel: false, valeur: 'al-zahr' },
                { type: 'saisieNombre', id: 'stakeBrass', nom: 'stakeBrass', optionnel: false, ton: 'neutre', libelle: 'Mise en sous', valeur: 6, min: 1, max: 168, pas: 1 },
              ] },
            ] },
          ]),
          jeu('flechettes', 'action/viser', 'Les fléchettes'), jeu('bras-de-fer', 'melee/poing', 'Le bras de fer'),
          dit('bjorn', 'navigation/des', 'prend la place libre à la table de dés'),
        ],
        'groupe.heros': groupeAuBandeau(), 'fenetre.gestes': [quitter('Quitter la table')],
      },
    },
    {
      nom: 'bivouac', gabarit: 'lieu-et-voyage', decor: 'bivouac', kit: 'nuit',
      zones: {
        'fenetre.titre': [ligne('titre', 'La halte du soir')], 'fenetre.etape': [], 'groupe.gestes': [],
        'fenetre.corps': [
          { type: 'paysage', id: 'scene/paysage', paysage: ['halte-feu'] }, ligne('scene/date', '14 Pflugzeit · troisième nuit'), { ...puce('scene/ciel', 'ciel clair, gel', null), icone: 'meteo/neige' },
          ligne('scene/moment', 'La clairière est sèche et le bois mort ne manque pas.', 'neutre', 'Dans le Reikwald, à l’écart du chemin'),
          entite('repos/equipement/sac', 'Sac de couchage', [portrait('bjorn'), ligne('effet', '+20 au froid')]),
          ligne('repos/temps', 'Gel cette nuit : il faudra tenir contre le froid.', 'alerte'),
          { ...puce('repos/jouera/froid', 'Le froid', 'Résistance'), icone: 'meteo/neige' }, { ...puce('repos/jouera/repos', 'Le repos', 'une nuit'), icone: 'navigation/repos' },
        ],
        'fenetre.reglages': [choix('abri', 'Abri', [
          bouton('tente', 'Petite tente', { type: 'fenetreChoisir', args: ['repos', 'abri', 'tente'] }, true), bouton('belle-etoile', 'Belle étoile', { type: 'fenetreChoisir', args: ['repos', 'abri', 'belle-etoile'] }),
          { ...bouton('fortune', 'Abri de fortune', { type: 'fenetreChoisir', args: ['repos', 'abri', 'fortune'] }), exige: 'Test de Survie en extérieur' }])],
        'groupe.heros': dormeurs([{ id: 'tente', nom: 'Petite tente', places: 2, tenants: ['mira', 'aldric'], ferme: 'Tente pleine' }, { id: 'dehors', nom: 'Dehors', places: null, tenants: ['bjorn', 'greta'] }], pitance),
        'fenetre.gestes': [quitter('Reprendre la route', 'scenario/voyage'), passer],
      },
    },
  ],
} satisfies Ecran;
