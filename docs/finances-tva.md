# Finances, dépenses, TVA et déclarations

Charges fixes, dépenses, déclarations, et les nomenclatures reprises du carnet.

## Les listes viennent du carnet Excel

Les nomenclatures de `TRAVAUX`, `CATEGORIES` et `NATURES` reprennent celles du
classeur comptable tenu jusqu'ici. Elles ne sont pas décoratives : les changer
sans raison casse la correspondance avec l'historique à importer.

- **`CATEGORIES` est rangée par fréquence d'achat réelle**, pas par ordre
  alphabétique : la saisie se fait debout, une main sur le téléphone.
  *Consommable* en tête (le gasoil du tracteur, le mélange, l'huile de chaîne,
  les chaînes, les agrafes), puis restauration, carburant, EPI.
- **Deux carburants** : *pro* pour l'utilitaire, *perso* pour le véhicule
  personnel employé au travail. La distinction est voulue.
- *Assurance* et *Cotisations, taxes* n'étaient pas dans le carnet : gardées,
  parce qu'elles finiront par servir.
- **`MARQ` s'intitule désormais « Balivage ».** Marquage, martelage et comptage
  ont été retirés — ce n'est pas ce métier-là. Le code interne n'a pas bougé,
  pour ne décrocher aucune ligne déjà saisie.
- **Le débours est une nature à part** (`horsCA: true`) : somme avancée pour le
  client et refacturée à l'euro près. Ni abattement, ni cotisations, et il ne
  pèse pas sur les plafonds du micro-BIC. `chiffreAffaires` additionnait
  aveuglément toutes les natures — le compter comme recette gonflait le CA.
  Le module Stock, lui, distinguait déjà vente / débours / perte.

## Charges fixes

Les postes courants d'un entrepreneur seul : assurances, abonnements et
logiciels, frais de compte bancaire, prêt. D'où les catégories `ABO`, `BANQUE` et `PRET`,
qui n'existaient pas — sans elles tout finissait en « Frais administratif » et
le graphique de répartition ne disait rien.

- **`fixe: true`** marque les catégories qui ont un sens pour une charge
  fixe ; `categoriesFixes()` filtre le formulaire. La catégorie déjà posée est
  toujours conservée, sinon une charge saisie avant ce tri deviendrait muette
  dans son propre formulaire.
- Le champ s'intitule **« Payé à »**, pas « Bénéficiaire » : le mot était juste
  — c'est bien lui qui reçoit — mais il se lisait comme le bénéficiaire du
  contrat, donc l'utilisateur lui-même.
- **Le bandeau annonce, il ne réclame pas.** Préavis suivant l'espacement :
  14 j annuel, 10 j semestriel, 7 j trimestriel, 3 j mensuel. Seules les
  échéances **à venir** sont remontées. Ces charges sont prélevées
  automatiquement, sans facture, donc jamais pointées : réclamer un pointage
  aurait posé une alerte permanente qui finit par ne plus être lue.
- **Le rappel vit sur l'accueil** (`#a-echeances`), sous celui de sauvegarde.
  Il avait d'abord été posé dans `#bandeau-alertes`, qui est *dans la vue
  Carnet du module Chantiers* — invisible au lancement, donc inutile. Au-delà
  de deux échéances il résume, sinon il mange l'accueil.
- **Le formulaire ne demandait jamais l'année.** Un jour et un mois de
  référence seulement : un abonnement souscrit en 2024 était indiscernable
  d'un souscrit deux ans plus tard, et ses échéances remontaient depuis
  toujours. `charge.debut` existait pourtant déjà dans `echeances()`, sans
  jamais être saisi. C'est désormais « Date du premier paiement », d'où sont
  déduits `jour` et `moisReference`.
- **`sansTva` est branché** : sur assurance, cotisations et prêt, le champ TVA
  passe à zéro et se ferme. Le drapeau existait depuis le début sans servir à
  rien. Corollaire utile : seules les charges qui portent de la TVA méritent
  d'être pointées en dépense, puisque c'est la TVA qui se récupère.

## Les dépenses, c'est la TVA — pas la trésorerie

