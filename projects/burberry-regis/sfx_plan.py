"""SFX « 70 € ou 300 € ? » — boîtes de prix (pop/impact), tampon « même modèle », étiquette qui tombe, plan secret, compteur Vestiaire,
mur de running (swoosh + impact par carte), CTA."""
import json, os
L = os.path.abspath("templates/remotion-kinetic/public/sfxlib"); S = os.path.abspath("projects/trail-legit-check/audio/soft")
Z, UI, J = f"{L}/zzfx", f"{L}/uisfx/cinematic", f"{L}/jsfxr"
ev = []
def a(src, at, vol): ev.append({"src": src, "at": round(at, 3), "volume": vol})
a(f"{Z}/pop.wav", 0.0, 0.35); a(f"{S}/count_soft.wav", 0.0, 0.3)
a(f"{Z}/impact.wav", 1.56, 0.4); a(f"{S}/count_last.wav", 1.56, 0.35); a(f"{Z}/rise.wav", 1.7, 0.15)
a(f"{Z}/impact.wav", 2.72, 0.35); a(f"{Z}/pop.wav", 3.4, 0.3)
for k in [4.48, 8.7, 11.52, 18.34]: a(f"{Z}/swoosh.wav", k - 0.1, 0.35); a(f"{UI}/typing.wav", k, 0.18)
a(f"{Z}/swoosh.wav", 5.25, 0.25); a(f"{Z}/impact.wav", 5.5, 0.4); a(f"{S}/reveal_bell.wav", 5.5, 0.4)
a(f"{Z}/pop.wav", 6.82, 0.3); a(f"{UI}/success.wav", 7.94, 0.35)
a(f"{Z}/swoosh.wav", 8.75, 0.3)
for k in range(8): a(f"{Z}/tick.wav", 9.9 + k * 0.06, 0.2)
a(f"{S}/reveal_bell.wav", 10.3, 0.5); a(f"{Z}/impact.wav", 10.3, 0.4); a(f"{Z}/sparkle.wav", 10.35, 0.3); a(f"{UI}/level-up.wav", 10.45, 0.3)
a(f"{Z}/pop.wav", 11.72, 0.3); a(f"{Z}/pop.wav", 12.64, 0.3); a(f"{Z}/impact.wav", 12.94, 0.3)
for k in [14.14, 14.78, 15.6, 16.36]: a(f"{Z}/swoosh.wav", k, 0.22); a(f"{Z}/impact.wav", k + 0.25, 0.25)
for k in [14.14, 14.78, 15.6, 16.36]: a(f"{Z}/impact.wav", k + 0.3, 0.3)  # tampons « TOUCHÉ »
a(f"{Z}/impact.wav", 10.3, 0.3)  # tampon 336 €
a(f"{UI}/check.wav", 17.22, 0.4); a(f"{Z}/sparkle.wav", 17.25, 0.3)
a(f"{Z}/pop.wav", 18.96, 0.35); a(f"{S}/reveal_bell.wav", 19.62, 0.45); a(f"{Z}/pop.wav", 19.62, 0.3)
miss = [e["src"] for e in ev if not os.path.exists(e["src"])]; assert not miss, miss
json.dump(ev, open("projects/burberry-regis/audio/sfx.json", "w"), indent=1); print(len(ev), "SFX")
