/* ========================================================== AUJOURD'HUI
   L'écran d'arrivée (lot 5b), allégé au lot r1 (A1 à A4) : la journée ·
   En retard · Chantiers en cours · Prélèvements à venir · Derniers jours ·
   Autres rappels, repliés en bas. « Aujourd'hui me servait peu » : il garde
   ce qui sert — sa journée, ce qui presse vraiment, ses chantiers en cours.
   Chaque ligne dit une chose et mène là où elle se fait ; aucune ne calcule
   rien de neuf, toutes relisent les alertes qui existaient déjà. */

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
function masquer(cle) {
  noterMasque(cle);
  renderAujourdhui();
}

/* -------------------------------------------------------------- lignes */
/* Une ligne : de quoi l'écrire et où elle mène (« ouvre » = « quoi:qui »,
   lu par OUVRIR_AUJ). */
function ligneAuj(l) {
  return '<div class="aj-l' + (l.ton ? ' aj-' + l.ton : '') + '" data-ajcle="' + esc(l.cle) + '">' +
    '<button type="button" class="aj-ouvre" data-ajouvre="' + esc(l.ouvre) + '">' +
    '<span class="aj-pic">' + picto(l.picto) + '</span>' +
    '<span class="aj-txt"><b>' + esc(l.titre) + '</b>' +
    (l.sous ? '<small>' + esc(l.sous) + '</small>' : '') + '</span>' +
    (l.montant || l.petit || l.etiq ? '<span class="aj-droite">' +
      (l.montant ? '<b class="num">' + eur(l.montant) + '</b>' : '') +
      (l.petit ? '<small>' + esc(l.petit) + '</small>' : '') +
      (l.etiq ? '<span class="aj-etiq">' + esc(l.etiq) + '</span>' : '') + '</span>' : '') +
    '</button>' +
    '<button type="button" class="aj-x" data-ajmasque="' + esc(l.cle) + '" ' +
    'title="Masquer jusqu’à demain" aria-label="Masquer jusqu’à demain">×</button></div>';
}
function lignesVisibles(l) { return l.filter(function (x) { return !masquee(x.cle); }); }
function blocAuj(id, titre, ton, corps, compte) {
  return '<section class="aj-bloc" id="aj-' + id + '">' +
    '<h2 class="aj-sous' + (ton ? ' aj-' + ton : '') + '">' + titre +
    (compte != null ? ' <span class="aj-compte">' + compte + '</span>' : '') + '</h2>' +
    corps + '</section>';
}

/* La ligne du haut : l'ancienne ligne sous « Enregistrer ma journée ». La
   semaine part du lundi : « cette semaine » ne veut pas dire « ces sept
   derniers jours ». */
function ligneSaisie() {
  var now = Date.now(), auj = C.jourCle(now);
  var lundi = C.minuit(now) - ((new Date(now).getDay() + 6) % 7) * C.JOUR;
  var faite = (A.journees || []).some(function (j) { return C.jourCle(j.date) === auj; });
  var jours = {}, h = 0;
  /* Au jour, pas à l'heure : une journée se date à midi, et ne doit pas
     manquer au compte quand on regarde à neuf heures. */
  (A.journees || []).forEach(function (j) {
    if (C.minuit(C.nb(j.date)) < lundi || C.minuit(C.nb(j.date)) > C.minuit(now)) return;
    jours[C.jourCle(j.date)] = 1;
    h += C.heuresJournee(j);
  });
  var n = Object.keys(jours).length;
  return '<button type="button" class="aj-saisie" id="aj-jour">' +
    '<span class="aj-pic">' + picto('horloge') + '</span>' +
    '<span class="aj-txt"><b>' + (faite ? 'Déjà saisi aujourd’hui' : 'Rien de saisi aujourd’hui') + '</b>' +
    '<small>Cette semaine : ' + (n ? C.ditHeures(h) + ' sur ' + n + ' jour' + (n > 1 ? 's' : '')
      : 'rien de saisi') + '</small></span>' +
    '<span class="aj-etiq vert">Ma journée</span></button>';
}

/* En retard (A3) : trois choses, dans cet ordre. Les factures échues d'abord
   (« le plus important »), puis les chantiers terminés pas facturés, puis
   les devis sans réponse arrivés à la fin de leur validité, le jour même et
   après (lot r1b ; sans validité saisie, celle des réglages). La liste des
   types est partagée avec « À faire maintenant » de la liste Chantiers
   (C.TYPES_EN_RETARD). Le reste est parti : les jours à trancher n'existent
   plus (la journée d'office les remplace), le chantier aux jours passés se
   dit sur sa ligne, et la sauvegarde, le stock et le véhicule sont dans
   « Autres rappels ». */
