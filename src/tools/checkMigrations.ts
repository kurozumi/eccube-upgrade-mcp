import fs from "fs";
import path from "path";
import { execSync } from "child_process";

export function checkMigrations(eccubePath: string): string[] {
  const results: string[] = [];
  const migrationDir = path.join(eccubePath, "app", "DoctrineMigrations");

  if (!fs.existsSync(migrationDir)) {
    return ["app/DoctrineMigrations/ が見つかりません。"];
  }

  const files = fs.readdirSync(migrationDir).filter((f) => f.endsWith(".php"));
  results.push(`移行ファイル数: ${files.length} 件`);

  // bin/console で未適用のマイグレーションを確認（コマンドが通る環境のみ）
  try {
    const output = execSync(
      `php ${path.join(eccubePath, "bin", "console")} doctrine:migrations:status --no-interaction 2>&1`,
      { cwd: eccubePath, timeout: 15000 }
    ).toString();

    const newLines = output.split("\n").filter((l) => l.includes("New Migrations"));
    if (newLines.length > 0) {
      results.push(newLines[0].trim());
    }

    results.push(
      "未適用のマイグレーションがある場合は `bin/console doctrine:migrations:migrate` を実行してください。"
    );
  } catch {
    results.push(
      "bin/console が実行できませんでした。手動で `bin/console doctrine:migrations:status` を確認してください。"
    );
  }

  results.push(
    "バージョンアップ後は `app/proxy/entity/` を削除して `bin/console eccube:generate:proxies` を再実行してください。"
  );

  return results;
}
