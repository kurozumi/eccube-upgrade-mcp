import fs from "fs";
import path from "path";

const PHP81_REMOVED: { pattern: string; note: string }[] = [
  { pattern: "utf8_encode(", note: "`utf8_encode()` は PHP 8.2 で非推奨・8.3 で削除。`mb_convert_encoding()` を使用してください。" },
  { pattern: "utf8_decode(", note: "`utf8_decode()` は PHP 8.2 で非推奨・8.3 で削除。`mb_convert_encoding()` を使用してください。" },
  { pattern: "strftime(", note: "`strftime()` は PHP 8.1 で非推奨。`IntlDateFormatter` または `date()` を使用してください。" },
  { pattern: "mhash(", note: "`mhash()` は削除されました。`hash()` を使用してください。" },
  { pattern: "->fetchAll(", note: "DBAL 3.x で `fetchAll()` は削除。`fetchAllAssociative()` を使用してください。" },
  { pattern: "->executeQuery(", note: "DBAL 3.x で `executeQuery()` の戻り値が `Result` に変わりました。" },
];

function walkPhpFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkPhpFiles(full));
    } else if (entry.name.endsWith(".php")) {
      results.push(full);
    }
  }
  return results;
}

export function checkPhpCompatibility(eccubePath: string): string[] {
  const issues: string[] = [];
  const targets = [
    path.join(eccubePath, "app", "Customize"),
    path.join(eccubePath, "app", "Plugin"),
  ];

  for (const dir of targets) {
    const files = walkPhpFiles(dir);
    for (const file of files) {
      const content = fs.readFileSync(file, "utf-8");
      const lines = content.split("\n");

      for (const check of PHP81_REMOVED) {
        const hits: number[] = [];
        lines.forEach((line, i) => {
          if (line.includes(check.pattern)) hits.push(i + 1);
        });
        if (hits.length > 0) {
          const rel = path.relative(eccubePath, file);
          issues.push(`[PHP互換性] ${rel}:${hits.join(",")} — ${check.note}`);
        }
      }
    }
  }

  if (issues.length === 0) {
    issues.push("PHP 8.1 互換性の問題は検出されませんでした。");
  }

  return issues;
}
