# LINEで使うシフト管理（LINE版・2026年3月）

自分の働いている飲食店のアルバイト先で運用するならどうするかを考え、シフト管理を**LINEの中で完結させる**形で作った最初の版です。
希望の提出から、シフトの自動作成、空いた枠への応募と承認、確定の通知まで、すべてLINEから操作します。

> 現在は運用を停止しています。画面の画像は、すべてダミーのデータで撮ったものです。

## ストーリー

- **きっかけ**：働いている飲食店のアルバイト先では、シフト表が手書きだった。自分が運用するならどうするかを考えた。
- **困りごと**：希望の集め方や、急に出られなくなった人の代わり探しが、人どうしのやり取りだけに頼っていた。
- **作ったもの**：新しいアプリを入れずに済むよう、スタッフ全員が使っているLINEの中で、希望の提出からシフトの自動作成・応募・通知まで完結する仕組み。
- **作ってみて**：機能はそろったが、画面が遅いことと、LINEの通知に無料の上限があることを解決できず、A-2で作り直した。

## シリーズの中での位置づけ

自分の働いているアルバイト先で運用するならどうするかを構想して、3つ作りました。**シフト提出型のシフト管理（作り直しを含めて2つ）と、固定シフトのアルバイト用の代行表（1つ）**です。時期の順ではなく、この2本に分けて読むとつながりが分かります。

```
シフト提出型   A-1 LINE版（3月） ── 遅さ・通知の上限 ──▶ A-2 Web版（7月）で作り直し
固定シフト     B   代行表（4月）    A-1のように作り込まず、要る機能だけに絞った
```

このリポジトリは **A-1** です。