Règle posée par l'utilisateur, et elle tranche beaucoup de choses : **le
module Dépenses ne sert qu'à calculer la TVA payée et à repérer les
immobilisations.** Un remboursement de prêt n'y a rien à faire — c'est un
remboursement, pas une charge d'exploitation, et il ne porte aucune TVA.

D'où la case **« Enregistrer les échéances dans les dépenses »** sur la
charge fixe (`c.dansDepenses`). La question se pose **une fois, à la
création**, plus tous les mois : `synchroniserDepensesCharges()` crée les
dépenses des échéances déjà passées, depuis `charge.debut`.

Même mécanique que la sortie de stock d'une facture, et pour les mêmes
raisons : jamais saisie, refaite à chaque modification, marquée `auto: true`.
Trois gardes protègent l'historique :

- **rien au-delà d'aujourd'hui** : on ne paie pas une échéance à venir ;
- **une échéance déjà pointée à la main est laissée telle quelle** (`d.charge`
  sans `d.auto`, à moins de vingt jours). Sans cette garde la TVA déduite
  doublerait sur tout ce que l'ancien pointage manuel avait enregistré ;
- **décocher ne retire que les dépenses automatiques.**

Le pointage manuel (`pointerCharge`) a disparu, et avec lui le bouton
« Enregistrer » dont personne ne comprenait le nom. Une dépense automatique
se corrige sur sa charge : dans la liste des dépenses, son bouton ouvre la
charge, sinon la correction serait effacée à la synchronisation suivante.

**La TVA est obligatoire dès que la case est cochée**, et le champ passe en
rouge tant qu'elle manque : une dépense à 0 % ne récupère rien, et c'est
l'oubli le plus facile. À l'inverse, `sansTva` ferme le champ — assurance,
prêt, cotisations, et **frais bancaires** depuis la 4.37 (services bancaires
exonérés). Le libellé du montant suit : « Montant TTC » n'a pas de sens sans
TVA, c'est « Montant » tout court.

## Reprendre le carnet tenu sous tableur

`outils/importer-carnet.js` convertit le classeur comptable en un fichier de
sauvegarde que l'application restaure d'un seul geste — bien plus loin que
l'import CSV, qui ne sait reprendre que des chantiers.

```bash
node outils/importer-carnet.js "<comptabilité.xlsx>" ["<stock.xlsx>"] [sortie.json]
```

- **Une facture donne un chantier**, ses lignes deviennent les lignes de
  travaux. C'est la règle posée par l'utilisateur, et celle de l'application,
  où une recette est une ligne de chantier.
- Le nom vient de la prestation quand la facture n'en porte qu'une, de la
  catégorie sinon, suivi du client.
- **Le classeur ne doit jamais entrer dans le dépôt** : il porte des noms de
  clients et des montants réels. Le fichier produit non plus. Le scénario de
  test qui le vérifie se passe tout seul quand le fichier est absent.
- Ce que le tableur ne contient pas ne s'invente pas : ni lieu, ni temps
  passé. Les rendements resteront donc vides sur cet historique.
- **Le classeur de stock se donne en second argument.** Ses ventes portent le
  même numéro de facture que le carnet comptable : chaque sortie est donc
  rattachée à son chantier, et suit son statut au lieu de vivre à part.
- **La livraison n'est pas un produit.** C'est un frais de port qui se
  répartit sur la commande et pèse sur le prix de revient. L'écarter avant de
  créer l'article, sinon elle entre à l'inventaire.
- **Le Trico se compte en millilitres**, avec son dosage par plant lu dans
  l'encadré du classeur — 6 ml. C'est ce qui rendra la déduction automatique
  possible le jour où une ligne de chantier pointera vers un article.
- Deux repères pour savoir si la conversion est juste : le total des achats
  doit tomber au centime sur celui du tableau de bord, et l'écart sur le
  chiffre d'affaires doit valoir exactement les débours — le tableur les
  exclut, `chiffreAffaires` aussi.

## Les déclarations : rassembler, pas recalculer

Il demandait « un endroit impôt, cotisation, taxes ». Le constat en ouvrant le
code : **presque tout existait déjà**. `simulation()` estimait cotisations et
impôt avec ses propres taux, `tvaCollectee()` donnait la TVA par taux,
`balanceTva()` le solde. Éparpillés sur trois écrans, si bien que le jour de
la déclaration il les recopiait de tête. **Problème de rassemblement, pas de
calcul** — la même leçon que « Recettes ».

