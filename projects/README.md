# Projets

Un dossier par vidéo : `projects/<slug>/plan.json` (écrit à partir du prompt, voir skill
`prompt-to-video`). Les rendus (`renders/`) ne sont pas versionnés ; seul le plan l'est, ce qui
permet de régénérer la vidéo à l'identique (`seed` musique/SFX fixés).

```bash
python3 tools/make_video.py projects/<slug>/plan.json --out renders/ --preview  # aperçu 30 fps
python3 tools/make_video.py projects/<slug>/plan.json --out renders/            # final 60 fps
```

Style **Clarity White** (fond blanc, ref09) : même principe avec `tools/clarity_build.py`
(exemple : `projects/clarity-focus/plan.json`, skill `clarity-explainer`).
