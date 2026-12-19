"""SFX « 2,50 € le Phenom Élite » — sons 100 % synthétisés (tools/sfx_synth.py + tools/soft_sfx.py, générés dans audio/sfx et audio/soft).
Fonctions : impact du prix frame 0, ticks du compteur « REVENDU ??? », swoosh des cuts, pop des chips, tock doux à chaque zone de loupe,
tampon VENDU (sub_hit), +75 € (shimmer + cloche), CTA (blip + cloche)."""
import json, os
A = os.path.abspath("projects/phenom-250/audio"); X, S = f"{A}/sfx", f"{A}/soft"
ev = []
def a(src, at, vol): ev.append({"src": src, "at": round(at, 3), "volume": vol})
a(f"{X}/whoosh_in_01.wav", 0.0, 0.3); a(f"{X}/sub_hit_01.wav", 0.12, 0.55); a(f"{S}/count_last.wav", 0.12, 0.3)
a(f"{X}/pop_01.wav", 0.45, 0.3)
for k in range(10): a(f"{X}/tick_0{1 + k % 2}.wav", 0.6 + k * 0.16, 0.12)
a(f"{X}/swish_01.wav", 1.40, 0.25); a(f"{X}/pop_02.wav", 1.66, 0.25)
for c in [2.92, 9.46, 14.66, 19.48]: a(f"{X}/whoosh_out_01.wav", c - 0.1, 0.35)
a(f"{X}/sub_hit_02.wav", 2.92, 0.3); a(f"{X}/pop_01.wav", 3.17, 0.3)
a(f"{X}/pop_02.wav", 4.66, 0.3); a(f"{X}/typewriter_01.wav", 5.32, 0.15); a(f"{X}/pop_01.wav", 6.10, 0.35)
a(f"{X}/swish_02.wav", 7.16, 0.25); a(f"{X}/blip_down_01.wav", 7.4, 0.2)
a(f"{X}/swish_01.wav", 8.14, 0.25); a(f"{X}/blip_up_01.wav", 8.5, 0.22); a(f"{X}/pop_02.wav", 8.62, 0.3)
a(f"{X}/typewriter_02.wav", 9.46, 0.15); a(f"{X}/whoosh_in_02.wav", 9.7, 0.2)
for z in [10.66, 11.72, 12.98]: a(f"{X}/swish_02.wav", z - 0.35, 0.2); a(f"{S}/count_soft.wav", z, 0.35); a(f"{X}/click_01.wav", z, 0.25)
a(f"{X}/shimmer_01.wav", 14.02, 0.35); a(f"{X}/pop_01.wav", 14.02, 0.3)
a(f"{X}/whoosh_in_01.wav", 14.7, 0.3); a(f"{X}/sub_hit_01.wav", 15.5, 0.5); a(f"{X}/click_02.wav", 15.5, 0.3)
a(f"{X}/pop_02.wav", 17.10, 0.3); a(f"{X}/pop_01.wav", 17.75, 0.25); a(f"{X}/pop_02.wav", 17.9, 0.25)
a(f"{X}/riser_01.wav", 16.36, 0.18); a(f"{X}/sub_hit_02.wav", 18.36, 0.45); a(f"{X}/shimmer_02.wav", 18.36, 0.35); a(f"{S}/reveal_bell.wav", 18.4, 0.35)
a(f"{X}/typewriter_01.wav", 19.48, 0.15); a(f"{X}/blip_up_02.wav", 20.44, 0.3); a(f"{X}/pop_01.wav", 20.44, 0.3)
a(f"{X}/pop_02.wav", 21.64, 0.3); a(f"{S}/reveal_bell.wav", 21.7, 0.3)
miss = [e["src"] for e in ev if not os.path.exists(e["src"])]; assert not miss, miss
json.dump(ev, open(f"{A}/sfx.json", "w"), indent=1); print(len(ev), "SFX")