D'où une **quatrième pastille dans Analyses**, et non un module.

- **La base est le CA FACTURÉ**, à sa demande expresse du 23 août. Le micro-BIC
  se déclare normalement sur l'**encaissé** ; il le sait, c'est son choix, et
  c'est écrit à l'écran. Ne pas le « corriger » en silence.
- **`impotEstime()` suit sa règle** : quand d'autres revenus du foyer
  consomment la tranche à 0 %, la base entre directement dans celle à 11 %,
  dont il reste une capacité (`impotCapacite`), puis bascule à 30 %. Les trois
  nombres sont réglables — les tranches changent chaque année. **La capacité
  n'a pas de valeur par défaut** depuis la 4.83 : sans elle l'impôt ne s'estime
  pas, et l'écran dit ce qui manque. Voir *Aucun chiffre à lui*.
- **Le remboursement vit sur le versement d'origine**, pas sur une ligne à
  part : le net doit se lire sans perdre l'histoire.
- **Le versement libératoire — retiré le 10/12 (lot f, 4.98.0).** Il a
  appelé : l'option n'existe qu'au régime de l'URSSAF, pas à la MSA. La case,
  l'année, les deux taux, la phrase de Déclarations et `vlApplicable` /
  `versementLiberatoire` sont partis. Les valeurs `vlDepuis`, `vlTauxPresta`,
  `vlTauxVente` restent dans la configuration et les sauvegardes, **sans être
  lues** : rien de ce qu'il a saisi ne disparaît. Ce qui suit est l'histoire.
  Avant (4.83) : une case, **l'année à partir de
  laquelle** il s'applique, deux taux modifiables — 1 % sur les ventes, 1,7 %
  sur les prestations. `vlApplicable(cfg, annee)` et `versementLiberatoire(ca,
  cfg)`. Sur le **brut**, sans abattement ni tranche ; le débours reste dehors.
  Cocher propose l'an prochain : *« je vais sûrement passer au versement
  libératoire pour l'an prochain »*. Les années d'avant restent au barème —
  cocher ne réécrit pas les estimations passées, et un scénario le garde.
  **Son droit à l'option n'est pas vérifié** : elle est liée au régime
  micro-social, et ses cotisations MSA calculées après abattement laissent un
  doute. Il devait appeler la MSA.
- **Les cotisations MSA : un seul taux, sur la base après abattement** — 50 %
  en prestations, 71 % en ventes. C'est lui qui l'a corrigé le 15 septembre,
  après qu'on lui a parlé à tort de deux taux « comme à l'URSSAF ». Sylve le
  faisait déjà : « Appliqué au montant après abattement ».
- **`A.decl` n'est pas `A.periode`.** Le sélecteur des déclarations est
  propre à cet écran : il raisonne en mois ou trimestre, pendant que le reste
  des Analyses garde la période générale. Changer de rythme replie l'indice —
  le T3 n'est pas le mois de mars.

**Piège attrapé au passage, et il valait cher.** `lignesFacturees()`
recalculait le taux de TVA dans son coin et retombait sur **20 %** dès qu'aucun
taux n'était forcé à la main — alors que la fiche appliquait le vrai, 10 % sur
des travaux forestiers avec SIREN. Deux TVA pour le même chantier, et c'est
celle des Finances qu'on déclare. `tauxLigne` y est désormais **injecté**,
comme `parFamille()` et `tauxReussite()` reçoivent déjà les fonctions du
module des chantiers. Le scénario éprouve les deux sens : sans le taux injecté
il retrouve les 200 € d'avant, avec lui les 100 € justes — **il se sabote
lui-même**.

## Une facture qui attend n’est pas un impayé

*« C’est compliqué de les mettre en impayé si je viens à peine de les
envoyer. »* La bulle comptait tous les chantiers au statut `facture` et les
appelait **impayés**, en rouge. Elle dit maintenant **« factures en
attente »**, et elle ne chauffe que si `C.alertes()` remonte un vrai
dépassement d’échéance.

**La bulle compte, l’alerte accuse.** C’est la même règle que pour la bulle et
l’alerte d’impayé notées plus haut : elles ne font pas doublon, elles ne
répondent pas à la même question.

