# artifixer_vs_difix_058

Alpamayo 058bf960 front camera on the recorded path, labels 101 (left column) and 163 (right column), 720x270 per picture.

- `artifixer_vs_difix_058.jpg`: one caption band 32 px at the top. Size 1440x1112.
- `artifixer_vs_difix_058_clean.jpg`: no band, no text. Size 1440x1080.

Top band text: "GT / finetune v2 / Difix3D+ / ArtiFixer"

| row | label | note | picture y (band version) | picture y (clean version) |
|---|---|---|---|---|
| 1 | GT | real front photo | 32-301 | 0-269 |
| 2 | finetune v2 | STORM fine-tune v2, drive PSNR 19.38 | 302-571 | 270-539 |
| 3 | Difix3D+ | nvidia/difix_ref bf16 720x272, 1 reference photo, PSNR 19.96, 141 ms/frame | 572-841 | 540-809 |
| 4 | ArtiFixer | ArtiFixer 1.3B bf16, 12 reference photos, PSNR 19.11, 112 ms/frame | 842-1111 | 810-1079 |
