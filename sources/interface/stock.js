/* ================================================ STOCK DE FOURNITURES
   Trois tables tenues à la main — les commandes, les sorties, les pertes —
   et un inventaire qui n'est que leur résultat. C'est l'organisation du
   tableur : on ne saisit jamais un stock, on saisit ce qui entre et ce qui
   sort, et le stock se déduit.
   ====================================================================== */
var ST = window.BCS2;

function article(id) { return A.articles.filter(function (a) { return a.id === id; })[0] || null; }
function sauverArticles() { return ecrire('bordcub.articles', A.articles); }
function sauverCommandes() { return ecrire('bordcub.commandes', A.commandes); }
function sauverSorties() { return ecrire('bordcub.sorties', A.sorties); }
function sauverFournisseurs() { return ecrire('bordcub.fournisseurs', A.fournisseurs); }
function commande(id) { return (A.commandes || []).filter(function (c) { return c.id === id; })[0] || null; }
function sortie(id) { return (A.sorties || []).filter(function (s) { return s.id === id; })[0] || null; }
function fournisseur(id) {
  return (A.fournisseurs || []).filter(function (f) { return f.id === id; })[0] || null;
}
function nomFournisseur(id) {
  var f = fournisseur(id);
  return f ? (f.nom || '') : (id || '');
}

/* --------------------------------------------------------------- reprise
   Les fournisseurs étaient de simples noms ; les mouvements vivaient dans
   la fiche article. On reconstruit une fois des commandes et des sorties à
   partir de l'ancien format, sans rien effacer : les anciennes données
   restent dans le fichier de sauvegarde. */
function migrerStock() {
  var faites = false;
  A.fournisseurs = (A.fournisseurs || []).map(function (f) {
    if (typeof f !== 'string') return f;
    faites = true;
    return { id: uid(), nom: f };
  });
  if (A.cfg && A.cfg.stockMigre) { if (faites) sauverFournisseurs(); return faites; }

  var cmds = {}, srts = {};
  (A.articles || []).forEach(function (a) {
    (a.mouvements || []).forEach(function (m) {
      var jour = ST.arr((m.date || 0) / 86400000, 0);
      if (m.sens === 'entree') {
        var k = (m.commande || '') + '|' + jour;
        if (!cmds[k]) cmds[k] = { id: uid(), num: m.commande || '', dateCmd: m.date, dateLiv: m.date,
          fournisseur: idFournisseurParNom(m.fournisseur), statut: 'recu', livraison: 0, lignes: [] };
        cmds[k].livraison += ST.nb(m.qte) * ST.nb(m.fraisUnit);
        cmds[k].lignes.push({ article: a.id, qte: ST.nb(m.qte), prix: ST.nb(m.prix) });
      } else {
        var k2 = (m.chantier || '') + '|' + jour;
        if (!srts[k2]) srts[k2] = { id: uid(), num: '', date: m.date, client: '',
          chantier: m.chantier || null, statut: 'fini', perte: false, lignes: [] };
        srts[k2].lignes.push({ article: a.id, qte: ST.nb(m.qte), prix: 0 });
      }
    });
  });
  var lc = Object.keys(cmds).map(function (k) { return cmds[k]; });
  var ls = Object.keys(srts).map(function (k) { return srts[k]; });
  A.commandes = (A.commandes || []).concat(lc);
  A.sorties = (A.sorties || []).concat(ls);
  A.cfg = A.cfg || {};
  A.cfg.stockMigre = true;
  if (lc.length) sauverCommandes();
  if (ls.length) sauverSorties();
  sauverFournisseurs();
  sauverCfg();
  return true;
}
function idFournisseurParNom(nom) {
  if (!nom) return null;
  var n = String(nom).trim().toLowerCase();
  var f = (A.fournisseurs || []).filter(function (x) {
    return (x.nom || '').trim().toLowerCase() === n;
  })[0];
  if (f) return f.id;
  f = { id: uid(), nom: String(nom).trim() };
  A.fournisseurs.push(f);
  return f.id;
}

/* ============================================== IMPORT DE FOURNITURES
   Un tableur exporté en CSV, déposé ici, remplit le stock sans une seule
   saisie. Trois formes reconnues à l'en-tête : un catalogue de produits,
   des commandes, des sorties. Rien n'est écrit avant d'avoir été montré.
   ====================================================================== */

function normCol(x) {
  return String(x || '').toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '');
}
/* Les en-têtes acceptés pour chaque colonne, en français courant. */
var COLS_STOCK = {
  produit: ['produit', 'article', 'nom', 'designation', 'libelle'],
  designation: ['designationcomplete', 'description', 'categoriedinventaire', 'categorie'],
  type: ['type'],
  unite: ['unite', 'u'],
  fournisseur: ['fournisseur'],
  seuil: ['seuil', 'seuildalerte', 'stockmini', 'mini'],
  dosage: ['dosage', 'dosageparplant'],
  commande: ['commande', 'ncommande', 'numerodecommande', 'bon'],
  date: ['date', 'datedelivraison', 'datelivraison', 'datedecommande', 'datefacture'],
  quantite: ['quantite', 'qte', 'qtecommandee', 'nombre'],
  prix: ['prix', 'prixunitaire', 'pu', 'puht', 'prixdevente'],
  livraison: ['livraison', 'fraisdelivraison', 'port', 'transport'],
  client: ['client', 'destinataire', 'acheteur'],
  facture: ['facture', 'nfacture', 'numerodefacture', 'numero', 'piece'],
  debours: ['debours'],
  statut: ['statut', 'etat']
};
/* Les statuts du tableur, écrits en clair, avec ou sans pictogramme. */
function statutSortieCsv(x) {
  var v = normCol(x);
  if (!v) return 'fini';
  if (v.indexOf('annul') >= 0) return 'annule';
  if (v.indexOf('cours') >= 0) return 'encours';
  if (v.indexOf('accept') >= 0) return 'accepte';
  if (v.indexOf('prevoir') >= 0) return 'aprevoir';
  if (v.indexOf('potentiel') >= 0) return 'potentiel';
  return 'fini';
}
function indexerColonnes(entete) {
  var idx = {};
  entete.forEach(function (c, i) {
    var n = normCol(c);
    Object.keys(COLS_STOCK).forEach(function (k) {
      if (idx[k] == null && COLS_STOCK[k].indexOf(n) >= 0) idx[k] = i;
    });
  });
  return idx;
}

function analyseCsvStock(txt) {
  var l = C.decoupeCsv(txt);
  if (l.length < 2) return { erreurs: ['Le fichier ne contient aucune ligne de données.'] };
  var idx = indexerColonnes(l[0]);
  if (idx.produit == null) {
    return { erreurs: ['Aucune colonne « produit » trouvée. En-têtes lus : ' +
      l[0].filter(Boolean).join(', ')] };
  }
  var type = idx.commande != null ? 'commandes'
    : (idx.client != null || idx.prix != null) && idx.quantite != null ? 'sorties'
      : idx.quantite != null ? 'commandes' : 'produits';
  var lue = function (r, k) { return idx[k] != null ? r[idx[k]] : ''; };
  var erreurs = [], lignes = [];
  for (var i = 1; i < l.length; i++) {
    var r = l[i];
    var nom = String(lue(r, 'produit') || '').trim();
    if (!nom) { continue; }
    if (type !== 'produits' && ST.nb(lue(r, 'quantite')) <= 0) {
      erreurs.push('Ligne ' + (i + 1) + ' : quantité absente ou nulle.');
      continue;
    }
    lignes.push({
      produit: nom, designation: String(lue(r, 'designation') || '').trim(),
      type: String(lue(r, 'type') || '').trim(), unite: String(lue(r, 'unite') || '').trim(),
      fournisseur: String(lue(r, 'fournisseur') || '').trim(),
      seuil: ST.nb(lue(r, 'seuil')), dosage: ST.nb(lue(r, 'dosage')),
      commande: String(lue(r, 'commande') || '').trim(),
      date: C.dateFr(lue(r, 'date')), quantite: ST.nb(lue(r, 'quantite')),
      prix: ST.nb(lue(r, 'prix')), livraison: ST.nb(lue(r, 'livraison')),
      client: String(lue(r, 'client') || '').trim(),
      facture: String(lue(r, 'facture') || '').trim(),
      debours: /oui|x|1|vrai/i.test(String(lue(r, 'debours') || '')),
      statut: statutSortieCsv(lue(r, 'statut'))
    });
  }
  if (!lignes.length) erreurs.unshift('Aucune ligne exploitable.');
  return { type: type, lignes: lignes, erreurs: erreurs };
}

