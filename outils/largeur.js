#!/usr/bin/env node
/* =====================================================================
   Sylve — aucune page plus large que l'écran, mesuré dans un vrai Chrome.

   node outils/largeur.js [fichier] [--largeurs=320,360]

   JSDOM ne calcule aucune mise en page : une rangée de pastilles qui élargit
   la page y passe inaperçue (lot 5b3, 4.87.1 : « Analyses » dépassait sur
   Argent). On ouvre donc l'application dans Chrome sans tête, dans un cadre
   de la largeur d'un petit téléphone, avec de vraies données aux noms longs,
   et l'on parcourt chaque écran : barre du bas, pastilles, ☰, fenêtres du +,
   fiche d'un chantier, Agenda (À programmer déplié, fiche du jour normale et
   à trancher, placement avec l'alerte « jour déjà pris »). À chaque pas,
   trois mesures :

     - la page n'est pas plus large que l'écran (scrollWidth ≤ clientWidth) ;
     - une fenêtre ouverte ne déborde pas de son cadre ;
     - la barre du bas est entière dans l'écran visible.

   Sans Chrome sur le poste (variable SYLVE_CHROME pour le désigner), l'étape
   le dit et passe : ce qu'elle ne mesure pas, elle ne le déclare pas vert.
   ===================================================================== */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const ARGS = process.argv.slice(2);
const FICHIER = path.resolve(ARGS.filter(a => a.indexOf('--') !== 0)[0] || path.join(__dirname, '..', 'index.html'));
const opt = ARGS.filter(a => a.indexOf('--largeurs=') === 0)[0];
const LARGEURS = (opt ? opt.slice(11) : '320,360').split(',').map(Number);
/* « --liste » nomme chaque écran mesuré : pour voir lequel a sauté. */
const LISTE = ARGS.indexOf('--liste') >= 0;
const ATTENDUS = ['+ depense › trois lignes, Autre ouvert', 'argent › année › simulateur, trois essais',
  /* Lot e : le stock en cartes, ses trois sous-pastilles, Compter et l'essai des Hypothèses. */
  'stock › inventaire, cartes et à recommander', 'fiche › produit du stock',
  'stock › entrées/sorties › achats', 'stock › entrées/sorties › sorties', 'stock › entrées/sorties › pertes',
  'stock › compter, écarts affichés', 'stock › hypothèses, un essai tapé', 'stock › rentabilité, une ligne d’essai',
  /* Lot f : Mes notes et ses trois gestes, Sauvegarde, Corbeille, Financier, l'essai des tranches. */
  'notes › faits dépliés et découpe proposée', 'notes › un élément en correction',
  'sauvegarde › état en rouge, copies dépliées', 'corbeille › avec un élément',
  'réglages › entreprise, financier et tranches', 'argent › déclarations, une tranche en essai',
  /* 4.99.1 : l'Accueil. */
  'accueil › cinq blocs'];

function trouverChrome() {
  const candidats = [
    process.env.SYLVE_CHROME,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'
  ];
  return candidats.filter(Boolean).filter(c => fs.existsSync(c))[0] || null;
}

/* Des données qui ressemblent à celles d'un vrai carnet : beaucoup de
   chantiers, des noms et des lieux interminables. Posées avant le démarrage de
   l'application, qui les lit comme elle lit les siennes. */
