"""SFX « Division à 60 € sur WeChat » — étiquette 60 € (chute + impact), bulle WeChat (pop + notification), chips, tampon seconde main,
jauges (ticks), compteur 180 €, tampon bénef (cloche + pièces), cadenas (lock), CTA."""
import json, os
L = os.path.abspath("templates/remotion-kinetic/public/sfxlib"); S = os.path.abspath("projects/trail-legit-check/audio/soft")
Z, UI, J = f"{L}/zzfx", f"{L}/uisfx/cinematic", f"{L}/jsfxr"
ev = []
def a(src, at, vol): ev.append({"src": src, "at": round(at, 3), "volume": vol})
a(f"{UI}/notification.wav", 0.0, 0.4); a(f"{Z}/pop.wav", 0.02, 0.25)
a(f"{Z}/swoosh.wav", 0.78, 0.2); a(f"{Z}/impact.wav", 2.06, 0.4); a(f"{S}/count_last.wav", 2.06, 0.35)
a(f"{Z}/impact.wav", 0.08, 0.45); a(f"{S}/count_last.wav", 0.08, 0.3)  # 60 € dès la frame 0
a(f"{Z}/swoosh.wav", 3.18, 0.35); a(f"{Z}/impact.wav", 3.42, 0.35)  # slam capture WeChat
a(f"{Z}/pop.wav", 2.16, 0.3)  # chip revente 180 €
for k in [4.9, 7.1, 12.56, 16.82, 18.82]: a(f"{Z}/swoosh.wav", k - 0.1, 0.35); a(f"{UI}/typing.wav", k, 0.18)
a(f"{UI}/notification.wav", 5.2, 0.35); a(f"{Z}/pop.wav", 5.5, 0.3); a(f"{Z}/pop.wav", 6.14, 0.3); a(f"{Z}/pop.wav", 6.44, 0.3)
a(f"{Z}/pop.wav", 7.84, 0.3); a(f"{Z}/swoosh.wav", 8.0, 0.2)
a(f"{Z}/impact.wav", 9.7, 0.35)
for k in range(3): a(f"{Z}/tick.wav", 10.62 + k * 0.07, 0.2)
a(f"{Z}/error.wav", 10.85, 0.15); a(f"{Z}/pop.wav", 11.86, 0.3); a(f"{S}/count_soft.wav", 11.9, 0.25)
for k in range(12): a(f"{Z}/tick.wav", 13.06 + k * 0.05, 0.2)
for k in range(8): a(f"{Z}/tick.wav", 13.88 + k * 0.06, 0.18)
a(f"{S}/reveal_bell.wav", 14.18, 0.45); a(f"{UI}/success.wav", 14.25, 0.3)
a(f"{Z}/impact.wav", 15.32, 0.4); a(f"{UI}/level-up.wav", 15.4, 0.35); a(f"{Z}/sparkle.wav", 15.35, 0.3)
for k in range(7): a(f"{J}/pickupCoin_2.wav", 15.4 + k * 0.16, 0.14)
a(f"{Z}/pop.wav", 17.02, 0.25); a(f"{UI}/unlock.wav", 18.28, 0.4); a(f"{Z}/impact.wav", 18.3, 0.3); a(f"{Z}/error.wav", 18.38, 0.18)
a(f"{Z}/pop.wav", 19.23, 0.35); a(f"{S}/reveal_bell.wav", 19.98, 0.45); a(f"{Z}/pop.wav", 19.98, 0.3)
miss = [e["src"] for e in ev if not os.path.exists(e["src"])]; assert not miss, miss
json.dump(ev, open("projects/wechat-division/audio/sfx.json", "w"), indent=1); print(len(ev), "SFX")
