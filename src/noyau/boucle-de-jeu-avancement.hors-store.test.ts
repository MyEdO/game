/** L'avancement par PX au banc du noyau. */
import { elanFixe } from '../engine/elan.testkit';
import { describe, it, expect } from 'vitest';
import { flowFromEffects } from './monde/flow';
import { buildAdvancementView } from './monde/advancement';
import type { Combatant } from '../engine/types';
import { refLabel } from '../data/index';
import { caracDeProfil, blessuresPosees } from '../engine/characteristics';
import { humanizeRefus } from './codex/refus';
import { poserLeGroupe } from './marcheDuGroupe';
import { combattantDeTest, blessuresDeBase, blessuresSurLeProfil } from '../engine/combattantDeTest.testkit';
import { nomDe } from '../engine/nom';
import { creneauxDuHeros, designationDeCompetence } from './progressionDuHeros';
import { banc, poserLeBancDeJeu } from './boucleDeJeu.testkit';
import { emptyScene } from './monde/sceneNeuve';

poserLeBancDeJeu();

describe('Avancement par PX (store) — câblage moteur', () => {
  const mkHero = (over: Partial<Combatant> = {}): Combatant =>
    combattantDeTest({
      id: 'h',
      label: 'H',
      camp: 'groupe',
      species: 'humains-reiklander',
      career: 'agitateur', // Niveau 1 « Pamphlétaire » : caracs CT/Int/Soc, comp. Charme/Ragot, talent Sociable
      careerLevel: 1,
      characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
      wounds: blessuresDeBase(12),
      advantage: elanFixe(0),
      conditions: [],
      weapons: [],
      armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
      skills: [
        { id: 'charme', characteristic: 'sociabilite', advances: 0 }, // in-carrière
        { id: 'esquive', characteristic: 'agilite', advances: 0 }, // hors-carrière
      ],
      talents: [],
      movement: 4,
      xp: 0,
      charAdvances: {},
      ...over,
    });

  const set1 = (h: Combatant) => banc.setState({ party: [h] });
  const h0 = () => banc.getState().party[0];

  it('acheterLaCaracteristique in-carrière (CT) : +1 valeur, +1 augmentation, coût 25', () => {
    set1(mkHero({ xp: 1000 }));
    banc.getState().acheterLaCaracteristique('h', 'capacite-de-tir');
    expect(h0().characteristics['capacite-de-tir']).toBe(31);
    expect(h0().charAdvances!['capacite-de-tir']).toBe(1);
    expect(h0().xp).toBe(975);
  });

  it('acheterLaCaracteristique hors-carrière (CC) : coût doublé (50)', () => {
    set1(mkHero({ xp: 1000 }));
    banc.getState().acheterLaCaracteristique('h', 'capacite-de-combat');
    expect(h0().xp).toBe(950);
  });

  it('acheterLaCaracteristique recalcule les Blessures quand le Bonus d’Endurance monte', () => {
    const h = mkHero({
      xp: 1000,
      characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 39, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
    });
    set1(blessuresSurLeProfil({ ...h, wounds: blessuresPosees(h) }));
    expect(h0().wounds.max).toBe(12);
    banc.getState().acheterLaCaracteristique('h', 'endurance'); // 39→40 : BE 3→4, Blessures = BF + 2·BE + BFM = 3 + 8 + 3 = 14
    expect(h0().characteristics.endurance).toBe(40);
    expect(h0().wounds.max).toBe(14);
    expect(h0().wounds.current).toBe(14);
  });

  it('Voyageur aguerri : la région achetée est de carrière, 10 PX, et ferme les autres (LDB 11 l.204)', () => {
    set1(mkHero({ xp: 1000, talents: [{ talentId: 'voyageur-aguerri', times: 1 }] }));
    const regions = () => buildAdvancementView(banc.getState(), h0()).skills.flatMap((r) => (r.skill.id === 'savoir' && r.inCareer ? [r.skill.spec] : []));
    expect(regions()).toEqual(expect.arrayContaining(['altdorf', 'reikland']));
    expect(regions()).not.toContain('region');
    banc.getState().acheterLaCompetence('h', { id: 'savoir', spec: 'altdorf' });
    expect([h0().xp, regions().includes('altdorf'), regions().includes('reikland')]).toEqual([990, true, false]);
    banc.getState().acheterLaCompetence('h', { id: 'savoir', spec: 'reikland' });
    expect([h0().xp, h0().skills.filter((x) => x.id === 'savoir').map((x) => x.spec)]).toEqual([990, ['altdorf']]);
  });

  it('acheterLaCompetence : Compétence connue in-carrière (Charme) +1, coût 10', () => {
    set1(mkHero({ xp: 1000 }));
    banc.getState().acheterLaCompetence('h', { id: 'charme' });
    expect(h0().skills.find((s) => s.id === 'charme')!.advances).toBe(1);
    expect(h0().xp).toBe(990);
  });

  it('acheterLaCompetence : acquiert une Compétence de carrière non connue (Ragot) à advances 1', () => {
    set1(mkHero({ xp: 1000 }));
    banc.getState().acheterLaCompetence('h', { id: 'ragot' });
    const ragot = h0().skills.find((s) => s.id === 'ragot');
    expect(ragot).toBeTruthy();
    expect(ragot!.advances).toBe(1);
    expect(h0().xp).toBe(990);
  });

  it('acheterLaCompetence : refuse une Compétence hors-carrière non connue', () => {
    set1(mkHero({ xp: 1000 }));
    banc.getState().acheterLaCompetence('h', { id: 'natation' }); // ni connue, ni in-carrière
    expect(h0().skills.find((s) => s.id === 'natation')).toBeUndefined();
    expect(h0().xp).toBe(1000);
  });

  it('acheterLeTalent in-carrière (Sociable) : créé à times 1, coût 100', () => {
    set1(mkHero({ xp: 1000 }));
    banc.getState().acheterLeTalent('h', { id: 'sociable' });
    expect(h0().talents.find((t) => t.talentId === 'sociable')!.times).toBe(1);
    expect(h0().xp).toBe(900);
  });

  it('acheterLeTalent hors-carrière : refusé (LDB 07 l.93)', () => {
    set1(mkHero({ xp: 1000 }));
    banc.getState().acheterLeTalent('h', { id: 'tres-fort' }); // hors Niveau Agitateur
    expect(h0().talents.find((t) => t.talentId === 'tres-fort')).toBeUndefined();
    expect(h0().xp).toBe(1000);
  });

  it('changerDeCarriere : 200 (non complété) + 100 (autre Classe, LDB 07 l.144) ; niveau 1 imposé', () => {
    // Agitateur (Citadins) → Érudit (Lettrés) : 200 + 100 PX.
    set1(mkHero({ xp: 350 }));
    banc.getState().changerDeCarriere('h', 'erudit', 2); // niveau ≠ 1 → refusé (LDB 07 l.144)
    expect(h0().career).toBe('agitateur');
    banc.getState().changerDeCarriere('h', 'erudit', 1);
    expect(h0().career).toBe('erudit');
    expect(h0().careerLevel).toBe(1);
    expect(h0().xp).toBe(50);
  });

  it('changerDeCarriere : même Classe = pas de surcoût (Agitateur → Artisan, Citadins)', () => {
    set1(mkHero({ xp: 250 }));
    banc.getState().changerDeCarriere('h', 'artisan', 1);
    expect(h0().career).toBe('artisan');
    expect(h0().xp).toBe(50);
  });

  it('changerDeCarriere : monter au niveau suivant refusé tant que le niveau n\'est pas complété (LDB 07 l.137)', () => {
    set1(mkHero({ xp: 1000 }));
    banc.getState().changerDeCarriere('h', 'agitateur', 2);
    expect(h0().careerLevel).toBe(1); // refusé
    expect(h0().xp).toBe(1000);
  });

  it('acheterLeTalent : Maxi 1 respecté (Lire/Écrire ×2 refusé, LDB 10)', () => {
    set1(mkHero({ xp: 1000 })); // Pamphlétaire : Lire/Écrire in-carrière
    banc.getState().acheterLeTalent('h', { id: 'lire-ecrire' });
    expect(h0().talents.find((t) => t.talentId === 'lire-ecrire')!.times).toBe(1);
    banc.getState().acheterLeTalent('h', { id: 'lire-ecrire' });
    expect(h0().talents.find((t) => t.talentId === 'lire-ecrire')!.times).toBe(1); // Maxi atteint
    expect(h0().xp).toBe(900);
  });

  it('acheterLeTalent : Haine au Maxi (Bonus de Force Mentale) refuse un groupe neuf (LDB 10 l.18, l.546)', () => {
    // Flagellant Niveau 2 : « Haine (Hérétiques) » in-carrière ; FM 30 → Maxi 3.
    set1(mkHero({ xp: 1000, career: 'flagellant', careerLevel: 2, talents: [{ talentId: 'haine', spec: 'peau-verte', times: 3 }] }));
    banc.getState().acheterLeTalent('h', { id: 'haine', spec: 'heretiques' });
    expect(h0().talents.some((t) => t.talentId === 'haine' && t.spec === 'heretiques')).toBe(false);
    expect(h0().xp).toBe(1000);
    set1(mkHero({ xp: 1000, career: 'flagellant', careerLevel: 2, talents: [{ talentId: 'haine', spec: 'peau-verte', times: 2 }] }));
    banc.getState().acheterLeTalent('h', { id: 'haine', spec: 'heretiques' });
    expect(h0().talents.find((t) => t.talentId === 'haine' && t.spec === 'heretiques')?.times).toBe(1);
  });

  it('acheterLeTalent : « +5 Caractéristique de départ » passif à l\'achat (Guerrier né, LDB 10)', () => {
    set1(mkHero({ xp: 1000, career: 'soldat' })); // Recrue : Guerrier né in-carrière
    banc.getState().acheterLeTalent('h', { id: 'guerrier-ne' });
    // La valeur brute reste inchangée (passif non cuit) ; caracDeProfil lit le charMod du talent.
    expect(h0().characteristics['capacite-de-combat']).toBe(30); // base INCHANGÉE
    expect(caracDeProfil(h0(), 'capacite-de-combat')).toBe(35); // base + passif Guerrier né = 35
    expect(h0().charAdvances!['capacite-de-combat'] ?? 0).toBe(0); // « ne compte pas comme des Augmentations »
    expect(h0().xp).toBe(900);
  });

  it('désigne à l’avance le créneau de Compétence du niveau exact, sans achat ni changement de niveau', () => {
    const heros = mkHero({ career: 'erudit', xp: 1000 });
    const option = { id: 'savoir', spec: 'histoire' };
    const verdict = designationDeCompetence(heros, 2, option);
    if ('refus' in verdict) throw new Error(humanizeRefus(verdict.refus));

    const choix = Object.entries(verdict.heros.careerSlotChoices?.erudit ?? {});
    expect(choix).toHaveLength(1);
    const [[creneau, retenue]] = choix;
    expect(retenue).toBe('savoir|histoire');
    expect(creneauxDuHeros(heros)).not.toContain(creneau);
    expect(creneauxDuHeros({ ...heros, careerLevel: 2 })).toContain(creneau);
    expect(heros.careerSlotChoices?.erudit).toBeUndefined();
    expect(verdict.heros).toMatchObject({ careerLevel: heros.careerLevel, xp: heros.xp, skills: heros.skills });

    set1(heros);
    banc.getState().designerLeCreneau(heros.id, creneau, option);
    expect(h0().careerSlotChoices?.erudit).toBeUndefined();
    expect(designationDeCompetence(verdict.heros, 2, { id: 'savoir', spec: 'loi' })).toEqual({ refus: { motif: 'alreadyDesignated' } });
    expect(designationDeCompetence(heros, 5, option)).toEqual({ refus: { motif: 'unknownSlot', qui: nomDe(heros) } });
  });

  it('emplacement « (Au choix) » : désignation gratuite d\'un talent d\'espèce, puis montée ×2 à 200 PX', () => {
    // Conseiller (Niveau 1) : « Savoir-vivre (Au choix) ». Le héros possède déjà
    // Savoir-vivre (Criminels) ×1 (espèce) — cas utilisateur « Sens aiguisé (Goût) ».
    set1(mkHero({ xp: 1000, career: 'conseiller', talents: [{ talentId: 'savoir-vivre', spec: 'criminels', times: 1 }] }));
    const view = buildAdvancementView(banc.getState(), h0());
    const slot = view.talents.find((t) => t.entry === 'Savoir-vivre (Au choix)')!;
    // `option.label` est la clé de câblage OPAQUE (refKey) ; `display` porte le texte.
    expect(slot.options!.some((o) => o.display === 'Savoir-vivre (Criminels)' && o.owned)).toBe(true);
    // Avant désignation : l'achat direct passe par le slot libre (auto-désignation) — ici on
    // teste la DÉSIGNATION explicite (0 PX) puis la montée.
    banc.getState().designerLeCreneau('h', slot.slotKey, { id: 'savoir-vivre', spec: 'criminels' });
    expect(h0().careerSlotChoices?.['conseiller']?.[slot.slotKey]).toBe('savoir-vivre|criminels');
    expect(h0().xp).toBe(1000); // gratuit
    banc.getState().acheterLeTalent('h', { id: 'savoir-vivre', spec: 'criminels' });
    expect(h0().talents.find((t) => refLabel('talents', { id: t.talentId, spec: t.spec }) === 'Savoir-vivre (Criminels)')!.times).toBe(2);
    expect(h0().xp).toBe(800); // 2ᵉ acquisition = 200 PX (LDB 07 l.105)
    // Le slot étant désigné, une AUTRE spec est hors carrière → refusée (l.97).
    banc.getState().acheterLeTalent('h', { id: 'savoir-vivre', spec: 'nobles' });
    expect(h0().talents.find((t) => refLabel('talents', { id: t.talentId, spec: t.spec }) === 'Savoir-vivre (Nobles)')).toBeUndefined();
  });

  it('emplacement « (Au choix) » : l\'achat via un slot libre le DÉSIGNE automatiquement', () => {
    set1(mkHero({ xp: 1000, career: 'conseiller' }));
    banc.getState().acheterLeTalent('h', { id: 'savoir-vivre', spec: 'nobles' });
    expect(h0().talents.find((t) => refLabel('talents', { id: t.talentId, spec: t.spec }) === 'Savoir-vivre (Nobles)')!.times).toBe(1);
    expect(Object.values(h0().careerSlotChoices?.['conseiller'] ?? {})).toContain('savoir-vivre|nobles');
    // Slot consommé : une autre spec n'est plus achetable dans CETTE carrière.
    banc.getState().acheterLeTalent('h', { id: 'savoir-vivre', spec: 'criminels' });
    expect(h0().talents.find((t) => refLabel('talents', { id: t.talentId, spec: t.spec }) === 'Savoir-vivre (Criminels)')).toBeUndefined();
  });

  it('op px sur le groupe : octroie les PX à TOUT le groupe (via trigger)', () => {
    const a = mkHero({ id: 'a', xp: 0 });
    const b = mkHero({ id: 'b', xp: 50 });
    const scene = emptyScene('scene-test', 6, 6);
    scene.id = 'xp-scene';
    scene.entities.push({ id: 'hs', kind: 'heroStart', pos: { x: 0, y: 0 } });
    scene.triggers.push({ id: 't-xp', rect: { x: 2, y: 0, w: 1, h: 1 }, once: true, flow: flowFromEffects([{ type: 'ops', on: 'groupe', ops: [{ op: 'px', amount: 100 }] }]) });
    banc.setState({ party: [a, b] });
    banc.getState().lancerLaScene(scene);
    poserLeGroupe(banc.getState, banc.setState, { x: 2, y: 0 }); // entre dans la zone du trigger
    const st = banc.getState();
    expect(st.party.find((h) => h.id === 'a')!.xp).toBe(100);
    expect(st.party.find((h) => h.id === 'b')!.xp).toBe(150);
  });
});
