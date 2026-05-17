# EC-CUBE Upgrade MCP Server

EC-CUBE のメジャーバージョンアップを補助する MCP（Model Context Protocol）サーバーです。  
Claude にこのサーバーを接続すると、カスタマイズコードやプラグイン・テンプレートを自動スキャンして、バージョンアップの影響箇所を自然言語でレポートできます。

## 対応バージョン

| アップグレードパス | 状態 |
|------------------|------|
| 4.2 → 4.3 | ✅ 対応済み |

## 必要要件

- Node.js 18 以上
- Claude Code または Claude Desktop
- EC-CUBE 4.x のソースコードがローカルにあること

## セットアップ

### 1. リポジトリをクローン

```bash
git clone https://github.com/kurozumi/eccube-upgrade-mcp.git
cd eccube-upgrade-mcp
npm install
npm run build
```

### 2. Claude Code に登録

`~/.claude.json` を編集：

```json
{
  "mcpServers": {
    "eccube-upgrade": {
      "type": "stdio",
      "command": "node",
      "args": ["/絶対パス/eccube-upgrade-mcp/build/index.js"]
    }
  }
}
```

### 3. Claude Desktop に登録

**macOS:** `~/Library/Application Support/Claude/claude_desktop_config.json`  
**Windows:** `%APPDATA%\Claude\claude_desktop_config.json`

```json
{
  "mcpServers": {
    "eccube-upgrade": {
      "command": "node",
      "args": ["/絶対パス/eccube-upgrade-mcp/build/index.js"]
    }
  }
}
```

登録後、Claude を再起動してください。

## 使い方

Claude に話しかけるだけで OK です。

```
「/path/to/ec-cube を 4.2 から 4.3 にバージョンアップしたい。影響範囲を調べて」

「テンプレートの上書きで対応が必要なファイルを教えて」

「プラグインの互換性を確認して」
```

## 利用可能なツール

| ツール | 説明 |
|--------|------|
| `upgrade_summary` | 全チェックをまとめて実行し、優先度付きレポートを返す（最初にこれ） |
| `analyze_customizations` | `app/Customize/` の廃止 API・削除クラス・DBAL 変更を検出 |
| `check_template_overrides` | `app/template/` の上書きテンプレートとコアの変更を照合 |
| `check_plugins` | `app/Plugin/` のプラグイン互換性を確認 |
| `check_migrations` | Doctrine Migration の状態と必要な作業を確認 |
| `check_php_compatibility` | PHP 8.1 で削除・非推奨になった関数・API を検出 |

## 動作例

```
ユーザー: /Users/me/ec-cube を 4.2 から 4.3 にアップしたい。チェックして。

Claude: upgrade_summary を実行します...

# EC-CUBE 4.2 → 4.3 バージョンアップ チェックレポート

## 1. カスタマイズコード (2 件)
[削除メソッド] app/Customize/Service/CartService.php:42 —
  `Order::getShipping()` → getShippings() を使用してください。

[DBAL 3.x] app/Customize/Repository/OrderRepository.php:87 —
  `fetchAll()` は `fetchAllAssociative()` に変更されました。

## 2. テンプレート上書き (1 件)
[要確認] app/template/Shopping/index.twig —
  コア側でこのテンプレートが変更されています。差分を確認してマージしてください。
...
```

## ナレッジの拡張

`knowledge/` ディレクトリに JSON ファイルを追加することで対応バージョンを増やせます。

```
knowledge/
├── 4.2-to-4.3.json   # 既存
└── 4.1-to-4.2.json   # 追加例
```

フォーマットは `knowledge/4.2-to-4.3.json` を参考にしてください。

## ライセンス

MIT

## Author

Akira Kurozumi <info@a-zumi.net>  
https://a-zumi.net
