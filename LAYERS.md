# Overture Maps タイルのレイヤー調査メモ

`https://dev.smellman.org/static/overture-latest/*.pmtiles` の中身を調べた結果です（2026-12-27）。
メタデータ（`pmtiles show --metadata`）と、東京・ニューヨーク・パリ付近のタイルを実際にデコードして確認しました。
値の一覧は、サンプルのタイルに出てきたものです。世界のすべての値を網羅しているわけではありません。

## 共通の注意点

- どのソースも planetiler 0.12.0 で作られた MVT（gzip）です。
- `@name` には主となる名前（`names.primary`）が入っています。ラベルにはこれを使います。
- `names`、`sources`、`road_flags`、`routes` などは **JSON 文字列** です。MapLibre の式では中を取り出せません。
  - `road_flags` と `rail_flags` は、`["in", "is_tunnel", ["coalesce", ["get", "road_flags"], ""]]` のように部分文字列で判定します。
- **低ズームでは属性のない地物が大量にあります。**
  - transportation `segment`：z12 東京では 20,701 件中 20,398 件、z13 では 5,058 件に属性がありません（`class` も `subtype` もない）。z14 では全件に属性があります。
  - base `land_use`：z10 東京では 1,751 件中 1,749 件、z13 でも 1,418 件に属性がありません。
  - base `land`：z13 では 1,713 件のポリゴンに属性がありません。
  - タイルの生成時に、まとめた地物の属性が落ちているものと思われます。スタイルでは、属性のない segment は「細い一般道」として描き、属性のない land / land_use は描いていません。
- 地物の maxzoom を超えたズームでは、そのタイルを拡大して表示します（オーバーズーム）。

## addresses（z14 のみ）

| source-layer | ズーム | ジオメトリ | 主な属性 |
| --- | --- | --- | --- |
| `address` | 14 | Point | `number`（番地）、`street`、`unit`、`postcode`、`postal_city`、`country`、`address_levels` |

- 東京は件数が少なく、パリは多いです。

## base（z0〜13）

| source-layer | ズーム | ジオメトリ | 主な属性 |
| --- | --- | --- | --- |
| `bathymetry` | 0–13 | Polygon | `depth`（0, 10, 50, 100, 500, 1000, 1500, 2000, 2500, 3000 …）、`cartography.sort_key` |
| `land` | 0–13 | Point / Line / Polygon | `subtype`、`class`、`@name`、`elevation`、`surface` |
| `land_cover` | 0–13 | Polygon | `subtype`、`cartography`（`min_zoom` / `max_zoom` / `sort_key`） |
| `land_use` | 6–13 | Line / Polygon | `subtype`、`class`、`@name`、`surface`、`level` |
| `water` | 0–13 | Point / Line / Polygon | `subtype`、`class`、`@name`、`is_salt`、`is_intermittent` |
| `infrastructure` | 13 | Point / Line / Polygon | `subtype`、`class`、`@name`、`height`、`surface`、`level` |

### 海と陸

- 陸を表すポリゴンはありません。`land` のほとんどは木（`class=tree` の点）です。
- 海は `water` の `class=ocean`（OSM の海岸線から作られたもの）で表されます。
- このため、スタイルでは背景色を陸の色にして、その上に `water` を塗っています。
- `bathymetry` は ETOPO 由来で粗いので、海岸付近では陸にはみ出すことがあります。スタイルでは薄く重ね、z10 で消しています。
- `bathymetry` は深さの帯が入れ子になっています。depth 0 が海全体を覆い、深い帯ほど狭くなります。値は 0〜3000m の 10 段階だけで、それより深い区分はありません。
- `bathymetry` のポリゴンは格子状のマスに区切られています（z5 では1タイルが縦横約 11 マス）。マスの中が全部海なら頂点5つの四角形、海岸にかかるマスは切り取られた形です。
- `bathymetry` にも `depth` のない地物があります（z6 東京付近では 293 件中 27 件、z2 では 36,420 件すべて）。スタイルでは `depth` がある地物だけを描き、帯ごとに同じ薄い不透明度を重ねています。こうすると、属性のないマスがあっても、そこでは濃さが1段階分欠けるだけで済みます（帯ごとに不透明度を変えると、マス単位のブロックが目立ちます）。

### 値の一覧

- `land_cover.subtype`：crop, forest, urban, shrub, barren, grass, wetland, snow（ESA WorldCover 由来。仕様上は mangrove, moss もある）
- `land.subtype` / `class`
  - forest（forest, wood）
  - tree（tree, tree_row）
  - land（land, island, islet, archipelago）
  - grass（grassland）
  - shrub（scrub, heath）
  - sand（sand）
  - rock（stone）
  - wetland（wetland）
- `land_use.subtype` / `class`
  - park（park）
  - education（school, university, college, kindergarten）
  - managed（grass）
  - pedestrian（pedestrian, plaza）
  - construction（construction, greenfield）
  - recreation（pitch, playground, recreation_ground, stadium）
  - horticulture（garden, allotments, orchard）
  - developed（commercial, retail, brownfield, industrial）
  - cemetery（cemetery, grave_yard）
  - residential（residential, garages）
  - agriculture（farmland, meadow）
  - religious、medical（hospital）、entertainment（theme_park）、transportation（railway）
- `water.subtype`：river, pond, reservoir, ocean, water, human_made, stream, canal, lake, physical, spring
  - `class` は river, pond, ocean, reservoir, water, swimming_pool, basin, stream, lake, wastewater, canal, moat, waterfall, spring, lagoon, bay, drain, ditch, hot_spring など
  - 川・水路の中心線は LineString、湖や川の面は Polygon、滝や泉は Point です。