function graine() {
  const an = new Date().getFullYear(), maintenant = Date.now(), JOUR = 86400000;
  const statuts = ['devis', 'accepte', 'encours', 'termine', 'facture', 'paye', 'sansuite'];
  const chantiers = [], journees = [], depenses = [], articles = [];
  for (let i = 0; i < 14; i++) {
    chantiers.push({
      id: 'c' + i, nom: 'Plantation de douglas parcelle ' + i + ' lieu-dit La Grande Chapelle Saint-Étienne',
      statut: statuts[i % 7], donneur: 'Coopérative forestière du Haut-Pays et des Vallées ' + i,
      client: 'Groupement forestier des Trois Vallées', commune: 'Saint-Germain-de-la-Montagne-Haute',
      prixJour: 320, maj: maintenant, cree: maintenant - i * JOUR, dateEntree: maintenant - i * JOUR,
      dateFacture: new Date(an, i % 10, 10, 12).getTime(), numeroFacture: 'F-' + an + '-' + (100 + i),
      lignes: [{ travail: 'PLANT', unite: 'ha', quantite: 8 + i, prix: 1200, nature: 'prestation' },
        { travail: 'DEGAG', unite: 'ha', quantite: 3, prix: 880, nature: 'prestation' }],
      temps: [], jours: i === 1 ? [{ d: maintenant - 2 * JOUR, p: 1 }, { d: maintenant + 3 * JOUR, p: 1 }] : [],
      /* Deux chantiers engagés à estimer ou à placer : « À programmer ». */
      joursEstimes: i === 1 || i === 2 ? 6 : undefined
    });
    journees.push({ id: 'j' + i, date: new Date(an, new Date().getMonth(), 1 + i, 12).getTime(),
      chantier: 'c' + i, km: 40 + i, personnes: 1 });
    depenses.push({ id: 'd' + i, date: new Date(an, i % 10, 5 + i, 12).getTime(),
      fournisseur: 'Établissements Dupont-Martin Motoculture et Équipements Forestiers ' + i,
      lignes: [{ libelle: 'Chaîne de tronçonneuse guide 40 cm équipement', categorie: i % 3 ? 'CONSO' : 'IMMO', ttc: 120 + i * 10, taux: 20 }] });
  }
  /* Lot r1b : un devis pas signé aux sept jours posés passés, plus la journée
     d'office de c1 : la bulle d'Aujourd'hui en a huit, six lignes et « et 2
     autres ». */
  const poses = [];
  for (let k = 3; k <= 9; k++) poses.push({ d: maintenant - k * JOUR, p: k % 2 ? 1 : 0.5 });
  chantiers.push({ id: 'c14', nom: 'Dégagement de régénération naturelle parcelle 14 lieu-dit Les Grands Communaux',
    statut: 'envoye', aDevis: true, donneur: 'Coopérative forestière du Haut-Pays et des Vallées 14',
    commune: 'Saint-Germain-de-la-Montagne-Haute', maj: maintenant, cree: maintenant, dateEntree: maintenant - 20 * JOUR,
    dateDevis: maintenant - 5 * JOUR, validiteJours: 30, dateEnvoi: maintenant - 5 * JOUR,
    lignes: [{ travail: 'DEGAG', unite: 'ha', quantite: 3, prix: 880, nature: 'prestation' }], temps: [], jours: poses });
  for (let a = 0; a < 8; a++) {
    articles.push({ id: 'a' + a, nom: 'Protection gaine ventilée tube 60 cm modèle renforcé ' + a, type: 'protection',
      unite: 'unite', prix: 0.9, seuil: 50, fournisseur: 'Pépinières et fournitures forestières réunies',
      maj: maintenant });
  }
  const STOCK_LIGNES = articles.map((x, a) => ({ article: x.id, qte: 500 - a * 10, prix: 0.9 }));
  const sorties = [
    { id: 's1', chantier: 'c1', statut: 'accepte', date: maintenant - 2 * JOUR, num: '', client: '', debours: false, perte: false,
      maj: maintenant, lignes: [{ article: 'a0', qte: 600, prix: 1.4 }, { article: 'a1', qte: 50, prix: 1.4 }] },
    { id: 's2', chantier: 'c0', statut: 'potentiel', date: maintenant - JOUR, num: '', client: '', debours: false, perte: false,
      maj: maintenant, lignes: [{ article: 'a2', qte: 300, prix: 1.4 }] },
    { id: 's3', chantier: 'c4', statut: 'fini', date: maintenant - 9 * JOUR, num: 'F-' + an + '-104', client: 'Coopérative forestière du Haut-Pays',
      debours: true, perte: false, maj: maintenant, lignes: [{ article: 'a5', qte: 40, prix: 1.2 }] },
    { id: 'p1', perte: true, ecart: 'manque', statut: 'fini', date: maintenant - 3 * JOUR, num: '', client: '', chantier: null, debours: false,
      motif: 'Écart d’inventaire : compté 458 u, Sylve en attendait 470 u', maj: maintenant, lignes: [{ article: 'a3', qte: 12, prix: 0 }] },
    { id: 'p2', perte: true, ecart: 'surplus', statut: 'fini', date: maintenant - 3 * JOUR, num: '', client: '', chantier: null, debours: false,
      motif: 'Écart d’inventaire : compté 467 u, Sylve en attendait 460 u', maj: maintenant, lignes: [{ article: 'a4', qte: 7, prix: 0.9 }] }
  ];
  return {
    chantiers, journees, depenses, articles, sorties, piles: [], index: [],
    commandes: [{ id: 'k1', num: 'K1-' + an, date: maintenant, dateCmd: maintenant, dateLiv: maintenant,
      fournisseur: 'Pépinières et fournitures forestières réunies', statut: 'recu',
      lignes: STOCK_LIGNES, livraison: 35, maj: maintenant }],
    charges: [{ id: 'g1', libelle: 'Assurance responsabilité civile professionnelle', ttc: 48,
      periodicite: 'mensuel', categorie: 'ASSUR', jour: 5, moisReference: 0, maj: maintenant }],
    achats: [{ id: 'h1', quoi: 'Débroussailleuse thermique professionnelle avec harnais', ttc: 890, taux: 20,
      priorite: 'haute', maj: maintenant, cree: maintenant }],
    versements: [{ id: 'v1', date: maintenant, type: 'urssaf', montant: 1450, periode: 'T1', maj: maintenant }],
    /* Lot r1 : le jour posé il y a deux jours compte d'office (sa fiche porte
       le cadre « Comptée d'office »), et Mes notes a son écran. */
    cfg: { heuresJour: 8, journeesMigrees: true, officeDepuis: maintenant - 10 * JOUR,
      notes: [{ id: 'n1', titre: 'Chantiers à préparer avant la reprise des plantations d’automne', couleur: '#1F5FA9',
        items: [{ id: 'i1', texte: 'Rappeler le gestionnaire de la Coopérative forestière du Haut-Pays', fait: false },
          { id: 'i2', texte: 'Commander les protections gaines ventilées', fait: true },
          /* Lot f : un élément de plusieurs lignes, comme une note d'avant la 4.85. */
          { id: 'i3', texte: 'Coopérative forestière du Haut-Pays\nGroupement forestier des Trois Vallées\nPépinières réunies', fait: false }] },
        { id: 'n2', titre: 'À jeter', couleur: '#6F6A5C', items: [] }] }
  };
}

