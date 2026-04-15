import { randomBytes } from "node:crypto";
import { access, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { spawn } from "node:child_process";
import type { EncryptOptions } from "node-qpdf2";
import createQpdfModule from "@jspawn/qpdf-wasm";

const QPDF_SEARCH_PATHS = [
  process.env.QPDF_BINARY_PATH,
  path.join(process.cwd(), "vendor", "qpdf", "qpdf"),
  path.join(process.cwd(), "vendor", "qpdf", "bin", "qpdf"),
].filter(Boolean) as string[];

const qpdfWasmModulePath = path.join(
  process.cwd(),
  "node_modules",
  "@jspawn",
  "qpdf-wasm",
  "qpdf.wasm",
);

function hyphenate(value: string) {
  return value.replace(/[A-Z]/g, (char) => `-${char.toLowerCase()}`);
}

function buildEncryptArguments(options: EncryptOptions) {
  const args: string[] = [];
  const keyLength = options.keyLength ?? 256;

  if (keyLength === 40) {
    args.push("--allow-weak-crypto");
  }

  args.push("--encrypt");

  if (typeof options.password === "object") {
    args.push(options.password.user, options.password.owner);
  } else if (typeof options.password === "string") {
    args.push(options.password, options.password);
  } else {
    args.push("", "");
  }

  args.push(String(keyLength));

  if (options.restrictions) {
    for (const [restriction, value] of Object.entries(options.restrictions)) {
      if (restriction === "cleartextMetadata" && value === true) {
        args.push(`--${hyphenate(restriction)}`);
        continue;
      }

      if (restriction === "useAes" && keyLength === 256) {
        continue;
      }

      args.push(`--${hyphenate(restriction)}=${value}`);
    }
  }

  args.push("--", options.input);

  if (options.output) {
    args.push(options.output);
  } else {
    args.push("-");
  }

  return args;
}

async function canAccess(filePath: string) {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
}

async function resolveQpdfBinary() {
  for (const candidate of QPDF_SEARCH_PATHS) {
    if (await canAccess(candidate)) {
      return candidate;
    }
  }

  return null;
}

async function runBinaryQpdf(binaryPath: string, args: string[]) {
  return new Promise<void>((resolve, reject) => {
    const child = spawn(binaryPath, args, {
      stdio: ["ignore", "pipe", "pipe"],
    });

    const stderr: Buffer[] = [];

    child.stderr.on("data", (chunk: Buffer) => {
      stderr.push(chunk);
    });

    child.on("error", reject);
    child.on("close", (code) => {
      if (code === 0) {
        resolve();
        return;
      }

      reject(
        new Error(
          stderr.length > 0
            ? Buffer.concat(stderr).toString("utf8")
            : "qpdf exited with a non-zero status.",
        ),
      );
    });
  });
}

async function runWasmQpdf(args: string[], inputPath: string, outputPath: string) {
  const originalFetch = globalThis.fetch;

  try {
    const inputBuffer = await readFile(inputPath);
    const virtualInputPath = "/input.pdf";
    const virtualOutputPath = "/output.pdf";
    const virtualArgs = args.map((arg) => {
      if (arg === inputPath) {
        return virtualInputPath;
      }

      if (arg === outputPath) {
        return virtualOutputPath;
      }

      return arg;
    });

    Reflect.deleteProperty(globalThis, "fetch");

    const qpdfModule = await createQpdfModule({
      locateFile: (file: string) => {
        if (file === "qpdf.wasm") {
          return qpdfWasmModulePath;
        }

        return file;
      },
      noExitRuntime: true,
      print: () => undefined,
      printErr: () => undefined,
    });

    qpdfModule.FS.writeFile(virtualInputPath, inputBuffer);
    qpdfModule.callMain(virtualArgs);

    const outputBuffer = qpdfModule.FS.readFile(virtualOutputPath);
    await writeFile(outputPath, outputBuffer);
  } catch (error) {
    throw new Error(
      error instanceof Error
        ? error.message
        : "Unable to protect the PDF with the qpdf WASM fallback.",
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
}

export async function protectPdfWithQpdf(options: EncryptOptions) {
  if (!options.output) {
    throw new Error("An output path is required when protecting PDFs.");
  }

  const args = buildEncryptArguments(options);
  const binaryPath = await resolveQpdfBinary();

  if (binaryPath) {
    await runBinaryQpdf(binaryPath, args);
    return;
  }

  await runWasmQpdf(args, options.input, options.output);
}

export function createOwnerPassword() {
  return randomBytes(24).toString("base64url");
}
