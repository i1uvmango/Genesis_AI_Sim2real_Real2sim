# storm5cam_ft_adi_alley_compare

ADI forward40 seq380 alley (other dataset, never trained), labels 140-199 at 5 Hz, every frame shown twice at 10 fps. 5 virtual pinholes cut from the 360 camera along the Alpamayo crop directions, 240x160 each, shown 2x (480x320 per tile).

- `storm5cam_ft_adi_alley_compare.mp4`: one caption band 36 px at the very top, pictures below untouched. Size 2400x1636.
- `storm5cam_ft_adi_alley_compare_clean.mp4`: band cropped away. Size 2400x1600.

Top band text: "GT / Waymo / finetune 50 / Waymo depth / finetune 50 depth      (columns: rear-left, left, front, right, rear-right)"

| row | label | note | picture y (band version) | picture y (clean version) |
|---|---|---|---|---|
| 1 | GT | ADI photo cut to the virtual pinhole | 36-355 | 0-319 |
| 2 | Waymo | public STORM-B/8 Waymo weights, mean PSNR 15.08 (non-input 36 frames) | 356-675 | 320-639 |
| 3 | finetune 50 | Alpamayo fine-tune 1 (50 clips, 20k steps), mean PSNR 16.32, front 17.83 | 676-995 | 640-959 |
| 4 | Waymo depth | turbo colour, near = red, 1-80 m log scale | 996-1315 | 960-1279 |
| 5 | finetune 50 depth | front AbsRel vs LiDAR 0.883 (Waymo) -> 0.35 | 1316-1635 | 1280-1599 |

Columns (480 px each): rear-left, left, front, right, rear-right.

remove the band: `ffmpeg -i storm5cam_ft_adi_alley_compare.mp4 -vf crop=2400:1600:0:36 out.mp4`

GitHub: band version https://github.com/user-attachments/assets/fc0f860b-bf62-45eb-bb0d-30b764cfd56f
