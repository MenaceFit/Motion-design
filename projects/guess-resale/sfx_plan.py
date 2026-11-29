"""SFX « Devine la revente » — roulette (tick doux par cran, même décélération que GuessResale.tsx), révélation (cloche + impact),
prix payé (pop), cuts (swoosh), pièce 4 (heartbeat + pièces), récap (compteur), CTA (notification, unlock, cloche)."""
import json, os, math
L = os.path.abspath("templates/remotion-kinetic/public/sfxlib"); S = os.path.abspath("projects/trail-legit-check/audio/soft")
Z, UI, J = f"{L}/zzfx", f"{L}/uisfx/cinematic", f"{L}/jsfxr"
ev = []
def a(src, at, vol): ev.append({"src": src, "at": round(at, 3), "volume": vol})
ITEMS = [(0, 0.5, 1.6, 3.86), (4.98, 5.76, 6.78, 8.15), (9.22, 10.87, 10.95, 12.22), (13.3, 14.84, 15.0, 18.61)]
STEPS = 22
for i, (cin, paid, spin, land) in enumerate(ITEMS):
    if i: a(f"{Z}/swoosh.wav", cin - 0.08, 0.35)
    a(f"{Z}/pop.wav", paid, 0.35)                                           # prix payé
    for k in range(STEPS):                                                  # crans de roulette
        at = spin + (land - spin) * (1 - math.sqrt(1 - k / STEPS))
        a(f"{S}/count_soft.wav", at, 0.10 + 0.12 * k / STEPS)
    a(f"{S}/reveal_bell.wav", land, 0.5); a(f"{Z}/impact.wav", land, 0.35); a(f"{Z}/sparkle.wav", land + 0.05, 0.3)
    a(f"{UI}/success.wav", land + 0.12, 0.3)                                # chip bénéfice
a(f"{Z}/pop.wav", 0.0, 0.3); a(f"{Z}/rise.wav", 0.05, 0.18)                 # frame 0 : hook
a(f"{Z}/error.wav", 16.06, 0.22)                                            # « personne ne trouve »
for k in range(4): a(f"{S}/heartbeat.wav", 16.4 + k * 0.55, 0.45)
for k in range(7): a(f"{J}/pickupCoin_2.wav", 18.7 + k * 0.15, 0.15)
a(f"{Z}/swoosh.wav", 19.62, 0.4); a(f"{UI}/typing.wav", 19.7, 0.2)
for at in [19.8, 19.9, 20.0, 20.1]: a(f"{Z}/pop.wav", at, 0.22)
for k in range(6): a(f"{Z}/tick.wav", 20.31 + k * 0.09, 0.18)
for k in range(8): a(f"{Z}/tick.wav", 21.75 + k * 0.09, 0.2)
a(f"{S}/reveal_bell.wav", 21.75, 0.5); a(f"{UI}/level-up.wav", 22.4, 0.35); a(f"{Z}/pop.wav", 22.65, 0.3)
for k in range(6): a(f"{J}/pickupCoin_2.wav", 21.8 + k * 0.18, 0.14)
a(f"{Z}/swoosh.wav", 22.97, 0.4); a(f"{UI}/typing.wav", 23.05, 0.2)
a(f"{UI}/notification.wav", 24.07, 0.5)
a(f"{Z}/swoosh.wav", 25.14, 0.4); a(f"{UI}/typing.wav", 25.22, 0.2)
a(f"{UI}/unlock.wav", 27.41, 0.45); a(f"{S}/reveal_bell.wav", 28.15, 0.45); a(f"{Z}/pop.wav", 28.15, 0.3)
miss = [e["src"] for e in ev if not os.path.exists(e["src"])]; assert not miss, miss
json.dump(ev, open("projects/guess-resale/audio/sfx.json", "w"), indent=1); print(len(ev), "SFX")
