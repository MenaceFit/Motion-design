#!/usr/bin/env python3
"""Fabrique les vidéos promo du live « Le peintre de Londres » (1080×1920, 30 i/s, -14 LUFS) à partir des VRAIES images
du live (out/promo/rush.mp4, filmées par scripts/tournage-promo.mjs) :

  1. prépare les ressources dans templates/remotion-kinetic/public/promo/ (rush, SFX synthétisés + SFX de l'atelier, voix)
  2. compose une musique originale par vidéo (tools/musique_promo.py), calée au temps près sur le montage
  3. écrit le montage (props JSON) -> rendu Remotion « PromoAtelier » -> finition (tools/finish.sh) -> QC (tools/qc_check.py)

Le montage de chaque vidéo est décrit plus bas (V1…V4), sur la grille de la musique (b(n) = n-ième temps).
Usage :
  python3 projects/ville-10000/promo/fabriquer.py                 # toutes les vidéos
  python3 projects/ville-10000/promo/fabriquer.py v1 v3           # certaines
  python3 projects/ville-10000/promo/fabriquer.py v1 --stills 0.4,2.5,5.6   # images de contrôle seulement
"""
import argparse, json, math, os, shutil, subprocess, sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
PROJ = os.path.join(ROOT, 'projects', 'ville-10000')
REM = os.path.join(ROOT, 'templates', 'remotion-kinetic')
PUB = os.path.join(REM, 'public', 'promo')
OUT = os.path.join(PROJ, 'out', 'promo', 'videos')
RUSH = os.path.join(PROJ, 'out', 'promo', 'rush.mp4')
CHROMIUM = os.environ.get('CHROMIUM_PATH') or '/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell'
FPS = 60                     # la composition PromoAtelier est en 60 i/s

# points utiles dans l'image du live (1080×1920)
TOILE = (730, 1145)          # centre de la toile
SIGNATURE = (730, 1330)      # bas de la toile (signature)
CARTE = (600, 740)           # carte « rejoint la file » suspendue
FILE = (600, 560)            # panneau « file d'attente »
TETE = (420, 1000)           # le gentleman (tête + bras)
ALBUM = (880, 900)           # pastille de l'album (envol du portrait)
LIKES = (560, 372)           # barre de likes
DEVINE = (560, 820)          # panneau « Devine le dessin »


def sh(cmd, **kw):
    print('  $', ' '.join(str(c) for c in cmd)[:200], flush=True)
    subprocess.run(cmd, check=True, **kw)


def preparer():
    os.makedirs(PUB, exist_ok=True)
    if not os.path.exists(RUSH):
        sys.exit('rush absent : lancer d\'abord  node projects/ville-10000/scripts/tournage-promo.mjs')
    dst = os.path.join(PUB, 'rush.mp4')
    if not os.path.exists(dst) or os.path.getmtime(dst) < os.path.getmtime(RUSH):
        if os.path.exists(dst):
            os.remove(dst)
        try:
            os.link(RUSH, dst)
        except OSError:
            shutil.copy2(RUSH, dst)
    sfx = os.path.join(PUB, 'sfx')
    if not os.path.exists(os.path.join(sfx, 'sub_hit_01.wav')):
        sh([sys.executable, os.path.join(ROOT, 'tools', 'sfx_synth.py'), sfx, '--seed', '5', '--variants', '2',
            '--only', 'pop', 'click', 'tick', 'whoosh_in', 'whoosh_out', 'swish', 'sub_hit', 'riser', 'shimmer'])
    at = os.path.join(sfx, 'atelier')
    os.makedirs(at, exist_ok=True)
    src = os.path.join(PROJ, 'audio', 'sfx')
    for f in os.listdir(src):
        if f.endswith('.wav') and not os.path.exists(os.path.join(at, f)):
            shutil.copy2(os.path.join(src, f), at)
    vx = os.path.join(PUB, 'voix')
    os.makedirs(vx, exist_ok=True)
    for f in os.listdir(os.path.join(PROJ, 'voix', 'peintre')):
        if f.endswith('.mp3') and not os.path.exists(os.path.join(vx, f)):
            shutil.copy2(os.path.join(PROJ, 'voix', 'peintre', f), vx)


REPLIQUES = {r['fichier']: r for r in json.load(open(os.path.join(PROJ, 'voix', 'peintre', 'repliques.json'), encoding='utf8'))['repliques']}


