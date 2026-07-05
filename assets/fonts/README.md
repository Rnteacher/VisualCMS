# Server PDF fonts (F5 / Milestone 2)

The form-submission PDF route (`/admin/forms/submissions/[id]/pdf`) renders with **pdfmake** on the server.

## Hebrew rendering — one owner-supplied file

pdfmake's bundled font (Roboto) has **no Hebrew glyphs**. To render Hebrew correctly, drop a Hebrew TTF here:

```
assets/fonts/Hebrew.ttf
```

Recommended (free, OFL-licensed — redistribution-safe):

- **Noto Sans Hebrew** — https://fonts.google.com/noto/specimen/Noto+Sans+Hebrew
- **Open Sans Hebrew** / **Heebo** / **Rubik** are also fine.

Download the regular-weight `.ttf`, rename it to `Hebrew.ttf`, and place it at the path above. The route
(`submission-pdf-render.ts`) detects it automatically (`hasHebrewFont()`) and switches the PDF's default font
to it. **No code change needed.** Until then the pipeline still produces a valid PDF (Latin/numbers correct;
Hebrew shows as tofu).

> Not committed here because font binaries carry their own license and bloat the repo. Add it locally / in the
> deploy image. (For serverless/Vercel, ensure `assets/fonts/Hebrew.ttf` and `node_modules/pdfmake/fonts/**`
> are included in the function bundle — a P1/deployment concern.)

## Note on RTL/bidi

pdfmake right-aligns the document, which renders pure-Hebrew strings correctly with a Hebrew font. Mixed
Hebrew+Latin/number runs may need per-string bidi handling — revisit if real submissions show ordering issues.
