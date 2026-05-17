import fs from "fs";
import path from "path";

interface Knowledge {
  removed_classes: string[];
  removed_methods: { class: string; method: string; note: string }[];
  renamed_services: { from: string; to: string; note: string }[];
  doctrine: { notes: string };
  php: { removed_functions: string[] };
}

function walkFiles(dir: string, exts: string[]): string[] {
  if (!fs.existsSync(dir)) return [];
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(full, exts));
    } else if (exts.some((e) => entry.name.endsWith(e))) {
      results.push(full);
    }
  }
  return results;
}

function grepFile(filePath: string, pattern: string): number[] {
  const lines = fs.readFileSync(filePath, "utf-8").split("\n");
  const hits: number[] = [];
  lines.forEach((line, i) => {
    if (line.includes(pattern)) hits.push(i + 1);
  });
  return hits;
}

export function analyzeCustomizations(
  eccubePath: string,
  knowledge: Knowledge
): string[] {
  const issues: string[] = [];
  const customizeDir = path.join(eccubePath, "app", "Customize");
  const phpFiles = walkFiles(customizeDir, [".php"]);

  for (const cls of knowledge.removed_classes) {
    const short = cls.split("\\").pop() ?? cls;
    for (const file of phpFiles) {
      const lines = grepFile(file, short);
      if (lines.length > 0) {
        const rel = path.relative(eccubePath, file);
        issues.push(
          `[削除クラス] ${rel}:${lines.join(",")} — \`${cls}\` が削除されました。`
        );
      }
    }
  }

  for (const m of knowledge.removed_methods) {
    const short = m.method.replace("()", "");
    for (const file of phpFiles) {
      const lines = grepFile(file, short);
      if (lines.length > 0) {
        const rel = path.relative(eccubePath, file);
        issues.push(
          `[削除メソッド] ${rel}:${lines.join(",")} — \`${m.class}::${m.method}\` → ${m.note}`
        );
      }
    }
  }

  for (const svc of knowledge.renamed_services) {
    for (const file of phpFiles) {
      const lines = grepFile(file, svc.from);
      if (lines.length > 0) {
        const rel = path.relative(eccubePath, file);
        issues.push(
          `[サービス変更] ${rel}:${lines.join(",")} — \`${svc.from}\` → \`${svc.to}\` ${svc.note}`
        );
      }
    }
  }

  // DBAL 3.x の fetchAll チェック
  for (const file of phpFiles) {
    const lines = grepFile(file, "->fetchAll(");
    if (lines.length > 0) {
      const rel = path.relative(eccubePath, file);
      issues.push(
        `[DBAL 3.x] ${rel}:${lines.join(",")} — \`fetchAll()\` は \`fetchAllAssociative()\` に変更されました。`
      );
    }
  }

  // PHP 削除関数チェック
  for (const fn of knowledge.php.removed_functions) {
    for (const file of phpFiles) {
      const lines = grepFile(file, `${fn}(`);
      if (lines.length > 0) {
        const rel = path.relative(eccubePath, file);
        issues.push(
          `[PHP 非推奨関数] ${rel}:${lines.join(",")} — \`${fn}()\` は PHP 8.1 で削除されました。`
        );
      }
    }
  }

  return issues;
}