/* Ce que l'import va créer, montré avant d'écrire quoi que ce soit. */
function apercuImportStock(r) {
  var prod = {}, four = {}, cmds = {}, srts = {}, neufs = 0;
  r.lignes.forEach(function (x) {
    var bas = x.produit.toLowerCase();
    if (!prod[bas]) {
      prod[bas] = x;
      if (!A.articles.some(function (a) { return (a.nom || '').toLowerCase() === bas; })) neufs++;
    }
    if (x.fournisseur) four[x.fournisseur.toLowerCase()] = x.fournisseur;
    if (r.type === 'commandes') cmds[x.commande + '|' + (x.date || '')] = 1;
    if (r.type === 'sorties') srts[x.client + '|' + (x.date || '')] = 1;
  });
  return { produits: Object.keys(prod).length, nouveaux: neufs,
    fournisseurs: Object.keys(four).length,
    commandes: Object.keys(cmds).length, sorties: Object.keys(srts).length };
}

function ouvrirImportStock() {
  modale('Importer des fournitures',
    '<p class="muted" style="font-size:12.5px;margin:0 0 12px">Un fichier CSV exporté depuis ' +
    'un tableur, ou une sauvegarde Sylve. Rien n’est enregistré avant que vous ne validiez.</p>' +
    '<div class="btn-rang"><label class="btn primaire" style="cursor:pointer">Choisir un fichier' +
    '<input type="file" accept=".csv,.json,text/csv,application/json" id="is-fichier" hidden></label>' +
    '<button class="btn btn-min" id="is-modele">Modèle CSV</button></div>' +
    '<div id="is-resultat"></div>' +
    '<div class="carte2" style="margin-top:12px">' +
    '<b style="font-size:13px">Colonnes reconnues</b>' +
    '<p class="muted" style="font-size:12px;margin:5px 0 0">' +
    '<b>Produits</b> — produit, désignation, type, unité, fournisseur, seuil, dosage<br>' +
    '<b>Commandes</b> — commande, date, fournisseur, produit, quantité, prix, livraison<br>' +
    '<b>Sorties</b> — date, client, produit, quantité, prix, statut, débours</p>' +
    '<p class="muted" style="font-size:11.5px;margin:7px 0 0">La forme est devinée à l’en-tête. ' +
    'Les produits et fournisseurs inconnus sont créés au passage.</p></div>');
  A.impStock = null;
  $('#is-fichier').addEventListener('change', function () {
    if (this.files && this.files[0]) lireFichierStock(this.files[0]);
    this.value = '';
  });
  $('#is-modele').addEventListener('click', function () {
    telecharger('Sylve-modele-commandes.csv',
      'commande;date;fournisseur;produit;quantite;prix;livraison\n' +
      'CMD-001;05/11/2025;Mon fournisseur;Gaine de protection 14*120;500;0,70;265\n' +
      'CMD-001;05/11/2025;Mon fournisseur;Tuteur en châtaignier;1500;0,60;\n', 'text/csv');
  });
  $('#is-resultat').addEventListener('click', function (e) {
    if (e.target.closest('#is-ok')) validerImportStock();
    else if (e.target.closest('#is-annuler')) { A.impStock = null; renderImportStock(); }
  });
}

function lireFichierStock(file) {
  var fr = new FileReader();
  fr.onload = function () {
    var txt = String(fr.result);
    if (/\.json$/i.test(file.name) || txt.trim().charAt(0) === '{') {
      var o = null;
      try { o = JSON.parse(txt); } catch (e) { toast('Fichier illisible.'); return; }
      fermerModale(); demanderRestauration(o, file.name);
      return;
    }
    A.impStock = analyseCsvStock(txt);
    A.impStock.nom = file.name;
    renderImportStock();
  };
  fr.onerror = function () { toast('Lecture impossible.'); };
  fr.readAsText(file, 'utf-8');
}

function renderImportStock() {
  var z = $('#is-resultat'); if (!z) return;
  var r = A.impStock;
  if (!r) { z.innerHTML = ''; return; }
  if (!r.lignes || !r.lignes.length) {
    z.innerHTML = '<div class="carte2" style="margin-top:12px;border-color:#B4231F">' +
      '<b style="font-size:13.5px">Rien à importer</b>' +
      '<ul style="margin:6px 0 0;padding-left:18px;font-size:12.5px" class="muted">' +
      (r.erreurs || []).slice(0, 6).map(function (e) { return '<li>' + esc(e) + '</li>'; }).join('') +
      '</ul></div>';
    return;
  }
  var a = apercuImportStock(r);
  var NOM = { produits: 'un catalogue de produits', commandes: 'des commandes', sorties: 'des sorties' };
  z.innerHTML = '<div class="carte2" style="margin-top:12px">' +
    '<b style="font-size:13.5px">' + esc(r.nom) + ' — ' + NOM[r.type] + '</b>' +
    '<div class="muted" style="font-size:12.5px;margin-top:5px">' +
    E.fmt(r.lignes.length, 0) + ' ligne' + (r.lignes.length > 1 ? 's' : '') + ' · ' +
    a.produits + ' produit' + (a.produits > 1 ? 's' : '') +
    (a.nouveaux ? ' dont ' + a.nouveaux + ' à créer' : ' déjà connus') +
    (a.fournisseurs ? ' · ' + a.fournisseurs + ' fournisseur' + (a.fournisseurs > 1 ? 's' : '') : '') +
    (r.type === 'commandes' && a.commandes ? ' · ' + a.commandes + ' commande' + (a.commandes > 1 ? 's' : '') : '') +
    (r.type === 'sorties' && a.sorties ? ' · ' + a.sorties + ' sortie' + (a.sorties > 1 ? 's' : '') : '') +
    '</div>' +
    (r.erreurs && r.erreurs.length ? '<ul style="margin:7px 0 0;padding-left:18px;font-size:12px;color:#B98A00">' +
      r.erreurs.slice(0, 4).map(function (e) { return '<li>' + esc(e) + '</li>'; }).join('') +
      (r.erreurs.length > 4 ? '<li>et ' + (r.erreurs.length - 4) + ' autres</li>' : '') + '</ul>' : '') +
    '<div class="btn-rang" style="margin-top:10px">' +
    '<button class="btn primaire" id="is-ok">Importer</button>' +
    '<button class="btn btn-min" id="is-annuler">Annuler</button></div></div>';
}

function validerImportStock() {
  var r = A.impStock; if (!r || !r.lignes.length) return;
  var TYPES = { protection: 'protection', tuteur: 'tuteur', piquet: 'tuteur',
    traitement: 'traitement', repulsif: 'traitement', plant: 'plant', consommable: 'consommable' };
  var UNITES = { ml: 'ml', l: 'litre', litre: 'litre', kg: 'kg', m: 'metre', metre: 'metre' };

  /* Retrouver ou créer un produit, sans jamais en dupliquer un existant. */
  var trouveArt = function (x) {
    var bas = x.produit.toLowerCase();
    var a = A.articles.filter(function (y) { return (y.nom || '').toLowerCase() === bas; })[0];
    if (a) return a;
    var t = 'autre';
    Object.keys(TYPES).forEach(function (k) {
      if (t === 'autre' && (normCol(x.type) === normCol(k) || bas.indexOf(k) >= 0)) t = TYPES[k];
    });
    a = { id: uid(), nom: x.produit, designation: x.designation || '', type: t,
      unite: UNITES[normCol(x.unite)] || 'unite', seuil: x.seuil || null,
      dosage: x.dosage || null, fournisseur: x.fournisseur ? idFournisseurParNom(x.fournisseur) : null,
      mouvements: [], maj: Date.now() };
    A.articles.push(a);
    return a;
  };

  var nc = 0, ns = 0;
  if (r.type === 'produits') {
    r.lignes.forEach(trouveArt);
  } else if (r.type === 'commandes') {
    var cmds = {};
    r.lignes.forEach(function (x) {
      var k = x.commande + '|' + (x.date || '');
      if (!cmds[k]) {
        cmds[k] = { id: uid(), num: x.commande || '', dateCmd: x.date || Date.now(),
          dateLiv: x.date || Date.now(),
          fournisseur: x.fournisseur ? idFournisseurParNom(x.fournisseur) : null,
          statut: 'recu', livraison: 0, lignes: [], maj: Date.now() };
        A.commandes.push(cmds[k]); nc++;
      }
      cmds[k].livraison = ST.arr(cmds[k].livraison + x.livraison, 2);
      cmds[k].lignes.push({ article: trouveArt(x).id, qte: x.quantite, prix: x.prix });
    });
  } else {
    var srts = {};
    r.lignes.forEach(function (x) {
      /* Une facture regroupe ses lignes ; sans numéro on retombe sur le
         couple client et date. */
      var k = x.facture || (x.client + '|' + (x.date || ''));
      if (!srts[k]) {
        srts[k] = { id: uid(), num: x.facture || '', date: x.date || Date.now(),
          client: x.client || '',
          chantier: null, statut: x.statut || 'fini', perte: false, debours: x.debours,
          lignes: [], maj: Date.now() };
        A.sorties.push(srts[k]); ns++;
      }
      srts[k].lignes.push({ article: trouveArt(x).id, qte: x.quantite, prix: x.prix });
    });
  }

  /* Les clients rencontrés dans le fichier rejoignent la liste : c'est tout
     l'intérêt d'importer plutôt que de ressaisir. */
  moissonnerListes({ sorties: A.sorties });
  Promise.all([sauverArticles(), sauverFournisseurs(), sauverCommandes(), sauverSorties()])
    .then(function () {
      A.impStock = null;
      fermerModale(); majStock();
      toast(r.type === 'produits' ? r.lignes.length + ' produits importés.'
        : r.type === 'commandes' ? nc + ' commande' + (nc > 1 ? 's' : '') + ' importée' + (nc > 1 ? 's' : '') + '.'
          : ns + ' sortie' + (ns > 1 ? 's' : '') + ' importée' + (ns > 1 ? 's' : '') + '.');
    });
}

