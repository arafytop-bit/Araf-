# Project inputs (not committed)

Your own project files live here and stay out of git, because the repository is public and a script is unreleased
work:

| File | What it holds |
|---|---|
| `project.json` | Your takes in script order, the transcript path, `cold_open_last_sentence`, `pause_trimming` |
| `transcript.txt` | Your exact script. `[Mid-roll ask]` / `[Back to the story]` lines are section markers |
| `beats.py` | Creative direction: scene, characters, props and on-screen elements per run of sentences |

`beats_example.py` shows the format on a made-up three-beat script. `template/README.md` documents the whole
vocabulary. `p03_plan.py` writes the generated plan to `render/src/data/edit_plan.json`; the committed copy of
that file is only a placeholder so the Remotion project builds on a fresh clone.
