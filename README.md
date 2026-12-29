# Aurora Orchestra · Improvisation

[演奏する](https://nishi10000.github.io/aurora-orchestra/v7/) ・ [前作 First Light](https://nishi10000.github.io/aurora-orchestra/v6/)

Play the northern lights with a gesture. Your movements shape the harmony, the pace and the light above the lake.

## 演奏

最初にタップかクリックで和音を鳴らします。マウスの移動やスワイプで、好きな間合いで演奏してください。スマホの初回のみ、指を離すと音が始まります。低い位置でチェロ、高い位置でヴァイオリンやフルート、大きく振ると和音、円を描くとハープの分散和音が鳴ります。静止すると余韻が残ります。Spaceでも音を出せます。

□ または Escape で演奏を終え、「聴き返す」で直前の演奏を再現できます。再演では発音したイベントの音符、音色、強さ、時刻を使います。音を出さなかった軌跡は含みません。演奏の記録はこのページのメモリ内のみで保持し、次の演奏やページの再読み込みで消えます。マイクは使いません。

## 仕組み

- orchestra.js が Web Audio で単音を移調し、手の動きから和音、音域、音の間隔、音量を決めます。実測した音高を使い、左右の定位とステレオ残響を加えます。楽器は4種類の録音をそれぞれ1音から展開します。v6以前の固定曲は読み込みません。
- game.js で操作、再演と表示を制御。拍の判定や制限時間はありません。scene.js でオーロラの細い光の筋を画素の幅に合わせて平滑化し、複数の解像度で合成します。atmosphere.js では発光と雲をレイマーチングで計算します。
- WebGL 2 推奨。地形は geometry.mjs と Three.js の PlaneGeometry、ImprovedNoise で生成し、world.js で星空や森林と合わせて描画します。反射は画面上の近似です。WebGL 2 がない環境では簡易表示になります。

## 再構築

Python 3 で python3 build.py を実行すると、音とスクリプトを埋め込んだ Aurora-v7.html が生成されます。開発中は python3 -m http.server 8000 で localhost:8000 を開けます。音のファイルが必要なので、分割版 index.html は HTTP 経由で開いてください。

vendor/alpine.js を作り直すときのみ three@0.187.0 と esbuild を用意します。

```sh
npx esbuild geometry.mjs --bundle --minify --format=iife --global-name=Alpine --outfile=vendor/alpine.js
python3 build.py
```

Three.js のライセンスは vendor/THREE-LICENSE.txt に同梱しています。

## 音色の制作

Sound で生成した単音にトリミング、フェード、音域調整を施し、32 kHz モノラル WAV として収録しました。生成指示は以下のとおりです。

- cello — Solo cello D3 146.83 Hz, one long bowed note, warm low resonant body. Isolated dry studio sampler recording of just ONE note, begins immediately. Hold steadily the entire time without pitch change. Minimal vibrato. No melody, no other instruments, no accompaniment, no voices, no effects.
- violin — Solo orchestral violin A4 440 Hz, single bowed sustained pitch, sweet soft legato. Isolated dry studio sampler recording of just ONE note, begins immediately. Hold steadily the entire time without pitch change. Minimal vibrato. No melody, no other instruments, no accompaniment, no voices, no effects.
- flute — Solo concert flute D5 587.33 Hz, single beautiful airy sustained note, warm and gentle. Isolated dry studio sampler recording of just ONE note, begins immediately. Hold steadily the entire time without pitch change. Minimal vibrato. No melody, no other instruments, no accompaniment, no voices, no effects.
- harp — One single clear concert harp string pluck, D4 293.66 Hz, a crisp soft attack at the start, then only the rich natural decaying resonance trailing to silence. Isolated dry studio sampler recording of just ONE note, begins immediately. No melody, no other instruments, no accompaniment, no voices, no effects.