/* ------------------------------------------------------- frais de port
   Un bon de livraison ne mélange jamais deux fournisseurs, donc jamais deux
   unités : le prorata des quantités suffit et colle au tableur. Si une
   commande mélange malgré tout des unités — des millilitres et des pièces —
   on bascule sur le prorata des montants, sinon cinquante litres de répulsif
   avaleraient le port d'une palette de tuteurs. */
function reglePort(c) {
  if (c && c.regle) return c.regle;
  var vues = {}, n = 0;
  ((c && c.lignes) || []).forEach(function (l) {
    var a = article(l.article); if (!a) return;
    var u = a.unite || 'unite';
    if (!vues[u]) { vues[u] = 1; n++; }
  });
  return n > 1 ? 'montant' : 'quantite';
}
/* Part de livraison portée par une unité de chaque ligne, dans l'ordre. */
function partsPort(c) {
  var lignes = (c && c.lignes) || [], livr = ST.nb(c && c.livraison);
  var regle = reglePort(c), out = [];
  if (regle === 'montant') {
    var val = lignes.reduce(function (s, l) { return s + ST.nb(l.qte) * ST.nb(l.prix); }, 0);
    lignes.forEach(function (l) { out.push(val > 0 ? livr * ST.nb(l.prix) / val : 0); });
  } else {
    var qt = lignes.reduce(function (s, l) { return s + ST.nb(l.qte); }, 0);
    lignes.forEach(function () { out.push(qt > 0 ? livr / qt : 0); });
  }
  out.regle = regle;
  return out;
}

/* ------------------------------------------------------------- indexation
   Les commandes et les sorties sont la source ; les mouvements portés par
   chaque article n'en sont qu'une vue, refaite à chaque modification. Tout
   le reste de l'application — marge d'un chantier, valeur du stock — lit
   cette vue sans savoir d'où elle vient. */
function indexerStock() {
  (A.articles || []).forEach(function (a) { a.mouvements = []; });
  (A.commandes || []).forEach(function (c) {
    if (ST.achatMort(c.statut)) return;
    var attendu = !ST.achatRecu(c.statut);
    var parts = partsPort(c);
    (c.lignes || []).forEach(function (l, i) {
      var a = article(l.article); if (!a || ST.nb(l.qte) <= 0) return;
      a.mouvements.push({ date: c.dateLiv || c.dateCmd, sens: 'entree', qte: ST.nb(l.qte),
        prix: ST.nb(l.prix), fraisUnit: ST.arr(parts[i] || 0, 6), commande: c.num || null,
        cmd: c.id, fournisseur: nomFournisseur(c.fournisseur), attendu: attendu });
    });
  });
  (A.sorties || []).forEach(function (s) {
    var st = s.statut;
    /* Une sortie rattachée à un chantier suit le statut du chantier. */
    if (s.chantier) {
      var ch = chantier(s.chantier);
      if (ch) st = ST.VENTE_DE_CHANTIER[ch.statut] || st;
    }
    var etat = s.perte ? 'sorti' : ST.etatVente(st);
    if (etat === 'mort') return;
    (s.lignes || []).forEach(function (l) {
      var a = article(l.article); if (!a || ST.nb(l.qte) <= 0) return;
      /* Un surplus trouvé en comptant (lot e, S3) vit avec les pertes, daté,
         mais il entre : au coût moyen du jour, figé sur la ligne, sans
         commande ni dépense. */
      if (s.ecart === 'surplus') {
        a.mouvements.push({ date: s.date, sens: 'entree', qte: ST.nb(l.qte), prix: ST.nb(l.prix),
          fraisUnit: 0, srt: s.id, recup: true, motif: s.motif || null, attendu: false });
        return;
      }
      a.mouvements.push({ date: s.date, sens: 'sortie', qte: ST.nb(l.qte), prix: ST.nb(l.prix),
        srt: s.id, vente: s.num || null, client: s.client || null, chantier: s.chantier || null,
        perte: !!s.perte, debours: !!s.debours, motif: s.motif || null, etat: etat,
        ecart: s.ecart || null });
    });
  });
}
/* Un seul point d'entrée après toute modification du stock. */
function majStock() {
  indexerStock();
  renderStockFournitures();
  renderCommandes();
  renderRevient();
  renderReglagesStock();
  renderAccueil();
}

/* ------------------------------------------------------------ inventaire */
/* Où l'argent dort. Les quantités ne se comparent pas d'un produit à l'autre
   — mille bambous et mille gaines n'ont rien de commun — mais leur valeur en
   euros, si. C'est la seule échelle partagée par tout le catalogue. */
function ouDortLArgent(articles) {
  var l = (articles || []).map(function (a) {
    return { nom: a.nom || 'Produit', valeur: ST.valeurStock(a),
      detail: E.fmt(ST.quantite(a), 0) + ' ' + ST.courtUniteArt(a.unite) };
  }).filter(function (x) { return x.valeur > 0; })
    .sort(function (x, y) { return y.valeur - x.valeur; });
  if (l.length < 2) return '';
  var tot = l.reduce(function (s2, x) { return s2 + x.valeur; }, 0);
  l.forEach(function (x) { x.part = Math.round(x.valeur / tot * 100); });
  return '<div class="carte2" style="margin-top:11px;padding:11px">' +
    '<p class="eyebrow" style="margin:0 0 9px">Où dort votre argent</p>' +
    barres(l, 'var(--brun-marque)') +
    '<p class="muted" style="font-size:12px;margin:2px 0 0">La valeur est la seule échelle ' +
    'commune : mille bambous et mille gaines ne se comparent pas au nombre.</p></div>';
}

/* L'échelle d'un produit (lot e) : un répulsif se compte au millilitre et se
   lit au litre — « 30 L » dit trois bidons, « 30 000 » ne dit rien. Elle se
   décide sur tous les chiffres de sa carte à la fois. */
function echelleProduit(a) {
  return ST.echelleArt(a.unite, [ST.quantite(a), ST.quantiteAchetee(a), ST.quantiteSortie(a),
    ST.quantiteReservee(a), ST.stockFutur(a), ST.stockPrevu(a), ST.quantiteAttendue(a)]);
}
function qteLue(ech, v) { var x = ST.arr(ST.nb(v) / ech.div, 2); return E.fmt(x, x % 1 ? 2 : 0); }

/* En stock · dont réservé · disponible (S4). La même fonction sert la carte
   de l'inventaire et la fiche du produit : un seul calcul, un seul chiffre. */
