# Octree Physics Lab

Three.jsによる3D剛体物理実験。独立した物理エンジンをJavaScriptで実装し、GPU描画と分離しています。球体同士、床・壁との衝突を扱います。

## 実行
- GitHub Pages: Settings → Pages → Deploy from a branch → main / (root)
- ローカル: `npm run dev` → http://localhost:8000
- テスト: `npm test` (Node.js 20以降、追加依存なし)

描画はThree.js r170のCDN依存です。ネットワークが必要です。WebGL 2が使えない場合は同じThree.jsカメラ・物理演算を使うCanvas 2Dの簡易描画に切り替わります。

## アルゴリズム
- AABBを用いた動的八分木：境界をまたぐ球は親に保持、すべての候補を問い合わせ、IDで重複除去。元の線形配列方式とは異なる。
- 物理は球の半径・質量・速度・角速度・クォータニオン・慣性モーメント I=2mr²/5 を保持。
- 接触点速度 v + ω×r。法線方向の累積インパルスとクーロン摩擦。反発は接近速度のみに適用、低速接触では無効。
- インパルスによる角速度変化 I⁻¹(r×J)。外力・偏心力・外部トルクも扱う。
- 押し出しは速度から独立した逆質量比例の位置補正。固定240 Hz、10速度反復、3位置補正。
- 球の可視化に縞模様をつけ、回転が分かるようにしています。

## 制約
球のみ（一般凸多面体や回転OBB、ジョイントは未実装）。離散衝突検出なので極端な高速・小物体ではトンネリングがあり得ます。完全なCCDや継続接触のウォームスタート、スリープ、転がり抵抗の厳密モデルは未実装です。角速度に微小な数値減衰を入れています。接触・候補数は直近サブステップの観測値です。教育・実験用で、精密シミュレーションや生産利用の保証はありません。

## プレイヤー操作

初期シーンは黒いプレイヤー球のサンドボックス。WASD / 矢印キーでカメラ基準の移動、Spaceでジャンプ。接地時だけトルクを与え、床摩擦で走るので摩擦係数0ではその場で空転します。ジャンプは接地判定に基づく重心へのインパルスです。空中再ジャンプはできません。

スマートフォンでは左下の十字キーと右下のジャンプボタンを表示します。指のスライドによる方向変更、斜め移動、移動とジャンプの同時操作、指離し・キャンセル時の入力解除を実装。デスクトップでも「タッチ操作」で表示できます。小画面の設定パネルは「設定」で開きます。

UI設計参考: [Apple HIG: Game controls](https://developer.apple.com/design/human-interface-guidelines/game-controls), [Android Developers: Touch target size](https://developer.android.com/codelabs/jetpack-compose-accessibility), [MDN: Pointer events](https://developer.mozilla.org/en-US/docs/Web/API/Pointer_events).
