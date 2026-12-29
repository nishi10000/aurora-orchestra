# Aurora Orchestra — I. Awakening

Lift the northern lights from a mountain lake and conduct the sky with every beat.

[ブラウザで遊ぶ](https://nishi10000.github.io/aurora-orchestra/)

![演奏画面](gameplay.jpg)

クリック、タップ、Space で開始。マウス移動、スワイプ、タップまたは Space で指揮します。約0.75秒ごとの拍を中心に前後約0.19秒の入力で光を重ねます。48秒で終了し、再プレイできます。

## 指揮と天候

上に振ると光の波、素早く下に振ると稲妻、横振りで風、円を描くと雪の渦が現れます。2拍以内の間隔で共鳴をつなぐと3回ごとに流星が降ります。右上の「？」で曲を一時停止し、操作ガイドを表示します。閉じると再開します。効果は映像に反映され、楽曲は固定です。

## 再構築

Python 3 で python3 build.py を実行。index.html、scene.js、game.js、lake.png、awakening.mp3 を単体HTMLに埋め込みます。開発中は python3 -m http.server 8000 で localhost:8000 を開けます。

WebGL 2 の透視投影したリボンと湖面反射、Canvas 2D の指揮棒、光の糸、雪。背景は固定視点の生成画像です。WebGL 2 がない環境は簡易描画。Chrome のデスクトップとタッチエミュレーションで確認。スマートフォン実機は未確認。

## 制作記録

Codex で実装。画像は OpenAI ImageGen で作成した構想画から湖畔を生成。音楽は Sound で生成し FFmpeg で MP3 に変換。生成時の指示を以下に記録。

### Lake

Prepare a clean background plate of this exact setting, wide landscape 16:9. REMOVE ALL AURORA, light ripples, magical elements and ALL foreground elements (hand, baton, rocks, near banks). Keep just the beautiful deep midnight navy sky with thousands of tiny pinprick stars and very subtle wisps of milky way, snow covered mountainous alpine valley, pine trees, tiny warmly lit cabin at left, and their perfect mirror image in gently rippled dark open lake. Completely uninterrupted open water in bottom third. Distant shore horizontal at 66% down image. Photoreal, natural cinematic texture and exposure, no text.

### Music

Original instrumental cinematic orchestral nocturne, Aurora Orchestra, a 48 second movement at a steady 80 BPM in D major. Luminous felt piano and delicate harp picking a clear steady quarter pulse from the start, warm legato cellos and violins swell in after 3 seconds, elegant rising melody and breathtaking expansive shimmering orchestral crescendo at 33 seconds then gently resolve with a soft tail. Spacious natural hall, intimate expressive real instruments. No voices.
