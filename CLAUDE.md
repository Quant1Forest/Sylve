# Sylve

Application de gestion pour un entrepreneur de travaux forestiers. Un seul
fichier HTML servi, recollé depuis `sources/` sans rien transformer ; aucune
dépendance, tout fonctionne hors ligne.

Version courante : **4.99.1-20261210-1800**

---

## Pour qui

Un entrepreneur de travaux forestiers, seul sur son entreprise. Travaux
sylvicoles : plantation, protections, dégagement, début de cycle. Pas
d'abattage à titre principal.

Sylve est son outil, pas un produit. Il sert le téléphone dans la poche et les
mains dans la terre.

**Comment travailler ensemble :**

- Les retours arrivent dictés depuis le téléphone, souvent mal transcrits :
  lire l'intention plutôt que les mots.
- Poser des **questions de cadrage** plutôt que supposer. Un point ouvert se
  pose explicitement, il ne se tranche pas seul.
- Réponses **courtes**. Ni listes exhaustives, ni précautions oratoires.
- Avancer **module par module**, corriger d'un bloc, rendre la liste écrite de
  ce qui a changé.
- **« Continuer » n'est jamais un accord.** Ce mot vient d'un bouton de
  l'interface, pas d'une intention. Un silence non plus. Attendre un oui
  explicite avant toute modification structurelle. Cette règle a déjà coûté
  cher : voir *Le chantier des rendements*, dans `docs/rendements.md`.
- Le vocabulaire technique ne va pas de soi. « commit », « push », « service
  worker », « cache » demandent une explication en français courant, une fois,
  sans condescendance. Un mot lâché sans être expliqué bloque la conversation.
- Pour le visuel, juger sur pièce : fabriquer une maquette HTML autonome
  plutôt que décrire une intention. Les maquettes vont dans `maquettes/`, qui
  n'est pas versionné : elles servent à trancher, puis n'ont plus d'objet.
- **Le dépôt est public.** Rien qui identifie l'utilisateur n'y entre : ni nom,
  ni commune, ni statut, ni chiffres réels. Ce fichier compris. Le vocabulaire
  métier (micro-BIC, MSA) est autre chose : ce sont des fonctions de
  l'application, elles restent.

---

## Règles de travail

- **Ne lire un fichier de `docs/` que si la tâche touche son thème** (voir
  *Où trouver quoi*, plus bas). **Travailler dans le fichier de `sources/`
  de la partie concernée** (tableau dans *Structure*) ; pour chercher à
  travers les parties, grep sur `sources/`. Jamais dans `index.html` : il est
  fabriqué.
- **Les priorités sont décidées hors de cette conversation.** Exécuter le lot
  demandé, ne pas en ouvrir d'autres. Ce qui est repéré en chemin se note dans
  les remontées du rapport.
- **En fin de lot**, déplacer dans `docs/` ou `docs/archives/` ce qui est
  terminé. CLAUDE.md ne garde que ce qui sert pour la suite.
- **Rapport de fin de lot** : l'écrire dans `rapports/AAAA-MM-JJ-<nom-du-lot>.md`
  **et** l'afficher. Quatre rubriques, en français courant, court, sans jargon :
  1. **Ce qui a changé** ;
  2. **Où le voir dans l'application** — chemin écran par écran ;
  3. **À tester sur le téléphone** — gestes précis et résultat attendu ;
  4. **Remontées** — problèmes vus, questions, idées hors lot.

  `rapports/` n'est pas versionné : il reste sur ce poste.

---

## Vérifier avant de livrer

```bash
npm install        # une seule fois : jsdom
npm run controle   # fabrication + vérificateur + service worker + tests + largeur (Chrome) + conformité
npm run controle -- --dates   # en plus : les scénarios du temps au 1er et au dernier jour du mois
```

Doit afficher **« index.html fabriqué »**, puis **« Bon pour livraison »**,
puis **« le service worker tient »** (33 vérifications), puis la suite au
vert — 3376 à ce jour — puis **« largeur : … aucune page plus large que l’écran »** (mesure dans un vrai Chrome à 320 et 360 px, `outils/largeur.js` ; sans Chrome elle le dit et passe), puis **« Sylve.html est conforme »**.