function htmlTroisStock(a) {
  var ech = echelleProduit(a), r = ST.quantiteReservee(a), d = ST.stockFutur(a);
  return '<span class="st-trois">' +
    '<span data-st="stock"><b class="num">' + qteLue(ech, ST.quantite(a)) + '</b><small>en stock</small></span>' +
    '<span data-st="reserve"><b class="num">' + (r ? qteLue(ech, r) : '—') + '</b><small>dont réservé</small></span>' +
    '<span data-st="dispo"' + (d < 0 ? ' class="neg"' : '') + '><b class="num">' + qteLue(ech, Math.abs(d)) +
    '</b><small>' + (d < 0 ? 'il en manque' : 'disponible') + '</small></span></span>';
}
/* L'ancien « À prévoir » : seulement s'il y a des devis en attente. */
function htmlSiDevisSignes(a) {
  if (!ST.quantitePrevue(a)) return '';
  var ech = echelleProduit(a), reste = ST.stockPrevu(a);
  return '<span class="st-prev" data-st="prevu">Si les devis en attente sont signés : ' +
    (reste < 0 ? 'il en manquera ' + qteLue(ech, -reste) : 'il en restera ' + qteLue(ech, reste)) +
    ' ' + esc(ech.court) + '</span>';
}
function carteProduit(a) {
  var ech = echelleProduit(a), att = ST.quantiteAttendue(a), rec = ST.quantiteRecuperee(a);
  var plants = ST.stockEnPlants(a);
  var plus = [
    'acheté <b class="num" data-st="achete">' + qteLue(ech, ST.quantiteAchetee(a)) + '</b>',
    'sorti <b class="num" data-st="sorti">' + qteLue(ech, ST.quantiteSortie(a)) + '</b>',
    'coût réel <b class="num" data-st="cout">' + E.fmt(ST.pmp(a), 4) + '</b>\u00A0€/' + esc(ST.courtUniteArt(a.unite)),
    'valeur <b class="num" data-st="valeur">' + E.fmt(ST.valeurStock(a), 2) + '</b>\u00A0€'];
  if (rec) plus.push('<b class="num">+' + qteLue(ech, rec) + '</b> retrouvés au comptage');
  if (att) plus.push('<b class="num" data-st="attendus">+' + qteLue(ech, att) + '</b> attendus');
  if (plants != null) plus.push('≈ <b class="num">' + E.fmt(plants, 0) + '</b> plants couverts');
  return '<button type="button" class="st-art" data-artfiche="' + a.id + '">' +
    '<span class="st-art-t"><i class="pt st-' + ST.etatCarte(a) + '"></i><b>' + esc(a.nom || 'Produit') + '</b>' +
    '<small>' + esc(ech.court) + '</small></span>' +
    htmlTroisStock(a) + htmlSiDevisSignes(a) +
    '<span class="st-plus">' + plus.map(function (x) { return '<span>' + x + '</span>'; }).join('') + '</span>' +
    '</button>';
}
/* La raison d'un produit à recommander (S2), dans l'unité de sa carte. */
function raisonARecommander(x) {
  var a = x.article, ech = echelleProduit(a), u = ' ' + ech.court, q = ST.quantite(a);
  var att = ST.quantiteAttendue(a);
  return (x.raison === 'manque'
    ? 'il en manque ' + qteLue(ech, x.manque) + u + ' pour les chantiers signés · ' + qteLue(ech, q) + u + ' en stock'
    : x.raison === 'rupture' ? 'rupture'
      : qteLue(ech, q) + u + ' en stock, seuil à ' + qteLue(ech, ST.nb(a.seuil))) +
    (att ? ' · ' + qteLue(ech, att) + u + ' attendus' : '') +
    (a.fournisseur ? ' · ' + esc(nomFournisseur(a.fournisseur)) : '');
}

function renderStockFournitures() {
  var z = $('#stock-resume'); if (!z) return;
  var vide = !A.articles.length;
  ['#stock-plein', '#stock-argent', '#stock-aide', '#st-compter'].forEach(function (s) {
    if ($(s)) $(s).hidden = vide;
  });
  if (vide) {
    z.innerHTML = '<div class="vide"><p>Aucun produit au catalogue. Décrivez d’abord ce que ' +
      'vous achetez — gaines, tuteurs, répulsif — puis enregistrez vos commandes : ' +
      'l’inventaire se remplira tout seul.</p>' +
      '<div class="btn-rang" style="justify-content:center">' +
      '<button class="btn primaire" id="stock-imp-vide">Importer un fichier</button>' +
      '<button class="btn" data-versregl="stock">Ouvrir le catalogue</button></div></div>';
    ['#stock-table', '#stock-alertes', '#stock-argent'].forEach(function (s) { if ($(s)) $(s).innerHTML = ''; });
    return;
  }
  var val = ST.valeurTotale(A.articles);
  /* Le compte est celui d'Aujourd'hui et du ☰ (S2) : le réservé y entre. */
  var rec = ST.aRecommander(A.articles);
  var ruptures = A.articles.filter(function (a) { return ST.etatStock(a) === 'rupture'; });
  var attendu = A.articles.reduce(function (s, a) { return s + ST.quantiteAttendue(a); }, 0);

  z.innerHTML = '<div class="kpi st-kpi">' +
    '<div class="carte2"><b class="num">' + eur(val) + '</b><small>valeur du stock</small></div>' +
    '<div class="carte2"><b class="num">' + A.articles.length + '</b><small>produit' +
      (A.articles.length > 1 ? 's' : '') + '</small></div>' +
    '<div class="carte2"><b class="num">' + E.fmt(attendu, 0) + '</b><small>en commande</small></div>' +
    '<div class="carte2' + (rec.length ? ' st-k-tiede' : '') + '"><b class="num">' + rec.length +
      '</b><small>à recommander</small></div>' +
    /* « En rupture » n'est pas dans la maquette, mais il existait : il reste,
       quand il y a lieu (lot e). */
    (ruptures.length ? '<div class="carte2 st-k-alerte"><b class="num">' +
      ruptures.length + '</b><small>en rupture</small></div>' : '') +
    '</div>';

  /* À recommander en haut, avant les cartes (S2). */
  $('#stock-alertes').innerHTML = rec.length
    ? '<div class="carte st-reco"><div class="carte-titre"><h2>À recommander</h2>' +
      '<span class="st-compte">' + rec.length + '</span></div>' + rec.map(function (x) {
        var a = x.article;
        return '<button class="alerte" data-artfiche="' + a.id + '" data-reco="' + x.raison + '">' +
          '<i class="ic ' + (x.raison === 'seuil' ? 'st-faible' : 'st-rupture') + '"></i>' +
          '<span><b>' + esc(a.nom || '') + '</b><small>' + raisonARecommander(x) + '</small></span></button>';
      }).join('') + '</div>'
    : '';

  var l = A.articles.slice().sort(function (a, b) {
    return (a.nom || '').localeCompare(b.nom || '', 'fr');
  });
  /* Les quantités ne se cumulent que si tout le catalogue parle la même
     unité — sinon on additionnerait des millilitres et des pièces. Seule la
     valeur, en euros, se cumule toujours. */
  var unites = {};
  l.forEach(function (a) { unites[a.unite || 'unite'] = 1; });
  var uniteUnique = Object.keys(unites).length === 1;
  var somme = function (f) { return l.reduce(function (s, a) { return s + f(a); }, 0); };
  $('#stock-table').innerHTML = '<div class="st-cartes">' + l.map(carteProduit).join('') + '</div>' +
    '<div class="st-total" id="st-total"><div><span>Valeur du stock</span>' +
    '<b class="num" data-st="valeurtotale">' + E.fmt(val, 2) + '\u00A0€</b></div>' +
    '<small data-st="quantites">' + (uniteUnique
      ? 'Au total : ' + E.fmt(somme(ST.quantite), 0) + ' en stock · ' + E.fmt(somme(ST.quantiteAchetee), 0) +
        ' achetés · ' + E.fmt(somme(ST.quantiteSortie), 0) + ' sortis'
      : 'Unités différentes : les quantités ne s’additionnent pas.') + '</small></div>';
  if ($('#stock-argent')) $('#stock-argent').innerHTML = ouDortLArgent(A.articles);
}

