import fs from "fs";
import path from "path";

interface ComposerJson {
  require?: Record<string, string>;
}

export async function checkPlugins(eccubePath: string, toVersion: string): Promise<string[]> {
  const results: string[] = [];
  const pluginDir = path.join(eccubePath, "app", "Plugin");

  if (!fs.existsSync(pluginDir)) {
    return ["app/Plugin/ ディレクトリが存在しません。"];
  }

  const plugins = fs.readdirSync(pluginDir, { withFileTypes: true })
    .filter((e) => e.isDirectory())
    .map((e) => e.name);

  if (plugins.length === 0) {
    return ["インストール済みプラグインはありません。"];
  }

  for (const plugin of plugins) {
    const composerPath = path.join(pluginDir, plugin, "composer.json");
    if (!fs.existsSync(composerPath)) {
      results.push(`[不明] ${plugin} — composer.json が見つかりません。手動で確認してください。`);
      continue;
    }

    const composer: ComposerJson = JSON.parse(fs.readFileSync(composerPath, "utf-8"));
    const eccubeReq = composer.require?.["ec-cube/plugin-installer"] ?? "";

    // EC-CUBE バージョン制約を簡易チェック
    const versionConstraint = Object.entries(composer.require ?? {}).find(
      ([k]) => k === "composer/composer" || k.startsWith("ec-cube/")
    );

    results.push(
      `[要確認] ${plugin} — EC-CUBE ${toVersion} との互換性をオーナーズストアで確認してください。` +
      (eccubeReq ? ` (plugin-installer: ${eccubeReq})` : "")
    );
  }

  return results;
}
