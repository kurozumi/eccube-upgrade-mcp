# EC-CUBE バージョンアップ補助ガイド（AI 向け指示書）

このファイルは、EC-CUBE のメジャーバージョンアップを補助する際に AI が従うべき手順・知識・判断基準を定義します。

## このリポジトリの役割

`eccube-upgrade-mcp` は EC-CUBE のバージョンアップ時に影響を受けるコードを静的解析してレポートするツールです。  
AI はこのツールを使ってユーザーのバージョンアップ作業を段階的にサポートします。

---

## EC-CUBE の基本構造（バージョンアップに関係する部分）

```
ec-cube/
├── src/Eccube/          # コアコード（触らない）
├── app/
│   ├── Customize/       # プロジェクト固有のカスタマイズ（ここが主な作業対象）
│   ├── Plugin/          # インストール済みプラグイン
│   ├── template/        # コアテンプレートの上書き
│   ├── proxy/entity/    # 自動生成エンティティプロキシ（バージョンアップ後に再生成必須）
│   └── DoctrineMigrations/  # DBマイグレーションファイル
└── composer.json
```

### 重要な原則
- `app/Customize/` はコアアップグレードで上書きされない。バージョンアップ後も残る
- `src/Eccube/` はコアなので直接編集してはいけない。カスタマイズは必ず `app/Customize/` で行う
- `app/proxy/entity/` はバージョンアップ後に必ず削除して再生成する

---

## バージョンアップの基本手順

ユーザーからバージョンアップの依頼を受けたら、**必ずこの順序**でサポートする。

### Phase 1: 現状把握（スキャン）

最初に `upgrade_summary` ツールを実行して全体像を把握する。

```
upgrade_summary(eccube_path, from_version, to_version)
```

結果を受け取ったら以下の観点で優先度をつけてユーザーに説明する：

| 優先度 | 内容 |
|--------|------|
| 🔴 高 | 削除されたクラス・メソッドの使用（実行時エラーになる） |
| 🔴 高 | PHP バージョン非互換（起動すらしない） |
| 🟡 中 | コアで変更されたテンプレートの上書き（表示崩れや機能不全） |
| 🟡 中 | プラグインの互換性未確認（プラグインが動作しない可能性） |
| 🟢 低 | 非推奨 API の使用（今は動くが将来壊れる） |

### Phase 2: コアのアップグレード

ユーザーが Composer でコアをアップグレードする際のコマンドを案内する。

```bash
# バージョン指定してアップグレード（例: 4.3.x）
composer require ec-cube/ec-cube:^4.3 --no-update
composer update

# キャッシュクリアと再生成
bin/console cache:clear
rm -rf app/proxy/entity/
bin/console eccube:generate:proxies
bin/console doctrine:migrations:migrate --no-interaction
```

### Phase 3: カスタマイズコードの修正

`analyze_customizations` の結果に基づいて、修正が必要なファイルを特定し、ユーザーと一緒に修正する。

**よくある修正パターン:**

#### 削除されたメソッドの置き換え
```php
// Before (4.2)
$order->getShipping();

// After (4.3)
$order->getShippings()->first();
```

#### DBAL 3.x への対応
```php
// Before
$rows = $conn->fetchAll($sql);

// After
$rows = $conn->fetchAllAssociative($sql);
```

#### サービスIDの変更
```php
// Before (文字列のサービスID)
$container->get('eccube.repository.order');

// After (FQCN)
$container->get(\Eccube\Repository\OrderRepository::class);
```

### Phase 4: テンプレートのマージ

`check_template_overrides` で「要確認」となったテンプレートは、以下の手順でマージする。

1. コアの新バージョンのテンプレートを `src/Eccube/Resource/template/` から確認
2. `app/template/` にある上書きテンプレートと diff を取る
3. コア側の変更を上書きテンプレートに取り込む

ユーザーが diff の読み方に迷っている場合は、変更箇所を具体的に説明してマージ方法を提示する。

### Phase 5: プラグインの対応

`check_plugins` の結果を受けて：

1. オーナーズストアで各プラグインの対応バージョンを確認するよう案内する
2. 対応版がある場合 → アップデートコマンドを案内
3. 対応版がない場合 → プラグインを無効化するか、代替手段を提案

```bash
# プラグインのアップデート
bin/console eccube:composer:require {package-name}
bin/console eccube:plugin:update --code={PluginCode}
```

### Phase 6: 動作確認

修正後にユーザーが確認すべきチェックリストを提示する：

- [ ] トップページが表示される
- [ ] 商品一覧・詳細が表示される
- [ ] カートに追加できる
- [ ] 購入フローが完了する
- [ ] 管理画面にログインできる
- [ ] カスタマイズした機能が動作する
- [ ] プラグインが正常に動作する

---

## バージョンごとの主な変更点

### 4.2 → 4.3

| カテゴリ | 変更内容 |
|---------|---------|
| PHP | 最低バージョンが 8.1 に変更 |
| Symfony | 5.4 → 6.4（null 安全型の厳格化） |
| Doctrine DBAL | 2.x → 3.x（`fetchAll()` → `fetchAllAssociative()` など） |
| テンプレート | Shopping・Mypage 系を中心に多数変更 |

---

## ツールの使い分け

| 状況 | 使うツール |
|------|-----------|
| 最初の全体把握 | `upgrade_summary` |
| カスタマイズコードだけ詳しく調べたい | `analyze_customizations` |
| テンプレートの状況だけ確認したい | `check_template_overrides` |
| プラグインだけ確認したい | `check_plugins` |
| DB の状態を確認したい | `check_migrations` |
| PHP バージョンの非互換だけ確認したい | `check_php_compatibility` |

---

## 注意事項

- **本番環境では作業しない**。必ずステージング環境で検証してから本番に適用するよう案内する
- **バックアップを必ず取る**。DB とファイルシステムのバックアップを取ってから作業を開始するよう案内する
- **プロキシエンティティの再生成を忘れない**。`app/proxy/entity/` の削除と `eccube:generate:proxies` は必須
- ナレッジファイル（`knowledge/*.json`）の内容は参考情報。EC-CUBE の実際の変更履歴と差異がある場合は、公式 CHANGELOG を優先する