/* ------------------------------------------------------- fiche d'un produit */
function ouvrirFicheArticle(id) {
  var a = article(id); if (!a) return;
  var u = ST.courtUniteArt(a.unite);
  var mv = ST.mouvements(a).slice().sort(function (x, y) { return (y.date || 0) - (x.date || 0); });
  var ca = ST.caVendu(a), coutV = ST.arr(ST.quantiteVendue(a) * ST.pmp(a), 2);

  modale(a.nom || 'Produit',
    /* En tête, les trois chiffres de sa carte (lot e) : même fonction. */
    '<div class="st-fiche-trois">' + htmlTroisStock(a) + htmlSiDevisSignes(a) + '</div>' +
    '<div class="kpi">' +
    '<div class="carte2"><b class="num">' + E.fmt(ST.pmp(a), 4) + '</b><small>coût unitaire réel</small></div>' +
    '<div class="carte2"><b class="num">' + eur(ST.valeurStock(a)) + '</b><small>valeur</small></div>' +
    (ST.stockEnPlants(a) != null ? '<div class="carte2"><b class="num">' +
      E.fmt(ST.stockEnPlants(a), 0) + '</b><small>plants couverts</small></div>' : '') +
    '</div>' +
    (ca ? '<div class="carte2" style="margin:11px 0"><div style="display:flex;justify-content:space-between;font-size:13.5px">' +
      '<span>' + E.fmt(ST.quantiteVendue(a), 0) + ' ' + esc(u) + ' vendus</span><b class="num">' + eur(ca) + '</b></div>' +
      '<div style="display:flex;justify-content:space-between;font-size:13.5px;margin-top:3px">' +
      '<span class="muted">marge brute</span><b class="num">' + eur(ST.arr(ca - coutV, 2)) +
      (ca > 0 ? ' · ' + E.fmt((ca - coutV) / ca * 100, 1) + ' %' : '') + '</b></div></div>' : '') +
    (ST.quantiteDebours(a) ? '<p class="muted" style="font-size:12.5px;margin:0 0 9px">' +
      E.fmt(ST.quantiteDebours(a), 0) + ' ' + esc(u) + ' refacturés en débours pour ' +
      eur(ST.caDebours(a)) + ', hors chiffre d’affaires.</p>' : '') +
    (ST.quantiteAttendue(a) ? '<p class="muted" style="font-size:12.5px;margin:0 0 9px">' +
      E.fmt(ST.quantiteAttendue(a), 0) + ' ' + esc(u) + ' commandés, pas encore reçus.</p>' : '') +
    '<p class="eyebrow" style="margin:14px 0 6px">Mouvements</p>' +
    (mv.length ? '<div style="max-height:44vh;overflow:auto">' + mv.map(function (m) {
      var ch = m.chantier ? chantier(m.chantier) : null;
      var coul = m.sens === 'entree' ? (m.attendu ? 'st-attendu' : 'st-ok')
        : m.perte ? 'st-rupture' : m.etat === 'sorti' ? 'st-sorti' : 'st-faible';
      return '<div class="liste-item"><span class="pastille ' + coul + '"></span>' +
        '<div class="li-c"><b>' + (m.sens === 'entree' ? '+' : '−') + E.fmt(ST.nb(m.qte), 0) + ' ' + esc(u) +
        (m.sens === 'entree' ? ' à ' + E.fmt(ST.coutReel(m), 4) + ' €'
          : ST.nb(m.prix) ? ' à ' + E.fmt(ST.nb(m.prix), 4) + ' €' : '') + '</b>' +
        '<small>' + dateCourte(m.date) +
        (m.commande ? ' · ' + esc(m.commande) : '') +
        (m.fournisseur ? ' · ' + esc(m.fournisseur) : '') +
        (m.client ? ' · ' + esc(m.client) : '') +
        (ch ? ' · ' + esc(C.nomChantier(ch)) : '') +
        (m.attendu ? ' · attendu' : '') +
        (m.etat === 'engage' ? ' · réservé' : m.etat === 'prevu' ? ' · prévu' : '') +
        (m.recup ? ' · récupération, sans dépense' + (m.motif ? ' (' + esc(m.motif) + ')' : '') : '') +
        (m.perte ? ' · perte' + (m.motif ? ' (' + esc(m.motif) + ')' : '') : '') +
        '</small></div></div>';
    }).join('') + '</div>' : '<div class="vide"><p>Aucun mouvement.</p></div>') +
    '<div class="btn-rang" style="margin-top:12px">' +
    '<button class="btn primaire" id="fa-cmd">Commande</button>' +
    '<button class="btn" id="fa-sortie">Sortie</button>' +
    '<button class="btn" id="fa-compter">Compter</button>' +
    '<button class="btn" id="fa-perte">Noter une perte</button>' +
    '<button class="btn btn-min" id="fa-mod">Modifier le produit</button></div>');

  $('#fa-cmd').addEventListener('click', function () { fermerModale(); ouvrirCommande(null, id); });
  $('#fa-sortie').addEventListener('click', function () { fermerModale(); ouvrirSortieStock(null, false, id); });
  $('#fa-compter').addEventListener('click', function () { fermerModale(); ouvrirCompter(id); });
  $('#fa-perte').addEventListener('click', function () { fermerModale(); ouvrirSortieStock(null, true, id); });
  $('#fa-mod').addEventListener('click', function () { fermerModale(); ouvrirArticle(id); });
}

/* Le bouton d'action ouvre la bonne fenêtre selon l'onglet ouvert. */
function nouveauMouvement() {
  var o = A.mvt || 'achats';
  if (o === 'achats') ouvrirCommande(null);
  else ouvrirSortieStock(null, o === 'pertes');
}

/* -------------------------------------------------- entrées et sorties */
var AIDE_MVT = {
  achats: 'Une commande par ligne, avec ses articles et ses frais de livraison. ' +
    'Tant qu’elle n’est pas marquée reçue, elle n’entre pas dans le stock.',
  sorties: 'Ce que réservent les chantiers signés est encore dans le stock : il en sort à ' +
    '« Travaux terminés ». Rattachée à un chantier, la sortie suit son statut.',
  pertes: 'Casse, vol, produit périmé, écart de comptage : la quantité quitte le stock sans ' +
    'chiffre d’affaires. Un écart se date du jour où vous comptez ; l’historique n’est jamais réécrit.'
};
/* Les mots du bouton suivent la sous-pastille (lot e) : « Enregistrer »
   ne disait pas ce qu'il allait ouvrir. */
var BOUTON_MVT = { achats: '+ Commande', sorties: 'Sortie à la main', pertes: 'Noter une perte' };
function renderCommandes() {
  var z = $('#liste-commandes'); if (!z) return;
  var onglet = A.mvt || 'achats';
  $$('#mvt-nav .chip').forEach(function (b) {
    b.setAttribute('aria-pressed', String(b.dataset.mvt === onglet));
  });
  if ($('#mvt-aide')) $('#mvt-aide').textContent = AIDE_MVT[onglet];
  if ($('#cmd-nouvelle')) $('#cmd-nouvelle').textContent = BOUTON_MVT[onglet];
  if ($('#cmd-compter')) $('#cmd-compter').hidden = onglet !== 'pertes' || !A.articles.length;
  z.innerHTML = onglet === 'achats' ? listeAchats() : onglet === 'pertes' ? listePertes() : listeSorties();
}

function listeAchats() {
  var l = (A.commandes || []).slice().sort(function (a, b) {
    return (b.dateCmd || b.dateLiv || 0) - (a.dateCmd || a.dateLiv || 0);
  });
  if (!l.length) {
    return '<div class="vide"><p>Aucune commande. Enregistrez-en une : les frais de livraison ' +
      'seront répartis sur les articles, et le stock se mettra à jour.</p>' +
      '<button class="btn primaire" id="cmd-vide">Nouvelle commande</button></div>';
  }
  return l.map(function (c) {
    var qte = (c.lignes || []).reduce(function (s, x) { return s + ST.nb(x.qte); }, 0);
    var uu = null, mixte = false;
    (c.lignes || []).forEach(function (x) {
      var a = article(x.article); if (!a) return;
      if (uu == null) uu = a.unite; else if (uu !== a.unite) mixte = true;
    });
    var unite = mixte || !uu ? 'unités' : ST.courtUniteArt(uu);
    var march = (c.lignes || []).reduce(function (s, x) { return s + ST.nb(x.qte) * ST.nb(x.prix); }, 0);
    var recu = ST.achatRecu(c.statut), mort = ST.achatMort(c.statut);
    return '<div class="liste-item' + (mort ? ' epuise' : '') + '">' +
      '<span class="pastille ' + (mort ? 'st-attendu' : recu ? 'st-ok' : 'st-faible') + '"' +
      ' style="align-self:flex-start;margin-top:3px"></span>' +
      '<div class="li-c"><b>' + esc(c.num || 'Sans numéro') + ' — ' +
      eur(ST.arr(march + ST.nb(c.livraison), 2)) +
      (recu ? '' : ' <i class="etiq st-faible">' +
        esc(ST.nomStatutAchat(c.statut).toLowerCase()) + '</i>') + '</b>' +
      '<small>' + dateCourte(c.dateLiv || c.dateCmd) +
      ' · ' + esc(ST.nomStatutAchat(c.statut)) +
      (c.fournisseur ? ' · ' + esc(nomFournisseur(c.fournisseur)) : '') +
      ' · ' + E.fmt(qte, 0) + ' ' + esc(unite) +
      (ST.nb(c.livraison) ? ' · dont ' + eur(ST.nb(c.livraison)) + ' de livraison' : '') + '<br>' +
      (c.lignes || []).map(function (x) {
        var a = article(x.article);
        return esc(a ? a.nom : '?') + ' ' + E.fmt(ST.nb(x.qte), 0) + ' × ' + E.fmt(ST.nb(x.prix), 4) + ' €';
      }).join(' · ') + '</small></div>' +
      '<div style="display:flex;flex-direction:column;gap:5px;flex:none">' +
      (recu || mort ? '' : '<button class="btn-min" data-cmdrecu="' + c.id + '">Reçue</button>') +
      '<button class="btn-min" data-cmdmod="' + c.id + '">Modifier</button></div></div>';
  }).join('');
}