- `infrastructure` の主な `subtype` / `class`（z13 東京）
  - transit（railway_station, subway_station, bus_stop, platform, parking, bicycle_parking, bicycle_rental, ferry_terminal …）
  - transportation（crossing, street_lamp, traffic_signals, stop, motorway_junction …）
  - pedestrian（vending_machine, information, bench, post_box, toilets, atm, artwork, viewpoint）
  - barrier（kerb, gate, fence, hedge, wall, retaining_wall …）
  - bridge（bridge, viaduct：Line / Polygon）
  - power（power_pole, substation, cable）、emergency（fire_hydrant）、water（drinking_water, fountain）、waste_management、communication、airport（helipad）など

## buildings（z6〜14）

| source-layer | ズーム | ジオメトリ | 主な属性 |
| --- | --- | --- | --- |
| `building` | 6–14 | Polygon | `height`、`num_floors`、`min_height`、`has_parts`、`is_underground`、`subtype`、`class`、`roof_*`、`facade_*`、`@name` |
| `building_part` | 8–14 | Polygon | `building_id`、`height`、`min_height`、`num_floors`、`roof_*`、`facade_*` |

- **z13 以下には形状しかありません**（属性は `@geometry_source` と `@height_source` だけ）。高さなどの属性は z14 にしかありません。
- `height` がない建物も多いので、スタイルでは `height` → `num_floors × 3.2` → 2 階建て相当、の順で高さを決めています。
- `has_parts=true` の建物は `building_part` と重なるので、3D 表示では building 側を除いています。
- `subtype`：residential, commercial, outbuilding, service, civic, education, religious, entertainment, transportation, medical, industrial

## divisions（z0〜12）

| source-layer | ズーム | ジオメトリ | 主な属性 |
| --- | --- | --- | --- |
| `division` | 0–12 | Point（地名ラベル用） | `subtype`、`@name`、`@prominence`、`population`、`capital_of_divisions`、`local_type`、`admin_level` |
| `division_area` | 0–12 | Polygon | `subtype`、`class`（land / maritime）、`is_land`、`is_territorial`、`admin_level` |
| `division_boundary` | 0–12 | Line | `subtype`、`class`（land / maritime）、`is_disputed`、`admin_level` |

- `division.subtype` が出てくるズーム（東京付近）
  - z2：country, dependency, locality
  - z4〜6：region（都道府県）, locality
  - z8：county（日本では市区町村）, locality
  - z10〜12：neighborhood, microhood, macrohood, locality, county
- `@prominence`（0〜100）は大きいほど重要です。スタイルでは `symbol-sort-key` と文字サイズに使っています。
- `division_boundary.subtype`：country, region, county。海上の境界は `class=maritime` です。

## places（z14 のみ）

| source-layer | ズーム | ジオメトリ | 主な属性 |
| --- | --- | --- | --- |
| `place` | 14 | Point | `@name`、`basic_category`、`taxonomy`（JSON）、`confidence`、`operating_status`、`brand`（JSON）、`addresses`、`websites` など |

- 3 タイルで約 46,500 件あり、とても密です。スタイルでは z15 から表示し、`confidence` が高いものを優先しています（`symbol-sort-key`）。
- `operating_status`：open, permanently_closed, temporarily_closed。permanently_closed は表示しません。
- `basic_category` はサンプル中に 251 種類ありました。約 8% は `basic_category` がありません。
  - 多い順：restaurant, professional_service, fashion_and_apparel_store, financial_service, attorney_or_law_firm, corporate_or_business_office, real_estate_service, legal_service, media_service, technical_service, casual_eatery …
  - temaki のアイコンとの対応は `layers/places-place.yml` の `icon-image` を、色の分類は `style.yml` の `$poi-color` を見てください。

## transportation（z4〜14）

| source-layer | ズーム | ジオメトリ | 主な属性 |
| --- | --- | --- | --- |
| `segment` | 4–14 | LineString | `subtype`、`class`、`subclass`、`@name`、`road_flags`、`rail_flags`、`level_rules`、`routes`、`speed_limits`、`road_surface`、`access_restrictions` など |
| `connector` | 13–14 | Point | `id` のみ（ネットワークの接続点） |

- `subtype`：road, rail, water（航路）
- 道路の `class`：motorway, trunk, primary, secondary, tertiary, residential, living_street, unclassified, service, pedestrian, footway, steps, path, cycleway, unknown
- 鉄道の `class`：standard_gauge, subway, light_rail, monorail, tram, unknown
- `subclass`：sidewalk, crosswalk, driveway, link, parking_aisle, alley, cycle_crossing
- `road_flags` の値：is_indoor, is_tunnel, is_bridge, is_link, is_under_construction など（区間ごとの `between` 付きのこともある）
- `rail_flags` の値：is_tunnel, is_passenger, is_bridge, is_disused, is_covered など
- 低ズームで出てくる class
  - z8〜10：motorway, trunk と鉄道
  - z12：primary, secondary, tertiary も出てくる
  - z14：すべての class が出てくる
- 東京駅の構内通路のような `is_indoor` の道は、スタイルでは表示しません。

## フォント（glyphs）

- `https://tile.openstreetmap.jp/fonts/` で `Noto Sans Regular`、`Noto Sans Bold`、`Noto Sans Italic` が使えます（CJK を含む）。
- MapLibre GL JS は CJK 文字を端末のフォントで描くのが標準の動作です（`localIdeographFontFamily`）。日本語のラベルは端末のフォントで表示されます。
