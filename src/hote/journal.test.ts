import { EMPTY_FLOW } from '../engine/flowCore';
import { libelleDuCiel } from '../engine/ciel';
import { rangeesDeVoyage } from '../engine/travelTables.testkit';
import { critiqueLu, critiquesDe } from '../engine/shipCritical.testkit';
import { findFallTable, rangeesDeCritiqueDeCoque } from '../data/schemas/catalogue/shipCriticals';
import { describe, it, expect } from 'vitest';
import { applyOps } from '../engine/ops';
import { entreeSansObjet, type RaisonSansObjet } from '../engine/ops/sansObjet';
import {
  campDuJet,
  entreeDeCompte,
  entreeDePiste,
  entreeDeConsequencePerdue,
  entreeDeDonnee,
  entreeDeJalon,
  entreeDeNarration,
  entreeDEtapeDuSort,
  type CompteDeFlux,
  type Piste,
} from '../engine/journal';
import {
  entreeDeFait, entreeEnPresence,
  faitDeChargement,
  faitDAmelioration,
  faitDEquipage,
  faitDeGages,
  faitDeJauge,
  faitDePossession,
  faitDePrivation,
  type Applique,
  type FaitApplique,
  type IssueDePrivation,
} from '../engine/faits';
import { modeleDe } from '../engine/modeleDeProgression';
import { argentEnMots, formatMoney, fromBrass } from '../engine/money';
import { varierLaReserve, varierLIndice } from '../engine/talentEffects';
import { faitsDe } from '../engine/faits';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { rollMiscast, type TirageDeFiasco } from '../engine/miscast';
import { tirerAuDe } from '../engine/miscast.testkit';
import { critEntryCodexCategory, critTableRows, resolveCritique, type CritiqueDuCombattant } from '../engine/critical';
import { critiqueDoc } from '../data/schemas/catalogue/criticals';
import { appliquerCritiqueDeNavire, type CritiqueDeCoque, type CritiqueDuNavire } from '../engine/shipCritical';
import { critiquesDeNavireDe } from '../engine/journal.testkit';
import { garanti } from '../lib/garanti';
import { brancherLeCatalogue, catalogueBranche } from '../engine/policy';
import { inanimateCombatant } from '../engine/inanimate';
import { libelleDeDifficulte, locationLabel } from '../engine/types';
import { CATEGORIE_DES_CRITIQUES_DE_STRUCTURE, lireCritiqueDeStructure, type CritiqueDeStructure } from '../engine/structureCritical';
import { tableDesCritiquesDeStructure } from '../data/schemas/catalogue/structureCriticals';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { nomDe } from '../engine/nom';
import { libelleDeValeur } from '../data/schemas/grammaire/meta';
import { effetDurableSchema } from '../data/schemas/grammaire/valeurs/enums';
import { careers, mutations, regles, refLabel, species, talents } from '../data';
import { fixtureText } from '../i18n/fixtureText';
import { t } from '../i18n';
import { humanizeRefus, jourImperial, libelleDeLEntite, riverForceLabel, testSkillLabel, toDate } from '../noyau/index';
import { coeurDeLaPartie } from '../data/schemas/catalogue/catalogue';
import type {
  CampDuJet,
  ChiffresDuCoup,
  ContexteDuJet,
  EntreeDuCoup,
  EntreeDuJournal,
  EtapeDuSort,
  IssueDeLaFocalisation,
  IssueDeLIncantation,
  JalonDeFlux,
  SourceDuFait,
  SujetDuCamp,
} from '../engine/journal';
import type { CampsDuCoup, IncidentDuCoup, ToucheDuCoup } from '../engine/combat';
import { DIFFICULTE_PAR_DEFAUT, type CauseDuDeces, type CharKey, type Difficulty } from '../engine/types';
import type { RaisonDeLEntree, RaisonDuRetrait } from '../engine/raisonsDePresence';
import { constaterDeces, entiteDeLaCause } from '../engine/fortune';
import { sortirDeLaRencontre } from '../engine/conditions';
import type { VainqueurOppose } from '../engine/tests';
import { deEnBref } from './desAuJournal';
import { RESERVES, redigerLEntree, texteDeLaPiste, texteDuCompte, texteDuJalon, tonDeLEntree } from './journal';
import type { TavernGameResult } from '../engine/tavernGame';
import type { CodexTarget } from '../engine/ruleRefs';
import { opsAuxDes } from '../engine/opsAuxDes.testkit';
import { desDuTest } from '../engine/dice.testkit';

const heros = () => combattantDeTest({ id: 'h', label: 'Cobaye', camp: 'groupe', items: [] });

describe('le journal rédige la possession et la donnée désignée', () => {
  it('l’objet reçu par `giveTrapping` se dit par son libellé au catalogue, son nombre et sa source', () => {
    const [entree] = applyOps(heros(), [{ op: 'giveTrapping', objet: { id: 'ration' }, count: 3 }], { auteurId: null, idNeuf: idsDeTest, label: 'Générosité' });
    expect(redigerLEntree(entree!)).toBe(`Cobaye obtient 3× ${refLabel('trappings', { id: 'ration' })} (Générosité).`);
  });

  it('un fait d’État dit la source qui le pose, et rien sans elle', () => {
    const c = heros();
    const sonne = { genre: 'etat', cible: c.id, camp: 'groupe', id: 'sonne', valeur: 1 } as const;
    const etat = refLabel('etats', { id: 'sonne' });
    expect(redigerLEntree(entreeDeFait(c, sonne, { libelle: fixtureText('Nausée') }))).toBe(`Cobaye reçoit 1 État ${etat} (Nausée).`);
    expect(redigerLEntree(entreeDeFait(c, sonne))).toBe(`Cobaye reçoit 1 État ${etat}.`);
  });

  it('un fait de Blessures dit la source qui les inflige, et rien sans elle', () => {
    const c = heros();
    const blessures = { genre: 'blessures', cible: c.id, camp: 'groupe', valeur: -2 } as const;
    expect(redigerLEntree(entreeDeFait(c, blessures, { libelle: fixtureText('Explosion') }))).toBe('Cobaye subit 2 Blessures (Explosion).');
    expect(redigerLEntree(entreeDeFait(c, blessures))).toBe('Cobaye subit 2 Blessures.');
  });

  it('le profil personnalisé reçu se dit par son nom', () => {
    const [entree] = applyOps(heros(), [{ op: 'giveTrapping', custom: 'Babiole' }], { auteurId: null, idNeuf: idsDeTest, label: 'Songe' });
    expect(redigerLEntree(entree!)).toBe('Cobaye obtient Babiole (Songe).');
  });

  it('le bien sorti se dit « perd », son nombre d’unités et sa source, au ton de l’échec chez un allié', () => {
    const c = heros();
    applyOps(c, [{ op: 'giveTrapping', objet: { id: 'ration' }, count: 3 }], { auteurId: null, idNeuf: idsDeTest });
    const [entree] = opsAuxDes(c, [{ op: 'objetPerdu', tirage: 'auHasard' }], { auteurId: null, idNeuf: idsDeTest, label: 'Impayés' }, desDuTest);
    expect(redigerLEntree(entree!)).toBe(`Cobaye perd ${refLabel('trappings', { id: 'ration' })} (Impayés).`);
    expect(tonDeLEntree(entree!)).toBe('echec');
  });

  it('une entrée `donnee` se dit par le libellé de l’entrée qu’elle désigne, au ton neutre', () => {
    for (const r of regles) {
      const entree = entreeDeDonnee({ category: 'regles', id: r.id });
      expect(redigerLEntree(entree), r.id).toBe(r.label);
      expect(tonDeLEntree(entree), r.id).toBe('neutre');
    }
  });

  it('une espèce tirée se dit par son jet et le libellé de l’espèce qu’elle désigne (LDB 04 l.91)', () => {
    for (const s of species) {
      const entree = entreeDeDonnee({ category: 'especes', id: s.id }, { nature: 'especeTiree', jet: 92 });
      expect(redigerLEntree(entree), s.id).toBe(t('crea.journal.especeTiree', { jet: 92, espece: refLabel('especes', { id: s.id }) }));
    }
  });

  it('une carrière tirée se dit par son jet et le libellé de la carrière qu’elle désigne (LDB 05 l.208-212)', () => {
    for (const c of careers) {
      const entree = entreeDeDonnee({ category: 'careers', id: c.id }, { nature: 'carriereTiree', jet: 47 });
      expect(redigerLEntree(entree), c.id).toBe(t('crea.journal.carriereTiree', { jet: 47, carriere: refLabel('careers', { id: c.id }) }));
    }
  });

  it('un signe, un ascendant, une demeure céleste et une mutation tirés se disent par leur jet (ADE II 18 l.9-36, ADE II 20 l.90, l.108 ; LDB 85 l.245)', () => {
    const signe = { category: 'stars', id: 'le-danseur' } as const;
    expect([
      redigerLEntree(entreeDeDonnee(signe, { nature: 'signeTire', jet: 51 })),
      redigerLEntree(entreeDeDonnee(signe, { nature: 'astreTire', jet: 52 })),
      redigerLEntree(entreeDeDonnee(signe, { nature: 'astreTire', jet: 53, demeure: 'demeure-du-sens' })),
      redigerLEntree(entreeDeDonnee({ category: 'mutations', id: mutations[0]!.id }, { nature: 'mutationTiree', jet: 54 })),
    ]).toEqual([
      'Signe astral tiré (51) : Le Danseur', 'Ascendant tiré (52) : Le Danseur', 'Demeure du Sens, signe tiré (53) : Le Danseur',
      `Mutation tirée (54) : ${refLabel('mutations', { id: mutations[0]!.id })}`,
    ]);
  });

  it('un Talent tiré se dit par son jet et le libellé du Talent qu’il désigne (LDB 06 l.168)', () => {
    for (const { id } of talents) {
      const entree = entreeDeDonnee({ category: 'talents', id }, { nature: 'talentTire', jet: 67 });
      expect(redigerLEntree(entree), id).toBe(t('crea.journal.talentTire', { jet: 67, talent: refLabel('talents', { id }) }));
    }
  });

  it('un Talent tiré à la spécialisation que fixe sa rangée la dit (CRB 006 l.31-54)', () => {
    for (const [id, spec] of [['sens-aiguise', 'vue'], ['resistance', 'poison']] as const) {
      const lu = redigerLEntree(entreeDeDonnee({ category: 'talents', id }, { nature: 'talentTire', jet: 1, spec }));
      expect(lu).toBe(t('crea.journal.talentTire', { jet: 1, talent: refLabel('talents', { id, spec }) }));
      expect(lu, 'témoin : la spécialisation se lit').not.toBe(t('crea.journal.talentTire', { jet: 1, talent: refLabel('talents', { id }) }));
    }
  });
});

describe('le journal rédige une réserve par le champ que le modèle de l’édition écrit (LDB 17 ; CRB 116 l.35)', () => {
  for (const progression of ['4e', '5e'] as const) {
    it(`${progression} : la perte de Résilience et la Détermination dépensée écrivent le champ du modèle, que la phrase nomme par la fiche`, () => {
      const h = combattantDeTest({ id: 'h', label: 'Cobaye', camp: 'groupe', items: [], ...(progression === '5e' ? { progression } : {}), fate: 3, fortune: 3, resilience: 2, resolve: 2, fortuneDeBase: 3 });
      const { reserves } = modeleDe(h);
      const [perte] = varierLIndice(h, 'perteDeResilience', -1);
      const depense = garanti(varierLaReserve(h, 'determination', -1), h.id, 'Détermination dépensée');
      expect([perte.champ, depense.champ]).toEqual([reserves.perteDeResilience, reserves.determination]);
      expect([perte.valeur, depense.valeur]).toEqual([-1, -1]);
      const phrases = [perte, depense].map((f) => redigerLEntree(entreeDeFait(h, f)));
      expect(phrases).toEqual([perte, depense].map((f) => `Cobaye : −1 Point de ${t(RESERVES[f.champ].libelle)} (total ${f.total}).`));
      if (progression === '5e') expect(phrases.join(' '), 'la 5e ne connaît ni Résilience ni Détermination').not.toMatch(/Résilience|Détermination/);
    });
  }

  it('une réserve n’accepte que les notions qu’un producteur fait varier, et rien ne se dit sans variation', () => {
    const h = combattantDeTest({ id: 'h', label: 'Cobaye', camp: 'groupe', items: [], fortune: 0 });
    // @ts-expect-error la Détermination varie par sa notion, que le modèle de l’édition mappe à son champ
    varierLaReserve(h, 'resolve', -1);
    expect(varierLaReserve(h, 'fortune', -1)).toBeNull();
  });
});

describe('le ton d’un compteur à total suit son sens pour le groupe', () => {
  it('le Péché gagné est une perte, la réserve dépensée une perte, la réserve gagnée un gain', () => {
    const h = heros();
    const ton = (fait: FaitApplique) => tonDeLEntree(entreeDeFait(h, fait));
    expect(ton({ genre: 'peche', cible: h.id, camp: 'groupe', valeur: 1, total: 1 })).toBe('echec');
    expect(ton({ genre: 'reserve', cible: h.id, camp: 'groupe', champ: 'fortune', valeur: -1, total: 1 })).toBe('echec');
    expect(ton({ genre: 'reserve', cible: h.id, camp: 'groupe', champ: 'fortune', valeur: 1, total: 3 })).toBe('reussite');
  });
});

describe('le journal rédige l’Avantage perdu : en partie, son reste ; à zéro, tous ses Avantages', () => {
  it('une perte partielle dit combien et le reste, une perte à 0 dit tous les Avantages', () => {
    const h = heros();
    const perte = (valeur: number, total: number) => redigerLEntree(entreeDeFait(h, { genre: 'avantage', unite: 'avantage', cible: h.id, camp: 'groupe', valeur, total }));
    expect([perte(-1, 2), perte(-2, 1), perte(-3, 0)]).toEqual(['Cobaye perd 1 Avantage (reste 2).', 'Cobaye perd 2 Avantages (reste 1).', 'Cobaye perd tous ses Avantages.']);
  });
});

describe('le journal rédige la Faim et la Soif (LDB 18 l.336-340)', () => {
  it('chaque besoin dit qu’il y tombe, qu’il s’y aggrave ou qu’il en sort, au ton du groupe', () => {
    const h = heros();
    const issues: IssueDePrivation[] = [{ valeur: 1 }, { valeur: 1, aggrave: true }, { valeur: -1 }];
    const phrases = (['faim', 'soif'] as const).flatMap((besoin) => issues.map((issue) => {
      const entree = entreeDeFait(h, faitDePrivation(h, besoin, issue));
      return [redigerLEntree(entree), tonDeLEntree(entree)];
    }));
    expect(phrases).toEqual([
      ['Cobaye est affamé : −10 en Force et en Endurance.', 'echec'],
      ['Cobaye dépérit : −10 à toutes les autres Caractéristiques.', 'echec'],
      ['Cobaye mange enfin à sa faim et reprend des forces.', 'reussite'],
      ['Cobaye a la gorge sèche : −10 en Intelligence, Force Mentale et Sociabilité.', 'echec'],
      ['Cobaye se déshydrate : −10 à toutes les autres Caractéristiques.', 'echec'],
      ['Cobaye se désaltère — les effets de la soif se dissipent.', 'reussite'],
    ]);
  });
});

describe('le journal rédige l’Exposition et la privation d’air (LDB 18 l.328, l.332, l.342-344 ; CRB 037 l.57-59)', () => {
  const sur = { cible: 'h', camp: 'groupe' } as const;
  it.each<[string, FaitApplique, string]>([
    ['froid, 1er échec', { genre: 'privation', ...sur, besoin: 'froid', valeur: 1 }, 'Cobaye grelotte — −10 Capacité de Tir/Agilité/Dextérité (Exposition au froid).'],
    ['froid, 2e échec', { genre: 'privation', ...sur, besoin: 'froid', valeur: 1, aggrave: true },
      'Cobaye est transi — −10 Capacité de Combat/Force/Endurance/Initiative/Intelligence/Force Mentale/Sociabilité.'],
    ['chaleur, 1er échec', { genre: 'privation', ...sur, besoin: 'chaleur', valeur: 1 }, 'Cobaye suffoque de chaleur — −10 Intelligence/Force Mentale.'],
    ['chaleur, 2e échec', { genre: 'privation', ...sur, besoin: 'chaleur', valeur: 1, aggrave: true },
      'Cobaye est accablé — −10 Capacité de Combat/Capacité de Tir/Force/Endurance/Initiative/Agilité/Dextérité/Sociabilité.'],
    ['froid, Désavantage du 1er échec', { genre: 'privation', ...sur, besoin: 'froid', valeur: 1, desavantage: true },
      'Cobaye — Exposition (froid) — Désavantage aux Tests (Capacité de Tir/Agilité/Dextérité).'],
    ['chaleur, Désavantage du 2e échec', { genre: 'privation', ...sur, besoin: 'chaleur', valeur: 1, aggrave: true, desavantage: true },
      'Cobaye — Exposition (chaleur) — Désavantage aux Tests (tous).'],
    ['froid, l’échéance de la mort', { genre: 'privation', ...sur, besoin: 'froid', valeur: 0, heuresAvantMort: 3 }, 'Cobaye mourra dans 3 h sans protection.'],
    ['air, souffle retenu', { genre: 'privation', ...sur, besoin: 'air', valeur: 0, souffle: 10 }, 'Cobaye retient son souffle (10 s d\'air).'],
    ['air, privé d’air', { genre: 'privation', ...sur, besoin: 'air', valeur: 1 }, 'Cobaye n\'a plus d\'air — la suffocation commence.'],
    ['air, Rounds avant la mort', { genre: 'privation', ...sur, besoin: 'air', valeur: 0, roundsAvantMort: 3 }, 'Cobaye étouffe — mort dans 3 Rounds.'],
  ])('%s', (_cas, f, texte) => {
    expect(redigerLEntree(entreeDeFait(heros(), f))).toBe(texte);
  });

  it('la perte de la suffocation se dit sous sa source', () => {
    const h = heros();
    expect(redigerLEntree(entreeDeFait(h, { genre: 'blessures', cible: h.id, camp: 'groupe', valeur: -1, mitigation: 'sans' }, { libelle: t('suff.libelle') })))
      .toBe('Cobaye subit 1 Blessure, sans que l’armure ni l’Endurance n’y changent rien (Suffocation).');
  });
});

describe('le journal rédige le dessoûlage et la réparation (LDB 09 l.483 ; LDB 63 l.62 ; LDB 62 l.133)', () => {
  const sur = { cible: 'h', camp: 'groupe' } as const;
  it('l’ivresse qui se dissipera, et dans quel délai ; l’objet remis en état, par son nom', () => {
    expect([
      redigerLEntree(entreeDeFait(heros(), { genre: 'ivresse', ...sur, valeur: -1, duree: { minutes: 420 } })),
      redigerLEntree(entreeDeFait(heros(), { genre: 'objet', ...sur, objet: { id: 'dague', nom: fixtureText('Dague') }, issue: 'reparee', valeur: 1 })),
    ]).toEqual(['Cobaye dessoûle : l’ivresse se dissipera dans 7 heures.', 'Cobaye fait réparer Dague.']);
  });
});

describe('le journal rédige la chute (LDB 15 l.80 ; MDG 70 l.33)', () => {
  const sur = { cible: 'h', camp: 'groupe' } as const;
  it('sa hauteur, et la table d’où elle vient', () => {
    const table = garanti(findFallTable('tomberDuGreement', catalogueDuProcessus()), 'chute', 'table de hauteur');
    expect([
      redigerLEntree(entreeDeFait(heros(), { genre: 'chute', ...sur, valeur: 4 })),
      redigerLEntree(entreeDeFait(heros(), { genre: 'chute', ...sur, valeur: 6, table: { id: table.id } })),
    ]).toEqual(['Cobaye chute de 4\u00a0m.', `Cobaye chute de 6\u00a0m (${table.label}).`]);
  });
});

describe('le journal rédige le Martyr hors d’un coup (LDB 43 l.107 ; CRB 067 l.288)', () => {
  it('le prêtre, et celui dont il reçoit les Dégâts', () => {
    expect(redigerLEntree(entreeDeFait(heros(), { genre: 'martyr', cible: 'h', camp: 'groupe', pretre: fixtureText('Prêtre'), valeur: 0 })))
      .toBe('Martyr : Prêtre reçoit les Dégâts à la place de Cobaye.');
  });
});

/** Un camp de Test : la Caractéristique `characteristic`, à la Difficulté `difficulte`. */
const campDe = (characteristic: CharKey, extra: Partial<Pick<CampDuJet, 'nom' | 'sujet' | 'roll' | 'cible' | 'dr'>> = {}, difficulte: Difficulty = DIFFICULTE_PAR_DEFAUT): CampDuJet =>
  ({ ...campDuJet(fixtureText('Brawn'), { teste: { characteristic }, difficulte }, { roll: 45, target: 60, success: true, sl: 2 }), ...extra });
/** Un camp sans DR : `libelle`, son dé `roll` sous `cible`. */
const campSansDr = (libelle: string, roll: number, cible: number): CampDuJet => campDuJet(null, { libelle: fixtureText(libelle) }, { roll, target: cible });

const jet = (camp: CampDuJet, reussi: boolean, contexte?: ContexteDuJet): EntreeDuJournal => ({ sorte: 'jet', camp, reussi, ...(contexte ? { contexte } : {}) });