class Montage:
    """Petit langage de montage : tout est en secondes ; b(n) = instant du n-ième temps de la musique."""

    def __init__(self, id, titre, bpm=128, ton='D', seed=1, mesures=9):
        self.id, self.titre, self.bpm, self.ton, self.seed = id, titre, bpm, ton, seed
        self.B = 60 / bpm
        self.duree = mesures * 4 * self.B + 1.2
        self.plans, self.textes, self.transitions, self.eclats, self.impacts, self.sons, self.voix, self.evenements = [], [], [], [], [], [], [], []
        self.pulse = (0, 0)

    def b(self, n):
        return round(n * self.B, 4)

    def plan(self, de, a, rush, cam, vitesse=1.0, flou=0):
        self.plans.append(dict(de=de, a=a, rush=rush, vitesse=vitesse, cam=cam, **({'flou': flou} if flou else {})))

    def texte(self, type, de, a, **kw):
        self.textes.append(dict(type=type, de=de, a=a, **kw))

    def karaoke(self, phrase, de, a, y=240, pas=0.2, or_=(), taille=96, temps=None):
        mots = phrase.split(' ')
        tt = temps or [round(de + i * pas, 3) for i in range(len(mots))]
        self.texte('karaoke', de, a, mots=[[m, t] for m, t in zip(mots, tt)], y=y, taille=taille, **({'or': list(or_)} if or_ else {}))
        for t in tt:
            self.son('sfx/click_01.wav', t, 0.22)
        return tt

    def son(self, src, at, vol=0.7):
        self.sons.append(dict(src=src, at=round(at, 3), vol=vol))

    def parle(self, fichier, at, vol=1.0):
        self.voix.append(dict(src=f'voix/{fichier}', at=at, vol=vol, dur=REPLIQUES[fichier]['duree']))

    def impact(self, t, x=490, y=900, force=1.0, eclats=True, son='sfx/sub_hit_01.wav', vol=0.85, couleurs=None):
        """secousse de caméra + éclaboussures/étincelles + coup grave (synchronisé à l'image)"""
        self.impacts.append(dict(t=t, force=force))
        if eclats:
            self.eclats.append(dict(t=t, x=x, y=y, force=force, **({'couleurs': couleurs} if couleurs else {})))
        if son:
            self.son(son, t - 0.02, vol)      # l'attaque du coup grave est mesurée ~+20-50 ms après le début du fichier
            self.evenements.append(t)

    def transition(self, type, at):
        self.transitions.append(dict(type=type, at=at))
        if type == 'pinceau':
            self.son('sfx/whoosh_in_01.wav', at - 0.3, 0.55)
            self.son('sfx/atelier/pinceau1.wav', at - 0.24, 0.85)
            self.son('sfx/atelier/pinceau3.wav', at + 0.05, 0.6)
        elif type == 'rideau':
            self.son('sfx/atelier/rideau.wav', at - 0.42, 0.8)
        elif type == 'flash':
            self.son('sfx/shimmer_01.wav', at - 0.02, 0.55)

    def props(self, musique):
        return dict(rush='promo/rush.mp4', duree=self.duree, bpm=self.bpm, pulseDe=self.pulse[0], pulseA=self.pulse[1],
                    musique=musique, volMusique=0.72, plans=self.plans, textes=self.textes, transitions=self.transitions,
                    eclats=self.eclats, impacts=self.impacts,
                    sons=[dict(x, src='promo/' + x['src']) for x in self.sons], voix=[dict(x, src='promo/' + x['src']) for x in self.voix])


def cam_toile(z0, z1, d, r0=-2, r1=2, fy=1110):
    return [[0, z0, TOILE[0], fy, r0], [d, z1, TOILE[0], fy + 15, r1]]


# ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
# V1 « PSST, TOI LÀ ! » — hook direct, le principe en 3 étapes, urgence, affiche finale
def v1():
    m = Montage('v1-psst', 'Psst, toi là !', ton='D', seed=1, mesures=9)
    b = m.b
    m.pulse = (b(4), b(28))
    # mesure 0 : HOOK sur le gentleman en train de peindre, très près
    m.plan(0, b(4), 7.0, [[0, 3.4, TETE[0], TETE[1], -6], [b(2) - 0.05, 3.0, 440, 1000, 2, 'doux'], [b(2), 3.5, 440, 990, -3, 'punch'], [b(4), 3.1, 470, 1010, 3]])
    m.texte('slam', -0.08, b(4) - 0.04, lignes=['PSST !', 'TOI, LÀ !'], temps=[-0.08, b(2) - 0.06], y=290, taille=[250, 210], fond=['or', 'creme'], rayons=True)
    m.impact(0.04, 490, 420, 1.2)
    m.impact(b(2) + 0.04, 490, 650, 1.0, son='sfx/sub_hit_02.wav')
    m.son('sfx/swish_01.wav', 0.0, 0.5)
    m.son('sfx/atelier/ting.wav', 0.32, 0.55)
    # mesure 1 : la promesse, sur un portrait en accéléré
    m.transition('flash', b(4))
    m.plan(b(4), b(8), 26.4, cam_toile(2.0, 2.45, b(4), -3, 2, 1090), vitesse=2.2)
    m.karaoke('JE PEINS TA PHOTO DE PROFIL', b(4) + 0.03, b(8) - 0.03, y=230, pas=0.18, or_=('PHOTO', 'PROFIL'))
    m.texte('ruban', b(6.5), b(8) - 0.03, texte='EN DIRECT !', y=500)
    m.son('sfx/atelier/harpe.wav', b(6.5), 0.45)
    # mesures 2-3 : le principe
    m.transition('pinceau', b(8))
    m.texte('slam', b(8) + 0.24, b(10) - 0.05, lignes=["C'EST SIMPLE :"], y=280, taille=150, fond='creme', rot=-3)
    m.son('sfx/pop_01.wav', b(8) + 0.3, 0.6)
    m.plan(b(8), b(16), 2.1, [[0, 1.45, 560, 960, 0], [1.55, 1.6, 590, 860, 0], [1.75, 2.15, CARTE[0], CARTE[1] + 70, -2, 'punch'],
                              [2.75, 2.05, CARTE[0], CARTE[1] + 60, 1], [3.5, 1.85, FILE[0], FILE[1] + 20, 0], [b(8), 1.95, FILE[0] + 20, FILE[1] + 30, 1]])
    m.texte('etape', b(10), b(14) - 0.06, n=1, texte='ÉCRIS « MOI » DANS LE CHAT', y=250, **{'or': ['«', 'MOI', '»']})
    m.son('sfx/atelier/cadre.wav', b(10), 0.6)
    m.texte('chat', b(10), b(14) - 0.1, y=1140, mot='moi')
    for k in range(3):
        m.son('sfx/atelier/tapote.wav', b(10) + 0.25 + k * 0.11, 0.7)
    m.son('sfx/pop_02.wav', b(10) + 0.73, 0.75)
    m.son('sfx/atelier/harpe.wav', b(10) + 0.78, 0.5)
    m.texte('etape', b(14), b(16) - 0.05, n=2, texte="TU REJOINS LA FILE D'ATTENTE", y=250, **{'or': ['FILE']})
    m.son('sfx/atelier/cadre.wav', b(14), 0.6)
    # mesures 4-5 : il peint ton portrait (accéléré)
    m.transition('pinceau', b(16))
    m.plan(b(16), b(22), 5.5, cam_toile(2.2, 2.7, b(6), -2, 2, 1105), vitesse=1.75)
    m.texte('etape', b(16) + 0.25, b(22) - 0.05, n=3, texte='LE GENTLEMAN PEINT TON PORTRAIT', y=250, **{'or': ['PORTRAIT']})
    m.son('sfx/atelier/cadre.wav', b(16) + 0.25, 0.6)
    m.parle('debut-02.mp3', b(16) + 0.45)
    for k, t in enumerate((b(19), b(20) + 0.2, b(21) + 0.1)):
        m.son(f'sfx/atelier/pinceau{k + 1}.wav', t, 0.4)
    # mesures 5½-6 : la signature, le portrait fini
    m.transition('flash', b(22))
    m.plan(b(22), b(28), 10.3, [[0, 2.3, TOILE[0], 1150, 0], [0.9, 2.35, TOILE[0], 1160, 0], [1.25, 3.3, SIGNATURE[0], SIGNATURE[1], -3, 'punch'], [b(6), 2.9, SIGNATURE[0], 1260, 2]])
    m.karaoke('ET VOILÀ TON PORTRAIT, SIGNÉ À TON NOM !', b(22) + 0.05, b(28) - 0.04, y=230,
              temps=[b(22) + 0.05, b(22.5), b(23), b(23.5), b(24.5), b(25), b(25.5), b(26)], or_=('PORTRAIT', 'NOM'))
    m.parle('fin-01.mp3', b(22) + 0.1)
    m.impact(b(22) + 1.27, 490, 1180, 0.7, son=None, couleurs=['#f2c14e', '#fff8ea', '#7a1428'])
    m.son('sfx/atelier/ting.wav', b(22) + 1.25, 0.6)
    m.son('sfx/atelier/bravo.wav', b(22) + 1.4, 0.35)
    # mesure 7 (montée) : 4 portraits, un par temps
    for k, (r, rot) in enumerate(((22.4, -4), (43.6, 3), (53.2, -3), (63.4, 4))):
        m.plan(b(28 + k), b(29 + k), r, [[0, 2.8, TOILE[0], 1140, rot], [b(1), 2.25, TOILE[0], 1150, -rot / 3, 'punch']])
        m.impact(b(28 + k), 490, 1000, 0.5, eclats=False, son='sfx/swish_02.wav', vol=0.5)
    m.texte('slam', b(28) + 0.02, b(32) - 0.03, lignes=['LES PLACES', 'PARTENT VITE !'], temps=[b(28) + 0.02, b(29) + 0.02], y=250, taille=[170, 150], fond=['creme', 'rouge'], rot=-4)
    # mesure 8 : FINAL — affiche
    m.transition('flash', b(32))
    m.plan(b(32), m.duree, 100.6, [[0, 1.45, 600, 1000, 0], [m.duree - b(32), 1.65, 620, 1010, 1]])
    m.texte('affiche', b(32), m.duree + 0.1)
    m.impact(b(32) + 0.03, 490, 760, 1.3, son='sfx/sub_hit_02.wav', vol=0.9)
    m.son('sfx/atelier/ting.wav', b(35), 0.6)
    m.parle('calme-03.mp3', b(32) + 0.25)
    return m



