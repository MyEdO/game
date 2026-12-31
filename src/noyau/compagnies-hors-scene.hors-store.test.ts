/**
 * Les verbes hors scène d'un membre en réserve (MyEdO/game#5251) : un héros de la réserve de la compagnie du groupe
 * s'équipe, dépense ses PX, écrit son historique, reçoit un objet et se fait soigner ; un verbe de scène et un geste
 * du groupe engagé (utiliser un objet, le poser au sol) le refusent.
 */
import { etapeDuSoinDe, lancerLeSoin, soinTenu, validerLeSoin } from './soin.testkit';
import { etapeCourante } from './cargaison.testkit';
import { describe, expect, it } from 'vitest';
import { ouvrirLeBanc } from './banc.testkit';
import { engage } from './creation/engagement.testkit';
import { placeDuHeros } from './compagnies';
import { ecrireActeur } from './monde/combatants';
import { availableChars } from '../engine/careerSlots';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { levelsForCareer } from '../data/schemas/catalogue/porteurs';
import { isWearable } from '../engine/items/port';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { itemLabel } from '../engine/items/don';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { garanti } from '../lib/garanti';
import { BOURSE_TRAPPING_ID } from '../engine/bourse';
import { nomDe } from '../engine/nom';
import { gestesDeLObjet } from './gestesDeLObjet';
import { t } from '../i18n';
import { seedBattleRng } from './battleRng';
import type { Combatant, ItemInstance } from '../engine/types';
import { DESIGNATIONS } from './designations';
import { bourseOf, withBourseMoney } from '../engine/bourse';
import { toBrass } from '../engine/money';
import { marchandEnVue } from './marchandEnVue';
import { reglagesDesChoix } from './choixDeFenetre';
import { actesDuSoinPayant } from './effets/soinPayant';
import { messageOpHorsDeSaCible } from './effets/feuille';
import { gestesDExploration } from './gestesDExploration';
import type { Effect } from '../data/schemas/defs-scenes/effets';
import { dataLabel } from '../data/schemas/dataLabel';
import { emptyScene } from './monde/sceneNeuve';

/** Un banc à deux engagés et deux compagnies ; `r` passe à la réserve de la compagnie du groupe. */
function unMembreEnReserve() {
  const persistes: Combatant[] = [];
  const banc = ouvrirLeBanc({ etat: { tailleDuGroupe: 2 }, persisterLeHeros: (h) => void persistes.push(h) });
  banc.getState().creerLaCompagnie('Candidats');
  banc.getState().recruterLeHeros(engage('g'));
  banc.getState().recruterLeHeros(engage('r'));
  banc.getState().mettreEnReserve('r');
  const enReserve = (): Combatant => {
    const place = placeDuHeros(banc.getState(), 'r');
    expect(place?.ou, 'r reste en réserve').toBe('reserve');
    return place!.heros;
  };
  return { banc, enReserve, persistes };
}

/** `unMembreEnReserve`, chaque héros à 10 CO, l'armurier `pnj` ouvert en scène ; `objets` s'ajoutent à la réserve. */
function aLEchoppe(objets: ItemInstance[] = [], portee?: 'compagnie') {
  const membre = unMembreEnReserve();
  const { banc } = membre;
  const scene = emptyScene('marche', 6, 6);
  scene.entities.push({ id: 'hs', kind: 'heroStart', pos: { x: 2, y: 2 } });
  scene.entities.push({ id: 'pnj', kind: 'personnage', creature: { id: 'humain' }, pos: { x: 3, y: 2 }, merchant: { merchantArchetype: { id: 'armurier' }, settlement: 'ville', ...(portee ? { portee, tenirComptes: false, rayon: ['dague'] } : {}) } } as never);
  banc.getState().chargerLeProjet({ scenes: [scene], entryId: 'marche', projet: null });
  banc.setState((s) => ecrireActeur(s, ['g', 'r'], (h) => withBourseMoney(
    { ...h, items: [...(h.items ?? []), ...(h.id === 'r' ? objets : [])] }, { gold: 10, silver: 0, brass: 0 }, idsDeTest,
  )));
  banc.getState().ouvrirLeMarchand('pnj');
  expect(banc.getState().merchant?.entityId, 'l’échoppe s’ouvre').toBe('pnj');
  const bourse = (id: string) => toBrass(bourseOf(garanti(placeDuHeros(banc.getState(), id), id, 'héros placé').heros));
  return { ...membre, bourse };
}