describe('le journal rédige un dé qu’aucune fenêtre n’a montré (#4574)', () => {
  it('un Test : « qui — Test de <sujet> <Difficulté> : dé/cible, issue (DR) », la préposition élidée devant voyelle', () => {
    expect(redigerLEntree(jet(campDe('endurance'), true))).toBe('Brawn — Test d’Endurance Intermédiaire (+0) : 45/60, réussi (DR +2).');
    expect(redigerLEntree(jet(campDe('force', { roll: 78, dr: -5 }, 'difficile'), false))).toBe('Brawn — Test de Force Difficile (−20) : 78/60, échec (DR −5).');
  });

  it('la précision de la donnée qui déclenche le Test se lit entre parenthèses', () => {
    const camp = { ...campDe('force-mentale'), sujet: { teste: { characteristic: 'force-mentale' }, difficulte: 'intermediaire', precision: { libelle: fixtureText('Racine') } } } as const;
    expect(redigerLEntree(jet(camp, false))).toBe('Brawn — Test de Force Mentale (Racine) Intermédiaire (+0) : 45/60, échec (DR +2).');
  });

  it('sans porteur et sans DR : le libellé seul', () => {
    expect(redigerLEntree(jet(campSansDr('Péril', 30, 25), false, { id: 'seuil', verdict: fixtureText('la route cède') })))
      .toBe('Péril : 30/25, la route cède.');
    expect(redigerLEntree(jet({ ...campDe('endurance'), nom: null }, true))).toBe('Test d’Endurance Intermédiaire (+0) : 45/60, réussi (DR +2).');
  });

  it('une opposition : les deux jets sur une ligne, l’issue vue du défenseur sur les trois verdicts (LDB 12 l.160)', () => {
    const attaquant = { ...campDe('force', { nom: fixtureText('Gobelin'), sujet: { libelle: fixtureText('Force/Athlétisme') }, roll: 33, cible: 40, dr: 0 }), nom: fixtureText('Gobelin'), dr: 0 };
    const defenseur = { ...campDe('endurance', { sujet: { teste: { characteristic: 'endurance' }, difficulte: 'intermediaire', precision: { libelle: fixtureText('Étreinte') } }, roll: 21, cible: 55, dr: 3 }), nom: fixtureText('Brawn'), dr: 3 };
    const opposition = (vainqueur: VainqueurOppose, drAccorde?: number): EntreeDuJournal =>
      ({ sorte: 'opposition', attaquant, defenseur: { ...defenseur, ...(drAccorde ? { drAccorde } : {}) }, vainqueur });
    expect(redigerLEntree(opposition('defenseur'))).toBe('Gobelin (Force/Athlétisme) 33/40 (DR +0) vs Brawn (Endurance — Étreinte) 21/55 (DR +3) — Brawn l’emporte.');
    expect(redigerLEntree(opposition('attaquant'))).toBe('Gobelin (Force/Athlétisme) 33/40 (DR +0) vs Brawn (Endurance — Étreinte) 21/55 (DR +3) — Gobelin l’emporte.');
    expect(redigerLEntree(opposition('egalite'))).toBe('Gobelin (Force/Athlétisme) 33/40 (DR +0) vs Brawn (Endurance — Étreinte) 21/55 (DR +3) — égalité, rien ne se passe.');
    // LDB 62 l.278
    expect(redigerLEntree(opposition('defenseur', 1))).toBe('Gobelin (Force/Athlétisme) 33/40 (DR +0) vs Brawn (Endurance — Étreinte) 21/55 (DR +3+1) — Brawn l’emporte.');
    expect(deEnBref(opposition('defenseur'))).toBe('Gobelin (Force/Athlétisme) contre Brawn (Endurance — Étreinte) : Brawn l’emporte.');
  });

  it('en bref, un dé dit qui teste quoi et son issue ; ce qui n’est pas un dé n’a pas de forme brève (#7976)', () => {
    expect([jet(campDe('endurance'), true), jet(campDe('force', { roll: 78, dr: -5 }, 'difficile'), false), jet({ ...campDe('endurance'), nom: null }, true), entreeDeNarration(fixtureText('Vous entrez.'))].map(deEnBref))
      .toEqual(['Brawn — Test d’Endurance : réussi.', 'Brawn — Test de Force : échec.', 'Test d’Endurance : réussi.', null]);
  });

  it('un dé nu : son total, avec son unité, porteur ou non', () => {
    expect(redigerLEntree({ sorte: 'de', nom: fixtureText('Brawn'), libelle: fixtureText('Hauteur de chute'), roll: 7, total: 7, unite: 'm' })).toBe('Brawn — Hauteur de chute : dé 7, soit 7 m.');
    expect(redigerLEntree({ sorte: 'de', nom: null, roll: 4, total: 6 })).toBe('Tirage : dé 4, soit 6.');
  });

  it('un dé posé : son vrai dé et son total naturel, porteur ou non (#6974)', () => {
    expect(redigerLEntree({ sorte: 'dePose', nom: fixtureText('Brawn'), des: { n: 1, sides: 100 }, roll: 41 })).toBe('Brawn : d100 à 41.');
    expect(redigerLEntree({ sorte: 'dePose', nom: fixtureText('Brawn'), des: { n: 1, sides: 10 }, roll: 4 })).toBe('Brawn : d10 à 4.');
    expect(redigerLEntree({ sorte: 'dePose', nom: null, des: { n: 2, sides: 10 }, roll: 13 })).toBe('2d10 à 13.');
    expect(redigerLEntree({ sorte: 'dePose', nom: null, des: { n: 5, sides: 100 }, chacunSous: 20, roll: 2 }), 'un lot lu dé par dé').toBe('5d100, dont 2 à 20 ou moins.');
  });

  it('un Test d’équipage : son DR total et son verdict, au ton du verdict (MDG 72 l.9)', () => {
    const test = (dr: number, reussi: boolean): EntreeDuJournal => ({ sorte: 'testDEquipage', libelle: fixtureText('Tir de batterie'), dr, reussi });
    expect([test(2, true), test(-3, false)].map(redigerLEntree)).toEqual(['Test d’équipage (Tir de batterie) : DR +2, réussi.', 'Test d’équipage (Tir de batterie) : DR −3, raté.']);
    expect([test(2, true), test(-3, false)].map(tonDeLEntree)).toEqual(['reussite', 'echec']);
  });

  it('chaque situation de domaine dit son libellé et son issue selon le jet', () => {
    const cas: [ContexteDuJet, CampDuJet, string, string][] = [
      [{ id: 'calfatage' }, campDe('dexterite', {}, 'difficile'), "calfatage d'urgence (Dextérité Difficile (−20)) : 45/60, la voie d'eau est colmatée (DR +2).", "calfatage d'urgence (Dextérité Difficile (−20)) : 45/60, le calfatage ne tient pas (DR +2)."],
      [{ id: 'renflouage', encombrement: { bateau: 20, cargaison: 4 } }, campDe('force'), 'renflouage (Force Intermédiaire (+0) (malus −24 Enc : 20 bateau + 4 cargaison)) : 45/60, remis à flot (DR +2).', "renflouage (Force Intermédiaire (+0) (malus −24 Enc : 20 bateau + 4 cargaison)) : 45/60, il faudra s'y reprendre (DR +2)."],
      [{ id: 'renflouage' }, campDe('force'), 'renflouage (Force Intermédiaire (+0)) : 45/60, remis à flot (DR +2).', "renflouage (Force Intermédiaire (+0)) : 45/60, il faudra s'y reprendre (DR +2)."],
      [{ id: 'detection' }, { ...campDe('agilite'), sujet: { teste: { characteristic: 'agilite' }, difficulte: 'intermediaire', precision: { libelle: fixtureText('Rochers') } } }, 'Rochers — détection (Agilité Intermédiaire (+0)) : 45/60, évité (DR +2).', 'Rochers — détection (Agilité Intermédiaire (+0)) : 45/60, impact ! (DR +2).'],
      [{ id: 'contreSort', net: -1 }, campDe('force'), 'Contre-sort de Brawn : 45/60, le Sort est DISSIPÉ (DR +2).', "Contre-sort de Brawn : 45/60, insuffisant — l'incantation se résout à DR −1 (DR +2)."],
      [{ id: 'disponibilite', quantite: 3 }, campSansDr('Corde', 33, 70), 'Corde — Disponibilité : 33/70, disponible ×3.', 'Corde — Disponibilité : 33/70, disponible ×3.'],
      [{ id: 'seuil', verdict: fixtureText('verdict') }, campSansDr('Péril', 33, 70), 'Péril : 33/70, verdict.', 'Péril : 33/70, verdict.'],
    ];
    for (const [contexte, camp, reussi, rate] of cas) {
      expect(redigerLEntree(jet(camp, true, contexte)), `${contexte.id} réussi`).toBe(reussi);
      expect(redigerLEntree(jet(camp, false, contexte)), `${contexte.id} raté`).toBe(rate);
    }
  });

  it('un dé est au ton neutre', () => {
    expect(tonDeLEntree(jet(campDe('force'), false))).toBe('neutre');
    expect(tonDeLEntree({ sorte: 'de', nom: null, roll: 1, total: 1 })).toBe('neutre');
  });

  it('la forme refuse une charge étrangère à son id, un id hors vocabulaire, une chaîne brute en libellé', () => {
    // @ts-expect-error une charge étrangère à son id
    const charge: ContexteDuJet = { id: 'calfatage', malus: 1 };
    // @ts-expect-error un id hors du vocabulaire fermé
    const horsVocabulaire: ContexteDuJet = { id: 'resisteALaFaim' };
    // @ts-expect-error un libellé brut ne se pose pas sur un champ `PlayerText`
    const brut: SujetDuCamp = { libelle: 'Résistance' };
    expect([charge, horsVocabulaire, brut]).toHaveLength(3);
  });
});

describe('le journal rédige un coup (#4574)', () => {
  const camps: CampsDuCoup = { attaquant: fixtureText('Brawn'), cible: fixtureText('Gobelin') };
  const touche: ToucheDuCoup = { genre: 'touche', ...camps, forme: 'humanoide', mitigation: { pa: 'touches', be: 'deduit' } };
  const chiffres = (c: Partial<ChiffresDuCoup> = {}): ChiffresDuCoup => ({ lieu: 'corps', relance: false, critique: false, degats: 9, blessures: 5, ...c });
  const coup = (issue: ToucheDuCoup = touche, c: Partial<ChiffresDuCoup> = {}, plus: Partial<Extract<EntreeDuCoup, { chiffres: unknown }>> = {}): EntreeDuCoup =>
    ({ sorte: 'coup', issue, chiffres: chiffres(c), ...plus });

  it('un coup sans touche se dit par son issue', () => {
    expect(redigerLEntree({ sorte: 'coup', issue: { genre: 'manque', ...camps } })).toBe('Brawn manque Gobelin.');
    expect(redigerLEntree({ sorte: 'coup', issue: { genre: 'rateEtAvantage', ...camps, unite: 'avantage', n: 1 } })).toBe('Brawn rate son attaque ; Gobelin gagne +1 Avantage.');
    expect(redigerLEntree({ sorte: 'coup', issue: { genre: 'rateEtAvantage', ...camps, unite: 'momentum', n: 3 } })).toBe('Brawn rate son attaque ; Gobelin gagne l’Élan.');
    expect(redigerLEntree({ sorte: 'coup', issue: { genre: 'echangeNeutre', ...camps } })).toBe("Échange neutre : ni Brawn ni Gobelin ne prend l'avantage.");
    // EERC 030 l.39
    expect(redigerLEntree({ sorte: 'coup', issue: { genre: 'localisationAbsente', ...camps, lieu: 'tete' } })).toBe('Brawn touche Gobelin (Tête), mais cette Localisation est absente : le coup rate.');
    expect(redigerLEntree({ sorte: 'coup', issue: { genre: 'horsDePortee', attaquant: camps.attaquant } })).toBe('Brawn : cible hors de portée.');
    // LDB 62 l.270
    expect(redigerLEntree({ sorte: 'coup', issue: { genre: 'repoussement', ...camps, metres: 2, bloque: false } })).toBe('Brawn repousse Gobelin de 2 m (Perturbante).');
    expect(redigerLEntree({ sorte: 'coup', issue: { genre: 'repoussement', ...camps, metres: 3, bloque: true } })).toBe('Brawn repousse Gobelin de 3 m (Perturbante — recul bloqué).');
  });

  it('une touche dit sa Localisation, ses Dégâts, ce qui les a mitigés et ses Blessures (LDB 18 l.53, l.55)', () => {
    expect(redigerLEntree(coup(touche, { lieu: 'brasD' }))).toBe('Brawn touche Gobelin (Bras droit) : 9 dégâts − 4 (Endurance et armure) = 5 Blessures.');
    expect(redigerLEntree(coup(touche, { lieu: 'tete', relance: true, critique: true }))).toBe('Brawn touche Gobelin (nouvelle Localisation : Tête) : 9 dégâts − 4 (Endurance et armure) = 5 Blessures — CRITIQUE !');
    expect(redigerLEntree({ sorte: 'coup', issue: touche, chiffres: { relance: false, critique: false, degats: 9, blessures: 5 } })).toBe('Brawn touche Gobelin : 9 dégâts − 4 (Endurance et armure) = 5 Blessures.');
  });

  it('les termes d’une touche : Structure, Atout Siège, coque, Sort (AA 77 l.7 ; ADE II 29 l.183 ; MDG 68 l.41 ; LDB 46 l.30)', () => {
    const structure = { ...touche, structure: { be: 6, mult: 3, taille: 'enorme', tailleAttaquant: 'moyenne' } } as const;
    expect(redigerLEntree(coup(structure, { lieu: undefined, degats: 25, blessures: 7 }))).toBe('Brawn touche Gobelin : 25 dégâts − 18 (Endurance 6 × 3, soit 18, Taille Énorme contre Moyenne, et armure) = 7 Blessures.');
    expect(redigerLEntree(coup({ ...touche, siege: 2 }, { lieu: undefined, degats: 7, blessures: 10 }))).toBe('Brawn touche Gobelin : 7, doublés (Atout Siège), soit 14 dégâts − 4 (Endurance et armure) = 10 Blessures.');
    expect(redigerLEntree(coup({ ...touche, coque: 'petites-armes' }))).toBe('Brawn touche Gobelin, sans effet sur la coque (les tirs de petites armes n’infligent pas assez de Dégâts pour avoir un effet sur un vaisseau).');
    expect(redigerLEntree(coup({ ...touche, coque: 'taille' }))).toBe('Brawn touche Gobelin, sans effet sur la coque (trop petit pour entamer cette coque).');
    const sort = { ...touche, sort: { id: 'flechette' }, mitigation: { pa: 'ignores', be: 'deduit' } } as const;
    expect(redigerLEntree(coup(sort, { degats: 8, blessures: 5 }))).toBe(`Brawn lance ${refLabel('spells', { id: 'flechette' })} sur Gobelin (Corps) : 8 dégâts − 3 (Endurance) = 5 Blessures.`);
    expect(redigerLEntree(coup({ ...sort, mitigation: { pa: 'ignores', be: 'ignore' } }, { degats: 8, blessures: 8 }))).toBe(`Brawn lance ${refLabel('spells', { id: 'flechette' })} sur Gobelin (Corps) : 8 dégâts − 0 (rien) = 8 Blessures.`);
  });

  it('une touche sans prise ne chiffre rien ; l’Éthéré, le Bouclier anti-flèches et l’Empoignade se disent (LDB 85 l.134 ; LDB 14 l.157)', () => {
    expect(redigerLEntree(coup(touche, {}, { sansPrise: 'sauvegarde' }))).toBe('Brawn touche Gobelin (Corps), mais la sauvegarde ignore le coup.');
    expect(redigerLEntree(coup({ ...touche, surSoi: true }, {}, {}))).toMatch(/^Brawn se touche \(Corps\) : /);
    expect(redigerLEntree(entreeDeDonnee({ category: 'issuesDIncidentDeTir', id: 'arme-qui-explose' }, { nature: 'maladresse', nom: fixtureText('Brawn'), jet: 9, libelle: fixtureText('L’arme explose.') }))).toBe('Brawn — Maladresse ! 9 : « L’arme explose. »');
    expect(redigerLEntree(coup(touche, {}, { sansPrise: 'ethere' }))).toBe('Brawn touche Gobelin… mais le coup passe au travers, sans effet.');
    expect(redigerLEntree(coup(touche, {}, { sansPrise: 'bouclier-anti-fleches' }))).toBe('Le projectile se désagrège en entrant dans la zone — Gobelin est indemne (Bouclier anti-flèches).');
    expect(redigerLEntree(coup(touche, {}, { sansPrise: 'empoignade' }))).toBe('Brawn touche Gobelin (Corps). Brawn empoigne Gobelin : ils sont Empoignés et Gobelin gagne l’État Empêtré.');
  });

  it('chaque incident suit la ligne du coup, sur les noms du coup (LDB 14 l.104, l.114 ; LDB 43 l.107)', () => {
    const avec = (incidents: IncidentDuCoup[]) => redigerLEntree(coup(touche, {}, { incidents }));
    const tete = 'Brawn touche Gobelin (Corps) : 9 dégâts − 4 (Endurance et armure) = 5 Blessures.';
    expect(avec([{ genre: 'tirDansLeTas', reussiteDueAuBonus: true }])).toBe(`${tete} Tir dans le tas : Gobelin est touché au hasard (succès dû au bonus → 0 DR).`);
    expect(avec([{ genre: 'tirDansLeTas', reussiteDueAuBonus: false }])).toBe(`${tete} Tir dans le tas : Gobelin est touché au hasard.`);
    expect(avec([{ genre: 'tirDevieDansLaMelee' }])).toBe(`${tete} Le tir dévie dans la mêlée et touche Gobelin !`);
    expect(avec([{ genre: 'riposte' }])).toBe(`${tete} Brawn contre-attaque en défendant.`);
    expect(avec([{ genre: 'reactionDeBouclier' }])).toBe(`${tete} Brawn riposte du bouclier comme si c’était son Action.`);
    expect(avec([{ genre: 'reveil' }, { genre: 'riposte' }])).toBe(`${tete} Brawn réveille Gobelin en l’attaquant. Brawn contre-attaque en défendant.`);
    expect(avec([{ genre: 'martyr', pretre: fixtureText('Prêtre') }])).toBe('Brawn touche Gobelin (Corps). Martyr : Prêtre reçoit les Dégâts à la place de Gobelin.');
    expect(redigerLEntree({ sorte: 'coup', issue: { genre: 'manque', ...camps }, incidents: [{ genre: 'riposte' }] })).toBe('Brawn manque Gobelin. Brawn contre-attaque en défendant.');
  });

  it('un coup est au ton neutre', () => {
    expect(tonDeLEntree(coup())).toBe('neutre');
  });

  it('la forme refuse un id hors vocabulaire, une charge étrangère, une chaîne brute en nom', () => {
    // @ts-expect-error un id hors du vocabulaire fermé
    const horsVocabulaire: IncidentDuCoup = { genre: 'parade' };
    // @ts-expect-error une charge étrangère à son id
    const charge: IncidentDuCoup = { genre: 'riposte', encaisses: 2 };
    // @ts-expect-error un nom brut ne se pose pas sur un champ `PlayerText`
    const brut: CampsDuCoup = { attaquant: 'Brawn', cible: camps.cible };
    expect([horsVocabulaire, charge, brut]).toHaveLength(3);
  });
});

describe('le journal rédige une incantation et une Focalisation (#4574)', () => {
  const lanceur = fixtureText('Elsa');
  const sort = { id: 'flechette' };
  const nomDuSort = refLabel('spells', sort);
  const incantation = (issue: IssueDeLIncantation): EntreeDuJournal => ({ sorte: 'incantation', lanceur, sort, issue });
  const focalisation = (issue: IssueDeLaFocalisation): EntreeDuJournal => ({ sorte: 'focalisation', lanceur, sort, issue });
  const langue = { skill: { id: 'langue', spec: 'magick' } } as const;

  it('chaque issue d’incantation a sa phrase (LDB 46 l.22-24, l.28-32 ; VDM 10 l.55 ; #98)', () => {
    expect(redigerLEntree(incantation({ genre: 'echec' }))).toBe(`Elsa échoue à incanter ${nomDuSort}.`);
    expect(redigerLEntree(incantation({ genre: 'sousLeNi', dr: 2, ni: 6 }))).toBe(`Elsa incante ${nomDuSort} mais sans assez de puissance (DR 2 < NI 6).`);
    expect(redigerLEntree(incantation({ genre: 'lance', dr: 4 }))).toBe(`Elsa lance ${nomDuSort} (DR 4).`);
    expect(redigerLEntree(incantation({ genre: 'rituelEchoue' }))).toBe(`Elsa : le Rituel ${nomDuSort} échoue.`);
    expect(redigerLEntree(incantation({ genre: 'puissanceTotale' }))).toBe(`Elsa lance ${nomDuSort} (Puissance totale — Critique).`);
    expect(redigerLEntree(incantation({ genre: 'nonMaitrisee', competence: langue }))).toBe(`Elsa ne maîtrise pas ${testSkillLabel(langue)} et ne peut pas incanter ${nomDuSort}.`);
    expect(redigerLEntree(incantation({ genre: 'lance', dr: 4, garanti: true }))).toBe(`Elsa lance ${nomDuSort} (DR 4, réussite garantie, sans jet).`);
    expect(redigerLEntree(incantation({ genre: 'lance', dr: 4, critique: 'critique' }))).toBe(`Elsa — Incantation CRITIQUE : ${nomDuSort} (DR 4), effet Incantation Critique choisi.`);
    expect(redigerLEntree(incantation({ genre: 'lance', dr: 4, critique: 'puissance' }))).toBe(`Elsa — Incantation CRITIQUE : ${nomDuSort} (DR 4), Puissance totale.`);
    expect(redigerLEntree(incantation({ genre: 'lance', dr: 4, critique: 'ineluctable' }))).toBe(`Elsa — Incantation CRITIQUE : ${nomDuSort} (DR 4), Force inéluctable : le Sort ne peut pas être Dissipé.`);
  });

  it('chaque étape du déroulé d’un Sort a sa phrase, de ton neutre (LDB 46 l.114 ; LDB 85 l.302 ; LDB 47 l.338 ; LDB 40 l.36)', () => {
    const elsa = { id: 'e', nom: lanceur };
    const cas: readonly (readonly [EtapeDuSort, string])[] = [
      [{ etape: 'imparfaiteDegradee', lanceur: elsa }, "Elsa : le composant ramène l'Incantation Imparfaite Majeure à Mineure."],
      [{ etape: 'imparfaiteDegradee', lanceur: elsa, deNature: true }, 'Elsa maîtrise sa magie : l’Incantation Imparfaite Majeure n’est que Mineure.'],
      [{ etape: 'prixDeSurincantation', lanceur: elsa, source: { kind: 'sort', id: 'carreau' } }, 'Elsa paie le prix de la Surincantation (Carreau).'],
      [{ etape: 'resistanceALaMagie', cible: elsa, reduction: 2 }, 'Elsa résiste à la magie (−2 DR de Sort).'],
      [{ etape: 'rebond', sort, cible: elsa }, `${nomDuSort} rebondit sur Elsa !`],
      [{ etape: 'colere', lanceur: elsa, unites: 2, peche: 3 }, 'Le dé des unités (2) trahit les Péchés d’Elsa (3) : Colère des dieux !'],
    ];
    expect(cas.map(([etape]) => [redigerLEntree(entreeDEtapeDuSort(etape)), tonDeLEntree(entreeDEtapeDuSort(etape))])).toEqual(cas.map(([, phrase]) => [phrase, 'neutre']));
  });

  it('chaque issue de Focalisation a sa phrase (LDB 46 l.131-135)', () => {
    expect(redigerLEntree(focalisation({ genre: 'reussie', dr: 4 }))).toBe(`Elsa focalise ${nomDuSort} (+4 DR).`);
    expect(redigerLEntree(focalisation({ genre: 'echec' }))).toBe(`Elsa échoue à focaliser ${nomDuSort}.`);
  });

  it('une Focalisation critique dit son critique à la place de sa réussite (LDB 46 l.139 ; VDM 10 l.145)', () => {
    expect(redigerLEntree(focalisation({ genre: 'reussie', dr: 4, critique: 'lancable' }))).toBe(`Elsa — Focalisation CRITIQUE : ${nomDuSort} est lançable au prochain Round (NI 0) !`);
    expect(redigerLEntree(focalisation({ genre: 'reussie', dr: 4, critique: 'bonus' }))).toBe(`Elsa — Focalisation CRITIQUE : ${nomDuSort} (+4 DR, plus le Bonus de Force Mentale).`);
  });

  it('la perte d’une réserve de Focalisation a sa phrase (LDB 46 l.133, l.147)', () => {
    expect(redigerLEntree(focalisation({ genre: 'perdue', dr: 3 }))).toBe(`Elsa perd 3 DR focalisés sur ${nomDuSort}.`);
  });

  it('une incantation et une Focalisation sont au ton neutre', () => {
    expect([tonDeLEntree(incantation({ genre: 'echec' })), tonDeLEntree(focalisation({ genre: 'reussie', dr: 1 }))]).toEqual(['neutre', 'neutre']);
  });

  it('la forme refuse un id hors vocabulaire, une charge étrangère, une chaîne brute en nom', () => {
    // @ts-expect-error un id hors du vocabulaire fermé
    const horsVocabulaire: IssueDeLIncantation = { genre: 'maladresse' };
    // @ts-expect-error une charge étrangère à son id
    const charge: IssueDeLaFocalisation = { genre: 'echec', dr: 2 };
    // @ts-expect-error un nom brut ne se pose pas sur un champ `PlayerText`
    const brut: EntreeDuJournal = { sorte: 'incantation', lanceur: 'Elsa', sort, issue: { genre: 'echec' } };
    expect([horsVocabulaire, charge, brut]).toHaveLength(3);
  });
});