/* Ce script tourne DANS la page mesurée. Il rend ses relevés au cadre parent
   par postMessage ; le parent les pose dans le titre, que Chrome sait dire. */
function parcours() {
  const relevés = [], erreurs = [];
  window.addEventListener('error', function (e) { erreurs.push(String(e.message)); });
  const pause = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  /* Ce qui passe par le stockage (corbeille, copies) arrive quand il arrive :
     une pause fixe faisait sauter ces écrans selon la charge du poste (lot f).
     On sonde, avec un plafond. */
  const jusqua = async function (cond, plafond) {
    const fin = Date.now() + (plafond || 4000);
    while (!cond() && Date.now() < fin) await pause(50);
    return cond();
  };
  const $ = function (s) { return document.querySelector(s); };
  const liste = function (s, cle) {
    return [].map.call(document.querySelectorAll(s), function (b) { return b.dataset[cle]; });
  };
  function mesurer(nom) {
    const lg = document.documentElement.clientWidth, sw = document.documentElement.scrollWidth;
    const b = $('#barre').getBoundingClientRect();
    const barreEntiere = b.bottom <= innerHeight + 0.5 && b.left >= -0.5 && b.right <= lg + 0.5;
    const fautifs = [];
    if (sw > lg) {
      [].forEach.call(document.querySelectorAll('body *'), function (e) {
        const r = e.getBoundingClientRect();
        if (!r.width || r.right <= lg + 1) return;
        for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) {
          const o = getComputedStyle(p).overflowX;
          if (o === 'auto' || o === 'scroll' || o === 'hidden') return;
        }
        fautifs.push(e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + (e.className && typeof e.className === 'string' ? '.' + e.className.split(' ')[0] : ''));
      });
    }
    /* Une fenêtre est posée en position fixe : ce qui y dépasse n'élargit pas
       la page, il se mesure donc à part, dans son cadre : la feuille du +,
       chaque fenêtre qu'elle ouvre (Ma journée et son pied fixe compris) et
       celles de l'Agenda. Au lot c1, « + Commande » et « + Intervention »
       dépassaient de 2 à 10 px à 320 px ; corrigé au lot c2. */
    /* La bulle de l'appui long (lot r1) est posée en position fixe, elle
       aussi : elle doit tenir entière dans l'écran, à gauche comme à droite. */
    const bu = $('#cal-bulle');
    if (bu) {
      const rb = bu.getBoundingClientRect();
      if (rb.left < -0.5 || rb.right > lg + 0.5) {
        relevés.push({ ecran: nom, page: Math.round(rb.right - Math.min(0, rb.left)), ecranLargeur: lg, trop: true,
          barre: barreEntiere, fautifs: ['bulle de ' + Math.round(rb.left) + ' à ' + Math.round(rb.right) + ' px'] });
        return;
      }
    }
    /* La bulle d'information d'Aujourd'hui (lot r1b), fixe au centre : entière
       dans l'écran, en largeur comme en hauteur, et rien qui déborde dedans. */
    const ba = $('#aj-bulle');
    if (ba) {
      const ra = ba.getBoundingClientRect(), co = ba.querySelector('.ajb-corps');
      const dedans = co ? co.scrollWidth - co.clientWidth : 0;
      if (ra.left < -0.5 || ra.right > lg + 0.5 || ra.bottom > window.innerHeight + 0.5 || dedans > 1) {
        relevés.push({ ecran: nom, page: Math.round(ra.right - Math.min(0, ra.left)), ecranLargeur: lg, trop: true,
          barre: barreEntiere, fautifs: ['bulle d’Aujourd’hui de ' + Math.round(ra.left) + ' à ' + Math.round(ra.right) +
            ' px, bas à ' + Math.round(ra.bottom) + (dedans > 1 ? ', ' + dedans + ' px de trop dedans' : '')] });
        return;
      }
    }
    const m = $('#modale'), mi = $('.modale-in');
    if (/^agenda|^\+ |^fenêtre \+|^fiche ›|^stock ›/.test(nom) && m && !m.hidden && mi && mi.scrollWidth > mi.clientWidth + 1) {
      fautifs.push('fenêtre de ' + mi.scrollWidth + ' px dans un cadre de ' + mi.clientWidth);
      relevés.push({ ecran: nom, page: mi.scrollWidth, ecranLargeur: mi.clientWidth, trop: true, barre: barreEntiere, fautifs: fautifs.slice(0, 3) });
      return;
    }
    relevés.push({ ecran: nom, page: sw, ecranLargeur: lg, trop: sw > lg, barre: barreEntiere, fautifs: fautifs.slice(0, 3) });
  }
  async function pastilles(prefixe) {
    const vues = liste('#onglets [data-vue]', 'vue');
    for (let j = 0; j < vues.length; j++) {
      const bt = $('#onglets [data-vue="' + vues[j] + '"]'); if (!bt) continue;
      bt.click(); await pause(350); mesurer(prefixe + ' › ' + vues[j]);
    }
  }
  async function fermer() {
    const m = $('#modale'), x = $('#modale-x');
    if (m && !m.hidden && x) x.click();
    await pause(200);
  }
  return (async function () {
    await pause(1500);
    mesurer('démarrage');
    /* La bulle d'Aujourd'hui, longue (six lignes et « et 2 autres »), puis
       courte : on ne garde qu'un jour posé au devis pas signé. */
    if ($('#aj-bulle')) mesurer('aujourdhui › bulle longue');
    const etat = window.BCUI && window.BCUI._etat && window.BCUI._etat();
    const c14 = etat && etat.chantiers.filter(function (c) { return c.id === 'c14'; })[0];
    const jourPale = c14 && c14.jours[0] ? c14.jours[0].d : null;
    if (c14) c14.jours = c14.jours.slice(0, 1);
    $('#barre [data-barre="agenda"]').click(); await pause(300);
    $('#barre [data-barre="aujourdhui"]').click(); await pause(400);
    if ($('#aj-bulle')) mesurer('aujourdhui › bulle courte');
    if ($('#ajb-ok')) { $('#ajb-ok').click(); await pause(300); }
    const barres = liste('#barre [data-barre]', 'barre').filter(function (k) { return k !== 'plus'; });
    for (let i = 0; i < barres.length; i++) {
      $('#barre [data-barre="' + barres[i] + '"]').click(); await pause(400);
      mesurer('barre ' + barres[i]);
      /* Sur Aujourd'hui les pastilles sont cachées : celles qu'on y trouverait
         sont celles du module d'avant. */
      if (barres[i] !== 'aujourdhui') await pastilles('barre ' + barres[i]);
    }
    /* L'Accueil de la 4.99.1, ses cinq blocs remplis (tous les chiffres du
       carnet de démonstration sont longs). */
    $('#barre [data-barre="aujourdhui"]').click(); await pause(400);
    if ($('#acc-ca') && $('#acc-devis')) mesurer('accueil › cinq blocs');
    /* Argent du lot d1 : Mois avec ses plis ouverts (histogramme, lignes de
       TVA, barres), puis chaque pastille d'Année, plis ouverts aussi —
       Déclarations comprise. */
    $('#barre [data-barre="argent"]').click(); await pause(400);
    [].forEach.call(document.querySelectorAll('#fi-corps details'), function (d) { d.open = true; });
    await pause(150); mesurer('argent › mois, plis ouverts');
    const annee = $('#onglets [data-vue="analyses"]');
    if (annee) {
      annee.click(); await pause(350);
      const anas = liste('#ana-onglets [data-ana]', 'ana');
      for (let i = 0; i < anas.length; i++) {
        $('#ana-onglets [data-ana="' + anas[i] + '"]').click(); await pause(300);
        [].forEach.call(document.querySelectorAll('#ana-corps details'), function (d) { d.open = true; });
        await pause(100); mesurer('argent › année › ' + anas[i]);
      }
    }
    /* L'Agenda : la fiche du jour, celle d'une journée d'office, la bulle de
       l'appui long, la feuille Poser un chantier (à venir, puis passé), et
       le placement avec son alerte. */
    $('#barre [data-barre="agenda"]').click(); await pause(400);
    let cases = document.querySelectorAll('#cal-grille [data-jour]');
    if (cases.length) { cases[cases.length - 1].click(); await pause(400); mesurer('agenda › fiche du jour'); await fermer(); }
    const office = document.querySelector('#cal-grille .cal-o');
    if (office) { office.parentNode.click(); await pause(400); mesurer('agenda › fiche d’une journée d’office'); await fermer(); }
    /* Lot r1b : la fiche d'un jour en pointillés, avec ses deux choix. */
    if (jourPale) {
      const d0 = new Date(jourPale); d0.setHours(0, 0, 0, 0);
      const cp = $('#cal-grille [data-jour="' + d0.getTime() + '"]');
      if (cp) { cp.click(); await pause(400); mesurer('agenda › fiche d’un jour en pointillés'); await fermer(); }
    }
    /* Et celle d'un jour fait : une ligne par chantier (lot r1b). */
    const j2 = new Date(); j2.setDate(2); j2.setHours(0, 0, 0, 0);
    const cf = $('#cal-grille [data-jour="' + j2.getTime() + '"]');
    if (cf) { cf.click(); await pause(400); mesurer('agenda › fiche d’un jour fait'); await fermer(); }
    const auj0 = new Date(); auj0.setHours(0, 0, 0, 0);
    const poser = async function (ts, nom) {
      const c = $('#cal-grille [data-jour="' + ts + '"]'); if (!c) return;
      c.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2 })); await pause(300);
      mesurer('agenda › bulle de l’appui long' + nom);
      const b = $('#cal-bulle [data-bulle="poser"]'); if (!b) return;
      b.click(); await pause(400);
      const ch = $('#modale [data-pjch]'); if (ch) { ch.click(); await pause(250); }
      mesurer('agenda › poser un chantier' + nom); await fermer();
    };
    cases = document.querySelectorAll('#cal-grille [data-jour]');
    if (cases.length) await poser(cases[cases.length - 1].dataset.jour, ', jour à venir');
    const avant = [].filter.call(document.querySelectorAll('#cal-grille [data-jour]'), function (c) { return Number(c.dataset.jour) < auj0.getTime(); });
    if (avant.length) await poser(avant[0].dataset.jour, ', jour passé');
    $('#barre [data-barre="chantiers"]').click(); await pause(400);
    const c1 = $('#vue-carnet [data-chouvrir="c1"]');
    if (c1) { c1.click(); await pause(450); }
    const placer = $('#f-planifier');
    if (placer) {
      placer.click(); await pause(450); mesurer('agenda › placement');
      /* Dans trois jours, un autre chantier est posé : l'alerte paraît. */
      const pris = new Date(Date.now() + 3 * 86400000); pris.setHours(0, 0, 0, 0);
      const vise = '#cal-grille [data-jour="' + pris.getTime() + '"]';
      if (!$(vise)) { $('#cal-suiv').click(); await pause(300); }
      if ($(vise)) { $(vise).click(); await pause(450); mesurer('agenda › placement, jour déjà pris' + ($('#cal-pl-avert') ? '' : ' (sans alerte)')); }
      if ($('#cal-planif-fin')) { $('#cal-planif-fin').click(); await pause(400); }
    }
    /* La liste du lot b2 : tous ses plis ouverts (payés anciens et leur tri,
       sans suite, filtre, cumuls), une recherche, et la Fiche sécurité
       remplie d'un chantier. */
    $('#barre [data-barre="chantiers"]').click(); await pause(400);
    [].forEach.call(document.querySelectorAll('#vue-carnet details'), function (d) { d.open = true; });
    await pause(200); mesurer('chantiers › liste, plis ouverts');
    const rech = $('#c-rech');
    if (rech) {
      rech.value = 'Plantation'; rech.dispatchEvent(new Event('input', { bubbles: true })); await pause(300);
      mesurer('chantiers › recherche');
      rech.value = ''; rech.dispatchEvent(new Event('input', { bubbles: true })); await pause(200);
    }
    /* Lot r2 : la pastille Fiche sans chantier ouvert propose de choisir. */
    const pf = $('#onglets [data-vue="chantier"]');
    if (pf) { pf.click(); await pause(400); mesurer('chantiers › fiche sans chantier, le choix'); }
    const fs2 = $('#onglets [data-vue="fichech"]');
    if (fs2) {
      fs2.click(); await pause(350);
      const ch = $('#fch-ch'), o = ch && ch.querySelector('option[value]:not([value=""])');
      if (o) { ch.value = o.value; ch.dispatchEvent(new Event('change', { bubbles: true })); await pause(400); mesurer('chantiers › fiche sécurité remplie'); }
    }
    $('#barre [data-barre="chantiers"]').click(); await pause(400);
    const ligne = $('#vue-carnet [data-chouvrir]');
    if (ligne) { ligne.click(); await pause(500); mesurer('fiche d’un chantier'); }
    /* La fiche en étapes du lot b1 : un chantier de chaque statut ouvert,
       toutes ses étapes dépliées (champs de facture et de paiement compris),
       puis les feuilles qu'elle ouvre. */
    const nLignes = document.querySelectorAll('#vue-carnet [data-chouvrir]').length;
    for (let i = 0; i < Math.min(nLignes, 7); i++) {
      $('#barre [data-barre="chantiers"]').click(); await pause(300);
      const o = document.querySelectorAll('#vue-carnet [data-chouvrir]')[i]; if (!o) continue;
      o.click(); await pause(450);
      [].forEach.call(document.querySelectorAll('#f-etapes details'), function (d) { d.open = true; });
      await pause(150);
      mesurer('fiche d’un chantier ' + (i + 1) + ', étapes dépliées');
    }
    const portes = ['#f-reperage', '#f-rendement', '#f-fournitures', '#f-estim', '#f-identite', '#f-peuplement', '#f-statut'];
    for (let p = 0; p < portes.length; p++) {
      const b = $(portes[p]); if (!b) continue;
      b.click(); await pause(400); mesurer('fiche › ' + portes[p]); await fermer();
    }
    /* Lot r2 : la fenêtre d'une ligne, le trajet de la fiche, et ce qu'ouvre
       un jour de l'étape Travaux. */
    const r2 = ['#f-etapes [data-lmod]', '#f-trajet', '#f-etapes [data-fjour]'];
    for (let p = 0; p < r2.length; p++) {
      [].forEach.call(document.querySelectorAll('#f-etapes details'), function (d) { d.open = true; });
      const b = $(r2[p]); if (!b) continue;
      b.click(); await pause(450); mesurer('fiche › ' + r2[p]); await fermer();
    }
    $('#b-menu').click(); await pause(200);
    const menus = liste('#modale [data-menu]', 'menu');
    await fermer();
    for (let m = 0; m < menus.length; m++) {
      $('#b-menu').click(); await pause(200);
      const it = $('#modale [data-menu="' + menus[m] + '"]'); if (!it) continue;
      it.click(); await pause(500); mesurer('☰ ' + menus[m]);
      if (menus[m] !== 'reglages' && menus[m] !== 'sauvegarde' && menus[m] !== 'corbeille') await pastilles('☰ ' + menus[m]);
    }
    $('#barre [data-barre="plus"]').click(); await pause(300);
    const plus = liste('#modale [data-plus]', 'plus');
    mesurer('fenêtre +');
    await fermer();
    for (let p = 0; p < plus.length; p++) {
      $('#barre [data-barre="plus"]').click(); await pause(250);
      const pb = $('#modale [data-plus="' + plus[p] + '"]'); if (!pb) continue;
      pb.click(); await pause(500); mesurer('+ ' + plus[p]);
      await fermer();
    }
    /* Lot r2 : Ma journée et ses cases h / min — deux prestations réparties,
       le trajet en cases. */
    $('#barre [data-barre="plus"]').click(); await pause(250);
    const pj = $('#modale [data-plus="journee"]');
    if (pj) {
      pj.click(); await pause(500);
      const s = $('#mj-ch');
      if (s) { s.value = 'c2'; s.dispatchEvent(new Event('change', { bubbles: true })); await pause(350); }
      const rep = $('#pst-rep'); if (rep) { rep.click(); await pause(200); }
      const mod = $('#mj-traj-mod'); if (mod && !$('#mj-traj-ligne').hidden) { mod.click(); await pause(150); }
      mesurer('+ journee › répartie, cases h et min');
      await fermer();
    }
    /* Lot d2 : la feuille Dépense avec trois lignes — un carburant et ses
       litres, une catégorie au nom long prise dans « Autre… » ouvert, des
       frais de véhicule qui déplient le carnet et le kilométrage — puis la
       ligne d'essai du simulateur d'Année. */
    $('#barre [data-barre="plus"]').click(); await pause(250);
    const pd = $('#modale [data-plus="depense"]');
    if (pd) {
      pd.click(); await pause(500);
      const plusL = $('#dp-plusligne');
      if (plusL) { plusL.click(); await pause(150); plusL.click(); await pause(150); }
      const appui = async function (sel) { const b = $(sel); if (b) { b.click(); await pause(150); } };
      const taper = function (sel, v) { const c = $(sel); if (c) { c.value = v; c.dispatchEvent(new Event('input', { bubbles: true })); } };
      await appui('[data-dlpuce="0"][data-cat="CARB"]');
      taper('#dl-ttc-0', '1234,56'); taper('#dl-l-0', '812,5');
      await appui('[data-dlautre="1"]');
      const se = $('[data-dlsel="1"]');
      if (se) { se.value = 'CARBPERSO'; se.dispatchEvent(new Event('change', { bubbles: true })); await pause(150); }
      taper('#dl-ttc-1', '98765,43');
      await appui('[data-dlautre="2"]');
      const s2 = $('[data-dlsel="2"]');
      if (s2) { s2.value = 'VEHIC'; s2.dispatchEvent(new Event('change', { bubbles: true })); await pause(150); }
      taper('#dl-ttc-2', '360');
      const hist = $('#dp-hist');
      if (hist) { hist.checked = true; hist.dispatchEvent(new Event('change', { bubbles: true })); await pause(150); }
      const complet = document.querySelectorAll('#dp-lignes .dp-l').length === 3 && !!$('[data-dlsel="1"]') &&
        !!$('#dl-l-0') && $('#dp-histkm') && !$('#dp-histkm').hidden;
      if (complet) mesurer('+ depense › trois lignes, Autre ouvert');
      else relevés.push({ ecran: '+ depense › trois lignes, Autre ouvert', page: 0, ecranLargeur: 0, trop: true, barre: true,
        fautifs: ['la feuille n’a pas pu être remplie : rien n’a été mesuré'] });
      await fermer();
    }
    $('#barre [data-barre="argent"]').click(); await pause(400);
    const an2 = $('#onglets [data-vue="analyses"]');
    if (an2) {
      an2.click(); await pause(350);
      const ens = $('#ana-onglets [data-ana="ensemble"]'); if (ens) { ens.click(); await pause(300); }
      const essai = function (sel, v) { const c = $(sel); if (c) { c.value = v; c.dispatchEvent(new Event('change', { bubbles: true })); } };
      essai('#sim-cot', '31,5'); await pause(200); essai('#sim-imp', '7,5'); await pause(200); essai('#sim-base', 'brut'); await pause(200);
      if (document.querySelectorAll('[data-simessai]').length === 3) mesurer('argent › année › simulateur, trois essais');
      else relevés.push({ ecran: 'argent › année › simulateur, trois essais', page: 0, ecranLargeur: 0, trop: true, barre: true,
        fautifs: ['les lignes d’essai ne sont pas là : rien n’a été mesuré'] });
    }
    /* Lot e : le stock, écran par écran. */
    $('#b-menu').click(); await pause(200);
    const mst = $('#modale [data-menu="stock"]');
    if (mst) {
      mst.click(); await pause(450);
      const inv = $('#onglets [data-vue="stock2"]'); if (inv) { inv.click(); await pause(350); }
      if (document.querySelectorAll('#stock-table .st-art').length && $('#stock-alertes .st-reco')) mesurer('stock › inventaire, cartes et à recommander');
      const fa = $('#stock-table [data-artfiche]');
      if (fa) { fa.click(); await pause(400); mesurer('fiche › produit du stock'); await fermer(); }
      const es = $('#onglets [data-vue="commandes"]');
      if (es) {
        es.click(); await pause(350);
        const mvts = ['achats', 'sorties', 'pertes'];
        for (let k = 0; k < mvts.length; k++) {
          const b = $('#mvt-nav [data-mvt="' + mvts[k] + '"]'); if (!b) continue;
          b.click(); await pause(300);
          if ($('#liste-commandes .liste-item')) mesurer('stock › entrées/sorties › ' + mvts[k]);
        }
      }
      if (inv) { inv.click(); await pause(300); }
      const cpt = $('#st-compter');
      if (cpt) {
        cpt.click(); await pause(400);
        const champs = document.querySelectorAll('#modale [data-cpt]');
        const taper = function (i, v) { const c = champs[i]; if (c) { c.value = v; c.dispatchEvent(new Event('input', { bubbles: true })); } };
        taper(0, '1234,5'); taper(1, '3'); taper(2, '0'); await pause(200);
        if (document.querySelectorAll('#modale .st-cpt-e.moins, #modale .st-cpt-e.plus').length >= 2) mesurer('stock › compter, écarts affichés');
        await fermer();
      }
      const rv = $('#onglets [data-vue="revient"]');
      if (rv) {
        rv.click(); await pause(350);
        const hy = $('#rev-hyp');
        if (hy) {
          hy.click(); await pause(350);
          const c = $('#hy-cot'); if (c) { c.value = '33,5'; c.dispatchEvent(new Event('input', { bubbles: true })); await pause(150); }
          mesurer('stock › hypothèses, un essai tapé');
          const ok = $('#hy-ok'); if (ok) { ok.click(); await pause(400); }
          if ($('#rev-essais [data-hypessai]')) mesurer('stock › rentabilité, une ligne d’essai');
        }
      }
    }
    /* Lot f : Mes notes (pli des faits, découpe, correction), Sauvegarde,
       Corbeille, Réglages ▸ Financier et l'essai des tranches. Un bloc à lui :
       ses noms ne heurtent pas ceux des parcours d'avant. */
    {
    window.confirm = function () { return true; };
    $('#b-menu').click(); await pause(200);
    const mn = $('#modale [data-menu="notes"]');
    if (mn) {
      mn.click(); await pause(450);
      [].forEach.call(document.querySelectorAll('#aj-notes details'), function (d) { d.open = true; });
      await pause(150);
      if ($('#aj-notes details[open] .note-i') && $('[data-nt-decoupe]')) mesurer('notes › faits dépliés et découpe proposée');
      const ed = $('[data-nt-edit="i3"]');
      if (ed) {
        ed.click(); await pause(300);
        if ($('#nt-edit')) mesurer('notes › un élément en correction');
        const f = $('#nt-edit');
        if (f) { f.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await pause(200); }
      }
      const sup = $('[data-notesup="n2"]');
      if (sup) { sup.click(); await jusqua(function () { return !$('[data-notesup="n2"]'); }); }
    }
    $('#b-menu').click(); await pause(200);
    const ms = $('#modale [data-menu="sauvegarde"]');
    if (ms) {
      ms.click(); await pause(600);
      const pli = $('#s-copies'); if (pli) { pli.open = true; await pause(300); }
      if (await jusqua(function () { return $('#s-etat .sv-vieux') && $('#s-copies-liste [data-instantane]'); })) mesurer('sauvegarde › état en rouge, copies dépliées');
      const vc = $('#s-vers-corbeille');
      if (vc) { vc.click(); if (await jusqua(function () { return $('#s-recup [data-repecher]'); })) mesurer('corbeille › avec un élément'); }
    }
    $('#b-menu').click(); await pause(200);
    const mr = $('#modale [data-menu="reglages"]');
    if (mr) {
      mr.click(); await pause(400);
      const ent = $('[data-regl="ent"]'); if (ent) { ent.click(); await pause(300); }
      if ($('#r-cap') && $('#r-baseimp') && $('#c-marque') && !$('#c-marque').hidden) mesurer('réglages › entreprise, financier et tranches');
    }
    $('#barre [data-barre="argent"]').click(); await pause(400);
    const an2 = $('#onglets [data-vue="analyses"]');
    if (an2) {
      an2.click(); await pause(350);
      const dc = $('#ana-onglets [data-ana="declarations"]');
      if (dc) {
        dc.click(); await pause(350);
        const cap = $('#decl-cap');
        if (cap) { cap.value = '12345'; cap.dispatchEvent(new Event('change', { bubbles: true })); await pause(400); }
        if ($('[data-declessai="cap"]')) mesurer('argent › déclarations, une tranche en essai');
      }
    }
    }
    parent.postMessage({ releves: relevés, erreurs: erreurs }, '*');
  })();
}