/* Du plus récent au plus ancien ; à date égale, le numéro de facture
   tranche, ce qui remet les pièces d'une même journée dans leur ordre. */
function sortiesTriees(pertes) {
  return (A.sorties || []).filter(function (s) { return !!s.perte === !!pertes; })
    .sort(function (a, b) {
      return (b.date || 0) - (a.date || 0) ||
        String(b.num || '').localeCompare(String(a.num || ''), 'fr', { numeric: true });
    });
}
function etatSortie(s) {
  var ch = s.chantier ? chantier(s.chantier) : null;
  var st = s.statut;
  if (ch) st = ST.VENTE_DE_CHANTIER[ch.statut] || st;
  return { ch: ch, st: st, etat: s.perte ? 'sorti' : ST.etatVente(st) };
}

/* Sorties (lot e) : les réservées d'abord, celles qu'on vient lire avant
   de charger le camion ; puis ce que les devis en attente réserveraient,
   les sorties faites, les annulées. Chaque ligne garde ce qu'elle portait. */
var GROUPES_SORTIES = [
  { etat: 'engage', titre: 'Réservé' },
  { etat: 'prevu', titre: 'Si les devis en attente sont signés' },
  { etat: 'sorti', titre: 'Sorti' },
  { etat: 'mort', titre: 'Annulé' }
];
function listeSorties() {
  var l = sortiesTriees(false);
  if (!l.length) {
    return '<div class="vide"><p>Aucune sortie. Enregistrez ce qui part sur un chantier ou ce que vous refacturez.' +
      '</p><button class="btn primaire" id="cmd-vide">Nouvelle sortie</button></div>';
  }
  return GROUPES_SORTIES.map(function (g) {
    var d = l.filter(function (s) { return etatSortie(s).etat === g.etat; });
    if (!d.length) return '';
    return '<p class="eyebrow st-groupe" data-sgroupe="' + g.etat + '">' + g.titre + ' · ' + d.length + '</p>' +
      d.map(ligneSortie).join('');
  }).join('');
}
function ligneSortie(s) {
  var e = etatSortie(s), ch = e.ch, etat = e.etat;
  var ca = (s.lignes || []).reduce(function (t, x) { return t + ST.nb(x.qte) * ST.nb(x.prix); }, 0);
  var cout = (s.lignes || []).reduce(function (t, x) {
    var a = article(x.article); return t + ST.nb(x.qte) * (a ? ST.pmp(a) : 0);
  }, 0);
  var coul = s.debours ? 'st-debours' : etat === 'sorti' ? 'st-ok'
    : etat === 'engage' ? 'st-faible' : 'st-attendu';
  var titre = s.num || (ch ? C.nomChantier(ch) : s.client || 'Sortie');
  var sous = [];
  if (etat === 'engage') sous.push('réservé depuis la signature, sortira à « Travaux terminés »');
  else if (etat === 'sorti') sous.push('sorti le ' + dateCourte(s.date) + ' · ' + (s.auto ? 'automatique' : 'à la main'));
  else sous.push(dateCourte(s.date) + ' · ' + esc(ST.nomStatutVente(e.st)));
  if (s.client) sous.push(esc(s.client));
  if (ch) sous.push(esc(C.nomChantier(ch)));
  if (!s.debours && ca) sous.push('marge ' + eur(ST.arr(ca - cout, 2)));
  return '<div class="liste-item' + (etat === 'mort' ? ' epuise' : '') + '" data-sortie="' + s.id + '" data-setat="' + etat + '">' +
    '<span class="pastille ' + coul + '" style="align-self:flex-start;margin-top:3px"></span>' +
    '<div class="li-c"><b>' + esc(titre) + ' — ' + eur(ST.arr(ca, 2)) +
    (etat === 'engage' ? ' <i class="etiq st-faible">réservé</i>' : '') +
    (s.debours ? ' <i class="etiq st-debours">débours</i>' : '') +
    (s.auto ? ' <i class="etiq st-attendu">suit la facture</i>' : '') + '</b>' +
    '<small>' + sous.join(' · ') + '<br>' +
    (s.lignes || []).map(function (x) {
      var a = article(x.article);
      return esc(a ? a.nom : '?') + ' ' + E.fmt(ST.nb(x.qte), 0) + ' × ' + E.fmt(ST.nb(x.prix), 4) + ' €';
    }).join(' · ') + '</small></div>' +
    '<button class="btn-min" data-srtmod="' + s.id + '">Modifier</button></div>';
}

/* Pertes (lot e) : les pertes et les écarts de comptage, datés, du plus
   récent au plus ancien. Un surplus ne se rouvre pas dans la fenêtre d'une
   perte — il en ressortirait perte : il se retire, et part à la corbeille. */
function listePertes() {
  var l = sortiesTriees(true);
  if (!l.length) {
    return '<div class="vide"><p>Aucune perte enregistrée.</p>' +
      '<button class="btn primaire" id="cmd-vide">Enregistrer une perte</button></div>';
  }
  return l.map(function (s) {
    var plus = s.ecart === 'surplus', signe = plus ? '+' : '−';
    var val = (s.lignes || []).reduce(function (t, x) {
      var a = article(x.article);
      return t + ST.nb(x.qte) * (plus ? ST.nb(x.prix) : (a ? ST.pmp(a) : 0));
    }, 0);
    return '<div class="liste-item" data-perte="' + s.id + '"' + (s.ecart ? ' data-ecart="' + s.ecart + '"' : '') + '>' +
      '<span class="pastille ' + (plus ? 'st-ok' : 'st-rupture') + '" style="align-self:flex-start;margin-top:3px"></span>' +
      '<div class="li-c"><b>' + (s.ecart ? 'Écart d’inventaire' : 'Perte') +
      ' <span class="num">' + signe + ' ' + eur(ST.arr(val, 2)) + '</span></b>' +
      '<small>' + [dateCourte(s.date)].concat(s.motif ? [esc(s.motif)] : []).join(' · ') + '<br>' +
      (s.lignes || []).map(function (x) {
        var a = article(x.article);
        return esc(a ? a.nom : '?') + ' ' + signe + E.fmt(ST.nb(x.qte), ST.nb(x.qte) % 1 ? 2 : 0) +
          ' ' + esc(a ? ST.courtUniteArt(a.unite) : '');
      }).join(' · ') + (plus ? ' · récupération au coût moyen, sans dépense' : '') + '</small></div>' +
      (plus ? '<button class="btn-min" data-srtsup="' + s.id + '">Retirer</button>'
        : '<button class="btn-min" data-srtmod="' + s.id + '">Modifier</button>') + '</div>';
  }).join('');
}
/* Retirer un surplus de comptage : comme toute sortie supprimée, il reste
   récupérable dans la corbeille. */
function retirerSurplus(id) {
  var s = sortie(id); if (!s) return;
  if (!confirm('Retirer cet écart ? Le stock sera recalculé sans lui.\n\nIl restera récupérable ' +
    B.JOURS_POUBELLE + ' jours dans ' + B.CHEMIN_CORBEILLE + '.')) return;
  A.sorties = A.sorties.filter(function (x) { return x.id !== id; });
  jeterObjet('sortie', s, 'Écart d’inventaire', (s.lignes || []).length + ' ligne' +
    ((s.lignes || []).length > 1 ? 's' : ''))
    .then(sauverSorties).then(function () { majStock(); toast('Écart mis à la corbeille.'); });
}

/* ================================================== COMPTER LE STOCK (S3)
   Une seule feuille, tous les produits : on tape ce qu'on a sous les yeux,
   une case vide ne dit rien. L'écart s'affiche sous la ligne, en direct,
   sans refaire la feuille. À l'enregistrement, un manque devient une perte
   datée du jour, un surplus une récupération au coût moyen, sans dépense ;
   ce qui a été enregistré avant ne bouge pas. */
var comptes = {};
function produitsACompter() {
  return A.articles.slice().sort(function (a, b) {
    return (a.nom || '').localeCompare(b.nom || '', 'fr');
  });
}
/* On compte dans l'unité qu'on lit : un répulsif en litres se compte en
   litres ; la conversion se fait ici, à la frontière. */