describe('le journal rédige le Round d’un Test étendu, par son test et sa phase (#6921 ; LDB 12 l.174 ; CRB 076 l.113)', () => {
  const porteur = fixtureText('Ada');
  const [arbalete, gobelin, kurt, dome, dague, serrure, debris, remous, rats, cartes, mouette] = [
    'Arbalète', 'Gobelin', 'Kurt', 'Dôme', 'Dague', 'Serrure', 'Débris', 'Remous', 'Rats', 'Cartes', 'La Mouette',
  ].map((nom) => fixtureText(nom));

  it('chaque phase de chaque test a sa phrase, et la rupture est au ton de l’échec', () => {
    const cas: [EntreeDuJournal, string, 'neutre' | 'echec'][] = [
      [{ sorte: 'etendu', test: 'recharge', porteur, objet: arbalete, cumul: 2, cible: 3 }, 'Ada recharge Arbalète (2/3 DR).', 'neutre'],
      [{ sorte: 'etendu', test: 'recharge', porteur, objet: arbalete, cumul: 4, cible: 3 }, 'Ada a rechargé Arbalète.', 'neutre'],
      [{ sorte: 'etendu', test: 'rechargeEnActions', porteur, objet: arbalete, cumul: 1, cible: 2 }, 'Ada recharge Arbalète (1/2 Actions).', 'neutre'],
      [{ sorte: 'etendu', test: 'rechargeEnActions', porteur, objet: arbalete, cumul: 2, cible: 2 }, 'Ada a rechargé Arbalète.', 'neutre'],
      [{ sorte: 'etendu', test: 'peur', porteur, objet: gobelin, cumul: 1, cible: 3 }, "Ada reste sous l'emprise de la Peur de Gobelin (1/3 DR).", 'neutre'],
      [{ sorte: 'etendu', test: 'peur', porteur, objet: gobelin, cumul: 3, cible: 3 }, "Ada reste sous l'emprise de la Peur de Gobelin (3/3 DR).", 'neutre'],
      [{ sorte: 'etendu', test: 'peur', porteur, objet: gobelin, cumul: 0, cible: 3, echoue: true }, "Ada reste sous l'emprise de la Peur de Gobelin : le cumul repart de 0.", 'echec'],
      [{ sorte: 'etendu', test: 'chirurgie', porteur, objet: kurt, cumul: 5, cible: 7 }, 'Ada opère Kurt — passe (total 5/7).', 'neutre'],
      [{ sorte: 'etendu', test: 'chirurgie', porteur, objet: kurt, cumul: 7, cible: 7 }, "Ada achève l'opération de Kurt (7/7).", 'neutre'],
      [{ sorte: 'etendu', test: 'reeducation', porteur, objet: kurt, cumul: 4, cible: 6 }, 'Ada rééduque Kurt — passe (total 4/6).', 'neutre'],
      [{ sorte: 'etendu', test: 'reeducation', porteur, objet: kurt, cumul: 6, cible: 6 }, 'Ada achève la rééducation de Kurt (6/6).', 'neutre'],
      [{ sorte: 'etendu', test: 'reeducation', porteur, objet: kurt, cumul: 0, cible: 6, echoue: true }, 'Ada rate la passe sur Kurt : la rééducation est interrompue, elle repart de 0.', 'echec'],
      [{ sorte: 'etendu', test: 'focalisation', porteur, objet: dome, cumul: 4, cible: 7 }, 'Focalisation : 4/7 DR.', 'neutre'],
      [{ sorte: 'etendu', test: 'focalisation', porteur, objet: dome, cumul: 7, cible: 7 }, 'Ada a focalisé assez de magie pour lancer Dôme.', 'neutre'],
      [{ sorte: 'etendu', test: 'dissipation', objet: dome, cumul: 2, cible: 3 }, 'Dissipation de Dôme : cumul 2/3 DR.', 'neutre'],
      [{ sorte: 'etendu', test: 'dissipation', objet: dome, cumul: 3, cible: 3 }, 'Dôme est dissipé.', 'neutre'],
      [{ sorte: 'etendu', test: 'dissipation', objet: dome, cumul: 0, cible: 3, echoue: true }, 'La Dissipation de Dôme échoue.', 'echec'],
      [{ sorte: 'etendu', test: 'ouvrage', porteur, objet: dague, cumul: 3, cible: 5 }, 'Ada avance son ouvrage : 3/5 DR (Dague).', 'neutre'],
      [{ sorte: 'etendu', test: 'ouvrage', porteur, objet: dague, cumul: 5, cible: 5 }, 'Ada avance son ouvrage : 5/5 DR (Dague).', 'neutre'],
      [{ sorte: 'etendu', test: 'ouvrage', porteur, objet: dague, cumul: 0, cible: 5, echoue: true }, 'Ada rate son ouvrage (Dague) : le travail repart de 0.', 'echec'],
      [{ sorte: 'etendu', test: 'scene', objet: serrure, cumul: 2, cible: 6 }, 'Serrure : DR cumulé 2 / 6.', 'neutre'],
      [{ sorte: 'etendu', test: 'scene', objet: serrure, cumul: 7, cible: 6 }, 'Serrure : réussi (DR cumulé 7 / 6).', 'neutre'],
      [{ sorte: 'etendu', test: 'scene', objet: serrure, cumul: 3, cible: 6, echoue: true }, 'Serrure : échoué (DR cumulé 3 / 6).', 'echec'],
      [{ sorte: 'etendu', test: 'degagement', objet: debris, cumul: 3, cible: 6 }, 'Débris : l’effort de l’équipage progresse (3/6 DR).', 'neutre'],
      [{ sorte: 'etendu', test: 'degagement', objet: debris, cumul: 6, cible: 6 }, 'Débris : l’effort de l’équipage progresse (6/6 DR).', 'neutre'],
      [{ sorte: 'etendu', test: 'degagement', objet: debris, cumul: 0, cible: 6, echoue: true }, 'Débris : l’effort de l’équipage échoue, il repart de 0.', 'echec'],
      [{ sorte: 'etendu', test: 'evasion', objet: remous, cumul: 4, cible: 10 }, 'Remous : évasion 4/10 DR.', 'neutre'],
      [{ sorte: 'etendu', test: 'evasion', objet: remous, cumul: 11, cible: 10 }, "Remous : le navire s'en arrache (11/10 DR).", 'neutre'],
      [{ sorte: 'etendu', test: 'evasion', objet: remous, cumul: 0, cible: 10, echoue: true }, "Remous : l'évasion échoue, elle repart de 0.", 'echec'],
      [{ sorte: 'etendu', test: 'extermination', objet: rats, cumul: 7, cible: 10 }, 'Rats : la purge avance (7/10 DR).', 'neutre'],
      [{ sorte: 'etendu', test: 'extermination', objet: rats, cumul: 10, cible: 10 }, 'Rats : la vermine est exterminée (10/10 DR).', 'neutre'],
      [{ sorte: 'etendu', test: 'extermination', objet: rats, cumul: 0, cible: 10, echoue: true }, 'Rats : la purge échoue, elle repart de 0.', 'echec'],
      [{ sorte: 'etendu', test: 'activite', objet: cartes, cumul: 2, cible: 4 }, 'Cartes : 2/4 DR.', 'neutre'],
      [{ sorte: 'etendu', test: 'activite', objet: cartes, cumul: 4, cible: 4 }, 'Cartes : achevée (4/4 DR).', 'neutre'],
      [{ sorte: 'etendu', test: 'activite', objet: cartes, cumul: 0, cible: 4, echoue: true }, 'Cartes : manquée, le cumul repart de 0.', 'echec'],
      [{ sorte: 'etendu', test: 'foyer', objet: fixtureText('Feu éteint'), cumul: 4, cible: 10 }, 'Feu éteint : le charbon se retire du foyer (4/10 DR).', 'neutre'],
      [{ sorte: 'etendu', test: 'foyer', objet: fixtureText('Feu éteint'), cumul: 11, cible: 10 }, 'Feu éteint : le foyer est vidé (11/10 DR).', 'neutre'],
      [{ sorte: 'etendu', test: 'foyer', objet: fixtureText('Feu éteint'), cumul: 0, cible: 10, echoue: true }, 'Feu éteint : le retrait du charbon échoue, il repart de 0.', 'echec'],
      [{ sorte: 'etendu', test: 'reparation', objet: mouette, cumul: 5, cible: 80 }, 'Réparation de « La Mouette » : 5/80 DR.', 'neutre'],
      [{ sorte: 'etendu', test: 'reparation', objet: mouette, cumul: 80, cible: 80 }, 'Réparation de « La Mouette » : l’ouvrage est achevé.', 'neutre'],
      [{ sorte: 'etendu', test: 'reparation', objet: mouette, cumul: 0, cible: 80, echoue: true }, 'Réparation de « La Mouette » : l’ouvrage échoue, il repart de 0.', 'echec'],
    ];
    expect(cas.map(([e]) => [redigerLEntree(e), tonDeLEntree(e)])).toEqual(cas.map(([, phrase, ton]) => [phrase, ton]));
  });

  it('la forme refuse la rupture d’un test qui ne se rompt pas, et un porteur à un test collectif', () => {
    // @ts-expect-error la Focalisation ne rompt rien au cœur LDB (LDB 46 l.133)
    const rompue: EntreeDuJournal = { sorte: 'etendu', test: 'focalisation', porteur, objet: fixtureText('Dôme'), cumul: 0, cible: 7, echoue: true };
    // @ts-expect-error la dissipation est collective : un test d'équipe ne porte pas de meneur (LDB 46 l.163)
    const menee: EntreeDuJournal = { sorte: 'etendu', test: 'dissipation', porteur, objet: fixtureText('Dôme'), cumul: 2, cible: 3, echoue: true };
    // @ts-expect-error la chirurgie n'est un Test étendu qu'au cœur LDB, où son cumul ne se rompt pas (LDB 10 l.182 ; CRB 038 l.88)
    const passeRompue: EntreeDuJournal = { sorte: 'etendu', test: 'chirurgie', porteur, objet: fixtureText('Kurt'), cumul: 0, cible: 7, echoue: true };
    // @ts-expect-error le Test de scène est collectif : il ne porte pas de meneur (LDB 12 l.174)
    const sceneMenee: EntreeDuJournal = { sorte: 'etendu', test: 'scene', porteur, objet: fixtureText('Serrure'), cumul: 2, cible: 6 };
    expect([rompue, menee, passeRompue, sceneMenee]).toHaveLength(4);
  });
});

describe('le journal rédige un tirage d’Incantation Imparfaite ou de Colère des dieux (#4574)', () => {
  const cataloguePour = (vdm: boolean) => {
    const livre = livreDe(catalogueDuProcessus());
    return catalogueDeTest({ ...livre, regles: { ...livre.regles, 'magie-vdm-incantation': vdm } });
  };
  const LDB = cataloguePour(false);
  const VDM = cataloguePour(true);
  /** La ligne du tirage que le moteur rend pour ce dé posé. */
  const ligne = (...args: Parameters<typeof tirerAuDe>): string | null => redigerLEntree({ sorte: 'fiasco', tirage: tirerAuDe(...args).tirage });

  it('chaque gravité dit sa table, son jet et sa rangée (LDB 46 l.34-83 ; LDB 40 l.46, l.52-86)', () => {
    expect(ligne('mineure', 7, LDB)).toBe('Incantation Imparfaite Mineure (7) : Lait caillé');
    expect(ligne('majeure', 12, LDB)).toBe('Incantation Imparfaite Majeure (12) : Choc aethyrique');
    expect(ligne('colere', 7, LDB, { peche: 1 })).toBe('Colère des dieux (17) : Prouvez votre dévotion');
  });

  it('la rangée dite est celle de la table du jet, quelle que soit la règle en vigueur (VDM 10 l.218-267)', () => {
    const vdm = rollMiscast('majeure', 0, undefined, { tableId: 'miscast-majeure-vdm', roll: 12 }, LDB).tirage;
    expect(redigerLEntree({ sorte: 'fiasco', tirage: vdm })).toBe('Incantation Imparfaite Majeure (12) : Marche de la mort');
    const ldb = rollMiscast('majeure', 0, undefined, { tableId: 'miscast-majeure', roll: 12 }, VDM).tirage;
    expect(redigerLEntree({ sorte: 'fiasco', tirage: ldb })).toBe('Incantation Imparfaite Majeure (12) : Choc aethyrique');
  });

  it('un tirage est au ton neutre, et une rangée que le Codex ne connaît pas lève en la nommant (#3065)', () => {
    const orpheline: EntreeDuJournal = { sorte: 'fiasco', tirage: { gravite: 'mineure', jet: 7, rangee: { category: 'imparfaiteRows', id: 'rangee-supprimee' } } };
    expect(tonDeLEntree(orpheline)).toBe('neutre');
    expect(() => redigerLEntree(orpheline)).toThrow('rangee-supprimee');
  });

  it('la forme refuse une gravité hors vocabulaire, une rangée sans sa table, une chaîne en entrée rédigée', () => {
    // @ts-expect-error une gravité hors du vocabulaire fermé
    const gravite: TirageDeFiasco = { gravite: 'critique', jet: 7, rangee: { category: 'imparfaiteRows', id: 'mineure-lait-caille' } };
    // @ts-expect-error une rangée se désigne dans sa catégorie Codex, jamais par son seul id
    const rangee: TirageDeFiasco = { gravite: 'mineure', jet: 7, rangee: 'mineure-lait-caille' };
    // @ts-expect-error une phrase composée ne se pose pas sur une entrée `fiasco`
    const phrase: EntreeDuJournal = { sorte: 'fiasco', tirage: 'Incantation Imparfaite Mineure (7) : Lait caillé' };
    expect([gravite, rangee, phrase]).toHaveLength(3);
  });
});

describe('le journal rédige les suites d’une plaie (#4574, CRB 038 l.31)', () => {
  it.each([
    ['infectee', 'Elsa contracte une Infection de plaie.'],
    ['pansee', 'Elsa a reçu des soins pour sa plaie ouverte.'],
    ['traitee', 'Elsa guérit d’une Infection de plaie.'],
    ['persiste', 'L’infection de la plaie persiste.'],
  ] as const)('conserve la rédaction et le ton pour %s', (issue, phrase) => {
    const entree: EntreeDuJournal = { sorte: 'plaie', issue, nom: fixtureText('Elsa') };
    expect(redigerLEntree(entree)).toBe(phrase);
    expect(tonDeLEntree(entree)).toBe('neutre');
  });
});

describe('le journal rédige la Blessure critique d’un combattant (#4574)', () => {
  const corpsLdb = critEntryCodexCategory('corps', 'ldb');
  const critique = (sur: Partial<CritiqueDuCombattant> = {}): EntreeDuJournal =>
    ({ sorte: 'critique', critique: { localisation: 'corps', rangee: { category: corpsLdb, id: 'coup-bas' }, mortelle: false, ...sur } });

  it('chaque forme dit sa Localisation, sa rangée et sa létalité, ponctuée une fois (LDB 18 l.53 ; AA 45 l.11)', () => {
    expect(redigerLEntree(critique())).toBe('Blessure critique (Corps) — Coup bas.');
    expect(redigerLEntree(critique({ mortelle: true }))).toBe('Blessure critique (Corps) — Coup bas — MORT !');
    expect(redigerLEntree(critique({ rangee: { category: corpsLdb, id: 'rien-qu-une-egratignure' } }))).toBe("Blessure critique (Corps) — Rien qu'une égratignure !");
    expect(redigerLEntree(critique({ localisation: 'brasG', forme: 'quadrupede' }))).toBe('Blessure critique (Membre antérieur gauche) — Coup bas.');
    expect(tonDeLEntree(critique())).toBe('neutre');
  });

  it('la rangée tirée se dit par son libellé au Codex, dans la table du jeu qui l’a résolue', () => {
    const cible = combattantDeTest({ id: 'c', label: 'Cible' });
    const rangees = critTableRows('aa', 'corps');
    const derniere = rangees[rangees.length - 1];
    const aa = resolveCritique('aa', cible, 'corps', { forcedRoll: derniere.min });
    expect(redigerLEntree({ sorte: 'critique', critique: aa.critique })).toBe(`Blessure critique (Corps) — ${derniere.label} — MORT !`);
  });

  it('une seule source : la létalité dite est celle du tirage, même si la donnée change après', () => {
    const livre = livreDe(catalogueDuProcessus());
    const docCorps = critiqueDoc('ldb', 'corps', catalogueDuProcessus());
    const premiere = critTableRows('ldb', 'corps')[0];
    expect(premiere.lethal, 'la première rangée du Corps n’est pas mortelle dans la donnée livrée').toBeFalsy();
    const mortelle = catalogueDeTest({ ...livre, 'criticals.json': (livre['criticals.json'] ?? []).map((d) =>
      d.id === docCorps.id ? { ...d, entries: d.entries.map((e) => (e.id === premiere.id ? { ...e, lethal: true } : e)) } : d) });
    const tire = resolveCritique('ldb', combattantDeTest({ id: 'c', label: 'Cible' }), 'corps', { forcedRoll: premiere.min }, mortelle);
    expect(redigerLEntree({ sorte: 'critique', critique: tire.critique })).toBe(`Blessure critique (Corps) — ${premiere.label} — MORT !`);
  });

  it('la forme refuse une rangée sans sa table et une phrase à la place de la Blessure', () => {
    // @ts-expect-error une rangée se désigne dans sa catégorie Codex, jamais par son seul id
    const rangee: CritiqueDuCombattant = { localisation: 'corps', rangee: 'rangee-de-test', mortelle: false };
    // @ts-expect-error une phrase composée ne se pose pas sur une entrée `critique`
    const phrase: EntreeDuJournal = { sorte: 'critique', critique: 'Blessure critique (Corps) — Entaille.' };
    expect([rangee, phrase]).toHaveLength(2);
  });
});

describe('le journal rédige un Critique de coque (#4574)', () => {
  const RANGEES = 'rangeesDeCritiqueDeCoque';
  const critique = (sur: Partial<CritiqueDeCoque> = {}): EntreeDuJournal =>
    ({ sorte: 'critiqueDeNavire', critique: { localisation: 'coque', rangee: { category: RANGEES, id: 'coque-abimee' }, ...sur } });
  const coque = () => inanimateCombatant({ id: 'coque', refId: 'diligence', label: 'Coque', bodyShape: 'vehicule', hull: { e: 45, woundsB: 50 } });
  const lignes = (entrees: readonly EntreeDuJournal[]): (string | null)[] => entrees.map(redigerLEntree);
  /** Les rangées de la table maritime livrée, chacune avec sa Localisation. */
  const rangeesMaritimes = rangeesDeCritiqueDeCoque(catalogueDuProcessus()).flatMap(({ document, rangee }) => (document.tables.includes('navire') ? [{ loc: document.localisation.id, rangee }] : []));

  it('chaque forme dit sa Localisation, sa rangée et l’Indice d’Éclats qui s’applique, ponctuée une fois (MDG 70 l.13/45)', () => {
    expect(redigerLEntree(critique())).toBe('Critique de véhicule (coque) : Coque abîmée.');
    expect(redigerLEntree(critique({ eclats: 4 }))).toBe('Critique de véhicule (coque) : Coque abîmée — Éclats 4.');
    expect(redigerLEntree(critique({ rangee: { category: RANGEES, id: 'au-feu-dans-la-cale' } }))).toBe('Critique de véhicule (coque) : Au feu dans la cale !');
    const { loc, rangee } = garanti(rangeesMaritimes.find((r) => r.loc !== 'coque' && !/[!?…]$/.test(r.rangee.label)), 'maritime', 'rangée hors coque sans ponctuation forte');
    expect(redigerLEntree(critique({ localisation: loc, rangee: { category: RANGEES, id: rangee.id } })))
      .toBe(`Critique de véhicule (${refLabel('localisationsDeCoque', { id: loc })}) : ${rangee.label}.`);
    expect(tonDeLEntree(critique())).toBe('neutre');
  });

  it('l’Indice d’Éclats du Critique principal est dit même sans marin exposé (MDG 70 l.13)', () => {
    const { loc, rangee } = garanti(rangeesMaritimes.find((r) => r.rangee.shrapnel), 'maritime', 'rangée à Éclats');
    const marin = combattantDeTest({ id: 'marin', label: 'Marin' });
    for (const [cas, equipage, equipageEpargne] of [['équipage vide', [], undefined], ['équipage épargné', [marin], true]] as const) {
      const tire = critiqueLu('navire', loc, rangee.min ?? null);
      const out = appliquerCritiqueDeNavire(coque(), [...equipage], tire, idsDeTest, null, { shrapnelHit: [], ...(equipageEpargne ? { equipageEpargne } : {}) });
      expect(faitsDe(out.lines).filter((f) => f.genre === 'blessures'), `${cas} : personne n’est touché`).toEqual([]);
      expect(critiquesDeNavireDe(out.lines), cas).toEqual([{ ...tire.critique, eclats: rangee.shrapnel }]);
      expect(lignes(out.lines), cas).toContain(`Critique de véhicule (${refLabel('localisationsDeCoque', { id: loc })}) : ${rangee.label} — Éclats ${rangee.shrapnel}.`);
    }
  });

  it('une seule source : la rangée dite est celle de la table de la coque au tirage', () => {
    const tire = critiqueLu('navire-fluvial', 'coque', null);
    const [premiere] = critiquesDe('navire-fluvial', 'coque').document.entries;
    expect(tire.critique.rangee).toEqual({ category: RANGEES, id: premiere.id });
    expect(redigerLEntree({ sorte: 'critiqueDeNavire', critique: tire.critique })).toContain(`(${refLabel('localisationsDeCoque', { id: 'coque' })}) : ${premiere.label}`);
  });

  it('le coup à l’Équipage se dit sur l’entrée du Critique : marin exposé, repli, station fermée (MDG 68 l.20 ; MSRC 29 l.27, l.51)', () => {
    const tete = redigerLEntree(critique());
    expect(redigerLEntree({ sorte: 'critiqueDeNavire', critique: { localisation: 'equipage', marin: fixtureText('Marin') } })).toBe('Équipage touché : Marin encaisse le coup.');
    expect(redigerLEntree(critique({ repliSansExpose: true }))).toBe(`Coup à l'Équipage qui n'atteint aucun marin : il porte sur coque. ${tete}`);
    expect(redigerLEntree(critique({ stationsFermees: ['cale'] })))
      .toBe(`${tete} Coup à l'Équipage sur ${refLabel('stations', { id: 'cale' })}, que ce véhicule n'a pas : personne n'est touché.`);
  });

  it('la forme refuse une rangée sans sa table et une phrase à la place du Critique', () => {
    // @ts-expect-error le marin exposé ne porte aucune rangée : rien n'est résolu sur la coque (MDG 68 l.20)
    const marinEtRangee: CritiqueDuNavire = { localisation: 'equipage', marin: fixtureText('Marin'), rangee: { category: RANGEES, id: 'rangee-de-test' } };
    // @ts-expect-error un Critique de coque ne nomme aucun marin
    const coqueEtMarin: CritiqueDuNavire = { localisation: 'coque', rangee: { category: RANGEES, id: 'rangee-de-test' }, marin: fixtureText('Marin') };
    expect([marinEtRangee, coqueEtMarin]).toHaveLength(2);
    // @ts-expect-error une rangée se désigne dans sa catégorie Codex, jamais par son seul id
    const rangee: CritiqueDuNavire = { localisation: 'coque', rangee: 'rangee-de-test' };
    // @ts-expect-error une phrase composée ne se pose pas sur une entrée `critiqueDeNavire`
    const phrase: EntreeDuJournal = { sorte: 'critiqueDeNavire', critique: 'Critique de véhicule (coque) : Coque abîmée.' };
    expect([rangee, phrase]).toHaveLength(2);
  });
});

describe('le journal rédige un Critique de Structure (#4574)', () => {
  const critique = (sur: Partial<CritiqueDeStructure> = {}): EntreeDuJournal =>
    ({ sorte: 'critiqueDeStructure', critique: { rangee: { category: CATEGORIE_DES_CRITIQUES_DE_STRUCTURE, id: 'secouee' }, ...sur } });

  it('chaque forme dit sa rangée, Triviale ou Effondrement, ponctuée une fois (AA 77 l.24-35)', () => {
    expect(redigerLEntree(critique())).toBe('Critique de Structure : Secouée.');
    expect(redigerLEntree(critique({ triviale: true }))).toBe('Critique de Structure : Secouée (Triviale).');
    expect(redigerLEntree(critique({ effondree: true }))).toBe('Critique de Structure : Secouée — Effondrement !');
    expect(tonDeLEntree(critique())).toBe('neutre');
  });

  it('chaque rangée de la table livrée se dit par son libellé, au tirage', () => {
    const cat = catalogueDuProcessus();
    const lignes = tableDesCritiquesDeStructure(cat).map((r) => redigerLEntree({ sorte: 'critiqueDeStructure', critique: lireCritiqueDeStructure(r.min, cat).critique }));
    expect(lignes).toEqual(tableDesCritiquesDeStructure(cat).map((r) => `Critique de Structure : ${r.label}${r.blessures === 'triviale' ? ' (Triviale).' : r.blessures === 'detruite' ? ' — Effondrement !' : '.'}`));
  });

  it('la forme refuse une rangée sans sa table et une phrase à la place du Critique', () => {
    // @ts-expect-error une rangée se désigne dans sa catégorie Codex, jamais par son seul id
    const rangee: CritiqueDeStructure = { rangee: 'secouee' };
    // @ts-expect-error une phrase composée ne se pose pas sur une entrée `critiqueDeStructure`
    const phrase: EntreeDuJournal = { sorte: 'critiqueDeStructure', critique: 'Critique de Structure : Secouée.' };
    expect([rangee, phrase]).toHaveLength(2);
  });
});

