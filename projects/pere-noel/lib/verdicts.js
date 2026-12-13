// Moteur local du Père Noël de mauvaise foi : choisit le verdict et écrit une réplique sans Internet ni IA.
// Le verdict est tiré au sort ICI, jamais d'après les cadeaux TikTok : un cadeau peut faire lire une lettre plus tôt,
// il ne change jamais la réponse.
const { simple, isBad } = require('./filtre');

const CADEAUX = ['une chaussette orpheline', 'un caillou de compétition', 'un pull qui gratte', 'une mandarine (une seule)', 'un bonnet trop petit',
  "un calendrier de l'Avent déjà ouvert", "une boîte vide (c'est l'intention)", 'le mot de passe du Wi-Fi des lutins', 'une guirlande qui clignote mal',
  'un bisou de renne', "un câble qui ne charge que d'un côté", 'une carte de vœux signée Rudolph', 'un flocon garanti unique', 'un sapin de poche',
  'un lutin en stage', 'une pantoufle droite', 'un chocolat déjà goûté', 'une place dans la chorale des lutins', 'une boule à neige sans neige',
  'du papier cadeau (sans cadeau)', 'un bonhomme de neige en kit', 'un autocollant « presque sage »', 'une moufle (la gauche)', 'un sucre d’orge cassé',
  'une étoile de sapin un peu tordue', 'un traîneau miniature', 'une tasse de chocolat chaud imaginaire', 'un ticket de manège au pôle Nord'];
const CALIN = 'un gros câlin du Père Noël';

// sujets graves : jamais de blague, réponse douce et cadeau
const GRAVE = /\b(mort|morte|deced|decede|decedee|enterrement|deuil|malade|maladie|cancer|hopital|harcel\w*|suicid\w*|depress\w*|triste|tristesse|pleure|pleurer|(?:suis|sens|tout|toute|reste|vis|vit|etre) seule?|divorce|orphelin\w*|chomage|abandonn\w*)\b/;
const GRAVE_REP = ['Ho ho ho... Viens là. Cette année, pas de blague : je te garde une place au chaud. Prends soin de toi.',
  'Je lis ça avec mon cœur, pas avec mes lunettes. Tu mérites de la douceur. Et tu l’auras.',
  'Ça, c’est une lettre courageuse. Le Père Noël te serre fort, et il n’est pas de mauvaise foi pour ça.'];

const CAT = [
  ['provoc', /(exist\w* pas|n.?exist\w*|t.?es faux|fake|\bia\b|robot|\bbot\b|deguise|c.?est ton pere|c.?est papa)/],
  ['sage', /\b(sage|sages|gentil|gentille|parfait|parfaite|ange|irreprochable|exemplaire|adorable)\b/],
  ['demande', /\b(ps5|ps4|playstation|iphone|ipad|telephone|tel|argent|thunes?|sous|voiture|scooter|switch|console|ordi|pc|robux|v.?bucks|nintendo|airpods|xbox|tablette|montre|velo|chien|chat|jeu|jeux)\b/],
  ['ecole', /\b(ecole|college|lycee|fac|notes?|bac|devoirs?|prof|profs|maths?|brevet|controles?|bulletin|moyenne|exam\w*)\b/],
  ['compliment', /(je t.?aime|t.?es (le |trop )?(meilleur|beau|fort|bg|goat)|\bbg\b|\bgoat\b|le meilleur|tu es beau|bisous?|<3|❤)/],
  ['famille', /\b(maman|mere|papa|parents?|frere|soeur|mamie|papi|vaisselle|menage|chambre|aide|aider|aidé|courses|poubelles?)\b/],
  ['nourriture', /\b(chocolats?|bonbons?|calendrier|gateaux?|buche|mange|manger|mangé|biscuits?|frites|pizza|kebab|tacos)\b/],
  ['renne', /\b(rudolph|rudolf|rennes?|lutins?|traineau|mere noel)\b/],
  ['rire', /(mdr|ptdr|\bxd\b|\blol\b|haha|\brire\b|rigol\w*|😂|🤣)/],
  ['moi', /^\s*(moi|moiii*|moi moi|me|je)\s*!*\s*$/],
];

