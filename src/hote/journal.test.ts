import { findFallTable } from '../data/schemas/catalogue/shipCriticals';
import { describe, it, expect } from 'vitest';
import { applyOps } from '../engine/ops';
import { campDuJet, entreeDeDonnee, entreeDeNarration, entreeDEtapeDuSort } from '../engine/journal';
import { entreeDeFait, faitDePrivation, type FaitApplique, type IssueDePrivation } from '../engine/faits';
import { modeleDe } from '../engine/modeleDeProgression';
import { varierLaReserve, varierLIndice } from '../engine/talentEffects';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { rollMiscast, type TirageDeFiasco } from '../engine/miscast';
import { tirerAuDe } from '../engine/miscast.testkit';
import { critEntryCodexCategory, critTableRows, resolveCritique, type CritiqueDuCombattant } from '../engine/critical';
import { critiqueDoc } from '../data/schemas/catalogue/criticals';
import { documentDesOups } from '../data/schemas/catalogue/oups';
import { garanti } from '../lib/garanti';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { careers, mutations, regles, refLabel, species, talents } from '../data';
import { fixtureText } from '../i18n/fixtureText';
import { t } from '../i18n';
import { testSkillLabel } from '../noyau/index';
import type {
  CampDuJet,
  ChiffresDuCoup,
  ContexteDuJet,
  EntreeDuCoup,
  EntreeDuJournal,
  EtapeDuSort,
  IssueDeLaFocalisation,
  IssueDeLIncantation,
  SujetDuCamp,
} from '../engine/journal';
import type { CampsDuCoup, IncidentDuCoup, ToucheDuCoup } from '../engine/modeDeCombat';
import { DIFFICULTE_PAR_DEFAUT, type CharKey, type Difficulty } from '../engine/types';
import type { VainqueurOppose } from '../engine/testOppose';
import { deEnBref } from './desAuJournal';
import { RESERVES, redigerLEntree } from './journal';
import { tonDeLEntree } from './recitDuCoup';
import { opsAuxDes } from '../engine/opsAuxDes.testkit';
import { desDuTest } from '../engine/dice.testkit';
import { MALADIES_DE_TEST } from '../engine/maladie.testkit';
import { poserLeDataset } from '../data/datasetDeTest.testkit';

poserLeDataset('maladies', (livre) => [...livre, ...MALADIES_DE_TEST]);
import { heros } from '../cobaye.testkit';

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

it('une ligne tirée d’une table se lit sans son renvoi à une page du livre', () => {
  const doc = documentDesOups(catalogueDuProcessus());
  const renvoyee = garanti(doc.entries.find((r) => r.label.includes('(voir page')), 'oups', 'rangée qui renvoie à une page');
  const lue = garanti(redigerLEntree(entreeDeDonnee({ category: 'oups', id: renvoyee.id })), renvoyee.id, 'texte');
  expect(lue).not.toMatch(/voir page| {2}| \./);
  expect(renvoyee.label.startsWith(lue.slice(0, 40))).toBe(true);
});