describe('le journal rédige l’Effondrement d’une Structure et la chute de sa passerelle (#4574)', () => {
  it('chaque forme se dit sur le nom gelé de l’entrée (AA 77 l.33-35)', () => {
    const effondrement: EntreeDuJournal = { sorte: 'effondrementDeStructure', structure: fixtureText('La palissade') };
    const chute: EntreeDuJournal = { sorte: 'chuteDeLaPasserelle', nom: fixtureText('Gustav'), sansSurface: false, enVol: false };
    const chuteSansSurface: EntreeDuJournal = { sorte: 'chuteDeLaPasserelle', nom: fixtureText('Gustav'), sansSurface: true, enVol: false };
    const pose: EntreeDuJournal = { sorte: 'chuteDeLaPasserelle', nom: fixtureText('Gustav'), sansSurface: false, enVol: true };
    expect(redigerLEntree(effondrement)).toBe("La palissade s'effondre — une brèche s'ouvre.");
    expect(redigerLEntree(chute)).toBe("La passerelle s'effondre sous Gustav.");
    expect(redigerLEntree(chuteSansSurface)).toBe("La passerelle s'effondre sous Gustav : rien de praticable dessous où se recevoir.");
    expect(redigerLEntree(pose)).toBe("La passerelle s'effondre sous Gustav, qui la quitte en volant.");
    expect([effondrement, chute, chuteSansSurface, pose].map(tonDeLEntree)).toEqual(['neutre', 'neutre', 'neutre', 'neutre']);
  });

  it('la forme refuse une phrase à la place du nom et une chute qui tait sa surface', () => {
    // @ts-expect-error une phrase composée ne se pose pas sur une entrée `effondrementDeStructure`
    const phrase: EntreeDuJournal = { sorte: 'effondrementDeStructure', texte: "La palissade s'effondre — une brèche s'ouvre." };
    // @ts-expect-error le nom d'une Structure est le nom que le groupe en connaît (`PlayerText`), jamais une chaîne nue
    const nu: EntreeDuJournal = { sorte: 'effondrementDeStructure', structure: 'La palissade' };
    // @ts-expect-error une chute de passerelle dit si une surface l'arrête
    const tue: EntreeDuJournal = { sorte: 'chuteDeLaPasserelle', nom: fixtureText('Gustav') };
    expect([phrase, nu, tue]).toHaveLength(3);
  });
});

describe('le journal rédige la pose et la dissipation d’une zone de bataille (#6926 ; LDB 85 l.329)', () => {
  it('C11 : chaque issue, sa phrase et son ton', () => {
    const zone = (libelle: string) => ({ libelle: fixtureText(libelle) });
    const entrees: EntreeDuJournal[] = [
      { sorte: 'zone', zone: zone('Fumée'), issue: 'posee', duree: { rounds: 4 }, bloqueLaVue: true },
      { sorte: 'zone', zone: zone('Mur (fixture)'), issue: 'posee', duree: { rounds: 3 } },
      { sorte: 'zone', zone: zone('Mur (fixture)'), issue: 'dissipee' },
    ];
    expect(entrees.map((e) => [redigerLEntree(e), tonDeLEntree(e)])).toEqual([
      ['Fumée : la zone persiste 4 Rounds — Lignes de vue bloquées.', 'neutre'],
      ['Mur (fixture) : la zone persiste 3 Rounds.', 'neutre'],
      ['Mur (fixture) se dissipe.', 'neutre'],
    ]);
  });
});

describe('le journal rédige les lignes de grappin (MSRC 43 l.68-70 ; EDO 80 l.17)', () => {
  it('chaque fait se dit sur les noms gelés de l’entrée, la coque retenue avec la raison de son refus', () => {
    const grappin = (fait: Extract<EntreeDuJournal, { sorte: 'grappin' }>['fait']): EntreeDuJournal => ({ sorte: 'grappin', fait });
    const barge = nomDe(combattantDeTest({ id: 'mouette', label: 'La Mouette' }));
    const entrees = [
      grappin({ genre: 'tient', nom: fixtureText('Pirate') }),
      grappin({ genre: 'halage', coque: barge, rangees: 2 }),
      grappin({ genre: 'retenue', coque: barge, refus: 'echouage' }),
      grappin({ genre: 'reunies', coque: barge }),
      grappin({ genre: 'rompue', nom: fixtureText('Ligne de grappin (Pirate)') }),
      grappin({ genre: 'echappee' }),
    ];
    expect(entrees.map(redigerLEntree)).toEqual([
      t('grappins.tientSaLigne', { name: 'Pirate' }),
      t('grappins.halage', { ship: barge, n: 2 }),
      t('grappins.halageRetenu', { ship: barge, raison: humanizeRefus({ motif: 'pose', pose: 'echouage', navire: barge }) }),
      t('grappins.reunies', { ship: barge }),
      t('grappins.rompue', { name: 'Ligne de grappin (Pirate)' }),
      t('grappins.echappee'),
    ]);
    expect(new Set(entrees.map(tonDeLEntree))).toEqual(new Set(['neutre']));
  });
});

describe('les faits du tour au journal (MyEdO/game#5585)', () => {
  const camp = { id: 'c', nom: 'Couronne rouge de Grünburg' };
  const tour = (fait: Extract<EntreeDuJournal, { sorte: 'tour' }>['fait']): EntreeDuJournal => ({ sorte: 'tour', fait });

  it('le départ nomme son mode et dit le jour d’arrivée attendu par le formateur de date de l’en-tête, sans redire l’ordre (MyEdO/game#5894)', () => {
    const arrivee = 4 * 1440 + 480;
    const phrase = redigerLEntree(tour({ numero: 10, genre: 'depart', compagnie: camp, vers: { id: 'k', nom: 'Kemperbad' }, mode: { id: 'barge-fluviale', nom: 'Barge fluviale' }, arrivee, origine: 0 }));
    expect(phrase).toBe(`Couronne rouge de Grünburg se met en route (barge fluviale) ; arrivée attendue le ${jourImperial(toDate(arrivee))}.`);
    expect(phrase).toMatch(/attendue le \d+ \S+ \d+ CI\.$/);
  });

  it('l’ordre de l’IA se rédige par le gabarit de son but et nomme sa cible ; sans but, par celui de sa marche (MyEdO/game#5956)', () => {
    const altdorf = { id: 'a', nom: 'Altdorf' };
    const ordre = { numero: 2, genre: 'ordre', compagnie: camp, vers: { id: 'w', nom: 'Walfen' } } as const;
    expect(redigerLEntree(tour({ ...ordre, but: 'defendre', cible: altdorf }))).toBe('Tour 2 : Couronne rouge de Grünburg entend défendre Altdorf.');
    expect(redigerLEntree(tour({ ...ordre, but: 'conquerir', cible: altdorf }))).toBe('Tour 2 : Couronne rouge de Grünburg entend conquérir Altdorf.');
    expect(redigerLEntree(tour({ ...ordre, but: 'chasser', cible: altdorf }))).toBe('Tour 2 : Couronne rouge de Grünburg donne la chasse à l’ennemi jusqu’à Altdorf.');
    expect(redigerLEntree(tour(ordre))).toBe('Tour 2 : Couronne rouge de Grünburg marche sur Walfen.');
  });

  it('la rumeur d’une compagnie se rédige sous son nom, et nomme qui la lui a dite (MyEdO/game#7128)', () => {
    const fait = { numero: 3, genre: 'rumeur', compagnie: camp, sujet: { site: { id: 'r', nom: 'Ruines' } } } as const;
    expect(redigerLEntree(tour(fait))).toBe('Couronne rouge de Grünburg entend dire : des ruines que nul n’aurait encore vidées : Ruines.');
    expect(redigerLEntree(tour({ ...fait, de: { id: 'd', nom: 'Défricheurs' } }))).toBe('Couronne rouge de Grünburg apprend de Défricheurs : des ruines que nul n’aurait encore vidées : Ruines.');
  });

  it('la mort d’un membre nomme le mort et sa compagnie (MyEdO/game#5959)', () => {
    expect(redigerLEntree(tour({ numero: 3, genre: 'mort', compagnie: camp, heros: { id: 'h', nom: 'Hanna Vogt' } }))).toBe('Hanna Vogt, de Couronne rouge de Grünburg, meurt.');
  });

  it('chaque « de {lieu} » élide devant une voyelle ; la rencontre en route se date du jour de son croisement (MyEdO/game#5898)', () => {
    const route = [{ id: 'a', nom: 'Altdorf' }, { id: 'o', nom: 'Onling' }] as const;
    const camps = [[{ id: 'l', nom: 'Les Loups' }], [{ id: 'u', nom: 'La meute' }]] as const;
    const minute = 2 * 1440 + 300;
    expect(redigerLEntree(tour({ numero: 1, genre: 'rencontre', route, idDeRoute: 'altdorf-onling', minute, camps }))).toBe(`Sur la route d’Altdorf à Onling, le ${jourImperial(toDate(minute))}, les Loups rencontrent la meute.`);
    expect(redigerLEntree(tour({ numero: 1, genre: 'issue', route, vainqueurs: null, origine: 0 }))).toBe('Sur la route d’Altdorf à Onling, la rencontre reste sans issue.');
    expect(redigerLEntree(tour({ numero: 1, genre: 'issue', route: [route[1], { id: 'k', nom: 'Kemperbad' }], vainqueurs: camps[0], origine: 0 }))).toBe('Sur la route d’Onling à Kemperbad, les Loups l’emportent.');
  });

  it('le bras de fer accorde ses verbes au nombre de compagnies de chaque camp, le perdant cède la place (MyEdO/game#7191)', () => {
    const lieu = { id: 'k', nom: 'Kemperbad' };
    const loups = [{ id: 'l', nom: 'Les Loups' }, { id: 'r', nom: 'Les Renards' }];
    const ours = [{ id: 'u', nom: 'La meute' }];
    const brasDeFer = (camps: readonly [typeof loups, typeof ours], vainqueurs: typeof loups | null) =>
      redigerLEntree(tour({ numero: 1, genre: 'bras-de-fer', lieu, camps, dr: [2, -1], vainqueurs }));
    expect(brasDeFer([loups, ours], loups)).toBe('À Kemperbad, les Loups et les Renards toisent la meute (DR 2 contre DR -1) : la meute cède la place.');
    expect(brasDeFer([loups, ours], ours)).toBe('À Kemperbad, les Loups et les Renards toisent la meute (DR 2 contre DR -1) : les Loups et les Renards cèdent la place.');
    expect(brasDeFer([ours, loups], ours)).toBe('À Kemperbad, la meute toise les Loups et les Renards (DR 2 contre DR -1) : les Loups et les Renards cèdent la place.');
    expect(brasDeFer([loups, ours], null)).toBe('À Kemperbad, les Loups et les Renards toisent la meute (DR 2 contre DR -1) : aucun ne cède.');
  });

  it('la rencontre et sa victoire accordent leur verbe au nombre de compagnies du camp sujet, au lieu comme en route (MyEdO/game#7191)', () => {
    const lieu = { id: 'k', nom: 'Kemperbad' };
    const route = [{ id: 'a', nom: 'Altdorf' }, { id: 'o', nom: 'Onling' }] as const;
    const loups = [{ id: 'l', nom: 'Les Loups' }, { id: 'r', nom: 'Les Renards' }];
    const ours = [{ id: 'u', nom: 'La meute' }];
    const minute = 2 * 1440 + 300;
    const le = `le ${jourImperial(toDate(minute))}`;
    expect(redigerLEntree(tour({ numero: 1, genre: 'rencontre', lieu, minute, camps: [loups, ours] }))).toBe(`À Kemperbad, ${le}, les Loups et les Renards rencontrent la meute.`);
    expect(redigerLEntree(tour({ numero: 1, genre: 'rencontre', lieu, minute, camps: [ours, loups] }))).toBe(`À Kemperbad, ${le}, la meute rencontre les Loups et les Renards.`);
    expect(redigerLEntree(tour({ numero: 1, genre: 'rencontre', route, idDeRoute: 'altdorf-onling', minute, camps: [loups, ours] }))).toBe(`Sur la route d’Altdorf à Onling, ${le}, les Loups et les Renards rencontrent la meute.`);
    expect(redigerLEntree(tour({ numero: 1, genre: 'issue', lieu, vainqueurs: loups, origine: 0 }))).toBe('À Kemperbad, les Loups et les Renards l’emportent.');
    expect(redigerLEntree(tour({ numero: 1, genre: 'issue', route, vainqueurs: loups, origine: 0 }))).toBe('Sur la route d’Altdorf à Onling, les Loups et les Renards l’emportent.');
  });
});

describe('le journal rédige l’entrée dans une Psychologie (#5876)', () => {
  const tombe = (source: SourceDuFait) => redigerLEntree(entreeDeFait({ id: 'h', label: 'H' }, { genre: 'psychologie', cible: 'h', camp: 'groupe', id: 'frenesie', valeur: 1 }, source));
  const geste = { kind: 'action', id: 'frenesie' } as const;

  it('la source se dit entre parenthèses par le libellé que la donnée lui donne, jamais par le nom de son entité', () => {
    const psych = refLabel('psychologies', { id: 'frenesie' });
    expect(tombe({ entite: geste })).toBe(t('op.debutDePsychologie', { name: 'H', psych, src: '' }));
    expect(tombe({ entite: geste, libelle: fixtureText('Source de la fixture') })).toBe(t('op.debutDePsychologie', { name: 'H', psych, src: ' (Source de la fixture)' }));
  });
});

describe('le journal rédige le Trait psychologique accordé envers un individu, et le trauma des cauchemars (#6840 ; ADE II 31 l.5, ADE II 32 l.5 ; VDM 63 l.78 ; LDB 21 l.95)', () => {
  const sur = { cible: 'h', camp: 'groupe' } as const;
  const animosite = refLabel('psychologies', { id: 'animosite' });
  it.each<[string, FaitApplique, string]>([
    ['envers un Groupe, que la donnée nomme', { genre: 'effet', ...sur, op: { op: 'grantPsychTrait', psychType: { id: 'animosite' }, target: { id: 'skaven' } }, valeur: 1 },
      `Cobaye gagne l'état psychologique ${animosite} (${refLabel('groups', { id: 'skaven' })}) (Source du banc).`],
    ['envers un individu, nommé à la naissance du fait', { genre: 'effet', ...sur, op: { op: 'grantPsychTrait', psychType: { id: 'animosite' }, target: { personnage: 'p' } }, valeur: 1, envers: { id: 'p', nom: 'Grogne' } },
      `Cobaye gagne l'état psychologique ${animosite} envers Grogne (Source du banc).`],
    ['les cauchemars', { genre: 'psychologie', ...sur, trauma: 'cauchemars', valeur: 1 },
      'Cobaye est marqué par un trauma : des cauchemars le hanteront chaque nuit (Source du banc).'],
  ])('%s', (_cas, f, texte) => {
    expect(redigerLEntree(entreeDeFait(heros(), f, { libelle: fixtureText('Source du banc') }))).toBe(texte);
  });
});

describe('le journal rédige le repas du Talent (LDB 10 l.860, l.911)', () => {
  it.each([
    [true, [], 'Hans trouve de quoi manger, sans entamer les rations.'],
    [true, ['Bert', 'Carl'], 'Hans trouve de quoi manger, et nourrit Bert et Carl, sans entamer les rations.'],
    [false, ['Bert'], 'Hans nourrit Bert, sans entamer les rations.'],
  ])('porteur nourri %s, siens %j', (nourri, siens, texte) => {
    expect(redigerLEntree({ sorte: 'repasDuTalent', porteur: fixtureText('Hans'), nourri, siens: siens.map((n) => fixtureText(n)) })).toBe(texte);
  });
});

describe('le journal rédige la Faveur par son issue, le Niveau de carrière perdu et le Standing par leur raison (LDB 23 l.33, l.137-149 ; CRB 048 l.19-25, l.206)', () => {
  const faveur = { sorte: 'faveur', nom: fixtureText('Cobaye'), niveau: 'majeure', owedTo: fixtureText('un noble') } as const;
  const sur = { cible: 'h', camp: 'groupe' } as const;
  it.each<[string, EntreeDuJournal, string]>([
    ['contractée', { ...faveur, issue: 'contractee' }, 'Cobaye contracte une Faveur majeure envers un noble.'],
    ['acquise', { ...faveur, issue: 'acquise' }, 'Cobaye gagne une Faveur majeure d’un noble.'],
    ['avancée', { ...faveur, issue: 'avancee', progress: 1, required: 2 }, 'Cobaye avance l’acquittement de sa Faveur majeure envers un noble (1/2 Activités consécutives).'],
    ['acquittée', { ...faveur, issue: 'acquittee' }, 'Cobaye s’acquitte de sa Faveur majeure envers un noble.'],
    ['rabaissée', { ...faveur, issue: 'rabaissee' }, 'La Faveur de Cobaye envers un noble descend au niveau majeure.'],
    ['rompue', { ...faveur, issue: 'rompue' }, 'Cobaye rompt sa Faveur majeure envers un noble.'],
    ['rompue au prix d’un Échelon', { ...faveur, issue: 'rompue', statut: { tier: 'argent', standing: 2 } },
      'Cobaye rompt sa Faveur majeure envers un noble — nul ne se fie à un parjure : Statut réduit à Argent 2.'],
    ['Niveau perdu sans Revenus', entreeDeFait(heros(), { genre: 'niveauDeCarriere', ...sur, valeur: -1, niveau: 2, raison: 'sansRevenus' }),
      'Cobaye a négligé ses responsabilités (pas de Revenus) : retour au Niveau 2 de sa Carrière.'],
    ['Niveau perdu aux devoirs du rang', entreeDeFait(heros(), { genre: 'niveauDeCarriere', ...sur, valeur: -1, niveau: 3, raison: 'chargesDuPouvoir' }),
      'Cobaye a négligé les devoirs de son rang : retour au Niveau 3 de sa Carrière.'],
    ['Niveau perdu au parjure', entreeDeFait(heros(), { genre: 'niveauDeCarriere', ...sur, valeur: -1, niveau: 0, raison: 'parjure' }),
      'Cobaye : la rumeur de sa perfidie se répand, retour au Niveau 0 de sa Carrière.'],
    ['Standing perdu aux devoirs du rang', entreeDeFait(heros(), { genre: 'standing', ...sur, valeur: -1, statut: { tier: 'bronze', standing: 1 }, raison: 'chargesDuPouvoir' }),
      'Cobaye a négligé les devoirs de son rang : un Standing perdu pour de bon (Bronze 1).'],
    ['Standing rendu par les Revenus', entreeDeFait(heros(), { genre: 'standing', ...sur, valeur: 1, statut: { tier: 'bronze', standing: 2 }, raison: 'revenus' }),
      'Cobaye regagne un Standing perdu aux devoirs de son rang (Bronze 2).'],
  ])('%s', (_cas, e, texte) => {
    expect(redigerLEntree(e)).toBe(texte);
  });
});

describe('le journal rédige une désignation, chose par chose (LDB 09 l.34-44 ; LDB 46 l.116 ; VDM 63 l.78)', () => {
  const sur = { cible: 'h', camp: 'groupe' } as const;
  it.each<[string, FaitApplique, string]>([
    ['l’emplacement de Compétence', { genre: 'designation', ...sur, valeur: 0, designe: { quoi: 'creneau', competence: { id: 'athletisme' } } },
      "Cobaye : « Athlétisme » devient le choix de carrière de l'emplacement."],
    ['l’emplacement de Talent', { genre: 'designation', ...sur, valeur: 0, designe: { quoi: 'creneau', talent: { id: 'beni' } } },
      "Cobaye : « Béni » devient le choix de carrière de l'emplacement."],
    ['le composant lié', { genre: 'designation', ...sur, valeur: 0, designe: { quoi: 'composant', objet: { id: 'composant-du-banc', nom: fixtureText('Racine du banc') }, sort: { id: 'flechette' } } },
      'Cobaye lie Racine du banc à Fléchette.'],
    ['le Sort copié', { genre: 'designation', ...sur, valeur: 0, designe: { quoi: 'copie', objet: { id: 'livre-du-banc', nom: fixtureText('Livre du banc') }, sort: { id: 'flechette' } } },
      'Cobaye copie Fléchette dans Livre du banc.'],
    ['la personne', { genre: 'designation', ...sur, valeur: 0, designe: { quoi: 'personne', personne: { id: 'p', nom: 'Grogne' } } },
      'Source du banc : Grogne est la personne désignée pour Cobaye.'],
    ['le nom d’un navire', { genre: 'designation', ...sur, valeur: 0, designe: { quoi: 'nom', nom: fixtureText('La Sirène') } }, 'Cobaye s’appelle désormais « La Sirène ».'],
  ])('%s', (_cas, f, texte) => {
    expect(redigerLEntree(entreeDeFait(heros(), f, { libelle: fixtureText('Source du banc') }))).toBe(texte);
  });
});

describe('le journal rédige une progression acquise, chose par chose, et la dépense de PX signée (#6845)', () => {
  const sur = { cible: 'h', camp: 'groupe' } as const;
  const acquis = (a: Extract<FaitApplique, { genre: 'acquis' }>['acquis'], horsCarriere?: true): FaitApplique => ({ genre: 'acquis', ...sur, valeur: 1, acquis: a, ...(horsCarriere ? { horsCarriere } : {}) });
  it.each<[string, FaitApplique, string]>([
    ['la Caractéristique hors carrière', acquis({ quoi: 'caracteristique', caracteristique: { id: 'intelligence' } }, true), 'Cobaye : Intelligence +1, hors carrière.'],
    ['la Compétence', acquis({ quoi: 'competence', competence: { id: 'athletisme' } }), 'Cobaye : Athlétisme +1.'],
    ['le Talent et ses sorts au choix', acquis({ quoi: 'talent', talent: { id: 'beni' }, sortsOfferts: 2 }),
      'Cobaye : Talent Béni. 2 au choix inclus — à apprendre (Avancement).'],
    ['le Talent hors carrière', acquis({ quoi: 'talent', talent: { id: 'beni' } }, true), 'Cobaye : Talent Béni, hors carrière.'],
    ['le Talent quitté', acquis({ quoi: 'talentQuitte', talent: { id: 'beni' } }), 'Cobaye se défait du Talent Béni.'],
    ['le Sort et sa remise', acquis({ quoi: 'sort', sort: { id: 'flechette' }, remise: 100 }), 'Cobaye apprend Fléchette, remise de 100 PX — Recherche universitaire.'],
    ['le Sort inclus au Talent', acquis({ quoi: 'sort', sort: { id: 'flechette' }, inclus: true }), 'Cobaye reçoit Fléchette (inclus au Talent).'],
    ['la main secondaire', acquis({ quoi: 'main' }), 'Cobaye entraîne sa main secondaire et réduit son malus de mêlée de 1 DR.'],
    ['la maîtrise d’une arme', acquis({ quoi: 'maitrise', objet: { id: 'arme-du-banc', nom: fixtureText('Arme du banc') } }), 'Cobaye a maîtrisé Arme du banc.'],
    ['la carrière', acquis({ quoi: 'carriere', carriere: { id: 'carriere-du-banc', nom: 'Carrière du banc' }, niveau: 2 }), 'Cobaye change de métier : Carrière du banc, niveau 2.'],
    ['le passage reconnu', acquis({ quoi: 'passage', carriere: { id: 'carriere-du-banc', nom: 'Carrière du banc' }, niveau: 2 }), 'On reconnaît ce que Cobaye a fait : Carrière du banc (niv. 2), à prendre sur sa fiche.'],
    ['le palier de prothèse', acquis({ quoi: 'palier', objet: { id: 'prothese-du-banc', nom: fixtureText('Crochet du banc') }, palier: fixtureText('Palier du banc') }),
      "Cobaye s'entraîne à Crochet du banc — Palier du banc."],
    ['les PX dépensés', { genre: 'px', ...sur, valeur: -100 }, 'Cobaye dépense 100 PX (Source du banc).'],
    ['les PX gagnés', { genre: 'px', ...sur, valeur: 50 }, 'Cobaye gagne 50 PX (Source du banc).'],
  ])('%s', (_cas, f, texte) => {
    expect(redigerLEntree(entreeDeFait(heros(), f, { libelle: fixtureText('Source du banc') }))).toBe(texte);
  });
});