function lignesRetard() {
  var now = Date.now(), l = [];
  var al = C.alertes(A.chantiers, A.cfg, now);
  var donneur = function (c) { return C.nomChantier(c) + (c.donneur ? ' · ' + c.donneur : ''); };
  al.filter(function (a) { return a.type === 'impaye'; }).forEach(function (a) {
    l.push({ cle: 'impaye:' + a.chantier.id, ton: 'alerte', picto: 'finances',
      titre: 'Facture impayée', sous: donneur(a.chantier),
      montant: C.montant(a.chantier),
      petit: a.chantier.echeancePaiement ? 'échue depuis ' + a.jours + ' j' : 'facturée il y a ' + a.jours + ' j',
      ouvre: 'fiche:' + a.chantier.id });
  });
  al.filter(function (a) { return a.type === 'afacturer'; }).forEach(function (a) {
    l.push({ cle: 'afacturer:' + a.chantier.id, ton: 'tiede', picto: 'chantier',
      titre: 'Facture à faire', sous: donneur(a.chantier),
      montant: C.montant(a.chantier), petit: 'terminé ' + ilYa(a.chantier.dateFin),
      ouvre: 'fiche:' + a.chantier.id });
  });
  al.filter(function (a) { return a.type === 'devis'; }).forEach(function (a) {
    l.push({ cle: 'relancer:' + a.chantier.id, ton: a.gravite > 1 ? 'alerte' : 'tiede', picto: 'note',
      titre: 'Relancer le devis ?', sous: donneur(a.chantier),
      montant: C.montant(a.chantier), petit: a.texte, ouvre: 'fiche:' + a.chantier.id });
  });
  return l;
}
function ligneVehicule(x, ton, quoi) {
  return { cle: 'vehicule:' + x.p.id, ton: ton, picto: 'carnetv', titre: x.p.nom || 'Entretien',
    sous: 'Véhicule · ' + quoi,
    petit: x.aDate != null ? jourCourt(x.aDate) : (x.aKm != null ? E.fmt(x.aKm, 0) + ' km' : ''),
    ouvre: 'vehicule:' };
}
/* Autres rappels (A1) : ce qui ne porte sur aucun chantier — la sauvegarde
   du mois, le stock à recommander, l'entretien du véhicule. Repliés tout en
   bas : ils restent là, sans repousser ce qui presse. Même lien qu'avant. */
