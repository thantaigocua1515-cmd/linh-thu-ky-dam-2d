# Linh Thú Kỳ Đàm 2D — progress

## Intent (user, 2026-12-02)
"làm một bản không dùng threejs. Giữ nguyên cơ chế và góc nhìn của game ... dùng pixelab pro của tôi làm toàn bộ mọi assets từ map, model, linh thú, VFX, animation, rig ... Có thể không cần dùng game engine càng tốt"
- New repo thantaigocua1515-cmd/linh-thu-ky-dam-2d, separate Vercel deploy.
- Stack: TypeScript + raw Canvas 2D + Vite (bundler only). No Three.js, no engine.
- Port mechanics from /home/ubuntu/repos/linh-thu-ky-dam (src/data, src/state, src/net, api/_core.ts reused as-is; Game.ts/Combat.ts/World.ts logic ported to 2D x/z plane).
- 2026-12-02 11:47 user: "chốt làm đi làm luôn phần cưỡi linh thú nhé. Không xài tính năng hộ vệ nữa" -> style APPROVED, RIDING IS BACK (port from old repo commit fa3db06 = v1-meowa riding logic; reference copy at ~/ref/src). No guard feature.
- Show asset preview to user before mass generation.

## PixelLab (key PIXELLAB_API_KEY_PRO, Tier 1, 2000 gens)
- Client: /home/ubuntu/repos/pl2d-work/pl.py (needs User-Agent header, backblaze URLs 403 for python UA).
- create-character-v3 (64px hero = 2 gens, 80px beast = 2 gens), view low top-down; template_id mannequin / horse|dog|cat|lion|bear / custom.
- Export frames: GET /characters/{id}/zip -> <Anim>/rotations|animations/<dir>/frame_xxx.png + metadata.json.
- Valid animation templates: walking, walking-4/6/8-frames, running-4/6/8-frames, breathing-idle, idle, fight-stance-idle-8-frames, fireball, taking-punch, falling-back-death, attack, walk, jump, throw-object, lead-jab, high-kick, bark, cross-punch, crouched-walking ... (1 gen/direction).
- Tileset: POST /create-tileset mode pro, view low top-down, 32px, Wang corners (sample grass→dirt looked great).
- VFX: POST /vfx artist lite (~1 gen), game_pack true.
- Music needs Tier 2 (not available). SFX OK (/sound-effects).
- Sample character ids: hero_nam 8a12993b-ef56-477d-b777-0e628674cfbe, hoakylan 56583222-0c5e-47fd-80d0-f8183c638c2c.

## Status
- [x] Style samples: hero_nam + hoakylan rotations, grass/dirt tileset.
- [ ] Sample animations + VFX -> preview to user
- [ ] Mass generation
- [ ] Engine-less Canvas2D game port
- [ ] Tests, deploy

## Pipeline (pl2d-work)
- specs.py: CHARS (20 chars: tpl mannequin/horse/dog/cat/bear/custom, size), action prompts, DIRS5 + MIRROR (west side via free /mirror endpoint).
- gen_chars.py: resumable (out/chars/state.json), 8-slot semaphore, template mode for skeleton chars, v3 mode for custom, ride anim (v3, RIDE_ACT) for heroes, exports out/chars/<name>.zip. Log gen_chars.log.
- Ride test: v3 ride pose = crouched seated-ish; plan: draw mount, then rider clipped to upper body at saddle anchor.

## 2D design
- World coords reuse old units (x,z), HALF=150, TOWN_R=27, PORTALS/SPOTS/SANCT_BOX, weights()/rawHeight() noise math ported (no THREE). liquid = h<-0.05 (water/poison/lava by biome), blocked = h>6 or cliff.
- Pure top-down screen mapping: screen = (x,z)*PPU, PPU=16 px/unit at zoom 1 (tile 32px = 2 units). Depth sort by z (feet).
- Terrain: runtime-baked chunk canvases from PixelLab Wang tilesets (corner-based).
- Old files to port: Game.ts(1227), Combat.ts, Actor.ts, Hero.ts, Dungeon.ts, World.ts, panels.ts, hud.ts, Sfx.ts; data/state/net/api reusable nearly as-is.
- gen_chars.py restarted 04:52 with atomic multi-slot acquire (old per-slot Semaphore deadlocked). hero_nu id afef0975-95e8-4c58-ae6c-488d20b85924 (was pending at restart; rerun gen_chars.py to fill failed anims).
- Scaffold: package.json/tsconfig/vite.config (dev API plugin, port 5188)/index.html; copied src/data (species, beast, noise), src/state/save.ts (key ltkd2-save-v1), src/net/net.ts, api/_core.ts (redis prefix ltkd2:), api/game.ts. Next: src/main.ts + engine (canvas, assets loader, world tiles, actors, combat, UI ported from ~/ref).
- src/core/vec.ts (Vec3 replacing THREE.Vector3), src/world/World.ts rewritten 2D: same math; props[] {key,x,z,h,flip,glow,sway,flat} + groundAt() Ground types. Prop keys needing PixelLab map-objects: fountain house_inn house_temple house_tower house_a house_b house_c house_forge stall board fence pen incubator arena(flat) lantern wall lion well shrine portal_bamboo/swamp/volcano t_bamboo t_maple t_pine t_cherry t_willow bush flowers t_swamp mushroom reeds t_burnt crystal_fire crystal_poison rock rock_lava.
- pl2d-work/pack.py: ZIP -> public/assets/chars/<name>.png sheet + manifest.json {name:{s,foot,top,k:{kind:{row,n,have}}}}; rows = kind.row + dirIndex, DIRS=[east,south-east,south,south-west,west,north-west,north,north-east] (index = round(atan2(dz,dx)/45deg)); 'rot' row = 8 static rotations in columns. Missing dirs mirrored at pack time. gen_chars.py patched: no-template kinds fall back to v3 prompts.