describe('le journal rédige l’ouvrage par son étape, le dépôt par son issue et un fait différé par son échéance (CRB 048 l.59, l.64, l.163-169 ; LDB 23 l.74, l.162-170, l.180, l.189 ; ACE 93 l.45-65)', () => {
  const sur = { cible: 'h', camp: 'groupe' } as const;
  const ouvrage = { genre: 'ouvrage', ...sur, ouvrage: { id: 'ouvrage-du-banc' } } as const;
  const label = refLabel('trappings', { id: 'ouvrage-du-banc' });
  const gravure = { ...ouvrage, ouvrage: { id: 'ouvrage-du-banc', pose: { id: 'rune-de-feu' } } } as const;
  const rune = refLabel('qualities', { id: 'rune-de-feu' });
  const depot = { genre: 'depot', ...sur, montant: 1100 } as const;
  const M = formatMoney(fromBrass(1100));
  it.each<[string, EntreeDuJournal, string]>([
    ['plan achevé', entreeDeFait(heros(), { ...ouvrage, etape: 'planifie', valeur: 1, bonus: 2 }), `Cobaye achève les plans : ${label} (+2 DR à sa Construction).`],
    ['plan manqué', entreeDeFait(heros(), { ...ouvrage, etape: 'planifie', valeur: -1 }), `Cobaye ne parvient pas à achever les plans : ${label}.`],
    ['ouvrage installé', entreeDeFait(heros(), { ...ouvrage, etape: 'engage', valeur: 1, dr: 10, metier: { id: 'metier', spec: 'forgeron' } }),
      `Cobaye installe son ouvrage : ${label} (10 DR à atteindre, ${refLabel('skills', { id: 'metier', spec: 'forgeron' })}).`],
    ['gravure installée', entreeDeFait(heros(), { ...gravure, etape: 'engage', valeur: 1, dr: 10, metier: { id: 'metier', spec: 'forgeron' } }),
      `Cobaye installe son ouvrage : ${label}, ${rune} (10 DR à atteindre, ${refLabel('skills', { id: 'metier', spec: 'forgeron' })}).`],
    ['gravure abandonnée', entreeDeFait(heros(), { ...gravure, etape: 'abandonne', valeur: -1 }), `Cobaye abandonne son ouvrage : ${label}, ${rune}.`],
    ['placement posé', entreeDeFait(heros(), { ...depot, depot: 'investir', indice: 4, valeur: 1 }), `Cobaye investit ${M} (Indice d'intérêts 4 — 4 % de gains, faillite sur ≤ 4).`],
    ['planque posée', entreeDeFait(heros(), { ...depot, depot: 'planque', valeur: 1 }), `Cobaye planque ${M} (retrait libre — découverte sur ≤ 10).`],
    ['planque dessinée sur une carte', entreeDeFait(heros(), { ...depot, depot: 'planque', valeur: 1, decouverte: 50 }), `Cobaye planque ${M} (retrait libre — découverte sur ≤ 50).`],
    ['dépôt retiré', entreeDeFait(heros(), { ...depot, depot: 'planque', valeur: 0 }), `Cobaye retire son dépôt de ${M}.`],
    ['placement perdu', entreeDeFait(heros(), { ...depot, depot: 'investir', indice: 4, valeur: -1 }), `Cobaye — la banque a fait faillite : perte de ${M} !`],
    ['planque perdue', entreeDeFait(heros(), { ...depot, depot: 'planque', valeur: -1 }), `Cobaye — la planque a été découverte : perte de ${M} !`],
    ['Mécénat perdu', entreeDeFait(heros(), { ...depot, depot: 'mecenat', valeur: -1 }), `Cobaye perd son investissement de mécène (${M}).`],
    ['argent à la clôture', { sorte: 'differe', echeance: 'cloture', fait: { genre: 'argent', ...sur, valeur: 240 }, nom: fixtureText('Cobaye') },
      `À la clôture de l’interlude : Cobaye gagne ${argentEnMots(fromBrass(240))}.`],
    ['objet au prochain interlude', { sorte: 'differe', echeance: 'prochainInterlude', fait: { genre: 'possession', ...sur, objet: { custom: fixtureText('Épée du banc') }, valeur: 1 }, nom: fixtureText('Cobaye') },
      'Au prochain interlude : Cobaye obtient Épée du banc.'],
    ['reconstitution dans 3 jours', { sorte: 'differe', echeance: { jours: 3 }, fait: { genre: 'presence', ...sur, raison: 'reconstitution', valeur: 1 }, nom: fixtureText('Cobaye') },
      'Dans 3 jours : Cobaye se reconstitue (Effet).'],
    ['appel qui attend la prochaine scène', { sorte: 'differe', echeance: 'prochaineScene', fait: { genre: 'presence', ...sur, raison: 'invocation', valeur: 1 }, nom: fixtureText('Démonette'), source: { libelle: fixtureText('Interférences') } },
      'À la prochaine scène : Démonette entre dans la rencontre, par invocation (Interférences).'],
  ])('%s', (_cas, e, texte) => {
    expect(redigerLEntree(e)).toBe(texte);
  });

  it('Mécénat posé : le Test du retrait est celui que déclare l’Activité de Mécénat du catalogue, sa Compétence à sa Difficulté (ACE 93 l.49)', () => {
    const livre = livreDe(catalogueDuProcessus());
    const source = { book: 'livre-de-base', page: 1 };
    const cat = catalogueDeTest({
      ...livre,
      'skills.json': [...(livre['skills.json'] ?? []), { id: 'competence-du-mecene', type: 'skills', label: 'Compétence du mécène', characteristic: 'intelligence', acces: 'base', specs: [], source }],
      'activities.json': [{ id: 'mecenat-de-fixture', type: 'activities', label: 'Mécénat de fixture', icon: 'scenario/opera', contexts: ['interlude'], temps: { activites: 1 }, flow: { kind: 'test', test: { skill: { id: 'competence-du-mecene' }, difficulty: 'difficile' }, reussite: { kind: 'effet', effet: { type: 'rendreLeMecenat', pct: 100 } }, echec: EMPTY_FLOW }, source }],
    });
    const ambiant = catalogueBranche();
    brancherLeCatalogue(() => cat);
    try {
      expect(redigerLEntree(entreeDeFait(heros(), { ...depot, depot: 'mecenat', valeur: 1 }))).toBe(`Cobaye sponsorise un dramaturge prometteur : ${M} (retrait par Test de Compétence du mécène ${libelleDeDifficulte('difficile', coeurDeLaPartie(cat))}).`);
    } finally {
      brancherLeCatalogue(ambiant === null ? null : () => ambiant);
    }
  });

  it('un fait différé prend le ton de son fait', () => {
    expect(tonDeLEntree({ sorte: 'differe', echeance: 'cloture', fait: { genre: 'argent', ...sur, valeur: 240 }, nom: fixtureText('Cobaye') })).toBe('reussite');
  });
});

describe('le journal rédige la sortie vivante de la rencontre, raison par raison (LDB 17 l.31 ; #215 ; #237)', () => {
  const RAISONS = { reddition: true, prise: true, destin: true, naufrage: true, firstBlood: true, repousse: true, fuite: true, finDInvocation: true, horsDuMonde: true, damnation: true, retourABord: true, poursuite: true, perche: true, parDessusBord: true } as const satisfies Record<RaisonDuRetrait, true>;
  for (const raison of Object.keys(RAISONS) as RaisonDuRetrait[]) {
    it(`${raison} : \`sortirDeLaRencontre\` émet exactement son fait, que le journal dit`, () => {
      const c = heros();
      const a: Applique = [];
      sortirDeLaRencontre(c, raison, null, a);
      expect(a.map((e) => (e.sorte === 'fait' ? e.fait : e))).toEqual([{ genre: 'presence', cible: 'h', camp: 'groupe', raison, valeur: -1 }]);
      expect(c).toMatchObject({ outOfRencontre: true, exitReason: raison });
      expect(redigerLEntree(a[0]!)).toBe(t(`journal.presence.${raison}`, { name: 'Cobaye' }));
    });
  }
});

describe('le journal rédige l’entrée dans la rencontre, raison par raison, par ce qui l’y met', () => {
  const par = (libelle: string) => ({ libelle: fixtureText(libelle) });
  it.each<[RaisonDeLEntree, SourceDuFait | undefined, string]>([
    ['invocation', par('Sort du banc'), 'Cobaye entre dans la rencontre, par invocation (Sort du banc).'],
    ['reconstitution', undefined, 'Cobaye se reconstitue (Effet).'],
    ['abordage', par('La Mouette'), 'Cobaye monte à l’abordage depuis La Mouette.'],
    ['renfort', undefined, 'Cobaye arrive en renfort.'],
    ['assailli', par('Rats du banc'), 'Un membre de l’équipage est attaqué par Rats du banc : Cobaye.'],
    ['rejoint', undefined, 'Cobaye est rattrapé et reprend le combat.'],
  ])('%s', (raison, source, texte) => {
    const e = entreeEnPresence(heros(), raison, source);
    expect(e).toEqual({ sorte: 'fait', fait: { genre: 'presence', cible: 'h', camp: 'groupe', raison, valeur: 1 }, nom: 'Cobaye', ...(source ? { source } : {}) });
    expect(redigerLEntree(e)).toBe(texte);
  });

  it('la réserve d’abordage se compte à part (MDG 79 l.62)', () => {
    expect(redigerLEntree(entreeDeCompte({ flux: 'combat', quoi: 'reserveDAbordage', navire: { id: 'n', nom: fixtureText('La Mouette') }, restant: 16 })))
      .toBe('La Mouette : 16 marins encore en réserve pour l’abordage.');
  });
});

describe('le journal rédige la mort, cause par cause (LDB 18 l.34 ; CRB 038 l.92)', () => {
  const CAUSES = {
    coup: { genre: 'coup', assaillantId: 'e' }, agonie: { genre: 'agonie' }, hemorragie: { genre: 'hemorragie' },
    maladie: { genre: 'maladie', maladieId: 'infection-mineure' }, effet: { genre: 'effet', source: { kind: 'sort', id: 'flechette' } },
    noyade: { genre: 'noyade' }, suffocation: { genre: 'suffocation' }, bannissement: { genre: 'bannissement' }, dissolution: { genre: 'dissolution' },
    captivite: { genre: 'captivite', source: { kind: 'activite', id: 'evasion' } },
  } as const satisfies { [G in CauseDuDeces['genre']]: Extract<CauseDuDeces, { genre: G }> };
  for (const [genre, cause] of Object.entries(CAUSES) as [CauseDuDeces['genre'], CauseDuDeces][]) {
    it(`${genre} : \`constaterDeces\` émet exactement le fait de mort, sourcé à l’entité de la cause, que le journal dit`, () => {
      const c = heros();
      const a: Applique = [];
      constaterDeces(c, cause, null, a);
      const entite = entiteDeLaCause(cause);
      expect(a).toEqual([{ sorte: 'fait', nom: 'Cobaye', fait: { genre: 'mort', cible: 'h', camp: 'groupe', cause: genre, valeur: -1 }, ...(entite ? { source: { entite } } : {}) }]);
      expect(c).toMatchObject({ dead: true, deces: cause });
      expect(redigerLEntree(a[0]!)).toBe(t(`journal.mort.${genre}`, { name: 'Cobaye', src: entite ? t('op.frag.source', { src: libelleDeLEntite(entite) }) : '' }));
    });
  }

  it('l’entité de la cause : la maladie, la source de l’effet, ce qui finit la captivité, rien d’autre', () => {
    expect(Object.values(CAUSES).map((cause) => entiteDeLaCause(cause))).toEqual([
      undefined, undefined, undefined, { kind: 'maladie', id: 'infection-mineure' }, { kind: 'sort', id: 'flechette' }, undefined, undefined, undefined, undefined, { kind: 'activite', id: 'evasion' },
    ]);
  });
});

describe('le journal rédige l’issue d’une maladie, issue par issue (LDB 20 l.10-14, l.166-172, l.194 ; EDOC 052 l.75)', () => {
  const sur = { cible: 'h', camp: 'groupe' } as const;
  const disease = refLabel('maladies', { id: 'infection-mineure' });
  const vers = refLabel('maladies', { id: 'blessure-purulente' });
  it.each<[string, FaitApplique, string]>([
    ['contractée', { genre: 'maladie', ...sur, id: 'infection-mineure', issue: 'contractee', valeur: 1 }, t('journal.maladie.contractee', { name: 'Cobaye', disease })],
    ['déclarée', { genre: 'maladie', ...sur, id: 'infection-mineure', issue: 'declaree', valeur: 1 }, t('journal.maladie.declaree', { name: 'Cobaye', disease })],
    ['Localisation qui s’aggrave', { genre: 'maladie', ...sur, id: 'infection-mineure', issue: 'perteLocalisee', echecs: 2, localisation: 'jambeD', valeur: 1 },
      t('journal.maladie.perteLocalisee', { name: 'Cobaye', disease, echecs: 2, localisation: locationLabel('jambeD') })],
    ['Localisation perdue', { genre: 'maladie', ...sur, id: 'infection-mineure', issue: 'perteLocalisee', echecs: 3, localisation: 'tete', perdue: true, valeur: 1 },
      t('journal.maladie.perteLocalisee.perdue', { name: 'Cobaye', disease, echecs: 3, localisation: locationLabel('tete') })],
    ['guérie', { genre: 'maladie', ...sur, id: 'infection-mineure', issue: 'guerie', valeur: -1 }, t('journal.maladie.guerie', { name: 'Cobaye', disease })],
    ['aggravée', { genre: 'maladie', ...sur, id: 'infection-mineure', issue: 'aggravee', vers: 'blessure-purulente', valeur: 1 }, t('journal.maladie.aggravee', { name: 'Cobaye', disease, vers })],
    ['muée', { genre: 'maladie', ...sur, id: 'infection-mineure', issue: 'muee', vers: 'blessure-purulente', valeur: 1 }, t('journal.maladie.muee', { name: 'Cobaye', disease, vers })],
  ])('%s', (_issue, f, texte) => {
    expect(redigerLEntree(entreeDeFait(heros(), f))).toBe(texte);
  });
});

describe('le journal rédige un score du navire, l’effectif de son équipage et une solde impayée (MDG 74 l.13, MDG 77 l.11-20 ; MDG 62 l.38)', () => {
  const coque = () => combattantDeTest({ id: 'n', label: 'La Sirène', camp: 'groupe', items: [] });
  const PAS_DE_PAIE = { id: 'pas-de-paie', nom: 'Pas de paie' };
  it.each<[string, FaitApplique, string, string]>([
    ['Moral, facteur et bande', faitDeJauge(coque(), { id: 'moral-d-equipage', nom: 'Moral d’équipage' }, -12, 63, { facteur: PAS_DE_PAIE, bande: { id: 'satisfait', nom: 'Satisfait' } }), 'La Sirène : Moral d’équipage −12 (63) (Pas de paie) — « Satisfait ».', 'echec'],
    ['Humeur de Manann en hausse', faitDeJauge(coque(), { id: 'humeur-de-manann', nom: 'Humeur de Manann' }, 4, 14), 'La Sirène : Humeur de Manann +4 (14).', 'reussite'],
    ['Salissures en hausse, une perte', faitDeJauge(coque(), 'salissures', 1, 2), 'La Sirène : Salissures +1 (niveau 2).', 'echec'],
    ['sabotage qui cesse', faitDeJauge(coque(), 'sabotage', 2, 0), 'La Sirène : sabotage des Tests d’équipage +2 DR (0).', 'reussite'],
    ['altitude perdue', faitDeJauge(coque(), 'altitude', -12, 78), 'La Sirène : altitude −12 pieds (78).', 'echec'],
    ['perte', faitDEquipage(coque(), 'perte', -2, 13, 15), 'La Sirène : l’équipage perd 2 membres (à bord 13 sur 15).', 'echec'],
    ['mort, au rôle', faitDEquipage(coque(), 'mort', -1, 14, 15, { role: { id: 'navigateur', nom: 'Navigateur' } }), 'La Sirène : 1 membre de l’équipage mort (« Navigateur ») (à bord 14 sur 15).', 'echec'],
    ['désertion', faitDEquipage(coque(), 'desertion', -3, 12, 15), 'La Sirène : 3 marins ne sont pas revenus à bord (à bord 12 sur 15).', 'echec'],
    ['tribut', faitDEquipage(coque(), 'tribut', -1, 14, 15), 'La Sirène : 1 marin livré au tribut (à bord 14 sur 15).', 'echec'],
    ['recrue, sa solde', faitDEquipage(coque(), 'recrue', 2, 15, 15, { role: { id: 'mousse', nom: 'Mousse' }, solde: 576 }), 'La Sirène : 2 recrues à l’équipage (« Mousse ») (à bord 15 sur 15) ; solde hebdomadaire 2 CO 8/–.', 'reussite'],
    ['recueilli', faitDEquipage(coque(), 'recueilli', 1, 15, 15), 'La Sirène : 1 marin recueilli sans solde jusqu’au prochain port (à bord 15 sur 15).', 'reussite'],
    ['recueilli à terme', faitDEquipage(coque(), 'recueilli', 1, 15, 15, { jusqua: 0 }), 'La Sirène : 1 marin recueilli sans solde jusqu’au Hexenstag 2512 CI (à bord 15 sur 15).', 'reussite'],
    ['engagé', faitDEquipage(coque(), 'engage', 1, 15, 15), 'La Sirène : 1 marin recueilli rejoint l’équipage pour une paie normale (à bord 15 sur 15).', 'reussite'],
    ['congédié, sa solde', faitDEquipage(coque(), 'congedie', -1, 14, 15, { role: { id: 'mousse', nom: 'Mousse' }, solde: 0 }), 'La Sirène : 1 membre débarqué (« Mousse ») (à bord 14 sur 15) ; solde hebdomadaire 0 sc.', 'echec'],
    ['ajustement', faitDEquipage(coque(), 'ajustement', 3, 15, 15), 'La Sirène : registre de l’équipage +3 (à bord 15 sur 15).', 'reussite'],
    ['solde impayée', faitDeGages(coque(), 0), 'Les gages de La Sirène ne sont pas payés.', 'neutre'],
  ])('%s', (_, fait, phrase, ton) => {
    const e = entreeDeFait(coque(), fait);
    expect(redigerLEntree(e)).toBe(phrase);
    expect(tonDeLEntree(e)).toBe(ton);
  });
});

describe('le journal rédige l’eau et la cargaison d’un porteur, le reste d’un vivre de cale et le port d’une commission (MDG 76 l.9 ; MDG 78 l.33-36, MDG 79 l.169, l.179 ; #6869)', () => {
  const coque = () => combattantDeTest({ id: 'n', label: 'La Sirène', camp: 'groupe', items: [] });
  const VIN = { id: 'vin', nom: 'Vin' };
  const CHARRETTE = { id: 'pos-1', nom: 'Charrette' };
  const tempete = { libelle: fixtureText('Tempête') };
  it.each<[string, FaitApplique, string, string]>([
    ['eau embarquée', faitDeChargement(coque(), 'eauDouce', 200, 450), 'La Sirène : +200 L d’eau douce (reste 450 L) (Tempête).', 'reussite'],
    ['eau bue', faitDeChargement(coque(), 'eauDouce', -30, 420), 'La Sirène : −30 L d’eau douce (reste 420 L) (Tempête).', 'echec'],
    ['tonneaux à sec', faitDeChargement(coque(), 'eauDouce', -20, 0), 'La Sirène : −20 L d’eau douce, les tonneaux sont à sec (Tempête).', 'echec'],
    ['lot chargé', faitDeChargement(coque(), 'cargaison', 10, 60, { objet: VIN }), 'La Sirène : +10 Enc de Vin (reste 60 Enc) (Tempête).', 'reussite'],
    ['lot perdu d’une Possession', faitDeChargement(coque(), 'cargaison', -30, 10, { objet: VIN, porteur: CHARRETTE }), 'La Sirène : −30 Enc de Vin (« Charrette ») (reste 10 Enc) (Tempête).', 'echec'],
    ['dernier lot perdu', faitDeChargement(coque(), 'cargaison', -10, 0, { objet: VIN }), 'La Sirène : −10 Enc de Vin, plus aucune cargaison (Tempête).', 'echec'],
    ['vivre de cale, son reste', faitDePossession(coque(), { trapping: 'ration', nom: fixtureText('Ration') }, -9, 3), 'La Sirène perd 9× Ration (reste 3) (Tempête).', 'echec'],
  ])('%s', (_, fait, phrase, ton) => {
    const e = entreeDeFait(coque(), fait, tempete);
    expect(redigerLEntree(e)).toBe(phrase);
    expect(tonDeLEntree(e)).toBe(ton);
  });

  it('la pose d’une commission dit le port qui l’attend', () => {
    const c = coque();
    const pose = (lieu?: { id: string; nom: string }) => entreeDeFait(c, {
      genre: 'effet', cible: c.id, camp: 'groupe', op: { op: 'commission', montant: { brass: 48_000 } }, valeur: 1, ...(lieu ? { lieu } : {}),
    }, tempete);
    expect(redigerLEntree(pose({ id: 'altdorf', nom: 'Altdorf' }))).toBe(redigerLEntree(pose())?.replace(' (Tempête).', ' — Altdorf (Tempête).'));
  });
});

describe('le journal rédige l’Amélioration installée, une réussite, et la commission livrée (MDG 56 l.5 ; MDG 79 l.179 ; #6869)', () => {
  const coque = () => combattantDeTest({ id: 'n', label: 'La Sirène', camp: 'groupe', items: [] });
  const chantier = { libelle: fixtureText('Chantier') };
  it.each<[string, FaitApplique, string, string]>([
    ['une Amélioration', faitDAmelioration(coque(), { id: 'ancre', nom: 'Ancre' }, 1), 'La Sirène : Ancre installée (Chantier).', 'reussite'],
    ['deux unités', faitDAmelioration(coque(), { id: 'cabine', nom: 'Cabine' }, 2), 'La Sirène : Cabine installée ×2 (Chantier).', 'reussite'],
    ['la commission livrée à son port', { genre: 'effet', cible: 'n', camp: 'groupe', op: { op: 'commission', montant: { brass: 48_000 } }, valeur: -1, lieu: { id: 'altdorf', nom: 'Altdorf' } },
      'La Sirène livre le colis — Altdorf (Chantier).', 'neutre'],
  ])('%s', (_, fait, phrase, ton) => {
    const e = entreeDeFait(coque(), fait, chantier);
    expect(redigerLEntree(e)).toBe(phrase);
    expect(tonDeLEntree(e)).toBe(ton);
  });
});