MOI = '« MOI »'


def montee(m, debut, rushs, slam, fond=('creme', 'rouge'), taille=(170, 150)):
    """mesure de montée : un plan par temps (zoom « coup de poing » + secousse), titre qui claque, roulement dans la musique"""
    b = m.b
    for k, (r, rot, cible) in enumerate(rushs):
        z0, z1 = (2.8, 2.25) if cible == TOILE else (1.6, 1.3)
        m.plan(b(debut + k), b(debut + k + 1), r, [[0, z0, cible[0], cible[1] - 5, rot], [b(1), z1, cible[0], cible[1], -rot / 3, 'punch']])
        m.impact(b(debut + k), 490, 1000, 0.5, eclats=False, son='sfx/swish_02.wav', vol=0.5)
    m.texte('slam', b(debut) + 0.02, b(debut + 4) - 0.03, lignes=list(slam), temps=[b(debut) + 0.02, b(debut + 1) + 0.02], y=250,
            taille=list(taille), fond=list(fond), rot=-4)


def final(m, debut, rush, voix=None, **affiche):
    b = m.b
    m.transition('flash', b(debut))
    m.plan(b(debut), m.duree, rush, [[0, 1.45, 600, 1000, 0], [m.duree - b(debut), 1.65, 620, 1010, 1]])
    m.texte('affiche', b(debut), m.duree + 0.1, **affiche)
    m.impact(b(debut) + 0.03, 490, 760, 1.3, son='sfx/sub_hit_02.wav', vol=0.9)
    m.son('sfx/atelier/ting.wav', b(debut + 3), 0.6)
    if voix:
        m.parle(voix, b(debut) + 0.25)


# ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
# V2 « TA PHOTO DE PROFIL EN TABLEAU ?! » — récit en sous-titres karaoké : de « moi » à la galerie
def v2():
    m = Montage('v2-tableau', 'Ta photo de profil en tableau ?!', ton='F', seed=2, mesures=11)
    b = m.b
    m.pulse = (b(4), b(36))
    # mesure 0 : HOOK — très près du pinceau, travelling arrière qui révèle le portrait
    m.plan(0, b(4), 27.6, [[0, 5.2, 735, 1110, -8], [b(4), 2.15, TOILE[0], 1100, 0, 'doux']], vitesse=2.0)
    m.texte('slam', -0.08, b(4) - 0.04, lignes=['TA PHOTO DE PROFIL', 'EN TABLEAU ?!'], temps=[-0.08, b(2) - 0.06], y=260, taille=[150, 200], fond=['creme', 'or'], rayons=True)
    m.impact(0.04, 490, 380, 1.1)
    m.impact(b(2) + 0.04, 490, 600, 1.1, son='sfx/sub_hit_02.wav')
    m.son('sfx/swish_01.wav', 0.0, 0.5)
    # mesure 1 : la promesse
    m.transition('flash', b(4))
    m.plan(b(4), b(8), 31.35, cam_toile(2.15, 2.5, b(4), 1, -2, 1100), vitesse=1.2)
    m.karaoke('PEINTE EN DIRECT PAR UN GENTLEMAN DE LONDRES', b(4) + 0.03, b(8) - 0.03, y=230, pas=0.2, or_=('DIRECT', 'GENTLEMAN'))
    # mesures 2-3 : « moi » -> la file
    m.transition('pinceau', b(8))
    m.plan(b(8), b(16), 2.6, [[0, 1.45, 560, 960, 0], [1.05, 1.6, 590, 860, 0], [1.25, 2.15, CARTE[0], CARTE[1] + 70, -2, 'punch'],
                              [2.4, 2.05, CARTE[0], CARTE[1] + 60, 1], [3.1, 1.85, FILE[0], FILE[1] + 20, 0], [b(8), 1.95, FILE[0] + 20, FILE[1] + 30, 1]])
    m.karaoke(f'TU ÉCRIS {MOI} DANS LE CHAT…', b(8) + 0.25, b(12) - 0.04, y=230, pas=0.2, or_=('«MOI»',))
    m.texte('chat', b(8) + 0.42, b(12) + 0.6, y=1140, mot='moi')
    for k in range(3):
        m.son('sfx/atelier/tapote.wav', b(8) + 0.67 + k * 0.11, 0.7)
    m.son('sfx/pop_02.wav', b(8) + 1.15, 0.75)
    m.son('sfx/atelier/harpe.wav', b(8) + 1.2, 0.5)
    m.karaoke("…ET TU REJOINS LA FILE D'ATTENTE.", b(12) + 0.02, b(16) - 0.04, y=230, pas=0.2, or_=('FILE',))
    # mesures 4-5 : il peint
    m.transition('pinceau', b(16))
    m.plan(b(16), b(24), 36.5, cam_toile(2.25, 2.75, b(8), -2, 2, 1105), vitesse=1.7)
    m.karaoke("QUAND C'EST TON TOUR…", b(16) + 0.25, b(20) - 0.04, y=230, pas=0.22)
    m.karaoke('IL PEINT TON PORTRAIT, TOUCHE APRÈS TOUCHE !', b(20) + 0.02, b(24) - 0.04, y=230, pas=0.2, or_=('PORTRAIT',))
    m.parle('couleur-03.mp3', b(21.5))
    for k, t in enumerate((b(17.5), b(18.5), b(19.5), b(22.5))):
        m.son(f'sfx/atelier/pinceau{k % 3 + 1}.wav', t, 0.38)
    # mesure 6 : la signature
    m.transition('flash', b(24))
    m.plan(b(24), b(28), 43.0, [[0, 2.3, TOILE[0], 1150, 0], [0.45, 3.2, SIGNATURE[0], SIGNATURE[1], -3, 'punch'], [b(4), 2.9, SIGNATURE[0], 1260, 2]])
    m.karaoke('IL LE SIGNE À TON NOM…', b(24) + 0.05, b(28) - 0.03, y=230, pas=0.22, or_=('NOM',))
    m.impact(b(24) + 0.47, 490, 1180, 0.7, son=None, couleurs=['#f2c14e', '#fff8ea', '#7a1428'])
    m.son('sfx/atelier/ting.wav', b(24) + 0.45, 0.6)
    m.parle('fin-07.mp3', b(25))
    # mesure 7 : l'envol vers la galerie
    m.plan(b(28), b(32), 12.9, [[0, 2.0, TOILE[0], 1140, 0], [b(4), 1.55, 820, 1060, 2]], vitesse=1.2)
    m.karaoke("…ET L'ACCROCHE DANS LA GALERIE !", b(28) + 0.03, b(32) - 0.04, y=230, pas=0.2, or_=('GALERIE',))
    m.son('sfx/atelier/harpe.wav', b(29), 0.5)
    m.son('sfx/atelier/cadre.wav', b(30.5), 0.6)
    # mesure 8 : le décor change (rideaux)
    m.transition('rideau', b(32))
    m.plan(b(32), b(34), 21.0, [[0, 1.3, 560, 980, 0], [b(2), 1.4, 580, 990, 1]])
    m.transition('rideau', b(34))
    m.plan(b(34), b(36), 99.2, [[0, 1.3, 560, 980, 0], [b(2), 1.45, 580, 990, -1]])
    m.karaoke('TES LIKES CHANGENT MÊME LE DÉCOR !', b(32) + 0.25, b(36) - 0.04, y=230, pas=0.2, or_=('LIKES', 'DÉCOR'))
    # mesure 9 (montée) puis final
    montee(m, 36, ((53.2, -4, TOILE), (63.4, 3, TOILE), (75.0, -3, TOILE), (106.0, 4, TOILE)), ('LE PROCHAIN', "C'EST TOI ?"), fond=('creme', 'or'))
    final(m, 40, 100.6, voix='calme-01.mp3')
    return m


# ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
# V3 « DEVINE LE DESSIN » — le mini-jeu : chrono, révélation, puis les portraits
def v3():
    m = Montage('v3-devine', 'Devine le dessin', ton='G', seed=3, mesures=9)
    b = m.b
    m.pulse = (b(8), b(28))
    # mesures 0-1 : HOOK — le dessin se fait sous tes yeux, chrono 3 s
    m.plan(0, b(4), 79.0, [[0, 2.9, TOILE[0], 1120, -4], [b(4), 2.55, TOILE[0], 1125, 1]], vitesse=2.6)
    m.plan(b(4), b(8), 79.0 + b(4) * 2.6, [[0, 2.55, TOILE[0], 1125, 1], [b(4), 2.4, TOILE[0], 1130, -1]], vitesse=2.3)
    m.texte('slam', -0.08, b(8) - 0.05, lignes=['DEVINE', 'LE DESSIN !'], temps=[-0.08, b(2) - 0.06], y=230, taille=[220, 150], fond=['or', 'creme'], rayons=True)
    m.impact(0.04, 490, 360, 1.1)
    m.impact(b(2) + 0.04, 490, 560, 0.9, son='sfx/sub_hit_02.wav')
    m.texte('chrono', 0.45, 3.5, x=770, y=1330, secondes=3)
    for k in range(3):
        m.son('sfx/tick_01.wav', 0.45 + k, 0.8)
    m.texte('ruban', b(5), b(8) - 0.05, texte='RÉPONDS EN COMMENTAIRE !', y=660, taille=64)
    m.son('sfx/riser_01.wav', 1.6, 0.35)
    # mesure 2 : révélation
    m.transition('flash', b(8))
    m.plan(b(8), b(12), 88.7, [[0, 1.6, 600, 880, 0], [0.5, 2.3, TOILE[0], 1120, -2, 'punch'], [b(4), 2.1, TOILE[0], 1110, 1]])
    m.texte('slam', b(8) + 0.02, b(12) - 0.04, lignes=['UNE CLÉ !'], y=250, taille=230, fond='or', rayons=True)
    m.impact(b(8) + 0.05, 490, 420, 1.3, son='sfx/sub_hit_02.wav', vol=0.9)
    m.son('sfx/atelier/bravo.wav', b(8) + 0.1, 0.5)
    m.parle('fin-01.mp3', b(10))
    # mesure 3 : le jeu
    m.plan(b(12), b(16), 89.6, [[0, 1.5, FILE[0], FILE[1] + 60, 0], [b(4), 1.75, FILE[0], FILE[1] + 40, 1]])
    m.karaoke('SUR MON LIVE, LE PLUS RAPIDE GAGNE DES POINTS !', b(12) + 0.03, b(16) - 0.04, y=1290, taille=84, pas=0.18, or_=('RAPIDE', 'POINTS'))
    # mesures 4-5 : et les portraits
    m.transition('pinceau', b(16))
    m.plan(b(16), b(24), 57.8, cam_toile(2.25, 2.7, b(8), -2, 2, 1105), vitesse=1.8)
    m.karaoke('ET ENTRE DEUX PARTIES…', b(16) + 0.25, b(20) - 0.04, y=230, pas=0.22)
    m.karaoke('IL PEINT VOS PORTRAITS EN DIRECT !', b(20) + 0.02, b(24) - 0.04, y=230, pas=0.2, or_=('PORTRAITS',))
    m.parle('debut-03.mp3', b(17.5))
    for k, t in enumerate((b(19), b(21), b(22.5))):
        m.son(f'sfx/atelier/pinceau{k + 1}.wav', t, 0.38)
    # mesure 6 : écris « moi »
    m.transition('flash', b(24))
    m.plan(b(24), b(28), 98.6, [[0, 1.5, 580, 900, 0], [1.0, 2.0, CARTE[0], CARTE[1] + 60, -2, 'punch'], [b(4), 1.9, CARTE[0], CARTE[1] + 50, 1]])
    m.karaoke(f'ÉCRIS {MOI} ET TU ENTRES DANS LA FILE', b(24) + 0.03, b(28) - 0.04, y=230, pas=0.2, or_=('«MOI»', 'FILE'))
    m.son('sfx/atelier/harpe.wav', b(24) + 0.9, 0.5)
    # mesure 7 (montée) : le dessin, du premier trait au dernier
    montee(m, 28, ((80.0, -4, TOILE), (83.5, 3, TOILE), (86.0, -3, TOILE), (88.8, 4, TOILE)), ('TU AVAIS', 'TROUVÉ ?'), fond=('creme', 'or'))
    final(m, 32, 100.6, voix='calme-03.mp3', surtitre='✦ JEUX & PORTRAITS EN DIRECT ✦', bas='💬 Réponds en commentaire… puis viens jouer en live')
    return m


# ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
# V4 « TES LIKES CHANGENT LONDRES » — le rideau, les trois décors
def v4():
    m = Montage('v4-likes', 'Tes likes changent Londres', ton='Bb', seed=4, mesures=9)
    b = m.b
    m.pulse = (b(4), b(28))
    # mesure 0 : HOOK sur le rideau fermé
    m.plan(0, b(4), 16.9, [[0, 1.35, 540, 900, -3], [b(4), 1.12, 540, 960, 1]])
    m.texte('slam', -0.08, b(4) - 0.04, lignes=['TES LIKES', 'CHANGENT LONDRES !'], temps=[-0.08, b(2) - 0.06], y=260, taille=[210, 130], fond=['or', 'creme'], rayons=True)
    m.impact(0.04, 490, 380, 1.1)
    m.impact(b(2) + 0.04, 490, 600, 1.0, son='sfx/sub_hit_02.wav')
    m.son('sfx/swish_01.wav', 0.0, 0.5)
    # mesure 1 : le rideau s'ouvre (coucher de soleil)
    m.plan(b(4), b(8), 18.8, [[0, 1.15, 540, 980, 0], [b(4), 1.4, 560, 1000, 1]])
    m.son('sfx/atelier/rideau.wav', b(4) + 0.2, 0.7)              # le rideau du tournage s'ouvre à 19,1 s (= 2,2 s ici)
    m.texte('ruban', b(6), b(8) - 0.04, texte='NOUVEAU DÉCOR !', y=520)
    m.son('sfx/atelier/harpe.wav', b(6), 0.5)
    m.parle('feu-01.mp3', b(6) + 0.2)
    # mesures 2-3 : coucher de soleil, il peint
    m.transition('pinceau', b(8))
    m.plan(b(8), b(16), 22.0, [[0, 1.5, 330, 900, -1], [b(8), 1.95, TOILE[0], 1120, 2]], vitesse=1.4)
    m.karaoke('COUCHER DE SOLEIL SUR TOWER BRIDGE…', b(8) + 0.25, b(12) - 0.04, y=230, pas=0.2, or_=('TOWER', 'BRIDGE'))
    m.karaoke('…PENDANT QUE LE GENTLEMAN PEINT VOS PORTRAITS', b(12) + 0.02, b(16) - 0.04, y=230, pas=0.18, or_=('PORTRAITS',))
    # mesure 4 : rideau -> neige
    m.transition('rideau', b(16))
    m.plan(b(16), b(20), 98.6, [[0, 1.25, 560, 1000, 0], [b(4), 1.5, 600, 980, 1]])
    m.karaoke('ENCORE DES LIKES ? IL NEIGE SUR BIG BEN !', b(16) + 0.3, b(20) - 0.04, y=230, pas=0.2, or_=('LIKES', 'NEIGE'))
    m.parle('feu-03.mp3', b(17))
    # mesures 5-6 : portrait sous la neige
    m.transition('flash', b(20))
    m.plan(b(20), b(28), 100.0, cam_toile(2.2, 2.7, b(8), -2, 2, 1105), vitesse=1.6)
    m.karaoke('CHAQUE LIKE FAIT AVANCER LE DÉCOR…', b(20) + 0.03, b(24) - 0.04, y=230, pas=0.2, or_=('LIKE', 'DÉCOR'))
    m.karaoke(f'…ET CHAQUE {MOI} DEVIENT UN PORTRAIT !', b(24) + 0.02, b(28) - 0.04, y=230, pas=0.2, or_=('«MOI»', 'PORTRAIT'))
    for k, t in enumerate((b(21), b(23), b(25), b(26.5))):
        m.son(f'sfx/atelier/pinceau{k % 3 + 1}.wav', t, 0.38)
    # mesure 7 (montée) : les trois décors
    montee(m, 28, ((3.0, -3, (540, 980)), (30.0, 3, (540, 980)), (104.0, -3, (540, 980)), (21.0, 3, (540, 980))), ('CHAQUE LIKE', 'COMPTE !'))
    final(m, 32, 100.6, voix='calme-08.mp3', surtitre='✦ LONDRES CHANGE AVEC TES LIKES ✦')
    return m


