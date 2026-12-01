# onpath_front_33a03a15

Alpamayo 33a03a15, front camera on the recorded path (scene used for STORM v2 checkpoint selection, not trained). 199 frames, 10 fps, each picture 720x270.

- `onpath_front_33a03a15.mp4`: one caption band 32 px at the very top (row order only), pictures below untouched. Size 720x1112.
- `onpath_front_33a03a15_clean.mp4`: pictures only, no band, no text. Size 720x1080.

Top band text: "GT / finetune v2 / Difix3D+ / ArtiFixer"

| row | label | note | picture y (band version) | picture y (clean version) |
|---|---|---|---|---|
| 1 | GT | real front photo | 32-301 | 0-269 |
| 2 | finetune v2 | STORM fine-tune v2 (456 clips), PSNR 21.36 | 302-571 | 270-539 |
| 3 | Difix3D+ | nvidia/difix_ref bf16 720x272, 1 reference photo, PSNR 21.87, 139 ms/frame | 572-841 | 540-809 |
| 4 | ArtiFixer | ArtiFixer 1.3B bf16, 12 reference photos, PSNR 18.68, 113 ms/frame | 842-1111 | 810-1079 |

remove the band: `ffmpeg -i onpath_front_33a03a15.mp4 -vf crop=720:1080:0:32 out.mp4` (= the clean version)
picture k (1-based) from the band version: `ffmpeg -i onpath_front_33a03a15.mp4 -vf crop=720:270:0:32+(k-1)*270 out.mp4`

GitHub: band version https://github.com/user-attachments/assets/4abf10aa-a5f3-4885-8f69-c0645d41014d
GitHub: clean version https://github.com/user-attachments/assets/549b78a6-f1ae-4352-a594-897fb5c9c63b