function mesurerA(chrome, largeur) {
  const dossier = fs.mkdtempSync(path.join(os.tmpdir(), 'sylve-largeur-'));
  try {
    let h = fs.readFileSync(FICHIER, 'utf8');
    /* Les données avant tout script de l'application ; le parcours après. */
    const graineJs = '<script>(function(){try{localStorage.clear();var d=' + JSON.stringify(graine()).replace(/</g, '\\u003c') +
      ';for(var k in d)localStorage.setItem("bordcub."+k,JSON.stringify(d[k]));}catch(e){}})();<\/script>';
    const tete = h.indexOf('<head>') + 6;
    h = h.slice(0, tete) + graineJs + h.slice(tete);
    const fin = h.lastIndexOf('</body>');
    h = h.slice(0, fin) + '<script>window.addEventListener("load",' + parcours.toString().replace(/^function parcours\(\)/, 'function ()') +
      ');<\/script>' + h.slice(fin);
    fs.writeFileSync(path.join(dossier, 'p.html'), h);
    /* Un cadre de la largeur voulue : la fenêtre de Chrome sans tête ne
       descend pas sous 500 px, le cadre si. */
    fs.writeFileSync(path.join(dossier, 'w.html'),
      '<!doctype html><title>attente</title><body style="margin:0"><iframe src="p.html" style="border:0;width:' + largeur +
      'px;height:800px"></iframe><script>addEventListener("message",function(e){document.title="RES:"+encodeURIComponent(JSON.stringify(e.data));});<\/script></body>');
    const r = spawnSync(chrome, ['--headless=new', '--disable-gpu', '--window-size=800,900', '--virtual-time-budget=90000',
      '--user-data-dir=' + path.join(dossier, 'profil'), '--dump-dom', 'file:///' + path.join(dossier, 'w.html').replace(/\\/g, '/')],
    { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, timeout: 120000 });
    const m = /<title>RES:([^<]*)<\/title>/.exec(r.stdout || '');
    if (!m) return { echec: 'aucun relevé rendu par Chrome' };
    return JSON.parse(decodeURIComponent(m[1]));
  } finally {
    try { fs.rmSync(dossier, { recursive: true, force: true }); } catch (e) { }
  }
}