Compter **trois à six minutes** : 187 à 260 s aux lots 4b, 5b et c1, 342 s au lot d2 (selon la charge du poste ;
17 minutes avant, en séquentiel). **Avec `--dates`, sept à dix minutes** : les scénarios du
temps rejoués le 1er puis le dernier jour d'un mois (927 vérifications chacun au lot e ;
`SYLVE_DATE` et `--motif=`, `docs/tests-et-pieges.md`). À lancer **sur demande**, et
avant de livrer un lot qui touche à l'Agenda, aux journées ou à Aujourd'hui (décidé le
01/11), ou à Argent ▸ Mois (lot d1 : « argent ▸ mois » est dans le motif). Les scénarios se jouent en
parallèle, un processus par cœur moins un ; le contrôle affiche à la fin le
temps de chaque étape. Ne jamais revenir à une attente devinée dans les tests :
`ouvrir()` sonde `data-pret` — pourquoi, et ce qui reste long, dans
`docs/tests-et-pieges.md`.

**Pour déboguer un scénario, le passage séquentiel d'avant** (un processus,
dans l'ordre, sortie en direct) :

```bash
npm run controle -- --sequentiel
node outils/tests.js index.html "nom du scénario" --sequentiel
```

Autres options : `--processus=N` (par défaut cœurs − 1, ou `SYLVE_PROCESSUS`),
`--durees` (où le temps passe). Un filtre qui ne retient qu'un scénario se joue
de lui-même en séquentiel. Le contrôle refuse de passer au vert si un
processus meurt ou si un scénario se perd en route.

**Une correction sans vérification qui la couvre n'est pas finie.** Chaque
changement de comportement s'accompagne d'un scénario dans `outils/tests.js`.
C'est la règle la plus importante du projet : elle a déjà rattrapé plusieurs
régressions silencieuses.

**Et un contrôle qu'on n'a jamais vu échouer ne prouve rien.** Avant
d'adopter une vérification, la casser exprès et s'assurer qu'elle crie. Trois
fois déjà, un contrôle passait au vert sans rien examiner (récits dans
`docs/tests-et-pieges.md`). Une vérification doit se croiser avec une source
écrite ailleurs, pour d'autres raisons.

**Un seul passage, à la fin** : écrire le code et ses scénarios, puis
contrôler l'ensemble une fois, avant de rendre la liste de ce qui a changé.

**Pour casser un contrôle exprès, filtrer.** `outils/tests.js` prend un
troisième argument : seuls les scénarios dont le nom le contient sont joués.

```bash
node outils/tests.js index.html "double compte"
```

Scripts séparés si besoin : `npm run verifier`, `npm test`,
`npm run construire`.

---

## Livrer

**Une version = une mise à jour qu'il valide**, pas un lot de travail.
Plusieurs séances de corrections peuvent s'accumuler sous le même numéro :
il ne monte qu'au moment d'envoyer. Sinon chaque numéro perd son sens : il
doit correspondre à ce qu'il a réellement vu changer sur son téléphone.

**La 5.0 sera la version jugée aboutie** — partie Entreprise finie, telle
que l'utilisateur la veut sur le terrain. D'ici là on reste en 4.x : le
chiffre du milieu monte à chaque lot qui change quelque chose de visible.

Le dépôt est publié par GitHub Pages : ce qui est poussé sur `main` devient
l'application, et le téléphone propose la mise à jour à la prochaine ouverture
avec du réseau. Un `git push` est donc une publication, pas une sauvegarde.