describe('à l’échoppe, un membre en réserve (MyEdO/game#5251)', () => {
  it('il paie le panier, payeur désigné, et l’achat va au seul membre qui le reçoit', () => {
    const { banc, bourse } = aLEchoppe();
    const choisir = banc.getState().fenetreChoisir;
    choisir('marchand', 'payeur', 'r');
    expect(banc.getState().merchant?.payeur).toBe('r');
    const article = banc.getState().merchant!.stock.find((l) => l.qty > 0)!.id;
    choisir('marchand', 'ajouterAuPanier', article);
    const [r, g] = [bourse('r'), bourse('g')];
    choisir('marchand', 'payer', true);
    expect(banc.getState().merchant?.pendingDistribution, 'aucune répartition').toBeNull();
    expect((placeDuHeros(banc.getState(), 'g')!.heros.items ?? []).some((i) => i.trappingId === article)).toBe(true);
    expect(bourse('r')).toBeLessThan(r);
    expect(bourse('g')).toBe(g);
  });

  it('la cotisation annoncée peut payer avec la réserve et lui livrer l’achat', () => {
    const { banc, enReserve, bourse } = aLEchoppe([], 'compagnie');
    banc.setState((s) => ecrireActeur(s, 'g', (h) => withBourseMoney(h, { gold: 0, silver: 0, brass: 0 }, idsDeTest)));
    const avant = bourse('r');
    const choisir = banc.getState().fenetreChoisir;
    choisir('marchand', 'ajouterAuPanier', 'dague');
    const devis = marchandEnVue(banc.getState())!.panier;
    expect(devis.payer.refus).toBeNull();
    expect(toBrass(devis.total)).toBeGreaterThan(0);
    choisir('marchand', 'payer', true);
    const reglage = reglagesDesChoix(banc.getState(), [{ verbe: 'fenetreChoisir', fenetre: 'marchand', axe: 'repartition' }]);
    expect(reglage.find((r) => r.parametre === 'pid')?.valeurs?.map((v) => v.valeur)).toEqual(['g', 'r']);
    const achat = banc.getState().merchant!.pendingDistribution![0];
    const lignes = reglage.find((r) => r.valeurs?.some((v) => v.valeur === achat.uid))!;
    expect(lignes.libelle).toBe(t('valeur.repartition.achat'));
    expect(lignes.valeurs!.map((v) => v.libelle), 'l’achat dit à qui il va').toEqual([expect.stringMatching(/, pour /)]);
    const avantObjets = enReserve().items!.map((i) => i.uid);
    choisir('marchand', 'repartition', achat.uid, 'r');
    banc.getState().fenetreValider('marchand');
    expect(bourse('g')).toBe(0);
    expect(avant - bourse('r')).toBe(toBrass(devis.total));
    expect(enReserve().items!.find((i) => !avantObjets.includes(i.uid))?.trappingId).toBe('dague');
  });

  it('l’achat publie, sous sa source, l’argent que perd chaque payeur de la cotisation et l’objet que reçoit son destinataire', () => {
    const { banc } = aLEchoppe([], 'compagnie');
    banc.setState((s) => ecrireActeur(s, 'g', (h) => withBourseMoney(h, { gold: 0, silver: 0, brass: 5 }, idsDeTest)));
    const choisir = banc.getState().fenetreChoisir;
    choisir('marchand', 'ajouterAuPanier', 'dague');
    const total = toBrass(marchandEnVue(banc.getState())!.panier.total);
    choisir('marchand', 'payer', true);
    choisir('marchand', 'repartition', banc.getState().merchant!.pendingDistribution![0].uid, 'r');
    banc.getState().fenetreValider('marchand');
    const achat = banc.getState().journal.flatMap((e) => (e.sorte === 'fait' && e.source?.libelle === t('mf.achat') ? [e.fait] : []));
    expect(achat).toEqual([
      expect.objectContaining({ genre: 'argent', cible: 'g', valeur: -5 }),
      expect.objectContaining({ genre: 'argent', cible: 'r', valeur: 5 - total }),
      expect.objectContaining({ genre: 'possession', cible: 'r', objet: { trapping: 'dague', nom: itemFromTrappingById('dague', idsDeTest)!.label }, valeur: 1 }),
    ]);
  });

  it('garde les deux paniers payés et les remet à un membre quand le destinataire a quitté la compagnie', () => {
    const { banc } = aLEchoppe([], 'compagnie');
    banc.setState((s) => ({ merchant: { ...s.merchant!, stock: [{ id: 'dague', qty: 2 }] } }));
    const choisir = banc.getState().fenetreChoisir;
    for (let panier = 0; panier < 2; panier++) {
      choisir('marchand', 'ajouterAuPanier', 'dague');
      choisir('marchand', 'payer', true);
    }
    const achats = banc.getState().merchant!.pendingDistribution!;
    expect(achats).toHaveLength(2);
    for (const achat of achats) choisir('marchand', 'repartition', achat.uid, 'r');
    banc.getState().renvoyerLeHeros('r');
    banc.getState().fenetreValider('marchand');
    expect(banc.getState().merchant?.pendingDistribution).toBeNull();
    const inventaire = banc.getState().party[0].items?.map((it) => it.uid);
    expect(inventaire).toEqual(expect.arrayContaining(achats.map((a) => 'item' in a ? a.item.uid : a.uid)));
  });

  it('réserve les effets de compagnie aux opérations immédiates que le hameau peut jouer', () => {
    const surLaReserve = { on: 'heros', heroId: 'r', portee: 'compagnie' } as const;
    expect(messageOpHorsDeSaCible({ ...surLaReserve, ops: [{ op: 'heal', amount: 3 }] })).toBeUndefined();
    expect(messageOpHorsDeSaCible({ ...surLaReserve, ops: [{ op: 'delayed', afterHours: 1, ops: [{ op: 'heal', amount: 3 }] }] }))
      .toBe(t('eff.porteeCompagnieImmediate'));
    expect(messageOpHorsDeSaCible({ ...surLaReserve, ops: [{ op: 'heal', amount: { dice: { n: 1, sides: 10 } } }] }))
      .toBe(t('eff.porteeCompagnieImmediate'));
  });

  it('le payeur engagé mis en réserve reste payeur', () => {
    const { banc } = aLEchoppe();
    banc.getState().fenetreChoisir('marchand', 'payeur', 'g');
    banc.getState().renvoyerLeHeros('r');
    banc.getState().mettreEnReserve('g');
    expect(placeDuHeros(banc.getState(), 'g')?.ou).toBe('reserve');
    expect(banc.getState().merchant?.payeur).toBe('g');
  });

  it('il vend son objet, et le gain revient à sa bourse', () => {
    const lame = { ...garanti(itemFromTrappingById('dague', idsDeTest), 'dague', 'objet'), uid: 'lame-r', equipped: false };
    const { banc, enReserve, bourse } = aLEchoppe([lame]);
    const avant = bourse('r');
    expect(marchandEnVue(banc.getState())?.vente.heros.find((h) => h.id === 'r')?.possessions.map((o) => o.uid), 'l’écran l’offre à la vente').toContain('lame-r');
    banc.getState().fenetreChoisir('marchand', 'ajouterALaVente', 'lame-r');
    banc.getState().fenetreChoisir('marchand', 'vendre', true);
    expect(enReserve().items!.some((i) => i.uid === 'lame-r'), 'l’objet est vendu').toBe(false);
    expect(bourse('r')).toBeGreaterThan(avant);
  });

  it('il fait réparer son objet, à ses frais', () => {
    const abimee = { ...garanti(itemFromTrappingById('hallebarde', idsDeTest), 'hallebarde', 'objet'), uid: 'abimee-r', damageTaken: 2, equipped: false };
    const { banc, enReserve, bourse } = aLEchoppe([abimee]);
    const [r, g] = [bourse('r'), bourse('g')];
    banc.getState().fenetreChoisir('marchand', 'reparer', 'abimee-r');
    expect(enReserve().items!.find((i) => i.uid === 'abimee-r')!.damageTaken ?? 0).toBe(0);
    expect([r - bourse('r'), bourse('g')]).toEqual([96, g]);
  });

  it('il fait évaluer son objet par l’évaluateur du groupe engagé, qui l’identifie', () => {
    const anneau = { uid: 'anneau-r', label: 'Anneau', kind: 'misc', qualities: [], enc: 0, equipped: false, identified: false } as ItemInstance;
    const { banc, enReserve } = aLEchoppe([anneau]);
    banc.setState((s) => ecrireActeur(s, 'g', (h) => ({ ...h, skills: [...h.skills.filter((sk) => sk.id !== 'evaluation'), { id: 'evaluation', advances: 90, characteristic: 'intelligence' }] })));
    banc.getState().evaluerLObjet('anneau-r');
    const etape = etapeCourante(banc.getState);
    expect(etape).toMatchObject({ actorId: 'g', meta: { aEvaluer: 'anneau-r' } });
    banc.getState().ensemencerLeTirage(1);
    banc.getState().jetLancer('cascade', etape.id);
    expect(etapeCourante(banc.getState).result?.success).toBe(true);
    banc.getState().jetValider('cascade');
    expect(enReserve().items!.find((i) => i.uid === 'anneau-r')!.identified).not.toBe(false);
  });
});