| | リポジトリ | シフトの形 | 時期 | ひとことで |
|---|---|---|---|---|
| **A-1** | **line-shift-manager（ここ）** | シフト提出型 | 2026年3月 | LINEで全部やる。機能を作り込んだ |
| A-2 | [shift-manager-web](https://github.com/haru304/shift-manager-web) | シフト提出型（A-1と同じ店） | 2026年7月 | A-1でつまずいた「遅さ」と「通知の上限」を解消して作り直した |
| B | [shift-cover-board](https://github.com/haru304/shift-cover-board) | 固定シフト | 2026年4月 | 代行の募集と応募だけを1枚で見せる |

## 作ったもの

LINEのトーク画面から開く3つのページ（LIFF）と、その裏で動くGoogle Apps Scriptです。データはGoogleスプレッドシートに置きます。

| フォルダ | 使う人 | できること |
|---|---|---|
| `staff/` | スタッフ | 初回登録。店舗ID・スタッフID・名前を照合し、本人のLINEと紐づける |
| `shift/` | スタッフ | 出られる日時の提出、募集中の枠への応募、自分のシフトと全体のシフトの確認 |
| `admin/` | 店長 | 曜日ごとの必要人数（基本シフト）、特定の日だけの変更、スタッフの管理、応募の承認 |
| `gas/Code.gs` | サーバー | データの読み書き、締切日の自動作成、LINEへの通知 |

## 画面

| 初回登録 | 希望の提出 | 時間の入力 | 募集への応募 | 自分のシフト |
|---|---|---|---|---|
| <img src="docs/images/line_01_staff.png" width="160"> | <img src="docs/images/line_02_avail.png" width="160"> | <img src="docs/images/line_03_avail_modal.png" width="160"> | <img src="docs/images/line_04_recruit_modal.png" width="160"> | <img src="docs/images/line_05_myshift.png" width="160"> |

| 全体のシフト | 店長メニュー | 基本シフト | スタッフ管理 | 応募の承認 |
|---|---|---|---|---|
| <img src="docs/images/line_06_allshift.png" width="160"> | <img src="docs/images/line_07_admin_menu.png" width="160"> | <img src="docs/images/line_08_template.png" width="160"> | <img src="docs/images/line_09_staff.png" width="160"> | <img src="docs/images/line_10_admin_recruit.png" width="160"> |

## 仕組み

```mermaid
flowchart LR
  S["スタッフ<br>（LINEアプリ）"] -->|"登録・希望・応募"| P["LIFFページ<br>staff / shift"]
  A["店長<br>（LINEアプリ）"] -->|"基本シフト・承認"| Q["LIFFページ<br>admin"]
  P -->|POST| G["Apps Script<br>gas/Code.gs"]
  Q -->|POST| G
  G <-->|読み書き| D[("スプレッドシート")]
  T["時間トリガー"] --> G
  G -->|"Messaging API<br>リマインド・確定の通知"| S
```

### 1か月の流れ

1. **登録**：スタッフが `staff/` で本人確認し、LINEのIDとスタッフ名簿を紐づける。
2. **希望の提出**：スタッフが `shift/` のカレンダーで、出られる日と時間を入れる。締切の何日前に知らせるかは店ごとに決められ、その日に未提出の人にだけLINEでリマインドが届く（`sendReminders`）。
3. **自動作成**：締切日になると、基本シフトの必要人数と提出された希望から、翌月のシフトを自動で組み、月のシフト表をGoogleドライブのフォルダに別のスプレッドシートとして作る（`autoGenerateShifts`）。
4. **募集・応募・承認**：店長が人の足りない枠を「募集中」にすると、スタッフが応募できる。店長が `admin/` で承認すると、その人のシフトに入る。
5. **確定の通知**：店長の操作で、確定したシフトを各スタッフにLINEで送る（`sendShiftConfirmations`）。

### なりすましと取り違えを防ぐ仕組み

- 店長があらかじめ名簿シート（`StaffMaster`）に、店舗ID・スタッフID・名前を書いておく。
- スタッフが登録するときは、この3つが**すべて名簿と一致したときだけ**、本人のLINEと紐づく（`verifyUserCode`）。
- 1つのLINEアカウントで登録できるのは1人分だけ。すでに紐づいたIDに、別のLINEで登録し直すこともできない。
- 紐づけたLINEのIDの列と登録記録のシートは、シートの保護で誰も手で書き換えられないようにした（`protectLineIdColumn`・`protectUsersSheet`）。

## なぜこの形をやめたか

機能はそろったものの、続けるうえで2つの問題を解決できませんでした。

1. **遅い**：スプレッドシートをデータベース代わりにしており、画面を開くたびに全行を読み込む。行が増えるほど遅くなる。
2. **LINEの通知に上限がある**：LINEから送るプッシュ通知には、無料で送れる数に月ごとの上限がある。「完全に無料で回す」ことができない。

ここから、Bでは機能を代行の共有だけに絞り、A-2では本物のデータベースとWeb Pushで作り直しました。

## 動かすには

1. Googleスプレッドシートを作り、拡張機能 > Apps Script に `gas/Code.gs` を貼る。シート名は `Code.gs` の `getSheetByName(...)` を参照（`Stores`・`Settings`・`StaffMaster`・`Users`・`ShiftTemplate`・`ShiftOverride`・`Availability`・`Shifts`・`Application`）。
2. LINE Developers で Messaging API のチャネルを作り、チャネルアクセストークンを Apps Script の **スクリプト プロパティ** `LINE_ACCESS_TOKEN` に入れる。シフト表を保存するドライブのフォルダIDも `SHIFT_FOLDER_ID` に入れる（どちらもコードには書かない）。
3. Apps Script をウェブアプリとしてデプロイし、表示されたURLを各ページの `GAS_URL` に入れる。
4. LIFFアプリを3つ（staff・shift・admin）作り、それぞれのIDを各ページの `MY_LIFF_ID` に入れる。ページはGitHub Pagesなどで公開する。
5. 時間主導型のトリガーに `autoGenerateShifts`・`sendReminders`（毎日）と `warmup`（起動を速くするための定期実行）を登録する。

## 当時の版から変えたところ

- LIFFのIDとApps ScriptのURLは、`YOUR_LIFF_ID`・`YOUR_DEPLOYMENT_ID` に置き換えています。
- LINEのトークンとドライブのフォルダIDはコードに書かず、スクリプト プロパティから読む形にしています。
- 画像の名前や店の名前は、すべてダミーです。
- 3月当時の3つのリポジトリ（staff・shift・admin）を、1つにまとめ直しています。