**Un correctif part seul. Une modification se demande** (règle du 18 août
2026 : ce qu'il valide, il ne le juge qu'une fois l'application en main).

**Part sans rien demander** — un correctif : réparer un comportement décrit
comme cassé, sans changer ce que l'application propose. Un libellé faux, un
alignement, un calcul erroné, une garde manquante, un bouton qui ne répond
pas. Condition ferme : le contrôle au vert **et** le scénario qui couvre la
correction écrit.

**Attend son feu vert** — une modification : tout ce qui ajoute, retire ou
déplace quelque chose. Un écran, un module, un onglet, un champ, une règle
métier, une couleur qu'il n'a pas demandée. Et **tout ce qui touche à ses
données existantes** : migration, création en masse, suppression.

**Dans le doute, c'est une modification.** Se tromper en demandant coûte un
message ; se tromper en publiant met sur son téléphone quelque chose qu'il
n'a pas voulu.

Livrer suppose aussi d'avoir monté la `VERSION` dans `sources/installation.js`
**et** dans `sw.js` — sans quoi les téléphones déjà installés continuent de servir
l'ancien code. Le vérificateur refuse de passer si les deux divergent.

---

## Structure

| Fichier | Rôle |
|---|---|
| `sources/` | **L'application en morceaux** : on travaille ici. `assemblage.txt` dit l'ordre de recollage et porte les balises. |
| `index.html` | **Fabriqué** depuis `sources/` par `outils/construire.js` (~20 700 lignes). Ne jamais l'éditer. |
| `Sylve.html` | Version autonome, fabriquée depuis `index.html`. Ne jamais l'éditer à la main. |
| `sw.js` | Service worker. Sa constante `VERSION` doit être identique à celle de `sources/installation.js`. |
| `manifest.webmanifest` | Nom, couleurs, icônes de la PWA. |
| `icone-*.png` | Icônes d'installation, dont une *maskable* pour Android. |
| `outils/` | Fabrication, `controle.js` (enchaîne les étapes et les chronomètre), vérificateur, tests (en parallèle), tests du service worker, `largeur.js` (mesure de la largeur des pages dans Chrome), conformité du fichier autonome, reprise du carnet, vocabulaire des magasins. |
| `docs/` | L'historique des décisions, rangé par thème. Voir *Où trouver quoi*. |
| `rapports/` | Rapports de fin de lot. **Non versionné**, reste sur ce poste. |

Le dépôt étant public, il ne contient que ce qui est servi, plus de quoi
travailler : les originaux du logo sont gardés à part.

**Les parties dans `sources/`** — `interface/` sauf mention ; `logique/` porte
les calculs sans écran de la même partie.

| Partie | Fichiers |
|---|---|
| Cadre : bandeau, barre, +, ☰, pastilles, démarrage | `communs.js` (`majBandeau` du bordereau), `navigation.js` (`init`, modules, cadre : `majCadre`, `remonter`, `ouvrirMenu`, `ouvrirPlus`, retour arrière, `renderAccueil`, Lieux), `ecouteurs.js` (`aller`, `brancher`), `../ecrans.html`, `../styles.css`, `../demarrage.*` |
| Aujourd'hui, Mes notes | `aujourdhui.js` |
| Alertes du carnet, achats à venir, chiffres des tuiles du ☰ | `achats-entreprise.js` ; `logique/alertes-import.js` |
| Chantiers | `chantiers.js`, `chantiers-carnet-fiche.js`, `chantiers-formulaires.js` ; `logique/chantiers.js` |
| Calendrier, fiche de chantier imprimée | `calendrier.js` ; `logique/calendrier.js` |
| Ma journée · Listes déroulantes | `journee.js` · `listes.js` |
| Argent : Mois, TVA, Dépenses · Charges fixes · Année | `finances.js` · `charges-fixes.js` · `analyses.js` ; `logique/finances.js` |
| Stock · prix de revient | `stock.js`, `stock-saisie.js` · `prix-de-revient.js` ; `logique/stock.js` |
| Véhicule · Rendements et estimation | `vehicule.js` · `rendements.js` |
| Carte | `carte.js`, `fond-de-carte.js` ; `logique/localisation.js` |
| Cubage · Bois de chauffage | `cubage.js` · `bois.js` ; `logique/cubage.js`, `xlsx.js`, `export-cubage.js`, `bois.js` |
| Réglages, sauvegarde, corbeille | `reglages-sauvegarde.js` ; `logique/sauvegarde.js`, `logique/stockage.js` |
| Hors ligne, installation, `VERSION` | `../installation.js` |

Débordements à connaître : `prix-de-revient.js` finit par les réglages
Chantiers, Veille et Démarrage, puis l'appel d'`init` ; `carte.js` par les
fenêtres « numéro de facture » et « motif de refus ».

**La navigation (lots 5a, 5b, 5b2, 5b3, c1, c2, b1, b2, r1, r1b, r2, d1, d2, e, f et 4.99, 4.86.0 à 4.99.1)** — détail dans
`docs/design-navigation.md`, *Le cadre du lot 5a*, *L'écran Aujourd'hui* et *Aujourd'hui allégé* :

- Démarrage → **Accueil** (vue `accueil`, clé de barre `aujourdhui` ; Aujourd'hui jusqu'en 4.99.0) :
  chiffre d'affaires de l'année · prélèvements des 7 jours · l'argent qui attend · tuiles
  Chantiers · devis de l'année (`#acc-*`, `data-acc` mène au détail). Plus de lignes
  `data-ajcle` : En retard est dans Chantiers ▸ À faire maintenant, Derniers jours dans
  l'Agenda. Dans les tests : `accN(t, 'total')`, `ligneListe(t, id)`, `rouvrirJournee(t, id)`,
  `ouvrirMaJournee(t)` (par le +).
- **Barre fixe en bas**, partout : Accueil · Chantiers (vue `carnet`, pastille « Liste ») · **+** ·
  Agenda (calendrier) · Argent (finances).
- **Bandeau** : logo · « ← parent » au second niveau · titre · **☰** (Stock,
  Achats, Véhicule, Rendements, Cubage, Bois, Mes notes, Réglages, Sauvegarde, Corbeille).
- Les onglets d'un module sont des **pastilles en haut** (`#onglets`, mêmes
  `data-vue`).