function lignesAutres() {
  var now = Date.now(), l = [];
  var c = contenuSauvegarde();
  if (c.length && B.sauvegardeAncienne(A.export, now)) {
    var q = B.depuisQuand(A.export, now);
    l.push({ cle: 'sauvegarde', ton: 'alerte', picto: 'sauvegarde', titre: 'Sauvegarde à faire',
      sous: (q ? 'Dernière copie ' + q : 'Aucune copie n’est sortie de ce téléphone') +
        ' · ' + listerContenu(c),
      etiq: 'Sauvegarder', ouvre: 'sauvegarde:' });
  }
  var ar = ST.aRecommander(A.articles);
  if (ar.length) {
    l.push({ cle: 'stock', picto: 'stock2',
      titre: 'À recommander : ' + ar.length + ' fourniture' + (ar.length > 1 ? 's' : ''),
      sous: ar.map(function (x) {
        return (x.article.nom || 'Produit') + (x.raison === 'manque'
          ? ' (il en manque ' + E.fmt(x.manque, x.manque % 1 ? 2 : 0) + ' ' + ST.courtUniteArt(x.article.unite) + ')'
          : x.raison === 'rupture' ? ' (rupture)' : ' (sous le seuil)');
      }).join(' · '),
      ouvre: 'stock:' });
  }
  echeancesVehicule().forEach(function (x) {
    if (x.etat === 'retard') l.push(ligneVehicule(x, 'alerte', 'échéance dépassée'));
    else if (x.etat === 'bientot') l.push(ligneVehicule(x, '', 'échéance proche'));
  });
  return l;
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
/* Le mot du calendrier, sur la ligne du chantier (A2) : un jour posé dans les
   trois jours — ce que disait Bientôt —, ou plus aucun jour posé devant alors
   que le chantier n'est pas terminé — ce que disait « jours passés ». */
function motCalendrier(c, now) {
  var m = C.minuit(now);
  var prochain = C.journeesPlacees(c).filter(function (x) { return x.d >= m; })[0];
  if (prochain) {
    var d = ecartJours(now, prochain.d);
    if (d > 3) return '';
    return d === 0 ? 'posé aujourd’hui' : d === 1 ? 'posé demain' : 'posé dans ' + d + ' j';
  }
  return C.enRetard(c, now) ? 'plus de jour posé' : '';
}
/* Les intertitres d'étape, ici et dans « Poser un chantier » de l'Agenda. */
var NOMS_ETAPES = ['Infos et repérage', 'Devis', 'Travaux', 'Facture', 'Paiement'];
function chantiersEnCours() {
  return C.filtre(A.chantiers, 'ouverts').slice().sort(function (a, b) {
    return C.etapeChantier(a) - C.etapeChantier(b) || entreeEtape(a) - entreeEtape(b);
  });
}
function lignesEnCours() {
  var now = Date.now(), et = -1;
  /* Ce qui est en retard se dit en rouge sur sa ligne aussi. */
  var enRetard = {};
  C.alertes(A.chantiers, A.cfg, now).forEach(function (a) {
    if (C.TYPES_EN_RETARD.indexOf(a.type) >= 0) enRetard[a.chantier.id] = 1;
  });
  var h = '';
  chantiersEnCours().forEach(function (c) {
    var e = C.etapeChantier(c);
    if (e !== et) { et = e; h += '<p class="aj-etape" data-etape="' + e + '">' + esc(NOMS_ETAPES[e] || '') + '</p>'; }
    var s = situationChantier(c, now, true), m = C.montant(c), mot = motCalendrier(c, now);
    var ton = enRetard[c.id] ? 'alerte' : s.ton;
    h += '<button type="button" class="aj-ch" data-ajouvre="fiche:' + esc(c.id) + '" data-ajch="' + esc(c.id) + '">' +
      '<span class="aj-txt"><b>' + esc(C.nomChantier(c)) + '</b>' +
      (c.donneur || c.commune ? '<small>' + esc([c.donneur, c.commune].filter(Boolean).join(' · ')) + '</small>' : '') +
      '<span class="aj-situ' + (ton ? ' aj-' + ton : '') + '">' + esc(s.t) +
      (mot ? ' <span class="aj-mot">· ' + esc(mot) + '</span>' : '') + '</span></span>' +
      '<span class="aj-droite">' + (m ? '<b class="num">' + eur(m) + '</b>' : '') + pointsEtape(c) + '</span>' +
      '</button>';
  });
  return h;
}

/* Les prélèvements des charges fixes, séparés des tâches : on ne les fait
   pas, on les voit venir. */
function lignesPrelevements() {
  return lignesVisibles(FIN.alertesCharges(A.charges, A.depenses, Date.now(), 7).map(function (a) {
    return { cle: 'prelevement:' + a.charge.id + ':' + C.jourCle(a.date), picto: 'charges',
      titre: (a.charge.libelle || 'Charge') + ' · ' + FIN.nomPeriodicite(a.charge.periodicite).toLowerCase(),
      sous: a.texte, montant: C.nb(a.ttc), petit: jourCourt(a.date), ouvre: 'charges:' };
  }));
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
/* Les trois derniers jours : de quoi corriger hier sans ouvrir l'Agenda. Un
   appui rouvre la fenêtre Ma journée sur ce jour-là. Une journée comptée
   d'office y est aussi, avec son ○ tant qu'il n'a pas ouvert sa fiche : un
   appui ouvre la fiche du jour, d'où on la précise. */
function lignesDerniersJours() {
  var now = Date.now(), h1 = C.ditHeures;
  var l = (A.journees || []).filter(function (j) { return C.minuit(C.nb(j.date)) <= C.minuit(now); })
    .map(function (j) { return { ts: C.nb(j.date), j: j }; })
    .concat(journeesDOffice().map(function (o) { return { ts: C.minuit(o.d) + 12 * 3600000, o: o }; }));
  return l.sort(function (a, b) { return b.ts - a.ts; }).slice(0, 3)
    .map(function (x) {
      if (x.o) {
        return '<button type="button" class="aj-jour" data-ajouvre="jour:' + C.minuit(x.ts) + '">' +
          '<span class="aj-txt"><b>' + esc(majuscule(jourCourt(x.ts, true)) + ' · ' +
            C.nomChantier(x.o.chantier) + ' · ' + h1(x.o.heures)) + '</b>' +
          '<small>' + (x.o.vu ? '' : '<span class="aj-o">○</span> ') +
          'comptée d’office · un appui pour préciser</small></span></button>';
      }
      var j = x.j, c = j.chantier ? chantier(j.chantier) : null;
      var faits = faitsDeJournee(j);
      if (C.nb(j.trajet)) faits.push('+ ' + C.ditHeures(j.trajet) + ' de trajet');
      return '<button type="button" class="aj-jour" data-ajouvre="journee:' + esc(j.id) + '">' +
        '<span class="aj-txt"><b>' + esc(majuscule(jourCourt(j.date, true)) + ' · ' +
          (c ? C.nomChantier(c) : (j.lieu || 'sans chantier')) + ' · ' + h1(C.heuresJournee(j))) + '</b>' +
        (faits.length ? '<small>' + esc(faits.join(', ')) + '</small>' : '') + '</span></button>';
    });
}

function renderAujourdhui() {
  var z = $('#aj-haut'); if (!z) return;
  indexAJour();
  var d = new Date();
  $('#aj-date').textContent = majuscule(JOURS_LONGS[d.getDay()]) + ' ' + d.getDate() + ' ' + MOIS_NOMS[d.getMonth()];
  var ret = lignesVisibles(lignesRetard());
  z.innerHTML = '<div id="aj-saisie">' + ligneSaisie() + '</div>' +
    (ret.length ? blocAuj('retard', 'En retard', 'alerte',
      '<div class="aj-zone">' + ret.map(ligneAuj).join('') + '</div>', ret.length)
      : '<p class="aj-calme" id="aj-calme">Rien en retard.</p>');
  var n = chantiersEnCours().length, pr = lignesPrelevements(), dj = lignesDerniersJours();
  var au = lignesVisibles(lignesAutres());
  $('#aj-bas').innerHTML =
    (n ? blocAuj('encours', 'Chantiers en cours', '',
      '<div class="aj-zone">' + lignesEnCours() + '</div>', n) : '') +
    /* Le total, que l'ancien rappel donnait dès deux échéances. */
    (pr.length ? blocAuj('prelevements', 'Prélèvements à venir', '',
      '<div class="aj-zone aj-discrete">' + pr.map(ligneAuj).join('') + '</div>',
      pr.length > 1 ? eur(pr.reduce(function (s, l) { return s + l.montant; }, 0)) : null) : '') +
    blocAuj('jours', 'Derniers jours', '', '<div class="aj-zone aj-discrete">' + dj.join('') +
      '<button type="button" class="aj-lien" data-ajouvre="agenda:">Tout l’historique dans l’Agenda' +
      picto('chevron') + '</button></div>') +
    (au.length ? '<details class="aj-autres" id="aj-autres"' + (A.autresOuverts ? ' open' : '') + '>' +
      '<summary>Autres rappels (' + au.length + ')' + picto('chevron') + '</summary>' +
      '<div class="aj-zone">' + au.map(ligneAuj).join('') + '</div></details>' : '');
  renderNotes();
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

/* Où mène chaque ligne. */
var OUVRIR_AUJ = {
  fiche: function (id) { ouvrirChantier(id); },
  jour: function (ts) { ouvrirFicheJour(Number(ts)); },
  sauvegarde: function () { allerModule('sauvegarde'); },
  stock: function () { allerModule('stock'); },
  vehicule: function () { allerModule('vehicule', 'echeancesv'); },
  charges: function () { allerModule('finances', 'charges'); },
  journee: function (id) { ouvrirJournee(id); },
  agenda: function () { allerModule('calendrier', 'calendrier'); }
};
function brancherAujourdhui() {
  $('#aj-haut').addEventListener('click', function (e) {
    if (e.target.closest('#aj-jour')) ouvrirJournee(null);
  });
  $('#vue-accueil').addEventListener('click', function (e) {
    var x = e.target.closest('[data-ajmasque]');
    if (x) { masquer(x.dataset.ajmasque); return; }
    var o = e.target.closest('[data-ajouvre]'); if (!o) return;
    var k = o.dataset.ajouvre, i = k.indexOf(':');
    OUVRIR_AUJ[k.slice(0, i)](k.slice(i + 1));
  });
  /* « toggle » ne remonte pas : on l'écoute à la descente. Déplié, le bloc
     le reste tant que l'application est ouverte. */
  $('#vue-accueil').addEventListener('toggle', function (e) {
    if (e.target.id === 'aj-autres') A.autresOuverts = e.target.open;
  }, true);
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
