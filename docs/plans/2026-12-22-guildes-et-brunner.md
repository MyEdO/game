# Les guildes de chasseurs de primes et Brunner (MyEdO/game#7467, dernier lot)

Ticket: #7467

Atlas : `docs/raw/4e/hors-la-loi.md` (DSLF 102, 104, 105). Socle : `Casier.mandats` et ses avis (`noyau/mandats.ts`), l'adhésion d'un héros à
un établissement (`noyau/adhesions.ts`), l'IA qui sert un contrat (`prendreUneOffre`).

## Cadrage

- **But réel** : dans une ville à guilde, un avis placardé ne se prend que par les siens, et on la rejoint. Brunner chasse les plus gros gibiers,
  le héros chef de bande compris, et renseigne qui lui paie un verre.
- **Critère de fini** : suites de noyau : hors de la guilde, l'avis placardé est refusé avec sa raison, un mandat remis reste ouvert ; membre, l'avis se prend ; le
  quota dû le referme ; une compagnie à contrat minimal laisse la petite prime. Chroniques : Brunner ne porte que des mandats d'au moins vingt couronnes.
- **Ne change pas** : aucun écran, aucun verbe, aucune op neufs.
- **Irréversible** : rien.

Un juge neuf a relu ce plan le 2026-12-22 et l'a accepté sous seize corrections, portées ici.

## Inventaire

| Besoin | Existant étendu |
|---|---|
| Une guilde qu'on rejoint et à qui l'on doit un quota | sorte à `quotaParNiveau`, Activité à op `adherer`, `quotasDeCloture` (gang, bande) |
| « En être » | Condition `etablissements.adhesion` (`aRejoindre`, `enDette`) : une valeur de plus, `membre`, sur `etablissementsDesSiens` |
| La compagnie de la faction qui tient la guilde | `tenuParLeGroupe` (`engine/factions.ts`), jugé sur la compagnie évaluée |
| Une offre fermée qui dit pourquoi | `champsDAcces` (`when`, `refus`) |
| Une compagnie qui ne prend que les gros contrats | `ProfilDeCompagnie.ordres`, à côté de `seuilDeRepli` |
| Brunner est ici ; un mandat de plus | Condition `presente` ; op `leverDesCompagnies`, comme `trainer-au-tribunal` |

## Modèle

**L'avis placardé.** L'op `mandat` et `Mandat` gagnent `placarde?: true` : affiché à tous, non remis à un chasseur. Le portent les trois primes d'un fugitif de
`avis-de-recherche` et les rangées 6 à 8 de `mandat-du-tribunal`, dont l'agent « can post wanted bills » (DSLF 104 l.86-88).

**La guilde.** Une sorte `guilde-de-chasseurs-de-primes` : `quotaParNiveau: 1`, un niveau, et deux champs neufs de sorte, `avisSous` (Condition) et `refusDesAvis` : l'accès réservé des avis
placardés de la ville où elle est bâtie, que `offreDuMandat` pose sur leur offre. Sa Condition : `etablissements` à `adhesion: 'membre'`. La guilde de Nuln est tenue par la faction des chasseurs
de primes : ses compagnies de l'IA en sont, sans quota.

**Rejoindre.** Une Activité `rejoindre-la-guilde-des-chasseurs`, sur le modèle de `rejoindre-un-gang` : Test de Ragot Facile.

**Le chef recherché.** `avis-de-recherche` donne 40 couronnes à qui tient une bande, 80 à qui tient un fief, mort ou vif, non placardés, dès un délit Modéré.

**Brunner.** Une faction `brunner`, sans relation : les chasseurs présents ne se battent pas à ses côtés. Un profil, lui seul, au but des limiers ; une compagnie de départ à
Altdorf, où siège le juge qui lui donne ses mandats (DSLF 105 l.41-43). Aucune levée. `ordres.contratMin`, en sous de cuivre : l'IA écarte les contrats dont le
solde est moindre (`contratsRetenus`) ; 20 couronnes (DSLF 105 l.43). La faction n'entre dans les `presences` d'aucun lieu : la Condition `presente` resterait vraie sans lui.

**Le verre.** Une offre de donnée aux tavernes d'Altdorf et de Nuln, sous `presente { faction: brunner }`, qui prend le tour : Test de Savoir (Région) ; reconnu, un `choix` au prix d'un verre
de spiritueux ; payé, `leverDesCompagnies` d'un recherché.

**Contenus.** Chroniques : la guilde à Nuln (DSLF 104 l.33) ; Brunner ; le verre. Ubersreik n'est pas une ville à guilde.

## Lectures et valeurs maison

- P46. Le quota de la guilde est celui d'un gang ; son admission, un Ragot Facile : le livre ne dit ni l'un ni l'autre.
- P47. La guilde ferme la prise de l'avis, là où le livre réserve la prime (« allowed to claim », DSLF 104 l.39) : une chasse déjà prise se paie, quota dû ou non. L'indépendant prend les mandats
  non placardés (« allowed to bid ») ; la préférence donnée aux membres (« usually ») n'est pas tirée.
- P48. Les charges d'une prise illégale (DSLF 104 l.39) ne naissent pas : sans l'avis, une compagnie n'a pas de chasse, donc ni sommation ni prime.
- P49. La guilde ne plaide pas et ne renvoie personne (DSLF 104 l.35) : au jeu, un agent paie toujours la prime due, et une chasse ne se trompe jamais de cible, donc ni litige ni innocent tué.
- P50. Est placardé l'avis d'un fugitif, à partir du délit Modéré, et le mandat d'un évadé ; ni celui d'un chef ou d'un roi, ni celui que vaut une complication de brigandage. Le livre dit les avis « usually
  reserved for the most dangerous outlaws » (DSLF 102 l.9) sans tracer la limite.
- P51. De deux mandats contre un même héros au même lieu, le plus cher reste, avec son affichage ; à égalité, le premier.
- P52. Le hors-la-loi de Niveau 3 ou 4 que chasse Brunner (DSLF 105 l.37) est, au jeu, celui qui tient une bande ou un fief : ces Niveaux le demandent.
- P53. Brunner chasse seul (DSLF 105 l.21, l.25). Le livre dit qu'on ne s'en défait qu'en prouvant son accusateur corrompu (l.47) : au jeu, un procès ou une peine purgée ferment le mandat, donc sa chasse, écart
  assumé. Les associés qu'il engage, le Prince noir et le juge Vaulkberg sont matière à scénario. Mort, il ne revient pas.
- P54. Reconnaître Brunner (DSLF 105 l.25) : Savoir (Région), le « Lore (Local) » des carrières, Intermédiaire (+0) ; le verre coûte 4 sous et vaut un mandat, tiré comme les autres, donc parfois de ceux que Brunner
  prend aussi ; à quatre recherchés cachés, le verre est bu pour rien.
- P55. L'évadé est recherché pour le délit qui le tenait en geôle, même jugé : 8, 10 ou 15 couronnes, mort ou vif, selon que ce délit est Modéré, Grave ou Odieux (DSLF 104 l.86-88) ; aucune prime pour un délit
  Mineur, que la table ne cite pas. Repris, il en répond de nouveau.
- P56. Mis en geôle, un héros n'est plus recherché par le tribunal (DSLF 085 l.11) : libéré par son protecteur, il est libre (DSLF 092), au contraire de l'évadé. Le mandat d'un poseur court toujours.