const R = {
  provoc: {
    charbon: ['Je n’existe pas ? Bizarre, ce charbon, lui, il existe très bien.', 'Un robot ? Un robot, il t’aurait fait un devis. Moi je te fais du charbon, gratuit.', 'Tu doutes de moi en direct, devant tout le monde ? Charbon, et un deuxième pour l’audace.'],
    cadeau: ['Tu doutes de moi et je te gâte quand même. Ça, c’est la classe. Tiens : {cadeau}.', 'Je n’existe pas, mais mon cadeau, si : {cadeau}. Réfléchis bien à ça.'],
  },
  sage: {
    charbon: ['Sage ? Mes lutins t’ont filmé le 14 mars. On ne parle pas du 14 mars. Charbon.', 'Toute l’année ? Même le lundi matin ? Allez, charbon.', '« Sage », c’est ce qu’ils disent tous. Mon renne aussi l’a dit. Il a eu du charbon.', 'Sage comme une image... une image floue, alors. Charbon.'],
    cadeau: ['Bon. Mes lutins ont fouillé ton année, rien trouvé. Je suis méfiant, mais réglo : {cadeau} !', 'Sage ? J’allais dire non par principe... puis j’ai vu ton dossier. Tiens : {cadeau}.'],
  },
  demande: {
    charbon: ['« {mot} » ? J’ai vérifié mon budget. Il reste du charbon, et c’est déjà généreux.', 'Tu commandes comme si j’étais une appli de livraison. Charbon express, livré en 30 secondes.', '« {mot} »... Les lutins ont ri pendant dix minutes. Charbon.'],
    cadeau: ['« {mot} », non. Mais j’ai beaucoup mieux : {cadeau}. Ne me remercie pas.', 'Les lutins ont cherché « {mot} » dans l’atelier. Ils ont trouvé {cadeau}. C’est presque pareil.'],
  },
  ecole: {
    charbon: ['J’ai voulu lire ton bulletin. Il était caché sous ton lit, à côté des chaussettes. Charbon.', 'Les études, c’est bien. Les finir, c’est mieux. Charbon pour la motivation.', 'Mon lutin comptable a vérifié ta moyenne. Il est en arrêt maladie. Charbon.'],
    cadeau: ['Des efforts à l’école ? Je note, avec mon stylo à plume. Tiens : {cadeau}.', 'Un élève qui écrit au Père Noël, ça mérite une récompense : {cadeau}.'],
  },
  famille: {
    charbon: ['Ta famille m’a écrit aussi. Ce n’est pas du tout la même version. Charbon.', 'Tu as « aidé » ? Mes lutins appellent ça regarder les autres travailler. Charbon.', 'J’ai appelé chez toi. On m’a raccroché au nez en riant. Charbon.'],
    cadeau: ['Tu as aidé à la maison ? Les lutins confirment, pour une fois. {cadeau} !', 'Quelqu’un qui pense à sa famille dans sa lettre... ça me ramollit le cœur. {cadeau}.'],
  },
  compliment: {
    charbon: ['La flatterie... ça marche presque. Presque. Charbon, mais avec le sourire.', 'Merci, merci. Je suis beau, je sais. Ça ne change rien : charbon.', 'Tu essaies de m’amadouer ? Je suis vieux, pas naïf. Charbon.'],
    cadeau: ['Tu sais parler aux vieux barbus, toi. Allez : {cadeau}.', 'Bon, j’avoue, ça m’a touché. Juste un peu. {cadeau} !'],
  },
  nourriture: {
    charbon: ['Tu as mangé le calendrier de l’Avent d’avance, avoue. Les miettes te dénoncent. Charbon.', 'On parle nourriture alors que c’est une lettre officielle ? Charbon... et pas au chocolat.'],
    cadeau: ['Quelqu’un qui parle de chocolat ne peut pas être complètement mauvais. {cadeau} !', 'Ça m’a donné faim. Je suis de bonne humeur du coup : {cadeau}.'],
  },
  renne: {
    charbon: ['Rudolph ne prend pas de pots-de-vin. Moi non plus. Charbon.', 'Tu parles à mes rennes dans mon dos ? Charbon pour complot.'],
    cadeau: ['Les rennes votent pour toi. Je suis en minorité. Bon : {cadeau}.', 'Un ami des lutins est un ami du Père Noël. {cadeau} !'],
  },
  rire: {
    charbon: ['Tu rigoles ? Moi aussi, en t’écrivant ce charbon.', 'Ah, tu trouves ça drôle ? Le charbon aussi, il trouve ça drôle.'],
    cadeau: ['J’aime les gens qui rient. Ça me change de mes lutins. {cadeau} !', 'Ton rire est arrivé jusqu’au pôle Nord. Les rennes en redemandent : {cadeau}.'],
  },
  moi: {
    charbon: ['« Moi » ? C’est ça, ta lettre ? Mes rennes écrivent plus long. Charbon.', 'Moi, moi, moi... Et le Père Noël, on y pense ? Charbon.'],
    cadeau: ['« Moi ». Court, efficace, je respecte. {cadeau} !', 'Toi ? Bon, d’accord, toi. Mais c’est bien parce que c’est Noël : {cadeau}.'],
  },
  question: {
    charbon: ['C’est moi qui pose les questions ici. Réponse : charbon.', 'Bonne question. Mauvaise réponse pour toi : charbon.'],
    cadeau: ['Je ne réponds jamais aux questions. Mais aux gens polis, si : {cadeau}.', 'La réponse est dans ta hotte. Enfin, dans la mienne : {cadeau} !'],
  },
  court: {
    charbon: ['Une lettre de {n} caractères. Même mes rennes écrivent plus long. Charbon.', 'C’est tout ? J’ai à peine eu le temps de mettre mes lunettes. Charbon.'],
    cadeau: ['Court, mais sincère. Enfin j’espère. {cadeau} !', 'Pas un mot de trop. Mes lutins adorent, ça leur fait moins à lire : {cadeau}.'],
  },
  emoji: {
    charbon: ['Des petits dessins ? Je ne lis pas les hiéroglyphes, moi. Charbon.', 'Une lettre en emojis... Mes lunettes ont démissionné. Charbon.'],
    cadeau: ['Je n’ai rien compris à tes dessins, mais l’énergie est bonne. {cadeau} !', 'Joli dessin. Je l’accroche au frigo du pôle Nord. En échange : {cadeau}.'],
  },
  autre: {
    charbon: ['« {mot} » ? Mouais. J’ai lu des lettres plus convaincantes sur un ticket de caisse. Charbon.', 'J’ai lu ta lettre deux fois. La deuxième, c’était pire. Charbon.', 'Intéressant. Non. Charbon.', 'Mes lutins ont voté. Ils ont voté pour le charbon.', 'Tu as écrit « {mot} » et tu espères un cadeau ? Courageux. Charbon.'],
    cadeau: ['« {mot} »... C’est n’importe quoi, mais c’est mignon. {cadeau} !', 'Je ne sais pas pourquoi, mais tu m’es sympathique. {cadeau}.', 'Mes lutins ont voté. Pour une fois, ils ont dit oui : {cadeau} !'],
  },
};
const VIDES = new Set(['les', 'des', 'une', 'pour', 'avec', 'dans', 'mais', 'que', 'qui', 'est', 'suis', 'tres', 'trop', 'plus', 'moi', 'toi', 'pere', 'noel', 'cette', 'annee', 'tout', 'tous', 'bien', 'fait', 'avoir', 'etre', 'veux', 'voudrais', 'stp', 'svp', 'merci', 'cadeau', 'charbon', 'jai', 'parce', 'comme', 'alors', 'aussi', 'encore', 'mon', 'mes', 'ton', 'tes', 'son', 'ses']);

