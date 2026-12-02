"""SFX « mes personal shoppers » — 60 € dès la frame 0 (impact), slam des 2 captures WeChat (swoosh + impact), 50 €/u,
chip shoppers (notification), étapes du schéma (pop), CTA (unlock + cloche)."""
import json, os
L = os.path.abspath("templates/remotion-kinetic/public/sfxlib"); S = os.path.abspath("projects/trail-legit-check/audio/soft")
Z, UI, J = f"{L}/zzfx", f"{L}/uisfx/cinematic", f"{L}/jsfxr"
ev = []
def a(src, at, vol): ev.append({"src": src, "at": round(at, 3), "volume": vol})
a(f"{Z}/impact.wav", 0.08, 0.45); a(f"{S}/count_last.wav", 0.08, 0.3); a(f"{Z}/swoosh.wav", 0.0, 0.25)
for k in range(2): a(f"{Z}/swoosh.wav", 0.2 + k * 0.15, 0.25); a(f"{Z}/impact.wav", 0.45 + k * 0.15, 0.25)
a(f"{Z}/pop.wav", 1.02, 0.25); a(f"{Z}/impact.wav", 1.74, 0.35); a(f"{S}/count_soft.wav", 1.74, 0.3)
a(f"{Z}/pop.wav", 3.12, 0.25); a(f"{Z}/swoosh.wav", 3.35, 0.2); a(f"{Z}/impact.wav", 3.6, 0.4); a(f"{S}/count_last.wav", 3.6, 0.3); a(f"{Z}/pop.wav", 3.7, 0.25)
a(f"{UI}/notification.wav", 5.16, 0.45); a(f"{Z}/impact.wav", 5.2, 0.3)
for k in [6.28, 11.92, 13.74]: a(f"{Z}/swoosh.wav", k - 0.1, 0.35); a(f"{UI}/typing.wav", k, 0.18)
for k in [7.56, 8.12, 9.58, 10.98]: a(f"{Z}/swoosh.wav", k, 0.2); a(f"{Z}/pop.wav", k + 0.2, 0.3)
a(f"{UI}/success.wav", 11.2, 0.3)
a(f"{Z}/pop.wav", 12.07, 0.3); a(f"{Z}/pop.wav", 12.19, 0.3); a(f"{UI}/notification.wav", 12.92, 0.4)
a(f"{UI}/unlock.wav", 14.6, 0.4); a(f"{Z}/pop.wav", 14.66, 0.3); a(f"{S}/reveal_bell.wav", 15.54, 0.45); a(f"{Z}/pop.wav", 15.54, 0.3)
miss = [e["src"] for e in ev if not os.path.exists(e["src"])]; assert not miss, miss
json.dump(ev, open("projects/shoppers/audio/sfx.json", "w"), indent=1); print(len(ev), "SFX")
