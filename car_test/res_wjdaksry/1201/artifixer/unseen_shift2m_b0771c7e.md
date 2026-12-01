# unseen_shift2m_b0771c7e

Alpamayo b0771c7e (never trained or used for selection), front camera moved 2 m left, no ground truth. 199 frames, 10 fps, each picture 720x270.

- `unseen_shift2m_b0771c7e.mp4`: one caption band 32 px at the very top (row order only), pictures below untouched. Size 720x842.
- `unseen_shift2m_b0771c7e_clean.mp4`: pictures only, no band, no text. Size 720x810.

Top band text: "finetune v2 / Difix3D+ / ArtiFixer"

| row | label | note | picture y (band version) | picture y (clean version) |
|---|---|---|---|---|
| 1 | finetune v2 | STORM fine-tune v2 | 32-301 | 0-269 |
| 2 | Difix3D+ | bf16 720x272, 1 reference photo, 138 ms/frame | 302-571 | 270-539 |
| 3 | ArtiFixer | 1.3B bf16, 12 reference photos, 111 ms/frame | 572-841 | 540-809 |

remove the band: `ffmpeg -i unseen_shift2m_b0771c7e.mp4 -vf crop=720:810:0:32 out.mp4` (= the clean version)
picture k (1-based) from the band version: `ffmpeg -i unseen_shift2m_b0771c7e.mp4 -vf crop=720:270:0:32+(k-1)*270 out.mp4`

GitHub: band version https://github.com/user-attachments/assets/29d70819-0372-4b89-92cc-0f870d2b0d3e
GitHub: clean version https://github.com/user-attachments/assets/002249c6-ece5-4f27-8b29-9bfbe223edb4