/** Le tarif d'un acte de la sœur, et le refus d'une bourse qui ne le couvre pas. */
const TARIF = { gold: 0, silver: 5, brass: 0 };
const REFUS_DU_TARIF = { motif: 'bourseInsuffisante', cout: TARIF };

/** `unMembreEnReserve`, `r` blessé et seul à avoir une bourse (10 CO), au contact d'une sœur qui vend ses soins
 *  (`medicalAid`, 5 pa l'acte), payés par le groupe ou, `portee`, par la compagnie. MyEdO/game#5464 */
function aLHospice(portee?: 'compagnie', act: 'blessures' | 'chirurgie' = 'blessures') {
  const membre = unMembreEnReserve();
  const { banc } = membre;
  const soin: Extract<Effect, { type: 'medicalAid' }> = { type: 'medicalAid', entityId: { id: 'soeur' }, acts: [{ act, montant: { brass: 60 } }], ...(portee ? { portee } : {}) };
  const scene = emptyScene('hospice', 6, 6);
  scene.entities.push({ id: 'hs', kind: 'heroStart', pos: { x: 2, y: 2 } });
  scene.entities.push({
    id: 'soeur', kind: 'personnage', pos: { x: 3, y: 2 },
    statblock: { type: 'statblock', label: 'Sœur', char: { intelligence: 40 }, skills: [{ id: 'guerison', value: 80 }], talents: [{ id: 'chirurgie' }] },
    usable: { actions: [{ id: 'soigner', flow: { kind: 'effet', effet: soin } }] },
  } as never);
  banc.getState().chargerLeProjet({ scenes: [scene], entryId: 'hospice', projet: null });
  banc.setState((s) => ecrireActeur(s, ['g', 'r'], (h) => withBourseMoney(
    h.id === 'r' ? { ...h, wounds: { ...h.wounds, current: 1 }, conditions: [{ id: 'hemorragique', value: 1, unlockBy: 'surgery' }] } : h, h.id === 'r' ? { gold: 10, silver: 0, brass: 0 } : { gold: 0, silver: 0, brass: 0 }, idsDeTest,
  )));
  const bourse = (id: string) => toBrass(bourseOf(garanti(placeDuHeros(banc.getState(), id), id, 'héros placé').heros));
  const offre = () => gestesDExploration(banc.getState()).find((g) => g.gestes[0]?.verbe === 'jouerAction' && g.gestes[0].args[0] === 'soeur');
  return { ...membre, soin, bourse, offre };
}