# V3 « Devine le dessin » : retirée le 30/11 (le mini-jeu n'existe plus dans le live : ne pas la publier).
VIDEOS = {'v1': v1, 'v2': v2, 'v4': v4}


def fabriquer(m, stills=None):
    os.makedirs(OUT, exist_ok=True)
    wav = os.path.join(PUB, f'musique-{m.id}.wav')
    sh([sys.executable, os.path.join(ROOT, 'tools', 'musique_promo.py'), wav, '--duree', str(m.duree), '--bpm', str(m.bpm), '--ton', m.ton, '--seed', str(m.seed)])
    info = json.load(open(wav.rsplit('.', 1)[0] + '.json'))
    m.duree = math.floor(info['duree'] * FPS) / FPS
    props = m.props(f'promo/musique-{m.id}.wav')
    pj = os.path.join(OUT, f'{m.id}.props.json')
    json.dump(props, open(pj, 'w'), ensure_ascii=False, indent=1)
    env = dict(os.environ, CHROMIUM_PATH=CHROMIUM)
    if stills:
        for t in stills:
            sh(['npx', 'remotion', 'still', 'src/index.ts', 'PromoAtelier', os.path.join(OUT, f'{m.id}-{t:05.2f}.png'), f'--props={pj}',
                f'--frame={int(round(t * FPS))}', '--log=error'], cwd=REM, env=env)
        return
    brut = os.path.join(OUT, f'{m.id}-brut.mp4')
    sh(['npx', 'remotion', 'render', 'src/index.ts', 'PromoAtelier', brut, f'--props={pj}', '--concurrency=3', '--crf=16', '--log=error'], cwd=REM, env=env)
    final = os.path.join(OUT, f'{m.id}.mp4')
    sh(['bash', os.path.join(ROOT, 'tools', 'finish.sh'), brut, final])
    ev = os.path.join(OUT, f'{m.id}.events.json')
    json.dump([{'start': t} for t in sorted(m.evenements)], open(ev, 'w'))
    r = subprocess.run([sys.executable, os.path.join(ROOT, 'tools', 'qc_check.py'), final, '--fps', '60', '--events', ev], capture_output=True, text=True)
    print(r.stdout)
    open(os.path.join(OUT, f'{m.id}.qc.txt'), 'w').write(r.stdout)
    if r.returncode:
        sys.exit(f'QC en échec : {final}')


def main():
    p = argparse.ArgumentParser()
    p.add_argument('videos', nargs='*')
    p.add_argument('--stills', help='instants (s) séparés par des virgules : images de contrôle au lieu de la vidéo')
    a = p.parse_args()
    preparer()
    for k in a.videos or list(VIDEOS):
        m = VIDEOS[k]()
        print(f'== {k} « {m.titre} »')
        fabriquer(m, [float(x) for x in a.stills.split(',')] if a.stills else None)


if __name__ == '__main__':
    main()