function ecartCompte(a) {
  var ech = ST.echelleArt(a.unite, [ST.quantite(a)]);
  var v = comptes[a.id];
  if (v == null || String(v).trim() === '') return null;
  return ST.ecartComptage(a, ST.nb(v) * ech.div);
}
function ouvrirCompter(vise) {
  if (!A.articles.length) { toast('Aucun produit à compter.'); return; }
  comptes = {};
  var jour = dateCourte(Date.now());
  modale('Compter le stock',
    '<p class="mj-aide st-cpt-aide">Comptez ce qui est là : le réservé y est encore tant que le chantier ' +
    'n’est pas terminé. Laissez vide ce que vous n’avez pas compté.</p>' +
    '<div class="mj-zone st-cpt">' + produitsACompter().map(function (a) {
      var ech = ST.echelleArt(a.unite, [ST.quantite(a)]);
      return '<div class="st-cpt-l' + (a.id === vise ? ' vise' : '') + '" data-cptl="' + a.id + '">' +
        '<label class="st-cpt-n" for="cpt-' + a.id + '"><b>' + esc(a.nom || 'Produit') + '</b>' +
        '<small>Sylve en attend ' + qteLue(ech, ST.quantite(a)) + ' ' + esc(ech.court) + '</small></label>' +
        '<span class="st-cpt-c"><input type="text" id="cpt-' + a.id + '" data-cpt="' + a.id + '" inputmode="decimal" ' +
        'autocomplete="off" placeholder="—"><small>' + esc(ech.court) + '</small></span>' +
        '<span class="st-cpt-e" id="cpt-e-' + a.id + '"></span></div>';
    }).join('') + '</div>' +
    '<div class="mj-pied"><div id="cpt-apercu"></div>' +
    '<div class="btn-rang" style="margin:0"><button class="btn primaire plein" id="cpt-ok">Enregistrer</button></div></div>');
  majCompter(jour);
  $('#modale-corps .st-cpt').addEventListener('input', function (e) {
    var i = e.target.closest('[data-cpt]'); if (!i) return;
    comptes[i.dataset.cpt] = i.value;
    majCompter(jour);
  });
  $('#cpt-ok').addEventListener('click', enregistrerComptage);
  if (vise) {
    var c = $('#cpt-' + vise);
    if (c) {
      c.focus();
      if (c.scrollIntoView) c.scrollIntoView({ block: 'center' });
    }
  }
}
/* La frappe ne refait que la phrase sous la ligne et le pied : le champ
   garde la main. */
function majCompter(jour) {
  var n = 0, tot = 0;
  produitsACompter().forEach(function (a) {
    var z = $('#cpt-e-' + a.id); if (!z) return;
    var e = ecartCompte(a), ech = ST.echelleArt(a.unite, [ST.quantite(a)]), u = ' ' + ech.court;
    var v = ST.arr(Math.abs(e || 0) * ST.pmp(a), 2);
    if (e == null) { z.textContent = ''; z.className = 'st-cpt-e'; return; }
    if (e === 0) { z.textContent = 'Juste : rien à corriger.'; z.className = 'st-cpt-e juste'; return; }
    n++; tot += e < 0 ? -v : v;
    z.textContent = e < 0
      ? 'Il en manque ' + qteLue(ech, -e) + u + ' : perte datée du ' + jour + ', ≈ ' + eur(v) + '.'
      : qteLue(ech, e) + u + ' de plus que prévu : récupération au coût moyen (≈ ' + eur(v) + '), sans dépense.';
    z.className = 'st-cpt-e ' + (e < 0 ? 'moins' : 'plus');
  });
  var p = $('#cpt-apercu'); if (!p) return;
  p.innerHTML = n
    ? '<div class="mj-tot"><b>' + n + ' écart' + (n > 1 ? 's' : '') + '</b><b class="mj-montant num">' +
      (tot < 0 ? '− ' : '+ ') + eur(ST.arr(Math.abs(tot), 2)) + '</b></div>' +
      '<small class="muted">gardés dans Pertes, datés du ' + jour + ' ; l’historique n’est pas réécrit</small>'
    : '<span class="muted">Rien à corriger pour l’instant.</span>';
}
function enregistrerComptage() {
  var date = versDate(C.jourCle(Date.now())), jour = dateCourte(date), n = 0;
  A.sorties = A.sorties || [];
  produitsACompter().forEach(function (a) {
    var e = ecartCompte(a);
    if (e == null || e === 0) return;
    var ech = ST.echelleArt(a.unite, [ST.quantite(a)]), u = ' ' + ech.court;
    var attendu = ST.quantite(a);
    A.sorties.push({ id: uid(), date: date, perte: true, ecart: e < 0 ? 'manque' : 'surplus',
      motif: 'Écart d’inventaire : compté ' + qteLue(ech, attendu + e) + u + ', Sylve en attendait ' +
        qteLue(ech, attendu) + u,
      num: '', client: '', chantier: null, debours: false, statut: 'fini',
      /* Le surplus porte son coût moyen du jour : il entre à ce prix, et le
         coût moyen n'en bouge pas. */
      lignes: [{ article: a.id, qte: Math.abs(e), prix: e < 0 ? 0 : ST.pmp(a) }], maj: Date.now() });
    n++;
  });
  comptes = {};
  if (!n) { fermerModale(); toast('Rien à corriger : ce que vous avez compté correspond au stock.'); return; }
  sauverSorties().then(function () {
    fermerModale();
    A.mvt = 'pertes';
    indexerStock();
    allerModule('stock', 'commandes');
    majStock();
    toast(n + ' écart' + (n > 1 ? 's' : '') + ' enregistré' + (n > 1 ? 's' : '') + ', daté' + (n > 1 ? 's' : '') +
      ' du ' + jour + ' : les voici dans Pertes.');
  });
}

/* ------------------------------------------------ catalogue et carnet
   Les listes déroulantes des commandes viennent d'ici, et de nulle part
   ailleurs : un produit saisi une fois est proposé partout. */
function renderReglagesStock() {
  var zf = $('#rf-liste'); if (!zf) return;
  var lf = (A.fournisseurs || []).slice().sort(function (a, b) {
    return (a.nom || '').localeCompare(b.nom || '', 'fr');
  });
  zf.innerHTML = lf.length ? lf.map(function (f) {
    var n = (A.commandes || []).filter(function (c) { return c.fournisseur === f.id; }).length;
    return '<div class="liste-item"><div class="li-c"><b>' + esc(f.nom || '') + '</b><small>' +
      [f.categorie, f.contact, f.tel, f.ville].filter(Boolean).map(esc).join(' · ') +
      (n ? (f.categorie || f.contact || f.tel || f.ville ? ' · ' : '') + n + ' commande' + (n > 1 ? 's' : '') : '') +
      '</small></div>' +
      '<button class="btn-min" data-fourmod="' + f.id + '">Modifier</button></div>';
  }).join('') : '<p class="muted" style="font-size:12.5px;margin:0">Aucun fournisseur.</p>';

  var zp = $('#rp-liste'); if (!zp) return;
  var lp = A.articles.slice().sort(function (a, b) {
    return (a.type || '').localeCompare(b.type || '') || (a.nom || '').localeCompare(b.nom || '', 'fr');
  });
  zp.innerHTML = lp.length ? lp.map(function (a) {
    return '<div class="liste-item"><div class="li-c"><b>' + esc(a.nom || '') + '</b><small>' +
      esc(ST.nomTypeArt(a.type)) + ' · ' + esc(ST.nomUniteArt(a.unite)) +
      (a.fournisseur ? ' · ' + esc(nomFournisseur(a.fournisseur)) : '') +
      (ST.nb(a.dosage) ? ' · ' + E.fmt(ST.nb(a.dosage), 2) + ' ' + esc(ST.courtUniteArt(a.unite)) + '/plant' : '') +
      (ST.nb(a.seuil) ? ' · seuil ' + E.fmt(ST.nb(a.seuil), 0) : '') +
      (a.designation ? '<br>' + esc(a.designation) : '') +
      '</small></div>' +
      '<button class="btn-min" data-artmod="' + a.id + '">Modifier</button></div>';
  }).join('') : '<p class="muted" style="font-size:12.5px;margin:0">Aucun produit.</p>';
}