describe('à l’hospice, un membre en réserve soigné par un PNJ qui vend ses soins (MyEdO/game#5464)', () => {
  it('payé par le groupe engagé, sans le sou : l’acte est refusé à l’offre, au verdict et au verbe', () => {
    const { banc, soin, offre } = aLHospice();
    expect(offre()?.refus).toEqual(REFUS_DU_TARIF);
    expect(actesDuSoinPayant(banc.getState(), soin, 'r')).toEqual([{ act: 'blessures', montant: TARIF, refus: REFUS_DU_TARIF }]);
    banc.getState().jouerAction('soeur', 'soigner');
    expect(banc.getState().medic).toBeNull();
  });

  it('payé par la compagnie : le réserviste se fait soigner, et sa bourse paie l’acte', () => {
    const { banc, soin, bourse, offre, enReserve } = aLHospice('compagnie');
    expect(offre()?.refus).toBeUndefined();
    expect(actesDuSoinPayant(banc.getState(), soin, 'r')).toEqual([{ act: 'blessures', montant: TARIF, refus: null }]);
    const avant = bourse('r');
    banc.getState().jouerAction('soeur', 'soigner');
    expect(banc.getState().medic?.patientId).toBe('r');
    seedBattleRng(1);
    lancerLeSoin(banc);
    validerLeSoin(banc);
    expect(avant - bourse('r'), 'la compagnie paie le tarif de l’acte').toBe(toBrass(TARIF));
    expect(enReserve().wounds.current).toBeGreaterThan(1);
  });

  it('une opération annulée avant son dé ne coûte rien à la compagnie, groupe vide ; sa première passe la paie', () => {
    const { banc, bourse } = aLHospice('compagnie', 'chirurgie');
    banc.setState((s) => ecrireActeur(s, 'r', (h) => ({ ...h, wounds: { ...h.wounds, current: h.wounds.max } })));
    banc.getState().mettreEnReserve('g');
    expect(banc.getState().party).toEqual([]);
    const avant = { g: bourse('g'), r: bourse('r') };
    banc.getState().jouerAction('soeur', 'soigner');
    expect(placeDuHeros(banc.getState(), 'r')?.heros.conditions.map((c) => c.id), 'le réserviste saigne encore au chevet de la sœur').toEqual(['hemorragique']);
    etapeDuSoinDe(banc);
    banc.getState().jetAnnuler('cascade');
    expect(banc.getState().pendingCascade).toBeNull();
    expect({ g: bourse('g'), r: bourse('r') }, 'rien n’est payé avant le dé').toEqual(avant);
    lancerLeSoin(banc);
    validerLeSoin(banc);
    expect({ g: bourse('g'), r: bourse('r') }, 'qui l’a reçue la paie, et lui seul').toEqual({ ...avant, r: avant.r - toBrass(TARIF) });
  });

  it('une compagnie qui ne couvre pas le tarif : l’acte est refusé', () => {
    const { banc, soin } = aLHospice('compagnie');
    banc.setState((s) => ecrireActeur(s, 'r', (h) => withBourseMoney(h, { gold: 0, silver: 4, brass: 0 }, idsDeTest)));
    expect(actesDuSoinPayant(banc.getState(), soin, 'r')).toEqual([{ act: 'blessures', montant: TARIF, refus: REFUS_DU_TARIF }]);
  });
});