- Tout passe par `aller()`, qui finit par `majCadre()` : bandeau, barre,
  flèche, `accueil-ouvert` et crans d'historique suivent seuls.
- Dans les tests : `parBarre(t, 'agenda')`, `parMenu(t, 'reglages')`.
- **5b2** : « Facture à faire » dès le lendemain de « Terminé » (alerte du carnet comprise) ; chemin de la corbeille dans une constante, `B.CHEMIN_CORBEILLE`.
- **c1 (Agenda)** : une seule fiche du jour, en feuille (`ouvrirFicheJour` ; l'état « à trancher » remplace « Que s'est-il passé ? ») ; un seul placement, `demarrerPlacement(id, 'fiche' | 'agenda' | 'aujourdhui')`, et « Fini de placer » ramène au départ ; plus d'onglet Carnet dans l'Agenda ni d'« Aujourd'hui » dans le bandeau ; « À programmer » partout. Détail : `docs/calendrier-journees.md`, *L'Agenda du lot c1*. Dans les tests, un jour de la grille se vise par `caseDuJour(t, ts)` / `cliquerJour(t, ts)`, qui amènent d'abord son mois.
- **c2 (Ma journée)** : feuille en trois blocs, pied fixe ; les champs des prestations ne se refont que sur ajout ou retrait d'une ligne, jamais pendant la frappe ; P4, un chantier posé ce jour-là pré-choisi (`posesLe`). Détail : `docs/calendrier-journees.md`, *Ma journée du lot c2*.
- **b1 (Fiche en étapes)** : `renderFiche` (`chantiers-carnet-fiche.js`) = tête · trois chiffres (`C.troisChiffres`) · cinq `details.fi-etape` (`C.etapeChantier`, `data-etape` 0 à 4) · tuiles. `ouvrirChantier(id, 'devis' | 'travaux' …)` ouvre l'étape utile ; ce qui est déplié se garde tant que l'étape ne change pas (`A.ficheVue`). Fenêtre « Les journées » retirée. Repérage : trois cases nouvelles, `dateReperage`, `vuReperage`, `surface` (accord du 01/11). Les lignes vivent dans l'étape Devis, puis Facture dès qu'il y a facture ou devis figé (`lignesDeFacture`). Où va chaque ancien bloc : `docs/correspondance-refonte.md` 3.2, que lisent les scénarios « Fiche en étapes ». Dans les tests : `ficheB1(t, id)`, `etapeB1(t, i)`.
- **b2 (Liste Chantiers)** : pastilles Liste · Carte · Fiche · Fiche sécurité ; l'Agenda n'a plus de pastille (un module à une vue n'en montre aucune). La liste : recherche (`#c-rech`, hors de ce qui se redessine), groupes de `C.groupesChantiers` (`logique/alertes-import.js` : faire · travaux · devis · payes · anciens · sansuite, ordre fixe), plis `data-pli` gardés dans `A.chPlis` ; en bas, repliés, l'ancien filtre (`#c-filtre`, `#ch-filtre-liste`) et les cumuls (`#carnet-totaux`, jusqu'au lot d). Le bandeau « À traiter » est parti (`renderAlertes` retiré). Création : `ouvrirEnteteCh`, feuille courte, naît « Devis à envoyer » avec devis. « Facturé à » à l'écran, `proprietaire` en base. Pastilles renommées ou déplacées : table de la section 12 de `docs/correspondance-refonte.md`, que lisent les scénarios d'inventaire. Dans les tests : `listeB2(t)`, `groupeB2(t, g)`, `plusChantier(t)`.
- **r1 (Aujourd'hui et Agenda allégés, 4.92.0)** : En retard = `impaye`, `afacturer`, `devis` (préavis 7 j) ; sauvegarde, stock, véhicule dans `#aj-autres` ; Chantiers en cours par étape (`data-ajch`), mot du calendrier sur la ligne ; Mes notes dans le module `notes` (☰). Agenda : légende du mois, trois compteurs, plus d'« À programmer » ni de « à trancher » ; appui long → bulle (`ouvrirBulleJour`) ; Poser un chantier = feuille par étape, statut proposé (`ferme` facultatif sur la pose) ; date passée → `creerJourneeFaite`. **Journée d'office** : `C.joursDOffice`, calculée et injectée dans `c.temps` par `indexerJournees` (`office: true`), jamais écrite ; ○ jusqu'à `vu` ; bornée par `A.cfg.officeDepuis`. Détail : `docs/calendrier-journees.md`, *Le lot r1* ; table : `docs/correspondance-refonte.md` section 15. Dans les tests : `choisirAPoser(t, id, st)`, `appuiLong(t, ts, 'souris')`, l'état par `t.w.BCUI._etat()`.
- **r1b (suites de r1, 4.93.0)** : devis en jours (`validiteJours`, 30 du réglage `joursValiditeDevis` ; les mois `validiteDevis` relus ; `C.echeanceDevis`), en retard le jour de l'échéance, plus de préavis ; journée d'office **par jour** (toute journée saisie ce jour-là l'efface) ; jours en pointillés passés (`C.joursEnPointilles`) : « J'y ai travaillé » (marque `fait` sur la pose) ou « Je n'y étais pas » ; **bulle d'Aujourd'hui** (`montrerBulleAuj`, à chaque `aller('accueil')`, masque du jour `bulle:pointilles`) ; fiche du jour une ligne par chantier (`data-fjch`, ✕ `data-fjsupch`) ; Chantiers : « À faire maintenant » = `C.TYPES_EN_RETARD`, groupe `factures`. Détail : `docs/calendrier-journees.md`, *Le lot r1b*.
- **r2 (fiche, durées, trajet, 4.94.0)** : durées en deux cases h + min (`champDuree`, `lireDuree`, `poserDuree` dans `journee.js` ; `C.ditHeures`, `C.enHeuresMinutes`), gardées en heures décimales ; Ma journée : `productif` tapé à part, heures par prestation facultatives (`#pst-rep`, `data-psth` / `data-pstm`), une prestation sans heures entre dans `c.temps` avec `sansTemps` (quantité gardée), le productif non réparti avec `nonReparti` — ni l'un ni l'autre dans les rendements ; **le trajet sort du temps du chantier** (`heuresJournee` sans `trajet`, `t.trajet` porté à côté, `C.trajetChantier`) ; trajet du chantier `trajetKm` / `trajetHeures` (fiche ▸ Infos, proposé dans Ma journée, « Retenir ») ; une journée par chantier et par jour (`journeesDe`, `ouvrirJourneesParmi`) ; `sansReperage` ; fiche ▸ Travaux : `data-fjour` → `ouvrirJourDeFiche` ; pastille Fiche sans chantier → `renderChoixChantier` ; « plus de jour posé » en gris ; la bulle d'Aujourd'hui rend son cran (`A.avalerRetour`). Détail : `docs/calendrier-journees.md`, *Le trajet à part (lot r2)*.
- **d1 (Argent, 4.95.0)** : pastilles Mois · TVA · Dépenses · Année, vues `finances` · `tva` · `depenses` · `analyses` (les clés d'avant). **Mois** a son mois à lui (`A.moisArgent`, ‹ ›), ne touche pas `A.periode` ; TVA, Dépenses et Année partagent `A.periode` par trois jeux de sélecteurs (`fi-*`, `dep-*`, `an-*`). La vue `charges` n'existe plus : `VUES_DEPLACEES` (`navigation.js`) la mène à `depenses`, défilée au bloc `#dep-charges` (`aller()` s'en charge). Supprimer d'une dépense ou d'une charge : dans sa fenêtre (`#dp-sup`, `#cg-sup`). Les cumuls de l'ancien carnet : `htmlCumulsCarnet()`, dans Année ▸ Vue d'ensemble (pli `an-cumuls`, `#carnet-totaux`). Plis d'Argent : `pliArgent`, ouverts gardés dans `A.agPlis`. Preuve bloc par bloc : `docs/inventaire-ecrans.md`, *Où sont allés les blocs de Finances*. Dans les tests, `defile(t)` dit ce qui a été amené en vue ; `BCUI._allerModule`.
- **d2 (feuille Dépense, 4.96.0)** : `ouvrirDepense` (`finances.js`) = « Comme la dernière » (`#dp-comme`, `derniereDepense`) · Quand, où (fournisseur proposé, `#dp-fours`) · Le ticket (une carte `.dp-l` par ligne : puces `data-dlpuce` de `PUCES_DEP`, « Autre… » `data-dlautre` → liste `data-dlsel`, TVA en boutons `data-dltx`, bloqués par `tauxFigeDep`) · Pour s'y retrouver · pied fixe (`#dp-apercu`, `data-dp`). La catégorie et le taux vivent dans `depLignes`, pas dans le formulaire ; la frappe ne refait rien, catégorie ou taux ne refont que leur ligne (`renderLigneDep`). Enregistrer repart de la ligne d'origine (`ligneDepEcrite`) : une dépense rouverte sans rien toucher ressort identique. **Simulateur d'Année** : un essai (`A.essaiSim`, `etatSimulation`), effacé par `aller()`. **Barres mois par mois** : `recettesParMois` et `encaissementsParMois` hors débours. Détail : `docs/finances-tva.md`, *La feuille Dépense*. Dans les tests : `categorieDep(t, i, code)`, `plusDepense(t)`, `piedDep(t, 'ttc')`.
- **e (Stock, 4.97.0)** : Inventaire en cartes (`carteProduit`, `htmlTroisStock` : en stock · dont réservé · disponible, `data-st`), « Si les devis en attente sont signés » (`stockPrevu`), À recommander en haut (`ST.aRecommander`, raison dite) ; Entrées/sorties en trois sous-pastilles (`A.mvt` : achats · sorties groupées par état · pertes) ; **Compter le stock** (`ouvrirCompter`) : un manque = perte `ecart: 'manque'`, un surplus = `ecart: 'surplus'` indexé en entrée `recup` au coût moyen, sans dépense. `majChantier` refait l'index du stock quand le statut change (S1). **Un taux ne change que depuis Réglages** : simulateur, Déclarations (`A.essaiDecl`) et Hypothèses (`A.essaiHyp`, lu par `fiscStock`) sont des essais (`etatEssai`, `poserEssai`, `htmlEssais` dans `analyses.js`) ; Réglages ▸ Financier : une case = une valeur (`ECRIT_FISC`), remplies à chaque ouverture, plus `#r-base`. Détail : `docs/stock.md`, *L'inventaire en cartes* ; `docs/finances-tva.md`, *Un taux ne change que depuis Réglages*. Dans les tests : `carteStock(t, nom)`, `chiffreStock(t, nom, 'dispo')`, `BCUI._fiscStock()`.
- **f (Mes notes, Sauvegarde, Corbeille, 4.98.0)** : Mes notes = faits repliés sous « N faits » (`A.notesFaits`), un appui corrige (`#nt-edit`, `A.noteEdit`, `finirCorrectionNote` ; `aller()` enregistre en quittant), « N lignes : en faire N éléments » (`decouperItemNote`). **Sauvegarde** et **Corbeille** sont des modules à eux (`vue-sauvegarde`, `vue-corbeille`) ; `allerReglages('sauvegarde')` y mène ; copies automatiques dans Sauvegarde, **toutes les deux semaines** (`B.copieDue`, `JOURS_ENTRE_COPIES` = 14, les 7 dernières). Réglages : Mon entreprise en tête d'Entreprise, remise à zéro dans Cubage. Réglages ▸ Financier : « Impôt calculé sur » (`#r-baseimp`) et les tranches (`#r-cap`, `#r-t1`, `#r-t2`) ; Déclarations les essaie (`cap`, `t1`, `t2` dans `A.essaiDecl`). **Versement libératoire retiré** (MSA, 10/12) : ses valeurs `vl*` restent en base, jamais lues. Détail : `docs/design-navigation.md`, *Mes notes, Sauvegarde et Corbeille* ; `docs/finances-tva.md`.
- **4.99.0 (Argent ▸ Mois, abattement)** : sous le grand chiffre, prestation · vente · total, brut puis après abattement (`lignesAbattement`, `data-mo="vente-apres"`…) ; la ligne MSA devient la carte « Trimestre pour la MSA » (`htmlMsa`, `#mo-msa`), chaque mois en détail puis le trimestre (`data-msa="<mois>-total"`, `data-msa="t-total"`). Taux de `FIN.chiffreAffaires`, ceux de Déclarations. Détail : `docs/finances-tva.md`, *Brut et après abattement, mois par mois*.
- **4.99.1 (l'Accueil)** : Aujourd'hui devient l'Accueil, général (maquette `maquettes/aujourdhui-synthese.html` v2, validée le 10/12) : `caAccueil`, `htmlPrelevementsAccueil`, `htmlArgentAccueil` (`chiffresAJour` de `finances.js`, partagé avec Argent ▸ Mois), `TUILES_ACCUEIL`, `devisAccueil`. Détail : `docs/design-navigation.md`, *L'Accueil* ; l'endroit actuel de chaque ancien élément : les tableaux 5b et r1 de `docs/inventaire-ecrans.md`. Suite annoncée : Argent ▸ Dépenses (graphiques en haut, listes repliées, historique des prélèvements par charge), maquette d'abord.

---

## Conventions

- **ES5 uniquement** dans `sources/` : `var`, `function`, pas de flèche,
  pas de `let`, pas de template literal. Le fichier s'ouvre parfois sur du
  vieux matériel.
- **Français partout**, y compris dans les noms de fonctions et de variables.
- Les commentaires disent **pourquoi**, jamais **quoi**. Un commentaire qui
  paraphrase la ligne suivante est du bruit.
- Stockage local via `lire` / `ecrire`, sous les clés `bordcub.*`.
- `A` porte l'état, `A.cfg` la configuration. **`A.cfg` part dans les
  sauvegardes** : c'est donc le bon endroit pour les petites listes que
  l'utilisateur enrichit.
- Les couleurs passent par les variables de `:root`. Ne jamais écrire une
  couleur en dur dans une règle.

---

## Pièges déjà rencontrés

Une ligne chacun ; le récit complet est dans `docs/tests-et-pieges.md`, sauf
mention d'un autre fichier.

- **`index.html` se fabrique depuis `sources/`**, et `Sylve.html` depuis `index.html` — `npm run controle` s'en charge ; une retouche directe d'`index.html` l'arrête.
- **`VERSION` existe deux fois**, `sources/installation.js` et `sw.js` ; le vérificateur refuse s'ils divergent.
- **L'icône d'accueil ne se met pas à jour** : retirer, réinstaller — et exporter une sauvegarde avant.
- **Le logo n'existe qu'une fois**, dans la variable CSS `--logo`.
- **Vérifier qu'une variable existe dans `:root`** avant de s'en servir (`--doux`, `--vert-marque`).
- **Deux tests lisent le texte du CSS** (`--logo:url(`, taille de `#b-logo`) : un reformatage les casse.
- **`dateChantier()` ≠ `dernierEvenement()`** : deux notions voisines, deux noms.
- **`accueil-ouvert` n'est plus posé à la main** : `majCadre()` le pose à chaque `aller()` (lot 5a). Ne jamais changer d'écran sans passer par `aller()`.
- **Ne pas additionner des quantités d'unités différentes.**
- **Scripts de retouche dans un fichier, jamais `node -e`** ; et `split().join()` plutôt que `String.replace` dès qu'il peut y avoir un `$`.
- **Écrire ces scripts avec l'outil d'écriture, pas par un « heredoc » du terminal** : sur ce poste l'antislash y disparaît (`\n`, ` `, `\+`), et le script fait autre chose que ce qu'on lit (lot b1).
- **Une espace insécable recopiée devient ordinaire** : en recopiant du code, écrire `' %'` en toutes lettres ; le scénario « Typographie » le rattrape.
- **Un motif ouvert à gauche mange le nom devant** (`esc(` → `escC.nomChantier`) : inclure ce qui précède.
- **Un script de retouche qui refuse se corrige et se relance entier**, jamais rapiécé à la main.
- **`git stash` rend du `CRLF`** : comparer avec `git show HEAD:fichier` plutôt que remiser.
- **Jamais `Set-Content` sous PowerShell 5.1** : il corrompt les accents. Passer par `sed` ou l'outil d'édition.
- **Une variable non déclarée tue toute la branche** `if/else if`, sans bruit.
- **Un jour est une case du calendrier**, pas 86 400 000 ms : passer par `minuit()`.
- **Échéances de charges : repli sur la fin du mois**, pas sur le 28.
- **Un test qui dépend de l'heure ou du quantième** ment une fois sur deux : semer de part et d'autre de la frontière.
- **`toISOString()` n'est pas une date locale** : `jourCle` et `minuit` sont les seules portes.
- **Clients inversés** : à l'écran « Client » = `proprios` / `proprietaire` ; le magasin `clients` porte les donneurs d'ordre — `docs/chantiers.md`.
- **On n'écrit jamais dans une liste dérivée** (`c.temps` se refait depuis `A.journees`) — `docs/calendrier-journees.md`.
- **Le productif d'une journée n'est plus la somme de ses postes** (lot r2) : passer par `C.productifJournee(j)` ; et le trajet n'entre plus dans `heuresJournee` ni dans la durée des saisies de `c.temps` — `docs/calendrier-journees.md`, *Le trajet à part*.
- **Une durée tapée a deux cases** (`#x` et `#x-m`) : la lire par `lireDuree('x')`, jamais par `C.nb($('#x').value)`.
- **La journée d'office n'existe que dans `c.temps`** : qui lit `A.journees` seul ne la voit pas (Derniers jours et « Ce mois-ci » passent par `journeesDOffice()`) — `docs/calendrier-journees.md`, *Le lot r1*.
- **L'Accueil peut s'ouvrir sous une bulle** (lot r1b) : un scénario semé avec une journée d'office pas vue ou un jour en pointillés passé la voit au démarrage ; elle est hors de `#vue-accueil`, et n'empêche pas les `click()`.
- **La largeur saute des écrans sans bruit** selon la charge du poste : une mesure promise par un lot s'inscrit dans `ATTENDUS` (`outils/largeur.js`) ; `--liste` nomme les écrans mesurés.
- **Un taux ne s'écrit que dans Réglages ▸ Financier** (règle de l'utilisateur, 10/12) : ailleurs, un essai par `poserEssai` ; et chaque case de Financier n'écrit que la sienne — `docs/finances-tva.md`, *Un taux ne change que depuis Réglages*.
- **Le stock affiché vient de l'index** (`indexerStock`) : qui change ce dont il dépend (statut d'un chantier, sortie) passe par `majStock()`.
- **Un champ que rien n'écrit ne se lit plus** : `outils/vocabulaire.js` est un cliquet — `docs/tests-et-pieges.md`.
- **Deux gardes qui se couvrent ne s'éprouvent pas** : placer le cas où une seule tient.
- **L'Agenda n'affiche qu'un mois** : un jour « il y a deux jours » n'y est pas le 1er ni le 2 ; viser par `caseDuJour`, et nommer un scénario du temps avec un mot du motif des passes datées.

---

## Où trouver quoi

| Fichier | Thème |
|---|---|
| `docs/correspondance-refonte.md` | **La référence de la refonte** : ancien endroit → nouvel endroit. Les maquettes validées sont dans `maquettes/`, hors dépôt |
| `docs/tests-et-pieges.md` | Vocabulaire des magasins, pièges en entier, contrôles qui ont menti, durée du contrôle, fabrication depuis `sources/` |
| `docs/chantiers.md` | Fiche, devis, facture, numéros, statuts, carnet et ses tris, clients, nommage, SIREN, temps passé |
| `docs/fiche-de-chantier.md` | Le document obligatoire imprimé : risques, réseau, croquis |
| `docs/calendrier-journees.md` | Ma journée, statuts des jours, rappels, validation, planification, « jours passés » |
| `docs/rendements.md` | Le chantier des rendements (garé), lignes de rendement, cadences |
| `docs/finances-tva.md` | Nomenclatures du carnet, charges fixes, dépenses et TVA, déclarations, reprise du carnet, feuille Dépense, simulateur en essai, débours hors des barres |
| `docs/stock.md` | Unités, totaux, facture → stock, rentabilité, achats à venir |
| `docs/vehicule.md` | Carnet du véhicule, coût au kilomètre, frais véhicule |
| `docs/carte.md` | Fonds IGN, tuiles hors ligne, Mercator, gestes |
| `docs/cubage-bois.md` | Types de bordereau, ABCD, réfactions |
| `docs/design-navigation.md` | Palette, écran Entreprise, modules, réglages, typographie, marque, notes de mise à jour, retour arrière, écran allumé |
| `docs/inventaire-ecrans.md` | Inventaire des écrans, chemin par chemin |
| `docs/depot-public.md` | Rien de personnel dans le dépôt, historique réécrit |
| `docs/archives/` | Sujets clos et anciens points de situation |

---

## En attente

**Garé — ne pas y toucher sans son feu vert, dans un sens ou dans l'autre :**

- **Le chantier des rendements** (contexte à cinq critères) — `docs/rendements.md`.
- **Les lignes de chantier reprises du carnet ne désignent aucun article.** Ne
  pas les rattacher : leur sortie de stock existe déjà.

**Demandé, pas commencé :**

- **La fiche annuelle récapitulative en PDF** — le prochain chantier annoncé.
  Commencer par une maquette.
- **Épurer les chiffres de Finances** — « les chiffres en gros, le texte en
  petit, plus de blanc ». À faire sur maquette.
- **Mesurer une surface sur la carte**, et détourer un chantier au lieu d'un
  point — `docs/carte.md`.
- **La photo d'un ticket qui remplit la dépense** : essai d'abord dans le
  téléphone (Tesseract), Mistral ensuite. **Accord pour télécharger Tesseract
  pas encore donné — ne rien construire avant.**
- **Joindre une photo ou un plan au chantier**, pour la fiche — mis de côté.
- **Le prix de revient par travaux** — à garder en note.

**À lui demander ou à revoir avec lui :**

- La boucle estimation → chantier → agenda : « pour la toute fin ».
- La revue de Calendrier et Rendements : jamais parcourus avec lui.
- Le nom du classement dans les exports (« Class. Comt ») : lui demander.
- La CFE n'est pas calculée.
- Une ligne groupée qui mêlerait deux familles de travaux : à rouvrir si le cas
  arrive.

**Design, restes ouverts** — `docs/design-navigation.md` : deux actions dans
le bandeau (*Aujourd'hui*, *En-tête*) à déplacer dans leur page ; l'icône Apple
à basculer en crème le jour où un iPhone entre dans le tableau.
