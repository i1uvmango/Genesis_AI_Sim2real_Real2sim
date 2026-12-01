# novel_left_heldout_058bf960

Alpamayo 058bf960, left camera with STORM's left-camera inputs removed (novel direction with ground truth). 199 frames, 10 fps, each picture 720x270.

- `novel_left_heldout_058bf960.mp4`: one caption band 32 px at the very top (row order only), pictures below untouched. Size 720x1112.
- `novel_left_heldout_058bf960_clean.mp4`: pictures only, no band, no text. Size 720x1080.

Top band text: "GT / finetune v2 / Difix3D+ / ArtiFixer"

| row | label | note | picture y (band version) | picture y (clean version) |
|---|---|---|---|---|
| 1 | GT | real left photo | 32-301 | 0-269 |
| 2 | finetune v2 | STORM fine-tune v2, left inputs removed, PSNR 9.89 | 302-571 | 270-539 |
| 3 | Difix3D+ | bf16 720x272, 1 reference photo (front), PSNR 10.55, 140 ms/frame | 572-841 | 540-809 |
| 4 | ArtiFixer | 1.3B bf16, 12 reference photos (front), PSNR 10.76, 119 ms/frame | 842-1111 | 810-1079 |

remove the band: `ffmpeg -i novel_left_heldout_058bf960.mp4 -vf crop=720:1080:0:32 out.mp4` (= the clean version)
picture k (1-based) from the band version: `ffmpeg -i novel_left_heldout_058bf960.mp4 -vf crop=720:270:0:32+(k-1)*270 out.mp4`

GitHub: band version https://github.com/user-attachments/assets/330aa368-4d80-4497-a1eb-5ff42717f095
GitHub: clean version https://github.com/user-attachments/assets/86c8723b-e9ef-4cb3-a442-ad20b1d8bedf
