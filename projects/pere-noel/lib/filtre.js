// Filtre anti-grossièretés (repris du Peintre Gentleman) : pseudos et commentaires. FR, EN, arabe translittéré, autres langues.
const BAD = ['pute', 'putain', 'salope', 'connard', 'connasse', 'encule', 'enculer', 'batard', 'fdp', 'ntm', 'nique', 'niquer', 'tamere', 'ta mere', 'pd', 'pede', 'tapette', 'bougnoul', 'negro', 'negre', 'bite', 'couille', 'chatte', 'branle', 'suce', 'sucer',
  'fuck', 'fck', 'shit', 'bitch', 'dick', 'cock', 'pussy', 'cunt', 'nigga', 'nigger', 'whore', 'slut', 'porn', 'sex', 'nazi', 'hitler',
  'zebi', 'zeb', 'nik', 'nikmok', 'nikomok', 'qahba', 'kahba', '9ahba', 'sharmouta', 'charmouta', 'zamel', 'zemel', 'miboun', 'hmar',
  'kurva', 'anyad', 'puta', 'puto', 'mierda', 'cabron', 'cazzo', 'merda', 'vaffanculo', 'scheisse', 'fotze', 'hure', 'blyat', 'suka', 'pizda', 'kurwa', 'orospu', 'sik', 'amk'];
const norm = t => String(t || '').normalize('NFKC').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[0@]/g, 'o').replace(/[1!|]/g, 'i').replace(/3/g, 'e').replace(/4/g, 'a').replace(/[5$]/g, 's');
// mots cherchés seulement en DÉBUT de mot (sinon « unique », « technique », « panique », « la mer dans »… seraient bloqués)
const DEBUT = new Set(['nique', 'niquer', 'merda']);
const isBad = t => { const n = norm(t).replace(/pique[\s-]*nique/g, 'piquenic'), flat = n.replace(/[^a-z]/g, ''), words = n.split(/[^a-z0-9]+/);
  return BAD.some(b => DEBUT.has(b) ? words.some(w => w.startsWith(b))
    : b.length <= 4 ? words.includes(b.replace(' ', '')) || (b.includes(' ') && n.includes(b)) : flat.includes(b.replace(' ', ''))); };
// texte sans accents ni majuscules, ponctuation conservée (pour les mots-clés du moteur local)
const simple = t => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
module.exports = { BAD, norm, isBad, simple };
