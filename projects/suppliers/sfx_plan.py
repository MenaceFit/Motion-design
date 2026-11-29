"""SFX « fournisseurs à l'étranger » — étiquettes de prix qui tombent (impact + cloche douce), cuts (swoosh), avion, cartons,
jauges (ticks), punchline « babies » (sparkle + level-up), cadenas (lock), CTA."""
import json, os
L = os.path.abspath("templates/remotion-kinetic/public/sfxlib"); S = os.path.abspath("projects/trail-legit-check/audio/soft")
Z, UI, J = f"{L}/zzfx", f"{L}/uisfx/cinematic", f"{L}/jsfxr"
ev = []
def a(src, at, vol): ev.append({"src": src, "at": round(at, 3), "volume": vol})
T = dict(p12=0.98, tf=1.96, p10=2.72, expl=3.68, fourn=5.37, etr=6.05, lot=7.75, labas=8.41, valeur=10.61, chez=11.23, bas=13.23,
         nous=14.37, outil=15.19, babies=16.61, classe=17.55, four=18.4, ici=19.88, grp=20.46, priv=20.96, bio=21.72)
a(f"{Z}/pop.wav", 0.0, 0.3); a(f"{UI}/typing.wav", 0.02, 0.15)
for k in ["p12", "p10"]:
    a(f"{Z}/swoosh.wav", T[k], 0.25); a(f"{Z}/impact.wav", T[k] + 0.25, 0.4); a(f"{S}/count_last.wav", T[k] + 0.25, 0.35)
a(f"{Z}/swoosh.wav", T["tf"], 0.35)
for k in ["expl", "fourn", "labas", "chez", "nous", "four", "grp"]: a(f"{Z}/swoosh.wav", T[k] - 0.1, 0.35)
for k in ["expl", "fourn", "labas", "chez", "four"]: a(f"{UI}/typing.wav", T[k], 0.18)
a(f"{Z}/pop.wav", T["expl"] + 0.35, 0.3)
a(f"{Z}/pop.wav", T["etr"], 0.35); a(f"{Z}/rise.wav", T["etr"] + 0.2, 0.2)
a(f"{UI}/success.wav", T["lot"], 0.3)
for k in range(5): a(f"{Z}/impact.wav", T["lot"] + 0.4 + k * 0.08, 0.15)
for k in range(3): a(f"{Z}/tick.wav", T["labas"] + 0.4 + k * 0.07, 0.2)
a(f"{Z}/error.wav", T["labas"] + 0.6, 0.15)
for k in range(12): a(f"{Z}/tick.wav", T["labas"] + 1.4 + k * 0.05, 0.2)
a(f"{UI}/level-up.wav", T["labas"] + 2.0, 0.3); a(f"{Z}/pop.wav", T["valeur"], 0.35)
a(f"{Z}/pop.wav", T["bas"], 0.3); a(f"{S}/count_soft.wav", T["bas"] + 0.3, 0.3)
a(f"{S}/reveal_bell.wav", T["nous"], 0.5); a(f"{Z}/sparkle.wav", T["nous"] + 0.05, 0.3)
a(f"{UI}/check.wav", T["outil"], 0.4)
a(f"{Z}/impact.wav", T["babies"], 0.35); a(f"{Z}/sparkle.wav", T["babies"], 0.4); a(f"{UI}/level-up.wav", T["babies"] + 0.25, 0.35)
for k in range(5): a(f"{J}/pickupCoin_2.wav", T["babies"] + 0.3 + k * 0.2, 0.1)
a(f"{Z}/pop.wav", T["four"] + 0.3, 0.3); a(f"{UI}/unlock.wav", T["ici"], 0.4); a(f"{Z}/impact.wav", T["ici"] + 0.1, 0.35); a(f"{Z}/error.wav", T["ici"] + 0.1, 0.18)
a(f"{Z}/pop.wav", T["priv"] - 0.15, 0.35); a(f"{S}/reveal_bell.wav", T["bio"], 0.45); a(f"{Z}/pop.wav", T["bio"], 0.3)
miss = [e["src"] for e in ev if not os.path.exists(e["src"])]; assert not miss, miss
json.dump(ev, open("projects/suppliers/audio/sfx.json", "w"), indent=1); print(len(ev), "SFX")
