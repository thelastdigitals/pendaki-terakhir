# Tekstur Pendaki Terakhir

Paket ini memakai gaya tropis Indonesia semi-realistis dan cocok untuk Roblox Studio, Unity, Godot, serta Unreal. Tekstur permukaan tersedia sebagai PNG albedo sRGB 1024 × 1024. Waterfall dan daun memiliki mask opacity terpisah. Folder game menggunakan WebP 256 atau 512 piksel untuk membatasi ukuran HTML.

## Prompt dan pengaturan material

Untuk setiap prompt permukaan, gunakan pengaturan `1:1` dan mode seamless jika tersedia. Tambahkan kalimat berikut ke prompt.

> Square seamless tileable planar albedo with wraparound edges on both axes, true perpendicular orthographic scan, evenly distributed microdetail, flat diffuse cross-polarized color, no directional light, no deep ambient occlusion, no cast shadows, no bright reflections, no vignette, no perspective, no text, no watermark or border.

| Aset | Prompt dalam bahasa Inggris | UV dan material |
| --- | --- | --- |
| Tanah liat berumput | Tropical Indonesian highland reddish clay with scattered short olive grass, thin dry stems and delicate soil granules, moderate color variation and no dominant clump. | 1 tile per 2–3 m. Material opaque. Roughness 0,78–0,95. |
| Setapak merah | Compact red-brown trekking trail clay, evenly scattered small gray volcanic gravel and granular reddish grit, continuous terrain fill with no drawn trail borders. | 1 tile per 1,5–2,5 m. Material opaque. Roughness 0,74–0,92 saat kering, 0,38–0,58 saat basah. |
| Kulit kayu | Vertical rugged cracked highland pine bark in warm dark brown with narrow long fissures and delicate fibrous scales, no whole trunk and no deep dark crevices. | Arah V sepanjang batang. Mulai dari 1 tile per 1,5 m. Opaque. Roughness 0,76–0,94. |
| Atlas daun | Square 2-by-2 game sprite atlas with an isolated fern, pine bough, broadleaf shrub and grass clump in separate cells. Full silhouettes, uniform neutral lighting, fine leaf veins, transparent background with empty gutters on all sides, no overlapping cells. | UV satu kuadran per kartu. Clamp dengan inset. Double-sided masked/cutout, threshold 0,45–0,55. Roughness 0,48–0,68. Versi hitam dipasangkan dengan mask. |
| Genteng | Straight-down material scan of orderly overlapping terracotta roof tile courses, faded brick-orange and fine clay speckling, restrained dark joints, no roof outline and no directional shadow. | Arah V turun mengikuti atap. Mulai 1 tile per 2–3 m. Opaque. Roughness 0,68–0,86. |
| Papan kayu | Flat dark aged tropical timber wall made from horizontal planks, thin seams, small knots and long wood fibres, evenly spread gentle color variation, no varnish or nails. | Arah U mengikuti serat. 1 tile per 2–3 m. Opaque. Roughness 0,72–0,9. |
| Plester lembap | Flat worn gray-ochre lime plaster, subtle distributed muted green moisture stains and fine mineral grains, no cracks large enough to dominate a tile. | 1 tile per 1,5–3 m. Opaque. Roughness 0,65–0,85. |
| Air terjun | Vertical scrolling waterfall material sheet, parallel pale foam strands drifting downward through deep jade water, varied thin short breaks, even density from top to bottom, no cliff, pool, skyline or splash at the base. | Satu tile sekitar 2 m × 4 m. Gulir V 0,25–0,35 unit/detik. Gunakan material translucent atau masked dengan mask. Roughness 0,2–0,42. |
| Riak sungai | Straight top-down soft jade blue-green river ripple pattern, very fine irregular short low-energy ripples, quiet surface variation, no reflection of objects or sky, no white caustics. | 1 tile per 3–5 m. Dua lapisan riak dengan arah berbeda, amplitudo tipis. Roughness 0,16–0,36. |
| Tebing | Dark gray volcanic cliff strata with restrained thin green moss along horizontal fissures, subtle mineral speckling and evenly spread surface detail, no silhouettes. | 1 tile per 2–4 m. Pertahankan strata mendatar. Opaque. Roughness 0,7–0,94. |
| Kain pendaki | Uniform neutral gray technical ripstop fabric, subtle tight woven yarn, small regular reinforcement grid, fully flat and clean, no seams, folds, logos, or directional highlights. | Detail map kecil di jaket dan ransel, kalikan dengan warna karakter. Roughness 0,62–0,82. |

## Impor ke engine

