# map_33a03a15_storm_ft_v1

Alpamayo 33a03a15 STORM map (fine-tune v1, 229 clips), map PSNR 20.31 at the front camera. 199 frames, 10 fps, each picture 720x270.

- `map_33a03a15_storm_ft_v1.mp4`: one caption band 32 px at the very top (row order only), pictures below untouched. Size 720x842.
- `map_33a03a15_storm_ft_v1_clean.mp4`: pictures only, no band, no text. Size 720x810.

Top band text: "GT / map, front view / map, 8 m behind 4 m up"

| row | label | note | picture y (band version) | picture y (clean version) |
|---|---|---|---|---|
| 1 | GT | real front photo | 32-301 | 0-269 |
| 2 | map, front view | map rendered at the front camera | 302-571 | 270-539 |
| 3 | map, 8 m behind 4 m up | chase camera 8 m behind, 4 m up, 15 deg down | 572-841 | 540-809 |

remove the band: `ffmpeg -i map_33a03a15_storm_ft_v1.mp4 -vf crop=720:810:0:32 out.mp4` (= the clean version)
picture k (1-based) from the band version: `ffmpeg -i map_33a03a15_storm_ft_v1.mp4 -vf crop=720:270:0:32+(k-1)*270 out.mp4`

GitHub: band version https://github.com/user-attachments/assets/3b14669b-7153-42c3-8c93-9f324aa21d14