describe('le journal rédige l’op, l’Effet, l’événement ou l’étape resté sans objet, raison par raison, en ton neutre', () => {
  /** Un péril de la collection, quel qu'il soit : sa phrase le nomme par son libellé. */
  const PERIL = garanti(catalogueDuProcessus()['sea-perils.json']?.hazards[0], 'hazards', 'un péril en mer au catalogue');
  const psych = (id: string) => refLabel('psychologies', { id });
  const RAISONS = {
    removeCondition: [[{ op: 'removeCondition' }, t('op.sansEtatARetirer', { name: 'Cobaye' })], [{ op: 'removeCondition', etat: 'sonne' }, t('op.sansPionDEtatARetirer', { name: 'Cobaye', cond: refLabel('etats', { id: 'sonne' }) })]],
    condition: [[{ op: 'condition', etat: 'sonne' }, t('op.etatImmunise', { name: 'Cobaye', cond: refLabel('etats', { id: 'sonne' }) })],
      [{ op: 'condition', etat: 'empoisonne', magieSeule: true }, t('op.etatReserveALaMagie', { name: 'Cobaye', cond: refLabel('etats', { id: 'empoisonne' }) })]],
    removeTrait: [[{ op: 'removeTrait', trait: { id: 'amphibie' } }, t('op.sansTraitARetirer', { name: 'Cobaye', trait: refLabel('traits', { id: 'amphibie' }) })]],
    indiceMod: [[{ op: 'indiceMod', trait: { id: 'demoniaque' } }, t('op.sansIndiceAChanger', { name: 'Cobaye', trait: refLabel('traits', { id: 'demoniaque' }) })]],
    endPsych: [[{ op: 'endPsych', psych: 'peur' }, t('op.sansPsychologieAFinir', { name: 'Cobaye', psych: psych('peur') })], [{ op: 'endPsych' }, t('op.sansInstanceDePsychologie', { name: 'Cobaye' })]],
    beginPsych: [
      [{ op: 'beginPsych', psych: 'peur', immunisePar: 'frenesie' }, t('op.psychologieImmunisee', { name: 'Cobaye', psych: psych('peur'), etat: psych('frenesie') })],
      [{ op: 'beginPsych', psych: 'haine' }, t('op.sansPsychologieAPoser', { name: 'Cobaye', psych: psych('haine') })],
    ],
    transform: [[{ op: 'transform' }, t('op.dejaDansLaForme', { name: 'Cobaye' })]],
    endTransform: [[{ op: 'endTransform' }, t('op.horsDeLaForme', { name: 'Cobaye' })]],
    rollMutation: [[{ op: 'rollMutation' }, t('op.sansCorpsAMuter', { name: 'Cobaye' })]],
    removePsychTrait: [[{ op: 'removePsychTrait' }, t('op.sansPsychologieARetirer', { name: 'Cobaye' })]],
    sinMod: [[{ op: 'sinMod' }, t('op.sansPecheARetirer', { name: 'Cobaye' })]],
    freeReroll: [[{ op: 'freeReroll' }, t('op.relancesAuPlafond', { name: 'Cobaye' })]],
    oublierLesCauchemars: [[{ op: 'oublierLesCauchemars' }, t('op.sansCauchemarAOublier', { name: 'Cobaye' })]],
    penitenceAchevee: [[{ op: 'penitenceAchevee' }, t('op.sansPenitenceDue', { name: 'Cobaye' })]],
    convalescenceAbregee: [[{ op: 'convalescenceAbregee' }, t('op.sansLesionAAbreger', { name: 'Cobaye' })]],
    ranimer: [[{ op: 'ranimer' }, t('op.sansMortARanimer', { name: 'Cobaye' })]],
    cureDisease: [[{ op: 'cureDisease' }, t('op.sansMaladieAGuerir', { name: 'Cobaye' })]],
    abregerLaFracture: [[{ op: 'abregerLaFracture' }, t('op.sansFractureAAbreger', { name: 'Cobaye' })]],
    cureCriticalWound: [[{ op: 'cureCriticalWound' }, t('op.sansCritiqueAGuerir', { name: 'Cobaye' })]],
    reduceDiseaseDays: [
      [{ op: 'reduceDiseaseDays' }, t('rest.noDiseaseToBless', { name: 'Cobaye', ciblee: '', benie: '' })],
      [{ op: 'reduceDiseaseDays', ciblee: true, benie: true }, t('rest.noDiseaseToBless', { name: 'Cobaye', ciblee: t('rest.fragTargeted'), benie: t('rest.fragAlreadyBlessed') })],
    ],
    ouvrageEnCours: [
      [{ op: 'ouvrageEnCours', cause: 'aucun' }, 'Cobaye n’a aucun ouvrage en cours, sans effet.'],
      [{ op: 'ouvrageEnCours', cause: 'dejaAmeliore' }, 'Cobaye : son ouvrage en cours a déjà reçu un Sort, sans effet.'],
      [{ op: 'ouvrageEnCours', cause: 'horsDeSaCible' }, 'Cobaye : ce Sort ne vise pas son ouvrage en cours, sans effet.'],
    ],
    aideMedicale: [[{ op: 'aideMedicale' }, t('op.sansAideMedicaleAttendue', { name: 'Cobaye' })]],
    toilette: [[{ op: 'toilette' }, t('op.sansSouillure', { name: 'Cobaye' })]],
    nourrir: [
      [{ op: 'nourrir', cause: 'journeeCouverte' }, 'Cobaye a déjà mangé à sa faim aujourd’hui.'],
      [{ op: 'nourrir', cause: 'enCasDeSuite' }, 'Les en-cas ne suffisent plus à Cobaye : il lui faut un vrai repas.'],
    ],
    heal: [[{ op: 'heal' }, t('op.sansSoinAApporter', { name: 'Cobaye' })]],
    preventInfection: [[{ op: 'preventInfection' }, t('op.sansCritiqueAPanser', { name: 'Cobaye' })]],
    suppressSymptom: [[{ op: 'suppressSymptom' }, t('op.sansInfectionATraiter', { name: 'Cobaye' })]],
    augmentWeapon: [[{ op: 'augmentWeapon' }, t('op.sansArmeAEnchanter', { name: 'Cobaye' })]],
    objetPerdu: [[{ op: 'objetPerdu' }, t('op.sansObjetVise', { name: 'Cobaye' })]],
    reparerUnObjet: [[{ op: 'reparerUnObjet' }, t('op.sansObjetVise', { name: 'Cobaye' })]],
    prixFeint: [[{ op: 'prixFeint' }, t('op.sansObjetVise', { name: 'Cobaye' })]],
    horsDuMonde: [[{ op: 'horsDuMonde' }, t('op.sansObjetVise', { name: 'Cobaye' })]],
    poserLEtatDeLObjet: [[{ op: 'poserLEtatDeLObjet' }, t('op.sansObjetVise', { name: 'Cobaye' })]],
    transformerLObjet: [[{ op: 'transformerLObjet' }, t('op.sansObjetVise', { name: 'Cobaye' })]],
    prendreEnMain: [[{ op: 'prendreEnMain' }, t('op.sansObjetVise', { name: 'Cobaye' })]],
    inapercu: [[{ op: 'inapercu' }, t('op.sansObjetVise', { name: 'Cobaye' })]],
    grantTalent: [[{ op: 'grantTalent', talent: { id: 'affable' } }, t('op.talentAccorde.maximum', { name: 'Cobaye', talent: refLabel('talents', { id: 'affable' }) })]],
    suspendreLObjet: [[{ op: 'suspendreLObjet' }, t('op.rienASuspendre', { name: 'Cobaye' })]],
    effetDurable: [[{ op: 'effetDurable', objet: 'epee' }, t('op.sansObjetAEnduire', { name: 'Cobaye', objet: refLabel('trappings', { id: 'epee' }) })]],
    echecDExposition: [[{ op: 'echecDExposition', volet: 'froid' }, t('op.sansEchecDExposition', { name: 'Cobaye', volet: t('step.froid') })]],
    damageArmour: [
      [{ op: 'damageArmour' }, t('op.sansArmureAUser', { name: 'Cobaye' })],
      [{ op: 'damageArmour', loc: 'tete' }, 'Cobaye n’a plus de Point d’Armure à perdre (Tête).'],
      [{ op: 'damageArmour', loc: null }, t('op.paSansLocalisation', { name: 'Cobaye' })],
    ],
    ap: [[{ op: 'ap' }, 'Cobaye ne porte pas d’armure à renforcer.']],
    taillerLObjet: [[{ op: 'taillerLObjet' }, 'Cobaye n’a aucune armure à rajuster.']],
    suppressPsych: [[{ op: 'suppressPsych' }, t('op.sansPsychologieASuspendre', { name: 'Cobaye' })]],
    interruptFocus: [[{ op: 'interruptFocus' }, t('op.sansFocalisationAInterrompre', { name: 'Cobaye' })]],
    deitySkillMod: [[{ op: 'deitySkillMod' }, t('op.modificateurDeCompetenceDivine.sansListe', { name: 'Cobaye' })]],
    disarm: [
      [{ op: 'disarm' }, t('op.desarmementVain', { name: 'Cobaye' })],
      [{ op: 'disarm', fixee: { id: 'gantelet', nom: fixtureText('Gantelet fixé') } }, t('op.desarmementImmunise', { name: 'Cobaye', item: fixtureText('Gantelet fixé') })],
    ],
    leverLEffetDurable: [
      [{ op: 'leverLEffetDurable', effet: 'accuse-de-sorcellerie' }, t('op.sansEffetDurableALever', { name: 'Cobaye', effet: libelleDeValeur(effetDurableSchema, 'accuse-de-sorcellerie') })],
      [{ op: 'leverLEffetDurable', sort: 'garde-du-wyrd' }, t('op.sansEffetDOrigine', { name: 'Cobaye', objet: refLabel('spells', { id: 'garde-du-wyrd' }) })],
      [{ op: 'leverLEffetDurable', origine: 'epee' }, t('op.sansEffetDOrigine', { name: 'Cobaye', objet: refLabel('trappings', { id: 'epee' }) })],
    ],
    oublierLeSort: [
      [{ op: 'oublierLeSort' }, t('op.sortNonOublie', { name: 'Cobaye' })],
      [{ op: 'oublierLeSort', auHasard: true }, t('op.sortNonOublie.auHasard', { name: 'Cobaye' })],
    ],
    perdreUnAcquis: [[{ op: 'perdreUnAcquis' }, t('op.acquisAbsent', { name: 'Cobaye' })]],
    suppressTalents: [[{ op: 'suppressTalents' }, t('op.talentDuSortAbsent', { name: 'Cobaye' })]],
    deityBan: [[{ op: 'deityBan' }, 'Cobaye : le lanceur n’a aucune divinité, sans effet.']],
    gardeDesCommandements: [[{ op: 'gardeDesCommandements' }, 'Cobaye : le lanceur n’a aucune divinité, sans effet.']],
    martyr: [[{ op: 'martyr' }, t('op.martyrSansPretre', { name: 'Cobaye' })]],
    contractDisease: [
      [{ op: 'contractDisease', maladie: 'infection-mineure', cause: 'porteur' }, `Cobaye est déjà porteur d’${refLabel('maladies', { id: 'infection-mineure' })} : rien de nouveau.`],
      [{ op: 'contractDisease', maladie: 'infection-mineure', cause: 'immunise' }, `Cobaye est immunisé contre ${refLabel('maladies', { id: 'infection-mineure' })} : rien de nouveau.`],
      [{ op: 'contractDisease', maladie: 'infection-mineure', cause: 'horsDeSaCible' }, `${refLabel('maladies', { id: 'infection-mineure' })} ne touche pas Cobaye : rien de nouveau.`],
    ],
    commission: [[{ op: 'commission' }, t('eff.commissionSansPort', { label: 'Cobaye' })]],
    provisions: [[{ op: 'provisions', suivi: 'vivres' }, t('eff.provisionsSansSuivi')], [{ op: 'provisions', suivi: 'eauDouce' }, t('eff.eauSansSuivi')]],
    equipage: [
      [{ op: 'equipage', role: 'vigie' }, `Cobaye : plus aucune place à bord, ni dans la cale avant son plafond de surcharge : aucun « ${refLabel('crewRoles', { id: 'vigie' })} » de plus.`],
      [{ op: 'equipage' }, 'Cobaye : plus aucune place à bord, ni dans la cale avant son plafond de surcharge.'],
    ],
    entrerEnCarriere: [[{ op: 'entrerEnCarriere' }, t('op.carriereDejaSuivie', { name: 'Cobaye' })]],
    ouvrirLePassage: [[{ op: 'ouvrirLePassage' }, 'Cobaye n’a pas de Niveau de plus à se voir reconnaître ici.']],
    jauge: [
      [{ op: 'jauge', jauge: 'humeur-de-manann', facteur: 'vaincre-stromfels', cause: 'dejaCompte' }, `Cobaye, ${refLabel('jauges', { id: 'humeur-de-manann' })} : « Vaincre ou contrer des suivants de Stromfels » ne joue qu’une fois, sans effet.`],
      [{ op: 'jauge', jauge: 'humeur-de-manann', facteur: 'vaincre-stromfels', cause: 'depasse' }, `Cobaye, ${refLabel('jauges', { id: 'humeur-de-manann' })} : « Vaincre ou contrer des suivants de Stromfels » n’ajoute rien, un effet au moins aussi fort compte déjà.`],
      [{ op: 'jauge', jauge: 'humeur-de-manann', cause: 'nonTenue' }, `Cobaye, ${refLabel('jauges', { id: 'humeur-de-manann' })} : sans objet pour ce personnage.`],
    ],
    marcheDuPort: [
      [{ op: 'marcheDuPort', cause: 'horsPort' }, 'Cobaye : aucun port d’escale, le marché ne change pas.'],
      [{ op: 'marcheDuPort', cause: 'sansAutrePort' }, 'Cobaye : aucun autre port connu sur la carte, la rumeur ne mène nulle part.'],
    ],
    embuscadeDeRoute: [[{ op: 'embuscadeDeRoute' }, 'Route de Cobaye : aucune embuscade ne s’y tient, l’alerte reste sans suite.']],
    aLaVictoireEnRoute: [[{ op: 'aLaVictoireEnRoute' }, 'Cobaye : aucune embuscade n’a eu lieu, il n’y a rien à y gagner.']],
    perilDeMer: [[{ op: 'perilDeMer', peril: PERIL.id, evitePar: fixtureText('Talisman') }, `Cobaye évite ${PERIL.label} (Talisman).`]],
    navireHostile: [[{ op: 'navireHostile' }, 'Cobaye : le navire ne lui paraît pas une cible vulnérable, il passe son chemin.']],
    testDActivite: [[{ op: 'testDActivite' }, 'Cobaye a déjà fait ce Test aujourd’hui.']],
    retirerLIvresse: [[{ op: 'retirerLIvresse' }, 'Cobaye n’est pas sous les effets de l’alcool.']],
    consacrerLeCorps: [[{ op: 'consacrerLeCorps' }, 'Le corps de Cobaye est déjà soustrait aux Sorts.']],
  } as const satisfies { [O in Extract<RaisonSansObjet, { op: string }>['op']]: readonly (readonly [RaisonSansObjet & { op: O }, string])[] };
  const sort = (id: string) => refLabel('spells', { id });
  const MOTIFS = {
    dispenseDuTest: [[{ motif: 'dispenseDuTest', talent: 'beni' }, `Cobaye n’a pas à tenter ce Test (${refLabel('talents', { id: 'beni' })}).`]],
    sansRecuperation: [
      [{ motif: 'sansRecuperation', cause: 'instable' }, `Cobaye ne récupère aucune Blessure : ${t('rest.refus.instable')}.`],
      [{ motif: 'sansRecuperation', cause: 'soinBloque' }, `Cobaye ne récupère aucune Blessure : ${t('rest.refus.soinBloque')}.`],
      [{ motif: 'sansRecuperation', cause: 'prive' }, `Cobaye ne récupère aucune Blessure : ${t('rest.refus.prive')}.`],
    ],
    critiqueEcartee: [
      [{ motif: 'critiqueEcartee', cause: 'premiereDuJour' }, 'Cobaye ignore sa première Blessure Critique du jour.'],
      [{ motif: 'critiqueEcartee', cause: 'equipageEpargne' }, "Cobaye : le Critique vise l'Équipage, que ce voyage épargne."],
      [{ motif: 'critiqueEcartee', cause: 'sansTable' }, t('cf.coqueSansCritique', { name: 'Cobaye' })],
      [{ motif: 'critiqueEcartee', cause: 'inapplicable', rangee: 'canon-perdu', par: 'canon-detache' },
        `Cobaye : « ${refLabel('rangeesDeCritiqueDeCoque', { id: 'canon-perdu' })} » est sans objet à bord, « ${refLabel('rangeesDeCritiqueDeCoque', { id: 'canon-detache' })} » joue à la place.`],
      [{ motif: 'critiqueEcartee', cause: 'inapplicable', localisation: 'equipements', vers: 'coque' },
        `Cobaye n’a rien à la localisation ${refLabel('localisationsDeCoque', { id: 'equipements' })} : le Critique porte sur la localisation ${refLabel('localisationsDeCoque', { id: 'coque' })}.`],
      [{ motif: 'critiqueEcartee', cause: 'mortSubite' }, 'Cobaye relève de la Mort subite : la Blessure critique est écartée.'],
      [{ motif: 'critiqueEcartee', cause: 'immunite' }, t('cf.critiqueImmunite', { name: 'Cobaye' })],
      [{ motif: 'critiqueEcartee', cause: 'localisationAbsente', localisation: 'tete' }, 'Localisation absente chez Cobaye (Tête) : la Blessure critique est écartée.'],
      [{ motif: 'critiqueEcartee', cause: 'armure', localisation: 'tete' }, t('cf.critiqueIgnoreParLArmure', { name: 'Cobaye', loc: locationLabel('tete') })],
      [{ motif: 'critiqueEcartee', cause: 'armure', localisation: 'brasG', forme: 'quadrupede' }, t('cf.critiqueIgnoreParLArmure', { name: 'Cobaye', loc: locationLabel('brasG', 'quadrupede') })],
    ],
    imparfaiteAbsorbee: [
      [{ motif: 'imparfaiteAbsorbee' }, t('cf.composanteAbsorbe', { name: 'Cobaye' })],
      [{ motif: 'imparfaiteAbsorbee', par: { kind: 'talent', id: 'beni' } }, `Cobaye : ${libelleDeLEntite({ kind: 'talent', id: 'beni' })}, aucune Incantation Imparfaite.`],
    ],
    vapeurPercee: [[{ motif: 'vapeurPercee', etat: 'aveugle' }, t('cf.vapeurPercee', { name: 'Cobaye', etat: 'Aveuglé' })]],
    etatEcarte: [[{ motif: 'etatEcarte', etat: 'en-flammes', localisation: 'corps' }, t('cf.etatEcarteParLArmure', { name: 'Cobaye', loc: locationLabel('corps'), etat: 'En flammes' })]],
    immuniteAuxSorts: [[{ motif: 'immuniteAuxSorts', sort: 'flechette' }, t('cf.immuniteAuxSorts', { name: 'Cobaye', spell: sort('flechette') })]],
    priereInterdite: [[{ motif: 'priereInterdite', sort: 'flechette' }, t('cf.priereInterdite', { name: 'Cobaye', spell: sort('flechette') })]],
    sortDejoue: [[{ motif: 'sortDejoue', sort: 'flechette' }, `${sort('flechette')} échoue contre Cobaye.`]],
    sortTropCourt: [[{ motif: 'sortTropCourt', sort: 'flechette' }, `Cobaye est hors de portée : ${sort('flechette')} n’a pas pris l’option qui étend sa Portée.`]],
    contactManque: [[{ motif: 'contactManque', sort: 'flechette' }, `Le contact échoue : ${sort('flechette')} reste sans effet sur Cobaye.`]],
    sortResiste: [[{ motif: 'sortResiste', sort: 'flechette' }, `Cobaye résiste à ${sort('flechette')} (Test opposé).`]],
    sortSousLeNi: [[{ motif: 'sortSousLeNi', sort: 'flechette', dr: 3, ni: 4 }, `${sort('flechette')} n’atteint plus le NI sur Cobaye : DR 3 < NI 4 — le Sort ne l’affecte pas.`]],
    souffleSansType: [[{ motif: 'souffleSansType' }, 'Cobaye : Souffle sans Type.']],
    meteoConjuree: [
      [{ motif: 'meteoConjuree', volet: 'froid' }, t('eff.meteoConjuree', { name: 'Cobaye', what: t('eff.protectionDuFroid') })],
      [{ motif: 'meteoConjuree', volet: 'chaleur' }, t('eff.meteoConjuree', { name: 'Cobaye', what: t('rf.heat') })],
    ],
    partDeSortSeule: [[{ motif: 'partDeSortSeule' }, 'Cobaye : la part est lancée, celle de l’autre lanceur l’attend avant la fin du Round.']],
    sortRenonce: [[{ motif: 'sortRenonce' }, 'Cobaye : le lanceur y renonce, sans effet.']],
    zoneSansCible: [[{ motif: 'zoneSansCible' }, t('cf.zoneSansCible', { spell: 'Cobaye' })]],
    sortDetourne: [[{ motif: 'sortDetourne', par: nomDe(combattantDeTest({ id: 'ailred', label: 'Ailred' })) }, t('cf.sortDetourne', { spell: 'Cobaye', par: 'Ailred' })]],
    sortPartage: [[{ motif: 'sortPartage', par: nomDe(combattantDeTest({ id: 'ailred', label: 'Ailred' })) }, t('cf.sortPartage', { spell: 'Cobaye', par: 'Ailred' })]],
    sortPerdu: [[{ motif: 'sortPerdu', par: nomDe(combattantDeTest({ id: 'ailred', label: 'Ailred' })) }, t('cf.sortPerdu', { spell: 'Cobaye', par: 'Ailred' })]],
    sortDetourneSansCible: [[{ motif: 'sortDetourneSansCible', par: nomDe(combattantDeTest({ id: 'ailred', label: 'Ailred' })) }, t('cf.sortDetourneSansCible', { spell: 'Cobaye', par: 'Ailred' })]],
    zoneSansPlace: [[{ motif: 'zoneSansPlace' }, t('cf.zonePersiste', { spell: 'Cobaye' })]],
    invocationHorsRencontre: [[{ motif: 'invocationHorsRencontre' }, 'Cobaye : aucune rencontre où placer son invocation, sans effet.']],
    invocationSansCase: [[{ motif: 'invocationSansCase' }, 'Cobaye ne trouve aucune place libre pour son invocation.']],
    invocationDissipee: [[{ motif: 'invocationDissipee', invoque: 'Jack des Cendres' }, 'Cobaye : Jack des Cendres a disparu, son temps écoulé avant que le groupe ne se remette en route.']],
    voixCouverte: [[{ motif: 'voixCouverte', orateur: fixtureText('Mage du banc') }, 'Cobaye n’entend pas Mage du banc dans le bruit.']],
    invocationSansRenfort: [[{ motif: 'invocationSansRenfort', invoque: 'Racketteur' }, 'Cobaye appelle : Racketteur. Personne ne vient.']],
    surpriseDejouee: [[{ motif: 'surpriseDejouee', objet: fixtureText('Crâne du banc') }, 'Cobaye n’est pas pris par surprise : Crâne du banc donne l’alerte.']],
    graveurPrevenu: [
      [{ motif: 'graveurPrevenu', objet: fixtureText('Relique du banc') }, t('sansObjet.graveurPrevenu', { name: 'Cobaye', objet: 'Relique du banc', phrase: '' })],
    ],
    intrusSignale: [[{ motif: 'intrusSignale', objet: fixtureText('Relique du banc') }, 'Cobaye entre dans la portée : Relique du banc donne l’alerte.']],
    sansPersonneADesigner: [[{ motif: 'sansPersonneADesigner' }, 'Cobaye : aucune personne à désigner, sans effet.']],
    cibleAcquiseAbsente: [[{ motif: 'cibleAcquiseAbsente' }, 'Cobaye : aucune Cible retenue pour son Trait psychologique acquis, sans effet.']],
    roleSansTitulaire: [[{ motif: 'roleSansTitulaire', role: 'vigie' }, `Cobaye : aucun marin ne tient le rôle « ${refLabel('crewRoles', { id: 'vigie' })} », sans effet.`]],
    sansVolontaire: [[{ motif: 'sansVolontaire' }, t('eff.volontairesAucun', { question: 'Cobaye' })]],
    pillageSansCargaison: [[{ motif: 'pillageSansCargaison' }, 'Cobaye : les pillards ne trouvent aucune cargaison à prendre.']],
    passageConnu: [[{ motif: 'passageConnu', peril: 'Rochers' }, 'Cobaye connaît le passage : Rochers, sans Test.']],
    salissuresAuPire: [[{ motif: 'salissuresAuPire', niveau: 5 }, 'Cobaye : les Salissures sont déjà au pire (niveau 5).']],
    bourseIntacte: [[{ motif: 'bourseIntacte' }, t('if.noPurseEvent')]],
    etatPendantLEtape: [[{ motif: 'etatPendantLEtape', etat: { id: 'extenue' }, activite: 'Récupérer' }, 'Cobaye, Exténué pendant cette Étape, ne peut pas Récupérer.']],
    sansRumeurNeuve: [[{ motif: 'sansRumeurNeuve' }, 'Cobaye n’apprend aucune rumeur neuve sur un marché connu.']],
    chuteSansDegat: [[{ motif: 'chuteSansDegat' }, t('fall.jumpSafe', { name: 'Cobaye' })]],
    guerisonReservee: [[{ motif: 'guerisonReservee' }, 'Cobaye ne se soigne pas ainsi : sa nature le lui interdit.']],
    soinMagiqueSeul: [[{ motif: 'soinMagiqueSeul' }, 'Seule la magie peut soigner Cobaye.']],
    evenementDePortEcarte: [
      [{ motif: 'evenementDePortEcarte', cause: 'relacheRefusee' }, t('sv.relacheRefusee', { label: 'Cobaye' })],
      [{ motif: 'evenementDePortEcarte', cause: 'portTropGrand', tailleMax: 2 }, t('sv.portTropGrand', { label: 'Cobaye', taille: 2 })],
    ],
  } as const satisfies { [M in Extract<RaisonSansObjet, { motif: string }>['motif']]: readonly (readonly [RaisonSansObjet & { motif: M }, string])[] };
  for (const [op, cas] of [...Object.entries(RAISONS), ...Object.entries(MOTIFS)] as [string, readonly (readonly [RaisonSansObjet, string])[]][]) {
    it(op, () => {
      for (const [raison, phrase] of cas) {
        const e = entreeSansObjet(heros(), raison);
        expect(e).toEqual({ sorte: 'sansObjet', nom: 'Cobaye', raison });
        expect(redigerLEntree(e)).toBe(phrase);
        expect(tonDeLEntree(e)).toBe('neutre');
      }
    });
  }
});