- Gunakan sRGB untuk Base Color. Gunakan Linear untuk mask opacity, roughness, dan normal jika membuat map tambahan. Nilai roughness di atas adalah titik awal untuk material, seluruh permukaan nonlogam.
- Roblox Studio. Gunakan `Texture` bila bidang perlu pengulangan dalam stud. Untuk MeshPart dengan UV yang sudah disiapkan, gunakan `SurfaceAppearance` dan pilih mode alpha sesuai material. Uji dedaunan pada kartu mesh.
- Unity. Pilih Texture Type Default dan Wrap Mode Repeat untuk permukaan. Pakai URP Lit dengan Alpha Clipping untuk daun dan Transparent untuk air terjun. Smoothness = 1 − roughness.
- Godot. Pakai StandardMaterial3D dengan Texture Repeat, Alpha Scissor untuk daun, dan Transparency Alpha untuk air terjun. Terapkan pergeseran UV dengan shader.
- Unreal. Gunakan Texture Sample dengan alamat Wrap, material Opaque/Masked/Translucent, dan Panner pada UV air. Mask dibaca sebagai data Linear.
- Jika membuat normal map, ambil dari peta height terpisah, gunakan pembungkusan pada turunannya, lalu pilih orientasi tangent-space sesuai engine. Pada daun, gunakan UV per sel dengan gutter dan uji tepian saat mip rendah. Hindari membangkitkan height dari luminansi albedo karena warna gelap bisa berasal dari pigmen.
- Untuk area luas, padukan varian dengan rotasi atau offset acak melalui shader dan gunakan noise makro skala lebih besar. Hindari rotasi 90° pada kayu, atap, kulit kayu dan strata karena memiliki arah.

## Pembuatan dan pemeriksaan

Sumber gambar tanah, kayu, dinding, batu, riak, dan daun dibuat menggunakan ImageGen bawaan. Air terjun dan detail kain dibuat dari fungsi periodik. Sumber atlas generator sekitar 1254 piksel per sisi. Setiap sel dipotong lalu dinaikkan ke 1024 piksel. Penyelarasan tepi memakai pembauran piksel sumber dari bagian dalam sehingga tepi kiri dan kanan serta atas dan bawah dapat diulang. Pemeriksaan membandingkan selisih piksel melintasi tepi melawan rata-rata selisih internal; pratinjau memperlihatkan pola 4 × 4. Atlas daun adalah kumpulan potongan yang dibaca per sel.

### Prompt produksi ImageGen

Square 2 by 2 production game albedo texture atlas, four precisely equal quadrants touching with no border. Orthographic perpendicular material scans, no lighting, no vignette, neutral diffuse cross-polarized color, no directional shadows. Indonesian mountain trail semi-realistic. Top left: red-brown tropical clay with evenly distributed short olive grass, fine surface detail, no large patches. Top right: compact muted terracotta red trail dirt, scattered small gray volcanic gravel and tiny grit covering entire square, NO drawn path. Bottom left: seamless vertical weathered pine bark fissures, medium dark warm brown, close grain detail, no trunk edges. Bottom right: thinly mossed volcanic cliff, subtle horizontal dark gray rock strata and fine speckled moss distributed evenly. No text, perspective, objects, highlights, borders, or empty space.

Square 2x2 photogrammetric game albedo RAW texture atlas, exactly equal quadrants with divisions at 50 percent, no margins or guides. Perfect straight-on perpendicular flat texture sheets, Central Java tropical rural architecture and river. Top left: rows of small faded rusty terracotta overlapping roof tiles, controlled color variation at individual tiles, top-down orthographic, no cast shadow. Top right: dark aged horizontal timber planks, walnut brown, clear tight hairline seams with fine grain, no shiny varnish. Bottom left: moist muted gray ochre lime plaster with tiny age marks and subtle muted gray-green algae, uniformly spread with no gradient. Bottom right: submerged jade blue ripples, evenly spread soft fine shallow wave patterns as a stylized flat diffuse pattern, no sky or reflection, no specular white caustics. Absolutely no scene, no perspective, no sun, no props, no borders, no text, no dominant features, diffuse material color only.

One square 2 by 2 exact equal cell foliage sprite atlas with genuine transparent background. Each quadrant has one distinct separate lush Indonesian tropical highland foliage spray, full silhouette comfortably inside cell with 12% padding, naturally jagged leaf edges and air gaps. Top left sword fern rosette, top right pine needle bough, bottom left broadleaf waxy shrub, bottom right cluster of long green wild grass leaves. Straight on orthographic planar sprite, clean diffuse rich natural olive and emerald with no directional shadows, no white specular reflections. Semi realistic game-ready botanical details. No lettering, text, borders, or ground.
