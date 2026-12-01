# drive_33a03a15_on_ft50_ft229_difixplus

Alpamayo 33a03a15 front camera on the recorded path; PSNR (non-input 160 frames, sky/ego excluded) {'old': 19.69, 'new': 21.21, 'new_difix': 21.51, 'labels_scored': 160}. 199 frames, 10 fps, each picture 720x270.

- `drive_33a03a15_on_ft50_ft229_difixplus.mp4`: one caption band 32 px at the very top (row order only), pictures below untouched. Size 720x1112.
- `drive_33a03a15_on_ft50_ft229_difixplus_clean.mp4`: pictures only, no band, no text. Size 720x1080.

Top band text: "GT / finetune 50 / finetune 229 / finetune 229 + Difix3D+"

| row | label | note | picture y (band version) | picture y (clean version) |
|---|---|---|---|---|
| 1 | GT | real front photo | 32-301 | 0-269 |
| 2 | finetune 50 | STORM fine-tune 1 (50 clips, no masks) | 302-571 | 270-539 |
| 3 | finetune 229 | STORM fine-tune 2 = v1 (229 clips, lens/ego/sky masks) | 572-841 | 540-809 |
| 4 | finetune 229 + Difix3D+ | Difix3D+ (nvidia/difix_ref, 1024x384, 1 step, 1 reference), 292-300 ms/frame | 842-1111 | 810-1079 |

remove the band: `ffmpeg -i drive_33a03a15_on_ft50_ft229_difixplus.mp4 -vf crop=720:1080:0:32 out.mp4` (= the clean version)
picture k (1-based) from the band version: `ffmpeg -i drive_33a03a15_on_ft50_ft229_difixplus.mp4 -vf crop=720:270:0:32+(k-1)*270 out.mp4`

GitHub: band version https://github.com/user-attachments/assets/c3655125-9f4d-4613-befe-98957097b4f8