describe('le journal rédige la conséquence perdue par sa source et ce qui manque, en ton neutre', () => {
  it('la cible ou le navire absent, la source nommée par son libellé ou par son entité', () => {
    const sort = { kind: 'sort', id: 'flechette' } as const;
    const cas: [EntreeDuJournal, string][] = [
      [entreeDeConsequencePerdue({ libelle: fixtureText('Sonde') }, 'cible'), t('cascade.cibleDisparue', { label: fixtureText('Sonde') })],
      [entreeDeConsequencePerdue({ libelle: fixtureText('Sonde') }, 'navire'), t('cascade.coqueDisparue', { label: fixtureText('Sonde') })],
      [entreeDeConsequencePerdue({ entite: sort }, 'cible'), t('cascade.cibleDisparue', { label: libelleDeLEntite(sort) })],
    ];
    for (const [e, phrase] of cas) {
      expect(redigerLEntree(e)).toBe(phrase);
      expect(tonDeLEntree(e)).toBe('neutre');
    }
  });
});

describe('le journal dit une narration telle quelle, en ton neutre (#4574)', () => {
  /** MUTATION : rendre `e.texte` sans son `nombre` au `case 'narration'` (`texteDeLEntree`) — l'annonce perd son nombre. */
  it('la prose seule, ou la prose et le nombre qu’elle annonce', () => {
    const seule: EntreeDuJournal = { sorte: 'narration', texte: fixtureText('Une prose d’auteur.') };
    const annonce: EntreeDuJournal = { sorte: 'narration', texte: fixtureText('combien'), nombre: 7 };
    expect([redigerLEntree(seule), redigerLEntree(annonce)]).toEqual(['Une prose d’auteur.', t('op.nombreNarratif', { text: fixtureText('combien'), n: 7 })]);
    expect([tonDeLEntree(seule), tonDeLEntree(annonce)]).toEqual(['neutre', 'neutre']);
  });
});

describe('le journal dit la prose d’une donnée désignée, lue au Codex (#4574 ; AGENTS.md règle 5)', () => {
  /** MUTATION : rendre `libelle` au lieu de la `desc` de la fiche pour la nature `prose` (`texteDeDonnee`). */
  it('chaque entrée des collections désignées se dit par sa `desc`, celle que le noyau écrivait, en ton neutre', () => {
    const cat = catalogueDuProcessus();
    for (const moment of ['rapide', 'escale'] as const) {
      for (const { id, desc } of rangeesDeVoyage(moment, cat)) {
        const e = entreeDeDonnee({ category: 'effectTableRows', id }, { nature: 'prose' });
        expect(redigerLEntree(e), `${moment}/${id}`).toBe(desc);
        expect(tonDeLEntree(e)).toBe('neutre');
      }
    }
  });

  it('une donnée que le Codex ne connaît pas lève en la nommant (#3065)', () => {
    expect(() => redigerLEntree(entreeDeDonnee({ category: 'effectTableRows', id: 'evenement-supprime' }, { nature: 'prose' }))).toThrow('evenement-supprime');
  });
});

describe('C21 — l’hôte rédige chaque jalon de flux (#7051)', () => {
  const lieu = (nom: string) => ({ id: `lieu-${nom}`, nom: fixtureText(nom) });
  const navire = { id: 'navire', nom: fixtureText('La Mouette') };
  const scene = { category: 'activities', id: 'scene-de-fixture' } as const;
  const allie = { id: 'allie', nom: fixtureText('L’Ost') }, ennemi = { id: 'ennemi', nom: fixtureText('La Horde') };
  it.each<[string, JalonDeFlux, string]>([
    ['combat, ouverture', { flux: 'combat', moment: 'ouverture' }, 'Le combat commence ! (Round 1)'],
    ['combat, round', { flux: 'combat', moment: 'round', round: 2 }, '— Round 2 —'],
    ['combat, victoire', { flux: 'combat', moment: 'cloture', issue: 'victoire' }, 'Victoire !'],
    ['combat, défaite', { flux: 'combat', moment: 'cloture', issue: 'defaite' }, 'Défaite…'],
    ['combat, un évènement', { flux: 'combat', moment: 'evenement', nom: 'Séisme', texte: 'Le sol se dérobe.' }, 'Séisme : Le sol se dérobe.'],
    ['combat, la réserve du groupe', { flux: 'combat', moment: 'reserve', camp: { camp: 'groupe' }, membres: [lieu('Anna'), lieu('Clara')] }, 'Votre réserve entre dans la bataille : Anna et Clara.'],
    ['combat, la réserve adverse', { flux: 'combat', moment: 'reserve', camp: { camp: 'ennemis' }, membres: [lieu('Anna')] }, 'La réserve adverse entre dans la bataille : Anna.'],
    ['combat gagné, sans perte', { flux: 'combat', moment: 'bilan', issue: 'victoire', adversaires: [{ nom: fixtureText('Rat'), nombre: 2 }], morts: [], horsDeCombat: [] }, 'Combat gagné contre 2 × Rat.'],
    ['combat perdu, ses pertes', { flux: 'combat', moment: 'bilan', issue: 'defaite', adversaires: [{ nom: fixtureText('Rat'), nombre: 2 }, { nom: fixtureText('Ogre'), nombre: 1 }], morts: [lieu('Anna')], horsDeCombat: [lieu('Berthold'), lieu('Clara')] },
      'Combat perdu contre 2 × Rat et Ogre. Hors de combat : Berthold et Clara. Tués : Anna.'],
    ['combat rompu', { flux: 'combat', moment: 'bilan', issue: 'fuite', adversaires: [{ nom: fixtureText('Rat'), nombre: 1 }], morts: [], horsDeCombat: [] }, 'Combat rompu contre Rat.'],
    ['interlude, une semaine', { flux: 'interlude', moment: 'ouverture', semaines: 1 }, '— Entre deux aventures : 1 semaine —'],
    ['interlude, trois semaines', { flux: 'interlude', moment: 'ouverture', semaines: 3 }, '— Entre deux aventures : 3 semaines —'],
    ['repos, une nuit', { flux: 'repos', moment: 'ouverture', jours: 1 }, '— Le groupe dort jusqu’à l’aube —'],
    ['repos, trois jours', { flux: 'repos', moment: 'ouverture', jours: 3 }, '— Le groupe se repose 3 jours —'],
    ['départ à pied', { flux: 'voyage', moment: 'depart', vers: lieu('Altdorf'), distance: { valeur: 12, unite: 'km' }, moyen: { mode: 'pied' } }, '— En route vers Altdorf (12 km, à pied) —'],
    ['départ en selle, au trot', { flux: 'voyage', moment: 'depart', vers: lieu('Altdorf'), distance: { valeur: 12, unite: 'km' }, moyen: { mode: 'monture', allure: 'trot' } }, '— En route vers Altdorf (12 km, en selle, trot) —'],
    ['départ par le fleuve', { flux: 'voyage', moment: 'depart', vers: lieu('Altdorf'), distance: { valeur: 30, unite: 'km' }, moyen: { navire, eaux: 'fleuve' } }, '— La Mouette descend le fleuve vers Altdorf (30 km, navigation fluviale) —'],
    ['départ en vol', { flux: 'voyage', moment: 'depart', vers: lieu('Altdorf'), distance: { valeur: 300, unite: 'km' }, moyen: { navire, eaux: 'air' } }, '— La Mouette décolle vers Altdorf (300 km) —'],
    ['départ en mer', { flux: 'voyage', moment: 'depart', vers: lieu('Marienburg'), distance: { valeur: 80, unite: 'milles' }, moyen: { navire, eaux: 'mer' } }, '— La Mouette appareille vers Marienburg (80 milles) —'],
    ['départ en mer, traversée rapide', { flux: 'voyage', moment: 'depart', vers: lieu('Marienburg'), distance: { valeur: 80, unite: 'milles' }, moyen: { navire, eaux: 'mer', jours: 2 } }, '— La Mouette appareille vers Marienburg (traversée rapide, ~2 jours, 80 milles) —'],
    ['reprise', { flux: 'voyage', moment: 'reprise' }, '— Le voyage reprend —'],
    ['interruption', { flux: 'voyage', moment: 'interruption', vers: lieu('Altdorf') }, '(Voyage vers Altdorf interrompu — il pourra reprendre depuis la carte.)'],
    ['interruption de la traversée rapide', { flux: 'voyage', moment: 'interruption', vers: lieu('Altdorf'), rapide: true }, "La traversée rapide est rompue : une voile hostile surgit sans que la vigie l'ait vue venir (Surprise) !"],
    ['arrivée', { flux: 'voyage', moment: 'arrivee', lieu: lieu('Altdorf') }, '— Arrivée à Altdorf —'],
    ['arrivée par le fleuve', { flux: 'voyage', moment: 'arrivee', lieu: lieu('Altdorf'), eaux: 'fleuve' }, '— Altdorf : la barge accoste —'],
    ['arrivée en vol', { flux: 'voyage', moment: 'arrivee', lieu: lieu('Altdorf'), eaux: 'air' }, '— Atterrissage à Altdorf —'],
    ['arrivée par la mer', { flux: 'voyage', moment: 'arrivee', lieu: lieu('Marienburg'), eaux: 'mer' }, '— Accostage à Marienburg —'],
    ['arrivée par la mer, traversée rapide', { flux: 'voyage', moment: 'arrivee', lieu: lieu('Marienburg'), eaux: 'mer', jours: 2 }, '— Accostage à Marienburg (traversée rapide, 2 jours) —'],
    ['voyage achevé par l’écrasement (EER 014 l.109)', { flux: 'voyage', moment: 'ecrasement', lieu: lieu('Nuln') }, '— L’appareil est perdu : le groupe gagne Nuln à pied —'],
    ['voyage achevé par l’écrasement, hors carte', { flux: 'voyage', moment: 'ecrasement', lieu: null }, '— L’appareil est perdu : le voyage s’arrête là —'],
    ['naufrage, ouverture', { flux: 'naufrage', moment: 'ouverture' }, '— NAUFRAGE —'],
    ['naufrage, rescapés', { flux: 'naufrage', moment: 'cloture', rescapes: [lieu('Anna'), lieu('Berthold')], rivage: lieu('la grève') }, "Les rescapés (Anna, Berthold) s'échouent à la grève."],
    ['naufrage, nul rescapé', { flux: 'naufrage', moment: 'cloture', rescapes: [], rivage: lieu('la grève') }, 'Nul rescapé ne touche terre.'],
    ['poursuite, le groupe fuit', { flux: 'poursuite', moment: 'ouverture', role: 'fleeing', distance: 4, evasion: 10 }, 'Poursuite — le groupe prend la fuite (Distance 4, évasion à 10).'],
    ['poursuite, le groupe poursuit', { flux: 'poursuite', moment: 'ouverture', role: 'pursuing', distance: 4, evasion: 10 }, 'Poursuite — le groupe se lance à la poursuite (Distance 4, évasion à 10).'],
    ['poursuite par Obstacles, le groupe fuit', { flux: 'poursuite', moment: 'ouverture', role: 'fleeing', parObstacles: true }, 'Poursuite — le groupe prend la fuite.'],
    ['poursuite en mer', { flux: 'poursuite', moment: 'ouverture', enMer: true, distance: 4, evasion: 10 }, 'Le navire prend la fuite — Poursuite (Distance de départ 4, évasion à 10).'],
    ['semés', { flux: 'poursuite', moment: 'cloture', role: 'fleeing', issue: 'escaped' }, 'Le groupe a semé ses poursuivants — fuite réussie.'],
    ['proie échappée', { flux: 'poursuite', moment: 'cloture', role: 'pursuing', issue: 'escaped' }, 'La proie s’est échappée — la poursuite est perdue.'],
    ['rattrapés', { flux: 'poursuite', moment: 'cloture', role: 'fleeing', issue: 'caught' }, 'Rattrapés ! Les poursuivants fondent sur le groupe.'],
    ['proie rejointe', { flux: 'poursuite', moment: 'cloture', role: 'pursuing', issue: 'caught' }, 'Le groupe rejoint sa proie.'],
    ['fuite abandonnée', { flux: 'poursuite', moment: 'cloture', role: 'fleeing', issue: 'abandon' }, 'Le groupe cesse de fuir et fait face.'],
    ['poursuite abandonnée', { flux: 'poursuite', moment: 'cloture', role: 'pursuing', issue: 'abandon' }, 'Le groupe abandonne la poursuite.'],
    ['navire échappé', { flux: 'poursuite', moment: 'cloture', enMer: true, issue: 'escaped' }, "Le poursuivant abandonne : le navire s'est échappé."],
    ['navire rattrapé', { flux: 'poursuite', moment: 'cloture', enMer: true, issue: 'caught' }, "Rattrapés ! Le poursuivant vient à l'abordage."],
    ['borne de séquence', { flux: 'sequence', moment: 'borne', tours: 50 }, '— Borne atteinte : 50 tours, sans issue —'],
    ['joueur sous la table', { flux: 'jeuDeTaverne', moment: 'arret', cause: 'sousLaTable', joueur: lieu('Anna') }, 'Anna roule sous la table : la partie s’arrête là.'],
    ['plus de miseur', { flux: 'jeuDeTaverne', moment: 'arret', cause: 'plusDeMiseur' }, 'Il ne reste personne pour miser : la partie s’arrête.'],
    ['pot vide', { flux: 'jeuDeTaverne', moment: 'potVide' }, 'Le pot est vide : la manche s’arrête.'],
    ['detroit', { flux: 'detroit', moment: 'courant', detroit: lieu('Fort'), milles: -40 }, 'Fort : le courant entraîne le navire de -40 milles.'],
    ['tourbillon', { flux: 'tourbillon', moment: 'ouverture', tourbillon: lieu('Le Maelström'), cible: 6 }, 'Le Maelström : Évasion = Test étendu de Manœuvre pour 6 DR.'],
    ['Scène de bataille, ouverture', { flux: 'sceneDeBataille', moment: 'ouverture', scene }, "Scène « Duel de fixture » : les Personnages s'engagent dans la mêlée."],
    ['Scène de bataille remportée', { flux: 'sceneDeBataille', moment: 'cloture', scene, issue: 'victoire', touches: 4, neutralises: 3 }, 'Combat « Duel de fixture » remporté : 4 touches, 3 ennemis neutralisés.'],
    ['Scène de bataille perdue', { flux: 'sceneDeBataille', moment: 'cloture', scene, issue: 'defaite', touches: 1 }, 'Combat « Duel de fixture » perdu : les Personnages sont repoussés (1 touche portée).'],
    ['bataille sans vainqueur', { flux: 'batailleDeMasse', moment: 'cloture', issue: 'egalite', allie, ennemi, detruite: false }, "La bataille s'achève sans vainqueur clair."],
    ['ennemi anéanti', { flux: 'batailleDeMasse', moment: 'cloture', issue: 'allie', allie, ennemi, detruite: true }, "La Horde est anéantie ! L’Ost l'emporte."],
    ['allié supérieur', { flux: 'batailleDeMasse', moment: 'cloture', issue: 'allie', allie, ennemi, detruite: false }, "L’Ost l'emporte (Puissance supérieure). La Horde prend la fuite."],
    ['ennemi supérieur', { flux: 'batailleDeMasse', moment: 'cloture', issue: 'ennemi', allie, ennemi, detruite: false }, "La Horde l'emporte (Puissance supérieure). L’Ost prend la fuite."],
    ['Test d’Exposition dû', { flux: 'corruption', moment: 'ouverture', porteur: lieu('Hilde'), test: 'exposition', niveau: 'moderee' }, "Hilde doit réaliser un Test d'Exposition Modérée à la Corruption."],
    ['Test de seuil de Corruption dû', { flux: 'corruption', moment: 'ouverture', porteur: lieu('Hilde'), test: 'seuil', sujet: { teste: { skill: { id: 'competence-de-fixture' } }, difficulte: 'difficile', precision: { entite: { kind: 'regle', id: 'corrompu' } } } }, 'Hilde : la Corruption déborde son seuil — Test de Compétence de fixture.'],
  ])('%s', (_cas, jalon, texte) => {
    const source = { book: 'livre-de-base', page: 1 };
    const cat = catalogueDeTest({
      'skills.json': [{ id: 'competence-de-fixture', type: 'skills', label: 'Compétence de fixture', characteristic: 'intelligence', acces: 'base', specs: [], source }],
      'activities.json': [{ id: scene.id, type: 'activities', label: 'Duel de fixture', icon: 'scenario/opera', contexts: ['interlude'], temps: { activites: 1 }, flow: { kind: 'test', test: { skill: { id: 'competence-de-fixture' }, difficulty: 'difficile' }, reussite: EMPTY_FLOW, echec: EMPTY_FLOW }, source }],
    });
    const ambiant = catalogueBranche();
    brancherLeCatalogue(() => cat);
    try {
      expect({ texte: texteDuJalon(jalon), entree: redigerLEntree(entreeDeJalon(jalon)), ton: tonDeLEntree(entreeDeJalon(jalon)) })
        .toEqual({ texte, entree: texte, ton: 'neutre' });
    } finally {
      brancherLeCatalogue(ambiant === null ? null : () => ambiant);
    }
  });
});