const pioche = (l, rnd = Math.random) => l[Math.floor(rnd() * l.length) % l.length];
const propre = t => String(t || '').replace(/[\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim();
const lettres = t => (String(t).match(/[\p{L}\p{N}]/gu) || []).length;

// mot le plus marquant de la lettre (pour rebondir dessus), sinon null
function motCle(texte) {
  const mots = propre(texte).split(/[^\p{L}\p{N}'’-]+/u).filter(m => m.length >= 3 && m.length <= 18 && !VIDES.has(simple(m).replace(/['’-]/g, '')) && !isBad(m));
  if (!mots.length) return null;
  return mots.sort((a, b) => b.length - a.length)[0].replace(/^['’-]+|['’-]+$/g, '');
}

function categorie(texte) { return analyser(texte).cat; }
// catégorie + mot trouvé (pour une demande : l'objet réclamé, tel qu'écrit dans la lettre)
function analyser(texte) {
  const n = simple(texte);
  if (GRAVE.test(n.replace(/mort(e|s)? de rire/g, ''))) return { cat: 'grave' };
  if (!lettres(texte)) return { cat: 'emoji' };
  for (const [c, re] of CAT) { const m = n.match(re); if (m) return { cat: c, trouve: m[1] || m[0] }; }
  if (/\?\s*$/.test(n)) return { cat: 'question' };
  if (lettres(texte) < 5) return { cat: 'court' };
  return { cat: 'autre' };
}
// majuscule en début de phrase (le cadeau tiré au sort peut commencer une phrase)
const phrases = t => t.replace(/(^|[.!?…]\s+)(\p{Ll})/gu, (m, a, b) => a + b.toUpperCase());

// verdict tiré au sort : proportion de cadeaux réglable ; la « minute de bonté » (objectif de likes) donne CADEAU à tous
function choisirVerdict({ bonte = false, proportion = 0.3, rnd = Math.random } = {}) {
  if (bonte) return 'cadeau';
  return rnd() < proportion ? 'cadeau' : 'charbon';
}

function ecrireLocal({ texte, verdict, bonte = false, rnd = Math.random }) {
  const { cat, trouve } = analyser(texte);
  if (cat === 'grave') return { reponse: pioche(GRAVE_REP, rnd), verdict: 'cadeau', cadeau: CALIN, grave: true, source: 'local' };
  const cadeau = verdict === 'cadeau' ? pioche(CADEAUX, rnd) : null;
  let modele = pioche(R[cat][verdict], rnd);
  const mot = cat === 'demande' && trouve ? trouve : motCle(texte);
  if (modele.includes('{mot}') && !mot) modele = pioche(R.autre[verdict].filter(m => !m.includes('{mot}')), rnd);
  let reponse = modele.replace('{mot}', mot ? mot.slice(0, 18) : '').replace('{cadeau}', cadeau || '').replace('{n}', String(lettres(texte)));
  if (bonte && verdict === 'cadeau') reponse = 'Minute de bonté ! ' + reponse;
  reponse = phrases(reponse);
  return { reponse, verdict, cadeau, grave: false, source: 'local', categorie: cat };
}

module.exports = { CADEAUX, CALIN, R, categorie, analyser, phrases, motCle, choisirVerdict, ecrireLocal, propre, GRAVE };
