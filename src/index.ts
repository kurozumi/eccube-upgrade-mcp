import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { analyzeCustomizations } from "./tools/analyzeCustomizations.js";
import { checkTemplateOverrides } from "./tools/checkTemplateOverrides.js";
import { checkPlugins } from "./tools/checkPlugins.js";
import { checkMigrations } from "./tools/checkMigrations.js";
import { checkPhpCompatibility } from "./tools/checkPhpCompatibility.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const knowledgeDir = path.join(__dirname, "..", "knowledge");

function loadKnowledge(fromVersion: string, toVersion: string): unknown {
  const file = path.join(knowledgeDir, `${fromVersion}-to-${toVersion}.json`);
  if (!fs.existsSync(file)) {
    throw new Error(
      `バージョン ${fromVersion} → ${toVersion} のナレッジファイルが見つかりません。` +
      `対応バージョン: ${availableVersions().join(", ")}`
    );
  }
  return JSON.parse(fs.readFileSync(file, "utf-8"));
}

function availableVersions(): string[] {
  if (!fs.existsSync(knowledgeDir)) return [];
  return fs.readdirSync(knowledgeDir)
    .filter((f) => f.endsWith(".json"))
    .map((f) => f.replace(".json", ""));
}

const server = new McpServer({
  name: "eccube-upgrade-mcp",
  version: "1.0.0",
});

server.registerTool(
  "analyze_customizations",
  {
    description:
      "app/Customize/ 内のカスタマイズコードをスキャンし、バージョンアップで影響を受ける箇所（削除クラス・削除メソッド・サービス変更・DBAL変更）を検出します。",
    inputSchema: {
      eccube_path: z.string().describe("EC-CUBE のルートディレクトリの絶対パス"),
      from_version: z.string().describe("現在のバージョン（例: 4.2）"),
      to_version: z.string().describe("移行先のバージョン（例: 4.3）"),
    },
  },
  async ({ eccube_path, from_version, to_version }) => {
    const knowledge = loadKnowledge(from_version, to_version) as Parameters<typeof analyzeCustomizations>[1];
    const issues = analyzeCustomizations(eccube_path, knowledge);
    const text =
      issues.length === 0
        ? "カスタマイズコードに問題は検出されませんでした。"
        : `${issues.length} 件の問題が検出されました:\n\n` + issues.join("\n");
    return { content: [{ type: "text" as const, text }] };
  }
);

server.registerTool(
  "check_template_overrides",
  {
    description:
      "app/template/ 内の上書きテンプレートを列挙し、バージョンアップでコア側が変更されたテンプレートを特定します。マージが必要な箇所を報告します。",
    inputSchema: {
      eccube_path: z.string().describe("EC-CUBE のルートディレクトリの絶対パス"),
      from_version: z.string().describe("現在のバージョン（例: 4.2）"),
      to_version: z.string().describe("移行先のバージョン（例: 4.3）"),
    },
  },
  async ({ eccube_path, from_version, to_version }) => {
    const knowledge = loadKnowledge(from_version, to_version) as Parameters<typeof checkTemplateOverrides>[1];
    const issues = checkTemplateOverrides(eccube_path, knowledge);
    return { content: [{ type: "text" as const, text: issues.join("\n") }] };
  }
);

server.registerTool(
  "check_plugins",
  {
    description:
      "app/Plugin/ 内のプラグインを列挙し、移行先バージョンとの互換性確認が必要なプラグインを報告します。",
    inputSchema: {
      eccube_path: z.string().describe("EC-CUBE のルートディレクトリの絶対パス"),
      to_version: z.string().describe("移行先のバージョン（例: 4.3）"),
    },
  },
  async ({ eccube_path, to_version }) => {
    const issues = await checkPlugins(eccube_path, to_version);
    return { content: [{ type: "text" as const, text: issues.join("\n") }] };
  }
);

server.registerTool(
  "check_migrations",
  {
    description:
      "Doctrine Migration の状態を確認し、未適用のマイグレーションや、バージョンアップ後に必要な作業を報告します。",
    inputSchema: {
      eccube_path: z.string().describe("EC-CUBE のルートディレクトリの絶対パス"),
    },
  },
  async ({ eccube_path }) => {
    const issues = checkMigrations(eccube_path);
    return { content: [{ type: "text" as const, text: issues.join("\n") }] };
  }
);

server.registerTool(
  "check_php_compatibility",
  {
    description:
      "app/Customize/ と app/Plugin/ を対象に PHP 8.1 互換性の問題（削除関数・非推奨APIなど）をスキャンします。",
    inputSchema: {
      eccube_path: z.string().describe("EC-CUBE のルートディレクトリの絶対パス"),
    },
  },
  async ({ eccube_path }) => {
    const issues = checkPhpCompatibility(eccube_path);
    return { content: [{ type: "text" as const, text: issues.join("\n") }] };
  }
);

server.registerTool(
  "upgrade_summary",
  {
    description:
      "バージョンアップに必要な全チェックをまとめて実行し、優先度付きの作業リストを返します。",
    inputSchema: {
      eccube_path: z.string().describe("EC-CUBE のルートディレクトリの絶対パス"),
      from_version: z.string().describe("現在のバージョン（例: 4.2）"),
      to_version: z.string().describe("移行先のバージョン（例: 4.3）"),
    },
  },
  async ({ eccube_path, from_version, to_version }) => {
    const knowledge = loadKnowledge(from_version, to_version) as Parameters<typeof analyzeCustomizations>[1] & Parameters<typeof checkTemplateOverrides>[1];

    const [customIssues, templateIssues, pluginIssues, migrationIssues, phpIssues] =
      await Promise.all([
        Promise.resolve(analyzeCustomizations(eccube_path, knowledge)),
        Promise.resolve(checkTemplateOverrides(eccube_path, knowledge)),
        checkPlugins(eccube_path, to_version),
        Promise.resolve(checkMigrations(eccube_path)),
        Promise.resolve(checkPhpCompatibility(eccube_path)),
      ]);

    const sections = [
      `# EC-CUBE ${from_version} → ${to_version} バージョンアップ チェックレポート\n`,
      `## 1. カスタマイズコード (${customIssues.length} 件)\n` + (customIssues.join("\n") || "問題なし"),
      `## 2. テンプレート上書き (${templateIssues.length} 件)\n` + templateIssues.join("\n"),
      `## 3. プラグイン互換性 (${pluginIssues.length} 件)\n` + pluginIssues.join("\n"),
      `## 4. マイグレーション\n` + migrationIssues.join("\n"),
      `## 5. PHP 8.1 互換性\n` + phpIssues.join("\n"),
    ];

    return { content: [{ type: "text" as const, text: sections.join("\n\n") }] };
  }
);

const transport = new StdioServerTransport();
await server.connect(transport);
console.error("EC-CUBE Upgrade MCP Server が起動しました");