describe('C18 — l’hôte rédige chaque compte de flux (#7064)', () => {
  const nom = (n: string) => ({ id: `id-${n}`, nom: fixtureText(n) });
  const scene = { category: 'activities', id: 'tenue-de-fixture' } as const;
  const activite = { category: 'activities', id: 'harangue-de-fixture' } as const;
  const suite = { category: 'activities', id: 'motivation-de-fixture' } as const;
  const equipe = { category: 'tavernGames', id: 'equipe-de-fixture' } as const;
  const argent = (sous: number) => formatMoney(fromBrass(sous));
  const tour = { flux: 'jeuDeTaverne', quoi: 'tour', jeu: equipe, tour: 1, dr: { joueur: 1, adversaire: 4 } } as const;
  const prises = (jeu: string, mien: number) => ({
    flux: 'jeuDeTaverne', quoi: 'prises', jeu: { category: 'tavernGames', id: jeu },
    prises: { joueur: { cote: nom('Défenseurs'), prises: mien }, adversaire: { cote: nom('Assaillants'), prises: 1 } },
  }) as const;
  const avecCritiques = (camps: readonly ('joueur' | 'adversaire')[]) => {
    const compte = prises('cotes-de-fixture', 3);
    const du = (camp: 'joueur' | 'adversaire') => ({ ...compte.prises[camp], ...(camps.includes(camp) ? { critique: true as const } : {}) });
    return { ...compte, prises: { joueur: du('joueur'), adversaire: du('adversaire') } };
  };
  const source = { book: 'livre-de-base', page: 1 };
  const torchon = { category: 'tavernGames', id: 'torchon-de-fixture' } as const;
  const SANCTION = { flux: 'jeuDeTaverne', quoi: 'sanction', jeu: torchon, lanceur: { id: 's0', nom: fixtureText('Siège zéro') } } as const;
  const cat = catalogueDeTest({
    'skills.json': [{ id: 'competence-de-fixture', type: 'skills', label: 'Compétence de fixture', characteristic: 'intelligence', acces: 'base', specs: [], source }],
    'activities.json': [['Tenue de fixture', scene.id], ['Harangue de fixture', activite.id], ['Motivation de fixture', suite.id]].map(([label, id]) => ({
      id, type: 'activities', label, icon: 'scenario/opera', contexts: ['interlude'],
      temps: { activites: 1 }, flow: { kind: 'test', test: { skill: { id: 'competence-de-fixture' }, difficulty: 'difficile' }, reussite: EMPTY_FLOW, echec: EMPTY_FLOW }, source,
    })),
    'talents.json': [{ id: 'beni', type: 'talents', label: 'Béni', max: 1, source }],
    'cargoes.json': [{ id: 'cereales', type: 'cargoes', label: 'Céréales', icon: 'marchand/grain', voie: 'mer', price: { printemps: 2, ete: 1, automne: 0.5, hiver: 1 }, source }],
    'tavernGames.json': [
      { id: equipe.id, type: 'tavernGames', label: 'Équipe de fixture', source, mode: 'oppose', skill: { id: 'competence-de-fixture' } },
      { id: 'cotes-de-fixture', type: 'tavernGames', label: 'Côtés de fixture', source, mode: 'oppose', skill: { id: 'competence-de-fixture' }, scoreUnit: 'pièces prises', scoreUnitSingular: 'pièce prise' },
      {
        id: torchon.id, type: 'tavernGames', label: 'Torchon de fixture', source, mode: 'oppose', skill: { id: 'competence-de-fixture' }, roundShape: 'thrower',
        team: { size: 2 }, dancers: 2, campScore: 'sum', table: [{ min: 0, max: null, points: 1, label: 'Touche (fixture)' }],
        throwerPenalty: { test: { skill: { id: 'competence-de-fixture' }, difficulty: 'intermediaire' }, label: 'Vider la chope (fixture)', points: 2, sobrietyPoints: 1 },
      },
    ],
  });
  it.each<[string, CompteDeFlux, string]>([
    ['manche perdue', { flux: 'poursuite', quoi: 'manche', manche: 2, ecart: -4, distance: 0, evasion: 10 }, 'Manche 2 : les poursuivants gagnent du terrain (−4 → Distance 0/10).'],
    ['manche gagnée', { flux: 'poursuite', quoi: 'manche', manche: 1, ecart: 3, distance: 5, evasion: 10 }, 'Manche 1 : les poursuivis creusent l’écart (+3 → Distance 5/10).'],
    ['recalcul', { flux: 'poursuite', quoi: 'recalcul', sans: nom('Alix'), ecart: 2, distance: 3, evasion: 10 }, 'Distance recalculée sans Alix : +2 → Distance 3/10.'],
    ['la porte tient', { flux: 'enfoncement', porte: fixtureText('Porte de chêne'), degats: 3, reste: 1 }, 'Porte de chêne : 3 dégâts, reste 1 Blessure.'],
    ['la porte cède', { flux: 'enfoncement', porte: fixtureText('Porte de chêne'), degats: 1, reste: 0 }, 'Porte de chêne cède ! (1 dégât)'],
    ['Distances de la poursuite complexe', { flux: 'poursuite', quoi: 'distances', round: 2, evasion: 10, distances: [{ qui: nom('Alix'), distance: 3 }, { qui: nom('Bruno'), distance: 5 }] }, 'Round 2 : Alix à 3, Bruno à 5 (évasion à 10).'],
    ['marchandises cassées', { flux: 'poursuite', quoi: 'casse', unites: 11 }, 'Marchandises cassées : 11.'],
    ['Facteurs de poursuite', { flux: 'poursuite', quoi: 'facteurs', facteurs: ['oppose', 'allure'], requis: 2, coureurs: 4 }, 'En faveur du groupe : Test opposé remporté, allure supérieure. Obstacles à franchir : 2 sur 4.'],
    ['aucun Facteur', { flux: 'poursuite', quoi: 'facteurs', facteurs: [], requis: 4, coureurs: 4 }, 'Rien ne favorise le groupe. Obstacles à franchir : 4 sur 4.'],
    ['Obstacles franchis', { flux: 'poursuite', quoi: 'obstacles', franchis: 1, requis: 2, coureurs: 4 }, 'Obstacles franchis : 1 sur 4, il en fallait 2.'],
    ['manche en mer gagnée', { flux: 'poursuite', quoi: 'manche', enMer: true, ecart: 2 }, "Poursuite : le navire creuse l'écart (+2)."],
    ['manche en mer perdue', { flux: 'poursuite', quoi: 'manche', enMer: true, ecart: -1 }, 'Poursuite : le poursuivant gagne du terrain (−1).'],
    ['Scène résolue', { flux: 'batailleDeMasse', quoi: 'resolution', scene, effets: [{ target: 'might', side: 'ennemi', amount: -10 }, { target: 'allyTestMod', amount: 10 }], enchaine: [] },
      'Scène « Tenue de fixture » résolue : Puissance ennemie −10 ; +10 aux Tests de Puissance alliés.'],
    ['Activité réussie sans effet', { flux: 'batailleDeMasse', quoi: 'resolution', activite, effets: [], reussie: true, enchaine: [] }, 'Activité « Harangue de fixture » réussie — aucun effet chiffré.'],
    ['Scène échouée qui enchaîne', { flux: 'batailleDeMasse', quoi: 'resolution', scene, effets: [], reussie: false, enchaine: [suite] },
      "Scène « Tenue de fixture » échouée — aucun effet. Enchaînement : la Scène « Motivation de fixture » s'impose au prochain Round."],
    ['choc', { flux: 'batailleDeMasse', quoi: 'choc', round: 2, pertes: { allie: 5, ennemi: 7 } },
      "Round 2 — Test spectaculaire de Puissance : les Personnages réduisent l'ennemi de 7, l'ennemi réduit les Personnages de 5."],
    ['position tenue, l’ennemi redouble', { flux: 'batailleDeMasse', quoi: 'tenue', scene, effets: [{ target: 'startMight', side: 'allie', amount: 2 }], bonus: 10 },
      "Tenue de fixture : la position tient — Puissance de départ alliée +2. L'ennemi redoublera d'efforts (opposition +10 au prochain Round)."],
    ['position tenue sans effet', { flux: 'batailleDeMasse', quoi: 'tenue', scene, effets: [] }, 'Tenue de fixture : la position tient.'],
    ['rupture', { flux: 'batailleDeMasse', quoi: 'rupture', scene, pointDeRupture: 12, seuil: 10 },
      'Tenue de fixture : la position CÈDE (Point de rupture 12/10) — les Personnages sont submergés, déroute.'],
    ['touche d’un point', { flux: 'jeuDeTaverne', quoi: 'touche', lanceur: nom('Anna'), rangee: fixtureText('à la jambe'), points: 1, dr: 2 }, 'Anna touche à la jambe : 1 point (2 DR).'],
    ['touche de deux points', { flux: 'jeuDeTaverne', quoi: 'touche', lanceur: nom('Anna'), rangee: fixtureText('au corps'), points: 2, dr: 3 }, 'Anna touche au corps : 2 points (3 DR).'],
    ['tour sans but', tour, 'Équipe de fixture — tour 1 : 1 DR contre 4'],
    ['but du groupe', { ...tour, but: 'joueur' }, 'Équipe de fixture — tour 1 : 1 DR contre 4 — BUT pour votre équipe !'],
    ['but adverse', { ...tour, but: 'adversaire', adversaire: nom('Les Rouges') }, 'Équipe de fixture — tour 1 : 1 DR contre 4 — BUT pour les Rouges !'],
    ['lancer qui marque', { flux: 'jeuDeTaverne', quoi: 'lancer', lanceur: nom('Anna'), gain: 2 }, 'Anna marque 2.'],
    ['lancer qui dépasse', { flux: 'jeuDeTaverne', quoi: 'lancer', lanceur: nom('Anna'), depasse: 501 }, 'Anna dépasse 501 : son tour est terminé, ce dernier lancer ne compte pas.'],
    ['prises, l’unité du jeu au pluriel', prises('cotes-de-fixture', 3), 'Défenseurs : 3 pièces prises — Assaillants : 1.'],
    ['prise, l’unité du jeu au singulier', prises('cotes-de-fixture', 1), 'Défenseurs : 1 pièce prise — Assaillants : 1.'],
    ['prises d’un jeu sans unité : des DR', prises('equipe-de-fixture', 3), 'Défenseurs : 3 DR — Assaillants : 1.'],
    ['gorgée', { flux: 'jeuDeTaverne', quoi: 'gorgee', joueur: nom('Anna') }, 'Anna lâche le nom d’une carte : grosse gorgée.'],
    ['joueur sans mise', { flux: 'jeuDeTaverne', quoi: 'sansMise', joueur: nom('Anna') }, 'Anna n’a pas de quoi miser : il quitte la table.'],
    ['chouette', { flux: 'jeuDeTaverne', quoi: 'chouette', joueur: nom('Anna'), dr: -2 }, 'Anna perd le tour (-2 DR au Pari) et marque une chouette.'],
    ['prises et Critique', avecCritiques(['joueur']), 'Défenseurs : 3 pièces prises — Assaillants : 1. Critique pour Défenseurs.'],
    ['prises et deux Critiques', avecCritiques(['joueur', 'adversaire']), 'Défenseurs : 3 pièces prises — Assaillants : 1. Critique pour Défenseurs et Assaillants.'],
    ['Talent raté', { flux: 'interlude', quoi: 'apprentissageRate', par: nom('Anna'), talent: { id: 'beni' }, bonus: 20 }, 'Anna échoue à apprendre Béni ; +20 à la prochaine tentative.'],
    ['recherche au marché', { flux: 'marche', quoi: 'disponibilite', par: nom('Anna'), pct: 10 }, 'Anna : une journée aux marchés porte ses fruits (Disponibilité +10 %).'],
    ['pénurie au port', { flux: 'marche', quoi: 'penurie', port: nom('Port du banc') }, 'Pénurie à Port du banc : les marchandises de la Production, la cargaison de commerce comprise, ne sont plus disponibles, celles du Surplus passent en Production, jusqu’au départ.'],
    ['saturation au port', { flux: 'marche', quoi: 'saturation', port: nom('Port du banc') }, 'Saturation à Port du banc : les marchandises de la Production passent en Surplus (+1), le Surplus double, jusqu’au départ.'],
    ['offre au port', { flux: 'marche', quoi: 'offre', cargaison: { category: 'cargoes', id: 'cereales' }, enc: 300, remisePct: 50 }, 'Un client propose jusqu’à 300 Enc de Céréales à 50 % sous le prix de base, à l’étal du port jusqu’au départ.'],
    ['Demande d’un jour', { flux: 'marche', quoi: 'demande', cargaison: { category: 'cargoes', id: 'cereales' }, port: nom('Port du banc'), delta: 2, jours: 1 }, 'La Demande de Céréales à Port du banc change de +2 pendant 1 jour.'],
    ['mise', { flux: 'jeuDeTaverne', quoi: 'mise', manche: 1, mise: 10, pot: 30 }, `Manche 1 : chacun mise ${argent(10)} — le pot est de ${argent(30)}.`],
    ['total qui sort', { flux: 'jeuDeTaverne', quoi: 'totalDuPot', joueur: nom('Anna'), total: 2, issue: { out: true }, plage: fixtureText('Sortie') }, 'Anna obtient 2 — sortie de la manche.'],
    ['total qui fixe la cible', { flux: 'jeuDeTaverne', quoi: 'totalDuPot', joueur: nom('Anna'), total: 9, issue: { target: 9 }, plage: fixtureText('Cible') }, 'Anna obtient 9 — raté : 9 devient le nombre cible du suivant.'],
    ['total sans issue annoncée : la plage', { flux: 'jeuDeTaverne', quoi: 'totalDuPot', joueur: nom('Anna'), total: 8, issue: {}, plage: fixtureText('Passe') }, 'Anna obtient 8 — Passe.'],
    ['total que la clôture dit', { flux: 'jeuDeTaverne', quoi: 'totalDuPot', joueur: nom('Anna'), total: 7 }, 'Anna obtient 7.'],
    ['rafle', { flux: 'jeuDeTaverne', quoi: 'pot', mouvement: 'rafle', joueur: nom('Anna'), montant: 30 }, `Anna remporte la manche et empoche ${argent(30)}.`],
    ['reprise', { flux: 'jeuDeTaverne', quoi: 'pot', mouvement: 'reprise', joueur: nom('Anna'), montant: 10 }, `Anna reprend ${argent(10)} dans le pot.`],
    ['remise', { flux: 'jeuDeTaverne', quoi: 'pot', mouvement: 'remise', joueur: nom('Anna'), montant: 10 }, `Anna remet ${argent(10)} au pot.`],
    ['rendu', { flux: 'jeuDeTaverne', quoi: 'rendu', montant: 30 }, `Partie interrompue : ${argent(30)} de mises reprises sur la table.`],
    ['sanction ratée', SANCTION, 'Siège zéro échoue à « Vider la chope (fixture) » : son équipe perd 2 points.'],
    ['balayage', { flux: 'jeuDeTaverne', quoi: 'balayage', jeu: torchon, sobres: { joueur: 1, adversaire: 1 } }, 'Trop sobres : 1 de votre équipe, 1 en face — points perdus : 1 et 1.'],
    ['rythme forcé', { flux: 'voyage', quoi: 'rythmeForce', m: 2 }, 'Rythme forcé : +2 M aujourd’hui.'],
    ['travaux en heures', { flux: 'voyage', quoi: 'travaux', minutes: 180 }, 'Les travaux prennent 3 heures.'],
    ['travaux en jours', { flux: 'voyage', quoi: 'travaux', minutes: 4 * 1440 }, 'Les travaux prennent 4 jours.'],
    ['domination du groupe', { flux: 'combat', quoi: 'domination', camp: { camp: 'groupe' }, faible: { camp: 'ennemis' }, pris: true, reserve: 3, reste: 1 }, 'Plus nombreux, votre camp prend 1 Avantage à la réserve adverse (3 contre 1).'],
    ['domination adverse, réserve vide', { flux: 'combat', quoi: 'domination', camp: { camp: 'ennemis' }, faible: { camp: 'groupe' }, pris: false, reserve: 2, reste: 0 }, 'Plus nombreux, vos adversaires gagnent 1 Avantage (2 contre 0).'],
    ['domination d’un camp nommé sur un autre', { flux: 'combat', quoi: 'domination', camp: { camp: 'camp-3', nom: fixtureText('Le guet') }, faible: { camp: 'camp-4', nom: fixtureText('Les mutins') }, pris: true, reserve: 3, reste: 1 }, 'Le plus nombreux prend 1 Avantage à la réserve d’un autre camp (Les mutins) : Le guet (3 contre 1).'],
  ])('%s', (_cas, compte, texte) => {
    const ambiant = catalogueBranche();
    brancherLeCatalogue(() => cat);
    try {
      expect({ texte: texteDuCompte(compte), entree: redigerLEntree(entreeDeCompte(compte)), ton: tonDeLEntree(entreeDeCompte(compte)) })
        .toEqual({ texte, entree: texte, ton: 'neutre' });
    } finally {
      brancherLeCatalogue(ambiant === null ? null : () => ambiant);
    }
  });

  it('la sanction se relit dans l’entrée déclarée du jeu, même sous les jeux de taverne rapides (#7082)', () => {
    const livre = livreDe(cat);
    const rapides = catalogueDeTest({ ...livre, regles: { ...livre.regles, 'jeux-de-taverne-rapides': true } });
    const ambiant = catalogueBranche();
    brancherLeCatalogue(() => rapides);
    try {
      expect(redigerLEntree(entreeDeCompte(SANCTION))).toBe('Siège zéro échoue à « Vider la chope (fixture) » : son équipe perd 2 points.');
    } finally {
      brancherLeCatalogue(ambiant === null ? null : () => ambiant);
    }
  });
});

describe('le journal rédige une piste (#7082)', () => {
  const designe = (id: string, nom: string) => ({ id, nom: fixtureText(nom) });
  const indice = (issue: 'revele' | 'precise' | 'reactive' | 'ecarte'): Piste => ({ genre: 'indice', issue, indice: { id: 'indice-de-fixture', nom: fixtureText('Le sceau brisé') } });
  const objectif = (issue: 'pose' | 'accompli' | 'echoue'): Extract<Piste, { genre: 'objectif' }> => ({ genre: 'objectif', issue, objectif: { id: 'gue-fixture', nom: fixtureText('Tenir le gué.') } });
  it.each<[string, Piste, string]>([
    ['indice révélé', indice('revele'), '« Le sceau brisé » — nouvel indice au carnet.'],
    ['indice précisé', indice('precise'), '« Le sceau brisé » — l\'indice se précise.'],
    ['indice réactivé', indice('reactive'), '« Le sceau brisé » — la piste écartée refait surface.'],
    ['indice écarté', indice('ecarte'), '« Le sceau brisé » — fausse piste écartée.'],
    ['objectif posé', objectif('pose'), 'Objectif : Tenir le gué.'],
    ['objectif posé à son porteur', { ...objectif('pose'), porteur: { id: 'bande-fixture', nom: fixtureText('Bande') } }, 'Objectif de Bande : Tenir le gué.'],
    ['objectif accompli', objectif('accompli'), 'Objectif atteint : Tenir le gué.'],
    ['objectif manqué', objectif('echoue'), 'Objectif manqué : Tenir le gué.'],
    ['rumeur à deux biens', { genre: 'rumeur', biens: [{ category: 'cargoes', id: 'vin-fixture' }, { category: 'cargoes', id: 'laine-fixture' }], lieu: { id: 'bourg-fixture', nom: fixtureText('Bourg (fixture)') } },
      'Rumeur au marché : Vin (fixture), Laine (fixture) se vendraient le double à Bourg (fixture).'],
    ['rumeur d’un site, entendue à un lieu', { genre: 'oui-dire', sujet: { site: designe('ruines-fixture', 'Ruines (fixture)') }, neeA: designe('bourg-fixture', 'Bourg (fixture)') },
      'On raconte à Bourg (fixture) : des ruines que nul n’aurait encore vidées : Ruines (fixture).'],
    ['rumeur d’un détenteur, entendue en chemin', { genre: 'oui-dire', sujet: { objet: designe('or-fixture', 'Idole (fixture)'), detenteur: designe('bande-fixture', 'Bande'), lieu: designe('bourg-fixture', 'Bourg (fixture)') } },
      'On raconte en chemin : Bande détiendrait Idole (fixture), à Bourg (fixture).'],
    ['rumeur démentie', { genre: 'rumeur-dementie', site: designe('ruines-fixture', 'Ruines (fixture)') }, 'Ruines (fixture) : la rumeur mentait, il ne reste rien à y trouver.'],
  ])('%s', (_cas, piste, texte) => {
    const source = { book: 'livre-de-base', page: 1 };
    const bien = (id: string, label: string) => ({ id, type: 'cargoes' as const, label, voie: 'terre' as const, price: { printemps: 1, ete: 1, automne: 1, hiver: 1 }, source });
    const cat = catalogueDeTest({ 'cargoes.json': [bien('vin-fixture', 'Vin (fixture)'), bien('laine-fixture', 'Laine (fixture)')] });
    const ambiant = catalogueBranche();
    brancherLeCatalogue(() => cat);
    try {
      expect({ texte: texteDeLaPiste(piste), entree: redigerLEntree(entreeDePiste(piste)), ton: tonDeLEntree(entreeDePiste(piste)) })
        .toEqual({ texte, entree: texte, ton: 'neutre' });
    } finally {
      brancherLeCatalogue(ambiant === null ? null : () => ambiant);
    }
  });
});

describe('C15 — l’hôte rédige chaque rapport de calcul ou de tirage, nature par nature et forme par forme (#7079)', () => {
  const cat = catalogueDuProcessus();
  const navigation = { category: 'seaNavigation', id: 'sea-navigation' } as const;
  const meteo = { precipitations: 'aucune', temperature: 'froide', visibilite: 'degage', vent: 'legere-brise' } as const;
  it.each<[string, NonNullable<Parameters<typeof entreeDeDonnee>[1]>, CodexTarget, string]>([
    ['météo en mer (MDG 63 l.5)', { nature: 'meteoEnMer', meteo, ventDe: 'nord', cap: 'est' }, { category: 'weather', id: 'mer-des-griffes' },
      t('sv.weatherOfDay', { weather: libelleDuCiel(meteo, cat), from: 'nord', heading: 'est', aspect: 'vent latéral' })],
    ['vent du fleuve (MSRC 07 l.21-33)', { nature: 'ventDuFleuve', force: 'modere', direction: 'contraire' }, { category: 'riverNavigation', id: 'river-navigation' },
      t('fleuve.ventDuJour', { force: riverForceLabel('modere', cat), dir: t('fleuve.ventContraire') })],
    ['repères au signal (MDG 64 l.31, l.47)', { nature: 'reperes', dr: 3, phare: { signal: 'clocher', dr: 2 }, repere: fixtureText('Le cap tient.') }, navigation,
      'Orientation (DR +3, Clocher +2) : Le cap tient.'],
    ['repères sans signal (MDG 64 l.3-27)', { nature: 'reperes', dr: 2, repere: fixtureText('Le cap tient.') }, navigation, 'Orientation (DR +2) : Le cap tient.'],
    ['cale surchargée (MDG 54 l.71-76)', { nature: 'caleSurchargee', palier: fixtureText('Lourde'), pct: 130, m: -1, dr: -2 }, { category: 'vehicles', id: 'cogue' },
      'Cale SURCHARGÉE (130 % de la Contenance) : Lourde — -1 M, -2 DR Manœuvre.'],
    ['changement de cap (MDG 64 l.18)', { nature: 'changementDeCap', cote: 'babord', rangee: fixtureText('Le navire pique.') }, navigation,
      'Changement de cap (dérive bâbord) : Le navire pique.'],
    ['lieu risqué, dégradé (LSS 38 l.96-98)', { nature: 'integrite', risque: fixtureText('Secousse'), jet: 40, score: 10, issue: 'degradation', palier: fixtureText('Fragile') }, { category: 'regles', id: 'souterrain' },
      'Secousse : 50 (40 + 10), le plafond se fissure. Le lieu est désormais Fragile.'],
    ['lieu risqué, sans suite (LSS 38 l.106-118)', { nature: 'integrite', risque: fixtureText('Secousse'), jet: 40, score: 0, issue: 'aucune', palier: fixtureText('Solide') }, { category: 'regles', id: 'souterrain' },
      'Secousse : 40 (40 + 0), le plafond tient.'],
    ['dans les branches, au combat (EER 014 l.109)', { nature: 'perche', nom: fixtureText('Anna'), hauteur: 7, redescend: false }, { category: 'etats', id: 'ecrase' }, 'Anna est dans les branches, à 7 mètres du sol, sans une blessure, jusqu’à la fin du combat.'],
    ['dans les branches, en route (EER 014 l.109)', { nature: 'perche', nom: fixtureText('Anna'), hauteur: 7, redescend: true }, { category: 'etats', id: 'ecrase' }, 'Anna finit dans les branches, à 7 mètres du sol, sans une blessure, puis redescend.'],
    ['ensevelis dégagés (LSS 38 l.104)', { nature: 'degagement', dr: 11, cible: 10, reussi: true }, { category: 'regles', id: 'souterrain' }, 'Les ensevelis se dégagent (DR 11 sur 10).'],
    ['Problème de véhicule (EDOC 044 l.78-83)', { nature: 'problemeDeVehicule', vehicule: fixtureText('Coche') }, { category: 'effectTableRows', id: 'accident' },
      `Problème de véhicule (Coche) : ${refLabel('effectTableRows', { id: 'accident' })}.`],
    ['ouvrage commandé (ADE II 21 l.83)', { nature: 'ouvrageAuTravail', etat: 'commande', nom: fixtureText('Brawn'), semaines: 8 }, { category: 'trappings', id: 'epee' },
      `Brawn commande ${refLabel('trappings', { id: 'epee' })} : 8 semaines de travail.`],
    ['ouvrage recommencé (ADE II 21 l.114-115)', { nature: 'ouvrageAuTravail', etat: 'recommence', nom: fixtureText('Brawn'), semaines: 8 }, { category: 'trappings', id: 'epee' },
      `L’artisan recommence à ses frais ${refLabel('trappings', { id: 'epee' })} de Brawn : 8 semaines de travail.`],
    ['ouvrage en retard (ADE II 21 l.111)', { nature: 'ouvrageAuTravail', etat: 'enRetard', nom: fixtureText('Brawn'), semaines: 2 }, { category: 'trappings', id: 'epee' },
      `${refLabel('trappings', { id: 'epee' })} de Brawn demande encore 2 semaines de travail.`],
  ])('%s', (_cas, detail, cible, texte) => {
    expect(redigerLEntree(entreeDeDonnee(cible, detail))).toEqual(texte);
  });

  const source = { book: 'livre-de-base', page: 1 };
  const jeu = (id: string, label: string, unite?: [string, string]) => ({
    id, type: 'tavernGames' as const, label, source, mode: 'oppose' as const, skill: { id: 'competence-de-fixture' },
    ...(unite ? { scoreUnit: unite[0], scoreUnitSingular: unite[1] } : {}),
  });
  const livre = catalogueDeTest({
    'skills.json': [{ id: 'competence-de-fixture', type: 'skills', label: 'Compétence de fixture', characteristic: 'intelligence', acces: 'base', specs: [], source }],
    'tavernGames.json': [
      jeu('pot-de-fixture', 'Pot de fixture'), jeu('torchon-de-fixture', 'Torchon de fixture'), jeu('equipe-de-fixture', 'Équipe de fixture'),
      jeu('camps-de-fixture', 'Camps de fixture', ['marques', 'marque']), jeu('volee-de-fixture', 'Volée de fixture', ['pièces prises', 'pièce prise']),
      jeu('etendu-de-fixture', 'Étendu de fixture'), jeu('oppose-de-fixture', 'Opposé de fixture'),
    ],
  });
  type Cloture = Extract<JalonDeFlux, { flux: 'jeuDeTaverne'; moment: 'cloture' }>;
  const cloture = (id: string, partie: Cloture['partie'], resultat: TavernGameResult, abandon?: true): Cloture => ({
    flux: 'jeuDeTaverne', moment: 'cloture', jeu: { category: 'tavernGames', id }, joueur: { id: 'anna', nom: fixtureText('Anna') },
    adversaire: { id: 'berthold', nom: fixtureText('Berthold') }, resultat, partie, ...(abandon ? { abandon } : {}),
  });
  const gagne = (joueur: number, adversaire: number, rounds: number): TavernGameResult => ({ winner: 'joueur', dr: { joueur, adversaire }, rounds });
  it.each<[string, Cloture, string]>([
    ['pot (NADJ 55 l.7)', cloture('pot-de-fixture', { forme: 'pot', mise: 10 }, gagne(2, 0, 3)),
      `Pot de fixture — Anna contre Berthold, gagné : 3 manches à ${formatMoney(fromBrass(10))} la mise.`],
    ['torchon', cloture('torchon-de-fixture', { forme: 'torchon' }, gagne(1, 0, 2)), 'Torchon de fixture — Anna contre Berthold, gagné : 1 point contre 0 en 2 lancers.'],
    ['équipe', cloture('equipe-de-fixture', { forme: 'equipe' }, gagne(2, 1, 6)), 'Équipe de fixture — Anna contre Berthold, gagné : 2 buts contre 1 en 6 tours.'],
    ['camps, l’unité du jeu au singulier', cloture('camps-de-fixture', { forme: 'camps' }, gagne(1, 3, 1)), 'Camps de fixture — Anna contre Berthold, gagné : 1 marque contre 3 en 1 tour.'],
    ['volée, l’unité du jeu au pluriel', cloture('volee-de-fixture', { forme: 'volee' }, gagne(3, 1, 2)), 'Volée de fixture — Anna contre Berthold, gagné : 3 pièces prises contre 1 en 2 manches.'],
    ['étendu', cloture('etendu-de-fixture', { forme: 'etendu' }, gagne(10, 4, 3)), 'Étendu de fixture — Anna contre Berthold, gagné : 10 DR cumulés contre 4 en 3 manches'],
    ['opposé', cloture('oppose-de-fixture', { forme: 'oppose' }, gagne(3, 1, 1)), 'Opposé de fixture — Anna contre Berthold, gagné : DR 3 contre 1'],
    ['opposé au départage (NADJ 63 l.7)', cloture('oppose-de-fixture', { forme: 'oppose', departage: { mien: 2, sien: 7 } }, gagne(2, 2, 1)),
      'Opposé de fixture — Anna contre Berthold, gagné : DR 2 contre 2 — À DR égal, dé d’unités 2 contre 7 : le plus bas l’emporte'],
    ['abandon', cloture('etendu-de-fixture', { forme: 'etendu' }, { winner: 'adversaire', dr: { joueur: 1, adversaire: 0 }, rounds: 2 }, true),
      'Étendu de fixture — Anna contre Berthold, perdu : Anna abandonne. 1 DR cumulé contre 0 en 2 manches'],
    ['abandon sans manche jouée', cloture('etendu-de-fixture', { forme: 'etendu' }, { winner: 'adversaire', dr: { joueur: 0, adversaire: 0 }, rounds: 0 }, true),
      'Étendu de fixture — Anna contre Berthold, perdu : Anna abandonne.'],
    ['égalité', cloture('oppose-de-fixture', { forme: 'oppose' }, { winner: 'egalite', dr: { joueur: 1, adversaire: 1 }, rounds: 1 }),
      'Opposé de fixture — Anna contre Berthold, égalité : DR 1 contre 1'],
  ])('clôture de taverne : %s', (_cas, jalon, texte) => {
    const ambiant = catalogueBranche();
    brancherLeCatalogue(() => livre);
    try {
      expect({ texte: texteDuJalon(jalon), entree: redigerLEntree(entreeDeJalon(jalon)), ton: tonDeLEntree(entreeDeJalon(jalon)) })
        .toEqual({ texte, entree: texte, ton: 'neutre' });
    } finally {
      brancherLeCatalogue(ambiant === null ? null : () => ambiant);
    }
  });
});
