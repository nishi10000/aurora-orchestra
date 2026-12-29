# Aurora Orchestra — I. Awakening

Conduct a nocturne as the northern lights drift over an alpine lake.

[v6 First Light](https://nishi10000.github.io/aurora-orchestra/v6/) ・ [v5](https://nishi10000.github.io/aurora-orchestra/v5/) ・ [v4](https://nishi10000.github.io/aurora-orchestra/v4/) ・ [v3](https://nishi10000.github.io/aurora-orchestra/v3/) ・ [v2](https://nishi10000.github.io/aurora-orchestra/)

クリック、タップ、Space で開始。マウス移動、スワイプ、タップまたは Space で指揮します。約0.75秒ごとの拍を中心に前後約0.19秒の入力で光を重ねます。序奏を含む約53.5秒で終了し、再プレイできます。

## 指揮と天候

振り上げると空の明るさが少し遅れて変わり、素早く振り下ろすと遠くの雲が光ります。横振りや円を描く動きで風向きが変わります。2拍以内の間隔で共鳴をつなぐと3回ごとに流星が降ります。右上の「？」で曲を一時停止し、操作ガイドを表示します。閉じると再開します。効果は映像に反映され、楽曲は固定です。

## First Light

タップまたはクリックで序奏が始まります。最初の4秒で風と水面が静まり、山の向こうに予光が現れます。4秒の和音に合わせて左から右に光が広がり、視線が空へ移ります。8秒頃にタクトが視界から消え、通常の画角に戻ります。上にスワイプするかクリック後にマウスを振り上げると、和音の直前まで進みます。

カメラは上空を22%余分に描き、視線の回転に応じて投影し直します。演出の進行には音源の再生位置を使います。右上の「？」を開くと演奏を一時停止します。

## 空の描画

- 光の帯は湖を囲む3層の曲面です。奥行き、折り目、発光の強弱を別々の速度で変化させます。タクトの座標は空の形の計算には使いません。
- タクトの発光や軌跡、湖の合図をなくし、手を止めるとタクトが下がります。拍に合うと夜空が徐々に明るくなります。

- geometry.mjs で斜面の土砂を5回移動し、world.js で斜度や標高による積雪、前景の雪岩を描きます。
- atmosphere.js が低解像度のレイマーチングでオーロラの奥の発光と雲の濃度を計算し、scene.js の高解像度の光の筋と合成します。PCでは20段と10段、軽量設定では10段と5段です。
- 対応環境で浮動小数点の描画バッファを使用し、非対応では8ビットに切り替えます。ブルームは複数の縮小レベルから合成します。
- スマホでは指を離したタイミングで音楽を開始します。PCのマウス操作では押した時点で開始します。

## 描画

WebGL 2 を推奨。geometry.mjs が Three.js の PlaneGeometry と ImprovedNoise を使って湖を囲む地形を生成します。world.js が視点変更時に地形と針葉樹、星空、月を描画。scene.js は毎フレーム光のカーテンと水面の反射、雲、タクトを描き、game.js で指揮と演奏、雪や遠雷の光を制御します。湖畔から水平に360度見回せます。反射は画面上の近似で、湖の波は複数の進行波の合成です。WebGL 2 がない場合は簡易版です。

ゲーム本編の映像に外部画像やモデルは使いません。音源は Sound で生成した風、弦と和音、v2 のオリジナル曲を重ねた first-light.mp3 です。スマートフォンはタッチエミュレーションまで確認し、実機は未確認です。

## 再構築

Python 3 で python3 build.py を実行すると、音楽とスクリプトを含む Aurora-v6.html が生成されます。開発中は python3 -m http.server 8000 で localhost:8000 を開けます。

vendor/alpine.js は geometry.mjs のバンドルです。ソースを変更する場合は three@0.187.0 と esbuild をインストールし、以下を実行してください。

```sh
npx esbuild geometry.mjs --bundle --minify --format=iife --global-name=Alpine --outfile=vendor/alpine.js
python3 build.py
```

Three.js のライセンスは vendor/THREE-LICENSE.txt に同梱しています。

### First Light · Sound

Original cinematic orchestral opening cue, D major, 80 BPM. One breathtaking opening chord. Seconds 0–2 very quiet distant cold lake wind fading to stillness. Seconds 2–4 a single soft rising bowed string swell, expectant, molto crescendo. At EXACTLY 4 seconds the full symphony orchestra enters together with a clear, sudden, majestic resonant D major add9 chord, deep basses, soaring high strings, rounded French horns and a soft cymbal bloom. Sustain that ONE expansive, luminous harmony, then fall away naturally to a very quiet shimmering tail by second 10. Realistic concert hall, huge dynamic contrast, awe and stillness. Instrumental, no vocals, no drums or melody.

Field recording, ambience only. A soft low cold breeze over a still Arctic lake in the distance, delicate airy wind whispering through pine needles, distant gently lapping water. Subtle and quiet. No birds, footsteps, people, speech or music.

FFmpeg で序奏の先頭1.97秒をカットし、和音の立ち上がりを4秒に合わせました。風は3秒までに消え、5.5秒から元の楽曲が重なります。

### Music

Original instrumental cinematic orchestral nocturne, Aurora Orchestra, a 48 second movement at a steady 80 BPM in D major. Luminous felt piano and delicate harp picking a clear steady quarter pulse from the start, warm legato cellos and violins swell in after 3 seconds, elegant rising melody and breathtaking expansive shimmering orchestral crescendo at 33 seconds then gently resolve with a soft tail. Spacious natural hall, intimate expressive real instruments. No voices.