## Une échéance qui tombe aujourd’hui est arrivée

`synchroniserDepensesCharges()` bornait à `minuit(aujourd’hui)`, alors qu’une
échéance est horodatée **à midi** : un prélèvement du jour même restait « à
venir » toute la journée et n’entrait dans les dépenses que le lendemain. La
borne est la **fin** du jour.

**Même famille que les quatre comptes de jours en millisecondes** : on
comparait une heure à une frontière de jour. Et **le défaut s’est révélé par
le calendrier** — la suite était verte le 31 août, rouge le 1er septembre.

Le scénario, lui, comptait les échéances passées avec « le numéro du mois »
et n’était juste que du 5 au 31. Il sème désormais une charge **calée sur le
quantième du jour**, quel que soit ce jour : une garde écrite « si on est le
1er » ne mordrait qu’une fois par mois.

## La feuille Dépense (lot d2, 4.96.0)

La fenêtre d’une dépense est une feuille, sur la maquette du tour 2
(`maquettes/refonte-5b-tour2.html`, validée le 31/10), à la forme de Ma
journée : blocs titrés, pied fixe, rien ne se reconstruit pendant la frappe.
Tout est dans `interface/finances.js`.

- **Trois portes, une feuille** : + ▸ Dépense, « + Dépense » d’Argent ▸
  Dépenses, l’appui sur une ligne de la liste. Toutes passent par
  `ouvrirDepense(id)`. Une dépense née d’une charge fixe ouvre toujours sa
  charge.
- **D1** — la catégorie en tête de chaque ligne, en puces (`PUCES_DEP` : six
  codes et leur nom court, qui ne sert qu’ici). « Autre… » ouvre la liste des
  dix-neuf ; une catégorie prise là s’affiche en puce sur la ligne.
- **D2** — `tauxFigeDep` : une catégorie `sansTva` pose « sans » et bloque les
  quatre boutons ; revenir à une catégorie avec TVA remet 20 %. **Une ligne
  ancienne saisie avec un taux sur une telle catégorie garde son taux** tant
  qu’on ne la passe pas à « sans » : la feuille ne corrige rien en s’ouvrant.
- **D3** — « Comme la dernière » : `derniereDepense()` (la plus récente sans
  `charge`), `lignesCommeLaDerniere()`. Repris : le fournisseur, une ligne par
  couple catégorie-taux. Pas repris : date, montants, litres, désignations,
  n° de pièce, chantier, véhicule, ni le lien d’une commande ou d’une
  intervention.
- **D4** — `fournisseursConnus()` remplit la liste proposée sous le champ,
  d’après les dépenses déjà saisies.
- **La frappe** met à jour sur place le pied, le prix du litre et l’offre du
  carnet. Changer de catégorie ou de taux ne refait que sa ligne
  (`renderLigneDep`) ; ajouter ou retirer une ligne les refait toutes
  (`renderDepLignes`). La catégorie et le taux vivent dans `depLignes`, pas
  dans le formulaire : un code ou un taux que les boutons ne proposent pas
  (2,1 %) ne se perd plus à l’enregistrement.
- **Rien ne bouge qui n’a pas été touché** (`ligneDepEcrite`, et le bloc
  d’enregistrement) : une ligne repart de sa ligne d’origine, donc une TVA
  relevée sur le ticket (`tva`) reste tant que ni le montant ni le taux ne
  changent ; la date garde son heure si le jour est le même ; un champ vide
  n’est pas créé là où il n’existait pas ; `maj` ne change que si la dépense a
  changé. Le scénario « ressort identique » compare la dépense avant et après,
  caractère pour caractère.

### Le simulateur d’Année est un essai

Année ▸ Vue d’ensemble ▸ « Cotisations et impôt » écrivait le réglage
partagé : y essayer 30 % changeait Réglages ▸ Financier, Déclarations et les
Hypothèses de la rentabilité. Tranché le 11/11 : ce qu’on y change (les deux
taux, et « Appliqués sur ») vit dans `A.essaiSim`, n’est écrit nulle part, et
s’efface en quittant l’écran (`aller()`, et le changement de pastille
d’Année). Chaque écart avec les réglages a sa ligne — « Essai : 30 % · vos
réglages : 25 % ». Sans essai, le calcul lit `A.cfg` tel quel.

