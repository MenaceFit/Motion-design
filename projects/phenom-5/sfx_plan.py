"""SFX « 5 € / 80 € le Phenom Élite » — sons synthétisés (tools/sfx_synth.py + soft_sfx.py, copiés dans audio/sfx et audio/soft).
Fonctions : impact prix 5 € frame 0, tampon VENDU 80 € (sub_hit), ×16, swoosh des cuts, pop des chips, tock doux à chaque zone de loupe,
+75 € (shimmer + cloche), rappel 2,50 € (pop), CTA (blip + cloche)."""
import json, os
A = os.path.abspath("projects/phenom-5/audio"); X, S = f"{A}/sfx", f"{A}/soft"
ev = []
def a(src, at, vol): ev.append({"src": src, "at": round(at, 3), "volume": vol})
a(f"{X}/whoosh_in_01.wav", 0.0, 0.3); a(f"{X}/sub_hit_01.wav", 0.12, 0.55); a(f"{S}/count_soft.wav", 0.12, 0.3)
a(f"{X}/swish_01.wav", 0.15, 0.2); a(f"{X}/pop_01.wav", 0.3, 0.3)
a(f"{X}/sub_hit_02.wav", 1.36, 0.5); a(f"{X}/click_02.wav", 1.36, 0.3); a(f"{S}/count_last.wav", 1.36, 0.3)
a(f"{X}/pop_02.wav", 1.9, 0.35); a(f"{X}/pop_01.wav", 3.10, 0.3)
for c in [4.30, 8.94, 12.98, 19.12, 24.14]: a(f"{X}/whoosh_out_01.wav", c - 0.1, 0.35)
a(f"{X}/pop_01.wav", 4.8, 0.3); a(f"{X}/swish_02.wav", 6.08, 0.2); a(f"{X}/pop_02.wav", 6.46, 0.35); a(f"{X}/blip_up_01.wav", 6.5, 0.2)
a(f"{X}/pop_01.wav", 7.20, 0.3); a(f"{X}/pop_02.wav", 7.92, 0.3)
a(f"{X}/sub_hit_02.wav", 8.94, 0.25); a(f"{X}/pop_01.wav", 10.40, 0.3); a(f"{X}/typewriter_01.wav", 11.06, 0.15)
a(f"{X}/swish_01.wav", 11.06, 0.25); a(f"{X}/blip_down_01.wav", 11.3, 0.2); a(f"{X}/pop_02.wav", 12.14, 0.3); a(f"{X}/swish_02.wav", 12.14, 0.25); a(f"{X}/blip_up_02.wav", 12.5, 0.2)
a(f"{X}/typewriter_02.wav", 12.98, 0.15); a(f"{X}/whoosh_in_02.wav", 13.2, 0.2)
for z in [14.20, 15.36, 16.52]: a(f"{X}/swish_02.wav", z - 0.35, 0.2); a(f"{S}/count_soft.wav", z, 0.35); a(f"{X}/click_01.wav", z, 0.25)
a(f"{X}/shimmer_01.wav", 18.08, 0.35); a(f"{X}/pop_01.wav", 18.08, 0.3)
a(f"{X}/typewriter_01.wav", 19.12, 0.15); a(f"{X}/riser_01.wav", 17.6, 0.12)
a(f"{X}/sub_hit_01.wav", 19.58, 0.5); a(f"{X}/shimmer_02.wav", 19.58, 0.35); a(f"{S}/reveal_bell.wav", 19.62, 0.35)
a(f"{X}/pop_02.wav", 20.46, 0.3); a(f"{X}/pop_01.wav", 21.56, 0.3); a(f"{X}/swish_01.wav", 22.52, 0.25); a(f"{X}/pop_02.wav", 22.67, 0.3)
a(f"{X}/typewriter_02.wav", 24.14, 0.15); a(f"{X}/blip_up_02.wav", 25.56, 0.3); a(f"{X}/pop_01.wav", 25.56, 0.3)
a(f"{X}/pop_02.wav", 26.68, 0.3); a(f"{S}/reveal_bell.wav", 26.74, 0.3)
miss = [e["src"] for e in ev if not os.path.exists(e["src"])]; assert not miss, miss
json.dump(ev, open(f"{A}/sfx.json", "w"), indent=1); print(len(ev), "SFX")