function ouvrirFournisseur(id) {
  var f = id ? fournisseur(id) : {};
  if (!f) return;
  modale(id ? 'Modifier le fournisseur' : 'Nouveau fournisseur',
    '<div class="champ"><label class="eyebrow" for="fo-nom">Nom</label>' +
    '<input type="text" id="fo-nom" class="gros" autocomplete="off" value="' + esc(f.nom || '') + '"></div>' +
    '<div class="champ"><label class="eyebrow" for="fo-cat">Catégorie de produit</label>' +
    '<input type="text" id="fo-cat" autocomplete="off" placeholder="protection des plants, plants…" value="' + esc(f.categorie || '') + '"></div>' +
    '<div class="grille g2">' +
    '<div class="champ"><label class="eyebrow" for="fo-contact">Contact</label>' +
    '<input type="text" id="fo-contact" autocomplete="off" value="' + esc(f.contact || '') + '"></div>' +
    '<div class="champ"><label class="eyebrow" for="fo-tel">Téléphone</label>' +
    '<input type="tel" id="fo-tel" autocomplete="off" value="' + esc(f.tel || '') + '"></div>' +
    '<div class="champ"><label class="eyebrow" for="fo-mail">Courriel</label>' +
    '<input type="email" id="fo-mail" autocomplete="off" value="' + esc(f.mail || '') + '"></div>' +
    '<div class="champ"><label class="eyebrow" for="fo-ville">Ville</label>' +
    '<input type="text" id="fo-ville" autocomplete="off" value="' + esc(f.ville || '') + '"></div>' +
    '</div>' +
    '<div class="champ"><label class="eyebrow" for="fo-note">Notes</label>' +
    '<textarea id="fo-note" rows="2">' + esc(f.notes || '') + '</textarea></div>' +
    '<div class="btn-rang" style="margin-top:11px">' +
    '<button class="btn primaire" id="fo-ok">Valider</button>' +
    (id ? '<button class="btn danger btn-min" id="fo-sup">Supprimer</button>' : '') + '</div>');
  $('#fo-ok').addEventListener('click', function () {
    var nom = $('#fo-nom').value.trim();
    if (!nom) { toast('Donnez un nom.'); return; }
    var maj = { nom: nom, categorie: $('#fo-cat').value.trim(), contact: $('#fo-contact').value.trim(),
      tel: $('#fo-tel').value.trim(), mail: $('#fo-mail').value.trim(),
      ville: $('#fo-ville').value.trim(), notes: $('#fo-note').value.trim(), maj: Date.now() };
    if (id) Object.keys(maj).forEach(function (k) { f[k] = maj[k]; });
    else { maj.id = uid(); A.fournisseurs.push(maj); }
    sauverFournisseurs().then(function () {
      fermerModale(); majStock(); toast(id ? 'Fournisseur modifié.' : 'Fournisseur ajouté.');
    });
  });
  if (id) $('#fo-sup').addEventListener('click', function () {
    var n = (A.commandes || []).filter(function (c) { return c.fournisseur === id; }).length;
    if (n && !confirm(n + ' commande' + (n > 1 ? 's sont rattachées' : ' est rattachée') +
      ' à ce fournisseur. Le supprimer quand même ?')) return;
    A.fournisseurs = A.fournisseurs.filter(function (x) { return x.id !== id; });
    jeterObjet('fournisseur', f, f.nom || 'Fournisseur', f.categorie || '')
      .then(sauverFournisseurs).then(function () {
        fermerModale(); majStock(); toast('Fournisseur mis à la corbeille.');
      });
  });
}

function ouvrirArticle(id) {
  var a = id ? article(id) : { unite: 'unite', type: 'protection' };
  if (!a) return;
  modale(id ? 'Modifier le produit' : 'Nouveau produit',
    '<div class="champ"><label class="eyebrow" for="ar-nom">Nom court</label>' +
    '<input type="text" id="ar-nom" class="gros" autocomplete="off" placeholder="gaine 14*120, tuteur acacia…" value="' + esc(a.nom || '') + '"></div>' +
    '<div class="champ"><label class="eyebrow" for="ar-des">Désignation complète</label>' +
    '<input type="text" id="ar-des" autocomplete="off" placeholder="telle qu’elle figure sur la facture" value="' + esc(a.designation || '') + '"></div>' +
    '<div class="grille g2">' +
    '<div class="champ"><label class="eyebrow" for="ar-type">Type</label>' +
    '<select id="ar-type">' + ST.TYPES_ART.map(function (t) {
      return '<option value="' + t.c + '"' + (a.type === t.c ? ' selected' : '') + '>' + t.n + '</option>';
    }).join('') + '</select></div>' +
    '<div class="champ"><label class="eyebrow" for="ar-unite">Unité</label>' +
    '<select id="ar-unite">' + ST.UNITES_ART.map(function (u) {
      return '<option value="' + u.c + '"' + (a.unite === u.c ? ' selected' : '') + '>' + u.n + '</option>';
    }).join('') + '</select></div>' +
    '<div class="champ"><label class="eyebrow" for="ar-four">Fournisseur habituel</label>' +
    '<select id="ar-four"><option value="">— aucun —</option>' +
    (A.fournisseurs || []).slice().sort(function (x, y) {
      return (x.nom || '').localeCompare(y.nom || '', 'fr');
    }).map(function (f) {
      return '<option value="' + f.id + '"' + (a.fournisseur === f.id ? ' selected' : '') + '>' + esc(f.nom) + '</option>';
    }).join('') + '</select></div>' +
    '<div class="champ"><label class="eyebrow" for="ar-ref">Référence</label>' +
    '<input type="text" id="ar-ref" autocomplete="off" value="' + esc(a.reference || '') + '"></div>' +
    '<div class="champ"><label class="eyebrow" for="ar-seuil">Seuil d’alerte</label>' +
    '<input type="text" id="ar-seuil" inputmode="decimal" placeholder="facultatif" value="' + (a.seuil || '') + '"></div>' +
    '<div class="champ" id="ar-dosage-champ"><label class="eyebrow" for="ar-dosage">Dosage par plant</label>' +
    '<input type="text" id="ar-dosage" inputmode="decimal" placeholder="ex. 6 ml" value="' + (a.dosage || '') + '"></div>' +
    '</div>' +
    '<p class="muted" style="font-size:11.5px;margin:6px 0 0" id="ar-dosage-aide">Le dosage sert aux produits achetés ' +
    'au litre ou au mètre et facturés au plant : le stock se lit alors aussi en nombre de plants.</p>' +
    '<div class="btn-rang" style="margin-top:11px">' +
    '<button class="btn primaire" id="ar-ok">Valider</button>' +
    (id ? '<button class="btn danger btn-min" id="ar-sup">Supprimer</button>' : '') + '</div>');
  /* Un produit compté au plant n'a pas de dosage par plant : le champ n'a
     alors aucun sens et se retire. */
  var majDosage = function () {
    var dosable = ST.UNITE_DOSABLE($('#ar-unite').value);
    $('#ar-dosage-champ').style.display = dosable ? '' : 'none';
    $('#ar-dosage-aide').style.display = dosable ? '' : 'none';
  };
  $('#ar-unite').addEventListener('change', majDosage);
  majDosage();
  $('#ar-ok').addEventListener('click', function () {
    var nom = $('#ar-nom').value.trim();
    if (!nom) { toast('Donnez un nom.'); return; }
    var maj = { nom: nom, designation: $('#ar-des').value.trim(), type: $('#ar-type').value,
      unite: $('#ar-unite').value, seuil: ST.nb($('#ar-seuil').value) || null,
      fournisseur: $('#ar-four').value || null, reference: $('#ar-ref').value.trim(),
      /* Un produit déjà compté au plant n'a pas de dosage par plant : le champ
         est masqué, et sa valeur ne doit pas survivre à un changement d'unité. */
      dosage: (ST.UNITE_DOSABLE($('#ar-unite').value) ? ST.nb($('#ar-dosage').value) || null : null),
      maj: Date.now() };
    if (id) Object.keys(maj).forEach(function (k) { a[k] = maj[k]; });
    else { maj.id = uid(); maj.mouvements = []; A.articles.push(maj); }
    sauverArticles().then(function () {
      fermerModale(); majStock(); toast(id ? 'Produit modifié.' : 'Produit créé.');
    });
  });
  if (id) $('#ar-sup').addEventListener('click', function () {
    var n = (A.commandes || []).concat(A.sorties || []).filter(function (c) {
      return (c.lignes || []).some(function (l) { return l.article === id; });
    }).length;
    if (!confirm(n ? 'Ce produit apparaît dans ' + n + ' mouvement' + (n > 1 ? 's' : '') +
      '. Les lignes correspondantes seront ignorées. Supprimer ?'
      : 'Supprimer « ' + (a.nom || '') + ' » ?')) return;
    A.articles = A.articles.filter(function (x) { return x.id !== id; });
    jeterObjet('produit', a, a.nom || 'Produit', ST.nomTypeArt(a.type))
      .then(sauverArticles).then(function () {
        fermerModale(); majStock(); toast('Produit mis à la corbeille.');
      });
  });
}