const chrome = trouverChrome();
if (!chrome) {
  console.log('  ⚠ largeur : aucun Chrome trouvé (SYLVE_CHROME pour le désigner) — non mesurée.');
  process.exit(0);
}
let ko = 0, pas = 0;
for (const largeur of LARGEURS) {
  const res = mesurerA(chrome, largeur);
  if (res.echec) { console.log('  ✕ ' + largeur + ' px : ' + res.echec); ko++; continue; }
  /* Un parcours qui ne voit presque rien « réussit » trop facilement : il en
     faut au moins la moitié de ce qu'on sait exister. */
  if (res.releves.length < 40) { console.log('  ✕ ' + largeur + ' px : parcours trop court (' + res.releves.length + ' écrans)'); ko++; }
  for (const e of res.releves) {
    pas++;
    if (e.trop) { ko++; console.log('  ✕ ' + largeur + ' px · ' + e.ecran + ' : la page fait ' + e.page + ' px pour un écran de ' + e.ecranLargeur + (e.fautifs.length ? ' (' + e.fautifs.join(', ') + ')' : '')); }
    if (!e.barre) { ko++; console.log('  ✕ ' + largeur + ' px · ' + e.ecran + ' : la barre du bas n’est pas entière dans l’écran'); }
  }
  /* Une mesure gardée par un « si l'écran est là » peut sauter sans bruit
     (lot d2 : 174 mesures un jour, 178 le lendemain, toujours au vert). Celles
     qu'un lot a promises sont donc exigées par leur nom. */
  for (const nom of ATTENDUS) {
    if (!res.releves.some(e => e.ecran === nom)) { ko++; console.log('  ✕ ' + largeur + ' px · ' + nom + ' : écran non mesuré'); }
  }
  if (LISTE) res.releves.forEach(e => console.log('      ' + e.ecran));
  if (res.erreurs.length) { ko++; console.log('  ✕ ' + largeur + ' px : erreurs dans la page : ' + res.erreurs.slice(0, 2).join(' ; ')); }
  console.log('  ' + largeur + ' px : ' + res.releves.length + ' écrans parcourus');
}
if (ko) { console.log('\n✕ largeur : ' + ko + ' défaut(s).'); process.exit(1); }
console.log('  ✓ largeur : ' + pas + ' mesures, aucune page plus large que l’écran, barre du bas entière.');