## Port plan (decided 2026-12-02, continue from here)
Copied verbatim from ~/ref/src (= old repo v1-meowa, has THREE): src/game/{Game,Combat,Actor,Hero,Dungeon,Sfx}.ts, src/ui/*, src/main.ts, src/vite-env.d.ts, src/world/noise.ts; ~/ref/src/styles.css still to copy. ui/* and Sfx have NO THREE -> keep.
Shim strategy (minimal edits to game logic):
- render/Billboard2D.ts: same API as old Billboard (root{position:Vec3,visible}, height, width, facing, u{uFlash,uHue,uShiny,uGlowAmt,uDissolve}.value, setFacing(dx), lunge(), animate(dt,moving,phase,fly,framed), playFrames->replace with char/kind/dir/t fields). Registered into Scene2D list; renderer sorts by root.position.z and draws sheet cell from manifest (public/assets/chars). flash = white composite; shiny = ctx.filter hue-rotate; dissolve = alpha.
- render/Particles2D.ts: same emit(p:Vec3,n,EmitOpts) API (colors as css strings), additive 'lighter' composite glow dots.
- Combat.ts: replace THREE meshes with fx records {kind ring|slash|tele|bubble|bolt|proj, pos, t, life, size, color, follow, pts} drawn by renderer; keep all gameplay math. Also add PixelLab VFX sprite-sheets per element (vfx manifest) on skill cast.
- Camera: screen = ((x-cx)*ppu + W/2, (z-cz)*ppu - y*ppu + H/2), ppu = 26*zoom (desktop) ; sprites low top-down.
- Ground: chunked canvases (16x16 world units) baked from World.groundAt() + PixelLab tilesets; until tilesets ready use colored noise.
- Riding: Hero gets kind 'ride' when riding; draw mount actor sprite (walk/idle by speed, dir same as hero), then hero 'ride' frame offset up by mount saddle height = manifest(mount).top-based (per species offset table RIDE_OFS in render). Hero draws after mount for south/east/west dirs; for north dirs hero still after (sits on back). Mount is NOT a follower: when riding pos=hero pos; when not riding mount actor hidden (no follow) — decision: unmounted mount stays hidden (summoned on R). HUD label 'Thú cưỡi'.
- Game.ts old line refs: rebuildTeam 164, setMount 213, input 400-436, capture ~540-612, toScreen 615, dungeon 701-830, ally AI ~840-900, wild spawn ~930-960, hero move ~970-1000, ghosts ~1005-1040, camera 1041-1085, resize 1130-1140, loop/render 1145-1200, hooks 1210.
- render/{Billboard2D,Particles2D,assets}.ts written. Next: render/Renderer.ts (camera, ground chunks, sorted draw, fx), then edit Actor/Hero/Combat/Dungeon/Game to use them.
- render/Renderer.ts written (ground chunk bake w/ optional tiles/<ground>.png, props/<key>.png, sorted chars, rider compositing via draw(..., {hero,mount,seat}), fx kinds incl 'sheet' vfx/<name>.png horizontal strip, particles, overlays bars/labels).
- Actor/Hero/Dungeon/Combat rewritten (no THREE). Renderer.elev flattens terrain height; Combat host now {fxList,fx,...}; cast() pushes sheet vfx '<elkey>_<skillkind>'. NEXT: Game.ts
- main.ts uses loadAssets; thumbs expected at public/assets/thumbs/<id>.png (pack.py must emit south rotation thumb).
- 2026-12-02: tsc --noEmit PASSES with zero THREE imports. Game.ts ported (Renderer r, addBB/dropBB, SEAT map for rider, mount hidden when not riding, no follow for mount). NEXT: pack assets into public/assets (chars + thumbs + props + tiles + vfx), npm run build, browser smoke.
- pack.py emits public/assets/thumbs/<name>.png; ran on out/sample (hero_nam, hoakylan) for smoke.
- pl2d-work/gen_world.py: props/icons(ui/)/tiles/vfx generator, resumable (skips existing files). Log gen_world.log.
- 2026-12-02 05:2x: props(43)/icons(24)/skin(14)/tiles(8 of 11) generated; vfx gen fixed to use GIF from /vfx/effects (gen_world3.log). Budget ~1229 left at 05:20.

## Cập nhật (cưỡi + VFX)
- Riding smoke (hoakylan + hero_nam): riding=true, heroKind=ride, mount composited ở 6 hướng, không lỗi console.
- Cây/bụi/đá được tạo lại với view `side` (pixen low top-down luôn vẽ đế ô đất isometric).
- VFX: đủ mọi tổ hợp element_skill của species; thêm `capture` khi bùa chạm, `hit` khi chí mạng; bùa dùng icon PixelLab `ui/talisman.png`.
- basePpu tăng 30/36/44 để nhân vật to hơn.
- Debug hooks: `__ltkd.give(id)`, `__ltkd.ride()`, `?autostart&hero=hero_nam`.
- Pending: gen_chars (hero_nam attack/ride, hero_nu, linhho, truchung, thanhloc, phongthu, tinhthach, nhamquy), pack toàn bộ, QA đầy đủ, deploy Vercel.

## Cập nhật (bộ nhân vật đầy đủ + deploy)
- PixelLab: đủ idle/walk/attack/hit 8 hướng cho 18 linh thú + 3 trùm; hero nam/nữ thêm ride. Balance còn ~862.
- Ghế cưỡi Trúc Hùng (gấu đứng 2 chân) nâng 0.8 → hero ngồi trên vai.
- HUD: bảng nhiệm vụ nền tối (bỏ viền tooltip làm chữ khó đọc), hàng tài nguyên dời lên trên nhiệm vụ.
- QA script `pl2d-work/qa.mjs`: đánh (107→35 máu), thu phục (2→3 thú), Q kỹ năng, R cưỡi, lưu+tải lại giữ 3 thú, vào phụ bản volcano (3 quái đợt 1), 0 lỗi console/404.
- Deploy: Vercel project riêng `linh-thu-ky-dam-2d`, https://linh-thu-ky-dam-2d.vercel.app, `/api/game` ping → store=redis (prefix `ltkd2:`).
- Chưa: đánh hết phụ bản/trùm, đấu trường online, chợ, điện thoại thật.

## Vòng sửa 3 (yêu cầu 02/12 14:10)
Yêu cầu: (1) tối ưu UI điện thoại, (2) nhân vật/linh thú/công trình bay khỏi mặt đất, vị trí nhà + tileset chưa hợp lý, (3) chỉ linh thú đặc trưng mới cưỡi được.
Chẩn đoán:
- Foot anchor trong manifest chỉ lấy từ ảnh rotation hướng nam (pack.py) → các hướng/khung khác lơ lửng. Sửa: foot theo từng hàng (kind+dir).
- Props pixen có đế khối đất (diamond grass/stone) → trông như đặt trên bục. Thử tạo lại view 'side' prompt "no ground/no base" (out/t2).
- Ground: mỗi ô 0.5 đơn vị dùng 1 tile phẳng → răng cưa. Có sẵn Wang tileset 16 ô (out/world/raw/ts_<lo>_<up>.json + .corners.json, tile 32px): grass_path, plaza_water, bamboo_mud, rock_poison, ash_lava. Cần renderer Wang theo góc + thêm cặp thiếu.
- Town: tường thành vòng tròn bằng sprite lặp trông như cột chồng; nhà rải rác không có đường.
- Mobile: .win border-image quá dày ở 390px, brow bị bóp còn 1 cột chữ; shop row tràn; landscape chật.
- Mount: thu hẹp còn thanhloc, viemlang, thuymang, hoakylan, loiung (bỏ linhho, truchung, ngacthu, nhamquy). Starter mount → thanhloc. Save cũ có mount không hợp lệ → null.
Đã làm (chưa commit): feet theo hàng trong pack.py + Renderer; mount whitelist (thanhloc, loiung, thuymang, hoakylan, viemlang), starter mount thanhloc, loadSave bỏ mount không hợp lệ; Renderer.bake Wang (CELL=2, WANG_PAIRS, TILE_IMAGES preload); pack_wang.py chỉnh màu theo CANON; World: TOWN_ROADS, HOUSES, hàng rào bụi thay tường; CSS mobile gộp 1 khối cuối file + landscape. Props side-view mới copy từ pl2d-work/out/t2_dst/props.
Còn: copy props còn lại (board, portal_*, t_willow, mushroom, rock_lava), tileset bamboo_path, QA (qa.mjs, ride.mjs, mpanels.mjs, views.mjs), commit/push/deploy.
Verified: tsc OK, build OK, NO_THREE; qa.mjs ERRS 0 (bắt, cưỡi R, reload, dungeon); mountwl.mjs: chỉ thanhloc/loiung/thuymang/hoakylan/viemlang cưỡi được; mobile 390×844 + 844×390 screenshots OK. Còn: t_swamp vẫn có đế cỏ nhỏ; chưa thử điện thoại thật.