describe('les verbes hors scène d’un membre en réserve', () => {
  it('il s’équipe d’un objet qu’il porte', () => {
    const { banc, enReserve } = unMembreEnReserve();
    const objet = (enReserve().items ?? []).find((i) => isWearable(i) && !i.inside)!;
    banc.getState().equiperLObjet(objet.uid, !objet.equipped);
    expect(enReserve().items!.find((i) => i.uid === objet.uid)!.equipped).toBe(!objet.equipped);
  });

  it('il crée une panoplie ; prendre une panoplie, verbe de scène, le refuse quand un engagé prend la sienne', () => {
    const { banc, enReserve } = unMembreEnReserve();
    /** Deux panoplies neuves du héros `id`, la première garnie de son arme de mêlée : son id, l'active restant une autre. */
    const panoplieNeuve = (heros: () => Combatant, id: string) => {
      const avant = heros().loadouts ?? [];
      banc.getState().creerLaPanoplie(id);
      const neuve = heros().loadouts!.find((l) => !avant.some((a) => a.id === l.id))!;
      const garnie = (heros().items ?? []).find((i) => i.kind === 'melee')!;
      banc.getState().garnirLaPanoplie(id, neuve.id, 'main', garnie.uid);
      expect(heros().loadouts!.find((l) => l.id === neuve.id)!.main).toBe(garnie.uid);
      banc.getState().creerLaPanoplie(id);
      expect(heros().activeLoadoutId).not.toBe(neuve.id);
      return neuve.id;
    };
    const engage = () => banc.getState().party.find((h) => h.id === 'g')!;
    const deLEngage = panoplieNeuve(engage, 'g');
    banc.getState().prendreLaPanoplie('g', deLEngage);
    expect(engage().activeLoadoutId, 'l’engagé prend sa panoplie').toBe(deLEngage);
    const deLaReserve = panoplieNeuve(enReserve, 'r');
    const active = enReserve().activeLoadoutId;
    banc.getState().prendreLaPanoplie('r', deLaReserve);
    expect(enReserve().activeLoadoutId).toBe(active);
  });

  it('il dépense ses PX en une Augmentation de Caractéristique de sa carrière', () => {
    const { banc, enReserve } = unMembreEnReserve();
    banc.setState((s) => ecrireActeur(s, 'r', (h) => ({ ...h, xp: 1000 })));
    const char = availableChars(levelsForCareer(enReserve().career ?? '', catalogueDuProcessus()), enReserve().careerLevel ?? 1)[0];
    const avant = enReserve();
    banc.getState().acheterLaCaracteristique('r', char);
    const apres = enReserve();
    expect(apres.xp).toBeLessThan(avant.xp!);
    expect(apres.charAdvances?.[char] ?? 0).toBe((avant.charAdvances?.[char] ?? 0) + 1);
  });

  it('il écrit son historique, qui se persiste', () => {
    const { banc, enReserve, persistes } = unMembreEnReserve();
    banc.getState().ecrireLHistorique('r', { motivation: 'vengeance' });
    expect(enReserve().motivation).toBe('vengeance');
    expect(persistes[persistes.length - 1]).toBe(enReserve());
  });

  it('il se fait soigner à l’infirmerie, par un soigneur du groupe engagé', () => {
    const { banc, enReserve } = unMembreEnReserve();
    banc.setState((s) => ecrireActeur(s, ['g', 'r'], (h) => (h.id === 'g'
      ? { ...h, skills: [...h.skills.filter((sk) => sk.id !== 'guerison'), { id: 'guerison', advances: 60, characteristic: 'intelligence' }] }
      : { ...h, wounds: { ...h.wounds, current: 1 } })));
    banc.getState().ouvrirLeMedecin('r');
    expect(banc.getState().medic?.patientId).toBe('r');
    const soin = soinTenu(banc.getState())!;
    expect([soin.targetId, soin.healerId]).toEqual(['r', 'g']);
    seedBattleRng(1);
    lancerLeSoin(banc);
    const reserves = banc.getState().compagnies;
    validerLeSoin(banc);
    expect(enReserve().wounds.current).toBeGreaterThan(1);
    expect(banc.getState().compagnies, 'le soin en place se notifie (`touchActors`)').not.toBe(reserves);
  });

  it('l’infirmerie le propose comme patient, et le soigne par défaut quand il est le seul blessé', () => {
    const { banc } = unMembreEnReserve();
    const blesser = (ids: string[]) => banc.setState((s) => ecrireActeur(s, ids, (h) => ({ ...h, wounds: { ...h.wounds, current: 1 } })));
    banc.setState((s) => ecrireActeur(s, 'g', (h) => ({ ...h, skills: [...h.skills.filter((sk) => sk.id !== 'guerison'), { id: 'guerison', advances: 60, characteristic: 'intelligence' }] })));
    blesser(['r']);
    banc.getState().ouvrirLeMedecin();
    expect(banc.getState().medic?.patientId).toBe('r');
    banc.setState({ medic: null });
    blesser(['g']);
    banc.getState().ouvrirLeMedecin('g');
    banc.getState().fenetreChoisir('infirmerie', 'patient', 'r');
    expect(banc.getState().medic?.patientId).toBe('r');
  });

  it('utiliser son consommable, geste du groupe engagé, lui est refusé par l’offre et par le verbe', () => {
    const { banc, enReserve } = unMembreEnReserve();
    const potion = (id: string) => ({ ...garanti(itemFromTrappingById('potion-de-guerison', idsDeTest), 'potion-de-guerison', 'objet'), uid: `potion-${id}` });
    banc.setState((s) => ecrireActeur(s, ['g', 'r'], (h) => ({ ...h, wounds: { ...h.wounds, current: 1 }, items: [...(h.items ?? []), potion(h.id)] })));
    expect(gestesDeLObjet(banc.getState(), 'g', 'potion-g')?.utiliser?.refus, 'l’engagé blessé boit sa potion').toBeNull();
    expect(gestesDeLObjet(banc.getState(), 'r', 'potion-r')?.utiliser?.refus).toEqual({ motif: 'objetHorsDesHeros' });
    banc.getState().utiliserLObjet('potion-r');
    expect(enReserve().items!.some((i) => i.uid === 'potion-r')).toBe(true);
  });

  it('hors combat, un engagé lui donne un objet ; poser au sol, qui exige d’être en scène, lui est refusé', () => {
    const { banc, enReserve } = unMembreEnReserve();
    const scene = emptyScene('scene-test', 6, 6);
    scene.entities.push({ id: 'hs', kind: 'heroStart', pos: { x: 2, y: 2 } });
    banc.getState().chargerLeProjet({ scenes: [scene], entryId: 'scene-test', projet: null });
    const engage = banc.getState().party.find((h) => h.id === 'g')!;
    const donne = (engage.items ?? []).find((i) => !i.inside && !i.container && !i.equipped && i.trappingId !== BOURSE_TRAPPING_ID)!;
    expect(gestesDeLObjet(banc.getState(), 'g', donne.uid)?.poser.refus, 'l’engagé, en scène, pose son objet').toBeNull();
    banc.getState().transmettreLObjet(donne.uid, 'r');
    expect(enReserve().items!.some((i) => i.uid === donne.uid), 'l’objet passe à la réserve').toBe(true);
    expect(gestesDeLObjet(banc.getState(), 'r', donne.uid)?.poser.refus).toEqual({ motif: 'poserHorsDuGroupe', porteur: nomDe(enReserve()), objet: dataLabel(itemLabel(donne)) });
    banc.getState().poserLObjet(donne.uid);
    expect(enReserve().items!.some((i) => i.uid === donne.uid), 'il le garde').toBe(true);
  });

  it('ses objets, ses panoplies et lui-même comme porteur se désignent hors combat', () => {
    const { banc, enReserve } = unMembreEnReserve();
    const s = banc.getState();
    const heros = enReserve();
    expect(DESIGNATIONS.IdDObjet.lire(s)).toEqual(expect.arrayContaining((heros.items ?? []).map((i) => i.uid)));
    expect(DESIGNATIONS.IdDePanoplie.lire(s)).toEqual(expect.arrayContaining((heros.loadouts ?? []).map((l) => l.id)));
    expect(DESIGNATIONS.IdDePorteur.lire(s)).toContain('r');
  });
});