### Un taux ne change que depuis Réglages (lot e)

Sa règle, le 10/12 : « mes réglages doivent se changer uniquement depuis mes
réglages ». Le bouton « Garder ce taux » du lot d2 est retiré, et trois écrans
essaient au lieu d’écrire, par les mêmes fonctions (`analyses.js`) :
`etatEssai(e)` rend les taux retenus (l’essai, sinon `A.cfg`), `poserEssai`
ne garde que ce qui diffère des réglages, `htmlEssais` écrit les lignes
« Essai : … · vos réglages : … » et le lien vers Réglages ▸ Financier.

- Année ▸ Vue d’ensemble : `A.essaiSim` (cotisations, impôt, base).
- Année ▸ Déclarations : `A.essaiDecl` (taux et base des cotisations,
  capacité et taux des tranches depuis le lot f : `cap`, `t1`, `t2`),
  effacé en quittant l’onglet ou l’écran.
- Stock ▸ Rentabilité ▸ Hypothèses : `A.essaiHyp` (abattement, cotisations,
  impôt), lu par `fiscStock()`, effacé en quittant Rentabilité. La CFE par
  unité, le bénéfice et la marge souhaités restent des réglages de l’écran.

Réglages ▸ Financier gagne « Cotisations appliquées sur » (`#r-base`,
`baseCotisations`). Chacune de ses cases n’écrit que sa valeur (`ECRIT_FISC`,
`achats-entreprise.js`), et `aller('reglages')` les remplit à chaque ouverture :
avant, une seule fonction relisait les cinq cases remplies au démarrage, et
une case restée sur l’ancien taux réécrivait celui qu’une sauvegarde
restaurée venait de poser.

Lot f (4.98.0) : les tranches de l’impôt rejoignent Réglages ▸ Financier
(`#r-cap`, `#r-t1`, `#r-t2`, « Tranches de l’impôt »), avec « Impôt calculé
sur » (`#r-baseimp`, `baseImpot`, que le simulateur lisait déjà). Une capacité
effacée vaut « pas de capacité » : l’impôt ne s’estime plus, Déclarations le
dit et mène à Financier. Les objectifs du stock (CFE par unité, bénéfice et
marge souhaités) restent écrits dans les Hypothèses : ce ne sont pas des
taux, ils ne servent qu’au stock (sa réponse du 10/12).

Plus tard, pas dans ce lot : quand il saisira ses cotisations réelles, Sylve
calculera le taux et lui proposera de le changer — ce sera le seul autre
moment où le taux bouge.

### Le débours hors des barres

`recettesParMois` et `encaissementsParMois` (`logique/finances.js`) écartent
le débours : une barre vaut le chiffre d’affaires facturé HT du mois, celui
du grand chiffre d’Argent ▸ Mois. Elles ne nourrissent que des barres (Mois,
Année ▸ Vue d’ensemble, Année ▸ Recettes), le « total à fin <mois> » et
« Plus haut mois ». `lignesFacturees`, que lisent la TVA et les répartitions,
n’est pas touchée : la TVA facturée porte toujours sur le débours.

## Brut et après abattement, mois par mois (4.99.0)

Il déclare chaque trimestre à la MSA, tantôt sur le brut, tantôt sur le
montant après abattement, et veut recopier sans calculer (10/12). Argent ▸
Mois montre donc, sous le grand chiffre, une grille prestation · vente ·
total, brut puis après abattement (`lignesAbattement`, `finances.js`) ; la
ligne du trimestre devient la carte « Trimestre pour la MSA » (`htmlMsa`),
chaque mois en détail puis le trimestre, qui est la somme des mois montrés.

Les taux sont ceux de `FIN.chiffreAffaires` (50 % prestation, 71 % vente),
les mêmes qu’Année ▸ Déclarations et Abattements. Le réglage « Abattement
vente » de Réglages ▸ Financier ne sert qu’aux prix conseillés du stock et
au simulateur : s’il le change, Mois et Déclarations n’en tiennent pas
compte. Dans les tests : `data-mo="vente-apres"`, `data-msa="<mois>-total"`,
`data-msa="t-total"` pour le trimestre.
