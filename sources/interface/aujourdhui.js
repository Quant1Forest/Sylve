/* ============================================================== L'ACCUEIL
   L'écran d'arrivée. Il s'appelait Aujourd'hui (lots 5b à r1b) et
   répétait Chantiers ; depuis la 4.99.1, c'est « où j'en suis » en ouvrant
   l'application (demande du 10/12) : le chiffre d'affaires de l'année, les
   prélèvements qui arrivent, l'argent qui attend, les chantiers et les
   devis, en chiffres. Le détail reste à sa place : Argent, Chantiers,
   Agenda. Aucun chiffre n'est calculé ici d'une façon neuve : chacun relit
   le calcul de l'écran où il mène, pour que les deux disent la même chose. */
var JOURS_LONGS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
var MOIS_COURTS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août',
  'sept.', 'oct.', 'nov.', 'déc.'];
function majuscule(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
/* « lun. 2 nov. » : assez court pour la colonne de droite d'une ligne. */
function jourCourt(ts, sansMois) {
  var d = new Date(ts);
  return JOURS_COURTS[(d.getDay() + 6) % 7] + '. ' + d.getDate() +
    (sansMois ? '' : ' ' + MOIS_COURTS[d.getMonth()]);
}
function ecartJours(de, a) { return Math.round((C.minuit(a) - C.minuit(de)) / C.JOUR); }
function ilYa(ts) {
  var n = ecartJours(ts, Date.now());
  return n <= 0 ? 'aujourd’hui' : n === 1 ? 'hier' : 'il y a ' + n + ' j';
}

/* ------------------------------------------------------------ masquer */
/* Une ligne chassée d'un doigt revient le lendemain, tant que rien n'est
   réglé. Avant, elle revenait au lancement suivant : un téléphone qu'on ne
   ferme jamais ne la remontrait plus, et un téléphone qu'on rouvre dix fois
   la remontrait dix fois. On ne garde que les masques du jour. */
function masquee(cle) {
  return !!(A.masques && A.masques[cle] === C.jourCle(Date.now()));
}
function noterMasque(cle) {
  var auj = C.jourCle(Date.now()), garde = {};
  Object.keys(A.masques || {}).forEach(function (k) { if (A.masques[k] === auj) garde[k] = auj; });
  garde[cle] = auj;
  A.masques = garde;
  ecrire('bordcub.masques', A.masques);
}

/* ------------------------------------------------------------ l'accueil */
/* Le facturé HT de l'année, celui d'Argent ; et celui de l'an dernier
   arrêté au même jour, pour savoir si l'on est en avance. */
function caAccueil(now) {
  var d = new Date(now), an = d.getFullYear();
  var ca = FIN.chiffreAffaires(A.chantiers, FIN.bornes('annee', an));
  var avant = FIN.chiffreAffaires(A.chantiers, { debut: new Date(an - 1, 0, 1).getTime(),
    fin: new Date(an - 1, d.getMonth(), d.getDate(), 23, 59, 59).getTime() }).total;
  return { an: an, total: ca.total, prestation: ca.prestation, vente: ca.vente, avant: avant,
    mois: FIN.chiffreAffaires(A.chantiers, FIN.bornes('mois', an, d.getMonth())).total,
    evolution: avant > 0 ? Math.round((ca.total - avant) / avant * 100) : null };
}
function htmlCaAccueil(x) {
  var pc = function (v) { return x.total > 0 ? C.arr(v / x.total * 100, 2) : 0; };
  var ev = x.evolution == null ? '' : ' <b class="acc-evol' + (x.evolution < 0 ? ' bas' : '') + '" data-acc-n="evolution">' +
    (x.evolution > 0 ? '+' : x.evolution < 0 ? '−' : '') + Math.abs(x.evolution) + '\u00a0%</b>';
  return '<section class="carte acc-carte" id="acc-ca"><h2 class="acc-titre">Chiffre d’affaires ' + x.an + '</h2>' +
    '<b class="num acc-big" data-acc-n="total">' + eur(x.total) + '</b>' +
    '<p class="acc-petit">facturé HT' + (x.avant > 0 ? ' · à la même date en ' + (x.an - 1) + ' : <span class="num" data-acc-n="avant">' +
      eur(x.avant) + '</span>' + ev : '') + '</p>' +
    (x.total ? '<div class="ag-empile"><i class="ag-presta" style="width:' + pc(x.prestation) + '%"></i>' +
      '<i class="ag-vente" style="width:' + pc(x.vente) + '%"></i></div>' +
      '<div class="ag-leg"><span><i class="ag-presta"></i>Prestation <b class="num" data-acc-n="prestation">' + eur(x.prestation) +
      '</b></span><span><i class="ag-vente"></i>Vente <b class="num" data-acc-n="vente">' + eur(x.vente) + '</b></span></div>' : '') +
    '<button type="button" class="acc-l" data-acc="mois"><span>Ce mois-ci</span><b class="num" data-acc-n="mois">' +
    eur(x.mois) + '</b></button></section>';
}
/* Les prélèvements des charges fixes, du jour et des jours qui viennent :
   ceux qu'Aujourd'hui montrait, avec le même préavis (sept jours, plus pour
   une échéance annuelle). Ils mènent aux charges fixes d'Argent ▸ Dépenses. */
function htmlPrelevementsAccueil(now) {
  var l = FIN.alertesCharges(A.charges, A.depenses, now, 7), tot = 0;
  var quand = function (a) { return a.jours === 0 ? 'Aujourd’hui' : a.jours === 1 ? 'Demain' : majuscule(jourCourt(a.date)); };
  return '<section class="carte acc-carte" id="acc-prel"><h2 class="acc-titre">Prélèvements à venir</h2>' +
    (l.length ? l.map(function (a) {
      tot += C.nb(a.ttc);
      return '<button type="button" class="acc-l" data-acc="charges" data-accp="' + esc(a.charge.id) + '">' +
        '<span>' + esc(quand(a) + ' · ' + (a.charge.libelle || 'Charge')) + '<small>' +
        esc(FIN.nomPeriodicite(a.charge.periodicite).toLowerCase() + (a.charge.beneficiaire ? ' · ' + a.charge.beneficiaire : '')) +
        '</small></span><b class="num">' + eur(C.nb(a.ttc)) + '</b></button>';
    }).join('') + (l.length > 1 ? '<div class="acc-l acc-tot"><span>À prélever</span><b class="num" data-acc-n="prelevements">' +
      eur(C.arr(tot, 2)) + '</b></div>' : '')
      : '<p class="acc-petit" id="acc-prel-rien">Aucun prélèvement dans les 7 jours.</p>') + '</section>';
}
/* « À ce jour » d'Argent ▸ Mois, mêmes chiffres, mêmes destinations. */
function htmlArgentAccueil() {
  var x = chiffresAJour();
  var pl = function (n, mot) { return n + ' ' + mot + (n > 1 ? 's' : ''); };
  var l = (x.nAFacturer ? '<button type="button" class="acc-l" data-acc="afacturer"><span>À facturer<small>' +
      pl(x.nAFacturer, 'chantier') + ' terminé' + (x.nAFacturer > 1 ? 's' : '') + (x.sans ? ' · dont ' + x.sans + ' sans montant' : '') +
      '</small></span><b class="num" data-acc-n="afacturer">' + eur(x.aFacturer) + '</b></button>' : '') +
    (x.factures ? '<button type="button" class="acc-l" data-acc="attente"><span>Facturé, pas encore payé<small>' +
      pl(x.factures, 'facture') + (x.impayees ? ' · <span class="acc-alerte">dont ' + x.impayees + ' impayée' +
      (x.impayees > 1 ? 's' : '') + '</span>' : '') + '</small></span><b class="num" data-acc-n="attente">' +
      eur(x.attente) + '</b></button>' : '');
  return '<section class="carte acc-carte" id="acc-argent"><h2 class="acc-titre">L’argent qui attend</h2>' +
    (l || '<p class="acc-petit">Rien à facturer, aucune facture qui attende son paiement.</p>') + '</section>';
}
/* Où en sont les chantiers : les signés à programmer, ceux en travaux, les
   devis envoyés sans réponse, et ce qui a été payé dans l'année (à la date
   du paiement, comme les groupes de Chantiers). */
function chantiersAccueil(now) {
  var an = new Date(now).getFullYear(), r = { travaux: 0, programmer: 0, attente: 0, payes: 0 };
  A.chantiers.forEach(function (c) {
    if (c.statut === 'encours') r.travaux++;
    else if (c.statut === 'accepte') r.programmer++;
    else if (c.statut === 'envoye') r.attente++;
    else if (c.statut === 'paye' && new Date(C.nb(c.datePaiement) || C.nb(c.dateFacture) || C.dateEntree(c)).getFullYear() === an) r.payes++;
  });
  return r;
}
var TUILES_ACCUEIL = [
  { cle: 'travaux', mot: 'en travaux', groupes: ['travaux'] },
  { cle: 'programmer', mot: 'à programmer', groupes: ['travaux'] },
  { cle: 'attente', mot: 'devis en attente', groupes: ['devis'] },
  { cle: 'payes', mot: 'payés en ', groupes: ['payes', 'anciens'] }
];
function htmlChantiersAccueil(now) {
  var n = chantiersAccueil(now), an = new Date(now).getFullYear();
  return '<section class="carte acc-carte" id="acc-chantiers"><h2 class="acc-titre">Chantiers</h2><div class="acc-tuiles">' +
    TUILES_ACCUEIL.map(function (t) {
      return '<button type="button" class="acc-tuile" data-acc="g:' + t.groupes.join(',') + '" data-acct="' + t.cle + '">' +
        '<b class="num">' + n[t.cle] + '</b><span>' + t.mot + (t.cle === 'payes' ? an : '') + '</span></button>';
    }).join('') + '</div></section>';
}
/* Les devis envoyés dans l'année (date d'envoi, à défaut date du devis), et
   ce qu'ils sont devenus. Le taux se calcule sur ceux qui ont reçu une
   réponse, comme Année ▸ Devis : un devis qui attend n'est ni gagné ni
   perdu. */
var DEVIS_SIGNES = ['accepte', 'encours', 'termine', 'facture', 'paye'];
function devisAccueil(now) {
  var an = new Date(now).getFullYear(), z = function () { return { n: 0, m: 0 }; };
  var r = { envoyes: z(), signes: z(), sansuite: z(), attente: z() };
  A.chantiers.forEach(function (c) {
    if (!C.aDevis(c) || c.statut === 'devis') return;
    var d = C.nb(c.dateEnvoi) || C.nb(c.dateDevis);
    if (!d || new Date(d).getFullYear() !== an) return;
    var m = C.montant(c);
    var k = DEVIS_SIGNES.indexOf(c.statut) >= 0 ? 'signes' : c.statut === 'sansuite' ? 'sansuite' : 'attente';
    r.envoyes.n++; r.envoyes.m += m; r[k].n++; r[k].m += m;
  });
  var rep = r.signes.n + r.sansuite.n;
  r.taux = rep ? Math.round(r.signes.n / rep * 100) : null;
  r.an = an;
  return r;
}
function htmlDevisAccueil(now) {
  var r = devisAccueil(now);
  var ligne = function (k, nom) {
    return '<span>' + nom + '</span><b class="num" data-accd="' + k + '">' + r[k].n +
      (r[k].m ? ' · ' + eur(C.arr(r[k].m, 2)) : '') + '</b>';
  };
  return '<section class="carte acc-carte" id="acc-devis"><h2 class="acc-titre">Devis ' + r.an + '</h2>' +
    (r.envoyes.n ? '<div class="acc-kv">' + ligne('envoyes', 'Envoyés') + ligne('signes', 'Signés') +
      ligne('sansuite', 'Refusés ou sans suite') + ligne('attente', 'En attente de réponse') + '</div>' +
      (r.taux != null ? '<div class="acc-taux"><span>Signés sur réponses</span><span class="acc-barre"><i style="width:' +
        r.taux + '%"></i></span><b class="num" data-accd="taux">' + r.taux + '\u00a0%</b></div>' : '')
      : '<p class="acc-petit">Aucun devis envoyé en ' + r.an + '.</p>') + '</section>';
}
function renderAujourdhui() {
  var z = $('#aj-haut'); if (!z) return;
  indexAJour();
  var now = Date.now(), d = new Date(now);
  $('#aj-date').textContent = majuscule(JOURS_LONGS[d.getDay()]) + ' ' + d.getDate() + ' ' + MOIS_NOMS[d.getMonth()];
  z.innerHTML = htmlCaAccueil(caAccueil(now)) + htmlPrelevementsAccueil(now) + htmlArgentAccueil() +
    htmlChantiersAccueil(now) + htmlDevisAccueil(now);
  renderNotes();
}

/* Les chantiers en cours (A4) : tous ceux qui ne sont ni payés ni sans
   suite, de l'annonce à la facture. Rangés par étape, du début du cycle à la
   fin, et dans chaque étape le plus ancien en haut — « les plus importants
   arrivent au début ». Une facture envoyée reste là jusqu'au paiement. */
var ETAPE_DE_STATUT = { devis: 0, envoye: 1, accepte: 2, encours: 2, termine: 3, facture: 4, paye: 5 };
function pointsEtape(c) {
  var e = ETAPE_DE_STATUT[c.statut] || 0;
  return '<span class="aj-points" aria-label="Étape ' + (e + 1) + ' sur 5">' +
    [0, 1, 2, 3, 4].map(function (i) {
      return '<i class="' + (i < e ? 'f' : i === e ? 'e' : '') + '"></i>';
    }).join('') + '</span>';
}
/* Le jour où le chantier est entré dans son étape, quand il se lit ; sinon
   celui de l'annonce. */
function entreeEtape(c) {
  var e = C.etapeChantier(c);
  var d = e === 1 ? (C.nb(c.dateEnvoi) || C.nb(c.dateDevis))
    : e === 2 ? C.nb(c.dateSignature)
    : e === 3 ? C.nb(c.dateFin)
    : e === 4 ? C.nb(c.dateFacture) : 0;
  return d || C.dateEntree(c);
}
/* La situation d'un chantier, en une ligne : la même ici et dans la liste
   Chantiers (lot b2). Le n° de facture y reste : c'est par lui qu'il
   retrouve un chantier réglé. Sur Aujourd'hui (lot r1), plus de « N jours à
   placer » — l'estimation s'affine en route, elle reste dans la fiche — et
   le chantier à l'étape Infos dit s'il a été repéré (C1, venu de Bientôt). */
function situationChantier(c, now, surAujourdhui) {
  var base = C.nomStatut(c.statut, c);
  var noF = c.numeroFacture ? ' · n° ' + c.numeroFacture : '';
  if (c.statut === 'devis') {
    var q = C.dateEntree(c);
    if (surAujourdhui) {
      /* « Pas de repérage » choisi (lot r2) : plus rien ne le réclame. */
      return { t: 'Devis à faire · ' + (c.dateReperage ? 'repéré ' + ilYa(c.dateReperage)
        : c.sansReperage ? (q ? 'annoncé ' + ilYa(q) : 'pas de repérage')
        : (q ? 'annoncé ' + ilYa(q) + ' · ' : '') + 'pas encore repéré'), ton: '' };
    }
    if (c.dateReperage) return { t: 'Repéré le ' + dateCourte(c.dateReperage) + ' · devis à faire', ton: '' };
    return { t: 'Annoncé ' + (q ? ilYa(q) : '') + ' · devis à faire', ton: '' };
  }
  if (c.statut === 'envoye') {
    return { t: base + (c.dateEnvoi ? ' ' + ilYa(c.dateEnvoi) + ', sans réponse' : ''), ton: '' };
  }
  if (c.statut === 'accepte' || c.statut === 'encours') {
    var reste = surAujourdhui ? null : C.resteAPlacer(c);
    var mot = c.statut === 'encours' ? base : (C.aDevis(c) ? 'Signé' : 'Sans devis') + ' · à programmer';
    return { t: mot + (reste != null && reste > 0 ? ' · ' + C.fmtJours(reste) + ' à placer' : ''),
      ton: c.statut === 'encours' ? 'vert' : '' };
  }
  /* « Comme ça je peux mettre facturé le, ensuite payé le » : l'écart entre
     les deux est ce qu'il vient lire. */
  var factLe = c.dateFacture ? 'Facturé le ' + dateCourte(c.dateFacture) : '';
  if (c.statut === 'paye') {
    var payeLe = c.datePaiement ? 'payé le ' + dateCourte(c.datePaiement) : '';
    return { t: ([factLe, payeLe].filter(Boolean).join(' · ') || base).replace(/^p/, 'P') + noF, ton: '' };
  }
  if (c.statut === 'sansuite') {
    return { t: base + (c.motifRefus ? ' · ' + C.nomMotifRefus(c.motifRefus).toLowerCase() : ''), ton: '' };
  }
  if (c.statut === 'termine') {
    return { t: c.dateFin ? 'Terminé ' + ilYa(c.dateFin) + ', à facturer' : base, ton: 'tiede' };
  }
  if (c.statut === 'facture') {
    var r = C.retardPaiement(c, now);
    if (r != null) return { t: 'Facture échue depuis ' + r + ' j' + noF, ton: 'alerte' };
    return { t: (factLe || base) + (c.echeancePaiement ? ' · à payer avant le ' + dateCourte(c.echeancePaiement) : '') + noF, ton: '' };
  }
  return { t: base, ton: '' };
}
/* Les intertitres d'étape, ici et dans « Poser un chantier » de l'Agenda. */
var NOMS_ETAPES = ['Infos et repérage', 'Devis', 'Travaux', 'Facture', 'Paiement'];
function chantiersEnCours() {
  return C.filtre(A.chantiers, 'ouverts').slice().sort(function (a, b) {
    return C.etapeChantier(a) - C.etapeChantier(b) || entreeEtape(a) - entreeEtape(b);
  });
}

/* Ce qu'une journée a fait, prestation par prestation : « Plantation 200
   plants ». Partagé avec l'historique de l'Agenda. */
function faitsDeJournee(j) {
  return (j.postes || []).map(function (p) {
    return C.nomTravail(p.travaux) + (C.nb(p.quantite)
      ? ' ' + E.fmt(C.nb(p.quantite), C.nb(p.quantite) % 1 ? 2 : 0) + ' ' + C.courtUnite(C.uniteDe(p.travaux))
      : '');
  });
}

/* ------------------------------------------------- la bulle d'information
   Lot r1b. « Pas de bouton à presser chaque soir », mais savoir quand Sylve
   a compté une journée pour lui, avec de quoi la corriger d'un geste. Elle
   s'ouvre quand Aujourd'hui s'affiche et qu'il y a du neuf : une journée
   d'office pas encore vue, ou un jour en pointillés passé pas encore réglé
   (celui-là revient le lendemain s'il le laisse, pas avant — même masque
   que le × des lignes). Rien de neuf, pas de bulle. */
var BULLE_AUJ_MAX = 6;
var CLE_BULLE_POINTILLES = 'bulle:pointilles';
function contenuBulleAuj() {
  var office = journeesDOffice().filter(function (o) { return !o.vu; });
  var pointilles = masquee(CLE_BULLE_POINTILLES) ? [] : journeesEnPointilles();
  return { office: office, pointilles: pointilles };
}
function montrerBulleAuj() {
  if ($('#aj-bulle') || !$('#modale').hidden) return;
  var x = contenuBulleAuj();
  if (!x.office.length && !x.pointilles.length) return;
  var fond = document.createElement('div');
  fond.id = 'aj-bulle-fond'; fond.className = 'aj-bulle-fond';
  var b = document.createElement('div');
  b.id = 'aj-bulle'; b.className = 'aj-bulle';
  b.setAttribute('role', 'dialog'); b.setAttribute('aria-modal', 'true'); b.setAttribute('aria-labelledby', 'ajb-titre');
  document.body.appendChild(fond);
  document.body.appendChild(b);
  /* Sur Aujourd'hui, le retour du téléphone sortirait de Sylve : un cran
     de plus, que la bulle consomme en se fermant. */
  empilerCran(); A.crans = (A.crans || 0) + 1; A.cranBulleAuj = true;
  A.bulleAuj = { office: [], pointilles: false };
  dessinerBulleAuj(x);
  b.addEventListener('click', function (e) {
    if (e.target.closest('#ajb-ok')) { fermerBulleAuj(); return; }
    var v = e.target.closest('[data-ajbvoir]');
    if (v) { var ts = Number(v.dataset.ajbvoir); fermerBulleAuj(); ouvrirFicheJour(ts); return; }
    if (e.target.closest('#ajb-agenda')) { fermerBulleAuj(); allerModule('calendrier', 'calendrier'); return; }
    var y = e.target.closest('[data-ajbytrav]'), n = e.target.closest('[data-ajbpasla]');
    if (!y && !n) return;
    var p = (y || n).dataset[y ? 'ajbytrav' : 'ajbpasla'].split('|');
    var c = chantier(p[0]), ts2 = Number(p[1]); if (!c) return;
    (y ? reconnaitreJour(c, ts2) : retirerJoursOffice(ts2, [{ chantier: c }])).then(function () {
      renderCalendrier(); renderAujourdhui(); renderCarnet(); renderFiche();
      toast(y ? 'Compté : ' + C.nomChantier(c) + ', ' + jourCourt(ts2) + '.'
        : 'Jour retiré — il est dans la Corbeille.');
      if (!$('#aj-bulle') || !A.bulleAuj) return;
      var reste = contenuBulleAuj();
      /* Ce qui a déjà été montré d'office reste dans la bulle tant qu'elle
         est ouverte : il n'est vu qu'au OK. */
      reste.office = journeesDOffice().filter(function (o) {
        return !o.vu || A.bulleAuj.office.some(function (r) { return r.chantier.id === o.chantier.id && r.d === o.d; });
      });
      if (!reste.office.length && !reste.pointilles.length) fermerBulleAuj();
      else dessinerBulleAuj(reste);
    });
  });
}
function dessinerBulleAuj(x) {
  var b = $('#aj-bulle'); if (!b) return;
  var h1 = C.ditHeures;
  var place = BULLE_AUJ_MAX;
  var office = x.office.slice(0, place); place -= office.length;
  var pointilles = x.pointilles.slice(0, Math.max(0, place));
  var autres = x.office.length + x.pointilles.length - office.length - pointilles.length;
  A.bulleAuj.office = office;
  if (pointilles.length) A.bulleAuj.pointilles = true;
  var h = '<h2 id="ajb-titre">Sylve a compté pour vous</h2><div class="ajb-corps">';
  if (office.length) {
    h += '<p class="ajb-sous">Comptées d’office</p>' +
      '<p class="ajb-aide">Le jour était posé, rien n’a été saisi : Sylve l’a compté.</p>' +
      office.map(function (o) {
        return '<div class="ajb-l" data-ajboffice="' + esc(o.chantier.id + '|' + o.d) + '">' +
          '<span>' + esc(jourCourt(o.d) + ' · ' + C.nomChantier(o.chantier) + ' · ' + h1(o.heures)) + '</span>' +
          '<button type="button" class="btn btn-min" data-ajbvoir="' + o.d + '">Voir</button></div>';
      }).join('');
  }
  if (pointilles.length) {
    h += '<p class="ajb-sous">Posés, devis pas signé</p>' +
      '<p class="ajb-aide">Le devis n’était pas signé : ces jours ne comptent pas tant que vous ne le dites pas.</p>' +
      pointilles.map(function (p) {
        var cle = esc(p.chantier.id + '|' + p.d);
        return '<div class="ajb-l ajb-p" data-ajbpointille="' + cle + '">' +
          '<span>' + esc(jourCourt(p.d) + ' · ' + C.nomChantier(p.chantier) + ' · ' + partEnMots(p.p)) + '</span>' +
          '<span class="ajb-btns"><button type="button" class="btn primaire btn-min" data-ajbytrav="' + cle + '">' +
          'J’y ai travaillé</button><button type="button" class="btn btn-min" data-ajbpasla="' + cle + '">' +
          'Je n’y étais pas</button></span></div>';
      }).join('');
  }
  if (autres > 0) {
    h += '<button type="button" class="aj-lien" id="ajb-agenda">et ' + autres + ' autre' + (autres > 1 ? 's' : '') +
      ' · Voir l’Agenda' + picto('chevron') + '</button>';
  }
  h += '</div><div class="btn-rang"><button type="button" class="btn primaire plein" id="ajb-ok">OK</button></div>';
  b.innerHTML = h;
}
/* OK, le retour du téléphone, « Voir » : les journées d'office montrées
   passent vues (leur ○ s'en va), et les jours en pointillés laissés tels
   quels ne reviennent que demain. */
function fermerBulleAuj() {
  if (!$('#aj-bulle')) return;
  var vus = (A.bulleAuj && A.bulleAuj.office) || [];
  if (A.bulleAuj && A.bulleAuj.pointilles) noterMasque(CLE_BULLE_POINTILLES);
  oterBulleAuj();
  marquerPosesVues(vus.filter(function (o) { return !o.vu; }));
}
function oterBulleAuj() {
  var ouverte = !!$('#aj-bulle');
  ['#aj-bulle', '#aj-bulle-fond'].forEach(function (s) {
    var e = $(s); if (e && e.parentNode) e.parentNode.removeChild(e);
  });
  A.bulleAuj = null;
  /* Le cran que la bulle avait pris, elle le rend en se fermant autrement
     que par le retour (lot r2) : sinon le premier appui sur retour, après
     OK, ne faisait rien. Le « popstate » qui suit est avalé. */
  if (ouverte && A.cranBulleAuj) {
    A.cranBulleAuj = false;
    A.avalerRetour = (A.avalerRetour || 0) + 1;
    try { history.back(); } catch (e) { A.avalerRetour--; }
  }
}

/* Où mène chaque ligne de l'accueil : l'écran qui porte le détail. */
var OUVRIR_ACCUEIL = {
  mois: function () { A.moisArgent = null; allerModule('finances', 'finances'); },
  charges: function () { allerModule('finances', 'charges'); },
  afacturer: function () { ouvrirGroupeChantiers(['faire']); },
  attente: function () { ouvrirGroupeChantiers(['factures', 'faire']); },
  g: function (cles) { ouvrirGroupeChantiers(cles.split(',')); }
};
function brancherAujourdhui() {
  $('#vue-accueil').addEventListener('click', function (e) {
    var o = e.target.closest('[data-acc]'); if (!o) return;
    var k = o.dataset.acc, i = k.indexOf(':');
    if (i < 0) OUVRIR_ACCUEIL[k](); else OUVRIR_ACCUEIL[k.slice(0, i)](k.slice(i + 1));
  });
  brancherNotes();
}

/* ============================================================ MES NOTES
   Les notes qu'il s'écrit à lui-même. Elles vivaient sous les tuiles de Mon
   entreprise, puis sur Aujourd'hui ; depuis le lot r1 elles ont leur écran,
   ☰ ▸ Mes notes, avec les mêmes gestes. Elles restent tant qu'il ne les
   efface pas. Une nouvelle note naît du + (+ ▸ Note), comme tout ce qui se
   crée. */
var COUL_NOTE = [
  { c: '#B4231F', n: 'rouge' }, { c: '#C4611B', n: 'orange' },
  { c: '#B98A00', n: 'or' }, { c: '#2E7D46', n: 'vert' },
  { c: '#1F5FA9', n: 'bleu' }, { c: '#6F6A5C', n: 'gris' }
];
/* Une note est une liste : des éléments à cocher, comme une liste de courses.
   Avant la 4.85 elle portait un seul texte ; il devient son premier élément,
   non coché, la première fois qu'on la lit. */
function notes() {
  A.cfg = A.cfg || {};
  A.cfg.notes = A.cfg.notes || [];
  A.cfg.notes.forEach(function (n) {
    if (Array.isArray(n.items)) return;
    n.items = n.texte ? [{ id: uid(), texte: n.texte, fait: false }] : [];
    delete n.texte;
  });
  return A.cfg.notes;
}
function noteParId(id) {
  return notes().filter(function (x) { return x.id === id; })[0] || null;
}
/* Les éléments à faire restent dans l'ordre de saisie ; les cochés se
   replient en bas sous « N faits » (N2, lot f). L'ordre est gardé dans la
   base, de sorte qu'en décochant un élément il reprend sa place. */
function itemsAFaire(n) { return (n.items || []).filter(function (x) { return !x.fait; }); }
function itemsFaits(n) { return (n.items || []).filter(function (x) { return x.fait; }); }
/* Les lignes non vides d'un élément : une ancienne note d'avant la 4.85 en
   porte plusieurs dans un seul élément (remontée du lot 1). */
function lignesItem(it) {
  return String(it.texte || '').split('\n').map(function (x) { return x.trim(); })
    .filter(function (x) { return x; });
}
function htmlItemNote(n, it) {
  var ed = A.noteEdit && A.noteEdit.n === n.id && A.noteEdit.i === it.id;
  var lignes = lignesItem(it);
  var texte = !ed
    ? '<button type="button" class="note-texte" data-nt-edit="' + esc(it.id) + '" title="Corriger">' +
      esc(it.texte) + '</button>'
    : String(it.texte || '').indexOf('\n') >= 0
      ? '<textarea class="note-edit" id="nt-edit" rows="' + Math.max(2, String(it.texte).split('\n').length) +
        '" aria-label="Corriger l’élément">' + esc(it.texte) + '</textarea>'
      : '<input type="text" class="note-edit" id="nt-edit" autocomplete="off" enterkeyhint="done" ' +
        'aria-label="Corriger l’élément" value="' + esc(it.texte) + '">';
  return '<div class="note-i' + (it.fait ? ' fait' : '') + '" data-item-id="' + esc(it.id) + '">' +
    '<input type="checkbox" data-nt-coche="' + esc(it.id) + '"' + (it.fait ? ' checked' : '') +
    ' aria-label="Fait">' + texte +
    '<button class="fermer" data-nt-supitem="' + esc(it.id) + '" title="Supprimer cet élément" ' +
    'aria-label="Supprimer l’élément">×</button>' +
    (lignes.length > 1 && !it.fait && !ed
      ? '<span class="note-br"></span><button type="button" class="note-decoupe" data-nt-decoupe="' + esc(it.id) + '">' +
        lignes.length + ' lignes : en faire ' + lignes.length + ' éléments</button>' : '') +
    '</div>';
}
function renderNotes() {
  var z = $('#aj-notes'); if (!z) return;
  /* Une correction en cours survit à un rendu venu d'ailleurs : ce qui est
     tapé reste tapé. */
  var tape = A.noteEdit && $('#nt-edit') ? $('#nt-edit').value : null;
  var mes = notes();
  A.notesFaits = A.notesFaits || {};
  var af = mes.reduce(function (s, n) { return s + itemsAFaire(n).length; }, 0);
  z.innerHTML = '<h2 class="aj-sous">Mes notes' +
    (af ? ' <span class="aj-compte">' + af + ' à faire</span>' : '') + '</h2>' +
    mes.map(function (n) {
      var r = itemsAFaire(n).length, faits = itemsFaits(n);
      return '<div class="note-c" data-note-id="' + esc(n.id) + '" style="--c:' + esc(n.couleur || '#6F6A5C') + '">' +
        '<div class="note-t">' +
        '<button class="note-titre" data-note="' + esc(n.id) + '" title="Modifier la note">' +
        esc(n.titre || 'Note') + '</button>' +
        '<small class="note-reste">' + ((n.items || []).length ? (r ? r + ' à faire' : 'tout est fait') : '') + '</small>' +
        '<button class="fermer" data-notesup="' + esc(n.id) + '" title="Supprimer cette note" ' +
        'aria-label="Supprimer la note">×</button></div>' +
        itemsAFaire(n).map(function (it) { return htmlItemNote(n, it); }).join('') +
        (faits.length
          ? '<details class="note-faits" data-faits="' + esc(n.id) + '"' + (A.notesFaits[n.id] ? ' open' : '') + '>' +
            '<summary>' + picto('chevron') + faits.length + ' fait' + (faits.length > 1 ? 's' : '') + '</summary>' +
            faits.map(function (it) { return htmlItemNote(n, it); }).join('') + '</details>'
          : '') +
        '<input type="text" class="note-ajout" data-nt-ajout="' + esc(n.id) + '" autocomplete="off" ' +
        'enterkeyhint="next" placeholder="ajouter…" aria-label="Ajouter à ' + esc(n.titre || 'la note') + '"></div>';
    }).join('') +
    (mes.length
      ? '<p class="aj-aide">Un appui sur un élément le corrige ; Entrée ajoute et garde le clavier. ' +
        'Nouvelle note : + ▸ Note.</p>'
      : '<div class="aj-zone aj-discrete"><p class="aj-vide">Le + en bas ▸ Note : pour vous écrire ce ' +
        'qu’il ne faut pas oublier — un chantier qui se prépare, un appel à passer.</p></div>');
  var f = $('#nt-edit');
  if (f) {
    if (tape != null) f.value = tape;
    f.focus();
    try { f.selectionStart = f.selectionEnd = f.value.length; } catch (e) { }
  } else A.noteEdit = null;
}
function ouvrirNote(id) {
  var l = notes();
  var n = id ? noteParId(id) : null;
  var coul = (n && n.couleur) || COUL_NOTE[4].c;
  modale(id ? 'Modifier la note' : 'Une note à moi-même',
    '<div class="champ"><label class="eyebrow" for="nt-titre">Quoi ?</label>' +
    '<input type="text" id="nt-titre" class="gros" autocomplete="off" ' +
    'placeholder="rappeler le gestionnaire" value="' + esc(n ? n.titre || '' : '') + '"></div>' +
    '<p class="eyebrow" style="margin:12px 0 6px">Couleur</p>' +
    '<div class="chips" id="nt-couls">' + COUL_NOTE.map(function (x) {
      return '<button type="button" class="chip" data-ntcoul="' + x.c + '" title="' + x.n +
        '" aria-pressed="' + (coul === x.c ? 'true' : 'false') + '">' +
        '<span class="pastille" style="width:12px;height:12px;background:' + x.c +
        ';display:inline-block;vertical-align:-1px"></span></button>';
    }).join('') + '</div>' +
    (id ? '' : '<p class="muted" style="font-size:12px;margin:10px 0 0">Les éléments à cocher ' +
      's’ajoutent ensuite, dans la note.</p>') +
    '<div class="btn-rang" style="margin-top:12px">' +
    (id ? '<button class="btn danger btn-min" id="nt-sup">Supprimer</button>' : '') +
    '<button class="btn primaire" id="nt-ok">Enregistrer</button></div>');
  $('#nt-couls').addEventListener('click', function (e) {
    var b = e.target.closest('[data-ntcoul]'); if (!b) return;
    coul = b.dataset.ntcoul;
    $$('#nt-couls [data-ntcoul]').forEach(function (x) {
      x.setAttribute('aria-pressed', String(x.dataset.ntcoul === coul));
    });
  });
  if ($('#nt-sup')) $('#nt-sup').addEventListener('click', function () { effacerNote(id); });
  $('#nt-ok').addEventListener('click', function () {
    var titre = $('#nt-titre').value.trim();
    if (!titre) { toast('Écrivez au moins de quoi il s’agit.'); return; }
    if (!n) { n = { id: uid(), cree: Date.now(), items: [] }; l.push(n); }
    n.titre = titre;
    n.couleur = coul;
    Promise.resolve(sauverCfg()).then(function () {
      fermerModale(); renderNotes();
      /* Créée par le + depuis un autre écran, elle n'est pas sous les yeux :
         on dit où elle est. */
      toast(id ? 'Note modifiée.' : A.vue === 'notes' ? 'Note ajoutée.' : 'Note ajoutée dans ☰ ▸ Mes notes.');
    });
  });
}
/* Par la corbeille, comme le reste : une liste de courses perdue d'un doigt
   maladroit se récupère. */
function effacerNote(id) {
  var n = noteParId(id); if (!n) return Promise.resolve();
  var faits = (n.items || []).filter(function (x) { return x.fait; }).length;
  var detail = (n.items || []).length
    ? faits + '/' + n.items.length + ' fait' + (faits > 1 ? 's' : '') : '';
  return jeterObjet('note', n, n.titre || 'Note', detail).then(function () {
    A.cfg.notes = notes().filter(function (x) { return x.id !== id; });
    return sauverCfg();
  }).then(function () {
    fermerModale(); renderNotes(); toast('Note mise à la corbeille.');
  });
}
function majNote(id, f, refocus) {
  var n = noteParId(id); if (!n) return;
  f(n);
  Promise.resolve(sauverCfg()).then(function () {
    renderNotes();
    if (refocus) {
      var c = $('#aj-notes [data-nt-ajout="' + id + '"]');
      if (c) c.focus();
    }
  });
}
function ajouterItemNote(champ) {
  var t = champ.value.trim(); if (!t) return;
  champ.value = '';
  majNote(champ.dataset.ntAjout, function (n) {
    n.items.push({ id: uid(), texte: t, fait: false });
  }, true);
}
/* Corriger un élément sur place (lot f) : un appui sur son texte. Entrée ou
   la sortie du champ enregistre, Échap annule, un champ vidé garde l'ancien
   texte. Rien ne se refait pendant la frappe : seul l'appui et la fin
   redessinent. */
function corrigerItemNote(nid, iid) {
  finirCorrectionNote(true);
  A.noteEdit = { n: nid, i: iid };
  renderNotes();
}
/* À la sortie du champ, seule la ligne corrigée se redessine : l'appui en
   cours ailleurs (une case, un ×) trouve encore son bouton. */
function finirCorrectionNote(enregistrer, seuleLaLigne) {
  var ed = A.noteEdit; if (!ed) return;
  A.noteEdit = null;
  var f = $('#nt-edit');
  var n = noteParId(ed.n);
  var it = n && (n.items || []).filter(function (x) { return x.id === ed.i; })[0];
  var t = f ? f.value.replace(/^\s+|\s+$/g, '') : '';
  var change = enregistrer && it && t && t !== it.texte;
  if (change) it.texte = t;
  var ligne = f && f.closest ? f.closest('.note-i') : null;
  if (seuleLaLigne && ligne && n && it) {
    ligne.outerHTML = htmlItemNote(n, it);
  } else renderNotes();
  if (change) sauverCfg();
}
/* « N lignes : en faire N éléments » : l'élément devient N éléments, à sa
   place, dans l'ordre, lignes vides écartées. */
function decouperItemNote(nid, iid) {
  majNote(nid, function (n) {
    var k = -1;
    n.items.forEach(function (x, j) { if (x.id === iid) k = j; });
    if (k < 0) return;
    var l = lignesItem(n.items[k]);
    if (l.length < 2) return;
    n.items.splice.apply(n.items, [k, 1].concat(l.map(function (t) {
      return { id: uid(), texte: t, fait: false };
    })));
  });
}
function brancherNotes() {
  $('#aj-notes').addEventListener('click', function (e) {
    var ed = e.target.closest('[data-nt-edit]');
    if (ed) { corrigerItemNote(ed.closest('[data-note-id]').dataset.noteId, ed.dataset.ntEdit); return; }
    if (e.target.closest('#nt-edit') || e.target.closest('summary')) return;
    /* Tout autre geste enregistre d'abord la correction en cours. */
    finirCorrectionNote(true);
    var dc = e.target.closest('[data-nt-decoupe]');
    if (dc) { decouperItemNote(dc.closest('[data-note-id]').dataset.noteId, dc.dataset.ntDecoupe); return; }
    var sup = e.target.closest('[data-notesup]');
    if (sup) {
      var n = noteParId(sup.dataset.notesup);
      if (n && !confirm('Supprimer « ' + (n.titre || 'cette note') + ' » ?\n\nElle restera récupérable ' +
        B.JOURS_POUBELLE + ' jours dans ' + B.CHEMIN_CORBEILLE + '.')) return;
      effacerNote(sup.dataset.notesup);
      return;
    }
    var si = e.target.closest('[data-nt-supitem]');
    if (si) {
      var carte = si.closest('[data-note-id]');
      majNote(carte.dataset.noteId, function (nn) {
        nn.items = nn.items.filter(function (x) { return x.id !== si.dataset.ntSupitem; });
      });
      return;
    }
    var note = e.target.closest('[data-note]');
    if (note) ouvrirNote(note.dataset.note);
  });
  $('#aj-notes').addEventListener('change', function (e) {
    var c = e.target.closest('[data-nt-coche]'); if (!c) return;
    var carte = c.closest('[data-note-id]');
    finirCorrectionNote(true);
    majNote(carte.dataset.noteId, function (nn) {
      nn.items.forEach(function (x) { if (x.id === c.dataset.ntCoche) x.fait = c.checked; });
    });
  });
  $('#aj-notes').addEventListener('keydown', function (e) {
    var ed = e.target.id === 'nt-edit' ? e.target : null;
    if (ed) {
      if (e.key === 'Escape' || e.key === 'Esc') { e.preventDefault(); finirCorrectionNote(false); return; }
      /* Dans une zone de plusieurs lignes, Entrée va à la ligne. */
      if (e.key === 'Enter' && ed.tagName !== 'TEXTAREA') { e.preventDefault(); finirCorrectionNote(true); }
      return;
    }
    /* Entrée crée l'élément et garde le champ ouvert pour le suivant. */
    var c = e.target.closest ? e.target.closest('[data-nt-ajout]') : null;
    if (!c || e.key !== 'Enter') return;
    e.preventDefault();
    ajouterItemNote(c);
  });
  $('#aj-notes').addEventListener('focusout', function (e) {
    if (e.target.id === 'nt-edit' && A.noteEdit) finirCorrectionNote(true, true);
  });
  /* « toggle » ne remonte pas : on l'écoute à la descente. Déplié, le pli des
     faits le reste tant que l'application est ouverte. */
  $('#aj-notes').addEventListener('toggle', function (e) {
    var d = e.target.closest ? e.target.closest('[data-faits]') : null;
    if (d) { A.notesFaits = A.notesFaits || {}; A.notesFaits[d.dataset.faits] = d.open; }
  }, true);
}
